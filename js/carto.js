// Sève — cartographie : devis sur vue aérienne, géocodage, météo, tournées.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

/* ---------- Chargement de la carte à la demande ---------- */
let leafletReady = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return leafletReady || (leafletReady = new Promise((res, rej) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/leaflet/leaflet.css"; document.head.append(css);
    const s = document.createElement("script"); s.src = "vendor/leaflet/leaflet.js";
    s.onload = () => res(); s.onerror = () => { leafletReady = null; rej(new Error("carte indisponible")); };
    document.head.append(s);
  }));
}
// Photos aériennes et cadastre : Géoplateforme de l'IGN (gratuites, sans clé)
const IGN_WMTS = (layer, fmt, style = "normal") => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${encodeURIComponent(style)}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=${fmt}`;
const IGN_ORTHO = IGN_WMTS("ORTHOIMAGERY.ORTHOPHOTOS", "image/jpeg");
const IGN_CADASTRE = IGN_WMTS("CADASTRALPARCELS.PARCELLAIRE_EXPRESS", "image/png", "PCI vecteur");

/* ---------- Géocodage (adresse → coordonnées) ---------- */
async function geocode(q, limit = 5) {
  const r = await fetch("https://data.geopf.fr/geocodage/search?limit=" + limit + "&q=" + encodeURIComponent(q));
  if (!r.ok) throw new Error("recherche d'adresse indisponible");
  const j = await r.json();
  return (j.features || []).map(f => ({ label: f.properties.label, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
}
// Coordonnées d'un chantier, d'un client ou de l'entreprise, mémorisées tant que l'adresse ne change pas.
async function geoOf(o) {
  const q = fullAddr(o);
  if (!q || q.length < 5) return null;
  if (o.geo && o.geo.q === q) return o.geo;
  try { const [g] = await geocode(q, 1); if (!g) return null; o.geo = { q, lat: g.lat, lon: g.lon }; save(); return o.geo; } catch { return null; }
}
async function parcelleAt(lat, lon) {
  const geom = JSON.stringify({ type: "Point", coordinates: [lon, lat] });
  const r = await fetch("https://apicarto.ign.fr/api/cadastre/parcelle?geom=" + encodeURIComponent(geom));
  if (!r.ok) return null;
  const f = (await r.json()).features?.[0];
  if (!f) return null;
  const p = f.properties;
  return { geometry: f.geometry, contenance: +p.contenance || 0, ref: [p.section, p.numero].filter(Boolean).join(" ") };
}

/* ---------- Mesures ---------- */
const RT = 6371008.8, rad = x => x * Math.PI / 180;
function areaM2(pts) {
  if (pts.length < 3) return 0;
  const lat0 = rad(pts.reduce((s, p) => s + p[0], 0) / pts.length);
  const xy = pts.map(([la, lo]) => [RT * rad(lo) * Math.cos(lat0), RT * rad(la)]);
  let a = 0;
  for (let i = 0; i < xy.length; i++) { const [x1, y1] = xy[i], [x2, y2] = xy[(i + 1) % xy.length]; a += x1 * y2 - x2 * y1; }
  return Math.abs(a) / 2;
}
function distM([la1, lo1], [la2, lo2]) {
  const a = Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
  return 2 * RT * Math.asin(Math.sqrt(a));
}
const lengthM = (pts, closed = false) => pts.reduce((s, p, i) => i ? s + distM(pts[i - 1], p) : 0, 0) + (closed && pts.length > 2 ? distM(pts[pts.length - 1], pts[0]) : 0);

/* ---------- Types de zones et lignes de devis générées ---------- */
const ZONES = {
  tonte: { label: "Pelouse à tondre", short: "Pelouse", geom: "poly", color: "#8bc34a", lines: a => [["Tonte de pelouse avec ramassage", a]] },
  gazon: { label: "Gazon à semer", short: "Semis", geom: "poly", color: "#43a047", metre: "gazon", b: ["Terre végétale à apporter (cm)", 0] },
  rouleau: { label: "Gazon en rouleaux", short: "Rouleaux", geom: "poly", color: "#1b5e20", metre: "rouleau", b: ["Terre végétale à apporter (cm)", 0] },
  massif: { label: "Massif planté et paillé", short: "Massif", geom: "poly", color: "#e08a3c", metre: "massif", b: ["Bordure acier (ml)", "perim"] },
  desherb: { label: "Massif à désherber", short: "Désherbage", geom: "poly", color: "#a1887f", lines: a => [["Désherbage manuel", a]] },
  terrasse: { label: "Terrasse en dalles", short: "Terrasse", geom: "poly", color: "#b0bec5", metre: "terrasse", b: ["Décaissement (cm)", 20] },
  allee: { label: "Allée gravillonnée", short: "Allée", geom: "poly", color: "#d7ccc8", lines: a => [["Allée gravillonnée", a]] },
  exclu: { label: "Zone exclue (maison, piscine…)", short: "À exclure", geom: "poly", color: "#455a64", lines: () => [] },
  haie: { label: "Haie à planter", short: "Haie à planter", geom: "line", color: "#2e7d32", metre: "haie", b: ["Largeur de paillage (m)", 1] },
  taille: { label: "Haie à tailler", short: "Haie à tailler", geom: "line", color: "#cddc39", metre: "taille", b: ["Hauteur de la haie (m)", 1.8] },
  cloture: { label: "Clôture", short: "Clôture", geom: "line", color: "#eceff1", lines: a => [["Clôture panneaux rigides", a]] },
  bordure: { label: "Bordure acier", short: "Bordure", geom: "line", color: "#ff7043", lines: a => [["Bordure acier", a]] },
  arbre: { label: "Arbres à planter", short: "Arbre à planter", geom: "pt", color: "#00e676", lines: n => [["Plantation d'arbre", n]] },
  elagage: { label: "Arbres à élaguer", short: "Élagage", geom: "pt", color: "#ffd54f", lines: n => [["Élagage", n]] },
  abattage: { label: "Arbres à abattre", short: "Abattage", geom: "pt", color: "#ff5252", lines: n => [["Abattage", n]] },
  souche: { label: "Souches à rogner", short: "Souche", nom: "souche", geom: "pt", color: "#8d6e63", lines: n => [["Rognage de souche", n]] }
};
const geomOf = z => ZONES[z.type].geom;
const MIN_PTS = { poly: 3, line: 2, pt: 1 };

// Calculs en mètres sur un plan local (précis à quelques centimètres à l'échelle d'un jardin)
function projector(lat0, lon0) { const c = Math.cos(rad(lat0)); return ([la, lo]) => [RT * rad(lo - lon0) * c, RT * rad(la - lat0)]; }
function inRing(x, y, r) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; }
  return ins;
}
const bboxOf = r => r.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
// Ce qui est retiré d'une surface : le bâti trouvé au cadastre, et les surfaces tracées après elle par-dessus
// (un massif ou une terrasse dessinés dans la pelouse sont déduits de la pelouse).
const coupes = (z, zones = []) => { const i = zones.indexOf(z); return [...(z.minus || []), ...(i >= 0 ? zones.slice(i + 1).filter(o => geomOf(o) === "poly").map(o => o.pts) : [])]; };
function zoneArea(z, zones = []) {
  const a = areaM2(z.pts), cut = coupes(z, zones);
  if (!cut.length) return a;
  const pr = projector(z.pts[0][0], z.pts[0][1]), R = z.pts.map(pr), bb = bboxOf(R);
  const C = cut.map(r => { const p = r.map(pr); return [p, bboxOf(p)]; }).filter(([, b]) => b[0] < bb[2] && b[2] > bb[0] && b[1] < bb[3] && b[3] > bb[1]);
  if (!C.length) return a;
  // On mesure la partie recouverte sur une grille fine, limitée à la zone de recouvrement.
  const x0 = Math.max(bb[0], Math.min(...C.map(c => c[1][0]))), y0 = Math.max(bb[1], Math.min(...C.map(c => c[1][1])));
  const x1 = Math.min(bb[2], Math.max(...C.map(c => c[1][2]))), y1 = Math.min(bb[3], Math.max(...C.map(c => c[1][3])));
  if (x1 <= x0 || y1 <= y0) return a;
  const step = Math.max(0.04, Math.sqrt((x1 - x0) * (y1 - y0) / 30000));
  let n = 0;
  for (let y = y0 + step / 2; y < y1; y += step) for (let x = x0 + step / 2; x < x1; x += step)
    if (inRing(x, y, R) && C.some(([r, b]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inRing(x, y, r))) n++;
  return Math.max(0, a - n * step * step);
}
function zoneMeasure(z, zones) { const g = geomOf(z); return g === "poly" ? zoneArea(z, zones) : g === "line" ? lengthM(z.pts) : z.pts.length; }
const zoneUnit = z => ({ poly: "m²", line: "ml", pt: "u" })[geomOf(z)];
const fmtMeasure = (z, zones) => geomOf(z) === "pt" ? `${z.pts.length} ${ZONES[z.type].nom || "arbre"}${z.pts.length > 1 ? "s" : ""}` : `${num(zoneMeasure(z, zones), 1)} ${zoneUnit(z)}`;
function zoneLines(z, zones) {
  const Z = ZONES[z.type], m = geomOf(z) === "pt" ? z.pts.length : Math.round(zoneMeasure(z, zones) * 10) / 10;
  if (Z.metre) return METRES[Z.metre].calc(m, +bOf(z) || 0).filter(Boolean);
  return Z.lines(m);
}
// La bordure d'un massif suit son contour tant qu'on ne l'a pas saisie à la main.
const bOf = z => z.bAuto ? zoneDefaultB(z) : z.b;
const zonePrix = (z, zones) => zoneLines(z, zones).reduce((t, [pre, q]) => t + (findCat(pre)?.pu || 0) * q, 0);
function zoneDefaultB(z) {
  const Z = ZONES[z.type];
  if (!Z.b) return 0;
  return Z.b[1] === "perim" ? Math.round(lengthM(z.pts, true)) : Z.b[1];
}
// Où poser le numéro d'une zone : au centre si possible, sinon dans la partie visible de la zone.
function labelPoint(z, zones = []) {
  const g = geomOf(z), pts = z.pts;
  if (g !== "poly") { if (g === "pt") return pts[0]; const L = lengthM(pts) / 2; let s = 0; for (let i = 1; i < pts.length; i++) { const d = distM(pts[i - 1], pts[i]); if (s + d >= L) { const t = d ? (L - s) / d : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; } s += d; } return pts[0]; }
  const xy = pts.map(([a, b]) => [b, a]), cut = coupes(z, zones).map(r => r.map(([a, b]) => [b, a]));
  const libre = (x, y) => inRing(x, y, xy) && !cut.some(r => inRing(x, y, r));
  const c = [xy.reduce((s, p) => s + p[0], 0) / xy.length, xy.reduce((s, p) => s + p[1], 0) / xy.length];
  if (libre(c[0], c[1])) return [c[1], c[0]];
  const bb = bboxOf(xy); let best = null, bd = Infinity;
  for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const x = bb[0] + (bb[2] - bb[0]) * i / 24, y = bb[1] + (bb[3] - bb[1]) * j / 24; if (!libre(x, y)) continue; const d = (x - c[0]) ** 2 + (y - c[1]) ** 2; if (d < bd) { bd = d; best = [y, x]; } }
  return best || pts[0];
}

/* ---------- Bâtiments (BD TOPO de l'IGN) sur la parcelle ---------- */
async function batimentsSur(geometry) {
  const rings = geoRings(geometry), all = rings.flat(); if (!all.length) return [];
  const la = all.map(p => p[0]), lo = all.map(p => p[1]), m = 0.0003, cLat = (Math.min(...la) + Math.max(...la)) / 2;
  const u = "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&OUTPUTFORMAT=application/json&COUNT=300&BBOX="
    + [Math.min(...la) - m, Math.min(...lo) - m, Math.max(...la) + m, Math.max(...lo) + m].join(",") + ",urn:ogc:def:crs:EPSG::4326";
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 9000);
  try {
    const r = await fetch(u, { signal: ac.signal }); if (!r.ok) return [];
    const j = await r.json(), out = [];
    const P = rings.map(r => r.map(([a, b]) => [b, a]));
    for (const f of j.features || []) {
      if (!f.geometry) continue;
      for (let ring of geoRings(f.geometry)) {
        if (Math.abs(ring[0][0] - cLat) > Math.abs(ring[0][1] - cLat)) ring = ring.map(([a, b]) => [b, a]); // axes inversés selon le serveur
        ring = ring.slice(0, -1);
        const xy = ring.map(([a, b]) => [b, a]);
        const touche = xy.some(([x, y]) => P.some(p => inRing(x, y, p))) || P.some(p => p.some(([x, y]) => inRing(x, y, xy)));
        if (touche && ring.length > 2) out.push(ring.map(([a, b]) => [+a.toFixed(7), +b.toFixed(7)]));
      }
    }
    return out;
  } catch { return []; } finally { clearTimeout(t); }
}
// Netteté de la photo : certaines zones ont des images plus précises que d'autres.
function zoomMaxPhoto(lat, lon) {
  const ok = z => new Promise(res => {
    const [x, y] = mercator(lat, lon, z), im = new Image(), t = setTimeout(() => res(false), 5000);
    im.onload = () => { clearTimeout(t); res(im.naturalWidth > 0); }; im.onerror = () => { clearTimeout(t); res(false); };
    im.src = IGN_ORTHO.replace("{z}", z).replace("{x}", Math.floor(x / 256)).replace("{y}", Math.floor(y / 256));
  });
  return ok(20).then(a => a ? ok(21).then(b => b ? 21 : 20) : 19);
}

/* ---------- Éditeur plein écran du métré sur vue aérienne ---------- */
async function aerialQuote(doc) {
  if (!navigator.onLine) return toast("La vue aérienne a besoin d'une connexion internet.");
  try { await loadLeaflet(); } catch { return toast("Impossible de charger la carte. Vérifiez la connexion."); }
  const ch = chantierOf(doc), cl = clientOf(doc);
  const st = doc.aerien ? JSON.parse(JSON.stringify(doc.aerien)) : { zones: [] };
  const addr = st.adresse || fullAddr(ch) || fullAddr(cl) || "";
  const p = modal("Métré sur vue aérienne", `<div class="aer">
    <div class="aer-top"><label class="search">${ICON.search}<input id="aq" type="search" enterkeyhint="search" value="${esc(addr)}" placeholder="Adresse du terrain" aria-label="Adresse du terrain" autocomplete="off"></label>
      <button type="button" class="btn" id="aloc" title="Je suis sur place : me localiser">${ICON.map}<span class="hide-s">Me localiser</span></button></div>
    <div class="aer-res" id="ares" hidden></div>
    <div class="amap-w"><div class="amap" id="amap"></div><div class="apill" id="apill" hidden></div></div>
    <div class="aer-panel" id="apanel"></div>
  </div>`, { wide: true, actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Remplir le devis", cls: "primary", value: () => "ok" }] });
  const w = modal.current; w.classList.add("bg-map"); w.querySelector(".modal").classList.add("modal-map");
  const $ = s => w.querySelector(s);
  const map = L.map($("#amap"), { zoomControl: true, maxZoom: 22, attributionControl: true, tap: true }).setView(st.center || [46.6, 2.4], st.zoom || (st.center ? 19 : 6));
  let ortho = L.tileLayer(IGN_ORTHO, { maxZoom: 22, maxNativeZoom: st.nz || 19, attribution: "Photos © IGN" }).addTo(map);
  const cad = L.tileLayer(IGN_CADASTRE, { maxZoom: 22, maxNativeZoom: 19, opacity: .7, minZoom: 15 }).addTo(map);
  L.control.layers(null, { "Cadastre": cad }, { position: "topright" }).addTo(map);
  L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
  setTimeout(() => map.invalidateSize(), 250);
  const parcLay = L.layerGroup().addTo(map), zoneLay = L.layerGroup().addTo(map), editLay = L.layerGroup().addTo(map);
  // mode : null (choix), "draw" (tracé en cours), "edit" (zone sélectionnée)
  let mode = null, drawing = null, sel = -1, selV = -1, selShape = null, dragging = false;

  const affinerPhoto = async (lat, lon) => {
    const nz = await zoomMaxPhoto(lat, lon).catch(() => 19);
    if (nz !== (st.nz || 19)) { st.nz = nz; ortho.remove(); ortho = L.tileLayer(IGN_ORTHO, { maxZoom: 22, maxNativeZoom: nz, attribution: "Photos © IGN" }).addTo(map); ortho.bringToBack(); }
  };
  const drawParcel = () => {
    parcLay.clearLayers();
    if (st.parcelle) L.geoJSON(st.parcelle.geometry, { interactive: false, style: { color: "#ffeb3b", weight: 3, fill: false, dashArray: "8 6" } }).addTo(parcLay);
  };
  const showParcel = async (lat, lon) => {
    try {
      const pa = await parcelleAt(lat, lon); if (!pa) return;
      st.parcelle = { ref: pa.ref, contenance: pa.contenance, geometry: pa.geometry };
      drawParcel(); render();
    } catch { /* cadastre facultatif */ }
  };
  const goTo = (lat, lon, label) => {
    map.setView([lat, lon], 20); st.center = [lat, lon]; if (label) st.adresse = label;
    render(); showParcel(lat, lon); affinerPhoto(lat, lon);
  };

  /* Recherche d'adresse avec suggestions */
  const box = $("#ares"); let sugg = [], tSug = null;
  const showSugg = (res, auto) => {
    sugg = res;
    if (!res.length) { box.hidden = false; box.innerHTML = `<p class="mut">Adresse introuvable.</p>`; return; }
    if (auto && (res.length === 1 || norm2(res[0].label) === norm2($("#aq").value.trim()))) { box.hidden = true; return goTo(res[0].lat, res[0].lon, res[0].label); }
    box.hidden = false; box.innerHTML = res.map((r, i) => `<button type="button" class="pick-it" data-i="${i}"><span>${esc(r.label)}</span></button>`).join("");
  };
  const search = async auto => {
    const q = $("#aq").value.trim(); if (q.length < 4) { box.hidden = true; return; }
    try { showSugg(await geocode(q), auto); } catch { box.hidden = false; box.innerHTML = `<p class="mut">Recherche impossible pour le moment.</p>`; }
  };
  box.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; const r = sugg[+b.dataset.i]; box.hidden = true; $("#aq").value = r.label; $("#aq").blur(); goTo(r.lat, r.lon, r.label); });
  $("#aq").addEventListener("input", () => { clearTimeout(tSug); tSug = setTimeout(() => search(false), 350); });
  $("#aq").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(tSug); $("#aq").blur(); search(true); } });
  $("#aloc").addEventListener("click", () => {
    if (!navigator.geolocation) return toast("Localisation indisponible sur cet appareil.");
    toast("Localisation…");
    navigator.geolocation.getCurrentPosition(pos => { box.hidden = true; goTo(pos.coords.latitude, pos.coords.longitude); }, () => toast("Localisation refusée ou impossible."), { enableHighAccuracy: true, timeout: 15000 });
  });

  /* Accrochage : un point posé près d'un point existant (zone, parcelle, bâtiment) s'y colle */
  const snap = ll => {
    const c = map.latLngToContainerPoint(ll); let best = null, bd = 16;
    const cands = st.zones.flatMap(z => z.pts.concat(...(z.minus || []))).concat(st.parcelle ? geoPts(st.parcelle.geometry) : [], drawing ? drawing.pts.slice(1) : []);
    for (const pt of cands) { const q = map.latLngToContainerPoint(pt), d = Math.hypot(q.x - c.x, q.y - c.y); if (d < bd) { bd = d; best = pt; } }
    return best ? [best[0], best[1]] : [ll.lat, ll.lng];
  };
  const badge = (n, color, dark) => L.divIcon({ className: "abadge-i", html: `<span class="abadge${dark ? " dk" : ""}" style="background:${color}">${n}</span>`, iconSize: [26, 26] });
  const segLabels = (pts, closed, lay) => {
    const segs = pts.map((p, i) => [p, pts[i + 1] || (closed ? pts[0] : null)]).filter(s => s[1] && (closed ? pts.length > 2 : true));
    for (const [a, b] of segs) { const d = distM(a, b); if (d < 1) continue; L.tooltip({ permanent: true, direction: "top", offset: [0, -10], className: "aseg", interactive: false }).setLatLng([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]).setContent(num(d, 1) + " m").addTo(lay); }
  };

  /* Dessin des zones sur la carte */
  function drawZones() {
    zoneLay.clearLayers();
    st.zones.forEach((z, n) => {
      const Z = ZONES[z.type], g = geomOf(z), on = n === sel, inter = mode !== "draw";
      const opt = { color: on ? "#ffffff" : Z.color, weight: g === "line" ? 7 : on ? 4 : 2.5, fillColor: Z.color, fillOpacity: z.type === "exclu" ? .55 : .38, interactive: inter, bubblingMouseEvents: false };
      let shape;
      if (g === "poly") shape = L.polygon(z.pts, opt);
      else if (g === "line") { if (on) L.polyline(z.pts, { color: "#fff", weight: 11, interactive: false }).addTo(zoneLay); shape = L.polyline(z.pts, { ...opt, color: Z.color }); }
      else { shape = L.featureGroup(z.pts.map(pt => L.circleMarker(pt, { radius: 9, color: on ? "#fff" : "#1b1b1b", weight: on ? 3 : 2, fillColor: Z.color, fillOpacity: 1, interactive: inter, bubblingMouseEvents: false }))); }
      shape.addTo(zoneLay);
      if (inter) shape.on("click", e => { L.DomEvent.stop(e); select(n); });
      if (on) selShape = shape;
      for (const b of z.minus || []) L.polygon(b, { color: "#263238", weight: 1.5, dashArray: "4 3", fillColor: "#263238", fillOpacity: .55, interactive: false }).addTo(zoneLay);
      if (g !== "pt" || z.pts.length) {
        const m = L.marker(labelPoint(z, st.zones), { icon: badge(n + 1, Z.color, ["cloture", "elagage", "taille", "tonte", "allee", "terrasse"].includes(z.type)), interactive: inter, keyboard: false, zIndexOffset: 500 }).addTo(zoneLay);
        if (inter) m.on("click", e => { L.DomEvent.stop(e); select(n); });
      }
    });
  }
  // Poignées d'édition de la zone sélectionnée : points déplaçables, points intermédiaires pour en ajouter.
  function drawHandles() {
    editLay.clearLayers();
    if (mode === "draw" && drawing) {
      const Z = ZONES[drawing.type], g = geomOf(drawing);
      if (g === "pt") drawing.pts.forEach(pt => L.circleMarker(pt, { radius: 9, color: "#fff", weight: 3, fillColor: Z.color, fillOpacity: 1, interactive: false }).addTo(editLay));
      else {
        if (drawing.pts.length > 1) (g === "poly" && drawing.pts.length > 2 ? L.polygon(drawing.pts, { color: Z.color, weight: 3, dashArray: "8 6", fillOpacity: .25, interactive: false }) : L.polyline(drawing.pts, { color: Z.color, weight: g === "line" ? 6 : 3, dashArray: "8 6", interactive: false })).addTo(editLay);
        drawing.pts.forEach((pt, i) => L.circleMarker(pt, { radius: i === 0 && g === "poly" && drawing.pts.length > 2 ? 11 : 7, color: "#fff", weight: 3, fillColor: i === 0 ? "#ffeb3b" : Z.color, fillOpacity: 1, interactive: false }).addTo(editLay));
        segLabels(drawing.pts, false, editLay);
      }
      return;
    }
    if (mode !== "edit" || sel < 0) return;
    const z = st.zones[sel], g = geomOf(z), Z = ZONES[z.type], closed = g === "poly";
    if (!dragging && g !== "pt") segLabels(z.pts, closed, editLay);
    const vx = (cls, i) => L.divIcon({ className: "avx-i", html: `<span class="avx ${cls}" style="--c:${Z.color}"></span>`, iconSize: [34, 34] });
    z.pts.forEach((pt, i) => {
      const m = L.marker(pt, { icon: vx(i === selV ? "on" : "", i), draggable: true, keyboard: false, zIndexOffset: 1000 }).addTo(editLay);
      m.on("dragstart", () => { dragging = true; selV = i; });
      m.on("drag", e => { const ll = e.target.getLatLng(); z.pts[i] = [ll.lat, ll.lng]; liveUpdate(z); });
      m.on("dragend", e => { z.pts[i] = snap(e.target.getLatLng()); dragging = false; render(); });
      m.on("click", e => { L.DomEvent.stop(e); selV = selV === i ? -1 : i; render(); });
    });
    if (g === "pt") return;
    const n = z.pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = z.pts[i], b = z.pts[(i + 1) % n];
      const m = L.marker([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], { icon: vx("mid", i), draggable: true, keyboard: false, zIndexOffset: 900 }).addTo(editLay);
      let k = -1;
      m.on("dragstart", () => { dragging = true; k = i + 1; z.pts.splice(k, 0, [m.getLatLng().lat, m.getLatLng().lng]); });
      m.on("drag", e => { const ll = e.target.getLatLng(); z.pts[k] = [ll.lat, ll.lng]; liveUpdate(z); });
      m.on("dragend", e => { z.pts[k] = snap(e.target.getLatLng()); dragging = false; selV = -1; render(); });
      m.on("click", e => { L.DomEvent.stop(e); z.pts.splice(i + 1, 0, [m.getLatLng().lat, m.getLatLng().lng]); render(); });
    }
  }
  // Pendant qu'on fait glisser un point : on met à jour la forme et la mesure sans tout redessiner.
  let raf = 0;
  function liveUpdate(z) {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (selShape?.setLatLngs) selShape.setLatLngs(z.pts);
      const m = $("#amz"); if (m) m.textContent = fmtMeasure(z, st.zones);
      pill(`${ZONES[z.type].short} : ${fmtMeasure(z, st.zones)}`);
    });
  }
  const pill = t => { const el = $("#apill"); el.hidden = !t; el.textContent = t || ""; };

  /* Panneau du bas */
  function panel() {
    const P = $("#apanel"), tot = st.zones.reduce((s, z) => s + zonePrix(z, st.zones), 0);
    if (mode === "draw") {
      const Z = ZONES[drawing.type], g = geomOf(drawing), n = drawing.pts.length;
      const live = g === "pt" ? fmtMeasure(drawing) : g === "line" ? `${num(lengthM(drawing.pts), 1)} ml` : n > 2 ? `${num(areaM2(drawing.pts), 1)} m²` : "";
      pill(live ? `${Z.short} : ${live}` : "");
      P.innerHTML = `<div class="arow"><span class="dot" style="background:${Z.color}"></span><b>${esc(Z.label)}</b><span class="amz">${live}</span></div>
        <p class="mut sm">${g === "poly" ? (n < 3 ? "Touchez la photo pour poser les coins de la surface." : "Continuez, ou touchez le premier point (jaune) pour fermer la surface.") : g === "line" ? "Touchez la photo pour poser les points le long de la haie, de la clôture ou de la bordure." : "Touchez chaque arbre sur la photo."} Les points se collent tout seuls aux points voisins.</p>
        <div class="acts2"><button type="button" class="btn" data-undo ${n ? "" : "disabled"}>Annuler le point</button><button type="button" class="btn ghost" data-cancel>Abandonner</button><button type="button" class="btn ok" data-end ${n >= MIN_PTS[g] ? "" : "disabled"}>${ICON.check}<span>Terminer</span></button></div>`;
      return;
    }
    if (mode === "edit" && sel >= 0) {
      const z = st.zones[sel], Z = ZONES[z.type], g = geomOf(z);
      const cut = g === "poly" && coupes(z, st.zones).length ? areaM2(z.pts) - zoneArea(z, st.zones) : 0;
      pill("");
      P.innerHTML = `<div class="arow"><span class="abadge" style="background:${Z.color}">${sel + 1}</span>
          <select data-chtype aria-label="Type de zone">${Object.entries(ZONES).filter(([, o]) => o.geom === g).map(([k, o]) => `<option value="${k}" ${k === z.type ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>
          <b class="amz" id="amz">${fmtMeasure(z, st.zones)}</b></div>
        ${cut > 0.5 ? `<p class="sm mut">${num(areaM2(z.pts), 1)} m² tracés, dont ${num(cut, 1)} m² déduits (bâti et zones tracées par-dessus).</p>` : ""}
        ${Z.b ? `<label class="sm afld">${esc(Z.b[0])} <input data-b type="number" step="any" inputmode="decimal" value="${esc(bOf(z))}"></label>` : ""}
        ${z.type !== "exclu" ? `<p class="sm">Dans le devis : ${zoneLines(z, st.zones).map(([pre, q]) => `${esc(findCat(pre)?.libelle.split(" (")[0] || pre)} ${num(q)}`).join(" · ") || "—"} · <b>${eur(zonePrix(z, st.zones))} HT</b></p>` : `<p class="sm mut">Cette surface est retirée des zones tracées avant elle, sans ligne dans le devis.</p>`}
        <p class="mut sm">${g === "pt" ? "Faites glisser un arbre pour le déplacer. Touchez-le puis « Retirer » pour l'enlever." : "Faites glisser les points blancs pour ajuster le contour. Les petits points au milieu des côtés ajoutent un coin. Touchez un point puis « Retirer le point » pour l'enlever."}</p>
        <div class="acts2">${selV >= 0 && z.pts.length > MIN_PTS[g] ? `<button type="button" class="btn" data-delpt>Retirer le point</button>` : ""}${g !== "poly" ? `<button type="button" class="btn" data-more>${ICON.plus}<span>${g === "pt" ? "Ajouter des arbres" : "Prolonger"}</span></button>` : ""}<button type="button" class="btn ghost danger" data-delz>${ICON.trash}<span>Supprimer</span></button><button type="button" class="btn primary" data-done>${ICON.check}<span>OK</span></button></div>`;
      return;
    }
    pill("");
    P.innerHTML = `<p class="mut sm atitle">${st.zones.length ? "Ajouter une zone :" : st.center ? "Que voulez-vous mesurer ? Choisissez puis touchez la photo." : "Cherchez l'adresse du terrain, ou « Me localiser » si vous êtes sur place."}</p>
      <div class="achips">${st.parcelle ? `<button type="button" class="achip auto" data-auto>${ICON.check}<span>Terrain entier</span></button>` : ""}${Object.entries(ZONES).map(([k, Z]) => `<button type="button" class="achip" data-type="${k}"><span class="dot" style="background:${Z.color}"></span>${esc(Z.short)}</button>`).join("")}</div>
      ${st.parcelle ? `<p class="sm mut">Parcelle cadastrale ${esc(st.parcelle.ref)} · ${num(st.parcelle.contenance, 0)} m². « Terrain entier » reprend le contour de la parcelle et déduit la maison.</p>` : ""}
      ${st.zones.length ? `<div class="azl">${st.zones.map((z, n) => { const Z = ZONES[z.type]; return `<button type="button" data-sel="${n}"><span class="abadge" style="background:${Z.color}">${n + 1}</span><span class="azn">${esc(Z.label)}<small>${fmtMeasure(z, st.zones)}</small></span><b>${z.type === "exclu" ? "—" : eur(zonePrix(z, st.zones))}</b></button>`; }).join("")}</div>
      <p class="atot">Estimation : <b>${eur(tot)} HT</b></p><p class="mut sm">Les surfaces tracées par-dessus une autre (massif dans la pelouse, terrasse…) sont déduites automatiquement. Touchez une zone pour la modifier.</p>` : ""}`;
  }
  function render() { if (mode === "draw") map.doubleClickZoom.disable(); else map.doubleClickZoom.enable(); drawZones(); drawHandles(); panel(); }
  function select(n) { mode = "edit"; sel = n; selV = -1; render(); }
  function startDraw(type, from) { mode = "draw"; sel = -1; drawing = from || { type, pts: [] }; render(); }
  function endDraw() {
    const g = geomOf(drawing);
    if (drawing.pts.length < MIN_PTS[g]) return toast(g === "poly" ? "Posez au moins 3 points." : g === "line" ? "Posez au moins 2 points." : "Touchez au moins un arbre.");
    const i = st.zones.indexOf(drawing);
    if (i < 0) { drawing.b = zoneDefaultB(drawing); drawing.bAuto = ZONES[drawing.type].b?.[1] === "perim"; st.zones.push(drawing); }
    const n = i < 0 ? st.zones.length - 1 : i; drawing = null; select(n);
  }

  map.on("click", e => {
    if (mode === "draw") {
      const g = geomOf(drawing), first = drawing.pts[0];
      if (g === "poly" && drawing.pts.length > 2) { const a = map.latLngToContainerPoint(first), b = map.latLngToContainerPoint(e.latlng); if (Math.hypot(a.x - b.x, a.y - b.y) < 22) return endDraw(); }
      drawing.pts.push(g === "pt" ? [e.latlng.lat, e.latlng.lng] : snap(e.latlng)); render();
    } else if (mode === "edit") { mode = null; sel = -1; render(); }
  });
  $("#apanel").addEventListener("click", async e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.type) { if (!st.center) return toast("Cherchez d'abord l'adresse du terrain."); return startDraw(t.dataset.type); }
    if (t.dataset.sel != null) { const z = st.zones[+t.dataset.sel]; select(+t.dataset.sel); map.fitBounds(L.latLngBounds(z.pts), { padding: [40, 40], maxZoom: 21 }); return; }
    if (t.hasAttribute("data-undo")) { drawing.pts.pop(); return render(); }
    if (t.hasAttribute("data-cancel")) { const i = st.zones.indexOf(drawing); drawing = null; mode = null; if (i >= 0) return select(i); return render(); }
    if (t.hasAttribute("data-end")) return endDraw();
    if (t.hasAttribute("data-done")) { mode = null; sel = -1; return render(); }
    if (t.hasAttribute("data-delpt")) { st.zones[sel].pts.splice(selV, 1); selV = -1; return render(); }
    if (t.hasAttribute("data-more")) { const z = st.zones[sel]; return startDraw(z.type, z); }
    if (t.hasAttribute("data-delz")) { st.zones.splice(sel, 1); mode = null; sel = -1; return render(); }
    if (t.hasAttribute("data-auto")) {
      t.disabled = true; t.querySelector("span").textContent = "Recherche de la maison…";
      const ring = geoRings(st.parcelle.geometry).map(r => r.slice(0, -1)).sort((a, b) => areaM2(b) - areaM2(a))[0];
      const bati = await batimentsSur(st.parcelle.geometry);
      const z = { type: "tonte", pts: ring, minus: bati, b: 0 };
      st.zones.unshift(z); select(0); map.fitBounds(L.latLngBounds(ring), { padding: [24, 24], maxZoom: 21 });
      toast(bati.length ? `Terrain : ${num(areaM2(ring), 0)} m², ${bati.length > 1 ? bati.length + " bâtiments déduits" : "maison déduite"} (${num(areaM2(ring) - zoneArea(z), 0)} m²). Choisissez le type de surface.` : "Terrain repris. Bâtiments introuvables : tracez la maison avec « À exclure ».");
    }
  });
  $("#apanel").addEventListener("change", e => {
    if (e.target.matches("[data-chtype]")) { const z = st.zones[sel]; z.type = e.target.value; z.b = zoneDefaultB(z); z.bAuto = ZONES[z.type].b?.[1] === "perim"; return render(); }
    if (e.target.matches("[data-b]")) { st.zones[sel].b = +e.target.value || 0; st.zones[sel].bAuto = false; panel(); }
  });

  drawParcel();
  if (st.zones.length) map.fitBounds(L.latLngBounds(st.zones.flatMap(z => z.pts)), { padding: [30, 30], maxZoom: 21 });
  else if (addr) search(true);
  if (st.center) affinerPhoto(...st.center);
  render();

  const r = await p;
  const center = map.getCenter(); st.center = st.center || [center.lat, center.lng]; st.zoom = map.getZoom();
  map.remove();
  if (r !== "ok") return;
  if (!st.zones.length) return toast("Aucune zone tracée.");
  // Les lignes issues d'un métré précédent sont remplacées.
  doc.lignes = doc.lignes.filter(l => l.src !== "aerien");
  st.zones.forEach((z, n) => {
    const Z = ZONES[z.type], lines = zoneLines(z, st.zones);
    if (!lines.length) return;
    doc.lignes.push({ id: uid(), type: "titre", libelle: `Zone ${n + 1} · ${Z.label} – ${fmtMeasure(z, st.zones)}`, src: "aerien" });
    for (const [pre, q] of lines) {
      const c = findCat(pre);
      doc.lignes.push(Object.assign(c ? lineFromCat(c, q) : { id: uid(), type: "ligne", libelle: pre, unite: zoneUnit(z), qte: q, pu: 0, tva: 20, temps: 0, sap: false }, { src: "aerien" }));
    }
  });
  doc.aerien = st;
  toast("Devis rempli, création du plan…");
  try { doc.plan = await renderPlan(st); } catch { doc.plan = null; }
  rerender();
}

/* ---------- Plan imprimable : photo, zones numérotées, cotes, légende ---------- */
function mercator(lat, lon, z) {
  const s = 256 * 2 ** z, x = (lon + 180) / 360 * s;
  const sl = Math.sin(rad(lat)), y = (0.5 - Math.log((1 + sl) / (1 - sl)) / (4 * Math.PI)) * s;
  return [x, y];
}
async function renderPlan(st, W = 1200, H = 760) {
  const pts = st.zones.flatMap(z => z.pts).concat(st.parcelle?.geometry ? geoPts(st.parcelle.geometry) : []);
  if (!pts.length) return null;
  const zones = st.zones, HEAD = 64, cols = 2, LROW = 34, LEG = Math.ceil(zones.length / cols) * LROW + 30;
  let z = Math.min(st.nz || 19, 20);
  const fits = z => { const xy = pts.map(([a, b]) => mercator(a, b, z)); const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), xs, ys]; };
  while (z > 10) { const [w, h] = fits(z); if (w < W * .84 && h < H * .84) break; z--; }
  const [, , xs, ys] = fits(z);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const x0 = cx - W / 2, y0 = cy - H / 2;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = HEAD + H + LEG;
  const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, cv.height);
  // En-tête
  g.fillStyle = "#24603a"; g.fillRect(0, 0, W, HEAD);
  g.fillStyle = "#fff"; g.font = "700 24px sans-serif"; g.fillText("Plan des travaux", 22, 30);
  g.font = "16px sans-serif";
  const sous = [st.adresse, st.parcelle ? `Parcelle ${st.parcelle.ref} · ${num(st.parcelle.contenance, 0)} m²` : ""].filter(Boolean).join("  ·  ");
  g.fillText(sous.length > 110 ? sous.slice(0, 108) + "…" : sous, 22, 52);
  g.textAlign = "right"; g.fillText(new Date().toLocaleDateString("fr-FR"), W - 22, 30); g.textAlign = "left";
  // Photo
  g.save(); g.translate(0, HEAD); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.fillStyle = "#e8eee4"; g.fillRect(0, 0, W, H);
  const tiles = [];
  for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + W) / 256); tx++)
    for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + H) / 256); ty++)
      tiles.push(new Promise(res => {
        const im = new Image(); im.crossOrigin = "anonymous";
        im.onload = () => { g.drawImage(im, tx * 256 - x0, ty * 256 - y0); res(); }; im.onerror = () => res();
        im.src = IGN_ORTHO.replace("{z}", z).replace("{x}", tx).replace("{y}", ty);
        setTimeout(res, 8000);
      }));
  await Promise.all(tiles);
  g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, 0, W, H);
  const P = ([a, b]) => { const [x, y] = mercator(a, b, z); return [x - x0, y - y0]; };
  const path = (ring, close) => { g.beginPath(); ring.map(P).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); };
  if (st.parcelle?.geometry) { g.setLineDash([12, 8]); g.strokeStyle = "#ffeb3b"; g.lineWidth = 3; for (const ring of geoRings(st.parcelle.geometry)) { path(ring, true); g.stroke(); } g.setLineDash([]); }
  const hatch = (() => { const c = document.createElement("canvas"); c.width = c.height = 10; const h = c.getContext("2d"); h.fillStyle = "rgba(38,50,56,.75)"; h.fillRect(0, 0, 10, 10); h.strokeStyle = "rgba(255,255,255,.5)"; h.lineWidth = 2; h.beginPath(); h.moveTo(0, 10); h.lineTo(10, 0); h.stroke(); return g.createPattern(c, "repeat"); })();
  const cote = (a, b) => {
    const d = distM(a, b), [x1, y1] = P(a), [x2, y2] = P(b);
    if (d < 1.5 || Math.hypot(x2 - x1, y2 - y1) < 46) return;
    let ang = Math.atan2(y2 - y1, x2 - x1); if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
    g.save(); g.translate((x1 + x2) / 2, (y1 + y2) / 2); g.rotate(ang);
    g.font = "600 14px sans-serif"; g.textAlign = "center"; g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.8)"; g.lineJoin = "round";
    const t = num(d, 1) + " m"; g.strokeText(t, 0, -6); g.fillStyle = "#fff"; g.fillText(t, 0, -6); g.restore();
  };
  zones.forEach(zn => {
    const Z = ZONES[zn.type], gm = geomOf(zn);
    if (gm === "poly") {
      path(zn.pts, true); g.fillStyle = zn.type === "exclu" ? hatch : Z.color + "70"; g.fill(); g.lineWidth = 3; g.strokeStyle = Z.color; g.stroke();
      if (zn.minus?.length) { g.save(); path(zn.pts, true); g.clip(); for (const b of zn.minus) { path(b, true); g.fillStyle = hatch; g.fill(); } g.restore(); }
    } else if (gm === "line") { path(zn.pts, false); g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = 11; g.strokeStyle = "rgba(0,0,0,.55)"; g.stroke(); g.lineWidth = 7; g.strokeStyle = Z.color; g.stroke(); }
  });
  zones.forEach(zn => { const gm = geomOf(zn); if (gm === "pt") return; zn.pts.forEach((p, i) => { const q = zn.pts[i + 1] || (gm === "poly" ? zn.pts[0] : null); if (q) cote(p, q); }); });
  const rond = (x, y, n, color, r = 15) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = "700 15px sans-serif"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,.55)"; g.strokeText(n, x, y + 5); g.fillText(n, x, y + 5); g.textAlign = "left"; };
  zones.forEach((zn, n) => {
    const Z = ZONES[zn.type];
    if (geomOf(zn) === "pt") zn.pts.forEach(p => { const [x, y] = P(p); rond(x, y, n + 1, Z.color, 12); });
    else { const [x, y] = P(labelPoint(zn, zones)); rond(x, y, n + 1, Z.color); }
  });
  // Nord et échelle
  g.save(); g.translate(W - 40, 46); g.fillStyle = "rgba(0,0,0,.6)"; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -18); g.lineTo(9, 10); g.lineTo(0, 4); g.lineTo(-9, 10); g.closePath(); g.fill();
  g.font = "700 12px sans-serif"; g.textAlign = "center"; g.fillText("N", 0, 22); g.restore(); g.textAlign = "left";
  const lat = st.center?.[0] ?? pts[0][0], mpp = 156543.03392 * Math.cos(rad(lat)) / 2 ** z;
  const nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find(m => m / mpp >= 110) || 500, bw = nice / mpp;
  g.fillStyle = "rgba(255,255,255,.88)"; g.fillRect(14, H - 42, bw + 70, 30);
  g.fillStyle = "#18231b"; g.fillRect(24, H - 24, bw, 6); g.fillStyle = "#fff"; g.fillRect(24 + bw / 2, H - 23, bw / 2 - 1, 4);
  g.fillStyle = "#18231b"; g.font = "600 13px sans-serif"; g.fillText(nice + " m", 30 + bw, H - 18);
  g.restore();
  // Légende
  g.translate(0, HEAD + H);
  g.fillStyle = "#18231b"; g.font = "600 13px sans-serif"; g.fillStyle = "#5d6b60";
  g.fillText("Mesures indicatives sur photo aérienne IGN, confirmées sur place.", 22, LEG - 10);
  zones.forEach((zn, n) => {
    const Z = ZONES[zn.type], x = 22 + (n % cols) * (W / cols), y = 8 + Math.floor(n / cols) * LROW;
    rond(x + 13, y + 14, n + 1, Z.color, 13);
    g.fillStyle = "#18231b"; g.font = "600 16px sans-serif"; g.fillText(Z.label, x + 36, y + 20);
    const lw = g.measureText(Z.label).width; g.font = "16px sans-serif"; g.fillStyle = "#3c4a40";
    const cut = geomOf(zn) === "poly" && zn.minus?.length ? " (bâti déduit)" : "";
    g.fillText(" — " + fmtMeasure(zn, zones) + cut, x + 36 + lw, y + 20);
  });
  try { return cv.toDataURL("image/jpeg", .85); } catch { return null; }
}
// GeoJSON → anneaux [lat, lon]
function geoRings(gm) { const polys = gm.type === "MultiPolygon" ? gm.coordinates : gm.type === "Polygon" ? [gm.coordinates] : []; return polys.map(p => p[0].map(([lo, la]) => [la, lo])); }
const geoPts = gm => geoRings(gm).flat();

/* ---------- Météo (Open-Meteo, gratuit, sans clé) ---------- */
let meteoMem = null, meteoLoading = false;
function meteoIcon(code) {
  if (code >= 95) return "⛈️"; if (code >= 71 && code <= 77 || code === 85 || code === 86) return "❄️";
  if (code >= 51) return "🌧️"; if (code >= 45) return "🌫️"; if (code >= 2) return "⛅"; return "☀️";
}
function meteo() {
  if (!meteoMem) { try { meteoMem = JSON.parse(localStorage.getItem("seve-meteo") || "null"); } catch { meteoMem = null; } }
  const fresh = meteoMem && meteoMem.v === 2 && Date.now() - meteoMem.at < 3 * 3600e3;
  if (!fresh && !meteoLoading && navigator.onLine) loadMeteo();
  return meteoMem?.days || null;
}
async function loadMeteo() {
  meteoLoading = true;
  try {
    const base = db.settings.adresse || db.settings.ville ? await geoOf(db.settings) : null;
    const g = base || db.chantiers.map(s => s.geo).find(Boolean) || { lat: 43.6109, lon: 3.8772 }; // Montpellier par défaut
    if (!g) return;
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&daily=weather_code,precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max&timezone=Europe%2FParis&forecast_days=10`;
    const j = await (await fetch(u)).json();
    const days = {};
    j.daily.time.forEach((d, i) => days[d] = { code: j.daily.weather_code[i], mm: j.daily.precipitation_sum[i] || 0, prob: j.daily.precipitation_probability_max[i] || 0, tmax: j.daily.temperature_2m_max[i], tmin: j.daily.temperature_2m_min[i], vent: j.daily.wind_speed_10m_max[i] });
    meteoMem = { v: 2, at: Date.now(), days }; localStorage.setItem("seve-meteo", JSON.stringify(meteoMem));
    if (route().name === "planning" || route().name === "dashboard") render();
  } catch { /* hors connexion : pas de météo */ } finally { meteoLoading = false; }
}
const pluieForte = m => m && (m.mm >= (+db.settings.pluieSeuil || 5) || (m.prob >= 80 && m.mm >= 2));
function meteoBadge(d) {
  const m = meteo()?.[d]; if (!m) return "";
  return `<small class="mto ${pluieForte(m) ? "wet" : ""}" title="${m.mm} mm, ${m.prob} % de risque, ${Math.round(m.tmax)} °C, vent ${Math.round(m.vent)} km/h">${meteoIcon(m.code)} ${Math.round(m.tmax)}°${m.mm >= 1 ? ` · ${num(m.mm, 0)} mm` : ""}</small>`;
}
// Jours de pluie forte à venir où des interventions sont prévues
function alertesPluie(fromDay, toDay) {
  const days = meteo(); if (!days) return [];
  return Object.entries(days).filter(([d, m]) => d >= today() && d >= fromDay && d <= toDay && pluieForte(m) && !db.intemperies.includes(d))
    .map(([d, m]) => ({ d, m, ints: db.interventions.filter(i => i.date === d && i.statut === "prevu") })).filter(a => a.ints.length);
}
// Prévenir les clients d'un report : SMS préremplis, un par client
async function prevenirClients(moved, from, to) {
  const seen = new Set(), rows = [];
  for (const it of moved) {
    const ch = chantierOf(it), c = clientOf(ch); if (!c || seen.has(c.id)) continue; seen.add(c.id);
    const txt = `Bonjour, en raison de la météo, notre passage du ${fdateLong(from)} est reporté au ${fdateLong(to)}. Merci de votre compréhension. ${db.settings.societe}`;
    rows.push({ c, txt });
  }
  if (!rows.length) return;
  const sms = (tel, txt) => `sms:${tel.replace(/\s/g, "")}?body=${encodeURIComponent(txt)}`;
  await modal("Prévenir les clients", `<p class="mut">Touchez un client pour ouvrir le SMS déjà rédigé, puis envoyez-le.</p><div class="pick">${rows.map(({ c, txt }) => c.tel
    ? `<a class="btn big" href="${sms(c.tel, txt)}">${ICON.mail}<span>${esc(clientName(c))}<small>${esc(c.tel)}</small></span></a>`
    : c.email ? `<a class="btn big" href="mailto:${esc(c.email)}?subject=${encodeURIComponent("Report de notre passage")}&body=${encodeURIComponent(txt)}">${ICON.mail}<span>${esc(clientName(c))}<small>e-mail</small></span></a>`
    : `<p class="btn big" aria-disabled="true">${esc(clientName(c))}<small>pas de téléphone</small></p>`).join("")}</div>`, { actions: [{ label: "Terminé", cls: "primary", value: () => true }] });
}

/* ---------- Tournée optimisée ---------- */
function ordreTournee(start, stops) {
  // Plus proche voisin, puis amélioration 2-opt (distance à vol d'oiseau)
  const rest = stops.slice(), route = []; let cur = start;
  while (rest.length) { let bi = 0, bd = Infinity; rest.forEach((s, i) => { const d = distM(cur, s.p); if (d < bd) { bd = d; bi = i; } }); cur = rest[bi].p; route.push(rest.splice(bi, 1)[0]); }
  const len = r => r.reduce((s, x, i) => s + distM(i ? r[i - 1].p : start, x.p), 0);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) for (let k = i + 1; k < route.length; k++) {
      const n = route.slice(0, i).concat(route.slice(i, k + 1).reverse(), route.slice(k + 1));
      if (len(n) + 1 < len(route)) { route.splice(0, route.length, ...n); improved = true; }
    }
  }
  return { route, km: len(route) / 1000 };
}
async function tournee(day) {
  if (!navigator.onLine) return toast("Il faut une connexion pour localiser les chantiers.");
  const ints = db.interventions.filter(i => i.date === day && i.statut !== "annule" && i.chantierId);
  const groups = [...new Set(ints.map(i => i.equipeId || ""))];
  toast("Localisation des chantiers…");
  const depot = await geoOf(db.settings);
  const blocks = [];
  for (const eq of groups) {
    const its = ints.filter(i => (i.equipeId || "") === eq);
    const stops = [];
    for (const it of its) {
      const same = stops.find(s => s.it.chantierId === it.chantierId); if (same) { same.autres.push(it); continue; }
      const g = await geoOf(chantierOf(it)); if (g) stops.push({ it, autres: [], p: [g.lat, g.lon] });
    }
    if (!stops.length) continue;
    const start = depot ? [depot.lat, depot.lon] : stops[0].p;
    const before = stops.slice().sort((a, b) => (a.it.ordre ?? 99) - (b.it.ordre ?? 99));
    const kmAvant = before.reduce((s, x, i) => s + distM(i ? before[i - 1].p : start, x.p), 0) / 1000;
    const { route, km } = ordreTournee(start, stops);
    const mapsUrl = "https://www.google.com/maps/dir/?api=1" + (depot ? `&origin=${depot.lat},${depot.lon}` : "") + `&destination=${route[route.length - 1].p.join(",")}` + (route.length > 1 ? "&waypoints=" + route.slice(0, -1).slice(0, 9).map(s => s.p.join(",")).join("|") : "") + "&travelmode=driving";
    blocks.push({ eq, route, km, kmAvant, mapsUrl, manque: its.length - stops.reduce((n, s) => n + 1 + s.autres.length, 0) });
  }
  if (!blocks.length) return toast("Aucun chantier localisable ce jour-là (adresses manquantes ?).");
  const r = await modal(`Tournées du ${fdateLong(day)}`, blocks.map(b => `<section class="tour"><h3><span class="dot" style="background:${byId("equipes", b.eq)?.couleur || "#8a8f87"}"></span>${esc(byId("equipes", b.eq)?.nom || "Sans équipe")}</h3>
    <ol>${depot ? `<li class="mut">Départ : dépôt (${esc(db.settings.ville || "entreprise")})</li>` : ""}${b.route.map(s => `<li><b>${esc(chantierOf(s.it)?.nom || s.it.libelle)}</b><small>${esc(fullAddr(chantierOf(s.it)))}</small></li>`).join("")}</ol>
    <p class="sm">≈ ${num(b.km * 1.3, 0)} km par la route${b.kmAvant > b.km + .2 ? ` <b class="pos">au lieu de ≈ ${num(b.kmAvant * 1.3, 0)} km</b>` : ""}${b.manque ? ` · ${b.manque} chantier(s) sans adresse` : ""}</p>
    <a class="btn sm" href="${b.mapsUrl}" target="_blank" rel="noopener">${ICON.map}<span>Ouvrir l'itinéraire</span></a></section>`).join("") + `<p class="mut sm">Distances estimées à vol d'oiseau × 1,3. ${depot ? "" : "Renseignez l'adresse de l'entreprise dans Réglages pour partir du dépôt."}</p>`,
    { wide: true, actions: [{ label: "Fermer", cls: "ghost", value: () => null }, { label: "Appliquer cet ordre", cls: "primary", value: () => "ok" }] });
  if (r !== "ok") return;
  blocks.forEach(b => b.route.forEach((s, i) => [s.it, ...s.autres].forEach(x => x.ordre = i + 1)));
  toast("Ordre de passage enregistré"); rerender();
}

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
  tonte: { label: "Pelouse à tondre", geom: "poly", color: "#8bc34a", lines: a => [["Tonte de pelouse avec ramassage", a]] },
  gazon: { label: "Gazon à semer", geom: "poly", color: "#43a047", metre: "gazon", b: ["Terre végétale à apporter (cm)", 0] },
  rouleau: { label: "Gazon en rouleaux", geom: "poly", color: "#1b5e20", metre: "rouleau", b: ["Terre végétale à apporter (cm)", 0] },
  massif: { label: "Massif planté et paillé", geom: "poly", color: "#e08a3c", metre: "massif", b: ["Bordure acier (ml)", "perim"] },
  desherb: { label: "Massif à désherber", geom: "poly", color: "#a1887f", lines: a => [["Désherbage manuel", a]] },
  terrasse: { label: "Terrasse en dalles", geom: "poly", color: "#b0bec5", metre: "terrasse", b: ["Décaissement (cm)", 20] },
  allee: { label: "Allée gravillonnée", geom: "poly", color: "#d7ccc8", lines: a => [["Allée gravillonnée", a]] },
  haie: { label: "Haie à planter", geom: "line", color: "#2e7d32", metre: "haie", b: ["Largeur de paillage (m)", 1] },
  taille: { label: "Haie à tailler", geom: "line", color: "#cddc39", metre: "taille", b: ["Hauteur de la haie (m)", 1.8] },
  cloture: { label: "Clôture", geom: "line", color: "#eceff1", lines: a => [["Clôture panneaux rigides", a]] },
  bordure: { label: "Bordure acier", geom: "line", color: "#ff7043", lines: a => [["Bordure acier", a]] }
};
const zoneMeasure = z => ZONES[z.type].geom === "poly" ? areaM2(z.pts) : lengthM(z.pts);
const zoneUnit = z => ZONES[z.type].geom === "poly" ? "m²" : "ml";
function zoneLines(z) {
  const Z = ZONES[z.type], a = Math.round(zoneMeasure(z) * 10) / 10;
  if (Z.metre) return METRES[Z.metre].calc(a, +z.b || 0).filter(Boolean);
  return Z.lines(a);
}
function zoneDefaultB(z) {
  const Z = ZONES[z.type];
  if (!Z.b) return 0;
  return Z.b[1] === "perim" ? Math.round(lengthM(z.pts, true)) : Z.b[1];
}

/* ---------- Fenêtre de métré sur vue aérienne ---------- */
async function aerialQuote(doc) {
  if (!navigator.onLine) return toast("La vue aérienne a besoin d'une connexion internet.");
  try { await loadLeaflet(); } catch { return toast("Impossible de charger la carte. Vérifiez la connexion."); }
  const ch = chantierOf(doc), cl = clientOf(doc);
  const st = doc.aerien ? JSON.parse(JSON.stringify(doc.aerien)) : { zones: [] };
  const addr = fullAddr(ch) || fullAddr(cl) || "";
  const p = modal("Métré sur vue aérienne", `<div class="aer">
    <form class="aer-q" onsubmit="return false"><label class="search">${ICON.search}<input id="aq" type="search" value="${esc(addr)}" placeholder="Adresse du terrain" aria-label="Adresse du terrain" autocomplete="off"></label><button class="btn" id="ago">Chercher</button></form>
    <div class="aer-res" id="ares" hidden></div>
    <div class="amap" id="amap"></div>
    <div class="aer-tools">
      <select id="atype" aria-label="Type de zone">${Object.entries(ZONES).map(([k, z]) => `<option value="${k}">${z.label} (${z.geom === "poly" ? "surface" : "longueur"})</option>`).join("")}</select>
      <button class="btn primary" id="adraw">${ICON.plus}<span>Tracer</span></button>
      <button class="btn" id="aundo" hidden>Annuler le point</button>
      <button class="btn ok" id="aend" hidden>${ICON.check}<span>Terminer la zone</span></button>
    </div>
    <p class="mut sm" id="ahelp">Cherchez l'adresse, choisissez le type de zone puis touchez « Tracer » et posez les points sur la photo.</p>
    <div id="alist"></div>
    <p class="mut sm">Photos aériennes et cadastre : IGN (Géoplateforme). Les mesures sont indicatives : la photo peut dater de quelques années, et les arbres masquent le sol. Confirmez sur place pour les gros chantiers.</p>
  </div>`, { wide: true, actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Remplir le devis", cls: "primary", value: () => "ok" }] });
  const w = modal.current; w.querySelector(".modal").classList.add("modal-map");
  const map = L.map(w.querySelector("#amap"), { zoomControl: true, maxZoom: 21, attributionControl: true, tap: true }).setView(st.center || [46.6, 2.4], st.zoom || (st.center ? 19 : 6));
  L.tileLayer(IGN_ORTHO, { maxZoom: 21, maxNativeZoom: 19, attribution: "© IGN" }).addTo(map);
  const cad = L.tileLayer(IGN_CADASTRE, { maxZoom: 21, maxNativeZoom: 19, opacity: .8, minZoom: 15 }).addTo(map);
  L.control.layers(null, { "Cadastre": cad }, { position: "topright" }).addTo(map);
  setTimeout(() => map.invalidateSize(), 250);
  const layer = L.layerGroup().addTo(map);
  let parcLayer = null, drawing = null;

  const showParcel = async (lat, lon) => {
    try {
      const pa = await parcelleAt(lat, lon); if (!pa) return;
      st.parcelle = { ref: pa.ref, contenance: pa.contenance, geometry: pa.geometry };
      if (parcLayer) parcLayer.remove();
      parcLayer = L.geoJSON(pa.geometry, { style: { color: "#ffeb3b", weight: 3, fill: false, dashArray: "6 4" } }).addTo(map);
      redraw();
    } catch { /* cadastre facultatif */ }
  };
  const goTo = (lat, lon) => { map.setView([lat, lon], 19); st.center = [lat, lon]; showParcel(lat, lon); };
  const search = async () => {
    const q = w.querySelector("#aq").value.trim(); if (!q) return;
    const box = w.querySelector("#ares");
    try {
      const res = await geocode(q);
      if (!res.length) { box.hidden = false; box.innerHTML = `<p class="mut">Adresse introuvable.</p>`; return; }
      if (res.length === 1 || res[0].label.toLowerCase() === q.toLowerCase()) { box.hidden = true; return goTo(res[0].lat, res[0].lon); }
      box.hidden = false; box.innerHTML = res.map((r, i) => `<button type="button" class="pick-it" data-i="${i}"><span>${esc(r.label)}</span></button>`).join("");
      box.onclick = e => { const b = e.target.closest("[data-i]"); if (!b) return; const r = res[+b.dataset.i]; box.hidden = true; w.querySelector("#aq").value = r.label; goTo(r.lat, r.lon); };
    } catch { box.hidden = false; box.innerHTML = `<p class="mut">Recherche impossible pour le moment.</p>`; }
  };
  w.querySelector("#ago").addEventListener("click", search);
  w.querySelector("#aq").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); search(); } });

  function redraw() {
    layer.clearLayers();
    st.zones.forEach((z, n) => {
      const Z = ZONES[z.type], opt = { color: Z.color, weight: Z.geom === "line" ? 6 : 3, fillOpacity: .35 };
      const g = Z.geom === "poly" ? L.polygon(z.pts, opt) : L.polyline(z.pts, opt);
      g.addTo(layer).bindTooltip(`${n + 1}. ${Z.label} : ${num(zoneMeasure(z), 1)} ${zoneUnit(z)}`, { permanent: true, direction: "center", className: "atip" });
    });
    if (drawing) {
      const Z = ZONES[drawing.type];
      drawing.pts.forEach(pt => L.circleMarker(pt, { radius: 6, color: "#fff", weight: 2, fillColor: Z.color, fillOpacity: 1 }).addTo(layer));
      if (drawing.pts.length > 1) (Z.geom === "poly" && drawing.pts.length > 2 ? L.polygon(drawing.pts, { color: Z.color, dashArray: "6 6", fillOpacity: .2 }) : L.polyline(drawing.pts, { color: Z.color, dashArray: "6 6" })).addTo(layer);
    }
    const tot = st.zones.reduce((s, z) => s + zoneLines(z).reduce((t, [pre, q]) => t + (findCat(pre)?.pu || 0) * q, 0), 0);
    w.querySelector("#alist").innerHTML = (st.parcelle ? `<p class="sm">Parcelle cadastrale ${esc(st.parcelle.ref)} · ${num(st.parcelle.contenance, 0)} m²</p>` : "") + (st.zones.length ? `<table class="t azt"><tbody>${st.zones.map((z, n) => {
      const Z = ZONES[z.type];
      return `<tr><td><span class="dot" style="background:${Z.color}"></span>${n + 1}. ${esc(Z.label)}</td><td class="r"><b>${num(zoneMeasure(z), 1)} ${zoneUnit(z)}</b></td><td>${Z.b ? `<label class="sm">${esc(Z.b[0])} <input class="ab" type="number" step="any" inputmode="decimal" data-z="${n}" value="${esc(z.b)}"></label>` : ""}</td><td class="r"><button type="button" class="ib sm" data-del="${n}" aria-label="Supprimer la zone">${ICON.trash}</button></td></tr>`;
    }).join("")}</tbody></table><p class="r"><b>Estimation : ${eur(tot)} HT</b></p>` : "");
    const drawingNow = !!drawing;
    w.querySelector("#adraw").hidden = drawingNow; w.querySelector("#atype").disabled = drawingNow;
    w.querySelector("#aundo").hidden = !drawingNow || !drawing.pts.length; w.querySelector("#aend").hidden = !drawingNow;
    w.querySelector("#ahelp").textContent = drawingNow ? (ZONES[drawing.type].geom === "poly" ? "Touchez la photo pour poser les coins de la surface, puis « Terminer la zone »." : "Touchez la photo pour poser les points le long de la haie ou de la clôture, puis « Terminer la zone ».") : "Choisissez un type de zone puis touchez « Tracer ».";
  }
  map.on("click", e => { if (!drawing) return; drawing.pts.push([e.latlng.lat, e.latlng.lng]); redraw(); });
  w.querySelector("#adraw").addEventListener("click", () => { drawing = { type: w.querySelector("#atype").value, pts: [] }; redraw(); });
  w.querySelector("#aundo").addEventListener("click", () => { drawing.pts.pop(); redraw(); });
  w.querySelector("#aend").addEventListener("click", () => {
    const min = ZONES[drawing.type].geom === "poly" ? 3 : 2;
    if (drawing.pts.length < min) return toast(min === 3 ? "Posez au moins 3 points." : "Posez au moins 2 points.");
    drawing.b = zoneDefaultB(drawing); st.zones.push(drawing); drawing = null; redraw();
  });
  w.querySelector("#alist").addEventListener("click", e => { const b = e.target.closest("[data-del]"); if (b) { st.zones.splice(+b.dataset.del, 1); redraw(); } });
  w.querySelector("#alist").addEventListener("change", e => { const i = e.target.closest("[data-z]"); if (i) { st.zones[+i.dataset.z].b = +i.value || 0; redraw(); } });

  if (st.zones.length) {
    const all = st.zones.flatMap(z => z.pts); map.fitBounds(all, { padding: [30, 30], maxZoom: 20 });
    if (st.parcelle) parcLayer = L.geoJSON(st.parcelle.geometry, { style: { color: "#ffeb3b", weight: 3, fill: false, dashArray: "6 4" } }).addTo(map);
  } else if (addr) search();
  redraw();

  const r = await p;
  const center = map.getCenter(); st.center = st.center || [center.lat, center.lng]; st.zoom = map.getZoom();
  map.remove();
  if (r !== "ok") return;
  if (!st.zones.length) return toast("Aucune zone tracée.");
  // Les lignes issues d'un métré précédent sont remplacées.
  doc.lignes = doc.lignes.filter(l => l.src !== "aerien");
  for (const z of st.zones) {
    const Z = ZONES[z.type];
    doc.lignes.push({ id: uid(), type: "titre", libelle: `${Z.label} – ${num(zoneMeasure(z), 1)} ${zoneUnit(z)}`, src: "aerien" });
    for (const [pre, q] of zoneLines(z)) {
      const c = findCat(pre);
      doc.lignes.push(Object.assign(c ? lineFromCat(c, q) : { id: uid(), type: "ligne", libelle: pre, unite: zoneUnit(z), qte: q, pu: 0, tva: 20, temps: 0, sap: false }, { src: "aerien" }));
    }
  }
  doc.aerien = st;
  toast("Devis rempli, création du plan…");
  try { doc.plan = await renderPlan(st); } catch { doc.plan = null; }
  rerender();
}

/* ---------- Plan imprimable (photo aérienne + zones) ---------- */
function mercator(lat, lon, z) {
  const s = 256 * 2 ** z, x = (lon + 180) / 360 * s;
  const sl = Math.sin(rad(lat)), y = (0.5 - Math.log((1 + sl) / (1 - sl)) / (4 * Math.PI)) * s;
  return [x, y];
}
async function renderPlan(st, W = 1000, H = 640) {
  const pts = st.zones.flatMap(z => z.pts).concat(st.parcelle?.geometry ? geoPts(st.parcelle.geometry) : []);
  if (!pts.length) return null;
  let z = 19;
  const fits = z => { const xy = pts.map(([a, b]) => mercator(a, b, z)); const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), xs, ys]; };
  while (z > 10) { const [w, h] = fits(z); if (w < W * .85 && h < H * .85) break; z--; }
  const [, , xs, ys] = fits(z);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const x0 = cx - W / 2, y0 = cy - H / 2;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d"); g.fillStyle = "#e8eee4"; g.fillRect(0, 0, W, H);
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
  const P = ([a, b]) => { const [x, y] = mercator(a, b, z); return [x - x0, y - y0]; };
  if (st.parcelle?.geometry) { g.setLineDash([10, 6]); g.strokeStyle = "#ffeb3b"; g.lineWidth = 3; for (const ring of geoRings(st.parcelle.geometry)) { g.beginPath(); ring.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); } g.setLineDash([]); }
  st.zones.forEach((zn, n) => {
    const Z = ZONES[zn.type], xy = zn.pts.map(P);
    g.beginPath(); xy.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    if (Z.geom === "poly") { g.closePath(); g.fillStyle = Z.color + "66"; g.fill(); g.lineWidth = 3; } else g.lineWidth = 7;
    g.strokeStyle = Z.color; g.stroke();
    const [lx, ly] = xy.reduce((s, p) => [s[0] + p[0] / xy.length, s[1] + p[1] / xy.length], [0, 0]);
    const label = `${n + 1}. ${Z.label} : ${num(zoneMeasure(zn), 1)} ${zoneUnit(zn)}`;
    g.font = "600 17px sans-serif"; const tw = g.measureText(label).width;
    g.fillStyle = "rgba(0,0,0,.65)"; g.fillRect(lx - tw / 2 - 6, ly - 13, tw + 12, 24); g.fillStyle = "#fff"; g.fillText(label, lx - tw / 2, ly + 5);
  });
  try { return cv.toDataURL("image/jpeg", .8); } catch { return null; }
}
// GeoJSON du cadastre → anneaux [lat, lon]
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
  const fresh = meteoMem && Date.now() - meteoMem.at < 3 * 3600e3;
  if (!fresh && !meteoLoading && navigator.onLine) loadMeteo();
  return meteoMem?.days || null;
}
async function loadMeteo() {
  meteoLoading = true;
  try {
    const base = db.settings.adresse || db.settings.ville ? await geoOf(db.settings) : null;
    const g = base || db.chantiers.map(s => s.geo).find(Boolean);
    if (!g) return;
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&daily=weather_code,precipitation_sum,precipitation_probability_max,temperature_2m_max,wind_speed_10m_max&timezone=Europe%2FParis&forecast_days=10`;
    const j = await (await fetch(u)).json();
    const days = {};
    j.daily.time.forEach((d, i) => days[d] = { code: j.daily.weather_code[i], mm: j.daily.precipitation_sum[i] || 0, prob: j.daily.precipitation_probability_max[i] || 0, tmax: j.daily.temperature_2m_max[i], vent: j.daily.wind_speed_10m_max[i] });
    meteoMem = { at: Date.now(), days }; localStorage.setItem("seve-meteo", JSON.stringify(meteoMem));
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

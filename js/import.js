// Sève — importer des devis faits ailleurs (Excel, CSV, PDF).
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

/* ---------- Lecture des fichiers ---------- */
// Lecteur .xlsx minimal (un .xlsx est un zip de fichiers XML) : aucune bibliothèque externe.
async function unzip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), files = {};
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("ce n'est pas un fichier Excel (.xlsx) valide");
  let p = dv.getUint32(eocd + 16, true);
  const n = dv.getUint16(eocd + 10, true), td = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nl));
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
    files[name] = { method, data: u8.subarray(start, start + size) };
    p += 46 + nl + el + cl;
  }
  return async name => {
    const f = files[name]; if (!f) return null;
    if (f.method === 0) return td.decode(f.data);
    return new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  };
}
async function readXlsx(buf) {
  const get = await unzip(buf), xml = s => new DOMParser().parseFromString(s, "application/xml");
  const ss = await get("xl/sharedStrings.xml");
  const strings = ss ? [...xml(ss).getElementsByTagName("si")].map(si => [...si.getElementsByTagName("t")].map(t => t.textContent).join("")) : [];
  // Première feuille du classeur
  let path = "xl/worksheets/sheet1.xml";
  const wb = await get("xl/workbook.xml"), rels = await get("xl/_rels/workbook.xml.rels");
  if (wb && rels) {
    const first = xml(wb).getElementsByTagName("sheet")[0];
    const rid = first?.getAttribute("r:id") || first?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const rel = [...xml(rels).getElementsByTagName("Relationship")].find(r => r.getAttribute("Id") === rid);
    if (rel) { const t = rel.getAttribute("Target"); path = t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, ""); }
  }
  const sheet = await get(path);
  if (!sheet) throw new Error("feuille introuvable dans le fichier");
  const rows = [];
  for (const r of xml(sheet).getElementsByTagName("row")) {
    const row = [];
    for (const c of r.getElementsByTagName("c")) {
      const ref = c.getAttribute("r") || "", col = ref.replace(/\d+/g, "").split("").reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0]?.textContent;
      let val = t === "s" ? strings[+v] : t === "inlineStr" ? [...c.getElementsByTagName("t")].map(x => x.textContent).join("") : t === "b" ? (v === "1" ? "Oui" : "Non") : v;
      if (val !== undefined && t !== "s" && t !== "inlineStr" && t !== "str" && val !== "" && !isNaN(+val)) val = +val;
      row[col >= 0 ? col : row.length] = val ?? "";
    }
    rows.push(Array.from(row, x => x ?? ""));
  }
  return rows;
}
function readCSV(text) {
  const first = text.split(/\r?\n/).find(l => l.trim()) || "";
  const sep = [";", "\t", ","].map(s => [s, first.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
async function readTable(file) {
  const buf = await file.arrayBuffer();
  if (/\.xlsx$/i.test(file.name)) return readXlsx(buf);
  if (/\.xls$/i.test(file.name)) throw new Error("l'ancien format .xls n'est pas lu : ouvrez le fichier dans Excel et enregistrez-le en .xlsx ou en CSV");
  let text = new TextDecoder("utf-8").decode(buf);
  if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf); // CSV enregistré par Excel en français
  return readCSV(text.replace(/^﻿/, ""));
}

/* ---------- Interprétation des valeurs ---------- */
const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
function toNumber(v) {
  if (typeof v === "number") return v;
  let s = String(v ?? "").replace(/[€\s  ]/g, "").replace(/%$/, "");
  if (!s) return NaN;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return parseFloat(s);
}
function toDate(v) {
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return `${y}-${pad(+m[2])}-${pad(+m[1])}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}
function toStatut(v) {
  const s = norm(v);
  if (/accept|sign|valid|gagn|command|factur|bon pour accord/.test(s)) return "accepte";
  if (/refus|perdu|annul|abandon|sans suite|expir/.test(s)) return "refuse";
  if (/brouillon|en cours de redaction|a envoyer/.test(s)) return "brouillon";
  return "envoye";
}
const nearestTva = r => [20, 10, 5.5, 0].reduce((a, b) => Math.abs(b - r) < Math.abs(a - r) ? b : a);

/* ---------- Correspondance des colonnes ---------- */
const IMPORT_FIELDS = [
  ["numero", "N° du devis", /^(n|no|num|numero|ref|reference)\b|n° ?devis|numero|reference|^devis$/],
  ["date", "Date", /^date( du devis| de creation| d'emission)?$|^date/],
  ["client", "Client", /client|raison sociale|destinataire|^nom/],
  ["objet", "Objet", /objet|intitule|titre|affaire|chantier/],
  ["statut", "État (accepté, refusé…)", /statut|etat|etape/],
  ["designation", "Désignation d'une ligne", /designation|libelle|description|article|prestation|ouvrage/],
  ["qte", "Quantité", /^qte|quantite/],
  ["unite", "Unité", /^unite$|^u\.?$/],
  ["pu", "Prix unitaire HT", /prix unitaire|^p\.?u\.?|pu ht|prix ht/],
  ["tva", "Taux de TVA (%)", /taux|tva ?%|% ?tva/],
  ["ht", "Montant HT", /(total|montant|net).*h\.?t|^h\.?t\.?$|hors tax/],
  ["ttc", "Montant TTC", /t\.?t\.?c/]
];
function guessMapping(headers) {
  const map = {}, used = new Set();
  const order = ["pu", "tva", "ttc", "ht", "numero", "designation", "date", "client", "objet", "statut", "qte", "unite"];
  for (const k of order) {
    const re = IMPORT_FIELDS.find(f => f[0] === k)[2];
    const i = headers.findIndex((h, j) => !used.has(j) && re.test(norm(h)));
    if (i >= 0) { map[k] = i; used.add(i); }
  }
  // « Libellé » sans quantité ni prix unitaire : c'est l'objet du devis, pas une ligne d'article.
  if (map.designation !== undefined && map.qte === undefined && map.pu === undefined && map.objet === undefined) { map.objet = map.designation; delete map.designation; }
  return map;
}
function buildDevis(rows, map) {
  const val = (r, k) => map[k] === undefined || map[k] === "" ? "" : r[+map[k]];
  const groups = new Map();
  rows.forEach((r, i) => {
    if (!r.some(c => String(c).trim())) return;
    const key = String(val(r, "numero") || "").trim() || `#${i}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  });
  const out = [];
  for (const [key, rs] of groups) {
    const r0 = rs[0];
    const ht = toNumber(val(r0, "ht")), ttc = toNumber(val(r0, "ttc"));
    let tvaTaux = toNumber(val(r0, "tva"));
    if (isNaN(tvaTaux)) tvaTaux = ht > 0 && ttc > 0 ? nearestTva((ttc / ht - 1) * 100) : +db.settings.tvaDefaut || 20;
    if (tvaTaux > 0 && tvaTaux < 1) tvaTaux *= 100;
    let lignes;
    if (map.designation !== undefined && map.designation !== "") {
      lignes = rs.filter(r => String(val(r, "designation")).trim()).map(r => {
        const q = toNumber(val(r, "qte")), pu = toNumber(val(r, "pu")), lht = toNumber(val(r, "ht")), t = toNumber(val(r, "tva"));
        const qte = isNaN(q) ? 1 : q;
        return { id: uid(), type: "ligne", libelle: String(val(r, "designation")).trim(), unite: String(val(r, "unite") || "u"), qte, pu: !isNaN(pu) ? pu : !isNaN(lht) && qte ? round2(lht / qte) : 0, tva: isNaN(t) ? tvaTaux : (t < 1 && t > 0 ? t * 100 : t), temps: 0, sap: false };
      });
    }
    if (!lignes || !lignes.length) {
      const base = !isNaN(ht) ? ht : !isNaN(ttc) ? round2(ttc / (1 + tvaTaux / 100)) : 0;
      lignes = [{ id: uid(), type: "ligne", libelle: String(val(r0, "objet") || "Montant du devis (repris de l'ancien logiciel)"), unite: "forfait", qte: 1, pu: round2(base), tva: tvaTaux, temps: 0, sap: false }];
    }
    out.push({ numero: key.startsWith("#") ? "" : key, date: toDate(val(r0, "date")) || today(), client: String(val(r0, "client") || "").trim(), objet: String(val(r0, "objet") || "").trim(), statut: map.statut !== undefined && map.statut !== "" ? toStatut(val(r0, "statut")) : "envoye", lignes });
  }
  return out;
}

/* ---------- Enregistrement ---------- */
function findOrCreateClient(name, stats) {
  const n = norm(name) || "client sans nom";
  let c = db.clients.find(x => norm(clientName(x)) === n || norm(x.nom) === n || norm(x.societe) === n);
  if (c) return c;
  const pro = /\b(sarl|sas|sasu|eurl|sci|sa|syndic|copro|residence|societe|ste|ets|entreprise)\b/.test(n), coll = /\b(mairie|commune|ville de|departement|region|communaute)\b/.test(n);
  const m = String(name).trim().match(/^(m\.? et mme|mme|madame|monsieur|m\.|mr|mlle)\s+(.*)$/i);
  c = { id: uid(), createdAt: today(), type: coll ? "collectivite" : pro ? "pro" : "particulier", civilite: m ? ({ "m": "M.", "m.": "M.", "mr": "M.", "monsieur": "M.", "mme": "Mme", "madame": "Mme", "mlle": "Mme" }[norm(m[1]).replace(/\s+/g, " ")] || "M. et Mme") : "", nom: m ? m[2] : String(name).trim() || "Client sans nom", prenom: "", societe: pro || coll ? String(name).trim() : "", notes: "Créé lors de l'import des devis", source: "Client existant" };
  db.clients.push(c); stats.clients++;
  return c;
}
function saveImported(list, extra = {}) {
  const stats = { devis: 0, doublons: 0, clients: 0 };
  for (const it of list) {
    if (it.numero && db.devis.some(d => d.numero === it.numero)) { stats.doublons++; continue; }
    const c = findOrCreateClient(it.client, stats);
    const numero = it.numero || nextNumber("devis", it.date);
    const m = numero.match(/^(.+)-(\d{4})-(\d+)$/);
    if (m && m[1] === db.settings.prefixDevis) { db.counters.devis = db.counters.devis || {}; db.counters.devis[m[2]] = Math.max(db.counters.devis[m[2]] || 0, +m[3]); }
    db.devis.push(Object.assign({ id: uid(), numero, clientId: c.id, chantierId: "", date: it.date, validite: addDays(it.date, +db.settings.validiteDevis || 30), objet: it.objet, statut: it.statut, lignes: it.lignes, remise: 0, acompte: 0, notes: "", factureIds: [], importe: today() }, it.extra || {}, extra));
    stats.devis++;
  }
  save();
  return stats;
}

/* ---------- Écrans ---------- */
async function importDevis() {
  const r = await modal("Importer des devis déjà faits", `<p class="mut">Récupérez l'historique de votre ancien logiciel ou de vos fichiers. Les clients absents de Sève sont créés automatiquement, et les devis déjà présents (même numéro) sont ignorés.</p>
    <div class="menu-col">
      <button class="btn big" data-a2="tab">${ICON.down}<span>Depuis un fichier Excel ou CSV</span><small>Export de votre ancien logiciel ou votre propre tableau</small></button>
      <button class="btn big" data-a2="pdf">${ICON.quote}<span>Depuis des fichiers PDF</span><small>Le PDF est rangé avec le devis, vous complétez le montant</small></button>
      <button class="btn ghost" data-a2="modele">${ICON.down}<span>Télécharger un modèle Excel à remplir</span></button>
    </div>`, { wide: true });
  void r;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a2]"); if (!b) return;
  const k = b.dataset.a2; modal.current?.close(null);
  if (k === "modele") downloadCSV("modele-import-devis.csv", [["N° devis", "Date", "Client", "Objet", "Statut", "Désignation", "Quantité", "Unité", "Prix unitaire HT", "Taux TVA"], ["DE-2025-0101", "12/03/2025", "M. Dupont", "Création de massifs", "Accepté", "Préparation du sol", 40, "m²", 3.2, 20], ["DE-2025-0101", "12/03/2025", "M. Dupont", "Création de massifs", "Accepté", "Plantation d'arbustes", 12, "u", 32, 20], ["DE-2025-0102", "20/03/2025", "Résidence Les Pins", "Taille des haies", "Refusé", "Taille de haie", 80, "ml", 4.5, 20]]);
  if (k === "tab" || k === "pdf") { const inp = document.createElement("input"); inp.type = "file"; if (k === "tab") inp.accept = ".xlsx,.xls,.csv,.txt"; else { inp.accept = "application/pdf,.pdf"; inp.multiple = true; } inp.onchange = () => (k === "tab" ? importTable(inp.files[0]) : importPDFs([...inp.files])); inp.click(); }
});
async function importTable(file) {
  if (!file) return;
  let rows;
  try { rows = await readTable(file); } catch (e) { return toast("Lecture impossible : " + e.message); }
  rows = rows.filter(r => r.some(c => String(c).trim()));
  if (rows.length < 2) return toast("Le fichier est vide");
  // La ligne d'en-têtes est la première qui contient au moins 2 cellules de texte
  const hi = Math.max(0, rows.findIndex(r => r.filter(c => typeof c === "string" && c.trim() && isNaN(toNumber(c))).length >= 2));
  const headers = rows[hi].map(String), data = rows.slice(hi + 1);
  let map = guessMapping(headers);
  const optsFor = k => `<option value="">— Aucune —</option>${headers.map((h, i) => `<option value="${i}" ${map[k] === i ? "selected" : ""}>${esc(h || "Colonne " + (i + 1))}</option>`).join("")}`;
  const preview = () => {
    const list = buildDevis(data, map), dup = list.filter(d => d.numero && db.devis.some(x => x.numero === d.numero)).length;
    const newC = new Set(list.map(d => norm(d.client)).filter(n => !db.clients.some(x => norm(clientName(x)) === n || norm(x.nom) === n || norm(x.societe) === n))).size;
    return `<p><b>${list.length} devis trouvés</b>${dup ? ` · ${dup} déjà présent(s), ignoré(s)` : ""} · ${newC} nouveau(x) client(s)</p>
      <table class="t"><thead><tr><th>N°</th><th>Date</th><th>Client</th><th class="r">HT</th><th>État</th></tr></thead><tbody>${list.slice(0, 6).map(d => `<tr><td>${esc(d.numero || "(nouveau n°)")}</td><td>${fdate(d.date)}</td><td>${esc(d.client || "—")}<small>${esc(d.objet)}${d.lignes.length > 1 ? ` · ${d.lignes.length} lignes` : ""}</small></td><td class="r">${eur(totals({ lignes: d.lignes }).htNet)}</td><td>${badge(d.statut)}</td></tr>`).join("")}</tbody></table>${list.length > 6 ? `<p class="mut sm">… et ${list.length - 6} autre(s).</p>` : ""}`;
  };
  const p = modal("Importer « " + file.name + " »", `<p class="mut">Vérifiez à quelle colonne de votre fichier correspond chaque information. Sève a fait une première proposition.</p>
    <div class="grid2 imap">${IMPORT_FIELDS.map(([k, l]) => `<div class="fld"><label for="m_${k}">${esc(l)}</label><select id="m_${k}" data-m="${k}">${optsFor(k)}</select></div>`).join("")}</div>
    <p class="hint">Une ligne par devis : renseignez au moins le client et le montant HT ou TTC. Une ligne par article : renseignez aussi le n° du devis et la désignation, et les articles seront regroupés par devis.</p>
    <div id="ipv">${preview()}</div>`, { wide: true, actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Importer", cls: "primary", value: () => true }] });
  const w = modal.current;
  w.querySelector(".imap").addEventListener("change", e => { const k = e.target.dataset.m; if (k) { map[k] = e.target.value === "" ? undefined : +e.target.value; w.querySelector("#ipv").innerHTML = preview(); } });
  if (!await p) return;
  const list = buildDevis(data, map);
  if (!list.some(d => d.client || totals({ lignes: d.lignes }).htNet)) return toast("Rien à importer : vérifiez les colonnes Client et Montant");
  const s = saveImported(list);
  await modal("Import terminé", `<p><b>${s.devis} devis importé(s)</b>${s.clients ? `, ${s.clients} client(s) créé(s)` : ""}${s.doublons ? `, ${s.doublons} déjà présent(s) ignoré(s)` : ""}.</p><p class="mut">Ils sont marqués « Importé » dans la liste des devis. Vous pouvez les ouvrir, les dupliquer pour refaire un devis semblable, ou les facturer.</p>`, { actions: [{ label: "Voir les devis", cls: "primary", value: () => true }] });
  dvFilter = "tous"; go("devis"); render();
}
async function importPDFs(files) {
  files = files.filter(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name));
  if (!files.length) return;
  const big = files.filter(f => f.size > 8e6);
  if (big.length) toast(`${big.length} fichier(s) de plus de 8 Mo ignoré(s)`);
  files = files.filter(f => f.size <= 8e6);
  // Préremplissage d'après le nom du fichier : « Devis DE-2025-0042 Dupont.pdf »
  const guess = f => {
    const base = f.name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ");
    const num = (base.match(/[A-Z]{1,5}[-_ ]?\d{2,4}[-_ ]?\d{1,6}/i) || [""])[0].replace(/[_ ]/g, "-");
    const date = toDate((base.match(/\d{1,2}[.\-\/]\d{1,2}[.\-\/]\d{2,4}|\d{4}-\d{2}-\d{2}/) || [""])[0]);
    const client = base.replace(/devis/ig, "").replace(num ? new RegExp(num.replace(/-/g, "[-_ ]?"), "i") : "", "").replace(/\d{1,2}[.\-\/]\d{1,2}[.\-\/]\d{2,4}|\d{4}-\d{2}-\d{2}/, "").replace(/[-–]+/g, " ").replace(/\s+/g, " ").trim();
    return { numero: num, date: date || today(), client };
  };
  const g = files.map(guess);
  const p = modal(`Importer ${files.length} PDF`, `<p class="mut">Complétez chaque devis. Le PDF d'origine reste consultable depuis la fiche du devis.</p>
    <datalist id="dlc">${db.clients.map(c => `<option value="${esc(clientName(c))}">`).join("")}</datalist>
    <div class="scrollx"><table class="t ipdf"><thead><tr><th>Fichier</th><th>N°</th><th>Date</th><th>Client</th><th>Objet</th><th class="r">Montant HT</th><th>État</th></tr></thead><tbody>
    ${files.map((f, i) => `<tr data-i="${i}"><td class="fn">${esc(f.name)}</td><td><input data-k="numero" value="${esc(g[i].numero)}" aria-label="Numéro"></td><td><input type="date" data-k="date" value="${g[i].date}" aria-label="Date"></td><td><input data-k="client" list="dlc" value="${esc(g[i].client)}" aria-label="Client" required></td><td><input data-k="objet" aria-label="Objet"></td><td><input data-k="ht" type="number" step="any" inputmode="decimal" aria-label="Montant HT"></td><td><select data-k="statut" aria-label="État"><option value="envoye">Envoyé</option><option value="accepte">Accepté</option><option value="refuse">Refusé</option></select></td></tr>`).join("")}
    </tbody></table></div>`, { wide: true, actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Importer", cls: "primary", value: w => [...w.querySelectorAll("tr[data-i]")].map(tr => Object.fromEntries([...tr.querySelectorAll("[data-k]")].map(x => [x.dataset.k, x.value.trim()]))) }] });
  const rows = await p;
  if (!rows) return;
  const list = [];
  for (let i = 0; i < files.length; i++) {
    const r = rows[i], pdf = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(files[i]); });
    const ht = toNumber(r.ht);
    list.push({ numero: r.numero, date: r.date || today(), client: r.client, objet: r.objet, statut: r.statut, lignes: [{ id: uid(), type: "ligne", libelle: r.objet || "Montant du devis (voir le PDF d'origine)", unite: "forfait", qte: 1, pu: isNaN(ht) ? 0 : ht, tva: +db.settings.tvaDefaut || 20, temps: 0, sap: false }], extra: { pdf, pdfNom: files[i].name } });
  }
  const s = saveImported(list);
  toast(`${s.devis} devis importé(s)${s.clients ? `, ${s.clients} client(s) créé(s)` : ""}${s.doublons ? `, ${s.doublons} doublon(s) ignoré(s)` : ""}`);
  dvFilter = "tous"; go("devis"); render();
}
function openPDF(d) {
  const [head, b64] = d.pdf.split(","), bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([u8], { type: "application/pdf" }));
  const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener";
  if (/iPhone|iPad/.test(navigator.userAgent)) a.download = d.pdfNom || "devis.pdf";
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  void head;
}

// Sève — clients, chantiers, devis, factures, contrats, ouvrages, équipes, réglages, impression.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

/* ======================= Clients ======================= */
const CLIENT_FIELDS = () => [
  { k: "type", label: "Type de client", type: "select", options: [["particulier", "Particulier"], ["pro", "Entreprise / copropriété"], ["collectivite", "Collectivité"]], def: "particulier" },
  { k: "civilite", label: "Civilité", type: "select", options: [["", "—"], ["M.", "M."], ["Mme", "Mme"], ["M. et Mme", "M. et Mme"]] },
  { k: "prenom", label: "Prénom" },
  { k: "nom", label: "Nom", req: true },
  { k: "societe", label: "Raison sociale (entreprise, syndic, mairie)", full: true },
  { k: "tel", label: "Téléphone", type: "tel" },
  { k: "email", label: "E-mail", type: "email" },
  { k: "adresse", label: "Adresse", full: true },
  { k: "cp", label: "Code postal" },
  { k: "ville", label: "Ville" },
  { k: "avanceImmediate", label: "Inscrit à l'avance immédiate du crédit d'impôt (URSSAF)", type: "checkbox", full: true, help: "Particulier uniquement : il ne paie que sa part, l'URSSAF vous verse le reste." },
  { k: "source", label: "Comment nous a-t-il connus ?", type: "select", options: [["", "—"], ...["Bouche à oreille", "Site internet", "Panneau de chantier", "Réseaux sociaux", "Pages jaunes", "Appel d'offres", "Client existant", "Autre"].map(x => [x, x])] },
  { k: "notes", label: "Notes", type: "textarea" }
];
async function editClient(c) {
  const r = await formModal(c ? "Modifier le client" : "Nouveau client", CLIENT_FIELDS(), c || {}, {
    onDelete: c ? () => {
      if (db.devis.some(d => d.clientId === c.id) || db.factures.some(f => f.clientId === c.id)) return toast("Ce client a des devis ou des factures : impossible de le supprimer");
      db.clients = db.clients.filter(x => x !== c); db.chantiers = db.chantiers.filter(x => x.clientId !== c.id); save(); go("clients");
    } : null
  });
  if (!r) return null;
  if (c) { Object.assign(c, r); rerender(); return c; }
  const n = Object.assign({ id: uid(), createdAt: today() }, r);
  db.clients.push(n); save();
  return n;
}
const caClient = id => db.factures.filter(f => f.clientId === id && f.statut !== "brouillon").reduce((s, f) => s + totals(f).htNet, 0);

function viewClients(root) {
  let q = "";
  const draw = () => {
    const list = db.clients.filter(c => (clientName(c) + " " + (c.ville || "") + " " + (c.tel || "") + " " + (c.email || "")).toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => clientName(a).localeCompare(clientName(b)));
    $(".res", root).innerHTML = list.length ? `<table class="t hover"><thead><tr><th>Client</th><th>Ville</th><th class="hide-s">Téléphone</th><th class="r">CA facturé HT</th></tr></thead><tbody>
      ${list.map(c => `<tr data-href="#/client/${c.id}"><td><a href="#/client/${c.id}"><b>${esc(clientName(c))}</b></a><small class="tag">${{ particulier: "Particulier", pro: "Entreprise", collectivite: "Collectivité" }[c.type]}</small></td><td>${esc(c.ville || "")}</td><td class="hide-s">${esc(c.tel || "")}</td><td class="r">${eur(caClient(c.id))}</td></tr>`).join("")}</tbody></table>` : empty(q ? "Aucun client ne correspond." : "Aucun client pour l'instant.");
  };
  root.innerHTML = head("Clients", `${db.clients.length} client${db.clients.length > 1 ? "s" : ""}`, btn("new", "Nouveau client", "plus", "primary")) +
    `<div class="toolbar"><label class="search">${ICON.search}<input type="search" placeholder="Rechercher un nom, une ville, un téléphone…" aria-label="Rechercher"></label></div><div class="card flush res"></div>`;
  $("input", root).addEventListener("input", e => { q = e.target.value; draw(); });
  rowLinks(root);
  on(root, { new: async () => { const c = await editClient(); if (c) go("client/" + c.id); } });
  draw();
}
function rowLinks(root) { root.addEventListener("click", e => { const tr = e.target.closest("tr[data-href]"); if (tr && !e.target.closest("a,button")) go(tr.dataset.href.replace(/^#\//, "")); }); }

function viewClient(root, id) {
  const c = byId("clients", id);
  if (!c) return go("clients");
  const chs = db.chantiers.filter(x => x.clientId === id);
  const dvs = db.devis.filter(x => x.clientId === id).sort((a, b) => b.date.localeCompare(a.date));
  const fcs = db.factures.filter(x => x.clientId === id).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const ctr = db.contrats.filter(x => x.clientId === id);
  const du = fcs.filter(f => f.statut !== "brouillon").reduce((s, f) => s + Math.max(0, resteDu(f)), 0);
  root.innerHTML = head(clientName(c), [c.societe && c.type === "particulier" ? esc(c.societe) : "", esc(fullAddr(c))].filter(Boolean).join(" · "), btn("edit", "Modifier", "", "ghost") + btn("devis", "Nouveau devis", "plus", "primary"), "clients") + `
  <div class="acts mb">
    ${c.tel ? `<a class="btn" href="tel:${esc(c.tel.replace(/\s/g, ""))}">${ICON.call}<span>${esc(c.tel)}</span></a>` : ""}
    ${c.email ? `<a class="btn" href="mailto:${esc(c.email)}">${ICON.mail}<span>${esc(c.email)}</span></a>` : ""}
    ${c.adresse ? `<a class="btn" href="${mapLink(c)}" target="_blank" rel="noopener">${ICON.map}<span>Itinéraire</span></a>` : ""}
  </div>
  <section class="kpis">${kpi("CA facturé HT", eur(caClient(id)), `${fcs.length} facture(s)`)}${kpi("Reste à payer", eur(du), du > 0 ? "TTC" : "Rien à encaisser")}${kpi("Devis", String(dvs.length), `${dvs.filter(d => d.statut === "accepte").length} accepté(s)`)}${kpi("Contrats", String(ctr.length), ctr.length ? eur(ctr.reduce((s, x) => s + (+x.montantHT || 0), 0)) + " HT / mois" : "Aucun")}</section>
  ${c.notes ? `<p class="note">${esc(c.notes)}</p>` : ""}
  <div class="cols">
    <section class="card"><div class="ch"><h2>Chantiers</h2><button class="btn sm" data-act="chantier">${ICON.plus}<span>Ajouter</span></button></div>
      ${chs.length ? `<ul class="list">${chs.map(s => `<li><a href="#/chantier/${s.id}"><b>${esc(s.nom)}</b><small>${esc(fullAddr(s))}${s.surface ? " · " + num(s.surface, 0) + " m²" : ""}</small></a>${badge(s.statut)}</li>`).join("")}</ul>` : `<p class="mut">Aucun chantier.</p>`}</section>
    <section class="card"><div class="ch"><h2>Devis</h2></div>${docList(dvs, "devis")}</section>
  </div>
  <section class="card"><div class="ch"><h2>Factures</h2><button class="btn sm" data-act="facture">${ICON.plus}<span>Facture</span></button></div>${docList(fcs, "facture")}</section>`;
  on(root, {
    edit: () => editClient(c),
    devis: () => newDevis(id),
    facture: () => newFacture({ clientId: id }),
    chantier: () => editChantier(null, { clientId: id, adresse: c.adresse, cp: c.cp, ville: c.ville })
  });
}
function docList(docs, kind) {
  if (!docs.length) return `<p class="mut">Aucun${kind === "facture" ? "e facture" : " devis"}.</p>`;
  return `<ul class="list">${docs.map(d => {
    const st = kind === "facture" ? factureStatut(d) : d.statut;
    const href = kind === "facture" ? `#/facture/${d.id}` : `#/devis/${d.id}`;
    return `<li><a href="${href}"><b>${esc(d.numero || "Brouillon")} · ${esc(d.objet || "")}</b><small>${fdate(d.date)} · ${eur(totals(d).ttc)} TTC</small></a>${badge(st)}</li>`;
  }).join("")}</ul>`;
}

/* ======================= Chantiers ======================= */
async function editChantier(s, defaults = {}) {
  const fields = [
    { k: "clientId", label: "Client", type: "select", req: true, options: [["", "— Choisir —"], ...db.clients.map(c => [c.id, clientName(c)])], full: true },
    { k: "nom", label: "Nom du chantier", req: true, full: true, ph: "Ex. : Création jardin arrière" },
    { k: "adresse", label: "Adresse du chantier", full: true },
    { k: "cp", label: "Code postal" }, { k: "ville", label: "Ville" },
    { k: "surface", label: "Surface du terrain (m²)", type: "number" },
    { k: "statut", label: "État", type: "select", options: [["prospect", "Prospect"], ["a_planifier", "À planifier"], ["en_cours", "En cours"], ["termine", "Terminé"]], def: "a_planifier" },
    { k: "notes", label: "Accès, contraintes, consignes (visible par les équipes)", type: "textarea" }
  ];
  const r = await formModal(s ? "Modifier le chantier" : "Nouveau chantier", fields, s || defaults, {
    onDelete: s ? () => { db.chantiers = db.chantiers.filter(x => x !== s); save(); go("chantiers"); } : null
  });
  if (!r) return null;
  if (!r.clientId) return toast("Choisissez un client");
  if (s) { Object.assign(s, r); rerender(); return s; }
  const n = Object.assign({ id: uid(), photos: [], createdAt: today() }, r);
  db.chantiers.push(n); save(); go("chantier/" + n.id);
  return n;
}
let chFilter = "actifs";
function viewChantiers(root) {
  const f = { actifs: s => s.statut !== "termine", prospect: s => s.statut === "prospect", en_cours: s => s.statut === "en_cours", termine: s => s.statut === "termine", tous: () => true };
  const list = db.chantiers.filter(f[chFilter]).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  root.innerHTML = head("Chantiers", `${db.chantiers.filter(f.actifs).length} chantier(s) actif(s)`, btn("new", "Nouveau chantier", "plus", "primary")) +
    `<div class="toolbar">${chips([["actifs", "Actifs"], ["prospect", "Prospects"], ["en_cours", "En cours"], ["termine", "Terminés"], ["tous", "Tous"]], chFilter)}</div>
    ${list.length ? `<div class="gridc">${list.map(s => {
      const cover = s.photos?.[s.photos.length - 1];
      const next = db.interventions.filter(i => i.chantierId === s.id && i.date >= today() && i.statut === "prevu").sort((a, b) => a.date.localeCompare(b.date))[0];
      return `<a class="card sc" href="#/chantier/${s.id}">${cover ? `<img src="${cover.data}" alt="">` : `<div class="ph">${ICON.site}</div>`}<div><div class="ch"><b>${esc(s.nom)}</b>${badge(s.statut)}</div><small>${esc(clientName(clientOf(s)))} · ${esc(s.ville || "")}</small>${next ? `<small class="nx">Prochaine intervention : ${fdate(next.date)}</small>` : ""}</div></a>`;
    }).join("")}</div>` : empty("Aucun chantier dans cette catégorie.")}`;
  on(root, { new: () => editChantier(), chip: k => { chFilter = k; render(); } });
}
const chips = (opts, cur) => `<div class="chips" role="tablist">${opts.map(([k, l]) => `<button role="tab" aria-selected="${k === cur}" class="chip ${k === cur ? "on" : ""}" data-act="chip" data-id="${k}">${esc(l)}</button>`).join("")}</div>`;

function rentabilite(s) {
  const fac = db.factures.filter(f => f.chantierId === s.id && f.statut !== "brouillon");
  const ca = fac.reduce((t, f) => t + totals(f).htNet, 0);
  const ints = db.interventions.filter(i => i.chantierId === s.id);
  let mo = 0, h = 0, est = false;
  for (const i of ints) {
    const pts = i.pointages || [];
    if (pts.length) for (const p of pts) { const hh = hoursOf(p); h += hh; mo += hh * (+byId("employes", p.employeId)?.cout || 0); }
    else if (i.statut === "fait") {
      const team = db.employes.filter(e => e.equipeId === i.equipeId);
      const n = team.length || 1, avg = team.length ? team.reduce((t, e) => t + (+e.cout || 0), 0) / team.length : 25;
      h += i.duree * n; mo += i.duree * n * avg; est = true;
    }
  }
  const dep = db.depenses.filter(d => d.chantierId === s.id);
  const achats = dep.reduce((t, d) => t + (+d.montant || 0), 0);
  const vendu = db.devis.filter(d => d.chantierId === s.id && d.statut === "accepte").reduce((t, d) => t + totals(d).htNet, 0);
  const base = Math.max(ca, vendu);
  return { ca, vendu, base, mo, h, est, achats, dep, marge: base - mo - achats };
}
function viewChantier(root, id) {
  const s = byId("chantiers", id);
  if (!s) return go("chantiers");
  const c = clientOf(s);
  const ints = db.interventions.filter(i => i.chantierId === id).sort((a, b) => b.date.localeCompare(a.date));
  const dvs = db.devis.filter(d => d.chantierId === id), fcs = db.factures.filter(f => f.chantierId === id);
  const r = rentabilite(s);
  root.innerHTML = head(s.nom, `<a href="#/client/${c?.id}">${esc(clientName(c))}</a> · ${esc(fullAddr(s))}`, btn("edit", "Modifier", "", "ghost") + btn("plan", "Planifier", "cal") + btn("devis", "Devis", "plus", "primary"), "chantiers") + `
  <div class="acts mb">${badge(s.statut)}${s.surface ? `<span class="tag">${num(s.surface, 0)} m²</span>` : ""}
    ${s.adresse ? `<a class="btn sm" href="${mapLink(s)}" target="_blank" rel="noopener">${ICON.map}<span>Itinéraire</span></a>` : ""}
    ${c?.tel ? `<a class="btn sm" href="tel:${esc(c.tel.replace(/\s/g, ""))}">${ICON.call}<span>Appeler le client</span></a>` : ""}</div>
  ${s.notes ? `<p class="note">${esc(s.notes).replace(/\n/g, "<br>")}</p>` : ""}
  <section class="card"><div class="ch"><h2>Rentabilité</h2><button class="btn sm" data-act="depense">${ICON.plus}<span>Achat / dépense</span></button></div>
    <div class="rent">
      <div><span>${r.vendu > r.ca ? "Vendu HT (devis acceptés)" : "Facturé HT"}</span><b>${eur(r.base)}</b>${r.vendu > r.ca ? `<small>dont ${eur(r.ca)} facturé</small>` : ""}</div>
      <div><span>Main-d'œuvre${r.est ? " (estimée)" : ""}</span><b>− ${eur(r.mo)}</b><small>${num(r.h, 1)} h</small></div>
      <div><span>Achats et fournitures</span><b>− ${eur(r.achats)}</b></div>
      <div class="tot ${r.marge < 0 ? "neg" : "pos"}"><span>Marge</span><b>${eur(r.marge)}</b><small>${r.base ? num(r.marge / r.base * 100, 0) + " % du montant" : ""}</small></div>
    </div>
    ${r.dep.length ? `<details class="tbl"><summary>${r.dep.length} dépense(s)</summary><table class="t"><tbody>${r.dep.map(d => `<tr><td>${fdate(d.date)}</td><td>${esc(d.libelle)}</td><td class="r">${eur(d.montant)}</td><td class="r"><button class="ib sm" data-act="delDep" data-id="${d.id}" aria-label="Supprimer">${ICON.trash}</button></td></tr>`).join("")}</tbody></table></details>` : ""}
    ${r.est ? `<p class="mut sm">Sans pointage, la main-d'œuvre est estimée d'après les interventions faites et le coût horaire des équipes.</p>` : ""}
  </section>
  <section class="card"><div class="ch"><h2>Photos</h2><button class="btn sm" data-act="photo">${ICON.cam}<span>Ajouter</span></button></div>
    ${s.photos.length ? `<div class="thumbs lg">${s.photos.map(p => `<figure><img src="${p.data}" alt="${esc(p.legende || "")}" data-act="zoom" data-id="${p.id}"><figcaption>${fdate(p.date)}${p.legende ? " · " + esc(p.legende) : ""}</figcaption></figure>`).join("")}</div>` : `<p class="mut">Les photos prises en mode terrain arrivent ici. Pratique pour les avant/après.</p>`}
  </section>
  <div class="cols">
    <section class="card"><div class="ch"><h2>Interventions</h2></div>${ints.length ? `<ul class="list">${ints.map(i => `<li data-act="int" data-id="${i.id}" class="click"><div><b>${fdate(i.date)} · ${esc(i.libelle)}</b><small>${esc(byId("equipes", i.equipeId)?.nom || "Sans équipe")} · ${num(i.duree, 1)} h${i.photos?.length ? " · " + i.photos.length + " photo(s)" : ""}${i.signature ? " · signé" : ""}</small></div>${i.statut === "fait" ? `<button class="ib sm" data-act="bon" data-id="${i.id}" aria-label="Imprimer le bon d'intervention" title="Bon d'intervention">${ICON.print}</button>` : ""}${badge(i.statut)}</li>`).join("")}</ul>` : `<p class="mut">Aucune intervention.</p>`}</section>
    <section class="card"><div class="ch"><h2>Devis et factures</h2></div>${docList(dvs, "devis")}${fcs.length ? docList(fcs, "facture") : ""}</section>
  </div>`;
  on(root, {
    edit: () => editChantier(s),
    devis: () => newDevis(s.clientId, s.id),
    plan: () => editIntervention(null, { chantierId: s.id, date: today() }),
    int: id => editIntervention(byId("interventions", id)),
    bon: id => printBon(byId("interventions", id)),
    depense: async () => {
      const v = await formModal("Achat ou dépense", [{ k: "libelle", label: "Libellé", req: true, full: true, ph: "Ex. : 12 m³ de terre végétale" }, { k: "montant", label: "Montant HT (€)", type: "number", req: true }, { k: "date", label: "Date", type: "date", def: today() }]);
      if (v) { db.depenses.push(Object.assign({ id: uid(), chantierId: s.id }, v)); rerender(); }
    },
    delDep: id => { db.depenses = db.depenses.filter(d => d.id !== id); rerender(); },
    photo: () => {
      const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
      inp.onchange = async () => { for (const f of inp.files) s.photos.push({ id: uid(), data: await readPhoto(f), date: today(), legende: "" }); rerender(); };
      inp.click();
    },
    zoom: async id => {
      const p = s.photos.find(x => x.id === id);
      const r = await modal("Photo du " + fdate(p.date), `<img class="zoom" src="${p.data}" alt=""><div class="fld"><label for="leg">Légende</label><input id="leg" value="${esc(p.legende || "")}"></div>`, { wide: true, actions: [{ label: "Supprimer", cls: "danger left", value: () => "del" }, { label: "Enregistrer", cls: "primary", value: w => ({ leg: w.querySelector("#leg").value }) }] });
      if (r === "del") s.photos = s.photos.filter(x => x !== p); else if (r) p.legende = r.leg;
      if (r) rerender();
    }
  });
}

/* ======================= Devis ======================= */
async function newDevis(clientId, chantierId, init = {}) {
  if (!clientId) {
    const opts = [["__new", "+ Nouveau client"], ...db.clients.map(c => [c.id, clientName(c)])];
    const r = await formModal("Nouveau devis", [{ k: "clientId", label: "Pour quel client ?", type: "select", options: opts, full: true, def: db.clients.length ? db.clients[0].id : "__new" }], {}, { okLabel: "Continuer" });
    if (!r) return;
    clientId = r.clientId;
    if (clientId === "__new") { const c = await editClient(); if (!c) return; clientId = c.id; }
  }
  if (!chantierId) chantierId = db.chantiers.find(s => s.clientId === clientId && s.statut !== "termine")?.id || "";
  const t = today();
  const d = Object.assign({ id: uid(), numero: nextNumber("devis", t), clientId, chantierId, date: t, validite: addDays(t, +db.settings.validiteDevis || 30), objet: "", statut: "brouillon", lignes: [], remise: 0, acompte: +db.settings.acompteDefaut || 30, notes: "", factureIds: [] }, init);
  ajouterFrais(d);
  db.devis.push(d); save(); go("devis/" + d.id);
}
let dvFilter = "tous", dvPastille = "", dvSecteur = "", dvQ = "";
const sansAccents = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function viewDevisList(root) {
  const f = { tous: () => true, brouillon: d => d.statut === "brouillon", envoye: d => d.statut === "envoye", accepte: d => d.statut === "accepte", refuse: d => d.statut === "refuse" };
  const list = db.devis.filter(f[dvFilter]).filter(d => (!dvPastille || pastilleOf(d) === dvPastille) && (!dvSecteur || (secteurOf(d) || "?") === dvSecteur) && (!dvQ || sansAccents(`${d.numero} ${clientName(clientOf(d))} ${d.objet}`).includes(sansAccents(dvQ)))).sort((a, b) => b.date.localeCompare(a.date) || b.numero.localeCompare(a.numero));
  const pending = db.devis.filter(d => d.statut === "envoye");
  const tot = list.filter(d => !PAST[pastilleOf(d)]?.ex).reduce((s, d) => s + totals(d).ttc, 0);
  root.innerHTML = head("Devis", `${pending.length} en attente de réponse · ${eur(pending.reduce((s, d) => s + totals(d).htNet, 0))} HT`, btn("import", "Importer des devis", "up") + btn("assist", "Assistant", "sign") + btn("tarifs", "Tarifs", "euro") + btn("new", "Nouveau devis", "plus", "primary")) +
    `<div class="toolbar"><label class="search">${ICON.search}<input type="search" id="dvq" value="${esc(dvQ)}" placeholder="Client, n° ou objet du devis…" aria-label="Rechercher un devis" autocomplete="off"></label></div>
    <div class="toolbar">${chips([["tous", "Tous"], ["brouillon", "Brouillons"], ["envoye", "Envoyés"], ["accepte", "Acceptés"], ["refuse", "Refusés"]], dvFilter)}</div>
    <div class="pchips">${[["", "Toutes les pastilles"], ...PASTILLES.map(p => [p.k, p.k])].map(([k, l]) => `<button class="chip ${dvPastille === k ? "on" : ""}" aria-pressed="${dvPastille === k}" data-act="past" data-id="${esc(k)}">${pastilleDot(k)}${esc(l)}</button>`).join("")}
      ${[["", "Tous secteurs"], ["Entretien", "Entretien"], ["Aménagement", "Aménagement"], ["?", "À classer"]].map(([k, l]) => `<button class="chip sect ${dvSecteur === k ? "on" : ""}" aria-pressed="${dvSecteur === k}" data-act="sect" data-id="${k}">${l}</button>`).join("")}</div>
    ${dvPastille || dvSecteur || dvQ ? `<p class="mut sm">${list.length} devis · ${eur(tot)} TTC${list.some(d => PAST[pastilleOf(d)]?.ex) ? " (hors doublons)" : ""}</p>` : ""}
    <div class="card flush">${list.length ? `<table class="t hover dvl"><thead><tr><th>N°</th><th>Client / objet</th><th class="hide-s">Date</th><th class="r hide-s">Total TTC</th><th class="hide-s">Pastille</th></tr></thead><tbody>${list.slice(0, 400).map(d => { const pk = pastilleOf(d); return `<tr data-href="#/devis/${d.id}" class="${PAST[pk]?.ex ? "mutrow" : ""}" style="--pc:${PAST[pk]?.c || "transparent"}"><td><a href="#/devis/${d.id}">${esc(d.numero)}</a><small>${fdate(d.date)}${secteurOf(d) ? " · " + secteurOf(d) : ""}</small></td><td><b>${esc(clientName(clientOf(d)))}</b><small>${esc(d.objet || "Sans objet")}</small><div class="show-s dvm"><b>${eur(totals(d).ttc)}</b>${pastilleSelect(d, `data-past="${d.id}"`)}</div></td><td class="hide-s">${fdate(d.date)}</td><td class="r hide-s">${eur(totals(d).ttc)}</td><td class="hide-s">${pastilleSelect(d, `data-past="${d.id}"`)}</td></tr>`; }).join("")}</tbody></table>${list.length > 400 ? `<p class="pad mut">${list.length - 400} devis plus anciens : filtrez pour les voir.</p>` : ""}` : empty("Aucun devis ici.", btn("new", "Créer un devis", "plus", "primary"))}</div>`;
  rowLinks(root);
  let tq; $("#dvq", root).addEventListener("input", e => { clearTimeout(tq); tq = setTimeout(() => { dvQ = e.target.value; render(); const i = $("#dvq"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
  root.addEventListener("change", e => {
    const s = e.target.closest("[data-past]"); if (!s) return;
    const d = byId("devis", s.dataset.past); if (!d || !s.value) return;
    setPastille(d, s.value); save(); setTimeout(render); toast("Pastille : " + s.value);
  });
  on(root, { new: () => newDevis(), assist: () => go("assistant"), tarifs: () => go("tarifs"), import: () => importDevis(), chip: k => { dvFilter = k; render(); }, past: k => { dvPastille = dvPastille === k ? "" : k; render(); }, sect: k => { dvSecteur = dvSecteur === k ? "" : k; render(); } });
}

// Éditeur commun aux devis et aux factures en brouillon
function docEditor(doc, kind, locked) {
  const sap = db.settings.sapActif;
  const L = doc.lignes;
  const rows = L.map((l, i) => l.type === "titre"
    ? `<div class="lrow titre" data-i="${i}"><input data-k="libelle" value="${esc(l.libelle)}" aria-label="Titre de section" ${locked ? "disabled" : ""}>${locked ? `<div class="c-a"></div>` : lineTools(i)}</div>`
    : `<div class="lrow ${l.option ? "opt" : ""}" data-i="${i}">
        <div class="c-d">${l.option ? `<span class="optag">Option</span>` : ""}<textarea data-k="libelle" rows="1" aria-label="Désignation" ${locked ? "disabled" : ""}>${esc(l.libelle)}</textarea></div>
        <label class="c-q"><span>Qté</span><input data-k="qte" type="number" step="any" inputmode="decimal" value="${l.qte}" ${locked ? "disabled" : ""}></label>
        <label class="c-u"><span>Unité</span><input data-k="unite" value="${esc(l.unite)}" list="unites" ${locked ? "disabled" : ""}></label>
        <label class="c-p"><span>PU HT</span><input data-k="pu" type="number" step="any" inputmode="decimal" value="${l.pu}" ${locked ? "disabled" : ""}></label>
        <label class="c-t"><span>TVA</span><select data-k="tva" ${locked ? "disabled" : ""}>${[20, 10, 5.5, 0].map(t => `<option value="${t}" ${+l.tva === t ? "selected" : ""}>${num(t, 1)} %</option>`).join("")}</select></label>
        ${sap ? `<label class="c-s" title="Éligible au crédit d'impôt services à la personne"><span>SAP</span><input data-k="sap" type="checkbox" ${l.sap ? "checked" : ""} ${locked ? "disabled" : ""}></label>` : ""}
        <div class="c-tot"><span>Total HT</span><b data-tot>${eur((+l.qte || 0) * (+l.pu || 0))}</b></div>
        ${locked ? `<div class="c-a"></div>` : lineTools(i)}
      </div>`).join("");
  return `<div class="lines ${sap ? "with-sap" : ""}">
    <div class="lrow lhead"><span>Désignation</span><span class="c-q">Qté</span><span class="c-u">Unité</span><span class="c-p">PU HT</span><span class="c-t">TVA</span>${sap ? `<span class="c-s">SAP</span>` : ""}<span class="c-tot">Total HT</span><span></span></div>
    ${rows || `<p class="mut pad">Ajoutez des ouvrages depuis votre bibliothèque, ou utilisez le métré pour calculer les quantités.</p>`}
  </div>
  <datalist id="unites">${["m²", "ml", "m³", "u", "h", "jour", "forfait", "kg", "t"].map(u => `<option value="${u}">`).join("")}</datalist>
  ${locked ? "" : `<div class="acts addl">${btn("addCat", "Ouvrage de la bibliothèque", "book", "primary")}${kind === "devis" ? btn("addAer", "Vue aérienne", "map", "primary") : ""}${kind === "devis" ? btn("addVoice", "Dicter", "play") : ""}${btn("addMetre", "Métré", "calc")}${btn("addLine", "Ligne libre", "plus")}${btn("addTitle", "Titre de section", "plus", "ghost")}</div>`}`;
}
const lineTools = i => `<div class="c-a"><button class="ib sm" data-act="opt" data-id="${i}" aria-label="Mettre en option ou non" title="En option : affichée sur le devis mais non comptée dans le total"><span class="optb">opt.</span></button><button class="ib sm" data-act="up" data-id="${i}" aria-label="Monter">${ICON.up}</button><button class="ib sm" data-act="down" data-id="${i}" aria-label="Descendre">${ICON.down}</button><button class="ib sm" data-act="del" data-id="${i}" aria-label="Supprimer la ligne">${ICON.trash}</button></div>`;
function totalsPanel(doc, kind) {
  const t = totals(doc);
  const jours = t.heures ? Math.ceil(t.heures / 16 * 2) / 2 : 0;
  return `<dl class="totals">
    <div><dt>Total HT</dt><dd>${eur(t.ht)}</dd></div>
    ${t.remiseMt ? `<div><dt>Remise ${num(doc.remise, 2)} %</dt><dd>− ${eur(t.remiseMt)}</dd></div><div><dt>Net HT</dt><dd>${eur(t.htNet)}</dd></div>` : ""}
    ${t.tvaLines.map(x => `<div><dt>TVA ${num(x.taux, 1)} %</dt><dd>${eur(x.montant)}</dd></div>`).join("")}
    <div class="ttc"><dt>Total TTC</dt><dd>${eur(t.ttc)}</dd></div>
    ${kind === "facture" && doc.statut !== "brouillon" ? `<div><dt>Déjà payé</dt><dd>${eur(paid(doc))}</dd></div><div class="ttc"><dt>Reste à payer</dt><dd>${eur(resteDu(doc))}</dd></div>` : ""}
    ${kind === "devis" && doc.acompte ? `<div class="mut"><dt>Acompte à la commande (${num(doc.acompte, 0)} %)</dt><dd>${eur(t.ttc * doc.acompte / 100)}</dd></div>` : ""}
    ${t.sapTTC && db.settings.sapActif && clientOf(doc)?.type === "particulier" ? `<div class="sap"><dt>Crédit d'impôt estimé pour le client (50 %)</dt><dd>${eur(Math.min(t.sapTTC, 5000) / 2)}</dd></div>` : ""}
    ${t.nbOptions ? `<div class="mut"><dt>${t.nbOptions} option(s) non comprise(s)</dt><dd>+ ${eur(t.optionsHT)} HT</dd></div>` : ""}
    ${t.heures ? `<div class="mut"><dt>Main-d'œuvre estimée</dt><dd>${num(t.heures, 1)} h ≈ ${num(jours, 1)} j à 2</dd></div>` : ""}
  </dl>
  ${kind === "devis" && t.htNet ? (() => { const m = margeDevis(doc); return `<div class="marge ${m.taux < 15 ? "low" : ""}"><p class="mut sm">Pour vous uniquement, pas imprimé</p><dl class="totals"><div><dt>Fournitures (prix d'achat)</dt><dd>− ${eur(m.achats)}</dd></div><div><dt>Main-d'œuvre (${num(t.heures, 1)} h × ${eur(coutHoraireMoyen())})</dt><dd>− ${eur(m.mo)}</dd></div><div class="ttc"><dt>Marge estimée</dt><dd>${eur(m.marge)} · ${num(m.taux, 0)} %</dd></div></dl></div>`; })() : ""}`;
}
function bindEditor(root, doc, kind) {
  const L = doc.lignes;
  const refresh = () => { $(".tp", root).innerHTML = totalsPanel(doc, kind); save(); };
  const autoH = ta => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; };
  $$(".lrow textarea", root).forEach(autoH);
  root.addEventListener("input", e => {
    const row = e.target.closest(".lrow[data-i]");
    if (row) {
      const l = L[+row.dataset.i], k = e.target.dataset.k;
      l[k] = e.target.type === "checkbox" ? e.target.checked : ["qte", "pu", "tva"].includes(k) ? (e.target.value === "" ? 0 : +e.target.value) : e.target.value;
      if (e.target.tagName === "TEXTAREA") autoH(e.target);
      const tot = row.querySelector("[data-tot]"); if (tot) tot.textContent = eur((+l.qte || 0) * (+l.pu || 0));
      return refresh();
    }
    const h = e.target.closest("[data-h]");
    if (h) {
      const k = h.dataset.h;
      doc[k] = h.type === "number" ? +h.value || 0 : h.value;
      if (k === "date" && kind === "facture" && doc.statut === "brouillon") { /* l'échéance se recalcule à la validation */ }
      if (k === "clientId") { doc.chantierId = db.chantiers.find(s => s.clientId === doc.clientId)?.id || ""; save(); return render(); }
      if (k === "statut") { save(); return render(); }
      if (k === "pastille") { if (h.value) setPastille(doc, h.value); else { doc.statut = "brouillon"; doc.pastille = ""; } save(); return void setTimeout(render); }
      if (k === "secteur") { save(); return render(); }
      refresh();
    }
  });
  root.addEventListener("change", e => { if (e.target.matches("[data-k=sap],[data-k=tva]")) refresh(); });
  const struct = () => rerender();
  return {
    up: i => { i = +i; if (i > 0) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; struct(); } },
    down: i => { i = +i; if (i < L.length - 1) { [L[i + 1], L[i]] = [L[i], L[i + 1]]; struct(); } },
    del: i => { L.splice(+i, 1); struct(); },
    addLine: () => { L.push({ id: uid(), type: "ligne", libelle: "", unite: "u", qte: 1, pu: 0, tva: +db.settings.tvaDefaut, temps: 0, sap: false }); struct(); setTimeout(() => { const t = $$(".lrow textarea", root).pop(); t?.focus(); }, 0); },
    opt: i => { const l = L[+i]; if (l.type !== "titre") { l.option = !l.option; toast(l.option ? "Ligne en option : non comptée dans le total" : "Ligne comprise dans le total"); struct(); } },
    addTitle: () => { L.push({ id: uid(), type: "titre", libelle: "Nouvelle section" }); struct(); },
    addCat: () => pickCatalogue(doc),
    addMetre: () => metre(doc),
    addAer: () => aerialQuote(doc),
    addVoice: () => dicterDevis(doc)
  };
}
const lineFromCat = (c, qte = 1) => ({ id: uid(), type: "ligne", libelle: c.libelle, unite: c.unite, qte, pu: c.pu, pa: +c.pa || 0, tva: c.tva, temps: c.temps || 0, sap: !!c.sap });
async function pickCatalogue(doc) {
  let added = 0;
  const cats = [...new Set(db.catalogue.map(c => c.categorie))];
  const listHTML = q => cats.map(cat => {
    const items = db.catalogue.filter(c => c.categorie === cat && (c.libelle + " " + cat).toLowerCase().includes(q.toLowerCase()));
    return items.length ? `<h3 class="cat">${esc(cat)}</h3>${items.map(c => `<button class="pick-it" data-pick="${c.id}"><span>${esc(c.libelle)}</span><b>${eur(c.pu)} / ${esc(c.unite)}</b></button>`).join("")}` : "";
  }).join("") || `<p class="mut">Aucun ouvrage trouvé.</p>`;
  const p = modal("Ajouter un ouvrage", `<label class="search">${ICON.search}<input type="search" id="pq" placeholder="Tonte, haie, terrasse…" aria-label="Rechercher un ouvrage"></label><div class="picklist">${listHTML("")}</div>`, { wide: true, actions: [{ label: "Terminé", cls: "primary", value: () => true }] });
  const w = modal.current;
  w.querySelector("#pq").addEventListener("input", e => { w.querySelector(".picklist").innerHTML = listHTML(e.target.value); });
  w.querySelector(".picklist").addEventListener("click", e => {
    const b = e.target.closest("[data-pick]"); if (!b) return;
    doc.lignes.push(lineFromCat(byId("catalogue", b.dataset.pick)));
    added++; b.classList.add("added"); toast(`Ajouté (${added})`);
  });
  await p;
  if (added) rerender();
}
const findCat = prefix => db.catalogue.find(c => c.libelle.toLowerCase().startsWith(prefix.toLowerCase()));
const METRES = {
  gazon: { label: "Engazonnement", f: [["a", "Surface à engazonner (m²)"], ["b", "Épaisseur de terre végétale à apporter (cm, 0 si aucune)"]], calc: (a, b) => [["Préparation du sol", a], b ? ["Apport de terre végétale", round2(a * b / 100)] : null, ["Engazonnement par semis", a]] },
  rouleau: { label: "Gazon en rouleaux", f: [["a", "Surface (m²)"], ["b", "Épaisseur de terre végétale (cm, 0 si aucune)"]], calc: (a, b) => [["Préparation du sol", a], b ? ["Apport de terre végétale", round2(a * b / 100)] : null, ["Pose de gazon en rouleaux", Math.ceil(a * 1.05)]] },
  haie: { label: "Plantation de haie", f: [["a", "Longueur de haie (ml)"], ["b", "Largeur de paillage (m)"]], calc: (a, b) => [["Plantation de haie", a], b ? ["Pose de toile de paillage", round2(a * b)] : null] },
  massif: { label: "Massif planté et paillé", f: [["a", "Surface du massif (m²)"], ["b", "Longueur de bordure (ml, 0 si aucune)"]], calc: (a, b) => [["Préparation du sol", a], ["Pose de toile de paillage", a], ["Paillage écorces", a], ["Plantation d'arbuste", Math.ceil(a / 1.5)], b ? ["Bordure acier", b] : null] },
  terrasse: { label: "Terrasse en dalles", f: [["a", "Surface de terrasse (m²)"], ["b", "Terre à évacuer (cm de décaissement)"]], calc: (a, b) => [["Terrasse en dalles", round2(a * 1.05)], b ? ["Évacuation des déchets verts", round2(a * b / 100 * 1.3)] : null] },
  taille: { label: "Taille de haie existante", f: [["a", "Longueur de haie (ml)"], ["b", "Hauteur (m)"]], calc: (a, b) => [[b > 2 ? "Taille de haie (2 faces + dessus), hauteur 2" : "Taille de haie (2 faces + dessus), hauteur <", a], ["Évacuation des déchets verts", Math.max(1, round2(a * 0.08 * Math.max(b, 1)))]] }
};
async function metre(doc) {
  const preview = (k, a, b) => {
    const rows = METRES[k].calc(+a || 0, +b || 0).filter(Boolean);
    return `<table class="t"><tbody>${rows.map(([p, q]) => { const c = findCat(p); return `<tr><td>${esc(c?.libelle || p)}</td><td class="r">${num(q)} ${esc(c?.unite || "")}</td><td class="r">${eur((c?.pu || 0) * q)}</td></tr>`; }).join("")}</tbody></table>`;
  };
  const body = `<form class="grid2" onsubmit="return false">
    <div class="fld full"><label for="mt">Type d'ouvrage</label><select id="mt">${Object.entries(METRES).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join("")}</select></div>
    <div class="fld"><label for="ma" id="mal"></label><input id="ma" type="number" step="any" inputmode="decimal" value="100"></div>
    <div class="fld"><label for="mb" id="mbl"></label><input id="mb" type="number" step="any" inputmode="decimal" value="0"></div>
    <div class="fld full"><label>Lignes qui seront ajoutées (prix de votre bibliothèque)</label><div id="mp"></div></div></form>`;
  const p = modal("Métré : calculer les quantités", body, { wide: true, actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Ajouter au devis", cls: "primary", value: w => ({ k: w.querySelector("#mt").value, a: +w.querySelector("#ma").value || 0, b: +w.querySelector("#mb").value || 0 }) }] });
  const w = modal.current;
  const upd = () => { const k = w.querySelector("#mt").value; w.querySelector("#mal").textContent = METRES[k].f[0][1]; w.querySelector("#mbl").textContent = METRES[k].f[1][1]; w.querySelector("#mp").innerHTML = preview(k, w.querySelector("#ma").value, w.querySelector("#mb").value); };
  w.querySelector("form").addEventListener("input", upd); upd();
  const r = await p;
  if (!r) return;
  doc.lignes.push({ id: uid(), type: "titre", libelle: METRES[r.k].label });
  for (const [pre, q] of METRES[r.k].calc(r.a, r.b).filter(Boolean)) {
    const c = findCat(pre);
    doc.lignes.push(c ? lineFromCat(c, q) : { id: uid(), type: "ligne", libelle: pre, unite: "u", qte: q, pu: 0, tva: 20, temps: 0, sap: false });
  }
  rerender();
}
function docHeadFields(doc, kind, locked) {
  const dis = locked ? "disabled" : "";
  const chs = db.chantiers.filter(s => s.clientId === doc.clientId);
  return `<div class="grid2 dhead">
    <div class="fld"><label for="h_client">Client</label><select id="h_client" data-h="clientId" ${dis}>${db.clients.map(c => `<option value="${c.id}" ${c.id === doc.clientId ? "selected" : ""}>${esc(clientName(c))}</option>`).join("")}</select></div>
    <div class="fld"><label for="h_ch">Chantier</label><select id="h_ch" data-h="chantierId" ${dis}><option value="">— Aucun —</option>${chs.map(s => `<option value="${s.id}" ${s.id === doc.chantierId ? "selected" : ""}>${esc(s.nom)}</option>`).join("")}</select></div>
    <div class="fld full"><label for="h_obj">Objet</label><input id="h_obj" data-h="objet" value="${esc(doc.objet)}" placeholder="Ex. : Création d'un jardin paysager" ${dis}></div>
    <div class="fld"><label for="h_date">Date</label><input id="h_date" type="date" data-h="date" value="${doc.date}" ${dis}></div>
    ${kind === "devis" ? `<div class="fld"><label for="h_val">Valable jusqu'au</label><input id="h_val" type="date" data-h="validite" value="${doc.validite}" ${dis}></div>` : `<div class="fld"><label>Échéance</label><input type="date" value="${doc.echeance || addDays(doc.date, +db.settings.delaiPaiement || 30)}" data-h="echeance" ${dis}></div>`}
    <div class="fld"><label for="h_rem">Remise globale (%)</label><input id="h_rem" type="number" step="any" data-h="remise" value="${doc.remise || 0}" ${dis}></div>
    ${kind === "devis" ? `<div class="fld"><label for="h_ac">Acompte à la commande (%)</label><input id="h_ac" type="number" step="any" data-h="acompte" value="${doc.acompte || 0}" ${dis}></div>` : ""}
    <div class="fld full"><label for="h_n">Notes imprimées sur le document</label><textarea id="h_n" data-h="notes" rows="2" ${dis}>${esc(doc.notes || "")}</textarea></div>
  </div>`;
}
function viewDevisEdit(root, id) {
  const d = byId("devis", id);
  if (!d) return go("devis");
  const facs = (d.factureIds || []).map(i => byId("factures", i)).filter(Boolean);
  const locked = d.statut === "accepte" && facs.length > 0;
  root.innerHTML = head(`Devis ${d.numero}`, `${esc(clientName(clientOf(d)))}${chantierOf(d) ? " · " + esc(chantierOf(d).nom) : ""}`,
    `<label class="stsel"><span class="sr">Pastille</span>${pastilleSelect(d, 'data-h="pastille"')}</label><label class="stsel"><span class="sr">Secteur</span><select data-h="secteur" aria-label="Secteur">${[["", `Secteur : ${secteurOf(d) || "à classer"}${d.secteur ? "" : " (auto)"}`], ...SECTEURS.map(s => [s, s])].map(([v, l]) => `<option value="${v}" ${(d.secteur || "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>` +
    (["brouillon", "envoye"].includes(d.statut) ? btn("signer", "Faire signer", "sign", "primary") : "") + btn("print", "Imprimer / PDF", "print") + btn("send", "Envoyer", "mail") + `<button class="ib" data-act="more" aria-label="Plus d'actions">${ICON.more}</button>`, "devis") + `
  ${d.importe ? `<div class="banner">${ICON.up}<div>Devis importé le ${fdate(d.importe)}${d.pdf ? ` depuis « ${esc(d.pdfNom || "PDF")} »` : ""}.</div>${d.pdf ? btn("pdf", "Voir le PDF d'origine", "quote") : ""}</div>` : ""}
  ${d.signature ? `<div class="banner ok">${ICON.sign}<div>Signé sur place le ${fdate(d.signeLe)}${d.signataire ? " par " + esc(d.signataire) : ""}.</div><img class="fsig" src="${d.signature}" alt="Signature du client"></div>` : ""}
  ${d.statut === "accepte" ? `<div class="banner ok">${ICON.check}<div><b>Devis accepté.</b> ${facs.length ? `Facturé : ${facs.map(f => `<a href="#/facture/${f.id}">${esc(f.numero || "brouillon")}</a>`).join(", ")}.` : "Vous pouvez planifier les travaux et facturer."}</div><div class="acts">${d.acompte ? btn("encAc", "Encaisser l'acompte", "euro") : ""}${btn("planif", "Planifier", "cal")}${btn("acompte", "Facture d'acompte", "invoice")}${btn("solde", facs.length ? "Facture de solde" : "Facturer", "invoice", "primary")}</div></div>` : ""}
  ${locked ? `<p class="mut">Ce devis a été facturé : il n'est plus modifiable. Dupliquez-le pour en faire une variante.</p>` : ""}
  <div class="editor">
    <section class="card">${docHeadFields(d, "devis", locked)}</section>
    <section class="card flush">${docEditor(d, "devis", locked)}</section>
    <aside class="card tp">${totalsPanel(d, "devis")}</aside>
  </div>`;
  const ed = bindEditor(root, d, "devis");
  on(root, Object.assign(ed, {
    print: () => printDoc(d, "devis"),
    signer: () => signerDevis(d),
    encAc: () => encaisser(d, round2(totals(d).ttc * d.acompte / 100), "Acompte devis " + d.numero, "Encaisser l'acompte"),
    pdf: () => openPDF(d),
    send: () => sendDoc(d, "devis"),
    planif: () => planifierDevis(d),
    acompte: () => factureAcompte(d),
    solde: () => factureSolde(d),
    more: async () => {
      const acts = [{ label: "Dupliquer", cls: "", value: () => "dup" }, { label: "Planifier les travaux", cls: "", value: () => "planif" }];
      if (!facs.length) acts.unshift({ label: "Supprimer", cls: "danger left", value: () => "delete" });
      const r = await modal("Actions sur le devis", `<p class="mut">Que voulez-vous faire avec le devis ${esc(d.numero)} ?</p>`, { actions: acts });
      if (r === "dup") { const n = JSON.parse(JSON.stringify(d)); Object.assign(n, { id: uid(), numero: nextNumber("devis"), date: today(), validite: addDays(today(), +db.settings.validiteDevis || 30), statut: "brouillon", factureIds: [] }); n.lignes.forEach(l => l.id = uid()); db.devis.push(n); save(); go("devis/" + n.id); toast("Devis dupliqué"); }
      if (r === "planif") planifierDevis(d);
      if (r === "delete" && await confirmBox("Supprimer le devis", `Supprimer le devis ${d.numero} ?`, "Supprimer", true)) { db.devis = db.devis.filter(x => x !== d); save(); go("devis"); }
    }
  }));
}
async function signerDevis(d) {
  const t = totals(d);
  setTimeout(() => sigPad($(".sigpad")), 0);
  const r = await modal("Signature du devis " + d.numero, `<form class="grid2" onsubmit="return false">
    <div class="fld full"><p class="big">${esc(d.objet || "Devis")} · ${eur(t.ttc)} TTC</p><p class="mut sm">En signant, le client accepte le devis « bon pour accord »${d.acompte ? `, avec un acompte de ${num(d.acompte)} % (${eur(t.ttc * d.acompte / 100)})` : ""}.</p></div>
    ${fieldHTML({ k: "signataire", label: "Nom du signataire", req: true, full: true, def: clientName(clientOf(d)) })}
    <div class="fld full"><label>Signature</label><canvas class="sigpad" width="600" height="220" aria-label="Zone de signature"></canvas><button type="button" class="btn sm ghost" data-clear>Effacer</button></div>
  </form>`, { actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Valider la signature", cls: "primary", value: w => { const c = w.querySelector("canvas"); if (!c.dataset.drawn) { toast("Le client doit signer"); return false; } return { signataire: w.querySelector('[name="signataire"]').value, sig: c.toDataURL("image/png") }; } }] });
  if (!r) return;
  Object.assign(d, { signature: r.sig, signataire: r.signataire, signeLe: today(), statut: "accepte" });
  toast("Devis signé et accepté"); rerender();
}
async function planifierDevis(d) {
  const t = totals(d);
  const r = await formModal("Planifier les travaux", [
    { k: "equipeId", label: "Équipe", type: "select", options: equipeOptions(), def: db.equipes[0]?.id },
    { k: "debut", label: "Premier jour", type: "date", def: nextWorkday(today()) },
    { k: "personnes", label: "Nombre de personnes sur le chantier", type: "number", def: 2 },
    { k: "heures", label: "Heures de main-d'œuvre à prévoir", type: "number", def: Math.round(t.heures) || 8, help: "Estimation tirée des temps unitaires de vos ouvrages." }
  ], {}, { okLabel: "Créer les interventions" });
  if (!r) return;
  const jours = Math.max(1, Math.ceil(r.heures / ((+r.personnes || 1) * 8)));
  let day = r.debut; if (isWeekend(day)) day = nextWorkday(day);
  for (let i = 0; i < jours; i++) {
    db.interventions.push({ id: uid(), date: day, equipeId: r.equipeId, chantierId: d.chantierId, libelle: d.objet || "Travaux devis " + d.numero, duree: 8, statut: "prevu", notes: "", photos: [], pointages: [], devisId: d.id });
    day = nextWorkday(day);
  }
  const s = chantierOf(d); if (s && (s.statut === "prospect" || s.statut === "a_planifier")) s.statut = "en_cours";
  save(); toast(`${jours} jour(s) planifié(s)`); planWeek = mondayOf(r.debut); go("planning");
}
function baseFacture(d, extra) {
  return Object.assign({ id: uid(), numero: "", clientId: d.clientId, chantierId: d.chantierId, devisId: d.id, date: today(), objet: d.objet, statut: "brouillon", paiements: [], remise: 0, notes: "", lignes: [] }, extra);
}
async function factureAcompte(d) {
  const r = await formModal("Facture d'acompte", [{ k: "pct", label: "Pourcentage du devis (%)", type: "number", def: d.acompte || 30, req: true }], {}, { okLabel: "Créer" });
  if (!r) return;
  const t = totals(d);
  // Acompte réparti par taux de TVA pour rester juste sur les devis à taux multiples.
  const lignes = t.tvaLines.map(x => ({ id: uid(), type: "ligne", libelle: `Acompte de ${num(r.pct)} % sur devis ${d.numero}${t.tvaLines.length > 1 ? ` (TVA ${num(x.taux, 1)} %)` : ""}`, unite: "forfait", qte: 1, pu: round2(x.base * r.pct / 100), tva: x.taux, temps: 0, sap: false }));
  const f = baseFacture(d, { type: "acompte", objet: `Acompte – ${d.objet || "devis " + d.numero}`, lignes });
  db.factures.push(f); d.factureIds.push(f.id); save(); go("facture/" + f.id);
}
function factureSolde(d) {
  const lignes = JSON.parse(JSON.stringify(d.lignes.filter(l => !l.option))).map(l => Object.assign(l, { id: uid() }));
  for (const fid of d.factureIds) {
    const a = byId("factures", fid);
    if (!a || a.type !== "acompte" || a.statut === "brouillon") continue;
    for (const l of a.lignes) lignes.push({ id: uid(), type: "ligne", libelle: `Déduction acompte facture ${a.numero}`, unite: "forfait", qte: 1, pu: -round2(+l.pu / (1 - (+d.remise || 0) / 100)), tva: l.tva, temps: 0, sap: false });
  }
  const f = baseFacture(d, { type: "facture", remise: d.remise, lignes });
  db.factures.push(f); d.factureIds.push(f.id); save(); go("facture/" + f.id);
}

/* ======================= Factures ======================= */
async function newFacture(defaults = {}) {
  let clientId = defaults.clientId;
  if (!clientId) {
    if (!db.clients.length) { const c = await editClient(); if (!c) return; clientId = c.id; }
    else { const r = await formModal("Nouvelle facture", [{ k: "clientId", label: "Client", type: "select", options: db.clients.map(c => [c.id, clientName(c)]), full: true }], {}, { okLabel: "Continuer" }); if (!r) return; clientId = r.clientId; }
  }
  const f = { id: uid(), numero: "", clientId, chantierId: db.chantiers.find(s => s.clientId === clientId)?.id || "", date: today(), objet: "", statut: "brouillon", paiements: [], remise: 0, notes: "", lignes: [], type: "facture" };
  db.factures.push(f); save(); go("facture/" + f.id);
}
let fcFilter = "tous";
function viewFactures(root) {
  const f = { tous: () => true, apayer: x => ["emise", "partiel", "retard"].includes(factureStatut(x)), retard: x => factureStatut(x) === "retard", payee: x => factureStatut(x) === "payee", brouillon: x => x.statut === "brouillon" };
  const list = db.factures.filter(f[fcFilter]).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.numero || "").localeCompare(a.numero || ""));
  const du = db.factures.filter(f.apayer).reduce((s, x) => s + resteDu(x), 0);
  root.innerHTML = head("Factures", `${eur(du)} TTC à encaisser`, `<a class="btn" href="#/attestations">${ICON.quote}<span>Attestations fiscales</span></a>` + btn("compta", "Export comptable", "down") + btn("fec", "Fichier FEC", "down") + btn("new", "Nouvelle facture", "plus", "primary")) +
    `<div class="toolbar">${chips([["tous", "Toutes"], ["apayer", "À payer"], ["retard", "En retard"], ["payee", "Payées"], ["brouillon", "Brouillons"]], fcFilter)}</div>
    <div class="card flush">${list.length ? `<table class="t hover"><thead><tr><th>N°</th><th>Client / objet</th><th class="hide-s">Échéance</th><th class="r">TTC</th><th class="r hide-s">Reste dû</th><th>État</th></tr></thead><tbody>${list.map(x => `<tr data-href="#/facture/${x.id}"><td><a href="#/facture/${x.id}">${esc(x.numero || "Brouillon")}</a>${x.type === "acompte" ? `<small>Acompte</small>` : x.type === "avoir" ? `<small>Avoir</small>` : ""}</td><td><b>${esc(clientName(clientOf(x)))}</b><small>${esc(x.objet || "")}</small></td><td class="hide-s">${fdate(x.echeance)}</td><td class="r">${eur(totals(x).ttc)}</td><td class="r hide-s">${x.statut === "brouillon" ? "" : eur(resteDu(x))}</td><td>${badge(factureStatut(x))}</td></tr>`).join("")}</tbody></table>` : empty("Aucune facture ici.")}</div>`;
  rowLinks(root);
  on(root, { new: () => newFacture(), chip: k => { fcFilter = k; render(); }, compta: () => exportCompta(), fec: async () => { const y = await formModal("Fichier des écritures comptables (FEC)", [{ k: "y", label: "Exercice (année civile)", type: "number", def: +today().slice(0, 4) }], {}, { okLabel: "Télécharger" }); if (y) { const r = exportFEC(y.y); toast(`FEC : ${r.ventes} facture(s), ${r.reglements} règlement(s)`); } } });
}
function viewFacture(root, id) {
  const f = byId("factures", id);
  if (!f) return go("factures");
  const brouillon = f.statut === "brouillon";
  const st = factureStatut(f);
  const title = f.type === "avoir" ? "Avoir" : f.type === "acompte" ? "Facture d'acompte" : "Facture";
  loadQR().catch(() => {});
  root.innerHTML = head(`${title} ${f.numero || "(brouillon)"}`, `${esc(clientName(clientOf(f)))} · ${badge(st)}`,
    (brouillon ? btn("valider", "Valider et numéroter", "check", "primary") + btn("delete", "Supprimer", "trash", "ghost")
      : btn("print", "Imprimer / PDF", "print") + btn("send", "Envoyer", "mail") + (st !== "payee" && f.type !== "avoir" ? btn("encaisser", "QR de paiement", "euro") : "") + (st !== "payee" ? btn("pay", "Paiement reçu", "euro", "primary") : "") + `<button class="ib" data-act="more" aria-label="Plus d'actions">${ICON.more}</button>`), "factures") + `
  ${brouillon ? `<div class="banner">${ICON.quote}<div>Brouillon : modifiable librement. Une fois validée, la facture reçoit son numéro définitif et ne peut plus être modifiée (obligation légale). Pour la corriger ensuite, il faudra un avoir.</div></div>` : ""}
  <div class="editor">
    <section class="card">${docHeadFields(f, "facture", !brouillon)}</section>
    <section class="card flush">${docEditor(f, "facture", !brouillon)}</section>
    <aside class="card tp">${totalsPanel(f, "facture")}</aside>
  </div>
  ${avanceBlock(f)}
  ${!brouillon ? `<section class="card"><div class="ch"><h2>Paiements</h2></div>${f.paiements.length ? `<table class="t"><tbody>${f.paiements.map(p => `<tr><td>${fdate(p.date)}</td><td>${esc(p.mode)}</td><td class="r">${eur(p.montant)}</td><td class="r"><button class="ib sm" data-act="delPay" data-id="${p.id}" aria-label="Supprimer ce paiement">${ICON.trash}</button></td></tr>`).join("")}</tbody></table>` : `<p class="mut">Aucun paiement enregistré.</p>`}${f.relances?.length ? `<p class="mut sm">Relances : ${f.relances.map(fdate).join(", ")}</p>` : ""}</section>` : ""}`;
  const ed = bindEditor(root, f, "facture");
  on(root, Object.assign(ed, {
    valider: async () => {
      if (!f.lignes.some(l => l.type !== "titre")) return toast("La facture est vide");
      if (!await confirmBox("Valider la facture", "La facture recevra son numéro définitif et ne sera plus modifiable.", "Valider")) return;
      f.numero = nextNumber("facture", f.date); f.statut = "emise";
      f.echeance = f.echeance || addDays(f.date, +db.settings.delaiPaiement || 30);
      toast(`Facture ${f.numero} validée`); rerender();
    },
    delete: async () => { if (await confirmBox("Supprimer le brouillon", "Supprimer ce brouillon de facture ?", "Supprimer", true)) { db.factures = db.factures.filter(x => x !== f); db.devis.forEach(d => d.factureIds = (d.factureIds || []).filter(i => i !== f.id)); save(); go("factures"); } },
    print: () => printDoc(f, "facture"),
    send: () => sendDoc(f, "facture"),
    encaisser: () => encaisser(f, resteDu(f), f.numero, "Encaisser"),
    urssaf: k => setUrssaf(f, k),
    pay: async () => {
      const r = await formModal("Paiement reçu", [{ k: "montant", label: "Montant TTC (€)", type: "number", req: true, def: resteDu(f) }, { k: "date", label: "Date", type: "date", def: today() }, { k: "mode", label: "Mode de paiement", type: "select", options: ["Virement", "Chèque", "Carte bancaire", "Espèces", "CESU préfinancé", "Prélèvement"].map(x => [x, x]) }]);
      if (r) { f.paiements.push(Object.assign({ id: uid() }, r)); toast("Paiement enregistré"); rerender(); }
    },
    delPay: id => { f.paiements = f.paiements.filter(p => p.id !== id); rerender(); },
    more: async () => {
      const acts = [];
      if (["retard", "emise", "partiel"].includes(st)) acts.push({ label: "Relancer le client", value: () => "relance" });
      if (f.type !== "avoir") acts.push({ label: "Annuler par un avoir", cls: "danger", value: () => "avoir" });
      if (!acts.length) return toast("Aucune autre action");
      const r = await modal("Actions sur la facture", `<p class="mut">Facture ${esc(f.numero)} · ${eur(totals(f).ttc)} TTC</p>`, { actions: acts });
      if (r === "relance") relanceFacture(f);
      if (r === "avoir" && await confirmBox("Créer un avoir", `Un avoir du montant total de la facture ${f.numero} sera créé et validé.`, "Créer l'avoir", true)) {
        const av = { id: uid(), type: "avoir", clientId: f.clientId, chantierId: f.chantierId, date: today(), objet: `Avoir sur facture ${f.numero}`, statut: "emise", remise: f.remise, notes: "", paiements: [], lignes: f.lignes.map(l => Object.assign({}, l, { id: uid(), qte: l.type === "titre" ? l.qte : -(+l.qte) })) };
        av.numero = nextNumber("facture", av.date); av.echeance = av.date;
        av.paiements.push({ id: uid(), date: today(), montant: totals(av).ttc, mode: "Compensation" });
        const reste = resteDu(f);
        if (reste > 0) f.paiements.push({ id: uid(), date: today(), montant: reste, mode: "Avoir " + av.numero });
        db.factures.push(av); save(); go("facture/" + av.id);
      }
    }
  }));
}

/* ======================= Attestations fiscales (services à la personne) ======================= */
function attestationData(year) {
  const res = {};
  for (const f of db.factures) {
    if (f.statut === "brouillon") continue;
    const c = clientOf(f); if (!c || c.type !== "particulier") continue;
    const t = totals(f); if (!t.sapTTC || !t.ttc) continue;
    const ratio = t.sapTTC / t.ttc;
    for (const p of f.paiements || []) {
      if (!p.date.startsWith(year) || p.mode.startsWith("Avoir") || p.mode === "Compensation") continue;
      const r = res[c.id] = res[c.id] || { client: c, montant: 0, heures: 0, paiements: [], factures: new Set() };
      r.montant += p.montant * ratio; r.paiements.push(p.mode); r.factures.add(f.numero);
      r.heures += f.lignes.filter(l => l.sap && l.unite === "h").reduce((s, l) => s + (+l.qte || 0), 0) * (p.montant / t.ttc);
    }
  }
  return Object.values(res).map(r => Object.assign(r, { montant: round2(r.montant), factures: [...r.factures] }));
}
let attYear = null;
function viewAttestations(root) {
  attYear = attYear || String(new Date().getFullYear() - (new Date().getMonth() < 3 ? 1 : 0));
  const data = attestationData(attYear);
  const years = [...new Set(db.factures.map(f => (f.date || "").slice(0, 4)).filter(Boolean))].sort().reverse();
  if (!years.includes(attYear)) years.unshift(attYear);
  root.innerHTML = head("Attestations fiscales", "Crédit d'impôt de 50 % pour les petits travaux de jardinage des particuliers", `<label class="stsel"><span class="sr">Année</span><select id="ay">${years.map(y => `<option ${y === attYear ? "selected" : ""}>${y}</option>`).join("")}</select></label>`, "factures") + `
  ${!db.settings.sapNumero ? `<div class="banner warn">${ICON.quote}<div>Renseignez votre numéro de déclaration de services à la personne dans <a href="#/reglages">Réglages</a> : il doit figurer sur les attestations.</div></div>` : ""}
  <div class="card flush">${data.length ? `<table class="t"><thead><tr><th>Client</th><th class="r">Montant payé éligible</th><th class="r hide-s">Crédit d'impôt</th><th></th></tr></thead><tbody>${data.map(r => `<tr><td><b>${esc(clientName(r.client))}</b><small>${r.factures.length} facture(s)${r.montant > 5000 ? ` · <span class="neg">plafond de 5 000 € dépassé</span>` : ""}</small></td><td class="r">${eur(r.montant)}</td><td class="r hide-s">${eur(Math.min(r.montant, 5000) / 2)}</td><td class="r"><button class="btn sm" data-act="print" data-id="${r.client.id}">${ICON.print}<span>Attestation</span></button></td></tr>`).join("")}</tbody></table>` : empty(`Aucun paiement éligible en ${attYear}. Cochez « SAP » sur les lignes d'entretien (tonte, taille, désherbage…) facturées aux particuliers.`)}</div>
  <p class="hint">Le montant retenu est la part payée dans l'année des lignes cochées « SAP ». Pour les petits travaux de jardinage, l'avantage fiscal est plafonné à 5 000 € de dépenses par an et par foyer.</p>`;
  $("#ay", root).addEventListener("change", e => { attYear = e.target.value; render(); });
  on(root, { print: id => printAttestation(data.find(r => r.client.id === id), attYear) });
}

/* ======================= Contrats d'entretien ======================= */
function inSeason(c, m) { const a = +c.moisDebut || 1, b = +c.moisFin || 12; return a <= b ? m >= a && m <= b : m >= a || m <= b; }
async function editContrat(c) {
  const fields = [
    { k: "clientId", label: "Client", type: "select", req: true, options: [["", "— Choisir —"], ...db.clients.map(x => [x.id, clientName(x)])] },
    { k: "chantierId", label: "Lieu (chantier)", type: "select", options: [["", "— Aucun —"], ...db.chantiers.map(s => [s.id, `${s.nom} (${clientName(clientOf(s))})`])] },
    { k: "libelle", label: "Intitulé du contrat", req: true, full: true, ph: "Ex. : Entretien annuel du jardin" },
    { k: "prestations", label: "Prestations comprises", type: "textarea" },
    { k: "montantHT", label: "Montant mensuel HT (€)", type: "number", req: true },
    { k: "tva", label: "TVA", type: "select", options: [[20, "20 %"], [10, "10 %"], [5.5, "5,5 %"]], def: 20 },
    { k: "moisDebut", label: "Premier mois de la saison", type: "select", options: MOIS.map((m, i) => [i + 1, m]), def: 1 },
    { k: "moisFin", label: "Dernier mois de la saison", type: "select", options: MOIS.map((m, i) => [i + 1, m]), def: 12 },
    { k: "frequence", label: "Un passage tous les…", type: "select", options: [[7, "7 jours"], [14, "15 jours"], [21, "3 semaines"], [28, "mois"]], def: 14 },
    { k: "freqPousse", label: "En pleine pousse (avril à juin)", type: "select", options: [["", "Même rythme"], [7, "7 jours"], [10, "10 jours"], [14, "15 jours"]] },
    { k: "freqHiver", label: "En hiver (novembre à février)", type: "select", options: [["", "Même rythme"], [21, "3 semaines"], [28, "mois"], [42, "6 semaines"]] },
    { k: "dateDebut", label: "Début du contrat", type: "date", def: today() },
    { k: "dureeMois", label: "Durée (mois)", type: "number", def: 12 },
    { k: "revision", label: "Révision annuelle des prix (%)", type: "number", def: 0, help: "Appliquée à chaque date anniversaire." },
    { k: "tacite", label: "Reconduction tacite", type: "checkbox", def: true, help: "Pour un particulier, Sève vous rappelle d'envoyer l'information obligatoire (loi Chatel) 3 à 1 mois avant l'échéance." },
    { k: "duree", label: "Durée d'un passage (h)", type: "number", def: 4 },
    { k: "equipeId", label: "Équipe", type: "select", options: equipeOptions() },
    { k: "sap", label: "Éligible au crédit d'impôt (particulier)", type: "checkbox" },
    { k: "actif", label: "Contrat actif", type: "checkbox", def: true }
  ];
  const r = await formModal(c ? "Modifier le contrat" : "Nouveau contrat d'entretien", fields, c || {}, { onDelete: c ? () => { db.contrats = db.contrats.filter(x => x !== c); rerender(); } : null });
  if (!r) return;
  ["tva", "moisDebut", "moisFin", "frequence"].forEach(k => r[k] = +r[k]);
  ["freqPousse", "freqHiver"].forEach(k => r[k] = r[k] ? +r[k] : "");
  if (c) Object.assign(c, r); else db.contrats.push(Object.assign({ id: uid(), factures: {} }, r));
  rerender();
}
function planifierContrat(c, semaines = 8) {
  const t = today(), fin = addDays(t, semaines * 7);
  const existing = db.interventions.filter(i => i.contratId === c.id && i.date >= t).sort((a, b) => a.date.localeCompare(b.date));
  let d = existing.length ? addDays(existing[existing.length - 1].date, freqFor(c, +existing[existing.length - 1].date.slice(5, 7))) : t;
  if (isWeekend(d)) d = nextWorkday(d);
  let n = 0;
  while (d <= fin) {
    if (inSeason(c, +d.slice(5, 7))) {
      db.interventions.push({ id: uid(), date: d, equipeId: c.equipeId || "", chantierId: c.chantierId, contratId: c.id, libelle: c.libelle, duree: +c.duree || 4, statut: "prevu", notes: c.prestations || "", photos: [], pointages: [] });
      n++;
    }
    d = addDays(d, freqFor(c, +d.slice(5, 7))); if (isWeekend(d)) d = nextWorkday(d);
  }
  return n;
}
function facturerContrat(c, ym) {
  c.factures = c.factures || {};
  if (c.factures[ym]) return null;
  const [y, m] = ym.split("-").map(Number);
  const passages = db.interventions.filter(i => i.contratId === c.id && i.date.startsWith(ym) && i.statut === "fait").length;
  const f = { id: uid(), numero: "", type: "facture", clientId: c.clientId, chantierId: c.chantierId, contratId: c.id, date: today(), objet: `${c.libelle} – ${MOIS[m - 1]} ${y}`, statut: "brouillon", paiements: [], remise: 0,
    notes: passages ? `${passages} passage(s) réalisé(s) en ${MOIS[m - 1]}.` : "", lignes: [{ id: uid(), type: "ligne", libelle: `${c.libelle} – forfait mensuel ${MOIS[m - 1]} ${y}${c.prestations ? "\n" + c.prestations : ""}`, unite: "mois", qte: 1, pu: +c.montantHT, tva: +c.tva || 20, temps: 0, sap: !!c.sap }] };
  db.factures.push(f); c.factures[ym] = f.id;
  return f;
}
function viewContrats(root) {
  const t = today(), ym = t.slice(0, 7), m = +t.slice(5, 7);
  const actifs = db.contrats.filter(c => c.actif);
  const mensuel = actifs.filter(c => inSeason(c, m)).reduce((s, c) => s + (+c.montantHT || 0), 0);
  const annuel = actifs.reduce((s, c) => { let n = 0; for (let k = 1; k <= 12; k++) if (inSeason(c, k)) n++; return s + n * (+c.montantHT || 0); }, 0);
  const aFact = actifs.filter(c => inSeason(c, m) && !(c.factures || {})[ym]);
  const revs = revisionsDues(), chatel = alertesChatel();
  root.innerHTML = head("Contrats d'entretien", `${actifs.length} contrat(s) actif(s) · ${eur(mensuel)} HT ce mois · ${eur(annuel)} HT par an`,
    (aFact.length ? btn("factAll", `Facturer ${MOIS[m - 1]} (${aFact.length})`, "invoice") : "") + btn("planAll", "Planifier 8 semaines", "cal") + btn("new", "Nouveau contrat", "plus", "primary")) +
    (revs.length ? `<div class="banner">${ICON.euro}<div><b>Révision annuelle des prix</b> : ${revs.map(c => `${esc(c.libelle)} (+${num(c.revision)} %, ${eur(c.montantHT)} → ${eur(round2(c.montantHT * (1 + c.revision / 100)))})`).join(" ; ")}</div>${btn("reviser", "Appliquer", "check", "primary")}</div>` : "") +
    chatel.map(a => `<div class="banner warn">${ICON.mail}<div><b>Reconduction : informez ${esc(clientName(clientOf(a.c)))}</b><br>Le contrat « ${esc(a.c.libelle)} » se reconduit le ${fdate(a.e)}. Pour un particulier, l'information écrite est obligatoire entre le ${fdate(a.from)} et le ${fdate(a.to)} (art. L215-1 du Code de la consommation).</div>${btn("chatel", "Imprimer le courrier", "print").replace('data-act="chatel"', `data-act="chatel" data-id="${a.c.id}"`)}</div>`).join("") +
    (db.contrats.length ? `<div class="gridc">${db.contrats.map(c => {
      const next = db.interventions.filter(i => i.contratId === c.id && i.date >= t && i.statut === "prevu").sort((a, b) => a.date.localeCompare(b.date))[0];
      const billed = (c.factures || {})[ym];
      return `<article class="card ctr ${c.actif ? "" : "off"}"><div class="ch"><h2>${esc(c.libelle)}</h2><button class="ib sm" data-act="edit" data-id="${c.id}" aria-label="Modifier">${ICON.gear}</button></div>
        <p><a href="#/client/${c.clientId}">${esc(clientName(clientOf(c)))}</a>${chantierOf(c) ? " · " + esc(chantierOf(c).nom) : ""}</p>
        <p class="big">${eur(c.montantHT)} HT / mois</p>
        <p class="mut sm">De ${MOIS[(c.moisDebut || 1) - 1]} à ${MOIS[(c.moisFin || 12) - 1]} · un passage tous les ${c.frequence} jours · ${num(c.duree, 1)} h · ${esc(byId("equipes", c.equipeId)?.nom || "sans équipe")}${c.sap ? " · crédit d'impôt" : ""}</p>
        ${c.prestations ? `<p class="sm">${esc(c.prestations)}</p>` : ""}
        ${c.freqPousse || c.freqHiver ? `<p class="sm mut">Rythme saisonnier : ${c.freqPousse ? `tous les ${c.freqPousse} j en pleine pousse` : ""}${c.freqPousse && c.freqHiver ? ", " : ""}${c.freqHiver ? `tous les ${c.freqHiver} j en hiver` : ""}</p>` : ""}
        ${c.dateDebut ? `<p class="sm mut">Depuis le ${fdate(c.dateDebut)} · échéance ${fdate(prochaineEcheance(c))}${c.tacite ? " (reconduction tacite)" : ""}${+c.revision ? ` · révision ${num(c.revision)} %/an` : ""}${(c.revisions || []).length ? ` · dernière révision le ${fdate(c.revisions[c.revisions.length - 1].date)}` : ""}</p>` : ""}
        <p class="sm">${next ? `Prochain passage : <b>${fdateLong(next.date)}</b>` : `<span class="mut">Aucun passage planifié</span>`}</p>
        ${c.actif ? `<div class="acts">${btn("plan", "Planifier", "cal", "sm")}${inSeason(c, m) ? (billed ? `<a class="btn sm" href="#/facture/${billed}">${ICON.check}<span>${MOIS[m - 1]} facturé</span></a>` : btn("fact", `Facturer ${MOIS[m - 1]}`, "invoice", "sm")) : `<span class="tag">Hors saison</span>`}</div>` : `<span class="tag">Inactif</span>`}
      </article>`.replace(/data-act="(plan|fact)"/g, `data-act="$1" data-id="${c.id}"`);
    }).join("")}</div>` : empty("Les contrats d'entretien génèrent automatiquement les passages au planning et les factures mensuelles.", btn("new", "Créer un contrat", "plus", "primary")));
  on(root, {
    new: () => editContrat(),
    reviser: () => { revs.forEach(reviser); toast(`${revs.length} contrat(s) révisé(s)`); rerender(); },
    chatel: id => { const a = chatel.find(x => x.c.id === id); printChatel(a.c, a.e); render(); },
    edit: id => editContrat(byId("contrats", id)),
    plan: id => { const n = planifierContrat(byId("contrats", id)); toast(n ? `${n} passage(s) ajouté(s) au planning` : "Planning déjà à jour"); rerender(); },
    planAll: () => { const n = actifs.reduce((s, c) => s + planifierContrat(c), 0); toast(n ? `${n} passage(s) ajouté(s) au planning` : "Planning déjà à jour"); rerender(); },
    fact: id => { const f = facturerContrat(byId("contrats", id), ym); if (f) { save(); go("facture/" + f.id); } },
    factAll: () => { const fs = aFact.map(c => facturerContrat(c, ym)).filter(Boolean); toast(`${fs.length} facture(s) en brouillon créée(s)`); fcFilter = "brouillon"; save(); go("factures"); }
  });
}

/* ======================= Bibliothèque d'ouvrages ======================= */
async function editOuvrage(o) {
  const cats = [...new Set(db.catalogue.map(c => c.categorie))];
  const fields = [
    { k: "libelle", label: "Désignation", req: true, full: true },
    { k: "categorie", label: "Catégorie", req: true, ph: cats.join(", ") },
    { k: "unite", label: "Unité", req: true, def: "u", ph: "m², ml, u, h, forfait…" },
    { k: "pu", label: "Prix unitaire HT (€)", type: "number", req: true },
    { k: "tva", label: "TVA", type: "select", options: [[20, "20 %"], [10, "10 %"], [5.5, "5,5 %"], [0, "0 %"]], def: db.settings.tvaDefaut },
    { k: "pa", label: "Prix d'achat des fournitures par unité (€ HT)", type: "number", def: 0, help: "Sert à calculer la marge des devis. 0 pour de la main-d'œuvre seule." },
    { k: "temps", label: "Temps de main-d'œuvre par unité (h)", type: "number", def: 0, help: "Sert à estimer la durée des chantiers." },
    { k: "sap", label: "Éligible au crédit d'impôt (petits travaux de jardinage)", type: "checkbox" }
  ];
  const r = await formModal(o ? "Modifier l'ouvrage" : "Nouvel ouvrage", fields, o || {}, { onDelete: o ? () => { db.catalogue = db.catalogue.filter(x => x !== o); rerender(); } : null });
  if (!r) return;
  r.tva = +r.tva;
  if (o) Object.assign(o, r); else db.catalogue.push(Object.assign({ id: uid() }, r));
  rerender();
}
function viewCatalogue(root) {
  let q = "";
  const draw = () => {
    const cats = [...new Set(db.catalogue.map(c => c.categorie))];
    $(".res", root).innerHTML = cats.map(cat => {
      const items = db.catalogue.filter(c => c.categorie === cat && (c.libelle + " " + cat).toLowerCase().includes(q.toLowerCase()));
      return items.length ? `<section class="card flush"><h2 class="cath">${esc(cat)}</h2><table class="t hover"><thead><tr><th>Désignation</th><th>Unité</th><th class="r">Prix HT</th><th class="r hide-s">Achat</th><th class="r hide-s">Main-d'œuvre / unité</th><th class="hide-s">SAP</th></tr></thead><tbody>${items.map(c => `<tr data-act="edit" data-id="${c.id}" class="click"><td>${esc(c.libelle)}</td><td>${esc(c.unite)}</td><td class="r">${eur(c.pu)}</td><td class="r hide-s">${c.pa ? eur(c.pa) : "—"}</td><td class="r hide-s">${c.temps ? `${c.temps >= 1 ? num(c.temps, 2) + " h" : num(c.temps * 60, 0) + " min"} · ${eur(c.temps * tauxDe(c))}` : "—"}</td><td class="hide-s">${c.sap ? "Oui" : ""}</td></tr>`).join("")}</tbody></table></section>` : "";
    }).join("") || empty("Aucun ouvrage.");
  };
  root.innerHTML = head("Ouvrages et prix", `${db.catalogue.length} ouvrages · vos prix de référence pour les devis`, btn("verif", "Vérifier mes prix", "check") + btn("biblio", "Bibliothèque de prix", "book") + btn("hausse", "Revaloriser les prix", "euro") + btn("new", "Nouvel ouvrage", "plus", "primary")) +
    `<div class="toolbar"><label class="search">${ICON.search}<input type="search" placeholder="Rechercher un ouvrage…" aria-label="Rechercher"></label></div><div class="res"></div>`;
  $("input", root).addEventListener("input", e => { q = e.target.value; draw(); });
  on(root, {
    new: () => editOuvrage(),
    edit: id => editOuvrage(byId("catalogue", id)),
    verif: () => verifierPrix(),
    biblio: async () => {
      const deja = new Set(db.catalogue.map(c => norm2(c.libelle))), manque = BIBLIO.filter(b => !deja.has(norm2(b.libelle))).length;
      if (!manque) return toast("Tu as déjà toute la bibliothèque Sève");
      if (!(await confirmBox(`Ajouter ${manque} ouvrages de la bibliothèque Sève à tes ouvrages ?`, "De la plantation à la petite maçonnerie, en passant par l'arrosage, le drainage, les clôtures et l'éclairage. Ce sont des prix indicatifs (région de Montpellier) : ajuste-les ensuite à tes tarifs. Tes ouvrages actuels ne changent pas.", "Ajouter"))) return;
      toast(`${completerCatalogue()} ouvrages ajoutés`); rerender();
    },
    hausse: async () => {
      const r = await formModal("Revaloriser tous les prix", [{ k: "pct", label: "Augmentation (%)", type: "number", def: 3, req: true, help: "Par exemple au 1er janvier. Les devis déjà faits ne changent pas." }], {}, { okLabel: "Appliquer" });
      if (r) { db.catalogue.forEach(c => c.pu = round2(c.pu * (1 + r.pct / 100))); toast(`Prix augmentés de ${num(r.pct)} %`); rerender(); }
    }
  });
  draw();
}

/* ======================= Équipes ======================= */
function viewEquipe(root) {
  const ym = today().slice(0, 7);
  const hMois = e => db.interventions.filter(i => i.date.startsWith(ym)).flatMap(i => i.pointages || []).filter(p => p.employeId === e.id).reduce((s, p) => s + hoursOf(p), 0);
  root.innerHTML = head("Équipes", `${db.employes.length} salarié(s) · ${db.equipes.length} équipe(s)`, btn("newEq", "Nouvelle équipe", "plus") + btn("newEmp", "Nouveau salarié", "plus", "primary")) + `
  <div class="gridc">${db.equipes.map(eq => `<section class="card"><div class="ch"><h2><span class="dot" style="background:${eq.couleur}"></span>${esc(eq.nom)}</h2><button class="ib sm" data-act="editEq" data-id="${eq.id}" aria-label="Modifier l'équipe">${ICON.gear}</button></div>
    <ul class="list">${db.employes.filter(e => e.equipeId === eq.id).map(empRow).join("") || `<li class="mut">Personne dans cette équipe.</li>`}</ul></section>`).join("")}
    ${db.employes.some(e => !byId("equipes", e.equipeId)) ? `<section class="card"><div class="ch"><h2>Sans équipe</h2></div><ul class="list">${db.employes.filter(e => !byId("equipes", e.equipeId)).map(empRow).join("")}</ul></section>` : ""}
  </div>
  <p class="hint">Chaque salarié choisit son nom une fois dans le <a href="#/terrain">mode terrain</a> de son téléphone. Le coût horaire chargé sert à calculer la rentabilité des chantiers.</p>`;
  function empRow(e) { return `<li class="click" data-act="editEmp" data-id="${e.id}"><div><b>${esc(e.nom)}</b><small>${esc(e.role || "")}${e.cout ? " · " + eur(e.cout) + "/h chargé" : ""} · ${num(hMois(e), 1)} h pointées ce mois</small></div></li>`; }
  const eqFields = [{ k: "nom", label: "Nom de l'équipe", req: true }, { k: "couleur", label: "Couleur au planning", type: "color", def: "#2f7d4a" }];
  const empFields = () => [{ k: "nom", label: "Prénom et nom", req: true, full: true }, { k: "role", label: "Poste", ph: "Chef d'équipe, ouvrier…" }, { k: "equipeId", label: "Équipe", type: "select", options: equipeOptions() }, { k: "cout", label: "Coût horaire chargé (€)", type: "number" }, { k: "tel", label: "Téléphone", type: "tel" }, { k: "certiphyto", label: "N° de Certiphyto", ph: "Pour les traitements phytosanitaires" }, { k: "certiphytoFin", label: "Certiphyto valable jusqu'au", type: "date" }];
  on(root, {
    newEq: async () => { const r = await formModal("Nouvelle équipe", eqFields); if (r) { db.equipes.push(Object.assign({ id: uid() }, r)); rerender(); } },
    editEq: async id => { const eq = byId("equipes", id); const r = await formModal("Modifier l'équipe", eqFields, eq, { onDelete: () => { db.equipes = db.equipes.filter(x => x !== eq); rerender(); } }); if (r) { Object.assign(eq, r); rerender(); } },
    newEmp: async () => { const r = await formModal("Nouveau salarié", empFields()); if (r) { db.employes.push(Object.assign({ id: uid() }, r)); rerender(); } },
    editEmp: async id => { const e = byId("employes", id); const r = await formModal("Modifier le salarié", empFields(), e, { onDelete: () => { db.employes = db.employes.filter(x => x !== e); rerender(); } }); if (r) { Object.assign(e, r); rerender(); } }
  });
}

/* ======================= Réglages ======================= */
const SETTINGS_FIELDS = [
  { k: "societe", label: "Nom de l'entreprise", req: true }, { k: "forme", label: "Forme juridique et capital", ph: "SARL au capital de 10 000 €" },
  { k: "adresse", label: "Adresse", full: true }, { k: "cp", label: "Code postal" }, { k: "ville", label: "Ville" },
  { k: "tel", label: "Téléphone", type: "tel" }, { k: "email", label: "E-mail", type: "email" },
  { k: "siret", label: "SIRET" }, { k: "tvaIntra", label: "N° de TVA intracommunautaire" }, { k: "ape", label: "Code APE" },
  { k: "assurance", label: "Assurance décennale / RC (assureur et n° de contrat)", full: true, help: "Mention obligatoire sur les devis et factures de travaux." },
  { k: "iban", label: "IBAN" }, { k: "bic", label: "BIC" },
  { k: "sapActif", label: "Je propose des prestations éligibles au crédit d'impôt (services à la personne)", type: "checkbox", full: true },
  { k: "sapNumero", label: "N° de déclaration SAP", ph: "SAP123456789" },
  { k: "avanceImmediate", label: "Je suis habilité à l'avance immédiate du crédit d'impôt (URSSAF, tiers de prestation)", type: "checkbox", full: true },
  { k: "lienPaiement", label: "Lien de paiement en ligne (facultatif)", full: true, ph: "https://… (Stripe, SumUp, PayPal…) – {montant} et {ref} sont remplacés", help: "Utilisé pour le QR code de paiement de l'acompte et des factures. Sans lien, Sève propose un QR code de virement avec votre IBAN." },
  { k: "tvaDefaut", label: "TVA par défaut (%)", type: "number" },
  { k: "prefixDevis", label: "Préfixe des devis" }, { k: "prefixFacture", label: "Préfixe des factures" },
  { k: "validiteDevis", label: "Validité des devis (jours)", type: "number" }, { k: "delaiPaiement", label: "Délai de paiement (jours)", type: "number" },
  { k: "tauxHoraire", label: "Taux horaire main-d'œuvre (€ HT)", type: "number", help: "Prix de vente d'une heure de travail en aménagement et entretien." }, { k: "tauxElagage", label: "Taux horaire élagage (€ HT)", type: "number", help: "Élagage, abattage, démontage, rognage." }, { k: "prixDeplacement", label: "Déplacement par jour de chantier (€ HT)", type: "number" }, { k: "prixCarburant", label: "Carburant par jour de chantier (€ HT)", type: "number", help: "Déplacement et carburant sont ajoutés d'office à chaque devis : un de chaque par tranche de 8 h de travail." }, { k: "acompteDefaut", label: "Acompte par défaut (%)", type: "number" }, { k: "objEntretien", label: "Objectif de devis d'entretien signés (%)", type: "number", help: "Affiché dans le suivi commercial." }, { k: "pluieSeuil", label: "Alerte pluie à partir de (mm par jour)", type: "number", help: "Au-delà, le planning propose de reporter les chantiers." }, { k: "tauxHoraire", label: "Taux horaire de vente (€ HT)", type: "number" }, { k: "margeFournitures", label: "Marge sur les fournitures (%)", type: "number", help: "Ex. 30 : 100 € de fournitures achetées sont revendus 130 €. Sert au prix conseillé dans « Ouvrages et prix »." },
  { k: "mentionsDevis", label: "Conditions imprimées sur les devis", type: "textarea" },
  { k: "mentionsFacture", label: "Mentions imprimées sur les factures", type: "textarea" }
];
// Image réduite et gardée sur l'appareil ; PNG pour garder la transparence d'un logo, JPEG pour une photo.
function reduireImage(file, w, h, jpeg) {
  return new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, w / img.width, h / img.height), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL(jpeg ? "image/jpeg" : "image/png", 0.82));
    };
    img.onerror = ko; img.src = url;
  });
}
function choisirImage(capture) {
  return new Promise(ok => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; if (capture) inp.setAttribute("capture", "environment");
    inp.onchange = () => ok(inp.files[0] || null); inp.click();
  });
}
function reduireLogo(file) {
  return new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 600 / img.width, 300 / img.height), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL(/png|svg|gif|webp/.test(file.type) ? "image/png" : "image/jpeg", 0.9));
    };
    img.onerror = ko; img.src = url;
  });
}
function viewReglages(root) {
  root.innerHTML = head("Réglages", "Ces informations apparaissent sur vos devis et factures", btn("saveS", "Enregistrer", "check", "primary")) + `
  <section class="card"><h2>Votre entreprise</h2><form class="grid2 sform" onsubmit="return false">${SETTINGS_FIELDS.map(f => fieldHTML(f, db.settings[f.k])).join("")}</form></section>
  <section class="card"><h2>Logo de l'entreprise</h2><div class="logobox">${db.settings.logo ? `<img src="${db.settings.logo}" alt="Logo actuel">` : `<span class="mut">Aucun logo</span>`}</div>
    <p class="mut sm">Il apparaît sur tes devis, tes factures et le catalogue de tarifs. Une image PNG ou JPG, idéalement sur fond blanc ou transparent.</p>
    <div class="acts">${btn("logo", db.settings.logo ? "Changer le logo" : "Ajouter mon logo", "cam")}${db.settings.logo ? btn("noLogo", "Retirer", "trash", "ghost") : ""}</div></section>
  <section class="card"><h2>Sauvegarde</h2><p class="mut">Vos données sont enregistrées sur cet appareil. Téléchargez une sauvegarde régulièrement, et pour passer d'un appareil à l'autre.${db.settings.derniereSauvegarde ? ` Dernière sauvegarde : ${fdate(db.settings.derniereSauvegarde)}.` : ""}</p>
    <div class="acts">${btn("export", "Télécharger une sauvegarde", "down")}${btn("import", "Restaurer une sauvegarde", "up")}</div></section>
  <section class="card"><h2>Installer l'application <small class="mut">· version ${APP_VERSION} · © 2026 Sève, tous droits réservés</small></h2><p class="mut">Sur téléphone : ouvrez cette page dans Chrome (Android) ou Safari (iPhone), puis « Ajouter à l'écran d'accueil ». Sur ordinateur : icône d'installation dans la barre d'adresse de Chrome ou Edge.</p></section>
  <section class="card"><h2>Données</h2><div class="acts">${hasDemo() ? btn("noDemo", "Effacer les exemples", "trash") : ""}${btn("demo", "Charger les données d'exemple", "")}${btn("reset", "Tout effacer", "trash", "danger")}</div></section>`;
  on(root, {
    saveS: () => {
      const form = $(".sform", root); if (!form.reportValidity()) return;
      Object.assign(db.settings, readFields(form, SETTINGS_FIELDS)); db.started = true;
      toast("Réglages enregistrés"); rerender();
    },
    export: () => { sauvegarder(); toast("Sauvegarde téléchargée"); rerender(); },
    logo: () => {
      const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        try { db.settings.logo = await reduireLogo(f); save(); toast("Logo enregistré"); rerender(); } catch { toast("Image illisible"); }
      };
      inp.click();
    },
    noLogo: () => { delete db.settings.logo; save(); rerender(); },
    import: () => {
      const inp = document.createElement("input"); inp.type = "file"; inp.accept = "application/json,.json";
      inp.onchange = async () => {
        try {
          const d = JSON.parse(await inp.files[0].text());
          if (!d.settings || !Array.isArray(d.clients)) throw new Error("fichier non reconnu");
          if (!await confirmBox("Restaurer", "Remplacer toutes les données de cet appareil par cette sauvegarde ?", "Restaurer", true)) return;
          db = d; migrate(db); toast("Sauvegarde restaurée"); rerender();
        } catch (e) { toast("Impossible de lire ce fichier : " + e.message); }
      };
      inp.click();
    },
    noDemo: () => askRemoveDemo(),
    demo: async () => { if (await confirmBox("Données d'exemple", "Remplacer toutes les données actuelles par les données d'exemple ?", "Remplacer", true)) { db = seedDemo(); localStorage.removeItem("seve-moi"); toast("Données d'exemple chargées"); save(); go("dashboard"); render(); } },
    reset: async () => { if (await confirmBox("Tout effacer", "Toutes les données seront supprimées de cet appareil. Pensez à télécharger une sauvegarde avant.", "Tout effacer", true)) { db = emptyDB(); localStorage.removeItem("seve-moi"); save(); location.hash = ""; welcome(); } }
  });
}

/* ======================= Impression des documents ======================= */
function companyBlock() {
  const s = db.settings;
  return `<div class="pco">${s.logo ? `<img class="plogo" src="${s.logo}" alt="">` : ""}<b>${esc(s.societe)}</b><br>${esc(s.adresse)}<br>${esc(s.cp)} ${esc(s.ville)}<br>${esc(s.tel)}${s.email ? "<br>" + esc(s.email) : ""}</div>`;
}
function legalFooter() {
  const s = db.settings;
  return `<footer class="pfoot">${[esc(s.societe), esc(s.forme), s.siret && "SIRET " + esc(s.siret), s.ape && "APE " + esc(s.ape), s.tvaIntra && "TVA " + esc(s.tvaIntra)].filter(Boolean).join(" · ")}${s.assurance ? "<br>" + esc(s.assurance) : ""}${s.sapActif && s.sapNumero ? "<br>Déclaration de services à la personne n° " + esc(s.sapNumero) : ""}</footer>`;
}
function docPrintHTML(doc, kind) {
  const s = db.settings, c = clientOf(doc), ch = chantierOf(doc), t = totals(doc);
  const title = kind === "devis" ? "Devis" : doc.type === "avoir" ? "Avoir" : doc.type === "acompte" ? "Facture d'acompte" : "Facture";
  const sapLines = db.settings.sapActif && doc.lignes.some(l => l.sap) && c?.type === "particulier";
  return `<article class="pdoc">
    <header class="phd">${companyBlock()}<div class="pcl"><small>${kind === "devis" ? "Client" : "Facturé à"}</small><b>${esc(clientName(c))}</b>${c?.societe && c.type === "particulier" ? "<br>" + esc(c.societe) : ""}<br>${esc(c?.adresse || "")}<br>${esc(c?.cp || "")} ${esc(c?.ville || "")}</div></header>
    <h1>${title} n° ${esc(doc.numero || "BROUILLON")}</h1>
    <p class="pmeta">Date : ${fdate(doc.date)}${kind === "devis" ? ` · Valable jusqu'au ${fdate(doc.validite)}` : ` · Échéance : ${fdate(doc.echeance)}`}${ch ? `<br>Lieu des travaux : ${esc(ch.nom)}, ${esc(fullAddr(ch))}` : ""}${doc.objet ? `<br><b>Objet : ${esc(doc.objet)}</b>` : ""}</p>
    <table class="pt"><thead><tr><th>Désignation</th><th class="r">Qté</th><th>Unité</th><th class="r">PU HT</th><th class="r">TVA</th><th class="r">Total HT</th></tr></thead><tbody>
    ${doc.lignes.filter(l => !l.option).map(l => l.type === "titre" ? `<tr class="ptit"><td colspan="6">${esc(l.libelle)}</td></tr>` : `<tr><td>${esc(l.libelle).replace(/\n/g, "<br>")}${sapLines && l.sap ? " *" : ""}</td><td class="r">${num(l.qte)}</td><td>${esc(l.unite)}</td><td class="r">${eur(l.pu)}</td><td class="r">${num(l.tva, 1)} %</td><td class="r">${eur((+l.qte || 0) * (+l.pu || 0))}</td></tr>`).join("")}
    </tbody></table>
    ${doc.lignes.some(l => l.option) ? `<table class="pt popt"><thead><tr><th colspan="6">Options proposées (non comprises dans le total)</th></tr></thead><tbody>${doc.lignes.filter(l => l.option).map(l => `<tr><td>${esc(l.libelle).replace(/\n/g, "<br>")}</td><td class="r">${num(l.qte)}</td><td>${esc(l.unite)}</td><td class="r">${eur(l.pu)}</td><td class="r">${num(l.tva, 1)} %</td><td class="r">${eur((+l.qte || 0) * (+l.pu || 0))}</td></tr>`).join("")}</tbody></table>` : ""}
    <div class="ptot"><table>
      <tr><td>Total HT</td><td class="r">${eur(t.ht)}</td></tr>
      ${t.remiseMt ? `<tr><td>Remise ${num(doc.remise)} %</td><td class="r">− ${eur(t.remiseMt)}</td></tr><tr><td>Net HT</td><td class="r">${eur(t.htNet)}</td></tr>` : ""}
      ${t.tvaLines.map(x => `<tr><td>TVA ${num(x.taux, 1)} % sur ${eur(x.base)}</td><td class="r">${eur(x.montant)}</td></tr>`).join("")}
      <tr class="g"><td>Total TTC</td><td class="r">${eur(t.ttc)}</td></tr>
      ${kind === "facture" && paid(doc) && doc.type !== "avoir" ? `<tr><td>Déjà réglé</td><td class="r">${eur(paid(doc))}</td></tr><tr class="g"><td>Net à payer</td><td class="r">${eur(resteDu(doc))}</td></tr>` : ""}
      ${kind === "devis" && doc.acompte ? `<tr><td>Acompte à la commande (${num(doc.acompte)} %)</td><td class="r">${eur(t.ttc * doc.acompte / 100)}</td></tr>` : ""}
    </table></div>
    ${sapLines ? `<p class="psap">* Prestations de petits travaux de jardinage ouvrant droit, pour un particulier, à un crédit d'impôt de 50 % des sommes payées (article 199 sexdecies du CGI), dans la limite de 5 000 € de dépenses par an et par foyer. Montant éligible : ${eur(t.sapTTC)} TTC, soit un crédit d'impôt estimé de ${eur(Math.min(t.sapTTC, 5000) / 2)}.</p>` : ""}
    ${(() => {
      const ai = kind === "devis" ? db.settings.avanceImmediate && c?.type === "particulier" && t.sapTTC > 0 : avanceImmediate(doc) && doc.type !== "avoir";
      if (!ai) return "";
      const p = partsAvance(doc);
      return kind === "devis" ? `<p class="psap"><b>Avance immédiate du crédit d'impôt :</b> en activant ce service gratuit de l'URSSAF, vous ne réglez que <b>${eur(p.resteClient)}</b> au lieu de ${eur(t.ttc)} ; l'URSSAF avance directement votre crédit d'impôt de ${eur(p.credit)}.</p>`
        : `<p class="psap"><b>Avance immédiate du crédit d'impôt :</b> ${eur(p.credit)} pris en charge par l'URSSAF. Reste à charge du client : <b>${eur(p.resteClient)}</b>, prélevé par l'URSSAF après validation de la demande dans votre espace en ligne.</p>`;
    })()}
    ${kind === "facture" && doc.type !== "avoir" && db.settings.iban && window.qrcode && resteDu(doc) > 0 && !avanceImmediate(doc) ? `<div class="pqr">${qrSVG(epcText(resteDu(doc), doc.numero), 3)}<small>Payer par virement : scannez ce code avec votre application bancaire.</small></div>` : ""}
    ${kind === "devis" && doc.plan ? `<figure class="pplan"><img src="${doc.plan}" alt="Plan des zones"><figcaption>Plan des zones mesurées sur photo aérienne (IGN). Mesures indicatives, confirmées sur place.</figcaption></figure>` : ""}
    ${doc.notes ? `<p class="pnotes">${esc(doc.notes).replace(/\n/g, "<br>")}</p>` : ""}
    ${kind === "devis" ? `<p class="pment">${esc(s.mentionsDevis)}</p><div class="psign"><div>Date et signature du client,<br>précédées de la mention « Bon pour accord »${doc.signature ? `<br><b>Bon pour accord, le ${fdate(doc.signeLe)}${doc.signataire ? " – " + esc(doc.signataire) : ""}</b><img class="psig" src="${doc.signature}" alt="">` : ""}</div><div></div></div>`
      : `<p class="pment">${s.iban ? `Règlement par virement : IBAN ${esc(s.iban)}${s.bic ? " · BIC " + esc(s.bic) : ""}<br>` : ""}${esc(s.mentionsFacture)}</p>`}
    ${legalFooter()}
  </article>`;
}
function printHTML(html, name) {
  $("#printzone").innerHTML = html;
  const old = document.title; document.title = name;
  setTimeout(() => { window.print(); document.title = old; }, 50);
}
function printDoc(doc, kind) { printHTML(docPrintHTML(doc, kind), `${kind === "devis" ? "Devis" : "Facture"} ${doc.numero || "brouillon"} ${clientName(clientOf(doc))}`); }
function sendDoc(doc, kind) {
  const c = clientOf(doc), s = db.settings, t = totals(doc);
  const label = kind === "devis" ? "devis" : "facture";
  const body = `Bonjour,\n\nVeuillez trouver ci-joint notre ${label} n° ${doc.numero}${doc.objet ? ` concernant : ${doc.objet}` : ""}, d'un montant de ${eur(t.ttc)} TTC.\n\n${kind === "devis" ? "Nous restons à votre disposition pour en discuter. Pour l'accepter, il vous suffit de nous le retourner signé avec la mention « Bon pour accord »." : `Échéance de paiement : ${fdate(doc.echeance)}.${s.iban ? `\nIBAN : ${s.iban}` : ""}`}\n\nCordialement,\n${s.societe}\n${s.tel}`;
  if (kind === "devis" && doc.statut === "brouillon") { doc.statut = "envoye"; save(); render(); }
  printDoc(doc, kind);
  setTimeout(() => { location.href = `mailto:${encodeURIComponent(c?.email || "")}?subject=${encodeURIComponent(`${kind === "devis" ? "Devis" : "Facture"} ${doc.numero} – ${s.societe}`)}&body=${encodeURIComponent(body)}`; }, 600);
  toast("Enregistrez le PDF, puis joignez-le au message");
}
function printAttestation(r, year) {
  const s = db.settings, c = r.client;
  printHTML(`<article class="pdoc">
    <header class="phd">${companyBlock()}<div class="pcl"><b>${esc(clientName(c))}</b><br>${esc(c.adresse || "")}<br>${esc(c.cp || "")} ${esc(c.ville || "")}</div></header>
    <h1>Attestation fiscale ${year}</h1>
    <p>Je soussigné(e), représentant de <b>${esc(s.societe)}</b>, organisme déclaré de services à la personne sous le n° <b>${esc(s.sapNumero || "à compléter")}</b>, atteste que ${esc(clientName(c))}, demeurant ${esc(fullAddr(c))}, a bénéficié de prestations de <b>petits travaux de jardinage</b> à son domicile.</p>
    <table class="pt"><tbody>
      <tr><td>Année</td><td class="r">${year}</td></tr>
      <tr><td>Montant total payé en ${year} pour ces prestations</td><td class="r"><b>${eur(r.montant)}</b></td></tr>
      ${r.heures ? `<tr><td>Nombre d'heures facturées à l'heure</td><td class="r">${num(r.heures, 1)} h</td></tr>` : ""}
      <tr><td>Factures concernées</td><td class="r">${esc(r.factures.join(", "))}</td></tr>
      <tr><td>Modes de paiement</td><td class="r">${esc([...new Set(r.paiements)].join(", "))}</td></tr>
    </tbody></table>
    <p>Les sommes versées en CESU préfinancé ne sont pas éligibles au crédit d'impôt et doivent être déduites. Plafond annuel des dépenses pour les petits travaux de jardinage : 5 000 € par foyer.</p>
    <p>Fait à ${esc(s.ville)}, le ${fdate(today())}.</p>
    <div class="psign"><div></div><div>Signature et cachet</div></div>
    ${legalFooter()}
  </article>`, `Attestation fiscale ${year} ${clientName(c)}`);
}

function printBon(it) {
  const s = db.settings, ch = chantierOf(it), c = clientOf(ch);
  const pts = (it.pointages || []).filter(p => p.fin);
  printHTML(`<article class="pdoc">
    <header class="phd">${companyBlock()}<div class="pcl"><small>Client</small><b>${esc(clientName(c))}</b><br>${esc(fullAddr(ch || c))}</div></header>
    <h1>Bon d'intervention</h1>
    <p class="pmeta">Date : ${fdateLong(it.date)}${ch ? `<br>Chantier : ${esc(ch.nom)}` : ""}<br>Équipe : ${esc(byId("equipes", it.equipeId)?.nom || "—")}</p>
    <table class="pt"><tbody>
      <tr><td>Travaux réalisés</td><td>${esc(it.libelle)}</td></tr>
      ${it.notes ? `<tr><td>Observations</td><td>${esc(it.notes).replace(/\n/g, "<br>")}</td></tr>` : ""}
      ${pts.length ? `<tr><td>Intervenants et horaires</td><td>${pts.map(p => `${esc(byId("employes", p.employeId)?.nom || "")} : ${new Date(p.debut).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} – ${new Date(p.fin).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} (${num(hoursOf(p), 2)} h)`).join("<br>")}</td></tr>` : ""}
    </tbody></table>
    ${it.photos?.length ? `<div class="pphotos">${it.photos.map(p => `<img src="${p.data}" alt="">`).join("")}</div>` : ""}
    <div class="psign"><div>Pour ${esc(s.societe)}</div><div>Signature du client${it.signataire ? " – " + esc(it.signataire) : ""}${it.signature ? `<img class="psig" src="${it.signature}" alt="">` : "<br>(absent lors de l'intervention)"}</div></div>
    ${legalFooter()}
  </article>`, `Bon d'intervention ${fdate(it.date)} ${clientName(c)}`);
}
function exportCompta() {
  const y = String(new Date().getFullYear());
  modal("Export pour le comptable", `<p class="mut">Fichiers CSV, lisibles avec Excel, à transmettre à votre comptable.</p><div class="fld"><label for="ey">Année</label><select id="ey">${[...new Set(db.factures.map(f => (f.date || "").slice(0, 4)).filter(Boolean).concat(y))].sort().reverse().map(v => `<option>${v}</option>`).join("")}</select></div>`, {
    actions: [{ label: "Encaissements", value: w => ({ k: "enc", y: w.querySelector("#ey").value }) }, { label: "Journal des ventes", cls: "primary", value: w => ({ k: "ventes", y: w.querySelector("#ey").value }) }]
  }).then(r => {
    if (!r) return;
    const fs = db.factures.filter(f => f.statut !== "brouillon" && f.numero && f.date.startsWith(r.y)).sort((a, b) => a.numero.localeCompare(b.numero));
    if (r.k === "ventes") {
      const taux = [...new Set(fs.flatMap(f => totals(f).tvaLines.map(x => x.taux)))].sort((a, b) => b - a);
      const rows = [["Date", "N° facture", "Type", "Client", "Total HT", ...taux.flatMap(t => [`Base HT ${num(t, 1)} %`, `TVA ${num(t, 1)} %`]), "Total TTC", "Échéance", "Payé", "Reste dû"]];
      for (const f of fs) { const t = totals(f); rows.push([fdate(f.date), f.numero, f.type || "facture", clientName(clientOf(f)), t.htNet, ...taux.flatMap(x => { const l = t.tvaLines.find(v => v.taux === x); return [l ? l.base : 0, l ? l.montant : 0]; }), t.ttc, fdate(f.echeance), paid(f), resteDu(f)]); }
      downloadCSV(`journal-ventes-${r.y}.csv`, rows);
    } else {
      const rows = [["Date", "N° facture", "Client", "Mode", "Montant TTC"]];
      for (const f of db.factures) for (const p of f.paiements || []) if (p.date.startsWith(r.y) && p.mode !== "Compensation" && !p.mode.startsWith("Avoir")) rows.push([fdate(p.date), f.numero, clientName(clientOf(f)), p.mode, +p.montant]);
      rows.splice(1, rows.length, ...rows.slice(1).sort((a, b) => a[0].split("/").reverse().join("").localeCompare(b[0].split("/").reverse().join(""))));
      downloadCSV(`encaissements-${r.y}.csv`, rows);
    }
    toast("Fichier téléchargé");
  });
}

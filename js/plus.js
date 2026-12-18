// Sève — matériel, achats fournisseurs, heures et absences, statistiques, recherche.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

Object.assign(STATUTS, {
  a_commander: ["À commander", "ambre"], commandee: ["Commandée", "bleu"], recue: ["Reçue", "vert"],
  ok: ["En service", "vert"], panne: ["En panne", "rouge"], reparation: ["En réparation", "ambre"]
});

/* ======================= Parc matériel ======================= */
const MAT_CATS = ["Tondeuse", "Tondeuse autoportée", "Débroussailleuse", "Taille-haie", "Souffleur", "Tronçonneuse", "Broyeur", "Scarificateur", "Mini-pelle", "Véhicule", "Remorque", "Autre"];
function echeances(m) {
  const t = today(), lim = addDays(t, 15), out = [];
  if (m.etat === "panne") out.push({ txt: "En panne", lvl: "rouge" });
  if (m.prochainEntretien && m.prochainEntretien <= lim) out.push({ txt: `Entretien ${m.prochainEntretien < t ? "en retard depuis le" : "prévu le"} ${fdate(m.prochainEntretien)}`, lvl: m.prochainEntretien < t ? "rouge" : "ambre" });
  if (m.prochainControle && m.prochainControle <= lim) out.push({ txt: `Contrôle ${m.prochainControle < t ? "dépassé depuis le" : "à faire avant le"} ${fdate(m.prochainControle)}`, lvl: m.prochainControle < t ? "rouge" : "ambre" });
  return out;
}
const alertesMateriel = () => db.materiel.flatMap(m => echeances(m).map(e => Object.assign({ m }, e)));
async function editMateriel(m) {
  const fields = [
    { k: "nom", label: "Nom", req: true, ph: "Ex. : Tondeuse autoportée n°2" },
    { k: "categorie", label: "Type", type: "select", options: MAT_CATS.map(x => [x, x]) },
    { k: "marque", label: "Marque et modèle" }, { k: "numero", label: "N° de série ou immatriculation" },
    { k: "equipeId", label: "Affecté à", type: "select", options: [["", "Dépôt / non affecté"], ...db.equipes.map(e => [e.id, e.nom])] },
    { k: "etat", label: "État", type: "select", options: [["ok", "En service"], ["reparation", "En réparation"], ["panne", "En panne"]], def: "ok" },
    { k: "compteur", label: "Compteur (heures moteur ou km)", type: "number" },
    { k: "unite", label: "Unité du compteur", type: "select", options: [["h", "heures"], ["km", "km"]], def: "h" },
    { k: "prochainEntretien", label: "Prochain entretien", type: "date" },
    { k: "prochainControle", label: "Prochain contrôle (contrôle technique, VGP…)", type: "date" },
    { k: "achat", label: "Date d'achat", type: "date" }, { k: "valeur", label: "Valeur d'achat HT (€)", type: "number" },
    { k: "notes", label: "Notes", type: "textarea" }
  ];
  const r = await formModal(m ? "Modifier le matériel" : "Nouveau matériel", fields, m || {}, { onDelete: m ? () => { db.materiel = db.materiel.filter(x => x !== m); rerender(); } : null });
  if (!r) return;
  if (m) Object.assign(m, r); else db.materiel.push(Object.assign({ id: uid(), entretiens: [] }, r));
  rerender();
}
let pkOuvert = null;
function viewMateriel(root) {
  const al = alertesMateriel();
  const cout = db.materiel.reduce((s, m) => s + (m.entretiens || []).filter(e => e.date.startsWith(today().slice(0, 4))).reduce((t, e) => t + (+e.cout || 0), 0), 0);
  root.innerHTML = head("Matériel", `${db.materiel.length} machine(s) et véhicule(s) · ${eur(cout)} d'entretien cette année`, btn("new", "Nouveau matériel", "plus", "primary")) +
    (al.length ? `<div class="banner warn">${ICON.tool}<div><b>${al.length} point(s) à surveiller</b><br>${al.map(a => `${esc(a.m.nom)} : ${esc(a.txt)}`).join("<br>")}</div></div>` : "") +
    (db.materiel.some(m => m.modele) ? `<h2 class="sech">Mon parc</h2>${[...new Set(db.materiel.filter(m => m.modele).map(m => m.equipeId || ""))].map(eid => `<h3 class="pkeq">${esc(byId("equipes", eid)?.nom || "Au dépôt")}</h3><div class="pkgrid">${db.materiel.filter(m => m.modele && (m.equipeId || "") === eid).map(carteMachine).join("")}</div>`).join("")}` : "") +
    (db.materiel.some(m => !m.modele) ? `<div class="gridc">${db.materiel.filter(m => !m.modele).map(m => {
      const e = echeances(m);
      return `<article class="card mat"><div class="ch"><h2>${esc(m.nom)}</h2>${badge(m.etat || "ok")}</div>
        <p class="mut sm">${esc([m.categorie, m.marque, m.numero].filter(Boolean).join(" · "))}</p>
        <p class="sm">${esc(byId("equipes", m.equipeId)?.nom || "Au dépôt")}${m.compteur ? ` · ${num(m.compteur, 0)} ${m.unite || "h"}` : ""}</p>
        <p class="sm">Entretien : <b>${m.prochainEntretien ? fdate(m.prochainEntretien) : "—"}</b>${m.prochainControle ? ` · Contrôle : <b>${fdate(m.prochainControle)}</b>` : ""}</p>
        ${e.map(x => `<span class="badge ${x.lvl}">${esc(x.txt)}</span>`).join(" ")}
        ${(m.entretiens || []).length ? `<details class="tbl"><summary>${m.entretiens.length} entretien(s) · ${eur(m.entretiens.reduce((s, x) => s + (+x.cout || 0), 0))}</summary><table class="t"><tbody>${m.entretiens.slice().sort((a, b) => b.date.localeCompare(a.date)).map(x => `<tr><td>${fdate(x.date)}</td><td>${esc(x.libelle)}</td><td class="r">${eur(x.cout)}</td></tr>`).join("")}</tbody></table></details>` : ""}
        <div class="acts">${btn("ent", "Noter un entretien", "tool", "sm").replace('data-act="ent"', `data-act="ent" data-id="${m.id}"`)}${btn("edit", "Modifier", "gear", "sm ghost").replace('data-act="edit"', `data-act="edit" data-id="${m.id}"`)}</div>
      </article>`;
    }).join("")}</div>` : db.materiel.length ? "" : empty("Ajoutez vos tondeuses, débroussailleuses, véhicules et remorques pour ne plus oublier les entretiens et les contrôles.", btn("new", "Ajouter du matériel", "plus", "primary")));
  if (pkOuvert) root.querySelector(`[data-flip="${pkOuvert}"]`)?.classList.add("on");
  root.addEventListener("click", e => {
    const k = e.target.closest(".pk"); if (!k || e.target.closest("button,a,input")) return;
    k.classList.toggle("on"); pkOuvert = k.classList.contains("on") ? k.dataset.flip : null;
  });
  root.addEventListener("keydown", e => { const k = e.target.closest?.(".pk"); if (k && (e.key === "Enter" || e.key === " ") && e.target === k) { e.preventDefault(); k.click(); } });
  on(root, {
    pChange: id => { const [mid, k] = id.split("|"), m = byId("materiel", mid); m.pieces = m.pieces || {}; m.pieces[k] = +m.compteur || 0; m.entretiens = m.entretiens || []; m.entretiens.push({ id: uid(), date: today(), libelle: (USURE[typeDe(m)] || []).find(p => p[0] === k)?.[1] + " changé(e)", cout: 0 }); toast("Noté"); rerender(); },
    mPhoto: async id => {
      const m = byId("materiel", id), f = await choisirImage(true); if (!f) return;
      try { m.photo = await reduireImage(f, 700, 700, true); save(); toast("Photo enregistrée"); rerender(); } catch { toast("Photo illisible"); }
    },
    mHeures: async id => { const m = byId("materiel", id); const r = await formModal("Heures – " + m.nom, [{ k: "compteur", label: "Compteur d'heures actuel", type: "number", def: m.compteur, req: true, help: "Sur le compteur de la machine, ou une estimation (ex. 8 h par semaine en saison)." }]); if (r) { if (m.compteur === "" || m.compteur == null) { m.pieces = m.pieces || {}; for (const p of USURE[typeDe(m)] || []) if (m.pieces[p[0]] == null) m.pieces[p[0]] = +r.compteur; } m.compteur = r.compteur; rerender(); } },
    new: () => editMateriel(),
    edit: id => editMateriel(byId("materiel", id)),
    ent: async id => {
      const m = byId("materiel", id);
      const r = await formModal("Entretien – " + m.nom, [
        { k: "libelle", label: "Ce qui a été fait", req: true, full: true, ph: "Vidange, affûtage des lames, changement de courroie…" },
        { k: "date", label: "Date", type: "date", def: today() }, { k: "cout", label: "Coût HT (€)", type: "number", def: 0 },
        { k: "compteur", label: `Compteur actuel (${m.unite || "h"})`, type: "number", def: m.compteur },
        { k: "prochain", label: "Prochain entretien", type: "date", def: addDays(today(), 90) }
      ]);
      if (!r) return;
      m.entretiens = m.entretiens || [];
      m.entretiens.push({ id: uid(), date: r.date, libelle: r.libelle, cout: r.cout });
      if (r.compteur !== "") m.compteur = r.compteur;
      m.prochainEntretien = r.prochain;
      if (m.etat !== "ok") m.etat = "ok";
      toast("Entretien enregistré"); rerender();
    }
  });
}

/* ======================= Achats : fournisseurs et commandes ======================= */
const FOUR_CATS = ["Pépinière", "Matériaux", "Terre et amendements", "Location de matériel", "Atelier et carburant", "Autre"];
async function editFournisseur(f) {
  const fields = [{ k: "nom", label: "Nom", req: true, full: true }, { k: "categorie", label: "Catégorie", type: "select", options: FOUR_CATS.map(x => [x, x]) },
    { k: "contact", label: "Interlocuteur" }, { k: "tel", label: "Téléphone", type: "tel" }, { k: "email", label: "E-mail", type: "email" },
    { k: "adresse", label: "Adresse", full: true }, { k: "notes", label: "Conditions, n° de compte client…", type: "textarea" }];
  const r = await formModal(f ? "Modifier le fournisseur" : "Nouveau fournisseur", fields, f || {}, { onDelete: f ? () => { db.fournisseurs = db.fournisseurs.filter(x => x !== f); rerender(); } : null });
  if (!r) return null;
  if (f) { Object.assign(f, r); rerender(); return f; }
  const n = Object.assign({ id: uid() }, r); db.fournisseurs.push(n); save(); return n;
}
const totalCommande = c => round2((c.lignes || []).reduce((s, l) => s + (+l.qte || 0) * (+l.pu || 0), 0));
function newCommande(defaults = {}) {
  const c = Object.assign({ id: uid(), numero: nextNumber("commande"), fournisseurId: db.fournisseurs[0]?.id || "", chantierId: "", date: today(), livraison: addDays(today(), 2), statut: "a_commander", lignes: [], notes: "" }, defaults);
  db.commandes.push(c); save(); go("commande/" + c.id);
}
let achTab = "commandes";
function viewAchats(root) {
  const enCours = db.commandes.filter(c => c.statut !== "recue");
  root.innerHTML = head("Achats", `${enCours.length} commande(s) en cours · ${eur(enCours.reduce((s, c) => s + totalCommande(c), 0))} HT`, btn("aCmd", "À commander", "box") + (achTab === "commandes" ? btn("newC", "Nouvelle commande", "plus", "primary") : btn("newF", "Nouveau fournisseur", "plus", "primary"))) +
    `<div class="toolbar">${chips([["commandes", "Commandes"], ["fournisseurs", "Fournisseurs"]], achTab)}</div>` +
    (achTab === "commandes"
      ? `<div class="card flush">${db.commandes.length ? `<table class="t hover"><thead><tr><th>N°</th><th>Fournisseur / chantier</th><th class="hide-s">Livraison</th><th class="r">Total HT</th><th>État</th></tr></thead><tbody>${db.commandes.slice().sort((a, b) => b.date.localeCompare(a.date)).map(c => `<tr data-href="#/commande/${c.id}"><td><a href="#/commande/${c.id}">${esc(c.numero)}</a></td><td><b>${esc(byId("fournisseurs", c.fournisseurId)?.nom || "—")}</b><small>${esc(chantierOf(c)?.nom || "Stock / dépôt")}</small></td><td class="hide-s">${fdate(c.livraison)}</td><td class="r">${eur(totalCommande(c))}</td><td>${badge(c.statut)}</td></tr>`).join("")}</tbody></table>` : empty("Commandez vos végétaux et matériaux ici : à réception, le montant s'ajoute aux achats du chantier pour calculer sa rentabilité.")}</div>`
      : `<div class="card flush">${db.fournisseurs.length ? `<table class="t hover"><thead><tr><th>Fournisseur</th><th class="hide-s">Contact</th><th>Téléphone</th><th class="r">Acheté cette année</th></tr></thead><tbody>${db.fournisseurs.map(f => `<tr data-act="editF" data-id="${f.id}" class="click"><td><b>${esc(f.nom)}</b><small>${esc(f.categorie || "")}</small></td><td class="hide-s">${esc(f.contact || "")}</td><td>${f.tel ? `<a href="tel:${esc(premierTel(f.tel))}">${esc(f.tel)}</a>` : ""}${f.email ? `<small><a href="mailto:${esc(f.email)}">${esc(f.email)}</a></small>` : ""}</td><td class="r">${eur(db.commandes.filter(c => c.fournisseurId === f.id && c.date.startsWith(today().slice(0, 4))).reduce((s, c) => s + totalCommande(c), 0))}</td></tr>`).join("")}</tbody></table>` : empty("Aucun fournisseur.")}</div>`);
  rowLinks(root);
  on(root, { aCmd: () => go("commander"), chip: k => { achTab = k; render(); }, newC: () => newCommande(), newF: () => editFournisseur(), editF: id => editFournisseur(byId("fournisseurs", id)) });
}
function viewCommande(root, id) {
  const c = byId("commandes", id);
  if (!c) return go("achats");
  const locked = c.statut === "recue";
  const four = byId("fournisseurs", c.fournisseurId);
  const dis = locked ? "disabled" : "";
  root.innerHTML = head(`Commande ${c.numero}`, `${esc(four?.nom || "Sans fournisseur")} · ${badge(c.statut)}`,
    (c.statut === "a_commander" ? btn("send", "Envoyer au fournisseur", "mail", "primary") : "") + (c.statut === "commandee" ? btn("recue", "Marquer reçue", "check", "primary") : "") + btn("print", "Imprimer", "print") + (!locked ? btn("del", "Supprimer", "trash", "ghost") : ""), "achats") + `
  ${locked ? `<div class="banner ok">${ICON.check}<div>Reçue. ${c.chantierId ? `Le montant a été ajouté aux achats du chantier <a href="#/chantier/${c.chantierId}">${esc(chantierOf(c)?.nom || "")}</a>.` : ""}</div></div>` : ""}
  <section class="card"><div class="grid2 dhead">
    <div class="fld"><label for="c_f">Fournisseur</label><select id="c_f" data-c="fournisseurId" ${dis}><option value="">— Choisir —</option>${db.fournisseurs.map(f => `<option value="${f.id}" ${f.id === c.fournisseurId ? "selected" : ""}>${esc(f.nom)}</option>`).join("")}<option value="__new">+ Nouveau fournisseur</option></select></div>
    <div class="fld"><label for="c_ch">Pour le chantier</label><select id="c_ch" data-c="chantierId" ${dis}><option value="">Stock / dépôt</option>${db.chantiers.map(s => `<option value="${s.id}" ${s.id === c.chantierId ? "selected" : ""}>${esc(s.nom)} (${esc(clientName(clientOf(s)))})</option>`).join("")}</select></div>
    <div class="fld"><label for="c_d">Date</label><input id="c_d" type="date" data-c="date" value="${c.date}" ${dis}></div>
    <div class="fld"><label for="c_l">Livraison souhaitée</label><input id="c_l" type="date" data-c="livraison" value="${c.livraison || ""}" ${dis}></div>
    <div class="fld full"><label for="c_n">Remarques (adresse de livraison, créneau…)</label><textarea id="c_n" data-c="notes" rows="2" ${dis}>${esc(c.notes || "")}</textarea></div>
  </div></section>
  <section class="card flush"><table class="t cmd"><thead><tr><th>Article</th><th class="r">Qté</th><th>Unité</th><th class="r">PU HT</th><th class="r">Total HT</th><th></th></tr></thead><tbody>
    ${c.lignes.map((l, i) => `<tr data-i="${i}"><td><input data-l="libelle" value="${esc(l.libelle)}" aria-label="Article" ${dis}></td><td><input data-l="qte" type="number" step="any" value="${l.qte}" aria-label="Quantité" ${dis}></td><td><input data-l="unite" value="${esc(l.unite)}" list="unites2" aria-label="Unité" ${dis}></td><td><input data-l="pu" type="number" step="any" value="${l.pu}" aria-label="Prix unitaire" ${dis}></td><td class="r" data-tot>${eur((+l.qte || 0) * (+l.pu || 0))}</td><td class="r">${locked ? "" : `<button class="ib sm" data-act="delL" data-id="${i}" aria-label="Supprimer">${ICON.trash}</button>`}</td></tr>`).join("") || `<tr><td colspan="6" class="mut">Ajoutez les articles à commander.</td></tr>`}
  </tbody><tfoot><tr><td colspan="4" class="r"><b>Total HT</b></td><td class="r"><b id="ctot">${eur(totalCommande(c))}</b></td><td></td></tr></tfoot></table>
  <datalist id="unites2">${["u", "m³", "t", "m²", "ml", "sac", "big bag", "palette", "kg", "jour"].map(u => `<option value="${u}">`).join("")}</datalist>
  ${locked ? "" : `<div class="acts addl">${btn("addL", "Ajouter un article", "plus")}${btn("addCat", "Depuis la bibliothèque", "book", "ghost")}</div>`}</section>`;
  root.addEventListener("input", e => {
    const tr = e.target.closest("tr[data-i]");
    if (tr && e.target.dataset.l) { const l = c.lignes[+tr.dataset.i], k = e.target.dataset.l; l[k] = ["qte", "pu"].includes(k) ? +e.target.value || 0 : e.target.value; tr.querySelector("[data-tot]").textContent = eur((+l.qte || 0) * (+l.pu || 0)); $("#ctot", root).textContent = eur(totalCommande(c)); return save(); }
  });
  root.addEventListener("change", async e => {
    const k = e.target.dataset.c; if (!k) return;
    if (k === "fournisseurId" && e.target.value === "__new") { const f = await editFournisseur(); c.fournisseurId = f ? f.id : c.fournisseurId; return rerender(); }
    c[k] = e.target.value; save(); if (k === "fournisseurId") render();
  });
  on(root, {
    addL: () => { c.lignes.push({ libelle: "", qte: 1, unite: "u", pu: 0 }); rerender(); setTimeout(() => $$("tr[data-i] input", root).slice(-4)[0]?.focus(), 0); },
    delL: i => { c.lignes.splice(+i, 1); rerender(); },
    addCat: async () => {
      const r = await formModal("Article de la bibliothèque", [{ k: "id", label: "Ouvrage", type: "select", options: db.catalogue.filter(x => +x.pa).map(x => [x.id, `${x.libelle} (${eur(x.pa)} / ${x.unite})`]), full: true }, { k: "qte", label: "Quantité", type: "number", def: 1 }], {}, { okLabel: "Ajouter" });
      if (r) { const o = byId("catalogue", r.id); c.lignes.push({ libelle: o.libelle, qte: r.qte, unite: o.unite, pu: +o.pa }); rerender(); }
    },
    send: () => {
      if (!c.fournisseurId) return toast("Choisissez un fournisseur");
      const s = db.settings, ch = chantierOf(c);
      const body = `Bonjour,\n\nMerci de bien vouloir nous livrer${c.livraison ? ` le ${fdate(c.livraison)}` : ""}${ch ? ` à l'adresse : ${fullAddr(ch)}` : ""} :\n\n${c.lignes.map(l => `- ${num(l.qte)} ${l.unite} ${l.libelle}`).join("\n")}\n\n${c.notes ? c.notes + "\n\n" : ""}Référence commande : ${c.numero}\n\nCordialement,\n${s.societe}\n${s.tel}`;
      c.statut = "commandee"; save(); render();
      location.href = `mailto:${encodeURIComponent(four?.email || "")}?subject=${encodeURIComponent("Commande " + c.numero + " – " + s.societe)}&body=${encodeURIComponent(body)}`;
    },
    recue: () => {
      c.statut = "recue"; c.recueLe = today();
      if (c.chantierId && totalCommande(c)) db.depenses.push({ id: uid(), date: today(), chantierId: c.chantierId, libelle: `Commande ${c.numero} – ${four?.nom || ""}`, montant: totalCommande(c), commandeId: c.id });
      toast("Commande reçue"); rerender();
    },
    print: () => printHTML(`<article class="pdoc"><header class="phd">${companyBlock()}<div class="pcl"><small>Fournisseur</small><b>${esc(four?.nom || "")}</b><br>${esc(four?.adresse || "")}</div></header>
      <h1>Bon de commande n° ${esc(c.numero)}</h1><p class="pmeta">Date : ${fdate(c.date)}${c.livraison ? ` · Livraison souhaitée : ${fdate(c.livraison)}` : ""}${chantierOf(c) ? `<br>Livraison sur chantier : ${esc(fullAddr(chantierOf(c)))}` : ""}</p>
      <table class="pt"><thead><tr><th>Article</th><th class="r">Qté</th><th>Unité</th><th class="r">PU HT</th><th class="r">Total HT</th></tr></thead><tbody>${c.lignes.map(l => `<tr><td>${esc(l.libelle)}</td><td class="r">${num(l.qte)}</td><td>${esc(l.unite)}</td><td class="r">${eur(l.pu)}</td><td class="r">${eur((+l.qte || 0) * (+l.pu || 0))}</td></tr>`).join("")}</tbody></table>
      <div class="ptot"><table><tr class="g"><td>Total HT</td><td class="r">${eur(totalCommande(c))}</td></tr></table></div>${c.notes ? `<p class="pnotes">${esc(c.notes)}</p>` : ""}${legalFooter()}</article>`, `Commande ${c.numero}`),
    del: async () => { if (await confirmBox("Supprimer la commande", `Supprimer la commande ${c.numero} ?`, "Supprimer", true)) { db.commandes = db.commandes.filter(x => x !== c); save(); go("achats"); } }
  });
}

/* ======================= Heures et absences ======================= */
const hm = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${pad(m % 60)}`; };
const MOTIFS = ["Congés payés", "RTT", "Maladie", "Formation", "Récupération", "Autre"];
const absentLe = (empId, d) => db.absences.find(a => a.employeId === empId && a.du <= d && a.au >= d);
function heuresJour(empId, d) {
  return db.interventions.flatMap(i => i.pointages || []).filter(p => p.employeId === empId && p.fin && iso(new Date(p.debut)) === d).reduce((s, p) => s + hoursOf(p), 0);
}
let hWeek = null;
function viewHeures(root) {
  hWeek = hWeek || mondayOf(today());
  const days = [0, 1, 2, 3, 4, 5].map(i => addDays(hWeek, i));
  const rows = db.employes.map(e => { const h = days.map(d => heuresJour(e.id, d)); return { e, h, tot: h.reduce((a, b) => a + b, 0) }; });
  const absences = db.absences.filter(a => a.au >= addDays(today(), -30)).sort((a, b) => a.du.localeCompare(b.du));
  root.innerHTML = head("Heures et absences", `Semaine du ${parseISO(days[0]).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} · heures pointées sur le terrain`,
    `<div class="seg"><button class="btn" data-act="prev" aria-label="Semaine précédente">${ICON.left}</button><button class="btn" data-act="now">Cette semaine</button><button class="btn" data-act="next" aria-label="Semaine suivante">${ICON.right}</button></div>` + btn("export", "Export pour la paie", "down") + btn("abs", "Absence", "plus", "primary")) + `
  <div class="card flush scrollx"><table class="t heures"><thead><tr><th>Salarié</th>${days.map(d => `<th class="r">${JOURS[(parseISO(d).getDay() + 6) % 7]} ${parseISO(d).getDate()}</th>`).join("")}<th class="r">Total</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><b>${esc(r.e.nom)}</b><small>${esc(byId("equipes", r.e.equipeId)?.nom || "")}</small></td>${days.map((d, i) => { const a = absentLe(r.e.id, d); return `<td class="r ${a ? "abs" : ""}">${a ? `<span class="badge gris" title="${esc(a.motif)}">${esc(a.motif.split(" ")[0])}</span>` : r.h[i] ? hm(r.h[i]) : "—"}</td>`; }).join("")}<td class="r"><b>${hm(r.tot)}</b>${r.tot > 35 ? `<small class="neg">+${hm(r.tot - 35)} sup.</small>` : ""}</td></tr>`).join("") || `<tr><td colspan="8" class="mut">Ajoutez vos salariés dans Équipes.</td></tr>`}
  </tbody></table></div>
  <section class="card"><div class="ch"><h2>Absences à venir et récentes</h2></div>
    ${absences.length ? `<ul class="list">${absences.map(a => `<li class="click" data-act="editAbs" data-id="${a.id}"><div><b>${esc(byId("employes", a.employeId)?.nom || "?")} · ${esc(a.motif)}</b><small>Du ${fdate(a.du)} au ${fdate(a.au)}${a.note ? " · " + esc(a.note) : ""}</small></div></li>`).join("")}</ul>` : `<p class="mut">Aucune absence. Les absences apparaissent aussi au planning.</p>`}
  </section>
  <p class="hint">Les heures viennent des pointages faits en mode terrain. Au-delà de 35 h, les heures supplémentaires sont signalées.</p>`;
  const absForm = () => [{ k: "employeId", label: "Salarié", type: "select", options: db.employes.map(e => [e.id, e.nom]), req: true }, { k: "motif", label: "Motif", type: "select", options: MOTIFS.map(m => [m, m]) }, { k: "du", label: "Du", type: "date", req: true, def: today() }, { k: "au", label: "Au (inclus)", type: "date", req: true, def: today() }, { k: "note", label: "Remarque", full: true }];
  on(root, {
    prev: () => { hWeek = addDays(hWeek, -7); render(); }, next: () => { hWeek = addDays(hWeek, 7); render(); }, now: () => { hWeek = mondayOf(today()); render(); },
    abs: async () => { const r = await formModal("Nouvelle absence", absForm()); if (r) { if (r.au < r.du) r.au = r.du; db.absences.push(Object.assign({ id: uid() }, r)); rerender(); } },
    editAbs: async id => { const a = byId("absences", id); const r = await formModal("Absence", absForm(), a, { onDelete: () => { db.absences = db.absences.filter(x => x !== a); rerender(); } }); if (r) { Object.assign(a, r); rerender(); } },
    export: async () => {
      const r = await formModal("Export pour la paie", [{ k: "mois", label: "Mois", type: "month", def: today().slice(0, 7) }], {}, { okLabel: "Télécharger" });
      if (!r) return;
      const [y, m] = r.mois.split("-").map(Number), n = new Date(y, m, 0).getDate();
      const out = [["Salarié", "Date", "Heures pointées", "Absence"]];
      for (const e of db.employes) for (let d = 1; d <= n; d++) { const day = `${r.mois}-${pad(d)}`; const h = heuresJour(e.id, day), a = absentLe(e.id, day); if (h || a) out.push([e.nom, fdate(day), h, a ? a.motif : ""]); }
      downloadCSV(`heures-${r.mois}.csv`, out); toast("Fichier téléchargé");
    }
  });
}

/* ======================= Statistiques ======================= */
let statYear = null;
function hbars(items, fmt = eur) {
  const max = Math.max(1, ...items.map(x => x.v));
  return items.length ? `<div class="hb">${items.map(x => `<div class="hbr" data-tip="${esc(x.l)} : ${esc(fmt(x.v))}"><span class="hbl">${esc(x.l)}</span><span class="hbt"><i style="width:${Math.max(0.5, x.v / max * 100)}%"></i></span><b>${fmt(x.v)}</b></div>`).join("")}</div>` : `<p class="mut">Pas encore de données.</p>`;
}
function viewStats(root) {
  statYear = statYear || today().slice(0, 4);
  const y = statYear, py = String(+y - 1);
  const fy = db.factures.filter(f => f.statut !== "brouillon" && (f.date || "").startsWith(y));
  const ca = fy.reduce((s, f) => s + totals(f).htNet, 0);
  const caPrev = db.factures.filter(f => f.statut !== "brouillon" && (f.date || "").startsWith(py)).reduce((s, f) => s + totals(f).htNet, 0);
  const evo = caPrev ? (ca - caPrev) / caPrev * 100 : null;
  // CA par activité (catégorie de la bibliothèque)
  const catOf = l => db.catalogue.find(c => c.libelle === l.libelle)?.categorie;
  const parCat = {};
  for (const f of fy) { const rem = 1 - (+f.remise || 0) / 100; for (const l of f.lignes.filter(l => l.type !== "titre" && !l.option)) { const k = f.contratId ? "Contrats d'entretien" : f.type === "acompte" ? "Acomptes" : (catOf(l) || "Autre"); parCat[k] = (parCat[k] || 0) + (+l.qte || 0) * (+l.pu || 0) * rem; } }
  const parClient = {};
  for (const f of fy) { const n = clientName(clientOf(f)); parClient[n] = (parClient[n] || 0) + totals(f).htNet; }
  const dy = db.devis.filter(d => d.date.startsWith(y));
  const acc = dy.filter(d => d.statut === "accepte"), ref = dy.filter(d => d.statut === "refuse");
  const carnet = db.devis.filter(d => d.statut === "accepte").reduce((s, d) => { const facture = (d.factureIds || []).map(i => byId("factures", i)).filter(f => f && f.statut !== "brouillon").reduce((t, f) => t + totals(f).htNet, 0); return s + Math.max(0, totals(d).htNet - facture); }, 0);
  const delais = fy.filter(f => factureStatut(f) === "payee" && f.paiements.length).map(f => (parseISO(f.paiements.map(p => p.date).sort().pop()) - parseISO(f.date)) / 864e5);
  // Les contrats d'entretien sont suivis à part : leurs factures couvrent l'année, pas un chantier ponctuel.
  const marges = db.chantiers.filter(s => !db.contrats.some(c => c.chantierId === s.id)).map(s => ({ s, r: rentabilite(s) })).filter(x => x.r.base > 0).sort((a, b) => b.r.marge - a.r.marge);
  const years = [...new Set(db.factures.map(f => (f.date || "").slice(0, 4)).filter(Boolean).concat(today().slice(0, 4)))].sort().reverse();
  root.innerHTML = head("Statistiques", `Année ${y}`, `<label class="stsel"><span class="sr">Année</span><select id="sy">${years.map(v => `<option ${v === y ? "selected" : ""}>${v}</option>`).join("")}</select></label>`) + `
  <section class="kpis">
    ${kpi("Chiffre d'affaires HT", eur(ca), evo === null ? `${fy.length} facture(s)` : `${evo >= 0 ? "+" : ""}${num(evo, 0)} % par rapport à ${py}`)}
    ${kpi("Carnet de commandes", eur(carnet), "Devis acceptés restant à facturer")}
    ${kpi("Devis acceptés", acc.length + ref.length ? num(acc.length / (acc.length + ref.length) * 100, 0) + " %" : "—", `${dy.length} devis · panier moyen ${eur(dy.length ? dy.reduce((s, d) => s + totals(d).htNet, 0) / dy.length : 0)} HT`)}
    ${kpi("Délai de paiement moyen", delais.length ? num(delais.reduce((a, b) => a + b, 0) / delais.length, 0) + " jours" : "—", "Entre la facture et le paiement")}
  </section>
  <div class="cols">
    <section class="card"><div class="ch"><h2>Chiffre d'affaires par activité (HT)</h2></div>${hbars(Object.entries(parCat).map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v))}</section>
    <section class="card"><div class="ch"><h2>Meilleurs clients (HT)</h2></div>${hbars(Object.entries(parClient).map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v).slice(0, 8))}</section>
  </div>
  <section class="card flush"><h2 class="cath">Marge par chantier <small class="mut">(hors contrats d'entretien)</small></h2>${marges.length ? `<table class="t hover"><thead><tr><th>Chantier</th><th class="r">Vendu / facturé HT</th><th class="r hide-s">Coûts</th><th class="r">Marge</th></tr></thead><tbody>${marges.map(({ s, r }) => `<tr data-href="#/chantier/${s.id}"><td><a href="#/chantier/${s.id}">${esc(s.nom)}</a><small>${esc(clientName(clientOf(s)))}</small></td><td class="r">${eur(r.base)}</td><td class="r hide-s">${eur(r.mo + r.achats)}</td><td class="r ${r.marge < 0 ? "neg" : ""}"><b>${eur(r.marge)}</b><small>${num(r.marge / r.base * 100, 0)} %</small></td></tr>`).join("")}</tbody></table>` : `<p class="pad mut">Pas encore de chantier facturé.</p>`}</section>`;
  $("#sy", root).addEventListener("change", e => { statYear = e.target.value; render(); });
  rowLinks(root); bindChart(root);
}

/* ======================= Recherche globale ======================= */
function searchResults(q) {
  const sansAcc = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  q = sansAcc(q.trim());
  if (q.length < 2) return `<p class="mut">Tapez au moins 2 lettres : nom de client, ville, n° de devis ou de facture, chantier…</p>`;
  const has = s => sansAcc(s).includes(q) || (/^[\d ]+$/.test(q) && String(s || "").replace(/\D/g, "").includes(q.replace(/\D/g, "")));
  const groups = [
    ["Clients", db.clients.filter(c => has(clientName(c)) || has(c.ville) || has(c.tel) || has(c.email)).map(c => [`#/client/${c.id}`, clientName(c), c.ville])],
    ["Chantiers", db.chantiers.filter(s => has(s.nom) || has(s.ville) || has(s.adresse)).map(s => [`#/chantier/${s.id}`, s.nom, clientName(clientOf(s))])],
    ["Devis", db.devis.filter(d => has(d.numero) || has(d.objet) || has(clientName(clientOf(d)))).map(d => [`#/devis/${d.id}`, `${d.numero} · ${d.objet || ""}`, `${clientName(clientOf(d))} · ${eur(totals(d).ttc)}`])],
    ["Factures", db.factures.filter(f => has(f.numero) || has(f.objet) || has(clientName(clientOf(f)))).map(f => [`#/facture/${f.id}`, `${f.numero || "Brouillon"} · ${f.objet || ""}`, `${clientName(clientOf(f))} · ${eur(totals(f).ttc)}`])],
    ["Commandes", db.commandes.filter(c => has(c.numero) || has(byId("fournisseurs", c.fournisseurId)?.nom)).map(c => [`#/commande/${c.id}`, c.numero, byId("fournisseurs", c.fournisseurId)?.nom])],
    ["Fournisseurs", db.fournisseurs.filter(f => has(f.nom) || has(f.categorie) || has(f.email) || has(f.tel)).map(f => [premierTel(f.tel) ? `tel:${premierTel(f.tel)}` : f.email ? `mailto:${f.email}` : "#/achats", f.nom, [f.categorie, f.tel].filter(Boolean).join(" · ")])],
    ["Matériel", db.materiel.filter(m => has(m.nom) || has(m.marque) || has(m.numero)).map(m => ["#/materiel", m.nom, m.marque])]
  ].filter(g => g[1].length);
  return groups.length ? groups.map(([t, items]) => `<h3 class="cat">${t}</h3>${items.slice(0, 6).map(([h, a, b]) => `<a class="pick-it" href="${h}"><span>${esc(a)}</span><b>${esc(b || "")}</b></a>`).join("")}`).join("") : `<p class="mut">Rien trouvé.</p>`;
}
function openSearch() {
  const p = modal("Rechercher", `<label class="search">${ICON.search}<input type="search" id="gq" placeholder="Client, chantier, devis, facture…" aria-label="Rechercher" autocomplete="off"></label><div class="picklist" id="gr">${searchResults("")}</div>`, { wide: true });
  const w = modal.current;
  w.querySelector("#gq").addEventListener("input", e => { w.querySelector("#gr").innerHTML = searchResults(e.target.value); });
  w.querySelector("#gr").addEventListener("click", e => { if (e.target.closest("a")) w.close(null); });
  return p;
}
document.addEventListener("keydown", e => { if (e.key === "/" && !e.target.closest("input,textarea,select") && !document.querySelector(".modal-bg")) { e.preventDefault(); openSearch(); } });

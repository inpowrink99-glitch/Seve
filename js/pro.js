// Sève — fonctions métier avancées : vrais temps, contrats, comptes rendus, registres,
// avance immédiate, paiement, export FEC, dictée du devis.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

/* ======================= Vrais temps ======================= */
// Compare, poste par poste, les heures pointées au temps prévu dans les devis acceptés,
// sur les chantiers terminés des 12 derniers mois.
function vraisTemps() {
  const depuis = addDays(today(), -365), rows = {};
  let chantiers = 0, heures = 0;
  for (const s of db.chantiers) {
    const its = db.interventions.filter(i => i.chantierId === s.id && i.statut !== "annule" && !i.contratId);
    if (!its.length || its.some(i => i.statut === "prevu")) continue;
    const fin = its.map(i => i.date).sort().pop(); if (fin < depuis) continue;
    const lines = db.devis.filter(d => d.chantierId === s.id && d.statut === "accepte").flatMap(d => d.lignes.filter(l => l.type !== "titre" && !l.option && +l.temps > 0 && +l.qte > 0));
    if (!lines.length) continue;
    const real = new Map(lines.map(l => [l.id, 0])), prevu = l => l.qte * l.temps;
    let pool = 0;
    for (const i of its) {
      const h = (i.pointages || []).reduce((t, p) => t + hoursOf(p), 0); if (!h) continue;
      const sel = (i.lignes || []).map(id => lines.find(l => l.id === id)).filter(Boolean);
      if (!sel.length) { pool += h; continue; }
      const tot = sel.reduce((t, l) => t + prevu(l), 0);
      sel.forEach(l => real.set(l.id, real.get(l.id) + h * prevu(l) / tot));
    }
    if (pool) { // heures non rattachées à un poste : réparties sur les postes restants
      const free = lines.filter(l => !real.get(l.id)), tgt = free.length ? free : lines, tot = tgt.reduce((t, l) => t + prevu(l), 0);
      tgt.forEach(l => real.set(l.id, real.get(l.id) + pool * prevu(l) / tot));
    }
    const total = [...real.values()].reduce((a, b) => a + b, 0); if (!total) continue;
    chantiers++; heures += total;
    for (const l of lines) {
      const c = db.catalogue.find(x => x.libelle === l.libelle), key = c ? c.id : l.libelle;
      const r = rows[key] || (rows[key] = { key, cat: c, libelle: l.libelle, unite: l.unite, ch: new Set(), prevu: 0, reel: 0, qte: 0, vendu: 0 });
      r.ch.add(s.id); r.prevu += prevu(l); r.reel += real.get(l.id); r.qte += +l.qte; r.vendu += l.qte * l.pu;
    }
  }
  const taux = +db.settings.tauxHoraire || 45;
  const list = Object.values(rows).map(r => Object.assign(r, { n: r.ch.size, ecart: r.reel / r.prevu - 1, perte: (r.reel - r.prevu) * taux, tReel: r.reel / r.qte }))
    .sort((a, b) => b.perte - a.perte);
  return { list, chantiers, heures, taux };
}
const fiable = r => r.n >= 2 && Math.abs(r.ecart) >= 0.08;
function viewTemps(root) {
  const { list, chantiers, heures, taux } = vraisTemps();
  const pertes = list.filter(r => fiable(r) && r.perte > 0), gains = list.filter(r => fiable(r) && r.perte < 0);
  const manque = pertes.reduce((s, r) => s + r.perte, 0);
  root.innerHTML = head("Vos vrais temps", "Heures pointées comparées aux temps de vos devis, sur les chantiers terminés des 12 derniers mois") + `
  <section class="kpis">
    ${kpi("Chantiers analysés", chantiers, `${num(heures, 0)} h pointées`)}
    ${kpi("Postes sous-estimés", pertes.length, pertes[0] ? esc(pertes[0].libelle.split(" (")[0]) : "aucun")}
    ${kpi("Manque à gagner", eur(manque), "sur 12 mois, au taux de " + eur(taux) + " / h")}
    ${kpi("Postes plus rapides que prévu", gains.length, gains.length ? "marge de manœuvre sur les prix" : "—")}
  </section>
  ${pertes[0] ? `<div class="banner warn">${ICON.clock}<div><b>${esc(pertes[0].libelle.split(" (")[0])} : ${num(pertes[0].ecart * 100, 0)} % de temps en plus que prévu</b> sur ${pertes[0].n} chantiers. Vous perdez environ <b>${eur(pertes[0].perte)}</b> par an sur ce poste.</div>${btn("fix", "Corriger le catalogue", "check", "primary").replace('data-act="fix"', `data-act="fix" data-id="${esc(pertes[0].key)}"`)}</div>` : ""}
  <section class="card flush">${list.length ? `<table class="t tps"><thead><tr><th>Ouvrage</th><th class="r hide-s">Chantiers</th><th class="r hide-s">Prévu</th><th class="r hide-s">Réel</th><th class="r">Écart</th><th class="r">Impact / an</th></tr></thead><tbody>
    ${list.map(r => `<tr class="${fiable(r) ? "" : "mutrow"}"><td><b>${esc(r.libelle)}</b><small>${num(r.qte, 0)} ${esc(r.unite)} · ${r.cat ? `prévu ${num(r.cat.temps * 60, 1)} min / ${esc(r.unite)}, réel ${num(r.tReel * 60, 1)} min` : "hors catalogue"}</small>${fiable(r) && r.cat ? `<button class="btn sm" style="margin-top:6px" data-act="fix" data-id="${esc(r.key)}">Corriger le temps</button>` : `<small class="mut">${r.n < 2 ? "1 seul chantier : à confirmer" : "écart faible"}</small>`}</td>
      <td class="r hide-s">${r.n}</td><td class="r hide-s">${num(r.prevu, 1)} h</td><td class="r hide-s">${num(r.reel, 1)} h</td>
      <td class="r ${r.ecart > 0.08 ? "neg" : r.ecart < -0.08 ? "pos" : ""}"><b>${r.ecart > 0 ? "+" : ""}${num(r.ecart * 100, 0)} %</b></td>
      <td class="r ${r.perte > 0 ? "neg" : "pos"}">${r.perte > 0 ? "− " : "+ "}${eur(Math.abs(r.perte))}</td>
</tr>`).join("")}
  </tbody></table>` : `<p class="pad mut">Pas encore assez de données. L'analyse démarre dès qu'un chantier issu d'un devis accepté est terminé avec des heures pointées. Pour plus de précision, indiquez dans chaque intervention les postes du devis réalisés.</p>`}</section>
  <p class="hint">Un poste n'est jugé fiable qu'à partir de 2 chantiers et d'un écart de plus de 8 %. Le manque à gagner est le temps passé en trop multiplié par votre taux horaire de vente (Réglages).</p>`;
  on(root, { fix: key => corrigerTemps(list.find(r => r.key === key)) });
}
async function corrigerTemps(r) {
  if (!r?.cat) return;
  const c = r.cat, taux = +db.settings.tauxHoraire || 45;
  const nt = Math.round(r.tReel * 10000) / 10000, np = round2(c.pu + (nt - c.temps) * taux);
  const v = await modal("Corriger « " + c.libelle + " »", `<p>Sur vos ${r.n} derniers chantiers, ce poste vous a demandé <b>${num(r.tReel * 60, 1)} min / ${esc(c.unite)}</b> au lieu de ${num(c.temps * 60, 1)} min prévues.</p>
    <table class="t"><tbody><tr><td>Temps unitaire</td><td class="r">${num(c.temps, 3)} h</td><td class="r"><b>${num(nt, 3)} h</b></td></tr><tr><td>Prix de vente HT</td><td class="r">${eur(c.pu)}</td><td class="r"><b>${eur(np)}</b></td></tr></tbody></table>
    <p class="mut sm">Le nouveau prix ajoute (ou retire) le temps d'écart au taux horaire de ${eur(taux)} HT. Les devis déjà faits ne changent pas.</p>`,
    { actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Temps seulement", value: () => "t" }, { label: "Temps et prix", cls: "primary", value: () => "tp" }] });
  if (!v) return;
  c.temps = nt; if (v === "tp") c.pu = np;
  toast("Catalogue mis à jour"); rerender();
}
// Postes du devis rattachés à une intervention (pour les vrais temps)
function postesHTML(chantierId, sel) {
  const lines = db.devis.filter(d => d.chantierId === chantierId && d.statut === "accepte").flatMap(d => d.lignes.filter(l => l.type !== "titre" && !l.option && +l.temps > 0));
  if (!lines.length) return "";
  return `<div class="fld full"><label>Postes du devis réalisés pendant cette intervention</label><div class="postes">${lines.map(l => `<label class="chk"><input type="checkbox" data-poste="${l.id}" ${sel.includes(l.id) ? "checked" : ""}> <span>${esc(l.libelle)} <small class="mut">${num(l.qte)} ${esc(l.unite)}</small></span></label>`).join("")}</div><small>Facultatif : sert à comparer les heures pointées au temps prévu, poste par poste.</small></div>`;
}

/* ======================= Contrats d'entretien ======================= */
// Fréquence de passage selon la saison : pleine pousse (avril à juin) et hiver (novembre à février)
function freqFor(c, m) {
  if ([4, 5, 6].includes(m) && +c.freqPousse) return +c.freqPousse;
  if ([11, 12, 1, 2].includes(m) && +c.freqHiver) return +c.freqHiver;
  return +c.frequence || 14;
}
const addMonths = (d, n) => { const x = parseISO(d); x.setMonth(x.getMonth() + n); return iso(x); };
function prochaineEcheance(c) {
  if (!c.dateDebut) return null;
  const dur = +c.dureeMois || 12; let e = addMonths(c.dateDebut, dur);
  while (e < today()) e = addMonths(e, dur);
  return e;
}
// Révision annuelle des prix à la date anniversaire
function revisionsDues() {
  return db.contrats.filter(c => c.actif && +c.revision && c.dateDebut).filter(c => {
    const y = +today().slice(0, 4); const anniv = y + c.dateDebut.slice(4);
    return anniv <= today() && anniv > c.dateDebut && !(c.revisions || []).some(r => r.date.slice(0, 4) === String(y));
  });
}
function reviser(c) {
  const ancien = +c.montantHT, nouveau = round2(ancien * (1 + +c.revision / 100));
  c.revisions = c.revisions || []; c.revisions.push({ date: today(), ancien, nouveau, taux: +c.revision });
  c.montantHT = nouveau;
}
// Reconduction tacite d'un contrat avec un particulier : il faut l'informer par écrit
// 3 mois à 1 mois avant l'échéance de son droit de ne pas reconduire (art. L215-1 du Code de la consommation).
function alertesChatel() {
  return db.contrats.filter(c => c.actif && c.tacite && c.dateDebut && clientOf(c)?.type === "particulier").map(c => {
    const e = prochaineEcheance(c), from = addMonths(e, -3), to = addMonths(e, -1);
    return { c, e, from, to, envoye: (c.chatel || {})[e] };
  }).filter(a => !a.envoye && today() >= a.from && today() <= a.e);
}
function printChatel(c, e) {
  const cl = clientOf(c), s = db.settings;
  printHTML(`<article class="pdoc">
    <header class="phd">${companyBlock()}<div class="pcl"><b>${esc(clientName(cl))}</b><br>${esc(cl?.adresse || "")}<br>${esc(cl?.cp || "")} ${esc(cl?.ville || "")}</div></header>
    <p class="pmeta">${esc(s.ville || "")}, le ${fdate(today())}</p>
    <h1>Information sur la reconduction de votre contrat</h1>
    <p>Madame, Monsieur,</p>
    <p>Votre contrat « ${esc(c.libelle)} » arrive à échéance le <b>${fdate(e)}</b>. Sauf avis contraire de votre part, il sera reconduit tacitement pour une durée de ${+c.dureeMois || 12} mois, au tarif de ${eur(c.montantHT)} HT par mois${+c.revision ? ` (révision annuelle de ${num(c.revision)} %)` : ""}.</p>
    <p>Conformément à l'article L215-1 du Code de la consommation, vous pouvez choisir de ne pas reconduire ce contrat en nous le faisant savoir, par lettre ou par e-mail, avant le <b>${fdate(e)}</b>.</p>
    <p>Nous restons à votre disposition pour toute question et vous remercions de votre confiance.</p>
    <p>${esc(s.societe)}</p>
    ${legalFooter()}</article>`, "Information reconduction " + clientName(cl));
  c.chatel = c.chatel || {}; c.chatel[e] = today(); save();
}

/* ======================= Compte rendu de passage ======================= */
function compteRenduHTML(it) {
  const ch = chantierOf(it), cl = clientOf(ch);
  const h = (it.pointages || []).reduce((s, p) => s + hoursOf(p), 0);
  const equipe = [...new Set((it.pointages || []).map(p => byId("employes", p.employeId)?.nom).filter(Boolean))];
  const tr = db.traitements.filter(t => t.interventionId === it.id), de = db.dechets.filter(x => x.interventionId === it.id);
  return `<article class="pdoc">
    <header class="phd">${companyBlock()}<div class="pcl"><small>Client</small><b>${esc(clientName(cl))}</b><br>${esc(fullAddr(ch) || "")}</div></header>
    <h1>Compte rendu de passage</h1>
    <p class="pmeta">${fdateLong(it.date)}${ch ? ` · ${esc(ch.nom)}` : ""}<br><b>${esc(it.libelle)}</b>${h ? ` · ${num(h, 1)} h sur place` : ""}${equipe.length ? ` · Équipe : ${esc(equipe.join(", "))}` : ""}</p>
    ${it.notes ? `<p class="pnotes">${esc(it.notes).replace(/\n/g, "<br>")}</p>` : ""}
    ${tr.length ? `<p><b>Traitements réalisés :</b> ${tr.map(t => `${esc(t.produit)} (${esc(t.dose)} ${esc(t.unite || "")}, ${num(t.surface, 0)} m², cible : ${esc(t.cible)})`).join(" ; ")}</p>` : ""}
    ${de.length ? `<p><b>Déchets verts évacués :</b> ${de.map(x => `${num(x.volume, 1)} m³ de ${esc(x.nature)} vers ${esc(x.destination)}`).join(" ; ")}</p>` : ""}
    ${it.photos?.length ? `<div class="pphotos">${it.photos.map(p => `<figure><img src="${p.data}" alt=""><figcaption>${p.at ? new Date(p.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : fdate(p.date)}</figcaption></figure>`).join("")}</div>` : ""}
    ${it.signature ? `<div class="psig"><p>Passage constaté par ${esc(it.signataire || "le client")} :</p><img src="${it.signature}" alt="Signature"></div>` : ""}
    ${legalFooter()}</article>`;
}
async function envoyerCompteRendu(it) {
  const ch = chantierOf(it), cl = clientOf(ch);
  const txt = `Bonjour, voici le compte rendu de notre passage du ${fdateLong(it.date)}${ch ? " (" + ch.nom + ")" : ""} : ${it.libelle}.${it.notes ? "\n" + it.notes : ""}\n${db.settings.societe}`;
  const r = await modal("Compte rendu de passage", `<p class="mut">Le compte rendu reprend les travaux, l'heure, les photos et la signature. Envoyez-le au client${cl?.type === "pro" ? ", au syndic" : cl?.type === "collectivite" ? ", à la mairie" : ""} comme preuve de passage.</p>`,
    { actions: [{ label: "Fermer", cls: "ghost", value: () => null }, { label: "Imprimer / PDF", value: () => "print" }, { label: navigator.share ? "Partager (photos)" : "Envoyer par e-mail", cls: "primary", value: () => "send" }] });
  if (r === "print") return printHTML(compteRenduHTML(it), `Compte rendu ${fdate(it.date)} ${ch?.nom || ""}`);
  if (r !== "send") return;
  if (navigator.share) {
    try {
      const files = await Promise.all((it.photos || []).slice(0, 6).map(async (p, i) => new File([await (await fetch(p.data)).blob()], `photo-${i + 1}.jpg`, { type: "image/jpeg" })));
      const data = { title: "Compte rendu de passage", text: txt };
      if (files.length && navigator.canShare?.({ files })) data.files = files;
      await navigator.share(data);
      it.crEnvoye = today(); save(); return;
    } catch (e) { if (e.name === "AbortError") return; }
  }
  location.href = `mailto:${encodeURIComponent(cl?.email || "")}?subject=${encodeURIComponent("Compte rendu de passage du " + fdate(it.date))}&body=${encodeURIComponent(txt)}`;
  it.crEnvoye = today(); save();
}

/* ======================= Registres ======================= */
const NATURES = ["Tonte", "Taille de haie", "Branchages", "Feuilles", "Souches", "Mélange"];
const DESTINATIONS = ["Déchetterie", "Plateforme de compostage", "Broyé et laissé sur place", "Stockage dépôt"];
async function saisirTraitement(it, moiId) {
  const r = await formModal("Traitement phytosanitaire", [
    { k: "produit", label: "Produit commercial", req: true, ph: "Nom du produit" },
    { k: "amm", label: "N° d'AMM", ph: "Ex. 2190123" },
    { k: "dose", label: "Dose appliquée", type: "number", req: true }, { k: "unite", label: "Unité", type: "select", options: [["L/ha", "L/ha"], ["kg/ha", "kg/ha"], ["mL/10 L", "mL pour 10 L"], ["g/10 L", "g pour 10 L"]], def: "L/ha" },
    { k: "surface", label: "Surface traitée (m²)", type: "number", req: true },
    { k: "cible", label: "Cible (maladie, ravageur, adventices)", req: true },
    { k: "employeId", label: "Applicateur", type: "select", options: [["", "—"], ...db.employes.map(e => [e.id, e.nom + (e.certiphyto ? "" : " (sans Certiphyto)")])], def: moiId || "" },
    { k: "meteo", label: "Conditions (vent, pluie)", ph: "Vent faible, temps sec" },
    { k: "date", label: "Date", type: "date", def: it?.date || today() }
  ], {}, { okLabel: "Enregistrer au registre" });
  if (!r) return;
  const e = byId("employes", r.employeId);
  if (e && !e.certiphyto) toast("Attention : aucun Certiphyto renseigné pour " + e.nom);
  db.traitements.push(Object.assign({ id: uid(), interventionId: it?.id || "", chantierId: it?.chantierId || "", certiphyto: e?.certiphyto || "" }, r));
  toast("Traitement inscrit au registre"); rerender();
}
async function saisirDechets(it) {
  const r = await formModal("Déchets verts évacués", [
    { k: "volume", label: "Volume (m³)", type: "number", req: true },
    { k: "nature", label: "Nature", type: "select", options: NATURES.map(x => [x, x]) },
    { k: "destination", label: "Destination", type: "select", options: DESTINATIONS.map(x => [x, x]) },
    { k: "cout", label: "Coût du dépôt HT (€)", type: "number", help: "Ajouté aux achats du chantier." },
    { k: "date", label: "Date", type: "date", def: it?.date || today() }
  ], {}, { okLabel: "Enregistrer" });
  if (!r) return;
  const x = Object.assign({ id: uid(), interventionId: it?.id || "", chantierId: it?.chantierId || "" }, r);
  db.dechets.push(x);
  if (+r.cout && x.chantierId) db.depenses.push({ id: uid(), date: r.date, chantierId: x.chantierId, libelle: `Dépôt de déchets verts ${num(r.volume, 1)} m³ (${r.destination})`, montant: +r.cout, dechetId: x.id });
  toast("Déchets enregistrés"); rerender();
}
// Garanties de reprise : créées automatiquement quand une intervention de plantation est terminée
const estPlantation = l => db.catalogue.find(c => c.libelle === l.libelle)?.categorie === "Plantation" || /plantation|vivaces|arbre tige/i.test(l.libelle);
function creerGaranties(it) {
  if (!it?.chantierId || it.statut !== "fait") return 0;
  const lines = db.devis.filter(d => d.chantierId === it.chantierId && d.statut === "accepte").flatMap(d => d.lignes.filter(l => l.type !== "titre" && !l.option && estPlantation(l)));
  const sel = it.lignes?.length ? lines.filter(l => it.lignes.includes(l.id)) : lines;
  let n = 0;
  for (const l of sel) {
    if (db.garanties.some(g => g.ligneId === l.id)) continue;
    db.garanties.push({ id: uid(), chantierId: it.chantierId, ligneId: l.id, libelle: l.libelle, qte: +l.qte, unite: l.unite, date: it.date, fin: addMonths(it.date, 12), remplacements: [] });
    n++;
  }
  return n;
}
const garantiesAlerte = () => db.garanties.filter(g => g.fin >= today() && g.fin <= addDays(today(), 45) && !g.verifiee);
let regTab = "phyto";
function viewRegistres(root) {
  const tabs = [["phyto", "Traitements phyto"], ["dechets", "Déchets verts"], ["garanties", "Garanties de reprise"]];
  const ch = id => esc(byId("chantiers", id)?.nom || "—");
  let body = "";
  if (regTab === "phyto") {
    const l = db.traitements.slice().sort((a, b) => b.date.localeCompare(a.date));
    body = `<p class="mut">Registre obligatoire des traitements phytosanitaires réalisés par l'entreprise (à conserver 5 ans). Chaque applicateur doit détenir un Certiphyto valide (renseigné dans Équipes).</p>
    <section class="card flush">${l.length ? `<table class="t"><thead><tr><th>Date</th><th>Chantier</th><th>Produit</th><th class="hide-s">AMM</th><th class="r">Dose</th><th class="r hide-s">Surface</th><th class="hide-s">Cible</th><th>Applicateur</th></tr></thead><tbody>${l.map(t => `<tr><td>${fdate(t.date)}</td><td>${ch(t.chantierId)}</td><td><b>${esc(t.produit)}</b></td><td class="hide-s">${esc(t.amm)}</td><td class="r">${num(t.dose)} ${esc(t.unite)}</td><td class="r hide-s">${num(t.surface, 0)} m²</td><td class="hide-s">${esc(t.cible)}</td><td>${esc(byId("employes", t.employeId)?.nom || "—")}<small>${t.certiphyto ? "Certiphyto " + esc(t.certiphyto) : `<span class="neg">sans Certiphyto</span>`}</small></td></tr>`).join("")}</tbody></table>` : `<p class="pad mut">Aucun traitement enregistré. Ils se saisissent depuis l'intervention (bureau ou mode terrain).</p>`}</section>`;
  } else if (regTab === "dechets") {
    const l = db.dechets.slice().sort((a, b) => b.date.localeCompare(a.date)), vol = l.filter(x => x.date.startsWith(today().slice(0, 4))).reduce((s, x) => s + +x.volume, 0), cout = l.filter(x => x.date.startsWith(today().slice(0, 4))).reduce((s, x) => s + (+x.cout || 0), 0);
    body = `<p class="mut">Traçabilité des déchets verts : volume, nature et destination. Cette année : <b>${num(vol, 1)} m³</b> pour <b>${eur(cout)}</b> de dépôt.</p>
    <section class="card flush">${l.length ? `<table class="t"><thead><tr><th>Date</th><th>Chantier</th><th class="r">Volume</th><th>Nature</th><th>Destination</th><th class="r">Coût</th></tr></thead><tbody>${l.map(x => `<tr><td>${fdate(x.date)}</td><td>${ch(x.chantierId)}</td><td class="r">${num(x.volume, 1)} m³</td><td>${esc(x.nature)}</td><td>${esc(x.destination)}</td><td class="r">${x.cout ? eur(x.cout) : "—"}</td></tr>`).join("")}</tbody></table>` : `<p class="pad mut">Aucun déchet enregistré.</p>`}</section>`;
  } else {
    const l = db.garanties.slice().sort((a, b) => a.fin.localeCompare(b.fin));
    body = `<p class="mut">Les végétaux plantés sont garantis un an. Sève crée la garantie quand l'intervention de plantation est terminée, et vous prévient 45 jours avant la fin pour passer vérifier la reprise.</p>
    <section class="card flush">${l.length ? `<table class="t"><thead><tr><th>Chantier</th><th>Végétaux</th><th>Planté le</th><th>Fin de garantie</th><th class="r">Remplacés</th><th></th></tr></thead><tbody>${l.map(g => { const rep = g.remplacements.reduce((s, r) => s + +r.qte, 0), alerte = g.fin >= today() && g.fin <= addDays(today(), 45) && !g.verifiee; return `<tr class="${g.fin < today() ? "mutrow" : ""}"><td>${ch(g.chantierId)}</td><td>${esc(g.libelle)}<small>${num(g.qte)} ${esc(g.unite)}</small></td><td>${fdate(g.date)}</td><td>${alerte ? `<b class="neg">${fdate(g.fin)}</b>` : fdate(g.fin)}${g.verifiee ? `<small>reprise vérifiée</small>` : ""}</td><td class="r">${rep ? `${num(rep)} ${esc(g.unite)}` : "—"}</td><td class="r">${g.fin >= today() ? `<button class="btn sm" data-act="remp" data-id="${g.id}">Remplacement</button> ${g.verifiee ? "" : `<button class="btn sm" data-act="verif" data-id="${g.id}">Reprise OK</button>`}` : ""}</td></tr>`; }).join("")}</tbody></table>` : `<p class="pad mut">Aucune plantation sous garantie pour l'instant.</p>`}</section>`;
  }
  root.innerHTML = head("Registres", "Traitements, déchets et garanties : les obligations du métier, tenues sans y penser", btn("csv", "Exporter", "down") + btn("print", "Imprimer", "print")) +
    `<div class="toolbar">${chips(tabs, regTab)}</div>${body}`;
  on(root, {
    chip: k => { regTab = k; render(); },
    remp: async id => {
      const g = db.garanties.find(x => x.id === id);
      const r = await formModal("Remplacement sous garantie", [{ k: "qte", label: `Quantité remplacée (${g.unite})`, type: "number", req: true }, { k: "date", label: "Date", type: "date", def: today() }, { k: "note", label: "Cause constatée", ph: "Sécheresse, gel, défaut d'arrosage…" }, { k: "planifier", label: "Planifier une intervention de remplacement", type: "checkbox", def: true }]);
      if (!r) return;
      g.remplacements.push({ qte: +r.qte, date: r.date, note: r.note });
      if (r.planifier) db.interventions.push({ id: uid(), date: r.date, equipeId: "", chantierId: g.chantierId, libelle: `Remplacement sous garantie : ${g.libelle.split(" (")[0]}`, duree: 2, statut: "prevu", notes: r.note || "", photos: [], pointages: [] });
      toast("Remplacement enregistré"); rerender();
    },
    verif: id => { db.garanties.find(x => x.id === id).verifiee = today(); rerender(); },
    csv: () => {
      if (regTab === "phyto") downloadCSV(`registre-phyto-${today()}.csv`, [["Date", "Chantier", "Adresse", "Produit", "N° AMM", "Dose", "Unité", "Surface (m²)", "Cible", "Applicateur", "Certiphyto", "Conditions"], ...db.traitements.map(t => [t.date, byId("chantiers", t.chantierId)?.nom || "", fullAddr(byId("chantiers", t.chantierId)), t.produit, t.amm, t.dose, t.unite, t.surface, t.cible, byId("employes", t.employeId)?.nom || "", t.certiphyto, t.meteo])]);
      else if (regTab === "dechets") downloadCSV(`registre-dechets-verts-${today()}.csv`, [["Date", "Chantier", "Volume (m³)", "Nature", "Destination", "Coût HT"], ...db.dechets.map(x => [x.date, byId("chantiers", x.chantierId)?.nom || "", x.volume, x.nature, x.destination, x.cout || 0])]);
      else downloadCSV(`garanties-reprise-${today()}.csv`, [["Chantier", "Végétaux", "Quantité", "Unité", "Planté le", "Fin de garantie", "Remplacés", "Reprise vérifiée"], ...db.garanties.map(g => [byId("chantiers", g.chantierId)?.nom || "", g.libelle, g.qte, g.unite, g.date, g.fin, g.remplacements.reduce((s, r) => s + +r.qte, 0), g.verifiee || ""])]);
    },
    print: () => { const t = $(".card.flush", root)?.outerHTML || ""; printHTML(`<article class="pdoc"><header class="phd">${companyBlock()}</header><h1>${tabs.find(x => x[0] === regTab)[1]} – registre au ${fdate(today())}</h1>${t}${legalFooter()}</article>`, "Registre " + regTab); }
  });
}

/* ======================= Avance immédiate du crédit d'impôt ======================= */
// L'URSSAF paie l'entreprise et ne prélève au client que la moitié (sa part après crédit d'impôt).
const avanceImmediate = f => db.settings.avanceImmediate && clientOf(f)?.avanceImmediate && clientOf(f)?.type === "particulier" && f.lignes.some(l => l.sap && !l.option);
function partsAvance(doc) {
  const t = totals(doc), eligible = t.sapTTC || 0;
  return { eligible, credit: round2(eligible / 2), resteClient: round2(t.ttc - eligible / 2) };
}
const URSSAF_ETATS = [["a_transmettre", "À transmettre à l'URSSAF"], ["transmise", "Demande transmise, en attente du client"], ["validee", "Validée par le client"], ["payee", "Payée par l'URSSAF"], ["refusee", "Refusée ou contestée"]];
function avanceBlock(f) {
  if (!avanceImmediate(f) || f.statut === "brouillon") return "";
  const p = partsAvance(f), u = f.urssaf || { statut: "a_transmettre" };
  return `<section class="card"><div class="ch"><h2>Avance immédiate du crédit d'impôt</h2>${badge(u.statut === "payee" ? "payee" : "envoye").replace(/>[^<]*</, `>${esc(URSSAF_ETATS.find(x => x[0] === u.statut)[1])}<`)}</div>
    <div class="rent"><div><span>Montant éligible TTC</span><b>${eur(p.eligible)}</b></div><div><span>Avancé par l'URSSAF (50 %)</span><b>${eur(p.credit)}</b></div><div><span>Reste à charge du client</span><b>${eur(p.resteClient)}</b></div></div>
    <p class="mut sm">Transmettez la demande de paiement depuis votre espace URSSAF de prestataire habilité (service « avance immédiate »), puis suivez son état ici. Le client la valide dans son espace ; l'URSSAF vous verse la totalité et ne prélève au client que sa part.</p>
    <div class="acts">${URSSAF_ETATS.map(([k, l]) => `<button class="btn sm ${u.statut === k ? "primary" : ""}" data-act="urssaf" data-id="${k}">${esc(l.split(",")[0])}</button>`).join("")}</div></section>`;
}
function setUrssaf(f, k) {
  f.urssaf = { statut: k, date: today() };
  if (k === "payee" && resteDu(f) > 0) f.paiements.push({ id: uid(), date: today(), montant: resteDu(f), mode: "URSSAF (avance immédiate)" });
  rerender();
}

/* ======================= Paiement en ligne et QR codes ======================= */
let qrReady = null;
function loadQR() {
  if (window.qrcode?.stringToBytesFuncs?.["UTF-8"]) return Promise.resolve();
  const add = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); });
  return qrReady || (qrReady = add("vendor/qrcode/qrcode.js").then(() => add("vendor/qrcode/qrcode_UTF8.js")));
}
function qrSVG(text, cell = 4) { const q = qrcode(0, "M"); q.addData(text, "Byte"); q.make(); return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true }); }
// QR code de virement SEPA (norme EPC), lu par de nombreuses applis bancaires
function epcText(montant, ref) {
  const s = db.settings;
  return ["BCD", "002", "1", "SCT", (s.bic || "").replace(/\s/g, ""), (s.societe || "").slice(0, 70), (s.iban || "").replace(/\s/g, ""), "EUR" + (+montant).toFixed(2), "", "", (ref || "").slice(0, 140)].join("\n");
}
const lienPaiement = (montant, ref) => (db.settings.lienPaiement || "").replace(/\{montant\}/g, (+montant).toFixed(2)).replace(/\{ref\}/g, encodeURIComponent(ref || ""));
async function encaisser(doc, montant, ref, titre = "Encaisser") {
  const s = db.settings, c = clientOf(doc);
  if (!s.lienPaiement && !s.iban) { toast("Renseignez un lien de paiement ou votre IBAN dans Réglages."); return go("reglages"); }
  await loadQR().catch(() => {});
  const link = s.lienPaiement ? lienPaiement(montant, ref) : "", ok = !!window.qrcode;
  const msg = `Bonjour, voici le lien pour régler ${eur(montant)} (${ref}) : ${link || "virement IBAN " + s.iban}. Merci ! ${s.societe}`;
  await modal(titre + " " + eur(montant), `<div class="paygrid">
    ${link ? `<div><h3>Carte bancaire</h3>${ok ? `<div class="qr">${qrSVG(link)}</div>` : ""}<p class="sm">Le client scanne ce code avec son téléphone pour payer en ligne.</p><div class="acts">${c?.tel ? `<a class="btn sm" href="sms:${esc(c.tel.replace(/\s/g, ""))}?body=${encodeURIComponent(msg)}">${ICON.mail}<span>Par SMS</span></a>` : ""}<button class="btn sm" data-copy="${esc(link)}">${ICON.copy}<span>Copier le lien</span></button></div></div>` : ""}
    ${s.iban ? `<div><h3>Virement</h3>${ok ? `<div class="qr">${qrSVG(epcText(montant, ref))}</div>` : ""}<p class="sm">QR code de virement (norme européenne) : l'appli bancaire du client préremplit IBAN, montant et référence.</p><p class="sm mut">${esc(s.iban)}${s.bic ? " · " + esc(s.bic) : ""}<br>Référence : ${esc(ref)}</p></div>` : ""}
  </div>`, { wide: true, actions: [{ label: "Fermer", cls: "primary", value: () => true }] });
}
document.addEventListener("click", e => { const b = e.target.closest("[data-copy]"); if (b) { navigator.clipboard?.writeText(b.dataset.copy).then(() => toast("Lien copié")); } });

/* ======================= Export FEC ======================= */
// Fichier des écritures comptables (article A47 A-1 du LPF) : journal des ventes et des encaissements.
function exportFEC(year) {
  const s = db.settings, y = String(year), dt = d => (d || "").replace(/-/g, ""), mt = n => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");
  const H = ["JournalCode", "JournalLib", "EcritureNum", "EcritureDate", "CompteNum", "CompteLib", "CompAuxNum", "CompAuxLib", "PieceRef", "PieceDate", "EcritureLib", "Debit", "Credit", "EcritureLet", "DateLet", "ValidDate", "Montantdevise", "Idevise"];
  const rows = [H], aux = c => ["C" + String(db.clients.indexOf(c) + 1).padStart(5, "0"), clientName(c)];
  const clean = t => String(t ?? "").replace(/[|\t\r\n]+/g, " ").trim();
  let nVT = 0, nBQ = 0;
  const fs = db.factures.filter(f => f.statut !== "brouillon" && f.numero && f.date.startsWith(y)).sort((a, b) => a.date.localeCompare(b.date) || a.numero.localeCompare(b.numero));
  for (const f of fs) {
    const t = totals(f), c = clientOf(f), [an, al] = aux(c), sg = f.type === "avoir" ? -1 : 1, num_ = "VT" + String(++nVT).padStart(6, "0"), lib = clean(`${f.type === "avoir" ? "Avoir" : "Facture"} ${f.numero} ${al}`);
    const L = (cpt, cl, d, cr, a = ["", ""]) => rows.push(["VT", "Ventes", num_, dt(f.date), cpt, cl, a[0], clean(a[1]), f.numero, dt(f.date), lib, mt(d), mt(cr), "", "", dt(f.date), "", ""]);
    const ttc = Math.abs(t.ttc);
    sg > 0 ? L("411000", "Clients", ttc, 0, [an, al]) : L("411000", "Clients", 0, ttc, [an, al]);
    const ht = Math.abs(t.htNet);
    sg > 0 ? L("706000", "Prestations de services", 0, ht) : L("706000", "Prestations de services", ht, 0);
    for (const x of t.tvaLines) { const m = Math.abs(x.montant); if (!m) continue; const cpt = "44571" + String(Math.round(x.taux * 10)).padStart(3, "0").slice(-3); sg > 0 ? L(cpt, `TVA collectée ${num(x.taux, 1)} %`, 0, m) : L(cpt, `TVA collectée ${num(x.taux, 1)} %`, m, 0); }
  }
  for (const f of db.factures) for (const p of f.paiements || []) {
    if (!(p.date || "").startsWith(y) || !f.numero) continue;
    const c = clientOf(f), [an, al] = aux(c), num_ = "BQ" + String(++nBQ).padStart(6, "0"), lib = clean(`Règlement ${f.numero} ${al} (${p.mode || ""})`);
    rows.push(["BQ", "Banque", num_, dt(p.date), "512000", "Banque", "", "", f.numero, dt(p.date), lib, mt(p.montant), mt(0), "", "", dt(p.date), "", ""]);
    rows.push(["BQ", "Banque", num_, dt(p.date), "411000", "Clients", an, clean(al), f.numero, dt(p.date), lib, mt(0), mt(p.montant), "", "", dt(p.date), "", ""]);
  }
  // Encodage ISO-8859-15, séparateur barre verticale
  const txt = rows.map(r => r.join("|")).join("\r\n");
  const map = { "€": 0xA4, "Š": 0xA6, "š": 0xA8, "Ž": 0xB4, "ž": 0xB8, "Œ": 0xBC, "œ": 0xBD, "Ÿ": 0xBE, "’": 0x27, "–": 0x2D, "—": 0x2D, " ": 0x20, " ": 0x20 };
  const bytes = new Uint8Array([...txt].map(ch => map[ch] ?? (ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 0x3F)));
  const siren = (s.siret || "").replace(/\D/g, "").slice(0, 9) || "000000000";
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes], { type: "text/plain" })); a.download = `${siren}FEC${y}1231.txt`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return { ventes: nVT, reglements: nBQ };
}

/* ======================= Dictée du devis ======================= */
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, cents: 100, mille: 1000 };
const norm2 = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ");
function motsEnChiffres(s) {
  // « cinquante », « deux cents », « trois mille » → chiffres (les téléphones écrivent en général déjà les chiffres)
  return s.replace(/\b((?:(?:un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cents?|mille|et)[ -]?)+)\b/g, m => {
    let tot = 0, cur = 0;
    for (const w of m.trim().split(/[ -]+/)) { if (w === "et") continue; const v = NOMBRES[w]; if (v == null) continue; if (v === 100) cur = (cur || 1) * 100; else if (v === 1000) { tot += (cur || 1) * 1000; cur = 0; } else cur += v; }
    const n = tot + cur; return n ? ` ${n} ` : m;
  });
}
const SYNONYMES = [
  [/tondre|tonte|pelouse a tondre/, "Tonte de pelouse avec ramassage"], [/scarif/, "Scarification"], [/desherb/, "Désherbage manuel"], [/feuille/, "Ramassage des feuilles"], [/debroussaill/, "Débroussaillage"],
  [/(taill|tailler).*haie|haie.*(taill|tailler)/, "Taille de haie"], [/(taill|tailler).*arbuste|arbuste.*taill/, "Taille d'arbustes"], [/fruitier/, "Taille de fruitiers"],
  [/elag/, "Élagage"], [/abatt/, "Abattage"], [/souche|rognage/, "Rognage de souche"], [/dechet|evacu|decheterie|dechetterie/, "Évacuation des déchets"], [/broy/, "Broyage"],
  [/rouleau|placage/, "Pose de gazon en rouleaux"], [/(semis|semer|engazon|gazon)/, "Engazonnement par semis"], [/terre vegetale|apport de terre/, "Apport de terre végétale"], [/prepar|decompact/, "Préparation du sol"],
  [/toile/, "Pose de toile"], [/paillage|ecorce/, "Paillage écorces"], [/bordure.*(acier|metal|corten)/, "Bordure acier"], [/bordure.*(bois|planche|rondin|volige|chene|pin\b)/, "Bordure bois"], [/bordure.*(pierre|pave)/, "Bordure en pierre"], [/bordure/, "Bordure béton"],
  [/(plant|planter).*haie|haie.*(plant|planter)/, "Plantation de haie"], [/arbre/, "Plantation d'arbre"], [/vivace/, "Vivaces en godet"], [/arbuste/, "Plantation d'arbuste"],
  [/terrasse.*bois|bois.*terrasse/, "Terrasse bois"], [/dalle|terrasse/, "Terrasse en dalles"], [/pave/, "Allée en pavés"], [/gravillon|gravier|allee/, "Allée gravillonnée"], [/muret|pierre seche/, "Muret en pierre sèche"],
  [/programmateur/, "Programmateur arrosage"], [/hivernage|mise en route/, "Mise en route / hivernage"], [/arrosage/, "Arrosage automatique"], [/portillon/, "Portillon"], [/cloture|grillage/, "Clôture panneaux rigides"],
  [/deplacement|installation de chantier/, "Déplacement et installation"], [/mini.?pelle/, "Location mini-pelle"]
];
function analyserDictee(texte) {
  const t = motsEnChiffres(norm2(texte)).replace(/(\d)\s*,\s*(\d)/g, "$1.$2");
  const morceaux = t.split(/\.(?!\d)|[;\n]|,(?!\d)|\bpuis\b|\bensuite\b|\bet aussi\b|\bplus\b(?= \d)|\bet\b/).map(x => x.trim()).filter(x => x.length > 2);
  // « 2 m de haut » se rattache au morceau précédent
  for (let i = morceaux.length - 1; i > 0; i--) if (/haut/.test(morceaux[i]) && !SYNONYMES.some(([re]) => re.test(morceaux[i]))) { morceaux[i - 1] += " " + morceaux[i]; morceaux.splice(i, 1); }
  const out = [];
  for (const m of morceaux) {
    const syn = SYNONYMES.find(([re]) => re.test(m));
    if (!syn) { out.push({ texte: m, cat: null, qte: 1 }); continue; }
    let lib = syn[1];
    const haut = m.match(/(\d+(?:\.\d+)?)\s*(?:m|metres?)\s*(?:de )?(?:haut|hauteur)/);
    if (lib === "Taille de haie") lib = haut && +haut[1] > 2 ? "Taille de haie (2 faces + dessus), hauteur 2" : "Taille de haie (2 faces + dessus), hauteur <";
    let cat = findCat(lib);
    if (!cat) { const b = BIBLIO.find(x => x.libelle.toLowerCase().startsWith(lib.toLowerCase())); if (b) { cat = Object.assign(ouvrageBiblio(b), { id: uid() }); db.catalogue.push(cat); } }
    const nums = [...m.matchAll(/(\d+(?:\.\d+)?)\s*(m2|m²|metres? carres?|m3|m³|metres? cubes?|ml|metres? lineaires?|metres?|m\b|h\b|heures?|jours?|u\b|unites?|pieds?|plants?|arbres?|arbustes?)?/g)].filter(x => !(haut && x.index === haut.index));
    const q = nums.find(x => x[2]) || nums[0];
    out.push({ texte: m, cat, qte: q ? +q[1] : 1 });
  }
  return out;
}
async function dicterDevis(doc) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, on = false;
  const p = modal("Dicter le devis", `<p class="mut">${SR ? "Touchez le micro et décrivez les travaux, par exemple : « taille de haie 45 mètres, 2 m de haut, évacuation 3 m³, tonte 400 m² ». Vous pouvez aussi écrire ou corriger le texte." : "La dictée vocale n'est pas disponible sur ce navigateur : utilisez le micro du clavier de votre téléphone pour dicter dans la zone ci-dessous."}</p>
    ${SR ? `<button type="button" class="btn big primary mic" id="dmic">${ICON.play}<span>Parler</span></button>` : ""}
    <textarea id="dtxt" rows="4" placeholder="Taille de haie 45 m, évacuation 3 m³, tonte 400 m²…"></textarea>
    <button type="button" class="btn" id="dgo">${ICON.check}<span>Analyser</span></button>
    <div id="dres"></div>`, { wide: true, actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Ajouter au devis", cls: "primary", value: w => [...w.querySelectorAll("#dres tr[data-i]")].filter(tr => tr.querySelector("input[type=checkbox]").checked).map(tr => ({ cat: tr.querySelector("select").value, qte: +tr.querySelector("input[type=number]").value || 0 })) }] });
  const w = modal.current, ta = w.querySelector("#dtxt");
  const analyse = () => {
    const res = analyserDictee(ta.value);
    w.querySelector("#dres").innerHTML = res.length ? `<table class="t"><tbody>${res.map((r, i) => `<tr data-i="${i}"><td><input type="checkbox" ${r.cat ? "checked" : ""} aria-label="Garder"></td><td><select aria-label="Ouvrage"><option value="">— Choisir —</option>${db.catalogue.map(c => `<option value="${c.id}" ${r.cat?.id === c.id ? "selected" : ""}>${esc(c.libelle)}</option>`).join("")}</select><small class="mut">« ${esc(r.texte)} »</small></td><td class="r"><input type="number" step="any" inputmode="decimal" value="${r.qte}" style="width:80px"> <small>${esc(r.cat?.unite || "")}</small></td></tr>`).join("")}</tbody></table>` : `<p class="mut">Rien de reconnu.</p>`;
  };
  w.querySelector("#dgo").addEventListener("click", analyse);
  if (SR) {
    const mic = w.querySelector("#dmic");
    mic.addEventListener("click", () => {
      if (on) { rec.stop(); return; }
      rec = new SR(); rec.lang = "fr-FR"; rec.continuous = true; rec.interimResults = true;
      const base = ta.value ? ta.value.trim() + ", " : "";
      rec.onresult = e => { let s = ""; for (const r of e.results) s += r[0].transcript; ta.value = base + s; };
      rec.onend = () => { on = false; mic.classList.remove("rec"); mic.querySelector("span").textContent = "Parler"; analyse(); };
      rec.onerror = e => { if (e.error === "not-allowed") toast("Autorisez le micro pour dicter."); };
      rec.start(); on = true; mic.classList.add("rec"); mic.querySelector("span").textContent = "J'écoute… touchez pour arrêter";
    });
  }
  const r = await p;
  if (rec && on) rec.stop();
  if (!r?.length) return;
  let n = 0;
  for (const x of r) { const c = byId("catalogue", x.cat); if (c && x.qte) { doc.lignes.push(lineFromCat(c, x.qte)); n++; } }
  if (n) ajouterFrais(doc);
  toast(`${n} ligne(s) ajoutée(s)`); rerender();
}

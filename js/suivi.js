// Sève — suivi commercial : pastilles de couleur des devis, taux de transformation, entretien / aménagement.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

/* ---------- Pastilles ---------- */
// statut : l'état du devis dans le reste de Sève. ex : retiré des taux (doublon, autre version).
const PASTILLES = [
  { k: "Envoyé", c: "#8cc8f0", statut: "envoye" },
  { k: "1re relance", c: "#8a7cf0", statut: "envoye" },
  { k: "2e relance", c: "#23b5b0", statut: "envoye" },
  { k: "Va signer", c: "#f08cc0", statut: "envoye" },
  { k: "Transformé", c: "#1d6fd8", statut: "accepte", signe: true },
  { k: "Refusé", c: "#dc3b3b", statut: "refuse" },
  { k: "Doublon", c: "#8b5a2b", statut: "classe", ex: true },
  { k: "Autre version signée", c: "#4caf50", statut: "classe", ex: true }
];
const PAST = Object.fromEntries(PASTILLES.map(p => [p.k, p]));
// Pastille d'un devis : celle choisie, sinon déduite de son état.
function pastilleOf(d) {
  if (d.pastille && PAST[d.pastille] && PAST[d.pastille].statut === (d.statut === "brouillon" ? "envoye" : d.statut)) return d.pastille;
  return { accepte: "Transformé", refuse: "Refusé", classe: "Doublon" }[d.statut] || (d.statut === "brouillon" ? "" : "Envoyé");
}
function setPastille(d, k) {
  const p = PAST[k]; if (!p) return;
  d.pastille = k; d.statut = p.statut;
  if (/relance/.test(k)) { d.relances = d.relances || []; if (!d.relances.includes(today())) d.relances.push(today()); }
}
const pastilleDot = k => k ? `<span class="dot" style="background:${PAST[k]?.c || "#999"}"></span>` : "";
function pastilleSelect(d, attrs = "") {
  const k = pastilleOf(d);
  return `<select class="pastsel" ${attrs} aria-label="Pastille" style="--pc:${PAST[k]?.c || "var(--line)"}">${d.statut === "brouillon" ? `<option value="" selected>Brouillon</option>` : ""}${PASTILLES.map(p => `<option ${p.k === k ? "selected" : ""}>${esc(p.k)}</option>`).join("")}</select>`;
}

/* ---------- Secteur : entretien ou aménagement ---------- */
const SECTEURS = ["Entretien", "Aménagement"];
function devinerSecteur(texte) {
  const n = String(texte || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!n.trim()) return "";
  if (/entretien|service a la personne|elagage|taille|abattage|nettoyage|coupe du bois|diagnost|programmateur|filtre|tonte|debroussaill|desherb|ramassage|scarif/.test(n)) return "Entretien";
  return "Aménagement";
}
const secteurOf = d => d.secteur || (d.contratId ? "Entretien" : devinerSecteur(d.objet || (d.lignes || []).map(l => l.libelle).join(" ")));

/* ---------- Calculs (mêmes règles que ton appli « Mes devis ») ---------- */
const montantSuivi = d => totals(d).ttc;
function calcSuivi(list) {
  list = list.filter(d => d.statut !== "brouillon");
  const kept = list.filter(d => !PAST[pastilleOf(d)]?.ex), sig = kept.filter(d => d.statut === "accepte");
  const sum = a => a.reduce((s, d) => s + montantSuivi(d), 0), vs = kept.filter(d => pastilleOf(d) === "Va signer");
  const r = { n: kept.length, ns: sig.length, mt: sum(kept), ms: sum(sig), tot: sum(list), ex: list.length - kept.length, vs: vs.length, vsm: sum(vs) };
  r.tN = r.n ? r.ns / r.n : null; r.tM = r.mt ? r.ms / r.mt : null; r.tP = r.tot ? r.ms / r.tot : null;
  r.panier = r.ns ? r.ms / r.ns : null;
  return r;
}
const pct = x => x == null || !isFinite(x) ? "—" : num(x * 100, 1) + " %";
const MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const moisLabel = m => { const [y, mm] = m.split("-"); return MOIS_FR[+mm - 1] + " " + y; };
const moisCourt = m => { const [y, mm] = m.split("-"); return ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."][+mm - 1] + " " + y.slice(2); };

/* ---------- Écran Suivi commercial ---------- */
let suiviMois = null;
function viewSuivi(root) {
  db.suivi = db.suivi || {};
  const all = db.devis.filter(d => d.statut !== "brouillon");
  const ms = [...new Set(all.map(d => (d.date || "").slice(0, 7)).filter(Boolean))].sort().reverse();
  if (!suiviMois || (suiviMois !== "all" && !ms.includes(suiviMois))) suiviMois = ms[0] || "all";
  const list = suiviMois === "all" ? all : all.filter(d => d.date.startsWith(suiviMois));
  const r = calcSuivi(list), obj = (+db.settings.objEntretien || 50) / 100;
  const per = suiviMois === "all" ? "Au total" : "En " + moisLabel(suiviMois);
  const parSect = SECTEURS.map(s => [s, calcSuivi(list.filter(d => secteurOf(d) === s))]);
  const E = parSect[0][1], nc = list.filter(d => !secteurOf(d) && !PAST[pastilleOf(d)]?.ex).length;
  const counts = PASTILLES.map(p => ({ p, n: list.filter(d => pastilleOf(d) === p.k).length })), max = Math.max(1, ...counts.map(c => c.n));
  const mo = db.suivi[suiviMois] || {};
  root.innerHTML = head("Suivi commercial", "Doublons et autres versions retirés des taux", `<label class="stsel"><span class="sr">Mois</span><select id="smois">${ms.map(m => `<option value="${m}" ${m === suiviMois ? "selected" : ""}>${moisLabel(m)}</option>`).join("")}<option value="all" ${suiviMois === "all" ? "selected" : ""}>Tout</option></select></label>`) + (all.length ? `
  <section class="shero">
    <div><span>Taux en nombre de devis</span><b>${pct(r.tN)}</b><small>${r.ns} signé${r.ns > 1 ? "s" : ""} sur ${r.n}</small></div>
    <div><span>Taux en montant</span><b>${pct(r.tM)}</b><small>${eur(r.ms)} sur ${eur(r.mt)}</small></div>
    <p>${per}, tu as signé ${r.ns} devis sur ${r.n}${r.ex ? ` (${r.ex} doublon${r.ex > 1 ? "s" : ""} ou autre${r.ex > 1 ? "s" : ""} version${r.ex > 1 ? "s" : ""} retiré${r.ex > 1 ? "s" : ""})` : ""}.</p>
  </section>
  <div class="kpis">
    ${kpi("CA signé", eur(r.ms), "TTC")}${kpi("Montant chiffré", eur(r.mt), "TTC, hors doublons")}
    ${kpi("Taux brut en CA", pct(r.tP), "tous les devis comptés")}${kpi("Va signer", String(r.vs), eur(r.vsm), "#/devis")}
  </div>
  ${suiviMois !== "all" ? `<section class="card"><div class="grid2">
    <div class="fld"><label for="s_rdv">Rendez-vous du mois</label><input id="s_rdv" data-m="rdv" type="number" inputmode="numeric" min="0" value="${esc(mo.rdv ?? "")}"></div>
    <div class="fld"><label for="s_prime">Prime versée (€)</label><input id="s_prime" data-m="prime" type="number" inputmode="decimal" min="0" step="any" value="${esc(mo.prime ?? "")}"></div>
    <div class="fld full"><label for="s_note">Note du mois</label><input id="s_note" data-m="note" value="${esc(mo.note ?? "")}" placeholder="Évaluation faite ? grille remplie ?"></div>
    ${mo.rdv ? `<p class="mut sm full">${num(r.n / mo.rdv, 1)} devis par rendez-vous · ${pct(r.ns / mo.rdv)} des rendez-vous signés</p>` : ""}</div></section>` : ""}
  <section class="card"><div class="ch"><h2>Entretien et aménagement</h2></div>
    <p class="mut sm">Devis d'entretien signés, objectif ${pct(obj)}</p>
    <div class="sobj"><b>${pct(E.tN)}</b><span class="mut">${E.ns} sur ${E.n} en nombre${E.n ? (E.tN >= obj ? " · objectif atteint ✓" : " · objectif pas encore atteint") : ""}</span></div>
    <div class="sgoal" aria-hidden="true"><i style="width:${Math.min(100, (E.tN || 0) * 100)}%"></i><em style="left:${obj * 100}%"></em></div>
    <div class="scroll"><table class="t"><thead><tr><th>Secteur</th><th class="r hide-s">Devis</th><th class="r hide-s">Signés</th><th class="r">Nb</th><th class="r">€</th><th class="r">CA signé</th><th class="r hide-s">Panier moyen</th><th class="r hide-s">Part du CA</th></tr></thead>
    <tbody>${parSect.map(([s, x]) => `<tr><td><b>${s}</b><small class="show-s">${x.ns} signés / ${x.n}</small></td><td class="r hide-s">${x.n}</td><td class="r hide-s">${x.ns}</td><td class="r"><b>${pct(x.tN)}</b></td><td class="r"><b>${pct(x.tM)}</b></td><td class="r">${eur(x.ms)}</td><td class="r hide-s">${x.panier ? eur(x.panier) : "—"}</td><td class="r hide-s">${pct(r.ms ? x.ms / r.ms : null)}</td></tr>`).join("")}</tbody></table></div>
    ${nc ? `<p class="mut sm">${nc} devis ${nc > 1 ? "ne sont pas classés : ils ne comptent" : "n'est pas classé : il ne compte"} dans aucun secteur. Choisis le secteur dans la fiche du devis.</p>` : ""}
  </section>
  <section class="card"><div class="ch"><h2>Pastilles</h2></div><div class="sbars">${counts.map(({ p, n }) => `<button class="sbar" data-act="voir" data-id="${esc(p.k)}"><span>${pastilleDot(p.k)}${esc(p.k)}</span><i><em style="width:${n / max * 100}%;background:${p.c}"></em></i><b>${n}</b></button>`).join("")}</div></section>
  <section class="card flush"><div class="ch pad"><h2>Mois par mois</h2></div><div class="scroll"><table class="t"><thead><tr><th>Mois</th><th class="r hide-s">Devis</th><th class="r hide-s">Signés</th><th class="r">Nb</th><th class="r">€</th><th class="r hide-s">Brut CA</th><th class="r hide-s">Entretien</th><th class="r">CA signé</th><th class="r hide-s">RDV</th><th class="r hide-s">Prime</th></tr></thead>
  <tbody>${ms.map(m => { const L = all.filter(d => d.date.startsWith(m)), x = calcSuivi(L), o = db.suivi[m] || {}; return `<tr><td>${moisCourt(m)}<small class="show-s">${x.ns} / ${x.n}</small></td><td class="r hide-s">${x.n}</td><td class="r hide-s">${x.ns}</td><td class="r"><b>${pct(x.tN)}</b></td><td class="r"><b>${pct(x.tM)}</b></td><td class="r hide-s">${pct(x.tP)}</td><td class="r hide-s">${pct(calcSuivi(L.filter(d => secteurOf(d) === "Entretien")).tN)}</td><td class="r">${eur(x.ms)}</td><td class="r hide-s">${o.rdv ?? ""}</td><td class="r hide-s">${o.prime ? eur(o.prime) : ""}</td></tr>`; }).join("")}</tbody></table></div></section>
  <details class="card"><summary>Comment les taux sont calculés</summary>
    <p class="mut sm">Les devis à pastille <b>Doublon</b> ou <b>Autre version signée</b> sont retirés. Les brouillons ne comptent pas.<br><b>Taux en nombre</b> = devis transformés ÷ devis réalisés. <b>Taux en montant</b> = montant transformé ÷ montant des devis réalisés. <b>Taux brut en CA</b> = montant transformé ÷ montant de tous les devis, doublons compris.<br>Le secteur est choisi dans la fiche du devis, ou déduit de son objet (entretien, taille, élagage, tonte… = Entretien ; le reste = Aménagement). Montants TTC, mois = date du devis.</p>
  </details>` : empty("Aucun devis envoyé pour l'instant.", btn("devis", "Voir les devis", "quote", "primary")));
  $("#smois", root)?.addEventListener("change", e => { suiviMois = e.target.value; setTimeout(render); });
  root.addEventListener("change", e => {
    const i = e.target.closest("[data-m]"); if (!i || suiviMois === "all") return;
    const o = db.suivi[suiviMois] = db.suivi[suiviMois] || {}, v = i.value.trim();
    o[i.dataset.m] = v === "" ? null : i.dataset.m === "note" ? v : +v; save(); setTimeout(render);
  });
  on(root, { voir: k => { dvPastille = k; dvFilter = "tous"; go("devis"); }, devis: () => go("devis") });
}

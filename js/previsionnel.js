// Sève — Prévisionnel : ce que les devis chiffrés devraient rapporter, et avec quelle marge.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

const margeEst = s => (s === "Aménagement" ? +(db.settings.margeEstAmenagement ?? 30) : +(db.settings.margeEstEntretien ?? 45)) / 100;
const devisDetaille = d => (d.lignes || []).some(l => +l.pa > 0 || +l.temps > 0);
// Marge d'un devis : calculée si le devis a ses prix d'achat et ses temps, sinon estimée par secteur.
function margeDe(d) {
  const ht = totals(d).htNet;
  if (devisDetaille(d)) { const m = margeDevis(d); return { ht, marge: m.marge, reelle: true }; }
  return { ht, marge: round2(ht * margeEst(secteurOf(d))), reelle: false };
}
// Taux de signature constaté sur les devis assez anciens pour avoir eu une réponse (plus de 45 jours).
function tauxHistorique(secteur) {
  const mur = db.devis.filter(d => d.date <= addDays(today(), -45));
  const s = calcSuivi(mur.filter(d => !secteur || secteurOf(d) === secteur));
  if (s.n >= 8 && s.tN != null) return s.tN;
  const a = calcSuivi(mur);
  return a.n >= 8 && a.tN != null ? a.tN : 0.3;
}
function chanceDe(d, base) {
  const p = pastilleOf(d), age = (parseISO(today()) - parseISO(d.date)) / 864e5;
  let c = { "Va signer": Math.max(0.75, base), "Envoyé": base, "1re relance": base * 0.8, "2e relance": base * 0.6 }[p];
  if (c == null) return 0;
  if (age > 120) c *= 0.3; else if (age > 60) c *= 0.7;
  return Math.min(0.95, c);
}

function calcPrev() {
  const t = today(), bases = { Entretien: tauxHistorique("Entretien"), "Aménagement": tauxHistorique("Aménagement"), "": tauxHistorique("") };
  const enCours = [], carnet = [];
  for (const d of db.devis) {
    if (PAST[pastilleOf(d)]?.ex || d.statut === "brouillon") continue;
    const s = secteurOf(d), m = margeDe(d);
    if (d.statut === "accepte") { if (d.date >= addDays(t, -90) && !(d.factureIds || []).length) carnet.push({ d, s, ...m }); continue; }
    if (d.statut !== "envoye") continue;
    const ch = chanceDe(d, bases[s] ?? bases[""]);
    enCours.push({ d, s, ...m, ch, prevu: m.ht * ch, margeP: m.marge * ch });
  }
  const sum = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0);
  return { bases, enCours, carnet, carnetHT: sum(carnet, "ht"), carnetM: sum(carnet, "marge"), chiffre: sum(enCours, "ht"), prevu: sum(enCours, "prevu"), margeP: sum(enCours, "margeP") };
}

let prevTop = 12;
const e0 = v => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Math.round(v || 0));
function viewPrevisionnel(root) {
  const P = calcPrev(), totHT = P.carnetHT + P.prevu, totM = P.carnetM + P.margeP;
  const tx = v => v == null || !isFinite(v) ? "—" : pct(v);
  // Par pastille et par secteur
  const grp = (key, keys) => keys.map(k => { const l = P.enCours.filter(x => key(x) === k); return { k, l, n: l.length, ht: l.reduce((a, x) => a + x.ht, 0), prevu: l.reduce((a, x) => a + x.prevu, 0), m: l.reduce((a, x) => a + x.margeP, 0) }; }).filter(g => g.n);
  const parPast = grp(x => pastilleOf(x.d), ["Va signer", "Envoyé", "1re relance", "2e relance"]);
  const parSect = grp(x => x.s || "À classer", ["Entretien", "Aménagement", "À classer"]);
  // Mois par mois : CA HT signé (réel) puis le prévisionnel
  const mois = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return iso(d).slice(0, 7); });
  const reel = mois.map(m => { const l = db.devis.filter(d => d.statut === "accepte" && d.date.startsWith(m)); return { m, ht: l.reduce((a, d) => a + totals(d).htNet, 0), mg: l.reduce((a, d) => a + margeDe(d).marge, 0) }; });
  const maxB = Math.max(1, ...reel.map(r => r.ht), P.prevu);
  const top = P.enCours.slice().sort((a, b) => b.margeP - a.margeP).slice(0, prevTop);
  const nbEst = [...P.enCours, ...P.carnet].filter(x => !x.reelle).length;

  root.innerHTML = head("Prévisionnel", "Ce que tes devis chiffrés devraient te rapporter") + `
  <section class="shero prevh">
    <div><span>Chiffre d'affaires prévu (HT)</span><b>${e0(totHT)}</b><small>${e0(P.carnetHT)} déjà signés + ${e0(P.prevu)} attendus</small></div>
    <div><span>Marge prévue</span><b>${e0(totM)}</b><small>soit ${tx(totHT ? totM / totHT : null)} du chiffre d'affaires</small></div>
    <p>Sur ${e0(P.chiffre)} HT chiffrés en attente (${P.enCours.length} devis), tu peux t'attendre à signer environ <strong>${e0(P.prevu)}</strong>.</p>
  </section>
  <section class="kpis">
    ${kpi("Signé à réaliser", e0(P.carnetHT), `${P.carnet.length} devis · marge ${e0(P.carnetM)}`)}
    ${kpi("Chiffré en attente", e0(P.chiffre), `${P.enCours.length} devis en cours`, "#/devis")}
    ${kpi("Attendu (pondéré)", e0(P.prevu), `marge ${e0(P.margeP)}`)}
    ${kpi("Chance de signer", tx(P.chiffre ? P.prevu / P.chiffre : null), `entretien ${tx(P.bases.Entretien)} · aménag. ${tx(P.bases["Aménagement"])} (ton historique)`)}
  </section>
  <section class="card"><div class="ch"><h2>Marge</h2></div>
    <p class="mut sm">Pour tes devis faits dans Sève avec prix d'achat et temps, la marge est calculée (coût horaire ${eur(coutHoraireMoyen())}). Pour les autres${nbEst ? ` (${nbEst} devis)` : ""}, elle est estimée avec ces taux :</p>
    <div class="grid2"><div class="fld"><label for="me_e">Marge estimée entretien (%)</label><input id="me_e" type="number" data-me="margeEstEntretien" value="${+(db.settings.margeEstEntretien ?? 45)}"></div>
    <div class="fld"><label for="me_a">Marge estimée aménagement (%)</label><input id="me_a" type="number" data-me="margeEstAmenagement" value="${+(db.settings.margeEstAmenagement ?? 30)}"></div></div>
  </section>
  <section class="card"><div class="ch"><h2>Mois par mois</h2></div>
    <div class="pbars">${reel.map(r => `<div title="${moisLabel(r.m)} : ${e0(r.ht)} HT signés, marge ${e0(r.mg)}"><b>${r.ht ? num(r.ht / 1000, 1) + " k" : ""}</b><i style="height:${r.ht / maxB * 85}%"></i><small>${moisCourt(r.m).split(" ")[0]}</small></div>`).join("")}
      <div class="fut" title="Attendu des devis en cours : ${e0(P.prevu)} HT"><b>${num(P.prevu / 1000, 1)} k</b><i style="height:${P.prevu / maxB * 85}%"></i><small>À venir</small></div></div>
    <p class="hint">Barres pleines : chiffre d'affaires HT des devis signés chaque mois. Barre hachurée : ce que tes devis en cours devraient rapporter.</p>
  </section>
  <section class="card flush"><div class="ch pad"><h2>Par secteur</h2></div><div class="scroll"><table class="t"><thead><tr><th>Secteur</th><th class="r hide-s">Chiffré</th><th class="r">Chance</th><th class="r">Attendu</th><th class="r">Marge</th></tr></thead><tbody>
    ${parSect.map(g => `<tr><td><b>${g.k}</b><small>${g.n} devis en cours<span class="show-s">${e0(g.ht)} chiffrés</span></small></td><td class="r hide-s">${e0(g.ht)}</td><td class="r">${tx(g.ht ? g.prevu / g.ht : null)}</td><td class="r"><b>${e0(g.prevu)}</b></td><td class="r">${e0(g.m)}<small>${tx(g.prevu ? g.m / g.prevu : null)}</small></td></tr>`).join("") || `<tr><td colspan="5" class="mut">Aucun devis en cours.</td></tr>`}
  </tbody></table></div></section>
  <section class="card flush"><div class="ch pad"><h2>Par pastille</h2></div><div class="scroll"><table class="t"><thead><tr><th>Pastille</th><th class="r hide-s">Chiffré</th><th class="r">Chance</th><th class="r">Attendu</th><th class="r">Marge</th></tr></thead><tbody>
    ${parPast.map(g => `<tr class="click" data-act="past" data-id="${esc(g.k)}"><td><b>${pastilleDot(g.k)} ${esc(g.k)}</b><small>${g.n} devis<span class="show-s">${e0(g.ht)}</span></small></td><td class="r hide-s">${e0(g.ht)}</td><td class="r">${tx(g.ht ? g.prevu / g.ht : null)}</td><td class="r"><b>${e0(g.prevu)}</b></td><td class="r">${e0(g.m)}</td></tr>`).join("") || `<tr><td colspan="5" class="mut">Aucun devis en cours.</td></tr>`}
  </tbody></table></div></section>
  <section class="card flush"><div class="ch pad"><h2>Les devis qui peuvent te rapporter le plus</h2></div><div class="scroll"><table class="t hover"><thead><tr><th>Devis</th><th class="r hide-s">Montant HT</th><th class="r">Chance</th><th class="r">Marge</th></tr></thead><tbody>
    ${top.map(x => `<tr data-href="#/devis/${x.d.id}"><td><b>${pastilleDot(pastilleOf(x.d))} ${esc(clientName(clientOf(x.d)))}</b><small>${esc(x.d.numero)} · ${esc(x.d.objet || "")}<span class="show-s">${e0(x.ht)} HT</span></small></td><td class="r hide-s">${e0(x.ht)}</td><td class="r">${tx(x.ch)}</td><td class="r"><b>${e0(x.marge)}</b><small>${x.reelle ? "calculée" : "estimée"}</small></td></tr>`).join("") || `<tr><td colspan="4" class="mut">Aucun devis en cours.</td></tr>`}
  </tbody></table></div>${P.enCours.length > prevTop ? `<div class="acts pad">${btn("plus", "Voir plus", "down", "ghost")}</div>` : ""}</section>
  <details class="card"><summary>Comment c'est calculé</summary>
    <ul class="mut">
      <li><b>Chance de signer</b> : ton taux de signature réel sur les devis de plus de 45 jours (doublons exclus), par secteur. « Va signer » compte au moins 75 %, une 1re relance 80 % du taux, une 2e relance 60 %. Un devis de plus de 2 mois compte moins, de plus de 4 mois beaucoup moins.</li>
      <li><b>Attendu</b> = montant HT × chance de signer, additionné sur tous les devis en cours.</li>
      <li><b>Signé à réaliser</b> : devis signés ces 3 derniers mois et pas encore facturés dans Sève.</li>
      <li><b>Marge</b> = montant HT − fournitures − heures × coût horaire, ou estimée avec tes taux ci-dessus.</li>
    </ul>
  </details>`;
  rowLinks(root);
  root.addEventListener("change", e => { const k = e.target.dataset.me; if (!k) return; db.settings[k] = +e.target.value || 0; save(); setTimeout(render); });
  on(root, { plus: () => { prevTop += 20; render(); }, past: k => { dvPastille = k; go("devis"); } });
}

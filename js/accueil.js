// Sève — haut de l'accueil : objectif entretien, météo du jour, clients à relancer, fournitures prioritaires.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

/* ---------- Objectif : % de devis d'entretien signés ---------- */
function donut(val, obj, color) {
  const r = 42, C = 2 * Math.PI * r, v = Math.max(0, Math.min(1, val || 0));
  const a = obj * 2 * Math.PI - Math.PI / 2, ox = 50 + Math.cos(a) * r, oy = 50 + Math.sin(a) * r;
  return `<svg class="donut" viewBox="0 0 100 100" role="img" aria-label="${pct(val)} sur un objectif de ${pct(obj)}">
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--sf2)" stroke-width="12"/>
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C * v} ${C}" transform="rotate(-90 50 50)"/>
    <line x1="${50 + Math.cos(a) * (r - 9)}" y1="${50 + Math.sin(a) * (r - 9)}" x2="${50 + Math.cos(a) * (r + 9)}" y2="${50 + Math.sin(a) * (r + 9)}" stroke="#1d2b22" stroke-width="2.5"/>
    <text x="50" y="49" text-anchor="middle" class="dv">${val == null ? "—" : Math.round(val * 100) + " %"}</text>
    <text x="50" y="64" text-anchor="middle" class="dl">objectif ${Math.round(obj * 100)} %</text>
  </svg>`;
}
function carteObjectif() {
  const obj = (+db.settings.objEntretien || 50) / 100;
  const ent = db.devis.filter(d => secteurOf(d) === "Entretien");
  const mois = [...new Set(ent.filter(d => d.statut !== "brouillon").map(d => d.date.slice(0, 7)))].sort();
  const cur = today().slice(0, 7), m = mois.includes(cur) ? cur : mois.at(-1);
  if (!m) return `<section class="card acc"><div class="ch"><h2>Objectif entretien</h2></div><p class="mut">Classe tes devis en « Entretien » pour suivre ton objectif de ${pct(obj)}.</p></section>`;
  const x = calcSuivi(ent.filter(d => d.date.startsWith(m)));
  const ok = x.tN >= obj, manque = Math.max(0, Math.ceil(obj * x.n - x.ns));
  const der = mois.slice(-6);
  const bars = der.map(mm => { const y = calcSuivi(ent.filter(d => d.date.startsWith(mm))); return { mm, t: y.tN || 0, n: y.n }; });
  return `<section class="card acc"><div class="ch"><h2>Objectif entretien</h2><a href="#/suivi" class="lnk">Suivi</a></div>
    <div class="objw">${donut(x.tN, obj, ok ? "var(--brand)" : "#d97706")}
      <div><b class="${ok ? "pos" : ""}">${ok ? "Objectif atteint ✓" : `Encore ${manque} devis à signer`}</b><small>${moisLabel(m)} : ${x.ns} signés sur ${x.n} devis d'entretien</small></div></div>
    <div class="obars" aria-label="Taux par mois">${bars.map(b => `<div title="${moisLabel(b.mm)} : ${pct(b.t)} (${b.n} devis)"><i style="height:${Math.round(b.t * 100)}%;background:${b.t >= obj ? "var(--brand)" : "#e0a650"}"></i><small>${moisCourt(b.mm).split(" ")[0]}</small></div>`).join("")}<em style="bottom:${18 + obj * 78}px"></em></div>
  </section>`;
}

/* ---------- Météo du jour ---------- */
function carteMeteo() {
  const days = meteo(), t = today(), m = days?.[t];
  const lieu = db.settings.ville || "Montpellier";
  if (!m) return `<section class="card acc"><div class="ch"><h2>Météo</h2></div><p class="mut">${navigator.onLine ? "Chargement de la météo…" : "Météo indisponible hors connexion."}</p></section>`;
  const next = Object.keys(days).filter(d => d > t).sort().slice(0, 3);
  const wet = pluieForte(m);
  return `<section class="card acc"><div class="ch"><h2>Météo · ${esc(lieu)}</h2><a href="#/planning" class="lnk">Planning</a></div>
    <div class="mtoday"><span class="mi">${meteoIcon(m.code)}</span><div><b>${Math.round(m.tmax)}°${m.tmin != null ? ` <small>/ ${Math.round(m.tmin)}°</small>` : ""}</b><small>${m.mm >= 0.5 ? `${num(m.mm, 1)} mm de pluie` : "Pas de pluie"} · ${m.prob} % de risque · vent ${Math.round(m.vent)} km/h</small></div></div>
    <p class="${wet ? "neg" : "pos"} sm"><b>${wet ? "Pluie forte : pense à décaler les chantiers." : m.vent >= 50 ? "Vent fort : prudence pour l'élagage." : "Bonne journée pour travailler dehors."}</b></p>
    <div class="mnext">${next.map(d => { const n = days[d]; return `<div><small>${JOURS[(parseISO(d).getDay() + 6) % 7]}</small><span>${meteoIcon(n.code)}</span><b>${Math.round(n.tmax)}°</b>${n.mm >= 1 ? `<small>${num(n.mm, 0)} mm</small>` : "<small>&nbsp;</small>"}</div>`; }).join("")}</div>
  </section>`;
}

/* ---------- Clients à relancer ---------- */
const RELANCABLES = ["Va signer", "Envoyé", "1re relance", "2e relance"];
function dernierContact(d) { return [d.date, ...(d.relances || [])].sort().pop(); }
function clientsARelancer(max = 10) {
  const t = today(), parClient = new Map();
  for (const d of db.devis) {
    const p = pastilleOf(d); if (!RELANCABLES.includes(p)) continue;
    const dc = dernierContact(d), jours = Math.round((parseISO(t) - parseISO(dc)) / 864e5);
    if (jours < 7 || d.date < addDays(t, -120)) continue;
    const x = { d, p, jours, ttc: totals(d).ttc, prio: (p === "Va signer" ? 0 : 1) };
    const prev = parClient.get(d.clientId);
    if (!prev || x.prio < prev.prio || x.prio === prev.prio && x.ttc > prev.ttc) parClient.set(d.clientId, x);
  }
  return [...parClient.values()].sort((a, b) => a.prio - b.prio || b.ttc - a.ttc).slice(0, max);
}
function carteRelances() {
  const l = clientsARelancer(10);
  return `<section class="card acc"><div class="ch"><h2>${l.length || "Aucun"} client${l.length > 1 ? "s" : ""} à relancer</h2><a href="#/devis" class="lnk">Devis</a></div>
    ${l.length ? `<ul class="list rel">${l.map(({ d, p, jours, ttc }) => { const c = clientOf(d), tel = premierTel(c?.tel), msg = msgRelance(d); return `<li><div><b>${pastilleDot(p)}${esc(clientName(c))}</b><small><a href="#/devis/${d.id}">${esc(d.numero)}</a> · ${eur(ttc)} · ${esc(p)} · sans nouvelles depuis ${jours} j</small></div><span class="relb">${tel ? `<a class="ib" href="tel:${esc(tel)}" aria-label="Appeler" title="Appeler">${ICON.call}</a><a class="ib" href="sms:${esc(tel)}?body=${encodeURIComponent(msg)}" aria-label="SMS" title="SMS prérédigé">💬</a>` : ""}${c?.email ? `<a class="ib" href="mailto:${esc(c.email)}?subject=${encodeURIComponent("Votre devis " + d.numero)}&body=${encodeURIComponent(msg)}" aria-label="E-mail" title="E-mail prérédigé">${ICON.mail}</a>` : ""}${!tel && !c?.email ? `<button class="btn sm ghost" data-act="coord" data-id="${c?.id || ""}">+ Numéro</button>` : ""}<button class="btn sm" data-act="relDev" data-id="${d.id}">${ICON.check}<span>Relancé</span></button></span></li>`; }).join("")}</ul>
    <p class="hint">« Va signer » d'abord, puis les plus gros montants. Un devis relancé revient au bout de 7 jours s'il n'a pas bougé.</p>` : `<p class="mut">Personne à relancer pour l'instant.</p>`}
  </section>`;
}
function msgRelance(d) {
  const c = clientOf(d), s = db.settings;
  return `Bonjour ${clientName(c)},\n\nJe me permets de revenir vers vous au sujet de notre devis ${d.numero}${d.objet ? ` (${d.objet})` : ""} d'un montant de ${eur(totals(d).ttc)} TTC. Avez-vous pu en prendre connaissance ? Je reste à votre disposition pour en parler ou l'ajuster si besoin.\n\nBien cordialement,\n${s.societe}${s.tel ? "\n" + s.tel : ""}`;
}
async function coordonnees(id) {
  const c = byId("clients", id); if (!c) return;
  const r = await formModal(`Coordonnées de ${clientName(c)}`, [{ k: "tel", label: "Téléphone", type: "tel" }, { k: "email", label: "E-mail", type: "email" }], c, { okLabel: "Enregistrer" });
  if (r) { Object.assign(c, r); save(); render(); toast("Coordonnées enregistrées"); }
}
/* ---------- Rappel de sauvegarde ---------- */
function sauvegarder() {
  const blob = new Blob([JSON.stringify(db)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `seve-sauvegarde-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  db.settings.derniereSauvegarde = today(); save();
}
function rappelSauvegarde() {
  const n = db.devis.length + db.clients.length + db.fournisseurs.length, last = db.settings.derniereSauvegarde;
  if (n < 10 || (typeof hasDemo === "function" && hasDemo()) || (last && last >= addDays(today(), -14))) return "";
  return `<div class="banner warn">${ICON.down}<div><b>${last ? `Dernière sauvegarde il y a ${Math.round((parseISO(today()) - parseISO(last)) / 864e5)} jours` : "Tu n'as jamais sauvegardé tes données"}</b><br>Tes devis, clients et fournisseurs ne sont que sur cet appareil. Télécharge une copie et range-la sur ton ordi ou ton Drive : en cas de perte, tu restaures tout depuis Réglages.</div><div class="acts">${btn("sauver", "Télécharger une sauvegarde", "down", "primary")}</div></div>`;
}
function marquerRelance(id) {
  const d = byId("devis", id); if (!d) return;
  const p = pastilleOf(d), suiv = { "Envoyé": "1re relance", "1re relance": "2e relance" }[p] || p;
  setPastille(d, suiv); d.relances = d.relances || []; if (!d.relances.includes(today())) d.relances.push(today());
  save(); toast(`${clientName(clientOf(d))} : ${suiv}`); setTimeout(render);
}

/* ---------- Fournitures prioritaires ---------- */
function fournituresPrio(max = 6) {
  const t = today(), rows = [];
  for (const { d, f } of devisACommander("signes", "3")) {
    const inter = db.interventions.filter(i => d.chantierId && i.chantierId === d.chantierId && i.statut === "prevu" && i.date >= t).map(i => i.date).sort()[0];
    for (const k of Object.keys(f)) if (!dejaCommande(d, k)) rows.push({ d, k, inter, cle: inter || "9999" + d.date });
  }
  return rows.sort((a, b) => a.cle.localeCompare(b.cle)).slice(0, max);
}
function carteFournitures() {
  const l = fournituresPrio(6);
  return `<section class="card acc"><div class="ch"><h2>Fournitures à commander</h2><a href="#/commander" class="lnk">Tout voir</a></div>
    ${l.length ? `<ul class="list rel">${l.map(({ d, k, inter }) => `<li class="click" data-act="voirFam" data-id="${k}"><div><b><span class="fdot" style="--fc:${FAM[k].c}"></span>${FAM[k].nom}</b><small>${esc(clientName(clientOf(d)))} · ${esc(d.numero)} · ${inter ? `chantier prévu le ${fdate(inter)}` : `signé le ${fdate(d.date)}`}</small></div><span class="lnk">Commander ›</span></li>`).join("")}</ul>
    <p class="hint">D'abord les chantiers déjà planifiés, puis les devis signés depuis le plus longtemps.</p>` : `<p class="mut">Rien à commander pour les devis signés ces 3 derniers mois.</p>`}
  </section>`;
}

function accueilHaut() { return `${rappelSauvegarde()}<div class="accgrid">${carteObjectif()}${carteMeteo()}${carteRelances()}${carteFournitures()}</div>`; }
const accueilActions = { relDev: id => marquerRelance(id), coord: id => coordonnees(id), sauver: () => { sauvegarder(); render(); toast("Sauvegarde téléchargée"); }, voirFam: k => { cmdFam = k; go("commander"); } };

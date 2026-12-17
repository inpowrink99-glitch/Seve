// Sève — Plan de charge : heures vendues et planifiées face aux heures disponibles des équipes.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

const hSemaine = () => +db.settings.heuresSemaine || 35;
const PART_FOURN = { Entretien: 0.1, "Aménagement": 0.4 };
const membres = eqId => db.employes.filter(e => e.equipeId === eqId);
// Heures-personnes d'une intervention : durée × nombre de personnes de l'équipe (2 par défaut).
const hInter = i => (+i.duree || 0) * (i.equipeId && membres(i.equipeId).length || 2);
// Heures de main-d'œuvre d'un devis : ses temps s'il en a, sinon estimées depuis le montant.
function heuresDevis(d) {
  const t = totals(d);
  if (t.heures > 0) return { h: t.heures, est: false };
  return { h: t.htNet * (1 - (PART_FOURN[secteurOf(d)] ?? 0.25)) / (+db.settings.tauxHoraire || 45), est: true };
}
function joursOuvres(lundi) { return [0, 1, 2, 3, 4].map(i => addDays(lundi, i)); }
function capacite(lundi, eqId) {
  const emps = eqId === undefined ? db.employes : membres(eqId);
  if (!emps.length) return eqId === undefined ? (+db.settings.effectifTerrain || 0) * hSemaine() : 0;
  const jours = joursOuvres(lundi);
  return emps.reduce((s, e) => s + hSemaine() * jours.filter(j => !absentLe(e.id, j)).length / 5, 0);
}
function chargePlanifiee(lundi, eqId) {
  const fin = addDays(lundi, 6);
  return db.interventions.filter(i => i.date >= lundi && i.date <= fin && i.statut !== "annule" && (eqId === undefined || (i.equipeId || "") === eqId)).reduce((s, i) => s + hInter(i), 0);
}
// Mois prévu et équipe d'un devis signé : choisis dans le plan de charge, sinon tirés de ses interventions.
const intersDevis = d => db.interventions.filter(i => (i.devisId === d.id || (!i.devisId && d.chantierId && i.chantierId === d.chantierId && i.date >= d.date)) && i.statut !== "annule" && !i.contratId).sort((a, b) => a.date.localeCompare(b.date));
const planMois = d => d.planMois || intersDevis(d)[0]?.date.slice(0, 7) || "";
const planEquipe = d => d.planEquipe ?? intersDevis(d)[0]?.equipeId ?? "";
function heuresPassees(d) {
  if (d.heuresPassees != null) return +d.heuresPassees;
  const ints = db.interventions.filter(i => i.devisId === d.id || (d.chantierId && i.chantierId === d.chantierId && i.date >= d.date));
  return ints.flatMap(i => i.pointages || []).reduce((s, p) => s + hoursOf(p), 0);
}
const heuresPrevues = d => d.heuresPrevues != null ? +d.heuresPrevues : heuresDevis(d).h;
function capaciteMois(m, eqId) {
  const [y, mo] = m.split("-").map(Number), n = new Date(y, mo, 0).getDate(), emps = eqId === undefined ? db.employes : membres(eqId);
  let h = 0;
  for (let j = 1; j <= n; j++) {
    const d = `${m}-${pad(j)}`, wd = parseISO(d).getDay(); if (wd === 0 || wd === 6) continue;
    h += emps.length ? emps.filter(e => !absentLe(e.id, d)).length * hSemaine() / 5 : (eqId === undefined ? (+db.settings.effectifTerrain || 0) * hSemaine() / 5 : 0);
  }
  return h;
}
const moisSignes = () => db.devis.filter(d => d.statut === "accepte" && !d.realise && planMois(d));
function aPlanifier() {
  const depuis = addDays(today(), -180), planifies = new Set(db.devis.filter(d => intersDevis(d).length).map(d => d.id));
  return db.devis.filter(d => d.statut === "accepte" && d.date >= depuis && !d.realise && !d.planMois && !(d.factureIds || []).length && !planifies.has(d.id))
    .map(d => ({ d, ...heuresDevis(d) })).sort((a, b) => a.d.date.localeCompare(b.d.date));
}

let chNb = 12, chAp = 15;
function viewCharge(root) {
  const lundi0 = mondayOf(today()), sem = [...Array(chNb)].map((_, i) => addDays(lundi0, 7 * i));
  const rows = sem.map(l => ({ l, cap: capacite(l), ch: chargePlanifiee(l) }));
  const capTot = rows.reduce((s, r) => s + r.cap, 0), chTot = rows.reduce((s, r) => s + r.ch, 0);
  const ap = aPlanifier(), apH = ap.reduce((s, x) => s + x.h, 0);
  const libre = Math.max(0, capTot - chTot), capSem = capTot / chNb;
  const semainesCarnet = capSem ? (chTot + apH) / capSem : null;
  const taux = v => v == null || !isFinite(v) ? "—" : Math.round(v * 100) + " %";
  const coul = r => !r.cap ? "var(--line)" : r.ch / r.cap > 1 ? "#dc2626" : r.ch / r.cap > 0.85 ? "#d97706" : "var(--brand)";
  const maxH = Math.max(1, ...rows.map(r => Math.max(r.cap, r.ch)));
  const equipes = [...db.equipes.map(e => ({ id: e.id, nom: e.nom, c: e.couleur })), ...(db.interventions.some(i => !i.equipeId && i.date >= lundi0) ? [{ id: "", nom: "Sans équipe", c: "#8a8f87" }] : [])];
  const semL = l => parseISO(l).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

  root.innerHTML = head("Plan de charge", "Le travail vendu et planifié face aux heures disponibles de tes équipes", btn("planning", "Planning", "cal")) + `
  ${!db.employes.length ? `<div class="banner warn">${ICON.team}<div><b>Ajoute tes salariés dans Équipes</b> pour une capacité exacte (absences comprises). En attendant, indique combien de personnes travaillent sur le terrain :</div><div class="fld" style="max-width:120px;margin:0"><input id="ch_eff" type="number" min="0" value="${+db.settings.effectifTerrain || ""}" placeholder="ex. 4" aria-label="Personnes sur le terrain"></div></div>` : ""}
  <section class="shero prevh">
    <div><span>Travail en carnet</span><b>${semainesCarnet == null ? "—" : num(semainesCarnet, 1) + " sem."}</b><small>${num(chTot + apH, 0)} h planifiées ou à planifier</small></div>
    <div><span>Charge des ${chNb} prochaines semaines</span><b>${taux(capTot ? chTot / capTot : null)}</b><small>${num(chTot, 0)} h planifiées sur ${num(capTot, 0)} h disponibles</small></div>
    <p>${ap.length ? `${ap.length} devis signés ne sont pas encore planifiés : environ <strong>${num(apH, 0)} h</strong> de travail${capTot ? `, pour ${num(libre, 0)} h encore libres sur ${chNb} semaines` : ""}.` : "Tous tes devis signés sont planifiés."}</p>
  </section>
  <section class="card"><div class="ch"><h2>Semaine par semaine</h2><div class="seg">${[["8", "8 sem."], ["12", "12 sem."], ["26", "6 mois"]].map(([k, l]) => `<button class="chip ${+k === chNb ? "on" : ""}" data-act="nb" data-id="${k}">${l}</button>`).join("")}</div></div>
    <div class="cbars">${rows.map(r => `<div data-act="sem" data-id="${r.l}" title="Semaine du ${semL(r.l)} : ${num(r.ch, 0)} h planifiées sur ${num(r.cap, 0)} h disponibles"><b>${r.cap ? taux(r.ch / r.cap) : num(r.ch, 0) + " h"}</b><span class="cb"><i class="cap" style="height:${r.cap / maxH * 100}%"></i><i class="chg" style="height:${r.ch / maxH * 100}%;background:${coul(r)}"></i></span><small>${semL(r.l)}</small></div>`).join("")}</div>
    <p class="hint">Barre colorée : heures planifiées (vert jusqu'à 85 %, orange au-delà, rouge si tu dépasses). Fond gris : heures disponibles${db.employes.length ? ` (${hSemaine()} h par salarié et par semaine, absences déduites)` : ""}. Appuie sur une semaine pour ouvrir le planning.</p>
  </section>
  ${equipes.length && db.employes.length ? `<section class="card flush"><div class="ch pad"><h2>Par équipe</h2></div><div class="scroll"><table class="t heat"><thead><tr><th>Équipe</th>${sem.slice(0, 8).map(l => `<th class="r">${semL(l)}</th>`).join("")}</tr></thead><tbody>
    ${equipes.map(e => `<tr><td><b><span class="dot" style="background:${e.c || "#999"}"></span> ${esc(e.nom)}</b><small>${e.id ? membres(e.id).length + " pers." : ""}</small></td>${sem.slice(0, 8).map(l => { const c = e.id ? capacite(l, e.id) : 0, h = chargePlanifiee(l, e.id), x = c ? h / c : null; return `<td class="r" style="background:${x == null ? "transparent" : x > 1 ? "#fde2e2" : x > 0.85 ? "#fdebd3" : x > 0 ? "#e3f1e7" : "transparent"}">${x == null ? (h ? num(h, 0) + " h" : "—") : taux(x)}</td>`; }).join("")}</tr>`).join("")}
  </tbody></table></div></section>` : ""}
  ${tableauMois()}
  <section class="card"><div class="ch"><h2>Signé, sans mois prévu</h2><span class="mut">${num(apH, 0)} h</span></div>
    ${ap.length > 3 ? `<div class="acts">${btn("toutFait", "Marquer comme fait tout ce qui est signé avant…", "check", "ghost")}</div>` : ""}
    ${ap.length ? `<ul class="list rel">${ap.slice(0, chAp).map(({ d, h, est }) => `<li><div><b>${esc(clientName(clientOf(d)))}</b><small><a href="#/devis/${d.id}">${esc(d.numero)}</a> · ${esc(d.objet || "")}</small><small>Signé le ${fdate(d.date)} · ${eur(totals(d).htNet)} HT · <b>${num(h, 0)} h</b>${est ? " estimées" : ""}</small></div><span class="relb">${selMois(d)}${btnI("fait", "Déjà fait", "check", "ghost sm", d.id)}${btnI("planif", "Planifier", "cal", "sm", d.id)}</span></li>`).join("")}</ul>${ap.length > chAp ? `<div class="acts">${btn("plusAp", `Voir les ${ap.length - chAp} autres`, "down", "ghost")}</div>` : ""}
    <p class="hint">Heures « estimées » : pour les devis sans temps détaillés, Sève les calcule depuis le montant HT (moins la part de fournitures) divisé par ton taux horaire de ${eur(+db.settings.tauxHoraire || 45)}. Seuls les devis signés depuis 6 mois et pas encore facturés apparaissent.</p>` : `<p class="mut">Rien à planifier.</p>`}
  </section>
  <section class="card"><div class="ch"><h2>Réglages</h2></div><div class="grid2">
    <div class="fld"><label for="ch_h">Heures par salarié et par semaine</label><input id="ch_h" type="number" data-cs="heuresSemaine" value="${hSemaine()}"></div>
    <div class="fld"><label for="ch_t">Taux horaire de vente (€ HT)</label><input id="ch_t" type="number" data-cs="tauxHoraire" value="${+db.settings.tauxHoraire || 45}"></div></div></section>`;
  root.addEventListener("change", e => {
    if (e.target.id === "ch_eff") { db.settings.effectifTerrain = +e.target.value || 0; save(); return setTimeout(render); }
    const pm = e.target.dataset.pm; if (pm) { const d = byId("devis", pm); d.planMois = e.target.value || ""; save(); return setTimeout(render); }
    const hp = e.target.dataset.hp; if (hp) { const [id, k] = hp.split(":"), d = byId("devis", id); d[k] = e.target.value === "" ? null : +e.target.value; save(); return setTimeout(render); }
    const k = e.target.dataset.cs; if (k) { db.settings[k] = +e.target.value || 0; save(); setTimeout(render); }
  });
  on(root, {
    planning: () => go("planning"),
    toutFait: async () => {
      const r = await formModal("Chantiers déjà réalisés", [{ k: "date", label: "Tout ce qui est signé avant le", type: "date", def: addDays(today(), -60), help: "Ces devis sortent du plan de charge. Tu peux toujours les retrouver dans Devis." }], {}, { okLabel: "Marquer comme fait" });
      if (!r) return;
      const l = aPlanifier().filter(x => x.d.date < r.date); l.forEach(x => x.d.realise = today()); save(); render(); toast(`${l.length} devis marqués comme faits`);
    },
    nb: k => { chNb = +k; render(); }, plusAp: () => { chAp += 30; render(); },
    cm: m => { chMois = m; render(); },
    eq: v => { const [id, eq] = v.split(":"), d = byId("devis", id); d.planEquipe = d.planEquipe === eq && eq !== "" ? "" : eq; save(); render(); },
    sem: l => { planWeek = l; go("planning"); },
    fait: id => { const d = byId("devis", id); d.realise = today(); save(); render(); toast("Marqué comme réalisé"); },
    planif: async id => { await planifierDevis(byId("devis", id)); render(); }
  });
}

/* ---------- Mois par mois : chantiers signés, équipe, temps prévus / passés / restants ---------- */
let chMois = null;
function selMois(d) {
  const ms = [...Array(9)].map((_, i) => { const x = parseISO(today().slice(0, 7) + "-01"); x.setMonth(x.getMonth() - 2 + i); return iso(x).slice(0, 7); });
  const cur = planMois(d); if (cur && !ms.includes(cur)) ms.unshift(cur);
  return `<select class="msel" data-pm="${d.id}" aria-label="Mois prévu"><option value="">Mois…</option>${ms.map(m => `<option value="${m}" ${m === cur ? "selected" : ""}>${moisLabel(m)}</option>`).join("")}</select>`;
}
function tableauMois() {
  const cur = today().slice(0, 7), liste = moisSignes();
  const mois = [...new Set([cur, ...liste.map(planMois)])].filter(m => m >= addDays(cur + "-01", -62).slice(0, 7)).sort();
  chMois = chMois && mois.includes(chMois) ? chMois : cur;
  const m = chMois, rows = liste.filter(d => planMois(d) === m).map(d => ({ d, eq: planEquipe(d), pr: heuresPrevues(d), pa: heuresPassees(d), est: d.heuresPrevues == null && heuresDevis(d).est }));
  const cols = [...db.equipes.map(e => ({ id: e.id, nom: e.nom, c: e.couleur || "#f59e0b" })), { id: "", nom: "Sans équipe", c: "#f59e0b" }];
  const tot = (k, f = () => true) => rows.filter(f).reduce((s, r) => s + r[k], 0);
  const dispo = capaciteMois(m), prevus = tot("pr");
  const h = v => num(v, 2);
  return `<section class="card flush"><div class="ch pad"><h2>Chantiers du mois</h2><div class="chips">${mois.map(x => `<button class="chip ${x === m ? "on" : ""}" data-act="cm" data-id="${x}">${moisCourt(x)}</button>`).join("")}</div></div>
    <p class="pad mut sm">${moisLabel(m)} · temps disponible : <b>${num(dispo, 0)} h</b> · temps prévus : <b>${num(prevus, 0)} h</b>${dispo ? ` · charge <b class="${prevus > dispo ? "neg" : ""}">${Math.round(prevus / dispo * 100)} %</b>` : ""}</p>
    ${rows.length ? `<div class="scroll"><table class="t pcm"><thead><tr><th>Chantier</th>${cols.map(c => `<th class="eqh" title="${esc(c.nom)}">${esc(c.nom)}</th>`).join("")}<th class="r">Prévu</th><th class="r">Passé</th><th class="r">Reste</th></tr></thead><tbody>
      ${rows.map(({ d, eq, pr, pa, est }, i) => `<tr><td><b>${i + 1}. <a href="#/devis/${d.id}">${esc(clientName(clientOf(d)))}</a></b> ${esc(d.objet || "")}<small>Signé le ${fdate(d.date)} · ${selMois(d)}</small></td>
        ${cols.map(c => `<td class="eqc"><button data-act="eq" data-id="${d.id}:${c.id}" class="${eq === c.id ? "on" : ""}" style="--ec:${c.c}" aria-label="${esc(c.nom)}"></button></td>`).join("")}
        <td class="r"><input type="number" step="0.25" data-hp="${d.id}:heuresPrevues" value="${round2(pr)}" aria-label="Temps prévu">${est ? "<small>estimé</small>" : ""}</td>
        <td class="r"><input type="number" step="0.25" data-hp="${d.id}:heuresPassees" value="${round2(pa)}" aria-label="Temps passé"></td>
        <td class="r"><b class="${pr - pa < 0 ? "neg" : ""}">${h(pr - pa)}</b></td></tr>`).join("")}
    </tbody><tfoot>
      <tr><td class="r">Total des temps prévus</td>${cols.map(c => `<td class="r">${h(tot("pr", r => r.eq === c.id))}</td>`).join("")}<td class="r"><b>${h(prevus)}</b></td><td></td><td></td></tr>
      <tr><td class="r">Total des temps passés</td>${cols.map(c => `<td class="r">${h(tot("pa", r => r.eq === c.id))}</td>`).join("")}<td></td><td class="r"><b>${h(tot("pa"))}</b></td><td></td></tr>
      <tr><td class="r">Total restant à faire</td>${cols.map(c => `<td class="r">${h(tot("pr", r => r.eq === c.id) - tot("pa", r => r.eq === c.id))}</td>`).join("")}<td></td><td></td><td class="r"><b>${h(prevus - tot("pa"))}</b></td></tr>
    </tfoot></table></div>
    <p class="hint pad">Touche une case pour attribuer le chantier à une équipe. Le temps passé vient des pointages du mode terrain, et tu peux corriger les deux temps à la main. Un reste négatif en rouge veut dire que le chantier a dépassé le temps vendu.</p>` : `<p class="pad mut">Aucun chantier prévu ce mois-ci. Choisis un mois pour tes devis signés dans la liste ci-dessous.</p>`}
  </section>`;
}

// Sève — coquille, navigation, tableau de bord, planning, mode terrain.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

const NAV = [
  ["dashboard", "Tableau de bord", "home"],
  ["planning", "Planning", "cal"],
  ["charge", "Plan de charge", "chart"],
  ["terrain", "Mode terrain", "phone"],
  ["clients", "Clients", "users"],
  ["chantiers", "Chantiers", "site"],
  ["devis", "Devis", "quote"],
  ["assistant", "Assistant devis", "sign"],
  ["tarifs", "Tarifs", "euro"],
  ["vegetaux", "Végétaux", "leaf"],
  ["factures", "Factures", "invoice"],
  ["contrats", "Contrats d'entretien", "repeat"],
  ["commander", "À commander", "box"],
  ["achats", "Achats", "box"],
  ["materiel", "Matériel", "tool"],
  ["heures", "Heures et absences", "clock"],
  ["suivi", "Suivi commercial", "chart"],
  ["previsionnel", "Prévisionnel", "euro"],
  ["stats", "Statistiques", "chart"],
  ["temps", "Vrais temps", "clock"],
  ["registres", "Registres", "check"],
  ["catalogue", "Ouvrages et prix", "book"],
  ["equipe", "Équipes", "team"],
  ["reglages", "Réglages", "gear"]
];
const TABS = [["dashboard", "Accueil", "home"], ["planning", "Planning", "cal"], ["terrain", "Terrain", "phone"], ["devis", "Devis", "quote"], ["plus", "Plus", "more"]];
const PARENT = { client: "clients", chantier: "chantiers", devisEdit: "devis", facture: "factures", attestations: "factures", commande: "achats" };

function route() {
  const parts = (location.hash.replace(/^#\/?/, "") || "dashboard").split("/");
  let [name, id] = parts;
  if (name === "devis" && id) name = "devisEdit";
  return { name, id };
}
const go = h => navTo("#/" + h);

function shell() {
  document.body.insertAdjacentHTML("afterbegin", `
  <div id="shell">
    <aside id="side">
      <div class="logo">${LOGO}<div><b>Sève</b><small>${esc(db.settings.societe)}</small></div></div>
      <button class="sbtn" data-search>${ICON.search}<span>Rechercher</span><kbd>/</kbd></button>
      <nav>${NAV.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}">${ICON[i]}<span>${l}</span></a>`).join("")}</nav>
      <div class="side-foot">Données enregistrées sur cet appareil</div>
    </aside>
    <main id="main" tabindex="-1"></main>
    <nav id="tabs">${TABS.map(([k, l, i]) => `<a href="${k === "plus" ? "#" : "#/" + k}" data-tab="${k}">${ICON[i]}<span>${l}</span></a>`).join("")}</nav>
  </div>
  <div id="printzone"></div>
  <div id="tip" role="tooltip"></div>`);
  $('[data-tab="plus"]').addEventListener("click", e => { e.preventDefault(); plusMenu(); });
  $("[data-search]").addEventListener("click", () => openSearch());
}
const LOGO = `<svg class="lg" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="var(--brand)"/><path d="M20 31V19" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M20 19c-6.5 0-9.5-4-9.5-9.5 6.5 0 9.5 4 9.5 9.5Z" fill="#cfe9b8"/><path d="M20 23.5c5.5 0 8.5-3 8.5-8.5-5.5 0-8.5 3-8.5 8.5Z" fill="#fff"/></svg>`;

function plusMenu() {
  modal("Menu", `<button class="sbtn full" data-s2>${ICON.search}<span>Rechercher un client, un devis…</span></button><div class="menu-grid">${NAV.map(([k, l, i]) => `<a href="#/${k}" class="menu-it">${ICON[i]}<span>${l}</span></a>`).join("")}</div>`).then(() => {});
  $$(".menu-it").forEach(a => a.addEventListener("click", () => modal.current?.close(null)));
  $("[data-s2]").addEventListener("click", () => { modal.current?.close(null); setTimeout(openSearch, 0); });
}

function render() {
  const { name, id } = route();
  const v = VIEWS[name] || VIEWS.dashboard;
  const key = VIEWS[name] ? name : "dashboard";
  const active = PARENT[key] || key;
  $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === active));
  $$("[data-tab]").forEach(a => a.classList.toggle("on", a.dataset.tab === active || (a.dataset.tab === "plus" && !TABS.some(t => t[0] === active))));
  const main = freshMain();
  v(main, id);
  $(".logo small").textContent = db.settings.societe;
  window.scrollTo(0, 0);
}
const rerender = () => { save(); render(); };

function head(title, sub = "", actions = "", back = "") {
  return `<header class="phead">
    ${back ? `<a class="ib back" href="#/${back}" aria-label="Retour">${ICON.back}</a>` : ""}
    <div class="pt"><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ""}</div>
    <div class="pa">${actions}</div>
  </header>`;
}
const btn = (act, label, icon = "", cls = "") => `<button class="btn ${cls}" data-act="${act}">${icon ? ICON[icon] : ""}<span>${esc(label)}</span></button>`;
function on(root, handlers) {
  root.addEventListener("click", e => {
    const el = e.target.closest("[data-act]");
    if (!el || !root.contains(el)) return;
    const h = handlers[el.dataset.act];
    if (h) { e.preventDefault(); h(el.dataset.id, el, e); }
  });
}
function empty(text, action = "") { return `<div class="empty">${LOGO}<p>${esc(text)}</p>${action}</div>`; }

/* ======================= Tableau de bord ======================= */
function factureCA(f) { return f.statut === "brouillon" ? 0 : totals(f).htNet; }

function viewDashboard(root) {
  const t = today(), ym = t.slice(0, 7);
  const fact = db.factures.filter(f => f.statut !== "brouillon");
  const caMois = fact.filter(f => f.date.startsWith(ym)).reduce((s, f) => s + factureCA(f), 0);
  const caAn = fact.filter(f => f.date.startsWith(t.slice(0, 4))).reduce((s, f) => s + factureCA(f), 0);
  const aEncaisser = fact.reduce((s, f) => s + Math.max(0, resteDu(f)), 0);
  const retard = fact.filter(f => factureStatut(f) === "retard");
  const enAttente = db.devis.filter(d => d.statut === "envoye");
  const accepted = db.devis.filter(d => d.statut === "accepte").length, refused = db.devis.filter(d => d.statut === "refuse").length;
  const taux = accepted + refused ? Math.round(accepted / (accepted + refused) * 100) : null;
  const ajd = db.interventions.filter(i => i.date === t && i.statut !== "annule");
  const aRelancer = enAttente.filter(d => d.date <= addDays(t, -7));
  const alMat = alertesMateriel();
  const aRecevoir = db.commandes.filter(c => c.statut === "commandee" && c.livraison && c.livraison <= t);
  const absAjd = db.absences.filter(a => a.du <= t && a.au >= t);
  const vt = vraisTemps().list.filter(r => fiable(r) && r.perte > 0)[0];
  const garAl = garantiesAlerte(), chatel = alertesChatel(), revs = revisionsDues();
  const contratsAFacturer = db.contrats.filter(c => c.actif && inSeason(c, +t.slice(5, 7)) && !(c.factures || {})[ym]);
  const h = new Date().getHours();
  const hello = h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";

  root.innerHTML = head(hello, fdateLong(t).replace(/^./, c => c.toUpperCase()), btn("newDevis", "Nouveau devis", "plus", "primary")) + `
  ${hasDemo() ? `<div class="banner warn">${ICON.info || ""}<div><b>Vous voyez des données d'exemple.</b><br>Quand vous êtes prêt, effacez-les : ce que vous avez créé ou importé vous-même est conservé.</div><div class="acts">${btn("noDemo", "Effacer les exemples", "trash")}</div></div>` : ""}
  ${accueilHaut()}
  <section class="kpis">
    ${kpi("Facturé ce mois (HT)", eur(caMois), `${eur(caAn)} depuis janvier`)}
    ${kpi("Reste à encaisser", eur(aEncaisser), retard.length ? `<span class="neg">${retard.length} facture${retard.length > 1 ? "s" : ""} en retard</span>` : "Aucun retard", "#/factures")}
    ${kpi("Devis en attente", String(enAttente.length), eur(enAttente.reduce((s, d) => s + totals(d).htNet, 0)) + " HT", "#/devis")}
    ${(() => { const ms = [...new Set(db.devis.filter(d => d.statut !== "brouillon").map(d => d.date.slice(0, 7)))].sort().pop(); if (!ms) return kpi("Devis signés", taux === null ? "—" : taux + " %", `${accepted} accepté${accepted > 1 ? "s" : ""}, ${refused} refusé${refused > 1 ? "s" : ""}`); const x = calcSuivi(db.devis.filter(d => d.date.startsWith(ms))); return kpi("Transformation " + moisLabel(ms), pct(x.tN), `${pct(x.tM)} en montant · ${x.ns} signés sur ${x.n}`, "#/suivi"); })()}
  </section>
  <div class="cols">
    <section class="card">
      <div class="ch"><h2>Aujourd'hui</h2><a href="#/planning" class="lnk">Planning</a></div>
      ${ajd.length ? `<ul class="list">${ajd.map(i => interRow(i)).join("")}</ul>` : `<p class="mut">Rien de prévu aujourd'hui.</p>`}
    </section>
    <section class="card">
      <div class="ch"><h2>À faire</h2></div>
      <ul class="list todo">
        ${retard.map(f => `<li><div><b>Relancer ${esc(clientName(clientOf(f)))}</b><small>Facture ${esc(f.numero)} · échue le ${fdate(f.echeance)} · ${eur(resteDu(f))}</small></div><button class="btn sm" data-act="relance" data-id="${f.id}">${ICON.mail}<span>Relancer</span></button></li>`).join("")}
        ${[].map(d => `<li><div><b>Relancer le devis ${esc(d.numero)}</b><small>${esc(clientName(clientOf(d)))} · envoyé le ${fdate(d.date)} · ${eur(totals(d).ttc)} TTC</small></div><a class="btn sm" href="#/devis/${d.id}">Ouvrir</a></li>`).join("")}
        ${contratsAFacturer.map(c => `<li><div><b>Facturer le contrat ${esc(c.libelle)}</b><small>${esc(clientName(clientOf(c)))} · ${MOIS[+t.slice(5, 7) - 1]} · ${eur(c.montantHT)} HT</small></div><a class="btn sm" href="#/contrats">Contrats</a></li>`).join("")}
        ${aRecevoir.map(c => `<li><div><b>Livraison attendue : commande ${esc(c.numero)}</b><small>${esc(byId("fournisseurs", c.fournisseurId)?.nom || "")} · ${fdate(c.livraison)}${chantierOf(c) ? " · " + esc(chantierOf(c).nom) : ""}</small></div><a class="btn sm" href="#/commande/${c.id}">Ouvrir</a></li>`).join("")}
        ${alMat.map(a => `<li><div><b>${esc(a.m.nom)}</b><small>${esc(a.txt)}</small></div><a class="btn sm" href="#/materiel">Matériel</a></li>`).join("")}
        ${chatel.map(a => `<li><div><b>Informer ${esc(clientName(clientOf(a.c)))} de la reconduction</b><small>Contrat « ${esc(a.c.libelle)} » : échéance le ${fdate(a.e)}, courrier obligatoire avant le ${fdate(a.to)}</small></div><a class="btn sm" href="#/contrats">Contrats</a></li>`).join("")}
        ${revs.length ? `<li><div><b>Révision annuelle des prix</b><small>${revs.length} contrat(s) à réviser</small></div><a class="btn sm" href="#/contrats">Contrats</a></li>` : ""}
        ${garAl.map(g => `<li><div><b>Vérifier la reprise des végétaux</b><small>${esc(byId("chantiers", g.chantierId)?.nom || "")} · ${esc(g.libelle.split(" (")[0])} · garantie jusqu'au ${fdate(g.fin)}</small></div><a class="btn sm" href="#/registres" data-reg="garanties">Garanties</a></li>`).join("")}
        ${absAjd.length ? `<li><div><b>Absents aujourd'hui</b><small>${absAjd.map(a => `${esc(byId("employes", a.employeId)?.nom || "")} (${esc(a.motif)})`).join(", ")}</small></div><a class="btn sm" href="#/heures">Heures</a></li>` : ""}
        ${!retard.length && !contratsAFacturer.length && !aRecevoir.length && !alMat.length && !absAjd.length && !chatel.length && !revs.length && !garAl.length ? `<li class="mut">Tout est à jour.</li>` : ""}
      </ul>
    </section>
  </div>
  ${vt ? `<div class="banner warn">${ICON.clock}<div><b>${esc(vt.libelle.split(" (")[0])} : ${num(vt.ecart * 100, 0)} % de temps en plus que prévu</b> sur vos ${vt.n} derniers chantiers. Manque à gagner ≈ <b>${eur(vt.perte)}</b> sur 12 mois.</div><a class="btn" href="#/temps">Voir mes vrais temps</a></div>` : ""}
  ${filTerrain()}
  <section class="card">
    <div class="ch"><h2>Chiffre d'affaires facturé (HT), 12 derniers mois</h2></div>
    ${caChart()}
  </section>`;
  on(root, {
    ...accueilActions,
    noDemo: () => askRemoveDemo(),
    newDevis: () => newDevis(),
    relance: id => relanceFacture(byId("factures", id)),
    repondre: id => repondreRetour(byId("retours", id)),
    regle: id => { const r = byId("retours", id); r.statut = "traite"; r.traiteLe = new Date().toISOString(); toast("Marqué comme réglé"); rerender(); },
    cmdRetour: id => { const r = byId("retours", id); r.statut = "traite"; r.reponse = r.reponse || "C'est commandé, livraison prévue sur le chantier."; save(); newCommande({ chantierId: r.chantierId, lignes: [{ libelle: r.texte.slice(0, 120), qte: 1, unite: "u", pu: 0 }], notes: "Suite au signalement de " + (byId("employes", r.employeId)?.nom || "l'équipe") }); },
    devisRetour: id => { const r = byId("retours", id); const ch = byId("chantiers", r.chantierId); r.statut = "traite"; r.reponse = r.reponse || "Devis en préparation."; save(); newDevis(ch?.clientId, ch?.id); },
    zoomPh: (id, el) => modal("Photo", `<img class="zoom" src="${el.src}" alt="">`, { wide: true })
  });
  bindChart(root);
}
/* ---------- Fil du terrain : ce que les équipes font et signalent ---------- */
const RETOUR_TYPES = {
  probleme: ["Problème sur place", "rouge", "Client absent, accès impossible, casse…"],
  materiel: ["Matériel ou fournitures", "ambre", "Il manque quelque chose pour finir"],
  supplement: ["Travaux en plus à chiffrer", "bleu", "Le client demande autre chose"],
  info: ["Info pour le bureau", "gris", "Avancement, remarque"]
};
function feedEvents() {
  const ev = [];
  const emp = id => byId("employes", id)?.nom || "Quelqu'un";
  for (const i of db.interventions) {
    const ch = chantierOf(i)?.nom || i.libelle;
    for (const p of i.pointages || []) {
      ev.push({ at: p.debut, who: emp(p.employeId), txt: `a commencé chez <b>${esc(ch)}</b>`, kind: "start" });
      if (p.fin) ev.push({ at: p.fin, who: emp(p.employeId), txt: `a arrêté son pointage chez <b>${esc(ch)}</b> (${num(hoursOf(p), 1)} h)`, kind: "stop" });
    }
    for (const ph of i.photos || []) if (ph.at) ev.push({ at: ph.at, who: ph.auteur || "", txt: `a ajouté une photo · <b>${esc(ch)}</b>`, photo: ph.data, kind: "photo" });
    if (i.termineLe) ev.push({ at: i.termineLe, who: emp(i.termineePar), txt: `a terminé « ${esc(i.libelle)} » chez <b>${esc(ch)}</b>${i.signature ? " · signé par le client" : " · sans signature"}`, sig: i.signature, kind: "done" });
  }
  for (const r of db.retours) ev.push({ at: r.at, retour: r, who: emp(r.employeId), kind: "retour" });
  return ev.filter(e => e.at).sort((a, b) => b.at.localeCompare(a.at));
}
function quand(isoTime) {
  const d = new Date(isoTime), day = iso(d), h = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return day === today() ? h : day === addDays(today(), -1) ? "hier " + h : fdate(day) + " " + h;
}
function retourHTML(r, office) {
  const [lab, col] = RETOUR_TYPES[r.type] || RETOUR_TYPES.info;
  const ch = byId("chantiers", r.chantierId);
  return `<div class="retour ${r.statut}">
    <div class="rh2"><span class="badge ${col}">${lab}</span>${r.statut === "traite" ? badge("termine").replace("Terminé", "Réglé") : ""}</div>
    <p>${esc(r.texte).replace(/\n/g, "<br>")}</p>
    ${r.photo ? `<img class="rph" src="${r.photo}" alt="Photo jointe" data-act="zoomPh">` : ""}
    ${r.reponse ? `<p class="rep"><b>Bureau :</b> ${esc(r.reponse)}</p>` : ""}
    ${office && r.statut !== "traite" ? `<div class="acts">${btn("repondre", "Répondre", "mail", "sm").replace('data-act="repondre"', `data-act="repondre" data-id="${r.id}"`)}${r.type === "materiel" ? btn("cmdRetour", "Commander", "box", "sm").replace('data-act="cmdRetour"', `data-act="cmdRetour" data-id="${r.id}"`) : ""}${r.type === "supplement" && ch ? btn("devisRetour", "Faire le devis", "quote", "sm").replace('data-act="devisRetour"', `data-act="devisRetour" data-id="${r.id}"`) : ""}${btn("regle", "Réglé", "check", "sm ok").replace('data-act="regle"', `data-act="regle" data-id="${r.id}"`)}</div>` : ""}
  </div>`;
}
function filTerrain() {
  const ev = feedEvents().slice(0, 14);
  const ouverts = db.retours.filter(r => r.statut !== "traite").length;
  const onSite = db.interventions.flatMap(i => (i.pointages || []).filter(p => !p.fin).map(p => byId("employes", p.employeId)?.nom.split(" ")[0])).filter(Boolean);
  return `<section class="card feed">
    <div class="ch"><h2>Fil du terrain ${ouverts ? `<span class="badge rouge">${ouverts} à traiter</span>` : ""}</h2><span class="mut sm">${onSite.length ? `${ICON.play} Sur chantier : ${esc(onSite.join(", "))}` : "Personne ne pointe en ce moment"}</span></div>
    ${ev.length ? `<ol class="fl">${ev.map(e => `<li class="${e.kind}"><time>${quand(e.at)}</time><div><b class="who">${esc(e.who)}</b> ${e.retour ? `a signalé · <b>${esc(byId("chantiers", e.retour.chantierId)?.nom || "")}</b>${retourHTML(e.retour, true)}` : e.txt}${e.photo ? `<img class="rph" src="${e.photo}" alt="Photo du chantier" data-act="zoomPh">` : ""}${e.sig ? `<img class="fsig" src="${e.sig}" alt="Signature du client">` : ""}</div></li>`).join("")}</ol>` : `<p class="mut">Les pointages, photos, fins d'intervention et signalements des équipes apparaîtront ici.</p>`}
  </section>`;
}
async function repondreRetour(r) {
  const v = await formModal("Répondre à l'équipe", [{ k: "reponse", label: "Votre réponse (visible sur le téléphone de l'équipe)", type: "textarea", req: true }, { k: "regle", label: "Marquer comme réglé", type: "checkbox", def: true }], { reponse: r.reponse });
  if (!v) return;
  r.reponse = v.reponse; if (v.regle) { r.statut = "traite"; r.traiteLe = new Date().toISOString(); }
  toast("Réponse envoyée"); rerender();
}
const kpi = (l, v, s, href) => `<${href ? `a href="${href}"` : "div"} class="kpi"><span>${esc(l)}</span><b>${v}</b><small>${s}</small></${href ? "a" : "div"}>`;
function interRow(i) {
  const ch = chantierOf(i), eq = byId("equipes", i.equipeId);
  return `<li><span class="dot" style="background:${eq?.couleur || "var(--mut)"}"></span><div><b>${esc(ch?.nom || i.libelle)}</b><small>${esc(i.libelle)} · ${esc(eq?.nom || "Sans équipe")} · ${num(i.duree, 1)} h</small></div>${badge(i.statut)}</li>`;
}
function relanceFacture(f) {
  const c = clientOf(f);
  const s = db.settings;
  const body = `Bonjour,\n\nSauf erreur de notre part, la facture ${f.numero} du ${fdate(f.date)}, d'un montant de ${eur(resteDu(f))} TTC, arrivée à échéance le ${fdate(f.echeance)}, reste impayée.\n\nNous vous remercions de bien vouloir procéder à son règlement${s.iban ? ` par virement sur le compte ${s.iban}` : ""}.\n\nSi votre paiement a été envoyé entre-temps, merci de ne pas tenir compte de ce message.\n\nCordialement,\n${s.societe}\n${s.tel}`;
  f.relances = (f.relances || []).concat(today());
  save();
  location.href = `mailto:${encodeURIComponent(c?.email || "")}?subject=${encodeURIComponent("Relance facture " + f.numero)}&body=${encodeURIComponent(body)}`;
  toast("Relance préparée dans votre messagerie");
}

function caChart() {
  const now = parseISO(today());
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    const v = db.factures.filter(f => f.statut !== "brouillon" && f.date.startsWith(ym)).reduce((s, f) => s + factureCA(f), 0);
    months.push({ ym, label: MOIS[d.getMonth()].slice(0, 3) + ".", full: `${MOIS[d.getMonth()]} ${d.getFullYear()}`, v });
  }
  const max = Math.max(1, ...months.map(m => m.v));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const W = 720, H = 240, L = 56, B = 26, T = 10, R = 8;
  const pw = W - L - R, ph = H - B - T, bw = pw / 12;
  let grid = "";
  for (let v = 0; v <= top; v += step) {
    const y = T + ph - v / top * ph;
    grid += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="gl"/><text x="${L - 8}" y="${y + 4}" class="ax" text-anchor="end">${v >= 1000 ? num(v / 1000, 1) + " k" : num(v, 0)}</text>`;
  }
  const bars = months.map((m, i) => {
    const hgt = m.v / top * ph, x = L + i * bw + 3, w = bw - 6, y = T + ph - hgt;
    const r = Math.min(4, hgt, w / 2);
    const path = hgt > 0 ? `M${x},${T + ph}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${T + ph}Z` : "";
    return `<g class="bar" data-tip="${esc(m.full)} : ${esc(eur(m.v))} HT"><rect x="${L + i * bw}" y="${T}" width="${bw}" height="${ph}" fill="transparent"/>${path ? `<path d="${path}" class="${i === 11 ? "cur" : ""}"/>` : ""}<text x="${L + i * bw + bw / 2}" y="${H - 6}" class="ax" text-anchor="middle">${m.label}</text></g>`;
  }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chiffre d'affaires facturé hors taxes par mois sur 12 mois">${grid}<line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" class="base"/>${bars}</svg>
  <details class="tbl"><summary>Voir les chiffres</summary><table class="t"><thead><tr><th>Mois</th><th class="r">CA HT</th></tr></thead><tbody>${months.map(m => `<tr><td>${m.full}</td><td class="r">${eur(m.v)}</td></tr>`).join("")}</tbody></table></details>`;
}
function niceStep(max) { const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), n = raw / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
function bindChart(root) {
  const tip = $("#tip");
  root.querySelectorAll("[data-tip]").forEach(g => {
    g.addEventListener("pointerenter", e => { tip.textContent = g.dataset.tip; tip.classList.add("on"); g.classList.add("hov"); });
    g.addEventListener("pointermove", e => { tip.style.left = e.clientX + "px"; tip.style.top = e.clientY - 12 + "px"; });
    g.addEventListener("pointerleave", () => { tip.classList.remove("on"); g.classList.remove("hov"); });
  });
}

/* ======================= Planning ======================= */
let planWeek = null;
function viewPlanning(root) {
  planWeek = planWeek || mondayOf(today());
  const days = [0, 1, 2, 3, 4, 5].map(i => addDays(planWeek, i));
  const rows = [...db.equipes, { id: "", nom: "Sans équipe", couleur: "#8a8f87" }];
  const ints = db.interventions.filter(i => i.date >= days[0] && i.date <= days[5]).sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99));
  const end = days[5];
  const pluies = alertesPluie(days[0], days[5]);
  const card = i => {
    const ch = chantierOf(i), eq = byId("equipes", i.equipeId);
    return `<button class="ev ${i.statut}" data-act="editInt" data-id="${i.id}" style="--c:${eq?.couleur || "#8a8f87"}"><b>${esc(ch?.nom || i.libelle)}</b><small>${esc(i.libelle)} · ${num(i.duree, 1)} h</small>${i.contratId ? `<i title="Contrat d'entretien">${ICON.repeat}</i>` : ""}</button>`;
  };
  const sub = `Semaine du ${parseISO(days[0]).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} au ${parseISO(end).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;
  root.innerHTML = head("Planning", sub, `<div class="seg"><button class="btn" data-act="prev" aria-label="Semaine précédente">${ICON.left}</button><button class="btn" data-act="now">Cette semaine</button><button class="btn" data-act="next" aria-label="Semaine suivante">${ICON.right}</button></div>${btn("add", "Intervention", "plus", "primary")}`) + `
  ${pluies.map(a => `<div class="banner warn">${meteoIcon(a.m.code)}<div><b>Pluie annoncée ${fdateLong(a.d)}</b> : ${num(a.m.mm, 0)} mm, ${a.m.prob} % de risque. ${a.ints.length} intervention(s) prévue(s).</div><div class="acts">${btn("rain", "Reporter et prévenir les clients", "rain").replace('data-act="rain"', `data-act="rain" data-id="${a.d}"`)}</div></div>`).join("")}
  <div class="plan" style="--rows:${rows.length}">
    <div class="pc corner"></div>
    ${days.map(d => { const rain = db.intemperies.includes(d); return `<div class="pc dh ${d === today() ? "today" : ""} ${rain ? "rain" : ""}"><span>${JOURS[(parseISO(d).getDay() + 6) % 7]} ${parseISO(d).getDate()}${meteoBadge(d)}${(() => { const ab = db.absences.filter(a => a.du <= d && a.au >= d); return ab.length ? `<small class="absd" title="${esc(ab.map(a => byId("employes", a.employeId)?.nom + " : " + a.motif).join(", "))}">${ab.length} absent${ab.length > 1 ? "s" : ""}</small>` : ""; })()}</span><button class="ib sm" data-act="tour" data-id="${d}" aria-label="Optimiser la tournée" title="Optimiser la tournée">${ICON.map}</button><button class="ib sm ${rain ? "on" : ""}" data-act="rain" data-id="${d}" aria-label="${rain ? "Retirer l'intempérie" : "Marquer une intempérie"}" title="${rain ? "Intempérie : cliquer pour retirer" : "Marquer une intempérie"}">${ICON.rain}</button></div>`; }).join("")}
    ${rows.map(r => `<div class="pc rh"><span class="dot" style="background:${r.couleur}"></span>${esc(r.nom)}</div>${days.map(d => `<div class="pc cell ${db.intemperies.includes(d) ? "rain" : ""}" data-day="${d}" data-eq="${r.id}">${ints.filter(i => i.date === d && (i.equipeId || "") === r.id).map(card).join("")}<button class="addc" data-act="addAt" data-id="${d}|${r.id}" aria-label="Ajouter le ${fdate(d)}">${ICON.plus}</button></div>`).join("")}`).join("")}
  </div>
  <div class="plan-m">
    ${days.map(d => { const di = ints.filter(i => i.date === d); return `<section class="card dropday" data-day="${d}"><div class="ch"><h2>${fdateLong(d)} ${meteoBadge(d)}</h2><span class="acts0">${di.length > 1 ? `<button class="ib sm" data-act="tour" data-id="${d}" aria-label="Optimiser la tournée">${ICON.map}</button>` : ""}<button class="ib sm ${db.intemperies.includes(d) ? "on" : ""}" data-act="rain" data-id="${d}" aria-label="Intempérie">${ICON.rain}</button></span></div>${di.length ? di.map(card).join("") : `<p class="mut">Rien de prévu.</p>`}</section>`; }).join("")}
  </div>
  <p class="hint">Pour déplacer une intervention, faites-la glisser vers un autre jour${"ontouchstart" in window ? " : appui long dessus, puis glissez le doigt" : " ou une autre équipe"}. Le nuage marque un jour d'intempérie et propose de reporter les interventions.</p>`;
  on(root, {
    prev: () => { planWeek = addDays(planWeek, -7); render(); },
    next: () => { planWeek = addDays(planWeek, 7); render(); },
    now: () => { planWeek = mondayOf(today()); render(); },
    add: () => editIntervention(null, { date: today() }),
    addAt: id => { const [d, e] = id.split("|"); editIntervention(null, { date: d, equipeId: e }); },
    editInt: id => editIntervention(byId("interventions", id)),
    rain: d => toggleRain(d),
    tour: d => tournee(d)
  });
  planDrag(root);
}
// Glisser-déposer du planning, à la souris et au doigt (appui long sur téléphone).
function planDrag(root) {
  const target = (x, y) => document.elementFromPoint(x, y)?.closest(".cell[data-day], .dropday[data-day]");
  let st = null;
  const clear = () => document.querySelectorAll(".plan .over, .plan-m .over").forEach(c => c.classList.remove("over"));
  const begin = () => {
    st.on = true;
    const r = st.b.getBoundingClientRect();
    st.dx = st.x - r.left; st.dy = st.y - r.top;
    st.ghost = st.b.cloneNode(true); st.ghost.classList.add("ev-ghost"); st.ghost.style.width = r.width + "px";
    document.body.append(st.ghost); st.b.classList.add("drag");
    navigator.vibrate?.(25);
    move(st.x, st.y);
    // Défilement automatique près des bords (au-dessus de la barre d'onglets en bas)
    const tabs = document.getElementById("tabs"), bottom = () => { const r = tabs?.getBoundingClientRect(); return r && r.height && getComputedStyle(tabs).display !== "none" ? r.top : innerHeight; };
    const loop = () => { if (!st?.on) return; const m = 80, y = st.cy, b = bottom(); const sp = y < m ? -14 : y > b - m ? 14 : 0; if (sp) { scrollBy(0, sp); move(st.cx, st.cy); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  };
  const move = (x, y) => {
    st.cx = x; st.cy = y;
    st.ghost.style.transform = `translate(${x - st.dx}px, ${y - st.dy}px)`;
    const c = target(x, y); clear(); if (c) c.classList.add("over");
  };
  const end = (x, y, cancel) => {
    const s = st; st = null; clearTimeout(s.timer); if (!s.on) return;
    s.ghost.remove(); s.b.classList.remove("drag"); clear();
    // le clic qui suit un glisser ne doit pas ouvrir la fiche
    const swallow = e => { e.stopPropagation(); e.preventDefault(); };
    document.addEventListener("click", swallow, true); setTimeout(() => document.removeEventListener("click", swallow, true), 400);
    if (cancel) return;
    const c = target(x, y), it = byId("interventions", s.id);
    if (!c || !it) return;
    const eq = c.dataset.eq !== undefined ? c.dataset.eq : it.equipeId;
    if (it.date === c.dataset.day && (it.equipeId || "") === eq) return;
    it.date = c.dataset.day; it.equipeId = eq;
    rerender(); toast("Intervention déplacée au " + fdateLong(it.date));
  };
  // Souris
  root.addEventListener("mousedown", e => {
    const b = e.target.closest(".ev"); if (!b || e.button) return;
    st = { b, id: b.dataset.id, x: e.clientX, y: e.clientY, on: false };
    const mm = ev => { if (!st) return; if (!st.on && Math.hypot(ev.clientX - st.x, ev.clientY - st.y) > 6) begin(); if (st.on) { ev.preventDefault(); move(ev.clientX, ev.clientY); } };
    const mu = ev => { document.removeEventListener("mousemove", mm); document.removeEventListener("mouseup", mu); if (st) end(ev.clientX, ev.clientY); };
    document.addEventListener("mousemove", mm); document.addEventListener("mouseup", mu);
  });
  // Doigt : appui long de 0,35 s, puis on glisse
  root.addEventListener("touchstart", e => {
    const b = e.target.closest(".ev"); if (!b || e.touches.length > 1) return;
    const t = e.touches[0];
    st = { b, id: b.dataset.id, x: t.clientX, y: t.clientY, on: false };
    st.timer = setTimeout(() => { if (st && !st.on) begin(); }, 350);
    const tm = ev => {
      if (!st) return; const p = ev.touches[0];
      if (!st.on) { if (Math.hypot(p.clientX - st.x, p.clientY - st.y) > 10) { clearTimeout(st.timer); stop(); st = null; } return; }
      ev.preventDefault(); move(p.clientX, p.clientY);
    };
    const te = ev => { stop(); if (!st) return; const p = ev.changedTouches[0]; end(p.clientX, p.clientY, ev.type === "touchcancel"); };
    const stop = () => { document.removeEventListener("touchmove", tm); document.removeEventListener("touchend", te); document.removeEventListener("touchcancel", te); };
    document.addEventListener("touchmove", tm, { passive: false }); document.addEventListener("touchend", te); document.addEventListener("touchcancel", te);
  }, { passive: true });
  root.addEventListener("contextmenu", e => { if (e.target.closest(".ev")) e.preventDefault(); });
}
async function toggleRain(d) {
  const i = db.intemperies.indexOf(d);
  if (i >= 0) { db.intemperies.splice(i, 1); return rerender(); }
  db.intemperies.push(d);
  const prevus = db.interventions.filter(x => x.date === d && x.statut === "prevu");
  if (prevus.length && await confirmBox("Intempérie le " + fdate(d), `Reporter les ${prevus.length} intervention(s) prévue(s) ce jour au prochain jour ouvré sans intempérie ?`, "Reporter")) {
    let nd = nextWorkday(d);
    for (let k = 0; k < 10 && pluieForte(meteo()?.[nd]); k++) nd = nextWorkday(nd);
    prevus.forEach(x => { x.date = nd; x.notes = (x.notes ? x.notes + "\n" : "") + `Reporté du ${fdate(d)} (intempérie)`; });
    toast(`Reporté au ${fdateLong(nd)}`);
    rerender();
    return prevenirClients(prevus, d, nd);
  }
  rerender();
}
const chantierOptions = () => [["", "— Aucun —"], ...db.chantiers.filter(c => c.statut !== "termine").map(c => [c.id, `${c.nom} (${clientName(clientOf(c))})`])];
const equipeOptions = () => [["", "Sans équipe"], ...db.equipes.map(e => [e.id, e.nom])];
async function editIntervention(it, defaults = {}) {
  const fields = [
    { k: "chantierId", label: "Chantier", type: "select", options: chantierOptions(), full: true },
    { k: "libelle", label: "Travaux à faire", req: true, full: true, ph: "Ex. : taille des haies" },
    { k: "date", label: "Date", type: "date", req: true },
    { k: "duree", label: "Durée prévue (heures)", type: "number", def: 7 },
    { k: "equipeId", label: "Équipe", type: "select", options: equipeOptions() },
    { k: "statut", label: "État", type: "select", options: [["prevu", "Prévu"], ["fait", "Fait"], ["annule", "Annulé"]], def: "prevu" },
    { k: "notes", label: "Consignes pour l'équipe", type: "textarea", full: true }
  ];
  if (it && !it.chantierId) fields[0].options = chantierOptions();
  if (it?.chantierId && !fields[0].options.some(o => o[0] === it.chantierId)) fields[0].options.push([it.chantierId, chantierOf(it)?.nom || "?"]);
  let postes = (it?.lignes || []).slice();
  const chId = it?.chantierId || defaults.chantierId;
  const extra = (chId ? postesHTML(chId, postes) : "") + (it && (it.photos?.length || it.signature || it.pointages?.length) ? `<div class="fld full"><label>Retour du terrain</label>${interRecap(it)}</div>` : "") +
    (it ? `<div class="fld full acts">${it.statut === "fait" ? `<button type="button" class="btn" data-bon>${ICON.print}<span>Bon d'intervention</span></button><button type="button" class="btn" data-cr>${ICON.mail}<span>Compte rendu au client</span></button>` : ""}<button type="button" class="btn" data-phyto>Traitement phyto</button><button type="button" class="btn" data-dech>Déchets verts</button></div>` : "");
  if (it) setTimeout(() => {
    const w = modal.current; if (!w) return;
    w.querySelector("[data-bon]")?.addEventListener("click", () => printBon(it));
    w.querySelector("[data-cr]")?.addEventListener("click", () => envoyerCompteRendu(it));
    w.querySelector("[data-phyto]")?.addEventListener("click", () => saisirTraitement(it));
    w.querySelector("[data-dech]")?.addEventListener("click", () => saisirDechets(it));
  }, 0);
  setTimeout(() => modal.current?.querySelector(".postes")?.addEventListener("change", e => { const id = e.target.dataset.poste; if (!id) return; postes = postes.filter(x => x !== id); if (e.target.checked) postes.push(id); }), 0);
  const r = await formModal(it ? "Intervention" : "Nouvelle intervention", fields, it || defaults, {
    extra, onDelete: it ? () => { db.interventions = db.interventions.filter(x => x !== it); rerender(); } : null
  });
  if (!r) return;
  r.lignes = postes;
  let x = it;
  if (it) Object.assign(it, r); else db.interventions.push(x = Object.assign({ id: uid(), photos: [], pointages: [] }, r));
  const g = creerGaranties(x); if (g) toast(`${g} garantie(s) de reprise ouverte(s)`);
  rerender();
}
function interRecap(it) {
  const h = (it.pointages || []).map(p => { const e = byId("employes", p.employeId); return `${esc(e?.nom || "?")} : ${p.fin ? num(hoursOf(p), 2) + " h" : "en cours"}`; }).join("<br>");
  return `<div class="recap">${h ? `<p>${h}</p>` : ""}${it.photos?.length ? `<div class="thumbs">${it.photos.map(p => `<img src="${p.data}" alt="Photo du ${fdate(p.date)}">`).join("")}</div>` : ""}${it.signature ? `<p class="mut">Signé par le client${it.signataire ? " (" + esc(it.signataire) + ")" : ""} :</p><img class="sig" src="${it.signature}" alt="Signature du client">` : ""}</div>`;
}
const hoursOf = p => p.fin ? (new Date(p.fin) - new Date(p.debut)) / 3600000 : 0;

/* ======================= Mode terrain ======================= */
let terrainDay = null;
function viewTerrain(root) {
  const moiId = localStorage.getItem("seve-moi");
  const moi = byId("employes", moiId);
  if (!moi) {
    root.innerHTML = head("Mode terrain", "Pour les équipes sur les chantiers") + `<section class="card"><h2>Qui êtes-vous ?</h2><p class="mut">Choisissez votre nom une fois. Le téléphone s'en souviendra.</p>
      ${db.employes.length ? `<div class="pick">${db.employes.map(e => `<button class="btn big" data-act="me" data-id="${e.id}">${esc(e.nom)}<small>${esc(byId("equipes", e.equipeId)?.nom || "")}</small></button>`).join("")}</div>` : `<p>Ajoutez d'abord les salariés dans <a href="#/equipe">Équipes</a>.</p>`}</section>`;
    on(root, { me: id => { localStorage.setItem("seve-moi", id); render(); } });
    return;
  }
  const day = terrainDay || today();
  const list = db.interventions.filter(i => i.date === day && i.statut !== "annule" && (i.equipeId === moi.equipeId || !i.equipeId)).sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99));
  const running = db.interventions.flatMap(i => (i.pointages || []).filter(p => p.employeId === moi.id && !p.fin).map(p => ({ i, p })))[0];
  const mon = mondayOf(today());
  const weekH = db.interventions.filter(i => i.date >= mon).flatMap(i => i.pointages || []).filter(p => p.employeId === moi.id).reduce((s, p) => s + hoursOf(p), 0);
  root.innerHTML = head(`Bonjour ${moi.nom.split(" ")[0]}`, `${esc(byId("equipes", moi.equipeId)?.nom || "")} · ${num(weekH, 1)} h pointées cette semaine`, `<button class="btn ghost sm" data-act="swap">Changer de personne</button>`) + `
  <div class="daysw">
    <button class="btn" data-act="dprev" aria-label="Jour précédent">${ICON.left}</button>
    <b>${day === today() ? "Aujourd'hui" : fdateLong(day)}</b>
    <button class="btn" data-act="dnext" aria-label="Jour suivant">${ICON.right}</button>
  </div>
  ${running ? `<div class="running">${ICON.play}<div><b>Pointage en cours</b><small>${esc(chantierOf(running.i)?.nom || running.i.libelle)} depuis ${new Date(running.p.debut).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</small></div><button class="btn danger" data-act="stop" data-id="${running.i.id}">${ICON.stop}<span>Arrêter</span></button></div>` : ""}
  ${list.length ? list.map(i => terrainCard(i, moi, running)).join("") : empty("Aucune intervention prévue pour votre équipe ce jour-là.")}`;
  on(root, {
    swap: () => { localStorage.removeItem("seve-moi"); render(); },
    dprev: () => { terrainDay = addDays(day, -1); render(); },
    dnext: () => { terrainDay = addDays(day, 1); render(); },
    start: id => {
      if (running) running.p.fin = new Date().toISOString();
      const it = byId("interventions", id);
      it.pointages = it.pointages || [];
      it.pointages.push({ id: uid(), employeId: moi.id, debut: new Date().toISOString(), fin: null });
      toast("Pointage démarré"); rerender();
    },
    stop: id => {
      const it = byId("interventions", id);
      const p = it.pointages.find(p => p.employeId === moi.id && !p.fin);
      if (p) p.fin = new Date().toISOString();
      toast(`Pointage arrêté : ${num(hoursOf(p), 2)} h`); rerender();
    },
    photo: id => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/*"; inp.capture = "environment"; inp.multiple = true;
      inp.onchange = async () => {
        const it = byId("interventions", id);
        for (const f of inp.files) {
          const data = await readPhoto(f);
          const ph = { id: uid(), data, date: today(), at: new Date().toISOString(), auteur: moi.nom, employeId: moi.id };
          it.photos.push(ph);
          const ch = chantierOf(it); if (ch) ch.photos.push(Object.assign({}, ph, { legende: it.libelle }));
        }
        toast("Photo ajoutée"); rerender();
      };
      inp.click();
    },
    note: async id => {
      const it = byId("interventions", id);
      const r = await formModal("Note de chantier", [{ k: "notes", label: "Ce qui a été fait, ce qui reste, le matériel à prévoir…", type: "textarea", rows: 6 }], it);
      if (r) { it.notes = r.notes; rerender(); }
    },
    finish: id => finishIntervention(byId("interventions", id), moi),
    signaler: id => signaler(byId("interventions", id), moi),
    phyto: id => saisirTraitement(byId("interventions", id), moi.id),
    dech: id => saisirDechets(byId("interventions", id)),
    cr: id => envoyerCompteRendu(byId("interventions", id))
  });
}
function terrainCard(i, moi, running) {
  const ch = chantierOf(i), cl = clientOf(ch);
  const mine = running && running.i.id === i.id;
  const hours = (i.pointages || []).reduce((s, p) => s + hoursOf(p), 0);
  return `<article class="card tcard ${i.statut}">
    <div class="ch"><h2>${esc(ch?.nom || i.libelle)}</h2>${badge(i.statut)}</div>
    <p class="big">${esc(i.libelle)}</p>
    ${ch ? `<p class="mut">${esc(clientName(cl))} · ${esc(fullAddr(ch))}</p>` : ""}
    ${ch?.notes ? `<p class="note">${esc(ch.notes)}</p>` : ""}
    ${i.notes ? `<p class="note">${esc(i.notes).replace(/\n/g, "<br>")}</p>` : ""}
    <div class="acts">
      ${ch ? `<a class="btn" href="${mapLink(ch)}" target="_blank" rel="noopener">${ICON.map}<span>Itinéraire</span></a>` : ""}
      ${cl?.tel ? `<a class="btn" href="tel:${esc(cl.tel.replace(/\s/g, ""))}">${ICON.call}<span>Appeler</span></a>` : ""}
      ${mine ? `<button class="btn danger" data-act="stop" data-id="${i.id}">${ICON.stop}<span>Arrêter</span></button>` : `<button class="btn primary" data-act="start" data-id="${i.id}">${ICON.play}<span>Pointer</span></button>`}
      <button class="btn" data-act="photo" data-id="${i.id}">${ICON.cam}<span>Photo</span></button>
      <button class="btn" data-act="note" data-id="${i.id}">${ICON.quote}<span>Note</span></button>
      <button class="btn warn" data-act="signaler" data-id="${i.id}">${ICON.mail}<span>Signaler au bureau</span></button>
      <button class="btn" data-act="phyto" data-id="${i.id}">Traitement</button>
      <button class="btn" data-act="dech" data-id="${i.id}">Déchets verts</button>
      ${i.statut === "fait" ? `<button class="btn" data-act="cr" data-id="${i.id}">${ICON.mail}<span>Compte rendu</span></button>` : ""}
      ${i.statut !== "fait" ? `<button class="btn ok" data-act="finish" data-id="${i.id}">${ICON.sign}<span>Terminer et faire signer</span></button>` : ""}
    </div>
    ${hours || i.photos?.length ? `<p class="mut sm">${num(hours, 1)} h pointées · ${i.photos?.length || 0} photo(s)</p>` : ""}
    ${i.photos?.length ? `<div class="thumbs">${i.photos.slice(-6).map(p => `<img src="${p.data}" alt="Photo">`).join("")}</div>` : ""}
    ${(() => { const rs = db.retours.filter(r => r.chantierId === i.chantierId && r.at >= addDays(today(), -7)).sort((a, b) => b.at.localeCompare(a.at)); return rs.length ? `<div class="rlist"><p class="mut sm">Signalements de la semaine sur ce chantier</p>${rs.map(r => retourHTML(r, false)).join("")}</div>` : ""; })()}
  </article>`;
}
async function signaler(it, moi) {
  let photo = null;
  const p = modal("Signaler au bureau", `<form class="grid2" onsubmit="return false">
    <div class="fld full"><label>De quoi s'agit-il ?</label><div class="rtypes">${Object.entries(RETOUR_TYPES).map(([k, [l, c, h]], n) => `<label class="rtype"><input type="radio" name="type" value="${k}" ${n === 0 ? "checked" : ""}><span><b>${l}</b><small>${h}</small></span></label>`).join("")}</div></div>
    ${fieldHTML({ k: "texte", label: "Message", type: "textarea", rows: 4, req: true, full: true })}
    <div class="fld full"><button type="button" class="btn" data-ph>${ICON.cam}<span>Joindre une photo</span></button><img class="rph" hidden alt="Photo jointe"></div>
  </form>`, { actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Envoyer au bureau", cls: "primary", value: w => { const f = w.querySelector("form"); if (!f.reportValidity()) return false; return { type: f.type.value, texte: f.texte.value.trim() }; } }] });
  const w = modal.current;
  w.querySelector("[data-ph]").addEventListener("click", () => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.capture = "environment";
    inp.onchange = async () => { photo = await readPhoto(inp.files[0]); const img = w.querySelector("img.rph"); img.src = photo; img.hidden = false; };
    inp.click();
  });
  const r = await p;
  if (!r) return;
  db.retours.push({ id: uid(), at: new Date().toISOString(), employeId: moi.id, chantierId: it.chantierId, interventionId: it.id, type: r.type, texte: r.texte, photo, statut: "ouvert", reponse: "" });
  toast("Envoyé au bureau"); rerender();
}
async function finishIntervention(it, moi) {
  setTimeout(() => sigPad($(".sigpad")), 0);
  const r = await modal("Fin d'intervention", `<form class="grid2" onsubmit="return false">
    ${fieldHTML({ k: "signataire", label: "Nom du client présent (facultatif)", full: true })}
    <div class="fld full"><label>Signature du client</label><canvas class="sigpad" width="600" height="220" aria-label="Zone de signature"></canvas><button type="button" class="btn sm ghost" data-clear>Effacer</button><small>Si le client est absent, laissez vide.</small></div>
  </form>`, { actions: [{ label: "Annuler", cls: "ghost", value: () => null }, { label: "Valider", cls: "primary", value: w => ({ signataire: w.querySelector('[name="signataire"]').value, sig: w.querySelector("canvas").dataset.drawn ? w.querySelector("canvas").toDataURL("image/png") : null }) }] });
  if (!r) return;
  (it.pointages || []).forEach(p => { if (!p.fin && p.employeId === moi.id) p.fin = new Date().toISOString(); });
  it.statut = "fait"; it.signataire = r.signataire; if (r.sig) it.signature = r.sig;
  it.termineLe = new Date().toISOString(); it.termineePar = moi.id;
  creerGaranties(it);
  toast("Intervention terminée"); rerender();
}
function sigPad(c) {
  if (!c) return;
  const g = c.getContext("2d");
  g.lineWidth = 2.5; g.lineCap = "round"; g.strokeStyle = "#1b2a1f";
  let down = false;
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.addEventListener("pointerdown", e => { down = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...pos(e)); });
  c.addEventListener("pointermove", e => { if (!down) return; g.lineTo(...pos(e)); g.stroke(); c.dataset.drawn = "1"; });
  c.addEventListener("pointerup", () => down = false);
  c.parentElement.querySelector("[data-clear]").addEventListener("click", () => { g.clearRect(0, 0, c.width, c.height); delete c.dataset.drawn; });
}

/* ======================= Démarrage ======================= */
// Une zone principale neuve à chaque affichage : les écouteurs de la page précédente disparaissent avec elle.
function freshMain() { document.activeElement?.blur?.(); const old = $("#main"), n = old.cloneNode(false); old.replaceWith(n); return n; }
function welcome() {
  freshMain();
  $("#main").innerHTML = `<section class="welcome">${LOGO}<h1>Bienvenue dans Sève</h1>
    <p>Devis, factures, planning des équipes et contrats d'entretien, pensés pour les paysagistes.</p>
    <div class="acts"><button class="btn primary big" data-act="demo">Découvrir avec des données d'exemple</button><button class="btn big" data-act="blank">Commencer avec mon entreprise</button></div>
    <p class="mut sm">Vos données restent sur cet appareil. Vous pourrez repartir de zéro à tout moment dans Réglages.</p></section>`;
  on($("#main"), {
    demo: () => { db = seedDemo(); localStorage.removeItem("seve-moi"); save(); go("dashboard"); render(); toast("Données d'exemple chargées"); },
    blank: () => { db.catalogue = defaultCatalogue(); db.started = true; save(); go("reglages"); render(); toast("Renseignez les informations de votre entreprise"); }
  });
}

const VIEWS = {
  dashboard: viewDashboard, planning: viewPlanning, terrain: viewTerrain,
  clients: viewClients, client: viewClient, chantiers: viewChantiers, chantier: viewChantier,
  devis: viewDevisList, devisEdit: viewDevisEdit, factures: viewFactures, facture: viewFacture, attestations: viewAttestations,
  contrats: viewContrats, catalogue: viewCatalogue, equipe: viewEquipe, reglages: viewReglages,
  commander: viewCommander, assistant: viewAssistant, tarifs: viewTarifs, vegetaux: viewVegetaux, charge: viewCharge, previsionnel: viewPrevisionnel, achats: viewAchats, commande: viewCommande, materiel: viewMateriel, heures: viewHeures, stats: viewStats,
  temps: viewTemps, registres: viewRegistres, suivi: viewSuivi
};

// Lien « …/Seve/#import=… » : reprend des devis d'un autre outil. Les données sont dans le lien lui-même
// (après le #, jamais envoyé au serveur). Un devis déjà présent (même numéro) n'est pas recréé :
// sa pastille et son secteur sont mis à jour.
// Lien « …/Seve/#fournisseurs=… » : reprend la liste des fournisseurs de l'entreprise (données dans le lien, jamais envoyées au serveur).
async function lireLien(data) {
  const bin = Uint8Array.from(atob(data.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
}
async function importFournisseurs(data) {
  history.replaceState(null, "", location.pathname + "#/achats");
  try {
    const rows = await lireLien(data), norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
    let ajout = 0, maj = 0;
    for (const [nom, email, tel, cat] of rows) {
      const keys = String(cat || "").split(",").filter(k => FAM[k]);
      const categorie = keys.length ? keys.map(k => FAM[k].nom).join(", ") : cat || "";
      const ex = db.fournisseurs.find(x => norm(x.nom) === norm(nom));
      if (ex) { ex.email = ex.email || email; ex.tel = ex.tel || tel; ex.familles = keys; ex.categorie = categorie; maj++; }
      else { db.fournisseurs.push({ id: uid(), nom, email, tel, categorie, familles: keys, contact: "", adresse: "", notes: "" }); ajout++; }
    }
    db.started = true; achTab = "fournisseurs"; save();
    setTimeout(() => toast(ajout ? `${ajout} fournisseurs ajoutés${maj ? `, ${maj} mis à jour` : ""}` : `Tes ${maj} fournisseurs sont à jour`), 300);
  } catch (e) { setTimeout(() => toast("Ce lien de fournisseurs est incomplet ou abîmé."), 300); }
  return true;
}
async function importParLien() {
  const pa = location.hash.match(/^#parc=([A-Za-z0-9_-]+)$/);
  if (pa) return importParc(pa[1]);
  const px = location.hash.match(/^#prix=([A-Za-z0-9_-]+)$/);
  if (px) return importPrix(px[1]);
  const fr = location.hash.match(/^#fournisseurs=([A-Za-z0-9_-]+)$/);
  if (fr) return importFournisseurs(fr[1]);
  const m = location.hash.match(/^#import=([A-Za-z0-9_-]+)$/);
  if (!m) return false;
  history.replaceState(null, "", location.pathname + "#/suivi");
  try {
    const bin = Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const rows = JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
    const tva = +db.settings.tvaDefaut || 20, nouveaux = [];
    let maj = 0;
    for (const [numero, date, client, titre, ttc, pastille, type, rem] of rows) {
      const p = PAST[pastille] ? pastille : "Envoyé", secteur = SECTEURS.includes(type) ? type : devinerSecteur(titre);
      const ex = numero && db.devis.find(d => d.numero === numero);
      if (ex) {
        let chg = false;
        if (ex.pastille !== p || ex.secteur !== secteur) { ex.pastille = p; ex.statut = PAST[p].statut; ex.secteur = secteur; chg = true; }
        // Montant changé dans l'ancien logiciel : on le reprend, seulement pour un devis repris du suivi (une seule ligne au forfait).
        const l = ex.lignes.length === 1 && ex.lignes[0].unite === "forfait" ? ex.lignes[0] : null, pu = round2(ttc / (1 + (l?.tva ?? tva) / 100));
        if (l && ttc && Math.abs(l.pu - pu) > 0.01) { l.pu = pu; chg = true; }
        if (chg) maj++;
        continue;
      }
      nouveaux.push({ numero, date, client, objet: titre || "", statut: PAST[p].statut,
        lignes: [{ id: uid(), type: "ligne", libelle: titre || "Montant du devis (repris du suivi)", unite: "forfait", qte: 1, pu: round2(ttc / (1 + tva / 100)), tva, temps: 0, sap: false }],
        extra: { pastille: p, secteur, notes: rem || "" } });
    }
    if (!db.catalogue.length) db.catalogue = defaultCatalogue();
    db.started = true;
    const st = saveImported(nouveaux);
    save();
    setTimeout(() => toast([st.devis ? `${st.devis} devis ajoutés` : "", maj ? `${maj} mis à jour (pastilles, montants)` : "", st.clients ? `${st.clients} clients créés` : ""].filter(Boolean).join(", ") || "Tout était déjà à jour"), 300);
  } catch (e) { setTimeout(() => toast("Ce lien d'import est incomplet ou abîmé."), 300); }
  return true;
}

(async function start() {
  await loadDB();
  try { navigator.storage?.persist?.(); } catch { /* navigateur sans cette option */ }
  shell();
  window.addEventListener("hashchange", async () => { if (/^#(import|fournisseurs|prix|parc)=/.test(location.hash)) await importParLien(); render(); });
  const importe = await importParLien();
  // Une fois : remonte les prix trop bas avec les taux horaires enregistrés (1.15.2).
  if (!db.settings.recalage1160 && db.catalogue.some(c => +c.pa > 0)) { const n = rendreRentable(); db.settings.recalage1160 = db.settings.recalage1152 = true; save(); if (n) setTimeout(() => toast(`${n} prix remontés pour être rentable`), 800); }
  const vide = !db.started && !db.clients.length && !db.catalogue.length;
  // Lien « …/Seve/?demo » : ouvre directement l'appli avec les exemples, seulement si elle est vide (jamais sur vos données).
  if (importe) render();
  else if (/[?&]demo\b/.test(location.search)) {
    history.replaceState(null, "", location.pathname + (location.hash || "#/dashboard"));
    if (vide) { db = seedDemo(); save(); render(); toast("Données d'exemple chargées"); } else render();
  } else if (vide) welcome();
  else render();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    // Mise à jour automatique : on vérifie à chaque ouverture et on recharge dès qu'une nouvelle version est prête.
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
      reg.update().catch(() => {});
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadSW || reloaded || document.querySelector(".modal-bg")) return; // pas de rechargement pendant une saisie
      reloaded = true; location.reload();
    });
  }
})();

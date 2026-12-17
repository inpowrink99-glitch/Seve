// Sève — « À commander » : fournitures tirées des devis signés, et où les acheter autour de Montpellier.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

// Familles de fournitures. "re" repère la famille dans l'objet du devis ou le libellé d'une ligne.
const FAMILLES = [
  { k: "vegetaux", nom: "Végétaux", desc: "Arbres, arbustes, haies, vivaces, oliviers", c: "#2f7d4a",
    re: /plant|massif|vivace|v[ée]g[ée]talis|potager|jardini[èe]re|bambou|palmier|agrume|cr[ée]ation (d'|de |des )?(un |une |des |diff[ée]rents )?(espace|jardin|haie|massif)|alternative au gazon/i },
  { k: "gazon", nom: "Gazon naturel", desc: "Gazon en rouleau (placage), semences", c: "#5aa02c",
    re: /(gazon(?!\s*synth)|pelouse|engazonn|semis|placage)/i },
  { k: "synthetique", nom: "Gazon synthétique", desc: "Rouleaux, colle, bandes de jonction, sable de lestage", c: "#14a37f",
    re: /synth[ée]tique/i },
  { k: "terre", nom: "Terre et paillage", desc: "Terre végétale, compost, paillage, BRF, toile", c: "#8a5a2b",
    re: /terre v[ée]g[ée]tale|apport de terre|compost|paill|\bbrf\b|terreau|amendement|remise [àa] niveau|g[ée]otextile|toile/i },
  { k: "granulats", nom: "Granulats et pierres", desc: "Gravier, galets, sable, concassé, drainage, rochers", c: "#7c8591",
    re: /gravi|galet|\bsables?\b|concass|drain|roch|enroch|pierre|min[ée]ral|stabilis|all[ée]e|ardoise|calade/i },
  { k: "cloture", nom: "Clôtures et portails", desc: "Panneaux rigides, grillage, poteaux, brise-vue, portails", c: "#4b5563",
    re: /cl[ôo]ture|grillag|palissade|portail|portillon|brise[- ]?vue|ganivelle|\bgrilles?\b/i },
  { k: "maconnerie", nom: "Maçonnerie et dallage", desc: "Béton, parpaings, bordures, dalles, pavés", c: "#b45309",
    re: /\bmur(et|s)?\b|ma[çc]onn|b[ée]ton|dall|pav[ée]|bordure|terrasse(?!.*bois)|escalier|enrob[ée]|parpaing|enduit|rehausse/i },
  { k: "bois", nom: "Bois et aménagements", desc: "Terrasse bois, pergola, traverses, claustras", c: "#a16207",
    re: /terrasse (en )?bois|pergola|platelage|traverse|claustra|abri de jardin|bac en bois|bordure bois|composite|ombri[èe]re/i },
  { k: "arrosage", nom: "Arrosage", desc: "Goutte-à-goutte, tuyaux, programmateurs, électrovannes", c: "#2563a8",
    re: /arros|goutte|irrigation|programmateur|[ée]lectrovanne|asperseur|tuy[èe]re|filtre|point d'eau|r[ée]cup[ée]ration d'eau/i },
  { k: "eclairage", nom: "Éclairage", desc: "Spots, bornes, câbles, transformateurs", c: "#ca8a04",
    re: /[ée]clairage|luminaire|\bspots?\b|borne lumineuse/i }
];
const FAM = Object.fromEntries(FAMILLES.map(f => [f.k, f]));

// Fournisseurs autour de Montpellier repérés pour chaque famille.
// À vérifier avec eux : vente aux pros, remise, livraison sur chantier.
const carte = q => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
const FOURN_MTP = [
  { f: "vegetaux", nom: "Arbres et Plantes Montpellier", lieu: "Mauguio", info: "Pépinière, livraison et mise en place avec les paysagistes", site: "https://www.pepiniere-fcommefleurs.fr/pepinieres/34154-mauguio/bgidceffjafhdcahfebg.htm" },
  { f: "vegetaux", nom: "Florabora", lieu: "Lattes", info: "Pépinière de 6 000 m² : oliviers, méditerranéennes, agrumes, palmiers", site: "https://florabora.com/services-paysagiste-decorateur/pepiniere-montpellier-lattes/" },
  { f: "vegetaux", nom: "Pousse-Clanet Espaces Verts", lieu: "Lattes (Maurin)", info: "Pépinière et jardinerie, avenue Paysagère", site: "" },
  { f: "vegetaux", nom: "Sarivière", lieu: "Lattes (Maurin)", info: "Pépinière historique (depuis 1930)", site: "" },
  { f: "gazon", nom: "Plaqué Vert Gazons", lieu: "Saint-Thibéry", info: "Producteur de gazon en rouleau dans l'Hérault, livraison dans le département", site: "https://plaquevertgazons.com/" },
  { f: "gazon", nom: "Les Gazons Occitans", lieu: "Coufouleux (Tarn)", info: "Producteur, espace professionnels", site: "https://www.les-gazons-occitans.fr/professionnel/" },
  { f: "granulats", nom: "SOLAG (Sud Agrégats)", lieu: "Saint-Georges-d'Orques", info: "Granulats en vrac ou big bag, terre végétale, cailloux décoratifs, livraison chantier", site: "" },
  { f: "terre", nom: "SOLAG (Sud Agrégats)", lieu: "Saint-Georges-d'Orques", info: "Terre végétale en vrac ou big bag, livraison chantier", site: "" },
  { f: "granulats", nom: "Lafarge – granulats décoratifs Gard/Hérault", lieu: "Gard et Hérault", info: "Nuancier des graviers et galets décoratifs (Arteroc)", site: "https://www.lafarge.fr/sites/france/files/documents/nuancier_arteroc_gard_herault.pdf" },
  { f: "cloture", nom: "Agripal Clôtures", lieu: "Lattes (Maurin)", info: "Clôtures, 8 rue Lantissargues", site: "" },
  { f: "cloture", nom: "Clôture 34", lieu: "Montpellier", info: "Clôtures, portails et barrières", site: "" },
  { f: "maconnerie", nom: "Point.P", lieu: "Montpellier et alentours", info: "Négoce matériaux pros : béton, bordures, dallage", site: "https://www.pointp.fr/" },
  { f: "maconnerie", nom: "Union Matériaux", lieu: "Montpellier", info: "Négoce matériaux pour artisans", site: "" },
  { f: "bois", nom: "Point.P", lieu: "Montpellier et alentours", info: "Bois de terrasse, traverses", site: "https://www.pointp.fr/" },
  { f: "synthetique", nom: "Plaqué Vert Gazons", lieu: "Saint-Thibéry", info: "Demander s'ils font aussi le synthétique", site: "https://plaquevertgazons.com/" }
];
// Recherche sur la carte autour de Montpellier, toujours à jour, pour chaque famille.
const RECH_MTP = {
  vegetaux: "pépinière professionnelle près de Montpellier", gazon: "gazon en rouleau près de Montpellier", synthetique: "gazon synthétique professionnel Montpellier",
  terre: "terre végétale vrac près de Montpellier", granulats: "granulats gravier vrac près de Montpellier", cloture: "fournisseur clôture grillage rigide Montpellier",
  maconnerie: "négoce matériaux construction Montpellier", bois: "négoce bois terrasse Montpellier", arrosage: "fournitures arrosage automatique professionnel Montpellier",
  eclairage: "éclairage extérieur jardin professionnel Montpellier"
};

// Mes fournisseurs (ceux de l'entreprise) qui vendent une famille.
const normNom = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const fournFam = (x, k) => (x.familles || []).includes(k) || (x.categorie || "").includes(FAM[k].nom);
const mesFourn = k => db.fournisseurs.filter(x => fournFam(x, k)).sort((a, b) => a.nom.localeCompare(b.nom));
const premierTel = t => (String(t || "").match(/\+?\d[\d .]{7,}\d/) || [""])[0].replace(/[ .]/g, "");
// Ce qu'un devis demande comme fournitures : { fam: { lignes: [...], titre: bool } }
function fournituresDevis(d) {
  const out = {};
  const add = (k, l) => { (out[k] = out[k] || { lignes: [], parTitre: false }); if (l) out[k].lignes.push(l); else out[k].parTitre = true; };
  const lignes = (d.lignes || []).filter(l => l.type !== "titre" && !l.option);
  const detail = lignes.filter(l => l.unite !== "forfait" || +l.pa > 0);
  for (const l of detail) {
    const f = FAMILLES.find(f => f.re.test(l.libelle || ""));
    if (f) add(f.k, l);
  }
  if (!detail.length || !Object.keys(out).length) {
    const txt = `${d.objet || ""} ${lignes.map(l => l.libelle).join(" ")}`;
    if (!/^\s*$/.test(txt)) for (const f of FAMILLES) if (f.re.test(txt) && !(f.k === "gazon" && /synth[ée]tique/i.test(txt) && !/gazon naturel|pelouse/i.test(txt))) add(f.k);
  }
  return out;
}

const btnI = (act, label, icon, cls, id) => `<button class="btn ${cls}" data-act="${act}" data-id="${esc(String(id))}">${icon ? ICON[icon] : ""}<span>${esc(label)}</span></button>`;
const chipsG = (opts, cur, act) => `<div class="chips" role="tablist">${opts.map(([k, l]) => `<button role="tab" aria-selected="${k === cur}" class="chip ${k === cur ? "on" : ""}" data-act="${act}" data-id="${k}">${esc(l)}</button>`).join("")}</div>`;
let cmdQui = "signes", cmdPeriode = "3", cmdFam = "";
function devisACommander(qui = cmdQui, periode = cmdPeriode) {
  const depuis = periode === "tout" ? "" : addDays(today(), -31 * +periode);
  return db.devis.filter(d => (qui === "signes" ? d.statut === "accepte" : d.statut === "accepte" || pastilleOf(d) === "Va signer") && d.date >= depuis)
    .map(d => ({ d, f: fournituresDevis(d) })).filter(x => Object.keys(x.f).length);
}
const dejaCommande = (d, k) => d.commandeFam && d.commandeFam[k];

function viewCommander(root) {
  const items = devisACommander();
  const parFam = FAMILLES.map(f => {
    const tous = items.filter(x => x.f[f.k]);
    return { f, tous, reste: tous.filter(x => !dejaCommande(x.d, f.k)) };
  }).filter(x => x.tous.length);
  const nbReste = new Set(parFam.flatMap(x => x.reste.map(r => r.d.id))).size;
  const sel = parFam.find(x => x.f.k === cmdFam);
  root.innerHTML = head("À commander", nbReste ? `${nbReste} devis avec des fournitures pas encore commandées` : "Tout est commandé pour ces devis", btn("achats", "Mes commandes", "box")) + `
  <div class="toolbar">${chipsG([["signes", "Devis signés"], ["vasigner", "Signés + Va signer"]], cmdQui, "qui")}</div>
  <div class="toolbar">${chipsG([["1", "Dernier mois"], ["3", "3 derniers mois"], ["12", "12 derniers mois"], ["tout", "Tout"]], cmdPeriode, "per")}</div>
  ${sel ? familleDetail(sel) : `
  ${parFam.length ? `<div class="famgrid">${parFam.map(({ f, tous, reste }) => `<button class="card fam" data-act="fam" data-id="${f.k}" style="--fc:${f.c}"><span class="fdot"></span><b>${f.nom}</b><small>${f.desc}${mesFourn(f.k).length ? ` · ${mesFourn(f.k).length} de tes fournisseurs` : ""}</small><span class="fnum"><b>${reste.length}</b> devis à commander${tous.length > reste.length ? ` · ${tous.length - reste.length} déjà fait${tous.length - reste.length > 1 ? "s" : ""}` : ""}</span></button>`).join("")}</div>`
    : empty("Aucune fourniture repérée dans les devis de cette période. Élargis la période ou ajoute les devis « Va signer ».")}
  <p class="hint">Sève lit l'objet et les lignes de chaque devis pour repérer les fournitures. Pour tes devis repris de ton suivi, seul le titre est connu : les quantités sont à reprendre sur le devis.</p>`}`;
  rowLinks(root);
  on(root, {
    qui: k => { cmdQui = k; render(); }, per: k => { cmdPeriode = k; render(); },
    achats: () => go("achats"),
    fam: k => { cmdFam = k; render(); window.scrollTo(0, 0); },
    retour: () => { cmdFam = ""; render(); },
    fait: id => { const d = byId("devis", id); d.commandeFam = Object.assign({}, d.commandeFam, { [cmdFam]: today() }); save(); render(); toast("Marqué comme commandé"); },
    defait: id => { const d = byId("devis", id); if (d.commandeFam) delete d.commandeFam[cmdFam]; save(); render(); },
    addF: i => { const s = FOURN_MTP[+i]; let f = db.fournisseurs.find(x => x.nom === s.nom); if (!f) { f = { id: uid(), nom: s.nom, categorie: FAM[s.f].nom, contact: "", tel: "", email: "", adresse: s.lieu, notes: [s.info, s.site].filter(Boolean).join(" · ") }; db.fournisseurs.push(f); save(); } toast(`${s.nom} est dans tes fournisseurs`); render(); },
    cmd: () => creerCommande(sel), cmdF: id => creerCommande(sel, id), mesF: () => { achTab = "fournisseurs"; go("achats"); }
  });
}

function familleDetail({ f, tous, reste }) {
  const faits = tous.filter(x => dejaCommande(x.d, f.k));
  const qtes = {};
  for (const { d, f: ff } of reste) for (const l of ff[f.k].lignes) { const key = `${l.libelle}|${l.unite}`; qtes[key] = qtes[key] || { libelle: l.libelle, unite: l.unite, qte: 0 }; qtes[key].qte += +l.qte || 0; }
  const mes = mesFourn(f.k), nm = mes.map(x => normNom(x.nom));
  const fourn = FOURN_MTP.map((s, i) => ({ s, i })).filter(x => x.s.f === f.k && !nm.some(n => n && (normNom(x.s.nom).includes(n) || n.includes(normNom(x.s.nom)))));
  const row = ({ d, f: ff }, fait) => `<li><div><a href="#/devis/${d.id}"><b>${esc(d.numero)}</b></a> · ${esc(clientName(clientOf(d)))}<small>${esc(d.objet || "")}${ff[f.k].lignes.length ? ` — ${ff[f.k].lignes.map(l => `${num(l.qte)} ${esc(l.unite)} ${esc(l.libelle)}`).join(", ")}` : " — quantités : voir le devis"}</small><small>${fdate(d.date)} · ${eur(totals(d).ttc)} TTC${fait ? ` · commandé le ${fdate(d.commandeFam[f.k])}` : ""}</small></div>${fait ? btnI("defait", "Annuler", "", "ghost sm", d.id) : btnI("fait", "Commandé", "check", "sm", d.id)}</li>`;
  return `<div class="toolbar">${btn("retour", "Toutes les fournitures", "back", "ghost")}</div>
  <section class="card" style="--fc:${f.c}"><div class="ch"><h2><span class="fdot"></span> ${f.nom}</h2></div>
    <p class="mut">${f.desc}</p>
    ${Object.keys(qtes).length ? `<h3>Quantités à commander (devis détaillés)</h3><ul class="list">${Object.values(qtes).map(q => `<li><div><b>${num(q.qte)} ${esc(q.unite)}</b> ${esc(q.libelle)}</div></li>`).join("")}</ul>` : ""}
    <h3>${reste.length} devis à commander</h3>
    ${reste.length ? `<ul class="list cmdl">${reste.map(x => row(x, false)).join("")}</ul><div class="acts">${btn("cmd", "Préparer le bon de commande", "box", "primary")}</div>` : `<p class="mut">Tout est commandé.</p>`}
    ${faits.length ? `<details><summary>${faits.length} déjà commandé${faits.length > 1 ? "s" : ""}</summary><ul class="list cmdl">${faits.map(x => row(x, true)).join("")}</ul></details>` : ""}
  </section>
  <section class="card"><div class="ch"><h2>Mes fournisseurs · ${f.nom}</h2><a href="#/achats" class="lnk" data-act="mesF">Tous</a></div>
    ${mes.length ? `<ul class="list fournl">${mes.map(x => { const tel = premierTel(x.tel); return `<li><div><b>${esc(x.nom)}</b><small>${esc(x.tel || "")}${x.email ? `${x.tel ? " · " : ""}${esc(x.email)}` : ""}</small><span class="flinks">${tel ? `<a href="tel:${esc(tel)}">Appeler</a>` : ""}${x.email ? `<a href="mailto:${esc(x.email)}">E-mail</a>` : ""}<a href="${carte(x.nom + " Montpellier")}" target="_blank" rel="noopener">Sur la carte</a></span></div>${reste.length ? btnI("cmdF", "Commander ici", "box", "sm", x.id) : ""}</li>`; }).join("")}</ul>` : `<p class="mut">Aucun de tes fournisseurs n'est classé en « ${f.nom} ». Tu peux le préciser dans Achats → Fournisseurs.</p>`}
  </section>
  <section class="card"><div class="ch"><h2>${mes.length ? "Autres fournisseurs" : "Où l'acheter"} autour de Montpellier</h2></div>
    ${fourn.length ? `<ul class="list fournl">${fourn.map(({ s, i }) => { const deja = db.fournisseurs.some(x => x.nom === s.nom); return `<li><div><b>${esc(s.nom)}</b> · ${esc(s.lieu)}<small>${esc(s.info)}</small><span class="flinks">${s.site ? `<a href="${s.site}" target="_blank" rel="noopener">Site</a>` : ""}<a href="${carte(s.nom + " " + s.lieu)}" target="_blank" rel="noopener">Sur la carte</a></span></div>${deja ? `<span class="badge vert">Dans mes fournisseurs</span>` : btnI("addF", "Ajouter", "plus", "sm", i)}</li>`; }).join("")}</ul>` : ""}
    <p><a class="btn" href="${carte(RECH_MTP[f.k])}" target="_blank" rel="noopener">${ICON.map} Voir tous les fournisseurs autour de Montpellier</a></p>
    <p class="hint">Liste repérée sur internet : appelle avant pour vérifier qu'ils vendent aux pros, leur remise et s'ils livrent sur chantier.</p>
  </section>`;
}

function creerCommande(sel, fournId) {
  if (!sel || !sel.reste.length) return;
  const f = sel.f, lignes = [];
  for (const { d, f: ff } of sel.reste) {
    const ls = ff[f.k].lignes;
    if (ls.length) for (const l of ls) lignes.push({ libelle: `${l.libelle} (${d.numero})`, qte: +l.qte || 1, unite: l.unite || "u", pu: +l.pa || 0 });
    else lignes.push({ libelle: `${f.nom} pour ${d.numero} – ${clientName(clientOf(d))} : ${d.objet || ""}`, qte: 1, unite: "lot", pu: 0 });
  }
  const connus = FOURN_MTP.filter(s => s.f === f.k).map(s => s.nom);
  const four = (fournId && byId("fournisseurs", fournId)) || mesFourn(f.k)[0] || db.fournisseurs.find(x => connus.includes(x.nom)) || db.fournisseurs.find(x => (x.categorie || "") === f.nom);
  const chs = [...new Set(sel.reste.map(x => x.d.chantierId).filter(Boolean))];
  for (const { d } of sel.reste) d.commandeFam = Object.assign({}, d.commandeFam, { [f.k]: today() });
  newCommande({ fournisseurId: four?.id || "", chantierId: chs.length === 1 ? chs[0] : "", lignes, notes: `${f.nom} – devis ${sel.reste.map(x => x.d.numero).join(", ")}` });
  toast("Bon de commande prêt : complète les quantités et le fournisseur");
}

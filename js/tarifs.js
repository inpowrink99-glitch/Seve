// Sève — Tarifs : formules prêtes à montrer en rendez-vous (massif, clôture, allée, arrosage…), prix TTC selon la taille,
// catalogue imprimable à laisser au client, et devis en un geste. Les prix viennent de « Ouvrages et prix »,
// à défaut de la bibliothèque Sève : quand tu changes un prix, les tarifs suivent.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

const perim = s => Math.round(2 * (Math.sqrt(2 * s) + Math.sqrt(s / 2))); // massif deux fois plus long que large
const FORMULES = [
  { k: "massif", nom: "Massif planté", desc: "Préparation du sol, toile, arbustes et vivaces, paillage", u: "m²", tailles: [10, 20, 30], c: "#4d8c57",
    vars: [["ecorce", "Paillage écorces"], ["mineral", "Paillage minéral"]],
    opts: [["bord", "Bordure acier", true], ["goutte", "Goutte-à-goutte", false]],
    lignes: (s, v, o) => [["Préparation du sol", s], ["Pose de toile", s], ["Plantation d'arbuste en conteneur", Math.ceil(s * 0.5)], ["Vivaces en godet", Math.ceil(s * 2)],
      [v === "mineral" ? "Paillage minéral" : "Paillage écorces", s], o.bord && ["Bordure acier", perim(s)], o.goutte && ["Arrosage goutte", Math.ceil(s * 1.5)]] },
  { k: "cloture", nom: "Clôture", desc: "Fourniture et pose, poteaux scellés", u: "ml", tailles: [15, 25, 40], c: "#5a6b7a",
    vars: [["rigide", "Panneaux rigides"], ["torsion", "Grillage souple"], ["bois", "Bois"], ["composite", "Composite"]],
    opts: [["occult", "Occultation", false, v => v === "rigide"], ["portillon", "Portillon", false], ["depose", "Dépose de l'ancienne", false]],
    lignes: (s, v, o) => [[{ rigide: "Clôture panneaux rigides", torsion: "Grillage simple torsion", bois: "Clôture bois", composite: "Clôture composite" }[v], s],
      o.occult && v === "rigide" && ["Lames d'occultation", s], o.portillon && ["Portillon", 1], o.depose && ["Dépose de clôture", s]] },
  { k: "allee", nom: "Allée", desc: "Décaissement, fond de forme compacté, revêtement et bordures", u: "m²", tailles: [10, 20, 40], c: "#a07a4a",
    vars: [["gravier", "Gravier"], ["stabilise", "Stabilisé"], ["nid", "Gravier stabilisé"], ["paves", "Pavés"], ["desactive", "Béton désactivé"]],
    opts: [["bord", "Bordures", true]],
    lignes: (s, v, o) => [["Décaissement", round2(s * 0.15)], ["Couche de concassé", s],
      [{ gravier: "Allée gravillonnée", stabilise: "Sable stabilisé", nid: "Gravier stabilisé", paves: "Allée en pavés", desactive: "Béton désactivé" }[v], s],
      o.bord && [v === "gravier" || v === "nid" ? "Bordure acier" : "Bordure béton", Math.round(2 * s / 1.2)]] },
  { k: "arrosage", nom: "Arrosage automatique", desc: "Réseau enterré, programmateur, mise en route", u: "m²", tailles: [50, 100, 200], c: "#3b7fb0",
    vars: [["pelouse", "Pelouse (asperseurs)"], ["massifs", "Massifs et haies (goutte-à-goutte)"]],
    opts: [["sonde", "Sonde de pluie", true]],
    lignes: (s, v, o) => [v === "pelouse" ? ["Arrosage automatique enterré", Math.max(1, Math.ceil(s / 70))] : ["Arrosage goutte", Math.ceil(s * 1.5)],
      ["Programmateur", 1], o.sonde && ["Sonde de pluie", 1], ["Mise en route", 1]] },
  { k: "gazon", nom: "Gazon", desc: "Préparation du terrain et création de la pelouse", u: "m²", tailles: [50, 100, 200], c: "#6aa84f",
    vars: [["semis", "Semis"], ["rouleaux", "En rouleaux"], ["synth", "Synthétique"]],
    opts: [["terre", "Apport de terre 5 cm", false, v => v !== "synth"]],
    lignes: (s, v, o) => v === "synth" ? [["Décaissement", round2(s * 0.1)], ["Couche de concassé", s], ["Gazon synthétique", s]]
      : [["Préparation du sol", s], o.terre && ["Apport de terre végétale", round2(s * 0.05)], [v === "rouleaux" ? "Pose de gazon en rouleaux" : "Engazonnement par semis", s]] },
  { k: "haie", nom: "Haie", desc: "Plantation, toile et paillage au pied", u: "ml", tailles: [10, 20, 30], c: "#2f7d4a",
    vars: [["godets", "Jeunes plants"], ["c3", "Plants en pots"], ["brisevue", "Brise-vue 1,25 m"]],
    opts: [["paillage", "Toile et paillage", true], ["goutte", "Goutte-à-goutte", false], ["arrachage", "Arrachage de l'ancienne", false]],
    lignes: (s, v, o) => [o.arrachage && ["Arrachage de haie", s], [{ godets: "Plantation de haie", c3: "Haie en conteneurs", brisevue: "Haie brise-vue" }[v], s],
      o.paillage && ["Pose de toile", s], o.paillage && ["Paillage écorces", s], o.goutte && ["Arrosage goutte", s]] },
  { k: "terrasse", nom: "Terrasse", desc: "Préparation du support et pose", u: "m²", tailles: [15, 20, 30], c: "#8a5a3c",
    vars: [["dalles", "Dalles"], ["bois", "Bois pin"], ["exotique", "Bois exotique"], ["composite", "Composite"], ["plots", "Grès cérame sur plots"]],
    opts: [],
    lignes: (s, v) => v === "dalles" ? [["Décaissement", round2(s * 0.2)], ["Couche de concassé", s], ["Terrasse en dalles", s]]
      : v === "plots" ? [["Terrasse sur plots", s]] : [["Nivellement", s], [{ bois: "Terrasse bois pin", exotique: "Terrasse bois exotique", composite: "Terrasse composite" }[v], s]] },
  { k: "sterile", nom: "Bande stérile", desc: "Le long de la maison : décaissement, géotextile, gravier ou galets (50 cm de large)", u: "ml", tailles: [10, 20, 30], c: "#9a9a8a",
    vars: [["std", "Gravier ou galets"]],
    opts: [["bord", "Bordure acier", true]],
    lignes: (s, v, o) => [["Création de bande stérile", round2(s * 0.5)], o.bord && ["Bordure acier", s]] },
  { k: "eclairage", nom: "Éclairage du jardin", desc: "Luminaires LED, câble enterré, programmation", u: "points", tailles: [3, 5, 8], c: "#c99a2e",
    vars: [["mix", "Bornes et projecteurs"], ["spots", "Spots encastrés"]],
    opts: [["prise", "Prise extérieure", false]],
    lignes: (s, v, o) => [v === "spots" ? ["Spot LED encastré", s] : ["Éclairage de jardin", s], v === "spots" && ["Câble électrique", s * 6], ["Transformateur", 1], o.prise && ["Coffret et prise", 1]] },
  { k: "arbres", nom: "Arbres", desc: "Fourniture, fosse de plantation, tuteurage", u: "arbres", tailles: [1, 3, 5], c: "#557a2f",
    vars: [["olivier", "Oliviers"], ["fruitier", "Fruitiers"], ["tige", "Arbres d'ornement"], ["palmier", "Palmiers"]],
    opts: [["reprise", "Arrosage de reprise", false]],
    lignes: (s, v, o) => [[{ olivier: "Olivier (sujet moyen", fruitier: "Arbre fruitier", tige: "Plantation d'arbre tige 10/12", palmier: "Palmier" }[v], s], o.reprise && ["Arrosage de reprise", 1]] },
  { k: "entretien", nom: "Entretien à l'année", desc: "Tonte, désherbage, taille de haie, feuilles et évacuation", u: "m² de jardin", tailles: [200, 500, 1000], c: "#7a9a3a", annuel: true,
    vars: [["std", "Pelouse et haie"], ["gazon", "Pelouse seule"]],
    opts: [],
    lignes: (s, v) => [["Tonte de pelouse avec ramassage", s * 0.6 * 18], v === "std" && ["Taille de haie (2 faces + dessus), hauteur <", Math.round(s * 0.08) * 2],
      v === "std" && ["Désherbage manuel", Math.round(s * 0.1) * 4], ["Ramassage des feuilles", 1], ["Évacuation des déchets", Math.max(2, Math.round(s / 100))]] }
];
let TR = null;
function trEtat(f) {
  TR ||= {};
  return TR[f.k] ||= { v: f.vars[0][0], s: f.tailles[1], o: Object.fromEntries(f.opts.map(([k, , d]) => [k, d])) };
}
// Lignes chiffrées d'une formule : [{ c, base, qte }]
function trLignes(f, s, v, o) {
  const out = [];
  const L = f.lignes(s, v, o).filter(Boolean);
  for (const [p, q] of L) { const r = ouvrage(p); if (r && q > 0) out.push({ ...r, qte: round2(q) }); }
  if (!f.annuel) for (const x of fraisPour(out)) out.push({ c: x.c, qte: x.qte });
  return out;
}
function trPrix(f, s, v, o) {
  const L = trLignes(f, s, v, o);
  let ht = 0, ttc = 0, sap = 0, h = 0, mo = 0;
  for (const l of L) { const x = l.qte * l.c.pu, t = x * (1 + (+l.c.tva || 0) / 100); ht += x; ttc += t; if (l.c.sap) sap += t; h += l.qte * (+l.c.temps || 0); mo += l.qte * (+l.c.temps || 0) * tauxDe(l.c); }
  return { L, ht, ttc, h, mo, sap: f.annuel && db.settings.sapActif ? sap / 2 : 0 };
}
const uDe = (f, n) => n === 1 ? f.u.replace(/^(\w+)s\b/, "$1") : f.u;
const arr = (x, pas = 10) => Math.round(x / pas) * pas;
const e0t = x => eur(arr(x)).replace(/,00\s/, " ");
const fourchette = ttc => [arr(ttc * 0.9, 50), arr(ttc * 1.15, 50)];

function carteTarif(f) {
  const st = trEtat(f), p = trPrix(f, st.s, st.v, st.o), [mn, mx] = fourchette(p.ttc);
  const opts = f.opts.filter(([, , , si]) => !si || si(st.v));
  return `<section class="card trf" style="--tc:${f.c}">
    <div class="trh"><h2>${esc(f.nom)}</h2><p>${esc(f.desc)}</p></div>
    ${f.vars.length > 1 ? chipsG(f.vars.map(([k, l]) => [f.k + "|" + k, l]), f.k + "|" + st.v, "tv") : ""}
    <div class="trs">${f.tailles.map(n => `<button class="chip ${n === st.s ? "on" : ""}" data-act="ts" data-id="${f.k}|${n}">${num(n)} ${esc(uDe(f, n))}</button>`).join("")}
      <label class="trq"><input type="number" min="1" step="any" inputmode="decimal" data-tq="${f.k}" value="${st.s}" aria-label="Taille"> ${esc(f.u)}</label></div>
    ${opts.length ? `<div class="tro">${opts.map(([k, l]) => `<label><input type="checkbox" data-to="${f.k}|${k}" ${st.o[k] ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div>` : ""}
    <div class="trp"><b>≈ ${e0t(p.ttc)} TTC</b>${f.annuel ? ` <span>par an</span>` : ""}
      <small>${f.annuel ? `soit ${e0t(p.ttc / 12)} par mois` : `soit ${eur(p.ttc / st.s)} TTC par ${esc(f.u.replace(/s$/, ""))}`} · entre ${e0t(mn)} et ${e0t(mx)} selon le terrain</small>
      ${p.sap ? `<small class="pos">Après crédit d'impôt de 50 % : <b>${e0t(p.ttc - p.sap)}</b>${f.annuel ? ` par an, soit ${e0t((p.ttc - p.sap) / 12)} par mois` : ""}</small>` : ""}</div>
    <p class="trmo">Main-d'œuvre comprise : <b>${num(Math.round(p.h * 2) / 2, 1)} h</b> de travail, soit ${e0t(p.mo)} HT</p>
    <details><summary>Ce qui est compris</summary><ul class="trl">${p.L.map(l => `<li>${esc(courtLib(l.c))} <span>${num(l.qte)} ${esc(l.c.unite)}</span></li>`).join("")}</ul></details>
    <div class="acts">${btnI("tdev", "Faire le devis", "quote", "primary", f.k)}</div>
  </section>`;
}

function viewTarifs(root) {
  const draw = () => {
    root.innerHTML = head("Tarifs", "À montrer en rendez-vous : un ordre de prix en quelques secondes", btn("tplein", "Plein écran", "up", "ghost") + btn("tprint", "Catalogue à imprimer", "print", "primary")) + `
    <div class="trgrid">${FORMULES.map(carteTarif).join("")}</div>
    <p class="hint">Prix TTC indicatifs, fourniture et pose, calculés avec tes « Ouvrages et prix »${BIBLIO.some(b => !db.catalogue.some(c => norm2(c.libelle) === norm2(b.libelle))) ? " (et les prix indicatifs de Sève pour ce qui n'y est pas encore)" : ""}. Change un prix dans <a href="#/catalogue">Ouvrages et prix</a> et les tarifs suivent. La fourchette tient compte des accès et de la nature du sol.</p>`;
  };
  draw();
  const F = k => FORMULES.find(f => f.k === k);
  root.addEventListener("change", e => {
    const q = e.target.dataset.tq, o = e.target.dataset.to;
    if (q && +e.target.value > 0) { trEtat(F(q)).s = +e.target.value; setTimeout(draw); }
    if (o) { const [k, opt] = o.split("|"); trEtat(F(k)).o[opt] = e.target.checked; setTimeout(draw); }
  });
  on(root, {
    tv: id => { const [k, v] = id.split("|"); trEtat(F(k)).v = v; draw(); },
    ts: id => { const [k, n] = id.split("|"); trEtat(F(k)).s = +n; draw(); },
    tplein: () => { const d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen?.(); else d.requestFullscreen?.().catch(() => toast("Plein écran indisponible sur ce navigateur")); },
    tprint: () => printHTML(catalogueTarifsHTML(), `Tarifs ${db.settings.societe || ""} ${today().slice(0, 4)}`),
    tdev: async k => {
      const f = F(k), st = trEtat(f), L = trLignes(f, st.s, st.v, st.o);
      const lignes = L.map(l => {
        let c = l.c;
        if (l.base) { c = db.catalogue.find(x => x.libelle === l.c.libelle) || Object.assign({}, l.c, { id: uid() }); if (!db.catalogue.includes(c)) db.catalogue.push(c); }
        return lineFromCat(c, l.qte);
      });
      const varLab = f.vars.length > 1 ? " " + f.vars.find(([x]) => x === st.v)[1].toLowerCase() : "";
      await newDevis(undefined, undefined, { objet: `${f.nom}${varLab} (${num(st.s)} ${f.u})`, lignes, notes: f.desc + "." });
    }
  });
}

// Catalogue papier : en-tête au logo, une fiche colorée par formule, ses variantes et ses trois tailles, en TTC.
function catalogueTarifsHTML() {
  const s = db.settings, an = today().slice(0, 4);
  const adr = [s.adresse, [s.cp, s.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const contact = [s.tel, s.email, s.site].filter(Boolean).map(esc).join(" · ");
  const fiche = f => {
    const o = Object.fromEntries(f.opts.map(([k, , d]) => [k, d]));
    const mini = Math.min(...f.vars.map(([v]) => trPrix(f, f.tailles[0], v, o).ttc));
    return `<section class="tf" style="--c:${f.c || "#2f7d4a"}">
      <div class="tfh"><h2>${esc(f.nom)}</h2><span class="tfp">dès ${e0t(mini)}${f.annuel ? " / an" : ""}</span></div>
      <p class="tfd">${esc(f.desc)}${f.annuel ? "" : ` · main-d'œuvre comprise`}</p>
      <table class="tft"><thead><tr><th></th>${f.tailles.map(n => `<th>${num(n)} ${esc(uDe(f, n))}</th>`).join("")}</tr></thead><tbody>
      ${f.vars.map(([v, lab]) => `<tr><td>${esc(f.vars.length > 1 ? lab : "Prix TTC")}</td>${f.tailles.map(n => { const p = trPrix(f, n, v, o); return `<td><b>${e0t(p.ttc)}</b>${p.sap ? `<small>soit ${e0t(p.ttc - p.sap)} après crédit d'impôt</small>` : ""}</td>`; }).join("")}</tr>`).join("")}
      </tbody></table></section>`;
  };
  return `<article class="pdoc ptar">
    <header class="tcov">
      ${s.logo ? `<img class="tlogo" src="${s.logo}" alt="">` : ""}
      <div class="tid"><b>${esc(s.societe || "")}</b>${adr ? `<span>${esc(adr)}</span>` : ""}${contact ? `<span>${contact}</span>` : ""}</div>
    </header>
    <div class="tband"><small>Catalogue ${an}</small><h1>Nos prestations &amp; tarifs</h1>
      <p>Des prix clairs pour imaginer votre projet : fournitures, main-d'œuvre et déplacement compris. Chaque jardin est unique, votre devis gratuit et détaillé vous est remis après visite.</p></div>
    <div class="tgrid">${FORMULES.map(fiche).join("")}</div>
    <div class="tcta"><div><b>Un projet ? Parlons-en.</b><span>Visite et devis gratuits${s.ville ? `, ${esc(s.ville)} et alentours` : ""}.</span></div>${s.tel ? `<b class="ttel">${esc(s.tel)}</b>` : ""}</div>
    <p class="pment">Prix indicatifs TTC (TVA 20 %), hors contraintes d'accès particulières, valables pour l'année ${an}.${s.sapActif ? " Entretien de jardin : 50 % de crédit d'impôt pour les particuliers (services à la personne)." : ""}</p>
    ${legalFooter()}
  </article>`;
}

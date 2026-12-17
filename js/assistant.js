// Sève — Assistant devis : décris les travaux avec tes mots, l'assistant les traduit en ouvrages,
// demande ce qui manque (surface, longueur…) et chiffre avec tes prix. Tout se passe sur l'appareil.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

// Mots du métier en plus de ceux de la dictée.
const ASSIST_SYN = [
  [/sterile/, "Création de bande stérile"],
  [/concass|tout.?venant|\bgrave\b|0\/(31|20)|sous.?couche/, "Couche de concassé"],
  [/synthetique/, "Gazon synthétique"],
  [/goutte/, "Arrosage goutte"],
  [/decaiss|terrassement|deblai|decapage/, "Décaissement"],
  [/rocher|enroch/, "Enrochement"],
  [/dalle (en )?beton|beton arme|chape/, "Dalle béton"],
  ...SYNONYMES
];
// Ouvrage de la bibliothèque, ou à défaut prix indicatif de Sève.
function ouvrage(prefix) {
  const p = prefix.toLowerCase(), c = db.catalogue.find(x => x.libelle.toLowerCase().startsWith(p));
  if (c) return { c, base: false };
  const b = CATALOGUE_BASE.find(x => x[1].toLowerCase().startsWith(p));
  if (!b) return null;
  const PART = { Entretien: 0.03, Taille: 0.02, "Évacuation": 0.35, "Création": 0.4, Plantation: 0.5, "Maçonnerie": 0.45, Arrosage: 0.45, "Clôture": 0.5, Divers: 0.3 };
  const [categorie, libelle, unite, pu, tva, temps, sap] = b;
  return { c: { id: "", categorie, libelle, unite, pu, pa: round2(pu * (PART[categorie] || 0.3)), tva, temps, sap }, base: true };
}
const N = "(\\d+(?:\\.\\d+)?)";
const prepTexte = s => motsEnChiffres(norm2(s)).replace(/(\d)\s*,\s*(\d)/g, "$1.$2").replace(/×|\*/g, " x ");
// Mesures trouvées dans un morceau de texte.
function mesures(t) {
  const g = re => { const m = t.match(re); return m ? +m[1] : null; };
  const dim = t.match(new RegExp(`${N}\\s*(?:m|metres?)?\\s*(?:x|sur|par)\\s*${N}\\s*(cm|m|metres?)?`));
  let a = null, b = null;
  if (dim) { a = +dim[1]; b = +dim[2] / (dim[3] === "cm" ? 100 : 1); }
  const long = g(new RegExp(`${N}\\s*(?:m|metres?|ml)?\\s*(?:de )?(?:long|longueur)`)) ?? (dim ? a : null);
  const largM = t.match(new RegExp(`${N}\\s*(cm|m|metres?)?\\s*(?:de )?(?:large|largeur)`));
  const larg = largM ? +largM[1] / (largM[2] === "cm" ? 100 : 1) : dim ? b : null;
  const epM = t.match(new RegExp(`${N}\\s*cm(?!\\s*(?:de )?(?:large|largeur))`));
  return {
    m2: g(new RegExp(`${N}\\s*(?:m2|m²|metres? carres?)`)), m3: g(new RegExp(`${N}\\s*(?:m3|m³|metres? cubes?)`)),
    ml: g(new RegExp(`${N}\\s*(?:ml|metres? lineaires?)`)), m: g(new RegExp(`${N}\\s*(?:m|metres?)\\b(?!\\s*(?:2|3|²|³|carre|cube|de haut|de large|x|sur|par))`)),
    long, larg, ep: epM && !(largM && largM[2] === "cm" && +largM[1] === +epM[1]) ? +epM[1] / 100 : null,
    h: g(new RegExp(`${N}\\s*(?:h|heures?)\\b`)), j: g(new RegExp(`${N}\\s*(?:j|jours?|journees?)\\b`)), t: g(new RegExp(`${N}\\s*(?:t|tonnes?)\\b`)),
    u: g(new RegExp(`${N}\\s*(?:u|unites?|arbres?|arbustes?|pieds?|plants?|souches?|sujets?|pins?|oliviers?|palmiers?|zones?|portillons?|programmateurs?|vivaces?|fruitiers?)\\b`)),
    n: g(new RegExp(`(?:^|\\s)${N}(?!\\s*(?:cm|m|h|j|t|x|%|€|euros?))`))
  };
}
function quantite(unite, m) {
  const surf = m.m2 ?? (m.long != null && m.larg != null ? round2(m.long * m.larg) : null);
  switch (unite) {
    case "m²": return surf;
    case "ml": return m.ml ?? m.long ?? m.m ?? null;
    case "m³": return m.m3 ?? (surf != null && m.ep ? round2(surf * m.ep) : null);
    case "u": return m.u ?? m.n ?? null;
    case "h": return m.h ?? null;
    case "jour": return m.j ?? null;
    case "t": return m.t ?? m.n ?? null;
    default: return 1;
  }
}
const QUESTION = {
  "m²": l => `Quelle surface pour « ${courtLib(l.c)} » ? En m², ou longueur × largeur (ex. 20 x 1,5).`,
  ml: l => `Quelle longueur pour « ${courtLib(l.c)} », en mètres ?`,
  "m³": l => `Quel volume pour « ${courtLib(l.c)} » ? En m³, ou surface et épaisseur (ex. 20 m2 sur 15 cm).`,
  u: l => `Combien pour « ${courtLib(l.c)} » ?`, h: l => `Combien d'heures pour « ${courtLib(l.c)} » ?`,
  jour: l => `Combien de jours pour « ${courtLib(l.c)} » ?`, t: l => `Combien de tonnes pour « ${courtLib(l.c)} » ?`
};
const courtLib = c => c.libelle.split(" (")[0];
const SURFACIQUES = /allee gravillon|couche de concasse|terrasse|dalle|allee en paves|gazon synthetique|pose de gazon|engazonnement/;

let AS = null;
function asReset() {
  AS = { msgs: [{ bot: true, html: `Bonjour ! Décris les travaux comme tu les expliquerais à un collègue, par exemple :<br><i>« Création d'une bande stérile de 25 m sur 0,5 m le long de la maison, avec une bordure acier, et évacuation des déchets 2 m³ »</i>.<br>Je te pose les questions qui manquent et je chiffre avec tes prix.` }], lignes: [], queue: [], sugg: [], last: null };
}
const asBot = html => AS.msgs.push({ bot: true, html });
const asUser = txt => AS.msgs.push({ bot: false, html: esc(txt).replace(/\n/g, "<br>") });

function analyserDemande(texte) {
  const t = prepTexte(texte);
  const segs = t.split(/[;\n]|\.(?!\d)|,(?!\d)|\bpuis\b|\bensuite\b|\bavec\b|\bainsi que\b|\bet\b(?!\s*\d)|\bplus\b(?!\s*\d)/).map(s => s.trim()).filter(Boolean);
  const blocs = [];
  for (const s of segs) {
    const syn = ASSIST_SYN.find(([re]) => re.test(s));
    let cible = syn && ouvrage(syn[1] === "Taille de haie" ? (/(\d+(?:\.\d+)?)\s*(?:m|metres?)\s*(?:de )?(?:haut|hauteur)/.exec(s)?.[1] > 2 ? "Taille de haie (2 faces + dessus), hauteur 2" : "Taille de haie (2 faces + dessus), hauteur <") : syn[1]);
    if (!cible) { // un ouvrage à toi, reconnu par son premier mot
      const c = db.catalogue.find(x => { const w = norm2(x.libelle).split(/\s+/).find(w => w.length >= 6); return w && s.includes(w); });
      if (c) cible = { c, base: false };
    }
    if (cible) blocs.push({ cible, txt: s });
    else if (blocs.length) blocs[blocs.length - 1].txt += " " + s; // « 1,5 m de large » complète l'ouvrage d'avant
    else blocs.push({ cible: null, txt: s });
  }
  // texte sans ouvrage en tête : ses mesures vont au premier ouvrage
  if (blocs.length > 1 && !blocs[0].cible) { blocs[1].txt = blocs[0].txt + " " + blocs[1].txt; blocs.shift(); }
  const res = blocs.filter(b => b.cible).map(b => { const m = mesures(b.txt); return { ...b.cible, qte: quantite(b.cible.c.unite, m), m, src: b.txt }; });
  // si un seul ouvrage n'a pas de mesures mais qu'un autre en a la même forme (ex. bordure le long de la bande), on propose la longueur
  return res;
}
function lireReponse(txt, unite) {
  const t = prepTexte(txt), m = mesures(t);
  const q = quantite(unite, m);
  if (q != null) return q;
  const nums = [...t.matchAll(/(\d+(?:\.\d+)?)/g)].map(x => +x[1]);
  if (!nums.length) return null;
  if (/x|sur|par/.test(t) && nums.length >= 2) return round2(nums[0] * nums[1] * (unite === "m³" && nums[2] ? nums[2] / (/cm/.test(t) ? 100 : 1) : 1));
  return nums[0];
}
function suggestions() {
  const S = [], libs = AS.lignes.map(l => norm2(l.c.libelle));
  const surf = AS.lignes.filter(l => l.c.unite === "m²" && SURFACIQUES.test(norm2(l.c.libelle)) && l.qte).reduce((s, l) => s + l.qte, 0);
  if (surf && !libs.some(l => /decaissement/.test(l))) { const o = ouvrage("Décaissement"); if (o) S.push({ texte: `Faut-il décaisser avant ? Je compte 15 cm sur ${num(surf)} m², soit <b>${num(round2(surf * 0.15))} m³</b> de terre à enlever.`, ligne: { ...o, qte: round2(surf * 0.15) } }); }
  const gros = AS.lignes.some(l => ["Création", "Maçonnerie", "Plantation", "Clôture", "Arrosage"].includes(l.c.categorie));
  if (gros && !libs.some(l => /deplacement/.test(l))) { const o = ouvrage("Déplacement et installation"); if (o) S.push({ texte: `J'ajoute le déplacement et l'installation de chantier (${eur(o.c.pu)} HT) ?`, ligne: { ...o, qte: 1 } }); }
  return S;
}
function asEtape() {
  if (AS.queue.length) {
    const l = AS.lignes[AS.queue[0]], ref = l.c.unite === "ml" ? AS.lignes.find(x => x !== l && x.m?.long) : null;
    AS.propose = ref ? ref.m.long : null;
    asBot((QUESTION[l.c.unite]?.(l) || `Quelle quantité pour « ${courtLib(l.c)} » (${esc(l.c.unite)}) ?`) + (ref ? `<div class="asq"><button class="chip" data-act="asProp">${num(ref.m.long)} m, comme ${esc(courtLib(ref.c).toLowerCase())}</button></div>` : ""));
    return;
  }
  if (!AS.sugg.length && !AS.suggFaites) { AS.sugg = suggestions(); AS.suggFaites = true; }
  if (AS.sugg.length) { asBot(`${AS.sugg[0].texte}<div class="asq">${["Oui", "Non"].map(r => `<button class="chip" data-act="asRep" data-id="${r}">${r}</button>`).join("")}</div>`); return; }
  if (AS.lignes.length) { const t = asTotaux(); asBot(`C'est bon, j'ai tout. Estimation : <b>${eur(t.ht)} HT</b>, soit <b>${eur(t.ttc)} TTC</b>, pour environ ${num(t.h, 1)} h de travail. Le détail est juste en dessous : tu peux encore changer une quantité, ou me décrire d'autres travaux à ajouter.`); }
}
function asTotaux() {
  let ht = 0, tva = 0, h = 0, achats = 0;
  for (const l of AS.lignes) { const x = (+l.qte || 0) * l.c.pu; ht += x; tva += x * (+l.c.tva || 0) / 100; h += (+l.qte || 0) * (+l.c.temps || 0); achats += (+l.qte || 0) * (+l.c.pa || 0); }
  return { ht: round2(ht), ttc: round2(ht + tva), h, marge: round2(ht - achats - h * coutHoraireMoyen()) };
}
function asEntree(txt) {
  txt = txt.trim(); if (!txt) return;
  asUser(txt);
  const t = norm2(txt);
  if (AS.sugg.length && /^(oui|ok|d ?accord|vas ?y|go|yes|ouais)\b/.test(t)) return asRepondre("Oui", true);
  if (AS.sugg.length && /^(non|pas besoin|no)\b/.test(t)) return asRepondre("Non", true);
  if (AS.queue.length && AS.propose && /^(oui|ok|pareil|idem|la meme|meme)\b/.test(t)) return asPropose(true);
  if (AS.queue.length) {
    const l = AS.lignes[AS.queue[0]], q = lireReponse(txt, l.c.unite);
    if (q != null && !ASSIST_SYN.some(([re]) => re.test(prepTexte(txt)))) { l.qte = q; AS.queue.shift(); asBot(`Noté : ${num(q)} ${esc(l.c.unite)} de ${esc(courtLib(l.c).toLowerCase())}.`); return asEtape(); }
  }
  const res = analyserDemande(txt);
  if (!res.length) { asBot(AS.queue.length ? "Je n'ai pas compris : réponds par un nombre, par exemple 25, ou 20 x 1,5." : "Je n'ai reconnu aucun travail dans ta phrase. Essaie avec des mots du métier : gazon, haie, gravier, stérile, bordure, clôture, terrasse, élagage, évacuation… Tu peux aussi ajouter tes propres ouvrages dans « Ouvrages et prix »."); return; }
  for (const r of res) {
    AS.lignes.push({ c: r.c, base: r.base, qte: r.qte, src: r.src, m: r.m });
    if (r.qte == null) AS.queue.push(AS.lignes.length - 1);
  }
  AS.suggFaites = false; AS.sugg = [];
  const trouves = res.map(r => `<li>${esc(courtLib(r.c))}${r.qte != null ? ` : <b>${num(r.qte)} ${esc(r.c.unite)}</b>` : ""}${r.base ? ` <small class="mut">(prix indicatif)</small>` : ""}</li>`).join("");
  asBot(`J'ai compris :<ul>${trouves}</ul>`);
  asEtape();
}
function asPropose(dejaEcrit) {
  if (!AS.queue.length || AS.propose == null) return;
  const l = AS.lignes[AS.queue.shift()]; l.qte = AS.propose;
  if (!dejaEcrit) asUser(`${num(AS.propose)} m`);
  asBot(`Noté : ${num(l.qte)} ml de ${esc(courtLib(l.c).toLowerCase())}.`); AS.propose = null; asEtape();
}
function asRepondre(r, dejaEcrit) {
  if (!AS.sugg.length) return;
  if (!dejaEcrit) asUser(r);
  const s = AS.sugg.shift();
  if (r === "Oui") { AS.lignes.push({ c: s.ligne.c, base: s.ligne.base, qte: s.ligne.qte, src: "" }); asBot(`Ajouté : ${esc(courtLib(s.ligne.c))}.`); }
  asEtape();
}
function asDescription() {
  const lignes = AS.lignes.filter(l => +l.qte);
  if (!lignes.length) return "";
  const dim = l => l.m?.long != null && l.m?.larg != null ? ` (${num(l.m.long)} m × ${num(l.m.larg)} m)` : "";
  return "Description des travaux :\n" + lignes.map(l => `- ${courtLib(l.c)} : ${num(l.qte)} ${l.c.unite}${dim(l)}`).join("\n");
}
function asObjet() {
  const n = [...new Set(AS.lignes.filter(l => +l.qte && l.c.categorie !== "Divers" && !/^Décaissement/.test(l.c.libelle)).map(l => courtLib(l.c).replace(/\s*\(.*$/, "")))];
  return n.length ? (n.slice(0, 2).join(" et ") + (n.length > 2 ? "…" : "")) : "Travaux";
}

function viewAssistant(root) {
  if (!AS) asReset();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, t = asTotaux();
  root.innerHTML = head("Assistant devis", "Décris les travaux, je chiffre avec tes prix", btn("reset", "Recommencer", "back", "ghost")) + `
  <section class="card chat"><div class="msgs" id="msgs">${AS.msgs.map(m => `<div class="msg ${m.bot ? "bot" : "me"}">${m.html}</div>`).join("")}</div>
    <form class="chatin" id="chatf"><textarea id="chatt" rows="2" placeholder="${AS.queue.length ? "Ta réponse…" : "Ex. : création d'une bande stérile 25 m sur 0,5 m avec bordure acier"}" aria-label="Ton message"></textarea>
      ${SR ? `<button type="button" class="btn mic" id="amic" aria-label="Dicter">${ICON.play}</button>` : ""}<button class="btn primary" aria-label="Envoyer">${ICON.right}</button></form></section>
  ${AS.lignes.length ? `<section class="card flush"><div class="ch pad"><h2>Estimation</h2><b>${eur(t.ttc)} TTC</b></div>
    <div class="scroll"><table class="t aest"><thead><tr><th>Ouvrage</th><th class="r">Qté</th><th class="r hide-s">PU HT</th><th class="r">Total HT</th><th></th></tr></thead><tbody>
    ${AS.lignes.map((l, i) => `<tr><td>${esc(courtLib(l.c))}<small>${esc(l.c.unite)} · ${eur(l.c.pu)} HT${l.base ? " · prix indicatif" : ""}</small></td><td class="r"><input type="number" step="any" data-aq="${i}" value="${l.qte ?? ""}" placeholder="?" aria-label="Quantité"></td><td class="r hide-s">${eur(l.c.pu)}</td><td class="r">${eur((+l.qte || 0) * l.c.pu)}</td><td><button class="ib sm" data-act="asDel" data-id="${i}" aria-label="Retirer">${ICON.trash}</button></td></tr>`).join("")}
    </tbody><tfoot><tr><td colspan="2" class="r">Total HT</td><td class="hide-s"></td><td class="r"><b>${eur(t.ht)}</b></td><td></td></tr><tr><td colspan="2" class="r">Total TTC</td><td class="hide-s"></td><td class="r"><b>${eur(t.ttc)}</b></td><td></td></tr></tfoot></table></div>
    <div class="pad"><p class="mut sm">Environ <b>${num(t.h, 1)} h</b> de travail · marge estimée <b>${eur(t.marge)}</b>${AS.lignes.some(l => l.base) ? " · les « prix indicatifs » ne sont pas encore dans tes Ouvrages et prix : ils y seront ajoutés à la création du devis, ajuste-les ensuite." : ""}</p>
    <details><summary>Description pour le devis</summary><pre class="adesc">${esc(asObjet())}\n\n${esc(asDescription())}</pre></details>
    <div class="acts">${btn("asDevis", "Créer le devis", "quote", "primary")}${btn("asCopier", "Copier la description", "copy", "ghost")}</div></div></section>` : ""}
  <p class="hint">L'assistant fonctionne sur ton appareil, sans internet : il reconnaît les travaux courants du paysage et utilise les prix de tes « Ouvrages et prix ».</p>`;
  const box = $("#msgs", root); box.scrollTop = box.scrollHeight;
  const ta = $("#chatt", root);
  $("#chatf", root).addEventListener("submit", e => { e.preventDefault(); const v = ta.value; ta.value = ""; asEntree(v); render(); setTimeout(() => $("#chatt")?.focus(), 0); });
  ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#chatf", root).requestSubmit(); } });
  root.addEventListener("change", e => { const i = e.target.dataset.aq; if (i == null) return; const l = AS.lignes[+i]; l.qte = e.target.value === "" ? null : +e.target.value; const k = AS.queue.indexOf(+i); if (l.qte != null && k >= 0) AS.queue.splice(k, 1); setTimeout(render); });
  if (SR) {
    let rec = null, onAir = false; const mic = $("#amic", root);
    mic.addEventListener("click", () => {
      if (onAir) return rec.stop();
      rec = new SR(); rec.lang = "fr-FR"; rec.interimResults = true; const base = ta.value ? ta.value.trim() + " " : "";
      rec.onresult = e => { let s = ""; for (const r of e.results) s += r[0].transcript; ta.value = base + s; };
      rec.onend = () => { onAir = false; mic.classList.remove("rec"); };
      rec.onerror = e => { if (e.error === "not-allowed") toast("Autorise le micro pour dicter."); };
      rec.start(); onAir = true; mic.classList.add("rec");
    });
  }
  on(root, {
    reset: () => { asReset(); render(); },
    asRep: r => { asRepondre(r); render(); },
    asProp: () => { asPropose(); render(); },
    asDel: i => { AS.lignes.splice(+i, 1); AS.queue = AS.queue.filter(x => x !== +i).map(x => x > +i ? x - 1 : x); render(); },
    asCopier: async () => { try { await navigator.clipboard.writeText(asObjet() + "\n\n" + asDescription()); toast("Description copiée"); } catch { toast("Copie impossible sur ce navigateur"); } },
    asDevis: async () => {
      const ok = AS.lignes.filter(l => +l.qte > 0); if (!ok.length) return toast("Indique au moins une quantité.");
      const lignes = ok.map(l => {
        let c = l.c;
        if (l.base) { c = db.catalogue.find(x => x.libelle === l.c.libelle) || Object.assign({}, l.c, { id: uid() }); if (!db.catalogue.includes(c)) db.catalogue.push(c); }
        return lineFromCat(c, +l.qte);
      });
      await newDevis(undefined, undefined, { objet: asObjet(), lignes, notes: asDescription() });
      if (location.hash.startsWith("#/devis/")) { asReset(); toast("Devis créé : vérifie-le et envoie-le"); }
    }
  });
}

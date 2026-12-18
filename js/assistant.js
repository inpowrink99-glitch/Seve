// Sève — Assistant devis : décris les travaux avec tes mots, l'assistant les traduit en ouvrages,
// demande ce qui manque (surface, longueur…) et chiffre avec tes prix. Tout se passe sur l'appareil.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

// Reconnaissance des ouvrages : la bibliothèque Sève (bibliotheque.js), puis tes propres ouvrages.
const ACTION = /^(taill|elag|abatt|arrach|demol|casser|depos|enlever|retirer|supprimer|nettoy|rogn|dessouch|tond|tonte|desherb|entretien|scarif|traitement|montage|monter|recep|rabattre|couper)/;
const sansMesures = s => s.replace(/\d+(?:\.\d+)?\s*(?:m2|m²|m3|m³|ml|cm|metres?(?: (?:lineaires?|carres?|cubes?))?|m\b|u\b|x\b|sur\b|par\b)?\s*(?:de |d )?/g, "").replace(/\s+/g, " ").trim();
// Meilleure entrée de la bibliothèque pour un bout de phrase : la plus précise (le plus long passage reconnu), un geste (tailler, arracher…) l'emporte.
function biblioPour(s) {
  let best = null, sc = 0;
  for (const t of [s, sansMesures(s)]) for (const b of BIBLIO) {
    const m = t.match(b.re); if (!m) continue;
    const v = m[0].length + (ACTION.test(m[0]) ? 10 : 0);
    if (v > sc) { best = b; sc = v; }
  }
  if (best && best.libelle.startsWith("Taille de haie")) {
    const h = +(/(\d+(?:\.\d+)?)\s*(?:m|metres?)?\s*(?:de )?(?:haut|hauteur)/.exec(s)?.[1] || /hauteur (?:de )?(\d+(?:\.\d+)?)/.exec(s)?.[1] || 0);
    best = BIBLIO.find(b => b.libelle.startsWith(h > 3 ? "Taille de haie, hauteur > 3" : h > 2 ? "Taille de haie (2 faces + dessus), hauteur 2" : "Taille de haie (2 faces + dessus), hauteur <"));
  }
  return best;
}
const MOTS_VIDES = new Set("creation creer faire refaire pose poser fourniture fournir mise oeuvre avec pour dans mettre devis veux voudrais aimerais souhaite faut faudrait jardin travaux client comprise compris environ autour maison long longue large longueur largeur hauteur haut metre metres petit petite grand grande nouveau nouvelle chez aussi cette celui plus moins tout tous toute toutes forfait euro euros prix vieux vieille ancien ancienne".split(" "));
const motsCles = s => norm2(s).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !/^\d/.test(w) && !MOTS_VIDES.has(w)).map(w => w.slice(0, 5));
const recouvre = (a, b) => { const B = new Set(motsCles(b)); return new Set(motsCles(a).filter(w => B.has(w))).size; };
// Ouvrage à utiliser pour un bout de phrase : { c, base } (base = prix indicatif de Sève), ou null.
const BORDURES = [["Bois", "Bordure bois"], ["Acier", "Bordure acier"], ["Béton", "Bordure béton"], ["Pierre", "Bordure en pierre"]];
function trouverOuvrage(s) {
  const b = biblioPour(s);
  // Végétal nommé (« 3 oliviers », « un pin parasol C70 ») : on prend sa taille, ou on la demande.
  const v = vegPour(s);
  if (v && (!b || (b.categorie === "Plantation" && b.unite === "u"))) {
    const o = k => { const c = ouvrageVeg(v, k); return { c, base: !c.id }; };
    const i = v.tailles.length === 1 ? 0 : tailleCitee(v, s);
    if (i >= 0) return o(i);
    return { choix: v.tailles.map((t, k) => [`${t[0]} · ${eur(prixVeg(v, k).pu)}`, o(k)]), q: `Quelle taille pour ${esc(v.nom.toLowerCase())} ?`, veg: v };
  }
  if (!b && /\bbordures?\b/.test(s)) return { choix: BORDURES };
  let mien = null, ms = 0;
  for (const c of db.catalogue) { const v = recouvre(c.libelle, s); if (v > ms) { mien = c; ms = v; } }
  if (b) {
    const meme = db.catalogue.find(c => norm2(c.libelle) === norm2(b.libelle));
    if (meme) return { c: meme, base: false };
    if (mien && ms >= 2 && ms > recouvre(b.libelle, s)) return { c: mien, base: false };
    return { c: ouvrageBiblio(b), base: true };
  }
  if (mien && (ms >= 2 || motsCles(mien.libelle).length <= 2)) return { c: mien, base: false };
  let fb = null, fs = 0;
  for (const x of BIBLIO) { const v = recouvre(x.libelle, s); if (v > fs) { fb = x; fs = v; } }
  return fb && fs >= 2 ? { c: ouvrageBiblio(fb), base: true } : null;
}
const reconnu = s => BIBLIO.some(b => b.re.test(s)) || db.catalogue.some(c => recouvre(c.libelle, s) >= 2);
// Ouvrage dont le libellé commence par… : le tien, sinon celui de la bibliothèque.
function ouvrage(prefix) {
  const p = norm2(prefix), c = db.catalogue.find(x => norm2(x.libelle).startsWith(p));
  if (c) return { c, base: false };
  const b = BIBLIO.find(x => norm2(x.libelle).startsWith(p));
  return b ? { c: ouvrageBiblio(b), base: true } : null;
}
// Libellé propre pour un travail que je ne connais pas.
function libelleLibre(t) {
  const VIDE = /^(je|j|on|il|nous|veux|veu|vx|mettr|mo|voudrais|souhaite|aimerais|faut|faudrait|dois|vais|va|mettre|ajouter|ajoute|rajoute|rajouter|dans|mon|ma|le|la|les|l|un|une|des|du|de|d|devis|faire|aussi|stp|svp|me|moi|aussi|egalement|prevoir|pour|creer)$/;
  const w = sansMesures(t).split(" ").filter(Boolean);
  while (w.length && VIDE.test(w[0])) w.shift();
  const s = w.join(" ").replace(/[€$]/g, "").replace(/ (d|l) /g, (x, a) => a === "d" ? " de " : " le ").replace(/ (un|une) /g, " ").replace(/\s+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}
const N = "(\\d+(?:\\.\\d+)?)";
// Fautes de frappe : chaque mot inconnu est remplacé par le mot du métier le plus proche (« sterille » → sterile, « terasse » → terrasse).
const COMMUNS = "avec pour dans sans sous chez entre autour devant derriere cote cotes aussi encore puis ensuite comme mais donc alors tout tous toute toutes plus moins tres bien fait faire faut veux veut voudrais voudrait aimerais souhaite mettre ajouter ajoute rajoute devis client cliente maison jardin terrain merci bonjour salut long longue large haut haute metre metres environ peux peut cette celle celui notre votre leur leurs elle elles nous vous ils quoi quel quelle combien prix euro euros cout coute total heure heures jour jours semaine mois prevoir estimer chiffrer refaire refait nouveau nouvelle ancien ancienne vieux vieille petit petite grand grande gros grosse oui non stp svp".split(" ");
let VOCAB = null, VOCAB_N = -1;
function vocab() {
  if (VOCAB && VOCAB_N === db.catalogue.length) return VOCAB;
  const v = new Set(COMMUNS);
  const ajoute = t => { for (const w of norm2(t).split(/[^a-z]+/)) if (w.length >= 4) { v.add(w); if (/[sx]$/.test(w) && w.length >= 5) v.add(w.slice(0, -1)); } };
  for (const b of BIBLIO) { ajoute(b.libelle); ajoute(b.re.source.replace(/\\[a-z]/g, " ")); }
  for (const c of db.catalogue) ajoute(c.libelle);
  for (const v of VEGETAUX) { ajoute(v.nom); ajoute(v.latin); ajoute(v.re.source.replace(/\\[a-z]/g, " ")); }
  VOCAB = [...v]; VOCAB_N = db.catalogue.length; return VOCAB;
}
function distance(a, b, max) { // Damerau-Levenshtein (une inversion de deux lettres compte pour une faute)
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function corriger(t) {
  const V = vocab(), connus = new Set(V);
  return t.replace(/[a-z]{4,}/g, w => {
    if (connus.has(w) || BIBLIO.some(b => b.re.test(w)) || VEGETAUX.some(v => v.re.test(w))) return w;
    const max = w.length >= 7 ? 2 : 1;
    let best = w, bd = max + 1;
    for (const x of V) { const dd = distance(w, x, max); if (dd < bd || (dd === bd && x[0] === w[0] && best[0] !== w[0])) { best = x; bd = dd; } }
    return bd <= 1 || (bd <= max && best[0] === w[0]) ? best : w;
  });
}
const prepTexte = s => corriger(motsEnChiffres(norm2(s)).replace(/(\d)\s*,\s*(\d)/g, "$1.$2").replace(/×|\*/g, " x "));
// Mesures trouvées dans un morceau de texte.
function mesures(t) {
  t = t.replace(/\b\d+\s*\/\s*\d+\b/g, " ").replace(/\bc ?\d+\b/g, " "); // tailles de végétaux (14/16, C70)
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
    u: g(new RegExp(`${N}\\s*(?:u|unites?|arbres?|arbustes?|pieds?|plants?|souches?|sujets?|pins?|oliviers?|palmiers?|zones?|portillons?|portails?|programmateurs?|vivaces?|fruitiers?|rosiers?|bulbes?|spots?|bornes?|projecteurs?|lampes?|luminaires?|appliques?|prises?|marches?|regards?|poteaux?|piliers?|tuyeres?|turbines?|electrovannes?|bacs?|cypres|coniferes?|points? lumineux|pieces?|bancs?|pergolas?|grimpantes?|massifs?|gros sujets?)\\b`)),
    n: g(new RegExp(`(?:^|\\s)${N}(?![\\d.])(?!\\s*(?:cm|m|h|j|t|x|%|€|euros?)(?![a-z]))`))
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
const SURFACIQUES = /allee|concasse|terrasse|dalle|paves|gazon synthetique|pose de gazon|engazonnement|stabilise|beton desactive|beton balaye|enrobe|chape|plage de piscine/;

let AS = null;
function asReset() {
  AS = { msgs: [{ bot: true, html: `Bonjour ! Décris les travaux comme tu les expliquerais à un collègue, par exemple :<br><i>« Création d'une bande stérile de 25 m sur 0,5 m le long de la maison, avec une bordure acier, et évacuation des déchets 2 m³ »</i>.<br>Je connais plus de 150 ouvrages, de la plantation à la petite maçonnerie en passant par l'arrosage et l'éclairage. Je te pose les questions qui manquent et je chiffre avec tes prix.` }], lignes: [], queue: [], sugg: [], inconnus: [], choix: [], last: null };
}
const asBot = html => AS.msgs.push({ bot: true, html });
const asUser = txt => AS.msgs.push({ bot: false, html: esc(txt).replace(/\n/g, "<br>") });

// « en bordure de la maison », « le long de la clôture », « autour des arbres » disent OÙ, pas QUOI faire : on les enlève.
const LIEUX = /\b(?:le long|tout le long|au pied|en bordure|au bord|a cote|autour|devant|derriere|contre|en limite|en face|pres|proche|a l arriere|a l avant|au fond|au milieu|entre)\s+(?:de |du |des |d |a |au |aux )?(?:la |le |l |les |mon |ma |mes |notre |nos |son |sa |ses |leur )?[a-z]+(?:\s+(?:existante?s?|actuelle?s?|du voisin|voisine?s?))?/g;
function analyserDemande(texte) {
  const t = prepTexte(texte).replace(LIEUX, " ");
  const segs = t.split(/[;\n]|\.(?!\d)|,(?!\d)|\bpuis\b|\bensuite\b|\bavec\b|\bainsi que\b|\bet\b|\bplus\b(?!\s*\d)/).map(s => s.trim()).filter(Boolean);
  const blocs = [];
  for (const s of segs) {
    const cible = motsCles(s).length ? trouverOuvrage(s) : null;
    const lib = cible ? "" : libelleLibre(s);
    if (cible) blocs.push({ cible, txt: s });
    else if (lib && motsCles(lib).length) blocs.push({ cible: null, lib, txt: s }); // un travail que je ne connais pas : je demanderai son prix
    else if (blocs.length) blocs[blocs.length - 1].txt += " " + s; // « 1,5 m de large » complète l'ouvrage d'avant
    else blocs.push({ cible: null, txt: s });
  }
  // texte sans ouvrage en tête : ses mesures vont au premier ouvrage
  if (blocs.length > 1 && !blocs[0].cible && !blocs[0].lib) { blocs[1].txt = blocs[0].txt + " " + blocs[1].txt; blocs.shift(); }
  const res = blocs.filter(b => b.cible && !b.cible.choix).map(b => { const m = mesures(b.txt); return { ...b.cible, qte: quantite(b.cible.c.unite, m), m, src: b.txt }; });
  res.choix = blocs.filter(b => b.cible?.choix).map(b => ({ opts: b.cible.choix, q: b.cible.q, veg: b.cible.veg, m: mesures(b.txt), src: b.txt }));
  res.inconnus = blocs.filter(b => b.lib).map(b => ({ lib: b.lib, m: mesures(b.txt), src: b.txt }));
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
  const surf = AS.lignes.filter(l => l.c.unite === "m²" && SURFACIQUES.test(norm2(l.c.libelle)) && !/bois|composite|plots|lambourdes/.test(norm2(l.c.libelle)) && l.qte).reduce((s, l) => s + l.qte, 0);
  if (surf && !libs.some(l => /decaissement/.test(l))) { const o = ouvrage("Décaissement"); if (o) S.push({ texte: `Faut-il décaisser avant ? Je compte 15 cm sur ${num(surf)} m², soit <b>${num(round2(surf * 0.15))} m³</b> de terre à enlever.`, ligne: { ...o, qte: round2(surf * 0.15) } }); }

  return S;
}
function asEtape() {
  if (AS.choix?.length) {
    asBot(`${AS.choix[0].q || "Quelle bordure veux-tu ?"}<div class="asq">${AS.choix[0].opts.map(([lab], i) => `<button class="chip" data-act="asChoix" data-id="${i}">${lab}</button>`).join("")}</div>`);
    return;
  }
  if (AS.queue.length) {
    const l = AS.lignes[AS.queue[0]], ref = l.c.unite === "ml" ? AS.lignes.find(x => x !== l && x.m?.long) : null;
    AS.propose = ref ? ref.m.long : null;
    asBot((QUESTION[l.c.unite]?.(l) || `Quelle quantité pour « ${courtLib(l.c)} » (${esc(l.c.unite)}) ?`) + (ref ? `<div class="asq"><button class="chip" data-act="asProp">${num(ref.m.long)} m, comme ${esc(courtLib(ref.c).toLowerCase())}</button></div>` : ""));
    return;
  }
  if (AS.inconnus.length) {
    asBot(`Je n'ai pas encore « <b>${esc(AS.inconnus[0].lib)}</b> » dans les prix. Donne-moi son prix HT et son unité, par exemple <i>45 € le m²</i>, <i>30 € le mètre</i>, <i>120 € pièce</i> ou <i>600 € forfait</i>, et je l'ajoute.<div class="asq"><button class="chip" data-act="asPasse">Passer</button></div>`);
    return;
  }
  if (!AS.sugg.length && !AS.suggFaites) { AS.sugg = suggestions(); AS.suggFaites = true; }
  if (AS.sugg.length) { asBot(`${AS.sugg[0].texte}<div class="asq">${["Oui", "Non"].map(r => `<button class="chip" data-act="asRep" data-id="${r}">${r}</button>`).join("")}</div>`); return; }
  if (AS.lignes.length) { const t = asTotaux(); asBot(`C'est bon, j'ai tout. Estimation : <b>${eur(t.ht)} HT</b>, soit <b>${eur(t.ttc)} TTC</b>, pour environ ${num(t.h, 1)} h de travail. Le détail est juste en dessous : tu peux encore changer une quantité, ou me décrire d'autres travaux à ajouter.`); }
}
function asTotaux() {
  let ht = 0, tva = 0, h = 0, achats = 0;
  for (const l of [...AS.lignes, ...(AS.lignes.some(l => +l.qte > 0) ? fraisPour(AS.lignes.filter(l => +l.qte > 0)) : [])]) { const x = (+l.qte || 0) * l.c.pu; ht += x; tva += x * (+l.c.tva || 0) / 100; h += (+l.qte || 0) * (+l.c.temps || 0); achats += (+l.qte || 0) * (+l.c.pa || 0); }
  return { ht: round2(ht), ttc: round2(ht + tva), h, marge: round2(ht - achats - h * coutHoraireMoyen()) };
}
function asEntree(txt) {
  txt = txt.trim(); if (!txt) return;
  asUser(txt);
  const t = norm2(txt);
  if (AS.sugg.length && /^(oui|ok|d ?accord|vas ?y|go|yes|ouais)\b/.test(t)) return asRepondre("Oui", true);
  if (AS.sugg.length && /^(non|pas besoin|no)\b/.test(t)) return asRepondre("Non", true);
  if (AS.queue.length && AS.propose && /^(oui|ok|pareil|idem|la meme|meme)\b/.test(t)) return asPropose(true);
  if (AS.choix?.length) {
    const i = AS.choix[0].veg ? tailleCitee(AS.choix[0].veg, t) : /bois|planche|rondin|volige|chene|pin\b/.test(t) ? 0 : /acier|metal|corten|alu/.test(t) ? 1 : /beton|ciment/.test(t) ? 2 : /pierre|pave|granit/.test(t) ? 3 : -1;
    if (i >= 0 && (AS.choix[0].veg || !/\d/.test(t))) return asChoisir(i, true);
    if (i >= 0) { const x = AS.choix[0]; x.m = mesures(prepTexte(txt + " " + x.src)); return asChoisir(i, true); }
  }
  if (!AS.queue.length && AS.inconnus.length) {
    if (/^(passe|passer|non|laisse|oublie|annule|rien)\b/.test(t)) return asPasse(true);
    const p = !reconnu(prepTexte(txt)) && prixLibre(prepTexte(txt));
    if (p) return asPrixLibre(p);
  }
  if (AS.queue.length) {
    const l = AS.lignes[AS.queue[0]], q = lireReponse(txt, l.c.unite);
    if (q != null && !reconnu(prepTexte(txt))) { l.qte = q; AS.queue.shift(); asBot(`Noté : ${num(q)} ${esc(l.c.unite)} de ${esc(courtLib(l.c).toLowerCase())}.`); return asEtape(); }
  }
  const res = analyserDemande(txt);
  if (res.inconnus.length) AS.inconnus.push(...res.inconnus);
  if (res.choix.length) (AS.choix ||= []).push(...res.choix);
  if (!res.length && (res.inconnus.length || res.choix.length)) return asEtape();
  if (!res.length) { asBot(AS.queue.length ? "Je n'ai pas compris : réponds par un nombre, par exemple 25, ou 20 x 1,5." : "Je n'ai reconnu aucun travail dans ta phrase. Dis-moi ce qu'il faut faire, par exemple : plantation de 3 oliviers, 20 m de haie, muret en parpaings 8 m, 6 spots LED, arrosage goutte-à-goutte 40 m…"); return; }
  for (const r of res) {
    AS.lignes.push({ c: r.c, base: r.base, qte: r.qte, src: r.src, m: r.m });
    if (r.qte == null) AS.queue.push(AS.lignes.length - 1);
  }
  AS.suggFaites = false; AS.sugg = [];
  const trouves = res.map(r => `<li>${esc(courtLib(r.c))}${r.qte != null ? ` : <b>${num(r.qte)} ${esc(r.c.unite)}</b>` : ""}${r.base ? ` <small class="mut">(prix indicatif)</small>` : ""}</li>`).join("");
  asBot(`J'ai compris :<ul>${trouves}</ul>`);
  asEtape();
}
// « 45 € le m² », « 600 euros forfait », « 30 le mètre »… → { pu, unite }
function prixLibre(t) {
  const m = t.match(/(\d+(?:\.\d+)?)\s*(?:€|euros?|e\b|balles)?/); if (!m) return null;
  const reste = t.slice(m.index + m[0].length);
  const unite = /m2|m²|metres? carres?|carre/.test(reste) ? "m²" : /m3|m³|cube/.test(reste) ? "m³" : /\bml\b|metre|\bm\b|lineaire/.test(reste) ? "ml"
    : /heure|\bh\b/.test(reste) ? "h" : /jour/.test(reste) ? "jour" : /tonne|\bt\b/.test(reste) ? "t" : /piece|unite|\bu\b|chacun|chaque|pied|l un|par/.test(reste) ? "u" : "forfait";
  return { pu: +m[1], unite };
}
function asPrixLibre(p) {
  const x = AS.inconnus.shift();
  const c = { id: "", categorie: "Divers", libelle: x.lib, unite: p.unite, pu: p.pu, pa: round2(p.pu * 0.3), tva: 20, temps: 0, sap: false };
  const qte = p.unite === "forfait" ? 1 : quantite(p.unite, x.m);
  AS.lignes.push({ c, base: true, qte, src: x.src, m: x.m });
  if (qte == null) AS.queue.push(AS.lignes.length - 1);
  asBot(`Ajouté : ${esc(x.lib)} à ${eur(p.pu)} HT ${p.unite === "forfait" ? "le forfait" : "le " + esc(p.unite)}. Il sera enregistré dans tes « Ouvrages et prix » à la création du devis.`);
  AS.suggFaites = false; asEtape();
}
function asChoisir(i, dejaEcrit) {
  const x = AS.choix?.shift(); if (!x) return;
  const [lab, prefix] = x.opts[i];
  if (!dejaEcrit) asUser(lab);
  const o = typeof prefix === "string" ? ouvrage(prefix) : prefix; if (!o) return asEtape();
  const qte = quantite(o.c.unite, x.m);
  AS.lignes.push({ c: o.c, base: o.base, qte, src: x.src, m: x.m });
  if (qte == null) AS.queue.push(AS.lignes.length - 1);
  asBot(`Noté : ${esc(courtLib(o.c).toLowerCase())}${o.base ? ` <small class="mut">(prix indicatif)</small>` : ""}.`);
  AS.suggFaites = false; asEtape();
}
function asPasse(dejaEcrit) {
  if (!AS.inconnus.length) return;
  if (!dejaEcrit) asUser("Passer");
  AS.inconnus.shift(); asEtape();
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
    <form class="chatin" id="chatf"><textarea id="chatt" rows="2" placeholder="${AS.queue.length || AS.inconnus.length ? "Ta réponse…" : "Ex. : création d'une bande stérile 25 m sur 0,5 m avec bordure acier"}" aria-label="Ton message"></textarea>
      ${SR ? `<button type="button" class="btn mic" id="amic" aria-label="Dicter">${ICON.play}</button>` : ""}<button class="btn primary" aria-label="Envoyer">${ICON.right}</button></form></section>
  ${AS.lignes.length ? `<section class="card flush"><div class="ch pad"><h2>Estimation</h2><b>${eur(t.ttc)} TTC</b></div>
    <div class="scroll"><table class="t aest"><thead><tr><th>Ouvrage</th><th class="r">Qté</th><th class="r hide-s">PU HT</th><th class="r">Total HT</th><th></th></tr></thead><tbody>
    ${AS.lignes.map((l, i) => `<tr><td>${esc(courtLib(l.c))}<small>${esc(l.c.unite)} · ${eur(l.c.pu)} HT${l.base ? " · prix indicatif" : ""}</small></td><td class="r"><input type="number" step="any" data-aq="${i}" value="${l.qte ?? ""}" placeholder="?" aria-label="Quantité"></td><td class="r hide-s">${eur(l.c.pu)}</td><td class="r">${eur((+l.qte || 0) * l.c.pu)}</td><td><button class="ib sm" data-act="asDel" data-id="${i}" aria-label="Retirer">${ICON.trash}</button></td></tr>`).join("")}
    ${AS.lignes.some(l => +l.qte > 0) ? fraisPour(AS.lignes.filter(l => +l.qte > 0)).map(f => `<tr class="asfr"><td>${esc(f.c.libelle)}<small>${num(f.qte)} jour${f.qte > 1 ? "s" : ""} de chantier · ajouté d'office</small></td><td class="r">${num(f.qte)}</td><td class="r hide-s">${eur(f.c.pu)}</td><td class="r">${eur(f.qte * f.c.pu)}</td><td></td></tr>`).join("") : ""}
    </tbody><tfoot><tr><td colspan="2" class="r">Total HT</td><td class="hide-s"></td><td class="r"><b>${eur(t.ht)}</b></td><td></td></tr><tr><td colspan="2" class="r">Total TTC</td><td class="hide-s"></td><td class="r"><b>${eur(t.ttc)}</b></td><td></td></tr></tfoot></table></div>
    <div class="pad"><p class="mut sm">Environ <b>${num(t.h, 1)} h</b> de travail · marge estimée <b>${eur(t.marge)}</b>${AS.lignes.some(l => l.base) ? " · les « prix indicatifs » ne sont pas encore dans tes Ouvrages et prix : ils y seront ajoutés à la création du devis, ajuste-les ensuite." : ""}</p>
    <details><summary>Description pour le devis</summary><pre class="adesc">${esc(asObjet())}\n\n${esc(asDescription())}</pre></details>
    <div class="acts">${btn("asDevis", "Créer le devis", "quote", "primary")}${btn("asCopier", "Copier la description", "copy", "ghost")}</div></div></section>` : ""}
  <p class="hint">L'assistant fonctionne sur ton appareil, sans internet : il connaît plus de 150 ouvrages (plantation, gazon, taille, terrassement, allées, petite maçonnerie, clôtures, arrosage, drainage, éclairage…) et utilise en priorité les prix de tes « Ouvrages et prix ».</p>`;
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
    asPasse: () => { asPasse(); render(); },
    asChoix: i => { asChoisir(+i); render(); },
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

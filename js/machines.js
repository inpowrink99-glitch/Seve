// Sève — Parc matériel en cartes à retourner : dessin de la machine, caractéristiques, pièces d'usure et quand les changer.
// Caractéristiques indicatives des constructeurs (à vérifier sur la notice) ; intervalles d'entretien en heures d'utilisation.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

// Pièces d'usure par type de machine : [clé, pièce, toutes les … h, conseil]
const USURE = {
  tronconneuse: [["affutage", "Affûtage de la chaîne", 3, "À chaque plein, ou dès que la sciure devient de la poussière."], ["chaine", "Chaîne", 50, "À changer après 5 à 10 affûtages, ou si les gouges sont trop courtes."],
    ["guide", "Guide-chaîne", 120, "Le retourner chaque semaine ; le changer toutes les 2 à 3 chaînes."], ["pignon", "Pignon", 100, "À changer avec une chaîne sur deux."],
    ["filtre", "Filtre à air", 100, "Le nettoyer chaque jour, le changer s'il est abîmé ou colmaté."], ["bougie", "Bougie", 100, "Ou une fois par an."], ["crepine", "Crépine d'essence", 200, "Une fois par an."]],
  elagueuse: [["affutage", "Affûtage de la chaîne", 3, "À chaque plein : en élagage une chaîne affûtée, c'est la sécurité."], ["chaine", "Chaîne", 40, "À changer après 5 à 10 affûtages."],
    ["guide", "Guide-chaîne", 100, "Le retourner chaque semaine."], ["pignon", "Pignon", 80, "Avec une chaîne sur deux."], ["filtre", "Filtre à air", 80, "Nettoyage quotidien."], ["bougie", "Bougie", 100, "Ou une fois par an."]],
  taillehaie: [["graisse", "Graissage du réducteur", 25, "Graisse spéciale réducteur, par le graisseur."], ["lames", "Affûtage des lames", 50, "Lime plate, en gardant l'angle d'origine."],
    ["jeulames", "Lames (remplacement)", 400, "Quand l'affûtage ne suffit plus ou si une dent est cassée."], ["filtre", "Filtre à air", 100, "Nettoyage chaque semaine."], ["bougie", "Bougie", 100, "Ou une fois par an."]],
  perche: [["graisse", "Graissage du réducteur", 25, "Tête de coupe et renvoi d'angle."], ["lames", "Affûtage des lames", 50, "Lime plate."], ["jeulames", "Lames (remplacement)", 400, ""],
    ["filtre", "Filtre à air", 100, "Nettoyage chaque semaine."], ["bougie", "Bougie", 100, "Ou une fois par an."]],
  debroussailleuse: [["fil", "Fil / couteau", 8, "Fil à recharger selon l'usage ; couteau à affûter toutes les 8 h."], ["tete", "Tête à fil", 150, "Quand les œillets sont usés."],
    ["graisse", "Graissage du renvoi d'angle", 50, "Graisse spéciale réducteur."], ["filtre", "Filtre à air", 100, "Nettoyage chaque semaine."], ["bougie", "Bougie", 100, "Ou une fois par an."],
    ["embrayage", "Embrayage (contrôle)", 300, "Si la tête tourne au ralenti ou patine."]],
  souffleur: [["filtre", "Filtre à air (et pré-filtre)", 50, "Pré-filtre à nettoyer chaque jour en saison des feuilles."], ["bougie", "Bougie", 100, "Ou une fois par an."],
    ["crepine", "Crépine d'essence", 200, "Une fois par an."], ["harnais", "Harnais et sangles (contrôle)", 300, "Coutures et boucles."]],
  souffleurMain: [["filtre", "Filtre à air", 50, "Nettoyage chaque semaine."], ["bougie", "Bougie / batterie (contrôle)", 100, "Batterie : stocker à mi-charge l'hiver."]]
};
const TYPES_M = {
  tronconneuse: { lib: "Tronçonneuse", c: "#d9480f" }, elagueuse: { lib: "Élagueuse", c: "#c2410c" }, taillehaie: { lib: "Taille-haie", c: "#2f9e44" },
  perche: { lib: "Taille-haie sur perche", c: "#2b8a3e" }, debroussailleuse: { lib: "Débroussailleuse", c: "#e8a10c" }, souffleur: { lib: "Souffleur à dos", c: "#1c7ed6" }, souffleurMain: { lib: "Souffleur à main", c: "#4dabf7" }
};
// Modèles connus : caractéristiques indicatives du constructeur.
const MODELES = {
  "ms500i": { marque: "STIHL", nom: "MS 500i", type: "tronconneuse", cyl: 79.2, kw: 5, kg: 6.2, coupe: "Guide 50 à 71 cm", plus: ["Première tronçonneuse à injection électronique", "Très forte accélération de chaîne", "Abattage et gros bois"] },
  "ms462c": { marque: "STIHL", nom: "MS 462 C-M", type: "tronconneuse", cyl: 72.2, kw: 4.4, kg: 6, coupe: "Guide 45 à 63 cm", plus: ["M-Tronic : carburation automatique", "Abattage et façonnage"] },
  "ms261c": { marque: "STIHL", nom: "MS 261 C-M", type: "tronconneuse", cyl: 50.2, kw: 3, kg: 4.9, coupe: "Guide 37 à 45 cm, chaîne .325\"", plus: ["M-Tronic", "Polyvalente : débitage, éclaircie"] },
  "ms201tc": { marque: "STIHL", nom: "MS 201 TC-M", type: "elagueuse", cyl: 35.2, kw: 1.8, kg: 3.7, coupe: "Guide 30 à 35 cm", plus: ["Poignée supérieure : travail en hauteur, sur corde", "Réservée aux élagueurs formés"] },
  "ms151": { marque: "STIHL", nom: "MS 151 TC-E", type: "elagueuse", cyl: 23.6, kw: 1.1, kg: 2.6, coupe: "Guide 25 cm, chaîne 1/4\"", plus: ["La plus légère : fruitiers, taille de précision", "Démarrage facile ErgoStart"] },
  "hl94": { marque: "STIHL", nom: "HL 94 C-E", type: "perche", cyl: 24.1, kw: 0.9, kg: 6.4, coupe: "Lame 50 cm orientable", plus: ["Haies hautes et larges sans échafaudage", "Tête de coupe réglable sur 145°"] },
  "echoperche": { marque: "ECHO", nom: "Taille-haie sur perche", type: "perche", cyl: 21.2, kw: 0.7, kg: 6.2, coupe: "Lame orientable", plus: ["Haies hautes"] },
  "hs86": { marque: "STIHL", nom: "HS 86", type: "taillehaie", cyl: 22.7, kw: 0.95, kg: 5.4, coupe: "Lame 60 à 75 cm", plus: ["Professionnel, grosses branches", "Lame à dents espacées"] },
  "hs87": { marque: "STIHL", nom: "HS 87", type: "taillehaie", cyl: 22.7, kw: 1, kg: 5.7, coupe: "Lame 75 à 100 cm", plus: ["Taille de rabattage, grandes longueurs", "Lame simple face"] },
  "fs411": { marque: "STIHL", nom: "FS 411 C-EM", type: "debroussailleuse", cyl: 41.6, kw: 2, kg: 7.7, coupe: "Tête à fil ou couteau", plus: ["M-Tronic", "Gros débroussaillage, friches"] },
  "fs94": { marque: "STIHL", nom: "FS 94 RC-E", type: "debroussailleuse", cyl: 24.1, kw: 0.9, kg: 4.9, coupe: "Tête à fil", plus: ["Légère, poignée circulaire", "Finitions et bordures"] },
  "br800": { marque: "STIHL", nom: "BR 800 C-E", type: "souffleur", cyl: 79.9, kw: 3.2, kg: 11.7, coupe: "Force de soufflage ≈ 41 N", plus: ["Le plus puissant de la gamme", "Démarrage facile"] },
  "pb8010": { marque: "ECHO", nom: "PB-8010", type: "souffleur", cyl: 79.9, kw: 3.1, kg: 11.1, coupe: "Grand débit d'air", plus: ["Grandes surfaces, feuilles mouillées"] },
  "pb9010": { marque: "ECHO", nom: "PB-9010", type: "souffleur", cyl: 79.9, kw: 3.3, kg: 11.6, coupe: "Très grand débit d'air", plus: ["Le plus puissant ECHO"] },
  "stihlmain": { marque: "STIHL", nom: "Souffleur à main", type: "souffleurMain", cyl: 0, kw: 0.8, kg: 4, coupe: "", plus: ["Terrasses, allées, finitions"] },
  "echoelag": { marque: "ECHO", nom: "Élagueuse", type: "elagueuse", cyl: 25, kw: 1.1, kg: 2.7, coupe: "Guide 25 cm", plus: ["Taille et petit élagage"] }
};

// Dessins des machines (originaux, sans logo).
function dessinMachine(type, c) {
  const g = "#4a4f55", m = "#2b2f33", a = "#c9ced4";
  const D = {
    tronconneuse: `<rect x="96" y="58" width="96" height="16" rx="8" fill="${a}"/><g fill="${m}">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${102 + i * 11}" y="55" width="6" height="3"/><rect x="${102 + i * 11}" y="74" width="6" height="3"/>`).join("")}</g>
      <rect x="36" y="42" width="66" height="44" rx="12" fill="${c}"/><rect x="44" y="50" width="30" height="14" rx="4" fill="#fff" opacity=".85"/><path d="M28 70 q-10 0 -10 12 v6 h26 v-12z" fill="${g}"/><path d="M60 42 q0 -20 26 -20 q8 0 8 10" stroke="${g}" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="84" cy="80" r="6" fill="${m}"/>`,
    elagueuse: `<rect x="100" y="62" width="62" height="13" rx="6" fill="${a}"/><g fill="${m}">${[0, 1, 2, 3, 4].map(i => `<rect x="${106 + i * 11}" y="59" width="6" height="3"/>`).join("")}</g>
      <rect x="50" y="50" width="56" height="38" rx="11" fill="${c}"/><path d="M58 50 v-16 h40 v16" stroke="${g}" stroke-width="8" fill="none" stroke-linejoin="round"/><rect x="58" y="58" width="24" height="10" rx="3" fill="#fff" opacity=".85"/>`,
    taillehaie: `<rect x="92" y="60" width="100" height="10" rx="3" fill="${a}"/><g fill="${a}">${Array.from({ length: 12 }, (_, i) => `<path d="M${96 + i * 8} 60 l4 -6 l4 6z M${96 + i * 8} 70 l4 6 l4 -6z"/>`).join("")}</g>
      <rect x="34" y="46" width="62" height="38" rx="12" fill="${c}"/><path d="M40 46 q8 -22 40 -18" stroke="${g}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M26 64 q-8 0 -8 10 v8 h22" stroke="${g}" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="44" y="54" width="26" height="10" rx="3" fill="#fff" opacity=".85"/>`,
    perche: `<line x1="40" y1="96" x2="160" y2="30" stroke="${g}" stroke-width="6" stroke-linecap="round"/><rect x="14" y="86" width="40" height="26" rx="9" fill="${c}"/><rect x="20" y="92" width="18" height="8" rx="2" fill="#fff" opacity=".85"/>
      <g transform="rotate(-60 162 30)"><rect x="156" y="-4" width="12" height="60" rx="3" fill="${a}"/>${Array.from({ length: 7 }, (_, i) => `<path d="M156 ${i * 8} l-5 4 l5 4z M168 ${i * 8} l5 4 l-5 4z" fill="${a}"/>`).join("")}</g><circle cx="160" cy="30" r="7" fill="${c}"/>`,
    debroussailleuse: `<line x1="46" y1="34" x2="164" y2="96" stroke="${g}" stroke-width="6" stroke-linecap="round"/><rect x="22" y="20" width="40" height="30" rx="10" fill="${c}"/><rect x="28" y="26" width="18" height="8" rx="2" fill="#fff" opacity=".85"/>
      <path d="M80 30 q10 22 34 22" stroke="${m}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M74 46 l28 -26" stroke="${m}" stroke-width="5" stroke-linecap="round"/><ellipse cx="168" cy="100" rx="22" ry="6" fill="${m}" opacity=".85"/><circle cx="168" cy="98" r="8" fill="${c}"/><path d="M144 104 l-14 4 M192 104 l14 4" stroke="${a}" stroke-width="2"/>`,
    souffleur: `<rect x="30" y="24" width="12" height="76" rx="5" fill="${g}"/><rect x="40" y="34" width="56" height="58" rx="16" fill="${c}"/><circle cx="68" cy="63" r="18" fill="#fff" opacity=".25"/><circle cx="68" cy="63" r="10" fill="${m}" opacity=".6"/>
      <path d="M94 74 q22 4 30 18 l50 10" stroke="${a}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M124 92 l50 10" stroke="${g}" stroke-width="12" stroke-linecap="round" opacity=".35"/><rect x="104" y="64" width="18" height="8" rx="3" fill="${m}"/>`,
    souffleurMain: `<rect x="40" y="44" width="58" height="42" rx="14" fill="${c}"/><path d="M50 44 q10 -22 38 -12" stroke="${g}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M96 70 l90 14" stroke="${a}" stroke-width="12" stroke-linecap="round"/><rect x="50" y="56" width="22" height="9" rx="3" fill="#fff" opacity=".85"/>`
  };
  return `<svg viewBox="0 0 210 120" role="img" aria-label="${esc(TYPES_M[type]?.lib || "Machine")}">${D[type] || D.souffleurMain}</svg>`;
}

const modeleDe = m => MODELES[m.modele];
const typeDe = m => modeleDe(m)?.type || m.typeM || "";
// Usure d'une pièce : heures depuis le dernier changement (compteur de la machine) / intervalle.
function usurePiece(m, p) {
  const h = +m.compteur || 0, last = +(m.pieces?.[p[0]] ?? 0);
  return { depuis: Math.max(0, h - last), pct: Math.min(1, Math.max(0, (h - last) / p[2])) };
}

function carteMachine(m) {
  const t = typeDe(m), md = modeleDe(m) || {}, T = TYPES_M[t] || { lib: m.categorie || "Machine", c: "#868e96" }, P = USURE[t] || [];
  const stat = (lab, v, max, u) => v ? `<div class="pkst"><span>${lab}</span><i><b style="width:${Math.min(100, v / max * 100)}%"></b></i><em>${num(v, 1)} ${u}</em></div>` : "";
  const aFaire = P.filter(p => usurePiece(m, p).pct >= 0.9).length;
  return `<div class="pk" tabindex="0" data-flip="${m.id}" style="--pc:${T.c}" aria-label="${esc(m.nom)} : toucher pour retourner la carte">
   <div class="pkin">
    <div class="pkf">
      <div class="pkh"><b>${esc(md.nom || m.nom)}</b><span>${+m.quantite > 1 ? "×" + m.quantite : ""}</span></div>
      <div class="pkimg${m.photo ? " ph" : ""}">${m.photo ? `<img src="${m.photo}" alt="Photo de la machine">` : dessinMachine(t, T.c)}${db.settings.logo ? `<img class="pklogo" src="${db.settings.logo}" alt="">` : ""}<span class="pkmq">${esc(md.marque || m.marque || "")}</span></div>
      <div class="pkty">${esc(T.lib)}${aFaire ? ` <em class="pkal">${aFaire} à changer</em>` : ""}</div>
      ${stat("Puissance", md.kw, 5, "kW")}${stat("Cylindrée", md.cyl, 80, "cm³")}${stat("Poids", md.kg, 12, "kg")}
      <p class="pkfoot">${esc(byId("equipes", m.equipeId)?.nom || "Au dépôt")}${m.compteur ? ` · ${num(m.compteur, 0)} h` : ""}<small>Passe la souris ou touche la carte pour la retourner</small></p>
    </div>
    <div class="pkb">
      <div class="pkh"><b>${esc(md.nom || m.nom)}</b><span>${esc(md.marque || "")}</span></div>
      <ul class="pkspec">${[md.cyl && `Moteur ${num(md.cyl, 1)} cm³, ${num(md.kw, 1)} kW`, md.kg && `Poids ≈ ${num(md.kg, 1)} kg`, md.coupe, ...(md.plus || [])].filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      ${P.length ? `<h3>Pièces d'usure</h3><ul class="pkus">${P.map(p => { const u = usurePiece(m, p); return `<li title="${esc(p[3])}"><div><b>${esc(p[1])}</b><small>toutes les ${num(p[2], 0)} h${m.compteur ? ` · ${num(u.depuis, 0)} h faites` : ""}</small></div>
        ${m.compteur ? `<i class="${u.pct >= 0.9 ? "bad" : u.pct >= 0.7 ? "warn" : ""}"><b style="width:${u.pct * 100}%"></b></i>` : ""}<button class="chip sm" data-act="pChange" data-id="${m.id}|${p[0]}">Changé</button></li>`; }).join("")}</ul>` : ""}
      <p class="mut sm">${m.compteur ? "" : "Indique les heures de la machine (« Heures ») pour suivre l'usure. "}Caractéristiques indicatives, voir la notice. Mélange 2 temps à 2 % (1:50).</p>
      <div class="acts">${btnI("mHeures", "Heures", "clock", "sm", m.id)}${btnI("mPhoto", m.photo ? "Photo" : "Ajouter photo", "cam", "sm ghost", m.id)}${btnI("ent", "Entretien", "tool", "sm ghost", m.id)}${btnI("edit", "Modifier", "gear", "sm ghost", m.id)}</div>
    </div>
   </div>
  </div>`;
}

async function importParc(data) {
  history.replaceState(null, "", location.pathname + "#/materiel");
  try {
    const p = await lireLien(data);
    let ajout = 0, maj = 0;
    for (const x of p) {
      let eq = x.e ? db.equipes.find(e => norm2(e.nom).includes(norm2(x.e))) : null;
      if (x.e && !eq) { eq = { id: uid(), nom: x.e, couleur: /^elag/.test(norm2(x.e)) ? "#c2410c" : "#2f7d4a" }; db.equipes.push(eq); }
      const md = MODELES[x.k], nom = `${md?.marque || ""} ${md?.nom || x.k}`.trim();
      const ex = db.materiel.find(m => m.modele === x.k && (m.equipeId || "") === (eq?.id || "") && (m.note || "") === (x.r || ""));
      if (ex) { ex.quantite = x.q; maj++; continue; }
      db.materiel.push({ id: uid(), nom, marque: md?.marque || "", modele: x.k, categorie: TYPES_M[md?.type]?.lib || "", quantite: x.q, equipeId: eq?.id || "", note: x.r || "", etat: "ok", compteur: "", unite: "h", entretiens: [], pieces: {} });
      ajout++;
    }
    save(); toast(`Parc matériel : ${ajout} machines ajoutées${maj ? `, ${maj} mises à jour` : ""}`);
  } catch (e) { console.error(e); toast("Lien de parc matériel illisible."); }
  return true;
}

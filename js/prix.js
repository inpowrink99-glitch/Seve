// Sève — Prix d'achat fournisseurs et contrôle des prix de vente.
// Prix conseillé = fournitures achetées × (1 + marge sur fournitures) + temps × taux horaire de vente.
// Coût de revient = fournitures + temps × coût horaire chargé des salariés. Un prix sous ce coût fait perdre de l'argent.
// Les prix fournisseurs arrivent par un lien #prix=… (jamais envoyé au serveur) et restent sur l'appareil.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

const margeF = () => +(db.settings.margeFournitures ?? 30);
const arr05 = x => Math.round(x * 2) / 2;
// Taux horaire de vente : l'élagage (élagage, abattage, démontage, rognage) a son propre taux.
const TAUX_BASE = 45; // taux sur lequel la bibliothèque de prix a été construite
const estElagage = c => /elag|abatt|demontage|rognage|haubanage|grimp/.test(norm2(c.libelle)) || /elagage/.test(norm2(c.categorie));
const tauxDe = c => estElagage(c) ? +(db.settings.tauxElagage || db.settings.tauxHoraire || TAUX_BASE) : +(db.settings.tauxHoraire || TAUX_BASE);
// Prix de la bibliothèque recalé sur ton taux : seule la part main-d'œuvre change.
const puBiblio = b => arr05(b.pu + (+b.temps || 0) * (tauxDe(b) - TAUX_BASE));
const prixConseille = c => {
  if (!c.paSrc) { const b = BIBLIO.find(b => b.libelle === c.libelle); if (b) return puBiblio(b); }
  return arr05((+c.pa || 0) * (1 + margeF() / 100) + (+c.temps || 0) * tauxDe(c));
};

// Remonte au prix conseillé tous les ouvrages vendus trop bas (ne baisse jamais un prix). Rend le nombre modifié.
function rendreRentable() {
  let n = 0;
  for (const c of db.catalogue) {
    if (c.frais || !(+c.pa > 0)) continue;
    // Temps de travail revus : on les reporte sur l'ouvrage.
    const b = !c.paSrc && BIBLIO.find(b => b.libelle === c.libelle); if (b && b.temps > (+c.temps || 0)) c.temps = b.temps;
    if (c.categorie === "Végétaux") for (const v of VEGETAUX) v.tailles.forEach((_, i) => { if (libVeg(v, i) === c.libelle) { const p = prixVeg(v, i); if (p.temps > (+c.temps || 0)) { c.temps = p.temps; c.pa = p.pa; } } });
    const pc = prixConseille(c);
    if (c.pu < pc * 0.98) { c.pu = pc; n++; }
  }
  return n;
}

// Frais de chaque chantier : déplacement et carburant, une fois par jour de travail (8 h).
const FRAIS = [["Déplacement", "prixDeplacement", () => +(db.settings.tauxHoraire || TAUX_BASE)], ["Carburant", "prixCarburant", () => 10]];
function ouvrageFrais(lib, k, def) {
  let c = db.catalogue.find(x => x.libelle === lib);
  if (!c) { c = { id: uid(), categorie: "Divers", libelle: lib, unite: "u", pu: 0, pa: 0, tva: 20, temps: 0, sap: false, frais: true }; db.catalogue.push(c); }
  c.pu = +(db.settings[k] ?? def()); return c;
}
const joursDe = lignes => Math.max(1, Math.ceil(lignes.reduce((h, l) => h + (+l.qte || 0) * (+l.temps || 0), 0) / 8));
// Lignes de frais pour une liste de lignes { c|libelle, qte, temps } ; rien si elles y sont déjà.
function fraisPour(lignes) {
  const libs = lignes.map(l => norm2(l.c?.libelle || l.libelle || ""));
  const j = joursDe(lignes.map(l => ({ qte: l.qte, temps: l.c ? l.c.temps : l.temps })));
  return FRAIS.filter(([lib]) => !libs.some(x => x.startsWith(norm2(lib)))).map(([lib, k, def]) => ({ c: ouvrageFrais(lib, k, def), qte: j }));
}
// Ajoute déplacement et carburant à un devis qui a des lignes chiffrées et ne les a pas encore.
function ajouterFrais(doc) {
  const L = doc.lignes.filter(l => l.type === "ligne");
  if (!L.length || doc.sansFrais) return;
  for (const f of fraisPour(L)) doc.lignes.push(lineFromCat(f.c, f.qte));
}
const coutRevient = c => round2((+c.pa || 0) + (+c.temps || 0) * coutHoraireMoyen());

async function importPrix(data) {
  history.replaceState(null, "", location.pathname + "#/catalogue");
  try {
    const p = await lireLien(data);
    let maj = 0, ajout = 0;
    if (p.s) Object.assign(db.settings, p.s);
    for (const x of p.i || []) {
      const n = norm2(x.l);
      let c = db.catalogue.find(c => norm2(c.libelle).startsWith(n));
      if (!c) {
        const b = BIBLIO.find(b => norm2(b.libelle).startsWith(n));
        if (b) c = Object.assign(ouvrageBiblio(b), { id: uid() });
        else if (x.n) c = { id: uid(), categorie: x.n.categorie, libelle: x.l, unite: x.n.unite, pu: 0, pa: 0, tva: 20, temps: x.n.temps, sap: false };
        if (!c) continue;
        db.catalogue.push(c); ajout++;
        c.pa = x.pa; c.paSrc = x.s; if (!c.pu) c.pu = prixConseille(c);
      } else maj++;
      c.pa = x.pa; c.paSrc = x.s; c.paMaj = p.d;
    }
    const n = rendreRentable();
    save();
    toast(`Prix fournisseurs chargés : ${maj} mis à jour, ${ajout} ajoutés, ${n} prix remontés pour être rentable`);
    setTimeout(verifierPrix, 400);
  } catch (e) { console.error(e); toast("Lien de prix illisible : redemande-le."); }
  return true;
}

// Tableau de contrôle : chaque ouvrage avec son prix d'achat, son coût de revient, le prix conseillé et le tien.
async function verifierPrix() {
  const L = db.catalogue.filter(c => +c.pa > 0 && !c.frais).map(c => ({ c, cr: coutRevient(c), pc: prixConseille(c) }))
    .sort((a, b) => (a.c.pu - a.cr) / (a.cr || 1) - (b.c.pu - b.cr) / (b.cr || 1));
  if (!L.length) return toast("Aucun prix d'achat enregistré pour l'instant.");
  const pertes = L.filter(x => x.c.pu < x.cr).length, sous = L.filter(x => x.c.pu < x.pc).length;
  const etat = x => x.c.pu < x.cr ? `<span class="pill bad">À perte</span>` : x.c.pu < x.pc * 0.95 ? `<span class="pill warn">Trop bas</span>` : x.c.pu > x.pc * 1.25 ? `<span class="pill">Élevé</span>` : `<span class="pill ok">Correct</span>`;
  const r = await modal("Vérifier mes prix", `
    <p class="mut sm">Calcul : fournitures × ${num(1 + margeF() / 100, 2)} + temps × <b>${eur(+db.settings.tauxHoraire || 45)}/h</b> (élagage : ${eur(+(db.settings.tauxElagage || db.settings.tauxHoraire || 45))}/h). Les ouvrages de la bibliothèque sans prix fournisseur gardent leurs fournitures, seule la main-d'œuvre suit ton taux. Coût de revient avec ${eur(coutHoraireMoyen())}/h de salaire chargé. Change ces chiffres dans <a href="#/reglages">Réglages</a>.</p>
    ${pertes ? `<p class="vpal">⚠ <b>${pertes} ouvrage${pertes > 1 ? "s" : ""} vendu${pertes > 1 ? "s" : ""} à perte</b> : ton prix ne couvre pas les fournitures et la main-d'œuvre.</p>` : ""}
    <div class="scroll"><table class="t vprix"><thead><tr><th></th><th>Ouvrage</th><th class="r hide-s">Achat</th><th class="r hide-s">Temps</th><th class="r hide-s">Revient</th><th class="r">Conseillé</th><th class="r">Ton prix</th><th class="hide-s"></th></tr></thead><tbody>
    ${L.map((x, i) => `<tr><td><input type="checkbox" data-vp="${i}" ${x.c.pu < x.pc * 0.98 ? "checked" : ""} aria-label="Prendre le prix conseillé"></td>
      <td>${esc(x.c.libelle)}<small title="${esc(x.c.paSrc || "")}">${esc(x.c.unite)}<span class="show-s" style="display:none"> · achat ${eur(x.c.pa)}</span>${x.c.paSrc ? " · " + esc(x.c.paSrc.split(" :")[0]) : ""}</small><span class="show-s">${etat(x)}</span></td>
      <td class="r hide-s">${eur(x.c.pa)}</td><td class="r hide-s">${num(x.c.temps * 60, 0)} min</td><td class="r hide-s">${eur(x.cr)}</td>
      <td class="r"><b>${eur(x.pc)}</b></td><td class="r">${eur(x.c.pu)}</td><td class="hide-s">${etat(x)}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="mut sm">Coché : le prix conseillé remplace le tien. Par défaut, seuls les prix trop bas sont cochés (${sous}). Les devis déjà faits ne changent pas.</p>`,
    { wide: true, actions: [{ label: "Fermer", cls: "ghost", value: () => null }, { label: "Appliquer les prix cochés", cls: "primary", value: w => [...w.querySelectorAll("[data-vp]:checked")].map(b => +b.dataset.vp) }] });
  if (!r || !r.length) return;
  for (const i of r) L[i].c.pu = L[i].pc;
  save(); toast(`${r.length} prix mis à jour`); rerender();
}

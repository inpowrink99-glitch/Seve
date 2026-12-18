// Sève — Prix d'achat fournisseurs et contrôle des prix de vente.
// Prix conseillé = fournitures achetées × (1 + marge sur fournitures) + temps × taux horaire de vente.
// Coût de revient = fournitures + temps × coût horaire chargé des salariés. Un prix sous ce coût fait perdre de l'argent.
// Les prix fournisseurs arrivent par un lien #prix=… (jamais envoyé au serveur) et restent sur l'appareil.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

const margeF = () => +(db.settings.margeFournitures ?? 30);
const arr05 = x => Math.round(x * 2) / 2;
const prixConseille = c => arr05((+c.pa || 0) * (1 + margeF() / 100) + (+c.temps || 0) * (+db.settings.tauxHoraire || 45));
const coutRevient = c => round2((+c.pa || 0) + (+c.temps || 0) * coutHoraireMoyen());

async function importPrix(data) {
  history.replaceState(null, "", location.pathname + "#/catalogue");
  try {
    const p = await lireLien(data);
    let maj = 0, ajout = 0;
    for (const x of p.i || []) {
      const n = norm2(x.l);
      let c = db.catalogue.find(c => norm2(c.libelle).startsWith(n));
      if (!c) {
        const b = BIBLIO.find(b => norm2(b.libelle).startsWith(n));
        if (b) c = Object.assign(ouvrageBiblio(b), { id: uid() });
        else if (x.n) c = { id: uid(), categorie: x.n.categorie, libelle: x.l, unite: x.n.unite, pu: 0, pa: 0, tva: 20, temps: x.n.temps, sap: false };
        if (!c) continue;
        db.catalogue.push(c); ajout++;
        c.pa = x.pa; if (!c.pu) c.pu = prixConseille(c);
      } else maj++;
      c.pa = x.pa; c.paSrc = x.s; c.paMaj = p.d;
    }
    save();
    toast(`Prix fournisseurs chargés : ${maj} ouvrages mis à jour, ${ajout} ajoutés`);
    setTimeout(verifierPrix, 400);
  } catch (e) { console.error(e); toast("Lien de prix illisible : redemande-le."); }
  return true;
}

// Tableau de contrôle : chaque ouvrage avec son prix d'achat, son coût de revient, le prix conseillé et le tien.
async function verifierPrix() {
  const L = db.catalogue.filter(c => +c.pa > 0).map(c => ({ c, cr: coutRevient(c), pc: prixConseille(c) }))
    .sort((a, b) => (a.c.pu - a.cr) / (a.cr || 1) - (b.c.pu - b.cr) / (b.cr || 1));
  if (!L.length) return toast("Aucun prix d'achat enregistré pour l'instant.");
  const pertes = L.filter(x => x.c.pu < x.cr).length, sous = L.filter(x => x.c.pu < x.pc).length;
  const etat = x => x.c.pu < x.cr ? `<span class="pill bad">À perte</span>` : x.c.pu < x.pc * 0.95 ? `<span class="pill warn">Trop bas</span>` : x.c.pu > x.pc * 1.25 ? `<span class="pill">Élevé</span>` : `<span class="pill ok">Correct</span>`;
  const r = await modal("Vérifier mes prix", `
    <p class="mut sm">Calcul : fournitures × ${num(1 + margeF() / 100, 2)} + temps × <b>${eur(+db.settings.tauxHoraire || 45)}/h</b> (ton taux de vente). Coût de revient avec ${eur(coutHoraireMoyen())}/h de salaire chargé. Change ces chiffres dans <a href="#/reglages">Réglages</a>.</p>
    ${pertes ? `<p class="vpal">⚠ <b>${pertes} ouvrage${pertes > 1 ? "s" : ""} vendu${pertes > 1 ? "s" : ""} à perte</b> : ton prix ne couvre pas les fournitures et la main-d'œuvre.</p>` : ""}
    <div class="scroll"><table class="t vprix"><thead><tr><th></th><th>Ouvrage</th><th class="r hide-s">Achat</th><th class="r hide-s">Temps</th><th class="r hide-s">Revient</th><th class="r">Conseillé</th><th class="r">Ton prix</th><th class="hide-s"></th></tr></thead><tbody>
    ${L.map((x, i) => `<tr><td><input type="checkbox" data-vp="${i}" ${x.c.pu < x.pc * 0.95 ? "checked" : ""} aria-label="Prendre le prix conseillé"></td>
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

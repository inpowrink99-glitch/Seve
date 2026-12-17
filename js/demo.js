// Sève — bibliothèque d'ouvrages paysage par défaut et données d'exemple.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

// [catégorie, libellé, unité, prix HT, TVA, temps main-d'œuvre (h / unité), éligible SAP]
const CATALOGUE_BASE = [
  ["Entretien", "Tonte de pelouse avec ramassage", "m²", 0.18, 20, 0.004, true],
  ["Entretien", "Tonte de pelouse mulching", "m²", 0.14, 20, 0.003, true],
  ["Entretien", "Scarification et regarnissage de pelouse", "m²", 0.95, 20, 0.012, true],
  ["Entretien", "Désherbage manuel des massifs", "m²", 2.4, 20, 0.05, true],
  ["Entretien", "Ramassage des feuilles", "forfait", 85, 20, 1.5, true],
  ["Entretien", "Débroussaillage", "m²", 0.6, 20, 0.01, true],
  ["Entretien", "Passage d'entretien (main-d'œuvre jardinier)", "h", 42, 20, 1, true],
  ["Taille", "Taille de haie (2 faces + dessus), hauteur < 2 m", "ml", 4.5, 20, 0.08, true],
  ["Taille", "Taille de haie (2 faces + dessus), hauteur 2 à 3 m", "ml", 7.5, 20, 0.13, true],
  ["Taille", "Taille d'arbustes en forme", "u", 18, 20, 0.35, true],
  ["Taille", "Taille de fruitiers", "u", 45, 20, 0.8, true],
  ["Taille", "Élagage d'arbre (sur corde ou nacelle)", "u", 380, 20, 5, false],
  ["Taille", "Abattage d'arbre avec démontage", "u", 650, 20, 8, false],
  ["Taille", "Rognage de souche", "u", 120, 20, 1.5, false],
  ["Évacuation", "Évacuation des déchets verts en déchetterie", "m³", 32, 20, 0.3, true],
  ["Évacuation", "Broyage des branchages sur place", "h", 75, 20, 1, false],
  ["Création", "Préparation du sol (décompactage, affinage)", "m²", 3.2, 20, 0.04, false],
  ["Création", "Apport de terre végétale (fourniture et mise en œuvre)", "m³", 58, 20, 0.6, false],
  ["Création", "Engazonnement par semis (semences comprises)", "m²", 4.8, 20, 0.05, false],
  ["Création", "Pose de gazon en rouleaux (fourniture comprise)", "m²", 14, 20, 0.1, false],
  ["Création", "Pose de toile de paillage", "m²", 3.5, 20, 0.04, false],
  ["Création", "Paillage écorces de pin (fourniture et pose, 7 cm)", "m²", 6.8, 20, 0.04, false],
  ["Création", "Bordure acier pour massif", "ml", 24, 20, 0.2, false],
  ["Plantation", "Plantation de haie (plants en godet, 3/ml)", "ml", 28, 20, 0.25, false],
  ["Plantation", "Plantation d'arbuste en conteneur (fourniture comprise)", "u", 32, 20, 0.3, false],
  ["Plantation", "Plantation d'arbre tige 10/12 avec tuteurage", "u", 210, 20, 1.5, false],
  ["Plantation", "Vivaces en godet (fourniture et plantation)", "u", 7.5, 20, 0.08, false],
  ["Maçonnerie", "Terrasse en dalles sur lit de sable stabilisé", "m²", 95, 20, 1, false],
  ["Maçonnerie", "Terrasse bois pin classe 4 sur lambourdes", "m²", 140, 20, 1.4, false],
  ["Maçonnerie", "Allée en pavés béton", "m²", 85, 20, 0.9, false],
  ["Maçonnerie", "Allée gravillonnée (géotextile + 5 cm)", "m²", 28, 20, 0.25, false],
  ["Maçonnerie", "Bordure béton posée sur béton", "ml", 32, 20, 0.3, false],
  ["Maçonnerie", "Muret en pierre sèche", "ml", 220, 20, 3, false],
  ["Arrosage", "Arrosage automatique enterré (par zone)", "u", 450, 20, 4, false],
  ["Arrosage", "Programmateur arrosage", "u", 180, 20, 0.5, false],
  ["Arrosage", "Mise en route / hivernage arrosage", "forfait", 95, 20, 1.2, true],
  ["Clôture", "Clôture panneaux rigides H 1,53 m", "ml", 68, 20, 0.5, false],
  ["Clôture", "Portillon assorti", "u", 420, 20, 2, false],
  ["Divers", "Déplacement et installation de chantier", "forfait", 60, 20, 0.5, false],
  ["Divers", "Location mini-pelle avec chauffeur", "jour", 520, 20, 8, false],
  ["Création", "Création de bande stérile (décaissement 10 cm, géotextile, gravier ou galets)", "m²", 38, 20, 0.35, false],
  ["Création", "Couche de concassé 0/31,5 compacté (fourniture et mise en œuvre, 10 cm)", "m²", 19, 20, 0.15, false],
  ["Création", "Décaissement et évacuation des terres", "m³", 48, 20, 0.6, false],
  ["Création", "Gazon synthétique (fourniture et pose, sous-couche comprise)", "m²", 48, 20, 0.35, false],
  ["Arrosage", "Arrosage goutte-à-goutte (fourniture et pose)", "ml", 7.5, 20, 0.06, false],
  ["Création", "Enrochement / rochers décoratifs (fourniture et pose)", "t", 145, 20, 1, false],
  ["Maçonnerie", "Dalle béton armé 12 cm", "m²", 85, 20, 0.8, false]
];

function defaultCatalogue() {
  // Prix d'achat des fournitures estimé par catégorie (modifiable ouvrage par ouvrage)
  const PART = { Entretien: 0.03, Taille: 0.02, "Évacuation": 0.35, "Création": 0.4, Plantation: 0.5, "Maçonnerie": 0.45, Arrosage: 0.45, "Clôture": 0.5, Divers: 0.3 };
  return CATALOGUE_BASE.map(([categorie, libelle, unite, pu, tva, temps, sap]) => ({ id: uid(), categorie, libelle, unite, pu, pa: round2(pu * (PART[categorie] || 0.3)), tva, temps, sap }));
}

function seedDemo() {
  const d = emptyDB();
  d.settings = Object.assign(d.settings, {
    societe: "Les Jardins du Val", forme: "SARL au capital de 10 000 €", adresse: "12 chemin des Prés", cp: "69380", ville: "Lozanne",
    tel: "04 78 00 00 00", email: "contact@jardinsduval.fr", siret: "123 456 789 00012", tvaIntra: "FR12123456789",
    iban: "FR76 3000 1007 9412 3456 7890 185", bic: "BDFEFRPPXXX", assurance: "Décennale n° 000000 – Assureur Exemple",
    sapNumero: "SAP123456789"
  });
  d.catalogue = defaultCatalogue();
  const cat = l => d.catalogue.find(c => c.libelle.startsWith(l));
  const line = (l, qte) => { const c = cat(l); return { id: uid(), type: "ligne", libelle: c.libelle, unite: c.unite, qte, pu: c.pu, pa: c.pa, tva: c.tva, temps: c.temps, sap: c.sap }; };
  const titre = t => ({ id: uid(), type: "titre", libelle: t });

  const e1 = { id: uid(), nom: "Équipe Création", couleur: "#2f7d4a" }, e2 = { id: uid(), nom: "Équipe Entretien", couleur: "#2563a8" };
  d.equipes = [e1, e2];
  d.employes = [
    { id: uid(), nom: "Julien Martin", role: "Chef d'équipe", equipeId: e1.id, cout: 28 },
    { id: uid(), nom: "Kevin Dubois", role: "Ouvrier paysagiste", equipeId: e1.id, cout: 22 },
    { id: uid(), nom: "Sarah Leroy", role: "Cheffe d'équipe", equipeId: e2.id, cout: 27 },
    { id: uid(), nom: "Tom Girard", role: "Apprenti", equipeId: e2.id, cout: 14 }
  ];

  const C = (o) => Object.assign({ id: uid(), createdAt: today(), notes: "", email: "", tel: "", civilite: "" }, o);
  const c1 = C({ type: "particulier", civilite: "M. et Mme", nom: "Bernard", prenom: "", adresse: "4 allée des Tilleuls", cp: "69380", ville: "Lozanne", tel: "06 12 34 56 78", email: "bernard@example.com", source: "Bouche à oreille" });
  const c2 = C({ type: "particulier", civilite: "Mme", nom: "Petit", prenom: "Claire", adresse: "18 route de Lyon", cp: "69210", ville: "L'Arbresle", tel: "06 98 76 54 32", source: "Site internet" });
  const c3 = C({ type: "pro", societe: "Résidence Les Coteaux (syndic Foncia)", nom: "Résidence Les Coteaux", adresse: "2 rue du Stade", cp: "69140", ville: "Rillieux-la-Pape", tel: "04 72 00 00 00", source: "Appel d'offres" });
  const c4 = C({ type: "collectivite", societe: "Mairie de Civrieux", nom: "Mairie de Civrieux", adresse: "Place de la Mairie", cp: "69380", ville: "Civrieux-d'Azergues", tel: "04 78 43 00 00" });
  const c5 = C({ type: "particulier", civilite: "M.", nom: "Rousseau", prenom: "Marc", adresse: "7 impasse du Lavoir", cp: "69380", ville: "Chessy", tel: "06 11 22 33 44", source: "Panneau de chantier" });
  d.clients = [c1, c2, c3, c4, c5];

  const S = (o) => Object.assign({ id: uid(), createdAt: today(), photos: [], notes: "", statut: "en_cours" }, o);
  const s1 = S({ clientId: c1.id, nom: "Création jardin arrière", adresse: c1.adresse, cp: c1.cp, ville: c1.ville, surface: 450, statut: "en_cours", notes: "Accès par le portail latéral, largeur 1,20 m. Chien dans le jardin." });
  const s2 = S({ clientId: c2.id, nom: "Entretien annuel", adresse: c2.adresse, cp: c2.cp, ville: c2.ville, surface: 800, statut: "en_cours" });
  const s3 = S({ clientId: c3.id, nom: "Espaces verts résidence", adresse: c3.adresse, cp: c3.cp, ville: c3.ville, surface: 3200, statut: "en_cours" });
  const s4 = S({ clientId: c4.id, nom: "Fleurissement place de l'église", adresse: c4.adresse, cp: c4.cp, ville: c4.ville, surface: 120, statut: "a_planifier" });
  const s5 = S({ clientId: c5.id, nom: "Terrasse et allée", adresse: c5.adresse, cp: c5.cp, ville: c5.ville, surface: 60, statut: "prospect" });
  d.chantiers = [s1, s2, s3, s4, s5];

  db = d; // nextNumber lit db
  const t = today();
  const dv = (o) => Object.assign({ id: uid(), remise: 0, acompte: 30, notes: "", factureIds: [] }, o);
  const hist = seedHistory(d, t, line, titre, [c1, c2, c3, c4, c5], [e1, e2]);
  const D1 = dv({ numero: nextNumber("devis", addDays(t, -40)), clientId: c1.id, chantierId: s1.id, date: addDays(t, -40), validite: addDays(t, -10), objet: "Création du jardin arrière", statut: "accepte",
    lignes: [titre("Préparation"), line("Déplacement", 1), line("Préparation du sol", 300), line("Apport de terre", 15),
      titre("Engazonnement et massifs"), line("Engazonnement par semis", 240), line("Pose de toile", 60), line("Paillage écorces", 60), line("Plantation d'arbuste", 18), line("Bordure acier", 35),
      titre("Terrasse"), line("Terrasse en dalles", 22)] });
  const D2 = dv({ numero: nextNumber("devis", addDays(t, -6)), clientId: c5.id, chantierId: s5.id, date: addDays(t, -6), validite: addDays(t, 24), objet: "Terrasse bois et allée gravillonnée", statut: "envoye",
    lignes: [line("Terrasse bois", 28), line("Allée gravillonnée", 25), line("Bordure béton", 30), line("Évacuation des déchets", 4), Object.assign(line("Arrosage automatique", 1), { option: true }), Object.assign(line("Programmateur", 1), { option: true })] });
  const D3 = dv({ numero: nextNumber("devis", addDays(t, -2)), clientId: c4.id, chantierId: s4.id, date: addDays(t, -2), validite: addDays(t, 28), objet: "Fleurissement et paillage place de l'église", statut: "brouillon",
    lignes: [line("Vivaces en godet", 140), line("Paillage écorces", 120), line("Arrosage automatique", 2)] });
  d.devis = [...hist.devis, D1, D2, D3];

  // Factures sur 12 mois (contrats et chantiers) pour remplir le tableau de bord.
  const F = (o) => { const f = Object.assign({ id: uid(), statut: "emise", paiements: [], remise: 0, notes: "" }, o); f.echeance = addDays(f.date, 30); return f; };
  const fs = [];
  const now = parseISO(t);
  for (let m = 11; m >= 0; m--) {
    const dd = new Date(now.getFullYear(), now.getMonth() - m, m ? 28 : Math.max(1, Math.min(now.getDate() - 1, 10))); const date = iso(dd);
    const saison = [0, 1, 10, 11].includes(dd.getMonth()) ? 0.4 : 1;
    const f1 = F({ clientId: c2.id, chantierId: s2.id, date, objet: `Entretien du jardin – ${MOIS[dd.getMonth()]}`, lignes: [line("Passage d'entretien", Math.round(8 * saison) || 2), line("Tonte de pelouse avec ramassage", Math.round(1600 * saison))] });
    if (m > 0) f1.paiements.push({ id: uid(), date: addDays(date, 12), montant: totals(f1).ttc, mode: "Virement" });
    if (m > 0) { const f2 = F({ clientId: c3.id, chantierId: s3.id, date, objet: `Contrat espaces verts – ${MOIS[dd.getMonth()]}`, lignes: [line("Passage d'entretien", Math.round(30 * saison)), line("Taille de haie (2 faces + dessus), hauteur < 2", Math.round(120 * saison))] });
    if (m > 1) f2.paiements.push({ id: uid(), date: addDays(date, 25), montant: totals(f2).ttc, mode: "Virement" });
    fs.push(f2); }
    fs.push(f1);
    if (m % 3 === 0 && m > 0) {
      const f3 = F({ clientId: c5.id, date, objet: "Élagage et évacuation", lignes: [line("Élagage", 2), line("Évacuation des déchets", 6)] });
      if (m > 3) f3.paiements.push({ id: uid(), date: addDays(date, 20), montant: totals(f3).ttc, mode: "Chèque" });
      fs.push(f3);
    }
  }
  const acompte = F({ clientId: c1.id, chantierId: s1.id, devisId: D1.id, date: addDays(t, -35), type: "acompte", objet: `Acompte de 30 % sur devis ${D1.numero}`,
    lignes: [{ id: uid(), type: "ligne", libelle: `Acompte 30 % – devis ${D1.numero}`, unite: "forfait", qte: 1, pu: round2(totals(D1).htNet * 0.3), tva: 20, temps: 0, sap: false }] });
  acompte.paiements.push({ id: uid(), date: addDays(t, -33), montant: totals(acompte).ttc, mode: "Virement" });
  D1.factureIds.push(acompte.id);
  fs.push(acompte);
  // Une facture en retard
  const late = F({ clientId: c4.id, chantierId: s4.id, date: addDays(t, -50), objet: "Taille des massifs municipaux", lignes: [line("Taille d'arbustes", 40), line("Évacuation des déchets", 3)] });
  fs.push(late);
  fs.push(...hist.factures);
  fs.sort((a, b) => a.date.localeCompare(b.date)).forEach(f => f.numero = nextNumber("facture", f.date));
  d.factures = fs;

  d.contrats = [
    { id: uid(), clientId: c2.id, chantierId: s2.id, libelle: "Entretien complet du jardin", montantHT: 240, tva: 20, sap: true, moisDebut: 3, moisFin: 11, frequence: 14, equipeId: e2.id, duree: 4, actif: true, prestations: "Tonte, taille des haies 2 fois par an, désherbage des massifs, ramassage des feuilles à l'automne." },
    { id: uid(), clientId: c3.id, chantierId: s3.id, libelle: "Contrat espaces verts résidence", montantHT: 1150, tva: 20, sap: false, moisDebut: 1, moisFin: 12, frequence: 7, equipeId: e2.id, duree: 7, actif: true, prestations: "Tonte, entretien des massifs, taille des haies, ramassage des feuilles, nettoyage des allées." }
  ];

  // Planning de la semaine en cours et de la suivante
  const mon = mondayOf(t);
  const I = (o) => Object.assign({ id: uid(), statut: "prevu", notes: "", photos: [], pointages: [], duree: 7 }, o);
  const ints = [];
  for (let i = 0; i < 10; i++) {
    const day = addDays(mon, i < 5 ? i : i + 2);
    ints.push(I({ date: day, equipeId: e1.id, chantierId: s1.id, libelle: i < 3 ? "Préparation du sol et apport de terre" : i < 6 ? "Terrasse en dalles" : "Plantations et paillage", duree: 8 }));
  }
  for (const k of [0, 2, 4, 7, 9]) ints.push(I({ date: addDays(mon, k < 5 ? k : k + 2), equipeId: e2.id, chantierId: s3.id, contratId: d.contrats[1].id, libelle: "Entretien résidence", duree: 7 }));
  ints.push(I({ date: addDays(mon, 3), equipeId: e2.id, chantierId: s2.id, contratId: d.contrats[0].id, libelle: "Passage d'entretien", duree: 4 }));
  ints.push(I({ date: addDays(mon, 1), equipeId: e2.id, chantierId: s5.id, libelle: "Métré terrasse et allée", duree: 1.5 }));
  for (const x of ints) if (x.date < t) x.statut = "fait";
  d.interventions = [...hist.interventions, ...ints];
  seedTerrain(d, t);
  seedPlus(d, t);
  d.depenses = [
    { id: uid(), date: addDays(t, -30), chantierId: s1.id, libelle: "Terre végétale 15 m³", montant: 540 },
    { id: uid(), date: addDays(t, -12), chantierId: s1.id, libelle: "Dalles grès cérame 24 m²", montant: 1180 }
  ];
  seedPro(d, t);
  return d;
}

// Exemple d'activité terrain : pointages, photos, signatures et signalements.
function demoPhoto(label, c1, c2) {
  const c = document.createElement("canvas"); c.width = 640; c.height = 420;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 420); grd.addColorStop(0, c1); grd.addColorStop(1, c2);
  g.fillStyle = grd; g.fillRect(0, 0, 640, 420);
  g.fillStyle = "rgba(255,255,255,.15)";
  for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 97) % 640, 260 + (i * 53) % 160, 18 + (i % 5) * 6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(0, 360, 640, 60);
  g.fillStyle = "#fff"; g.font = "600 26px sans-serif"; g.fillText(label, 20, 400);
  return c.toDataURL("image/jpeg", 0.7);
}
function demoSignature() {
  const c = document.createElement("canvas"); c.width = 600; c.height = 220;
  const g = c.getContext("2d"); g.lineWidth = 3; g.lineCap = "round"; g.strokeStyle = "#1b2a1f";
  g.beginPath(); g.moveTo(60, 150);
  for (let x = 60; x < 520; x += 6) g.lineTo(x, 120 + Math.sin(x / 23) * 40 * Math.cos(x / 71));
  g.stroke(); return c.toDataURL("image/png");
}
function seedTerrain(d, t) {
  const at = (day, hh, mm) => { const x = parseISO(day); x.setHours(hh, mm, 0, 0); return x.toISOString(); };
  const emp = n => d.employes.find(e => e.nom.startsWith(n));
  const [julien, kevin, sarah, tom] = ["Julien", "Kevin", "Sarah", "Tom"].map(emp);
  const ch = n => d.chantiers.find(s => s.nom.startsWith(n));
  // Dernier jour travaillé avant aujourd'hui, et aujourd'hui (si des interventions sont prévues)
  const past = d.interventions.filter(i => i.date < t).map(i => i.date).sort().pop();
  const doneDays = d.interventions.filter(i => i.date === past);
  for (const i of doneDays) {
    const team = i.equipeId === d.equipes[0].id ? [julien, kevin] : [sarah, tom];
    i.pointages = team.map(e => ({ id: uid(), employeId: e.id, debut: at(i.date, 8, 2), fin: at(i.date, 16, 45) }));
    i.termineLe = at(i.date, 16, 45); i.termineePar = team[0].id;
    i.signature = demoSignature(); i.signataire = "";
  }
  const todayInts = d.interventions.filter(i => i.date === t);
  const creation = todayInts.find(i => i.equipeId === d.equipes[0].id);
  if (creation) {
    creation.pointages = [julien, kevin].map(e => ({ id: uid(), employeId: e.id, debut: at(t, 8, 5), fin: null }));
    const ph = { id: uid(), data: demoPhoto("Zone du fond décompactée", "#6f8f4e", "#4a3b2a"), date: t, at: at(t, 9, 40), auteur: kevin.nom, employeId: kevin.id };
    creation.photos.push(ph); ch("Création").photos.push(Object.assign({}, ph, { legende: "Avancement" }));
  }
  const ph2 = demoPhoto("Avant travaux – côté terrasse", "#8fae6a", "#5d4a33");
  ch("Création").photos.unshift({ id: uid(), data: ph2, date: addDays(t, -10), legende: "Avant travaux" });
  const day1 = past || addDays(t, -1);
  d.retours = [
    { id: uid(), at: at(t, 10, 20), employeId: kevin.id, chantierId: ch("Création").id, type: "materiel", texte: "Il manque environ 3 m³ de terre végétale pour finir la zone du fond. À commander pour demain matin si possible.", photo: null, statut: "ouvert", reponse: "" },
    { id: uid(), at: at(day1, 15, 40), employeId: sarah.id, chantierId: ch("Espaces verts").id, type: "supplement", texte: "Le gardien demande un devis pour abattre le bouleau mort près du parking (environ 12 m).", photo: demoPhoto("Bouleau mort – parking", "#9aa7a0", "#5b5b4f"), statut: "ouvert", reponse: "" },
    { id: uid(), at: at(day1, 11, 5), employeId: tom.id, chantierId: ch("Entretien annuel").id, type: "probleme", texte: "Portail fermé, la cliente ne répond pas. On repasse jeudi ?", photo: null, statut: "traite", reponse: "Oui, je l'ai eue au téléphone : elle laisse le portail ouvert jeudi." },
    { id: uid(), at: at(day1, 16, 30), employeId: julien.id, chantierId: ch("Création").id, type: "info", texte: "Lit de sable de la terrasse terminé. Pose des dalles prévue demain.", photo: null, statut: "traite", reponse: "Parfait, merci Julien." }
  ];
}

// Exemple : matériel, fournisseurs, commandes et absences.
function seedPlus(d, t) {
  const [e1, e2] = d.equipes;
  const emp = n => d.employes.find(e => e.nom.startsWith(n));
  const ch = n => d.chantiers.find(s => s.nom.startsWith(n));
  d.materiel = [
    { id: uid(), nom: "Tondeuse autoportée", categorie: "Tondeuse autoportée", marque: "Kubota G23", numero: "KB-23-0412", equipeId: e2.id, etat: "ok", compteur: 1180, unite: "h", prochainEntretien: addDays(t, 6), prochainControle: "", achat: "2021-03-15", valeur: 14500, notes: "Vidange toutes les 100 h.", entretiens: [{ id: uid(), date: addDays(t, -95), libelle: "Vidange, filtres, affûtage des lames", cout: 210 }] },
    { id: uid(), nom: "Camion benne Iveco", categorie: "Véhicule", marque: "Iveco Daily 35C", numero: "GH-512-PL", equipeId: e1.id, etat: "ok", compteur: 86400, unite: "km", prochainEntretien: addDays(t, 60), prochainControle: addDays(t, -3), achat: "2019-06-01", valeur: 38000, notes: "", entretiens: [{ id: uid(), date: addDays(t, -140), libelle: "Révision 80 000 km", cout: 540 }] },
    { id: uid(), nom: "Taille-haie thermique", categorie: "Taille-haie", marque: "Stihl HS 82", numero: "", equipeId: e2.id, etat: "panne", compteur: "", unite: "h", prochainEntretien: "", prochainControle: "", notes: "Ne démarre plus, carburateur ?", entretiens: [] },
    { id: uid(), nom: "Mini-pelle 1,8 t", categorie: "Mini-pelle", marque: "Kubota KX018", numero: "MP-018-77", equipeId: e1.id, etat: "ok", compteur: 2310, unite: "h", prochainEntretien: addDays(t, 45), prochainControle: addDays(t, 120), notes: "VGP annuelle.", entretiens: [] },
    { id: uid(), nom: "Débroussailleuse", categorie: "Débroussailleuse", marque: "Stihl FS 410", numero: "", equipeId: e2.id, etat: "ok", compteur: "", unite: "h", prochainEntretien: addDays(t, 30), prochainControle: "", notes: "", entretiens: [] }
  ];
  const f1 = { id: uid(), nom: "Pépinières du Beaujolais", categorie: "Pépinière", contact: "Anne", tel: "04 74 00 00 01", email: "commandes@pepinieres-exemple.fr", adresse: "Route de Villefranche, 69400 Gleizé", notes: "Remise pro 15 %." };
  const f2 = { id: uid(), nom: "Négoce Matériaux Azergues", categorie: "Matériaux", contact: "Comptoir", tel: "04 78 00 00 02", email: "", adresse: "ZA des Prés, 69380 Lozanne", notes: "Livraison le lendemain si commande avant 15 h." };
  const f3 = { id: uid(), nom: "Terres et Amendements du Rhône", categorie: "Terre et amendements", contact: "", tel: "04 78 00 00 03", email: "", adresse: "", notes: "" };
  d.fournisseurs = [f1, f2, f3];
  db = d;
  const C = o => Object.assign({ id: uid(), numero: nextNumber("commande", o.date), notes: "" }, o);
  d.commandes = [
    C({ fournisseurId: f2.id, chantierId: ch("Création").id, date: addDays(t, -14), livraison: addDays(t, -12), statut: "recue", lignes: [{ libelle: "Dalles grès cérame 60×60", qte: 24, unite: "m²", pu: 42 }, { libelle: "Sable stabilisé", qte: 2, unite: "t", pu: 85 }] }),
    C({ fournisseurId: f1.id, chantierId: ch("Création").id, date: addDays(t, -2), livraison: t, statut: "commandee", lignes: [{ libelle: "Photinia Red Robin C10", qte: 10, unite: "u", pu: 14.5 }, { libelle: "Abelia grandiflora C5", qte: 8, unite: "u", pu: 9.8 }, { libelle: "Écorces de pin 10/25", qte: 5, unite: "m³", pu: 38 }] }),
    C({ fournisseurId: f3.id, chantierId: ch("Création").id, date: t, livraison: addDays(t, 1), statut: "a_commander", lignes: [{ libelle: "Terre végétale criblée", qte: 3, unite: "m³", pu: 36 }] })
  ];
  d.absences = [
    { id: uid(), employeId: emp("Tom").id, du: addDays(t, 1), au: addDays(t, 1), motif: "Formation", note: "Journée CFA" },
    { id: uid(), employeId: emp("Kevin").id, du: addDays(mondayOf(t), 14), au: addDays(mondayOf(t), 18), motif: "Congés payés", note: "" }
  ];
}

// Retire les données d'exemple en gardant tout ce que l'utilisateur a saisi ou importé.
const DEMO_SIGN = {
  clients: c => [["Bernard", "Lozanne"], ["Petit", "L'Arbresle"], ["Résidence Les Coteaux", "Rillieux-la-Pape"], ["Mairie de Civrieux", "Civrieux-d'Azergues"], ["Rousseau", "Chessy"]].some(([n, v]) => c.nom === n && c.ville === v),
  equipes: e => ["Équipe Création", "Équipe Entretien"].includes(e.nom),
  employes: e => ["Julien Martin", "Kevin Dubois", "Sarah Leroy", "Tom Girard"].includes(e.nom),
  fournisseurs: f => ["Pépinières du Beaujolais", "Négoce Matériaux Azergues", "Terres et Amendements du Rhône"].includes(f.nom),
  materiel: m => [["Tondeuse autoportée", "Kubota G23"], ["Camion benne Iveco", "Iveco Daily 35C"], ["Taille-haie thermique", "Stihl HS 82"], ["Mini-pelle 1,8 t", "Kubota KX018"], ["Débroussailleuse", "Stihl FS 410"]].some(([n, k]) => m.nom === n && m.marque === k)
};
const DEMO_TXT = {
  chantiers: ["Création jardin arrière", "Entretien annuel", "Espaces verts résidence", "Fleurissement place de l'église", "Terrasse et allée"],
  devis: ["Création du jardin arrière", "Terrasse bois et allée gravillonnée", "Fleurissement et paillage place de l'église"],
  factures: [/^Entretien du jardin – /, /^Contrat espaces verts – /, /^Élagage et évacuation$/, /^Acompte de 30 % sur devis /, /^Taille des massifs municipaux$/],
  contrats: ["Entretien complet du jardin", "Contrat espaces verts résidence"],
  interventions: ["Préparation du sol et apport de terre", "Terrasse en dalles", "Plantations et paillage", "Entretien résidence", "Passage d'entretien", "Métré terrasse et allée"],
  depenses: ["Terre végétale 15 m³", "Dalles grès cérame 24 m²"]
};
function demoPlan(d) {
  const ids = {}, set = (k, f) => ids[k] = new Set(d[k].filter(f).map(x => x.id));
  for (const k of ["equipes", "employes", "fournisseurs", "materiel"]) set(k, DEMO_SIGN[k]);
  const cl0 = new Set(d.clients.filter(DEMO_SIGN.clients).map(c => c.id));
  const txt = (k, v) => DEMO_TXT[k].some(t => t instanceof RegExp ? t.test(v || "") : t === v);
  set("chantiers", s => cl0.has(s.clientId) && txt("chantiers", s.nom));
  const ch = ids.chantiers;
  set("devis", x => cl0.has(x.clientId) && !x.importe && txt("devis", x.objet));
  set("contrats", x => cl0.has(x.clientId) && txt("contrats", x.libelle));
  set("factures", x => cl0.has(x.clientId) && (txt("factures", x.objet) || ids.contrats.has(x.contratId)));
  set("interventions", i => ch.has(i.chantierId) && (txt("interventions", i.libelle) || ids.contrats.has(i.contratId) || /^Remplacement sous garantie/.test(i.libelle)));
  set("depenses", x => ch.has(x.chantierId) && (txt("depenses", x.libelle) || /^Commande BC-/.test(x.libelle || "") && d.commandes.some(c => c.id === x.commandeId && ids.fournisseurs.has(c.fournisseurId))));
  set("retours", r => ids.employes.has(r.employeId) && (!r.chantierId || ch.has(r.chantierId)));
  set("commandes", c => ids.fournisseurs.has(c.fournisseurId) && (!c.chantierId || ch.has(c.chantierId)));
  set("absences", a => ids.employes.has(a.employeId));
  for (const k of ["traitements", "garanties", "dechets"]) ids[k] = new Set();
  for (const k of Object.keys(ids)) for (const x of d[k] || []) if (x.demo && k !== "chantiers") ids[k].add(x.id);
  for (const x of d.chantiers) if (x.demo) ids.chantiers.add(x.id);
  // Un chantier ou un client d'exemple que vous avez réutilisé est conservé.
  const kept = k => d[k].filter(x => !ids[k].has(x.id));
  const keepCh = new Set([...kept("devis"), ...kept("factures"), ...kept("contrats"), ...kept("interventions"), ...kept("depenses"), ...kept("commandes")].map(x => x.chantierId));
  for (const id of keepCh) ch.delete(id);
  for (const k of ["traitements", "garanties", "dechets"]) for (const x of d[k] || []) if (ch.has(x.chantierId)) ids[k].add(x.id);
  const keepCl = new Set([...kept("chantiers"), ...kept("devis"), ...kept("factures"), ...kept("contrats")].map(x => x.clientId));
  ids.clients = new Set([...cl0].filter(id => !keepCl.has(id)));
  const n = Object.values(ids).reduce((s, x) => s + x.size, 0);
  return { ids, n, societe: d.settings.societe === "Les Jardins du Val" };
}
function hasDemo() { const p = demoPlan(db); return p.n > 0 || p.societe; }
function removeDemo() {
  const { ids, societe } = demoPlan(db);
  for (const k in ids) db[k] = db[k].filter(x => !ids[k].has(x.id));
  const eq = ids.equipes, em = ids.employes, cmd = ids.commandes;
  // Ce qui reste ne doit plus pointer vers des exemples
  for (const x of [...db.employes, ...db.materiel, ...db.interventions, ...db.contrats]) if (eq.has(x.equipeId)) x.equipeId = "";
  for (const i of db.interventions) { i.pointages = (i.pointages || []).filter(p => !em.has(p.employeId)); if (em.has(i.termineePar)) i.termineePar = ""; for (const p of i.photos || []) if (em.has(p.employeId)) p.employeId = ""; }
  for (const r of db.retours) if (em.has(r.employeId)) r.employeId = "";
  for (const x of db.depenses) if (cmd.has(x.commandeId)) x.commandeId = "";
  if (em.has(localStorage.getItem("seve-moi"))) localStorage.removeItem("seve-moi");
  if (societe) {
    const e = emptyDB().settings;
    for (const k of ["societe", "forme", "adresse", "cp", "ville", "tel", "email", "siret", "tvaIntra", "iban", "bic", "assurance", "sapNumero"]) db.settings[k] = e[k];
  }
  // Numérotation : repart du dernier numéro réellement utilisé
  const recount = (kind, list, prefix) => {
    const c = {}, re = new RegExp("^" + prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "-(\\d{4})-(\\d+)$");
    for (const x of list) { const m = re.exec(x.numero || ""); if (m) c[m[1]] = Math.max(c[m[1]] || 0, +m[2]); }
    db.counters[kind] = c;
  };
  recount("devis", db.devis, db.settings.prefixDevis);
  recount("facture", db.factures, db.settings.prefixFacture);
  recount("commande", db.commandes, "BC");
  save();
}
async function askRemoveDemo() {
  const p = demoPlan(db);
  if (!p.n && !p.societe) { toast("Il n'y a plus de données d'exemple."); return false; }
  const ok = await confirmBox("Effacer les exemples", "Les clients, chantiers, devis, factures, équipes, matériel et fournisseurs d'exemple seront supprimés. Tout ce que vous avez créé ou importé vous-même est conservé, ainsi que le catalogue de prix.", "Effacer les exemples", true);
  if (!ok) return false;
  removeDemo(); toast("Données d'exemple effacées"); go(p.societe ? "reglages" : "dashboard"); render();
  return true;
}

// Historique : chantiers terminés avec pointages, pour l'analyse des vrais temps.
// Certains postes dépassent volontairement le temps prévu (taille de haie, plantation de haie).
function seedHistory(d, t, line, titre, cls, eqs) {
  const FACT = { "Taille de haie": 1.22, "Taille d'arbustes": 1.05, "Plantation de haie": 1.3, "Plantation d'arbuste": 1.1, "Paillage": 1.12, "Terrasse": 1.15, "Engazonnement": 0.9, "Préparation": 0.96, "Tonte": 0.92 };
  const factor = lib => { for (const k in FACT) if (lib.startsWith(k)) return FACT[k]; return 1; };
  const L = [
    [11, 0, "Massif de vivaces", [["Vivaces en godet", 60], ["Paillage écorces", 15]], 0],
    [10, 1, "Taille des haies de printemps", [["Taille de haie (2 faces + dessus), hauteur <", 60], ["Évacuation des déchets", 5]], 1],
    [9, 4, "Création du massif d'entrée", [["Préparation du sol", 40], ["Pose de toile", 40], ["Paillage écorces", 40], ["Plantation d'arbuste", 25]], 0],
    [8, 2, "Taille des haies de la résidence", [["Taille de haie (2 faces + dessus), hauteur 2", 120], ["Évacuation des déchets", 10]], 1],
    [7, 0, "Engazonnement de la façade", [["Préparation du sol", 200], ["Engazonnement par semis", 200]], 0],
    [6, 3, "Taille des haies du cimetière", [["Taille de haie (2 faces + dessus), hauteur <", 150], ["Évacuation des déchets", 12]], 1],
    [5, 4, "Haie de clôture", [["Plantation de haie", 20], ["Pose de toile", 20]], 0],
    [4, 1, "Taille de haie et d'arbustes", [["Taille de haie (2 faces + dessus), hauteur <", 45], ["Taille d'arbustes", 12]], 1],
    [3, 2, "Regarnissage des pelouses", [["Scarification", 500], ["Tonte de pelouse avec ramassage", 1500]], 1],
    [2, 3, "Plantation d'une haie champêtre", [["Plantation de haie", 80], ["Pose de toile", 80]], 0],
    [1, 0, "Taille des haies d'automne", [["Taille de haie (2 faces + dessus), hauteur <", 50], ["Évacuation des déchets", 4]], 1]
  ];
  const now = parseISO(t), out = { devis: [], factures: [], interventions: [] };
  L.forEach(([m, ci, nom, lines, ei], n) => {
    const c = cls[ci], eq = eqs[ei];
    let day = iso(new Date(now.getFullYear(), now.getMonth() - m, 6 + (n % 3) * 5)); if (isWeekend(day)) day = nextWorkday(day);
    const s = { id: uid(), clientId: c.id, nom, adresse: c.adresse, cp: c.cp, ville: c.ville, surface: 0, statut: "termine", createdAt: addDays(day, -20), photos: [], notes: "", demo: true };
    d.chantiers.push(s);
    const lg = lines.map(([p, q]) => line(p, q));
    const dvDate = addDays(day, -12);
    const D = { id: uid(), numero: nextNumber("devis", dvDate), clientId: c.id, chantierId: s.id, date: dvDate, validite: addDays(dvDate, 30), objet: nom, statut: "accepte", remise: 0, acompte: 0, notes: "", factureIds: [], lignes: lg, demo: true };
    out.devis.push(D);
    const team = d.employes.filter(e => e.equipeId === eq.id).slice(0, 2);
    let cur = day;
    lg.forEach((l, k) => {
      const prevu = l.qte * l.temps;
      const reel = prevu * factor(l.libelle) * (1 + ((n * 7 + k * 3) % 9 - 4) / 100);
      let reste = reel / team.length;
      const it = { id: uid(), date: cur, equipeId: eq.id, chantierId: s.id, libelle: l.libelle.split(" (")[0], duree: Math.round(prevu * 10) / 10, statut: "fait", notes: "", photos: [], pointages: [], lignes: [l.id], demo: true };
      // une journée de 8 h maximum par personne
      while (reste > 0.01) {
        const h = Math.min(8, reste);
        for (const e of team) { const a = parseISO(cur); a.setHours(8, 0, 0, 0); const b = new Date(a.getTime() + h * 3600e3); it.pointages.push({ id: uid(), employeId: e.id, debut: a.toISOString(), fin: b.toISOString(), jour: cur }); }
        reste -= h; if (reste > 0.01) cur = nextWorkday(cur);
      }
      it.termineLe = new Date(parseISO(cur).getTime() + 17 * 3600e3).toISOString();
      out.interventions.push(it);
      cur = nextWorkday(cur);
    });
    const f = { id: uid(), type: "facture", clientId: c.id, chantierId: s.id, devisId: D.id, date: cur, objet: nom, statut: "emise", paiements: [], remise: 0, notes: "", lignes: lg.map(l => Object.assign({}, l, { id: uid() })), demo: true };
    f.echeance = addDays(f.date, 30);
    if (m > 1) f.paiements.push({ id: uid(), date: addDays(f.date, 18), montant: totals(f).ttc, mode: "Virement" });
    D.factureIds.push(f.id); out.factures.push(f);
  });
  return out;
}

// Exemple : contrats avancés, avance immédiate, registres et garanties.
function seedPro(d, t) {
  const addM = (x, n) => { const y = parseISO(x); y.setMonth(y.getMonth() + n); return iso(y); };
  d.settings.avanceImmediate = true;
  const petit = d.clients.find(c => c.nom === "Petit"); if (petit) petit.avanceImmediate = true;
  for (const f of d.factures) if (f.clientId === petit?.id && f.statut === "emise") f.urssaf = { statut: f.paiements.length ? "payee" : "a_transmettre", date: f.date };
  const [c0, c1] = d.contrats;
  Object.assign(c0, { dateDebut: addDays(addM(t, -12), 40), dureeMois: 12, tacite: true, revision: 3, freqPousse: 7, freqHiver: 28 });
  Object.assign(c1, { dateDebut: (+t.slice(0, 4) - 1) + "-03-01", dureeMois: 12, tacite: true, revision: 2.5, freqPousse: 7 });
  const emp = n => d.employes.find(e => e.nom.startsWith(n));
  Object.assign(emp("Sarah"), { certiphyto: "CP-69-2024-1182", certiphytoFin: (+t.slice(0, 4) + 3) + "-06-30" });
  Object.assign(emp("Julien"), { certiphyto: "CP-69-2023-0457", certiphytoFin: (+t.slice(0, 4) + 2) + "-02-28" });
  const ch = n => d.chantiers.find(s => s.nom.startsWith(n));
  const sarah = emp("Sarah");
  const T = (days, chn, produit, dose, unite, surface, cible, meteo) => ({ id: uid(), date: addDays(t, -days), chantierId: ch(chn).id, interventionId: "", produit, amm: "Exemple", dose, unite, surface, cible, employeId: sarah.id, certiphyto: sarah.certiphyto, meteo, demo: true });
  d.traitements = [
    T(200, "Espaces verts", "Bacillus thuringiensis (biocontrôle)", 1, "kg/ha", 600, "Pyrale du buis", "Vent faible, temps sec"),
    T(150, "Espaces verts", "Soufre mouillable (biocontrôle)", 7.5, "kg/ha", 400, "Oïdium des rosiers", "Temps couvert, sans vent"),
    T(90, "Entretien annuel", "Acide pélargonique (biocontrôle)", 16, "L/ha", 120, "Adventices des allées", "Temps sec")
  ];
  d.dechets = d.interventions.filter(i => i.demo && /^Évacuation/.test(i.libelle)).map(i => {
    const l = d.devis.flatMap(x => x.lignes).find(x => i.lignes?.includes(x.id));
    return { id: uid(), date: i.date, chantierId: i.chantierId, interventionId: i.id, volume: +(l?.qte || 3), nature: "Taille de haie", destination: "Plateforme de compostage", cout: Math.round((l?.qte || 3) * 14), demo: true };
  });
  for (const x of d.dechets) d.depenses.push({ id: uid(), date: x.date, chantierId: x.chantierId, libelle: `Dépôt de déchets verts ${x.volume} m³ (${x.destination})`, montant: x.cout, dechetId: x.id, demo: true });
  // Garanties de reprise des plantations terminées
  const prev = db; db = d;
  for (const i of d.interventions.filter(i => i.demo && i.statut === "fait")) creerGaranties(i);
  db = prev;
  d.garanties.forEach(g => g.demo = true);
  const g = d.garanties.find(x => /Plantation de haie/.test(x.libelle) && x.fin > addM(t, 6));
  if (g) g.remplacements.push({ qte: 3, date: addDays(t, -20), note: "Trois plants secs (défaut d'arrosage)" });
}

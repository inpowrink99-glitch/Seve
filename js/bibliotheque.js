// Sève — Bibliothèque de prix du paysage : de la plantation à la petite maçonnerie en passant par l'éclairage.
// Prix HT indicatifs (région de Montpellier, 2026), fourniture et pose sauf mention. Chaque entreprise les ajuste
// dans « Ouvrages et prix ». La dernière colonne liste les mots qui permettent à l'assistant de reconnaître l'ouvrage.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

// [catégorie, libellé, unité, prix HT, temps (h / unité), éligible SAP, mots reconnus (texte sans accents)]
const BIBLIO_BRUTE = [
  // ---------- Terrassement et préparation ----------
  ["Terrassement", "Décaissement et évacuation des terres", "m³", 48, 0.6, false, /decaiss|deblai|terrassement|evacuation des terres|enlever (la )?terre|creuser/],
  ["Terrassement", "Décapage de terre végétale (10 à 20 cm)", "m²", 6, 0.05, false, /decapage|decaper/],
  ["Terrassement", "Nivellement et réglage du terrain", "m²", 4.5, 0.05, false, /nivel|niveler|reglage (du )?(terrain|sol)|mise a niveau|aplanir|remise a niveau/],
  ["Terrassement", "Remblai en tout-venant compacté", "m³", 55, 0.5, false, /remblai|remblayer|tout.?venant/],
  ["Terrassement", "Couche de concassé 0/31,5 compacté (fourniture et mise en œuvre, 10 cm)", "m²", 19, 0.15, false, /concass|\bgrave\b|0\/31|0\/20|sous.?couche|herisson|fond de forme/],
  ["Terrassement", "Tranchée (ouverture et rebouchage)", "ml", 14, 0.15, false, /tranchee/],
  ["Terrassement", "Dessouchage à la mini-pelle", "u", 180, 2, false, /dessouch\w*|(arrach\w*|enlever|retirer) (?:\w+ ){0,3}?souches?/],
  ["Terrassement", "Location mini-pelle avec chauffeur", "jour", 520, 8, false, /mini.?pelle|pelleteuse|pelle mecanique/],
  ["Création", "Préparation du sol (décompactage, affinage)", "m²", 3.2, 0.04, false, /prepar\w* (du )?(sol|terrain)|decompact|affinage|labour|motoculteur|rotavator|fraisage/],
  ["Création", "Apport de terre végétale (fourniture et mise en œuvre)", "m³", 58, 0.6, false, /terre vegetale|apport de terre|terreau/],
  ["Création", "Amendement organique (compost, fumier) incorporé", "m²", 2.8, 0.02, false, /amendement|amender|compost|fumier/],

  // ---------- Démolition ----------
  ["Démolition", "Démolition de dalle ou terrasse béton avec évacuation", "m²", 45, 0.6, false, /(demol\w*|casser) (?:\w+ ){0,3}?(dalle|terrasse|beton|chape)/],
  ["Démolition", "Démolition de muret avec évacuation", "ml", 65, 0.8, false, /(demol\w*|casser|abattre) (?:\w+ ){0,3}?(mur|muret)s?\b/],
  ["Démolition", "Arrachage de haie avec évacuation", "ml", 22, 0.35, false, /(arrach\w*|enlever|supprimer|retirer) (?:\w+ ){0,3}?haies?/],
  ["Démolition", "Arrachage d'arbustes ou de massif existant", "m²", 9, 0.12, false, /(arrach\w*|enlever|retirer) (?:\w+ ){0,3}?(arbustes?|massifs?|plantes?|vegetation)|nettoyage de massif/],
  ["Démolition", "Dépose de clôture existante", "ml", 9, 0.12, false, /(depos\w*|enlever|retirer) (?:\w+ ){0,3}?(cloture|grillage)/],
  ["Démolition", "Évacuation des gravats", "m³", 65, 0.4, false, /gravats?/],
  ["Divers", "Location de benne (8 m³)", "u", 380, 0.3, false, /benne/],

  // ---------- Entretien ----------
  ["Entretien", "Tonte de pelouse avec ramassage", "m²", 0.18, 0.004, true, /tonte (de |du |des )?(la )?(pelouse|gazon)|tondre (la |le )?(pelouse|gazon)|tonte|tondre/],
  ["Entretien", "Tonte de pelouse mulching", "m²", 0.14, 0.003, true, /mulching/],
  ["Entretien", "Scarification et regarnissage de pelouse", "m²", 0.95, 0.012, true, /scarif|aerat|defeutr|regarni/],
  ["Entretien", "Fertilisation de pelouse", "m²", 0.35, 0.003, true, /fertilis|engrais/],
  ["Entretien", "Désherbage manuel des massifs", "m²", 2.4, 0.05, true, /desherb\w*|mauvaises? herbes/],
  ["Entretien", "Désherbage thermique ou mécanique des allées", "m²", 0.9, 0.015, true, /desherb\w* (thermique|mecanique|des allees|de l allee|des graviers)|desherbeur/],
  ["Entretien", "Entretien de massifs (désherbage, taille, nettoyage)", "m²", 3.2, 0.06, true, /entretien (des |de |du )?massifs?/],
  ["Entretien", "Ramassage des feuilles", "forfait", 85, 1.5, true, /feuilles?/],
  ["Entretien", "Débroussaillage", "m²", 0.6, 0.01, true, /debroussaill|friche|ronces?/],
  ["Entretien", "Passage d'entretien (main-d'œuvre jardinier)", "h", 42, 1, true, /entretien (du |de |d un )?jardin|jardinier|passage d entretien|jardinage/],
  ["Entretien", "Contrat d'entretien annuel (une visite par mois)", "forfait", 1400, 24, true, /contrat d entretien|entretien (annuel|a l annee)/],
  ["Entretien", "Nettoyage haute pression de terrasse ou d'allée", "m²", 4.5, 0.05, false, /haute pression|karcher|nettoyage (de |d une |la |l |des )?(terrasse|allee|dallage)|demoussage/],
  ["Entretien", "Traitement bois (saturateur) de terrasse", "m²", 12, 0.12, false, /saturateur|lasure|huile de terrasse|traitement (du |de la )?(bois|terrasse)/],
  ["Entretien", "Pose de pièges à chenilles processionnaires", "u", 75, 0.7, false, /processionnaires?|chenilles?/],

  // ---------- Taille et élagage ----------
  ["Taille", "Taille de haie (2 faces + dessus), hauteur < 2 m", "ml", 4.5, 0.08, true, /taill\w* (?:\w+ ){0,3}?haies?|haies? a tailler/],
  ["Taille", "Taille de haie (2 faces + dessus), hauteur 2 à 3 m", "ml", 7.5, 0.13, true, /taille de haie haute/],
  ["Taille", "Taille de haie, hauteur > 3 m (nacelle)", "ml", 12, 0.2, false, /taille de haie tres haute/],
  ["Taille", "Taille d'arbustes en forme", "u", 18, 0.35, true, /taill\w* (?:\w+ ){0,3}?arbustes?|topiaires?|rabattre (?:\w+ ){0,2}?arbustes/],
  ["Taille", "Taille de fruitiers", "u", 45, 0.8, true, /taill\w* (?:\w+ ){0,3}?fruitiers?|fruitiers? a tailler/],
  ["Taille", "Taille de rosiers", "u", 9, 0.15, true, /taill\w* (?:\w+ ){0,3}?rosiers?/],
  ["Taille", "Taille de graminées et vivaces (recépage)", "m²", 1.8, 0.03, true, /recep\w*|(rabattre|taill\w*) (?:\w+ ){0,3}?(vivaces|graminees)/],
  ["Taille", "Taille de palmier (nettoyage des palmes)", "u", 120, 1.2, false, /(taill\w*|nettoy\w*) (?:\w+ ){0,3}?palmiers?|palmes/],
  ["Taille", "Taille d'olivier", "u", 95, 1, false, /taill\w* (?:\w+ ){0,3}?oliviers?/],
  ["Taille", "Élagage d'arbre (sur corde ou nacelle)", "u", 380, 5, false, /elag\w*|taill\w* (?:\w+ ){0,3}?arbres?|eclaircir/],
  ["Taille", "Abattage d'arbre avec démontage", "u", 650, 8, false, /abatt\w*|couper (?:\w+ ){0,3}?arbres?/],
  ["Taille", "Rognage de souche", "u", 120, 1.5, false, /rognage|rogner|souches?/],

  // ---------- Évacuation ----------
  ["Évacuation", "Évacuation des déchets verts en déchetterie", "m³", 32, 0.3, true, /dechets?|evacu\w*|decheterie|dechetterie/],
  ["Évacuation", "Broyage des branchages sur place", "h", 75, 1, false, /broy/],

  // ---------- Gazon ----------
  ["Création", "Engazonnement par semis (semences comprises)", "m²", 4.8, 0.05, false, /semis|semer|engazon|gazon|pelouse/],
  ["Création", "Pose de gazon en rouleaux (fourniture comprise)", "m²", 14, 0.1, false, /gazon (en )?rouleaux?|rouleaux? de gazon|gazon de placage|placage|rouleaux?/],
  ["Création", "Gazon synthétique (fourniture et pose, sous-couche comprise)", "m²", 48, 0.35, false, /(gazon|pelouse) (synthetique|artificiel)|synthetique/],
  ["Création", "Prairie fleurie (semis)", "m²", 3.5, 0.03, false, /prairie|jachere/],

  // ---------- Sols, allées et minéral ----------
  ["Création", "Pose de toile de paillage", "m²", 3.5, 0.04, false, /toile|geotextile|bache|feutre/],
  ["Création", "Paillage écorces de pin (fourniture et pose, 7 cm)", "m²", 6.8, 0.04, false, /paillage|ecorces?|broyat|copeaux|bois rameal/],
  ["Création", "Paillage minéral (pouzzolane, ardoise ou schiste, 5 cm)", "m²", 18, 0.08, false, /pouzzolane|ardoise|schiste|paillage mineral/],
  ["Création", "Création de bande stérile (décaissement 10 cm, géotextile, gravier ou galets)", "m²", 38, 0.35, false, /sterile|bande (de |en )?(gravier|galets)|pied de (mur|facade)/],
  ["Maçonnerie", "Allée gravillonnée (géotextile + 5 cm)", "m²", 28, 0.25, false, /gravillon\w*|graviers?|allees?/],
  ["Création", "Galets décoratifs (fourniture et pose, 5 cm)", "m²", 32, 0.12, false, /galets?/],
  ["Maçonnerie", "Gravier stabilisé (plaques nid d'abeille + gravier)", "m²", 45, 0.35, false, /stabilis\w*|nid d abeilles?|parking (en )?gravier/],
  ["Maçonnerie", "Sable stabilisé renforcé (calcaire compacté)", "m²", 35, 0.3, false, /stabilise renforce|sable stabilise|calcaire compact/],
  ["Maçonnerie", "Béton désactivé (préparation comprise)", "m²", 95, 0.9, false, /(beton )?desactive/],
  ["Maçonnerie", "Béton balayé (préparation comprise)", "m²", 75, 0.8, false, /beton balaye|balaye/],
  ["Maçonnerie", "Enrobé à chaud (fondation comprise)", "m²", 55, 0.4, false, /enrobe|bitume|goudron/],
  ["Maçonnerie", "Pas japonais (dalles posées sur sable)", "u", 28, 0.3, false, /pas japonais|pas chinois|dalles? de pas/],
  ["Création", "Bordure acier pour massif", "ml", 24, 0.2, false, /bordures? (?:\w+ ){0,3}?(acier|metal\w*|corten|alu\w*|inox)|voliges? (en )?acier/],
  ["Maçonnerie", "Bordure béton posée sur béton", "ml", 32, 0.3, false, /bordures? (?:\w+ ){0,3}?(beton|ciment|p1|t2)|bordurettes?/],
  ["Création", "Bordure bois (volige ou rondins)", "ml", 18, 0.15, false, /bordures? (?:\w+ ){0,3}?(bois|planches?|rondins?|voliges?|chene|pin|douglas|acacia|chataignier|traverses?|madriers?)|voliges?|rondins?/],
  ["Maçonnerie", "Bordure en pierre naturelle ou pavés", "ml", 45, 0.35, false, /bordures? (?:\w+ ){0,3}?(pierres?|paves?|granit|calcaire|basalte|gres)/],
  ["Création", "Enrochement / rochers décoratifs (fourniture et pose)", "t", 145, 1, false, /rochers?|enroch\w*|blocs? de pierre/],
  ["Maçonnerie", "Mur en gabions (fourniture et pose)", "m³", 260, 2.5, false, /gabions?/],

  // ---------- Terrasses et maçonnerie paysagère ----------
  ["Maçonnerie", "Terrasse en dalles sur lit de sable stabilisé", "m²", 95, 1, false, /dallage|dalles?|terrasses?|carrelage exterieur/],
  ["Maçonnerie", "Terrasse bois pin classe 4 sur lambourdes", "m²", 140, 1.4, false, /terrasse (en )?bois|bois.{0,20}terrasse|platelage|lames? de terrasse|pin classe 4/],
  ["Maçonnerie", "Terrasse bois exotique (ipé, cumaru) sur lambourdes", "m²", 210, 1.5, false, /bois exotique|\bipe\b|cumaru/],
  ["Maçonnerie", "Terrasse composite sur lambourdes", "m²", 165, 1.4, false, /composite/],
  ["Maçonnerie", "Terrasse sur plots (dalles grès cérame 2 cm)", "m²", 120, 0.9, false, /plots?|gres cerame|ceramique|dalles? 2 ?cm/],
  ["Maçonnerie", "Terrasse en pierre naturelle collée sur dalle", "m²", 145, 1.4, false, /pierre naturelle|opus|travertin|pierre de bourgogne/],
  ["Maçonnerie", "Allée en pavés béton", "m²", 85, 0.9, false, /allee en paves|paves?|pavage/],
  ["Maçonnerie", "Pavés drainants / dalles gazon", "m²", 95, 1, false, /drainants?|evergreen|dalles? gazon|joints? engazonnes?/],
  ["Maçonnerie", "Dalle béton armé 12 cm", "m²", 85, 0.8, false, /dalle (en )?beton|beton arme|couler une dalle|beton/],
  ["Maçonnerie", "Chape de ciment (5 cm)", "m²", 32, 0.35, false, /chape/],
  ["Maçonnerie", "Fondation / semelle béton armé", "ml", 85, 0.8, false, /fondations?|semelles?/],
  ["Maçonnerie", "Muret en parpaings enduit (h 60 cm)", "ml", 145, 1.8, false, /parpaings?|murets?|mur bas|mur de cloture|petit mur/],
  ["Maçonnerie", "Mur de soutènement en béton (h 1 m)", "ml", 340, 3, false, /souten\w*|mur de retenue/],
  ["Maçonnerie", "Muret en pierre sèche", "ml", 220, 3, false, /pierres? seches?|muret (en )?pierres?/],
  ["Maçonnerie", "Enduit sur muret (2 faces)", "m²", 38, 0.6, false, /enduit|crepi/],
  ["Maçonnerie", "Chaperon / couvertine de muret", "ml", 35, 0.3, false, /chaperons?|couvertines?/],
  ["Maçonnerie", "Pilier maçonné pour portail", "u", 380, 4, false, /piliers?/],
  ["Maçonnerie", "Marche d'escalier extérieur (béton ou pierre)", "u", 160, 1.5, false, /marches?|escaliers?|emmarchement/],
  ["Maçonnerie", "Escalier en traverses bois (par marche)", "u", 95, 1, false, /traverses?/],
  ["Maçonnerie", "Jardinière maçonnée", "ml", 180, 2, false, /jardinieres? (maconnee|en parpaings?|en beton|en pierre)|bacs? maconnes?/],
  ["Maçonnerie", "Regard de visite béton 40 x 40", "u", 120, 1, false, /regards?/],
  ["Maçonnerie", "Caniveau à grille", "ml", 75, 0.6, false, /caniveaux?|grille d evacuation|rigole/],
  ["Maçonnerie", "Seuil ou appui en pierre", "ml", 65, 0.6, false, /seuils?/],
  ["Maçonnerie", "Rejointoiement de dallage", "m²", 25, 0.4, false, /rejoint\w*|refaire les joints/],
  ["Maçonnerie", "Margelle de piscine (fourniture et pose)", "ml", 95, 0.8, false, /margelles?/],
  ["Maçonnerie", "Plage de piscine en dallage", "m²", 110, 1, false, /plage (de |d une |de la )?piscine|tour de (la )?piscine/],
  ["Maçonnerie", "Socle béton pour abri de jardin", "m²", 70, 0.7, false, /socle|abri de jardin|cabanon/],

  // ---------- Eau : drainage, récupération ----------
  ["Drainage", "Drain agricole Ø100 sous gravier (tranchée comprise)", "ml", 32, 0.35, false, /drain\w*/],
  ["Drainage", "Puisard / puits perdu", "u", 650, 5, false, /puisard|puits perdu|puits d infiltration/],
  ["Drainage", "Raccordement de descente de gouttière", "u", 85, 0.8, false, /gouttieres?|descente/],
  ["Drainage", "Récupérateur d'eau de pluie aérien (300 L) raccordé", "u", 220, 1.5, false, /recuperateur|eau de pluie/],
  ["Drainage", "Cuve de récupération enterrée (3 000 L)", "u", 2600, 12, false, /cuve/],

  // ---------- Arrosage ----------
  ["Arrosage", "Arrosage automatique enterré (par zone)", "u", 450, 4, false, /arrosage( automatique| integre| enterre)?|aspersion|zones? d arrosage/],
  ["Arrosage", "Arrosage goutte-à-goutte (fourniture et pose)", "ml", 7.5, 0.06, false, /goutte a goutte|goutte|micro.?irrigation|arrosage (des |de la |du )?(haies?|massifs?)/],
  ["Arrosage", "Programmateur arrosage", "u", 180, 0.5, false, /programmateurs?/],
  ["Arrosage", "Électrovanne avec regard", "u", 120, 0.6, false, /electrovannes?/],
  ["Arrosage", "Tuyère ou turbine d'arrosage", "u", 38, 0.3, false, /tuyeres?|turbines?|arroseurs?/],
  ["Arrosage", "Sonde de pluie / capteur d'humidité", "u", 95, 0.5, false, /sondes?|capteurs? (de pluie|d humidite)/],
  ["Arrosage", "Robinet / borne de puisage de jardin", "u", 160, 1.2, false, /robinets?|borne fontaine|puisage|point d eau/],
  ["Arrosage", "Pompe de puits ou de forage raccordée à l'arrosage", "u", 950, 4, false, /pompe|forage/],
  ["Arrosage", "Recherche de fuite et réparation d'arrosage", "h", 55, 1, false, /fuites?|repar\w* (de l |d |l )?arrosage|depannage (d |de l )?arrosage/],
  ["Arrosage", "Mise en route / hivernage arrosage", "forfait", 95, 1.2, true, /hivernage|mise en route|purge/],

  // ---------- Plantation ----------
  ["Plantation", "Plantation de haie (plants en godet, 3/ml)", "ml", 28, 0.25, false, /haies?|(plant\w*|creation|creer|faire) (d |de |une |la |des )?haies?|haies? (vive|champetre|mixte|bocagere)/],
  ["Plantation", "Haie en conteneurs C3 (2 plants/ml)", "ml", 48, 0.35, false, /haies? (en )?(c3|conteneurs?|pots?|persistante)|lauriers?|photinias?|eleagnus|pittosporums?|thuyas?/],
  ["Plantation", "Haie brise-vue persistante (1,25 m à la plantation)", "ml", 85, 0.45, false, /haies? (haute|occultante|brise.?vue|deja grande)/],
  ["Plantation", "Plantation d'arbuste en conteneur (fourniture comprise)", "u", 32, 0.3, false, /arbustes?|buissons?|plantes?|lavandes?|romarins?|cistes?|abelias?|plants?/],
  ["Plantation", "Arbuste gros sujet en C10 à C15", "u", 85, 0.5, false, /gros (arbustes?|sujets?)|c10|c12|c15/],
  ["Plantation", "Vivaces en godet (fourniture et plantation)", "u", 7.5, 0.08, false, /vivaces?|graminees?|fleurs?|godets?/],
  ["Plantation", "Couvre-sol (6 plants/m², fourniture et plantation)", "m²", 38, 0.4, false, /couvre.?sol|tapissantes?/],
  ["Plantation", "Massif planté complet (préparation, plantes, paillage)", "m²", 75, 0.6, false, /massifs?( (de |d )?(vivaces|fleurs|plantes|graminees|arbustes))?|parterre|plate.?bande/],
  ["Plantation", "Rosier (fourniture et plantation)", "u", 28, 0.3, false, /rosiers?|roses?/],
  ["Plantation", "Plante grimpante avec support", "u", 45, 0.5, false, /grimpantes?|glycines?|jasmins?|bougainvillier|clematites?|treillage/],
  ["Plantation", "Bulbes (par 10, fourniture et plantation)", "u", 12, 0.15, false, /bulbes?|tulipes?|narcisses?/],
  ["Plantation", "Bambous en conteneur avec barrière anti-rhizome", "ml", 120, 0.8, false, /bambous?|anti.?rhizome/],
  ["Plantation", "Plantation d'arbre tige 10/12 avec tuteurage", "u", 210, 1.5, false, /arbres?|tilleul|erable|chene|micocoulier|frene|albizia|melia|magnolia/],
  ["Plantation", "Arbre tige 16/18 (fourniture, plantation, tuteurage)", "u", 420, 2.5, false, /16\/18|18\/20|(gros|grand) arbres?|arbres? adultes?/],
  ["Plantation", "Arbre fruitier demi-tige (fourniture et plantation)", "u", 95, 0.8, false, /(plant\w*|mettre|planter) (d |de |un |des |les )?fruitiers?|arbres? fruitiers?|pommiers?|poiriers?|cerisiers?|abricotiers?|figuiers?|pruniers?|pechers?|citronniers?|agrumes?|fruitiers?/],
  ["Plantation", "Olivier (sujet moyen, fourniture et plantation)", "u", 450, 2, false, /oliviers?/],
  ["Plantation", "Olivier centenaire (grue comprise)", "u", 2800, 8, false, /oliviers? (centenaires?|anciens?|gros)/],
  ["Plantation", "Palmier (stipe 1,5 m, fourniture et plantation)", "u", 650, 3, false, /palmiers?|trachycarpus|chamaerops|washingtonia/],
  ["Plantation", "Cyprès / conifère en conteneur 2 m", "u", 120, 0.8, false, /cypres|coniferes?/],
  ["Plantation", "Potager en carré surélevé bois (1,2 x 1,2 m)", "u", 220, 2, false, /potager|carres? potagers?|bacs? potagers?/],
  ["Plantation", "Bac / jardinière bois planté", "u", 260, 1.5, false, /bacs?|jardinieres?|grands? pots?/],
  ["Plantation", "Tuteurage et protection d'arbre", "u", 35, 0.3, false, /tuteur\w*|protection (d |des )?arbres?/],
  ["Plantation", "Fosse de plantation avec terre amendée (1 m³)", "u", 95, 1.2, false, /fosses?/],
  ["Plantation", "Arrosage de reprise (3 mois)", "forfait", 180, 3, false, /arrosage de reprise|garantie de reprise/],

  // ---------- Clôtures et portails ----------
  ["Clôture", "Clôture panneaux rigides H 1,53 m", "ml", 68, 0.5, false, /panneaux? rigides?|grillage rigide|clotures?/],
  ["Clôture", "Grillage simple torsion H 1,50 m (poteaux compris)", "ml", 32, 0.3, false, /simple torsion|grillage souple|grillages?/],
  ["Clôture", "Lames d'occultation pour panneaux rigides", "ml", 28, 0.2, false, /occult\w*|lamelles?/],
  ["Clôture", "Brise-vue canisse ou brande", "ml", 25, 0.15, false, /canisses?|brande|brise.?vue|bruyere|osier/],
  ["Clôture", "Clôture bois / claustra (H 1,80 m)", "ml", 160, 1, false, /claustras?|palissades?|clotures? (en )?bois|panneaux? (en )?bois/],
  ["Clôture", "Clôture composite (H 1,80 m)", "ml", 210, 1, false, /(cloture|palissade)s? (en )?composite/],
  ["Clôture", "Ganivelle châtaignier", "ml", 22, 0.15, false, /ganivelles?|chataignier/],
  ["Clôture", "Portillon assorti", "u", 420, 2, false, /portillons?/],
  ["Clôture", "Portail battant (fourniture et pose)", "u", 1800, 6, false, /portails?/],
  ["Clôture", "Portail coulissant motorisé", "u", 3900, 10, false, /portails? coulissants?|motoris\w*/],
  ["Clôture", "Poteau scellé béton (acier ou bois)", "u", 45, 0.4, false, /poteaux?/],

  // ---------- Bois et aménagements ----------
  ["Bois", "Pergola bois (3 x 3 m, fourniture et pose)", "u", 2400, 16, false, /pergolas?|tonnelles?/],
  ["Bois", "Voile d'ombrage tendue (fourniture et pose)", "u", 650, 4, false, /voiles? d ombrage|ombrage/],
  ["Bois", "Montage d'abri de jardin bois", "u", 750, 8, false, /(montage|monter) (?:\w+ ){0,3}?abri|abri (en )?bois/],
  ["Bois", "Banc ou mobilier de jardin (pose)", "u", 120, 1, false, /bancs?|mobilier/],
  ["Bois", "Bassin préformé ou fontaine (fourniture et pose)", "u", 950, 8, false, /bassins?|\bmare\b|fontaines?/],

  // ---------- Éclairage ----------
  ["Éclairage", "Éclairage de jardin : point lumineux complet (luminaire, câble, raccordement)", "u", 260, 1.5, false, /eclairage|eclairer|lumieres?|luminaires?|lampes?|points? lumineux|lumineux/],
  ["Éclairage", "Spot LED encastré de sol", "u", 145, 0.8, false, /spots?|encastres?|\bled\b/],
  ["Éclairage", "Projecteur LED sur piquet (mise en valeur d'arbre)", "u", 120, 0.6, false, /projecteurs?|piquets?|mise en valeur|eclairer (un |l |les |des )?(arbres?|oliviers?|palmiers?)/],
  ["Éclairage", "Borne d'éclairage LED d'allée", "u", 230, 1, false, /bornes?( d eclairage| lumineuses?)?|balises?/],
  ["Éclairage", "Applique murale extérieure", "u", 140, 0.8, false, /appliques?/],
  ["Éclairage", "Guirlande ou ruban LED", "ml", 25, 0.15, false, /guirlandes?|rubans?|guinguette/],
  ["Éclairage", "Câble électrique enterré sous gaine (tranchée comprise)", "ml", 28, 0.25, false, /cables?|gaines?|\btpc\b|alimentation electrique|electricite|electrique/],
  ["Éclairage", "Coffret et prise extérieure étanche", "u", 180, 1.2, false, /prises?( exterieures?)?|coffrets?/],
  ["Éclairage", "Transformateur, horloge ou détecteur", "u", 150, 0.8, false, /transfo\w*|horloges?|detecteurs?|crepusculaire|minuterie/],
  ["Éclairage", "Étude et plan d'éclairage", "forfait", 250, 3, false, /(plan|etude) (d |de l )?eclairage/],

  // ---------- Divers ----------
  ["Divers", "Déplacement et installation de chantier", "forfait", 60, 0.5, false, /deplacement|installation de chantier/],
  ["Divers", "Main-d'œuvre ouvrier paysagiste", "h", 45, 1, false, /main d (oe|œ)uvre|ouvriers?|heures? de travail/],
  ["Divers", "Étude et plan d'aménagement paysager", "forfait", 450, 6, false, /plan d amenagement|etude paysag\w*|conception|plan 3d|esquisse/],
  ["Divers", "Nettoyage de fin de chantier", "forfait", 90, 1.5, false, /nettoyage (de )?(fin de )?chantier/],
  ["Divers", "Protection des sols et accès chantier", "forfait", 120, 1.5, false, /protection des sols|acces (au )?chantier|plaques? de roulage/]
];
// Part de fournitures dans le prix, par catégorie (pour estimer le prix d'achat).
const PART_BIBLIO = { Entretien: 0.03, Taille: 0.02, "Évacuation": 0.35, "Création": 0.4, Plantation: 0.5, "Maçonnerie": 0.45, Arrosage: 0.45, "Clôture": 0.5, Divers: 0.3, Terrassement: 0.2, "Démolition": 0.1, Drainage: 0.45, Bois: 0.5, "Éclairage": 0.5 };
// Temps revus (heures d'un ouvrier) : l'écart est ajouté au prix au taux de base.
const TEMPS_REVUS = {
  "Plantation d'arbre tige 10/12 avec tuteurage": 3, "Arbre tige 16/18 (fourniture, plantation, tuteurage)": 4.5, "Arbre fruitier demi-tige (fourniture et plantation)": 1.5,
  "Olivier (sujet moyen, fourniture et plantation)": 5, "Olivier centenaire (grue comprise)": 16, "Palmier (stipe 1,5 m, fourniture et plantation)": 4, "Cyprès / conifère en conteneur 2 m": 1.5,
  "Plantation d'arbuste en conteneur (fourniture comprise)": 0.4, "Arbuste gros sujet en C10 à C15": 0.75, "Plante grimpante avec support": 0.8, "Vivaces en godet (fourniture et plantation)": 0.1,
  "Bambous en conteneur avec barrière anti-rhizome": 1.2, "Haie en conteneurs C3 (2 plants/ml)": 0.6, "Haie brise-vue persistante (1,25 m à la plantation)": 0.8, "Plantation de haie (plants en godet, 3/ml)": 0.3,
  "Tuteurage et protection d'arbre": 0.5, "Fosse de plantation avec terre amendée (1 m³)": 2, "Taille d'olivier": 2, "Taille de fruitiers": 1, "Taille de palmier (nettoyage des palmes)": 1.5
};
for (const r of BIBLIO_BRUTE) { const n = TEMPS_REVUS[r[1]]; if (n != null && n > r[4]) { r[3] = Math.round((r[3] + (n - r[4]) * 45) * 2) / 2; r[4] = n; } }
const BIBLIO = BIBLIO_BRUTE.map(([categorie, libelle, unite, pu, temps, sap, re]) => ({ categorie, libelle, unite, pu, tva: 20, temps, sap, re, pa: round2(pu * (PART_BIBLIO[categorie] ?? 0.3)) }));
const ouvrageBiblio = b => ({ id: "", categorie: b.categorie, libelle: b.libelle, unite: b.unite, pu: puBiblio(b), pa: b.pa, tva: b.tva, temps: b.temps, sap: b.sap });

// Ajoute à « Ouvrages et prix » les ouvrages de la bibliothèque qui n'y sont pas encore. Rend le nombre ajouté.
function completerCatalogue() {
  const deja = new Set(db.catalogue.map(c => norm2(c.libelle)));
  let n = 0;
  for (const b of BIBLIO) if (!deja.has(norm2(b.libelle))) { db.catalogue.push(Object.assign(ouvrageBiblio(b), { id: uid() })); n++; }
  return n;
}

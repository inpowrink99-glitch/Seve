// Sève — Catalogue de végétaux : arbres, fruitiers, conifères, exotiques et arbustes méditerranéens.
// Prix d'achat pépinière HT indicatifs (marché professionnel du Sud de la France, 2026), par taille.
// Prix de vente « fourni et planté » = (achat + fournitures de plantation) × (1 + marge) + temps de plantation × taux horaire.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
"use strict";

const FAM_V = {
  arbre: { lib: "Arbres", c: "#4d8c57" }, fruit: { lib: "Fruitiers et agrumes", c: "#d9822b" },
  conif: { lib: "Conifères", c: "#2f6b5e" }, exo: { lib: "Exotiques et méditerranéens", c: "#b5651d" },
  arbu: { lib: "Arbustes", c: "#7a8f3a" }
};
// [famille, nom, nom latin, infos, mots reconnus (séparés par |, vide = le nom), tailles [[taille, prix d'achat HT]]]
const VEG_BRUT = [
  // ---------- Arbres ----------
  ["arbre", "Mûrier platane", "Morus kagayamae", "Ombrage rapide, taille en tête de chat · plein soleil · rustique", "murier platane|muriers? platanes?|morus", [["Tige 10/12", 110], ["Tige 14/16", 200], ["Tige 18/20", 340]]],
  ["arbre", "Micocoulier", "Celtis australis", "Arbre d'alignement du Midi, très résistant à la sécheresse · 15 à 20 m", "micocouliers?|celtis", [["Tige 10/12", 95], ["Tige 14/16", 170], ["Tige 18/20", 300]]],
  ["arbre", "Chêne vert", "Quercus ilex", "Persistant, idéal en climat méditerranéen · croissance lente", "chenes? verts?|quercus ilex|yeuses?", [["C15 1,25/1,50 m", 55], ["Tige 10/12", 160], ["Tige 14/16", 290]]],
  ["arbre", "Chêne pubescent", "Quercus pubescens", "Caduc marcescent, indigène des garrigues", "chenes? pubescents?|chenes? blancs?", [["Tige 10/12", 120], ["Tige 14/16", 220]]],
  ["arbre", "Érable champêtre", "Acer campestre", "Indigène, supporte bien la taille · beau jaune à l'automne", "erables? champetres?|acer campestre", [["Tige 10/12", 85], ["Tige 14/16", 160], ["Tige 18/20", 290]]],
  ["arbre", "Érable pourpre", "Acer platanoides 'Crimson King'", "Feuillage pourpre toute la saison · 10 à 15 m", "erables? pourpres?|erables? planes?|crimson king", [["Tige 10/12", 110], ["Tige 14/16", 200]]],
  ["arbre", "Érable du Japon", "Acer palmatum", "Petit arbre décoratif · mi-ombre, sol frais", "erables? du japon|acer palmatum|palmatum", [["C10 60/80 cm", 45], ["C30 1,25 m", 120], ["C70 1,75 m", 290]]],
  ["arbre", "Arbre de soie", "Albizia julibrissin 'Ombrella'", "Floraison rose en pompons l'été · plein soleil", "albizias?|arbres? de soie|acacias? de constantinople", [["Tige 8/10", 95], ["Tige 12/14", 190]]],
  ["arbre", "Arbre de Judée", "Cercis siliquastrum", "Floraison rose sur le bois au printemps · sol sec", "arbres? de judee|cercis", [["Tige 8/10", 75], ["Tige 12/14", 160], ["Cépée 2/2,5 m", 190]]],
  ["arbre", "Lilas des Indes", "Lagerstroemia indica", "Floraison estivale, écorce décorative · plein soleil", "lilas des indes|lagerstroemias?|lagerstr\\w*", [["C15 1,25 m", 55], ["Tige 10/12", 180], ["Cépée 2,5/3 m", 320]]],
  ["arbre", "Magnolia à grandes fleurs", "Magnolia grandiflora", "Persistant, grandes fleurs blanches parfumées", "magnolias?( grandiflora)?", [["C15 1,25/1,50 m", 55], ["Tige 10/12", 180], ["Tige 14/16", 320]]],
  ["arbre", "Lilas de Perse", "Melia azedarach", "Ombrage léger, très résistant chaleur et sécheresse", "melias?|lilas de perse", [["Tige 10/12", 110], ["Tige 14/16", 200]]],
  ["arbre", "Tilleul à petites feuilles", "Tilia cordata", "Ombrage dense, floraison mellifère", "tilleuls?|tilia", [["Tige 10/12", 85], ["Tige 14/16", 160], ["Tige 18/20", 280]]],
  ["arbre", "Frêne à fleurs", "Fraxinus ornus", "Floraison blanche plumeuse au printemps · sol sec", "frenes?|fraxinus", [["Tige 10/12", 90], ["Tige 14/16", 170]]],
  ["arbre", "Platane", "Platanus × acerifolia", "Grand arbre d'ombrage · 25 m et plus", "platanes?|platanus", [["Tige 10/12", 75], ["Tige 16/18", 190]]],
  ["arbre", "Catalpa boule", "Catalpa bignonioides 'Nana'", "Tête ronde compacte sans taille · petits jardins", "catalpas? boules?|catalpa nana", [["Tige 2 m 12/14", 170], ["Tige 2 m 16/18", 290]]],
  ["arbre", "Catalpa", "Catalpa bignonioides", "Grandes feuilles, floraison blanche en juin", "catalpas?", [["Tige 10/12", 95], ["Tige 14/16", 180]]],
  ["arbre", "Bouleau blanc de l'Himalaya", "Betula utilis 'Jacquemontii'", "Écorce blanche lumineuse · sol frais", "bouleaux?|betula", [["Tige 10/12", 120], ["Cépée 2/2,5 m", 190], ["Cépée 3/3,5 m", 340]]],
  ["arbre", "Savonnier", "Koelreuteria paniculata", "Fleurs jaunes l'été puis lanternes · très rustique", "savonniers?|koelreuteria", [["Tige 10/12", 110], ["Tige 14/16", 210]]],
  ["arbre", "Pistachier de Chine", "Pistacia chinensis", "Feuillage rouge vif à l'automne · supporte la sécheresse", "pistachiers? de chine|pistacia chinensis", [["Tige 10/12", 150], ["Tige 14/16", 260]]],
  ["arbre", "Robinier boule", "Robinia pseudoacacia 'Umbraculifera'", "Tête ronde, pousse partout", "robiniers?|robinia|acacias? boules?", [["Tige 2 m 10/12", 95], ["Tige 2 m 14/16", 180]]],
  ["arbre", "Prunier pourpre", "Prunus cerasifera 'Nigra'", "Feuillage pourpre, floraison rose précoce", "pruniers? (pourpres?|d ornement)|prunus (cerasifera|nigra)", [["Tige 8/10", 65], ["Tige 10/12", 80], ["Tige 14/16", 160]]],
  ["arbre", "Févier doré", "Gleditsia triacanthos 'Sunburst'", "Feuillage doré, ombre légère", "feviers?|gleditsias?", [["Tige 10/12", 105], ["Tige 14/16", 200]]],
  ["arbre", "Copalme d'Amérique", "Liquidambar styraciflua", "Couleurs d'automne spectaculaires · sol frais", "liquidambars?|copalmes?", [["Tige 10/12", 110], ["Tige 14/16", 210]]],
  ["arbre", "Arbre aux quarante écus", "Ginkgo biloba", "Feuillage doré à l'automne, aucun parasite", "ginkgos?|arbres? aux quarante ecus", [["Tige 10/12", 150], ["Tige 14/16", 280]]],
  ["arbre", "Sophora du Japon", "Styphnolobium japonicum", "Floraison estivale blanche, résiste à la pollution", "sophoras?", [["Tige 10/12", 95], ["Tige 14/16", 180]]],

  // ---------- Fruitiers et agrumes ----------
  ["fruit", "Olivier jeune plant", "Olea europaea", "Pour haie ou bosquet · plein soleil", "jeunes? oliviers?", [["C15 1,25 m", 35], ["C30 1,75 m", 75]]],
  ["fruit", "Figuier", "Ficus carica", "Rustique, fruits l'été · plein soleil", "figuiers?|ficus carica", [["C15 1,25 m", 45], ["Tige C35", 120], ["Cépée C70", 260]]],
  ["fruit", "Grenadier", "Punica granatum", "Fleurs rouge orangé, fruits décoratifs", "grenadiers?|punica", [["C10 80 cm", 35], ["Tige C35", 140]]],
  ["fruit", "Pommier", "Malus domestica", "Variétés anciennes ou modernes", "pommiers?", [["Demi-tige 2 ans", 32], ["Haute tige", 55], ["Tige 10/12", 120]]],
  ["fruit", "Poirier", "Pyrus communis", "Plusieurs variétés pollinisatrices", "poiriers?", [["Demi-tige 2 ans", 32], ["Haute tige", 55]]],
  ["fruit", "Cerisier", "Prunus avium", "Prévoir un pollinisateur selon variété", "cerisiers?", [["Demi-tige 2 ans", 35], ["Haute tige", 58], ["Tige 10/12", 120]]],
  ["fruit", "Abricotier", "Prunus armeniaca", "Floraison précoce · situation abritée", "abricotiers?", [["Demi-tige 2 ans", 35], ["Haute tige", 58]]],
  ["fruit", "Pêcher", "Prunus persica", "Fruits juteux l'été", "pechers?", [["Demi-tige 2 ans", 32], ["Haute tige", 55]]],
  ["fruit", "Amandier", "Prunus dulcis", "Floraison blanche dès février · sol sec", "amandiers?", [["Demi-tige 2 ans", 35], ["Tige 8/10", 75]]],
  ["fruit", "Plaqueminier (kaki)", "Diospyros kaki", "Fruits orange en hiver, feuillage d'automne", "kakis?|plaqueminiers?|diospyros", [["Demi-tige C15", 55], ["Tige 10/12", 130]]],
  ["fruit", "Néflier du Japon", "Eriobotrya japonica", "Persistant, fruits au printemps", "nefliers?|eriobotrya|bibaciers?", [["C15 1,25 m", 55], ["Tige C35", 150]]],
  ["fruit", "Citronnier 4 saisons", "Citrus limon", "Protéger sous 0 °C · plein soleil", "citronniers?|citrus limon", [["C10 80 cm", 45], ["Tige C30", 140], ["Tige C70", 320]]],
  ["fruit", "Oranger", "Citrus sinensis", "Protéger sous -2 °C", "orangers?", [["C10 80 cm", 45], ["Tige C30", 140]]],
  ["fruit", "Mandarinier", "Citrus reticulata", "Le plus rustique des agrumes doux", "mandariniers?|clementiniers?", [["C10 80 cm", 45], ["Tige C30", 140]]],
  ["fruit", "Kumquat", "Fortunella margarita", "Agrume compact, idéal en bac", "kumquats?|fortunella", [["C10 60 cm", 50], ["Tige C30", 150]]],
  ["fruit", "Feijoa", "Acca sellowiana", "Persistant, fleurs comestibles · haie fruitière", "feijoas?|acca", [["C10 80 cm", 30], ["C30 1,25 m", 85]]],

  // ---------- Conifères ----------
  ["conif", "Cyprès de Provence", "Cupressus sempervirens 'Pyramidalis'", "Colonne étroite, emblème du Midi · 15 à 20 m", "cypres de provence|cypres d italie|cupressus sempervirens|cypres", [["C10 1,50/1,75 m", 30], ["C35 2,5/3 m", 95], ["Motte 4/5 m", 280]]],
  ["conif", "Cyprès de Leyland", "× Cupressocyparis leylandii", "Haie brise-vue à croissance rapide", "cypres de leyland|leylandii|leyland", [["C3 60/80 cm", 8], ["C10 1,25/1,50 m", 22], ["C25 1,75/2 m", 55]]],
  ["conif", "Cyprès de l'Arizona", "Cupressus arizonica 'Fastigiata'", "Feuillage bleuté, très résistant à la sécheresse", "cypres de l arizona|cypres bleus?|arizonica", [["C15 1,50 m", 45], ["C35 2,5 m", 110]]],
  ["conif", "Thuya géant", "Thuja plicata 'Atrovirens'", "Haie dense, sol frais de préférence", "thuyas? (geants?|plicata)|thuja plicata|atrovirens", [["C3 60/80 cm", 9], ["C10 1,25/1,50 m", 25]]],
  ["conif", "Thuya Smaragd", "Thuja occidentalis 'Smaragd'", "Colonne vert émeraude, haie sans taille", "thuyas? smaragd|smaragd|thuyas? occidentalis", [["C10 1/1,25 m", 22], ["C25 1,75 m", 60]]],
  ["conif", "Pin parasol", "Pinus pinea", "Port en parasol, symbole méditerranéen · 15 à 20 m", "pins? parasols?|pins? pignons?|pinus pinea", [["C15 1/1,25 m", 60], ["C70 2,5 m", 230], ["Motte forme parasol 3,5 m", 650]]],
  ["conif", "Pin d'Alep", "Pinus halepensis", "Le pin des garrigues, très rustique au sec", "pins? d alep|pinus halepensis", [["C15 1,25 m", 50], ["C70 2,5 m", 210]]],
  ["conif", "Pin noir d'Autriche", "Pinus nigra", "Robuste, supporte le calcaire et le vent", "pins? noirs?|pinus nigra", [["C15 1,25 m", 55], ["C70 2,5 m", 220]]],
  ["conif", "Pin des montagnes", "Pinus mugo", "Port boule compact, rocailles et massifs", "pins? (mugo|des montagnes|nains?)|mugo", [["C5 30/40 cm", 22], ["C10 40/50 cm", 30], ["C35 60/80 cm", 95]]],
  ["conif", "Cèdre de l'Atlas bleu", "Cedrus atlantica 'Glauca'", "Majestueux, feuillage bleu argenté · grand jardin", "cedres? (de l )?atlas|cedres? bleus?|cedrus atlantica|cedres?", [["C25 1,75/2 m", 95], ["C70 3 m", 280], ["Motte 4/5 m", 650]]],
  ["conif", "Cèdre du Liban", "Cedrus libani", "Étages horizontaux, très grand sujet adulte", "cedres? du liban|cedrus libani", [["C25 1,50 m", 95], ["C70 2,5 m", 290]]],
  ["conif", "If commun", "Taxus baccata", "Supporte toutes les tailles, topiaires · mi-ombre", "ifs?|taxus", [["C10 60/80 cm", 40], ["C35 1,25/1,50 m", 130], ["Boule Ø 80 cm", 220]]],
  ["conif", "Genévrier colonne", "Juniperus scopulorum 'Blue Arrow'", "Colonne étroite bleutée, sans entretien", "genevriers? (colonnes?|blue arrow)|blue arrow", [["C10 1,25 m", 35], ["C25 1,75 m", 80]]],
  ["conif", "Genévrier rampant", "Juniperus horizontalis", "Couvre-sol persistant pour talus", "genevriers? (rampants?|couvre.?sol)|juniperus horizontalis|genevriers?", [["C3 30/40 cm", 9], ["C10 50/60 cm", 22]]],
  ["conif", "Sapin de Nordmann", "Abies nordmanniana", "Port conique régulier · sol frais, hors zone sèche", "sapins?|abies", [["C25 1,50 m", 70], ["C70 2,5 m", 220]]],
  ["conif", "Épicéa bleu du Colorado", "Picea pungens 'Glauca'", "Feuillage bleu intense", "epiceas?|picea", [["C25 1,25 m", 90], ["C70 2 m", 260]]],
  ["conif", "Cryptomeria", "Cryptomeria japonica", "Cèdre du Japon, feuillage souple", "cryptomerias?", [["C15 1,25 m", 55], ["C35 1,75 m", 120]]],

  // ---------- Exotiques et méditerranéens ----------
  ["exo", "Olivier", "Olea europaea", "Plein soleil, sol drainant · rustique jusqu'à -10 °C", "oliviers?|olea", [["Tige C50 circonférence 20/30 cm", 280], ["Tronc 40/60 cm", 650], ["Vieux sujet 80/100 cm (hors grue)", 1500], ["Centenaire 120/150 cm (hors grue)", 3500]]],
  ["exo", "Palmier de Chine", "Trachycarpus fortunei", "Le palmier le plus rustique (-15 °C)", "palmiers? de chine|trachycarpus|palmiers? chanvre", [["Stipe 50 cm", 90], ["Stipe 1 m", 180], ["Stipe 1,5 m", 320], ["Stipe 2 m", 480]]],
  ["exo", "Palmier nain", "Chamaerops humilis", "Seul palmier indigène d'Europe, touffu", "palmiers? nains?|chamaerops", [["C15 60/80 cm", 45], ["C35 1 m", 110], ["Multi-troncs 1,5 m", 380]]],
  ["exo", "Palmier des Canaries", "Phoenix canariensis", "Grand palmier majestueux · traitement charançon conseillé", "palmiers? des canaries|phoenix", [["Stipe 1 m", 600], ["Stipe 2 m", 1400]]],
  ["exo", "Washingtonia", "Washingtonia robusta", "Palmier élancé à croissance rapide", "washingtonias?|palmiers? (du mexique|eventail)", [["Stipe 1 m", 260], ["Stipe 2 m", 480]]],
  ["exo", "Palmier abricot", "Butia capitata", "Palmes bleutées arquées, fruits comestibles", "butias?|palmiers? abricots?", [["C35 1 m", 140], ["Stipe 50 cm", 380]]],
  ["exo", "Cycas", "Cycas revoluta", "Aspect de petit palmier, croissance très lente", "cycas", [["C10 30 cm", 45], ["Tronc 30 cm", 160], ["Tronc 60 cm", 450]]],
  ["exo", "Yucca rostrata", "Yucca rostrata", "Boule bleutée sur tronc, très résistant au sec", "yuccas? rostrata|rostrata", [["Stipe 30 cm", 180], ["Stipe 60 cm", 380]]],
  ["exo", "Yucca", "Yucca gloriosa", "Persistant rustique, hampes de fleurs blanches", "yuccas?", [["C10 50 cm", 25], ["C35 1 m", 75]]],
  ["exo", "Agave", "Agave americana", "Rosette géante, zéro arrosage", "agaves?", [["C10 40 cm", 25], ["C35 80 cm", 85]]],
  ["exo", "Dasylirion", "Dasylirion longissimum", "Boule de feuilles fines, effet désert", "dasylirions?", [["C15 60 cm", 75], ["Stipe 30 cm", 260]]],
  ["exo", "Bananier rustique", "Musa basjoo", "Grandes feuilles, repart du pied après le gel", "bananiers?|musa", [["C15 1,25 m", 45], ["C35 2 m", 120]]],
  ["exo", "Oiseau de paradis", "Strelitzia reginae", "Fleurs spectaculaires · protéger sous -3 °C", "strelitzias?|oiseaux? de paradis", [["C10 60 cm", 40], ["C35 1 m", 120]]],
  ["exo", "Cordyline", "Cordyline australis", "Port en palmier, feuilles fines", "cordylines?", [["C10 1 m", 30], ["Multi-troncs 2 m", 120]]],
  ["exo", "Figuier de Barbarie", "Opuntia ficus-indica", "Cactus à raquettes, fruits comestibles", "figuiers? de barbarie|opuntias?|cactus", [["C10 40 cm", 25], ["C35 1 m", 90]]],
  ["exo", "Laurier-rose", "Nerium oleander", "Floraison tout l'été · plante toxique", "lauriers? roses?|nerium", [["C10 80 cm", 25], ["Tige C30", 90], ["C70 touffe 1,75 m", 160]]],
  ["exo", "Rince-bouteille", "Callistemon citrinus", "Fleurs rouges en goupillon", "callistemons?|rince.?bouteilles?", [["C10 80 cm", 30], ["Tige C30", 120]]],
  ["exo", "Arbousier", "Arbutus unedo", "Persistant indigène, fruits rouges en hiver", "arbousiers?|arbutus", [["C15 1 m", 45], ["Tige C35", 120], ["Cépée C70", 260]]],
  ["exo", "Bougainvillier", "Bougainvillea", "Grimpante très florifère · protéger sous -3 °C", "bougainvill\\w*", [["C10 1,25 m", 35], ["C35 2 m", 110]]],
  ["exo", "Jasmin étoilé", "Trachelospermum jasminoides", "Grimpante persistante parfumée", "jasmins? etoiles?|trachelospermum|rhyncospermum|jasmins?", [["C3 60 cm", 9], ["C10 1,50 m", 28]]],
  ["exo", "Lantana", "Lantana camara", "Floraison continue, attire les papillons", "lantanas?", [["C3", 8], ["C10", 22]]],

  // ---------- Arbustes méditerranéens et de haie ----------
  ["arbu", "Pittosporum tobira", "Pittosporum tobira", "Persistant, fleurs parfumées · haie ou isolé", "pittosporums?( tobira)?", [["C3 40/60 cm", 8], ["C10 80/100 cm", 24], ["Boule C35", 85]]],
  ["arbu", "Photinia Red Robin", "Photinia × fraseri 'Red Robin'", "Jeunes pousses rouges · haie", "photinias?|red robin", [["C3 40/60 cm", 7], ["C10 80/100 cm", 20], ["Tige C35", 90]]],
  ["arbu", "Éléagnus", "Elaeagnus × ebbingei", "Haie persistante très résistante, embruns", "eleagnus|elaeagnus|chalefs?", [["C3 40/60 cm", 7], ["C10 80/100 cm", 20]]],
  ["arbu", "Laurier-tin", "Viburnum tinus", "Floraison d'hiver, mi-ombre", "lauriers? tins?|viburnum tinus", [["C3 40/60 cm", 7], ["C10 80/100 cm", 22]]],
  ["arbu", "Laurier-palme", "Prunus laurocerasus", "Haie dense à pousse rapide", "lauriers? (palmes?|cerises?)|laurocerasus", [["C3 40/60 cm", 7], ["C10 80/100 cm", 20], ["C25 1,50 m", 50]]],
  ["arbu", "Laurier-sauce", "Laurus nobilis", "Aromatique, haie ou topiaire", "lauriers? (sauces?|nobles?|d apollon)|laurus", [["C3 40/60 cm", 9], ["C10 80/100 cm", 25], ["Boule tige C35", 110]]],
  ["arbu", "Abélia", "Abelia × grandiflora", "Floraison de juin aux gelées", "abelias?", [["C3", 7], ["C10", 20]]],
  ["arbu", "Lavande", "Lavandula angustifolia", "Aromatique, plein soleil, sol sec", "lavandes?|lavandins?", [["Godet 9 cm", 2.8], ["C3", 6.5]]],
  ["arbu", "Romarin", "Salvia rosmarinus", "Aromatique, port dressé ou rampant", "romarins?", [["Godet 9 cm", 2.8], ["C3", 6.5]]],
  ["arbu", "Ciste", "Cistus", "Floraison abondante au printemps, zéro arrosage", "cistes?|cistus", [["C3", 7], ["C10", 19]]],
  ["arbu", "Germandrée arbustive", "Teucrium fruticans", "Feuillage argenté, haie basse taillée", "teucriums?|germandrees?", [["C3", 7], ["C10", 19]]],
  ["arbu", "Myrte", "Myrtus communis", "Persistant aromatique, fleurs blanches", "myrtes?|myrtus", [["C3", 8], ["C10", 22]]],
  ["arbu", "Pistachier lentisque", "Pistacia lentiscus", "Persistant indigène, haie libre méditerranéenne", "lentisques?|pistacia lentiscus", [["C3", 8], ["C10", 24]]],
  ["arbu", "Filaria", "Phillyrea angustifolia", "Persistant indigène, idéal en haie taillée", "filarias?|phillyreas?", [["C3", 8], ["C10", 22]]],
  ["arbu", "Buis de remplacement", "Ilex crenata", "Alternative au buis contre la pyrale", "ilex crenata|houx crenele", [["C3", 9], ["Boule Ø 40 cm", 45]]],
  ["arbu", "Escallonia", "Escallonia", "Floraison rose, résiste aux embruns", "escallonias?", [["C3", 7], ["C10", 20]]],
  ["arbu", "Seringat", "Philadelphus", "Fleurs blanches très parfumées en mai", "seringats?|philadelphus", [["C3", 7], ["C10", 19]]],
  ["arbu", "Arbre à papillons", "Buddleja davidii", "Floraison estivale, attire les papillons", "buddleias?|buddlejas?|arbres? a papillons", [["C3", 7], ["C10", 19]]]
];

const VEGETAUX = VEG_BRUT.map(([f, nom, latin, infos, mots, tailles], i) => ({ id: "v" + i, f, nom, latin, infos, re: new RegExp(`\\b(?:${mots || norm2(nom)})\\b`), tailles }));

// Temps de plantation (h) selon la taille : fosse, plantation, tuteurage, arrosage.
function tempsVeg(t) {
  const s = norm2(t);
  if (/centenaire/.test(s)) return 12;
  if (/vieux sujet/.test(s)) return 8;
  if (/motte|stipe 2 m/.test(s)) return 6;
  if (/tronc 40/.test(s)) return 5;
  if (/stipe 1.5|multi/.test(s)) return 4;
  if (/circonference/.test(s)) return 3;
  const tige = /(\d+)\/(\d+)/.exec(s);
  if (/tige|cepee/.test(s) && tige && +tige[1] >= 6) return +tige[1] >= 18 ? 5 : +tige[1] >= 14 ? 4 : 3;
  if (/stipe|c70|cepee|tige c50|tronc 60/.test(s)) return 3;
  if (/c35|c30|c25|boule|haute tige|demi.?tige|tige|tronc/.test(s)) return 1.5;
  if (/c15|c10/.test(s)) return 0.75;
  if (/c5|c3/.test(s)) return 0.3;
  return 0.1; // godet
}
// Fournitures de plantation (terreau, engrais, tuteurs, attaches) selon le temps.
const fournVeg = h => h >= 3 ? 25 : h >= 1.5 ? 10 : h >= 0.75 ? 4 : h >= 0.3 ? 1.5 : 0.3;
// Prix « fourni et planté » d'une taille : { pa, temps, pu }. Le prix d'achat peut être remplacé par le tien.
function prixVeg(v, i) {
  const [t, base] = v.tailles[i], hPerso = db.settings.vegH?.[`${v.id}|${i}`], h = hPerso ?? tempsVeg(t);
  const perso = db.settings.vegPa?.[`${v.id}|${i}`];
  const pa = round2((perso ?? base) + fournVeg(h));
  const taux = +(db.settings.tauxHoraire || 45);
  return { pa, temps: h, mo: round2(h * taux), pu: arr05(pa * (1 + margeF() / 100) + h * taux), achat: perso ?? base, perso: perso != null, hPerso: hPerso != null };
}
const libVeg = (v, i) => `${v.nom} ${v.tailles[i][0].replace(/^./, c => c.toLowerCase())}, fourni et planté (${v.latin})`;
function ouvrageVeg(v, i) {
  const p = prixVeg(v, i), lib = libVeg(v, i);
  return db.catalogue.find(c => c.libelle === lib) || { id: "", categorie: "Végétaux", libelle: lib, unite: "u", pu: p.pu, pa: p.pa, tva: 20, temps: p.temps, sap: false };
}

// Végétal nommé dans un bout de phrase (le nom le plus long l'emporte), ou null.
function vegPour(s) {
  let best = null, lg = 0;
  for (const v of VEGETAUX) { const m = s.match(v.re); if (m && m[0].length > lg) { best = v; lg = m[0].length; } }
  return best;
}
// Taille citée dans la phrase (« 14/16 », « C30 », « stipe 1 m »…), sinon -1.
function tailleCitee(v, s) {
  const t = norm2(s);
  return v.tailles.findIndex(([lab]) => {
    const l = norm2(lab), tige = /(\d+)\/(\d+)/.exec(l), c = /\bc(\d+)\b/.exec(l), st = /stipe (\d+(?:[.,]\d+)?) ?m/.exec(l);
    return (tige && new RegExp(`\\b${tige[1]}\\s*/\\s*${tige[2]}\\b`).test(t)) || (c && new RegExp(`\\bc ?${c[1]}\\b`).test(t)) || (st && new RegExp(`stipe (de )?${st[1].replace(",", "[.,]")} ?m`).test(t))
      || (/godet/.test(l) && /godet/.test(t)) || (/^c3\b/.test(l) && /\bc ?3\b/.test(t))
      || (/centenaire/.test(l) && /centenaire/.test(t)) || (/vieux/.test(l) && /vieux|ancien/.test(t));
  });
}

// ---------- Page « Végétaux » ----------
let vgFam = "", vgQ = "";
function viewVegetaux(root) {
  const liste = () => VEGETAUX.filter(v => (!vgFam || v.f === vgFam) && (!vgQ || norm2(`${v.nom} ${v.latin} ${v.infos}`).includes(norm2(vgQ))));
  const carte = v => {
    const F = FAM_V[v.f];
    return `<section class="card vg" style="--vc:${F.c}">
      <div class="vgh"><div><h3>${esc(v.nom)}</h3><i>${esc(v.latin)}</i></div><span class="vgf">${esc(F.lib)}</span></div>
      <p class="mut sm">${esc(v.infos)}</p>
      <table class="t vgt"><thead><tr><th>Taille</th><th class="r hide-s">Achat HT</th><th class="r">Main-d'œuvre</th><th class="r">Fourni planté HT</th><th></th></tr></thead><tbody>
      ${v.tailles.map((t, i) => { const p = prixVeg(v, i), dans = db.catalogue.some(c => c.libelle === libVeg(v, i)); return `<tr><td class="vgtl">${esc(t[0])}</td>
        <td class="r hide-s"><button class="vgpa" data-act="vgPa" data-id="${v.id}|${i}" title="Changer le prix d'achat">${eur(p.achat)}${p.perso ? " ✎" : ""}</button></td>
        <td class="r"><button class="vgpa" data-act="vgH" data-id="${v.id}|${i}" title="Changer le temps de plantation">${num(p.temps, 2)} h${p.hPerso ? " ✎" : ""}</button><small class="mut" style="display:block">${eur(p.mo)}</small></td>
        <td class="r"><b>${eur(p.pu)}</b></td>
        <td class="r">${dans ? `<span class="pill ok" title="Déjà dans tes ouvrages et prix">✓</span>` : `<button class="ib sm" data-act="vgAdd" data-id="${v.id}|${i}" title="Ajouter à mes ouvrages et prix" aria-label="Ajouter à mes ouvrages et prix">${ICON.plus}</button>`}</td></tr>`; }).join("")}
      </tbody></table></section>`;
  };
  const draw = () => {
    const L = liste();
    root.innerHTML = head("Végétaux", `${VEGETAUX.length} végétaux · prix fournis et plantés HT, calculés avec ton taux horaire`, btn("vgTout", "Tout ajouter au catalogue", "plus", "ghost")) + `
    <div class="toolbar"><label class="search">${ICON.search}<input type="search" id="vgq" value="${esc(vgQ)}" placeholder="Olivier, cyprès, palmier, Pinus…" aria-label="Rechercher un végétal" autocomplete="off"></label></div>
    <div class="toolbar">${chips([["", "Tous"], ...Object.entries(FAM_V).map(([k, f]) => [k, f.lib])], vgFam)}</div>
    <div class="vggrid">${L.map(carte).join("") || `<p class="mut">Aucun végétal ne correspond.</p>`}</div>
    <p class="hint">Prix d'achat pépinière indicatifs (Sud de la France, ${today().slice(0, 4)}) : touche un prix d'achat pour mettre celui de ta pépinière. <b>Main-d'œuvre comprise</b> : le prix fourni et planté = achat + terreau, engrais et tuteurs + ta marge de ${num(margeF())} % + le temps de plantation d'un ouvrier à ${eur(+db.settings.tauxHoraire || 45)}/h (touche les heures pour les changer). Le déplacement et le carburant s'ajoutent sur le devis. L'assistant devis reconnaît ces végétaux : « plantation de 3 oliviers tronc 40/60 ».</p>`;
    const q = root.querySelector("#vgq");
    q.addEventListener("input", () => { vgQ = q.value; const pos = q.selectionStart; draw(); const n = root.querySelector("#vgq"); n.focus(); n.setSelectionRange(pos, pos); });
  };
  draw();
  const V = id => { const [vid, i] = id.split("|"); return [VEGETAUX.find(v => v.id === vid), +i]; };
  on(root, {
    chip: k => { vgFam = k; draw(); },
    vgAdd: id => { const [v, i] = V(id); const c = ouvrageVeg(v, i); if (!c.id) { c.id = uid(); db.catalogue.push(c); save(); } toast("Ajouté à tes ouvrages et prix"); draw(); },
    vgTout: async () => {
      const L = liste(); if (!await confirmBox("Tout ajouter ?", `Ajouter les ${L.reduce((n, v) => n + v.tailles.length, 0)} tailles de ${L.length} végétaux${vgFam ? " affichés" : ""} à tes ouvrages et prix ?`, "Ajouter")) return;
      let n = 0; for (const v of L) v.tailles.forEach((_, i) => { const c = ouvrageVeg(v, i); if (!c.id) { c.id = uid(); db.catalogue.push(c); n++; } });
      save(); toast(`${n} végétaux ajoutés`); draw();
    },
    vgH: async id => {
      const [v, i] = V(id), p = prixVeg(v, i);
      const r = await formModal(`Temps de plantation – ${v.nom} ${v.tailles[i][0]}`, [{ k: "h", label: "Heures de travail pour 1 ouvrier (fosse, plantation, tuteurage, arrosage)", type: "number", def: p.temps, req: true }], {}, { okLabel: "Enregistrer" });
      if (!r) return;
      (db.settings.vegH ||= {})[id] = +r.h;
      const c = db.catalogue.find(c => c.libelle === libVeg(v, i)); if (c) { const q = prixVeg(v, i); c.temps = q.temps; c.pa = q.pa; c.pu = q.pu; }
      save(); draw();
    },
    vgPa: async id => {
      const [v, i] = V(id), p = prixVeg(v, i);
      const r = await formModal(`Prix d'achat – ${v.nom} ${v.tailles[i][0]}`, [{ k: "pa", label: "Prix d'achat HT chez ta pépinière (€)", type: "number", def: p.achat, req: true }], {}, { okLabel: "Enregistrer" });
      if (!r) return;
      (db.settings.vegPa ||= {})[id] = +r.pa;
      const c = db.catalogue.find(c => c.libelle === libVeg(v, i)); if (c) { const q = prixVeg(v, i); c.pa = q.pa; c.pu = q.pu; }
      save(); draw();
    }
  });
}

// ─────────────────────────────────────────────────────────────
//  Le catalogue des lois par défaut (politique.js) : un registre que le jeu complète ou modifie (LOIS.ma_loi = { … }, delete LOIS.couvre_feu).
//  Une loi : famille (FAMILLES), nom, icone, desc (ses effets en clair, pour l'interface),
//    cout : € par mois pour 10 000 habitants (coutLoi : proportionnel à la population, au moins 30 %),
//    bonus : ajoutés aux bonus de l'île (clés du jeu ; pour Cités de l'archipel : production, energie, tourisme, sante, recherche,
//            impots, pollution, conso, bonheur, commerce — fractions, sauf bonheur en points),
//    genres : par genre de quartier ('*' : tous), la fraction ajoutée à un champ de ses valeurs (emplois, logement, impots, attrait,
//             loisir, prod, conso…, ou une seule ressource : 'conso.dechets'),
//    recu : le voisinage ajouté à chaque quartier de l'île (securite, trafic, prestige, education, bruit…),
//    avis : les points d'opinion qu'elle vaut à chaque genre de quartier (positif : il aime).
// ─────────────────────────────────────────────────────────────
export const FAMILLES = { economie: '💼 Économie', environnement: '🌿 Environnement', social: '🤝 Social', urbanisme: '🏗️ Urbanisme et sécurité', defense: '⚔️ Défense' }; // militaire (defense : seulement en mode militaire)
/** Les noms des genres de quartiers (ceux qu'emploient les avis). */
export const GENRES = { habitat: 'logements', commerce: 'commerces', industrie: 'industries', agriculture: 'agriculteurs', savoir: 'campus', soin: 'hôpitaux', loisir: 'loisirs', equipement: 'équipements' };

export const LOIS = {
  // ── Économie
  impots_differencies: { famille: 'economie', nom: 'Impôts différenciés', icone: '🧾', cout: 0, desc: 'Les ménages paient moins, les entreprises plus : impôts encaissés −6 %, mais commerces et industries taxés +25 %.',
    bonus: { impots: -0.06 }, genres: { commerce: { impots: 0.25 }, industrie: { impots: 0.25 } }, avis: { habitat: 6, commerce: -6, industrie: -6 } },
  subventions_industrie: { famille: 'economie', nom: 'Subventions à l’industrie', icone: '🏭', cout: 150, desc: 'Production des zones industrielles +15 %, emplois +10 %.',
    genres: { industrie: { prod: 0.15, emplois: 0.1 } }, avis: { industrie: 8, habitat: -2, loisir: -2 } },
  subventions_agriculture: { famille: 'economie', nom: 'Subventions à l’agriculture', icone: '🌾', cout: 100, desc: 'Récoltes des quartiers agricoles +20 %.',
    genres: { agriculture: { prod: 0.2 } }, avis: { agriculture: 10, commerce: -2 } },
  zone_franche: { famille: 'economie', nom: 'Zone franche', icone: '🏷️', cout: 0, desc: 'Impôts encaissés −10 % ; emplois des commerces +15 % et des industries +10 %, prix du commerce +10 %.',
    bonus: { impots: -0.1, commerce: 0.1 }, genres: { commerce: { emplois: 0.15 }, industrie: { emplois: 0.1 } }, avis: { commerce: 8, industrie: 5, habitat: -4 } },
  // ── Environnement
  quotas_pollution: { famille: 'environnement', nom: 'Quotas de pollution', icone: '📉', cout: 50, desc: 'Pollution émise −25 %, mais production industrielle −10 %.',
    bonus: { pollution: -0.25 }, genres: { industrie: { prod: -0.1 } }, avis: { habitat: 5, agriculture: 4, loisir: 4, soin: 3, industrie: -8 } },
  sans_voitures: { famille: 'environnement', nom: 'Ville sans voitures', icone: '🚲', cout: 150, desc: 'Moins de camions et de bouchons partout (−1), pollution −10 % ; emplois des commerces −8 %.',
    bonus: { pollution: -0.1 }, recu: { trafic: -1 }, genres: { commerce: { emplois: -0.08 } }, avis: { habitat: 4, loisir: 5, savoir: 2, commerce: -6, industrie: -4 } },
  tri_obligatoire: { famille: 'environnement', nom: 'Tri obligatoire', icone: '♻️', cout: 60, desc: 'Déchets produits −25 % : moins de pôles déchets à bâtir.',
    genres: { '*': { 'conso.dechets': -0.25 } }, avis: { loisir: 3, agriculture: 3, habitat: -2, commerce: -2 } },
  energie_verte: { famille: 'environnement', nom: 'Énergie verte imposée', icone: '🌱', cout: 120, desc: 'Pollution émise −15 %, mais électricité produite −10 %.',
    bonus: { pollution: -0.15, energie: -0.1 }, avis: { habitat: 3, loisir: 4, agriculture: 3, soin: 2, industrie: -6 } },
  // ── Social
  sante_gratuite: { famille: 'social', nom: 'Santé gratuite', icone: '⚕️', cout: 250, desc: 'Effet de la santé +30 %, bonheur +2.',
    bonus: { sante: 0.3, bonheur: 2 }, avis: { habitat: 8, soin: 6, commerce: -3, industrie: -3 } },
  education_gratuite: { famille: 'social', nom: 'Éducation gratuite', icone: '🎓', cout: 220, desc: 'Recherche +20 %, un peu d’éducation partout (+0,5).',
    bonus: { recherche: 0.2 }, recu: { education: 0.5 }, avis: { habitat: 6, savoir: 8, industrie: 2, commerce: -3 } },
  logement_social: { famille: 'social', nom: 'Logement social', icone: '🏘️', cout: 200, desc: 'Logements +15 %.',
    genres: { habitat: { logement: 0.15 } }, avis: { habitat: 7, commerce: -4 } },
  couvre_feu: { famille: 'social', nom: 'Couvre-feu', icone: '🌙', cout: 30, desc: 'Sécurité +1 et bruit −1 partout ; loisirs −30 % et attrait des loisirs −25 %.',
    recu: { securite: 1, bruit: -1 }, genres: { loisir: { attrait: -0.25, loisir: -0.3 } }, avis: { habitat: -3, loisir: -10, commerce: -5, industrie: 2, soin: 2 } },
  semaine_4_jours: { famille: 'social', nom: 'Semaine de 4 jours', icone: '📆', cout: 80, desc: 'Le travail se partage (aidé par l’île) : emplois +10 %, bonheur +4 ; production industrielle −10 %.',
    bonus: { bonheur: 4 }, genres: { '*': { emplois: 0.1 }, industrie: { prod: -0.1 } }, avis: { habitat: 6, loisir: 4, commerce: -6, industrie: -8 } },
  // ── Urbanisme et sécurité
  hauteur_maximale: { famille: 'urbanisme', nom: 'Hauteur maximale', icone: '📏', cout: 0, desc: 'Une ville à taille humaine : prestige +0,5, tourisme +5 % ; logements −12 %, emplois des commerces −8 %.',
    bonus: { tourisme: 0.05 }, recu: { prestige: 0.5 }, genres: { habitat: { logement: -0.12 }, commerce: { emplois: -0.08 } }, avis: { habitat: 4, loisir: 3, commerce: -5, industrie: -2 } },
  patrimoine: { famille: 'urbanisme', nom: 'Protection du patrimoine', icone: '🏛️', cout: 100, desc: 'Attrait touristique +20 %, prestige +0,5.',
    bonus: { tourisme: 0.2 }, recu: { prestige: 0.5 }, avis: { loisir: 6, commerce: 3, habitat: 2, industrie: -5 } },
  police_proximite: { famille: 'urbanisme', nom: 'Police de proximité', icone: '👮', cout: 200, desc: 'Sécurité +1,5 partout : moins d’incendies et d’accidents, meilleur cadre de vie.',
    recu: { securite: 1.5 }, avis: { habitat: 5, commerce: 5, loisir: -2 } },
  anti_catastrophes: { famille: 'urbanisme', nom: 'Plan anti-catastrophes', icone: '🚨', cout: 150, desc: 'Secours entraînés : sécurité +0,5 partout (moins de quartiers touchés par séismes et tornades), santé +15 % ; normes plus strictes pour l’industrie.',
    recu: { securite: 0.5 }, bonus: { sante: 0.15 }, avis: { habitat: 3, agriculture: 3, soin: 2, industrie: -3 } },
  // ── Défense (militaire: true : seulement en mode militaire ; mil : les effets lus par militaire.js) // militaire
  service_militaire: { famille: 'defense', militaire: true, nom: 'Service militaire', icone: '🪖', cout: 60, desc: 'Infanterie 40 % moins chère, défense de l’île +10 % ; emplois −4 %.',
    mil: { coutInfanterie: -0.4 }, genres: { '*': { emplois: -0.04 } }, avis: { equipement: 4, industrie: 1, habitat: -6, savoir: -4, commerce: -2 } },
  budget_defense: { famille: 'defense', militaire: true, nom: 'Budget de défense', icone: '🎖️', cout: 300, desc: 'Puissance de l’armée +20 % ; bonheur −1.',
    mil: { puissance: 0.2 }, bonus: { bonheur: -1 }, avis: { industrie: 6, equipement: 4, habitat: -4, soin: -3, savoir: -3 } },
  pacifisme: { famille: 'defense', militaire: true, nom: 'Pacifisme', icone: '🕊️', cout: 0, desc: 'Aucune déclaration de guerre possible, puissance −30 % ; relations +0,3 par mois avec chaque île, bonheur +2.',
    mil: { puissance: -0.3 }, bonus: { bonheur: 2 }, avis: { habitat: 5, loisir: 4, savoir: 3, industrie: -4, equipement: -5 } },
  defense_civile: { famille: 'defense', militaire: true, nom: 'Défense civile', icone: '🚨', cout: 120, desc: 'Abris et sirènes : dégâts des raids et bombardements réduits de moitié, sécurité +0,5.',
    recu: { securite: 0.5 }, avis: { habitat: 4, soin: 2, commerce: -2, loisir: -3 } },
};

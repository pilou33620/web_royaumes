// ─────────────────────────────────────────────────────────────
//  Simulation de ville : le catalogue des règles chiffrées (quartiers de base, voisinage, ressources, recherche, objectifs).
//  Les valeurs ci-dessous sont le catalogue par défaut (celui de Cités de l'archipel). Un jeu le modifie ou le complète AVANT creerMonde :
//  les objets et tableaux exportés se changent directement (TYPES.industrie.cout = 3000 ; TYPES.mine = { … } ; TECHS.push({ … })),
//  les nombres par regler({ TRESOR_DEPART: 40000 }). Mode d'emploi : README du moteur (« Simulation de ville »).
//  Les clés des quartiers sont celles du moteur (Quartiers.js) : `moderne_q_<clé>` au catalogue ; leurs spécialités (règles et dessin)
//  sont dans src/engine/specialites/<famille>.js (mode d'emploi : src/engine/specialites/LISEZMOI.md ; lecture : specialites.js).
// ─────────────────────────────────────────────────────────────

/** Les ressources échangeables, en unités par mois. `reseau` : par câble ou conduite (posé une fois par paire d'îles) ; sinon par cargo
 *  (un port de chaque côté). `dechets` se vend comme un service : celui qui a de la capacité de traitement la vend à celui qui en manque. */
export const RES = {
  elec: { nom: 'Électricité', icone: '⚡', prix: 12, reseau: true },
  eau: { nom: 'Eau', icone: '💧', prix: 6, reseau: true },
  dechets: { nom: 'Traitement des déchets', icone: '♻️', prix: 10 },
  biens: { nom: 'Biens manufacturés', icone: '📦', prix: 20, produit: true },
  vin: { nom: 'Vin', icone: '🍷', prix: 30, produit: true },
  alimentation: { nom: 'Alimentation', icone: '🥖', prix: 14, produit: true },
  electronique: { nom: 'Électronique', icone: '💻', prix: 45, produit: true },
  chimie: { nom: 'Chimie', icone: '⚗️', prix: 25, produit: true },
  brevets: { nom: 'Brevets', icone: '📜', prix: 40, produit: true },
};
/** Ce que consomment 1 000 habitants chaque mois (le reste de la demande vient des besoins des quartiers : `besoin`). */
export const DEMANDE = { biens: 2, alimentation: 2, vin: 0.8, electronique: 1 };

/** Le voisinage : ce qu'un quartier répand autour de lui. Dans les règles : `voisinage: { pollution: [intensité, rayon], securite: [2, 2] }`.
 *  L'intensité est pleine à 1 case, puis décroît jusqu'au rayon (rayon 0 : le quartier lui-même seulement). Elle compte aussi sur sa propre case. */
export const VOISINAGE = {
  pollution: { nom: 'Pollution', icone: '🏭', mal: true, desc: 'Fumées et rejets : santé, bonheur, tourisme, vignes.' },
  bruit: { nom: 'Bruit', icone: '🔊', mal: true, desc: 'Gêne sonore : bonheur, recherche, hôpitaux.' },
  odeurs: { nom: 'Odeurs', icone: '👃', mal: true, desc: 'Déchets, épuration, chimie : bonheur, commerce, tourisme.' },
  trafic: { nom: 'Camions', icone: '🚚', mal: true, desc: 'Poids lourds et livraisons : bonheur, et encombre les routes.' },
  risque: { nom: 'Risque industriel', icone: '☢️', mal: true, desc: 'Sites classés : inquiétude, et des accidents possibles.' },
  securite: { nom: 'Sécurité', icone: '🛡️', desc: 'Moins d’incendies et d’accidents, plus de bonheur.' },
  sante: { nom: 'Santé', icone: '⚕️', desc: 'Les habitants vivent mieux et plus longtemps.' },
  education: { nom: 'Éducation', icone: '🎓', desc: 'Emplois qualifiés : la ville grandit plus haut.' },
  nature: { nom: 'Nature', icone: '🌳', desc: 'Verdure : efface une partie de la pollution et des odeurs.' },
  prestige: { nom: 'Prestige', icone: '✨', desc: 'Belles adresses : les résidences et les commerces montent en gamme.' },
  train: { nom: 'Train', icone: '🚆', desc: 'Autour d’une gare desservie : l’industrie produit plus, le tourisme attire plus, les habitants vont plus vite au travail.' },
  lumiere: { nom: 'Lumière', icone: '💡', mal: true, desc: 'Éclairage nocturne : il gêne l’observatoire et la faune des parcs et réserves.' },
};
/** Ce que chaque genre de quartier ressent de son voisinage (coefficient par point reçu ; négatif = gêné). */
export const SENSIBILITE = {
  habitat: { pollution: -3, bruit: -2, odeurs: -2, trafic: -1, risque: -2, securite: 1.5, sante: 1.5, education: 1, nature: 1.5, prestige: 1, train: 1.5 },
  commerce: { odeurs: -2, pollution: -1, trafic: 0.5, securite: 1, prestige: 1.5, nature: 0.5, train: 1 },
  industrie: { securite: 0.5, education: 0.5, train: 2.5 },
  agriculture: { pollution: -3, odeurs: -0.5, nature: 1 },
  savoir: { bruit: -2, pollution: -1, education: 1, prestige: 1, nature: 0.5 },
  soin: { bruit: -2, pollution: -2, odeurs: -1, nature: 1, securite: 0.5 },
  loisir: { pollution: -2, odeurs: -2, bruit: -0.5, risque: -1, nature: 1.5, prestige: 1, securite: 0.5, lumiere: -0.5, train: 2.5 },
  equipement: {},
};
/** Ce que la nature efface de la pollution et des odeurs reçues (par point de nature). */
export let NATURE_EFFACE = 0.5;

/** Les quartiers de base. Les effets sont multipliés par le niveau (1 à 3) ; aux niveaux 2 et 3, un emplacement de spécialité s'ouvre.
 *  cat : rangée de la palette · genre : sa sensibilité au voisinage (SENSIBILITE) · croit : grandit seul quand la ville va bien (sinon
 *  « Améliorer », payant : 60 % du coût par niveau) · logement, emplois · prod / conso / besoin : ressources par mois (besoin : sans lui,
 *  la production baisse) · transport : capacité · loisir : bonheur · attrait : tourisme · hotel : lits · recherche : points par mois ·
 *  voisinage : ce qu'il répand · cote / fleuve / fertile : où le poser (fertile : prairie, herbe ou savane) · unique : un par île · tech : la
 *  recherche qui le débloque · niveaux : valeurs propres à chaque niveau (au lieu de base × niveau), et la recherche qu'il faut pour l'atteindre. */
export const TYPES = {
  centre: { nom: 'Centre-ville', cat: null, genre: 'commerce', cout: 0, entretien: 0, unique: true, logement: 800, emplois: 700, transport: 4000, hotel: 300, attrait: 6, conso: { elec: 6, eau: 6, dechets: 5 }, voisinage: { prestige: [1, 1], lumiere: [1, 1] } },
  residentiel: { nom: 'Quartier résidentiel', cat: 'zones', genre: 'habitat', cout: 1500, entretien: 30, croit: true, logement: 1500, conso: { elec: 8, eau: 8, dechets: 7 }, desc: 'Des logements : la population et les impôts.' },
  commerce: { nom: 'Zone commerciale', cat: 'zones', genre: 'commerce', cout: 2000, entretien: 40, croit: true, emplois: 900, impots: 1.3, conso: { elec: 7, eau: 4, dechets: 6 }, voisinage: { trafic: [1, 1], lumiere: [1, 1] }, desc: 'Des emplois et des impôts sur les entreprises.' },
  industrie: { nom: 'Zone industrielle', cat: 'zones', genre: 'industrie', cout: 2500, entretien: 50, croit: true, emplois: 1100, prod: { biens: 10 }, conso: { elec: 12, eau: 8, dechets: 10 }, voisinage: { pollution: [2, 2], bruit: [2, 1], trafic: [2, 1] }, desc: 'Biens manufacturés 📦 et beaucoup d’emplois. Pollue et fait du bruit.' },
  agricole: { nom: 'Quartier agricole', cat: 'zones', genre: 'agriculture', cout: 1200, entretien: 15, croit: true, fertile: true, desc: 'Beaucoup d’alimentation 🥖, peu cher et peu polluant ; sur terre fertile. Les récoltes suivent les saisons et la météo ; gourmand en eau.',
    niveaux: [{ emplois: 400, prod: { alimentation: 16 }, conso: { eau: 12, elec: 1 } }, // champs et ferme
      { emplois: 350, prod: { alimentation: 36 }, conso: { eau: 20, elec: 4 }, tech: 'mecanisation' }, // agriculture moderne : machines et engrais (environnement.js)
      { emplois: 450, impots: 1.4, prod: { alimentation: 60 }, conso: { eau: 8, elec: 24 }, tech: 'agriverticale' }] }, // tours agricoles : à l'abri du temps, emplois qualifiés
  energie: { nom: 'Zone énergétique', cat: 'reseaux', genre: 'equipement', cout: 3000, entretien: 60, emplois: 80, prod: { elec: 20 }, voisinage: { bruit: [1, 1] }, desc: 'Un poste électrique et une petite turbine ; ses spécialités font les vraies centrales.' },
  barrage: { nom: 'Barrage', cat: 'reseaux', genre: 'equipement', cout: 9000, entretien: 120, fleuve: true, unique: true, emplois: 60, attrait: 4, prod: { elec: 60 }, desc: 'Un seul par île : beaucoup d’électricité sans pollution, et des crues deux fois moins graves.' },
  aqueduc: { nom: 'Château d’eau et réseau', cat: 'reseaux', genre: 'equipement', cout: 3000, entretien: 70, prod: { eau: 60 }, conso: { elec: 5 }, desc: 'L’eau potable.' },
  dessalement: { nom: 'Usine de dessalement', cat: 'reseaux', genre: 'equipement', cout: 5000, entretien: 130, cote: true, prod: { eau: 100 }, conso: { elec: 18 }, voisinage: { bruit: [1, 1] }, desc: 'Sur la côte : beaucoup d’eau, gourmande en électricité.' },
  epuration: { nom: 'Station d’épuration', cat: 'reseaux', genre: 'equipement', cout: 3500, entretien: 70, prod: { eau: 35 }, conso: { elec: 6 }, voisinage: { odeurs: [2, 1] }, desc: 'Recycle l’eau. Sent un peu.' },
  dechets: { nom: 'Pôle déchets', cat: 'reseaux', genre: 'equipement', cout: 3500, entretien: 90, emplois: 120, prod: { dechets: 60 }, conso: { elec: 3 }, voisinage: { odeurs: [2, 1], trafic: [1, 1], pollution: [1, 1] }, desc: 'Traite les déchets ♻️. Odeurs et camions.' },
  port: { nom: 'Port', cat: 'transport', genre: 'equipement', cout: 5000, entretien: 110, cote: true, emplois: 400, transport: 3000, voisinage: { bruit: [1, 1], trafic: [1, 1], lumiere: [1, 1] }, desc: 'Le commerce par cargo avec les autres îles.' },
  aerodrome: { nom: 'Aéroport', cat: 'transport', genre: 'equipement', cout: 8000, entretien: 180, unique: true, emplois: 500, transport: 6000, voisinage: { bruit: [3, 2], lumiere: [2, 2] }, desc: 'Transports ; les touristes viennent 1,5 fois plus. Très bruyant.' },
  gare: { nom: 'Gare', cat: 'transport', genre: 'equipement', cout: 5000, entretien: 90, emplois: 250, conso: { elec: 4 }, voisinage: { bruit: [1, 1] }, desc: 'Reliez deux gares par une ligne de train (fiche de la gare). Autour d’une gare desservie (2 cases) : l’industrie produit plus, le tourisme attire plus et les habitants vont plus vite au travail ; et de la capacité de transport.' },
  transports: { nom: 'Pôle de transports', cat: 'transport', genre: 'equipement', cout: 4000, entretien: 80, emplois: 200, transport: 2500, conso: { elec: 3 }, voisinage: { trafic: [-1, 2] }, desc: 'Gare routière et parc relais : de la capacité de transport, et moins de camions et de voitures autour (trafic négatif).' },
  canal: { nom: 'Canal', cat: 'transport', genre: 'equipement', cout: 4500, entretien: 70, fleuve: true, unique: true, emplois: 250, transport: 2500, loisir: 1, attrait: 6, voisinage: { trafic: [-2, 2], prestige: [1, 1] }, desc: 'Un seul par île : les péniches remplacent des camions : de la capacité de transport et moins de trafic autour ; ses quais attirent les promeneurs.' },
  hopital: { nom: 'Centre hospitalier', cat: 'services', genre: 'soin', cout: 5000, entretien: 130, emplois: 300, voisinage: { sante: [3, 3], securite: [1, 2] }, desc: 'Santé autour de lui, et un peu de sécurité.' },
  campus: { nom: 'Campus', cat: 'services', genre: 'savoir', cout: 4500, entretien: 110, emplois: 300, recherche: 2, voisinage: { education: [3, 3], prestige: [1, 1] }, desc: 'Éducation autour de lui et recherche 🔬 ; ses spécialités orientent la recherche.' },
  securite: { nom: 'Police et pompiers', cat: 'services', genre: 'equipement', cout: 3500, entretien: 90, emplois: 200, voisinage: { securite: [3, 3], bruit: [1, 1] }, desc: 'Sécurité autour de lui : beaucoup moins d’incendies.' },
  parc: { nom: 'Parc aquatique', cat: 'loisirs', genre: 'loisir', cout: 3000, entretien: 50, loisir: 5, attrait: 12, voisinage: { nature: [1, 1] }, desc: 'Bonheur et un peu de tourisme.' },
  reserve: { nom: 'Réserve naturelle', cat: 'loisirs', genre: 'loisir', cout: 1500, entretien: 15, loisir: 3, attrait: 10, voisinage: { nature: [3, 2] }, desc: 'Beaucoup de nature : efface la pollution autour d’elle.' },
  culte: { nom: 'Site de culte', cat: 'loisirs', genre: 'loisir', cout: 2500, entretien: 25, loisir: 4, attrait: 8, voisinage: { prestige: [1, 1] } },
  theatre: { nom: 'Quartier culturel', cat: 'loisirs', genre: 'loisir', cout: 4000, entretien: 70, loisir: 6, attrait: 15, voisinage: { prestige: [2, 2] } },
  divertissement: { nom: 'Complexe de loisirs', cat: 'loisirs', genre: 'loisir', cout: 6000, entretien: 100, emplois: 200, loisir: 8, attrait: 20, voisinage: { bruit: [2, 1], trafic: [1, 1], lumiere: [2, 2] }, desc: 'Grand bonheur et tourisme ; bruyant les soirs de match.' },
  tourisme: { nom: 'Station balnéaire', cat: 'loisirs', genre: 'loisir', cout: 6000, entretien: 90, cote: true, emplois: 400, hotel: 2500, attrait: 25, desc: 'Hôtels sur la plage : des lits pour les touristes.' },
  gouvernement: { nom: 'Place du gouvernement', cat: 'special', genre: 'commerce', cout: 8000, entretien: 130, unique: true, voisinage: { prestige: [2, 2], securite: [1, 1] }, desc: 'Impôts encaissés +15 %.' },
  diplomatique: { nom: 'Quartier diplomatique', cat: 'special', genre: 'commerce', cout: 7000, entretien: 110, unique: true, voisinage: { prestige: [2, 1] }, desc: 'Relations +1 par mois avec chaque île, et de meilleurs prix.' },
  marais: { nom: 'Marais littoral', cat: null, sauvage: true, genre: 'equipement', cout: 0, entretien: 0, loisir: 1, attrait: 6, voisinage: { nature: [2, 1] }, desc: 'Un quartier laissé à la mer (littoral.js) : la nature y revient.' },
  militaire: { nom: 'Base militaire', cat: 'militaire', militaire: true, genre: 'equipement', cout: 6000, entretien: 120, unique: true, desc: 'Une seule par île (mode militaire) : recrute les unités, niveau par niveau. Emplois, électricité ; bruit et risque autour.', // militaire (militaire.js)
    niveaux: [{ nom: 'Caserne', emplois: 300, conso: { elec: 6, eau: 4 }, voisinage: { bruit: [2, 1], securite: [1, 1] } },
      { nom: 'Blindés', emplois: 450, conso: { elec: 10, eau: 5 }, voisinage: { bruit: [2, 2], trafic: [1, 1], risque: [1, 1] }, tech: 'motorisation' },
      { nom: 'Aérodrome', emplois: 650, conso: { elec: 16, eau: 6 }, voisinage: { bruit: [3, 2], risque: [1, 1] }, tech: 'aeronautique' },
      { nom: 'Commandement et défenses côtières', emplois: 800, conso: { elec: 22, eau: 6 }, voisinage: { bruit: [3, 2], risque: [1, 2], securite: [2, 2] }, tech: 'radar' },
      { nom: 'Laboratoire de robotique', emplois: 950, recherche: 1, conso: { elec: 32, eau: 8 }, voisinage: { bruit: [3, 2], risque: [2, 2], securite: [2, 2] }, tech: 'robotique_mil' }] },
  camp: { nom: 'Camp militaire', cat: 'militaire', militaire: true, genre: 'equipement', cout: 4000, entretien: 90, unique: true, emplois: 150, conso: { elec: 3, eau: 3 }, voisinage: { bruit: [1, 1], securite: [1, 1] }, desc: 'Un seul par île, après la base militaire : loge deux unités de plus par niveau.' }, // militaire (maxUnites)
  spatioport: { nom: 'Spatioport', cat: 'special', genre: 'equipement', cout: 30000, entretien: 450, unique: true, tech: 'astronomie', attrait: 60, voisinage: { bruit: [3, 2], risque: [1, 1] }, desc: 'Le prestige : une fusée décolle, les touristes accourent.' },
};
export const CATEGORIES = { zones: 'Zones', reseaux: 'Énergie, eau, déchets', transport: 'Transports', services: 'Services', loisirs: 'Loisirs et tourisme', special: 'Spécial' };
export const ROUTE = { cout: 40, entretien: 2, transport: 350 };
/** Les transports en commun, posés depuis la fiche d'un quartier (sans prendre d'emplacement de spécialité ; le tram remplace le bus) :
 *  coût, entretien par mois ; chaque quartier à 1 case d'une ligne gagne `transport` × son niveau et répand `trafic` camions de moins. */
export const ARRETS = {
  bus: { nom: 'Arrêt de bus', icone: '🚌', cout: 800, entretien: 15, transport: 300, trafic: 0.5 },
  tram: { nom: 'Station de tram', icone: '🚋', cout: 5000, entretien: 70, transport: 800, trafic: 1 },
};
/** Familles de spécialités (un fichier src/engine/specialites/<famille>.js chacune) et leurs quartiers de base : celles du moteur. */
export { FAMILLES } from '../engine/Specialites.js';

/** La recherche : les points 🔬 des campus (et de leurs spécialités) s'accumulent ; chaque technologie débloque des spécialités (champ `tech`). */
export const TECHS = [
  { id: 'ecologie', nom: 'Écologie urbaine', cout: 60, desc: 'Habitat et énergies propres.' },
  { id: 'agronomie', nom: 'Agronomie', cout: 60, desc: 'Cultures et agroalimentaire modernes.' },
  { id: 'informatique', nom: 'Technologies numériques', cout: 80, desc: 'Électronique, bureaux, services en ligne.' },
  { id: 'medecine', nom: 'Recherche médicale', cout: 80, desc: 'Soins de pointe.' },
  { id: 'luxe', nom: 'Art de vivre', cout: 100, desc: 'Le haut de gamme : résidences, boutiques, hôtels de luxe.' },
  { id: 'mecanisation', nom: 'Mécanisation', cout: 70, desc: 'Tracteurs et engrais : les quartiers agricoles passent au niveau 2.' },
  { id: 'agriverticale', nom: 'Agriculture verticale', cout: 140, requiert: ['mecanisation'], desc: 'Tours agricoles à l’abri du temps : les quartiers agricoles passent au niveau 3.' },
  { id: 'automatisation', nom: 'Robotique et automatisation', cout: 120, requiert: ['informatique'], desc: 'Usines et ports automatisés.' },
  { id: 'energie_av', nom: 'Énergies avancées', cout: 120, desc: 'Nucléaire, éolien en mer, stockage.' },
  { id: 'astronomie', nom: 'Astronomie et espace', cout: 150, requiert: ['informatique'], desc: 'Le spatioport.' },
  { id: 'fusion', nom: 'Fusion nucléaire', cout: 250, requiert: ['energie_av'], desc: 'L’énergie des étoiles : la centrale à fusion.' },
  // la branche militaire (militaire: true) : seulement en mode militaire (militaire.js)
  { id: 'instruction', militaire: true, nom: 'Instruction militaire', cout: 50, desc: 'Infanterie +15 % de force.' },
  { id: 'motorisation', militaire: true, nom: 'Motorisation', cout: 60, desc: 'Base niveau 2 : les blindés.' },
  { id: 'marine', militaire: true, nom: 'Marine de guerre', cout: 60, desc: 'Frégates et navires de transport (au port) ; batteries antinavires.' },
  { id: 'camouflage', militaire: true, nom: 'Camouflage', cout: 70, requiert: ['instruction'], desc: 'Infanterie et véhicules : défense +20 % (camouflage).' },
  { id: 'logistique', militaire: true, nom: 'Logistique', cout: 70, requiert: ['marine'], desc: 'Entretien des unités −15 %.' },
  { id: 'blindage', militaire: true, nom: 'Blindage composite', cout: 80, requiert: ['motorisation'], desc: 'Véhicules et navires : défense +25 % (blindage).' },
  { id: 'aeronautique', militaire: true, nom: 'Aéronautique militaire', cout: 90, requiert: ['motorisation'], desc: 'Base niveau 3 (aérodrome) : chasseurs et hélicoptères ; défenses antiaériennes.' },
  { id: 'moteurs', militaire: true, nom: 'Moteurs à turbine', cout: 90, requiert: ['motorisation'], desc: 'Véhicules, avions et navires +30 % de vitesse (moteur).' },
  { id: 'artillerie', militaire: true, nom: 'Artillerie à longue portée', cout: 90, requiert: ['motorisation'], desc: 'Véhicules et navires +15 % (portée) ; défenses : +1 case de portée.' },
  { id: 'radar', militaire: true, nom: 'Radar', cout: 100, requiert: ['aeronautique'], desc: 'Base niveau 4 (commandement) ; aviation et navires +15 % ; défenses : +1 case de portée.' },
  { id: 'infanterie_moderne', militaire: true, nom: 'Infanterie moderne', cout: 100, requiert: ['camouflage'], desc: 'Fantassins modernes.' },
  { id: 'defense_cotiere', militaire: true, nom: 'Défense côtière', cout: 110, requiert: ['radar', 'artillerie'], desc: 'Base niveau 4 : batteries côtières contre navires et avions.' },
  { id: 'missiles', militaire: true, nom: 'Missiles guidés', cout: 120, requiert: ['radar'], desc: 'Lance-missiles mobiles ; véhicules, avions et navires +30 % (missiles) ; défenses : +1 case de portée.' },
  { id: 'blindes_modernes', militaire: true, nom: 'Blindés modernes', cout: 120, requiert: ['blindage'], desc: 'Chars de nouvelle génération.' },
  { id: 'electronique_mil', militaire: true, nom: 'Guerre électronique', cout: 120, requiert: ['radar'], desc: 'Les chiens-robots (base niveau 3) ; le chemin de la robotique.' },
  { id: 'destroyers', militaire: true, nom: 'Destroyers', cout: 130, requiert: ['marine', 'radar'], desc: 'De grands navires de combat.' },
  { id: 'chasseurs_modernes', militaire: true, nom: 'Chasseurs modernes', cout: 140, requiert: ['radar'], desc: 'Avions de combat de nouvelle génération.' },
  { id: 'sous_marins', militaire: true, nom: 'Sous-marins', cout: 130, requiert: ['marine', 'missiles'], desc: 'Des sous-marins qui tirent leurs missiles sous la mer.' },
  { id: 'aeronavale', militaire: true, nom: 'Aéronavale', cout: 170, requiert: ['destroyers', 'chasseurs_modernes'], desc: 'Le porte-avions : le plus fort des navires.' },
  { id: 'essaims', militaire: true, nom: 'Essaims de drones', cout: 140, requiert: ['electronique_mil'], desc: 'Des dizaines de petits drones lancés ensemble, sans pilote.' },
  { id: 'canon_electromagnetique', militaire: true, nom: 'Canon électromagnétique', cout: 150, requiert: ['electronique_mil', 'blindes_modernes'], desc: 'Un char dont le canon lance ses obus par la force des aimants.' },
  { id: 'robotique_mil', militaire: true, nom: 'Robotique militaire', cout: 160, requiert: ['electronique_mil'], desc: 'Base niveau 5 (laboratoire) ; défenses au niveau 3 robotisées (+50 %).' },
  { id: 'robots_fantassins', militaire: true, nom: 'Robots fantassins', cout: 150, requiert: ['robotique_mil'], desc: 'Des fantassins sans soldats : aucun habitant pris.' },
  { id: 'drones_aeriens', militaire: true, nom: 'Avions-drones', cout: 160, requiert: ['robotique_mil', 'chasseurs_modernes'], desc: 'Des avions sans pilote.' },
  { id: 'drones_navals', militaire: true, nom: 'Navires-drones', cout: 160, requiert: ['robotique_mil', 'destroyers'], desc: 'Des navires sans équipage.' },
  { id: 'grands_robots', militaire: true, nom: 'Grands robots pilotés', cout: 200, requiert: ['robots_fantassins', 'blindes_modernes'], desc: 'Des machines de combat géantes, à deux pilotes.' },
];
/** Les bonus permanents qu'une spécialité peut donner à toute son île (champ `bonus`, en fraction : 0.1 = +10 %), cumulés. */
export const BONUS_ILE = {
  production: 'Production des zones industrielles', energie: 'Électricité produite', tourisme: 'Attrait touristique', sante: 'Effet de la santé',
  recherche: 'Points de recherche', impots: 'Impôts encaissés', pollution: 'Pollution émise (négatif : moins)', conso: 'Consommation d’eau et d’électricité (négatif : moins)',
  bonheur: 'Bonheur (en points, pas en fraction)', commerce: 'Prix obtenus dans les contrats et au marché libre',
};

/** Les profils des îles tenues par l'IA : ce qu'elles préfèrent bâtir et spécialiser (les spécialités qui portent ce profil dans `profils`). */
export const PROFILS = {
  vin: { nom: 'Vins et terroir', prefere: ['agricole', 'tourisme'] },
  chimie: { nom: 'Chimie', prefere: ['industrie', 'port'] },
  electronique: { nom: 'Haute technologie', prefere: ['industrie', 'campus'] },
  industrie: { nom: 'Industrie lourde', prefere: ['industrie', 'energie'] },
  tourisme: { nom: 'Tourisme', prefere: ['tourisme', 'divertissement', 'parc'] },
  energie: { nom: 'Énergie', prefere: ['energie', 'industrie'] },
  savoir: { nom: 'Savoir et santé', prefere: ['campus', 'hopital'] },
};
export const PROFIL_DE = { Paris: 'savoir', Marseille: 'chimie', Lyon: 'chimie', Toulouse: 'electronique', Nice: 'tourisme', Nantes: 'energie', Montpellier: 'vin', Strasbourg: 'industrie', Bordeaux: 'vin', Lille: 'industrie', Bayonne: 'tourisme', 'Clermont-Ferrand': 'industrie' };

/** Les objectifs du joueur (une fois tous atteints : la victoire, puis on continue librement). */
export const OBJECTIFS = [
  { id: 'pop', nom: 'Atteindre 15 000 habitants', test: (m, j) => j.pop >= 15000 },
  { id: 'contrats', nom: 'Avoir 3 contrats commerciaux en cours', test: (m, j) => m.contrats.filter(c => c.de === j.id || c.vers === j.id).length >= 3 },
  { id: 'tresor', nom: 'Amasser 250 000 € de trésor (net des emprunts)', test: (m, j) => j.tresor - (j.prets || []).reduce((s, p) => s + p.reste, 0) >= 250000 }, // (le capital restant dû, detteDe de gestion.js)
  { id: 'bonheur', nom: 'Garder un bonheur de 75 pendant 6 mois avec 15 000 habitants', test: (m, j) => j.moisHeureux >= 6 },
  { id: 'touristes', nom: 'Accueillir 1 500 touristes par mois', test: (m, j) => j.touristes >= 1500 },
  { id: 'recherche', nom: 'Découvrir 4 technologies', test: (m, j) => j.techs.length >= 4 },
  { id: 'premier', nom: 'Être l’île la plus peuplée de l’archipel (après 10 ans)', test: (m, j) => m.mois >= 120 && m.iles.every(i => i === j || i.pop < j.pop) },
  { id: 'fusee', nom: 'Bâtir un spatioport', test: (m, j) => j.quartiers.some(q => q.type === 'spatioport' && q.etat === 'actif') },
];
export let TRESOR_DEPART = 25000, FAILLITE = -10000;
/** Change les réglages qui sont de simples nombres (NATURE_EFFACE, TRESOR_DEPART, FAILLITE) ; les objets se modifient directement.
 *  TRESOR_DEPART : trésor des îles de l'IA ; celui du joueur est DIFFICULTES[niveau].tresor (gestion.js), à changer aussi. */
export function regler(v) { ({ NATURE_EFFACE = NATURE_EFFACE, TRESOR_DEPART = TRESOR_DEPART, FAILLITE = FAILLITE } = v); }

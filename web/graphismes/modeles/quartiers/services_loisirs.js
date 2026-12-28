// ─────────────────────────────────────────────────────────────────────────────
//  services_loisirs.js — Quartiers de Services, Loisirs & Tourisme, Spécial &
//  Militaire (13 quartiers, tous niveaux n1/n2/n3 + toutes variantes = 63 modèles).
//  Style city-builder ensoleillé : plateaux hexagonaux pointy-top avec bordures
//  colorées par famille (b.hexRim), architecture blanche/crème dense, pierre
//  calcaire, bois chaud, verrières, tuiles terre cuite/ardoise/bordeaux, laiton
//  discret, parkings, lampadaires, bancs et végétation généreuse.
//  Les variantes spécialisées conservent la base du quartier principal et y
//  ajoutent directement le ou les bâtiments spécialisés.
// ─────────────────────────────────────────────────────────────────────────────

export const CATALOG = [
  // ── Services : Hôpital (7) ─────────────────────────────────────────────────
  { id: 'hopital_n1', quartierId: 'hopital', niveau: 1, variante: null, label: 'Clinique locale', category: 'services', desc: 'Petite clinique blanche à croix rouge, annexe pharmacie, parking et jardin d\'accueil.' },
  { id: 'hopital_n2', quartierId: 'hopital', niveau: 2, variante: null, label: 'Hôpital régional', category: 'services', desc: 'Bâtiment moderne en ailes blanches, entrée vitrée, ambulances et parking arboré.' },
  { id: 'hopital_n3', quartierId: 'hopital', niveau: 3, variante: null, label: 'Centre hospitalier universitaire', category: 'services', desc: 'Grand complexe en H à ailes courbées, croix rouge, pavillon annexe et héliport en terrasse.' },
  { id: 'hopital_urgences', quartierId: 'hopital', niveau: 2, variante: 'urgences', label: 'Pôle urgences', category: 'services', desc: 'Hôpital régional complété d\'un auvent rouge d\'urgences, trois ambulances et héliport.' },
  { id: 'hopital_recherche', quartierId: 'hopital', niveau: 3, variante: 'recherche', label: 'Institut de recherche médicale', category: 'services', desc: 'CHU complété de dômes blancs de laboratoire et d\'une aile technique vitrée.' },
  { id: 'hopital_maternite', quartierId: 'hopital', niveau: 2, variante: 'maternite', label: 'Maternité', category: 'services', desc: 'Hôpital régional enrichi d\'un pavillon courbé apaisant, verrière rose et cerisiers.' },
  { id: 'hopital_reeducation', quartierId: 'hopital', niveau: 2, variante: 'reeducation', label: 'Centre de rééducation', category: 'services', desc: 'Hôpital régional ouvert sur bassin de balnéothérapie, pergola bois et allées arborées.' },

  // ── Services : Campus (7) ──────────────────────────────────────────────────
  { id: 'campus_n1', quartierId: 'campus', niveau: 1, variante: null, label: 'École / Collège', category: 'services', desc: 'Bâtiment pierre et blanc en U autour d\'une cour arborée avec gymnase et parvis.' },
  { id: 'campus_n2', quartierId: 'campus', niveau: 2, variante: null, label: 'Centre universitaire', category: 'services', desc: 'Complexe à 3 dômes blancs, aile technique terre cuite/ardoise et amphithéâtre.' },
  { id: 'campus_n3', quartierId: 'campus', niveau: 3, variante: null, label: 'Cité des sciences', category: 'services', desc: 'Campus universitaire moderne ensoleillé : bibliothèque courbée, atrium vitré, clocher-horloge, dôme blanc et cour arborée à fontaine.' },
  { id: 'campus_medicale', quartierId: 'campus', niveau: 2, variante: 'medicale', label: 'Faculté de médecine', category: 'services', desc: 'Centre universitaire complété d\'un amphithéâtre en dôme blanc et d\'une aile clinique.' },
  { id: 'campus_observatoire', quartierId: 'campus', niveau: 2, variante: 'observatoire', label: 'Observatoire astronomique', category: 'services', desc: 'Centre universitaire enrichi d\'une coupole blanche à fente ouverte et grand télescope.' },
  { id: 'campus_numerique', quartierId: 'campus', niveau: 3, variante: 'numerique', label: 'Pôle numérique', category: 'services', desc: 'Cité des sciences complétée de tours de calcul vitrées reliées par passerelles.' },
  { id: 'campus_robotique', quartierId: 'campus', niveau: 3, variante: 'robotique', label: 'Institut de robotique', category: 'services', desc: 'Cité des sciences complétée d\'un dôme géodésique turquoise, atelier et bras robotique.' },

  // ── Services : Sécurité (7) ────────────────────────────────────────────────
  { id: 'securite_n1', quartierId: 'securite', niveau: 1, variante: null, label: 'Poste de secours', category: 'services', desc: 'Petite caserne rouge et blanche avec guérite et véhicules d\'intervention.' },
  { id: 'securite_n2', quartierId: 'securite', niveau: 2, variante: null, label: 'Caserne & Commissariat', category: 'services', desc: 'Caserne pompiers à tour de séchage accolée à un poste de police bleu et blanc.' },
  { id: 'securite_n3', quartierId: 'securite', niveau: 3, variante: null, label: 'Quartier général sécurité', category: 'services', desc: 'Caserne complète, commissariat moderne, héliport, parking et tour de guet.' },
  { id: 'securite_pompiers', quartierId: 'securite', niveau: 2, variante: 'pompiers', label: 'Caserne de pompiers', category: 'services', desc: 'Complexe sécurité complété d\'une grande caserne à trois baies rouges et tour d\'entraînement.' },
  { id: 'securite_commissariat', quartierId: 'securite', niveau: 2, variante: 'commissariat', label: 'Commissariat central', category: 'services', desc: 'Complexe sécurité enrichi d\'un hôtel de police à colonnade et parvis sécurisé.' },
  { id: 'securite_video', quartierId: 'securite', niveau: 2, variante: 'video', label: 'Centre de surveillance', category: 'services', desc: 'Complexe sécurité complété d\'une salle de contrôle, écrans, parabole et tour d\'antennes.' },
  { id: 'securite_gardecotes', quartierId: 'securite', niveau: 2, variante: 'gardecotes', label: 'Station garde-côtes', category: 'services', desc: 'Complexe sécurité doté d\'un quai côtier, phare rouge/blanc et vedette de sauvetage.' },

  // ── Loisirs : Parc aquatique (7) ───────────────────────────────────────────
  { id: 'parc_n1', quartierId: 'parc', niveau: 1, variante: null, label: 'Piscine plein air', category: 'loisirs', desc: 'Bassin turquoise bordé de palmiers, cabines, parasols et petit toboggan.' },
  { id: 'parc_n2', quartierId: 'parc', niveau: 2, variante: null, label: 'Parc lagon', category: 'loisirs', desc: 'Grand lagon azur, double toboggan coloré, cabane snack, parasols et transats.' },
  { id: 'parc_n3', quartierId: 'parc', niveau: 3, variante: null, label: 'Grand complexe aquatique', category: 'loisirs', desc: 'Dôme de verre monumental abritant bassins, toboggans géants et pavillons d\'accueil.' },
  { id: 'parc_toboggans', quartierId: 'parc', niveau: 2, variante: 'toboggans', label: 'Aire de toboggans', category: 'loisirs', desc: 'Parc lagon complété d\'une tour élevée à triples toboggans en spirale.' },
  { id: 'parc_botanique', quartierId: 'parc', niveau: 2, variante: 'botanique', label: 'Jardin botanique', category: 'loisirs', desc: 'Parc lagon enrichi d\'un biodôme géodésique turquoise et jardins fleuris.' },
  { id: 'parc_zoo', quartierId: 'parc', niveau: 2, variante: 'zoo', label: 'Parc zoologique', category: 'loisirs', desc: 'Parc lagon complété d\'un enclos rocheux naturel, bassin et passerelle en bois.' },
  { id: 'parc_golf', quartierId: 'parc', niveau: 2, variante: 'golf', label: 'Parcours de golf', category: 'loisirs', desc: 'Parc lagon complété d\'un green vallonné, bunkers de sable, drapeau et club-house.' },

  // ── Loisirs : Réserve naturelle (3) ────────────────────────────────────────
  { id: 'reserve_n1', quartierId: 'reserve', niveau: 1, variante: null, label: 'Bosquet préservé', category: 'loisirs', desc: 'Bois dense traversé par un sentier en pierre, bancs et abri forestier.' },
  { id: 'reserve_n2', quartierId: 'reserve', niveau: 2, variante: null, label: 'Zone humide protégée', category: 'loisirs', desc: 'Observatoire en bois sur pilotis, passerelle, marais fleuri et essences variées.' },
  { id: 'reserve_n3', quartierId: 'reserve', niveau: 3, variante: null, label: 'Éco-réserve vitrée', category: 'loisirs', desc: 'Centre d\'interprétation écologique vitré, passerelle surélevée, chalet et forêt dense.' },

  // ── Loisirs : Site de culte (3) ────────────────────────────────────────────
  { id: 'culte_n1', quartierId: 'culte', niveau: 1, variante: null, label: 'Chapelle', category: 'loisirs', desc: 'Chapelle blanche épurée au clocher élancé, annexe et jardin arboré.' },
  { id: 'culte_n2', quartierId: 'culte', niveau: 2, variante: null, label: 'Basilique', category: 'loisirs', desc: 'Grande église blanche à coupole centrale, colonnade, fontaine et parvis.' },
  { id: 'culte_n3', quartierId: 'culte', niveau: 3, variante: null, label: 'Cathédrale contemporaine', category: 'loisirs', desc: 'Cathédrale blanche élancée à grande flèche, vitraux ambrés, cloître et jardins.' },

  // ── Loisirs : Quartier culturel / Théâtre (3) ──────────────────────────────
  { id: 'theatre_n1', quartierId: 'theatre', niveau: 1, variante: null, label: 'Théâtre municipal', category: 'loisirs', desc: 'Petit théâtre à fronton et colonnes sur parvis minéral avec kiosque.' },
  { id: 'theatre_n2', quartierId: 'theatre', niveau: 2, variante: null, label: 'Opéra national', category: 'loisirs', desc: 'Opéra blanc majestueux coiffé d\'une coupole dorée, ailes latérales et fontaine.' },
  { id: 'theatre_n3', quartierId: 'theatre', niveau: 3, variante: null, label: 'Grand auditorium', category: 'loisirs', desc: 'Opéra contemporain en coques blanches sculptées, foyer vitré, escaliers de pierre, touches laiton et cyprès/cerisiers.' },

  // ── Loisirs : Divertissement (6) ───────────────────────────────────────────
  { id: 'divertissement_n1', quartierId: 'divertissement', niveau: 1, variante: null, label: 'Salle des fêtes', category: 'loisirs', desc: 'Salle communale chaleureuse en pierre claire, toit bordeaux, terrasse et parasols.' },
  { id: 'divertissement_n2', quartierId: 'divertissement', niveau: 2, variante: null, label: 'Complexe spectacles', category: 'loisirs', desc: 'Grande salle de spectacles courbée à corniche dorée, rotonde d\'accueil et esplanade à fontaine.' },
  { id: 'divertissement_n3', quartierId: 'divertissement', niveau: 3, variante: null, label: 'Grand palais des fêtes', category: 'loisirs', desc: 'Boulevard festif contemporain en pierre blanche, terre cuite et bois, auvent vitré à guirlande dorée, fontaine et palmiers.' },
  { id: 'divertissement_casino', quartierId: 'divertissement', niveau: 3, variante: 'casino', label: 'Grand casino', category: 'loisirs', desc: 'Grand palais des fêtes complété d\'un casino bordeaux et or à coupole dorée.' },
  { id: 'divertissement_arena', quartierId: 'divertissement', niveau: 3, variante: 'arena', label: 'Aréna / Stade', category: 'loisirs', desc: 'Grand palais des fêtes complété d\'un stade ovale blanc à pelouse visible et projecteurs.' },
  { id: 'divertissement_attractions', quartierId: 'divertissement', niveau: 3, variante: 'attractions', label: 'Parc d\'attractions', category: 'loisirs', desc: 'Grand palais des fêtes complété d\'une grande roue animable (roue), manège et stands.' },

  // ── Loisirs : Tourisme / Station balnéaire (8) ─────────────────────────────
  { id: 'tourisme_n1', quartierId: 'tourisme', niveau: 1, variante: null, label: 'Plage aménagée', category: 'loisirs', desc: 'Sable doré, parasols colorés, cabanes en bois, poste de secours et eau turquoise.' },
  { id: 'tourisme_n2', quartierId: 'tourisme', niveau: 2, variante: null, label: 'Hôtel balnéaire', category: 'loisirs', desc: 'Hôtel blanc/corail à terrasses donnant sur une piscine turquoise, bar de plage et palmiers.' },
  { id: 'tourisme_n3', quartierId: 'tourisme', niveau: 3, variante: null, label: 'Grand resort côtier', category: 'loisirs', desc: 'Complexe d\'hôtels de luxe courbés blanc et corail, villa, marina et palmiers.' },
  { id: 'tourisme_luxe', quartierId: 'tourisme', niveau: 3, variante: 'luxe', label: 'Palace de luxe', category: 'loisirs', desc: 'Grand resort côtier complété d\'une tour palace blanche et or à piscine à débordement.' },
  { id: 'tourisme_camping', quartierId: 'tourisme', niveau: 1, variante: 'camping', label: 'Camping nature', category: 'loisirs', desc: 'Plage aménagée enrichie de tentes colorées sous les pins autour d\'un feu de camp.' },
  { id: 'tourisme_thalasso', quartierId: 'tourisme', niveau: 2, variante: 'thalasso', label: 'Centre thalasso', category: 'loisirs', desc: 'Hôtel balnéaire complété de dômes spa blancs et bleus entourés de bassins thermaux.' },
  { id: 'tourisme_marina', quartierId: 'tourisme', niveau: 2, variante: 'marina', label: 'Marina', category: 'loisirs', desc: 'Hôtel balnéaire bordé de pontons en bois sur eau turquoise, voiliers et capitainerie.' },
  { id: 'tourisme_digue', quartierId: 'tourisme', niveau: 2, variante: 'digue', label: 'Front de mer protégé', category: 'loisirs', desc: 'Hôtel balnéaire et promenade protégés des vagues par une digue blanche.' },

  // ── Spécial : Gouvernement (3) ─────────────────────────────────────────────
  { id: 'gouvernement_n1', quartierId: 'gouvernement', niveau: 1, variante: null, label: 'Mairie', category: 'special', desc: 'Bâtiment civique à colonnes, fronton, ailes annexes, parking et parvis arboré.' },
  { id: 'gouvernement_n2', quartierId: 'gouvernement', niveau: 2, variante: null, label: 'Capitole', category: 'special', desc: 'Grand édifice blanc symétrique coiffé d\'une coupole dorée et esplanade à fontaine.' },
  { id: 'gouvernement_n3', quartierId: 'gouvernement', niveau: 3, variante: null, label: 'Palais monumental', category: 'special', desc: 'Palais civique contemporain en pierre blanche à colonnade, coupole dorée, bassin miroir, drapeaux et cyprès symétriques.' },

  // ── Spécial : Diplomatique (3) ─────────────────────────────────────────────
  { id: 'diplomatique_n1', quartierId: 'diplomatique', niveau: 1, variante: null, label: 'Consulat', category: 'special', desc: 'Pavillon blanc élégant, guérite, drapeaux colorés et petit jardin clos.' },
  { id: 'diplomatique_n2', quartierId: 'diplomatique', niveau: 2, variante: null, label: 'Ambassade', category: 'special', desc: 'Double pavillon autour d\'une fontaine centrale, jardins et rangée de drapeaux.' },
  { id: 'diplomatique_n3', quartierId: 'diplomatique', niveau: 3, variante: null, label: 'Cité diplomatique', category: 'special', desc: 'Palais d\'honneur en arc, chancelleries latérales, jardins à la française et drapeaux.' },

  // ── Militaire : Base militaire (3) ─────────────────────────────────────────
  { id: 'militaire_n1', quartierId: 'militaire', niveau: 1, variante: null, label: 'Avant-poste militaire', category: 'militaire', desc: 'Caserne sobre, mirador d\'angle à radar (radar), véhicule et clôture périmétrique.' },
  { id: 'militaire_n2', quartierId: 'militaire', niveau: 2, variante: null, label: 'Base aérienne tactique', category: 'militaire', desc: 'Hangars blindés voûtés, antenne radar rotative (radar), dépôt carburant et héliport.' },
  { id: 'militaire_n3', quartierId: 'militaire', niveau: 3, variante: null, label: 'Complexe stratégique', category: 'militaire', desc: 'Radôme géant, radar rotatif (radar), hangar, piste de décollage et balisage discret.' },

  // ── Spécial : Spatioport (3) ───────────────────────────────────────────────
  { id: 'spatioport_n1', quartierId: 'spatioport', niveau: 1, variante: null, label: 'Rampe de lancement', category: 'special', desc: 'Pas de tir bétonné, petite fusée blanche, réservoirs et poste de contrôle.' },
  { id: 'spatioport_n2', quartierId: 'spatioport', niveau: 2, variante: null, label: 'Base spatiale', category: 'special', desc: 'Fusée à 2 boosters, tour treillis, réservoirs cryogéniques et hall d\'assemblage.' },
  { id: 'spatioport_n3', quartierId: 'spatioport', niveau: 3, variante: null, label: 'Spatioport moderne', category: 'special', desc: 'Pas de tir bétonné réaliste, portique treillis blanc, fusée rouge/blanche, bâtiment de contrôle à coupole vitrée et parabole radar.' },
];

const RIM_COLORS = {
  hopital: 0x5a9ea8,
  campus: 0x5f7aa6,
  securite: 0x8c5252,
  parc: 0x4aa8b8,
  reserve: 0x5c8c42,
  culte: 0xc9b48a,
  theatre: 0xa85f6b,
  divertissement: 0xb88f4c,
  tourisme: 0x5caac2,
  gouvernement: 0xc7a85d,
  diplomatique: 0x4f6d9e,
  militaire: 0x687358,
  spatioport: 0x6e7d8c,
};

export function createServicesLoisirs(kit) {
  const { THREE, PAL, colorize, makeBuilder, hexBase, makeRng } = kit;

  // ── Helpers géométriques partagés ──────────────────────────────────────────

  function wrap(name, soilCol, seed, opts, buildFn, baseOpts = {}) {
    const family = name.split('_')[0];
    const rimCol = RIM_COLORS[family] ?? PAL.wallCool;
    const root = new THREE.Group();
    root.name = name;
    if (opts?.includeBase !== false) {
      root.add(hexBase(soilCol, opts?.cliffHeight ?? 0.22, baseOpts));
    }
    // Bordure hexagonale pointy-top colorée + dalle de sol intérieure alignée
    const rimB = makeBuilder();
    rimB.hexRim(rimCol, null);
    rimB.cyl(0.856, 0.856, 0.022, 6, soilCol, { y: 0 }, 'soil');
    root.add(rimB.build(`${name}_rim`));

    // Contenu du quartier posé proprement sur la dalle (y = 0.022)
    const content = new THREE.Group();
    content.name = `${name}_contenu`;
    content.position.y = 0.022;
    const b = makeBuilder();
    const rng = makeRng(seed ?? opts?.seed ?? 1);
    buildFn(b, content, rng);
    content.add(b.build(`${name}_geo`));
    root.add(content);
    return root;
  }

  /** Compose un sous-ensemble (ex. quartier de base n1/n2/n3) sans décalage d'altitude. */
  function addSubGroup(parent, name, ox, oz, s, ry, buildFn) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(ox, 0, oz);
    if (s !== 1) g.scale.setScalar(s);
    if (ry) g.rotation.y = ry;
    const sb = makeBuilder();
    buildFn(sb, g);
    g.add(sb.build(`${name}_geo`));
    parent.add(g);
    return g;
  }

  /** Dôme hémisphérique lisse. */
  function dome(b, x, y, z, r, col, o = {}, matKey = 'solid') {
    const seg = o.seg ?? 16;
    const rings = o.rings ?? 8;
    const sy = o.sy ?? 0.85;
    const phiStart = o.phiStart ?? 0;
    const phiLen = o.phiLen ?? Math.PI * 2;
    const g = new THREE.SphereGeometry(r, seg, rings, phiStart, phiLen, 0, Math.PI * 0.5);
    if (sy !== 1) g.scale(1, sy, 1);
    if (o.ry) g.rotateY(o.ry);
    g.translate(x, y, z);
    b.add(matKey, colorize(g, col));
    return b;
  }

  /** Dôme géodésique vitré turquoise à nervures blanches. */
  function geodesicDome(b, x, y, z, r, glassCol = 0x5edbe8, frameCol = PAL.wallWhite, o = {}) {
    const sy = o.sy ?? 0.86;
    const g = new THREE.IcosahedronGeometry(r, o.detail ?? 2);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    const pos = nonIdx.attributes.position;
    const kept = [];
    for (let i = 0; i < pos.count; i += 3) {
      const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      if (cy >= -r * 0.08) {
        for (let k = 0; k < 3; k++) {
          kept.push(pos.getX(i + k), Math.max(0, pos.getY(i + k)) * sy, pos.getZ(i + k));
        }
      }
    }
    const domeGeo = new THREE.BufferGeometry();
    domeGeo.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
    domeGeo.computeVertexNormals();
    domeGeo.translate(x, y, z);
    b.add(o.matKey ?? 'glass', colorize(domeGeo, glassCol));

    b.torus(r * 0.99, 0.011, 5, 20, frameCol, { x, y: y + 0.01, z, rx: Math.PI / 2 });
    b.torus(r * 0.78, 0.008, 4, 18, frameCol, { x, y: y + r * sy * 0.62, z, rx: Math.PI / 2 });
    b.torus(r * 0.44, 0.007, 4, 14, frameCol, { x, y: y + r * sy * 0.89, z, rx: Math.PI / 2 });
    const ribs = o.ribs ?? 6;
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * Math.PI;
      const rg = new THREE.TorusGeometry(r * 1.002, 0.008, 4, 16, Math.PI);
      rg.scale(1, sy, 1);
      rg.rotateY(a);
      rg.translate(x, y, z);
      b.add('solid', colorize(rg, frameCol));
    }
    b.cyl(r * 0.09, r * 0.12, 0.02, 8, frameCol, { x, y: y + r * sy * 0.96, z });
    return b;
  }

  /** Croix rouge médicale (façade ou toit). */
  function redCross(b, x, y, z, s = 0.09, o = {}) {
    const ry = o.ry ?? 0;
    const rx = o.rx ?? 0;
    const d = o.depth ?? 0.018;
    const matKey = o.matKey ?? 'neonRed';
    const col = o.col ?? PAL.neonRed;
    b.box(s, s * 0.3, d, col, { x, y, z, ry, rx, centerY: true }, matKey);
    b.box(s * 0.3, s, d, col, { x, y, z, ry, rx, centerY: true }, matKey);
    return b;
  }

  /** Héliport circulaire avec marquage H et balises discrètes. */
  function helipad(b, x, y, z, r = 0.17, o = {}) {
    const padCol = o.padCol ?? PAL.asphalt;
    const ringCol = o.ringCol ?? PAL.indYellow;
    const beaconMat = o.beaconMat ?? 'neonOrange';
    const beaconCol = o.beaconCol ?? PAL.neonOrange;
    b.cyl(r, r * 1.04, 0.016, 20, padCol, { x, y, z });
    b.torus(r * 0.82, 0.007, 4, 20, ringCol, { x, y: y + 0.018, z, rx: Math.PI / 2 });
    const hs = r * 0.56;
    b.box(r * 0.1, 0.006, hs, PAL.wallWhite, { x: x - r * 0.22, y: y + 0.016, z });
    b.box(r * 0.1, 0.006, hs, PAL.wallWhite, { x: x + r * 0.22, y: y + 0.016, z });
    b.box(r * 0.44, 0.006, r * 0.1, PAL.wallWhite, { x, y: y + 0.016, z });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      b.ball(0.01, beaconCol, { x: x + Math.cos(a) * r * 0.94, y: y + 0.02, z: z + Math.sin(a) * r * 0.94, detail: 0 }, beaconMat);
    }
    return b;
  }

  /** Bâtiment courbé (arc d'extrusion propre). */
  function curvedWing(b, cx, cz, rIn, rOut, h, a0, a1, col, o = {}, matKey = 'solid') {
    const y = o.y ?? 0;
    const shape = new THREE.Shape();
    const segs = o.segs ?? 16;
    shape.absarc(0, 0, rOut, a0, a1, false);
    shape.absarc(0, 0, rIn, a1, a0, true);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: segs });
    g.rotateX(-Math.PI / 2);
    g.translate(cx, y, cz);
    b.add(matKey, colorize(g, col));
    if (o.capCol !== undefined) {
      const cap = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false, curveSegments: segs });
      cap.rotateX(-Math.PI / 2);
      cap.translate(cx, y + h, cz);
      b.add('solid', colorize(cap, o.capCol));
    }
    if (o.stripeCol !== undefined) {
      const rMid = rOut + 0.004;
      const rows = o.stripeRows ?? Math.max(1, Math.floor(h / 0.11));
      for (let r = 0; r < rows; r++) {
        const sy = y + ((r + 0.55) / rows) * h * 0.86;
        const stShape = new THREE.Shape();
        stShape.absarc(0, 0, rMid + 0.003, a0 + 0.04, a1 - 0.04, false);
        stShape.absarc(0, 0, rOut - 0.002, a1 - 0.04, a0 + 0.04, true);
        stShape.closePath();
        const sg = new THREE.ExtrudeGeometry(stShape, { depth: 0.028, bevelEnabled: false, curveSegments: segs });
        sg.rotateX(-Math.PI / 2);
        sg.translate(cx, sy, cz);
        b.add(o.stripeMat ?? 'winWarm', colorize(sg, o.stripeCol));
      }
    }
    return b;
  }

  /** Toboggan spiralé lisse via TubeGeometry. */
  function spiralSlide(b, x, z, h, r, col, o = {}) {
    const y0 = o.y ?? 0;
    const turns = o.turns ?? 1.45;
    const startA = o.startA ?? 0;
    const dir = o.dir ?? 1;
    const pts = [];
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = startA + dir * t * Math.PI * 2 * turns;
      const rr = r * (0.45 + 0.55 * t);
      const yy = y0 + h * (1 - t * t * 0.35 - t * 0.65) + 0.02;
      pts.push(new THREE.Vector3(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 28, o.tubeR ?? 0.026, 8, false);
    b.add(o.matKey ?? 'solid', colorize(g, col));
    return b;
  }

  /** Rangée de colonnes néoclassiques. */
  function columnRow(b, x, z, count, span, h, r = 0.015, col = PAL.wallWhite, y = 0, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = 0; i < count; i++) {
      const lx = count === 1 ? 0 : (-0.5 + i / (count - 1)) * span;
      b.cyl(r * 0.88, r, h, 8, col, { x: x + lx * cs, y, z: z - lx * sn });
    }
    return b;
  }

  /** Fontaine monumentale à vasques blanches et eau turquoise. */
  function fountain(b, x, z, r = 0.16, y = 0, warmGlow = false) {
    b.cyl(r, r * 1.06, 0.04, 14, PAL.wallWhite, { x, y, z });
    b.cyl(r * 0.86, r * 0.86, 0.032, 14, PAL.waterPool, { x, y: y + 0.018, z }, 'water');
    b.cyl(r * 0.18, r * 0.25, 0.09, 10, PAL.wallWhite, { x, y: y + 0.02, z });
    b.cyl(r * 0.42, r * 0.18, 0.032, 12, PAL.wallWhite, { x, y: y + 0.1, z });
    b.cyl(r * 0.34, r * 0.34, 0.018, 12, PAL.waterPool, { x, y: y + 0.12, z }, 'water');
    b.cone(0.022, 0.072, 8, 0xd8f8ff, { x, y: y + 0.13, z }, 'water');
    if (warmGlow) {
      b.torus(r * 0.94, 0.007, 4, 18, PAL.roofGold, { x, y: y + 0.04, z, rx: Math.PI / 2 }, 'metal');
    }
    return b;
  }

  /** Drapeau coloré sur mât. */
  function flag(b, x, z, col, h = 0.22, ry = 0, y = 0) {
    b.cyl(0.004, 0.006, h, 5, PAL.wallWhite, { x, y, z }, 'metal');
    b.box(0.085, 0.052, 0.006, col, {
      x: x + Math.cos(ry) * 0.044,
      y: y + h - 0.058,
      z: z - Math.sin(ry) * 0.044,
      ry,
    }, 'doubleSide');
    return b;
  }

  /** Lampadaire urbain sobre à globe chaud. */
  function lampPost(b, x, z, h = 0.14, y = 0) {
    b.cyl(0.005, 0.008, h, 5, PAL.indDark, { x, y, z }, 'metal');
    b.ball(0.014, PAL.windowWarm, { x, y: y + h + 0.01, z, detail: 0 }, 'winWarm');
    return b;
  }

  /** Banc public bois et fonte. */
  function bench(b, x, z, ry = 0, y = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.box(0.082, 0.01, 0.028, PAL.wood, { x, y: y + 0.016, z, ry });
    b.box(0.082, 0.018, 0.007, PAL.woodDark, { x: x + sn * 0.011, y: y + 0.024, z: z - cs * 0.011, ry });
    for (const sx of [-0.03, 0.03]) {
      b.box(0.008, 0.016, 0.026, PAL.indDark, { x: x + sx * cs, y, z: z - sx * sn, ry }, 'metal');
    }
    return b;
  }

  /** Buisson rond feuillu. */
  function bush(b, x, z, s = 1, col = PAL.grassPark, y = 0) {
    b.ball(0.036 * s, col, { x, y: y + 0.026 * s, z, detail: 0, sy: 0.78 }, 'foliage');
    b.ball(0.024 * s, PAL.grassBright, { x: x + 0.022 * s, y: y + 0.02 * s, z: z + 0.01 * s, detail: 0, sy: 0.75 }, 'foliage');
    return b;
  }

  /** Jardinière ronde en pierre claire. */
  function planter(b, x, z, r = 0.048, col = PAL.blossomPink, y = 0) {
    b.cyl(r, r * 1.06, 0.024, 8, PAL.wallWhite, { x, y, z });
    b.ball(r * 0.74, PAL.grassPark, { x, y: y + 0.028, z, detail: 0, sy: 0.65 }, 'foliage');
    b.ball(r * 0.42, col, { x: x + r * 0.16, y: y + 0.042, z: z - r * 0.12, detail: 0 }, 'foliage');
    return b;
  }

  /** Petite voiture civile garée (city-builder miniature). */
  function car(b, x, z, ry = 0, col = PAL.roofBlue, y = 0, s = 1) {
    const l = 0.095 * s, w = 0.046 * s, h = 0.024 * s;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.box(w, h, l, col, { x, y: y + 0.009 * s, z, ry });
    b.box(w * 0.84, 0.02 * s, l * 0.52, PAL.wallWhite, { x, y: y + 0.009 * s + h, z, ry });
    b.box(w * 0.86, 0.014 * s, l * 0.48, PAL.windowCool, { x, y: y + 0.011 * s + h, z, ry }, 'glass');
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * w * 0.46, lz = sz * l * 0.28;
        b.cyl(0.01 * s, 0.01 * s, 0.009 * s, 6, PAL.indDark, {
          x: x + lx * cs + lz * sn, y: y + 0.01 * s, z: z - lx * sn + lz * cs, rz: Math.PI / 2, ry, centerY: true,
        });
      }
    }
    return b;
  }

  /** Aire de stationnement avec lignes blanches et voitures garées. */
  function parkingBay(b, x, z, count = 3, ry = 0, y = 0, colors = [PAL.roofBlue, PAL.wallCream, PAL.roofRed, PAL.roofTerracotta]) {
    const step = 0.088;
    const totalW = count * step + 0.04;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.box(totalW, 0.007, 0.14, PAL.asphalt, { x, y, z, ry });
    for (let i = 0; i <= count; i++) {
      const lx = -totalW * 0.5 + 0.02 + i * step;
      b.box(0.007, 0.008, 0.12, PAL.roadLine, { x: x + lx * cs, y, z: z - lx * sn, ry });
    }
    for (let i = 0; i < count; i++) {
      const lx = -totalW * 0.5 + 0.02 + (i + 0.5) * step;
      car(b, x + lx * cs, z - lx * sn, ry, colors[i % colors.length], y + 0.006, 0.86);
    }
    return b;
  }

  /** Guérite / poste d'entrée compact avec auvent. */
  function gatehouse(b, x, z, roofCol = PAL.roofSlate, ry = 0, y = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.box(0.085, 0.088, 0.075, PAL.wallWhite, { x, y, z, ry });
    b.box(0.062, 0.036, 0.012, PAL.windowCool, { x: x + sn * 0.038, y: y + 0.038, z: z + cs * 0.038, ry }, 'glass');
    b.box(0.102, 0.018, 0.095, roofCol, { x, y: y + 0.088, z, ry });
    return b;
  }

  /** Pavillon annexe compact à toit plat ou en pente. */
  function pavilion(b, x, z, w, h, d, roofCol, o = {}) {
    const y = o.y ?? 0, ry = o.ry ?? 0;
    b.box(w, h, d, o.wall ?? PAL.wallWhite, { x, y, z, ry });
    if (o.gable) {
      b.gable(w + 0.02, o.roofH ?? 0.06, d + 0.02, roofCol, { x, y: y + h, z, ry });
    } else {
      b.box(w + 0.018, 0.02, d + 0.018, roofCol, { x, y: y + h, z, ry });
    }
    b.windows(w, h * 0.78, d, Math.max(1, Math.round(w / 0.09)), Math.max(1, Math.round(h / 0.11)), { x, y: y + 0.02, z, ry }, PAL.windowCool, o.winMat ?? 'glass');
    return b;
  }

  /** Parasol de plage / piscine. */
  function parasol(b, x, z, col = PAL.roofRed, s = 1, y = 0) {
    b.cyl(0.004 * s, 0.005 * s, 0.1 * s, 5, PAL.wood, { x, y, z });
    b.cone(0.072 * s, 0.036 * s, 6, col, { x, y: y + 0.085 * s, z }, 'doubleSide');
    return b;
  }

  /** Transat blanc. */
  function lounger(b, x, z, ry = 0, col = PAL.wallWhite, y = 0) {
    b.box(0.034, 0.012, 0.078, col, { x, y, z, ry });
    b.box(0.032, 0.022, 0.024, col, {
      x: x - Math.sin(ry) * 0.025,
      y: y + 0.008,
      z: z - Math.cos(ry) * 0.025,
      ry, rx: 0.45,
    });
    return b;
  }

  /** Parterre fleuri / massif taillé. */
  function flowerBed(b, x, z, w, d, col = PAL.blossomPink, y = 0, ry = 0) {
    b.box(w, 0.022, d, PAL.grassPark, { x, y, z, ry });
    const nx = Math.max(2, Math.round(w / 0.05));
    const nz = Math.max(1, Math.round(d / 0.05));
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const lx = (-0.36 + (i / Math.max(1, nx - 1)) * 0.72) * w;
        const lz = nz === 1 ? 0 : (-0.32 + (j / (nz - 1)) * 0.64) * d;
        b.ball(0.016, col, { x: x + lx * cs + lz * sn, y: y + 0.028, z: z - lx * sn + lz * cs, detail: 0 }, 'foliage');
      }
    }
    return b;
  }

  /** Haie taillée. */
  function hedge(b, x, z, w, h, d, col = PAL.grassPark, y = 0, ry = 0) {
    b.box(w, h, d, col, { x, y, z, ry }, 'foliage');
    return b;
  }

  /** Cyprès méditerranéen élancé. */
  function cypress(b, x, z, s = 1, y = 0) {
    b.cyl(0.01 * s, 0.014 * s, 0.07 * s, 5, PAL.bark, { x, y, z });
    b.cone(0.052 * s, 0.34 * s, 7, PAL.foliagePine, { x, y: y + 0.05 * s, z }, 'foliage');
    b.ball(0.036 * s, 0x3f5b34, { x, y: y + 0.14 * s, z, detail: 1, sy: 1.55 }, 'foliage');
    return b;
  }

  /** Voilier blanc sur l'eau. */
  function sailboat(b, x, z, ry = 0, s = 1, sailCol = PAL.wallWhite, y = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.box(0.055 * s, 0.024 * s, 0.14 * s, PAL.wallWhite, { x, y, z, ry });
    b.cone(0.028 * s, 0.055 * s, 4, PAL.wallWhite, {
      x: x + sn * 0.095 * s, y: y + 0.012 * s, z: z + cs * 0.095 * s, rx: Math.PI / 2, ry, centerY: true,
    });
    b.box(0.044 * s, 0.008 * s, 0.06 * s, PAL.roofBlue, { x, y: y + 0.024 * s, z, ry });
    b.cyl(0.003 * s, 0.004 * s, 0.16 * s, 5, PAL.wallCool, { x, y: y + 0.02 * s, z }, 'metal');
    const g = new THREE.BufferGeometry();
    const pos = [0, 0.045 * s, 0, 0, 0.175 * s, 0, 0, 0.052 * s, -0.095 * s];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    b.add('doubleSide', colorize(g, sailCol));
    return b;
  }

  /** Petit véhicule d'urgence / police / pompiers. */
  function vehicle(b, x, z, ry, bodyCol, accentCol, lightMat = 'neonRed', lightCol = PAL.neonRed, scale = 1, y = 0) {
    const l = 0.11 * scale, w = 0.052 * scale, h = 0.04 * scale;
    b.box(w, h, l, bodyCol, { x, y: y + 0.012 * scale, z, ry });
    b.box(w * 0.92, h * 0.42, l * 0.96, accentCol, { x, y: y + 0.016 * scale, z, ry });
    b.box(w * 0.86, h * 0.45, l * 0.34, PAL.wallCool, {
      x: x + Math.sin(ry) * l * 0.24, y: y + h * 0.92, z: z + Math.cos(ry) * l * 0.24, ry,
    }, 'glass');
    b.box(w * 0.6, 0.012 * scale, 0.016 * scale, lightCol, {
      x, y: y + h + 0.014 * scale, z, ry,
    }, lightMat);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * w * 0.46, lz = sz * l * 0.3;
        b.cyl(0.013 * scale, 0.013 * scale, 0.012 * scale, 8, PAL.indDark, {
          x: x + lx * cs + lz * sn, y: y + 0.013 * scale, z: z - lx * sn + lz * cs, rz: Math.PI / 2, ry, centerY: true,
        });
      }
    }
    return b;
  }

  /** Hélicoptère stylisé avec patins et jambes de liaison solidement posés. */
  function helicopter(b, x, y, z, ry = 0, s = 1, bodyCol = PAL.wallWhite, accentCol = PAL.roofRed) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.box(0.055 * s, 0.042 * s, 0.115 * s, bodyCol, { x, y: y + 0.02 * s, z, ry });
    b.box(0.05 * s, 0.018 * s, 0.045 * s, PAL.windowCool, {
      x: x + sn * 0.04 * s, y: y + 0.036 * s, z: z + cs * 0.04 * s, ry,
    }, 'glass');
    b.box(0.058 * s, 0.012 * s, 0.095 * s, accentCol, { x, y: y + 0.032 * s, z, ry });
    b.box(0.016 * s, 0.016 * s, 0.11 * s, bodyCol, {
      x: x - sn * 0.095 * s, y: y + 0.038 * s, z: z - cs * 0.095 * s, ry,
    });
    b.box(0.01 * s, 0.04 * s, 0.028 * s, accentCol, {
      x: x - sn * 0.14 * s, y: y + 0.042 * s, z: z - cs * 0.14 * s, ry,
    });
    for (const side of [-1, 1]) {
      const lx = side * 0.032 * s;
      const ux = side * 0.02 * s;
      b.box(0.008 * s, 0.006 * s, 0.11 * s, PAL.indDark, {
        x: x + lx * cs, y, z: z - lx * sn, ry,
      }, 'metal');
      for (const lz of [-0.032 * s, 0.032 * s]) {
        b.rod(
          x + lx * cs + lz * sn, y + 0.004 * s, z - lx * sn + lz * cs,
          x + ux * cs + lz * sn, y + 0.026 * s, z - ux * sn + lz * cs,
          0.003 * s, 0.003 * s, PAL.indDark, {}, 'metal'
        );
      }
    }
    b.cyl(0.006 * s, 0.008 * s, 0.028 * s, 6, PAL.indDark, { x, y: y + 0.06 * s, z }, 'metal');
    b.box(0.22 * s, 0.005 * s, 0.012 * s, PAL.indDark, { x, y: y + 0.088 * s, z, ry: ry + 0.3 }, 'metal');
    b.box(0.012 * s, 0.005 * s, 0.22 * s, PAL.indDark, { x, y: y + 0.088 * s, z, ry: ry + 0.3 }, 'metal');
    return b;
  }

  /** Fusée spatiale blanche à détails sombres, ailerons et boosters optionnels. */
  function rocket(b, x, y, z, s = 1, o = {}) {
    const h = 0.72 * s;
    const r = 0.056 * s;
    b.cyl(r * 0.65, r * 0.82, 0.055 * s, 10, PAL.indDark, { x, y, z }, 'metal');
    b.cyl(r, r, h * 0.68, 12, PAL.wallWhite, { x, y: y + 0.055 * s, z });
    b.cyl(r * 1.01, r * 1.01, 0.045 * s, 12, PAL.indDark, { x, y: y + h * 0.28, z });
    b.cyl(r * 1.01, r * 1.01, 0.032 * s, 12, o.stripeCol ?? PAL.roofRed, { x, y: y + h * 0.56, z });
    b.cyl(r * 0.88, r, h * 0.2, 12, PAL.wallWhite, { x, y: y + h * 0.73, z });
    b.cone(r * 0.88, h * 0.28, 12, PAL.wallWhite, { x, y: y + h * 0.93, z });
    b.cone(r * 0.22, 0.09 * s, 6, PAL.indSteel, { x, y: y + h * 1.18, z }, 'metal');
    const fins = o.fins ?? 4;
    for (let i = 0; i < fins; i++) {
      const a = (i / fins) * Math.PI * 2;
      b.box(0.012 * s, 0.14 * s, 0.095 * s, o.finCol ?? PAL.indDark, {
        x: x + Math.sin(a) * r * 1.25,
        y: y + 0.05 * s,
        z: z + Math.cos(a) * r * 1.25,
        ry: a,
      }, 'metal');
    }
    const boosters = o.boosters ?? 0;
    for (let i = 0; i < boosters; i++) {
      const a = (i / boosters) * Math.PI * 2;
      const bx = x + Math.cos(a) * r * 1.68;
      const bz = z + Math.sin(a) * r * 1.68;
      b.cyl(r * 0.44, r * 0.5, 0.04 * s, 8, PAL.indDark, { x: bx, y: y + 0.01 * s, z: bz }, 'metal');
      b.cyl(r * 0.44, r * 0.44, h * 0.52, 10, PAL.wallWhite, { x: bx, y: y + 0.05 * s, z: bz });
      b.cone(r * 0.44, h * 0.14, 10, o.stripeCol ?? PAL.indOrange, { x: bx, y: y + h * 0.57, z: bz });
    }
    return b;
  }

  /** Tente de camping triangulaire colorée. */
  function tent(b, x, z, col, s = 1, ry = 0, y = 0) {
    b.gable(0.11 * s, 0.085 * s, 0.13 * s, col, { x, y, z, ry });
    b.box(0.045 * s, 0.05 * s, 0.01 * s, PAL.wallDark, {
      x: x + Math.sin(ry) * 0.064 * s, y, z: z + Math.cos(ry) * 0.064 * s, ry,
    });
    return b;
  }

  /** Sous-groupe radar animable (nommé 'radar', tourne autour de Y). */
  function createRadar(s = 1) {
    const g = new THREE.Group();
    g.name = 'radar';
    const b = makeBuilder();
    b.cyl(0.028 * s, 0.036 * s, 0.06 * s, 8, PAL.indSteel, { x: 0, y: 0, z: 0 }, 'metal');
    b.box(0.16 * s, 0.045 * s, 0.024 * s, PAL.wallWhite, { x: 0, y: 0.06 * s, z: 0.02 * s, rx: -0.25 }, 'metal');
    b.box(0.18 * s, 0.01 * s, 0.012 * s, PAL.indOrange, { x: 0, y: 0.085 * s, z: 0.025 * s }, 'metal');
    b.rod(0, 0.075 * s, 0.02 * s, 0, 0.08 * s, 0.085 * s, 0.006 * s, 0.004 * s, PAL.indDark, {}, 'metal');
    b.ball(0.01 * s, PAL.neonRed, { x: 0, y: 0.112 * s, z: 0.02 * s, detail: 0 }, 'neonRed');
    g.add(b.build('radar_mesh'));
    return g;
  }

  /** Sous-groupe Grande Roue animable (nommé 'roue', tourne autour de Z). */
  function createFerrisWheel(r = 0.27) {
    const g = new THREE.Group();
    g.name = 'roue';
    const b = makeBuilder();
    b.torus(r, 0.014, 6, 28, PAL.wallWhite, { x: 0, y: 0, z: 0.028 });
    b.torus(r, 0.014, 6, 28, PAL.wallWhite, { x: 0, y: 0, z: -0.028 });
    b.torus(r * 0.96, 0.008, 4, 24, PAL.roofGold, { x: 0, y: 0, z: 0.036 }, 'metal');
    b.torus(r * 0.96, 0.008, 4, 24, PAL.roofRed, { x: 0, y: 0, z: -0.036 });
    b.cyl(0.038, 0.038, 0.09, 10, PAL.roofBurgundy, { x: 0, y: 0, z: 0, rx: Math.PI / 2, centerY: true });
    const cabCols = [PAL.roofRed, PAL.roofBlue, PAL.roofGold, PAL.roofTerracotta, PAL.ecoGreen, PAL.indOrange];
    const spokes = 12;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const gx = Math.cos(a) * r;
      const gy = Math.sin(a) * r;
      b.rod(0, 0, 0.028, gx, gy, 0.028, 0.004, 0.004, PAL.wallCool, {}, 'metal');
      b.rod(0, 0, -0.028, gx, gy, -0.028, 0.004, 0.004, PAL.wallCool, {}, 'metal');
      b.rod(gx, gy, -0.032, gx, gy, 0.032, 0.005, 0.005, PAL.indSteel, {}, 'metal');
      b.box(0.044, 0.046, 0.044, cabCols[i % cabCols.length], { x: gx, y: gy, z: 0, centerY: true });
    }
    g.add(b.build('roue_mesh'));
    return g;
  }

  /** Tour en treillis métal pour spatioport / antennes. */
  function latticeTower(b, x, z, h, w = 0.09, col = PAL.roofRed, y = 0) {
    const hw = w * 0.5;
    const levels = Math.max(3, Math.round(h / 0.14));
    const corners = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]];
    for (const [cx, cz] of corners) {
      b.rod(x + cx, y, z + cz, x + cx * 0.78, y + h, z + cz * 0.78, 0.009, 0.007, col, {}, 'metal');
    }
    for (let l = 1; l <= levels; l++) {
      const t = l / levels;
      const t0 = (l - 1) / levels;
      const yy = y + h * t;
      const y0 = y + h * t0;
      const s = 1 - t * 0.22;
      const s0 = 1 - t0 * 0.22;
      for (let i = 0; i < 4; i++) {
        const [a0, a1] = corners[i];
        const [c0, c1] = corners[(i + 1) % 4];
        b.rod(x + a0 * s, yy, z + a1 * s, x + c0 * s, yy, z + c1 * s, 0.006, 0.006, col, {}, 'metal');
        b.rod(x + a0 * s0, y0, z + a1 * s0, x + c0 * s, yy, z + c1 * s, 0.0045, 0.0045, col, {}, 'metal');
      }
    }
    return b;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  1. HÔPITAL (7)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildHopitalN1(seed, opts) {
    return wrap('hopital_n1', PAL.grassPark, seed, opts, (b) => {
      b.cyl(0.68, 0.72, 0.012, 6, PAL.wallCream, { x: 0, y: 0, z: 0.02 });
      // Clinique blanche en T + annexe pharmacie
      b.box(0.54, 0.22, 0.26, PAL.wallWhite, { x: -0.04, y: 0.01, z: -0.08 });
      b.box(0.56, 0.022, 0.28, 0x5a9ea8, { x: -0.04, y: 0.23, z: -0.08 });
      b.windows(0.54, 0.19, 0.26, 4, 2, { x: -0.04, y: 0.02, z: -0.08 }, PAL.windowCool, 'glass');
      b.box(0.14, 0.032, 0.12, PAL.wallCool, { x: -0.18, y: 0.252, z: -0.1 });
      // Annexe pharmacie latérale
      pavilion(b, 0.34, -0.04, 0.18, 0.15, 0.22, 0x5a9ea8, { y: 0.01 });
      // Entrée + auvent rouge + croix rouge
      b.box(0.22, 0.14, 0.12, PAL.wallWhite, { x: -0.04, y: 0.01, z: 0.1 });
      b.box(0.25, 0.02, 0.15, PAL.roofRed, { x: -0.04, y: 0.15, z: 0.11 });
      redCross(b, -0.04, 0.295, 0.055, 0.095);
      // Voie & parking 2 voitures
      b.box(0.16, 0.008, 0.24, PAL.asphalt, { x: -0.04, y: 0.012, z: 0.3 });
      parkingBay(b, 0.26, 0.34, 2, 0, 0.012, [PAL.wallWhite, PAL.roofBlue]);
      vehicle(b, -0.24, 0.32, 0.2, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.85, 0.012);
      gatehouse(b, -0.38, 0.22, 0x5a9ea8, 0, 0.012);
      // Végétation & mobilier
      b.tree(-0.48, 0.02, 0.92, PAL.foliageOlive, { y: 0.01 });
      b.tree(0.48, 0.18, 0.84, PAL.blossomPink, { y: 0.01 });
      b.tree(-0.36, -0.36, 0.88, PAL.grassBright, { y: 0.01 });
      b.tree(0.26, -0.36, 0.82, PAL.foliageOlive, { y: 0.01 });
      hedge(b, -0.26, 0.44, 0.2, 0.04, 0.048, PAL.grassPark, 0.01);
      bench(b, -0.2, 0.14, 0, 0.012);
      lampPost(b, -0.14, 0.24, 0.13, 0.012);
      lampPost(b, 0.06, 0.24, 0.13, 0.012);
    });
  }

  function addHopitalN2Content(b) {
    b.box(0.98, 0.014, 0.88, PAL.wallCream, { x: 0, y: 0, z: 0 });
    // Aile centrale + 2 ailes latérales + annexe arrière
    b.box(0.68, 0.36, 0.26, PAL.wallWhite, { x: 0, y: 0.01, z: -0.12 });
    b.box(0.7, 0.026, 0.28, 0x5a9ea8, { x: 0, y: 0.37, z: -0.12 });
    b.windows(0.68, 0.31, 0.26, 5, 3, { x: 0, y: 0.03, z: -0.12 }, PAL.windowCool, 'glass');
    // Unités techniques & panneaux solaires en toiture
    b.box(0.14, 0.04, 0.12, PAL.wallCool, { x: -0.22, y: 0.396, z: -0.14 });
    b.box(0.16, 0.01, 0.14, PAL.solarBlue, { x: 0.2, y: 0.415, z: -0.13, rx: 0.24, centerY: true }, 'metal');
    // Ailes latérales
    b.box(0.22, 0.26, 0.34, PAL.wallWhite, { x: -0.28, y: 0.01, z: 0.12 });
    b.box(0.22, 0.26, 0.34, PAL.wallWhite, { x: 0.28, y: 0.01, z: 0.12 });
    b.box(0.24, 0.022, 0.36, PAL.wallCool, { x: -0.28, y: 0.27, z: 0.12 });
    b.box(0.24, 0.022, 0.36, PAL.wallCool, { x: 0.28, y: 0.27, z: 0.12 });
    b.windows(0.22, 0.2, 0.34, 2, 2, { x: -0.28, y: 0.03, z: 0.12 }, PAL.windowCool, 'glass');
    b.windows(0.22, 0.2, 0.34, 2, 2, { x: 0.28, y: 0.03, z: 0.12 }, PAL.windowCool, 'glass');
    // Hall d'accueil vitré
    b.box(0.32, 0.18, 0.18, PAL.windowCool, { x: 0, y: 0.01, z: 0.11 }, 'glass');
    b.box(0.36, 0.024, 0.22, PAL.wallWhite, { x: 0, y: 0.19, z: 0.13 });
    // Croix rouge façade et toit
    redCross(b, 0, 0.44, 0.018, 0.14);
    redCross(b, 0, 0.405, -0.12, 0.12, { rx: -Math.PI / 2 });
    // Voie ambulance + ambulances + parking visiteurs
    b.box(0.68, 0.008, 0.16, PAL.asphalt, { x: 0, y: 0.012, z: 0.39 });
    vehicle(b, -0.14, 0.39, Math.PI / 2, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.9, 0.016);
    vehicle(b, 0.16, 0.39, -Math.PI / 2, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.9, 0.016);
    parkingBay(b, 0.0, -0.37, 3, 0, 0.014);
    // Pavillon logistique & guérite
    pavilion(b, -0.44, -0.32, 0.16, 0.14, 0.14, PAL.wallCool, { y: 0.01 });
    gatehouse(b, 0.42, 0.36, 0x5a9ea8, 0, 0.012);
    // Verdure, bancs & lampadaires
    b.tree(-0.52, -0.14, 0.88, PAL.grassBright, { y: 0.01 });
    b.tree(0.52, -0.14, 0.88, PAL.foliageOlive, { y: 0.01 });
    b.tree(0.46, -0.34, 0.78, PAL.blossomPink, { y: 0.01 });
    hedge(b, -0.42, 0.38, 0.12, 0.036, 0.045, PAL.grassPark, 0.012);
    planter(b, -0.12, 0.25, 0.042, PAL.blossomPink, 0.014);
    planter(b, 0.12, 0.25, 0.042, PAL.blossomPink, 0.014);
    bench(b, 0, 0.27, 0, 0.014);
    lampPost(b, -0.32, 0.31, 0.13, 0.014);
    lampPost(b, 0.32, 0.31, 0.13, 0.014);
  }

  function buildHopitalN2(seed, opts) {
    return wrap('hopital_n2', PAL.concrete, seed, opts, (b) => {
      addHopitalN2Content(b);
    });
  }

  function addHopitalN3Content(b) {
    b.cyl(0.8, 0.82, 0.012, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
    // Tour principale courbée
    curvedWing(b, 0, 0.04, 0.14, 0.44, 0.56, Math.PI * 0.15, Math.PI * 0.85, PAL.wallWhite, {
      capCol: PAL.wallCool, stripeCol: PAL.windowCool, stripeMat: 'glass', stripeRows: 4,
    });
    // Bloc central haut + héliport + hélicoptère aux patins posés
    b.box(0.44, 0.64, 0.36, PAL.wallWhite, { x: 0, y: 0.01, z: -0.02 });
    b.box(0.46, 0.03, 0.38, PAL.wallCool, { x: 0, y: 0.65, z: -0.02 });
    b.windows(0.44, 0.54, 0.36, 4, 5, { x: 0, y: 0.04, z: -0.02 }, PAL.windowCool, 'glass');
    b.box(0.452, 0.018, 0.372, 0x5a9ea8, { x: 0, y: 0.625, z: -0.02 });
    helipad(b, 0, 0.68, -0.02, 0.17);
    helicopter(b, 0, 0.696, -0.02, 0.65, 0.88, PAL.wallWhite, PAL.roofRed);
    // Deux ailes basses modernes
    b.box(0.24, 0.32, 0.44, PAL.wallWhite, { x: -0.34, y: 0.01, z: 0.08 });
    b.box(0.24, 0.32, 0.44, PAL.wallWhite, { x: 0.34, y: 0.01, z: 0.08 });
    b.box(0.26, 0.022, 0.46, 0x5a9ea8, { x: -0.34, y: 0.33, z: 0.08 });
    b.box(0.26, 0.022, 0.46, 0x5a9ea8, { x: 0.34, y: 0.33, z: 0.08 });
    b.windows(0.24, 0.26, 0.44, 2, 3, { x: -0.34, y: 0.03, z: 0.08 }, PAL.windowCool, 'glass');
    b.windows(0.24, 0.26, 0.44, 2, 3, { x: 0.34, y: 0.03, z: 0.08 }, PAL.windowCool, 'glass');
    // Pavillon consultations externes + parking arrière
    pavilion(b, -0.46, -0.26, 0.2, 0.2, 0.18, PAL.wallCool, { y: 0.01 });
    pavilion(b, 0.46, -0.26, 0.2, 0.2, 0.18, PAL.wallCool, { y: 0.01 });
    // Croix rouge façade & marquise d'accueil
    redCross(b, 0, 0.48, 0.168, 0.18);
    b.box(0.32, 0.08, 0.16, PAL.wallWhite, { x: 0, y: 0.01, z: 0.24 });
    b.box(0.36, 0.022, 0.2, PAL.roofRed, { x: 0, y: 0.09, z: 0.25 });
    // Voie d'accès + ambulances + mini-fontaine
    b.box(0.76, 0.008, 0.15, PAL.asphalt, { x: 0, y: 0.012, z: 0.42 });
    vehicle(b, -0.2, 0.42, Math.PI / 2, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.88, 0.016);
    vehicle(b, 0.2, 0.42, -Math.PI / 2, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.88, 0.016);
    fountain(b, 0, 0.56, 0.095, 0.012, false);
    // Verdure & mobilier
    b.tree(-0.56, 0.12, 0.86, PAL.grassBright, { y: 0.012 });
    b.tree(0.56, 0.12, 0.86, PAL.foliageOlive, { y: 0.012 });
    b.palm(-0.34, 0.54, 0.72, { y: 0.012 });
    b.palm(0.34, 0.54, 0.72, { y: 0.012 });
    b.tree(-0.2, 0.62, 0.72, PAL.blossomPink, { y: 0.012 });
    b.tree(0.2, 0.62, 0.72, PAL.blossomPink, { y: 0.012 });
    bench(b, -0.15, 0.55, 0.4, 0.012);
    bench(b, 0.15, 0.55, -0.4, 0.012);
    lampPost(b, -0.4, 0.36, 0.14, 0.012);
    lampPost(b, 0.4, 0.36, 0.14, 0.012);
  }

  function buildHopitalN3(seed, opts) {
    return wrap('hopital_n3', PAL.concrete, seed, opts, (b) => {
      addHopitalN3Content(b);
    });
  }

  function buildHopitalUrgences(seed, opts) {
    return wrap('hopital_urgences', PAL.asphalt, seed, opts, (b, content) => {
      // Base hôpital régional conservée dans le secteur nord-ouest
      addSubGroup(content, 'base_hopital_n2', -0.12, -0.24, 0.62, 0, addHopitalN2Content);
      // Extension spécialisée Pôle Urgences au premier plan
      b.box(0.76, 0.012, 0.42, PAL.wallCream, { x: 0.04, y: 0, z: 0.28 });
      b.box(0.62, 0.22, 0.18, PAL.wallWhite, { x: 0.04, y: 0.012, z: 0.14 });
      b.box(0.64, 0.022, 0.2, 0x5a9ea8, { x: 0.04, y: 0.232, z: 0.14 });
      b.windows(0.62, 0.16, 0.18, 4, 2, { x: 0.04, y: 0.03, z: 0.14 }, PAL.windowCool, 'glass');
      // Grand auvent rouge vif d'urgences
      b.box(0.58, 0.042, 0.22, PAL.roofRed, { x: 0.04, y: 0.16, z: 0.32 });
      b.box(0.6, 0.014, 0.016, PAL.neonRed, { x: 0.04, y: 0.182, z: 0.432 }, 'neonRed');
      for (const px of [-0.21, 0.04, 0.29]) {
        b.cyl(0.016, 0.018, 0.16, 6, PAL.wallWhite, { x: px, y: 0.012, z: 0.4 });
      }
      redCross(b, 0.04, 0.295, 0.24, 0.12);
      // 3 ambulances en batterie
      vehicle(b, -0.14, 0.33, 0, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.88, 0.012);
      vehicle(b, 0.04, 0.33, 0, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.88, 0.012);
      vehicle(b, 0.22, 0.33, 0, PAL.wallWhite, PAL.roofRed, 'neonRed', PAL.neonRed, 0.88, 0.012);
      helipad(b, 0.44, 0.012, -0.14, 0.14);
      gatehouse(b, 0.46, 0.34, PAL.roofRed, 0, 0.012);
      b.tree(-0.48, 0.24, 0.78, PAL.grassBright, { y: 0.012 });
      b.tree(0.46, 0.14, 0.76, PAL.foliageOlive, { y: 0.012 });
      lampPost(b, -0.28, 0.46, 0.13, 0.012);
      lampPost(b, 0.36, 0.46, 0.13, 0.012);
    });
  }

  function buildHopitalRecherche(seed, opts) {
    return wrap('hopital_recherche', PAL.wallCream, seed, opts, (b, content) => {
      // Base CHU (n3) conservée dans le secteur nord-ouest
      addSubGroup(content, 'base_hopital_n3', -0.16, -0.22, 0.56, 0, addHopitalN3Content);
      // Extension spécialisée Institut de recherche médicale au premier plan / est
      b.box(0.84, 0.016, 0.42, PAL.wallWhite, { x: 0.06, y: 0, z: 0.28 });
      b.box(0.42, 0.22, 0.18, PAL.wallWhite, { x: 0.3, y: 0.016, z: 0.12 });
      b.box(0.44, 0.02, 0.2, 0x5a9ea8, { x: 0.3, y: 0.236, z: 0.12 });
      b.windows(0.42, 0.16, 0.18, 4, 2, { x: 0.3, y: 0.036, z: 0.12 }, PAL.windowCool, 'glass');
      // 2 dômes blancs de laboratoire
      b.cyl(0.16, 0.17, 0.044, 16, PAL.wallCool, { x: -0.1, y: 0.016, z: 0.3 });
      dome(b, -0.1, 0.06, 0.3, 0.15, PAL.wallWhite, { sy: 0.9 });
      b.torus(0.146, 0.008, 4, 20, 0x5a9ea8, { x: -0.1, y: 0.064, z: 0.3, rx: Math.PI / 2 });
      b.cyl(0.135, 0.145, 0.044, 16, PAL.wallCool, { x: 0.26, y: 0.016, z: 0.34 });
      dome(b, 0.26, 0.06, 0.34, 0.128, PAL.wallWhite, { sy: 0.92 });
      b.torus(0.124, 0.008, 4, 18, 0x5a9ea8, { x: 0.26, y: 0.064, z: 0.34, rx: Math.PI / 2 });
      // Passerelle vitrée
      b.box(0.22, 0.045, 0.06, PAL.windowCool, { x: 0.08, y: 0.06, z: 0.32, ry: -0.12 }, 'glass');
      redCross(b, 0.3, 0.285, 0.215, 0.095);
      b.tree(-0.4, 0.34, 0.78, PAL.grassBright, { y: 0 });
      b.tree(0.48, 0.34, 0.76, PAL.foliageOlive, { y: 0 });
      bench(b, 0.06, 0.44, 0, 0.016);
      lampPost(b, -0.26, 0.42, 0.13, 0.016);
      lampPost(b, 0.44, 0.46, 0.13, 0.016);
    });
  }

  function buildHopitalMaternite(seed, opts) {
    return wrap('hopital_maternite', PAL.grassBright, seed, opts, (b, content) => {
      // Base hôpital régional conservée
      addSubGroup(content, 'base_hopital_n2', -0.1, -0.24, 0.62, 0, addHopitalN2Content);
      // Extension spécialisée Maternité : pavillon courbé doux & verrière rose
      b.cyl(0.42, 0.44, 0.014, 16, PAL.wallCream, { x: 0.08, y: 0, z: 0.28 });
      curvedWing(b, 0.08, 0.32, 0.13, 0.32, 0.2, Math.PI * 0.1, Math.PI * 0.9, PAL.wallWhite, {
        capCol: PAL.blossomPink, stripeCol: PAL.windowWarm, stripeRows: 2,
      });
      b.cyl(0.145, 0.16, 0.13, 14, PAL.wallWhite, { x: 0.08, y: 0.014, z: 0.24 });
      dome(b, 0.08, 0.144, 0.24, 0.138, PAL.blossomPink, { sy: 0.72 }, 'glass');
      redCross(b, 0.08, 0.265, 0.24, 0.075);
      // Jardins fleuris roses et blancs + cerisiers
      flowerBed(b, -0.18, 0.46, 0.2, 0.11, PAL.blossomPink, 0.01);
      flowerBed(b, 0.34, 0.44, 0.18, 0.11, PAL.blossomWhite, 0.01);
      b.tree(-0.46, 0.18, 0.85, PAL.blossomPink);
      b.tree(0.48, 0.14, 0.85, PAL.blossomPink);
      b.tree(-0.34, 0.42, 0.74, PAL.grassPark);
      bench(b, -0.1, 0.34, 0.4, 0.014);
      bench(b, 0.26, 0.34, -0.4, 0.014);
      lampPost(b, 0.08, 0.5, 0.13, 0.01);
    });
  }

  function buildHopitalReeducation(seed, opts) {
    return wrap('hopital_reeducation', PAL.grassPark, seed, opts, (b, content) => {
      // Base hôpital régional conservée
      addSubGroup(content, 'base_hopital_n2', -0.12, -0.24, 0.62, 0, addHopitalN2Content);
      // Extension spécialisée Rééducation : pavillon vitré & balnéothérapie
      b.box(0.84, 0.012, 0.42, PAL.wallCream, { x: 0.04, y: 0, z: 0.29 });
      pavilion(b, 0.36, 0.26, 0.26, 0.18, 0.22, PAL.roofGreen, { y: 0.012 });
      b.box(0.38, 0.024, 0.24, PAL.wallWhite, { x: -0.06, y: 0.012, z: 0.3 });
      b.box(0.32, 0.02, 0.18, PAL.waterPool, { x: -0.06, y: 0.022, z: 0.3 }, 'water');
      // Pergola bois
      b.box(0.16, 0.012, 0.22, PAL.wood, { x: -0.34, y: 0.14, z: 0.3 });
      for (const lz of [0.21, 0.39]) {
        b.cyl(0.009, 0.009, 0.13, 5, PAL.woodDark, { x: -0.4, y: 0.012, z: lz });
        b.cyl(0.009, 0.009, 0.13, 5, PAL.woodDark, { x: -0.28, y: 0.012, z: lz });
      }
      lounger(b, -0.34, 0.28, 0, PAL.wallWhite, 0.012);
      lounger(b, -0.34, 0.36, Math.PI, PAL.wallWhite, 0.012);
      redCross(b, 0.36, 0.24, 0.375, 0.075);
      b.tree(-0.5, 0.24, 0.82, PAL.foliageOlive);
      b.tree(0.52, 0.38, 0.76, PAL.grassBright);
      bench(b, -0.06, 0.46, 0, 0.012);
      lampPost(b, 0.18, 0.44, 0.13, 0.012);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  2. CAMPUS (7)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildCampusN1(seed, opts) {
    return wrap('campus_n1', PAL.grassPark, seed, opts, (b) => {
      b.box(0.68, 0.014, 0.56, PAL.wallCream, { x: 0, y: 0, z: 0.06 });
      // Bâtiment en U pierre / blanc
      b.box(0.72, 0.24, 0.2, PAL.wallWhite, { x: 0, y: 0.01, z: -0.2 });
      b.gable(0.74, 0.1, 0.22, PAL.roofTerracotta, { x: 0, y: 0.25, z: -0.2, ry: Math.PI / 2 });
      b.windows(0.72, 0.18, 0.2, 5, 2, { x: 0, y: 0.03, z: -0.2 }, PAL.windowWarm);
      b.box(0.18, 0.2, 0.34, PAL.wallWhite, { x: -0.27, y: 0.01, z: 0.08 });
      b.gable(0.2, 0.08, 0.36, PAL.roofTerracotta, { x: -0.27, y: 0.21, z: 0.08 });
      b.box(0.18, 0.2, 0.34, PAL.wallWhite, { x: 0.27, y: 0.01, z: 0.08 });
      b.gable(0.2, 0.08, 0.36, PAL.roofTerracotta, { x: 0.27, y: 0.21, z: 0.08 });
      // Horloge / fronton central
      b.box(0.18, 0.32, 0.18, PAL.wallCream, { x: 0, y: 0.01, z: -0.2 });
      b.cone(0.14, 0.1, 4, PAL.roofSlate, { x: 0, y: 0.33, z: -0.2, ry: Math.PI / 4 });
      // Petit gymnase annexe & guérite
      pavilion(b, 0.0, 0.42, 0.28, 0.13, 0.16, 0x5f7aa6, { y: 0.01, gable: false });
      gatehouse(b, -0.34, 0.4, PAL.roofTerracotta, 0, 0.01);
      flag(b, 0, 0.16, PAL.roofBlue, 0.24, 0, 0.014);
      flowerBed(b, -0.18, 0.26, 0.16, 0.08, PAL.blossomPink, 0.014);
      flowerBed(b, 0.18, 0.26, 0.16, 0.08, PAL.indYellow, 0.014);
      b.tree(-0.08, 0.06, 0.72, PAL.foliageOlive, { y: 0.014 });
      b.tree(-0.48, 0.26, 0.88, PAL.grassBright);
      b.tree(0.48, 0.26, 0.88, PAL.foliageOlive);
      b.tree(-0.44, -0.26, 0.84, PAL.blossomPink);
      b.tree(0.44, -0.26, 0.84, PAL.grassBright);
      bench(b, -0.12, 0.18, 0, 0.014);
      bench(b, 0.12, 0.18, 0, 0.014);
      lampPost(b, -0.22, 0.36, 0.13, 0.014);
      lampPost(b, 0.22, 0.36, 0.13, 0.014);
    });
  }

  function addCampusN2Content(b) {
    b.cyl(0.8, 0.82, 0.015, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
    // Aile technique terre cuite & ardoise
    b.box(0.68, 0.24, 0.22, PAL.wallSlate, { x: -0.06, y: 0.01, z: -0.26 });
    b.box(0.7, 0.055, 0.24, PAL.roofTerracotta, { x: -0.06, y: 0.22, z: -0.26 });
    b.windows(0.68, 0.14, 0.22, 5, 1, { x: -0.06, y: 0.04, z: -0.26 }, PAL.windowWarm);
    // 3 dômes blancs de recherche
    const domes = [
      { x: -0.26, z: 0.14, r: 0.185 },
      { x: 0.1, z: 0.18, r: 0.21 },
      { x: 0.34, z: -0.06, r: 0.155 },
    ];
    for (const d of domes) {
      b.cyl(d.r * 1.04, d.r * 1.08, 0.06, 16, PAL.wallCool, { x: d.x, y: 0.01, z: d.z });
      dome(b, d.x, 0.07, d.z, d.r, PAL.wallWhite, { sy: 0.88 });
      b.torus(d.r * 0.94, 0.008, 4, 20, PAL.roofTerracotta, { x: d.x, y: 0.072, z: d.z, rx: Math.PI / 2 });
    }
    // Passerelles blanches & pavillon amphithéâtre
    b.box(0.32, 0.04, 0.08, PAL.wallWhite, { x: -0.06, y: 0.06, z: 0.16, ry: -0.18 });
    b.box(0.08, 0.04, 0.28, PAL.wallWhite, { x: 0.12, y: 0.06, z: -0.06 });
    pavilion(b, -0.36, -0.04, 0.16, 0.16, 0.2, 0x5f7aa6, { y: 0.01 });
    fountain(b, -0.12, 0.44, 0.095, 0.015, false);
    b.tree(-0.5, -0.02, 0.86, PAL.grassBright, { y: 0.012 });
    b.tree(-0.46, 0.36, 0.82, PAL.foliageOlive, { y: 0.012 });
    b.tree(0.46, 0.32, 0.8, PAL.blossomPink, { y: 0.012 });
    b.tree(0.4, -0.32, 0.8, PAL.grassBright, { y: 0.012 });
    hedge(b, 0.16, 0.46, 0.22, 0.036, 0.055, PAL.grassPark, 0.014);
    bench(b, -0.28, 0.44, 0.5, 0.015);
    bench(b, 0.02, 0.48, -0.3, 0.015);
    lampPost(b, -0.26, 0.36, 0.13, 0.015);
    lampPost(b, 0.32, 0.36, 0.13, 0.015);
    flag(b, 0.28, 0.44, 0x5f7aa6, 0.22, 0, 0.015);
  }

  function buildCampusN2(seed, opts) {
    return wrap('campus_n2', PAL.concrete, seed, opts, (b) => {
      addCampusN2Content(b);
    });
  }

  function addCampusN3Content(b) {
    b.cyl(0.8, 0.82, 0.016, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
    b.cyl(0.36, 0.37, 0.008, 24, PAL.wallWhite, { x: 0, y: 0.014, z: 0.14 });
    b.torus(0.29, 0.007, 4, 24, PAL.wallCool, { x: 0, y: 0.022, z: 0.14, rx: Math.PI / 2 });

    // Bibliothèque courbée blanche en arc
    curvedWing(b, 0, 0.06, 0.32, 0.56, 0.28, Math.PI * 0.14, Math.PI * 0.86, PAL.wallWhite, {
      capCol: PAL.wallCream, stripeCol: PAL.windowCool, stripeMat: 'glass', stripeRows: 2,
    });
    curvedWing(b, 0, 0.06, 0.31, 0.57, 0.022, Math.PI * 0.15, Math.PI * 0.85, PAL.wood, { y: 0.292 });

    // Atrium vitré central avec charpente bois
    b.box(0.28, 0.26, 0.22, PAL.wallWhite, { x: 0, y: 0.016, z: -0.26 });
    b.box(0.22, 0.21, 0.23, PAL.windowCool, { x: 0, y: 0.024, z: -0.26 }, 'glass');
    b.box(0.3, 0.024, 0.24, PAL.wallWhite, { x: 0, y: 0.276, z: -0.26 });
    b.box(0.24, 0.04, 0.16, PAL.windowCool, { x: 0, y: 0.3, z: -0.26 }, 'glass');
    for (const mx of [-0.08, 0, 0.08]) {
      b.box(0.014, 0.26, 0.018, PAL.wood, { x: mx, y: 0.018, z: -0.145 });
      b.box(0.014, 0.048, 0.17, PAL.wood, { x: mx, y: 0.3, z: -0.26 });
    }

    // Dôme blanc (planétarium) côté ouest
    b.cyl(0.16, 0.17, 0.075, 16, PAL.wallCream, { x: -0.34, y: 0.295, z: -0.23 });
    dome(b, -0.34, 0.37, -0.23, 0.152, PAL.wallWhite, { sy: 0.84 });
    b.torus(0.158, 0.008, 5, 18, PAL.wallCool, { x: -0.34, y: 0.372, z: -0.23, rx: Math.PI / 2 });
    b.cyl(0.018, 0.026, 0.042, 8, PAL.roofGold, { x: -0.34, y: 0.495, z: -0.23 }, 'metal');

    // Tour-horloge / campanile côté est (support de cloche ancré !)
    const tx = 0.36, tz = -0.2;
    b.box(0.145, 0.66, 0.145, PAL.wallWhite, { x: tx, y: 0.016, z: tz });
    b.box(0.158, 0.022, 0.158, PAL.wallCream, { x: tx, y: 0.48, z: tz });
    b.box(0.156, 0.02, 0.156, PAL.wallCream, { x: tx, y: 0.66, z: tz });
    b.box(0.036, 0.32, 0.012, PAL.windowCool, { x: tx, y: 0.11, z: tz + 0.071 }, 'glass');
    b.box(0.036, 0.32, 0.012, PAL.windowCool, { x: tx, y: 0.11, z: tz - 0.071 }, 'glass');
    for (const [cx, cz, ry] of [[tx, tz + 0.076, 0], [tx, tz - 0.076, 0], [tx + 0.076, tz, Math.PI / 2], [tx - 0.076, tz, Math.PI / 2]]) {
      b.cyl(0.036, 0.036, 0.008, 12, PAL.wallCream, { x: cx, y: 0.56, z: cz, rx: Math.PI / 2, ry, centerY: true });
      b.torus(0.036, 0.005, 4, 12, PAL.roofGold, { x: cx, y: 0.56, z: cz, ry }, 'metal');
    }
    for (const [ox, oz] of [[-0.052, -0.052], [0.052, -0.052], [0.052, 0.052], [-0.052, 0.052]]) {
      b.box(0.02, 0.085, 0.02, PAL.wallWhite, { x: tx + ox, y: 0.68, z: tz + oz });
    }
    b.cyl(0.018, 0.026, 0.04, 8, PAL.roofGold, { x: tx, y: 0.678, z: tz }, 'metal');
    b.cyl(0.005, 0.006, 0.056, 6, PAL.indDark, { x: tx, y: 0.714, z: tz }, 'metal');
    b.cone(0.118, 0.11, 4, PAL.roofTerracotta, { x: tx, y: 0.765, z: tz, ry: Math.PI / 4 });
    b.cyl(0.006, 0.008, 0.05, 6, PAL.roofGold, { x: tx, y: 0.87, z: tz }, 'metal');

    // Deux pavillons de recherche bas à pergola bois
    for (const sx of [-1, 1]) {
      b.box(0.18, 0.18, 0.34, PAL.wallWhite, { x: sx * 0.45, y: 0.016, z: 0.18 });
      b.box(0.2, 0.02, 0.36, 0x5f7aa6, { x: sx * 0.45, y: 0.196, z: 0.18 });
      b.windows(0.18, 0.13, 0.34, 2, 1, { x: sx * 0.45, y: 0.036, z: 0.18 }, PAL.windowCool, 'glass');
      b.box(0.08, 0.012, 0.3, PAL.wood, { x: sx * 0.33, y: 0.145, z: 0.18 });
      for (const pz of [0.06, 0.18, 0.3]) {
        b.cyl(0.007, 0.008, 0.145, 5, PAL.woodDark, { x: sx * 0.3, y: 0.016, z: pz });
      }
    }

    // Fontaine classique + bancs + guérite + drapeaux + lampadaires
    fountain(b, 0, 0.14, 0.14, 0.02, false);
    gatehouse(b, 0, 0.56, 0x5f7aa6, 0, 0.016);
    flag(b, -0.14, 0.5, 0x5f7aa6, 0.22, 0, 0.016);
    flag(b, 0.14, 0.5, PAL.roofTerracotta, 0.22, 0, 0.016);
    b.box(0.09, 0.022, 0.026, PAL.wood, { x: -0.18, y: 0.022, z: 0.33, ry: 0.5 });
    b.box(0.09, 0.022, 0.026, PAL.wood, { x: 0.18, y: 0.022, z: 0.33, ry: -0.5 });
    hedge(b, -0.24, 0.44, 0.18, 0.036, 0.065, PAL.grassPark, 0.016);
    hedge(b, 0.24, 0.44, 0.18, 0.036, 0.065, PAL.grassPark, 0.016);
    lampPost(b, -0.2, 0.26, 0.13, 0.016);
    lampPost(b, 0.2, 0.26, 0.13, 0.016);
    lampPost(b, -0.1, 0.42, 0.13, 0.016);
    lampPost(b, 0.1, 0.42, 0.13, 0.016);

    b.tree(-0.24, -0.02, 0.86, PAL.foliageOlive, { y: 0.016 });
    b.tree(0.24, -0.02, 0.82, PAL.grassBright, { y: 0.016 });
    b.tree(-0.34, 0.48, 0.78, PAL.blossomPink, { y: 0.016 });
    b.tree(0.34, 0.48, 0.78, PAL.foliageOlive, { y: 0.016 });
    cypress(b, -0.14, -0.06, 0.9, 0.016);
    cypress(b, 0.14, -0.06, 0.9, 0.016);
  }

  function buildCampusN3(seed, opts) {
    return wrap('campus_n3', PAL.grassPark, seed, opts, (b) => {
      addCampusN3Content(b);
    });
  }

  function buildCampusMedicale(seed, opts) {
    return wrap('campus_medicale', PAL.concrete, seed, opts, (b, content) => {
      // Base université (n2) conservée
      addSubGroup(content, 'base_campus_n2', -0.14, -0.22, 0.6, 0, addCampusN2Content);
      // Extension Faculté de médecine : amphithéâtre en dôme blanc + aile clinique
      b.box(0.84, 0.012, 0.42, PAL.wallCream, { x: 0.04, y: 0, z: 0.28 });
      b.cyl(0.18, 0.19, 0.12, 16, PAL.wallWhite, { x: -0.12, y: 0.012, z: 0.3 });
      dome(b, -0.12, 0.132, 0.3, 0.17, PAL.wallWhite, { sy: 0.82 });
      b.torus(0.175, 0.007, 4, 18, 0x5f7aa6, { x: -0.12, y: 0.134, z: 0.3, rx: Math.PI / 2 });
      pavilion(b, 0.24, 0.28, 0.32, 0.2, 0.24, 0x5f7aa6, { y: 0.012 });
      redCross(b, 0.24, 0.26, 0.405, 0.095);
      b.tree(-0.44, 0.26, 0.78, PAL.grassBright, { y: 0.012 });
      b.tree(0.48, 0.38, 0.76, PAL.foliageOlive, { y: 0.012 });
      bench(b, 0.06, 0.44, 0, 0.012);
      lampPost(b, -0.3, 0.42, 0.13, 0.012);
      lampPost(b, 0.42, 0.42, 0.13, 0.012);
    });
  }

  function buildCampusObservatoire(seed, opts) {
    return wrap('campus_observatoire', PAL.grassPark, seed, opts, (b, content) => {
      // Base université (n2) conservée
      addSubGroup(content, 'base_campus_n2', -0.18, -0.2, 0.58, 0, addCampusN2Content);
      // Extension Observatoire astronomique : colline, coupole fendue & télescope
      const ox = 0.24, oz = 0.26;
      b.cyl(0.32, 0.38, 0.08, 12, PAL.grassPark, { x: ox, y: 0, z: oz });
      b.cyl(0.24, 0.28, 0.08, 12, PAL.wallCool, { x: ox, y: 0.06, z: oz });
      b.cyl(0.18, 0.19, 0.16, 16, PAL.wallWhite, { x: ox, y: 0.13, z: oz });
      b.torus(0.185, 0.009, 5, 18, PAL.indSteel, { x: ox, y: 0.29, z: oz, rx: Math.PI / 2 }, 'metal');
      dome(b, ox, 0.29, oz, 0.175, PAL.wallWhite, { phiStart: 0.28, phiLen: Math.PI * 1.44, sy: 0.96, ry: -Math.PI * 0.5 });
      b.rod(ox, 0.29, oz, ox, 0.54, oz + 0.18, 0.034, 0.03, PAL.indDark, { seg: 10 }, 'metal');
      b.rod(ox, 0.54, oz + 0.18, ox, 0.56, oz + 0.2, 0.036, 0.032, PAL.indSteel, { seg: 10 }, 'metal');
      b.ball(0.022, PAL.windowCool, { x: ox, y: 0.555, z: oz + 0.19, detail: 1 }, 'glass');
      pavilion(b, -0.22, 0.36, 0.24, 0.12, 0.16, PAL.roofSlate, { y: 0 });
      b.pine(-0.46, 0.28, 0.85);
      b.pine(0.48, -0.02, 0.82);
      b.pine(0.48, 0.36, 0.78);
      bench(b, -0.08, 0.44, 0.3, 0);
      lampPost(b, -0.34, 0.46, 0.13, 0);
    });
  }

  function buildCampusNumerique(seed, opts) {
    return wrap('campus_numerique', PAL.concrete, seed, opts, (b, content) => {
      // Base Cité des sciences (n3) conservée
      addSubGroup(content, 'base_campus_n3', -0.16, -0.22, 0.56, 0, addCampusN3Content);
      // Extension Pôle numérique : tours vitrées sobres à brise-soleil & passerelles
      b.box(0.82, 0.014, 0.42, PAL.asphalt, { x: 0.06, y: 0, z: 0.28 });
      const blocks = [
        { x: -0.14, z: 0.32, w: 0.18, h: 0.42, d: 0.18, accent: 0x4ea3b8 },
        { x: 0.14, z: 0.34, w: 0.22, h: 0.54, d: 0.18, accent: 0x5f7aa6 },
        { x: 0.38, z: 0.24, w: 0.16, h: 0.36, d: 0.18, accent: 0x4ea3b8 },
      ];
      for (const bl of blocks) {
        b.box(bl.w, bl.h, bl.d, PAL.wallWhite, { x: bl.x, y: 0.014, z: bl.z });
        b.windows(bl.w, bl.h * 0.86, bl.d, 2, 4, { x: bl.x, y: 0.04, z: bl.z }, PAL.windowCool, 'glass');
        for (let r = 0; r < 3; r++) {
          b.box(bl.w + 0.01, 0.012, bl.d + 0.01, bl.accent, { x: bl.x, y: 0.11 + r * (bl.h * 0.26), z: bl.z });
        }
        b.box(bl.w * 0.88, 0.022, bl.d * 0.88, PAL.wallSlate, { x: bl.x, y: bl.h + 0.014, z: bl.z });
      }
      // Passerelles vitrées
      b.box(0.16, 0.036, 0.055, PAL.windowCool, { x: 0.0, y: 0.24, z: 0.33 }, 'glass');
      b.box(0.14, 0.036, 0.055, PAL.windowCool, { x: 0.26, y: 0.2, z: 0.29, ry: 0.38 }, 'glass');
      // Mât antenne ancré
      b.cyl(0.008, 0.013, 0.22, 6, PAL.indSteel, { x: 0.14, y: 0.56, z: 0.34 }, 'metal');
      b.ball(0.018, PAL.neonCyan, { x: 0.14, y: 0.785, z: 0.34, detail: 0 }, 'neonCyan');
      b.tree(-0.42, 0.32, 0.76, PAL.grassBright, { y: 0.012 });
      lampPost(b, -0.28, 0.44, 0.13, 0.014);
      lampPost(b, 0.48, 0.4, 0.13, 0.014);
    });
  }

  function buildCampusRobotique(seed, opts) {
    return wrap('campus_robotique', PAL.concrete, seed, opts, (b, content) => {
      // Base Cité des sciences (n3) conservée
      addSubGroup(content, 'base_campus_n3', -0.16, -0.22, 0.56, 0, addCampusN3Content);
      // Extension Institut de robotique : dôme géodésique turquoise, atelier & bras articulé
      b.box(0.84, 0.014, 0.42, PAL.wallCream, { x: 0.04, y: 0, z: 0.28 });
      geodesicDome(b, -0.1, 0.014, 0.3, 0.2, 0x56d8e8, PAL.wallWhite, { sy: 0.85 });
      b.box(0.24, 0.18, 0.24, PAL.wallSlate, { x: 0.36, y: 0.014, z: 0.28 });
      b.box(0.26, 0.036, 0.26, PAL.roofTerracotta, { x: 0.36, y: 0.194, z: 0.28 });
      b.windows(0.24, 0.11, 0.24, 2, 1, { x: 0.36, y: 0.04, z: 0.28 }, PAL.windowCool, 'glass');
      // Grand bras robotique articulé sur socle
      const rx = 0.16, rz = 0.38;
      b.cyl(0.068, 0.082, 0.04, 10, PAL.indDark, { x: rx, y: 0.014, z: rz });
      b.rod(rx, 0.05, rz, rx - 0.08, 0.25, rz - 0.03, 0.024, 0.02, PAL.indOrange, {}, 'metal');
      b.ball(0.026, PAL.indDark, { x: rx - 0.08, y: 0.25, z: rz - 0.03, detail: 0 }, 'metal');
      b.rod(rx - 0.08, 0.25, rz - 0.03, rx + 0.06, 0.35, rz + 0.04, 0.019, 0.014, PAL.indOrange, {}, 'metal');
      b.ball(0.016, PAL.indSteel, { x: rx + 0.06, y: 0.35, z: rz + 0.04, detail: 0 }, 'metal');
      b.box(0.042, 0.014, 0.014, PAL.indSteel, { x: rx + 0.075, y: 0.35, z: rz + 0.05 }, 'metal');
      b.tree(-0.44, 0.3, 0.78, PAL.grassBright, { y: 0.014 });
      lampPost(b, -0.32, 0.44, 0.13, 0.014);
      lampPost(b, 0.46, 0.44, 0.13, 0.014);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  3. SÉCURITÉ : POLICE & POMPIERS (7)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildSecuriteN1(seed, opts) {
    return wrap('securite_n1', PAL.concrete, seed, opts, (b) => {
      b.box(0.84, 0.01, 0.7, PAL.asphalt, { x: 0, y: 0, z: 0.06 });
      // Petite caserne rouge/blanche
      b.box(0.56, 0.24, 0.32, PAL.wallWhite, { x: -0.04, y: 0.01, z: -0.14 });
      b.box(0.58, 0.055, 0.34, PAL.roofRed, { x: -0.04, y: 0.25, z: -0.14 });
      b.box(0.18, 0.16, 0.02, PAL.indDark, { x: -0.18, y: 0.01, z: 0.025 });
      b.box(0.18, 0.16, 0.02, PAL.indDark, { x: 0.1, y: 0.01, z: 0.025 });
      pavilion(b, 0.36, -0.12, 0.18, 0.16, 0.24, PAL.roofBlue, { y: 0.01 });
      vehicle(b, -0.18, 0.24, 0, PAL.roofRed, PAL.wallWhite, 'neonRed', PAL.neonRed, 0.94, 0.01);
      vehicle(b, 0.12, 0.25, 0, PAL.wallWhite, PAL.roofBlue, 'neonCyan', PAL.neonBlue, 0.86, 0.01);
      gatehouse(b, -0.36, 0.26, 0x8c5252, 0, 0.01);
      parkingBay(b, 0.34, 0.26, 2, 0, 0.01, [PAL.wallWhite, PAL.roofSlate]);
      flag(b, -0.34, -0.32, PAL.roofRed, 0.24, 0, 0.01);
      b.tree(-0.48, -0.2, 0.82, PAL.foliageOlive);
      b.tree(0.48, -0.32, 0.78, PAL.grassBright);
      hedge(b, -0.26, 0.44, 0.18, 0.036, 0.045, PAL.grassPark, 0.01);
      lampPost(b, -0.3, 0.38, 0.13, 0.01);
      lampPost(b, 0.26, 0.4, 0.13, 0.01);
    });
  }

  function addSecuriteN2Content(b) {
    b.box(1.02, 0.01, 0.82, PAL.asphalt, { x: 0, y: 0, z: 0.02 });
    // Caserne pompiers rouge/blanche (gauche)
    b.box(0.42, 0.26, 0.38, PAL.wallWhite, { x: -0.24, y: 0.01, z: -0.06 });
    b.box(0.44, 0.05, 0.4, PAL.roofRed, { x: -0.24, y: 0.27, z: -0.06 });
    b.box(0.14, 0.16, 0.02, PAL.indDark, { x: -0.34, y: 0.01, z: 0.135 });
    b.box(0.14, 0.16, 0.02, PAL.indDark, { x: -0.14, y: 0.01, z: 0.135 });
    // Tour de séchage
    b.box(0.14, 0.54, 0.14, PAL.wallWhite, { x: -0.4, y: 0.01, z: -0.24 });
    b.box(0.16, 0.04, 0.16, PAL.roofRed, { x: -0.4, y: 0.55, z: -0.24 });
    // Commissariat bleu/blanc (droite)
    b.box(0.4, 0.3, 0.34, PAL.wallWhite, { x: 0.26, y: 0.01, z: -0.08 });
    b.box(0.42, 0.055, 0.36, PAL.roofBlue, { x: 0.26, y: 0.31, z: -0.08 });
    b.windows(0.4, 0.22, 0.34, 3, 2, { x: 0.26, y: 0.04, z: -0.08 }, PAL.windowCool, 'glass');
    // Annexe d'entraînement arrière & parking
    pavilion(b, 0.0, -0.36, 0.34, 0.16, 0.14, PAL.wallSlate, { y: 0.01 });
    parkingBay(b, 0.34, -0.34, 2, 0, 0.01, [PAL.wallWhite, PAL.roofBlue]);
    gatehouse(b, 0.0, 0.3, 0x8c5252, 0, 0.01);
    vehicle(b, -0.32, 0.32, 0, PAL.roofRed, PAL.wallWhite, 'neonRed', PAL.neonRed, 0.94, 0.01);
    vehicle(b, 0.24, 0.29, 0.25, PAL.wallWhite, PAL.roofBlue, 'neonCyan', PAL.neonBlue, 0.88, 0.01);
    flag(b, -0.1, 0.36, PAL.roofRed, 0.22, 0, 0.01);
    flag(b, 0.1, 0.36, PAL.roofBlue, 0.22, 0, 0.01);
    b.tree(-0.52, 0.16, 0.78, PAL.foliageOlive, { y: 0.01 });
    b.tree(0.52, 0.16, 0.78, PAL.grassBright, { y: 0.01 });
    lampPost(b, -0.44, 0.38, 0.13, 0.01);
    lampPost(b, 0.44, 0.38, 0.13, 0.01);
  }

  function buildSecuriteN2(seed, opts) {
    return wrap('securite_n2', PAL.asphalt, seed, opts, (b) => {
      addSecuriteN2Content(b);
    });
  }

  function buildSecuriteN3(seed, opts) {
    return wrap('securite_n3', PAL.asphalt, seed, opts, (b) => {
      b.box(1.06, 0.012, 0.92, PAL.asphalt, { x: 0, y: 0, z: 0 });
      // Caserne complète + tour de séchage à mât ancré
      b.box(0.46, 0.28, 0.36, PAL.wallWhite, { x: -0.26, y: 0.012, z: -0.12 });
      b.box(0.48, 0.055, 0.38, PAL.roofRed, { x: -0.26, y: 0.292, z: -0.12 });
      for (const bx of [-0.38, -0.26, -0.14]) {
        b.box(0.1, 0.16, 0.02, PAL.indDark, { x: bx, y: 0.012, z: 0.062 });
      }
      b.box(0.15, 0.68, 0.15, PAL.wallWhite, { x: -0.44, y: 0.012, z: -0.28 });
      b.box(0.17, 0.045, 0.17, PAL.roofRed, { x: -0.44, y: 0.692, z: -0.28 });
      b.cyl(0.009, 0.016, 0.044, 8, PAL.indDark, { x: -0.44, y: 0.734, z: -0.28 }, 'metal');
      b.ball(0.024, PAL.neonRed, { x: -0.44, y: 0.774, z: -0.28, detail: 0 }, 'neonRed');
      // Commissariat QG bleu/blanc + héliport & balise ancrée
      b.box(0.44, 0.44, 0.38, PAL.wallWhite, { x: 0.26, y: 0.012, z: -0.12 });
      b.box(0.46, 0.06, 0.4, PAL.roofBlue, { x: 0.26, y: 0.452, z: -0.12 });
      b.windows(0.44, 0.36, 0.38, 4, 3, { x: 0.26, y: 0.048, z: -0.12 }, PAL.windowCool, 'glass');
      helipad(b, 0.26, 0.512, -0.12, 0.13);
      b.cyl(0.008, 0.012, 0.04, 6, PAL.indDark, { x: 0.44, y: 0.512, z: -0.26 }, 'metal');
      b.ball(0.018, PAL.neonCyan, { x: 0.44, y: 0.556, z: -0.26, detail: 0 }, 'neonCyan');
      // Monument civique / socle drapeaux central
      b.cyl(0.075, 0.09, 0.05, 12, PAL.wallCream, { x: 0, y: 0.012, z: 0.24 });
      b.cyl(0.045, 0.05, 0.06, 10, PAL.roofBlue, { x: 0, y: 0.062, z: 0.24 });
      flag(b, -0.1, 0.24, PAL.roofRed, 0.26, 0, 0.012);
      flag(b, 0.1, 0.24, PAL.roofBlue, 0.26, 0, 0.012);
      // Annexe logistique, guérite & parking
      pavilion(b, 0, -0.4, 0.32, 0.16, 0.14, PAL.wallSlate, { y: 0.012 });
      gatehouse(b, 0, 0.46, 0x8c5252, 0, 0.012);
      parkingBay(b, 0.34, 0.42, 2, 0, 0.012, [PAL.wallWhite, PAL.roofBlue]);
      vehicle(b, -0.32, 0.34, 0, PAL.roofRed, PAL.wallWhite, 'neonRed', PAL.neonRed, 0.94, 0.012);
      vehicle(b, 0.26, 0.24, -0.25, PAL.wallWhite, PAL.roofBlue, 'neonCyan', PAL.neonBlue, 0.88, 0.012);
      b.tree(-0.54, 0.24, 0.78, PAL.foliageOlive, { y: 0.012 });
      b.tree(0.54, 0.22, 0.78, PAL.grassBright, { y: 0.012 });
      lampPost(b, -0.2, 0.44, 0.13, 0.012);
      lampPost(b, 0.16, 0.44, 0.13, 0.012);
    });
  }

  function buildSecuritePompiers(seed, opts) {
    return wrap('securite_pompiers', PAL.asphalt, seed, opts, (b, content) => {
      // Base Sécurité (n2) conservée
      addSubGroup(content, 'base_securite_n2', -0.14, -0.22, 0.6, 0, addSecuriteN2Content);
      // Extension spécialisée Caserne de pompiers (3 baies rouges + tour + 2 camions)
      b.box(0.84, 0.012, 0.42, PAL.concrete, { x: 0.04, y: 0, z: 0.28 });
      b.box(0.62, 0.22, 0.22, PAL.wallWhite, { x: -0.02, y: 0.012, z: 0.18 });
      b.box(0.64, 0.052, 0.24, PAL.roofRed, { x: -0.02, y: 0.232, z: 0.18 });
      for (const gx of [-0.22, -0.02, 0.18]) {
        b.box(0.14, 0.14, 0.02, PAL.roofRed, { x: gx, y: 0.012, z: 0.295 });
      }
      b.box(0.14, 0.56, 0.14, PAL.wallWhite, { x: 0.36, y: 0.012, z: 0.18 });
      b.box(0.16, 0.04, 0.16, PAL.roofRed, { x: 0.36, y: 0.572, z: 0.18 });
      vehicle(b, -0.16, 0.4, 0, PAL.roofRed, PAL.wallWhite, 'neonRed', PAL.neonRed, 0.94, 0.012);
      vehicle(b, 0.16, 0.4, 0, PAL.roofRed, PAL.wallWhite, 'neonRed', PAL.neonRed, 0.94, 0.012);
      lampPost(b, -0.36, 0.42, 0.13, 0.012);
      lampPost(b, 0.4, 0.42, 0.13, 0.012);
    });
  }

  function buildSecuriteCommissariat(seed, opts) {
    return wrap('securite_commissariat', PAL.concrete, seed, opts, (b, content) => {
      // Base Sécurité (n2) conservée
      addSubGroup(content, 'base_securite_n2', -0.14, -0.22, 0.6, 0, addSecuriteN2Content);
      // Extension spécialisée Commissariat central (colonnade + parvis sécurisé)
      b.box(0.84, 0.012, 0.42, PAL.wallCream, { x: 0.04, y: 0, z: 0.28 });
      b.box(0.62, 0.28, 0.24, PAL.wallWhite, { x: 0.04, y: 0.012, z: 0.18 });
      b.box(0.64, 0.05, 0.26, PAL.roofBlue, { x: 0.04, y: 0.292, z: 0.18 });
      b.windows(0.62, 0.22, 0.24, 5, 2, { x: 0.04, y: 0.036, z: 0.18 }, PAL.windowCool, 'glass');
      columnRow(b, 0.04, 0.32, 4, 0.34, 0.16, 0.012, PAL.wallWhite, 0.012);
      b.box(0.4, 0.02, 0.1, PAL.roofBlue, { x: 0.04, y: 0.172, z: 0.3 });
      vehicle(b, -0.18, 0.41, 0.25, PAL.wallWhite, PAL.roofBlue, 'neonCyan', PAL.neonBlue, 0.88, 0.012);
      vehicle(b, 0.26, 0.41, -0.25, PAL.wallWhite, PAL.roofBlue, 'neonCyan', PAL.neonBlue, 0.88, 0.012);
      flag(b, 0.4, 0.38, PAL.roofBlue, 0.24, 0, 0.012);
      lampPost(b, -0.34, 0.44, 0.13, 0.012);
    });
  }

  function buildSecuriteVideo(seed, opts) {
    return wrap('securite_video', PAL.concrete, seed, opts, (b, content) => {
      // Base Sécurité (n2) conservée
      addSubGroup(content, 'base_securite_n2', -0.16, -0.22, 0.58, 0, addSecuriteN2Content);
      // Extension spécialisée Centre de surveillance (tous les supports ancrés !)
      const cx = 0.08, cz = 0.24;
      b.box(0.62, 0.22, 0.32, PAL.wallCool, { x: cx, y: 0, z: cz });
      b.box(0.64, 0.024, 0.34, PAL.wallSlate, { x: cx, y: 0.22, z: cz });
      // Écrans de façade encastrés
      b.box(0.2, 0.11, 0.018, PAL.neonCyan, { x: cx - 0.15, y: 0.07, z: cz + 0.162 }, 'neonCyan');
      b.box(0.2, 0.11, 0.018, PAL.neonCyan, { x: cx + 0.15, y: 0.07, z: cz + 0.162 }, 'neonCyan');
      // Écran panoramique de toit posé sur pieds métalliques & cadre
      b.box(0.016, 0.044, 0.016, PAL.indDark, { x: cx - 0.06, y: 0.24, z: cz + 0.09 }, 'metal');
      b.box(0.016, 0.044, 0.016, PAL.indDark, { x: cx + 0.06, y: 0.24, z: cz + 0.09 }, 'metal');
      b.box(0.184, 0.106, 0.018, PAL.indDark, { x: cx, y: 0.27, z: cz + 0.086 }, 'metal');
      b.box(0.168, 0.092, 0.018, 0x5f7aa6, { x: cx, y: 0.277, z: cz + 0.094 }, 'glass');
      // Grande tour antenne en treillis posée sur le toit
      latticeTower(b, cx - 0.2, cz - 0.04, 0.5, 0.1, PAL.indSteel, 0.244);
      b.ball(0.026, PAL.neonRed, { x: cx - 0.2, y: 0.764, z: cz - 0.04, detail: 1 }, 'neonRed');
      // Parabole posée sur socle + bras capteur
      b.cyl(0.018, 0.03, 0.068, 8, PAL.indSteel, { x: cx + 0.2, y: 0.244, z: cz - 0.04 }, 'metal');
      b.cyl(0.075, 0.02, 0.038, 12, PAL.wallWhite, { x: cx + 0.2, y: 0.284, z: cz - 0.04, rx: 0.65 });
      b.rod(cx + 0.2, 0.304, cz - 0.04, cx + 0.2, 0.324, cz, 0.005, 0.004, PAL.indSteel, {}, 'metal');
      b.ball(0.013, PAL.neonCyan, { x: cx + 0.2, y: 0.324, z: cz, detail: 0 }, 'neonCyan');
      lampPost(b, -0.34, 0.44, 0.13, 0);
      lampPost(b, 0.46, 0.42, 0.13, 0);
    });
  }

  function buildSecuriteGardecotes(seed, opts) {
    return wrap('securite_gardecotes', PAL.waterShallow, seed, opts, (b, content) => {
      // Eau turquoise remplissant le bassin intérieur
      b.cyl(0.85, 0.85, 0.016, 6, PAL.waterPool, { x: 0, y: 0, z: 0 }, 'water');
      // Terre-plein portuaire accueillant la base Sécurité (n2)
      b.box(0.94, 0.065, 0.56, PAL.wallCream, { x: 0, y: 0, z: -0.25 });
      addSubGroup(content, 'base_securite_n2', -0.1, -0.26, 0.52, 0, addSecuriteN2Content);
      // Décalage vertical des bâtiments sur le terre-plein (0.065)
      const baseRef = content.getObjectByName('base_securite_n2');
      if (baseRef) baseRef.position.y = 0.065;
      // Hangar côtier & phare rouge/blanc sur le quai
      b.box(0.24, 0.16, 0.18, PAL.wallWhite, { x: 0.26, y: 0.065, z: -0.12 });
      b.box(0.26, 0.032, 0.2, PAL.indOrange, { x: 0.26, y: 0.225, z: -0.12 });
      b.cyl(0.056, 0.082, 0.18, 12, PAL.wallWhite, { x: 0.36, y: 0.065, z: 0.0 });
      b.cyl(0.048, 0.056, 0.15, 12, PAL.roofRed, { x: 0.36, y: 0.245, z: 0.0 });
      b.cyl(0.042, 0.048, 0.13, 12, PAL.wallWhite, { x: 0.36, y: 0.395, z: 0.0 });
      b.cyl(0.04, 0.04, 0.064, 10, PAL.neonGold, { x: 0.36, y: 0.525, z: 0.0 }, 'neonGold');
      b.cone(0.054, 0.068, 10, PAL.roofRed, { x: 0.36, y: 0.589, z: 0.0 });
      // Ponton & vedette de sauvetage orange/blanche
      b.box(0.08, 0.04, 0.32, PAL.wood, { x: -0.16, y: 0.025, z: 0.22 });
      b.box(0.13, 0.05, 0.3, PAL.wallWhite, { x: 0.06, y: 0.012, z: 0.34, ry: Math.PI / 2 });
      b.box(0.14, 0.02, 0.31, PAL.indOrange, { x: 0.06, y: 0.044, z: 0.34, ry: Math.PI / 2 });
      b.box(0.09, 0.058, 0.11, PAL.wallWhite, { x: 0.04, y: 0.062, z: 0.34, ry: Math.PI / 2 });
      b.ball(0.014, PAL.neonOrange, { x: 0.04, y: 0.134, z: 0.34, detail: 0 }, 'neonOrange');
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  4. PARC AQUATIQUE (7)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildParcN1(seed, opts) {
    return wrap('parc_n1', PAL.grassBright, seed, opts, (b) => {
      b.box(0.76, 0.032, 0.54, PAL.wallCream, { x: 0, y: 0, z: 0.04 });
      b.box(0.62, 0.026, 0.4, PAL.waterPool, { x: 0, y: 0.018, z: 0.04 }, 'water');
      // Petit toboggan coloré
      b.box(0.1, 0.24, 0.1, PAL.wood, { x: -0.26, y: 0.02, z: -0.24 });
      spiralSlide(b, -0.14, -0.1, 0.24, 0.14, PAL.indOrange, { turns: 0.65, tubeR: 0.024, y: 0.02 });
      // Cabines vestiaires & billetterie
      pavilion(b, 0.26, -0.32, 0.28, 0.12, 0.14, 0x4aa8b8, { y: 0 });
      gatehouse(b, -0.38, 0.38, PAL.roofTerracotta, 0, 0);
      b.palm(-0.48, 0.16, 0.92);
      b.palm(0.48, -0.14, 0.88);
      b.palm(0.06, -0.38, 0.82);
      parasol(b, 0.34, 0.34, PAL.roofRed, 0.95);
      parasol(b, -0.12, 0.38, PAL.roofGold, 0.9);
      lounger(b, 0.2, 0.4, 0);
      lounger(b, 0.38, 0.4, 0);
      lounger(b, -0.22, 0.4, 0);
      flowerBed(b, -0.44, -0.18, 0.16, 0.12, PAL.blossomPink);
      bench(b, 0.06, 0.42, 0, 0);
      lampPost(b, -0.36, 0.24, 0.13, 0);
      lampPost(b, 0.42, 0.2, 0.13, 0);
    });
  }

  function addParcN2Content(b) {
    // Grand lagon turquoise
    b.cyl(0.54, 0.56, 0.024, 18, PAL.wallWhite, { x: 0, y: 0, z: 0.04 });
    b.cyl(0.48, 0.48, 0.026, 18, PAL.waterPool, { x: 0, y: 0.012, z: 0.04 }, 'water');
    // Îlot central + palmier
    b.cyl(0.13, 0.15, 0.05, 10, PAL.sand, { x: -0.04, y: 0.02, z: 0.08 });
    b.palm(-0.04, 0.08, 0.82, { y: 0.06 });
    // Tour double toboggan coloré
    b.cyl(0.085, 0.1, 0.44, 8, PAL.wallWhite, { x: 0.24, y: 0.01, z: -0.28 });
    spiralSlide(b, 0.12, -0.14, 0.42, 0.21, PAL.indOrange, { turns: 1.35, startA: 0.2, tubeR: 0.026, y: 0.02 });
    spiralSlide(b, 0.14, -0.12, 0.4, 0.17, 0x4aa8b8, { turns: 1.25, startA: 2.0, dir: -1, tubeR: 0.024, y: 0.02 });
    // Cabane snack / vestiaires
    pavilion(b, -0.34, -0.34, 0.26, 0.13, 0.16, PAL.roofTerracotta, { y: 0 });
    gatehouse(b, 0.02, 0.62, 0x4aa8b8, 0, 0);
    // Parasols, transats, palmiers & lampadaires
    parasol(b, -0.46, 0.34, PAL.roofRed);
    parasol(b, -0.28, 0.48, PAL.roofBlue);
    parasol(b, 0.44, 0.34, PAL.roofGold);
    lounger(b, -0.38, 0.38, 0.4);
    lounger(b, 0.36, 0.42, -0.4);
    b.palm(-0.48, -0.18, 0.92);
    b.palm(0.48, -0.04, 0.88);
    b.palm(-0.08, -0.44, 0.84);
    flowerBed(b, -0.42, 0.08, 0.14, 0.1, PAL.blossomPink);
    lampPost(b, -0.16, 0.56, 0.13, 0);
    lampPost(b, 0.18, 0.56, 0.13, 0);
  }

  function buildParcN2(seed, opts) {
    return wrap('parc_n2', PAL.sand, seed, opts, (b) => {
      addParcN2Content(b);
    });
  }

  function buildParcN3(seed, opts) {
    return wrap('parc_n3', PAL.grassBright, seed, opts, (b) => {
      b.cyl(0.8, 0.82, 0.016, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
      // Grand dôme verre monumental
      b.cyl(0.46, 0.48, 0.06, 20, PAL.wallWhite, { x: -0.1, y: 0.01, z: 0.02 });
      b.cyl(0.4, 0.4, 0.03, 18, PAL.waterPool, { x: -0.1, y: 0.045, z: 0.02 }, 'water');
      geodesicDome(b, -0.1, 0.06, 0.02, 0.44, 0x72e6ff, PAL.wallWhite, { sy: 0.78, ribs: 8 });
      // Tour géante + toboggans spiralés extérieurs
      b.cyl(0.092, 0.106, 0.6, 10, PAL.wallWhite, { x: 0.4, y: 0.01, z: -0.2 });
      b.cone(0.108, 0.075, 10, PAL.roofBlue, { x: 0.4, y: 0.61, z: -0.2 });
      spiralSlide(b, 0.34, -0.06, 0.54, 0.23, PAL.indOrange, { turns: 1.85, tubeR: 0.028, y: 0.04 });
      spiralSlide(b, 0.34, -0.06, 0.5, 0.175, 0x4aa8b8, { turns: 1.65, dir: -1, startA: 2.2, tubeR: 0.026, y: 0.04 });
      // Bassin extérieur de réception + pavillon café
      b.cyl(0.21, 0.23, 0.03, 14, PAL.waterPool, { x: 0.32, y: 0.01, z: 0.22 }, 'water');
      pavilion(b, -0.26, 0.46, 0.28, 0.14, 0.14, PAL.roofTerracotta, { y: 0.016 });
      gatehouse(b, 0.08, 0.56, 0x4aa8b8, 0, 0.016);
      parasol(b, 0.14, 0.36, PAL.roofRed, 0.9, 0.016);
      parasol(b, 0.46, 0.38, PAL.roofGold, 0.9, 0.016);
      b.palm(-0.56, 0.24, 0.9, { y: 0.016 });
      b.palm(-0.5, -0.34, 0.86, { y: 0.016 });
      b.palm(0.16, 0.52, 0.82, { y: 0.016 });
      lampPost(b, -0.06, 0.52, 0.13, 0.016);
      lampPost(b, 0.26, 0.5, 0.13, 0.016);
    });
  }

  function buildParcToboggans(seed, opts) {
    return wrap('parc_toboggans', PAL.sand, seed, opts, (b, content) => {
      // Base Parc lagon (n2) conservée
      addSubGroup(content, 'base_parc_n2', -0.18, -0.2, 0.58, 0, addParcN2Content);
      // Extension spécialisée Aire de toboggans triples
      const tx = 0.24, tz = 0.24;
      b.cyl(0.36, 0.38, 0.026, 16, PAL.wallWhite, { x: tx, y: 0, z: tz });
      b.cyl(0.32, 0.32, 0.026, 16, PAL.waterPool, { x: tx, y: 0.01, z: tz }, 'water');
      b.cyl(0.08, 0.095, 0.5, 10, PAL.wallWhite, { x: tx, y: 0.016, z: tz - 0.04 });
      b.box(0.18, 0.032, 0.18, PAL.wallCool, { x: tx, y: 0.5, z: tz - 0.04 });
      spiralSlide(b, tx, tz + 0.02, 0.46, 0.25, PAL.indOrange, { turns: 1.7, startA: 0, tubeR: 0.024, y: 0.026 });
      spiralSlide(b, tx, tz + 0.02, 0.42, 0.2, 0x4aa8b8, { turns: 1.45, startA: 2.1, dir: -1, tubeR: 0.022, y: 0.026 });
      spiralSlide(b, tx, tz + 0.02, 0.38, 0.15, PAL.roofRed, { turns: 1.35, startA: 4.2, tubeR: 0.02, y: 0.026 });
      b.palm(-0.42, 0.34, 0.84);
      parasol(b, -0.22, 0.42, PAL.roofRed, 0.9);
      lampPost(b, -0.34, 0.44, 0.13, 0);
    });
  }

  function buildParcBotanique(seed, opts) {
    return wrap('parc_botanique', PAL.grassPark, seed, opts, (b, content) => {
      // Base Parc lagon (n2) conservée
      addSubGroup(content, 'base_parc_n2', -0.18, -0.22, 0.58, 0, addParcN2Content);
      // Extension spécialisée Jardin botanique : biodôme géodésique turquoise
      const dx = 0.22, dz = 0.24;
      b.cyl(0.32, 0.34, 0.036, 18, PAL.wallWhite, { x: dx, y: 0, z: dz });
      b.tree(dx - 0.1, dz - 0.02, 0.9, PAL.foliagePine, { y: 0.036 });
      b.tree(dx + 0.1, dz - 0.08, 0.82, PAL.grassBright, { y: 0.036 });
      b.palm(dx, dz + 0.02, 0.72, { y: 0.036 });
      geodesicDome(b, dx, 0.036, dz, 0.3, 0x4fdce8, PAL.wallWhite, { sy: 0.86, ribs: 8 });
      flowerBed(b, -0.24, 0.38, 0.24, 0.12, PAL.blossomPink);
      flowerBed(b, -0.02, 0.52, 0.22, 0.1, PAL.indYellow);
      b.tree(-0.46, 0.24, 0.82, PAL.blossomPink);
      bench(b, -0.12, 0.3, 0.4, 0);
      lampPost(b, -0.36, 0.42, 0.13, 0);
    });
  }

  function buildParcZoo(seed, opts) {
    return wrap('parc_zoo', PAL.grassPark, seed, opts, (b, content) => {
      // Base Parc lagon (n2) conservée
      addSubGroup(content, 'base_parc_n2', -0.18, -0.22, 0.58, 0, addParcN2Content);
      // Extension spécialisée Parc zoologique : enclos rocheux (boulders minY >= 0 !)
      const zx = 0.14, zz = 0.28;
      b.cyl(0.28, 0.31, 0.03, 10, PAL.sand, { x: zx - 0.1, y: 0, z: zz });
      // Rochers soigneusement posés (minY >= 0)
      b.dodeca(0.11, PAL.concreteDark, { x: zx - 0.18, y: 0.095, z: zz - 0.06, sy: 0.65 });
      b.dodeca(0.075, PAL.concrete, { x: zx - 0.06, y: 0.07, z: zz - 0.1, sy: 0.68 });
      // Bassin naturel
      b.cyl(0.21, 0.23, 0.024, 12, PAL.waterShallow, { x: zx + 0.22, y: 0, z: zz + 0.02 }, 'water');
      b.dodeca(0.062, PAL.concreteDark, { x: zx + 0.3, y: 0.056, z: zz - 0.06, sy: 0.68 });
      // Clôture bois périmétrique de l'enclos
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.box(0.22, 0.04, 0.016, PAL.wood, {
          x: zx + 0.06 + Math.cos(a) * 0.38, y: 0, z: zz + Math.sin(a) * 0.24, ry: -a + Math.PI / 2,
        });
      }
      // Passerelle d'observation en bois
      b.box(0.32, 0.016, 0.08, PAL.wood, { x: zx + 0.04, y: 0.075, z: zz + 0.18 });
      b.cyl(0.01, 0.01, 0.075, 5, PAL.woodDark, { x: zx - 0.09, y: 0, z: zz + 0.18 });
      b.cyl(0.01, 0.01, 0.075, 5, PAL.woodDark, { x: zx + 0.17, y: 0, z: zz + 0.18 });
      b.tree(-0.42, 0.32, 0.85, PAL.foliageOlive);
      b.tree(0.48, 0.14, 0.78, PAL.grassBright);
      lampPost(b, -0.32, 0.44, 0.13, 0);
    });
  }

  function buildParcGolf(seed, opts) {
    return wrap('parc_golf', PAL.grass, seed, opts, (b, content) => {
      // Base Parc lagon (n2) conservée
      addSubGroup(content, 'base_parc_n2', -0.2, -0.2, 0.56, 0, addParcN2Content);
      // Extension spécialisée Parcours de golf : green, bunkers, drapeau & club-house
      const gx = 0.22, gz = 0.24;
      b.cyl(0.32, 0.36, 0.045, 16, PAL.grassBright, { x: gx, y: 0, z: gz });
      b.cyl(0.2, 0.24, 0.032, 14, 0x7fd44a, { x: gx + 0.04, y: 0.036, z: gz - 0.02 });
      b.cyl(0.11, 0.12, 0.024, 12, PAL.sand, { x: gx - 0.26, y: 0.008, z: gz + 0.16 });
      b.cyl(0.09, 0.1, 0.02, 10, PAL.sand, { x: gx + 0.24, y: 0.008, z: gz + 0.16 });
      b.cyl(0.016, 0.016, 0.01, 8, PAL.indDark, { x: gx + 0.04, y: 0.068, z: gz - 0.02 });
      flag(b, gx + 0.04, gz - 0.02, PAL.roofRed, 0.28, 0.3, 0.068);
      // Petit club-house blanc/vert
      b.box(0.24, 0.11, 0.15, PAL.wallWhite, { x: -0.22, y: 0, z: 0.36, ry: 0.3 });
      b.gable(0.26, 0.065, 0.17, PAL.roofGreen, { x: -0.22, y: 0.11, z: 0.36, ry: 0.3 + Math.PI / 2 });
      b.tree(-0.46, 0.24, 0.85, PAL.foliageOlive);
      b.pine(0.48, -0.04, 0.82);
      lampPost(b, -0.34, 0.44, 0.13, 0);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  5. RÉSERVE NATURELLE (3)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildReserveN1(seed, opts) {
    return wrap('reserve_n1', PAL.grassPark, seed, opts, (b, _r, rng) => {
      // Sentier sinueux en pierre
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        b.cyl(0.056, 0.062, 0.012, 7, PAL.concrete, {
          x: -0.45 + t * 0.9, y: 0, z: Math.sin(t * Math.PI * 1.4) * 0.2,
        });
      }
      // Abri forestier bois & panneau d'accueil
      b.box(0.2, 0.11, 0.14, PAL.wood, { x: -0.14, y: 0, z: -0.2 });
      b.gable(0.24, 0.075, 0.18, PAL.roofGreen, { x: -0.14, y: 0.11, z: -0.2 });
      // Bosquet préservé
      const spots = [[-0.4, -0.24], [-0.28, -0.4], [0.16, -0.34], [0.38, -0.18], [-0.32, 0.32], [0.24, 0.32], [0.02, 0.44], [0.44, 0.18], [-0.48, 0.12]];
      for (const [x, z] of spots) {
        if (rng() > 0.45) b.tree(x, z, rng.range(0.95, 1.3), rng.pick([PAL.foliageOlive, PAL.grassPark, PAL.grassBright]));
        else b.pine(x, z, rng.range(0.9, 1.25));
      }
      // Rochers soigneusement posés (minY >= 0)
      b.dodeca(0.072, PAL.concreteDark, { x: 0.06, y: 0.046, z: -0.12, sy: 0.68 });
      b.dodeca(0.048, PAL.concrete, { x: -0.02, y: 0.031, z: -0.06, sy: 0.68 });
      bush(b, -0.14, 0.26, 1.0, PAL.grassPark);
      bush(b, 0.18, 0.18, 0.9, PAL.foliageOlive);
      bench(b, 0.04, 0.24, 0.2, 0);
    });
  }

  function buildReserveN2(seed, opts) {
    return wrap('reserve_n2', PAL.grassPark, seed, opts, (b) => {
      // Marais fleuri
      b.cyl(0.42, 0.45, 0.02, 14, PAL.waterShallow, { x: 0.06, y: 0, z: 0.04 }, 'water');
      for (const [nx, nz] of [[-0.08, 0.06], [0.14, 0.14], [0.18, -0.08]]) {
        b.cyl(0.055, 0.055, 0.008, 8, PAL.grassBright, { x: nx, y: 0.018, z: nz });
        b.ball(0.016, PAL.blossomPink, { x: nx, y: 0.03, z: nz, detail: 0 }, 'foliage');
      }
      // Observatoire en bois sur pilotis
      for (const [px, pz] of [[-0.4, -0.12], [-0.24, -0.12], [-0.4, 0.04], [-0.24, 0.04]]) {
        b.cyl(0.012, 0.014, 0.24, 5, PAL.woodDark, { x: px, y: 0, z: pz });
      }
      b.box(0.22, 0.14, 0.22, PAL.wood, { x: -0.32, y: 0.24, z: -0.04 });
      b.gable(0.26, 0.09, 0.26, PAL.roofGreen, { x: -0.32, y: 0.38, z: -0.04 });
      // Passerelle bois sur pilotis fermement ancrés au sol (y = 0)
      b.box(0.32, 0.016, 0.08, PAL.wood, { x: -0.08, y: 0.04, z: 0.22, ry: 0.35 });
      const bcs = Math.cos(0.35), bsn = Math.sin(0.35);
      for (const lx of [-0.12, 0, 0.12]) {
        for (const lz of [-0.028, 0.028]) {
          b.cyl(0.009, 0.01, 0.046, 5, PAL.woodDark, {
            x: -0.08 + lx * bcs + lz * bsn,
            y: 0,
            z: 0.22 - lx * bsn + lz * bcs,
          });
        }
      }
      // Kiosque d'information & banc
      b.box(0.14, 0.1, 0.12, PAL.wood, { x: -0.18, y: 0, z: 0.42 });
      b.gable(0.16, 0.055, 0.14, PAL.roofGreen, { x: -0.18, y: 0.1, z: 0.42 });
      bench(b, 0.1, 0.48, -0.2, 0);
      b.pine(0.42, -0.28, 1.15);
      b.tree(0.28, -0.38, 1.05, PAL.foliageOlive);
      b.tree(-0.08, -0.38, 1.15, PAL.grassBright);
      b.tree(0.46, 0.28, 1.0, PAL.foliageOlive);
      b.pine(-0.46, 0.34, 1.0);
      b.tree(-0.46, -0.32, 0.92, PAL.grassBright);
      bush(b, 0.34, 0.42, 1.1, PAL.grassPark);
      bush(b, -0.04, 0.46, 0.95, PAL.foliageOlive);
    });
  }

  function buildReserveN3(seed, opts) {
    return wrap('reserve_n3', PAL.grassPark, seed, opts, (b) => {
      // Étang miroir
      b.cyl(0.42, 0.44, 0.018, 16, PAL.waterShallow, { x: -0.04, y: 0, z: 0.14 }, 'water');
      // Centre éco vitré à toit végétalisé + panneau solaire
      b.box(0.56, 0.22, 0.26, PAL.wallWhite, { x: 0.04, y: 0, z: -0.22 });
      b.box(0.5, 0.14, 0.02, PAL.windowCool, { x: 0.04, y: 0.04, z: -0.085 }, 'glass');
      b.box(0.6, 0.032, 0.3, PAL.grassBright, { x: 0.04, y: 0.22, z: -0.22 });
      b.box(0.18, 0.01, 0.12, PAL.solarBlue, { x: 0.16, y: 0.27, z: -0.22, rx: 0.24, centerY: true }, 'metal');
      // Chalet garde forestier
      b.box(0.18, 0.12, 0.14, PAL.wood, { x: -0.36, y: 0, z: -0.22 });
      b.gable(0.2, 0.07, 0.16, PAL.roofGreen, { x: -0.36, y: 0.12, z: -0.22 });
      // Passerelle surélevée en courbe au-dessus de l'eau
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * 0.1 + (i / 5) * Math.PI * 0.8;
        b.box(0.18, 0.018, 0.085, PAL.wood, {
          x: Math.cos(a) * 0.32, y: 0.11, z: 0.1 + Math.sin(a) * 0.26, ry: -a + Math.PI / 2,
        });
        b.cyl(0.01, 0.01, 0.11, 5, PAL.woodDark, { x: Math.cos(a) * 0.32, y: 0, z: 0.1 + Math.sin(a) * 0.26 });
      }
      // Forêt dense entourant la réserve
      const trees = [[-0.5, -0.28], [-0.36, -0.44], [0.46, -0.32], [0.54, 0.04], [-0.52, 0.18], [0.38, 0.42], [-0.28, 0.46], [0.06, 0.56]];
      trees.forEach(([tx, tz], i) => {
        if (i % 2 === 0) b.pine(tx, tz, 1.02 + (i % 3) * 0.1);
        else b.tree(tx, tz, 1.02, i % 3 === 1 ? PAL.foliageOlive : PAL.grassBright);
      });
      bench(b, -0.14, -0.02, 0, 0);
      lampPost(b, 0.22, -0.04, 0.13, 0);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  6. SITE DE CULTE (3)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildCulteN1(seed, opts) {
    return wrap('culte_n1', PAL.grassPark, seed, opts, (b) => {
      b.box(0.56, 0.012, 0.62, PAL.wallCream, { x: 0, y: 0, z: 0.04 });
      // Nef blanche
      b.box(0.28, 0.22, 0.42, PAL.wallWhite, { x: 0, y: 0.01, z: -0.02 });
      b.gable(0.32, 0.13, 0.46, PAL.roofTerracotta, { x: 0, y: 0.23, z: -0.02 });
      // Clocher élancé
      b.box(0.14, 0.44, 0.14, PAL.wallWhite, { x: 0, y: 0.01, z: 0.2 });
      b.cone(0.11, 0.24, 4, PAL.roofSlate, { x: 0, y: 0.45, z: 0.2, ry: Math.PI / 4 });
      b.cyl(0.008, 0.008, 0.08, 5, PAL.roofGold, { x: 0, y: 0.68, z: 0.2 }, 'metal');
      // Petite sacristie annexe
      pavilion(b, 0.24, -0.12, 0.16, 0.12, 0.2, PAL.roofTerracotta, { y: 0.01, gable: true });
      // Muret, massifs, cyprès & bancs
      flowerBed(b, -0.2, 0.3, 0.16, 0.1, PAL.blossomWhite, 0.012);
      flowerBed(b, 0.2, 0.3, 0.16, 0.1, PAL.blossomWhite, 0.012);
      cypress(b, -0.34, 0.18, 0.92, 0.01);
      cypress(b, 0.34, 0.18, 0.92, 0.01);
      b.tree(-0.44, -0.2, 0.9, PAL.foliageOlive);
      b.tree(0.44, -0.2, 0.9, PAL.foliageOlive);
      b.tree(-0.36, 0.4, 0.82, PAL.grassBright);
      b.tree(0.36, 0.4, 0.82, PAL.grassBright);
      bench(b, -0.16, 0.42, 0, 0.012);
      bench(b, 0.16, 0.42, 0, 0.012);
      lampPost(b, -0.1, 0.34, 0.13, 0.012);
      lampPost(b, 0.1, 0.34, 0.13, 0.012);
    });
  }

  function buildCulteN2(seed, opts) {
    return wrap('culte_n2', PAL.wallCream, seed, opts, (b) => {
      // Plan en croix latine
      b.box(0.34, 0.28, 0.64, PAL.wallWhite, { x: 0, y: 0, z: -0.04 });
      b.box(0.68, 0.26, 0.26, PAL.wallWhite, { x: 0, y: 0, z: -0.08 });
      b.box(0.36, 0.025, 0.66, PAL.roofSlate, { x: 0, y: 0.28, z: -0.04 });
      b.box(0.7, 0.025, 0.28, PAL.roofSlate, { x: 0, y: 0.26, z: -0.08 });
      // Grande coupole centrale blanche
      b.cyl(0.19, 0.21, 0.14, 16, PAL.wallWhite, { x: 0, y: 0.28, z: -0.08 });
      dome(b, 0, 0.42, -0.08, 0.185, PAL.wallWhite, { sy: 1.05 });
      b.cone(0.032, 0.14, 8, PAL.roofGold, { x: 0, y: 0.6, z: -0.08 }, 'metal');
      // Colonnade d'entrée
      columnRow(b, 0, 0.32, 4, 0.26, 0.22, 0.014, PAL.wallWhite, 0);
      b.gable(0.36, 0.09, 0.12, PAL.wallWhite, { x: 0, y: 0.22, z: 0.32 });
      // Fontaine & cloître latéral
      fountain(b, 0, 0.5, 0.1, 0, false);
      hedge(b, -0.34, 0.34, 0.2, 0.04, 0.06, PAL.grassPark, 0);
      hedge(b, 0.34, 0.34, 0.2, 0.04, 0.06, PAL.grassPark, 0);
      flowerBed(b, -0.34, 0.22, 0.18, 0.09, PAL.blossomWhite, 0);
      flowerBed(b, 0.34, 0.22, 0.18, 0.09, PAL.blossomWhite, 0);
      cypress(b, -0.44, -0.28, 0.94, 0);
      cypress(b, 0.44, -0.28, 0.94, 0);
      b.tree(-0.48, 0.3, 0.85, PAL.foliageOlive);
      b.tree(0.48, 0.3, 0.85, PAL.foliageOlive);
      bench(b, -0.2, 0.48, 0.3, 0);
      bench(b, 0.2, 0.48, -0.3, 0);
      lampPost(b, -0.18, 0.38, 0.13, 0);
      lampPost(b, 0.18, 0.38, 0.13, 0);
    });
  }

  function buildCulteN3(seed, opts) {
    return wrap('culte_n3', PAL.wallWhite, seed, opts, (b) => {
      b.cyl(0.7, 0.72, 0.018, 12, PAL.wallCream, { x: 0, y: 0, z: 0 });
      b.cyl(0.4, 0.46, 0.32, 8, PAL.wallWhite, { x: 0, y: 0.018, z: -0.04 });
      // Vitraux verticaux ambre-or sobres
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.box(0.045, 0.24, 0.018, PAL.windowWarm, {
          x: Math.cos(a) * 0.41, y: 0.058, z: -0.04 + Math.sin(a) * 0.41, ry: -a + Math.PI / 2,
        }, 'winWarm');
      }
      // Toit conique épuré + grande flèche sculptée
      b.cone(0.42, 0.32, 8, PAL.wallWhite, { x: 0, y: 0.338, z: -0.04 });
      b.cone(0.14, 0.62, 6, PAL.wallWhite, { x: 0, y: 0.568, z: -0.04 });
      b.cyl(0.012, 0.012, 0.16, 6, PAL.roofGold, { x: 0, y: 1.148, z: -0.04 }, 'metal');
      // 4 contreforts blancs sculptés
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        b.rod(Math.cos(a) * 0.58, 0.018, -0.04 + Math.sin(a) * 0.58, Math.cos(a) * 0.17, 0.62, -0.04 + Math.sin(a) * 0.17, 0.045, 0.018, PAL.wallWhite, { seg: 4 });
      }
      // Bassins miroirs, parterres & cyprès
      for (const sx of [-1, 1]) {
        b.box(0.18, 0.02, 0.12, PAL.wallWhite, { x: sx * 0.28, y: 0.018, z: 0.48 });
        b.box(0.14, 0.016, 0.08, PAL.waterPool, { x: sx * 0.28, y: 0.026, z: 0.48 }, 'water');
        flowerBed(b, sx * 0.48, 0.28, 0.18, 0.1, PAL.blossomWhite, 0.018);
        cypress(b, sx * 0.52, -0.22, 0.96, 0.018);
        cypress(b, sx * 0.44, 0.44, 0.88, 0.018);
        lampPost(b, sx * 0.14, 0.44, 0.14, 0.018);
      }
      bench(b, 0, 0.54, 0, 0.018);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  7. QUARTIER CULTUREL / THÉÂTRE (3)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildTheatreN1(seed, opts) {
    return wrap('theatre_n1', PAL.wallCream, seed, opts, (b) => {
      b.box(0.62, 0.28, 0.38, PAL.wallWhite, { x: 0, y: 0, z: -0.1 });
      b.box(0.64, 0.028, 0.4, PAL.roofBurgundy, { x: 0, y: 0.28, z: -0.1 });
      columnRow(b, 0, 0.14, 5, 0.48, 0.22, 0.018, PAL.wallWhite, 0);
      b.gable(0.6, 0.12, 0.16, PAL.wallWhite, { x: 0, y: 0.22, z: 0.14 });
      b.box(0.46, 0.016, 0.22, PAL.roofBurgundy, { x: 0, y: 0, z: 0.3 });
      // Kiosque billetterie & terrasse café
      pavilion(b, -0.4, 0.26, 0.16, 0.12, 0.16, PAL.roofBurgundy, { y: 0 });
      parasol(b, 0.38, 0.36, PAL.roofBurgundy, 0.88);
      flowerBed(b, -0.34, -0.32, 0.2, 0.1, PAL.roofRed);
      flowerBed(b, 0.34, -0.32, 0.2, 0.1, PAL.roofRed);
      b.tree(-0.48, 0.06, 0.85, PAL.foliageOlive);
      b.tree(0.48, 0.06, 0.85, PAL.blossomPink);
      bench(b, 0, 0.48, 0, 0);
      lampPost(b, -0.24, 0.32, 0.13, 0);
      lampPost(b, 0.24, 0.32, 0.13, 0);
    });
  }

  function buildTheatreN2(seed, opts) {
    return wrap('theatre_n2', PAL.wallCream, seed, opts, (b) => {
      b.box(0.72, 0.3, 0.46, PAL.wallWhite, { x: 0, y: 0, z: -0.1 });
      b.box(0.74, 0.026, 0.48, PAL.roofBurgundy, { x: 0, y: 0.3, z: -0.1 });
      columnRow(b, 0, 0.17, 6, 0.62, 0.26, 0.018, PAL.wallWhite, 0);
      // Ailes latérales basses
      for (const sx of [-1, 1]) {
        pavilion(b, sx * 0.46, -0.02, 0.2, 0.18, 0.3, PAL.wallCool, { y: 0 });
      }
      // Grande coupole dorée
      b.cyl(0.24, 0.26, 0.1, 18, PAL.wallWhite, { x: 0, y: 0.32, z: -0.1 });
      dome(b, 0, 0.42, -0.1, 0.23, PAL.roofGold, { sy: 0.92 }, 'metal');
      b.cone(0.028, 0.1, 6, PAL.roofGold, { x: 0, y: 0.63, z: -0.1 }, 'metal');
      // Esplanade fleurie & fontaine
      flowerBed(b, -0.28, 0.42, 0.22, 0.12, PAL.roofRed);
      flowerBed(b, 0.28, 0.42, 0.22, 0.12, PAL.roofRed);
      fountain(b, 0, 0.42, 0.11, 0, false);
      cypress(b, -0.5, 0.26, 0.88, 0);
      cypress(b, 0.5, 0.26, 0.88, 0);
      bench(b, -0.16, 0.52, 0.3, 0);
      bench(b, 0.16, 0.52, -0.3, 0);
      lampPost(b, -0.32, 0.28, 0.13, 0);
      lampPost(b, 0.32, 0.28, 0.13, 0);
    });
  }

  function buildTheatreN3(seed, opts) {
    return wrap('theatre_n3', PAL.wallCream, seed, opts, (b) => {
      b.cyl(0.8, 0.82, 0.016, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
      b.torus(0.6, 0.008, 4, 28, PAL.wallCool, { x: 0, y: 0.018, z: 0.02, rx: Math.PI / 2 });

      // Socle surélevé et grand escalier en pierre
      b.box(0.86, 0.048, 0.6, PAL.wallWhite, { x: 0, y: 0.016, z: -0.06 });
      b.box(0.54, 0.034, 0.075, PAL.wallWhite, { x: 0, y: 0.016, z: 0.275 });
      b.box(0.58, 0.02, 0.075, PAL.wallCream, { x: 0, y: 0.016, z: 0.34 });
      b.box(0.62, 0.01, 0.055, PAL.wallWhite, { x: 0, y: 0.016, z: 0.395 });

      // Cage de scène blanche et foyer vitré à boiseries chaudes
      b.box(0.48, 0.34, 0.24, PAL.wallWhite, { x: 0, y: 0.064, z: -0.18 });
      b.box(0.5, 0.022, 0.26, PAL.wallCream, { x: 0, y: 0.404, z: -0.18 });
      b.box(0.58, 0.2, 0.16, PAL.wood, { x: 0, y: 0.064, z: 0.06 });
      b.box(0.62, 0.22, 0.08, PAL.windowCool, { x: 0, y: 0.064, z: 0.16 }, 'glass');
      for (const mx of [-0.26, -0.13, 0, 0.13, 0.26]) {
        b.box(0.014, 0.22, 0.02, PAL.roofGold, { x: mx, y: 0.064, z: 0.205 }, 'metal');
      }
      b.box(0.65, 0.018, 0.075, PAL.roofGold, { x: 0, y: 0.274, z: 0.2 }, 'metal');

      // Coques blanches sculptées
      const shells = [
        { z: -0.18, r: 0.36, h: 0.48, rx: -0.32, ry: 0, sx: 1.18, sz: 0.84 },
        { z: -0.01, r: 0.42, h: 0.4, rx: -0.44, ry: 0.16, sx: 1.16, sz: 0.82 },
        { z: 0.12, r: 0.31, h: 0.3, rx: -0.5, ry: -0.18, sx: 1.18, sz: 0.78 },
      ];
      for (const sh of shells) {
        const g = new THREE.SphereGeometry(sh.r, 20, 10, 0, Math.PI, 0, Math.PI * 0.52);
        g.scale(sh.sx, sh.h / sh.r, sh.sz);
        g.rotateX(sh.rx);
        g.rotateY(sh.ry);
        g.translate(0, 0.064, sh.z);
        b.add('solid', colorize(g, PAL.wallWhite));
      }
      const trim = new THREE.TorusGeometry(0.35, 0.01, 5, 22, Math.PI * 0.86);
      trim.scale(1.18, 1.32, 0.84);
      trim.rotateX(-0.32);
      trim.translate(0, 0.068, -0.175);
      b.add('metal', colorize(trim, PAL.roofGold));

      // Bassins miroirs, café terrasse & parterres
      for (const sx of [-1, 1]) {
        b.box(0.2, 0.022, 0.14, PAL.wallWhite, { x: sx * 0.32, y: 0.016, z: 0.44 });
        b.box(0.16, 0.018, 0.1, PAL.waterPool, { x: sx * 0.32, y: 0.024, z: 0.44 }, 'water');
        flowerBed(b, sx * 0.5, 0.24, 0.14, 0.2, PAL.blossomPink, 0.016);
        lampPost(b, sx * 0.16, 0.44, 0.14, 0.016);
      }
      bench(b, -0.12, 0.54, 0.2, 0.016);
      bench(b, 0.12, 0.54, -0.2, 0.016);
      cypress(b, -0.54, -0.18, 1.0, 0.016);
      cypress(b, -0.48, -0.32, 0.88, 0.016);
      cypress(b, 0.54, -0.18, 1.0, 0.016);
      cypress(b, 0.48, -0.32, 0.88, 0.016);
      b.tree(-0.52, 0.38, 0.85, PAL.blossomPink, { y: 0.016 });
      b.tree(0.52, 0.38, 0.85, PAL.blossomPink, { y: 0.016 });
      b.tree(0, 0.6, 0.66, PAL.grassBright, { y: 0.016 });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  8. COMPLEXE DE LOISIRS / DIVERTISSEMENT (6)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildDivertissementN1(seed, opts) {
    return wrap('divertissement_n1', PAL.wallCream, seed, opts, (b) => {
      // Salle communale chaleureuse (pierre claire, toit bordeaux & bois)
      b.box(0.64, 0.24, 0.4, PAL.wallWhite, { x: 0, y: 0, z: -0.08 });
      b.box(0.66, 0.036, 0.42, PAL.roofBurgundy, { x: 0, y: 0.24, z: -0.08 });
      b.box(0.67, 0.014, 0.43, PAL.roofGold, { x: 0, y: 0.228, z: -0.08 }, 'metal');
      b.box(0.42, 0.16, 0.02, PAL.windowCool, { x: 0, y: 0.03, z: 0.125 }, 'glass');
      b.box(0.48, 0.016, 0.12, PAL.wood, { x: 0, y: 0.18, z: 0.18 });
      // Parvis terrasse & parasols
      b.box(0.72, 0.014, 0.28, PAL.sand, { x: 0, y: 0, z: 0.28 });
      parasol(b, -0.22, 0.3, PAL.roofTerracotta, 0.9, 0.014);
      parasol(b, 0.22, 0.3, PAL.roofGold, 0.9, 0.014);
      b.tree(-0.48, 0.22, 0.84, PAL.blossomPink);
      b.tree(0.48, 0.22, 0.84, PAL.blossomPink);
      hedge(b, -0.36, -0.34, 0.2, 0.04, 0.055, PAL.grassPark, 0);
      hedge(b, 0.36, -0.34, 0.2, 0.04, 0.055, PAL.grassPark, 0);
      bench(b, 0, 0.38, 0, 0.014);
      lampPost(b, -0.34, 0.34, 0.13, 0.014);
      lampPost(b, 0.34, 0.34, 0.13, 0.014);
    });
  }

  function buildDivertissementN2(seed, opts) {
    return wrap('divertissement_n2', PAL.wallCream, seed, opts, (b) => {
      b.cyl(0.8, 0.82, 0.014, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
      // Grande salle de spectacles courbée (blanc + verre + corniche dorée)
      curvedWing(b, 0, 0.08, 0.12, 0.48, 0.34, Math.PI * 0.1, Math.PI * 0.9, PAL.wallWhite, {
        capCol: PAL.wallSlate, stripeCol: PAL.windowWarm, stripeMat: 'winWarm', stripeRows: 2,
      });
      // Corniche dorée épousant parfaitement l'arc (rx: -Math.PI/2)
      b.torus(0.482, 0.014, 5, 22, PAL.roofGold, { x: 0, y: 0.354, z: 0.08, rx: -Math.PI / 2, ry: Math.PI * 0.1, arc: Math.PI * 0.8 }, 'metal');
      // Rotonde d'accueil centrale
      b.box(0.28, 0.22, 0.26, PAL.wallWhite, { x: 0, y: 0.014, z: 0.08 });
      b.box(0.3, 0.022, 0.28, PAL.roofBurgundy, { x: 0, y: 0.234, z: 0.08 });
      b.box(0.22, 0.14, 0.02, PAL.windowCool, { x: 0, y: 0.04, z: 0.215 }, 'glass');
      // Pavillons billetterie latéraux
      pavilion(b, -0.44, 0.24, 0.18, 0.16, 0.16, PAL.roofTerracotta, { y: 0.014 });
      pavilion(b, 0.44, 0.24, 0.18, 0.16, 0.16, PAL.roofTerracotta, { y: 0.014 });
      fountain(b, 0, 0.42, 0.12, 0.014, true);
      parasol(b, -0.24, 0.44, PAL.roofBurgundy, 0.88, 0.014);
      parasol(b, 0.24, 0.44, PAL.roofGold, 0.88, 0.014);
      b.palm(-0.5, 0.0, 0.86, { y: 0.014 });
      b.palm(0.5, 0.0, 0.86, { y: 0.014 });
      b.tree(-0.34, 0.52, 0.78, PAL.blossomPink, { y: 0.014 });
      b.tree(0.34, 0.52, 0.78, PAL.blossomPink, { y: 0.014 });
      bench(b, -0.14, 0.56, 0.2, 0.014);
      bench(b, 0.14, 0.56, -0.2, 0.014);
      lampPost(b, -0.22, 0.34, 0.13, 0.014);
      lampPost(b, 0.22, 0.34, 0.13, 0.014);
    });
  }

  function addDivertissementN3Content(b) {
    // Boulevard ensoleillé en pierre claire et bandes sable
    b.cyl(0.8, 0.82, 0.016, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
    b.box(1.0, 0.008, 0.46, PAL.wallWhite, { x: 0, y: 0.014, z: 0.28 });
    b.box(0.68, 0.008, 0.32, PAL.sand, { x: 0, y: 0.018, z: 0.4 });

    // Grande salle festive contemporaine
    b.box(0.76, 0.34, 0.36, PAL.wallWhite, { x: 0, y: 0.016, z: -0.18 });
    b.box(0.78, 0.068, 0.38, PAL.roofTerracotta, { x: 0, y: 0.356, z: -0.18 });
    b.box(0.79, 0.018, 0.39, PAL.wallCream, { x: 0, y: 0.424, z: -0.18 });
    const vault = new THREE.CylinderGeometry(0.18, 0.18, 0.72, 16, 1, false, 0, Math.PI);
    vault.rotateZ(Math.PI / 2);
    vault.scale(1, 0.62, 0.96);
    vault.translate(0, 0.44, -0.18);
    b.add('solid', colorize(vault, PAL.wallWhite));

    // Façade vitrée + lames bois verticales
    b.box(0.62, 0.24, 0.024, PAL.windowCool, { x: 0, y: 0.028, z: 0.005 }, 'glass');
    for (let i = -5; i <= 5; i++) {
      b.box(0.016, 0.26, 0.028, PAL.wood, { x: i * 0.062, y: 0.024, z: 0.018 });
    }
    b.box(0.72, 0.018, 0.024, PAL.roofGold, { x: 0, y: 0.312, z: 0.02 }, 'metal');
    for (let i = -4; i <= 4; i++) {
      b.ball(0.01, PAL.neonGold, { x: i * 0.08, y: 0.321, z: 0.036, detail: 0 }, 'neonGold');
    }

    // Auvent vitré en porte-à-faux
    b.box(0.66, 0.014, 0.18, PAL.windowCool, { x: 0, y: 0.18, z: 0.11 }, 'glass');
    b.box(0.68, 0.016, 0.018, PAL.roofGold, { x: 0, y: 0.184, z: 0.205 }, 'metal');
    for (let i = -3; i <= 3; i++) {
      b.ball(0.009, PAL.neonGold, { x: i * 0.1, y: 0.182, z: 0.218, detail: 0 }, 'neonGold');
    }
    for (const px of [-0.28, -0.09, 0.09, 0.28]) {
      b.cyl(0.009, 0.011, 0.165, 6, PAL.wallWhite, { x: px, y: 0.016, z: 0.18 }, 'metal');
    }

    // Deux pavillons latéraux
    for (const sx of [-1, 1]) {
      b.box(0.18, 0.28, 0.32, PAL.wallWhite, { x: sx * 0.45, y: 0.016, z: -0.06 });
      b.box(0.19, 0.048, 0.33, PAL.roofTerracotta, { x: sx * 0.45, y: 0.296, z: -0.06 });
      b.box(0.14, 0.16, 0.02, PAL.windowCool, { x: sx * 0.45, y: 0.04, z: 0.105 }, 'glass');
      b.box(0.17, 0.014, 0.04, PAL.wood, { x: sx * 0.45, y: 0.21, z: 0.115 });
    }

    fountain(b, 0, 0.44, 0.125, 0.018, true);
    parasol(b, -0.26, 0.36, PAL.roofTerracotta, 0.88, 0.018);
    parasol(b, 0.26, 0.36, PAL.roofRed, 0.88, 0.018);
    b.palm(-0.46, 0.28, 0.9, { y: 0.016 });
    b.palm(0.46, 0.28, 0.9, { y: 0.016 });
    b.palm(-0.34, 0.54, 0.78, { y: 0.016 });
    b.palm(0.34, 0.54, 0.78, { y: 0.016 });
    hedge(b, -0.46, 0.16, 0.14, 0.036, 0.06, PAL.grassPark, 0.016);
    hedge(b, 0.46, 0.16, 0.14, 0.036, 0.06, PAL.grassPark, 0.016);
    bench(b, -0.18, 0.52, 0.3, 0.018);
    bench(b, 0.18, 0.52, -0.3, 0.018);
    lampPost(b, -0.36, 0.44, 0.13, 0.016);
    lampPost(b, 0.36, 0.44, 0.13, 0.016);
  }

  function buildDivertissementN3(seed, opts) {
    return wrap('divertissement_n3', PAL.wallCream, seed, opts, (b) => {
      addDivertissementN3Content(b);
    });
  }

  function buildDivertissementCasino(seed, opts) {
    return wrap('divertissement_casino', PAL.wallCream, seed, opts, (b, content) => {
      // Base Grand palais des fêtes (n3) conservée
      addSubGroup(content, 'base_divertissement_n3', -0.16, -0.24, 0.56, 0, addDivertissementN3Content);
      // Extension spécialisée Grand casino bordeaux & or
      const cx = 0.08, cz = 0.26;
      b.box(0.64, 0.28, 0.32, PAL.roofBurgundy, { x: cx, y: 0, z: cz });
      b.box(0.66, 0.032, 0.34, PAL.roofGold, { x: cx, y: 0.28, z: cz }, 'metal');
      columnRow(b, cx, cz + 0.18, 6, 0.48, 0.22, 0.015, PAL.roofGold, 0);
      b.cyl(0.16, 0.18, 0.08, 16, PAL.wallWhite, { x: cx, y: 0.312, z: cz });
      dome(b, cx, 0.392, cz, 0.155, PAL.roofGold, { sy: 0.9 }, 'metal');
      b.ball(0.024, PAL.neonGold, { x: cx, y: 0.552, z: cz, detail: 1 }, 'neonGold');
      fountain(b, cx, cz + 0.3, 0.095, 0, true);
      b.palm(-0.36, 0.38, 0.82);
      b.palm(0.48, 0.34, 0.82);
      lampPost(b, -0.24, 0.48, 0.13, 0);
      lampPost(b, 0.4, 0.48, 0.13, 0);
    });
  }

  function buildDivertissementArena(seed, opts) {
    return wrap('divertissement_arena', PAL.wallCream, seed, opts, (b, content) => {
      // Base Grand palais des fêtes (n3) conservée
      addSubGroup(content, 'base_divertissement_n3', -0.18, -0.26, 0.54, 0, addDivertissementN3Content);
      // Extension spécialisée Aréna / Stade ovale
      const ax = 0.12, az = 0.26;
      b.cyl(0.36, 0.39, 0.19, 24, PAL.wallWhite, { x: ax, y: 0, z: az, sx: 1.15, sz: 0.82 });
      b.cyl(0.24, 0.24, 0.036, 20, PAL.grassBright, { x: ax, y: 0.165, z: az, sx: 1.15, sz: 0.82 });
      b.torus(0.36, 0.016, 6, 28, PAL.wallWhite, { x: ax, y: 0.195, z: az, rx: Math.PI / 2, sx: 1.15, sy: 0.82 });
      b.torus(0.37, 0.008, 4, 28, PAL.roofGold, { x: ax, y: 0.205, z: az, rx: Math.PI / 2, sx: 1.15, sy: 0.82 }, 'metal');
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const px = ax + Math.cos(a) * 0.34;
        const pz = az + Math.sin(a) * 0.25;
        b.cyl(0.008, 0.012, 0.32, 5, PAL.indSteel, { x: px, y: 0, z: pz }, 'metal');
        b.ball(0.02, PAL.windowWarm, { x: px, y: 0.33, z: pz, detail: 0 }, 'winWarm');
      }
      b.palm(-0.4, 0.36, 0.8);
      b.palm(0.52, 0.16, 0.78);
    });
  }

  function buildDivertissementAttractions(seed, opts) {
    return wrap('divertissement_attractions', PAL.grassBright, seed, opts, (b, content) => {
      // Base Grand palais des fêtes (n3) conservée
      addSubGroup(content, 'base_divertissement_n3', -0.18, -0.26, 0.54, 0, addDivertissementN3Content);
      // Extension spécialisée Parc d'attractions : Grande roue animable ('roue') + manège + stand
      b.cyl(0.48, 0.5, 0.012, 14, PAL.wallCream, { x: 0.06, y: 0, z: 0.26 });
      const wx = -0.12, wz = 0.24, hubY = 0.33;
      for (const sz of [-0.06, 0.06]) {
        b.rod(wx - 0.14, 0.01, wz + sz, wx, hubY, wz + sz * 0.7, 0.013, 0.01, PAL.wallWhite, {}, 'metal');
        b.rod(wx + 0.14, 0.01, wz + sz, wx, hubY, wz + sz * 0.7, 0.013, 0.01, PAL.wallWhite, {}, 'metal');
      }
      b.box(0.36, 0.024, 0.19, PAL.wallCool, { x: wx, y: 0.01, z: wz });
      const roue = createFerrisWheel(0.24);
      roue.position.set(wx, hubY, wz);
      content.add(roue);
      // Carrousel coloré
      const cx = 0.28, cz = 0.28;
      b.cyl(0.14, 0.16, 0.026, 14, PAL.wallWhite, { x: cx, y: 0.01, z: cz });
      b.cyl(0.022, 0.026, 0.18, 8, PAL.roofGold, { x: cx, y: 0.036, z: cz }, 'metal');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.cyl(0.004, 0.004, 0.13, 4, PAL.roofGold, { x: cx + Math.cos(a) * 0.1, y: 0.036, z: cz + Math.sin(a) * 0.1 }, 'metal');
        b.box(0.03, 0.03, 0.03, i % 2 === 0 ? PAL.roofRed : PAL.roofBlue, { x: cx + Math.cos(a) * 0.1, y: 0.068, z: cz + Math.sin(a) * 0.1 });
      }
      b.cone(0.16, 0.09, 12, PAL.roofRed, { x: cx, y: 0.165, z: cz });
      b.ball(0.018, PAL.neonGold, { x: cx, y: 0.265, z: cz, detail: 0 }, 'neonGold');
      // Stand festif
      b.box(0.14, 0.088, 0.1, PAL.wallWhite, { x: 0.42, y: 0.01, z: 0.02 });
      b.gable(0.16, 0.05, 0.12, PAL.roofTerracotta, { x: 0.42, y: 0.098, z: 0.02 });
      lampPost(b, -0.34, 0.42, 0.13, 0.012);
      lampPost(b, 0.44, 0.4, 0.13, 0.012);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  9. TOURISME / STATION BALNÉAIRE (8)
  // ═══════════════════════════════════════════════════════════════════════════

  function addTourismeN1Content(b) {
    // Eau turquoise côté +Z
    b.box(1.04, 0.018, 0.4, PAL.waterPool, { x: 0, y: 0.002, z: 0.36 }, 'water');
    // Cabanes bois & blanc
    b.box(0.2, 0.13, 0.18, PAL.wood, { x: -0.3, y: 0.005, z: -0.22 });
    b.gable(0.24, 0.085, 0.22, PAL.roofTerracotta, { x: -0.3, y: 0.135, z: -0.22 });
    b.box(0.18, 0.12, 0.16, PAL.wallWhite, { x: 0.24, y: 0.005, z: -0.24, ry: -0.2 });
    b.gable(0.22, 0.075, 0.2, PAL.roofBlue, { x: 0.24, y: 0.125, z: -0.24, ry: -0.2 });
    // Poste de secours plage
    b.box(0.08, 0.08, 0.08, PAL.wallWhite, { x: -0.02, y: 0.06, z: -0.14 });
    b.gable(0.1, 0.04, 0.1, PAL.roofRed, { x: -0.02, y: 0.14, z: -0.14 });
    for (const [lx, lz] of [[-0.05, -0.17], [0.01, -0.17], [-0.05, -0.11], [0.01, -0.11]]) {
      b.cyl(0.006, 0.006, 0.06, 4, PAL.woodDark, { x: lx, y: 0, z: lz });
    }
    // Parasols, transats, palmiers & buissons
    parasol(b, -0.26, 0.06, PAL.roofRed);
    parasol(b, 0.0, 0.04, PAL.roofBlue);
    parasol(b, 0.28, 0.08, PAL.roofGold);
    lounger(b, -0.18, 0.08, 0.1);
    lounger(b, 0.08, 0.06, -0.1);
    b.palm(-0.48, -0.12, 0.96);
    b.palm(0.46, -0.16, 0.92);
    bush(b, -0.1, -0.36, 0.9, PAL.grassPark);
    lampPost(b, -0.36, -0.06, 0.13, 0);
  }

  function buildTourismeN1(seed, opts) {
    return wrap('tourisme_n1', PAL.sand, seed, opts, (b) => {
      addTourismeN1Content(b);
    });
  }

  function addTourismeN2Content(b) {
    // Hôtel blanc balnéaire à accents rouge corail
    b.box(0.7, 0.44, 0.28, PAL.wallWhite, { x: 0, y: 0, z: -0.2 });
    b.box(0.72, 0.04, 0.3, PAL.roofRed, { x: 0, y: 0.44, z: -0.2 });
    b.windows(0.7, 0.36, 0.28, 5, 4, { x: 0, y: 0.04, z: -0.2 }, PAL.windowWarm);
    for (const by of [0.14, 0.26, 0.38]) {
      b.box(0.68, 0.012, 0.045, PAL.wallWhite, { x: 0, y: by, z: -0.045 });
    }
    // Piscine turquoise en terrasse
    b.box(0.58, 0.026, 0.32, PAL.wallWhite, { x: 0, y: 0, z: 0.2 });
    b.box(0.5, 0.02, 0.24, PAL.waterPool, { x: 0, y: 0.014, z: 0.2 }, 'water');
    // Bar de plage / pergola
    pavilion(b, -0.44, -0.18, 0.16, 0.12, 0.2, PAL.wood, { y: 0, gable: true });
    parasol(b, -0.34, 0.22, PAL.roofRed);
    parasol(b, 0.34, 0.22, PAL.roofRed);
    lounger(b, -0.2, 0.42, 0);
    lounger(b, 0.2, 0.42, 0);
    b.palm(-0.48, 0.08, 0.94);
    b.palm(0.48, 0.08, 0.94);
    b.palm(-0.32, 0.44, 0.84);
    b.palm(0.32, 0.44, 0.84);
    hedge(b, 0, 0.44, 0.22, 0.036, 0.055, PAL.grassPark, 0);
    lampPost(b, -0.34, 0.02, 0.13, 0);
    lampPost(b, 0.34, 0.02, 0.13, 0);
  }

  function buildTourismeN2(seed, opts) {
    return wrap('tourisme_n2', PAL.sand, seed, opts, (b) => {
      addTourismeN2Content(b);
    });
  }

  function addTourismeN3Content(b) {
    // Eau turquoise remplissant le bassin
    b.cyl(0.85, 0.85, 0.014, 6, PAL.waterPool, { x: 0, y: 0, z: 0 }, 'water');
    b.box(1.12, 0.032, 0.62, PAL.sand, { x: 0, y: 0, z: -0.22 });
    // Complexe d'hôtels courbés de luxe blanc/rouge
    curvedWing(b, 0, -0.02, 0.28, 0.52, 0.52, Math.PI * 0.12, Math.PI * 0.88, PAL.wallWhite, {
      capCol: PAL.roofRed, stripeCol: PAL.windowWarm, stripeRows: 4,
    });
    // Piscine à débordement
    b.cyl(0.25, 0.27, 0.03, 16, PAL.wallWhite, { x: 0, y: 0.02, z: -0.02 });
    b.cyl(0.21, 0.21, 0.022, 16, PAL.waterPool, { x: 0, y: 0.035, z: -0.02 }, 'water');
    // Villa côtière annexe
    pavilion(b, 0.46, -0.32, 0.18, 0.14, 0.16, PAL.roofTerracotta, { y: 0.032, gable: true });
    // Ponton marina + voiliers
    b.box(0.08, 0.03, 0.36, PAL.wood, { x: 0, y: 0.012, z: 0.36 });
    sailboat(b, -0.24, 0.42, 0.45, 0.95, PAL.wallWhite, 0.01);
    sailboat(b, 0.24, 0.44, -0.35, 0.9, PAL.roofRed, 0.01);
    parasol(b, -0.36, 0.0, PAL.roofRed, 0.88, 0.032);
    parasol(b, 0.36, 0.0, PAL.roofGold, 0.88, 0.032);
    b.palm(-0.48, 0.06, 0.92, { y: 0.016 });
    b.palm(0.48, 0.06, 0.92, { y: 0.016 });
    b.palm(-0.14, 0.14, 0.78, { y: 0.024 });
    b.palm(0.14, 0.14, 0.78, { y: 0.024 });
    lampPost(b, -0.18, 0.04, 0.13, 0.032);
    lampPost(b, 0.18, 0.04, 0.13, 0.032);
  }

  function buildTourismeN3(seed, opts) {
    return wrap('tourisme_n3', PAL.sand, seed, opts, (b) => {
      addTourismeN3Content(b);
    });
  }

  function buildTourismeLuxe(seed, opts) {
    return wrap('tourisme_luxe', PAL.wallCream, seed, opts, (b, content) => {
      // Base Grand resort côtier (n3) conservée
      addSubGroup(content, 'base_tourisme_n3', -0.16, -0.22, 0.56, 0, addTourismeN3Content);
      // Extension spécialisée Palace de luxe en voile blanche & or
      const lx = 0.24, lz = 0.24;
      b.cyl(0.32, 0.34, 0.02, 18, PAL.wallWhite, { x: lx, y: 0, z: lz });
      b.cyl(0.16, 0.21, 0.72, 14, PAL.wallWhite, { x: lx, y: 0.02, z: lz - 0.06, sx: 1.3, sz: 0.72 });
      for (let i = 0; i < 6; i++) {
        b.cyl(0.17, 0.18, 0.015, 14, PAL.roofGold, { x: lx, y: 0.12 + i * 0.1, z: lz - 0.06, sx: 1.3, sz: 0.72 }, 'metal');
      }
      b.cyl(0.12, 0.16, 0.05, 14, PAL.roofGold, { x: lx, y: 0.74, z: lz - 0.06, sx: 1.3, sz: 0.72 }, 'metal');
      helipad(b, lx, 0.79, lz - 0.06, 0.095);
      // Piscine à débordement turquoise
      b.cyl(0.22, 0.24, 0.028, 16, PAL.waterPool, { x: lx - 0.04, y: 0.014, z: lz + 0.16 }, 'water');
      parasol(b, lx - 0.28, lz + 0.14, PAL.roofGold, 0.88);
      parasol(b, lx + 0.22, lz + 0.18, PAL.roofGold, 0.88);
      b.palm(-0.36, 0.38, 0.84);
      lampPost(b, -0.22, 0.44, 0.13, 0);
    });
  }

  function buildTourismeCamping(seed, opts) {
    return wrap('tourisme_camping', PAL.grassPark, seed, opts, (b, content) => {
      // Base Plage aménagée (n1) conservée
      addSubGroup(content, 'base_tourisme_n1', -0.16, -0.22, 0.58, 0, addTourismeN1Content);
      // Extension spécialisée Camping nature : tentes colorées, feu de camp & pins
      const cx = 0.22, cz = 0.26;
      tent(b, cx - 0.18, cz - 0.1, PAL.indOrange, 0.95, 0.65);
      tent(b, cx + 0.16, cz - 0.08, PAL.roofBlue, 0.88, -0.75);
      tent(b, cx - 0.12, cz + 0.18, PAL.roofRed, 0.84, 2.2);
      tent(b, cx + 0.18, cz + 0.16, PAL.indYellow, 0.88, -2.3);
      b.cyl(0.056, 0.066, 0.016, 8, PAL.concreteDark, { x: cx, y: 0, z: cz + 0.04 });
      b.cone(0.034, 0.068, 6, PAL.neonOrange, { x: cx, y: 0.016, z: cz + 0.04 }, 'neonOrange');
      b.box(0.12, 0.02, 0.028, PAL.wood, { x: cx, y: 0, z: cz - 0.09 });
      b.box(0.028, 0.02, 0.12, PAL.wood, { x: cx - 0.12, y: 0, z: cz + 0.04 });
      b.pine(-0.46, 0.28, 0.96);
      b.pine(0.48, -0.06, 0.92);
      b.pine(0.44, 0.36, 0.88);
      b.pine(-0.24, 0.44, 0.9);
    });
  }

  function buildTourismeThalasso(seed, opts) {
    return wrap('tourisme_thalasso', PAL.wallCream, seed, opts, (b, content) => {
      // Base Hôtel balnéaire (n2) conservée
      addSubGroup(content, 'base_tourisme_n2', -0.14, -0.24, 0.58, 0, addTourismeN2Content);
      // Extension spécialisée Centre thalasso : dômes spa blancs/bleus & bassin thermal
      b.cyl(0.44, 0.46, 0.018, 18, PAL.wallWhite, { x: 0.08, y: 0, z: 0.26 });
      b.cyl(0.24, 0.26, 0.024, 16, PAL.waterPool, { x: 0.08, y: 0.012, z: 0.42 }, 'water');
      dome(b, 0.08, 0.018, 0.18, 0.19, PAL.wallWhite, { sy: 0.85 });
      b.torus(0.19, 0.008, 5, 20, 0x5caac2, { x: 0.08, y: 0.024, z: 0.18, rx: Math.PI / 2 });
      dome(b, -0.18, 0.018, 0.28, 0.13, PAL.roofBlue, { sy: 0.82 }, 'glass');
      dome(b, 0.34, 0.018, 0.28, 0.13, PAL.roofBlue, { sy: 0.82 }, 'glass');
      b.palm(-0.38, 0.4, 0.82);
      b.palm(0.48, 0.36, 0.82);
      bench(b, -0.22, 0.48, 0.3, 0.018);
      lampPost(b, 0.38, 0.48, 0.13, 0.018);
    });
  }

  function buildTourismeMarina(seed, opts) {
    return wrap('tourisme_marina', PAL.waterShallow, seed, opts, (b, content) => {
      b.cyl(0.85, 0.85, 0.014, 6, PAL.waterPool, { x: 0, y: 0, z: 0 }, 'water');
      // Quai portant la base Hôtel balnéaire (n2) + capitainerie
      b.box(0.94, 0.068, 0.56, PAL.wallCream, { x: 0, y: 0, z: -0.25 });
      addSubGroup(content, 'base_tourisme_n2', -0.1, -0.27, 0.52, 0, addTourismeN2Content);
      const baseRef = content.getObjectByName('base_tourisme_n2');
      if (baseRef) baseRef.position.y = 0.068;
      // Capitainerie bleue
      b.box(0.24, 0.16, 0.18, PAL.wallWhite, { x: 0.3, y: 0.068, z: -0.14 });
      b.box(0.26, 0.03, 0.2, PAL.roofBlue, { x: 0.3, y: 0.228, z: -0.14 });
      // Pontons en T
      b.box(0.075, 0.035, 0.56, PAL.wood, { x: 0, y: 0.01, z: 0.26 });
      b.box(0.68, 0.035, 0.065, PAL.wood, { x: 0, y: 0.01, z: 0.34 });
      // Voiliers amarrés
      sailboat(b, -0.26, 0.16, 0.1, 0.9, PAL.wallWhite, 0.012);
      sailboat(b, 0.24, 0.14, -0.1, 0.9, PAL.indOrange, 0.012);
      sailboat(b, -0.2, 0.5, 0.2, 0.82, PAL.wallWhite, 0.012);
      sailboat(b, 0.24, 0.48, -0.25, 0.86, PAL.roofBlue, 0.012);
    });
  }

  function buildTourismeDigue(seed, opts) {
    return wrap('tourisme_digue', PAL.sand, seed, opts, (b, content) => {
      // Digue côtière blanche épousant proprement le bord de l'hexagone
      b.seawall(0.728, 0.13);
      // Base Hôtel balnéaire (n2) protégée en retrait
      addSubGroup(content, 'base_tourisme_n2', 0, -0.2, 0.62, 0, addTourismeN2Content);
      // Promenade front de mer aménagée
      b.box(0.84, 0.016, 0.22, PAL.wallCream, { x: 0, y: 0, z: 0.26 });
      parasol(b, -0.26, 0.26, PAL.roofRed, 0.88, 0.016);
      parasol(b, 0, 0.26, PAL.roofBlue, 0.88, 0.016);
      parasol(b, 0.26, 0.26, PAL.roofGold, 0.88, 0.016);
      bench(b, -0.14, 0.32, 0, 0.016);
      bench(b, 0.14, 0.32, 0, 0.016);
      b.palm(-0.42, 0.18, 0.84);
      b.palm(0.42, 0.18, 0.84);
      lampPost(b, -0.34, 0.32, 0.13, 0.016);
      lampPost(b, 0.34, 0.32, 0.13, 0.016);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  10. GOUVERNEMENT (3)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildGouvernementN1(seed, opts) {
    return wrap('gouvernement_n1', PAL.wallCream, seed, opts, (b) => {
      b.box(0.84, 0.028, 0.56, PAL.wallWhite, { x: 0, y: 0, z: -0.06 });
      b.box(0.64, 0.26, 0.32, PAL.wallWhite, { x: 0, y: 0.028, z: -0.12 });
      b.box(0.66, 0.028, 0.34, PAL.roofSlate, { x: 0, y: 0.288, z: -0.12 });
      columnRow(b, 0, 0.09, 6, 0.52, 0.24, 0.016, PAL.wallWhite, 0.028);
      b.gable(0.6, 0.1, 0.14, PAL.wallWhite, { x: 0, y: 0.268, z: 0.09 });
      // Ailes annexes latérales
      pavilion(b, -0.44, -0.1, 0.18, 0.18, 0.24, PAL.roofSlate, { y: 0.028 });
      pavilion(b, 0.44, -0.1, 0.18, 0.18, 0.24, PAL.roofSlate, { y: 0.028 });
      parkingBay(b, 0, 0.42, 3, 0, 0);
      flag(b, -0.26, 0.28, PAL.roofBlue, 0.24);
      flag(b, 0.26, 0.28, PAL.roofRed, 0.24);
      b.tree(-0.48, 0.28, 0.85, PAL.foliageOlive);
      b.tree(0.48, 0.28, 0.85, PAL.foliageOlive);
      hedge(b, -0.28, 0.3, 0.14, 0.036, 0.055, PAL.grassPark, 0);
      hedge(b, 0.28, 0.3, 0.14, 0.036, 0.055, PAL.grassPark, 0);
      bench(b, -0.14, 0.26, 0, 0);
      bench(b, 0.14, 0.26, 0, 0);
      lampPost(b, -0.22, 0.22, 0.13, 0);
      lampPost(b, 0.22, 0.22, 0.13, 0);
    });
  }

  function buildGouvernementN2(seed, opts) {
    return wrap('gouvernement_n2', PAL.wallCream, seed, opts, (b) => {
      b.box(0.96, 0.028, 0.78, PAL.wallWhite, { x: 0, y: 0, z: 0 });
      b.box(0.84, 0.24, 0.26, PAL.wallWhite, { x: 0, y: 0.028, z: -0.14 });
      b.box(0.44, 0.32, 0.36, PAL.wallWhite, { x: 0, y: 0.028, z: -0.14 });
      b.windows(0.84, 0.18, 0.26, 6, 2, { x: 0, y: 0.052, z: -0.14 }, PAL.windowCool, 'glass');
      columnRow(b, 0, 0.08, 6, 0.38, 0.28, 0.015, PAL.wallWhite, 0.028);
      b.gable(0.46, 0.1, 0.12, PAL.wallWhite, { x: 0, y: 0.308, z: 0.08 });
      // Grande coupole dorée
      b.cyl(0.2, 0.22, 0.14, 18, PAL.wallWhite, { x: 0, y: 0.348, z: -0.14 });
      dome(b, 0, 0.488, -0.14, 0.195, PAL.roofGold, { sy: 1.02 }, 'metal');
      b.cone(0.032, 0.14, 8, PAL.roofGold, { x: 0, y: 0.68, z: -0.14 }, 'metal');
      fountain(b, 0, 0.34, 0.12, 0.024, false);
      flag(b, -0.26, 0.24, PAL.roofBlue, 0.26, 0, 0.028);
      flag(b, 0.26, 0.24, PAL.roofGold, 0.26, 0, 0.028);
      hedge(b, -0.32, 0.34, 0.24, 0.045, 0.08, PAL.grassPark, 0.028);
      hedge(b, 0.32, 0.34, 0.24, 0.045, 0.08, PAL.grassPark, 0.028);
      flowerBed(b, -0.32, 0.2, 0.2, 0.08, PAL.blossomWhite, 0.028);
      flowerBed(b, 0.32, 0.2, 0.2, 0.08, PAL.blossomWhite, 0.028);
      cypress(b, -0.46, 0.28, 0.9, 0.028);
      cypress(b, 0.46, 0.28, 0.9, 0.028);
      bench(b, -0.16, 0.44, 0.3, 0.028);
      bench(b, 0.16, 0.44, -0.3, 0.028);
      lampPost(b, -0.22, 0.36, 0.13, 0.028);
      lampPost(b, 0.22, 0.36, 0.13, 0.028);
    });
  }

  function buildGouvernementN3(seed, opts) {
    return wrap('gouvernement_n3', PAL.wallCream, seed, opts, (b) => {
      b.cyl(0.8, 0.82, 0.016, 6, PAL.wallCream, { x: 0, y: 0, z: 0 });
      b.box(1.04, 0.028, 0.52, PAL.wallWhite, { x: 0, y: 0.016, z: -0.16 });
      b.box(0.94, 0.024, 0.44, PAL.wallCream, { x: 0, y: 0.044, z: -0.16 });
      b.box(0.42, 0.016, 0.07, PAL.wallWhite, { x: 0, y: 0.016, z: 0.13 });
      b.box(0.38, 0.03, 0.05, PAL.wallCream, { x: 0, y: 0.016, z: 0.09 });

      b.box(0.9, 0.26, 0.28, PAL.wallWhite, { x: 0, y: 0.068, z: -0.18 });
      b.windows(0.9, 0.2, 0.28, 8, 2, { x: 0, y: 0.096, z: -0.18 }, PAL.windowCool, 'glass');
      b.box(0.93, 0.028, 0.31, PAL.wallCream, { x: 0, y: 0.328, z: -0.18 });
      b.box(0.88, 0.018, 0.26, PAL.roofSlate, { x: 0, y: 0.356, z: -0.18 });
      b.box(0.42, 0.31, 0.34, PAL.wallWhite, { x: 0, y: 0.068, z: -0.16 });
      b.box(0.45, 0.028, 0.37, PAL.wallCream, { x: 0, y: 0.378, z: -0.16 });
      b.box(0.44, 0.012, 0.012, PAL.roofGold, { x: 0, y: 0.372, z: 0.028 }, 'metal');
      b.box(0.11, 0.16, 0.02, PAL.woodDark, { x: 0, y: 0.068, z: 0.01 });

      columnRow(b, 0, -0.008, 10, 0.84, 0.26, 0.015, PAL.wallWhite, 0.068);
      columnRow(b, 0, 0.04, 4, 0.3, 0.31, 0.018, PAL.wallWhite, 0.068);
      b.gable(0.42, 0.088, 0.09, PAL.wallWhite, { x: 0, y: 0.406, z: 0.015 });

      b.cyl(0.195, 0.21, 0.14, 18, PAL.wallWhite, { x: 0, y: 0.406, z: -0.18 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        b.cyl(0.011, 0.012, 0.13, 6, PAL.wallCream, { x: Math.cos(a) * 0.2, y: 0.41, z: -0.18 + Math.sin(a) * 0.2 });
      }
      b.torus(0.205, 0.01, 5, 24, PAL.wallCream, { x: 0, y: 0.546, z: -0.18, rx: Math.PI / 2 });
      dome(b, 0, 0.546, -0.18, 0.192, PAL.roofGold, { sy: 0.9 }, 'metal');
      b.cyl(0.036, 0.046, 0.065, 10, PAL.wallWhite, { x: 0, y: 0.708, z: -0.18 });
      b.cone(0.022, 0.12, 8, PAL.roofGold, { x: 0, y: 0.77, z: -0.18 }, 'metal');

      b.box(0.36, 0.02, 0.34, PAL.wallWhite, { x: 0, y: 0.016, z: 0.38 });
      b.box(0.3, 0.016, 0.28, PAL.waterShallow, { x: 0, y: 0.024, z: 0.38 }, 'water');

      flag(b, -0.28, 0.24, PAL.roofBlue, 0.27, 0.2, 0.016);
      flag(b, -0.28, 0.48, PAL.roofGold, 0.24, 0.2, 0.016);
      flag(b, 0.28, 0.24, PAL.roofGold, 0.27, -0.2, 0.016);
      flag(b, 0.28, 0.48, PAL.roofRed, 0.24, -0.2, 0.016);
      for (const sx of [-1, 1]) {
        gatehouse(b, sx * 0.32, 0.58, PAL.roofGold, 0, 0.016);
        hedge(b, sx * 0.4, 0.38, 0.12, 0.038, 0.24, PAL.grassPark, 0.016);
        flowerBed(b, sx * 0.4, 0.16, 0.12, 0.08, PAL.blossomWhite, 0.016);
        cypress(b, sx * 0.52, 0.16, 0.92, 0.016);
        cypress(b, sx * 0.48, 0.44, 0.85, 0.016);
        b.tree(sx * 0.54, -0.12, 0.84, PAL.foliageOlive, { y: 0.016 });
        bench(b, sx * 0.2, 0.56, 0, 0.016);
        lampPost(b, sx * 0.22, 0.38, 0.14, 0.016);
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  11. DIPLOMATIQUE (3)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildDiplomatiqueN1(seed, opts) {
    return wrap('diplomatique_n1', PAL.grassPark, seed, opts, (b) => {
      b.box(0.68, 0.014, 0.64, PAL.wallCream, { x: 0, y: 0, z: 0.02 });
      b.box(0.46, 0.26, 0.28, PAL.wallWhite, { x: 0, y: 0.014, z: -0.12 });
      b.box(0.48, 0.024, 0.3, PAL.roofBlue, { x: 0, y: 0.274, z: -0.12 });
      b.windows(0.46, 0.2, 0.28, 4, 2, { x: 0, y: 0.04, z: -0.12 }, PAL.windowWarm);
      gatehouse(b, -0.26, 0.38, PAL.roofBlue, 0, 0.014);
      flag(b, -0.2, 0.22, PAL.roofBlue, 0.24, 0, 0.014);
      flag(b, 0, 0.22, PAL.roofGold, 0.24, 0, 0.014);
      flag(b, 0.2, 0.22, PAL.roofRed, 0.24, 0, 0.014);
      flowerBed(b, 0.18, 0.34, 0.2, 0.09, PAL.blossomWhite, 0.014);
      hedge(b, -0.34, -0.12, 0.06, 0.04, 0.38, PAL.grassPark, 0.014);
      hedge(b, 0.34, -0.12, 0.06, 0.04, 0.38, PAL.grassPark, 0.014);
      b.tree(-0.46, 0.22, 0.85, PAL.foliageOlive);
      b.tree(0.46, 0.22, 0.85, PAL.foliageOlive);
      bench(b, 0.04, 0.38, 0, 0.014);
      lampPost(b, -0.12, 0.32, 0.13, 0.014);
      lampPost(b, 0.12, 0.32, 0.13, 0.014);
    });
  }

  function buildDiplomatiqueN2(seed, opts) {
    return wrap('diplomatique_n2', PAL.grassPark, seed, opts, (b) => {
      b.cyl(0.7, 0.72, 0.016, 12, PAL.wallCream, { x: 0, y: 0, z: 0 });
      for (const sx of [-1, 1]) {
        b.box(0.26, 0.26, 0.36, PAL.wallWhite, { x: sx * 0.34, y: 0.016, z: -0.06 });
        b.box(0.28, 0.028, 0.38, PAL.roofBlue, { x: sx * 0.34, y: 0.276, z: -0.06 });
        b.windows(0.26, 0.2, 0.36, 2, 2, { x: sx * 0.34, y: 0.04, z: -0.06 }, PAL.windowWarm);
        cypress(b, sx * 0.5, 0.22, 0.9, 0.016);
        b.tree(sx * 0.46, -0.34, 0.78, PAL.foliageOlive, { y: 0.016 });
      }
      fountain(b, 0, 0.02, 0.14, 0.016, false);
      gatehouse(b, 0, -0.44, PAL.roofBlue, 0, 0.016);
      const cols = [PAL.roofRed, PAL.roofBlue, PAL.roofGold, PAL.roofGreen, PAL.roofViolet];
      cols.forEach((c, i) => flag(b, -0.32 + i * 0.16, 0.34, c, 0.24, 0, 0.016));
      flowerBed(b, -0.26, -0.36, 0.24, 0.12, PAL.blossomWhite, 0.016);
      flowerBed(b, 0.26, -0.36, 0.24, 0.12, PAL.blossomWhite, 0.016);
      bench(b, -0.18, 0.18, 0.5, 0.016);
      bench(b, 0.18, 0.18, -0.5, 0.016);
      lampPost(b, -0.2, 0.42, 0.13, 0.016);
      lampPost(b, 0.2, 0.42, 0.13, 0.016);
    });
  }

  function buildDiplomatiqueN3(seed, opts) {
    return wrap('diplomatique_n3', PAL.grassPark, seed, opts, (b) => {
      b.cyl(0.8, 0.82, 0.016, 6, PAL.wallWhite, { x: 0, y: 0, z: 0 });
      curvedWing(b, 0, 0.04, 0.28, 0.48, 0.34, Math.PI * 0.15, Math.PI * 0.85, PAL.wallWhite, {
        capCol: PAL.roofGold, stripeCol: PAL.windowCool, stripeMat: 'glass', stripeRows: 3,
      });
      // Chancelleries latérales
      for (const sx of [-1, 1]) {
        pavilion(b, sx * 0.48, -0.02, 0.18, 0.2, 0.28, 0x4f6d9e, { y: 0.016 });
        flowerBed(b, sx * 0.36, 0.24, 0.2, 0.12, sx < 0 ? PAL.roofRed : PAL.roofBlue, 0.016);
        cypress(b, sx * 0.5, 0.34, 0.9, 0.016);
        b.tree(sx * 0.38, -0.44, 0.78, PAL.blossomPink, { y: 0.016 });
        lampPost(b, sx * 0.2, 0.28, 0.13, 0.016);
      }
      gatehouse(b, 0, 0.62, 0x4f6d9e, 0, 0.016);
      fountain(b, 0, 0.08, 0.15, 0.016, true);
      bench(b, -0.18, 0.26, 0.4, 0.016);
      bench(b, 0.18, 0.26, -0.4, 0.016);
      const cols = [PAL.roofRed, PAL.roofBlue, PAL.roofGold, PAL.roofGreen, PAL.neonCyan, PAL.roofViolet, PAL.indOrange];
      cols.forEach((c, i) => {
        const a = Math.PI * 0.15 + (i / (cols.length - 1)) * Math.PI * 0.7;
        flag(b, Math.cos(a) * 0.54, 0.08 + Math.sin(a) * 0.4, c, 0.26, 0, 0.016);
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  12. BASE MILITAIRE (3)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildMilitaireN1(seed, opts) {
    return wrap('militaire_n1', PAL.concrete, seed, opts, (b, content) => {
      // Caserne sobre
      b.box(0.54, 0.2, 0.28, PAL.concreteDark, { x: -0.08, y: 0, z: -0.14 });
      b.box(0.56, 0.024, 0.3, PAL.foliagePine, { x: -0.08, y: 0.2, z: -0.14 });
      b.windows(0.54, 0.12, 0.28, 4, 1, { x: -0.08, y: 0.05, z: -0.14 }, PAL.windowCool, 'glass');
      // Mirador + petit radar rotatif (nommé 'radar')
      const mx = 0.36, mz = 0.24;
      for (const [ox, oz] of [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]]) {
        b.rod(mx + ox, 0, mz + oz, mx + ox * 0.8, 0.38, mz + oz * 0.8, 0.01, 0.008, PAL.indSteel, {}, 'metal');
      }
      b.box(0.14, 0.1, 0.14, PAL.concreteDark, { x: mx, y: 0.38, z: mz });
      b.box(0.16, 0.02, 0.16, PAL.indDark, { x: mx, y: 0.48, z: mz });
      const radar = createRadar(0.65);
      radar.position.set(mx, 0.5, mz);
      content.add(radar);
      // Véhicule & dépôt matériel
      vehicle(b, -0.22, 0.26, 0.4, PAL.foliagePine, PAL.concreteDark, 'neonOrange', PAL.neonOrange, 0.9);
      b.cyl(0.042, 0.042, 0.085, 8, PAL.foliagePine, { x: -0.34, y: 0, z: 0.14 });
      b.cyl(0.042, 0.042, 0.085, 8, PAL.indDark, { x: -0.24, y: 0, z: 0.14 });
      gatehouse(b, 0.04, 0.42, PAL.foliagePine, 0, 0);
      // Clôture périmétrique
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.box(0.5, 0.06, 0.016, PAL.indSteel, {
          x: Math.cos(a) * 0.64, y: 0, z: Math.sin(a) * 0.64, ry: -a + Math.PI / 2,
        }, 'metal');
      }
      b.pine(-0.46, 0.28, 0.85);
      b.pine(0.42, -0.28, 0.82);
      lampPost(b, -0.1, 0.38, 0.13, 0);
    });
  }

  function buildMilitaireN2(seed, opts) {
    return wrap('militaire_n2', PAL.asphalt, seed, opts, (b, content) => {
      // Hangars blindés voûtés en demi-cylindre posés sur dalle
      for (const hx of [-0.28, 0.12]) {
        const arch = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 12, 1, false, 0, Math.PI);
        arch.rotateZ(Math.PI / 2);
        arch.rotateY(Math.PI / 2);
        arch.translate(hx, 0.02, -0.22);
        b.add('solid', colorize(arch, PAL.concreteDark));
        b.box(0.32, 0.02, 0.44, PAL.indDark, { x: hx, y: 0, z: -0.22 });
      }
      // Héliport + hélicoptère aux patins posés
      helipad(b, -0.24, 0, 0.28, 0.19, { beaconMat: 'neonOrange', beaconCol: PAL.neonOrange });
      helicopter(b, -0.24, 0.016, 0.28, 0.5, 0.88, PAL.foliagePine, PAL.indDark);
      // Socle + radar rotatif animable (nommé 'radar')
      b.box(0.2, 0.22, 0.2, PAL.concreteDark, { x: 0.36, y: 0, z: 0.18 });
      const radar = createRadar(1.05);
      radar.position.set(0.36, 0.22, 0.18);
      content.add(radar);
      // Dépôt carburant, cabine contrôle & véhicule
      b.cyl(0.055, 0.055, 0.12, 10, PAL.wallCool, { x: 0.42, y: 0, z: -0.22 });
      b.cyl(0.055, 0.055, 0.12, 10, PAL.wallCool, { x: 0.42, y: 0, z: -0.06 });
      gatehouse(b, 0.08, 0.44, PAL.foliagePine, 0, 0);
      vehicle(b, 0.06, 0.2, 0.15, PAL.foliagePine, PAL.concreteDark, 'neonOrange', PAL.neonOrange, 0.9);
      b.pine(-0.5, 0.06, 0.82);
      b.pine(0.5, 0.34, 0.78);
      lampPost(b, -0.02, 0.38, 0.13, 0);
    });
  }

  function buildMilitaireN3(seed, opts) {
    return wrap('militaire_n3', PAL.asphalt, seed, opts, (b, content) => {
      // Piste de décollage balisée rouge/ambre
      b.box(0.28, 0.01, 1.12, PAL.indDark, { x: -0.26, y: 0.002, z: 0 });
      for (let i = 0; i < 6; i++) {
        const pz = -0.44 + i * 0.176;
        b.box(0.03, 0.014, 0.075, PAL.roadLine, { x: -0.26, y: 0.004, z: pz });
        b.ball(0.01, i % 2 === 0 ? PAL.neonRed : PAL.neonOrange, { x: -0.41, y: 0.018, z: pz, detail: 0 }, i % 2 === 0 ? 'neonRed' : 'neonOrange');
        b.ball(0.01, i % 2 === 0 ? PAL.neonRed : PAL.neonOrange, { x: -0.11, y: 0.018, z: pz, detail: 0 }, i % 2 === 0 ? 'neonRed' : 'neonOrange');
      }
      // Radôme géant blanc stratégique
      b.box(0.36, 0.24, 0.38, PAL.concreteDark, { x: 0.28, y: 0, z: -0.2 });
      b.cyl(0.18, 0.2, 0.08, 14, PAL.indDark, { x: 0.28, y: 0.24, z: -0.2 });
      b.ball(0.19, PAL.wallWhite, { x: 0.28, y: 0.44, z: -0.2, detail: 2 });
      b.torus(0.195, 0.01, 5, 20, PAL.roofRed, { x: 0.28, y: 0.32, z: -0.2, rx: Math.PI / 2 });
      // Hangar voûté latéral + dépôts carburant
      const arch = new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12, 1, false, 0, Math.PI);
      arch.rotateZ(Math.PI / 2);
      arch.rotateY(Math.PI / 2);
      arch.translate(0.16, 0.016, 0.18);
      b.add('solid', colorize(arch, PAL.concreteDark));
      b.box(0.24, 0.016, 0.3, PAL.indDark, { x: 0.16, y: 0, z: 0.18 });
      // Radar rotatif secondaire (nommé 'radar')
      b.box(0.16, 0.18, 0.16, PAL.concreteDark, { x: 0.36, y: 0, z: 0.34 });
      const radar = createRadar(0.95);
      radar.position.set(0.36, 0.18, 0.34);
      content.add(radar);
      // Véhicule & guérite
      vehicle(b, 0.02, 0.44, 1.5, PAL.foliagePine, PAL.concreteDark, 'neonOrange', PAL.neonOrange, 0.88);
      gatehouse(b, 0.06, -0.44, PAL.foliagePine, 0, 0);
      b.pine(-0.5, -0.24, 0.8);
      b.pine(-0.5, 0.28, 0.8);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  13. SPATIOPORT (3)
  // ═══════════════════════════════════════════════════════════════════════════

  function buildSpatioportN1(seed, opts) {
    return wrap('spatioport_n1', PAL.concrete, seed, opts, (b) => {
      // Pas de tir bétonné
      b.cyl(0.36, 0.42, 0.045, 8, PAL.concreteDark, { x: 0, y: 0, z: 0 });
      b.torus(0.32, 0.012, 4, 16, PAL.indYellow, { x: 0, y: 0.048, z: 0, rx: Math.PI / 2 });
      rocket(b, 0, 0.045, 0, 0.85, { stripeCol: PAL.roofRed });
      // Poste de contrôle + mât balise ancré
      b.box(0.24, 0.14, 0.18, PAL.wallWhite, { x: -0.44, y: 0, z: 0.24 });
      b.box(0.18, 0.055, 0.02, PAL.windowCool, { x: -0.44, y: 0.06, z: 0.335 }, 'glass');
      b.cyl(0.005, 0.01, 0.038, 6, PAL.indSteel, { x: -0.44, y: 0.135, z: 0.24 }, 'metal');
      b.ball(0.016, PAL.neonCyan, { x: -0.44, y: 0.17, z: 0.24, detail: 0 }, 'neonCyan');
      // Réservoirs & véhicule de service
      b.cyl(0.048, 0.048, 0.16, 10, PAL.wallWhite, { x: 0.42, y: 0, z: -0.22 });
      dome(b, 0.42, 0.16, -0.22, 0.048, PAL.wallWhite, { sy: 0.8 });
      b.cyl(0.048, 0.048, 0.16, 10, PAL.wallWhite, { x: 0.42, y: 0, z: -0.06 });
      dome(b, 0.42, 0.16, -0.06, 0.048, PAL.wallWhite, { sy: 0.8 });
      car(b, -0.18, 0.44, 0.6, PAL.wallWhite, 0, 0.92);
      b.tree(0.38, 0.34, 0.72, PAL.foliageOlive);
      lampPost(b, -0.28, 0.38, 0.13, 0);
      lampPost(b, 0.28, 0.42, 0.13, 0);
    });
  }

  function buildSpatioportN2(seed, opts) {
    return wrap('spatioport_n2', PAL.concrete, seed, opts, (b) => {
      // Hall de montage vertical blanc/ardoise
      b.box(0.34, 0.44, 0.32, PAL.wallWhite, { x: -0.34, y: 0, z: -0.18 });
      b.box(0.36, 0.032, 0.34, PAL.indDark, { x: -0.34, y: 0.44, z: -0.18 });
      b.box(0.2, 0.34, 0.02, PAL.indDark, { x: -0.34, y: 0, z: -0.015 });
      // Pas de tir surélevé
      b.cyl(0.34, 0.38, 0.065, 8, PAL.concreteDark, { x: 0.2, y: 0, z: 0.12 });
      b.torus(0.3, 0.012, 4, 16, PAL.indYellow, { x: 0.2, y: 0.068, z: 0.12, rx: Math.PI / 2 });
      // Tour en treillis rouge
      latticeTower(b, 0.36, -0.06, 0.68, 0.1, PAL.roofRed, 0.065);
      b.box(0.14, 0.022, 0.028, PAL.indSteel, { x: 0.28, y: 0.52, z: 0.04, ry: -0.8 }, 'metal');
      // Fusée à 2 boosters
      rocket(b, 0.2, 0.065, 0.12, 1.0, { boosters: 2, stripeCol: PAL.indOrange, finCol: PAL.indDark });
      // Réservoirs cryogéniques, annexe de contrôle & véhicule
      b.cyl(0.048, 0.048, 0.16, 10, PAL.wallWhite, { x: 0.04, y: 0, z: -0.32 });
      dome(b, 0.04, 0.16, -0.32, 0.048, PAL.wallWhite, { sy: 0.8 });
      b.cyl(0.048, 0.048, 0.16, 10, PAL.wallWhite, { x: 0.16, y: 0, z: -0.32 });
      dome(b, 0.16, 0.16, -0.32, 0.048, PAL.wallWhite, { sy: 0.8 });
      pavilion(b, -0.34, 0.28, 0.24, 0.14, 0.18, PAL.roofSlate, { y: 0 });
      car(b, -0.1, 0.44, 0.3, PAL.wallWhite, 0, 0.92);
      b.tree(-0.54, 0.16, 0.72, PAL.foliageOlive);
      lampPost(b, -0.2, 0.42, 0.13, 0);
    });
  }

  function buildSpatioportN3(seed, opts) {
    return wrap('spatioport_n3', PAL.concrete, seed, opts, (b) => {
      b.cyl(0.8, 0.82, 0.016, 6, PAL.concrete, { x: 0, y: 0, z: 0 });
      b.box(0.56, 0.008, 0.12, PAL.asphalt, { x: -0.06, y: 0.014, z: 0.24, ry: -0.35 });

      b.cyl(0.32, 0.37, 0.072, 8, PAL.concreteDark, { x: 0.22, y: 0.016, z: -0.02 });
      b.cyl(0.28, 0.29, 0.016, 8, PAL.concrete, { x: 0.22, y: 0.088, z: -0.02 });
      b.torus(0.265, 0.01, 4, 16, PAL.indYellow, { x: 0.22, y: 0.105, z: -0.02, rx: Math.PI / 2 });
      b.box(0.18, 0.018, 0.36, PAL.indDark, { x: 0.22, y: 0.088, z: -0.02 });

      latticeTower(b, 0.42, -0.14, 0.86, 0.11, PAL.wallWhite, 0.088);
      for (const ay of [0.32, 0.54, 0.74]) {
        b.rod(0.39, ay, -0.11, 0.26, ay, -0.04, 0.01, 0.008, PAL.indSteel, {}, 'metal');
        b.box(0.032, 0.022, 0.032, PAL.roofRed, { x: 0.27, y: ay - 0.01, z: -0.05 });
      }
      b.box(0.098, 0.014, 0.098, PAL.wallWhite, { x: 0.42, y: 0.942, z: -0.14 }, 'metal');
      b.cyl(0.005, 0.008, 0.075, 5, PAL.wallWhite, { x: 0.42, y: 0.952, z: -0.14 }, 'metal');
      b.ball(0.016, PAL.neonRed, { x: 0.42, y: 1.028, z: -0.14, detail: 0 }, 'neonRed');

      b.cyl(0.006, 0.01, 0.56, 5, PAL.wallWhite, { x: 0.04, y: 0.088, z: -0.22 }, 'metal');
      b.cyl(0.007, 0.007, 0.08, 5, PAL.roofRed, { x: 0.04, y: 0.56, z: -0.22 }, 'metal');

      rocket(b, 0.22, 0.098, -0.02, 1.14, { boosters: 2, stripeCol: PAL.roofRed, finCol: PAL.indDark });
      b.cyl(0.064, 0.064, 0.04, 12, PAL.roofRed, { x: 0.22, y: 0.78, z: -0.02 });

      for (const tx of [-0.14, -0.02]) {
        b.cyl(0.048, 0.048, 0.16, 12, PAL.wallWhite, { x: tx, y: 0.016, z: -0.36 });
        dome(b, tx, 0.176, -0.36, 0.048, PAL.wallWhite, { sy: 0.8 });
        b.torus(0.049, 0.006, 4, 12, PAL.roofRed, { x: tx, y: 0.12, z: -0.36, rx: Math.PI / 2 });
      }

      b.box(0.36, 0.2, 0.28, PAL.wallWhite, { x: -0.34, y: 0.016, z: 0.18 });
      b.box(0.38, 0.024, 0.3, PAL.roofSlate, { x: -0.34, y: 0.216, z: 0.18 });
      b.windows(0.36, 0.14, 0.28, 3, 1, { x: -0.34, y: 0.056, z: 0.18 }, PAL.windowCool, 'glass');
      b.box(0.14, 0.014, 0.08, PAL.wood, { x: -0.34, y: 0.12, z: 0.35 });
      b.cyl(0.105, 0.115, 0.028, 16, PAL.wallCool, { x: -0.34, y: 0.24, z: 0.18 });
      dome(b, -0.34, 0.268, 0.18, 0.1, PAL.windowCool, { sy: 0.82 }, 'glass');
      b.torus(0.102, 0.006, 4, 16, PAL.wallWhite, { x: -0.34, y: 0.27, z: 0.18, rx: Math.PI / 2 });

      b.cyl(0.075, 0.095, 0.16, 10, PAL.wallWhite, { x: -0.36, y: 0.016, z: -0.26 });
      b.cyl(0.024, 0.032, 0.06, 8, PAL.indSteel, { x: -0.36, y: 0.176, z: -0.26 }, 'metal');
      b.lathe(
        [
          [0.001, 0], [0.04, 0.008], [0.08, 0.028], [0.115, 0.06],
          [0.122, 0.066], [0.112, 0.068], [0.075, 0.036], [0.035, 0.016], [0.001, 0.01],
        ],
        16, PAL.wallWhite, { x: -0.36, y: 0.25, z: -0.24, rx: 0.72, ry: -0.65 }
      );
      b.rod(-0.36, 0.25, -0.24, -0.31, 0.31, -0.18, 0.005, 0.004, PAL.indDark, {}, 'metal');
      b.ball(0.012, PAL.indDark, { x: -0.31, y: 0.31, z: -0.18, detail: 0 }, 'metal');

      // Annexe technique, véhicules & verdure
      car(b, -0.02, 0.34, -0.35, PAL.wallWhite, 0.016, 0.9);
      car(b, 0.18, 0.42, 1.2, PAL.indOrange, 0.016, 0.88);
      gatehouse(b, 0.0, 0.56, PAL.roofSlate, 0, 0.016);
      b.tree(-0.54, 0.22, 0.76, PAL.foliageOlive, { y: 0.016 });
      b.tree(-0.18, 0.44, 0.7, PAL.grassPark, { y: 0.016 });
      hedge(b, -0.42, 0.42, 0.18, 0.032, 0.055, PAL.grassPark, 0.016);
      lampPost(b, -0.16, 0.34, 0.13, 0.016);
      lampPost(b, 0.08, 0.48, 0.13, 0.016);
    });
  }

  const builders = {
    hopital_n1: buildHopitalN1,
    hopital_n2: buildHopitalN2,
    hopital_n3: buildHopitalN3,
    hopital_urgences: buildHopitalUrgences,
    hopital_recherche: buildHopitalRecherche,
    hopital_maternite: buildHopitalMaternite,
    hopital_reeducation: buildHopitalReeducation,

    campus_n1: buildCampusN1,
    campus_n2: buildCampusN2,
    campus_n3: buildCampusN3,
    campus_medicale: buildCampusMedicale,
    campus_observatoire: buildCampusObservatoire,
    campus_numerique: buildCampusNumerique,
    campus_robotique: buildCampusRobotique,

    securite_n1: buildSecuriteN1,
    securite_n2: buildSecuriteN2,
    securite_n3: buildSecuriteN3,
    securite_pompiers: buildSecuritePompiers,
    securite_commissariat: buildSecuriteCommissariat,
    securite_video: buildSecuriteVideo,
    securite_gardecotes: buildSecuriteGardecotes,

    parc_n1: buildParcN1,
    parc_n2: buildParcN2,
    parc_n3: buildParcN3,
    parc_toboggans: buildParcToboggans,
    parc_botanique: buildParcBotanique,
    parc_zoo: buildParcZoo,
    parc_golf: buildParcGolf,

    reserve_n1: buildReserveN1,
    reserve_n2: buildReserveN2,
    reserve_n3: buildReserveN3,

    culte_n1: buildCulteN1,
    culte_n2: buildCulteN2,
    culte_n3: buildCulteN3,

    theatre_n1: buildTheatreN1,
    theatre_n2: buildTheatreN2,
    theatre_n3: buildTheatreN3,

    divertissement_n1: buildDivertissementN1,
    divertissement_n2: buildDivertissementN2,
    divertissement_n3: buildDivertissementN3,
    divertissement_casino: buildDivertissementCasino,
    divertissement_arena: buildDivertissementArena,
    divertissement_attractions: buildDivertissementAttractions,

    tourisme_n1: buildTourismeN1,
    tourisme_n2: buildTourismeN2,
    tourisme_n3: buildTourismeN3,
    tourisme_luxe: buildTourismeLuxe,
    tourisme_camping: buildTourismeCamping,
    tourisme_thalasso: buildTourismeThalasso,
    tourisme_marina: buildTourismeMarina,
    tourisme_digue: buildTourismeDigue,

    gouvernement_n1: buildGouvernementN1,
    gouvernement_n2: buildGouvernementN2,
    gouvernement_n3: buildGouvernementN3,

    diplomatique_n1: buildDiplomatiqueN1,
    diplomatique_n2: buildDiplomatiqueN2,
    diplomatique_n3: buildDiplomatiqueN3,

    militaire_n1: buildMilitaireN1,
    militaire_n2: buildMilitaireN2,
    militaire_n3: buildMilitaireN3,

    spatioport_n1: buildSpatioportN1,
    spatioport_n2: buildSpatioportN2,
    spatioport_n3: buildSpatioportN3,
  };

  return { CATALOG, builders };
}

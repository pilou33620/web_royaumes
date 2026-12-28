// ─────────────────────────────────────────────────────────────────────────────
//  arbres_forets.js — Modèles 3D stylisés d'arbres, arbustes et forêts hexagonales
//  Inspiré de la capture fournie (ambiance heure dorée, plateaux hexagonaux blancs,
//  palmiers courbés, feuillus ronds olive/dorés/prunes, sapins élancés, cyprès,
//  buissons fleuris et touffes d'herbe dorée).
//
//  Conçu pour Three.js (tested with r187) :
//   - Aucune dépendance externe autre que Three.js
//   - Géométries propres avec couleurs par sommet (gradients d'ensoleillement & AO)
//   - Normales lissées radialement pour les houppiers (rendu velouté stylisé)
//   - Compatible InstancedMesh, saisons, vent (shader optionnel) et export .GLB
//   - Échelle de référence : hexagone pointy-top de rayon R = 1.0 (compatible web_cites)
// ─────────────────────────────────────────────────────────────────────────────

// Tous les matériaux reçoivent les effets de surface du moteur (patchSurface : neige, givre, pluie, ombres de nuages, sécheresse, brouillards,
// feuillage peint) et son vent (uWind, rafales) ; lanternes et lave s'allument la nuit (nuit), le feuillage suit les saisons (saison).
import { patchSurface } from '../../engine/shared.js';

/** Générateur pseudo-aléatoire déterministe (Mulberry32). */
export function makeRng(seed = 1) {
  let s = typeof seed === 'string'
    ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
    : (seed >>> 0) || 1;
  const rng = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (a, b) => a + (b - a) * rng();
  rng.int = (a, b) => Math.floor(rng.range(a, b + 1));
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return rng;
}

/** Palette fidèle à la capture (heure dorée chaude + ombres olive/prune). */
export const PALETTE = {
  // Écorces & bois
  barkPalm: [0x825b3d, 0x9b704d, 0x704d33],
  barkBroad: [0x594030, 0x6b4d38, 0x493426],
  barkPine: [0x473629, 0x574233],

  // Palmiers (base vert mousse sombre -> pointes dorées ensoleillées)
  palm: [
    { base: 0x4a5b24, mid: 0x89982c, tip: 0xdbc94f },
    { base: 0x526428, mid: 0x98a634, tip: 0xe3cf58 },
    { base: 0x3f5020, mid: 0x77892b, tip: 0xc2bc46 },
  ],
  coconut: 0x6b4326,

  // Feuillus ronds (variantes visibles sur les falaises hexagonales à gauche)
  broadleafOlive: [
    { bot: 0x4a5427, mid: 0x727c32, top: 0xa1a644 },
    { bot: 0x404a23, mid: 0x66722f, top: 0x91993e },
  ],
  broadleafGold: [
    { bot: 0x6d722a, mid: 0xa4a23b, top: 0xd9cb52 },
    { bot: 0x7a782b, mid: 0xb6ac42, top: 0xe5d45e },
  ],
  broadleafPlum: [
    { bot: 0x594459, mid: 0x856684, top: 0xb292ad },
    { bot: 0x634d60, mid: 0x93718f, top: 0xc0a0b8 },
  ],

  // Sapins / conifères élancés (droite de la capture, près de la zone industrielle)
  pine: [
    { bot: 0x1c3a26, mid: 0x2c5f38, top: 0x4c8a48 },
    { bot: 0x224430, mid: 0x356a40, top: 0x5c9650 },
    { bot: 0x183222, mid: 0x265434, top: 0x427a44 },
  ],

  // Cyprès méditerranéens (village & parvis du monument en bas à droite)
  cypress: [
    { bot: 0x1c3a20, mid: 0x2c5a2e, top: 0x4c803a },
    { bot: 0x224226, mid: 0x336434, top: 0x568a40 },
  ],

  // Sous-bois, arbustes fleuris, herbes dorées et rochers
  bush: [
    { bot: 0x3a431f, mid: 0x5e692c, top: 0x868f3c },
    { bot: 0x454d22, mid: 0x6f7831, top: 0x989f41 },
  ],
  bushFleur: { bot: 0x2c5c28, mid: 0x4a8c38, top: 0x7cbc50 },
  palmNain: { base: 0x2c7030, mid: 0x4fa03a, tip: 0xa4d452 },
  bushMauve: { bot: 0x513f52, mid: 0x7c617c, top: 0xa98aa4 },
  flowerRed: [0xe8404a, 0xff6a5c, 0xf2487a, 0xff9ab0],
  flowerMauve: [0xb484c4, 0xd1a4db, 0x9a6cad],
  grassGold: { bot: 0x6e6c2b, mid: 0xa89f3f, top: 0xd9cb68 },
  grassOlive: { bot: 0x4f5a23, mid: 0x7e8a33, top: 0xb2b54c },
  grassThick: { bot: 0x5c6922, mid: 0x9fb032, top: 0xe0e15c },
  rock: { bot: 0x686a70, mid: 0x94969c, top: 0xc2c4c8 },

  // Flore des photos 2 & 3 (marais, plage, blé, tulipes)
  lilyPad: { bot: 0x3f7e2b, mid: 0x66ad38, top: 0x96d44b },
  lotus: [0xd973e6, 0xf2a4fa, 0xc35ad6],
  lotusCore: 0xffd84a,
  pitcher: { bot: 0x8fa824, mid: 0xc8d838, top: 0xf1f05f },
  cattailStem: { bot: 0x4e6625, mid: 0x789235, top: 0xa4b848 },
  cattailHead: 0x683c20,
  pampa: { bot: 0x8d7438, mid: 0xd0b258, top: 0xf5df8b },
  fern: { bot: 0x3e6f24, mid: 0x6da132, top: 0xaec946 },
  tulip: [0x6c2fc9, 0x8f4ce6, 0xa864f2, 0xc789fc],
  wheat: { bot: 0xc47e14, mid: 0xf2ae24, top: 0xffe466 },

  // Sols de tuiles hexagonales
  soilRed: 0x86442b,
  soilRedDark: 0x63301f,
  soilOlive: 0x938d3f,
  soilMoss: 0x5f5f34,
  soilPark: 0xa49b4f,
  soilSand: 0xd9a87c,
  soilSandDark: 0xb48058,
  soilMud: 0x6d4736,
  soilWater: 0x7b5b47,
  soilWheat: 0xc89a38,
  cliffWhite: 0xe6e5ee,
};

/** Catalogue descriptif (utilisé par le viewer et le manifeste GLB). */
export const CATALOG = [
  // Arbres individuels
  { id: 'palmier', label: 'Palmier courbé', category: 'arbres', desc: 'Stipe annelé courbé, couronne de 10 palmes plumeuses retombantes et noix de coco.' },
  { id: 'palmier_nain', label: 'Palmier nain', category: 'arbres', desc: 'Jeune palmier bas / touffe dense de palmes arquées des plateaux.' },
  { id: 'feuillu_olive', label: 'Feuillu rond (olive)', category: 'arbres', desc: 'Houppier rond multi-lobes à normales radiales veloutées, teinte olive chaude.' },
  { id: 'feuillu_dore', label: 'Feuillu rond (doré)', category: 'arbres', desc: 'Variante ensoleillée jaune-olive des hauteurs de falaises.' },
  { id: 'feuillu_prune', label: 'Feuillu rond (prune)', category: 'arbres', desc: 'Variante stylisée mauve/prune visible dans les bosquets de gauche.' },
  { id: 'feuillu_etage', label: 'Feuillu parasol étagé', category: 'arbres', desc: 'Tronc fourchu portant trois nuages de feuillage en étages asymétriques.' },
  { id: 'sapin', label: 'Sapin élancé', category: 'arbres', desc: 'Conifère haut et effilé à 5 étages étoilés, inspiré de la forêt de droite.' },
  { id: 'sapin_jeune', label: 'Sapin compact', category: 'arbres', desc: 'Jeune conifère à 4 étages pour varier les lisières de pinède.' },
  { id: 'cypres', label: 'Cyprès méditerranéen', category: 'arbres', desc: 'Silhouette en flamme effilée, vue autour des maisons et de la place.' },

  // Sous-bois & détails
  { id: 'buisson', label: 'Buisson olive', category: 'sous-bois', desc: 'Arbuste bas à 3 lobes souples pour garnir le pied des arbres.' },
  { id: 'buisson_fleur', label: 'Buisson fleuri corail', category: 'sous-bois', desc: 'Arbuste ponctué de fleurs corail et orangées (parvis & village).' },
  { id: 'buisson_mauve', label: 'Buisson mauve', category: 'sous-bois', desc: 'Arbuste lavande/prune typique des terrasses hexagonales.' },
  { id: 'herbe_doree', label: 'Touffe d’herbe dorée', category: 'sous-bois', desc: 'Brins courbés lumineux captant le contre-jour doré.' },
  { id: 'herbe_epaisse', label: 'Massif d’herbe épaisse', category: 'sous-bois', desc: 'Tapis dense et lumineux jaune-olive bordant rails et falaises.' },
  { id: 'rocher', label: 'Rocher stylisé', category: 'sous-bois', desc: 'Ensemble de pierres facettées aux nuances gris-lavande.' },
  // Flore des photos marais, plage, prairie & blé
  { id: 'nenuphar', label: 'Nénuphar fleuri', category: 'sous-bois', desc: 'Bouquet de feuilles échancrées vert vif et lotus rose-violet flottant.' },
  { id: 'sarracenie', label: 'Sarracénie jaune', category: 'sous-bois', desc: 'Plante-pichet élancée jaune chartreuse émergeant des marais.' },
  { id: 'massette', label: 'Massette de marais', category: 'sous-bois', desc: 'Roseaux fins coiffés d’épis brun velours des eaux peu profondes.' },
  { id: 'pampa', label: 'Plumet de pampa', category: 'sous-bois', desc: 'Hautes herbes blondes côtières ondulant au vent doré.' },
  { id: 'fougere', label: 'Fougère tropicale', category: 'sous-bois', desc: 'Larges frondes arquées vert tendre bordant palmeraies et berges.' },
  { id: 'tulipe_violette', label: 'Tulipes violettes', category: 'sous-bois', desc: 'Touffe vive de tulipes mauves et violettes en calice (prairie & rails).' },
  { id: 'ble', label: 'Touffe de blé doré', category: 'sous-bois', desc: 'Épis denses ambre-or prêts à instancier en grand champ.' },

  // Nouveaux monuments & décors issus des 4 dernières photos
  { id: 'arbre_fruitier', label: 'Pommier / Arbre fruitier', category: 'monuments', desc: 'Feuillu vert lumineux chargé de pommes rouges brillantes et de jeunes pousses.' },
  { id: 'rocher_volcanique', label: 'Rocher volcanique & lave', category: 'monuments', desc: 'Basalte sombre veiné de magma incandescent orange et rouge.' },
  { id: 'eolienne', label: 'Éolienne côtière', category: 'monuments', desc: 'Mât blanc effilé, socle à anneau orange, nacelle et rotor à 3 pales.' },
  { id: 'phare', label: 'Phare rouge & blanc', category: 'monuments', desc: 'Tour rayée sur socle rocheux, galerie noire et lanterne dorée lumineuse.' },
  { id: 'montgolfiere', label: 'Montgolfière rayée', category: 'monuments', desc: 'Ballon orange et crème à côtes, nacelle en osier et brûleur lumineux.' },
  { id: 'voilier', label: 'Voilier côtier', category: 'monuments', desc: 'Coque bois à ligne rouge, mât, grand-voile crème et foc corail.' },
  { id: 'biodome', label: 'Biodôme géodésique', category: 'monuments', desc: 'Serre géodésique turquoise vitrée à armature dorée abritant des palmiers.' },

  // Forêts & tuiles hexagonales complètes
  { id: 'foret_palmeraie', label: 'Palmeraie hexagonale', category: 'forets', desc: 'Tuile de plateau terre rouge avec 6 palmiers, palmiers nains, buissons et herbe dorée.' },
  { id: 'foret_feuillue', label: 'Bois feuillu mixte', category: 'forets', desc: 'Bosquet mêlant feuillus olive, dorés et prunes avec sous-bois mauve.' },
  { id: 'foret_coniferes', label: 'Pinède dense', category: 'forets', desc: 'Forêt serrée de 11 sapins élancés de hauteurs variées avec rochers.' },
  { id: 'foret_mixte', label: 'Lisière / Bocage', category: 'forets', desc: 'Transition de terrasse mêlant palmiers, feuillus, cyprès et buissons fleuris.' },
  { id: 'foret_parc_cypres', label: 'Bosquet de cyprès', category: 'forets', desc: 'Composition urbaine de cyprès élancés, arbre d’ornement et arbustes fleuris.' },
  { id: 'foret_marais', label: 'Marais fleuri', category: 'forets', desc: 'Eau peu profonde ambre/boue avec nénuphars fleuris, sarracénies, massettes et pampa.' },
  { id: 'foret_ble', label: 'Champ de blé doré', category: 'forets', desc: 'Tuile agricole recouverte de rangées serrées de blé mûr doré.' },
  { id: 'foret_prairie', label: 'Prairie aux tulipes', category: 'forets', desc: 'Prairie ensoleillée parsemée de tulipes violettes, feuillus dorés et herbes épaisses.' },
  { id: 'foret_plage', label: 'Berge / Plage côtière', category: 'forets', desc: 'Sable pêche-doré, palmiers côtiers inclinés, pampa blonde et fougères.' },
  { id: 'foret_volcan', label: 'Cratère volcanique', category: 'forets', desc: 'Basalte sombre, cratère de lave incandescente, fumée et sapins calcinés.' },
  { id: 'foret_verger', label: 'Verger de pommiers', category: 'forets', desc: 'Tuile bordée de terre rouge plantée de pommiers lumineux chargés de fruits.' },
  { id: 'foret_pivot', label: 'Ferme à pivot circulaire', category: 'forets', desc: 'Cultures dorées en cercles concentriques avec bras d’irrigation métallique.' },
  { id: 'foret_vigne', label: 'Parcelle de vignes', category: 'forets', desc: 'Motif géométrique en trèfle bordé de blanc, rangs verts et lavande.' },
];

/** Crée une usine complète liée à l'instance Three.js fournie. */
export function createTreeLibrary(THREE) {
  const _c0 = new THREE.Color();
  const _c1 = new THREE.Color();
  const _c2 = new THREE.Color();
  const _v = new THREE.Vector3();

  // ── Matériaux partagés ─────────────────────────────────────────────────────
  function makeMat(opts = {}) {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: opts.roughness ?? 0.86,
      metalness: opts.metalness ?? 0.02,
      flatShading: !!opts.flatShading,
      side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    m.name = opts.name || 'Mat_Stylise';
    if (opts.sway) m.userData.sway = opts.sway;
    // le vent du moteur : amplitude linéaire en hauteur (celle du studio montait au carré), écorce sans mouchetures de feuillage
    patchSurface(m, { sway: opts.sway ? opts.sway * 0.8 : 0, swayBase: 0.02, foliage: !!opts.sway && m.name !== 'Mat_Ecorce', snow: true });
    return m;
  }

  // Sway commun à toutes les parties d'un même arbre/buisson (tronc + feuillage + palmes + fleurs)
  // pour que la couronne reste toujours parfaitement solidaire du tronc au vent.
  const TREE_SWAY = 0.042;
  const MAT_FOLIAGE = makeMat({ name: 'Mat_Feuillage', roughness: 0.82, doubleSided: false, sway: TREE_SWAY });
  const MAT_FROND = makeMat({ name: 'Mat_Palme', roughness: 0.72, doubleSided: true, sway: TREE_SWAY });
  const MAT_TRUNK = makeMat({ name: 'Mat_Ecorce', roughness: 0.92, flatShading: true, sway: TREE_SWAY });
  const MAT_FLAT = makeMat({ name: 'Mat_SousBois', roughness: 0.88, flatShading: true, sway: TREE_SWAY });
  const MAT_ROCK = makeMat({ name: 'Mat_Rocher', roughness: 0.90, flatShading: true });
  const MAT_GRASS = makeMat({ name: 'Mat_Herbe', roughness: 0.76, doubleSided: true, sway: 0.09 });
  const MAT_HEX_SOIL = makeMat({ name: 'Mat_SolHex', roughness: 0.94, flatShading: true });
  const MAT_HEX_CLIFF = makeMat({ name: 'Mat_FalaiseHex', roughness: 0.88, flatShading: true });

  // Matériaux dédiés aux nouveaux monuments/décors (immobiles, avec émission / transparence)
  const MAT_LAVA = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.38, metalness: 0.08,
    emissive: 0xff5a12, emissiveIntensity: 1.55, flatShading: true,
  });
  MAT_LAVA.name = 'Mat_Lave';
  const MAT_BEACON = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.22, metalness: 0.1,
    emissive: 0xffcb4d, emissiveIntensity: 1.45,
  });
  MAT_BEACON.name = 'Mat_Lanterne';
  const MAT_GLASS = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.16, metalness: 0.25,
    transparent: true, opacity: 0.56, side: THREE.DoubleSide,
  });
  MAT_GLASS.name = 'Mat_Verre';
  const MAT_SMOKE = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.98, metalness: 0.0,
    transparent: true, opacity: 0.72, flatShading: true,
  });
  MAT_SMOKE.name = 'Mat_Fumee';
  for (const m of [MAT_LAVA, MAT_BEACON, MAT_GLASS, MAT_SMOKE]) { m.userData.e0 = m.emissiveIntensity; patchSurface(m, { snow: false }); }
  const MAT_PROP = makeMat({ name: 'Mat_Decor', roughness: 0.58, metalness: 0.12, flatShading: true });

  // ── Utilitaires de géométrie ───────────────────────────────────────────────
  /** Convertit une BufferGeometry en non-indexée avec position, normal et color (RGB linéaire). */
  function normalizeGeo(raw, colorFn) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), i, _c0);
      colors[i * 3] = _c0.r;
      colors[i * 3 + 1] = _c0.g;
      colors[i * 3 + 2] = _c0.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (g.attributes.uv) g.deleteAttribute('uv');
    return g;
  }

  /** Fusionne plusieurs BufferGeometry compatibles (position, normal, color). */
  function mergeGeos(list) {
    let total = 0;
    for (const g of list) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    let offset = 0;
    for (const g of list) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, offset * 3);
      nor.set(g.attributes.normal.array, offset * 3);
      col.set(g.attributes.color.array, offset * 3);
      offset += n;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }

  /** Remplit _c0 par un gradient 3 tons (bot -> mid -> top). */
  function triGrad(t, pal, out) {
    const k = Math.max(0, Math.min(1, t));
    _c1.setHex(pal.bot);
    _c2.setHex(pal.mid);
    if (k < 0.5) {
      out.copy(_c1).lerp(_c2, k * 2);
    } else {
      _c1.setHex(pal.top);
      out.copy(_c2).lerp(_c1, (k - 0.5) * 2);
    }
    return out;
  }

  /** Lisse les normales vers l'extérieur depuis (cx, cy, cz) + léger biais vers le haut. */
  function applyRadialNormals(g, cx, cy, cz, upBias = 0.28) {
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      _v.set(pos.getX(i) - cx, pos.getY(i) - cy + upBias * 0.3, pos.getZ(i) - cz);
      if (_v.lengthSq() < 1e-6) _v.set(0, 1, 0);
      else _v.normalize();
      nor.setXYZ(i, _v.x, _v.y, _v.z);
    }
    return g;
  }

  /** Ajoute une légère perturbation organique cohérente dans l'espace. */
  function displaceOrganic(g, amp, freq, seedOffset = 0) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = Math.sin(x * freq + seedOffset) * Math.cos(y * freq * 1.13 + seedOffset * 0.7) * Math.sin(z * freq * 0.91 - seedOffset * 0.4);
      const len = Math.hypot(x, y, z) || 1;
      pos.setXYZ(i, x + (x / len) * n * amp, y + (y / len) * n * amp, z + (z / len) * n * amp);
    }
    g.computeVertexNormals();
    return g;
  }

  /** Crée un segment de cylindre entre deux points A et B. */
  function cylBetween(a, b, rBot, rTop, segs, colBot, colTop) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const raw = new THREE.CylinderGeometry(rTop, rBot, len, segs, 1, false);
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    raw.applyQuaternion(q);
    raw.translate(mid.x, mid.y, mid.z);
    return normalizeGeo(raw, (x, y, z, i, out) => {
      const t = Math.max(0, Math.min(1, (y - a.y) / (len || 1)));
      _c1.setHex(colBot);
      _c2.setHex(colTop);
      out.copy(_c1).lerp(_c2, t);
    });
  }

  /** Crée un groupe propre avec le nom, les métadonnées et cast/receiveShadow. */
  function makeGroup(name, parts) {
    const g = new THREE.Group();
    g.name = name;
    for (const [partName, geo, mat, shadow = true] of parts) {
      const m = new THREE.Mesh(geo, mat);
      m.name = partName;
      m.castShadow = shadow;
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }

  // ── 1. PALMIER COURBÉ ─────────────────────────────────────────────────────
  function buildPalmFrond(len, maxW, lift, droop, curveSide, pal, rngSeed = 0) {
    const segs = 6;
    const pos = [];
    const col = [];
    const ptsL = [], ptsC = [], ptsR = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = t * len;
      // Profil en arc élégant : monte rapidement puis retombe gracieusement
      const y = lift * Math.sin(t * Math.PI * 0.92) - droop * t * t;
      const x = curveSide * t * t;
      // Largeur avec silhouette plumeuse (légèrement dentelée sur les côtés)
      const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const serrate = (i > 0 && i < segs) ? (i % 2 === 0 ? 1.0 : 0.78) : 1.0;
      const w = maxW * envelope * serrate + (i === 0 ? 0.008 : 0);
      const fold = w * 0.42; // pliage en V le long de la nervure centrale

      ptsC.push([x, y, z]);
      ptsL.push([x - w, y - fold, z]);
      ptsR.push([x + w, y - fold, z]);
    }

    const pushTri = (a, ta, b, tb, c, tc, ridgeA, ridgeB, ridgeC) => {
      pos.push(...a, ...b, ...c);
      for (const [t, r] of [[ta, ridgeA], [tb, ridgeB], [tc, ridgeC]]) {
        triGrad(t, pal, _c0);
        // Nervure centrale légèrement plus claire/ensoleillée
        if (r) _c0.multiplyScalar(1.12);
        else _c0.multiplyScalar(0.86);
        col.push(_c0.r, _c0.g, _c0.b);
      }
    };

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      // Demi-palme gauche
      pushTri(ptsC[i], t0, ptsL[i], t0, ptsL[i + 1], t1, true, false, false);
      pushTri(ptsC[i], t0, ptsL[i + 1], t1, ptsC[i + 1], t1, true, false, true);
      // Demi-palme droite
      pushTri(ptsC[i], t0, ptsC[i + 1], t1, ptsR[i + 1], t1, true, true, false);
      pushTri(ptsC[i], t0, ptsR[i + 1], t1, ptsR[i], t0, true, false, false);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  function createPalm(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const height = opts.height ?? rng.range(0.66, 0.92);
    const lean = opts.lean ?? rng.range(0.11, 0.22);
    const leanAngle = opts.leanAngle ?? rng.range(0, Math.PI * 2);
    const pal = opts.dwarf ? PALETTE.palmNain : rng.pick(PALETTE.palm);
    const trunkBase = rng.pick(PALETTE.barkPalm);
    const trunkAlt = 0x8f6b4a;
    const isDwarf = !!opts.dwarf;

    const trunkGeos = [];
    const frondGeos = [];

    let crownPos = new THREE.Vector3(0, 0.08, 0);

    if (!isDwarf) {
      const segs = 7;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const bend = lean * Math.pow(t, 1.55);
        pts.push(new THREE.Vector3(
          Math.cos(leanAngle) * bend,
          height * t,
          Math.sin(leanAngle) * bend,
        ));
      }

      // Racines contreforts au sol + petit monticule mousseux
      for (let i = 0; i < 4; i++) {
        const ra = (i / 4) * Math.PI * 2 + rng.range(-0.25, 0.25);
        trunkGeos.push(cylBetween(
          new THREE.Vector3(Math.cos(ra) * 0.085, -0.005, Math.sin(ra) * 0.085),
          new THREE.Vector3(Math.cos(ra) * 0.025, 0.075, Math.sin(ra) * 0.025),
          0.022, 0.015, 5, 0x4a3220, trunkBase,
        ));
      }
      const rootMound = new THREE.CylinderGeometry(0.056, 0.095, 0.036, 7);
      rootMound.translate(0, 0.014, 0);
      trunkGeos.push(normalizeGeo(rootMound, (_x, y, _z, _i, out) => {
        _c1.setHex(0x523926); _c2.setHex(0x6e7832);
        out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, y / 0.036)));
      }));

      for (let i = 0; i < segs; i++) {
        const t0 = i / segs, t1 = (i + 1) / segs;
        const r0 = (0.044 * (1 - t0 * 0.34)) + (i === 0 ? 0.014 : 0.002);
        const r1 = 0.038 * (1 - t1 * 0.32);
        const cBot = i % 2 === 0 ? trunkBase : trunkAlt;
        const cTop = i % 2 === 0 ? 0x6e4b32 : trunkBase;
        const pStart = pts[i].clone();
        if (i > 0) pStart.y -= 0.016;
        trunkGeos.push(cylBetween(pStart, pts[i + 1], r0, r1, 7, cBot, cTop));

        // Collerettes fibreuses annelées entre chaque segment du stipe
        if (i > 0 && i < segs) {
          const ring = new THREE.CylinderGeometry(r0 * 1.18, r0 * 1.24, 0.014, 7);
          ring.rotateZ(Math.sin(leanAngle) * 0.06);
          ring.rotateX(-Math.cos(leanAngle) * 0.06);
          ring.translate(pts[i].x, pts[i].y, pts[i].z);
          trunkGeos.push(normalizeGeo(ring, (_x, _y, _z, _i, out) => out.setHex(0x5f402a)));
        }
      }
      crownPos = pts[segs].clone();

      // Frondes sèches paille/brun retombant sous la couronne (détail hyper réaliste)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + rng.range(-0.35, 0.35);
        const df = buildPalmFrond(0.18, 0.036, 0.02, 0.19, rng.range(-0.018, 0.018), {
          base: 0x5c3e26, mid: 0x8a6434, tip: 0xb08a49,
        }, i + 30);
        df.rotateY(a);
        df.translate(crownPos.x, crownPos.y - 0.02, crownPos.z);
        trunkGeos.push(df);
      }

      // Grappe riche de 5 noix de coco (matures brunes + jeunes vert olive)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rng.range(-0.22, 0.22);
        const nut = new THREE.IcosahedronGeometry(rng.range(0.022, 0.028), 0);
        const ny = i % 2 === 0 ? crownPos.y - 0.028 : crownPos.y - 0.044;
        const nr = i % 2 === 0 ? 0.038 : 0.030;
        nut.translate(crownPos.x + Math.cos(a) * nr, ny, crownPos.z + Math.sin(a) * nr);
        const nCol = i % 3 === 0 ? 0x6f822b : PALETTE.coconut;
        trunkGeos.push(normalizeGeo(nut, (_x, _y, _z, _i, out) => out.setHex(nCol)));
      }
    } else {
      // Base fibreuse épaisse (façon ananas) + 2 petits rejets latéraux
      const stump = new THREE.CylinderGeometry(0.036, 0.062, 0.125, 7);
      stump.translate(0, 0.06, 0);
      trunkGeos.push(normalizeGeo(stump, (_x, y, _z, _i, out) => {
        _c1.setHex(0x4b3423); _c2.setHex(trunkBase);
        out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, y / 0.125)));
      }));
      for (let i = 0; i < 3; i++) {
        const ra = (i / 3) * Math.PI * 2 + 0.4;
        const collar = new THREE.CylinderGeometry(0.052, 0.068, 0.018, 7);
        collar.translate(0, 0.03 + i * 0.032, 0);
        trunkGeos.push(normalizeGeo(collar, (_x, _y, _z, _i, out) => out.setHex(i % 2 ? 0x62432b : 0x7b583a)));
        const shoot = buildPalmFrond(0.14, 0.028, 0.08, 0.04, 0, pal, i + 40);
        shoot.rotateY(ra);
        shoot.translate(Math.cos(ra) * 0.045, 0.02, Math.sin(ra) * 0.045);
        frondGeos.push(shoot);
      }
      crownPos.set(0, 0.11, 0);
    }

    // Trois couronnes de palmes : basse retombante + intermédiaire + jeunes palmes claires au cœur
    const lowerCount = isDwarf ? 6 : 7;
    const midCount = isDwarf ? 4 : 5;
    const innerCount = isDwarf ? 3 : 3;
    for (let i = 0; i < lowerCount; i++) {
      const a = (i / lowerCount) * Math.PI * 2 + rng.range(-0.18, 0.18);
      const len = (isDwarf ? 0.31 : 0.42) * rng.range(0.88, 1.12);
      const maxW = (isDwarf ? 0.060 : 0.072) * rng.range(0.9, 1.12);
      const f = buildPalmFrond(len, maxW, isDwarf ? 0.11 : 0.12, isDwarf ? 0.17 : 0.28, rng.range(-0.025, 0.025), pal, i);
      f.rotateY(a);
      f.translate(crownPos.x, crownPos.y, crownPos.z);
      frondGeos.push(f);
    }
    for (let i = 0; i < midCount; i++) {
      const a = ((i + 0.5) / midCount) * Math.PI * 2 + rng.range(-0.22, 0.22);
      const len = (isDwarf ? 0.23 : 0.32) * rng.range(0.88, 1.12);
      const maxW = (isDwarf ? 0.052 : 0.060) * rng.range(0.9, 1.1);
      const f = buildPalmFrond(len, maxW, isDwarf ? 0.16 : 0.21, isDwarf ? 0.07 : 0.12, rng.range(-0.02, 0.02), pal, i + 10);
      f.rotateY(a);
      f.translate(crownPos.x, crownPos.y + 0.016, crownPos.z);
      frondGeos.push(f);
    }
    const youngPal = { base: pal.mid, mid: pal.tip, tip: 0xf0e272 };
    for (let i = 0; i < innerCount; i++) {
      const a = (i / innerCount) * Math.PI * 2 + rng.range(-0.25, 0.25);
      const f = buildPalmFrond(isDwarf ? 0.14 : 0.19, isDwarf ? 0.036 : 0.042, isDwarf ? 0.18 : 0.24, 0.02, 0, youngPal, i + 20);
      f.rotateY(a);
      f.translate(crownPos.x, crownPos.y + 0.028, crownPos.z);
      frondGeos.push(f);
    }

    // Bourgeon central + cœur de couronne enveloppant le sommet du tronc
    const hub = new THREE.IcosahedronGeometry(isDwarf ? 0.036 : 0.046, 0);
    hub.scale(1.0, 0.82, 1.0);
    hub.translate(crownPos.x, crownPos.y + 0.005, crownPos.z);
    frondGeos.push(normalizeGeo(hub, (_x, _y, _z, _i, out) => out.setHex(pal.base)));

    const bud = new THREE.ConeGeometry(0.022, 0.075, 5);
    bud.translate(crownPos.x, crownPos.y + 0.038, crownPos.z);
    frondGeos.push(normalizeGeo(bud, (_x, _y, _z, _i, out) => out.setHex(pal.mid)));

    const parts = [
      ['tronc', mergeGeos(trunkGeos), MAT_TRUNK, true],
      ['palmes', mergeGeos(frondGeos), MAT_FROND, true],
    ];
    return makeGroup(isDwarf ? 'palmier_nain' : 'palmier', parts);
  }

  // ── 2. FEUILLU ROND (olive, doré, prune) ──────────────────────────────────
  function createBroadleaf(seed = 1, variant = 'olive') {
    const rng = makeRng(seed);
    const palList = variant === 'gold'
      ? PALETTE.broadleafGold
      : variant === 'plum'
        ? PALETTE.broadleafPlum
        : PALETTE.broadleafOlive;
    const pal = rng.pick(palList);
    const bark = rng.pick(PALETTE.barkBroad);

    const trunkH = rng.range(0.24, 0.34);
    const leanX = rng.range(-0.03, 0.03);
    const leanZ = rng.range(-0.03, 0.03);

    // Tronc conique avec racines contreforts, nœud d'écorce et petite branche cassée
    const trunkGeos = [
      cylBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(leanX * 0.4, trunkH * 0.45, leanZ * 0.4), 0.044, 0.032, 7, 0x35251b, bark),
      cylBetween(new THREE.Vector3(leanX * 0.4, trunkH * 0.42, leanZ * 0.4), new THREE.Vector3(leanX, trunkH + 0.06, leanZ), 0.032, 0.021, 7, bark, 0x5c4130),
    ];
    for (let i = 0; i < 4; i++) {
      const ra = (i / 4) * Math.PI * 2 + rng.range(-0.3, 0.3);
      trunkGeos.push(cylBetween(
        new THREE.Vector3(Math.cos(ra) * 0.085, -0.004, Math.sin(ra) * 0.085),
        new THREE.Vector3(Math.cos(ra) * 0.024, 0.085, Math.sin(ra) * 0.024),
        0.022, 0.014, 5, 0x35251b, bark,
      ));
    }
    // Petite branche basse nue + nœud de tronc
    const stubA = rng.range(0, Math.PI * 2);
    trunkGeos.push(cylBetween(
      new THREE.Vector3(leanX * 0.45, trunkH * 0.56, leanZ * 0.45),
      new THREE.Vector3(leanX * 0.45 + Math.cos(stubA) * 0.055, trunkH * 0.68, leanZ * 0.45 + Math.sin(stubA) * 0.055),
      0.012, 0.005, 4, bark, 0x6b4e38,
    ));
    // Trois branches fourchues qui pénètrent dans le houppier
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rng.range(-0.35, 0.35);
      const bStart = new THREE.Vector3(leanX * 0.8, trunkH * 0.82, leanZ * 0.8);
      const bEnd = new THREE.Vector3(leanX + Math.cos(a) * 0.105, trunkH + 0.14, leanZ + Math.sin(a) * 0.105);
      trunkGeos.push(cylBetween(bStart, bEnd, 0.017, 0.009, 5, bark, bark));
    }

    // Houppier multi-lobes dense (7 couches organiques + ombrage radial velouté)
    const cx = leanX, cy = trunkH + 0.15, cz = leanZ;
    const puffs = [
      { x: 0, y: 0.01, z: 0, rx: 0.195, ry: 0.165, rz: 0.19, detail: 2 },
      { x: 0.125, y: -0.025, z: 0.05, rx: 0.13, ry: 0.11, rz: 0.125, detail: 1 },
      { x: -0.115, y: -0.02, z: -0.065, rx: 0.13, ry: 0.115, rz: 0.12, detail: 1 },
      { x: -0.03, y: 0.10, z: 0.055, rx: 0.125, ry: 0.108, rz: 0.118, detail: 1 },
      { x: 0.055, y: 0.075, z: -0.085, rx: 0.115, ry: 0.095, rz: 0.11, detail: 1 },
      { x: -0.065, y: -0.055, z: 0.095, rx: 0.10, ry: 0.085, rz: 0.095, detail: 1 },
      { x: 0.04, y: -0.075, z: -0.03, rx: 0.11, ry: 0.072, rz: 0.105, detail: 1 },
    ];
    const crownGeos = puffs.map((p, idx) => {
      const raw = new THREE.IcosahedronGeometry(1, p.detail);
      raw.scale(p.rx * rng.range(0.92, 1.08), p.ry * rng.range(0.92, 1.08), p.rz * rng.range(0.92, 1.08));
      displaceOrganic(raw, 0.017, 13.0, seed * 2.1 + idx * 3.7);
      raw.translate(cx + p.x, cy + p.y, cz + p.z);
      const g = normalizeGeo(raw, (x, y, z, _i, out) => {
        const ty = Math.max(0, Math.min(1, (y - (cy - 0.16)) / 0.36));
        const sunBias = Math.max(0, Math.min(1, ty * 0.8 + ((x - cx) * 0.7 - (z - cz) * 0.5) * 0.9 + 0.12));
        triGrad(sunBias, pal, out);
      });
      return applyRadialNormals(g, cx, cy - 0.02, cz, 0.35);
    });

    // Petites touches florales / baies à la surface du houppier + mousse au pied
    const accentColors = variant === 'plum'
      ? [0xdfbce0, 0xf2d9f4, 0xc28cc9]
      : variant === 'gold'
        ? [0xf5e878, 0xffe066, 0xfff3b0]
        : [0xb8c44f, 0x9ab03c, 0xd9de6c];
    const fGeos = [];
    for (let i = 0; i < 9; i++) {
      const puff = puffs[i % 5];
      const th = rng.range(0, Math.PI * 2);
      const ph = rng.range(0.25, 1.25);
      const fx = cx + puff.x + Math.sin(ph) * Math.cos(th) * puff.rx * 0.96;
      const fy = cy + puff.y + Math.cos(ph) * puff.ry * 0.96;
      const fz = cz + puff.z + Math.sin(ph) * Math.sin(th) * puff.rz * 0.96;
      const speck = new THREE.IcosahedronGeometry(rng.range(0.014, 0.021), 0);
      speck.translate(fx, fy, fz);
      const sc = rng.pick(accentColors);
      fGeos.push(normalizeGeo(speck, (_x, _y, _z, _i, out) => out.setHex(sc)));
    }
    // Coussin de mousse aux racines
    for (let i = 0; i < 3; i++) {
      const ma = rng.range(0, Math.PI * 2);
      const moss = new THREE.IcosahedronGeometry(rng.range(0.025, 0.036), 0);
      moss.scale(1.3, 0.45, 1.2);
      moss.translate(Math.cos(ma) * 0.068, 0.01, Math.sin(ma) * 0.068);
      crownGeos.push(normalizeGeo(moss, (_x, _y, _z, _i, out) => out.setHex(pal.bot)));
    }

    const name = variant === 'gold' ? 'feuillu_dore' : variant === 'plum' ? 'feuillu_prune' : 'feuillu_olive';
    return makeGroup(name, [
      ['tronc', mergeGeos(trunkGeos), MAT_TRUNK, true],
      ['houppier', mergeGeos(crownGeos), MAT_FOLIAGE, true],
      ['details', mergeGeos(fGeos), MAT_FLAT, false],
    ]);
  }

  // ── 3. FEUILLU PARASOL ÉTAGÉ ──────────────────────────────────────────────
  function createTieredBroadleaf(seed = 1) {
    const rng = makeRng(seed);
    const pal = rng.pick(PALETTE.broadleafOlive);
    const palTop = rng.pick(PALETTE.broadleafGold);
    const bark = rng.pick(PALETTE.barkBroad);

    const trunkGeos = [
      cylBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.025, 0.15, -0.01), 0.048, 0.036, 7, 0x35251b, bark),
      cylBetween(new THREE.Vector3(0.025, 0.14, -0.01), new THREE.Vector3(0.01, 0.27, 0.0), 0.036, 0.028, 7, bark, 0x5c4130),
    ];
    // Racines ancrées au sol
    for (let i = 0; i < 4; i++) {
      const ra = (i / 4) * Math.PI * 2 + rng.range(-0.3, 0.3);
      trunkGeos.push(cylBetween(
        new THREE.Vector3(Math.cos(ra) * 0.095, -0.004, Math.sin(ra) * 0.095),
        new THREE.Vector3(Math.cos(ra) * 0.025, 0.08, Math.sin(ra) * 0.025),
        0.023, 0.014, 5, 0x35251b, bark,
      ));
    }
    const branches = [
      { end: new THREE.Vector3(-0.17, 0.36, 0.08), r: 0.145, ry: 0.092, p: pal },
      { end: new THREE.Vector3(0.17, 0.41, -0.08), r: 0.155, ry: 0.096, p: pal },
      { end: new THREE.Vector3(0.05, 0.48, 0.14), r: 0.115, ry: 0.075, p: palTop },
      { end: new THREE.Vector3(-0.02, 0.56, 0.0), r: 0.168, ry: 0.106, p: palTop },
    ];
    const crownGeos = [];
    branches.forEach((b, idx) => {
      const mid = new THREE.Vector3(b.end.x * 0.45, 0.28 + (b.end.y - 0.28) * 0.45, b.end.z * 0.45);
      trunkGeos.push(cylBetween(new THREE.Vector3(0.01, 0.23, 0), mid, 0.024, 0.017, 5, bark, bark));
      trunkGeos.push(cylBetween(mid, b.end, 0.017, 0.010, 5, bark, bark));
      // Nuage principal + 2 petits lobes latéraux
      const lobes = [
        { ox: 0, oy: 0.03, oz: 0, sx: b.r, sy: b.ry, sz: b.r * 0.96, det: 2 },
        { ox: b.r * 0.55, oy: 0.01, oz: 0.02, sx: b.r * 0.56, sy: b.ry * 0.72, sz: b.r * 0.54, det: 1 },
        { ox: -b.r * 0.48, oy: 0.015, oz: -0.03, sx: b.r * 0.52, sy: b.ry * 0.68, sz: b.r * 0.5, det: 1 },
      ];
      lobes.forEach((lb, li) => {
        const raw = new THREE.IcosahedronGeometry(1, lb.det);
        raw.scale(lb.sx, lb.sy, lb.sz);
        displaceOrganic(raw, 0.013, 15.0, seed + idx * 5.2 + li * 2.1);
        raw.translate(b.end.x + lb.ox, b.end.y + lb.oy, b.end.z + lb.oz);
        const g = normalizeGeo(raw, (_x, y, _z, _i, out) => {
          const ty = Math.max(0, Math.min(1, (y - (b.end.y - b.ry + 0.03)) / (b.ry * 2)));
          triGrad(ty, b.p, out);
        });
        crownGeos.push(applyRadialNormals(g, b.end.x, b.end.y, b.end.z, 0.42));
      });
      // Petite liane / brin pendant sous les deux paliers inférieurs
      if (idx < 2) {
        const vine = cylBetween(
          new THREE.Vector3(b.end.x + b.r * 0.42, b.end.y - 0.02, b.end.z + 0.03),
          new THREE.Vector3(b.end.x + b.r * 0.44, b.end.y - 0.14, b.end.z + 0.04),
          0.006, 0.002, 3, pal.bot, pal.mid,
        );
        crownGeos.push(vine);
      }
    });

    return makeGroup('feuillu_etage', [
      ['tronc', mergeGeos(trunkGeos), MAT_TRUNK, true],
      ['houppier', mergeGeos(crownGeos), MAT_FOLIAGE, true],
    ]);
  }

  // ── 4. SAPIN / CONIFÈRE ÉLANCÉ ────────────────────────────────────────────
  function makeStarConeTier(radiusBot, radiusTop, height, points, droop, pal, yBase, seedOffset) {
    const segs = points * 2;
    const raw = new THREE.CylinderGeometry(radiusTop, radiusBot, height, segs, 1, false);
    const pos = raw.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const isBottom = y < 0;
      if (isBottom) {
        const ang = Math.atan2(z, x);
        const r = Math.hypot(x, z);
        if (r > 0.01) {
          // Pointes étoilées alternées vers l'extérieur/bas pour la silhouette dentelée
          const idx = Math.round((ang / (Math.PI * 2)) * segs);
          const isOuter = Math.abs(idx % 2) === 0;
          const mult = isOuter ? 1.14 : 0.78;
          const twist = Math.sin(seedOffset + idx * 1.9) * 0.04;
          pos.setXYZ(i, x * (mult + twist), y - (isOuter ? droop : 0), z * (mult + twist));
        } else {
          pos.setY(i, y + 0.02); // creux sous la jupe
        }
      }
    }
    raw.translate(0, yBase + height * 0.5, 0);
    raw.computeVertexNormals();
    return normalizeGeo(raw, (x, y, z, _i, out) => {
      const t = Math.max(0, Math.min(1, (y - (yBase - droop)) / (height + droop)));
      const r = Math.hypot(x, z) / (radiusBot * 1.15 || 1);
      // Bord extérieur des branches plus éclairé que le cœur sombre
      triGrad(Math.max(0, Math.min(1, t * 0.72 + r * 0.34)), pal, out);
    });
  }

  function createPine(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const compact = !!opts.compact;
    const pal = rng.pick(PALETTE.pine);
    const bark = rng.pick(PALETTE.barkPine);
    const heightScale = opts.heightScale ?? (compact ? rng.range(0.72, 0.88) : rng.range(0.95, 1.24));

    const trunkH = (compact ? 0.18 : 0.26) * heightScale;
    const trunkGeos = [
      cylBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, trunkH + 0.16, 0), 0.038, 0.018, 7, 0x291e17, bark),
    ];
    // Racines de conifère apparentes + petites branches mortes sous la jupe basse
    for (let i = 0; i < 4; i++) {
      const ra = (i / 4) * Math.PI * 2 + rng.range(-0.25, 0.25);
      trunkGeos.push(cylBetween(
        new THREE.Vector3(Math.cos(ra) * 0.072, -0.004, Math.sin(ra) * 0.072),
        new THREE.Vector3(Math.cos(ra) * 0.02, 0.06, Math.sin(ra) * 0.02),
        0.018, 0.011, 4, 0x281c14, bark,
      ));
    }
    for (let i = 0; i < 3; i++) {
      const ba = (i / 3) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const by = trunkH * rng.range(0.42, 0.65);
      trunkGeos.push(cylBetween(
        new THREE.Vector3(0, by, 0),
        new THREE.Vector3(Math.cos(ba) * 0.085, by - 0.025, Math.sin(ba) * 0.085),
        0.009, 0.003, 4, bark, 0x5c4230,
      ));
    }

    const tiers = compact
      ? [
          { y: 0.12, rB: 0.195, rT: 0.052, h: 0.25, pts: 8, d: 0.030 },
          { y: 0.26, rB: 0.16, rT: 0.042, h: 0.23, pts: 7, d: 0.026 },
          { y: 0.39, rB: 0.12, rT: 0.032, h: 0.21, pts: 7, d: 0.021 },
          { y: 0.51, rB: 0.084, rT: 0.020, h: 0.19, pts: 6, d: 0.015 },
          { y: 0.62, rB: 0.048, rT: 0.002, h: 0.18, pts: 5, d: 0.008 },
        ]
      : [
          { y: 0.15, rB: 0.21, rT: 0.062, h: 0.29, pts: 8, d: 0.038 },
          { y: 0.30, rB: 0.178, rT: 0.050, h: 0.28, pts: 8, d: 0.034 },
          { y: 0.45, rB: 0.145, rT: 0.040, h: 0.26, pts: 7, d: 0.028 },
          { y: 0.60, rB: 0.114, rT: 0.030, h: 0.25, pts: 7, d: 0.022 },
          { y: 0.74, rB: 0.082, rT: 0.018, h: 0.23, pts: 6, d: 0.016 },
          { y: 0.87, rB: 0.048, rT: 0.002, h: 0.22, pts: 5, d: 0.009 },
        ];

    const crownGeos = tiers.map((t, idx) => {
      const g = makeStarConeTier(
        t.rB * rng.range(0.94, 1.06),
        t.rT,
        t.h * heightScale,
        t.pts,
        t.d * heightScale,
        pal,
        t.y * heightScale,
        seed * 3.1 + idx * 1.4,
      );
      g.rotateY(idx * 0.55 + rng.range(-0.2, 0.2));
      return g;
    });

    // Pommes de pin brunes suspendues sous les étages inférieurs
    const coneCount = compact ? 3 : 5;
    for (let i = 0; i < coneCount; i++) {
      const t = tiers[i % 3];
      const ca = rng.range(0, Math.PI * 2);
      const pc = new THREE.ConeGeometry(0.016, 0.038, 5);
      pc.rotateX(Math.PI);
      pc.translate(Math.cos(ca) * t.rB * 0.62, (t.y + 0.01) * heightScale, Math.sin(ca) * t.rB * 0.62);
      trunkGeos.push(normalizeGeo(pc, (_x, _y, _z, _i, out) => out.setHex(0x6b4528)));
    }

    return makeGroup(compact ? 'sapin_jeune' : 'sapin', [
      ['tronc', mergeGeos(trunkGeos), MAT_TRUNK, true],
      ['aiguilles', mergeGeos(crownGeos), MAT_FLAT, true],
    ]);
  }

  // ── 5. CYPRÈS MÉDITERRANÉEN ───────────────────────────────────────────────
  function createCypress(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const pal = rng.pick(PALETTE.cypress);
    const bark = rng.pick(PALETTE.barkBroad);
    const s = opts.scale ?? rng.range(0.9, 1.15);

    const trunkGeos = [
      cylBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.18 * s, 0), 0.028, 0.017, 6, 0x2f2119, bark),
    ];
    for (let i = 0; i < 3; i++) {
      const ra = (i / 3) * Math.PI * 2 + rng.range(-0.3, 0.3);
      trunkGeos.push(cylBetween(
        new THREE.Vector3(Math.cos(ra) * 0.055 * s, -0.003, Math.sin(ra) * 0.055 * s),
        new THREE.Vector3(Math.cos(ra) * 0.016 * s, 0.05 * s, Math.sin(ra) * 0.016 * s),
        0.014 * s, 0.009 * s, 4, 0x2f2119, bark,
      ));
    }

    // Silhouette en flamme sculptée : faisceau central + 5 touffes verticales imbriquées
    const crownGeos = [];
    const profile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.060 * s, 0.06 * s),
      new THREE.Vector2(0.098 * s, 0.19 * s),
      new THREE.Vector2(0.090 * s, 0.38 * s),
      new THREE.Vector2(0.068 * s, 0.56 * s),
      new THREE.Vector2(0.038 * s, 0.72 * s),
      new THREE.Vector2(0.012 * s, 0.82 * s),
      new THREE.Vector2(0.0, 0.86 * s),
    ];
    const core = new THREE.LatheGeometry(profile, 10);
    displaceOrganic(core, 0.014 * s, 18.0, seed * 2.7);
    core.translate(0, 0.10 * s, 0);
    crownGeos.push(applyRadialNormals(normalizeGeo(core, (_x, y, _z, _i, out) => {
      triGrad(Math.max(0, Math.min(1, (y - 0.1 * s) / (0.82 * s))), pal, out);
    }), 0, 0.44 * s, 0, 0.42));

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng.range(-0.2, 0.2);
      const hy = (0.24 + (i % 3) * 0.14) * s;
      const rad = (0.045 + (i === 5 ? -0.01 : 0.006)) * s;
      const lobe = new THREE.IcosahedronGeometry(rad, 1);
      lobe.scale(0.85, 2.35, 0.85);
      displaceOrganic(lobe, 0.008 * s, 22.0, seed + i * 3.1);
      lobe.translate(Math.cos(a) * 0.042 * s, hy, Math.sin(a) * 0.042 * s);
      crownGeos.push(applyRadialNormals(normalizeGeo(lobe, (_x, y, _z, _i, out) => {
        triGrad(Math.max(0, Math.min(1, (y - 0.1 * s) / (0.82 * s))), pal, out);
      }), 0, hy, 0, 0.4));
    }

    // Petites cônes/baies brunes discrètes sur les flancs
    const detailGeos = [];
    for (let i = 0; i < 5; i++) {
      const a = rng.range(0, Math.PI * 2);
      const by = rng.range(0.24, 0.62) * s;
      const r = (0.095 - (by / (0.9 * s)) * 0.05) * s;
      const berry = new THREE.IcosahedronGeometry(0.011 * s, 0);
      berry.translate(Math.cos(a) * r, by, Math.sin(a) * r);
      detailGeos.push(normalizeGeo(berry, (_x, _y, _z, _i, out) => out.setHex(0x6c4c2f)));
    }

    return makeGroup('cypres', [
      ['tronc', mergeGeos(trunkGeos), MAT_TRUNK, true],
      ['feuillage', mergeGeos(crownGeos), MAT_FOLIAGE, true],
      ['details', mergeGeos(detailGeos), MAT_FLAT, false],
    ]);
  }

  // ── 6. BUISSONS (olive, fleuri corail, mauve) ────────────────────────────
  function createBush(seed = 1, mode = 'olive') {
    const rng = makeRng(seed);
    const pal = mode === 'mauve' ? PALETTE.bushMauve : mode === 'flower' ? PALETTE.bushFleur : rng.pick(PALETTE.bush);
    const blobs = [
      { x: 0, y: 0.08, z: 0, rx: 0.13, ry: 0.098, rz: 0.125 },
      { x: 0.09, y: 0.058, z: 0.042, rx: 0.088, ry: 0.072, rz: 0.082 },
      { x: -0.08, y: 0.062, z: -0.048, rx: 0.084, ry: 0.074, rz: 0.082 },
      { x: 0.02, y: 0.128, z: -0.025, rx: 0.075, ry: 0.062, rz: 0.072 },
      { x: -0.035, y: 0.048, z: 0.072, rx: 0.072, ry: 0.056, rz: 0.068 },
    ];
    const geos = blobs.map((b, i) => {
      const raw = new THREE.IcosahedronGeometry(1, 1);
      raw.scale(b.rx, b.ry, b.rz);
      displaceOrganic(raw, 0.010, 20.0, seed + i * 2.3);
      raw.translate(b.x, b.y, b.z);
      const g = normalizeGeo(raw, (_x, y, _z, _i, out) => triGrad(y / 0.19, pal, out));
      return applyRadialNormals(g, 0, 0.05, 0, 0.45);
    });

    // Petites branches ligneuses apparentes à la base du buisson
    const twigGeos = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.3, 0.3);
      twigGeos.push(cylBetween(
        new THREE.Vector3(Math.cos(a) * 0.018, 0, Math.sin(a) * 0.018),
        new THREE.Vector3(Math.cos(a) * 0.075, 0.055, Math.sin(a) * 0.075),
        0.010, 0.004, 4, 0x3b2a1e, 0x5c4130,
      ));
    }

    const parts = [
      ['tiges', mergeGeos(twigGeos), MAT_TRUNK, false],
      ['feuillage', mergeGeos(geos), MAT_FOLIAGE, true],
    ];

    if (mode === 'flower' || mode === 'mauve') {
      const fPal = mode === 'mauve' ? PALETTE.flowerMauve : PALETTE.flowerRed;
      const count = mode === 'flower' ? 38 : 13;
      const fGeos = [];
      for (let i = 0; i < count; i++) {
        const blob = blobs[i % blobs.length];
        const theta = rng.range(0, Math.PI * 2);
        const phi = rng.range(0.18, 1.15);
        const fx = blob.x + Math.sin(phi) * Math.cos(theta) * blob.rx * 0.96;
        const fy = blob.y + Math.cos(phi) * blob.ry * 0.96;
        const fz = blob.z + Math.sin(phi) * Math.sin(theta) * blob.rz * 0.96;
        const rad = mode === 'flower' ? rng.range(0.017, 0.027) : rng.range(0.015, 0.024);
        const raw = new THREE.IcosahedronGeometry(rad, 0);
        raw.translate(fx, fy, fz);
        const fc = rng.pick(fPal);
        fGeos.push(normalizeGeo(raw, (_x, _y, _z, _i, out) => out.setHex(fc)));
        // Petit cœur clair sur 1 fleur sur 2
        if (i % 2 === 0) {
          const core = new THREE.IcosahedronGeometry(rad * 0.42, 0);
          core.translate(fx + Math.sin(phi) * Math.cos(theta) * rad * 0.72, fy + Math.cos(phi) * rad * 0.72, fz + Math.sin(phi) * Math.sin(theta) * rad * 0.72);
          fGeos.push(normalizeGeo(core, (_x, _y, _z, _i, out) => out.setHex(mode === 'mauve' ? 0xf6e6ff : 0xffe47c)));
        }
      }
      parts.push(['fleurs', mergeGeos(fGeos), MAT_FLAT, false]);
    } else {
      // Bourgeons vert tendre sur le buisson olive
      const budGeos = [];
      for (let i = 0; i < 8; i++) {
        const blob = blobs[i % blobs.length];
        const th = rng.range(0, Math.PI * 2), ph = rng.range(0.25, 1.05);
        const sp = new THREE.IcosahedronGeometry(0.013, 0);
        sp.translate(blob.x + Math.sin(ph) * Math.cos(th) * blob.rx * 0.95, blob.y + Math.cos(ph) * blob.ry * 0.95, blob.z + Math.sin(ph) * Math.sin(th) * blob.rz * 0.95);
        budGeos.push(normalizeGeo(sp, (_x, _y, _z, _i, out) => out.setHex(0xb8c44f)));
      }
      parts.push(['bourgeons', mergeGeos(budGeos), MAT_FLAT, false]);
    }

    const name = mode === 'flower' ? 'buisson_fleur' : mode === 'mauve' ? 'buisson_mauve' : 'buisson';
    return makeGroup(name, parts);
  }

  // ── 7. TOUFFE D'HERBE DORÉE (brins courbes + épis fins + fleurs sauvages) ─
  function createGrassTuft(seed = 1, gold = true) {
    const rng = makeRng(seed);
    const pal = gold ? PALETTE.grassGold : PALETTE.grassOlive;
    const g = buildBladeClump(seed, {
      blades: 14, hMin: 0.13, hMax: 0.25, bendMin: 0.06, bendMax: 0.13,
      wMin: 0.024, wMax: 0.038, spread: 0.065, pal,
    });
    const detailGeos = [];
    // 4 tiges d'épis graminées dépassant au-dessus de la touffe
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const h = rng.range(0.24, 0.34);
      const tx = Math.cos(a) * rng.range(0.05, 0.09), tz = Math.sin(a) * rng.range(0.05, 0.09);
      detailGeos.push(cylBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(tx, h, tz), 0.004, 0.0025, 3, pal.bot, pal.top));
      const head = new THREE.IcosahedronGeometry(0.013, 0);
      head.scale(0.65, 2.2, 0.65);
      head.translate(tx, h + 0.018, tz);
      detailGeos.push(normalizeGeo(head, (_x, _y, _z, _i, out) => out.setHex(gold ? 0xf5ea9a : 0xd0dc76)));
    }
    // 3 petites fleurs sauvages crème
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(0.03, 0.08);
      const fl = new THREE.IcosahedronGeometry(0.011, 0);
      fl.translate(Math.cos(a) * r, rng.range(0.11, 0.17), Math.sin(a) * r);
      detailGeos.push(normalizeGeo(fl, (_x, _y, _z, _i, out) => out.setHex(i === 0 ? 0xffd65c : 0xfff7e0)));
    }
    return makeGroup('herbe_doree', [
      ['brins', g, MAT_GRASS, false],
      ['epis', mergeGeos(detailGeos), MAT_FLAT, false],
    ]);
  }

  // ── 8. ROCHER STYLISÉ (pierres strates + coussins de mousse + brin d'herbe) ─
  function createRock(seed = 1) {
    const rng = makeRng(seed);
    const stones = [
      { x: 0, y: 0.052, z: 0, sx: 0.145, sy: 0.098, sz: 0.118, ry: rng.range(0, 6.28) },
      { x: 0.095, y: 0.028, z: 0.062, sx: 0.08, sy: 0.058, sz: 0.068, ry: rng.range(0, 6.28) },
      { x: -0.075, y: 0.024, z: -0.055, sx: 0.065, sy: 0.048, sz: 0.062, ry: rng.range(0, 6.28) },
      { x: -0.03, y: 0.014, z: 0.09, sx: 0.042, sy: 0.028, sz: 0.038, ry: rng.range(0, 6.28) },
      { x: 0.05, y: 0.012, z: -0.08, sx: 0.036, sy: 0.024, sz: 0.032, ry: rng.range(0, 6.28) },
    ];
    const geos = stones.map((st, idx) => {
      const raw = new THREE.DodecahedronGeometry(1, 0);
      raw.scale(st.sx, st.sy, st.sz);
      displaceOrganic(raw, 0.013, 18.0, seed + idx * 4.1);
      raw.rotateY(st.ry);
      raw.translate(st.x, st.y, st.z);
      return normalizeGeo(raw, (x, y, z, _i, out) => { triGrad(y / 0.15, PALETTE.rock, out); if (y < 0.03 && Math.sin(x * 60 + seed) + Math.cos(z * 50) > 0.1) out.lerp(_c1.setHex(0x6f9044), 0.65); }); // (un peu de mousse au pied)
    });
    // Petites taches de mousse sur les flancs
    const mossGeos = [
      { x: -0.095, y: 0.075, z: 0.05, rx: 0.028, ry: 0.012, rz: 0.022 },
      { x: 0.11, y: 0.066, z: 0.05, rx: 0.02, ry: 0.009, rz: 0.018 },
    ].map((m) => {
      const raw = new THREE.IcosahedronGeometry(1, 1);
      raw.scale(m.rx, m.ry, m.rz);
      raw.translate(m.x, m.y, m.z);
      return normalizeGeo(raw, (_x, y, _z, _i, out) => triGrad((y - (m.y - m.ry)) / (m.ry * 2), PALETTE.bushFleur, out));
    });
    // Petite touffe d'herbe bien visible dans la fissure entre la pierre principale et le galet latéral
    const crackGrass = buildBladeClump(seed + 44, {
      blades: 7, hMin: 0.09, hMax: 0.165, bendMin: 0.04, bendMax: 0.075,
      wMin: 0.02, wMax: 0.028, spread: 0.022, pal: PALETTE.grassGold,
    });
    crackGrass.translate(0.118, 0.005, -0.028);
    return makeGroup('rocher', [
      ['pierres', mergeGeos(geos), MAT_ROCK, true],
      ['mousse', mergeGeos(mossGeos), MAT_ROCK, false],
      ['herbe', crackGrass, MAT_ROCK, false],
    ]);
  }

  // ── 8b. FLORE SUPPLÉMENTAIRE (marais, plage, blé, tulipes, fougère) ───────
  /** Helper générique pour touffes multi-brins courbes (pampa, fougère, herbe épaisse). */
  function buildBladeClump(seed, opts) {
    const rng = makeRng(seed);
    const { blades, hMin, hMax, bendMin, bendMax, wMin, wMax, spread = 0.05, pal } = opts;
    const pos = [], col = [];
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + rng.range(-0.34, 0.34);
      const h = rng.range(hMin, hMax);
      const bend = rng.range(bendMin, bendMax);
      const w = rng.range(wMin, wMax);
      const oa = rng.range(0, Math.PI * 2);
      const or = Math.sqrt(rng()) * spread;
      const ox = Math.cos(oa) * or, oz = Math.sin(oa) * or;
      const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
      const ts = [0, 0.4, 0.78, 1];
      const ws = [0.95, 0.85, 0.48, 0];
      const P = ts.map((t) => [ox + dx * bend * t * t, h * t, oz + dz * bend * t * t]);
      const pushV = (p, t) => {
        pos.push(...p);
        triGrad(t, pal, _c0);
        col.push(_c0.r, _c0.g, _c0.b);
      };
      for (let i = 0; i < 3; i++) {
        const a0 = [P[i][0] - px * w * ws[i] * 0.5, P[i][1], P[i][2] - pz * w * ws[i] * 0.5];
        const a1 = [P[i][0] + px * w * ws[i] * 0.5, P[i][1], P[i][2] + pz * w * ws[i] * 0.5];
        const b0 = [P[i + 1][0] - px * w * ws[i + 1] * 0.5, P[i + 1][1], P[i + 1][2] - pz * w * ws[i + 1] * 0.5];
        const b1 = [P[i + 1][0] + px * w * ws[i + 1] * 0.5, P[i + 1][1], P[i + 1][2] + pz * w * ws[i + 1] * 0.5];
        if (i < 2) {
          pushV(a0, ts[i]); pushV(a1, ts[i]); pushV(b1, ts[i + 1]);
          pushV(a0, ts[i]); pushV(b1, ts[i + 1]); pushV(b0, ts[i + 1]);
        } else {
          pushV(a0, ts[i]); pushV(a1, ts[i]); pushV(P[i + 1], 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  /** Massif d'herbe épaisse chartreuse/olive + petites renoncules dorées. */
  function createThickGrass(seed = 1) {
    const rng = makeRng(seed);
    const g = buildBladeClump(seed, {
      blades: 24, hMin: 0.13, hMax: 0.28, bendMin: 0.04, bendMax: 0.10,
      wMin: 0.036, wMax: 0.056, spread: 0.15, pal: PALETTE.grassThick,
    });
    const flGeos = [];
    for (let i = 0; i < 4; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(0.03, 0.12);
      const fl = new THREE.IcosahedronGeometry(0.014, 0);
      fl.translate(Math.cos(a) * r, rng.range(0.14, 0.21), Math.sin(a) * r);
      flGeos.push(normalizeGeo(fl, (_x, _y, _z, _i, out) => out.setHex(i === 0 ? 0xffffff : 0xffe066)));
    }
    return makeGroup('herbe_epaisse', [
      ['brins', g, MAT_GRASS, false],
      ['fleurs', mergeGeos(flGeos), MAT_FLAT, false],
    ]);
  }

  /** Hautes herbes / plumets de pampa dorés (base touffue + 6 tiges coiffées de plumets soyeux). */
  function createPampa(seed = 1) {
    const rng = makeRng(seed);
    const g = buildBladeClump(seed, {
      blades: 16, hMin: 0.22, hMax: 0.42, bendMin: 0.08, bendMax: 0.18,
      wMin: 0.028, wMax: 0.042, spread: 0.075, pal: { bot: 0x7d6b34, mid: 0xba9f4d, top: 0xe3cb76 },
    });
    const stalkGeos = [];
    const plumeGeos = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const r = rng.range(0.02, 0.065);
      const h = rng.range(0.42, 0.62);
      const lean = rng.range(0.05, 0.12);
      const tx = Math.cos(a) * (r + lean), tz = Math.sin(a) * (r + lean);
      stalkGeos.push(cylBetween(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), new THREE.Vector3(tx, h, tz), 0.007, 0.004, 4, 0x806a32, 0xd4b65e));
      // Plumet soyeux effilé (Lathe)
      const prof = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.026, 0.04),
        new THREE.Vector2(0.032, 0.09),
        new THREE.Vector2(0.022, 0.145),
        new THREE.Vector2(0.008, 0.19),
        new THREE.Vector2(0.0, 0.21),
      ];
      const pl = new THREE.LatheGeometry(prof, 6);
      pl.rotateZ(-Math.cos(a) * 0.22);
      pl.rotateX(Math.sin(a) * 0.22);
      pl.translate(tx, h - 0.02, tz);
      plumeGeos.push(normalizeGeo(pl, (_x, y, _z, _i, out) => triGrad((y - (h - 0.02)) / 0.2, { bot: 0xd4b566, mid: 0xf2df9a, top: 0xfff8de }, out)));
    }
    return makeGroup('pampa', [
      ['brins', g, MAT_GRASS, false],
      ['tiges', mergeGeos(stalkGeos), MAT_TRUNK, true],
      ['plumets', mergeGeos(plumeGeos), MAT_FOLIAGE, true],
    ]);
  }

  /** Fougère tropicale détaillée (12 frondes arquées + crosses naissantes au cœur). */
  function createFern(seed = 1) {
    const rng = makeRng(seed);
    const gOuter = buildBladeClump(seed, {
      blades: 8, hMin: 0.16, hMax: 0.25, bendMin: 0.18, bendMax: 0.28,
      wMin: 0.072, wMax: 0.105, spread: 0.035, pal: PALETTE.fern,
    });
    const gInner = buildBladeClump(seed + 19, {
      blades: 5, hMin: 0.12, hMax: 0.20, bendMin: 0.09, bendMax: 0.15,
      wMin: 0.048, wMax: 0.072, spread: 0.02, pal: { bot: 0x5c8c2a, mid: 0x8ebc38, top: 0xcbe058 },
    });
    const curls = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const st = cylBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * 0.03, 0.11, Math.sin(a) * 0.03), 0.008, 0.005, 4, 0x3b6820, 0x88b836);
      curls.push(st);
      const knob = new THREE.IcosahedronGeometry(0.014, 0);
      knob.translate(Math.cos(a) * 0.034, 0.118, Math.sin(a) * 0.034);
      curls.push(normalizeGeo(knob, (_x, _y, _z, _i, out) => out.setHex(0xb4d64a)));
    }
    return makeGroup('fougere', [
      ['frondes', mergeGeos([gOuter, gInner]), MAT_FROND, true],
      ['crosses', mergeGeos(curls), MAT_FOLIAGE, false],
    ]);
  }

  /** Nénuphar fleuri détaillé : 4 feuilles échancrées veinées + lotus double couronne + bouton. */
  function createWaterLily(seed = 1) {
    const rng = makeRng(seed);
    const padGeos = [];
    const flowerGeos = [];
    const pads = [
      { x: 0, z: 0, r: 0.16, rot: rng.range(0, 6.28), flower: 'open' },
      { x: 0.18, z: 0.11, r: 0.125, rot: rng.range(0, 6.28), flower: 'bud' },
      { x: -0.16, z: 0.13, r: 0.11, rot: rng.range(0, 6.28), flower: null },
      { x: -0.05, z: -0.16, r: 0.09, rot: rng.range(0, 6.28), flower: null },
    ];
    pads.forEach((pd) => {
      const raw = new THREE.CylinderGeometry(pd.r, pd.r * 0.96, 0.017, 13, 1, false, 0.35, Math.PI * 1.82);
      raw.rotateY(pd.rot);
      raw.translate(pd.x, 0.012, pd.z);
      padGeos.push(normalizeGeo(raw, (x, y, z, _i, out) => {
        const d = Math.hypot(x - pd.x, z - pd.z) / pd.r;
        triGrad(Math.max(0, Math.min(1, d * 0.65 + (y > 0.012 ? 0.38 : 0.05))), PALETTE.lilyPad, out);
      }));
      // Rebords/nervures discrètes sur la feuille
      for (let v = 0; v < 5; v++) {
        const va = pd.rot + 0.65 + v * 1.05;
        const vein = cylBetween(
          new THREE.Vector3(pd.x, 0.021, pd.z),
          new THREE.Vector3(pd.x + Math.sin(va) * pd.r * 0.78, 0.021, pd.z + Math.cos(va) * pd.r * 0.78),
          0.004, 0.002, 3, 0x9de058, 0x6ab038,
        );
        padGeos.push(vein);
      }

      if (pd.flower === 'open') {
        const petalCol = rng.pick(PALETTE.lotus);
        // Couronne externe (8 pétales ouverts)
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const p = new THREE.ConeGeometry(0.028, 0.082, 4);
          p.rotateZ(Math.cos(a) * 0.85);
          p.rotateX(-Math.sin(a) * 0.85);
          p.translate(pd.x + Math.sin(a) * 0.04, 0.036, pd.z + Math.cos(a) * 0.04);
          flowerGeos.push(normalizeGeo(p, (_x, _y, _z, _i, out) => out.setHex(petalCol)));
        }
        // Couronne interne (6 pétales clairs redressés)
        for (let k = 0; k < 6; k++) {
          const a = ((k + 0.5) / 6) * Math.PI * 2;
          const p = new THREE.ConeGeometry(0.022, 0.068, 4);
          p.rotateZ(Math.cos(a) * 0.45);
          p.rotateX(-Math.sin(a) * 0.45);
          p.translate(pd.x + Math.sin(a) * 0.022, 0.046, pd.z + Math.cos(a) * 0.022);
          flowerGeos.push(normalizeGeo(p, (_x, _y, _z, _i, out) => out.setHex(0xf9d1fc)));
        }
        const core = new THREE.IcosahedronGeometry(0.025, 0);
        core.translate(pd.x, 0.052, pd.z);
        flowerGeos.push(normalizeGeo(core, (_x, _y, _z, _i, out) => out.setHex(PALETTE.lotusCore)));
      } else if (pd.flower === 'bud') {
        const bud = new THREE.ConeGeometry(0.024, 0.065, 6);
        bud.translate(pd.x, 0.042, pd.z);
        flowerGeos.push(normalizeGeo(bud, (_x, y, _z, _i, out) => {
          _c1.setHex(0x88bf44); _c2.setHex(0xe890f0);
          out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, (y - 0.01) / 0.06)));
        }));
      }
    });
    // Lentilles d'eau minuscules autour du bouquet
    for (let i = 0; i < 6; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(0.18, 0.28);
      const dw = new THREE.CylinderGeometry(0.018, 0.018, 0.006, 6);
      dw.translate(Math.cos(a) * r, 0.008, Math.sin(a) * r);
      padGeos.push(normalizeGeo(dw, (_x, _y, _z, _i, out) => out.setHex(0x7cc43e)));
    }

    return makeGroup('nenuphar', [
      ['feuilles', mergeGeos(padGeos), MAT_ROCK, true],
      ['fleur', mergeGeos(flowerGeos), MAT_ROCK, false],
    ]);
  }

  /** Sarracénie / plante-pichet détaillée : 6 trompes veinées + capuchons + rosette basale. */
  function createPitcherPlant(seed = 1) {
    const rng = makeRng(seed);
    const geos = [];
    // Rosette de petites feuilles au pied
    const baseLeaves = buildBladeClump(seed + 9, {
      blades: 7, hMin: 0.09, hMax: 0.16, bendMin: 0.08, bendMax: 0.14,
      wMin: 0.028, wMax: 0.042, spread: 0.05, pal: { bot: 0x5c7c22, mid: 0x9ab82c, top: 0xd4dc46 },
    });
    geos.push(baseLeaves);

    const count = 6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng.range(-0.26, 0.26);
      const r = i === 0 ? 0.01 : rng.range(0.032, 0.068);
      const h = rng.range(0.28, 0.56);
      const profile = [
        new THREE.Vector2(0.012, 0.0),
        new THREE.Vector2(0.018, h * 0.36),
        new THREE.Vector2(0.034, h * 0.72),
        new THREE.Vector2(0.058, h * 0.94),
        new THREE.Vector2(0.048, h),
        new THREE.Vector2(0.015, h * 0.90),
        new THREE.Vector2(0.0, h * 0.86),
      ];
      const raw = new THREE.LatheGeometry(profile, 8);
      const rx = -Math.sin(a) * rng.range(0.05, 0.16);
      const rz = Math.cos(a) * rng.range(0.05, 0.16);
      raw.rotateZ(rz);
      raw.rotateX(rx);
      raw.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
      geos.push(normalizeGeo(raw, (_x, y, _z, _i, out) => {
        const t = Math.max(0, Math.min(1, y / h));
        if (t > 0.92) {
          _c1.setHex(PALETTE.pitcher.top); _c2.setHex(0xb84632); // lèvre rouge-rouille réaliste
          out.copy(_c1).lerp(_c2, (t - 0.92) * 8.0);
        } else {
          triGrad(t, PALETTE.pitcher, out);
        }
      }));
      // Capuchon ondulé jaune vif
      const lid = new THREE.CylinderGeometry(0.046, 0.018, 0.018, 7);
      lid.scale(1.18, 0.65, 1.0);
      lid.rotateZ(rz * 1.4 + 0.28);
      lid.translate(Math.cos(a) * (r + 0.006), h + 0.018, Math.sin(a) * (r + 0.006));
      geos.push(normalizeGeo(lid, (_x, _y, _z, _i, out) => out.setHex(PALETTE.pitcher.top)));
    }
    return makeGroup('sarracenie', [['tubes', mergeGeos(geos), MAT_FOLIAGE, true]]);
  }

  /** Massette de marais détaillée : 6 tiges, épis brun velours + pointe mâle claire + feuilles rubans. */
  function createCattail(seed = 1) {
    const rng = makeRng(seed);
    const stemGeos = [];
    const headGeos = [];
    // Touffe de feuilles rubans élancées à la base
    const ribbons = buildBladeClump(seed + 13, {
      blades: 10, hMin: 0.28, hMax: 0.48, bendMin: 0.05, bendMax: 0.12,
      wMin: 0.022, wMax: 0.032, spread: 0.065, pal: PALETTE.cattailStem,
    });
    stemGeos.push(ribbons);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng.range(-0.28, 0.28);
      const r = rng.range(0.02, 0.082);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = rng.range(0.40, 0.60);
      const tilt = rng.range(-0.045, 0.045);
      stemGeos.push(cylBetween(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + tilt, h, z + tilt), 0.009, 0.0055, 5, PALETTE.cattailStem.bot, PALETTE.cattailStem.top));
      // Épi brun velours
      const head = new THREE.CylinderGeometry(0.020, 0.022, 0.11, 7);
      head.translate(x + tilt * 0.80, h - 0.115, z + tilt * 0.80);
      headGeos.push(normalizeGeo(head, (_x, _y, _z, _i, out) => out.setHex(PALETTE.cattailHead)));
      // Petite pointe mâle beige caractéristique tout en haut de la massette
      const spike = new THREE.ConeGeometry(0.006, 0.065, 5);
      spike.translate(x + tilt * 0.98, h - 0.015, z + tilt * 0.98);
      headGeos.push(normalizeGeo(spike, (_x, _y, _z, _i, out) => out.setHex(0xc9b06a)));
    }
    return makeGroup('massette', [
      ['tiges', mergeGeos(stemGeos), MAT_FROND, true],
      ['epis', mergeGeos(headGeos), MAT_FLAT, true],
    ]);
  }

  /** Touffe de tulipes violettes détaillée : 8 fleurs fermées, pétales nuancés, pistil doré et 2 boutons. */
  function createTulips(seed = 1) {
    const rng = makeRng(seed);
    const stemGeos = [];
    const cupGeos = [];
    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng.range(-0.26, 0.26);
      const r = i === 0 ? 0 : rng.range(0.048, 0.125);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = rng.range(0.18, 0.32);
      const tiltX = rng.range(-0.045, 0.045);
      const tiltZ = rng.range(-0.045, 0.045);
      stemGeos.push(cylBetween(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + tiltX, h, z + tiltZ), 0.010, 0.0075, 4, 0x3b6e22, 0x6ea836));

      const leaf = buildBladeClump(seed + i * 7, {
        blades: 3, hMin: h * 0.55, hMax: h * 0.92, bendMin: 0.04, bendMax: 0.09,
        wMin: 0.032, wMax: 0.046, spread: 0.015, pal: PALETTE.fern,
      });
      leaf.translate(x, 0, z);
      stemGeos.push(leaf);

      const cupCol = rng.pick(PALETTE.tulip);
      if (i < 6) {
        // Calice de tulipe fermé avec intérieur prune et pistil doré
        const profile = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.036, 0.018),
          new THREE.Vector2(0.052, 0.068),
          new THREE.Vector2(0.043, 0.110),
          new THREE.Vector2(0.029, 0.105),
          new THREE.Vector2(0.016, 0.058),
          new THREE.Vector2(0.0, 0.048),
        ];
        const cup = new THREE.LatheGeometry(profile, 7);
        cup.translate(x + tiltX, h - 0.005, z + tiltZ);
        cupGeos.push(normalizeGeo(cup, (vx, vy, vz, _i, out) => {
          const d = Math.hypot(vx - (x + tiltX), vz - (z + tiltZ));
          if (d < 0.024 && vy > h + 0.035 && vy < h + 0.075) out.setHex(0x3a1478);
          else {
            _c1.setHex(0x4b1fa0); _c2.setHex(cupCol);
            out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, (vy - h) / 0.1)));
          }
        }));
        const stamen = new THREE.IcosahedronGeometry(0.015, 0);
        stamen.translate(x + tiltX, h + 0.060, z + tiltZ);
        cupGeos.push(normalizeGeo(stamen, (_x, _y, _z, _i, out) => out.setHex(0xffd85a)));
      } else {
        // 2 boutons floraux encore fermés pour plus de naturel
        const bud = new THREE.ConeGeometry(0.028, 0.088, 6);
        bud.translate(x + tiltX, h + 0.035, z + tiltZ);
        cupGeos.push(normalizeGeo(bud, (_x, vy, _z, _i, out) => {
          _c1.setHex(0x52882c); _c2.setHex(cupCol);
          out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, (vy - h) / 0.075)));
        }));
      }
    }
    return makeGroup('tulipe_violette', [
      ['tiges', mergeGeos(stemGeos), MAT_FROND, true],
      ['fleurs', mergeGeos(cupGeos), MAT_FOLIAGE, true],
    ]);
  }

  /** Touffe dense et veloutée de blé doré mûr (tiges courbées, feuilles et épis effilés barbus). */
  function createWheat(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const windDir = opts.windDir ?? rng.range(0, Math.PI * 2);
    const wdX = Math.cos(windDir), wdZ = Math.sin(windDir);
    const geos = [];

    // Feuilles dorées courbes au pied pour masquer les tiges et donner un volume moelleux
    const leaves = buildBladeClump(seed + 17, {
      blades: opts.compact ? 5 : 8,
      hMin: 0.16, hMax: 0.28,
      bendMin: 0.06, bendMax: 0.14,
      wMin: 0.028, wMax: 0.044,
      spread: opts.compact ? 0.09 : 0.12,
      pal: { bot: 0x9e6312, mid: 0xdea01e, top: 0xf7d256 },
    });
    geos.push(leaves);

    // Profil d'épi effilé et cranté (grains superposés + pointe fine, optimisé low-poly !)
    const earProfile = [
      new THREE.Vector2(0.004, 0.00),
      new THREE.Vector2(0.017, 0.032),
      new THREE.Vector2(0.011, 0.062),
      new THREE.Vector2(0.018, 0.095),
      new THREE.Vector2(0.010, 0.130),
      new THREE.Vector2(0.0, 0.185),
    ];

    const count = opts.compact ? 6 : 11;
    for (let i = 0; i < count; i++) {
      const a = i * 2.3999 + rng.range(-0.22, 0.22);
      const r = i === 0 ? 0.01 : rng.range(0.025, opts.compact ? 0.105 : 0.13);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = rng.range(0.24, 0.39);
      const leanMag = rng.range(0.035, 0.075);
      const lx = wdX * leanMag + Math.cos(a) * rng.range(0.01, 0.035);
      const lz = wdZ * leanMag + Math.sin(a) * rng.range(0.01, 0.035);
      const tiltAngle = Math.hypot(lx, lz) * 3.8;
      const tiltYaw = Math.atan2(lx, lz);

      const p0 = new THREE.Vector3(x, 0, z);
      const p2 = new THREE.Vector3(x + lx, h, z + lz);
      geos.push(cylBetween(p0, p2, 0.006, 0.004, 3, 0x995e10, 0xf2bf36));

      const ear = new THREE.LatheGeometry(earProfile, 4);
      ear.scale(rng.range(0.95, 1.18), rng.range(0.92, 1.18), rng.range(0.95, 1.18));
      ear.rotateX(tiltAngle);
      ear.rotateY(tiltYaw);
      ear.translate(p2.x, p2.y - 0.012, p2.z);
      geos.push(normalizeGeo(ear, (_vx, vy, _vz, _i, out) => {
        triGrad(Math.max(0, Math.min(1, (vy - (p2.y - 0.012)) / 0.18)), {
          bot: 0xbf7a14,
          mid: 0xf4b626,
          top: 0xffed85,
        }, out);
      }));
    }
    return makeGroup('ble', [['epis', mergeGeos(geos), MAT_GRASS, true]]);
  }

  // ── 8c. MONUMENTS & DÉCORS DES 4 NOUVELLES PHOTOS ─────────────────────────
  /** Arbre fruitier / pommier lumineux chargé de pommes rouges (photos 3 & 4). */
  function createFruitTree(seed = 1) {
    const rng = makeRng(seed);
    const pal = { bot: 0x457d24, mid: 0x7cb532, top: 0xbce04a };
    const bark = 0x5c3e2a;
    const trunkGeos = [
      cylBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.01, 0.26, -0.01), 0.042, 0.026, 6, 0x3a2618, bark),
    ];
    for (let i = 0; i < 3; i++) {
      const ra = (i / 3) * Math.PI * 2 + 0.3;
      trunkGeos.push(cylBetween(
        new THREE.Vector3(Math.cos(ra) * 0.072, -0.003, Math.sin(ra) * 0.072),
        new THREE.Vector3(Math.cos(ra) * 0.02, 0.07, Math.sin(ra) * 0.02),
        0.018, 0.012, 4, 0x352216, bark,
      ));
    }
    const cx = 0.01, cy = 0.36, cz = -0.01;
    const puffs = [
      { x: 0, y: 0.01, z: 0, rx: 0.19, ry: 0.15, rz: 0.185, det: 2 },
      { x: 0.12, y: -0.02, z: 0.05, rx: 0.12, ry: 0.10, rz: 0.115, det: 1 },
      { x: -0.11, y: -0.01, z: -0.06, rx: 0.12, ry: 0.105, rz: 0.115, det: 1 },
      { x: -0.02, y: 0.095, z: 0.05, rx: 0.115, ry: 0.095, rz: 0.11, det: 1 },
      { x: 0.05, y: 0.07, z: -0.08, rx: 0.105, ry: 0.088, rz: 0.10, det: 1 },
    ];
    const crownGeos = puffs.map((p, idx) => {
      const raw = new THREE.IcosahedronGeometry(1, p.det);
      raw.scale(p.rx, p.ry, p.rz);
      displaceOrganic(raw, 0.014, 14.0, seed + idx * 3.1);
      raw.translate(cx + p.x, cy + p.y, cz + p.z);
      return applyRadialNormals(normalizeGeo(raw, (_x, y, _z, _i, out) => {
        triGrad(Math.max(0, Math.min(1, (y - (cy - 0.15)) / 0.32)), pal, out);
      }), cx, cy - 0.02, cz, 0.36);
    });
    // 14 pommes rouges brillantes réparties à la surface
    const fruitGeos = [];
    for (let i = 0; i < 14; i++) {
      const p = puffs[i % puffs.length];
      const th = rng.range(0, Math.PI * 2);
      const ph = rng.range(0.28, 1.38);
      const fx = cx + p.x + Math.sin(ph) * Math.cos(th) * p.rx * 0.98;
      const fy = cy + p.y + Math.cos(ph) * p.ry * 0.98;
      const fz = cz + p.z + Math.sin(ph) * Math.sin(th) * p.rz * 0.98;
      const apple = new THREE.IcosahedronGeometry(rng.range(0.021, 0.028), 0);
      apple.translate(fx, fy, fz);
      const fc = i % 4 === 0 ? 0xf56d2c : (i % 2 === 0 ? 0xe62e36 : 0xff4842);
      fruitGeos.push(normalizeGeo(apple, (_x, _y, _z, _i, out) => out.setHex(fc)));
    }
    return makeGroup('arbre_fruitier', [
      ['tronc', mergeGeos(trunkGeos), MAT_TRUNK, true],
      ['houppier', mergeGeos(crownGeos), MAT_FOLIAGE, true],
      ['fruits', mergeGeos(fruitGeos), MAT_FLAT, false],
    ]);
  }

  /** Rochers volcaniques sombres veinés de lave incandescente (photo 1). */
  function createVolcanicRock(seed = 1) {
    const rng = makeRng(seed);
    const basalt = { bot: 0x1a192a, mid: 0x2e2b45, top: 0x4b4668 };
    const rockGeos = [
      { x: 0, y: 0.08, z: 0, sx: 0.18, sy: 0.15, sz: 0.16 },
      { x: 0.14, y: 0.05, z: 0.08, sx: 0.11, sy: 0.095, sz: 0.10 },
      { x: -0.12, y: 0.045, z: -0.07, sx: 0.10, sy: 0.085, sz: 0.09 },
      { x: -0.05, y: 0.025, z: 0.13, sx: 0.07, sy: 0.055, sz: 0.065 },
    ].map((st, idx) => {
      const raw = new THREE.DodecahedronGeometry(1, 0);
      raw.scale(st.sx, st.sy, st.sz);
      displaceOrganic(raw, 0.022, 16.0, seed + idx * 3.9);
      raw.translate(st.x, st.y, st.z);
      return normalizeGeo(raw, (_x, y, _z, _i, out) => triGrad(y / 0.24, basalt, out));
    });
    const lavaGeos = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const pool = new THREE.CylinderGeometry(rng.range(0.032, 0.052), rng.range(0.04, 0.062), 0.026, 7);
      pool.translate(Math.cos(a) * 0.09, 0.015 + (i === 0 ? 0.08 : 0), Math.sin(a) * 0.09);
      lavaGeos.push(normalizeGeo(pool, (_x, _y, _z, _i, out) => out.setHex(i % 2 ? 0xffae26 : 0xff5a14)));
    }
    return makeGroup('rocher_volcanique', [
      ['basalte', mergeGeos(rockGeos), MAT_ROCK, true],
      ['lave', mergeGeos(lavaGeos), MAT_LAVA, false],
    ]);
  }

  /** Éolienne côtière blanche à socle orange et rotor 3 pales (photos 1, 2 & 3). */
  function createWindTurbine() {
    const padGeos = [];
    const base = new THREE.CylinderGeometry(0.16, 0.18, 0.03, 14);
    base.translate(0, 0.015, 0);
    padGeos.push(normalizeGeo(base, (_x, _y, _z, _i, out) => out.setHex(0xe8e4de)));
    const ring = new THREE.CylinderGeometry(0.125, 0.125, 0.036, 14);
    ring.translate(0, 0.016, 0);
    padGeos.push(normalizeGeo(ring, (_x, _y, _z, _i, out) => out.setHex(0xe66530)));

    const mast = cylBetween(new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0, 0.88, 0), 0.036, 0.020, 10, 0xd8dce6, 0xf6f8fc);
    const stripe = new THREE.CylinderGeometry(0.033, 0.035, 0.075, 10);
    stripe.translate(0, 0.16, 0);
    const stripeGeo = normalizeGeo(stripe, (_x, _y, _z, _i, out) => out.setHex(0xe64833));

    const nacelle = new THREE.BoxGeometry(0.068, 0.062, 0.155);
    nacelle.translate(0, 0.89, 0.015);
    const nacGeo = normalizeGeo(nacelle, (_x, _y, _z, _i, out) => out.setHex(0xf4f6fb));

    // Rotor séparé (nommé 'rotor') pour permettre une rotation fluide en temps réel !
    const rotorGeos = [];
    const hub = new THREE.ConeGeometry(0.026, 0.068, 8);
    hub.rotateX(Math.PI / 2);
    hub.translate(0, 0, 0.026);
    rotorGeos.push(normalizeGeo(hub, (_x, _y, _z, _i, out) => out.setHex(0xe64833)));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(0.024, 0.34, 0.008);
      blade.translate(0, 0.18, 0);
      blade.rotateZ(a);
      rotorGeos.push(normalizeGeo(blade, (_x, y, _z, _i, out) => {
        out.setHex(Math.hypot(_x, y) > 0.28 ? 0xe64833 : 0xf6f8fc);
      }));
    }
    const g = new THREE.Group();
    g.name = 'eolienne';
    const bodyMesh = new THREE.Mesh(mergeGeos([...padGeos, mast, stripeGeo, nacGeo]), MAT_PROP);
    bodyMesh.name = 'mat';
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    const rotorMesh = new THREE.Mesh(mergeGeos(rotorGeos), MAT_PROP);
    rotorMesh.name = 'rotor';
    rotorMesh.position.set(0, 0.89, 0.095);
    rotorMesh.castShadow = true;
    g.add(bodyMesh, rotorMesh);
    return g;
  }

  /** Phare côtier rayé rouge et blanc avec galerie noire et lanterne dorée (photo 2). */
  function createLighthouse() {
    const rockRaw = new THREE.DodecahedronGeometry(0.24, 0);
    rockRaw.scale(1.0, 0.42, 0.96);
    rockRaw.translate(0, 0.05, 0);
    const rockGeo = normalizeGeo(rockRaw, (_x, y, _z, _i, out) => triGrad(y / 0.14, PALETTE.rock, out));

    const towerGeos = [];
    const bands = 6;
    for (let i = 0; i < bands; i++) {
      const y0 = 0.10 + i * 0.125;
      const rB = 0.135 - i * 0.011;
      const rT = 0.135 - (i + 1) * 0.011;
      const seg = new THREE.CylinderGeometry(rT, rB, 0.128, 10);
      seg.translate(0, y0 + 0.062, 0);
      const col = i % 2 === 0 ? 0xf5f2eb : 0xd6392e;
      towerGeos.push(normalizeGeo(seg, (_x, _y, _z, _i, out) => out.setHex(col)));
    }
    // Galerie noire + toit conique rouge
    const gal = new THREE.CylinderGeometry(0.108, 0.095, 0.028, 12);
    gal.translate(0, 0.86, 0);
    towerGeos.push(normalizeGeo(gal, (_x, _y, _z, _i, out) => out.setHex(0x2a2d36)));
    const rail = new THREE.CylinderGeometry(0.108, 0.108, 0.042, 12, 1, true);
    rail.translate(0, 0.892, 0);
    towerGeos.push(normalizeGeo(rail, (_x, _y, _z, _i, out) => out.setHex(0x23262f)));
    const roof = new THREE.ConeGeometry(0.092, 0.115, 10);
    roof.translate(0, 1.035, 0);
    towerGeos.push(normalizeGeo(roof, (_x, _y, _z, _i, out) => out.setHex(0xc93026)));
    // Petite porte cintrée au pied
    const door = new THREE.BoxGeometry(0.055, 0.095, 0.03);
    door.translate(0, 0.15, 0.125);
    towerGeos.push(normalizeGeo(door, (_x, _y, _z, _i, out) => out.setHex(0x3a2a20)));

    const lantern = new THREE.CylinderGeometry(0.062, 0.062, 0.11, 10);
    lantern.translate(0, 0.925, 0);
    const lanternGeo = normalizeGeo(lantern, (_x, _y, _z, _i, out) => out.setHex(0xffe06b));

    return makeGroup('phare', [
      ['rocher', rockGeo, MAT_ROCK, true],
      ['tour', mergeGeos(towerGeos), MAT_PROP, true],
      ['lanterne', lanternGeo, MAT_BEACON, false],
    ]);
  }

  /** Montgolfière rayée orange & crème avec nacelle en osier (photos 2 & 3). */
  function createHotAirBalloon(seed = 1) {
    const prof = [
      new THREE.Vector2(0.055, 0.0),
      new THREE.Vector2(0.095, 0.08),
      new THREE.Vector2(0.185, 0.22),
      new THREE.Vector2(0.245, 0.38),
      new THREE.Vector2(0.232, 0.52),
      new THREE.Vector2(0.165, 0.64),
      new THREE.Vector2(0.072, 0.72),
      new THREE.Vector2(0.0, 0.74),
    ];
    const envRaw = new THREE.LatheGeometry(prof, 16);
    envRaw.translate(0, 0.26, 0);
    const envGeo = normalizeGeo(envRaw, (x, y, z, _i, out) => {
      const a = Math.atan2(z, x);
      const stripe = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8) % 2;
      if (y < 0.34) out.setHex(0xc95a24);
      else if (stripe === 0) out.setHex(seed % 2 ? 0xf27b29 : 0xe85a30);
      else out.setHex(0xfff1d6);
    });

    const basketGeos = [];
    const basket = new THREE.BoxGeometry(0.105, 0.088, 0.105);
    basket.translate(0, 0.044, 0);
    basketGeos.push(normalizeGeo(basket, (_x, y, _z, _i, out) => {
      _c1.setHex(0x6e4626); _c2.setHex(0x9e6c3f);
      out.copy(_c1).lerp(_c2, y / 0.09);
    }));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      basketGeos.push(cylBetween(
        new THREE.Vector3(sx * 0.045, 0.085, sz * 0.045),
        new THREE.Vector3(sx * 0.052, 0.27, sz * 0.052),
        0.004, 0.004, 3, 0x4d3420, 0x4d3420,
      ));
    }

    const burner = new THREE.IcosahedronGeometry(0.038, 0);
    burner.translate(0, 0.255, 0);
    const burnerGeo = normalizeGeo(burner, (_x, _y, _z, _i, out) => out.setHex(0xffc94d));

    return makeGroup('montgolfiere', [
      ['enveloppe', envGeo, MAT_PROP, true],
      ['nacelle', mergeGeos(basketGeos), MAT_TRUNK, true],
      ['bruleur', burnerGeo, MAT_BEACON, false],
    ]);
  }

  /** Voilier côtier stylisé à grand-voile crème et foc rouge (photo 2). */
  function createSailboat() {
    const hullGeos = [];
    const hull = new THREE.CylinderGeometry(0.16, 0.11, 0.11, 8);
    hull.scale(0.68, 1.0, 2.35);
    hull.translate(0, 0.055, 0);
    hullGeos.push(normalizeGeo(hull, (_x, y, _z, _i, out) => {
      out.setHex(y < 0.045 ? 0xc93b2e : 0x7b4c2e);
    }));
    const deck = new THREE.CylinderGeometry(0.13, 0.13, 0.016, 8);
    deck.scale(0.66, 1.0, 2.2);
    deck.translate(0, 0.11, 0);
    hullGeos.push(normalizeGeo(deck, (_x, _y, _z, _i, out) => out.setHex(0xdcb486)));
    const mast = cylBetween(new THREE.Vector3(0, 0.11, 0.02), new THREE.Vector3(0, 0.72, 0.02), 0.012, 0.008, 6, 0x5c3c24, 0x8a5f3b);
    const boom = cylBetween(new THREE.Vector3(0, 0.22, 0.02), new THREE.Vector3(0, 0.22, -0.30), 0.008, 0.006, 5, 0x6b462a, 0x6b462a);
    hullGeos.push(mast, boom);

    // Grand-voile crème & foc corail (triangulaires doubles faces)
    const sailPos = [
      // Grand-voile
      0, 0.22, 0.02,   0, 0.70, 0.02,   0.045, 0.23, -0.29,
      // Foc avant
      0, 0.18, 0.05,   0, 0.62, 0.03,   -0.035, 0.17, 0.34,
    ];
    const sailCol = [
      1, 0.96, 0.88,   1, 0.98, 0.92,   0.95, 0.88, 0.76,
      0.92, 0.26, 0.20, 0.96, 0.36, 0.26, 0.84, 0.20, 0.16,
    ];
    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute('position', new THREE.Float32BufferAttribute(sailPos, 3));
    sailGeo.setAttribute('color', new THREE.Float32BufferAttribute(sailCol, 3));
    sailGeo.computeVertexNormals();
    const sailMat = makeMat({ name: 'Mat_Voile', roughness: 0.72, doubleSided: true });

    return makeGroup('voilier', [
      ['coque', mergeGeos(hullGeos), MAT_PROP, true],
      ['voiles', sailGeo, sailMat, true],
    ]);
  }

  /** Biodôme géodésique turquoise vitré à armature dorée abritant un palmier (photo 3). */
  function createBiodome(seed = 1) {
    const baseRaw = new THREE.CylinderGeometry(0.46, 0.49, 0.06, 12);
    baseRaw.translate(0, 0.03, 0);
    const baseGeo = normalizeGeo(baseRaw, (_x, y, _z, _i, out) => {
      out.setHex(y > 0.055 ? 0x6ba64c : 0xe9e6de);
    });

    const domeRaw = new THREE.IcosahedronGeometry(0.42, 1);
    // Coupe l'hémisphère inférieur
    const dPos = domeRaw.toNonIndexed().attributes.position;
    const kept = [];
    for (let i = 0; i < dPos.count; i += 3) {
      const yMid = (dPos.getY(i) + dPos.getY(i + 1) + dPos.getY(i + 2)) / 3;
      if (yMid >= -0.02) {
        for (let k = 0; k < 3; k++) {
          kept.push(dPos.getX(i + k), Math.max(0, dPos.getY(i + k)) + 0.055, dPos.getZ(i + k));
        }
      }
    }
    const glassGeo = new THREE.BufferGeometry();
    glassGeo.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
    glassGeo.computeVertexNormals();
    const gCol = new Float32Array(kept.length);
    for (let i = 0; i < kept.length; i += 3) {
      const t = Math.max(0, Math.min(1, kept[i + 1] / 0.48));
      _c1.setHex(0x2899b0); _c2.setHex(0x7be0d8);
      _c0.copy(_c1).lerp(_c2, t);
      gCol[i] = _c0.r; gCol[i + 1] = _c0.g; gCol[i + 2] = _c0.b;
    }
    glassGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));

    // Armature géodésique dorée
    const frameGeos = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const arc = new THREE.TorusGeometry(0.424, 0.012, 4, 16, Math.PI);
      arc.rotateY(a);
      arc.translate(0, 0.055, 0);
      frameGeos.push(normalizeGeo(arc, (_x, _y, _z, _i, out) => out.setHex(0xe3c26d)));
    }
    const ring = new THREE.TorusGeometry(0.425, 0.014, 4, 24);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, 0.06, 0);
    frameGeos.push(normalizeGeo(ring, (_x, _y, _z, _i, out) => out.setHex(0xe3c26d)));
    // Petit palmier à l'intérieur du biodôme
    const innerPalm = createPalm(seed + 7, { height: 0.25, lean: 0.04 });
    const g = makeGroup('biodome', [
      ['socle', baseGeo, MAT_PROP, true],
      ['armature', mergeGeos(frameGeos), MAT_PROP, true],
      ['verre', glassGeo, MAT_GLASS, false],
    ]);
    innerPalm.scale.setScalar(0.85);
    innerPalm.position.set(0, 0.05, 0);
    g.add(innerPalm);
    return g;
  }

  // ── 9. SOCLE / FALAISE HEXAGONALE (pour tuiles de forêt) ──────────────────
  /** Crée un prisme hexagonal pointy-top parfaitement aligné (compatible grille web_cites, rayon = 1.0). */
  function createHexBase(radius = 0.994, cliffHeight = 0.18, soilColor = PALETTE.soilRed, rimColor = PALETTE.cliffWhite, soilDark = null) {
    // NB : CylinderGeometry(..., 6) dans Three.js est DÉJÀ pointy-top (sommets en ±Z, faces plates en ±X).
    // On NE fait donc PAS de rotateY(Math.PI / 6), ce qui garantit un pavage nid d'abeille parfait avec axialToWorld.
    const soilGeoRaw = new THREE.CylinderGeometry(radius * 0.925, radius * 0.925, 0.032, 6);
    soilGeoRaw.translate(0, -0.015, 0);
    const soilGeo = normalizeGeo(soilGeoRaw, (x, y, z, _i, out) => {
      _c1.setHex(soilColor);
      if (soilDark !== null) {
        const d = Math.min(1, Math.hypot(x, z) / radius);
        _c2.setHex(soilDark);
        out.copy(_c2).lerp(_c1, d * 0.7 + (y > -0.01 ? 0.3 : 0));
      } else {
        out.copy(_c1).multiplyScalar(y > -0.01 ? 1.04 : 0.78);
      }
    });

    // Parois parfaitement verticales pour que les hexagones voisins s'emboîtent sans écart ni chevauchement
    const cliffRaw = new THREE.CylinderGeometry(radius, radius, cliffHeight, 6);
    cliffRaw.translate(0, -cliffHeight * 0.5 - 0.02, 0);
    const cliffGeo = normalizeGeo(cliffRaw, (_x, y, _z, _i, out) => {
      const t = Math.max(0, Math.min(1, (y + cliffHeight + 0.02) / cliffHeight));
      _c1.setHex(0xb4b0ca);
      _c2.setHex(rimColor);
      out.copy(_c1).lerp(_c2, t * 0.85 + 0.15);
    });

    // Fine corniche blanche alignée autour du sol
    const bevelRaw = new THREE.CylinderGeometry(radius * 0.996, radius * 1.0, 0.028, 6);
    bevelRaw.translate(0, -0.024, 0);
    const bevelGeo = normalizeGeo(bevelRaw, (_x, y, _z, _i, out) => {
      _c1.setHex(0xd6d3e4); _c2.setHex(0xf7f5fb);
      out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, (y + 0.038) / 0.028)));
    });

    // Petits galets / relief subtil sur le sol de la tuile
    const g = new THREE.Group();
    g.name = 'socle_hex';
    const soilMesh = new THREE.Mesh(soilGeo, MAT_HEX_SOIL);
    soilMesh.name = 'sol';
    soilMesh.receiveShadow = true;
    soilMesh.castShadow = false;
    const cliffMesh = new THREE.Mesh(mergeGeos([cliffGeo, bevelGeo]), MAT_HEX_CLIFF);
    cliffMesh.name = 'falaise';
    cliffMesh.receiveShadow = true;
    cliffMesh.castShadow = true;
    g.add(soilMesh, cliffMesh);
    return g;
  }

  /** Place un enfant dans un hexagone avec position/rotation/échelle. */
  function place(parent, child, x, z, scale = 1, ry = 0, y = 0) {
    child.position.set(x, y, z);
    child.rotation.y = ry;
    child.scale.setScalar(scale);
    parent.add(child);
    return child;
  }

  /** Ramène dans la case (apothème 0,866) chaque plante dont les palmes ou la cime en sortent ; un champ trop large se resserre. */
  function rentrer(root, max = 0.84) {
    const v = new THREE.Vector3(), N = [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]);
    const exces = (o) => {
      o.updateMatrixWorld(true);
      const M = N.map(() => -Infinity);
      o.traverse((m) => {
        if (!m.isMesh) return;
        const P = m.geometry.attributes.position;
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); N.forEach(([x, z], k) => { M[k] = Math.max(M[k], v.x * x + v.z * z); }); }
      });
      return M;
    };
    root.updateMatrixWorld(true);
    for (const o of root.children) {
      if (o.name === 'socle_hex') continue;
      for (let t = 0; t < 4; t++) exces(o).forEach((d, k) => { if (d > max) { o.position.x -= N[k][0] * (d - max) * 0.6; o.position.z -= N[k][1] * (d - max) * 0.6; } });
      const d = Math.max(...exces(o));
      if (d > max + 0.01) { const s = max / d; o.position.x *= s; o.position.z *= s; o.scale.x *= s; o.scale.z *= s; o.updateMatrixWorld(true); }
    }
    return root;
  }

  /** Vérifie qu'un point (x, z) reste à l'intérieur d'un hexagone pointy-top de rayon r. */
  function insideHex(x, z, r = 0.78) {
    const ax = Math.abs(x), az = Math.abs(z);
    if (ax > r * 0.866) return false;
    return az + ax * 0.57735 <= r;
  }

  /** Générateur de positions espacées à l'intérieur d'un hexagone. */
  function makeHexSampler(rng, maxR = 0.76) {
    const pts = [];
    return (minDist = 0.24, tries = 24) => {
      for (let t = 0; t < tries; t++) {
        const a = rng.range(0, Math.PI * 2);
        const r = Math.sqrt(rng()) * maxR;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!insideHex(x, z, maxR)) continue;
        if (pts.every((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 >= minDist * minDist)) {
          pts.push([x, z]);
          return [x, z];
        }
      }
      return null;
    };
  }

  // ── 10. FORÊTS HEXAGONALES COMPLÈTES ──────────────────────────────────────
  function createForestHex(type, seed = 42, opts = {}) {
    const rng = makeRng(seed);
    const includeBase = opts.includeBase !== false;
    const cliffHeight = opts.cliffHeight ?? 0.22;
    const root = new THREE.Group();
    root.name = `foret_${type}`;
    const sample = makeHexSampler(rng, 0.74);

    if (type === 'palmeraie') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilRed, PALETTE.cliffWhite, PALETTE.soilRedDark));
      // 6 palmiers courbés aux hauteurs & orientations variées
      const presets = [
        { h: 0.92, s: 1.04 },
        { h: 0.80, s: 0.96 },
        { h: 0.72, s: 0.88 },
        { h: 0.86, s: 0.98 },
        { h: 0.68, s: 0.84 },
        { h: 0.78, s: 0.92 },
      ];
      presets.forEach((p, i) => {
        const pos = sample(0.28);
        if (pos) place(root, createPalm(seed + i * 7, { height: p.h }), pos[0], pos[1], p.s, rng.range(0, 6.28));
      });
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.22);
        if (pos) place(root, createPalm(seed + 50 + i * 11, { dwarf: true }), pos[0], pos[1], rng.range(0.75, 1.05), rng.range(0, 6.28));
      }
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.18);
        if (pos) place(root, createBush(seed + 80 + i * 5, i === 2 ? 'mauve' : 'olive'), pos[0], pos[1], rng.range(0.75, 1.05), rng.range(0, 6.28));
      }
      for (let i = 0; i < 6; i++) {
        const pos = sample(0.12);
        if (pos) place(root, createGrassTuft(seed + 120 + i * 3, true), pos[0], pos[1], rng.range(0.85, 1.25), rng.range(0, 6.28));
      }
      const rp = sample(0.16);
      if (rp) place(root, createRock(seed + 200), rp[0], rp[1], 0.85, rng.range(0, 6.28));
    } else if (type === 'feuillue') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilOlive, PALETTE.cliffWhite, 0x6f6e33));
      const species = ['olive', 'olive', 'gold', 'plum', 'tiered', 'olive'];
      species.forEach((sp, i) => {
        const pos = sample(0.28);
        if (!pos) return;
        const tree = sp === 'tiered'
          ? createTieredBroadleaf(seed + i * 13)
          : createBroadleaf(seed + i * 13, sp);
        place(root, tree, pos[0], pos[1], rng.range(0.84, 1.12), rng.range(0, 6.28));
      });
      for (let i = 0; i < 4; i++) {
        const pos = sample(0.16);
        if (pos) place(root, createBush(seed + 70 + i * 9, i < 2 ? 'mauve' : 'olive'), pos[0], pos[1], rng.range(0.75, 1.1), rng.range(0, 6.28));
      }
      for (let i = 0; i < 5; i++) {
        const pos = sample(0.12);
        if (pos) place(root, createGrassTuft(seed + 130 + i * 3, i % 2 === 0), pos[0], pos[1], rng.range(0.8, 1.15), rng.range(0, 6.28));
      }
    } else if (type === 'coniferes') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilMoss, PALETTE.cliffWhite, 0x434424));
      for (let i = 0; i < 15; i++) { // (des sapins seuls : quelques grands, puis de plus en plus jeunes)
        const pos = sample(i < 5 ? 0.24 : 0.17);
        if (!pos) continue;
        const compact = i >= 6;
        const pine = createPine(seed + i * 17, { compact });
        pine.rotation.z = rng.range(-0.04, 0.04);
        place(root, pine, pos[0], pos[1], i < 3 ? rng.range(1.1, 1.3) : i < 9 ? rng.range(0.75, 1.0) : rng.range(0.42, 0.62), rng.range(0, 6.28));
      }
      for (let i = 0; i < 2; i++) {
        const pos = sample(0.16);
        if (pos) place(root, createRock(seed + 90 + i * 7), pos[0], pos[1], rng.range(0.75, 1.1), rng.range(0, 6.28));
      }
      for (let i = 0; i < 4; i++) {
        const pos = sample(0.12);
        if (pos) place(root, createGrassTuft(seed + 140 + i * 3, false), pos[0], pos[1], rng.range(0.8, 1.1), rng.range(0, 6.28));
      }
    } else if (type === 'mixte') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilOlive, PALETTE.cliffWhite, PALETTE.soilRedDark));
      const mix = [
        () => createPalm(seed + 1, { height: 0.84 }),
        () => createPalm(seed + 2, { height: 0.68 }),
        () => createBroadleaf(seed + 3, 'olive'),
        () => createBroadleaf(seed + 4, 'plum'),
        () => createBroadleaf(seed + 5, 'gold'),
        () => createCypress(seed + 6, { scale: 0.96 }),
      ];
      mix.forEach((fn) => {
        const pos = sample(0.27);
        if (pos) place(root, fn(), pos[0], pos[1], rng.range(0.85, 1.08), rng.range(0, 6.28));
      });
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.16);
        if (pos) place(root, createBush(seed + 80 + i * 5, i === 0 ? 'flower' : i === 1 ? 'mauve' : 'olive'), pos[0], pos[1], rng.range(0.8, 1.05), rng.range(0, 6.28));
      }
      for (let i = 0; i < 5; i++) {
        const pos = sample(0.12);
        if (pos) place(root, createGrassTuft(seed + 110 + i * 3, true), pos[0], pos[1], rng.range(0.85, 1.2), rng.range(0, 6.28));
      }
    } else if (type === 'parc_cypres') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilPark, PALETTE.cliffWhite, 0x7b7537));
      // Cyprès alignés en arc léger + arbre d'ornement + buissons fleuris corail
      const cyps = [
        [-0.36, -0.18, 1.08],
        [-0.14, -0.34, 0.96],
        [0.18, -0.30, 1.12],
        [0.40, -0.06, 0.92],
      ];
      cyps.forEach(([x, z, sc], i) => place(root, createCypress(seed + i * 9, { scale: sc }), x, z, 1, rng.range(0, 6.28)));
      place(root, createBroadleaf(seed + 41, 'gold'), -0.06, 0.14, 0.96, rng.range(0, 6.28));
      place(root, createBush(seed + 51, 'flower'), 0.24, 0.24, 1.05, 0.4);
      place(root, createBush(seed + 52, 'flower'), -0.34, 0.24, 0.92, 1.9);
      place(root, createBush(seed + 53, 'olive'), 0.04, 0.40, 0.85, 2.5);
      for (let i = 0; i < 4; i++) {
        const pos = sample(0.14);
        if (pos) place(root, createGrassTuft(seed + 150 + i * 3, true), pos[0], pos[1], 0.95, rng.range(0, 6.28));
      }
    } else if (type === 'marais') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilWater, PALETTE.cliffWhite, PALETTE.soilMud));
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.36);
        if (pos) place(root, createWaterLily(seed + i * 11), pos[0], pos[1], rng.range(0.92, 1.25), rng.range(0, 6.28), 0.0);
      }
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.24);
        if (pos) place(root, createPitcherPlant(seed + 40 + i * 7), pos[0], pos[1], rng.range(0.9, 1.25), rng.range(0, 6.28));
      }
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.22);
        if (pos) place(root, createCattail(seed + 80 + i * 5), pos[0], pos[1], rng.range(0.9, 1.18), rng.range(0, 6.28));
      }
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.20);
        if (pos) place(root, createPampa(seed + 120 + i * 9), pos[0], pos[1], rng.range(0.82, 1.05), rng.range(0, 6.28));
      }
    } else if (type === 'ble') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, 0xd49d2a, PALETTE.cliffWhite, 0x996514));
      // Tapis doré dense et ondulant fusionné en 1 seul maillage (performant & zéro trou visible)
      const windDir = rng.range(0.2, 0.85);
      const fieldGeos = [];
      const sp = 0.28;
      for (let row = -3; row <= 3; row++) {
        for (let col = -3; col <= 3; col++) {
          const lx = col * sp + (row % 2 ? sp * 0.5 : 0) + rng.range(-0.032, 0.032);
          const lz = row * sp * 0.87 + rng.range(-0.032, 0.032);
          if (!insideHex(lx, lz, 0.82)) continue;
          const tuft = createWheat(seed + row * 19 + col * 7, { windDir, compact: true });
          const g = tuft.children[0].geometry;
          const sc = rng.range(1.06, 1.38);
          g.scale(sc, sc * rng.range(0.9, 1.14), sc);
          g.translate(lx, 0, lz);
          fieldGeos.push(g);
        }
      }
      const fieldMesh = new THREE.Mesh(mergeGeos(fieldGeos), MAT_GRASS);
      fieldMesh.name = 'champ_ble';
      fieldMesh.castShadow = true;
      fieldMesh.receiveShadow = true;
      root.add(fieldMesh);
      // Touche poétique : quelques coquelicots écarlates nichés dans le blé doré
      const poppyGeos = [];
      for (let i = 0; i < 6; i++) {
        const p = sample(0.28);
        if (!p) continue;
        const fl = new THREE.IcosahedronGeometry(0.024, 0);
        fl.translate(p[0], rng.range(0.26, 0.36), p[1]);
        poppyGeos.push(normalizeGeo(fl, (_x, _y, _z, _i, out) => out.setHex(i % 2 ? 0xe6453a : 0xff624a)));
      }
      if (poppyGeos.length) {
        const pm = new THREE.Mesh(mergeGeos(poppyGeos), MAT_FLAT);
        pm.name = 'coquelicots';
        root.add(pm);
      }
    } else if (type === 'prairie') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilOlive, PALETTE.cliffWhite, 0x6f7a30));
      place(root, createBroadleaf(seed + 1, 'gold'), -0.26, -0.22, 1.06, rng.range(0, 6.28));
      place(root, createBroadleaf(seed + 2, 'olive'), 0.30, -0.18, 0.90, rng.range(0, 6.28));
      for (let i = 0; i < 6; i++) {
        const pos = sample(0.20);
        if (pos) place(root, createTulips(seed + 20 + i * 7), pos[0], pos[1], rng.range(0.95, 1.32), rng.range(0, 6.28));
      }
      for (let i = 0; i < 5; i++) {
        const pos = sample(0.22);
        if (pos) place(root, createThickGrass(seed + 60 + i * 11), pos[0], pos[1], rng.range(0.85, 1.15), rng.range(0, 6.28));
      }
      const fp = sample(0.22);
      if (fp) place(root, createBush(seed + 99, 'flower'), fp[0], fp[1], 0.92, rng.range(0, 6.28));
    } else if (type === 'plage') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, PALETTE.soilSand, PALETTE.cliffWhite, PALETTE.soilSandDark));
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.32);
        if (pos) place(root, createPalm(seed + i * 13, { height: rng.range(0.66, 0.88), lean: rng.range(0.16, 0.26) }), pos[0], pos[1], rng.range(0.9, 1.08), rng.range(0, 6.28));
      }
      for (let i = 0; i < 5; i++) {
        const pos = sample(0.20);
        if (pos) place(root, createPampa(seed + 40 + i * 7), pos[0], pos[1], rng.range(0.82, 1.12), rng.range(0, 6.28));
      }
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.22);
        if (pos) place(root, createFern(seed + 80 + i * 5), pos[0], pos[1], rng.range(0.9, 1.2), rng.range(0, 6.28));
      }
      for (let i = 0; i < 3; i++) {
        const pos = sample(0.20);
        if (pos) place(root, createThickGrass(seed + 120 + i * 3), pos[0], pos[1], rng.range(0.8, 1.05), rng.range(0, 6.28));
      }
    } else if (type === 'volcan') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, 0x3a3436, 0x5a5052, 0x1c181a));
      // Un vrai cône : flancs ravinés, cratère ouvert sur la lave, coulées qui descendent en suivant la pente
      const N = 18, PROFIL = [[0.8, 0], [0.7, 0.05], [0.56, 0.16], [0.42, 0.31], [0.31, 0.46], [0.235, 0.555], [0.2, 0.565], [0.155, 0.5]];
      const pli = Array.from({ length: N }, (_, i) => Math.sin(i * 2.1 + seed) * 0.5 + rng.range(-0.5, 0.5));
      const flanc = (a, k) => { const u = (((a / (Math.PI * 2)) % 1) + 1) % 1 * N, i = Math.floor(u) % N, f = u - Math.floor(u), d = pli[i] * (1 - f) + pli[(i + 1) % N] * f, [r, y] = PROFIL[k], w = k > 0 && k < 5 ? 1 : k ? 0.35 : 0.2; return [Math.cos(a) * r * (1 + d * 0.07 * w), y + (k > 0 && k < 7 ? d * 0.022 : 0), Math.sin(a) * r * (1 + d * 0.07 * w)]; };
      const pos3 = [];
      for (let k = 0; k + 1 < PROFIL.length; k++) for (let i = 0; i < N; i++) { const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, A = flanc(a0, k), B = flanc(a1, k), C = flanc(a1, k + 1), D = flanc(a0, k + 1); pos3.push(...A, ...D, ...C, ...A, ...C, ...B); }
      const cone = new THREE.BufferGeometry(); cone.setAttribute('position', new THREE.Float32BufferAttribute(pos3, 3)); cone.computeVertexNormals();
      const coneMesh = new THREE.Mesh(normalizeGeo(cone, (x, y, z, _i, out) => { triGrad(y / 0.56, { bot: 0x2e2a2c, mid: 0x4c4244, top: 0x7a5a50 }, out); if (Math.hypot(x, z) < 0.21) out.lerp(_c1.setHex(0x8a2f1c), 0.55); }), MAT_ROCK);
      coneMesh.name = 'cratere'; coneMesh.castShadow = true; coneMesh.receiveShadow = true; root.add(coneMesh);
      const lac = new THREE.CylinderGeometry(0.17, 0.17, 0.02, 14); lac.translate(0, 0.505, 0);
      const lavaGeos = [normalizeGeo(lac, (x, _y, z, _i, out) => { _c1.setHex(0xffdf48); _c2.setHex(0xf0500e); out.copy(_c1).lerp(_c2, Math.min(1, Math.hypot(x, z) / 0.17)); })];
      [[0.7, 1], [2.75, 2], [4.7, 3]].forEach(([a, fin]) => { // (fin : jusqu'où descend la coulée)
        const P = [], bords = (k) => { const l = [0.05, 0.07, 0.055, 0.045, 0.05, 0.05, 0.05, 0.05][k] / PROFIL[k][0] * 0.62, b = a + Math.sin(k * 1.7 + a) * 0.1; return [flanc(b - l, k), flanc(b + l, k)].map(([x, y, z]) => [x * 1.012, y + 0.009, z * 1.012]); };
        for (let k = 6; k > fin; k--) { const [A, B] = bords(k), [D, C] = bords(k - 1); P.push(...A, ...B, ...C, ...A, ...C, ...D); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
        lavaGeos.push(normalizeGeo(g, (_x, y, _z, _i, out) => { _c1.setHex(0xe8360c); _c2.setHex(0xffb52a); out.copy(_c1).lerp(_c2, Math.min(1, y / 0.5)); }));
      });
      const lavaMesh = new THREE.Mesh(mergeGeos(lavaGeos), MAT_LAVA); lavaMesh.name = 'magma'; root.add(lavaMesh); // (sa fumée : des particules, index.js)
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.2; place(root, createVolcanicRock(seed + 50 + i), Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.42, a); }
    } else if (type === 'verger') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, 0x8e4b30, PALETTE.cliffWhite, 0x62311d));
      // Parcelles de pelouse verte surélevées avec 5 pommiers chargés de fruits
      const bed = new THREE.CylinderGeometry(0.84, 0.86, 0.025, 6);
      bed.translate(0, 0.012, 0);
      const bedMesh = new THREE.Mesh(normalizeGeo(bed, (_x, _y, _z, _i, out) => out.setHex(0x6e9c38)), MAT_HEX_SOIL);
      bedMesh.receiveShadow = true;
      root.add(bedMesh);
      const spots = [[0, 0], [-0.42, -0.22], [0.42, -0.22], [-0.36, 0.32], [0.36, 0.32]];
      spots.forEach(([sx, sz], i) => {
        place(root, createFruitTree(seed + i * 11), sx, sz, rng.range(0.88, 1.06), rng.range(0, 6.28), 0.022);
      });
      for (let i = 0; i < 4; i++) {
        const pos = sample(0.18);
        if (pos) place(root, createBush(seed + 70 + i * 5, 'olive'), pos[0], pos[1], 0.72, rng.range(0, 6.28), 0.02);
      }
    } else if (type === 'pivot') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, 0x8a9c42, PALETTE.cliffWhite, 0x616e2c));
      // Cercles concentriques dorés/ochre typiques de l'agriculture à pivot (photo 4)
      const rings = [
        { r: 0.80, h: 0.014, col: 0xa6621c },
        { r: 0.65, h: 0.022, col: 0xd99228 },
        { r: 0.50, h: 0.028, col: 0xb56e1e },
        { r: 0.35, h: 0.034, col: 0xf0b532 },
        { r: 0.20, h: 0.040, col: 0xc97f22 },
      ];
      const ringGeos = rings.map((rg) => {
        const c = new THREE.CylinderGeometry(rg.r, rg.r + 0.012, rg.h, 24);
        c.translate(0, rg.h * 0.5, 0);
        return normalizeGeo(c, (_x, _y, _z, _i, out) => out.setHex(rg.col));
      });
      const cropsMesh = new THREE.Mesh(mergeGeos(ringGeos), MAT_HEX_SOIL);
      cropsMesh.name = 'cultures_pivot'; cropsMesh.receiveShadow = true;
      root.add(cropsMesh);
      // Moyeu central + bras d'irrigation métallique (nommé 'bras_pivot')
      const hub = new THREE.CylinderGeometry(0.055, 0.07, 0.14, 8);
      hub.translate(0, 0.07, 0);
      const hubMesh = new THREE.Mesh(normalizeGeo(hub, (_x, _y, _z, _i, out) => out.setHex(0xdfe3eb)), MAT_PROP);
      hubMesh.castShadow = true;
      root.add(hubMesh);
      const arm = new THREE.BoxGeometry(0.78, 0.024, 0.032);
      arm.translate(0.39, 0.085, 0);
      const armWheel = new THREE.CylinderGeometry(0.028, 0.028, 0.06, 8);
      armWheel.rotateX(Math.PI / 2);
      armWheel.translate(0.68, 0.04, 0);
      const armMesh = new THREE.Mesh(mergeGeos([
        normalizeGeo(arm, (_x, _y, _z, _i, out) => out.setHex(0xe8ecf4)),
        normalizeGeo(armWheel, (_x, _y, _z, _i, out) => out.setHex(0x4b5260)),
      ]), MAT_PROP);
      armMesh.name = 'bras_pivot'; armMesh.castShadow = true;
      root.add(armMesh);
    } else if (type === 'vigne') {
      if (includeBase) root.add(createHexBase(0.998, cliffHeight, 0xe8e4dc, PALETTE.cliffWhite, 0xcac6bc));
      // Un vignoble : de longs rangs parallèles d'un bord à l'autre, leurs piquets et leurs grappes ; un petit chai au bout de son chemin
      const R = 0.82, large = (z) => Math.min(R * 0.866, (R - Math.abs(z)) * 1.732) - 0.03, bois = [], feuilles = [], murs = [], mettre = (l, g, x, y, z, col) => { g.translate(x, y, z); l.push(normalizeGeo(g, (_x, _y, _z, _i, out) => out.setHex(col))); };
      const pre = new THREE.CylinderGeometry(R, R + 0.02, 0.018, 6); mettre(murs, pre, 0, 0.009, 0, 0x9fb254);
      const chai = [0.42, -0.33], occupe = (x, z) => (Math.abs(x - chai[0]) < 0.2 && Math.abs(z - chai[1]) < 0.15) || (Math.abs(x - chai[0]) < 0.045 && z > chai[1]);
      for (let k = -5; k <= 5; k++) {
        const z = k * 0.135, L = large(z); if (L < 0.12) continue;
        for (let x = -L; x < L; x += 0.07) {
          if (occupe(x, z)) continue; mettre(murs, new THREE.BoxGeometry(0.072, 0.012, 0.06), x, 0.02, z, 0x8a6238);
          const f = new THREE.DodecahedronGeometry(1, 0); f.scale(0.044, 0.042 + rng() * 0.012, 0.032); mettre(feuilles, f, x, 0.082 + rng() * 0.008, z, rng.pick([0x5c9434, 0x6fa83c, 0x4c8430, 0x7cb444]));
          mettre(bois, new THREE.CylinderGeometry(0.005, 0.007, 0.06, 4), x, 0.045, z, 0x6a4a30);
          for (const s of [-1, 1]) if (rng() < 0.7) { const g = new THREE.IcosahedronGeometry(0.013, 0); g.scale(1, 1.4, 1); mettre(feuilles, g, x + rng.range(-0.02, 0.02), 0.06, z + s * 0.027, rng.pick([0x5a2a78, 0x6f3a94, 0x4a2068])); }
        }
        for (const s of [-1, 1]) if (!occupe(s * L, z)) mettre(bois, new THREE.CylinderGeometry(0.007, 0.007, 0.13, 5), s * L, 0.07, z, 0x8a6a48);
      }
      mettre(murs, new THREE.BoxGeometry(0.06, 0.006, 0.62), chai[0], 0.02, 0.05, 0xd8c498); // le chemin, le chai et ses tonneaux
      mettre(murs, new THREE.BoxGeometry(0.22, 0.12, 0.14), chai[0], 0.075, chai[1], 0xeadcc0); mettre(murs, new THREE.BoxGeometry(0.05, 0.075, 0.004), chai[0], 0.055, chai[1] + 0.072, 0x7a4a30);
      const toitG = new THREE.CylinderGeometry(0.001, 0.115, 0.075, 4, 1); toitG.rotateY(Math.PI / 4); toitG.scale(1.5, 1, 1); mettre(murs, toitG, chai[0], 0.172, chai[1], 0xc05a3a);
      for (let i = 0; i < 3; i++) { const t = new THREE.CylinderGeometry(0.018, 0.018, 0.034, 8); t.rotateX(Math.PI / 2); mettre(murs, t, chai[0] - 0.09 + i * 0.038, 0.034, chai[1] + 0.1, 0x9a6238); }
      for (const [nom, l, mat] of [['sol_vigne', murs, MAT_ROCK], ['ceps', bois, MAT_TRUNK], ['rangs_vigne', feuilles, MAT_FOLIAGE]]) { const o = new THREE.Mesh(mergeGeos(l), mat); o.name = nom; o.castShadow = o.receiveShadow = true; root.add(o); }
    }
    return rentrer(root);
  }

  /** Fabrique un modèle par son identifiant du CATALOG. */
  function createById(id, seed = 42, opts = {}) {
    switch (id) {
      case 'palmier': return createPalm(seed, opts);
      case 'palmier_nain': return createPalm(seed, { ...opts, dwarf: true });
      case 'feuillu_olive': return createBroadleaf(seed, 'olive');
      case 'feuillu_dore': return createBroadleaf(seed, 'gold');
      case 'feuillu_prune': return createBroadleaf(seed, 'plum');
      case 'feuillu_etage': return createTieredBroadleaf(seed);
      case 'sapin': return createPine(seed, opts);
      case 'sapin_jeune': return createPine(seed, { ...opts, compact: true });
      case 'cypres': return createCypress(seed, opts);
      case 'buisson': return createBush(seed, 'olive');
      case 'buisson_fleur': return createBush(seed, 'flower');
      case 'buisson_mauve': return createBush(seed, 'mauve');
      case 'herbe_doree': return createGrassTuft(seed, true);
      case 'herbe_epaisse': return createThickGrass(seed);
      case 'rocher': return createRock(seed);
      case 'nenuphar': return createWaterLily(seed);
      case 'sarracenie': return createPitcherPlant(seed);
      case 'massette': return createCattail(seed);
      case 'pampa': return createPampa(seed);
      case 'fougere': return createFern(seed);
      case 'tulipe_violette': return createTulips(seed);
      case 'ble': return createWheat(seed);
      case 'arbre_fruitier': return createFruitTree(seed);
      case 'rocher_volcanique': return createVolcanicRock(seed);
      case 'eolienne': return createWindTurbine();
      case 'phare': return createLighthouse();
      case 'montgolfiere': return createHotAirBalloon(seed);
      case 'voilier': return createSailboat();
      case 'biodome': return createBiodome(seed);
      case 'foret_palmeraie': return createForestHex('palmeraie', seed, opts);
      case 'foret_feuillue': return createForestHex('feuillue', seed, opts);
      case 'foret_coniferes': return createForestHex('coniferes', seed, opts);
      case 'foret_mixte': return createForestHex('mixte', seed, opts);
      case 'foret_parc_cypres': return createForestHex('parc_cypres', seed, opts);
      case 'foret_marais': return createForestHex('marais', seed, opts);
      case 'foret_ble': return createForestHex('ble', seed, opts);
      case 'foret_prairie': return createForestHex('prairie', seed, opts);
      case 'foret_plage': return createForestHex('plage', seed, opts);
      case 'foret_volcan': return createForestHex('volcan', seed, opts);
      case 'foret_verger': return createForestHex('verger', seed, opts);
      case 'foret_pivot': return createForestHex('pivot', seed, opts);
      case 'foret_vigne': return createForestHex('vigne', seed, opts);
      default: throw new Error(`Modèle inconnu : ${id}`);
    }
  }

  /** Calcule le nombre de triangles, de sommets et la boîte englobante d'un objet. */
  function measure(obj) {
    let triangles = 0, vertices = 0, meshes = 0;
    obj.traverse((n) => {
      if (n.isMesh) {
        meshes++;
        const count = n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count;
        vertices += n.geometry.attributes.position.count;
        triangles += Math.round(count / 3);
      }
    });
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    return {
      meshes,
      vertices,
      triangles,
      size: { x: +size.x.toFixed(3), y: +size.y.toFixed(3), z: +size.z.toFixed(3) },
      minY: +box.min.y.toFixed(3),
    };
  }

  /** Active une légère animation de vent unifiée sur les arbres/buissons/herbes (tronc et couronne solidaires). */
  const windUniforms = { uTime: { value: 0 }, uStrength: { value: 1.0 } };
  /** (le vent vient du moteur : patchSurface dans makeMat) */
  function enableWindShader() {}

  /** La nuit (n : 0 jour → 1 nuit) : lanternes des phares et lave plus vives. */
  function nuit(n) { MAT_BEACON.emissiveIntensity = MAT_BEACON.userData.e0 * (1 + n * 2.5); MAT_LAVA.emissiveIntensity = MAT_LAVA.userData.e0 * (1 + n * 0.5); }
  /** La saison du moteur (0 hiver … 3 automne). */
  function saison(s) { setSeasonPreset(['froid', 'printemps', 'doree', 'automne'][s] ?? 'doree'); }

  /** Applique une teinte saisonnière douce (ete, automne, printemps, hiver). */
  function setSeasonPreset(preset) {
    const tints = {
      doree: { foliage: 0xffffff, frond: 0xffffff, grass: 0xffffff },
      printemps: { foliage: 0xcff5be, frond: 0xdff7bf, grass: 0xd4f2a7 },
      automne: { foliage: 0xffc68f, frond: 0xeed49a, grass: 0xf4ce8e },
      froid: { foliage: 0xc8d9ea, frond: 0xbfd4d0, grass: 0xd2dce6 },
    };
    const t = tints[preset] || tints.doree;
    MAT_FOLIAGE.color.setHex(t.foliage);
    MAT_FROND.color.setHex(t.frond);
    MAT_GRASS.color.setHex(t.grass);
  }

  return {
    CATALOG,
    PALETTE,
    materials: {
      foliage: MAT_FOLIAGE,
      frond: MAT_FROND,
      trunk: MAT_TRUNK,
      flat: MAT_FLAT,
      grass: MAT_GRASS,
      rock: MAT_ROCK,
      lava: MAT_LAVA,
      beacon: MAT_BEACON,
      glass: MAT_GLASS,
      smoke: MAT_SMOKE,
      prop: MAT_PROP,
      soil: MAT_HEX_SOIL,
      cliff: MAT_HEX_CLIFF,
    },
    windUniforms,
    enableWindShader,
    setSeasonPreset,
    nuit,
    saison,
    createPalm,
    createBroadleaf,
    createTieredBroadleaf,
    createPine,
    createCypress,
    createBush,
    createGrassTuft,
    createRock,
    createThickGrass,
    createPampa,
    createFern,
    createWaterLily,
    createPitcherPlant,
    createCattail,
    createTulips,
    createWheat,
    createFruitTree,
    createVolcanicRock,
    createWindTurbine,
    createLighthouse,
    createHotAirBalloon,
    createSailboat,
    createBiodome,
    createHexBase,
    createForestHex,
    createById,
    measure,
  };
}

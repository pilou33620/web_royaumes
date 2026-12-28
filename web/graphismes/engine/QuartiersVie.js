// ─────────────────────────────────────────────────────────────
//  La vie des quartiers (Quartiers.js) au-delà de leurs animations propres :
//   - événements : match au stade (la foule arrive, feu d'artifice), jour de marché au centre-ville (étals et chalands),
//     cortège à travers la place du gouvernement, lancement au spatioport ; les fêtes de l'année au centre-ville (feu d'artifice, marché de
//     Noël, carnaval, concert) ; l'hôpital de campagne d'une épidémie ;
//   - niveaux, chantier, ruine et friche : les états d'un quartier (ETATS), changés à la volée ;
//   - vue « carte » : de loin, chaque quartier devient un hexagone de sa couleur avec son icône.
//  e.quartiersVie = e.add(new QuartiersVie(e)) ; les heures de pointe et le décollage sont joués par Buildings.update.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CATALOG } from './Buildings.js';
import { geoDe, passant } from './models.js';
import { QUARTIERS, ETATS, MOB } from './Quartiers.js';
import { smoothstep } from './noise.js';
import { BONUS } from './Liaisons.js';
import { expo, jeux } from './GrandsEvenements.js'; // idees

/** Les événements, et le quartier où chacun se joue. */
export const EVENEMENTS = { match: 'divertissement', marche: 'centre', cortege: 'gouvernement', lancement: 'spatioport', fete: 'centre', noel: 'centre', carnaval: 'centre', musique: 'centre', epidemie: 'hopital' };
const DUREES = { marche: 60, match: 16, cortege: 14, fete: 16, noel: 60, carnaval: 32, musique: 24, epidemie: 60 }; // secondes
const RAYONS = { marche: 0.34, fete: 0.23, noel: 0.24, carnaval: 0.3, musique: 0.18 }; // la place que prend chaque fête (rayon)
const TRICOLORE = [0x3a6fd8, 0xffffff, 0xff4a4a], VIFS = [0xff5a5a, 0xffd54a, 0x5ab4ff, 0x7aff8a, 0xff7ae0];
Object.assign(EVENEMENTS, { jeux: 'divertissement', expo: 'centre' }); Object.assign(DUREES, { jeux: 60, expo: 60 }); RAYONS.expo = 0.28; // idees (les grands événements)
/** Le jour du marché (jour % 7). */
export const SAMEDI = 5;
/** L'icône de chaque quartier dans la vue « carte ». */
export const ICONES = { centre: '🏛️', campus: '🎓', culte: '⛪', theatre: '🎭', commerce: '💰', industrie: '🏭', divertissement: '🏉', port: '⚓', camp: '⛺', aerodrome: '✈️',
  spatioport: '🚀', aqueduc: '💧', residentiel: '🏠', gouvernement: '👑', diplomatique: '🤝', canal: '🚤', barrage: '🌊', reserve: '🌲', parc: '🏊',
  energie: '⚡', dechets: '♻️', dessalement: '🚰', epuration: '🫧', hopital: '🏥', securite: '🚒', tourisme: '🏖️', transports: '🚌', gare: '🚉', agricole: '🌾' };
const M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), SOL = 0.025;
// ── Le décor des fêtes, au carrefour du centre-ville (repère du modèle de quartier)
/** Le marché de Noël : le grand sapin et ses boules, huit chalets aux toits enneigés, les vitrines et les guirlandes allumées. */
function noel(decor, lueur, gens) {
  const place = (k) => { const a = (k + 0.5) * Math.PI / 4; return { x: Math.sin(a) * 0.2, z: Math.cos(a) * 0.2, ry: a }; };
  decor(p => {
    p.cyl(0.012, 0.014, 0.04, 6, 0x6a4a32, { y: SOL }); for (let k = 0; k < 4; k++) p.cone(0.075 - k * 0.016, 0.085, 10, [0x2f6b3a, 0x357a42][k % 2], { y: SOL + 0.03 + k * 0.05 });
    for (let k = 0; k < 8; k++) { const o = place(k); p.box(0.075, 0.034, 0.045, 0x8a5a34, { ...o, y: SOL }); p.roof(0.09, 0.062, 0.028, 0xf4f8fc, { ...o, y: SOL + 0.034 }); }
  });
  decor(p => {
    p.ball(0.012, 0xffe27a, { y: SOL + 0.27 }); for (let k = 0; k < 26; k++) { const h = k / 26, a = k * 2.4, r = 0.07 * (1 - h) + 0.006; p.ball(0.0055, VIFS[k % 5], { x: Math.sin(a) * r, y: SOL + 0.05 + h * 0.19, z: Math.cos(a) * r }, 0); }
    for (let k = 0; k < 8; k++) { const o = place(k), d = 0.176; p.box(0.055, 0.014, 0.004, 0xffc76a, { x: Math.sin(o.ry) * d, z: Math.cos(o.ry) * d, ry: o.ry, y: SOL + 0.012 });
      for (let i = 0; i < 5; i++) { const b = o.ry + (i + 0.5) / 5 * Math.PI / 4; p.ball(0.004, i % 2 ? 0xffe27a : 0xff7a5a, { x: Math.sin(b) * 0.19, y: SOL + 0.075 - Math.sin((i + 0.5) / 5 * Math.PI) * 0.012, z: Math.cos(b) * 0.19 }, 0); } }
  }, lueur);
  gens(26, [0xd8433a, 0x2f5fa8, 0xe8d8b8, 0x357a42], k => (s) => { const a = k * 0.5 + s * (0.05 + (k % 3) * 0.02) * (k % 2 ? 1 : -1), d = 0.115 + (k % 4) * 0.013; return [Math.sin(a) * d, Math.cos(a) * d]; });
}
/** Un char de carnaval : le plateau fleuri et sa grosse tête (roi, clown, dragon, soleil). */
function char(p, k) {
  const c = VIFS[k]; p.box(0.075, 0.022, 0.13, c, { y: 0.006 }); p.box(0.082, 0.006, 0.137, 0xffffff, { y: 0.02 });
  for (const [x, z] of [[-0.036, -0.045], [0.036, -0.045], [-0.036, 0.045], [0.036, 0.045]]) p.ball(0.01, 0x2f3446, { x, y: 0.008, z }, 0);
  if (k === 2) { for (let i = 0; i < 5; i++) p.ball(0.026 - i * 0.003, 0x3fae5a, { y: 0.045 + Math.sin(i * 1.4) * 0.012, z: 0.035 - i * 0.024 }); p.ball(0.032, 0x57c86f, { y: 0.075, z: 0.05 }); p.box(0.034, 0.01, 0.03, 0xff7a3a, { y: 0.058, z: 0.08 }); for (const s of [-1, 1]) p.ball(0.008, 0xffffff, { x: s * 0.016, y: 0.098, z: 0.066 }, 0); return; }
  p.cone(0.04, 0.05, 10, [0x7a3ab0, 0xffffff, 0, 0xff9a3a][k], { y: 0.026 }); p.ball(0.042, k === 3 ? 0xffd54a : 0xf0c8a0, { y: 0.1 });
  for (const s of [-1, 1]) p.ball(0.008, 0x2f3446, { x: s * 0.015, y: 0.108, z: 0.038 }, 0); p.ball(0.011, 0xd8433a, { y: 0.096, z: 0.043 }, 0);
  if (k === 0) { p.cyl(0.03, 0.026, 0.018, 8, 0xe2b84a, { y: 0.134 }); for (let i = 0; i < 6; i++) p.cone(0.008, 0.018, 4, 0xe2b84a, { x: Math.sin(i * 1.047) * 0.025, y: 0.15, z: Math.cos(i * 1.047) * 0.025 }); }
  else if (k === 1) for (const s of [-1, 1]) p.ball(0.022, 0xff5a3a, { x: s * 0.042, y: 0.118 }); else for (let i = 0; i < 9; i++) p.cone(0.01, 0.026, 4, 0xff9a3a, { x: Math.sin(i * 0.698) * 0.05, y: 0.1 + Math.cos(i * 0.698) * 0.05, rz: -i * 0.698 });
}
/** La scène du concert : plateau, portique, enceintes, écran allumé, trois musiciens. */
function scene(decor, lueur) {
  decor(p => { p.box(0.26, 0.022, 0.1, 0x2f3446, { y: SOL, z: -0.09 }); for (const s of [-1, 1]) { p.box(0.01, 0.16, 0.01, 0x9aa2ae, { x: s * 0.125, y: SOL, z: -0.05 }); p.box(0.01, 0.16, 0.01, 0x9aa2ae, { x: s * 0.125, y: SOL, z: -0.135 }); p.box(0.03, 0.07, 0.024, 0x1c1f28, { x: s * 0.105, y: SOL + 0.022, z: -0.06 }); }
    p.box(0.27, 0.012, 0.11, 0x3a4052, { y: SOL + 0.16, z: -0.09 }); for (const x of [-0.045, 0, 0.045]) { p.box(0.011, 0.026, 0.009, VIFS[(x * 100 + 5) % 5 | 0], { x, y: SOL + 0.022, z: -0.085 }); p.ball(0.007, 0xf0c8a0, { x, y: SOL + 0.056, z: -0.085 }, 0); } });
  decor(p => { p.box(0.2, 0.085, 0.004, 0xff7ae0, { y: SOL + 0.05, z: -0.134 }); p.box(0.1, 0.085, 0.005, 0x5ab4ff, { y: SOL + 0.05, z: -0.1335 }); for (let k = 0; k < 6; k++) p.ball(0.006, VIFS[k % 5], { x: (k - 2.5) * 0.045, y: SOL + 0.157, z: -0.036 }, 0); }, lueur);
}
/** L'hôpital de campagne : trois tentes blanches à croix verte, devant l'hôpital. */
const tentes = (p) => { for (const x of [-0.22, -0.08, 0.06]) { p.box(0.12, 0.034, 0.07, 0xb9c4cc, { x, y: SOL, z: 0.56 }); p.roof(0.13, 0.08, 0.03, 0xa9b7c1, { x, y: SOL + 0.034, z: 0.56 }); p.box(0.024, 0.008, 0.003, 0x1f9a58, { x, y: SOL + 0.015, z: 0.5955 }); p.box(0.008, 0.024, 0.003, 0x1f9a58, { x, y: SOL + 0.007, z: 0.596 }); p.box(0.02, 0.022, 0.002, 0x5c6a78, { x: x + 0.042, y: SOL, z: 0.5955 }); } };
const COULEUR = Object.fromEntries(QUARTIERS.map(q => [q.id, q.couleur]));

export class QuartiersVie {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'quartiersVie'; engine.scene.add(this.group);
    this.carte = new THREE.Group(); this.carte.name = 'carteQuartiers'; engine.scene.add(this.carte);
    this.actifs = [];
    this.croissance = 0; // 0 : pas de croissance ; n : un niveau toutes les n secondes ; ou (it) => niveau voulu (1 à 3), donné par le jeu
    this.jour = 0; this.marcheAuto = true; // le jour de la semaine (jour % 7 : 0 lundi … 5 samedi) ; le marché revient chaque samedi
    this.vueCarte = true; // la vue « carte » au dézoom (de 45 à 75 de distance)
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.lueur = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); // (guirlandes, projecteurs : allumés jour et nuit)
    this.feu = new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.icones = {};
    this.sale = true;
    engine.on('buildings', () => { this.sale = true; });
  }

  /** Les quartiers posés, éventuellement d'un type (id de QUARTIERS). */
  quartiers(id) { return [...(this.e.buildings?.items.values() || [])].filter(it => CATALOG[it.type]?.cat === 'quartiers' && (!id || CATALOG[it.type].quartier === id)); }

  // ── États : niveau 1 à 3, chantier, ruine, friche
  /** Met le quartier de la case dans l'état voulu ('niveau1', 'niveau2', 'niveau3', 'chantier', 'ruine' ou 'friche'). */
  etat(cell, etat) {
    const it = cell?.building, v = ETATS.indexOf(etat);
    if (!it || CATALOG[it.type]?.cat !== 'quartiers' || v < 0) return false;
    it.variant = v; it.fin = 0; it.born = this.e.time; // (il « pousse » de nouveau, comme à sa pose)
    this.e.buildings.dirty.add(it.type);
    this.e.emit('buildings', { changed: it });
    return true;
  }
  /** Fait monter (+1) ou descendre (−1) le quartier d'un niveau. */
  niveau(cell, sens = 1) { const it = cell?.building; if (!it || it.variant > 2) return false; return this.etat(cell, ETATS[Math.max(0, Math.min(2, it.variant + sens))]); }
  /** Bâtit un quartier : un chantier de `duree` secondes, puis le quartier au niveau voulu (1 à 3). */
  batir(cell, type, { duree = 8, niveau = 1, rot } = {}) {
    const it = this.e.buildings.add(cell, type, { variant: ETATS.indexOf('chantier'), rot });
    if (it) { it.fin = this.e.time + duree; it.apres = niveau - 1; }
    return it;
  }

  /** Ce qu'il faut savoir d'un quartier (pour une bulle d'information) : nom, époque, niveau ou état, bonus d'adjacence reçus. */
  infos(cell) {
    const it = cell?.building, d = it && CATALOG[it.type];
    if (d?.cat !== 'quartiers') return null;
    const id = (c) => { const x = c?.building && CATALOG[c.building.type]; return x?.cat === 'quartiers' ? x.quartier : null; }, bonus = [];
    for (const r of BONUS) if (r.q === d.quartier) for (const b of cell.n) if (b && r.si(b, id(b))) bonus.push({ genre: r.genre, de: b.building ? CATALOG[b.building.type].name : b.river ? 'fleuve' : b.h >= 1 ? 'montagne' : b.biome });
    const etat = ETATS[it.variant];
    return { nom: d.name, quartier: d.quartier, epoque: d.epoque, niveau: it.variant <= 2 ? it.variant + 1 : null, etat, chantier: etat === 'chantier' ? Math.max(0, Math.ceil(it.fin - this.e.time)) : null, bonus };
  }

  // ── Événements
  /** Où se joue un événement : le repère du quartier ; dans un centre-ville des modèles (src/modeles), sa place des fêtes, à sa taille. */
  repere(it, type, out) {
    const q = this.e.modeles?.repere?.(it); if (!q) return this.e.buildings.baseMatrix(it, out);
    out.copy(q.m); if (EVENEMENTS[type] !== 'centre' || !q.fete) return out;
    const k = q.fete.r / RAYONS[type]; return out.multiply(M4.makeScale(k, k, k).setPosition(q.fete.x, 0.031 - SOL * k, q.fete.z));
  }
  /** Joue un événement (EVENEMENTS) sur la case donnée, ou sur le premier quartier qui convient, dans `delai` secondes, pendant `duree`. Rend vrai s'il a lieu.
   *  Une seule chose à la fois dans un quartier : une fête remplace la précédente, le marché du samedi attend, le même événement se prolonge. */
  evenement(type, cell, { delai = 0, duree = DUREES[type], rate = false } = {}) { // (rate : la fusée explose peu après le décollage)
    const id = EVENEMENTS[type]; if (!id) return false;
    const it = cell?.building && CATALOG[cell.building.type]?.quartier === id ? cell.building : this.quartiers(id).find(x => x.variant <= 2);
    if (!it) return false;
    if (type === 'lancement') { it.envol = this.e.time; it.rate = rate; return true; }
    const deja = this.actifs.find(a => a.it === it && a.duree);
    if (deja && deja.type === type) { deja.duree = this.e.time - deja.t0 + delai + duree; return true; }
    if (deja && type === 'marche') return false;
    if (deja && !delai) deja.duree = 0;
    const g = new THREE.Group(); g.matrixAutoUpdate = false; this.repere(it, type, g.matrix); this.group.add(g);
    const ev = { type, it, g, t0: this.e.time + delai, gens: [], duree };
    const geo = (c) => passant(c).scale(MOB, MOB, MOB), Y = 0.025;
    const gens = (n, cols, trajet) => cols.forEach((c, j) => { // (une foule par couleur : un seul appel de dessin chacune)
      const ks = []; for (let k = j; k < n; k += cols.length) ks.push(k);
      const foule = new THREE.InstancedMesh(geo(c), this.mat, ks.length); foule.frustumCulled = false; g.add(foule);
      ks.forEach((k, i) => ev.gens.push({ foule, i, k, f: trajet(k) }));
    });
    const decor = (f, mat = this.mat) => { const m = new THREE.Mesh(geoDe(f), mat); g.add(m); return m; };
    const danse = (r0, dr) => (k) => { const a = k * 2.4, d = r0 + (k % 5) * dr; return (s) => [Math.sin(a + Math.sin(s * 2 + k) * 0.05) * d, Math.cos(a + Math.sin(s * 2 + k) * 0.05) * d]; }; // (sur place, en rond)
    const rues = (k) => (k + 0.5) * Math.PI / 3; // les six rues d'un quartier sortent au milieu des bords (repère du modèle : x = sin, z = cos)
    if (type === 'match') { // la foule arrive par les six rues et entre dans le stade, puis le feu d'artifice
      gens(36, [0xd8433a, 0x3a6fd8, 0xf2c94c, 0xffffff], k => { const a = rues(k % 6) + (k % 3 - 1) * 0.08, d0 = 0.95 + (k % 4) * 0.1; return (s) => { const d = Math.max(0.5, d0 - s * 0.09); return [Math.sin(a) * d, Math.cos(a) * d, d <= 0.5]; }; });
      ev.feux = [];
    } else if (type === 'marche') { // des étals sur la place, des chalands qui vont de l'un à l'autre
      const etals = geoDe(p => { for (let k = 0; k < 6; k++) { const a = rues(k) + Math.PI / 6, x = Math.sin(a) * 0.3, z = Math.cos(a) * 0.3, c = [0xd8433a, 0xf2c94c, 0x3a6fd8, 0x6bbf59][k % 4];
        p.box(0.07, 0.022, 0.035, 0x8a6a48, { x, y: Y, z, ry: a }); p.box(0.085, 0.004, 0.05, c, { x, y: Y + 0.045, z, ry: a }); for (const s of [-1, 1]) p.box(0.004, 0.045, 0.004, 0x5a4a3a, { x: x + Math.cos(a) * 0.04 * s, y: Y, z: z - Math.sin(a) * 0.04 * s }); } });
      g.add(new THREE.Mesh(etals, this.mat));
      gens(18, [0x8a5a3a, 0x3a6fd8, 0xd8433a, 0x6a6a72, 0xe8d8b8], k => (s) => { const a = k * 0.35 + s * (0.12 + (k % 3) * 0.04) * (k % 2 ? 1 : -1), d = 0.22 + (k % 4) * 0.04; return [Math.sin(a) * d, Math.cos(a) * d]; });
    } else if (type === 'cortege') { // un cortège traverse la place d'un bord à l'autre, drapeaux en tête
      const a = rues(0), b = rues(3);
      gens(16, [0x2f3446, 0x2f3446, 0xd8433a, 0x3a6fd8], k => (s) => { const u = s * 0.12 - (k >> 1) * 0.06, r = 0.85 - u, o = (k % 2 ? 0.02 : -0.02); const [x0, z0] = r >= 0 ? [Math.sin(a) * r, Math.cos(a) * r] : [Math.sin(b) * -r, Math.cos(b) * -r]; return [x0 + Math.cos(a) * o, z0 - Math.sin(a) * o, u < 0 || u > 1.7]; });
      const drapeau = geoDe(p => { p.box(0.003, 0.08, 0.003, 0x5a4a3a); for (const [c, x] of [[0x2f5fa8, 0.008], [0xf4f1ea, 0.024], [0xd8433a, 0.04]]) p.box(0.016, 0.03, 0.002, c, { x, y: 0.05 }); });
      for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(drapeau, this.mat); g.add(m); ev.gens.push({ m, k, f: (s) => { const u = s * 0.12 + 0.06, r = 0.85 - u; return r >= 0 ? [Math.sin(a) * r + (k ? 0.03 : -0.03), Math.cos(a) * r, u > 1.7] : [Math.sin(b) * -r + (k ? 0.03 : -0.03), Math.cos(b) * -r, u > 1.7]; } }); }
    }
    else if (type === 'fete') { gens(30, TRICOLORE, danse(0.1, 0.03)); ev.feux = []; ev.couleurs = TRICOLORE; }
    else if (type === 'noel') noel(decor, this.lueur, gens);
    else if (type === 'carnaval') { ev.chars = [0, 1, 2, 3].map(k => decor(p => char(p, k))); gens(30, VIFS, k => (s) => { const a = k * 0.42 + s * 0.12, d = k % 2 ? 0.3 : 0.17; return [Math.sin(a) * d, Math.cos(a) * d]; }); ev.confettis = this.confettis(g); }
    else if (type === 'musique') { scene(decor, this.lueur); ev.spots = [0, 1, 2].map(k => decor(p => p.cone(0.035, 0.3, 10, VIFS[k * 2], { y: -0.3 }), this.rayon ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }))); gens(40, VIFS, k => { const x = (k % 8 - 3.5) * 0.032, z = 0.03 + (k >> 3) * 0.032; return () => [x, z]; }); }
    else if (type === 'epidemie') { decor(tentes); gens(16, [0xffffff, 0x3a6fd8, 0x8a5a3a, 0x6bbf59], k => (s) => { const u = (k * 0.045 + s * 0.012) % 0.7; return [-0.33 + u, 0.625]; }); }
    else if (type === 'jeux') { jeux(decor, this.lueur, gens); ev.feux = []; ev.nuit = true; } // idees
    else if (type === 'expo') { expo(decor, this.lueur, gens); ev.feux = []; ev.nuit = true; } // idees
    this.actifs.push(ev);
    return true;
  }

  // ── Vue « carte »
  icone(id) {
    if (this.icones[id]) return this.icones[id];
    const cv = document.createElement('canvas'); cv.width = cv.height = 96; const x = cv.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,0.92)'; x.beginPath(); x.arc(48, 48, 44, 0, 6.283); x.fill();
    x.font = '56px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ICONES[id] || '◆', 48, 52);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = this.icones[id] = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false });
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); mvPosition.xy += position.xy;\n  gl_Position = projectionMatrix * mvPosition;'); }; // (face à la caméra, comme un Sprite)
    m.customProgramCacheKey = () => 'icone'; return m;
  }
  /** Un hexagone coloré et une icône par quartier : tous les hexagones en un dessin, et un par sorte d'icône (deux par quartier : des milliers d'appels sur l'archipel). */
  refaireCarte() {
    this.sale = false;
    for (const o of [...this.carte.children]) { this.carte.remove(o); o.dispose(); }
    const par = new Map(), Q = this.quartiers(); if (!Q.length) return;
    for (const it of Q) { const id = CATALOG[it.type].quartier; (par.get(id) || par.set(id, []).get(id)).push(it.cell); }
    this.hex ||= new THREE.CircleGeometry(0.93, 6, Math.PI / 6).rotateX(-Math.PI / 2); this.carre ||= new THREE.PlaneGeometry(0.85, 0.85);
    this.hexMat ||= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); const M = new THREE.Matrix4(), C = new THREE.Color();
    const lot = (geo, mat, n, ordre) => { const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; o.renderOrder = ordre; this.carte.add(o); return o; };
    const H = lot(this.hex, this.hexMat, Q.length, 5); let k = 0;
    for (const [id, cases] of par) {
      const I = lot(this.carre, this.icone(id), cases.length, 6);
      cases.forEach((c, i) => { const y = c.h + 0.75; H.setMatrixAt(k, M.makeTranslation(c.x, y, c.z)); H.setColorAt(k++, C.set(COULEUR[id] ?? 0xffffff)); I.setMatrixAt(i, M.makeTranslation(c.x, y + 0.05, c.z)); });
    }
  }

  update(dt, t) {
    // les jours passent avec l'heure de l'ambiance (minuit franchi : un jour de plus) ; le samedi à 8 h, jour de marché dans chaque centre-ville
    const h = this.e.ambiance?.hour;
    if (h != null && this.h0 != null) {
      if (h < this.h0 - 12) this.jour++;
      if (this.marcheAuto && this.jour % 7 === SAMEDI && this.h0 < 8 && h >= 8) for (const it of this.quartiers('centre')) if (it.variant <= 2) this.evenement('marche', it.cell);
    }
    this.h0 = h;
    // croissance : un quartier qui doit grandir passe par un court chantier, puis gagne un niveau
    if (this.croissance) for (const it of this.quartiers()) {
      if (it.variant >= 2 || it.fin) continue; // (niveau 3, chantier en cours, ruine ou friche)
      const voulu = typeof this.croissance === 'function' ? this.croissance(it) : t - it.born >= this.croissance ? 3 : 0;
      if (voulu > it.variant + 1) { it.apres = it.variant + 1; it.variant = ETATS.indexOf('chantier'); it.fin = t + 4; it.born = t; this.e.buildings.dirty.add(it.type); this.e.emit('buildings', { changed: it }); }
    }
    // vue « carte » : apparaît en fondu quand on s'éloigne
    const f = this.vueCarte ? smoothstep(45, 75, this.e.rig?.dist ?? 0) : 0;
    this.carte.visible = f > 0.01;
    if (this.carte.visible) { if (this.sale) this.refaireCarte(); for (const o of this.carte.children) o.material.opacity = o.material === this.hexMat ? f * 0.85 : f; }
    // événements en cours
    for (const ev of [...this.actifs]) {
      const s = t - ev.t0;
      ev.g.visible = s >= 0; if (s < 0) continue;
      if (s > ev.duree || !this.e.buildings.items.has(ev.it.cell.i)) { this.group.remove(ev.g); ev.g.traverse(o => { o.geometry?.dispose(); o.dispose?.(); }); this.actifs.splice(this.actifs.indexOf(ev), 1); continue; }
      this.repere(ev.it, ev.type, ev.g.matrix);
      for (const p of ev.gens) if (p.foule) { const [x, z, cache] = p.f(s), y = 0.025 + Math.abs(Math.sin(s * 9 + p.k)) * 0.004, k = cache ? 0 : 1; p.foule.setMatrixAt(p.i, M4.makeRotationY(s * 0.5 + p.k).scale(V3.set(k, k, k)).setPosition(x, y, z)); p.foule.instanceMatrix.needsUpdate = true; }
        else { const [x, z, cache] = p.f(s); p.m.visible = !cache; p.m.position.set(x, 0.025 + Math.abs(Math.sin(s * 9 + p.k)) * 0.004, z); p.m.rotation.y = s * 0.5 + p.k; }
      while (ev.feux?.[0] && s - ev.feux[0].t0 > 1.7) { const { p } = ev.feux.shift(); ev.g.remove(p); p.geometry.dispose(); p.material.dispose(); } // idees (un bouquet éteint s'en va : la fête dure un mois)
      if (ev.feux && !(ev.nuit && h > 5 && h < 21) && s > (ev.type === 'match' ? 6 : 1) && s < ev.duree - 1 && Math.floor(s * 1.6) !== ev.dernier) { ev.dernier = Math.floor(s * 1.6); ev.feux.push(this.bouquet(ev.g, s, ev.couleurs)); } // un bouquet toutes les 0,6 s
      if (ev.chars) ev.chars.forEach((m, k) => { const a = k * Math.PI / 2 + s * 0.12; m.position.set(Math.sin(a) * 0.235, 0.025, Math.cos(a) * 0.235); m.rotation.y = a + Math.PI / 2; });
      if (ev.confettis) { const pos = ev.confettis.p.geometry.attributes.position; ev.confettis.v.forEach(([x, y, z, u], i) => pos.setXYZ(i, x + Math.sin(s * 2 + i) * 0.02, 0.03 + (y + 4 - s * u) % 0.4, z)); pos.needsUpdate = true; }
      if (ev.spots) ev.spots.forEach((m, k) => { m.position.set((k - 1) * 0.07, 0.33, -0.09); m.rotation.set(-0.5 + Math.sin(s * 1.7 + k * 2) * 0.2, 0, Math.sin(s * 1.3 + k) * 0.35); });
      for (const b of ev.feux || []) { const k = s - b.t0, pos = b.p.geometry.attributes.position; for (let i = 0; i < b.v.length; i++) pos.setXYZ(i, b.v[i][0] * k, 0.9 + b.v[i][1] * k - k * k * 0.25, b.v[i][2] * k); pos.needsUpdate = true; b.p.material.opacity = Math.max(0, Math.min(1, k * 3) * (1 - k / 1.6)); b.p.material.size = Math.max(0.024, Math.min(0.09, (this.e.rig?.dist ?? 20) * 0.006)); } // (de près, de fines étincelles : jamais un éblouissement)
    }
  }
  /** Une pluie de confettis au-dessus de la place : [x, y, z, vitesse] de chacun. */
  confettis(g) {
    const n = 160, v = Array.from({ length: n }, () => [(Math.random() - 0.5) * 0.8, Math.random() * 0.4, (Math.random() - 0.5) * 0.8, 0.05 + Math.random() * 0.05]), col = new Float32Array(n * 3), c = new THREE.Color();
    v.forEach((_, i) => c.set(VIFS[i % 5]).toArray(col, i * 3));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(geo, this.papier ??= new THREE.PointsMaterial({ size: 0.022, vertexColors: true })); p.frustumCulled = false; g.add(p); return { p, v };
  }
  bouquet(g, t0, couleurs = VIFS) {
    const n = 90, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = [], c = new THREE.Color(couleurs[Math.floor(Math.random() * couleurs.length)]);
    const ox = (Math.random() - 0.5) * 0.6, oz = (Math.random() - 0.5) * 0.6;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), r = 0.35; v.push([ox / 1.6 + Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, oz / 1.6 + Math.sin(b) * Math.sin(a) * r]); col.set([c.r, c.g, c.b], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(geo, this.feu.clone()); g.add(p);
    return { p, v, t0 };
  }
}

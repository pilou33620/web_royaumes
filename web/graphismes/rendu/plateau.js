// Le plateau des jeux, sur le moteur de web_engine_3D : même interface que plateau.js de web_engine, mais les cases sont les piliers
// du moteur (Terrain : dessus biseauté, flancs blancs, eau animée), les arbres, buissons, rochers et fleurs sa végétation
// (Vegetation : au vent, sous la neige), la neige, le gel et la sécheresse ses effets de sol. Restent dessinés ici, à la façon de
// web_engine : les rivières et les bras de mer (rubans courbes, cascades), le parcellaire des champs, les gisements, les liserés
// des territoires et les surbrillances.
// Carte (C) : celle de web_engine (l, h, terrain, riviere, fertile, arbres, foret, gisement, rivieres, et facultatifs bras, biome).
// Terrain : 0 mer, 1 haut-fond, 2 lac, 3 sable, 4 plaine, 5 colline, 6 montagne.
import { THREE, scene, geo, posCase, voisin, hache, caseA, chaqueImage, moteur, MER, SQ3 } from './scene.js';
import { toon, put, fige, lot, cyl, cone, sphere, boite, jeter, MAT } from './toon.js';
import { HexGrid, DIRS, key } from '../engine/hex.js';
import { U as U3 } from '../engine/shared.js';

/** Gardé pour compatibilité (anciens shaders) : t et vent servent à l'animation, gel suit geler(). */
export const U = { t: { value: 0 }, vent: { value: 0.3 }, gel: { value: 0 }, vague: { value: 1 }, dir: { value: 0 } };
export const TERRE = t => t >= 3;

const groupe = new THREE.Group(); groupe.name = 'plateau';
scene.add(groupe);
const e = moteur;

let C = null, H = [], BIO = [], grille = null, familles = [], liseres = null, surb = null, anneau = null, points = null;
let saison = 2, neige = 0, gel = 0, sec = 0, crue = 0, sale = 0;
let E = { arbres: [], foret: [], bati: new Set(), routes: new Set(), traces: new Map(), sigRoutes: '', forts: new Set() };
let rivPts = new Map(), cascades = [], degages = new Set(), BIO_JEU = new Map(), simple = false, simpleVoulu = false;
const degage = i => E.forts.has(i) || degages.has(i);

export const hauteur = i => H[i] ?? 0;
export const carte = () => C;
/** Le dessus d'une case, là où l'on pose un bâtiment ou une armée (la surface de l'eau sur une case d'eau). */
export const dessus = i => Math.max(H[i] ?? 0, MER + 0.02);
/** Hauteur du sol au point (x, z) : celle de la case (les piliers sont plats ; −0,55 hors de la carte). */
export function hauteurEn(x, z) { if (!C) return 0; const i = caseA(x, z); return i < 0 ? -0.55 : H[i]; }
/** Hauteur du sol au bord commun de deux cases voisines (le haut de la marche) : où passe une route. */
export const bordEntre = (a, b) => Math.max(H[a] ?? 0, H[b] ?? 0);
/** Où poser quelque chose : le dessus de la case, ou la surface de l'eau. */
export const solEn = (x, z) => Math.max(hauteurEn(x, z), MER);

// ------------------------------------------------------------------ biomes : marais, désert, toundra (comme web_engine)
/** Biomes imposés par le jeu : { case: 'marais' | 'desert' | 'toundra' | null }. Refait le plateau. */
export function poserBiomes(cases) { BIO_JEU = new Map(Object.entries(cases || {}).map(([i, b]) => [+i, b])); if (C) rebatir(); }
/** Le biome d'une case ('marais', 'desert', 'toundra') ou null. */
export const biome = i => BIO[i] || null;
/** Les cases d'un biome (ambiance.js y fait bouger les dunes). */
export const casesBiome = nom => BIO.reduce((l, b, i) => (b === nom && l.push(i), l), []);
const boise = i => E.foret[i] || E.arbres[i] > 0;
const cultivee = i => C.terrain[i] === 4 && C.fertile[i] && !boise(i) && !C.riviere[i];
const champ = i => cultivee(i) && !E.bati.has(i) && !E.routes.has(i) && !degage(i);
function deduireBiome(i) {
  if (BIO_JEU.has(i)) return BIO_JEU.get(i);
  if (C.biome) return C.biome[i] || null;
  const t = C.terrain[i], vs = []; for (let d = 0; d < 6; d++) { const n = voisin(i, d); if (n >= 0) vs.push(C.terrain[n]); }
  if (t === 3 && !vs.some(v => v <= 1)) return 'desert';
  if (t === 4 && !E.bati.has(i) && !E.routes.has(i) && !degage(i) && !boise(i) && !cultivee(i) && (vs.includes(2) || (C.riviere[i] && vs.some(v => v <= 2))) && hache(i, 90) < 0.7) return 'marais';
  if ((t === 4 || t === 5) && !E.bati.has(i) && vs.filter(v => v === 6).length >= 2) return 'toundra';
  return null;
}

// ------------------------------------------------------------------ la carte du jeu en grille du moteur (hauteurs et biomes)
/** La grille du moteur (HexGrid) sur le rectangle des cases de web_engine : la cellule i est la case i. */
function grilleDe(C) {
  const g = Object.create(HexGrid.prototype), N = C.l * C.h;
  g.cells = []; g.map = new Map(); g.seed = 'jeu:' + C.l + 'x' + C.h; g.volcano = null;
  for (let i = 0; i < N; i++) {
    const { x, z, c, r } = posCase(i), q = c - ((r - (r & 1)) >> 1);
    const cell = { q, r, i, x, z, h: 0, biome: 'grass', temp: 0.5, moist: 0.5 };
    g.cells.push(cell); g.map.set(key(q, r), cell);
  }
  for (const c of g.cells) c.n = DIRS.map(([dq, dr]) => g.get(c.q + dq, c.r + dr) || null);
  g.cx = SQ3 * (C.l - 0.5) / 2; g.cz = 0.75 * (C.h - 1);
  g.extent = Math.max(SQ3 * C.l, 1.5 * C.h) / 2 + 1.5;
  return g;
}
/** Hauteur (repère du moteur) et biome du moteur de chaque case. La mer se creuse en s'éloignant des côtes. */
function relief() {
  const N = C.l * C.h, loin = new Array(N).fill(99), file = [];
  for (let i = 0; i < N; i++) if (TERRE(C.terrain[i])) { loin[i] = 0; file.push(i); }
  for (let k = 0; k < file.length; k++) { const i = file[k]; for (let d = 0; d < 6; d++) { const n = voisin(i, d); if (n >= 0 && loin[n] > loin[i] + 1) { loin[n] = loin[i] + 1; file.push(n); } } }
  for (let i = 0; i < N; i++) {
    const c = grille.cells[i], t = C.terrain[i], b = BIO[i], bati = E.bati.has(i);
    c.building = null; c.road = E.routes.has(i); c.reserve = bati || degage(i) || !!C.riviere[i] || champ(i); c.ice = false;
    if (t === 0) { c.h = -Math.min(1.6, 0.3 + 0.3 * loin[i]); c.biome = c.h > -0.5 ? 'shallow' : 'deep'; }
    else if (t === 1 || t === 2) { c.h = -0.29; c.biome = 'shallow'; }
    else if (t === 3) { c.h = 0.14; c.biome = b === 'desert' ? 'desert' : 'beach'; }
    else if (t === 6) { c.h = 0.61; c.biome = 'rock'; } // (0,46 dans le repère de web_engine, comme avant : les jeux y posent leurs ouvrages)
    else {
      c.h = t === 5 ? 0.42 : 0.14;
      c.biome = b === 'marais' ? 'meadow' : b === 'toundra' ? 'tundra' : b === 'desert' ? 'desert' : E.foret[i] ? 'forest' : E.arbres[i] > 0 ? 'meadow' : 'grass';
    }
    c.temp = c.biome === 'snow' || c.biome === 'tundra' ? 0.25 : 0.5;
    H[i] = c.h + MER;
  }
}

// ------------------------------------------------------------------ matériaux
/** Le matériau du sol (les piliers du moteur, couleurs par sommet) : un jeu le teinte (vues de web_power) ; la végétation suit.
 *  MAT_BERGE : les berges de sable des rivières (boue.js) ; MAT_RIV : l'eau des rivières. */
export const MAT_SOL = e.terrain.material;
export const MAT_BERGE = MAT.clone();
const RIV = new THREE.Color(0x46a9dd), RIV_HIVER = new THREE.Color(0xbfe4f5), RIV_GEL = new THREE.Color(0xeaf3f7), RIV_CRUE = new THREE.Color(0x8f8460), RIV_SALE = new THREE.Color(0x6f7f45);
const matRiv = toon(0x46a9dd, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const matBras = toon(0x3fa6dc, { transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
export { matRiv as MAT_RIV };
function teinterEaux() {
  matRiv.color.copy(RIV).lerp(RIV_HIVER, Math.max(gel, saison === 0 ? neige : 0)).lerp(RIV_GEL, gel * 0.6).lerp(RIV_CRUE, crue * 0.7).lerp(RIV_SALE, sale * 0.65);
}

// ------------------------------------------------------------------ construction
/** Construit le plateau d'une carte ; etat (facultatif, comme pour majEtat) : l'état de la partie, pris dès la construction. */
export function construire(carteServeur, etat) {
  C = carteServeur;
  geo.l = C.l; geo.h = C.h;
  const N = C.l * C.h;
  H = new Array(N).fill(0); BIO = new Array(N).fill(null);
  E = { arbres: C.arbres.slice(), foret: C.foret.slice(), bati: new Set(), routes: new Set(), traces: new Map(), sigRoutes: '', forts: new Set() };
  grille = grilleDe(C);
  e.grid = grille;
  for (let i = 0; i < N; i++) BIO[i] = deduireBiome(i);
  relief();
  e.terrain.build(grille);
  e.clouds.layout(grille, grille.seed);
  e.horizon.build(grille, grille.seed);
  e.fow.init(grille); e.fow.revealAll();
  e.rig.bounds = grille.extent * 0.95;
  if (!superposes) superpositions();
  surb.count = 0; anneau.visible = false; points.count = 0;
  if (etat) majEtat(etat, true); else rebatir();
  geler(gel);
}
/** Niveau de détail pour la vue de loin (gardé pour compatibilité : le décor perd ses plus petites pièces). */
export function hexagonesSimples(v = true) { simpleVoulu = !!v; }
export const casesSimples = () => simple;
/** Gardés pour compatibilité : le décor est posé d'un coup. */
export function decorProgressif() {}
export const decorEnCours = () => false;

function rebatir() {
  for (const f of familles) jeter(f);
  simple = simpleVoulu;
  const N = C.l * C.h;
  for (let i = 0; i < N; i++) BIO[i] = deduireBiome(i);
  relief();
  e.terrain.rebuildPillars();
  e.vegetation.populate(grille, grille.seed);
  const RS = lot(), RE = lot(), BF = lot(), BE = lot(), DE = lot();
  rivieres(RS, RE);
  bras(BF, BE);
  for (let i = 0; i < N; i++) decor(DE, i);
  const eauBras = fige(BE, groupe, matBras);
  for (const m of eauBras.children) { m.castShadow = false; m.renderOrder = -1; }
  familles = [fige(RS, groupe, MAT_BERGE), fige(RE, groupe, matRiv), fige(BF, groupe, MAT), eauBras, fige(DE, groupe, MAT)];
  teinterEaux();
}

// ------------------------------------------------------------------ décor propre aux jeux : parcellaire des champs, gisements
const GISEMENTS = { pierre: 0xd0cbbf, fer: 0xb0603a, charbon: 0x2e2e33, or: 0xf0c43a };
const W = 0.46, D = 0.24, JEU = 0.04;
const p = (L, g, col, x, y, z, ry = 0) => put(L, g, col, x, y, z, ry, 0);
const ROCHE = 0x8a8173, ROCHE2 = 0x7a7266, PICS = [[0, -0.05, 1.15], [-0.38, 0.12, 0.72], [0.36, 0.2, 0.62]], S0 = 0.11;
function decor(L, i) {
  const { x, z, c, r } = posCase(i), y = H[i];
  if (C.terrain[i] === 6 && !E.bati.has(i) && !degage(i)) {
    // un massif : trois pics de roche ; la neige descend plus bas l'hiver
    const bas = saison === 0 || neige > 0.3 ? 0.42 : 0.62;
    PICS.forEach(([dx, dz, k], j) => {
      const s = k * S0, ry = hache(i, j, 55) * 6, h = 9.5 * s, hn = h * (1 - bas), rn = 5.6 * s * (1 - bas) * 1.08;
      p(L, cone(5.6 * s, h, 6), j === 1 ? ROCHE2 : ROCHE, x + dx, y + h / 2, z + dz, ry);
      p(L, cone(rn, hn, 6), 0xf7f5ee, x + dx, y + h - hn / 2 + 0.002, z + dz, ry);
    });
  }
  if (C.gisement?.[i]) {
    // au pied du relief : deux rochers et des cailloux de la couleur du minerai
    let an = hache(i, 60) * Math.PI * 2; const l = 0.5;
    for (let k = 0; k < 5 && (presRiviere(i, x + Math.cos(an) * l, z + Math.sin(an) * l) || presRoute(i, x + Math.cos(an) * l, z + Math.sin(an) * l)); k++) an += Math.PI / 3;
    const gx = x + Math.cos(an) * l, gz = z + Math.sin(an) * l;
    for (let k = 0; k < 2; k++) p(L, sphere(0.07 + hache(i, k, 61) * 0.035, 0), 0x9b958a, gx + (k - 0.5) * 0.12, y + 0.05, gz + (hache(i, k, 62) - 0.5) * 0.08, hache(i, k, 63) * 3);
    const col = GISEMENTS[C.gisement[i]] ?? 0x9c9c94;
    for (let k = 0; k < 3; k++) p(L, sphere(0.045, 0), col, gx + (hache(i, k, 64) - 0.5) * 0.26, y + 0.025, gz + 0.07 + (hache(i, k, 65) - 0.5) * 0.14);
  }
  if (!champ(i)) return;
  // parcellaire : trois bandes de deux parcelles, alignées sur une direction de la case, avec leurs sillons
  const an = (hache(c, r, 7) * 3 | 0) * Math.PI / 3, ca = Math.cos(an), sa = Math.sin(an);
  const CC = sec === 3 ? [0x8a6e4a, 0x7a6040, 0x806848] : saison !== 0 && sec === 2 ? [0xa8824a, 0x94703e, 0x8a6a3c] : saison !== 0 && sec === 1 ? [0xd8c060, 0xc9ad4e, 0xbfa452]
    : saison === 0 ? (neige > 0.3 ? [0xeef2f6, 0xe4eaef] : [0xa08a5a, 0x8f7a4f]) : saison === 1 ? [0x9fd35a, 0x86c24a, 0xb5d86a] : saison === 3 ? [0xc9a35a, 0x6e4e32, 0xa8803f, 0x7a5a3a] : [0xe3c75b, 0xd6b24a, 0xa9c457, 0xc9b24a];
  const poser = (w, h, d, col, lx, lz) => p(L, boite(w, h, d), col, x + lx * ca + lz * sa, y + h / 2, z - lx * sa + lz * ca, an);
  if (hache(c, r, 12) < 0.35) { // épouvantail
    const ex = x + 0.05 * sa, ez = z + 0.05 * ca;
    p(L, boite(0.008, 0.11, 0.008), 0x5b3a1e, ex, y + 0.055, ez);
    p(L, boite(0.075, 0.008, 0.008), 0x5b3a1e, ex, y + 0.09, ez, an);
    p(L, boite(0.034, 0.034, 0.02), 0x8a5a34, ex, y + 0.083, ez, an);
    p(L, cyl(0.024, 0.024, 0.007, 8), 0xd9b45a, ex, y + 0.117, ez);
  }
  for (let b = -1; b <= 1; b++) for (const cote of [-1, 1]) {
    const col = new THREE.Color(CC[hache(c * 7 + b, r * 5 + cote, 9) * CC.length | 0]), lx = cote * (W + JEU) / 2, lz = b * (D + JEU);
    poser(W, 0.03, D, col.getHex(), lx, lz);
    if (saison === 2 && !sec && b === 1 && cote === -1 && hache(c, r, 14) < 0.7) for (const gg of [-0.12, 0.12]) {   // meules de foin, l'été
      const gx = lx + gg;
      p(L, cone(0.06, 0.11, 8), 0xd8b45a, x + gx * ca + lz * sa, y + 0.085, z - gx * sa + lz * ca);
      p(L, sphere(0.025, 0), 0xc9a24a, x + gx * ca + lz * sa, y + 0.14, z - gx * sa + lz * ca);
    }
    if (saison !== 0 && !simple) for (const sl of [-1, 0, 1]) poser(W * 0.9, 0.034, 0.018, col.clone().multiplyScalar(0.8).getHex(), lx, lz + sl * D / 3);   // sillons
  }
}
/** Centres monde des six parcelles d'une case cultivée (même tracé que le décor), ou null. */
export function parcelles(i) {
  if (!C || !champ(i)) return null;
  const { x, z, c, r } = posCase(i), an = (hache(c, r, 7) * 3 | 0) * Math.PI / 3, ca = Math.cos(an), sa = Math.sin(an), centres = [];
  for (let b = -1; b <= 1; b++) for (const cote of [-1, 1]) {
    const lx = cote * (W + JEU) / 2, lz = b * (D + JEU);
    centres.push({ x: x + lx * ca + lz * sa, z: z - lx * sa + lz * ca, b, cote });
  }
  return { an, W, D, centres };
}

// ------------------------------------------------------------------ routes (tracés : routes.js les dessine, le décor s'en écarte)
export const pointsRiviere = () => rivPts;
export const casesBaties = () => E.bati;
export const piedsCascades = () => cascades;
export const presRiviere = (i, x, z) => (rivPts.get(i) || []).some(v => (v[0] - x) ** 2 + (v[1] - z) ** 2 < 0.13);
/** Le point de passage des routes dans la case, un peu décalé du centre : le tracé ondule d'une case à l'autre. */
export const passage = i => { const q = posCase(i); return [q.x + (hache(q.c, q.r, 17) - 0.5) * 0.3, q.z + (hache(q.c, q.r, 19) - 0.5) * 0.3]; };
/** Le tracé des routes de la case i vers ses voisines vs : des lignes de points [x, z, b, u] (voir plateau.js de web_engine). */
export function traceRoute(i, vs) {
  const c = passage(i), M = vs.map(v => { const q = passage(v); return [(c[0] + q[0]) / 2, (c[1] + q[1]) / 2]; });
  if (vs.length === 2) {
    const [A, B] = M, pts = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10, u = 1 - t;
      pts.push([u * u * A[0] + 2 * u * t * c[0] + t * t * B[0], u * u * A[1] + 2 * u * t * c[1] + t * t * B[1], t < 0.5 ? 0 : 1, t < 0.5 ? t * 2 : (1 - t) * 2]);
    }
    return [pts];
  }
  return M.map((m, b) => Array.from({ length: 6 }, (_, k) => [m[0] + (c[0] - m[0]) * k / 5, m[1] + (c[1] - m[1]) * k / 5, b, k / 5]));
}
export const ECART_ROUTE = 0.2;
const d2Segment = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
};
/** Le point (x, z) de la case i tombe-t-il sur le ruban d'une de ses routes ? */
export const presRoute = (i, x, z) => (E.traces.get(i) || []).some(l => l.some((a, k) => k && d2Segment(x, z, l[k - 1], a) < ECART_ROUTE ** 2));

// ------------------------------------------------------------------ rivières : ruban de sable puis ruban d'eau, en courbes d'une case à l'autre
function perp(pts, i) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; }
/** Un ruban plat de demi-largeur larg (un nombre, ou une par point) le long de pts ([x, z] ou [x, z, y]). */
export function ruban(pts, larg, y = 0) {
  const n = Math.max(0, pts.length - 1), pos = new Float32Array(n * 18), nor = new Float32Array(n * 18);
  for (let i = 0, o = 0; i < n; i++, o += 18) {
    const [ax, az, ya = y] = pts[i], [bx, bz, yb = y] = pts[i + 1], pa = perp(pts, i), pb = perp(pts, i + 1);
    const la = larg[i] ?? larg, lb = larg[i + 1] ?? larg;
    pos.set([ax + pa[0] * la, ya, az + pa[1] * la, bx + pb[0] * lb, yb, bz + pb[1] * lb, ax - pa[0] * la, ya, az - pa[1] * la,
      ax - pa[0] * la, ya, az - pa[1] * la, bx + pb[0] * lb, yb, bz + pb[1] * lb, bx - pb[0] * lb, yb, bz - pb[1] * lb], o);
    for (let k = 1; k < 18; k += 3) nor[o + k] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}
function rivieres(RS, RE) {
  rivPts = new Map(); cascades = [];
  const sable = saison === 0 && neige > 0.3 ? 0xe8ecef : 0xdccf96;
  const niveau = i => Math.max(H[i], MER);
  for (const ch of C.rivieres || []) ch.forEach((i, n) => {
    if (!TERRE(C.terrain[i])) return;
    const k = posCase(i), av = ch[n - 1], ap = ch[n + 1];
    const milieu = j => { const q = posCase(j); return [(k.x + q.x) / 2, (k.z + q.z) / 2]; };
    const A = av != null ? milieu(av) : [k.x + 0.2, k.z - 0.2], B = ap != null ? milieu(ap) : [k.x - 0.15, k.z + 0.15];
    const M = [k.x + (hache(k.c, k.r, 5) - 0.5) * 0.4, k.z + (hache(k.c, k.r, 6) - 0.5) * 0.4], pts = [];
    for (let s = 0; s <= 12; s++) { const t = s / 12; pts.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * M[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * M[1] + t * t * B[1]]); }
    if (!rivPts.has(i)) rivPts.set(i, []);
    rivPts.get(i).push(...pts);
    const w = av != null ? 0.19 : 0.12;
    p(RS, ruban(pts, w + 0.11, H[i] + 0.006), sable, 0, 0, 0);
    p(RE, ruban(pts, w, H[i] + 0.012), 0xffffff, 0, 0, 0);
    // une cascade quand la case suivante est plus basse (ou la mer)
    if (ap != null && niveau(ap) < H[i] - 0.05) {
      const q = posCase(ap), dh = H[i] - niveau(ap);
      p(RE, boite(0.03, dh, 2 * w), 0xffffff, B[0], niveau(ap) + dh / 2 + 0.012, B[1], -Math.atan2(q.z - k.z, q.x - k.x));
      cascades.push({ x: B[0], y: niveau(ap) + 0.02, z: B[1] });
    }
  });
}
// bras de mer : un ruban d'eau de mer d'une case à l'autre, étroit au fond et large à l'embouchure, sur un fond de sable
const BRAS_FOND = 0.1, BRAS_BOUCHE = 0.44, BRAS_MER = 0.62;
function bras(BF, BE) {
  for (const b of C.bras || []) {
    const ch = Array.isArray(b) ? b : b.cases || [], kl = (Array.isArray(b) ? 1 : b.largeur) ?? 1;
    for (let d = 0; d < ch.length; d++) {
      if (!TERRE(C.terrain[ch[d]])) continue;
      let f = d; while (f + 1 < ch.length && TERRE(C.terrain[ch[f + 1]])) f++;
      troncon(BF, BE, ch, d, f, kl); d = f;
    }
  }
}
function troncon(BF, BE, ch, d, f, kl) {
  const pts = [], cas = [], lieu = j => { const q = posCase(j); return [q.x, q.z]; };
  const milieu = (i, j) => { const a = lieu(i), b = lieu(j); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  for (let n = d; n <= f; n++) {
    const i = ch[n], k = posCase(i), av = ch[n - 1], ap = ch[n + 1], y = H[i] + 0.02;
    const A = av != null ? milieu(i, av) : [k.x + 0.2, k.z - 0.2], B = ap != null ? milieu(i, ap) : [k.x - 0.15, k.z + 0.15];
    const M = [k.x + (hache(k.c, k.r, 5) - 0.5) * 0.4, k.z + (hache(k.c, k.r, 6) - 0.5) * 0.4];
    for (let s = n > d && pts[pts.length - 1][2] === y ? 1 : 0; s <= 12; s++) {
      const t = s / 12;
      pts.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * M[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * M[1] + t * t * B[1], y]); cas.push(i);
    }
  }
  const ouv0 = d > 0, ouv1 = f < ch.length - 1;
  const lg = [0]; for (let k = 1; k < pts.length; k++) lg.push(lg[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const larg = lg.map(l => { const t = l / (lg[lg.length - 1] || 1), u = ouv0 === ouv1 ? +ouv0 : ouv1 ? t : 1 - t; return (BRAS_FOND + (BRAS_BOUCHE - BRAS_FOND) * u ** 1.2) * kl; });
  pts.forEach((q, k) => {
    const [px, pz] = perp(pts, k), w = larg[k], i = cas[k];
    if (!rivPts.has(i)) rivPts.set(i, []);
    rivPts.get(i).push([q[0], q[1]], [q[0] + px * w, q[1] + pz * w], [q[0] - px * w, q[1] - pz * w]);
  });
  const fond = pts.map(q => [q[0], q[1], q[2] - 0.006]);
  p(BF, ruban(fond, larg.map(w => w + 0.025)), 0x8f8879, 0, 0, 0);
  p(BF, ruban(fond.map(q => [q[0], q[1], q[2] + 0.002]), larg), 0xd2c88f, 0, 0, 0);
  const bouche = (eau, q, q0, w) => {
    const Q = lieu(eau), dl = Math.hypot(Q[0] - q[0], Q[1] - q[1]), dx = q[0] - q0[0], dz = q[1] - q0[1], l = Math.hypot(dx, dz) || 1;
    return [0.12, 0.24, 0.4, 0.6].map(u => ({ p: [q[0] + dx / l * dl * u, q[1] + dz / l * dl * u, u > 0.2 ? MER + 0.001 : (q[2] + MER) / 2], w: w + (BRAS_MER * kl - w) * u / 0.6 }));
  };
  const n = pts.length, fin = ouv1 ? bouche(ch[f + 1], pts[n - 1], pts[n - 2], larg[n - 1]) : [], debut = ouv0 ? bouche(ch[d - 1], pts[0], pts[1], larg[0]) : [];
  for (const q of fin) { pts.push(q.p); larg.push(q.w); }
  for (const q of debut) { pts.unshift(q.p); larg.unshift(q.w); }
  p(BE, ruban(pts, larg), 0xffffff, 0, 0, 0);
}
/** Crue (0 à 1 : eau trouble et boueuse) et pollution de l'eau (0 à 1 : vert brun) des rivières ; boue.js les tient à jour. */
export function teinterRivieres(c, s) { crue = c; sale = s; teinterEaux(); }
/** La sécheresse : 0, 1 (champs jaunis, sol sec), 2 (champs grillés) ou 3 (champs vides : la famine). */
export function secher(v) { v = v | 0; if (v === sec) return; sec = v; if (C) rebatir(); }
/** Le gel (0 à 1) : l'eau des rivières pâlit puis blanchit, les lacs et la mer prennent la glace du moteur. */
export function geler(v) { gel = U.gel.value = Math.max(0, Math.min(1, v || 0)); teinterEaux(); }

/** Saison (0 hiver… 3 automne) et neige au sol (0 à 1). */
export function majSaison(s, n) {
  const nq = Math.round((n || 0) * 10) / 10;
  if (s === saison && nq === neige) return;
  saison = s; neige = nq;
  if (C) rebatir();
}

// ------------------------------------------------------------------ état de la partie (arbres, bâti, routes, territoires)
const pareil = (a, b) => a.length === b.length && a.every((v, k) => v === b[k]);
const memes = (a, b) => a.size === b.size && [...a].every(v => b.has(v));
export function majEtat(etat, forcer = false) {
  if (!C) return;
  const cs = etat.cases, bati = new Set(etat.batiments.map(b => b.case));
  const forts = new Set((etat.forts || []).map(f => f.case)), liens = new Map();
  for (const [a, b] of etat.routes || []) for (const [u, v] of [[a, b], [b, a]]) { if (!liens.has(u)) liens.set(u, []); liens.get(u).push(v); }
  const routes = new Set(liens.keys()), sigRoutes = [...liens].map(([i, vs]) => i + ':' + vs).sort().join(' ');
  const nq = Math.round((etat.meteo?.neige_sol || 0) * 10) / 10;
  const change = !pareil(cs.arbres, E.arbres) || !pareil(cs.foret, E.foret) || !memes(bati, E.bati) || sigRoutes !== E.sigRoutes || !memes(forts, E.forts) || etat.saison !== saison || nq !== neige;
  const traces = sigRoutes === E.sigRoutes ? E.traces : new Map([...liens].map(([i, vs]) => [i, traceRoute(i, vs)]));
  E = { arbres: cs.arbres.slice(), foret: cs.foret.slice(), bati, routes, traces, sigRoutes, forts };
  saison = etat.saison ?? saison; neige = nq;
  if (change || forcer) rebatir();
  territoires(etat);
}
/** Les cases à dégager de leur décor (ouvrages de siège, garnisons) : le décor est refait si elles changent. */
export function degager(cases) { if (memes(new Set(cases), degages)) return; degages = new Set(cases); if (C) rebatir(); }

function coin(x, z, r, k, y) { const a = (60 * k - 30) * Math.PI / 180; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }
/** Liseré au bord des territoires : sombre dessous, couleur du royaume dessus, posé sur le dessus de chaque case. */
function territoires(etat) {
  const couleurs = {};
  for (const r of etat.royaumes || []) couleurs[r.id] = new THREE.Color(r.couleur).offsetHSL(0, 0.12, 0.14);
  couleurs[99] = new THREE.Color('#4b4b4b');
  const pr = etat.cases.proprio || [], pos = [], cols = [], sombre = new THREE.Color(0x1a1a1a), gris = new THREE.Color(0x888888);
  for (let i = 0; i < pr.length; i++) {
    const o = pr[i];
    if (o < 0) continue;
    const { x, z } = posCase(i), y = dessus(i) + 0.02;
    for (let k = 0; k < 6; k++) {
      const v = voisin(i, k);
      if (v >= 0 && pr[v] === o) continue;
      for (const [r1, r2, dy, cc] of [[0.9, 0.74, 0, sombre], [0.88, 0.8, 0.004, couleurs[o] || gris]]) {
        const A = coin(x, z, r1, k, y + dy), B = coin(x, z, r1, k + 1, y + dy), A2 = coin(x, z, r2, k, y + dy), B2 = coin(x, z, r2, k + 1, y + dy);
        pos.push(...A, ...B, ...B2, ...A, ...B2, ...A2);
        for (let w = 0; w < 6; w++) cols.push(cc.r, cc.g, cc.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  liseres.geometry.dispose();
  liseres.geometry = g;
}

// ------------------------------------------------------------------ surbrillances
const matLiseres = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const matSurb = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false, depthTest: false });
const matAnneau = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false });
const matPoints = new THREE.MeshBasicMaterial({ color: 0xffe066, depthTest: false, transparent: true });
for (const m of [matSurb, matAnneau, matPoints]) m.userData.noAO = true;
const _m = new THREE.Matrix4();
let superposes = false;
const MAX_SURB = 20000;
function superpositions() {
  superposes = true;
  liseres = new THREE.Mesh(new THREE.BufferGeometry(), matLiseres);
  groupe.add(liseres);
  surb = new THREE.InstancedMesh(new THREE.CircleGeometry(0.9, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6), matSurb, MAX_SURB);
  surb.count = 0; surb.frustumCulled = false; surb.renderOrder = 5;
  const jaune = new THREE.Color(0xe6ff4a); for (let i = 0; i < MAX_SURB; i++) surb.setColorAt(i, jaune);
  groupe.add(surb);
  const ring = [];
  for (let k = 0; k < 6; k++) {
    const o1 = coin(0, 0, 0.92, k, 0), o2 = coin(0, 0, 0.92, k + 1, 0), i1 = coin(0, 0, 0.77, k, 0), i2 = coin(0, 0, 0.77, k + 1, 0);
    ring.push(...o1, ...o2, ...i2, ...o1, ...i2, ...i1);
  }
  const gr = new THREE.BufferGeometry();
  gr.setAttribute('position', new THREE.Float32BufferAttribute(ring, 3));
  anneau = new THREE.Mesh(gr, matAnneau); anneau.visible = false; anneau.renderOrder = 6;
  groupe.add(anneau);
  points = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10), matPoints, 500);
  points.count = 0; points.frustumCulled = false; points.renderOrder = 6;
  groupe.add(points);
}
export function surbrillance(cases, couleur = 0xe6ff4a) {
  let n = 0;
  const c = new THREE.Color(couleur);
  for (const i of cases) {
    if (n >= MAX_SURB) break;
    const { x, z } = posCase(i);
    surb.setMatrixAt(n, _m.makeTranslation(x, dessus(i) + 0.03, z));
    surb.setColorAt(n++, c);
  }
  surb.count = n;
  surb.instanceMatrix.needsUpdate = true;
  if (surb.instanceColor) surb.instanceColor.needsUpdate = true;
}
export function selection(i, couleur = 0xffffff) {
  if (i == null || i < 0) { anneau.visible = false; return; }
  const { x, z } = posCase(i);
  anneau.visible = true;
  anneau.position.set(x, dessus(i) + 0.045, z);
  anneau.material.color.setHex(couleur);
}
export function trace(cases) {
  let n = 0;
  for (const i of cases || []) {
    if (n >= 500) break;
    const { x, z } = posCase(i);
    points.setMatrixAt(n++, _m.makeTranslation(x, dessus(i) + 0.05, z));
  }
  points.count = n;
  points.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ chaque image : saison et teinte de la végétation, neige, gel et sécheresse du jeu
const TEINTES = [0xb9b2a0, 0xd8f0b0, 0xffffff, 0xffb070].map(c => new THREE.Color(c)); // hiver (arbres nus), printemps, été, automne
const _t = new THREE.Color();
export function animer(dt, t) {
  U.t.value = t;
  if (U.gel.value !== gel) geler(U.gel.value); // l'ancienne météo écrit directement U.gel
  if (surb && surb.count) surb.material.opacity = 0.36 + Math.sin(t * 4.5) * 0.16;
}
chaqueImage(animer);
// après la météo du moteur : la neige au sol, la glace et la sécheresse sont celles que le jeu a données
e.add({
  update(dt) {
    if (!C) return;
    const k = 1 - Math.exp(-dt * 0.8);
    U3.uSnow.value += (neige - U3.uSnow.value) * k;
    U3.uDry.value += (Math.min(sec, 2) * 0.4 - U3.uDry.value) * k;
    const wu = e.terrain.waterUniforms; wu.uIce.value = Math.max(wu.uIce.value * 0.5, gel * 0.9);
    _t.copy(TEINTES[saison] || TEINTES[2]).multiply(MAT_SOL.color);
    for (const ms of Object.values(e.vegetation.meshes)) if (ms.crown.material.color) ms.crown.material.color.copy(_t);
  },
});

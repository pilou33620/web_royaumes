// ─────────────────────────────────────────────────────────────
//  Carte de test « France en archipel » : douze îles-villes à leur place sur la carte de France, leurs fleuves, la Corse.
//  Les villes sont bâties le long d'un réseau de rues : étoile depuis le centre, boulevard en anneau, et chaque bâtiment
//  est relié à une chaussée (directement ou par ses voisins : les ruelles de Liaisons).
//  S'ouvre dans la démo par index.html?carte=archipel (interface de réglages, sans outils de construction).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { HexGrid, hexDistance } from '../engine/hex.js';
import { Geo, STYLE } from '../engine/models.js';
import { CATALOG } from '../engine/Buildings.js';
import { poserQuartiers, elaguer } from '../engine/Populate.js';
import { vehicule } from '../engine/Quartiers.js';
import '../engine/Quartiers.js';
import { REFAITS } from '../engine/Empire.js';
import { makeRng, makeNoise2D, fbm, clamp, smoothstep } from '../engine/noise.js';

const GRAINE = 'archipel-france';

// ── Les villes : [nom, longitude, latitude, population (M), rotation de l'île, aspect, massifs [dx, dz, rayon, hauteur, neige, volcan]]
const ECH = 21, COS = Math.cos(46.2 * Math.PI / 180), LON0 = 1.8, LAT0 = 46.2;
const place = (lon, lat) => ({ x: (lon - LON0) * COS * ECH, z: (LAT0 - lat) * ECH });
const VILLES = [
  ['Paris', 2.35, 48.86, 2.1, 0.25, [1.1, 0.85], []],
  ['Marseille', 5.37, 43.3, 0.87, 0.9, [1, 0.9], [[0.35, 0.3, 0.35, 0.8, 0]]],
  ['Lyon', 4.84, 45.76, 0.52, 1.3, [1.1, 0.85], [[-0.35, 0, 0.4, 1, 0]]],
  ['Toulouse', 1.44, 43.6, 0.51, 0.5, [1.1, 0.85], []],
  ['Nice', 7.27, 43.7, 0.34, 0.4, [1.1, 0.85], [[-0.1, -0.55, 0.6, 3.3, 1]]],
  ['Nantes', -1.55, 47.22, 0.32, -0.4, [1.1, 0.85], []],
  ['Montpellier', 3.55, 43.61, 0.3, 1.2, [1.1, 0.85], [[0, -0.55, 0.4, 0.9, 0]]],
  ['Strasbourg', 7.75, 48.58, 0.29, 1.25, [1.1, 0.85], [[-0.55, 0, 0.45, 1.7, 0]]],
  ['Bordeaux', -0.58, 44.84, 0.26, 1, [1.1, 0.85], []],
  ['Lille', 3.06, 50.63, 0.23, 0.4, [1.1, 0.85], []],
  ['Bayonne', -1.475, 43.49, 0.052, 0.5, [1.1, 0.85], [[0.1, 0.65, 0.5, 2, 0]]],
  ['Clermont-Ferrand', 3.09, 45.78, 0.147, 0.9, [1.1, 0.85], [[-0.3, -0.1, 0.3, 1.7, 0, 1], [0.15, 0.25, 0.28, 1.4, 0], [-0.05, 0.5, 0.25, 1.5, 0]]], // (le puy de Dôme : un volcan endormi),
];
// ── Les fleuves : points [dx, dz, largeur] en rayons d'île ; m = à partir de quel tronçon l'estuaire s'ouvre
const FLEUVES = {
  Paris: [{ p: [[1.4, 0.9, 1.5], [0.5, 0.5, 2], [0, 0.1, 2.6], [-0.5, 0.3, 3.4], [-1, 0.1, 4.5], [-1.7, -0.3, 8]], m: 4 }, { p: [[1.4, -0.3, 1], [0.8, 0.15, 1.2], [0.3, 0.4, 1.4]] }],
  Lyon: [{ p: [[0, -1.4, 2.4], [0.05, -0.4, 2.8], [0.1, 0.3, 3], [0, 1.4, 3.2]] }, { p: [[-0.9, -1.2, 1.8], [-0.4, -0.4, 2.1], [0.05, 0.05, 2.6]] }],
  Toulouse: [{ p: [[-1.2, 1.1, 2], [-0.3, 0.4, 2.6], [0.15, 0, 3], [0.5, -0.5, 3], [1.3, -1.1, 3.2]] }],
  Nice: [{ p: [[-0.7, -1.4, 1.2], [-0.55, -0.4, 2], [-0.7, 0.4, 2.8], [-0.8, 1.6, 5]] }, { p: [[0.4, -1.4, 1], [0.25, -0.4, 1.3], [0.2, 0.4, 1.6], [0.25, 1.5, 2.4]] }],
  Nantes: [{ p: [[1.5, -0.1, 2], [0.8, 0.2, 2.6], [0, 0, 3.6], [-0.8, 0.25, 6], [-1.7, 0.1, 10]], m: 3 }, { p: [[0.1, -1.3, 1], [0.1, -0.5, 1.3], [0, 0, 2]] }],
  Montpellier: [{ p: [[-0.2, -1.4, 1], [-0.1, -0.4, 1.5], [0.15, 0.4, 2], [0.1, 1.6, 3.5]] }],
  Strasbourg: [{ p: [[0.7, -1.4, 3.2], [0.65, -0.4, 3.5], [0.7, 0.4, 3.5], [0.65, 1.4, 3.5]] }, { p: [[-0.1, 1.3, 1.4], [-0.15, 0.4, 1.8], [0.1, 0, 2], [0.4, -0.6, 2.4], [0.7, -1.1, 3]] }],
  Bordeaux: [{ p: [[1.5, 1.2, 2], [0.8, 0.7, 2.4], [0.2, 0.15, 3], [-0.3, -0.25, 3.8], [-0.75, -0.65, 6.5], [-1.2, -1.05, 10], [-1.65, -1.5, 14]], m: 4 }, { p: [[1.7, -0.2, 1.6], [1, -0.45, 2], [0.35, -0.45, 2.4], [-0.3, -0.28, 3.6]] }],
  Lille: [{ p: [[-1.2, 0.6, 1.4], [-0.5, 0.2, 1.8], [0.2, 0, 2], [1.2, -0.5, 2.2]] }],
  Bayonne: [{ p: [[1.5, -0.2, 1.5], [0.7, 0.1, 2], [0, 0, 2.5], [-0.7, -0.1, 3.2], [-1.5, -0.2, 5]] }],
  'Clermont-Ferrand': [{ p: [[0.6, 1.5, 1.5], [0.45, 0.3, 2], [0.5, -0.5, 2.3], [0.2, -1.5, 2.6]] }],
};
// le contour de la France (récifs le long de certains côtés)
const CONTOUR = [[2.4, 51.05], [1.85, 50.95], [0.1, 49.5], [-1.6, 49.65], [-1.5, 48.65], [-4.5, 48.4], [-3.4, 47.75], [-2.2, 47.25], [-1.2, 46.15], [-1.1, 45.6], [-1.2, 44.65], [-1.55, 43.5], [-0.7, 43], [1.5, 42.7], [3.15, 42.43], [3.2, 43.1], [4.5, 43.4], [5.3, 43.2], [6, 43.1], [7.5, 43.7], [7, 45], [6.8, 45.9], [6, 46.3], [7.6, 47.6], [8.2, 48.9], [6.4, 49.5], [4.2, 50], [3.2, 50.8]];
const COTES_RECIFS = new Set([0, 2, 3, 5, 6, 8, 10, 11, 13, 15, 17, 19, 21, 24, 26]);

/** Les îles (nom, population, centre x/z, rayon…) ; après carteArchipel, `cell` est la case du centre-ville et `R` son rayon. */
export const ILES = VILLES.map(([nom, lon, lat, pop, rot, asp, mont]) => ({ nom, pop, rot, asp, mont, rad: 10.8 + 3.4 * Math.sqrt(pop), ...place(lon, lat) }));
ILES.push({ nom: 'Corse', pop: 0, rot: 1.5, asp: [1.3, 0.55], rad: 9, decor: true, corse: true, mont: [[0, 0, 0.5, 3.6, 1], [0.3, 0.25, 0.35, 2.4, 0], [-0.3, -0.25, 0.35, 2.4, 0]], ...place(7.8, 42.25) });
// les îles se repoussent jusqu'à ne plus se toucher, en restant près de leur place
for (const v of ILES) { v.x0 = v.x; v.z0 = v.z; }
for (let k = 0; k < 200; k++) {
  for (let a = 0; a < ILES.length; a++) for (let b = a + 1; b < ILES.length; b++) {
    const A = ILES[a], B = ILES[b], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 0.01, min = (A.rad + B.rad) * 1.12 + 9;
    if (d < min) { const f = (min - d) / 2 / d; A.x -= dx * f; A.z -= dz * f; B.x += dx * f; B.z += dz * f; }
  }
  for (const v of ILES) { v.x += (v.x0 - v.x) * 0.015; v.z += (v.z0 - v.z) * 0.015; }
}

/** La grille de l'archipel, les assises des villes posées (à donner à Terrain.build ; `chains` = les fleuves pour Rivers.build).
 *  options.terrasses : relief en paliers nets (voir terrasses) ; désactivé par défaut, la carte reste alors celle d'avant. */
export function carteArchipel({ terrasses: paliers = false } = {}) {
  const rng = makeRng(GRAINE), bruitE = makeNoise2D(GRAINE + ':e'), bruitM = makeNoise2D(GRAINE + ':m'), bruitX = makeNoise2D(GRAINE + ':x');
  const g = new HexGrid(88); g.seed = GRAINE; g.volcano = null;
  const tourne = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
  for (const c of g.cells) { c.h = -9; c.biome = 'deep'; c.owner = null; }
  // îles : ellipses bruitées, en deux ou trois terrasses
  for (const v of ILES) for (const c of g.cells) {
    const [x, z] = tourne(c.x - v.x, c.z - v.z, v.rot);
    const f = Math.hypot(x / v.asp[0], z / v.asp[1]) / v.rad * (1 + 0.42 * fbm(bruitE, c.x * 0.2, c.z * 0.2, 3));
    if (f < 1) { c.h = 0.14 + Math.round(smoothstep(0.05, 0.9, clamp((1 - f) / 0.6, 0, 1)) * 2) * 0.14; c.owner = v; c.f = f; }
  }
  // îlots autour
  for (const v of ILES) for (let k = 0; k < 3 + Math.round(v.rad / 4); k++) {
    const a = rng() * 6.283, d = v.rad * (1.5 + rng() * 0.6), c = g.at(v.x + Math.cos(a) * d * 1.15, v.z + Math.sin(a) * d * 0.9);
    if (c && c.h < 0 && g.within(c, 1).every(n => n.h < 0 || n === c)) { c.h = 0.14; c.owner = null; c.islet = true; }
  }
  // massifs (un massif volcan : son sommet est le cratère, `volcan`, dans g.volcans ; endormi, sans lave : les jeux le réveillent)
  const volcans = [];
  for (const v of ILES) for (const [dx, dz, r, haut, neige, volcan] of v.mont) {
    const o = { x: v.x + dx * v.rad, z: v.z + dz * v.rad }, R = r * v.rad; let sommet = null;
    for (const c of g.cells) {
      if (c.h < 0 || c.owner !== v) continue;
      const d = Math.hypot(c.x - o.x, c.z - o.z) / R; if (d > 1) continue;
      const h = 0.28 + (haut - 0.28) * Math.pow(1 - d, 0.9) + bruitX(c.x * 0.4, c.z * 0.4) * 0.2;
      c.h = Math.max(c.h, Math.round(h / 0.28) * 0.28); c.neige = neige; c.mont = true;
      if (volcan && (!sommet || c.h > sommet.h)) sommet = c;
    }
    if (sommet) volcans.push(sommet);
  }
  // fleuves : la suite des cases traversées, et l'estuaire creusé dans l'île
  const chaines = [];
  for (const v of ILES) for (const fl of FLEUVES[v.nom] || []) {
    const cases = [], bouche = []; let avant = null;
    for (let k = 0; k + 1 < fl.p.length; k++) {
      const a = fl.p[k], b = fl.p[k + 1], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * v.rad / 0.35));
      for (let i = 0; i < n; i++) {
        const t = i / n, x = v.x + (a[0] + (b[0] - a[0]) * t) * v.rad, z = v.z + (a[1] + (b[1] - a[1]) * t) * v.rad, w = a[2] + (b[2] - a[2]) * t, c = g.at(x, z);
        if (!c) continue;
        if (c !== avant) { cases.push(c.i); avant = c; }
        if (fl.m != null && k >= fl.m - 1) bouche.push([x, z, w * 0.03 * v.rad]);
      }
    }
    for (const [x, z, r] of bouche) if (r >= 1.5) { const c = g.at(x, z); if (c) for (const n of g.within(c, 6)) if (Math.hypot(n.x - x, n.z - z) <= r) { n.h = -0.12; n.biome = 'shallow'; n.estuaire = true; } }
    chaines.push(cases);
  }
  for (const c of g.cells) { c.temp = clamp(0.5 + 0.2 * c.z / 45, 0.38, 0.62); c.moist = clamp(fbm(bruitM, c.x * 0.1, c.z * 0.1, 3) * 0.6 + 0.5, 0, 1); }
  for (const c of g.cells) c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0);
  for (const c of g.cells) {
    if (c.h < 0) continue;
    c.biome = c.moist > 0.58 ? 'forest' : c.moist > 0.46 ? 'meadow' : 'grass';
    if (c.mont) c.biome = c.h >= 2.4 ? (c.neige ? 'snow' : 'rock') : c.h >= 1.6 && (c.neige || bruitX(c.x * 0.3, c.z * 0.3) > 0) ? 'rock' : 'forest';
    else if (c.coast && c.h < 0.3) c.biome = 'beach';
  }
  for (const s of volcans) { s.volcan = true; for (const c of [s, ...s.n]) if (c?.mont) c.biome = 'volcanic'; } // (le cratère et ses flancs : roche volcanique)
  g.volcans = volcans;
  // profondeur de la mer d'après la distance à la terre
  const dist = new Map(), file = [];
  for (const c of g.cells) if (c.h >= 0) { dist.set(c.i, 0); file.push(c); }
  for (let k = 0; k < file.length; k++) for (const n of file[k].n) if (n && !dist.has(n.i)) { dist.set(n.i, dist.get(file[k].i) + 1); file.push(n); }
  for (const c of g.cells) if (c.h < 0 && !c.estuaire) { const d = dist.get(c.i) ?? 9; c.h = -(d <= 3 ? 0.12 + 0.1 * (d - 1) : Math.min(2.2, 0.5 + 0.2 * (d - 4))); c.biome = c.h > -0.5 ? 'shallow' : 'deep'; }
  // récifs au large, le long du contour de la France
  const hasard = makeRng(GRAINE + ':recifs');
  CONTOUR.forEach((p, k) => {
    if (!COTES_RECIFS.has(k)) return;
    const a = place(...p), b = place(...CONTOUR[(k + 1) % CONTOUR.length]), n = Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 4.5);
    for (let i = 0; i < n; i++) {
      if (hasard() < 0.45) continue;
      const t = (i + hasard()) / n, c = g.at(a.x + (b.x - a.x) * t + (hasard() - 0.5) * 2, a.z + (b.z - a.z) * t + (hasard() - 0.5) * 2);
      if (!c || c.h >= 0 || (dist.get(c.i) ?? 9) < 5 || (dist.get(c.i) ?? 9) > 8) continue;
      for (const r of [c, ...(hasard() < 0.5 ? [c.n[Math.floor(hasard() * 6)]] : [])]) if (r && r.h < 0 && (dist.get(r.i) ?? 9) >= 5) { r.biome = 'reef'; r.h = -0.3; }
    }
  });
  for (const c of g.cells) c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0 && n.biome !== 'marsh');
  g.chains = chaines;
  assises(g);
  if (paliers) terrasses(g);
  return g;
}

/** Les hauteurs des paliers de terre constructible (le jeu tient pour constructible une terre de 0 à 0,5) ; les massifs montent au-delà, par pas de PALIER. */
export const PALIERS = [0.05, 0.27, 0.49], PALIER = 0.22; // (0,49 : Populate ne pose de quartier que sous 0,5)
/** Relief en terrasses, après les assises : seules changent les hauteurs des terres (mêmes cases de terre, d'eau, de côte, de massif, mêmes îles),
 *  chaque case de terre ramenée sur un palier — rivage bas (plage, ou petite falaise sur la mer), intérieur plus haut, collines et plateaux
 *  au gré du bruit, la ville haute sur son replat (le fleuve la traverse en contrebas). Écart entre voisines : un palier entre terres (une route passe toujours, voir routeLiee),
 *  deux au pied d'un massif, quatre dans le massif. Marque g.terrasses (Terrain dessine alors des flancs de roche). */
function terrasses(g) {
  const bruit = makeNoise2D(GRAINE + ':terrasses'), bruitP = makeNoise2D(GRAINE + ':plateaux'), fleuve = new Set(g.chains.flat()), terre = g.cells.filter(c => c.h >= 0);
  const plateau = new Set(), niv = new Map();
  for (const v of ILES) if (v.cell) for (const c of g.within(v.cell, v.R)) if (!c.mont && !c.coast && !fleuve.has(c.i) && c.h >= 0) plateau.add(c); // (la ville elle-même, hors le fleuve)
  for (const c of terre) {
    // intérieur plus haut que le rivage, collines (bruit), et quelques plateaux (un second bruit qui hausse d'un palier par plaques)
    let n = clamp(Math.round((1 - (c.f ?? 1)) * 3 + fbm(bruit, c.x * 0.11, c.z * 0.11, 3) * 1.8 + (bruitP(c.x * 0.07, c.z * 0.07) > 0.3 ? 1 : 0)), 0, 2);
    if (c.mont) n = Math.max(n, Math.round((c.h - PALIERS[0]) / PALIER));
    if (c.coast) n = c.mont ? Math.min(n, 3) : bruitP(c.x * 0.3, c.z * 0.3) > 0.1 ? 1 : 0; // plage, ou petite falaise (un massif peut tomber plus haut dans la mer)
    if (fleuve.has(c.i) && !c.mont) n = Math.min(n, 1); // le fleuve coule dans le bas (dans le massif, il descend en cascades)
    if (plateau.has(c)) n = 2; // la ville haute, sur son replat…
    else if (c.n.some(m => plateau.has(m))) n = Math.max(n, 1); // …que rien ne fait descendre (ses abords, côte et fleuve compris, ne sont qu'un palier plus bas)
    niv.set(c, n);
  }
  // pentes : on abaisse jusqu'à ce que deux voisines ne diffèrent plus que du permis
  for (let change = true; change;) {
    change = false;
    for (const c of terre) for (const n of c.n) {
      if (!n || n.h < 0) continue;
      const max = niv.get(n) + (c.mont && n.mont ? 4 : c.mont || n.mont ? 2 : 1);
      if (niv.get(c) > max) { niv.set(c, max); change = true; }
    }
  }
  for (const c of terre) { const n = niv.get(c); c.h = c.mont ? Math.round((PALIERS[0] + n * PALIER) * 1000) / 1000 : PALIERS[n]; }
  g.terrasses = true;
}

/** L'assise des villes, avant le terrain : le centre, et un plateau de plain-pied autour (une marche couperait rues et ruelles). */
function assises(g) {
  const fleuve = new Set(g.chains.flat()), sol = (c) => c && c.h >= 0 && c.h <= 0.5 && !fleuve.has(c.i);
  for (const v of ILES) {
    if (v.decor) continue;
    const vise = g.at(v.x, v.z) || g.cells[0];
    v.R = v.nom === 'Paris' ? 5 : 3;
    // le centre : près de sa place, mais là où il y a de quoi bâtir (Lyon tombait au confluent, coincé entre deux fleuves et un massif)
    const place = (c) => g.within(c, v.R).filter(n => sol(n) && !n.mont).length - 3 * hexDistance(c, vise);
    v.cell = g.within(vise, 4).filter(c => sol(c) && !c.mont).sort((a, b) => place(b) - place(a))[0];
    if (!v.cell) continue;
    for (const c of g.within(v.cell, v.R + 2)) if (c.h >= 0.14 && c.h <= 0.5 && !c.mont && !c.coast) c.h = 0.28;
  }
}

/** Un pont de route par-dessus le fleuve : tablier, parapets et deux piles, dans l'axe a de la chaussée. */
function pont(e, c, a) {
  const g = new Geo(), t = { ry: -a }, bois = STYLE.roads === 'terre';
  g.box(1.74, 0.012, 0.36, bois ? 0x9a7a52 : 0x807b76, { ...t, y: 0.008 });
  for (const s of [-1, 1]) {
    g.box(1.2, 0.05, 0.03, bois ? 0x6e5230 : 0xd8d2e0, { x: -Math.sin(a) * 0.18 * s, z: Math.cos(a) * 0.18 * s, y: 0.012, ry: -a });
    g.box(0.1, 0.03, 0.44, bois ? 0x5b3a1e : 0xbcb6c4, { x: Math.cos(a) * 0.42 * s, z: Math.sin(a) * 0.42 * s, y: -0.01, ry: -a });
  }
  const m = new THREE.Mesh(g.build(), e.buildings.bodyMat); m.position.set(c.x, c.h, c.z); m.castShadow = m.receiveShadow = true; e.props.add(m);
}

/** Les villes : un réseau de rues d'abord, puis quelques quartiers (Quartiers.js) le long de ces rues (après Terrain.build et Rivers.build). Rend les centres. */
// Les bâtiments seuls (engine.contenu 'batiments' ou 'tous') selon la distance au centre, par époque : [centre, cœur, faubourg, lisière], un type tiré dans chaque liste
const BATIS = {
  gaulois: [['chef'], ['longue', 'marcheG', 'taverne', 'sanctuaire'], ['hutte', 'hutte', 'forge', 'potier', 'longue'], ['hutte', 'grenier', 'ferme']],
  romain: [['forum'], ['insula', 'temple', 'thermes', 'macellum', 'insula'], ['domus', 'domus', 'insula', 'pistrinum', 'theatre'], ['domus', 'villa', 'moulin']],
  passe: [['hotel_particulier'], ['immeuble', 'immeuble', 'marche', 'banque', 'hotel_particulier'], ['maison_pierre', 'maison', 'boulangerie', 'forge', 'tisserand'], ['maison', 'cabane', 'ferme', 'moulin']],
};
const USINES = new Set(['Bordeaux', 'Lyon', 'Toulouse', 'Lille', 'Paris']); // les villes de l'électronique (époque moderne)

export function villesArchipel(e, g, epoque = 'moderne') {
  const rng = makeRng(GRAINE + ':villes:' + epoque), B = e.buildings, bilan = [];
  const moderne = epoque === 'moderne', contenu = e.contenu || 'tous', Q = contenu !== 'batiments', Bat = contenu !== 'quartiers', L = BATIS[epoque] || BATIS.passe;
  const bati = (d, R) => { const l = L[d === 0 ? 0 : d <= 1 ? 1 : d < R ? 2 : 3], id = epoque + '_' + l[Math.floor(rng() * l.length)]; return CATALOG[id] ? id : epoque + '_' + L[2][0]; };
  const terre = (c) => c && c.h >= 0 && c.h <= 0.5, sol = (c) => terre(c) && !c.river;
  for (const v of ILES) {
    const centre = v.cell; if (!centre) continue;
    const paris = v.nom === 'Paris', R = v.R, anneau = paris ? 3 : 0; let ponts = 0; // (petite ville : pas de boulevard, il mangerait la moitié des parcelles)
    // rues : trois avenues en étoile (elles franchissent un fleuve par un pont), et, à Paris, un boulevard en anneau qui les relie
    centre.road = true;
    v.avenues = [];
    for (const d of v.nom.length % 2 ? [1, 3, 5] : [0, 2, 4]) { // (l'étoile tourne d'une ville à l'autre : toutes les villes n'ont pas le même plan)
      let c = centre; const av = [centre]; v.avenues.push(av);
      for (let k = 0; k < R + 2; k++) {
        const n = c.n[d]; if (!terre(n) || n.coast || Math.abs(n.h - c.h) > 0.3) break; // (l'avenue s'arrête avant la plage)
        if (n.river) { if (!sol(n.n[d]) || Math.abs(n.n[d].h - n.h) > 0.3) break; pont(e, n, d * Math.PI / 3); ponts++; }
        n.road = true; c = n; av.push(n);
      }
    }
    if (anneau) for (const c of g.within(centre, anneau)) if (hexDistance(c, centre) === anneau && sol(c)) c.road = true;
    // un tronçon d'anneau isolé (coupé par un fleuve ou une marche) ne mène nulle part : on l'ôte
    for (const c of g.within(centre, anneau)) if (c.road && c !== centre && !c.n.some(n => n && n.road && Math.abs(n.h - c.h) <= 0.3)) c.road = false;
    // quelques quartiers, de proche en proche depuis les chaussées (Paris en a plus ; un port si la côte est à portée)
    const libre = (c) => sol(c) && !c.road && !c.building && hexDistance(c, centre) <= (c.coast ? R + 3 : R); // (le port va chercher la côte un peu plus loin)
    let quartiers = 0, batiments = 0, usines = 0;
    if (Q) { centre.road = false; B.add(centre, epoque + '_q_centre', { animate: false, rng }); quartiers = 1 + poserQuartiers(e, centre, epoque, paris ? 11 : v.pop >= 0.29 ? 6 : 4, rng, { libre, R: R + 3, debut: 1 }).length; } // le centre-ville au carrefour des avenues
    if (Bat) { // bâtiments seuls de proche en proche depuis les chaussées, à la même hauteur (une marche coupe la ruelle) ; avec les quartiers, seulement en lisière
      const file = [], vu = new Set(), pousse = (c) => { if (libre(c) && hexDistance(c, centre) <= R && !vu.has(c)) { vu.add(c); file.push(c); } };
      for (const c of g.within(centre, R + 2)) if ((c.road || (Q && c.building)) && !c.river) for (const n of c.n) if (n && Math.abs(n.h - c.h) < 0.05) pousse(n);
      for (let k = 0; k < file.length; k++) {
        const c = file[k], d = hexDistance(c, centre);
        if (d === R && rng() < 0.2) continue; // lisière clairsemée (et la ruelle ne va pas plus loin par là)
        if (Q && d < R - 1) { for (const n of c.n) if (n && Math.abs(n.h - c.h) < 0.05) pousse(n); continue; }
        let type = !moderne ? bati(d, R) : paris ? (d <= 1 ? (rng() < 0.5 ? 'gratteciel' : 'tours') : d === 2 ? (rng() < 0.5 ? 'tours' : 'immeubles') : rng() < 0.6 ? 'immeubles' : 'maisons') : d <= 1 ? 'immeubles' : 'maisons';
        if (moderne && USINES.has(v.nom) && usines < 2 && d >= R - 1 && CATALOG.composants && CATALOG.cartes) type = ['composants', 'cartes'][usines++]; // en bordure de ville
        if (B.add(c, type, { animate: false, rng })) batiments++;
        for (const n of c.n) if (n && Math.abs(n.h - c.h) < 0.05) pousse(n);
      }
    }
    bilan.push({ ville: v.nom, quartiers, batiments, usines, rues: g.within(centre, R + 2).filter(c => c.road).length, ponts, hors: g.within(centre, R).filter(c => libre(c)).length });
  }
  if (Q) { elaguer(g); for (const v of ILES) v.avenues = v.avenues?.map(av => { const k = av.findIndex((c, i) => i > 0 && !c.road); return k < 0 ? av : av.slice(0, k); }); } // (les avenues s'arrêtent où la route s'arrête)
  if (!moderne) mondeAncien(e, g, epoque);
  e.roads.rebuild();
  e.vehicles?.addCars(Math.round(g.cells.filter(c => c.road).length / 5), rng, moderne ? null : k => vehicule(epoque, k)); // le trafic des villes : voitures, ou charrettes et carrosses
  return { bilan, towns: ILES.filter(v => v.cell).map(v => v.cell) };
}

// Le monde vivant des époques passées, posé sur l'archipel par le moteur (Anciens) : Paris est la capitale (remparts, fort assiégé
// et son camp, trois flottes, agents, tours de défense) ; les autres villes ont leur enceinte, un fort pour les grandes, une escadre si elles sont sur la côte.
const FORTIF = { gaulois: 1, romain: 1, ancien: 2, lumieres: 3, empire: 3, industrie: 4 }, ROY = '#2f5fa8';
function mondeAncien(e, g, epoque) {
  const A = e.anciens; if (!A) return;
  const libre = (c) => c && c.h >= 0 && c.h <= 0.5 && !c.river && !c.road && !c.building && !c.mont;
  const eauPres = (v, rayon) => g.within(v.cell, rayon).filter(c => c.h < -0.3 && c.n.every(n => n && n.h < 0)).sort((a, b) => hexDistance(a, v.cell) - hexDistance(b, v.cell));
  const villes = ILES.filter(v => v.cell && !v.decor), P = villes.find(v => v.nom === 'Paris') || villes[0];
  // un fort : une case libre hors la ville, dont les voisines sont libres (le camp de siège s'y installe)
  const fortDe = (v, d0) => g.within(v.cell, v.R + 5).filter(c => hexDistance(c, v.cell) >= d0 && libre(c) && c.n.every(libre)).sort((a, b) => hexDistance(a, v.cell) - hexDistance(b, v.cell))[0];
  const fort = fortDe(P, P.R + 3), /* (hors de l'enceinte, qui court jusqu'à R + 1, avec la place pour le camp de siège) */ agents = g.within(P.cell, P.R).filter(libre).sort((a, b) => hexDistance(a, P.cell) - hexDistance(b, P.cell))[0];
  const eau = eauPres(P, 16), mer = [eau[0], eau.find(c => hexDistance(c, eau[0]) >= 3), eau.find(c => hexDistance(c, eau[0]) >= 6)].filter(Boolean);
  const large = eau.find(c => g.within(c, 2).every(n => n.h < -0.3) && hexDistance(c, P.cell) >= 8);
  const defense = P.avenues.slice().sort((a, b) => b.length - a.length)[0];
  // l'enceinte fait le tour de toute la ville (les terres à moins de R + 1 du centre), avec une porte sur chaque avenue
  // le fleuve compte à moitié : terre pour l'enceinte (elle le franchit par une porte d'eau), eau pour le port (pas de mur entre le quai et le fleuve) ;
  // le port, plus loin sur la côte, est enclos avec ses abords
  const enceinte = (v) => { const ville = g.within(v.cell, v.R + 1), port = g.within(v.cell, v.R + 3).find(c => /_q_port$/.test(c.building?.type || ''));
    return [...new Set([...ville, ...(port ? [port, ...port.n] : [])])].filter(c => c && c.h >= 0 && c.h <= 0.5 && !c.mont); };
  A.poser({ epoque, capitale: P.cell, routes: P.avenues, fort, mer, large, agents, defense, enceinte: enceinte(P) });
  if (fort) for (const c of g.within(fort, 2)) c.reserve = true; // (la végétation, semée ensuite, laisse le fort et son camp dégagés)
  const pris = new Set([fort, ...(fort ? g.within(fort, 2) : [])]), rng = makeRng(GRAINE + ':forts:' + epoque), antique = epoque === 'gaulois' || epoque === 'romain';
  const cle = epoque === 'gaulois' ? 'oppidum' : epoque === 'romain' ? 'castrum' : 'citadelle';
  for (const v of villes) {
    if (v === P) continue;
    A.remparts(v.cell, FORTIF[epoque] ?? 2, enceinte(v));
    if (v.pop >= 0.29) { // les grandes villes : un fort à leur porte
      const f = g.within(v.cell, v.R + 5).filter(c => hexDistance(c, v.cell) >= v.R + 2 && libre(c) && !pris.has(c) && c.n.every(n => libre(n) && !pris.has(n))).sort((a, b) => hexDistance(a, v.cell) - hexDistance(b, v.cell))[0];
      if (f) { A.pose(REFAITS[epoque][cle](rng, 1, ROY), f.x, f.h, f.z); for (const c of g.within(f, 1)) c.reserve = true; A.etat.forts.push({ case: f, niveau: 2 }); }
    }
    const m = eauPres(v, 10)[0];
    if (m) { const genres = antique ? ['galere', 'chaloupe'] : ['fregate', 'flute']; genres.forEach((gn, k) => A.navire(gn, ROY, m, k, genres.length)); A.etat.flottes.push({ case: m, navires: genres }); }
  }
}

/** Les noms des îles, dans un calque à part, suivis à chaque image. */
export function nomsArchipel(e) {
  const calque = document.createElement('div'); calque.id = 'iles'; document.body.appendChild(calque);
  const P = new THREE.Vector3();
  for (const v of ILES) {
    v.el = document.createElement('div');
    v.el.innerHTML = `<i>île de</i><b>${v.nom}</b>` + (v.decor ? '' : `<s>${v.pop.toFixed(2).replace('.', ',')} M hab.</s>`);
    calque.appendChild(v.el);
  }
  e.on('frame', () => {
    const w = innerWidth, h = innerHeight, k = clamp(230 / e.rig.dist, 0.7, 1.6);
    for (const v of ILES) {
      P.set(v.x, 0.2, v.z + v.rad * v.asp[1] * (v.rot > 1 ? 1.5 : 1.15) + 1.8).project(e.camera);
      const vue = P.z < 1 && Math.abs(P.x) < 1.1 && Math.abs(P.y) < 1.1;
      v.el.style.display = vue ? '' : 'none';
      v.el.style.transform = `translate(-50%,0) translate(${(P.x * 0.5 + 0.5) * w}px,${(-P.y * 0.5 + 0.5) * h}px) scale(${k})`;
    }
  });
}

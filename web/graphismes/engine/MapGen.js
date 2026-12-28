// ─────────────────────────────────────────────────────────────
//  Générateur de cartes hexagonales à graine.
//  Produit une HexGrid dont chaque cellule a : h (hauteur du dessus, <0 = sous l'eau),
//  biome, temp (0 froid → 1 chaud), moist (humidité), et des drapeaux (coast, lava, ice, reef).
//  Climat : le nord (z négatif) est froid, le sud est chaud → tous les biomes sur une carte.
// ─────────────────────────────────────────────────────────────
import { HexGrid, hexDistance } from './hex.js';
import { makeRng, makeNoise2D, fbm, clamp, smoothstep } from './noise.js';

export const SHAPES = { ile: 'Île', archipel: 'Archipel', continent: 'Continent', plaine: 'Plaine' }; // plaine : une île presque sans montagne ni volcan

export function generateMap({ seed = 'hexa', radius = 30, shape = 'ile' } = {}) {
  const rng = makeRng(seed + ':gen');
  const nE = makeNoise2D(seed + ':e'), nM = makeNoise2D(seed + ':m');
  const nT = makeNoise2D(seed + ':t'), nW = makeNoise2D(seed + ':w');
  const nH = makeNoise2D(seed + ':h'), nX = makeNoise2D(seed + ':x');
  const grid = new HexGrid(radius);
  const R = grid.extent;
  const SEA = 0.5;
  const freq = shape === 'archipel' ? 0.07 : shape === 'continent' ? 0.032 : 0.048;

  for (const c of grid.cells) {
    const d = Math.hypot(c.x, c.z) / R;
    // Déformation du domaine : côtes plus organiques
    const wx = c.x + nW(c.x * 0.035, c.z * 0.035) * 7;
    const wz = c.z + nW(c.x * 0.035 + 71, c.z * 0.035 - 13) * 7;
    let e = fbm(nE, wx * freq, wz * freq, 5) * 0.5 + 0.5;
    if (shape === 'archipel') e = e * 1.05 + 0.13 - Math.pow(d, 2.4) * 0.5;
    else if (shape === 'continent') e = e * 0.7 + 0.47 - Math.pow(d, 3) * 0.8;
    else e = e * 0.78 + 0.4 - Math.pow(d, 2) * 0.72;
    c.e = e;

    const lat = c.z / R; // -1 nord … +1 sud
    c.moist = clamp(fbm(nM, c.x * 0.035, c.z * 0.035, 3) * 0.6 + 0.5, 0, 1);

    if (e < SEA) {
      // ── Sous l'eau : profondeur par paliers
      const depth = SEA - e;
      c.h = -Math.min(2.6, 0.14 + Math.round(depth * 9 / 0.15) * 0.15);
      c.biome = c.h > -0.5 ? 'shallow' : 'deep';
    } else {
      // ── Terre : plaines basses + plateaux en piliers
      const t = clamp((e - SEA) / 0.33, 0, 1);
      let h = 0.14 + Math.round(smoothstep(0.05, 0.9, t) * 2) * 0.14;
      const mountain = smoothstep(0.72, 1.0, t) * smoothstep(0.1, 0.45, nH(c.x * 0.05 + 9, c.z * 0.05) * 0.5 + 0.5);
      const mesa = smoothstep(0.72, 0.86, nH(c.x * 0.085, c.z * 0.085) * 0.5 + 0.5) * smoothstep(0.08, 0.3, t);
      const hi = Math.max(mountain, mesa * 0.7) * (shape === 'plaine' ? 0.3 : 1);
      if (hi > 0.1) {
        // Falaises en escalier : relief lissé (plus de piliers isolés), arrondi à de grands paliers → terrasses larges
        if (rng() < 0.3) rng(); // (tirages gardés : le reste de la carte ne change pas)
        h = 0.55 + hi * 3.3 + nX(c.x * 0.1, c.z * 0.1) * 0.25;
        h = Math.round(h / 0.42) * 0.42;
        h = Math.max(h, 0.56);
      }
      c.h = h;
    }
    c.temp = clamp(0.5 + 0.8 * lat + nT(c.x * 0.05, c.z * 0.05) * 0.1 - Math.max(0, c.h - 1) * 0.035, 0, 1);
  }

  // ── Biomes terrestres
  for (const c of grid.cells) {
    if (c.h < 0) continue;
    const T = c.temp, M = c.moist;
    if (c.h >= 2.9) c.biome = T < 0.45 ? 'snow' : 'rock';
    else if (T < 0.2) c.biome = 'snow';
    else if (T < 0.33) c.biome = 'tundra';
    else if (T > 0.64) c.biome = M > 0.56 ? 'jungle' : M < 0.4 ? 'desert' : 'savanna';
    else c.biome = M > 0.6 ? 'forest' : M > 0.47 ? 'meadow' : 'grass';
    if (c.h > 2.2 && c.biome !== 'snow' && nX(c.x * 0.2, c.z * 0.2) > 0.3) c.biome = 'rock';
  }

  // ── Côtes, plages, marais
  for (const c of grid.cells) {
    c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0);
  }
  for (const c of grid.cells) {
    if (c.h < 0) continue;
    if (c.coast && c.h < 0.3 && c.temp > 0.36 && c.biome !== 'rock') c.biome = 'beach';
    const marshN = nX(c.x * 0.09 + 40, c.z * 0.09) * 0.5 + 0.5;
    if (!c.coast && c.h < 0.4 && c.temp > 0.36 && c.temp < 0.7 && marshN > 0.72 && c.moist > 0.45) {
      c.biome = 'marsh'; c.h = -0.05;
    }
  }

  // ── Fonds marins : récifs au chaud, glace au froid
  for (const c of grid.cells) {
    if (c.h >= 0 || c.biome === 'marsh') continue;
    if (c.h > -0.65 && c.temp > 0.6 && nX(c.x * 0.3, c.z * 0.3) > 0.05) c.biome = 'reef';
    if (c.temp < 0.24 && rng() < 0.55) c.ice = true;
  }

  // ── Volcan : sur la terre la plus haute d'une zone tempérée/chaude
  let best = null, bestScore = -1;
  for (const c of grid.cells) {
    if (c.h < 0.5 || c.temp < 0.42 || c.temp > 0.8) continue;
    if (Math.hypot(c.x, c.z) > R * 0.6) continue;
    const s = c.e + rng() * 0.02;
    if (s > bestScore) { bestScore = s; best = c; }
  }
  grid.volcano = null;
  if (best && shape !== 'plaine') {
    const peak = Math.max(best.h, 3.1) + 0.8;
    for (const c of grid.within(best, 3)) {
      const dd = hexDistance(c, best);
      const target = dd === 0 ? peak - 0.55 : dd === 1 ? peak : dd === 2 ? peak - 0.84 : peak - 1.68;
      c.h = Math.max(c.h, Math.round(target / 0.28) * 0.28);
      c.biome = 'volcanic';
    }
    best.lava = true;
    // Coulée de lave : descend la pente sur quelques cases
    let cur = best.n[rng.int(0, 5)];
    for (let k = 0; k < 4 && cur; k++) {
      cur.lava = true; cur.biome = 'volcanic';
      const next = cur.n.filter(n => n && n.h >= 0 && !n.lava).sort((a, b) => a.h - b.h)[0];
      if (!next || next.h > cur.h) break;
      cur = next;
    }
    grid.volcano = best;
  }

  // Recalcule les côtes après toutes les modifications
  for (const c of grid.cells) c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0 && n.biome !== 'marsh');
  grid.seed = seed; grid.shape = shape;
  return grid;
}

/** Une cellule est « plate » si ses voisins terrestres ont presque la même hauteur. */
export function slopeOf(c) {
  let m = 0;
  for (const n of c.n) if (n && n.h >= 0) m = Math.max(m, Math.abs(n.h - c.h));
  return m;
}

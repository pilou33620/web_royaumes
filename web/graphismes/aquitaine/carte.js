// ─────────────────────────────────────────────────────────────
//  La carte de l'ancienne Aquitaine en hexagones (cases de 8 km), d'après la géographie de web_conquete : Gironde, Dordogne, Landes,
//  Lot-et-Garonne, Pyrénées-Atlantiques et leurs voisins ; océan, estuaire, bassin d'Arcachon, étangs, fleuves, Pyrénées.
//  Les données (donnees.js) se refont par outils/aquitaine.mjs.
// ─────────────────────────────────────────────────────────────
import { rectGrid, worldToHex } from '../engine/hex.js';
import { AQUITAINE as A } from './donnees.js';

/** Les villes de la carte : nom → [latitude, longitude]. */
export const VILLES_AQUITAINE = A.villes;

/** La grille de la carte (rectGrid : cellules h, biome, temp, moist, coast, lon, lat), ses fleuves dans grid.chains (pour Rivers.build). */
export function carteAquitaine() {
  const g = rectGrid(A.L, A.H, 'aquitaine');
  for (const c of g.cells) {
    c.h = parseInt(A.h[c.i], 36) * 0.14 - 1; c.biome = A.BIOMES[+A.b[c.i]]; c.temp = 0.45; c.moist = 0.55;
    c.lon = A.LON0 + c.x / (A.COS * A.ECH); c.lat = A.LAT1 - c.z / A.ECH;
  }
  for (const c of g.cells) c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0);
  g.chains = A.rivieres.map((ch, k) => Object.assign([...ch], { large: A.larges[k] })); // (large : Rivers élargit les grands fleuves)
  return g;
}

/** La case d'un lieu (latitude, longitude), ou null hors de la carte. */
export function caseAquitaine(grid, lat, lon) {
  const { q, r } = worldToHex((lon - A.LON0) * A.COS * A.ECH, (A.LAT1 - lat) * A.ECH);
  return grid.get(q, r) || null;
}

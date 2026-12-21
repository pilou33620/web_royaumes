// ─────────────────────────────────────────────────────────────
//  La carte de la France entière en hexagones (cases de 22 km) et de ses voisins : côtes, Corse, lacs, fleuves (Natural Earth),
//  relief des Alpes, Pyrénées, Massif central, Jura, Vosges ; grid pays : le pays de chaque case (théâtre d'Europe de web_conquete).
//  Les données (donnees.js) se refont par outils/france.mjs.
// ─────────────────────────────────────────────────────────────
import { rectGrid, worldToHex } from '../engine/hex.js';
import { FRANCE as A } from './donnees.js';

/** Les villes de la carte : nom → [latitude, longitude]. */
export const VILLES_FRANCE = A.villes;

/** La grille de la carte (rectGrid : cellules h, biome, temp, moist, coast, lon, lat, pays, paysage : b blé, o bocage, v vigne, m marais, f forêt, M montagne), ses fleuves dans grid.chains (pour Rivers.build). */
export function carteFrance() {
  const g = rectGrid(A.L, A.H, 'france');
  for (const c of g.cells) {
    c.h = parseInt(A.h[c.i], 36) * 0.14 - 1; c.biome = A.BIOMES[+A.b[c.i]]; c.temp = 0.45; c.moist = 0.55;
    c.paysage = A.paysage[c.i]; c.pays = A.pays.slice(2 * c.i, 2 * c.i + 2).replace('..', '') || null; c.lon = A.LON0 + c.x / (A.COS * A.ECH); c.lat = A.LAT1 - c.z / A.ECH;
  }
  for (const c of g.cells) c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0);
  g.chains = A.rivieres.map((ch, k) => Object.assign([...ch], { large: A.larges[k] })); // (large : Rivers élargit les grands fleuves)
  return g;
}

/** La case d'un lieu (latitude, longitude), ou null hors de la carte. */
export function caseFrance(grid, lat, lon) {
  const { q, r } = worldToHex((lon - A.LON0) * A.COS * A.ECH, (A.LAT1 - lat) * A.ECH);
  return grid.get(q, r) || null;
}

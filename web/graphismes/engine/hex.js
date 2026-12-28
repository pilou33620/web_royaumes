// ─────────────────────────────────────────────────────────────
//  Maths hexagonales — hexagones « pointe en haut », coordonnées axiales (q, r)
//  Taille = rayon circonscrit = 1 unité monde.
// ─────────────────────────────────────────────────────────────

export const SQRT3 = Math.sqrt(3);
export const HEX_SIZE = 1;
export const HEX_INNER = SQRT3 / 2; // rayon inscrit (centre → milieu d'arête)

/** Les 6 directions, dans l'ordre des arêtes : l'arête i (entre les coins i et i+1)
 *  fait face au voisin DIRS[i]. Angle monde de la direction i = 60°·i. */
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

export const key = (q, r) => q + ',' + r;

export function hexToWorld(q, r) {
  return { x: HEX_SIZE * SQRT3 * (q + r / 2), z: HEX_SIZE * 1.5 * r };
}

export function worldToHex(x, z) {
  const q = (SQRT3 / 3 * x - z / 3) / HEX_SIZE;
  const r = (2 / 3 * z) / HEX_SIZE;
  return hexRound(q, r);
}

export function hexRound(q, r) {
  let x = q, z = r, y = -x - z;
  let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
  const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  return { q: rx, r: rz };
}

export function hexDistance(a, b) {
  return (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
}

/** Coin i (0..5) d'un hexagone centré en (0,0), rayon s. Angle = 60°·i − 30°. */
export function corner(i, s = HEX_SIZE) {
  const a = Math.PI / 180 * (60 * i - 30);
  return [Math.cos(a) * s, Math.sin(a) * s];
}
export const CORNERS = [0, 1, 2, 3, 4, 5].map(i => corner(i, 1));

/** Grille hexagonale : stocke les cellules, gère voisins et recherche. */
export class HexGrid {
  constructor(radius) {
    this.radius = radius;
    this.cells = [];
    this.map = new Map();
    for (let q = -radius; q <= radius; q++) {
      const r1 = Math.max(-radius, -q - radius), r2 = Math.min(radius, -q + radius);
      for (let r = r1; r <= r2; r++) {
        const { x, z } = hexToWorld(q, r);
        const cell = { q, r, i: this.cells.length, x, z, h: 0, biome: 'grass' };
        this.cells.push(cell);
        this.map.set(key(q, r), cell);
      }
    }
    // Pré-calcul des voisins (null si hors carte)
    for (const c of this.cells) c.n = DIRS.map(([dq, dr]) => this.get(c.q + dq, c.r + dr) || null);
    this.extent = HEX_SIZE * SQRT3 * (radius + 1); // demi-largeur approximative
  }
  get(q, r) { return this.map.get(key(q, r)); }
  at(x, z) { const h = worldToHex(x, z); return this.get(h.q, h.r); }
  ring(center, rad) {
    const out = [];
    for (const c of this.cells) if (hexDistance(c, center) === rad) out.push(c);
    return out;
  }
  within(center, rad) {
    const out = [];
    for (let dq = -rad; dq <= rad; dq++)
      for (let dr = Math.max(-rad, -dq - rad); dr <= Math.min(rad, -dq + rad); dr++) {
        const c = this.get(center.q + dq, center.r + dr);
        if (c) out.push(c);
      }
    return out;
  }

  /** A* générique. passable(from,to) → coût (Infinity = bloqué). */
  path(start, goal, cost) {
    const open = new Map([[start.i, start]]);
    const g = new Map([[start.i, 0]]);
    const f = new Map([[start.i, hexDistance(start, goal)]]);
    const from = new Map();
    let guard = 0;
    while (open.size && guard++ < 20000) {
      let cur = null, best = Infinity;
      for (const c of open.values()) { const v = f.get(c.i); if (v < best) { best = v; cur = c; } }
      if (cur === goal) {
        const out = [cur];
        while (from.has(cur.i)) { cur = from.get(cur.i); out.unshift(cur); }
        return out;
      }
      open.delete(cur.i);
      for (const nb of cur.n) {
        if (!nb) continue;
        const step = cost(cur, nb);
        if (!isFinite(step)) continue;
        const ng = g.get(cur.i) + step;
        if (ng < (g.has(nb.i) ? g.get(nb.i) : Infinity)) {
          from.set(nb.i, cur); g.set(nb.i, ng);
          f.set(nb.i, ng + hexDistance(nb, goal));
          open.set(nb.i, nb);
        }
      }
    }
    return null;
  }
}

/** Grille rectangulaire de l × h cases en lignes décalées (les lignes impaires d'une demi-case vers +x), la case (0, 0) à
 *  l'origine : la cellule i est la case i = ligne × l + colonne (cartes des jeux). Mêmes méthodes que HexGrid ; cx, cz : le centre
 *  de la carte (le moteur s'y règle : eau, brouillard de guerre, nuages, horizon, caméra) ; chaque cellule a aussi col et row. */
export function rectGrid(l, h, seed = 'carte') {
  const g = Object.create(HexGrid.prototype);
  g.cells = []; g.map = new Map(); g.seed = seed; g.volcano = null;
  for (let row = 0; row < h; row++) for (let col = 0; col < l; col++) {
    const q = col - ((row - (row & 1)) >> 1), { x, z } = hexToWorld(q, row);
    const cell = { q, r: row, col, row, i: g.cells.length, x, z, h: 0, biome: 'grass', temp: 0.5, moist: 0.5 };
    g.cells.push(cell); g.map.set(key(q, row), cell);
  }
  for (const c of g.cells) c.n = DIRS.map(([dq, dr]) => g.get(c.q + dq, c.r + dr) || null);
  g.cx = SQRT3 * (l - 0.5) / 2; g.cz = 0.75 * (h - 1);
  g.extent = Math.max(SQRT3 * l, 1.5 * h) / 2 + 1.5;
  return g;
}

/** Deux cases de route voisines sont-elles reliées par une chaussée ? Oui si leur dénivelé le permet, sauf quand une troisième case de
 *  route, d'indice plus petit, les touche toutes les deux : on passe alors par elle (sans cela, trois cases voisines dessinent un petit
 *  triangle de bitume). La règle est symétrique et garde le réseau d'un seul tenant. */
export function routeLiee(a, b) {
  if (!b || !b.road || Math.abs(b.h - a.h) > 0.3) return false;
  const lim = Math.min(a.i, b.i);
  return !a.n.some(m => m && m.road && m.i < lim && m.n.includes(b) && Math.abs(m.h - a.h) <= 0.3 && Math.abs(m.h - b.h) <= 0.3);
}

/** Un viaduc sur la rivière de la case c : les axes k (du côté k au côté k + 3) dont les deux bouts sont de la terre où mener une route. */
export const axesPont = (c, fleuve = (v) => v.river) => [0, 1, 2].filter(k => [c.n[k], c.n[k + 3]].every(v => v && v.h >= 0 && v.h <= 0.5 && !v.mont && !fleuve(v) && v.owner === c.owner));
/** Celui de ces axes où arrivent le plus de routes (poids(k) : ce qu'il y a du côté k), -1 s'il n'y en a pas. */
export const axePont = (axes, poids) => axes.reduce((m, k) => (m < 0 || poids(k) + poids(k + 3) > poids(m) + poids(m + 3) ? k : m), -1);

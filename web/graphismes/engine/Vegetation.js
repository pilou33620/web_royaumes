// ─────────────────────────────────────────────────────────────
//  Végétation et décor naturel instanciés : arbres ronds, pins, cyprès, palmiers,
//  buissons, rochers, touffes d'herbe, fleurs, roseaux, nénuphars, blocs de glace.
//  Tout bouge au vent (shader) et se couvre de neige.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo } from './models.js';
import { makeRng } from './noise.js';
import { surfaceMaterial } from './shared.js';

const PALETTE = {
  temperate: [0x7fb23c, 0x94c23f, 0x6aa040, 0xb9c94a, 0x7fb23c, 0xf0a35c, 0xe98a5a, 0x5e9a3a],
  jungle: [0x4f8f3a, 0x5fa040, 0x3f7f3a, 0x6aa83e, 0xe0904a],
  pine: [0x2f5a3c, 0x3b6b48, 0x2a4f40, 0x456f4a],
  palm: [0x7aa83a, 0x8fb53f, 0x6e9a34, 0xa3b844],
  bush: [0x6f9c3c, 0x86a843, 0x9aa64a],
  dry: [0xb5a35a, 0xa99a52, 0xc4ad62],
  tuft: [0xa8c94c, 0xbdd052, 0x92bb46, 0xd2d65c, 0xb6c64a],
  flower: [0xb57ae0, 0xf07aa8, 0xffffff, 0xf2c94c, 0xe2504a],
  violet: [0x9a66d6, 0xb48ae8, 0x8455c4, 0xc79cf0, 0xa070e0],
  rock: [0xb0aaa2, 0x9d978f, 0xc2bcb2],
  rockDark: [0x4a4250, 0x5a5160, 0x3c3644],
  ice: [0xf4fbff, 0xdff3fb, 0xc8ecf6],
  wheat: [0xffd650, 0xffcc3e, 0xffe070, 0xf8c234],
  cypress: [0xb5c84a, 0xa6be44, 0xc2cf55],
  coral: [0xe8524a, 0xf2785a, 0xd6457a, 0xf29a3a, 0xb05ad0, 0xff8aa0],
  weed: [0x3f8f5a, 0x4fa060, 0x2f7a50],
  tulip: [0x8a4fd6, 0x9d62e6, 0x7440c0, 0xb07cf0],
};

/** Grosse touffe d'herbe stylisée : brins courbes, pied sombre, pointes claires (couleurs par sommet). */
function grassClump(blades = 6, h = 0.24, bend = 0.09, w = 0.05, seed = 1) {
  const rng = makeRng('touffe' + seed);
  const pos = [], nor = [], colr = [];
  const ts = [0, 0.4, 0.75, 1], ws = [1, 0.85, 0.55, 0];
  for (let b = 0; b < blades; b++) {
    const a = b / blades * Math.PI * 2 + rng() * 0.6, hh = h * (0.7 + rng() * 0.5), bb = bend * (0.6 + rng() * 0.8);
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const P = ts.map((t) => [dx * (0.015 + bb * t * t), hh * t, dz * (0.015 + bb * t * t)]);
    const vtx = (i, side) => [P[i][0] + px * w * ws[i] * side * 0.5, P[i][1], P[i][2] + pz * w * ws[i] * side * 0.5];
    const shade = (i) => 0.72 + ts[i] * 0.5;
    const n = [dx * 0.35, 0.94, dz * 0.35];
    const push = (v, i) => { pos.push(...v); nor.push(...n); const k = shade(i); colr.push(k, k, k * 0.92); };
    for (let i = 0; i < 3; i++) {
      const a0 = vtx(i, -1), a1 = vtx(i, 1), b0 = vtx(i + 1, -1), b1 = vtx(i + 1, 1);
      if (i < 2) { push(a0, i); push(a1, i); push(b1, i + 1); push(a0, i); push(b1, i + 1); push(b0, i + 1); }
      else { push(a0, i); push(a1, i); push(b0, i + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return g;
}

function kinds() {
  const trunk = (h, r = 0.03) => new Geo().cyl(r * 0.7, r, h, 5, 0x7a5236).build();
  const K = {};
  K.round = { crown: new Geo().ball(0.21, 0xffffff, { y: 0.36, sy: 1.05 }, 1).build(), trunk: trunk(0.24), sway: 0.05, shadow: true };
  K.cypress = { crown: new Geo().ball(0.12, 0xffffff, { y: 0.4, sy: 2.7 }, 1).build(), trunk: trunk(0.1), sway: 0.05, shadow: true };
  K.pine = { crown: new Geo().cone(0.16, 0.32, 8, 0xffffff, { y: 0.1 }).cone(0.135, 0.3, 8, 0xffffff, { y: 0.3 }).cone(0.105, 0.28, 8, 0xffffff, { y: 0.5 }).cone(0.07, 0.26, 8, 0xffffff, { y: 0.68 }).build(), trunk: trunk(0.14), sway: 0.03, shadow: true };
  // Palmier : tronc courbé + palmes retombantes
  const pt = new Geo();
  for (let k = 0; k < 4; k++) pt.cyl(0.018, 0.024, 0.15, 5, k % 2 ? 0x8a6a44 : 0x7a5a3a, { y: k * 0.14, x: k * k * 0.008, rz: -k * 0.08 });
  const pf = new Geo();
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2, L = 0.34;
    const tip = [Math.cos(a) * L, -0.1, Math.sin(a) * L], mid = [Math.cos(a) * L * 0.5, 0.04, Math.sin(a) * L * 0.5];
    const sx = -Math.sin(a) * 0.07, sz = Math.cos(a) * 0.07;
    pf.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, mid[0] + sx, mid[1], mid[2] + sz, ...tip, 0, 0, 0, ...tip, mid[0] - sx, mid[1], mid[2] - sz], 3)), 0xffffff);
  }
  pf.ball(0.035, 0x7a5a3a, {});
  K.palm = { crown: shift(pf.build(), 0.12, 0.6, 0), trunk: pt.build(), sway: 0.09, shadow: true, double: true };
  K.bush = { crown: new Geo().ball(0.12, 0xffffff, { y: 0.07, sy: 0.8 }).build(), sway: 0.03, shadow: true };
  K.rock = { crown: new Geo().add(new THREE.DodecahedronGeometry(0.12), 0xffffff, { y: 0.03, sy: 0.7 }).build(), shadow: true };
  K.tuft = { crown: grassClump(7, 0.24, 0.085, 0.085), sway: 0.22, swayBase: 0.0, double: true };
  // Blé : touffe d'épis dorés serrés (couleurs par sommet, teinte d'instance dorée)
  const wh = new Geo();
  for (let q = 0; q < 9; q++) {
    const a = q * 2.4, r = q ? 0.025 + (q % 3) * 0.018 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, hh = 0.17 + (q % 4) * 0.02;
    wh.cyl(0.003, 0.004, hh, 3, 0xd8b04c, { x, z });
    wh.add(new THREE.IcosahedronGeometry(0.024, 0), 0xffffff, { x: x * 1.15, y: hh + 0.012, z: z * 1.15, sy: 2.0, sx: 0.85 });
  }
  wh.add(new THREE.IcosahedronGeometry(0.06, 0), 0xf0c454, { y: 0.06, sy: 1.2 });
  K.wheat = { crown: wh.build(), sway: 0.1, swayBase: 0.05 };
  // Corail ramifié (sous l'eau, sur les récifs)
  const co = new Geo();
  for (let k = 0; k < 5; k++) { const a = k * 1.3; co.cyl(0.012, 0.022, 0.16 + (k % 2) * 0.06, 5, 0xffffff, { x: Math.cos(a) * 0.04, z: Math.sin(a) * 0.04, rz: Math.cos(a) * 0.5, rx: -Math.sin(a) * 0.5 }); co.ball(0.03, 0xffffff, { x: Math.cos(a) * 0.1, y: 0.17 + (k % 2) * 0.05, z: Math.sin(a) * 0.1 }); }
  co.ball(0.06, 0xffffff, { y: 0.03, sy: 0.6 });
  K.coral = { crown: co.build(), sway: 0.04, swayBase: 0.05 };
  // Nénuphar fleuri, massette, plante-pichet jaune (marais)
  const lf = new Geo().cyl(0.08, 0.08, 0.008, 7, 0x5f9e3a);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; lf.cone(0.022, 0.06, 4, k % 2 ? 0xf6a8d0 : 0xffffff, { x: Math.cos(a) * 0.022, y: 0.008, z: Math.sin(a) * 0.022, rz: Math.cos(a) * 0.6, rx: -Math.sin(a) * 0.6 }); }
  lf.ball(0.014, 0xffd84a, { y: 0.03 });
  K.lilyf = { crown: lf.build() };
  const ct = new Geo();
  for (let k = 0; k < 3; k++) { const x = (k - 1) * 0.035, hh = 0.32 + k * 0.05; ct.cyl(0.006, 0.008, hh, 3, 0x7a9a3a, { x, z: (k % 2) * 0.03 }); ct.cyl(0.018, 0.018, 0.07, 6, 0x7a4a2a, { x, y: hh - 0.08, z: (k % 2) * 0.03 }); }
  K.cattail = { crown: ct.build(), sway: 0.1, swayBase: 0.0 };
  const pi = new Geo();
  for (let k = 0; k < 3; k++) { const a = k * 2.1; pi.lathe([[0.012, 0], [0.018, 0.12], [0.026, 0.24], [0.045, 0.3], [0.04, 0.31]], 7, (x, y) => (y > 0.26 ? 0xd8e05a : 0xb8c83a), { x: Math.cos(a) * 0.04, z: Math.sin(a) * 0.04, rz: Math.cos(a) * 0.2, rx: -Math.sin(a) * 0.2 }); }
  K.pitcher = { crown: pi.build(), sway: 0.06, swayBase: 0.05 };
  // Tulipe violette
  const tu = new Geo();
  tu.cyl(0.006, 0.008, 0.12, 3, 0x5f9a3a);
  tu.lathe([[0.0, 0], [0.03, 0.01], [0.042, 0.05], [0.036, 0.09], [0.028, 0.095]], 6, 0xffffff, { y: 0.11 });
  tu.add(fromTrisV([[0, 0.02, 0], [0.06, 0.08, 0.01], [0.01, 0.1, 0.0]]), 0x6aa040, {});
  K.tulip = { crown: tu.build(), sway: 0.08, swayBase: 0.02, double: true };
  K.flower = { crown: new Geo().ball(0.025, 0xffffff, { y: 0.05 }).build() };
  // Buisson à fleurs rouges (couleurs dans la géométrie, teinte d'instance blanche)
  const fb = new Geo().ball(0.13, 0x5c9a3a, { y: 0.09, sy: 0.85 });
  for (let k = 0; k < 9; k++) { const a = k * 2.4, h = 0.05 + (k % 3) * 0.04; fb.ball(0.028, k % 4 ? 0xe23a4a : 0xff7a8a, { x: Math.cos(a) * 0.11, y: h + 0.04, z: Math.sin(a) * 0.11 }); }
  K.fbush = { crown: fb.build(), sway: 0.03, shadow: true };
  const reed = new Geo();
  for (let k = 0; k < 3; k++) reed.cone(0.012, 0.28 + k * 0.05, 4, 0xffffff, { x: (k - 1) * 0.03, z: (k % 2) * 0.03 });
  K.reed = { crown: reed.build(), sway: 0.15, swayBase: 0.0 };
  K.lily = { crown: new Geo().cyl(0.08, 0.08, 0.008, 7, 0xffffff).build() };
  K.ice = { crown: new Geo().ball(0.26, 0xffffff, { y: 0.0, sy: 0.4 }).build(), shadow: true };
  return K;
}
function shift(g, x, y, z) { g.translate(x, y, z); return g; }
function fromTrisV(list) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); return g; }

// ── Saisons : la couleur et la taille du feuillage d'une plante (feuillus, buissons, herbes, fleurs ; les conifères ne changent pas)
const AUTOMNE = [0xd9822b, 0xc9a13a, 0xb5562a, 0xe0b040, 0x9a6a2a, 0x7fa03a];
const PRINTEMPS = [0xa8d860, 0x9fd35a, 0xb5e070, 0xf2b5cf, 0xffffff];
const FEUILLUS = new Set(['round', 'bush', 'fbush']), FLEURS = new Set(['tulip', 'lilyf', 'flower']);
const pseudo = (it) => { const v = Math.sin(it.dx * 127.1 + it.dz * 311.7 + it.s * 74.7) * 43758.5453; return v - Math.floor(v); };
function saisonne(kind, it, s) {
  if (s === 2) return [it.color, 1];
  const h = pseudo(it);
  if (FLEURS.has(kind)) return [it.color, s === 1 ? 1.15 : s === 3 ? 0.5 : 0];   // fanées l'hiver, rares à l'automne
  if (kind === 'tuft' || kind === 'reed') return [s === 0 ? 0xb5a878 : s === 3 ? 0xc4ad62 : 0xb8e060, s === 0 ? 0.7 : 1];
  if (!FEUILLUS.has(kind)) return [it.color, 1];
  if (s === 0) return [0x8a7a66, 0.45];   // branches nues
  if (s === 3) return [AUTOMNE[Math.floor(h * AUTOMNE.length)], 1];
  return [h < 0.18 ? PRINTEMPS[3 + (h < 0.07 ? 1 : 0)] : PRINTEMPS[Math.floor(h * 3)], 1];   // quelques arbres en fleurs
}

export class Vegetation {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'vegetation';
    engine.scene.add(this.group);
    this.K = kinds();
    this.items = [];
    this.meshes = {};
    this.trunkMat = surfaceMaterial({ snow: false });
    this.scale = 1; // facteur de taille de toute la végétation (un jeu aux bâtiments plus petits la réduit)
    this.season = 2; // 0 hiver (feuillus nus, fleurs fanées), 1 printemps (vert tendre, arbres en fleurs), 2 été, 3 automne (feuillages roux)
  }

  clear() { this.items = []; }
  clearCell(cell) { this.items = this.items.filter(it => it.cell !== cell); }

  /** La saison (0 hiver … 3 automne) : couleurs et feuillages changent, sans replanter. */
  setSeason(s) { if (s === this.season) return; this.season = s; this.rebuild(); }

  add(kind, cell, dx, dz, s, ry, color) { this.items.push({ kind, cell, dx, dz, s, ry, color }); }

  /** Remplit une cellule selon son biome. */
  populateCell(c, rng) {
    // Champ de blé : rangées d'épis sur la parcelle
    if (c.building?.type === 'champ') {
      const rot = c.building.rot;
      const sp = 0.115 / Math.sqrt(Math.max(0.4, this.e.q?.grass ?? 1));
      for (let r = -8; r <= 8; r++) for (let k = -9; k <= 9; k++) {
        const lx = k * sp + (r % 2 ? sp / 2 : 0), lz = r * sp * 0.9;
        if (Math.abs(lz) > 0.72 || Math.abs(lx) > 0.84 - Math.abs(lz) * 0.577 - 0.06) continue;
        const x = lx * Math.cos(rot) + lz * Math.sin(rot), z = -lx * Math.sin(rot) + lz * Math.cos(rot);
        this.add('wheat', c, x + (rng() - 0.5) * 0.04, z + (rng() - 0.5) * 0.04, 0.95 + rng() * 0.4, rng() * 6.28, rng.pick(PALETTE.wheat));
      }
      return;
    }
    if (c.building || c.road || c.rail || c.lava || c.reserve) return;
    const spots = [];
    const spot = (minD = 0.24, maxR = 0.72) => {
      for (let t = 0; t < 16; t++) {
        const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * maxR;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (spots.every(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 > minD * minD)) { spots.push([x, z]); return [x, z]; }
      }
      return null;
    };
    const dens = this.e.q?.grass ?? 1;
    const put = (kind, pal, n, sMin = 0.8, sMax = 1.25, minD) => {
      if (kind === 'tuft') n = Math.round(n * 1.6 * dens);
      for (let i = 0; i < n; i++) { const p = spot(minD); if (p) this.add(kind, c, p[0], p[1], sMin + rng() * (sMax - sMin), rng() * 6.28, rng.pick(pal)); }
    };
    const N = (a, b) => rng.int(a, b);
    switch (c.biome) {
      case 'forest': put('round', PALETTE.temperate, N(4, 6)); if (rng() < 0.4) put('pine', PALETTE.pine, N(1, 2)); if (rng() < 0.3) put('cypress', PALETTE.cypress, 1); put('tuft', PALETTE.tuft, N(2, 4), 1, 1.5, 0.1); break;
      case 'meadow': if (rng() < 0.3) put('tulip', PALETTE.tulip, N(6, 12), 1, 1.6, 0.1); if (rng() < 0.2) put('fbush', [0xffffff], N(1, 2)); if (rng() < 0.55) put('round', PALETTE.temperate, N(1, 3)); put('tuft', PALETTE.tuft, N(5, 9), 1, 1.7, 0.11); put('flower', PALETTE.flower, N(1, 4), 0.8, 1.3, 0.1); if (rng() < 0.2) put('bush', PALETTE.bush, 1); break;
      case 'grass': if (rng() < 0.12) put('tulip', PALETTE.tulip, N(4, 9), 1, 1.5, 0.1); if (rng() < 0.12) put('fbush', [0xffffff], 1); if (rng() < 0.3) put('round', PALETTE.temperate, N(1, 2)); if (rng() < 0.15) put('cypress', PALETTE.cypress, 1); if (rng() < 0.4) put('bush', PALETTE.bush, N(1, 2)); put('tuft', PALETTE.tuft, N(4, 8), 1, 1.7, 0.11); if (rng() < 0.3) put('flower', PALETTE.flower, N(1, 3), 0.8, 1.2, 0.1); break;
      case 'jungle': if (rng() < 0.25) put('fbush', [0xffffff], N(1, 2)); put('palm', PALETTE.palm, N(3, 5), 0.9, 1.4); put('round', PALETTE.jungle, N(1, 3), 0.9, 1.3); put('bush', PALETTE.jungle, N(0, 2)); put('tuft', PALETTE.tuft, N(2, 5), 1.2, 1.8, 0.1); break;
      case 'savanna': if (rng() < 0.35) put('palm', PALETTE.palm, 1, 0.9, 1.2); if (rng() < 0.3) put('bush', PALETTE.dry, 1); put('tuft', PALETTE.dry, N(3, 6), 1, 1.7, 0.11); break;
      case 'desert': if (rng() < 0.3) put('rock', PALETTE.rock, N(1, 2), 0.6, 1.4); if (rng() < 0.15) put('bush', PALETTE.dry, 1, 0.6, 0.9); if (rng() < 0.12) put('palm', PALETTE.palm, 1, 0.8, 1); break;
      case 'beach': if (c.temp > 0.5 && rng() < 0.3) put('palm', PALETTE.palm, 1, 0.9, 1.2); if (rng() < 0.3) put('tuft', PALETTE.dry, N(1, 2), 0.8, 1.1, 0.12); break;
      case 'tundra': put('pine', PALETTE.pine, N(3, 6), 0.8, 1.35); if (rng() < 0.3) put('rock', PALETTE.rock, 1); put('tuft', PALETTE.dry, N(0, 2), 0.8, 1.1, 0.12); break;
      case 'snow': if (rng() < 0.35) put('pine', PALETTE.pine, N(1, 3), 0.7, 1.2); if (rng() < 0.15) put('rock', PALETTE.rock, 1); break;
      case 'rock': put('rock', PALETTE.rock, N(1, 3), 0.7, 1.6); if (rng() < 0.45) put('pine', PALETTE.pine, N(1, 2)); if (rng() < 0.4) put('bush', PALETTE.bush, 1); break;
      case 'volcanic': if (rng() < 0.6) put('rock', PALETTE.rockDark, N(1, 3), 0.7, 1.5); break;
      case 'swamp': put('reed', PALETTE.dry.concat(PALETTE.tuft), N(2, 4), 0.8, 1.3, 0.14); put('cattail', [0xffffff], N(1, 2), 0.8, 1.2, 0.16); put('tuft', PALETTE.tuft, N(2, 4), 1, 1.4, 0.1); if (rng() < 0.4) put('bush', PALETTE.bush, 1); break;
      case 'marsh': put('lily', [0x5f9e3a, 0x77b043, 0x4f8f3a], N(2, 4), 0.6, 1.3, 0.16); if (rng() < 0.5) put('lilyf', [0xffffff], N(1, 2), 0.8, 1.2, 0.16); put('reed', PALETTE.dry.concat(PALETTE.tuft), N(1, 3), 0.8, 1.3, 0.14); if (rng() < 0.5) put('cattail', [0xffffff], 1, 0.9, 1.2); if (rng() < 0.35) put('pitcher', [0xffffff], 1, 0.9, 1.3); break;
      case 'reef': put('coral', PALETTE.coral, N(4, 7), 1.0, 1.7, 0.2); if (rng() < 0.4) put('reed', PALETTE.weed, N(1, 3), 0.8, 1.3, 0.14); break;
      case 'shallow': if (rng() < 0.25) put('reed', PALETTE.weed, N(1, 3), 0.8, 1.2, 0.14); if (c.temp > 0.55 && rng() < 0.2) put('coral', PALETTE.coral, N(1, 2), 0.6, 1.1); break;
    }
    if (c.ice) { put('ice', PALETTE.ice, N(1, 3), 0.6, 1.4, 0.4); }
  }

  populate(grid, seed = 'veg') {
    const rng = makeRng(seed + ':veg');
    this.clear();
    for (const c of grid.cells) this.populateCell(c, rng);
    this.rebuild();
  }

  rebuild() {
    const by = {};
    for (const it of this.items) (by[it.kind] ||= []).push(it);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    for (const kind of Object.keys(this.K)) {
      const list = by[kind] || [];
      const k = this.K[kind];
      let ms = this.meshes[kind];
      if (!ms || ms.cap < list.length) {
        if (ms) { this.group.remove(ms.crown); ms.trunk && this.group.remove(ms.trunk); }
        const cap = Math.max(16, Math.ceil(list.length * 1.3));
        const mat = surfaceMaterial({ snow: !['lily', 'lilyf', 'ice', 'coral'].includes(kind), sway: k.sway || 0, swayBase: k.swayBase ?? 0.12 });
        if (k.double) mat.side = THREE.DoubleSide;
        mat.vertexColors = true;
        if (kind === 'wheat') { mat.emissive = new THREE.Color(0x4a3200); mat.roughness = 0.75; } // blé lumineux, comme éclairé par transparence
        const crown = new THREE.InstancedMesh(k.crown, mat, cap);
        if (kind === 'wheat') crown.userData.noAO = true;
        crown.castShadow = !!k.shadow; crown.receiveShadow = true;
        crown.frustumCulled = false;
        let trunk = null;
        if (k.trunk) { trunk = new THREE.InstancedMesh(k.trunk, this.trunkMat, cap); trunk.castShadow = true; trunk.receiveShadow = true; trunk.frustumCulled = false; this.group.add(trunk); }
        this.group.add(crown);
        ms = this.meshes[kind] = { crown, trunk, cap };
      }
      list.forEach((it, i) => {
        const c = it.cell;
        const y = (kind === 'lily' || kind === 'lilyf' || kind === 'ice') ? 0.005 : (c.h < 0 && (kind === 'reed' || kind === 'cattail' || kind === 'pitcher') && c.biome === 'marsh') ? -0.04 : c.h;
        p.set(c.x + it.dx, y, c.z + it.dz);
        q.setFromAxisAngle(up, it.ry);
        // Coraux toujours sous la surface
        const [hex, k] = saisonne(kind, it, this.season);
        sc.setScalar((kind === 'coral' && c.h < 0 ? Math.min(it.s, Math.max(0.35, (-c.h - 0.06) / 0.3)) : it.s) * this.scale);
        m4.compose(p, q, sc);
        if (ms.trunk) ms.trunk.setMatrixAt(i, m4);
        if (k !== 1) { sc.multiplyScalar(k); m4.compose(p, q, sc); }
        ms.crown.setMatrixAt(i, m4);
        ms.crown.setColorAt(i, col.setHex(hex));
      });
      ms.crown.count = list.length;
      ms.crown.instanceMatrix.needsUpdate = true;
      if (ms.crown.instanceColor) ms.crown.instanceColor.needsUpdate = true;
      if (ms.trunk) { ms.trunk.count = list.length; ms.trunk.instanceMatrix.needsUpdate = true; }
    }
  }
}

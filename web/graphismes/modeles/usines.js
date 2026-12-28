// ─────────────────────────────────────────────────────────────
//  Les quartiers qui changent de vie (règles : src/ville/friches.js et littoral.js) : la vieille usine de brique devenue lofts, salle de concert ou musée,
//  avec ses murs, ses toits en dents de scie et sa cheminée ; et le marais qui remplace un quartier laissé à la mer. Leurs types au catalogue du moteur :
//  moderne_q_usine_<id> et moderne_q_marais. Le niveau du quartier (1 à 3) ajoute des bâtiments autour.
// ─────────────────────────────────────────────────────────────
import { CATALOG } from '../engine/Buildings.js';
import { MODELS } from '../engine/models.js';
import '../engine/Quartiers.js'; // (les quartiers, inscrits avant)
import { USINES } from '../ville/friches.js';
import { TYPES } from '../ville/donnees.js';
import { createPlan, disque, rect, Y } from './quartiers/villes_plan.js';
import { STYLES, fen4 } from './quartiers/villes_lieux.js';
import { foule } from './merveilles.js';

for (const id in USINES) { const t = `moderne_q_usine_${id}`; CATALOG[t] = { ...CATALOG[`moderne_q_${USINES[id].type}`], name: USINES[id].nom, quartier: `usine_${id}`, specialites: [] }; MODELS[t] = MODELS.moderne_q_industrie; } // (sans src/modeles, et à l'abandon : l'usine)
CATALOG.moderne_q_marais = { ...CATALOG.moderne_q_reserve, name: TYPES.marais.nom, quartier: 'marais', nu: true, traverse: false, liens: false }; MODELS.moderne_q_marais = MODELS.moderne_q_reserve;

const BRIQUE = 0xb8553c, SOMBRE = 0x9c4632, PIERRE = 0xecdcc0, ZINC = 0x6c7884, VERRE = 0x9cc6da, ACIER = 0x3c4450, CREME = 0xf4efe4;
/** Une halle de brique de w × d : pilastres, grandes baies cintrées, toit en dents de scie vitré au nord ; n dents. */
function halle(T, w, d, h, n, col = BRIQUE) {
  T.box(w, h, d, col); T.box(w + 0.008, 0.012, d + 0.008, SOMBRE); T.box(w + 0.01, 0.006, d + 0.01, PIERRE, { y: h - 0.004 });
  const c = Math.max(3, Math.round(w / 0.062)), p = w / c; fen4(T, w, h, d, c * 2, 2, 0.004, 0xbfe0ee);
  for (let i = 0; i <= c; i++) for (const s of [-1, 1]) T.box(0.009, h + 0.004, 0.007, SOMBRE, { x: -w / 2 + i * p, z: s * (d / 2 + 0.002) });
  const q = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * q; T.box(0.004, 0.034, d - 0.01, VERRE, { x: x - q * 0.42, y: h }, 'winWarm'); for (let k = 0; k < 5; k++) T.box(q * 0.17, 0.034 - k * 0.0062, d - 0.004, k % 2 ? ZINC : 0x76828e, { x: x - q * 0.33 + k * q * 0.165, y: h }); }
}
/** La cheminée, cerclée de fer, sur son socle ; nom : la bande peinte qui dit ce que l'usine est devenue. */
function cheminee(T, h, bande) { T.box(0.066, 0.04, 0.066, SOMBRE); T.cyl(0.017, 0.028, h, 14, BRIQUE, { y: 0.04 }); for (const k of [0.3, 0.55, 0.8]) T.cyl(0.0285 - 0.011 * k, 0.0292 - 0.011 * k, 0.004, 14, ACIER, { y: 0.04 + h * k }); T.cyl(0.0205, 0.0212, h * 0.14, 14, bande, { y: 0.04 + h * 0.62 }); T.cyl(0.022, 0.019, 0.012, 14, PIERRE, { y: 0.034 + h }); }
/** Un château d'eau de tôle sur ses quatre pieds. */
const cuve = (T) => { for (const a of [-1, 1]) for (const b of [-1, 1]) T.rod(a * 0.026, 0, b * 0.026, a * 0.018, 0.12, b * 0.018, 0.0028, 0.0028, ACIER); T.cyl(0.032, 0.032, 0.044, 14, 0x8a5a44, { y: 0.12 }); T.cone(0.036, 0.018, 14, ZINC, { y: 0.164 }); };
const brique = { ...STYLES.brique, h: [0.07, 0.092] }, jeune = { ...STYLES.moderne, h: [0.1, 0.15] };

/** Les rues autour de l'usine : une seule rangée de maisons, sur un côté de plus à chaque niveau (cotes : les côtés, dans l'ordre où ils se bâtissent) ; ailleurs, des arbres. */
const autour = (v, n, cotes, arbres) => { const L = cotes.slice(0, [1, 3, 4][n - 1]); v.remplir((x, z) => { const r = Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866), k = Math.round(Math.atan2(z, x) / (Math.PI / 3) + 6) % 6; return r < 0.55 || !L.includes(k) ? null : n > 2 && k === L[0] ? 'moderne' : 'brique'; }, { moderne: jeune, brique }, { arbres }); };

const DESSINS = {
  /** Les lofts : la halle habitée (balcons, terrasses vertes sur le toit), une cour plantée, puis des ateliers et des immeubles autour. */
  lofts(v, n) {
    v.sol(rect(0.02, 0.17, 0.62, 0.16), 0x84b458, { h: 0.005 }); const J = v.T(0.02, 0.17); J.box(0.6, 0.0066, 0.018, 0xe8dcc0); J.box(0.018, 0.0066, 0.15, 0xe8dcc0); for (const x of [-0.24, -0.14, 0.12, 0.22]) for (const z of [-0.045, 0.045]) J.miniTree(x, z, 0.62, z > 0 ? 0x6f9c3c : 0x86b04a);
    v.lieu('Halle', (T) => { halle(T, 0.62, 0.2, 0.115, 7); for (let i = 0; i < 9; i++) { const x = -0.27 + i * 0.0675; for (const y of [0.03, 0.074]) { T.box(0.036, 0.004, 0.02, ACIER, { x, y, z: 0.112 }); T.box(0.036, 0.012, 0.002, 0x59636e, { x, y: y + 0.003, z: 0.121 }); if ((i + (y > 0.05)) % 3 === 0) T.box(0.022, 0.009, 0.007, 0x6fa648, { x, y: y + 0.004, z: 0.115 }, 'foliage'); } }
      T.box(0.15, 0.052, 0.13, CREME, { x: 0.2, y: 0.115 }); T.box(0.154, 0.03, 0.134, VERRE, { x: 0.2, y: 0.126 }, 'winWarm'); T.box(0.16, 0.005, 0.14, 0xffffff, { x: 0.2, y: 0.167 }); T.box(0.13, 0.005, 0.11, 0x7db04c, { x: 0.2, y: 0.172 }); for (const x of [0.16, 0.2, 0.24]) T.ball(0.012, 0x5f8f3c, { x, y: 0.184, z: 0.02, detail: 0 }, 'foliage'); }, 0, -0.06, 0, 1, 0.63, 0.25);
    v.lieu('Cheminée', (T) => cheminee(T, 0.34, 0xf2e3c4), -0.42, -0.02, 0, 1, 0.045); v.lieu('Cuve', cuve, 0.42, -0.02, 0, 1, 0.045); foule(v, 12, -0.26, 0.28, 0.12, 0.22);
    autour(v, n, [4, 5, 1, 2], 70);
  },
  /** La salle de concert : l'enseigne au néon sur la halle, la file d'attente, la scène de plein air et les camions-restaurants. */
  concert(v, n) {
    v.sol(rect(0, 0.24, 0.72, 0.3), 0x8d8a92, { h: 0.004 }); foule(v, 16 + n * 14, -0.3, 0.12, 0.12, 0.34);
    v.lieu('Salle', (T) => { halle(T, 0.54, 0.26, 0.13, 6, 0xa84a36); T.box(0.24, 0.115, 0.03, 0x2c2f3a, { z: 0.144 }); T.box(0.2, 0.034, 0.008, VERRE, { y: 0.004, z: 0.162 }, 'winWarm'); T.box(0.27, 0.012, 0.062, 0x3c4050, { y: 0.046, z: 0.168 }); for (let i = 0; i < 11; i++) T.ball(0.0045, 0xffe2a0, { x: -0.125 + i * 0.025, y: 0.045, z: 0.198, detail: 0 }, 'neonGold');
      for (const [x, y, w, h] of [[-0.075, 0.066, 0.006, 0.036], [-0.057, 0.066, 0.036, 0.006], [-0.02, 0.066, 0.006, 0.036], [0.0, 0.066, 0.006, 0.036], [-0.01, 0.096, 0.026, 0.006], [0.03, 0.066, 0.006, 0.036], [0.048, 0.096, 0.036, 0.006], [0.085, 0.066, 0.006, 0.036]]) T.box(w, h, 0.006, 0xff7ab8, { x, y, z: 0.162 }, 'neonRed'); T.box(0.236, 0.004, 0.006, 0x7ae0ff, { y: 0.11, z: 0.161 }, 'neonCyan'); T.box(0.236, 0.004, 0.006, 0x7ae0ff, { y: 0.06, z: 0.161 }, 'neonCyan');
      for (const [s, c] of [[-1, 0xe8b83a], [1, 0x3fa0b8]]) for (const k of [0.17, 0.225]) T.box(0.038, 0.074, 0.003, k > 0.2 ? c : 0xd8443a, { x: s * k, y: 0.03, z: 0.137 }); }, 0, -0.12, 0, 1, 0.55, 0.35);
    v.lieu('Cheminée', (T) => cheminee(T, 0.36, 0xff9ac8), 0.36, -0.12, 0, 1, 0.045);
    v.lieu('Scène', (T) => { T.box(0.18, 0.014, 0.1, 0x3a3c46); for (const x of [-0.085, 0.085]) for (const z of [-0.045, 0.045]) T.box(0.006, 0.09, 0.006, 0xb8bec6, { x, z }, 'metal'); T.box(0.19, 0.008, 0.11, 0x54308a, { y: 0.09 }); T.box(0.16, 0.05, 0.004, 0x7a5ad0, { y: 0.026, z: 0.04 }, 'neonViolet'); for (const x of [-0.075, 0.075]) T.box(0.018, 0.044, 0.018, 0x202228, { x, y: 0.014, z: -0.036 }); for (const x of [-0.03, 0, 0.03]) { T.cyl(0.004, 0.005, 0.018, 5, [0xf2c94c, 0xd8433a, 0x4fa8d8][(x > 0) + (x >= 0)], { x, y: 0.014 }); T.ball(0.004, 0xf0c8a0, { x, y: 0.036, detail: 0 }); } }, 0.24, 0.3, Math.PI * 1.15, 1, 0.2, 0.13);
    [[-0.3, 0.32, 0xf2c94c], [-0.19, 0.36, 0x59b09a], [-0.08, 0.38, 0xe06a4a]].slice(0, n).forEach(([x, z, c], i) => v.lieu('Camion ' + i, (T) => { T.box(0.058, 0.026, 0.026, c, { y: 0.006 }); T.box(0.014, 0.018, 0.024, CREME, { x: 0.034, y: 0.006 }); T.box(0.04, 0.003, 0.018, CREME, { y: 0.026, z: -0.02 }); for (const a of [-0.018, 0.03]) T.box(0.01, 0.01, 0.028, 0x2c2c30, { x: a }); }, x, z, 0.1, 1, 0.08, 0.05));
    autour(v, n, [5, 4, 2, 1], 60);
  },
  /** Le musée de l'industrie : une galerie de verre entre deux halles, une vieille locomotive et une roue d'engrenage devant. */
  musee(v, n) {
    v.sol(rect(0, 0.24, 0.66, 0.2), 0xe6dcc6, { h: 0.004 }); v.sol(rect(-0.2, 0.26, 0.2, 0.11), 0x84b458, { h: 0.007, garde: false }); v.sol(rect(0.2, 0.26, 0.2, 0.11), 0x84b458, { h: 0.007, garde: false }); foule(v, 14 + n * 8, -0.08, 0.08, 0.13, 0.33);
    v.lieu('Halles', (T) => { const U = (x) => Object.fromEntries(['box', 'cyl', 'windows'].map((k) => [k, (...a) => { const i = a.findIndex((q) => q && typeof q === 'object'); if (i < 0) a.push({ x }); else a[i] = { ...a[i], x: (a[i].x || 0) + x }; return T[k](...a); }])); for (const s of [-1, 1]) halle(U(s * 0.21), 0.22, 0.28, 0.11, 3);
      T.box(0.2, 0.12, 0.25, 0xaed4e4, {}, 'winWarm'); for (let i = 0; i < 6; i++) T.box(0.005, 0.125, 0.256, CREME, { x: -0.1 + i * 0.04 }); T.gable(0.206, 0.05, 0.256, 0x9ccade, { y: 0.122 }); for (let k = 0; k < 6; k++) T.box(0.21, 0.004, 0.005, CREME, { y: 0.122, z: -0.125 + k * 0.05 }); for (const [x, c] of [[-0.27, 0xc8432f], [-0.15, 0x2f5fa8], [0.15, 0xe0a832], [0.27, 0x2f8a6a]]) T.box(0.028, 0.076, 0.003, c, { x, y: 0.024, z: 0.147 }); }, 0, -0.06, 0, 1, 0.66, 0.31);
    v.lieu('Cheminée', (T) => cheminee(T, 0.36, 0xe6b84a), -0.42, -0.06, 0, 1, 0.045);
    v.lieu('Locomotive', (T) => { T.box(0.14, 0.004, 0.034, 0x8a7a66); for (const z of [-0.011, 0.011]) T.box(0.14, 0.004, 0.003, 0x9aa2aa, { y: 0.004, z }, 'metal'); T.rod(-0.044, 0.03, 0, 0.034, 0.03, 0, 0.0145, 0.0145, 0x2f3a34, { seg: 12 }); T.box(0.034, 0.036, 0.034, 0x9a2f26, { x: 0.044, y: 0.014 }); T.box(0.04, 0.004, 0.038, 0x2a2c30, { x: 0.044, y: 0.05 }); T.cyl(0.0055, 0.004, 0.024, 8, 0x2a2c30, { x: -0.034, y: 0.042 }); T.ball(0.006, 0xe0b04a, { x: -0.006, y: 0.044, detail: 1 }, 'metal'); for (const x of [-0.032, -0.008, 0.016, 0.044]) for (const z of [-1, 1]) T.cyl(0.0095, 0.0095, 0.004, 10, 0xb8392e, { x, y: 0.012, z: z * 0.016, rx: Math.PI / 2 }); }, -0.2, 0.26, 0, 1.15, 0.15, 0.05);
    v.lieu('Engrenage', (T) => { T.box(0.05, 0.014, 0.03, 0xcfc6b2); T.cyl(0.036, 0.036, 0.012, 18, 0xa8763c, { y: 0.054, rx: Math.PI / 2 }, 'metal'); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; T.box(0.012, 0.012, 0.012, 0xa8763c, { x: Math.cos(a) * 0.039, y: 0.048 + Math.sin(a) * 0.039, z: 0, rz: a }, 'metal'); } T.cyl(0.013, 0.013, 0.015, 12, 0x5a4a38, { y: 0.054, rx: Math.PI / 2 }); }, 0.2, 0.26, 0, 1.1, 0.055);
    autour(v, n, [4, 5, 2, 1], 64);
  },
};
/** Le marais : des mares et des roseaux, un ponton, une barque, et les murs du quartier que l'eau a gardés. */
function marais(v) {
  const r = v.rng, mares = [[-0.3, -0.26, 0.23], [0.24, -0.24, 0.27], [-0.14, 0.26, 0.29], [0.38, 0.24, 0.2], [-0.5, 0.06, 0.14]];
  for (const [e, h, c] of [[1, -0.0235, 0xb9b878], [0.93, -0.0205, 0x93ad56], [0.6, -0.0188, 0x86a44c]]) v.sol(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, d = (0.7 + 0.055 * Math.sin(i * 1.9) + 0.03 * Math.cos(i * 3.1)) * e; return [Math.cos(a) * d, Math.sin(a) * d]; }), c, { h, garde: false }); // (l'herbe gagne sur le sable, sans bord droit)
  for (const [x, z, k] of mares) { const P = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * Math.PI * 2; return [x + Math.cos(a) * k * (0.94 + 0.1 * Math.sin(i * 2.4)), z + Math.sin(a) * k * 0.86]; }), G = ([a, b], e) => [x + (a - x) * e, z + (b - z) * e]; v.sol(P.map((p) => G(p, 1.12)), 0x9a9a62, { h: -0.016, garde: false }); v.sol(P, 0x3a7f92, { h: -0.0125, garde: false }); v.sol(P.map((p) => G(p, 0.7)), 0x2f7088, { h: -0.0118, garde: false }); }
  const T = v.T(0, 0, 0, 1, 0.008), dansMare = (x, z, e = 1) => mares.some(([a, b, k]) => Math.hypot(x - a, (z - b) / 0.86) < k * e);
  for (let i = 0; i < 420; i++) { const [a, b, k] = mares[i % 5], t = r() * 6.283, e = 0.86 + r() * 0.34, x = a + Math.cos(t) * k * e, z = b + Math.sin(t) * k * e * 0.86; if (Math.hypot(x, z) > 0.72 || dansMare(x, z, 0.8)) continue; const h = r.range(0.028, 0.06); T.cone(0.005, h, 4, r.pick([0x8aa84a, 0x9ab456, 0x748f3e, 0xb0a85a]), { x, z }); if (i % 4 === 0) T.cyl(0.0028, 0.0028, 0.012, 5, 0x7a5236, { x: x + 0.005, y: h * 0.9, z }); }
  for (let i = 0; i < 16; i++) { const [a, b, k] = mares[i % 4], t = r() * 6.283; T.cyl(0.013, 0.013, 0.0016, 8, 0x74ac4a, { x: a + Math.cos(t) * k * 0.45, y: 0.0075, z: b + Math.sin(t) * k * 0.4 }); if (i % 3 === 0) T.ball(0.005, 0xf6c6da, { x: a + Math.cos(t) * k * 0.45, y: 0.011, z: b + Math.sin(t) * k * 0.4, detail: 0 }); }
  const mur = (x, z, ry, w, h) => { const U = v.T(x, z, ry, 1, 0.004); U.box(w, h, 0.012, 0xd8c8ae); U.box(w * 0.5, h * 0.5, 0.0125, 0xcabaa0, { x: -w * 0.25, y: h }); U.box(0.012, h * 1.2, w * 0.7, 0xc8b89c, { x: -w / 2, z: w * 0.35 }); U.box(w * 0.2, h * 0.4, 0.0135, 0x4a6470, { x: w * 0.2, y: h * 0.36 }); }; mur(0.26, -0.22, 0.4, 0.13, 0.05); mur(-0.33, -0.3, -0.5, 0.1, 0.04); mur(-0.06, 0.32, 1.1, 0.09, 0.034); // (ce qui reste des maisons)
  const L = [[-0.5, 0.52], [-0.3, 0.4], [-0.2, 0.18], [0.02, 0.02], [0.24, 0.02], [0.44, -0.04]]; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [c, d] = L[i], l = Math.hypot(c - a, d - b), ry = Math.atan2(c - a, d - b), U = v.T((a + c) / 2, (b + d) / 2, ry, 1, 0.02); U.box(0.036, 0.004, l + 0.02, 0xb08a5a); for (let k = -l / 2; k < l / 2; k += 0.03) U.box(0.038, 0.0048, 0.003, 0x8a6840, { z: k }); for (const s of [-1, 1]) for (const k of [-0.3, 0.3]) U.box(0.005, 0.04, 0.005, 0x7a5a38, { x: s * 0.017, y: -0.02, z: k * l }); } // le ponton
  const B = v.T(0.34, -0.1, 0.9, 1, 0.012); B.box(0.018, 0.008, 0.06, 0x3f6f8a); B.box(0.013, 0.003, 0.05, 0xd8b88a, { y: 0.0065 });
  for (const [x, z] of [[-0.12, 0.2], [0.16, -0.26], [-0.4, 0.1]]) { const H = v.T(x, z, r() * 6, 1, 0.006); for (const s of [-1, 1]) H.box(0.0016, 0.03, 0.0016, 0xe08a5a, { x: s * 0.004 }); H.ball(0.0085, 0xeef0f2, { y: 0.035, detail: 0 }); H.rod(0, 0.036, 0.006, 0, 0.058, 0.011, 0.002, 0.0016, 0xeef0f2); H.cone(0.0022, 0.014, 4, 0xe0a040, { y: 0.056, z: 0.018, rx: Math.PI / 2 }); } // des aigrettes
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = 0.3 + Math.sqrt(r()) * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!dansMare(x, z, 1.2) && v.libre(disque(x, z, 0.02, 6))) v.T(x, z, 0, 1, 0.004).miniTree(0, 0, r.range(0.5, 0.95), r.pick([0x7a9a48, 0x5f8a44, 0x94a854])); }
}
/** Les constructeurs (comme ceux de merveilles_jeu.js) ; opts.niveau : it.variant + 1. */
export function creerUsines(cat) {
  const { centre } = createPlan(cat.kit, cat.makeLocal), out = {};
  for (const id in DESSINS) for (let n = 1; n <= 3; n++) out[`usine_${id}_n${n}`] = Object.assign((seed = 1, opts = {}) => centre(`usine_${id}`, (v) => DESSINS[id](v, n), seed, opts, { rue: true, sol: 0xd2c8b8 }), { refait: true, anneau: true });
  out.marais_n1 = Object.assign((seed = 1, opts = {}) => centre('marais', marais, seed, opts, { nu: true }), { refait: true, nu: true });
  return out;
}

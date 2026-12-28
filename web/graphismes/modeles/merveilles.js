// ─────────────────────────────────────────────────────────────────────────────
//  merveilles.js — Les dessins des merveilles : un chantier géant par île, plus quatre uniques pour tout l'archipel. Celles du jeu : la table
//  JEU de merveilles_jeu.js (les autres attendent). MERVEILLES[id] = { nom, ville, dessin(v), sol } ; dessin reçoit le plan d'une case
//  (villes_plan.js : centre, avec { rue: true, sol } sauf avis contraire de JEU), le monument au milieu, façade vers +z.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { rect, disque, Y } from './quartiers/villes_plan.js';
import { toit, croupe, fen, fen4, bateau } from './quartiers/villes_lieux.js';

const PI = Math.PI, TAU = PI * 2, Q = PI / 2;
const BLANC = 0xf6f4ee, CREME = 0xeadfc8, PIERRE = 0xe6d8b8, GRIS = 0xc9cdd2, SOMBRE = 0x3c4250, VITRE = 0x9fc3da, ROUGE = 0xd0402f, BLEU = 0x2f6fc4, OR = 0xe6b84a, ARDOISE = 0x56606c, BOIS = 0xb08a5a, EAUX = 0x3f93b8, SABLE = 0xe8d4a4;
const lisse = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); }, mel = (a, b, u) => a + (b - a) * u;
/** L'apothème d'un point de la case (la rue commence à 0,672). */
const rayon = (x, z) => Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866);

// ── Les formes que les outils du plan n'ont pas ──────────────────────────────
const C = new THREE.Color();
/** Des polygones (listes de points du repère T), chacun de sa couleur ; vus des deux côtés, sauf avec un matériau à une face. */
function facettes(v, T, polys, mat = 'doubleSide') {
  const p = [], c = [];
  for (const [P, col] of polys) { C.setHex(col); const W = P.map((q) => T.pt(...q)); for (let i = 1; i < W.length - 1; i++) for (const q of [W[0], W[i], W[i + 1]]) { p.push(...q); c.push(C.r, C.g, C.b); } }
  if (!p.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); v.b.add(mat, g);
}
/** Tourne chaque polygone dos au point c (l'occlusion ambiante du moteur ne voit que les faces avant : à l'envers, on verrait à travers). */
const dehors = (L, c = [0, 0, 0]) => L.map(([P, col]) => { const [a, b, d] = P, u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => d[k] - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; return [n.reduce((t, q, k) => t + q * (a[k] + b[k] + d[k] - 3 * c[k]), 0) < 0 ? [...P].reverse() : P, col]; });
/** Une surface courbe : f(i, j) → [x, y, z], ni × nj carreaux ; col(i, j) : leur couleur (null : un trou). Vue du dehors si i tourne de x vers z et que j monte. */
function nappe(v, T, f, ni, nj, col, mat) {
  const L = []; for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const k = typeof col === 'function' ? col(i, j) : col; if (k != null) L.push([[f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j)], k]); }
  facettes(v, T, L, mat);
}
/** Un fuseau le long de z : coupes = [[z, y, demi-largeur, demi-hauteur]…], n côtés. */
const fuseau = (v, T, coupes, n, col) => nappe(v, T, (i, j) => { const [z, y, w, h] = coupes[i], a = (j / n) * TAU; return [Math.cos(a) * w, y + Math.sin(a) * h, z]; }, coupes.length - 1, n, col);
const COTES = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(k * PI / 3), Math.sin(k * PI / 3)]);
/** Ce qui n'est pas bâti (relief, arbres, passants) : le chantier ne le coupe pas (merveilles_jeu.js). */
function intact(v, fn) { const B = v.b.buckets, n = Object.fromEntries(Object.entries(B).map(([k, l]) => [k, l.length])); fn(); for (const k in B) for (const g of B[k].slice(n[k] || 0)) g.userData.intact = true; }
/** Un relief : h(x, z) au-dessus du sol (rien sous bas), coupé net au bord de l'îlot ; herbe, et roche là où la pente dépasse raide. */
function relief(v, h, { bord: BORD = 0.668, bas = 0, pas = 0.036, herbe = [0x7fae4a, 0x79a746, 0x85b350], roche = [0xa09684, 0x988e7e, 0xa89e8a], raide = 0.034 } = {}) {
  const T = v.T(0, 0), L = [], pt = ([a, b]) => { const y = h(a, b); return [a, y > bas + 0.001 ? y : bas - 0.004, b]; };
  for (let x = -BORD - 0.016; x < BORD + 0.012; x += pas) for (let z = -BORD * 1.185; z < BORD * 1.168; z += pas) {
    let q = [[x, z], [x, z + pas], [x + pas, z + pas], [x + pas, z]]; const Yq = q.map((p) => h(...p)); if (Math.max(...Yq) < bas + 0.001) continue;
    if (x * z < 0) q = [q[1], q[2], q[3], q[0]];
    for (const [a, c] of COTES) q = q.flatMap((p, i) => { const n = q[(i + 1) % q.length], d = BORD - p[0] * a - p[1] * c, e = BORD - n[0] * a - n[1] * c, m = [p[0] + (n[0] - p[0]) * (d / (d - e)), p[1] + (n[1] - p[1]) * (d / (d - e))]; return d >= 0 ? (e >= 0 ? [p] : [p, m]) : e >= 0 ? [m] : []; });
    if (q.length > 2) L.push([q.map(pt), v.rng.pick(Math.max(...Yq) - Math.min(...Yq) > raide ? roche : herbe)]);
  }
  for (const [a, c] of COTES) for (let i = 0; i < 24; i++) { const P = (k) => { const t = (k / 24 - 0.5) * BORD * 1.1547; return [a * BORD - c * t, c * BORD + a * t]; }, [p, q] = [P(i), P(i + 1)], [u, w] = [h(...p), h(...q)]; if (Math.max(u, w) < 0.004) continue; for (let e = 0; e < 3; e++) L.push([[[p[0], (u * e) / 3, p[1]], [p[0], (u * (e + 1)) / 3, p[1]], [q[0], (w * (e + 1)) / 3, q[1]], [q[0], (w * e) / 3, q[1]]].map(([x, y, z]) => [x, Math.max(-0.004, y), z]), roche[(e + (i >> 2)) % 3]]); }
  intact(v, () => facettes(v, T, L));
}
/** Un étage d'arches le long de x : n arches de x0 à x1, de y à y + h, d'épaisseur d ; pile : la part de la pile dans la travée. */
function arches(v, T, x0, x1, n, y, h, d, col, { pile = 0.22, cle = 0.16 } = {}) {
  const p = (x1 - x0) / n, r = p * (1 - pile) / 2, haut = y + h, naiss = Math.max(y, haut - h * cle - r), N = 8, L = [];
  for (let i = 0; i <= n; i++) T.box(p * pile, haut - y, d, col, { x: x0 + i * p, y });
  for (let i = 0; i < n; i++) { const xc = x0 + (i + 0.5) * p, A = Array.from({ length: N + 1 }, (_, k) => { const a = PI - (k / N) * PI; return [xc + Math.cos(a) * r, naiss + Math.sin(a) * Math.min(r, haut - h * cle - naiss)]; });
    for (let k = 0; k < N; k++) { const [a, b] = [A[k], A[k + 1]]; for (const s of [-1, 1]) L.push(...dehors([[[[a[0], a[1], s * d / 2], [b[0], b[1], s * d / 2], [b[0], haut, s * d / 2], [a[0], haut, s * d / 2]], col]], [a[0], a[1], 0])); L.push([[[a[0], a[1], -d / 2], [b[0], b[1], -d / 2], [b[0], b[1], d / 2], [a[0], a[1], d / 2]], 0xbfa274]); } }
  facettes(v, T, L); T.box(x1 - x0 + p * pile, h * 0.07, d * 1.14, 0xf0dcb0, { x: (x0 + x1) / 2, y: haut });
}
/** Un volume dont le plan est une étoile vue du milieu (0, 0) : murs (mur null : sans) et dessus. */
function etoile(v, T, P, y0, y1, mur, dessus, mat) {
  const n = P.length; if (mur != null) facettes(v, T, P.map((a, i) => { const b = P[(i + 1) % n]; return [[[a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]]], mur]; }));
  facettes(v, T, P.map((a, i) => { const b = P[(i + 1) % n]; return [[[0, y1, 0], [b[0], y1, b[1]], [a[0], y1, a[1]]], dessus]; }), mat);
}
const eau = (v, P, h = 0.007) => { v.sol(P, 0x2c6f8f, { h: h - 0.004 }); v.sol(P, EAUX, { h, mat: 'water', garde: false }); }; // (un fond opaque : l'eau est transparente)
const hexa = (r) => [0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k + 0.5) * PI / 3) * r * 1.1547, Math.sin((k + 0.5) * PI / 3) * r * 1.1547]);
const arbres = (v, n) => v.remplir(() => null, {}, { arbres: n });
const pin = (T, x, y, z, h = 0.075, r = 0.013) => { T.cyl(0.003, 0.004, 0.02, 5, 0x6a4a34, { x, y, z }); T.cone(r, h, 7, 0x3f6e3c, { x, y: y + 0.012, z }); };
const gens = (v, L) => intact(v, () => { const T = v.T(0, 0); L.forEach(([x, z], i) => { T.cyl(0.0035, 0.0045, 0.014, 5, [ROUGE, BLEU, 0xf2c94c, BLANC, 0x3a8a6a][i % 5], { x, y: 0.006, z }); T.ball(0.0035, 0xf0c8a0, { x, y: 0.0225, z, detail: 0 }); }); });
export const foule = (v, n, x0, x1, z0, z1) => gens(v, Array.from({ length: n }, () => [v.rng.range(x0, x1), v.rng.range(z0, z1)]));
const drap = (T, x, z, h, cols, y = 0) => { T.cyl(0.002, 0.003, h, 5, 0xdadde2, { x, y, z }, 'metal'); cols.forEach((c, i) => T.box(0.013, 0.026, 0.002, c, { x: x + 0.008 + i * 0.013, y: y + h - 0.03, z })); };
const TRICOLORE = [0x2b4fa8, 0xffffff, 0xd8402f];
/** Un parterre à la française : pelouse, bordure, buis taillés aux coins. */
const parterre = (v, x, z, w, d) => { v.sol(rect(x, z, w, d), 0xe8dcc0, { h: 0.004 }); v.sol(rect(x, z, w - 0.02, d - 0.02), 0x7db04c, { h: 0.007, garde: false }); const T = v.T(x, z); T.box(d * 0.4, 0.004, d * 0.4, 0xd86a8a, { y: 0.006, ry: PI / 4 }); for (const a of [-1, 1]) for (const b of [-1, 1]) T.cone(0.011, 0.034, 7, 0x4a7a3a, { x: a * (w / 2 - 0.02), y: 0.006, z: b * (d / 2 - 0.02) }); };
/** Le repère T décalé de (dx, dy, dz) : ce qu'il faut pour redessiner une tour à chaque angle. */
const decale = (T, dx, dy, dz) => Object.fromEntries(['box', 'cyl', 'cone', 'ball', 'torus'].map((k) => [k, (...a) => { const i = a.findIndex((x) => x && typeof x === 'object'), o = i < 0 ? {} : a[i], q = { ...o, x: (o.x ?? 0) + dx, y: (o.y ?? 0) + dy, z: (o.z ?? 0) + dz }; if (i < 0) a.push(q); else a[i] = q; return T[k](...a); }]));

// ── Les merveilles des îles ──────────────────────────────────────────────────
function louvre(v) {
  const aile = (T, l, d, h, n) => { T.box(l, h, d, PIERRE); fen4(T, l, h, d, n, 3, 0, 0x7f98ac); for (const y of [h * 0.36, h]) T.box(l + 0.008, 0.006, d + 0.008, 0xf6ecd4, { y }); T.tronc(l + 0.004, 0.042, d + 0.004, l - 0.02, d * 0.42, 0x6c7a88, { y: h + 0.006 }); };
  const pavillon = (T, w, h) => { T.box(w, h, w, 0xeadcbc); fen4(T, w, h, w, 3, 4, 0, 0x7f98ac); T.box(w + 0.012, 0.008, w + 0.012, 0xf6ecd4, { y: h }); T.tronc(w + 0.004, 0.07, w + 0.004, w * 0.6, w * 0.6, 0x5c6a7a, { y: h + 0.008 }); T.box(w * 0.64, 0.006, w * 0.64, 0xf6ecd4, { y: h + 0.078 }); for (const s of [-1, 1]) T.cyl(0.002, 0.003, 0.03, 5, OR, { x: s * w * 0.24, y: h + 0.084 }, 'neonGold'); };
  v.sol([[-0.36, -0.28], [0.36, -0.28], [0.36, 0.3], [-0.36, 0.3]], 0xe9e0ca);
  v.lieu('Palais', (T) => aile(T, 0.78, 0.11, 0.13, 22), 0, -0.36, 0, 1, 0.76, 0.12);
  for (const s of [-1, 1]) { v.lieu('Aile ' + s, (T) => aile(T, 0.5, 0.11, 0.13, 14), s * 0.44, -0.02, Q, 1, 0.5, 0.12); for (const z of [-0.36, 0.28]) pavillon(v.T(s * 0.44, z), 0.135, 0.17); }
  pavillon(v.T(0, -0.35), 0.16, 0.2);
  // la grande pyramide : le verre et sa résille, puis les trois petites et leurs bassins
  const pyramide = (T, c, h, n) => { T.cone(c * 0.7071, h, 4, 0x8fd0ee, { ry: PI / 4 }, 'glass'); T.cone(c * 0.6, h * 0.86, 4, 0xbfe2f0, { ry: PI / 4 }, 'verriere'); const e = c / 2; for (let k = 0; k < 4; k++) { const [a, b] = [Math.cos(k * Q), Math.sin(k * Q)], P = (u, y) => { const r = e * (1 - y); return [a * r - b * u, y * h, b * r + a * u]; }; T.rod(...P(e, 0), 0, h, 0, 0.0028, 0.002, BLANC); for (let i = 1 - n; i < n; i++) T.rod(...P((i / n) * e, 0), ...P((i / n) * e, 1 - Math.abs(i) / n), 0.0014, 0.0014, 0xeaf2f6, { seg: 3 }); for (let i = 1; i < n; i++) { const r = e * (1 - i / n); T.rod(...P(-r, i / n), ...P(r, i / n), 0.0014, 0.0014, 0xeaf2f6, { seg: 3 }); } } };
  v.lieu('Pyramide', (T) => { T.box(0.33, 0.004, 0.33, 0xd8d0bc); pyramide(T, 0.3, 0.21, 7); T.box(0.04, 0.034, 0.012, 0x3c4a58, { z: 0.146 }); }, 0, 0.02, 0, 1, 0.33, 0.33);
  for (const [x, z] of [[-0.25, 0.02], [0.25, 0.02], [0, -0.225]]) pyramide(v.T(x, z), 0.06, 0.042, 3);
  for (const s of [-1, 1]) for (const z of [-0.12, 0.16]) eau(v, [[s * 0.2, z - 0.05], [s * 0.3, z], [s * 0.2, z + 0.05]], 0.008);
  v.lieu('Arc du Carrousel', (T) => { for (const x of [-0.042, -0.018, 0.018, 0.042]) T.box(0.014, 0.05, 0.034, 0xf0dcc4, { x }); T.box(0.1, 0.02, 0.036, 0xe8b8a0, { y: 0.05 }); T.box(0.106, 0.005, 0.04, BLANC, { y: 0.07 }); T.box(0.04, 0.012, 0.02, 0x5c8a72, { y: 0.075 }); }, 0, 0.36, 0, 1.1, 0.11, 0.04);
  for (const s of [-1, 1]) parterre(v, s * 0.19, 0.44, 0.2, 0.13);
  foule(v, 26, -0.3, 0.3, 0.2, 0.33); arbres(v, 44);
}
function velodrome(v) {
  const T = v.T(0, 0), N = 64, H = (a) => 0.25 + 0.055 * Math.cos(2 * a), ext = (a) => 1 + 0.045 * Math.cos(8 * a);
  v.sol(disque(0, 0, 0.62, 24), 0xe4dfd2, { garde: false }); v.lieu('Stade', () => {}, 0, 0, 0, 1, 0.56);
  T.box(0.36, 0.006, 0.23, 0x5fa044, { y: 0.004 }); for (let i = 0; i < 5; i++) T.box(0.036, 0.001, 0.23, 0x74b454, { x: (i - 2) * 0.072, y: 0.01 });
  for (const [x, z, w, d] of [[0, 0.1, 0.33, 0.003], [0, -0.1, 0.33, 0.003], [-0.165, 0, 0.003, 0.2], [0.165, 0, 0.003, 0.2], [0, 0, 0.003, 0.2], [-0.13, 0, 0.003, 0.09], [0.13, 0, 0.003, 0.09]]) T.box(w, 0.0014, d, BLANC, { x, y: 0.0106, z }); T.torus(0.028, 0.0015, 4, 20, BLANC, { y: 0.0115, rx: Q });
  // les gradins bleus et blancs, d'un ovale carré autour de la pelouse à une ellipse
  const ovale = (a, rx, rz, k) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** k * rx, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** k * rz];
  nappe(v, T, (i, j) => { const a = -(i / N) * TAU, u = Math.ceil(j / 2) / 7, h = Math.floor(j / 2) / 7, [x, z] = ovale(a, mel(0.215, 0.44, u), mel(0.145, 0.37, u), mel(0.6, 1, u)); return [x, 0.014 + h * (H(a) - 0.055), z]; }, N, 14, (i, j) => (i % 8 === 0 ? 0xe8eaec : j > 8 && j < 11 ? BLANC : j % 2 ? 0x3aa0dc : 0x2b86c8));
  // le grand toit blanc : une vague qui monte de la rue et se referme au-dessus des tribunes
  const profil = [[0, 0.055], [0.012, 0.13], [-0.012, 0.2], [-0.07, 0.262], [-0.15, 0.292], [-0.225, 0.3]], bas = (a) => (0.055 * H(a)) / 0.25 + 0.03 * Math.cos(8 * a);
  nappe(v, T, (i, j) => { const a = (i / N) * TAU, [d, y] = profil[j], k = 1 + (ext(a) - 1) * (1 - j / 5); return [Math.cos(a) * (0.525 + d) * k, j ? (y * H(a)) / 0.25 + 0.012 * Math.cos(8 * a) : bas(a), Math.sin(a) * (0.455 + d) * k]; }, N, 5, (i, j) => (j === 4 ? 0xb4d8ea : i % 8 === 0 || i % 8 === 7 ? 0xe9ecee : i % 8 === 3 || i % 8 === 4 ? 0xc6d0d8 : 0xdbe1e5));
  for (let i = 0; i < 32; i++) for (const e of [0, 1]) { const a = ((i + e) / 32) * TAU, b = ((i + 0.5) / 32) * TAU, P = (t, d, y) => [Math.cos(t) * (0.525 + d) * ext(t), y, Math.sin(t) * (0.455 + d) * ext(t)]; T.rod(...P(b, -0.02, 0), ...P(a, 0, bas(a)), 0.004, 0.003, GRIS, { seg: 5 }); }
  nappe(v, T, (i, j) => { const a = (i / N) * TAU; return [Math.cos(a) * 0.47, j * 0.11, Math.sin(a) * 0.4]; }, N, 1, 0x6fb4dc);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) drap(T, s * (0.2 + i * 0.05), 0.575 - i * 0.03, 0.09, [0x3aa0dc, BLANC, 0x3aa0dc]);
  gens(v, Array.from({ length: 40 }, () => { const a = v.rng.range(0.25, PI - 0.25), r = v.rng.range(1.08, 1.17); return [Math.cos(a) * 0.525 * r, Math.sin(a) * 0.47 * r]; })); arbres(v, 60);
}
function confluences(v) {
  const T = v.T(0, 0);
  // deux fleuves qui se rejoignent à la pointe
  eau(v, [[-0.7, 0.36], [0.5, 0.16], [0.72, 0.04], [0.72, 0.8], [-0.7, 0.8]]); eau(v, [[-0.7, -0.4], [0.5, -0.24], [0.72, -0.06], [0.72, -0.8], [-0.7, -0.8]]);
  v.sol([[-0.7, -0.37], [0.5, -0.21], [0.62, -0.02], [0.5, 0.13], [-0.7, 0.33]], 0xdcdad0, { h: 0.016, garde: false });
  v.lieu('Musée', () => {}, -0.1, -0.02, 0, 1, 0.84, 0.4);
  for (const [x, z] of [[-0.42, -0.14], [-0.42, 0.12], [-0.2, -0.13], [-0.18, 0.12], [0.02, -0.12], [0.04, 0.1]]) T.tronc(0.05, 0.11, 0.04, 0.075, 0.055, 0xc8c8c4, { x, y: 0.016, z });
  // le nuage : une coque d'acier à grandes facettes, posée sur ses piles
  const S = v.T(-0.12, 0, Q), n = 9, K = [[-0.46, 0.2, 0.03, 0.03], [-0.42, 0.21, 0.15, 0.085], [-0.31, 0.235, 0.225, 0.13], [-0.18, 0.205, 0.2, 0.105], [-0.05, 0.245, 0.235, 0.15], [0.09, 0.23, 0.215, 0.13], [0.22, 0.26, 0.225, 0.165], [0.33, 0.225, 0.17, 0.12], [0.4, 0.2, 0.06, 0.05]];
  nappe(v, S, (i, j) => { const [z, y, w, h] = K[i], a = ((j % n) / n) * TAU + (i % 2) * 0.35, k = 1 + 0.12 * Math.sin(i * 2.3 + (j % n) * 1.9); return [Math.cos(a) * w * k, Math.max(0.118, y + Math.sin(a) * h * k), z]; }, K.length - 1, n, (i, j) => [0xb4c0cc, 0x9eacba, 0xc6d0da, 0xa8b6c4, 0x8898a8][(i * 3 + j * 2) % 5]);
  // le cristal : l'entrée de verre et son puits, à la pointe
  const P = [[0.27, -0.17], [0.5, -0.13], [0.575, 0.0], [0.47, 0.12], [0.27, 0.15]], hauts = [0.3, 0.17, 0.1, 0.2, 0.27], som = [0.33, 0.36, -0.01], L = [];
  P.forEach(([x, z], i) => { const j = (i + 1) % 5, [u, w] = P[j], a = [x, 0.016, z], b = [u, 0.016, w], A = [x, hauts[i], z], B = [u, hauts[j], w]; L.push([[a, b, B, A], i % 2 ? 0x8fcbe6 : 0xb8e0f0], [[A, B, som], 0xa4d6ec]); for (const [p, q] of [[a, A], [A, B], [A, som]]) T.rod(...p, ...q, 0.003, 0.003, BLANC); T.rod(x, hauts[i] * 0.55, z, u, hauts[j] * 0.55, w, 0.0018, 0.0018, BLANC); }); facettes(v, T, L, 'glass');
  T.lathe([[0.05, 0], [0.022, 0.1], [0.018, 0.2], [0.05, 0.3]], 12, 0xe8f0f4, { x: 0.36, y: 0.016 }); v.reserver(rect(0.42, 0, 0.34, 0.34));
  for (let i = 0; i < 6; i++) T.box(0.12, 0.004 * (i + 1), 0.014, BLANC, { x: -0.1, y: 0.016, z: 0.25 - i * 0.014 });
  bateau(v.T(0.34, 0.42, -1.2, 1.7), 0, 0, 0, BLANC); bateau(v.T(0.1, -0.46, 1.4, 1.7), 0, 0, 0, ROUGE); v.mobile((B) => { B.box(0.036, 0.014, 0.15, 0xb03a2c); B.box(0.028, 0.016, 0.08, BLANC, { y: 0.014, z: -0.02 }); }, [[-0.34, 0.5], [0.4, 0.34]], { retour: true, v: 0.03, y: Y + 0.006 });
  arbres(v, 24);
}
/** Un avion de ligne, nez vers +z, longueur 1, roues au sol. */
function avion(v, T, col, k = 1) {
  const y = 0.105, S = { pt: (a, b, c) => T.pt(a * k, b * k, c * k) };
  fuseau(v, S, [[-0.5, y + 0.055, 0.004, 0.004], [-0.4, y + 0.035, 0.03, 0.032], [-0.26, y + 0.008, 0.058, 0.066], [0.3, y, 0.06, 0.07], [0.4, y - 0.004, 0.053, 0.06], [0.465, y - 0.014, 0.034, 0.036], [0.5, y - 0.02, 0.004, 0.004]], 14, (i, j) => (i === 0 || (i === 1 && j < 7) ? col : j > 8 && j < 13 ? 0xd4dade : BLANC));
  for (const s of [-1, 1]) for (const yy of [0.024, -0.004]) T.box(0.003 * k, 0.009 * k, 0.56 * k, 0x33465c, { x: s * 0.0585 * k, y: (y + yy) * k, z: 0.02 * k });
  T.box(0.05 * k, 0.014 * k, 0.012 * k, 0x22303e, { y: (y + 0.014) * k, z: 0.436 * k });
  const aile = (P, h, c) => { const bas = P.map(([a, b, d]) => [a, b - h, d]); const m = [0, 1, 2].map((k) => P.reduce((t, p) => t + p[k] / P.length, 0) - (k === 1 ? h / 2 : 0)); facettes(v, S, dehors([[P, c], [bas, 0xb8c2ca], ...P.map((p, i) => { const j = (i + 1) % P.length; return [[p, P[j], bas[j], bas[i]], c]; })], m)); };
  for (const s of [-1, 1]) {
    aile([[s * 0.04, y - 0.03, 0.17], [s * 0.24, y - 0.012, 0.03], [s * 0.46, y + 0.012, -0.14], [s * 0.46, y + 0.012, -0.18], [s * 0.2, y - 0.012, -0.09], [s * 0.04, y - 0.03, -0.08]], 0.012, 0xe2e8ec); T.box(0.004 * k, 0.034 * k, 0.03 * k, col, { x: s * 0.46 * k, y: (y + 0.008) * k, z: -0.16 * k });
    aile([[s * 0.02, y + 0.05, -0.37], [s * 0.17, y + 0.06, -0.46], [s * 0.17, y + 0.06, -0.49], [s * 0.02, y + 0.05, -0.45]], 0.008, 0xe2e8ec);
    for (const [x, z] of [[0.17, 0.09], [0.3, 0.0]]) { T.cyl(0.027 * k, 0.022 * k, 0.09 * k, 12, BLANC, { x: s * x * k, y: (y - 0.055) * k, z: z * k, rx: Q, centerY: true }); T.cyl(0.021 * k, 0.021 * k, 0.093 * k, 12, SOMBRE, { x: s * x * k, y: (y - 0.055) * k, z: z * k, rx: Q, centerY: true }); T.box(0.006 * k, 0.03 * k, 0.05 * k, GRIS, { x: s * x * k, y: (y - 0.04) * k, z: (z - 0.03) * k }); }
    for (const z of [-0.02, -0.07]) T.cyl(0.013 * k, 0.013 * k, 0.03 * k, 8, 0x26282e, { x: s * 0.045 * k, y: 0.013 * k, z: z * k, rz: Q, centerY: true }); T.rod(s * 0.045 * k, 0.02 * k, -0.045 * k, s * 0.03 * k, (y - 0.05) * k, -0.045 * k, 0.005 * k, 0.005 * k, GRIS);
  }
  T.cyl(0.011 * k, 0.011 * k, 0.024 * k, 8, 0x26282e, { y: 0.011 * k, z: 0.36 * k, rz: Q, centerY: true }); T.rod(0, 0.015 * k, 0.36 * k, 0, (y - 0.05) * k, 0.36 * k, 0.004 * k, 0.004 * k, GRIS);
  const D = [[y + 0.05, -0.3], [y + 0.24, -0.46], [y + 0.24, -0.52], [y + 0.05, -0.45]], e = 0.005; facettes(v, S, dehors([...[-e, e].map((x) => [D.map(([a, b]) => [x, a, b]), col]), ...D.map((a, i) => { const b = D[(i + 1) % 4]; return [[[-e, ...a], [e, ...a], [e, ...b], [-e, ...b]], col]; })], [0, y + 0.145, -0.43]));
}
function avions(v) {
  const T = v.T(0, 0);
  v.sol([[-0.72, -0.12], [0.72, -0.12], [0.72, 0.3], [0.3, 0.58], [-0.3, 0.58], [-0.72, 0.3]], 0xb4b8bc, { h: 0.004 }); for (let i = 0; i < 9; i++) T.box(0.05, 0.001, 0.008, 0xf2c94c, { x: -0.56 + i * 0.14, y: 0.0045, z: 0.44 - Math.abs(i - 4) * 0.02 });
  // le hall d'assemblage : toit en vague, portes ouvertes sur un avion en chantier
  v.lieu('Hall', (H) => {
    const w = 0.86, d = 0.3, h = 0.23, vague = (i) => 0.032 * Math.abs(Math.sin((i / 24) * PI * 3)); H.box(w, h, 0.012, 0xe8ecf0, { z: -d / 2 }); for (const s of [-1, 1]) H.box(0.014, h, d, BLANC, { x: s * w / 2 }); H.box(0.06, h, d, BLANC, { x: 0.13 }); H.box(w * 0.6 - 0.02, 0.004, d, 0xd2d6da, { x: -0.16 }); H.box(0.26, h - 0.03, 0.01, 0xd8e0e6, { x: 0.29, z: d / 2 - 0.01 }); for (let i = 0; i < 7; i++) H.box(0.003, h - 0.03, 0.014, 0x9aa6b0, { x: 0.18 + i * 0.037, z: d / 2 - 0.01 });
    H.box(w + 0.02, 0.035, 0.014, BLEU, { y: h - 0.03, z: d / 2 }); for (let i = 0; i < 8; i++) H.box(0.03, 0.016, 0.004, BLANC, { x: -0.3 + i * 0.044, y: h - 0.021, z: d / 2 + 0.008 });
    nappe(v, H, (i, j) => [(i / 24 - 0.5) * (w + 0.04), h + 0.006 + vague(i), (j ? 1 : -1) * (d / 2 + 0.02)], 24, 1, (i) => (i % 4 < 3 ? 0xf4f6f8 : 0x9fd0e8));
    for (let i = 0; i < 24; i++) { const X = (k) => (k / 24 - 0.5) * (w + 0.02); for (const z of [d / 2 + 0.004, -d / 2]) facettes(v, H, [[[[X(i), h - 0.002, z], [X(i + 1), h - 0.002, z], [X(i + 1), h + 0.005 + vague(i + 1), z], [X(i), h + 0.005 + vague(i), z]], 0xdfe6ec]]); }
    for (const x of [-0.34, 0.02]) H.box(0.008, h - 0.02, 0.008, 0xf2b01e, { x, z: 0.08 }); H.box(0.38, 0.01, 0.014, 0xf2b01e, { x: -0.16, y: h - 0.04, z: 0.08 }); H.box(0.02, 0.04, 0.02, 0xf2b01e, { x: -0.12, y: h - 0.08, z: 0.08 });
  }, 0, -0.33, 0, 1, 0.86, 0.3);
  avion(v, v.T(-0.16, -0.315, 0.06, 1, Y + 0.004), 0x7fae4a, 0.36);
  v.lieu('Gros porteur', (A) => avion(v, A, BLEU, 0.78), 0.02, 0.2, 1.12, 1, 0.5, 0.6);
  v.lieu('Tour', (A) => { A.cyl(0.02, 0.026, 0.24, 10, BLANC); A.cyl(0.044, 0.03, 0.036, 10, 0x4a6a84, { y: 0.24 }, 'winWarm'); A.cyl(0.047, 0.047, 0.007, 10, BLANC, { y: 0.276 }); A.cyl(0.002, 0.003, 0.05, 5, ROUGE, { y: 0.283 }); }, -0.54, 0.0, 0, 1, 0.045);
  for (const [x, z, c] of [[0.42, 0.33, 0xf2c94c], [0.37, 0.36, 0xf2c94c], [-0.34, 0.46, ROUGE]]) { T.box(0.024, 0.02, 0.05, c, { x, y: 0.006, z, ry: 0.5 }); T.box(0.022, 0.012, 0.018, 0x35404e, { x: x + 0.006, y: 0.02, z: z + 0.01, ry: 0.5 }, 'winWarm'); }
  gens(v, [[-0.3, 0.38], [-0.28, 0.4], [-0.25, 0.39], [0.3, 0.44], [0.33, 0.43], [0.0, -0.1], [0.04, -0.11]]); arbres(v, 40);
}
function observatoire(v) {
  const H = 0.17, h = (x, z) => (Math.hypot(x, z) < 0.3 ? H : (H * lisse((0.62 - rayon(x, z)) / 0.34) + 0.012 * Math.sin(x * 13 + z * 5)) * lisse((0.655 - rayon(x, z)) / 0.05)), T = v.T(0, 0, 0, 1, Y + H + 0.004), t = v.T(0, 0), petites = [[-0.42, 0.17, 0.06], [0.42, 0.13, 0.05], [0.3, -0.36, 0.055]];
  relief(v, h, { roche: [0xd4c8ac, 0xcec2a4, 0xdacfb4], raide: 0.031 }); v.reserver(hexa(0.6));
  T.cyl(0.3, 0.31, 0.012, 32, 0xe6dcc4, { y: -0.006 });
  // le grand équatorial : un temple carré de pierre blanche, la coupole ouverte sur la lunette
  T.box(0.4, 0.012, 0.4, 0xf0e8d6, { y: 0.004 }); T.box(0.36, 0.11, 0.36, 0xf4ecda, { y: 0.014 }); for (let k = 0; k < 4; k++) { const S = v.T(0, 0, k * Q, 1, Y + H + 0.018); for (let i = 0; i < 6; i++) S.cyl(0.007, 0.008, 0.096, 8, BLANC, { x: (i - 2.5) * 0.058, z: 0.19 }); for (let i = 0; i < 5; i++) S.box(0.026, 0.05, 0.003, 0x6a8aa4, { x: (i - 2) * 0.058, y: 0.022, z: 0.181 }, 'winWarm'); S.box(0.4, 0.012, 0.034, BLANC, { y: 0.096, z: 0.186 }); }
  T.box(0.1, 0.13, 0.04, 0xf4ecda, { y: 0.012, z: 0.196 }); T.gable(0.12, 0.03, 0.05, BLANC, { y: 0.14, z: 0.196 }); T.box(0.03, 0.06, 0.044, 0x7a5a3a, { y: 0.012, z: 0.197 });
  T.cyl(0.17, 0.176, 0.034, 32, 0xe2d8c4, { y: 0.124 }); T.torus(0.172, 0.005, 5, 32, OR, { y: 0.158, rx: Q }, 'neonGold');
  const R = 0.168, N = 32, V = 9, ouv = 5; nappe(v, T, (i, j) => { const a = -(i / N) * TAU + 0.1, b = (j / V) * Q; return [Math.sin(a) * Math.cos(b) * R, 0.16 + Math.sin(b) * R * 1.02, Math.cos(a) * Math.cos(b) * R]; }, N, V, (i, j) => ((i === N - ouv || i === N - ouv - 1) && j > 0 && j < 8 ? null : i % 4 === 0 ? 0xd4dade : 0xeeeeea));
  T.ball(0.1, 0x2c3440, { y: 0.17, detail: 2 }); const a = (ouv / N) * TAU + 0.1, d = [Math.sin(a), Math.cos(a)]; T.rod(d[0] * 0.05, 0.19, d[1] * 0.05, d[0] * 0.2, 0.33, d[1] * 0.2, 0.018, 0.02, OR, { seg: 12 }, 'neonGold'); T.rod(d[0] * 0.196, 0.326, d[1] * 0.196, d[0] * 0.206, 0.336, d[1] * 0.206, 0.024, 0.024, 0x35404e, { seg: 12 });
  // les petites coupoles en contrebas, l'escalier, les pins
  for (const [x, z, r] of petites) { const y = Math.max(0.02, h(x, z)), S = v.T(x, z, 0, 1, Y); S.cyl(r * 1.25, r * 1.3, y + 0.004, 16, 0xe0d4b8); S.cyl(r, r, y + r * 0.9, 16, 0xf4ecda); S.ball(r * 1.02, BLANC, { y: y + r * 0.9, detail: 2 }); S.box(r * 0.26, r * 0.7, r * 0.5, 0x2c3440, { y: y + r * 1.05, z: r * 0.6 }); S.box(0.018, 0.034, 0.006, 0x7a5a3a, { y, z: r }); }
  for (let i = 0; i < 17; i++) { const z = 0.29 + i * 0.02, y = h(0, z); if (y > 0) t.box(0.07, y + 0.008, 0.021, i % 2 ? 0xf0e8d6 : 0xe2d8c0, { z }); }
  for (let i = 0; i < 120; i++) { const x = v.rng.range(-0.6, 0.6), z = v.rng.range(-0.66, 0.66); if (Math.hypot(x, z) < 0.35 || (Math.abs(x) < 0.06 && z > 0) || rayon(x, z) > 0.62 || petites.some(([a, b]) => Math.hypot(x - a, z - b) < 0.1)) continue; const y = h(x, z) - 0.004; i % 3 ? t.miniTree(x, z, 0.62, v.rng.pick([0x5f8c36, 0x6f9c3c, 0x4f7c3c]), y) : pin(t, x, y, z); }
}
function herons(v) {
  const T = v.T(0, 0), ACIER = 0x9a7a58, CUIVRE = 0xb8906a, rng = v.rng;
  v.sol(disque(0, 0, 0.36, 20), 0xe4dcc8, { garde: false }); v.sol(disque(0, 0, 0.2, 16), 0xb8c890, { h: 0.007, garde: false }); eau(v, [[-0.7, 0.42], [0.7, 0.42], [0.4, 0.8], [-0.4, 0.8]]); v.lieu('Arbre', () => {}, 0, 0, 0, 1, 0.34);
  // le tronc d'acier : des tubes torsadés, évasés en racines
  T.lathe([[0.13, 0], [0.075, 0.04], [0.055, 0.12], [0.05, 0.24], [0.062, 0.33]], 12, 0x7c6248); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; let p = null; for (let i = 0; i <= 9; i++) { const u = i / 9, r = 0.155 - 0.09 * lisse(u * 3) + 0.022 * lisse((u - 0.7) / 0.3), b = a + u * 1.1, q = [Math.cos(b) * r, u * 0.34, Math.sin(b) * r]; if (p) T.rod(...p, ...q, 0.013 - u * 0.004, 0.012 - u * 0.004, k % 3 ? ACIER : CUIVRE, { seg: 6 }); p = q; } }
  // les branches, chacune son jardin suspendu
  const plateau = (x, y, z, r) => { T.cyl(r, r * 0.8, 0.01, 10, BOIS, { x, y, z }); T.torus(r, 0.0022, 4, 14, 0xe8dcc0, { x, y: y + 0.022, z, rx: Q }); for (let i = 0; i < 5; i++) { const a = rng.range(0, TAU), d = rng.range(0.2, 0.8) * r; T.ball(rng.range(0.022, 0.034), rng.pick([0x5f9a3c, 0x7ab44a, 0x4f8a44, 0x94c054]), { x: x + Math.cos(a) * d, y: y + 0.03, z: z + Math.sin(a) * d, detail: 1 }, 'foliage'); } for (let i = 0; i < 3; i++) T.rod(x + (i - 1) * r * 0.5, y, z + r * 0.4, x + (i - 1) * r * 0.55, y - rng.range(0.04, 0.08), z + r * 0.5, 0.005, 0.002, 0x6aa444); };
  for (let k = 0; k < 13; k++) { const e = k % 3, a = (k / 13) * TAU + e * 0.12, r = [0.3, 0.36, 0.23][e], y0 = [0.2, 0.28, 0.33][e], y1 = [0.27, 0.38, 0.5][e]; let p = [Math.cos(a) * 0.045, y0, Math.sin(a) * 0.045]; for (let i = 1; i <= 5; i++) { const u = i / 5, d = mel(0.045, r, u), q = [Math.cos(a + u * 0.25) * d, mel(y0, y1, Math.sin(u * Q)) + 0.012 * Math.sin(u * PI), Math.sin(a + u * 0.25) * d]; T.rod(...p, ...q, 0.02 - u * 0.012, 0.019 - u * 0.012, e % 2 ? CUIVRE : ACIER, { seg: 6 }); p = q; } plateau(...p, [0.075, 0.07, 0.065][e]); }
  // les deux hérons mécaniques, ailes ouvertes, sur leurs mâts
  const heron = (x, y, z, ry) => {
    const S = v.T(x, z, ry, 1.25, Y + y), PL = 0xe0e5e9, B2 = 0x6f8aa4; fuseau(v, S, [[-0.13, 0.01, 0.004, 0.003], [-0.07, 0.006, 0.026, 0.018], [0, 0, 0.034, 0.033], [0.06, 0.012, 0.022, 0.024], [0.09, 0.028, 0.01, 0.012]], 10, (i, j) => ((i + j) % 4 ? PL : 0xc8d4de));
    for (const [a, b] of [[[0, 0.025, 0.08], [0, 0.07, 0.115]], [[0, 0.07, 0.115], [0, 0.115, 0.098]], [[0, 0.115, 0.098], [0, 0.14, 0.118]]]) S.rod(...a, ...b, 0.0095, 0.008, PL, { seg: 7 }); S.ball(0.0155, PL, { y: 0.146, z: 0.126, detail: 1 }); S.rod(0, 0.147, 0.136, 0, 0.136, 0.205, 0.007, 0.001, 0xf0a030, { seg: 6 }); S.rod(0, 0.156, 0.118, 0, 0.158, 0.07, 0.004, 0.001, SOMBRE); for (const s of [-1, 1]) S.ball(0.003, SOMBRE, { x: s * 0.0135, y: 0.15, z: 0.134, detail: 0 });
    const m = (A, B, u) => A.map((q, k) => mel(q, B[k], u)); for (const s of [-1, 1]) { const L = [], P = [[s * 0.02, 0.018, 0.045], [s * 0.1, 0.07, 0.07], [s * 0.2, 0.085, 0.05], [s * 0.285, 0.06, -0.005]], F = [[s * 0.025, 0.012, -0.05], [s * 0.1, 0.05, -0.075], [s * 0.19, 0.06, -0.085], [s * 0.27, 0.045, -0.075]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) L.push([[m(P[i], P[i + 1], j / 3), m(P[i], P[i + 1], (j + 0.92) / 3), m(F[i], F[i + 1], (j + 0.86) / 3), m(F[i], F[i + 1], j / 3)], i === 2 || j === 2 ? B2 : PL]); facettes(v, S, dehors(L, [0, -1, 0])); for (let i = 0; i < 3; i++) S.rod(...P[i], ...P[i + 1], 0.0055, 0.0045, CUIVRE); S.rod(s * 0.012, -0.02, -0.03, s * 0.016, -0.05, -0.15, 0.0035, 0.002, 0xe0a050); }
    T.rod(x, y - 0.02, z, x * 0.3, 0.44, z * 0.3, 0.007, 0.01, CUIVRE);
  };
  T.rod(0, 0.32, 0, 0, 0.5, 0, 0.03, 0.02, CUIVRE); heron(-0.18, 0.64, 0.05, 0.75); heron(0.21, 0.56, -0.04, -2.2);
  foule(v, 22, -0.3, 0.3, 0.22, 0.38); for (const s of [-1, 1]) v.lieu('Kiosque ' + s, (K) => { K.cyl(0.04, 0.04, 0.045, 8, CREME); K.cyl(0.041, 0.041, 0.02, 8, VITRE, { y: 0.014 }, 'winWarm'); K.cone(0.056, 0.03, 8, 0x5c8a72, { y: 0.045 }); }, s * 0.46, 0.27, 0, 1, 0.05);
  bateau(v.T(-0.2, 0.52, 1.2, 1.5), 0, 0, 0, ROUGE); bateau(v.T(0.22, 0.5, 1.7, 1.5), 0, 0, 0, BLANC); arbres(v, 60);
}
/** Sans dalle ni eau à lui : il enjambe la rivière du jeu. v.cours : son cours dans la case, [[x, z, y, demi-largeur]…] (merveilles_jeu.js). */
function pontdugard(v) {
  const P = v.cours, k = P.reduce((m, p, i) => (Math.hypot(p[0], p[1]) < Math.hypot(P[m][0], P[m][1]) ? i : m), 0), M = P[k], A = P[Math.max(0, k - 3)], B = P[Math.min(P.length - 1, k + 3)], l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l];
  const T = v.T(0, 0), t = v.T(M[0], M[1], Math.atan2(-n[1], n[0])), W = P.reduce((m, p) => Math.max(m, p[3]), 0); // (t : x en travers du courant)
  const rive = (x, z) => { let d = 9; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], u = b[0] - a[0], w = b[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * w) / (u * u + w * w || 1))); d = Math.min(d, Math.hypot(x - a[0] - u * f, z - a[1] - w * f)); } return d - W; };
  // deux collines de garrigue, qui s'effacent avant le bord de la case ; plus hautes là où l'aqueduc les rejoint
  const bord = (x, z) => lisse((0.86 - rayon(x, z)) / 0.27), h = (x, z) => { const u = Math.abs((x - M[0]) * n[0] + (z - M[1]) * n[1]), w = -(x - M[0]) * n[1] + (z - M[1]) * n[0], d = rive(x, z); return bord(x, z) * (0.17 * lisse((d - 0.13) / 0.22) * (0.92 + 0.08 * Math.sin(z * 9 + x * 4)) + 0.26 * lisse((u - 0.37) / 0.13) * Math.exp(-((w / 0.14) ** 2)) * lisse((d - 0.08) / 0.1)); };
  v.solChantier = h; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], g = Math.hypot(b[0] - a[0], b[1] - a[1]); if (g > 1e-4) v.reserver(rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, W * 2.2, g, Math.atan2(b[0] - a[0], b[1] - a[1]))); }
  relief(v, (x, z) => { const y = h(x, z); return y - 0.02 * (1 - lisse(y / 0.05)); }, { bord: 0.86, bas: -0.018, roche: [0xe0d2b0, 0xd4c49e, 0xeadcbc], herbe: [0x93ac58, 0x86a24c, 0xa0b662], raide: 0.032 });
  // les trois étages : chacun finit dans la colline
  const fin = (y) => { let u = 0.3; while (u < 0.56 && Math.min(...[-1, 1].map((s) => h(M[0] + s * n[0] * u, M[1] + s * n[1] * u))) < y) u += 0.01; return u; }, etage = (n0, L, y, H, d, c, o) => arches(v, t, -L, L, Math.round(n0 * L), y, H, d, c, o), L3 = fin(0.36) + 0.02, L2 = Math.min(L3 - 0.02, fin(0.2) + 0.02), L1 = Math.min(L2 - 0.03, fin(0.05) + 0.04);
  etage(7.2, L1, -0.02, 0.19, 0.09, 0xe4c78e, { pile: 0.24 }); etage(10, L2, 0.182, 0.14, 0.07, 0xe8cd98, { pile: 0.24 }); etage(27, L3, 0.332, 0.058, 0.05, 0xecd4a2, { pile: 0.3 }); t.box(L3 * 2 + 0.04, 0.012, 0.06, 0xf0dcb0, { y: 0.394 });
  // la plage de galets, les parasols, les kayaks au fil de l'eau
  const Q0 = P[Math.min(P.length - 1, Math.round(P.length * 0.78))], cote = (s, d) => [Q0[0] + n[0] * s * d, Q0[1] + n[1] * s * d];
  for (let i = 0; i < 5; i++) { const [x, z] = cote(i % 2 ? 1 : -1, W + 0.05 + (i % 3) * 0.02), a = (i - 2) * 0.045, X = x - n[1] * a, Z = z + n[0] * a; if (rayon(X, Z) > 0.8 || rive(X, Z) < 0.02) continue; const y = Math.max(0, h(X, Z)) - 0.02; T.cyl(0.0016, 0.0016, 0.052, 4, BLANC, { x: X, y, z: Z }); T.cone(0.021, 0.012, 8, [ROUGE, BLEU, 0xf2c94c][i % 3], { x: X, y: y + 0.048, z: Z }); }
  [[0.2, 0xf08a3a, 0.4], [0.68, 0x3fa8c8, -0.3], [0.8, 0xf2c94c, 0.2]].forEach(([f, c, e]) => { const i = Math.round(f * (P.length - 1)), p = P[i], q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], K = v.T(p[0] + n[0] * e * p[3], p[1] + n[1] * e * p[3], Math.atan2(q[0] - o[0], q[1] - o[1]), 1.25, p[2]); K.box(0.014, 0.007, 0.05, c); K.cone(0.0075, 0.016, 4, c, { z: 0.025, rx: Q }); K.cone(0.0075, 0.016, 4, c, { z: -0.025, rx: -Q }); K.cyl(0.004, 0.005, 0.014, 5, SOMBRE, { y: 0.006 }); K.ball(0.004, 0xf0c8a0, { y: 0.024, detail: 0 }); });
  intact(v, () => { for (let i = 0; i < 240; i++) { const x = v.rng.range(-0.8, 0.8), z = v.rng.range(-0.84, 0.84), y = h(x, z), w = -(x - M[0]) * n[1] + (z - M[1]) * n[0]; if (y < 0.045 || rayon(x, z) > 0.8 || Math.abs(w) < 0.09) continue; i % 4 ? T.miniTree(x, z, 0.6, v.rng.pick([0x6f8c40, 0x7f9c4a, 0x5f7c3c]), y - 0.004) : pin(T, x, y - 0.004, z, 0.08); } });
}
function parlement(v) {
  const T = v.T(0, 0), t = v.T(-0.12, -0.12), N = 40, cercle = (r, y, sens = 1) => (i, j) => { const a = (sens * i / N) * TAU; return [Math.cos(a) * (r[j] ?? r), y(j), Math.sin(a) * (r[j] ?? r)]; };
  eau(v, [[-0.7, 0.4], [0.05, 0.46], [0.7, 0.2], [0.7, 0.8], [-0.7, 0.8]]); v.sol([[-0.7, 0.365], [0.05, 0.425], [0.05, 0.46], [-0.7, 0.4]], 0xe2ddd0, { h: 0.012 }); v.sol([[0.05, 0.425], [0.7, 0.165], [0.7, 0.2], [0.05, 0.46]], 0xe2ddd0, { h: 0.012 }); v.sol(disque(-0.12, -0.12, 0.31, 20), 0xe4dfd0, { garde: false });
  // la tour ronde : un anneau de verre ouvert au milieu, sa couronne inachevée
  v.lieu('Tour', () => {}, -0.12, -0.12, 0, 1, 0.235); const crete = (i) => 0.385 + 0.06 * Math.sin((i / N) * TAU + 0.6);
  nappe(v, t, cercle(0.215, (j) => (j / 9) * 0.32), N, 9, (i, j) => (j === 0 ? 0xd8b48c : (i * 7 + j * 3) % 5 === 0 ? 0xc4e4f2 : (i + j) % 2 ? 0x6fa6c8 : 0x82b8d6), 'winWarm');
  nappe(v, t, cercle(0.135, (j) => j * 0.32, -1), N, 1, 0xd8b48c); nappe(v, t, cercle([0.215, 0.135], () => 0.32), N, 1, 0xe6eaec);
  for (let k = 1; k <= 8; k++) t.torus(0.217, 0.0028, 4, N, BLANC, { y: k * 0.0355, rx: Q }); for (let i = 0; i < N; i++) { const a = (i / N) * TAU, c = Math.cos(a), s = Math.sin(a), b = ((i + 1) / N) * TAU; t.rod(c * 0.219, 0, s * 0.219, c * 0.219, crete(i), s * 0.219, 0.0036, 0.0036, i % 5 ? BLANC : 0xd8b48c, { seg: 5 }); for (const f of [1, 0.955]) t.rod(c * 0.219, crete(i) * f, s * 0.219, Math.cos(b) * 0.219, crete(i + 1) * f, Math.sin(b) * 0.219, 0.003, 0.003, BLANC, { seg: 5 }); }
  // l'hémicycle et son dôme de bois, la longue façade courbe sur la rivière
  v.lieu('Hémicycle', (H) => { H.cyl(0.125, 0.125, 0.12, 24, 0x7fb0cc, {}, 'winWarm'); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; H.box(0.005, 0.125, 0.005, BLANC, { x: Math.cos(a) * 0.126, z: Math.sin(a) * 0.126 }); } H.cyl(0.135, 0.135, 0.01, 24, BLANC, { y: 0.12 }); H.ball(0.112, 0xb8865a, { y: 0.125, sy: 0.7, detail: 2 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI; let p = null; for (let k = 0; k <= 8; k++) { const b = (k / 8) * PI, q = [Math.cos(b) * 0.114 * Math.cos(a), 0.125 + Math.sin(b) * 0.08, Math.cos(b) * 0.114 * Math.sin(a)]; if (p) H.rod(...p, ...q, 0.0022, 0.0022, 0xe8cfa8, { seg: 4 }); p = q; } } H.cyl(0.02, 0.02, 0.012, 10, BLANC, { y: 0.2 }); }, 0.27, -0.08, 0, 1, 0.135);
  const c0 = [0.1, -0.5], F = (a, r, y) => [c0[0] + Math.cos(a) * r, y, c0[1] + Math.sin(a) * r], M = 30, ang = (i) => mel(0.86, 2.3, i / M);
  nappe(v, T, (i, j) => F(ang(i), 0.82, j * 0.028), M, 5, (i, j) => ((i + j) % 6 === 0 ? 0xd4ecf6 : i % 2 ? 0x74aac8 : 0x88bcd8), 'winWarm'); nappe(v, T, (i, j) => F(ang(M - i), 0.74, j * 0.158), M, 1, 0xe8e2d4); nappe(v, T, (i, j) => F(ang(i), [0.835, 0.73][j], [0.142, 0.16][j]), M, 1, 0xf4f4f0); for (const i of [0, M]) facettes(v, T, [[[F(ang(i), 0.82, 0), F(ang(i), 0.74, 0), F(ang(i), 0.74, 0.158), F(ang(i), 0.82, 0.144)], 0xf0ece0]]); for (let i = 0; i <= M; i += 2) T.rod(...F(ang(i), 0.824, 0), ...F(ang(i), 0.824, 0.144), 0.003, 0.003, BLANC); for (let i = 0; i <= M; i += 3) { const p = F(ang(i), 0.78, 0); v.reserver(disque(p[0], p[2], 0.055, 8)); }
  T.box(0.05, 0.03, 0.04, 0x9fd0e8, { x: 0.12, y: 0.07, z: -0.1 }, 'glass'); for (const y of [0.068, 0.1]) T.box(0.05, 0.004, 0.044, BLANC, { x: 0.12, y, z: -0.1 });
  // la haie de drapeaux
  const D = [[0x2b4fa8, 0x2b4fa8, 0x2b4fa8], TRICOLORE, [0x2c2c30, 0xd83a34, 0xf2c04a], [0x3a9a5a, BLANC, 0xd8402f], [0x2c2c30, 0xf2c94c, 0xd8402f], [0xf2c94c, 0xd8402f, 0xf2c94c], [0x3a9a5a, BLANC, 0xf08a3a], [BLANC, 0xd8402f, BLANC], [0x3a6fc4, 0xf2c94c, 0x3a6fc4]];
  for (let i = 0; i < 14; i++) { const [x, , z] = F(mel(2.25, 0.9, i / 13), 0.865, 0); drap(T, x, z, 0.12, D[i % D.length], 0.004); }
  bateau(v.T(-0.3, 0.52, 1.4, 1.5), 0, 0, 0, BLANC); v.mobile((B) => { B.box(0.034, 0.012, 0.15, BLANC); B.box(0.028, 0.014, 0.11, 0x9fd0e8, { y: 0.012 }, 'winWarm'); B.box(0.03, 0.003, 0.114, BLANC, { y: 0.026 }); }, [[-0.2, 0.55], [0.1, 0.56], [0.42, 0.4]], { retour: true, v: 0.03, y: Y + 0.006 }); foule(v, 14, -0.3, 0.3, -0.44, -0.4); arbres(v, 40);
}
function citeduvin(v) {
  const t = v.T(-0.02, -0.06, -0.5), N = 36;
  eau(v, [[-0.7, 0.36], [0.7, 0.3], [0.7, 0.8], [-0.7, 0.8]]); v.sol([[-0.7, 0.29], [0.7, 0.23], [0.7, 0.3], [-0.7, 0.36]], 0xdcd2bc, { h: 0.012 }); v.sol(disque(-0.02, -0.06, 0.36, 20), 0xe6dfd0, { garde: false }); v.lieu('Cité du Vin', () => {}, -0.02, -0.06, 0, 1, 0.31);
  // la carafe : le vin qui tourne dans le verre, puis la tour qui s'élance et se couche
  const K = [[0, 0, 0.24, 0.2, 0], [0.035, 0, 0.285, 0.235, 0.02], [0.08, 0, 0.29, 0.24, 0], [0.12, 0.012, 0.25, 0.21, -0.02], [0.15, 0.035, 0.195, 0.17, -0.02], [0.19, 0.06, 0.15, 0.135, 0], [0.25, 0.08, 0.124, 0.112, 0.012], [0.32, 0.085, 0.112, 0.1, 0.03], [0.39, 0.07, 0.108, 0.094, 0.06], [0.45, 0.035, 0.102, 0.086, 0.1], [0.5, -0.02, 0.09, 0.07, 0.14], [0.53, -0.075, 0.06, 0.045, 0.14]], P = (a, [y, cx, rx, rz, inc], e = 0) => [cx + Math.cos(a) * (rx + e), y - Math.cos(a) * inc * 0.35, Math.sin(a) * (rz + e)];
  nappe(v, t, (i, j) => P((i / N) * TAU + j * 0.09, K[j]), N, K.length - 1, (i, j) => { const k = (i + j * 2) % 9; return j < 1 ? 0x5a6a78 : k < 2 ? 0xf4e2b0 : k < 5 ? 0xd8a83c : k < 6 ? 0xb8c4cc : 0xe6bc56; }, 'neonGold');
  facettes(v, t, [[Array.from({ length: N }, (_, i) => P(-(i / N) * TAU, K[K.length - 1])), 0x8fc4dc]]);
  for (const j of [7, 8, 9]) for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.2, [x, y, z] = P(a, K[j], 0.001); t.box(0.022, 0.018, 0.006, 0x4a7a98, { x, y: y - 0.02, z, ry: Q - a }, 'winWarm'); }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; if (Math.sin(a) > 0.1 && Math.cos(a) > -0.4) t.box(0.03, 0.028, 0.006, 0x35506a, { x: Math.cos(a) * 0.262, y: 0.004, z: Math.sin(a) * 0.218, ry: Q - a }, 'winWarm'); }
  // les rangs de vigne, les barriques, le ponton sur le fleuve
  for (const [x, z, w] of [[-0.47, -0.16, 5], [0.46, -0.16, 5], [0.0, -0.53, 7]]) { v.sol(rect(x, z, w * 0.036 + 0.02, 0.2), 0xb8925e, { h: 0.003 }); const S = v.T(x, z); for (let i = 0; i < w; i++) { S.box(0.012, 0.022, 0.18, 0x6f9a3a, { x: (i - (w - 1) / 2) * 0.036, y: 0.006 }); for (let k = 0; k < 4; k++) S.ball(0.006, 0x7a3a8a, { x: (i - (w - 1) / 2) * 0.036 + 0.007, y: 0.014, z: (k - 1.5) * 0.045, detail: 0 }); } }
  v.lieu('Barriques', (B) => { for (const [x, y] of [[-0.03, 0], [0, 0], [0.03, 0], [-0.015, 0.024], [0.015, 0.024]]) { B.cyl(0.014, 0.014, 0.045, 10, 0xa8703a, { x, y: y + 0.014, rx: Q, centerY: true }); B.cyl(0.0148, 0.0148, 0.02, 10, 0x5a4030, { x, y: y + 0.014, rx: Q, centerY: true }); } }, 0.4, 0.12, 0.4, 1.2, 0.09, 0.05);
  const T = v.T(0, 0); T.box(0.03, 0.006, 0.14, BOIS, { x: 0.2, y: 0.014, z: 0.37 }); T.box(0.22, 0.006, 0.04, BOIS, { x: 0.2, y: 0.014, z: 0.44 }); bateau(v.T(0.12, 0.49, Q, 1.6), 0, 0, 0, BLANC); bateau(v.T(0.27, 0.49, Q, 1.6), 0, 0, 0, 0x8a2a4a);
  foule(v, 24, -0.3, 0.32, 0.2, 0.25); arbres(v, 40);
}
function citadelle(v) {
  const T = v.T(0, 0), BR = 0xc07a58, HE = 0x86b252;
  const plan = (g, f, p, e = 0) => Array.from({ length: 5 }, (_, k) => { const a = (k / 5) * TAU + Q + PI / 5; return [[a - 0.36 - e, g], [a - 0.27 - e, f], [a, p], [a + 0.27 + e, f], [a + 0.36 + e, g]]; }).flat().map(([a, r]) => [Math.cos(a) * r, Math.sin(a) * r]);
  v.sol(hexa(0.67), 0x9cc068, { h: 0.001, garde: false }); const F = plan(0.44, 0.475, 0.63, 0.06); etoile(v, T, F, 0, 0.005, null, 0x2c6f8f); etoile(v, T, F, 0, 0.009, null, EAUX, 'water'); v.reserver(disque(0, 0, 0.6, 16));
  F.forEach((a, i) => { const b = F[(i + 1) % F.length]; T.rod(a[0], 0.008, a[1], b[0], 0.008, b[1], 0.007, 0.007, 0xd8ccb0); });
  // les remparts : murs de brique à chaînes de pierre, talus d'herbe, la ville forte au milieu
  const P = plan(0.325, 0.375, 0.52), P2 = plan(0.3, 0.345, 0.475), I = plan(0.262, 0.28, 0.315); etoile(v, T, P, 0, 0.052, BR, 0xe8dcc0); etoile(v, T, P2, 0.05, 0.078, HE, 0x7aa84a); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; T.rod(a[0], 0.053, a[1], b[0], 0.053, b[1], 0.0065, 0.0065, 0xf0e4cc); T.rod(a[0], 0, a[1], a[0], 0.053, a[1], 0.007, 0.007, 0xf0e4cc); });
  etoile(v, T, I, 0, 0.0795, null, 0xe2d6bc);
  const S = (x, z, ry = 0, s = 1) => v.T(x, z, ry, s, Y + 0.079);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + Q + PI / 5, c = Math.cos(a), s = Math.sin(a), G = S(c * 0.4, s * 0.4, Q - a); for (const d of [-0.5, 0.5]) { G.rod(d * 0.05, 0.008, 0, d * 0.09, 0.013, 0.035, 0.005, 0.004, SOMBRE, { seg: 7 }); G.box(0.016, 0.006, 0.016, 0x7a5a3a, { x: d * 0.05 }); }
    const E = v.T(c * 0.505, s * 0.505, 0, 1, Y + 0.05); E.cyl(0.013, 0.01, 0.03, 8, 0xf0e4cc); E.cone(0.017, 0.02, 8, 0x5a6a7a, { y: 0.03 }); // (la guérite)
    const b = a + PI / 5, D = [Math.cos(b), Math.sin(b)], q = (r, l) => [D[0] * r - D[1] * l, D[1] * r + D[0] * l], L = [q(0.4, 0.075), q(0.52, 0), q(0.4, -0.075)]; if (k !== 4) { facettes(v, T, [[L.map(([x, z]) => [x, 0.04, z]), HE], ...L.map((p, i) => { const n = L[(i + 1) % 3]; return [[[p[0], 0, p[1]], [n[0], 0, n[1]], [n[0], 0.04, n[1]], [p[0], 0.04, p[1]]], BR]; })]); L.forEach((p, i) => { const n = L[(i + 1) % 3]; T.rod(p[0], 0.041, p[1], n[0], 0.041, n[1], 0.005, 0.005, 0xf0e4cc); }); T.miniTree(D[0] * 0.44, D[1] * 0.44, 0.6, 0x6f9c3c, 0.038); }
  }
  const caserne = (T, l) => { T.box(l, 0.05, 0.05, 0xd89070); fen4(T, l, 0.05, 0.05, Math.round(l / 0.022), 2, 0, 0xf4ecd8); for (const s of [-1, 1]) T.box(0.008, 0.05, 0.053, 0xf0e4cc, { x: s * (l / 2 - 0.003) }); croupe(T, l, 0.05, 0.05, 0.034, 0x5a6a7a, 0, 0, 0.84); };
  for (let k = 1; k < 5; k++) { const a = (k / 5) * TAU + Q; caserne(S(Math.cos(a) * 0.205, Math.sin(a) * 0.205, Q - a), 0.17); }
  { const E = S(0.0, -0.09); E.box(0.05, 0.06, 0.1, 0xe8dcc0); E.gable(0.056, 0.04, 0.104, 0x5a6a7a, { y: 0.06 }); E.box(0.034, 0.12, 0.034, 0xf0e4cc, { z: 0.056 }); E.cone(0.026, 0.07, 4, 0x5a6a7a, { y: 0.12, z: 0.056, ry: PI / 4 }); } drap(S(0, 0.035), 0, 0, 0.15, TRICOLORE); for (const [x, z] of [[-0.075, 0.03], [0.075, 0.03], [-0.06, 0.085], [0.06, 0.085], [-0.09, -0.03], [0.09, -0.03]]) S(x, z).miniTree(0, 0, 0.6, 0x7ab04a);
  // la porte royale et son pont, au sud
  const R = v.T(0, 0.3); R.box(0.12, 0.1, 0.05, 0xf0e4cc, { z: -0.005 }); R.box(0.034, 0.062, 0.054, 0x4a3426, { z: -0.004 }); for (const s of [-1, 1]) for (const d of [0.024, 0.05]) R.cyl(0.005, 0.006, 0.08, 8, BLANC, { x: s * d, z: 0.024 }); R.gable(0.13, 0.03, 0.054, 0xf6ecd8, { y: 0.1, z: -0.005 }); R.box(0.044, 0.012, 0.3, BOIS, { y: 0.02, z: 0.17 }); for (const s of [-1, 1]) R.box(0.004, 0.014, 0.3, 0x8a6a44, { x: s * 0.022, y: 0.03, z: 0.17 }); for (const z of [0.06, 0.16]) R.box(0.03, 0.02, 0.012, 0xd8ccb0, { z });
  arbres(v, 60);
}
/** Sur la côte : la terre derrière (−z), le rocher dans la mer du jeu (+z), au niveau EAUB. */
function phare(v) {
  const T = v.T(0, 0), c = [0.06, 0.24], H = 0.15, EAUB = -0.08, h = (x, z) => { const a = Math.atan2(z - c[1], x - c[0]), d = Math.hypot(x - c[0], z - c[1]) - 0.03 * Math.sin(a * 5) - 0.012 * Math.sin(a * 11); return mel(-0.16, H, lisse((0.43 - d) / 0.25)) + 0.007 * Math.sin(x * 31) * Math.sin(z * 27); };
  relief(v, h, { bord: 0.8, bas: -0.135, roche: [0x9a8f86, 0x867c76, 0xaaa096], raide: 0.022, pas: 0.032 }); v.reserver(disque(c[0], c[1], 0.4, 16)); v.reserver(rect(0, 0.6, 2, 1));
  // les vagues qui se brisent sur le rocher
  for (let i = 0; i < 90; i++) { const a = v.rng.range(-0.5, 3.6), r = v.rng.range(0.3, 0.42), x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r, y = h(x, z); if (z < 0.17 || y > EAUB + 0.012 || y < EAUB - 0.045) continue; const s = v.rng.range(0.009, 0.019); intact(v, () => T.ball(s, i % 3 ? 0xf6fbfd : 0xcfe8f2, { x, y: EAUB + 0.002, z, sy: 0.5, detail: 1 })); }
  // le phare : fût blanc, galerie, lanterne
  const P = v.T(c[0], c[1], 0, 1, Y + H - 0.01); P.cyl(0.15, 0.16, 0.016, 20, 0xd8ccb8); P.cyl(0.1, 0.112, 0.05, 16, 0xeee6d6, { y: 0.016 }); P.torus(0.1, 0.005, 5, 20, BLANC, { y: 0.068, rx: Q }); P.lathe([[0.076, 0], [0.062, 0.1], [0.052, 0.24], [0.047, 0.36], [0.056, 0.385]], 20, BLANC, { y: 0.066 }); for (let i = 0; i < 5; i++) P.box(0.014, 0.024, 0.01, 0x4a6a84, { y: 0.12 + i * 0.066, z: 0.068 - i * 0.0048 }, 'winWarm'); P.box(0.024, 0.044, 0.01, 0x7a4a2a, { y: 0.016, z: 0.106 });
  P.cyl(0.072, 0.06, 0.012, 20, 0xe2d8c8, { y: 0.45 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; P.cyl(0.0016, 0.0016, 0.024, 4, SOMBRE, { x: Math.cos(a) * 0.069, y: 0.462, z: Math.sin(a) * 0.069 }); } P.torus(0.069, 0.002, 4, 20, SOMBRE, { y: 0.486, rx: Q }); P.cyl(0.037, 0.037, 0.06, 12, 0xffe28a, { y: 0.462 }, 'neonGold'); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; P.box(0.003, 0.062, 0.003, SOMBRE, { x: Math.cos(a) * 0.038, y: 0.462, z: Math.sin(a) * 0.038 }); } P.cyl(0.046, 0.044, 0.007, 14, SOMBRE, { y: 0.522 }); P.ball(0.04, 0xb8402f, { y: 0.529, sy: 0.85, detail: 2 }); P.cyl(0.002, 0.003, 0.05, 5, SOMBRE, { y: 0.558 });
  // la maison du gardien, basque, sur la terre ; l'escalier, le ponton
  v.lieu('Maison', (M) => { M.box(0.13, 0.055, 0.09, BLANC); for (const x of [-0.05, -0.017, 0.017, 0.05]) M.box(0.005, 0.055, 0.093, 0xa83028, { x }); M.box(0.132, 0.005, 0.093, 0xa83028, { y: 0.028 }); fen(M, 0.13, 0.055, 0.09, 3, 2, 0, 0xa83028); toit(M, 0.14, 0.1, 0.055, 0.04, 0xc8623c); }, -0.36, -0.3, 0.35, 1.35, 0.14, 0.1);
  v.sol(disque(-0.36, -0.28, 0.17, 16), 0xe6dcc8, { h: 0.003 }); v.sol([[-0.26, -0.28], [-0.2, -0.34], [0.06, -0.12], [0, -0.07]], 0xe6dcc8, { h: 0.0035 });
  for (let i = 0; i < 9; i++) { const u = i / 8, x = mel(0.02, c[0], u), z = mel(-0.12, 0.12, u); T.box(0.05, 0.012, 0.032, 0xe6dcc8, { x, y: Math.max(0.002, h(x, z)) - 0.004, z, ry: 0.16 }); }
  T.box(0.036, 0.008, 0.36, BOIS, { x: -0.46, y: EAUB + 0.03, z: 0.31 }); for (const z of [0.18, 0.28, 0.38, 0.48]) for (const s of [-1, 1]) T.cyl(0.004, 0.004, 0.1, 5, 0x7a5a3a, { x: -0.46 + s * 0.017, y: -0.13 + 0.074, z }); const B = (x, z, r, k) => bateau(v.flot(x, z, r, 1.8), 0, 0, 0, k); B(-0.4, 0.42, 0.1, ROUGE); B(-0.53, 0.36, 0.1, BLEU); B(0.52, 0.52, 0.9, BLANC);
  foule(v, 9, -0.44, -0.28, -0.22, -0.16); intact(v, () => { for (let i = 0; i < 90; i++) { const x = v.rng.range(-0.64, 0.64), z = v.rng.range(-0.7, 0.02); if (rayon(z, x) > 0.68 || h(x, z) > -0.03 || !v.libre(disque(x, z, 0.02, 6))) continue; i % 5 ? T.miniTree(x, z, 0.6, v.rng.pick([0x6f9c4c, 0x5f8c40])) : pin(T, x, 0, z, 0.07); } });
}
function vulcania(v) {
  const t = v.T(-0.02, -0.1), N = 28, H = 0.46, R = [0.29, 0.245, 0.2, 0.15, 0.1, 0.085], Yj = [0, 0.09, 0.19, 0.31, H - 0.02, H], demi = (a0, a1, dx) => {
    const f = (k, sens = 1) => (i, j) => { const a = mel(a0, a1, sens > 0 ? i / N : 1 - i / N), r = R[j] * k; return [dx + Math.cos(a) * r, Yj[j], Math.sin(a) * r]; };
    nappe(v, t, f(1), N, 5, (i, j) => [0x4a4a52, 0x3c3e46, 0x56565e, 0x44464e][(i * 5 + j * 3) % 4]); nappe(v, t, f(0.9, -1), N, 5, (i, j) => [0xf0b43a, 0xe6a42c, 0xf8c858][(i + j * 2) % 3], 'neonGold');
    for (const i of [0, N]) nappe(v, t, (k, j) => f(k ? 0.9 : 1)(i, j), 1, 5, 0x6a6a72); nappe(v, t, (i, k) => f(k ? 0.9 : 1)(i, 5), N, 1, 0x6a6a72);
  };
  v.sol(disque(-0.02, -0.1, 0.4, 20), 0x5a5a62, { h: 0.004, garde: false }); v.sol(disque(-0.02, -0.1, 0.35, 20), 0x74747c, { h: 0.007, garde: false }); v.lieu('Cône', () => {}, -0.02, -0.1, 0, 1, 0.33);
  // le cône de basalte, fendu face au visiteur : dedans, tout est doré
  demi(Q + 0.36, Q + PI - 0.06, -0.035); demi(Q + PI + 0.06, Q + TAU - 0.36, 0.035); t.cyl(0.2, 0.2, 0.008, 24, 0xff7a2a, { y: 0.008 }, 'lava'); t.cyl(0.05, 0.07, 0.03, 10, 0x3c3e46, { y: 0.01 }); t.cyl(0.04, 0.04, 0.004, 10, 0xffa040, { y: 0.04 }, 'lava');
  t.box(0.09, 0.006, 0.42, 0xe8e0d0, { y: 0.016, z: 0.3 }); for (const s of [-1, 1]) t.box(0.004, 0.018, 0.42, 0x9fc3da, { x: s * 0.045, y: 0.022, z: 0.3 }, 'glass');
  // le musée enterré et sa verrière, le lac de cratère, les orgues de basalte
  v.lieu('Musée', (M) => { M.box(0.2, 0.05, 0.12, 0x5a5a62); fen(M, 0.2, 0.05, 0.12, 8, 1, 0, 0xf4c868); M.box(0.21, 0.006, 0.13, 0x44464e, { y: 0.05 }); M.gable(0.12, 0.05, 0.19, 0x9fd0e8, { y: 0.056, ry: Q }, 'glass'); for (let i = 0; i < 7; i++) M.box(0.004, 0.004, 0.13, BLANC, { x: (i - 3) * 0.031, y: 0.056 }); }, 0.43, 0.14, -0.35, 1, 0.21, 0.13);
  v.lieu('Lac', (L) => { L.torus(0.088, 0.018, 6, 20, 0x5a5a62, { rx: Q }); L.cyl(0.085, 0.085, 0.006, 20, 0x3aa8b0, { y: 0.004 }); for (let i = 0; i < 4; i++) L.ball(0.012, 0x44464e, { x: Math.cos(i * 1.6) * 0.09, y: 0.012, z: Math.sin(i * 1.6) * 0.09, detail: 0 }); }, -0.38, 0.27, 0, 1, 0.11);
  v.sol([[0.08, 0.36], [0.3, 0.28], [0.3, 0.44], [0.08, 0.52]], 0xe0d8c8, { h: 0.004 }); foule(v, 22, 0.1, 0.28, 0.34, 0.43); 
  for (const [x, z] of [[-0.45, -0.18], [-0.42, -0.34], [0.42, -0.2], [0.36, -0.4], [-0.16, 0.44], [-0.24, -0.5]]) { const P = v.T(x, z, v.rng() * 6); v.reserver(disque(x, z, 0.045)); for (let i = 0; i < 9; i++) P.cyl(0.011, 0.011, 0.02 + ((i * 7) % 5) * 0.012, 6, [0x4a4a52, 0x5a5a62, 0x3c3e46][i % 3], { x: ((i % 3) - 1) * 0.02 + (i > 5 ? 0.01 : 0), z: (Math.floor(i / 3) - 1) * 0.018 }); }
  arbres(v, 60);
}
function oceanopolis(v) {
  const T = v.T(0, 0), CO = [0xe8744e, 0xdc6240, 0xf08a62], ACIER = 0xdfe6ea, zc = -0.14;
  // la mer et son quai ; le crabe la regarde
  eau(v, [[-0.7, 0.4], [0.7, 0.4], [0.7, 0.8], [-0.7, 0.8]]); v.sol(rect(0, 0.385, 1.4, 0.035), 0xe2ddd0, { h: 0.012 }); v.sol(disque(0, zc + 0.1, 0.46, 24), 0xe0e2de, { garde: false });
  v.lieu('Carapace', () => {}, 0, zc, 0, 1, 0.56, 0.36);
  // la carapace : une large coque de métal corail, ses nervures d'acier et ses quartiers de verre
  const N = 40, V = 7, dome = (a, u, e = 0) => { const b = u * Q, c = Math.cos(b) ** 0.75, s = Math.sin(a), k = 1 + 0.05 * Math.cos(10 * a) * c; return [Math.cos(a) * (0.33 + e) * c * k, 0.05 + Math.sin(b) * (0.16 + e), zc + s * (s > 0 ? 0.19 : 0.23) * (1 + e * 4) * c * k]; };
  const verre = (i, j) => j > 1 && j < 6 && i % 8 > 1 && i % 8 < 6;
  nappe(v, T, (i, j) => dome((i / N) * TAU, j / V), N, V, (i, j) => (verre(i, j) ? null : CO[(i + j * 2) % 3])); nappe(v, T, (i, j) => dome((i / N) * TAU, j / V, -0.003), N, V, (i, j) => (verre(i, j) ? 0x7cc8e4 : null), 'glass');
  nappe(v, T, (i, j) => { const a = (i / N) * TAU, [x, , z] = dome(a, 0, -0.02); return [x, j * 0.056, z]; }, N, 1, (i) => (i % 2 ? 0x8fcbe0 : 0x74b4cf)); T.box(0.36, 0.1, 0.2, 0x2a6f96, { y: 0.01, z: zc }); // (l'aquarium qu'on devine sous le verre)
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; let p = null; for (let j = 0; j <= 7; j++) { const q = dome(a, j / 7, 0.004); if (p) T.rod(...p, ...q, 0.006, 0.006, ACIER, { seg: 5 }); p = q; } }
  // les deux yeux : des belvédères au bout de leur tige
  for (const s of [-1, 1]) { T.rod(s * 0.07, 0.14, zc + 0.12, s * 0.09, 0.27, zc + 0.19, 0.012, 0.01, CO[0], { seg: 8 }); T.ball(0.034, BLANC, { x: s * 0.09, y: 0.29, z: zc + 0.2, detail: 2 }); T.ball(0.018, 0x24384c, { x: s * 0.094, y: 0.294, z: zc + 0.222, detail: 1 }); }
  // huit pattes : des galeries coudées, verre et acier
  for (const s of [-1, 1]) [[0.3, -0.12, 0.5, -0.3], [0.32, -0.02, 0.56, -0.13], [0.32, 0.08, 0.57, 0.05]].forEach(([x, z, u, w]) => { const g = [s * (x + (u - x) * 0.5), 0.15, zc + 0.02 + (z + w) / 2 - 0.02]; T.rod(s * (x - 0.03), 0.08, zc + z, ...g, 0.026, 0.024, CO[1], { seg: 8 }); T.ball(0.03, ACIER, { x: g[0], y: g[1], z: g[2], detail: 1 }); T.rod(...g, s * u, 0, zc + w, 0.022, 0.009, 0x8fd0e8, { seg: 8 }); T.rod(...g, s * u, 0, zc + w, 0.012, 0.01, CO[2], { seg: 6 }); });
  // les pinces : deux bras qui enserrent chacun un bassin rond
  for (const s of [-1, 1]) {
    const X = s * 0.33, Z = 0.21, r = 0.115; T.rod(s * 0.25, 0.07, zc + 0.12, s * 0.42, 0.11, 0.04, 0.03, 0.034, CO[1], { seg: 9 }); T.ball(0.04, ACIER, { x: s * 0.42, y: 0.11, z: 0.04, detail: 1 });
    v.lieu('Bassin ' + s, (B) => { B.cyl(r + 0.012, r + 0.016, 0.022, 28, 0xeef0ee); B.cyl(r, r, 0.024, 28, 0x2f9cc4); B.cyl(0.036, 0.046, 0.034, 9, 0xb4a894, { x: s * 0.03, z: -0.02 }); }, X, Z, 0, 1, 0.13);
    for (const [a0, a1] of [[-1.35, 0.75], [-1.75, -3.75]]) nappe(v, T, (i, j) => { const u = i / 12, a = mel(a0, a1, u) * s + (s < 0 ? PI : 0), e = 0.044 * Math.sin(PI * (0.3 + 0.7 * u)) ** 0.8, b = (j / 8) * TAU * Math.sign((a1 - a0) * s), R = r + 0.03 + Math.cos(b) * e * 0.75; return [X + Math.cos(a) * R, 0.055 + Math.sin(b) * e * 1.2, Z + Math.sin(a) * R]; }, 12, 8, (i, j) => (i > 10 ? BLANC : CO[(i + j) % 3]));
    const phoque = (x, y, z, ry, c) => { const P = v.T(x, z, ry, 1, Y + y); fuseau(v, P, [[-0.036, 0.004, 0.003, 0.002], [-0.02, 0.008, 0.009, 0.008], [0.004, 0.012, 0.013, 0.012], [0.02, 0.02, 0.009, 0.01], [0.034, 0.026, 0.002, 0.003]], 8, c); P.box(0.03, 0.002, 0.009, c, { y: 0.004, z: 0.008 }); P.box(0.016, 0.002, 0.008, c, { y: 0.005, z: -0.038 }); P.ball(0.0022, SOMBRE, { y: 0.027, z: 0.034, detail: 0 }); };
    phoque(X + s * 0.03, 0.032, Z - 0.015, s * 0.6, 0x7a848e); phoque(X - s * 0.045, 0.02, Z + 0.04, -s * 1.1, 0xb8a894); phoque(X + s * 0.03, 0.02, Z + 0.06, 2, 0x5a6470);
  }
  // l'entrée, la voile du parvis, le quai et ses bateaux
  T.box(0.12, 0.07, 0.03, ACIER, { z: zc + 0.2 }); T.box(0.1, 0.055, 0.034, VITRE, { z: zc + 0.2 }, 'winWarm'); for (let i = 0; i < 3; i++) drap(T, -0.06 + i * 0.05, 0.31, 0.12, [[0x2f9cc4, BLANC, 0x2f9cc4], TRICOLORE, [CO[0], BLANC, CO[0]]][i]);
  T.box(0.03, 0.006, 0.17, BOIS, { y: 0.012, z: 0.48 }); T.box(0.24, 0.006, 0.03, BOIS, { y: 0.012, z: 0.55 }); bateau(v.T(-0.13, 0.49, 0.1, 1.7), 0, 0, 0, BLANC); bateau(v.T(0.14, 0.49, -0.1, 1.7), 0, 0, 0, BLEU);
  v.mobile((B) => { B.box(0.034, 0.014, 0.12, 0xf0b030); B.box(0.026, 0.018, 0.04, BLANC, { y: 0.014, z: 0.01 }); B.box(0.005, 0.05, 0.005, SOMBRE, { y: 0.02, z: -0.03 }); }, [[-0.36, 0.5], [-0.24, 0.47]], { retour: true, v: 0.015, y: Y + 0.006 });
  foule(v, 26, -0.14, 0.14, 0.13, 0.35); arbres(v, 60);
}
// ── Les quatre merveilles uniques de l'archipel ──────────────────────────────
/** La distance d'un point à la ligne P ([x, z, …]…), et où elle y est la plus proche. */
function versLigne(P, x, z) {
  let d = 9, m = 0; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], u = b[0] - a[0], w = b[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * w) / (u * u + w * w || 1))), e = Math.hypot(x - a[0] - u * f, z - a[1] - w * f); if (e < d) { d = e; m = i - 1 + f; } }
  return [d, m];
}
const TABLIER = 0.33, LACET = [[0.87, 0], [0.8, 0], [0.74, 0.04], [0.715, 0.14], [0.7, 0.3], [0.67, 0.4], [0.605, 0.435], [0.545, 0.4], [0.52, 0.3], [0.52, 0.15], [0.5, 0.045], [0.44, 0]];
/** La route du viaduc, du bout −x au bout +x : [x, z, y]… ; sur chaque rive, un lacet la mène en haut du plateau, du côté que la rivière laisse libre. bouts : la hauteur du sol à chaque bout (+x, −x). */
function routeViaduc(P, bouts) {
  const rive = (s) => { const l = (c) => versLigne(P, s * 0.55, c * 0.36)[0], c = l(1) >= l(-1) ? 1 : -1; let L = LACET.map(([x, z]) => [s * x, c * z]); for (let k = 0; k < 2; k++) L = [L[0], ...L.slice(1).flatMap((q, i) => [0.25, 0.75].map((f) => [mel(L[i][0], q[0], f), mel(L[i][1], q[1], f)])), L.at(-1)];
    let d = 0; const S = L.map((q, i) => (d += i ? Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0)), y0 = Math.max(0, bouts[s > 0 ? 0 : 1]) - 0.0155, pente = (u) => { const e = 0.08, t = Math.max(0, Math.min(1, u)); return (t < e ? t * t / (2 * e) : t > 1 - e ? 1 - e - (1 - t) ** 2 / (2 * e) : t - e / 2) / (1 - e); }; // (une pente égale, adoucie en bas et en haut)
    return { c, L: L.map((q, i) => [...q, mel(y0, TABLIER, pente((S[i] - 0.05) / (d - 0.12)))]) }; };
  const [A, B] = [rive(-1), rive(1)]; return { route: [...A.L, ...B.L.reverse()], n: A.L.length, sens: { 1: B.c, [-1]: A.c } };
}
/** Sur la rivière du jeu, comme le pont du Gard, d'un plateau à l'autre ; x : le long du tablier, d'une route à l'autre (merveilles_jeu.js : v.cours, v.bouts). */
function millau(v) {
  const P = v.cours, D = TABLIER, W = P.reduce((m, p) => Math.max(m, p[3]), 0), { route, n, sens } = routeViaduc(P, v.bouts), T = v.T(0, 0), rive = (x, z) => versLigne(P, x, z)[0] - W, bouts = [route.slice(0, n), route.slice(n)]; v.route = route;
  const h = (x, z) => { // deux plateaux à falaises, la vallée entre eux ; la route y est taillée
    const s = x < 0 ? -1 : 1, c = z * sens[s], lim = 0.87 - 0.13 * lisse((c + 0.13) / 0.1) * lisse((0.6 - c) / 0.1), nat = (D - 0.004) * lisse((rive(x, z) - 0.05) / 0.14) * lisse((Math.abs(x) + 0.03 * Math.sin(z * 11) - 0.31) / 0.12) * lisse((lim - rayon(x, z)) / 0.22);
    let q = 0, t = 0, d = 9; for (const [a, b, y] of bouts[s < 0 ? 0 : 1]) { const e = Math.hypot(x - a, z - b), w = 1 / (e + 0.004) ** 5; q += w * y; t += w; d = Math.min(d, e); }
    return mel(q / t - 0.007, nat, lisse((d - 0.046) / 0.06));
  };
  v.solChantier = (x, z) => Math.max(0, h(x, z)); for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], g = Math.hypot(b[0] - a[0], b[1] - a[1]); if (g > 1e-4) v.reserver(rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, W * 2.2, g, Math.atan2(b[0] - a[0], b[1] - a[1]))); }
  if (v.terre) for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]]; T.box(W * 2, 0.004, b[1] - a[1], EAUX, { x: (a[0] + b[0]) / 2, y: -0.022, z: (a[1] + b[1]) / 2 }, 'water'); } // (une partie d'avant, où il était à terre : sa petite rivière)
  relief(v, (x, z) => { const y = h(x, z); return y - 0.02 * (1 - lisse(y / 0.05)); }, { bord: 0.86, bas: -0.019, pas: 0.03, roche: [0xd8c8a8, 0xccba98, 0xe2d4b6], raide: 0.03 }); v.reserver(rect(0, 0, 1.3, 0.1));
  // la route en lacet
  intact(v, () => { for (const L of bouts) { const bande = (e, dy, col, k0 = 0, pas = 1) => { const F = []; for (let i = 1 + k0; i < L.length; i += pas) { const C = (k) => { const a = L[Math.max(0, k - 1)], b = L[Math.min(L.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = [-(b[1] - a[1]) / l * e, (b[0] - a[0]) / l * e]; return [[L[k][0] - w[0], L[k][2] + dy, L[k][1] - w[1]], [L[k][0] + w[0], L[k][2] + dy, L[k][1] + w[1]]]; }, [a, b] = C(i - 1), [c, d] = C(i); F.push([[a, b, d, c], col]); } facettes(v, T, F); }; bande(0.033, -0.0014, 0xd8d2c4); bande(0.025, 0, 0x5c6068); bande(0.0018, 0.0012, 0xf0e9d8, 0, 3); } });
  // le tablier fin, les piles fendues, les mâts et leurs haubans en éventail
  T.box(0.94, 0.01, 0.07, 0x8a929c, { y: D - 0.013 }); T.box(0.94, 0.01, 0.044, BLANC, { y: D - 0.021 }); T.box(0.94, 0.003, 0.05, 0x5c6068, { y: D - 0.003 }); for (const s of [-1, 1]) T.box(0.94, 0.012, 0.0025, 0xe8f0f4, { y: D - 0.003, z: s * 0.0345 }); T.box(0.94, 0.004, 0.003, BLANC, { y: D - 0.003 });
  for (const x of [-0.34, -0.17, 0, 0.17, 0.34]) { const b = Math.max(-0.03, h(x, 0) - 0.01), u = D - 0.022, m = b + (u - b) * 0.6; if (rive(x, 0) < 0.03) T.cyl(0.04, 0.044, 0.026, 10, GRIS, { x, y: -0.044 }); T.tronc(0.036, m - b, 0.046, 0.026, 0.036, 0xf2f0ea, { x, y: b }); for (const s of [-1, 1]) { T.rod(x + s * 0.006, m - 0.005, 0, x + s * 0.017, u, 0, 0.009, 0.006, 0xf2f0ea, { seg: 6 }); T.rod(x + s * 0.017, D, 0, x, D + 0.09, 0, 0.005, 0.004, BLANC, { seg: 6 }); for (let k = 1; k <= 6; k++) T.rod(x + s * (0.012 + k * 0.0115), D + 0.001, 0, x, D + 0.075 + k * 0.02, 0, 0.0013, 0.0013, 0xfafafa, { seg: 3 }); } T.box(0.05, 0.006, 0.044, BLANC, { x, y: u - 0.002 }); T.rod(x, D + 0.085, 0, x, D + 0.215, 0, 0.0055, 0.003, BLANC, { seg: 6 }); }
  // au fond de la vallée, le long de la rivière : un village, son clocher, des champs
  const plat = (x, z, r) => rayon(x, z) < 0.76 && Math.abs(z) > 0.12 && rive(x, z) > r && Math.max(...disque(x, z, r, 6).map((p) => h(...p))) < 0.003 && v.libre(disque(x, z, r, 6)), rng = v.rng, cherche = (r, k, f) => { for (let i = 0, m = 0; i < 900 && m < k; i++) { const x = rng.range(-0.6, 0.6), z = rng.range(-0.75, 0.75); if (plat(x, z, r)) { v.reserver(disque(x, z, r, 6)); f(v.T(x, z, rng.range(0, PI), 1, -0.004), m++); } } };
  cherche(0.045, 1, (V) => { V.box(0.066, 0.036, 0.036, 0xf4e6cc); V.gable(0.044, 0.022, 0.07, 0xc8623c, { y: 0.036, ry: Q }); V.box(0.026, 0.09, 0.026, 0xeadcc0, { x: -0.04 }); V.cone(0.022, 0.042, 4, 0xc8623c, { x: -0.04, y: 0.09, ry: PI / 4 }); });
  cherche(0.036, 8, (V) => { const w = rng.range(0.042, 0.054); V.box(w, 0.034, 0.036, rng.pick([0xf0dcb8, 0xe8c8a0, 0xf4e6cc, 0xe8d0a8])); V.gable(0.044, 0.02, w + 0.006, 0xc8623c, { y: 0.034, ry: Q }); });
  cherche(0.05, 5, (V, i) => V.box(0.08, 0.004, 0.055, [0xe8c85a, 0xd8b04a, 0xc8d464][i % 3]));
  intact(v, () => { for (let i = 0; i < 420; i++) { const x = rng.range(-0.84, 0.84), z = rng.range(-0.84, 0.84), y = h(x, z); if (rayon(x, z) > 0.82 || Math.abs(z) < 0.07 && Math.abs(x) < 0.5 || versLigne(route, x, z)[0] < 0.055 || (y < 0.05 && (i % 3 || !plat(x, z, 0.014)))) continue; i % 3 ? T.miniTree(x, z, 0.55, rng.pick([0x6f9c3c, 0x5f8c36, 0x86a84a]), Math.max(-0.028, y - 0.004)) : pin(T, x, Math.max(-0.028, y - 0.004), z, 0.05, 0.02); } });
}
function montsaintmichel(v) {
  const T = v.T(0, 0), rng = v.rng, zs = -0.05, h = (x, z) => { const d = Math.hypot(x, z - zs) / 0.383; return d < 1 ? Math.min(0.235, 0.27 * (1 - d) ** 0.85 + 0.022) : -1; };
  v.sol(hexa(0.68), 0xdcc898, { h: 0.001, garde: false }); eau(v, [[-0.7, -0.8], [0.7, -0.8], [0.7, -0.1], [0.5, -0.36], [-0.5, -0.36], [-0.7, 0]], 0.006); eau(v, [[-0.7, 0.08], [-0.42, 0.36], [-0.16, 0.46], [-0.14, 0.8], [-0.7, 0.8]], 0.006); eau(v, [[0.7, 0.1], [0.44, 0.34], [0.2, 0.5], [0.24, 0.8], [0.7, 0.8]], 0.006); v.reserver(disque(0, zs, 0.42, 16));
  relief(v, h, { herbe: [0x7a9a50, 0x6c8c46, 0x88a65a], roche: [0xa89c88, 0x988c7a, 0xb4a894], raide: 0.021, pas: 0.03 });
  // les remparts et leurs tours, au ras de l'eau
  const M = 26, pt = (i) => { const a = (i / M) * TAU, R = 0.405 + 0.018 * Math.sin(a * 4); return [Math.cos(a) * R, zs + Math.sin(a) * R]; };
  for (let i = 0; i < M; i++) { const [x, z] = pt(i), [u, w] = pt(i + 1), l = Math.hypot(u - x, w - z), P = v.T((x + u) / 2, (z + w) / 2, Math.atan2(-(w - z), u - x)); P.box(l + 0.006, 0.055, 0.016, 0xcfc2a6); for (let k = 0; k < 4; k++) P.box(l / 8, 0.009, 0.018, 0xdcd0b4, { x: (k - 1.5) * l / 4, y: 0.055 }); if (i % 4 === 1) { T.cyl(0.026, 0.03, 0.08, 10, 0xd8ccb0, { x, z }); T.cone(0.031, 0.036, 10, 0x5a6470, { x, y: 0.08, z }); } }
  // les maisons du village, en étages du côté sud ; les arbres au nord
  [0.345, 0.285, 0.23, 0.185].forEach((r, e) => { for (let a = -0.35 + e * 0.05; a < PI + 0.35; a += 0.052 / r) { const d = r + rng.range(-0.014, 0.014), x = Math.cos(a) * d, z = zs + Math.sin(a) * d; if (rng() < 0.2) { T.miniTree(x, z, rng.range(0.45, 0.65), 0x6f9c44, h(x, z) - 0.006); continue; } const w = rng.range(0.036, 0.046), H = rng.range(0.036, 0.066), P = v.T(x, z, Q - a + rng.range(-0.3, 0.3), 1, Y + h(x, z) - 0.022); P.box(w, H + 0.02, 0.036, rng.pick([0xe6d8bc, 0xd8c8a8, 0xeee2ca, 0xcfc0a4])); fen(P, w, H, 0.036, 2, 2, 0.02, 0x5a6a7a); P.gable(0.042, 0.026, w + 0.004, rng.pick([0x56606c, 0x646e7a, 0x4a545e]), { y: H + 0.02, ry: Q }); if (rng() < 0.5) P.box(0.007, 0.02, 0.007, 0xb89a80, { x: w * 0.3, y: H + 0.034 }); } });
  for (let i = 0; i < 70; i++) { const a = rng.range(PI + 0.4, TAU - 0.4), r = rng.range(0.2, 0.37), x = Math.cos(a) * r, z = zs + Math.sin(a) * r; T.miniTree(x, z, 0.62, rng.pick([0x5f8c3c, 0x6f9c44, 0x4f7c38]), h(x, z) - 0.006); }
  // l'abbaye : la Merveille, la nef, le clocher et sa flèche, l'archange doré
  const A = v.T(0, zs, 0, 1, Y + 0.2), P1 = 0xdccfb0, P2 = 0xe6dabe; A.box(0.27, 0.075, 0.2, 0xcfc2a2); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) A.box(0.012, 0.085, 0.016, P2, { x: -0.122 + i * 0.035, z: s * 0.104 }); fen4(A, 0.27, 0.05, 0.2, 9, 1, 0.026, 0x5a6470); A.box(0.274, 0.006, 0.204, P2, { y: 0.075 });
  A.box(0.13, 0.075, 0.065, P1, { x: -0.06, y: 0.08, z: -0.062 }); fen4(A, 0.13, 0.075, 0.065, 5, 2, 0.08, 0x5a6470, -0.06, -0.062); toit(A, 0.13, 0.065, 0.155, 0.045, ARDOISE, -0.06, -0.062);
  A.box(0.24, 0.07, 0.07, P2, { y: 0.08, z: 0.03 }); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { A.box(0.007, 0.06, 0.02, P1, { x: -0.105 + i * 0.035, y: 0.08, z: 0.03 + s * 0.044 }); A.box(0.012, 0.034, 0.004, 0x4a5a70, { x: -0.0875 + i * 0.035, y: 0.1, z: 0.03 + s * 0.036 }, 'winWarm'); } toit(A, 0.24, 0.07, 0.15, 0.05, ARDOISE, 0, 0.03); A.box(0.07, 0.07, 0.15, P2, { x: 0.05, y: 0.08, z: 0.02 }); A.gable(0.076, 0.05, 0.154, ARDOISE, { x: 0.05, y: 0.15, z: 0.02 });
  A.box(0.056, 0.15, 0.056, P2, { x: 0.05, y: 0.12, z: 0.03 }); for (const y of [0.2, 0.235]) for (const d of [-0.012, 0.012]) { A.box(0.01, 0.024, 0.058, 0x4a5464, { x: 0.05 + d, y, z: 0.03 }); A.box(0.058, 0.024, 0.01, 0x4a5464, { x: 0.05, y, z: 0.03 + d }); } A.box(0.064, 0.008, 0.064, P1, { x: 0.05, y: 0.27, z: 0.03 }); for (const a of [-1, 1]) for (const b of [-1, 1]) A.cone(0.007, 0.036, 4, ARDOISE, { x: 0.05 + a * 0.026, y: 0.278, z: 0.03 + b * 0.026 }); A.cone(0.03, 0.17, 8, 0x4e6e74, { x: 0.05, y: 0.278, z: 0.03 }); A.ball(0.008, 0xffd040, { x: 0.05, y: 0.45, z: 0.03, sy: 1.6, detail: 1 }, 'neonGold'); for (const s of [-1, 1]) A.box(0.012, 0.012, 0.002, 0xffd040, { x: 0.05 + s * 0.008, y: 0.452, z: 0.03, rz: s * 0.6 }, 'neonGold');
  // la passerelle vers la terre, la porte
  T.box(0.05, 0.007, 0.32, BOIS, { y: 0.026, z: 0.52 }); for (let z = 0.4; z < 0.68; z += 0.05) for (const s of [-1, 1]) T.cyl(0.003, 0.003, 0.028, 5, 0x8a7a68, { x: s * 0.02, z }); T.box(0.07, 0.075, 0.03, 0xdcd0b4, { z: 0.352 }); T.box(0.028, 0.05, 0.034, 0x4a3a2c, { z: 0.353 }); v.mobile((B) => { B.box(0.02, 0.018, 0.05, 0xc8b08a); B.box(0.0205, 0.008, 0.044, 0x35404e, { y: 0.008 }); }, [[0, 0.41], [0, 0.62]], { retour: true, v: 0.03, pauses: [[0, 4]], y: Y + 0.033 });
  gens(v, [[0.12, 0.42], [0.14, 0.43], [0.13, 0.46], [-0.1, 0.4], [-0.12, 0.42], [0.1, 0.5]]); for (const [x, z] of [[-0.4, 0.46], [0.42, 0.44]]) bateau(v.T(x, z, 0.8, 1.6), 0, 0, 0, BLANC);
}
function chambord(v) {
  const T = v.T(0, 0), P1 = 0xf4ecd8, P3 = 0xe0d2b4, TOIT = 0x4e6280, V2 = 0x5a7088;
  const tour = (T, r, h) => { T.cyl(r, r * 1.04, h, 18, P1); for (const y of [0.36, 0.68, 1]) T.torus(r * 1.01, 0.004, 4, 18, P3, { y: h * y, rx: Q }); for (const y of [0.1, 0.44, 0.76]) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; T.box(r * 0.2, h * 0.17, 0.006, V2, { x: Math.sin(a) * r, y: h * y, z: Math.cos(a) * r, ry: a }, 'winWarm'); } T.cone(r * 1.1, h * 0.62, 18, TOIT, { y: h }); T.cyl(r * 0.2, r * 0.24, r * 0.5, 8, P1, { y: h * 1.62 - r * 0.28 }); T.cone(r * 0.26, r * 0.7, 8, TOIT, { y: h * 1.62 + r * 0.2 }); };
  eau(v, [[-0.6, 0.2], [0.6, 0.2], [0.6, 0.3], [-0.6, 0.3]], 0.007); v.sol(rect(0, -0.12, 1.0, 0.56), 0xe8dec6, { h: 0.006, garde: false });
  const mur = (T, l, h, d, n) => { T.box(l, h, d, P1); fen4(T, l, h, d, n, 3, 0, V2); T.box(l + 0.006, 0.006, d + 0.006, P3, { y: h }); };
  // le donjon carré et ses quatre grosses tours ; sur le toit, une forêt de cheminées et de lanternes
  v.lieu('Donjon', (D) => {
    mur(D, 0.3, 0.17, 0.3, 11); D.box(0.26, 0.018, 0.26, P1, { y: 0.17 }); for (const a of [-1, 1]) for (const b of [-1, 1]) tour(decale(D, a * 0.15, 0, b * 0.15), 0.064, 0.18);
    croupe(D, 0.2, 0.2, 0.188, 0.07, TOIT, 0, 0, 0.5); for (const [x, z] of [[-0.09, 0.02], [0.09, 0.02], [-0.05, 0.1], [0.05, 0.1], [-0.05, -0.1], [0.05, -0.1], [-0.09, -0.06], [0.09, -0.06], [0, 0.11], [0, -0.11]]) { const h = 0.08 + Math.abs(x * 0.3 + z * 0.2); D.box(0.02, h, 0.014, P1, { x, y: 0.18, z }); D.box(0.024, 0.006, 0.018, TOIT, { x, y: 0.18 + h * 0.6, z }); D.box(0.024, 0.006, 0.018, P3, { x, y: 0.18 + h, z }); }
    D.cyl(0.036, 0.04, 0.05, 8, P1, { y: 0.24 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; D.rod(Math.cos(a) * 0.044, 0.25, Math.sin(a) * 0.044, Math.cos(a) * 0.022, 0.34, Math.sin(a) * 0.022, 0.005, 0.004, P1); } D.cyl(0.021, 0.023, 0.06, 8, 0x8fb0c8, { y: 0.29 }, 'winWarm'); D.cyl(0.027, 0.027, 0.006, 8, P1, { y: 0.35 }); D.cone(0.022, 0.05, 8, P1, { y: 0.356 }); D.ball(0.007, OR, { y: 0.41, detail: 1 }, 'neonGold');
    D.box(0.05, 0.09, 0.012, 0xfaf4e4, { z: 0.153 }); D.box(0.026, 0.05, 0.016, 0x6a4a34, { z: 0.153 });
  }, 0, -0.08, 0, 1.12, 0.42, 0.42);
  // l'enceinte basse et ses tours d'angle
  for (const s of [-1, 1]) { v.lieu('Aile ' + s, (A) => { mur(A, 0.19, 0.1, 0.09, 7); croupe(A, 0.19, 0.09, 0.106, 0.05, TOIT, 0, 0, 0.84); for (const x of [-0.05, 0.03]) A.box(0.014, 0.06, 0.012, P1, { x, y: 0.12 }); }, s * 0.32, 0.06, 0, 1, 0.13, 0.09); v.lieu('Tour ' + s, (A) => tour(A, 0.06, 0.12), s * 0.45, 0.06, 0, 1, 0.055); v.lieu('Retour ' + s, (A) => { mur(A, 0.3, 0.07, 0.06, 9); croupe(A, 0.3, 0.06, 0.076, 0.03, TOIT, 0, 0, 0.88); }, s * 0.45, -0.18, Q, 1, 0.3, 0.06); }
  v.lieu('Fond', (A) => { mur(A, 0.8, 0.05, 0.05, 26); toit(A, 0.8, 0.05, 0.056, 0.026, TOIT); }, 0, -0.38, 0, 1, 0.8, 0.05);
  // le pont, le canal et les jardins à la française
  T.box(0.07, 0.014, 0.13, 0xe8dcc0, { y: 0.008, z: 0.25 }); for (const s of [-1, 1]) T.box(0.006, 0.012, 0.13, P1, { x: s * 0.033, y: 0.022, z: 0.25 }); v.sol(rect(0, 0.45, 0.07, 0.28), 0xf0e6cc, { h: 0.004 }); for (const s of [-1, 1]) { parterre(v, s * 0.15, 0.4, 0.19, 0.13); parterre(v, s * 0.34, 0.38, 0.14, 0.11); parterre(v, s * 0.12, 0.53, 0.13, 0.09); } bateau(v.T(-0.32, 0.25, 1.4, 1.3), 0, 0, 0, BOIS);
  foule(v, 14, -0.03, 0.03, 0.32, 0.56); arbres(v, 60);
}
function iter(v) {
  const T = v.T(0, 0), VI = 0xb060ff;
  v.sol([[-0.56, -0.5], [0.56, -0.5], [0.62, 0.1], [0.4, 0.5], [-0.4, 0.5], [-0.62, 0.1]], 0xd2d4d6, { h: 0.003, garde: false });
  // le grand hall : bandes d'acier miroir et sombres, sa porte ouverte sur la lueur
  v.lieu('Hall', (H) => { const w = 0.54, h = 0.3, d = 0.22, k = (i) => 0.55 + 0.45 * Math.abs(Math.sin(i * 1.3)); H.box(w, h, d, 0xc8d0d8); for (let i = 0; i < 18; i++) for (const s of [-1, 1]) H.box(0.017, h * k(i), 0.004, i % 3 ? 0x5a6478 : 0x7a86a0, { x: (i - 8.5) * 0.0295, y: h * (1 - k(i)), z: s * (d / 2 + 0.001) }); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) H.box(0.004, h * (0.5 + 0.07 * i), 0.017, 0x5a6478, { x: s * (w / 2 + 0.001), y: h * (0.5 - 0.07 * i), z: (i - 3) * 0.03 }); H.box(w + 0.012, 0.012, d + 0.012, 0xf0f2f4, { y: h }); H.box(0.16, 0.13, 0.008, 0x2a2440, { z: d / 2 + 0.002 }); H.box(0.14, 0.11, 0.01, VI, { y: 0.004, z: d / 2 + 0.003 }, 'neonViolet'); for (let i = 0; i < 5; i++) H.box(0.03, 0.02, 0.06, 0xd8dce0, { x: -0.2 + i * 0.1, y: h + 0.012, z: -0.03 }); }, -0.04, -0.34, 0, 1, 0.55, 0.23);
  // le tokamak, à ciel ouvert dans sa fosse : le plasma violet, les bobines en D (deux ôtées : on voit dedans), les anneaux
  v.lieu('Tokamak', (K) => {
    K.cyl(0.25, 0.25, 0.012, 36, 0xeef0f2); K.cyl(0.225, 0.225, 0.014, 36, 0x3a3e4c); K.torus(0.24, 0.006, 5, 36, 0xf2c94c, { y: 0.014, rx: Q }); const y = 0.13, R = 0.128;
    K.torus(R, 0.036, 12, 40, 0xd890ff, { y, rx: Q }, 'neonViolet'); K.torus(R, 0.05, 10, 40, 0xb890ff, { y, rx: Q }, 'glass'); K.cyl(0.03, 0.03, 0.2, 14, 0xd87a3a, { y: 0.03 }, 'metal'); K.cyl(0.036, 0.036, 0.01, 14, GRIS, { y: 0.23 });
    const D = [[0.044, -0.07], [0.044, 0.07], [0.075, 0.095], [0.13, 0.095], [0.18, 0.06], [0.2, 0], [0.18, -0.06], [0.13, -0.095], [0.075, -0.095]]; for (let k = 0; k < 14; k++) { if (k === 2 || k === 3) continue; const a = (k / 14) * TAU, c = Math.cos(a), s = Math.sin(a); D.forEach((p, i) => { const q = D[(i + 1) % D.length]; K.rod(c * p[0], y + p[1], s * p[0], c * q[0], y + q[1], s * q[0], 0.0095, 0.0095, k % 2 ? 0xe2e6ea : 0xc2cad2, { seg: 6 }); }); K.rod(c * 0.18, 0.012, s * 0.18, c * 0.175, y - 0.062, s * 0.175, 0.008, 0.008, 0x5a6478); }
    for (const [r, h] of [[0.165, 0.108], [0.165, -0.108], [0.215, 0.045], [0.215, -0.045]]) K.torus(r, 0.007, 6, 36, 0xe08a3a, { y: y + h, rx: Q });
  }, 0, 0.14, 0, 1.12, 0.25);
  { const P = v.T(0, 0.14); for (const x of [-0.31, 0.31]) { for (const z of [-0.03, 0.03]) P.rod(x, 0, z * 2, x, 0.34, z, 0.006, 0.005, 0xf2b01e); P.box(0.02, 0.012, 0.13, SOMBRE, { x }); v.reserver(rect(x, 0.14, 0.03, 0.14)); } for (const z of [-0.018, 0.018]) P.box(0.66, 0.018, 0.008, 0xf2b01e, { y: 0.335, z }); for (let i = 0; i < 16; i++) P.box(0.004, 0.012, 0.036, 0xd89a14, { x: (i - 7.5) * 0.04, y: 0.338 }); P.box(0.06, 0.024, 0.05, SOMBRE, { x: 0.1, y: 0.353 }); P.rod(0.1, 0.35, 0, 0.1, 0.3, 0, 0.002, 0.002, SOMBRE); P.box(0.014, 0.014, 0.014, ROUGE, { x: 0.1, y: 0.29 }); } // (le pont roulant)
  // les cuves d'hélium, le poste électrique, les bureaux, les drapeaux des pays
  v.lieu('Cryogénie', (C2) => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.05; C2.cyl(0.022, 0.022, 0.075, 12, BLANC, { x }); C2.ball(0.022, BLANC, { x, y: 0.075, sy: 0.5, detail: 1 }); C2.torus(0.0225, 0.002, 4, 12, 0x3fa8c8, { x, y: 0.05, rx: Q }); } C2.box(0.2, 0.006, 0.01, 0x3fa8c8, { y: 0.02, z: 0.03 }); }, 0.46, -0.1, Q, 1, 0.21, 0.06);
  v.lieu('Poste', (P) => { P.box(0.13, 0.003, 0.18, 0xb8b4aa); for (let i = 0; i < 3; i++) { P.box(0.034, 0.034, 0.034, 0x8a98a4, { x: 0.02, z: (i - 1) * 0.055 }); for (const s of [-1, 0, 1]) P.cyl(0.003, 0.004, 0.018, 6, 0xb86a4a, { x: 0.02 + s * 0.01, y: 0.034, z: (i - 1) * 0.055 }); } for (const z of [-0.07, 0.07]) P.rod(-0.04, 0, z, -0.04, 0.13, z, 0.004, 0.003, 0xc4ccd4); P.box(0.005, 0.005, 0.16, 0xc4ccd4, { x: -0.04, y: 0.12 }); }, -0.47, -0.08, 0, 1, 0.13, 0.18);
  v.lieu('Bureaux', (B) => { B.box(0.2, 0.07, 0.07, BLANC); for (const y of [0.014, 0.042]) B.box(0.19, 0.016, 0.072, VITRE, { y }, 'winWarm'); B.box(0.206, 0.006, 0.076, 0x7a5ab8, { y: 0.07 }); }, 0.2, 0.5, 0, 1, 0.2, 0.07);
  for (let i = 0; i < 5; i++) drap(T, -0.32 + i * 0.05, 0.5, 0.11, [[0x2b4fa8, 0x2b4fa8, 0x2b4fa8], TRICOLORE, [BLANC, 0xd8402f, BLANC], [0xd8402f, 0xd8402f, 0xf2c94c], [0xf08a3a, BLANC, 0x3a9a5a]][i]); v.reserver(rect(-0.2, 0.5, 0.28, 0.04)); foule(v, 14, -0.3, 0.05, 0.44, 0.47); arbres(v, 50);
}

const M = (nom, ville, dessin, sol = 0xa8c878) => ({ nom, ville, dessin, sol });
export const MERVEILLES = {
  louvre: M('Le Louvre et sa pyramide', 'Paris', louvre, 0xb4cc84), velodrome: M('Le Vélodrome', 'Marseille', velodrome), confluences: M('Le musée des Confluences', 'Lyon', confluences), avions: M('L’usine des avions géants', 'Toulouse', avions),
  observatoire: M('L’observatoire', 'Nice', observatoire), herons: M('L’Arbre aux Hérons', 'Nantes', herons), pontdugard: M('Le pont du Gard', 'Montpellier', pontdugard, 0xb4bc78), parlement: M('Le Parlement européen', 'Strasbourg', parlement),
  citeduvin: M('La Cité du Vin', 'Bordeaux', citeduvin), citadelle: M('La citadelle de Vauban', 'Lille', citadelle, 0x9cc068), phare: M('Le grand phare', 'Bayonne', phare), vulcania: M('Vulcania', 'Clermont-Ferrand', vulcania, 0x9cc068), oceanopolis: M('Océanopolis', 'Brest', oceanopolis),
  millau: M('Le viaduc de Millau', null, millau), montsaintmichel: M('Le Mont-Saint-Michel', null, montsaintmichel, 0xdcc898), chambord: M('Le château de Chambord', null, chambord), iter: M('Le réacteur à fusion', null, iter),
};

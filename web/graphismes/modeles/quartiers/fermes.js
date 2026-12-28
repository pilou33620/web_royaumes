// ─────────────────────────────────────────────────────────────────────────────
//  fermes.js — Le quartier agricole : un bocage. La case est découpée en parcelles (des polygones convexes qui ne se touchent jamais : une haie ou un
//  chemin entre deux), chacune avec sa culture, autour d'une cour où sont les bâtiments. Le même plan aux trois niveaux et pour les spécialités, seules
//  ou par deux (« agricole_bio+elevage » : l'ouest à la première, l'est à la seconde).
// ─────────────────────────────────────────────────────────────────────────────
import { createPlan, demi, disque, rect, Y } from './villes_plan.js';
import { toit, fen, verre } from './villes_lieux.js';

const PI = Math.PI, Q = PI / 2;
const BLANC = 0xf4f1ea, HERBE = 0x83b03e, PRE = 0x8cb84e, TERRE = 0xa88455, CHEMIN = 0xd9c59a, COUR = 0xdccba6, HAIE = 0x5f8f3c, BOIS = 0x8a5a32, ROUGE = 0xc23c2e, TUILE = 0xc4553a, ACIER = 0xd3d8de, PIERRE = 0xe9dcc0, FEUILLE = 0x6f9c3c, EAU = 0x4fa9cc, VERRE = 0xdff1f2;

// ── Le découpage : le chemin d'ouest en est, trois parcelles au nord (dont la cour), trois au sud, refendues par des haies
const A = [-0.2, 0.05], B = [0.25, -0.03], OUEST = [-0.76, -0.003], EST = [0.76, 0.004];
/** Le côté gauche (s = 1) ou droit (−1) de la droite P → D, à e de distance. */
const cote = (P, D, s, e) => (poly) => { const l = Math.hypot(...D), a = (-D[1] / l) * s, c = (D[0] / l) * s; return demi(poly, a, c, P[0] * a + P[1] * c - e); };
/** Le chemin, d'une route à l'autre (raccords.js le borde d'arbres). */
export const CHEMIN_FERME = [OUEST, A, B, EST];
const vers = (P, R) => [R[0] - P[0], R[1] - P[1]];
/** Le bord des cultures : plus rentré au milieu des côtés, où arrivent les routes. */
const CONTOUR = [0.64, 0.7, 0.63, 0.74, 0.64, 0.69, 0.64, 0.73, 0.63, 0.7, 0.64, 0.74].map((d, k) => [Math.cos((k * PI) / 6), Math.sin((k * PI) / 6), d]);
const bord = CONTOUR.reduce((P, [a, c, d]) => demi(P, a, c, d), [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
const H = 0.016, C = 0.066; // la demi-largeur d'une haie, celle du chemin et de ses bas-côtés plantés d'arbres
const N1 = [-0.1, -1], N2 = [0.12, -1], S1 = [0.09, 1], S2 = [-0.08, 1]; // les haies qui partent du chemin
const nord = (P, D) => cote(P, D, 1, C), sud = (P, D) => cote(P, D, -1, C), tailler = (...f) => f.reduce((p, g) => g(p), bord);
const COUPES = { no: [[-0.42, -0.3], [1, 0.12]], n: [[0, -0.36], [1, 0.05]], ne: [[0.42, -0.29], [1, -0.14]], so: [[-0.4, 0.36], [1, -0.16]], s: [[0, 0.36], [1, 0.07]], se: [[0.4, 0.33], [1, 0.12]] };
const bande = { no: tailler(nord(OUEST, vers(OUEST, A)), cote(A, N1, 1, H)), n: tailler(nord(A, vers(A, B)), cote(A, N1, -1, H), cote(B, N2, 1, H)), ne: tailler(nord(B, vers(B, EST)), cote(B, N2, -1, H)),
  so: tailler(sud(OUEST, vers(OUEST, A)), cote(A, S1, -1, H)), s: tailler(sud(A, vers(A, B)), cote(A, S1, 1, H), cote(B, S2, -1, H)), se: tailler(sud(B, vers(B, EST)), cote(B, S2, 1, H)) };
const refendre = (k) => [1, -1].map((s) => cote(...COUPES[k], s, H)(bande[k])); // [au nord de la haie, au sud]
const [NO1, NO2] = refendre('no'), [N, LA_COUR] = refendre('n'), [NE1, NE2] = refendre('ne'), [SO1, SO2] = refendre('so'), [S, S_] = refendre('s'), [SE1, SE2] = refendre('se');
/** Les parcelles : à l'ouest d'abord, puis à l'est (une paire de spécialités se partage la liste) ; une grande par bande est laissée entière. */
const PARCELLES = [bande.no, SO1, SO2, S, N, NE1, NE2, bande.se, S_];
const milieu = (P) => [0, 1].map((k) => P.reduce((t, p) => t + p[k], 0) / P.length);
/** Le plus grand rond d'une parcelle. */
const rond = (P) => { const d = (x, z) => Math.min(...P.map((p, i) => { const q = P[(i + 1) % P.length]; return Math.abs((q[0] - p[0]) * (p[1] - z) - (p[0] - x) * (q[1] - p[1])) / Math.hypot(q[0] - p[0], q[1] - p[1]); })); let m = milieu(P), r = d(...m); for (let e = 0.05; e > 0.004; e *= 0.6) for (let i = 0; i < 12; i++) { const n = [m[0] + Math.cos(i) * e, m[1] + Math.sin(i) * e]; if (dedans(P, ...n) && d(...n) > r) { r = d(...n); m = n; } } return [m, r]; };
const dedans = (P, x, z) => { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], k = (c - a) * (z - b) - (d - b) * (x - a); if (k * s < 0) return false; s = s || k; } return true; };
const rentrer = (P, e) => { const [x, z] = milieu(P); return P.reduce((p, a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if ((x - a[0]) * n[0] + (z - a[1]) * n[1] > 0) n = [-n[0], -n[1]]; return demi(p, ...n, a[0] * n[0] + a[1] * n[1] - e); }, P); };

const DESCRIPTIONS = {
  agricole_n1: 'Ferme de bocage : grange rouge, maison de pierre, champs, prés et haies.', agricole_n2: 'Exploitation moderne : hangars, silos, serres, pivot d’arrosage et moissonneuse.',
  agricole_n3: 'Tours agricoles et jardins sous dômes, entourés de cultures et de panneaux solaires.', agricole_bio: 'Vergers, potagers, serre et ruches autour d’une ferme en bois.', agricole_irrigation: 'Un grand bassin, des canaux et des pivots d’arrosage, des serres.',
  agricole_elevage: 'Des prés clos, des vaches et des moutons, une longue étable et sa fosse à fourrage.', agricole_vignoble: 'Des rangs de vigne autour d’un domaine de pierre et de son chai.', agricole_silos: 'De grands silos et leur séchoir, au milieu des blés et du maïs.',
};

export function createFermes(kit, makeLocal) {
  const { centre } = createPlan(kit, makeLocal), builders = {};

  /** Des rangs parallèles dans la parcelle P : un tous les pas, larges de l ; h : leur hauteur ; cols : leurs teintes en alternance. */
  const rangs = (v, P, angle, pas, l, h, cols) => { const a = Math.cos(angle), c = Math.sin(angle), d = P.map(([x, z]) => x * a + z * c), lo = Math.min(...d), hi = Math.max(...d); let i = 0; for (let t = lo + pas / 2; t < hi; t += pas, i++) v.sol(demi(demi(P, a, c, t + l / 2), -a, -c, -(t - l / 2)), cols[i % cols.length], { h, garde: false }); };
  /** Des points en quinconce dans la parcelle. */
  const semis = (P, pas, f, marge = 0.02) => { const q = rentrer(P, marge); if (!q.length) return; let k = 0; for (let z = -0.8, j = 0; z < 0.8; z += pas * 0.87, j++) for (let x = -0.8 + (j % 2 ? pas / 2 : 0); x < 0.8; x += pas) if (dedans(q, x, z)) f(x, z, k++); };
  const fond = (v, P, col, h = 0.004) => v.sol(P, col, { h });
  const cloture = (v, P) => { const q = rentrer(P, 0.012), t = v.T(0, 0); q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.055)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (l < 0.02) return; for (let k = 0; k < n; k++) t.box(0.005, 0.02, 0.005, BOIS, { x: a[0] + ((b[0] - a[0]) * k) / n, z: a[1] + ((b[1] - a[1]) * k) / n, ry }); for (const y of [0.01, 0.017]) t.box(l, 0.0028, 0.0028, 0xb98a58, { x: (a[0] + b[0]) / 2, y, z: (a[1] + b[1]) / 2, ry }); }); };
  const vache = (T, i) => { T.box(0.014, 0.012, 0.028, i % 3 ? BLANC : 0x8a5638, { y: 0.008 }); T.box(0.0145, 0.007, 0.01, i % 3 ? 0x33302e : BLANC, { y: 0.0125, z: -0.004 }); T.box(0.009, 0.009, 0.01, i % 3 ? BLANC : 0x8a5638, { y: 0.014, z: 0.018 }); for (const a of [-1, 1]) for (const b of [-1, 1]) T.box(0.003, 0.009, 0.003, 0x33302e, { x: a * 0.005, z: b * 0.01 }); };
  const mouton = (T) => { T.ball(0.009, 0xf6f2e8, { y: 0.012, sz: 1.3, detail: 1 }); T.box(0.006, 0.006, 0.007, 0x3a3634, { y: 0.012, z: 0.012 }); T.box(0.008, 0.006, 0.012, 0x3a3634, {}); };
  const troupeau = (bete, n) => (v, P) => { fond(v, P, PRE); cloture(v, P); let k = 0; semis(P, n, (x, z, i) => { if ((i * 7) % 3) return; bete(v.T(x + ((i * 5) % 7) * 0.003, z, i * 2.4, 1.15), k++); }, 0.045); const [m, r] = rond(P); v.T(m[0] + r * 0.55, m[1] - r * 0.45).miniTree(0, 0, 0.9, FEUILLE); const T = v.T(m[0] - r * 0.5, m[1] + r * 0.4, 0.4); T.box(0.04, 0.008, 0.014, ACIER); T.box(0.036, 0.0085, 0.01, EAU); };
  /** Les serres : des tunnels côte à côte. */
  const serres = (v, P) => { fond(v, P, 0xd9cfae); const [m, r] = rond(P), n = r > 0.12 ? 4 : 3, l = r * 1.55, w = (r * 1.5) / n; for (let i = 0; i < n; i++) { const T = v.T(m[0] + (i - (n - 1) / 2) * w, m[1], 0); T.cyl(w * 0.42, w * 0.42, l, 12, VERRE, { rx: Q, centerY: true, sy: 1 }); for (let k = 0; k <= 5; k++) T.cyl(w * 0.435, w * 0.435, 0.004, 12, BLANC, { z: (k / 5 - 0.5) * l, rx: Q, centerY: true }); T.box(w * 0.3, w * 0.28, 0.003, 0x7fb06a, { z: l / 2 + 0.002 }); } };
  /** Un pivot d'arrosage : sa culture en couronnes dans un pré. */
  const pivot = (cols, angle = 0.6) => (v, P) => { fond(v, P, PRE); const [m, r0] = rond(P), r = r0 - 0.008, T = v.T(...m); [1, 0.8, 0.6, 0.4, 0.2].forEach((k, i) => T.cyl(r * k, r * k, 0.007 + i * 0.0014, 28, cols[i % cols.length])); T.cyl(0.006, 0.009, 0.04, 6, ACIER); const c = Math.cos(angle), s = Math.sin(angle), L = r * 0.95; T.rod(0, 0.034, 0, c * L, 0.034, s * L, 0.0034, 0.0034, ACIER); for (const u of [0.36, 0.68, 0.98]) { T.rod(c * L * u, 0.034, s * L * u, c * L * u - s * 0.012, 0.01, s * L * u + c * 0.012, 0.002, 0.002, ACIER); T.rod(c * L * u, 0.034, s * L * u, c * L * u + s * 0.012, 0.01, s * L * u - c * 0.012, 0.002, 0.002, ACIER); } };
  const CULTURES = {
    ble: (v, P, a) => { fond(v, P, 0xc79b3c); rangs(v, P, a, 0.017, 0.0155, 0.016, [0xe6bd55, 0xdcaf47, 0xeac766]); },
    orge: (v, P, a) => { fond(v, P, 0xc9b266); rangs(v, P, a, 0.019, 0.016, 0.013, [0xe2cf84, 0xd6c074]); },
    colza: (v, P, a) => { fond(v, P, 0x86a53a); rangs(v, P, a, 0.02, 0.017, 0.015, [0xf2d33c, 0xe8c62e]); },
    mais: (v, P, a) => { fond(v, P, TERRE); rangs(v, P, a, 0.023, 0.013, 0.021, [0x5e9438, 0x6ca444]); },
    luzerne: (v, P, a) => { fond(v, P, 0x7eb04a); rangs(v, P, a, 0.036, 0.018, 0.0055, [0x92c25a]); },
    labour: (v, P, a) => { fond(v, P, 0x8a6440); rangs(v, P, a, 0.018, 0.009, 0.008, [0xa67c52, 0x9c7249]); },
    lavande: (v, P, a) => { fond(v, P, 0xb9a978); rangs(v, P, a, 0.024, 0.014, 0.013, [0x8f6cc0, 0x9d7cce]); },
    tournesol: (v, P, a) => { fond(v, P, 0x5d8434); rangs(v, P, a, 0.024, 0.013, 0.014, [0x6f9a3e]); semis(P, 0.03, (x, z) => v.T(x, z).cyl(0.008, 0.006, 0.004, 7, 0xf6c22e, { y: 0.017 }), 0.012); },
    potager: (v, P, a) => { fond(v, P, 0x94704a); rangs(v, P, a, 0.021, 0.012, 0.01, [0x7fb24a, 0xc8503a, 0x9ec85a, 0xe08a34, 0x5f9040, 0x8f5fa8]); },
    vigne: (v, P, a) => { fond(v, P, 0xb0a868); rangs(v, P, a, 0.027, 0.01, 0.019, [0x5a8a36, 0x689a40]); },
    verger: (v, P) => { fond(v, P, PRE); semis(P, 0.062, (x, z, i) => { const T = v.T(x, z); T.miniTree(0, 0, 0.62, i % 2 ? 0x6fa040 : 0x7fae4a); for (const [k, s] of [[0.7, 1], [2.9, 1.1], [5, 0.9]]) T.ball(0.0055, [0xd8402f, 0xf0a030][i % 2], { x: Math.cos(k) * 0.024, y: 0.055 * s, z: Math.sin(k) * 0.024, detail: 0 }); }, 0.034); },
    vaches: troupeau(vache, 0.06), moutons: troupeau(mouton, 0.05), serres,
    pivot: pivot([0xe6bd55, 0xcda63e, 0xd9b04a]), pivotVert: pivot([0x8cc152, 0x6fa844, 0x7db54c], 2.4),
    bassin: (v, P) => { fond(v, P, PRE); const q = rentrer(P, 0.02); v.sol(q, 0xd8cdb4, { h: 0.01, garde: false }); v.sol(rentrer(q, 0.012), EAU, { h: 0.012, mat: 'water', garde: false }); const [m, r] = rond(P), T = v.T(m[0] + r * 0.4, m[1] - r * 0.3); T.box(0.05, 0.004, 0.014, 0xc8955c, { y: 0.014, x: 0.02 }); T.box(0.024, 0.026, 0.024, PIERRE, { x: 0.05, y: 0.01 }); T.gable(0.03, 0.012, 0.03, TUILE, { x: 0.05, y: 0.036 }); },
    solaire: (v, P) => { fond(v, P, PRE); semis(P, 0.07, (x, z) => { const T = v.T(x, z); T.box(0.004, 0.016, 0.004, ACIER); T.box(0.058, 0.003, 0.034, 0x24508f, { y: 0.02, rx: 0.42, centerY: true }); T.box(0.06, 0.0015, 0.036, 0xdfe5ea, { y: 0.0184, rx: 0.42, centerY: true }); }, 0.036); },
    domes: (v, P) => { fond(v, P, PRE); const [m, r] = rond(P), R = r * 0.86, T = v.T(...m); T.cyl(R, R, 0.008, 24, BLANC); T.cyl(R * 0.94, R * 0.94, 0.011, 24, 0x6fae4a); T.lathe(Array.from({ length: 7 }, (_, k) => [Math.max(0.001, Math.cos((k / 6) * Q) * R * 0.92), 0.01 + Math.sin((k / 6) * Q) * R * 0.72]), 12, 0xcdebf0, {}, 'glass'); for (let k = 0; k < 6; k++) { const a = (k * PI) / 3; for (let i = 0; i < 6; i++) { const p = (u) => [Math.cos(a) * Math.cos(u) * R * 0.93, 0.01 + Math.sin(u) * R * 0.73, Math.sin(a) * Math.cos(u) * R * 0.93]; T.rod(...p((i / 6) * Q), ...p(((i + 1) / 6) * Q), 0.0026, 0.0026, BLANC); } } for (let k = 0; k < 5; k++) T.miniTree(Math.cos(k * 1.26) * R * 0.45, Math.sin(k * 1.26) * R * 0.45, 0.6, 0x5fa040, 0.01); },
    hydro: (v, P, a) => { fond(v, P, 0xe4e6e2); rangs(v, P, a, 0.034, 0.024, 0.012, [BLANC]); rangs(v, P, a, 0.034, 0.018, 0.017, [0x74c050, 0x9ad25c, 0x5fae52]); },
  };

  // ── Les bâtiments de la cour : façade vers le chemin (+z)
  const grange = (w, h, d, mur, tuile, porte = BLANC) => (T) => { T.box(w, h, d, mur); T.gable(w + 0.012, h * 0.62, d + 0.012, tuile, { y: h }); T.box(w * 0.42, h * 0.72, 0.004, porte, { z: d / 2 + 0.001 }); T.box(w * 0.35, h * 0.64, 0.005, mur, { z: d / 2 + 0.002 }); for (const s of [-0.7, 0.7]) T.box(w * 0.4, 0.004, 0.0065, porte, { y: h * 0.33, z: d / 2 + 0.002, rz: s, centerY: true }); T.box(w * 0.14, h * 0.18, 0.004, porte, { y: h * 1.06, z: d / 2 + 0.006 }); };
  const maison = (mur = PIERRE, tuile = TUILE, volet = 0x4f86a8) => (T) => { T.box(0.11, 0.05, 0.065, mur); fen(T, 0.11, 0.05, 0.065, 4, 1, 0.004, volet); toit(T, 0.11, 0.065, 0.05, 0.034, tuile); T.box(0.012, 0.026, 0.012, 0xa85a40, { x: 0.03, y: 0.064 }); T.box(0.014, 0.026, 0.004, 0x6b4630, { z: 0.034 }); };
  const silo = (T, x, z, h, r = 0.022, col = ACIER) => { T.cyl(r, r, h, 14, col, { x, z }); for (let y = 0.02; y < h - 0.004; y += 0.024) T.cyl(r * 1.03, r * 1.03, 0.003, 14, 0xb4bcc6, { x, y, z }); T.cone(r * 1.08, r * 0.7, 14, 0x9aa6b4, { x, y: h, z }); };
  const hangar = (w, d, h = 0.05, col = 0xc6ced6) => (T) => { T.box(w, h, d, col); T.gable(d + 0.012, 0.026, w + 0.012, 0x6b8296, { y: h, ry: Q }); for (let k = 0; k < 3; k++) T.box(w * 0.24, h * 0.76, 0.004, 0x566a7c, { x: (k - 1) * w * 0.31, z: d / 2 + 0.001 }); T.box(w * 0.98, 0.004, 0.005, BLANC, { y: h * 0.84, z: d / 2 + 0.001 }); };
  const tracteur = (T, col = ROUGE) => { T.box(0.013, 0.011, 0.022, col, { y: 0.009, z: 0.008 }); T.box(0.016, 0.016, 0.014, 0x35404e, { y: 0.012, z: -0.008 }, 'winWarm'); T.box(0.018, 0.003, 0.017, col, { y: 0.028, z: -0.008 }); for (const s of [-1, 1]) { T.cyl(0.0095, 0.0095, 0.006, 10, 0x2c2e34, { x: s * 0.0105, y: 0.0095, z: -0.009, rz: Q, centerY: true }); T.cyl(0.0058, 0.0058, 0.005, 10, 0x2c2e34, { x: s * 0.0095, y: 0.0058, z: 0.013, rz: Q, centerY: true }); } };
  const moissonneuse = (T) => { T.box(0.026, 0.024, 0.044, 0x4f9a3c, { y: 0.01 }); T.box(0.022, 0.014, 0.014, 0x35404e, { y: 0.026, z: 0.016 }, 'winWarm'); T.box(0.05, 0.008, 0.01, 0xe8b830, { y: 0.006, z: 0.032 }); T.cyl(0.007, 0.007, 0.048, 8, 0xc23c2e, { y: 0.013, z: 0.038, rz: Q, centerY: true }); for (const s of [-1, 1]) T.cyl(0.01, 0.01, 0.007, 10, 0x2c2e34, { x: s * 0.015, y: 0.01, z: 0.012, rz: Q, centerY: true }); };
  const foin = (T, n) => { for (let i = 0; i < n; i++) T.cyl(0.011, 0.011, 0.018, 10, 0xe0b850, { x: (i % 3) * 0.024 - 0.024, y: 0.011 + (i >= 3 ? 0.019 : 0), z: 0, rx: Q, centerY: true }); };
  const tour = (w, d, h) => (T) => { verre(T, w, d, h, { col: 0x9fd0c0, pas: 0.034, aretes: false }); for (let y = 0.034; y < h; y += 0.034) for (const s of [-1, 1]) { T.box(w * 0.94, 0.009, 0.012, 0x5fae4a, { y: y + 0.004, z: s * (d / 2 + 0.006) }); T.box(0.012, 0.009, d * 0.94, 0x7cc25a, { x: s * (w / 2 + 0.006), y: y + 0.004 }); } T.box(w * 0.7, 0.012, d * 0.7, 0x5fae4a, { y: h + 0.008 }); T.miniTree(0, 0, 0.5, 0x6fb84a, h + 0.018); };

  /** Une spécialité : ses cultures (dans l'ordre des parcelles), ses bâtiments à gauche et à droite de la cour, [nom, dessin, largeur, profondeur] ; maison ; haie : ce qui borde les champs. */
  const FERMES = {
    n1: { champs: ['ble', 'luzerne', 'colza', 'vaches', 'labour', 'orge', 'lavande', 'ble', 'moutons'], g: [['Grange', grange(0.12, 0.055, 0.1, ROUGE, 0x6e4038), 0.13, 0.11]], d: [['Silo', (T) => { silo(T, 0, 0, 0.12); foin(T, 0); }, 0.05, 0.05], ['Foin', (T) => foin(T, 5), 0.075, 0.03]] },
    n2: { champs: ['pivot', 'mais', 'ble', 'colza', 'serres', 'orge', 'luzerne', 'ble', 'labour'], g: [['Hangar', hangar(0.13, 0.09), 0.14, 0.1]], d: [['Silos', (T) => { for (const [x, z, h] of [[-0.028, -0.024, 0.13], [0.024, -0.024, 0.15], [-0.002, 0.024, 0.11]]) silo(T, x, z, h); }, 0.11, 0.1]], engin: true },
    n3: { champs: ['domes', 'hydro', 'ble', 'hydro', 'solaire', 'solaire', 'verger', 'domes', 'colza'], g: [['Tour agricole', tour(0.085, 0.075, 0.42), 0.11, 0.1]], d: [['Tour agricole', tour(0.08, 0.07, 0.32), 0.1, 0.095]], maison: ['Laboratoire', (T) => { T.box(0.09, 0.034, 0.06, BLANC); T.box(0.092, 0.014, 0.062, 0x9fc3da, { y: 0.012 }, 'winWarm'); T.box(0.08, 0.005, 0.05, 0x7cc25a, { y: 0.034 }); }] },
    bio: { champs: ['verger', 'potager', 'tournesol', 'luzerne', 'verger', 'potager', 'lavande', 'verger', 'ble'], g: [['Grange', grange(0.11, 0.05, 0.095, 0xb98a58, 0x6a8f5a, PIERRE), 0.12, 0.1]], d: [['Serre', (T) => { T.box(0.1, 0.03, 0.07, 0xdff1f2); toit(T, 0.1, 0.07, 0.03, 0.022, 0xeef7f7); for (let i = 0; i <= 4; i++) T.box(0.004, 0.031, 0.072, BLANC, { x: (i - 2) * 0.024 }); }, 0.11, 0.08], ['Ruches', (T) => { for (let i = 0; i < 4; i++) { T.box(0.012, 0.014, 0.012, [0xf2c94c, 0x8fc0d8, BLANC, 0xe08a5a][i], { x: (i - 1.5) * 0.02 }); T.box(0.015, 0.003, 0.015, ACIER, { x: (i - 1.5) * 0.02, y: 0.014 }); } }, 0.085, 0.02]], maison: ['Ferme', maison(0xd9b482, 0x6a8f5a, 0xf2efe6)] },
    irrigation: { champs: ['pivotVert', 'bassin', 'mais', 'serres', 'potager', 'serres', 'mais', 'pivot', 'luzerne'], g: [['Château d’eau', (T) => { for (const a of [0.8, 2.4, 3.9, 5.5]) T.rod(Math.cos(a) * 0.026, 0, Math.sin(a) * 0.026, Math.cos(a) * 0.018, 0.1, Math.sin(a) * 0.018, 0.0035, 0.0035, ACIER); T.cyl(0.032, 0.03, 0.045, 14, 0x8fb8d0, { y: 0.1 }); T.cone(0.035, 0.022, 14, 0x5a86a4, { y: 0.145 }); }, 0.07, 0.07]], d: [['Station de pompage', (T) => { T.box(0.08, 0.038, 0.055, BLANC); T.box(0.086, 0.005, 0.061, 0x3f86b8, { y: 0.038 }); T.box(0.05, 0.018, 0.004, 0x9fc3da, { y: 0.012, z: 0.028 }, 'winWarm'); for (const x of [-0.05, 0.05]) T.rod(x, 0.012, 0.02, x, 0.012, 0.05, 0.006, 0.006, 0x3f86b8); }, 0.12, 0.08]], canal: true },
    elevage: { champs: ['vaches', 'moutons', 'luzerne', 'vaches', 'mais', 'moutons', 'luzerne', 'vaches', 'orge'], g: [['Étable', grange(0.13, 0.045, 0.12, ROUGE, 0x5c6470), 0.14, 0.13]], d: [['Laiterie', (T) => { T.box(0.08, 0.04, 0.06, BLANC); toit(T, 0.08, 0.06, 0.04, 0.026, 0x4f7ea8); T.box(0.02, 0.026, 0.004, 0x4f7ea8, { z: 0.031 }); silo(T, 0.058, 0.0, 0.06, 0.014, BLANC); }, 0.14, 0.07], ['Fourrage', (T) => foin(T, 5), 0.075, 0.03]] },
    vignoble: { champs: ['vigne', 'vigne', 'vigne', 'vigne', 'lavande', 'vigne', 'vigne', 'vigne', 'vigne'], g: [['Chai', (T) => { T.box(0.11, 0.042, 0.075, PIERRE); toit(T, 0.11, 0.075, 0.042, 0.03, TUILE); for (let i = 0; i < 3; i++) T.box(0.018, 0.028, 0.004, 0x7a4a30, { x: (i - 1) * 0.033, z: 0.038 }); for (let i = 0; i < 4; i++) T.cyl(0.008, 0.008, 0.014, 9, 0x9a6438, { x: (i - 1.5) * 0.02, y: 0.008, z: 0.054, rz: Q, centerY: true }); }, 0.12, 0.13]], d: [['Tour du domaine', (T) => { T.box(0.05, 0.085, 0.05, PIERRE); fen(T, 0.05, 0.085, 0.05, 2, 3, 0, 0x7a9ab0); T.cone(0.042, 0.05, 4, 0x56606c, { y: 0.085, ry: PI / 4 }); }, 0.055, 0.055]], maison: ['Domaine', maison(PIERRE, 0x56606c, 0xb8c8d4)], cypres: true },
    silos: { champs: ['ble', 'orge', 'mais', 'ble', 'colza', 'ble', 'orge', 'ble', 'labour'], g: [['Silos', (T) => { for (const x of [-0.045, 0, 0.045]) for (const z of [-0.024, 0.024]) silo(T, x, z, 0.2, 0.021); T.box(0.13, 0.014, 0.016, 0x8a98a4, { y: 0.214 }); }, 0.14, 0.095]], d: [['Séchoir', (T) => { T.box(0.05, 0.11, 0.05, BLANC); T.box(0.054, 0.008, 0.054, 0xd8a83a, { y: 0.11 }); T.rod(-0.02, 0.1, 0, -0.1, 0.19, -0.01, 0.005, 0.005, ACIER); }, 0.055, 0.055]], engin: true },
  };

  /** ids : le niveau (« n1 »), une spécialité, ou deux. */
  function ferme(v, ids, niveau) {
    const F = ids.map((id) => FERMES[id]), t = v.T(0, 0), deux = F.length > 1, X = deux ? F[1] : F[0], G = F[0];
    // le chemin, la cour, les haies
    v.sol(LA_COUR, COUR, { h: 0.003, garde: false });
    [[OUEST, A], [A, B], [B, EST]].forEach(([P, R]) => { const l = Math.hypot(R[0] - P[0], R[1] - P[1]), ry = Math.atan2(-(R[1] - P[1]), R[0] - P[0]); v.sol(rect((P[0] + R[0]) / 2, (P[1] + R[1]) / 2, l + 0.01, 0.042, ry), CHEMIN, { h: 0.0025, garde: false }); });
    const haie = (P, Dv, l0, l1) => { const l = Math.hypot(...Dv), dx = Dv[0] / l, dz = Dv[1] / l, ry = Math.atan2(-dz, dx); for (let s = l0; s < l1 - 0.02; s += 0.052) { const x = P[0] + dx * s, z = P[1] + dz * s; if (CONTOUR.some(([a, c, d]) => x * a + z * c > d - 0.02)) break; const T = v.T(x + dx * 0.024, z + dz * 0.024, ry); T.tronc(0.05, 0.017, 0.018, 0.047, 0.012, HAIE); if (Math.round(s * 100) % 4 === 1) T.ball(0.0125, 0x6fa046, { y: 0.017, detail: 1 }, 'foliage'); } };
    for (const [P, D] of [[A, N1], [B, N2], [A, S1], [B, S2]]) haie(P, D, 0.045, 0.72);
    for (const [k, l0, l1] of [['n', -0.2, 0.235], ['ne', -0.12, 0.4], ['so', -0.34, 0.2], ['s', -0.15, 0.2]]) haie(COUPES[k][0].map((c, i) => c + (COUPES[k][1][i] / Math.hypot(...COUPES[k][1])) * l0), COUPES[k][1], 0, l1 - l0);
    // les cultures ; les rangs suivent la parcelle, jamais deux voisines dans le même sens
    const SENS = [0.12, 1.45, 0.3, 1.72, 1.5, 0.2, 1.35, 1.48, 0.1];
    PARCELLES.forEach((P, i) => { if (P.length) CULTURES[(deux && i >= 4 ? X : G).champs[i]](v, P, SENS[i]); });
    if (niveau === 1 && ids[0] === 'n1') ; else if (G.engin) moissonneuse(v.T(...milieu(SO2), 1.3, 1.15, Y + 0.004));
    // la cour : la maison au milieu, un bâtiment de chaque côté
    const poser = (L, x) => L.forEach(([nom, f, w, d], i) => v.lieu(nom, f, x + (i ? -0.005 : 0), i ? -0.065 : -0.2, 0, 1, w, d));
    poser(G.g, -0.125); poser(deux ? X.g.map((q) => q) : G.d, 0.155); const [nom, f] = (deux ? null : G.maison) || ['Maison', maison()]; if (niveau < 3 || ids[0] === 'n3' || deux) v.lieu(nom, f, 0.02, -0.255, 0, 0.9, 0.12, 0.08); else v.lieu('Tour agricole', tour(0.075, 0.07, 0.3), 0.022, -0.24, 0, 1, 0.1, 0.095);
    tracteur(v.T(0.0, -0.1, 0.7), 0x3b72ba); v.T(0.055, -0.13).miniTree(0, 0, 0.75, FEUILLE); if (niveau > 1) tracteur(v.T(-0.1, -0.07, -1.2), 0x4f9a3c);
    if (G.canal || (deux && X.canal)) for (const [P, R] of [[OUEST, A], [B, EST]]) { const l = Math.hypot(R[0] - P[0], R[1] - P[1]) - 0.1; t.box(l, 0.007, 0.012, 0xcfc6b2, { x: (P[0] + R[0]) / 2, z: (P[1] + R[1]) / 2 - 0.0255, ry: Math.atan2(-(R[1] - P[1]), R[0] - P[0]) }); t.box(l, 0.0074, 0.007, EAU, { x: (P[0] + R[0]) / 2, z: (P[1] + R[1]) / 2 - 0.0255, ry: Math.atan2(-(R[1] - P[1]), R[0] - P[0]) }); }
    v.mobile((T) => { tracteur(T); T.box(0.016, 0.009, 0.026, 0xc8955c, { y: 0.007, z: -0.034 }); T.box(0.013, 0.004, 0.022, 0xe0b850, { y: 0.015, z: -0.034 }); }, [[-0.6, 0.01], A, B, [0.6, 0.005]], { retour: true, v: 0.035, pauses: [[0.55, 6]], y: Y + 0.003 });
    // l'herbe autour : des arbres isolés, jamais au milieu d'un côté (une route y arrive)
    for (let k = 0; k < 26; k++) { const a = ((k + v.rng() * 0.8) / 26) * 2 * PI, r = 0.73 + v.rng() * 0.02, u = Math.abs((((a / (PI / 3)) % 1) + 1.5) % 1 - 0.5) * (PI / 3), d = r / Math.cos(u); if (u < 0.14) continue; const x = Math.cos(a) * d, z = Math.sin(a) * d; const T = v.T(x, z); if (G.cypres || (deux && X.cypres)) T.cone(0.013, 0.075, 7, 0x4a7a3c, { y: 0.004 }); else T.miniTree(0, 0, 0.5 + v.rng() * 0.3, v.rng.pick([FEUILLE, 0x86b04a, 0x5f8c36])); }
  }

  const poser = (id, ids, niveau) => { const f = (seed = 1, opts = {}) => centre(id, (v) => ferme(v, ids, niveau ?? opts.niveau ?? 3), seed, opts, { sol: HERBE, champs: true }); Object.assign(f, { refait: true, champs: true, parNiveau: niveau == null }); builders[id] = f; };
  for (const n of [1, 2, 3]) poser('agricole_n' + n, ['n' + n], n);
  const SPES = ['vignoble', 'bio', 'irrigation', 'elevage', 'silos'];
  SPES.forEach((a, i) => { poser('agricole_' + a, [a]); for (const b of SPES.slice(i + 1)) poser(`agricole_${a}+${b}`, [a, b]); });
  return { builders, DESCRIPTIONS };
}

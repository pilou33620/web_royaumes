// Spécialités de la famille « residentiel » (quartiers modernes : residentiel). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : Repère : le quartier au niveau 3 loge 4 500 habitants ; chaque spécialité tire la base dans un sens (nombre, bonheur, impôts, propreté).
// Chaque spécialité met trois bâtiments-décors ('d:…') dans ses secteurs. Dessinés à l'échelle des bâtiments natifs (n:immeuble),
// puis grossis de 1/RS : le quartier les repose en miniature (× RS), ils retombent à la taille des immeubles voisins.
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { nouveauModele, immeuble, windows, geoDe, fromTris, PAL } from '../models.js';

const { MOB, incruster } = OUTILS;
// rs : une miniature de couronne plus grande que 0,32 réserve tout son secteur (sinon les petits immeubles de remplissage la cachent).
// c '-' : pas d'immeuble principal, qui viendrait se planter devant une spécialité. La base, toute en bâtiments natifs, ne change presque pas.
const RS = 0.42; baseModerne('residentiel', { rs: RS, c: '-' });
const B = (m, w, h, d, c, x, z, y = 0, ry = 0) => m.body.box(w, h, d, c, { x, y, z, ry });
const W = (m, w, h, d, x, z, y, c = 0xffe2a8) => m.win.box(w, h, d, c, { x, y, z });
/** Un décor dessiné à l'échelle native, façade vers +z (le carrefour). Le secteur entre deux rues est un cerf-volant :
 *  pointe (0, 0,3), côtés (±0,28, −0,04), fond (0, −0,24) contre le bord de la case. */
const decor = (nom, f) => OUTILS.decor(nom, (m, ep, rng) => { const t = nouveauModele(); f(t, rng); incruster(m, t, 0, 0, 1 / RS, 0, 0); });
/** Le sol du secteur (pelouse, dallage…), sous les rues. */
const sol = (m, c, k = 1) => { const T = [0, 0.002, 0.28 * k], G = [-0.27 * k, 0.002, -0.04], D = [0.27 * k, 0.002, -0.04], A = [0, 0.002, -0.23]; m.body.add(fromTris([T, D, A, T, A, G, T, A, D, T, G, A]), c); };
const arbre = (m, x, z, s = 1, c = 0x6c9c3a) => { m.body.cyl(0.005 * s, 0.007 * s, 0.05 * s, 5, 0x7a5236, { x, y: 0, z }); m.body.ball(0.032 * s, c, { x, y: 0.07 * s, z }, 1); };
const AUTOS = [0xe0503a, 0x3a6fd8, 0xf2f0ea, 0xf2b033, 0x3fa86b, 0x2f2b36];
const voiture = (m, x, z, ry, c) => { m.body.box(0.06 * MOB, 0.022 * MOB, 0.11 * MOB, c, { x, y: 0.004, z, ry }); m.body.box(0.054 * MOB, 0.02 * MOB, 0.055 * MOB, 0x2f3446, { x, y: 0.004 + 0.022 * MOB, z, ry }); };
const parking = (m, x, z, n, rng, l = 0.05) => { B(m, n * 0.034 + 0.01, 0.003, l, 0x5a5a62, x, z); for (let k = 0; k < n; k++) if (rng() < 0.75) voiture(m, x + (k - (n - 1) / 2) * 0.034, z, 0, rng.pick(AUTOS)); };
/** (lx, lz) tourné de ry autour de (x, z). */
const R = (x, z, ry, lx, lz) => ({ x: x + lx * Math.cos(ry) + lz * Math.sin(ry), z: z - lx * Math.sin(ry) + lz * Math.cos(ry) });

// ── Écoquartier : bois, toits verts, panneaux solaires, potagers ──
const BOIS = 0xc68f5c, BOIS2 = 0x9a6a3e, HERBE = 0x8fb63c, SOLAIRE = PAL.panel, TERRE = 0x7a5a3a, PRE = 0x8cc45a;
/** Une rangée de panneaux solaires inclinés vers le carrefour, sur cadre clair. */
function panneaux(m, x, z, y, n, l = 0.05) { for (let k = 0; k < n; k++) { const px = x + (k - (n - 1) / 2) * (l + 0.006); B(m, l, 0.004, 0.034, 0xd8dce4, px, z, y + 0.006); m.body.box(l - 0.004, 0.004, 0.036, SOLAIRE, { x: px, y: y + 0.014, z, rx: 0.45 }); } }
function potager(m, x, z, w, d) { B(m, w, 0.004, d, TERRE, x, z); for (let k = 0; k < 4; k++) B(m, w * 0.85, 0.01, d * 0.1, k % 2 ? 0x6c9c3a : 0x9cc24a, x, z - d * 0.36 + k * d * 0.24, 0.004); B(m, w + 0.008, 0.012, 0.006, BOIS2, x, z + d / 2); }
decor('resEcoBois', (m, rng) => { // immeuble à ossature bois : lames verticales, toit vert, panneaux, balcons fleuris
  const w = 0.28, d = 0.16, h = 0.3, z0 = -0.05;
  sol(m, PRE); B(m, w, h, d, BOIS, 0, z0); B(m, w + 0.01, 0.016, d + 0.01, 0xe8e2d6, 0, z0); windows(m, w, h, d, 0.01, 5, 4, { z: z0 });
  for (let k = 0; k <= 10; k++) for (const s of [-1, 1]) B(m, 0.004, h, 0.004, BOIS2, -w / 2 + k * w / 10, z0 + s * (d / 2 + 0.002));
  for (let f = 1; f < 4; f++) { B(m, w * 0.9, 0.006, 0.03, 0xf0ece4, 0, z0 + d / 2 + 0.015, f * h / 4); B(m, w * 0.9, 0.012, 0.006, f % 2 ? 0xe2504a : 0x6c9c3a, 0, z0 + d / 2 + 0.03, f * h / 4 + 0.006); } // balcons et jardinières
  B(m, w + 0.012, 0.012, d + 0.012, HERBE, 0, z0, h); for (const x of [-0.1, 0.1]) m.body.ball(0.018, 0x5e9a3a, { x, y: h + 0.016, z: z0 - 0.045 }, 1);
  panneaux(m, 0, z0 + 0.025, h + 0.012, 4);
  potager(m, -0.06, 0.11, 0.1, 0.07); arbre(m, 0.07, 0.12, 1.2); m.body.cyl(0.014, 0.014, 0.04, 8, 0x3a8a6a, { x: w / 2 + 0.02, y: 0, z: z0 + 0.04 }); // récupérateur d'eau de pluie
});
decor('resEcoGradins', (m, rng) => { // immeuble en gradins plantés, coiffé de panneaux, une serre et un potager au pied
  sol(m, PRE); immeuble(m, 0, -0.04, 0, rng, 0, 1, 0.55); const rf = m.roofs.pop();
  panneaux(m, 0, rf.z - 0.02, rf.y, 4, 0.055);
  B(m, 0.08, 0.045, 0.06, 0xd8eef2, 0.07, 0.15); m.body.roof(0.08, 0.06, 0.028, 0xe8f6f8, { x: 0.07, y: 0.045, z: 0.15 }); B(m, 0.065, 0.02, 0.045, 0x7fb23c, 0.07, 0.15, 0.002); // serre vitrée
  potager(m, -0.06, 0.15, 0.09, 0.07);
});
decor('resEcoJardin', (m, rng) => { // maisons en bande à sheds solaires, jardin partagé, petite éolienne
  sol(m, PRE);
  for (let k = 0; k < 3; k++) {
    const x = -0.095 + k * 0.095, z = -0.07;
    B(m, 0.09, 0.1, 0.1, k % 2 ? BOIS : 0xe9e4d8, x, z); B(m, 0.092, 0.01, 0.102, HERBE, x, z, 0.1);
    m.body.box(0.088, 0.006, 0.06, SOLAIRE, { x, y: 0.125, z: z + 0.01, rx: 0.5 }); B(m, 0.088, 0.03, 0.006, 0xe8e2d6, x, z - 0.02, 0.1); // shed tourné au soleil
    W(m, 0.06, 0.03, 0.104, x, z, 0.05); B(m, 0.02, 0.045, 0.004, BOIS2, x - 0.025, z + 0.052);
  }
  potager(m, -0.02, 0.09, 0.14, 0.08); arbre(m, 0, -0.17, 1.1); arbre(m, 0.08, 0.15);
  m.body.box(0.03, 0.03, 0.03, BOIS2, { x: -0.13, y: 0, z: 0.05 }); // compost
  const mx = 0.14, mz = 0.03; m.body.cyl(0.003, 0.004, 0.18, 6, 0xe8e4ec, { x: mx, y: 0, z: mz }); // éolienne à axe vertical
  m.parts.push({ id: 'eolV', geo: geoDe(g => { for (let k = 0; k < 3; k++) { const a = k * 2.094; g.box(0.004, 0.06, 0.012, 0xf4f4f0, { x: Math.cos(a) * 0.02, z: Math.sin(a) * 0.02, ry: -a }); } g.cyl(0.002, 0.002, 0.06, 4, 0xb0b4bc); }), pivot: [mx, 0.15, mz], axis: 'y', speed: 3 });
});

// ── Logements sociaux : barres et tours, aires de jeux, parkings ──
const BETON = [0xe9dfcc, 0xe4e0d8, 0xf0e6d6], PASTEL = [0x7fb0d8, 0xf2c94c, 0xe88a6a, 0x8cc08a], DALLE = 0xd6ccb4;
/** Une barre de logements : façades répétitives, loggias colorées en damier, halls au rez-de-chaussée. */
function barre(m, x, z, w, d, h, ry, rng) {
  const c = rng.pick(BETON), p = rng.pick(PASTEL), n = Math.round(h / 0.032), cols = Math.round(w / 0.03), t = (lx, lz, y) => ({ ...R(x, z, ry, lx, lz), y, ry });
  m.body.box(w, h, d, c, t(0, 0, 0)); m.body.box(w + 0.008, 0.012, d + 0.008, 0xb8b2aa, t(0, 0, h));
  windows(m, w, h, d, 0, cols, n, { x, z, ry });
  for (let f = 1; f < n; f++) for (let k = 0; k < cols; k++) if ((f + k) % 3 === 0) for (const s of [-1, 1]) m.body.box(w / cols * 0.7, 0.024, 0.006, p, t(-w / 2 + (k + 0.5) * w / cols, s * (d / 2 + 0.004), f * h / n)); // loggias en damier
  for (let k = 0; k < 3; k++) m.body.box(0.03, 0.03, 0.006, 0x3d3a44, t(-w / 3 + k * w / 3, d / 2 + 0.003, 0)); // halls
}
function aireJeux(m, x, z) { // sol souple, toboggan, balançoire, bac à sable
  B(m, 0.12, 0.004, 0.08, 0xd86a4a, x, z); B(m, 0.03, 0.04, 0.02, 0x3a6fd8, x - 0.03, z); m.body.box(0.012, 0.004, 0.05, 0xf2c94c, { x: x - 0.03, y: 0.022, z: z + 0.03, rx: 0.7 });
  for (const s of [-1, 1]) m.body.box(0.003, 0.04, 0.003, 0xe0503a, { x: x + 0.03 + s * 0.02, y: 0, z }); B(m, 0.044, 0.003, 0.003, 0xe0503a, x + 0.03, z, 0.04);
  B(m, 0.04, 0.006, 0.03, 0xeed9a0, x + 0.03, z + 0.025);
}
decor('resSocBarre', (m, rng) => { sol(m, DALLE); barre(m, 0, -0.04, 0.36, 0.1, 0.3, 0, rng); aireJeux(m, -0.04, 0.11); arbre(m, 0.08, 0.1, 1.1); parking(m, 0, -0.14, 5, rng); });
decor('resSocTour', (m, rng) => { // tour de logements à balcons, city-stade grillagé au pied
  const c = rng.pick(BETON), p = rng.pick(PASTEL), w = 0.16, h = 0.56, x = -0.06, z = -0.06, n = Math.round(h / 0.032);
  sol(m, DALLE); B(m, w, h, w, c, x, z); B(m, w + 0.01, 0.014, w + 0.01, 0xb8b2aa, x, z, h); B(m, w * 0.5, 0.04, w * 0.5, 0xd0ccc4, x, z, h + 0.014); // édicule d'ascenseur
  windows(m, w, h, w, 0, 4, n, { x, z }); windows(m, w, h, w, 0, 4, n, { x, z, ry: Math.PI / 2 });
  for (let f = 2; f < n; f += 2) B(m, w + 0.02, 0.006, w + 0.02, f % 4 ? p : 0xf0ece4, x, z, f * h / n); // balcons filants
  B(m, 0.04, 0.034, 0.006, 0x3d3a44, x, z + w / 2 + 0.003);
  const cx = 0.12, cz = 0.0; B(m, 0.1, 0.004, 0.16, 0x3a8a5a, cx, cz); B(m, 0.07, 0.002, 0.13, 0xc8603a, cx, cz, 0.004); // city-stade
  for (const s of [-1, 1]) { B(m, 0.1, 0.03, 0.002, 0x8a9098, cx, cz + s * 0.08, 0.004); B(m, 0.002, 0.03, 0.16, 0x8a9098, cx + s * 0.05, cz, 0.004); B(m, 0.002, 0.03, 0.002, 0xf4f4f0, cx, cz + s * 0.06, 0.004); }
  aireJeux(m, -0.04, 0.13); parking(m, 0.04, -0.16, 3, rng);
});
decor('resSocEquerre', (m, rng) => { sol(m, DALLE); barre(m, -0.03, -0.07, 0.28, 0.09, 0.24, 0, rng); barre(m, 0.12, 0.02, 0.17, 0.09, 0.2, Math.PI / 2, rng); parking(m, -0.05, 0.05, 4, rng, 0.06); arbre(m, -0.04, 0.15, 1.2); });

// ── Pavillons : maisons à toit de tuiles, pelouse, haie, allée et voiture ──
const GAZON = 0x9ccf62;
function pavillon(m, x, z, ry, rng) {
  const mur = rng.pick([0xf4ead8, 0xf2e2c4, 0xe8eef0, 0xf6f0e6, 0xeed8c0]), toit = rng.pick([0xc0573e, 0xb8653e, 0x6a6e7a, 0xa04a3a]), t = (lx, lz, y = 0) => ({ ...R(x, z, ry, lx, lz), y, ry });
  m.body.box(0.15, 0.004, 0.15, 0x86c25a, t(0, 0)); // la parcelle
  for (const [lx, lz, a] of [[0, -0.075, 0], [-0.075, 0, 1], [0.075, 0, 1]]) m.body.box(a ? 0.012 : 0.15, 0.022, a ? 0.15 : 0.012, 0x4f8a34, t(lx, lz)); // haies
  m.body.box(0.095, 0.065, 0.07, mur, t(-0.015, -0.02)); m.body.roof(0.11, 0.086, 0.045, toit, t(-0.015, -0.02, 0.065));
  m.body.box(0.045, 0.042, 0.055, mur, t(0.05, -0.03)); m.body.box(0.049, 0.006, 0.059, toit, t(0.05, -0.03, 0.042)); m.body.box(0.036, 0.03, 0.004, 0xd8d4cc, t(0.05, -0.002)); // garage
  m.body.box(0.014, 0.032, 0.004, 0x7a4a2e, t(-0.04, 0.016)); m.win.box(0.028, 0.018, 0.004, 0xffd890, { ...R(x, z, ry, 0.0, 0.016), y: 0.028, ry }); m.win.box(0.045, 0.018, 0.004, 0xffd890, { ...R(x, z, ry, -0.015, -0.056), y: 0.028, ry });
  m.body.box(0.012, 0.03, 0.012, 0xa0583e, t(-0.04, -0.03, 0.08)); // cheminée
  m.body.box(0.036, 0.003, 0.05, 0xbab4aa, t(0.05, 0.048)); if (rng() < 0.7) { const p = R(x, z, ry, 0.05, 0.048); voiture(m, p.x, p.z, ry, rng.pick(AUTOS)); } // allée et voiture
}
decor('resPav3', (m, rng) => { sol(m, GAZON); pavillon(m, -0.085, 0.04, 0, rng); pavillon(m, 0.085, 0.04, 0, rng); pavillon(m, 0, -0.1, 0, rng); arbre(m, 0, 0.17, 1.1); });
decor('resPavPiscine', (m, rng) => {
  sol(m, GAZON); pavillon(m, -0.085, -0.03, 0.2, rng); pavillon(m, 0.085, -0.03, -0.2, rng);
  B(m, 0.11, 0.006, 0.065, 0xf0ece4, 0, 0.11); B(m, 0.09, 0.004, 0.045, 0x48c8e8, 0, 0.11, 0.004); // piscine du lotissement
  m.body.cyl(0.026, 0.026, 0.012, 12, 0x2f3446, { x: 0, y: 0.004, z: -0.15 }); for (const x of [-0.1, 0.1]) arbre(m, x, 0.1, 1.1); // trampoline
});
decor('resPavImpasse', (m, rng) => { // trois maisons autour d'une raquette de retournement
  sol(m, GAZON); m.body.cyl(0.045, 0.045, 0.004, 14, 0x8a8790, { x: 0, y: 0, z: 0.0 }); B(m, 0.045, 0.004, 0.16, 0x8a8790, 0, 0.1);
  pavillon(m, -0.12, 0.0, Math.PI / 2 - 0.2, rng); pavillon(m, 0.12, 0.0, -Math.PI / 2 + 0.2, rng); pavillon(m, 0, -0.12, 0, rng);
  arbre(m, 0, 0, 1.2); for (const x of [-0.06, 0.06]) arbre(m, x, 0.16, 0.9);
});

// ── Résidence de luxe : tour de verre bronze à résilles dorées, villa, jardin à piscine et palmiers ──
const OR = 0xd4af37, BRONZE = 0x4a5a6e, MARBRE = 0xf6f3ee, PARC = 0x6fb84a;
function palmier(m, x, z, h = 0.15) {
  m.body.cyl(0.004, 0.007, h, 5, 0x9a7a52, { x, y: 0, z });
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; m.body.box(0.07, 0.004, 0.016, k % 2 ? 0x4f9a3a : 0x5fae44, { x: x + Math.cos(a) * 0.03, y: h, z: z - Math.sin(a) * 0.03, ry: a, rz: -0.4 }); }
}
decor('resLuxTour', (m, rng) => {
  const w = 0.15, h = 0.64, x = 0, z = -0.05, n = 18;
  sol(m, PARC); B(m, w + 0.08, 0.05, w + 0.06, MARBRE, x, z); B(m, w + 0.084, 0.006, w + 0.064, OR, x, z, 0.05); W(m, w + 0.082, 0.03, w + 0.062, x, z, 0.01, 0xfff0c8); // socle de marbre, hall vitré
  B(m, w, h - 0.05, w, BRONZE, x, z, 0.05);
  for (let f = 0; f < n; f++) W(m, w + 0.003, 0.016, w + 0.003, x, z, 0.07 + f * (h - 0.1) / n, 0xffe6b0);
  for (const s of [-0.5, -0.17, 0.17, 0.5]) for (const f of [-1, 1]) { B(m, 0.007, h - 0.05, 0.007, OR, x + s * w, z + f * w / 2, 0.05); B(m, 0.007, h - 0.05, 0.007, OR, x + f * w / 2, z + s * w, 0.05); } // résilles dorées
  B(m, w * 0.8, 0.06, w * 0.8, BRONZE, x, z, h); m.neon.box(w * 0.82, 0.01, w * 0.82, 0xffd77a, { x, y: h + 0.05, z }); B(m, w * 0.6, 0.004, w * 0.3, 0x48c8e8, x, z + 0.01, h + 0.062); // couronne lumineuse, piscine sur le toit
  B(m, 0.07, 0.006, 0.04, OR, x, z + w / 2 + 0.05, 0.05); for (const s of [-1, 1]) m.body.cyl(0.002, 0.002, 0.05, 4, OR, { x: x + s * 0.03, y: 0, z: z + w / 2 + 0.065 }); // marquise dorée
  palmier(m, 0.15, 0.05); palmier(m, -0.15, 0.04, 0.13); palmier(m, 0.06, 0.17, 0.12); voiture(m, x - 0.01, z + w / 2 + 0.085, Math.PI / 2, 0x1e1e24);
});
decor('resLuxJardin', (m, rng) => { // jardin privé : piscine à débordement, pool-house, transats, parasols, palmiers, buis taillés
  sol(m, PARC);
  B(m, 0.26, 0.012, 0.13, MARBRE, 0, 0.0); B(m, 0.24, 0.004, 0.11, 0x3fc8e8, 0, 0.0, 0.012);
  B(m, 0.12, 0.06, 0.06, MARBRE, 0, -0.13); B(m, 0.13, 0.006, 0.07, OR, 0, -0.13, 0.058); B(m, 0.126, 0.008, 0.066, MARBRE, 0, -0.13, 0.062); W(m, 0.09, 0.035, 0.062, 0, -0.13, 0.012, 0xfff0c8); // pool-house
  for (let k = 0; k < 4; k++) m.body.box(0.014, 0.006, 0.034, 0xf4f4f0, { x: -0.075 + k * 0.05, y: 0.004, z: 0.09 });
  for (const x of [-0.1, 0.1]) { m.body.cyl(0.002, 0.002, 0.05, 4, 0x3d3a44, { x, y: 0, z: 0.11 }); m.body.cone(0.03, 0.012, 8, 0xf6f0e4, { x, y: 0.045, z: 0.11 }); }
  palmier(m, -0.16, -0.05, 0.16); palmier(m, 0.16, -0.05, 0.14); palmier(m, 0, 0.18, 0.12);
  for (const [x, z] of [[-0.08, -0.13], [0.08, -0.13], [-0.19, 0.0], [0.19, 0.0]]) m.body.ball(0.016, 0x3e7a34, { x, y: 0.014, z }, 1);
});
decor('resLuxVilla', (m, rng) => { // villa d'architecte : deux volumes blancs en porte-à-faux, baies, liseré doré, fontaine et portail
  sol(m, PARC);
  B(m, 0.28, 0.07, 0.13, MARBRE, 0, -0.07); W(m, 0.24, 0.045, 0.132, 0, -0.07, 0.012, 0xfff0c8);
  B(m, 0.18, 0.06, 0.15, MARBRE, 0.05, -0.05, 0.07); W(m, 0.16, 0.035, 0.152, 0.05, -0.05, 0.082, 0xfff0c8);
  B(m, 0.186, 0.008, 0.156, OR, 0.05, -0.05, 0.128); B(m, 0.182, 0.008, 0.152, MARBRE, 0.05, -0.05, 0.134); // liseré doré sous la corniche
  B(m, 0.08, 0.006, 0.12, 0x8fb63c, -0.09, -0.07, 0.07); B(m, 0.09, 0.004, 0.05, 0x3fc8e8, -0.08, 0.04); // toit-jardin, bassin
  m.body.cyl(0.032, 0.035, 0.014, 14, MARBRE, { x: 0.07, y: 0, z: 0.07 }); m.body.cyl(0.027, 0.027, 0.004, 14, 0x48c8e8, { x: 0.07, y: 0.012, z: 0.07 }); m.body.cyl(0.004, 0.006, 0.04, 6, OR, { x: 0.07, y: 0, z: 0.07 }); // fontaine
  for (const s of [-1, 1]) B(m, 0.014, 0.045, 0.014, MARBRE, s * 0.05, 0.17); B(m, 0.09, 0.006, 0.004, OR, 0, 0.17, 0.03); // portail
  voiture(m, -0.01, 0.1, 0, 0x1e1e24); palmier(m, -0.17, -0.03); palmier(m, 0.17, -0.06, 0.13);
});

// ── École : un petit bâtiment à toit de tuiles, sa cour (préau, marelle, platanes), un terrain de sport ──
const ENDUIT = 0xf2e6c8, TUILE = 0xc0573e, BITUME = 0xb4b0a8, GRILLE = 0x3f6a4a;
/** L'école : deux niveaux, horloge et drapeau au fronton, auvent d'entrée. */
function ecole(m, x, z, w) {
  const d = 0.11, h = 0.13;
  B(m, w, h, d, ENDUIT, x, z); m.body.roof(w + 0.02, d + 0.03, 0.05, TUILE, { x, y: h, z }); windows(m, w, h, d, 0, Math.round(w / 0.04), 2, { x, z });
  B(m, 0.07, 0.03, 0.03, ENDUIT, x, z + d / 2 + 0.01, h - 0.035); m.body.cyl(0.011, 0.011, 0.004, 12, 0xf4f4f0, { x, y: h - 0.022, z: z + d / 2 + 0.028, rx: Math.PI / 2 }); // fronton et horloge
  B(m, 0.06, 0.004, 0.035, 0x6a6e7a, x, z + d / 2 + 0.017, 0.045); B(m, 0.03, 0.04, 0.004, 0x7a4a2e, x, z + d / 2 + 0.002); // auvent, porte
  m.body.cyl(0.002, 0.002, 0.1, 4, 0xd8dce4, { x: x + w / 2 - 0.02, y: h, z: z + d / 2 - 0.01 });
  for (const [k, c] of [[0, 0x2f4fa8], [1, 0xf4f4f0], [2, 0xd8403a]]) B(m, 0.012, 0.022, 0.002, c, x + w / 2 - 0.012 + k * 0.012, z + d / 2 - 0.01, h + 0.072); // drapeau
}
function cour(m, x, z, w, d) { // bitume, marelle, préau, platanes, grille
  B(m, w, 0.004, d, BITUME, x, z);
  for (let k = 0; k < 4; k++) B(m, 0.016, 0.001, 0.016, 0xf4f4f0, x - w / 4, z - 0.03 + k * 0.02, 0.004);
  B(m, w * 0.4, 0.004, 0.05, 0x6a6e7a, x + w / 4, z - d / 2 + 0.03, 0.05); for (const s of [-1, 1]) m.body.cyl(0.003, 0.003, 0.05, 4, 0xd8dce4, { x: x + w / 4 + s * w * 0.18, y: 0, z: z - d / 2 + 0.05 }); // préau
  for (const s of [-1, 1]) arbre(m, x + s * w * 0.35, z + d * 0.25, 1.1, 0x5e9a3a);
  B(m, w, 0.022, 0.003, GRILLE, x, z + d / 2, 0.004);
}
decor('resEcole', (m, rng) => { sol(m, 0x9cc24a); ecole(m, 0, -0.1, 0.26); cour(m, 0, 0.07, 0.24, 0.14); });
decor('resEcoleCour', (m, rng) => { // école en équerre autour de la cour
  sol(m, 0x9cc24a); ecole(m, -0.04, -0.12, 0.2); cour(m, 0, 0.05, 0.24, 0.16);
  B(m, 0.07, 0.09, 0.14, ENDUIT, 0.13, -0.05); m.body.box(0.08, 0.006, 0.15, TUILE, { x: 0.13, y: 0.09, z: -0.05 }); windows(m, 0.14, 0.09, 0.07, 0, 3, 1, { x: 0.13, z: -0.05, ry: Math.PI / 2 }); // la cantine
});
decor('resEcoleSport', (m, rng) => { // gymnase et terrain de sport
  sol(m, 0x9cc24a); B(m, 0.2, 0.08, 0.11, 0xd8dce4, 0, -0.12); m.body.cyl(0.055, 0.055, 0.2, 10, 0x7fb0d8, { x: 0.1, y: 0.06, z: -0.12, rz: Math.PI / 2 }); // gymnase à toit cintré (le cylindre couché part de x vers −x)
  B(m, 0.22, 0.004, 0.13, 0x3a8a5a, 0, 0.06); B(m, 0.17, 0.002, 0.09, 0xc8603a, 0, 0.06, 0.004); B(m, 0.002, 0.001, 0.09, 0xf4f4f0, 0, 0.06, 0.006);
  for (const s of [-1, 1]) { m.body.cyl(0.002, 0.002, 0.05, 4, 0xf4f4f0, { x: s * 0.095, y: 0, z: 0.06 }); B(m, 0.004, 0.02, 0.03, 0xf4f4f0, s * 0.092, 0.06, 0.04); } // paniers
  arbre(m, -0.15, 0.1); arbre(m, 0.15, 0.1);
});

// ── Inscription : règles (voir LISEZMOI.md) et dessin de chaque spécialité ──
specialite('residentiel', 'ecoquartier', {
  nom: 'Écoquartier', icone: '🌿',
  cout: 4500, entretien: 60, tech: 'ecologie',
  plus: 'Toits verts et panneaux solaires : −40 % d’eau et d’électricité, un peu de courant ⚡, des habitants plus heureux et de la nature 🌳 autour.',
  moins: 'Cher à bâtir et à entretenir, peu de logements en plus.',
  effets: { logement: 700, prod: { elec: 3 }, bonheur: 4 },
  mult: { conso: 0.6 },
  voisinage: { nature: [1, 1] },
  bonus: { pollution: -0.02 },
  profils: ['energie', 'savoir'],
  r: ['d:resEcoBois', 'd:resEcoJardin', 'd:resEcoGradins'],
});
specialite('residentiel', 'social', {
  nom: 'Logements sociaux', icone: '🏢',
  cout: 2000, entretien: 25, tech: null,
  plus: 'Barres et tours : beaucoup de logements (+2 500) pour pas cher.',
  moins: 'Habitants moins heureux, loyers modérés (impôts −20 %), du bruit 🔊 pour les voisins.',
  effets: { logement: 2500, bonheur: -5, impots: -0.2, conso: { elec: 4, eau: 4, dechets: 5 } },
  voisinage: { bruit: [1, 1] },
  profils: ['industrie', 'chimie'],
  r: ['d:resSocBarre', 'd:resSocTour', 'd:resSocEquerre'],
});
specialite('residentiel', 'pavillons', {
  nom: 'Lotissement pavillonnaire', icone: '🏡',
  cout: 3500, entretien: 45, tech: null,
  plus: 'Maisons et jardins : habitants plus heureux, ménages aisés (impôts +15 %), de la verdure.',
  moins: '25 % d’habitants en moins, plus cher, et les jardins et piscines boivent de l’eau 💧.',
  effets: { bonheur: 5, impots: 0.15, conso: { eau: 4, elec: 2 } },
  mult: { logement: 0.75 },
  voisinage: { nature: [1, 0] },
  profils: ['vin', 'tourisme'],
  r: ['d:resPav3', 'd:resPavImpasse', 'd:resPavPiscine'],
});
specialite('residentiel', 'luxe', {
  nom: 'Résidence de luxe', icone: '💎',
  cout: 9000, entretien: 130, tech: 'luxe',
  plus: 'Tour et villas haut de gamme : impôts +50 %, habitants comblés, un peu de tourisme, et du prestige ✨ qui fait monter les adresses voisines.',
  moins: 'Très chère, presque pas de logements en plus, piscines et climatisation gourmandes en eau et électricité.',
  effets: { logement: 300, impots: 0.5, bonheur: 4, attrait: 4, conso: { elec: 6, eau: 6 } },
  voisinage: { prestige: [2, 2] },
  profils: ['tourisme', 'savoir'],
  r: ['d:resLuxTour', 'd:resLuxJardin', 'd:resLuxVilla'],
});
specialite('residentiel', 'ecole', {
  nom: 'École', icone: '🏫',
  cout: 2000, entretien: 35, tech: null,
  plus: 'Éducation de base pour le quartier et ses voisins (1 case) : sans école à portée, un quartier ne passe pas au niveau 3 ; avec un campus à 3 cases, l’éducation devient supérieure (travailleurs qualifiés, recherche 🔬).',
  moins: 'Prend un emplacement de spécialité, sans un logement de plus.',
  effets: { emplois: 60, bonheur: 1, conso: { elec: 1, eau: 1 } },
  voisinage: { education: [1, 1] },
  r: ['d:resEcole', 'd:resEcoleSport', 'd:resEcoleCour'],
});

// ─────────────────────────────────────────────────────────────
//  Installations d'énergie des jeux (production, stockage, réseau), quartiers et fermes, dessinés dans le vocabulaire de models.js.
//  ENERGIE[clé](rng) rend un modèle { body, win, neon, parts, emitters, height } qui tient dans une case (rayon ≈ 0,8).
//  Les clés sont celles de l'ancien rendu (BAT, QBAT, bFerme de src/rendu/modernes.js).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { MODELS, PAL, nouveauModele as M, animer as A, geoDe, passant, trajet, tour6, monte, balance, helice, rot,
  plot, windows, immeuble, lamp, crate, barrels, car, treeS, hedge, railing, ladder, fenceHex, parking, bench, planter, floodlight, hazard, cabinet,
  auto, camion, gyro, ventilo, METAL, DARKM, WOOD } from './models.js';

const BETON = 0xd9d5c9, CHARBON = 0x2a2730, GRAVIER = 0xbdb6a6, EAU = 0x4f9fd0, ROUGE = 0xff3b3b, ISOL = 0x8a5a3a;

// ── Aides ────────────────────────────────────────────────────
/** Halle : bloc sur soubassement, bandeau de couleur, fenêtres sur les deux longues faces. */
function halle(m, x, z, y, w, h, d, c, bande, cols = 3, rows = 1, ry = 0) {
  m.body.box(w, h, d, c, { x, y, z, ry }); m.body.box(w + 0.01, 0.015, d + 0.01, 0xb8b2ba, { x, y, z, ry });
  if (bande != null) m.body.box(w + 0.02, 0.025, d + 0.02, bande, { x, y: y + h - 0.03, z, ry });
  if (cols) windows(m, w, h * 0.8, d, y, cols, rows, { x, z, ry });
}
/** Cheminée à bandes, couronne sombre, feu de balisage et fumée. */
function cheminee(m, x, z, y, h, r, c1, c2 = c1, type = 'smoke', rate = 4, seg = 10) {
  m.body.cyl(r * 0.72, r, h, seg, (xx, yy) => (Math.floor((yy - y) / (h / 7)) % 2 ? c1 : c2), { x, y, z });
  m.body.cyl(r * 0.82, r * 0.82, 0.015, seg, DARKM, { x, y: y + h, z });
  m.neon.box(0.018, 0.018, 0.018, ROUGE, { x: x + r * 0.8, y: y + h * 0.93, z });
  m.emitters.push({ x, y: y + h + 0.03, z, type, rate });
}
/** Tour de refroidissement (hyperboloïde) sur ses béquilles, panache de vapeur. */
function tourRefroid(m, x, z, y, s = 1, rate = 7) {
  m.body.lathe([[0.3, 0.04], [0.24, 0.3], [0.18, 0.62], [0.2, 0.9], [0.205, 0.92], [0.193, 0.92], [0.172, 0.64], [0, 0.62]] /* (et l'intérieur, vu d'en haut) */.map(([a, b]) => [a * s, b * s]), 18, (xx, yy) => (yy - y > 0.86 * s ? 0xd9d4cc : PAL.white), { x, y, z });
  m.body.cyl(0.31 * s, 0.31 * s, 0.012, 18, 0xc9c3b8, { x, y, z });
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; m.body.seg([x + Math.cos(a) * 0.3 * s, y, z + Math.sin(a) * 0.3 * s], [x + Math.cos(a + 0.26) * 0.3 * s, y + 0.045 * s, z + Math.sin(a + 0.26) * 0.3 * s], 0.006, 0xc9c3b8); }
  m.neon.box(0.018, 0.018, 0.018, ROUGE, { x: x + 0.2 * s, y: y + 0.92 * s, z });
  m.emitters.push({ x, y: y + 0.95 * s, z, type: 'steam', rate });
}
/** Cuve cylindrique : bandeau, toit bombé, échelle. */
function cuve(m, x, z, y, r, h, c, bande) {
  m.body.cyl(r, r, h, 14, c, { x, y, z }); m.body.ball(r, c, { x, y: y + h, z, sy: 0.25 }, 1);
  if (bande != null) m.body.cyl(r + 0.004, r + 0.004, 0.022, 14, bande, { x, y: y + h * 0.72, z });
  ladder(m.body, x + r + 0.004, z, y, y + h, 0);
}
/** Tas (charbon, plaquettes de bois) : cône écrasé et éboulis. */
function tas(m, x, z, y, r, c, rng) {
  m.body.cone(r, r * 0.7, 7, c, { x, y, z, ry: rng() * 3 });
  m.body.cone(r * 0.6, r * 0.42, 6, c, { x: x + r * 0.7, y, z: z + r * 0.3 }); m.body.cone(r * 0.45, r * 0.3, 5, c, { x: x - r * 0.5, y, z: z + r * 0.7 });
}
/** Convoyeur incliné de a à b sur ses palées, avec la matière qui monte. */
function convoyeur(m, a, b, id, c = CHARBON) {
  m.body.seg(a, b, 0.014, 0x6b6f75); m.body.seg([a[0], a[1] + 0.012, a[2]], [b[0], b[1] + 0.012, b[2]], 0.009, DARKM);
  for (const k of [0.35, 0.7, 1]) { const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; m.body.seg([p[0], 0.035, p[2]], p, 0.006, METAL); }
  for (let i = 0; i < 3; i++) A(m, id + i, geoDe(g => g.box(0.02, 0.012, 0.02, c)), (t, o) => { const k = (t * 0.22 + i / 3) % 1; return o.makeTranslation(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 0.022, a[2] + (b[2] - a[2]) * k); });
}
/** Voyant qui clignote. */
function voyant(m, id, x, y, z, c = ROUGE, w = 3, ph = 0) {
  A(m, id, geoDe(g => g.box(0.02, 0.02, 0.02, c)), { glow: true, move: (t, o) => { const s = Math.sin(t * w + ph) > 0 ? 1 : 0.05; return o.makeScale(s, s, s).setPosition(x, y, z); } });
}
/** Éolienne : mât, nacelle, rotor tripale face à +z qui tourne au vent. */
function eolienne(m, x, z, y, h, id) {
  const k = h / 1.45;
  m.body.cyl(0.022 * k, 0.045 * k, h, 8, (xx, yy) => (yy - y > 0.1 && yy - y < 0.17 ? PAL.red : PAL.white), { x, y, z });
  m.body.box(0.07 * k, 0.07 * k, 0.17 * k, PAL.white, { x, y: y + h - 0.01, z: z + 0.02 * k });
  m.neon.box(0.02, 0.02, 0.02, ROUGE, { x, y: y + h + 0.07 * k, z });
  A(m, id, geoDe(g => { g.ball(0.04 * k, PAL.white); for (let i = 0; i < 3; i++) g.add(new THREE.BoxGeometry(0.045 * k, 0.62 * k, 0.012 * k).translate(0, 0.33 * k, 0), (xx, yy) => (Math.hypot(xx, yy) > 0.52 * k ? PAL.red : PAL.white), { rz: i * Math.PI * 2 / 3 }); }),
    { pivot: [x, y + h + 0.025 * k, z + 0.12 * k], axis: 'z', speed: 'windfast' });
}
/** Transformateur : cuve, radiateurs à ailettes, trois traversées isolées, conservateur d'huile. */
function transfo(m, x, z, y, s = 1, ry = 0) {
  const P = (lx, lz) => { const r = rot(lx * s, lz * s, ry); return { x: x + r.x, z: z + r.z }; };
  m.body.box(0.2 * s, 0.012, 0.16 * s, 0xa8a296, { x, y, z, ry }); m.body.box(0.15 * s, 0.11 * s, 0.1 * s, 0x8e9aa4, { x, y: y + 0.012, z, ry });
  for (let k = -3; k <= 3; k++) for (const sz of [-1, 1]) m.body.box(0.008 * s, 0.085 * s, 0.03 * s, 0x77838d, { ...P(k * 0.02, sz * 0.066), y: y + 0.02, ry });
  for (const k of [-1, 0, 1]) { const p = P(k * 0.045, 0); m.body.cyl(0.006 * s, 0.01 * s, 0.07 * s, 6, ISOL, { ...p, y: y + 0.12 * s }); for (let i = 0; i < 3; i++) m.body.cyl(0.013 * s, 0.013 * s, 0.005, 6, 0xb07a52, { ...p, y: y + (0.135 + i * 0.016) * s }); }
  m.body.cyl(0.018 * s, 0.018 * s, 0.1 * s, 8, 0x9aa3ad, { ...P(0, -0.03), y: y + 0.15 * s, rz: Math.PI / 2 });
}
/** Portique de poste : deux poteaux en treillis, une poutre, trois chaînes d'isolateurs. */
function portique(m, x0, z0, x1, z1, y, h) {
  m.body.truss([x0, y, z0], [x0, y + h, z0], 0.04, 0x9aa3ad, 0.003); m.body.truss([x1, y, z1], [x1, y + h, z1], 0.04, 0x9aa3ad, 0.003);
  m.body.truss([x0, y + h, z0], [x1, y + h, z1], 0.035, 0x9aa3ad, 0.003);
  for (const k of [0.25, 0.5, 0.75]) { const x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; for (let i = 0; i < 3; i++) m.body.cyl(0.009, 0.009, 0.008, 6, i % 2 ? 0xb07a52 : ISOL, { x, y: y + h - 0.05 + i * 0.012, z }); }
}
/** Jeu de barres : trois tubes parallèles sur des colonnes isolantes. */
function barres(m, x0, x1, z, y, h = 0.16) {
  for (const dz of [-0.04, 0, 0.04]) {
    m.body.seg([x0, y + h, z + dz], [x1, y + h, z + dz], 0.004, 0xc8ccd4, 6);
    for (const k of [0.08, 0.5, 0.92]) { const x = x0 + (x1 - x0) * k; m.body.cyl(0.004, 0.006, h * 0.55, 4, 0x9aa3ad, { x, y, z: z + dz }); m.body.cyl(0.008, 0.008, h * 0.45, 6, ISOL, { x, y: y + h * 0.55, z: z + dz }); }
  }
}
/** Maison de village : murs clairs, toit de tuiles, porte, fenêtres, souche de cheminée. */
function chaumiere(m, x, z, ry, rng, y, s = 1) {
  const w = (0.19 + rng() * 0.05) * s, d = 0.15 * s, h = (0.11 + rng() * 0.04) * s, P = (lx, lz) => { const r = rot(lx, lz, ry); return { x: x + r.x, z: z + r.z }; };
  m.body.box(w, h, d, rng.pick([0xf6eedb, 0xf1e2c2, 0xfaf6ee, 0xefe3c6]), { x, y, z, ry }); m.body.roof(w + 0.03, d + 0.035, 0.085 * s, rng.pick([0xd9573b, 0xe07a3a, 0xc4493a, 0x8a5a44]), { x, y: y + h, z, ry });
  m.body.box(0.035, h * 0.6, 0.008, 0x7a4a2e, { ...P(-w * 0.22, d / 2 + 0.003), y, ry });
  m.win.box(w * 0.26, h * 0.3, 0.008, 0xffd890, { ...P(w * 0.2, d / 2 + 0.002), y: y + h * 0.4, ry }); m.win.box(w * 0.4, h * 0.3, 0.008, 0xffd890, { ...P(0, -d / 2 - 0.002), y: y + h * 0.4, ry });
  for (const sx of [-1, 1]) m.body.box(0.008, h * 0.34, w * 0.14, 0x5d7a3a, { ...P(w * 0.2 + sx * w * 0.17, d / 2 + 0.003), y: y + h * 0.38, ry: ry + Math.PI / 2 }); // volets
  const c = P(w * 0.28, -d * 0.1); m.body.box(0.028, 0.09 * s, 0.028, 0xa0583e, { ...c, y: y + h + 0.02, ry });
  return { x: c.x, y: y + h + 0.12 * s, z: c.z };
}
const sol = (m, y, c, r = 0.8) => m.body.hexp(r, 0.006, c, { y });                                    // dalle ou gravier du site
const personne = (m, id, c, pts, y, v = 0.03, loop = false) => A(m, id, passant(c), trajet(pts, v, y, { loop }));
const TRACTEUR = (c) => geoDe(g => { g.box(0.05, 0.035, 0.08, c, { y: 0.02 }); g.box(0.045, 0.035, 0.035, 0x3a3f55, { y: 0.055, z: -0.02 }); for (const sx of [-1, 1]) { g.cyl(0.02, 0.02, 0.012, 8, DARKM, { x: sx * 0.03, y: 0.02, z: -0.02, rz: Math.PI / 2 }); g.cyl(0.011, 0.011, 0.01, 6, DARKM, { x: sx * 0.028, y: 0.011, z: 0.03, rz: Math.PI / 2 }); } });
const CHARGEUSE = (c = PAL.yellow) => geoDe(g => { g.box(0.05, 0.03, 0.08, c, { y: 0.012 }); g.box(0.04, 0.03, 0.035, 0x3a3f55, { y: 0.042, z: -0.015 }); g.box(0.06, 0.025, 0.02, DARKM, { y: 0.01, z: 0.055 }); g.seg([0, 0.04, 0.02], [0, 0.025, 0.05], 0.005, c); });
const CITERNE = (c = PAL.blue) => geoDe(g => { g.add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8).rotateX(Math.PI / 2), 0xe8ecf2, { y: 0.045, z: -0.02 }); g.box(0.06, 0.04, 0.045, c, { y: 0.014, z: 0.07 }); g.box(0.05, 0.012, 0.17, DARKM, { y: 0.008 }); });

export const ENERGIE = {
  // ── Production ─────────────────────────────────────────────
  usine(rng) { // usine électrique de 1900 : halle de brique à hautes baies, lanterneau, salle des chaudières, grande cheminée de brique, parc à charbon
    const m = M(); const y = plot(m);
    const br = rng.pick([0xa8553c, 0xb7634a, 0x9c4f3a]), br2 = 0x8a3f2c;
    sol(m, y, 0xa9a394);
    m.body.box(0.56, 0.3, 0.36, br, { x: -0.14, y, z: 0.1 }); m.body.box(0.58, 0.02, 0.38, 0xe8dcc8, { x: -0.14, y: y + 0.28, z: 0.1 }); m.body.box(0.575, 0.03, 0.375, br2, { x: -0.14, y, z: 0.1 });
    m.body.roof(0.6, 0.4, 0.13, 0x5a4741, { x: -0.14, y: y + 0.3, z: 0.1 }); m.body.box(0.34, 0.04, 0.08, 0x6b5750, { x: -0.14, y: y + 0.41, z: 0.1 }); m.win.box(0.3, 0.02, 0.085, 0xffe2a8, { x: -0.14, y: y + 0.415, z: 0.1 }); m.body.roof(0.36, 0.1, 0.03, 0x5a4741, { x: -0.14, y: y + 0.45, z: 0.1 });
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const x = -0.35 + k * 0.14, z = 0.1 + s * 0.181; m.win.box(0.06, 0.15, 0.008, 0xf2d27a, { x, y: y + 0.07, z }); m.body.cyl(0.03, 0.03, 0.008, 8, 0xe8dcc8, { x, y: y + 0.22, z: z - 0.004, rx: Math.PI / 2 }); m.body.box(0.006, 0.15, 0.01, br2, { x, y: y + 0.07, z }); } // baies cintrées à meneau
    m.body.box(0.012, 0.15, 0.11, 0x3d2e28, { x: -0.423, y, z: 0.1 }); m.body.box(0.014, 0.02, 0.13, 0xe8dcc8, { x: -0.423, y: y + 0.15, z: 0.1 });        // grand portail du pignon
    m.body.box(0.24, 0.22, 0.28, br, { x: 0.3, y, z: 0.04 }); m.body.roof(0.3, 0.27, 0.07, 0x5a4741, { x: 0.3, y: y + 0.22, z: 0.04, ry: Math.PI / 2 }); windows(m, 0.24, 0.2, 0.28, y, 2, 1, { x: 0.3, z: 0.04 }); // salle des chaudières
    m.body.box(0.13, 0.14, 0.13, br2, { x: 0.36, y, z: -0.32 }); cheminee(m, 0.36, -0.32, y + 0.14, 0.95, 0.06, br, br2, 'dark', 4, 8); m.body.seg([0.36, y + 0.1, -0.26], [0.3, y + 0.14, -0.1], 0.02, br2); // carneau
    tas(m, -0.36, -0.36, y, 0.17, CHARBON, rng);
    for (const x of [-0.02, 0.02]) m.body.seg([-0.2 + x, y + 0.002, -0.34], [0.22 + x, y + 0.002, -0.2], 0.003, METAL);                                // voie étroite
    A(m, 'wagonnet', geoDe(g => { g.box(0.045, 0.028, 0.06, 0x3d3a44, { y: 0.01 }); g.box(0.035, 0.012, 0.05, CHARBON, { y: 0.036 }); }), trajet([[-0.2, -0.34], [0.22, -0.2]], 0.04, y, { flip: false }));
    barrels(m, 0.56, 0.3, y, rng); crate(m, 0.52, 0.42, y); lamp(m, -0.55, 0.3, y); lamp(m, 0.1, 0.42, y); fenceHex(m.body, 0.82, y, 0x6b5750, 1, 0.04);
    personne(m, 'ouvrier', 0x3a4a6a, [[-0.5, 0.1], [-0.55, -0.2], [-0.4, -0.2]], y); personne(m, 'chauffeur', 0x6b4f3a, [[0.1, -0.15], [0.3, -0.14]], y, 0.02);
    m.height = 1.15; return m;
  },
  fil(rng) { // usine au fil de l'eau : la rivière traverse (vers +x), seuil et vannes, passerelle, petite salle des turbines sur la rive
    const m = M(); const y = plot(m);
    m.body.box(0.72, 0.03, 0.62, EAU, { x: -0.38, y: y + 0.03, z: -0.12 }); m.body.box(0.72, 0.03, 0.62, 0x5fb0dc, { x: 0.38, y: y - 0.01, z: -0.12 });     // bief amont (haut), aval (bas)
    m.body.box(0.09, 0.075, 0.66, BETON, { x: 0, y, z: -0.12 });                                                                                             // seuil
    m.body.box(0.16, 0.006, 0.44, 0xe9f6fb, { x: 0.1, y: y + 0.035, z: -0.2, rz: -0.42 }); for (let k = 0; k < 4; k++) m.body.ball(0.025, 0xf4fbff, { x: 0.19 + (k % 2) * 0.03, y: y + 0.022, z: -0.38 + k * 0.12 }, 1); // lame d'eau, écume
    for (const z of [-0.43, 0.02, 0.19]) m.body.box(0.12, 0.13, 0.03, 0xc9c4b6, { x: 0, y, z });                                                             // piles
    m.body.box(0.02, 0.07, 0.15, 0x4a6a8a, { x: -0.02, y: y + 0.04, z: 0.105 }); m.body.box(0.05, 0.09, 0.012, METAL, { x: -0.02, y: y + 0.13, z: 0.105 });   // vanne de prise, son portique
    A(m, 'volant', geoDe(g => { g.box(0.05, 0.005, 0.005, PAL.red); g.box(0.005, 0.05, 0.005, PAL.red); }), { pivot: [-0.05, y + 0.19, 0.105], axis: 'x', speed: 0.9 });
    m.body.box(0.05, 0.008, 0.66, WOOD, { x: 0.02, y: y + 0.13, z: -0.12 }); for (const s of [-1, 1]) { m.body.seg([0.02 + s * 0.024, y + 0.165, -0.45], [0.02 + s * 0.024, y + 0.165, 0.21], 0.0025, DARKM); for (let k = 0; k < 6; k++) m.body.box(0.004, 0.03, 0.004, DARKM, { x: 0.02 + s * 0.024, y: y + 0.136, z: -0.44 + k * 0.128 }); } // passerelle
    for (let k = 0; k < 5; k++) m.body.box(0.05, 0.012 + k * 0.006, 0.05, 0xb8b2a2, { x: 0.12 - k * 0.05, y: y, z: -0.47 });                                 // passe à poissons
    const mur = rng.pick([0xd8cbb0, 0xe3d6ba, 0xcfc0a2]);
    m.body.box(0.34, 0.2, 0.26, mur, { x: 0.14, y, z: 0.38 }); m.body.box(0.35, 0.04, 0.27, 0xa89a82, { x: 0.14, y, z: 0.38 }); m.body.roof(0.38, 0.3, 0.1, 0x7a5a44, { x: 0.14, y: y + 0.2, z: 0.38 }); // salle des turbines
    windows(m, 0.34, 0.2, 0.26, y, 3, 1, { x: 0.14, z: 0.38 }); m.body.box(0.012, 0.11, 0.07, 0x5a4a3a, { x: 0.312, y, z: 0.4 });
    m.body.box(0.1, 0.05, 0.1, 0x3f6f9a, { x: 0.2, y: y - 0.01, z: 0.22 });                                                                                  // canal de fuite
    m.body.box(0.05, 0.06, 0.04, 0x8e9aa4, { x: -0.1, y, z: 0.54 }); m.body.cyl(0.006, 0.009, 0.3, 5, WOOD, { x: -0.22, y, z: 0.56 }); m.body.box(0.11, 0.008, 0.008, WOOD, { x: -0.22, y: y + 0.27, z: 0.56 }); for (const s of [-1, 1]) m.body.cyl(0.006, 0.006, 0.014, 5, 0xe8ecf2, { x: -0.22 + s * 0.045, y: y + 0.278, z: 0.56 }); // transformateur, poteau de la ligne
    treeS(m, -0.5, 0.42, y, rng); treeS(m, 0.55, 0.36, y, rng); treeS(m, -0.3, -0.58, y, rng); lamp(m, 0.36, 0.5, y, 0.16);
    A(m, 'barque', geoDe(g => { g.box(0.035, 0.012, 0.09, WOOD); g.box(0.012, 0.022, 0.009, 0x3a6fd8, { y: 0.012 }); g.ball(0.0075, 0xf0c8a0, { y: 0.042 }); }), trajet([[-0.62, -0.3], [-0.3, -0.15], [-0.6, 0.0]], 0.02, y + 0.06));
    personne(m, 'eclusier', 0x6b4f3a, [[0.02, 0.18], [0.02, -0.42]], y + 0.138, 0.02);
    m.emitters.push({ x: 0.2, y: y + 0.04, z: -0.2, type: 'steam', rate: 1.5 });                                                                             // embruns
    m.height = 0.4; return m;
  },
  barrage(rng) { // barrage-poids : retenue haute à l'amont (−x), mur à gradins, évacuateur de crue, route de crête, usine au pied
    const m = M(); const y = plot(m);
    m.body.box(0.5, 0.5, 1.0, EAU, { x: -0.36, y, z: 0 }); m.body.box(0.6, 0.02, 0.9, 0x5fb0dc, { x: 0.45, y: y - 0.005, z: 0 });                              // retenue, rivière à l'aval
    for (let k = 0; k < 6; k++) m.body.box(0.3 - k * 0.04, 0.1, 1.08, k % 2 ? 0xd0ccc0 : BETON, { x: -0.02 - k * 0.02, y: y + k * 0.1, z: 0 });               // corps du barrage, parement aval à gradins
    m.body.box(0.16, 0.02, 1.14, 0xbcb7aa, { x: -0.1, y: y + 0.6, z: 0 }); m.body.box(0.09, 0.004, 1.12, 0x5a5664, { x: -0.1, y: y + 0.62, z: 0 });            // crête, chaussée
    for (const s of [-1, 1]) m.body.box(0.008, 0.025, 1.12, 0xe8e4dc, { x: -0.1 + s * 0.07, y: y + 0.62, z: 0 });
    for (const z of [-0.13, 0, 0.13]) { m.body.box(0.36, 0.008, 0.1, 0xe9f6fb, { x: 0.09, y: y + 0.24, z, rz: -1.1 }); m.body.box(0.05, 0.07, 0.1, 0x4a6a8a, { x: -0.06, y: y + 0.52, z }); } // évacuateur : vannes et lames d'eau
    for (const z of [-0.2, -0.065, 0.065, 0.2]) m.body.box(0.3, 0.012, 0.02, BETON, { x: 0.08, y: y + 0.26, z, rz: -1.1 });                                   // bajoyers
    for (let k = 0; k < 4; k++) m.body.ball(0.04, 0xf4fbff, { x: 0.27 + (k % 2) * 0.04, y: y + 0.02, z: -0.15 + k * 0.1 }, 1);
    for (const z of [-0.36, 0.36]) { m.body.cyl(0.05, 0.055, 0.3, 8, 0xc9c4b6, { x: -0.2, y: y + 0.42, z }); m.body.cone(0.06, 0.05, 8, 0x5c6f82, { x: -0.2, y: y + 0.72, z }); m.win.box(0.03, 0.03, 0.105, 0xffe2a8, { x: -0.2, y: y + 0.63, z }); } // tours de prise d'eau
    for (const [s, r] of [[-1, 0.2], [1, 0.22]]) for (let k = 0; k < 3; k++) m.body.add(new THREE.DodecahedronGeometry(r - k * 0.04), k % 2 ? 0x8f8478 : 0x7a6f66, { x: -0.3 + k * 0.28, y: y + 0.28 - k * 0.08, z: s * (0.57 - k * 0.02), sy: 1.5 - k * 0.3, ry: rng() * 3 }); // versants de la vallée
    halle(m, 0.42, 0.44, y, 0.26, 0.17, 0.22, 0xc9c4b6, 0x5c6f82, 2, 1); m.body.roof(0.28, 0.24, 0.06, 0x5c6f82, { x: 0.42, y: y + 0.17, z: 0.44 });        // usine hydroélectrique
    m.body.pipe([[0.0, y + 0.3, 0.44], [0.16, y + 0.12, 0.44], [0.3, y + 0.06, 0.44]], 0.022, 0x8a8f99);                                                       // conduite forcée
    transfo(m, 0.6, 0.26, y, 0.6); m.body.cyl(0.005, 0.008, 0.32, 4, METAL, { x: 0.68, y, z: 0.4 }); m.body.box(0.012, 0.008, 0.14, METAL, { x: 0.68, y: y + 0.29, z: 0.4 });
    for (const z of [-0.45, 0, 0.45]) lamp(m, -0.15, z, y + 0.62, 0.1);
    A(m, 'voiture', auto(rng.pick([PAL.red, PAL.blue, 0xf2f0ea])), trajet([[-0.1, -0.52], [-0.1, 0.52]], 0.06, y + 0.624));
    A(m, 'voilier', geoDe(g => { g.box(0.03, 0.012, 0.08, PAL.white); g.box(0.003, 0.09, 0.003, WOOD, { y: 0.012 }); g.box(0.002, 0.07, 0.04, 0xfff4e0, { y: 0.03, z: -0.022 }); }), trajet([[-0.5, -0.3], [-0.42, 0.1], [-0.52, 0.34]], 0.015, y + 0.5));
    personne(m, 'agent', PAL.orange, [[0.3, 0.6], [0.56, 0.62], [0.6, 0.4]], y, 0.02);
    m.emitters.push({ x: 0.3, y: y + 0.05, z: 0, type: 'steam', rate: 3 });
    m.height = 0.8; return m;
  },
  charbon(rng) { // centrale à charbon de 1925 : salle des machines en brique, chaufferie haute, cheminée rouge et blanche, parc à charbon, convoyeur
    const m = M(); const y = plot(m);
    sol(m, y, 0xa9a394);
    const br = rng.pick([0xb7634a, 0xa8553c]);
    halle(m, -0.14, 0.14, y, 0.56, 0.3, 0.36, br, 0x5a4741, 5, 2); m.body.box(0.6, 0.03, 0.4, 0x5a4741, { x: -0.14, y: y + 0.3, z: 0.14 });                 // salle des machines
    for (let k = 0; k < 3; k++) { m.body.box(0.1, 0.03, 0.2, 0x6b5750, { x: -0.3 + k * 0.16, y: y + 0.33, z: 0.14 }); m.win.box(0.08, 0.015, 0.205, 0xffe2a8, { x: -0.3 + k * 0.16, y: y + 0.34, z: 0.14 }); } // lanterneaux
    m.body.box(0.3, 0.56, 0.3, 0x9ea2a8, { x: 0.3, y, z: 0.0 }); for (let k = 1; k < 5; k++) m.body.box(0.31, 0.008, 0.31, 0x7d8188, { x: 0.3, y: y + k * 0.11, z: 0.0 }); // chaufferie bardée
    m.body.box(0.2, 0.05, 0.2, 0x7d8188, { x: 0.3, y: y + 0.56, z: 0.0 }); windows(m, 0.3, 0.5, 0.3, y + 0.04, 2, 4, { x: 0.3, z: 0.0 }, false);
    cheminee(m, 0.42, 0.42, y, 1.15, 0.085, PAL.roofR, 0xf6f2ea, 'dark', 5); m.body.seg([0.35, y + 0.22, 0.14], [0.42, y + 0.16, 0.36], 0.03, 0x7d8188);      // cheminée, carneau
    tas(m, -0.44, -0.4, y, 0.22, CHARBON, rng); tas(m, -0.08, -0.52, y, 0.13, CHARBON, rng);
    m.body.box(0.09, 0.07, 0.09, 0x6b6f75, { x: -0.3, y, z: -0.26 }); convoyeur(m, [-0.3, y + 0.07, -0.26], [0.2, y + 0.5, -0.1], 'charbon');                // trémie, convoyeur vers la chaufferie
    for (const x of [-0.016, 0.016]) m.body.box(0.004, 0.004, 0.7, METAL, { x: -0.66 + x, y, z: 0.05, ry: 0.5 });                                              // embranchement ferré
    A(m, 'wagon', geoDe(g => { g.box(0.05, 0.035, 0.1, 0x4a4654, { y: 0.012 }); g.box(0.04, 0.012, 0.09, CHARBON, { y: 0.045 }); g.box(0.05, 0.035, 0.1, 0x4a4654, { y: 0.012, z: -0.115 }); g.box(0.04, 0.012, 0.09, CHARBON, { y: 0.045, z: -0.115 }); }), trajet([[-0.5, 0.32], [-0.74, -0.1]], 0.03, y, { flip: false }));
    A(m, 'chargeuse', CHARGEUSE(), trajet([[-0.5, -0.12], [-0.3, -0.18], [-0.15, -0.34]], 0.035, y));
    transfo(m, -0.36, 0.5, y, 0.7); lamp(m, 0.0, 0.46, y); floodlight(m, -0.62, -0.2, y, 0.4); fenceHex(m.body, 0.82, y, 0x6b6f75, 2, 0.04);
    personne(m, 'ouvrier', PAL.orange, [[0.0, 0.42], [0.2, 0.46], [0.3, 0.3]], y);
    m.height = 1.25; return m;
  },
  charbonG(rng) { // grande centrale à charbon (1955) : deux tranches, deux tours de refroidissement, cheminée géante, roue-pelle sur le parc
    const m = M(); const y = plot(m);
    sol(m, y, 0xa9a394);
    tourRefroid(m, -0.42, -0.34, y, 0.82, 7); tourRefroid(m, 0.02, -0.5, y, 0.7, 6);
    halle(m, 0.02, 0.2, y, 0.74, 0.24, 0.24, rng.pick([0xe2ded4, 0xd8dce4]), 0x3f6fa0, 7, 2);                                                               // salle des machines
    for (const x of [-0.18, 0.2]) { m.body.box(0.26, 0.5, 0.2, 0x9ea2a8, { x, y, z: 0.0 }); m.body.box(0.27, 0.03, 0.21, 0x3f6fa0, { x, y: y + 0.44, z: 0.0 }); m.body.box(0.12, 0.06, 0.12, 0x7d8188, { x, y: y + 0.5, z: 0.0 }); for (let k = 0; k < 4; k++) m.win.box(0.2, 0.012, 0.204, 0xffe2a8, { x, y: y + 0.1 + k * 0.08, z: 0.0 }); } // deux chaudières
    cheminee(m, 0.5, -0.14, y, 1.6, 0.075, 0xf6f2ea, PAL.roofR, 'dark', 6, 12); for (const x of [-0.18, 0.2]) m.body.seg([x + 0.12, y + 0.3, -0.06], [0.5, y + 0.2, -0.14], 0.022, 0x7d8188);
    tas(m, -0.5, 0.42, y, 0.17, CHARBON, rng); m.body.box(0.44, 0.03, 0.14, CHARBON, { x: -0.3, y, z: 0.56, ry: 0.5 });                                       // parc à charbon en andain
    m.body.box(0.05, 0.07, 0.05, PAL.yellow, { x: -0.2, y, z: 0.44 }); m.body.seg([-0.2, y + 0.07, 0.44], [-0.36, y + 0.12, 0.5], 0.008, PAL.yellow);          // roue-pelle : châssis, flèche
    A(m, 'roue', geoDe(g => { for (let k = 0; k < 8; k++) g.box(0.012, 0.045, 0.012, PAL.orange, { y: 0.02, rz: k * Math.PI / 4 }); }), { pivot: [-0.38, y + 0.12, 0.5], axis: 'z', speed: 1.4 });
    convoyeur(m, [-0.16, y + 0.06, 0.4], [-0.18, y + 0.46, 0.1], 'charbon');
    transfo(m, 0.44, 0.44, y, 0.8); transfo(m, 0.2, 0.46, y, 0.8); portique(m, 0.08, 0.62, 0.56, 0.62, y, 0.32);
    A(m, 'ronde', camion(0xf2b033), trajet(tour6(0.74), 0.05, y, { loop: true })); personne(m, 'technicien', PAL.orange, [[0.0, 0.36], [0.3, 0.36]], y, 0.025);
    floodlight(m, 0.66, 0.2, y, 0.45); fenceHex(m.body, 0.83, y, 0xb8bcc6, 0, 0.04);
    m.height = 1.7; return m;
  },
  fioul(rng) { // centrale au fioul : deux bacs de stockage dans leur cuvette, chaufferie claire, haute cheminée de béton, rack de tuyaux, camion-citerne
    const m = M(); const y = plot(m);
    sol(m, y, 0xb0ab9d);
    for (const z of [-0.36, 0.06]) { cuve(m, -0.42, z, y, 0.17, 0.26, 0xe9e6dd, 0xa07850); railing(m.body, -0.42, y + 0.26, z, 0.165, METAL, 10, 0.025); }
    for (const [x, z, w, d] of [[-0.42, -0.58, 0.48, 0.015], [-0.42, 0.29, 0.48, 0.015], [-0.655, -0.145, 0.015, 0.88], [-0.185, -0.145, 0.015, 0.88]]) m.body.box(w, 0.035, d, 0xc9c4b6, { x, y, z }); // cuvette de rétention
    halle(m, 0.24, -0.06, y, 0.46, 0.36, 0.36, rng.pick([0xd8d4c8, 0xe2ded4]), 0x6b4f3a, 4, 2); m.body.box(0.3, 0.06, 0.2, 0xb8b4a8, { x: 0.24, y: y + 0.36, z: -0.06 });
    ventilo(m, 0.1, y + 0.42, -0.06, 'ventilo', 0.035); ventilo(m, 0.36, y + 0.42, -0.06, 'ventilo2', 0.035);
    cheminee(m, 0.36, 0.42, y, 1.25, 0.08, 0xc9c4b6, 0xc9c4b6, 'dark', 4); m.body.cyl(0.062, 0.066, 0.12, 10, PAL.roofR, { x: 0.36, y: y + 1.08, z: 0.42 }); m.body.seg([0.3, y + 0.2, 0.12], [0.36, y + 0.14, 0.38], 0.03, 0xb8b4a8);
    for (const [c, dy] of [[0xc9a03a, 0], [0x8a8f99, 0.022], [0x3d3a44, 0.044]]) m.body.pipe([[-0.25, y + 0.1 + dy, 0.06], [-0.1, y + 0.1 + dy, 0.06], [-0.1, y + 0.1 + dy, -0.06], [0.01, y + 0.1 + dy, -0.06]], 0.008, c); // rack de tuyaux
    for (const x of [-0.17, -0.1]) m.body.box(0.006, 0.1, 0.006, METAL, { x, y, z: 0.06 });
    m.body.box(0.16, 0.012, 0.1, 0xa8a296, { x: -0.3, y, z: 0.5 }); m.body.box(0.006, 0.09, 0.006, PAL.yellow, { x: -0.3, y, z: 0.44 }); m.body.seg([-0.3, y + 0.09, 0.44], [-0.3, y + 0.09, 0.5], 0.005, PAL.yellow); hazard(m, -0.3, 0.57, y, 0.18); // poste de dépotage
    A(m, 'citerne', CITERNE(rng.pick([PAL.blue, PAL.red, 0x3fa86b])), trajet([[-0.3, 0.5], [0.0, 0.62], [0.5, 0.66], [0.74, 0.36]], 0.05, y, { flip: false }));
    transfo(m, 0.6, -0.42, y, 0.7); cabinet(m, 0.6, 0.14, y); lamp(m, -0.02, 0.4, y); floodlight(m, -0.62, 0.42, y, 0.4);
    personne(m, 'operateur', PAL.orange, [[-0.14, 0.4], [-0.1, 0.2], [0.0, 0.2]], y); voyant(m, 'alerte', -0.42, y + 0.34, -0.36, 0xffa040, 2);
    m.height = 1.3; return m;
  },
  tac(rng) { // turbine à combustion : capotage bas, caisson de filtres d'entrée d'air, deux échappements courts, cuve de fioul, aéroréfrigérant
    const m = M(); const y = plot(m);
    sol(m, y, 0xb0ab9d);
    const bande = rng.pick([0xe0607e, 0xd9573b, 0x3f7fb5]);
    for (const [i, z] of [-0.2, 0.2].entries()) {
      m.body.box(0.5, 0.13, 0.16, 0xe9e6dd, { x: -0.1, y: y + 0.02, z }); m.body.box(0.51, 0.02, 0.165, bande, { x: -0.1, y: y + 0.12, z }); for (const x of [-0.3, 0.1]) m.body.box(0.04, 0.02, 0.17, 0x8a8f99, { x, y, z }); // capotage sur longrines
      for (let k = 0; k < 4; k++) m.body.box(0.05, 0.08, 0.004, 0xb8bcc6, { x: -0.28 + k * 0.12, y: y + 0.03, z: z + 0.082 });                                // portes de visite
      m.body.box(0.2, 0.16, 0.2, 0xd4d8de, { x: -0.44, y: y + 0.17, z }); m.body.box(0.006, 0.12, 0.19, 0x9aa3ad, { x: -0.545, y: y + 0.19, z }); // filtres d'entrée d'air (surélevés)
      for (let k = 0; k < 4; k++) m.body.box(0.008, 0.008, 0.2, 0x8a8f99, { x: -0.546, y: y + 0.2 + k * 0.03, z }); for (const sx of [-1, 1]) m.body.box(0.008, 0.17, 0.008, METAL, { x: -0.44 + sx * 0.09, y, z: z + 0.09 });
      m.body.box(0.12, 0.3, 0.14, 0xa9adb3, { x: 0.24, y, z }); m.body.cyl(0.07, 0.055, 0.34, 4, 0x8e929c, { x: 0.24, y: y + 0.3, z, ry: Math.PI / 4 }); m.body.cyl(0.075, 0.075, 0.015, 4, DARKM, { x: 0.24, y: y + 0.64, z, ry: Math.PI / 4 }); // échappement évasé
      m.emitters.push({ x: 0.24, y: y + 0.68, z, type: 'exhaust', rate: 3 }); voyant(m, 'marche' + i, 0.01, y + 0.15, z + 0.085, 0x5aff8a, 1.5, i * 2);
    }
    cuve(m, 0.52, -0.3, y, 0.13, 0.2, 0xf4f3ee, bande); m.body.pipe([[0.4, y + 0.04, -0.3], [0.3, y + 0.04, -0.3], [0.3, y + 0.04, -0.2]], 0.008, 0xc9a03a);
    m.body.box(0.2, 0.05, 0.12, 0xc8ccd4, { x: 0.5, y: y + 0.05, z: 0.3 }); for (const sx of [-1, 1]) m.body.box(0.008, 0.05, 0.1, METAL, { x: 0.5 + sx * 0.09, y, z: 0.3 }); // aéroréfrigérant
    for (const [i, x] of [0.45, 0.55].entries()) A(m, 'ventilo' + i, helice(0.04), { pivot: [x, y + 0.105, 0.3], speed: 7 + i });
    transfo(m, -0.1, 0.5, y, 0.75); halle(m, -0.48, 0.5, y, 0.18, 0.12, 0.14, PAL.white, bande, 2, 1); m.body.seg([-0.1, y + 0.16, 0.5], [-0.1, y + 0.16, 0.28], 0.004, 0xc8ccd4, 6);
    floodlight(m, 0.66, 0.0, y, 0.35); fenceHex(m.body, 0.82, y, 0xb8bcc6, 0, 0.04); personne(m, 'technicien', PAL.orange, [[-0.4, 0.4], [-0.1, 0.0], [0.4, 0.02]], y);
    A(m, 'utilitaire', auto(0xf2f0ea), trajet([[-0.3, 0.66], [0.3, 0.7], [0.72, 0.4]], 0.05, y, { flip: false }));
    m.height = 0.75; return m;
  },
  nucleaire(rng) { // réacteur 900 MW : bâtiment réacteur cylindrique à dôme, bâtiment combustible, longue salle des machines, une grande tour de refroidissement
    const m = M(); const y = plot(m);
    sol(m, y, 0xbab4a4);
    tourRefroid(m, -0.4, -0.36, y, 0.95, 9);
    m.body.cyl(0.19, 0.19, 0.34, 20, 0xf3f0e8, { x: 0.3, y, z: -0.26 }); m.body.add(new THREE.SphereGeometry(0.19, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xeeeae0, { x: 0.3, y: y + 0.34, z: -0.26, sy: 0.75 }); // enceinte, dôme
    m.body.cyl(0.195, 0.195, 0.02, 20, 0xd9d4cc, { x: 0.3, y: y + 0.32, z: -0.26 }); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; m.body.box(0.02, 0.33, 0.014, 0xe2ded4, { x: 0.3 + Math.cos(a) * 0.192, y, z: -0.26 + Math.sin(a) * 0.192, ry: -a + Math.PI / 2 }); } // ceinture, nervures de précontrainte
    m.body.cyl(0.03, 0.03, 0.03, 8, 0xd9d4cc, { x: 0.3, y: y + 0.48, z: -0.26 }); voyant(m, 'balise', 0.3, y + 0.52, -0.26, ROUGE, 2);
    m.body.box(0.2, 0.26, 0.16, 0xe3dfd5, { x: 0.56, y, z: -0.14 }); m.body.box(0.21, 0.02, 0.17, PAL.roofR, { x: 0.56, y: y + 0.22, z: -0.14 });         // bâtiment combustible
    m.body.cyl(0.018, 0.022, 0.5, 6, 0xc8ccd4, { x: 0.5, y, z: -0.44 });                                                                                     // cheminée de ventilation
    halle(m, 0.22, 0.2, y, 0.62, 0.24, 0.24, 0xe3dfd5, rng.pick([PAL.roofR, 0x3f6fa0]), 6, 2); m.body.box(0.5, 0.025, 0.14, 0xc9c5ba, { x: 0.22, y: y + 0.24, z: 0.2 }); // salle des machines
    m.body.pipe([[0.3, y + 0.2, -0.08], [0.3, y + 0.2, 0.08]], 0.02, 0xc8ccd4); m.body.pipe([[-0.14, y + 0.06, 0.2], [-0.3, y + 0.06, 0.2], [-0.36, y + 0.06, -0.08]], 0.022, 0x9aa3ad); // vapeur, eau de refroidissement
    transfo(m, 0.14, 0.48, y, 0.8); transfo(m, 0.4, 0.48, y, 0.8); portique(m, 0.0, 0.64, 0.54, 0.64, y, 0.3);
    halle(m, -0.42, 0.42, y, 0.22, 0.14, 0.16, PAL.white, 0x3f6fa0, 3, 1); parking(m, -0.42, 0.6, y, 0, 3); car(m, -0.46, 0.6, y, 0, rng);                   // bâtiment d'accueil
    fenceHex(m.body, 0.84, y, 0xb8bcc6, 1, 0.05); for (const [x, z] of [[0.7, 0.3], [-0.7, 0.1]]) floodlight(m, x, z, y, 0.4);
    A(m, 'ronde', auto(0xf2f0ea), trajet(tour6(0.76), 0.06, y, { loop: true })); personne(m, 'agent', 0xf2f0ea, [[-0.3, 0.52], [0.0, 0.36], [0.3, 0.36]], y); personne(m, 'agente', PAL.orange, [[0.6, 0.04], [0.62, 0.3]], y, 0.02);
    m.height = 1.05; return m;
  },
  gaz(rng) { // cycle combiné gaz : halle de la turbine, deux chaudières de récupération à cheminée fine, aérocondenseur à ventilateurs, poste de détente du gaz
    const m = M(); const y = plot(m);
    sol(m, y, 0xb0ab9d);
    halle(m, -0.1, 0.24, y, 0.66, 0.24, 0.3, 0xece8dd, 0x3f7fb5, 6, 2); for (let k = 0; k < 3; k++) m.body.box(0.12, 0.02, 0.2, 0xd4d8de, { x: -0.3 + k * 0.2, y: y + 0.24, z: 0.24 });
    for (const [i, x] of [-0.32, 0.08].entries()) {
      m.body.box(0.22, 0.38, 0.22, 0xb7bcc2, { x, y, z: -0.16 }); m.body.box(0.16, 0.1, 0.16, 0xa9adb3, { x, y: y + 0.38, z: -0.16 }); for (let k = 1; k < 4; k++) m.body.box(0.225, 0.008, 0.225, 0x8e929c, { x, y: y + k * 0.095, z: -0.16 }); // chaudière de récupération
      m.body.box(0.14, 0.14, 0.16, 0x9aa3ad, { x, y: y + 0.06, z: 0.02 });                                                                                   // gaine depuis la turbine
      m.body.cyl(0.04, 0.05, 0.9, 10, 0xc8ccd4, { x, y, z: -0.36 }); m.body.cyl(0.043, 0.043, 0.05, 10, 0x3f7fb5, { x, y: y + 0.8, z: -0.36 }); m.neon.box(0.018, 0.018, 0.018, ROUGE, { x: x + 0.04, y: y + 0.88, z: -0.36 });
      railing(m.body, x, y + 0.6, -0.36, 0.06, METAL, 8, 0.025); ladder(m.body, x - 0.05, -0.36, y, y + 0.6, 0); m.emitters.push({ x, y: y + 0.93, z: -0.36, type: 'steam', rate: 4 });
      A(m, 'vent' + i, helice(0.03), { pivot: [x, y + 0.485, -0.16], speed: 5 + i });
    }
    m.body.box(0.3, 0.05, 0.3, 0xd4d8de, { x: 0.52, y: y + 0.2, z: 0.02 }); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.truss([0.52 + sx * 0.13, y, 0.02 + sz * 0.13], [0.52 + sx * 0.13, y + 0.2, 0.02 + sz * 0.13], 0.03, METAL, 0.003); // aérocondenseur sur pilotis
    for (const s of [-1, 1]) m.body.box(0.3, 0.1, 0.006, 0xc0c4cc, { x: 0.52, y: y + 0.25, z: 0.02 + s * 0.08, rx: s * 0.6 });
    for (const [i, [x, z]] of [[0.45, -0.05], [0.59, -0.05], [0.45, 0.09], [0.59, 0.09]].entries()) A(m, 'aero' + i, helice(0.05, 0x6b6f75), { pivot: [x, y + 0.195, z], speed: 6 + i * 0.5 });
    m.body.ball(0.09, 0xf4f3ee, { x: 0.52, y: y + 0.12, z: -0.42 }, 1); for (let k = 0; k < 4; k++) m.body.cyl(0.006, 0.006, 0.1, 4, METAL, { x: 0.52 + Math.cos(k * 1.57) * 0.07, y, z: -0.42 + Math.sin(k * 1.57) * 0.07 }); // sphère de gaz
    m.body.pipe([[0.74, y + 0.03, -0.3], [0.6, y + 0.03, -0.3], [0.5, y + 0.03, -0.28], [0.2, y + 0.03, -0.02], [0.08, y + 0.03, 0.06]], 0.012, PAL.yellow); m.body.box(0.03, 0.03, 0.03, PAL.red, { x: 0.64, y: y + 0.03, z: -0.3 }); // gazoduc jaune, vanne
    A(m, 'vanne', geoDe(g => { g.box(0.04, 0.005, 0.005, PAL.red); g.box(0.005, 0.005, 0.04, PAL.red); }), { pivot: [0.64, y + 0.075, -0.3], speed: 0.8 });
    transfo(m, -0.44, 0.54, y, 0.75); transfo(m, -0.16, 0.56, y, 0.75); portique(m, -0.52, 0.66, -0.04, 0.66, y, 0.26);
    fenceHex(m.body, 0.83, y, 0xb8bcc6, 5, 0.04); floodlight(m, 0.3, 0.6, y, 0.4); personne(m, 'technicien', PAL.orange, [[0.3, 0.46], [0.5, 0.3], [0.7, 0.2]], y); A(m, 'utilitaire', camion(0xf2f0ea), trajet([[0.2, 0.56], [0.5, 0.56], [0.74, 0.3]], 0.04, y, { flip: false }));
    m.height = 1.0; return m;
  },
  eolien(rng) { // parc éolien : trois machines sur leur plateforme de grutage, pistes d'accès, poste de livraison
    const m = M(); const y = plot(m);
    const sites = [[-0.42, -0.34, 1.25], [0.44, -0.2, 1.4], [-0.02, 0.4, 1.1]];
    for (const [i, [x, z, h]] of sites.entries()) {
      m.body.cyl(0.11, 0.12, 0.012, 10, 0xc9c4b6, { x, y, z }); m.body.cyl(0.06, 0.07, 0.03, 8, PAL.offw, { x, y, z }); eolienne(m, x, z, y + 0.03, h, 'rotor' + i);
      m.body.box(0.2, 0.004, 0.12, 0xcfc8bc, { x: x + 0.14, y: y + 0.001, z: z + 0.1 }); m.body.box(0.012, 0.03, 0.002, 0x5a5664, { x, y: y + 0.03, z: z + 0.047 }); // aire de grutage, porte du mât
    }
    for (const [a, b] of [[sites[0], sites[2]], [sites[1], sites[2]], [sites[2], [0.3, 0.8]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); m.body.box(L, 0.003, 0.05, 0xd6ccb4, { x: (a[0] + b[0]) / 2, y: y + 0.0005, z: (a[1] + b[1]) / 2, ry: -Math.atan2(b[1] - a[1], b[0] - a[0]) }); } // pistes
    halle(m, 0.5, 0.42, y, 0.16, 0.1, 0.12, 0x9cab8a, 0x6f8060, 2, 1); m.body.box(0.17, 0.01, 0.13, 0x6f8060, { x: 0.5, y: y + 0.1, z: 0.42 }); cabinet(m, 0.62, 0.5, y);      // poste de livraison
    m.body.cyl(0.004, 0.006, 0.5, 4, METAL, { x: -0.6, y, z: 0.3 }); A(m, 'anemometre', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.04, 0.003, 0.003, METAL, { x: Math.cos(k * 2.09) * 0.02, z: Math.sin(k * 2.09) * 0.02, ry: -k * 2.09 }); g.ball(0.007, DARKM, { x: Math.cos(k * 2.09) * 0.04, z: Math.sin(k * 2.09) * 0.04 }); } }), { pivot: [-0.6, y + 0.5, 0.3], speed: 'wind' }); // mât de mesure
    for (const [x, z] of [[-0.6, -0.02], [0.14, -0.56], [0.7, 0.14]]) treeS(m, x, z, y, rng);
    A(m, 'pickup', auto(0xf2f0ea), trajet([[0.3, 0.78], [-0.02, 0.46], [-0.4, -0.24]], 0.05, y)); personne(m, 'technicien', PAL.orange, [[0.5, 0.52], [0.46, 0.0], [0.44, -0.12]], y, 0.025);
    A(m, 'moutons', geoDe(g => { for (const [x, z] of [[0, 0], [0.035, 0.02], [-0.02, 0.04]]) { g.box(0.016, 0.012, 0.024, PAL.white, { x, y: 0.006, z }); g.box(0.008, 0.008, 0.008, 0x2f2b36, { x, y: 0.012, z: z + 0.014 }); } }), trajet([[-0.2, -0.6], [-0.1, -0.5], [-0.26, -0.5]], 0.008, y, { loop: true }));
    m.height = 1.7; return m;
  },
  biomasse(rng) { // centrale biomasse : halle bardée de bois à toit vert, silo, parc à grumes, tas de plaquettes, convoyeur, cheminée à panache blanc
    const m = M(); const y = plot(m);
    sol(m, y, 0xb8a98a);
    m.body.box(0.5, 0.3, 0.36, 0x9c7a52, { x: -0.06, y, z: 0.12 }); for (let k = 0; k < 12; k++) m.body.box(0.006, 0.3, 0.364, 0x86663f, { x: -0.3 + k * 0.044, y, z: 0.12 });   // bardage à claire-voie
    m.body.box(0.51, 0.05, 0.37, 0xc9c4b6, { x: -0.06, y, z: 0.12 }); m.body.roof(0.4, 0.54, 0.12, rng.pick([0x5d7a3a, 0x6f8f44]), { x: -0.06, y: y + 0.3, z: 0.12, ry: Math.PI / 2 });
    windows(m, 0.5, 0.26, 0.36, y + 0.04, 4, 1, { x: -0.06, z: 0.12 }); m.body.box(0.012, 0.16, 0.14, 0x5a5664, { x: -0.316, y, z: 0.12 });
    m.body.box(0.16, 0.42, 0.16, 0xb8b4a8, { x: 0.3, y, z: 0.1 }); m.body.box(0.17, 0.02, 0.17, 0x5d7a3a, { x: 0.3, y: y + 0.36, z: 0.1 });                 // chaudière
    m.body.box(0.12, 0.16, 0.12, 0xc8ccd4, { x: 0.46, y, z: 0.26 }); m.body.cone(0.07, 0.05, 4, 0xa9adb3, { x: 0.46, y: y + 0.16, z: 0.26, ry: Math.PI / 4 }); // filtre à manches
    cheminee(m, 0.56, 0.42, y, 0.95, 0.055, 0xc9c4b6, 0xd9d5c9, 'steam', 5);
    cuve(m, 0.5, -0.16, y, 0.1, 0.4, 0xc8ccd4, 0x5d7a3a); m.body.cone(0.1, 0.06, 14, 0xa9adb3, { x: 0.5, y: y + 0.4, z: -0.16 });                              // silo
    for (let i = 0; i < 9; i++) { const r = i < 4 ? 0 : i < 7 ? 1 : 2; m.body.add(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 7).rotateZ(Math.PI / 2), i % 2 ? 0xa0703f : 0x8f6236, { x: -0.42, y: y + 0.03 + r * 0.052, z: -0.6 + (i - [0, 4, 7][r]) * 0.062 + r * 0.031, ry: 0.25 }); } // grumes
    tas(m, 0.02, -0.42, y, 0.18, 0xc9a56a, rng); m.body.box(0.08, 0.06, 0.08, 0x6b6f75, { x: 0.16, y, z: -0.24 }); convoyeur(m, [0.16, y + 0.06, -0.24], [0.3, y + 0.36, 0.02], 'plaquettes', 0xc9a56a);
    A(m, 'chargeuse', CHARGEUSE(0x3fa86b), trajet([[-0.3, -0.3], [-0.14, -0.36], [0.06, -0.24]], 0.035, y));
    A(m, 'grumier', geoDe(g => { g.box(0.05, 0.04, 0.045, 0x3fa86b, { y: 0.014, z: 0.08 }); g.box(0.05, 0.008, 0.18, DARKM, { y: 0.01 }); for (const x of [-0.014, 0.014]) g.add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6).rotateX(Math.PI / 2), 0xa0703f, { x, y: 0.03, z: -0.02 }); g.add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6).rotateX(Math.PI / 2), 0x8f6236, { y: 0.05, z: -0.02 }); }), trajet([[-0.62, -0.3], [-0.64, 0.3], [-0.3, 0.64], [0.3, 0.7]], 0.04, y, { flip: false }));
    treeS(m, -0.58, 0.5, y, rng); treeS(m, 0.66, 0.1, y, rng); lamp(m, -0.4, 0.34, y); personne(m, 'forestier', 0x3fa86b, [[-0.24, -0.5], [-0.3, -0.2], [-0.4, 0.12]], y);
    m.height = 1.05; return m;
  },
  solaire(rng) { // ferme solaire : les rangées de panneaux du moteur, plus le poste de livraison, les onduleurs, la clôture et le mât météo
    const m = MODELS.solaire(rng); const y = m.grassField ? 0 : 0.035;
    halle(m, -0.12, 0.72, y, 0.18, 0.1, 0.1, 0xd4d8de, 0x3a6fd8, 2, 1); m.body.box(0.2, 0.012, 0.12, 0x9aa3ad, { x: -0.12, y: y + 0.1, z: 0.72 });         // poste de livraison
    for (const x of [0.06, 0.14, 0.22]) { m.body.box(0.05, 0.06, 0.04, 0xf2f0ea, { x, y, z: 0.72 }); m.neon.box(0.01, 0.01, 0.004, 0x5aff8a, { x, y: y + 0.04, z: 0.741 }); } // onduleurs
    if (m.grassField) fenceHex(m.body, 0.84, y, 0xb8bcc6, 1, 0.04);
    m.body.cyl(0.004, 0.006, 0.22, 4, METAL, { x: -0.34, y, z: 0.7 }); A(m, 'girouette', geoDe(g => { g.box(0.05, 0.004, 0.004, DARKM); g.box(0.016, 0.014, 0.003, PAL.red, { x: -0.022 }); }), { pivot: [-0.34, y + 0.22, 0.7], speed: 'wind' });
    A(m, 'tondeuse', geoDe(g => { for (const [x, z] of [[0, 0], [0.04, 0.02]]) { g.box(0.016, 0.012, 0.024, PAL.white, { x, y: 0.006, z }); g.box(0.008, 0.008, 0.008, 0x2f2b36, { x, y: 0.012, z: z + 0.014 }); } }), trajet([[-0.5, 0.12], [0.5, 0.12]], 0.01, y)); // des moutons entretiennent l'herbe
    voyant(m, 'injection', -0.12, y + 0.13, 0.72, 0x5aff8a, 1.5);
    m.height = 0.3; return m;
  },
  offshore(rng) { // éolien en mer : quatre machines sur monopieu et pièce de transition jaune, poste en mer sur jacket, navire de maintenance
    const m = M(); const y = plot(m);
    m.body.hexp(0.86, 0.02, 0x3f86c0, { y }); const ym = y + 0.02;
    for (let k = 0; k < 9; k++) m.body.box(0.08 + rng() * 0.08, 0.002, 0.012, 0x8cc4e8, { x: (rng() - 0.5) * 1.2, y: ym, z: (rng() - 0.5) * 1.1 });           // vaguelettes
    for (const [i, [x, z, h]] of [[-0.46, -0.3, 1.3], [0.42, -0.36, 1.4], [0.5, 0.26, 1.2], [-0.4, 0.34, 1.25]].entries()) {
      m.body.cyl(0.05, 0.05, 0.1, 10, PAL.yellow, { x, y: ym, z }); m.body.cyl(0.075, 0.075, 0.008, 10, 0xc8a02a, { x, y: ym + 0.1, z }); railing(m.body, x, ym + 0.108, z, 0.07, PAL.yellow, 8, 0.02); // pièce de transition, plateforme
      m.body.box(0.01, 0.1, 0.02, DARKM, { x: x + 0.055, y: ym, z }); m.body.cyl(0.07, 0.07, 0.003, 10, 0xd8f0fa, { x, y: ym + 0.001, z });                  // échelle d'accostage, remous
      eolienne(m, x, z, ym + 0.1, h, 'rotor' + i);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.seg([0.02 + sx * 0.09, ym, sz * 0.09], [0.02 + sx * 0.06, ym + 0.16, sz * 0.06], 0.008, PAL.yellow, 6); // jacket du poste en mer
    for (const s of [-1, 1]) { m.body.seg([-0.07, ym + 0.02, s * 0.09], [0.08, ym + 0.15, s * 0.06], 0.004, PAL.yellow); m.body.seg([0.02 + s * 0.09, ym + 0.02, -0.09], [0.02 + s * 0.06, ym + 0.15, 0.06], 0.004, PAL.yellow); }
    m.body.box(0.2, 0.1, 0.18, 0xf2f0ea, { x: 0.02, y: ym + 0.16, z: 0 }); m.body.box(0.21, 0.02, 0.19, PAL.yellow, { x: 0.02, y: ym + 0.16, z: 0 }); windows(m, 0.2, 0.1, 0.18, ym + 0.17, 3, 1, { x: 0.02, z: 0 });
    m.body.cyl(0.07, 0.07, 0.008, 8, 0x5a7a5a, { x: 0.06, y: ym + 0.29, z: 0 }); m.body.box(0.05, 0.003, 0.012, PAL.white, { x: 0.06, y: ym + 0.298, z: 0 }); m.body.box(0.012, 0.003, 0.05, PAL.white, { x: 0.06, y: ym + 0.2985, z: 0 }); m.body.cyl(0.006, 0.006, 0.03, 4, METAL, { x: 0.06, y: ym + 0.26, z: 0 }); // hélisurface
    m.body.seg([-0.06, ym + 0.26, -0.06], [-0.16, ym + 0.36, -0.1], 0.005, PAL.orange); voyant(m, 'feu', -0.06, ym + 0.28, 0.07, 0xffe060, 2.5);            // grue de bord, feu de signalisation
    A(m, 'navire', geoDe(g => { g.box(0.06, 0.03, 0.17, PAL.roofR, { y: -0.005 }); g.cone(0.03, 0.05, 4, PAL.roofR, { y: 0.01, z: 0.105, rx: Math.PI / 2, ry: Math.PI / 4 }); g.box(0.05, 0.035, 0.05, PAL.white, { y: 0.025, z: 0.04 }); g.box(0.052, 0.01, 0.052, 0x2f3446, { y: 0.045, z: 0.04 }); g.box(0.003, 0.05, 0.003, METAL, { y: 0.06, z: 0.04 }); }), trajet(tour6(0.66), 0.035, ym, { loop: true }));
    A(m, 'bouee', geoDe(g => { g.cone(0.018, 0.04, 6, PAL.red); g.box(0.008, 0.008, 0.008, 0xffe060, { y: 0.04 }); }), balance(-0.02, ym, 0.6, 0.25, 1.6));
    A(m, 'mouettes', geoDe(g => { for (const [x, yy] of [[0.3, 0], [0.38, 0.04], [0.33, -0.03]]) { g.box(0.03, 0.003, 0.008, PAL.white, { x, y: yy, rz: 0.3 }); g.box(0.03, 0.003, 0.008, PAL.white, { x: x + 0.026, y: yy, rz: -0.3 }); } }), { pivot: [0, ym + 0.6, 0], speed: -0.6 });
    m.height = 1.75; return m;
  },
  smr(rng) { // petit réacteur modulaire : deux modules à demi enterrés sous une halle basse, salle des machines compacte, aéroréfrigérants à ventilateurs
    const m = M(); const y = plot(m);
    sol(m, y, 0xbab4a4);
    m.body.box(0.6, 0.06, 0.34, 0xc9c5ba, { x: -0.14, y, z: -0.22 });                                                                                        // radier commun
    for (const [i, x] of [-0.3, 0.02].entries()) {
      m.body.cyl(0.13, 0.13, 0.2, 16, 0xf3f0e8, { x, y: y + 0.06, z: -0.22 }); m.body.add(new THREE.SphereGeometry(0.13, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8e4da, { x, y: y + 0.26, z: -0.22, sy: 0.5 });
      m.body.cyl(0.134, 0.134, 0.02, 16, 0x7cc0f2, { x, y: y + 0.2, z: -0.22 }); m.neon.cyl(0.03, 0.03, 0.012, 8, 0x9fe8ff, { x, y: y + 0.325, z: -0.22 });  // liseré, témoin du module
      voyant(m, 'module' + i, x, y + 0.35, -0.22, 0x5aff8a, 1.2, i * 1.6);
      m.body.pipe([[x, y + 0.14, -0.1], [x, y + 0.14, 0.02]], 0.016, 0xc8ccd4);
    }
    m.body.box(0.05, 0.2, 0.12, 0xd4d8de, { x: -0.14, y: y + 0.06, z: -0.22 });                                                                              // sas entre les modules
    halle(m, -0.14, 0.14, y, 0.56, 0.2, 0.22, 0xe3dfd5, 0x7cc0f2, 5, 1); ventilo(m, -0.3, y + 0.2, 0.14, 'ventilo', 0.035); for (let k = 0; k < 3; k++) m.body.box(0.1, 0.006, 0.16, PAL.panel, { x: -0.14 + k * 0.12, y: y + 0.21, z: 0.14, rz: 0.12 }); // salle des machines, panneaux
    for (const [i, z] of [-0.3, -0.12, 0.06].entries()) {                                                                                                    // cellules d'aéroréfrigérant
      m.body.box(0.16, 0.16, 0.16, 0xd4d8de, { x: 0.46, y, z }); for (let k = 0; k < 4; k++) m.body.box(0.162, 0.006, 0.162, 0x9aa3ad, { x: 0.46, y: y + 0.02 + k * 0.03, z });
      m.body.cyl(0.06, 0.07, 0.04, 10, 0xc0c4cc, { x: 0.46, y: y + 0.16, z }); A(m, 'aero' + i, helice(0.05, 0x6b6f75), { pivot: [0.46, y + 0.2, z], speed: 6 + i });
      if (i !== 1) m.emitters.push({ x: 0.46, y: y + 0.22, z, type: 'steam', rate: 1.5 });
    }
    m.body.pipe([[0.14, y + 0.05, 0.14], [0.3, y + 0.05, 0.14], [0.3, y + 0.05, -0.12], [0.38, y + 0.05, -0.12]], 0.014, 0x9aa3ad);
    transfo(m, 0.3, 0.46, y, 0.75); halle(m, -0.44, 0.48, y, 0.2, 0.12, 0.14, PAL.white, 0x7cc0f2, 2, 1); parking(m, -0.16, 0.5, y, 0, 2); car(m, -0.2, 0.5, y, 0, rng);
    fenceHex(m.body, 0.83, y, 0xb8bcc6, 1, 0.05); lamp(m, 0.06, 0.4, y); floodlight(m, -0.66, -0.2, y, 0.35);
    personne(m, 'ingenieure', 0xf2f0ea, [[-0.44, 0.36], [-0.5, 0.0], [-0.52, -0.3]], y); A(m, 'ronde', auto(0xf2f0ea), trajet(tour6(0.75, -1), 0.05, y, { loop: true }));
    m.height = 0.5; return m;
  },
  fusion(rng) { // centrale à fusion : hall circulaire du tokamak (tore à secteurs, solénoïde central, plasma), halles d'assemblage et d'alimentation, usine cryogénique
    const m = M(); const y = plot(m);
    sol(m, y, 0xc6c2d6);
    m.body.cyl(0.4, 0.42, 0.1, 24, 0xe8e6f0, { x: -0.1, y, z: -0.08 }); m.neon.add(new THREE.TorusGeometry(0.41, 0.008, 4, 32).rotateX(Math.PI / 2), 0xb48ce0, { x: -0.1, y: y + 0.1, z: -0.08 }); // hall circulaire
    m.body.add(new THREE.TorusGeometry(0.25, 0.115, 8, 18).rotateX(Math.PI / 2), (xx, yy, zz) => (Math.floor((Math.atan2(zz + 0.08, xx + 0.1) + Math.PI) / (Math.PI / 9)) % 2 ? 0xd9d4ec : 0xc3bbe0), { x: -0.1, y: y + 0.19, z: -0.08 }); // tore à secteurs
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; m.body.add(new THREE.TorusGeometry(0.125, 0.012, 4, 12), 0x8a7ab8, { x: -0.1 + Math.cos(a) * 0.25, y: y + 0.19, z: -0.08 + Math.sin(a) * 0.25, ry: -a }); } // bobines toroïdales
    m.body.cyl(0.085, 0.085, 0.36, 12, 0xb08af0, { x: -0.1, y: y + 0.04, z: -0.08 }); m.body.cyl(0.1, 0.1, 0.02, 12, 0x8a6ad0, { x: -0.1, y: y + 0.4, z: -0.08 }); // solénoïde central
    A(m, 'plasma', geoDe(g => g.ball(0.06, 0xffe27a, {}, 1)), { glow: true, move: (t, o) => { const s = 1 + Math.sin(t * 3) * 0.25; return o.makeScale(s, s, s).setPosition(-0.1, y + 0.5, -0.08); } });
    A(m, 'anneau', geoDe(g => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.box(0.05, 0.014, 0.014, 0xffb8f0, { x: Math.cos(a) * 0.25, z: Math.sin(a) * 0.25, ry: -a + Math.PI / 2 }); } }), { glow: true, pivot: [-0.1, y + 0.31, -0.08], speed: 2.2 }); // le plasma court dans le tore
    halle(m, 0.44, -0.3, y, 0.26, 0.5, 0.3, 0xeceaf2, 0xb48ce0, 2, 4); m.body.box(0.02, 0.4, 0.2, 0x8a8f99, { x: 0.3, y, z: -0.3 }); m.body.box(0.28, 0.012, 0.012, PAL.yellow, { x: 0.44, y: y + 0.5, z: -0.3 }); // halle d'assemblage, grande porte, pont roulant
    halle(m, 0.42, 0.22, y, 0.3, 0.18, 0.24, 0xe3dfe8, 0x8a6ad0, 3, 1); for (let k = 0; k < 3; k++) m.body.cyl(0.006, 0.01, 0.07, 6, ISOL, { x: 0.32 + k * 0.1, y: y + 0.18, z: 0.22 }); // alimentations des aimants
    for (const z of [0.5, 0.62]) { m.body.add(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 10).rotateZ(Math.PI / 2), PAL.white, { x: -0.3, y: y + 0.07, z }); for (const dx of [-0.08, 0.08]) m.body.box(0.02, 0.03, 0.07, METAL, { x: -0.3 + dx, y, z }); m.emitters.push({ x: -0.18, y: y + 0.12, z, type: 'steam', rate: 0.8 }); } // réservoirs d'hélium
    m.body.pipe([[-0.3, y + 0.12, 0.5], [-0.3, y + 0.16, 0.36], [-0.2, y + 0.12, 0.3]], 0.008, 0x9fe8ff); cabinet(m, -0.5, 0.5, y, 0xd9d4ec);
    transfo(m, 0.1, 0.56, y, 0.8); portique(m, -0.06, 0.7, 0.3, 0.7, y, 0.26);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; lamp(m, -0.1 + Math.cos(a) * 0.46, -0.08 + Math.sin(a) * 0.46, y, 0.12); }
    personne(m, 'physicienne', 0xf2f0ea, [[0.26, 0.04], [0.3, -0.1], [0.28, 0.4]], y); personne(m, 'physicien', 0xb48ce0, tour6(0.76), y, 0.03, true);
    A(m, 'navette', geoDe(g => { g.box(0.05, 0.03, 0.1, PAL.white, { y: 0.008 }); g.box(0.052, 0.012, 0.08, 0x9fe8ff, { y: 0.03 }); }), trajet(tour6(0.8, -1), 0.06, y, { loop: true }));
    m.height = 0.6; return m;
  },

  // ── Stockage et réseau ─────────────────────────────────────
  batterie(rng) { // batteries : deux rangées de conteneurs blancs à liseré, climatiseurs en bout, onduleurs, transformateur et local de commande
    const m = M(); const y = plot(m);
    sol(m, y, 0xb8b2a2);
    const lis = rng.pick([0x5fbf6b, 0x3fb7a8, 0x3a6fd8]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = (j - 0.5) * 0.52, z = (i - 1) * 0.3 - 0.1;
      m.body.box(0.42, 0.012, 0.18, 0xa8a296, { x, y, z }); m.body.box(0.4, 0.17, 0.16, 0xf3f3ef, { x, y: y + 0.012, z }); m.neon.box(0.404, 0.018, 0.164, lis, { x, y: y + 0.13, z }); // conteneur, liseré lumineux
      for (let k = 0; k < 6; k++) m.body.box(0.004, 0.12, 0.164, 0xdcdcd6, { x: x - 0.165 + k * 0.066, y: y + 0.012, z });                                    // tôle nervurée
      for (let k = 0; k < 4; k++) m.body.box(0.07, 0.1, 0.004, 0xd4d8de, { x: x - 0.135 + k * 0.09, y: y + 0.022, z: z + 0.081 });                             // portes des baies
      const s = j ? 1 : -1; m.body.box(0.05, 0.12, 0.12, 0xc8ccd4, { x: x + s * 0.225, y: y + 0.02, z }); A(m, 'clim' + i + j, geoDe(g => { g.box(0.004, 0.07, 0.012, DARKM, { y: -0.035 }); g.box(0.004, 0.012, 0.07, DARKM, { y: -0.006 }); }), { pivot: [x + s * 0.252, y + 0.08, z], axis: 'x', speed: 6 + i }); // climatiseur
      voyant(m, 'etat' + i + j, x - s * 0.19, y + 0.19, z, 0x5aff8a, 1 + i * 0.4, j * 2 + i);
      m.body.box(0.012, 0.012, 0.1, 0x6b6f75, { x: x - s * 0.1, y, z: z + 0.13 });                                                                             // chemin de câbles
    }
    for (const z of [-0.25, 0.05]) m.body.box(0.05, 0.1, 0.06, 0xe8ecf2, { x: 0, y, z });             // onduleurs dans l'allée
    transfo(m, -0.22, 0.52, y, 0.8); halle(m, 0.22, 0.54, y, 0.22, 0.13, 0.16, 0xf1efe6, lis, 2, 1); portique(m, -0.44, 0.66, 0.0, 0.66, y, 0.24);
    hazard(m, 0, 0.36, y, 0.5); m.body.box(0.04, 0.05, 0.02, PAL.red, { x: 0.44, y, z: 0.5 });                                                                 // armoire incendie
    fenceHex(m.body, 0.82, y, 0xb8bcc6, 1, 0.045); floodlight(m, 0.62, -0.42, y, 0.35); floodlight(m, -0.62, 0.36, y, 0.35);
    personne(m, 'technicienne', PAL.orange, [[0.0, -0.5], [0.0, 0.3], [0.2, 0.42]], y); A(m, 'utilitaire', auto(0xf2f0ea), trajet([[0.5, 0.62], [0.7, 0.3]], 0.03, y));
    m.height = 0.4; return m;
  },
  poste(rng) { // poste 225/63 kV : portique d'arrivée, jeux de barres, disjoncteurs, deux transformateurs dans leurs murs pare-feu, bâtiment de commande
    const m = M(); const y = plot(m);
    sol(m, y, GRAVIER);
    portique(m, -0.56, -0.42, 0.56, -0.42, y, 0.56); voyant(m, 'balise0', -0.56, y + 0.59, -0.42, ROUGE, 2); voyant(m, 'balise1', 0.56, y + 0.59, -0.42, ROUGE, 2, Math.PI);
    barres(m, -0.56, 0.56, -0.2, y, 0.2); barres(m, -0.5, 0.5, 0.38, y, 0.14);                                                                             // jeux de barres 225 et 63 kV
    for (const k of [0.25, 0.5, 0.75]) { const x = -0.56 + 1.12 * k; m.body.seg([x, y + 0.5, -0.42], [x, y + 0.2, -0.2], 0.0025, 0x3d3a44); }               // descentes de ligne
    for (const [i, x] of [-0.3, 0.3].entries()) {
      transfo(m, x, 0.1, y, 1.05); m.body.box(0.012, 0.18, 0.2, BETON, { x: x - 0.16, y, z: 0.1 }); m.body.box(0.012, 0.18, 0.2, BETON, { x: x + 0.16, y, z: 0.1 }); // murs pare-feu
      for (const dz of [-0.04, 0, 0.04]) { m.body.cyl(0.007, 0.009, 0.1, 6, ISOL, { x: x + dz * 2, y, z: -0.06 }); m.body.box(0.02, 0.014, 0.014, 0x9aa3ad, { x: x + dz * 2, y: y + 0.1, z: -0.06 }); } // disjoncteurs
      m.body.seg([x, y + 0.2, -0.2], [x, y + 0.2, 0.1], 0.0025, 0xc8ccd4); m.body.seg([x, y + 0.2, 0.1], [x, y + 0.14, 0.38], 0.0025, 0xc8ccd4);
      A(m, 'ventilo' + i, helice(0.022), { pivot: [x, y + 0.1, 0.19], axis: 'z', speed: 7 });
      for (const dz of [-0.04, 0.04]) A(m, 'sectionneur' + i + dz, geoDe(g => g.box(0.004, 0.05, 0.004, 0xc8ccd4)), balance(x + dz * 3.4, y + 0.14, 0.38 + dz, 0.5, 0.5 + i * 0.2, 'x')); // couteaux des sectionneurs
    }
    halle(m, 0.0, 0.6, y, 0.26, 0.14, 0.16, 0xf1efe6, 0x3f7fb5, 3, 1); m.body.box(0.05, 0.08, 0.008, 0x5a5664, { x: -0.08, y, z: 0.684 }); cabinet(m, 0.26, 0.62, y); // bâtiment de commande
    m.body.cyl(0.004, 0.006, 0.3, 4, METAL, { x: 0.13, y: y + 0.14, z: 0.6 }); m.body.box(0.05, 0.04, 0.004, 0xe8ecf2, { x: 0.13, y: y + 0.38, z: 0.6 });  // faisceau hertzien
    fenceHex(m.body, 0.83, y, 0xb8bcc6, 1, 0.05); for (let k = 0; k < 3; k++) m.body.box(0.03, 0.03, 0.002, PAL.yellow, { x: -0.4 + k * 0.4, y: y + 0.02, z: 0.7 });
    floodlight(m, -0.66, 0.2, y, 0.36); floodlight(m, 0.66, 0.2, y, 0.36); personne(m, 'agent', 0x3a6fd8, [[-0.2, 0.52], [-0.6, 0.3], [-0.62, -0.1]], y); A(m, 'utilitaire', auto(0x3a6fd8), trajet([[0.3, 0.72], [0.62, 0.42]], 0.03, y));
    m.height = 0.65; return m;
  },
  frontiere(rng) { // interconnexion : grand pylône d'ancrage de la ligne voisine, halle des valves de la station de conversion, filtres, transformateur
    const m = M(); const y = plot(m);
    sol(m, y, GRAVIER);
    const h = 1.5, c = 0x6b6f75, px = 0.42, pz = -0.34;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { m.body.seg([px + sx * 0.12, y, pz + sz * 0.12], [px + sx * 0.03, y + h * 0.62, pz + sz * 0.03], 0.008, c); m.body.seg([px + sx * 0.03, y + h * 0.62, pz + sz * 0.03], [px + sx * 0.02, y + h, pz + sz * 0.02], 0.006, c); m.body.box(0.04, 0.02, 0.04, BETON, { x: px + sx * 0.12, y, z: pz + sz * 0.12 }); }
    for (let k = 0; k < 6; k++) { const r0 = 0.12 - k * 0.015, r1 = 0.12 - (k + 1) * 0.015, y0 = y + k * h * 0.62 / 6, y1 = y + (k + 1) * h * 0.62 / 6; for (let i = 0; i < 4; i++) { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i], b = [[-1, -1], [1, -1], [1, 1], [-1, 1]][(i + 1) % 4]; m.body.seg([px + a[0] * r0, y0, pz + a[1] * r0], [px + b[0] * r1, y1, pz + b[1] * r1], 0.004, c); m.body.seg([px + a[0] * r1, y1, pz + a[1] * r1], [px + b[0] * r1, y1, pz + b[1] * r1], 0.004, c); } } // treillis
    for (const [yy, L] of [[0.66, 0.6], [0.8, 0.46], [0.94, 0.32]]) { m.body.truss([px - L / 2, y + h * yy, pz], [px + L / 2, y + h * yy, pz], 0.03, c, 0.003); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.body.cyl(0.009, 0.009, 0.01, 6, i % 2 ? 0xb07a52 : ISOL, { x: px + s * (L / 2 - 0.02), y: y + h * yy - 0.06 + i * 0.012, z: pz }); } // trois consoles, chaînes d'isolateurs
    m.body.cone(0.02, 0.08, 4, c, { x: px, y: y + h, z: pz }); A(m, 'gyro', gyro(0xff5a3a), { glow: true, pivot: [px, y + h + 0.08, pz], speed: 2.5 });
    for (let k = 0; k < 4; k++) m.body.box(0.05, 0.03, 0.006, k % 2 ? PAL.white : PAL.roofR, { x: px, y: y + h * 0.5 + k * 0.03, z: pz + 0.05 });            // balisage du fût
    halle(m, -0.26, -0.12, y, 0.44, 0.4, 0.34, 0xe6e4ee, 0xc3b0ea, 0); m.body.box(0.46, 0.012, 0.36, 0x9a8ad0, { x: -0.26, y: y + 0.4, z: -0.12 });         // halle des valves (aveugle)
    for (let k = 0; k < 5; k++) m.body.box(0.004, 0.36, 0.344, 0xd4d0e2, { x: -0.44 + k * 0.09, y: y + 0.02, z: -0.12 });
    for (const k of [-1, 0, 1]) { m.body.seg([-0.26 + k * 0.12, y + 0.26, 0.05], [-0.26 + k * 0.12, y + 0.2, 0.2], 0.012, ISOL, 6); m.body.cyl(0.006, 0.008, 0.2, 5, 0x9aa3ad, { x: -0.26 + k * 0.12, y, z: 0.2 }); } // traversées murales
    barres(m, -0.48, 0.0, 0.34, y, 0.14); transfo(m, -0.28, 0.54, y, 0.9);
    for (const x of [0.12, 0.24, 0.36]) { m.body.cyl(0.03, 0.03, 0.14, 8, 0xc8ccd4, { x, y: y + 0.06, z: 0.24 }); m.body.cyl(0.008, 0.01, 0.06, 5, ISOL, { x, y, z: 0.24 }); m.body.cyl(0.034, 0.034, 0.01, 8, 0x8a8f99, { x, y: y + 0.2, z: 0.24 }); } // bobines de filtrage
    m.body.seg([px, y + h * 0.66 - 0.06, pz], [0.0, y + 0.14, 0.34], 0.0025, 0x3d3a44); m.body.seg([px + 0.28, y + h * 0.66 - 0.06, pz], [0.7, y + h * 0.5, pz - 0.14], 0.0025, 0x3d3a44); // conducteurs vers le poste, vers la région voisine
    halle(m, 0.34, 0.54, y, 0.22, 0.12, 0.14, 0xf1efe6, 0xc3b0ea, 2, 1);
    m.body.cyl(0.005, 0.007, 0.16, 4, METAL, { x: 0.66, y, z: 0.14 }); m.body.box(0.004, 0.06, 0.12, 0xffc94d, { x: 0.66, y: y + 0.12, z: 0.14 }); m.body.box(0.006, 0.02, 0.1, 0x3d3a44, { x: 0.66, y: y + 0.14, z: 0.14 }); // panneau de limite de région
    A(m, 'drapeau', geoDe(g => g.box(0.07, 0.04, 0.003, rng.pick([0x3a6fd8, 0x3fa86b, 0xb48ce0]), { x: 0.035 })), balance(0.7, y + 0.32, 0.3, 0.35, 3, 'z')); m.body.cyl(0.004, 0.005, 0.36, 4, METAL, { x: 0.7, y, z: 0.3 });
    for (const [i, [x, z]] of [[-0.48, 0.05], [-0.04, 0.05]].entries()) voyant(m, 'valve' + i, x, y + 0.34, z, 0xc58cff, 1.4, i * 2);
    fenceHex(m.body, 0.83, y, 0xb8bcc6, 0, 0.05); floodlight(m, -0.64, 0.4, y, 0.36); personne(m, 'agente', 0x3a6fd8, [[0.34, 0.42], [0.1, 0.44], [-0.1, 0.56]], y);
    m.height = 1.65; return m;
  },

  // ── Quartiers ──────────────────────────────────────────────
  centre(rng) { // centre-ville : hôtel de ville à dôme doré sur sa place, couronne d'immeubles, fontaine, tramway
    const m = M(); const y = plot(m);
    m.body.cyl(0.36, 0.36, 0.006, 12, 0xe5d9bb, { y }); m.body.hexRing(0.36, 0.33, y + 0.007, 0xcbbf9f);                                                    // place pavée
    m.body.box(0.3, 0.2, 0.22, 0xf3e6c8, { y, z: -0.06 }); m.body.box(0.32, 0.02, 0.24, 0xd9c9a4, { y: y + 0.2, z: -0.06 }); m.body.box(0.12, 0.24, 0.05, 0xf3e6c8, { y, z: 0.07 }); m.body.roof(0.14, 0.07, 0.04, 0xd9c9a4, { y: y + 0.24, z: 0.07 }); // hôtel de ville, avant-corps à fronton
    for (const x of [-0.045, -0.015, 0.015, 0.045]) m.body.cyl(0.006, 0.006, 0.15, 6, PAL.white, { x, y: y + 0.03, z: 0.1 }); for (let k = 0; k < 3; k++) m.body.box(0.16 - k * 0.02, 0.01, 0.03, 0xd9c9a4, { y: y + k * 0.01, z: 0.115 - k * 0.008 }); // colonnes, perron
    windows(m, 0.3, 0.2, 0.22, y, 5, 2, { z: -0.06 }); m.body.cyl(0.07, 0.07, 0.07, 10, 0xf3e6c8, { y: y + 0.22, z: -0.06 }); m.body.add(new THREE.SphereGeometry(0.075, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xffc94d, { y: y + 0.29, z: -0.06 }); // tambour, dôme doré
    m.body.cyl(0.004, 0.004, 0.08, 4, METAL, { y: y + 0.36, z: -0.06 }); A(m, 'drapeau', geoDe(g => g.box(0.05, 0.03, 0.003, PAL.blue, { x: 0.025 })), balance(0, y + 0.42, -0.06, 0.4, 3.2, 'z'));
    m.win.cyl(0.02, 0.02, 0.006, 10, 0xfff4d0, { y: y + 0.21, z: 0.097, rx: Math.PI / 2 });                                                                  // horloge
    const k0 = rng.int(0, 4);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + 2.2; immeuble(m, Math.cos(a) * 0.56, Math.sin(a) * 0.56, -a + Math.PI / 2 + Math.PI, rng, y, (k0 + i * 2) % 5); } // (la trouée est au sud : la place s'ouvre vers +z)
    m.body.cyl(0.06, 0.065, 0.02, 10, 0xd8d2c8, { x: 0.0, y, z: 0.26 }); m.body.cyl(0.05, 0.05, 0.004, 10, 0x7fc8e8, { x: 0.0, y: y + 0.02, z: 0.26 }); m.body.cyl(0.008, 0.012, 0.05, 6, 0xd8d2c8, { x: 0.0, y: y + 0.02, z: 0.26 }); // fontaine
    A(m, 'jet', geoDe(g => g.cone(0.012, 0.05, 5, 0xd8f0fa)), (t, o) => o.makeScale(1, 0.7 + Math.sin(t * 5) * 0.3, 1).setPosition(0.0, y + 0.07, 0.26));
    for (const [x, z] of [[-0.2, 0.22], [0.2, 0.22]]) { treeS(m, x, z, y, rng); bench(m, x * 0.7, z + 0.07, y, x > 0 ? -0.5 : 0.5); } for (const a of [0.3, 1.5, 2.8, 4.2, 5.4]) lamp(m, Math.cos(a) * 0.34, Math.sin(a) * 0.34, y, 0.14);
    for (const [x, z] of [[0.24, 0.1], [-0.25, 0.08]]) { m.body.box(0.06, 0.004, 0.05, rng.pick([PAL.roofR, PAL.teal, PAL.yellow]), { x, y: y + 0.04, z }); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.003, 0.04, 0.003, WOOD, { x: x + sx * 0.026, y, z: z + sz * 0.02 }); crate(m, x, z, y, 0.4); } // étals du marché
    for (const r of [0.775, 0.805]) m.body.hexRing(r + 0.004, r - 0.004, y + 0.002, 0x8a8f99);                                                                // rails du tramway
    A(m, 'tram', geoDe(g => { for (const z of [-0.075, 0.075]) { g.box(0.045, 0.045, 0.14, PAL.white, { y: 0.008, z }); g.box(0.047, 0.012, 0.142, rng.pick([PAL.teal, PAL.roofR, PAL.blue]), { y: 0.012, z }); g.box(0.047, 0.016, 0.12, 0x2f3446, { y: 0.03, z }); } g.box(0.004, 0.02, 0.004, DARKM, { y: 0.053, z: 0.07 }); }), trajet(tour6(0.79), 0.07, y, { loop: true }));
    personne(m, 'passant', PAL.red, tour6(0.3), y, 0.03, true); personne(m, 'passante', PAL.blue, [[0.0, 0.16], [0.14, 0.3], [0.3, 0.72]], y, 0.03); personne(m, 'flaneur', 0x8a4fb0, [[-0.28, 0.14], [-0.1, 0.32], [0.0, 0.7]], y, 0.025);
    A(m, 'pigeons', geoDe(g => { for (const [x, yy, z] of [[0.2, 0, 0], [0.24, 0.02, 0.05], [0.17, -0.02, -0.04]]) { g.box(0.02, 0.003, 0.006, 0x8d96a0, { x, y: yy, z, rz: 0.3 }); g.box(0.02, 0.003, 0.006, 0x8d96a0, { x: x + 0.017, y: yy, z, rz: -0.3 }); } }), { pivot: [0, y + 0.55, -0.06], speed: 0.9 });
    m.height = 1.0; return m;
  },
  residentiel(rng) { // quartier résidentiel : les maisons du moteur, avec square, aire de jeux, arrêt de bus et haies
    const m = MODELS.maisons(rng); const y = 0.035;
    m.body.cyl(0.004, 0.005, 0.07, 4, METAL, { x: -0.7, y, z: 0.12 }); m.body.box(0.05, 0.004, 0.03, 0x3a6fd8, { x: -0.7, y: y + 0.07, z: 0.12 }); m.body.box(0.004, 0.05, 0.03, 0xcfe6f2, { x: -0.72, y: y + 0.02, z: 0.12 }); // abribus
    m.body.seg([0.6, y + 0.05, 0.56], [0.68, y, 0.62], 0.008, PAL.yellow); ladder(m.body, 0.6, 0.55, y, y + 0.05, 0, PAL.red);                               // toboggan
    A(m, 'tourniquet', geoDe(g => { g.box(0.07, 0.004, 0.008, PAL.red, { y: 0.012 }); g.box(0.008, 0.004, 0.07, PAL.blue, { y: 0.012 }); g.cyl(0.004, 0.004, 0.014, 4, METAL); }), { pivot: [0.68, y, 0.44], speed: 1.4 });
    hedge(m, -0.7, -0.3, -0.5, -0.56, y); for (const [x, z] of [[0.7, -0.02], [-0.3, 0.72]]) treeS(m, x, z, y, rng);
    A(m, 'bus', geoDe(g => { g.box(0.05, 0.05, 0.15, 0xf2c94c, { y: 0.008 }); g.box(0.052, 0.018, 0.13, 0x2f3446, { y: 0.032 }); }), trajet(tour6(0.82, -1), 0.06, y, { loop: true }));
    A(m, 'enfants', geoDe(g => { for (const [x, z, c] of [[0, 0, PAL.red], [0.02, 0.012, PAL.teal]]) { g.box(0.008, 0.018, 0.006, c, { x, z }); g.ball(0.006, 0xf0c8a0, { x, y: 0.024, z }); } g.ball(0.006, PAL.white, { x: 0.01, y: 0.006, z: 0.03 }); }), trajet([[0.5, 0.5], [0.62, 0.5], [0.56, 0.6]], 0.03, y, { loop: true }));
    m.emitters.push({ x: 0.0, y: 0.42, z: 0.0, type: 'smoke', rate: 0.4 });
    m.height = 0.45; return m;
  },
  affaires(rng) { // quartier d'affaires : les tours du moteur, une tour ronde à enseigne tournante, une nacelle de lavage, un parvis
    const m = MODELS.gratteciel(rng); const y = 0.035;
    m.body.cyl(0.075, 0.075, 1.25, 14, 0x9fd0e4, { x: 0.62, y, z: -0.02 }); for (let k = 0; k < 11; k++) m.win.cyl(0.078, 0.078, 0.03, 14, 0xfff0c8, { x: 0.62, y: y + 0.07 + k * 0.105, z: -0.02 }); // tour ronde
    m.body.cyl(0.085, 0.085, 0.02, 14, 0xe9f2f6, { x: 0.62, y: y + 1.25, z: -0.02 }); m.body.cyl(0.004, 0.004, 0.05, 4, METAL, { x: 0.62, y: y + 1.27, z: -0.02 });
    A(m, 'enseigne', geoDe(g => { g.box(0.11, 0.045, 0.012, 0xffc94d); g.box(0.012, 0.045, 0.11, 0xd9573b); }), { glow: true, pivot: [0.62, y + 1.34, -0.02], speed: 0.7 });
    m.body.box(0.004, 1.5, 0.004, DARKM, { x: -0.05, y: y + 0.2, z: 0.124 }); m.body.box(0.004, 1.5, 0.004, DARKM, { x: 0.05, y: y + 0.2, z: 0.124 });        // câbles de la nacelle
    A(m, 'nacelle', geoDe(g => { g.box(0.12, 0.012, 0.022, 0xf2c94c); g.box(0.12, 0.004, 0.004, DARKM, { y: 0.03, z: 0.01 }); g.box(0.01, 0.024, 0.008, PAL.orange, { x: 0.02, y: 0.012 }); g.ball(0.006, 0xf0c8a0, { x: 0.02, y: 0.042 }); }), monte(0, 0.14, y + 0.3, y + 1.6, 0.25));
    m.body.box(0.2, 0.004, 0.14, 0xe9f2f6, { x: -0.62, y, z: -0.02 }); m.body.box(0.05, 0.05, 0.05, PAL.roofR, { x: -0.62, y: y + 0.03, z: -0.02, ry: 0.6, rz: 0.5 }); // parvis, sculpture
    A(m, 'navette', geoDe(g => { g.box(0.045, 0.04, 0.11, PAL.white, { y: 0.008 }); g.box(0.047, 0.016, 0.09, 0x2f3446, { y: 0.028 }); }), trajet(tour6(0.8), 0.07, y, { loop: true }));
    personne(m, 'cadre', 0x2f3446, [[-0.7, 0.1], [-0.56, -0.1], [-0.6, -0.36]], y); personne(m, 'coursier', PAL.teal, [[0.5, 0.36], [0.7, 0.2], [0.72, -0.2]], y, 0.05);
    m.height = 3.4; return m;
  },
  industriel(rng) { // zone industrielle : trois ateliers à sheds, quais de chargement, cheminée de brique, cuve, parc de conteneurs, chariot élévateur
    const m = M(); const y = plot(m);
    sol(m, y, 0xb3ad9e);
    for (const [i, [x, z, ry]] of [[-0.34, -0.3, 0], [0.26, -0.34, 0], [-0.24, 0.3, 0]].entries()) {
      const c = rng.pick([0x9fb1bf, 0xb7bcc2, 0xc9b9a0, 0x8fa8c0]);
      m.body.box(0.44, 0.16, 0.34, c, { x, y, z, ry }); m.body.box(0.45, 0.02, 0.35, 0x8a8f99, { x, y, z, ry });
      for (let k = 0; k < 3; k++) { const sx = x - 0.147 + k * 0.147; m.body.add(new THREE.CylinderGeometry(0.085, 0.085, 0.34, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2 + 0.52), 0x5c7184, { x: sx, y: y + 0.185, z, sy: 0.75 }); m.win.box(0.004, 0.05, 0.3, 0xcfe6f2, { x: sx - 0.066, y: y + 0.17, z }); } // sheds vitrés au nord
      windows(m, 0.44, 0.13, 0.34, y + 0.02, 4, 1, { x, z, ry }, false);
      for (const k of [-1, 1]) { m.body.box(0.09, 0.1, 0.008, 0x6a6f78, { x: x + k * 0.1, y, z: z + 0.172 }); m.body.box(0.1, 0.02, 0.04, PAL.yellow, { x: x + k * 0.1, y, z: z + 0.19 }); } // portes de quai, butoirs
      A(m, 'extracteur' + i, helice(0.022), { pivot: [x + 0.19, y + 0.17, z - 0.12], speed: 7 + i });
    }
    cheminee(m, 0.5, 0.32, y, 0.95, 0.06, 0xb0644c, 0xa0583e, 'smoke', 4, 8); m.body.box(0.14, 0.12, 0.14, 0xb0644c, { x: 0.5, y, z: 0.32 });
    cuve(m, 0.2, 0.5, y, 0.12, 0.26, 0xe8e4da, PAL.orange); m.body.pipe([[0.2, y + 0.1, 0.38], [0.2, y + 0.1, 0.3], [0.0, y + 0.1, 0.3]], 0.01, PAL.orange);
    for (let k = 0; k < 4; k++) m.body.box(0.15, 0.066, 0.07, rng.pick([0xd8433a, 0x3a6fd8, 0xf2b033, 0x3fa86b]), { x: 0.62, y: y + (k > 1 ? 0.068 : 0), z: -0.02 + (k % 2) * 0.08, ry: Math.PI / 2 }); // conteneurs
    crate(m, -0.56, 0.52, y); crate(m, -0.5, 0.56, y, 0.8); barrels(m, 0.4, 0.6, y, rng); parking(m, -0.02, -0.04, y, 0, 3); car(m, -0.06, -0.04, y, 0, rng); car(m, 0.02, -0.04, y, 0, rng);
    A(m, 'camion', camion(rng.pick([0xf2f0ea, 0x3a6fd8, 0xf2b033])), trajet([[-0.34, -0.06], [-0.6, 0.0], [-0.72, 0.3], [-0.5, 0.66], [0.2, 0.74]], 0.05, y, { flip: false }));
    A(m, 'chariot', geoDe(g => { g.box(0.035, 0.03, 0.05, PAL.yellow, { y: 0.008 }); g.box(0.004, 0.06, 0.004, DARKM, { z: 0.03 }); g.box(0.04, 0.03, 0.03, WOOD, { y: 0.012, z: 0.05 }); }), trajet([[-0.5, 0.5], [-0.3, 0.56], [0.0, 0.54]], 0.04, y, { flip: false }));
    personne(m, 'ouvrier', 0x3a6fd8, [[0.26, -0.1], [0.44, -0.06], [0.52, 0.16]], y); personne(m, 'ouvriere', PAL.orange, [[-0.1, 0.56], [0.06, 0.66]], y, 0.02);
    lamp(m, -0.02, 0.06, y); floodlight(m, 0.7, -0.3, y, 0.36); A(m, 'gyro', gyro(), { glow: true, pivot: [0.5, y + 0.98, 0.32], speed: 3 });
    m.height = 1.05; return m;
  },
  hopital(rng) { // hôpital : barre d'hospitalisation à croix rouge, plateau technique, urgences sous auvent, hélisurface, ambulance, jardin
    const m = M(); const y = plot(m);
    sol(m, y, 0xd7dfcf, 0.78);
    m.body.box(0.6, 0.42, 0.22, 0xfbfaf6, { x: -0.06, y, z: -0.26 }); for (let k = 1; k <= 5; k++) m.body.box(0.61, 0.008, 0.23, k === 5 ? 0xe0453a : 0xd9e2e6, { x: -0.06, y: y + k * 0.084 - 0.005, z: -0.26 }); // barre d'hospitalisation
    windows(m, 0.6, 0.42, 0.22, y, 8, 5, { x: -0.06, z: -0.26 }); m.body.box(0.1, 0.5, 0.12, 0xe6eef2, { x: -0.06, y, z: -0.13 }); m.win.box(0.06, 0.44, 0.006, 0xcfeaf2, { x: -0.06, y: y + 0.03, z: -0.068 }); // cage d'escalier vitrée
    for (const [w, d] of [[0.16, 0.05], [0.05, 0.16]]) m.neon.box(w, 0.012, d, 0xe0453a, { x: 0.12, y: y + 0.424, z: -0.26 });                                // croix rouge sur le toit
    m.body.box(0.06, 0.06, 0.004, PAL.white, { x: -0.06, y: y + 0.42, z: -0.068 }); for (const [w, h] of [[0.04, 0.012], [0.012, 0.04]]) m.neon.box(w, h, 0.004, 0xe0453a, { x: -0.06, y: y + 0.45 - h / 2, z: -0.064 });
    halle(m, 0.3, 0.1, y, 0.3, 0.2, 0.36, 0xf4f3ee, 0x3fb7a8, 3, 2, Math.PI / 2); m.body.box(0.1, 0.04, 0.08, 0xc8ccd4, { x: 0.3, y: y + 0.2, z: 0.1 }); ventilo(m, 0.3, y + 0.24, 0.1, 'ventilo', 0.03); // plateau technique
    m.body.box(0.2, 0.008, 0.12, 0xe0453a, { x: 0.02, y: y + 0.09, z: 0.12 }); for (const x of [-0.07, 0.11]) m.body.box(0.008, 0.09, 0.008, PAL.white, { x, y, z: 0.17 }); m.win.box(0.1, 0.07, 0.006, 0xcfeaf2, { x: 0.02, y, z: 0.062 }); m.body.box(0.2, 0.1, 0.06, 0xfbfaf6, { x: 0.02, y, z: 0.03 }); // urgences : auvent rouge
    m.neon.box(0.1, 0.02, 0.004, 0xe0453a, { x: 0.02, y: y + 0.1, z: 0.181 });
    m.body.cyl(0.17, 0.17, 0.012, 16, 0x6b7078, { x: -0.44, y, z: 0.3 }); m.body.add(new THREE.TorusGeometry(0.14, 0.006, 3, 20).rotateX(Math.PI / 2), PAL.white, { x: -0.44, y: y + 0.013, z: 0.3 }); // hélisurface
    for (const sx of [-1, 1]) m.body.box(0.012, 0.002, 0.1, PAL.white, { x: -0.44 + sx * 0.035, y: y + 0.013, z: 0.3 }); m.body.box(0.07, 0.002, 0.012, PAL.white, { x: -0.44, y: y + 0.0135, z: 0.3 });
    for (let k = 0; k < 4; k++) voyant(m, 'balise' + k, -0.44 + Math.cos(k * 1.57) * 0.17, y + 0.014, 0.3 + Math.sin(k * 1.57) * 0.17, 0x5aff8a, 2, k);
    A(m, 'helico', geoDe(g => { g.ball(0.035, 0xe0453a, { sx: 0.9, sz: 1.5, y: 0.03 }, 1); g.box(0.012, 0.012, 0.1, 0xe0453a, { y: 0.03, z: -0.09 }); g.box(0.004, 0.03, 0.02, PAL.white, { y: 0.035, z: -0.135 }); for (const sx of [-1, 1]) g.box(0.004, 0.004, 0.07, DARKM, { x: sx * 0.025, y: -0.008 }); }), monte(-0.44, 0.3, y + 0.03, y + 0.5, 0.3));
    A(m, 'rotor', geoDe(g => { g.box(0.2, 0.003, 0.014, DARKM); g.box(0.014, 0.003, 0.2, DARKM); }), (t, o) => o.makeRotationY(t * 14).setPosition(-0.44, y + 0.1 + (0.5 - 0.5 * Math.cos(t * 0.3)) * 0.47, 0.3));
    A(m, 'ambulance', geoDe(g => { g.box(0.06, 0.055, 0.13, 0xfbfaf6, { y: 0.01 }); g.box(0.062, 0.012, 0.132, 0xe0453a, { y: 0.03 }); g.box(0.056, 0.02, 0.03, 0x2f3446, { y: 0.04, z: 0.052 }); g.box(0.03, 0.008, 0.012, 0x3a8cff, { y: 0.066, z: 0.03 }); }), trajet([[0.02, 0.22], [0.02, 0.5], [0.4, 0.68], [0.76, 0.4]], 0.07, y, { flip: false }));
    voyant(m, 'gyrophare', 0.02, y + 0.12, 0.17, 0x3a8cff, 8);
    parking(m, 0.5, 0.48, y, 0.5, 3); car(m, 0.46, 0.5, y, 0.5, rng); car(m, 0.56, 0.44, y, 0.5, rng);
    for (const [x, z] of [[-0.62, -0.02], [-0.5, -0.05], [0.56, -0.3], [-0.2, 0.6]]) treeS(m, x, z, y, rng); bench(m, -0.56, 0.06, y, 0.2); planter(m, -0.2, 0.14, y, rng); hedge(m, -0.7, 0.06, -0.56, 0.5, y); lamp(m, 0.2, 0.36, y); lamp(m, -0.24, 0.36, y);
    personne(m, 'infirmiere', 0x9fe0d0, [[-0.06, 0.2], [-0.2, 0.3], [-0.24, 0.5]], y); personne(m, 'visiteur', 0x8a5a3a, [[-0.5, 0.02], [-0.2, 0.1], [-0.08, 0.2]], y, 0.02);
    m.height = 0.6; return m;
  },
  village(rng) { // village : église à clocher et flèche d'ardoise, maisons de tuiles autour de la place, puits, lavoir, potagers
    const m = M(); const y = plot(m);
    m.body.cyl(0.26, 0.26, 0.005, 10, 0xd9cfb4, { y, z: 0.1 });                                                                                              // place en terre battue
    m.body.box(0.2, 0.2, 0.32, 0xefe3c6, { x: 0, y, z: -0.2 }); m.body.roof(0.36, 0.24, 0.1, 0x8a5a44, { x: 0, y: y + 0.2, z: -0.2, ry: Math.PI / 2 });     // nef
    for (const s of [-1, 1]) { for (const z of [-0.3, -0.2, -0.1]) { m.win.box(0.006, 0.09, 0.03, 0xffd890, { x: s * 0.101, y: y + 0.07, z }); m.body.box(0.03, 0.16, 0.02, 0xe3d6b8, { x: s * 0.11, y, z: z + 0.05 }); } } // vitraux, contreforts
    m.body.cyl(0.1, 0.1, 0.18, 8, 0xefe3c6, { x: 0, y, z: -0.38 }); m.body.cone(0.11, 0.07, 8, 0x8a5a44, { x: 0, y: y + 0.18, z: -0.38 });                   // chevet
    m.body.box(0.13, 0.42, 0.13, 0xefe3c6, { x: 0, y, z: 0.0 }); m.body.box(0.14, 0.012, 0.14, 0xd9cfb4, { x: 0, y: y + 0.3, z: 0.0 }); m.body.cone(0.1, 0.3, 4, 0x5d6f80, { x: 0, y: y + 0.42, z: 0.0, ry: Math.PI / 4 }); // clocher, flèche
    m.body.box(0.05, 0.09, 0.008, 0x5a4030, { x: 0, y, z: 0.068 }); m.win.cyl(0.022, 0.022, 0.006, 8, 0xfff4d0, { x: 0, y: y + 0.24, z: 0.066, rx: Math.PI / 2 }); for (const s of [-1, 1]) m.body.box(0.006, 0.05, 0.04, 0x3d3a44, { x: s * 0.066, y: y + 0.33, z: 0 }); // porte, horloge, abat-sons
    m.body.cyl(0.003, 0.003, 0.05, 4, DARKM, { x: 0, y: y + 0.72, z: 0 }); A(m, 'coq', geoDe(g => { g.box(0.05, 0.004, 0.004, DARKM); g.cone(0.012, 0.02, 4, DARKM, { x: 0.03, y: -0.006, rz: -Math.PI / 2 }); g.box(0.014, 0.014, 0.003, 0xffc94d, { x: -0.016 }); }), { pivot: [0, y + 0.77, 0], speed: 'wind' });
    A(m, 'cloche', geoDe(g => { g.cone(0.02, 0.03, 6, 0xc9a03a, { y: -0.03 }); }), balance(0, y + 0.38, 0.0, 0.5, 2.2));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.4, x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.52 + 0.06, ch = chaumiere(m, x, z, -a + Math.PI / 2 + Math.PI, rng, y);
      if (i % 3 === 0) m.emitters.push({ ...ch, type: 'smoke', rate: 0.6 });
      if (i % 2) { const o = rot(0.0, -0.13, -a + Math.PI / 2 + Math.PI); for (let k = 0; k < 3; k++) m.body.box(0.1, 0.008, 0.012, k % 2 ? 0x6c9c3a : 0x8fb63c, { x: x + o.x, y, z: z + o.z + (k - 1) * 0.022 }); } // potager
    }
    m.body.cyl(0.035, 0.035, 0.03, 8, 0xc9c4b6, { x: 0.12, y, z: 0.24 }); for (const s of [-1, 1]) m.body.box(0.004, 0.06, 0.004, WOOD, { x: 0.12 + s * 0.03, y, z: 0.24 }); m.body.roof(0.09, 0.06, 0.02, 0x8a5a44, { x: 0.12, y: y + 0.06, z: 0.24 }); // puits
    m.body.box(0.06, 0.07, 0.008, 0xd9cfb4, { x: -0.14, y, z: 0.26 }); m.body.box(0.006, 0.03, 0.006, 0x9aa3ad, { x: -0.14, y: y + 0.07, z: 0.26 });        // monument
    for (const [x, z] of [[-0.24, 0.12], [0.24, 0.02], [0.7, 0.3], [-0.72, -0.16], [0.02, 0.7]]) treeS(m, x, z, y, rng); bench(m, 0.0, 0.32, y); lamp(m, -0.2, 0.3, y, 0.14);
    personne(m, 'villageoise', 0xe2607e, [[0.12, 0.3], [0.0, 0.2], [0.0, 0.1]], y, 0.02); personne(m, 'facteur', 0xf2c94c, tour6(0.33), y, 0.035, true);
    A(m, 'tracteur', TRACTEUR(0x3fa86b), trajet(tour6(0.8), 0.04, y, { loop: true }));
    A(m, 'hirondelles', geoDe(g => { for (const [x, yy] of [[0.16, 0], [0.22, 0.03]]) { g.box(0.02, 0.003, 0.006, 0x2a2730, { x, y: yy, rz: 0.3 }); g.box(0.02, 0.003, 0.006, 0x2a2730, { x: x + 0.017, y: yy, rz: -0.3 }); } }), { pivot: [0, y + 0.66, 0], speed: 1.3 });
    m.height = 0.8; return m;
  },

  // ── Ferme (cultures ou élevage) ────────────────────────────
  ferme(rng, elevage = false) { // corps de ferme : maison, grange rouge, silo ; cultures en lanières et bottes de paille, ou prés clos, stabulation et troupeau
    const m = M(); const y = plot(m);
    const ch = chaumiere(m, -0.36, -0.34, 0.2, rng, y, 1.15); m.emitters.push({ ...ch, type: 'smoke', rate: 0.6 });
    m.body.box(0.3, 0.2, 0.24, rng.pick([0xb8453a, 0xc8402f, 0xa84a3a]), { x: 0.1, y, z: -0.36 }); m.body.roof(0.28, 0.34, 0.12, 0x6b3a2e, { x: 0.1, y: y + 0.2, z: -0.36, ry: Math.PI / 2 }); // grange
    m.body.box(0.11, 0.14, 0.008, 0xf3ead6, { x: 0.1, y, z: -0.236 }); m.body.seg([0.05, y, -0.23], [0.15, y + 0.14, -0.23], 0.003, 0xb8453a); m.body.seg([0.15, y, -0.23], [0.05, y + 0.14, -0.23], 0.003, 0xb8453a); m.win.box(0.04, 0.03, 0.008, 0xffd890, { x: 0.1, y: y + 0.2, z: -0.238 });
    cuve(m, 0.42, -0.26, y, 0.075, 0.38, 0xd9d5c9, null); m.body.add(new THREE.SphereGeometry(0.075, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x8a9aa4, { x: 0.42, y: y + 0.38, z: -0.26 }); // silo
    m.body.seg([0.6, y, -0.44], [0.6, y + 0.3, -0.44], 0.005, METAL); A(m, 'eolienne', geoDe(g => { for (let k = 0; k < 8; k++) g.box(0.01, 0.05, 0.002, PAL.steel, { y: 0.03, rz: k * Math.PI / 4 }); }), { pivot: [0.6, y + 0.3, -0.43], axis: 'z', speed: 'wind' }); // éolienne de pompage
    treeS(m, -0.62, -0.12, y, rng); treeS(m, 0.66, -0.1, y, rng); personne(m, 'fermier', 0x3a6fd8, [[-0.3, -0.2], [0.0, -0.16], [0.1, -0.2]], y, 0.025);
    A(m, 'poules', geoDe(g => { for (const [x, z] of [[0, 0], [0.03, 0.02], [-0.02, 0.035]]) { g.ball(0.008, PAL.white, { x, y: 0.008, z }); g.box(0.004, 0.004, 0.004, PAL.red, { x, y: 0.016, z: z + 0.006 }); } }), trajet([[-0.16, -0.14], [-0.08, -0.08], [-0.2, -0.06]], 0.012, y, { loop: true }));
    if (elevage) {
      m.body.box(0.36, 0.012, 0.2, 0xc9c4b6, { x: 0.36, y, z: 0.12 }); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) m.body.box(0.012, 0.13, 0.012, WOOD, { x: 0.36 + sx * 0.17, y, z: 0.12 + sz * 0.09 }); // stabulation ouverte
      m.body.box(0.4, 0.008, 0.26, 0x8a9aa4, { x: 0.36, y: y + 0.14, z: 0.12, rx: 0.12 }); m.body.box(0.3, 0.02, 0.03, 0xe8c56a, { x: 0.36, y: y + 0.012, z: 0.19 }); m.body.box(0.1, 0.025, 0.035, 0x7d8a96, { x: 0.36, y, z: 0.26 }); // toit de tôle, cornadis garni de foin, abreuvoir
      const pre = [[-0.62, 0.06], [0.12, 0.06], [0.3, 0.42], [0.0, 0.72], [-0.4, 0.62]];
      for (let i = 0; i < pre.length; i++) { const a = pre[i], b = pre[(i + 1) % pre.length], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1); for (const h of [0.02, 0.04]) m.body.seg([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.0025, 0xb89a6a); for (let k = 0; k < n; k++) m.body.box(0.008, 0.05, 0.008, 0xb89a6a, { x: a[0] + (b[0] - a[0]) * k / n, y, z: a[1] + (b[1] - a[1]) * k / n }); } // pré clos
      m.body.cyl(0.05, 0.05, 0.004, 8, 0x7fc8e8, { x: -0.44, y, z: 0.5 });                                                                                   // mare
      const vache = (c) => geoDe(g => { g.box(0.022, 0.02, 0.045, PAL.white, { y: 0.012 }); g.box(0.023, 0.012, 0.016, c, { y: 0.02, z: -0.008 }); g.box(0.014, 0.014, 0.016, c, { y: 0.02, z: 0.028 }); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(0.005, 0.012, 0.005, 0x3d3a44, { x: sx * 0.007, z: sz * 0.016 }); });
      for (const [i, [x, z, c]] of [[-0.3, 0.2, 0x2a2730], [-0.1, 0.36, 0x8a5a3a], [0.02, 0.52, 0x2a2730], [-0.3, 0.44, 0x8a5a3a]].entries()) A(m, 'vache' + i, vache(c), trajet([[x, z], [x + 0.1, z + 0.04], [x + 0.04, z + 0.12]], 0.006 + i * 0.002, y, { loop: true }));
      for (const [x, z] of [[0.56, 0.36], [0.62, 0.3], [0.59, 0.33]]) m.body.cyl(0.04, 0.04, 0.045, 8, x === 0.59 ? 0xf4f3ee : 0xe8c56a, { x, y: y + (x === 0.59 ? 0.06 : 0) + 0.02, z, rx: Math.PI / 2 }); // balles rondes
      m.body.cyl(0.05, 0.05, 0.08, 10, 0xe8ecf2, { x: 0.6, y, z: 0.1 }); A(m, 'laitier', CITERNE(0xf2f0ea), trajet([[0.6, 0.2], [0.7, 0.4], [0.4, 0.72]], 0.03, y)); // tank à lait, collecte
    } else {
      const C = [0xe3c75b, 0xd6b24a, 0xa9c457, 0x9fbf4f, 0xc9a85a];
      for (const [x, z, w, d] of [[-0.36, 0.26, 0.5, 0.3], [0.24, 0.3, 0.52, 0.26], [-0.04, 0.03, 0.4, 0.12], [-0.1, 0.6, 0.6, 0.16]]) { m.body.box(w, 0.03, d, rng.pick(C), { x, y, z }); for (let k = 0; k < Math.round(d / 0.045); k++) m.body.box(w * 0.94, 0.008, 0.012, 0x8f7a3a, { x, y: y + 0.03, z: z - d / 2 + 0.03 + k * 0.045 }); } // parcelles en lanières, sillons
      for (const [x, z] of [[0.58, 0.02], [0.64, 0.08], [0.52, 0.1]]) m.body.cyl(0.04, 0.04, 0.045, 8, 0xe8c56a, { x, y: y + 0.02, z, rx: Math.PI / 2, ry: x * 9 });      // bottes de paille
      m.body.box(0.004, 0.09, 0.004, WOOD, { x: 0.2, y: y + 0.03, z: 0.3 }); m.body.box(0.06, 0.004, 0.004, WOOD, { x: 0.2, y: y + 0.09, z: 0.3 }); m.body.box(0.02, 0.03, 0.01, 0xc8402f, { x: 0.2, y: y + 0.07, z: 0.3 }); m.body.ball(0.008, 0xe8c56a, { x: 0.2, y: y + 0.125, z: 0.3 }); // épouvantail
      A(m, 'tracteur', geoDe(g => { g.box(0.05, 0.035, 0.08, 0xd9573b, { y: 0.02 }); g.box(0.045, 0.035, 0.035, 0x3a3f55, { y: 0.055, z: -0.02 }); for (const sx of [-1, 1]) g.cyl(0.02, 0.02, 0.012, 8, DARKM, { x: sx * 0.03, y: 0.02, z: -0.02, rz: Math.PI / 2 }); g.box(0.12, 0.012, 0.02, 0x6b6f75, { y: 0.004, z: -0.075 }); }), trajet([[-0.56, 0.16], [-0.16, 0.16], [-0.16, 0.36], [-0.56, 0.36]], 0.04, y + 0.03, { loop: true })); // tracteur et herse
      A(m, 'corbeaux', geoDe(g => { for (const [x, z, yy] of [[0.12, 0, 0], [0.09, 0.05, 0.02], [0.15, -0.04, -0.015]]) { g.box(0.02, 0.003, 0.006, 0x2a2730, { x, y: yy, z, rz: 0.3 }); g.box(0.02, 0.003, 0.006, 0x2a2730, { x: x + 0.017, y: yy, z, rz: -0.3 }); } }), { pivot: [0.2, y + 0.3, 0.3], speed: 1 });
    }
    m.height = 0.5; return m;
  },
};

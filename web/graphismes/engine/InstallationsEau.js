// ─────────────────────────────────────────────────────────────
//  Installations de l'eau, des déchets et du chantier, redessinées dans le vocabulaire du moteur
//  (remplacent les dessins de BAT dans src/rendu/modernes.js). Une fabrique par clé : EAU.<clé>(rng) → modèle.
//  Convention des ouvrages au bord de l'eau (prise, dessal) : le +x regarde la rivière ou la mer.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { PAL, nouveauModele, animer, geoDe, trajet, tour6, monte, balance, helice, rot, plot, windows, lamp, crate, barrels, treeS, railing, ladder, fenceHex, hazard, cabinet, floodlight, ventilo, camion, METAL, DARKM, WOOD } from './models.js';

const BETON = 0xcfcac0, CLAIR = 0xf3efe6, ONDE = 0x4aa8d8, TUYAU = 0x3f8fd0, NOIR = 0x2a2730, VITRE = 0x2f3446, HERBE = 0x8fbf5a, TERRE = 0x9c8b62;
const TAU = Math.PI * 2;
const _t = new THREE.Matrix4(); // matrice de travail des mouvements composés

// ── Aides du lot ─────────────────────────────────────────────
const dalle = (m, y, c, r = 0.7) => m.body.hexp(r, 0.012, c, { y });
/** Bassin rectangulaire en béton, plein d'eau. */
function bassin(m, x, z, y, w, d, c = ONDE, h = 0.05, ry = 0) { m.body.box(w, h, d, BETON, { x, y, z, ry }); m.body.box(w - 0.03, 0.004, d - 0.03, c, { x, y: y + h, z, ry }); }
/** Bassin rond. */
function rond(m, x, z, y, r, c = ONDE, h = 0.05) { m.body.cyl(r, r, h, 18, BETON, { x, y, z }); m.body.cyl(r - 0.018, r - 0.018, 0.004, 18, c, { x, y: y + h, z }); }
/** Halle : bloc à toit plat, bandeau de couleur, bande haute de fenêtres, porte sur la face +z. */
function halle(m, x, z, y, w, h, d, c, bande, cols = 3, ry = 0) {
  m.body.box(w, h, d, c, { x, y, z, ry }); m.body.box(w + 0.02, 0.022, d + 0.02, bande, { x, y: y + h, z, ry });
  windows(m, w, h * 0.45, d, y + h * 0.45, cols, 1, { x, z, ry });
  const o = rot(-w * 0.3, d / 2, ry); m.body.box(0.035, Math.min(0.07, h * 0.5), 0.008, 0x5a4741, { x: x + o.x, y, z: z + o.z, ry });
}
/** Grande porte sectionnelle (ouverte = sombre) sur la face +z d'une halle. */
function portail(m, x, z, y, w, h, ry = 0, ouvert = false) { m.body.box(w, h, 0.008, ouvert ? 0x1e1a22 : 0x8d8f96, { x, y, z, ry }); if (!ouvert) for (let k = 1; k < 4; k++) m.body.box(w, 0.003, 0.01, 0x6b6f75, { x, y: y + h * k / 4, z, ry }); }
/** Cuve verticale à calotte et cerclage de couleur. */
function cuve(m, x, z, y, r, h, c = CLAIR, cercle = TUYAU) { m.body.cyl(r, r, h, 12, c, { x, y, z }); m.body.ball(r, c, { x, y: y + h, z, sy: 0.4 }, 1); m.body.cyl(r + 0.004, r + 0.004, 0.018, 12, cercle, { x, y: y + h * 0.7, z }); }
/** Vanne à volant sur une conduite. */
function vanne(m, x, y, z, c = PAL.red) { m.body.box(0.03, 0.03, 0.03, 0x5c7184, { x, y: y - 0.015, z }); m.body.cyl(0.003, 0.003, 0.03, 4, METAL, { x, y: y + 0.015, z }); m.body.cyl(0.018, 0.018, 0.005, 8, c, { x, y: y + 0.045, z }); }
/** Touffe de roseaux. */
function roseaux(m, x, z, y, rng, n = 5) { for (let k = 0; k < n; k++) { const dx = (rng() - 0.5) * 0.06, dz = (rng() - 0.5) * 0.06, h = 0.05 + rng() * 0.04; m.body.cone(0.006, h, 4, rng.pick([0x4f8a3a, 0x6f9a3a, 0x86a24a]), { x: x + dx, y, z: z + dz }); if (k % 2) m.body.cyl(0.004, 0.004, 0.016, 4, 0x6a4a30, { x: x + dx, y: y + h - 0.01, z: z + dz }); } }
/** Petit personnage immobile (gilet de couleur). */
function ouvrier(m, x, z, y, c = 0xff8a3d) { m.body.box(0.012, 0.016, 0.009, VITRE, { x, y, z }); m.body.box(0.013, 0.018, 0.01, c, { x, y: y + 0.016, z }); m.body.ball(0.0075, 0xf0c8a0, { x, y: y + 0.041, z }); }
/** Pièce qui « respire » en hauteur (jet d'eau, flamme, membrane de gaz). */
const pulse = (x, y, z, amp, w) => (t, o) => o.makeScale(1, 1 + Math.sin(t * w) * amp, 1).setPosition(x, y, z);
function flamme(m, id, x, y, z, s = 1) {
  animer(m, id, geoDe(g => { g.cone(0.02 * s, 0.07 * s, 6, 0xff8a2a); g.cone(0.011 * s, 0.04 * s, 6, 0xffe27a, { y: 0.004 }); }), pulse(x, y, z, 0.3, 9));
  m.neon.ball(0.014 * s, 0xffb04a, { x, y: y + 0.012 * s, z });
}
/** Mouettes (ou autres oiseaux) qui tournent au-dessus du site. */
function mouettes(m, id, cx, cz, r, h, n = 3, c = 0xf6f6f1) {
  for (let k = 0; k < n; k++) {
    const rr = r * (0.6 + 0.2 * k), w = 0.5 + 0.13 * k, ph = k * 2.1, hh = h + k * 0.05;
    animer(m, id + k, geoDe(g => { g.box(0.008, 0.005, 0.024, c); g.box(0.05, 0.002, 0.011, c, { y: 0.004 }); for (const s of [-1, 1]) g.box(0.012, 0.002, 0.011, 0x8d8f96, { x: s * 0.03, y: 0.004 }); }),
      (t, o) => { const a = t * w + ph; return o.makeRotationY(-a).setPosition(cx + Math.cos(a) * rr, hh + Math.sin(t * 1.7 + ph) * 0.025, cz + Math.sin(a) * rr); });
  }
}
/** Dessin d'un engin par boîtes posées dans son repère (avant vers +z), tourné de ry. */
const poseur = (g, x, y, z, ry) => (w, h, d, c, dx, dy, dz) => { const o = rot(dx, dz, ry); g.box(w, h, d, c, { x: x + o.x, y: y + dy, z: z + o.z, ry }); };
/** Camion-benne à ordures : cabine blanche, caisson de couleur, trémie arrière. */
function dessineBenne(g, x, y, z, ry, c = 0x5fae3e) {
  const B = poseur(g, x, y, z, ry);
  B(0.06, 0.008, 0.14, NOIR, 0, 0.008, 0); B(0.064, 0.05, 0.085, c, 0, 0.016, -0.018); B(0.066, 0.006, 0.087, 0xe8e2d6, 0, 0.04, -0.018);
  B(0.06, 0.04, 0.022, 0x6b6f75, 0, 0.012, -0.068); B(0.06, 0.042, 0.036, CLAIR, 0, 0.016, 0.05); B(0.054, 0.016, 0.004, VITRE, 0, 0.036, 0.068);
  for (const s of [-1, 1]) for (const dz of [-0.045, 0.045]) B(0.008, 0.02, 0.02, NOIR, s * 0.03, 0, dz);
}
const benne = (c) => geoDe(g => dessineBenne(g, 0, 0, 0, 0, c));
/** Bulldozer : chenilles, capot jaune, cabine, lame. */
function dessineBull(g, x, y, z, ry, c = 0xf2c94c) {
  const B = poseur(g, x, y, z, ry);
  for (const s of [-1, 1]) B(0.016, 0.018, 0.09, NOIR, s * 0.03, 0, 0);
  B(0.05, 0.024, 0.07, c, 0, 0.012, 0); B(0.04, 0.026, 0.034, c, 0, 0.036, -0.014); B(0.036, 0.014, 0.036, VITRE, 0, 0.042, -0.014);
  B(0.004, 0.02, 0.004, DARKM, 0.016, 0.036, 0.022); B(0.08, 0.03, 0.006, 0x8d8f96, 0, 0.002, 0.056); for (const s of [-1, 1]) B(0.005, 0.006, 0.02, DARKM, s * 0.03, 0.014, 0.046);
}
const bull = (c) => geoDe(g => dessineBull(g, 0, 0, 0, 0, c));
/** Benne ouverte (caisson) pleine d'un matériau. */
function caisson(m, x, z, y, c, plein, ry = 0, w = 0.1, d = 0.16) { m.body.box(w, 0.06, d, c, { x, y, z, ry }); m.body.box(w + 0.006, 0.006, d + 0.006, NOIR, { x, y: y + 0.06, z, ry }); m.body.box(w - 0.014, 0.01, d - 0.014, plein, { x, y: y + 0.062, z, ry }); }
/** Cheminée rayée avec feu de balisage. */
function cheminee(m, x, z, y, h, r = 0.035, c = 0xe9e6dd, raie = PAL.red) {
  m.body.cyl(r * 0.75, r, h, 10, (xx, yy) => (yy - y > h * 0.72 && Math.floor((yy - y) / h * 14) % 2 ? raie : c), { x, y, z });
  m.body.cyl(r * 0.85, r * 0.85, 0.012, 10, DARKM, { x, y: y + h, z }); m.neon.box(0.012, 0.012, 0.012, 0xff3b3b, { x: x + r, y: y + h - 0.03, z });
}

// ── Les installations ────────────────────────────────────────
export const EAU = {
  // ── Eau ───────────────────────────────────────────────────
  source(rng) { // captage de source : affleurement rocheux, chambre de captage en pierre, vasque où l'eau jaillit, ruisseau
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0x9aa77a, 0.72);
    for (const [x, z, r] of [[-0.3, -0.4, 0.2], [-0.05, -0.5, 0.16], [-0.48, -0.2, 0.13], [0.2, -0.48, 0.11]]) m.body.ball(r, rng.pick([0x8f8478, 0x857a6e, 0x9a9086]), { x, y: y + r * 0.25, z, sy: 0.8, ry: rng() * 3 });
    m.body.box(0.26, 0.13, 0.2, 0xb9ad94, { x: -0.08, y, z: -0.2 }); m.body.roof(0.3, 0.24, 0.07, 0x8a7a64, { x: -0.08, y: y + 0.13, z: -0.2 });   // chambre de captage adossée au rocher
    m.body.box(0.05, 0.08, 0.008, 0x3f7fb5, { x: -0.08, y, z: -0.098 }); m.win.box(0.03, 0.03, 0.008, 0xffe2a8, { x: 0.02, y: y + 0.07, z: -0.098 });
    m.body.cyl(0.006, 0.006, 0.05, 4, METAL, { x: -0.15, y: y + 0.16, z: -0.24 }); m.body.cone(0.014, 0.012, 6, METAL, { x: -0.15, y: y + 0.21, z: -0.24 }); // évent
    rond(m, 0.02, 0.2, y, 0.15, 0x6fd0f0, 0.04); m.body.cyl(0.02, 0.026, 0.07, 8, 0xb9ad94, { x: 0.02, y, z: 0.2 });
    animer(m, 'jet', geoDe(g => { g.cyl(0.006, 0.016, 0.07, 6, 0xbfeeff); g.ball(0.014, 0xeafaff, { y: 0.07 }); }), pulse(0.02, y + 0.07, 0.2, 0.3, 4));
    m.body.pipe([[-0.08, y + 0.03, -0.1], [-0.08, y + 0.03, 0.05], [0.02, y + 0.03, 0.08]], 0.012, TUYAU);
    for (let k = 0; k < 6; k++) m.body.box(0.07, 0.004, 0.09, k % 2 ? 0x6fd0f0 : ONDE, { x: 0.16 + k * 0.07 + Math.sin(k * 1.3) * 0.02, y: y + 0.012, z: 0.3 + k * 0.045, ry: -0.6 }); // ruisseau qui s'en va
    for (const [x, z] of [[0.28, 0.22], [0.4, 0.5], [0.2, 0.44]]) m.body.ball(0.025, 0x9a9086, { x, y: y + 0.012, z, sy: 0.6 });
    treeS(m, 0.45, -0.25, y, rng); treeS(m, -0.5, 0.25, y, rng); treeS(m, 0.52, 0.05, y, rng); roseaux(m, 0.5, 0.36, y, rng);
    fenceHex(m.body, 0.76, y, 0xb89a6a, 1, 0.04);
    mouettes(m, 'oiseau', 0, 0, 0.4, y + 0.42, 2, 0x4a4654);
    m.height = 0.35; return m;
  },

  forage(rng) { // forage en nappe : tête de puits, pompe à balancier, local technique, bâche de reprise
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xb3c27a); m.body.box(0.5, 0.008, 0.42, 0xb8b2a2, { x: 0.18, y: y + 0.012, z: -0.1 });
    m.body.box(0.26, 0.15, 0.22, 0xe3ddcf, { x: -0.36, y, z: 0.16 }); m.body.roof(0.3, 0.26, 0.07, rng.pick([0xc4493a, 0x5b6f9a, 0x6f8a4a]), { x: -0.36, y: y + 0.15, z: 0.16 });
    windows(m, 0.26, 0.15, 0.22, y, 2, 1, { x: -0.36, z: 0.16 }, false); m.body.box(0.04, 0.08, 0.008, 0x5a4741, { x: -0.44, y, z: 0.272 });
    const px = 0.2, pz = -0.12;                                                                // la pompe : chevalet en A, balancier, tête de cheval
    m.body.cyl(0.05, 0.05, 0.05, 10, 0x5c7184, { x: px + 0.2, y, z: pz }); m.body.cyl(0.02, 0.02, 0.09, 8, PAL.red, { x: px + 0.2, y: y + 0.05, z: pz });
    for (const s of [-1, 1]) { m.body.seg([px - 0.06, y, pz + s * 0.05], [px, y + 0.26, pz], 0.007, 0x9aa3ad); m.body.seg([px + 0.06, y, pz + s * 0.05], [px, y + 0.26, pz], 0.007, 0x9aa3ad); }
    m.body.box(0.1, 0.07, 0.07, 0x3f7fb5, { x: px - 0.2, y, z: pz }); m.body.cyl(0.035, 0.035, 0.014, 10, DARKM, { x: px - 0.13, y: y + 0.05, z: pz + 0.007, rx: Math.PI / 2 }); // moteur et volant
    animer(m, 'balancier', geoDe(g => { g.box(0.46, 0.018, 0.018, PAL.yellow, { y: -0.009 }); g.box(0.035, 0.07, 0.03, PAL.yellow, { x: 0.215, y: -0.05 }); g.box(0.05, 0.04, 0.04, 0x6b6f75, { x: -0.2, y: -0.045 }); g.box(0.004, 0.14, 0.004, DARKM, { x: 0.215, y: -0.18 }); }), balance(px, y + 0.27, pz, 0.22, 1.6, 'z'));
    m.body.pipe([[px + 0.2, y + 0.03, pz], [px + 0.2, y + 0.03, pz + 0.3], [-0.05, y + 0.03, pz + 0.3]], 0.014, TUYAU); vanne(m, px + 0.2, y + 0.045, pz + 0.16);
    cuve(m, -0.08, 0.2, y, 0.085, 0.16);                                                       // bâche de reprise
    m.body.pipe([[-0.2, y + 0.04, 0.2], [-0.16, y + 0.04, 0.2]], 0.012, TUYAU);
    cabinet(m, 0.02, -0.42, y); lamp(m, -0.15, -0.3, y); treeS(m, -0.55, -0.2, y, rng); treeS(m, 0.3, 0.5, y, rng);
    fenceHex(m.body, 0.74, y, 0xd8d2c8, 1, 0.04);
    m.height = 0.42; return m;
  },

  forageP(rng) { // forage profond : derrick en treillis, moufle qui monte et descend, table de rotation, bacs à boue, tiges
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xb8b2a2); const dx = 0.05, dz = -0.08, H = 0.92;
    m.body.box(0.3, 0.07, 0.3, 0x5c7184, { x: dx, y, z: dz }); m.body.box(0.32, 0.008, 0.32, DARKM, { x: dx, y: y + 0.07, z: dz }); // plancher de forage
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.seg([dx + sx * 0.12, y + 0.078, dz + sz * 0.12], [dx + sx * 0.03, y + H, dz + sz * 0.03], 0.007, PAL.red);
    for (let k = 1; k < 7; k++) { const t = k / 7, r = 0.12 - 0.09 * t, yy = y + 0.078 + (H - 0.078) * t; for (let i = 0; i < 4; i++) { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i], b = [[-1, -1], [1, -1], [1, 1], [-1, 1]][(i + 1) % 4], r0 = 0.12 - 0.09 * (k - 1) / 7, y0 = y + 0.078 + (H - 0.078) * (k - 1) / 7; m.body.seg([dx + a[0] * r, yy, dz + a[1] * r], [dx + b[0] * r, yy, dz + b[1] * r], 0.004, k % 2 ? 0xf5f2ed : PAL.red); m.body.seg([dx + a[0] * r0, y0, dz + a[1] * r0], [dx + b[0] * r, yy, dz + b[1] * r], 0.003, 0xf5f2ed); } }
    m.body.box(0.09, 0.02, 0.09, DARKM, { x: dx, y: y + H, z: dz }); m.neon.box(0.014, 0.014, 0.014, 0xff3b3b, { x: dx, y: y + H + 0.02, z: dz });
    animer(m, 'moufle', geoDe(g => { g.box(0.04, 0.05, 0.03, PAL.yellow); g.cyl(0.006, 0.006, 0.05, 6, DARKM, { y: -0.05 }); g.box(0.003, 0.6, 0.003, DARKM, { y: 0.05 }); }), monte(dx, dz, y + 0.22, y + 0.62, 0.5));
    animer(m, 'table', geoDe(g => { g.cyl(0.035, 0.035, 0.014, 8, 0x8d8f96); g.box(0.05, 0.016, 0.012, PAL.yellow); g.cyl(0.007, 0.007, 0.16, 6, 0x9aa3ad); }), { pivot: [dx, y + 0.078, dz], speed: 2.5 });
    ladder(m.body, dx - 0.152, dz + 0.05, y, y + 0.08, Math.PI / 2);
    for (const k of [0, 1]) bassin(m, -0.42, -0.3 + k * 0.2, y, 0.2, 0.16, 0x8a6f4a, 0.06);     // bacs à boue
    m.body.pipe([[-0.32, y + 0.04, -0.2], [-0.2, y + 0.04, -0.2], [-0.2, y + 0.04, dz], [dx - 0.15, y + 0.04, dz]], 0.012, 0x8d8f96);
    for (let k = 0; k < 7; k++) m.body.cyl(0.008, 0.008, 0.36, 6, k % 3 ? 0x9aa3ad : 0xb9bcc4, { x: 0.3 + (k % 4) * 0.018 + (k > 3 ? 0.009 : 0), y: y + 0.02 + (k > 3 ? 0.015 : 0), z: 0.42, rz: Math.PI / 2, ry: 0.2 }); // parc à tiges
    m.body.box(0.2, 0.012, 0.05, WOOD, { x: 0.14, y, z: 0.42, ry: 0.2 });
    m.body.box(0.2, 0.09, 0.1, rng.pick([0x3f7fb5, 0x5fae3e, 0xe9e3d3]), { x: 0.44, y, z: 0.08, ry: 0.3 }); windows(m, 0.2, 0.09, 0.1, y, 2, 1, { x: 0.44, z: 0.08, ry: 0.3 }, false); // cabine du foreur
    m.body.box(0.14, 0.08, 0.09, 0xf2c94c, { x: -0.3, y, z: 0.3 }); m.body.cyl(0.008, 0.008, 0.06, 6, DARKM, { x: -0.25, y: y + 0.08, z: 0.3 }); // groupe électrogène
    m.emitters.push({ x: -0.25, y: y + 0.15, z: 0.3, type: 'exhaust', rate: 2 });
    barrels(m, -0.5, 0.1, y, rng); floodlight(m, 0.5, -0.4, y, 0.4); ouvrier(m, 0.2, 0.12, y); hazard(m, dx, dz + 0.2, y + 0.012, 0.3);
    m.height = 1.0; return m;
  },

  prise(rng) { // prise d'eau en rivière : la berge, une tour de prise dans l'eau, sa passerelle, la vanne, la station sur la rive
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xb9b4a4); m.body.box(0.42, 0.006, 0.86, ONDE, { x: 0.52, y: y + 0.006, z: 0 });  // la rivière, côté +x
    m.body.box(0.05, 0.03, 0.86, 0x9a9086, { x: 0.3, y, z: 0 }); for (let k = 0; k < 6; k++) m.body.ball(0.03, rng.pick([0x8f8478, 0x9a9086]), { x: 0.33 + rng() * 0.03, y: y + 0.012, z: -0.4 + k * 0.16, sy: 0.6 }); // enrochement
    halle(m, -0.25, -0.1, y, 0.36, 0.2, 0.3, 0xe6e0d0, 0x3f7fb5, 3); m.body.box(0.2, 0.05, 0.16, 0xd8d2c8, { x: -0.25, y: y + 0.22, z: -0.1 });
    m.body.cyl(0.07, 0.08, 0.3, 8, BETON, { x: 0.52, y, z: 0.05 }); m.body.cyl(0.085, 0.085, 0.015, 8, 0x3f7fb5, { x: 0.52, y: y + 0.3, z: 0.05 }); // tour de prise
    m.body.box(0.07, 0.07, 0.07, CLAIR, { x: 0.52, y: y + 0.315, z: 0.05 }); m.win.box(0.03, 0.03, 0.072, 0xffe2a8, { x: 0.52, y: y + 0.34, z: 0.05 }); m.body.cone(0.06, 0.035, 4, 0x3f7fb5, { x: 0.52, y: y + 0.385, z: 0.05, ry: Math.PI / 4 });
    m.body.truss([-0.07, y + 0.2, 0.05], [0.45, y + 0.26, 0.05], 0.05, METAL, 0.003); m.body.box(0.52, 0.004, 0.04, 0x8d8f96, { x: 0.19, y: y + 0.21, z: 0.05, rz: 0.115 }); // passerelle
    for (const s of [-1, 1]) m.body.box(0.008, 0.2, 0.008, 0x6b6f75, { x: 0.52 + s * 0.05, y, z: 0.13 });   // glissières de la vanne
    m.body.box(0.12, 0.01, 0.012, 0x6b6f75, { x: 0.52, y: y + 0.2, z: 0.13 });
    animer(m, 'vanne', geoDe(g => { g.box(0.09, 0.08, 0.008, 0x5c7184); g.box(0.004, 0.12, 0.004, METAL, { y: 0.08 }); }), monte(0.52, 0.13, y + 0.005, y + 0.07, 0.5));
    for (let k = 0; k < 6; k++) m.body.box(0.004, 0.06, 0.004, DARKM, { x: 0.59, y, z: -0.02 + k * 0.022 }); // grille à débris
    m.body.pipe([[0.45, y + 0.035, 0.05], [0.1, y + 0.035, 0.3], [-0.2, y + 0.035, 0.3], [-0.2, y + 0.035, 0.06]], 0.022, TUYAU); vanne(m, -0.05, y + 0.06, 0.3);
    animer(m, 'bouee', geoDe(g => { g.cyl(0.014, 0.018, 0.02, 8, PAL.red); g.cyl(0.003, 0.003, 0.03, 4, CLAIR, { y: 0.02 }); }), balance(0.6, y + 0.01, -0.35, 0.25, 1.3, 'z'));
    cabinet(m, -0.5, 0.2, y); lamp(m, -0.02, -0.3, y); treeS(m, -0.5, -0.4, y, rng); treeS(m, -0.1, -0.55, y, rng); roseaux(m, 0.27, 0.5, y, rng); roseaux(m, 0.27, -0.45, y, rng);
    m.height = 0.45; return m;
  },

  potab(rng) { // usine de potabilisation : décanteurs couverts d'un pont racleur, halle des filtres, tour d'ozone, cuves de réactifs, eau claire
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xc2bdae);
    for (const [k, z] of [[0, -0.42], [1, -0.16]]) {
      bassin(m, -0.14, z, y, 0.62, 0.2, k ? 0x6fb8a8 : 0x7fa88a, 0.07); for (const s of [-1, 1]) m.body.box(0.62, 0.006, 0.006, METAL, { x: -0.14, y: y + 0.075, z: z + s * 0.09 });
      animer(m, 'pont' + k, geoDe(g => { g.box(0.22, 0.012, 0.03, PAL.yellow, { y: 0.02 }); for (const s of [-1, 1]) g.box(0.012, 0.03, 0.03, 0x6b6f75, { x: s * 0.1 }); g.box(0.18, 0.02, 0.004, 0x6b6f75, { y: -0.012 }); }), trajet([[-0.4, z], [0.12, z]], 0.05 + k * 0.015, y + 0.075, { flip: false }));
    }
    halle(m, -0.2, 0.3, y, 0.46, 0.2, 0.3, CLAIR, 0x3f9cff, 4); m.body.box(0.3, 0.035, 0.16, 0xd9e8f2, { x: -0.2, y: y + 0.222, z: 0.3 }); // halle des filtres et son lanterneau
    m.win.box(0.26, 0.02, 0.164, 0xffe2a8, { x: -0.2, y: y + 0.23, z: 0.3 });
    m.body.cyl(0.05, 0.05, 0.36, 10, 0xd9e8f2, { x: 0.12, y, z: 0.42 }); m.body.cone(0.05, 0.04, 10, 0x3f9cff, { x: 0.12, y: y + 0.36, z: 0.42 }); ladder(m.body, 0.172, 0.42, y, y + 0.36, Math.PI / 2); // tour d'ozonation
    cuve(m, 0.4, -0.36, y, 0.085, 0.22, CLAIR, 0x7be08a); cuve(m, 0.5, -0.14, y, 0.07, 0.17, CLAIR, PAL.yellow);
    rond(m, 0.42, 0.2, y, 0.16, 0x9fdcea, 0.09); railing(m.body, 0.42, y + 0.09, 0.2, 0.15, METAL, 12, 0.025);  // bâche d'eau traitée
    m.body.pipe([[0.17, y + 0.035, -0.16], [0.3, y + 0.035, -0.16], [0.3, y + 0.035, 0.2]], 0.016, TUYAU);
    m.body.pipe([[0.4, y + 0.1, -0.27], [0.4, y + 0.1, -0.16], [0.17, y + 0.1, -0.16]], 0.01, 0x7be08a); m.body.pipe([[0.03, y + 0.04, 0.3], [0.26, y + 0.04, 0.3]], 0.016, TUYAU); vanne(m, 0.3, y + 0.055, 0.02);
    ventilo(m, -0.36, y + 0.222, 0.38, 'vent', 0.025); cabinet(m, -0.5, 0.05, y); lamp(m, 0.24, 0.6, y); treeS(m, -0.58, 0.3, y, rng); treeS(m, 0.6, 0.42, y, rng);
    m.height = 0.45; return m;
  },

  chateau(rng) { // château d'eau : fût, cuve en champignon, bandeau de couleur, échelle à crinoline, antennes, oiseaux
    const m = nouveauModele(); const y = plot(m); const c = rng.pick([0x3f9cff, 0x3fb7a8, 0xe0503a, 0x5b6f9a]);
    dalle(m, y, 0x9fc46a, 0.6); m.body.cyl(0.2, 0.22, 0.015, 12, BETON, { y: y + 0.012 });
    m.body.lathe([[0.1, 0], [0.075, 0.12], [0.07, 0.56], [0.2, 0.7], [0.27, 0.8]], 14, 0xe9e3d3, { y: y + 0.02 });
    m.body.cyl(0.27, 0.27, 0.14, 14, 0xf3eee2, { y: y + 0.82 }); m.body.cyl(0.275, 0.275, 0.035, 14, c, { y: y + 0.87 });
    m.body.cone(0.27, 0.07, 14, 0xd8d2c4, { y: y + 0.96 }); m.body.cyl(0.03, 0.03, 0.03, 8, METAL, { y: y + 1.02 });
    railing(m.body, 0, y + 0.96, 0, 0.26, METAL, 14, 0.03);
    m.body.box(0.05, 0.08, 0.02, 0x7a5233, { y: y + 0.02, z: 0.09 }); for (let k = 0; k < 4; k++) m.win.box(0.016, 0.035, 0.01, 0xffe2a8, { y: y + 0.16 + k * 0.1, z: 0.073 });
    ladder(m.body, -0.08, 0, y + 0.03, y + 0.58, -Math.PI / 2);
    for (const s of [-1, 1]) { m.body.cyl(0.003, 0.003, 0.1, 4, METAL, { x: s * 0.05, y: y + 1.03 }); m.body.box(0.012, 0.03, 0.008, CLAIR, { x: s * 0.05, y: y + 1.08 }); } // relais
    m.neon.box(0.014, 0.014, 0.014, 0xff3b3b, { y: y + 1.05 });
    m.body.pipe([[0.09, y + 0.04, 0], [0.3, y + 0.04, 0], [0.3, y + 0.04, 0.3]], 0.016, TUYAU); vanne(m, 0.3, y + 0.055, 0.14);
    m.body.box(0.1, 0.07, 0.08, 0xe3ddcf, { x: -0.3, y, z: 0.25 }); m.body.box(0.11, 0.01, 0.09, c, { x: -0.3, y: y + 0.07, z: 0.25 }); // local de chloration
    treeS(m, 0.42, 0.28, y, rng); treeS(m, -0.44, -0.2, y, rng); treeS(m, 0.3, -0.42, y, rng); fenceHex(m.body, 0.62, y, 0xd8d2c8, 1, 0.04);
    mouettes(m, 'oiseau', 0, 0, 0.5, y + 1.1, 3, 0x4a4654);
    m.height = 1.15; return m;
  },

  reservoir(rng) { // réservoir semi-enterré : butte engazonnée, deux coupoles qui affleurent, chambre de vannes en façade, évents
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, HERBE, 0.74);
    m.body.ball(0.6, 0x86b85a, { y, sy: 0.36, sz: 0.9 }, 2);
    for (const s of [-1, 1]) { m.body.cyl(0.17, 0.19, 0.06, 14, BETON, { x: s * 0.2, y: y + 0.17, z: -0.08 }); m.body.ball(0.17, 0xe3ddcf, { x: s * 0.2, y: y + 0.23, z: -0.08, sy: 0.3 }, 1); m.body.cyl(0.012, 0.012, 0.05, 6, METAL, { x: s * 0.2, y: y + 0.27, z: -0.08 }); m.body.cone(0.022, 0.015, 6, 0x3f9cff, { x: s * 0.2, y: y + 0.32, z: -0.08 }); }
    ventilo(m, 0, y + 0.2, -0.3, 'vent', 0.028);
    m.body.box(0.34, 0.16, 0.12, BETON, { y, z: 0.44 }); m.body.box(0.36, 0.02, 0.14, 0x3f9cff, { y: y + 0.16, z: 0.44 }); // chambre de vannes dans le talus
    m.body.box(0.07, 0.1, 0.008, 0x3f7fb5, { y, z: 0.502 }); for (const s of [-1, 1]) m.win.box(0.05, 0.035, 0.008, 0xffe2a8, { x: s * 0.11, y: y + 0.08, z: 0.502 });
    for (const s of [-1, 1]) m.body.box(0.02, 0.12, 0.2, 0xb8b2a2, { x: s * 0.19, y, z: 0.52, ry: s * 0.4 });   // murs en aile
    m.body.pipe([[0.1, y + 0.03, 0.5], [0.1, y + 0.03, 0.66], [0.4, y + 0.03, 0.66]], 0.02, TUYAU); vanne(m, 0.24, y + 0.05, 0.66);
    for (let k = 0; k < 6; k++) m.body.box(0.06, 0.008, 0.03, 0xb8b2a2, { x: -0.36 + k * 0.012, y: y + 0.04 + k * 0.022, z: 0.36 - k * 0.04 }); // escalier vers le dessus
    railing(m.body, 0, y + 0.19, -0.08, 0.4, 0xd8d2c8, 16, 0.03);
    treeS(m, -0.6, 0.3, y, rng); treeS(m, 0.6, -0.28, y, rng); lamp(m, 0.3, 0.56, y);
    m.height = 0.4; return m;
  },

  pompage(rng) { // station de pompage : collecteurs d'aspiration et de refoulement, groupes motopompes, ballon anti-bélier, transformateur
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xb8b2a2);
    halle(m, -0.22, -0.26, y, 0.5, 0.2, 0.3, 0xe8e2d4, 0x5c6f82, 4); ventilo(m, -0.36, y + 0.222, -0.26, 'vent', 0.03);
    m.body.box(0.5, 0.012, 0.36, BETON, { x: 0.02, y: y + 0.012, z: 0.26 });                  // massif des pompes
    m.body.pipe([[-0.36, y + 0.07, 0.42], [0.4, y + 0.07, 0.42]], 0.028, TUYAU); m.body.pipe([[-0.36, y + 0.07, 0.1], [0.3, y + 0.07, 0.1], [0.3, y + 0.2, 0.1], [0.56, y + 0.2, 0.1]], 0.028, 0x3f7fb5);
    for (let k = 0; k < 3; k++) {
      const x = -0.2 + k * 0.2;
      m.body.cyl(0.04, 0.04, 0.05, 10, 0x5c7184, { x, y: y + 0.024, z: 0.26 }); m.body.cyl(0.03, 0.03, 0.07, 10, rng.pick([0x3fb7a8, 0x3f9cff, 0x5fae3e]), { x, y: y + 0.074, z: 0.26 }); // volute et moteur vertical
      m.body.pipe([[x, y + 0.07, 0.42], [x, y + 0.05, 0.3]], 0.014, TUYAU); m.body.pipe([[x, y + 0.05, 0.22], [x, y + 0.07, 0.1]], 0.014, 0x3f7fb5);
      animer(m, 'pompe' + k, helice(0.022, CLAIR), { pivot: [x, y + 0.148, 0.26], speed: 7 + k });
    }
    vanne(m, 0.42, y + 0.1, 0.42); vanne(m, -0.34, y + 0.1, 0.1, PAL.yellow);
    m.body.cyl(0.06, 0.06, 0.22, 10, CLAIR, { x: 0.5, y: y + 0.06, z: -0.2 }); m.body.ball(0.06, CLAIR, { x: 0.5, y: y + 0.28, z: -0.2 }); m.body.ball(0.06, CLAIR, { x: 0.5, y: y + 0.06, z: -0.2 }); // ballon anti-bélier
    for (const a of [0, 2.1, 4.2]) m.body.seg([0.5 + Math.cos(a) * 0.07, y, -0.2 + Math.sin(a) * 0.07], [0.5 + Math.cos(a) * 0.04, y + 0.08, -0.2 + Math.sin(a) * 0.04], 0.005, METAL);
    m.body.cyl(0.062, 0.062, 0.012, 10, PAL.red, { x: 0.5, y: y + 0.2, z: -0.2 }); m.body.pipe([[0.5, y + 0.02, -0.2], [0.5, y + 0.02, 0.1], [0.5, y + 0.2, 0.1]], 0.01, 0x3f7fb5);
    m.body.box(0.09, 0.08, 0.07, 0x6b6f75, { x: 0.2, y, z: -0.5 }); for (const s of [-1, 0, 1]) m.body.cyl(0.006, 0.006, 0.03, 6, 0xd8c8a8, { x: 0.2 + s * 0.028, y: y + 0.08, z: -0.5 }); // transformateur
    cabinet(m, 0.34, -0.5, y); lamp(m, -0.52, 0.2, y); treeS(m, -0.58, -0.05, y, rng); fenceHex(m.body, 0.76, y, 0xd8d2c8, 0, 0.04);
    m.height = 0.4; return m;
  },

  lagunage(rng) { // lagunage : trois bassins en cascade entre des digues, roseaux, canards, petit dégrilleur d'entrée
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0x9fbf63, 0.76);
    const lag = [[-0.3, -0.26, 0.3, 0x7c8a52], [0.32, -0.14, 0.26, 0x6f9a6a], [0.02, 0.36, 0.28, 0x6fb8a8]];
    for (const [x, z, r, c] of lag) { m.body.cyl(r, r + 0.04, 0.03, 9, TERRE, { x, y: y + 0.012, z, ry: rng() }); m.body.cyl(r - 0.04, r - 0.04, 0.004, 9, c, { x, y: y + 0.04, z }); }
    for (const [a, b] of [[0, 1], [1, 2]]) m.body.pipe([[lag[a][0], y + 0.04, lag[a][1]], [lag[b][0], y + 0.04, lag[b][1]]].map(([x, yy, z], i, P) => [x + (P[1 - i][0] - x) * 0.42, yy, z + (P[1 - i][2] - z) * 0.42]), 0.012, 0x6b6f75); // surverses entre bassins
    for (let k = 0; k < 16; k++) { const [x, z, r] = lag[k % 3], a = rng() * TAU; roseaux(m, x + Math.cos(a) * (r - 0.02), z + Math.sin(a) * (r - 0.02), y + 0.035, rng, 4); }
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.4; animer(m, 'roseau' + k, geoDe(g => { for (const dx of [-0.012, 0, 0.012]) g.cone(0.006, 0.09, 4, 0x4f8a3a, { x: dx, z: dx * 0.6 }); }), balance(Math.cos(a) * 0.68, y + 0.012, Math.sin(a) * 0.68, 0.15, 1.6 + k * 0.2, 'z')); } // les touffes du bord ploient au vent
    const canard = () => geoDe(g => { g.ball(0.014, 0xf6f6f1, { y: 0.008, sz: 1.4, sy: 0.8 }); g.ball(0.008, 0x3f7f4a, { y: 0.022, z: 0.014 }); g.box(0.005, 0.003, 0.008, 0xf2b033, { y: 0.02, z: 0.022 }); });
    lag.forEach(([x, z, r], k) => animer(m, 'canard' + k, canard(), trajet(tour6(r * (0.35 + 0.1 * k), k % 2 ? -1 : 1).map(([a, b]) => [x + a, z + b]), 0.035 + 0.01 * k, y + 0.044, { loop: true })));
    m.body.box(0.1, 0.05, 0.08, BETON, { x: -0.6, y, z: 0.1 }); for (let k = 0; k < 5; k++) m.body.box(0.004, 0.05, 0.004, DARKM, { x: -0.6, y: y + 0.03, z: 0.07 + k * 0.015, rx: 0.4 }); // dégrilleur
    m.body.pipe([[-0.74, y + 0.03, 0.1], [-0.6, y + 0.03, 0.1], [-0.46, y + 0.03, -0.08]], 0.014, 0x6b6f75);
    m.body.box(0.1, 0.08, 0.08, WOOD, { x: 0.52, y, z: 0.4 }); m.body.roof(0.12, 0.1, 0.035, 0x5a4741, { x: 0.52, y: y + 0.08, z: 0.4 }); m.win.box(0.03, 0.025, 0.008, 0xffe2a8, { x: 0.52, y: y + 0.035, z: 0.442 }); // cabane de l'exploitant
    treeS(m, 0.6, 0.18, y, rng); treeS(m, -0.5, 0.42, y, rng); treeS(m, 0.05, -0.62, y, rng);
    mouettes(m, 'oiseau', 0, 0, 0.45, y + 0.4, 2, 0x4a4654);
    m.height = 0.25; return m;
  },

  step(rng) { // station d'épuration : deux clarificateurs ronds à pont tournant, bassin d'aération qui bouillonne, digesteur ovoïde, bâtiment d'exploitation
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xb3ad9e);
    for (const [k, x, z, r] of [[0, -0.32, -0.3, 0.27], [1, 0.3, -0.34, 0.24]]) {
      rond(m, x, z, y, r, 0x8f9a5c, 0.07); m.body.cyl(r - 0.05, r - 0.05, 0.005, 18, 0x7fa88a, { x, y: y + 0.073, z }); m.body.cyl(0.03, 0.03, 0.1, 8, BETON, { x, y, z });
      animer(m, 'pont' + k, geoDe(g => { g.box(r, 0.006, 0.03, 0x8d8f96, { x: r / 2 }); for (const s of [-1, 1]) g.box(r, 0.018, 0.003, PAL.yellow, { x: r / 2, y: 0.006, z: s * 0.014 }); g.box(0.03, 0.03, 0.04, 0x6b6f75, { x: r - 0.01, y: -0.012 }); g.box(0.003, 0.03, r * 0.8, DARKM, { x: r * 0.5, y: -0.03, ry: Math.PI / 2 }); g.cyl(0.035, 0.035, 0.012, 8, 0x5c7184); }), { pivot: [x, y + 0.1, z], speed: 0.35 + k * 0.1 });
    }
    bassin(m, -0.2, 0.3, y, 0.56, 0.24, 0x7c8a52, 0.08); m.body.box(0.006, 0.086, 0.24, BETON, { x: -0.2, y, z: 0.3 });                     // bassin d'aération à deux couloirs
    for (let k = 0; k < 14; k++) m.body.ball(0.008 + rng() * 0.006, 0xe8f2e0, { x: -0.44 + rng() * 0.48, y: y + 0.084, z: 0.21 + rng() * 0.18, sy: 0.4 });
    for (const [k, x] of [[0, -0.34], [1, -0.06]]) { m.body.box(0.02, 0.012, 0.26, METAL, { x, y: y + 0.1, z: 0.3 }); m.body.cyl(0.014, 0.014, 0.03, 6, 0x3f7fb5, { x, y: y + 0.112, z: 0.3 }); animer(m, 'aer' + k, helice(0.04, 0xe8f2e0), { pivot: [x, y + 0.088, 0.3], speed: 5 }); }
    m.body.ball(0.11, 0xd8d2c4, { x: 0.42, y: y + 0.2, z: 0.12, sy: 1.5 }, 1); m.body.cyl(0.06, 0.08, 0.06, 10, BETON, { x: 0.42, y, z: 0.12 }); m.body.cyl(0.015, 0.015, 0.05, 6, 0x6b6f75, { x: 0.42, y: y + 0.36, z: 0.12 }); // digesteur
    m.body.pipe([[0.42, y + 0.4, 0.12], [0.56, y + 0.4, 0.12], [0.56, y + 0.03, 0.12]], 0.008, PAL.yellow);
    halle(m, 0.36, 0.5, y, 0.3, 0.14, 0.18, CLAIR, 0x3fb7a8, 3);
    m.body.pipe([[-0.32, y + 0.03, -0.03], [-0.32, y + 0.03, 0.18]], 0.016, 0x6b6f75); m.body.pipe([[0.08, y + 0.03, 0.3], [0.3, y + 0.03, 0.3], [0.3, y + 0.03, -0.1]], 0.016, 0x6b6f75);
    m.body.pipe([[0.3, y + 0.03, -0.58], [0.3, y + 0.03, -0.68], [0.5, y + 0.03, -0.6]], 0.016, TUYAU);                                   // rejet de l'eau épurée
    lamp(m, 0.02, -0.02, y); lamp(m, -0.56, 0.1, y); cabinet(m, 0.6, 0.3, y); treeS(m, -0.62, 0.38, y, rng); ouvrier(m, 0.14, 0.52, y, 0xf2c94c);
    m.height = 0.45; return m;
  },

  dessal(rng) { // usine de dessalement : la mer côté +x, prise et rejet en mer, longue halle d'osmose, batteries de tubes à membranes, cuves
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xc9c3b2); m.body.box(0.36, 0.006, 0.86, 0x3f8fc8, { x: 0.56, y: y + 0.006, z: 0 }); m.body.box(0.04, 0.03, 0.86, BETON, { x: 0.37, y, z: 0 });
    for (let k = 0; k < 5; k++) m.body.box(0.05, 0.003, 0.14, 0xbfe6f5, { x: 0.46 + (k % 2) * 0.12, y: y + 0.012, z: -0.34 + k * 0.17 });      // vaguelettes
    halle(m, -0.2, -0.32, y, 0.74, 0.2, 0.3, 0xeef1f3, 0x3f9cff, 6); for (const [k, x] of [[0, -0.42], [1, -0.02]]) ventilo(m, x, y + 0.222, -0.32, 'vent' + k, 0.035);
    for (let r = 0; r < 3; r++) {                                                                                                          // batteries d'osmose inverse : tubes blancs couchés sur des râteliers
      const z = 0.06 + r * 0.17;
      for (const s of [-1, 1]) m.body.box(0.012, 0.12, 0.1, 0x3f7fb5, { x: -0.22 + s * 0.2, y, z });
      for (let i = 0; i < 6; i++) { const yy = y + 0.035 + (i >> 1) * 0.036, zz = z - 0.025 + (i % 2) * 0.05; m.body.cyl(0.015, 0.015, 0.5, 8, 0xf4f3ee, { x: 0.03, y: yy, z: zz, rz: Math.PI / 2 }); for (const s of [-1, 1]) m.body.cyl(0.017, 0.017, 0.016, 8, 0x3f9cff, { x: -0.22 + s * 0.25 + 0.008, y: yy, z: zz, rz: Math.PI / 2 }); }
    }
    m.body.pipe([[-0.5, y + 0.03, 0.06], [-0.5, y + 0.03, 0.44]], 0.014, TUYAU); m.body.pipe([[0.06, y + 0.03, 0.06], [0.06, y + 0.03, 0.44]], 0.014, 0x7be08a);
    m.body.pipe([[0.6, y + 0.03, -0.38], [0.24, y + 0.03, -0.38], [0.24, y + 0.03, -0.2], [0.17, y + 0.03, -0.2]], 0.026, 0x6b6f75);          // prise d'eau de mer
    m.body.cyl(0.035, 0.035, 0.08, 8, BETON, { x: 0.62, y, z: -0.38 }); m.body.cyl(0.04, 0.04, 0.01, 8, PAL.red, { x: 0.62, y: y + 0.08, z: -0.38 });
    m.body.pipe([[0.06, y + 0.03, 0.44], [0.06, y + 0.03, 0.56], [0.52, y + 0.03, 0.56]], 0.016, 0xc98500);                                // rejet de saumure
    animer(m, 'saumure', geoDe(g => { g.cyl(0.03, 0.045, 0.004, 10, 0xeafaff); g.cyl(0.012, 0.02, 0.006, 8, 0xffffff); }), pulse(0.56, y + 0.013, 0.56, 0.6, 3));
    cuve(m, 0.24, 0.24, y, 0.08, 0.2, 0xf4f3ee, 0x3f9cff); cuve(m, 0.24, 0.04, y, 0.06, 0.14, 0xf4f3ee, 0x3fb7a8);                           // eau douce et reminéralisation
    m.body.box(0.09, 0.08, 0.07, 0x6b6f75, { x: -0.56, y, z: -0.02 }); cabinet(m, -0.62, 0.3, y); lamp(m, 0.18, 0.62, y); treeS(m, -0.5, 0.58, y, rng);
    m.height = 0.35; return m;
  },

  // ── Déchets ───────────────────────────────────────────────
  garage(rng) { // dépôt de camions-bennes : remise à trois travées, bennes garées en épi, pompe à carburant, aire de lavage, un camion qui rentre de tournée
    const m = nouveauModele(); const y = plot(m); const c = rng.pick([0x5fae3e, 0x3fb7a8, 0xf2a03a]);
    dalle(m, y, 0xb8b2a2);
    halle(m, -0.12, -0.36, y, 0.72, 0.22, 0.3, 0xe8e2d4, c, 6);
    for (const [k, x] of [[0, -0.36], [1, -0.12], [2, 0.12]]) portail(m, x, -0.208, y, 0.19, 0.15, 0, k === 1);
    dessineBenne(m.body, -0.12, y + 0.004, -0.24, 0, c);                                                            // un camion à l'atelier, le nez dehors
    for (const [k, x] of [[0, -0.5], [1, -0.36], [2, -0.22]]) { dessineBenne(m.body, x, y + 0.004, 0.36, 0.5, c); m.body.box(0.006, 0.002, 0.2, 0xf0ece4, { x: x + 0.07, y: y + 0.013, z: 0.36, ry: 0.5 }); }
    m.body.box(0.14, 0.008, 0.09, BETON, { x: 0.46, y: y + 0.012, z: -0.3 }); for (const s of [-1, 1]) { m.body.box(0.03, 0.07, 0.03, PAL.red, { x: 0.46 + s * 0.04, y: y + 0.02, z: -0.3 }); m.win.box(0.02, 0.016, 0.004, 0xffe2a8, { x: 0.46 + s * 0.04, y: y + 0.065, z: -0.283 }); } // pompes à carburant
    m.body.cyl(0.05, 0.05, 0.16, 10, 0x8d8f96, { x: 0.56, y: y + 0.03, z: -0.46, rz: Math.PI / 2 });
    for (const s of [-1, 1]) m.body.box(0.014, 0.16, 0.014, 0x3f9cff, { x: 0.42 + s * 0.08, y, z: 0.44 }); m.body.box(0.18, 0.014, 0.014, 0x3f9cff, { x: 0.42, y: y + 0.16, z: 0.44 }); // portique de lavage
    m.body.box(0.2, 0.004, 0.2, 0x7fb6d8, { x: 0.42, y: y + 0.012, z: 0.44 }); m.emitters.push({ x: 0.42, y: y + 0.1, z: 0.44, type: 'steam', rate: 1 });
    animer(m, 'benne', benne(c), trajet([[0.12, -0.12], [0.12, 0.06], [0.42, 0.14], [0.42, 0.6], [0.16, 0.66], [-0.04, 0.1]], 0.09, y + 0.004, { loop: true }));
    barrels(m, 0.3, -0.5, y, rng); lamp(m, 0.28, -0.16, y); floodlight(m, -0.6, 0.08, y, 0.36); ouvrier(m, 0.04, -0.14, y, 0xf2c94c);
    m.height = 0.4; return m;
  },

  quai(rng) { // quai de transfert : les bennes montent par la rampe et vident dans des trémies au-dessus de grandes remorques
    const m = nouveauModele(); const y = plot(m); const H = 0.15, z0 = -0.22;
    dalle(m, y, 0xbdb6a6);
    m.body.box(0.6, H, 0.3, BETON, { x: 0.12, y, z: z0 }); m.body.box(0.6, 0.006, 0.3, 0x8d8f96, { x: 0.12, y: y + H, z: z0 });         // quai haut
    m.body.box(0.4, 0.012, 0.24, 0x8d8f96, { x: -0.36, y: y + H / 2 - 0.006, z: z0, rz: Math.atan2(H, 0.38) });                     // rampe
    for (const x of [-0.42, -0.3]) m.body.box(0.02, (x + 0.55) / 0.38 * H, 0.22, BETON, { x, y, z: z0 });
    for (const zz of [z0 - 0.15, z0 + 0.15]) { m.body.seg([-0.18, y + H + 0.03, zz], [0.42, y + H + 0.03, zz], 0.003, PAL.yellow); for (let k = 0; k < 5; k++) m.body.box(0.005, 0.03, 0.005, PAL.yellow, { x: -0.18 + k * 0.15, y: y + H, z: zz }); }
    for (const [k, x, c] of [[0, -0.02, 0x3f7fb5], [1, 0.28, 0x5fae3e]]) {
      m.body.cyl(0.07, 0.035, 0.06, 4, 0x6b6f75, { x, y: y + H - 0.03, z: z0 + 0.2, ry: Math.PI / 4 });                               // trémie en encorbellement
      m.body.box(0.1, 0.09, 0.3, c, { x, y: y + 0.03, z: z0 + 0.36 }); m.body.box(0.09, 0.008, 0.28, 0x5a4741, { x, y: y + 0.12, z: z0 + 0.36 }); // remorque sous la trémie
      m.body.box(0.09, 0.07, 0.07, CLAIR, { x, y: y + 0.016, z: z0 + 0.56 }); m.body.box(0.08, 0.02, 0.004, VITRE, { x, y: y + 0.06, z: z0 + 0.596 });
      for (const s of [-1, 1]) for (const dz of [0.26, 0.44, 0.56]) m.body.box(0.01, 0.026, 0.03, NOIR, { x: x + s * 0.05, y, z: z0 + dz });
    }
    animer(m, 'benne', benne(rng.pick([0x5fae3e, 0xf2a03a])), (t, o) => { const s = 0.5 - 0.5 * Math.cos(t * 0.4), x = -0.66 + s * 0.86; return o.makeRotationY(Math.PI / 2).setPosition(x, y + 0.006 + Math.min(1, Math.max(0, (x + 0.55) / 0.38)) * H, z0 - 0.04); }); // monte en marche avant, redescend en marche arrière
    animer(m, 'pousseur', geoDe(g => { g.box(0.06, 0.03, 0.02, PAL.yellow); g.box(0.012, 0.012, 0.1, METAL, { y: 0.008, z: -0.06 }); }), (t, o) => o.makeTranslation(-0.02, y + H + 0.006, z0 + 0.06 + 0.05 * Math.sin(t * 1.2)));
    m.body.box(0.14, 0.1, 0.1, 0xf3ead6, { x: 0.5, y: y + H, z: z0 - 0.06 }); m.body.box(0.15, 0.012, 0.11, 0x3f7fb5, { x: 0.5, y: y + H + 0.1, z: z0 - 0.06 }); windows(m, 0.14, 0.1, 0.1, y + H, 2, 1, { x: 0.5, z: z0 - 0.06 }); // cabine du pont-bascule
    hazard(m, 0.12, z0 + 0.14, y + H + 0.006, 0.54); lamp(m, -0.5, 0.3, y); floodlight(m, 0.56, 0.3, y, 0.4); caisson(m, -0.4, 0.46, y, 0x8d8f96, 0x6a4a30, 0.3); ouvrier(m, 0.14, z0 - 0.1, y + H + 0.006);
    m.height = 0.45; return m;
  },

  decharge(rng) { // décharge : casier ceint d'une digue, flanc bâché, massif de déchets, bulldozer au sommet, mouettes, puits de biogaz, pont-bascule
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, TERRE, 0.78);
    m.body.cyl(0.6, 0.66, 0.04, 9, 0x8a7a55, { x: -0.06, y: y + 0.012, z: -0.06 });                                                   // digue du casier
    m.body.ball(0.52, 0x8a6f4a, { x: -0.08, y: y + 0.04, z: -0.08, sy: 0.34, sz: 0.9 }, 2);
    m.body.ball(0.3, 0x2f2c2a, { x: 0.22, y: y + 0.03, z: -0.3, sy: 0.3 }, 1);                                                        // géomembrane sur le flanc terminé
    m.body.cyl(0.2, 0.26, 0.012, 9, 0x7a6f66, { x: -0.1, y: y + 0.205, z: -0.06 });                                                   // plate-forme de déversement
    for (let k = 0; k < 26; k++) { const a = rng() * TAU, r = 0.12 + rng() * 0.34, x = -0.08 + Math.cos(a) * r, z = -0.08 + Math.sin(a) * r * 0.9; m.body.box(0.03 + rng() * 0.03, 0.014, 0.025 + rng() * 0.02, rng.pick([0x5c7184, 0xd9573b, 0xf2c94c, 0x7be08a, 0xe9e3d3, 0x3f7fb5, 0x2a2730, 0xf6f6f1]), { x, y: y + 0.04 + 0.177 * Math.sqrt(Math.max(0, 1 - (r / 0.52) ** 2)) - 0.004, z, ry: rng() * 3, rz: (rng() - 0.5) * 0.5 }); }
    animer(m, 'bull', bull(), trajet([[-0.2, -0.12], [0.0, -0.14], [0.02, 0.02], [-0.18, 0.04]], 0.04, y + 0.217, { loop: true }));
    for (const [x, z] of [[0.3, 0.1], [-0.4, 0.2]]) { m.body.cyl(0.008, 0.008, 0.16, 6, PAL.yellow, { x, y: y + 0.1, z }); m.body.cyl(0.014, 0.014, 0.01, 6, DARKM, { x, y: y + 0.26, z }); } // puits de biogaz
    m.body.cyl(0.01, 0.014, 0.24, 6, 0x8d8f96, { x: 0.56, y, z: -0.2 }); m.body.pipe([[0.3, y + 0.2, 0.1], [0.56, y + 0.06, -0.1], [0.56, y + 0.06, -0.2]], 0.006, PAL.yellow); flamme(m, 'torche', 0.56, y + 0.24, -0.2, 0.8);
    m.body.box(0.16, 0.006, 0.28, 0x8d8f96, { x: 0.3, y: y + 0.012, z: 0.56, ry: 0.6 }); hazard(m, 0.3, 0.56, y + 0.018, 0.24, 0.6 + Math.PI / 2); // pont-bascule à l'entrée
    m.body.box(0.1, 0.09, 0.09, 0xf3ead6, { x: 0.5, y, z: 0.44 }); m.body.box(0.11, 0.012, 0.1, 0x5fae3e, { x: 0.5, y: y + 0.09, z: 0.44 }); windows(m, 0.1, 0.09, 0.09, y, 2, 1, { x: 0.5, z: 0.44 }, false);
    dessineBenne(m.body, 0.3, y + 0.016, 0.56, 0.6 + Math.PI);
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; if (a > 0.5 && a < 1.3) continue; m.body.box(0.012, 0.07, 0.012, 0x8a6a4a, { x: Math.cos(a) * 0.76, y, z: Math.sin(a) * 0.76 }); if (k % 2) m.body.box(0.03, 0.03, 0.004, 0x6f9a6a, { x: Math.cos(a) * 0.76, y: y + 0.03, z: Math.sin(a) * 0.76, ry: -a + Math.PI / 2 }); } // piquets et filets à envols
    mouettes(m, 'mouette', -0.08, -0.08, 0.42, y + 0.4, 5);
    m.emitters.push({ x: -0.3, y: y + 0.18, z: -0.3, type: 'smoke', rate: 0.6 });
    m.height = 0.5; return m;
  },

  decheterie(rng) { // déchèterie : plateforme haute où montent les voitures, bennes de couleur en contrebas, bornes à verre, guérite du gardien
    const m = nouveauModele(); const y = plot(m); const H = 0.09;
    dalle(m, y, 0xb8b2a2);
    m.body.box(0.84, H, 0.3, BETON, { x: 0.02, y, z: -0.24 }); m.body.box(0.84, 0.005, 0.3, 0x6b6770, { x: 0.02, y: y + H, z: -0.24 });
    for (const s of [-1, 1]) m.body.box(0.22, 0.01, 0.14, 0x6b6770, { x: s * 0.5 + 0.02, y: y + H / 2 - 0.006, z: -0.5, rz: -s * Math.atan2(H, 0.2), ry: s * 0.9 }); // rampes d'accès et de sortie
    for (let k = 0; k <= 8; k++) m.body.box(0.006, 0.035, 0.006, PAL.yellow, { x: -0.38 + k * 0.1, y: y + H, z: -0.095 }); m.body.seg([-0.38, y + H + 0.035, -0.095], [0.42, y + H + 0.035, -0.095], 0.004, PAL.yellow);
    const tas = [[0x3f7fb5, 0xd8c8a8], [0xf2c94c, 0x8a5a3a], [0x5fae3e, 0x6f9a3a], [0x8d8f96, 0x9a9086], [0xd9573b, 0x6b6f75]];                 // cartons, bois, déchets verts, gravats, ferraille
    tas.forEach(([c, p], k) => { caisson(m, -0.32 + k * 0.17, 0.0, y, c, p, 0, 0.13, 0.17); m.body.box(0.05, 0.03, 0.004, 0xf5f2ed, { x: -0.32 + k * 0.17, y: y + H + 0.045, z: -0.095 }); });
    for (const [k, c] of [[0, 0x5fae3e], [1, 0xf5f2ed], [2, 0x8a5a3a]]) { m.body.ball(0.04, c, { x: -0.5 + k * 0.1, y: y + 0.03, z: 0.34, sy: 1.1 }, 1); m.body.cyl(0.012, 0.012, 0.008, 6, NOIR, { x: -0.5 + k * 0.1, y: y + 0.072, z: 0.34 }); } // bornes à verre
    m.body.box(0.13, 0.1, 0.11, 0xf3ead6, { x: 0.46, y, z: 0.4 }); m.body.roof(0.15, 0.13, 0.04, 0x3f7fb5, { x: 0.46, y: y + 0.1, z: 0.4 }); windows(m, 0.13, 0.1, 0.11, y, 2, 1, { x: 0.46, z: 0.4 });
    m.body.box(0.008, 0.11, 0.008, 0x6b6f75, { x: 0.2, y, z: 0.5 }); m.body.box(0.11, 0.05, 0.006, 0xf0a35e, { x: 0.2, y: y + 0.08, z: 0.5 }); // panneau des consignes
    animer(m, 'auto', geoDe(g => { g.box(0.05, 0.02, 0.09, rng.pick([0xe0503a, 0x3a6fd8, 0xf5f2ed]), { y: 0.006 }); g.box(0.044, 0.016, 0.045, VITRE, { y: 0.026, z: -0.004 }); g.box(0.046, 0.014, 0.06, 0x6a4a30, { y: 0.006, z: -0.085 }); }), trajet([[-0.36, -0.3], [0.38, -0.3]], 0.06, y + H + 0.005, { flip: true })); // une voiture et sa remorque
    animer(m, 'barriere', geoDe(g => { g.box(0.2, 0.008, 0.008, 0xf5f2ed, { x: 0.1 }); g.box(0.04, 0.009, 0.009, PAL.red, { x: 0.05 }); g.box(0.04, 0.009, 0.009, PAL.red, { x: 0.15 }); }), (t, o) => o.makeRotationZ(0.6 + 0.6 * Math.sin(t * 0.6)).setPosition(0.36, y + 0.05, 0.56));
    m.body.box(0.02, 0.05, 0.02, 0x6b6f75, { x: 0.36, y, z: 0.56 });
    ouvrier(m, 0.0, -0.16, y + H + 0.005, 0x3a6fd8); ouvrier(m, 0.34, 0.42, y, 0xf2c94c); treeS(m, -0.56, 0.1, y, rng); treeS(m, 0.02, 0.6, y, rng); lamp(m, -0.2, 0.44, y); fenceHex(m.body, 0.78, y, 0x5e9a3a, 1, 0.045);
    m.height = 0.3; return m;
  },

  compost(rng) { // plateforme de compostage : andains à divers stades qui fument, retourneur d'andain à cheval sur l'un d'eux, tas de broyat, crible
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xa9a07a, 0.76);
    const rangs = [[-0.44, 0x86a24a], [-0.2, 0x6f8a3a], [0.04, 0x7a5a38], [0.28, 0x6d4c2f]];                                             // du vert frais au compost mûr
    for (const [z, c] of rangs) { m.body.roof(0.78, 0.17, 0.085, (xx, yy) => (yy > y + 0.06 ? c : (c & 0xfefefe) >> 1 | 0x202020), { x: -0.1, y: y + 0.012, z }); for (const s of [-1, 1]) m.body.ball(0.06, c, { x: -0.1 + s * 0.39, y: y + 0.02, z, sy: 0.9 }); }
    m.emitters.push({ x: -0.25, y: y + 0.1, z: -0.2, type: 'steam', rate: 1 }, { x: 0.1, y: y + 0.1, z: 0.04, type: 'steam', rate: 1.2 }, { x: -0.3, y: y + 0.1, z: 0.28, type: 'steam', rate: 0.6 });
    animer(m, 'retourneur', geoDe(g => { for (const s of [-1, 1]) { g.box(0.02, 0.1, 0.1, PAL.orange, { x: s * 0.105 }); g.box(0.022, 0.02, 0.12, NOIR, { x: s * 0.105 }); } g.box(0.23, 0.02, 0.1, PAL.orange, { y: 0.1 }); g.box(0.06, 0.04, 0.05, VITRE, { x: 0.07, y: 0.12 }); g.cyl(0.02, 0.02, 0.19, 6, 0x6b6f75, { x: 0.095, y: 0.05, rz: Math.PI / 2 }); }), trajet([[-0.42, -0.2], [0.22, -0.2]], 0.03, y + 0.012, { flip: false }));
    m.body.ball(0.13, 0x6f9a3a, { x: 0.52, y: y + 0.02, z: -0.3, sy: 0.7 }, 1); m.body.ball(0.09, 0x86a24a, { x: 0.44, y: y + 0.02, z: -0.44, sy: 0.7 }, 1); // broyat de déchets verts
    m.body.cyl(0.05, 0.05, 0.22, 8, 0x8d8f96, { x: 0.6, y: y + 0.07, z: 0.12, rx: Math.PI / 2 }); for (const dz of [0.02, 0.18]) m.body.box(0.09, 0.07, 0.012, PAL.yellow, { x: 0.52, y, z: 0.12 + dz }); // crible rotatif
    animer(m, 'crible', geoDe(g => { g.cyl(0.052, 0.052, 0.03, 8, PAL.yellow, { y: -0.015 }); g.box(0.11, 0.012, 0.012, DARKM, { y: -0.006 }); }), (t, o) => o.makeRotationX(Math.PI / 2).multiply(_t.makeRotationY(t * 2)).setPosition(0.52, y + 0.07, 0.23));
    m.body.ball(0.07, 0x4a3324, { x: 0.52, y: y + 0.015, z: 0.44, sy: 0.7 }, 1);                                                        // compost criblé
    animer(m, 'chargeuse', geoDe(g => { g.box(0.05, 0.03, 0.08, PAL.yellow, { y: 0.012 }); g.box(0.04, 0.03, 0.035, VITRE, { y: 0.042, z: -0.01 }); g.box(0.065, 0.025, 0.02, 0x6b6f75, { y: 0.01, z: 0.055 }); for (const s of [-1, 1]) for (const dz of [-0.025, 0.025]) g.box(0.01, 0.024, 0.024, NOIR, { x: s * 0.03, z: dz }); }), trajet([[0.5, -0.14], [0.36, 0.5], [-0.3, 0.5]], 0.06, y + 0.012));
    m.body.box(0.14, 0.1, 0.1, 0xf3ead6, { x: -0.5, y, z: 0.5 }); m.body.box(0.15, 0.012, 0.11, 0x6f8a3a, { x: -0.5, y: y + 0.1, z: 0.5 }); windows(m, 0.14, 0.1, 0.1, y, 2, 1, { x: -0.5, z: 0.5 }, false);
    treeS(m, -0.62, 0.2, y, rng); treeS(m, 0.2, 0.62, y, rng); mouettes(m, 'oiseau', 0, 0, 0.4, y + 0.38, 2, 0x4a4654);
    m.height = 0.3; return m;
  },

  tri(rng) { // centre de tri : grande halle, convoyeur incliné qui alimente la cabine de tri, tas en vrac, balles de matières empilées, chariot élévateur
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xbdb6a6);
    halle(m, -0.12, -0.26, y, 0.74, 0.26, 0.44, 0xe8e2d4, 0x3987e5, 6);
    for (const [k, x] of [[0, -0.36], [1, -0.12], [2, 0.12]]) portail(m, x, -0.038, y, 0.17, 0.13, 0, k === 0);
    for (const [k, x] of [[0, -0.32], [1, 0.08]]) ventilo(m, x, y + 0.282, -0.3, 'vent' + k, 0.035);
    m.body.cyl(0.08, 0.04, 0.07, 4, 0x6b6f75, { x: 0.52, y: y + 0.03, z: 0.44, ry: Math.PI / 4 }); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.008, 0.06, 0.008, METAL, { x: 0.52 + sx * 0.045, y, z: 0.44 + sz * 0.045 }); // trémie d'alimentation
    m.body.truss([0.52, y + 0.03, 0.4], [0.42, y + 0.3, -0.18], 0.06, 0x3987e5, 0.004); m.body.seg([0.52, y + 0.045, 0.4], [0.42, y + 0.315, -0.18], 0.014, NOIR); // convoyeur
    m.body.box(0.2, 0.09, 0.14, 0xf5f2ed, { x: 0.38, y: y + 0.282, z: -0.24 }); m.body.box(0.21, 0.012, 0.15, 0x3987e5, { x: 0.38, y: y + 0.372, z: -0.24 }); windows(m, 0.2, 0.09, 0.14, y + 0.282, 3, 1, { x: 0.38, z: -0.24 }); // cabine de tri sur le toit
    animer(m, 'tapis', geoDe(g => { for (const [dx, c] of [[-0.012, 0x3f7fb5], [0.01, 0xf2c94c], [0, 0xe9e3d3]]) g.box(0.016, 0.012, 0.02, c, { x: dx, z: dx * 2 }); }), (t, o) => { const k = (t * 0.25) % 1; return o.makeTranslation(0.52 - 0.1 * k, y + 0.06 + 0.27 * k, 0.4 - 0.58 * k); }); // un paquet de déchets qui monte
    m.body.ball(0.1, 0x9aa3ad, { x: 0.36, y: y + 0.01, z: 0.6, sy: 0.6 }, 1); for (let k = 0; k < 8; k++) m.body.box(0.03, 0.012, 0.025, rng.pick([0x3f7fb5, 0xf2c94c, 0xd9573b, 0xf6f6f1]), { x: 0.3 + rng() * 0.12, y: y + 0.05 + rng() * 0.02, z: 0.55 + rng() * 0.1, ry: rng() * 3 }); // vrac en attente
    const teintes = [0xc98500, 0x3987e5, 0x8d8f96, 0xe9e3d3, 0x5fae3e];                                                                 // balles : carton, plastique, alu, papier, PET
    for (let i = 0; i < 12; i++) { const col = i % 4, rang = (i / 4) | 0; if (rang === 2 && col > 1) continue; m.body.box(0.075, 0.06, 0.075, teintes[(col + rang) % 5], { x: -0.46 + col * 0.085, y: y + rang * 0.062, z: 0.44 }); m.body.box(0.078, 0.004, 0.078, NOIR, { x: -0.46 + col * 0.085, y: y + rang * 0.062 + 0.028, z: 0.44 }); }
    animer(m, 'chariot', geoDe(g => { g.box(0.04, 0.03, 0.06, PAL.orange, { y: 0.008 }); g.box(0.036, 0.004, 0.04, NOIR, { y: 0.07 }); for (const s of [-1, 1]) g.box(0.004, 0.09, 0.004, DARKM, { x: s * 0.014, z: 0.032 }); g.box(0.045, 0.045, 0.045, 0x3987e5, { y: 0.03, z: 0.06 }); }), trajet([[-0.3, 0.14], [-0.3, 0.32], [0.2, 0.34], [0.2, 0.12]], 0.07, y + 0.012));
    dessineBenne(m.body, 0.02, y + 0.004, 0.62, -1.2, 0x3fb7a8); lamp(m, -0.56, 0.2, y); floodlight(m, -0.3, 0.64, y, 0.38); cabinet(m, -0.56, -0.02, y);
    m.height = 0.5; return m;
  },

  incin(rng) { // usine d'incinération : hall de la fosse, bloc four-chaudière, traitement des fumées, haute cheminée, aérocondenseur, quai de déchargement
    const m = nouveauModele(); const y = plot(m); const c = rng.pick([0xf0a35e, 0x3fb7a8, 0xe2607e]);
    dalle(m, y, 0xb0ab9d);
    halle(m, -0.3, 0.02, y, 0.42, 0.3, 0.44, 0xd8d4c8, c, 3); for (const [k, z] of [[0, -0.1], [1, 0.14]]) portail(m, -0.512, z, y, 0.18, 0.13, Math.PI / 2, k === 0); // la fosse et ses portes de déchargement
    m.body.box(0.3, 0.46, 0.34, 0xc9c4b6, { x: 0.06, y, z: -0.06 }); m.body.box(0.32, 0.02, 0.36, 0x8d8f96, { x: 0.06, y: y + 0.46, z: -0.06 }); // four et chaudière
    for (let k = 0; k < 4; k++) m.win.box(0.02, 0.26, 0.008, 0xffb060, { x: -0.03 + k * 0.06, y: y + 0.14, z: 0.112 });                    // verrière : la lueur du foyer
    m.body.box(0.1, 0.04, 0.2, 0x9aa3ad, { x: 0.06, y: y + 0.48, z: -0.06 });
    for (const [k, z] of [[0, -0.3], [1, -0.14]]) { m.body.cyl(0.055, 0.055, 0.2, 8, 0xb9bcc4, { x: 0.36, y: y + 0.08, z }); m.body.cone(0.055, 0.07, 8, 0xb9bcc4, { x: 0.36, y: y + 0.08, z, rx: Math.PI }); for (const a of [0.8, 2.4, 3.9, 5.5]) m.body.box(0.008, 0.1, 0.008, METAL, { x: 0.36 + Math.cos(a) * 0.05, y, z: z + Math.sin(a) * 0.05 }); } // filtres à manches
    m.body.pipe([[0.2, y + 0.36, -0.22], [0.36, y + 0.36, -0.22], [0.36, y + 0.28, -0.22]], 0.03, 0x9aa3ad); m.body.pipe([[0.36, y + 0.2, -0.14], [0.5, y + 0.2, 0.02], [0.5, y + 0.12, 0.14]], 0.028, 0x9aa3ad); // gaines de fumées
    cheminee(m, 0.5, 0.2, y, 1.05, 0.055); m.emitters.push({ x: 0.5, y: y + 1.08, z: 0.2, type: 'steam', rate: 3 });
    m.body.box(0.3, 0.012, 0.16, 0x6b6f75, { x: 0.1, y: y + 0.16, z: 0.4 }); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.01, 0.16, 0.01, METAL, { x: 0.1 + sx * 0.14, y, z: 0.4 + sz * 0.07 }); // aérocondenseur
    for (const [k, x] of [[0, 0.02], [1, 0.18]]) animer(m, 'aero' + k, helice(0.055, 0xe8ecf2), { pivot: [x, y + 0.176, 0.4], speed: 5 + k });
    m.body.box(0.14, 0.09, 0.1, 0x3f7fb5, { x: 0.3, y, z: 0.58 }); m.neon.box(0.012, 0.012, 0.004, 0x5aff8a, { x: 0.3, y: y + 0.06, z: 0.632 }); // turbo-alternateur
    m.body.box(0.16, 0.05, 0.12, 0x8d8f96, { x: -0.3, y, z: -0.44 }); m.body.box(0.14, 0.012, 0.1, 0x5a5560, { x: -0.3, y: y + 0.05, z: -0.44 }); // benne à mâchefers
    animer(m, 'benne', benne(), trajet([[-0.7, 0.3], [-0.62, -0.04], [-0.7, -0.36], [-0.56, -0.56], [-0.62, 0.5]], 0.08, y + 0.004, { loop: true }));
    hazard(m, -0.56, 0.02, y + 0.012, 0.4, Math.PI / 2); lamp(m, -0.2, 0.5, y); cabinet(m, -0.06, -0.52, y);
    m.height = 1.15; return m;
  },

  dangereux(rng) { // traitement des déchets dangereux : halle rayée jaune et noir, fûts sur rétention, cuves dans leur cuvette, torchère, gyrophare, double clôture
    const m = nouveauModele(); const y = plot(m);
    dalle(m, y, 0xbdb6a6);
    halle(m, -0.24, -0.28, y, 0.5, 0.22, 0.34, 0xe3e0d6, PAL.yellow, 4);
    for (let i = 0; i < 12; i++) m.body.box(0.5 / 12, 0.03, 0.006, i % 2 ? NOIR : PAL.yellow, { x: -0.24 - 0.25 + (i + 0.5) * 0.5 / 12, y, z: -0.108 }); // soubassement à bandes de danger
    portail(m, -0.1, -0.106, y + 0.03, 0.16, 0.12);
    m.body.cyl(0.006, 0.006, 0.04, 4, METAL, { x: -0.46, y: y + 0.242, z: -0.14 }); animer(m, 'gyro', geoDe(g => { g.box(0.05, 0.012, 0.012, 0xffa040, { x: 0.025 }); g.box(0.014, 0.014, 0.014, 0xff8a2a, { y: -0.001 }); }), { pivot: [-0.46, y + 0.282, -0.14], speed: 4 }); m.neon.ball(0.01, 0xffa040, { x: -0.46, y: y + 0.29, z: -0.14 });
    m.body.box(0.36, 0.014, 0.24, 0x8d8f96, { x: -0.3, y, z: 0.3 }); for (const s of [-1, 1]) m.body.box(0.36, 0.03, 0.01, PAL.yellow, { x: -0.3, y, z: 0.3 + s * 0.12 }); // bac de rétention des fûts
    for (let i = 0; i < 10; i++) { const x = -0.44 + (i % 5) * 0.07, z = 0.26 + ((i / 5) | 0) * 0.08, c = rng.pick([PAL.yellow, PAL.yellow, 0x3f7fb5, 0xd9573b]); m.body.cyl(0.026, 0.026, 0.07, 8, c, { x, y: y + 0.014, z }); m.body.cyl(0.027, 0.027, 0.008, 8, NOIR, { x, y: y + 0.045, z }); if (i < 3) m.body.cyl(0.026, 0.026, 0.07, 8, PAL.yellow, { x: x + 0.035, y: y + 0.086, z: z + 0.04 }); }
    m.body.box(0.3, 0.05, 0.3, BETON, { x: 0.3, y, z: -0.28 }); m.body.box(0.27, 0.052, 0.27, 0x8d8f96, { x: 0.3, y, z: -0.28 });       // cuvette des cuves
    for (const [dx, dz, c] of [[-0.07, -0.07, 0xd9573b], [0.07, -0.07, 0x3f7fb5], [-0.07, 0.07, 0x5fae3e], [0.07, 0.07, PAL.yellow]]) { m.body.cyl(0.055, 0.055, 0.2, 10, 0xe8ecf2, { x: 0.3 + dx, y: y + 0.03, z: -0.28 + dz }); m.body.cyl(0.057, 0.057, 0.025, 10, c, { x: 0.3 + dx, y: y + 0.15, z: -0.28 + dz }); m.body.cone(0.055, 0.025, 10, 0xd6d9e0, { x: 0.3 + dx, y: y + 0.23, z: -0.28 + dz }); }
    m.body.pipe([[0.3, y + 0.27, -0.21], [0.3, y + 0.27, -0.06], [0.01, y + 0.27, -0.06], [0.01, y + 0.2, -0.12]], 0.01, PAL.orange);
    m.body.cyl(0.022, 0.03, 0.56, 8, 0xc9c4b6, { x: 0.52, y, z: 0.1 }); m.body.cyl(0.03, 0.03, 0.03, 8, PAL.yellow, { x: 0.52, y: y + 0.56, z: 0.1 }); flamme(m, 'torche', 0.52, y + 0.59, 0.1, 1.2); // four et sa torchère
    m.body.box(0.12, 0.14, 0.14, 0x9aa3ad, { x: 0.4, y, z: 0.12 }); m.win.box(0.03, 0.03, 0.006, 0xffb060, { x: 0.4, y: y + 0.05, z: 0.192 }); m.emitters.push({ x: 0.52, y: y + 0.68, z: 0.1, type: 'smoke', rate: 1 });
    { const B = poseur(m.body, 0.2, y + 0.004, 0.5, 1.2); B(0.06, 0.008, 0.16, NOIR, 0, 0.008, 0); B(0.06, 0.042, 0.036, 0xd9573b, 0, 0.016, 0.06); B(0.054, 0.016, 0.004, VITRE, 0, 0.036, 0.078); const o = rot(0, -0.075, 1.2); m.body.cyl(0.028, 0.028, 0.11, 10, 0xd6d9e0, { x: 0.2 + o.x, y: y + 0.048, z: 0.5 + o.z, rz: Math.PI / 2, ry: 1.2 + Math.PI / 2 }); B(0.02, 0.02, 0.004, PAL.orange, 0, 0.03, -0.079); } // camion-citerne
    m.body.cyl(0.004, 0.004, 0.2, 4, METAL, { x: -0.58, y, z: 0.08 }); animer(m, 'manche', geoDe(g => { g.cyl(0.006, 0.014, 0.07, 6, (xx) => (Math.floor(xx / 0.0175) % 2 ? 0xf5f2ed : PAL.orange), { rz: -Math.PI / 2 }); }), (t, o) => o.makeRotationY(0.5 + Math.sin(t * 0.7) * 0.4).multiply(_t.makeRotationZ(-0.25 + Math.sin(t * 2.3) * 0.12)).setPosition(-0.58, y + 0.2, 0.08)); // manche à air
    fenceHex(m.body, 0.8, y, 0x8d8f96, 1, 0.06); fenceHex(m.body, 0.74, y, PAL.yellow, 1, 0.03); floodlight(m, 0.6, 0.42, y, 0.4); ouvrier(m, -0.06, 0.12, y, 0xf5f2ed);
    m.height = 0.72; return m;
  },

  metha(rng) { // méthaniseur : deux digesteurs à dôme souple qui respire, gazomètre, silos-couloirs d'intrants, trémie, cogénération, torchère
    const m = nouveauModele(); const y = plot(m); const vert = rng.pick([0x86b85a, 0x5fae3e, 0x6f9a6a]);
    dalle(m, y, 0xb3bba0);
    for (const [k, x, z, r] of [[0, -0.34, -0.26, 0.24], [1, 0.22, -0.34, 0.21]]) {
      m.body.cyl(r, r, 0.16, 16, 0xd8d4c8, { x, y, z }); m.body.cyl(r + 0.004, r + 0.004, 0.02, 16, 0x4f8a3a, { x, y: y + 0.143, z }); ladder(m.body, x, z + r + 0.004, y, y + 0.16, 0);
      animer(m, 'dome' + k, geoDe(g => { g.ball(r, vert, { sy: 0.62 }, 2); g.cyl(0.015, 0.015, 0.03, 6, DARKM, { y: r * 0.6 }); }), pulse(x, y + 0.16, z, 0.07, 0.5 + k * 0.13));
      m.body.box(0.04, 0.05, 0.04, 0x3f7fb5, { x: x + r + 0.02, y: y + 0.05, z }); animer(m, 'agit' + k, helice(0.018, CLAIR), { pivot: [x + r + 0.02, y + 0.104, z], speed: 6 }); // agitateur
    }
    m.body.ball(0.13, 0xf4f3ee, { x: 0.5, y: y + 0.01, z: 0.02, sy: 0.9 }, 2); m.body.cyl(0.135, 0.135, 0.02, 14, BETON, { x: 0.5, y, z: 0.02 }); // gazomètre
    for (const [k, z] of [[0, 0.22], [1, 0.42]]) { for (const s of [-1, 1]) m.body.box(0.34, 0.07, 0.012, BETON, { x: -0.38, y, z: z + s * 0.09 }); m.body.box(0.012, 0.07, 0.19, BETON, { x: -0.55, y, z }); m.body.roof(0.3, 0.16, 0.06, k ? 0x86a24a : 0xc9a84a, { x: -0.4, y: y + 0.005, z }); if (!k) m.body.box(0.2, 0.004, 0.17, 0x2a2730, { x: -0.44, y: y + 0.05, z }); } // silos-couloirs : ensilage bâché, fumier
    m.body.cyl(0.07, 0.035, 0.07, 4, 0x4f8a3a, { x: -0.06, y: y + 0.04, z: 0.2, ry: Math.PI / 4 }); m.body.box(0.06, 0.04, 0.06, 0x6b6f75, { x: -0.06, y, z: 0.2 }); m.body.seg([-0.06, y + 0.06, 0.2], [-0.2, y + 0.17, -0.1], 0.012, 0x4f8a3a); // trémie et vis d'incorporation
    m.body.box(0.24, 0.09, 0.1, 0x4f8a3a, { x: 0.3, y, z: 0.4, ry: 0.15 }); windows(m, 0.24, 0.09, 0.1, y, 3, 1, { x: 0.3, z: 0.4, ry: 0.15 }, false); m.body.cyl(0.01, 0.01, 0.1, 6, METAL, { x: 0.38, y: y + 0.09, z: 0.38 }); // conteneur de cogénération
    m.emitters.push({ x: 0.38, y: y + 0.2, z: 0.38, type: 'exhaust', rate: 2 }); m.body.box(0.08, 0.07, 0.06, 0x6b6f75, { x: 0.08, y, z: 0.44 });
    m.body.pipe([[-0.1, y + 0.2, -0.26], [0.02, y + 0.2, -0.3]], 0.01, PAL.yellow); m.body.pipe([[0.4, y + 0.2, -0.24], [0.5, y + 0.2, -0.16], [0.5, y + 0.12, -0.1]], 0.01, PAL.yellow); m.body.pipe([[0.5, y + 0.03, 0.15], [0.5, y + 0.03, 0.34], [0.42, y + 0.03, 0.38]], 0.01, PAL.yellow); // le gaz, en jaune
    m.body.cyl(0.012, 0.016, 0.3, 6, 0x8d8f96, { x: 0.62, y, z: 0.32 }); m.body.cyl(0.02, 0.014, 0.03, 6, DARKM, { x: 0.62, y: y + 0.3, z: 0.32 }); flamme(m, 'torche', 0.62, y + 0.33, 0.32); // torchère
    m.body.pipe([[0.5, y + 0.03, 0.15], [0.62, y + 0.03, 0.2], [0.62, y + 0.03, 0.32]], 0.008, PAL.yellow);
    animer(m, 'tracteur', geoDe(g => { g.box(0.036, 0.026, 0.06, 0x3f9a3a, { y: 0.012 }); g.box(0.034, 0.028, 0.03, VITRE, { y: 0.038, z: -0.012 }); for (const s of [-1, 1]) { g.box(0.01, 0.034, 0.034, NOIR, { x: s * 0.024, z: -0.016 }); g.box(0.008, 0.02, 0.02, NOIR, { x: s * 0.022, z: 0.026 }); } g.box(0.05, 0.02, 0.02, 0x6b6f75, { y: 0.006, z: 0.046 }); }), trajet([[-0.18, 0.32], [-0.1, 0.32], [-0.02, 0.6], [-0.4, 0.62]], 0.05, y + 0.012));
    lamp(m, 0.02, -0.04, y); cabinet(m, 0.56, -0.3, y); treeS(m, -0.62, 0.02, y, rng);
    m.height = 0.45; return m;
  },

  // ── Chantier ──────────────────────────────────────────────
  grue(rng) { // chantier : grue à tour dont la flèche tourne, bâtiment en gros œuvre, palissade, matériaux, bétonnière, bungalow
    const m = nouveauModele(); const y = plot(m); const gx = 0.3, gz = 0.26, H = 0.95, J = PAL.yellow;
    dalle(m, y, 0xb9a98a, 0.76);
    for (let i = 0; i < 6; i++) {                                                                                                     // palissade : panneaux alternés, une ouverture pour le portail
      if (i === 1) continue; const a0 = Math.PI / 3 * i - Math.PI / 6, a1 = a0 + Math.PI / 3, R = 0.78;
      for (let k = 0; k < 4; k++) { const t = (k + 0.5) / 4, x = Math.cos(a0) * R + (Math.cos(a1) - Math.cos(a0)) * R * t, z = Math.sin(a0) * R + (Math.sin(a1) - Math.sin(a0)) * R * t; m.body.box(R / 4 - 0.006, 0.075, 0.008, (i + k) % 2 ? 0xf5f2ed : PAL.orange, { x, y, z, ry: -(a0 + a1) / 2 + Math.PI / 2 }); }
    }
    const bx = -0.24, bz = -0.2;                                                                                                      // gros œuvre : dalles, poteaux, fers en attente
    for (let e = 0; e < 3; e++) { m.body.box(0.44, 0.014, 0.36, 0xc9c4b6, { x: bx, y: y + e * 0.12, z: bz }); for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) { m.body.box(0.02, e < 2 ? 0.12 : 0.05, 0.02, 0xb8b2a2, { x: bx + sx * 0.2, y: y + e * 0.12 + 0.014, z: bz + sz * 0.16 }); if (e === 2) m.body.box(0.004, 0.05, 0.004, 0x8a4a2a, { x: bx + sx * 0.2, y: y + 0.304, z: bz + sz * 0.16 }); } }
    m.body.box(0.44, 0.106, 0.012, 0xd8c8a8, { x: bx, y: y + 0.014, z: bz - 0.17 }); m.body.box(0.1, 0.24, 0.1, 0xb8b2a2, { x: bx + 0.1, y, z: bz });   // premier mur, noyau d'escalier
    for (const s of [-1, 1]) m.body.seg([bx + s * 0.2, y + 0.134, bz + 0.19], [bx + s * 0.2 + 0.06, y + 0.014, bz + 0.25], 0.004, PAL.red);      // étais
    for (let k = 0; k < 5; k++) m.body.seg([bx - 0.22 + k * 0.11, y, bz + 0.2], [bx - 0.22 + k * 0.11, y + 0.25, bz + 0.2], 0.003, METAL); for (const hh of [0.08, 0.2]) m.body.seg([bx - 0.22, y + hh, bz + 0.2], [bx + 0.22, y + hh, bz + 0.2], 0.003, METAL); // échafaudage
    m.win.box(0.02, 0.012, 0.012, 0xffe2a8, { x: bx - 0.1, y: y + 0.1, z: bz + 0.1 });                                                // baladeuse du chantier
    m.body.box(0.14, 0.03, 0.14, BETON, { x: gx, y, z: gz }); m.body.truss([gx, y + 0.03, gz], [gx, y + H, gz], 0.055, J, 0.004);       // massif et mât de la grue
    ladder(m.body, gx, gz + 0.03, y + 0.03, y + H, 0, DARKM);
    animer(m, 'fleche', geoDe(g => {
      g.cyl(0.04, 0.04, 0.02, 10, DARKM); g.box(0.05, 0.05, 0.05, CLAIR, { x: 0.03, y: 0.02, z: 0.04 }); g.box(0.03, 0.03, 0.052, VITRE, { x: 0.045, y: 0.03, z: 0.04 }); // couronne et cabine
      g.truss([0, 0.045, 0], [0.62, 0.045, 0], 0.045, J, 0.0035); g.truss([0, 0.045, 0], [-0.24, 0.045, 0], 0.04, J, 0.0035);          // flèche et contre-flèche
      g.seg([0, 0.02, 0], [0, 0.2, 0], 0.008, J); g.seg([0, 0.2, 0], [0.42, 0.07, 0], 0.0025, DARKM); g.seg([0, 0.2, 0], [-0.22, 0.07, 0], 0.0025, DARKM); // porte-flèche et tirants
      for (const k of [0, 1, 2]) g.box(0.03, 0.05, 0.05, 0x8d8f96, { x: -0.14 - k * 0.034, y: -0.01 });                              // lests
      g.box(0.03, 0.012, 0.03, DARKM, { x: 0.44, y: 0.012 }); g.box(0.002, 0.42, 0.002, DARKM, { x: 0.44, y: -0.41 }); g.box(0.012, 0.016, 0.012, PAL.red, { x: 0.44, y: -0.425 }); // chariot, câble, crochet
      g.box(0.09, 0.012, 0.05, WOOD, { x: 0.44, y: -0.47 }); g.box(0.07, 0.03, 0.04, 0xc4493a, { x: 0.44, y: -0.458 }); for (const s of [-1, 1]) g.seg([0.44, -0.42, 0], [0.44 + s * 0.04, -0.458, 0], 0.0015, DARKM); // palette de briques
    }), { pivot: [gx, y + H, gz], speed: 0.25 });
    m.neon.box(0.012, 0.012, 0.012, 0xff3b3b, { x: gx, y: y + H + 0.21, z: gz });
    m.body.ball(0.09, 0xd8c48a, { x: -0.5, y: y + 0.01, z: 0.36, sy: 0.6 }, 1); m.body.ball(0.07, 0x9a9086, { x: -0.36, y: y + 0.01, z: 0.46, sy: 0.6 }, 1); // sable et gravier
    for (let k = 0; k < 5; k++) m.body.cyl(0.012, 0.012, 0.24, 6, 0x5c7184, { x: -0.02 + (k % 3) * 0.026 + (k > 2 ? 0.013 : 0), y: y + 0.012 + (k > 2 ? 0.022 : 0), z: 0.6, rz: Math.PI / 2, ry: 0.3 }); // tuyaux
    for (const [x, z] of [[-0.16, 0.36], [-0.1, 0.36], [-0.13, 0.42]]) { m.body.box(0.055, 0.006, 0.055, WOOD, { x, y, z }); m.body.box(0.05, 0.035, 0.05, rng.pick([0xc4493a, 0xd8d2c8, 0xb8b2a2]), { x, y: y + 0.006, z }); } crate(m, 0.02, 0.4, y);
    m.body.box(0.05, 0.03, 0.05, PAL.orange, { x: 0.06, y, z: 0.2 }); animer(m, 'betonniere', geoDe(g => { g.cyl(0.02, 0.032, 0.05, 8, PAL.orange); g.box(0.07, 0.008, 0.008, DARKM, { y: 0.02 }); }), (t, o) => o.makeRotationZ(-0.7).multiply(_t.makeRotationY(t * 3)).setPosition(0.06, y + 0.035, 0.2));
    m.body.box(0.2, 0.08, 0.09, 0xf5f2ed, { x: 0.46, y, z: -0.3, ry: 0.5 }); m.body.box(0.2, 0.08, 0.09, 0x3f9cff, { x: 0.46, y: y + 0.083, z: -0.3, ry: 0.5 }); windows(m, 0.2, 0.16, 0.09, y, 3, 2, { x: 0.46, z: -0.3, ry: 0.5 }, false); // bungalows empilés
    caisson(m, 0.56, 0.02, y, 0x8d8f96, 0x9a9086, 0.2, 0.09, 0.15); hazard(m, 0.3, 0.6, y + 0.012, 0.2);
    animer(m, 'camion', camion(0xf2f0ea), trajet([[0.06, 0.7], [0.1, 0.5], [0.44, 0.48]], 0.05, y + 0.004, { flip: false }));
    ouvrier(m, -0.28, 0.3, y, PAL.orange); ouvrier(m, 0.2, 0.06, y, PAL.yellow); ouvrier(m, bx - 0.1, bz + 0.05, y + 0.254, PAL.orange);
    m.height = 1.25; return m;
  },
};

// Les modèles dessinés par le moteur (../engine/Empire.js) servis aux jeux dans les conventions de web_engine : un groupe à
// l'échelle 0,1 dont le premier enfant est le corps, en unités de 10 par case (les emprises de monde.js et sieges.js le mesurent),
// suivi des fenêtres qui s'allument la nuit et des pièces animées. Les modules relais (modeles.js, antiques.js, agents.js) s'en servent.
import * as THREE from '../three/three.module.js';
import { chaqueImage, moteur } from './scene.js';
import { MAT, FEN, LUEUR, animer, majLueurs } from '../engine/Maquette.js';
import { geoDe } from '../engine/models.js';
import { KIT, REFAITS } from '../engine/Empire.js';
import { Anciens } from '../engine/Anciens.js';
import { makeRng } from '../engine/noise.js';

const cache = new Map(), vivants = new Set();
/** Le modèle d'une clé, fabriqué une fois : { m, body, win, neon }. */
export function modeleRefait(cle, fabrique) {
  let M = cache.get(cle);
  if (!M) { const m = fabrique(); cache.set(cle, M = { m, body: m.body.build().scale(10, 10, 10), win: m.win.empty ? null : m.win.build(), neon: m.neon.empty ? null : m.neon.build() }); }
  return M;
}
/** Une géométrie du moteur (dessin(g) sur un Geo, en unités du moteur) ajoutée à un lot de web_engine, en (x, z), tournée de ry. */
export function dansLot(L, dessin, x = 0, z = 0, ry = 0, y = 0) { const g = geoDe(dessin).scale(10, 10, 10); if (ry) g.rotateY(ry); L.g.push(g.translate(x, y, z)); }
/** Un groupe neuf sur le modèle d'une clé ; ph décale ses animations, mat remplace le matériau du corps (chantier en transparence). */
export function refait(cle, fabrique, ph = 0, mat = MAT) {
  const { m, body, win, neon } = modeleRefait(cle, fabrique), mesh = new THREE.Group(), g = new THREE.Group(); mesh.scale.setScalar(0.1); g.scale.setScalar(10);
  const corps = new THREE.Mesh(body, mat); corps.castShadow = corps.receiveShadow = true; mesh.add(corps, g);
  if (win) g.add(new THREE.Mesh(win, FEN)); if (neon) g.add(new THREE.Mesh(neon, LUEUR));
  g.userData.pieces = m.parts.map(p => { const o = new THREE.Mesh(p.geo, p.glow ? FEN : mat); o.castShadow = !p.glow; o.matrixAutoUpdate = false; g.add(o); return { p, o }; }); g.userData.ph = ph;
  animer(g, 0); // (les pièces à leur place dès la pose)
  mesh.addEventListener('added', () => { if (m.parts.length || mesh.userData.image) vivants.add(mesh); }); // (retiré de la scène, il n'est plus animé ; remis, il l'est de nouveau)
  mesh.userData.modele = m;
  return mesh;
}
// (userData.image : la vie propre d'un agent, d'une troupe ; s'il rend faux, les pièces restent figées)
chaqueImage(() => { majLueurs(); const t = performance.now() / 1000; for (const mesh of vivants) { if (!mesh.parent) { vivants.delete(mesh); continue; } if (mesh.visible && mesh.userData.image?.(mesh, t) !== false) animer(mesh.children[1], t); } });

// ── Le monde vivant du moteur (../engine/Anciens.js) prêté aux jeux : scènes de mission, vie des quartiers.
let monde = null;
/** L'animateur du moteur sur la scène du jeu, à l'époque donnée. */
export function vivant(epoque = 'ancien') { if (!monde) { monde = new Anciens(moteur); monde.etat = {}; chaqueImage(dt => monde.update(dt, performance.now() / 1000)); } monde.ep = REFAITS[epoque] ? epoque : 'ancien'; return monde; }

// ── Navires (marine.js) : la coque et le gréement du moteur à la place de ceux de web_engine, à la même longueur, proue vers +x.
const GENRE = { fregateH: 'fregate', vaisseauH: 'vaisseau', cuirasse: 'vapeur' };
function coque(genre, roy, epoque, longueur) {
  KIT.style(REFAITS[epoque] ? epoque : 'ancien'); const g = KIT.navire(genre, roy); g.computeBoundingBox(); const b = g.boundingBox, k = longueur / (b.max.z - b.min.z);
  return g.translate(0, 0, -(b.max.z + b.min.z) / 2).scale(k, k, k).rotateY(Math.PI / 2);
}
/** Remplace la géométrie d'un modèle de navire de marine.js (r : { g, T, roues… }) ; pavillons, sabords et fumée gardent leurs places. */
export function navireRefait(r, type, epoque, roy) { r.g = coque(GENRE[type] || type, roy, epoque, r.T.L); r.roues = []; }
/** De même pour la chaloupe et ses passagers. */
export function chaloupeRefaite(r, roy, epoque) {
  r.g = coque('chaloupe', roy, epoque, 2.4); const T = KIT.tenue();
  r.pg = geoDe(g => { for (const x of [-0.07, -0.02, 0.03, 0.08]) KIT.figurine(g, x, 0, { ...T, arme: null, bouclier: null }, 2.6, Math.PI / 2); }).scale(10, 10, 10).translate(0, 0.25, 0);
}

// ── Forts (forts.js) : la redoute, le fort et la citadelle du moteur dans le groupe des murs (qui monte pendant les travaux).
function redoute(roy) {
  const m = KIT.modele(), P = [0, 1, 2, 3, 4].map(k => [Math.cos(k * 1.2566 + 1.571) * 0.5, Math.sin(k * 1.2566 + 1.571) * 0.5]);
  m.body.cyl(0.66, 0.74, 0.02, 5, 0x9fb44a, { ry: Math.PI / 2 }); P.forEach((p, k) => { const q = P[(k + 1) % 5]; k === 0 ? 0 : KIT.rempart(m, p[0], p[1], q[0], q[1], 0.08, 0x9c7a4a); KIT.palissade(m, p[0] * 1.08, p[1] * 1.08, q[0] * 1.08, q[1] * 1.08, 0.06); });
  for (const x of [-0.14, 0.14]) m.body.cone(0.08, 0.1, 6, 0xe8e2d0, { x, z: -0.12 }); KIT.feu(m, 0, 0.1, 0.4); KIT.tonneaux(m, 0.24, 0.1, 3);
  KIT.anime(m, 'canon', KIT.canon(), (t, o) => o.makeRotationY(Math.PI).setPosition(0, 0.09, -0.4 + Math.max(0, Math.sin(t * 0.5)) ** 10 * 0.02)); KIT.anime(m, 'garde', KIT.peloton(3), (t, o) => o.makeTranslation(Math.sin(t * 0.3) * 0.16, 0.02, 0.24));
  KIT.drapeau(m, 0.2, 0.02, -0.2, roy, 0.2); return m;
}
// le fort du niveau 2 : carré bastionné, porte au sud, caserne et poudrière, quatre pièces aux saillants
function fortCarre(roy) {
  const m = KIT.modele(), c = 0xcfc4ac, R = 0.46, P = [0, 1, 2, 3].map(k => { const a = k * 1.5708 + 0.7854; return [Math.cos(a) * R, Math.sin(a) * R, a]; });
  m.body.cyl(0.8, 0.86, 0.012, 4, 0x9fb44a, { ry: 0.7854 }); m.body.cyl(0.7, 0.7, 0.014, 4, 0x7a9a8a, { ry: 0.7854 }); // glacis, fossé
  P.forEach((p, k) => { const q = P[(k + 1) % 4]; if (k === 0) { const mx = (p[0] + q[0]) / 2; KIT.rempart(m, p[0], p[1], mx + 0.07, p[1], 0.12, c); KIT.rempart(m, mx - 0.07, q[1], q[0], q[1], 0.12, c); m.body.box(0.16, 0.05, 0.08, c, { x: mx, y: 0.12, z: p[1] }); m.body.roof(0.18, 0.1, 0.04, 0x5d6f80, { x: mx, y: 0.17, z: p[1] }); m.body.box(0.08, 0.012, 0.2, 0x7a5a3a, { x: mx, y: 0.012, z: p[1] + 0.12 }); } else KIT.rempart(m, p[0], p[1], q[0], q[1], 0.12, c);
    const bx = Math.cos(p[2]) * (R + 0.14), bz = Math.sin(p[2]) * (R + 0.14); for (const s of [-0.9, 0.9]) KIT.rempart(m, bx, bz, p[0] + Math.cos(p[2] + s * 1.6) * 0.13, p[1] + Math.sin(p[2] + s * 1.6) * 0.13, 0.13, c); // le saillant du bastion
    m.body.cyl(0.026, 0.026, 0.05, 6, c, { x: bx, y: 0.13, z: bz }); m.body.cone(0.035, 0.04, 6, 0x5d6f80, { x: bx, y: 0.18, z: bz });
    KIT.anime(m, 'canon' + k, KIT.canon(), (t, o) => o.makeRotationY(-p[2] + Math.PI / 2).setPosition(Math.cos(p[2]) * (R + 0.04 - Math.max(0, Math.sin(t * 0.4 + k * 1.3)) ** 10 * 0.02), 0.13, Math.sin(p[2]) * (R + 0.04))); });
  m.body.box(0.34, 0.1, 0.12, 0xddd3bc, { z: -0.14 }); m.body.roof(0.36, 0.14, 0.06, 0x5d6f80, { y: 0.1, z: -0.14 }); for (let k = 0; k < 5; k++) m.win.box(0.03, 0.035, 0.004, 0xffe2a8, { x: -0.13 + k * 0.065, y: 0.04, z: -0.078 }); // la caserne
  m.body.cyl(0.05, 0.055, 0.07, 8, 0xddd3bc, { x: 0.2, z: 0.1 }); m.body.cone(0.065, 0.06, 8, 0x5d6f80, { x: 0.2, y: 0.07, z: 0.1 }); KIT.tonneaux(m, -0.24, 0.1, 3); m.emitters.push({ x: -0.1, y: 0.2, z: -0.14, type: 'smoke', rate: 0.3 });
  KIT.anime(m, 'garnison', KIT.peloton(6), (t, o) => o.makeTranslation(Math.sin(t * 0.25) * 0.14, 0.02, 0.14)); KIT.drapeau(m, 0, 0.16, -0.14, roy, 0.2); m.height = 0.4; return m;
}
// la citadelle du niveau 3 : celle du moteur, avec ses dehors — une demi-lune devant chaque courtine, sa sentinelle, des lanternes au chemin couvert
function citadelle(ep, roy) {
  const m = REFAITS[ep].citadelle(makeRng('fort3'), 3, roy), c = 0xcfc4ac;
  for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 1.571 + 0.6283, x = Math.cos(a) * 0.68, z = Math.sin(a) * 0.68; if (k === 4) continue; // (pas devant la porte)
    for (const s of [-1, 1]) KIT.rempart(m, x, z, Math.cos(a + s * 0.2) * 0.56, Math.sin(a + s * 0.2) * 0.56, 0.09, c);
    m.body.cyl(0.02, 0.02, 0.04, 6, c, { x, y: 0.09, z }); m.body.cone(0.028, 0.03, 6, 0x5d6f80, { x, y: 0.13, z }); KIT.torche(m, x * 0.9, z * 0.9, 0.1);
    KIT.anime(m, 'guet' + k, KIT.soldat(), (t, o) => o.makeRotationY(Math.sin(t * 0.4 + k) * 1.2).setPosition(x * 0.9, 0.095, z * 0.9)); }
  KIT.tonneaux(m, -0.2, 0.2, 3); KIT.caisses?.(m, 0.2, 0.22); return m;
}
/** Pose le fort de niveau n dans murs (les pièces de web_engine y sont masquées, sauf son drapeau) ; rend la hauteur et le chemin de ronde. */
export function fortRefait(murs, n, roy, epoque, drap) {
  const ep = REFAITS[epoque] ? epoque : 'ancien', s = [0.6, 0.6, 0.62, 0.74][n] || 0.6, cz = -0.16;
  for (const c of murs.children) if (c !== drap) c.visible = false;
  const g = refait(`fort|${ep}|${n}|${roy}`, () => { KIT.style(ep); return n === 1 ? redoute(roy) : n === 2 ? fortCarre(roy) : citadelle(ep, roy); });
  g.scale.setScalar(0.1 * s); g.position.z = cz; murs.add(g); if (drap) drap.visible = false; // (le modèle porte ses drapeaux aux couleurs du royaume)
  const R = 0.5 * s * 0.94, ronde = [0, 1, 2, 3, 4].map(k => [Math.cos(-k * 1.2566 + 1.571) * R, cz + Math.sin(-k * 1.2566 + 1.571) * R]);
  return { H: (n === 1 ? 0.08 : 0.14) * s, ronde };
}

// ── Lignes électriques (modernes.js) : le poteau de bois du 15 kV et les pylônes en treillis, bras et isolateurs à la hauteur des câbles.
/** Dessine dans le lot le support d'une ligne de kv kilovolts en (x, y, z), bras selon x ; s : l'échelle de sa tension. Rend vrai. */
export function pyloneRefait(L, x, y, z, ry, kv, s) {
  const H = 0.84 * s, W = 0.33 * s; // hauteur des câbles, demi-écartement
  dansLot(L, g => {
    if (kv === 15) { g.cyl(0.012, 0.016, H + 0.02, 6, 0x7a5a3a); g.box(W * 2 + 0.04, 0.014, 0.014, 0x6a4a2e, { y: H - 0.03 }); for (const k of [-1, 0, 1]) g.cyl(0.006, 0.008, 0.022, 6, 0xdfe6ea, { x: k * W, y: H - 0.016 }); g.box(0.004, 0.2, 0.004, 0x6a4a2e, { x: 0.05, y: H - 0.2, rz: 0.5 }); return; }
    const c = 0x8e98a4, b = 0.085 * s + 0.03, n = 5;
    for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.seg([a * b, 0, d * b], [a * 0.016, H + 0.1 * s, d * 0.016], 0.006, c);
    for (let k = 0; k < n; k++) { const u0 = k / n, u1 = (k + 1) / n, r0 = b + (0.016 - b) * u0, r1 = b + (0.016 - b) * u1, y0 = (H + 0.1 * s) * u0, y1 = (H + 0.1 * s) * u1;
      for (const [a, d, e, f] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { g.seg([a * r0, y0, d * r0], [e * r1, y1, f * r1], 0.0035, c); g.seg([a * r1, y1, d * r1], [e * r1, y1, f * r1], 0.003, c); } }
    for (const [yy, w] of kv === 63 ? [[H, W]] : [[H, W], [H - 0.18 * s, kv === 400 ? W * 1.25 : W * 0.62]]) { g.truss([-w, yy, 0], [w, yy, 0], 0.03 * s + 0.008, c, 0.003); for (const k of [-1, 1]) { g.cyl(0.005, 0.007, 0.05 * s + 0.01, 6, 0xdfe6ea, { x: k * w, y: yy - 0.05 * s - 0.01 }); } }
    g.cone(0.014, 0.06 * s, 4, c, { y: H + 0.1 * s }); g.box(0.012, 0.012, 0.012, 0xd8433a, { y: H + 0.1 * s + 0.06 * s });
    for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(0.03, 0.012, 0.03, 0xc9c3b8, { x: a * b, z: d * b });
  }, x, z, ry, y);
  return true;
}

// ── Aides de dessin de modernes.js appelées par d'autres modules et par les jeux (en unités de 10 par case).
/** Un oiseau en vol en (x, y, z) du lot : corps fuselé, deux ailes en V, queue. */
export function oiseauRefait(P, x, y, z, ry, col) { dansLot(P, g => { g.box(0.012, 0.01, 0.04, col); for (const c of [-1, 1]) g.box(0.045, 0.004, 0.02, col, { x: c * 0.024, y: 0.008, rz: c * 0.4 }); g.box(0.008, 0.003, 0.016, col, { z: -0.026 }); g.cone(0.004, 0.012, 4, 0xf2b033, { z: 0.024, rx: Math.PI / 2 }); }, x, z, ry, y); }
/** Un arbre de rue : tronc, houppier en trois boules de deux verts. */
export function arbreRefait(L, x, z, s = 1) { dansLot(L, g => { g.cyl(0.02 * s, 0.028 * s, 0.13 * s, 5, 0x7a5236); g.ball(0.1 * s, 0x7fb23c, { y: 0.2 * s }, 1); g.ball(0.07 * s, 0x6c9c3a, { x: 0.06 * s, y: 0.15 * s, z: 0.03 * s }, 0); g.ball(0.06 * s, 0xa4c23f, { x: -0.05 * s, y: 0.17 * s, z: -0.04 * s }, 0); }, x, z); }
/** Un tas de déchets qui déborde de la décharge : butte, sacs noués, carton, pneu. */
export function tasRefait(L, x, z, ry, i) {
  const S = [0x2f2c2a, 0x5c7184, 0xe9e3d3, 0xd9573b, 0x3f7fb5, 0xf2c94c];
  dansLot(L, g => { g.ball(0.12, i % 3 ? 0x8a6f4a : 0x7a7466, { y: 0.01, sy: 0.4, sz: 0.85 }, 1); for (let k = 0; k < 4; k++) { const a = k * 1.7 + i, r = 0.04 + (k % 2) * 0.05; g.ball(0.03, S[(i + k) % 6], { x: Math.cos(a) * r, y: 0.05 + (k % 2) * 0.02, z: Math.sin(a) * r, sy: 0.8 }, 0); g.cone(0.008, 0.016, 4, S[(i + k) % 6], { x: Math.cos(a) * r, y: 0.07 + (k % 2) * 0.02, z: Math.sin(a) * r }); }
    g.box(0.05, 0.035, 0.04, 0xc9a06a, { x: -0.07, y: 0.03, ry: 0.5 }); g.add(new THREE.TorusGeometry(0.022, 0.009, 5, 10).rotateX(1.3), 0x2a2622, { x: 0.08, y: 0.03, z: 0.05 }); }, x, z, ry);
}
/** La grue posée sur un modèle en travaux : mât en treillis et lest dans le lot, flèche et charge en pièce qui tourne. */
export function grueRefaite(G, eg) {
  const J = 0xf2b033;
  dansLot(G, g => { g.box(0.12, 0.03, 0.12, 0x8d96a0); g.truss([0, 0.03, 0], [0, 0.9, 0], 0.05, J, 0.004); g.box(0.05, 0.045, 0.05, 0xf2f0ea, { x: 0.045, y: 0.84 }); }, -6, -5.6);
  eg.pieces.push({ dessin: P => dansLot(P, g => { g.truss([-0.22, 0, 0], [0.62, 0, 0], 0.04, J, 0.0035); g.box(0.1, 0.06, 0.06, 0x8d96a0, { x: -0.2, y: -0.07 }); g.seg([0, 0.14, 0], [0.5, 0.02, 0], 0.002, 0x3d3a44); g.seg([0, 0.14, 0], [-0.2, 0.02, 0], 0.002, 0x3d3a44); g.box(0.012, 0.14, 0.012, J); g.seg([0.42, 0, 0], [0.42, -0.34, 0], 0.0015, 0x3d3a44); g.box(0.07, 0.03, 0.05, 0xc9a06a, { x: 0.42, y: -0.38 }); }), pos: [-6, 9.3, -5.6], a: 'oscille', axe: 'y', amp: 1.1, v: 0.35, ph: 0 });
}

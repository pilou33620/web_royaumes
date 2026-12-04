// Les gens, les bêtes, les attelages, les barques, les bivouacs et les chantiers que vie.js, animations.js, chantiers.js et faune.js
// dessinent : la géométrie du moteur (Geo, figurines et montures du KIT) dans les
// conventions de ces modules : unités de 10 par case, un personnage ≈ 2,4 de haut, tout ce qui marche tourné vers +x. Leur logique
// (trajets, horaires, météo, animation) reste dans ces modules ; ici, seulement les formes.
// (Ce fichier n'importe que le moteur : il se charge aussi dans Node, pour vérifier chaque fabrique.)
import * as THREE from '../three/three.module.js';
import { Geo, geoDe } from '../engine/models.js';
import { KIT } from '../engine/Empire.js';

const QT = Math.PI / 2, PEAU = 0xf0c8a0, BOIS = 0x8a5a3a, BRUN = 0x5b3a1e, FER = 0x4a4654, ACIER = 0xb8bcc6, PAILLE = 0xd9b45a, TOILE = 0xe8e2d0, BLANC = 0xf6f2ea, NOIR = 0x2a2622, ROUGE = 0xc8102e, PIERRE = 0x9a9488;

// ── Aides
/** Une géométrie du moteur dessinée par dessin(g), tournée de ry et posée en (x, y, z) dans un lot de web_engine (déjà dans ses unités). */
const pose = (L, dessin, x = 0, y = 0, z = 0, ry = 0) => { const g = geoDe(dessin); if (ry) g.rotateY(ry); L.g.push(g.translate(x, y, z)); };
/** Les boîtes d'un sujet posé en (x, z) : b(largeur, hauteur, profondeur, couleur, lx, bas, lz, extra). */
const boites = (g, x = 0, z = 0) => (w, h, d, c, lx = 0, ly = 0, lz = 0, e) => g.box(w, h, d, c, { x: x + lx, y: ly, z: z + lz, ...e });
const pattes = (b, dx, dz, h, w, c) => { for (const a of [-1, 1]) for (const s of [-1, 1]) b(w, h, w, c, a * dx, 0, s * dz); };
/** Ce que dessine f, soulevé de dy (un pêcheur dans sa barque : les figurines du KIT se posent au sol). */
const leve = (g, dy, f) => { const G = new Geo(); f(G); for (let i = 1; i < G.pos.length; i += 3) G.pos[i] += dy; g.merge(G); };
/** Une roue d'axe z, centrée en (x, y, z), avec son moyeu. */
const roue = (g, x, y, z, r, c = NOIR, e = 0.1) => { g.cyl(r, r, e, 10, c, { x, y, z: z - e / 2, rx: QT }); g.cyl(r * 0.3, r * 0.3, e + 0.08, 6, 0x8a6a42, { x, y, z: z - e / 2 - 0.04, rx: QT }); };

// ── Les gens : la figurine du moteur en civil (k = 52 : 2,4 de haut), tournée vers +x
/** o : habit, bas, coiffe et coiffeC (voir KIT.figurine ; en plus 'haut' : le haut-de-forme), paille (chapeau à larges bords : vrai pour la paille, ou sa couleur), tablier (sa couleur). */
function gens(g, o = {}, x = 0, z = 0, k = 52, ry = QT) {
  const pc = o.paille === true ? PAILLE : o.paille;
  KIT.figurine(g, x, z, { bas: 0x5a4632, buffle: false, arme: null, coiffe: 'nu', coiffeC: 0x4a3322, ...o, ...(pc ? { coiffe: 'plat', coiffeC: pc } : null) }, k, ry);
  if (pc) g.cyl(0.0105 * k, 0.0105 * k, 0.002 * k, 8, pc, { x, y: 0.0425 * k, z });
  if (o.coiffe === 'haut') { const c = o.coiffeC ?? 0x1f1f24; g.cyl(0.0096 * k, 0.0096 * k, 0.0015 * k, 10, c, { x, y: 0.0425 * k, z }); g.cyl(0.0056 * k, 0.006 * k, 0.012 * k, 10, c, { x, y: 0.044 * k, z }); }
  if (o.tablier) g.box(0.011 * k, 0.017 * k, 0.002 * k, o.tablier, { x: x + Math.sin(ry) * 0.0048 * k, y: 0.008 * k, z: z + Math.cos(ry) * 0.0048 * k, ry });
}
/** Une femme en jupe longue et coiffe blanche (k = 46 : 2,2 de haut). */
function dame(g, jupe, haut = TOILE, x = 0, z = 0, k = 46, ry = QT) {
  g.cone(0.0125 * k, 0.027 * k, 8, jupe, { x, z }); g.box(0.012 * k, 0.014 * k, 0.008 * k, haut, { x, y: 0.02 * k, z, ry });
  g.box(0.008 * k, 0.012 * k, 0.002 * k, BLANC, { x: x + Math.sin(ry) * 0.0075 * k, y: 0.004 * k, z: z + Math.cos(ry) * 0.0075 * k, ry });   // tablier
  g.ball(0.0072 * k, PEAU, { x, y: 0.0395 * k, z }); g.ball(0.0068 * k, BLANC, { x, y: 0.0445 * k, z, sy: 0.6 });
}

// ── Les bêtes (tête vers +x, posées au sol)
function vache(g, x = 0, z = 0, { robe = BLANC, tache = 0x2f2c2a, pis = true } = {}) {
  const b = boites(g, x, z);
  b(1.6, 0.75, 0.7, robe, 0, 0.5); b(0.5, 0.45, 0.44, robe, 0.98, 0.95); b(0.2, 0.24, 0.36, 0xe8b8a8, 1.3, 0.95);
  if (tache) { b(0.6, 0.5, 0.73, tache, -0.3, 0.76); b(0.34, 0.3, 0.73, tache, 0.42, 0.52); }
  for (const s of [-1, 1]) { b(0.06, 0.2, 0.06, 0xe8dcc0, 0.9, 1.38, s * 0.2, { rx: s * 0.4 }); b(0.08, 0.1, 0.16, robe, 0.8, 1.26, s * 0.28); }
  if (pis) b(0.3, 0.14, 0.3, 0xe8a0a0, -0.35, 0.38);
  pattes(b, 0.58, 0.22, 0.5, 0.17, tache ? 0xe8e2d6 : robe); b(0.07, 0.6, 0.07, tache || robe, -0.82, 0.62, 0, { rz: 0.15 });
}
function cochon(g, x = 0, z = 0, c = 0xe8a0a0) {
  const b = boites(g, x, z);
  g.ball(0.5, c, { x, y: 0.72, z, sx: 1.5, sy: 0.85, sz: 0.75 }, 1); b(0.4, 0.4, 0.4, c, 0.78, 0.6); b(0.14, 0.2, 0.24, 0xd98a8a, 1.02, 0.62);
  for (const s of [-1, 1]) b(0.1, 0.14, 0.1, 0xd98a8a, 0.74, 0.98, s * 0.16); pattes(b, 0.42, 0.18, 0.34, 0.14, c); b(0.06, 0.2, 0.06, c, -0.78, 0.8, 0, { rz: 0.8 });
}
function mouton(g, x = 0, z = 0) {
  const b = boites(g, x, z);
  g.ball(0.5, 0xf4f2ea, { x, y: 0.75, z, sx: 1.25, sy: 0.82, sz: 0.85 }, 1); g.ball(0.24, 0xf4f2ea, { x: x + 0.5, y: 1.02, z }, 0);
  b(0.34, 0.32, 0.3, 0x2b2b2b, 0.74, 0.7); for (const s of [-1, 1]) b(0.08, 0.08, 0.14, 0x2b2b2b, 0.66, 0.96, s * 0.2);
  pattes(b, 0.33, 0.18, 0.45, 0.11, 0x2b2b2b);
}
function chien(g, x = 0, z = 0, c = 0x6b4a2a, sombre = 0x4a3220) {
  const b = boites(g, x, z);
  b(0.8, 0.3, 0.28, c, 0, 0.36); b(0.3, 0.28, 0.26, c, 0.5, 0.56); b(0.16, 0.12, 0.14, sombre, 0.72, 0.56);
  for (const s of [-1, 1]) b(0.06, 0.14, 0.08, sombre, 0.44, 0.82, s * 0.1);
  b(0.07, 0.34, 0.07, c, -0.4, 0.52, 0, { rz: 0.7 }); pattes(b, 0.28, 0.1, 0.38, 0.08, sombre);
}
function poule(g, x = 0, z = 0, c = 0xf4f1ea) {
  const b = boites(g, x, z);
  g.ball(0.26, c, { x, y: 0.42, z, sx: 1.2 }, 1); g.ball(0.13, c, { x: x + 0.3, y: 0.72, z }, 0);
  b(0.1, 0.1, 0.05, 0xd9322a, 0.3, 0.82); b(0.12, 0.05, 0.06, 0xf2b33d, 0.44, 0.68); b(0.12, 0.26, 0.2, 0xe8e2d6, -0.3, 0.46, 0, { rz: 0.5 });
  for (const s of [-1, 1]) b(0.05, 0.2, 0.05, 0xf2b33d, 0, 0, s * 0.08);
}
function cervide(g, bois = false, x = 0, z = 0) {
  const b = boites(g, x, z), R = 0x9a6a3a;
  b(1.3, 0.55, 0.45, R, 0, 0.78); b(1, 0.1, 0.4, 0xe8dcc8, 0, 0.72); b(0.28, 0.66, 0.26, R, 0.56, 1.14, 0, { rz: -0.3 }); b(0.5, 0.28, 0.26, 0x8a5c32, 0.86, 1.66); b(0.1, 0.1, 0.16, NOIR, 1.12, 1.7);
  for (const s of [-1, 1]) b(0.1, 0.2, 0.08, 0x6b4a2a, 0.7, 1.92, s * 0.13, { rx: s * 0.3 });
  b(0.12, 0.16, 0.14, BLANC, -0.7, 1.12); pattes(b, 0.45, 0.14, 0.8, 0.12, 0x6b4a2a);
  if (bois) for (const s of [-1, 1]) { const p = (lx, y, lz) => [x + lx, y, z + s * lz]; g.seg(p(0.68, 1.92, 0.1), p(0.56, 2.5, 0.26), 0.035, 0x5a4630); g.seg(p(0.6, 2.3, 0.2), p(0.84, 2.5, 0.3), 0.03, 0x5a4630); g.seg(p(0.56, 2.5, 0.26), p(0.4, 2.72, 0.2), 0.03, 0x5a4630); }
}
function sanglier(g, x = 0, z = 0) {
  const b = boites(g, x, z);
  b(1.3, 0.7, 0.62, 0x4a3a30, 0, 0.4); b(1, 0.14, 0.22, 0x2e241e, 0, 1.08); b(0.5, 0.46, 0.46, 0x3e3029, 0.82, 0.45); b(0.2, 0.22, 0.26, 0x8a6a5a, 1.14, 0.47);
  for (const s of [-1, 1]) { b(0.06, 0.16, 0.05, BLANC, 1.1, 0.5, s * 0.15); b(0.08, 0.14, 0.1, 0x2e241e, 0.7, 0.9, s * 0.18); }
  pattes(b, 0.42, 0.18, 0.42, 0.15, 0x2e241e); b(0.05, 0.22, 0.05, 0x2e241e, -0.66, 0.8, 0, { rz: 0.5 });
}
function renard(g, x = 0, z = 0) {
  const b = boites(g, x, z), R = 0xd9622b;
  b(1, 0.38, 0.32, R, 0, 0.47); b(0.8, 0.08, 0.28, BLANC, 0, 0.43); b(0.38, 0.32, 0.3, R, 0.6, 0.66); b(0.2, 0.13, 0.15, BLANC, 0.85, 0.67); b(0.06, 0.06, 0.08, NOIR, 0.96, 0.72);
  for (const s of [-1, 1]) b(0.08, 0.2, 0.08, NOIR, 0.62, 0.96, s * 0.09);
  b(0.7, 0.22, 0.22, R, -0.8, 0.65); b(0.2, 0.24, 0.24, BLANC, -1.22, 0.64); pattes(b, 0.32, 0.1, 0.46, 0.08, NOIR);
}
function corbeau(g) {
  const b = boites(g), C = 0x1f1f24;
  b(0.6, 0.25, 0.25, C, 0, 0.12); b(0.2, 0.2, 0.2, C, 0.35, 0.28); b(0.16, 0.05, 0.06, 0x4a4a4a, 0.5, 0.33); b(0.32, 0.05, 0.2, C, -0.4, 0.28, 0, { rz: -0.2 });
  for (const s of [-1, 1]) b(0.03, 0.12, 0.03, 0x4a4a4a, 0, 0, s * 0.06);
}
/** Un oiseau en vol, centré sur son corps (y = 0), long de L, ailes selon z (le roulis de l'acteur les fait battre). */
function volatile(g, L, corps, aile, bec = 0xf2b33d) {
  const b = boites(g), h = L * 0.2;
  b(L, h, L * 0.25, corps, 0, -h / 2); b(L * 0.28, h, L * 0.2, corps, L * 0.6, -h * 0.25); b(L * 0.17, h * 0.3, L * 0.07, bec, L * 0.8, 0); b(L * 0.33, h * 0.25, L * 0.33, aile, -L * 0.63, 0);
  b(L * 0.47, h * 0.22, L * 0.9, aile, 0.03 * L, 0); for (const s of [-1, 1]) b(L * 0.33, h * 0.18, L * 0.34, aile, -0.04 * L, 0, s * L * 0.58);
}
function papillon(g, c) {
  const b = boites(g);
  b(0.36, 0.07, 0.08, 0x3a2a20, 0, -0.035);
  for (const s of [-1, 1]) { b(0.3, 0.03, 0.42, c, 0.08, 0, s * 0.25); b(0.22, 0.03, 0.3, c, -0.14, 0, s * 0.19); b(0.1, 0.035, 0.1, 0x3a2a20, 0.1, 0, s * 0.32); }
}

// ── Les attelages et ce qui roule
/** Une charrette à deux roues centrée en x, timon vers +x ; charge : la couleur de son chargement (null : vide). */
function charrette(g, x = 0, charge = 0xe3c75b) {
  const b = boites(g, x, 0);
  b(1.75, 0.1, 1.02, 0x9a6a3a, 0, 0.62); for (const s of [-1, 1]) { b(1.75, 0.34, 0.07, 0x7a4f2a, 0, 0.72, s * 0.48); for (const k of [-0.6, 0, 0.6]) b(0.07, 0.42, 0.09, BRUN, k, 0.7, s * 0.49); roue(g, x, 0.45, s * 0.62, 0.45); }
  b(0.07, 0.34, 1.02, 0x7a4f2a, -0.84, 0.72);
  if (charge != null) { g.ball(0.5, charge, { x, y: 1.05, z: 0, sx: 1.4, sy: 0.7, sz: 0.85 }, 1); g.ball(0.3, charge, { x: x - 0.3, y: 1.3, z: 0.1, sy: 0.7 }, 0); }
  for (const s of [-1, 1]) g.seg([x + 0.85, 0.68, s * 0.3], [x + 2.2, 0.9, s * 0.3], 0.035, BRUN);
}
/** La charrette des routes : un cheval dans les brancards (hors tout comme le « char » de web_power : de −1,3 à 2,4). */
function char(g, charge) { charrette(g, -0.4, charge); KIT.monture(g, 1.3, 0, 0x6b4226, 30, QT, 0x3a2a20); }
/** Le chariot à bœuf (antiques.js) : la caisse en 0, le bœuf devant. */
function chariotBoeuf(g, charge) { charrette(g, 0, charge); vache(g, 2.5, 0, { robe: 0x8a5a3a, tache: null, pis: false }); g.box(0.1, 0.1, 0.8, 0xe8dcc0, { x: 3.35, y: 1.38 }); }
function carrosse(g, c = 0x2a3a5a) {
  const b = boites(g);
  b(1.8, 1.2, 1.15, c, 0, 0.75); b(1.9, 0.14, 1.25, 0xe0b23a, 0, 1.95); b(1.5, 0.12, 0.9, c, 0, 2.09); b(0.7, 0.5, 1.17, 0xd9e8f2, 0.2, 1.3); b(0.5, 1.0, 1.17, 0x1f1f24, -0.5, 0.8);   // vitres, portières
  b(0.5, 0.3, 0.9, 0x3a2a20, 1.1, 1.1); for (const s of [-1, 1]) { roue(g, -0.6, 0.5, s * 0.66, 0.5, BRUN); roue(g, 0.7, 0.38, s * 0.66, 0.38, BRUN); g.seg([1.1, 0.7, s * 0.3], [2.4, 0.95, s * 0.3], 0.035, BRUN); }
  leve(g, 1.35, G => gens(G, { habit: 0x3a2a20, coiffe: 'tricorne', coiffeC: 0x1f1f24 }, 1.05, 0, 30));   // le cocher
  KIT.monture(g, 2.4, 0, 0x2f2c2a, 40, QT, c);
}
function wagonnet(g, minerai = 0x6a5a4a, x = 0) {
  const b = boites(g, x, 0);
  b(1.3, 0.62, 0.86, 0x6b4a2b, 0, 0.26); for (const k of [-0.5, 0.5]) b(0.07, 0.66, 0.9, FER, k, 0.26); b(1.2, 0.06, 0.76, minerai, 0, 0.88);
  for (const [dx, dz, r] of [[-0.3, 0.1, 0.24], [0.2, -0.1, 0.28], [0.35, 0.2, 0.18]]) g.ball(r, minerai, { x: x + dx, y: 0.94, z: dz, sy: 0.7 }, 0);
  for (const dx of [-0.42, 0.42]) for (const s of [-1, 1]) roue(g, x + dx, 0.22, s * 0.42, 0.22, FER, 0.08);
}
function loco(g) {
  const b = boites(g), N = 0x2b2b30;
  b(3.4, 0.3, 1, 0x3a3a40, -0.1, 0.4); g.cyl(0.5, 0.5, 2.2, 12, N, { x: -0.7, y: 1.25, rz: -QT }); for (const x of [-0.26, 0.94]) g.cyl(0.53, 0.53, 0.12, 12, 0xb8322a, { x, y: 1.25, rz: -QT });
  b(1, 1.4, 1.15, 0x8a2a24, -1.15, 0.7); b(1.3, 0.12, 1.35, N, -1.15, 2.1); b(0.5, 0.4, 1.17, 0xf2d27a, -1.15, 1.45);
  g.cyl(0.16, 0.16, 0.45, 8, N, { x: 1.1, y: 1.7 }); g.cyl(0.3, 0.18, 0.35, 8, N, { x: 1.1, y: 2.1 }); g.ball(0.22, 0xc9a24a, { x: 0.2, y: 1.8 }, 1); g.ball(0.12, 0xf2d27a, { x: 1.52, y: 1.25 }, 0);
  g.cone(0.45, 0.6, 4, 0xb8322a, { x: 1.5, y: 0.5, rz: -QT });
  for (const s of [-1, 1]) { roue(g, -1.1, 0.42, s * 0.55, 0.42, N); roue(g, 0.1, 0.42, s * 0.55, 0.42, N); roue(g, 1, 0.3, s * 0.55, 0.3, N); b(1.4, 0.07, 0.05, ACIER, -0.5, 0.38, s * 0.64); }
}
function wagon(g) {
  const b = boites(g);
  b(2.4, 0.25, 1, 0x3a3a40, 0, 0.38); b(2.2, 0.8, 1.1, 0x6b4a2a, 0, 0.55); for (const k of [-0.6, 0, 0.6]) b(0.07, 0.8, 1.14, BRUN, k, 0.55); b(2, 0.12, 0.95, 0x2b2b2b, 0, 1.33);
  for (const [dx, dz] of [[-0.6, 0.1], [0, -0.15], [0.55, 0.12]]) g.ball(0.3, 0x2b2b2b, { x: dx, y: 1.42, z: dz, sy: 0.6 }, 0);
  for (const dx of [-0.7, 0.7]) for (const s of [-1, 1]) roue(g, dx, 0.35, s * 0.55, 0.35, 0x2b2b30);
}
/** Le petit train de la gare (animations.js) : la locomotive en tête (vers +x), deux voitures derrière, jusqu'à −7,8. */
function train(g) {
  loco(g); const b = boites(g);
  for (const [x, c] of [[-4, 0x6a2a2a], [-6.6, 0x2f4f6a]]) {
    b(2.4, 0.25, 1, 0x3a3a40, x, 0.38); b(2.4, 1.1, 1.1, c, x, 0.6); b(2.5, 0.12, 1.2, 0x2b2b30, x, 1.7); b(1.9, 0.36, 1.12, 0xf2d27a, x, 1.15); b(0.3, 0.1, 0.3, FER, x + 1.3, 0.5);
    for (const dx of [-0.7, 0.7]) for (const s of [-1, 1]) roue(g, x + dx, 0.32, s * 0.55, 0.32, 0x2b2b30);
  }
}

// ── Sur l'eau
/** Une coque de bois longue de L, proue en pointe vers +x. */
function coque(g, L, l, h, c = 0x8a5a34) {
  const b = boites(g);
  b(L * 0.72, h, l, c, -L * 0.1, 0); b(l * 0.7, h, l * 0.7, c, L * 0.26, 0, 0, { ry: QT / 2 }); b(L * 0.08, h * 1.2, l * 0.85, c, -L * 0.48, 0);
  for (const s of [-1, 1]) b(L * 0.74, h * 0.22, l * 0.09, 0x6b4426, -L * 0.1, h, s * l * 0.46); b(L * 0.68, 0.02, l * 0.8, 0x6b4426, -L * 0.1, h);
}
function bateau(g) {
  const b = boites(g);
  coque(g, 3.3, 1.2, 0.62); b(1.9, 0.05, 0.9, 0xb08a5a, -0.3, 0.64); b(0.7, 0.3, 0.6, 0x7a4f2a, -1, 0.66);
  g.cyl(0.07, 0.09, 3.3, 6, BRUN, { x: 0.1, y: 0.5 }); b(0.08, 0.08, 1.7, BRUN, 0.1, 3.35); b(0.06, 2, 1.5, BLANC, 0.2, 1.35); b(0.06, 1.4, 1.1, BLANC, 0.3, 1.65); b(0.4, 0.14, 0.03, ROUGE, -0.12, 3.62);
  g.seg([0.1, 3.7, 0], [1.25, 0.7, 0], 0.012, TOILE); g.seg([0.1, 3.7, 0], [-1.5, 0.7, 0], 0.012, TOILE);   // étais
}
function barque(g) {
  coque(g, 3.1, 1.1, 0.45); const b = boites(g);
  for (const k of [-0.9, 0.3]) b(0.2, 0.06, 0.94, 0xb08a5a, k, 0.42);
  leve(g, 0.45, G => gens(G, { habit: 0x4a6a8a, paille: true }, -0.6, 0));
  g.seg([-0.35, 1.5, 0.2], [1.6, 2.5, 0.5], 0.03, BRUN); g.seg([1.6, 2.5, 0.5], [1.6, 0.15, 0.5], 0.012, TOILE); g.ball(0.07, ROUGE, { x: 1.6, y: 0.12, z: 0.5 }, 0);   // la ligne et son bouchon
  b(0.5, 0.3, 0.4, 0xb08a3e, 0.6, 0.47, -0.2);   // le panier
}
function poissonG(g, col = 0x9ab8c8) {
  g.ball(0.3, col, { sx: 2, sy: 0.6, sz: 0.5 }, 1); g.cone(0.24, 0.36, 4, col, { x: -0.92, rz: -QT, sz: 0.25 }); g.box(0.26, 0.12, 0.04, col, { x: -0.05, y: 0.15 }); g.ball(0.035, NOIR, { x: 0.42, y: 0.04, z: 0.1 }, 0);
}

// ── Bivouacs
/** Une tente de toile (faîtage selon z, ouverture vers +z) : w de large, d de long, h de haut. */
function tente(g, x = 0, z = 0, toile = 0xeee6d2, w = 2.4, d = 2.8, h = 1.9) {
  g.roof(d, w, h, toile, { x, z, ry: QT }); g.box(w * 0.2, h * 0.5, 0.05, 0x3a3024, { x, z: z + d / 2 });
  for (const s of [-1, 1]) { g.box(0.08, h + 0.25, 0.08, BRUN, { x, z: z + s * (d / 2 + 0.03) }); for (const k of [-1, 1]) g.seg([x + k * w / 2, 0.1, z + s * d * 0.3], [x + k * (w / 2 + 0.4), 0, z + s * d * 0.3], 0.02, TOILE); }
}
/** Le foyer d'un feu de camp : cercle de pierres, bûches croisées, braises (la flamme et la fumée restent animées par le module). */
function foyer(g, x = 0, z = 0, s = 1) {
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.ball(0.2 * s, k % 2 ? PIERRE : 0x827c72, { x: x + Math.cos(a) * 0.7 * s, y: 0.12, z: z + Math.sin(a) * 0.7 * s, sy: 0.75 }, 0); }
  g.cyl(0.5 * s, 0.55 * s, 0.06, 8, 0x3a3024, { x, z }); g.cyl(0.25 * s, 0.3 * s, 0.05, 6, 0xd96a2a, { x, y: 0.06, z });
  for (let k = 0; k < 3; k++) g.box(1.1 * s, 0.14, 0.14, BRUN, { x, y: 0.08, z, ry: k * 1.05, rz: 0.12 });
}
/** Trois fusils en faisceau, hauts de h. */
function faisceau(g, x = 0, z = 0, h = 2.2) {
  for (const a of [0, 2.1, 4.2]) { const c = Math.cos(a), s = Math.sin(a); g.seg([x + c * 0.4, 0, z + s * 0.4], [x - c * 0.06, h * 0.8, z - s * 0.06], 0.045, BRUN); g.seg([x - c * 0.06, h * 0.8, z - s * 0.06], [x - c * 0.12, h, z - s * 0.12], 0.018, ACIER); }
}
/** Une marmite pendue à son trépied au-dessus des braises (le fond à y). */
function marmite(g, x = 0, z = 0, y = 1.05) {
  for (const a of [0, 2.1, 4.2]) g.seg([x + Math.cos(a) * 0.75, 0.2, z + Math.sin(a) * 0.75], [x, y + 1.1, z], 0.04, BRUN);
  g.seg([x, y + 1.1, z], [x, y + 0.5, z], 0.015, FER); g.cyl(0.45, 0.35, 0.5, 10, 0x3a3a3a, { x, y, z }); g.cyl(0.48, 0.48, 0.05, 10, FER, { x, y: y + 0.47, z }); g.cyl(0.4, 0.4, 0.03, 10, 0xc9a06a, { x, y: y + 0.5, z });
}
/** Une caisse de tambour posée au sol (la table des joueurs de cartes), aux couleurs du royaume. */
function caisseTambour(g, x, y, z, roy) {
  g.cyl(0.45, 0.45, 0.6, 10, roy, { x, y, z }); for (const dy of [0, 0.54]) g.cyl(0.47, 0.47, 0.06, 10, 0xe0b23a, { x, y: y + dy, z }); g.cyl(0.42, 0.42, 0.02, 10, BLANC, { x, y: y + 0.6, z });
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.seg([x + Math.cos(a) * 0.46, y + 0.04, z + Math.sin(a) * 0.46], [x + Math.cos(a + 0.5) * 0.46, y + 0.56, z + Math.sin(a + 0.5) * 0.46], 0.012, BLANC); }
}

// ── Chantiers
/** Les poteaux, planchers, garde-corps, croix de contreventement et échelle d'un échafaudage (emprise w × d, hauteur h) : bois ou tubes d'acier.
 *  Les planchers sont où le module fait marcher ses ouvriers : devant (z = d/2 + 0,25) et à droite (x = w/2 + 0,25). */
function echafaudage(g, w, d, h, etages, ancien) {
  const c = ancien ? 0x8a6a42 : 0x9aa3ad, r = ancien ? 0.07 : 0.045, PL = 0xb08a58, X = w / 2, Z = d / 2;
  const poteau = (x, z) => ancien ? g.cyl(r, r * 1.2, h + 0.3, 6, c, { x, z }) : g.box(r * 2, h + 0.3, r * 2, c, { x, z });
  for (const [x, z] of [[-X, -Z], [X, -Z], [-X, Z], [X, Z], [0, Z], [0, -Z], [-X, Z + 0.5], [0, Z + 0.5], [X + 0.5, Z + 0.5], [X + 0.5, 0], [X + 0.5, -Z]]) poteau(x, z);
  for (let e = 1; e <= etages; e++) {
    const y = Math.min(h, e * 1.6), y0 = Math.min(h, (e - 1) * 1.6);
    for (const k of [-0.16, 0, 0.16]) { g.box(w + 0.3, 0.06, 0.15, PL, { y: y - 0.04, z: Z + 0.25 + k }); g.box(0.15, 0.06, d + 0.3, PL, { x: X + 0.25 + k, y: y - 0.04 }); }
    g.seg([-X, y + 0.75, Z + 0.5], [X + 0.5, y + 0.75, Z + 0.5], r * 0.6, c); g.seg([X + 0.5, y + 0.75, Z + 0.5], [X + 0.5, y + 0.75, -Z], r * 0.6, c);   // garde-corps
    if (y - y0 > 0.5) { g.seg([-X, y0, Z + 0.5], [0, y, Z + 0.5], r * 0.5, c); g.seg([0, y0, Z + 0.5], [X + 0.5, y, Z + 0.5], r * 0.5, c); g.seg([X + 0.5, y0, 0], [X + 0.5, y, -Z], r * 0.5, c); }
  }
  for (const s of [-1, 1]) g.seg([-X - 0.2 + s * 0.2, 0, Z + 0.95], [-X + s * 0.2 - 0.2, Math.min(h, 1.6), Z + 0.55], 0.03, BOIS);   // l'échelle
  for (let k = 1; k < 5; k++) { const u = k / 5; g.box(0.4, 0.04, 0.04, BOIS, { x: -X - 0.2, y: Math.min(h, 1.6) * u, z: Z + 0.95 - 0.4 * u }); }
}
/** Les matériaux au pied : pierres de taille ou parpaings empilés en (x, z), rondins ou tubes couchés derrière (z + 1). */
function tasMateriaux(g, x, z, ancien) {
  const c = ancien ? 0xcdbb8e : 0xb5b0a4, c2 = ancien ? 0xbfae84 : 0xa39e92;
  for (let k = 0; k < 5; k++) g.box(0.38, 0.24, 0.42, k % 2 ? c2 : c, { x: x + (k < 3 ? (k - 1) * 0.4 : (k - 3.5) * 0.4), y: k < 3 ? 0 : 0.24, z: z + (k % 2) * 0.03, ry: 0.3 });
  g.box(1.3, 0.05, 1, BOIS, { x, y: -0.02, z, ry: 0.3 });
  for (const [dz, y] of [[-0.25, 0], [0.25, 0], [0, 0.4]]) g.cyl(0.22, 0.22, 1.6, 7, ancien ? 0x8a6a42 : 0x9aa3ad, { x: x - 0.7, y: y + 0.22, z: z + 1 + dz, rz: -QT, ry: 0.2 });
}
/** La chèvre de levage : trois perches liées en tête à la hauteur mat, la poulie, le treuil. */
function chevre(g, x, z, mat) {
  const tete = [x, mat * 1.05, z], B = 0x8a6a42;
  for (const a of [0, 2.1, 4.2]) g.seg([x + Math.cos(a) * 0.9, 0, z + Math.sin(a) * 0.9], tete, 0.06, B);
  g.seg([x + 0.9, 0, z], [x + Math.cos(2.1) * 0.9, 0, z + Math.sin(2.1) * 0.9], 0.04, B); g.cyl(0.14, 0.14, 0.5, 8, BRUN, { x: x + 0.2, y: 0.5, z: z + 0.15, rx: QT });   // treuil
  g.ball(0.12, TOILE, { x, y: mat * 1.05, z }, 0); g.box(0.16, 0.2, 0.08, FER, { x, y: mat * 1.05 - 0.3, z });
}
/** Ce que la chèvre lève : la corde (de 0 à −1,2) et une pierre de taille élinguée. */
function chargeLevee(g) {
  g.box(0.03, 1.2, 0.03, 0xc9b27a, { y: -1.2 }); g.box(0.55, 0.38, 0.5, 0xcdbb8e, { y: -1.58 });
  for (const s of [-1, 1]) g.seg([0, -1.15, 0], [s * 0.28, -1.2, 0], 0.012, 0xc9b27a); g.box(0.58, 0.04, 0.06, 0xc9b27a, { y: -1.4 });
}
/** Le mât en treillis de la grue jaune, sur son lest. */
function matGrue(g, x, z, mat) { g.box(1.5, 0.25, 1.5, 0x8d8996, { x, z }); g.truss([x, 0.25, z], [x, mat, z], 0.55, 0xf2c94c, 0.03); g.box(0.6, 0.12, 0.6, FER, { x, y: mat, z }); }
/** La flèche de la grue (pivot en 0) : treillis de −2 à 7, contrepoids, cabine, tirants, câble et palette en bout. */
function flecheGrue(g) {
  const J = 0xf2c94c;
  g.truss([-2, 0, 0], [7, 0, 0], 0.45, J, 0.028); g.box(1.3, 1, 1, 0x6b6f75, { x: -2.4, y: -0.9 }); g.box(0.7, 0.7, 0.6, BLANC, { x: 0.55, y: -0.8, z: 0.4 }); g.box(0.5, 0.3, 0.02, 0x9fdcea, { x: 0.55, y: -0.5, z: 0.71 });
  g.seg([0, 0.2, 0], [0, 1.5, 0], 0.07, J); g.seg([0, 1.5, 0], [5.5, 0.25, 0], 0.02, FER); g.seg([0, 1.5, 0], [-2.3, 0.25, 0], 0.02, FER);
  g.box(0.3, 0.14, 0.3, FER, { x: 5.5, y: -0.3 }); g.box(0.04, 2.3, 0.04, 0x3a3a3a, { x: 5.5, y: -2.55 }); g.box(0.9, 0.06, 0.7, BOIS, { x: 5.5, y: -2.95 }); g.box(0.8, 0.36, 0.6, 0xb5b0a4, { x: 5.5, y: -2.89 });
}
/** Un fourgon de police (l'avant vers +z), centré en (x, z). */
function fourgonG(g, x, z) {
  const b = boites(g, x, z);
  b(1.3, 1.15, 2.4, 0x2f4a7a, 0, 0.25); b(1.32, 0.12, 2.42, BLANC, 0, 0.7); b(1.2, 0.4, 0.9, 0xd9e8f2, 0, 0.95, 0.76); b(1.34, 0.3, 0.9, 0xd9e8f2, 0, 0.98, -0.3);
  for (const s of [-1, 1]) for (const dz of [-0.75, 0.75]) g.cyl(0.26, 0.26, 0.14, 10, NOIR, { x: x + s * 0.66 - 0.07, y: 0.26, z: z + dz, rz: -QT });
}

// ══ vie.js : la table des acteurs (noms et conventions de MODELES : cases de 10, tête vers +x) ; une entrée = une seule pièce sans
// couleur, que troupe() ajoute telle quelle à son lot (put() de toon.js réécrirait les couleurs par sommet).
const un = dessin => [[geoDe(dessin)]];
const paysan = (habit, f) => un(g => { gens(g, { habit, paille: true }); f?.(g, boites(g)); });
const femme = (jupe, haut) => un(g => dame(g, jupe, haut));
export const MODELES_VIE = {
  char: un(g => char(g, 0xe3c75b)), vache: un(g => vache(g)), biche: un(g => cervide(g)), cerf: un(g => cervide(g, true)), sanglier: un(g => sanglier(g)), renard: un(g => renard(g)),
  loco: un(loco), wagon: un(wagon), poule: un(g => poule(g)), mouton: un(g => mouton(g)), corbeau: un(corbeau), bateau: un(bateau), barque: un(barque), chien: un(g => chien(g)),
  oiseau: un(g => volatile(g, 1.5, 0xf4f1ea, 0xd9d6cf)), pigeon: un(g => volatile(g, 0.6, 0x9aa0a8, 0x8a9098, 0x4a4a4a)),
  paysan: paysan(0xe9e2d0), client: un(g => gens(g, { habit: 0x6a8aa4, coiffe: 'tricorne', coiffeC: 0x2a2622 })), danseur: un(g => gens(g, { habit: 0x3a6aa8, bas: BLANC, revers: ROUGE })),
  faucheur: paysan(0xd9cfb0, (g, b) => { g.seg([0.25, 1.0, 0.35], [1.3, 2.0, 0.35], 0.04, BOIS); g.seg([0.25, 1.0, 0.35], [-0.2, 0.55, 0.35], 0.04, BOIS); b(0.1, 0.04, 1, 0xd9d9d9, -0.2, 0.5, 0.85); }),
  semeur: paysan(0xc9d4e0, (g, b) => { b(0.34, 0.42, 0.4, 0xc9b27a, 0.28, 0.9, 0.4); g.seg([0.3, 1.3, 0.4], [-0.1, 1.6, -0.3], 0.02, 0xc9b27a); }),
  vendangeur: paysan(0xe0d0c0, g => { g.cyl(0.36, 0.26, 0.8, 8, 0x8a6a4a, { x: -0.45, y: 1.1 }); g.ball(0.3, 0x6a2a5a, { x: -0.45, y: 1.9, sy: 0.6 }, 1); }),
  charrue: un(g => { vache(g, 1.6, 0, { robe: 0x8a5a32, tache: null, pis: false }); g.seg([0.8, 0.75, 0], [-0.6, 0.5, 0], 0.06, BOIS); g.box(0.24, 0.5, 0.45, FER, { x: -0.6, rz: 0.4 }); for (const s of [-1, 1]) g.seg([-0.6, 0.5, 0], [-1.4, 1.25, s * 0.25], 0.04, BOIS); gens(g, { habit: 0xd9cfb0, paille: true }, -1.7); }),
  lavandiere: femme(0x4a6a9a), cliente: femme(0x8a4a7a, 0xf2e6c8), cliente2: femme(0x5a7a4a), danseuse: femme(0xd9322a, BLANC), danseuse2: femme(0xe0a020, BLANC),
  marchand: un(g => gens(g, { habit: 0xc0504a, paille: true, tablier: BLANC })),
  musicien: paysan(0x7a3a6a, (g, b) => { b(0.5, 0.12, 0.22, 0x8b5a2b, 0.3, 1.65, 0.25); b(0.3, 0.05, 0.06, BRUN, 0.65, 1.68, 0.25); g.seg([0.2, 1.75, -0.2], [0.55, 1.95, 0.4], 0.015, TOILE); }),
  enfant0: un(g => gens(g, { habit: 0xd9533a })), enfant1: un(g => gens(g, { habit: 0x3a8ad9, coiffeC: 0xc8a050 })), enfant2: un(g => gens(g, { habit: 0xe0c040, coiffeC: 0x8a5a2a })),
  forgeron: un(g => { gens(g, { habit: 0x4a3a30, tablier: 0x3a2a20 }); const b = boites(g); b(0.08, 0.7, 0.08, BRUN, 0.45, 1.65, 0.3); b(0.3, 0.2, 0.2, FER, 0.45, 2.3, 0.3); }),
  bucheron: paysan(0x8a3a2a, (g, b) => { g.seg([0.3, 1.05, 0.3], [0.95, 2.15, 0.3], 0.04, BRUN); b(0.1, 0.3, 0.3, ACIER, 0.98, 1.95, 0.3, { rz: -0.5 }); }),
  sapin: un(g => { g.cyl(0.3, 0.4, 1.4, 5, 0x7a5233); g.cone(1.9, 2.2, 7, 0x2f5a58, { y: 1.1 }); g.cone(1.5, 2, 7, 0x356a5c, { y: 2.3 }); g.cone(1, 1.9, 7, 0x2f5a58, { y: 3.4 }); }),
  meunier: un(g => { gens(g, { habit: 0xf0ebe0, coiffe: 'plat', coiffeC: BLANC, tablier: BLANC }); g.ball(0.36, TOILE, { x: -0.05, y: 2.75, sx: 1.1, sy: 0.75 }, 1); }),
  cavalier: un(g => KIT.cavalierF(g, 0, 0, { habit: 0x3a4a6a, bas: 0x2e2a26, coiffe: 'tricorne', buffle: false, arme: null, robe: 0x7a4a2a, selle: 0x2e2a26 }, 42, QT)),
  voyageur: un(g => { gens(g, { habit: 0x8a6a4a, coiffe: 'tricorne', coiffeC: 0x3a2a20 }); const b = boites(g); b(0.36, 0.5, 0.44, 0x7a5a3a, -0.4, 1.05); b(0.4, 0.14, 0.4, 0xb8322a, -0.4, 1.55); b(0.07, 2.2, 0.07, BRUN, 0.4, 0, 0.4); }),
  berger: un(g => { gens(g, { habit: 0x6a5a40, coiffe: 'capuche' }); const b = boites(g); b(0.07, 2.6, 0.07, BRUN, 0.4, 0, 0.4); b(0.3, 0.07, 0.07, BRUN, 0.5, 2.55, 0.4); b(0.07, 0.2, 0.07, BRUN, 0.62, 2.38, 0.4); }),
  wagonnet: un(g => { wagonnet(g); gens(g, { habit: 0x5a5a6a, coiffe: 'plat', coiffeC: 0x3a3a40 }, -1.3); }),
  allumeur: un(g => { gens(g, { habit: 0x3a3a4a, coiffe: 'plat', coiffeC: 0x1f1f24 }); const b = boites(g); b(0.06, 2.2, 0.06, BRUN, 0.38, 0.9, 0.3); b(0.14, 0.14, 0.14, 0xffd36a, 0.38, 3.05, 0.3); }),
  patineur: un(g => { gens(g, { habit: 0x7a3a3a, coiffe: 'plat', coiffeC: 0xd9533a }); const b = boites(g); b(0.3, 0.14, 0.72, 0xd9533a, 0, 1.6); b(0.12, 0.5, 0.12, 0xd9533a, -0.3, 1.15, 0.2); for (const s of [-1, 1]) b(0.5, 0.04, 0.05, ACIER, 0.05, -0.02, s * 0.16); }),
  ...Object.fromEntries([0xffd34d, 0xff8ad8, 0x9fd0ff, 0xffffff].map((c, i) => [`papillon${i}`, un(g => papillon(g, c))])),
};
/** Le bivouac d'une armée de la carte (repère de l'armée, cases de 10) : quatre tentes dont deux à sa couleur, le foyer en (1,6 ; 1,6) où
 *  vie.js pose sa flamme, le faisceau de fusils, la marmite, une sentinelle face à +z. */
export function bivouacVie(roy) {
  return geoDe(g => {
    [[-3, -2, roy], [0.2, -3.4, 0xe9e2d0], [3.2, -2, roy], [-2.6, 2.2, 0xe9e2d0]].forEach(([x, z, c]) => tente(g, x, z, c, 2.1, 2.4, 1.8));
    foyer(g, 1.6, 1.6, 0.8); faisceau(g, 4.4, 1.2, 2); KIT.figurine(g, -4.6, 0.4, { habit: roy, arme: 'fusil', coiffe: 'tricorne' }, 52);
    for (const [x, z] of [[3.2, 3], [3.7, 3.3]]) { g.cyl(0.26, 0.26, 0.7, 8, BOIS, { x, z }); g.cyl(0.275, 0.275, 0.08, 8, NOIR, { x, y: 0.15, z }); g.cyl(0.275, 0.275, 0.08, 8, NOIR, { x, y: 0.48, z }); }
  });
}
/** Le tambour qui marche en tête de l'armée (cases de 10, vers +x) : la caisse sur la hanche, les baguettes. */
export function tambourVie(roy) {
  return geoDe(g => {
    KIT.figurine(g, 0, 0, { habit: roy, arme: null, coiffe: 'tricorne' }, 52, QT);
    g.cyl(0.34, 0.34, 0.45, 10, BLANC, { x: 0.52, y: 0.85, rz: -0.25 }); for (const dy of [0, 0.4]) g.cyl(0.36, 0.36, 0.07, 10, ROUGE, { x: 0.52 + dy * 0.25, y: 0.85 + dy, rz: -0.25 });
    for (const s of [-1, 1]) g.seg([0.3, 1.5, s * 0.3], [0.62, 1.34, s * 0.12], 0.025, BRUN);
  });
}
/** Les piquets, les haubans et la corde d'une corde à linge (unités du plateau : 1 par case ; les draps restent des pièces animées de vie.js). */
export function cordeVie() {
  return geoDe(g => {
    for (const s of [-1, 1]) { g.cyl(0.004, 0.005, 0.122, 5, BRUN, { x: s * 0.13 }); g.box(0.03, 0.004, 0.004, BRUN, { x: s * 0.13, y: 0.112 }); g.seg([s * 0.13, 0.1, 0], [s * 0.16, 0, 0], 0.0012, TOILE); }
    g.box(0.26, 0.003, 0.003, TOILE, { y: 0.115 });
  });
}

// ══ animations.js (les bâtiments anciens hors partie) : les mêmes appels que les aides d'antiques.js, sur un lot P (personnage ≈ 1,9 de haut)
/** Un personnage debout en (x, z), tourné vers +x ; o : tunique, jambes, cheveux, casque, y. */
export function homme(P, x, z, o = {}) { pose(P, g => gens(g, { habit: o.tunique ?? 0x8a6a3a, bas: o.jambes ?? 0x5a4a3a, coiffe: o.casque ? 'plat' : 'nu', coiffeC: o.casque ?? o.cheveux ?? 0x4a3322 }, 0, 0, 40), x, o.y ?? 0, z); }
/** Un cheval en (x, z), tête vers +x. */
export function cheval(P, x, z, robe = 0x7a5233) { pose(P, g => KIT.monture(g, 0, 0, robe, 45, QT), x, 0, z); }
/** Un âne gris : une petite monture aux longues oreilles. */
export function ane(P, x, z) { pose(P, g => { KIT.monture(g, 0, 0, 0x8d8f96, 28, QT); for (const s of [-1, 1]) g.box(0.07, 0.4, 0.1, 0x6b6f75, { x: 0.82, y: 1.52, z: s * 0.1 }); g.box(0.5, 0.3, 0.6, 0xc9b27a, { x: -0.1, y: 0.95 }); }, x, 0, z); }
/** Un chariot tiré par un bœuf, tourné vers +x. */
export function chariot(P, charge = 0x8a6a42) { pose(P, g => chariotBoeuf(g, charge)); }
/** Un poisson couché selon x ; rz l'incline. */
export function poisson(P, x, y, z, rz = 0, col = 0x9ab8c8) { P.g.push(geoDe(g => poissonG(g, col)).rotateZ(rz).translate(x, y, z)); }
/** Un personnage en robe longue (étudiant, religieux) en (x, 0) ; coiffe : 'carre', 'capuche' ou rien (les cheveux). */
export function robe(P, x, couleur, coiffe, cheveux = 0x4a3322) {
  pose(P, g => {
    g.cyl(0.28, 0.5, 1.4, 8, couleur, { y: 0.02 }); g.cyl(0.33, 0.35, 0.07, 8, 0xc9b27a, { y: 0.72 }); g.box(0.24, 0.5, 0.8, couleur, { y: 0.85 }); g.ball(0.24, PEAU, { y: 1.62 }, 1);
    if (coiffe === 'carre') { g.cyl(0.21, 0.21, 0.14, 8, 0x1f1f1f, { y: 1.76 }); g.box(0.54, 0.05, 0.54, 0x1f1f1f, { y: 1.88, ry: QT / 2 }); }
    else if (coiffe === 'capuche') g.cone(0.34, 0.55, 6, couleur, { x: -0.05, y: 1.52 });
    else g.ball(0.25, cheveux, { x: -0.04, y: 1.71, sy: 0.7 }, 1);
  }, x);
}
/** Un soldat assis par terre en (x, z), tourné de ry (face à +z avant rotation) ; P0 : son palier (capote, pantalon). */
export function assis(L, P0, x, z, ry, roy) {
  const habit = P0.habit === 'capote' ? 0x5a6a86 : roy, pant = P0.pantalon || 0xf2efe6;
  pose(L, g => {
    const b = boites(g);
    b(0.7, 0.9, 0.45, habit, 0, 0.5); b(0.1, 0.9, 0.47, BLANC, 0, 0.5, 0, { rz: 0.5 }); g.ball(0.27, PEAU, { y: 1.68 }, 1); b(0.66, 0.18, 0.4, 0x1f1f1f, 0, 1.86);
    for (const s of [-1, 1]) { b(0.24, 0.24, 0.8, pant, s * 0.16, 0.28, 0.4); b(0.24, 0.5, 0.24, pant, s * 0.16, 0, 0.8); b(0.16, 0.5, 0.16, habit, s * 0.44, 0.8, 0.14, { rx: 0.7 }); }
  }, x, 0, z, ry);
}
/** La couche d'un dormeur en (x, z) : la couverture roulée, la tête, la coiffe posée à côté (la poitrine qui se soulève reste une pièce du module). */
export function couche(L, x, z) { pose(L, g => { const b = boites(g); b(0.56, 0.3, 1.5, 0x7a6a52, 0, 0.15); b(0.6, 0.2, 0.3, 0xb0a080, 0, 0.15, -0.95); g.ball(0.26, PEAU, { y: 0.5, z: -0.9 }, 1); b(0.5, 0.16, 0.3, 0x1f1f1f, 0.5, 0.15, -0.9); }, x, 0, z); }
/** Le bras et l'outil d'un artisan (hache, marteau, houe) : le manche part de l'épaule vers +x. */
export function outilP(P, fer = 0x3a3a3a) { pose(P, g => { g.box(0.2, 0.14, 0.14, PEAU, { x: 0.1, y: -0.07 }); g.box(0.75, 0.08, 0.08, BRUN, { x: 0.5, y: -0.04 }); g.box(0.2, 0.34, 0.24, fer, { x: 0.84, y: -0.17 }); }); }
/** Ce qu'un porteur tient devant lui ou sur l'épaule : 'sac', 'tonneau', 'caisse', 'panier', 'seau', 'poisson', 'bois', 'pierre', 'pain', 'ballot', 'minerai'. */
export function chargeP(P, quoi, c = 0x6e4a2c) {
  if (quoi === 'poisson') return poisson(P, 0.45, 1.2, 0, 0);
  pose(P, g => {
    const b = boites(g);
    switch (quoi) {
      case 'sac': g.ball(0.42, 0xe0c070, { x: -0.05, y: 2.2, sy: 0.8 }, 1); g.cone(0.12, 0.2, 5, 0xc9a85a, { x: -0.05, y: 2.5 }); break;
      case 'tonneau': g.cyl(0.36, 0.36, 0.7, 10, c, { x: 0.45, y: 0.75 }); for (const y of [0.86, 1.28]) g.cyl(0.38, 0.38, 0.06, 10, NOIR, { x: 0.45, y }); break;
      case 'caisse': b(0.7, 0.6, 0.6, c, 0.45, 0.8); for (const s of [-1, 1]) b(0.72, 0.08, 0.06, BRUN, 0.45, 1.06, s * 0.28); b(0.08, 0.62, 0.62, BRUN, 0.45, 0.8); break;
      case 'panier': g.cyl(0.32, 0.25, 0.4, 8, 0xb08a3e, { x: 0.4, y: 0.93 }); g.ball(0.26, 0x8a3a2a, { x: 0.4, y: 1.32, sy: 0.5 }, 0); break;
      case 'seau': g.cyl(0.22, 0.18, 0.4, 8, 0x7a6a5a, { x: 0.4, y: 0.8 }); g.cyl(0.2, 0.2, 0.02, 8, 0x6fa8d0, { x: 0.4, y: 1.16 }); g.box(0.02, 0.2, 0.02, FER, { x: 0.4, y: 1.2 }); break;
      case 'bois': for (const [dy, dz] of [[0, -0.14], [0, 0.14], [0.26, 0]]) g.cyl(0.14, 0.14, 1.1, 6, c, { x: 0.35, y: 1.15 + dy, z: dz - 0.55, rx: QT }); break;
      case 'pierre': b(0.6, 0.45, 0.5, PIERRE, 0.45, 0.88); b(0.3, 0.2, 0.3, 0x827c72, 0.4, 1.33, 0.05); break;
      case 'pain': g.ball(0.25, 0xb87a3a, { x: 0.4, y: 1.15, sy: 0.55 }, 1); g.ball(0.2, 0xc98a4a, { x: 0.42, y: 1.32, z: 0.1, sy: 0.5 }, 0); break;
      case 'ballot': b(0.6, 0.5, 0.5, c, 0.45, 0.9); for (const k of [-0.15, 0.15]) b(0.04, 0.52, 0.52, 0xc9b27a, 0.45 + k, 0.9); break;
      default: g.ball(0.3, c, { x: 0.4, y: 1.15 }, 0); g.ball(0.18, c, { x: 0.5, y: 1.36, z: 0.12 }, 0);   // minerai
    }
  });
}
export const carrosseP = (P, couleur) => pose(P, g => carrosse(g, couleur));
/** Une vache (ou un cochon, tout autre genre). */
export const betailP = (P, genre) => pose(P, g => genre === 'vache' ? vache(g, 0, 0, { robe: 0xf3efe2 }) : cochon(g));
export const chienP = P => pose(P, g => chien(g, 0, 0, 0x8a5a2a, 0x5a3a1e));
export const moutonP = P => pose(P, g => mouton(g));
export const pouleP = P => pose(P, g => poule(g));
/** Le wagonnet de minerai et celui qui le pousse (habit, cheveux). */
export const wagonnetP = (P, minerai, habit, cheveux) => pose(P, g => { wagonnet(g, minerai); gens(g, { habit, bas: 0x5a4a3a, coiffeC: cheveux }, -1.4, 0, 40); });
export const trainP = P => pose(P, train);
/** Le chapeau de paille et le panier au côté des travailleurs des plantations (sur un homme de 1,9). */
export const recolteP = P => pose(P, g => { g.cone(0.55, 0.3, 8, 0xe0c070, { y: 1.83 }); g.cyl(0.3, 0.22, 0.45, 8, 0xb08a3e, { x: -0.35, y: 0.78, z: 0.1 }); g.cyl(0.26, 0.26, 0.04, 8, 0x5fae3e, { x: -0.35, y: 1.2, z: 0.1 }); });
export const tenteP = (L, x, y, z) => pose(L, g => tente(g), x, y, z);
export const foyerP = (L, x, z, s = 1, y = 0.2) => pose(L, g => foyer(g, 0, 0, s), x, y, z);
export const faisceauP = (L, x, z) => pose(L, g => faisceau(g, 0, 0, 2.3), x, 0.2, z);
export const marmiteP = (L, x, z, fond) => pose(L, g => marmite(g, 0, 0, fond), x, 0, z);
export const tambourP = (L, x, z, roy) => pose(L, g => caisseTambour(g, 0, 0.25, 0, roy), x, 0, z);

// ══ chantiers.js
/** Un ouvrier debout (face à +z, 1,8 de haut) : casque jaune et gilet orange à bandes (moderne), ou bonnet et blouse (ancien) ; porte : une charge sur l'épaule.
 *  blouse : une autre couleur de blouse ; x : décalé (le second porteur d'une banderole). */
export function ouvrier(P, ancien, porte = false, blouse = ancien ? 0x8a7a5a : 0xff8a3a, x = 0) {
  pose(P, g => {
    const k = 38;
    gens(g, { habit: blouse, bas: ancien ? 0x4a4038 : 0x3a4a6a, coiffe: 'plat', coiffeC: ancien ? 0x5a4a3a : 0xf2c94c }, 0, 0, k, 0);
    if (ancien) g.cyl(0.006 * k, 0.0075 * k, 0.006 * k, 8, 0x5a4a3a, { y: 0.043 * k });
    else { g.ball(0.0082 * k, 0xf2c94c, { y: 0.042 * k, sy: 0.7 }, 1); for (const y of [0.016, 0.024]) g.box(0.0135 * k, 0.002 * k, 0.0095 * k, 0xe8e8d8, { y: y * k }); }
    if (porte) { g.box(0.5, 0.35, 0.4, ancien ? 0xb0a080 : 0xc9c2b2, { y: 1.72 }); if (!ancien) g.box(0.52, 0.03, 0.42, 0x8d8996, { y: 1.88 }); }
  }, x);
}
/** Le second porteur d'une banderole, 2,2 plus loin. */
export const porteur2 = P => ouvrier(P, true, false, 0x5a7aa0, 2.2);
export const echafaudageP = (L, w, d, h, etages, ancien) => pose(L, g => { echafaudage(g, w, d, h, etages, ancien); tasMateriaux(g, -w / 2 - 1.2, d / 2 + 1, ancien); });
export const chevreP = (L, x, z, mat) => pose(L, g => chevre(g, x, z, mat));
export const chargeLeveeP = P => pose(P, chargeLevee);
export const matGrueP = (L, x, z, mat) => pose(L, g => matGrue(g, x, z, mat));
export const flecheGrueP = P => pose(P, flecheGrue);
export const fourgon = (L, x, z) => pose(L, g => fourgonG(g, x, z));

// ══ faune.js (matériaux d'une seule couleur : seule la forme compte)
/** Une aile d'oiseau migrateur, de −0,08 à 0,08 selon x (le module la décale d'un côté ou de l'autre du corps) : le bras et ses rémiges en arrière. */
export const aileFaune = () => geoDe(g => { g.box(0.16, 0.012, 0.026, 0, { y: -0.006, z: 0.008 }); g.box(0.13, 0.008, 0.024, 0, { y: -0.004, z: -0.014 }); g.box(0.07, 0.006, 0.02, 0, { y: -0.003, z: -0.03 }); });
/** L'ombre d'un poisson sous l'eau, à plat (rayon 1, la tête vers +z : le sens où le banc tourne). */
export const ombrePoisson = () => geoDe(g => { g.cyl(1, 1, 0.002, 8, 0, { z: 0.15, sx: 0.36, sz: 0.8 }); g.cyl(0.45, 0.45, 0.002, 3, 0, { z: -0.9, sx: 0.9 }); });
/** Le poisson qui saute (rayon 1, la tête vers +x). */
export const poissonSaut = () => geoDe(g => { g.ball(1, 0, { sy: 0.4, sz: 0.3 }, 1); g.cone(0.45, 0.6, 4, 0, { x: -1.45, rz: -QT, sz: 0.2 }); g.box(0.5, 0.22, 0.06, 0, { x: -0.1, y: 0.3 }); });

// ════════════════════════════════════════════════════════════════ deuxième passe : ce que quartiers.js, vie.js, animations.js, chantiers.js
// et antiques.js construisaient à la main. Mêmes signatures, mêmes unités, mêmes emprises et mêmes points d'accroche que l'ancien dessin.
const NOIRH = 0x1f1f24, OR = 0xd9a43a, BRONZE = 0xb08d57, CHAUME = 0xc9a45a, CHAUME2 = 0xa8863e, TORCHIS = 0xd8c08f, POTEAU = 0x6e4a2c, FEU = 0xffa030;
const sombre = (c, k = 0.78) => new THREE.Color(c).multiplyScalar(k).getHex();
/** Un cylindre d'axe z (meule, rouleau, disque) centré en (x, y, z). */
const axeZ = (g, r, e, seg, c, x = 0, y = 0, z = 0) => g.cyl(r, r, e, seg, c, { x, y, z: z - e / 2, rx: QT });
/** Une cloche pendue sous y0 : cerveau, robe et pince (rayon R à la bouche, haute de H), son battant. */
function clocheG(g, y0, R, H, c = BRONZE, x = 0, z = 0) {
  g.cyl(R * 0.3, R * 0.6, H * 0.25, 10, c, { x, y: y0 - H * 0.25, z }); g.cyl(R * 0.6, R * 0.74, H * 0.47, 10, c, { x, y: y0 - H * 0.72, z }); g.cyl(R * 0.74, R, H * 0.28, 10, c, { x, y: y0 - H, z });
  g.cyl(R * 1.03, R * 1.03, H * 0.05, 10, sombre(c), { x, y: y0 - H, z }); g.ball(R * 0.24, 0x3a3a3a, { x, y: y0 - H - R * 0.1, z }, 0);
}
/** Une flamme centrée en y, haute de 0,9 s : le pied clair, le corps orange, deux langues qui s'en écartent. */
function flammeG(g, s = 1, y = 0) {
  g.cyl(0.3 * s, 0.2 * s, 0.22 * s, 6, 0xffd060, { y: y - 0.45 * s }); g.cone(0.3 * s, 0.68 * s, 6, FEU, { y: y - 0.23 * s });
  for (const k of [-1, 1]) g.cone(0.13 * s, 0.42 * s, 5, 0xff7a20, { x: k * 0.2 * s, y: y - 0.4 * s, z: k * 0.08 * s, rz: -k * 0.35 });
}

// ══ quartiers.js : la troupe des quartiers proches du regard, dans les conventions de la table de vie.js (une entrée = une pièce du moteur).
// Points que le module lit sur ses modèles, gardés : la lanterne du veilleur en (0,45 ; 1,1 ; 0,38) et sa hallebarde en (0,1 ; 3,1 ; −0,42), la lanterne
// du passeur en (0,55 ; 1,3 ; 0,3), la meule du rémouleur (sommet en 1 ; 1,72), les lanternes du fiacre en (−0,2 ; 1,7 ; ±0,62), le cerceau de rayon 0,55.
const EPOQUES_Q = { // l'habit des bourgeois, la robe des dames, leur coiffe, la toile des parapluies
  ancien: { habits: [0x8a3a2a, 0x4a5a3a], robes: [0xb8604a, 0x6a8ab8], coiffe: 'tricorne', toiles: [0x3f7a4a, 0xc0403a] },
  lumieres: { habits: [0x6a4a8a, 0x3a6a8a], robes: [0xe8a0b0, 0x9fc4a8], coiffe: 'tricorne', toiles: [0x3f7a4a, 0xc0403a] },
  empire: { habits: [0x2f3f6a, 0x5a3a2a], robes: [0xf2eee4, 0xe8d8a8], coiffe: 'bicorne', toiles: [0x3f7a4a, 0xc0403a] },
  industrie: { habits: [0x2a2a30, 0x4a4038], robes: [0x6a3a5a, 0x3a5a6a], coiffe: 'haut', toiles: [NOIRH, 0x2a2a30] },
};
const FRUITS_Q = [[0x9fbf8a, 0xc9a86a, 0x7a4a2a], [0x8fcf5a, 0xd94f6a, 0xff7ab8], [0xa01a2a, 0xf0a040, 0xc9d070], [0xe07a1a, 0xc0302a, 0x6a3a7a]]; // hiver, printemps, été, automne
/** Une lanterne à main centrée en (x, y, z) : la vitre, le chapeau, le fond, l'anse. */
const lanterneG = (g, x, y, z) => { g.box(0.2, 0.26, 0.2, 0xffd36a, { x, y: y - 0.13, z }); g.cone(0.17, 0.12, 4, 0x2b2b30, { x, y: y + 0.13, z, ry: QT / 2 }); g.box(0.24, 0.04, 0.24, 0x2b2b30, { x, y: y - 0.16, z }); g.box(0.03, 0.2, 0.03, 0x2b2b30, { x, y: y + 0.24, z }); };
const parapluie = (g, toile, h = 3) => { g.seg([0.24, 1.1, 0.24], [0.24, h, 0.24], 0.025, 0x3a2a20); g.cone(1.02, 0.4, 8, toile, { x: 0.24, y: h - 0.25, z: 0.24 }); g.ball(0.05, 0x3a2a20, { x: 0.24, y: h + 0.18, z: 0.24 }, 0); };
/** Un sac de toile sur la tête et le dos (la pluie de 1700). */
const sacTete = (g, k = 52, y = 0.036) => { g.cone(0.0115 * k, 0.017 * k, 6, 0x9a7a4a, { y: y * k }); g.box(0.004 * k, 0.016 * k, 0.018 * k, 0x9a7a4a, { x: -0.008 * k, y: (y - 0.012) * k }); };
const panier = (g, x = 0.12, z = 0.46, y = 0.85) => { g.cyl(0.24, 0.18, 0.3, 8, 0xa8804a, { x, y, z }); g.add(new THREE.TorusGeometry(0.2, 0.02, 4, 8, Math.PI), 0x8a6a3a, { x, y: y + 0.3, z }); g.ball(0.1, 0xd9322a, { x: x + 0.07, y: y + 0.32, z }, 0); g.ball(0.09, 0x7fb23c, { x: x - 0.08, y: y + 0.3, z: z + 0.04 }, 0); };
/** Un bourgeois de l'époque : habit, culotte et tricorne, puis redingote et bicorne, puis redingote et haut-de-forme ; sous la pluie, un sac (1700) ou un parapluie. */
function bourgeois(g, ep, i = 0, pluie = false, habit = EPOQUES_Q[ep].habits[i]) {
  const E = EPOQUES_Q[ep], vieux = ep === 'ancien' || ep === 'lumieres', sac = pluie && (ep === 'ancien' || (ep === 'lumieres' && i === 0)), k = 52;
  gens(g, { habit, bas: vieux ? 0xece6d8 : ep === 'empire' ? 0xe8e0c8 : 0x4a4a52, coiffe: sac ? 'nu' : E.coiffe, coiffeC: NOIRH, revers: vieux ? 0xe9dcb0 : BLANC });
  if (!vieux) g.box(0.004 * k, 0.014 * k, 0.012 * k, habit, { x: -0.006 * k, y: 0.005 * k });   // les basques de la redingote
  if (sac) sacTete(g); else if (pluie) parapluie(g, E.toiles[i]);
}
/** Une bourgeoise : robe à paniers (1700, et coiffure haute poudrée aux Lumières), robe à taille haute et capote (Empire), crinoline et petit chapeau (Industrie). */
function bourgeoise(g, ep, i = 0, pluie = false, robe = EPOQUES_Q[ep].robes[i], x = 0, z = 0) {
  const E = EPOQUES_Q[ep], k = 46, sac = pluie && (ep === 'ancien' || (ep === 'lumieres' && i === 0)), ruban = i ? 0xc0403a : 0x3a6ad9, T = (y, e) => ({ x, y: y * k, z, ...e });
  if (ep === 'empire') { g.cyl(0.0062 * k, 0.0105 * k, 0.03 * k, 8, robe, T(0)); g.cyl(0.0068 * k, 0.0068 * k, 0.003 * k, 8, ruban, T(0.0265)); g.box(0.009 * k, 0.006 * k, 0.012 * k, robe, T(0.029)); }
  else if (ep === 'industrie') { g.cyl(0.006 * k, 0.019 * k, 0.023 * k, 12, robe, T(0)); g.cyl(0.0193 * k, 0.0193 * k, 0.002 * k, 12, sombre(robe), T(0)); g.box(0.009 * k, 0.012 * k, 0.012 * k, robe, T(0.022)); g.box(0.0095 * k, 0.002 * k, 0.0125 * k, NOIRH, T(0.032)); }
  else { g.cyl(0.006 * k, 0.013 * k, 0.022 * k, 10, robe, T(0, { sz: 1.5 })); g.box(0.004 * k, 0.018 * k, 0.012 * k, sombre(robe, 0.86), T(0, { x: x + 0.011 * k })); g.box(0.009 * k, 0.013 * k, 0.012 * k, robe, T(0.021)); g.box(0.0095 * k, 0.003 * k, 0.0125 * k, BLANC, T(0.031)); }
  g.ball(0.0072 * k, PEAU, T(0.0395), 1);
  if (sac) leveEn(g, x, z, G => sacTete(G, k, 0.04));
  else if (ep === 'ancien') g.ball(0.0068 * k, BLANC, T(0.0445, { sy: 0.6 }), 1);
  else if (ep === 'lumieres') { g.ball(0.007 * k, 0xe4e0d8, T(0.047, { sy: 1.35 }), 1); g.ball(0.0022 * k, 0xd9322a, T(0.052, { z: z + 0.004 * k }), 0); }
  else if (ep === 'empire') { g.ball(0.0078 * k, ruban, T(0.042, { x: x - 0.002 * k }), 1); g.box(0.006 * k, 0.002 * k, 0.015 * k, ruban, T(0.0455, { x: x + 0.006 * k })); }
  else { g.cyl(0.0065 * k, 0.007 * k, 0.003 * k, 10, NOIRH, T(0.046)); g.ball(0.0024 * k, OR, T(0.05, { x: x - 0.003 * k, z: z + 0.004 * k }), 0); }
  if (pluie && !sac) leveEn(g, x, z, G => parapluie(G, E.toiles[i], 2.8));
}
/** Ce que dessine f, décalé de (x, z). */
function leveEn(g, x, z, f) { const G = new Geo(); f(G); for (let i = 0; i < G.pos.length; i += 3) { G.pos[i] += x; G.pos[i + 2] += z; } g.merge(G); }
/** Un écolier : couleurs vives, puis blouse bleue à col blanc, puis blouse noire, casquette et cartable ; une bûche pour le poêle l'hiver. */
function ecolier(g, ep, i = 0, buche = false) {
  const c = ep === 'empire' ? [0x4a6aa8, 0x3a5a98][i] : ep === 'industrie' ? [0x2a2a30, 0x3a3a44][i] : [0xd9533a, 0x3a8ad9][i], bonnet = ep !== 'empire' && ep !== 'industrie' && i;
  gens(g, { habit: c, ...(ep === 'industrie' ? { coiffe: 'kepi', coiffeC: 0x2f3f6a } : bonnet ? { coiffe: 'turban', coiffeC: 0xe0c040 } : null), ...(ep === 'empire' ? { revers: BLANC } : null) });
  if (ep === 'industrie') { g.box(0.2, 0.5, 0.5, 0x8a5a2b, { x: -0.36, y: 0.75 }); g.box(0.22, 0.12, 0.52, 0x6a4420, { x: -0.36, y: 1.13 }); }   // le cartable
  if (buche) axeZ(g, 0.17, 0.8, 6, 0xa0703f, 0.4, 1.3);
}
/** Un enfant ; bonnet : sa couleur (bonnet à pompon et écharpe de l'hiver). */
function enfantQ(g, c, bonnet) {
  const k = 52; gens(g, { habit: c, ...(bonnet ? { coiffe: 'turban', coiffeC: bonnet } : null) });
  if (bonnet) { g.ball(0.1, BLANC, { y: 0.0505 * k }, 0); g.cyl(0.0082 * k, 0.0082 * k, 0.0035 * k, 8, bonnet, { y: 0.0295 * k }); g.box(0.1, 0.5, 0.16, bonnet, { x: 0.3, y: 1.1, z: 0.2 }); }
}
/** Le soldat de la patrouille : habit blanc et tricorne, puis habit bleu et shako, puis capote bleue, pantalon garance et képi ; le fusil à l'épaule. */
function soldatQ(g, ep) {
  const o = ep === 'industrie' ? { habit: 0x3f4f7a, bas: 0xb8322a, coiffe: 'kepi', coiffeC: 0xb8322a } : ep === 'empire' ? { habit: 0x2f4a8a, bas: 0xece6d8, coiffe: 'shako', revers: BLANC } : { habit: 0xe4e0d4, bas: 0xece6d8, coiffe: 'tricorne', revers: ep === 'lumieres' ? 0x2f4a8a : 0xb8322a };
  gens(g, { ...o, coiffeC: o.coiffeC ?? NOIRH, arme: 'fusil', buffle: true });
}
/** Le maître : le curé en soutane et chapeau rond (1700), le régent ou l'instituteur ensuite ; sa baguette. */
function maitreQ(g, ep) {
  const k = 52;
  if (ep === 'ancien') { gens(g, { habit: NOIRH, bas: NOIRH, paille: NOIRH }); g.cone(0.0115 * k, 0.03 * k, 8, NOIRH); g.box(0.004 * k, 0.005 * k, 0.006 * k, BLANC, { x: 0.004 * k, y: 0.026 * k }); }
  else bourgeois(g, ep, 0, false, ep === 'lumieres' ? 0x6a4a2a : NOIRH);
  g.seg([0.3, 1.2, 0.35], [0.75, 1.8, 0.6], 0.025, 0x5b3a1e);
}
/** Le crieur public, sa feuille à la main : une clochette (1700, Lumières), un tambour de ville ensuite. */
function crieurQ(g, ep) {
  bourgeois(g, ep, 0, false, 0x8a2a2a); g.box(0.03, 0.5, 0.4, BLANC, { x: 0.42, y: 1.35, rz: -0.2 });
  if (ep === 'ancien' || ep === 'lumieres') { clocheG(g, 1.3, 0.16, 0.26, OR, 0.38, 0.42); g.box(0.04, 0.16, 0.04, 0x5b3a1e, { x: 0.38, y: 1.28, z: 0.42 }); }
  else { g.cyl(0.3, 0.3, 0.36, 10, 0xc0403a, { x: 0.3, y: 0.82, z: 0.42 }); for (const y of [0.82, 1.14]) g.cyl(0.32, 0.32, 0.05, 10, OR, { x: 0.3, y, z: 0.42 }); g.cyl(0.28, 0.28, 0.02, 10, BLANC, { x: 0.3, y: 1.18, z: 0.42 }); }
}
/** Le cavalier de l'époque sur son cheval bai. */
function cavalierQ(g, ep) {
  const E = EPOQUES_Q[ep], k = 46;
  KIT.cavalierF(g, 0, 0, { habit: E.habits[1], bas: 0x3a3030, coiffe: E.coiffe, coiffeC: NOIRH, buffle: false, arme: null, robe: 0x7a4a2a, selle: 0x5a2a1e }, k, QT);
  if (E.coiffe === 'haut') g.cyl(0.0056 * k, 0.006 * k, 0.012 * k, 10, NOIRH, { y: 0.074 * k });
}
/** La calèche découverte (Empire) ou le fiacre fermé à lanternes (Industrie), le cheval dans les brancards, le cocher sur son siège. */
function voitureQ(g, ep) {
  const empire = ep === 'empire', b = boites(g), c = empire ? 0x3a6a4a : 0x3a1f24, CH = 0x2a2224;
  KIT.monture(g, 1.7, 0, CH, 46, QT, NOIRH);
  for (const s of [-1, 1]) { g.seg([0.1, 1.0, s * 0.42], [1.6, 1.2, s * 0.42], 0.035, 0x3a2a20); roue(g, -1.45, 0.62, s * 0.68, 0.62, 0x3a2a20); roue(g, -0.25, 0.42, s * 0.66, 0.42, 0x3a2a20); }
  b(2.2, 0.1, 0.9, CH, -0.9, 0.72); b(0.5, 0.7, 0.95, CH, -0.05, 0.8);   // le châssis, le siège du cocher
  leve(g, 1.5, G => gens(G, { habit: empire ? 0x2f3f6a : 0x2a2a30, bas: NOIRH, coiffe: empire ? 'bicorne' : 'haut', coiffeC: NOIRH }, -0.05, 0, 36));
  if (empire) { b(1.6, 0.7, 1.15, c, -1.1, 0.82); b(1.62, 0.07, 1.17, OR, -1.1, 1.48); b(0.45, 0.6, 1.18, NOIRH, -1.85, 1.45, 0, { rz: 0.25 }); b(1.0, 0.2, 0.9, 0x7a2a24, -1.1, 1.3); leve(g, 1.05, G => bourgeoise(G, 'empire', 0, false, undefined, -1.2, 0)); }
  else { b(1.6, 1.35, 1.15, c, -1.1, 0.82); b(0.6, 0.46, 1.18, 0xa8c0cc, -1.05, 1.55); b(0.5, 1.05, 1.17, sombre(c, 1.35), -1.05, 0.9); b(1.8, 0.1, 1.25, NOIRH, -1.1, 2.17); for (const s of [-1, 1]) { g.box(0.16, 0.2, 0.16, 0xffe08a, { x: -0.2, y: 1.6, z: s * 0.62 }); g.cone(0.13, 0.1, 4, NOIRH, { x: -0.2, y: 1.8, z: s * 0.62, ry: QT / 2 }); } }
}
/** L'omnibus à deux chevaux de l'ère industrielle : caisse bordeaux et jaune, voyageurs sur l'impériale, plate-forme et escalier à l'arrière. */
function omnibusQ(g) {
  const b = boites(g);
  KIT.monture(g, 2.3, 0.4, 0xc8c4bc, 40, QT, NOIRH); KIT.monture(g, 2.3, -0.4, 0x7a4a2a, 40, QT, NOIRH); g.seg([0.4, 1.0, 0], [2.7, 1.05, 0], 0.04, 0x3a2a20);
  b(3.5, 0.6, 1.3, 0x7a2a24, -1.4, 0.85); b(3.5, 0.95, 1.3, 0xd9b13a, -1.4, 1.45); b(3.1, 0.42, 1.32, 0xa8c0cc, -1.4, 1.75); for (const x of [-2.45, -1.4, -0.35]) b(0.1, 0.95, 1.33, 0xd9b13a, x, 1.45);
  b(3.7, 0.1, 1.42, NOIRH, -1.4, 2.4); b(3.1, 0.3, 0.3, 0x5b3a1e, -1.5, 2.5); b(0.6, 0.08, 1.2, 0x3a2a20, -3.4, 0.85); g.seg([-3.55, 0.9, 0.5], [-3.1, 2.45, 0.5], 0.04, 0x3a2a20); b(0.7, 0.08, 1.2, 0x3a2a20, 0.45, 1.9);
  for (const s of [-1, 1]) { g.seg([-3.2, 2.85, s * 0.68], [0.3, 2.85, s * 0.68], 0.02, NOIRH); for (const x of [-3.2, -1.45, 0.3]) g.box(0.03, 0.4, 0.03, NOIRH, { x, y: 2.48, z: s * 0.68 }); roue(g, -2.6, 0.6, s * 0.72, 0.6, 0x3a2a20); roue(g, -0.2, 0.5, s * 0.72, 0.5, 0x3a2a20); }
  [-2.6, -1.8, -1.0].forEach((x, i) => leve(g, 2.3, G => gens(G, { habit: [0x4a4038, 0x6a3a3a, 0x3a4a5a][i], coiffe: 'haut', coiffeC: i === 1 ? 0x4a4038 : NOIRH }, x, 0, 26, i % 2 ? Math.PI : 0)));
  leve(g, 2.0, G => gens(G, { habit: NOIRH, bas: NOIRH, coiffe: 'haut', coiffeC: NOIRH }, 0.3, 0, 30));   // le cocher
}
function chat(g, c) {
  const b = boites(g);
  b(0.75, 0.3, 0.26, c, 0, 0.26); b(0.3, 0.28, 0.28, c, 0.46, 0.48); b(0.08, 0.06, 0.1, 0xe8b8a8, 0.62, 0.52); for (const s of [-1, 1]) g.cone(0.06, 0.14, 4, c, { x: 0.46, y: 0.76, z: s * 0.09 });
  g.seg([-0.36, 0.5, 0], [-0.6, 0.95, 0], 0.035, c); g.seg([-0.6, 0.95, 0], [-0.52, 1.12, 0], 0.03, c); pattes(b, 0.28, 0.09, 0.26, 0.08, c);
}
function hibou(g) {
  g.ball(0.3, 0x8a6a4a, { y: 0.4, sy: 1.25 }, 1); g.ball(0.22, 0xd9c8a0, { x: 0.1, y: 0.36, sx: 0.8, sy: 1.2 }, 1); g.ball(0.28, 0x9a7a5a, { x: 0.02, y: 0.92, sy: 0.85 }, 1);
  for (const s of [-1, 1]) { g.ball(0.07, 0xffd34d, { x: 0.24, y: 0.96, z: s * 0.12 }, 0); g.ball(0.03, NOIR, { x: 0.3, y: 0.96, z: s * 0.12 }, 0); g.cone(0.06, 0.18, 4, 0x7a5a3a, { x: 0.02, y: 1.1, z: s * 0.18 }); g.box(0.3, 0.5, 0.08, 0x7a5a3a, { x: -0.05, y: 0.18, z: s * 0.28 }); g.box(0.1, 0.05, 0.05, 0xd9a43a, { x: 0.12, z: s * 0.1 }); }
  g.cone(0.05, 0.1, 4, 0xd9a43a, { x: 0.28, y: 0.84, rz: -QT });
}
function chauveSouris(g) {
  const C = 0x2a2228, A = 0x3a3038, b = boites(g);
  g.ball(0.14, C, { sx: 1.3 }, 0);
  for (const s of [-1, 1]) { g.cone(0.04, 0.12, 4, C, { x: 0.14, y: 0.06, z: s * 0.06 }); b(0.42, 0.03, 0.34, A, -0.02, -0.015, s * 0.26); b(0.26, 0.025, 0.3, A, -0.08, -0.012, s * 0.56, { ry: s * 0.35 }); }
}
function hirondelle(g) {
  const C = 0x1f2a4a, b = boites(g);
  b(0.6, 0.15, 0.17, C, 0, -0.07); b(0.42, 0.06, 0.14, BLANC, 0.04, -0.11); b(0.14, 0.12, 0.14, 0xb8322a, 0.33, -0.04); b(0.1, 0.03, 0.04, NOIR, 0.44, 0);
  for (const s of [-1, 1]) { g.seg([-0.28, 0, s * 0.04], [-0.66, 0, s * 0.16], 0.02, C); b(0.28, 0.035, 0.4, C, 0.04, 0, s * 0.26, { ry: -s * 0.25 }); b(0.16, 0.03, 0.34, C, -0.08, 0, s * 0.56, { ry: -s * 0.6 }); }
}
function coq(g) {
  const b = boites(g);
  g.ball(0.3, 0xb8502a, { y: 0.58, sx: 1.15, sy: 0.85 }, 1); b(0.22, 0.4, 0.2, 0xd9a43a, 0.28, 0.7, 0, { rz: -0.2 }); g.ball(0.13, 0xd9a43a, { x: 0.36, y: 1.12 }, 0);
  b(0.14, 0.14, 0.05, 0xd9322a, 0.34, 1.2); b(0.08, 0.14, 0.05, 0xd9322a, 0.44, 0.9); b(0.13, 0.05, 0.06, 0xf2b33d, 0.5, 1.08);
  for (const [rz, c] of [[0.3, 0x1f4a3a], [0.6, 0x2a5a4a], [0.9, 0x1f3a4a]]) b(0.1, 0.6, 0.1, c, -0.34, 0.6, 0, { rz });
  for (const s of [-1, 1]) { b(0.05, 0.32, 0.05, 0xf2b33d, 0, 0, s * 0.08); b(0.14, 0.03, 0.06, 0xf2b33d, 0.05, 0, s * 0.08); }
}
/** Quelqu'un d'assis sur un banc (l'assise à 0,68, les jambes vers +x). */
function assisQ(g, c, femme) {
  const b = boites(g);
  if (femme) { b(0.75, 0.3, 0.7, c, 0.15, 0.62); b(0.34, 0.68, 0.62, c, 0.4, 0); b(0.45, 0.6, 0.6, TOILE, -0.05, 0.9); g.ball(0.33, PEAU, { x: -0.03, y: 1.8 }, 1); g.ball(0.31, BLANC, { x: -0.06, y: 2.02, sy: 0.6 }, 1); return; }
  for (const s of [-1, 1]) { b(0.6, 0.22, 0.24, 0x5a4632, 0.2, 0.67, s * 0.16); b(0.22, 0.68, 0.24, 0x5a4632, 0.45, 0, s * 0.16); b(0.16, 0.5, 0.14, c, 0.1, 0.95, s * 0.4, { rz: -0.5 }); }
  b(0.47, 0.9, 0.68, c, -0.05, 0.85); g.ball(0.35, PEAU, { x: -0.03, y: 2.05 }, 1); b(0.6, 0.2, 0.56, 0x4a3322, -0.1, 2.24);
}
const pq = (habit, chapeau = true, f) => un(g => { gens(g, { habit, paille: chapeau }); f?.(g, boites(g)); });
const tapis = (c1, c2, c3) => un(g => { const b = boites(g); b(0.95, 1.15, 0.04, c1, 0, -1.15); b(0.72, 0.9, 0.05, c2, 0, -1.03); b(0.5, 0.65, 0.06, c3, 0, -0.9); b(0.2, 0.26, 0.07, c2, 0, -0.7); for (let k = 0; k < 6; k++) b(0.05, 0.1, 0.03, TOILE, -0.4 + k * 0.16, -1.25); });
const linge = (c, chemise) => un(g => {
  const b = boites(g);
  if (chemise) { b(0.34, 0.52, 0.02, c, 0, -0.56); for (const s of [-1, 1]) b(0.12, 0.3, 0.02, c, s * 0.21, -0.36, 0, { rz: s * 0.5 }); b(0.14, 0.05, 0.025, sombre(c, 0.85), 0, -0.07); }
  else { b(0.5, 0.6, 0.02, c, 0, -0.6); b(0.5, 0.04, 0.025, sombre(c, 0.88), 0, -0.6); }
  for (const s of [-1, 1]) b(0.03, 0.08, 0.04, 0xb08a58, s * (chemise ? 0.12 : 0.2), -0.04);   // les pinces
});
export const MODELES_QUARTIERS = {
  passant0: pq(0x6a8aa4), passant1: pq(0xc0504a, 0x5a4632), passante0: femme(0x8a4a7a, 0xf2e6c8), passante1: femme(0x5a7a4a), commere0: femme(0x4a6a9a), commere1: femme(0xb8603f, BLANC),
  enfant0: un(g => enfantQ(g, 0xd9533a)), enfant1: un(g => enfantQ(g, 0x3a8ad9)), enfant2: un(g => enfantQ(g, 0xe0c040)),
  enfantH0: un(g => enfantQ(g, 0xd9533a, BLANC)), enfantH1: un(g => enfantQ(g, 0x3a8ad9, 0xd9322a)), enfantH2: un(g => enfantQ(g, 0x5a8a3a, 0xe0c040)), enfantH3: un(g => enfantQ(g, 0x8a4a7a, 0x3a6ad9)),
  sac: pq(0xc9b28a, false, g => sacTete(g)),
  parapluieVert: pq(0x6a8aa4, 0x2b2b30, g => parapluie(g, 0x3f7a4a)), parapluieRouge: pq(0x8a4a7a, 0x2b2b30, g => parapluie(g, 0xc0403a)), parapluieNoir: pq(0x3a3a46, 0x2b2b30, g => parapluie(g, NOIRH)), parapluieNoir2: pq(0x6a5a4a, 0x2b2b30, g => parapluie(g, 0x2a2a30)),
  pelleteur: pq(0x7a3a3a, 0x3a3046, (g, b) => { g.seg([0.1, 1.45, 0.3], [0.95, 0.62, 0.3], 0.035, 0x5b3a1e); b(0.5, 0.06, 0.45, 0x8a8f96, 1.15, 0.47, 0.3); }),
  veilleur: un(g => {
    const k = 52; gens(g, { habit: 0x3a3446, bas: 0x3a3030, coiffe: 'tricorne', coiffeC: 0x1f1f1f }); g.cone(0.0125 * k, 0.03 * k, 8, 0x3a3446, { x: -0.04, y: 0.08 });   // le manteau
    g.seg([0.15, 1.5, 0.3], [0.45, 1.5, 0.38], 0.04, 0x3a3446); lanterneG(g, 0.45, 1.1, 0.38);
    g.cyl(0.035, 0.04, 2.95, 5, 0x5b3a1e, { x: 0.1, z: -0.42 }); g.cone(0.1, 0.4, 4, 0xd9d9d9, { x: 0.1, y: 2.95, z: -0.42 }); g.box(0.3, 0.22, 0.03, 0xd9d9d9, { x: 0.24, y: 2.62, z: -0.42 });   // la hallebarde
  }),
  cloche: un(g => { clocheG(g, 0, 0.2, 0.3); g.box(0.05, 0.25, 0.05, 0x5b3a1e, { y: -0.02 }); }),
  allumeur: pq(0x3a3a4a, 0x2b2b30, (g, b) => { g.cyl(0.03, 0.03, 2.2, 5, 0x5b3a1e, { x: 0.35, y: 0.9, z: 0.2 }); b(0.14, 0.14, 0.14, 0xffd36a, 0.35, 3.03, 0.2); g.cone(0.07, 0.14, 5, 0xffa040, { x: 0.35, y: 3.17, z: 0.2 }); }),
  porteLanterne: pq(0x5a5a6a, 0x3a3046, g => { g.seg([0.15, 1.6, 0.3], [0.55, 1.7, 0.3], 0.04, 0x5a5a6a); lanterneG(g, 0.55, 1.3, 0.3); }),
  chat0: un(g => chat(g, 0x2a2628)), chat1: un(g => chat(g, 0xd98a3a)), hibou: un(hibou), chauvesouris: un(chauveSouris), hirondelle: un(hirondelle), coq: un(coq),
  rateleur: pq(0x5a6a3a, true, (g, b) => { g.seg([0.1, 1.8, 0.3], [1.45, 0.42, 0.3], 0.03, 0x8b5a2b); b(0.1, 0.1, 0.75, 0x6b6f75, 1.45, 0.3, 0.3); for (let k = -3; k <= 3; k++) b(0.03, 0.26, 0.03, 0x6b6f75, 1.47, 0.05, 0.3 + k * 0.11); }),
  fendeur: pq(0x8a3a2a, true, (g, b) => { g.seg([0.3, 1.05, 0.28], [0.95, 2.15, 0.28], 0.04, 0x5b3a1e); b(0.1, 0.3, 0.3, ACIER, 0.98, 1.95, 0.28, { rz: -0.5 }); }),
  porteurBois: pq(0x6a4a3a, 0x5a4632, g => { for (const [y, c] of [[1.25, 0xa0703f], [1.62, 0x8a5c32], [1.44, 0xb07f4a]]) { axeZ(g, 0.2, 0.95, 6, c, y === 1.44 ? 0.72 : 0.42, y); } }),
  boulanger: un(g => { gens(g, { habit: 0xf6f2ea, bas: 0xe8e2d0, coiffe: 'turban', coiffeC: BLANC, tablier: BLANC }); g.cyl(0.3, 0.26, 0.36, 8, BLANC, { y: 2.4 }); const b = boites(g); b(0.7, 0.3, 0.62, 0xb08040, 0.5, 1.2); for (const z of [0.14, -0.16]) g.ball(0.18, 0xd9a45a, { x: 0.5, y: 1.54, z, sx: 1.6, sy: 0.7 }, 0); }),
  jardinier: pq(0x7a8a4a, true, g => { g.cyl(0.2, 0.22, 0.36, 8, 0x6b8a9a, { x: 0.5, y: 0.82, z: 0.3 }); g.seg([0.66, 0.9, 0.3], [1.02, 1.24, 0.3], 0.03, 0x6b8a9a); g.cone(0.07, 0.08, 6, 0x6b8a9a, { x: 1.02, y: 1.22, z: 0.3 }); g.add(new THREE.TorusGeometry(0.14, 0.02, 4, 8, Math.PI), 0x6b8a9a, { x: 0.5, y: 1.18, z: 0.3 }); }),
  assis0: un(g => assisQ(g, 0x6a8aa4)), assis1: un(g => assisQ(g, 0x8a4a7a, true)), assis2: un(g => assisQ(g, 0xc0504a)), assis3: un(g => assisQ(g, 0x5a7a4a, true)),
  buveur0: pq(0x8a5a3a, 0x5a4632, g => g.cyl(0.14, 0.12, 0.3, 8, 0xd9c08a, { x: 0.42, y: 1.35, z: 0.3 })), buveur1: pq(0x4a6a5a, true, g => g.cyl(0.14, 0.12, 0.3, 8, 0xd9c08a, { x: 0.42, y: 1.35, z: 0.3 })), buveur2: pq(0x7a3a6a, 0x2b2b30),
  tapis0: tapis(0xb8322a, 0xe0b040, 0x3a5a8a), tapis1: tapis(0x3a6a4a, 0xe8dcc0, 0x8a3a2a),
  seau: un(g => { g.cyl(0.24, 0.18, 0.36, 8, 0x8a6a4a); g.cyl(0.2, 0.2, 0.03, 8, FER, { y: 0.07 }); g.cyl(0.235, 0.235, 0.03, 8, FER, { y: 0.27 }); g.cyl(0.2, 0.2, 0.02, 8, 0x5fa8d8, { y: 0.345 }); g.add(new THREE.TorusGeometry(0.22, 0.015, 4, 8, Math.PI), FER, { y: 0.34 }); }),
  ...Object.fromEntries([0xf6f2ea, 0x9fc4e8, 0xf2d6d6, 0xe8dcc0].map((c, j) => [`drap${j}`, linge(c, j % 2 === 1)])),   // le linge, pendu par le haut
};
const marchandQ = (c, f) => g => f ? dame(g, c, 0xf2e6c8) : gens(g, { habit: c, paille: true, tablier: BLANC });
// (les modèles que quartiers.js n'assemble qu'à la première demande : mod(nom, …))
const PARESSEUX = {
  chien0: g => chien(g, 0, 0, 0x5a3a2a, 0x2a1f18), chien1: g => chien(g, 0, 0, 0xd9c8a0, 0x8a6a4a), poule0: g => poule(g, 0, 0, 0xf2eee4), poule1: g => poule(g, 0, 0, 0xb8602a),
  cerceau: g => { g.add(new THREE.TorusGeometry(0.55, 0.05, 5, 18), 0xb07a45, { y: 0.6 }); g.box(0.16, 0.13, 0.13, 0x7a5230, { y: 1.085 }); },
  ballon: g => g.ball(0.28, (x, y) => Math.abs(y) < 0.07 ? 0xf6f2ea : 0xd9322a, {}, 1),
  corde: g => { g.pipe([[0, 0, -2.2], [0, 0.85, -1.75], [0, 1.25, 0], [0, 0.85, 1.75], [0, 0, 2.2]], 0.11, 0xf6f0d8); for (const s of [-1, 1]) g.cyl(0.15, 0.15, 0.4, 6, 0xb8322a, { z: s * 2.2 }); },
  porteurEau: g => { gens(g, { habit: 0x7a6a5a, paille: 0x5a4632 }); g.box(0.1, 0.08, 1.75, 0x8a6a3a, { x: -0.05, y: 1.72 }); for (const s of [-1, 1]) { g.box(0.02, 0.6, 0.02, 0x3a2a20, { y: 1.15, z: s * 0.84 }); g.cyl(0.24, 0.2, 0.42, 8, 0x8a6a4a, { y: 0.75, z: s * 0.84 }); g.cyl(0.245, 0.245, 0.04, 8, FER, { y: 1.05, z: s * 0.84 }); g.cyl(0.2, 0.2, 0.02, 8, 0x5fa8d8, { y: 1.155, z: s * 0.84 }); } },
  colporteur: g => { gens(g, { habit: 0x5a6a7a, paille: 0x3a3046 }); const b = boites(g); b(0.46, 1.0, 0.76, 0x8a6a3a, -0.52, 1.0); for (const y of [1.3, 1.65]) b(0.48, 0.04, 0.78, BRUN, -0.52, y); axeZ(g, 0.16, 0.8, 8, 0xb8453a, -0.52, 2.16); g.cyl(0.03, 0.04, 2.4, 5, 0x5b3a1e, { x: 0.45, z: 0.36 }); g.ball(0.1, 0xe0b040, { x: -0.8, y: 1.3, z: 0.2 }, 0); },
  remouleur: g => {
    gens(g, { habit: 0x5a4a3a, paille: 0x3a3030 }); const b = boites(g); roue(g, 1.35, 0.55, 0, 0.55, 0x3a2a20); b(1.0, 0.08, 0.5, BRUN, 1.0, 0.96);
    for (const s of [-1, 1]) { g.seg([0.1, 1.15, s * 0.26], [1.35, 0.6, s * 0.26], 0.03, BRUN); g.seg([0.6, 0, s * 0.24], [0.7, 0.98, s * 0.24], 0.03, BRUN); g.seg([1.0, 1.04, s * 0.2], [1.0, 1.4, s * 0.2], 0.03, BRUN); }
    axeZ(g, 0.34, 0.14, 10, 0xa8a8a8, 1.0, 1.38); axeZ(g, 0.05, 0.5, 6, FER, 1.0, 1.38);
  },
  omnibus: omnibusQ,
  clienteP0: g => { dame(g, 0x8a4a7a, 0xf2e6c8); panier(g); }, clienteP1: g => { dame(g, 0x5a7a4a); panier(g); }, clientP: g => { gens(g, { habit: 0x6a8aa4, paille: true }); panier(g, 0.12, 0.46, 0.95); },
  marchand_0: marchandQ(0xc0504a), marchande_1: marchandQ(0x6a8aa4, true), marchand_2: marchandQ(0x5a7a4a), marchande_3: marchandQ(0xb8603f, true), volaillere: g => { dame(g, 0x8a6a4a, 0xf2e6c8); panier(g, 0.15, 0.48, 0.8); },
  marronnier: g => { gens(g, { habit: 0x5a4a3a, paille: true, tablier: BLANC }); g.cyl(0.3, 0.26, 0.08, 8, 0x2b2b30, { x: 0.6, y: 1.3, z: 0.2 }); g.seg([0.32, 1.34, 0.2], [0.05, 1.42, 0.25], 0.02, FER); for (const [x, z] of [[0.5, 0.15], [0.66, 0.28], [0.7, 0.1]]) g.ball(0.07, 0x5a3a22, { x, y: 1.4, z }, 0); },
  ...Object.fromEntries(FRUITS_Q.map((F, s) => [`charrette${s}`, g => {   // la marchande des quatre-saisons et sa charrette à bras
    dame(g, 0x6a5a8a, 0xf2e6c8); const b = boites(g); b(1.3, 0.1, 0.95, 0x9a6a3a, 1.05, 0.78); b(0.06, 0.3, 0.95, 0x7a4f2a, 0.43, 0.88); b(0.06, 0.3, 0.95, 0x7a4f2a, 1.67, 0.88);
    for (const k of [-1, 1]) { b(1.3, 0.3, 0.06, 0x7a4f2a, 1.05, 0.88, k * 0.46); roue(g, 1.1, 0.42, k * 0.56, 0.42, 0x3a2a20); g.seg([0.2, 1.0, k * 0.34], [0.45, 0.9, k * 0.34], 0.03, BRUN); g.seg([0.5, 0, k * 0.4], [0.5, 0.8, k * 0.4], 0.03, BRUN); }
    for (let n = 0; n < 6; n++) g.ball(n % 3 === 2 ? 0.2 : 0.15, F[n % 3], { x: 0.65 + (n % 3) * 0.38, y: 1.02, z: n < 3 ? 0.22 : -0.22 }, 0);
  }])),
};
const PAR_EPOQUE = {
  homme: (g, ep, i) => bourgeois(g, ep, i), hommeP: (g, ep, i) => bourgeois(g, ep, i, true), dame: (g, ep, i) => bourgeoise(g, ep, i),
  dameP: (g, ep, i, b, seule) => { if (seule) { bourgeoise(g, ep, 0); panier(g, 0.1, 0.72, 0.8); } else bourgeoise(g, ep, i, true); },   // (dameP_époque : la cliente du marché et son panier ; dameP_époque_i : sous la pluie)
  ecolier, soldat: soldatQ, cavalier: cavalierQ, voiture: voitureQ, crieur: crieurQ, maitre: maitreQ,
};
/** Le modèle du moteur pour un nom de la troupe des quartiers assemblé à la demande (homme_empire_0, voiture_industrie, remouleur…) ; rien si le nom est inconnu : le module garde alors le sien. */
export function modeleQuartier(nom) {
  if (PARESSEUX[nom]) return un(PARESSEUX[nom]);
  const m = /^([a-zA-Z]+)_(ancien|lumieres|empire|industrie)(?:_(\d))?(b?)$/.exec(nom), f = m && PAR_EPOQUE[m[1]];
  return f ? un(g => f(g, m[2], +(m[3] ?? 0), !!m[4], m[3] === undefined)) : null;
}

// ══ vie.js (deuxième passe)
/** Une guirlande de fête entre (ax, az) et (bx, bz), dans le repère d'un bâtiment (cases de 10) : la ficelle qui pend, ses fanions, un lampion de loin en loin. */
export function guirlandeVie(L, ax, az, bx, bz, cs) {
  pose(L, g => {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.6), P = f => [ax + (bx - ax) * f, 5.6 - Math.sin(f * Math.PI) * 1.1, az + (bz - az) * f], ry = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i++) g.seg(P(i / n), P((i + 1) / n), 0.018, TOILE);
    for (let i = 0; i <= n; i++) {
      const [x, y, z] = P(i / n);
      if (i % 5 === 2) { g.ball(0.15, 0xffd36a, { x, y: y - 0.2, z, sy: 1.2 }, 0); g.cyl(0.07, 0.07, 0.04, 6, ROUGE, { x, y: y - 0.05, z }); }
      else g.add(new THREE.ConeGeometry(0.22, 0.42, 3).rotateX(Math.PI).scale(1, 1, 0.15), cs[i % cs.length], { x, y: y - 0.21, z, ry });
    }
  });
}
/** Le clocheton de l'église du village (repère du bâtiment) : deux poteaux sur leur sablière, le linteau où pend la cloche, le toit d'ardoise et sa croix. */
export const clochetonVie = L => pose(L, g => {
  const c = 0xefe3c6; g.box(1.3, 0.12, 0.5, c, { y: 5.74 }); for (const x of [-0.5, 0.5]) { g.box(0.16, 1.1, 0.16, c, { x, y: 5.86 }); g.box(0.24, 0.08, 0.24, sombre(c, 0.9), { x, y: 6.9 }); }
  g.box(1.3, 0.1, 0.3, 0x5b3a1e, { y: 6.98 }); g.cone(0.85, 0.65, 4, 0x5d6f80, { y: 7.05, ry: QT / 2 }); g.box(0.05, 0.4, 0.05, OR, { y: 7.68 }); g.box(0.22, 0.05, 0.05, OR, { y: 7.9 });
}, 0, 0, 3.5);
/** La cloche de l'église, pendue à son axe (l'origine, autour de quoi vie.js la balance). */
export const clocheVie = L => pose(L, g => { g.box(0.5, 0.12, 0.14, 0x5b3a1e, { y: -0.12 }); clocheG(g, -0.12, 0.34, 0.6); });
/** Une fleur des prés (unités du plateau) : la tige, une feuille, la corolle à la hauteur y, son cœur. */
export const fleurVie = (L, c, x, y, z) => pose(L, g => { g.box(0.003, 0.014, 0.003, 0x5fa040, { y: -0.014 }); g.box(0.009, 0.002, 0.005, 0x5fa040, { x: 0.005, y: -0.008 }); g.cyl(0.013, 0.004, 0.007, 6, c, { y: -0.003 }); g.ball(0.005, c === 0xffd34d ? 0xe07a1a : 0xffd34d, { y: 0.005 }, 0); }, x, y, z);
/** Un bonhomme de neige (unités du plateau) : trois boules, chapeau, carotte, charbons, écharpe et bras de bois. */
export const bonhommeVie = (L, x, y, z) => pose(L, g => {
  const N = 0xf6f8fb; g.ball(0.036, N, { y: 0.03 }, 1); g.ball(0.026, N, { y: 0.064 }, 1); g.ball(0.018, N, { y: 0.09 }, 1);
  g.cyl(0.02, 0.02, 0.003, 8, NOIRH, { y: 0.103 }); g.cyl(0.012, 0.013, 0.02, 8, NOIRH, { y: 0.105 }); g.cyl(0.0135, 0.0135, 0.005, 8, ROUGE, { y: 0.106 });
  g.cone(0.004, 0.016, 5, 0xf08a30, { x: 0.016, y: 0.09, rz: -QT }); for (const s of [-1, 1]) { g.ball(0.003, NOIRH, { x: 0.016, y: 0.096, z: s * 0.007 }, 0); g.seg([0, 0.07, s * 0.022], [0.012, 0.086, s * 0.05], 0.002, 0x5b3a1e); }
  for (const yy of [0.056, 0.068]) g.ball(0.003, NOIRH, { x: 0.025, y: yy }, 0); g.cyl(0.017, 0.017, 0.006, 8, ROUGE, { y: 0.077 }); g.box(0.005, 0.02, 0.008, ROUGE, { x: 0.014, y: 0.058, z: 0.008 });
}, x, y, z);
/** Une traverse de la voie (unités du plateau, en travers de x), ses deux selles sous les rails. */
export const traverseVie = (L, x, y, z, cap) => pose(L, g => { g.box(0.026, 0.008, 0.13, 0x5b3a1e, { y: -0.004 }); for (const s of [-1, 1]) g.box(0.03, 0.003, 0.016, 0x3a3a40, { y: 0.004, z: s * 0.032 }); }, x, y, z, cap);
/** Un tronçon du ballast de la voie (long de l, le dessus en y) : le talus, plus sombre, sous le lit de pierres dont le gris alterne d'un tronçon à l'autre. */
export const ballastVie = (L, l, x, y, z, cap, n = 0) => pose(L, g => { g.box(l, 0.014, 0.152, 0x857f74, { y: -0.02 }); g.box(l, 0.006, 0.116, n % 2 ? 0x9a9488 : 0xa39d92, { y: -0.006 }); for (const s of [-1, 1]) g.box(l, 0.004, 0.012, 0x7a746a, { y: -0.01, z: s * 0.07, rx: s * 0.5 }); }, x, y, z, cap);
/** Un tronçon de rail long de l (selon x) : le patin, l'âme, le champignon poli par les roues. */
export const railVie = (L, l, x, y, z, cap) => pose(L, g => { g.box(l, 0.003, 0.01, 0x6a6f76, { y: -0.005 }); g.box(l, 0.005, 0.004, 0x6a6f76, { y: -0.002 }); g.box(l, 0.003, 0.007, 0xb8bcc6, { y: 0.003 }); }, x, y, z, cap);
/** Un drap sur la corde à linge (pendu par le haut, un seul matériau : seule la forme compte), tenu par deux pinces. */
export const drapVie = () => geoDe(g => { g.box(0.045, 0.05, 0.0012, 0, { y: -0.05 }); g.box(0.045, 0.004, 0.002, 0, { y: -0.05 }); for (const s of [-1, 1]) g.box(0.004, 0.008, 0.004, 0, { x: s * 0.015, y: -0.004 }); });
/** Un épi de blé haut de 0,06 (un seul matériau, teinté par instance) : la tige et l'épi. */
export const epiVie = () => geoDe(g => { g.box(0.004, 0.03, 0.004, 0); g.cone(0.011, 0.034, 4, 0, { y: 0.026 }); });
/** La flamme du bivouac (posée sur sa base, haute de 1,1 ; un seul matériau lumineux). */
export const flammeVie = () => geoDe(g => flammeG(g, 1.22, 0.55));

// ══ animations.js (deuxième passe) : pièces mobiles, dessinées autour de leur pivot comme les boîtes qu'elles remplacent
/** Un rang de bordage long de l, centré en (x, y, z), incliné comme le flanc (s : le bord) et tourné de ry : deux virures à clin et leurs abouts (tôles rivetées à l'ère industrielle : même forme, la couleur du module). */
export function bordageP(P, l, s, col, x, y, z, ry = 0) {
  const n = Math.max(1, Math.round(l / 1.3));
  const geo = geoDe(g => { for (const k of [0, 1]) g.box(l, 0.26, 0.11, k ? col : sombre(col, 0.88), { y: k ? -0.01 : -0.25, z: k * s * 0.03 }); for (let i = 0; i < n; i++) g.box(0.035, 0.5, 0.155, sombre(col, 0.7), { x: -l / 2 + (i + 0.5) * l / n, y: -0.25 }); }).rotateX(s * 0.3);
  if (ry) geo.rotateY(ry); P.g.push(geo.translate(x, y, z));
}
/** Ce qui finit la coque : la proue en pointe et son étrave, le tableau arrière et le gouvernail, la préceinte des deux bords. C : PIECES_EMPIRE.coque. */
export function proueP(P, C, L2, r0, col) {
  pose(P, g => {
    g.add(new THREE.ConeGeometry(C.lr * 0.48, 1.8, 4).rotateY(QT / 2).rotateZ(-QT).scale(1, C.h / (C.lr * 0.68), 1), col, { x: L2 * 0.9 + 0.85, y: C.h / 2 + 0.1 });
    g.seg([L2 * 0.9 + 0.15, 0.1, 0], [L2 * 0.9 + 1.8, C.h + 0.3, 0], 0.07, sombre(col, 0.7));
    g.box(0.3, C.h, C.lr * 0.7, col, { x: -L2 * 0.9 - 0.1, y: 0.1 }); for (const k of [0.33, 0.66]) g.box(0.32, 0.04, C.lr * 0.7, sombre(col, 0.75), { x: -L2 * 0.9 - 0.1, y: 0.1 + C.h * k });
    g.box(0.14, C.h * 0.8, 0.06, sombre(col, 0.6), { x: -L2 * 0.9 - 0.3, y: 0.05 });
    for (const s of [-1, 1]) { g.box(L2 * 1.6, 0.18, 0.07, 0x2b2b2b, { y: C.h - 0.34, z: s * (r0 + 0.08) }); g.box(L2 * 1.6, 0.04, 0.1, 0x4a4a4a, { y: C.h - 0.16, z: s * (r0 + 0.08) }); }
  });
}
/** Le balancier de la pompe (son axe à l'origine) : la poutre frettée, la tige du piston d'un côté, la poignée de l'autre ; fonte : à l'ère industrielle. */
export const pompeP = (P, fonte) => pose(P, g => {
  const c = fonte ? 0x3a3f44 : 0x6e4a2c; g.box(3.4, 0.22, 0.2, c, { x: 0.3, y: -0.11 }); for (const x of [-1.2, 0.3, 1.8]) g.box(0.08, 0.26, 0.24, FER, { x, y: -0.13 }); axeZ(g, 0.12, 0.4, 8, FER);
  g.cyl(0.04, 0.04, 1.3, 6, 0x3a3a3a, { x: 1.3, y: -1.3 }); g.cyl(0.1, 0.1, 0.16, 8, 0x3a3a3a, { x: 1.3, y: -1.3 }); g.box(0.08, 0.8, 0.08, c, { x: -1.3, y: -0.8 }); axeZ(g, 0.05, 0.5, 6, c, -1.3, -0.8);
});
/** Une caisse de tambour dont le fond est en (x, y, z). */
export const caisseP = (P, x, y, z, roy) => pose(P, g => caisseTambour(g, x, y, z, roy));
/** Une baguette de tambour, de l'origine vers +z. */
export const baguetteP = P => pose(P, g => { g.seg([0, 0, 0], [0, 0, 0.55], 0.03, 0x8a6a42, 6); g.ball(0.05, 0xe8dcc0, { z: 0.58 }, 0); });
/** La cloche du séminaire sous son mouton de bois (l'axe à l'origine). */
export const clocheSeminaireP = P => pose(P, g => { g.box(1.1, 0.16, 0.16, POTEAU, { y: -0.08 }); for (const k of [-1, 1]) g.box(0.05, 0.22, 0.2, FER, { x: k * 0.16, y: -0.2 }); clocheG(g, -0.08, 0.4, 0.68, 0xc9a24a); });
/** La croix de procession tenue par le premier religieux, en (x, z). */
export const croixP = (P, x, z) => pose(P, g => { g.cyl(0.035, 0.04, 2.1, 5, 0x8a6a3a, { y: 0.2 }); g.box(0.07, 0.6, 0.07, 0xc9a24a, { y: 2.3 }); g.box(0.07, 0.08, 0.5, 0xc9a24a, { y: 2.55 }); g.ball(0.07, 0xc9a24a, { y: 2.3 }, 0); }, x, 0, z);
/** Le bicorne du douanier (sur un homme de 1,9) et sa cocarde. */
export const coiffeDouanierP = P => pose(P, g => { g.box(0.44, 0.07, 0.36, NOIRH, { y: 1.8 }); g.box(0.62, 0.18, 0.1, NOIRH, { y: 1.86 }); g.box(0.4, 0.08, 0.11, NOIRH, { y: 2.02 }); g.ball(0.05, ROUGE, { x: 0.1, y: 1.95, z: 0.07 }, 0); });
/** Le bras et la serpe du coupeur de canne (de l'épaule vers +x). */
export const serpeP = P => pose(P, g => { g.box(0.2, 0.12, 0.12, PEAU, { x: 0.1, y: -0.06 }); g.box(0.3, 0.08, 0.08, BRUN, { x: 0.33, y: -0.04 }); g.box(0.4, 0.2, 0.04, 0xd9d9d9, { x: 0.68, y: -0.1 }); g.box(0.12, 0.12, 0.04, 0xd9d9d9, { x: 0.86, y: 0.08 }); });
/** Le bras du cueilleur : la manche et la main. */
export const brasP = P => pose(P, g => { g.box(0.36, 0.14, 0.14, TOILE, { x: 0.18, y: -0.07 }); g.ball(0.08, PEAU, { x: 0.46 }, 0); });
/** Le volant de la machine à vapeur (axe z) : la jante, six rayons, le moyeu, le maneton. */
export const volantP = P => pose(P, g => { g.add(new THREE.TorusGeometry(1.18, 0.13, 6, 20), 0x3a3f44); for (let k = 0; k < 3; k++) g.add(new THREE.BoxGeometry(2.3, 0.14, 0.12), 0x5a6066, { rz: k * Math.PI / 3 }); axeZ(g, 0.26, 0.36, 10, 0x5a6066); g.ball(0.1, 0xc9a24a, { x: 0.7, z: 0.2 }, 0); });
/** Le bras du manège (du pivot vers +x), sa jambe de force et le trait de la mule. */
export const brasManegeP = P => pose(P, g => { g.box(2.3, 0.16, 0.16, POTEAU, { x: 1.15, y: -0.08 }); g.cyl(0.14, 0.16, 0.5, 8, 0x5b3a1e, { y: -0.3 }); g.seg([0.1, -0.55, 0], [1.1, -0.06, 0], 0.04, 0x5b3a1e); g.seg([2.2, -0.08, 0], [2.0, -0.7, 0], 0.02, 0xc9b27a); });
/** La cuillère du cuisinier (de la main vers −x, le cuilleron au bout). */
export const cuillereP = P => pose(P, g => { g.seg([0, 0, 0], [-0.78, 0, 0], 0.03, 0x8a6a42, 6); g.cyl(0.1, 0.07, 0.07, 6, 0x8a6a42, { x: -0.86, y: -0.05 }); });
/** Une main de trois cartes en éventail. */
export const cartesP = P => pose(P, g => { for (const k of [-1, 0, 1]) g.box(0.2, 0.36, 0.012, k ? BLANC : 0xf2e6c4, { x: k * 0.05, y: -0.2, z: k * 0.014, rz: -k * 0.28 }); g.box(0.06, 0.06, 0.016, ROUGE, { y: 0 }); });
/** La couverture d'un dormeur, bombée sur sa poitrine (elle se soulève) ; selonX : couché selon x, sinon selon z. */
export const poitrineP = (P, col, selonX = false) => pose(P, g => { g.ball(0.5, col, selonX ? { sx: 1.1, sy: 0.4, sz: 0.62 } : { sx: 0.7, sy: 0.4, sz: 1.1 }, 1); g.box(selonX ? 0.08 : 0.66, 0.03, selonX ? 0.6 : 0.08, sombre(col), { y: 0.165 }); });

// ══ chantiers.js (deuxième passe)
const BOISC = 0x8a6a42;
/** La massette du maçon (sur un ouvrier de 1,8). */
export const massetteP = P => pose(P, g => { g.cyl(0.03, 0.035, 0.6, 5, BOISC, { x: 0.35, y: 0.9, z: 0.2 }); g.box(0.22, 0.14, 0.14, 0x6b6f75, { x: 0.35, y: 1.45, z: 0.2 }); });
/** La banderole du piquet de grève, tendue entre deux piquets (z = 6,6), ses slogans des deux côtés. */
export const banderoleGreveP = L => pose(L, g => {
  for (const x of [-1.6, 1.6]) { g.cyl(0.04, 0.05, 2.05, 5, BOISC, { x }); g.ball(0.06, BOISC, { x, y: 2.05 }, 0); }
  g.box(3.2, 0.9, 0.03, 0xf2efe6, { y: 1.05 }); for (const y of [1.05, 1.91]) g.box(3.2, 0.04, 0.045, 0xd9d4c8, { y });
  for (const s of [-1, 1]) { g.box(0.9, 0.18, 0.012, 0xd9573b, { x: -0.7 * s, y: 1.66, z: s * 0.02 }); g.box(1.1, 0.18, 0.012, 0xd9573b, { x: 0.7 * s, y: 1.41, z: s * 0.02 }); g.box(0.7, 0.08, 0.012, NOIR, { x: -0.6 * s, y: 1.22, z: s * 0.02 }); }
}, 0, 0, 6.6);
/** La pancarte d'un gréviste : le manche, le panneau de couleur c, trois lignes de slogan. */
export const pancarteP = (P, c) => pose(P, g => { g.cyl(0.03, 0.03, 1.4, 5, BOISC, { x: 0.3, y: 0.8, z: 0.15 }); g.box(0.7, 0.5, 0.04, c, { x: 0.3, y: 2.05, z: 0.15 }); for (const [y, w] of [[2.4, 0.5], [2.27, 0.36], [2.14, 0.44]]) g.box(w, 0.06, 0.06, c === 0xd9573b ? BLANC : NOIR, { x: 0.3, y, z: 0.15 }); });
/** Le brasero du piquet : un fût percé sur trois pieds, ses braises (la flamme reste une pièce du module). */
export const braseroP = (L, x, z) => pose(L, g => {
  for (const a of [0, 2.1, 4.2]) g.seg([Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], [Math.cos(a) * 0.24, 0.14, Math.sin(a) * 0.24], 0.03, 0x2b2b2b);
  g.cyl(0.35, 0.3, 0.46, 8, 0x3a3a3a, { y: 0.12 }); g.cyl(0.365, 0.365, 0.04, 8, 0x55504a, { y: 0.56 }); g.cyl(0.3, 0.3, 0.02, 8, 0xd96a2a, { y: 0.585 });
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; g.box(0.07, 0.07, 0.02, 0xff8a2a, { x: Math.sin(a) * 0.325, y: 0.28 + (k % 2) * 0.12, z: Math.cos(a) * 0.325, ry: a }); }
}, x, 0, z);
/** La flamme du brasero (son pied à l'origine). */
export const flammeBraseroP = P => pose(P, g => flammeG(g, 0.67, 0.3));
/** La pancarte au soleil rouge des antinucléaires. */
export const pancarteSoleilP = P => pose(P, g => {
  g.cyl(0.03, 0.03, 1.5, 5, BOISC, { x: 0.3, y: 0.75, z: 0.15 }); axeZ(g, 0.42, 0.05, 14, 0xf2c94c, 0.3, 2.4, 0.15); axeZ(g, 0.19, 0.07, 10, 0xd9322a, 0.3, 2.4, 0.15);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.add(new THREE.BoxGeometry(0.1, 0.035, 0.07), 0xd9322a, { x: 0.3 + Math.cos(a) * 0.31, y: 2.4 + Math.sin(a) * 0.31, z: 0.15, rz: a }); }
});
/** La grille de la centrale (z = 6, de −4 à 4) : muret, poteaux à pointe, barreaux, deux lisses, un panneau jaune. */
export const grilleP = L => pose(L, g => {
  const c = 0x8d96a0; g.box(8.2, 0.12, 0.16, 0xb5b0a4);
  for (let x = -4; x <= 4; x++) { g.box(0.09, 1.3, 0.09, c, { x }); g.cone(0.07, 0.12, 4, c, { x, y: 1.3, ry: QT / 2 }); }
  for (let k = 0; k < 32; k++) if (k % 4 !== 0) g.box(0.03, 1.05, 0.03, c, { x: -4 + k * 0.25, y: 0.12 });
  for (const y of [0.3, 1.15]) g.box(8.1, 0.05, 0.05, c, { y }); g.box(0.5, 0.4, 0.02, 0xf2c94c, { x: 1.5, y: 0.55, z: 0.06 }); g.box(0.2, 0.2, 0.025, NOIR, { x: 1.5, y: 0.65, z: 0.06 });
}, 0, 0, 6);
/** La banderole portée à deux (de x = 0 à 2,2), ses deux hampes. */
export const banderolePorteeP = P => pose(P, g => {
  for (const x of [0.04, 2.16]) g.cyl(0.03, 0.03, 1.3, 5, BOISC, { x, y: 0.85, z: 0.2 }); g.box(2.2, 0.7, 0.03, 0xf2efe6, { x: 1.1, y: 1.35, z: 0.2 });
  for (const s of [-1, 1]) { g.box(1.4, 0.18, 0.012, 0xd9322a, { x: 1.1, y: 1.68, z: 0.2 + s * 0.02 }); g.box(0.9, 0.08, 0.012, NOIR, { x: 1.1, y: 1.5, z: 0.2 + s * 0.02 }); }
});
/** Le porte-voix (l'embouchure vers −x, le pavillon vers +x), sa poignée. */
export const porteVoixP = P => pose(P, g => { g.cyl(0.07, 0.2, 0.4, 8, 0xf6f6f1, { x: 0.6, y: 1.55, z: 0.2, rz: QT }); g.cyl(0.21, 0.21, 0.04, 8, ROUGE, { x: 0.6, y: 1.55, z: 0.2, rz: QT }); g.box(0.05, 0.16, 0.05, NOIR, { x: 0.32, y: 1.37, z: 0.2 }); });
/** La rampe du gyrophare d'un fourgon (centrée ; le module la fait clignoter). */
export const gyrophareP = P => pose(P, g => { g.box(0.44, 0.04, 0.22, NOIR, { y: -0.075 }); for (const s of [-1, 1]) g.cyl(0.08, 0.09, 0.11, 8, 0x3f8fff, { x: s * 0.12, y: -0.035 }); g.box(0.06, 0.08, 0.14, 0xdfe6ea, { y: -0.035 }); });

// ══ antiques.js : les aides des bâtiments et des bivouacs antiques (cases de 10 ; un personnage ≈ 1,9 ; tout ce qui marche vers +x)
/** Un toit à deux pans posé en (x, y, z) : largeur w (selon x), longueur d (selon z, le faîtage), hauteur h ; la faîtière, les rives et deux liteaux plus sombres. */
export function pignonP(L, w, d, h, col, x, y, z, ry = 0) {
  pose(L, g => {
    const s = sombre(col); g.roof(d, w, h, col, { ry: QT }); g.box(0.16, 0.1, d + 0.1, s, { y: h - 0.07 });
    for (const k of [-1, 1]) { for (const e of [-1, 1]) g.seg([k * w / 2, 0, e * d / 2], [0, h, e * d / 2], 0.045, s); for (const u of [0.35, 0.68]) g.seg([k * w / 2 * (1 - u), h * u + 0.02, -d / 2], [k * w / 2 * (1 - u), h * u + 0.02, d / 2], 0.025, s); }
  }, x, y, z, ry);
}
/** Un cavalier antique : la monture du moteur, la figurine en selle, casque de couleur tete, bouclier rond, lance. */
export function cavalierP(P, x, z, robe, tunique, tete, bouclier) {
  const k = 42;
  pose(P, g => { KIT.cavalierF(g, 0, 0, { habit: tunique, bas: tunique, coiffe: 'plat', coiffeC: tete, buffle: false, arme: 'lance', bouclier, rond: true, robe, selle: 0x5a3a22 }, k, QT); g.ball(0.0078 * k, tete, { y: 0.0715 * k, sy: 0.75 }, 0); }, x, 0, z);
}
/** Une maison ronde gauloise de rayon r, murs hauts de hm, porte vers +z : torchis entre les poteaux, sablière, toit conique de chaume à bourrelet, faîte lié. */
export function maisonRondeP(L, x, z, r = 2.6, hm = 2.9) {
  pose(L, g => {
    const H = r * 1.45 + 0.25, R = r + 0.7;
    g.cyl(r, r * 1.02, hm, 14, TORCHIS); for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * Math.PI * 2; g.box(0.22, hm, 0.22, POTEAU, { x: Math.sin(a) * r, z: Math.cos(a) * r, ry: a }); }
    g.cyl(r + 0.07, r + 0.07, 0.2, 14, POTEAU, { y: hm - 0.12 }); g.box(1.0, 1.6, 0.3, 0x4a3322, { z: r - 0.05 }); g.box(1.4, 0.2, 0.36, POTEAU, { y: 1.6, z: r - 0.04 }); for (const s of [-1, 1]) g.box(0.2, 1.6, 0.36, POTEAU, { x: s * 0.6, z: r - 0.04 });
    g.cyl(R - 0.1, R + 0.05, 0.32, 14, CHAUME2, { y: hm - 0.05 }); g.cone(R - 0.1, H, 14, CHAUME, { y: hm + 0.2 });
    for (const u of [0.3, 0.6]) g.cyl((R - 0.1) * (1 - u) - 0.02, (R - 0.1) * (1 - u) + 0.07, 0.14, 14, CHAUME2, { y: hm + 0.2 + H * u - 0.07 });
    g.cone(0.4, 0.6, 8, CHAUME2, { y: hm + 0.05 + r * 1.45 }); for (const a of [0, 2.1, 4.2]) g.seg([Math.cos(a) * 0.3, hm + r * 1.45, Math.sin(a) * 0.3], [-Math.cos(a) * 0.25, hm + r * 1.45 + 0.75, -Math.sin(a) * 0.25], 0.03, POTEAU);
  }, x, 0, z);
}
/** Une maison longue à colombages (faîtage selon x, porte vers +z) : poteaux, écharpes et sablières sur le torchis, toit de chaume à deux pans, cornes de faîtage. */
export function maisonLongueP(L, x, z, lg = 7.4, pf = 3.6, hm = 2.2) {
  pose(L, g => {
    const Z = pf / 2 + 0.02, W = pf + 1.2, D = lg + 1, s = CHAUME2;
    g.box(lg, hm, pf, TORCHIS);
    for (const c of [-1, 1]) {
      for (let k = 0; k <= 6; k++) g.box(0.24, hm + 0.05, 0.24, POTEAU, { x: -lg / 2 + k * lg / 6, z: c * Z });
      for (const k of [0, 5]) g.seg([-lg / 2 + k * lg / 6, 0.1, c * (Z + 0.06)], [-lg / 2 + (k + 1) * lg / 6, hm - 0.1, c * (Z + 0.06)], 0.05, POTEAU);
      g.box(lg + 0.1, 0.22, 0.26, POTEAU, { y: hm - 0.11, z: c * Z }); g.box(0.5, 0.4, 0.08, 0x3a2a1c, { x: c * lg / 4, y: 1.1, z: Z + 0.1 });
      g.seg([c * D / 2, hm + 2.7, -0.3], [c * D / 2, hm + 3.5, 0.35], 0.04, POTEAU); g.seg([c * D / 2, hm + 2.7, 0.3], [c * D / 2, hm + 3.5, -0.35], 0.04, POTEAU);
    }
    g.box(1.1, 1.6, 0.3, 0x4a3322, { z: pf / 2 }); g.box(1.5, 0.2, 0.34, POTEAU, { y: 1.6, z: pf / 2 });
    g.roof(D, W, 3, CHAUME, { y: hm }); g.box(D + 0.1, 0.12, 0.2, s, { y: hm + 2.92 });
    for (const k of [-1, 1]) for (const u of [0.02, 0.36, 0.68]) g.box(D, 0.08, 0.16, s, { y: hm + 3 * u, z: k * W / 2 * (1 - u) });
  }, x, 0, z);
}
/** La couche d'un dormeur étendu selon x, la tête vers −x (la poitrine qui se soulève reste une pièce du module). */
export const dormeurP = (L, x, z, cheveux) => pose(L, g => { const b = boites(g); b(1.5, 0.3, 0.7, 0x7a6a52, 0, 0.13); b(0.3, 0.2, 0.6, 0xb0a080, -0.95, 0.13); g.ball(0.24, PEAU, { x: -0.9, y: 0.55 }, 1); if (cheveux) g.ball(0.25, cheveux, { x: -1, y: 0.58, sx: 0.7 }, 1); }, x, 0, z);
/** La flamme d'un feu, d'une torche (centrée, haute de 0,9 s). */
export const flammeP = (P, s = 1, y = 0) => pose(P, g => flammeG(g, s, y));
/** Le manche d'une torche plantée en (x, z) : la hampe, la filasse, son panier de fer. */
export const torcheP = (L, x, z) => pose(L, g => { g.cyl(0.07, 0.09, 2.05, 5, POTEAU); g.cyl(0.13, 0.09, 0.22, 6, 0x3a3024, { y: 2.0 }); g.cyl(0.15, 0.15, 0.04, 6, FER, { y: 2.08 }); }, x, 0, z);
/** Cinq rondins couchés selon z, leurs bouts clairs, calés par deux piquets. */
export const tasDeBoisP = (L, x, z) => pose(L, g => {
  for (let k = 0; k < 5; k++) { const lx = (k % 3) * 0.38 - 0.38 + (k > 2 ? 0.19 : 0), y = 0.2 + (k > 2 ? 0.33 : 0); axeZ(g, 0.18, 1.6, 6, k % 2 ? 0x8a6a42 : 0x7a5a38, lx, y); axeZ(g, 0.13, 1.62, 6, 0xc9a878, lx, y); }
  for (const s of [-1, 1]) g.box(0.08, 0.6, 0.08, POTEAU, { x: s * 0.62, y: 0 });
}, x, 0, z);
/** Un cyprès (il se balance : une pièce) : le tronc, trois étages de feuillage sombre. */
export const cypresP = P => pose(P, g => { g.cyl(0.15, 0.2, 0.8, 5, POTEAU); g.cone(0.7, 2.2, 7, 0x2f5a58, { y: 0.6 }); g.cone(0.56, 1.8, 7, 0x356a5c, { y: 1.9 }); g.cone(0.36, 1.3, 7, 0x2f5a58, { y: 3.3 }); });
/** Un étal : la table sur tréteaux et ses denrées, quatre poteaux, le toit à deux pans (faîtage selon x). */
export const etalP = (L, x, z, toit = CHAUME) => {
  pose(L, g => {
    g.box(2.4, 0.1, 1.2, 0x8a6a42, { y: 0.8 }); for (const s of [-1, 1]) { g.seg([s * 0.9, 0, -0.45], [s * 0.9, 0.8, 0.3], 0.05, POTEAU); g.seg([s * 0.9, 0, 0.45], [s * 0.9, 0.8, -0.3], 0.05, POTEAU); }
    for (const [dx, dz] of [[-1.1, -0.6], [1.1, -0.6], [-1.1, 0.6], [1.1, 0.6]]) g.box(0.12, 2.4, 0.12, POTEAU, { x: dx, z: dz });
    [0xd9573b, 0xe0c070, 0x7fb23c, 0xb5552a].forEach((c, k) => g.ball(0.17, c, { x: -0.8 + k * 0.5, y: 1.02, z: 0.2 - (k % 2) * 0.4, sy: 0.8 }, 0)); g.cyl(0.16, 0.12, 0.34, 8, 0xb5552a, { x: 0.9, y: 0.9, z: 0.3 });
  }, x, 0, z);
  pignonP(L, 1.8, 2.8, 0.8, toit, x, 2.4, z, QT);
};
/** Une charrette bâchée sans attelage, tournée de ry : la caisse, quatre roues, la bâche sur ses arceaux, le timon posé. */
export const charretteBacheeP = (L, x, z, ry, toile = 0xe8dcc0) => pose(L, g => {
  const arc = (r, l, c, lx) => g.add(new THREE.CylinderGeometry(r, r, l, 10, 1, false, -QT, Math.PI).rotateZ(QT), c, { x: lx, y: 1.15 });
  g.box(2.2, 0.5, 1.2, 0x8a6a42, { y: 0.65 }); for (const k of [-0.6, 0, 0.6]) for (const s of [-1, 1]) g.box(0.08, 0.5, 0.06, POTEAU, { x: k, y: 0.65, z: s * 0.61 });
  arc(0.62, 2.1, toile, 0); for (const lx of [-0.95, 0, 0.95]) arc(0.645, 0.08, sombre(toile, 0.8), lx);
  for (const [dx, dz] of [[-0.7, -0.65], [0.7, -0.65], [-0.7, 0.65], [0.7, 0.65]]) roue(g, dx, 0.42, dz, 0.42, POTEAU);
  g.seg([1.1, 0.7, 0], [1.9, 0.2, 0], 0.04, POTEAU);
}, x, 0, z, ry);

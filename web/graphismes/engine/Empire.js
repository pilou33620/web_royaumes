// ─────────────────────────────────────────────────────────────
//  1789 · Révolution et Empire : les bâtiments de l'époque, dessinés pour ce moteur (ils remplacent ceux de web_engine).
//  Même vocabulaire que models.js : un modèle = { body, win (s'allume la nuit), neon, parts (pièces animées), emitters (fumées) }.
//  Chaque modèle reçoit (rng, variante, couleur du royaume) ; le côté de l'eau des bâtiments de côte est en +z.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, feuillage } from './shared.js'; // feuillage : les arbres suivent la saison
import { Geo, nouveauModele as M, rot, geoDe, passant, trajet, tour6, monte, balance, helice, animer as A } from './models.js';

let MURS = [0xe9e0ca, 0xddd3bc, 0xefe7d6, 0xe6d2b0, 0xf2e6cc], ARDOISE = [0x5d6f80, 0x58606c, 0x6a7a8c], TUILE = [0xc4493a, 0xb8553a, 0xcf6a45];
let VOLETS = [0x6f8f6a, 0x7a95b0, 0x9a5a4a, 0xe8e2d8, 0x5a7a8a], CHAUME = [0xc9a85a, 0xb8964a, 0xd4b468];
const BOIS = 0x8a5a3a, BRUN = 0x5b3a1e, PIERRE = 0xbcb6a8, PAVE = 0xb9ad94, NOIR = 0x3d3a44, OR = 0xe2b84a, VITRE = 0xffe2a8, VERT = 0x7fb23c, BUIS = 0x4f8a3a, EAU = 0x5fc0ee, FER = 0x4a4654, BLANC = 0xf4f1ea, ROUGE = 0xc8402f;
let BLEU = 0x2f5fa8;                                  // l'habit des soldats et des gardes
let FORME = 'mansarde', COLOMB = 0, BRIQUE = [0xb7634a, 0xa8553c, 0xc07a5a], DRAPEAU = [0x2f5fa8, BLANC, ROUGE];

/** Le style de chaque époque qui partage ces bâtiments : murs, toits (« ARDOISE » : le toit des beaux bâtiments), volets, forme de toit par défaut,
 *  part de colombages, brique des ateliers, habit des soldats, drapeau. Les modèles lisent ces valeurs au moment où on les assemble. */
const STYLES = {
  ancien: { MURS: [0xf1e4c4, 0xead7b0, 0xf6eedb, 0xe6d2b0], ARDOISE: [0xa8553a, 0xb8903f, 0x8a5a3a], TUILE: [0xc9a14f, 0xb8903f, 0xa8553a], VOLETS: [0x5b3a1e, 0x7a5a3a, 0x6f8f6a, 0x8a3a2a], CHAUME: [0xc9a85a, 0xb8964a, 0xd4b468], FORME: 'pignon', COLOMB: 0.6, BRIQUE: [0xc9a880, 0xd9c9a8, 0xb89a70], BLEU: 0xd8d2c8, DRAPEAU: [BLANC, 0xe2b84a, BLANC] },
  lumieres: { MURS: [0xf6eedb, 0xf1e2c2, 0xfaf6ee, 0xf2e0c8], ARDOISE: [0xd9573b, 0x6a7a8c, 0xc4493a], TUILE: [0xd9573b, 0xe07a3a, 0xc4493a], VOLETS: [0x7a95b0, 0x6f8f6a, 0xe8e2d8, 0x9aa8b8], CHAUME: [0xc9a85a, 0xb8964a, 0xd4b468], FORME: 'croupe', COLOMB: 0.2, BRIQUE: [0xd9c9a8, 0xc9a880, 0xe6d2b0], BLEU: 0xe8e2d8, DRAPEAU: [BLANC, 0xe2b84a, BLANC] },
  empire: { MURS, ARDOISE, TUILE, VOLETS, CHAUME, FORME, COLOMB, BRIQUE, BLEU, DRAPEAU },
  gaulois: { MURS: [0xd9c9a8, 0xc9b088, 0xe0d0b0, 0xcdb890], ARDOISE: [0xc9a85a, 0xb8964a, 0xa88a4a], TUILE: [0xb8964a, 0xa88a4a, 0xc9a85a], VOLETS: [0x5b3a1e], CHAUME: [0xc9a85a, 0xb8964a, 0xa88a4a], FORME: 'chaume', COLOMB: 0, BRIQUE: [0xc9b088], BLEU: 0x3a6a4a, DRAPEAU: [0xc8402f, 0xe2b84a, 0xc8402f] },
  romain: { MURS: [0xf4ecd8, 0xefe0c0, 0xf8f2e4, 0xe8d0a8], ARDOISE: [0xc4593a, 0xb8553a, 0xcf6a45], TUILE: [0xc4593a, 0xb8553a, 0xcf6a45], VOLETS: [0x8a5a3a], CHAUME: [0xc9a85a, 0xb8964a, 0xd4b468], FORME: 'pignon', COLOMB: 0, BRIQUE: [0xd8a070, 0xc98a5a], BLEU: 0xc8402f, DRAPEAU: [0xc8402f, 0xe2b84a, 0xc8402f] },
  industrie: { MURS: [0xb7634a, 0xa8553c, 0xc07a5a, 0xc9a880, 0xd8cdb4], ARDOISE: [0x58606c, 0x5d6f80, 0x6b6470], TUILE: [0x8a4a3a, 0x9a5a45, 0x6b6470], VOLETS: [0x4a5a4a, 0x5a6a7a, 0x3d3a44, 0xe8e2d8], CHAUME: [0xb8964a, 0xa8864a, 0xc9a85a], FORME: 'pignon', COLOMB: 0, BRIQUE: [0xa8553c, 0x9a4a36, 0xb7634a], BLEU: 0x2a3f7a, DRAPEAU: [0x2f5fa8, BLANC, ROUGE] },
};
STYLES.inde = { ...STYLES.lumieres, MURS: [0xf2e4c8, 0xecd0a4, 0xe8b890], ARDOISE: [0xb8553c], TUILE: [0xb8553c, 0xc06a48], BLEU: 0xc8402f, DRAPEAU: [0xf08a24, 0xf6f1e6, 0x3a7a4a] }; // (les villes d'Inde : QuartiersInde.js)
STYLES.ottoman = { ...STYLES.lumieres, MURS: [0xf2e8d4, 0xe8d8b8, 0xd8a888], ARDOISE: [0x8a97a4], TUILE: [0xb8553a, 0xc4633f], BLEU: 0xb8302a, DRAPEAU: [0xb8302a, 0xf6f1e6, 0xb8302a] };   // (les villes d'Orient : QuartiersOrient.js)
STYLES.maghreb = { ...STYLES.lumieres, MURS: [0xf8f4ea, 0xf0e2c0, 0xe2bc8c], ARDOISE: [0xe2bc8c], TUILE: [0xe2bc8c, 0xf0e2c0], BLEU: 0xf0e8d4, DRAPEAU: [0xb8302a, 0x2f8a6a, 0xb8302a] };
// la tenue des soldats et des gardes de ces styles : cipayes et soldats d'Orient en turban, janissaires au haut bonnet blanc
const TENUES = { inde: { habit: 0xc8402f, bas: BLANC, coiffe: 'turban', peau: 0xb07a50, arme: 'fusil', revers: BLANC }, ottoman: { habit: 0xb8302a, bas: 0x3a5a8a, coiffe: 'bonnet', coiffeC: BLANC, plumet: OR, arme: 'fusil', buffle: false }, maghreb: { habit: 0xf0e8d4, bas: 0xb8302a, coiffe: 'turban', peau: 0xc89468, arme: 'fusil', buffle: false } };
let ERE = 'empire';
function style(ep) { ERE = ep; const S = STYLES[ep]; ({ MURS, ARDOISE, TUILE, VOLETS, CHAUME, FORME, COLOMB, BRIQUE, BLEU, DRAPEAU } = S); }
const ROY = '#2f5fa8';

// ── Le kit
/** Un repère local posé en (x, z), tourné de ry, au niveau y0 : b (pièce), w (vitre), et les toits. */
function cadre(m, x = 0, z = 0, ry = 0, y0 = 0) {
  const p = (lx, lz) => { const r = rot(lx, lz, ry); return { x: x + r.x, z: z + r.z }; };
  const F = {
    m, ry, y0, p,
    b: (w, h, d, c, lx = 0, lz = 0, y = 0, o = {}) => (m.body.box(w, h, d, c, { ...p(lx, lz), y: y0 + y, ry: ry + (o.ry || 0), rx: o.rx, rz: o.rz }), F),
    w: (w, h, d, lx = 0, lz = 0, y = 0, c = VITRE) => (m.win.box(w, h, d, c, { ...p(lx, lz), y: y0 + y, ry }), F),
    cyl: (rt, rb, h, n, c, lx = 0, lz = 0, y = 0) => (m.body.cyl(rt, rb, h, n, c, { ...p(lx, lz), y: y0 + y, ry }), F),
    cone: (r, h, n, c, lx = 0, lz = 0, y = 0) => (m.body.cone(r, h, n, c, { ...p(lx, lz), y: y0 + y, ry }), F),
    ball: (r, c, lx = 0, lz = 0, y = 0, sy = 1) => (m.body.ball(r, c, { ...p(lx, lz), y: y0 + y, sy }, 1), F),
    /** Toit à deux pans (faîtage le long de x ; tourne : le long de z). */
    toit: (w, d, h, c, lx = 0, lz = 0, y = 0, tourne = false) => (tourne ? m.body.roof(d, w, h, c, { ...p(lx, lz), y: y0 + y, ry: ry + Math.PI / 2 }) : m.body.roof(w, d, h, c, { ...p(lx, lz), y: y0 + y, ry }), F),
    /** Tronc de pyramide (k : part du sommet) : croupe, brisis de mansarde, flèche. */
    tronc: (w, d, h, k, c, lx = 0, lz = 0, y = 0) => (m.body.add(new THREE.CylinderGeometry(k, 1, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2, 0), c, { ...p(lx, lz), y: y0 + y, ry, sx: w / Math.SQRT2, sz: d / Math.SQRT2 }), F),
  };
  m.height = Math.max(m.height, y0 + 0.3);
  return F;
}
/** Fenêtres à volets sur les deux façades (±z) d'un corps de logis, par étages. */
function fenetres(F, w, d, y, h, cols, rows, volet, lx = 0, lz = 0, cotes = [1, -1]) {
  const fw = Math.min(0.03, w / cols * 0.42), fh = h / rows * 0.55;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const s of cotes) {
    const X = lx - w / 2 + (c + 0.5) * w / cols, Y = y + (r + 0.28) * h / rows, Z = lz + s * (d / 2 + 0.002);
    F.w(fw, fh, 0.006, X, Z, Y); F.b(fw + 0.012, 0.005, 0.012, BLANC, X, Z, Y - 0.005);
    if (volet != null) for (const k of [-1, 1]) F.b(fw * 0.45, fh, 0.004, volet, X + k * fw * 0.78, Z, Y);
  }
}
/** Un corps de logis : murs, soubassement, corniche, fenêtres à volets, porte, toit (pignon, mansarde, croupe, chaume), lucarnes, cheminées. */
function logis(F, rng, w, d, h, o = {}) {
  const mur = o.mur ?? rng.pick(MURS), toit = o.toit ?? rng.pick(ARDOISE), et = o.etages ?? Math.max(1, Math.round(h / 0.075)), forme = o.forme || FORME, lx = o.lx || 0, lz = o.lz || 0, y = o.y || 0;
  F.b(w, h, d, mur, lx, lz, y).b(w + 0.01, 0.014, d + 0.01, PIERRE, lx, lz, y).b(w + 0.014, 0.01, d + 0.014, BLANC, lx, lz, y + h - 0.01);
  if (o.colombage ?? (COLOMB > 0 && forme === 'pignon' && !o.mur && rng() < COLOMB)) for (const s of [1, -1]) {
    const n = Math.round(w / 0.05);
    for (let k = 0; k <= n; k++) F.b(0.006, h, 0.004, BRUN, lx - w / 2 + k * w / n, lz + s * (d / 2 + 0.001), y);
    for (let e = 0; e <= et; e++) F.b(w, 0.006, 0.004, BRUN, lx, lz + s * (d / 2 + 0.001), y + Math.min(h - 0.006, e * h / et));
    for (let k = 0; k < n; k += 2) F.b(0.005, h / et * 1.05, 0.004, BRUN, lx - w / 2 + (k + 0.5) * w / n, lz + s * (d / 2 + 0.0015), y + h * (1 - 1 / et), { rz: (k % 4 ? 1 : -1) * 0.45 });
  }
  if (o.fen !== false) fenetres(F, w * (o.porte === false ? 0.9 : 0.86), d, y + 0.012, h - 0.02, o.cols || Math.max(2, Math.round(w / 0.065)), et, o.volet === undefined ? rng.pick(VOLETS) : o.volet, lx, lz);
  if (o.porte !== false) { F.b(0.03, 0.055, 0.008, o.porteC || BRUN, lx + (o.porteX ?? 0), lz + d / 2 + 0.003, y).b(0.044, 0.008, 0.02, PIERRE, lx + (o.porteX ?? 0), lz + d / 2 + 0.012, y).b(0.04, 0.006, 0.012, BLANC, lx + (o.porteX ?? 0), lz + d / 2 + 0.004, y + 0.057); }
  let top = y + h;
  if (forme === 'mansarde') {
    F.tronc(w + 0.02, d + 0.02, 0.06, 0.8, toit, lx, lz, top).tronc(w * 0.8 + 0.016, d * 0.8 + 0.016, 0.03, 0.35, toit, lx, lz, top + 0.06);
    const n = o.lucarnes ?? Math.max(1, Math.round(w / 0.09));
    for (let k = 0; k < n; k++) for (const s of [1, -1]) { const X = lx - w / 2 + (k + 0.5) * w / n; F.b(0.03, 0.035, 0.03, mur, X, lz + s * (d / 2 - 0.012), top + 0.008).toit(0.036, 0.036, 0.014, toit, X, lz + s * (d / 2 - 0.012), top + 0.043, true).w(0.016, 0.02, 0.006, X, lz + s * (d / 2 + 0.004), top + 0.014); }
    top += 0.09;
  } else if (forme === 'croupe') { F.tronc(w + 0.024, d + 0.024, d * 0.42, 0.2, toit, lx, lz, top); top += d * 0.42; }
  else if (forme === 'chaume') { F.toit(w + 0.04, d + 0.06, d * 0.62, toit, lx, lz, top - 0.004).b(w + 0.03, 0.012, 0.03, 0x8a7240, lx, lz, top + d * 0.6); top += d * 0.62; }
  else if (forme === 'plat') { F.b(w + 0.016, 0.014, d + 0.016, PIERRE, lx, lz, top); top += 0.014; }
  else { F.toit(w + 0.02, d + 0.03, d * 0.45, toit, lx, lz, top); top += d * 0.45; }
  const nc = o.cheminees ?? 1;
  for (let k = 0; k < nc; k++) { const X = lx + (nc === 1 ? w * 0.28 : -w * 0.32 + k * w * 0.64 / (nc - 1)); F.b(0.026, 0.07, 0.026, 0xa0583e, X, lz - d * 0.1, top - 0.04).b(0.032, 0.008, 0.032, 0x6a3a2a, X, lz - d * 0.1, top + 0.03); if (o.fumee && k === 0) { const q = F.p(X, lz - d * 0.1); F.m.emitters.push({ x: q.x, y: F.y0 + top + 0.045, z: q.z, type: 'smoke', rate: o.fumee }); } }
  F.m.height = Math.max(F.m.height, F.y0 + top + 0.05);
  return top;
}
function arbre(m, x, z, s = 1, c = null) { m.body.cyl(0.008 * s, 0.012 * s, 0.08 * s, 5, 0x7a5236, { x, z }); const [k, f] = feuillage(c ?? [0x8fb63c, 0xa4c23f, 0x7aa63e, 0xc4cc48][Math.abs(Math.round((x * 7 + z * 13) * 10)) % 4], x, z); m.body.ball(0.06 * s * f, k, { x, y: 0.12 * s, z }, 1); m.body.ball(0.04 * s * f, k, { x: x + 0.03 * s, y: 0.1 * s, z: z + 0.02 * s }, 1); }
function lanterne(m, x, z, h = 0.16) {
  if (ERE === 'ancien') { m.body.cyl(0.005, 0.007, h, 4, BRUN, { x, z }); m.body.box(0.04, 0.005, 0.005, BRUN, { x: x + 0.02, y: h, z }); m.win.box(0.014, 0.02, 0.014, 0xffc070, { x: x + 0.036, y: h - 0.024, z }); return; }               // lanterne pendue à une potence de bois
  if (ERE === 'industrie') { m.body.cyl(0.005, 0.009, h + 0.03, 6, 0x2a3a2e, { x, z }); m.body.box(0.06, 0.004, 0.004, 0x2a3a2e, { x, y: h + 0.02, z }); for (const s of [-1, 1]) { m.win.box(0.014, 0.02, 0.014, 0xfff0c0, { x: x + s * 0.03, y: h, z }); m.body.box(0.018, 0.004, 0.018, 0x2a3a2e, { x: x + s * 0.03, y: h + 0.02, z }); } return; } // bec de gaz en fonte à deux branches
  m.body.cyl(0.004, 0.006, h, 4, FER, { x, z }); m.body.box(0.02, 0.004, 0.02, FER, { x, y: h + 0.022, z }); m.win.box(0.014, 0.02, 0.014, VITRE, { x, y: h, z });
}
function tonneaux(m, x, z, n = 3) { for (let k = 0; k < n; k++) { const X = x + (k % 2) * 0.034, Z = z + (k > 1 ? 0.032 : 0); m.body.cyl(0.014, 0.014, 0.04, 8, BOIS, { x: X, z: Z }); m.body.cyl(0.0155, 0.0155, 0.005, 8, NOIR, { x: X, y: 0.008, z: Z }); m.body.cyl(0.0155, 0.0155, 0.005, 8, NOIR, { x: X, y: 0.028, z: Z }); } }
function caisses(m, x, z, n = 3) { for (let k = 0; k < n; k++) m.body.box(0.04, 0.035, 0.04, k % 2 ? 0x9a6a42 : 0xb08a5a, { x: x + (k % 2) * 0.045, y: k > 1 ? 0.035 : 0, z: z + (k === 1 ? 0.01 : 0), ry: k * 0.3 }); }
function sacs(m, x, z, n = 4) { for (let k = 0; k < n; k++) m.body.ball(0.018, 0xd8c9a0, { x: x + (k % 2) * 0.03, y: 0.012 + (k > 1 ? 0.02 : 0), z: z + (k % 3) * 0.012, sy: 0.7 }, 1); }
function banc(m, x, z, ry = 0) { m.body.box(0.07, 0.006, 0.022, BOIS, { x, y: 0.02, z, ry }); m.body.box(0.06, 0.02, 0.006, PIERRE, { x, z, ry }); }
function haie(m, x0, z0, x1, z1, h = 0.03, c = BUIS) { const L = Math.hypot(x1 - x0, z1 - z0); m.body.box(L, h, 0.03, c, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }); }
function pave(m, w, d, x = 0, z = 0, ry = 0, c = PAVE) { m.body.box(w, 0.006, d, c, { x, z, ry }); }
function puitsP(m, x, z) { m.body.cyl(0.04, 0.045, 0.045, 10, PIERRE, { x, z }); m.body.cyl(0.03, 0.03, 0.004, 10, 0x2a3a4a, { x, y: 0.043, z }); for (const s of [-1, 1]) m.body.box(0.006, 0.07, 0.006, BOIS, { x: x + s * 0.04, y: 0.04, z }); m.body.roof(0.11, 0.07, 0.03, ARDOISE[0], { x, y: 0.11, z }); m.body.box(0.09, 0.006, 0.006, BOIS, { x, y: 0.09, z }); }
function etal(m, x, z, ry, c) { const F = cadre(m, x, z, ry); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.b(0.005, 0.06, 0.005, BOIS, a * 0.045, b * 0.03); F.b(0.1, 0.02, 0.06, BOIS, 0, 0, 0.012); for (let k = 0; k < 5; k++) F.b(0.022, 0.004, 0.08, k % 2 ? BLANC : c, -0.044 + k * 0.022, 0, 0.062, { rx: 0.25 }); for (let k = 0; k < 4; k++) F.ball(0.009, [0xe2504a, 0xf2c94c, 0x7fb23c, 0xe98a5a][k], -0.03 + k * 0.02, 0.005, 0.036); }
function grille(m, x0, z0, x1, z1, h = 0.04) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.03)), ry = -Math.atan2(z1 - z0, x1 - x0); m.body.box(L, 0.004, 0.004, FER, { x: (x0 + x1) / 2, y: h, z: (z0 + z1) / 2, ry }); for (let k = 0; k <= n; k++) m.body.box(0.004, h + 0.01, 0.004, FER, { x: x0 + (x1 - x0) * k / n, z: z0 + (z1 - z0) * k / n }); }
function colonnade(F, n, w, h, lx, lz, y = 0, c = BLANC) { for (let k = 0; k < n; k++) F.cyl(0.011, 0.013, h, 8, c, lx - w / 2 + (n === 1 ? w / 2 : k * w / (n - 1)), lz, y); F.b(w + 0.03, 0.014, 0.034, c, lx, lz, y + h); }
function fronton(F, w, h, lx, lz, y, c = BLANC) { F.toit(w, 0.03, h, c, lx, lz, y); }
function clocher(F, w, h, c, toit, lx, lz, y = 0, fleche = 0.16) { F.b(w, h, w, c, lx, lz, y).b(w + 0.012, 0.01, w + 0.012, BLANC, lx, lz, y + h - 0.01); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) F.b(a ? 0.004 : w * 0.4, 0.04, a ? w * 0.4 : 0.004, NOIR, lx + a * (w / 2 + 0.001), lz + b * (w / 2 + 0.001), y + h - 0.065); F.tronc(w + 0.016, w + 0.016, fleche, 0.02, toit, lx, lz, y + h); F.b(0.004, 0.03, 0.004, OR, lx, lz, y + h + fleche).b(0.016, 0.004, 0.004, OR, lx, lz, y + h + fleche + 0.018); F.m.height = Math.max(F.m.height, F.y0 + y + h + fleche + 0.04); }
/** Le drapeau du royaume (tricolore par défaut) qui bat au vent, sur sa hampe. */
function drapeau(m, x, y, z, couleur = ROY, h = 0.16) {
  m.body.cyl(0.003, 0.004, h, 4, BLANC, { x, y, z });
  const tri = couleur === ROY;
  A(m, 'drapeau' + m.parts.length, geoDe(g => { for (let k = 0; k < 3; k++) g.box(0.026, 0.05, 0.004, tri ? DRAPEAU[k] : k === 1 ? BLANC : new THREE.Color(couleur).getHex(), { x: 0.013 + k * 0.026, y: -0.05 }); }), (t, o) => o.makeRotationY(Math.sin(t * 2.4) * 0.45).setPosition(x, y + h, z));
}
// ── Personnages et attelages (pièces animées)
const perso = (habit, coiffe = NOIR, bas = BLANC) => geoDe(g => { g.box(0.011, 0.013, 0.008, bas); g.box(0.013, 0.018, 0.009, habit, { y: 0.013 }); g.ball(0.007, 0xf0c8a0, { y: 0.037 }); g.box(0.016, 0.004, 0.008, coiffe, { y: 0.042 }); });
const dame = (robe) => geoDe(g => { g.cone(0.012, 0.026, 6, robe); g.box(0.01, 0.012, 0.008, robe, { y: 0.022 }); g.ball(0.007, 0xf0c8a0, { y: 0.04 }); g.ball(0.006, BLANC, { y: 0.046, sy: 0.6 }); });
const soldat = () => perso(BLEU, TENUES[ERE] ? BLANC : NOIR, BLANC);
const enfant = (c) => geoDe(g => { g.box(0.008, 0.016, 0.006, c); g.ball(0.0055, 0xf0c8a0, { y: 0.022 }); });
const charrette = (charge = 0xd8c9a0) => geoDe(g => { g.box(0.016, 0.022, 0.05, 0x7a5236, { y: 0.016, z: 0.06 }); g.box(0.012, 0.016, 0.016, 0x7a5236, { y: 0.034, z: 0.085 }); for (const [a, b] of [[-1, 0.045], [1, 0.045], [-1, 0.078], [1, 0.078]]) g.box(0.004, 0.018, 0.004, 0x5b3a1e, { x: a * 0.006, z: b }); g.box(0.04, 0.008, 0.07, BOIS, { y: 0.018, z: -0.02 }); g.box(0.034, 0.02, 0.06, charge, { y: 0.026, z: -0.02 }); for (const s of [-1, 1]) g.cyl(0.016, 0.016, 0.004, 8, BRUN, { x: s * 0.022, y: 0.016, z: -0.02, rz: Math.PI / 2 }); });
const carrosse = (c = NOIR) => geoDe(g => { for (const s of [-1, 1]) { g.box(0.012, 0.02, 0.045, 0x7a5236, { x: s * 0.009, y: 0.016, z: 0.07 }); g.cyl(0.014, 0.014, 0.004, 8, OR, { x: s * 0.022, y: 0.014, z: -0.03, rz: Math.PI / 2 }); g.cyl(0.011, 0.011, 0.004, 8, OR, { x: s * 0.022, y: 0.011, z: 0.02, rz: Math.PI / 2 }); } g.box(0.036, 0.034, 0.05, c, { y: 0.02, z: -0.012 }); g.box(0.038, 0.006, 0.054, OR, { y: 0.054, z: -0.012 }); g.box(0.012, 0.02, 0.008, BLEU, { y: 0.04, z: 0.03 }); });
const oiseaux = (c = 0x8a8f99, r = 0.2) => geoDe(g => { for (const [a, yy] of [[0, 0], [1.2, 0.03], [2.6, -0.02], [4, 0.02]]) { const x = Math.cos(a) * r, z = Math.sin(a) * r; g.box(0.02, 0.002, 0.006, c, { x, y: yy, z, rz: 0.3 }); g.box(0.02, 0.002, 0.006, c, { x: x + 0.017, y: yy, z, rz: -0.3 }); } });
const poules = () => geoDe(g => { for (const [x, z] of [[0, 0], [0.03, 0.02], [-0.02, 0.035]]) { g.ball(0.008, BLANC, { x, y: 0.008, z }, 0); g.box(0.004, 0.004, 0.004, ROUGE, { x, y: 0.016, z: z + 0.006 }); } });
const jet = (h = 0.08, r = 0.012) => geoDe(g => { g.cone(r, h, 6, 0xcfeaf6); g.cyl(r * 2.4, r * 0.6, h * 0.25, 6, 0xcfeaf6, { y: h * 0.75 }); });
const pulse = (x, y, z, w = 5, a = 0.25) => (t, o) => o.makeScale(1, 1 + Math.sin(t * w) * a, 1).setPosition(x, y, z);
const linge = () => geoDe(g => { g.box(0.14, 0.002, 0.002, 0xd8d2c8); for (let k = 0; k < 5; k++) g.box(0.02, 0.028, 0.002, [BLANC, 0xd8a8a0, BLANC, 0xa8c0d8, 0xe8dca0][k], { x: -0.056 + k * 0.028, y: -0.03 }); });
/** La vie d'une rue : deux passants en sens inverse, et une charrette (ou un carrosse) qui fait le tour. */
function rue(m, r = 0.78, o = {}) {
  A(m, 'bourgeois', perso(o.habit || 0x6a4a3a), trajet(tour6(r), 0.03, 0, { loop: true })); A(m, 'dame', dame(o.robe || 0xb05a7a), trajet(tour6(r - 0.05, -1), 0.025, 0, { loop: true }));
  if (o.attelage !== false) A(m, 'attelage', o.carrosse ? carrosse() : charrette(o.charge), trajet(tour6(r + 0.04), o.carrosse ? 0.07 : 0.045, 0, { loop: true }));
}

// ── Habitat : des quartiers de plusieurs maisons, toutes différentes
const PLACES = [[0, 0], [0.42, 0.2], [-0.4, 0.26], [0.1, -0.46], [-0.34, -0.3], [0.4, -0.28], [-0.04, 0.5]];
function quartier(m, rng, n, maison, ecart = 0.06) {
  const P = PLACES.slice(0, n);
  P.forEach(([x, z], i) => maison(cadre(m, x + (rng() - 0.5) * ecart, z + (rng() - 0.5) * ecart, rng.int(0, 5) * Math.PI / 3 + (rng() - 0.5) * 0.3), i));
}
const chaumiere = (rng) => (F, i) => {
  const w = 0.17 + rng() * 0.06, d = 0.13 + rng() * 0.03, k = rng.int(0, 3);
  logis(F, rng, w, d, 0.075, { forme: 'chaume', toit: rng.pick(CHAUME), mur: rng.pick([0xefe7d6, 0xe6d2b0, 0xd9c9a8]), etages: 1, cols: 2, volet: rng.pick([BRUN, 0x6f8f6a, null]), colombage: k === 1, porteX: -w * 0.25, fumee: i === 0 ? 0.4 : 0 });
  if (k === 2) logis(F, rng, w * 0.5, d * 0.8, 0.055, { forme: 'chaume', toit: CHAUME[1], lx: w * 0.72, etages: 1, fen: false, porte: false, cheminees: 0 });          // étable accolée
  if (k === 3) { F.b(w * 0.5, 0.004, 0.08, 0x7a5a3a, w * 0.2, d / 2 + 0.07); for (let q = 0; q < 4; q++) F.ball(0.01, VERT, w * 0.05 + q * 0.03, d / 2 + 0.07, 0.008); }   // potager
  if (rng() < 0.5) F.b(0.05, 0.03, 0.03, BOIS, -w / 2 - 0.035, 0, 0).b(0.05, 0.03, 0.03, 0x9a6a42, -w / 2 - 0.035, 0.032, 0);                                           // tas de bois
};
const colombage = (rng) => (F, i) => {
  const w = 0.17 + rng() * 0.07, d = 0.13 + rng() * 0.04, k = rng.int(0, 3), h = k === 0 ? 0.1 : 0.15;
  const top = logis(F, rng, w, d, h, { forme: 'pignon', toit: rng.pick(TUILE), colombage: true, mur: rng.pick([0xefe7d6, 0xf2e6cc, 0xe6d2b0]), volet: rng.pick(VOLETS), porteX: -w * 0.28, fumee: i === 1 ? 0.4 : 0 });
  if (k === 1) F.b(w + 0.012, 0.008, d + 0.03, BRUN, 0, 0, h * 0.5);                                                                                                   // étage en encorbellement
  if (k === 2) { F.b(w * 0.5, 0.006, 0.05, rng.pick(TUILE), w * 0.2, d / 2 + 0.025, 0.07, { rx: 0.3 }); F.b(w * 0.4, 0.02, 0.03, BOIS, w * 0.2, d / 2 + 0.03); }          // échoppe : auvent et étal
  if (k === 3) { F.b(0.05, top - 0.02, 0.05, PIERRE, w / 2 + 0.02, -d * 0.2); F.cone(0.04, 0.06, 6, ARDOISE[0], w / 2 + 0.02, -d * 0.2, top - 0.02); }                   // tourelle d'escalier
};
const pierre = (rng) => (F, i) => {
  const w = 0.18 + rng() * 0.07, d = 0.14 + rng() * 0.04, k = rng.int(0, 3), h = 0.15 + rng() * 0.06;
  logis(F, rng, w, d, h, { forme: k === 2 ? 'croupe' : 'mansarde', cheminees: 2, fumee: i === 0 ? 0.4 : 0 });
  if (k === 1) { F.b(w * 0.4, 0.006, 0.03, PIERRE, 0, d / 2 + 0.015, h * 0.5); for (let q = 0; q < 5; q++) F.b(0.003, 0.022, 0.003, FER, -w * 0.2 + q * w * 0.1, d / 2 + 0.028, h * 0.5); F.b(w * 0.4, 0.003, 0.003, FER, 0, d / 2 + 0.028, h * 0.5 + 0.022); } // balcon en fer forgé
  if (k === 3) logis(F, rng, w * 0.45, d * 0.75, h * 0.6, { forme: 'croupe', lx: -w * 0.7, cheminees: 0, porte: false });                                                // aile basse
  if (rng() < 0.6) { F.b(0.03, 0.016, 0.014, 0xd8d2c8, w * 0.3, d / 2 + 0.014); F.ball(0.012, rng.pick([0xe2504a, 0xf2c94c, 0xb57ae0]), w * 0.3, d / 2 + 0.014, 0.022); } // jardinière
};

export const EMPIRE = {
  cabane(rng, v) {
    const m = M(); quartier(m, rng, 4 + (v % 2), chaumiere(rng));
    puitsP(m, 0.22, 0.52); arbre(m, -0.62, -0.05, 1.1); arbre(m, 0.62, 0.45, 0.9); haie(m, -0.5, 0.52, -0.2, 0.68);
    for (const [x, z] of [[0.6, -0.05], [0.66, 0.02]]) m.body.cyl(0.03, 0.036, 0.04, 8, 0xd8b85a, { x, z });                                                              // meules
    A(m, 'poules', poules(), trajet([[0.2, 0.2], [0.3, 0.3], [0.14, 0.34]], 0.012, 0, { loop: true })); A(m, 'paysanne', dame(0x8a6a4a), trajet([[0.22, 0.44], [0.0, 0.2], [-0.2, 0.1]], 0.02, 0));
    A(m, 'paysan', perso(0x7a6a4a, 0xc9a85a, 0x6a5a4a), trajet(tour6(0.74), 0.025, 0, { loop: true })); A(m, 'charrette', charrette(0xd8b85a), trajet(tour6(0.8, -1), 0.035, 0, { loop: true }));
    A(m, 'linge', linge(), balance(-0.18, 0.08, 0.62, 0.25, 2.2)); for (const x of [-0.25, -0.11]) m.body.box(0.004, 0.08, 0.004, BOIS, { x, z: 0.62 });
    return m;
  },
  maison(rng, v) {
    const m = M(); quartier(m, rng, 5 + (v % 2), colombage(rng));
    lanterne(m, 0.2, 0.22); lanterne(m, -0.18, -0.08); arbre(m, 0.64, -0.02); tonneaux(m, -0.6, 0.02); banc(m, 0.25, 0.62, 0.2);
    rue(m, 0.78, { charge: 0xb08a5a }); A(m, 'enfant', enfant(0xc8402f), trajet([[0.1, 0.25], [0.25, 0.4], [-0.1, 0.36], [-0.15, 0.15]], 0.06, 0, { loop: true }));
    A(m, 'enfant2', enfant(0x3a6fd8), trajet([[0.25, 0.4], [-0.1, 0.36], [-0.15, 0.15], [0.1, 0.25]], 0.06, 0, { loop: true })); A(m, 'linge', linge(), balance(0.52, 0.09, 0.02, 0.25, 2.2, 'z'));
    for (const z of [-0.05, 0.09]) m.body.box(0.004, 0.09, 0.004, BOIS, { x: 0.52, z });
    return m;
  },
  maison_pierre(rng, v) {
    const m = M(); quartier(m, rng, 4 + (v % 2), pierre(rng), 0.04);
    pave(m, 0.5, 0.05, 0.1, 0.22, 0.3); lanterne(m, 0.24, 0.3); lanterne(m, -0.2, 0.0); lanterne(m, 0.62, -0.02); arbre(m, -0.62, -0.02, 1.1); arbre(m, 0.2, 0.66, 0.9); banc(m, -0.2, 0.66, -0.2);
    rue(m, 0.78, { carrosse: v % 2 === 1, habit: 0x3a4a6a, robe: 0x8a5ab0 }); A(m, 'porteur', perso(0x8a6a4a, 0x5b3a1e), trajet([[0.1, 0.24], [0.34, 0.14], [0.6, 0.3]], 0.02, 0));
    A(m, 'allumeur', perso(0x4a4654), trajet([[0.24, 0.34], [-0.2, 0.04], [0.6, 0.02]], 0.018, 0));
    return m;
  },
  hotel_particulier(rng, v) {
    const m = M(), F = cadre(m), mur = rng.pick(MURS), toit = rng.pick(ARDOISE), volet = rng.pick([0xe8e2d8, 0x7a95b0, 0x6f8f6a]);
    const h = 0.19 + (v % 2) * 0.04;
    logis(F, rng, 0.52, 0.2, h, { mur, toit, volet, lz: -0.28, cheminees: 3, fumee: 0.4, porte: false });                                                                 // corps de logis au fond de la cour
    for (const s of [-1, 1]) logis(cadre(m, s * 0.35, 0.0, Math.PI / 2 * s), rng, 0.36, 0.15, h * 0.8, { mur, toit, volet, cheminees: 1, porte: false, lucarnes: 2 });  // deux ailes
    F.b(0.14, 0.012, 0.05, PIERRE, 0, -0.16).b(0.04, 0.07, 0.008, BRUN, 0, -0.178); colonnade(F, 4, 0.13, 0.085, 0, -0.15, 0.012); fronton(F, 0.16, 0.035, 0, -0.15, 0.111); // perron à colonnes, fronton
    pave(m, 0.5, 0.36, 0, 0.06); m.body.cyl(0.05, 0.055, 0.02, 10, PIERRE, { z: 0.06 }); m.body.cyl(0.042, 0.042, 0.004, 10, EAU, { y: 0.019, z: 0.06 });                       // cour pavée, bassin
    for (const s of [-1, 1]) { F.b(0.2, 0.07, 0.03, mur, s * 0.3, 0.3).b(0.21, 0.01, 0.036, BLANC, s * 0.3, 0.3, 0.07); F.b(0.04, 0.1, 0.04, PIERRE, s * 0.14, 0.3).ball(0.016, PIERRE, s * 0.14, 0.3, 0.11); } // mur de clôture, piliers du portail
    grille(m, -0.12, 0.3, 0.12, 0.3, 0.07); if (v % 3 === 0) { haie(m, -0.5, 0.5, -0.2, 0.5); haie(m, 0.2, 0.5, 0.5, 0.5); } else { arbre(m, -0.5, 0.52, 0.9); arbre(m, 0.5, 0.52, 0.9); }
    for (const s of [-1, 1]) { m.body.cone(0.025, 0.07, 8, BUIS, { x: s * 0.2, z: -0.06 }); lanterne(m, s * 0.18, 0.36); }
    A(m, 'jet', jet(0.05, 0.008), pulse(0, 0.02, 0.06)); A(m, 'carrosse', carrosse(), trajet([[0, 0.8], [0, 0.34], [0.12, 0.1], [0, -0.08], [-0.12, 0.1], [0, 0.34]], 0.05, 0, { loop: true }));
    A(m, 'valet', perso(BLEU, BLANC), trajet([[0.04, -0.12], [0.2, 0.1], [0.04, 0.24]], 0.02, 0)); A(m, 'dame', dame(0xd8a8c8), trajet([[-0.16, -0.08], [-0.2, 0.2], [-0.06, 0.1]], 0.018, 0));
    drapeau(m, 0, h + 0.09, -0.28, undefined, 0.1);
    return m;
  },
  immeuble(rng, v) {
    const m = M();
    [[-0.26, -0.14], [0.26, 0.08], [-0.02, 0.4]].forEach(([x, z], i) => {
      const F = cadre(m, x, z, rng.int(0, 2) * Math.PI / 3), k = (v + i) % 4, w = 0.27, d = 0.2, h = 0.3 + rng() * 0.12, mur = rng.pick(MURS);
      logis(F, rng, w, d, h, { mur, forme: k === 3 ? 'pignon' : 'mansarde', toit: k === 3 ? rng.pick(TUILE) : rng.pick(ARDOISE), etages: 4, cheminees: 3, fumee: i === 0 ? 0.5 : 0, porteX: -w * 0.3 });
      if (k === 0) { F.b(w * 0.5, 0.006, 0.05, rng.pick([ROUGE, 0x3a6a4a, 0x7a95b0]), w * 0.15, d / 2 + 0.025, 0.07, { rx: 0.3 }); F.w(w * 0.4, 0.045, 0.006, w * 0.15, d / 2 + 0.004, 0.015); F.b(0.05, 0.016, 0.004, OR, w * 0.15, d / 2 + 0.006, 0.085); } // boutique : vitrine, store, enseigne
      if (k === 1) for (let e = 1; e < 4; e++) { F.b(w * 0.9, 0.005, 0.022, PIERRE, 0, d / 2 + 0.011, e * h / 4); F.b(w * 0.9, 0.003, 0.003, FER, 0, d / 2 + 0.02, e * h / 4 + 0.02); }        // balcons filants
      if (k === 2) { F.b(0.07, 0.085, 0.01, NOIR, w * 0.2, d / 2 + 0.002).b(0.08, 0.008, 0.014, BLANC, w * 0.2, d / 2 + 0.004, 0.085); }                                               // porte cochère
      if (k === 3) F.b(0.012, h, 0.012, BRUN, w / 2, d / 2).b(0.012, h, 0.012, BRUN, -w / 2, d / 2);
    });
    lanterne(m, 0.02, 0.1); lanterne(m, 0.6, 0.36); lanterne(m, -0.6, 0.28); tonneaux(m, 0.5, -0.4); caisses(m, -0.55, -0.45, 2); arbre(m, 0.32, 0.64, 0.8);
    rue(m, 0.78, { carrosse: v % 2 === 0 }); A(m, 'ouvrier', perso(0x5a6a7a, 0x8a6a4a, 0x4a4654), trajet([[0, 0.12], [0.3, 0.3], [0.56, 0.3]], 0.025, 0)); A(m, 'porteuse', dame(0x7a8a6a), trajet([[-0.5, 0.1], [-0.1, 0.14], [0.0, -0.3]], 0.02, 0));
    A(m, 'linge', linge(), balance(-0.02, 0.2, 0.14, 0.2, 2, 'x')); A(m, 'pigeons', oiseaux(0x8a8f99, 0.18), { pivot: [0, 0.62, 0.1], speed: 0.8 });
    return m;
  },

  // ── Services
  puits(rng, v) {
    const m = M(); pave(m, 0.5, 0.5, 0, 0, Math.PI / 4); m.body.cyl(0.09, 0.1, 0.07, 12, PIERRE); m.body.cyl(0.07, 0.07, 0.004, 12, 0x2a3a4a, { y: 0.068 });
    for (const s of [-1, 1]) m.body.box(0.012, 0.13, 0.012, BOIS, { x: s * 0.09, y: 0.05 }); m.body.roof(0.24, 0.14, 0.06, v % 2 ? TUILE[0] : ARDOISE[0], { y: 0.18 }); m.body.box(0.2, 0.01, 0.01, BOIS, { y: 0.15 });
    m.body.cyl(0.02, 0.02, 0.012, 8, BOIS, { x: 0.11, y: 0.15, rz: Math.PI / 2 }); m.body.box(0.3, 0.03, 0.07, PIERRE, { x: -0.3, z: 0.25, ry: 0.4 }); m.body.box(0.27, 0.004, 0.05, EAU, { x: -0.3, y: 0.028, z: 0.25, ry: 0.4 });  // manivelle, abreuvoir
    arbre(m, 0.4, -0.35, 1.3); arbre(m, -0.45, -0.3, 1.1); banc(m, 0.3, 0.3, -0.7); banc(m, -0.05, -0.36); lanterne(m, 0.32, 0.02); tonneaux(m, 0.2, -0.22, 2);
    A(m, 'seau', geoDe(g => { g.cyl(0.014, 0.011, 0.02, 6, BOIS); g.box(0.002, 0.1, 0.002, 0xd8d2c8, { y: 0.02 }); }), monte(0, 0, 0.06, 0.12, 0.9)); A(m, 'manivelle', geoDe(g => g.box(0.006, 0.05, 0.006, FER, { y: 0.0 })), { pivot: [0.12, 0.15, 0], axis: 'x', speed: 1.8 });
    A(m, 'porteuse', dame(0x7a8a6a), trajet([[0.12, 0.06], [0.4, 0.4], [0.7, 0.3]], 0.022, 0)); A(m, 'cheval', geoDe(g => { g.box(0.016, 0.022, 0.05, 0x7a5236, { y: 0.016 }); g.box(0.012, 0.02, 0.016, 0x7a5236, { y: 0.02, z: 0.03, rx: 0.9 }); }), (t, o) => o.makeRotationY(0.4 + Math.PI / 2).multiply(new THREE.Matrix4().makeRotationX(Math.max(0, Math.sin(t * 0.7)) * 0.25)).setPosition(-0.28, 0, 0.36));
    A(m, 'pigeons', oiseaux(), { pivot: [0, 0.3, 0], speed: 1 }); A(m, 'enfant', enfant(ROUGE), trajet(tour6(0.3), 0.07, 0, { loop: true }));
    return m;
  },
  taverne(rng, v) {
    const m = M(), F = cadre(m, -0.08, -0.12), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE);
    logis(F, rng, 0.46, 0.24, 0.17, { forme: 'pignon', toit, colombage: v % 3 !== 2, cheminees: 2, fumee: 0.8, porteX: -0.1 });
    logis(cadre(m, 0.36, 0.05, Math.PI / 2), rng, 0.3, 0.16, 0.09, { forme: 'pignon', toit, etages: 1, fen: false, porte: false, cheminees: 0, mur: 0xd9c9a8 });                  // écurie
    for (let k = 0; k < 3; k++) m.body.box(0.006, 0.07, 0.06, BRUN, { x: 0.275, z: -0.04 + k * 0.09 });
    m.body.box(0.004, 0.05, 0.004, FER, { x: -0.18, y: 0.12, z: 0.03 }); m.body.box(0.06, 0.004, 0.004, FER, { x: -0.18, y: 0.17, z: 0.05 });
    A(m, 'enseigne', geoDe(g => { g.box(0.045, 0.035, 0.004, 0x3a6a4a, { y: -0.03 }); g.ball(0.01, OR, { y: -0.03, z: 0.004 }, 0); }), balance(-0.18, 0.168, 0.075, 0.3, 2.5, 'z'));
    for (const [x, z] of [[-0.3, 0.3], [-0.05, 0.36], [0.2, 0.42]]) { m.body.box(0.09, 0.006, 0.05, BOIS, { x, y: 0.03, z }); m.body.box(0.006, 0.03, 0.04, BOIS, { x, z }); for (const s of [-1, 1]) m.body.box(0.09, 0.005, 0.016, BOIS, { x, y: 0.016, z: z + s * 0.045 }); m.body.cyl(0.006, 0.005, 0.012, 6, 0xd8d2c8, { x: x + 0.02, y: 0.036, z }); } // tables et bancs
    tonneaux(m, -0.42, 0.08, 4); tonneaux(m, 0.05, 0.08, 2); lanterne(m, -0.02, 0.06); lanterne(m, 0.5, 0.4); arbre(m, -0.6, 0.4, 1.1); m.body.box(0.1, 0.03, 0.035, PIERRE, { x: 0.56, z: -0.2 });
    A(m, 'servante', dame(0xa85a4a), trajet([[-0.18, 0.04], [-0.3, 0.26], [-0.05, 0.3], [0.2, 0.36]], 0.03, 0)); A(m, 'buveur', perso(0x6a4a3a), trajet([[0.6, 0.6], [0.3, 0.5], [0.0, 0.44]], 0.02, 0));
    A(m, 'diligence', carrosse(0x7a3a2a), trajet([[0.85, 0.3], [0.5, 0.2], [0.4, -0.1], [0.62, -0.4], [0.85, -0.2]], 0.05, 0, { loop: true })); A(m, 'palefrenier', perso(0x8a6a4a, 0x5b3a1e), trajet([[0.3, 0.05], [0.5, -0.15], [0.56, -0.26]], 0.02, 0));
    A(m, 'chien', geoDe(g => { g.box(0.008, 0.01, 0.022, 0x8a5a3a, { y: 0.006 }); g.box(0.007, 0.008, 0.008, 0x8a5a3a, { y: 0.012, z: 0.014 }); }), trajet([[-0.4, 0.5], [-0.1, 0.52], [0.1, 0.6], [-0.3, 0.62]], 0.05, 0, { loop: true }));
    return m;
  },
  eglise(rng, v) {
    const m = M(), F = cadre(m, 0, -0.05), mur = rng.pick([0xe9e0ca, 0xddd3bc, 0xd8cdb4]), toit = rng.pick(ARDOISE);
    F.b(0.24, 0.2, 0.52, mur, 0, 0).b(0.25, 0.014, 0.53, PIERRE, 0, 0).toit(0.26, 0.54, 0.12, toit, 0, 0, 0.2, true);
    m.body.cyl(0.12, 0.12, 0.18, 10, mur, { z: -0.31 }); m.body.cone(0.13, 0.09, 10, toit, { y: 0.18, z: -0.31 });                                                                 // abside
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { F.b(0.03, 0.15, 0.03, PIERRE, s * 0.135, -0.2 + k * 0.13); F.w(0.006, 0.08, 0.035, s * 0.122, -0.135 + k * 0.13, 0.07, 0x9ad0f0); } // contreforts, vitraux
    clocher(F, 0.14, 0.34 + (v % 2) * 0.06, mur, toit, 0, 0.3, 0, 0.2 + (v % 3) * 0.04); F.b(0.05, 0.08, 0.008, BRUN, 0, 0.372).w(0.05, 0.05, 0.006, 0, 0.372, 0.13, 0xf0b0d0);      // portail, rosace
    for (let k = 0; k < 6; k++) { const x = 0.32 + (k % 3) * 0.08, z = -0.3 + Math.floor(k / 3) * 0.1; m.body.box(0.006, 0.035, 0.006, PIERRE, { x, z }); m.body.box(0.02, 0.006, 0.006, PIERRE, { x, y: 0.022, z }); } // cimetière
    for (const [a, b, c, d] of [[0.24, -0.4, 0.56, -0.4], [0.56, -0.4, 0.56, -0.1], [0.24, -0.1, 0.56, -0.1]]) haie(m, a, b, c, d, 0.022, PIERRE);
    arbre(m, -0.42, -0.25, 1.2); arbre(m, -0.48, 0.2, 1.0); m.body.cone(0.035, 0.16, 8, 0x3f6a4a, { x: 0.4, z: 0.3 }); pave(m, 0.2, 0.3, 0, 0.56); lanterne(m, -0.14, 0.5); lanterne(m, 0.14, 0.5);
    A(m, 'cloche', geoDe(g => { g.cyl(0.012, 0.026, 0.035, 8, OR, { y: -0.04 }); g.ball(0.006, NOIR, { y: -0.042 }, 0); }), balance(0, 0.33 + (v % 2) * 0.06 - 0.04, 0.25, 0.6, 2.6));
    A(m, 'cure', perso(NOIR, NOIR, NOIR), trajet([[0, 0.46], [0.2, 0.56], [0.4, 0.1], [0.4, -0.05]], 0.018, 0)); A(m, 'fidele', dame(0x4a4654), trajet([[0, 0.8], [0, 0.44]], 0.02, 0)); A(m, 'fidele2', perso(0x6a4a3a), trajet([[-0.3, 0.75], [-0.04, 0.46]], 0.018, 0));
    A(m, 'corneilles', oiseaux(0x2a2730, 0.14), { pivot: [0, 0.62, 0.25], speed: 0.9 });
    return m;
  },
  jardin(rng, v) {
    const m = M(); m.body.box(1.1, 0.004, 0.08, 0xd9cfa8, {}); m.body.box(0.08, 0.004, 1.1, 0xd9cfa8, {}); m.body.cyl(0.2, 0.2, 0.004, 16, 0xd9cfa8);                                  // allées de gravier
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {                                                                                                                 // quatre parterres de buis
      const x = sx * 0.32, z = sz * 0.32; m.body.box(0.36, 0.008, 0.36, 0x8fb63c, { x, z });
      for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) haie(m, x + a * 0.17, z + b * 0.17, x + c * 0.17, z + d * 0.17, 0.022);
      if (v % 2) { m.body.cyl(0.06, 0.06, 0.012, 10, [0xe2504a, 0xf2c94c, 0xb57ae0, 0xf07aa8][(sx + 1) + (sz + 1) / 2], { x, z }); m.body.cone(0.022, 0.07, 8, BUIS, { x, z }); }
      else { for (let k = 0; k < 4; k++) m.body.ball(0.022, [0xe2504a, 0xf2c94c, 0xb57ae0, 0xf07aa8][k], { x: x + Math.cos(k * 1.57) * 0.08, y: 0.016, z: z + Math.sin(k * 1.57) * 0.08 }, 1); m.body.ball(0.03, BUIS, { x, y: 0.03, z }, 1); }
      m.body.cone(0.022, 0.08, 8, BUIS, { x: sx * 0.12, z: sz * 0.12 }); m.body.box(0.02, 0.03, 0.02, PIERRE, { x: sx * 0.52, z: sz * 0.12 }); m.body.ball(0.012, BLANC, { x: sx * 0.52, y: 0.04, z: sz * 0.12 }, 1);      // topiaires, vases
    }
    m.body.cyl(0.11, 0.12, 0.022, 14, PIERRE); m.body.cyl(0.095, 0.095, 0.004, 14, EAU, { y: 0.021 }); m.body.cyl(0.012, 0.016, 0.05, 8, PIERRE); m.body.cyl(0.03, 0.012, 0.012, 8, PIERRE, { y: 0.05 });
    for (const s of [-1, 1]) { banc(m, s * 0.26, 0.07, Math.PI / 2); arbre(m, s * 0.62, 0.62, 0.9); arbre(m, s * 0.62, -0.62, 0.9); lanterne(m, s * 0.07, 0.5); }
    m.body.box(0.03, 0.05, 0.03, PIERRE, { z: -0.56 }); m.body.box(0.014, 0.05, 0.012, BLANC, { y: 0.05, z: -0.56 }); m.body.ball(0.009, BLANC, { y: 0.108, z: -0.56 }, 1);                    // statue au fond
    A(m, 'jet', jet(0.1, 0.01), pulse(0, 0.06, 0, 4, 0.3)); A(m, 'promeneur', perso(0x3a4a6a), trajet([[0, 0.7], [0, 0.22], [0.22, 0], [0.7, 0]], 0.02, 0)); A(m, 'promeneuse', dame(0xd8a8c8), trajet([[-0.7, 0], [-0.22, 0], [0, -0.22], [0, -0.5]], 0.018, 0));
    A(m, 'jardinier', perso(0x6a7a4a, 0xc9a85a), trajet([[0.32, 0.12], [0.5, 0.32], [0.32, 0.5]], 0.015, 0)); A(m, 'papillons', oiseaux(0xf2c94c, 0.1), { pivot: [0.32, 0.08, 0.32], speed: 1.6 }); A(m, 'ombrelle', geoDe(g => { g.cone(0.012, 0.026, 6, 0xf0e0a0); g.ball(0.007, 0xf0c8a0, { y: 0.04 }, 0); g.cone(0.022, 0.01, 8, BLANC, { y: 0.056 }); }), trajet(tour6(0.24), 0.016, 0, { loop: true }));
    return m;
  },
  ecole(rng, v) {
    const m = M(), F = cadre(m, -0.05, -0.2), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE);
    const top = logis(F, rng, 0.42, 0.2, 0.15, { forme: 'croupe', toit, cheminees: 1, fumee: 0.4, cols: 5 }); F.b(0.05, 0.05, 0.05, BLANC, 0, 0, top - 0.02).tronc(0.07, 0.07, 0.05, 0.05, toit, 0, 0, top + 0.03);   // clocheton
    logis(cadre(m, 0.36, -0.12, Math.PI / 2), rng, 0.2, 0.12, 0.08, { forme: 'pignon', toit, etages: 1, porte: false, cheminees: 0 });                                                  // préau
    pave(m, 0.6, 0.4, 0, 0.22, 0, 0xcdbf9e); for (const [a, b, c, d] of [[-0.34, 0.44, 0.34, 0.44], [-0.34, 0.0, -0.34, 0.44], [0.34, 0.0, 0.34, 0.44]]) grille(m, a, b, c, d, 0.03);
    arbre(m, -0.2, 0.3, 1.1); arbre(m, 0.2, 0.3, 1.1); banc(m, 0, 0.38); m.body.box(0.05, 0.035, 0.004, NOIR, { x: -0.5, y: 0.03, z: 0.0, ry: 0.5 }); lanterne(m, -0.42, 0.5);
    A(m, 'cloche', geoDe(g => g.cyl(0.006, 0.012, 0.018, 6, OR, { y: -0.02 })), balance(-0.05, top + 0.03, -0.2, 0.6, 3)); A(m, 'maitre', perso(NOIR), trajet([[-0.05, -0.08], [-0.1, 0.1], [0.1, 0.14]], 0.015, 0));
    ['enfant', 'enfant2', 'enfant3', 'enfant4'].forEach((id, i) => A(m, id, enfant([ROUGE, 0x3a6fd8, 0xf2c94c, 0x3fa86b][i]), trajet([[-0.25, 0.12], [0.25, 0.14], [0.26, 0.38], [-0.26, 0.36]].map(([x, z]) => [x * (1 - i * 0.15), z]), (i % 2 ? -1 : 1) * (0.05 + i * 0.012), 0, { loop: true })));
    A(m, 'cerceau', geoDe(g => g.add(new THREE.TorusGeometry(0.012, 0.002, 4, 10), BOIS, { y: 0.012 })), trajet([[-0.2, 0.2], [0.2, 0.2]], 0.06, 0));
    return m;
  },
  fontaine(rng, v) {
    const m = M(); pave(m, 0.9, 0.9, 0, 0, Math.PI / 4); m.body.cyl(0.24, 0.26, 0.04, 8, PIERRE); m.body.cyl(0.21, 0.21, 0.004, 8, EAU, { y: 0.038 });
    m.body.cyl(0.03, 0.045, 0.12, 8, PIERRE); m.body.cyl(0.1, 0.03, 0.02, 10, PIERRE, { y: 0.12 }); m.body.cyl(0.085, 0.085, 0.004, 10, EAU, { y: 0.138 }); m.body.cyl(0.016, 0.022, 0.08, 8, PIERRE, { y: 0.14 });
    if (v % 2) { m.body.cyl(0.05, 0.016, 0.014, 10, PIERRE, { y: 0.22 }); m.body.ball(0.016, OR, { y: 0.25 }, 1); } else { m.body.box(0.02, 0.05, 0.016, BLANC, { y: 0.22 }); m.body.ball(0.011, BLANC, { y: 0.282 }, 1); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; m.body.ball(0.02, PIERRE, { x: Math.cos(a) * 0.22, y: 0.05, z: Math.sin(a) * 0.22 }, 1); banc(m, Math.cos(a) * 0.42, Math.sin(a) * 0.42, -a + Math.PI / 2); lanterne(m, Math.cos(a + 0.785) * 0.5, Math.sin(a + 0.785) * 0.5); }
    arbre(m, 0.6, 0.6, 1); arbre(m, -0.6, -0.6, 1); etal(m, -0.56, 0.5, 0.8, ROUGE);
    A(m, 'jet', jet(0.09, 0.012), pulse(0, 0.22, 0, 5, 0.3)); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; A(m, 'jet' + k, jet(0.05, 0.006), pulse(Math.cos(a) * 0.14, 0.04, Math.sin(a) * 0.14, 4 + k, 0.4)); }
    A(m, 'pigeons', oiseaux(0x8a8f99, 0.3), { pivot: [0, 0.36, 0], speed: 0.7 }); A(m, 'porteuse', dame(0x7a8a6a), trajet([[0.27, 0.05], [0.6, 0.2], [0.8, 0.0]], 0.02, 0)); rue(m, 0.74, { carrosse: v % 2 === 0 });
    A(m, 'enfant', enfant(ROUGE), trajet(tour6(0.34), 0.07, 0, { loop: true }));
    return m;
  },
  statue(rng, v) {
    const m = M(); pave(m, 0.8, 0.8, 0, 0, Math.PI / 4); m.body.box(0.3, 0.02, 0.4, PIERRE, {}); m.body.box(0.24, 0.02, 0.34, PIERRE, { y: 0.02 }); m.body.box(0.14, 0.16, 0.24, BLANC, { y: 0.04 }); m.body.box(0.16, 0.012, 0.26, PIERRE, { y: 0.2 });
    const br = v % 2 ? 0x6a8a7a : 0x7a6a4a;                                                                                                                                         // bronze patiné ou doré
    m.body.box(0.04, 0.05, 0.13, br, { y: 0.26 }); for (const [x, z] of [[-1, 0.04], [1, 0.04], [-1, -0.04], [1, -0.04]]) m.body.box(0.01, 0.05, 0.012, br, { x: x * 0.014, y: 0.212, z }); m.body.box(0.03, 0.05, 0.03, br, { y: 0.3, z: 0.07, rx: 0.7 }); // cheval
    m.body.box(0.024, 0.06, 0.02, br, { y: 0.31 }); m.body.ball(0.012, br, { y: 0.385 }, 1); m.body.box(0.03, 0.006, 0.012, br, { y: 0.396 }); m.body.box(0.006, 0.006, 0.06, br, { x: 0.02, y: 0.35, z: 0.03, rx: -0.6 });      // cavalier, bras tendu
    for (const [a, b, c, d] of [[-0.22, -0.26, 0.22, -0.26], [0.22, -0.26, 0.22, 0.26], [0.22, 0.26, -0.22, 0.26], [-0.22, 0.26, -0.22, -0.26]]) grille(m, a, b, c, d, 0.035);
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { lanterne(m, x * 0.3, z * 0.34, 0.18); m.body.cone(0.03, 0.09, 8, BUIS, { x: x * 0.5, z: z * 0.2 }); }
    m.body.add(new THREE.TorusGeometry(0.03, 0.008, 5, 12), 0x4f8a3a, { y: 0.045, z: 0.2, rx: 1.2 }); banc(m, 0.5, 0.5, -0.8); banc(m, -0.5, 0.5, 0.8); arbre(m, 0.6, -0.5, 1); arbre(m, -0.6, -0.5, 1);
    A(m, 'garde', soldat(), trajet([[-0.3, 0.36], [0.3, 0.36]], 0.02, 0)); A(m, 'garde2', soldat(), trajet([[0.3, -0.36], [-0.3, -0.36]], 0.02, 0)); rue(m, 0.74, { carrosse: true });
    A(m, 'pigeons', oiseaux(0x8a8f99, 0.12), { pivot: [0, 0.44, 0], speed: 1 }); drapeau(m, 0.36, 0, 0.0); drapeau(m, -0.36, 0, 0.0);
    return m;
  },
  academie(rng, v) {
    const m = M(), F = cadre(m, 0, -0.12), mur = rng.pick(MURS), toit = rng.pick(ARDOISE);
    logis(F, rng, 0.7, 0.26, 0.2, { mur, toit, forme: 'croupe', cheminees: 2, porte: false, volet: null, cols: 9 });
    F.b(0.3, 0.02, 0.1, PIERRE, 0, 0.17).b(0.26, 0.012, 0.08, PIERRE, 0, 0.16, 0.02); colonnade(F, 6, 0.26, 0.15, 0, 0.18, 0.032); fronton(F, 0.3, 0.06, 0, 0.18, 0.196); F.b(0.05, 0.09, 0.008, BRUN, 0, 0.134, 0.03);
    m.body.cyl(0.11, 0.11, 0.07, 12, mur, { y: 0.28, z: -0.12 }); m.body.add(new THREE.SphereGeometry(0.115, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), v % 2 ? 0x6a9a8a : toit, { y: 0.35, z: -0.12 }); m.body.cyl(0.012, 0.016, 0.04, 6, OR, { y: 0.46, z: -0.12 });   // coupole
    m.body.cyl(0.05, 0.05, 0.1, 10, mur, { x: 0.3, y: 0.2, z: -0.12 }); A(m, 'observatoire', geoDe(g => { g.add(new THREE.SphereGeometry(0.055, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xb8bcc6); g.box(0.012, 0.05, 0.06, NOIR, { y: 0.01, z: 0.02, rx: 0.5 }); g.cyl(0.006, 0.008, 0.05, 6, OR, { y: 0.03, z: 0.04, rx: 0.9 }); }), { pivot: [0.3, 0.3, -0.12], speed: 0.25 }); // coupole tournante et sa lunette
    pave(m, 0.4, 0.3, 0, 0.36); for (const s of [-1, 1]) { lanterne(m, s * 0.22, 0.3); m.body.cone(0.028, 0.08, 8, BUIS, { x: s * 0.42, z: 0.14 }); arbre(m, s * 0.6, 0.5, 0.9); m.body.box(0.03, 0.05, 0.03, PIERRE, { x: s * 0.2, z: 0.48 }); m.body.ball(0.016, 0x7a6a4a, { x: s * 0.2, y: 0.066, z: 0.48 }, 1); }
    A(m, 'savant', perso(0x4a3a5a, BLANC), trajet([[0, 0.1], [0.1, 0.4], [0.4, 0.5]], 0.018, 0)); A(m, 'savant2', perso(NOIR, BLANC), trajet([[-0.4, 0.5], [-0.1, 0.36], [0, 0.08]], 0.016, 0)); A(m, 'globe', geoDe(g => { g.ball(0.022, 0x5a8ab0, {}, 1); g.box(0.05, 0.003, 0.003, OR); }), { pivot: [-0.2, 0.09, 0.48], speed: 0.8 });
    m.body.box(0.03, 0.05, 0.03, PIERRE, { x: -0.2, z: 0.48 }); rue(m, 0.8, { carrosse: true, attelage: v % 2 === 0 }); drapeau(m, 0, 0.5, -0.12, undefined, 0.08);
    return m;
  },
  theatre(rng, v) {
    const m = M(), F = cadre(m, 0, -0.1), mur = rng.pick(MURS), toit = rng.pick(ARDOISE);
    F.b(0.56, 0.24, 0.5, mur, 0, 0).b(0.57, 0.014, 0.51, PIERRE, 0, 0).b(0.58, 0.012, 0.52, BLANC, 0, 0, 0.228).tronc(0.58, 0.52, 0.09, 0.55, toit, 0, 0, 0.24).b(0.3, 0.1, 0.24, mur, 0, -0.1, 0.3).tronc(0.32, 0.26, 0.05, 0.4, toit, 0, -0.1, 0.4); // salle, cage de scène
    F.b(0.5, 0.03, 0.1, PIERRE, 0, 0.3); colonnade(F, 6, 0.44, 0.17, 0, 0.3, 0.03); fronton(F, 0.5, 0.07, 0, 0.3, 0.214); for (let k = 0; k < 3; k++) { F.b(0.04, 0.09, 0.008, BRUN, -0.12 + k * 0.12, 0.252, 0.03); F.w(0.04, 0.05, 0.006, -0.12 + k * 0.12, 0.252, 0.14); }
    for (const s of [-1, 1]) { fenetres(cadre(m, s * 0.281, -0.1, Math.PI / 2), 0.44, 0.0, 0.03, 0.2, 5, 2, null, 0, 0, [s]); F.b(0.05, 0.07, 0.004, v % 2 ? ROUGE : 0xe2b84a, s * 0.2, 0.254, 0.04); lanterne(m, s * 0.3, 0.3, 0.18); lanterne(m, s * 0.12, 0.42, 0.18); }
    m.body.ball(0.018, OR, { y: 0.31, z: 0.2 }, 1); pave(m, 0.7, 0.3, 0, 0.5); arbre(m, 0.62, 0.3, 0.9); arbre(m, -0.62, 0.3, 0.9);
    A(m, 'carrosse', carrosse(), trajet([[-0.85, 0.5], [-0.3, 0.46], [0.3, 0.46], [0.85, 0.5]], 0.05, 0, { flip: false })); A(m, 'carrosse2', carrosse(0x3a2a4a), trajet([[0.85, 0.62], [0.3, 0.58], [-0.3, 0.58], [-0.85, 0.62]], 0.04, 0, { flip: false }));
    A(m, 'spectateur', perso(0x3a3a5a), trajet([[0.3, 0.44], [0.05, 0.28], [0, 0.18]], 0.02, 0)); A(m, 'spectatrice', dame(0xc85a7a), trajet([[-0.3, 0.44], [-0.1, 0.28], [-0.04, 0.18]], 0.018, 0)); A(m, 'crieur', perso(ROUGE), trajet([[-0.2, 0.36], [0.2, 0.36]], 0.03, 0));
    drapeau(m, 0, 0.45, -0.2, undefined, 0.08);
    return m;
  },
  hopital(rng, v) {
    const m = M(), mur = rng.pick(MURS), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE), F = cadre(m, 0, 0);
    logis(F, rng, 0.66, 0.18, 0.17, { mur, toit, lz: -0.34, cheminees: 3, fumee: 0.4, volet: null, cols: 8, porte: false });
    for (const s of [-1, 1]) logis(cadre(m, s * 0.33, 0.0, Math.PI / 2 * s), rng, 0.5, 0.16, 0.15, { mur, toit, volet: null, cheminees: 1, porte: false, cols: 6 });
    clocher(F, 0.1, 0.3, mur, toit, 0, -0.34, 0, 0.14); F.b(0.04, 0.06, 0.008, BRUN, 0, -0.245);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) F.cyl(0.008, 0.01, 0.07, 6, BLANC, s * 0.235, -0.2 + k * 0.09);                                                            // galerie du cloître
    for (const s of [-1, 1]) F.b(0.03, 0.008, 0.5, toit, s * 0.235, 0.02, 0.07);
    m.body.box(0.36, 0.006, 0.4, 0x8fb63c, { z: 0.04 }); m.body.box(0.36, 0.008, 0.04, 0xd9cfa8, { z: 0.04 }); m.body.box(0.04, 0.008, 0.4, 0xd9cfa8, { z: 0.04 }); puitsP(m, 0, 0.04);    // jardin des simples
    for (const [x, z] of [[0.1, 0.16], [-0.1, 0.16], [0.1, -0.08], [-0.1, -0.08]]) for (let k = 0; k < 3; k++) m.body.ball(0.012, k % 2 ? 0x6c9c3a : 0xb57ae0, { x: x - 0.03 + k * 0.03, y: 0.012, z }, 0);
    grille(m, -0.24, 0.3, 0.24, 0.3, 0.04); lanterne(m, 0.3, 0.36); lanterne(m, -0.3, 0.36); arbre(m, 0.6, 0.5, 0.9); arbre(m, -0.6, 0.5, 0.9);
    A(m, 'soeur', dame(BLANC), trajet([[-0.16, -0.2], [0.16, -0.2], [0.16, 0.24], [-0.16, 0.24]], 0.016, 0, { loop: true })); A(m, 'soeur2', dame(0x4a4654), trajet([[0.16, 0.24], [-0.16, 0.24], [-0.16, -0.2], [0.16, -0.2]], 0.014, 0, { loop: true }));
    A(m, 'medecin', perso(NOIR), trajet([[0, -0.24], [0, 0.3], [0.3, 0.5]], 0.018, 0)); A(m, 'charrette', charrette(BLANC), trajet([[0.85, 0.5], [0.2, 0.44], [-0.85, 0.5]], 0.04, 0, { flip: false })); A(m, 'cloche', geoDe(g => g.cyl(0.006, 0.014, 0.02, 6, OR, { y: -0.02 })), balance(0, 0.27, -0.29, 0.5, 2.8));
    return m;
  },
  cathedrale(rng, v) {
    const m = M(), F = cadre(m, 0, -0.05), mur = rng.pick([0xe9e0ca, 0xddd3bc, 0xd8cdb4]), toit = rng.pick(ARDOISE);
    F.b(0.26, 0.34, 0.74, mur, 0, -0.05).toit(0.28, 0.76, 0.14, toit, 0, -0.05, 0.34, true).b(0.6, 0.3, 0.2, mur, 0, -0.14).toit(0.62, 0.22, 0.1, toit, 0, -0.14, 0.3);                    // nef, transept
    m.body.cyl(0.13, 0.13, 0.3, 10, mur, { z: -0.47 }); m.body.cone(0.14, 0.1, 10, toit, { y: 0.3, z: -0.47 }); F.tronc(0.07, 0.07, 0.3, 0.02, toit, 0, -0.14, 0.44).b(0.004, 0.03, 0.004, OR, 0, -0.14, 0.74); // chevet, flèche de croisée
    for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) { const z = -0.32 + k * 0.13; if (Math.abs(z + 0.14) < 0.11) continue; F.b(0.03, 0.2, 0.04, PIERRE, s * 0.21, z).b(0.1, 0.012, 0.02, PIERRE, s * 0.16, z, 0.21, { rz: s * 0.5 }).w(0.006, 0.16, 0.05, s * 0.132, z, 0.1, [0x9ad0f0, 0xf0b0d0, 0xf2c94c][k % 3]); }
      clocher(F, 0.15, 0.5 + (v % 2) * 0.08, mur, toit, s * 0.14, 0.36, 0, v % 3 === 2 ? 0.06 : 0.24); }
    F.b(0.13, 0.36, 0.12, mur, 0, 0.36).w(0.08, 0.08, 0.006, 0, 0.422, 0.2, 0xf0b0d0).b(0.07, 0.12, 0.008, BRUN, 0, 0.422).toit(0.1, 0.03, 0.03, PIERRE, 0, 0.425, 0.12); for (const s of [-1, 1]) F.b(0.035, 0.08, 0.008, BRUN, s * 0.14, 0.437);  // rosace, trois portails
    pave(m, 0.6, 0.26, 0, 0.6); for (const s of [-1, 1]) { lanterne(m, s * 0.3, 0.5, 0.18); arbre(m, s * 0.6, 0.2, 1); m.body.box(0.6, 0.012, 0.04, PIERRE, { z: 0.46 + s * 0.0 }); }
    A(m, 'bourdon', geoDe(g => g.cyl(0.016, 0.034, 0.045, 8, OR, { y: -0.05 })), balance(-0.14, 0.46 + (v % 2) * 0.08, 0.31, 0.5, 2.2)); A(m, 'cloche', geoDe(g => g.cyl(0.012, 0.026, 0.035, 8, OR, { y: -0.04 })), balance(0.14, 0.46 + (v % 2) * 0.08, 0.31, 0.6, 2.9));
    A(m, 'pigeons', oiseaux(0x8a8f99, 0.24), { pivot: [0, 0.82, 0.3], speed: 0.7 }); A(m, 'eveque', perso(0x8a3ab0, OR, 0x8a3ab0), trajet([[0, 0.5], [0.2, 0.62], [-0.2, 0.62]], 0.015, 0, { loop: true }));
    A(m, 'pelerin', perso(0x8a6a4a), trajet([[0.6, 0.75], [0.1, 0.56], [0, 0.48]], 0.02, 0)); A(m, 'pelerine', dame(0x4a4654), trajet([[-0.6, 0.75], [-0.1, 0.56], [-0.04, 0.48]], 0.018, 0)); A(m, 'mendiant', perso(0x6a5a4a, 0x6a5a4a, 0x6a5a4a), trajet([[0.2, 0.5], [0.26, 0.52]], 0.004, 0));
    return m;
  },
  universite(rng, v) {
    const m = M(), mur = rng.pick(MURS), toit = rng.pick(ARDOISE), F = cadre(m);
    for (const [x, z, ry, w] of [[0, -0.36, 0, 0.72], [0, 0.36, 0, 0.72], [-0.3, 0, Math.PI / 2, 0.56], [0.3, 0, Math.PI / 2, 0.56]]) logis(cadre(m, x, z, ry), rng, w, 0.15, 0.16, { mur, toit, volet: null, cheminees: 1, porte: false, forme: 'pignon', cols: Math.round(w / 0.07) });
    clocher(F, 0.13, 0.34, mur, toit, 0, 0.36, 0, 0.1); F.b(0.06, 0.09, 0.16, NOIR, 0, 0.36).w(0.05, 0.05, 0.006, 0, 0.427, 0.24, BLANC);                                               // tour de l'horloge, porche
    A(m, 'aiguille', geoDe(g => g.box(0.004, 0.022, 0.004, NOIR, { y: 0 })), { pivot: [0, 0.265, 0.432], axis: 'z', speed: -0.5 });
    m.body.box(0.42, 0.006, 0.52, 0x8fb63c, {}); m.body.box(0.42, 0.008, 0.04, 0xd9cfa8, {}); m.body.box(0.04, 0.008, 0.52, 0xd9cfa8, {}); m.body.cyl(0.04, 0.045, 0.02, 8, PIERRE); arbre(m, 0.12, 0.14, 0.8); arbre(m, -0.12, -0.14, 0.8);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) F.cyl(0.007, 0.009, 0.06, 6, BLANC, s * 0.215, -0.24 + k * 0.096); banc(m, 0.1, -0.1); banc(m, -0.1, 0.12);
    lanterne(m, 0.12, 0.52); lanterne(m, -0.12, 0.52); A(m, 'etudiant', perso(NOIR, NOIR), trajet([[0, 0.26], [0, 0], [0.18, 0]], 0.022, 0)); A(m, 'etudiant2', perso(0x3a4a6a), trajet([[-0.18, 0.2], [-0.18, -0.2], [0.18, -0.2], [0.18, 0.2]], 0.02, 0, { loop: true }));
    A(m, 'etudiant3', perso(0x6a4a3a), trajet([[0.18, 0.2], [0.18, -0.2], [-0.18, -0.2], [-0.18, 0.2]], 0.017, 0, { loop: true })); A(m, 'professeur', perso(0x8a3a3a, NOIR), trajet([[0, 0.8], [0, 0.5]], 0.018, 0)); A(m, 'pigeons', oiseaux(), { pivot: [0, 0.5, 0.36], speed: 0.9 });
    drapeau(m, 0, 0.47, 0.36, undefined, 0.06);
    return m;
  },
  seminaire(rng, v) {
    const m = M(), mur = rng.pick([0xe9e0ca, 0xddd3bc]), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE), F = cadre(m);
    for (const [x, z, ry, w] of [[0, 0.34, 0, 0.66], [-0.28, -0.02, Math.PI / 2, 0.56], [0.28, -0.02, Math.PI / 2, 0.56]]) logis(cadre(m, x, z, ry), rng, w, 0.14, 0.13, { mur, toit, volet: null, cheminees: 1, porte: false, forme: 'pignon', cols: Math.round(w / 0.07) });
    F.b(0.2, 0.2, 0.4, mur, 0, -0.34, 0, { ry: Math.PI / 2 }).toit(0.42, 0.22, 0.1, toit, 0, -0.34, 0.2); clocher(F, 0.1, 0.3, mur, toit, -0.24, -0.34, 0, 0.14);                           // chapelle
    for (let k = 0; k < 4; k++) F.w(0.02, 0.09, 0.006, -0.1 + k * 0.09, -0.238, 0.06, 0x9ad0f0);
    m.body.box(0.4, 0.006, 0.42, 0x8fb63c, { z: 0.02 }); puitsP(m, 0, 0.02); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) F.cyl(0.007, 0.009, 0.06, 6, BLANC, s * 0.2, -0.16 + k * 0.09);
    for (const [x, z] of [[0.1, 0.14], [-0.1, 0.14], [0.1, -0.1], [-0.1, -0.1]]) { m.body.box(0.08, 0.008, 0.05, 0x7a5a3a, { x, z }); for (let k = 0; k < 3; k++) m.body.ball(0.01, 0x6c9c3a, { x: x - 0.025 + k * 0.025, y: 0.012, z }, 0); }
    arbre(m, 0.6, 0.55, 0.9); arbre(m, -0.6, 0.55, 0.9); m.body.cone(0.03, 0.14, 8, 0x3f6a4a, { x: 0.56, z: -0.3 });
    ['moine', 'moine2', 'moine3'].forEach((id, i) => A(m, id, perso(0x6a4a3a, 0x6a4a3a, 0x6a4a3a), trajet([[-0.15, -0.16], [0.15, -0.16], [0.15, 0.2], [-0.15, 0.2]].map(p => p), 0.012 + i * 0.002, 0, { loop: true })));
    m.parts.slice(-3).forEach((p, i) => { const f = p.move; p.move = (t, o) => f(t + i * 18, o); });                                                                                // les moines se suivent en procession
    A(m, 'cloche', geoDe(g => g.cyl(0.006, 0.014, 0.02, 6, OR, { y: -0.02 })), balance(-0.24, 0.27, -0.29, 0.5, 2.6)); A(m, 'jardinier', perso(0x6a4a3a, 0xc9a85a, 0x6a4a3a), trajet([[0.1, 0.1], [0.1, -0.06]], 0.008, 0));
    return m;
  },
  palais(rng, v) {
    const m = M(), mur = rng.pick([0xefe7d6, 0xe9e0ca, 0xf2e6cc]), toit = rng.pick(ARDOISE), F = cadre(m);
    logis(F, rng, 0.5, 0.22, 0.24, { mur, toit, lz: -0.36, cheminees: 4, fumee: 0.3, volet: null, cols: 7, porte: false, etages: 3 });
    F.b(0.2, 0.3, 0.26, mur, 0, -0.36).b(0.21, 0.012, 0.27, BLANC, 0, -0.36, 0.3); m.body.add(new THREE.SphereGeometry(0.11, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), toit, { y: 0.31, z: -0.36, sy: 1.2 }); m.body.cyl(0.012, 0.018, 0.05, 6, OR, { y: 0.44, z: -0.36 }); // pavillon central à dôme
    F.b(0.24, 0.02, 0.08, PIERRE, 0, -0.2); colonnade(F, 6, 0.2, 0.2, 0, -0.2, 0.02); fronton(F, 0.24, 0.06, 0, -0.2, 0.234); F.b(0.05, 0.1, 0.008, BRUN, 0, -0.228, 0.02);
    for (const s of [-1, 1]) { logis(cadre(m, s * 0.42, -0.1, Math.PI / 2 * s), rng, 0.5, 0.16, 0.19, { mur, toit, volet: null, cheminees: 2, porte: false, cols: 6 }); logis(cadre(m, s * 0.42, 0.22), rng, 0.2, 0.2, 0.22, { mur, toit, volet: null, cheminees: 0, porte: false, forme: 'croupe', cols: 3 }); } // ailes, pavillons d'angle
    pave(m, 0.6, 0.52, 0, 0.1); grille(m, -0.3, 0.36, -0.08, 0.36, 0.07); grille(m, 0.08, 0.36, 0.3, 0.36, 0.07); for (const s of [-1, 1]) { F.b(0.04, 0.1, 0.04, PIERRE, s * 0.08, 0.36).ball(0.014, OR, s * 0.08, 0.36, 0.11); m.body.box(0.03, 0.06, 0.03, 0xe8e2d8, { x: s * 0.14, z: 0.42 }); }
    m.body.cyl(0.06, 0.066, 0.02, 10, PIERRE, { z: 0.1 }); m.body.cyl(0.05, 0.05, 0.004, 10, EAU, { y: 0.019, z: 0.1 }); for (const s of [-1, 1]) { m.body.box(0.2, 0.008, 0.16, 0x8fb63c, { x: s * 0.3, z: 0.6 }); haie(m, s * 0.2, 0.52, s * 0.4, 0.52, 0.02); m.body.cone(0.02, 0.06, 8, BUIS, { x: s * 0.3, z: 0.6 }); lanterne(m, s * 0.12, 0.5, 0.18); }
    A(m, 'jet', jet(0.07, 0.009), pulse(0, 0.02, 0.1, 4, 0.3)); A(m, 'garde', soldat(), trajet([[-0.14, 0.44], [-0.14, 0.56]], 0.01, 0)); A(m, 'garde2', soldat(), trajet([[0.14, 0.56], [0.14, 0.44]], 0.01, 0));
    A(m, 'patrouille', geoDe(g => { for (let k = 0; k < 4; k++) { const x = (k % 2) * 0.02, z = (k >> 1) * 0.024; g.box(0.011, 0.013, 0.008, BLANC, { x, z }); g.box(0.013, 0.018, 0.009, BLEU, { x, y: 0.013, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); g.box(0.012, 0.014, 0.008, NOIR, { x, y: 0.042, z }); } }), trajet([[-0.22, 0.28], [0.22, 0.28], [0.22, -0.06], [-0.22, -0.06]], 0.02, 0, { loop: true }));
    A(m, 'carrosse', carrosse(0x8a2a3a), trajet([[0, 0.85], [0, 0.4], [0.14, 0.14], [0, -0.1], [-0.14, 0.14], [0, 0.4]], 0.05, 0, { loop: true })); A(m, 'courtisan', perso(0x8a5ab0, BLANC), trajet([[0.04, -0.14], [0.2, 0.1]], 0.016, 0)); A(m, 'courtisane', dame(0xe0b0c8), trajet([[-0.04, -0.14], [-0.2, 0.16]], 0.014, 0));
    drapeau(m, 0, 0.48, -0.36, undefined, 0.1); for (const s of [-1, 1]) drapeau(m, s * 0.42, 0.34, 0.22, undefined, 0.06);
    return m;
  },
};

// ── Commerce et expansion
const bateau = (coque = 0x6a4a30, n = 2) => geoDe(g => { g.box(0.07, 0.03, 0.2, coque, { y: 0 }); g.box(0.05, 0.03, 0.05, coque, { y: 0.004, z: 0.11 }); g.box(0.06, 0.02, 0.05, coque, { y: 0.03, z: -0.075 }); g.box(0.072, 0.006, 0.2, OR, { y: 0.026 }); for (let k = 0; k < n; k++) { const z = n === 1 ? 0 : -0.04 + k * 0.09; g.cyl(0.004, 0.005, 0.2, 5, BOIS, { y: 0.03, z }); g.box(0.09, 0.07, 0.004, BLANC, { y: 0.1, z: z + 0.004 }); g.box(0.07, 0.04, 0.004, BLANC, { y: 0.175, z: z + 0.004 }); } });
const tangue = (x, y, z, ry = 0) => (t, o) => o.makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationZ(Math.sin(t * 1.3) * 0.05)).setPosition(x, y + Math.sin(t * 1.1) * 0.006, z);
/** Le quai de pierre du côté de l'eau (+z), ses bittes et ses anneaux. */
function quai(m, w = 1.1) { m.body.box(w, 0.03, 0.22, PIERRE, { z: 0.66 }); m.body.box(w, 0.012, 0.02, 0x9a9488, { y: 0.03, z: 0.76 }); for (let k = 0; k < 6; k++) m.body.cyl(0.01, 0.012, 0.022, 6, FER, { x: -w * 0.42 + k * w * 0.168, y: 0.03, z: 0.72 }); }
const docker = () => perso(0x8a6a4a, 0x5b3a1e, 0x6a5a4a);

Object.assign(EMPIRE, {
  entrepot(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE);
    for (const [i, z] of [-0.26, 0.08].entries()) { const F = cadre(m, -0.06, z); logis(F, rng, 0.62, 0.24, 0.16, { forme: 'pignon', toit, mur: i ? 0xd9c9a8 : 0xc9a880, etages: 2, volet: BRUN, cols: 5, porte: false, cheminees: 0 }); F.b(0.09, 0.1, 0.008, BRUN, 0, 0.123).b(0.006, 0.1, 0.008, NOIR, 0, 0.126); }
    m.body.box(0.008, 0.26, 0.008, BOIS, { x: 0.3, z: 0.24 }); m.body.box(0.008, 0.008, 0.16, BOIS, { x: 0.3, y: 0.26, z: 0.3 });                                                          // potence de levage
    A(m, 'ballot', geoDe(g => { g.box(0.04, 0.035, 0.04, 0xd8c9a0, { y: -0.035 }); g.box(0.002, 0.14, 0.002, 0x6a5a4a, { y: 0 }); }), monte(0.3, 0.36, 0.06, 0.22, 0.6));
    caisses(m, 0.4, -0.1, 4); caisses(m, 0.44, 0.1, 3); tonneaux(m, -0.5, 0.4, 4); tonneaux(m, 0.1, 0.42, 3); sacs(m, -0.2, 0.42, 5); lanterne(m, 0.56, 0.36); lanterne(m, -0.6, 0.0);
    A(m, 'chariot', charrette(0xb08a5a), trajet([[0.85, 0.5], [0.3, 0.52], [-0.4, 0.56], [-0.85, 0.4]], 0.04, 0, { flip: false })); A(m, 'chariot2', charrette(0x9a6a42), trajet(tour6(0.8, -1), 0.035, 0, { loop: true }));
    A(m, 'commis', perso(0x3a4a6a), trajet([[0.3, 0.3], [0.44, 0.0], [0.4, -0.2]], 0.02, 0)); A(m, 'portefaix', docker(), trajet([[-0.5, 0.34], [-0.06, 0.24], [0.2, 0.36]], 0.025, 0)); A(m, 'chat', geoDe(g => { g.box(0.006, 0.008, 0.018, 0x4a4654, { y: 0.004 }); g.box(0.006, 0.006, 0.006, 0x4a4654, { y: 0.01, z: 0.01 }); }), trajet([[0.38, -0.02], [0.5, 0.2], [0.36, 0.3]], 0.03, 0, { loop: true }));
    return m;
  },
  grenier(rng, v) {
    const m = M(), F = cadre(m, -0.05, -0.1), toit = v % 2 ? rng.pick(ARDOISE) : rng.pick(TUILE);
    const top = logis(F, rng, 0.4, 0.28, 0.3, { forme: 'pignon', toit, mur: rng.pick([0xe6d2b0, 0xd9c9a8]), etages: 3, volet: BRUN, cols: 4, cheminees: 0, porteX: -0.1, porteC: BRUN });
    F.b(0.07, 0.07, 0.05, 0xe6d2b0, 0, 0.14, 0.3).toit(0.09, 0.07, 0.03, toit, 0, 0.14, 0.37, true).b(0.006, 0.006, 0.1, BOIS, 0, 0.2, 0.38);                                           // lucarne à poulie
    A(m, 'sac', geoDe(g => { g.ball(0.018, 0xd8c9a0, { y: -0.02, sy: 0.8 }, 1); g.box(0.002, 0.3, 0.002, 0x6a5a4a, { y: 0 }); }), monte(-0.05, 0.14, 0.05, 0.34, 0.5));
    for (const x of [0.36, 0.5]) { m.body.cyl(0.05, 0.055, 0.2, 10, 0xd9c9a8, { x, z: -0.3 + (x - 0.36) }); m.body.cone(0.06, 0.06, 10, toit, { x, y: 0.2, z: -0.3 + (x - 0.36) }); }           // silos de pierre
    sacs(m, 0.1, 0.16, 6); sacs(m, -0.3, 0.2, 4); m.body.box(0.14, 0.004, 0.14, 0xe2c25a, { x: 0.4, z: 0.3 }); m.body.cone(0.05, 0.05, 8, 0xe2c25a, { x: 0.4, z: 0.3 }); tonneaux(m, -0.52, -0.1, 2); lanterne(m, 0.2, 0.3);
    arbre(m, -0.6, 0.45, 1); A(m, 'charrette', charrette(0xe2c25a), trajet([[0.85, 0.55], [0.1, 0.4], [-0.3, 0.44], [-0.85, 0.5]], 0.04, 0, { flip: false })); A(m, 'meunier', perso(BLANC, BLANC), trajet([[-0.05, 0.1], [0.1, 0.3], [0.36, 0.34]], 0.02, 0));
    A(m, 'vanneur', perso(0x8a6a4a, 0xc9a85a), trajet([[0.3, 0.24], [0.5, 0.36]], 0.01, 0)); A(m, 'moineaux', oiseaux(0x8a6a4a, 0.08), { pivot: [0.4, 0.12, 0.3], speed: 2 }); A(m, 'chat', geoDe(g => { g.box(0.006, 0.008, 0.018, 0xd8a050, { y: 0.004 }); g.box(0.006, 0.006, 0.006, 0xd8a050, { y: 0.01, z: 0.01 }); }), trajet([[-0.3, 0.26], [0.0, 0.2], [0.2, 0.22]], 0.025, 0));
    return m;
  },
  marche(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE); pave(m, 1.0, 1.0, 0, 0, Math.PI / 4);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { m.body.box(0.02, 0.15, 0.02, BOIS, { x: -0.28 + i * 0.14, z: s * 0.15 }); m.body.box(0.004, 0.06, 0.05, BOIS, { x: -0.28 + i * 0.14, y: 0.11, z: s * 0.125, rx: s * 0.6 }); } // la halle : poteaux et aisseliers
    m.body.roof(0.68, 0.42, 0.16, toit, { y: 0.15 }); m.body.box(0.6, 0.012, 0.012, BOIS, { y: 0.15, z: 0.15 }); m.body.box(0.6, 0.012, 0.012, BOIS, { y: 0.15, z: -0.15 }); if (v % 3 === 0) { m.body.box(0.05, 0.05, 0.05, BLANC, { y: 0.29 }); m.body.cone(0.045, 0.05, 4, toit, { y: 0.34, ry: 0.785 }); }
    for (let k = 0; k < 4; k++) { m.body.box(0.1, 0.03, 0.05, BOIS, { x: -0.21 + k * 0.14, z: 0.0 }); for (let q = 0; q < 3; q++) m.body.ball(0.01, [0xe2504a, 0xf2c94c, 0x7fb23c, 0xe98a5a][(k + q) % 4], { x: -0.24 + k * 0.14 + q * 0.03, y: 0.036, z: 0 }, 0); }
    const C = [ROUGE, 0x3a6a8a, 0xe2b84a, 0x3a7a4a, 0x8a4a8a, ROUGE]; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; etal(m, Math.cos(a) * 0.56, Math.sin(a) * 0.56, -a + Math.PI / 2, C[k]); }
    tonneaux(m, 0.36, 0.3, 3); caisses(m, -0.42, -0.26, 3); sacs(m, -0.4, 0.28, 4); lanterne(m, 0.4, -0.1); lanterne(m, -0.4, 0.06); m.body.box(0.05, 0.06, 0.004, 0xe8e2d8, { x: 0.4, y: 0.04, z: -0.3, ry: 0.5 });
    ['chaland', 'chalande', 'chaland2', 'chalande2'].forEach((id, i) => A(m, id, i % 2 ? dame([0xb05a7a, 0x7a8a6a][i >> 1]) : perso([0x6a4a3a, 0x3a4a6a][i >> 1]), trajet(tour6(0.4 + (i % 2) * 0.04, i % 2 ? -1 : 1), 0.02 + i * 0.004, 0, { loop: true })));
    A(m, 'marchande', dame(0xa85a4a), trajet([[-0.2, 0.06], [0.2, 0.06]], 0.012, 0)); A(m, 'charrette', charrette(0x7fb23c), trajet(tour6(0.8), 0.04, 0, { loop: true })); A(m, 'pigeons', oiseaux(), { pivot: [0, 0.38, 0], speed: 0.9 });
    A(m, 'chien', geoDe(g => { g.box(0.008, 0.01, 0.022, 0x8a5a3a, { y: 0.006 }); g.box(0.007, 0.008, 0.008, 0x8a5a3a, { y: 0.012, z: 0.014 }); }), trajet(tour6(0.3, -1), 0.06, 0, { loop: true })); A(m, 'balance', geoDe(g => { g.box(0.05, 0.003, 0.003, OR); g.cyl(0.01, 0.01, 0.002, 6, OR, { x: -0.022, y: -0.014 }); g.cyl(0.01, 0.01, 0.002, 6, OR, { x: 0.022, y: -0.014 }); }), balance(0.21, 0.08, 0, 0.2, 2, 'z'));
    return m;
  },
  comptoir(rng, v) {
    const m = M(), F = cadre(m, 0, -0.16), mur = rng.pick(MURS), toit = rng.pick(ARDOISE);
    const top = logis(F, rng, 0.56, 0.26, 0.22, { mur, toit, cheminees: 2, fumee: 0.3, porte: false, etages: 2, y: 0.07 }); F.b(0.56, 0.07, 0.26, mur, 0, 0).b(0.57, 0.014, 0.27, PIERRE, 0, 0);
    for (let k = 0; k < 5; k++) { F.b(0.07, 0.055, 0.008, NOIR, -0.2 + k * 0.1, 0.132).b(0.02, 0.07, 0.03, PIERRE, -0.25 + k * 0.1, 0.14); } F.b(0.02, 0.07, 0.03, PIERRE, 0.25, 0.14);          // arcades du rez-de-chaussée
    F.b(0.16, 0.03, 0.004, v % 2 ? 0x3a6a4a : BLEU, 0, 0.134, 0.085).b(0.1, 0.012, 0.005, OR, 0, 0.136, 0.094);                                                                          // enseigne
    for (let k = 0; k < 4; k++) m.body.box(0.06, 0.04, 0.045, [0xd8c9a0, 0xb05a4a, 0x5a7a9a, 0xe2c25a][k], { x: -0.4 + (k % 2) * 0.07, y: k > 1 ? 0.04 : 0, z: 0.3 });                        // ballots d'étoffes
    caisses(m, 0.36, 0.26, 4); tonneaux(m, 0.14, 0.34, 3); sacs(m, -0.12, 0.36, 4); for (let k = 0; k < 3; k++) m.body.cyl(0.014, 0.01, 0.03, 6, 0x9a6a8a, { x: 0.5 + k * 0.03, z: -0.02 }); lanterne(m, 0.3, 0.06); lanterne(m, -0.3, 0.06);
    pave(m, 0.7, 0.34, 0, 0.26); arbre(m, 0.62, 0.5, 0.9); A(m, 'negociant', perso(0x3a4a6a, NOIR), trajet([[0, 0.02], [0.2, 0.2], [0.36, 0.16]], 0.018, 0)); A(m, 'commis', perso(0x6a4a3a), trajet([[-0.36, 0.2], [-0.1, 0.26], [0.1, 0.24]], 0.02, 0));
    A(m, 'portefaix', docker(), trajet([[0.4, 0.4], [0.1, 0.02]], 0.022, 0)); A(m, 'chariot', charrette(0x5a7a9a), trajet([[-0.85, 0.5], [0, 0.5], [0.85, 0.5]], 0.045, 0, { flip: false })); A(m, 'balance', geoDe(g => { g.box(0.06, 0.004, 0.004, OR); g.cyl(0.012, 0.012, 0.002, 6, OR, { x: -0.026, y: -0.02 }); g.cyl(0.012, 0.012, 0.002, 6, OR, { x: 0.026, y: -0.02 }); }), balance(-0.3, 0.1, 0.1, 0.2, 1.8, 'z'));
    m.body.box(0.006, 0.1, 0.006, FER, { x: -0.3, z: 0.1 }); drapeau(m, 0, top, -0.16, undefined, 0.08);
    return m;
  },
  port(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE); quai(m); pave(m, 1.0, 0.4, 0, 0.36);
    logis(cadre(m, -0.3, -0.2), rng, 0.4, 0.2, 0.15, { forme: 'pignon', toit, mur: 0xd9c9a8, volet: BRUN, etages: 2, cheminees: 1, fumee: 0.3 });                                          // capitainerie
    logis(cadre(m, 0.3, -0.16, 0.2), rng, 0.34, 0.22, 0.12, { forme: 'pignon', toit, mur: 0xc9a880, volet: BRUN, etages: 1, cheminees: 0, porte: false });                                  // magasin
    m.body.cyl(0.05, 0.06, 0.06, 8, PIERRE, { x: 0.34, z: 0.56 }); m.body.box(0.05, 0.14, 0.05, BOIS, { x: 0.34, y: 0.06, z: 0.56 }); m.body.box(0.012, 0.012, 0.34, BOIS, { x: 0.34, y: 0.2, z: 0.7, rx: -0.4 }); // grue à cage d'écureuil
    A(m, 'roue', geoDe(g => { g.cyl(0.05, 0.05, 0.03, 10, BOIS, { rz: Math.PI / 2 }); g.box(0.034, 0.1, 0.008, BRUN); g.box(0.034, 0.008, 0.1, BRUN); }), { pivot: [0.34, 0.1, 0.5], axis: 'x', speed: 1.4 });
    A(m, 'charge', geoDe(g => { g.box(0.04, 0.035, 0.04, 0xb08a5a, { y: -0.035 }); g.box(0.002, 0.2, 0.002, 0x6a5a4a); }), monte(0.34, 0.86, 0.03, 0.2, 0.7));
    m.body.box(0.1, 0.012, 0.3, BOIS, { x: -0.3, y: 0.012, z: 0.9 }); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) m.body.cyl(0.008, 0.008, 0.16, 5, BRUN, { x: -0.3 + s * 0.05, y: -0.12, z: 0.8 + k * 0.1 });                 // ponton
    A(m, 'navire', bateau(0x6a4a30, 2 + (v % 2)), tangue(0.05, -0.1, 0.96, Math.PI / 2)); A(m, 'barque', geoDe(g => { g.box(0.03, 0.014, 0.08, 0x8a5a3a); g.box(0.02, 0.014, 0.02, 0x8a5a3a, { z: 0.045 }); }), tangue(-0.44, -0.11, 0.92, 0.3));
    tonneaux(m, -0.02, 0.5, 4); caisses(m, 0.1, 0.36, 4); sacs(m, -0.2, 0.52, 4); lanterne(m, -0.5, 0.56); lanterne(m, 0.5, 0.4); m.body.box(0.1, 0.004, 0.1, 0x6a5a4a, { x: -0.5, y: 0.03, z: 0.66 }); m.body.add(new THREE.TorusGeometry(0.02, 0.006, 4, 8).rotateX(Math.PI / 2), 0xd8c9a0, { x: 0.16, y: 0.036, z: 0.68 });
    A(m, 'docker', docker(), trajet([[0.1, 0.4], [0.2, 0.66]], 0.02, 0)); A(m, 'docker2', docker(), trajet([[-0.1, 0.5], [-0.3, 0.7], [-0.3, 0.98]], 0.022, 0.012)); A(m, 'capitaine', perso(BLEU, NOIR), trajet([[-0.3, -0.08], [-0.1, 0.3], [0.0, 0.62]], 0.018, 0));
    A(m, 'chariot', charrette(0xb08a5a), trajet([[0.85, 0.3], [0.2, 0.26], [-0.5, 0.3], [-0.85, 0.2]], 0.04, 0, { flip: false })); A(m, 'mouettes', oiseaux(BLANC, 0.3), { pivot: [0, 0.4, 0.7], speed: -0.7 }); drapeau(m, -0.3, 0.24, -0.2, undefined, 0.08);
    return m;
  },
  banque(rng, v) {
    const m = M(), F = cadre(m, 0, -0.14), mur = rng.pick([0xefe7d6, 0xe9e0ca]);
    logis(F, rng, 0.52, 0.34, 0.22, { mur, forme: v % 2 ? 'croupe' : 'plat', toit: rng.pick(ARDOISE), volet: null, cheminees: 2, porte: false, cols: 6 });
    for (let k = 0; k < 3; k++) F.b(0.5 - k * 0.04, 0.012, 0.12 - k * 0.025, PIERRE, 0, 0.21 - k * 0.012, k * 0.012); colonnade(F, 6, 0.4, 0.17, 0, 0.21, 0.036); fronton(F, 0.46, 0.07, 0, 0.21, 0.22);
    F.b(0.06, 0.1, 0.01, 0x4a3a2a, 0, 0.172, 0.036).ball(0.02, OR, 0, 0.212, 0.25); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) F.b(0.035, 0.05, 0.004, FER, s * (0.1 + k * 0.08), 0.172, 0.06);  // porte de bronze, fenêtres grillées
    pave(m, 0.6, 0.3, 0, 0.3); for (const s of [-1, 1]) { lanterne(m, s * 0.26, 0.2, 0.18); m.body.cone(0.026, 0.07, 8, BUIS, { x: s * 0.4, z: 0.12 }); m.body.box(0.04, 0.03, 0.04, PIERRE, { x: s * 0.4, z: 0.12 }); arbre(m, s * 0.62, 0.5, 0.9); }
    A(m, 'fourgon', geoDe(g => { for (const s of [-1, 1]) { g.box(0.012, 0.02, 0.045, 0x7a5236, { x: s * 0.009, y: 0.016, z: 0.07 }); g.cyl(0.014, 0.014, 0.004, 8, FER, { x: s * 0.022, y: 0.014, z: -0.02, rz: Math.PI / 2 }); } g.box(0.04, 0.04, 0.07, FER, { y: 0.02, z: -0.015 }); g.box(0.042, 0.006, 0.02, OR, { y: 0.036, z: -0.015 }); }), trajet([[0.85, 0.5], [0.2, 0.4], [-0.2, 0.4], [-0.85, 0.5]], 0.035, 0, { flip: false }));
    A(m, 'garde', soldat(), trajet([[-0.1, 0.12], [-0.1, 0.24]], 0.008, 0)); A(m, 'garde2', soldat(), trajet([[0.1, 0.24], [0.1, 0.12]], 0.008, 0)); A(m, 'banquier', perso(NOIR, NOIR), trajet([[0, 0.06], [0.1, 0.3], [0.4, 0.4]], 0.018, 0)); A(m, 'cliente', dame(0x8a5ab0), trajet([[-0.5, 0.5], [-0.1, 0.32], [-0.02, 0.08]], 0.016, 0));
    rue(m, 0.8, { carrosse: true }); drapeau(m, 0, 0.3, -0.14, undefined, 0.08);
    return m;
  },
  gare(rng, v) { // en 1789 : le relais de poste, sa cour, ses écuries et ses diligences
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE), mur = rng.pick(MURS); pave(m, 0.7, 0.5, 0, 0.14);
    const top = logis(cadre(m, 0, -0.3), rng, 0.6, 0.2, 0.17, { mur, toit, cheminees: 2, fumee: 0.4, porte: false }); m.body.box(0.1, 0.11, 0.21, NOIR, { z: -0.3 }); m.body.box(0.12, 0.012, 0.22, BLANC, { y: 0.11, z: -0.3 });               // porche charretier
    m.body.cyl(0.035, 0.035, 0.008, 12, BLANC, { y: 0.19, z: -0.195, rx: Math.PI / 2 }); A(m, 'aiguille', geoDe(g => g.box(0.004, 0.026, 0.004, NOIR)), { pivot: [0, 0.19, -0.188], axis: 'z', speed: -0.4 });                            // horloge
    for (const s of [-1, 1]) { const F = cadre(m, s * 0.38, 0.12, Math.PI / 2 * s); logis(F, rng, 0.46, 0.14, 0.1, { forme: 'pignon', toit, mur: 0xd9c9a8, etages: 1, fen: false, porte: false, cheminees: 0 }); for (let k = 0; k < 4; k++) F.b(0.06, 0.07, 0.008, BRUN, -0.17 + k * 0.11, 0.073); } // écuries
    m.body.box(0.2, 0.03, 0.05, PIERRE, { x: 0.0, z: 0.36 }); m.body.box(0.18, 0.004, 0.035, EAU, { y: 0.028, z: 0.36 }); for (let k = 0; k < 3; k++) m.body.cyl(0.03, 0.03, 0.05, 8, 0xe2c25a, { x: -0.2 + k * 0.05, y: 0.03, z: 0.42, rz: Math.PI / 2 });
    lanterne(m, 0.14, -0.14, 0.18); lanterne(m, -0.14, -0.14, 0.18); tonneaux(m, 0.2, 0.44, 2); caisses(m, -0.14, -0.12, 2); m.body.box(0.004, 0.14, 0.004, BOIS, { x: 0.3, z: 0.5 }); m.body.box(0.07, 0.03, 0.004, BLANC, { x: 0.3, y: 0.12, z: 0.5 });
    A(m, 'diligence', carrosse(0xc8a030), trajet([[0, 0.9], [0, 0.4], [0.16, 0.1], [0, -0.14], [-0.16, 0.1], [0, 0.4]], 0.06, 0, { loop: true })); A(m, 'malle', carrosse(0x3a5a7a), trajet([[0.85, 0.62], [0.3, 0.6], [-0.3, 0.6], [-0.85, 0.62]], 0.07, 0, { flip: false }));
    A(m, 'postillon', perso(BLEU, NOIR, 0xe2b84a), trajet([[0.05, -0.16], [0.2, 0.1], [0.3, 0.14]], 0.02, 0)); A(m, 'palefrenier', perso(0x8a6a4a, 0x5b3a1e), trajet([[-0.28, 0.0], [-0.1, 0.36], [0.1, 0.36]], 0.018, 0)); A(m, 'voyageuse', dame(0x7a5a8a), trajet([[-0.05, -0.16], [-0.1, 0.2], [0.0, 0.5]], 0.016, 0));
    A(m, 'cheval', geoDe(g => { g.box(0.016, 0.022, 0.05, 0x7a5236, { y: 0.016 }); g.box(0.012, 0.02, 0.016, 0x7a5236, { y: 0.02, z: 0.03, rx: 0.9 }); }), (t, o) => o.makeRotationX(Math.max(0, Math.sin(t * 0.8)) * 0.25).setPosition(0.04, 0, 0.3)); drapeau(m, 0, top, -0.3, undefined, 0.08);
    return m;
  },
  douane(rng, v) {
    const m = M(), toit = rng.pick(ARDOISE), mur = rng.pick(MURS); m.body.box(1.7, 0.006, 0.2, PAVE, { z: 0.3 });
    const top = logis(cadre(m, -0.1, -0.16), rng, 0.44, 0.22, 0.16, { mur, toit, cheminees: 1, fumee: 0.3, forme: v % 2 ? 'croupe' : 'mansarde' }); m.body.box(0.14, 0.04, 0.004, BLEU, { x: -0.1, y: 0.17, z: -0.046 }); m.body.box(0.08, 0.012, 0.005, OR, { x: -0.1, y: 0.184, z: -0.044 });
    for (const x of [-0.36, 0.36]) { m.body.box(0.05, 0.08, 0.05, BLANC, { x, z: 0.16 }); for (let k = 0; k < 4; k++) m.body.box(0.052, 0.01, 0.052, k % 2 ? ROUGE : BLEU, { x, y: 0.01 + k * 0.02, z: 0.16 }); m.body.cone(0.04, 0.03, 4, toit, { x, y: 0.08, z: 0.16, ry: 0.785 }); } // guérites rayées
    m.body.box(0.02, 0.08, 0.02, BLANC, { x: -0.3, z: 0.42 }); m.body.box(0.02, 0.06, 0.02, BLANC, { x: 0.3, z: 0.42 });
    A(m, 'barriere', geoDe(g => { for (let k = 0; k < 6; k++) g.box(0.1, 0.012, 0.012, k % 2 ? ROUGE : BLANC, { x: 0.05 + k * 0.1 }); g.box(0.04, 0.03, 0.03, FER, { x: -0.03 }); }), (t, o) => o.makeRotationZ(Math.max(0, Math.sin(t * 0.45)) * 1.2).setPosition(-0.3, 0.07, 0.3));       // la barrière se lève au passage
    m.body.box(0.006, 0.12, 0.006, FER, { x: 0.2, z: 0.02 }); A(m, 'balance', geoDe(g => { g.box(0.08, 0.004, 0.004, FER); g.cyl(0.016, 0.016, 0.003, 6, FER, { x: -0.036, y: -0.03 }); g.cyl(0.016, 0.016, 0.003, 6, FER, { x: 0.036, y: -0.03 }); }), balance(0.2, 0.12, 0.02, 0.18, 1.6, 'z'));
    caisses(m, 0.36, -0.1, 4); tonneaux(m, 0.5, 0.06, 3); sacs(m, 0.3, 0.08, 3); lanterne(m, -0.44, 0.44); lanterne(m, 0.44, 0.44); arbre(m, -0.6, -0.3, 1); arbre(m, 0.6, -0.4, 0.9);
    A(m, 'chariot', charrette(0xb08a5a), trajet([[-0.85, 0.3], [0.85, 0.3]], 0.03, 0, { flip: false })); A(m, 'douanier', soldat(), trajet([[-0.36, 0.22], [-0.2, 0.36]], 0.01, 0)); A(m, 'douanier2', soldat(), trajet([[0.36, 0.22], [0.36, 0.0], [0.24, -0.04]], 0.015, 0));
    A(m, 'commis', perso(0x3a4a6a), trajet([[-0.1, -0.04], [0.2, 0.06], [0.36, 0.0]], 0.016, 0)); A(m, 'marchand', perso(0x6a4a3a), trajet([[0.5, 0.2], [0.3, 0.1]], 0.012, 0)); drapeau(m, -0.1, top, -0.16, undefined, 0.1);
    return m;
  },
  phare(rng, v) {
    const m = M(), h = 0.62 + (v % 2) * 0.12; for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; m.body.add(new THREE.DodecahedronGeometry(0.1 + (k % 3) * 0.03), k % 2 ? 0x9d978f : 0xb0aaa2, { x: Math.cos(a) * 0.2, y: 0.02, z: 0.3 + Math.sin(a) * 0.16, sy: 0.6 }); } // rochers
    m.body.cyl(0.13, 0.15, 0.06, 10, PIERRE, { z: 0.3 }); m.body.add(new THREE.CylinderGeometry(0.07, 0.11, h, 10, 5).translate(0, h / 2, 0), v % 3 === 1 ? ((x, y) => (Math.floor(y / (h / 5)) % 2 ? ROUGE : BLANC)) : BLANC, { y: 0.06, z: 0.3 });
    m.body.cyl(0.1, 0.1, 0.016, 10, PIERRE, { y: h + 0.06, z: 0.3 }); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; m.body.box(0.004, 0.03, 0.004, FER, { x: Math.cos(a) * 0.095, y: h + 0.076, z: 0.3 + Math.sin(a) * 0.095 }); }
    m.win.cyl(0.05, 0.05, 0.07, 8, 0xfff2b0, { y: h + 0.076, z: 0.3 }); m.body.cone(0.065, 0.06, 8, v % 2 ? 0x5d6f80 : ROUGE, { y: h + 0.146, z: 0.3 }); m.body.ball(0.012, OR, { y: h + 0.21, z: 0.3 }, 1); for (const y of [0.2, 0.38, 0.54]) m.win.box(0.016, 0.03, 0.008, VITRE, { y, z: 0.3 + 0.105 - y * 0.05 }); m.body.box(0.035, 0.06, 0.008, BRUN, { y: 0.06, z: 0.412 });
    A(m, 'feu', geoDe(g => { g.cone(0.04, 0.9, 6, 0xfff2b0, { rz: Math.PI / 2, x: 0.9 }); g.cone(0.04, 0.9, 6, 0xfff2b0, { rz: -Math.PI / 2, x: -0.9 }); }), { glow: true, move: (t, o) => U.uNight.value > 0.35 ? o.makeRotationY(t * 0.8).setPosition(0, h + 0.11, 0.3) : o.makeScale(0, 0, 0) }); // les faisceaux ne se voient que la nuit
    logis(cadre(m, -0.2, -0.3, 0.3), rng, 0.3, 0.18, 0.1, { forme: 'pignon', toit: rng.pick(TUILE), mur: BLANC, volet: BLEU, etages: 1, cheminees: 1, fumee: 0.3 });                              // maison du gardien
    m.body.box(0.14, 0.03, 0.1, BOIS, { x: 0.36, z: -0.3 }); for (let k = 0; k < 3; k++) m.body.box(0.12, 0.02, 0.02, 0x9a6a42, { x: 0.36, y: 0.03 + k * 0.02, z: -0.3 }); tonneaux(m, 0.3, -0.1, 2); haie(m, -0.5, -0.02, -0.1, 0.02, 0.022, PIERRE);
    A(m, 'gardien', perso(BLEU, NOIR), trajet([[-0.14, -0.18], [0.0, 0.06], [0.0, 0.2]], 0.015, 0)); A(m, 'mouettes', oiseaux(BLANC, 0.22), { pivot: [0, h + 0.2, 0.3], speed: -0.7 }); A(m, 'mouettes2', oiseaux(BLANC, 0.12), { pivot: [0.2, 0.3, 0.5], speed: 1.1 });
    A(m, 'barque', geoDe(g => { g.box(0.03, 0.014, 0.08, 0x8a5a3a); g.box(0.02, 0.014, 0.02, 0x8a5a3a, { z: 0.045 }); g.cyl(0.003, 0.003, 0.08, 4, BOIS, { y: 0.01 }); g.box(0.04, 0.05, 0.003, BLANC, { y: 0.05 }); }), tangue(0.4, -0.11, 0.9, 0.6)); A(m, 'linge', linge(), balance(-0.44, 0.08, -0.14, 0.25, 2.2));
    drapeau(m, 0.3, 0, 0.1, undefined, 0.2);
    return m;
  },
  chantier_naval(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE); quai(m, 0.5); m.body.box(0.26, 0.012, 0.9, 0x9a8a6a, { x: 0.1, y: 0.012, z: 0.4, rx: 0.06 });                                    // cale de lancement
    for (let k = 0; k < 9; k++) { const z = 0.0 + k * 0.09, w = 0.1 * Math.sin((k + 0.6) / 9.4 * Math.PI) + 0.02; m.body.box(w * 2, 0.012, 0.012, 0xb08a5a, { x: 0.1, y: 0.03, z }); for (const s of [-1, 1]) m.body.box(0.01, 0.1, 0.012, 0xb08a5a, { x: 0.1 + s * w, y: 0.03, z, rz: -s * 0.25 }); } // membrures
    m.body.box(0.02, 0.02, 0.84, 0x6a4a30, { x: 0.1, y: 0.02, z: 0.36 }); if (v % 2) for (const s of [-1, 1]) m.body.box(0.008, 0.05, 0.5, 0x9a6a42, { x: 0.1 + s * 0.1, y: 0.04, z: 0.3, rz: -s * 0.25 });                // quille, premiers bordés
    for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) m.body.box(0.008, 0.16, 0.008, BOIS, { x: 0.1 + s * 0.2, z: 0.05 + k * 0.2 }); m.body.box(0.04, 0.006, 0.66, BOIS, { x: 0.1 + s * 0.2, y: 0.1, z: 0.35 }); m.body.box(0.008, 0.2, 0.008, BOIS, { x: 0.1 + s * 0.2, z: 0.1, rx: 1.1, y: 0.0 }); } // échafaudages
    logis(cadre(m, -0.42, -0.3), rng, 0.34, 0.2, 0.12, { forme: 'pignon', toit, mur: 0xc9a880, volet: BRUN, etages: 1, cheminees: 1, fumee: 0.5 });
    for (let k = 0; k < 5; k++) m.body.cyl(0.016, 0.016, 0.3, 6, 0x9a6a42, { x: -0.5 + (k % 3) * 0.034, y: 0.016 + (k > 2 ? 0.03 : 0), z: 0.2, rx: Math.PI / 2 });                                        // grumes
    for (let k = 0; k < 4; k++) m.body.box(0.3, 0.008, 0.03, 0xd8b880, { x: -0.3, y: k * 0.008, z: 0.42 + k * 0.004 }); tonneaux(m, -0.24, -0.06, 3); m.body.cyl(0.03, 0.035, 0.04, 8, NOIR, { x: -0.1, z: 0.3 }); m.emitters.push({ x: -0.1, y: 0.06, z: 0.3, type: 'dark', rate: 0.4 }); // chaudron de brai
    m.body.box(0.3, 0.05, 0.02, BOIS, { x: -0.44, y: 0.05, z: 0.0 }); for (const x of [-0.56, -0.32]) m.body.box(0.012, 0.05, 0.05, BOIS, { x, z: 0.0 }); A(m, 'scie', geoDe(g => { g.box(0.004, 0.09, 0.02, 0xb8bcc6); g.box(0.03, 0.006, 0.006, BOIS, { y: 0.045 }); }), (t, o) => o.makeTranslation(-0.44 + Math.sin(t * 0.3) * 0.08, 0.05 + Math.sin(t * 7) * 0.02, 0.0)); // scie de long
    A(m, 'charpentier', docker(), trajet([[-0.14, 0.1], [-0.14, 0.6]], 0.015, 0)); A(m, 'charpentier2', docker(), trajet([[0.34, 0.6], [0.34, 0.1]], 0.015, 0)); A(m, 'marteau', geoDe(g => { g.box(0.004, 0.03, 0.004, BOIS, { y: 0.015 }); g.box(0.014, 0.008, 0.008, FER, { y: 0.03 }); }), (t, o) => o.makeRotationX(Math.abs(Math.sin(t * 5)) * 1.1).setPosition(0.3, 0.1, 0.36));
    A(m, 'grumier', charrette(0x9a6a42), trajet([[-0.85, 0.3], [-0.5, 0.32], [-0.3, 0.3]], 0.03, 0, { flip: false })); A(m, 'maitre', perso(0x3a4a6a, NOIR), trajet([[-0.3, -0.16], [-0.2, 0.12], [-0.2, 0.5]], 0.014, 0)); A(m, 'mouettes', oiseaux(BLANC, 0.2), { pivot: [0.1, 0.4, 0.6], speed: 0.8 });
    drapeau(m, 0.1, 0.03, 0.02, undefined, 0.18);
    return m;
  },
  cale_seche(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE);
    for (const s of [-1, 1]) { m.body.box(0.1, 0.1, 0.9, PIERRE, { x: 0.05 + s * 0.24, z: 0.36 }); for (let k = 0; k < 3; k++) m.body.box(0.04, 0.03, 0.9, 0x9a9488, { x: 0.05 + s * (0.17 - k * 0.035), y: k * 0.03 - 0.02 * 0, z: 0.36 }); }   // bajoyers à gradins
    m.body.box(0.38, 0.1, 0.1, PIERRE, { x: 0.05, z: -0.1 }); m.body.box(0.28, 0.012, 0.86, 0x7a8a8a, { x: 0.05, z: 0.36 }); m.body.box(0.3, 0.09, 0.02, BRUN, { x: 0.05, z: 0.8 }); for (let k = 0; k < 3; k++) m.body.box(0.3, 0.006, 0.026, FER, { x: 0.05, y: 0.02 + k * 0.03, z: 0.8 }); // radier, porte-écluse
    for (let k = 0; k < 5; k++) m.body.box(0.06, 0.02, 0.03, BOIS, { x: 0.05, y: 0.012, z: 0.08 + k * 0.13 });                                                                                          // tins
    m.body.box(0.07, 0.035, 0.52, 0x6a4a30, { x: 0.05, y: 0.034, z: 0.34 }); m.body.box(0.05, 0.035, 0.06, 0x6a4a30, { x: 0.05, y: 0.04, z: 0.62 }); m.body.box(0.074, 0.006, 0.52, OR, { x: 0.05, y: 0.066, z: 0.34 });       // navire au radoub
    for (let k = 0; k < 2 + (v % 2); k++) m.body.cyl(0.004, 0.005, 0.24, 5, BOIS, { x: 0.05, y: 0.07, z: 0.2 + k * 0.14 }); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) m.body.box(0.008, 0.008, 0.14, BOIS, { x: 0.05 + s * 0.1, y: 0.07, z: 0.16 + k * 0.16, ry: 1.2 * s, rz: 0.4 * s }); // étais
    m.body.cyl(0.03, 0.035, 0.05, 8, BOIS, { x: -0.34, z: 0.6 }); A(m, 'cabestan', geoDe(g => { g.box(0.16, 0.008, 0.008, BOIS); g.box(0.008, 0.008, 0.16, BOIS); }), { pivot: [-0.34, 0.05, 0.6], speed: 0.6 });
    A(m, 'haleurs', geoDe(g => { for (const [x, z] of [[0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]]) { g.box(0.011, 0.03, 0.008, 0x8a6a4a, { x, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); } }), { pivot: [-0.34, 0, 0.6], speed: 0.6 });
    logis(cadre(m, -0.4, -0.28), rng, 0.36, 0.2, 0.13, { forme: 'pignon', toit, mur: 0xd9c9a8, volet: BRUN, etages: 1, cheminees: 1, fumee: 0.4 }); m.body.box(0.008, 0.3, 0.008, BOIS, { x: 0.4, z: 0.2 }); m.body.box(0.008, 0.008, 0.3, BOIS, { x: 0.4, y: 0.3, z: 0.2, ry: Math.PI / 2 - 0.2 });
    A(m, 'charge', geoDe(g => { g.box(0.05, 0.02, 0.02, 0x9a6a42, { y: -0.02 }); g.box(0.002, 0.2, 0.002, 0x6a5a4a); }), monte(0.28, 0.2, 0.12, 0.28, 0.5)); tonneaux(m, 0.44, -0.1, 3); caisses(m, -0.14, -0.12, 2); for (let k = 0; k < 4; k++) m.body.box(0.26, 0.008, 0.03, 0xd8b880, { x: -0.4, y: k * 0.008, z: 0.1 });
    m.body.cyl(0.03, 0.035, 0.04, 8, NOIR, { x: -0.2, z: 0.3 }); m.emitters.push({ x: -0.2, y: 0.06, z: 0.3, type: 'dark', rate: 0.4 }); lanterne(m, 0.44, 0.6); lanterne(m, -0.44, 0.3);
    A(m, 'calfat', docker(), trajet([[0.05 - 0.19, 0.1], [0.05 - 0.19, 0.7]], 0.014, 0.1)); A(m, 'calfat2', docker(), trajet([[0.24, 0.7], [0.24, 0.1]], 0.014, 0.1)); A(m, 'ingenieur', perso(BLEU, NOIR), trajet([[-0.3, -0.14], [0.0, -0.1], [0.3, -0.02]], 0.014, 0.0));
    A(m, 'mouettes', oiseaux(BLANC, 0.2), { pivot: [0.05, 0.4, 0.5], speed: 0.8 }); drapeau(m, -0.4, 0.2, -0.28, undefined, 0.08);
    return m;
  },
  colonie(rng, v) {
    const m = M(); for (let k = 0; k < 30; k++) { const a = k / 30 * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.22) continue; m.body.cyl(0.014, 0.016, 0.1 + (k % 2) * 0.012, 5, k % 3 ? 0x9a6a42 : 0x8a5a3a, { x: Math.cos(a) * 0.66, z: Math.sin(a) * 0.66 }); m.body.cone(0.014, 0.02, 5, 0x9a6a42, { x: Math.cos(a) * 0.66, y: 0.1 + (k % 2) * 0.012, z: Math.sin(a) * 0.66 }); } // palissade
    const F = cadre(m, 0, -0.3); F.b(0.24, 0.1, 0.2, 0x9a6a42, 0, 0).b(0.3, 0.09, 0.26, 0x8a5a3a, 0, 0, 0.1).tronc(0.32, 0.28, 0.1, 0.1, 0x6a5a3a, 0, 0, 0.19); for (let k = 0; k < 4; k++) F.b(0.24, 0.004, 0.204, BRUN, 0, 0, 0.02 + k * 0.022); F.b(0.03, 0.05, 0.008, BRUN, 0, 0.102).w(0.02, 0.01, 0.266, -0.08, 0, 0.14).w(0.02, 0.01, 0.266, 0.08, 0, 0.14); // fortin de rondins
    for (const [x, z, ry] of [[-0.34, 0.0, 0.3], [0.34, -0.02, -0.3]]) logis(cadre(m, x, z, ry), rng, 0.2, 0.14, 0.07, { forme: 'chaume', toit: 0x8a7a4a, mur: 0x9a6a42, volet: null, etages: 1, cols: 2, cheminees: 1, fumee: x < 0 ? 0.3 : 0 });  // cabanes de rondins
    for (const [x, z] of [[0.26, 0.3], [-0.24, 0.34], [0.02, 0.42]].slice(0, 2 + (v % 2))) { m.body.cone(0.07, 0.1, 6, 0xe8e2d0, { x, z }); m.body.box(0.02, 0.05, 0.004, 0x6a5a4a, { x, z: z + 0.062 }); }                                                // tentes
    m.body.cyl(0.03, 0.03, 0.008, 8, 0x4a4654, { z: 0.14 }); for (let k = 0; k < 3; k++) m.body.box(0.05, 0.008, 0.008, BRUN, { z: 0.14, y: 0.008, ry: k * 1.05 }); m.emitters.push({ x: 0, y: 0.03, z: 0.14, type: 'smoke', rate: 0.8 }); m.neon.cone(0.014, 0.03, 5, 0xffa040, { y: 0.01, z: 0.14 }); // feu de camp
    caisses(m, 0.44, 0.2, 3); tonneaux(m, -0.46, 0.2, 3); sacs(m, 0.14, -0.1, 3); m.body.box(0.2, 0.006, 0.1, 0x7a5a3a, { x: -0.3, z: -0.4 }); for (let k = 0; k < 6; k++) m.body.ball(0.012, VERT, { x: -0.38 + k * 0.03, y: 0.01, z: -0.4 }, 0); for (let k = 0; k < 3; k++) m.body.cyl(0.012, 0.012, 0.16, 5, 0x9a6a42, { x: 0.44, y: 0.012 + k * 0.0, z: -0.36 + k * 0.03, rx: Math.PI / 2 });
    A(m, 'colon', perso(0x8a6a4a, 0x5b3a1e), trajet([[0.0, -0.18], [0.1, 0.1], [0.3, 0.2]], 0.018, 0)); A(m, 'colone', dame(0x7a8a6a), trajet([[-0.3, 0.1], [-0.06, 0.16], [-0.3, -0.34]], 0.016, 0)); A(m, 'sentinelle', soldat(), trajet([[-0.14, 0.6], [0.14, 0.6]], 0.01, 0));
    A(m, 'bucheron', geoDe(g => { g.box(0.004, 0.035, 0.004, BOIS, { y: 0.017 }); g.box(0.014, 0.012, 0.004, FER, { y: 0.035 }); }), (t, o) => o.makeRotationX(Math.abs(Math.sin(t * 3)) * 1.2).setPosition(0.44, 0.03, -0.26)); A(m, 'chariot', charrette(0xe8e2d0), trajet([[0, 0.9], [0, 0.56], [0.2, 0.4]], 0.03, 0, { flip: false }));
    A(m, 'poules', poules(), trajet([[-0.2, 0.2], [-0.1, 0.28], [-0.24, 0.3]], 0.012, 0, { loop: true })); drapeau(m, 0, 0.29, -0.3, undefined, 0.14);
    return m;
  },
  /** L'hôtel de ville : cinq niveaux (variantes), de la maison commune au grand hôtel à beffroi et ailes. */
  hotel(rng, v) {
    const m = M(), n = (v % 5) + 1, mur = [0xe9e0ca, 0xefe7d6, 0xe6d2b0][v % 3], toit = ARDOISE[v % 3], w = 0.36 + n * 0.05, h = 0.14 + n * 0.022, F = cadre(m, 0, -0.16);
    pave(m, 1.0, 1.0, 0, 0, Math.PI / 4); const top = logis(F, rng, w, 0.24, h, { mur, toit, cheminees: Math.min(4, n), fumee: 0.3, porte: false, volet: null, etages: n > 2 ? 3 : 2, y: 0.07 }); F.b(w, 0.07, 0.24, mur, 0, 0).b(w + 0.01, 0.014, 0.25, PIERRE, 0, 0);
    const na = Math.round(w / 0.085); for (let k = 0; k < na; k++) { F.b(0.055, 0.052, 0.008, NOIR, -w / 2 + (k + 0.5) * w / na, 0.122); F.b(0.016, 0.07, 0.03, PIERRE, -w / 2 + k * w / na, 0.13); } F.b(0.016, 0.07, 0.03, PIERRE, w / 2, 0.13);          // arcades
    F.b(0.14, 0.006, 0.04, PIERRE, 0, 0.14, 0.07 + h * 0.45); for (let k = 0; k < 6; k++) F.b(0.003, 0.024, 0.003, FER, -0.06 + k * 0.024, 0.158, 0.07 + h * 0.45); F.b(0.14, 0.003, 0.003, FER, 0, 0.158, 0.094 + h * 0.45);                                // balcon d'honneur
    clocher(F, 0.1 + n * 0.006, top - 0.06 + 0.06 + n * 0.03, mur, toit, 0, 0, 0, 0.08 + n * 0.02); const yh = top + n * 0.03 - 0.05; F.cyl(0.03, 0.03, 0.006, 12, BLANC, 0, 0.056 + n * 0.003, yh); // beffroi et horloge
    A(m, 'aiguille', geoDe(g => g.box(0.004, 0.022, 0.004, NOIR)), { pivot: [0, yh + 0.003, -0.16 + 0.062 + n * 0.003], axis: 'z', speed: -0.4 }); A(m, 'cloche', geoDe(g => g.cyl(0.008, 0.018, 0.024, 6, OR, { y: -0.03 })), balance(0, top + n * 0.03 - 0.02, -0.16, 0.5, 2.6));
    if (n >= 3) for (const s of [-1, 1]) logis(cadre(m, s * (w / 2 + 0.1), -0.16), rng, 0.2, 0.2, h * 0.75, { mur, toit, volet: null, cheminees: 1, porte: false, forme: 'croupe', cols: 3 });                                                                // ailes
    if (n >= 4) { m.body.cyl(0.07, 0.076, 0.02, 10, PIERRE, { z: 0.34 }); m.body.cyl(0.06, 0.06, 0.004, 10, EAU, { y: 0.019, z: 0.34 }); A(m, 'jet', jet(0.06, 0.008), pulse(0, 0.02, 0.34, 4, 0.3)); }
    if (n >= 5) for (const s of [-1, 1]) { m.body.box(0.03, 0.05, 0.03, PIERRE, { x: s * 0.3, z: 0.3 }); m.body.box(0.014, 0.04, 0.012, 0x7a6a4a, { x: s * 0.3, y: 0.05, z: 0.3 }); }
    for (const s of [-1, 1]) { lanterne(m, s * 0.16, 0.12, 0.18); arbre(m, s * 0.6, 0.4, 0.9); banc(m, s * 0.3, 0.52, s * 0.3); drapeau(m, s * (w / 2 - 0.03), 0.07 + h, -0.03, undefined, 0.07); }
    A(m, 'crieur', perso(ROUGE, NOIR), trajet([[-0.1, 0.1], [0.1, 0.1]], 0.012, 0)); A(m, 'garde', soldat(), trajet([[-0.2, 0.02], [-0.2, 0.2]], 0.01, 0)); A(m, 'maire', perso(NOIR, NOIR), trajet([[0, 0.0], [0.1, 0.3], [0.4, 0.5]], 0.016, 0));
    rue(m, 0.76, { carrosse: n >= 3 }); A(m, 'pigeons', oiseaux(), { pivot: [0, top + 0.2, -0.16], speed: 0.8 }); if (n >= 2) etal(m, -0.46, 0.2, 0.6, ROUGE); if (n >= 3) etal(m, 0.46, 0.22, -0.6, 0x3a6a8a);
    return m;
  },
});

// ── Ressources, artisanat, militaire
/** Des rangs de culture dans l'hexagone (plants : boules ou cônes), sur une terre labourée. */
function rangs(m, c, o = {}) {
  const pas = o.pas || 0.1, r = o.r || 0.014, zmin = o.zmin ?? -0.7, zmax = o.zmax ?? 0.7, xmin = o.xmin ?? -0.8, xmax = o.xmax ?? 0.8;
  for (let z = zmin; z <= zmax; z += pas) { const half = 0.8 - Math.abs(z) * 0.577, a = Math.max(xmin, -half), b = Math.min(xmax, half); if (b - a < 0.1) continue;
    m.body.box(b - a, 0.008, pas * 0.5, o.terre || 0x7a5a3a, { x: (a + b) / 2, z });
    for (let x = a + 0.03; x < b - 0.02; x += o.ecart || 0.05) { const k = Array.isArray(c) ? c[Math.abs(Math.round((x * 31 + z * 17) * 10)) % c.length] : c; if (o.cone) m.body.cone(r, o.h || 0.05, 5, k, { x, y: 0.006, z }); else m.body.ball(r, k, { x, y: 0.006 + r * 0.7, z, sy: o.sy || 1 }, 0); if (o.tige) m.body.box(0.003, o.tige, 0.003, 0x6a8a3a, { x, y: 0.004, z }); } }
}
function enclos(m, x, z, w, d, c = BOIS) { for (const [a, b, e, f] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const x0 = x + a * w / 2, z0 = z + b * d / 2, x1 = x + e * w / 2, z1 = z + f * d / 2, L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0); for (const h of [0.015, 0.03]) m.body.box(L, 0.004, 0.004, c, { x: (x0 + x1) / 2, y: h, z: (z0 + z1) / 2, ry }); for (let k = 0; k <= 3; k++) m.body.box(0.006, 0.04, 0.006, c, { x: x0 + (x1 - x0) * k / 3, z: z0 + (z1 - z0) * k / 3 }); } }
const bete = (c, tete = c, s = 1) => geoDe(g => { g.box(0.014 * s, 0.014 * s, 0.03 * s, c, { y: 0.01 * s }); g.box(0.01 * s, 0.01 * s, 0.01 * s, tete, { y: 0.018 * s, z: 0.02 * s }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(0.003 * s, 0.01 * s, 0.003 * s, tete, { x: a * 0.005 * s, z: b * 0.01 * s }); });
const troupeau = (c, tete, n = 4, s = 1) => geoDe(g => { for (let k = 0; k < n; k++) { const x = (k % 2) * 0.035 * s - 0.017, z = (k >> 1) * 0.045 * s; g.box(0.014 * s, 0.014 * s, 0.03 * s, c, { x, y: 0.01 * s, z }); g.box(0.01 * s, 0.01 * s, 0.01 * s, tete, { x, y: 0.018 * s, z: z + 0.02 * s }); } });
const outil = (tete = FER) => geoDe(g => { g.box(0.004, 0.035, 0.004, BOIS, { y: 0.017 }); g.box(0.016, 0.01, 0.004, tete, { y: 0.035 }); });
const frappe = (x, y, z, w = 4, ry = 0) => (t, o) => o.makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationX(Math.abs(Math.sin(t * w)) * 1.2)).setPosition(x, y, z);
const paysan = () => perso(0x7a6a4a, 0xc9a85a, 0x6a5a4a), ouvrier = () => perso(0x5a6a7a, 0x4a4654, 0x4a4654);
function souche(m, x, z) { m.body.cyl(0.02, 0.024, 0.02, 7, 0x9a6a42, { x, z }); m.body.cyl(0.016, 0.016, 0.002, 7, 0xd8b880, { x, y: 0.02, z }); }
function grumes(m, x, z, n = 5, L = 0.22, ry = 0) { for (let k = 0; k < n; k++) m.body.cyl(0.016, 0.016, L, 6, k % 2 ? 0x9a6a42 : 0x8a5a3a, { x: x + ((k % 3) - 1) * 0.034 * Math.cos(ry), y: 0.016 + (k > 2 ? 0.03 : 0), z: z + ((k % 3) - 1) * 0.034 * Math.sin(ry), rx: Math.PI / 2, ry }); }
function sapinE(m, x, z, s = 1) { m.body.cyl(0.008 * s, 0.01 * s, 0.05 * s, 5, 0x7a5236, { x, z }); for (let k = 0; k < 3; k++) m.body.cone((0.05 - k * 0.012) * s, 0.08 * s, 7, k % 2 ? 0x356a5c : 0x2f5a58, { x, y: (0.03 + k * 0.05) * s, z }); }
function cheminee(m, x, z, h, c = 0xa0583e, fum = 'dark', rate = 2) { m.body.cyl(0.03, 0.045, h, 8, c, { x, z }); m.body.cyl(0.036, 0.036, 0.012, 8, 0x6a3a2a, { x, y: h, z }); m.emitters.push({ x, y: h + 0.03, z, type: fum, rate }); m.height = Math.max(m.height, h + 0.1); }
/** Une exploitation de plantation : champ en rangs, maison de maître à galerie, séchoir ou moulin propre à la culture, ouvriers. */
function plantation(rng, v, P) {
  const m = M(); rangs(m, P.c, { zmin: -0.02, r: P.r || 0.016, cone: P.cone, h: P.h, tige: P.tige, pas: P.pas || 0.1, ecart: P.ecart || 0.055, sy: P.sy });
  const F = cadre(m, -0.3, -0.42); logis(F, rng, 0.3, 0.18, 0.13, { forme: 'croupe', toit: rng.pick(TUILE), mur: BLANC, volet: 0x6f8f6a, cols: 4, cheminees: 1, fumee: 0.3 });
  for (let k = 0; k < 5; k++) F.cyl(0.006, 0.007, 0.07, 6, BLANC, -0.13 + k * 0.065, 0.12); F.b(0.32, 0.008, 0.06, rng.pick(TUILE), 0, 0.115, 0.07, { rx: 0.15 }).b(0.3, 0.008, 0.05, BOIS, 0, 0.115, 0);                 // galerie
  P.atelier(m, rng, v); for (let k = 0; k < 2 + (v % 3); k++) logis(cadre(m, 0.56 - k * 0.14, -0.6 + (k % 2) * 0.03, 0.2), rng, 0.1, 0.08, 0.05, { forme: 'chaume', toit: CHAUME[k % 3], mur: 0xd9c9a8, volet: null, cols: 1, etages: 1, cheminees: 0 }); // cases
  arbre(m, -0.62, -0.2, 1); if (P.palmes) for (const [x, z] of [[0.66, -0.2], [-0.05, -0.62]]) { m.body.cyl(0.008, 0.012, 0.2, 5, 0x8a6a44, { x, z }); for (let k = 0; k < 6; k++) m.body.box(0.09, 0.004, 0.02, 0x7aa83a, { x: x + Math.cos(k * 1.05) * 0.04, y: 0.19, z: z + Math.sin(k * 1.05) * 0.04, ry: -k * 1.05, rz: -0.4 }); }
  A(m, 'cueilleur', paysan(), trajet([[-0.5, 0.1], [0.5, 0.1]], 0.012, 0.008)); A(m, 'cueilleuse', dame(0xd8c9a0), trajet([[0.4, 0.3], [-0.4, 0.3]], 0.01, 0.008)); A(m, 'cueilleur2', paysan(), trajet([[-0.3, 0.5], [0.3, 0.5]], 0.011, 0.008));
  A(m, 'regisseur', perso(BLANC, 0xd8c9a0), trajet([[-0.3, -0.28], [0.0, -0.1], [0.3, -0.14]], 0.014, 0)); A(m, 'charrette', charrette(P.charge), trajet([[0.0, -0.14], [0.6, -0.1], [0.85, -0.3]], 0.03, 0, { flip: false })); A(m, 'oiseaux', oiseaux(0x4a4654, 0.2), { pivot: [0.1, 0.3, 0.3], speed: 0.8 });
  return m;
}
/** Une mine : carreau, galerie étayée dans la roche, chevalement à manège, wagonnets, tas de minerai. */
function mine(rng, v, P) {
  const m = M(); m.body.hexp(0.6, 0.008, 0x8a7d70);
  for (const [x, z, r] of [[-0.3, -0.34, 0.22], [-0.5, -0.14, 0.15], [-0.1, -0.5, 0.17], [-0.42, -0.52, 0.13]]) m.body.add(new THREE.DodecahedronGeometry(r), P.roche || 0x8f8478, { x, y: r * 0.45, z, sy: 0.85, ry: rng() * 3 });
  for (let k = 0; k < 5; k++) m.body.add(new THREE.OctahedronGeometry(0.03), P.c, { x: -0.3 + Math.cos(k * 1.3) * 0.14, y: 0.2 + (k % 2) * 0.04, z: -0.34 + Math.sin(k * 1.3) * 0.12, sy: 1.6, rz: k * 0.4 });
  const F = cadre(m, -0.16, -0.18, -0.78); F.b(0.11, 0.1, 0.08, 0x1e1a22).b(0.014, 0.11, 0.014, BOIS, -0.06, 0.045).b(0.014, 0.11, 0.014, BOIS, 0.06, 0.045).b(0.15, 0.016, 0.016, BOIS, 0, 0.045, 0.105).w(0.02, 0.012, 0.012, 0, 0.05, 0.088);
  for (const s of [-1, 1]) m.body.seg([-0.12 - s * 0.016, 0.01, -0.12 + s * 0.016], [0.24 - s * 0.016, 0.01, 0.24 + s * 0.016], 0.004, FER); for (let k = 0; k <= 8; k++) m.body.box(0.07, 0.004, 0.012, 0x6a4a30, { x: -0.12 + 0.36 * k / 8, y: 0.006, z: -0.12 + 0.36 * k / 8, ry: Math.PI / 4 });
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.seg([0.2 + dx * 0.07, 0, -0.4 + dz * 0.07], [0.2, 0.36, -0.4], 0.007, BOIS); m.body.cyl(0.05, 0.05, 0.012, 10, BOIS, { x: 0.2, y: 0.36, z: -0.4, rx: Math.PI / 2 }); m.body.cyl(0.05, 0.055, 0.03, 8, PIERRE, { x: 0.2, z: -0.4 });
  A(m, 'molette', geoDe(g => { g.box(0.09, 0.01, 0.01, BRUN); g.box(0.01, 0.09, 0.01, BRUN); }), { pivot: [0.2, 0.36, -0.392], axis: 'z', speed: 1.2 }); A(m, 'benne', geoDe(g => { g.box(0.03, 0.03, 0.03, BOIS, { y: -0.03 }); g.box(0.002, 0.3, 0.002, 0x6a5a4a); }), monte(0.2, -0.4, 0.04, 0.3, 0.6));
  A(m, 'manege', geoDe(g => { g.box(0.22, 0.008, 0.008, BOIS); g.box(0.016, 0.022, 0.05, 0x7a5236, { x: 0.11, y: -0.03, z: 0.01 }); g.box(0.012, 0.016, 0.016, 0x7a5236, { x: 0.11, y: -0.014, z: 0.04 }); }), { pivot: [0.46, 0.05, -0.2], speed: 0.7 }); m.body.cyl(0.012, 0.016, 0.05, 6, BOIS, { x: 0.46, z: -0.2 });       // manège à cheval
  logis(cadre(m, 0.36, 0.34, -0.3), rng, 0.26, 0.16, 0.1, { forme: 'pignon', toit: v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE), mur: 0xc9a880, volet: BRUN, etages: 1, cheminees: 1, fumee: 0.4 });
  for (const [x, z, r] of [[0.02, 0.44, 0.08], [-0.14, 0.5, 0.06], [-0.4, 0.3, 0.07]]) m.body.cone(r, r * 0.8, 7, x < -0.3 ? 0x7a6d62 : P.tas || P.c, { x, z }); P.plus?.(m, rng, v);
  tonneaux(m, 0.5, 0.06, 2); lanterne(m, 0.1, 0.1); m.body.box(0.1, 0.02, 0.06, BOIS, { x: -0.46, z: 0.08 }); for (let k = 0; k < 4; k++) m.body.box(0.12, 0.012, 0.012, BOIS, { x: -0.3, y: (k >> 1) * 0.012, z: 0.06 + (k % 2) * 0.014 });
  A(m, 'wagonnet', geoDe(g => { g.box(0.05, 0.03, 0.07, 0x3d3a44, { y: 0.014 }); g.box(0.04, 0.016, 0.06, P.c, { y: 0.042 }); }), trajet([[-0.13, -0.13], [0.24, 0.24]], 0.045, 0, { flip: false })); A(m, 'mineur', perso(0x4a4654, 0x4a4654, 0x4a4654), trajet([[-0.1, -0.02], [0.2, 0.1], [0.3, 0.26]], 0.02, 0));
  A(m, 'mineur2', perso(0x5a4a3a, 0x4a4654, 0x4a4654), trajet([[-0.4, 0.2], [-0.1, 0.4], [0.2, 0.5]], 0.018, 0)); A(m, 'pic', outil(), frappe(-0.02, 0.03, 0.4, 4)); A(m, 'charrette', charrette(P.c), trajet([[0.0, 0.5], [0.4, 0.62], [0.85, 0.5]], 0.03, 0, { flip: false }));
  return m;
}
const usineE = (m, rng, x, z, ry, w, d, h, o = {}) => { const F = cadre(m, x, z, ry); logis(F, rng, w, d, h, { mur: o.mur || rng.pick(BRIQUE), forme: o.forme || 'pignon', toit: o.toit || rng.pick(ARDOISE), volet: null, etages: o.etages || 2, cols: Math.round(w / 0.06), cheminees: 0, porte: false, ...o }); F.b(0.07, 0.08, 0.008, BRUN, 0, d / 2 + 0.003); return F; };

Object.assign(EMPIRE, {
  bucheron(rng, v) {
    const m = M(); logis(cadre(m, -0.3, -0.3, 0.3), rng, 0.24, 0.16, 0.09, { forme: 'chaume', toit: 0x8a7a4a, mur: 0x9a6a42, volet: null, etages: 1, cols: 2, cheminees: 1, fumee: 0.5 });
    for (const [x, z, s] of [[0.5, -0.4, 1.3], [0.3, -0.56, 1.1], [0.62, -0.1, 1.2], [-0.6, 0.2, 1.2], [-0.5, 0.5, 1], [0.1, -0.62, 1.2]].slice(0, 4 + (v % 3))) sapinE(m, x, z, s);
    for (const [x, z] of [[0.1, 0.1], [0.3, 0.3], [-0.1, 0.36], [0.36, 0.02], [0.5, 0.36]]) souche(m, x, z); grumes(m, -0.2, 0.14, 6, 0.26); grumes(m, 0.1, 0.56, 5, 0.3, 0.3);
    m.body.box(0.12, 0.05, 0.02, BOIS, { x: -0.5, y: 0.02, z: -0.02 }); for (let k = 0; k < 6; k++) m.body.box(0.03, 0.03, 0.05, k % 2 ? 0x9a6a42 : 0xb08a5a, { x: -0.56 + (k % 3) * 0.032, y: (k > 2 ? 0.03 : 0), z: -0.12 });                                 // bûches fendues
    m.body.cyl(0.03, 0.034, 0.03, 8, 0x9a6a42, { x: 0.04, z: -0.12 }); A(m, 'hache', outil(), frappe(0.04, 0.05, -0.08, 3.4)); A(m, 'bucheron', perso(ROUGE, 0x5b3a1e, 0x6a5a4a), trajet([[0.06, -0.04], [0.08, -0.03]], 0.002, 0));
    A(m, 'bucheron2', perso(0x6a7a4a, 0x5b3a1e, 0x6a5a4a), trajet([[0.3, 0.2], [0.5, -0.2], [0.3, -0.4]], 0.016, 0)); A(m, 'scie', geoDe(g => g.box(0.12, 0.012, 0.003, 0xb8bcc6)), (t, o) => o.makeTranslation(-0.2 + Math.sin(t * 6) * 0.03, 0.06, 0.14));
    A(m, 'debardage', geoDe(g => { g.box(0.016, 0.022, 0.05, 0x7a5236, { y: 0.016, z: 0.07 }); g.box(0.012, 0.016, 0.016, 0x7a5236, { y: 0.034, z: 0.095 }); g.cyl(0.014, 0.014, 0.14, 6, 0x9a6a42, { y: 0.014, z: -0.04, rx: Math.PI / 2 }); }), trajet([[0.5, 0.1], [0.2, 0.44], [-0.6, 0.66], [-0.85, 0.5]], 0.03, 0, { flip: false }));
    A(m, 'ecureuil', geoDe(g => g.box(0.006, 0.008, 0.014, 0xb0603a, { y: 0.004 })), trajet([[0.44, -0.3], [0.3, -0.2], [0.36, -0.46]], 0.05, 0, { loop: true })); A(m, 'oiseaux', oiseaux(0x4a4654, 0.2), { pivot: [0.4, 0.4, -0.3], speed: 0.8 });
    return m;
  },
  forestier(rng, v) {
    const m = M(); const top = logis(cadre(m, 0.1, -0.1), rng, 0.3, 0.2, 0.14, { forme: 'croupe', toit: rng.pick(ARDOISE), mur: 0xd9c9a8, volet: 0x6f8f6a, cheminees: 1, fumee: 0.4 }); m.body.box(0.05, 0.03, 0.004, 0x7a5236, { x: 0.1, y: 0.1, z: 0.004 });
    for (let k = 0; k < 9 + (v % 3); k++) { const a = k * 0.7 + 0.2, r = 0.5 + (k % 3) * 0.09; (k % 3 ? sapinE : arbre)(m, Math.cos(a) * r, Math.sin(a) * r, 0.9 + (k % 4) * 0.12); }
    for (let k = 0; k < 8; k++) { const x = -0.3 + (k % 4) * 0.07, z = 0.26 + (k >> 2) * 0.07; m.body.cyl(0.003, 0.004, 0.03, 4, 0x7a5236, { x, z }); m.body.ball(0.014, 0xa4c23f, { x, y: 0.036, z }, 0); m.body.box(0.003, 0.04, 0.003, BOIS, { x: x + 0.012, z }); } // pépinière de jeunes plants
    m.body.box(0.008, 0.2, 0.008, BOIS, { x: -0.36, z: -0.3 }); for (const s of [-1, 1]) m.body.box(0.008, 0.2, 0.008, BOIS, { x: -0.36 + s * 0.06, z: -0.3 + 0.06 }); m.body.box(0.14, 0.008, 0.1, BOIS, { x: -0.36, y: 0.2, z: -0.27 }); m.body.roof(0.16, 0.12, 0.04, 0x8a7a4a, { x: -0.36, y: 0.26, z: -0.27 }); // mirador
    for (const s of [-1, 1]) m.body.box(0.006, 0.06, 0.006, BOIS, { x: -0.36 + s * 0.06, y: 0.2, z: -0.22 }); enclos(m, 0.42, 0.34, 0.2, 0.16); grumes(m, -0.1, -0.44, 4, 0.2); lanterne(m, 0.3, 0.06);
    A(m, 'garde', perso(0x3a6a4a, 0x3a6a4a), trajet(tour6(0.36), 0.016, 0, { loop: true })); A(m, 'chien', geoDe(g => { g.box(0.008, 0.01, 0.022, 0x8a5a3a, { y: 0.006 }); g.box(0.007, 0.008, 0.008, 0x8a5a3a, { y: 0.012, z: 0.014 }); }), trajet(tour6(0.32), 0.016, 0, { loop: true }));
    A(m, 'biche', bete(0xb08050, 0xb08050, 1.1), trajet([[0.4, 0.3], [0.46, 0.38], [0.38, 0.38]], 0.008, 0, { loop: true })); A(m, 'planteur', paysan(), trajet([[-0.3, 0.2], [-0.06, 0.2]], 0.008, 0)); A(m, 'oiseaux', oiseaux(0x4a4654, 0.3), { pivot: [0, 0.5, 0], speed: 0.6 });
    A(m, 'guetteur', perso(0x3a6a4a, 0x3a6a4a), trajet([[-0.39, -0.28], [-0.33, -0.26]], 0.004, 0.208)); drapeau(m, 0.1, top, -0.1, undefined, 0.06);
    return m;
  },
  carriere(rng, v) {
    const m = M(), c = [0xd8cdb4, 0xcfc4ac, 0xe0d6c0][v % 3]; for (let k = 0; k < 4; k++) m.body.box(0.7 - k * 0.1, 0.07, 0.34 - k * 0.07, k % 2 ? c : 0xc4b9a0, { x: -0.1 + k * 0.04, y: k * 0.07, z: -0.44 + k * 0.03 });                              // front de taille en gradins
    for (const [x, z, s] of [[0.1, 0.0, 1], [0.24, 0.06, 0.8], [0.0, 0.14, 0.9], [-0.3, 0.1, 1.1], [-0.4, 0.26, 0.7]]) m.body.box(0.09 * s, 0.06 * s, 0.07 * s, c, { x, z, ry: x * 3 });                                                                         // blocs équarris
    for (const [x, z] of [[0.5, -0.1], [0.56, 0.08]]) m.body.cone(0.07, 0.05, 6, 0xb8ad94, { x, z }); m.body.box(0.008, 0.26, 0.008, BOIS, { x: -0.1, z: -0.14 }); m.body.seg([-0.1, 0.26, -0.14], [0.1, 0.2, 0.0], 0.006, BOIS); m.body.seg([-0.1, 0.1, -0.14], [0.1, 0.2, 0.0], 0.004, BOIS); // chèvre de levage
    A(m, 'bloc', geoDe(g => { g.box(0.05, 0.04, 0.05, c, { y: -0.04 }); g.box(0.002, 0.14, 0.002, 0x6a5a4a); }), monte(0.1, 0.0, 0.1, 0.19, 0.5)); A(m, 'treuil', geoDe(g => { g.box(0.05, 0.006, 0.006, FER); g.box(0.006, 0.05, 0.006, FER); }), { pivot: [-0.1, 0.08, -0.13], axis: 'z', speed: 1.5 });
    logis(cadre(m, 0.38, 0.4, -0.3), rng, 0.24, 0.15, 0.09, { forme: 'pignon', toit: rng.pick(ARDOISE), mur: c, volet: BRUN, etages: 1, cheminees: 1, fumee: 0.3 }); m.body.box(0.14, 0.03, 0.06, BOIS, { x: -0.2, z: 0.42 }); m.body.box(0.06, 0.04, 0.04, c, { x: -0.2, y: 0.03, z: 0.42 });
    A(m, 'ciseau', outil(), frappe(-0.14, 0.06, 0.42, 5, 1.57)); A(m, 'tailleur', perso(0xd8d2c8, 0xc9a85a, 0x6a5a4a), trajet([[-0.1, 0.44], [-0.09, 0.45]], 0.002, 0)); A(m, 'carrier', perso(0x8a6a4a, 0xc9a85a), trajet([[-0.3, -0.2], [0.2, -0.2]], 0.014, 0.0));
    A(m, 'pic', outil(), frappe(0.3, 0.09, -0.3, 3.6)); A(m, 'fardier', geoDe(g => { for (const s of [-1, 1]) g.box(0.014, 0.022, 0.05, 0x7a5236, { x: s * 0.012, y: 0.016, z: 0.08 }); g.box(0.05, 0.008, 0.1, BOIS, { y: 0.018, z: -0.02 }); g.box(0.045, 0.035, 0.06, c, { y: 0.026, z: -0.02 }); for (const s of [-1, 1]) g.cyl(0.018, 0.018, 0.004, 8, BRUN, { x: s * 0.028, y: 0.018, z: -0.02, rz: Math.PI / 2 }); }), trajet([[0.1, 0.24], [0.4, 0.62], [0.85, 0.5]], 0.025, 0, { flip: false }));
    m.emitters.push({ x: 0.2, y: 0.1, z: -0.36, type: 'smoke', rate: 0.2 }); tonneaux(m, 0.56, 0.3, 2); arbre(m, -0.62, 0.4, 1);
    return m;
  },
  ferme(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : CHAUME[0]; rangs(m, [0xe2c25a, 0xd8b84a, 0xf0d070], { zmin: 0.16, r: 0.012, cone: true, h: 0.05, pas: 0.07, ecart: 0.03, terre: 0x8a6a3a });                                                              // blés
    logis(cadre(m, -0.3, -0.4), rng, 0.3, 0.18, 0.1, { forme: v % 2 ? 'pignon' : 'chaume', toit, mur: rng.pick([0xefe7d6, 0xe6d2b0]), colombage: v % 3 === 0, volet: BRUN, etages: 1, cheminees: 1, fumee: 0.4 });
    const G = cadre(m, 0.28, -0.42, 0.1); logis(G, rng, 0.36, 0.22, 0.14, { forme: 'pignon', toit, mur: 0xc9a880, fen: false, porte: false, cheminees: 0 }); G.b(0.1, 0.11, 0.008, BRUN, 0, 0.113).b(0.004, 0.11, 0.01, NOIR, 0, 0.115);                                // grange
    enclos(m, 0.56, -0.06, 0.2, 0.18); m.body.cone(0.06, 0.09, 8, 0xe2c25a, { x: -0.6, z: -0.1 }); m.body.cone(0.05, 0.08, 8, 0xd8b84a, { x: -0.5, z: 0.02 }); puitsP(m, 0.0, -0.14); m.body.box(0.1, 0.03, 0.04, BOIS, { x: 0.28, z: -0.14 });
    m.body.cyl(0.03, 0.03, 0.03, 8, 0xe2c25a, { x: 0.1, y: 0.0, z: -0.3 }); arbre(m, -0.62, -0.5, 1.1); A(m, 'vaches', troupeau(0xf2f0ea, 0x4a3a2a, 3, 1.2), trajet([[0.5, -0.1], [0.6, 0.0], [0.52, -0.02]], 0.004, 0, { loop: true }));
    A(m, 'poules', poules(), trajet([[-0.1, -0.2], [0.06, -0.26], [-0.02, -0.36]], 0.012, 0, { loop: true })); A(m, 'fermiere', dame(0x7a8a6a), trajet([[-0.3, -0.28], [-0.06, -0.2], [0.0, -0.18]], 0.016, 0)); A(m, 'faucheur', paysan(), trajet([[-0.5, 0.3], [0.5, 0.3]], 0.012, 0.008));
    A(m, 'faux', geoDe(g => { g.box(0.004, 0.05, 0.004, BOIS, { y: 0.025 }); g.box(0.04, 0.003, 0.008, 0xb8bcc6, { x: 0.02 }); }), (t, o) => o.makeRotationY(Math.sin(t * 3) * 0.9).setPosition(-0.5 + ((t * 0.012 / 1) % 2 > 1 ? 2 - (t * 0.012) % 2 : (t * 0.012) % 2) * 1.0 + 0.02, 0.02, 0.32));
    A(m, 'charrette', charrette(0xe2c25a), trajet([[0.4, 0.5], [0.28, -0.26], [0.85, -0.2]], 0.03, 0, { flip: false })); A(m, 'chien', geoDe(g => { g.box(0.008, 0.01, 0.022, 0x4a4654, { y: 0.006 }); g.box(0.007, 0.008, 0.008, 0x4a4654, { y: 0.012, z: 0.014 }); }), trajet(tour6(0.2), 0.05, 0, { loop: true }));
    A(m, 'moineaux', oiseaux(0x8a6a4a, 0.14), { pivot: [0.1, 0.16, 0.4], speed: 1.4 });
    return m;
  },
  champ_patates(rng, v) {
    const m = M(); rangs(m, [0x4f8a3a, 0x5fa040, 0x6aa548], { zmin: -0.3, r: 0.02, pas: 0.09, ecart: 0.05, sy: 0.7 }); logis(cadre(m, -0.34, -0.5, 0.1), rng, 0.2, 0.13, 0.07, { forme: 'chaume', toit: CHAUME[v % 3], mur: 0xd9c9a8, volet: null, etages: 1, cols: 2, cheminees: 1, fumee: 0.3 });
    sacs(m, 0.2, -0.46, 6); for (let k = 0; k < 3; k++) { m.body.box(0.05, 0.03, 0.04, BOIS, { x: 0.4 + k * 0.06, z: -0.48 }); for (let q = 0; q < 3; q++) m.body.ball(0.008, 0xc9a070, { x: 0.39 + k * 0.06 + q * 0.012, y: 0.034, z: -0.48 }, 0); }                     // paniers de pommes de terre
    m.body.box(0.006, 0.12, 0.006, BOIS, { x: 0.0, z: 0.2 }); m.body.box(0.1, 0.008, 0.008, BOIS, { x: 0.0, y: 0.09, z: 0.2 }); m.body.box(0.05, 0.05, 0.016, 0x8a5a3a, { y: 0.05, z: 0.2 }); m.body.ball(0.016, 0xe2c25a, { y: 0.12, z: 0.2 }, 0); m.body.cone(0.022, 0.02, 6, 0x5b3a1e, { y: 0.13, z: 0.2 }); // épouvantail
    A(m, 'manche', geoDe(g => g.box(0.05, 0.01, 0.004, 0x8a5a3a, { x: 0.025 })), balance(0.0, 0.09, 0.2, 0.4, 3, 'z')); A(m, 'corbeaux', oiseaux(0x2a2730, 0.18), { pivot: [0, 0.3, 0.2], speed: 0.9 });
    A(m, 'beche', outil(0x8a8f99), frappe(-0.26, 0.02, 0.06, 2.6)); A(m, 'paysan', paysan(), trajet([[-0.3, 0.02], [-0.29, 0.03]], 0.002, 0.008)); A(m, 'ramasseuse', dame(0x8a6a4a), trajet([[-0.5, 0.4], [0.5, 0.4]], 0.01, 0.008)); A(m, 'ramasseur', paysan(), trajet([[0.4, 0.0], [-0.1, 0.0]], 0.009, 0.008));
    A(m, 'charrette', charrette(0xc9a070), trajet([[0.3, -0.3], [0.7, -0.34], [0.85, -0.5]], 0.025, 0, { flip: false })); enclos(m, -0.6, -0.26, 0.14, 0.14); A(m, 'cochon', bete(0xe8a8a0, 0xe8a8a0), trajet([[-0.62, -0.28], [-0.56, -0.24], [-0.6, -0.22]], 0.006, 0, { loop: true }));
    return m;
  },
  pecheur(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : CHAUME[1]; m.body.box(0.1, 0.012, 0.5, BOIS, { x: 0.1, y: 0.012, z: 0.72 }); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) m.body.cyl(0.008, 0.008, 0.16, 5, BRUN, { x: 0.1 + s * 0.05, y: -0.12, z: 0.56 + k * 0.13 });      // ponton
    logis(cadre(m, -0.3, -0.26, 0.2), rng, 0.24, 0.16, 0.09, { forme: v % 2 ? 'pignon' : 'chaume', toit, mur: BLANC, volet: BLEU, etages: 1, cols: 2, cheminees: 1, fumee: 0.4 }); logis(cadre(m, 0.34, -0.3, -0.2), rng, 0.2, 0.14, 0.08, { forme: 'pignon', toit, mur: 0x9a6a42, fen: false, cheminees: 0 });
    for (let k = 0; k < 3; k++) { m.body.box(0.006, 0.1, 0.006, BOIS, { x: -0.4 + k * 0.16, z: 0.24 }); } m.body.box(0.34, 0.004, 0.004, BOIS, { x: -0.24, y: 0.1, z: 0.24 }); A(m, 'filet', geoDe(g => { g.box(0.3, 0.07, 0.003, 0x8a8a6a, { y: -0.035 }); for (let k = 0; k < 5; k++) g.ball(0.006, 0xc85a3a, { x: -0.12 + k * 0.06, y: -0.07 }, 0); }), balance(-0.24, 0.1, 0.24, 0.15, 1.8)); // filets qui sèchent
    m.body.box(0.2, 0.004, 0.004, BOIS, { x: 0.4, y: 0.07, z: 0.1 }); for (const x of [0.3, 0.5]) m.body.box(0.005, 0.07, 0.005, BOIS, { x, z: 0.1 }); for (let k = 0; k < 6; k++) m.body.box(0.008, 0.03, 0.003, 0xb8bcc6, { x: 0.32 + k * 0.032, y: 0.04, z: 0.1 });                 // poissons au séchoir
    tonneaux(m, 0.36, 0.3, 3); for (let k = 0; k < 3; k++) { m.body.cyl(0.02, 0.016, 0.03, 8, 0xb08a5a, { x: -0.06 + k * 0.05, z: 0.42 }); } m.body.box(0.04, 0.016, 0.1, 0x8a5a3a, { x: -0.5, y: 0.01, z: 0.5, ry: 0.5, rz: 0.4 });
    A(m, 'barque', geoDe(g => { g.box(0.04, 0.016, 0.1, 0x3a6a8a); g.box(0.026, 0.016, 0.026, 0x3a6a8a, { z: 0.056 }); g.cyl(0.003, 0.004, 0.12, 4, BOIS, { y: 0.01 }); g.box(0.06, 0.07, 0.003, 0xc8402f, { y: 0.07 }); g.box(0.011, 0.03, 0.008, 0x3a4a6a, { y: 0.014, z: -0.03 }); }), (t, o) => { const a = t * 0.25; return o.makeRotationY(-a + Math.PI).setPosition(0.1 + Math.cos(a) * 0.5, -0.11 + Math.sin(t * 1.2) * 0.005, 1.5 + Math.sin(a) * 0.3); });
    A(m, 'barque2', geoDe(g => { g.box(0.03, 0.014, 0.08, 0x8a5a3a); g.box(0.02, 0.014, 0.02, 0x8a5a3a, { z: 0.045 }); }), tangue(0.2, -0.11, 0.84, 0.1)); A(m, 'pecheur', perso(BLEU, ROUGE), trajet([[0.1, 0.5], [0.1, 0.92]], 0.016, 0.024)); A(m, 'pecheuse', dame(0x5a7a9a), trajet([[-0.3, -0.14], [-0.1, 0.3], [0.3, 0.2]], 0.016, 0));
    A(m, 'canne', geoDe(g => g.box(0.003, 0.003, 0.14, BOIS, { z: 0.07, rx: -0.5 })), balance(0.12, 0.06, 0.94, 0.12, 1.4)); A(m, 'mouettes', oiseaux(BLANC, 0.2), { pivot: [0.1, 0.3, 0.8], speed: -0.8 }); A(m, 'chat', geoDe(g => { g.box(0.006, 0.008, 0.018, 0xd8a050, { y: 0.004 }); g.box(0.006, 0.006, 0.006, 0xd8a050, { y: 0.01, z: 0.01 }); }), trajet([[0.3, 0.16], [0.5, 0.16]], 0.02, 0));
    return m;
  },
  chasseur(rng, v) {
    const m = M(), mur = rng.pick(MURS), toit = rng.pick(ARDOISE), F = cadre(m, 0, -0.2); const top = logis(F, rng, 0.34, 0.2, 0.15, { mur, toit, forme: 'croupe', cheminees: 2, fumee: 0.4 });
    for (const s of [-1, 1]) { F.cyl(0.05, 0.05, 0.2, 8, mur, s * 0.19, -0.02).cone(0.06, 0.1, 8, toit, s * 0.19, -0.02, 0.2); } F.b(0.06, 0.03, 0.004, 0xd8c9a0, 0, 0.104, 0.1);                                                                              // tourelles, trophée
    enclos(m, 0.46, 0.3, 0.2, 0.16); logis(cadre(m, 0.46, 0.2), rng, 0.14, 0.08, 0.05, { forme: 'pignon', toit, mur: 0x9a6a42, fen: false, porte: false, cheminees: 0 });                                                                                     // chenil
    for (let k = 0; k < 6 + (v % 2); k++) { const a = k * 1.0 + 2.2; sapinE(m, Math.cos(a) * 0.62, Math.sin(a) * 0.56 - 0.05, 1 + (k % 3) * 0.15); } m.body.box(0.12, 0.004, 0.004, BOIS, { x: -0.4, y: 0.08, z: 0.2 }); for (const x of [-0.46, -0.34]) m.body.box(0.005, 0.08, 0.005, BOIS, { x, z: 0.2 });
    for (let k = 0; k < 3; k++) m.body.box(0.012, 0.03, 0.01, [0xb08050, 0x8a6a4a, 0xd8c9a0][k], { x: -0.44 + k * 0.04, y: 0.045, z: 0.2 }); lanterne(m, 0.14, 0.0); pave(m, 0.2, 0.2, 0, 0.06);
    A(m, 'meute', troupeau(0xd8c9a0, 0x8a5a3a, 4, 0.6), trajet(tour6(0.34), 0.05, 0, { loop: true })); A(m, 'piqueur', geoDe(g => { g.box(0.016, 0.022, 0.05, 0x5b3a1e, { y: 0.016 }); g.box(0.012, 0.016, 0.016, 0x5b3a1e, { y: 0.034, z: 0.03 }); g.box(0.012, 0.022, 0.01, ROUGE, { y: 0.04 }); g.ball(0.007, 0xf0c8a0, { y: 0.07 }, 0); g.box(0.014, 0.004, 0.01, NOIR, { y: 0.076 }); }), trajet(tour6(0.44), 0.05, 0, { loop: true }));
    A(m, 'garde-chasse', perso(0x3a6a4a, 0x3a6a4a), trajet([[0.0, -0.06], [-0.3, 0.14], [-0.4, 0.26]], 0.014, 0)); A(m, 'cerf', bete(0xb08050, 0xb08050, 1.3), trajet([[-0.5, -0.4], [-0.3, -0.5], [-0.56, -0.5]], 0.008, 0, { loop: true })); A(m, 'faisans', oiseaux(0xb0603a, 0.12), { pivot: [0.3, 0.26, -0.4], speed: 1.2 });
    drapeau(m, 0, top, -0.2, undefined, 0.06);
    return m;
  },
  bergerie(rng, v) {
    const m = M(); m.body.hexp(0.84, 0.006, 0x9fb44a); const B = cadre(m, -0.28, -0.4, 0.1); logis(B, rng, 0.4, 0.2, 0.08, { forme: 'chaume', toit: CHAUME[v % 3], mur: 0xd9c9a8, fen: false, porte: false, cheminees: 0 }); for (let k = 0; k < 3; k++) B.b(0.07, 0.06, 0.008, NOIR, -0.12 + k * 0.12, 0.102);
    logis(cadre(m, 0.36, -0.46, -0.2), rng, 0.18, 0.13, 0.08, { forme: 'pignon', toit: rng.pick(TUILE), mur: BLANC, volet: BRUN, etages: 1, cols: 2, cheminees: 1, fumee: 0.3 }); enclos(m, 0.1, 0.24, 0.9, 0.6);
    m.body.box(0.14, 0.03, 0.04, BOIS, { x: -0.3, z: 0.04 }); m.body.box(0.12, 0.004, 0.03, EAU, { x: -0.3, y: 0.028, z: 0.04 }); for (const [x, z] of [[0.5, -0.1], [0.58, -0.02]]) m.body.cone(0.05, 0.07, 8, 0xd8b85a, { x, z }); arbre(m, -0.62, 0.1, 1.2); sacs(m, 0.12, -0.3, 3);
    ['moutons', 'moutons2', 'moutons3'].forEach((id, i) => A(m, id, troupeau(0xf2f0ea, 0x4a4654, 4, 1), trajet([[-0.2 + i * 0.2, 0.1], [0.1 + i * 0.1, 0.3], [-0.1 + i * 0.16, 0.44], [-0.26 + i * 0.1, 0.26]], 0.006 + i * 0.002, 0, { loop: true })));
    A(m, 'berger', perso(0x8a6a4a, 0xc9a85a), trajet([[0.4, 0.1], [0.4, 0.46], [-0.2, 0.46]], 0.012, 0)); A(m, 'chien', geoDe(g => { g.box(0.008, 0.01, 0.022, 0x2a2730, { y: 0.006 }); g.box(0.007, 0.008, 0.008, BLANC, { y: 0.012, z: 0.014 }); }), trajet([[-0.3, 0.0], [0.5, 0.0], [0.5, 0.5], [-0.3, 0.5]], 0.06, 0, { loop: true }));
    A(m, 'tondeur', perso(0x7a6a4a, 0x5b3a1e), trajet([[-0.26, -0.2], [-0.25, -0.19]], 0.002, 0)); A(m, 'forces', outil(0xb8bcc6), frappe(-0.22, 0.02, -0.2, 5)); m.body.ball(0.024, BLANC, { x: -0.16, y: 0.016, z: -0.22, sy: 0.7 }, 0); A(m, 'agneau', bete(BLANC, BLANC, 0.6), trajet(tour6(0.14), 0.04, 0, { loop: true }));
    A(m, 'charrette', charrette(BLANC), trajet([[0.1, -0.2], [0.6, -0.26], [0.85, -0.4]], 0.025, 0, { flip: false }));
    return m;
  },
  vignoble(rng, v) {
    const m = M(); for (let z = -0.1; z <= 0.66; z += 0.11) { const half = 0.78 - Math.abs(z) * 0.577; m.body.box(half * 2, 0.008, 0.05, 0x8a6a4a, { z }); for (let x = -half + 0.04; x < half; x += 0.07) { m.body.box(0.004, 0.05, 0.004, BOIS, { x, z }); m.body.ball(0.022, [0x5f9e3a, 0x6fae3e, 0x7aa63e][Math.abs(Math.round(x * 40)) % 3], { x, y: 0.045, z, sy: 0.8 }, 0); if (Math.abs(Math.round(x * 30)) % 2) m.body.ball(0.008, v % 2 ? 0x6a3a8a : 0xd8d05a, { x: x + 0.01, y: 0.03, z: z + 0.016 }, 0); } m.body.box(half * 2, 0.003, 0.003, BOIS, { y: 0.05, z }); } // rangs de vigne palissés
    const top = logis(cadre(m, -0.26, -0.44), rng, 0.34, 0.2, 0.14, { forme: 'croupe', toit: rng.pick(TUILE), mur: rng.pick([0xefe7d6, 0xe6d2b0]), volet: 0x9a5a4a, cheminees: 2, fumee: 0.3 }); const C = cadre(m, 0.3, -0.44, -0.1); logis(C, rng, 0.3, 0.2, 0.1, { forme: 'pignon', toit: rng.pick(TUILE), mur: 0xd9c9a8, fen: false, porte: false, cheminees: 0 }); C.b(0.1, 0.08, 0.008, BRUN, 0, 0.103); // chai
    m.body.cyl(0.05, 0.05, 0.05, 10, BOIS, { x: 0.08, z: -0.2 }); m.body.box(0.006, 0.12, 0.006, BOIS, { x: 0.08, z: -0.2 }); A(m, 'pressoir', geoDe(g => { g.box(0.16, 0.008, 0.008, BOIS); g.cyl(0.04, 0.04, 0.012, 8, BRUN, { y: -0.04 }); }), { pivot: [0.08, 0.1, -0.2], speed: 0.8 }); // pressoir à vis
    for (let k = 0; k < 4; k++) m.body.cyl(0.03, 0.03, 0.07, 8, BOIS, { x: 0.36 + (k % 2) * 0.07, y: 0.03 + (k > 1 ? 0.06 : 0), z: -0.22, rz: Math.PI / 2 }); tonneaux(m, 0.54, -0.2, 3); for (let k = 0; k < 3; k++) m.body.cyl(0.022, 0.016, 0.03, 8, 0xb08a5a, { x: -0.1 + k * 0.05, z: -0.24 });
    A(m, 'vendangeur', paysan(), trajet([[-0.5, 0.06], [0.5, 0.06]], 0.01, 0.008)); A(m, 'vendangeuse', dame(0x8a5a7a), trajet([[0.4, 0.28], [-0.4, 0.28]], 0.009, 0.008)); A(m, 'vendangeur2', paysan(), trajet([[-0.3, 0.5], [0.3, 0.5]], 0.011, 0.008)); A(m, 'porteur', geoDe(g => { g.box(0.011, 0.03, 0.008, 0x7a6a4a); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); g.cyl(0.014, 0.01, 0.026, 6, 0xb08a5a, { y: 0.016, z: -0.012 }); }), trajet([[0.0, 0.3], [0.06, -0.14]], 0.02, 0));
    A(m, 'vigneron', perso(0x6a3a4a, NOIR), trajet([[-0.26, -0.3], [0.0, -0.26], [0.3, -0.3]], 0.014, 0)); A(m, 'charrette', charrette(0x6a3a8a), trajet([[0.3, -0.26], [0.7, -0.3], [0.85, -0.5]], 0.025, 0, { flip: false })); A(m, 'grives', oiseaux(0x6a5a4a, 0.16), { pivot: [0.1, 0.2, 0.3], speed: 1.1 });
    drapeau(m, -0.26, top, -0.44, undefined, 0.05);
    return m;
  },
  mine_fer: (rng, v) => mine(rng, v, { c: 0xb0603a, roche: 0x8a6a5a, plus: (m) => { m.body.cyl(0.05, 0.06, 0.1, 8, 0xa0583e, { x: -0.5, z: 0.4 }); m.emitters.push({ x: -0.5, y: 0.12, z: 0.4, type: 'smoke', rate: 0.6 }); } }),
  mine_charbon: (rng, v) => mine(rng, v, { c: 0x2a2730, roche: 0x6a6660, tas: 0x2a2730, plus: (m) => { cheminee(m, -0.5, 0.42, 0.3, 0xa0583e, 'dark', 1.2); m.body.box(0.12, 0.08, 0.1, 0xa8553c, { x: -0.5, z: 0.3 }); A(m, 'balancier', geoDe(g => { g.box(0.2, 0.012, 0.012, FER); g.box(0.004, 0.08, 0.004, FER, { x: 0.09, y: -0.08 }); }), balance(-0.44, 0.14, 0.3, 0.25, 1.6, 'z')); } }), // pompe à feu
  mine_or: (rng, v) => mine(rng, v, { c: OR, roche: 0x9a8a78, plus: (m) => { m.body.box(0.3, 0.02, 0.05, BOIS, { x: -0.4, y: 0.03, z: 0.5, rz: 0.12 }); m.body.box(0.3, 0.004, 0.035, EAU, { x: -0.4, y: 0.05, z: 0.5, rz: 0.12 }); A(m, 'batee', geoDe(g => g.cyl(0.02, 0.012, 0.008, 8, 0xb8bcc6)), (t, o) => o.makeRotationX(Math.sin(t * 5) * 0.4).setPosition(-0.26, 0.04, 0.56)); A(m, 'garde', soldat(), trajet([[0.3, 0.5], [0.5, 0.2]], 0.012, 0)); } }),
  plantation_sucre: (rng, v) => plantation(rng, v, { c: [0x9ac04a, 0xb0cc50, 0x8ab444], cone: true, h: 0.1, r: 0.012, ecart: 0.04, charge: 0x9ac04a, palmes: true, atelier: (m) => { m.body.cyl(0.07, 0.08, 0.08, 10, PIERRE, { x: 0.3, z: -0.4 }); A(m, 'moulin', geoDe(g => { g.box(0.24, 0.01, 0.01, BOIS); g.cyl(0.03, 0.03, 0.06, 8, BOIS, { y: -0.03 }); g.box(0.016, 0.022, 0.05, 0x7a5236, { x: 0.12, y: -0.07 }); }), { pivot: [0.3, 0.12, -0.4], speed: 0.6 }); cheminee(m, 0.52, -0.36, 0.22, 0xa0583e, 'smoke', 1); } }),
  plantation_tabac: (rng, v) => plantation(rng, v, { c: [0x6a9a3a, 0x7aa83a], r: 0.022, sy: 1.3, charge: 0xb08a4a, atelier: (m, rng) => { const F = cadre(m, 0.34, -0.4); F.toit(0.36, 0.2, 0.08, 0x8a7a4a, 0, 0, 0.12); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.b(0.012, 0.12, 0.012, BOIS, a * 0.16, b * 0.08); for (let k = 0; k < 7; k++) F.b(0.012, 0.07, 0.14, 0xb08a4a, -0.15 + k * 0.05, 0, 0.04); } }),                                                      // séchoir ouvert
  plantation_cafe: (rng, v) => plantation(rng, v, { c: [0x3f7a3a, 0x4f8a3a], r: 0.022, charge: 0x7a4a2a, palmes: true, atelier: (m) => { m.body.box(0.3, 0.008, 0.2, 0xd8cdb4, { x: 0.34, z: -0.38 }); m.body.box(0.26, 0.004, 0.16, 0x7a4a2a, { x: 0.34, y: 0.008, z: -0.38 }); A(m, 'rateau', outil(BOIS), frappe(0.3, 0.012, -0.38, 2)); sacs(m, 0.56, -0.3, 4); } }),                                              // aire de séchage
  plantation_coton: (rng, v) => plantation(rng, v, { c: [BLANC, 0xf0ece0, 0x7a9a4a], r: 0.014, tige: 0.03, charge: BLANC, atelier: (m, rng) => { logis(cadre(m, 0.34, -0.4), rng, 0.26, 0.16, 0.1, { forme: 'pignon', toit: rng.pick(TUILE), mur: 0xc9a880, fen: false, cheminees: 0 }); for (let k = 0; k < 4; k++) m.body.box(0.05, 0.04, 0.04, BLANC, { x: 0.22 + (k % 2) * 0.055, y: k > 1 ? 0.04 : 0, z: -0.26 }); A(m, 'egreneuse', geoDe(g => { g.box(0.05, 0.006, 0.006, FER); g.box(0.006, 0.05, 0.006, FER); }), { pivot: [0.48, 0.05, -0.31], axis: 'z', speed: 3 }); } }),
  plantation_the: (rng, v) => plantation(rng, v, { c: [0x4f9a4a, 0x5faa50, 0x3f8a44], r: 0.024, sy: 0.6, pas: 0.08, ecart: 0.045, charge: 0x4f9a4a, atelier: (m, rng) => { logis(cadre(m, 0.34, -0.4), rng, 0.26, 0.16, 0.1, { forme: 'croupe', toit: 0x6a8a7a, mur: BLANC, volet: 0x3a6a4a, cheminees: 1, fumee: 0.3 }); for (let k = 0; k < 4; k++) m.body.cyl(0.03, 0.03, 0.006, 8, 0x8ab444, { x: 0.2 + k * 0.07, y: 0.03, z: -0.26 }); m.body.box(0.3, 0.03, 0.05, BOIS, { x: 0.3, z: -0.26 }); } }),
  plantation_epices: (rng, v) => plantation(rng, v, { c: [0xc8402f, 0xe2b84a, 0x4f8a3a, 0xb05a2a], r: 0.014, tige: 0.04, charge: 0xc8402f, palmes: true, atelier: (m) => { for (let k = 0; k < 6; k++) { m.body.cyl(0.03, 0.022, 0.016, 8, 0xb08a5a, { x: 0.2 + (k % 3) * 0.08, z: -0.44 + (k > 2 ? 0.09 : 0) }); m.body.cyl(0.026, 0.026, 0.004, 8, [0xc8402f, 0xe2b84a, 0x7a4a2a, 0xb05a2a, 0x4a4654, 0xd8a050][k], { x: 0.2 + (k % 3) * 0.08, y: 0.014, z: -0.44 + (k > 2 ? 0.09 : 0) }); } etal(m, 0.54, -0.3, -0.4, 0xe2b84a); } }),
  plantation_indigo: (rng, v) => plantation(rng, v, { c: [0x5a7a4a, 0x6a8a5a], r: 0.018, tige: 0.02, charge: 0x2f3f8a, atelier: (m) => { for (let k = 0; k < 3; k++) { m.body.box(0.14, 0.04 - k * 0.01, 0.12, PIERRE, { x: 0.22 + k * 0.13, z: -0.4 }); m.body.box(0.11, 0.004, 0.09, [0x3a5a8a, 0x2f3f8a, 0x1f2a6a][k], { x: 0.22 + k * 0.13, y: 0.04 - k * 0.01, z: -0.4 }); } A(m, 'batteur', outil(BOIS), frappe(0.22, 0.05, -0.32, 3)); for (let k = 0; k < 4; k++) m.body.box(0.03, 0.03, 0.03, 0x2f3f8a, { x: 0.56, y: (k >> 1) * 0.03, z: -0.3 + (k % 2) * 0.034 }); } }), // cuves de trempage
});

const roueAubes = (r = 0.09) => geoDe(g => { g.cyl(r, r, 0.012, 12, BOIS, { rx: Math.PI / 2, z: -0.02 }); g.cyl(r, r, 0.012, 12, BOIS, { rx: Math.PI / 2, z: 0.02 }); for (let k = 0; k < 8; k++) g.box(0.012, r * 2, 0.05, BRUN, { y: -r, rz: k * Math.PI / 8 }); }).rotateY(Math.PI / 2); // dans l'axe du bief (le long de z), essieu en x : elle roule avec le courant
const canon = () => geoDe(g => { g.cyl(0.008, 0.011, 0.07, 6, 0x4a5a4a, { y: 0.022, rx: Math.PI / 2, z: 0.0 }); g.box(0.03, 0.01, 0.04, BOIS, { y: 0.008, z: -0.02 }); for (const s of [-1, 1]) g.cyl(0.016, 0.016, 0.004, 8, BRUN, { x: s * 0.018, y: 0.016, rz: Math.PI / 2 }); });
const peloton = (n = 6) => geoDe(g => { for (let k = 0; k < n; k++) { const x = (k % 3) * 0.022 - 0.022, z = (k / 3 | 0) * 0.026; g.box(0.011, 0.013, 0.008, BLANC, { x, z }); g.box(0.013, 0.018, 0.009, BLEU, { x, y: 0.013, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); g.box(0.012, 0.014, 0.008, NOIR, { x, y: 0.042, z }); g.box(0.002, 0.04, 0.002, BRUN, { x: x + 0.008, y: 0.016, z }); } });
const cavalier = (c = BLEU) => geoDe(g => { g.box(0.016, 0.022, 0.05, 0x5b3a1e, { y: 0.016 }); g.box(0.012, 0.016, 0.016, 0x5b3a1e, { y: 0.034, z: 0.03 }); for (const [a, b] of [[-1, -0.016], [1, -0.016], [-1, 0.016], [1, 0.016]]) g.box(0.004, 0.018, 0.004, 0x5b3a1e, { x: a * 0.006, z: b }); g.box(0.012, 0.022, 0.01, c, { y: 0.04 }); g.ball(0.007, 0xf0c8a0, { y: 0.07 }, 0); g.box(0.014, 0.01, 0.01, NOIR, { y: 0.074 }); });
function rempart(m, x0, z0, x1, z1, h = 0.1, c = 0xcfc4ac) { const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), X = (x0 + x1) / 2, Z = (z0 + z1) / 2; m.body.box(L, h, 0.07, c, { x: X, z: Z, ry }); m.body.box(L, 0.012, 0.09, 0xb8ad94, { x: X, y: h, z: Z, ry }); m.body.box(L, 0.008, 0.05, 0x8fb63c, { x: X, y: h + 0.012, z: Z, ry }); }

Object.assign(EMPIRE, {
  scierie(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE); m.body.box(0.14, 0.006, 1.5, EAU, { x: -0.5, y: 0.004 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.41 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.59 });                                   // bief
    const F = cadre(m, -0.1, -0.1); F.toit(0.6, 0.3, 0.12, toit, 0, 0, 0.14); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) F.b(0.016, 0.14, 0.016, BOIS, -0.27 + k * 0.18, s * 0.13); F.b(0.6, 0.012, 0.012, BOIS, 0, 0.13, 0.14).b(0.6, 0.012, 0.012, BOIS, 0, -0.13, 0.14).b(0.5, 0.03, 0.08, BOIS, 0, 0, 0.02); // hangar ouvert, banc de scie
    F.cyl(0.02, 0.02, 0.44, 7, 0x9a6a42, 0, 0, 0.05, 0); m.body.cyl(0.02, 0.02, 0.4, 7, 0x9a6a42, { x: -0.1, y: 0.07, z: -0.1, rz: Math.PI / 2 }); A(m, 'scie', geoDe(g => { g.box(0.006, 0.12, 0.03, 0xb8bcc6); g.box(0.03, 0.008, 0.04, BOIS, { y: 0.06 }); g.box(0.03, 0.008, 0.04, BOIS, { y: -0.06 }); }), (t, o) => o.makeTranslation(-0.1 + Math.sin(t * 0.25) * 0.14, 0.1 + Math.sin(t * 9) * 0.025, -0.1));
    A(m, 'roue', roueAubes(0.1), { pivot: [-0.44, 0.07, -0.1], axis: 'x', speed: 1.2 }); m.body.box(0.14, 0.012, 0.012, BOIS, { x: -0.36, y: 0.07, z: -0.1 }); grumes(m, 0.3, 0.34, 6, 0.3, 0.2); grumes(m, -0.1, 0.46, 5, 0.26);
    for (let k = 0; k < 6; k++) m.body.box(0.3, 0.008, 0.03, 0xd8b880, { x: 0.36, y: (k % 3) * 0.008, z: -0.3 - (k > 2 ? 0.05 : 0) }); m.body.cone(0.06, 0.04, 8, 0xe2c88a, { x: 0.1, z: 0.14 }); logis(cadre(m, 0.42, -0.02, 0.3), rng, 0.18, 0.13, 0.08, { forme: 'pignon', toit, mur: 0xc9a880, volet: BRUN, etages: 1, cols: 2, cheminees: 1, fumee: 0.3 });
    A(m, 'scieur', docker(), trajet([[-0.3, 0.1], [0.14, 0.1]], 0.012, 0)); A(m, 'scieur2', docker(), trajet([[0.2, -0.3], [0.4, -0.2]], 0.012, 0)); A(m, 'grumier', charrette(0x9a6a42), trajet([[0.85, 0.5], [0.4, 0.5], [0.0, 0.56]], 0.03, 0, { flip: false })); A(m, 'sciure', geoDe(g => { for (let k = 0; k < 5; k++) g.box(0.004, 0.004, 0.004, 0xe2c88a, { x: (k - 2) * 0.012, y: (k % 2) * 0.01 }); }), (t, o) => o.makeTranslation(-0.1, 0.05 + ((t * 0.5) % 1) * 0.04, -0.07));
    m.emitters.push({ x: -0.44, y: 0.02, z: -0.1, type: 'steam', rate: 0.3 }); arbre(m, 0.62, 0.1, 1); sapinE(m, -0.3, -0.56, 1.2);
    return m;
  },
  moulin(rng, v) {
    const m = M(), h = 0.4 + (v % 2) * 0.06, mur = v % 3 === 1 ? 0xd9c9a8 : BLANC; m.body.cyl(0.2, 0.22, 0.04, 12, PIERRE); m.body.add(new THREE.CylinderGeometry(0.11, 0.16, h, 12).translate(0, h / 2, 0), mur, { y: 0.04 }); m.body.cone(0.13, 0.14, 12, v % 2 ? rng.pick(ARDOISE) : 0x8a5a3a, { y: h + 0.04 });
    m.body.box(0.04, 0.07, 0.01, BRUN, { y: 0.04, z: 0.158 }); for (const y of [0.18, 0.3]) m.win.box(0.022, 0.03, 0.008, VITRE, { y, z: 0.16 - y * 0.11 }); m.body.box(0.02, 0.02, 0.1, BOIS, { y: h, z: 0.14 });
    A(m, 'ailes', geoDe(g => { for (let j = 0; j < 4; j++) { g.box(0.014, 0.4, 0.008, 0x8b5a2b, { y: 0.0, rz: j * Math.PI / 2 }); g.box(0.07, 0.3, 0.004, 0xe9dcc0, { x: -Math.sin(j * Math.PI / 2) * 0.24 + Math.cos(j * Math.PI / 2) * 0.04, y: Math.cos(j * Math.PI / 2) * 0.24 + Math.sin(j * Math.PI / 2) * 0.04, rz: j * Math.PI / 2 }); } }), { pivot: [0, h, 0.2], axis: 'z', speed: 'windfast' });
    m.body.seg([0, h * 0.9, -0.12], [0, 0.02, -0.5], 0.008, BOIS); m.body.cyl(0.03, 0.03, 0.012, 8, BOIS, { z: -0.5, rx: Math.PI / 2, y: 0.03 });                                                                                                               // queue d'orientation
    logis(cadre(m, 0.42, -0.3, -0.3), rng, 0.22, 0.15, 0.09, { forme: 'pignon', toit: rng.pick(TUILE), mur: rng.pick([0xefe7d6, 0xe6d2b0]), volet: BRUN, etages: 1, cols: 2, cheminees: 1, fumee: 0.3 }); sacs(m, 0.2, 0.2, 6); sacs(m, -0.3, 0.16, 4); m.body.cyl(0.05, 0.05, 0.016, 12, PIERRE, { x: -0.36, z: -0.2, rx: 1.2, y: 0.04 });
    rangs(m, [0xe2c25a, 0xd8b84a], { zmin: 0.4, r: 0.012, cone: true, h: 0.05, pas: 0.07, ecart: 0.03, terre: 0x8a6a3a }); A(m, 'meunier', perso(BLANC, BLANC, BLANC), trajet([[0.0, 0.2], [0.2, 0.26], [0.4, -0.16]], 0.016, 0)); A(m, 'ane', geoDe(g => { g.box(0.014, 0.018, 0.04, 0x8a8f99, { y: 0.014 }); g.box(0.01, 0.014, 0.014, 0x8a8f99, { y: 0.026, z: 0.024 }); g.ball(0.016, 0xd8c9a0, { y: 0.04, sy: 0.7 }, 0); }), trajet([[0.85, 0.3], [0.3, 0.26], [0.06, 0.22]], 0.02, 0));
    A(m, 'charrette', charrette(0xe2c25a), trajet(tour6(0.36), 0.025, 0, { loop: true })); A(m, 'moineaux', oiseaux(0x8a6a4a, 0.12), { pivot: [0.2, 0.14, 0.22], speed: 1.6 }); A(m, 'chat', geoDe(g => { g.box(0.006, 0.008, 0.018, 0x4a4654, { y: 0.004 }); g.box(0.006, 0.006, 0.006, 0x4a4654, { y: 0.01, z: 0.01 }); }), trajet([[-0.3, 0.1], [-0.1, 0.2]], 0.02, 0));
    m.height = h + 0.3; return m;
  },
  boulangerie(rng, v) {
    const m = M(), F = cadre(m, -0.06, -0.14), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE); logis(F, rng, 0.34, 0.2, 0.15, { forme: 'pignon', toit, colombage: v % 3 === 0, volet: rng.pick(VOLETS), cheminees: 1, porteX: -0.1 });
    F.w(0.14, 0.05, 0.006, 0.07, 0.104, 0.02).b(0.18, 0.006, 0.05, 0xe2b84a, 0.07, 0.125, 0.08, { rx: 0.3 }).b(0.16, 0.02, 0.03, BOIS, 0.07, 0.125, 0); for (let k = 0; k < 4; k++) F.b(0.008, 0.008, 0.026, 0xd8a050, 0.02 + k * 0.034, 0.125, 0.02);                           // vitrine, store, pains à l'étal
    m.body.box(0.004, 0.04, 0.004, FER, { x: -0.2, y: 0.1, z: -0.03 }); A(m, 'enseigne', geoDe(g => { g.add(new THREE.TorusGeometry(0.014, 0.006, 5, 10), OR, { y: -0.03 }); }), balance(-0.2, 0.14, -0.01, 0.3, 2.5, 'z'));                                                 // bretzel doré
    const Fo = cadre(m, 0.3, -0.18); Fo.cyl(0.09, 0.1, 0.07, 10, 0xa0583e).ball(0.09, 0xb7634a, 0, 0, 0.07, 0.7).b(0.05, 0.04, 0.01, NOIR, 0, 0.092, 0.02); m.neon.box(0.03, 0.02, 0.006, 0xff8a3a, { x: 0.3, y: 0.03, z: -0.085 }); cheminee(m, 0.3, -0.24, 0.24, 0xa0583e, 'smoke', 1.4); // four à pain
    for (let k = 0; k < 5; k++) m.body.box(0.03, 0.03, 0.05, k % 2 ? 0x9a6a42 : 0xb08a5a, { x: 0.46, y: (k > 2 ? 0.03 : 0), z: -0.3 + (k % 3) * 0.034 }); sacs(m, 0.14, 0.02, 4); m.body.box(0.1, 0.03, 0.05, BOIS, { x: -0.36, z: 0.1 }); lanterne(m, 0.14, 0.14); arbre(m, -0.6, 0.4, 1);
    A(m, 'boulanger', perso(BLANC, BLANC, BLANC), trajet([[0.0, -0.02], [0.24, -0.06]], 0.014, 0)); A(m, 'pelle', geoDe(g => { g.box(0.004, 0.004, 0.1, BOIS, { z: 0.05 }); g.box(0.03, 0.004, 0.03, BOIS, { z: 0.11 }); }), (t, o) => o.makeRotationY(Math.PI).setPosition(0.3, 0.035, 0.0 - Math.abs(Math.sin(t * 1.2)) * 0.06));
    A(m, 'cliente', dame(0xb05a7a), trajet([[0.5, 0.5], [0.06, 0.06]], 0.018, 0)); A(m, 'client', perso(0x6a4a3a), trajet([[-0.5, 0.5], [0.0, 0.08]], 0.016, 0)); A(m, 'mitron', enfant(BLANC), trajet(tour6(0.6), 0.06, 0, { loop: true })); A(m, 'livraison', charrette(0xd8a050), trajet(tour6(0.78, -1), 0.04, 0, { loop: true }));
    A(m, 'moineaux', oiseaux(0x8a6a4a, 0.08), { pivot: [0.02, 0.06, 0.1], speed: 2 });
    return m;
  },
  brasserie(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE); const top = logis(cadre(m, -0.14, -0.2), rng, 0.46, 0.26, 0.2, { forme: 'pignon', toit, mur: rng.pick([0xb7634a, 0xc9a880, 0xe6d2b0]), volet: BRUN, etages: 2, cheminees: 0, porteX: -0.1 });
    m.body.box(0.1, 0.12, 0.1, 0xc9a880, { x: -0.14, y: top - 0.05, z: -0.2 }); m.body.cone(0.09, 0.1, 4, toit, { x: -0.14, y: top + 0.07, z: -0.2, ry: 0.785 }); m.emitters.push({ x: -0.14, y: top + 0.18, z: -0.2, type: 'steam', rate: 2 });                               // touraille
    for (const [x, z] of [[0.3, -0.3], [0.44, -0.16]]) { m.body.cyl(0.07, 0.075, 0.14, 10, 0xb0603a, { x, z }); m.body.ball(0.07, 0xc8703a, { x, y: 0.14, z, sy: 0.6 }, 1); m.body.cyl(0.012, 0.012, 0.08, 6, 0xc8703a, { x, y: 0.17, z }); }                                    // cuves de cuivre
    m.body.pipe?.([[0.3, 0.08, -0.3], [0.1, 0.08, -0.3], [0.1, 0.08, -0.24]], 0.01, 0xc8703a); for (let k = 0; k < 8; k++) m.body.cyl(0.026, 0.026, 0.06, 8, BOIS, { x: -0.4 + (k % 4) * 0.06, y: 0.026 + (k > 3 ? 0.052 : 0), z: 0.2, rz: Math.PI / 2 }); tonneaux(m, 0.2, 0.14, 4);
    rangs(m, [0x6aa040, 0x7ab048], { zmin: 0.42, r: 0.014, cone: true, h: 0.1, pas: 0.09, ecart: 0.06 }); sacs(m, 0.0, 0.02, 4); lanterne(m, -0.4, 0.0); A(m, 'brasseur', perso(0x8a6a4a, 0x5b3a1e), trajet([[0.1, -0.1], [0.3, -0.16], [0.36, -0.06]], 0.014, 0));
    A(m, 'rouleur', geoDe(g => { g.box(0.011, 0.03, 0.008, 0x7a6a4a); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); g.cyl(0.018, 0.018, 0.04, 8, BOIS, { y: 0.018, z: 0.024, rz: Math.PI / 2 }); }), trajet([[-0.3, 0.1], [0.2, 0.3], [0.6, 0.26]], 0.02, 0));
    A(m, 'haquet', charrette(BOIS), trajet([[0.85, 0.34], [0.3, 0.3], [-0.5, 0.34], [-0.85, 0.3]], 0.035, 0, { flip: false })); A(m, 'agitateur', geoDe(g => { g.box(0.1, 0.006, 0.006, BOIS); g.box(0.006, 0.006, 0.1, BOIS); }), { pivot: [0.3, 0.26, -0.3], speed: 2 }); A(m, 'chat', geoDe(g => { g.box(0.006, 0.008, 0.018, 0xd8a050, { y: 0.004 }); g.box(0.006, 0.006, 0.006, 0xd8a050, { y: 0.01, z: 0.01 }); }), trajet([[-0.4, 0.3], [-0.1, 0.28]], 0.02, 0));
    return m;
  },
  fonderie(rng, v) {
    const m = M(); usineE(m, rng, -0.1, -0.2, 0, 0.56, 0.28, 0.16, { etages: 1 }); cheminee(m, 0.28, -0.3, 0.42 + (v % 2) * 0.08, 0xa0583e, 'dark', 2.5); m.body.cyl(0.09, 0.11, 0.2, 10, 0xa0583e, { x: 0.4, z: 0.02 }); m.body.cyl(0.07, 0.09, 0.05, 10, 0x6a3a2a, { x: 0.4, y: 0.2, z: 0.02 });   // four
    m.neon.box(0.05, 0.035, 0.008, 0xff7a2a, { x: 0.4, y: 0.03, z: 0.128 }); m.neon.box(0.03, 0.004, 0.16, 0xff9a3a, { x: 0.4, y: 0.008, z: 0.22 }); m.body.box(0.05, 0.008, 0.18, 0x4a4654, { x: 0.4, z: 0.22 }); m.emitters.push({ x: 0.4, y: 0.27, z: 0.02, type: 'smoke', rate: 1.5 });       // coulée
    for (let k = 0; k < 6; k++) m.body.box(0.03, 0.016, 0.08, 0x5a5660, { x: 0.14 + (k % 3) * 0.036, y: (k > 2 ? 0.016 : 0), z: 0.36 }); for (const [x, z, c] of [[-0.44, 0.24, 0x2a2730], [-0.3, 0.34, 0xb0603a]]) m.body.cone(0.08, 0.06, 7, c, { x, z });                         // gueuses, tas de charbon et de minerai
    A(m, 'soufflet', geoDe(g => { g.box(0.06, 0.03, 0.09, 0x8a5a3a); g.box(0.07, 0.006, 0.1, BOIS, { y: 0.03 }); }), (t, o) => o.makeScale(1, 0.6 + Math.abs(Math.sin(t * 2)) * 0.6, 1).setPosition(0.26, 0.02, 0.04)); A(m, 'roue', roueAubes(0.08), { pivot: [-0.42, 0.07, -0.2], axis: 'x', speed: 1 });
    A(m, 'fondeur', ouvrier(), trajet([[0.3, 0.2], [0.36, 0.3]], 0.008, 0)); A(m, 'louche', outil(0xff9a3a), frappe(0.34, 0.03, 0.24, 1.6, 1.57)); A(m, 'brouette', geoDe(g => { g.box(0.03, 0.016, 0.04, 0x4a4654, { y: 0.012, z: 0.03 }); g.box(0.011, 0.03, 0.008, 0x5a6a7a); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); }), trajet([[-0.4, 0.3], [0.1, 0.2], [0.34, 0.12]], 0.02, 0));
    A(m, 'chariot', charrette(0x5a5660), trajet([[0.2, 0.44], [0.6, 0.5], [0.85, 0.4]], 0.025, 0, { flip: false })); A(m, 'etincelles', geoDe(g => { for (let k = 0; k < 5; k++) g.box(0.004, 0.004, 0.004, 0xffc060, { x: (k - 2) * 0.01, y: (k % 3) * 0.012 }); }), { glow: true, move: (t, o) => o.makeTranslation(0.4, 0.02 + ((t * 1.5) % 1) * 0.06, 0.18) });
    lanterne(m, -0.1, 0.06); tonneaux(m, -0.5, -0.02, 2);
    return m;
  },
  haut_fourneau(rng, v) {
    const m = M(), h = 0.5 + (v % 2) * 0.08; m.body.add(new THREE.CylinderGeometry(0.11, 0.2, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0), 0xa0583e, {}); for (let k = 1; k < 4; k++) m.body.box(0.3 - k * 0.04, 0.012, 0.3 - k * 0.04, FER, { y: k * h / 4 }); m.body.cyl(0.07, 0.09, 0.06, 8, 0x6a3a2a, { y: h });
    m.emitters.push({ x: 0, y: h + 0.08, z: 0, type: 'dark', rate: 3 }); m.neon.cone(0.05, 0.08, 6, 0xff8a3a, { y: h + 0.04 }); m.neon.box(0.06, 0.05, 0.008, 0xff7a2a, { y: 0.02, z: 0.142 }); m.neon.box(0.04, 0.004, 0.26, 0xffa040, { y: 0.008, z: 0.28 }); m.body.box(0.06, 0.008, 0.28, 0x4a4654, { z: 0.28 });
    m.body.box(0.5, 0.012, 0.1, BOIS, { x: -0.34, y: h * 0.8, z: -0.02, rz: 0.0 }); for (let k = 0; k < 3; k++) m.body.box(0.012, h * 0.8, 0.012, BOIS, { x: -0.56 + k * 0.16, z: -0.02 }); m.body.seg([-0.6, 0, 0.1], [-0.12, h * 0.8, 0.02], 0.01, BOIS);                                   // pont de chargement
    usineE(m, rng, 0.38, -0.24, 0.2, 0.3, 0.2, 0.14, { etages: 1 }); cheminee(m, 0.52, -0.3, 0.34, 0xa0583e, 'dark', 1.5); for (const [x, z, c] of [[-0.46, 0.36, 0x2a2730], [-0.28, 0.46, 0x2a2730], [0.36, 0.4, 0xb0603a]]) m.body.cone(0.09, 0.07, 7, c, { x, z });
    A(m, 'machine', geoDe(g => { g.box(0.22, 0.014, 0.014, FER); g.box(0.006, 0.1, 0.006, FER, { x: 0.1, y: -0.1 }); g.box(0.006, 0.1, 0.006, FER, { x: -0.1, y: -0.1 }); }), balance(0.38, 0.22, -0.06, 0.22, 1.8, 'z')); m.body.box(0.02, 0.2, 0.02, FER, { x: 0.38, z: -0.06 }); // soufflante à balancier
    A(m, 'chargeur', geoDe(g => { g.box(0.03, 0.016, 0.04, 0x4a4654, { y: 0.012, z: 0.03 }); g.box(0.011, 0.03, 0.008, 0x5a6a7a); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); }), trajet([[-0.56, -0.02], [-0.14, -0.02]], 0.02, h * 0.8 + 0.012)); A(m, 'fondeur', ouvrier(), trajet([[0.1, 0.3], [0.14, 0.4]], 0.008, 0));
    A(m, 'ringard', outil(0xff9a3a), frappe(0.08, 0.03, 0.3, 1.8, -1.57)); A(m, 'etincelles', geoDe(g => { for (let k = 0; k < 6; k++) g.box(0.004, 0.004, 0.004, 0xffc060, { x: (k - 2.5) * 0.01, y: (k % 3) * 0.014 }); }), { glow: true, move: (t, o) => o.makeTranslation(0, 0.02 + ((t * 1.5) % 1) * 0.07, 0.2) });
    A(m, 'tombereau', charrette(0x2a2730), trajet([[-0.85, 0.5], [-0.5, 0.5], [-0.36, 0.3]], 0.025, 0, { flip: false })); A(m, 'tombereau2', charrette(0x5a5660), trajet([[0.1, 0.5], [0.5, 0.56], [0.85, 0.5]], 0.025, 0, { flip: false })); lanterne(m, 0.2, 0.2);
    m.height = h + 0.2; return m;
  },
  forge(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE), F = cadre(m, -0.1, -0.2); logis(F, rng, 0.36, 0.22, 0.12, { forme: 'pignon', toit, mur: rng.pick([0xc9a880, 0xd9c9a8, 0xb7634a]), volet: BRUN, etages: 1, cheminees: 0, porte: false });
    F.b(0.14, 0.09, 0.01, NOIR, 0.06, 0.112).toit(0.26, 0.16, 0.04, toit, 0.06, 0.19, 0.1); for (const s of [-1, 1]) F.b(0.012, 0.1, 0.012, BOIS, 0.06 + s * 0.12, 0.26); m.neon.box(0.05, 0.03, 0.008, 0xff7a2a, { x: -0.04, y: 0.03, z: -0.085 }); cheminee(m, -0.24, -0.26, 0.3, 0xa0583e, 'dark', 1.6);   // auvent, foyer
    m.body.cyl(0.02, 0.026, 0.03, 6, BOIS, { x: -0.04, z: 0.06 }); m.body.box(0.05, 0.016, 0.02, FER, { x: -0.04, y: 0.03, z: 0.06 }); A(m, 'marteau', outil(), frappe(-0.04, 0.05, 0.1, 5, Math.PI)); A(m, 'forgeron', perso(0x4a4654, 0x4a4654, 0x6a5a4a), trajet([[-0.04, 0.12], [-0.03, 0.13]], 0.002, 0)); // enclume
    A(m, 'etincelles', geoDe(g => { for (let k = 0; k < 4; k++) g.box(0.004, 0.004, 0.004, 0xffc060, { x: (k - 1.5) * 0.012, y: (k % 2) * 0.012 }); }), { glow: true, move: (t, o) => (Math.sin(t * 5) > 0.6 ? o.makeTranslation(-0.04, 0.05, 0.06) : o.makeScale(0, 0, 0)) });
    A(m, 'soufflet', geoDe(g => { g.box(0.05, 0.026, 0.08, 0x8a5a3a); g.box(0.06, 0.006, 0.09, BOIS, { y: 0.026 }); }), (t, o) => o.makeScale(1, 0.6 + Math.abs(Math.sin(t * 2.4)) * 0.6, 1).setPosition(-0.2, 0.02, -0.04)); m.body.cyl(0.03, 0.035, 0.03, 8, BOIS, { x: 0.12, z: 0.1 }); m.body.cyl(0.026, 0.026, 0.004, 8, EAU, { x: 0.12, y: 0.028, z: 0.1 });
    A(m, 'cheval', geoDe(g => { g.box(0.016, 0.022, 0.05, 0x5b3a1e, { y: 0.016 }); g.box(0.012, 0.02, 0.016, 0x5b3a1e, { y: 0.03, z: 0.03 }); }), (t, o) => o.makeRotationY(1.2).multiply(new THREE.Matrix4().makeRotationX(Math.sin(t * 0.9) * 0.06)).setPosition(0.26, 0, 0.2)); A(m, 'marechal', perso(0x8a6a4a, 0x5b3a1e), trajet([[0.2, 0.26], [0.22, 0.14]], 0.006, 0));
    for (let k = 0; k < 4; k++) m.body.add(new THREE.TorusGeometry(0.03, 0.004, 4, 10), FER, { x: 0.42 + (k % 2) * 0.04, y: 0.034, z: -0.2 + (k > 1 ? 0.05 : 0), rx: 0.2 }); for (let k = 0; k < 5; k++) m.body.box(0.004, 0.09, 0.004, FER, { x: 0.36 + k * 0.02, z: -0.36, rz: 0.1 }); // roues à cercler, barres de fer
    m.body.cone(0.07, 0.05, 7, 0x2a2730, { x: -0.44, z: 0.1 }); tonneaux(m, 0.44, 0.06, 2); lanterne(m, -0.3, 0.2); arbre(m, 0.6, 0.44, 1); A(m, 'client', perso(0x6a4a3a), trajet([[0.6, 0.6], [0.3, 0.3]], 0.016, 0)); A(m, 'apprenti', enfant(0x8a6a4a), trajet([[-0.4, 0.14], [-0.16, 0.0]], 0.03, 0));
    return m;
  },
  armurerie(rng, v) {
    const m = M(), mur = rng.pick(MURS), toit = rng.pick(ARDOISE); pave(m, 0.6, 0.4, 0, 0.16); const top = logis(cadre(m, 0, -0.3), rng, 0.66, 0.2, 0.18, { mur, toit, volet: null, cheminees: 3, fumee: 0.3, porte: false, cols: 8 });
    for (const s of [-1, 1]) logis(cadre(m, s * 0.36, 0.06, Math.PI / 2 * s), rng, 0.44, 0.15, 0.13, { mur, toit, volet: null, cheminees: 1, porte: false, forme: 'pignon', cols: 5 }); cadre(m, 0, -0.3).b(0.08, 0.1, 0.21, NOIR).b(0.1, 0.012, 0.22, BLANC, 0, 0, 0.1).ball(0.02, OR, 0, 0.11, 0.2);
    cheminee(m, 0.5, -0.36, 0.4, 0xa0583e, 'dark', 1.8); for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) m.body.box(0.004, 0.06, 0.004, BRUN, { x: -0.14 + k * 0.02, y: 0.0, z: 0.0 + r * 0.03, rx: 0.2 }); m.body.box(0.14, 0.004, 0.05, BOIS, { x: -0.09, y: 0.03, z: 0.02 });               // faisceaux de fusils
    for (let k = 0; k < 3; k++) { m.body.cyl(0.01, 0.013, 0.1, 6, 0x4a5a4a, { x: 0.06 + k * 0.05, y: 0.012, z: 0.26, rx: Math.PI / 2 }); } for (let k = 0; k < 6; k++) m.body.ball(0.012, 0x3d3a44, { x: 0.06 + (k % 3) * 0.026, y: 0.012 + (k > 2 ? 0.018 : 0), z: 0.36 }, 0); caisses(m, -0.2, 0.3, 4); // canons, boulets
    m.body.box(0.004, 0.1, 0.2, BOIS, { x: 0.0, y: 0.0, z: 0.5 }); for (let k = 0; k < 3; k++) m.body.cyl(0.03, 0.03, 0.004, 8, k % 2 ? ROUGE : BLANC, { x: 0.004, y: 0.06, z: 0.44 + k * 0.06, rz: Math.PI / 2 });                                                                                  // cibles
    A(m, 'eprouveur', soldat(), trajet([[-0.3, 0.5], [-0.29, 0.5]], 0.002, 0)); A(m, 'tir', geoDe(g => g.box(0.03, 0.006, 0.006, 0xffe0a0)), { glow: true, move: (t, o) => (t % 3 < 0.15 ? o.makeTranslation(-0.26, 0.03, 0.5) : o.makeScale(0, 0, 0)) }); m.emitters.push({ x: -0.26, y: 0.03, z: 0.5, type: 'smoke', rate: 0.25 });
    A(m, 'armurier', ouvrier(), trajet([[0, -0.16], [-0.1, 0.06], [0.1, 0.2]], 0.014, 0)); A(m, 'meule', geoDe(g => g.cyl(0.03, 0.03, 0.01, 10, PIERRE, { rz: Math.PI / 2 })), { pivot: [0.2, 0.04, 0.06], axis: 'x', speed: 5 }); m.body.box(0.02, 0.03, 0.05, BOIS, { x: 0.2, z: 0.06 });
    A(m, 'fourgon', charrette(0x4a5a4a), trajet([[0, 0.9], [0, 0.4], [0.14, 0.2], [0, 0.0], [-0.14, 0.2], [0, 0.4]], 0.035, 0, { loop: true })); A(m, 'sentinelle', soldat(), trajet([[-0.1, 0.4], [0.1, 0.4]], 0.008, 0)); lanterne(m, 0.2, 0.4); lanterne(m, -0.2, -0.14); drapeau(m, 0, top, -0.3, undefined, 0.08);
    return m;
  },
  tisserand(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE); const F = cadre(m, -0.1, -0.2); logis(F, rng, 0.4, 0.2, 0.15, { forme: 'pignon', toit, colombage: v % 3 === 0, volet: rng.pick(VOLETS), cheminees: 1, fumee: 0.3, cols: 5 }); F.w(0.3, 0.04, 0.006, 0.02, 0.104, 0.09);        // grande baie de l'atelier
    for (const [i, z] of [0.16, 0.3, 0.44].entries()) { for (const x of [-0.4, 0.1]) m.body.box(0.006, 0.1, 0.006, BOIS, { x, z }); m.body.box(0.5, 0.004, 0.004, BOIS, { x: -0.15, y: 0.1, z }); A(m, 'toile' + i, geoDe(g => g.box(0.44, 0.08, 0.003, [0xb05a4a, 0x5a7a9a, 0xe2c25a, BLANC][(i + v) % 4], { y: -0.04 })), balance(-0.15, 0.1, z, 0.12, 1.6 + i * 0.3)); } // toiles teintes qui sèchent
    for (let k = 0; k < 3; k++) { m.body.cyl(0.05, 0.055, 0.04, 10, BOIS, { x: 0.3 + k * 0.12, z: 0.1 + (k % 2) * 0.1 }); m.body.cyl(0.042, 0.042, 0.004, 10, [0x2f3f8a, 0xb0303a, 0xd8b030][k], { x: 0.3 + k * 0.12, y: 0.038, z: 0.1 + (k % 2) * 0.1 }); }                                        // cuves de teinture
    A(m, 'rouet', geoDe(g => { g.add(new THREE.TorusGeometry(0.03, 0.004, 4, 12), BOIS); g.box(0.06, 0.004, 0.004, BOIS); g.box(0.004, 0.06, 0.004, BOIS); }), { pivot: [0.2, 0.05, -0.04], axis: 'z', speed: 4 }); m.body.box(0.05, 0.02, 0.02, BOIS, { x: 0.2, z: -0.04 }); A(m, 'fileuse', dame(0x8a6a8a), trajet([[0.26, -0.04], [0.27, -0.03]], 0.002, 0));
    for (let k = 0; k < 5; k++) m.body.cyl(0.02, 0.02, 0.07, 8, [0xb05a4a, 0x5a7a9a, 0xe2c25a, BLANC, 0x5a8a5a][k], { x: 0.36 + (k % 3) * 0.045, y: 0.02 + (k > 2 ? 0.04 : 0), z: -0.3, rz: Math.PI / 2 }); sacs(m, -0.44, -0.02, 3); lanterne(m, 0.1, 0.06);                                    // rouleaux d'étoffe
    A(m, 'teinturier', perso(0x3a4a8a, 0x5b3a1e), trajet([[0.3, 0.26], [0.54, 0.26]], 0.012, 0)); A(m, 'baton', outil(BOIS), frappe(0.42, 0.04, 0.22, 2)); A(m, 'tisserand', perso(0x6a4a3a), trajet([[-0.1, -0.08], [-0.3, 0.1], [-0.3, 0.5]], 0.014, 0)); A(m, 'colporteur', charrette(0xb05a4a), trajet(tour6(0.78), 0.035, 0, { loop: true }));
    A(m, 'mouton', bete(BLANC, 0x4a4654), trajet([[-0.56, 0.3], [-0.5, 0.44], [-0.6, 0.46]], 0.006, 0, { loop: true })); arbre(m, 0.6, -0.4, 1);
    return m;
  },
  manufacture(rng, v) {
    const m = M(), mur = rng.pick([0xefe7d6, 0xe9e0ca]), toit = rng.pick(ARDOISE); pave(m, 0.56, 0.44, 0, 0.1); const top = logis(cadre(m, 0, -0.34), rng, 0.74, 0.2, 0.22, { mur, toit, volet: null, cheminees: 4, fumee: 0.3, porte: false, cols: 9, etages: 3 });
    for (const s of [-1, 1]) logis(cadre(m, s * 0.4, 0.04, Math.PI / 2 * s), rng, 0.52, 0.16, 0.17, { mur, toit, volet: null, cheminees: 1, porte: false, cols: 6 }); const F = cadre(m, 0, -0.34); F.b(0.16, 0.26, 0.22, mur).toit(0.18, 0.24, 0.06, toit, 0, 0, 0.26).b(0.07, 0.1, 0.008, BRUN, 0, 0.113).cyl(0.03, 0.03, 0.006, 12, BLANC, 0, 0.114, 0.2); // pavillon central, horloge
    A(m, 'aiguille', geoDe(g => g.box(0.004, 0.024, 0.004, NOIR)), { pivot: [0, 0.203, -0.218], axis: 'z', speed: -0.4 }); grille(m, -0.3, 0.36, -0.08, 0.36, 0.06); grille(m, 0.08, 0.36, 0.3, 0.36, 0.06); for (const s of [-1, 1]) { F.b(0.04, 0.09, 0.04, PIERRE, s * 0.08, 0.7).ball(0.014, OR, s * 0.08, 0.7, 0.1); lanterne(m, s * 0.2, 0.3, 0.18); }
    for (let k = 0; k < 6; k++) m.body.box(0.06, 0.04, 0.045, [0xb05a4a, 0x5a7a9a, 0xe2c25a, BLANC, 0x8a5ab0, 0x5a8a5a][k], { x: -0.2 + (k % 3) * 0.065, y: k > 2 ? 0.04 : 0, z: 0.0 }); caisses(m, 0.14, 0.02, 4); tonneaux(m, 0.16, 0.2, 2);
    A(m, 'ouvriers', peloton(6), trajet([[0, 0.8], [0, 0.4], [0, -0.1]], 0.02, 0)); m.parts[m.parts.length - 1].geo = geoDe(g => { for (let k = 0; k < 6; k++) { const x = (k % 3) * 0.022 - 0.022, z = (k / 3 | 0) * 0.026; g.box(0.011, 0.03, 0.008, [0x7a6a4a, 0x5a6a7a, 0x8a6a8a][k % 3], { x, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); } });
    A(m, 'directeur', perso(NOIR, NOIR), trajet([[0, -0.2], [0.1, 0.1], [-0.1, 0.2]], 0.012, 0)); A(m, 'chariot', charrette(0x5a7a9a), trajet([[0, 0.9], [0, 0.4], [0.16, 0.14], [0, -0.06], [-0.16, 0.14], [0, 0.4]], 0.04, 0, { loop: true })); A(m, 'porteur', docker(), trajet([[-0.14, 0.02], [0.14, 0.06]], 0.016, 0));
    A(m, 'cloche', geoDe(g => g.cyl(0.008, 0.018, 0.024, 6, OR, { y: -0.03 })), balance(0, 0.34, -0.34, 0.5, 2.6)); drapeau(m, 0, 0.32, -0.34, undefined, 0.1); arbre(m, 0.64, 0.5, 0.9); arbre(m, -0.64, 0.5, 0.9);
    return m;
  },
  filature(rng, v) {
    const m = M(), toit = rng.pick(ARDOISE); m.body.box(0.14, 0.006, 1.5, EAU, { x: -0.56, y: 0.004 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.47 }); const F = usineE(m, rng, 0.0, -0.16, 0, 0.7, 0.26, 0.34, { etages: 4, toit, forme: 'pignon' });
    A(m, 'roue', roueAubes(0.14), { pivot: [-0.42, 0.1, -0.16], axis: 'x', speed: 0.9 }); m.body.box(0.1, 0.02, 0.02, BOIS, { x: -0.38, y: 0.1, z: -0.16 }); m.emitters.push({ x: -0.44, y: 0.02, z: -0.16, type: 'steam', rate: 0.4 });
    F.b(0.1, 0.4, 0.1, 0xa8553c, 0.3, 0.16).tronc(0.12, 0.12, 0.06, 0.2, toit, 0.3, 0.16, 0.4).b(0.02, 0.02, 0.1, BOIS, 0.3, 0.24, 0.36); A(m, 'ballot', geoDe(g => { g.box(0.04, 0.035, 0.04, BLANC, { y: -0.035 }); g.box(0.002, 0.3, 0.002, 0x6a5a4a); }), monte(0.3, 0.14, 0.06, 0.34, 0.5)); // tour d'escalier, palan
    cheminee(m, 0.5, -0.36, 0.5, 0xa0583e, 'dark', 1.6); for (let k = 0; k < 8; k++) m.body.box(0.05, 0.04, 0.04, k % 3 ? BLANC : 0xd8c9a0, { x: -0.2 + (k % 4) * 0.056, y: k > 3 ? 0.04 : 0, z: 0.22 }); caisses(m, 0.46, 0.2, 3); lanterne(m, 0.14, 0.14); lanterne(m, -0.3, 0.3);
    for (let k = 0; k < 4; k++) logis(cadre(m, -0.3 + k * 0.2, 0.52), rng, 0.16, 0.11, 0.07, { forme: 'pignon', toit: rng.pick(TUILE), mur: 0xb7634a, volet: null, etages: 1, cols: 2, cheminees: 1, fumee: k === 1 ? 0.3 : 0 });                                               // rangée de maisons ouvrières
    A(m, 'ouvrieres', geoDe(g => { for (let k = 0; k < 5; k++) { const x = (k % 3) * 0.024 - 0.024, z = (k / 3 | 0) * 0.028; g.cone(0.011, 0.024, 6, [0x7a6a8a, 0x8a6a4a, 0x5a6a7a][k % 3], { x, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.034, z }, 0); g.ball(0.006, BLANC, { x, y: 0.04, z, sy: 0.6 }, 0); } }), trajet([[0.0, 0.42], [0.0, 0.0]], 0.016, 0));
    A(m, 'contremaitre', perso(NOIR, NOIR), trajet([[0.1, 0.0], [0.3, 0.1]], 0.01, 0)); A(m, 'chariot', charrette(BLANC), trajet([[0.85, 0.34], [0.2, 0.34], [-0.2, 0.36]], 0.03, 0, { flip: false })); A(m, 'enfant', enfant(0x7a6a4a), trajet([[-0.2, 0.42], [0.3, 0.42]], 0.04, 0));
    A(m, 'cloche', geoDe(g => g.cyl(0.006, 0.014, 0.02, 6, OR, { y: -0.02 })), balance(0.3, 0.44, 0.0, 0.5, 3));
    return m;
  },
  usine(rng, v) {
    const m = M(), toit = rng.pick(ARDOISE); for (let k = 0; k < 3; k++) usineE(m, rng, -0.16, -0.36 + k * 0.2, 0, 0.56, 0.2, 0.16, { etages: 2, toit, forme: 'pignon' });                                                                                                              // trois nefs
    usineE(m, rng, 0.36, -0.3, 0, 0.26, 0.2, 0.2, { etages: 2, toit }); cheminee(m, 0.36, -0.14, 0.62 + (v % 2) * 0.1, 0xa0583e, 'dark', 3.5); m.body.cyl(0.07, 0.07, 0.2, 10, 0x4a4654, { x: 0.52, y: 0.05, z: -0.06, rx: Math.PI / 2 }); m.emitters.push({ x: 0.52, y: 0.14, z: 0.04, type: 'steam', rate: 1.5 }); // chaudière
    A(m, 'volant', geoDe(g => { g.add(new THREE.TorusGeometry(0.07, 0.01, 5, 16), FER); for (let k = 0; k < 3; k++) g.box(0.14, 0.008, 0.008, FER, { rz: k * Math.PI / 3 }); }), { pivot: [0.36, 0.1, 0.02], axis: 'z', speed: 2.2 }); m.body.box(0.04, 0.1, 0.02, FER, { x: 0.36, z: 0.0 });
    A(m, 'bielle', geoDe(g => g.box(0.16, 0.012, 0.012, 0xb8bcc6)), (t, o) => o.makeRotationZ(Math.sin(t * 2.2) * 0.2).setPosition(0.44 + Math.cos(t * 2.2) * 0.03, 0.1, 0.03)); A(m, 'regulateur', geoDe(g => { for (const s of [-1, 1]) g.ball(0.012, OR, { x: s * 0.03, y: -0.01 }, 0); g.box(0.06, 0.004, 0.004, FER); }), { pivot: [0.5, 0.24, -0.3], speed: 5 });
    for (const [x, z] of [[0.4, 0.3], [0.54, 0.42]]) m.body.cone(0.09, 0.07, 7, 0x2a2730, { x, z }); caisses(m, -0.3, 0.3, 4); tonneaux(m, 0.1, 0.3, 3); for (let k = 0; k < 5; k++) m.body.box(0.004, 0.12, 0.004, FER, { x: -0.5 + k * 0.02, z: 0.3, rz: 0.1 }); lanterne(m, 0.0, 0.26); lanterne(m, 0.26, 0.5);
    m.body.box(0.3, 0.008, 0.008, FER, { x: 0.0, y: 0.006, z: 0.44 }); m.body.box(0.3, 0.008, 0.008, FER, { x: 0.0, y: 0.006, z: 0.48 }); A(m, 'wagonnet', geoDe(g => { g.box(0.06, 0.03, 0.05, 0x3d3a44, { y: 0.014 }); g.box(0.05, 0.016, 0.04, 0x2a2730, { y: 0.042 }); }), (t, o) => o.makeTranslation(Math.sin(t * 0.4) * 0.12, 0, 0.46));
    A(m, 'ouvriers', geoDe(g => { for (let k = 0; k < 6; k++) { const x = (k % 3) * 0.022 - 0.022, z = (k / 3 | 0) * 0.026; g.box(0.011, 0.03, 0.008, [0x5a6a7a, 0x4a4654, 0x6a5a4a][k % 3], { x, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); g.box(0.014, 0.004, 0.01, 0x4a4654, { x, y: 0.042, z }); } }), trajet([[-0.85, 0.6], [-0.2, 0.56], [-0.16, 0.26]], 0.018, 0));
    A(m, 'tombereau', charrette(0x2a2730), trajet([[0.85, 0.3], [0.5, 0.26]], 0.02, 0, { flip: false })); A(m, 'ingenieur', perso(NOIR, NOIR), trajet([[0.3, 0.1], [0.5, 0.14]], 0.01, 0)); A(m, 'sifflet', geoDe(g => g.cone(0.016, 0.06, 5, BLANC)), (t, o) => (t % 9 < 1 ? o.makeScale(1, 1 + (t % 9), 1).setPosition(0.36, 0.2, -0.3) : o.makeScale(0, 0, 0)));
    return m;
  },

  // ── Militaire
  caserne(rng, v) {
    const m = M(), mur = rng.pick(MURS), toit = rng.pick(ARDOISE); pave(m, 0.6, 0.5, 0, 0.12, 0, 0xc4b9a0); const top = logis(cadre(m, 0, -0.36), rng, 0.76, 0.18, 0.2, { mur, toit, volet: null, cheminees: 4, fumee: 0.3, porte: false, cols: 10, etages: 3 });
    for (const s of [-1, 1]) logis(cadre(m, s * 0.42, 0.04, Math.PI / 2 * s), rng, 0.56, 0.15, 0.17, { mur, toit, volet: null, cheminees: 2, porte: false, cols: 7, etages: 2 }); cadre(m, 0, -0.36).b(0.08, 0.1, 0.19, NOIR).b(0.1, 0.012, 0.2, BLANC, 0, 0, 0.1);
    for (const x of [-0.12, 0.12]) { m.body.box(0.05, 0.08, 0.05, BLANC, { x, z: 0.42 }); for (let k = 0; k < 4; k++) m.body.box(0.052, 0.01, 0.052, k % 2 ? ROUGE : BLEU, { x, y: 0.01 + k * 0.02, z: 0.42 }); m.body.cone(0.04, 0.03, 4, toit, { x, y: 0.08, z: 0.42, ry: 0.785 }); } grille(m, -0.34, 0.4, -0.16, 0.4, 0.06); grille(m, 0.16, 0.4, 0.34, 0.4, 0.06);
    A(m, 'peloton', peloton(6), trajet([[-0.2, 0.26], [0.2, 0.26], [0.2, -0.06], [-0.2, -0.06]], 0.022, 0, { loop: true })); A(m, 'peloton2', peloton(6), trajet([[0.2, -0.06], [-0.2, -0.06], [-0.2, 0.26], [0.2, 0.26]], 0.022, 0, { loop: true })); A(m, 'officier', cavalier(BLEU), trajet([[0, 0.3], [0, 0.0]], 0.02, 0));
    A(m, 'sentinelle', soldat(), trajet([[-0.12, 0.48], [-0.12, 0.54]], 0.006, 0)); A(m, 'sentinelle2', soldat(), trajet([[0.12, 0.54], [0.12, 0.48]], 0.006, 0)); A(m, 'tambour', geoDe(g => { g.box(0.011, 0.03, 0.008, BLEU); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); g.box(0.012, 0.014, 0.008, NOIR, { y: 0.042 }); g.cyl(0.01, 0.01, 0.012, 8, ROUGE, { y: 0.014, z: 0.012 }); }), trajet([[-0.26, 0.1], [0.26, 0.1]], 0.012, 0));
    for (let k = 0; k < 2; k++) { m.body.box(0.004, 0.06, 0.004, BRUN, { x: -0.3 + k * 0.6, z: 0.3 }); for (let q = 0; q < 3; q++) m.body.box(0.003, 0.06, 0.003, BRUN, { x: -0.3 + k * 0.6 + Math.cos(q * 2.1) * 0.012, z: 0.3 + Math.sin(q * 2.1) * 0.012, rx: 0.15 }); } lanterne(m, -0.2, 0.36, 0.18); lanterne(m, 0.2, 0.36, 0.18);
    drapeau(m, 0, top, -0.36, undefined, 0.12); drapeau(m, 0, 0, 0.1, undefined, 0.24); A(m, 'fourgon', charrette(0x4a5a4a), trajet([[0, 0.9], [0, 0.5]], 0.02, 0, { flip: false }));
    return m;
  },
  haras(rng, v) {
    const m = M(), toit = v % 2 ? rng.pick(TUILE) : rng.pick(ARDOISE), mur = rng.pick(MURS); m.body.hexp(0.84, 0.006, 0x9fb44a); const E = cadre(m, 0, -0.44); logis(E, rng, 0.76, 0.16, 0.12, { mur, toit, forme: 'pignon', fen: false, porte: false, cheminees: 0 });
    for (let k = 0; k < 7; k++) { E.b(0.06, 0.08, 0.008, BRUN, -0.3 + k * 0.1, 0.082); E.b(0.06, 0.004, 0.01, BLANC, -0.3 + k * 0.1, 0.084, 0.045); } E.b(0.1, 0.1, 0.1, mur, 0, 0, 0.12).tronc(0.12, 0.12, 0.08, 0.05, toit, 0, 0, 0.22); A(m, 'girouette', geoDe(g => { g.box(0.04, 0.02, 0.003, OR, { x: 0.01 }); }), { pivot: [0, 0.32, -0.44], speed: 'wind' }); // écuries, lanternon
    logis(cadre(m, 0.5, -0.14, -Math.PI / 2), rng, 0.3, 0.16, 0.13, { mur, toit, cheminees: 1, fumee: 0.3, cols: 4 }); m.body.cyl(0.26, 0.26, 0.006, 16, 0xd9c9a0, { x: -0.16, z: 0.2 }); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; m.body.box(0.006, 0.04, 0.006, BLANC, { x: -0.16 + Math.cos(a) * 0.27, z: 0.2 + Math.sin(a) * 0.27 }); m.body.box(0.11, 0.004, 0.004, BLANC, { x: -0.16 + Math.cos(a + 0.2) * 0.27, y: 0.03, z: 0.2 + Math.sin(a + 0.2) * 0.27, ry: -a - 0.2 - Math.PI / 2 }); } // manège
    A(m, 'longe', geoDe(g => { g.box(0.016, 0.022, 0.05, 0x5b3a1e, { x: 0.18, y: 0.016 }); g.box(0.012, 0.016, 0.016, 0x5b3a1e, { x: 0.18, y: 0.034, z: 0.03 }); g.box(0.18, 0.002, 0.002, BRUN, { x: 0.09, y: 0.03 }); g.box(0.011, 0.03, 0.008, 0x8a6a4a); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); }), { pivot: [-0.16, 0, 0.2], speed: -0.8 });   // cheval à la longe
    enclos(m, 0.44, 0.36, 0.3, 0.3, BLANC); A(m, 'chevaux', troupeau(0x8a5a3a, 0x5b3a1e, 3, 1.4), trajet([[0.36, 0.3], [0.5, 0.4], [0.4, 0.44]], 0.008, 0, { loop: true })); A(m, 'poulain', bete(0xb08050, 0x8a5a3a, 0.9), trajet([[0.5, 0.28], [0.36, 0.42], [0.52, 0.44]], 0.02, 0, { loop: true }));
    A(m, 'cavalier', cavalier(ROUGE), trajet(tour6(0.72), 0.06, 0, { loop: true })); A(m, 'palefrenier', perso(0x8a6a4a, 0x5b3a1e), trajet([[-0.3, -0.32], [0.3, -0.32]], 0.014, 0)); for (let k = 0; k < 3; k++) m.body.cyl(0.03, 0.03, 0.05, 8, 0xe2c25a, { x: 0.16 + k * 0.06, y: 0.03, z: -0.26, rz: Math.PI / 2 });
    m.body.box(0.16, 0.03, 0.04, PIERRE, { x: -0.5, z: -0.24 }); m.body.box(0.14, 0.004, 0.03, EAU, { x: -0.5, y: 0.028, z: -0.24 }); for (const [x, z] of [[-0.16, 0.1], [-0.06, 0.24]]) { m.body.box(0.06, 0.02, 0.004, BLANC, { x, y: 0.016, z }); m.body.box(0.06, 0.004, 0.004, ROUGE, { x, y: 0.026, z }); } arbre(m, -0.62, 0.5, 1.1); drapeau(m, 0.5, 0.2, -0.14, undefined, 0.06);
    return m;
  },
  arsenal(rng, v) {
    const m = M(), mur = rng.pick([0xddd3bc, 0xd8cdb4]), toit = rng.pick(ARDOISE); pave(m, 0.9, 0.5, 0, 0.2, 0, 0xc4b9a0); const top = logis(cadre(m, 0, -0.34), rng, 0.8, 0.24, 0.18, { mur, toit, volet: null, cheminees: 2, porte: false, cols: 9, forme: 'croupe' });
    const F = cadre(m, 0, -0.34); for (let k = 0; k < 5; k++) F.b(0.09, 0.09, 0.008, NOIR, -0.3 + k * 0.15, 0.122); F.b(0.2, 0.05, 0.02, mur, 0, 0.13, 0.18).toit(0.22, 0.03, 0.04, BLANC, 0, 0.13, 0.23);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 5 + (v % 2); k++) { m.body.cyl(0.01, 0.013, 0.1, 6, 0x4a5a4a, { x: -0.36 + k * 0.07, y: 0.024, z: 0.0 + r * 0.16, rx: Math.PI / 2 }); m.body.box(0.03, 0.012, 0.05, BOIS, { x: -0.36 + k * 0.07, y: 0.008, z: -0.02 + r * 0.16 }); for (const s of [-1, 1]) m.body.cyl(0.018, 0.018, 0.004, 8, BRUN, { x: -0.36 + k * 0.07 + s * 0.02, y: 0.018, z: -0.01 + r * 0.16, rz: Math.PI / 2 }); } // parc d'artillerie
    for (const [x, z] of [[0.24, 0.02], [0.36, 0.02], [0.3, 0.14]]) for (let k = 0; k < 10; k++) { const l = k < 6 ? 0 : k < 9 ? 1 : 2, i = l === 0 ? k : l === 1 ? k - 6 : 0; m.body.ball(0.014, 0x3d3a44, { x: x + ((i % 3) - 1) * 0.026 * (l ? 0.6 : 1), y: 0.014 + l * 0.022, z: z + ((i / 3 | 0) - 0.5) * 0.026 * (l ? 0 : 1) }, 0); } // pyramides de boulets
    m.body.cyl(0.07, 0.08, 0.1, 10, mur, { x: 0.56, z: 0.4 }); m.body.cone(0.09, 0.08, 10, toit, { x: 0.56, y: 0.1, z: 0.4 }); m.body.box(0.02, 0.02, 0.004, ROUGE, { x: 0.56, y: 0.05, z: 0.48 }); tonneaux(m, 0.44, 0.34, 4); caisses(m, -0.56, 0.36, 4);                                         // poudrière
    A(m, 'piece', canon(), trajet([[0, 0.9], [0, 0.4], [0.2, 0.3]], 0.02, 0, { flip: false })); A(m, 'artilleurs', peloton(4), trajet([[-0.4, 0.3], [0.2, 0.3]], 0.016, 0)); A(m, 'sentinelle', soldat(), trajet([[0.46, 0.44], [0.5, 0.56]], 0.006, 0)); A(m, 'officier', perso(BLEU, NOIR, BLANC), trajet([[0, -0.18], [0.2, 0.1]], 0.012, 0));
    A(m, 'ecouvillon', outil(0xd8c9a0), frappe(-0.36, 0.03, 0.08, 1.6)); A(m, 'fourgon', charrette(0x4a5a4a), trajet([[-0.85, 0.5], [-0.3, 0.44], [0.3, 0.46]], 0.03, 0, { flip: false })); lanterne(m, -0.5, 0.1, 0.18); lanterne(m, 0.5, 0.1, 0.18); drapeau(m, 0, top, -0.34, undefined, 0.12);
    return m;
  },
  tour(rng, v) {
    const m = M(), h = 0.46 + (v % 2) * 0.1, c = [0xcfc4ac, 0xd8cdb4, 0xc4b9a0][v % 3]; for (let k = 0; k < 6; k++) m.body.add(new THREE.DodecahedronGeometry(0.1), 0x9d978f, { x: Math.cos(k) * 0.24, y: 0.01, z: Math.sin(k) * 0.24, sy: 0.5 });
    if (v % 3 === 2) m.body.box(0.24, h, 0.24, c, {}); else m.body.add(new THREE.CylinderGeometry(0.12, 0.15, h, 10).translate(0, h / 2, 0), c, {}); m.body.cyl(0.17, 0.14, 0.04, v % 3 === 2 ? 4 : 10, c, { y: h, ry: 0.785 }); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; m.body.box(0.04, 0.04, 0.03, c, { x: Math.cos(a) * 0.15, y: h + 0.04, z: Math.sin(a) * 0.15, ry: -a }); } // créneaux
    for (const y of [0.14, 0.3]) m.body.box(0.012, 0.05, 0.01, NOIR, { y, z: 0.15 - y * 0.06 }); m.body.box(0.04, 0.07, 0.01, BRUN, { z: 0.152 }); m.win.box(0.03, 0.03, 0.03, 0xffb060, { y: h + 0.05 }); m.body.box(0.006, 0.05, 0.006, FER, { y: h + 0.04 });                                              // meurtrières, fanal
    A(m, 'guetteur', soldat(), (t, o) => o.makeRotationY(t * 0.3).setPosition(Math.sin(t * 0.3) * 0.08, h + 0.04, Math.cos(t * 0.3) * 0.08)); A(m, 'longue-vue', geoDe(g => g.cyl(0.004, 0.006, 0.05, 5, OR, { rx: Math.PI / 2, z: 0.03 })), (t, o) => o.makeRotationY(t * 0.3).setPosition(Math.sin(t * 0.3) * 0.1, h + 0.075, Math.cos(t * 0.3) * 0.1));
    logis(cadre(m, 0.4, -0.2, -0.4), rng, 0.2, 0.14, 0.08, { forme: 'pignon', toit: rng.pick(ARDOISE), mur: c, volet: BRUN, etages: 1, cols: 2, cheminees: 1, fumee: 0.3 }); for (let k = 0; k < 3; k++) m.body.cone(0.05, 0.07, 6, 0xe8e2d0, { x: -0.4 + k * 0.14, z: 0.4 + (k % 2) * 0.06 });               // corps de garde, tentes
    m.body.cyl(0.03, 0.03, 0.008, 8, 0x4a4654, { x: -0.1, z: 0.4 }); m.emitters.push({ x: -0.1, y: 0.03, z: 0.4, type: 'smoke', rate: 0.6 }); m.neon.cone(0.012, 0.026, 5, 0xffa040, { x: -0.1, y: 0.01, z: 0.4 });
    A(m, 'piece', canon(), (t, o) => o.makeRotationY(-0.6).setPosition(0.3 - Math.max(0, Math.sin(t * 0.7 + 1)) ** 8 * 0.03, 0, 0.36)); A(m, 'patrouille', peloton(4), trajet(tour6(0.56), 0.02, 0, { loop: true })); A(m, 'estafette', cavalier(BLEU), trajet([[0.85, 0.2], [0.3, 0.1], [0.06, 0.2]], 0.06, 0));
    A(m, 'corbeaux', oiseaux(0x2a2730, 0.2), { pivot: [0, h + 0.2, 0], speed: 0.8 }); drapeau(m, 0, h + 0.08, 0, undefined, 0.14); m.height = h + 0.3;
    return m;
  },
  ecole_militaire(rng, v) {
    const m = M(), mur = rng.pick([0xefe7d6, 0xe9e0ca]), toit = rng.pick(ARDOISE), F = cadre(m, 0, -0.36); m.body.box(0.8, 0.006, 0.6, 0xc4b9a0, { z: 0.18 }); const top = logis(F, rng, 0.8, 0.2, 0.2, { mur, toit, volet: null, cheminees: 4, porte: false, cols: 10, etages: 3 });
    F.b(0.24, 0.26, 0.24, mur).b(0.25, 0.012, 0.25, BLANC, 0, 0, 0.26); m.body.add(new THREE.SphereGeometry(0.13, 4, 4, Math.PI / 4, Math.PI * 2, 0, Math.PI / 2), toit, { y: 0.27, z: -0.36, sy: 1.1 }); F.b(0.26, 0.02, 0.07, PIERRE, 0, 0.14); colonnade(F, 4, 0.2, 0.2, 0, 0.15, 0.02); fronton(F, 0.24, 0.06, 0, 0.15, 0.234); // dôme carré, portique
    for (const s of [-1, 1]) logis(cadre(m, s * 0.44, 0.0, Math.PI / 2 * s), rng, 0.5, 0.15, 0.16, { mur, toit, volet: null, cheminees: 1, porte: false, cols: 6 });
    A(m, 'cadets', peloton(9), trajet([[-0.24, 0.36], [0.24, 0.36], [0.24, 0.0], [-0.24, 0.0]], 0.022, 0, { loop: true })); m.parts[m.parts.length - 1].geo = geoDe(g => { for (let k = 0; k < 9; k++) { const x = (k % 3) * 0.022 - 0.022, z = (k / 3 | 0) * 0.026; g.box(0.011, 0.013, 0.008, BLANC, { x, z }); g.box(0.013, 0.018, 0.009, BLEU, { x, y: 0.013, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); g.box(0.012, 0.014, 0.008, NOIR, { x, y: 0.042, z }); } });
    A(m, 'instructeur', cavalier(BLEU), trajet([[0, 0.3], [0, 0.06]], 0.016, 0)); A(m, 'escrime', geoDe(g => { for (const s of [-1, 1]) { g.box(0.011, 0.03, 0.008, BLANC, { x: s * 0.02 }); g.ball(0.007, 0xf0c8a0, { x: s * 0.02, y: 0.037 }, 0); g.box(0.022, 0.002, 0.002, 0xb8bcc6, { x: s * 0.006, y: 0.026 }); } }), (t, o) => o.makeTranslation(-0.26 + Math.sin(t * 3) * 0.02, 0.006, 0.5));
    A(m, 'piece', canon(), (t, o) => o.makeRotationY(0.3).setPosition(0.3, 0.006, 0.5 - Math.max(0, Math.sin(t * 0.6)) ** 8 * 0.03)); m.emitters.push({ x: 0.32, y: 0.03, z: 0.56, type: 'smoke', rate: 0.2 }); for (let k = 0; k < 3; k++) m.body.cyl(0.03, 0.03, 0.004, 8, k % 2 ? ROUGE : BLANC, { x: 0.3 + k * 0.0, y: 0.05, z: 0.76, rx: Math.PI / 2, s: 1 - k * 0.3 });
    grille(m, -0.4, 0.5, -0.1, 0.5, 0.05); grille(m, 0.1, 0.5, 0.4, 0.5, 0.05); lanterne(m, -0.14, 0.5, 0.18); lanterne(m, 0.14, 0.5, 0.18); A(m, 'tambour', soldat(), trajet([[-0.3, 0.2], [0.3, 0.2]], 0.012, 0)); drapeau(m, 0, 0.42, -0.36, undefined, 0.1); drapeau(m, 0, 0, 0.18, undefined, 0.26);
    return m;
  },
  remparts(rng, v) {
    const m = M(), R = 0.6, P = []; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 - Math.PI / 2; P.push([Math.cos(a) * R, Math.sin(a) * R, Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), a]); }
    P.forEach((p, k) => { const q = P[(k + 1) % 5], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if (k === 1) { rempart(m, p[0], p[1], p[0] + (mx - p[0]) * 0.7, p[1] + (mz - p[1]) * 0.7); rempart(m, q[0], q[1], q[0] + (mx - q[0]) * 0.7, q[1] + (mz - q[1]) * 0.7); } else rempart(m, p[0], p[1], q[0], q[1]);            // courtines, porte
      for (const s of [-0.5, 0.5]) rempart(m, p[2], p[3], p[0] + Math.cos(p[4] + s * 2.2) * 0.14, p[1] + Math.sin(p[4] + s * 2.2) * 0.14, 0.12); m.body.cyl(0.03, 0.03, 0.06, 6, 0xcfc4ac, { x: p[2], y: 0.1, z: p[3] }); m.body.cone(0.04, 0.04, 6, ARDOISE[0], { x: p[2], y: 0.16, z: p[3] }); });        // bastions en pointe, échauguettes
    for (let k = 0; k < 5; k++) { const a = P[k][4]; A(m, 'canon' + k, canon(), (t, o) => o.makeRotationY(-a + Math.PI / 2).setPosition(Math.cos(a) * (R + 0.06 - Math.max(0, Math.sin(t * 0.5 + k * 1.3)) ** 10 * 0.02), 0.125, Math.sin(a) * (R + 0.06))); }
    const q = cadre(m, (P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2, -Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0])); q.b(0.16, 0.16, 0.1, 0xcfc4ac).b(0.07, 0.09, 0.11, NOIR).toit(0.18, 0.12, 0.04, ARDOISE[1], 0, 0, 0.16);                                                                        // porte fortifiée
    logis(cadre(m, 0, -0.1), rng, 0.4, 0.16, 0.12, { mur: 0xddd3bc, toit: rng.pick(ARDOISE), volet: null, cheminees: 2, fumee: 0.3, cols: 5 }); m.body.cyl(0.06, 0.07, 0.08, 10, 0xddd3bc, { x: -0.26, z: 0.2 }); m.body.cone(0.08, 0.07, 10, ARDOISE[0], { x: -0.26, y: 0.08, z: 0.2 }); puitsP(m, 0.22, 0.2);
    A(m, 'ronde', peloton(4), trajet(tour6(0.36), 0.02, 0, { loop: true })); A(m, 'sentinelle', soldat(), trajet([[P[0][0], P[0][1]], [P[4][0], P[4][1]]].map(([x, z]) => [x * 0.96, z * 0.96]), 0.012, 0.118)); A(m, 'sentinelle2', soldat(), trajet([[P[3][0], P[3][1]], [P[2][0], P[2][1]]].map(([x, z]) => [x * 0.96, z * 0.96]), 0.012, 0.118));
    A(m, 'officier', cavalier(BLEU), trajet([[0, 0.06], [0.2, 0.34], [-0.1, 0.36]], 0.02, 0)); tonneaux(m, -0.1, 0.2, 3); for (let k = 0; k < 6; k++) m.body.ball(0.012, 0x3d3a44, { x: 0.06 + (k % 3) * 0.024, y: 0.012 + (k > 2 ? 0.018 : 0), z: 0.3 }, 0); drapeau(m, 0, 0.2, -0.1, undefined, 0.14); m.emitters.push({ x: P[0][2] * 0.8, y: 0.16, z: P[0][3] * 0.8, type: 'smoke', rate: 0.15 });
    return m;
  },
  citadelle(rng, v, couleur) {
    const m = M(), R = 0.5, c = 0xcfc4ac; m.body.hexp(0.84, 0.01, 0x7a9a8a); m.body.cyl(0.76, 0.76, 0.012, 5, 0x9fb44a, { ry: Math.PI / 2 });                                                                                                                                                              // douves, glacis
    const P = []; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + Math.PI / 2; P.push([Math.cos(a) * R, Math.sin(a) * R, Math.cos(a) * (R + 0.22), Math.sin(a) * (R + 0.22), a]); }
    P.forEach((p, k) => { const q = P[(k + 1) % 5]; rempart(m, p[0], p[1], q[0], q[1], 0.14, c); for (const s of [-0.5, 0.5]) rempart(m, p[2], p[3], p[0] + Math.cos(p[4] + s * 2.2) * 0.16, p[1] + Math.sin(p[4] + s * 2.2) * 0.16, 0.16, c); m.body.cyl(0.03, 0.03, 0.06, 6, c, { x: p[2], y: 0.14, z: p[3] }); m.body.cone(0.04, 0.04, 6, ARDOISE[0], { x: p[2], y: 0.2, z: p[3] });
      A(m, 'canon' + k, canon(), (t, o) => o.makeRotationY(-p[4] + Math.PI / 2).setPosition(Math.cos(p[4]) * (R + 0.08 - Math.max(0, Math.sin(t * 0.4 + k * 1.3)) ** 10 * 0.02), 0.165, Math.sin(p[4]) * (R + 0.08))); });
    const G = cadre(m, 0, R * 0.81 + 0.0); G.b(0.16, 0.2, 0.12, c).b(0.07, 0.1, 0.13, NOIR).toit(0.18, 0.14, 0.04, ARDOISE[1], 0, 0, 0.2); m.body.box(0.07, 0.012, 0.24, BOIS, { y: 0.012, z: R * 0.81 + 0.16 });                                                                                              // porte et pont-levis
    const top = logis(cadre(m, 0, -0.16), rng, 0.46, 0.16, 0.16, { mur: 0xddd3bc, toit: rng.pick(ARDOISE), volet: null, cheminees: 3, fumee: 0.3, cols: 6, porte: false }); for (const s of [-1, 1]) logis(cadre(m, s * 0.24, 0.06, Math.PI / 2 * s), rng, 0.26, 0.12, 0.12, { mur: 0xddd3bc, toit: ARDOISE[0], volet: null, cheminees: 1, porte: false, cols: 3 });
    m.body.cyl(0.06, 0.07, 0.1, 10, 0xddd3bc, { z: 0.14 }); m.body.cone(0.08, 0.08, 10, ARDOISE[0], { y: 0.1, z: 0.14 }); m.body.box(0.3, 0.006, 0.2, 0xc4b9a0, { z: 0.02 });                                                                                                                                 // poudrière, place d'armes
    A(m, 'garnison', peloton(9), trajet([[-0.12, 0.3], [0.12, 0.3], [0.12, -0.02], [-0.12, -0.02]], 0.02, 0, { loop: true })); P.forEach((p, k) => { if (k % 2 === 0) A(m, 'sentinelle' + k, soldat(), trajet([[p[0], p[1]], [P[(k + 1) % 5][0], P[(k + 1) % 5][1]]].map(([x, z]) => [x * 0.94, z * 0.94]), 0.012, 0.158)); });
    A(m, 'gouverneur', cavalier(ROUGE), trajet([[0, 0.34], [0, 0.04]], 0.016, 0)); A(m, 'convoi', charrette(0x4a5a4a), trajet([[0, 0.95], [0, 0.6], [0, 0.36]], 0.02, 0.012, { flip: false })); A(m, 'corbeaux', oiseaux(0x2a2730, 0.3), { pivot: [0, 0.5, 0], speed: 0.6 });
    drapeau(m, 0, top, -0.16, couleur, 0.16); for (const k of [1, 3]) drapeau(m, P[k][2] * 0.92, 0.16, P[k][3] * 0.92, couleur, 0.1); m.emitters.push({ x: P[2][2] * 0.8, y: 0.2, z: P[2][3] * 0.8, type: 'smoke', rate: 0.15 });
    return m;
  },
});


// ─────────────────────────────────────────────────────────────
//  Les dessins propres à 1700, 1750 et 1816 : l'habitat, l'hôtel de ville, le palais, l'usine… ne sont pas ceux de 1789 recolorés.
// ─────────────────────────────────────────────────────────────
/** Une rangée de maisons mitoyennes le long d'une rue (n maisons de largeur w, pignon ou gouttereau sur rue). */
function rangee(m, rng, x, z, ry, n, f) { for (let i = 0; i < n; i++) { const o = rot((i - (n - 1) / 2) * f.w, 0, ry); f.maison(cadre(m, x + o.x, z + o.z, ry), i); } }
const train = (c = 0x2a3a2e) => geoDe(g => { g.cyl(0.022, 0.022, 0.09, 8, c, { y: 0.034, z: 0.04, rx: Math.PI / 2 }); g.box(0.04, 0.04, 0.04, c, { y: 0.012, z: -0.02 }); g.box(0.044, 0.006, 0.05, 0x8a2a2a, { y: 0.052, z: -0.02 }); g.cyl(0.008, 0.006, 0.03, 6, NOIR, { y: 0.056, z: 0.07 }); g.cyl(0.006, 0.006, 0.012, 6, OR, { y: 0.056, z: 0.03 });
  for (const s of [-1, 1]) for (const z of [-0.02, 0.03, 0.07]) g.cyl(0.012, 0.012, 0.004, 8, 0x8a2a2a, { x: s * 0.022, y: 0.012, z, rz: Math.PI / 2 }); for (let k = 1; k <= 3; k++) { g.box(0.04, 0.03, 0.07, [0x6a4a30, 0x3a5a7a, 0x8a2a2a][k - 1], { y: 0.016, z: -0.02 - k * 0.085 }); g.box(0.042, 0.004, 0.072, NOIR, { y: 0.046, z: -0.02 - k * 0.085 }); for (const s of [-1, 1]) for (const dz of [-0.02, 0.02]) g.cyl(0.01, 0.01, 0.004, 8, NOIR, { x: s * 0.022, y: 0.01, z: -0.02 - k * 0.085 + dz, rz: Math.PI / 2 }); } });
const PROPRES = {
  ancien: {
    maison(rng, v) { // 1700 : deux rangs de hautes maisons à pans de bois, pignon sur rue, étages en encorbellement, enseignes
      const m = M(), mk = { w: 0.15, maison: (F, i) => { const h = 0.14 + rng() * 0.08, d = 0.2; logis(F, rng, 0.14, d, h, { forme: 'pignon', colombage: true, toit: rng.pick(TUILE), mur: rng.pick(MURS), volet: rng.pick(VOLETS), cols: 2, cheminees: i % 2, fumee: i === 1 ? 0.4 : 0, porteX: -0.03 }); F.b(0.15, 0.008, d + 0.03, BRUN, 0, 0, h * 0.5).b(0.15, h * 0.5, 0.012, MURS[2], 0, d / 2 + 0.012, h * 0.5); if (i % 2) { F.b(0.004, 0.004, 0.05, FER, 0.04, d / 2 + 0.03, h * 0.45).b(0.03, 0.026, 0.004, [OR, ROUGE, 0x3a6a4a][i % 3], 0.04, d / 2 + 0.05, h * 0.45 - 0.03); } } };
      rangee(m, rng, 0, -0.26, 0, 5 + (v % 2), mk); rangee(m, rng, 0, 0.3, Math.PI, 4 + (v % 2), mk); m.body.box(0.9, 0.006, 0.16, PAVE, { z: 0.02 }); m.body.box(0.9, 0.004, 0.02, 0x8a7a5a, { y: 0.006, z: 0.02 });                                  // rue pavée et son ruisseau central
      puitsP(m, 0.56, 0.02); lanterne(m, -0.2, -0.08); lanterne(m, 0.2, 0.12); tonneaux(m, -0.56, 0.0, 3); m.body.box(0.06, 0.03, 0.03, BOIS, { x: 0.3, z: -0.08 }); A(m, 'linge', linge(), balance(-0.3, 0.16, 0.02, 0.2, 2, 'x'));
      A(m, 'porteur-eau', perso(0x7a6a4a, BRUN), trajet([[0.5, 0.02], [-0.6, 0.02]], 0.02, 0.006)); A(m, 'bourgeoise', dame(0x8a3a4a), trajet([[-0.6, 0.06], [0.4, 0.06]], 0.016, 0.006)); A(m, 'cochon', bete(0xd8a8a0, 0xb88880, 0.8), trajet([[-0.3, -0.02], [0.3, 0.04]], 0.01, 0.006)); A(m, 'charrette', charrette(0xb08a5a), trajet([[-0.85, 0.02], [0.85, 0.02]], 0.035, 0.006, { flip: false }));
      A(m, 'enfants', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.008, 0.016, 0.006, [ROUGE, 0x6a8a4a, 0xc8a050][k], { x: k * 0.02 }); g.ball(0.0055, PEAU, { x: k * 0.02, y: 0.022 }, 0); } }), trajet([[0.1, 0.0], [0.4, 0.04], [0.2, 0.06]], 0.05, 0.006, { loop: true })); A(m, 'pigeons', oiseaux(0x8a8f99, 0.14), { pivot: [0, 0.36, 0], speed: 0.9 });
      return m; },
    immeuble(rng, v) { // 1700 : hautes maisons à pans de bois de cinq étages, penchées les unes sur les autres
      const m = M(); [[-0.3, -0.1, 0.1], [-0.06, -0.14, -0.05], [0.2, -0.1, 0.08], [0.0, 0.36, Math.PI]].forEach(([x, z, ry], i) => { const F = cadre(m, x, z, ry), h = 0.34 + rng() * 0.12; logis(F, rng, 0.22, 0.2, h, { forme: 'pignon', colombage: true, etages: 4, toit: rng.pick(TUILE), cols: 3, cheminees: 2, fumee: i === 0 ? 0.5 : 0, porteX: -0.05 });
        for (let e = 1; e < 4; e++) F.b(0.23 + e * 0.008, 0.008, 0.2 + e * 0.014, BRUN, 0, 0, e * h / 4); F.b(0.1, 0.006, 0.04, rng.pick(TUILE), 0.05, 0.12, 0.07, { rx: 0.3 }).b(0.09, 0.02, 0.03, BOIS, 0.05, 0.125, 0); });
      m.body.box(0.8, 0.006, 0.14, PAVE, { z: 0.14 }); lanterne(m, 0.4, 0.14); lanterne(m, -0.44, 0.14); tonneaux(m, 0.5, -0.3, 3); etal(m, 0.44, 0.4, -0.4, ROUGE); rue(m, 0.78, { charge: 0xb08a5a }); A(m, 'linge', linge(), balance(-0.14, 0.26, 0.14, 0.2, 2, 'x')); A(m, 'crieur', perso(ROUGE, NOIR), trajet([[-0.3, 0.14], [0.3, 0.14]], 0.02, 0.006)); A(m, 'pigeons', oiseaux(0x8a8f99, 0.18), { pivot: [0, 0.6, 0], speed: 0.8 });
      return m; },
    hotel(rng, v) { // 1700 : la maison commune — halle de pierre à arcades, étage à pans de bois, haut toit, beffroi à hourd
      const m = M(), n = (v % 5) + 1, w = 0.38 + n * 0.04, F = cadre(m, 0, -0.14), toit = TUILE[v % 3]; pave(m, 1.0, 1.0, 0, 0, Math.PI / 4); F.b(w, 0.08, 0.26, PIERRE); arcades(F, Math.round(w / 0.09), w * 0.94, 0.045, 0, 0.132, 0.004); arcades(F, Math.round(w / 0.09), w * 0.94, 0.045, 0, -0.132, 0.004);
      logis(F, rng, w + 0.02, 0.28, 0.1 + n * 0.012, { forme: 'pignon', colombage: true, toit, y: 0.08, etages: n > 2 ? 2 : 1, porte: false, cheminees: 2, fumee: 0.3, cols: Math.round(w / 0.07) });
      const hb = 0.3 + n * 0.05; F.b(0.12, hb, 0.12, PIERRE, w / 2 - 0.02, -0.02).b(0.17, 0.05, 0.17, BRUN, w / 2 - 0.02, -0.02, hb).tronc(0.19, 0.19, 0.12 + n * 0.02, 0.02, toit, w / 2 - 0.02, -0.02, hb + 0.05).cyl(0.026, 0.026, 0.006, 10, BLANC, w / 2 - 0.02, 0.042, hb - 0.06);                  // beffroi
      A(m, 'cloche', geoDe(g => g.cyl(0.008, 0.018, 0.024, 6, OR, { y: -0.03 })), balance(w / 2 - 0.02, hb + 0.04, -0.16, 0.5, 2.6)); A(m, 'girouette', geoDe(g => { g.box(0.04, 0.02, 0.003, OR, { x: 0.012 }); }), { pivot: [w / 2 - 0.02, hb + 0.2 + n * 0.02, -0.16], speed: 'wind' });
      if (n >= 3) { m.body.box(0.006, 0.12, 0.006, BOIS, { x: -0.3, z: 0.3 }); m.body.box(0.08, 0.006, 0.006, BOIS, { x: -0.3, y: 0.1, z: 0.3 }); m.body.box(0.1, 0.03, 0.06, BOIS, { x: -0.3, z: 0.3 }); } if (n >= 4) puitsP(m, 0.3, 0.3); if (n >= 2) { etal(m, -0.1, 0.34, 0, ROUGE); etal(m, 0.1, 0.46, 0.3, 0x3a6a4a); } // pilori, puits, étals
      for (const s of [-1, 1]) { lanterne(m, s * 0.2, 0.1); arbre(m, s * 0.62, 0.4, 0.9); drapeau(m, s * (w / 2 - 0.06), 0.2 + n * 0.012, -0.0, undefined, 0.06); } A(m, 'echevin', perso(0x4a3a5a, NOIR), trajet([[0, 0.02], [0.1, 0.3], [0.36, 0.44]], 0.014, 0)); A(m, 'garde', perso(BLEU, NOIR), trajet([[-0.16, 0.04], [-0.16, 0.2]], 0.008, 0));
      A(m, 'marchande', dame(0xa85a4a), trajet([[-0.1, 0.4], [0.1, 0.52]], 0.01, 0)); rue(m, 0.76, {}); A(m, 'pigeons', oiseaux(), { pivot: [0, hb + 0.2, -0.14], speed: 0.8 });
      return m; },
    palais(rng, v) { // 1700 : le château — logis entre quatre tours rondes, douves en eau, pont, basse-cour
      const m = M(), mur = rng.pick(MURS), toit = ARDOISE[v % 3]; m.body.box(0.86, 0.006, 0.7, EAU, { z: -0.12 }); m.body.box(0.72, 0.04, 0.56, PIERRE, { z: -0.12 });                                                                                 // douves, terre-plein
      logis(cadre(m, 0, -0.3, 0, 0.04), rng, 0.5, 0.18, 0.2, { mur, toit, forme: 'pignon', cheminees: 3, fumee: 0.3, volet: null, porte: false, etages: 3 }); for (const s of [-1, 1]) logis(cadre(m, s * 0.26, -0.06, Math.PI / 2, 0.04), rng, 0.34, 0.14, 0.15, { mur, toit, forme: 'pignon', cheminees: 1, volet: null, porte: false });
      for (const [x, z] of [[-0.34, -0.38], [0.34, -0.38], [-0.34, 0.14], [0.34, 0.14]]) { m.body.cyl(0.07, 0.08, 0.3, 10, mur, { x, y: 0.0, z }); m.body.cyl(0.085, 0.07, 0.03, 10, mur, { x, y: 0.3, z }); m.body.cone(0.09, 0.16, 10, toit, { x, y: 0.33, z }); m.win.box(0.014, 0.03, 0.006, VITRE, { x, y: 0.2, z: z + 0.076 }); m.body.box(0.003, 0.03, 0.003, OR, { x, y: 0.49, z }); } // tours d'angle
      m.body.box(0.2, 0.2, 0.06, mur, { y: 0.04, z: 0.14 }); m.body.box(0.07, 0.1, 0.07, NOIR, { y: 0.04, z: 0.14 }); m.body.box(0.22, 0.012, 0.08, BLANC, { y: 0.24, z: 0.14 }); m.body.roof(0.22, 0.08, 0.05, toit, { y: 0.25, z: 0.14 }); m.body.box(0.07, 0.012, 0.18, BOIS, { y: 0.036, z: 0.26 });                    // châtelet, pont
      A(m, 'pont-levis', geoDe(g => g.box(0.07, 0.008, 0.1, BRUN, { z: 0.05 })), (t, o) => o.makeRotationX(-Math.max(0, Math.sin(t * 0.25)) * 1.2).setPosition(0, 0.05, 0.17)); for (const s of [-1, 1]) { m.body.box(0.2, 0.008, 0.16, 0x8fb63c, { x: s * 0.3, z: 0.54 }); haie(m, s * 0.2, 0.46, s * 0.4, 0.46, 0.02); arbre(m, s * 0.6, 0.6, 0.9); lanterne(m, s * 0.1, 0.4); }
      A(m, 'cygnes', geoDe(g => { for (let k = 0; k < 2; k++) { g.box(0.01, 0.008, 0.02, BLANC, { z: -k * 0.04 }); g.box(0.004, 0.014, 0.004, BLANC, { y: 0.006, z: -k * 0.04 + 0.01 }); } }), (t, o) => { const a = t * 0.2; return o.makeRotationY(-a).setPosition(Math.cos(a) * 0.4, 0.008, -0.12 + Math.sin(a) * 0.32); });
      A(m, 'garde', perso(BLEU, NOIR), trajet([[-0.06, 0.4], [0.06, 0.4]], 0.008, 0)); A(m, 'carrosse', carrosse(0x7a2a3a), trajet([[0, 0.9], [0, 0.4]], 0.03, 0, { flip: false })); A(m, 'seigneur', perso(0x8a3ab0, NOIR), trajet([[0, 0.0], [0.1, -0.1]], 0.008, 0.04)); A(m, 'corbeaux', oiseaux(0x2a2730, 0.3), { pivot: [0, 0.6, -0.12], speed: 0.6 });
      drapeau(m, 0, 0.33, -0.3, undefined, 0.1); m.height = 0.6; return m; },
    usine(rng, v) { // 1700 : pas de vapeur — un grand moulin à foulon sur son bief, trois roues à aubes, séchoirs
      const m = M(), toit = TUILE[v % 3]; m.body.box(0.16, 0.006, 1.5, EAU, { x: -0.44, y: 0.004 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.34 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.54 }); logis(cadre(m, 0.0, -0.1), rng, 0.6, 0.5, 0.2, { forme: 'pignon', toit, colombage: true, mur: MURS[1], etages: 2, cheminees: 1, fumee: 0.3, cols: 6 });
      for (const [i, z] of [-0.36, -0.12, 0.12].entries()) { A(m, 'roue' + i, roueAubes(0.1), { pivot: [-0.38, 0.08, z], axis: 'x', speed: 1 + i * 0.15 }); m.body.box(0.1, 0.014, 0.014, BOIS, { x: -0.34, y: 0.08, z }); } m.emitters.push({ x: -0.44, y: 0.02, z: -0.1, type: 'steam', rate: 0.5 });
      for (const [i, z] of [0.36, 0.48].entries()) { for (const x of [-0.2, 0.3]) m.body.box(0.006, 0.1, 0.006, BOIS, { x, z }); m.body.box(0.5, 0.004, 0.004, BOIS, { x: 0.05, y: 0.1, z }); A(m, 'drap' + i, geoDe(g => g.box(0.46, 0.08, 0.003, [0xb05a4a, 0x5a7a9a][i], { y: -0.04 })), balance(0.05, 0.1, z, 0.12, 1.6 + i * 0.3)); }
      A(m, 'maillet', outil(BOIS), frappe(0.4, 0.03, 0.1, 3)); sacs(m, 0.46, 0.2, 4); tonneaux(m, 0.5, -0.4, 3); lanterne(m, 0.36, 0.3); A(m, 'foulon', perso(0x7a6a4a, BRUN), trajet([[0.36, 0.14], [0.37, 0.15]], 0.002, 0)); A(m, 'porteuse', dame(0x7a8a6a), trajet([[0.0, 0.2], [0.2, 0.4], [-0.1, 0.42]], 0.016, 0)); A(m, 'charrette', charrette(0xb05a4a), trajet([[0.85, 0.6], [0.3, 0.6], [-0.2, 0.62]], 0.03, 0, { flip: false }));
      A(m, 'canards', geoDe(g => { for (let k = 0; k < 3; k++) g.box(0.008, 0.008, 0.014, k ? 0x8a6a4a : BLANC, { z: -k * 0.03 }); }), (t, o) => o.makeTranslation(-0.44, 0.008, 0.7 - ((t * 0.03) % 0.4))); return m; },
  },
  lumieres: {
    maison(rng, v) { // 1750 : maisons de ville enduites à toit à croupe, chacune dans son jardin clos de murs
      const m = M(); [[-0.34, -0.3], [0.1, -0.34], [0.44, -0.02], [-0.3, 0.24], [0.12, 0.3]].slice(0, 4 + (v % 2)).forEach(([x, z], i) => { const ry = (i % 2 ? 0.2 : -0.15), F = cadre(m, x, z, ry), w = 0.2 + rng() * 0.04; logis(F, rng, w, 0.15, 0.13 + rng() * 0.04, { forme: 'croupe', toit: rng.pick(TUILE), cheminees: 2, fumee: i === 0 ? 0.4 : 0 });
        F.b(w + 0.12, 0.03, 0.012, MURS[0], 0, 0.2).b(0.012, 0.03, 0.14, MURS[0], -(w + 0.12) / 2, 0.13).b(0.012, 0.03, 0.14, MURS[0], (w + 0.12) / 2, 0.13).b(w + 0.08, 0.006, 0.1, 0x8fb63c, 0, 0.14); for (let k = 0; k < 3; k++) F.ball(0.014, [0xe2504a, 0xf2c94c, 0xb57ae0][(i + k) % 3], -0.06 + k * 0.06, 0.16, 0.014); F.cone(0.016, 0.05, 6, BUIS, w / 2, 0.12); }); // jardin clos, fleurs, buis
      pave(m, 0.14, 0.9, 0.0, 0.0, 0.5); lanterne(m, 0.0, 0.0); lanterne(m, 0.3, -0.2); arbre(m, -0.62, 0.0, 1.1); arbre(m, 0.56, 0.44, 1); banc(m, -0.06, 0.52, 0.3); rue(m, 0.78, { carrosse: true, habit: 0x3a4a6a, robe: 0xd8a8c8 });
      A(m, 'jardinier', perso(0x6a7a4a, 0xc9a85a), trajet([[-0.3, 0.38], [-0.2, 0.42]], 0.006, 0)); A(m, 'arrosoir', outil(0x8a8f99), frappe(-0.24, 0.02, 0.42, 1.4)); A(m, 'papillons', oiseaux(0xf2c94c, 0.08), { pivot: [0.12, 0.08, 0.46], speed: 1.6 }); A(m, 'enfant', enfant(0x3a6fd8), trajet(tour6(0.2), 0.06, 0, { loop: true }));
      return m; },
    immeuble(rng, v) { // 1750 : une place royale — trois ailes d'immeubles aux façades identiques sur arcades, statue au centre
      const m = M(), mur = rng.pick(MURS), toit = ARDOISE[1]; pave(m, 0.6, 0.56, 0, 0.1); for (const [x, z, ry, w] of [[0, -0.36, 0, 0.84], [-0.36, 0.1, Math.PI / 2, 0.64], [0.36, 0.1, -Math.PI / 2, 0.64]]) { const F = cadre(m, x, z, ry), h = 0.28 + (v % 2) * 0.04; logis(F, rng, w, 0.16, h - 0.07, { mur, toit, forme: 'mansarde', y: 0.07, etages: 3, volet: 0xe8e2d8, porte: false, cheminees: 3, cols: Math.round(w / 0.065) }); F.b(w, 0.07, 0.16, PIERRE); arcades(F, Math.round(w / 0.085), w * 0.96, 0.04, 0, 0.082, 0.004); }
      m.body.box(0.1, 0.07, 0.14, BLANC, { z: 0.1 }); m.body.box(0.03, 0.04, 0.09, 0x6a8a7a, { y: 0.09, z: 0.1 }); m.body.box(0.02, 0.05, 0.02, 0x6a8a7a, { y: 0.12, z: 0.1 }); m.body.ball(0.01, 0x6a8a7a, { y: 0.178, z: 0.1 }, 0); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) lanterne(m, a * 0.16, 0.1 + b * 0.16, 0.16); // statue équestre
      for (const s of [-1, 1]) { banc(m, s * 0.2, 0.36, 0); m.body.cone(0.022, 0.07, 8, BUIS, { x: s * 0.24, z: -0.2 }); m.body.box(0.04, 0.03, 0.04, 0x3a6a4a, { x: s * 0.24, z: -0.2 }); } etal(m, 0.0, 0.52, 0, 0x7a95b0);
      A(m, 'carrosse', carrosse(), trajet([[0, 0.9], [0, 0.42], [0.2, 0.2], [0.2, -0.12], [-0.2, -0.12], [-0.2, 0.2], [0, 0.42]], 0.05, 0.006, { loop: true })); A(m, 'promeneur', perso(0x3a4a6a, NOIR), trajet([[-0.24, 0.3], [0.24, 0.3], [0.24, -0.2], [-0.24, -0.2]], 0.02, 0.006, { loop: true })); A(m, 'promeneuse', dame(0xd8a8c8), trajet([[0.24, -0.2], [-0.24, -0.2], [-0.24, 0.3], [0.24, 0.3]], 0.016, 0.006, { loop: true }));
      A(m, 'porteurs', geoDe(g => { g.box(0.03, 0.04, 0.035, 0x3a2a4a, { y: 0.012 }); g.box(0.034, 0.004, 0.04, OR, { y: 0.052 }); for (const z of [-0.05, 0.05]) { g.box(0.011, 0.03, 0.008, 0x8a6a4a, { z }); g.ball(0.007, PEAU, { y: 0.037, z }, 0); } g.box(0.003, 0.003, 0.12, BOIS, { x: 0.016, y: 0.02 }); g.box(0.003, 0.003, 0.12, BOIS, { x: -0.016, y: 0.02 }); }), trajet(tour6(0.26), 0.025, 0.006, { loop: true })); // chaise à porteurs
      A(m, 'pigeons', oiseaux(), { pivot: [0, 0.3, 0.1], speed: 1 }); drapeau(m, 0, 0.4, -0.36, undefined, 0.08); return m; },
    hotel(rng, v) { // 1750 : hôtel de ville classique — avant-corps à fronton et campanile à dôme, perron à double rampe, place à fontaine
      const m = M(), n = (v % 5) + 1, w = 0.4 + n * 0.05, h = 0.16 + n * 0.02, mur = MURS[v % 4], toit = ARDOISE[1], F = cadre(m, 0, -0.18); pave(m, 1.0, 1.0, 0, 0, Math.PI / 4); const top = logis(F, rng, w, 0.22, h, { mur, toit, forme: 'croupe', volet: null, porte: false, cheminees: Math.min(4, n), fumee: 0.3, etages: n > 2 ? 3 : 2 });
      F.b(0.2, h + 0.02, 0.26, mur).b(0.21, 0.012, 0.27, BLANC, 0, 0, h + 0.02); colonnade(F, 4, 0.16, h * 0.7, 0, 0.14, 0.03); fronton(F, 0.2, 0.05, 0, 0.14, h + 0.032 - 0.0); F.b(0.05, 0.08, 0.008, BRUN, 0, 0.133, 0.03);
      F.b(0.24, 0.03, 0.06, PIERRE, 0, 0.17); for (const s of [-1, 1]) F.b(0.1, 0.012, 0.03, PIERRE, s * 0.15, 0.2, 0.012, { rz: -s * 0.25 });                                                                                                           // perron à double rampe
      F.b(0.09, 0.07 + n * 0.02, 0.09, mur, 0, 0, h + 0.05); m.body.add(new THREE.SphereGeometry(0.06, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x6a9a8a, { y: h + 0.12 + n * 0.02, z: -0.18, sy: 1.3 }); F.cyl(0.022, 0.022, 0.006, 10, BLANC, 0, 0.047, h + 0.08 + n * 0.01).b(0.004, 0.04, 0.004, OR, 0, 0, h + 0.2 + n * 0.02); // campanile
      A(m, 'aiguille', geoDe(g => g.box(0.004, 0.018, 0.004, NOIR)), { pivot: [0, h + 0.083 + n * 0.01, -0.127], axis: 'z', speed: -0.4 }); if (n >= 3) for (const s of [-1, 1]) logis(cadre(m, s * (w / 2 + 0.09), -0.18), rng, 0.18, 0.18, h * 0.8, { mur, toit, forme: 'croupe', volet: null, cheminees: 1, porte: false, cols: 3 });
      m.body.cyl(0.08, 0.09, 0.02, 10, PIERRE, { z: 0.3 }); m.body.cyl(0.07, 0.07, 0.004, 10, EAU, { y: 0.019, z: 0.3 }); m.body.cyl(0.012, 0.016, 0.05, 6, PIERRE, { z: 0.3 }); A(m, 'jet', jet(0.06, 0.008), pulse(0, 0.05, 0.3, 4, 0.3));
      for (const s of [-1, 1]) { lanterne(m, s * 0.2, 0.12, 0.18); arbre(m, s * 0.62, 0.4, 0.9); banc(m, s * 0.24, 0.44, s * 0.4); m.body.cone(0.022, 0.07, 8, BUIS, { x: s * 0.3, z: 0.02 }); drapeau(m, s * 0.08, h + 0.03, -0.04, undefined, 0.05); } A(m, 'maire', perso(NOIR, NOIR), trajet([[0, 0.04], [0.14, 0.3], [0.4, 0.5]], 0.016, 0)); A(m, 'suisse', perso(ROUGE, NOIR), trajet([[-0.1, 0.06], [0.1, 0.06]], 0.008, 0));
      rue(m, 0.76, { carrosse: true }); A(m, 'pigeons', oiseaux(), { pivot: [0, top + 0.2, -0.18], speed: 0.8 }); return m; },
    palais(rng, v) { // 1750 : le château classique — longue façade à avant-corps, terrasse, grand parterre et canal d'eau dans l'axe
      const m = M(), mur = MURS[v % 4], toit = ARDOISE[1]; logis(cadre(m, 0, -0.44), rng, 1.0, 0.16, 0.2, { mur, toit, forme: 'mansarde', volet: null, porte: false, cheminees: 5, fumee: 0.3, cols: 13, etages: 2 }); const F = cadre(m, 0, -0.44); F.b(0.24, 0.26, 0.2, mur).b(0.25, 0.012, 0.21, BLANC, 0, 0, 0.26).tronc(0.25, 0.21, 0.08, 0.5, toit, 0, 0, 0.272); colonnade(F, 6, 0.2, 0.2, 0, 0.11, 0.02); fronton(F, 0.24, 0.05, 0, 0.11, 0.234);
      for (const s of [-1, 1]) F.b(0.14, 0.24, 0.2, mur, s * 0.43).tronc(0.15, 0.21, 0.08, 0.4, toit, s * 0.43, 0, 0.24); m.body.box(1.04, 0.02, 0.12, PIERRE, { z: -0.3 }); for (let k = 0; k < 9; k++) m.body.cyl(0.008, 0.008, 0.02, 6, BLANC, { x: -0.48 + k * 0.12, y: 0.02, z: -0.245 });       // pavillons, terrasse à balustres
      m.body.box(0.14, 0.006, 0.7, 0xd9cfa8, { z: 0.14 }); m.body.box(0.09, 0.012, 0.44, PIERRE, { z: 0.26 }); m.body.box(0.07, 0.004, 0.42, EAU, { y: 0.012, z: 0.26 });                                                                                         // allée, canal
      for (const s of [-1, 1]) { for (const z of [-0.08, 0.26]) { m.body.box(0.28, 0.008, 0.26, 0x8fb63c, { x: s * 0.3, z }); for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) haie(m, s * 0.3 + a * 0.13, z + b * 0.12, s * 0.3 + c * 0.13, z + d * 0.12, 0.018); m.body.cyl(0.05, 0.05, 0.012, 10, [0xe2504a, 0xf2c94c, 0xb57ae0, 0xf07aa8][(s + 1) + (z > 0 ? 1 : 0)], { x: s * 0.3, z }); m.body.cone(0.02, 0.07, 8, BUIS, { x: s * 0.3, z }); }
        for (let k = 0; k < 4; k++) { m.body.box(0.03, 0.03, 0.03, 0x3a6a4a, { x: s * 0.11, z: -0.14 + k * 0.16 }); m.body.ball(0.024, 0x4f8a3a, { x: s * 0.11, y: 0.05, z: -0.14 + k * 0.16 }, 1); m.body.ball(0.006, 0xf2a030, { x: s * 0.11 + 0.016, y: 0.05, z: -0.14 + k * 0.16 }, 0); } arbre(m, s * 0.66, 0.5, 0.9); } // parterres de broderie, orangers en caisse
      A(m, 'jet', jet(0.1, 0.01), pulse(0, 0.012, 0.44, 4, 0.3)); A(m, 'jet2', jet(0.06, 0.008), pulse(0, 0.012, 0.1, 5, 0.3)); A(m, 'cour', geoDe(g => { for (let k = 0; k < 5; k++) { const x = (k - 2) * 0.03, z = (k % 2) * 0.03; k % 2 ? g.cone(0.012, 0.026, 6, [0xd8a8c8, 0xf0e0a0][k >> 1], { x, z }) : g.box(0.012, 0.03, 0.009, [0x3a4a6a, 0x8a5ab0, 0x8a3a3a][k >> 1], { x, z }); g.ball(0.007, PEAU, { x, y: 0.037 + (k % 2) * 0.004, z }, 0); } }), trajet([[0.11, -0.2], [0.11, 0.44], [-0.11, 0.44], [-0.11, -0.2]], 0.012, 0.006, { loop: true })); // la cour en promenade
      A(m, 'gondole', geoDe(g => { g.box(0.016, 0.01, 0.06, 0x3a2a2a); g.box(0.008, 0.02, 0.006, BLANC, { y: 0.008, z: -0.02 }); }), trajet([[0, 0.08], [0, 0.44]], 0.012, 0.014)); A(m, 'jardiniers', geoDe(g => { for (const x of [0, 0.05]) { g.box(0.011, 0.03, 0.008, 0x6a7a4a, { x }); g.ball(0.007, PEAU, { x, y: 0.037 }, 0); } }), trajet([[0.3, -0.2], [0.44, 0.1]], 0.008, 0.008));
      A(m, 'gardes', peloton(4), trajet([[-0.3, -0.3], [0.3, -0.3]], 0.016, 0.02)); A(m, 'carrosse', carrosse(0x8a2a3a), trajet([[0, 0.9], [0, 0.56]], 0.03, 0, { flip: false })); drapeau(m, 0, 0.35, -0.44, undefined, 0.1); m.height = 0.5; return m; },
    usine(rng, v) { // 1750 : la manufacture hydraulique — long atelier à lanterneau, roue à aubes, cour de travail, pas de machine à vapeur
      const m = M(), toit = TUILE[v % 3], mur = MURS[v % 4]; m.body.box(0.16, 0.006, 1.5, EAU, { x: -0.5, y: 0.004 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.4 }); const top = logis(cadre(m, 0.04, -0.2), rng, 0.76, 0.24, 0.2, { mur, toit, forme: 'croupe', volet: null, cols: 10, cheminees: 2, fumee: 0.3, etages: 2 }); cadre(m, 0.04, -0.2).b(0.4, 0.04, 0.08, mur, 0, 0, top - 0.04).toit(0.42, 0.1, 0.03, toit, 0, 0, top);
      A(m, 'roue', roueAubes(0.14), { pivot: [-0.44, 0.1, -0.2], axis: 'x', speed: 0.9 }); m.body.box(0.12, 0.02, 0.02, BOIS, { x: -0.38, y: 0.1, z: -0.2 }); m.emitters.push({ x: -0.48, y: 0.02, z: -0.2, type: 'steam', rate: 0.4 }); logis(cadre(m, 0.44, 0.2, Math.PI / 2), rng, 0.3, 0.14, 0.1, { mur, toit, forme: 'croupe', volet: null, cheminees: 1, porte: false, etages: 1 });
      pave(m, 0.6, 0.36, 0.0, 0.2); for (let k = 0; k < 6; k++) m.body.box(0.05, 0.04, 0.04, [0xb05a4a, 0x5a7a9a, 0xe2c25a][k % 3], { x: -0.2 + (k % 3) * 0.056, y: k > 2 ? 0.04 : 0.006, z: 0.1 }); caisses(m, 0.12, 0.12, 4); tonneaux(m, -0.26, 0.34, 3); lanterne(m, 0.0, 0.36); lanterne(m, 0.3, 0.0);
      A(m, 'ouvriers', geoDe(g => { for (let k = 0; k < 5; k++) { const x = (k % 3) * 0.024, z = (k / 3 | 0) * 0.028; g.box(0.011, 0.03, 0.008, [0x7a6a4a, 0x5a6a7a, 0x8a6a8a][k % 3], { x, z }); g.ball(0.007, PEAU, { x, y: 0.037, z }, 0); } }), trajet([[0, 0.8], [0, 0.4], [0, 0.0]], 0.018, 0.006)); A(m, 'inspecteur', perso(0x3a4a6a, NOIR), trajet([[0.1, 0.0], [0.3, 0.3]], 0.01, 0.006));
      A(m, 'chariot', charrette(0x5a7a9a), trajet([[0.85, 0.5], [0.2, 0.44], [-0.2, 0.3]], 0.03, 0, { flip: false })); A(m, 'cloche', geoDe(g => g.cyl(0.008, 0.018, 0.024, 6, OR, { y: -0.03 })), balance(0.04, top + 0.03, -0.2, 0.5, 2.6)); arbre(m, -0.2, 0.6, 1); return m; },
  },
  industrie: {
    maison(rng, v) { // 1816 : les corons — rangées de maisons ouvrières de brique, toutes pareilles, courettes et lessive derrière
      const m = M(), mk = { w: 0.13, maison: (F, i) => { logis(F, rng, 0.128, 0.13, 0.11, { forme: 'pignon', toit: ARDOISE[i % 3], mur: BRIQUE[i % 3], volet: i % 2 ? BLANC : 0x4a5a4a, cols: 2, etages: 2, cheminees: 1, fumee: i % 3 === 0 ? 0.3 : 0, porteX: -0.03, porteC: [0x3a5a3a, 0x5a3a3a, 0x3a3a5a][i % 3] }); F.b(0.004, 0.03, 0.08, BRIQUE[1], 0.064, -0.1).b(0.004, 0.03, 0.08, BRIQUE[1], -0.064, -0.1).b(0.03, 0.04, 0.03, BRIQUE[2], 0.04, -0.13).b(0.034, 0.004, 0.034, ARDOISE[0], 0.04, -0.13, 0.04); } };
      rangee(m, rng, 0, -0.24, 0, 6, mk); rangee(m, rng, 0, 0.3, Math.PI, 5 + (v % 2), mk); m.body.box(0.9, 0.006, 0.14, 0x8a8478, { z: 0.02 }); for (const x of [-0.3, 0.1, 0.4]) lanterne(m, x, 0.02 + (x > 0 ? 0.08 : -0.08)); m.body.cyl(0.02, 0.024, 0.06, 8, 0x2a3a2e, { x: -0.56, z: 0.02 }); m.body.box(0.04, 0.008, 0.008, 0x2a3a2e, { x: -0.54, y: 0.05, z: 0.02 }); // rue, pompe à eau
      for (const [i, x] of [-0.26, 0.0, 0.26].entries()) { A(m, 'linge' + i, linge(), balance(x, 0.08, -0.44, 0.2, 2 + i * 0.2)); } m.body.box(0.8, 0.004, 0.004, BOIS, { y: 0.08, z: -0.44 }); for (const x of [-0.4, 0.4]) m.body.box(0.005, 0.08, 0.005, BOIS, { x, z: -0.44 });
      A(m, 'ouvriers', geoDe(g => { for (let k = 0; k < 6; k++) { const x = (k % 2) * 0.022, z = (k >> 1) * 0.03; g.box(0.011, 0.03, 0.008, [0x5a6a7a, 0x4a4654, 0x6a5a4a][k % 3], { x, z }); g.ball(0.007, PEAU, { x, y: 0.037, z }, 0); g.box(0.014, 0.004, 0.01, 0x4a4654, { x, y: 0.042, z }); } }), trajet([[-0.85, 0.02], [0.85, 0.02]], 0.02, 0.006, { flip: true })); // la sortie de l'usine
      A(m, 'menagere', dame(0x7a6a8a), trajet([[-0.5, 0.06], [-0.2, 0.0]], 0.012, 0.006)); A(m, 'enfants', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.008, 0.016, 0.006, [0x7a6a4a, 0x5a6a7a, ROUGE][k], { x: k * 0.02 }); g.ball(0.0055, PEAU, { x: k * 0.02, y: 0.022 }, 0); } }), trajet([[0.1, -0.02], [0.4, 0.04], [0.2, 0.06]], 0.05, 0.006, { loop: true }));
      A(m, 'charbonnier', charrette(0x2a2730), trajet([[0.85, 0.04], [-0.85, 0.04]], 0.025, 0.006, { flip: false })); A(m, 'chat', bete(0x4a4654, 0x4a4654, 0.5), trajet([[0.3, -0.36], [0.0, -0.4]], 0.02, 0)); return m; },
    immeuble(rng, v) { // 1816 : immeubles de rapport en brique, boutiques à devanture, cour intérieure, becs de gaz
      const m = M(); for (const [x, z, ry, w] of [[0, -0.3, 0, 0.7], [-0.3, 0.1, Math.PI / 2, 0.5], [0.3, 0.1, -Math.PI / 2, 0.5]]) { const F = cadre(m, x, z, ry), h = 0.34 + rng() * 0.08; logis(F, rng, w, 0.17, h, { mur: rng.pick(BRIQUE), toit: rng.pick(ARDOISE), forme: 'mansarde', etages: 4, volet: null, porte: false, cheminees: 4, fumee: 0.4, cols: Math.round(w / 0.07) });
        for (let k = 0; k < Math.round(w / 0.16); k++) { const X = -w / 2 + (k + 0.5) * w / Math.round(w / 0.16); F.w(0.1, 0.045, 0.006, X, 0.088, 0.016).b(0.12, 0.014, 0.008, [0x3a5a3a, 0x8a2a2a, 0x2a3a5a][k % 3], X, 0.088, 0.066).b(0.11, 0.005, 0.03, BLANC, X, 0.1, 0.064, { rx: 0.3 }); } }                 // devantures et stores
      pave(m, 0.42, 0.4, 0, 0.1, 0, 0x8a8478); m.body.cyl(0.02, 0.024, 0.06, 8, 0x2a3a2e, { z: 0.1 }); for (const [x, z] of [[0.16, 0.3], [-0.16, 0.3], [0, 0.56]]) lanterne(m, x, z); caisses(m, 0.12, -0.1, 3); tonneaux(m, -0.14, -0.12, 2);
      A(m, 'omnibus', geoDe(g => { for (const s of [-1, 1]) g.box(0.012, 0.02, 0.045, 0x5b3a1e, { x: s * 0.009, y: 0.016, z: 0.09 }); g.box(0.04, 0.04, 0.1, 0x3a5a3a, { y: 0.018, z: -0.01 }); g.box(0.042, 0.006, 0.104, OR, { y: 0.058, z: -0.01 }); for (let k = 0; k < 3; k++) g.box(0.042, 0.014, 0.02, 0xcfeaf2, { y: 0.036, z: -0.04 + k * 0.03 }); for (const s of [-1, 1]) for (const z of [-0.04, 0.02]) g.cyl(0.014, 0.014, 0.004, 8, NOIR, { x: s * 0.022, y: 0.014, z, rz: Math.PI / 2 }); }), trajet(tour6(0.8), 0.05, 0, { loop: true }));
      rue(m, 0.74, { attelage: false, habit: 0x2a2630, robe: 0x6a4a6a }); A(m, 'allumeur', geoDe(g => { g.box(0.011, 0.03, 0.008, 0x4a4654); g.ball(0.007, PEAU, { y: 0.037 }, 0); g.box(0.002, 0.07, 0.002, BOIS, { x: 0.008, y: 0.01 }); }), trajet([[0.16, 0.34], [-0.16, 0.34], [0, 0.6]], 0.016, 0, { loop: true }));
      A(m, 'livreur', charrette(0x8a6a4a), trajet([[0, 0.9], [0, 0.3]], 0.02, 0, { flip: false })); A(m, 'pigeons', oiseaux(0x8a8f99, 0.18), { pivot: [0, 0.6, 0], speed: 0.8 }); return m; },
    gare(rng, v) { // 1816 : la gare du chemin de fer — bâtiment des voyageurs, marquise, quai, voie, locomotive à vapeur et ses wagons
      const m = M(), toit = ARDOISE[v % 3], mur = rng.pick(BRIQUE); m.body.box(1.7, 0.01, 0.16, 0x8a8478, { z: 0.34 }); for (const s of [-1, 1]) m.body.box(1.7, 0.006, 0.008, 0x4a4654, { y: 0.012, z: 0.34 + s * 0.022 }); for (let k = 0; k < 22; k++) m.body.box(0.014, 0.004, 0.08, 0x6a4a30, { x: -0.8 + k * 0.076, y: 0.01, z: 0.34 }); // ballast, rails, traverses
      const F = cadre(m, 0, -0.1), top = logis(F, rng, 0.6, 0.2, 0.17, { mur, toit, forme: 'croupe', volet: null, cols: 7, cheminees: 2, fumee: 0.3, porteX: 0 }); F.b(0.14, 0.24, 0.22, mur).tronc(0.16, 0.24, 0.06, 0.3, toit, 0, 0, 0.24).cyl(0.03, 0.03, 0.006, 12, BLANC, 0, 0.114, 0.18); A(m, 'aiguille', geoDe(g => g.box(0.004, 0.024, 0.004, NOIR)), { pivot: [0, 0.183, 0.018], axis: 'z', speed: -0.4 });
      m.body.box(0.8, 0.03, 0.14, PIERRE, { z: 0.18 }); for (let k = 0; k < 6; k++) m.body.cyl(0.006, 0.008, 0.11, 6, 0x2a3a2e, { x: -0.35 + k * 0.14, y: 0.03, z: 0.22 }); m.body.box(0.82, 0.006, 0.18, 0xcfeaf2, { y: 0.14, z: 0.16, rx: -0.12 }); m.body.box(0.82, 0.008, 0.012, 0x2a3a2e, { y: 0.134, z: 0.24 });                // quai, marquise de fonte et de verre
      m.body.cyl(0.06, 0.06, 0.08, 10, BOIS, { x: 0.56, y: 0.16, z: 0.1 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.cyl(0.008, 0.008, 0.16, 5, 0x2a3a2e, { x: 0.56 + a * 0.04, z: 0.1 + b * 0.04 }); m.body.box(0.006, 0.22, 0.006, BLANC, { x: -0.6, z: 0.22 }); A(m, 'signal', geoDe(g => g.box(0.06, 0.014, 0.004, ROUGE, { x: 0.03 })), (t, o) => o.makeRotationZ(-Math.max(0, Math.sin(t * 0.17)) * 0.8).setPosition(-0.6, 0.21, 0.22)); // château d'eau, sémaphore
      A(m, 'train', train(), (t, o) => { const u = (t * 0.06) % 1, x = u < 0.4 ? -1.2 + u * 3 : u < 0.6 ? 0.0 : (u - 0.6) * 3; return o.makeRotationY(Math.PI / 2).setPosition(x + 0.1, 0.014, 0.34); }); m.emitters.push({ x: 0.17, y: 0.12, z: 0.34, type: 'steam', rate: 1.2 }, { x: 0.17, y: 0.1, z: 0.34, type: 'dark', rate: 0.6 }); // le train entre en gare, s'arrête, repart
      for (const [x, z] of [[-0.2, 0.18], [0.2, 0.16]]) m.body.box(0.05, 0.03, 0.03, 0x8a5a3a, { x, y: 0.03, z }); caisses(m, 0.36, 0.16, 2); lanterne(m, -0.4, 0.14); lanterne(m, 0.4, 0.14); arbre(m, -0.62, -0.4, 1);
      A(m, 'voyageurs', geoDe(g => { for (let k = 0; k < 5; k++) { const x = (k - 2) * 0.04; k % 2 ? g.cone(0.012, 0.026, 6, [0x6a4a6a, 0x8a5a4a][k >> 1], { x }) : g.box(0.012, 0.03, 0.009, [0x2a2630, 0x3a4a6a, 0x5a4a3a][k >> 1], { x }); g.ball(0.007, PEAU, { x, y: 0.037 }, 0); } }), (t, o) => o.makeTranslation(Math.sin(t * 0.3) * 0.06, 0.03, 0.16));
      A(m, 'chef-de-gare', perso(0x2a3f7a, ROUGE), trajet([[-0.3, 0.2], [0.3, 0.2]], 0.014, 0.03)); A(m, 'porteur', geoDe(g => { g.box(0.011, 0.03, 0.008, 0x5a6a7a); g.ball(0.007, PEAU, { y: 0.037 }, 0); g.box(0.03, 0.02, 0.02, 0x8a5a3a, { y: 0.004, z: 0.02 }); }), trajet([[0, 0.02], [0.3, 0.18]], 0.016, 0)); A(m, 'fiacre', carrosse(0x2a2630), trajet([[-0.85, -0.4], [-0.1, -0.34], [0.5, -0.4], [0.85, -0.5]], 0.04, 0, { flip: false }));
      drapeau(m, 0, 0.3, -0.1, undefined, 0.08); return m; },
    usine(rng, v) { // 1816 : la grande usine — sheds en dents de scie, deux cheminées, salle des machines, parc à charbon, embranchement ferré
      const m = M(), mur = rng.pick(BRIQUE); for (let k = 0; k < 4; k++) { const z = -0.44 + k * 0.17; m.body.box(0.7, 0.14, 0.17, mur, { x: -0.1, z }); m.body.add(fromShed(0.7, 0.17, 0.09), 0x58606c, { x: -0.1, y: 0.14, z }); m.win.box(0.66, 0.06, 0.004, 0xcfeaf2, { x: -0.1, y: 0.15, z: z + 0.083 }); } m.body.box(0.71, 0.014, 0.69, PIERRE, { x: -0.1, z: -0.185 }); // sheds vitrés au nord
      fenetres(cadre(m, -0.1, -0.185), 0.66, 0.68, 0.02, 0.1, 8, 1, null, 0, 0, [1]); cheminee(m, 0.36, -0.4, 0.66 + (v % 2) * 0.1, 0xa0583e, 'dark', 3.5); cheminee(m, 0.5, -0.22, 0.5, 0x8a4a36, 'dark', 2); usineE(m, rng, 0.42, -0.02, 0, 0.26, 0.2, 0.18, { etages: 2 }); m.emitters.push({ x: 0.5, y: 0.22, z: 0.04, type: 'steam', rate: 1.4 });
      A(m, 'volant', geoDe(g => { g.add(new THREE.TorusGeometry(0.07, 0.01, 5, 16), FER); for (let k = 0; k < 3; k++) g.box(0.14, 0.008, 0.008, FER, { rz: k * Math.PI / 3 }); }), { pivot: [0.42, 0.1, 0.105], axis: 'z', speed: 2.2 }); A(m, 'balancier', geoDe(g => { g.box(0.2, 0.014, 0.014, FER); }), balance(0.42, 0.24, -0.02, 0.22, 2.2, 'z'));
      for (const s of [-1, 1]) m.body.box(1.7, 0.006, 0.008, 0x4a4654, { y: 0.008, z: 0.44 + s * 0.02 }); for (let k = 0; k < 20; k++) m.body.box(0.014, 0.004, 0.07, 0x6a4a30, { x: -0.8 + k * 0.084, y: 0.004, z: 0.44 }); A(m, 'wagons', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.07, 0.03, 0.045, 0x3d3a44, { x: k * 0.085, y: 0.014 }); g.box(0.06, 0.016, 0.036, 0x2a2730, { x: k * 0.085, y: 0.042 }); } }), (t, o) => o.makeTranslation(-0.3 + Math.sin(t * 0.3) * 0.3, 0, 0.44));
      for (const [x, z] of [[0.5, 0.26], [0.36, 0.3]]) m.body.cone(0.09, 0.07, 7, 0x2a2730, { x, z }); caisses(m, -0.3, 0.26, 4); tonneaux(m, 0.0, 0.26, 3); lanterne(m, -0.5, 0.3); lanterne(m, 0.2, 0.28);
      A(m, 'ouvriers', geoDe(g => { for (let k = 0; k < 8; k++) { const x = (k % 4) * 0.022, z = (k >> 2) * 0.026; g.box(0.011, 0.03, 0.008, [0x5a6a7a, 0x4a4654, 0x6a5a4a][k % 3], { x, z }); g.ball(0.007, PEAU, { x, y: 0.037, z }, 0); g.box(0.014, 0.004, 0.01, 0x4a4654, { x, y: 0.042, z }); } }), trajet([[-0.85, 0.62], [-0.2, 0.58], [-0.14, 0.2]], 0.018, 0)); A(m, 'contremaitre', perso(NOIR, NOIR), trajet([[0.0, 0.2], [0.3, 0.2]], 0.01, 0));
      A(m, 'sirene', geoDe(g => g.cone(0.016, 0.07, 5, BLANC)), (t, o) => (t % 11 < 1.2 ? o.makeScale(1, 1 + (t % 11), 1).setPosition(0.42, 0.2, -0.02) : o.makeScale(0, 0, 0))); return m; },
    marche(rng, v) { // 1816 : la halle de fonte et de verre — trois nefs vitrées sur colonnes, lanterneau, étals à l'abri
      const m = M(); pave(m, 1.0, 1.0, 0, 0, Math.PI / 4, 0x8a8478); for (const [i, x] of [-0.26, 0, 0.26].entries()) { for (let k = 0; k < 5; k++) for (const s of [-1, 1]) m.body.cyl(0.007, 0.009, 0.16, 6, 0x2a3a2e, { x: x + s * 0.12, z: -0.3 + k * 0.15 }); m.body.add(new THREE.CylinderGeometry(0.13, 0.13, 0.64, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), i === 1 ? 0xdff0f4 : 0xcfeaf2, { x, y: 0.16, z: 0.0 }); m.body.box(0.26, 0.008, 0.008, 0x2a3a2e, { x, y: 0.16, z: -0.32 }); m.body.box(0.26, 0.008, 0.008, 0x2a3a2e, { x, y: 0.16, z: 0.32 });
        for (let k = 0; k < 4; k++) { m.body.box(0.14, 0.03, 0.05, BOIS, { x, z: -0.22 + k * 0.15 }); for (let q = 0; q < 4; q++) m.body.ball(0.01, [0xe2504a, 0xf2c94c, 0x7fb23c, 0xe98a5a][(k + q + i) % 4], { x: x - 0.05 + q * 0.03, y: 0.036, z: -0.22 + k * 0.15 }, 0); } }                                                                 // nefs, étals
      m.body.box(0.1, 0.05, 0.5, 0xdff0f4, { y: 0.28 }); m.body.roof(0.52, 0.12, 0.03, 0x58606c, { y: 0.33, ry: Math.PI / 2 }); for (const [x, z] of [[0.46, 0.4], [-0.46, 0.4], [0.46, -0.4], [-0.46, -0.4]]) lanterne(m, x, z); tonneaux(m, 0.44, 0.1, 3); caisses(m, -0.46, -0.1, 3);
      ['chaland', 'chalande', 'chaland2', 'chalande2'].forEach((id, i) => A(m, id, i % 2 ? dame([0x6a4a6a, 0x7a8a6a][i >> 1]) : perso([0x2a2630, 0x3a4a6a][i >> 1], NOIR), trajet([[-0.13, -0.3], [-0.13, 0.3], [0.13, 0.3], [0.13, -0.3]].map(([x, z]) => [x + (i >> 1 ? 0.26 : 0) * (i % 2 ? -1 : 0), z]), (i % 2 ? -1 : 1) * (0.018 + i * 0.003), 0.006, { loop: true })));
      A(m, 'maraicher', charrette(0x7fb23c), trajet(tour6(0.8), 0.04, 0, { loop: true })); A(m, 'fort', geoDe(g => { g.box(0.012, 0.03, 0.009, 0x5a6a7a); g.ball(0.007, PEAU, { y: 0.037 }, 0); g.box(0.03, 0.02, 0.02, BOIS, { y: 0.04 }); }), trajet([[0.44, 0.2], [0.14, 0.34], [0.14, 0.0]], 0.02, 0.006)); A(m, 'pigeons', oiseaux(), { pivot: [0, 0.44, 0], speed: 0.9 }); A(m, 'chien', bete(0x8a5a3a, 0x8a5a3a, 0.7), trajet(tour6(0.5, -1), 0.06, 0, { loop: true }));
      m.height = 0.4; return m; },
  },
};
/** Un toit de shed (dent de scie) : un pan long au sud, un pan raide vitré au nord. */
function fromShed(w, d, h) { const a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], c = [w / 2, 0, d / 2], e = [-w / 2, 0, d / 2], f = [-w / 2, h, d / 2 - 0.02], g = [w / 2, h, d / 2 - 0.02]; return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([a, f, g, a, g, b, e, c, g, e, g, f, a, e, f, b, g, c].flat(), 3)); }

/** Les 71 bâtiments dans le style d'une époque (1700, 1750, 1789, 1816) : les mêmes modèles, assemblés avec sa palette et ses formes. */
export const batimentsDe = (ep) => { const B = { ...EMPIRE, ...PROPRES[ep] }; return Object.fromEntries(Object.keys(B).map(cle => [cle, (rng, v, couleur) => { style(ep); return B[cle](rng, v, couleur); }])); };

// ─────────────────────────────────────────────────────────────
//  Antiquité : la Gaule (−52) et Rome (50), dessinées pour ce moteur avec le même kit.
// ─────────────────────────────────────────────────────────────
const TORCHIS = () => MURS, gaulois = (c = 0x6a8a4a) => perso(c, 0xc8a050, 0x8a6a4a), gauloise = (c = 0xa85a4a) => dame(c), druide = () => perso(BLANC, BLANC, BLANC);
const romain = (c = BLANC) => geoDe(g => { g.cone(0.011, 0.03, 6, c); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); g.box(0.004, 0.02, 0.012, c === BLANC ? ROUGE : BLANC, { x: 0.006, y: 0.012 }); });
const legionnaire = () => geoDe(g => { g.box(0.011, 0.012, 0.008, 0xf0c8a0); g.box(0.013, 0.02, 0.009, ROUGE, { y: 0.012 }); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); g.box(0.014, 0.008, 0.012, 0xb8bcc6, { y: 0.04 }); g.box(0.004, 0.026, 0.016, ROUGE, { x: -0.009, y: 0.01 }); g.box(0.002, 0.05, 0.002, BOIS, { x: 0.009, y: 0.005 }); });
const centurie = (n = 9) => geoDe(g => { for (let k = 0; k < n; k++) { const x = (k % 3) * 0.022 - 0.022, z = (k / 3 | 0) * 0.026; g.box(0.013, 0.032, 0.009, ROUGE, { x, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); g.box(0.014, 0.008, 0.012, 0xb8bcc6, { x, y: 0.04, z }); g.box(0.004, 0.026, 0.016, 0xa8302a, { x: x - 0.009, y: 0.008, z }); } });
function torche(m, x, z, h = 0.1) { m.body.cyl(0.004, 0.006, h, 4, BRUN, { x, z }); m.win.box(0.012, 0.016, 0.012, 0xffb060, { x, y: h, z }); m.neon.cone(0.008, 0.02, 5, 0xffa040, { x, y: h + 0.012, z }); }
function feu(m, x, z, rate = 0.6) { m.body.cyl(0.03, 0.03, 0.008, 8, 0x4a4654, { x, z }); for (let k = 0; k < 3; k++) m.body.box(0.05, 0.008, 0.008, BRUN, { x, z, y: 0.008, ry: k * 1.05 }); m.neon.cone(0.014, 0.03, 5, 0xffa040, { x, y: 0.01, z }); m.emitters.push({ x, y: 0.04, z, type: 'smoke', rate }); }
/** Une hutte ronde gauloise : mur de torchis, haut toit de chaume, porte basse. */
function hutte(m, rng, x, z, r = 0.09, fumee = 0) { const c = rng.pick(MURS), ch = rng.pick(CHAUME), a = rng() * 6.28; m.body.cyl(r, r * 1.04, r * 0.7, 10, c, { x, z }); m.body.cone(r * 1.35, r * 1.7, 10, ch, { x, y: r * 0.6, z }); m.body.cone(r * 0.3, r * 0.3, 6, 0x8a7240, { x, y: r * 2.1, z }); m.body.box(0.03, r * 0.55, 0.012, BRUN, { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, ry: a }); if (fumee) m.emitters.push({ x, y: r * 2.4, z, type: 'smoke', rate: fumee }); m.height = Math.max(m.height, r * 2.6); }
/** Une maison rectangulaire gauloise : poteaux, torchis, grand toit de chaume qui descend bas. */
function maisonG(m, rng, x, z, ry, w, d, o = {}) { const F = cadre(m, x, z, ry); logis(F, rng, w, d, o.h || 0.06, { forme: 'chaume', etages: 1, fen: false, volet: null, cheminees: 0, porteC: BRUN, ...o }); for (const s of [-1, 1]) F.b(0.012, (o.h || 0.06) + d * 0.6, 0.012, BRUN, s * (w / 2 + 0.002), 0); return F; }
function palissade(m, x0, z0, x1, z1, h = 0.09) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.03)); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; m.body.cyl(0.012, 0.014, h + (k % 2) * 0.01, 5, k % 3 ? 0x9a6a42 : 0x8a5a3a, { x, z }); } }
/** Un corps de bâtiment romain : murs enduits, toit de tuiles à faible pente, sans volets. */
const domusR = (F, rng, w, d, h, o = {}) => logis(F, rng, w, d, h, { forme: 'pignon', volet: null, cheminees: 0, porteC: BRUN, etages: Math.max(1, Math.round(h / 0.09)), ...o });
function arcades(F, n, w, h, lx, lz, y = 0, c = NOIR) { for (let k = 0; k < n; k++) { const X = lx - w / 2 + (k + 0.5) * w / n; F.b(w / n * 0.62, h, 0.008, c, X, lz, y); F.cyl(w / n * 0.31, w / n * 0.31, 0.008, 8, c, X, lz, y + h); } }
const amphores = (m, x, z, n = 4) => { for (let k = 0; k < n; k++) { m.body.cone(0.012, 0.035, 6, 0xc98a5a, { x: x + (k % 2) * 0.026, y: 0.035, z: z + (k >> 1) * 0.026, rx: Math.PI }); m.body.cyl(0.006, 0.01, 0.014, 6, 0xc98a5a, { x: x + (k % 2) * 0.026, y: 0.034, z: z + (k >> 1) * 0.026 }); } };
const cypres = (m, x, z, s = 1) => { m.body.cyl(0.006, 0.008, 0.03 * s, 5, 0x7a5236, { x, z }); m.body.cone(0.028 * s, 0.17 * s, 8, 0x3f6a4a, { x, y: 0.02 * s, z }); };

/** Des gradins : profil en marches (de r0 au bord r1, n rangs de hauteur h) tourné sur un arc ; mur extérieur compris. */
function gradins(m, r0, r1, n, h, c, o = {}) {
  const pts = [new THREE.Vector2(r1, 0), new THREE.Vector2(r1, n * h)]; for (let k = n - 1; k >= 0; k--) { const r = r0 + (r1 - r0) * k / n; pts.push(new THREE.Vector2(r, (k + 1) * h), new THREE.Vector2(r, k * h)); }
  m.body.add(new THREE.LatheGeometry(pts, o.seg || 28, o.debut || 0, o.arc || Math.PI * 2), c, o.t || {});
}
export const GAULE = {
  hutte(rng, v) {
    const m = M(); PLACES.slice(0, 5 + (v % 2)).forEach(([x, z], i) => (i % 3 === 2 ? maisonG(m, rng, x, z, rng() * 3, 0.17, 0.12, { porteX: -0.04 }) : hutte(m, rng, x + (rng() - 0.5) * 0.06, z + (rng() - 0.5) * 0.06, 0.085 + rng() * 0.025, i === 0 ? 0.4 : 0)));
    feu(m, 0.2, 0.2); for (const [x, z] of [[-0.14, 0.28], [0.1, 0.36]]) { m.body.box(0.1, 0.004, 0.004, BOIS, { x, y: 0.07, z }); for (const s of [-1, 1]) m.body.box(0.005, 0.07, 0.005, BOIS, { x: x + s * 0.05, z }); for (let k = 0; k < 4; k++) m.body.box(0.014, 0.03, 0.003, k % 2 ? 0xb08050 : 0xd8c9a0, { x: x - 0.036 + k * 0.024, y: 0.038, z }); } // peaux qui sèchent
    enclos(m, 0.6, 0.02, 0.16, 0.16); arbre(m, -0.64, 0.0, 1.2); tonneaux(m, 0.6, 0.36, 2); sacs(m, -0.56, 0.44, 3); m.body.box(0.006, 0.09, 0.006, BOIS, { x: -0.2, z: -0.1 }); m.body.box(0.06, 0.06, 0.006, BOIS, { x: -0.2, y: 0.04, z: -0.1 });
    A(m, 'cochons', troupeau(0xd8a8a0, 0xb88880, 3, 0.8), trajet([[0.56, 0.0], [0.64, 0.04], [0.6, -0.04]], 0.006, 0, { loop: true })); A(m, 'poules', poules(), trajet([[0.0, 0.2], [0.12, 0.26], [-0.04, 0.3]], 0.012, 0, { loop: true })); A(m, 'gaulois', gaulois(), trajet(tour6(0.74), 0.025, 0, { loop: true }));
    A(m, 'gauloise', gauloise(), trajet([[0.2, 0.28], [-0.2, 0.2], [-0.4, 0.4]], 0.018, 0)); A(m, 'enfant', enfant(0xc8a050), trajet(tour6(0.26), 0.06, 0, { loop: true })); A(m, 'enfant2', enfant(0x6a8a4a), trajet(tour6(0.3, -1), 0.05, 0, { loop: true })); A(m, 'chien', bete(0x8a5a3a, 0x8a5a3a, 0.7), trajet(tour6(0.22), 0.06, 0, { loop: true }));
    A(m, 'tisseuse', gauloise(0x6a7a9a), trajet([[-0.16, -0.08], [-0.15, -0.07]], 0.002, 0)); A(m, 'chariot', charrette(0xc9a85a), trajet(tour6(0.8, -1), 0.03, 0, { loop: true }));
    return m;
  },
  longue(rng, v) {
    const m = M(); maisonG(m, rng, -0.1, -0.2, 0.1, 0.62, 0.2, { h: 0.08, fumee: 0.5, cheminees: 0, porteX: 0.1 }); m.emitters.push({ x: -0.1, y: 0.24, z: -0.2, type: 'smoke', rate: 0.5 }); maisonG(m, rng, 0.2, 0.3, -0.3, 0.44, 0.17, { h: 0.07 }); if (v % 2) maisonG(m, rng, -0.44, 0.24, 1.2, 0.26, 0.14, {});
    for (let k = 0; k < 4; k++) m.body.cyl(0.016, 0.02, 0.14, 6, BRUN, { x: -0.3 + k * 0.14, z: -0.02 }); m.body.box(0.5, 0.012, 0.08, CHAUME[1], { x: -0.09, y: 0.14, z: -0.04, rx: 0.3 });                                                                                              // auvent sur poteaux
    feu(m, -0.1, 0.1); for (let k = 0; k < 3; k++) { m.body.box(0.12, 0.012, 0.016, BOIS, { x: -0.1 + Math.cos(k * 2.1) * 0.09, y: 0.012, z: 0.1 + Math.sin(k * 2.1) * 0.09, ry: -k * 2.1 + 1.57 }); } grumes(m, 0.5, -0.3, 5, 0.2); tonneaux(m, -0.5, -0.02, 3); sacs(m, 0.44, 0.06, 4); torche(m, 0.1, 0.0); torche(m, -0.36, 0.0); arbre(m, 0.62, 0.5, 1.1);
    A(m, 'banquet', geoDe(g => { for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4; g.box(0.011, 0.022, 0.008, [0x6a8a4a, 0xa85a4a, 0x6a7a9a, 0xc8a050][k], { x: Math.cos(a) * 0.1, z: Math.sin(a) * 0.1 }); g.ball(0.007, 0xf0c8a0, { x: Math.cos(a) * 0.1, y: 0.03, z: Math.sin(a) * 0.1 }, 0); } }), (t, o) => o.makeRotationY(Math.sin(t * 0.5) * 0.1).setPosition(-0.1, 0.012, 0.1));
    A(m, 'barde', gaulois(0x3a5a8a), trajet([[0.1, 0.12], [0.12, 0.14]], 0.002, 0)); A(m, 'porteuse', gauloise(), trajet([[-0.1, -0.06], [-0.2, 0.3], [0.3, 0.44]], 0.018, 0)); A(m, 'guerrier', gaulois(0x8a3a2a), trajet(tour6(0.72), 0.025, 0, { loop: true })); A(m, 'chien', bete(0x8a8f99, 0x8a8f99, 0.8), trajet([[-0.3, 0.2], [0.0, 0.3], [0.1, 0.2]], 0.05, 0, { loop: true }));
    A(m, 'broche', geoDe(g => { g.box(0.1, 0.004, 0.004, FER); g.box(0.03, 0.016, 0.016, 0xb0603a); }), { pivot: [-0.1, 0.05, 0.1], axis: 'x', speed: 1.2 }); A(m, 'chariot', charrette(0xb08a5a), trajet(tour6(0.8, -1), 0.03, 0, { loop: true }));
    return m;
  },
  chef(rng, v) {
    const m = M(), n = (v % 5) + 1; m.body.cyl(0.5, 0.56, 0.04, 12, 0xb8a47a); const F = maisonG(m, rng, 0, -0.14, 0, 0.44 + n * 0.03, 0.26, { h: 0.11, porteX: 0, y: 0.04, cols: 4 }); m.emitters.push({ x: 0, y: 0.36, z: -0.14, type: 'smoke', rate: 0.6 });
    for (const s of [-1, 1]) { F.cyl(0.016, 0.02, 0.2, 6, BRUN, s * 0.08, 0.2, 0.04).ball(0.022, 0xd8c9a0, s * 0.08, 0.2, 0.25); F.cyl(0.03, 0.03, 0.006, 8, [ROUGE, 0x3a5a8a][(s + 1) / 2], s * 0.16, 0.136, 0.1); torche(m, s * 0.2, 0.2, 0.14); }                                          // poteaux sculptés, boucliers
    F.b(0.1, 0.006, 0.05, CHAUME[0], 0, 0.16, 0.15, { rx: 0.3 }); if (n >= 2) hutte(m, rng, -0.34, 0.18, 0.08); if (n >= 3) hutte(m, rng, 0.34, 0.2, 0.08, 0.3); if (n >= 4) for (const [a, b, c, d] of [[-0.5, 0.36, -0.14, 0.44], [0.14, 0.44, 0.5, 0.36]]) palissade(m, a, b, c, d, 0.08);
    if (n >= 5) { m.body.box(0.012, 0.3, 0.012, BRUN, { x: 0.3, y: 0.04, z: -0.3 }); m.body.box(0.1, 0.1, 0.1, BRUN, { x: 0.3, y: 0.3, z: -0.3 }); m.body.cone(0.09, 0.07, 4, CHAUME[1], { x: 0.3, y: 0.4, z: -0.3, ry: 0.785 }); }
    m.body.box(0.004, 0.2, 0.004, BOIS, { x: 0, y: 0.04, z: 0.3 }); m.body.box(0.04, 0.02, 0.012, OR, { x: 0, y: 0.24, z: 0.3 }); A(m, 'enseigne', geoDe(g => { g.box(0.05, 0.07, 0.004, ROUGE, { y: -0.035 }); g.box(0.05, 0.01, 0.005, OR, { y: -0.07 }); }), balance(0, 0.23, 0.3, 0.2, 2.4));     // enseigne au sanglier
    A(m, 'chef', gaulois(0x8a3ab0), trajet([[0, 0.06], [0.1, 0.24], [-0.1, 0.24]], 0.012, 0.04)); A(m, 'garde', gaulois(0x8a3a2a), trajet([[-0.12, 0.2], [-0.12, 0.28]], 0.006, 0.04)); A(m, 'garde2', gaulois(0x3a5a8a), trajet([[0.12, 0.28], [0.12, 0.2]], 0.006, 0.04));
    A(m, 'messager', cavalier(0x6a8a4a), trajet([[0, 0.9], [0, 0.6]], 0.03, 0)); A(m, 'druide', druide(), trajet([[-0.3, 0.3], [-0.06, 0.26]], 0.01, 0.04)); A(m, 'corbeaux', oiseaux(0x2a2730, 0.2), { pivot: [0, 0.5, -0.14], speed: 0.8 }); tonneaux(m, 0.3, 0.06, 2); sacs(m, -0.3, 0.0, 3);
    return m;
  },
  grenier(rng, v) {
    const m = M(); for (const [i, [x, z]] of [[-0.3, -0.2], [0.14, -0.3], [0.36, 0.1], [-0.16, 0.24]].slice(0, 3 + (v % 2)).entries()) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.cyl(0.012, 0.014, 0.1, 5, BRUN, { x: x + a * 0.07, z: z + b * 0.05 }); const F = cadre(m, x, z, 0, 0.1); F.b(0.19, 0.012, 0.15, BOIS).b(0.17, 0.08, 0.13, rng.pick(MURS), 0, 0, 0.012).toit(0.21, 0.19, 0.11, rng.pick(CHAUME), 0, 0, 0.09); m.body.seg([x - 0.03, 0, z + 0.14], [x - 0.03, 0.11, z + 0.07], 0.004, BOIS); m.body.seg([x + 0.01, 0, z + 0.14], [x + 0.01, 0.11, z + 0.07], 0.004, BOIS); if (i === 0) F.b(0.03, 0.05, 0.006, BRUN, 0, 0.066, 0.015); } // greniers sur pilotis, échelles
    sacs(m, 0.1, 0.1, 6); sacs(m, -0.44, 0.1, 4); for (const [x, z] of [[0.5, -0.3], [0.56, -0.16]]) m.body.cone(0.05, 0.08, 8, 0xd8b85a, { x, z }); m.body.cyl(0.05, 0.05, 0.016, 10, PIERRE, { x: 0.1, y: 0.0, z: 0.44 }); A(m, 'meule', geoDe(g => { g.cyl(0.045, 0.045, 0.014, 10, 0xa8a294); g.box(0.07, 0.006, 0.006, BOIS, { x: 0.03, y: 0.01 }); }), { pivot: [0.1, 0.022, 0.44], speed: 1.5 });
    A(m, 'meuniere', gauloise(), trajet([[0.18, 0.44], [0.19, 0.45]], 0.002, 0)); A(m, 'porteur', gaulois(), trajet([[0.1, 0.14], [-0.3, -0.04]], 0.016, 0)); A(m, 'chat', bete(0xd8a050, 0xd8a050, 0.5), trajet([[-0.3, 0.0], [0.0, -0.1], [0.1, 0.06]], 0.03, 0, { loop: true })); A(m, 'moineaux', oiseaux(0x8a6a4a, 0.1), { pivot: [0.1, 0.1, 0.12], speed: 1.8 });
    A(m, 'chariot', charrette(0xd8b85a), trajet(tour6(0.76), 0.03, 0, { loop: true })); arbre(m, -0.6, -0.5, 1);
    return m;
  },
  ferme(rng, v) {
    const m = M(); rangs(m, [0xe2c25a, 0xd8b84a, 0xc8a84a], { zmin: 0.14, r: 0.012, cone: true, h: 0.05, pas: 0.07, ecart: 0.03, terre: 0x8a6a3a }); maisonG(m, rng, -0.3, -0.4, 0.1, 0.3, 0.16, { porteX: -0.06 }); hutte(m, rng, 0.1, -0.46, 0.08, 0.3); m.emitters.push({ x: -0.3, y: 0.2, z: -0.4, type: 'smoke', rate: 0.3 });
    enclos(m, 0.5, -0.2, 0.3, 0.24); enclos(m, -0.6, -0.1, 0.14, 0.14); m.body.cone(0.06, 0.09, 8, 0xd8b85a, { x: 0.2, z: -0.16 }); feu(m, -0.08, -0.2, 0.3); sacs(m, -0.3, -0.2, 3);
    A(m, 'boeufs', troupeau(0xb08050, 0x8a5a3a, 3, 1.2), trajet([[0.44, -0.2], [0.56, -0.14], [0.5, -0.26]], 0.004, 0, { loop: true })); A(m, 'cochon', bete(0xd8a8a0, 0xb88880, 0.8), trajet([[-0.62, -0.12], [-0.56, -0.08], [-0.6, -0.06]], 0.006, 0, { loop: true })); A(m, 'poules', poules(), trajet([[0.0, -0.3], [0.08, -0.24], [-0.02, -0.2]], 0.012, 0, { loop: true }));
    A(m, 'araire', geoDe(g => { g.box(0.016, 0.022, 0.05, 0xb08050, { y: 0.016, z: 0.06 }); g.box(0.004, 0.004, 0.07, BOIS, { y: 0.02 }); g.box(0.011, 0.03, 0.008, 0x6a8a4a, { z: -0.04 }); g.ball(0.007, 0xf0c8a0, { y: 0.037, z: -0.04 }, 0); }), trajet([[-0.5, 0.24], [0.5, 0.24], [0.5, 0.4], [-0.5, 0.4]], 0.014, 0.008, { loop: true })); // labour à l'araire
    A(m, 'moissonneuse', gauloise(0xc8a050), trajet([[-0.3, 0.56], [0.3, 0.56]], 0.01, 0.008)); A(m, 'fermier', gaulois(), trajet([[-0.3, -0.28], [0.2, -0.24], [0.4, -0.06]], 0.016, 0)); A(m, 'oiseaux', oiseaux(0x4a4654, 0.16), { pivot: [0.1, 0.2, 0.4], speed: 1 });
    return m;
  },
  forge(rng, v) {
    const m = M(), F = cadre(m, -0.1, -0.16); F.toit(0.36, 0.26, 0.12, rng.pick(CHAUME), 0, 0, 0.1); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.cyl(0.012, 0.014, 0.1, 5, BRUN, a * 0.16, b * 0.11); F.b(0.34, 0.07, 0.012, MURS[1], 0, -0.11);                               // atelier ouvert
    m.body.cyl(0.05, 0.06, 0.09, 8, 0xa0583e, { x: -0.18, z: -0.2 }); m.neon.box(0.03, 0.02, 0.008, 0xff7a2a, { x: -0.18, y: 0.03, z: -0.142 }); m.emitters.push({ x: -0.18, y: 0.12, z: -0.2, type: 'dark', rate: 1.2 }); m.body.cyl(0.02, 0.026, 0.03, 6, BOIS, { x: -0.02, z: -0.12 }); m.body.box(0.04, 0.014, 0.018, FER, { x: -0.02, y: 0.03, z: -0.12 });
    A(m, 'marteau', outil(), frappe(-0.02, 0.05, -0.08, 5, Math.PI)); A(m, 'forgeron', gaulois(0x4a4654), trajet([[-0.02, -0.06], [-0.01, -0.05]], 0.002, 0)); A(m, 'soufflet', geoDe(g => { g.box(0.04, 0.022, 0.07, 0x8a5a3a); g.box(0.05, 0.005, 0.08, BOIS, { y: 0.022 }); }), (t, o) => o.makeScale(1, 0.6 + Math.abs(Math.sin(t * 2.4)) * 0.6, 1).setPosition(-0.26, 0.02, -0.1));
    A(m, 'etincelles', geoDe(g => { for (let k = 0; k < 4; k++) g.box(0.004, 0.004, 0.004, 0xffc060, { x: (k - 1.5) * 0.012, y: (k % 2) * 0.012 }); }), { glow: true, move: (t, o) => (Math.sin(t * 5) > 0.6 ? o.makeTranslation(-0.02, 0.05, -0.12) : o.makeScale(0, 0, 0)) });
    for (let k = 0; k < 4; k++) m.body.box(0.004, 0.09, 0.012, 0xb8bcc6, { x: 0.2 + k * 0.03, y: 0.0, z: -0.3, rz: 0.12 }); for (let k = 0; k < 3; k++) m.body.cyl(0.03, 0.03, 0.006, 8, [ROUGE, 0x3a5a8a, 0x6a8a4a][k], { x: 0.3, y: 0.03 + k * 0.0, z: -0.1 + k * 0.07, rz: Math.PI / 2 - 0.3 }); // épées, boucliers
    m.body.cone(0.07, 0.05, 7, 0x2a2730, { x: -0.44, z: 0.1 }); m.body.cone(0.05, 0.04, 7, 0xb0603a, { x: -0.3, z: 0.2 }); hutte(m, rng, 0.4, 0.34, 0.08, 0.3); torche(m, 0.1, 0.06); tonneaux(m, 0.44, 0.06, 2); arbre(m, -0.6, 0.46, 1);
    A(m, 'guerrier', gaulois(0x8a3a2a), trajet([[0.6, 0.6], [0.2, 0.1]], 0.016, 0)); A(m, 'apprenti', enfant(0x8a6a4a), trajet([[-0.4, 0.14], [-0.2, -0.06]], 0.03, 0)); A(m, 'chariot', charrette(0xb0603a), trajet(tour6(0.78), 0.03, 0, { loop: true }));
    return m;
  },
  potier(rng, v) {
    const m = M(); m.body.cyl(0.11, 0.13, 0.08, 10, 0xb7634a, { x: 0.26, z: -0.26 }); m.body.ball(0.11, 0xa8553c, { x: 0.26, y: 0.08, z: -0.26, sy: 0.8 }, 1); m.body.box(0.05, 0.04, 0.012, NOIR, { x: 0.26, y: 0.01, z: -0.135 }); m.neon.box(0.03, 0.02, 0.008, 0xff7a2a, { x: 0.26, y: 0.014, z: -0.13 }); m.emitters.push({ x: 0.26, y: 0.2, z: -0.26, type: 'smoke', rate: 1.4 }); // four
    maisonG(m, rng, -0.26, -0.3, 0.1, 0.3, 0.16, { porteX: -0.06 }); const F = cadre(m, -0.1, 0.1); F.toit(0.3, 0.2, 0.09, rng.pick(CHAUME), 0, 0, 0.09); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.cyl(0.01, 0.012, 0.09, 5, BRUN, a * 0.13, b * 0.08);
    A(m, 'tour', geoDe(g => { g.cyl(0.03, 0.03, 0.008, 10, BOIS); g.cyl(0.014, 0.01, 0.03, 8, 0xc98a5a, { y: 0.008 }); }), { pivot: [-0.1, 0.03, 0.1], speed: 5 }); m.body.cyl(0.008, 0.01, 0.03, 5, BOIS, { x: -0.1, z: 0.1 }); A(m, 'potier', gaulois(0xb08050), trajet([[-0.04, 0.1], [-0.03, 0.11]], 0.002, 0));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const x = 0.16 + k * 0.045, z = 0.2 + r * 0.06; (k + r) % 3 ? m.body.cyl(0.012, 0.008, 0.024 + (k % 2) * 0.01, 6, [0xc98a5a, 0xb7634a, 0xd8a070][(k + r) % 3], { x, z }) : m.body.cone(0.012, 0.035, 6, 0xc98a5a, { x, y: 0.035, z, rx: Math.PI }); }   // poteries à sécher
    m.body.cone(0.07, 0.04, 7, 0xb08a70, { x: -0.44, z: 0.3 }); m.body.box(0.12, 0.02, 0.08, BOIS, { x: -0.4, z: 0.06 }); m.body.box(0.1, 0.004, 0.06, 0x9a7a5a, { x: -0.4, y: 0.02, z: 0.06 }); grumes(m, 0.5, -0.02, 4, 0.14); arbre(m, -0.6, -0.5, 1);
    A(m, 'petrisseur', outil(BOIS), frappe(-0.4, 0.03, 0.1, 2.4)); A(m, 'porteuse', gauloise(), trajet([[0.0, 0.14], [0.2, 0.3], [0.3, -0.1]], 0.016, 0)); A(m, 'marchand', charrette(0xc98a5a), trajet([[0.4, 0.5], [0.7, 0.4], [0.85, 0.2]], 0.025, 0, { flip: false })); A(m, 'enfant', enfant(0xc8a050), trajet(tour6(0.5), 0.05, 0, { loop: true }));
    return m;
  },
  sanctuaire(rng, v) {
    const m = M(), R = 0.5; for (const [a, b, c, d] of [[-R, -R, R, -R], [R, -R, R, R], [-R, R, -R, -R], [-R, R, -0.12, R], [0.12, R, R, R]]) palissade(m, a, b, c, d, 0.08); m.body.box(R * 2 + 0.16, 0.006, R * 2 + 0.16, 0x8a9a5a, {});                                              // enclos sacré, fossé
    m.body.cyl(0.03, 0.045, 0.22, 7, 0x6a4a30, { z: -0.16 }); for (const [x, y, z, r] of [[0, 0.3, -0.16, 0.16], [0.1, 0.26, -0.1, 0.1], [-0.1, 0.27, -0.2, 0.11], [0.02, 0.4, -0.2, 0.1]]) m.body.ball(r, [0x5a8a3a, 0x6a9a40, 0x4f7a34][Math.round(r * 30) % 3], { x, y, z }, 1);        // le chêne sacré
    m.body.box(0.16, 0.05, 0.1, PIERRE, { z: 0.14 }); m.body.box(0.18, 0.012, 0.12, 0xa8a294, { y: 0.05, z: 0.14 }); m.neon.cone(0.016, 0.04, 5, 0xffa040, { y: 0.062, z: 0.14 }); m.emitters.push({ x: 0, y: 0.12, z: 0.14, type: 'smoke', rate: 0.7 });                                     // autel
    for (let k = 0; k < 6 + (v % 3); k++) { const a = k * 1.05 + 0.3; m.body.box(0.03, 0.1 + (k % 3) * 0.03, 0.026, k % 2 ? 0xa8a294 : 0x9a9488, { x: Math.cos(a) * 0.36, z: Math.sin(a) * 0.36, ry: a }); } for (const s of [-1, 1]) { m.body.cyl(0.014, 0.018, 0.18, 6, BRUN, { x: s * 0.12, z: R }); m.body.ball(0.02, 0xe8e2d0, { x: s * 0.12, y: 0.2, z: R }, 0); torche(m, s * 0.24, 0.3, 0.12); }
    m.body.box(0.26, 0.012, 0.014, BRUN, { y: 0.18, z: R }); for (let k = 0; k < 3; k++) m.body.cyl(0.02, 0.02, 0.005, 8, [ROUGE, 0x3a5a8a, OR][k], { x: -0.3 + k * 0.05, y: 0.04, z: -0.4, rx: 1.2 });                                                                                  // portique aux crânes, offrandes
    A(m, 'druide', druide(), trajet([[0, 0.24], [0.14, 0.14], [0, 0.04], [-0.14, 0.14]], 0.01, 0, { loop: true })); A(m, 'serpe', geoDe(g => g.add(new THREE.TorusGeometry(0.012, 0.003, 4, 8, Math.PI), OR)), balance(0.04, 0.24, -0.02, 0.6, 1.6)); A(m, 'fideles', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.011, 0.022, 0.008, [0x6a8a4a, 0xa85a4a, 0x6a7a9a][k], { x: (k - 1) * 0.03 }); g.ball(0.007, 0xf0c8a0, { x: (k - 1) * 0.03, y: 0.03 }, 0); } }), (t, o) => o.makeScale(1, 1 - Math.max(0, Math.sin(t * 0.8)) * 0.3, 1).setPosition(0, 0, 0.3));
    A(m, 'corbeaux', oiseaux(0x2a2730, 0.2), { pivot: [0, 0.5, -0.16], speed: 0.8 }); A(m, 'gui', oiseaux(0xe8e2d0, 0.06), { pivot: [0, 0.2, -0.16], speed: 0.3 }); A(m, 'pelerin', gaulois(), trajet([[0, 0.9], [0, 0.56]], 0.014, 0));
    m.height = 0.56; return m;
  },
  oppidum(rng, v) {
    const m = M(), c = 0xb8a888; for (const s of [-1, 1]) { m.body.box(0.56, 0.16, 0.14, c, { x: s * 0.5, z: 0.1 }); for (let k = 0; k < 5; k++) for (let r = 0; r < 3; r++) m.body.box(0.02, 0.02, 0.146, BRUN, { x: s * 0.5 - 0.22 + k * 0.11 + (r % 2) * 0.05, y: 0.02 + r * 0.05, z: 0.1 }); m.body.box(0.56, 0.012, 0.16, 0x8fb63c, { x: s * 0.5, y: 0.16, z: 0.1 }); palissade(m, s * 0.24, 0.17, s * 0.78, 0.17, 0.05); // murus gallicus : pierre et poutres
      m.body.box(0.14, 0.26, 0.16, c, { x: s * 0.16, z: 0.1 }); m.body.box(0.16, 0.012, 0.18, BOIS, { x: s * 0.16, y: 0.26, z: 0.1 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.01, 0.07, 0.01, BRUN, { x: s * 0.16 + a * 0.07, y: 0.26, z: 0.1 + b * 0.08 }); m.body.cone(0.13, 0.08, 4, CHAUME[1], { x: s * 0.16, y: 0.33, z: 0.1, ry: 0.785 }); torche(m, s * 0.1, 0.24, 0.12); } // tours de la porte
    m.body.box(0.2, 0.012, 0.1, BOIS, { y: 0.2, z: 0.1 }); m.body.box(0.18, 0.012, 0.6, 0xb39a72, { z: 0.1 }); for (const s of [-1, 1]) A(m, 'vantail' + s, geoDe(g => { g.box(0.085, 0.16, 0.012, BRUN, { x: 0.042 * s, y: 0.08 }); g.box(0.085, 0.008, 0.014, FER, { x: 0.042 * s, y: 0.05 }); }), (t, o) => o.makeRotationY(s * (0.2 + Math.max(0, Math.sin(t * 0.3)) * 1.1)).setPosition(-s * 0.09, 0, 0.16)); // la porte s'ouvre
    for (let k = 0; k < 2 + (v % 2); k++) hutte(m, rng, -0.4 + k * 0.4, -0.34, 0.08, k === 0 ? 0.3 : 0); A(m, 'guetteur', gaulois(0x8a3a2a), trajet([[-0.7, 0.1], [-0.3, 0.1]], 0.012, 0.172)); A(m, 'guetteur2', gaulois(0x3a5a8a), trajet([[0.7, 0.1], [0.3, 0.1]], 0.012, 0.172));
    A(m, 'garde', gaulois(0x8a3a2a), trajet([[-0.06, 0.3], [-0.06, 0.4]], 0.006, 0)); A(m, 'chariot', charrette(0xb08a5a), trajet([[0, 0.9], [0, -0.3]], 0.03, 0, { flip: false })); A(m, 'cavalier', cavalier(0x6a8a4a), trajet([[0.02, -0.4], [0.02, 0.9]], 0.05, 0, { flip: false })); A(m, 'carnyx', geoDe(g => { g.box(0.004, 0.07, 0.004, OR, { y: 0.035 }); g.box(0.004, 0.012, 0.02, OR, { y: 0.07, z: 0.008 }); }), balance(-0.16, 0.28, 0.14, 0.2, 1.4));
    A(m, 'corbeaux', oiseaux(0x2a2730, 0.2), { pivot: [0, 0.5, 0.1], speed: 0.8 }); drapeau(m, 0.16, 0.34, 0.1, undefined, 0.1); m.height = 0.5;
    return m;
  },
  tour(rng, v) {
    const m = M(), h = 0.34 + (v % 2) * 0.08; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { m.body.seg([a * 0.1, 0, b * 0.1], [a * 0.07, h, b * 0.07], 0.01, BRUN); m.body.seg([a * 0.1, 0, b * 0.1], [-a * 0.07 * (b > 0 ? 1 : -1), h * 0.5, b * 0.085], 0.005, BOIS); } for (const y of [h * 0.5, h]) m.body.box(0.16, 0.01, 0.16, BOIS, { y }); // tour de rondins
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m.body.box(a ? 0.01 : 0.17, 0.05, a ? 0.17 : 0.01, 0x9a6a42, { x: a * 0.08, y: h + 0.01, z: b * 0.08 }); m.body.cone(0.15, 0.1, 4, rng.pick(CHAUME), { y: h + 0.1, ry: 0.785 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.008, 0.1, 0.008, BRUN, { x: a * 0.07, y: h, z: b * 0.07 });
    m.body.seg([0.03, 0, 0.16], [0.03, h, 0.08], 0.005, BOIS); m.body.seg([-0.03, 0, 0.16], [-0.03, h, 0.08], 0.005, BOIS); for (let k = 1; k < 7; k++) m.body.box(0.06, 0.004, 0.004, BOIS, { y: k * h / 7, z: 0.16 - k * 0.08 / 7 });                                                    // échelle
    A(m, 'guetteur', gaulois(0x8a3a2a), (t, o) => o.makeRotationY(t * 0.3).setPosition(Math.sin(t * 0.3) * 0.04, h + 0.01, Math.cos(t * 0.3) * 0.04)); A(m, 'carnyx', geoDe(g => { g.box(0.004, 0.08, 0.004, OR, { y: 0.04 }); g.box(0.004, 0.012, 0.02, OR, { y: 0.08, z: 0.008 }); }), balance(0.05, h + 0.02, 0.05, 0.2, 1.4));
    hutte(m, rng, 0.36, -0.24, 0.08, 0.3); palissade(m, -0.5, 0.36, -0.14, 0.46, 0.07); palissade(m, 0.14, 0.46, 0.5, 0.36, 0.07); feu(m, -0.24, 0.16); for (let k = 0; k < 3; k++) m.body.box(0.003, 0.1, 0.003, BRUN, { x: -0.4 + k * 0.012, z: -0.1, rz: (k - 1) * 0.15 }); grumes(m, 0.3, 0.2, 4, 0.14);
    A(m, 'guerriers', geoDe(g => { for (let k = 0; k < 4; k++) { const x = (k % 2) * 0.026, z = (k >> 1) * 0.028; g.box(0.012, 0.03, 0.009, [0x8a3a2a, 0x3a5a8a, 0x6a8a4a, 0xc8a050][k], { x, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); g.cyl(0.012, 0.012, 0.004, 8, [ROUGE, 0x3a5a8a][k % 2], { x: x - 0.01, y: 0.018, z, rz: Math.PI / 2 }); } }), trajet(tour6(0.5), 0.02, 0, { loop: true }));
    A(m, 'eclaireur', cavalier(0x6a8a4a), trajet([[0.85, 0.2], [0.3, 0.1], [0.1, 0.24]], 0.05, 0)); A(m, 'corbeaux', oiseaux(0x2a2730, 0.18), { pivot: [0, h + 0.3, 0], speed: 0.8 }); drapeau(m, 0, h + 0.2, 0, undefined, 0.1); m.height = h + 0.34;
    return m;
  },
  marcheG(rng, v) { // le marché : étals sous auvents de toile, paniers, bêtes à vendre, chalands qui tournent
    const m = M(); for (let k = 0; k < 5; k++) { const a = k * 1.257 + 0.3; etal(m, Math.cos(a) * 0.42, Math.sin(a) * 0.42, -a + Math.PI / 2, [0x8a3a2a, 0x3a5a8a, 0x6a8a4a, 0xc9a24a, 0x8a3ab0][k]); A(m, 'marchand' + k, gaulois([0xb08050, 0x6a8a4a, 0x8a3a2a][k % 3]), trajet([[Math.cos(a) * 0.52, Math.sin(a) * 0.52], [Math.cos(a + 0.1) * 0.52, Math.sin(a + 0.1) * 0.52]], 0.004, k)); }
    hutte(m, rng, 0, -0.02, 0.1, 0); for (let k = 0; k < 6; k++) { const a = k * 1.05; m.body.cyl(0.016, 0.012, 0.016, 6, 0xc9a85a, { x: Math.cos(a) * 0.2, z: Math.sin(a) * 0.2 }); m.body.ball(0.008, [0xb5552a, 0xe0c070, 0x6a8a4a][k % 3], { x: Math.cos(a) * 0.2, y: 0.018, z: Math.sin(a) * 0.2 }, 0); }
    torche(m, -0.2, 0.64); torche(m, 0.2, 0.64); tonneaux(m, -0.62, 0.3, 3); A(m, 'chalands', geoDe(g => { for (let k = 0; k < 6; k++) { const a = k * 1.05; g.box(0.011, 0.024, 0.008, [0x6a8a4a, 0x8a3a2a, 0x3a5a8a, 0xb08050][k % 4], { x: Math.cos(a) * 0.3, z: Math.sin(a) * 0.3 }); g.ball(0.007, 0xf0c8a0, { x: Math.cos(a) * 0.3, y: 0.031, z: Math.sin(a) * 0.3 }, 0); } }), (t, o) => o.makeRotationY(t * 0.12).setPosition(0, 0.012 + Math.abs(Math.sin(t * 5)) * 0.002, 0));
    A(m, 'cochon', bete(0xd8a8a0, 0xd8a8a0, 0.7), trajet([[0.6, 0.3], [0.66, 0.4], [0.56, 0.44]], 0.01, 0, { loop: true })); A(m, 'chariot', charrette(0xc9a85a), trajet(tour6(0.8), 0.03, 0, { loop: true })); A(m, 'porteuse', gauloise(), trajet([[-0.6, -0.3], [-0.2, -0.3], [0.2, -0.36]], 0.02, 0));
    return m;
  },
  taverne(rng, v) {
    const m = M(); maisonG(m, rng, -0.1, -0.22, 0.05, 0.46, 0.22, { h: 0.08, porteX: 0.08 }); m.emitters.push({ x: -0.1, y: 0.26, z: -0.22, type: 'smoke', rate: 0.6 }); for (let k = 0; k < 6; k++) m.body.cyl(0.026, 0.026, 0.06, 8, BOIS, { x: -0.44 + (k % 3) * 0.06, y: 0.026 + (k > 2 ? 0.052 : 0), z: 0.0, rz: Math.PI / 2 });
    m.body.cyl(0.05, 0.04, 0.05, 8, 0x4a4654, { x: 0.3, y: 0.02, z: -0.04 }); feu(m, 0.3, -0.04, 0.5); m.emitters.push({ x: 0.3, y: 0.1, z: -0.04, type: 'steam', rate: 0.8 }); for (const s of [-1, 1]) m.body.box(0.006, 0.09, 0.006, BOIS, { x: 0.3 + s * 0.07, z: -0.04 }); m.body.box(0.15, 0.006, 0.006, BOIS, { x: 0.3, y: 0.09, z: -0.04 }); // chaudron de cervoise
    for (const [x, z] of [[-0.2, 0.24], [0.1, 0.32], [0.36, 0.26]]) { m.body.box(0.12, 0.008, 0.05, BOIS, { x, y: 0.03, z }); for (const s of [-1, 1]) { m.body.box(0.006, 0.03, 0.04, BOIS, { x: x + s * 0.05, z }); m.body.cyl(0.014, 0.016, 0.03, 6, 0x9a6a42, { x: x + s * 0.03, z: z + 0.05 }); } m.body.cyl(0.006, 0.005, 0.012, 6, 0xd8d2c8, { x: x + 0.02, y: 0.038, z }); } // tables, billots
    torche(m, -0.3, 0.1); torche(m, 0.2, 0.1); tonneaux(m, 0.5, 0.04, 3); arbre(m, -0.6, 0.44, 1.1); m.body.box(0.004, 0.12, 0.004, BOIS, { x: 0.02, z: -0.06 }); A(m, 'enseigne', geoDe(g => { g.cyl(0.014, 0.012, 0.03, 6, BOIS, { y: -0.04 }); }), balance(0.02, 0.12, -0.04, 0.3, 2.5, 'z'));
    A(m, 'brasseur', gaulois(0xb08050), trajet([[0.24, 0.02], [0.36, 0.02]], 0.006, 0)); A(m, 'louche', outil(BOIS), frappe(0.3, 0.07, 0.0, 1.6)); A(m, 'serveuse', gauloise(), trajet([[0.0, -0.08], [-0.2, 0.18], [0.1, 0.26], [0.36, 0.2]], 0.025, 0)); A(m, 'buveurs', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.011, 0.022, 0.008, [0x6a8a4a, 0x8a3a2a, 0x3a5a8a][k], { x: (k - 1) * 0.03 }); g.ball(0.007, 0xf0c8a0, { x: (k - 1) * 0.03, y: 0.03 }, 0); } }), (t, o) => o.makeRotationZ(Math.sin(t * 2) * 0.05).setPosition(0.1, 0.012, 0.38));
    A(m, 'barde', gaulois(0x3a5a8a), trajet([[-0.2, 0.32], [-0.19, 0.33]], 0.002, 0)); A(m, 'chien', bete(0x8a5a3a, 0x8a5a3a, 0.7), trajet([[-0.3, 0.4], [0.2, 0.44], [0.4, 0.36]], 0.05, 0, { loop: true })); A(m, 'chariot', charrette(BOIS), trajet(tour6(0.8), 0.03, 0, { loop: true }));
    return m;
  },
  pecheurs(rng, v) {
    const m = M(); m.body.box(0.1, 0.012, 0.5, BOIS, { x: 0.1, y: 0.012, z: 0.72 }); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) m.body.cyl(0.008, 0.008, 0.16, 5, BRUN, { x: 0.1 + s * 0.05, y: -0.12, z: 0.56 + k * 0.13 });
    hutte(m, rng, -0.3, -0.26, 0.09, 0.4); hutte(m, rng, 0.3, -0.3, 0.08); if (v % 2) maisonG(m, rng, 0.0, -0.44, 0, 0.22, 0.12, {}); for (let k = 0; k < 3; k++) m.body.box(0.006, 0.1, 0.006, BOIS, { x: -0.4 + k * 0.16, z: 0.24 }); m.body.box(0.34, 0.004, 0.004, BOIS, { x: -0.24, y: 0.1, z: 0.24 });
    A(m, 'filet', geoDe(g => { g.box(0.3, 0.07, 0.003, 0x8a8a6a, { y: -0.035 }); }), balance(-0.24, 0.1, 0.24, 0.15, 1.8)); m.body.box(0.2, 0.004, 0.004, BOIS, { x: 0.4, y: 0.07, z: 0.1 }); for (const x of [0.3, 0.5]) m.body.box(0.005, 0.07, 0.005, BOIS, { x, z: 0.1 }); for (let k = 0; k < 6; k++) m.body.box(0.008, 0.03, 0.003, 0xb8bcc6, { x: 0.32 + k * 0.032, y: 0.04, z: 0.1 });
    feu(m, 0.0, 0.0, 0.4); for (let k = 0; k < 3; k++) m.body.cyl(0.02, 0.016, 0.03, 8, 0xb08a5a, { x: -0.06 + k * 0.05, z: 0.42 }); m.body.box(0.04, 0.016, 0.12, 0x8a5a3a, { x: -0.5, y: 0.01, z: 0.5, ry: 0.5, rz: 0.4 });
    A(m, 'pirogue', geoDe(g => { g.box(0.03, 0.014, 0.12, 0x7a5236); g.box(0.011, 0.03, 0.008, 0x6a8a4a, { y: 0.01 }); g.ball(0.007, 0xf0c8a0, { y: 0.046 }, 0); g.box(0.004, 0.004, 0.08, BOIS, { x: 0.02, y: 0.03, rx: 0.5 }); }), (t, o) => { const a = t * 0.25; return o.makeRotationY(-a + Math.PI).setPosition(0.1 + Math.cos(a) * 0.5, -0.11, 1.5 + Math.sin(a) * 0.3); });
    A(m, 'barque', geoDe(g => { g.box(0.03, 0.014, 0.1, 0x8a5a3a); }), tangue(0.2, -0.11, 0.84, 0.1)); A(m, 'pecheur', gaulois(0x3a5a8a), trajet([[0.1, 0.5], [0.1, 0.92]], 0.016, 0.024)); A(m, 'pecheuse', gauloise(0x5a7a9a), trajet([[-0.3, -0.14], [-0.1, 0.3], [0.3, 0.2]], 0.016, 0)); A(m, 'mouettes', oiseaux(BLANC, 0.2), { pivot: [0.1, 0.3, 0.8], speed: -0.8 });
    A(m, 'chat', bete(0xd8a050, 0xd8a050, 0.5), trajet([[0.3, 0.16], [0.5, 0.16]], 0.02, 0)); A(m, 'enfant', enfant(0xc8a050), trajet(tour6(0.2), 0.05, 0, { loop: true }));
    return m;
  },
};

export const ROME = {
  domus(rng, v) {
    const m = M(); [[-0.3, -0.24, 0.1], [0.3, -0.2, -0.2], [0.0, 0.3, 0.05], [-0.4, 0.3, 1.2]].slice(0, 3 + (v % 2)).forEach(([x, z, ry], i) => {
      const F = cadre(m, x, z, ry), mur = rng.pick(MURS), toit = rng.pick(TUILE), w = 0.3, d = 0.26; for (const [lx, lz, bw, bd] of [[0, -d / 2 + 0.035, w, 0.07], [0, d / 2 - 0.035, w, 0.07], [-w / 2 + 0.035, 0, 0.07, d - 0.14], [w / 2 - 0.035, 0, 0.07, d - 0.14]]) { F.b(bw, 0.09, bd, mur, lx, lz); bw > bd ? F.toit(bw + 0.02, bd + 0.02, 0.03, toit, lx, lz, 0.09) : F.toit(bw + 0.02, bd + 0.02, 0.03, toit, lx, lz, 0.09, true); } // quatre ailes autour de l'atrium
      F.b(w + 0.006, 0.012, d + 0.006, 0xd8a070, 0, 0, 0).b(w - 0.14, 0.004, d - 0.14, i % 2 ? EAU : 0x8fb63c, 0, 0, 0.004).b(0.03, 0.06, 0.008, BRUN, 0, d / 2 + 0.003).w(0.02, 0.02, 0.006, w * 0.3, d / 2 + 0.003, 0.05).w(0.02, 0.02, 0.006, -w * 0.3, d / 2 + 0.003, 0.05); if (i === 0) for (const s of [-1, 1]) F.cyl(0.008, 0.009, 0.06, 6, BLANC, s * 0.04, d / 2 + 0.03).b(0.1, 0.008, 0.03, toit, 0, d / 2 + 0.03, 0.06); });
    cypres(m, 0.62, 0.3); cypres(m, -0.02, -0.56, 1.1); cypres(m, 0.56, 0.44, 0.8); amphores(m, 0.3, 0.1); m.body.cyl(0.03, 0.035, 0.03, 8, PIERRE, { x: 0.3, z: 0.4 }); torche(m, 0.14, 0.08); torche(m, -0.14, -0.02);
    A(m, 'patricien', romain(), trajet(tour6(0.74), 0.022, 0, { loop: true })); A(m, 'matrone', romain(0xd8a8c8), trajet(tour6(0.68, -1), 0.018, 0, { loop: true })); A(m, 'esclave', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[0.3, 0.14], [0.0, 0.06], [-0.3, -0.06]], 0.02, 0)); A(m, 'litiere', geoDe(g => { g.box(0.03, 0.03, 0.06, ROUGE, { y: 0.03 }); g.box(0.034, 0.004, 0.064, OR, { y: 0.06 }); g.box(0.004, 0.004, 0.12, BOIS, { x: 0.016, y: 0.03 }); g.box(0.004, 0.004, 0.12, BOIS, { x: -0.016, y: 0.03 }); for (const z of [-0.055, 0.055]) { g.box(0.03, 0.03, 0.008, 0xb08050, { z }); } }), trajet(tour6(0.8), 0.03, 0, { loop: true }));
    A(m, 'enfant', enfant(BLANC), trajet(tour6(0.2), 0.05, 0, { loop: true })); A(m, 'colombes', oiseaux(BLANC, 0.14), { pivot: [0, 0.3, 0], speed: 0.9 });
    return m;
  },
  insula(rng, v) {
    const m = M(); [[-0.26, -0.14], [0.26, 0.08], [-0.02, 0.4]].forEach(([x, z], i) => { const F = cadre(m, x, z, rng.int(0, 2) * Math.PI / 3), w = 0.28, d = 0.22, h = 0.26 + rng() * 0.1 + (v % 2) * 0.04, mur = rng.pick(MURS);
      domusR(F, rng, w, d, h, { mur, etages: 4, porte: false, y: 0 }); F.b(w + 0.006, 0.07, d + 0.006, BRIQUE[0], 0, 0, 0); arcades(F, 4, w * 0.92, 0.04, 0, d / 2 + 0.004, 0.004); F.b(w * 0.9, 0.006, 0.04, rng.pick(TUILE), 0, d / 2 + 0.02, 0.07, { rx: 0.3 });                              // boutiques sous arcades, auvent
      for (let e = 1; e < 3; e++) { F.b(w * 0.5, 0.005, 0.02, BOIS, (i % 2 ? 1 : -1) * w * 0.2, d / 2 + 0.01, 0.07 + e * (h - 0.07) / 3.4); F.b(w * 0.5, 0.016, 0.003, BOIS, (i % 2 ? 1 : -1) * w * 0.2, d / 2 + 0.02, 0.07 + e * (h - 0.07) / 3.4); } });                                              // balcons de bois
    m.body.cyl(0.05, 0.055, 0.03, 8, PIERRE, { x: 0.02, z: 0.1 }); m.body.cyl(0.04, 0.04, 0.004, 8, EAU, { x: 0.02, y: 0.028, z: 0.1 }); amphores(m, 0.5, -0.36); amphores(m, -0.56, 0.3, 3); caisses(m, 0.56, 0.34, 2); torche(m, -0.56, -0.3); torche(m, 0.5, -0.14); etal(m, -0.5, -0.5, 0.6, ROUGE);
    A(m, 'plebeien', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet(tour6(0.76), 0.03, 0, { loop: true })); A(m, 'plebeienne', dame(0xc8a050), trajet(tour6(0.72, -1), 0.025, 0, { loop: true })); A(m, 'porteur', geoDe(g => { g.box(0.011, 0.03, 0.008, 0xb08050); g.ball(0.007, 0xf0c8a0, { y: 0.037 }, 0); g.cone(0.012, 0.035, 6, 0xc98a5a, { y: 0.075, rx: Math.PI }); }), trajet([[0.02, 0.16], [0.4, 0.3], [0.6, 0.1]], 0.02, 0));
    A(m, 'linge', linge(), balance(-0.02, 0.2, 0.14, 0.2, 2)); A(m, 'chariot', charrette(0xc98a5a), trajet(tour6(0.82), 0.035, 0, { loop: true })); A(m, 'enfants', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.008, 0.016, 0.006, [BLANC, ROUGE, 0xc8a050][k], { x: k * 0.02 }); g.ball(0.0055, 0xf0c8a0, { x: k * 0.02, y: 0.022 }, 0); } }), trajet(tour6(0.16), 0.06, 0, { loop: true })); A(m, 'pigeons', oiseaux(0x8a8f99, 0.16), { pivot: [0, 0.5, 0.1], speed: 0.8 });
    return m;
  },
  temple(rng, v) {
    const m = M(), F = cadre(m, 0, -0.1), w = 0.36, d = 0.56, n = 6 + (v % 2) * 2; pave(m, 0.9, 0.5, 0, 0.42, 0, 0xd8cdb4); for (let k = 0; k < 3; k++) F.b(w + 0.1 - k * 0.02, 0.02, d + 0.16 - k * 0.04, PIERRE, 0, 0.03 - k * 0.0, k * 0.02); F.b(w + 0.04, 0.03, d + 0.04, 0xe8e2d0, 0, 0, 0.06);       // podium à degrés
    F.b(w * 0.7, 0.2, d * 0.6, BLANC, 0, -0.06, 0.09); for (let k = 0; k < n; k++) for (const s of [-1, 1]) F.cyl(0.013, 0.015, 0.2, 8, BLANC, s * w / 2, -d / 2 + (k + 0.5) * d / n, 0.09); for (let k = 0; k < 4; k++) { F.cyl(0.013, 0.015, 0.2, 8, BLANC, -w / 2 + (k + 0.5) * w / 4, d / 2, 0.09); }
    F.b(w + 0.06, 0.03, d + 0.06, BLANC, 0, 0, 0.29).toit(w + 0.08, d + 0.08, 0.09, TUILE[0], 0, 0, 0.32, true).b(w * 0.5, 0.04, 0.006, [ROUGE, 0x3a5a8a, OR][v % 3], 0, d / 2 + 0.035, 0.335).b(0.05, 0.1, 0.008, 0x7a5a2a, 0, d * 0.24 + 0.003, 0.09).ball(0.014, OR, 0, d / 2 + 0.04, 0.41);          // entablement, fronton peint, acrotère
    m.body.box(0.1, 0.05, 0.07, BLANC, { z: 0.42 }); m.neon.cone(0.014, 0.036, 5, 0xffa040, { y: 0.05, z: 0.42 }); m.emitters.push({ x: 0, y: 0.1, z: 0.42, type: 'smoke', rate: 0.6 }); for (const s of [-1, 1]) { m.body.box(0.04, 0.06, 0.04, PIERRE, { x: s * 0.26, z: 0.34 }); m.body.box(0.016, 0.06, 0.014, OR, { x: s * 0.26, y: 0.06, z: 0.34 }); m.body.ball(0.01, OR, { x: s * 0.26, y: 0.13, z: 0.34 }, 0); torche(m, s * 0.14, 0.3, 0.12); cypres(m, s * 0.56, -0.2, 1.2); cypres(m, s * 0.6, 0.1); } // autel, statues
    A(m, 'pretre', romain(), trajet([[0, 0.34], [0.08, 0.42], [0, 0.5], [-0.08, 0.42]], 0.01, 0, { loop: true })); A(m, 'vestales', geoDe(g => { for (let k = 0; k < 3; k++) { g.cone(0.011, 0.03, 6, BLANC, { x: (k - 1) * 0.03 }); g.ball(0.007, 0xf0c8a0, { x: (k - 1) * 0.03, y: 0.037 }, 0); } }), trajet([[0, 0.8], [0, 0.56]], 0.012, 0));
    A(m, 'fidele', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[0.4, 0.6], [0.14, 0.46]], 0.014, 0)); A(m, 'boeuf', bete(BLANC, BLANC, 1.3), trajet([[-0.5, 0.6], [-0.14, 0.46]], 0.008, 0)); A(m, 'colombes', oiseaux(BLANC, 0.2), { pivot: [0, 0.5, -0.1], speed: 0.8 }); m.height = 0.5;
    return m;
  },
  forum(rng, v) {
    const m = M(), n = (v % 5) + 1; m.body.box(1.0, 0.008, 0.9, 0xd8cdb4, {}); const F = cadre(m, 0, -0.36); domusR(F, rng, 0.56 + n * 0.03, 0.2, 0.16 + n * 0.012, { mur: BLANC, porte: false, etages: 2 }); colonnade(F, 6 + (n > 3 ? 2 : 0), 0.5 + n * 0.03, 0.12, 0, 0.13); F.b(0.06, 0.09, 0.008, BRUN, 0, 0.103); // basilique
    for (const s of [-1, 1]) { const P = cadre(m, s * 0.44, 0.06, Math.PI / 2); for (let k = 0; k < 7; k++) P.cyl(0.009, 0.011, 0.09, 6, BLANC, -0.3 + k * 0.1, -s * 0.05); P.b(0.66, 0.012, 0.12, BLANC, 0, 0, 0.09).toit(0.68, 0.14, 0.03, TUILE[0], 0, 0, 0.102).b(0.66, 0.09, 0.012, MURS[0], 0, s * 0.055); } // portiques
    m.body.box(0.2, 0.05, 0.1, PIERRE, { z: 0.36 }); for (let k = 0; k < 3; k++) m.body.box(0.02, 0.012, 0.03, 0x8a6a3a, { x: -0.06 + k * 0.06, y: 0.02, z: 0.415 }); m.body.box(0.05, 0.06, 0.05, BLANC, { z: 0.0 }); m.body.box(0.02, 0.07, 0.016, OR, { y: 0.06, z: 0.0 }); m.body.ball(0.012, OR, { y: 0.14, z: 0.0 }, 0);                              // rostres, statue dorée
    if (n >= 2) { m.body.cyl(0.012, 0.014, 0.2, 8, BLANC, { x: -0.2, z: 0.2 }); m.body.ball(0.014, OR, { x: -0.2, y: 0.21, z: 0.2 }, 0); } if (n >= 3) { m.body.box(0.14, 0.13, 0.05, BLANC, { x: 0.0, z: 0.46 }); m.body.box(0.05, 0.09, 0.052, NOIR, { z: 0.46 }); m.body.box(0.16, 0.02, 0.06, BLANC, { y: 0.13, z: 0.46 }); }                              // colonne, arc
    if (n >= 4) { m.body.cyl(0.06, 0.066, 0.02, 10, PIERRE, { x: 0.2, z: 0.2 }); m.body.cyl(0.05, 0.05, 0.004, 10, EAU, { x: 0.2, y: 0.019, z: 0.2 }); A(m, 'jet', jet(0.05, 0.008), pulse(0.2, 0.02, 0.2, 4, 0.3)); } if (n >= 5) for (const s of [-1, 1]) { m.body.box(0.03, 0.05, 0.03, PIERRE, { x: s * 0.26, z: -0.16 }); m.body.box(0.014, 0.05, 0.012, 0x7a6a4a, { x: s * 0.26, y: 0.05, z: -0.16 }); }
    A(m, 'orateur', romain(), (t, o) => o.makeRotationY(Math.sin(t * 0.8) * 0.5).setPosition(0, 0.05, 0.36)); A(m, 'foule', geoDe(g => { for (let k = 0; k < 7; k++) { const x = ((k * 37) % 11 - 5) * 0.022, z = ((k * 17) % 5) * 0.026; g.cone(0.011, 0.03, 6, [BLANC, 0xd8c9a0, 0xb08050, BLANC, 0xc8a050][k % 5], { x, z }); g.ball(0.007, 0xf0c8a0, { x, y: 0.037, z }, 0); } }), (t, o) => o.makeTranslation(Math.sin(t * 0.4) * 0.01, 0.008, 0.52));
    A(m, 'senateur', romain(), trajet([[0, -0.22], [0.1, 0.1], [0.3, 0.2]], 0.014, 0.008)); A(m, 'senateur2', romain(), trajet([[-0.3, 0.2], [-0.1, 0.0], [0, -0.22]], 0.012, 0.008)); A(m, 'licteurs', centurie(4), trajet([[-0.3, -0.1], [0.3, -0.1]], 0.014, 0.008)); A(m, 'marchand', charrette(0xc98a5a), trajet(tour6(0.84), 0.03, 0, { loop: true }));
    A(m, 'colombes', oiseaux(BLANC, 0.24), { pivot: [0, 0.34, 0.1], speed: 0.7 }); for (const s of [-1, 1]) { torche(m, s * 0.14, 0.3, 0.12); drapeau(m, s * 0.3, 0.2, -0.3, undefined, 0.06); } etal(m, 0.3, 0.5, -0.3, ROUGE);
    return m;
  },
  thermes(rng, v) {
    const m = M(), mur = rng.pick(MURS), F = cadre(m, 0, -0.2); F.b(0.7, 0.16, 0.3, mur).b(0.71, 0.014, 0.31, BRIQUE[0]); for (let k = 0; k < 3; k++) { m.body.add(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), TUILE[k % 3], { x: -0.22 + k * 0.22, y: 0.16, z: -0.2 }); F.w(0.08, 0.05, 0.006, -0.22 + k * 0.22, 0.152, 0.18, 0x9ad0f0); } // trois salles voûtées
    m.body.cyl(0.11, 0.11, 0.14, 12, mur, { x: 0.42, z: -0.16 }); m.body.add(new THREE.SphereGeometry(0.115, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), TUILE[1], { x: 0.42, y: 0.14, z: -0.16 }); m.emitters.push({ x: 0.42, y: 0.28, z: -0.16, type: 'steam', rate: 1.6 }); m.emitters.push({ x: -0.4, y: 0.14, z: -0.34, type: 'smoke', rate: 0.8 }); // laconicum, hypocauste
    m.body.box(0.5, 0.012, 0.32, 0xd8cdb4, { z: 0.24 }); m.body.box(0.3, 0.004, 0.16, EAU, { y: 0.012, z: 0.24 }); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) m.body.cyl(0.008, 0.01, 0.08, 6, BLANC, { x: -0.25 + k * 0.1, z: 0.24 + s * 0.17 }); for (const s of [-1, 1]) m.body.box(0.54, 0.008, 0.03, TUILE[0], { y: 0.08, z: 0.24 + s * 0.17 }); // palestre, piscine, péristyle
    grumes(m, -0.5, -0.36, 5, 0.16); amphores(m, 0.5, 0.14); cypres(m, -0.6, 0.3, 1.1); cypres(m, 0.62, 0.44); torche(m, 0.3, 0.46); F.b(0.05, 0.08, 0.008, BRUN, 0, 0.153);
    A(m, 'nageur', geoDe(g => { g.box(0.01, 0.006, 0.026, 0xf0c8a0); g.ball(0.007, 0xf0c8a0, { z: 0.018 }, 0); }), trajet([[-0.12, 0.24], [0.12, 0.24]], 0.02, 0.012)); A(m, 'lutteurs', geoDe(g => { for (const s of [-1, 1]) { g.box(0.011, 0.03, 0.008, 0xf0c8a0, { x: s * 0.012, rz: -s * 0.3 }); g.ball(0.007, 0xf0c8a0, { x: s * 0.004, y: 0.036 }, 0); } }), (t, o) => o.makeRotationY(t * 0.8).setPosition(-0.36, 0, 0.3));
    A(m, 'baigneur', romain(), trajet([[0, -0.04], [0.2, 0.1], [0.2, 0.36]], 0.014, 0.012)); A(m, 'baigneuse', romain(0xd8a8c8), trajet([[-0.2, 0.36], [-0.2, 0.1], [0, -0.04]], 0.012, 0.012)); A(m, 'chauffeur', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[-0.5, -0.26], [-0.4, -0.3]], 0.008, 0)); A(m, 'vapeur', geoDe(g => g.ball(0.03, BLANC, {}, 0)), (t, o) => o.makeScale(1, 1, 1).setPosition(0, 0.012 + ((t * 0.2) % 1) * 0.1, 0.24).scale(new THREE.Vector3(0.3, 0.3, 0.3)));
    m.height = 0.34; return m;
  },
  amphi(rng, v) {
    const m = M(), c = rng.pick(MURS), n = 3 + (v % 2), E = { sx: 1.15, sz: 0.9 }; gradins(m, 0.38, 0.62, n, 0.07, c, { t: E });
    for (let e = 0; e < n; e++) for (let a = 0; a < 24; a++) { const t = a * Math.PI / 12; m.body.box(0.05, 0.045, 0.012, NOIR, { x: Math.cos(t) * 0.622 * 1.15, y: e * 0.07 + 0.008, z: Math.sin(t) * 0.622 * 0.9, ry: -Math.atan2(Math.sin(t) * 1.15, Math.cos(t) * 0.9) + Math.PI / 2 }); }   // arcades de la façade
    m.body.cyl(0.36, 0.36, 0.012, 24, 0xe2c88a, { sx: 1.15, sz: 0.9 }); for (let a = 0; a < 40; a++) { const t = a * 0.157, k = a % 3, r = 0.42 + k * 0.08; m.body.box(0.02, 0.018, 0.012, [BLANC, 0xc8a050, ROUGE, 0xb08050, 0x3a5a8a][a % 5], { x: Math.cos(t) * r * 1.15, y: (k + 1) * 0.07, z: Math.sin(t) * r * 0.9 }); }                  // arène, spectateurs
    for (let a = 0; a < 8; a++) { const t = a * Math.PI / 4; m.body.box(0.006, 0.1, 0.006, BOIS, { x: Math.cos(t) * 0.66, y: 0.2, z: Math.sin(t) * 0.52 }); } m.body.box(0.1, 0.05, 0.06, ROUGE, { y: 0.07, z: -0.44 }); m.body.box(0.12, 0.006, 0.08, OR, { y: 0.12, z: -0.44 });                                                                   // mâts du velarium, loge
    A(m, 'gladiateurs', geoDe(g => { for (const s of [-1, 1]) { g.box(0.012, 0.03, 0.009, s > 0 ? 0xb08050 : 0x8a6a4a, { x: s * 0.03 }); g.ball(0.007, 0xf0c8a0, { x: s * 0.03, y: 0.037 }, 0); g.box(0.014, 0.008, 0.012, 0xb8bcc6, { x: s * 0.03, y: 0.04 }); g.box(0.022, 0.002, 0.002, 0xb8bcc6, { x: s * 0.014, y: 0.026 }); g.cyl(0.01, 0.01, 0.003, 8, s > 0 ? ROUGE : OR, { x: s * 0.04, y: 0.018, rz: Math.PI / 2 }); } }), (t, o) => o.makeRotationY(t * 0.5).setPosition(Math.sin(t * 0.3) * 0.12, 0.012, Math.cos(t * 0.4) * 0.08));
    A(m, 'char', geoDe(g => { for (const s of [-1, 1]) g.box(0.014, 0.02, 0.045, s > 0 ? BLANC : 0x5b3a1e, { x: s * 0.012, y: 0.014, z: 0.06 }); g.box(0.03, 0.02, 0.026, ROUGE, { y: 0.012 }); g.box(0.011, 0.026, 0.008, BLANC, { y: 0.03 }); for (const s of [-1, 1]) g.cyl(0.012, 0.012, 0.003, 8, OR, { x: s * 0.018, y: 0.012, rz: Math.PI / 2 }); }), (t, o) => { const a = t * 0.9; return o.makeRotationY(-a).setPosition(Math.cos(a) * 0.3, 0.012, Math.sin(a) * 0.22); });
    A(m, 'lion', bete(0xd8a050, 0xb07a30, 1), trajet([[-0.2, 0.1], [0.1, 0.14], [0.0, -0.1]], 0.03, 0.012, { loop: true })); A(m, 'ola', geoDe(g => { for (let a = 0; a < 10; a++) g.box(0.016, 0.02, 0.01, BLANC, { x: Math.cos(a * 0.2) * 0.5 * 1.15, z: Math.sin(a * 0.2) * 0.5 * 0.9 }); }), (t, o) => o.makeRotationY(t * 0.6).setPosition(0, 0.15 + Math.abs(Math.sin(t * 2)) * 0.01, 0));
    A(m, 'vendeur', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet(tour6(0.8), 0.03, 0, { loop: true })); A(m, 'colombes', oiseaux(BLANC, 0.3), { pivot: [0, 0.4, 0], speed: 0.7 }); drapeau(m, 0, 0.13, -0.44, undefined, 0.08); m.height = 0.4;
    return m;
  },
  aqueduc(rng, v) {
    const m = M(), c = rng.pick([0xe8dcc0, 0xd8cdb4]), h = 0.3 + (v % 2) * 0.06; for (let k = 0; k < 7; k++) { const x = -0.78 + k * 0.26; m.body.box(0.07, h, 0.1, c, { x, z: -0.2 }); if (k < 6) { m.body.box(0.2, 0.05, 0.1, c, { x: x + 0.13, y: h - 0.05, z: -0.2 }); m.body.cyl(0.095, 0.095, 0.1, 10, c, { x: x + 0.13, y: h - 0.1, z: -0.2, rx: Math.PI / 2, sy: 1 }); m.body.box(0.19, h - 0.1, 0.104, 0x1e1a22, { x: x + 0.13, z: -0.2 }); } } // arches (le creux sombre dessine l'arc)
    m.body.box(1.7, 0.03, 0.12, c, { y: h, z: -0.2 }); m.body.box(1.7, 0.006, 0.06, EAU, { y: h + 0.03, z: -0.2 }); for (const s of [-1, 1]) m.body.box(1.7, 0.02, 0.02, c, { y: h + 0.03, z: -0.2 + s * 0.05 });                                                                         // le canal
    m.body.cyl(0.1, 0.11, 0.12, 10, c, { x: 0.3, z: 0.14 }); m.body.cone(0.12, 0.06, 10, TUILE[0], { x: 0.3, y: 0.12, z: 0.14 }); m.body.box(0.04, 0.012, 0.3, c, { x: 0.3, y: h * 0.6, z: -0.04, rx: 0.7 }); m.body.cyl(0.08, 0.09, 0.03, 10, PIERRE, { x: 0.3, z: 0.4 }); m.body.cyl(0.07, 0.07, 0.004, 10, EAU, { x: 0.3, y: 0.028, z: 0.4 }); // château d'eau, fontaine publique
    A(m, 'filet', jet(0.04, 0.006), pulse(0.3, 0.03, 0.4, 5, 0.3)); A(m, 'courant', geoDe(g => { for (let k = 0; k < 6; k++) g.box(0.03, 0.002, 0.012, BLANC, { x: k * 0.28 - 0.7 }); }), (t, o) => o.makeTranslation(((t * 0.1) % 0.28), h + 0.035, -0.2));
    A(m, 'porteuse', dame(0xc8a050), trajet([[0.36, 0.44], [0.6, 0.5], [0.8, 0.3]], 0.018, 0)); A(m, 'porteuse2', dame(0xb08050), trajet([[0.0, 0.6], [0.24, 0.44]], 0.016, 0)); A(m, 'macon', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[-0.6, -0.06], [-0.2, -0.06]], 0.012, 0)); A(m, 'burin', outil(), frappe(-0.5, 0.03, -0.12, 4));
    m.body.box(0.1, 0.06, 0.08, c, { x: -0.5, z: -0.02 }); A(m, 'chariot', charrette(c), trajet([[-0.85, 0.3], [-0.5, 0.1]], 0.02, 0, { flip: false })); A(m, 'hirondelles', oiseaux(0x2a2730, 0.2), { pivot: [0, h + 0.1, -0.2], speed: 1.2 }); cypres(m, -0.3, 0.4, 1.1); cypres(m, 0.6, 0.1); amphores(m, 0.46, 0.3, 3);
    m.height = h + 0.1; return m;
  },
  villa(rng, v) {
    const m = M(), mur = rng.pick(MURS), toit = rng.pick(TUILE); for (let z = 0.12; z <= 0.66; z += 0.11) { const half = 0.78 - Math.abs(z) * 0.577; m.body.box(half * 2, 0.008, 0.05, 0x8a6a4a, { z }); for (let x = -half + 0.04; x < half; x += 0.07) { m.body.box(0.004, 0.04, 0.004, BOIS, { x, z }); m.body.ball(0.02, [0x5f9e3a, 0x6fae3e][Math.abs(Math.round(x * 40)) % 2], { x, y: 0.04, z, sy: 0.8 }, 0); } } // vignes
    domusR(cadre(m, 0, -0.44), rng, 0.6, 0.16, 0.12, { mur, toit, porte: false }); for (const s of [-1, 1]) domusR(cadre(m, s * 0.3, -0.22, Math.PI / 2), rng, 0.3, 0.14, 0.1, { mur, toit, porte: false, etages: 1 }); const F = cadre(m, 0, -0.34); for (let k = 0; k < 6; k++) F.cyl(0.008, 0.01, 0.08, 6, BLANC, -0.2 + k * 0.08, 0.0); F.b(0.46, 0.008, 0.06, toit, 0, -0.02, 0.08, { rx: 0.2 }); // corps de logis, ailes, portique
    m.body.box(0.34, 0.006, 0.2, 0xd8cdb4, { z: -0.2 }); m.body.cyl(0.04, 0.045, 0.02, 8, PIERRE, { z: -0.2 }); m.body.cyl(0.032, 0.032, 0.004, 8, EAU, { y: 0.019, z: -0.2 }); for (const [x, z] of [[0.56, -0.2], [0.62, -0.04], [-0.58, -0.1]]) { m.body.cyl(0.008, 0.01, 0.05, 5, 0x7a5236, { x, z }); m.body.ball(0.05, 0x8a9a6a, { x, y: 0.08, z }, 1); } // cour, oliviers
    m.body.cyl(0.05, 0.05, 0.04, 10, PIERRE, { x: -0.5, z: -0.4 }); A(m, 'pressoir', geoDe(g => { g.box(0.14, 0.008, 0.008, BOIS); g.cyl(0.03, 0.03, 0.02, 8, PIERRE, { x: 0.04, y: -0.014, rz: Math.PI / 2 }); }), { pivot: [-0.5, 0.06, -0.4], speed: 0.9 }); amphores(m, 0.5, -0.42, 4); amphores(m, -0.36, -0.06, 3);
    A(m, 'vendangeur', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[-0.5, 0.24], [0.5, 0.24]], 0.01, 0.008)); A(m, 'vendangeuse', dame(0xc8a050), trajet([[0.4, 0.46], [-0.4, 0.46]], 0.009, 0.008)); A(m, 'maitre', romain(), trajet([[0, -0.3], [0.1, -0.14], [-0.1, -0.14]], 0.01, 0.006, { loop: true }));
    A(m, 'chariot', charrette(0x6a3a8a), trajet([[0.0, 0.06], [0.6, 0.04], [0.85, -0.2]], 0.025, 0, { flip: false })); A(m, 'chevres', troupeau(BLANC, 0x8a6a4a, 3, 0.8), trajet([[-0.6, 0.0], [-0.5, 0.06], [-0.56, -0.04]], 0.006, 0, { loop: true })); A(m, 'jet', jet(0.03, 0.005), pulse(0, 0.02, -0.2, 4, 0.3)); cypres(m, 0.4, -0.6); cypres(m, -0.4, -0.6);
    return m;
  },
  moulin(rng, v) {
    const m = M(), toit = rng.pick(TUILE); m.body.box(0.16, 0.006, 1.5, EAU, { x: -0.36, y: 0.004 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.26 }); m.body.box(0.03, 0.03, 1.5, PIERRE, { x: -0.46 }); domusR(cadre(m, 0.0, -0.1), rng, 0.4, 0.26, 0.16, { toit, etages: 2 });
    A(m, 'roue', roueAubes(0.13), { pivot: [-0.3, 0.1, -0.1], axis: 'x', speed: 1.1 }); m.body.box(0.12, 0.02, 0.02, BOIS, { x: -0.24, y: 0.1, z: -0.1 }); m.emitters.push({ x: -0.34, y: 0.02, z: -0.1, type: 'steam', rate: 0.4 }); m.body.box(0.12, 0.012, 0.3, BOIS, { x: -0.36, y: 0.2, z: -0.3, rx: 0.3 });                              // roue, coursier
    m.body.cyl(0.05, 0.05, 0.016, 10, PIERRE, { x: 0.36, y: 0.03, z: 0.1, rx: 1.2 }); sacs(m, 0.1, 0.16, 6); amphores(m, 0.4, -0.3); domusR(cadre(m, 0.4, 0.4, -0.3), rng, 0.2, 0.14, 0.08, { toit, etages: 1 }); cypres(m, 0.62, 0.0); arbre(m, -0.62, 0.4, 1);
    A(m, 'meunier', perso(BLANC, 0x4a3a2a, BLANC), trajet([[0.0, 0.08], [0.2, 0.2], [0.36, 0.3]], 0.014, 0)); A(m, 'ane', bete(0x8a8f99, 0x8a8f99, 1.1), trajet([[0.85, 0.2], [0.3, 0.2], [0.12, 0.2]], 0.016, 0)); A(m, 'chariot', charrette(0xe2c25a), trajet(tour6(0.4), 0.02, 0, { loop: true }));
    A(m, 'canards', geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.008, 0.008, 0.014, k ? 0x8a6a4a : BLANC, { z: -k * 0.03 }); g.box(0.005, 0.006, 0.005, 0x3a6a4a, { y: 0.006, z: -k * 0.03 + 0.008 }); } }), (t, o) => o.makeTranslation(-0.36, 0.008, 0.6 - ((t * 0.03) % 0.6))); A(m, 'pecheur', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[-0.2, 0.4], [-0.19, 0.41]], 0.002, 0));
    A(m, 'canne', geoDe(g => g.box(0.003, 0.003, 0.14, BOIS, { z: -0.0, x: -0.07, ry: 1.57 })), balance(-0.2, 0.04, 0.4, 0.12, 1.4)); A(m, 'moineaux', oiseaux(0x8a6a4a, 0.1), { pivot: [0.1, 0.1, 0.2], speed: 1.6 });
    return m;
  },
  castrum(rng, v) {
    const m = M(), R = 0.6; m.body.box(R * 2 + 0.16, 0.008, R * 2 + 0.16, 0xa89a6a, {}); for (const [a, b, c, d] of [[-R, -R, R, -R], [R, -R, R, -0.1], [R, 0.1, R, R], [-R, R, -R, 0.1], [-R, -0.1, -R, -R], [-R, R, -0.1, R], [0.1, R, R, R]]) palissade(m, a, b, c, d, 0.08);                         // vallum
    for (const [x, z] of [[-R, -R], [R, -R], [R, R], [-R, R], [0.1, R], [-0.1, R]]) { m.body.box(0.07, 0.14, 0.07, 0x9a6a42, { x, z }); m.body.box(0.09, 0.008, 0.09, BOIS, { x, y: 0.14, z }); m.body.cone(0.06, 0.04, 4, 0x8a5a3a, { x, y: 0.18, z, ry: 0.785 }); }                                    // tours d'angle et de porte
    m.body.box(0.1, 0.006, R * 2, 0xc4b08a, {}); m.body.box(R * 2, 0.006, 0.1, 0xc4b08a, {}); domusR(cadre(m, 0, -0.26), rng, 0.3, 0.16, 0.1, { mur: 0xd8c9a0, toit: TUILE[0], etages: 1 });                                                                                                 // via praetoria, via principalis, praetorium
    for (let r = 0; r < 2 + (v % 2); r++) for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const x = s * (0.16 + k * 0.1), z = 0.16 + r * 0.14; m.body.roof(0.07, 0.1, 0.05, k % 2 ? 0xc9a880 : 0xb89868, { x, z, ry: Math.PI / 2 }); }                                                    // rangées de tentes
    for (const s of [-1, 1]) { m.body.box(0.004, 0.16, 0.004, BOIS, { x: s * 0.2, z: -0.1 }); m.body.box(0.03, 0.03, 0.004, OR, { x: s * 0.2, y: 0.15, z: -0.1 }); feu(m, s * 0.4, -0.3, 0.3); } amphores(m, -0.44, -0.44); caisses(m, 0.4, -0.46, 3);
    A(m, 'centurie', centurie(9), trajet([[-0.3, 0.02], [0.3, 0.02]], 0.02, 0.006)); A(m, 'centurie2', centurie(9), trajet([[0.02, 0.4], [0.02, -0.1]], 0.02, 0.006)); A(m, 'centurion', legionnaire(), trajet([[0.1, -0.12], [0.2, 0.0]], 0.01, 0.006)); A(m, 'sentinelle', legionnaire(), trajet([[-0.04, 0.66], [0.04, 0.66]], 0.006, 0));
    A(m, 'garde', legionnaire(), (t, o) => o.makeRotationY(t * 0.3).setPosition(R, 0.15, R)); A(m, 'cavalier', cavalier(ROUGE), trajet([[0, 0.9], [0, 0.4]], 0.04, 0)); A(m, 'scorpion', geoDe(g => { g.box(0.03, 0.02, 0.05, BOIS, { y: 0.01 }); g.box(0.07, 0.004, 0.004, BOIS, { y: 0.03, z: 0.02 }); g.box(0.003, 0.003, 0.06, FER, { y: 0.03 }); }), (t, o) => o.makeRotationY(Math.sin(t * 0.4) * 0.6).setPosition(-0.4, 0.006, -0.1));
    drapeau(m, 0, 0.2, -0.26, undefined, 0.1); m.height = 0.4;
    return m;
  },
  macellum(rng, v) {
    const m = M(), toit = rng.pick(TUILE); m.body.box(1.0, 0.008, 1.0, 0xd8cdb4, { ry: Math.PI / 4 }); for (const [x, z, ry] of [[0, -0.42, 0], [-0.42, 0, Math.PI / 2], [0.42, 0, Math.PI / 2]]) { const F = cadre(m, x, z, ry); F.b(0.6, 0.1, 0.12, rng.pick(MURS)).toit(0.62, 0.16, 0.04, toit, 0, 0, 0.1); arcades(F, 5, 0.56, 0.05, 0, 0.062 * (x > 0 ? -1 : 1), 0.006); } // boutiques sur trois côtés
    m.body.cyl(0.14, 0.15, 0.02, 12, PIERRE); for (let k = 0; k < 8; k++) m.body.cyl(0.009, 0.011, 0.12, 6, BLANC, { x: Math.cos(k * 0.785) * 0.12, y: 0.02, z: Math.sin(k * 0.785) * 0.12 }); m.body.cone(0.16, 0.07, 12, toit, { y: 0.14 }); m.body.cyl(0.05, 0.055, 0.03, 8, PIERRE, { y: 0.02 }); m.body.cyl(0.04, 0.04, 0.004, 8, EAU, { y: 0.05 }); // tholos et son bassin
    const C = [ROUGE, 0x3a6a8a, 0xe2b84a, 0x3a7a4a]; for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.785; etal(m, Math.cos(a) * 0.3, Math.sin(a) * 0.3 + 0.06, -a + 1.57, C[k]); } amphores(m, 0.24, 0.44, 4); amphores(m, -0.3, 0.46, 4); caisses(m, 0.5, 0.36, 2); sacs(m, -0.5, 0.36, 4); torche(m, 0.2, 0.2); torche(m, -0.2, 0.2);
    for (let k = 0; k < 4; k++) m.body.box(0.008, 0.03, 0.003, 0xb8bcc6, { x: -0.04 + k * 0.026, y: 0.08, z: 0.13 }); m.body.box(0.12, 0.004, 0.004, BOIS, { y: 0.11, z: 0.13 });
    ['chaland', 'chalande', 'chaland2'].forEach((id, i) => A(m, id, i % 2 ? dame([0xc8a050, 0xd8a8c8][i >> 1]) : perso(0xb08050, 0x4a3a2a, 0xb08050), trajet(tour6(0.24 + i * 0.03, i % 2 ? -1 : 1), 0.02 + i * 0.004, 0.008, { loop: true })));
    A(m, 'edile', romain(), trajet([[0, 0.5], [0.2, 0.4], [0.3, 0.2]], 0.012, 0.008)); A(m, 'balance', geoDe(g => { g.box(0.05, 0.003, 0.003, OR); g.cyl(0.01, 0.01, 0.002, 6, OR, { x: -0.022, y: -0.014 }); g.cyl(0.01, 0.01, 0.002, 6, OR, { x: 0.022, y: -0.014 }); }), balance(0.3, 0.09, 0.26, 0.2, 2, 'z')); A(m, 'chariot', charrette(0x7fb23c), trajet([[0, 0.9], [0, 0.56]], 0.02, 0, { flip: false }));
    A(m, 'chien', bete(0x8a5a3a, 0x8a5a3a, 0.7), trajet(tour6(0.2, -1), 0.06, 0.008, { loop: true })); A(m, 'pigeons', oiseaux(), { pivot: [0, 0.3, 0], speed: 0.9 });
    return m;
  },
  pistrinum(rng, v) {
    const m = M(), toit = rng.pick(TUILE), F = cadre(m, -0.1, -0.24); domusR(F, rng, 0.44, 0.2, 0.14, { toit, etages: 1, porteX: -0.12 }); F.b(0.2, 0.03, 0.04, PIERRE, 0.08, 0.12).b(0.2, 0.006, 0.06, toit, 0.08, 0.13, 0.09, { rx: 0.3 }); for (let k = 0; k < 4; k++) F.cyl(0.014, 0.014, 0.008, 8, 0xd8a050, 0.02 + k * 0.04, 0.12, 0.03); // comptoir, pains ronds
    const o = cadre(m, 0.32, -0.26); o.cyl(0.1, 0.11, 0.06, 10, BRIQUE[0]).ball(0.1, BRIQUE[1] || BRIQUE[0], 0, 0, 0.06, 0.7).b(0.05, 0.04, 0.01, NOIR, 0, 0.1, 0.02); m.neon.box(0.03, 0.02, 0.006, 0xff8a3a, { x: 0.32, y: 0.03, z: -0.155 }); m.emitters.push({ x: 0.32, y: 0.16, z: -0.3, type: 'smoke', rate: 1.2 }); // four
    for (const [i, [x, z]] of [[-0.3, 0.2], [0.0, 0.3], [0.3, 0.2]].slice(0, 2 + (v % 2)).entries()) { m.body.cone(0.05, 0.06, 10, 0x8a8478, { x, z }); A(m, 'meule' + i, geoDe(g => { g.cyl(0.05, 0.03, 0.07, 10, 0x9a9488, { y: 0.03 }); g.box(0.2, 0.008, 0.008, BOIS, { y: 0.07 }); g.box(0.014, 0.018, 0.04, 0x8a8f99, { x: 0.1, y: -0.016 + 0.014 }); g.box(0.01, 0.014, 0.014, 0x8a8f99, { x: 0.1, y: 0.026, z: 0.024 }); }), { pivot: [x, 0.03, z], speed: 0.7 + i * 0.1 }); } // meules tournées par des ânes
    sacs(m, -0.5, -0.06, 5); sacs(m, 0.12, 0.02, 3); amphores(m, 0.5, 0.0, 3); grumes(m, 0.52, -0.4, 4, 0.12); torche(m, -0.36, -0.08); cypres(m, -0.6, 0.44);
    A(m, 'pistor', perso(BLANC, 0x4a3a2a, BLANC), trajet([[0.0, -0.1], [0.26, -0.14]], 0.012, 0)); A(m, 'pelle', geoDe(g => { g.box(0.004, 0.004, 0.1, BOIS, { z: 0.05 }); g.box(0.03, 0.004, 0.03, BOIS, { z: 0.11 }); }), (t, o) => o.makeRotationY(Math.PI).setPosition(0.32, 0.035, -0.08 - Math.abs(Math.sin(t * 1.2)) * 0.06));
    A(m, 'cliente', dame(0xc8a050), trajet([[0.5, 0.56], [0.0, -0.06]], 0.016, 0)); A(m, 'esclave', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[-0.44, 0.0], [-0.3, 0.12]], 0.012, 0)); A(m, 'livraison', charrette(0xd8a050), trajet(tour6(0.78, -1), 0.035, 0, { loop: true })); A(m, 'moineaux', oiseaux(0x8a6a4a, 0.1), { pivot: [0, 0.08, 0.3], speed: 1.8 });
    return m;
  },
  theatre(rng, v) {
    const m = M(), c = rng.pick(MURS), n = 4 + (v % 2); gradins(m, 0.22, 0.58, n, 0.05, c, { debut: Math.PI / 2, arc: Math.PI, seg: 20 });                                                                                                   // gradins en demi-cercle (cavea), adossés à la scène
    m.body.add(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 16, 1, false, 0, Math.PI).rotateY(Math.PI / 2), 0xe2c88a, { y: 0.006, z: 0.0 }); const F = cadre(m, 0, 0.14); F.b(1.0, 0.03, 0.14, BOIS, 0, 0, 0).b(1.16, 0.3, 0.07, c, 0, 0.1).b(1.2, 0.02, 0.09, BLANC, 0, 0.1, 0.3);                                        // orchestra, scène, mur de scène
    for (let e = 0; e < 2; e++) for (let k = 0; k < 8; k++) F.cyl(0.009, 0.011, 0.11, 6, BLANC, -0.42 + k * 0.12, 0.05, 0.03 + e * 0.13); for (const x of [-0.24, 0, 0.24]) F.b(0.07, 0.1, 0.01, NOIR, x, 0.062, 0.03); F.b(1.0, 0.012, 0.03, BLANC, 0, 0.05, 0.14).toit(0.3, 0.04, 0.04, BLANC, 0, 0.06, 0.27);             // colonnes sur deux ordres, trois portes
    for (let a = 0; a < 26; a++) { const t = a * 0.12, k = a % 3, r = 0.3 + k * 0.09; m.body.box(0.018, 0.016, 0.012, [BLANC, 0xc8a050, ROUGE, 0xb08050, 0x3a5a8a][a % 5], { x: -Math.cos(t) * r * (a % 2 ? 1 : -1), y: (k + 1) * 0.05, z: -Math.sin(t) * r }); }                                             // spectateurs
    A(m, 'acteurs', geoDe(g => { for (let k = 0; k < 3; k++) { g.cone(0.012, 0.032, 6, [BLANC, 0x8a3ab0, OR][k], { x: (k - 1) * 0.05 }); g.ball(0.008, [BLANC, 0xe8e2d0, 0xe8e2d0][k], { x: (k - 1) * 0.05, y: 0.04 }, 0); } }), (t, o) => o.makeTranslation(Math.sin(t * 0.6) * 0.2, 0.03, 0.14));
    A(m, 'choeur', geoDe(g => { for (let k = 0; k < 5; k++) { g.cone(0.01, 0.028, 6, BLANC, { x: Math.cos(k * 0.6 + 0.3) * 0.12, z: -Math.sin(k * 0.6 + 0.3) * 0.12 }); g.ball(0.006, 0xf0c8a0, { x: Math.cos(k * 0.6 + 0.3) * 0.12, y: 0.034, z: -Math.sin(k * 0.6 + 0.3) * 0.12 }, 0); } }), (t, o) => o.makeRotationY(Math.sin(t * 0.5) * 0.3).setPosition(0, 0.012, 0.0));
    A(m, 'applaudissements', geoDe(g => { for (let a = 0; a < 8; a++) g.box(0.014, 0.014, 0.01, BLANC, { x: -Math.cos(a * 0.4) * 0.42, z: -Math.sin(a * 0.4) * 0.42 }); }), (t, o) => o.makeTranslation(0, 0.16 + Math.abs(Math.sin(t * 3)) * 0.008, 0)); A(m, 'vendeur', perso(0xb08050, 0x4a3a2a, 0xb08050), trajet([[-0.7, 0.4], [0.7, 0.4]], 0.02, 0));
    A(m, 'retardataire', romain(), trajet([[0.8, 0.5], [0.66, 0.0]], 0.016, 0)); A(m, 'colombes', oiseaux(BLANC, 0.24), { pivot: [0, 0.44, 0.1], speed: 0.7 }); for (const s of [-1, 1]) { torche(m, s * 0.56, 0.34, 0.12); cypres(m, s * 0.7, 0.5, 0.9); drapeau(m, s * 0.56, 0.46, 0.24, undefined, 0.06); } m.height = 0.5;
    return m;
  },
};
/** Les bâtiments d'une époque antique, assemblés avec sa palette. */
export const antiquesDe = (ep) => { const B = ep === 'gaulois' ? GAULE : ROME; return Object.fromEntries(Object.keys(B).map(cle => [cle, (rng, v, couleur) => { style(ep); return B[cle](rng, v, couleur); }])); };

/** Tous les bâtiments redessinés, par époque puis par clé : (rng, variante, couleur du royaume) → modèle. */
export const REFAITS = { ...Object.fromEntries(['ancien', 'lumieres', 'empire', 'industrie'].map(ep => [ep, batimentsDe(ep)])), gaulois: antiquesDe('gaulois'), romain: antiquesDe('romain') };

/** La version incendiée d'un bâtiment redessiné : le même modèle, noirci, le haut effondré, sans lumières ni animations, qui fume encore. */
export function ruine(m) {
  const H = m.height * 0.55, P = m.body.pos, C = m.body.col, N = m.body.nor, g = new Geo();
  for (let i = 0; i < P.length; i += 9) {
    const y = (P[i + 1] + P[i + 4] + P[i + 7]) / 3, h = Math.sin(P[i] * 37 + P[i + 2] * 53) * 0.5 + 0.5; // (bord d'effondrement irrégulier)
    if (y > H * (0.6 + 0.6 * h) && y > 0.04) continue;
    const k = 0.28 + 0.3 * Math.max(0, 1 - y / H) + 0.1 * h;
    for (let j = 0; j < 9; j++) { g.pos.push(P[i + j]); g.nor.push(N[i + j]); g.col.push(C[i + j] * k * (j % 3 === 2 ? 0.9 : 1)); }
  }
  m.body = g; m.win = new Geo(); m.neon = new Geo(); m.parts = []; m.roofs = []; m.height = H;
  m.emitters = [{ x: 0, y: 0.12, z: 0, type: 'smoke', rate: 0.8 }, { x: 0.2, y: 0.08, z: -0.2, type: 'dark', rate: 0.4 }];
  return m;
}


// ─────────────────────────────────────────────────────────────
//  Troupes, agents et défenses : des figurines sur leur socle, dessinées pour ce moteur, à l'uniforme de chaque époque.
// ─────────────────────────────────────────────────────────────
const PEAU = 0xf0c8a0, ANTIQUE = () => ERE === 'gaulois' || ERE === 'romain';
/** Une figurine (k : taille) : o.habit, o.bas, o.coiffe ('tricorne', 'bicorne', 'shako', 'bonnet', 'turban', 'casque', 'plumes', 'nu', 'capuche'), o.arme ('fusil', 'lance', 'epee', 'arc', 'pilum'), o.bouclier, o.kilt, o.buffle (baudriers croisés). */
function figurine(g, x, z, o = {}, k = 2.4, ry = 0) {
  const P = (lx, ly, lz) => { const r = rot(lx * k, lz * k, ry); return { x: x + r.x, y: ly * k, z: z + r.z, ry }; }, B = (w, h, d, c, lx, ly, lz, e = {}) => g.box(w * k, h * k, d * k, c, { ...P(lx, ly, lz), ...e });
  const habit = o.habit ?? BLEU, bas = o.bas ?? BLANC, c = o.coiffeC ?? NOIR;
  for (const s of [-1, 1]) B(0.005, 0.014, 0.006, bas, s * 0.003, 0, 0); o.kilt ? g.cone(0.008 * k, 0.012 * k, 6, o.kilt, P(0, 0.008, 0)) : 0; B(0.013, 0.018, 0.009, habit, 0, 0.013, 0);
  if (o.buffle !== false && !ANTIQUE()) { B(0.003, 0.02, 0.0095, BLANC, 0, 0.012, 0, { rz: 0.6 }); B(0.003, 0.02, 0.0095, BLANC, 0, 0.012, 0, { rz: -0.6 }); }
  if (o.revers) B(0.006, 0.012, 0.0096, o.revers, 0, 0.017, 0); g.ball(0.0072 * k, o.peau ?? PEAU, P(0, 0.037, 0), 0);
  switch (o.coiffe) {
    case 'tricorne': B(0.02, 0.003, 0.018, c, 0, 0.042, 0); B(0.01, 0.006, 0.01, c, 0, 0.044, 0); break;
    case 'bicorne': B(0.024, 0.008, 0.006, c, 0, 0.042, 0); B(0.006, 0.004, 0.002, ROUGE, 0.006, 0.047, 0.003); break;
    case 'shako': g.cyl(0.006 * k, 0.0065 * k, 0.014 * k, 8, c, P(0, 0.042, 0)); B(0.012, 0.002, 0.008, c, 0, 0.042, 0.005); B(0.003, 0.008, 0.003, o.plumet ?? ROUGE, 0, 0.056, 0); break;
    case 'bonnet': g.cyl(0.0075 * k, 0.007 * k, 0.022 * k, 8, o.coiffeC ?? 0x2a2018, P(0, 0.04, 0)); B(0.003, 0.01, 0.003, o.plumet ?? ROUGE, 0.006, 0.056, 0); break;
    case 'turban': g.ball(0.0085 * k, o.coiffeC ?? BLANC, { ...P(0, 0.044, 0), sy: 0.7 }, 0); break;
    case 'casque': g.ball(0.008 * k, 0xb8bcc6, { ...P(0, 0.04, 0), sy: 0.8 }, 0); B(0.003, 0.008, 0.016, o.plumet ?? ROUGE, 0, 0.046, 0); break;
    case 'plumes': B(0.016, 0.003, 0.012, 0x4a3a2a, 0, 0.042, 0); for (const s of [-1, 0, 1]) B(0.003, 0.014, 0.002, [ROUGE, BLANC, 0x3a6a8a][s + 1], s * 0.005, 0.044, -0.004); break;
    case 'capuche': g.cone(0.01 * k, 0.016 * k, 6, habit, P(0, 0.036, 0)); break;
    case 'nu': B(0.014, 0.006, 0.012, o.coiffeC ?? 0xc8a050, 0, 0.041, -0.002); break;
    case 'kepi': g.cyl(0.0062 * k, 0.007 * k, 0.008 * k, 8, o.coiffeC ?? ROUGE, P(0, 0.042, 0)); B(0.012, 0.0015, 0.007, NOIR, 0, 0.042, 0.006); break;
    default: B(0.014, 0.004, 0.012, c, 0, 0.042, 0);
  }
  if (o.arme === 'fusil') { B(0.002, 0.04, 0.002, BRUN, 0.009, 0.012, 0.002); B(0.001, 0.012, 0.001, 0xb8bcc6, 0.009, 0.052, 0.002); }
  else if (o.arme === 'lance' || o.arme === 'pilum') { B(0.0018, 0.06, 0.0018, BOIS, 0.009, 0.006, 0.002); B(0.003, 0.008, 0.002, 0xb8bcc6, 0.009, 0.066, 0.002); if (o.pennon) B(0.012, 0.007, 0.001, o.pennon, 0.016, 0.056, 0.002); }
  else if (o.arme === 'epee') B(0.002, 0.026, 0.002, 0xb8bcc6, 0.009, 0.02, 0.006, { rx: 0.5 });
  else if (o.arme === 'arc') { g.add(new THREE.TorusGeometry(0.012 * k, 0.001 * k, 3, 8, Math.PI).rotateZ(-Math.PI / 2), BOIS, P(0.01, 0.022, 0.004)); }
  if (o.bouclier) { o.rond ? g.cyl(0.011 * k, 0.011 * k, 0.002 * k, 8, o.bouclier, { ...P(-0.009, 0.018, 0.004), rz: Math.PI / 2 }) : B(0.003, 0.026, 0.016, o.bouclier, -0.009, 0.008, 0.003); }
}
function monture(g, x, z, c = 0x5b3a1e, k = 2.4, ry = 0, selle = null) {
  const P = (lx, ly, lz) => { const r = rot(lx * k, lz * k, ry); return { x: x + r.x, y: ly * k, z: z + r.z, ry }; }, B = (w, h, d, col, lx, ly, lz, e = {}) => g.box(w * k, h * k, d * k, col, { ...P(lx, ly, lz), ...e });
  B(0.014, 0.016, 0.04, c, 0, 0.018, 0); B(0.008, 0.02, 0.012, c, 0, 0.03, 0.022, { rx: 0.5 }); B(0.008, 0.01, 0.016, c, 0, 0.046, 0.032); for (const [a, b] of [[-1, -0.014], [1, -0.014], [-1, 0.014], [1, 0.014]]) B(0.004, 0.018, 0.004, c, a * 0.005, 0, b); B(0.003, 0.014, 0.003, 0x2a2018, 0, 0.022, -0.022, { rx: -0.5 });
  if (selle) B(0.016, 0.004, 0.02, selle, 0, 0.034, -0.002);
}
/** Un cavalier : la monture et sa figurine assise dessus. */
function cavalierF(g, x, z, o = {}, k = 2.4, ry = 0) { monture(g, x, z, o.robe ?? 0x5b3a1e, k, ry, o.selle ?? o.habit ?? BLEU); const G = new Geo(); figurine(G, 0, 0, o, k, ry); for (let i = 0; i < G.pos.length; i += 3) { G.pos[i] += x; G.pos[i + 1] += 0.03 * k; G.pos[i + 2] += z; } g.pos.push(...G.pos); g.nor.push(...G.nor); g.col.push(...G.col); }
function piece(g, x, z, k = 2.4, ry = 0, c = 0x4a5a4a) { const r = (lx, lz) => { const q = rot(lx * k, lz * k, ry); return { x: x + q.x, z: z + q.z, ry }; }; g.cyl(0.004 * k, 0.0055 * k, 0.036 * k, 6, c, { ...r(0, 0.008), y: 0.012 * k, rx: Math.PI / 2 }); g.box(0.014 * k, 0.005 * k, 0.03 * k, BOIS, { ...r(0, -0.006), y: 0.004 * k }); for (const s of [-1, 1]) g.cyl(0.009 * k, 0.009 * k, 0.002 * k, 8, BRUN, { ...r(s * 0.009, 0), y: 0.009 * k, rz: Math.PI / 2 }); }
const socle = (m, couleur, r = 0.5) => { m.body.cyl(r, r + 0.03, 0.02, 20, 0x8a9a5a); m.body.cyl(r + 0.035, r + 0.04, 0.008, 20, new THREE.Color(couleur).getHex()); };
const pas = (id, m, geo, w = 5, a = 0.006) => A(m, id, geo, (t, o) => o.makeTranslation(0, 0.02 + Math.abs(Math.sin(t * w)) * a, 0));
/** L'uniforme de la ligne à chaque époque. */
let SUR_TENUE = null; // (ce qu'un jeu change à la tenue de l'époque : coiffe, pantalon, arme de son palier militaire)
const tenue = () => ({ ...( TENUES[ERE] ? TENUES[ERE] : ERE === 'gaulois' ? { habit: 0x6a8a4a, bas: 0x8a6a4a, coiffe: 'nu', arme: 'lance', bouclier: ROUGE, rond: true } : ERE === 'romain' ? { habit: ROUGE, bas: PEAU, coiffe: 'casque', arme: 'pilum', bouclier: 0xa8302a } : { habit: BLEU, bas: BLANC, coiffe: ERE === 'empire' ? 'bicorne' : ERE === 'industrie' ? 'shako' : 'tricorne', arme: 'fusil', revers: ERE === 'ancien' ? 0x8a3a2a : ERE === 'lumieres' ? 0x3a5a8a : BLANC }), ...SUR_TENUE });
function etendard(m, x, z, couleur, h = 0.3) { drapeau(m, x, 0.02, z, couleur, h); }
/** Une formation : rangs × files de figurines (o), qui marquent le pas. */
function carre(m, id, o, rangs, files, x0 = 0, z0 = 0, k = 2.4, ecart = 0.075) { pas(id, m, geoDe(g => { for (let r = 0; r < rangs; r++) for (let f = 0; f < files; f++) figurine(g, x0 + (f - (files - 1) / 2) * ecart, z0 - r * ecart, typeof o === 'function' ? o(r, f) : o, k); })); }
function escadron(m, id, o, n, x0 = 0, z0 = 0, k = 2.4) { A(m, id, geoDe(g => { for (let i = 0; i < n; i++) cavalierF(g, x0 + (i - (n - 1) / 2) * 0.13, z0 - (i % 2) * 0.1, typeof o === 'function' ? o(i) : o, k); }), (t, o) => o.makeTranslation(0, 0.02 + Math.abs(Math.sin(t * 3)) * 0.008, Math.sin(t * 1.5) * 0.01)); }
function batterie(m, n, z0 = 0.2, k = 2.4, servants = tenue()) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.2; A(m, 'piece' + i, geoDe(g => piece(g, 0, 0, k)), (t, o) => o.makeTranslation(x, 0.02, z0 - Math.max(0, Math.sin(t * 0.6 + i * 2)) ** 10 * 0.03)); m.emitters.push({ x, y: 0.06, z: z0 + 0.1, type: 'smoke', rate: 0.15 }); }
  pas('servants', m, geoDe(g => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) figurine(g, (i - (n - 1) / 2) * 0.2 + s * 0.06, z0 - 0.08, { ...servants, arme: s > 0 ? 'lance' : null }, k); }), 3, 0.003); }

const TROUPES = {
  armee(rng, v, couleur) {
    const m = M(), T = tenue(); socle(m, couleur, 0.62);
    if (ANTIQUE()) { carre(m, 'ligne', T, 3, 6, 0, 0.14); escadron(m, 'cavalerie', { ...T, arme: 'lance' }, 3, 0.0, -0.3); pas('chef', m, geoDe(g => figurine(g, 0, 0.3, { ...T, habit: ERE === 'romain' ? 0x8a3ab0 : 0x8a3ab0, plumet: BLANC, arme: 'epee' }, 2.8))); }
    else { carre(m, 'ligne', T, 2, 7, 0, 0.16); escadron(m, 'cavalerie', { ...T, arme: 'epee', habit: BLEU }, 3, -0.2, -0.26); batterie(m, 2, -0.3 + 0.0, 2.2); m.parts.filter(p => /piece|servants/.test(p.id)).forEach(p => { const f = p.move; p.move = (t, o) => { f(t, o); o.elements[12] += 0.32; return o; }; });
      pas('tambour', m, geoDe(g => { figurine(g, -0.34, 0.2, { ...T, arme: null }); g.cyl(0.02, 0.02, 0.024, 8, ROUGE, { x: -0.34, y: 0.04, z: 0.24 }); figurine(g, 0.34, 0.2, { ...T, arme: 'epee', coiffe: T.coiffe, plumet: BLANC }, 2.6); })); }
    etendard(m, 0, 0.26, couleur, 0.32); m.height = 0.45; return m;
  },
  agent_espion(rng, v, couleur) { const m = M(); socle(m, couleur, 0.2); A(m, 'espion', geoDe(g => { figurine(g, 0, 0, { habit: 0x2a2630, bas: 0x2a2630, coiffe: ANTIQUE() ? 'capuche' : 'tricorne', buffle: false }, 5); g.cone(0.07, 0.13, 8, 0x2a2630, { y: 0.04, z: -0.01 }); }), (t, o) => o.makeRotationY(Math.sin(t * 0.8) * 0.9).setPosition(0, 0.02, 0)); m.win.box(0.02, 0.026, 0.02, 0xffb060, { x: 0.07, y: 0.07, z: 0.04 }); m.body.box(0.024, 0.006, 0.024, FER, { x: 0.07, y: 0.096, z: 0.04 }); m.height = 0.3; return m; },
  agent_gentilhomme(rng, v, couleur) { const m = M(); socle(m, couleur, 0.2); A(m, 'gentilhomme', geoDe(g => figurine(g, 0, 0, ANTIQUE() ? { habit: BLANC, bas: BLANC, coiffe: 'nu', coiffeC: 0x4a3a2a, revers: 0x8a3ab0 } : { habit: 0x8a3a5a, bas: 0xe8e2d8, coiffe: ERE === 'industrie' ? 'shako' : 'tricorne', coiffeC: ERE === 'industrie' ? 0x2a2630 : NOIR, plumet: BLANC, revers: OR, arme: 'epee', buffle: false }, 5)), (t, o) => o.makeRotationX(Math.max(0, Math.sin(t * 0.7)) ** 6 * 0.5).setPosition(0, 0.02, 0)); m.height = 0.3; return m; },
  agent_pretre(rng, v, couleur) { const m = M(); socle(m, couleur, 0.2); A(m, 'pretre', geoDe(g => { figurine(g, 0, 0, ANTIQUE() ? { habit: BLANC, bas: BLANC, coiffe: 'capuche', buffle: false } : { habit: 0x2a2630, bas: 0x2a2630, coiffe: 'tricorne', buffle: false }, 5); g.cone(0.05, 0.12, 8, ANTIQUE() ? BLANC : 0x2a2630, { y: 0.0 }); }), (t, o) => o.makeRotationY(Math.sin(t * 0.5) * 0.3).setPosition(0, 0.02, 0)); A(m, 'croix', geoDe(g => { g.box(0.006, 0.07, 0.006, OR, { y: 0.035 }); ANTIQUE() ? g.add(new THREE.TorusGeometry(0.014, 0.004, 4, 8, Math.PI), OR, { y: 0.07 }) : g.box(0.03, 0.006, 0.006, OR, { y: 0.052 }); }), balance(0.07, 0.1, 0.03, 0.25, 1.4, 'z')); m.height = 0.3; return m; },
  agent_diplomate(rng, v, couleur) { const m = M(); socle(m, couleur, 0.2); A(m, 'diplomate', geoDe(g => { figurine(g, 0, 0, ANTIQUE() ? { habit: BLANC, bas: BLANC, coiffe: 'nu', coiffeC: 0x8a8f99, revers: ROUGE } : { habit: 0x3a4a6a, bas: 0x2a2630, coiffe: ERE === 'empire' ? 'bicorne' : 'tricorne', revers: BLANC, buffle: false }, 5); g.cyl(0.012, 0.012, 0.06, 6, 0xf0e8d0, { x: 0.05, y: 0.09, z: 0.04, rz: 0.4 }); g.ball(0.01, ROUGE, { x: 0.06, y: 0.07, z: 0.045 }, 0); }), (t, o) => o.makeRotationY(Math.sin(t * 0.6) * 0.4).setPosition(0, 0.02 + Math.max(0, Math.sin(t * 0.9)) ** 8 * 0.006, 0)); m.height = 0.3; return m; },
};
// Les régiments en tenue propre : [arme, tenue] — fantassins en carré, cavaliers en escadron, fuséens à leurs chevalets
const REGS = {
  garde_pied: ['inf', { habit: 0x2a3f7a, coiffe: 'bonnet', revers: ROUGE, plumet: ROUGE, arme: 'fusil' }], garde_cheval: ['cav', { habit: 0x2a3f7a, coiffe: 'bonnet', revers: ROUGE, arme: 'epee', robe: 0x2a2018, selle: ROUGE }],
  highlanders: ['inf', { habit: 0xc8402f, kilt: 0x2f5a3a, bas: PEAU, coiffe: 'bonnet', coiffeC: 0x2a2630, plumet: BLANC, arme: 'fusil' }], janissaires: ['inf', { habit: 0xc8402f, bas: 0x3a5a8a, coiffe: 'bonnet', coiffeC: BLANC, plumet: OR, arme: 'fusil', buffle: false }],
  cipayes: ['inf', { habit: 0xc8402f, bas: BLANC, coiffe: 'turban', peau: 0xb07a50, arme: 'fusil' }], guerriers: ['inf', { habit: 0xb08050, bas: 0xb08050, coiffe: 'plumes', peau: 0xb07a50, arme: 'arc', buffle: false }],
  uhlans: ['cav', { habit: 0x2a3f7a, revers: ROUGE, coiffe: 'shako', plumet: BLANC, arme: 'lance', pennon: ROUGE }], hussards_ailes: ['cav', { habit: 0xc8402f, coiffe: 'casque', plumet: BLANC, arme: 'lance', pennon: BLANC, ailes: true, robe: 0xd8d2c8 }],
  cosaques: ['cav', { habit: 0x2a3050, bas: 0x2a3050, coiffe: 'bonnet', coiffeC: 0x4a3a2a, plumet: ROUGE, arme: 'lance', buffle: false, robe: 0x8a5a3a }], sipahis: ['cav', { habit: 0x3a7a5a, coiffe: 'turban', arme: 'epee', buffle: false, robe: 0xd8d2c8, selle: ROUGE }],
  cavaliers_plaines: ['cav', { habit: 0xb08050, bas: 0xb08050, coiffe: 'plumes', peau: 0xb07a50, arme: 'lance', buffle: false, robe: 0xd8a050, selle: 0x8a3a2a }], fuseens: ['art', { habit: 0x3a7a5a, bas: BLANC, coiffe: 'turban', peau: 0xb07a50 }],
};
for (const [cle, [arme, T]] of Object.entries(REGS)) TROUPES['armee_' + cle] = (rng, v, couleur) => {
  const m = M(); socle(m, couleur, 0.56);
  if (arme === 'inf') { carre(m, 'ligne', T, 3, 6, 0, 0.14); pas('officier', m, geoDe(g => figurine(g, 0.3, 0.24, { ...T, arme: 'epee', plumet: BLANC }, 2.7))); }
  else if (arme === 'cav') { escadron(m, 'escadron', T, 4, 0, 0.1); escadron(m, 'escadron2', T, 3, 0, -0.16); if (T.ailes) for (const p of m.parts) if (/escadron/.test(p.id)) { /* ailes de plumes dans le dos */ } }
  else { for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.2; m.body.box(0.004, 0.14, 0.004, BOIS, { x: x - 0.03, y: 0.02, z: 0.2, rx: -0.5 }); m.body.box(0.004, 0.14, 0.004, BOIS, { x: x + 0.03, y: 0.02, z: 0.2, rx: -0.5 }); m.body.box(0.07, 0.004, 0.004, BOIS, { x, y: 0.08, z: 0.16 });
      A(m, 'fusee' + i, geoDe(g => { g.cyl(0.008, 0.008, 0.07, 6, FER, { rx: -0.5 }); g.box(0.002, 0.14, 0.002, BOIS, { y: -0.1, rx: -0.5 }); g.cone(0.01, 0.03, 5, 0xffa040, { y: -0.03, z: -0.02, rx: Math.PI - 0.5 }); }), { glow: true, move: (t, o) => { const u = ((t * 0.35 + i * 0.33) % 1); return u < 0.25 ? o.makeTranslation(x, 0.1 + u * 3, 0.2 + u * 5) : u < 0.3 ? o.makeScale(0, 0, 0) : o.makeTranslation(x, 0.1, 0.2); } }); m.emitters.push({ x, y: 0.12, z: 0.22, type: 'smoke', rate: 0.3 }); }
    carre(m, 'servants', { ...T, arme: null }, 2, 4, 0, -0.06); }
  etendard(m, -0.34, 0.24, couleur, 0.3); m.height = 0.42; return m;
};
// Tours de défense (trois niveaux), pièges et ennemis : à la poudre de 1700 à 1816, à la corde dans l'Antiquité
const NIV = (v) => (v % 3) + 1, gabions = (m, r, n = 10, ouv = 0) => { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; if (ouv && Math.abs(a - Math.PI * 1.5) < ouv) continue; m.body.cyl(0.05, 0.055, 0.09, 8, 0xb89a6a, { x: Math.cos(a) * r, z: Math.sin(a) * r }); m.body.cyl(0.045, 0.045, 0.006, 8, 0x7a6a4a, { x: Math.cos(a) * r, y: 0.09, z: Math.sin(a) * r }); } };
const tourBois = (m, h, w = 0.16) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.seg([a * w * 1.2, 0, b * w * 1.2], [a * w, h, b * w], 0.012, BRUN); m.body.box(w * 2.3, 0.012, w * 2.3, BOIS, { y: h }); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m.body.box(a ? 0.012 : w * 2.3, 0.05, a ? w * 2.3 : 0.012, 0x9a6a42, { x: a * w * 1.15, y: h + 0.012, z: b * w * 1.15 }); };
const eclair = (m, id, x, y, z, ph = 0) => A(m, id, geoDe(g => g.box(0.03, 0.012, 0.012, 0xffe0a0)), { glow: true, move: (t, o) => ((t * 0.8 + ph) % 1 < 0.08 ? o.makeTranslation(x, y, z) : o.makeScale(0, 0, 0)) });
Object.assign(TROUPES, {
  tour_rapide(rng, v, couleur) {
    const m = M(), n = NIV(v), T = tenue(); if (ANTIQUE()) { const h = 0.22 + n * 0.07; tourBois(m, h); m.body.cone(0.26, 0.1, 4, CHAUME[0], { y: h + 0.14, ry: 0.785 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.01, 0.14, 0.01, BRUN, { x: a * 0.16, y: h, z: b * 0.16 });
      pas('archers', m, geoDe(g => { for (let i = 0; i < n + 1; i++) figurine(g, (i - n / 2) * 0.09, 0.08, { ...T, arme: 'arc', bouclier: null }, 2.4); }), 2, 0.004); m.parts[m.parts.length - 1].move = (t, o) => o.makeTranslation(0, h + 0.012, 0); A(m, 'fleche', geoDe(g => g.box(0.003, 0.003, 0.08, BOIS)), (t, o) => { const u = (t * 0.9) % 1; return u < 0.4 ? o.makeTranslation(0, h + 0.1 - u * 0.2, 0.2 + u * 1.2) : o.makeScale(0, 0, 0); }); m.height = h + 0.3; }
    else { gabions(m, 0.3, 12, 0.4); m.body.cyl(0.26, 0.28, 0.03, 12, 0xa89a6a); pas('fusiliers', m, geoDe(g => { for (let i = 0; i < n + 2; i++) { const a = -0.9 + i * 1.8 / (n + 1); figurine(g, Math.sin(a) * 0.2, Math.cos(a) * 0.2, T, 2.4, a); } }), 2, 0.003); for (let i = 0; i < n + 2; i++) { const a = -0.9 + i * 1.8 / (n + 1); eclair(m, 'feu' + i, Math.sin(a) * 0.3, 0.13, Math.cos(a) * 0.3, i * 0.23); } m.emitters.push({ x: 0, y: 0.14, z: 0.3, type: 'smoke', rate: 0.3 }); if (n > 1) m.body.box(0.3, 0.012, 0.3, BOIS, { y: 0.0 }); if (n > 2) for (let k = 0; k < 8; k++) m.body.box(0.004, 0.06, 0.004, BRUN, { x: Math.cos(k * 0.785) * 0.4, y: 0.0, z: Math.sin(k * 0.785) * 0.4, rz: 0.5 }); m.height = 0.3; }
    etendard(m, -0.2, -0.16, couleur, 0.24 + (ANTIQUE() ? 0.2 : 0)); return m;
  },
  tour_zone(rng, v, couleur) {
    const m = M(), n = NIV(v); m.body.cyl(0.34, 0.38, 0.04, 12, 0xa89a6a); if (ANTIQUE()) { m.body.box(0.2, 0.04, 0.34, BOIS, { y: 0.04 }); for (const s of [-1, 1]) { m.body.box(0.02, 0.2, 0.02, BRUN, { x: s * 0.09, y: 0.04, z: 0.06 }); for (const z of [-0.12, 0.12]) m.body.cyl(0.04, 0.04, 0.012, 8, BRUN, { x: s * 0.11, y: 0.06, z, rz: Math.PI / 2 }); } m.body.box(0.2, 0.02, 0.02, BRUN, { y: 0.24, z: 0.06 });
      A(m, 'bras', geoDe(g => { g.box(0.016, 0.3 + n * 0.03, 0.016, BOIS, { y: 0.0 }); g.ball(0.03, PIERRE, { y: 0.3 + n * 0.03 }, 0); }), (t, o) => { const u = (t * 0.5) % 1; return o.makeRotationX(u < 0.15 ? -1.2 + u * 12 : 0.6 - Math.min(1, (u - 0.15) * 1.4) * 1.8).setPosition(0, 0.1, -0.06); }); for (let k = 0; k < 2 + n; k++) m.body.ball(0.03, PIERRE, { x: -0.2 + (k % 3) * 0.05, y: 0.06, z: -0.2 - (k > 2 ? 0.05 : 0) }, 0); pas('servants', m, geoDe(g => { figurine(g, 0.2, 0, { ...tenue(), arme: null, bouclier: null }); figurine(g, -0.2, 0.1, { ...tenue(), arme: null, bouclier: null }); }), 2, 0.003); m.height = 0.5; }
    else { gabions(m, 0.34, 10, 0.5); batterie(m, n, 0.1, 2.6 + n * 0.2); for (let k = 0; k < 3 + n * 2; k++) m.body.ball(0.016, 0x3d3a44, { x: -0.2 + (k % 4) * 0.03, y: 0.05 + (k > 3 ? 0.02 : 0), z: -0.2 }, 0); tonneaux(m, 0.16, -0.22, 2); m.height = 0.3; }
    etendard(m, -0.26, -0.2, couleur, 0.26); return m;
  },
  tour_lent(rng, v, couleur) {
    const m = M(), n = NIV(v); if (ANTIQUE()) { const h = 0.2 + n * 0.05; tourBois(m, h, 0.14); m.body.cyl(0.07, 0.05, 0.07, 8, 0x3d3a44, { y: h + 0.02 }); m.neon.cone(0.03, 0.05, 5, 0xffa040, { y: h - 0.03 }); m.emitters.push({ x: 0, y: h + 0.14, z: 0, type: 'dark', rate: 1 + n * 0.4 });
      A(m, 'poix', geoDe(g => g.box(0.02, 0.1, 0.02, 0x2a2018)), (t, o) => { const u = (t * 0.6) % 1; return u < 0.5 ? o.makeScale(1, 0.2 + u * 2, 1).setPosition(0, h - u * 0.3, 0.2) : o.makeScale(0, 0, 0); }); pas('servant', m, geoDe(g => figurine(g, 0.1, 0, { ...tenue(), arme: null, bouclier: null })), 2, 0.003); m.parts[m.parts.length - 1].move = (t, o) => o.makeTranslation(0, h + 0.012, 0); m.height = h + 0.2; }
    else { m.body.cyl(0.3, 0.34, 0.03, 12, 0xa89a6a); m.body.box(0.2, 0.08, 0.14, ERE === 'industrie' ? 0x4a4654 : 0x8a3a2a, { y: 0.05 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.cyl(0.035, 0.035, 0.012, 8, BRUN, { x: a * 0.11, y: 0.035, z: b * 0.06, rx: Math.PI / 2 }); m.body.cyl(0.03, 0.03, 0.1, 8, OR, { y: 0.13 });
      A(m, 'balancier', geoDe(g => { g.box(0.34, 0.012, 0.012, BOIS); g.box(0.012, 0.012, 0.08, BOIS, { x: 0.17 }); g.box(0.012, 0.012, 0.08, BOIS, { x: -0.17 }); }), balance(0, 0.24, 0, 0.3, 3, 'z')); A(m, 'jet', jet(0.2 + n * 0.06, 0.012), (t, o) => o.makeRotationX(1.0).multiply(new THREE.Matrix4().makeScale(1, 0.8 + Math.sin(t * 6) * 0.2, 1)).setPosition(0, 0.2, 0.08));
      pas('pompiers', m, geoDe(g => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) figurine(g, s * 0.2, (i - (n - 1) / 2) * 0.08, { ...tenue(), arme: null, coiffe: 'casque', plumet: OR }); }), 6, 0.006); if (ERE === 'industrie') { m.body.cyl(0.02, 0.026, 0.16, 6, 0x4a4654, { x: 0.06, y: 0.13, z: -0.04 }); m.emitters.push({ x: 0.06, y: 0.3, z: -0.04, type: 'steam', rate: 1.5 }); } for (let k = 0; k < 2 + n; k++) m.body.cyl(0.02, 0.016, 0.03, 8, BOIS, { x: -0.1 + k * 0.05, y: 0.03, z: -0.2 }); m.height = 0.4; }
    etendard(m, -0.22, -0.2, couleur, 0.24); return m;
  },
  tour_loin(rng, v, couleur) {
    const m = M(), n = NIV(v); m.body.cyl(0.3, 0.34, 0.04 + n * 0.03, 12, ANTIQUE() ? 0xa89a6a : PIERRE); const y = 0.04 + n * 0.03;
    if (ANTIQUE()) { A(m, 'scorpion', geoDe(g => { g.box(0.05, 0.04, 0.2, BOIS, { y: 0.06 }); g.box(0.3, 0.012, 0.012, BOIS, { y: 0.1, z: 0.08 }); g.box(0.004, 0.004, 0.24, FER, { y: 0.1 }); for (const s of [-1, 1]) g.box(0.012, 0.1, 0.012, BRUN, { x: s * 0.03, y: 0.0, rz: s * 0.2 }); }), (t, o) => o.makeRotationY(Math.sin(t * 0.4) * 0.7).setPosition(0, y, 0)); A(m, 'carreau', geoDe(g => g.box(0.004, 0.004, 0.12, BOIS)), (t, o) => { const u = (t * 0.5) % 1; return u < 0.3 ? o.makeTranslation(0, y + 0.1, 0.1 + u * 2.4) : o.makeScale(0, 0, 0); }); }
    else { A(m, 'couleuvrine', geoDe(g => { piece(g, 0, 0, 3 + n * 0.3); g.cyl(0.012, 0.014, 0.2 + n * 0.04, 6, 0x4a5a4a, { y: 0.036, z: 0.12, rx: Math.PI / 2 }); }), (t, o) => o.makeRotationY(Math.sin(t * 0.3) * 0.5).setPosition(0, y, -(Math.max(0, Math.sin(t * 0.5)) ** 10) * 0.03)); eclair(m, 'feu', 0, y + 0.05, 0.36, 0); m.emitters.push({ x: 0, y: y + 0.08, z: 0.34, type: 'smoke', rate: 0.2 }); for (let k = 0; k < 3 + n; k++) m.body.ball(0.016, 0x3d3a44, { x: 0.16 + (k % 2) * 0.03, y, z: -0.1 + (k >> 1) * 0.03 }, 0); }
    pas('servants', m, geoDe(g => { figurine(g, 0.18, 0, { ...tenue(), arme: null, bouclier: null }); figurine(g, -0.18, -0.06, { ...tenue(), arme: 'lance', bouclier: null }); }), 2, 0.003); m.parts[m.parts.length - 1].move = (t, o) => o.makeTranslation(0, y, 0); etendard(m, -0.2, -0.2, couleur, 0.26 + y); m.height = 0.4; return m;
  },
  piege_pointes(rng) { const m = M(); for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const x = -0.3 + k * 0.12 + (r % 2) * 0.06, z = -0.14 + r * 0.14; if (ANTIQUE()) m.body.cone(0.016, 0.1, 5, 0x9a6a42, { x, z, rz: 0.4 }); else { m.body.box(0.006, 0.14, 0.006, BRUN, { x, y: 0.0, z, rz: 0.7 }); m.body.box(0.006, 0.14, 0.006, BRUN, { x, y: 0.0, z, rz: -0.7 }); } } if (!ANTIQUE()) for (let r = 0; r < 3; r++) m.body.box(0.76, 0.014, 0.014, BOIS, { y: 0.05, z: -0.14 + r * 0.14 }); m.height = 0.14; return m; },                                // pieux, chevaux de frise
  piege_boue(rng) { const m = M(); m.body.cyl(0.5, 0.56, 0.008, 12, 0x6a5232, { sz: 0.8 }); for (let k = 0; k < 7; k++) { const a = rng() * 6.28, r = rng() * 0.36; m.body.cyl(0.05 + rng() * 0.05, 0.06, 0.004, 8, 0x4a3a22, { x: Math.cos(a) * r, y: 0.008, z: Math.sin(a) * r * 0.8 }); } A(m, 'bulles', geoDe(g => { for (let k = 0; k < 4; k++) g.ball(0.012, 0x7a6242, { x: Math.cos(k * 1.7) * 0.2, z: Math.sin(k * 1.7) * 0.16 }, 0); }), (t, o) => o.makeScale(1, 0.3 + Math.abs(Math.sin(t * 1.4)), 1).setPosition(0, 0.012, 0)); for (let k = 0; k < 3; k++) m.body.box(0.2, 0.012, 0.03, 0x7a5a3a, { x: -0.2 + k * 0.2, y: 0.008, z: 0.1 - k * 0.1, ry: k }); m.height = 0.05; return m; },
  piege_mine(rng) { const m = M(); if (ANTIQUE()) { m.body.cyl(0.24, 0.24, 0.004, 10, 0x4a3a22); for (let k = 0; k < 9; k++) m.body.cone(0.012, 0.06, 5, 0x9a6a42, { x: Math.cos(k * 0.7) * 0.14, y: -0.02, z: Math.sin(k * 0.7) * 0.14 }); for (let k = 0; k < 5; k++) m.body.box(0.3, 0.004, 0.02, 0x8a9a5a, { ry: k * 0.6, y: 0.004 }); } // trou de loup
    else { for (let k = 0; k < 3; k++) { m.body.cyl(0.05, 0.05, 0.1, 8, BOIS, { x: -0.08 + k * 0.08, z: (k % 2) * 0.05 }); m.body.cyl(0.052, 0.052, 0.008, 8, NOIR, { x: -0.08 + k * 0.08, y: 0.03, z: (k % 2) * 0.05 }); } m.body.seg([0.0, 0.1, 0.02], [0.2, 0.01, 0.2], 0.004, 0x4a4654); A(m, 'meche', geoDe(g => g.ball(0.012, 0xffc060, {}, 0)), { glow: true, move: (t, o) => { const u = (t * 0.3) % 1; return o.makeTranslation(0.2 - u * 0.2, 0.012 + u * 0.09, 0.2 - u * 0.18); } }); m.emitters.push({ x: 0.1, y: 0.06, z: 0.1, type: 'smoke', rate: 0.2 }); }
    m.height = 0.12; return m; },
  piege_barrage(rng) { const m = M(); for (let k = 0; k < 6; k++) m.body.cyl(0.03, 0.03, 0.5, 6, k % 2 ? 0x9a6a42 : 0x8a5a3a, { x: -0.25 + k * 0.1, y: 0.03 + (k % 3) * 0.05, z: (k % 2) * 0.06 - 0.03, rz: Math.PI / 2 + (k % 3 - 1) * 0.1, rx: Math.PI / 2 }); ANTIQUE() ? 0 : (tonneaux(m, 0.2, 0.1, 3), caisses(m, -0.3, 0.08, 3)); for (let k = 0; k < 5; k++) m.body.cone(0.014, 0.12, 5, BRUN, { x: -0.3 + k * 0.15, y: 0.06, z: 0.12, rx: 0.9 }); m.body.box(0.7, 0.05, 0.08, 0xa89a6a, { z: -0.1 }); m.height = 0.2; return m; },
});
// Les ennemis : une bande en habits sombres, écharpes rouges
const ENN = () => ANTIQUE() ? { habit: 0x4a3a2a, bas: 0x6a5a4a, coiffe: 'nu', coiffeC: 0x2a2018, arme: 'lance', bouclier: 0x3d3a44, rond: true } : { habit: 0x3d3a44, bas: 0x6a5a4a, coiffe: 'tricorne', revers: ROUGE, arme: 'fusil', buffle: false };
Object.assign(TROUPES, {
  ennemi_fantassin(rng) { const m = M(); carre(m, 'bande', ENN(), 2, 3, 0, 0.06, 3); m.height = 0.2; return m; },
  ennemi_rapide(rng) { const m = M(); escadron(m, 'coureurs', { ...ENN(), arme: 'epee', robe: 0x2a2018, selle: ROUGE }, 2, 0, 0, 3); m.height = 0.3; return m; },
  ennemi_lourd(rng) { const m = M(); carre(m, 'lourds', { ...ENN(), coiffe: ANTIQUE() ? 'casque' : 'bonnet', plumet: ROUGE, bouclier: 0x3d3a44 }, 1, 2, 0, 0, 4.2, 0.14); if (!ANTIQUE()) A(m, 'piece', geoDe(g => piece(g, 0, 0, 3.4, 0, 0x2a2630)), (t, o) => o.makeTranslation(0, 0, 0.2 - Math.max(0, Math.sin(t * 0.6)) ** 10 * 0.03)); m.height = 0.3; return m; },
  ennemi_chef(rng) { const m = M(); A(m, 'chef', geoDe(g => cavalierF(g, 0, 0, { ...ENN(), habit: ROUGE, coiffe: ANTIQUE() ? 'casque' : 'bicorne', plumet: NOIR, arme: 'epee', robe: 0x2a2018, selle: 0x2a2630 }, 4.4)), (t, o) => o.makeRotationX(-(Math.max(0, Math.sin(t * 0.8)) ** 6) * 0.3).setPosition(0, 0, 0)); carre(m, 'gardes', ENN(), 1, 2, 0, -0.2, 3, 0.3); drapeau(m, 0.2, 0, -0.1, '#3d3a44', 0.34); m.height = 0.4; return m; },
  // Antiquité
  phalange(rng, v, couleur = ROY) { const m = M(); socle(m, couleur, 0.56); carre(m, 'phalange', (r) => ({ habit: [0x6a8a4a, 0x8a3a2a, 0x3a5a8a][r % 3], bas: 0x8a6a4a, coiffe: r ? 'nu' : 'casque', arme: 'lance', bouclier: [ROUGE, 0x3a5a8a, OR][r % 3], rond: true }), 3, 7, 0, 0.14); A(m, 'carnyx', geoDe(g => { figurine(g, 0, 0, { habit: 0x8a3ab0, bas: 0x8a6a4a, coiffe: 'nu', arme: null }, 2.6); g.box(0.006, 0.16, 0.006, OR, { x: 0.03, y: 0.06 }); g.box(0.006, 0.02, 0.04, OR, { x: 0.03, y: 0.22, z: 0.016 }); }), (t, o) => o.makeRotationZ(Math.sin(t * 1.4) * 0.06).setPosition(-0.36, 0.02, 0.22)); etendard(m, 0.36, 0.22, couleur, 0.3); m.height = 0.4; return m; },
  char(rng, v, couleur = ROY) { const m = M(); socle(m, couleur, 0.5); for (const [i, x] of [-0.2, 0.2].entries()) A(m, 'char' + i, geoDe(g => { for (const s of [-1, 1]) monture(g, s * 0.045, 0.14, s > 0 ? 0xd8d2c8 : 0x5b3a1e, 2.6); g.box(0.012, 0.012, 0.16, BOIS, { y: 0.05, z: 0.04 }); g.box(0.1, 0.012, 0.09, BOIS, { y: 0.04, z: -0.06 }); g.box(0.1, 0.05, 0.008, 0x9a6a42, { y: 0.05, z: -0.02 }); for (const s of [-1, 1]) { g.cyl(0.045, 0.045, 0.008, 10, BRUN, { x: s * 0.06, y: 0.045, z: -0.06, rz: Math.PI / 2 }); g.box(0.008, 0.05, 0.1, 0x9a6a42, { x: s * 0.05, y: 0.05, z: -0.06 }); }
      figurine(g, -0.02, -0.07, { habit: 0x8a3a2a, bas: 0x8a6a4a, coiffe: 'nu', arme: 'lance', bouclier: null }, 2.6); figurine(g, 0.025, -0.04, { habit: 0x6a8a4a, bas: 0x8a6a4a, coiffe: 'nu', arme: null }, 2.4); }), (t, o) => o.makeTranslation(x, 0.02 + Math.abs(Math.sin(t * 4 + i)) * 0.006, Math.sin(t * 0.8 + i * 2) * 0.06)); etendard(m, 0, -0.3, couleur, 0.3); m.height = 0.4; return m; },
  legion(rng, v, couleur = ROY) { const m = M(), L = { habit: ROUGE, bas: PEAU, coiffe: 'casque', arme: 'pilum', bouclier: 0xa8302a }; socle(m, couleur, 0.6); carre(m, 'centurie', L, 4, 7, 0, 0.18); pas('centurion', m, geoDe(g => figurine(g, 0.34, 0.26, { ...L, plumet: BLANC, arme: 'epee', bouclier: null }, 2.8))); m.body.box(0.006, 0.3, 0.006, BOIS, { x: -0.34, y: 0.02, z: 0.26 }); m.body.box(0.05, 0.02, 0.012, OR, { x: -0.34, y: 0.32, z: 0.26 }); m.body.box(0.02, 0.03, 0.03, OR, { x: -0.34, y: 0.34, z: 0.26 }); m.body.box(0.04, 0.03, 0.004, ROUGE, { x: -0.34, y: 0.27, z: 0.26 }); pas('aquilifer', m, geoDe(g => figurine(g, -0.37, 0.24, { ...L, arme: null, bouclier: null }, 2.6))); m.height = 0.42; return m; }, // l'aigle
  tortue(rng, v, couleur = ROY) { const m = M(); socle(m, couleur, 0.5); A(m, 'tortue', geoDe(g => { for (let r = 0; r < 4; r++) for (let f = 0; f < 4; f++) { const x = (f - 1.5) * 0.08, z = 0.12 - r * 0.08; g.box(0.014, 0.05, 0.02, ROUGE, { x, z }); g.box(0.07, 0.008, 0.07, 0xa8302a, { x, y: 0.1 + ((r + f) % 2) * 0.004, z, rx: 0.08 }); g.ball(0.012, OR, { x, y: 0.108, z }, 0); } for (let f = 0; f < 4; f++) g.box(0.07, 0.08, 0.008, 0xa8302a, { x: (f - 1.5) * 0.08, y: 0.02, z: 0.17 }); for (const s of [-1, 1]) for (let r = 0; r < 4; r++) g.box(0.008, 0.08, 0.07, 0xa8302a, { x: s * 0.165, y: 0.02, z: 0.12 - r * 0.08 }); }), (t, o) => o.makeTranslation(0, 0.02 + Math.abs(Math.sin(t * 3)) * 0.004, Math.sin(t * 0.6) * 0.05)); etendard(m, 0.36, -0.26, couleur, 0.3); m.height = 0.3; return m; },
  onagre(rng, v, couleur = ROY) { const m = TROUPES.tour_zone(rng, 1, couleur); A(m, 'scorpion', geoDe(g => { g.box(0.04, 0.03, 0.16, BOIS, { y: 0.05 }); g.box(0.22, 0.01, 0.01, BOIS, { y: 0.08, z: 0.06 }); g.box(0.004, 0.004, 0.2, FER, { y: 0.08 }); }), (t, o) => o.makeRotationY(0.6 + Math.sin(t * 0.4) * 0.4).setPosition(0.36, 0.0, 0.2)); return m; },
});
const _v = new THREE.Vector3();
const G_ = (r = 0) => ({ habit: [0x6a8a4a, 0x8a3a2a, 0x3a5a8a][r % 3], bas: 0x8a6a4a, coiffe: 'nu', arme: 'lance', bouclier: [ROUGE, 0x3a5a8a, OR][r % 3], rond: true }), R_ = { habit: ROUGE, bas: PEAU, coiffe: 'casque', arme: 'pilum', bouclier: 0xa8302a };
/** Un camp antique : bivouac (tentes ou huttes, feux, dormeurs), retranchement (fossé, pieux, terrassiers), position défensive (chariots en cercle ou camp fermé). */
function camp(genre, rom, couleur) {
  const m = M(), T = rom ? R_ : G_(1); socle(m, couleur, 0.6);
  const abri = (x, z, ry = 0) => rom ? (m.body.roof(0.12, 0.16, 0.07, 0xd8c9a0, { x, y: 0.02, z, ry }), m.body.box(0.004, 0.09, 0.004, BOIS, { x, y: 0.02, z })) : (m.body.cone(0.08, 0.1, 7, 0xb8964a, { x, y: 0.02, z }), m.body.box(0.02, 0.04, 0.006, 0x4a3a2a, { x, y: 0.02, z: z + 0.07 }));
  if (genre === 'bivouac') { for (const [x, z, ry] of [[-0.34, -0.2, 0], [0, -0.34, 0], [0.34, -0.2, 0], [-0.3, 0.26, 1.57]]) abri(x, z, ry); feu(m, 0, 0.04, 0.6); for (let k = 0; k < 4; k++) m.body.box(0.014, 0.008, 0.04, [0x8a6a4a, 0x6a5a4a][k % 2], { x: Math.cos(k * 1.57) * 0.12, y: 0.02, z: 0.04 + Math.sin(k * 1.57) * 0.12, ry: k * 1.57 }); // dormeurs autour du feu
    A(m, 'veilleur', geoDe(g => figurine(g, 0, 0, T, 2.6)), trajet([[0.3, 0.3], [0.46, 0.1], [0.3, -0.04]], 0.012, 0)); A(m, 'cuisinier', geoDe(g => figurine(g, 0, 0, { ...T, arme: null, bouclier: null }, 2.6)), (t, o) => o.makeRotationZ(Math.sin(t * 2) * 0.08).setPosition(0.08, 0.02, 0.06)); tonneaux(m, 0.3, 0.36, 3); for (let k = 0; k < 3; k++) m.body.box(0.004, 0.14, 0.004, BOIS, { x: -0.06 + k * 0.012, y: 0.02, z: 0.34, rz: (k - 1) * 0.25 }); }
  else if (genre === 'retranchement') { for (let i = 0; i < 6; i++) { const a = i * 1.047, b = a + 1.047, x0 = Math.cos(a) * 0.5, z0 = Math.sin(a) * 0.5, x1 = Math.cos(b) * 0.5, z1 = Math.sin(b) * 0.5; m.body.box(Math.hypot(x1 - x0, z1 - z0), 0.016, 0.07, 0x6a5236, { x: (x0 + x1) / 2 * 1.1, y: 0.012, z: (z0 + z1) / 2 * 1.1, ry: -Math.atan2(z1 - z0, x1 - x0) }); if (i < 4) palissade(m, x0, z0, x1, z1, rom ? 0.1 : 0.08); else m.body.box(Math.hypot(x1 - x0, z1 - z0), 0.05, 0.05, 0x8a7a5a, { x: (x0 + x1) / 2, y: 0.02, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }); } // quatre pans plantés, deux en terre
    abri(0, -0.1); for (let k = 0; k < 3; k++) A(m, 'terrassier' + k, geoDe(g => { figurine(g, 0, 0, { ...T, arme: null, bouclier: null }, 2.6); g.box(0.004, 0.07, 0.004, BOIS, { x: 0.03, y: 0.03, rz: -0.5 }); }), (t, o) => o.makeRotationX(Math.max(0, Math.sin(t * 3 + k * 2)) * 0.5).setPosition(Math.cos(4.7 + k * 0.5) * 0.42, 0.02, Math.sin(4.7 + k * 0.5) * 0.42)); A(m, 'brouette', charrette(0x8a7a5a), trajet([[0.1, 0.1], [0.3, -0.3]], 0.02, 0)); for (let k = 0; k < 5; k++) m.body.cyl(0.008, 0.008, 0.2, 5, BOIS, { x: -0.2 + k * 0.02, y: 0.03, z: 0.2, rz: Math.PI / 2 }); }
  else { if (rom) { for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785, b = a + 1.571; i === 0 ? (palissade(m, Math.cos(a) * 0.5, Math.sin(a) * 0.5, Math.cos(a) * 0.5 - 0.24, Math.sin(a) * 0.5, 0.11), palissade(m, Math.cos(b) * 0.5 + 0.24, Math.sin(b) * 0.5, Math.cos(b) * 0.5, Math.sin(b) * 0.5, 0.11)) : palissade(m, Math.cos(a) * 0.5, Math.sin(a) * 0.5, Math.cos(b) * 0.5, Math.sin(b) * 0.5, 0.11); m.body.box(0.08, 0.16, 0.08, BOIS, { x: Math.cos(a) * 0.5, z: Math.sin(a) * 0.5 }); m.body.roof(0.1, 0.1, 0.04, 0x8a6a4a, { x: Math.cos(a) * 0.5, y: 0.16, z: Math.sin(a) * 0.5 }); } for (const [x, z] of [[-0.16, -0.14], [0.16, -0.14], [-0.16, 0.1], [0.16, 0.1]]) abri(x, z); } // camp carré, quatre tours, tentes en rangs
    else { for (let k = 0; k < 7; k++) { const a = k * 0.8976 + 0.45; m.body.box(0.2, 0.05, 0.1, 0x9a6a42, { x: Math.cos(a) * 0.46, y: 0.05, z: Math.sin(a) * 0.46, ry: -a + 1.571 }); for (const s of [-1, 1]) m.body.cyl(0.04, 0.04, 0.008, 10, BRUN, { x: Math.cos(a) * 0.46 + Math.cos(a + 1.571) * s * 0.07, y: 0.04, z: Math.sin(a) * 0.46 + Math.sin(a + 1.571) * s * 0.07, rz: Math.PI / 2, ry: -a }); m.body.roof(0.18, 0.09, 0.05, 0xd8c9a0, { x: Math.cos(a) * 0.46, y: 0.1, z: Math.sin(a) * 0.46, ry: -a + 1.571 }); } abri(0, -0.1); feu(m, 0, 0.12, 0.5); } // cercle de chariots bâchés
    for (let k = 0; k < 4; k++) A(m, 'garde' + k, geoDe(g => figurine(g, 0, 0, rom ? R_ : G_(k), 2.6, k * 1.571)), (t, o) => o.makeRotationY(Math.sin(t * 0.5 + k) * 0.5).setPosition(Math.sin(k * 1.571) * 0.3, 0.02, Math.cos(k * 1.571) * 0.3)); }
  etendard(m, 0.1, 0.0, couleur, 0.3); m.height = 0.4; return m;
}
Object.assign(TROUPES, {
  cavalerieG(rng, v, couleur = ROY) { const m = M(); socle(m, couleur, 0.56); escadron(m, 'cavaliers', (i) => ({ ...G_(i), robe: [0x5b3a1e, 0xd8d2c8, 0x8a5a3a, 0x3a2a1e][i % 4], selle: 0x8a3a2a }), 4, 0, 0.1, 2.6); escadron(m, 'suite', (i) => ({ ...G_(i + 1), robe: [0x8a5a3a, 0x5b3a1e, 0xd8d2c8][i % 3] }), 3, 0, -0.2, 2.6); etendard(m, 0.38, -0.3, couleur, 0.3); m.height = 0.4; return m; },
  archersG(rng, v, couleur = ROY) { const m = M(); socle(m, couleur, 0.56); carre(m, 'archers', (r, f) => ({ ...G_(r + f), arme: 'arc', bouclier: null }), 2, 6, 0, 0.1, 2.6, 0.11); for (let k = 0; k < 6; k++) m.body.box(0.004, 0.06, 0.004, BOIS, { x: (k - 2.5) * 0.11, y: 0.02, z: 0.24, rx: 0.5 }); // pieux devant la ligne
    A(m, 'volee', geoDe(g => { for (let k = 0; k < 5; k++) g.box(0.002, 0.002, 0.05, BOIS, { x: (k - 2) * 0.1, rx: -0.5 }); }), (t, o) => { const u = (t * 0.5) % 1; return o.makeTranslation(0, 0.1 + Math.sin(u * Math.PI) * 0.25, 0.1 + u * 0.9).scale(_v.setScalar(u < 0.9 ? 1 : 0.001)); }); etendard(m, 0.38, -0.3, couleur, 0.3); m.height = 0.4; return m; },
  cavalerieR(rng, v, couleur = ROY) { const m = M(); socle(m, couleur, 0.56); escadron(m, 'equites', { ...R_, arme: 'lance', robe: 0x5b3a1e, selle: ROUGE }, 4, 0, 0.1, 2.6); escadron(m, 'turme', { ...R_, arme: 'lance', robe: 0x8a5a3a, selle: ROUGE }, 3, 0, -0.2, 2.6); pas('decurion', m, geoDe(g => cavalierF(g, 0.36, 0.26, { ...R_, plumet: BLANC, arme: 'epee', robe: 0xd8d2c8, selle: 0x8a3ab0 }, 2.8))); etendard(m, -0.38, -0.3, couleur, 0.3); m.height = 0.4; return m; },
  bivouacG: (rng, v, couleur = ROY) => camp('bivouac', false, couleur), retranchementG: (rng, v, couleur = ROY) => camp('retranchement', false, couleur), defenseG: (rng, v, couleur = ROY) => camp('defense', false, couleur),
  bivouacR: (rng, v, couleur = ROY) => camp('bivouac', true, couleur), retranchementR: (rng, v, couleur = ROY) => camp('retranchement', true, couleur), defenseR: (rng, v, couleur = ROY) => camp('defense', true, couleur),
});
/** Les troupes, agents et défenses d'une époque : suffixe du type → (rng, variante, couleur) → modèle. */
export const troupesDe = (ep) => Object.fromEntries(Object.keys(TROUPES).map(cle => [cle, (rng, v, couleur) => { style(ep); return TROUPES[cle](rng, v, couleur); }]));

// ─────────────────────────────────────────────────────────────
//  Navires, et le kit prêté au monde vivant (Anciens.js) : personnages, attelages, ouvrages.
// ─────────────────────────────────────────────────────────────
/** Un navire posé sur sa ligne de flottaison, la proue vers +z : 'vaisseau', 'fregate', 'corvette', 'flute' (marchand), 'vapeur', 'galere', 'chaloupe'. */
const navire = (genre = 'fregate', couleur = '#2f5fa8') => geoDe(g => {
  const N = { vaisseau: [0.36, 0.1, 3, 2], fregate: [0.3, 0.085, 3, 1], corvette: [0.22, 0.07, 2, 1], flute: [0.26, 0.1, 2, 0], vapeur: [0.3, 0.08, 1, 1], galere: [0.3, 0.06, 1, 0], chaloupe: [0.09, 0.03, 0, 0] }[genre] || [0.3, 0.085, 3, 1], [L, l, mats, ponts] = N, pav = new THREE.Color(couleur).getHex();
  const coque = genre === 'flute' ? 0x8a5a3a : genre === 'galere' ? 0x9a6a42 : 0x4a3a2a; g.box(l, 0.05, L * 0.8, coque, { y: -0.012 }); g.box(l * 0.7, 0.05, L * 0.16, coque, { y: -0.008, z: L * 0.46 }); g.box(l * 0.9, 0.04, L * 0.14, coque, { y: 0.03, z: -L * 0.36 }); g.box(l * 0.86, 0.004, L * 0.78, 0xb89a6a, { y: 0.038 });
  if (genre === 'chaloupe') { for (let k = 0; k < 4; k++) { g.box(0.008, 0.02, 0.008, 0x3a5a8a, { x: (k % 2 ? 1 : -1) * 0.008, y: 0.03, z: -0.02 + (k >> 1) * 0.03 }); g.box(0.05, 0.002, 0.004, BOIS, { x: (k % 2 ? 1 : -1) * 0.03, y: 0.03, z: -0.02 + (k >> 1) * 0.03 }); } return; }
  for (let p = 0; p < ponts; p++) { g.box(l + 0.004, 0.012, L * 0.74, p % 2 ? 0xe2c25a : 0xd8b84a, { y: 0.0 + p * 0.018 }); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) g.box(0.004, 0.008, 0.012, NOIR, { x: s * (l / 2 + 0.003), y: 0.002 + p * 0.018, z: -L * 0.3 + k * L * 0.12 }); }                     // lisses et sabords
  if (genre === 'galere') { for (let k = 0; k < 7; k++) for (const s of [-1, 1]) g.box(0.07, 0.003, 0.004, BOIS, { x: s * (l / 2 + 0.03), y: 0.01, z: -L * 0.3 + k * L * 0.1, rz: -s * 0.3 }); g.cone(0.014, 0.05, 5, 0xb8bcc6, { y: -0.005, z: L * 0.56, rx: Math.PI / 2 }); }                           // rames, éperon
  if (genre === 'vapeur') { g.cyl(0.016, 0.02, 0.12, 8, NOIR, { y: 0.04, z: -0.02 }); for (const s of [-1, 1]) g.cyl(0.04, 0.04, 0.016, 10, 0x8a2a2a, { x: s * (l / 2 + 0.008), y: 0.01, rz: Math.PI / 2 }); }                                                                                     // cheminée, roues à aubes
  for (let k = 0; k < mats; k++) { const z = mats === 1 ? (genre === 'vapeur' ? 0.08 : 0) : -L * 0.26 + k * L * 0.52 / (mats - 1), h = L * (genre === 'galere' ? 0.5 : 0.78) * (k === 1 || mats < 3 ? 1 : 0.86); g.cyl(0.004, 0.006, h, 5, BOIS, { y: 0.04, z });
    g.box(l * 1.5, h * 0.3, 0.004, 0xf0ead8, { y: 0.07, z: z + 0.006 }); if (genre !== 'galere' && genre !== 'vapeur') { g.box(l * 1.2, h * 0.24, 0.004, 0xf0ead8, { y: 0.08 + h * 0.34, z: z + 0.006 }); if (genre !== 'corvette') g.box(l * 0.9, h * 0.16, 0.004, 0xf0ead8, { y: 0.09 + h * 0.62, z: z + 0.006 }); } }
  if (mats) { g.box(0.003, 0.003, L * 0.3, BOIS, { y: 0.07, z: L * 0.6, rx: -0.3 }); g.box(0.004, 0.05, 0.05, 0xf0ead8, { y: 0.08, z: L * 0.5, rx: -0.6 }); g.box(0.04, 0.026, 0.003, pav, { x: 0.02, y: 0.1, z: -L * 0.42 }); g.box(0.003, 0.08, 0.003, BOIS, { y: 0.05, z: -L * 0.42 }); }           // beaupré, foc, pavillon
});
/** Les aides du kit, pour qui dessine le monde vivant : appeler KIT.style(époque) avant de s'en servir. */
export const KIT = { ere: () => ERE, surTenue: (o) => { SUR_TENUE = o || null; }, hutte, modele: M, anime: A, socle, pas, carre, escadron, batterie, etendard, linge, etal, lanterne, style, tenue, ANTIQUE, figurine, cavalierF, monture, piece, perso, dame, soldat, enfant, charrette, carrosse, peloton, cavalier, centurie, legionnaire, canon, oiseaux, navire, rempart, palissade, torche, feu, tonneaux, caisses, sacs, drapeau, couleurs: () => ({ BLEU, BLANC, ROUGE, OR, NOIR, BOIS, BRUN, PIERRE, FER, PEAU, CHAUME, MURS }) };

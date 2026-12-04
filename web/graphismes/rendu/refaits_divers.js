// Ce que espions.js, chroniques.js, rail.js, routes.js et marine.js dessinaient avec les boîtes de web_engine, redessiné avec la
// géométrie du moteur (Geo, figurines et montures du KIT). Chaque fonction garde le repère, les unités et l'orientation du code
// appelant (rappelés en tête de section) : seule la forme change, pas le placement ni les trajets.
// (Ne dépend que du moteur : s'importe dans Node pour être vérifié.)
import * as THREE from '../three/three.module.js';
import { Geo, geoDe } from '../engine/models.js';
import { KIT, REFAITS } from '../engine/Empire.js';

const BOIS = 0x7a5236, BRUN = 0x5b3a1e, NOIR = 0x24222a, FER = 0x4a4e58, TOILE = 0xf0ead8, PEAU = 0xf0c8a0, OR = 0xd8b24a, VITRE = 0x2f3446, Q = Math.PI / 2;
/** Le dessin (sur un Geo) ajouté à un lot de web_engine, tel quel (rend vrai). */
const dans = (L, dessin) => { L.g.push(geoDe(dessin)); return true; };
/** De même, tourné de ry (comme put) et posé en (x, y, z). */
const poseDans = (L, dessin, x, y, z, ry = 0) => { L.g.push(geoDe(dessin).rotateY(ry).translate(x, y, z)); return true; };
// un cylindre couché, centré en (x, y, z) : le long de x, ou de z
const axeX = (g, r, h, seg, c, x, y, z = 0) => g.cyl(r, r, h, seg, c, { x: x - h / 2, y, z, rz: -Q });
const axeZ = (g, r, h, seg, c, x, y, z = 0) => g.cyl(r, r, h, seg, c, { x, y, z: z - h / 2, rx: Q });
/** Une figurine du KIT debout à la hauteur y (KIT.figurine la pose à y = 0). */
function fig(g, x, y, z, o, k, ry = Q) { const G = new Geo(); KIT.figurine(G, x, z, o, k, ry); for (let i = 1; i < G.pos.length; i += 3) G.pos[i] += y; g.merge(G); }
const civil = (habit, extra = {}) => ({ habit, bas: 0x4a4038, coiffeC: BRUN, buffle: false, arme: null, ...extra });

// ───────────────────────────────────────────────────────────── espions.js : unités de web_power (l'espion fait 2,9 de haut), face à +x
/** L'espion : figurine en cape sombre, écharpe du royaume, coiffe de l'époque, lanterne (1700, Lumières) ou sacoche. */
export function espionRefait(L, roy, epoque) {
  return dans(L, g => {
    const k = 58, cape = 0x2f3542, lant = epoque === 'ancien' || epoque === 'lumieres';
    KIT.figurine(g, 0, 0, civil(cape, { bas: 0x2b2b30, coiffeC: NOIR, coiffe: epoque === 'empire' ? 'bicorne' : epoque === 'industrie' ? undefined : 'tricorne' }), k, Q);
    if (epoque === 'industrie') g.cyl(0.25, 0.27, 0.55, 10, NOIR, { y: 2.66 });                    // haut-de-forme (sur le bord plat de la figurine)
    g.cone(0.6, 1.5, 7, 0x242a36, { x: -0.12, y: 0.42 }); g.box(0.1, 0.9, 0.5, 0x242a36, { x: -0.4, y: 0.3, rz: -0.12 }); // la cape, et son pan qui traîne
    g.cyl(0.3, 0.34, 0.16, 8, roy, { y: 1.8 }); g.box(0.08, 0.5, 0.16, roy, { x: -0.3, y: 1.3, z: -0.2, rz: -0.2 });      // écharpe aux couleurs du royaume
    if (lant) { g.seg([0.1, 1.6, 0.36], [0.44, 1.5, 0.52], 0.05, cape); g.box(0.04, 0.16, 0.04, NOIR, { x: 0.44, y: 1.34, z: 0.52 }); g.box(0.2, 0.26, 0.2, 0xffd36a, { x: 0.44, y: 1.08, z: 0.52 }); g.cone(0.17, 0.1, 4, NOIR, { x: 0.44, y: 1.34, z: 0.52, ry: Q / 2 }); g.box(0.24, 0.04, 0.24, NOIR, { x: 0.44, y: 1.05, z: 0.52 }); }
    else { g.box(0.2, 0.4, 0.34, 0x7a4a24, { x: -0.05, y: 0.98, z: 0.5 }); g.box(0.22, 0.14, 0.36, 0x5a3418, { x: -0.05, y: 1.26, z: 0.5 }); g.seg([-0.05, 1.38, 0.5], [0.02, 1.84, -0.3], 0.03, 0x5a3418); }
  });
}
/** La longue-vue en laiton, tenue à l'œil (pointée vers +x). */
export const longueVueRefaite = L => dans(L, g => { g.seg([0.2, 2.24, 0.14], [0.95, 2.44, 0.14], 0.07, 0xc9a24a, 6); g.seg([0.95, 2.44, 0.14], [1.45, 2.57, 0.14], 0.1, 0xb8892e, 6); g.seg([0.9, 2.42, 0.14], [1.0, 2.45, 0.14], 0.115, 0x8a6a2a, 6); g.seg([0.05, 1.7, 0.36], [0.6, 2.3, 0.2], 0.055, 0x2f3542); });
/** Le rouleau de plans volés, levé au-dessus de la tête : parchemin, ruban rouge, embouts. */
export const plansRefaits = L => dans(L, g => { axeZ(g, 0.13, 0.95, 10, 0xf2e6c4, 0, 3.05, 0); axeZ(g, 0.145, 0.14, 10, 0xb8322a, 0, 3.05, 0); for (const s of [-1, 1]) g.ball(0.07, 0x8a6a2a, { y: 3.05, z: s * 0.5 }); g.box(0.1, 0.16, 0.02, 0xb8322a, { x: 0.02, y: 2.78, z: 0.02 }); g.box(0.1, 0.7, 0.1, PEAU, { y: 2.25, z: 0.25 }); });
/** La cage de fer qui tombe sur l'espion démasqué : barreaux, cerclages, toit, anneau, porte cadenassée. */
export function cageRefaite(L) {
  return dans(L, g => {
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.cyl(0.045, 0.045, 2.9, 5, FER, { x: Math.cos(a) * 0.8, z: Math.sin(a) * 0.8 }); }
    g.cyl(0.9, 0.92, 0.12, 12, 0x3a3a40); g.cyl(0.9, 0.9, 0.12, 12, 0x3a3a40, { y: 2.84 }); g.cone(0.95, 0.5, 12, FER, { y: 2.96 });
    for (const y of [1.0, 1.9]) g.add(new THREE.TorusGeometry(0.8, 0.045, 4, 12).rotateX(Q), 0x3a3a40, { y });
    g.add(new THREE.TorusGeometry(0.14, 0.04, 4, 8), 0x3a3a40, { y: 3.56 }); g.box(0.06, 0.34, 0.22, OR, { x: 0.84, y: 1.3 });                  // anneau de levage, cadenas
  });
}

// ───────────────────────────────────────────────────────────── chroniques.js : 10 unités par case, les convois roulent vers +x
const K_GENS = 32;
/** Un habitant debout en (x, z), face à +x. */
export const villageoisRefait = (L, habit, x = 0, z = 0) => dans(L, g => fig(g, x, 0, z, civil(habit), K_GENS));
const roue = (g, x, z, r, c = BRUN) => { axeZ(g, r, 0.07, 10, c, x, r, z); axeZ(g, r * 0.3, 0.11, 6, NOIR, x, r, z); };
/** La charrette bâchée, son cheval et son charretier ; morts : celle de l'épidémie (croix sur la bâche, cloche à la main). */
export function charretteRefaite(L, bache = 0xeee6d2, habit = 0x6a5a3a, morts = false) {
  return dans(L, g => {
    g.box(1.6, 0.12, 0.9, 0x8a6a42, { y: 0.46 }); for (const s of [-1, 1]) { g.box(1.6, 0.26, 0.05, BOIS, { y: 0.58, z: s * 0.45 }); roue(g, -0.25, s * 0.52, 0.36); g.seg([0.8, 0.52, s * 0.3], [2.3, 0.82, s * 0.3], 0.025, BRUN); }
    g.box(0.05, 0.26, 0.9, BOIS, { x: -0.8, y: 0.58 }); g.cyl(0.5, 0.5, 1.3, 8, bache, { x: 0.6, y: 0.9, rz: Q, sx: 0.72, sz: 0.86 });                       // la bâche sur ses arceaux
    for (const x of [-0.55, 0.05, 0.5]) g.cyl(0.515, 0.515, 0.05, 8, morts ? 0x4a4640 : 0xcdbb8e, { x, y: 0.9, rz: Q, sx: 0.72, sz: 0.86 });
    if (morts) { g.box(0.05, 0.5, 0.12, 0xe8e2d0, { x: -0.72, y: 0.7 }); g.box(0.05, 0.12, 0.36, 0xe8e2d0, { x: -0.72, y: 0.98 }); }
    KIT.monture(g, 1.75, 0, morts ? 0x2a2018 : 0x6b4226, K_GENS, Q); g.box(0.5, 0.05, 0.5, morts ? NOIR : 0x8a3a2a, { x: 1.7, y: 1.06 });                     // le cheval dans les brancards, sa couverture
    fig(g, 0.82, 0.4, 0.05, civil(habit, morts ? { coiffeC: NOIR, bas: NOIR } : {}), K_GENS * 0.9); g.box(0.4, 0.08, 0.7, BOIS, { x: 0.75, y: 0.56 });
    if (morts) { g.cone(0.11, 0.18, 6, 0xb08d57, { x: 1.0, y: 1.42, z: 0.36 }); g.box(0.03, 0.12, 0.03, BRUN, { x: 1.0, y: 1.58, z: 0.36 }); }
  });
}
/** Le carrosse des mariés : caisse bleu roi à filets d'or, fleurs sur le toit, cocher, deux chevaux blancs empanachés. */
export function carrosseRefait(L) {
  return dans(L, g => {
    const bleu = 0x2c4a8a;
    g.box(1.4, 0.8, 0.95, bleu, { y: 0.62 }); g.box(1.2, 0.2, 0.8, bleu, { y: 0.44 }); g.box(1.5, 0.08, 1.05, OR, { y: 1.42 }); g.box(1.3, 0.08, 0.9, bleu, { y: 1.5 }); g.box(1.44, 0.05, 0.99, OR, { y: 0.62 });
    for (const s of [-1, 1]) { g.box(0.36, 0.3, 0.03, VITRE, { x: -0.38, y: 1.0, z: s * 0.47 }); g.box(0.36, 0.3, 0.03, VITRE, { x: 0.38, y: 1.0, z: s * 0.47 }); g.box(0.3, 0.62, 0.03, OR, { y: 0.7, z: s * 0.47 }); g.box(0.24, 0.54, 0.035, bleu, { y: 0.74, z: s * 0.47 });
      roue(g, -0.5, s * 0.56, 0.36, OR); roue(g, 0.6, s * 0.56, 0.27, OR); g.box(0.1, 0.16, 0.1, 0xffd36a, { x: 0.74, y: 1.2, z: s * 0.5 }); g.seg([1.1, 0.5, s * 0.02], [2.7, 0.8, s * 0.02], 0.025, OR); }
    [[-0.45, 0xff9ec7], [-0.15, 0xffffff], [0.15, 0xe84a5f], [0.45, 0xff9ec7]].forEach(([x, c], i) => g.ball(0.14, c, { x, y: 1.66, z: (i % 2 - 0.5) * 0.3 }, 0)); g.box(1.1, 0.06, 0.5, 0x4c8f3a, { y: 1.56 });
    g.box(0.35, 0.12, 0.8, bleu, { x: 0.95, y: 1.0 }); g.box(0.06, 0.4, 0.8, bleu, { x: 0.74, y: 1.0 }); fig(g, 0.98, 0.96, 0, civil(0x8a1f2a, { coiffe: 'tricorne', coiffeC: NOIR, bas: 0xf2efe6 }), K_GENS * 0.9);
    g.box(0.3, 0.3, 0.6, 0x5a3a22, { x: -0.86, y: 0.7 });                                                                                                          // la malle, à l'arrière
    for (const z of [-0.3, 0.3]) { KIT.monture(g, 2.05, z, 0xf2efe6, K_GENS, Q, 0xe84a5f); g.box(0.06, 0.28, 0.06, 0xe84a5f, { x: 2.75, y: 1.7, z }); }
  });
}
/** Des habitants qui fuient : baluchons sur l'épaule, un enfant, une charrette à bras chargée de meubles. */
export function fuyardsRefaits(L) {
  return dans(L, g => {
    for (const [x, z, c] of [[0, 0, 0x6a5a3a], [-0.7, 0.45, 0x7a3a3a], [-1.3, -0.2, 0x4a5a7a]]) { fig(g, x, 0, z, civil(c), K_GENS); g.seg([x + 0.2, 1.0, z + 0.25], [x - 0.4, 1.5, z + 0.25], 0.025, BRUN); g.ball(0.22, 0xd9c08a, { x: x - 0.42, y: 1.5, z: z + 0.25 }, 0); }
    fig(g, -0.4, 0, -0.45, civil(0x8a6a8a, { coiffeC: 0xc8a050, coiffe: 'nu' }), K_GENS * 0.62);                                                                 // l'enfant
    g.box(1.0, 0.1, 0.7, 0x8a6a42, { x: -2.3, y: 0.5 }); for (const s of [-1, 1]) { roue(g, -2.3, s * 0.42, 0.3); g.box(1.0, 0.2, 0.04, BOIS, { x: -2.3, y: 0.6, z: s * 0.35 }); g.seg([-1.8, 0.56, s * 0.3], [-1.3, 0.9, s * 0.3], 0.02, BRUN); }
    g.box(0.4, 0.45, 0.4, 0x6b4a2b, { x: -2.5, y: 0.6 }); g.box(0.35, 0.3, 0.5, 0xcdbb8e, { x: -2.1, y: 0.6, z: 0.05 }); g.box(0.3, 0.05, 0.3, 0x9a6a3a, { x: -2.45, y: 1.2 }); for (const [a, b] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) g.box(0.03, 0.15, 0.03, 0x9a6a3a, { x: -2.45 + a, y: 1.05, z: b }); // coffre, ballot, chaise renversée
    fig(g, -1.6, 0, 0.3, civil(0x5a6a4a), K_GENS);
  });
}
/** Des émeutiers : la torche levée de chacun finit sous la flamme animée (places : [[x, z]], la flamme est à x + 0,35, y = 2,25), fourche, faux et pancarte. */
export function emeutiersRefaits(L, places) {
  return dans(L, g => {
    places.forEach(([x, z], i) => { fig(g, x, 0, z, civil([0x6a4a3a, 0x5a5a4a, 0x7a3a2a, 0x4a4a5a, 0x6a6a3a][i % 5], i % 2 ? { coiffe: 'nu', coiffeC: 0x3a2a1e } : {}), K_GENS); g.box(0.06, 1.25, 0.06, BRUN, { x: x + 0.35, y: 0.9, z }); g.box(0.12, 0.14, 0.12, 0x3a2a1e, { x: x + 0.35, y: 2.1, z }); });
    g.box(0.05, 1.7, 0.05, BRUN, { x: -0.2, y: 0.6, z: 0.2 }); g.box(0.04, 0.04, 0.3, 0x8a8f99, { x: -0.2, y: 2.3, z: 0.2 }); for (const s of [-1, 0, 1]) g.box(0.03, 0.26, 0.03, 0x8a8f99, { x: -0.2, y: 2.32, z: 0.2 + s * 0.13 }); // la fourche
    g.seg([0.5, 0.6, -0.4], [0.6, 2.3, -0.5], 0.025, BRUN); g.box(0.5, 0.04, 0.08, 0x8a8f99, { x: 0.82, y: 2.26, z: -0.5, rz: -0.25 });                               // la faux
    g.box(0.05, 1.5, 0.05, BRUN, { x: -0.3, y: 0.9, z: -0.25 }); g.box(0.04, 0.4, 0.7, 0xe8e2d0, { x: -0.3, y: 2.1, z: -0.25 }); g.box(0.045, 0.06, 0.5, 0xb8322a, { x: -0.3, y: 2.28, z: -0.25 }); // la pancarte
  });
}
/** La gabare de rivière : coque effilée, cargaison (caisses, tonneaux, sacs), mât et voile carrée, batelier à la perche. Flottaison à y = 0,15. */
export function barqueRefaite(L) {
  return dans(L, g => {
    for (const [x, l, w, h] of [[0, 1.7, 0.9, 0.45], [1.0, 0.36, 0.7, 0.48], [1.24, 0.2, 0.4, 0.54], [-1.02, 0.4, 0.76, 0.52], [-1.26, 0.12, 0.5, 0.6]]) g.box(l, h, w, 0x6b4a2b, { x });
    g.box(2.0, 0.05, 0.72, 0xb89a6a, { y: 0.45 }); for (const s of [-1, 1]) g.box(1.7, 0.1, 0.05, BRUN, { y: 0.45, z: s * 0.43 }); g.box(1.72, 0.08, 0.92, 0x8a3a2a, { y: 0.3 });
    g.box(0.5, 0.36, 0.46, 0xb08a58, { x: -0.45, y: 0.5 }); g.box(0.52, 0.05, 0.48, BRUN, { x: -0.45, y: 0.62 }); g.box(0.4, 0.3, 0.4, 0xcdbb8e, { x: 0.12, y: 0.5, ry: 0.3 });
    for (const [x, z] of [[0.95, -0.14], [0.95, 0.14]]) { g.cyl(0.12, 0.12, 0.3, 8, BOIS, { x, y: 0.5, z }); g.cyl(0.126, 0.126, 0.04, 8, NOIR, { x, y: 0.6, z }); } g.ball(0.16, 0xd9c08a, { x: -0.05, y: 0.56, z: -0.2, sy: 0.6 }, 0);
    g.cyl(0.035, 0.05, 2.0, 5, BRUN, { x: 0.5, y: 0.45 }); g.box(0.05, 0.05, 1.2, BRUN, { x: 0.5, y: 2.2 }); g.box(0.04, 1.05, 1.1, TOILE, { x: 0.55, y: 1.12 }); g.box(0.04, 0.6, 0.8, TOILE, { x: 0.62, y: 1.34 }); g.box(0.1, 0.16, 0.012, 0xb8322a, { x: 0.44, y: 2.3 });
    fig(g, -1.0, 0.5, 0, civil(0x3f5a7a), K_GENS * 0.9); g.seg([-0.85, 0.5, 0.2], [-1.75, 2.3, 0.26], 0.022, BRUN);                                                  // le batelier et sa perche
    g.box(0.05, 0.5, 0.16, BRUN, { x: -1.34, y: 0.05 });                                                                                                          // le gouvernail
  });
}

// ───────────────────────────────────────────────────────────── rail.js : unités du parent (k par case), la voie suit point(d) → [x, y, z, cap], les voitures roulent vers +z
/** La voie : ballast, traverses, rails et éclisses ; électrique : poteaux à console, isolateurs et fil de contact. */
export function voieRefaite(L, point, tot, k, electrique) {
  return dans(L, g => {
    let n = 0;
    for (let d = 0; d < tot; d += 0.05 * k, n++) {
      const [x, y, z, cap] = point(d), c = Math.cos(cap), s = Math.sin(cap);
      g.box(0.15 * k, 0.006 * k, 0.052 * k, n % 2 ? 0x9a9488 : 0x8f897e, { x, y, z, ry: cap });                                                   // le ballast
      g.box(0.13 * k, 0.006 * k, 0.018 * k, n % 5 ? 0x6b4a2b : 0x5b3a1e, { x, y: y + 0.006 * k, z, ry: cap });                                     // une traverse, en travers de la voie
      for (const e of [-1, 1]) g.box(0.01 * k, 0.008 * k, 0.054 * k, 0x8d939c, { x: x + c * e * 0.05 * k, y: y + 0.012 * k, z: z - s * e * 0.05 * k, ry: cap });
    }
    if (!electrique) return;
    let avant = null;
    for (let d = 0; d < tot; d += 0.35 * k) {
      const [x, y, z, cap] = point(d), c = Math.cos(cap), s = Math.sin(cap), px = x + c * 0.11 * k, pz = z - s * 0.11 * k, fil = [x, y + 0.15 * k, z];
      g.box(0.02 * k, 0.008 * k, 0.02 * k, 0x8f897e, { x: px, y, z: pz, ry: cap }); g.cyl(0.004 * k, 0.006 * k, 0.17 * k, 5, 0x6b6f75, { x: px, y, z: pz });
      g.seg([px, y + 0.162 * k, pz], [x - c * 0.01 * k, y + 0.162 * k, z + s * 0.01 * k], 0.003 * k, 0x6b6f75); g.seg([px, y + 0.13 * k, pz], [x + c * 0.03 * k, y + 0.16 * k, z - s * 0.03 * k], 0.002 * k, 0x6b6f75);
      g.box(0.006 * k, 0.01 * k, 0.006 * k, 0x3f7f6a, { x, y: y + 0.152 * k, z });                                                                 // l'isolateur
      if (avant) g.seg(avant, fil, 0.0015 * k, 0x3a3a3a); avant = fil;
    }
    if (avant) { const q = point(tot); g.seg(avant, [q[0], q[1] + 0.15 * k, q[2]], 0.0015 * k, 0x3a3a3a); }
  });
}
const essieux = (g, zs, r = 0.011) => { for (const z of zs) for (const s of [-1, 1]) g.cyl(r, r, 0.005, 10, 0x3a3a40, { x: s * 0.03, y: r, z, rz: -s * Q }); };
const attelage = g => g.box(0.008, 0.006, 0.18, 0x2b2b2b, { y: 0.02 });
/** Une voiture du train (unités : 1 = une case, mise à l'échelle k) : locomotive à vapeur (la cheminée est en z = 0,05, où le code fait la fumée),
 *  motrice électrique à pantographe, voiture de voyageurs, ou tombereau de charbon (la teinte brune des wagons de marchandises). */
export function voitureRefaite(V, k, col, loco, electrique) {
  V.g.push(geoDe(g => {
    attelage(g);
    if (loco && !electrique) {
      g.box(0.056, 0.012, 0.165, 0x2b2b2b, { y: 0.02 }); axeZ(g, 0.025, 0.09, 10, col, 0, 0.058, 0.025); axeZ(g, 0.027, 0.014, 10, 0x1f1f1f, 0, 0.058, 0.076); axeZ(g, 0.0255, 0.006, 10, OR, 0, 0.058, 0.03); // châssis, chaudière, boîte à fumée, cerclage
      g.cyl(0.011, 0.008, 0.036, 8, 0x1f1f1f, { y: 0.08, z: 0.05 }); g.cyl(0.0135, 0.011, 0.008, 8, 0x1f1f1f, { y: 0.116, z: 0.05 }); g.ball(0.011, OR, { y: 0.084, z: 0.012 }, 0); g.cyl(0.004, 0.004, 0.012, 5, OR, { y: 0.082, z: -0.012 }); // cheminée, dôme, soupape
      g.box(0.066, 0.058, 0.044, col, { y: 0.032, z: -0.052 }); g.box(0.074, 0.006, 0.056, 0x2b2b2b, { y: 0.09, z: -0.052 }); g.box(0.068, 0.018, 0.02, VITRE, { y: 0.064, z: -0.05 }); g.box(0.05, 0.016, 0.004, VITRE, { y: 0.066, z: -0.029 }); // l'abri
      g.box(0.05, 0.02, 0.014, 0x1f1f1f, { y: 0.032, z: -0.076 });                                                                                 // le charbon, derrière l'abri
      essieux(g, [-0.01, 0.022, 0.054], 0.016); essieux(g, [-0.056], 0.011); for (const s of [-1, 1]) { g.box(0.003, 0.004, 0.07, 0xb8bcc6, { x: s * 0.037, y: 0.012, z: 0.022 }); g.box(0.012, 0.016, 0.03, 0x1f1f1f, { x: s * 0.03, y: 0.03, z: 0.056 }); } // roues motrices, bielles, cylindres
      g.box(0.062, 0.01, 0.006, 0x8a2a2a, { y: 0.022, z: 0.084 }); g.box(0.05, 0.016, 0.014, 0x8a2a2a, { y: 0.004, z: 0.088, rx: -0.6 }); g.box(0.012, 0.012, 0.008, 0xffd36a, { y: 0.086, z: 0.078 }); // traverse, chasse-pierres, lanterne
    } else if (loco) {
      g.box(0.066, 0.05, 0.13, col, { y: 0.024 }); for (const s of [-1, 1]) { g.box(0.062, 0.04, 0.02, col, { y: 0.024, z: s * 0.072 }); g.box(0.056, 0.016, 0.004, VITRE, { y: 0.05, z: s * 0.08, rx: -s * 0.3 }); g.box(0.01, 0.006, 0.004, 0xffd36a, { x: 0.02, y: 0.03, z: s * 0.083 }); g.box(0.01, 0.006, 0.004, 0xffd36a, { x: -0.02, y: 0.03, z: s * 0.083 }); }
      g.box(0.068, 0.008, 0.132, 0xe9e3d3, { y: 0.04 }); g.box(0.068, 0.014, 0.1, VITRE, { y: 0.054 }); g.box(0.06, 0.006, 0.14, 0x8d939c, { y: 0.074 }); g.box(0.03, 0.008, 0.05, 0x6b6f75, { y: 0.08, z: -0.03 });
      for (const z of [-0.045, 0.045]) { g.box(0.05, 0.012, 0.04, 0x2b2b2b, { y: 0.008, z }); essieux(g, [z - 0.012, z + 0.012], 0.009); }
      for (const s of [-1, 1]) { g.seg([s * 0.012, 0.08, 0.02], [s * 0.012, 0.112, -0.004], 0.0016, 0x3a3a3a); g.seg([s * 0.012, 0.112, -0.004], [s * 0.012, 0.143, 0.018], 0.0016, 0x3a3a3a); } g.box(0.04, 0.003, 0.006, 0x3a3a3a, { y: 0.143, z: 0.018 }); // le pantographe, sous le fil
    } else if (!electrique && col === 0x6b4a2b) {
      g.box(0.064, 0.008, 0.15, 0x2b2b2b, { y: 0.02 }); for (const s of [-1, 1]) { g.box(0.004, 0.034, 0.15, col, { x: s * 0.031, y: 0.028 }); g.box(0.064, 0.034, 0.004, col, { y: 0.028, z: s * 0.074 }); for (const z of [-0.04, 0, 0.04]) g.box(0.006, 0.036, 0.006, BRUN, { x: s * 0.033, y: 0.028, z }); }
      for (let i = 0; i < 6; i++) g.ball(0.02, i % 2 ? 0x24222a : 0x2f2d36, { x: (i % 2 - 0.5) * 0.02, y: 0.05, z: -0.05 + i * 0.02, sy: 0.7 }, 0); essieux(g, [-0.05, 0.05], 0.01);
    } else {
      g.box(0.064, 0.05, 0.15, col, { y: 0.022 }); g.box(0.066, 0.016, 0.13, VITRE, { y: 0.048 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(0.003, 0.016, 0.006, col, { x: s * 0.032, y: 0.048, z: -0.055 + i * 0.022 });
      g.box(0.066, 0.004, 0.152, electrique ? 0xd9573b : OR, { y: 0.04 }); g.box(0.068, 0.006, 0.154, 0x3a3a3a, { y: 0.072 }); g.box(0.044, 0.006, 0.146, 0x4a4a4a, { y: 0.078 }); for (const s of [-1, 1]) g.box(0.02, 0.04, 0.003, BRUN, { y: 0.024, z: s * 0.0755 });
      for (const z of [-0.05, 0.05]) { g.box(0.05, 0.012, 0.034, 0x2b2b2b, { y: 0.008, z }); essieux(g, [z - 0.01, z + 0.01], 0.009); }
    }
  }).scale(k, k, k));
  return true;
}

// ───────────────────────────────────────────────────────────── routes.js : unités du moteur (1 = une case)
/** Le pont sur la rivière (long de x, tourné de cap) : passerelle de bois sur pilotis au niveau 1, pont de pierre à deux piles ensuite. y0 : la chaussée. */
export function pontRefait(L, niv, x, y0, z, cap) {
  return poseDans(L, g => {
    if (niv === 1) {
      g.box(0.5, 0.012, 0.16, 0x9a6a3a, { y: 0.014 }); for (let px = -0.225; px < 0.24; px += 0.05) g.box(0.006, 0.004, 0.16, 0x7a5236, { x: px, y: 0.026 });
      for (const s of [-1, 1]) { g.box(0.5, 0.008, 0.01, 0x6b4423, { y: 0.058, z: s * 0.085 }); g.box(0.5, 0.01, 0.012, 0x6b4423, { y: 0.006, z: s * 0.07 });
        for (const px of [-0.23, -0.08, 0.08, 0.23]) g.box(0.012, 0.13, 0.012, 0x6b4423, { x: px, y: -0.07, z: s * 0.085 }); for (const px of [-0.155, 0.155]) g.seg([px - 0.07, 0.03, s * 0.085], [px + 0.07, 0.056, s * 0.085], 0.003, 0x7a5236); }
    } else {
      g.box(0.5, 0.022, 0.18, 0xb9b3a6, { y: 0.008 }); g.box(0.16, 0.014, 0.18, 0xa8a296, { y: -0.004 });
      for (const s of [-1, 1]) { g.box(0.5, 0.03, 0.022, 0x8a8478, { y: 0.03, z: s * 0.09 }); g.box(0.5, 0.006, 0.028, 0xc9c3b6, { y: 0.06, z: s * 0.09 }); for (const px of [-0.24, 0.24]) g.box(0.03, 0.05, 0.03, 0xa8a296, { x: px, y: 0.03, z: s * 0.09 });
        for (const px of [-0.1, 0.1]) g.cone(0.03, 0.08, 4, 0x9a9488, { x: px, y: -0.07, z: s * 0.115, ry: Q / 2 }); }                                // les avant-becs des piles
      for (const px of [-0.1, 0.1]) g.box(0.05, 0.08, 0.2, 0x9a9488, { x: px, y: -0.07 });
    }
  }, x, y0, z, cap);
}
/** Un arbre d'alignement : rond (route royale) ou peuplier (route impériale) ; h (0 à 1) varie sa taille et sa teinte. */
export function arbreRefait(L, niv, x, y, z, h = 0.5) {
  return poseDans(L, g => {
    const s = 0.85 + h * 0.35;
    g.cyl(0.008 * s, 0.012 * s, 0.07 * s, 5, 0x7a5236);
    if (niv === 4) { const c = [0x4f8a3a, 0x3f7f34, 0x5f9a44][h * 3 | 0] ?? 0x4f8a3a; g.cone(0.034 * s, 0.13 * s, 6, c, { y: 0.045 * s }); g.cone(0.026 * s, 0.12 * s, 6, c, { y: 0.11 * s }); }
    else { const c = [0x7fb23c, 0xa4c23f, 0x6c9c3a][h * 3 | 0] ?? 0x7fb23c; g.ball(0.055 * s, c, { y: 0.115 * s }, 1); g.ball(0.036 * s, c, { x: 0.03 * s, y: 0.095 * s, z: 0.018 * s }, 1); g.ball(0.03 * s, c, { x: -0.025 * s, y: 0.14 * s, z: -0.012 * s }, 0); }
  }, x, y, z, h * 6.28);
}
/** Une borne kilométrique : pierre blanche à tête ronde et rouge, sur son socle. */
export const borneRefaite = (L, x, y, z, ry = 0) => poseDans(L, g => { g.box(0.028, 0.004, 0.02, 0x9a9488); g.box(0.022, 0.026, 0.014, 0xf2efe6, { y: 0.004 }); axeZ(g, 0.011, 0.014, 8, 0xc8402f, 0, 0.03, 0); g.box(0.012, 0.008, 0.015, 0x2f3446, { y: 0.012 }); }, x, y, z, ry);

// ───────────────────────────────────────────────────────────── marine.js : unités du navire (réduites par ECH_NAV), proue vers +x, flottaison à y = 0
/** La roue à aubes d'un vapeur (elle tourne autour de z) : moyeu, deux cercles, rayons et pales. */
export function roueRefaite() {
  return geoDe(g => {
    axeZ(g, 0.18, 0.46, 8, 0x3a3a40, 0, 0, 0); for (const z of [-0.2, 0.2]) g.add(new THREE.TorusGeometry(0.8, 0.035, 4, 16), 0x8a2a2a, { z });
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); g.box(0.05, 0.8, 0.05, 0x3a3a40, { rz: a }); g.box(0.12, 0.3, 0.4, 0x6b4426, { x: -s * 0.54, y: c * 0.54, rz: a }); }
  });
}
/** Une bouée de la ligne de blocus (unités du moteur) : flotteur de la couleur donnée, ceinture, hampe et voyant. */
export const boueeBlocus = (L, col, x, y, z) => poseDans(L, g => { g.ball(0.02, col, { sy: 0.8 }, 0); g.cyl(0.021, 0.021, 0.005, 8, 0x2f3446, { y: -0.002 }); g.cyl(0.002, 0.003, 0.04, 4, 0x3a3a40, { y: 0.012 }); g.ball(0.006, col, { y: 0.054 }, 0); }, x, y, z);
const flotteur = (g, c1, c2) => { g.cyl(0.55, 0.68, 0.5, 10, c1, { y: -0.35 }); g.cyl(0.57, 0.57, 0.26, 10, c2, { y: 0.15 }); g.cyl(0.4, 0.55, 0.22, 10, c1, { y: 0.41 }); };
/** La balise d'horizon : flotteur jaune et noir, trépied, fanal, perche et voyant (deux cônes pointe à pointe). */
export function baliseRefaite(L) {
  return dans(L, g => {
    flotteur(g, 0xf2c230, NOIR); for (let i = 0; i < 3; i++) g.seg([Math.cos(i * 2.094) * 0.4, 0.6, Math.sin(i * 2.094) * 0.4], [0, 2.3, 0], 0.035, 0x2b2d31);
    g.cyl(0.06, 0.06, 1.6, 6, 0x2b2d31, { y: 2.1 }); g.box(0.26, 0.3, 0.26, 0xffd36a, { y: 2.1 }); g.box(0.32, 0.05, 0.32, NOIR, { y: 2.4 });
    g.cone(0.4, 0.55, 8, NOIR, { y: 3.68 }); g.cone(0.4, 0.55, 8, NOIR, { y: 3.58, rx: Math.PI });
  });
}
/** La bouée du comptoir : flotteur rouge et blanc, mât du pavillon (posé par le code, vers y = 3,1), anneau d'amarrage. */
export const boueeRefaite = L => dans(L, g => { flotteur(g, 0xd9322a, 0xf6f2ea); g.cyl(0.05, 0.07, 3.15, 6, BRUN, { y: 0.6 }); g.ball(0.09, OR, { y: 3.8 }, 0); g.add(new THREE.TorusGeometry(0.16, 0.04, 4, 8), FER, { x: 0.5, y: 0.5 }); });
/** Le ponton d'un comptoir : platelage sur pilotis, pieux d'amarrage, caisses de la denrée (col) cerclées, tonneaux, sacs, potence de levage,
 *  ancre contre le bord, fanal, un marchand et un débardeur. Le dessus du platelage est à y = 0,23. */
export function comptoirRefait(L, col) {
  return dans(L, g => {
    const bois = 0x7a5130;
    for (let i = 0; i < 7; i++) g.box(0.68, 0.1, 3.4, i % 2 ? 0xa89878 : 0xb3a284, { x: -2.1 + i * 0.7, y: 0.13 }); for (const z of [-1.4, 0, 1.4]) g.box(5.0, 0.14, 0.16, 0x7d6d55, { y: 0, z });
    for (const x of [-2.2, -0.7, 0.7, 2.2]) for (const z of [-1.4, 1.4]) g.cyl(0.1, 0.1, 1.0, 6, bois, { x, y: -0.9, z });
    for (const [x, z] of [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]]) { g.cyl(0.15, 0.17, 1.3, 6, bois, { x, y: -0.4, z }); g.cyl(0.18, 0.18, 0.1, 6, 0xd9c08a, { x, y: 0.55, z }); }      // pieux d'amarrage, leur tour de cordage
    [[-1.3, -0.6, 0], [-0.4, -0.6, 0], [-1.3, 0.35, 0], [0.5, -0.6, 0], [-0.85, -0.1, 1], [0.05, -0.6, 1], [1.5, 0.7, 0]].forEach(([x, z, e], k) => {
      const s = 0.8 - (k % 3) * 0.06, y = 0.23 + e * 0.8, ry = k * 0.3;
      g.box(s, s, s, col, { x, y, z, ry }); for (const f of [0.15, 0.75]) g.box(s * 1.04, 0.1, s * 1.04, bois, { x, y: y + s * f, z, ry });
    });
    for (const [x, z] of [[-2.0, 1.2], [-1.6, 1.25], [-1.8, 0.85]]) { g.cyl(0.2, 0.2, 0.55, 8, BOIS, { x, y: 0.23, z }); g.cyl(0.21, 0.21, 0.06, 8, NOIR, { x, y: 0.33, z }); g.cyl(0.21, 0.21, 0.06, 8, NOIR, { x, y: 0.6, z }); }
    for (const [x, z, ry] of [[0.3, 1.2, 0.2], [0.8, 1.3, -0.4], [0.55, 1.25, 1.2]]) g.ball(0.3, 0xd9c08a, { x, y: 0.4 + (ry > 1 ? 0.3 : 0), z, ry, sy: 0.55, sz: 0.7 }, 0);                       // les sacs
    g.box(0.16, 2.4, 0.16, bois, { x: 2.1, y: 0.23, z: 0.9 }); g.seg([2.1, 2.5, 0.9], [2.1, 2.9, 2.1], 0.06, bois); g.seg([2.1, 1.6, 0.9], [2.1, 2.7, 1.6], 0.04, bois); g.seg([2.1, 2.9, 2.1], [2.1, 1.7, 2.1], 0.015, 0xd9c08a); g.box(0.4, 0.4, 0.4, col, { x: 2.1, y: 1.3, z: 2.1 }); // la potence et sa caisse suspendue
    const ax = 1.6, az = -1.25;                                                                                                                             // l'ancre : verge, jas, bras, pattes et anneau
    g.box(0.16, 2.0, 0.16, FER, { x: ax, y: 0.23, z: az }); g.box(0.12, 0.12, 1.2, bois, { x: ax, y: 2.0, z: az }); for (const s of [1, -1]) { g.seg([ax, 0.3, az], [ax + s * 0.8, 0.75, az], 0.08, FER); g.box(0.18, 0.36, 0.3, FER, { x: ax + s * 0.8, y: 0.62, z: az }); }
    g.add(new THREE.TorusGeometry(0.2, 0.05, 5, 10), FER, { x: ax, y: 2.4, z: az });
    g.cyl(0.05, 0.05, 1.6, 5, FER, { x: -2.3, y: 0.23, z: -1.3 }); g.box(0.22, 0.26, 0.22, 0xffd36a, { x: -2.3, y: 1.83, z: -1.3 }); g.cone(0.2, 0.14, 4, NOIR, { x: -2.3, y: 2.09, z: -1.3, ry: Q / 2 });
    fig(g, -0.3, 0.23, 0.9, civil(0x2c4a8a, { coiffe: 'tricorne', coiffeC: NOIR, bas: 0xf2efe6 }), 26, 2.4); fig(g, 1.3, 0.23, -0.3, civil(0x8a6a4a, { coiffe: 'nu', coiffeC: 0x3a2a1e }), 26, -0.6);
    for (const s of [-1, 1]) g.box(0.06, 1.3, 0.06, bois, { x: -1.0 + s * 0.22, y: -0.9, z: -1.76 }); for (let i = 0; i < 4; i++) g.box(0.44, 0.05, 0.06, bois, { x: -1.0, y: -0.7 + i * 0.3, z: -1.76 }); // l'échelle vers l'eau
  });
}

const LIVREES = { ancien: [0x8a5a3a, 0xd8b84a], lumieres: [0x5b3a1e, 0xe2c25a], empire: [0x2c2a30, 0xe2c25a], industrie: [0x26262a, 0xf2efe6] };
/** Le navire de marine.js redessiné d'après sa fiche r.T (longueur, largeur, franc-bord, mâts, voiles, dunette, cheminée, tourelles, roues), à la place
 *  de la coque posée par navireRefait : mêmes hauteurs que le modèle d'origine, donc sabords (r.ports), fumée (r.fum) et pavillons (r.drapeaux) tombent juste.
 *  ferle : au mouillage, les voiles sont serrées sur leurs vergues (rabans) et le foc roulé sur son étai. troupes : l'armée embarquée, debout sur le pont
 *  entre les mâts, en tenue de l'époque et aux couleurs du royaume (palier : gardé pour la signature, la tenue suit l'époque). */
export function greementEtTroupes(r, type, epoque, roy, ferle = false, troupes = false, palier = 0) {
  const T = r.T, Lg = T.L, W = T.W, H = T.H, ep = REFAITS[epoque] ? epoque : 'ancien', [c0, bande] = LIVREES[ep] || LIVREES.ancien, coque = T.coque ?? c0, pont = 0xb89a6a, sombre = 0x3a2a1e, yP = H + T.dunette;
  const geo = geoDe(g => {
    // la coque : cinq tranches, de la poupe à l'étrave ; pont, pavois, liston du royaume, préceintes des batteries
    const TR = [[-0.5, -0.3, 0.55 + 0.45 * T.arriere], [-0.3, 0.18, 1], [0.18, 0.32, 0.84], [0.32, 0.42, 0.58], [0.42, 0.5, 0.28]];
    TR.forEach(([a, b, w], i) => {
      const l = (b - a) * Lg, x = (a + b) / 2 * Lg, z = W * w;
      g.box(l, H + 0.55, z, coque, { x, y: -0.55 }); g.box(l, 0.04, z * 0.9, pont, { x, y: H });
      if (i < 3) { for (const s of [-1, 1]) g.box(l, 0.16, 0.05, coque, { x, y: H, z: s * (z / 2 - 0.025) }); g.box(l + 0.002, 0.14, z + 0.05, roy, { x, y: H - 0.17 }); for (const yb of T.bandes) g.box(l + 0.001, 0.28, z + 0.04, bande, { x, y: yb - 0.13 }); }
    });
    g.seg([Lg * 0.5, -0.3, 0], [Lg * 0.5 + 0.12, H + 0.3, 0], 0.07, sombre);                                                                                  // l'étrave
    for (const p of [...r.ports.d, ...r.ports.g]) { const s = Math.sign(p[2]); g.box(0.24, 0.17, 0.06, NOIR, { x: p[0], y: p[1] - 0.075, z: s * (W / 2 + 0.02) }); g.box(0.24, 0.03, 0.14, 0x8a2a2a, { x: p[0], y: p[1] + 0.1, z: s * (W / 2 + 0.07) }); } // sabords, mantelets relevés
    if (T.bandes.length) g.ball(0.14, OR, { x: Lg * 0.5 + 0.1, y: H + 0.1 }, 0);                                                                              // la figure de proue
    if (T.dunette) {
      const dl = Lg * 0.24, dw = W * (T.arriere * 0.5 + 0.45), dx = -Lg / 2 + dl / 2 + 0.04;
      g.box(dl, T.dunette, dw, coque, { x: dx, y: H }); g.box(dl * 0.94, 0.04, dw * 0.9, pont, { x: dx, y: yP }); g.box(dl * 1.01, 0.12, dw * 1.03, roy, { x: dx, y: yP - 0.14 });
      for (const s of [-1, 1]) g.box(dl, 0.12, 0.04, sombre, { x: dx, y: yP + 0.04, z: s * (dw / 2 - 0.02) }); g.box(0.04, 0.12, dw, sombre, { x: dx + dl / 2 - 0.02, y: yP + 0.04 });
      g.box(0.08, T.dunette * 0.75, dw * 0.88, OR, { x: -Lg / 2 + 0.02, y: H + T.dunette * 0.12 }); for (const z of [-0.25, 0, 0.25]) g.box(0.06, T.dunette * 0.32, dw * 0.2, 0xf2d27a, { x: -Lg / 2 - 0.03, y: H + T.dunette * 0.4, z: z * dw }); // poupe ornée, fenêtres
      g.box(0.12, 0.2, 0.12, 0xffd36a, { x: -Lg / 2 - 0.06, y: yP + 0.3 }); g.box(0.04, 0.3, 0.04, sombre, { x: -Lg / 2 - 0.06, y: yP });                       // le fanal de poupe
      g.box(0.5, 0.26, 0.04, VITRE, { x: dx + dl * 0.1, y: H + T.dunette * 0.3, z: dw / 2 + 0.01 }); g.box(0.5, 0.26, 0.04, VITRE, { x: dx + dl * 0.1, y: H + T.dunette * 0.3, z: -dw / 2 - 0.01 });
    }
    if (T.gaillard) { g.box(Lg * 0.14, T.gaillard, W * 0.6, coque, { x: Lg * 0.3, y: H }); g.box(Lg * 0.13, 0.03, W * 0.54, pont, { x: Lg * 0.3, y: H + T.gaillard }); }
    g.box(0.6, 0.08, W * 0.3, sombre, { x: Lg * 0.08, y: H + 0.04 }); g.box(0.07, 1.4, 0.07, BRUN, { x: -Lg / 2 + 0.06, y: yP });                              // écoutille, mât de pavillon
    for (const s of [-1, 1]) { g.box(0.1, 0.5, 0.1, FER, { x: Lg * 0.36, y: H - 0.5, z: s * W * 0.34 }); g.box(0.36, 0.08, 0.08, FER, { x: Lg * 0.36, y: H - 0.5, z: s * W * 0.34 }); } // les ancres aux bossoirs
    if (Lg > 6 && !T.tourelles) { g.box(0.9, 0.16, 0.36, 0xe8e2d0, { x: -Lg * 0.1, y: H + 0.12 }); g.box(0.3, 0.12, 0.28, 0xe8e2d0, { x: -Lg * 0.1 + 0.58, y: H + 0.14 }); g.box(1.0, 0.08, 0.06, sombre, { x: -Lg * 0.1, y: H + 0.04 }); } // la chaloupe sur ses chantiers
    // le beaupré, et le gréement : mâts, hunes, haubans, vergues, voiles établies ou ferlées
    const bl = Lg * 0.36, b0 = [Lg / 2 - 0.3, H + 0.15, 0], b1 = [b0[0] + 0.949 * bl, b0[1] + 0.315 * bl, 0]; g.seg(b0, b1, 0.07, BRUN, 6);
    T.mats.forEach(([mx, mh], i) => {
      g.cyl(0.07, 0.13, mh, 6, BRUN, { x: mx, y: H }); g.box(0.34, 0.05, 0.44, sombre, { x: mx, y: H + mh * 0.5 }); g.ball(0.07, OR, { x: mx, y: H + mh }, 0);
      for (const s of [-1, 1]) for (const dx of [-0.3, 0.12]) g.seg([mx + dx, H + 0.1, s * W * 0.46], [mx, H + mh * 0.5, s * 0.16], 0.014, sombre);              // haubans
      let y = H + 0.75;
      for (let v = 0; v < T.voiles; v++) {
        const sh = mh * [0.36, 0.29, 0.21][v], sw = W * [2.05, 1.72, 1.28][v] * (Lg > 7 ? 1.05 : 1);
        if (ferle) { axeZ(g, 0.085, sw * 0.84, 6, TOILE, mx + 0.08, y + sh - 0.1, 0); for (let n = -2; n <= 2; n++) g.box(0.2, 0.2, 0.03, 0x8a7a5a, { x: mx + 0.08, y: y + sh - 0.2, z: n * sw * 0.18 }); } // la voile roulée sous sa vergue, serrée par ses rabans
        else { g.box(0.06, sh * 0.96, sw, TOILE, { x: mx + 0.14, y }); g.box(0.08, sh * 0.6, sw * 0.82, TOILE, { x: mx + 0.2, y: y + sh * 0.16 }); g.box(0.065, 0.03, sw, 0xd9d2bc, { x: mx + 0.14, y: y + sh * 0.5 }); } // la voile gonflée, sa bande de ris
        g.box(0.08, 0.08, sw * (ferle ? 0.92 : 1.08), BRUN, { x: mx + 0.06, y: y + sh });
        y += sh + 0.08;
      }
      if (T.auriques || (i === 0 && T.voiles)) {                                                                                                               // voile aurique (brigantine à l'artimon) : corne et bôme
        const l = Math.min(T.auriques ? 1.7 : 1.3, mx + Lg / 2 + 0.35), h = mh * (T.auriques ? 0.55 : 0.36), yb = H + 0.65 + mh * (T.auriques ? 0.28 : 0.2) - h / 2;
        g.seg([mx - 0.05, yb, 0], [mx - l - 0.1, yb + 0.05, 0], 0.045, BRUN); g.seg([mx - 0.05, yb + h, 0], [mx - l * 0.85, yb + h + l * 0.3, 0], 0.04, BRUN);
        if (ferle) g.seg([mx - 0.12, yb + 0.12, 0], [mx - l, yb + 0.16, 0], 0.09, TOILE, 6); else { g.box(l, h, 0.06, TOILE, { x: mx - 0.08 - l / 2, y: yb + 0.04 }); g.box(l * 0.7, l * 0.2, 0.06, TOILE, { x: mx - 0.08 - l * 0.4, y: yb + h, rz: -0.34 }); }
      }
      const suiv = T.mats[i + 1]; g.seg([mx, H + mh, 0], suiv ? [suiv[0], H + suiv[1] * 0.5, 0] : b1, 0.012, sombre);                                             // étais
    });
    if (T.voiles) {                                                                                                                                             // le foc, du beaupré au mât de misaine : établi, ou roulé sur son étai
      const [fx, fh] = T.mats[T.mats.length - 1];
      if (ferle) g.seg([b1[0] - 0.2, b1[1], 0], [fx + 0.9, H + fh * 0.5, 0], 0.06, TOILE, 6);
      else { const s = new THREE.Shape(); s.moveTo(fx + 0.25, H + fh * 0.72); s.lineTo(Lg / 2 + Lg * 0.28, H + 0.6); s.lineTo(fx + 0.6, H + 0.45); s.closePath(); g.add(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03), TOILE); }
    }
    if (T.cheminee) { const [cx, ch] = T.cheminee; g.cyl(0.27, 0.33, ch, 10, 0x2b2b30, { x: cx, y: H }); g.cyl(0.31, 0.31, 0.36, 10, roy, { x: cx, y: H + ch - 0.68 }); g.cyl(0.3, 0.28, 0.08, 10, NOIR, { x: cx, y: H + ch - 0.06 }); g.box(0.9, 0.14, 0.9, 0x3a3a40, { x: cx, y: H + 0.04 }); for (const s of [-1, 1]) g.seg([cx, H + ch * 0.7, 0], [cx, H + 0.1, s * W * 0.4], 0.012, sombre); }
    for (const tx of T.tourelles || []) { const s = Math.sign(tx); g.cyl(0.62, 0.68, 0.5, 12, 0x5d636c, { x: tx, y: H + 0.04 }); g.cyl(0.4, 0.6, 0.1, 12, 0x6b727c, { x: tx, y: H + 0.54 }); for (const z of [-0.18, 0.18]) axeX(g, 0.085, 1.0, 6, 0x2b2d31, tx + s * 0.9, H + 0.34, z); } // tourelles et leurs deux canons
    if (T.tourelles) { g.box(1.1, 0.7, 1.0, 0x5d636c, { x: 0.7, y: H + 0.04 }); g.box(1.12, 0.16, 1.02, VITRE, { x: 0.7, y: H + 0.46 }); g.box(0.5, 0.06, W, 0x6b727c, { x: 0.7, y: H + 0.74 }); }  // la passerelle et ses ailerons
    if (T.roues) for (const s of [1, -1]) g.add(new THREE.CylinderGeometry(0.95, 0.95, 0.5, 12, 1, false, -Q, Math.PI).rotateX(-Q), roy, { y: H * 0.5, z: s * (W / 2 + 0.26) });       // les tambours des roues à aubes
    if (troupes) {
      KIT.style(ep); const tenue = { ...KIT.tenue(), habit: roy, bouclier: null }, xs = T.mats.slice(0, -1).map(([a], i) => (a + T.mats[i + 1][0]) / 2);
      xs.flatMap(x => [[x - 0.3, -1], [x - 0.3, 1], [x + 0.35, -1], [x + 0.35, 1]]).slice(0, 6).forEach(([x, s]) => fig(g, x, H + 0.04, s * W * 0.22, tenue, 22));
      if (xs.length) fig(g, xs[0], H + 0.04, 0, { ...tenue, arme: 'epee', plumet: 0xf2efe6 }, 24);                                                               // l'officier
    }
  });
  r.g.dispose(); r.g = geo;
  if (T.roues) r.roues = [1, -1].map(s => [0, H * 0.5, s * (W / 2 + 0.26)]);                                                                                    // (les roues à aubes tournent de nouveau)
}

// ───────────────────────────────────────────────────────────── modeles.js : unités du moteur (le relai les pose par dansLot, ×10)
/** La coiffe d'un soldat (palier P.tete), posée sur le crâne : tricorne à trois bords relevés, bicorne à cocarde, shako à plaque et pompon, képi. */
export function chapeauRefait(g, genre, roy) {
  if (genre === 'bicorne') { g.box(0.046, 0.034, 0.012, NOIR, { y: 0.004 }); for (const s of [-1, 1]) g.box(0.034, 0.02, 0.012, NOIR, { x: s * 0.034, y: 0.002, rz: -s * 0.5 }); g.box(0.1, 0.004, 0.03, NOIR); g.cyl(0.008, 0.008, 0.003, 6, roy, { x: 0.016, y: 0.022, z: 0.006, rx: Q }); }
  else if (genre === 'shako') { g.cyl(0.03, 0.026, 0.05, 8, NOIR); g.cyl(0.031, 0.031, 0.005, 8, 0x3a3640, { y: 0.05 }); g.box(0.036, 0.004, 0.022, NOIR, { y: 0.002, z: 0.03 }); g.box(0.016, 0.02, 0.003, OR, { y: 0.016, z: 0.028 }); g.ball(0.009, roy, { y: 0.064, z: 0.018 }, 0); g.box(0.05, 0.003, 0.003, OR, { y: 0.03, z: 0.028 }); }
  else if (genre === 'kepi') { g.cyl(0.024, 0.028, 0.03, 8, roy); g.cyl(0.0285, 0.0285, 0.008, 8, NOIR); g.cyl(0.0245, 0.0245, 0.003, 8, NOIR, { y: 0.03 }); g.box(0.036, 0.003, 0.02, NOIR, { y: 0.001, z: 0.03, rx: 0.2 }); g.box(0.004, 0.022, 0.003, OR, { y: 0.008, z: 0.027 }); }
  else { g.cyl(0.05, 0.05, 0.005, 3, NOIR, { ry: Math.PI }); g.cyl(0.02, 0.025, 0.02, 6, NOIR, { y: 0.004 }); for (let k = 0; k < 3; k++) { const a = k * 2.0944 + Math.PI / 3 + Math.PI; g.box(0.07, 0.022, 0.004, NOIR, { x: Math.sin(a) * 0.027, y: 0.004, z: Math.cos(a) * 0.027, ry: a, rx: -0.5 }); } g.box(0.07, 0.003, 0.0045, OR, { y: 0.024, z: 0.02 }); }
}
/** Le bras de la barrière de la douane : pivot à l'origine, ouvert le long de +x ; perche ronde rayée aux couleurs du camp, contrepoids, axe, disque d'arrêt pendu au bout. */
export function brasRefait(g, couleur) {
  for (let k = 0; k < 5; k++) axeX(g, 0.011, 0.07, 6, k % 2 ? 0xf2efe6 : couleur, 0.035 + k * 0.07, 0, 0.03);
  g.box(0.05, 0.034, 0.034, 0x3a3a3a, { x: -0.03, y: -0.017, z: 0.03 }); g.box(0.054, 0.006, 0.038, FER, { x: -0.03, y: -0.003, z: 0.03 }); axeZ(g, 0.006, 0.056, 6, FER, 0, 0, 0.03);
  g.box(0.002, 0.022, 0.002, FER, { x: 0.33, y: -0.03, z: 0.03 }); g.cyl(0.013, 0.013, 0.003, 8, 0xd8433a, { x: 0.33, y: -0.044, z: 0.0285, rx: Q });
}
/** Les bâches de la nuit sur les étals du marché (etals, etalage : ETALS et ETALAGE de modeles.js, en unités de 10) : toile en bâtière, cordes aux quatre coins, pierres qui la tiennent. */
export function bachesRefaites(g, etals, etalage) {
  const bache = (x, z, w, h, d, y) => {
    g.box(w, h, d, 0xcfc3a0, { x, y, z }); g.roof(w * 1.03, d * 1.03, h * 0.3, 0xbfb28e, { x, y: y + h, z });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { g.seg([x + a * w / 2, y + h * 0.7, z + b * d / 2], [x + a * (w / 2 + 0.025), 0.025, z + b * (d / 2 + 0.025)], 0.0015, 0x8a7a5a); g.ball(0.008, 0x9a9488, { x: x + a * (w / 2 + 0.025), y: 0.028, z: z + b * (d / 2 + 0.025), sy: 0.7 }, 0); }
  };
  for (const [x, z] of etals) { bache(x / 10, z / 10, 0.32, 0.05, 0.24, 0.101); const [ex, ez] = etalage(x, z); bache(ex / 10, ez / 10, 0.2, 0.04, 0.09, 0.073); }
  bache(0, -0.275, 0.25, 0.05, 0.11, 0.099);
}
// les produits du carreau, par saison (hiver, printemps, été, automne)
const RECOLTE = [[0x9fbf8a, 0xc9a86a, 0x7a4a2a], [0x8fcf5a, 0xd94f6a, 0xffd34d], [0xa01a2a, 0xf0a040, 0xc9d070], [0xe07a1a, 0xc0302a, 0x6a3a7a]];
/** Le carreau du jour de marché : trois draps au sol et leurs paniers à anse garnis des produits de la saison, deux cages à volailles. */
export function carreauRefait(g, saison) {
  const R = RECOLTE[saison] || RECOLTE[2];
  [[0, 0.56, 0, 0xb8453a], [-0.6, 0.29, Q, 0x3a6a9a], [0.6, 0.3, Q, 0xd9a43a]].forEach(([x, z, ry, c], i) => {
    g.box(0.19, 0.004, 0.1, c, { x, y: 0.025, z, ry }); g.box(0.19, 0.0045, 0.012, 0xf2efe6, { x, y: 0.025, z, ry });                                 // le drap et sa bande
    for (let n = 0; n < 3; n++) {
      const o = (n - 1) * 0.055, bx = x + (ry ? 0 : o), bz = z + (ry ? o : 0), col = R[(i + n) % 3];
      g.cyl(0.03, 0.022, 0.028, 8, 0xa8804a, { x: bx, y: 0.029, z: bz }); g.cyl(0.031, 0.031, 0.004, 8, 0x8a6a3a, { x: bx, y: 0.055, z: bz }); g.add(new THREE.TorusGeometry(0.026, 0.003, 4, 8, Math.PI), 0x8a6a3a, { x: bx, y: 0.057, z: bz, ry: n });
      for (let m = 0; m < 5; m++) g.ball(0.011, col, { x: bx + Math.cos(m * 1.26) * 0.014, y: 0.062, z: bz + Math.sin(m * 1.26) * 0.014 }, 0);
    }
  });
  [0.15, 0.23].forEach((x, i) => {                                                                                                                      // les cages : fond, toit, barreaux, la poule
    for (const y of [0.025, 0.073]) g.box(0.07, 0.005, 0.055, 0xc9a46a, { x, y, z: 0.62 });
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) g.box(0.003, 0.045, 0.003, 0x8a6a3a, { x: x - 0.032 + k * 0.0128, y: 0.03, z: 0.62 + s * 0.025 });
    const p = i ? 0x3a3a3a : 0xf6f2ea; g.ball(0.015, p, { x, y: 0.045, z: 0.62, sx: 1.25 }, 0); g.ball(0.008, p, { x: x + 0.017, y: 0.058, z: 0.62 }, 0); g.box(0.004, 0.005, 0.002, 0xd9322a, { x: x + 0.017, y: 0.065, z: 0.62 }); g.cone(0.003, 0.008, 4, 0xf2b033, { x: x + 0.024, y: 0.057, z: 0.62, rz: -Q });
  });
}

// ───────────────────────────────────────────────────────────── modernes.js : unités du moteur (le relai les pose par dansLot, ×10)
const _c = new THREE.Color(), nuance = (c, k) => _c.set(c).multiplyScalar(k).getHex();
/** Un toit à deux pans : base de largeur w (selon x) posée à y = 0, faîtage de longueur d (selon z) à la hauteur h ; faîtière et rives plus sombres. */
export function toitRefait(g, w, d, h, col) {
  const s = nuance(col, 0.78), p = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2);
  g.roof(d, w, h, col, { ry: Q }); g.box(0.012, 0.008, d * 1.02, s, { y: h - 0.004 });
  for (const c of [-1, 1]) for (const e of [-1, 1]) g.box(p, 0.005, 0.008, s, { x: c * w / 4, y: h / 2 - 0.002, z: e * d / 2, rz: -c * a });
}
/** La dalle hexagonale d'une parcelle : la teinte demandée fondue dans l'herbe du plateau (la neige reste blanche), liseré plus soutenu. */
export function dalleRefaite(g, col) {
  const c = col === 0xeef2f6 ? col : _c.set(col).lerp(new THREE.Color(0x9fb44a), 0.55).getHex();
  g.hexp(0.9, 0.025, c); g.hexRing(0.9, 0.86, 0.0255, nuance(c, 0.88));
}
/** Le rotor d'une éolienne dans un lot (unités de 10 par case, il tourne autour de z) : trois pales effilées à bout rouge, moyeu et nez. */
export function rotorRefait(L) {
  L.g.push(geoDe(g => {
    for (let k = 0; k < 3; k++) { const a = k * 2.0944; g.cyl(0.007, 0.03, 0.6, 5, 0xfbfbf7, { rz: a, sz: 0.3 }); g.cyl(0.0075, 0.0105, 0.05, 5, 0xd8433a, { x: -Math.sin(a) * 0.55, y: Math.cos(a) * 0.55, rz: a, sz: 0.32 }); }
    g.cyl(0.05, 0.05, 0.06, 10, 0xf2f0ea, { z: -0.03, rx: Q }); g.cone(0.05, 0.08, 10, 0xfbfbf7, { z: 0.03, rx: Q });
  }).scale(10, 10, 10));
  return true;
}
/** Les conducteurs d'un tronçon de ligne de kv kilovolts qui traverse la case selon z, entre deux supports en z = ±0,45 (pyloneRefait, échelle s) : ils fléchissent entre les supports ; câble de garde au sommet des pylônes. */
export function cablesRefaits(g, kv, s) {
  const H = 0.84 * s, W = 0.33 * s, fil = (x, y, r = 0.0045, f = 0.012) => { const P = [[x, y, -0.85], [x, y, -0.45], [x, y - f * 0.75, -0.22], [x, y - f, 0], [x, y - f * 0.75, 0.22], [x, y, 0.45], [x, y, 0.85]]; for (let i = 0; i < 6; i++) g.seg(P[i], P[i + 1], r, 0x3a3a3a, 5); };
  for (const k of kv === 15 ? [-1, 0, 1] : [-1, 1]) fil(k * W, kv === 15 ? H + 0.008 : H);
  if (kv === 15) return;
  if (kv !== 63) { const w = kv === 400 ? W * 1.25 : W * 0.62; for (const k of [-1, 1]) fil(k * w, H - 0.18 * s); }
  fil(0, H + 0.16 * s, 0.0025, 0.008);
}

// ───────────────────────────────────────────────────────────── traces.js : géométries d'instances, de rayon 1 (traces.js les réduit à 2 ou 4 % de case)
/** Les débris d'un champ de bataille : { planches (tas de planches rompues et fût éventré), roue (roue de canon brisée, à plat), bourrelet (la terre rejetée autour d'un cratère) }. */
export function debrisRefaits() {
  const planches = geoDe(g => {
    g.box(1, 0.1, 0.24, 0x6b4a2b, { ry: 0.2 }); g.box(0.8, 0.1, 0.2, 0x7a5a36, { x: 0.1, y: 0.1, ry: -0.9 }); g.box(0.5, 0.09, 0.18, BRUN, { x: -0.25, y: 0.06, z: 0.22, ry: 1.4, rz: 0.3 });
    g.cyl(0.17, 0.2, 0.3, 7, 0x8a5a2b, { x: 0.3, y: 0.16, z: -0.3, rz: 1.3 }); g.cyl(0.205, 0.205, 0.04, 7, FER, { x: 0.22, y: 0.14, z: -0.3, rz: 1.3 });
  });
  const roue = geoDe(g => {
    g.add(new THREE.TorusGeometry(1, 0.11, 4, 12, Math.PI * 1.55).rotateX(Q), 0x3e2a1a); g.add(new THREE.TorusGeometry(1.1, 0.04, 3, 12, Math.PI * 1.55).rotateX(Q), FER);
    g.cyl(0.2, 0.2, 0.32, 8, BRUN, { y: -0.16 }); g.cyl(0.08, 0.08, 0.4, 6, FER, { y: -0.2 });
    for (const k of [0, 1, 2, 3, 4, 6]) { const a = -k * Math.PI / 4 - 0.2; g.box(0.82, 0.08, 0.1, 0x6b4a2b, { x: Math.cos(a) * 0.56, y: -0.04, z: Math.sin(a) * 0.56, ry: -a }); }
    g.box(0.5, 0.08, 0.1, 0x6b4a2b, { x: 0.5, y: -0.1, z: 0.9, ry: 0.5 });                                                                                 // un rayon arraché
  });
  const bourrelet = geoDe(g => { g.lathe([[1, 0], [0.9, 0.09], [0.8, 0.09], [0.7, 0]], 9, 0x7d6443); for (let k = 0; k < 4; k++) g.ball(0.09, 0x6b5236, { x: Math.cos(k * 1.9) * 1.06, y: 0.03, z: Math.sin(k * 1.9) * 1.06, sy: 0.7 }, 0); });
  return { planches, roue, bourrelet };
}

// ───────────────────────────────────────────────────────────── ambiance.js : géométries d'instances, en unités du moteur
/** Une touffe d'herbe haute : cinq brins en éventail, en nuances claires que le matériau teinte selon la saison. */
export const touffeRefaite = () => geoDe(g => { for (let k = 0; k < 5; k++) { const a = k * 1.2566, e = k ? 0.3 : 0; g.cone(0.006, 0.07 + (k % 3) * 0.014, 3, [0xffffff, 0xdfe8c8, 0xc8d8a8][k % 3], { x: Math.cos(a) * 0.006 * (k ? 1 : 0), z: Math.sin(a) * 0.006 * (k ? 1 : 0), rz: -Math.cos(a) * e, rx: Math.sin(a) * e }); } });
/** Une dune (barkhane) : la crête en travers du vent (selon x), le dos en pente douce au vent (−z), deux cornes sous le vent, la crête claire et la face d'éboulement plus sombre. */
export const duneRefaite = () => geoDe(g => {
  const sable = (x, y, z) => (y > 0.045 ? 0xf0d090 : z > 0.03 ? 0xd9b068 : 0xe6bf78);
  g.ball(1, sable, { sx: 0.4, sy: 0.075, sz: 0.16, z: -0.02 }, 2);
  for (const s of [-1, 1]) g.ball(1, sable, { x: s * 0.3, z: 0.07, sx: 0.14, sy: 0.035, sz: 0.11, ry: -s * 0.5 }, 1);
});

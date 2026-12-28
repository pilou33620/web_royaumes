// ─────────────────────────────────────────────────────────────
//  Les quartiers des villes d'Orient, deux styles aux îlots et à la muraille de QuartiersPasse.js, autour de grands sujets dessinés ici :
//    `ottoman_q_<quartier>` : Istanbul, les Balkans, l'Anatolie (toits de tuiles, étages de bois en surplomb, coupoles de plomb, minarets en crayon) ;
//    `maghreb_q_<quartier>` : l'Afrique du Nord, l'Égypte et la Syrie (terrasses blanches ou de terre, minarets carrés, souks, casbahs, palmiers).
//  shortcut: deux styles de 1700 à 1899 ; à décliner (Le Caire des mamelouks, villages grecs et serbes) si une carte de l'Orient seul le demande.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe, tour6 } from './models.js';
import { Y0, anime, arbre } from './Quartiers.js';
import { at, D4, arcs, iwan, merlons, jardinet, dome } from './QuartiersInde.js';

const PLOMB = 0x8a97a4, PIERRE = 0xe6dcc6, PIERRE2 = 0xc9bb9e, TUILE = 0xb8553a, OR = 0xe2b03a, OMBRE = 0x4a3a30, EAU = 0x4aa0b8, BOIS = 0x6a4226, BLANC = 0xf8f4ea, OCRE = 0xd2a070, OCRE2 = 0xb8845a, VERT = 0x2f8a6a, CYPRES = 0x35603a;
const VIFS = [0xb8302a, 0x2f6f9a, 0xe0a030, 0x3a8a5a, 0x8a3a5a, 0xe8dcc0], BOISERIES = [0xa8503a, 0xc88a5a, 0xd8c8a4, 0x8a9a8a];

/** Un toit bas à quatre pans. */
const croupe = (g, w, d, h, c, p, k = 0.2) => g.add(new THREE.CylinderGeometry(k, 1, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2, 0), c, { ...p, sx: w / Math.SQRT2, sz: d / Math.SQRT2 });
/** Une coupole basse de plomb sur son tambour percé, son croissant doré ; y : sa base. */
function coupole(g, x, z, y, r, c = PLOMB, n = 14) {
  g.cyl(r, r, r * 0.22, n, PIERRE, { x, y, z }); g.lathe([[1.04, 0], [0.98, 0.28], [0.8, 0.56], [0.48, 0.78], [0, 0.9]].map(([a, b]) => [a * r, b * r]), n, c, { x, y: y + r * 0.22, z });
  g.cone(Math.max(0.004, r * 0.05), r * 0.36, 5, OR, { x, y: y + r * 1.08, z }); return y + r * 1.4;
}
/** Un minaret ottoman : un fût mince, ses balcons, son chapeau pointu de plomb. */
function minaret(g, x, z, H, balcons = 2, r = 0.024) {
  g.box(r * 3, H * 0.16, r * 3, PIERRE, at(x, z)); g.cyl(r * 0.8, r, H * 0.84, 10, BLANC, at(x, z, H * 0.16)); for (let k = 0; k < balcons; k++) g.cyl(r * 1.7, r * 0.9, 0.018, 10, PIERRE2, at(x, z, H * (0.58 + k * 0.22)));
  g.cone(r * 1.15, H * 0.2, 10, PLOMB, at(x, z, H)); g.cone(0.005, 0.03, 4, OR, at(x, z, H * 1.19));
}
/** Un minaret du Maghreb : une tour carrée, ses frises de faïence, ses merlons et son lanternon. */
function minaretCarre(g, x, z, H, w, c = OCRE) {
  g.box(w, H, w, c, at(x, z)); for (const k of [0.4, 0.78]) { g.box(w * 1.03, H * 0.05, w * 1.03, VERT, at(x, z, H * k)); g.box(w * 0.3, H * 0.16, w * 1.04, OMBRE, at(x, z, H * (k - 0.2))); g.box(w * 1.04, H * 0.16, w * 0.3, OMBRE, at(x, z, H * (k - 0.2))); }
  merlons(g, x, z, w * 1.02, w * 1.02, Y0 + H, c, w * 0.34); g.box(w * 0.46, H * 0.2, w * 0.46, c, at(x, z, H)); dome(g, x, z, Y0 + H * 1.2, w * 0.24, BLANC, 8);
}
const cypres = (g, x, z, h = 0.17) => { g.cyl(0.005, 0.006, 0.02, 5, BOIS, at(x, z)); g.cone(0.022, h, 7, CYPRES, at(x, z, 0.015)); };
export function palmier(g, x, z, h = 0.2, y = Y0) { g.cyl(0.007, 0.011, h, 5, 0x8a6a48, { x, y, z }); for (let k = 0; k < 7; k++) g.cone(0.015, 0.1, 3, k % 2 ? 0x5a8a36 : 0x6f9a3e, { x, y: y + h, z, ry: k * 0.9, rz: 1.95 }); }
/** Un corps de logis à terrasse et merlons (Maghreb), ses petites fenêtres. */
function dar(g, x, z, w, d, h, c = BLANC, y = 0) { g.box(w, h, d, c, at(x, z, y)); for (const s of [-1, 1]) { g.box(w, 0.018, 0.012, c, at(x, z + s * (d / 2 - 0.006), y + h)); g.box(0.012, 0.018, d, c, at(x + s * (w / 2 - 0.006), z, y + h)); } arcs(g, x, z, w, d, Y0 + y + h * 0.55, h * 0.2, Math.max(1, Math.round(w / 0.09)), 0x3a6a8a); }
/** Une enceinte à six pans et sa porte vers +z ; tour(x, z) dessine une tour d'angle. */
function enceinte(g, R, h, c, tour, bande) {
  const P = [0, 1, 2, 3, 4, 5].map(k => { const a = k * Math.PI / 3 + Math.PI / 6; return [Math.sin(a) * R, Math.cos(a) * R]; });
  P.forEach(([x, z], k) => { const [X, Z] = P[(k + 1) % 6], L = Math.hypot(X - x, Z - z), ry = Math.atan2(-(Z - z), X - x); g.box(L, h, 0.06, c, at((x + X) / 2, (z + Z) / 2, 0, ry)); if (bande) g.box(L, 0.01, 0.068, bande, at((x + X) / 2, (z + Z) / 2, h * 0.7, ry));
    for (let i = 0.05; i < L; i += 0.055) g.box(0.03, 0.03, 0.026, c, at(x + (X - x) * i / L, z + (Z - z) * i / L, h, ry)); tour(x, z); });
  return R * Math.cos(Math.PI / 6);
}
function dromadaire(g, x, z, ry, c, y0 = Y0) {
  const co = Math.cos(ry), si = Math.sin(ry), p = (a, b, y) => ({ x: x + a * co + b * si, y: y0 + y, z: z - a * si + b * co, ry }), R = 0xc89a62;
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.009, 0.055, 0.009, 0xb0844e, p(a * 0.016, b * 0.034, 0)); g.box(0.045, 0.034, 0.1, R, p(0, 0, 0.05)); g.ball(0.024, R, p(0, -0.004, 0.09), 1); g.box(0.05, 0.022, 0.034, c, p(0, -0.004, 0.084));
  g.box(0.014, 0.055, 0.016, R, p(0, 0.056, 0.07)); g.box(0.016, 0.017, 0.036, R, p(0, 0.07, 0.12));
}

export const DECORS_ORIENT = {
// ── Ottoman ──
/** La grande mosquée : la coupole et ses demi-coupoles, la cour à portique, deux à quatre minarets. */
mosqueeOttomane: (m, ep, rng, niveau = 3) => {
  const g = m.body, z = -0.16; g.box(0.98, 0.04, 0.98, PIERRE2, at(0, 0)); g.box(0.56, 0.17, 0.56, PIERRE, at(0, z, 0.04)); arcs(g, 0, z, 0.56, 0.56, Y0 + 0.07, 0.05, 6); arcs(g, 0, z, 0.56, 0.56, Y0 + 0.15, 0.035, 8);
  g.box(0.4, 0.075, 0.4, PIERRE, at(0, z, 0.21)); for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) coupole(g, a * 0.17, z + b * 0.17, Y0 + 0.17, 0.13); for (const [a, b] of D4) coupole(g, a * 0.225, z + b * 0.225, Y0 + 0.21, 0.052);
  coupole(g, 0, z, Y0 + 0.285, 0.185, PLOMB, 18); g.box(0.58, 0.009, 0.58, PIERRE2, at(0, z, 0.21));
  for (const s of [-1, 1]) { g.box(0.05, 0.075, 0.33, PIERRE, at(s * 0.255, 0.285, 0.04)); arcs(g, s * 0.255, 0.285, 0.05, 0.33, Y0 + 0.04, 0.05, 1); for (let k = 0; k < 4; k++) coupole(g, s * 0.255, 0.16 + k * 0.088, Y0 + 0.115, 0.03, PLOMB, 8); }
  g.box(0.56, 0.075, 0.05, PIERRE, at(0, 0.445, 0.04)); arcs(g, 0, 0.445, 0.56, 0.05, Y0 + 0.04, 0.05, 6); for (let k = -2; k <= 2; k++) if (k) coupole(g, k * 0.088, 0.445, Y0 + 0.115, 0.03, PLOMB, 8); iwan(g, 0, 0.475, Y0 + 0.04, 0.06, 0.09, PIERRE);
  g.cyl(0.035, 0.035, 0.05, 8, PIERRE, at(0, 0.28, 0.04)); g.cone(0.045, 0.03, 8, PLOMB, at(0, 0.28, 0.09)); for (const [a, b] of D4.slice(2).concat(niveau > 1 ? D4.slice(0, 2) : [])) minaret(g, a * 0.32, b > 0 ? 0.15 : z - 0.31, b > 0 ? 0.86 : 0.74, b > 0 ? 2 : 1);
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) cypres(g, s * 0.43, -0.1 + k * 0.22, 0.14); m.win.box(0.566, 0.012, 0.566, 0xffc870, at(0, z, 0.155)); m.height = 1.1;
},
/** Le sérail : la porte à deux tourelles, la cour, les pavillons bas aux grands avant-toits, la tour de justice, les cyprès. */
serailOttoman: (m, ep, rng, niveau = 3) => {
  const g = m.body, pav = (x, z, w, d, h) => { g.box(w, h, d, PIERRE, at(x, z, 0.02)); arcs(g, x, z, w, d, Y0 + 0.02, h * 0.6, Math.round(w / 0.055)); g.box(w * 1.12, 0.008, d * 1.16, OR, at(x, z, 0.02 + h)); croupe(g, w * 1.14, d * 1.18, 0.05, PLOMB, at(x, z, 0.028 + h)); };
  g.box(1, 0.02, 0.96, 0xcdbf9c, at(0, 0)); jardinet(g, -0.2, 0.18, 0.3, 0.28, 0.02); jardinet(g, 0.2, 0.18, 0.3, 0.28, 0.02); pav(0, -0.34, 0.4, 0.2, 0.12); coupole(g, 0, -0.34, Y0 + 0.17, 0.075); for (const s of [-1, 1]) { pav(s * 0.36, -0.3, 0.22, 0.24, 0.09); coupole(g, s * 0.36, -0.3, Y0 + 0.13, 0.05); pav(s * 0.43, 0.12, 0.11, 0.42, 0.075); }
  pav(0, -0.08, 0.16, 0.12, 0.08); g.box(0.06, 0.3, 0.06, PIERRE, at(-0.2, -0.17, 0.02)); arcs(g, -0.2, -0.17, 0.06, 0.06, Y0 + 0.25, 0.05, 1); g.cone(0.05, 0.13, 8, PLOMB, at(-0.2, -0.17, 0.32));
  g.box(0.9, 0.08, 0.04, PIERRE2, at(0, 0.42)); merlons(g, 0, 0.42, 0.9, 0.04, Y0 + 0.08, PIERRE2); g.box(0.16, 0.14, 0.07, PIERRE, at(0, 0.42)); iwan(g, 0, 0.457, Y0, 0.05, 0.09, PIERRE); for (const s of [-1, 1]) { g.cyl(0.032, 0.036, 0.18, 8, PIERRE, at(s * 0.1, 0.43)); g.cone(0.044, 0.11, 8, PLOMB, at(s * 0.1, 0.43, 0.18)); }
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) cypres(g, s * 0.055, 0.07 + k * 0.12, 0.13); m.win.box(0.41, 0.01, 0.21, 0xffc870, at(0, -0.34, 0.1)); m.height = 0.5;
},
/** Le konak : une grande maison, l'étage de bois peint en surplomb, ses fenêtres serrées, le toit de tuiles. */
konakOttoman: (m, ep, rng, niveau = 3) => {
  const g = m.body, c = BOISERIES[Math.floor(rng() * 4)], h = 0.06, e = niveau > 1 ? 2 : 1; g.box(0.84, 0.012, 0.8, 0xb8a880, at(0, 0)); g.box(0.52, h, 0.4, PIERRE, at(0, -0.08)); let y = h;
  for (let i = 0; i < e; i++) { const w = 0.58 + i * 0.05, d = 0.46 + i * 0.05; g.box(w, 0.09, d, c, at(0, -0.08, y)); g.box(w + 0.012, 0.007, d + 0.012, BOIS, at(0, -0.08, y)); arcs(g, 0, -0.08, w, d, Y0 + y + 0.03, 0.045, 9, 0xf6e8c0); g.box(0.16, 0.09, d + 0.08, c, at(0, -0.08, y)); for (const s of [-1, 0, 1]) g.box(0.03, 0.045, d + 0.086, 0xf6e8c0, at(s * 0.045, -0.08, y + 0.03)); y += 0.09; }
  croupe(g, 0.7, 0.6, 0.085, TUILE, at(0, -0.08, y), 0.3); g.box(0.03, 0.06, 0.03, PIERRE, at(0.2, -0.14, y + 0.05)); g.box(0.05, 0.04, 0.012, BOIS, at(0, 0.123)); g.box(0.84, 0.045, 0.02, PIERRE2, at(0, 0.39));
  for (const s of [-1, 1]) { g.box(0.02, 0.045, 0.8, PIERRE2, at(s * 0.41, 0)); cypres(g, s * 0.35, 0.3); } arbre(m, 0.05, 0.27, ep, rng, 1.8); m.height = 0.45;
},
/** Le hammam : des salles basses sous des coupoles percées de verre, sa cheminée. */
hammamOttoman: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.box(0.84, 0.014, 0.74, PIERRE2, at(0, 0)); g.box(0.34, 0.15, 0.4, PIERRE, at(-0.2, 0)); arcs(g, -0.2, 0, 0.34, 0.4, Y0, 0.07, 3); const dessus = (x, z, y, r) => { coupole(g, x, z, y, r); for (let k = 0; k < 6; k++) m.win.box(0.014, 0.014, 0.014, 0xbfe4f0, { x: x + Math.cos(k * 1.047) * r * 0.62, y: y + r * 0.8, z: z + Math.sin(k * 1.047) * r * 0.62 }); };
  dessus(-0.2, 0, Y0 + 0.15, 0.16); g.box(0.4, 0.09, 0.5, PIERRE, at(0.17, 0)); for (const [a, b] of D4) dessus(0.17 + a * 0.1, b * 0.13, Y0 + 0.09, 0.075); g.cyl(0.018, 0.024, 0.24, 7, 0xa8644a, at(0.32, -0.3)); m.emitters.push({ x: 0.32, y: Y0 + 0.25, z: -0.3, type: 'smoke_q', rate: 0.4 }); m.height = 0.4;
},
/** Le bazar couvert : un damier de petites coupoles, les échoppes et leurs auvents autour. */
bazarOttoman: (m, ep, rng, niveau = 3) => {
  const g = m.body, n = 3 + niveau, w = 0.72, d = 0.42; g.box(0.94, 0.012, 0.84, 0xc2b08a, at(0, 0)); g.box(w, 0.13, d, PIERRE, at(0, 0)); arcs(g, 0, 0, w, d, Y0, 0.085, 8); g.box(w + 0.02, 0.01, d + 0.02, PIERRE2, at(0, 0, 0.13));
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) coupole(g, (i - (n - 1) / 2) * w / n, (j - 1) * d / 3, Y0 + 0.14, Math.min(w / n, d / 3) * 0.44, PLOMB, 9);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const x = -0.39 + k * 0.13; g.box(0.11, 0.006, 0.09, VIFS[(k + (s > 0 ? 2 : 0)) % 6], { ...at(x, s * 0.27, 0.075), rx: s * 0.35 }); g.box(0.07, 0.028, 0.045, BOIS, at(x, s * 0.29)); g.box(0.06, 0.012, 0.035, VIFS[(k * 5 + 3) % 6], at(x, s * 0.29, 0.028)); }
  m.win.box(w + 0.006, 0.01, d + 0.006, 0xffc870, at(0, 0, 0.1)); m.height = 0.35;
},
/** Le han : le caravansérail, sa cour à deux étages d'arcades, les dromadaires. */
hanOrient: (m, ep, rng, niveau = 3) => {
  const g = m.body, plat = ep === 'maghreb', c = plat ? OCRE : PIERRE, h = 0.15; g.box(0.84, 0.012, 0.84, 0xc8b488, at(0, 0));
  for (const s of [-1, 1]) { g.box(0.8, h, 0.17, c, at(0, s * 0.31)); g.box(0.17, h, 0.46, c, at(s * 0.31, 0)); if (!plat) { croupe(g, 0.84, 0.21, 0.045, TUILE, at(0, s * 0.31, h), 0.6); croupe(g, 0.21, 0.6, 0.045, TUILE, at(s * 0.31, 0, h), 0.6); } }
  for (const y of [0, 0.075]) { arcs(g, 0, 0, 0.8, 0.8, Y0 + y + 0.01, 0.045, 8); for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) { g.box(0.05, 0.045, 0.006, OMBRE, at(k * 0.085, s * 0.223, y + 0.01)); g.box(0.006, 0.045, 0.05, OMBRE, at(s * 0.223, k * 0.085, y + 0.01)); } }
  if (plat) merlons(g, 0, 0, 0.8, 0.8, Y0 + h, c, 0.06); g.box(0.15, h + 0.05, 0.05, c, at(0, 0.39)); iwan(g, 0, 0.418, Y0, 0.07, 0.11, PIERRE); g.cyl(0.035, 0.035, 0.03, 8, PIERRE, at(0, 0)); g.cyl(0.028, 0.028, 0.032, 8, EAU, at(0, 0));
  for (let k = 0; k <= niveau; k++) dromadaire(g, -0.13 + (k % 2) * 0.26, -0.1 + (k >> 1) * 0.2, k * 1.4, VIFS[k]); m.height = 0.35;
},
/** La forteresse : de grosses tours rondes à chapeau pointu, le donjon, une petite mosquée. */
fortOttoman: (m, ep, rng, niveau = 3) => {
  const g = m.body, h = 0.13 + niveau * 0.02, tour = (x, z, r = 0.075, H = h + 0.07) => { g.cyl(r, r * 1.1, H, 12, PIERRE2, at(x, z)); g.cyl(r * 1.12, r, 0.016, 12, PIERRE, at(x, z, H)); g.cone(r * 1.2, r * 1.7, 12, PLOMB, at(x, z, H + 0.016)); };
  g.hexp(0.84, 0.012, 0xb8a880, at(0, 0)); const z = enceinte(g, 0.84, h, PIERRE2, tour, PIERRE); for (const s of [-1, 1]) tour(s * 0.13, z, 0.05); g.box(0.2, h + 0.03, 0.08, PIERRE, at(0, z)); iwan(g, 0, z + 0.042, Y0, 0.075, 0.13, PIERRE);
  tour(0, -0.36, 0.13, 0.27); g.box(0.24, 0.1, 0.24, PIERRE, at(0.32, 0.02)); coupole(g, 0.32, 0.02, Y0 + 0.1, 0.105); minaret(g, 0.46, -0.13, 0.46, 1); for (const k of [0, 1, 2]) { g.box(0.2, 0.08, 0.13, BLANC, at(-0.36, -0.22 + k * 0.22)); croupe(g, 0.23, 0.16, 0.045, TUILE, at(-0.36, -0.22 + k * 0.22, 0.08), 0.4); } m.height = 0.55;
},
/** Le camp : les tentes rondes et rayées, celle du pacha, les queues de cheval. */
campOttoman: (m, ep, rng, niveau = 3) => {
  const g = m.body, tente = (x, z, r, c) => { g.cyl(r, r, r * 0.55, 12, BLANC, at(x, z)); for (let k = 0; k < 6; k++) g.box(r * 0.3, r * 0.55, 0.004, c, at(x + Math.sin(k * 1.047) * r, z + Math.cos(k * 1.047) * r, 0, k * 1.047)); g.cone(r * 1.15, r * 0.9, 12, c, at(x, z, r * 0.55)); g.ball(r * 0.09, OR, at(x, z, r * 1.48), 0); };
  g.box(0.94, 0.008, 0.9, 0xb8a878, at(0, 0)); tente(0, -0.12, 0.17, 0xa8302a); for (let k = 0; k < 4 + niveau; k++) { const a = 0.9 + k * 4.5 / (3 + niveau); tente(Math.sin(a) * 0.38, Math.cos(a) * 0.36 - 0.02, 0.075, [VERT, 0xa8302a, 0x2f6f9a][k % 3]); }
  for (const s of [-1, 1]) { g.cyl(0.004, 0.004, 0.26, 5, BOIS, at(s * 0.12, 0.12)); g.cone(0.016, 0.08, 6, 0x3a2a20, at(s * 0.12, 0.12, 0.15)); g.ball(0.01, OR, at(s * 0.12, 0.12, 0.27), 0); } m.height = 0.4;
},
/** Le hameau des Balkans et d'Anatolie : des maisons à étage de bois, une petite mosquée, les vergers. */
hameauOttoman: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.cyl(0.46, 0.48, 0.008, 14, 0xb8a878, at(0, 0));
  for (let k = 0; k < 3 + niveau; k++) { const a = k / (3 + niveau) * 6.283 + 0.5, x = Math.sin(a) * 0.33, z = Math.cos(a) * 0.33; g.box(0.12, 0.05, 0.1, PIERRE, at(x, z)); g.box(0.15, 0.055, 0.12, BOISERIES[k % 4], at(x, z, 0.05)); g.box(0.1, 0.02, 0.124, 0xf6e8c0, at(x, z, 0.068)); croupe(g, 0.18, 0.15, 0.045, TUILE, at(x, z, 0.105), 0.35); }
  g.box(0.13, 0.08, 0.13, BLANC, at(0, 0)); croupe(g, 0.16, 0.16, 0.05, TUILE, at(0, 0, 0.08), 0.1); minaret(g, 0.09, -0.07, 0.32, 1, 0.014); arbre(m, 0.14, 0.12, ep, rng, 1.4); arbre(m, -0.14, 0.1, ep, rng, 1.2); m.height = 0.35;
},
// ── Maghreb ──
/** La grande mosquée : la cour à arcades, la salle aux toits de tuiles vertes, le minaret carré. */
mosqueeMaghreb: (m, ep, rng, niveau = 3) => {
  const g = m.body, z = -0.2; g.box(0.94, 0.03, 0.94, 0xdccaa0, at(0, 0)); g.box(0.84, 0.12, 0.4, BLANC, at(0, z, 0.03)); arcs(g, 0, z, 0.84, 0.4, Y0 + 0.03, 0.07, 9); for (let k = 0; k < 5; k++) g.roof(0.42, 0.165, 0.045, VERT, { ...at(-0.336 + k * 0.168, z, 0.15), ry: Math.PI / 2 });
  g.box(0.13, 0.17, 0.13, BLANC, at(0, z - 0.1, 0.03)); dome(g, 0, z - 0.1, Y0 + 0.2, 0.06, VERT, 10); for (const s of [-1, 1]) { g.box(0.07, 0.085, 0.42, BLANC, at(s * 0.385, 0.21, 0.03)); arcs(g, s * 0.385, 0.21, 0.07, 0.42, Y0 + 0.03, 0.055, 1); g.box(0.09, 0.012, 0.44, VERT, at(s * 0.385, 0.21, 0.115)); }
  g.box(0.84, 0.085, 0.06, BLANC, at(0, 0.41, 0.03)); g.box(0.86, 0.012, 0.08, VERT, at(0, 0.41, 0.115)); iwan(g, 0, 0.445, Y0 + 0.03, 0.07, 0.11, OCRE); g.box(0.12, 0.006, 0.12, EAU, at(0, 0.18, 0.028)); g.cyl(0.02, 0.02, 0.02, 8, BLANC, at(0, 0.18, 0.03)); minaretCarre(g, 0.36, 0.36, 0.46 + niveau * 0.06, 0.14);
  m.win.box(0.846, 0.01, 0.406, 0xffc870, at(0, z, 0.115)); m.height = 0.8;
},
/** Le palais : des ailes blanches autour d'un jardin en croix, le pavillon de tuiles vertes, la grande porte. */
palaisMaghreb: (m, ep, rng, niveau = 3) => {
  const g = m.body, h = 0.12 + niveau * 0.015; g.box(0.98, 0.02, 0.94, 0xd8c498, at(0, 0)); for (const s of [-1, 1]) dar(g, s * 0.39, 0, 0.18, 0.86, h, BLANC, 0.02); dar(g, 0, -0.33, 0.6, 0.2, h + 0.03, BLANC, 0.02); g.box(0.6, h * 0.8, 0.05, OCRE, at(0, 0.41, 0.02)); merlons(g, 0, 0.41, 0.6, 0.05, Y0 + 0.02 + h * 0.8, OCRE);
  arcs(g, 0, -0.33, 0.6, 0.2, Y0 + 0.02, 0.075, 7); g.box(0.24, 0.07, 0.17, BLANC, at(0, -0.33, h + 0.05)); croupe(g, 0.29, 0.22, 0.09, VERT, at(0, -0.33, h + 0.12), 0.05); g.box(0.17, h + 0.06, 0.07, OCRE, at(0, 0.41, 0.02)); iwan(g, 0, 0.448, Y0 + 0.02, 0.07, 0.12, VERT);
  g.box(0.05, 0.006, 0.56, EAU, at(0, 0.08, 0.018)); g.box(0.54, 0.006, 0.05, EAU, at(0, 0.08, 0.018)); for (const [a, b] of D4) { jardinet(g, a * 0.15, 0.08 + b * 0.15, 0.2, 0.2, 0.02); palmier(g, a * 0.15, 0.08 + b * 0.15, 0.17); } if (niveau > 1) minaretCarre(g, -0.4, -0.38, 0.38, 0.09, BLANC); m.win.box(0.246, 0.012, 0.176, 0xffc870, at(0, -0.33, h + 0.08)); m.height = 0.55;
},
/** La maison sur cour : des cubes blancs en gradins, le patio, un palmier. */
darMaghreb: (m, ep, rng, niveau = 3) => {
  const g = m.body, c = rng() < 0.7 ? BLANC : 0xecc894; g.box(0.8, 0.012, 0.76, 0xd0ba8c, at(0, 0)); for (const s of [-1, 1]) { dar(g, 0, s * 0.27, 0.76, 0.2, 0.12, c); dar(g, s * 0.29, 0, 0.18, 0.36, 0.11, c); } for (let k = 0; k <= niveau; k++) { const [a, b] = D4[k]; dar(g, a * 0.26, b * 0.26, 0.2, 0.16, 0.08, c, 0.12); }
  dome(g, 0.05, -0.27, Y0 + 0.12, 0.05, c, 10); g.box(0.05, 0.065, 0.006, 0x2f6f9a, at(0, 0.372)); g.box(0.12, 0.014, 0.12, EAU, at(0, 0)); palmier(g, 0.1, 0.1, 0.2); m.height = 0.35;
},
/** Le souk : les ruelles d'échoppes sous les nattes et les étoffes, un puits, des tapis. */
soukMaghreb: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.box(0.94, 0.012, 0.86, 0xd2b886, at(0, 0)); for (const s of [-1, 0, 1]) { g.box(0.88, 0.1, 0.14, s ? 0xf0e2c0 : OCRE, at(0, s * 0.31)); arcs(g, 0, s * 0.31, 0.88, 0.14, Y0, 0.07, 9); merlons(g, 0, s * 0.31, 0.88, 0.14, Y0 + 0.1, s ? 0xf0e2c0 : OCRE, 0.07); }
  for (const s of [-1, 1]) for (let k = 0; k < 4 + niveau; k++) { const x = -0.4 + k * 0.8 / (3 + niveau); g.box(0.09, 0.004, 0.17, k % 3 ? VIFS[(k * 2 + (s > 0 ? 1 : 0)) % 6] : 0xb89a60, at(x, s * 0.155, 0.098)); g.box(0.05, 0.026, 0.035, BOIS, at(x, s * 0.11)); g.ball(0.013, VIFS[(k + 2) % 6], at(x, s * 0.11, 0.03), 0); g.box(0.045, 0.06, 0.004, VIFS[(k + 4) % 6], at(x + 0.05, s * 0.235, 0.02)); }
  dome(g, 0, 0, Y0 + 0.1, 0.06, BLANC, 10); m.win.box(0.884, 0.008, 0.146, 0xffc870, at(0, 0.31, 0.085)); m.height = 0.3;
},
/** La casbah : des murs de terre, des tours qui s'amincissent, les créneaux en gradins, les logis serrés. */
fortMaghreb: (m, ep, rng, niveau = 3) => {
  const g = m.body, h = 0.14 + niveau * 0.02, tour = (x, z, w = 0.075, H = h + 0.09, ry = 0) => { g.add(new THREE.CylinderGeometry(w * 0.82, w, H, 4, 1).rotateY(Math.PI / 4).translate(0, H / 2, 0), OCRE2, at(x, z, 0, ry)); g.box(w * 1.3, 0.014, w * 1.3, OCRE, at(x, z, H)); for (const [a, b] of D4) g.box(w * 0.36, 0.036, w * 0.36, OCRE2, at(x + a * w * 0.47, z + b * w * 0.47, H + 0.014)); };
  g.hexp(0.84, 0.012, 0xd0ac7a, at(0, 0)); const z = enceinte(g, 0.84, h, OCRE, (x, z) => tour(x, z, 0.1)); for (const s of [-1, 1]) tour(s * 0.14, z, 0.07); g.box(0.22, h + 0.03, 0.07, OCRE2, at(0, z)); iwan(g, 0, z + 0.038, Y0, 0.085, 0.14, OCRE);
  for (const [x, Z, w, d, H] of [[0, -0.32, 0.34, 0.24, 0.24], [-0.34, -0.06, 0.24, 0.28, 0.14], [0.34, -0.1, 0.24, 0.24, 0.16], [-0.3, 0.26, 0.2, 0.16, 0.1]]) dar(g, x, Z, w, d, H, x ? 0xe2bc8c : OCRE); for (const s of [-1, 1]) tour(s * 0.17, -0.42, 0.06, 0.33);
  g.box(0.16, 0.09, 0.16, BLANC, at(0.33, 0.24)); dome(g, 0.33, 0.24, Y0 + 0.09, 0.07, BLANC, 10); for (const [x, Z] of [[0, 0.1], [0.12, 0.36], [-0.1, 0.42]]) palmier(g, x, Z, 0.18); m.height = 0.5;
},
/** Le camp : les tentes noires basses, les dromadaires sellés, dont un qui fait le tour. */
campMaghreb: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.box(0.94, 0.008, 0.9, 0xd8bc88, at(0, 0)); for (let k = 0; k < 2 + niveau; k++) { const x = -0.3 + (k % 3) * 0.3, z = -0.28 + (k / 3 | 0) * 0.3; g.roof(0.22, 0.2, 0.09, k % 2 ? 0x3a302a : 0x5a4030, at(x, z)); g.box(0.224, 0.012, 0.01, VIFS[k % 5], at(x, z + 0.07, 0.03)); }
  for (let k = 0; k < niveau; k++) dromadaire(g, -0.24 + k * 0.22, 0.3, 0.4 + k * 0.5, VIFS[k]); palmier(g, 0.38, 0.1, 0.22); const b = geoDe(G => dromadaire(G, 0, 0, 0, VIFS[0], 0)); anime(m, b, tour6(0.3), 0.02, { loop: true }, 2); m.height = 0.4;
},
/** Le ksar : des maisons de terre serrées, le puits, la palmeraie. */
hameauMaghreb: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.cyl(0.46, 0.48, 0.008, 14, 0xd2b080, at(0, 0)); for (let k = 0; k < 4 + niveau; k++) { const a = k / (4 + niveau) * 6.283, r = k % 2 ? 0.2 : 0.32, h = 0.06 + (k % 3) * 0.025; dar(g, Math.sin(a) * r, Math.cos(a) * r, 0.13, 0.12, h, [0xdcb482, OCRE, 0xf0e2c0][k % 3]); }
  g.box(0.08, 0.08, 0.08, BLANC, at(0, 0)); dome(g, 0, 0, Y0 + 0.08, 0.035, BLANC, 8); for (let k = 0; k < 5; k++) palmier(g, Math.sin(k * 1.26 + 0.6) * 0.41, Math.cos(k * 1.26 + 0.6) * 0.41, 0.15 + (k % 3) * 0.03); m.height = 0.3;
},
};

/** quartier → sa fiche dans chaque style (celles de QUARTIERS, voir QuartiersPasse.js et INDE). */
export const OTTOMAN = {
  centre: { n: 'Sérail et vieille ville', c: 'd:serailOttoman', rc: 0.29, mur: true, g: 'ville', sol: 'pave', coins: ['d:mosqueeOttomane', 'd:bazarOttoman', 'd:mosqueeOttomane', 'd:hammamOttoman', 'd:hanOrient', 'd:konakOttoman'], vif: [10, 3] },
  residentiel: { n: 'Mahalle', c: 'd:konakOttoman', rc: 0.23, g: 'res', sol: 'terre', coins: ['d:hammamOttoman', null, 'd:konakOttoman'] },
  commerce: { n: 'Bazar couvert', c: 'd:bazarOttoman', rc: 0.31, g: 'com', sol: 'pave', coins: ['d:hanOrient', 'd:hammamOttoman', 'd:konakOttoman', 'd:hanOrient'], vif: [10, 4] },
  industrie: { n: 'Tapis et teintures', c: 'd:karkhanaInde', rc: 0.3, g: 'ind', sol: 'terre', coins: ['d:hanOrient', 'd:konakOttoman', 'd:karkhanaInde', 'd:bazarOttoman'], vif: [6, 4] },
  culte: { n: 'Grande mosquée', c: 'd:mosqueeOttomane', rc: 0.34, g: 'res', sol: 'pave', coins: ['d:hammamOttoman', 'd:konakOttoman', 'd:bazarOttoman', 'd:konakOttoman'] },
  campus: { n: 'Médersas', c: 'd:mosqueeOttomane', g: 'noble', sol: 'herbe', coins: ['d:hanOrient', 'd:konakOttoman', 'd:hammamOttoman', 'd:konakOttoman'] },
  camp: { n: 'Camp des janissaires', c: 'd:campOttoman', g: 'camp', sol: 'terre', coins: ['d:konakOttoman', 'd:arme_mortier', 'd:campOttoman', 'd:hanOrient'] },
  port: { n: 'Échelle et entrepôts', c: 'd:hanOrient', rc: 0.23, g: 'port', sol: 'pave', coins: ['d:bazarOttoman', 'd:konakOttoman', 'd:mosqueeOttomane', 'd:konakOttoman'] },
  fort: { n: 'Forteresse', rues: false, c: 'd:fortOttoman', rc: 0.6, g: 'camp', sol: 'herbe', rot: 0 },
  agricole: { n: 'Terroir et hameau', c: 'd:hameauOttoman', rc: 0.27, g: 'agri', sol: 'herbe', coins: [null, null, 'd:hameauOttoman'], vif: [4, 2] },
};
export const MAGHREB = {
  centre: { n: 'Palais et médina', c: 'd:palaisMaghreb', rc: 0.29, mur: true, g: 'ville', sol: 'terre', coins: ['d:mosqueeMaghreb', 'd:soukMaghreb', 'd:darMaghreb', 'd:hanOrient', 'd:darMaghreb', 'd:darMaghreb'], vif: [10, 3] },
  residentiel: { n: 'Médina', c: 'd:darMaghreb', rc: 0.23, g: 'res', sol: 'terre', coins: ['d:darMaghreb', null, 'd:darMaghreb'] },
  commerce: { n: 'Souk', c: 'd:soukMaghreb', rc: 0.31, g: 'com', sol: 'terre', coins: ['d:hanOrient', 'd:darMaghreb', 'd:soukMaghreb', 'd:darMaghreb'], vif: [10, 4] },
  industrie: { n: 'Teinturiers et tanneurs', c: 'd:karkhanaInde', rc: 0.3, g: 'ind', sol: 'terre', coins: ['d:karkhanaInde', 'd:darMaghreb', 'd:hanOrient', 'd:soukMaghreb'], vif: [6, 4] },
  culte: { n: 'Grande mosquée', c: 'd:mosqueeMaghreb', rc: 0.34, g: 'res', sol: 'terre', coins: ['d:darMaghreb', 'd:darMaghreb', 'd:soukMaghreb', 'd:darMaghreb'] },
  campus: { n: 'Médersa', c: 'd:mosqueeMaghreb', g: 'noble', sol: 'terre', coins: ['d:darMaghreb', 'd:hanOrient', 'd:darMaghreb', 'd:darMaghreb'] },
  camp: { n: 'Goum et méharistes', c: 'd:campMaghreb', g: 'camp', sol: 'terre', coins: ['d:darMaghreb', 'd:arme_mortier', 'd:campMaghreb', 'd:hanOrient'] },
  port: { n: 'Port et entrepôts', c: 'd:hanOrient', rc: 0.23, g: 'port', sol: 'terre', coins: ['d:soukMaghreb', 'd:darMaghreb', 'd:mosqueeMaghreb', 'd:darMaghreb'] },
  fort: { n: 'Casbah', rues: false, c: 'd:fortMaghreb', rc: 0.6, g: 'camp', sol: 'terre', rot: 0 },
  agricole: { n: 'Palmeraie et ksar', c: 'd:hameauMaghreb', rc: 0.27, g: 'agri', sol: 'terre', coins: [null, null, 'd:hameauMaghreb'], vif: [4, 2] },
};

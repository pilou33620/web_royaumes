// ─────────────────────────────────────────────────────────────
//  Les quartiers des villes d'Inde (types `inde_q_<quartier>`) : les îlots et la muraille de QuartiersPasse.js au style 'inde' (toits plats,
//  chhatris, grès et chaux), autour de grands sujets dessinés ici : palais, mosquée, temple, haveli, bazar, bassin à degrés, fort, éléphants.
//  shortcut: un seul style de 1700 à 1899 et pour toute l'Inde ; à décliner (Bengale, pays tamoul, gares du Raj) si une carte de l'Inde seule le demande.
// ─────────────────────────────────────────────────────────────
import { geoDe, tour6 } from './models.js';
import { Y0, anime, arbre, MOB } from './Quartiers.js';

const GRES = 0xb8553c, GRES2 = 0xa04630, MARBRE = 0xf6f1e6, CHAUX = 0xf0e2c4, OR = 0xe2b03a, OMBRE = 0x5a3426, EAU = 0x3f9a9a, SAFRAN = 0xf08a24;
const VIFS = [0xd8367a, SAFRAN, 0x2f8fa8, 0xe8c030, 0x6a3a9a, 0x3a9a5a];
export const at = (x, z, y = 0, ry = 0) => ({ x, y: Y0 + y, z, ry });
export const D4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** Un bulbe sur son tambour, et sa flèche dorée ; y : sa base. Rend son sommet. */
export function dome(g, x, z, y, r, c = MARBRE, n = 12) {
  g.cyl(r * 0.92, r * 0.92, r * 0.35, n, c, { x, y, z });
  g.lathe([[0.94, 0], [1.06, 0.22], [1.08, 0.5], [0.9, 0.88], [0.5, 1.2], [0.14, 1.42], [0, 1.6]].map(([a, b]) => [a * r, b * r]), n, c, { x, y: y + r * 0.35, z });
  g.cone(r * 0.09, r * 0.5, 5, OR, { x, y: y + r * 1.9, z }); return y + r * 2.4;
}
/** Un chhatri : quatre colonnes, une corniche, un petit dôme. */
export function chhatri(g, x, z, y, r, c = MARBRE, toit = c) {
  for (const [a, b] of D4) g.box(r * 0.24, r * 1.3, r * 0.24, c, { x: x + a * r * 0.7, y, z: z + b * r * 0.7 });
  g.box(r * 2.2, r * 0.18, r * 2.2, c, { x, y: y + r * 1.3, z }); return dome(g, x, z, y + r * 1.45, r * 0.8, toit, 8);
}
/** Des merlons le long des quatre côtés d'une terrasse. */
export function merlons(g, x, z, w, d, y, c, pas = 0.05) {
  for (const s of [-1, 1]) { for (let k = pas / 2; k < w; k += pas) g.box(pas * 0.55, pas * 0.6, 0.012, c, { x: x - w / 2 + k, y, z: z + s * (d / 2 - 0.006) }); for (let k = pas * 1.5; k < d - pas; k += pas) g.box(0.012, pas * 0.6, pas * 0.55, c, { x: x + s * (w / 2 - 0.006), y, z: z - d / 2 + k }); }
}
/** Un arc (iwan) sur une façade tournée vers +z : le cadre, le renfoncement sombre, la pointe. */
export function iwan(g, x, z, y, w, h, cadre = MARBRE, fond = OMBRE) {
  g.box(w * 1.35, h * 1.2, 0.02, cadre, { x, y, z }); g.box(w, h * 0.72, 0.024, fond, { x, y, z }); g.roof(0.024, w, h * 0.34, fond, { x, y: y + h * 0.72, z, ry: Math.PI / 2 });
}
/** Une rangée d'arcades sombres sur les quatre faces d'un bloc. */
export function arcs(g, x, z, w, d, y, h, n, c = OMBRE) {
  for (let k = 0; k < n; k++) { g.box(w / n * 0.55, h, d + 0.008, c, { x: x - w / 2 + (k + 0.5) * w / n, y, z }); const e = Math.max(1, Math.round(n * d / w)); if (k < e) g.box(w + 0.008, h, d / e * 0.55, c, { x, y, z: z - d / 2 + (k + 0.5) * d / e }); }
}
export const jardinet = (g, x, z, w, d, y = 0) => { g.box(w, 0.012, d, 0x6f9a44, at(x, z, y)); g.box(w * 0.72, 0.02, d * 0.72, 0x55803a, at(x, z, y)); };

export const DECORS_INDE = {
/** Le palais : terrasse de grès, salle d'audience à arcades, pavillon de marbre à dôme, chhatris aux angles, jardin à canaux devant. */
palaisInde: (m, ep, rng, niveau = 3) => {
  const g = m.body, h = 0.13 + niveau * 0.03, z = -0.12;
  g.box(1.0, 0.04, 0.92, 0xd8b48c, at(0, 0)); g.box(0.92, h, 0.36, GRES, at(0, z, 0.04)); arcs(g, 0, z, 0.92, 0.36, Y0 + 0.04, h * 0.62, 11); g.box(0.96, 0.018, 0.4, MARBRE, at(0, z, 0.04 + h)); merlons(g, 0, z, 0.94, 0.38, Y0 + 0.058 + h, GRES);
  g.box(0.42, h * 0.62, 0.26, MARBRE, at(0, z, 0.058 + h)); arcs(g, 0, z, 0.42, 0.26, Y0 + 0.058 + h, h * 0.42, 5); g.box(0.46, 0.014, 0.3, CHAUX, at(0, z, 0.058 + h * 1.62)); iwan(g, 0, z + 0.185, Y0 + 0.04, 0.13, h * 1.15);
  dome(g, 0, z, Y0 + 0.072 + h * 1.62, 0.09); for (const s of [-1, 1]) chhatri(g, s * 0.17, z, Y0 + 0.072 + h * 1.62, 0.034);
  for (const [a, b] of D4) { const x = a * 0.46, Z = z + b * 0.18; g.cyl(0.05, 0.056, h + 0.06, 8, GRES2, at(x, Z, 0.04)); chhatri(g, x, Z, Y0 + 0.1 + h, 0.042); }
  g.box(0.05, 0.008, 0.38, EAU, at(0, 0.27, 0.036)); g.box(0.9, 0.008, 0.04, EAU, at(0, 0.27, 0.036)); for (const a of [-1, 1]) for (const b of [0, 1]) jardinet(g, a * 0.25, 0.165 + b * 0.21, 0.36, 0.15, 0.036);
  m.win.box(0.36, 0.012, 0.264, 0xffc870, at(0, z, 0.058 + h * 1.2)); m.height = 0.7;
},
/** La mosquée : la cour, la salle de prière à grand iwan et trois bulbes, deux à quatre minarets. */
mosqueeInde: (m, ep, rng, niveau = 3) => {
  const g = m.body, z = -0.22, h = 0.17;
  g.box(0.96, 0.05, 0.96, 0xc88a68, at(0, 0)); g.box(0.88, 0.052, 0.86, 0xe8d8bc, at(0, 0.02)); g.box(0.16, 0.056, 0.16, EAU, at(0, 0.16));
  for (const s of [-1, 1]) { g.box(0.05, 0.08, 0.62, GRES, at(s * 0.44, 0.13, 0.05)); arcs(g, s * 0.44, 0.13, 0.05, 0.62, Y0 + 0.05, 0.05, 1); }
  g.box(0.84, h, 0.24, GRES, at(0, z, 0.05)); g.box(0.87, 0.014, 0.27, MARBRE, at(0, z, 0.05 + h)); for (const s of [-1, 1]) for (const k of [1, 2]) iwan(g, s * k * 0.145, z + 0.122, Y0 + 0.05, 0.075, 0.12);
  g.box(0.21, h + 0.07, 0.06, GRES, at(0, z + 0.115, 0.05)); iwan(g, 0, z + 0.15, Y0 + 0.05, 0.13, 0.18); dome(g, 0, z, Y0 + 0.064 + h, 0.105); for (const s of [-1, 1]) dome(g, s * 0.26, z, Y0 + 0.064 + h, 0.075);
  for (const [a, b] of D4.slice(2).concat(niveau > 1 ? D4.slice(0, 2) : [])) { const x = a * 0.45, Z = b > 0 ? 0.45 : z - 0.1, H = b > 0 ? 0.4 : 0.5; g.cyl(0.02, 0.03, H, 8, b > 0 ? MARBRE : GRES, at(x, Z, 0.04)); for (const q of [0.45, 0.75]) g.cyl(0.034, 0.028, 0.012, 8, MARBRE, at(x, Z, 0.04 + H * q)); chhatri(g, x, Z, Y0 + 0.04 + H, 0.024); }
  m.win.box(0.86, 0.012, 0.244, 0xffc870, at(0, z, 0.19)); m.height = 0.8;
},
/** Le temple : la tour curviligne (shikhara) sur le sanctuaire, le porche à toit en gradins, le drapeau safran. */
templeInde: (m, ep, rng, niveau = 3) => {
  const g = m.body, c = rng() < 0.5 ? 0xe0b07a : 0xeadcc0, c2 = 0xc08a58, H = 0.42 + niveau * 0.07, n = 9;
  g.box(0.72, 0.05, 0.94, c2, at(0, 0)); g.box(0.62, 0.05, 0.84, c, at(0, 0, 0.05));
  const tour = (x, z, w, h, k) => { for (let i = 0; i < k; i++) { const u = i / k, W = w * (1 - 0.72 * u ** 1.7); g.box(W, h / k + 0.002, W, i % 2 ? c : c2, at(x, z, 0.1 + u * h)); g.box(W * 0.5, h / k + 0.002, W * 1.12, c, at(x, z, 0.1 + u * h)); g.box(W * 1.12, h / k + 0.002, W * 0.5, c, at(x, z, 0.1 + u * h)); } g.cyl(w * 0.24, w * 0.24, w * 0.1, 10, c2, at(x, z, 0.1 + h)); g.cone(w * 0.08, w * 0.3, 6, OR, at(x, z, 0.1 + h + w * 0.1)); };
  tour(0, -0.18, 0.34, H, n); for (const [a, b] of niveau > 1 ? D4 : []) tour(a * 0.24, -0.18 + b * 0.24, 0.11, H * 0.4, 5);
  g.box(0.36, 0.13, 0.32, c, at(0, 0.2, 0.1)); arcs(g, 0, 0.2, 0.36, 0.32, Y0 + 0.1, 0.09, 3); for (let i = 0; i < 5; i++) g.box(0.4 - i * 0.075, 0.026, 0.36 - i * 0.068, i % 2 ? c : c2, at(0, 0.2, 0.23 + i * 0.026)); g.cone(0.022, 0.06, 6, OR, at(0, 0.2, 0.36));
  for (let i = 0; i < 3; i++) g.box(0.2, 0.1 - i * 0.032, 0.04, c2, at(0, 0.44 + i * 0.03)); g.box(0.005, 0.16, 0.005, OMBRE, at(0.05, -0.18, 0.1 + H)); g.box(0.09, 0.05, 0.004, SAFRAN, at(0.1, -0.18, 0.2 + H));
  m.win.box(0.08, 0.07, 0.004, 0xffb050, at(0, 0.363, 0.1)); m.height = 0.8;
},
/** Le haveli : une grande maison sur cour, balcons fermés (jharokhas), terrasse et chhatris. */
haveliInde: (m, ep, rng, niveau = 3) => {
  const g = m.body, c = [CHAUX, 0xf0c89a, 0xe8a888, 0xf6ead0][Math.floor(rng() * 4)], h = 0.16 + niveau * 0.045, e = 0.2;
  g.box(0.8, 0.03, 0.8, 0xd8c09a, at(0, 0)); for (const s of [-1, 1]) { g.box(0.74, h, e, c, at(0, s * 0.27, 0.03)); g.box(e, h * 0.94, 0.36, c, at(s * 0.27, 0, 0.03)); g.box(0.77, 0.014, e + 0.03, GRES, at(0, s * 0.27, 0.03 + h)); g.box(e + 0.03, 0.014, 0.34, GRES, at(s * 0.27, 0, 0.03 + h * 0.94)); }
  arcs(g, 0, 0, 0.74, 0.74, Y0 + 0.03, h * 0.3, 7); merlons(g, 0, 0, 0.76, 0.76, Y0 + 0.044 + h, c, 0.06); iwan(g, 0, 0.375, Y0 + 0.03, 0.12, h * 0.62, GRES);
  for (const s of [-1, 1]) { g.box(0.1, h * 0.34, 0.05, MARBRE, at(s * 0.22, 0.39, 0.03 + h * 0.5)); g.box(0.07, h * 0.18, 0.054, OMBRE, at(s * 0.22, 0.39, 0.03 + h * 0.58)); g.cone(0.07, 0.04, 4, GRES, { ...at(s * 0.22, 0.38, 0.03 + h * 0.84), ry: Math.PI / 4 }); m.win.box(0.05, h * 0.12, 0.057, 0xffc870, at(s * 0.22, 0.39, 0.03 + h * 0.6)); }
  for (const [a, b] of D4.slice(0, niveau + 1)) chhatri(g, a * 0.3, b * 0.3, Y0 + 0.044 + h, 0.045, MARBRE, rng() < 0.5 ? GRES : MARBRE);
  arbre(m, 0, 0, ep, rng, 2.2); m.height = 0.5;
},
/** Le bazar : deux rangs de boutiques sous arcades et leurs vélums de couleur, une porte à dôme au bout. */
bazarInde: (m, ep, rng, niveau = 3) => {
  const g = m.body, n = 3 + niveau; g.box(0.9, 0.02, 0.8, 0xd2b486, at(0, 0));
  for (const s of [-1, 1]) { g.box(0.86, 0.13, 0.2, CHAUX, at(0, s * 0.27, 0.02)); arcs(g, 0, s * 0.27, 0.86, 0.2, Y0 + 0.02, 0.085, 7); g.box(0.88, 0.014, 0.22, GRES, at(0, s * 0.27, 0.15)); for (const k of [-1, 0, 1]) dome(g, k * 0.3, s * 0.27, Y0 + 0.164, 0.045, CHAUX, 8);
    for (let k = 0; k < n; k++) { const x = -0.43 + (k + 0.5) * 0.86 / n; g.box(0.86 / n * 0.9, 0.006, 0.11, VIFS[(k + (s > 0 ? 3 : 0)) % 6], { ...at(x, s * 0.12, 0.1), rx: s * 0.35 }); g.box(0.07, 0.03, 0.05, 0x8a5a32, at(x, s * 0.11, 0.02)); g.box(0.06, 0.012, 0.04, VIFS[(k * 2 + 1) % 6], at(x, s * 0.11, 0.05)); } }
  m.win.box(0.84, 0.01, 0.206, 0xffc870, at(0, 0.27, 0.112)); m.win.box(0.84, 0.01, 0.206, 0xffc870, at(0, -0.27, 0.112)); m.height = 0.35;
},
/** Le bassin à degrés (kund) : des marches qui descendent vers l'eau, un kiosque au milieu. */
kundInde: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.box(0.9, 0.008, 0.9, EAU, at(0, 0, 0.012));
  for (let i = 0; i < 4; i++) { const W = 0.98 - i * 0.12, h = 0.11 - i * 0.026, c = i % 2 ? 0xd8a878 : 0xe8c898; for (const s of [-1, 1]) { g.box(W, h, 0.062, c, at(0, s * (W / 2 - 0.03))); g.box(0.062, h, W - 0.12, c, at(s * (W / 2 - 0.03), 0)); } }
  g.box(0.15, 0.05, 0.15, 0xe8c898, at(0, 0)); chhatri(g, 0, 0, Y0 + 0.05, 0.06); for (const [a, b] of niveau > 1 ? D4 : []) chhatri(g, a * 0.45, b * 0.45, Y0 + 0.11, 0.035); m.height = 0.35;
},
/** Les teinturiers : un atelier bas, les cuves, les longues étoffes teintes qui sèchent. */
karkhanaInde: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.box(0.96, 0.012, 0.92, 0xc8a878, at(0, 0)); g.box(0.86, 0.15, 0.24, CHAUX, at(0, -0.3)); arcs(g, 0, -0.3, 0.86, 0.24, Y0, 0.1, 6); g.box(0.9, 0.016, 0.28, GRES, at(0, -0.3, 0.15)); for (const s of [-1, 1]) { g.cyl(0.05, 0.06, 0.09, 8, 0xa8644a, at(s * 0.3, -0.3, 0.16)); m.emitters.push({ x: s * 0.3, y: Y0 + 0.28, z: -0.3, type: 'smoke', rate: 1 }); }
  for (let i = 0; i < 2 + niveau; i++) { const x = -0.4 + i * 0.2; for (const z of [0.02, 0.42]) g.box(0.01, 0.17, 0.01, 0x7a5236, at(x, z)); g.box(0.006, 0.11, 0.36, VIFS[i % 6], at(x, 0.22, 0.055)); } // (les étoffes)
  for (let i = 0; i < 4; i++) { g.cyl(0.045, 0.045, 0.03, 9, 0x9a6a4a, at(-0.33 + i * 0.22, -0.1)); g.cyl(0.036, 0.036, 0.032, 9, VIFS[(i + 2) % 6], at(-0.33 + i * 0.22, -0.1)); } m.height = 0.35;
},
/** Les éléphants du camp : leur abri et deux à quatre bêtes caparaçonnées, dont une qui fait le tour. */
elephantsInde: (m, ep, rng, niveau = 3) => {
  const g = m.body, bete = (G, x, z, ry, c) => { const co = Math.cos(ry), si = Math.sin(ry), p = (a, b, y) => ({ x: x + a * co + b * si, y, z: z - a * si + b * co, ry }); for (const a of [-1, 1]) for (const b of [-1, 1]) G.box(0.035, 0.09, 0.035, 0x7f7c80, p(a * 0.035, b * 0.06, 0)); G.box(0.12, 0.1, 0.2, 0x8d8a8e, p(0, 0, 0.08)); G.box(0.126, 0.06, 0.12, c, p(0, -0.01, 0.13)); G.box(0.09, 0.085, 0.08, 0x8d8a8e, p(0, 0.135, 0.11)); for (const a of [-1, 1]) { G.box(0.05, 0.07, 0.012, 0x7f7c80, p(a * 0.06, 0.12, 0.115)); G.box(0.01, 0.01, 0.06, MARBRE, p(a * 0.028, 0.19, 0.1)); } G.box(0.026, 0.12, 0.026, 0x8d8a8e, p(0, 0.18, 0.03)); G.box(0.08, 0.05, 0.07, 0x9a5a32, p(0, -0.01, 0.19)); };
  g.box(0.9, 0.01, 0.86, 0xc2a070, at(0, 0)); for (const x of [-0.38, 0, 0.38]) for (const z of [-0.38, -0.14]) g.box(0.03, 0.2, 0.03, 0x7a5236, at(x, z)); g.roof(0.9, 0.36, 0.1, 0xc9a85a, at(0, -0.26, 0.2));
  for (let i = 0; i < niveau; i++) bete(g, -0.28 + i * 0.28, -0.18, 0, VIFS[i]); const b = geoDe(G => bete(G, 0, 0, 0, SAFRAN)); anime(m, b, tour6(0.3), 0.02, { loop: true }, 2); m.height = 0.4;
},
/** Le fort : une enceinte de grès rouge à grosses tours rondes coiffées de chhatris, sa haute porte, un palais et une mosquée de cour dedans. */
fortInde: (m, ep, rng, niveau = 3) => {
  const g = m.body, R = 0.86, h = 0.16 + niveau * 0.025; g.hexp(R * 0.98, 0.012, 0xd2ac80, at(0, 0));
  const P = [0, 1, 2, 3, 4, 5].map(k => { const a = k * Math.PI / 3 + Math.PI / 6; return [Math.sin(a) * R, Math.cos(a) * R]; });
  P.forEach(([x, z], k) => { const [X, Z] = P[(k + 1) % 6], L = Math.hypot(X - x, Z - z), ry = Math.atan2(-(Z - z), X - x), mx = (x + X) / 2, mz = (z + Z) / 2;
    g.box(L, h, 0.07, GRES, at(mx, mz, 0, ry)); g.box(L, 0.012, 0.084, MARBRE, at(mx, mz, h * 0.72, ry)); for (let i = 0.05; i < L; i += 0.06) g.box(0.034, 0.04, 0.03, GRES, at(x + (X - x) * i / L, z + (Z - z) * i / L, h, ry));
    g.cyl(0.085, 0.1, h + 0.05, 10, GRES2, at(x, z)); g.cyl(0.1, 0.09, 0.02, 10, GRES, at(x, z, h + 0.05)); chhatri(g, x, z, Y0 + h + 0.07, 0.05);
  });
  const z = R * Math.cos(Math.PI / 6); for (const s of [-1, 1]) { g.cyl(0.07, 0.08, h + 0.13, 8, GRES2, at(s * 0.14, z + 0.02)); chhatri(g, s * 0.14, z + 0.02, Y0 + h + 0.13, 0.045); } g.box(0.24, h + 0.08, 0.1, GRES, at(0, z + 0.02)); iwan(g, 0, z + 0.075, Y0, 0.13, h * 0.95); for (const k of [-1, 0, 1]) dome(g, k * 0.06, z + 0.02, Y0 + h + 0.08, 0.024, MARBRE, 8);
  g.box(0.62, 0.15, 0.22, GRES, at(0, -0.3, 0.012)); arcs(g, 0, -0.3, 0.62, 0.22, Y0 + 0.012, 0.1, 8); g.box(0.66, 0.016, 0.26, MARBRE, at(0, -0.3, 0.16)); dome(g, 0, -0.3, Y0 + 0.176, 0.075); for (const s of [-1, 1]) chhatri(g, s * 0.24, -0.3, Y0 + 0.176, 0.045);
  g.box(0.06, 0.018, 0.5, EAU, at(0, 0.12)); for (const s of [-1, 1]) { jardinet(g, s * 0.17, 0.06, 0.2, 0.3); g.box(0.2, 0.1, 0.36, CHAUX, at(s * 0.47, 0.06)); g.box(0.22, 0.012, 0.38, GRES, at(s * 0.47, 0.06, 0.1)); arcs(g, s * 0.47, 0.06, 0.2, 0.36, Y0, 0.06, 3); }
  m.height = 0.55;
},
/** Le hameau : des cases de pisé à toit de chaume, le puits à balancier, les meules. */
hameauInde: (m, ep, rng, niveau = 3) => {
  const g = m.body; g.cyl(0.46, 0.48, 0.008, 14, 0xc2a070, at(0, 0));
  for (let k = 0; k < 3 + niveau; k++) { const a = k / (3 + niveau) * 6.283 + 0.3, x = Math.sin(a) * 0.32, z = Math.cos(a) * 0.32; if (k % 3 === 2) { g.cyl(0.09, 0.09, 0.08, 9, 0xd8b080, at(x, z)); g.cone(0.13, 0.12, 9, 0xc9a85a, at(x, z, 0.07)); } else { g.box(0.2, 0.085, 0.13, 0xe0bc8c, at(x, z, 0, a)); g.roof(0.25, 0.19, 0.085, 0xb8964a, at(x, z, 0.075, a)); g.box(0.03, 0.05, 0.136, OMBRE, at(x, z, 0, a)); } }
  g.cyl(0.05, 0.055, 0.04, 9, 0xa89880, at(0, 0)); g.box(0.012, 0.16, 0.012, 0x7a5236, at(0.1, 0)); g.box(0.26, 0.01, 0.01, 0x7a5236, { ...at(0.07, 0, 0.15), rz: -0.35 }); m.height = 0.3;
},
};

/** quartier → sa fiche (celles de QUARTIERS, voir QuartiersPasse.js) : le quartier de la carte de campagne, plus le terroir des campagnes. */
export const INDE = {
  centre: { n: 'Palais et vieille ville', c: 'd:palaisInde', rc: 0.29, mur: true, g: 'ville', sol: 'terre', coins: ['d:mosqueeInde', 'd:templeInde', 'd:bazarInde', 'd:kundInde', 'd:haveliInde', 'd:haveliInde'], vif: [10, 3] },
  residentiel: { n: 'Mohalla', c: 'd:haveliInde', rc: 0.23, g: 'res', sol: 'terre', coins: ['d:templeInde', null, 'd:kundInde'] },
  commerce: { n: 'Bazar', c: 'd:bazarInde', rc: 0.31, g: 'com', sol: 'terre', coins: ['d:haveliInde', 'd:bazarInde', 'd:kundInde', 'd:haveliInde'], vif: [10, 4] },
  industrie: { n: 'Quartier des tisserands', c: 'd:karkhanaInde', rc: 0.3, g: 'ind', sol: 'terre', coins: ['d:karkhanaInde', 'd:haveliInde', 'd:karkhanaInde', 'd:bazarInde'], vif: [6, 4] },
  culte: { n: 'Quartier des temples', c: 'd:templeInde', rc: 0.32, g: 'res', sol: 'terre', coins: ['d:kundInde', 'd:mosqueeInde', 'd:templeInde', 'd:templeInde'] },
  campus: { n: 'Médersa et jardins', c: 'd:mosqueeInde', g: 'noble', sol: 'herbe', coins: ['d:haveliInde', 'd:kundInde', 'd:haveliInde', 'd:templeInde'] },
  camp: { n: 'Cantonnement', c: 'd:elephantsInde', g: 'camp', sol: 'terre', coins: ['d:haveliInde', 'd:arme_mortier', 'd:elephantsInde', 'd:haveliInde'] },
  port: { n: 'Port et comptoirs', c: 'd:haveliInde', rc: 0.23, g: 'port', sol: 'terre', coins: ['d:bazarInde', 'd:haveliInde', 'd:templeInde', 'd:bazarInde'] },
  fort: { n: 'Fort rouge', rues: false, c: 'd:fortInde', rc: 0.6, g: 'camp', sol: 'herbe', rot: 0 },
  agricole: { n: 'Terroir et hameau', c: 'd:hameauInde', rc: 0.27, g: 'agri', sol: 'herbe', coins: ['d:kundInde', null, 'd:hameauInde'], vif: [4, 2] },
};

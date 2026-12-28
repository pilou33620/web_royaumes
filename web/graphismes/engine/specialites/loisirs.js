// Spécialités de la famille « loisirs » (quartiers modernes : divertissement, tourisme, parc). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : Le tourisme rapporte (touristes des autres îles, plafonnés par les lits `hotel`) ; `attrait` les attire, pollution et odeurs les font fuir.
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { nouveauModele } from '../models.js';

const { Y0, geoDe, nageurs } = OUTILS;
const PI = Math.PI;

// ── Outils locaux : chaque bâtiment est dessiné dans un modèle neuf (façade vers +z, sol à Y0), puis posé dans son secteur ──
/** Dessine f(t) en coordonnées locales et le pose en (x, z), tourné de ry, à l'échelle s. */
function poser(m, f, x, z, ry, rng, s = 1) { const t = nouveauModele(); t.height = 0; f(t, rng); OUTILS.incruster(m, t, x, z, s, ry, 0); }
const B = (t, w, h, d, c, x = 0, z = 0, y = 0, ry = 0) => t.body.box(w, h, d, c, { x, y: Y0 + y, z, ry });
const W = (t, w, h, d, x = 0, z = 0, y = 0, c = 0xfff0c8) => t.win.box(w, h, d, c, { x, y: Y0 + y, z });
const N = (t, w, h, d, c, x = 0, z = 0, y = 0) => t.neon.box(w, h, d, c, { x, y: Y0 + y, z });
const C = (t, r, h, c, x = 0, z = 0, y = 0, seg = 12, rb = r) => t.body.cyl(r, rb, h, seg, c, { x, y: Y0 + y, z });
const VIF = [0xd8433a, 0xf2c94c, 0x3a6fd8, 0x6bbf59, 0xe2607e, 0xff8a3d];
const BLEU = 0x48c8e8;
function palmier(t, x, z, h = 0.1) {
  t.body.seg([x, Y0, z], [x + 0.008, Y0 + h, z], 0.0035, 0x8a6a4a, 6);
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; t.body.seg([x + 0.008, Y0 + h, z], [x + 0.008 + Math.sin(a) * 0.035, Y0 + h - 0.016, z + Math.cos(a) * 0.035], 0.005, k % 2 ? 0x4f8a3a : 0x5e9e40); }
}
function arbre(t, x, z, s = 1, rng) { OUTILS.arbre(t, x, z, 'moderne', rng, s); }
function transat(t, x, z, ry = 0, c = 0xf0ece4) { B(t, 0.016, 0.005, 0.036, c, x, z, 0.004, ry); }
function bassin(t, w, d, x, z, c = BLEU) { B(t, w + 0.02, 0.012, d + 0.02, 0xf0ece4, x, z); B(t, w, 0.004, d, c, x, z, 0.01); }
/** Des gens immobiles (un public, une file d’attente). */
function gens(t, x, z, w, d, n, rng) { for (let k = 0; k < n; k++) { const px = x + (rng() - 0.5) * w, pz = z + (rng() - 0.5) * d; B(t, 0.006, 0.012, 0.005, VIF[k % 6], px, pz); t.body.ball(0.0032, 0xf0c8a0, { x: px, y: Y0 + 0.015, z: pz }); } }
/** Un voilier (coque, mât, voile) le long de z. */
function voilier(t, x, z, ry = 0, y = -0.01, s = 1) {
  t.body.box(0.022 * s, 0.012 * s, 0.07 * s, 0xf6f4ee, { x, y: Y0 + y, z, ry }); t.body.box(0.012 * s, 0.008 * s, 0.022 * s, 0x2f5fa8, { x, y: Y0 + y + 0.012 * s, z, ry });
  t.body.cyl(0.002 * s, 0.002 * s, 0.1 * s, 4, 0xe8e4ec, { x, y: Y0 + y, z });
  t.body.cone(0.03 * s, 0.085 * s, 3, 0xfaf8f2, { x, y: Y0 + y + 0.015 * s, z, ry, sx: 0.04 }); // (un cône aplati : la voile triangulaire)
}
/** Un yacht à moteur. */
function yacht(t, x, z, ry = 0) {
  t.body.box(0.04, 0.016, 0.09, 0xf6f4ee, { x, y: Y0 - 0.012, z, ry }); t.body.box(0.026, 0.016, 0.03, 0xf6f4ee, { x: x + Math.sin(ry) * 0.055, y: Y0 - 0.012, z: z + Math.cos(ry) * 0.055, ry });
  t.body.box(0.03, 0.014, 0.06, 0xf0ece4, { x, y: Y0 + 0.004, z, ry }); t.win.box(0.031, 0.006, 0.05, 0x2a3446, { x, y: Y0 + 0.008, z, ry }); t.body.box(0.02, 0.01, 0.03, 0xf0ece4, { x, y: Y0 + 0.018, z, ry });
}
/** Un ponton de bois de (x, z0) à (x, z1), au ras de l'eau. */
function ponton(t, x, z0, z1, w = 0.03) { B(t, w, 0.006, Math.abs(z1 - z0), 0xa88a62, x, (z0 + z1) / 2, -0.004); for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 0.05) for (const s of [-1, 1]) C(t, 0.003, 0.02, 0x6a5a4a, x + s * w / 2, z, -0.014, 4); }
/** Les trois secteurs d'un emplacement, chacun avec son dessin : f[j](t, rng, secteur). */
function trois(m, rng, k, R, fs, ry) { OUTILS.secteurs(k, R).forEach((s, j) => poser(m, (t, r) => fs[j](t, r, s), s.x, s.z, ry ? ry(s) : s.a + PI, rng)); }

// ═════════════════════════════════════════════════════════════
//  Divertissement : le stade, plus petit, au milieu ; ses spécialités dans la couronne
// ═════════════════════════════════════════════════════════════
const RD = 0.62; // la couronne autour du stade
OUTILS.decor('parvisStade', (m) => { // le parvis du stade, et des allées vers la couronne
  m.body.cyl(0.44, 0.44, 0.004, 32, 0xd8d4cc, { y: Y0, sz: 0.76 });
  for (let k = 0; k < 6; k++) { const a = (k + 0.5) * PI / 3; m.body.box(0.05, 0.003, 0.4, 0xd8d4cc, { x: Math.sin(a) * 0.55, y: Y0, z: Math.cos(a) * 0.55, ry: a }); }
});
// La couronne sans spécialité : parkings des supporters, boutiques et buvettes, fan-zone (une spécialité prend leurs secteurs)
const enCouronne = f => (m, ep, rng) => { const t = nouveauModele(); t.height = 0; f(t, rng); OUTILS.incruster(m, t, 0, 0, 1, 0, -Y0); }; // (la couronne pose les « d: » à Y0)
const garer = (t, geo, x, z, ry) => OUTILS.incruster(t, { body: geo, height: 0.01 }, x, z, 1, ry, Y0 + 0.003);
OUTILS.decor('stadeParking', enCouronne((t, rng) => {
  B(t, 0.26, 0.003, 0.2, 0x5c5f66);
  for (const r of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = -0.105 + i * 0.035; B(t, 0.002, 0.0015, 0.06, 0xf0ece4, x - 0.0175, r * 0.05, 0.003);
    if (rng() < 0.75) garer(t, OUTILS.taille(OUTILS.auto(VIF[Math.floor(rng() * 6)]), OUTILS.MOB), x, r * 0.05, r > 0 ? 0 : PI);
  }
  for (const s of [-1, 1]) OUTILS.lamp(t, s * 0.08, 0, Y0 + 0.003, 0.07);
}));
OUTILS.decor('stadeBoutiques', enCouronne((t, rng) => { // une galerie de boutiques du club et de buvettes, vitrines et stores des deux côtés
  B(t, 0.26, 0.003, 0.2, 0xd8d4cc);
  for (let i = 0; i < 3; i++) {
    const x = -0.08 + i * 0.08, c = VIF[(i * 2 + 1) % 6];
    B(t, 0.07, 0.05, 0.08, 0xf2eee6, x, 0); B(t, 0.074, 0.006, 0.084, c, x, 0, 0.05);
    for (const s of [-1, 1]) { W(t, 0.055, 0.022, 0.004, x, s * 0.041, 0.008, 0xcfe6f2); t.body.box(0.06, 0.003, 0.025, c, { x, y: Y0 + 0.036, z: s * 0.052, rx: s * 0.35 }); N(t, 0.04, 0.008, 0.003, c, x, s * 0.042, 0.04); }
  }
  for (const s of [-1, 1]) gens(t, 0, s * 0.08, 0.22, 0.03, 8, rng);
}));
OUTILS.decor('stadeFanZone', enCouronne((t, rng) => { // la fan-zone : écran géant, foule, camions-restaurants et parasols
  B(t, 0.26, 0.003, 0.2, 0x8ab05a);
  for (const s of [-1, 1]) C(t, 0.003, 0.09, 0x6a6e78, s * 0.05, 0, 0, 4);
  B(t, 0.11, 0.065, 0.008, 0x1e1e24, 0, 0, 0.05); for (const s of [-1, 1]) N(t, 0.1, 0.056, 0.002, 0x3ad0ff, 0, s * 0.005, 0.054); // l'écran, visible des deux côtés
  for (const s of [-1, 1]) gens(t, 0, s * 0.055, 0.18, 0.06, 18, rng);
  for (const [x, c] of [[-0.11, 0xf2c94c], [0.11, 0xe2607e]]) { B(t, 0.03, 0.03, 0.06, c, x, 0); B(t, 0.034, 0.004, 0.064, 0xf0ece4, x, 0, 0.03); }
  for (const [x, z, k] of [[-0.09, 0.08, 0], [0.09, -0.08, 2], [-0.09, -0.08, 4], [0.09, 0.08, 1]]) { C(t, 0.002, 0.04, 0xe8e4ec, x, z, 0, 4); t.body.cone(0.024, 0.012, 8, VIF[k], { x, y: Y0 + 0.035, z }); }
}));
baseModerne('divertissement', { d: 'parvisStade', p: [['d:stade', 0, 0, 0.6]], R: RD, rs: 1, // (rs : ces décors sont dessinés à la taille d'un secteur)
  r: ['d:stadeParking', 'd:stadeBoutiques', 'd:stadeFanZone', 'd:stadeParking', 'd:stadeBoutiques', 'd:stadeFanZone'] });

// Casino : le palais du jeu à coupole, sa tour-hôtel, la fontaine et les limousines
const casino = (t) => {
  B(t, 0.27, 0.012, 0.2, 0xe8e0d0);
  B(t, 0.22, 0.075, 0.13, 0xf3e6c8, 0, -0.025, 0.012); B(t, 0.23, 0.008, 0.14, 0xd8b04a, 0, -0.025, 0.087);
  t.body.ball(0.05, 0xd8b04a, { x: 0, y: Y0 + 0.085, z: -0.03 }, 1); C(t, 0.004, 0.03, 0xd8b04a, 0, -0.03, 0.13, 4);
  for (const s of [-1, 1]) { C(t, 0.022, 0.1, 0xf3e6c8, s * 0.11, -0.025, 0.012, 10); t.body.cone(0.026, 0.04, 10, 0xd8b04a, { x: s * 0.11, y: Y0 + 0.112, z: -0.025 }); }
  for (let k = 0; k < 6; k++) C(t, 0.005, 0.05, 0xfaf6ec, -0.05 + k * 0.02, 0.05, 0.012, 6); // colonnade
  B(t, 0.13, 0.008, 0.035, 0xb8323a, 0, 0.055, 0.062);
  N(t, 0.15, 0.022, 0.004, 0xff3a5a, 0, 0.043, 0.07); N(t, 0.16, 0.004, 0.005, 0xffd24a, 0, 0.043, 0.093);
  W(t, 0.2, 0.012, 0.132, 0, -0.025, 0.04);
  B(t, 0.03, 0.002, 0.07, 0xb8323a, 0, 0.09, 0.012); // le tapis rouge
  palmier(t, -0.12, 0.08); palmier(t, 0.12, 0.08);
};
const casinoTour = (t) => {
  B(t, 0.18, 0.04, 0.15, 0xe8d8b0); W(t, 0.181, 0.012, 0.151, 0, 0, 0.014);
  B(t, 0.11, 0.34, 0.09, 0xeeeae2, 0, -0.01, 0.04);
  for (let k = 0; k < 10; k++) W(t, 0.112, 0.014, 0.092, 0, -0.01, 0.06 + k * 0.031, 0xb8c8d8);
  for (const s of [-1, 1]) B(t, 0.008, 0.36, 0.094, 0xd8b04a, s * 0.056, -0.01, 0.04);
  B(t, 0.09, 0.03, 0.07, 0xd8b04a, 0, -0.01, 0.38); t.body.cone(0.035, 0.05, 4, 0xd8b04a, { x: 0, y: Y0 + 0.41, z: -0.01, ry: PI / 4 });
  N(t, 0.115, 0.006, 0.095, 0xff3a5a, 0, -0.01, 0.37);
  N(t, 0.014, 0.16, 0.03, 0xffd24a, 0.07, 0.04, 0.12); N(t, 0.016, 0.006, 0.032, 0xff3a5a, 0.07, 0.04, 0.12); N(t, 0.016, 0.006, 0.032, 0xff3a5a, 0.07, 0.04, 0.28);
};
const casinoFontaine = (t, rng) => {
  B(t, 0.26, 0.003, 0.2, 0xe8e0d0);
  C(t, 0.075, 0.016, 0xe8e0d0, 0, -0.02, 0, 16); C(t, 0.066, 0.004, BLEU, 0, -0.02, 0.014, 16);
  C(t, 0.02, 0.03, 0xe8e0d0, 0, -0.02, 0.014, 10); C(t, 0.035, 0.006, 0xe8e0d0, 0, -0.02, 0.04, 12);
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; N(t, 0.003, 0.04 + (k % 2) * 0.02, 0.003, 0xe8f8ff, Math.sin(a) * 0.05, -0.02 + Math.cos(a) * 0.05, 0.016); }
  N(t, 0.004, 0.09, 0.004, 0xe8f8ff, 0, -0.02, 0.046);
  for (const [x, z] of [[-0.11, -0.08], [0.11, -0.08], [-0.11, 0.05], [0.11, 0.05]]) palmier(t, x, z, 0.09 + rng() * 0.03);
  for (const s of [-1, 1]) { t.body.box(0.025, 0.014, 0.1, 0x1e1e24, { x: s * 0.04, y: Y0 + 0.004, z: 0.075, ry: PI / 2 }); t.win.box(0.022, 0.008, 0.06, 0x3a4250, { x: s * 0.04, y: Y0 + 0.014, z: 0.075, ry: PI / 2 }); }
};
// ── Complexe de loisirs (un stade) ──
specialite('divertissement', 'casino', {
  nom: 'Casino', r: ['-', '-', '-'],
  icone: '🎰',
  cout: 5000, entretien: 80, tech: null,
  plus: 'Impôts du quartier +50 %, touristes fortunés et prestige ✨.', moins: 'Insécurité alentour (sécurité 🛡️ −2) : il attire les ennuis.',
  effets: { emplois: 250, attrait: 15, impots: 0.5 },
  voisinage: { prestige: [1, 1], securite: [-2, 1], lumiere: [1, 2] }, // (une sécurité négative : l'insécurité qu'il répand)
  profils: ['tourisme'],
  dessin(m, rng, k) { trois(m, rng, k, RD, [casino, casinoTour, casinoFontaine]); },
});

// Arena : la grande salle ronde à anneau lumineux, la salle de concert, la scène en plein air
const arena = (t) => {
  C(t, 0.125, 0.012, 0xd8d4cc, 0, -0.01, 0, 24);
  C(t, 0.11, 0.07, 0xeef0f4, 0, -0.01, 0.012, 24); t.neon.cyl(0.112, 0.112, 0.014, 24, 0x8a5aff, { y: Y0 + 0.05, z: -0.01 });
  t.body.cone(0.118, 0.035, 24, 0xdfe3ea, { y: Y0 + 0.082, z: -0.01 }); C(t, 0.115, 0.004, 0xb8bcc6, 0, -0.01, 0.08, 24);
  W(t, 0.07, 0.03, 0.02, 0, 0.09, 0.014, 0xbfe8ff);
  B(t, 0.075, 0.042, 0.006, 0x1e1e24, 0, 0.1, 0.05); N(t, 0.068, 0.036, 0.002, 0x3ad0ff, 0, 0.104, 0.053); // l'écran géant
};
const salleConcert = (t) => {
  B(t, 0.2, 0.012, 0.17, 0xd8d4cc);
  B(t, 0.18, 0.1, 0.11, 0x3a3f4a, 0, -0.02, 0.012); t.body.box(0.19, 0.012, 0.13, 0x2a2e36, { x: 0, y: Y0 + 0.12, z: -0.02, rx: -0.18 });
  W(t, 0.15, 0.06, 0.004, 0, 0.037, 0.014, 0xffd8a0);
  N(t, 0.16, 0.012, 0.004, 0xff3a8a, 0, 0.04, 0.085); N(t, 0.004, 0.08, 0.004, 0xff3a8a, -0.088, 0.036, 0.012); N(t, 0.004, 0.08, 0.004, 0xff3a8a, 0.088, 0.036, 0.012);
  B(t, 0.1, 0.006, 0.035, 0x2a2e36, 0, 0.055, 0.06); // la marquise
};
const scene = (t, rng) => {
  B(t, 0.26, 0.003, 0.22, 0x8ab05a);
  B(t, 0.16, 0.03, 0.07, 0x2a2e36, 0, -0.06); // la scène
  for (const s of [-1, 1]) { t.body.truss([s * 0.08, Y0, -0.08], [s * 0.08, Y0 + 0.12, -0.08], 0.012, 0xb8bcc6, 0.0018); B(t, 0.025, 0.06, 0.02, 0x1e1e24, s * 0.1, -0.05, 0.03); }
  t.body.truss([-0.08, Y0 + 0.12, -0.08], [0.08, Y0 + 0.12, -0.08], 0.012, 0xb8bcc6, 0.0018);
  B(t, 0.15, 0.002, 0.004, 0x1e1e24, 0, -0.075, 0.115);
  for (let k = 0; k < 5; k++) N(t, 0.01, 0.008, 0.008, VIF[k], -0.06 + k * 0.03, -0.075, 0.105);
  gens(t, 0, 0.04, 0.2, 0.1, 26, rng);
  for (const s of [-1, 1]) { B(t, 0.03, 0.03, 0.05, s > 0 ? 0xf2c94c : 0xe2607e, s * 0.11, 0.07); B(t, 0.034, 0.004, 0.02, 0xf0ece4, s * 0.11, 0.1, 0.022); } // les camions-restaurants
};
specialite('divertissement', 'arena', {
  nom: 'Arena et salle de concert', r: ['-', '-', '-'],
  icone: '🎤',
  cout: 7000, entretien: 110, tech: 'informatique',
  plus: 'Concerts et e-sport : beaucoup de bonheur et de touristes.', moins: 'Bruit 🔊 jusqu’à 2 cases les soirs de concert, gourmande en électricité ⚡.',
  effets: { emplois: 150, loisir: 10, attrait: 25, conso: { elec: 8 } },
  voisinage: { bruit: [2, 2], trafic: [1, 1], lumiere: [1, 2] },
  profils: ['tourisme'],
  dessin(m, rng, k) { trois(m, rng, k, RD, [arena, salleConcert, scene]); },
});

// Parc d'attractions : grande roue, montagnes russes, tour de chute et carrousel
const grandeRoue = (t) => {
  B(t, 0.2, 0.003, 0.14, 0xd8c8a8);
  const r = 0.12, h = 0.15, zc = -0.02;
  for (const s of [-1, 1]) for (const dz of [-0.025, 0.025]) t.body.seg([s * 0.08, Y0, zc + dz], [0, Y0 + h, zc + dz * 0.4], 0.004, 0xe8e4ec);
  t.parts.push({ id: 'roue', pivot: [0, Y0 + h, zc], axis: 'z', speed: 0.25, geo: geoDe(g => {
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.283, b = (i + 1) / 16 * 6.283, p = [Math.cos(a) * r, Math.sin(a) * r, 0];
      g.seg([0, 0, 0], p, 0.0015, 0xf0ece4); g.seg(p, [Math.cos(b) * r, Math.sin(b) * r, 0], 0.003, 0xd8433a);
      g.box(0.016, 0.016, 0.024, VIF[i % 6], { x: p[0], y: p[1] - 0.014, z: 0 });
    }
    g.cyl(0.01, 0.01, 0.03, 8, 0xf0ece4, { rx: PI / 2, z: 0.015 });
  }) });
  t.neon.cyl(0.003, 0.003, 0.004, 4, 0xffd24a, { y: Y0 + h, z: zc + 0.02 });
  B(t, 0.04, 0.03, 0.03, 0xd8433a, 0, 0.06); B(t, 0.046, 0.006, 0.036, 0xf2c94c, 0, 0.06, 0.03); // la caisse
};
const montagnesRusses = (t) => {
  B(t, 0.24, 0.003, 0.2, 0xd8c8a8);
  const pts = [], n = 28;
  for (let i = 0; i <= n; i++) { const a = i / n * 6.283, y = 0.02 + 0.13 * Math.max(0, Math.sin(a)) ** 3 + 0.045 * Math.max(0, Math.sin(3 * a + 1)); pts.push([Math.cos(a) * 0.11, Y0 + y, Math.sin(a) * 0.075 - 0.01]); }
  t.body.pipe(pts, 0.0045, 0xd8433a);
  pts.forEach(([x, y, z], i) => { if (i % 2 === 0 && y > Y0 + 0.03) t.body.seg([x, Y0, z], [x, y, z], 0.0022, 0x9aa0aa); });
  const boucle = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.283; boucle.push([0.03 + Math.sin(a) * 0.04, Y0 + 0.06 - Math.cos(a) * 0.04, 0.065]); } // le looping
  t.body.pipe(boucle, 0.0045, 0x3a6fd8); t.body.seg([0.03, Y0, 0.065], [0.03, Y0 + 0.02, 0.065], 0.003, 0x9aa0aa);
  const L = pts.length - 1;
  t.parts.push({ id: 'train', geo: geoDe(g => { for (let k = 0; k < 3; k++) g.box(0.012, 0.01, 0.014, 0xf2c94c, { z: -k * 0.016, y: 0.004 }); }), pivot: [0, 0, 0], axis: 'y', speed: 0,
    move: (tm, o) => { const f = (tm * 2.2) % L, i = Math.floor(f), a = pts[i], b = pts[i + 1], u = f - i; return o.makeRotationY(Math.atan2(b[0] - a[0], b[2] - a[2])).setPosition(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); } });
};
const chute = (t, rng) => {
  B(t, 0.24, 0.003, 0.2, 0xd8c8a8);
  C(t, 0.03, 0.01, 0xb8bcc6, -0.05, -0.03, 0, 10); C(t, 0.009, 0.34, 0xe8e4ec, -0.05, -0.03, 0, 8); t.body.cone(0.016, 0.03, 8, 0xd8433a, { x: -0.05, y: Y0 + 0.34, z: -0.03 }); N(t, 0.006, 0.006, 0.006, 0xff3a3a, -0.05, -0.03, 0.37);
  t.parts.push({ id: 'chute', geo: geoDe(g => { g.cyl(0.024, 0.024, 0.012, 10, 0xf2c94c); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; g.box(0.008, 0.008, 0.008, VIF[k % 6], { x: Math.sin(a) * 0.024, y: -0.006, z: Math.cos(a) * 0.024 }); } }), pivot: [0, 0, 0], axis: 'y', speed: 0,
    move: (tm, o) => { const p = (tm * 0.15) % 1, h = p < 0.75 ? p / 0.75 : 1 - ((p - 0.75) / 0.25) ** 2; return o.makeTranslation(-0.05, Y0 + 0.02 + 0.28 * h, -0.03); } });
  C(t, 0.055, 0.01, 0xd8c8a8, 0.06, 0.04, 0, 16); // le carrousel
  t.parts.push({ id: 'carrousel', pivot: [0.06, Y0 + 0.01, 0.04], axis: 'y', speed: 0.7, geo: geoDe(g => {
    g.cyl(0.004, 0.004, 0.07, 6, 0xf2c94c); g.cone(0.058, 0.03, 12, 0xd8433a, { y: 0.07 }); g.cyl(0.058, 0.058, 0.008, 12, 0xf6f4ee, { y: 0.064 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.cyl(0.0015, 0.0015, 0.065, 4, 0xf2c94c, { x: Math.sin(a) * 0.042, z: Math.cos(a) * 0.042 }); g.box(0.008, 0.012, 0.018, [0xf6f4ee, 0x7a5236, 0x2a2a2a][k % 3], { x: Math.sin(a) * 0.042, y: 0.018, z: Math.cos(a) * 0.042, ry: a + PI / 2 }); }
  }) });
  t.neon.cyl(0.06, 0.06, 0.003, 12, 0xffd24a, { x: 0.06, y: Y0 + 0.076, z: 0.04 });
  for (const [x, z, c] of [[0.08, -0.07, 0xe2607e], [-0.09, 0.07, 0x3a6fd8]]) { B(t, 0.03, 0.025, 0.025, 0xf6f4ee, x, z); B(t, 0.036, 0.004, 0.03, c, x, z, 0.025); } // les kiosques
};
specialite('divertissement', 'attractions', {
  nom: 'Parc d’attractions', r: ['-', '-', '-'],
  icone: '🎢',
  cout: 6000, entretien: 140, tech: null,
  plus: 'Le plus grand attrait de la famille, et des emplois.', moins: 'Entretien élevé, cris et embouteillages (bruit 🔊, camions 🚚).',
  effets: { emplois: 300, loisir: 12, attrait: 30, conso: { elec: 5, eau: 3 } },
  voisinage: { bruit: [2, 1], trafic: [2, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { trois(m, rng, k, RD, [grandeRoue, montagnesRusses, chute]); },
});

// ═════════════════════════════════════════════════════════════
//  Tourisme : une plage plus étroite, la promenade le long de la côte, les hôtels en couronne derrière
//  (secteur 0 sur le sable : ce qu'une spécialité met sur la plage ; secteurs 1 et 5 en front de mer ; 2, 3, 4 dans les terres)
// ═════════════════════════════════════════════════════════════
const RT = 0.55;
OUTILS.decor('plageStation', (m, ep, rng) => {
  m.body.box(1.5, 0.006, 0.3, 0xe8d29a, { x: 0, y: Y0 - 0.003, z: 0.45 });
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const x = s * (0.15 + (k >> 1) * 0.12 + (rng() - 0.5) * 0.03), z = 0.37 + (k % 2) * 0.12;
    m.body.cyl(0.003, 0.003, 0.07, 4, 0xe8e4ec, { x, y: Y0, z }); m.body.cone(0.045, 0.022, 8, VIF[(k + (s > 0 ? 2 : 0)) % 4], { x, y: Y0 + 0.06, z }); m.body.box(0.05, 0.006, 0.02, 0xf0ece4, { x: x + 0.035, y: Y0, z: z + 0.03 });
  }
  const t = nouveauModele(); for (const x of [-0.3, -0.12, 0.12, 0.3]) palmier(t, x, 0.09, 0.11); OUTILS.incruster(m, t, 0, 0, 1, 0, 0); // les palmiers de la promenade
  nageurs(m, [[-0.3, 0.71, 0.18, 0.04], [0.3, 0.71, 0.18, 0.04]], 6);
});
baseModerne('tourisme', { d: 'plageStation', p: undefined, r: ['-', 'n:gratteciel', 'n:immeuble', 'n:gratteciel', 'n:immeuble', 'n:gratteciel'], R: RT, rues: false,
  v: [[[-0.8, 0], [0.8, 0]], [[0, 0], [0.42, -0.72]], [[0, 0], [-0.42, -0.72]]] });
/** Les trois secteurs d'une spécialité de la station : sur la plage (le secteur côté mer), ou un bâtiment (façade vers la mer en front de mer). */
function station(m, rng, k, plage, bati) {
  OUTILS.secteurs(k, RT).forEach((s, j) => {
    if (s.z > 0.45) return poser(m, plage, 0, 0, 0, rng);                                                  // (la plage : dessinée en coordonnées de la case)
    poser(m, (t, r) => bati(t, r, j, s), s.x, s.z, s.z > 0.1 ? 0 : s.a + PI, rng, 1.3); // (un peu plus grands : à côté des tours de la station)
  });
}

// Hôtels de luxe : tour à balcons et couronne dorée, ou palace à coupole ; piscine et palmiers ; sur la plage, un club privé et un yacht
const luxe = (t, rng, j) => {
  if (j % 2 === 0) { // la tour
    B(t, 0.15, 0.012, 0.18, 0xf0ece4, 0, -0.01);
    B(t, 0.1, 0.4, 0.08, 0xf6f4ee, 0, -0.04, 0.012);
    for (let k = 0; k < 12; k++) { B(t, 0.108, 0.004, 0.09, 0xe8e4dc, 0, -0.035, 0.03 + k * 0.031); W(t, 0.102, 0.016, 0.082, 0, -0.04, 0.036 + k * 0.031, 0xcfe8f8); }
    B(t, 0.08, 0.02, 0.06, 0xd8b04a, 0, -0.04, 0.412); N(t, 0.104, 0.005, 0.084, 0xffe2a0, 0, -0.04, 0.41);
    bassin(t, 0.06, 0.035, 0, 0.065);
  } else { // le palace
    B(t, 0.22, 0.012, 0.18, 0xf0ece4);
    B(t, 0.2, 0.1, 0.09, 0xf4ead8, 0, -0.035, 0.012); B(t, 0.21, 0.008, 0.1, 0xb8a888, 0, -0.035, 0.112);
    for (let k = 0; k < 3; k++) W(t, 0.202, 0.012, 0.092, 0, -0.035, 0.03 + k * 0.03);
    t.body.ball(0.035, 0x6a8ab8, { x: 0, y: Y0 + 0.115, z: -0.035 }, 1); C(t, 0.003, 0.03, 0xd8b04a, 0, -0.035, 0.14, 4);
    for (const s of [-1, 1]) { B(t, 0.04, 0.12, 0.1, 0xf4ead8, s * 0.09, -0.035, 0.012); t.body.roof(0.044, 0.104, 0.03, 0x6a8ab8, { x: s * 0.09, y: Y0 + 0.132, z: -0.035, ry: PI / 2 }); }
    bassin(t, 0.1, 0.03, 0, 0.055);
  }
  for (const s of [-1, 1]) { palmier(t, s * 0.075, 0.07, 0.09); transat(t, s * 0.04, 0.085); }
};
const luxePlage = (t) => { // le club de plage (cabanes blanches) et le ponton privé, un yacht amarré
  for (let k = 0; k < 4; k++) { const x = -0.06 + k * 0.04; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) C(t, 0.0015, 0.03, 0xf6f4ee, x + a * 0.014, 0.48 + b * 0.014, 0, 4); B(t, 0.034, 0.004, 0.034, 0xf6f4ee, x, 0.48, 0.03); B(t, 0.022, 0.006, 0.026, 0x2f5fa8, x, 0.48, 0.002); }
  ponton(t, 0, 0.53, 0.71); B(t, 0.1, 0.006, 0.03, 0xa88a62, 0, 0.7, -0.004);
  yacht(t, 0.055, 0.665, 0);
};
// ── Station balnéaire ──
specialite('tourisme', 'luxe', {
  nom: 'Hôtels de luxe', r: ['-', '-', '-'],
  icone: '🏨',
  cout: 12000, entretien: 200, tech: 'luxe',
  plus: 'Lits haut de gamme 🛏️, impôts +30 % et prestige ✨ alentour.', moins: 'Très cher, gourmand en eau 💧 et en électricité ⚡.',
  effets: { emplois: 300, hotel: 1500, attrait: 20, impots: 0.3, conso: { eau: 8, elec: 6 } },
  voisinage: { prestige: [2, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { station(m, rng, k, luxePlage, luxe); },
});

// Camping : tentes, caravanes et bloc sanitaire sous les arbres ; sur la plage, kayaks et volley
const camping = (t, rng) => {
  B(t, 0.26, 0.004, 0.22, 0x6aa84a);
  B(t, 0.03, 0.004, 0.22, 0xc8b890, 0.0, 0); // l'allée
  for (let k = 0; k < 4; k++) { const x = -0.09 + (k % 2) * 0.045, z = -0.06 + (k >> 1) * 0.08 + (rng() - 0.5) * 0.02; t.body.roof(0.032, 0.04, 0.026, VIF[(k + 1) % 6], { x, y: Y0, z, ry: PI / 2 }); }
  for (let k = 0; k < 2; k++) { const z = -0.06 + k * 0.08; B(t, 0.03, 0.03, 0.06, 0xf6f4ee, 0.065, z, 0.004); B(t, 0.031, 0.006, 0.061, k ? 0x3a6fd8 : 0xd8433a, 0.065, z, 0.016); W(t, 0.032, 0.008, 0.03, 0.065, z, 0.022, 0xffe2a8); }
  B(t, 0.05, 0.03, 0.03, 0xe8e4dc, 0.0, -0.085); B(t, 0.054, 0.005, 0.034, 0x8a6a4a, 0, -0.085, 0.03); // le bloc sanitaire
  for (const [x, z] of [[-0.11, 0.09], [0.11, 0.09], [-0.11, -0.09], [0.11, -0.095], [0.03, 0.09]]) arbre(t, x, z, 1.1, rng);
};
const campingPlage = (t) => {
  B(t, 0.12, 0.002, 0.06, 0xf0e2b0, 0, 0.42); for (const s of [-1, 1]) C(t, 0.002, 0.04, 0xf6f4ee, s * 0.06, 0.42, 0, 4); B(t, 0.12, 0.012, 0.002, 0xf6f4ee, 0, 0.42, 0.028); // le filet de volley
  for (let k = 0; k < 4; k++) t.body.box(0.012, 0.008, 0.05, VIF[k], { x: -0.06 + k * 0.04, y: Y0 - 0.006, z: 0.67 + (k % 2) * 0.02, ry: 0.3 * (k - 1.5) }); // les kayaks
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) C(t, 0.0015, 0.06, 0xf6f4ee, a * 0.012, 0.535 + b * 0.012, 0, 4); B(t, 0.03, 0.025, 0.03, 0xd8433a, 0, 0.535, 0.06); B(t, 0.036, 0.004, 0.036, 0xf6f4ee, 0, 0.535, 0.085); // le poste de secours
};
specialite('tourisme', 'camping', {
  nom: 'Camping', r: ['-', '-', '-'],
  icone: '⛺',
  cout: 1500, entretien: 20, tech: null,
  plus: 'Beaucoup de lits pour presque rien, sous les arbres 🌳.', moins: 'Clientèle modeste : attrait de la station −15 %, peu d’emplois.',
  effets: { emplois: 60, hotel: 2000 },
  mult: { attrait: 0.85 },
  voisinage: { nature: [1, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { station(m, rng, k, campingPlage, camping); },
});

// Thalasso et spa : bâtiment blanc à verrière turquoise, bassins chauffés qui fument ; sur la plage, la piscine d'eau de mer
const thalasso = (t, rng, j) => {
  B(t, 0.24, 0.01, 0.2, 0xf0ece4);
  B(t, 0.15, 0.06, 0.08, 0xf6f4ee, -0.03, -0.05, 0.01); C(t, 0.04, 0.06, 0xf6f4ee, 0.05, -0.05, 0.01, 16);
  t.body.cyl(0.042, 0.042, 0.03, 16, 0x7fd0d8, { x: 0.05, y: Y0 + 0.07, z: -0.05, sy: 1 }); t.body.ball(0.04, 0x9fe0e8, { x: 0.05, y: Y0 + 0.07, z: -0.05 }, 1);
  W(t, 0.152, 0.018, 0.082, -0.03, -0.05, 0.03, 0xbff0f0); B(t, 0.16, 0.006, 0.09, 0x3fb7a8, -0.03, -0.05, 0.07);
  bassin(t, 0.1, 0.05, -0.04, 0.05, 0x5ad8e0); C(t, 0.025, 0.006, 0xf0ece4, 0.07, 0.05, 0.01, 12); C(t, 0.02, 0.004, 0x9fe8f0, 0.07, 0.05, 0.014, 12);
  t.emitters.push({ x: 0.07, y: Y0 + 0.02, z: 0.05, type: 'steam_q', rate: 0.15 }); // (la vapeur du bain chaud)
  for (const s of [-1, 1]) transat(t, -0.04 + s * 0.03, 0.09, PI / 2);
  palmier(t, 0.11, -0.02, 0.08); palmier(t, -0.115, 0.06, 0.09);
};
const thalassoPlage = (t, rng) => { // la piscine d'eau de mer au bord de l'eau, ses gradins de pierre
  B(t, 0.2, 0.024, 0.12, 0xe8e0d0, 0, 0.61, -0.016); B(t, 0.18, 0.004, 0.1, 0x3fb0d0, 0, 0.61, 0.006);
  for (let k = 0; k < 3; k++) B(t, 0.14, 0.008 + k * 0.006, 0.016, 0xd8d0c0, 0, 0.53 - k * 0.016);
  nageurs(t, [[0, 0.61, 0.07, 0.035]], 3);
};
specialite('tourisme', 'thalasso', {
  nom: 'Thalasso et spa', r: ['-', '-', '-'],
  icone: '🧖',
  cout: 5000, entretien: 90, tech: null,
  plus: 'Attrait, bonheur et santé ⚕️ autour d’elle.', moins: 'Bassins chauffés et soins : beaucoup d’eau 💧 et d’électricité ⚡.',
  effets: { emplois: 200, loisir: 4, attrait: 15, conso: { eau: 10, elec: 5 } },
  voisinage: { sante: [2, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { station(m, rng, k, thalassoPlage, thalasso); },
});

// Port de plaisance : capitainerie, voiliers au sec sur leurs bers, pontons et voiliers amarrés devant les secteurs en front de mer
const marina = (t, rng, j, s) => {
  B(t, 0.24, 0.004, 0.2, 0xd8d4cc);
  B(t, 0.07, 0.05, 0.06, 0xf6f4ee, -0.07, -0.05); B(t, 0.04, 0.03, 0.04, 0xf6f4ee, -0.07, -0.05, 0.05); W(t, 0.042, 0.016, 0.042, -0.07, -0.05, 0.058, 0xbfe8ff); B(t, 0.05, 0.004, 0.05, 0x2f5fa8, -0.07, -0.05, 0.08);
  C(t, 0.0015, 0.13, 0xf6f4ee, -0.11, 0.0, 0, 4); B(t, 0.002, 0.016, 0.026, 0x2f5fa8, -0.11, 0.013, 0.11); // le mât de pavillon
  for (let k = 0; k < 3; k++) { const x = 0.0 + k * 0.045; for (const z of [-0.03, 0.05]) B(t, 0.03, 0.012, 0.004, 0x5a5e66, x, z); voilier(t, x, 0.01, 0, 0.012, 1.25); } // au sec
  B(t, 0.06, 0.04, 0.05, 0xb8bcc6, -0.07, 0.06); // l'atelier de carénage
  if (s.z > 0.1) { ponton(t, 0, 0.13, 0.34); for (const sx of [-1, 1]) voilier(t, sx * 0.034, 0.3, 0, -0.012, 1.15); } // (front de mer : le ponton jusque dans l'eau)
};
const marinaPlage = (t, rng) => { // les pontons du bassin, en peigne, et les voiliers
  ponton(t, 0, 0.5, 0.71, 0.035); B(t, 0.36, 0.006, 0.018, 0xa88a62, 0, 0.665, -0.004);
  for (const z of [0.638, 0.692]) for (const x of [-0.145, -0.062, 0.062, 0.145]) voilier(t, x, z, PI / 2, -0.012, 1.1);
};
specialite('tourisme', 'marina', {
  nom: 'Port de plaisance', r: ['-', '-', '-'],
  icone: '⛵',
  cout: 6000, entretien: 100, tech: null,
  plus: 'Plaisanciers aisés : attrait, impôts +20 % et un peu de transport.', moins: 'Moteurs et carénage : pollution 🏭 et bruit 🔊 sur la côte, qui gênent la plage.',
  effets: { emplois: 150, attrait: 20, transport: 500, impots: 0.2 },
  voisinage: { pollution: [1, 1], bruit: [1, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { station(m, rng, k, marinaPlage, marina); },
});

// ═════════════════════════════════════════════════════════════
//  Parc aquatique : le parc aquatique en miniature au milieu, ses spécialités dans la couronne
// ═════════════════════════════════════════════════════════════
const RP = 0.62;
OUTILS.decor('pelouseParc', (m) => { // une pelouse sous la couronne, une esplanade sous le parc aquatique
  m.body.cyl(0.8, 0.8, 0.003, 6, 0x7fb04e, { y: Y0 }); m.body.cyl(0.46, 0.46, 0.004, 24, 0xd8d4cc, { y: Y0, sz: 0.85 });
});
baseModerne('parc', { d: 'pelouseParc', p: [['d:aquapark', 0, 0.02, 0.62]], r: Array(6).fill(null), R: RP, rues: false, v: [[[0.44, -0.76], [0.2, -0.36]]] });

// Toboggans géants : tour d'escaliers et toboggans en spirale jusqu'au bassin de réception
const toboggans = (t, rng, s) => {
  B(t, 0.24, 0.003, 0.2, 0xf0ece4);
  bassin(t, 0.12, 0.06, 0.02, 0.06);
  const h = 0.24, x0 = -0.07, z0 = -0.05;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) C(t, 0.003, h, 0xe8e4ec, x0 + a * 0.02, z0 + b * 0.02, 0, 4);
  B(t, 0.05, 0.006, 0.05, 0xd8d4cc, x0, z0, h); B(t, 0.05, 0.004, 0.05, 0x3a6fd8, x0, z0, h + 0.04); C(t, 0.002, 0.04, 0xe8e4ec, x0, z0, h, 4);
  for (let k = 1; k < 4; k++) B(t, 0.045, 0.004, 0.045, 0xd8d4cc, x0, z0, h * k / 4);
  const spirale = [], droit = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * 9.5, r = 0.05; spirale.push([x0 + 0.04 + Math.cos(a) * r, Y0 + h - i * (h - 0.02) / 24, z0 + Math.sin(a) * r * 0.9]); }
  for (let i = 0; i <= 12; i++) { const u = i / 12; droit.push([x0 + 0.02 + u * 0.12, Y0 + h * (1 - u) ** 1.6 + 0.012, z0 + 0.02 + u * 0.1 + Math.sin(u * 6) * 0.015]); }
  t.body.pipe(spirale, 0.008, 0xf2c94c); t.body.pipe(droit, 0.008, 0xd8433a);
  nageurs(t, [[0.02, 0.06, 0.05, 0.025]], 3);
};
// la tour et le grand huit aquatique : deux tours reliées par un toboggan, et le bassin à vagues
const tobogganDouble = (t, rng) => {
  B(t, 0.24, 0.003, 0.2, 0xf0ece4);
  bassin(t, 0.18, 0.07, 0, 0.055, 0x5ad0f0); for (let k = 0; k < 3; k++) N(t, 0.17, 0.002, 0.004, 0xe8f8ff, 0, 0.03 + k * 0.022, 0.016);
  for (const [x, h] of [[-0.09, 0.2], [0.09, 0.14]]) { C(t, 0.012, h, 0xe2607e, x, -0.06, 0, 8); B(t, 0.04, 0.006, 0.04, 0xf6f4ee, x, -0.06, h); }
  const pts = []; for (let i = 0; i <= 18; i++) { const u = i / 18; pts.push([-0.09 + u * 0.18, Y0 + 0.2 - u * 0.06 + Math.sin(u * PI) * 0.03, -0.06 - Math.sin(u * PI * 2) * 0.04]); }
  t.body.pipe(pts, 0.008, 0x3a6fd8);
  const bas = []; for (let i = 0; i <= 10; i++) { const u = i / 10; bas.push([0.09 - u * 0.05, Y0 + 0.14 * (1 - u) + 0.012, -0.06 + u * 0.1]); }
  t.body.pipe(bas, 0.008, 0x6bbf59);
  nageurs(t, [[0, 0.055, 0.08, 0.03]], 4);
};
// ── Parc aquatique ──
specialite('parc', 'toboggans', {
  nom: 'Toboggans géants', r: ['-', '-', '-'],
  icone: '🛝',
  cout: 3500, entretien: 60, tech: null,
  plus: 'Sensations : bonheur et attrait en plus.', moins: 'Des cris (bruit 🔊) et beaucoup d’eau 💧 pompée.',
  effets: { emplois: 60, loisir: 6, attrait: 15, conso: { eau: 6, elec: 2 } },
  voisinage: { bruit: [1, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { trois(m, rng, k, RP, [toboggans, tobogganDouble, toboggans]); },
});

// Jardin botanique : grande serre victorienne, parterres de fleurs, jardin japonais à pont rouge
const serre = (t) => {
  B(t, 0.26, 0.003, 0.2, 0x8ab05a);
  t.body.box(0.2, 0.05, 0.08, 0xcfe8ee, { x: 0, y: Y0, z: -0.03 }); t.body.roof(0.2, 0.08, 0.03, 0xbfe0e8, { x: 0, y: Y0 + 0.05, z: -0.03 });
  C(t, 0.05, 0.05, 0xcfe8ee, 0, -0.03, 0, 12); t.body.ball(0.05, 0xbfe0e8, { x: 0, y: Y0 + 0.05, z: -0.03 }, 1); C(t, 0.002, 0.03, 0xf6f4ee, 0, -0.03, 0.1, 4);
  for (let k = 0; k < 9; k++) B(t, 0.003, 0.055, 0.082, 0xf6f4ee, -0.1 + k * 0.025, -0.03); // la charpente blanche
  for (let k = 0; k < 4; k++) t.win.box(0.03, 0.03, 0.005, 0xe8ffd8, { x: -0.075 + k * 0.05, y: Y0 + 0.01, z: 0.011 });
  for (let k = 0; k < 4; k++) B(t, 0.035, 0.008, 0.02, [0xe2504a, 0xf2c94c, 0xb57ae0, 0xf6f4ee][k], -0.075 + k * 0.05, 0.06, 0.003);
};
const parterres = (t, rng) => {
  B(t, 0.26, 0.003, 0.2, 0x7aa84a);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -0.08 + i * 0.08, z = -0.04 + j * 0.08; B(t, 0.06, 0.008, 0.05, 0x4e7a2e, x, z, 0.003); B(t, 0.05, 0.006, 0.04, [0xe2504a, 0xf2c94c, 0xb57ae0, 0xff8a3d, 0xf6f4ee, 0xe2607e][i * 2 + j], x, z, 0.008); }
  C(t, 0.012, 0.03, 0xe8e4dc, 0, 0, 0.003, 8); C(t, 0.02, 0.006, BLEU, 0, 0, 0.003, 12);
  for (const [x, z] of [[-0.12, -0.09], [0.12, -0.09], [-0.12, 0.09], [0.12, 0.09]]) arbre(t, x, z, 1.2, rng);
};
const japonais = (t, rng) => {
  B(t, 0.26, 0.003, 0.2, 0x7aa84a);
  t.body.cyl(0.08, 0.08, 0.004, 16, 0x4aa8c8, { x: 0, y: Y0 + 0.002, z: 0, sz: 0.6 });
  t.body.cyl(0.045, 0.045, 0.014, 16, 0xc8443a, { x: 0.007, y: Y0 - 0.03, z: 0, rz: PI / 2 }); // le pont rouge en arc
  for (const [x, z] of [[-0.1, -0.06], [0.1, 0.06], [-0.07, 0.07]]) t.body.ball(0.016, 0x8a8680, { x, y: Y0 + 0.004, z });
  for (const [x, z] of [[0.1, -0.07], [-0.11, 0.0]]) { C(t, 0.003, 0.03, 0x6a4a3a, x, z, 0, 4); t.body.ball(0.026, 0xe8a0b8, { x, y: Y0 + 0.04, z }, 1); } // cerisiers
  B(t, 0.04, 0.025, 0.035, 0xf0e4d0, 0.05, -0.075); t.body.roof(0.056, 0.048, 0.02, 0x3a3a40, { x: 0.05, y: Y0 + 0.025, z: -0.075 }); // le pavillon de thé
  arbre(t, 0.12, 0.08, 1, rng);
};
specialite('parc', 'botanique', {
  nom: 'Jardin botanique', r: ['-', '-', '-'],
  icone: '🌺',
  cout: 3000, entretien: 40, tech: 'ecologie',
  plus: 'Beaucoup de nature 🌳 (jusqu’à 2 cases) et un peu de recherche 🔬.', moins: 'Paisible mais peu couru : peu d’attrait, et des serres à chauffer ⚡.',
  effets: { emplois: 40, loisir: 3, attrait: 6, recherche: 1, conso: { eau: 3, elec: 3 } },
  voisinage: { nature: [2, 2] },
  profils: ['tourisme'],
  dessin(m, rng, k) { trois(m, rng, k, RP, [serre, parterres, japonais]); },
});

// Zoo et aquarium : l'aquarium à coupole bleue, l'enclos de la savane (girafes, éléphants), le bassin des otaries
const girafe = (t, x, z, ry) => { const o = (a) => ({ x: x + Math.sin(ry) * a, z: z + Math.cos(ry) * a });
  t.body.box(0.012, 0.012, 0.022, 0xe0b050, { x, y: Y0 + 0.018, z, ry }); for (const s of [-1, 1]) t.body.box(0.003, 0.018, 0.003, 0xc89a3a, { x: x + s * 0.004, y: Y0, z, ry });
  t.body.seg([o(0.008).x, Y0 + 0.026, o(0.008).z], [o(0.014).x, Y0 + 0.055, o(0.014).z], 0.0025, 0xe0b050); t.body.box(0.006, 0.006, 0.012, 0xc89a3a, { ...o(0.018), y: Y0 + 0.053, ry }); };
const elephant = (t, x, z, ry) => { t.body.box(0.022, 0.018, 0.032, 0x8a8a90, { x, y: Y0 + 0.008, z, ry }); t.body.box(0.016, 0.016, 0.012, 0x8a8a90, { x: x + Math.sin(ry) * 0.02, y: Y0 + 0.012, z: z + Math.cos(ry) * 0.02, ry }); };
const aquarium = (t) => {
  B(t, 0.24, 0.006, 0.2, 0xe8e4dc);
  B(t, 0.18, 0.05, 0.1, 0x2a6a9a, 0, -0.03, 0.006); t.body.ball(0.065, 0x4ab0e0, { x: 0, y: Y0 + 0.04, z: -0.03, sy: 0.7 }, 1);
  W(t, 0.182, 0.014, 0.102, 0, -0.03, 0.02, 0x7fe0ff); N(t, 0.1, 0.012, 0.003, 0x3ad0ff, 0, 0.022, 0.045);
  for (let k = 0; k < 3; k++) t.body.box(0.016, 0.008, 0.008, [0xff8a3d, 0xf2c94c, 0xe2607e][k], { x: -0.04 + k * 0.04, y: Y0 + 0.11 + (k % 2) * 0.01, z: 0.03, ry: 0.4 }); // l'enseigne : des poissons
  for (let k = 0; k < 3; k++) C(t, 0.002, 0.11, 0xb8bcc6, -0.04 + k * 0.04, 0.03, 0, 4);
  bassin(t, 0.08, 0.03, -0.06, 0.07, 0x3a9ac8); palmier(t, 0.09, 0.07, 0.08);
};
const savane = (t, rng) => {
  B(t, 0.26, 0.004, 0.21, 0xd8b878);
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; C(t, 0.002, 0.02, 0x7a5a3a, Math.sin(a) * 0.12, Math.cos(a) * 0.095, 0, 4); } // la clôture
  t.body.cyl(0.12, 0.12, 0.003, 24, 0x6a4a2a, { y: Y0 + 0.018, sz: 0.79 });
  C(t, 0.003, 0.05, 0x6a4a2a, -0.06, -0.04, 0, 4); t.body.cyl(0.04, 0.035, 0.012, 8, 0x6a8a3a, { x: -0.06, y: Y0 + 0.05, z: -0.04 }); // l'acacia
  t.body.cyl(0.035, 0.035, 0.004, 12, 0x4aa8c8, { x: 0.06, y: Y0 + 0.002, z: -0.03, sz: 0.6 });
  girafe(t, -0.02, 0.02, 0.5); girafe(t, 0.02, -0.05, -0.8); elephant(t, 0.06, 0.04, 2.2); elephant(t, 0.08, 0.0, 1.6);
};
const otaries = (t, rng) => {
  B(t, 0.24, 0.006, 0.2, 0xe8e4dc);
  t.body.cyl(0.09, 0.09, 0.016, 20, 0xc8c0b0, { x: 0, y: Y0, z: -0.01, sz: 0.7 }); t.body.cyl(0.08, 0.08, 0.004, 20, 0x3a9ac8, { x: 0, y: Y0 + 0.014, z: -0.01, sz: 0.62 });
  t.body.ball(0.025, 0x9a948a, { x: 0.03, y: Y0 + 0.01, z: -0.02 });
  for (const [x, z] of [[0.03, -0.035], [-0.04, 0.0], [0.01, 0.02]]) t.body.box(0.008, 0.006, 0.02, 0x3a3430, { x, y: Y0 + 0.016, z, ry: x * 20 });
  for (let k = 0; k < 3; k++) B(t, 0.2, 0.01 + k * 0.008, 0.014, [0x3a6fd8, 0xd8d4cc][k % 2], 0, 0.065 + k * 0.014); // les gradins du spectacle
  gens(t, 0, 0.08, 0.18, 0.03, 12, rng);
};
specialite('parc', 'zoo', {
  nom: 'Zoo et aquarium', r: ['-', '-', '-'],
  icone: '🦒',
  cout: 5000, entretien: 120, tech: null,
  plus: 'Grand attrait, bonheur, et un peu d’éducation 🎓 alentour.', moins: 'Entretien élevé, il faut nourrir les bêtes 🥖, et ça sent 👃.',
  effets: { emplois: 150, loisir: 6, attrait: 20, conso: { alimentation: 3, eau: 3 } },
  voisinage: { education: [1, 1], odeurs: [1, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { trois(m, rng, k, RP, [aquarium, savane, otaries]); },
});

// Golf : fairways, greens à drapeau, bunkers de sable, étang, club-house et voiturettes
const trou = (t, rng, x0, z0, x1, z1) => {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
  t.body.cyl(0.04, 0.04, 0.003, 14, 0xaee84a, { x: (x0 + x1) / 2, y: Y0, z: (z0 + z1) / 2, ry, sz: L / 0.08 + 0.5 });
  t.body.cyl(0.028, 0.028, 0.004, 14, 0xd4f6a4, { x: x1, y: Y0, z: z1 });
  C(t, 0.001, 0.04, 0xf6f4ee, x1, z1, 0, 4); B(t, 0.002, 0.01, 0.014, 0xd8433a, x1, z1 + 0.007, 0.03);
  t.body.cyl(0.016, 0.016, 0.004, 10, 0xf0e0b0, { x: x1 + 0.03, y: Y0, z: z1 - 0.015, sz: 0.6 });
};
const golfTrous = (t, rng) => {
  B(t, 0.26, 0.003, 0.22, 0x4a8434);
  trou(t, rng, -0.09, 0.07, 0.06, -0.05); t.body.cyl(0.03, 0.03, 0.004, 12, 0x4aa8c8, { x: -0.06, y: Y0 + 0.001, z: -0.05, sz: 0.7 });
  for (const [x, z] of [[0.1, 0.07], [-0.11, -0.08], [0.11, -0.09]]) arbre(t, x, z, 1.1, rng);
  t.body.box(0.014, 0.012, 0.02, 0xf6f4ee, { x: -0.02, y: Y0 + 0.004, z: 0.05, ry: 0.6 });
};
const clubHouse = (t, rng) => {
  B(t, 0.26, 0.003, 0.22, 0x4a8434);
  B(t, 0.14, 0.05, 0.08, 0xf4ead8, 0, -0.04); t.body.roof(0.15, 0.09, 0.04, 0x5a6a4a, { x: 0, y: Y0 + 0.05, z: -0.04 });
  W(t, 0.12, 0.016, 0.082, 0, -0.04, 0.018); B(t, 0.1, 0.004, 0.04, 0xd8d0c0, 0, 0.02);
  for (const s of [-1, 1]) { transat(t, s * 0.03, 0.025, PI / 2, 0xf6f4ee); C(t, 0.001, 0.03, 0xf6f4ee, s * 0.075, 0.02, 0, 4); B(t, 0.014, 0.008, 0.002, 0x2a8a4a, s * 0.075 + 0.007, 0.02, 0.024); }
  for (let k = 0; k < 3; k++) t.body.box(0.014, 0.012, 0.02, 0xf6f4ee, { x: -0.06 + k * 0.025, y: Y0 + 0.004, z: 0.075 });
  trou(t, rng, 0.08, 0.09, 0.1, 0.06); arbre(t, -0.11, 0.07, 1.1, rng);
};
const golfEtang = (t, rng) => {
  B(t, 0.26, 0.003, 0.22, 0x4a8434);
  t.body.cyl(0.06, 0.06, 0.004, 16, 0x4aa8c8, { x: 0.03, y: Y0 + 0.001, z: 0.0, sz: 0.65 });
  trou(t, rng, -0.1, -0.06, -0.05, 0.07); trou(t, rng, 0.1, -0.08, 0.09, 0.07);
  for (const [x, z] of [[-0.03, -0.08], [0.0, 0.09]]) arbre(t, x, z, 1.2, rng);
};
specialite('parc', 'golf', {
  nom: 'Golf', r: ['-', '-', '-'],
  icone: '⛳',
  cout: 8000, entretien: 90, tech: 'luxe',
  plus: 'Prestige ✨ et verdure 🌳 alentour, impôts +20 %.', moins: 'Arrosage : beaucoup d’eau 💧 ; peu de joueurs (loisir du parc −30 %).',
  effets: { emplois: 80, attrait: 10, impots: 0.2, conso: { eau: 12 } },
  mult: { loisir: 0.7 },
  voisinage: { prestige: [2, 1], nature: [1, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { trois(m, rng, k, RP, [clubHouse, golfTrous, golfEtang]); },
});

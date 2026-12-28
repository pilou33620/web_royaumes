// Spécialités de la famille « transports » (quartiers modernes : port, aerodrome). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : Base port au niveau 3 : 1 200 emplois, transport 9 000 ; aéroport : 1 500 emplois, transport 18 000, bruit [3, 2].
// La case est un hexagone à pointes sur ±z (côtés plats en x = ±0,71 à l'intérieur du liseré). Les deux quartiers ont un axe :
// la mer devant le port (+z), la piste devant l'aéroport ; on garde donc le milieu pour la base et chaque emplacement prend un flanc
// (emplacement 0 : x < 0, emplacement 1 : x > 0), dessiné en miroir sur x seulement (le miroir x, z de `p` mettrait les navires à terre).
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { vehicleGeo } from '../models.js';

const { Y0, MOB, box, geoDe, taille, anime, incruster, camion, auto, passant, floodlight, lamp, arbre, decor } = OUTILS;
const PI = Math.PI, BLANC = 0xf4f4f0, BETON = 0xc8c6c0, SOMBRE = 0x2a2a30, VERRE = 0x9fd0e8, LUM = 0xfff0c8;
const CC = [0xd8433a, 0x3a6fd8, 0xf2b033, 0x3fa86b, 0xf07a2e, 0xe8e2d8]; // conteneurs
const PAYS = [0xc0392b, 0x2a8a4a, 0xe0b020, 0x3a6fd8, 0xf2f2f2, 0x6a3aa8];
const camionQ = (c) => taille(camion(c), MOB);
const flanc = (k) => (k ? 1 : -1);

// ── Pièces neuves ─────────────────────────────────────────────
/** Un avion de ligne, nez vers +z, roues à y = 0 : L longueur, r rayon du fuselage, env envergure, c / q couleurs du fuselage et de la dérive. */
const avionG = ({ L = 0.42, r = 0.03, env = 0.5, c = 0xf2f2f4, q = 0x2f5fa8, mot = 2, haut = false, bosse = false } = {}) => geoDe(g => {
  const y = r + 0.016, ch = L * 0.15, zw = haut ? L * 0.12 : -L * 0.02, yw = haut ? y + r * 0.95 : y - r * 0.45;
  g.cyl(r, r, L, 10, c, { y, z: -L / 2, rx: PI / 2 });
  g.cone(r, r * 2, 10, c, { y, z: L / 2, rx: PI / 2 }); g.cone(r, r * 3, 10, c, { y, z: -L / 2, rx: -PI / 2 });
  g.box(r * 2.04, r * 0.3, L * 0.78, 0x3a4a5e, { y: y + r * 0.15 });                        // hublots
  g.box(r * 2.04, r * 0.22, L * 0.9, q, { y: y - r * 0.45 });                               // filet de la compagnie
  if (bosse) g.cyl(r * 0.78, r * 0.78, L * 0.3, 8, c, { y: y + r * 0.4, z: L * 0.12, rx: PI / 2 }); // le pont supérieur (747)
  for (const s of [-1, 1]) {
    const a = haut ? 0 : 0.42 * s;
    g.box(env / 2, 0.006, ch, 0xdcdce4, { x: s * env / 4 * Math.cos(a), y: yw, z: zw - env / 4 * Math.sin(Math.abs(a)), ry: a });
    for (const f of mot === 4 ? [0.3, 0.62] : mot === 2 ? [0.36] : []) g.cyl(r * 0.45, r * 0.45, L * 0.13, 8, q, { x: s * f * env / 2 * Math.cos(a), y: yw - r * 0.5, z: zw - f * env / 2 * Math.sin(Math.abs(a)) - L * 0.02, rx: PI / 2 });
    g.box(env * 0.17, 0.005, ch * 0.55, 0xdcdce4, { x: s * env * 0.08, y: y + r * 0.3, z: -L / 2 - r * 1.2, ry: s * 0.3 }); // empennage
    g.box(0.008, 0.012, 0.01, SOMBRE, { x: s * r * 0.9, y: 0, z: -L * 0.05 });              // train principal
  }
  g.box(0.005 + r * 0.1, r * 2.6, ch * 0.75, q, { y: y + r * 0.5, z: -L / 2 - r * 1.3, rx: -0.35 }); // dérive
  g.box(0.006, 0.014, 0.006, SOMBRE, { y: 0, z: L * 0.36 });
  if (haut) { g.box(L * 0.5, 0.004, 0.006, SOMBRE, { y, z: L / 2 + r * 2 }); for (const s of [-1, 1]) g.seg([s * r, y - r * 0.5, zw], [s * env * 0.2, yw, zw], 0.002, 0xdcdce4); } // hélice, haubans
});
/** Un hélicoptère au sol (le rotor à part, il tourne). */
const heliG = (c) => geoDe(g => {
  g.ball(0.024, c, { y: 0.03, sz: 1.5 }); g.box(0.03, 0.012, 0.012, VERRE, { y: 0.036, z: 0.022 });
  g.seg([0, 0.034, -0.02], [0, 0.04, -0.085], 0.004, c); g.box(0.003, 0.022, 0.014, c, { y: 0.034, z: -0.085 });
  for (const s of [-1, 1]) { g.box(0.003, 0.003, 0.06, SOMBRE, { x: s * 0.016, y: 0.002 }); g.seg([s * 0.016, 0.004, 0.012], [s * 0.01, 0.016, 0.012], 0.0015, SOMBRE); }
  g.cyl(0.003, 0.003, 0.016, 4, SOMBRE, { y: 0.05 });
});
const rotor = () => geoDe(g => { g.box(0.12, 0.002, 0.008, SOMBRE); g.box(0.008, 0.002, 0.12, SOMBRE); });
const poser = (m, geo, x, z, s, ry) => incruster(m, { body: geo }, x, z, s, ry);
/** Un portique de quai (bord à quai en z ≈ 0,6) : quatre jambes, flèche au-dessus de l'eau, chariot et palonnier. */
function portique(m, x, c, H = 0.2) {
  const B = m.body, zA = 0.47, zB = 0.57, w = 0.034;
  for (const s of [-1, 1]) {
    for (const z of [zA, zB]) { B.box(0.012, H, 0.012, c, { x: x + s * w, y: Y0, z }); B.box(0.02, 0.01, 0.022, SOMBRE, { x: x + s * w, y: Y0, z }); }
    B.box(0.01, 0.01, zB - zA, c, { x: x + s * w, y: Y0 + H * 0.5, z: (zA + zB) / 2 });
    B.seg([x + s * w, Y0 + H, zB], [x, Y0 + H + 0.07, zB - 0.02], 0.003, c);
  }
  for (const z of [zA, zB]) B.box(2 * w + 0.012, 0.012, 0.012, c, { x, y: Y0 + H - 0.012, z });
  B.box(0.022, 0.012, 0.48, c, { x, y: Y0 + H, z: 0.6 });                                      // flèche (abaissée : on travaille)
  B.box(0.05, 0.034, 0.06, BLANC, { x, y: Y0 + H, z: zA - 0.04 }); m.win.box(0.03, 0.01, 0.062, LUM, { x, y: Y0 + H + 0.014, z: zA - 0.04 });
  for (const z of [0.38, 0.83]) B.seg([x, Y0 + H + 0.07, zB - 0.02], [x, Y0 + H + 0.012, z], 0.0015, SOMBRE);
  B.box(0.03, 0.012, 0.03, SOMBRE, { x, y: Y0 + H - 0.012, z: 0.69 }); B.seg([x, Y0 + H - 0.012, 0.69], [x, Y0 + 0.13, 0.69], 0.0012, SOMBRE);
  B.box(0.05, 0.006, 0.022, 0xf2c94c, { x, y: Y0 + 0.124, z: 0.69 });
  m.neon.box(0.01, 0.01, 0.01, 0xff3b3b, { x, y: Y0 + H + 0.075, z: zB - 0.02 });
}
/** Des conteneurs empilés en rangée le long de x (de x0 à x1), hauteur au hasard jusqu'à n. */
function pile(m, rng, x0, x1, z, n = 3) {
  const p = x0 < x1 ? 0.056 : -0.056;
  for (let x = x0; (x1 - x) * p > 0; x += p) { const h = 1 + Math.floor(rng() * n); for (let k = 0; k < h; k++) m.body.box(0.052, 0.024, 0.026, CC[Math.floor(rng() * CC.length)], { x, y: Y0 + k * 0.025, z }); }
}
/** Un paquebot, proue vers +z, à l'échelle de la case (long de 0,5) : coque, ponts à balcons éclairés, cheminée, piscine, toboggan. */
const PAQUEBOT = (() => {
  const L = 0.5, W = 0.09, win = [];
  const body = geoDe(g => {
    g.box(W, 0.016, L * 0.8, 0x1f2f55, { y: -0.004 }); g.box(W, 0.03, L * 0.8, BLANC, { y: 0.012 });
    g.cyl(W / 2, W / 2, 0.016, 4, 0x1f2f55, { y: -0.004, z: L * 0.4, sz: 2.4 }); g.cyl(W / 2, W / 2, 0.03, 4, BLANC, { y: 0.012, z: L * 0.4, sz: 2.4 }); // étrave
    g.cyl(W / 2, W / 2, 0.016, 10, 0x1f2f55, { y: -0.004, z: -L * 0.4 }); g.cyl(W / 2, W / 2, 0.03, 10, BLANC, { y: 0.012, z: -L * 0.4 });   // poupe ronde
    for (let i = 0; i < 4; i++) g.box(W * (0.92 - i * 0.04), 0.02, L * (0.78 - i * 0.1), i % 2 ? 0xe8eef2 : BLANC, { y: 0.042 + i * 0.02, z: -i * 0.012 });
    g.box(W * 0.96, 0.014, 0.04, BLANC, { y: 0.115, z: L * 0.27 }); g.box(W * 1.1, 0.004, 0.02, BLANC, { y: 0.126, z: L * 0.27 }); // passerelle et ailerons
    g.box(0.034, 0.05, 0.05, BLANC, { y: 0.122, z: -L * 0.24 }); g.box(0.036, 0.016, 0.052, 0x1f5fa8, { y: 0.156, z: -L * 0.24 }); g.box(0.036, 0.006, 0.052, 0xd8433a, { y: 0.172, z: -L * 0.24 });
    g.box(0.04, 0.003, 0.07, 0x48c8e8, { y: 0.122, z: 0.0 });                                   // piscine
    g.pipe([[0.02, 0.17, -0.06], [0.03, 0.15, -0.03], [-0.02, 0.14, -0.02], [-0.03, 0.125, 0.02]], 0.004, 0xf2c94c); g.cyl(0.003, 0.003, 0.05, 4, BLANC, { x: 0.02, y: 0.122, z: -0.06 });
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.box(0.008, 0.008, 0.026, 0xf07a2e, { x: s * W * 0.5, y: 0.046, z: -0.17 + i * 0.05 }); // canots
  });
  const lum = geoDe(g => { for (let i = 0; i < 4; i++) g.box(W * (0.92 - i * 0.04) + 0.002, 0.006, L * (0.78 - i * 0.1) - 0.01, LUM, { y: 0.049 + i * 0.02, z: -i * 0.012 }); g.box(W * 1.002, 0.005, L * 0.78, LUM, { y: 0.026 }); g.box(W * 0.98, 0.005, 0.042, VERRE, { y: 0.119, z: L * 0.27 }); });
  win.push(lum);
  return () => ({ body: body.clone(), win: lum.clone() });
})();
/** Un chalutier, proue vers +z : coque colorée, timonerie à l'avant, mât et tangons, portique arrière orange, filet sur le pont. */
const CHALUTIER = (c) => geoDe(g => {
  const L = 0.12, W = 0.042;
  g.box(W, 0.02, L * 0.7, c, { y: -0.004 }); g.cyl(W / 2, W / 2, 0.02, 4, c, { y: -0.004, z: L * 0.35, sz: 2 }); g.box(W * 1.02, 0.004, L * 0.7, BLANC, { y: 0.014 });
  g.box(W * 0.7, 0.026, 0.032, BLANC, { y: 0.016, z: 0.02 }); g.box(W * 0.72, 0.008, 0.034, 0x2a3442, { y: 0.03, z: 0.02 }); g.box(W * 0.8, 0.004, 0.038, 0xd8433a, { y: 0.042, z: 0.02 });
  g.cyl(0.002, 0.002, 0.08, 4, BLANC, { y: 0.042, z: 0.01 });
  for (const s of [-1, 1]) { g.seg([0, 0.1, 0.01], [s * 0.07, 0.03, -0.005], 0.0016, 0x8a8f99); g.seg([s * 0.017, 0.016, -0.045], [s * 0.017, 0.06, -0.045], 0.002, 0xf07a2e); }
  g.box(0.036, 0.004, 0.004, 0xf07a2e, { y: 0.06, z: -0.045 }); g.box(0.03, 0.01, 0.03, 0x3a6a3a, { y: 0.016, z: -0.022 });
});
/** Un navire en armement (proue vers +z) : coque grise, superstructure encore en blocs au minium, sa grue de bord. */
const ARMEMENT = geoDe(g => {
  g.box(0.06, 0.016, 0.2, 0x3a3f4a, { y: -0.004 }); g.box(0.06, 0.02, 0.2, 0x8a929e, { y: 0.012 }); g.cyl(0.03, 0.03, 0.036, 4, 0x8a929e, { y: -0.004, z: 0.1, sz: 2 });
  g.box(0.05, 0.03, 0.06, BLANC, { y: 0.032, z: -0.05 }); g.box(0.04, 0.022, 0.04, 0xd8803a, { y: 0.062, z: -0.05 }); g.box(0.03, 0.02, 0.03, 0xd8803a, { y: 0.032, z: 0.03 });
  g.cyl(0.003, 0.003, 0.08, 4, 0xf2c94c, { y: 0.032, z: 0.07 }); g.seg([0, 0.11, 0.07], [0, 0.07, -0.02], 0.002, 0xf2c94c);
});
/** Un hangar en demi-cylindre, ouvert vers +z (sa longueur suit z). */
function hangarArc(m, x, z, w, d, c) { m.body.cyl(w / 2, w / 2, d, 12, c, { x, y: Y0, z: z - d / 2, rx: PI / 2, sx: 1, sz: 0.7 }); m.body.box(w * 0.8, w * 0.32, 0.004, 0x5a5e66, { x, y: Y0, z: z + d / 2 + 0.002 }); }
/** Un palmier. */
function palmier(m, x, z) { m.body.cyl(0.003, 0.005, 0.07, 5, 0x8a6a4a, { x, y: Y0, z }); for (let k = 0; k < 6; k++) m.body.box(0.045, 0.003, 0.012, 0x4e9a3a, { x: x + Math.cos(k) * 0.018, y: Y0 + 0.066, z: z - Math.sin(k) * 0.018, ry: k, rz: -0.3 }); }
/** Des mouettes qui tournent au-dessus de (x, z). */
/** Des mâts à fanions, aux couleurs des pays desservis (les drapeaux du kit sont trop grands pour ces pièces). */
const fanions = (m, pts) => pts.forEach(([x, z], i) => { m.body.cyl(0.002, 0.002, 0.07, 4, BLANC, { x, y: Y0, z }); m.body.box(0.004, 0.016, 0.026, PAYS[i % PAYS.length], { x, y: Y0 + 0.052, z: z + 0.013 }); });
const mouettes = (m, x, z, y) => m.parts.push({ id: 'mouettes' + m.parts.length, geo: geoDe(g => { for (let k = 0; k < 4; k++) { const a = k * 1.7, r = 0.05 + k * 0.015; for (const s of [-1, 1]) g.box(0.012, 0.002, 0.004, BLANC, { x: Math.cos(a) * r + s * 0.005, y: k * 0.012, z: Math.sin(a) * r, ry: -a + s * 0.4 }); } }), pivot: [x, y, z], axis: 'y', speed: 0.5 });

// ── Les bases, réorganisées : le milieu pour elles, les flancs pour les spécialités ──
// Port : le terminal en miniature au milieu (quai à z = 0,6), le phare et les bâtiments derrière, sur la rue ; le quai (rails, bittes,
// marquage) sur toute la largeur, posé comme une pièce `d:` pour que ses rues et ses petits bâtiments de remplissage restent derrière.
decor('quaiPort', (m) => {
  const z0 = -0.21, b = (w, h, d, c, x, z, y = 0) => m.body.box(w, h, d, c, { x, y, z: z + z0 }); // (la pièce est posée en z = 0,21 et y = Y0)
  for (const x of [-0.5, 0.5]) { b(0.42, 0.003, 0.2, 0xb8b4ac, x, 0.49); for (const dz of [-0.03, 0.03]) b(0.42, 0.004, 0.004, 0x6a6a70, x, 0.44 + dz, 0.003); } // dalle et rails du quai
  for (let k = 0; k < 14; k++) b(0.05, 0.003, 0.012, k % 2 ? SOMBRE : 0xf2c94c, -0.68 + k * 0.105, 0.585, 0.024); // bord rayé
  for (const x of [-0.62, -0.42, 0.42, 0.62]) m.body.cyl(0.006, 0.007, 0.012, 6, SOMBRE, { x, y: 0.024, z: 0.59 + z0 }); // bittes
});
baseModerne('port', { p: [['d:quaiPort', 0, 0.21, 1], ['m:port', 0, 0.25, 0.42], ['m:usine', -0.42, -0.48, 0.28], ['m:phare', 0, -0.3, 0.24], ['n:immeuble', 0.42, -0.48]] });

// Aéroport : la piste devant (z ≈ 0,3), la voie de circulation, l'aérogare et son parking au milieu, la tour de l'autre côté de la piste ;
// de l'herbe sur les flancs (les spécialités y posent leur tarmac).
const ZT = 0.17; // la voie de circulation, parallèle à la piste
decor('aeroportModerne', (m, ep, rng) => {
  const B = m.body;
  B.hexp(0.82, 0.002, 0x8cb864, { y: Y0 });                                                    // herbe
  box(m, 1.6, 0.005, 0.16, 0x3a3d44, 0, 0.3); for (let k = 0; k < 9; k++) box(m, 0.07, 0.002, 0.01, BLANC, -0.64 + k * 0.16, 0.3, Y0 + 0.005);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) box(m, 0.04, 0.002, 0.012, BLANC, s * 0.74, 0.25 + k * 0.025, Y0 + 0.005); // seuils
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) m.neon.box(0.006, 0.006, 0.006, k % 4 ? 0xfff2c0 : 0x5aff8a, { x: -0.72 + k * 0.18, y: Y0 + 0.006, z: 0.3 + s * 0.085 }); // balisage
  box(m, 1.24, 0.004, 0.04, 0x4a4d54, 0, ZT); for (const s of [-1, 1]) box(m, 0.04, 0.004, 0.08, 0x4a4d54, s * 0.6, ZT + 0.03);
  box(m, 1.24, 0.001, 0.003, 0xf2c94c, 0, ZT, Y0 + 0.004);
  box(m, 0.42, 0.005, 0.32, 0x8e9098, 0, -0.01); box(m, 0.42, 0.005, 0.26, 0x8e9098, 0, -0.58, Y0);      // aire de l'aérogare, parvis
  // l'aérogare : verre et toit blanc, une passerelle vers l'avion au contact
  B.box(0.38, 0.07, 0.11, 0xe8eaee, { x: 0, y: Y0, z: -0.22 }); m.win.box(0.382, 0.03, 0.112, VERRE, { x: 0, y: Y0 + 0.022, z: -0.22 });
  B.box(0.41, 0.012, 0.14, BLANC, { x: 0, y: Y0 + 0.07, z: -0.22 }); B.box(0.1, 0.03, 0.06, 0xe8eaee, { x: 0.1, y: Y0 + 0.082, z: -0.24 });
  m.roofs.push({ x: -0.08, y: Y0 + 0.082, z: -0.22, w: 0.14, d: 0.1, ry: 0, small: true });
  B.box(0.016, 0.016, 0.1, 0xd8d8de, { x: -0.04, y: Y0 + 0.03, z: -0.12 }); B.box(0.01, 0.03, 0.01, 0x8a8f99, { x: -0.04, y: Y0, z: -0.08 });
  poser(m, avionG({ q: 0x2f5fa8 }), -0.02, -0.005, 0.5, PI);
  anime(m, taille(avionG({ q: 0xd8433a }), 0.55), [[-0.78, 0.3], [0.78, 0.3]], 0.12, {}, 0, Y0 + 0.006); // décollages et atterrissages
  anime(m, taille(camion(0xf2c94c), MOB), [[0.15, 0.1], [0.15, -0.12], [0.07, -0.12]], 0.03, {}, 3);
  // la tour de contrôle derrière l'aérogare (elle masquerait tout devant la piste), le radar et la manche à air de l'autre côté
  const [tx, tz] = [-0.15, -0.37];
  B.cyl(0.022, 0.03, 0.28, 8, 0xe8e6e0, { x: tx, y: Y0, z: tz }); m.win.cyl(0.048, 0.038, 0.04, 8, VERRE, { x: tx, y: Y0 + 0.28, z: tz }); B.cyl(0.054, 0.054, 0.01, 8, 0x5a5a62, { x: tx, y: Y0 + 0.32, z: tz });
  B.cyl(0.002, 0.002, 0.05, 4, 0x2a2a2a, { x: tx, y: Y0 + 0.33, z: tz }); m.neon.box(0.008, 0.008, 0.008, 0xff3b3b, { x: tx, y: Y0 + 0.38, z: tz });
  B.box(0.05, 0.02, 0.05, 0xb8bcc6, { x: 0, y: Y0, z: 0.52 }); B.cyl(0.006, 0.008, 0.05, 6, 0xb8bcc6, { x: 0, y: Y0 + 0.02, z: 0.52 });
  m.parts.push({ id: 'radar' + m.parts.length, geo: geoDe(g => { g.box(0.07, 0.022, 0.006, 0xe8e6e0, { z: 0.004 }); g.box(0.01, 0.01, 0.01, 0x8a8f99); }), pivot: [0, Y0 + 0.07, 0.52], axis: 'y', speed: 1.5 });
  B.cyl(0.002, 0.002, 0.06, 4, BLANC, { x: 0.22, y: Y0, z: 0.48 }); B.cone(0.008, 0.035, 6, 0xf07a2e, { x: 0.237, y: Y0 + 0.055, z: 0.48, rz: PI / 2 });
  for (const [x, z] of [[-0.06, -0.52], [-0.06, -0.65]]) OUTILS.parking(m, x, z, Y0 + 0.005, 0, 3);
  for (let k = 0; k < 5; k++) poser(m, auto([0xe0503a, 0x3a6fd8, 0xf2f0ea, 0x2f3446][k % 4]), -0.14 + (k % 3) * 0.08, -0.52 - (k > 2 ? 0.13 : 0), MOB, 0);
  for (const x of [-0.19, 0.19]) lamp(m, x, -0.4, Y0, 0.08);
});
baseModerne('aerodrome', { rues: 'acces', d: 'aeroportModerne', p: [], v: [[[0.13, -0.36], [0.13, -0.88]]] });

// ── Port ──────────────────────────────────────────────────────
specialite('port', 'conteneurs', {
  nom: 'Terminal à conteneurs', icone: '🏗️',
  cout: 9000, entretien: 90, tech: 'automatisation',
  plus: 'Portiques automatisés : prix des contrats +10 % pour toute l’île, et beaucoup de capacité de transport.',
  moins: 'Peu d’emplois (tout est automatisé), gourmand en électricité, et un défilé de camions 🚚 alentour.',
  effets: { emplois: 150, transport: 4000, conso: { elec: 8 } },
  voisinage: { trafic: [2, 1], bruit: [1, 1] },
  bonus: { commerce: 0.1 },
  profils: ['chimie', 'industrie'],
  dessin(m, rng, k) { // un porte-conteneurs à quai, deux portiques automatisés, le parc et ses portiques de gerbage, la file des camions
    const s = flanc(k), X = u => s * u;
    box(m, 0.44, 0.003, 0.42, 0xd2cdc2, X(0.48), 0.15);
    incruster(m, vehicleGeo('cargo'), X(0.47), 0.668, 0.32, s * PI / 2);
    portique(m, X(0.3), 0xe8eef2); portique(m, X(0.41), 0x2ab0b8);
    for (const z of [0.06, 0.12, 0.2, 0.26]) pile(m, rng, X(0.29), X(0.66), z);
    for (const u of [0.38, 0.56]) { // portiques de gerbage, au-dessus des piles
      for (const z of [0.02, 0.3]) for (const d of [-0.02, 0.02]) m.body.box(0.008, 0.11, 0.008, 0xf07a2e, { x: X(u + d), y: Y0, z });
      m.body.box(0.05, 0.012, 0.3, 0xf07a2e, { x: X(u), y: Y0 + 0.11, z: 0.16 }); m.body.box(0.04, 0.02, 0.03, BLANC, { x: X(u), y: Y0 + 0.1, z: 0.12 + (u > 0.5 ? 0.08 : 0) });
    }
    box(m, 0.4, 0.002, 0.03, 0x6a6a70, X(0.47), 0.37); // la voie des cavaliers et des camions, entre le parc et le quai
    for (let i = 0; i < 3; i++) anime(m, camionQ(CC[i]), [[X(0.27), 0.37 + (i % 2 ? 0.008 : -0.008)], [X(0.6), 0.37]], 0.05 + i * 0.012, {}, i * 4);
    for (let i = 0; i < 2; i++) anime(m, geoDe(g => { g.box(0.03, 0.008, 0.06, 0x8a8f99); g.box(0.028, 0.014, 0.05, CC[i + 3], { y: 0.008 }); }), [[X(0.3), 0.43], [X(0.42), 0.43]], 0.03, {}, i * 5); // véhicules autoguidés
    m.body.box(0.12, 0.006, 0.05, BLANC, { x: X(0.5), y: Y0 + 0.05, z: -0.06 }); for (const d of [-0.05, 0.05]) m.body.box(0.006, 0.05, 0.006, 0x8a8f99, { x: X(0.5 + d), y: Y0, z: -0.06 }); // portail d'entrée
    for (let i = 0; i < 4; i++) poser(m, camion(CC[i]), X(0.36 + i * 0.075), -0.1 + (i % 2) * 0.012, MOB, s * PI / 2); // la file d'attente des camions
    for (const u of [0.28, 0.66]) floodlight(m, X(u), 0.33, Y0, 0.24);
  },
});
specialite('port', 'croisieres', {
  nom: 'Terminal de croisières', icone: '🛳️',
  cout: 6000, entretien: 90, tech: null,
  plus: 'Les paquebots amènent des touristes (attrait +20) et 1 500 lits flottants 🏨.',
  moins: 'Les paquebots prennent les quais des cargos (transport −20 %) ; ils boivent de l’eau et laissent des déchets, et les autocars encombrent.',
  effets: { emplois: 200, attrait: 20, hotel: 1500, conso: { eau: 6, dechets: 6 } },
  mult: { transport: 0.8 },
  voisinage: { trafic: [1, 1] },
  profils: ['tourisme'],
  dessin(m, rng, k) { // un paquebot à quai, la gare maritime à toit en vague et sa passerelle, les autocars et les palmiers
    const s = flanc(k), X = u => s * u;
    incruster(m, PAQUEBOT(), X(0.47), 0.672, 1, s * PI / 2);
    box(m, 0.26, 0.003, 0.2, 0xe8dcc8, X(0.38), 0.47);
    m.body.box(0.18, 0.045, 0.1, BLANC, { x: X(0.36), y: Y0, z: 0.47 }); m.win.box(0.182, 0.02, 0.102, VERRE, { x: X(0.36), y: Y0 + 0.012, z: 0.47 });
    m.body.cyl(0.06, 0.06, 0.2, 14, 0xf0f4f8, { x: X(0.46), y: Y0 + 0.045, z: 0.47, rz: s * PI / 2, sx: 0.45 }); // toit en vague
    m.body.box(0.014, 0.012, 0.09, 0xd8d8de, { x: X(0.33), y: Y0 + 0.05, z: 0.58 }); m.body.box(0.006, 0.05, 0.006, 0x8a8f99, { x: X(0.33), y: Y0, z: 0.56 }); // passerelle d'embarquement
    fanions(m, [[X(0.27), 0.38], [X(0.31), 0.375], [X(0.35), 0.37]]);
    for (const u of [0.48, 0.55]) palmier(m, X(u), 0.36);
    box(m, 0.3, 0.003, 0.18, 0x6a6c72, X(0.5), 0.12); // parking des autocars
    for (let i = 0; i < 4; i++) { const x = X(0.4 + i * 0.065); m.body.box(0.03, 0.03, 0.1, i % 2 ? 0xf2f2f4 : 0x3a6fd8, { x, y: Y0 + 0.004, z: 0.12 }); m.body.box(0.031, 0.01, 0.09, 0x2a3442, { x, y: Y0 + 0.022, z: 0.12 }); }
    for (let i = 0; i < 6; i++) anime(m, taille(passant([0xd8433a, 0xf2c94c, 0x3a6fd8, BLANC][i % 4]), MOB), [[X(0.42 + (i % 3) * 0.06), 0.2], [X(0.36), 0.41]], 0.02 + i * 0.004, {}, i * 3);
    for (const u of [0.3, 0.64]) palmier(m, X(u), 0.02);
    anime(m, taille(auto(0xf2c94c), MOB), [[X(0.27), 0.27], [X(0.62), 0.27]], 0.05, {}, 2); // taxis
  },
});
specialite('port', 'peche', {
  nom: 'Port de pêche', icone: '🐟',
  cout: 2500, entretien: 40, tech: null,
  plus: 'La criée et la conserverie : alimentation 🥖 (+10 par mois) et des emplois, pour pas cher.',
  moins: 'Odeurs de poisson autour : les logements, les commerces et les touristes voisins les sentent.',
  effets: { emplois: 300, prod: { alimentation: 10 }, conso: { elec: 3, eau: 2 } },
  voisinage: { odeurs: [2, 1] },
  profils: ['vin'],
  dessin(m, rng, k) { // les chalutiers à quai, la criée et ses caisses, les filets qui sèchent, la conserverie, les mouettes
    const s = flanc(k), X = u => s * u;
    [0xd8433a, 0x3a6fd8, 0x3fa86b, 0xf2c94c, 0xd8433a].forEach((c, i) => poser(m, CHALUTIER(c), X(0.3 + i * 0.075), 0.668 + (i % 2) * 0.006, 1, (rng() - 0.5) * 0.12));
    mouettes(m, X(0.45), 0.6, Y0 + 0.16);
    m.body.box(0.18, 0.04, 0.09, BLANC, { x: X(0.37), y: Y0, z: 0.47 }); m.body.roof(0.2, 0.11, 0.035, 0x2f6fb0, { x: X(0.37), y: Y0 + 0.04, z: 0.47 }); // la criée
    m.win.box(0.15, 0.012, 0.092, LUM, { x: X(0.37), y: Y0 + 0.016, z: 0.47 });
    for (let i = 0; i < 8; i++) m.body.box(0.018, 0.01, 0.014, i % 3 ? 0x3a8ad8 : 0xf07a2e, { x: X(0.3 + (i % 4) * 0.022), y: Y0 + (i > 3 ? 0.01 : 0), z: 0.55 }); // caisses de poisson
    for (let i = 0; i < 3; i++) { const z = 0.3 + i * 0.05; for (const d of [-0.05, 0.05]) m.body.box(0.004, 0.03, 0.004, 0x8a6a4a, { x: X(0.56 + d), y: Y0, z }); m.body.box(0.1, 0.022, 0.004, i % 2 ? 0x3a6a3a : 0xc8603a, { x: X(0.56), y: Y0 + 0.008, z }); } // filets
    m.body.box(0.2, 0.06, 0.1, 0xe8eef2, { x: X(0.4), y: Y0, z: 0.1 }); m.body.box(0.202, 0.012, 0.102, 0x2f6fb0, { x: X(0.4), y: Y0 + 0.04, z: 0.1 }); // conserverie
    m.win.box(0.16, 0.01, 0.102, LUM, { x: X(0.4), y: Y0 + 0.02, z: 0.1 }); m.body.cyl(0.01, 0.012, 0.12, 6, 0xb8bcc6, { x: X(0.48), y: Y0, z: 0.06 });
    m.emitters.push({ x: X(0.48), y: Y0 + 0.13, z: 0.06, type: 'steam_q', rate: 1.2 });
    for (let i = 0; i < 2; i++) poser(m, camion(BLANC), X(0.56 + i * 0.07), 0.1, MOB, 0);
    anime(m, camionQ(BLANC), [[X(0.27), 0.24], [X(0.64), 0.24]], 0.05, {}, 6);
  },
});
specialite('port', 'chantier', {
  nom: 'Chantier naval', icone: '⚓',
  cout: 5000, entretien: 80, tech: null,
  plus: 'Beaucoup d’emplois (+700) et des biens 📦 (+8 par mois).',
  moins: 'Tôles et rivets : bruit jusqu’à 2 cases, un peu de pollution, et il lui faut de la chimie ⚗️ (peintures).',
  effets: { emplois: 700, prod: { biens: 8 }, besoin: { chimie: 2 }, conso: { elec: 10, eau: 4 } },
  voisinage: { bruit: [2, 2], pollution: [1, 1] },
  profils: ['industrie'],
  dessin(m, rng, k) { // la cale sèche et sa coque en construction, le portique géant rouge et blanc, la halle d'assemblage, un navire en armement
    const s = flanc(k), X = u => s * u, B = m.body, uc = 0.42;
    box(m, 0.13, 0.002, 0.46, 0x34373e, X(uc), 0.37); for (const d of [-0.072, 0.072]) box(m, 0.016, 0.016, 0.46, BETON, X(uc + d), 0.37); // la cale
    box(m, 0.16, 0.03, 0.02, 0x8a4a3a, X(uc), 0.605, Y0 - 0.004);                                 // bateau-porte
    for (let i = 0; i < 6; i++) box(m, 0.03, 0.01, 0.012, 0x6a6a70, X(uc), 0.22 + i * 0.05);       // tins
    B.box(0.08, 0.026, 0.26, 0xb8323a, { x: X(uc), y: Y0 + 0.01, z: 0.36 }); B.box(0.08, 0.026, 0.26, 0x9aa4b0, { x: X(uc), y: Y0 + 0.036, z: 0.36 }); // la coque
    B.cyl(0.04, 0.04, 0.052, 4, 0x9aa4b0, { x: X(uc), y: Y0 + 0.01, z: 0.49, sz: 2 });
    B.box(0.06, 0.04, 0.06, 0xd8803a, { x: X(uc), y: Y0 + 0.062, z: 0.27 });                     // un bloc posé, encore au minium
    for (let i = 0; i < 5; i++) for (const d of [-0.05, 0.05]) B.box(0.002, 0.075, 0.002, 0xd8c8a0, { x: X(uc + d), y: Y0, z: 0.25 + i * 0.055 }); // échafaudages
    for (let i = 0; i < 4; i++) m.neon.box(0.006, 0.006, 0.006, 0xffd27a, { x: X(uc + (i % 2 ? 0.04 : -0.04)), y: Y0 + 0.03 + i * 0.008, z: 0.3 + i * 0.05 }); // soudures
    for (const d of [-0.11, 0.11]) { box(m, 0.006, 0.002, 0.5, 0x5a5a62, X(uc + d), 0.35); for (const z of [0.25, 0.35]) B.seg([X(uc + d), Y0, z], [X(uc + d), Y0 + 0.26, 0.3], 0.006, BLANC); } // portique géant
    B.box(0.26, 0.036, 0.034, 0xd8433a, { x: X(uc), y: Y0 + 0.25, z: 0.3 }); for (let i = 0; i < 4; i++) B.box(0.02, 0.037, 0.035, BLANC, { x: X(uc - 0.09 + i * 0.06), y: Y0 + 0.25, z: 0.3 });
    B.box(0.03, 0.02, 0.04, 0x3a3a3a, { x: X(uc + 0.04), y: Y0 + 0.23, z: 0.3 }); B.seg([X(uc + 0.04), Y0 + 0.23, 0.3], [X(uc + 0.04), Y0 + 0.12, 0.3], 0.0015, SOMBRE);
    B.box(0.05, 0.03, 0.05, 0x6a7280, { x: X(uc + 0.04), y: Y0 + 0.09, z: 0.3 });              // un bloc qu'on descend
    m.neon.box(0.01, 0.01, 0.01, 0xff3b3b, { x: X(uc), y: Y0 + 0.29, z: 0.3 });
    B.box(0.3, 0.11, 0.15, 0x7a8a9a, { x: X(0.46), y: Y0, z: -0.02 }); B.roof(0.31, 0.16, 0.04, 0x4f5560, { x: X(0.46), y: Y0 + 0.11, z: -0.02 }); // halle d'assemblage
    B.box(0.12, 0.09, 0.004, 0xb8bcc6, { x: X(uc), y: Y0, z: 0.054 }); m.win.box(0.3, 0.012, 0.152, LUM, { x: X(0.46), y: Y0 + 0.08, z: -0.02 });
    m.emitters.push({ x: X(0.56), y: Y0 + 0.16, z: -0.02, type: 'smoke_q', rate: 1 });
    for (let i = 0; i < 3; i++) B.box(0.05, 0.03, 0.05, [0xd8803a, 0x6a7280, 0xb8323a][i], { x: X(0.6), y: Y0 + (i === 2 ? 0.03 : 0), z: 0.18 + (i % 2) * 0.06 }); // blocs en attente
    poser(m, ARMEMENT, X(0.6), 0.668, 1, s * PI / 2);                                              // un navire en armement
  },
});

// ── Aéroport ──────────────────────────────────────────────────
// Chaque flanc : x de ±0,22 à ±0,7, z de −0,5 à 0,14 (la voie de circulation est en z = 0,17) ; les avions ont le nez vers l'aérogare.
const tarmac = (m, X, z0 = -0.2, z1 = 0.15) => box(m, 0.48, 0.006, z1 - z0, 0x8e9098, X(0.46), (z0 + z1) / 2);
specialite('aerodrome', 'fret', {
  nom: 'Fret aérien', icone: '📦',
  cout: 7000, entretien: 120, tech: null,
  plus: 'Électronique et produits frais par avion : prix des contrats +5 % et transport +3 000.',
  moins: 'Vols de nuit : le bruit porte jusqu’à 3 cases ; des camions autour de la gare de fret.',
  effets: { emplois: 300, transport: 3000, conso: { elec: 8 } },
  voisinage: { bruit: [1, 3], trafic: [2, 1] },
  bonus: { commerce: 0.05 },
  profils: ['electronique'],
  dessin(m, rng, k) { // un gros-porteur cargo à quatre réacteurs, la gare de fret et ses quais à camions, les conteneurs aériens sur leurs chariots
    const s = flanc(k), X = u => s * u, B = m.body;
    tarmac(m, X, -0.28, 0.15);
    poser(m, avionG({ L: 0.46, r: 0.034, env: 0.52, c: 0xf2f2f4, q: 0x8a4a2a, mot: 4, bosse: true }), X(0.46), -0.06, 0.6, PI);
    B.box(0.036, 0.03, 0.03, 0xf2c94c, { x: X(0.46), y: Y0, z: -0.262 });                        // chargeur
    for (let i = 0; i < 4; i++) B.box(0.026, 0.024, 0.026, 0xb8bcc6, { x: X(0.28), y: Y0 + 0.008, z: -0.1 + i * 0.04 }); // conteneurs aériens
    anime(m, geoDe(g => { g.box(0.02, 0.014, 0.024, 0xf2c94c); for (let i = 1; i < 3; i++) { g.box(0.024, 0.006, 0.026, 0x5a5a62, { z: -i * 0.034 }); g.box(0.022, 0.02, 0.024, 0xb8bcc6, { y: 0.006, z: -i * 0.034 }); } }), [[X(0.25), 0.1], [X(0.25), -0.25], [X(0.4), -0.25]], 0.03, {}, 1);
    B.box(0.36, 0.09, 0.16, 0x5a6a80, { x: X(0.46), y: Y0, z: -0.36 }); B.box(0.362, 0.014, 0.162, 0xf2c94c, { x: X(0.46), y: Y0 + 0.07, z: -0.36 }); // la gare de fret
    B.box(0.37, 0.008, 0.17, 0x8a9098, { x: X(0.46), y: Y0 + 0.09, z: -0.36 });
    for (let i = 0; i < 4; i++) B.box(0.05, 0.05, 0.004, 0xb8bcc6, { x: X(0.33 + i * 0.087), y: Y0, z: -0.279 });
    for (let i = 0; i < 3; i++) poser(m, camion([0xf2f0ea, 0xd8433a, 0x3a6fd8][i]), X(0.34 + i * 0.08), -0.475, MOB, PI); // à quai, côté ville
    anime(m, camionQ(0xf2f0ea), [[X(0.25), -0.6], [X(0.25), -0.53], [X(0.46), -0.53]], 0.04, {}, 7);
    for (const u of [0.24, 0.68]) floodlight(m, X(u), 0.12, Y0, 0.24);                         // on charge la nuit
  },
});
specialite('aerodrome', 'lowcost', {
  nom: 'Compagnie à bas coût', icone: '🧳',
  cout: 4000, entretien: 60, tech: null,
  plus: 'Des touristes en masse : attrait touristique de toute l’île +15 %.',
  moins: 'Des rotations sans arrêt : encore plus de bruit, jusqu’à 2 cases, et des voitures.',
  effets: { emplois: 150, attrait: 10 },
  voisinage: { bruit: [2, 2], trafic: [1, 1] },
  bonus: { tourisme: 0.15 },
  profils: ['tourisme'],
  dessin(m, rng, k) { // deux moyen-courriers orange, des escaliers roulants, la file des passagers à pied sur le tarmac, un terminal-hangar
    const s = flanc(k), X = u => s * u, B = m.body, OR = 0xf07a2e;
    tarmac(m, X, -0.22, 0.1);
    for (const [u, z] of [[0.33, -0.04], [0.57, -0.02]]) {
      poser(m, avionG({ L: 0.4, r: 0.028, env: 0.44, c: 0xf4f4f4, q: OR }), X(u), z, 0.5, PI);
      for (const dz of [0.085, -0.075]) { B.box(0.016, 0.03, 0.03, BLANC, { x: X(u) - s * 0.03, y: Y0, z: z - dz }); B.box(0.017, 0.006, 0.03, OR, { x: X(u) - s * 0.03, y: Y0 + 0.03, z: z - dz }); } // escaliers
    }
    for (let i = 0; i < 8; i++) anime(m, taille(passant([0xd8433a, 0x3a6fd8, 0xf2c94c, 0x3fa86b][i % 4]), MOB), [[X(0.42), -0.28], [X(0.36), -0.15], [X(0.3), -0.125]], 0.025, {}, i * 2.5);
    B.box(0.34, 0.06, 0.12, BLANC, { x: X(0.46), y: Y0, z: -0.36 }); B.box(0.342, 0.016, 0.122, OR, { x: X(0.46), y: Y0 + 0.04, z: -0.36 }); // le terminal
    B.box(0.35, 0.006, 0.13, 0xd8d8de, { x: X(0.46), y: Y0 + 0.06, z: -0.36 }); m.win.box(0.3, 0.014, 0.122, LUM, { x: X(0.46), y: Y0 + 0.015, z: -0.36 });
    m.neon.box(0.12, 0.02, 0.004, OR, { x: X(0.46), y: Y0 + 0.07, z: -0.296 });
    anime(m, geoDe(g => { g.box(0.034, 0.03, 0.09, OR, { y: 0.004 }); g.box(0.035, 0.01, 0.08, 0x2a3442, { y: 0.02 }); }), [[X(0.62), -0.24], [X(0.62), -0.1], [X(0.48), -0.12]], 0.03, {}, 4); // navette
  },
});
specialite('aerodrome', 'hub', {
  nom: 'Hub international', icone: '🌐',
  cout: 15000, entretien: 250, tech: 'informatique',
  plus: 'Des long-courriers vers le monde entier : transport doublé, prestige alentour, prix des contrats et tourisme +5 %.',
  moins: 'Très cher à bâtir et à entretenir, gourmand en électricité, et encore du bruit.',
  effets: { emplois: 600, transport: 6000, attrait: 15, conso: { elec: 15, eau: 5 } },
  voisinage: { prestige: [2, 2], bruit: [1, 2] },
  bonus: { commerce: 0.05, tourisme: 0.05 },
  profils: ['savoir', 'electronique'],
  dessin(m, rng, k) { // un gros-porteur à la passerelle, l'aérogare de verre à toit en vague et sa jetée, les drapeaux des pays desservis
    const s = flanc(k), X = u => s * u, B = m.body;
    tarmac(m, X, -0.22, 0.1);
    poser(m, avionG({ L: 0.48, r: 0.036, env: 0.56, c: 0xf6f6f8, q: 0x1f3a6a }), X(0.48), -0.08, 0.6, PI);
    B.box(0.38, 0.08, 0.15, 0xdfe8f0, { x: X(0.46), y: Y0, z: -0.37 }); m.win.box(0.382, 0.05, 0.152, VERRE, { x: X(0.46), y: Y0 + 0.02, z: -0.37 });
    B.cyl(0.09, 0.09, 0.42, 16, BLANC, { x: X(0.25), y: Y0 + 0.08, z: -0.37, rz: -s * PI / 2, sx: 0.4 }); // toit en vague
    B.box(0.06, 0.05, 0.22, 0xdfe8f0, { x: X(0.29), y: Y0, z: -0.2 }); m.win.box(0.062, 0.03, 0.222, VERRE, { x: X(0.29), y: Y0 + 0.012, z: -0.2 }); // la jetée
    B.box(0.11, 0.016, 0.018, 0xd8d8de, { x: X(0.37), y: Y0 + 0.032, z: -0.21 }); B.box(0.01, 0.032, 0.01, 0x8a8f99, { x: X(0.4), y: Y0, z: -0.21 }); // passerelle
    fanions(m, [0, 1, 2, 3, 4, 5].map(i => [X(0.28 + i * 0.045), -0.48 + i * 0.012]));
    m.neon.box(0.2, 0.012, 0.004, 0x5ab8ff, { x: X(0.46), y: Y0 + 0.084, z: -0.294 });
    anime(m, taille(avionG({ L: 0.4, r: 0.028, env: 0.46, q: 0x2a8a4a }), 0.5), [[X(0.68), ZT], [X(0.26), ZT]], 0.04, {}, 9, Y0 + 0.004); // un autre qui roule vers la piste
  },
});
specialite('aerodrome', 'aeroclub', {
  nom: 'Aéroclub et hélistation', icone: '🚁',
  cout: 2000, entretien: 30, tech: null,
  plus: 'Baptêmes de l’air (loisirs, un peu de tourisme) et l’hélicoptère des secours : sécurité à 2 cases.',
  moins: 'Les petits avions prennent des créneaux aux lignes : transport −15 %.',
  effets: { emplois: 40, loisir: 3, attrait: 4 },
  mult: { transport: 0.85 },
  voisinage: { securite: [1, 2] },
  profils: ['savoir'],
  dessin(m, rng, k) { // des avions de tourisme devant leurs hangars, le club-house, l'hélistation et son hélicoptère, un avion qui tourne au-dessus
    const s = flanc(k), X = u => s * u, B = m.body;
    for (const [u, c] of [[0.38, 0xb8bcc6], [0.56, 0xd8d8de]]) hangarArc(m, X(u), -0.33, 0.13, 0.16, c);
    [[0.3, -0.12, 0xd8433a], [0.42, -0.1, 0x3a6fd8], [0.54, -0.12, 0xf2c94c], [0.64, -0.06, BLANC]].forEach(([u, z, c], i) =>
      poser(m, avionG({ L: 0.3, r: 0.022, env: 0.4, c: BLANC, q: c, mot: 0, haut: true }), X(u), z, 0.28, PI + (i - 1.5) * 0.2));
    box(m, 0.11, 0.004, 0.11, 0x4a4d54, X(0.33), 0.03); box(m, 0.08, 0.001, 0.08, 0xf2c94c, X(0.33), 0.03, Y0 + 0.004); box(m, 0.07, 0.0012, 0.07, 0x4a4d54, X(0.33), 0.03, Y0 + 0.0042); // hélistation
    for (const [w, d, dx] of [[0.008, 0.04, -0.012], [0.008, 0.04, 0.012], [0.024, 0.008, 0]]) box(m, w, 0.0015, d, BLANC, X(0.33) + dx, 0.03, Y0 + 0.0052);
    poser(m, heliG(0xd8433a), X(0.33), 0.03, 1, s * PI / 2);
    m.parts.push({ id: 'rotor' + m.parts.length, geo: rotor(), pivot: [X(0.33), Y0 + 0.067, 0.03], axis: 'y', speed: 7 });
    B.box(0.1, 0.04, 0.07, BLANC, { x: X(0.56), y: Y0, z: 0.0 }); B.roof(0.11, 0.08, 0.03, 0xb5523a, { x: X(0.56), y: Y0 + 0.04, z: 0.0 }); // club-house
    m.win.box(0.08, 0.012, 0.072, LUM, { x: X(0.56), y: Y0 + 0.014, z: 0.0 });
    B.cyl(0.002, 0.002, 0.06, 4, BLANC, { x: X(0.66), y: Y0, z: -0.2 }); B.cone(0.007, 0.03, 6, 0xf07a2e, { x: X(0.66) + 0.015, y: Y0 + 0.055, z: -0.2, rz: PI / 2 }); // manche à air
    const pts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; pts.push([X(0.46) + Math.cos(a) * 0.16, -0.15 + Math.sin(a) * 0.12]); }
    anime(m, taille(avionG({ L: 0.3, r: 0.022, env: 0.4, q: 0xd8433a, mot: 0, haut: true }), 0.28), pts, 0.05, { loop: true }, 0, Y0 + 0.32);
    for (const u of [0.26, 0.68]) arbre(m, X(u), -0.42, 'moderne', rng, 1.2);
  },
});

// ─────────────────────────────────────────────────────────────────────────────
//  villes_lieux.js — Ce dont les 13 centres-villes sont faits :
//    • STYLES : les immeubles de chaque région (haussmannien, brique rose, colombages, Volvic…)
//    • LIEUX  : les monuments et les tours propres à chaque ville
//  Chaque dessin reçoit T, le repère local de makeLocal (façade vers +z, sol en y = 0).
// ─────────────────────────────────────────────────────────────────────────────

const PI = Math.PI, BLANC = 0xf4f1ea, ARDOISE = 0x56606c, ZINC = 0x8a96a2, OR = 0xe2b84a, TUILE = 0xc8683f, VERT = 0x72a84a;
const VITRE = 0xa4c2d8, SOMBRE = 0x3c4250, PIERRE = 0xe9ddc2;

// ── Les morceaux communs ─────────────────────────────────────────────────────
/** Toit à deux pentes, faîte parallèle à la façade (débord léger). */
const toit = (T, w, d, y, h, col, x = 0, z = 0) => T.gable(d + 0.01, h, w + 0.006, col, { x, y, z, ry: PI / 2 });
/** Toit à quatre pentes. */
const croupe = (T, w, d, y, h, col, x = 0, z = 0, k = 0.45) => T.tronc(w + 0.01, h, d + 0.01, w * k, d * 0.12, col, { x, y, z });
const fen = (T, w, h, d, c, r, y = 0, col = VITRE, x = 0, z = 0) => T.windows(w, h, d, c, r, { x, y, z, frontOnly: true }, col, 'winWarm');
const fen4 = (T, w, h, d, c, r, y = 0, col = VITRE, x = 0, z = 0) => T.windows(w, h, d, c, r, { x, y, z }, col, 'winWarm');
const cheminee = (T, x, y, z, col = 0xa85a44) => T.box(0.009, 0.022, 0.009, col, { x, y, z });
const porte = (T, d, col = 0x6b4630, x = 0) => T.box(0.012, 0.022, 0.004, col, { x, z: d / 2 + 0.001 });
/** Une coupole sur tambour, avec son lanternon. */
const coupole = (T, x, y, z, r, tambour, dome, h = r * 0.7) => {
  T.cyl(r * 0.96, r, h, 14, tambour, { x, y, z }); T.ball(r, dome, { x, y: y + h, z, sy: 1.1, detail: 2 });
  T.cyl(r * 0.2, r * 0.24, r * 0.34, 8, tambour, { x, y: y + h + r * 1.02, z }); T.cone(r * 0.24, r * 0.36, 8, dome, { x, y: y + h + r * 1.34, z });
};
/** Une tour de verre : fût, bandeaux allumés la nuit, arêtes ; rend la hauteur du toit. */
const verre = (T, w, d, h, { col = 0x6f9cc0, dalle = 0xeef2f6, x = 0, z = 0, ry = 0, y = 0, pas = 0.042, aretes = true } = {}) => {
  T.box(w, h, d, col, { x, y, z, ry });
  for (let f = pas; f < h - 0.012; f += pas) { T.box(w + 0.004, 0.011, d + 0.004, VITRE, { x, y: y + f, z, ry }, 'winWarm'); T.box(w + 0.007, 0.005, d + 0.007, dalle, { x, y: y + f + 0.011, z, ry }); }
  if (aretes) { const c = Math.cos(ry), s = Math.sin(ry); for (const a of [-1, 1]) for (const e of [-1, 1]) T.box(0.008, h, 0.008, dalle, { x: x + (a * w * c + e * d * s) / 2, y, z: z + (-a * w * s + e * d * c) / 2, ry }); }
  T.box(w + 0.008, 0.008, d + 0.008, dalle, { x, y: y + h, z, ry });
  return y + h + 0.008;
};
const antenne = (T, x, y, z, h = 0.09) => { T.cyl(0.002, 0.005, h, 5, 0xc4cad2, { x, y, z }, 'metal'); T.ball(0.006, 0xc94a3d, { x, y: y + h, z, detail: 0 }, 'neonRed'); };
const technique = (T, w, d, y, x = 0, z = 0) => { T.box(w * 0.42, 0.016, d * 0.4, 0xd4d7dc, { x: x - w * 0.12, y, z }); T.box(w * 0.2, 0.01, d * 0.24, 0xb8bec6, { x: x + w * 0.22, y, z: z + d * 0.12 }); };
const jardin = (T, w, d, y = 0, col = VERT) => T.box(w, 0.006, d, col, { y });
const statue = (T, x, z, h = 0.05, col = 0x5e4a36, y = 0) => { T.box(0.024, 0.022, 0.024, 0xe4dccb, { x, y, z }); T.cyl(0.004, 0.007, h * 0.7, 6, col, { x, y: y + 0.022, z }, 'metal'); T.ball(0.006, col, { x, y: y + 0.024 + h * 0.75, z, detail: 0 }, 'metal'); };
const bateau = (T, x, z, ry = 0, col = BLANC, y = 0.004) => { const c = Math.cos(ry), s = Math.sin(ry); T.box(0.013, 0.008, 0.04, col, { x, y, z, ry }); T.cyl(0.0015, 0.0015, 0.05, 4, 0xe4e0d8, { x, y: y + 0.008, z }); T.cone(0.01, 0.036, 3, BLANC, { x: x + 0.004 * c, y: y + 0.016, z: z - 0.004 * s, ry }, 'doubleSide'); };
/** Une péniche ou une navette, vue de dessus. */
const navette = (T, x, z, ry = 0, col = BLANC) => { T.box(0.02, 0.01, 0.075, col, { x, y: 0.004, z, ry }); T.box(0.016, 0.01, 0.05, 0x7fa8c4, { x, y: 0.014, z, ry }, 'winWarm'); T.box(0.018, 0.003, 0.054, BLANC, { x, y: 0.024, z, ry }); };

// ── Les styles d'immeubles ───────────────────────────────────────────────────
const murs = (rng, l) => rng.pick(l);
export const STYLES = {
  // Paris : pierre de taille, cinq étages alignés, balcons filants, toit de zinc bombé
  haussmann: { w: [0.075, 0.105], d: 0.074, h: [0.108, 0.126], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xeee2c8, 0xe8dabc, 0xf2e8d2]));
    for (const y of [0.034, h - 0.03]) T.box(w + 0.006, 0.004, d + 0.008, 0x5a5e68, { y });
    T.box(w + 0.008, 0.006, d + 0.008, 0xf6eedc, { y: h }); fen(T, w, h, d, Math.round(w / 0.022), 5);
    T.tronc(w, 0.03, d, w - 0.018, d - 0.024, 0x7c8896, { y: h + 0.006 }); T.box(w - 0.018, 0.004, d - 0.024, 0x96a0ac, { y: h + 0.036 });
    for (const s of [-1, 1]) T.box(0.008, 0.026, d * 0.5, 0xc88a64, { x: s * (w / 2 - 0.006), y: h + 0.024 });
  } },
  // le Marais, l'Île de la Cité : maisons étroites, combles d'ardoise
  parisAncien: { w: [0.04, 0.056], d: 0.058, h: [0.075, 0.11], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xf0e6d0, 0xe6d4b4, 0xefe0c4, 0xdccfb8])); fen(T, w, h, d, 2, 3); porte(T, d, murs(rng, [0x2f5a48, 0x7a2f2a, 0x2f4a74])); toit(T, w, d, h, 0.04, murs(rng, [0x5b6470, 0x6a5a50])); cheminee(T, w * 0.3, h + 0.022, 0);
  } },
  // Marseille, Nice : enduits chauds, volets, tuiles rondes à faible pente
  provence: { w: [0.042, 0.064], d: 0.056, h: [0.062, 0.1], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xf0c987, 0xe8a878, 0xf4dcae, 0xe99a7c, 0xf6e7c6, 0xdf8f68]));
    const c = Math.max(2, Math.round(w / 0.024)), r = Math.round(h / 0.03), vol = murs(rng, [0x4f8a74, 0x5a86a8, 0x7a9a58, 0x8a5a44]);
    fen(T, w, h, d, c, r, 0, vol); porte(T, d); toit(T, w, d, h, 0.02, murs(rng, [0xcf7446, 0xc4623c, 0xd98a58]));
  } },
  // Marseille, Montpellier, Nice XIXe : immeubles de pierre claire, corniche, tuiles
  bourgeois: { w: [0.07, 0.095], d: 0.07, h: [0.1, 0.125], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xf2e4c4, 0xeed8b0, 0xf4ead4, 0xf0d2b2])); T.box(w + 0.006, 0.004, d + 0.006, 0xfaf4e6, { y: h * 0.34 }); T.box(w + 0.01, 0.007, d + 0.01, 0xfaf4e6, { y: h });
    fen(T, w, h, d, Math.round(w / 0.024), 4, 0, 0x8fb0c4); croupe(T, w, d, h + 0.007, 0.022, murs(rng, [0xcd7348, 0xc0683f]));
  } },
  // Lyon : hautes maisons ocre et rose, rangs serrés de fenêtres, toits de tuile
  lyonnais: { w: [0.05, 0.076], d: 0.064, h: [0.115, 0.15], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xe8b890, 0xf0d0a0, 0xe4a488, 0xf2dcb8, 0xd99a78])); T.box(w + 0.004, 0.026, d + 0.004, 0xd8c8a8); fen(T, w, h, d, Math.round(w / 0.02), 6, 0, 0x7f9cb4); T.box(w + 0.008, 0.005, d + 0.008, 0xe8dcc0, { y: h }); croupe(T, w, d, h + 0.005, 0.026, murs(rng, [0xb8583a, 0xc46a46])); cheminee(T, w * 0.24, h + 0.018, 0);
  } },
  // Toulouse : brique rose, encadrements blancs, tuiles
  brique: { w: [0.052, 0.08], d: 0.062, h: [0.075, 0.108], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xd98a6c, 0xcf7a5e, 0xe09a7c, 0xd4836a])); for (const y of [h * 0.33, h * 0.66]) T.box(w + 0.003, 0.003, d + 0.003, 0xf4e6d4, { y }); T.box(w + 0.008, 0.005, d + 0.008, 0xf4e6d4, { y: h });
    fen(T, w, h, d, Math.round(w / 0.022), 3, 0, murs(rng, [0xb8d0dc, 0x9cb8cc])); porte(T, d, 0x8a4a34); toit(T, w, d, h + 0.005, 0.02, 0xc4623e);
  } },
  // Nantes : tuffeau blanc, fenêtres hautes, ardoise et lucarnes
  tuffeau: { w: [0.055, 0.085], d: 0.064, h: [0.085, 0.118], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xf4efe2, 0xece4d0, 0xf0e8d8])); T.box(w + 0.004, 0.018, d + 0.004, 0xb8b4ac); fen(T, w, h, d, Math.round(w / 0.022), 4, 0, 0x8ea8bc); T.box(w + 0.008, 0.005, d + 0.008, 0xfaf6ec, { y: h }); croupe(T, w, d, h + 0.005, 0.038, 0x4e5a68, 0, 0, 0.6);
    for (const s of [-1, 1]) T.box(0.01, 0.018, 0.012, 0xf4efe2, { x: s * w * 0.22, y: h + 0.006, z: d * 0.38 });
  } },
  // Bordeaux : pierre blonde, façades XVIIIe à arcades, toits bas
  bordelais: { w: [0.06, 0.09], d: 0.066, h: [0.078, 0.1], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xecd9ae, 0xe6cf9e, 0xf0e0bc])); const n = Math.round(w / 0.024);
    for (let i = 0; i < n; i++) T.box(0.011, 0.02, 0.004, 0x5e5648, { x: (-0.36 + (0.72 * i) / (n - 1)) * w, y: 0.003, z: d / 2 + 0.001 });
    T.box(w + 0.005, 0.004, d + 0.005, 0xf6ead0, { y: 0.03 }); fen(T, w, h - 0.03, d, n, 2, 0.03, 0x93aabc); T.box(w + 0.009, 0.006, d + 0.009, 0xf6ead0, { y: h }); if (rng() < 0.55) T.tronc(w, 0.024, d, w - 0.02, d - 0.034, ARDOISE, { y: h + 0.006 }); else croupe(T, w, d, h + 0.006, 0.02, 0xc06a44);
  } },
  // Strasbourg : colombages, grands toits pentus à lucarnes
  colombage: { w: [0.044, 0.062], d: 0.056, h: [0.062, 0.09], f(T, w, d, h, rng) {
    const m = murs(rng, [0xf6edd8, 0xf2d8a8, 0xecc4b0, 0xe4b48c, 0xf4ead8]), p = 0x6a4a32; T.box(w, h, d, m);
    for (const s of [-1, 1]) { for (const x of [-0.47, -0.16, 0.16, 0.47]) T.box(0.005, h, 0.003, p, { x: x * w, z: s * d * 0.503 }); for (const y of [0.36, 0.68, 0.95]) T.box(w, 0.005, 0.003, p, { y: h * y, z: s * d * 0.503 }); for (const x of [-0.31, 0.31]) T.box(0.004, h * 0.42, 0.003, p, { x: x * w, y: h * 0.34, z: s * d * 0.503, rz: x > 0 ? 0.5 : -0.5 }); }
    fen(T, w, h, d, 2, 2, 0, 0xb4ccd8); const c = murs(rng, [0x9a4e38, 0x8a4232, 0xa85a40]); toit(T, w, d, h, 0.058, c); for (const x of [-0.22, 0.22]) T.box(0.011, 0.014, 0.014, m, { x: x * w, y: h + 0.012, z: d * 0.3 });
  } },
  // Bayonne : maisons basques étroites et hautes, pans de bois rouges ou verts
  basque: { w: [0.036, 0.05], d: 0.056, h: [0.085, 0.118], f(T, w, d, h, rng) {
    const p = murs(rng, [0xb8302a, 0xa82a28, 0x2f6a3a, 0x2a4f8a, 0x8a2f34]); T.box(w, h, d, BLANC); T.box(w + 0.002, 0.024, d + 0.002, 0xcdbfa6);
    for (const s of [-1, 1]) { for (const x of [-0.46, 0, 0.46]) T.box(0.0045, h - 0.024, 0.003, p, { x: x * w, y: 0.024, z: s * d * 0.503 }); for (let y = 0.026; y < h; y += 0.024) T.box(w, 0.004, 0.003, p, { y, z: s * d * 0.503 }); for (const x of [-0.23, 0.23]) for (let y = 0.031; y < h - 0.02; y += 0.024) T.box(0.012, 0.016, 0.004, p, { x: x * w, y, z: s * d * 0.503 }); }
    toit(T, w, d, h, 0.024, 0xc46a44);
  } },
  // Lille : pignons à gradins, brique et pierre
  flamand: { w: [0.038, 0.054], d: 0.06, h: [0.075, 0.1], f(T, w, d, h, rng) {
    const c = murs(rng, [0xb8583e, 0xc86e4c, 0xe2c084, 0xa84a3a, 0xd89a68]), p = 0xf0e4cc; T.box(w, h, d, c);
    for (const y of [0.03, 0.058]) T.box(w + 0.003, 0.004, d + 0.003, p, { y }); fen(T, w, h, d, 2, 3, 0, 0xc4d6e0); porte(T, d, 0x2f4a3a); T.gable(w, 0.044, d - 0.01, murs(rng, [0x8a4a3c, 0x9a5442, 0x5c6470]), { y: h });
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { T.box(w * (1 - k * 0.24), 0.012, 0.009, c, { y: h + k * 0.012, z: s * (d / 2 - 0.004) }); T.box(w * (1 - k * 0.24) + 0.003, 0.003, 0.011, p, { y: h + k * 0.012 + 0.01, z: s * (d / 2 - 0.004) }); }
  } },
  // Montpellier (l'Écusson), le vieux Bordeaux : pierre blonde, rues étroites, tuiles
  ecusson: { w: [0.042, 0.062], d: 0.056, h: [0.07, 0.1], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xefdcae, 0xe6cc98, 0xf2e2bc, 0xe0c490])); fen(T, w, h, d, Math.max(2, Math.round(w / 0.024)), 3, 0, murs(rng, [0x9cb4c0, 0x8fa88c, 0xa8bcc8])); porte(T, d); T.box(w + 0.006, 0.004, d + 0.006, 0xf8eccc, { y: h }); toit(T, w, d, h + 0.004, 0.02, murs(rng, [0xcc7048, 0xbf6440]));
  } },
  // Clermont-Ferrand : soubassements et encadrements en lave noire, tuiles
  volvic: { w: [0.05, 0.078], d: 0.062, h: [0.08, 0.108], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xe8dcc4, 0xd8c8b0, 0xefe2cc, 0xc8b8a4, 0x8a868a])); const n = 0x4a484e; T.box(w + 0.004, 0.026, d + 0.004, n); for (const s of [-1, 1]) for (const e of [-1, 1]) T.box(0.007, h, 0.007, n, { x: (s * w) / 2, z: (e * d) / 2 }); T.box(w + 0.007, 0.005, d + 0.007, n, { y: h });
    fen(T, w, h, d, Math.round(w / 0.024), 3, 0, 0x9cb4c4); croupe(T, w, d, h + 0.005, 0.024, murs(rng, [0xb8583a, 0xc46a48, 0x5c5a60]));
  } },
  // Brest reconstruite : barres blanches et droites, bandeaux, toits plats
  reconstruction: { w: [0.085, 0.125], d: 0.066, h: [0.09, 0.115], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xe2ddd0, 0xd2d4d4, 0xdcd2be, 0xcfd6da])); T.box(w + 0.002, 0.024, d + 0.002, 0x7d8894); for (let y = 0.028; y < h - 0.01; y += 0.022) T.box(w + 0.006, 0.003, d + 0.006, 0xc8ccd2, { y });
    fen(T, w, h - 0.024, d, Math.round(w / 0.02), 3, 0.022, 0x86a4bc); T.box(w + 0.008, 0.006, d + 0.008, 0xe8e6de, { y: h }); T.box(w * 0.94, 0.003, d * 0.88, murs(rng, [0x9aa0a6, 0xaaa89e, 0x8c949c]), { y: h + 0.005 }); T.box(w * 0.2, 0.012, d * 0.3, 0xc4c8ce, { x: w * 0.2, y: h + 0.006 });
  } },
  // Recouvrance, Saint-Malo : granit et ardoise
  granit: { w: [0.042, 0.058], d: 0.054, h: [0.05, 0.075], f(T, w, d, h, rng) {
    T.box(w, h, d, murs(rng, [0xb4b2b0, 0xc4beb4, 0xf0ede4, 0xa8a8ac])); fen(T, w, h, d, 2, 2, 0, 0x7f9ab0); porte(T, d, murs(rng, [0x2f5f8a, 0x3a6a5a])); toit(T, w, d, h, 0.036, 0x46525f); for (const s of [-1, 1]) cheminee(T, s * w * 0.42, h + 0.018, 0, 0x9a9894);
  } },
  // le bâti d'aujourd'hui : plots blancs à terrasses vertes, rez-de-chaussée vitré
  moderne: { w: [0.07, 0.095], d: 0.072, h: [0.1, 0.16], f(T, w, d, h, rng) {
    const c = murs(rng, [0xe6e4de, 0xd6dbe0, 0xe0d2bc]); T.box(w, h, d, c); T.box(w + 0.003, 0.022, d + 0.003, 0x7ea8c4, {}, 'winWarm'); for (let y = 0.03; y < h - 0.012; y += 0.026) { T.box(w + 0.003, 0.013, d + 0.003, 0x86aac6, { y }, 'winWarm'); T.box(w + 0.01, 0.004, d + 0.01, 0xffffff, { y: y + 0.013 }); }
    T.box(w + 0.006, 0.006, d + 0.006, 0xffffff, { y: h }); if (rng() < 0.6) { T.box(w * 0.86, 0.004, d * 0.86, 0x7db04c, { y: h + 0.006 }); T.ball(0.012, 0x5f8f3c, { x: w * 0.2, y: h + 0.016, detail: 0 }, 'foliage'); } else { T.box(w * 0.9, 0.003, d * 0.9, 0xb4b8bc, { y: h + 0.005 }); technique(T, w, d, h + 0.007); }
  } },
};

// ── Les lieux ────────────────────────────────────────────────────────────────
export const LIEUX = {
  /** Une place ronde ou carrée, sa fontaine ou sa statue. */
  place(T, { r = 0.1, col = 0xe4dcc8, eau = true, st = null, arbres = 6 } = {}) {
    T.cyl(r, r, 0.004, 16, col); if (eau) { T.cyl(0.026, 0.028, 0.012, 12, 0xf2ede2); T.cyl(0.022, 0.022, 0.004, 12, 0x5cd4e6, { y: 0.01 }, 'water'); T.cyl(0.004, 0.006, 0.03, 6, 0xf6f2e8, { y: 0.01 }); }
    if (st) statue(T, 0, 0, 0.06, st); for (let k = 0; k < arbres; k++) { const a = ((k + 0.5) / arbres) * PI * 2; T.miniTree(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 0.5, 0x74a644); }
  },
  parc(T, w, d, n, rng) { jardin(T, w, d); T.box(0.014, 0.008, d * 0.96, 0xe6dcc2); for (let k = 0; k < n; k++) T.miniTree((rng() - 0.5) * w * 0.84, (rng() - 0.5) * d * 0.84, 0.55 + rng() * 0.3, rng.pick([0x6f9c3c, 0x86b04a, 0x5a8a36])); },
  /** Une barre de tours vitrées quelconque (le quartier d'affaires). */
  tour(T, { w = 0.1, d = 0.1, h = 0.4, col = 0x6f9cc0, mat = 0, vert = false } = {}) { const y = verre(T, w, d, h, { col }); T.box(w + 0.03, 0.02, d + 0.03, 0xdfe3e8); if (vert) T.box(w * 0.84, 0.005, d * 0.84, 0x7db04c, { y }); else technique(T, w, d, y); if (mat) antenne(T, w * 0.2, y, -d * 0.2, mat); },

  // Paris
  notreDame(T) {
    const c = 0xe6dabe, o = 0x9c9078; T.box(0.2, 0.004, 0.36, 0xd8ceb6, { z: 0.01 });
    T.box(0.15, 0.1, 0.05, c, { z: 0.13 }); for (const s of [-1, 1]) { T.box(0.052, 0.17, 0.052, c, { x: s * 0.05, z: 0.13 }); T.box(0.058, 0.006, 0.058, 0xf2e8d0, { x: s * 0.05, y: 0.168, z: 0.13 }); for (const x of [-0.011, 0.011]) T.box(0.011, 0.046, 0.056, 0x5c5648, { x: s * 0.05 + x, y: 0.115, z: 0.13 }); }
    T.cyl(0.02, 0.02, 0.008, 14, 0x5a6a9c, { y: 0.075, z: 0.156, rx: PI / 2, centerY: true }, 'winWarm'); for (const x of [-0.05, 0, 0.05]) T.box(0.024, 0.04, 0.004, 0x5c4a3a, { x, z: 0.157 });
    T.box(0.08, 0.1, 0.25, c, { z: -0.02 }); T.gable(0.09, 0.05, 0.25, 0x6c7884, { y: 0.1, z: -0.02 }); T.box(0.16, 0.1, 0.055, c, { z: -0.03 }); toit(T, 0.16, 0.055, 0.1, 0.045, 0x6c7884, 0, -0.03); T.cyl(0.04, 0.04, 0.1, 10, c, { z: -0.145 }); T.cone(0.045, 0.045, 10, 0x6c7884, { y: 0.1, z: -0.145 });
    T.cone(0.013, 0.13, 8, 0x5c6874, { y: 0.14, z: -0.03 }); for (const s of [-1, 1]) for (const z of [0.07, 0.03, -0.09, -0.13]) { T.box(0.01, 0.06, 0.012, o, { x: s * 0.075, z }); T.rod(s * 0.074, 0.058, z, s * 0.042, 0.086, z, 0.004, 0.004, c); }
  },
  sacreCoeur(T) {
    const c = 0xf8f6f0; T.cyl(0.15, 0.185, 0.045, 10, 0x74a24a); T.cyl(0.115, 0.14, 0.03, 10, 0x86b254, { y: 0.044 }); for (let i = 0; i < 5; i++) T.box(0.05, 0.016, 0.02, 0xe8e0cc, { y: i * 0.014, z: 0.17 - i * 0.017 });
    const y = 0.072; T.box(0.13, 0.055, 0.12, c, { y }); T.box(0.08, 0.05, 0.03, c, { y, z: 0.068 }); for (const x of [-0.024, 0, 0.024]) T.box(0.014, 0.03, 0.004, 0x8a8478, { x, y, z: 0.084 });
    const dome = (x, z, r, h) => { T.cyl(r * 0.92, r, h, 12, c, { x, y: y + 0.05, z }); T.ball(r, c, { x, y: y + 0.05 + h, z, sy: 1.7, detail: 2 }); T.cyl(r * 0.2, r * 0.24, r * 0.5, 6, c, { x, y: y + 0.05 + h + r * 1.6, z }); };
    dome(0, 0, 0.038, 0.045); for (const s of [-1, 1]) for (const e of [-1, 1]) dome(s * 0.048, e * 0.042, 0.017, 0.022); T.box(0.028, 0.15, 0.028, c, { y, z: -0.075 }); T.cone(0.02, 0.04, 4, c, { y: y + 0.15, z: -0.075, ry: PI / 4 });
  },
  louvre(T) {
    const c = 0xe8dcbc; T.box(0.34, 0.004, 0.2, 0xdcd2ba); T.box(0.34, 0.062, 0.042, c, { z: -0.078 }); for (const s of [-1, 1]) T.box(0.042, 0.062, 0.16, c, { x: s * 0.149, z: 0.02 });
    fen(T, 0.34, 0.062, 0.042, 13, 2, 0, 0x8fa4b8, 0, -0.078); T.tronc(0.345, 0.026, 0.046, 0.32, 0.02, ARDOISE, { y: 0.062, z: -0.078 }); for (const s of [-1, 1]) T.tronc(0.046, 0.026, 0.165, 0.02, 0.14, ARDOISE, { x: s * 0.149, y: 0.062, z: 0.02 });
    for (const x of [-0.149, 0, 0.149]) T.tronc(0.054, 0.045, 0.054, 0.026, 0.026, 0x4c5866, { x, y: 0.062, z: -0.078 });
    T.cone(0.052, 0.052, 4, 0xa8d4e8, { y: 0.004, z: 0.03, ry: PI / 4 }, 'glass'); T.cone(0.046, 0.046, 4, 0x8fc0d8, { y: 0.004, z: 0.03, ry: PI / 4 }, 'winWarm'); for (const s of [-1, 1]) T.cone(0.014, 0.014, 4, 0x8fc0d8, { x: s * 0.07, y: 0.004, z: 0.03, ry: PI / 4 }, 'winWarm');
  },
  montparnasse(T) { const y = verre(T, 0.12, 0.07, 0.6, { col: 0x3e3634, dalle: 0x5a4e48, pas: 0.034, aretes: false }); for (const s of [-1, 1]) T.box(0.02, 0.61, 0.074, 0x2e2826, { x: s * 0.056 }); T.box(0.2, 0.03, 0.12, 0xcfc6b8); T.box(0.08, 0.012, 0.04, 0x4a403c, { y }); antenne(T, 0, y + 0.012, 0, 0.05); },
  grandeArche(T) { const c = 0xf2f4f6; for (const s of [-1, 1]) { T.box(0.032, 0.18, 0.14, c, { x: s * 0.066 }); fen4(T, 0.032, 0.18, 0.14, 3, 6, 0, 0x9cb4c8, s * 0.066); } T.box(0.164, 0.03, 0.14, c, { y: 0.18 }); T.box(0.164, 0.008, 0.14, 0xd8dce2); T.box(0.05, 0.004, 0.06, c, { y: 0.05 }, 'doubleSide'); },
  // Marseille
  cmaCgm(T) { const c = 0x4f7ea8; for (const [x, w, h, d] of [[0, 0.075, 0.6, 0.085], [-0.045, 0.045, 0.47, 0.07], [0.045, 0.045, 0.52, 0.07]]) { T.cyl(w * 0.52, w * 0.62, h, 12, c, { x, sz: d / w }); for (let y = 0.04; y < h; y += 0.044) T.cyl(w * (0.62 - (0.1 * y) / h) + 0.002, w * (0.62 - (0.1 * y) / h) + 0.002, 0.01, 12, VITRE, { x, y, sz: d / w }, 'winWarm'); T.cyl(w * 0.52, w * 0.52, 0.006, 12, 0xe4ecf4, { x, y: h, sz: d / w }); } T.cyl(0.095, 0.1, 0.018, 14, 0xd8dde2); antenne(T, 0, 0.6, 0, 0.05); },
  marseillaise(T) { const h = 0.5, n = 11; for (let i = 0; i < n; i++) { const y = (i * h) / n, k = i / n; T.box(0.086, h / n - 0.006, 0.086, 0x7fa4c2, { y }, 'winWarm'); T.box(0.094, 0.007, 0.094, k < 0.36 ? 0x2f5fa8 : k < 0.68 ? 0xf6f4f0 : 0xd84a3c, { y: y + h / n - 0.007 }); } for (const a of [-1, 1]) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) T.box(0.007, h / 3, 0.007, [0x2f5fa8, 0xf6f4f0, 0xd84a3c][i], { x: a * 0.045, y: (i * h) / 3, z: e * 0.045 }); T.box(0.05, 0.02, 0.05, 0xe8ecf0, { y: h }); },
  mucem(T) { T.box(0.11, 0.05, 0.11, 0x7f9cb0, {}, 'winWarm'); for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { T.box(0.004, 0.056, 0.004, 0x35373e, { x: i * 0.018, z: s * 0.058, rz: i % 2 ? 0.2 : -0.2 }); T.box(0.004, 0.056, 0.004, 0x35373e, { x: s * 0.058, z: i * 0.018, rx: i % 2 ? 0.2 : -0.2 }); } T.box(0.122, 0.005, 0.122, 0x35373e, { y: 0.055 }); T.box(0.05, 0.004, 0.05, 0xd8c8a4, { y: 0.06, x: 0.02 }); },
  velodrome(T) { T.cyl(0.13, 0.12, 0.035, 24, 0xd8dee4, { sz: 0.8 }); const n = 28; for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2, y = 0.058 + 0.02 * Math.cos(a * 2); T.box(0.034, 0.005, 0.066, 0xfafbfc, { x: Math.sin(a) * 0.108, y, z: Math.cos(a) * 0.086, ry: a, rx: 0.3 }); T.rod(Math.sin(a) * 0.132, 0, Math.cos(a) * 0.106, Math.sin(a) * 0.13, y, Math.cos(a) * 0.104, 0.003, 0.003, 0xc8d0d8); } T.box(0.1, 0.003, 0.066, 0x5fae4a, { y: 0.036 }); T.box(0.002, 0.001, 0.066, BLANC, { y: 0.039 }); T.cyl(0.012, 0.012, 0.001, 12, BLANC, { y: 0.039 }); },
  fort(T, { col = 0xe0c090 } = {}) { T.box(0.09, 0.034, 0.075, col); T.box(0.08, 0.004, 0.065, 0xc8a878, { y: 0.034 }); T.box(0.03, 0.095, 0.03, col, { x: 0.026, z: -0.012 }); T.box(0.035, 0.007, 0.035, 0xecd0a4, { x: 0.026, y: 0.09, z: -0.012 }); T.cyl(0.018, 0.021, 0.052, 10, col, { x: -0.03, z: 0.024 }); },
  ombriere(T) { T.box(0.13, 0.004, 0.06, 0xdfe8f0, { y: 0.042 }, 'metal'); for (const x of [-0.055, 0.055]) for (const z of [-0.022, 0.022]) T.cyl(0.002, 0.002, 0.042, 5, 0xc8ced4, { x, z }, 'metal'); },
  bateaux(T, l, rng) { for (const [x, z, ry] of l) bateau(T, x, z, ry, rng.pick([BLANC, BLANC, 0x2c5f9a, 0xc94a3d])); },
  navette(T, col) { navette(T, 0, 0, 0, col); },
  // Lyon
  incity(T) { const y = verre(T, 0.09, 0.09, 0.6, { col: 0x9fc0d6, dalle: 0xfafcfe, pas: 0.036 }); T.tronc(0.09, 0.05, 0.09, 0.05, 0.05, 0xd4e2ec, { y }); T.cyl(0.0025, 0.006, 0.13, 6, 0xe4eaf0, { y: y + 0.05 }, 'metal'); T.ball(0.006, 0xc94a3d, { y: y + 0.18, detail: 0 }, 'neonRed'); T.box(0.13, 0.02, 0.12, 0xdfe3e8); },
  oxygene(T) { const y = verre(T, 0.085, 0.07, 0.4, { col: 0x5f93b4 }); T.gable(0.085, 0.05, 0.07, 0x86b4d0, { y }); T.box(0.12, 0.018, 0.1, 0xdfe3e8); },
  crayon(T) { const h = 0.52, c = 0xc48a5c; T.cyl(0.056, 0.056, h, 16, c); for (let y = 0.03; y < h - 0.02; y += 0.034) T.cyl(0.0575, 0.0575, 0.014, 16, 0x7f6a5a, { y }, 'winWarm'); T.cyl(0.06, 0.057, 0.014, 16, 0xe0c8a4, { y: h }); T.cone(0.058, 0.13, 4, 0xb4523a, { y: h + 0.014, ry: PI / 4 }); T.cyl(0.002, 0.003, 0.05, 5, 0xd8dce2, { y: h + 0.135 }, 'metal'); T.cyl(0.085, 0.09, 0.02, 12, 0xe4e0d8); },
  bellecour(T) { T.box(0.2, 0.004, 0.17, 0xc88a68); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) T.miniTree(-0.085 + i * 0.034, s * 0.074, 0.5, 0x6f9c3c); T.box(0.04, 0.026, 0.028, 0xe8e0d0); T.ball(0.013, 0x4c5a50, { y: 0.045, sx: 1.7, detail: 1 }, 'metal'); for (const x of [-0.014, 0.014]) T.box(0.004, 0.018, 0.01, 0x4c5a50, { x, y: 0.026 }); T.box(0.007, 0.024, 0.008, 0x4c5a50, { y: 0.052 }); T.rod(0.016, 0.05, 0, 0.026, 0.064, 0, 0.005, 0.004, 0x4c5a50); },
  confluences(T) { T.box(0.19, 0.012, 0.12, 0xb8bcc2); for (const [x, z] of [[-0.05, 0], [0.04, 0.02], [0.05, -0.03]]) T.cyl(0.011, 0.014, 0.04, 8, 0xc8ccd2, { x, y: 0.01, z }); T.tronc(0.17, 0.035, 0.1, 0.2, 0.12, 0x9aa8b6, { y: 0.04 }, 'metal'); T.tronc(0.2, 0.045, 0.12, 0.11, 0.05, 0xb8c4d0, { y: 0.075, x: 0.01 }, 'metal'); T.cone(0.045, 0.06, 5, 0xa8d0e4, { x: 0.09, y: 0.012, z: 0.03 }, 'winWarm'); },
  // Toulouse
  saintSernin(T) { const b = 0xcf7a5e, p = 0xf0dcc0; T.box(0.075, 0.07, 0.25, b); T.gable(0.12, 0.034, 0.25, 0xc4623e, { y: 0.07 }); T.box(0.11, 0.045, 0.25, b); T.box(0.2, 0.066, 0.06, b, { z: -0.03 }); toit(T, 0.2, 0.06, 0.066, 0.032, 0xc4623e, 0, -0.03); for (let k = -2; k <= 2; k++) { const a = PI + k * 0.6; T.cyl(0.018, 0.018, 0.04, 8, b, { x: Math.sin(a) * 0.05, z: -0.125 + Math.cos(a) * 0.045 }); T.cone(0.021, 0.018, 8, 0xc4623e, { x: Math.sin(a) * 0.05, y: 0.04, z: -0.125 + Math.cos(a) * 0.045 }); }
    let y = 0.09; for (let i = 0; i < 5; i++) { const r = 0.036 - i * 0.0052; T.cyl(r, r, 0.03, 8, b, { y, z: -0.03 }); T.cyl(r + 0.001, r + 0.001, 0.013, 8, 0x6a3f36, { y: y + 0.007, z: -0.03 }); T.cyl(r + 0.004, r + 0.004, 0.004, 8, p, { y: y + 0.028, z: -0.03 }); y += 0.032; } T.cone(0.018, 0.07, 8, p, { y, z: -0.03 }); T.ball(0.004, OR, { y: y + 0.07, z: -0.03, detail: 0 }, 'metal'); },
  domeGrave(T) { const b = 0xd48a70; T.box(0.15, 0.05, 0.05, b, { z: -0.02 }); fen(T, 0.15, 0.05, 0.05, 7, 2, 0, 0xb8d0dc, 0, -0.02); toit(T, 0.15, 0.05, 0.05, 0.018, 0xc4623e, 0, -0.02); T.box(0.064, 0.056, 0.064, b, { z: 0.012 }); coupole(T, 0, 0.056, 0.012, 0.034, 0xe0a088, 0x9a6a50, 0.03); },
  airbus(T) { T.cyl(0.016, 0.016, 0.17, 10, BLANC, { y: 0.036, rx: PI / 2, centerY: true }); T.cone(0.016, 0.034, 10, BLANC, { y: 0.036, z: 0.102, rx: PI / 2, centerY: true }); T.cone(0.016, 0.05, 10, BLANC, { y: 0.04, z: -0.108, rx: -PI / 2, centerY: true }); T.box(0.19, 0.004, 0.032, 0xe4e8ee, { y: 0.03, z: 0.004 }); T.box(0.07, 0.003, 0.018, 0xe4e8ee, { y: 0.044, z: -0.112 }); T.box(0.004, 0.045, 0.026, 0x2a5f9a, { y: 0.044, z: -0.114 }); for (const s of [-1, 1]) T.cyl(0.008, 0.008, 0.028, 8, 0x2a5f9a, { x: s * 0.05, y: 0.022, z: 0.014, rx: PI / 2, centerY: true }); for (const [x, z] of [[0, 0.07], [-0.02, -0.01], [0.02, -0.01]]) T.cyl(0.003, 0.003, 0.024, 5, SOMBRE, { x, z }); },
  // Nice
  massena(T) { for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) T.box(0.034, 0.004, 0.034, (i + j) % 2 ? 0x55585f : 0xf0ebe0, { x: i * 0.034, z: j * 0.034 }); T.cyl(0.03, 0.032, 0.01, 14, BLANC); T.cyl(0.026, 0.026, 0.003, 14, 0x5cd4e6, { y: 0.009 }, 'water'); T.cyl(0.005, 0.007, 0.05, 8, BLANC); for (const s of [-1, 1]) { T.box(0.24, 0.085, 0.045, 0xc8503c, { z: s * 0.112 }); for (let i = 0; i < 9; i++) T.box(0.014, 0.022, 0.05, 0x7a3a30, { x: -0.104 + i * 0.026, z: s * 0.112 }); T.windows(0.24, 0.06, 0.045, 9, 2, { y: 0.025, z: s * 0.112, frontOnly: true }, 0xf0e4cc, 'winWarm'); T.box(0.246, 0.005, 0.052, 0xf0e0c4, { y: 0.028, z: s * 0.112 }); croupe(T, 0.24, 0.045, 0.085, 0.016, 0xc87850, 0, s * 0.112, 0.9); } },
  cathRusse(T) { const b = 0xb85a40, p = 0xf0e6d4; T.box(0.12, 0.016, 0.12, p); T.box(0.095, 0.06, 0.095, b, { y: 0.016 }); T.box(0.1, 0.006, 0.1, p, { y: 0.072 }); for (const s of [-1, 1]) { T.box(0.03, 0.04, 0.004, p, { x: s * 0.028, y: 0.02, z: 0.048 }); }
    const bulbe = (x, z, r, h, c) => { T.cyl(r * 0.7, r * 0.75, h, 8, b, { x, y: 0.076, z }); T.cyl(r * 0.8, r * 0.8, 0.005, 8, p, { x, y: 0.074 + h, z }); T.ball(r, c, { x, y: 0.08 + h + r * 0.75, z, sy: 1.05, detail: 2 }); T.cone(r * 0.5, r * 1.3, 8, c, { x, y: 0.08 + h + r * 1.45, z }); T.ball(r * 0.16, OR, { x, y: 0.08 + h + r * 2.8, z, detail: 0 }, 'metal'); }; bulbe(0, 0, 0.026, 0.05, 0x3f8a78); for (const [x, z, c] of [[-0.036, -0.036, 0x4a7ab0], [0.036, -0.036, 0x3f9a6a], [-0.036, 0.036, 0x3f9a6a], [0.036, 0.036, 0x4a7ab0]]) bulbe(x, z, 0.015, 0.028, c); },
  colline(T, r = 0.13, h = 0.09) { T.cyl(r * 0.72, r, h * 0.6, 9, 0x6a9444); T.cyl(r * 0.42, r * 0.7, h * 0.4, 9, 0x7ca652, { y: h * 0.6 }); T.box(0.024, h * 0.9, 0.02, 0x8fd4ec, { z: r * 0.76, rx: -0.42 }, 'water'); T.box(0.045, 0.02, 0.03, 0xe0cda4, { y: h }); T.cyl(0.014, 0.016, 0.034, 8, 0xe0cda4, { x: -0.02, y: h }); for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.5; T.miniTree(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0.55, k % 2 ? 0x4f7f38 : 0x628f40, h * 0.58); } },
  hotelPlage(T, { h = 0.2, col = 0xf6f3ec } = {}) { T.box(0.12, h, 0.055, col); for (let y = 0.022; y < h - 0.01; y += 0.024) { T.box(0.112, 0.012, 0.057, 0x86b4cc, { y }, 'winWarm'); T.box(0.126, 0.004, 0.066, 0xffffff, { y: y + 0.013 }); } T.box(0.124, 0.006, 0.06, 0xffffff, { y: h }); T.box(0.05, 0.004, 0.03, 0x5cd4e6, { x: -0.02, y: h + 0.006 }, 'water'); },
  promenade(T, l) { T.box(l, 0.004, 0.03, 0xe8dcc8); T.box(l, 0.003, 0.03, 0x5f626a, { z: -0.032 }); for (let x = -l / 2 + 0.04; x < l / 2; x += 0.15) { T.miniPalm(x, 0, 0.13); T.box(0.008, 0.007, 0.008, 0x2b7fd0, { x: x + 0.025, y: 0.004, z: 0.008 }); } },
  parasols(T, l) { for (let i = 0, x = -l / 2 + 0.03; x < l / 2; x += 0.042, i++) for (const z of [-0.018, 0.018]) { T.cyl(0.0012, 0.0012, 0.02, 4, BLANC, { x: x + z * 0.6, z }); T.cone(0.012, 0.008, 8, [0x2b7fd0, 0xf6f2e8, 0xe8604a][(i + (z > 0 ? 1 : 0)) % 3], { x: x + z * 0.6, y: 0.018, z }); } },
  // Nantes
  tourBretagne(T) { const c = 0xb8c0c8; T.box(0.17, 0.045, 0.14, 0xd4d0c8); let y = verre(T, 0.105, 0.075, 0.34, { col: 0x7d8c9a, dalle: c, y: 0.045, pas: 0.034 }); y = verre(T, 0.08, 0.06, 0.18, { col: 0x7d8c9a, dalle: c, y, pas: 0.034 }); for (const s of [-1, 1]) for (const x of [-0.034, 0, 0.034]) T.box(0.006, 0.34, 0.004, c, { x, y: 0.045, z: s * 0.041 }); T.box(0.05, 0.016, 0.04, 0xd8dce0, { y }); antenne(T, 0, y + 0.016, 0, 0.05); },
  cathNantes(T) { const c = 0xf2ecdc; T.box(0.12, 0.004, 0.27, 0xd8d0be); T.box(0.075, 0.105, 0.2, c, { z: -0.025 }); T.gable(0.084, 0.044, 0.2, ARDOISE, { y: 0.105, z: -0.025 }); T.box(0.115, 0.1, 0.045, c, { z: 0.09 }); for (const s of [-1, 1]) { T.box(0.04, 0.165, 0.045, c, { x: s * 0.038, z: 0.09 }); T.box(0.045, 0.006, 0.05, 0xfaf6ea, { x: s * 0.038, y: 0.163, z: 0.09 }); T.box(0.012, 0.045, 0.048, 0x6a6458, { x: s * 0.038, y: 0.105, z: 0.09 }); } for (const x of [-0.036, 0, 0.036]) T.box(0.018, 0.036, 0.004, 0x5c5246, { x, z: 0.114 }); T.box(0.02, 0.034, 0.004, 0x7a8ab0, { y: 0.055, z: 0.114 }, 'winWarm'); },
  grueTitan(T, col = 0xf0c030) { for (const x of [-0.022, 0.022]) for (const z of [-0.022, 0.022]) T.rod(x, 0, z, x * 0.5, 0.12, z * 0.5, 0.004, 0.003, col); for (const y of [0.04, 0.08]) T.box(0.04 - y * 0.12, 0.003, 0.04 - y * 0.12, col, { y }); T.cyl(0.018, 0.018, 0.012, 10, col, { y: 0.12 }); T.box(0.17, 0.01, 0.018, col, { x: 0.03, y: 0.132 }); T.box(0.03, 0.022, 0.026, 0x6a6e78, { x: -0.045, y: 0.128 }); T.rod(0, 0.17, 0, 0.11, 0.14, 0, 0.0025, 0.0025, col); T.rod(0, 0.17, 0, -0.05, 0.14, 0, 0.0025, 0.0025, col); T.cyl(0.001, 0.001, 0.07, 4, SOMBRE, { x: 0.09, y: 0.06 }); },
  anneaux(T, n) { for (let i = 0; i < n; i++) T.torus(0.022, 0.003, 6, 18, 0xe8483a, { x: (i - (n - 1) / 2) * 0.05, y: 0.022, ry: PI / 2 }, 'neonRed'); },
  // Montpellier
  arbreBlanc(T) { T.cyl(0.055, 0.05, 0.34, 14, 0xfafafa, { sx: 1.25 }); for (let i = 0, y = 0.03; y < 0.33; y += 0.022, i++) { T.cyl(0.0565, 0.0565, 0.01, 14, 0x9cc0d4, { y, sx: 1.25 }, 'winWarm'); for (let k = 0; k < 5; k++) { const a = k * 1.257 + i * 0.8; T.box(0.03, 0.003, 0.044, 0xffffff, { x: Math.sin(a) * 0.076, y: y + 0.012, z: Math.cos(a) * 0.064, ry: a }); } } T.cyl(0.056, 0.056, 0.006, 14, 0x7db04c, { y: 0.34, sx: 1.25 }); },
  antigone(T) { const c = 0xf0ddb4; T.cyl(0.15, 0.15, 0.004, 20, 0xe8d8b8); for (let k = 0; k < 11; k++) { const a = -PI / 2 + (k / 10) * PI, x = -Math.sin(a) * 0.13, z = -Math.cos(a) * 0.13; T.box(0.043, 0.085, 0.036, c, { x, z, ry: a }); T.box(0.047, 0.007, 0.044, 0xfaf0d8, { x, y: 0.085, z, ry: a }); T.box(0.012, 0.046, 0.039, 0x7f9ab0, { x, y: 0.024, z, ry: a }, 'winWarm'); for (const s of [-1, 1]) T.cyl(0.004, 0.004, 0.08, 6, 0xfaf0d8, { x: x * 0.85 + Math.cos(a) * s * 0.014, z: z * 0.85 - Math.sin(a) * s * 0.014 }); } T.cyl(0.03, 0.032, 0.01, 12, 0xf6ecd4); T.cyl(0.026, 0.026, 0.003, 12, 0x5cd4e6, { y: 0.009 }, 'water'); statue(T, 0, 0, 0.05, 0x5a6a58, 0.008); for (const s of [-1, 1]) for (const z of [0.05, 0.09]) T.miniTree(s * 0.06, z, 0.5, 0x4f7f38); },
  arcPeyrou(T) { const c = 0xf0dcae; for (const s of [-1, 1]) T.box(0.032, 0.085, 0.036, c, { x: s * 0.034 }); T.box(0.1, 0.034, 0.036, c, { y: 0.066 }); T.box(0.108, 0.007, 0.044, 0xfaeed0, { y: 0.098 }); T.box(0.09, 0.012, 0.034, c, { y: 0.104 }); for (const s of [-1, 1]) T.box(0.02, 0.026, 0.004, 0xd8c08c, { x: s * 0.034, y: 0.05, z: 0.019 }); },
  cathMontpellier(T) { const c = 0xe8d6ac; T.box(0.11, 0.1, 0.17, c, { z: -0.03 }); T.gable(0.12, 0.03, 0.17, 0xc46a48, { y: 0.1, z: -0.03 }); for (const s of [-1, 1]) for (const z of [-0.105, 0.045]) { T.box(0.028, 0.165, 0.028, c, { x: s * 0.052, z }); T.cone(0.021, 0.035, 4, c, { x: s * 0.052, y: 0.165, z, ry: PI / 4 }); } for (const s of [-1, 1]) { T.cyl(0.013, 0.015, 0.09, 10, c, { x: s * 0.032, z: 0.096 }); T.cone(0.017, 0.045, 10, 0xf4e6c4, { x: s * 0.032, y: 0.09, z: 0.096 }); } T.box(0.09, 0.01, 0.06, c, { y: 0.08, z: 0.082 }); T.box(0.03, 0.055, 0.004, 0x5c4a34, { z: 0.057 }); },
  // Strasbourg
  tourCouverte(T) { const c = 0xb87a64; T.box(0.052, 0.11, 0.052, c); for (const y of [0.05, 0.08]) T.box(0.008, 0.016, 0.055, 0x4a3a38, { y }); T.box(0.06, 0.006, 0.06, 0xd8a890, { y: 0.108 }); T.tronc(0.062, 0.05, 0.062, 0.02, 0.006, 0x8a4232, { y: 0.114 }); },
  parlement(T) { T.cyl(0.082, 0.086, 0.09, 24, 0x86a8c0); for (let y = 0.012; y < 0.085; y += 0.02) T.cyl(0.0868, 0.0868, 0.01, 24, VITRE, { y }, 'winWarm'); for (let k = 0; k < 16; k++) { const a = (k / 16) * PI * 2; T.box(0.006, 0.17 - 0.035 * (1 + Math.cos(a)), 0.012, 0xd8c8b4, { x: Math.sin(a) * 0.08, z: Math.cos(a) * 0.08, ry: a }); } for (const y of [0.1, 0.125]) T.torus(0.08, 0.003, 6, 24, 0xd8c8b4, { y, rx: PI / 2 }); T.tronc(0.21, 0.055, 0.07, 0.19, 0.055, 0x7fa6c0, { x: 0.13, z: 0.03, ry: 0.35 }, 'winWarm'); T.box(0.2, 0.006, 0.064, 0xf0f2f4, { x: 0.13, y: 0.055, z: 0.03, ry: 0.35 }); for (let k = 0; k < 7; k++) { T.cyl(0.001, 0.0015, 0.05, 4, BLANC, { x: -0.06 + k * 0.022, z: 0.115 }); T.box(0.011, 0.008, 0.001, [0x2a4f9a, 0xd8433a, 0x2f8a4a, 0xf2c94c][k % 4], { x: -0.054 + k * 0.022, y: 0.042, z: 0.115 }); } },
  blackSwans(T) { for (const [x, h] of [[-0.07, 0.24], [0, 0.29], [0.07, 0.26]]) { const y = verre(T, 0.046, 0.055, h, { x, col: 0x2c2e34, dalle: 0x46484e, pas: 0.024, aretes: false }); T.box(0.03, 0.008, 0.034, 0x55585f, { x, y }); } T.box(0.21, 0.014, 0.08, 0xc8ccd0); },
  // Bordeaux
  citeVin(T) { T.cyl(0.085, 0.09, 0.012, 18, 0xd8dce0); const c = 0xd8b46a; for (let i = 0; i < 9; i++) { const a = i * 0.55, r = [0.075, 0.08, 0.078, 0.068, 0.054, 0.046, 0.043, 0.04, 0.034][i], y = [0.012, 0.028, 0.044, 0.06, 0.076, 0.098, 0.122, 0.146, 0.168][i]; T.cyl(r * 0.94, r, i < 4 ? 0.017 : 0.025, 18, i % 2 ? 0xe4c684 : c, { x: Math.sin(a) * (i < 4 ? 0.004 : 0.012), y, z: Math.cos(a) * 0.006, sx: 1.12 }, 'metal'); } for (const y of [0.036, 0.09, 0.14]) T.cyl(y < 0.05 ? 0.0815 : y < 0.1 ? 0.056 : 0.043, y < 0.05 ? 0.0815 : y < 0.1 ? 0.056 : 0.043, 0.005, 18, 0x9cc4dc, { y, sx: 1.14 }, 'winWarm'); T.ball(0.03, 0xe8cc8c, { x: 0.01, y: 0.194, sy: 0.7, detail: 2 }, 'metal'); },
  saintAndre(T) { const c = 0xe8d8b0; T.box(0.07, 0.095, 0.25, c); T.gable(0.08, 0.04, 0.25, ARDOISE, { y: 0.095 }); T.box(0.16, 0.095, 0.05, c, { z: -0.02 }); toit(T, 0.16, 0.05, 0.095, 0.036, ARDOISE, 0, -0.02); for (const s of [-1, 1]) { T.gothicSpire(s * 0.07, -0.02, 0.034, 0.13, 0.12, c, 0xd4c294, 0); for (const z of [0.05, 0.1, -0.08]) { T.box(0.008, 0.06, 0.012, c, { x: s * 0.058, z }); T.rod(s * 0.058, 0.058, z, s * 0.036, 0.08, z, 0.003, 0.003, c); } } T.gothicSpire(0.13, -0.09, 0.046, 0.17, 0.09, 0xdcc898, 0xcab47e, 0); T.ball(0.009, OR, { x: 0.13, y: 0.275, z: -0.09, detail: 1 }, 'metal'); },
  grosseCloche(T) { const c = 0xe0cc9c; for (const s of [-1, 1]) { T.cyl(0.02, 0.022, 0.13, 10, c, { x: s * 0.034 }); T.cone(0.025, 0.055, 10, ARDOISE, { x: s * 0.034, y: 0.13 }); } T.box(0.05, 0.026, 0.028, c, { y: 0.05 }); T.box(0.05, 0.02, 0.028, c, { y: 0.1 }); T.tronc(0.052, 0.03, 0.03, 0.02, 0.006, ARDOISE, { y: 0.12 }); T.cone(0.012, 0.02, 8, 0x8a6a3a, { y: 0.078 }, 'metal'); T.cyl(0.009, 0.009, 0.003, 12, 0x3a5a9a, { y: 0.064, z: 0.015, rx: PI / 2, centerY: true }); },
  // Lille
  tourLille(T) { const c = 0x9db4c6; T.box(0.17, 0.018, 0.1, 0xd8dce0); verre(T, 0.15, 0.062, 0.13, { col: c, dalle: 0xf0f4f8, aretes: false }); T.tronc(0.075, 0.34, 0.062, 0.115, 0.062, c, { x: -0.036, y: 0.13 }); for (let i = 0; i < 9; i++) { const k = (i + 0.5) / 9; T.box(0.075 + 0.04 * k + 0.004, 0.012, 0.066, VITRE, { x: -0.036, y: 0.13 + 0.34 * k }, 'winWarm'); } T.box(0.12, 0.008, 0.066, 0xf0f4f8, { x: -0.036, y: 0.47 }); },
  lilleurope(T) { const y = verre(T, 0.13, 0.05, 0.36, { col: 0x6d8ea8, dalle: 0xe4e8ec, pas: 0.034 }); T.box(0.12, 0.012, 0.03, 0xd8dce0, { y }); T.box(0.16, 0.024, 0.08, 0xc8ccd2); },
  citadelle(T) { T.cyl(0.165, 0.165, 0.004, 24, 0x7aa84e); const etoile = (r1, r2, h, y, col) => { for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; T.box(r2 * 0.62, h, r1 * 0.62, col, { x: Math.sin(a) * r1 * 0.56, y, z: Math.cos(a) * r1 * 0.56, ry: a }); T.box(r2 * 0.42, h, r2 * 0.42, col, { x: Math.sin(a) * r1 * 0.9, y, z: Math.cos(a) * r1 * 0.9, ry: a + PI / 4 }); } T.cyl(r2, r2, h, 5, col, { y }); }; etoile(0.145, 0.115, 0.008, 0, 0x4f9ab8); etoile(0.125, 0.095, 0.02, 0, 0xb8664a); etoile(0.115, 0.086, 0.024, 0, 0x86b058); T.cyl(0.05, 0.05, 0.026, 5, 0xe4d8c0); for (let k = 0; k < 5; k++) { const a = ((k + 0.5) / 5) * PI * 2; T.box(0.045, 0.022, 0.014, 0xc4745a, { x: Math.sin(a) * 0.055, y: 0.024, z: Math.cos(a) * 0.055, ry: a }); T.gable(0.018, 0.012, 0.047, 0x6a4a42, { x: Math.sin(a) * 0.055, y: 0.046, z: Math.cos(a) * 0.055, ry: a + PI / 2 }); } },
  deesse(T) { T.box(0.17, 0.004, 0.13, 0xcfc4b2); T.cyl(0.026, 0.03, 0.01, 12, 0xe8e0d0); T.cyl(0.022, 0.022, 0.003, 12, 0x5cd4e6, { y: 0.009 }, 'water'); T.cyl(0.006, 0.008, 0.085, 10, 0xe8dcc4, { y: 0.008 }); T.box(0.018, 0.006, 0.018, 0xe8dcc4, { y: 0.092 }); T.cyl(0.003, 0.006, 0.024, 6, 0x5e4a36, { y: 0.098 }, 'metal'); T.ball(0.005, 0x5e4a36, { y: 0.126, detail: 0 }, 'metal'); },
  operaLille(T) { const c = 0xf0e8d8; T.box(0.12, 0.075, 0.1, c); fen(T, 0.12, 0.075, 0.1, 5, 2, 0, 0x8fa8bc); T.box(0.128, 0.007, 0.108, 0xfaf6ea, { y: 0.075 }); T.tronc(0.1, 0.03, 0.08, 0.07, 0.04, ZINC, { y: 0.082 }); T.box(0.04, 0.2, 0.04, 0xb8664a, { x: -0.095 }); for (const y of [0.05, 0.1, 0.15]) T.box(0.043, 0.005, 0.043, c, { x: -0.095, y }); T.box(0.044, 0.04, 0.044, c, { x: -0.095, y: 0.2 }); T.cyl(0.013, 0.013, 0.003, 12, BLANC, { x: -0.095, y: 0.22, z: 0.024, rx: PI / 2, centerY: true }); T.cyl(0.012, 0.018, 0.03, 8, c, { x: -0.095, y: 0.24 }); T.cone(0.014, 0.05, 8, ZINC, { x: -0.095, y: 0.27 }); },
  // Clermont-Ferrand
  puyDome(T, r = 0.17, h = 0.2) { T.lathe([[r, 0], [r * 0.8, h * 0.16], [r * 0.56, h * 0.45], [r * 0.34, h * 0.76], [r * 0.2, h * 0.95], [0.001, h]], 14, 0x6a9448); T.torus(r * 0.6, 0.004, 5, 24, 0xd8ceb4, { y: h * 0.4, rx: PI / 2 }); T.box(0.03, 0.014, 0.018, 0xd8d0c0, { x: 0.012, y: h * 0.98 }); T.cyl(0.002, 0.005, 0.1, 6, BLANC, { x: -0.012, y: h * 0.98 }, 'metal'); T.ball(0.005, 0xc94a3d, { x: -0.012, y: h * 0.98 + 0.1, detail: 0 }, 'neonRed'); for (const [x, z, k] of [[r * 0.62, r * 0.5, 0.42], [-r * 0.6, r * 0.55, 0.36]]) { T.cone(r * k, h * 0.34, 10, 0x7ca452, { x, z }); T.cyl(r * k * 0.3, r * k * 0.2, 0.004, 10, 0x5a7a3c, { x, y: h * 0.3, z }); } },
  notreDamePort(T) { const c = 0xe0c898, n = 0x55525a; T.box(0.055, 0.06, 0.15, c); T.gable(0.06, 0.024, 0.15, 0xb8583a, { y: 0.06 }); T.box(0.09, 0.04, 0.15, c); T.box(0.12, 0.07, 0.036, c, { z: -0.03 }); T.box(0.122, 0.006, 0.038, n, { y: 0.05, z: -0.03 }); toit(T, 0.12, 0.036, 0.07, 0.016, 0xb8583a, 0, -0.03); for (let k = -1; k <= 1; k++) { const a = PI + k * 0.8; T.cyl(0.016, 0.016, 0.036, 8, c, { x: Math.sin(a) * 0.034, z: -0.074 + Math.cos(a) * 0.026 }); T.cone(0.018, 0.014, 8, 0xb8583a, { x: Math.sin(a) * 0.034, y: 0.036, z: -0.074 + Math.cos(a) * 0.026 }); } T.cyl(0.024, 0.024, 0.05, 8, c, { y: 0.076, z: -0.03 }); T.cyl(0.025, 0.025, 0.014, 8, n, { y: 0.09, z: -0.03 }); T.cone(0.028, 0.04, 8, 0xb8583a, { y: 0.126, z: -0.03 }); },
  jaude(T) { T.box(0.25, 0.004, 0.13, 0xd8cdb8); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) T.miniTree(-0.1 + i * 0.04, s * 0.054, 0.5, 0x74a644); T.box(0.034, 0.05, 0.024, 0xe8dcc4, { y: 0.004 }); for (const s of [-1, 1]) for (const e of [-1, 1]) T.cyl(0.003, 0.003, 0.05, 6, 0xf4ead4, { x: s * 0.021, z: e * 0.016 }); T.box(0.05, 0.006, 0.04, 0xf4ead4, { y: 0.054 }); const c = 0x54402e, y = 0.06; T.ball(0.014, c, { y: y + 0.024, sx: 1.8, sy: 0.85, detail: 1 }, 'metal'); for (const x of [-0.02, 0.018]) T.rod(x, y, 0, x * 1.4, y + 0.02, 0, 0.003, 0.003, c, {}, 'metal'); T.rod(0.018, y + 0.03, 0, 0.032, y + 0.048, 0, 0.006, 0.004, c, {}, 'metal'); T.box(0.008, 0.024, 0.009, c, { y: y + 0.03 }, 'metal'); T.ball(0.005, c, { y: y + 0.06, detail: 0 }, 'metal'); T.rod(0.002, y + 0.05, 0.004, 0.016, y + 0.082, 0.006, 0.0015, 0.001, 0xc8ccd2, {}, 'metal'); },
  pistes(T) { const c = 0xe4e0d4; T.box(0.24, 0.004, 0.11, 0xb8b4aa); for (const [z, h] of [[-0.034, 0.09], [0, 0.075], [0.034, 0.06]]) { T.tronc(0.08, h, 0.026, 0.012, 0.026, c, { x: -0.075, z }); T.tronc(0.06, h * 0.8, 0.026, 0.01, 0.026, c, { x: 0.08, z }); T.box(0.12, 0.012, 0.026, c, { x: 0.006, z }); for (const x of [-0.03, 0.03]) T.box(0.006, 0.02, 0.028, 0x9a968c, { x, z }); } T.box(0.05, 0.026, 0.002, 0x2a4f9a, { x: 0, y: 0.03, z: 0.05 }); for (const x of [-0.02, 0.02]) T.cyl(0.0015, 0.0015, 0.03, 4, SOMBRE, { x, z: 0.05 }); T.ball(0.009, 0xf4f4f0, { x: 0.004, y: 0.062, z: 0.05, detail: 1 }); },
  // Bayonne
  arenes(T) { T.cyl(0.105, 0.11, 0.05, 24, 0xf4efe4); for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * PI * 2; T.box(0.012, 0.028, 0.006, 0xb8302a, { x: Math.sin(a) * 0.108, y: 0.006, z: Math.cos(a) * 0.108, ry: a }); } T.torus(0.098, 0.009, 6, 28, 0xc46a44, { y: 0.054, rx: PI / 2 }); T.cyl(0.086, 0.086, 0.002, 24, 0xd8cdb8, { y: 0.05 }); T.cyl(0.066, 0.066, 0.002, 24, 0xb8302a, { y: 0.052 }); T.cyl(0.06, 0.06, 0.003, 24, 0xe8c88c, { y: 0.052 }); },
  chateauVieux(T) { const c = 0xd4c8ae; T.box(0.11, 0.06, 0.1, c); T.box(0.09, 0.005, 0.08, 0xb8ac92, { y: 0.06 }); for (const s of [-1, 1]) for (const e of [-1, 1]) { T.cyl(0.021, 0.024, 0.085, 10, c, { x: s * 0.052, z: e * 0.047 }); T.cone(0.025, 0.036, 10, 0xb4603e, { x: s * 0.052, y: 0.085, z: e * 0.047 }); } T.box(0.018, 0.03, 0.004, 0x5c4a34, { z: 0.051 }); },
  rempart(T, l) { T.box(l, 0.03, 0.026, 0xcabfa6); T.box(l, 0.008, 0.05, 0x86b058, { y: 0.026, z: -0.008 }); for (let x = -l / 2 + 0.03; x < l / 2; x += 0.055) T.miniTree(x, -0.014, 0.5, 0x5f8f3c, 0.034); },
  halles(T) { T.box(0.13, 0.036, 0.075, 0xb8302a); fen(T, 0.13, 0.036, 0.075, 6, 1, 0, 0xf0e8d8); toit(T, 0.13, 0.075, 0.036, 0.026, 0x8a96a2); T.box(0.09, 0.012, 0.02, 0xd8e4ec, { y: 0.054 }, 'winWarm'); toit(T, 0.09, 0.02, 0.066, 0.01, 0x8a96a2); },
  // Brest
  chateauBrest(T) { const g = 0xb0b0b2, r = 0x4b5562; T.box(0.26, 0.022, 0.17, 0x8e929a); T.box(0.23, 0.05, 0.14, g, { y: 0.022 }); T.box(0.19, 0.004, 0.1, 0xc4c2b8, { y: 0.072 }); T.box(0.1, 0.045, 0.045, 0xc8c6c4, { x: -0.03, y: 0.072, z: -0.02 }); fen(T, 0.1, 0.045, 0.045, 5, 2, 0.072, 0x7f9ab0, -0.03, -0.02); toit(T, 0.1, 0.045, 0.117, 0.03, r, -0.03, -0.02); for (const [x, z, k] of [[-0.11, 0.065, 1], [0.11, 0.065, 1.15], [-0.11, -0.065, 0.95], [0.11, -0.065, 1], [0.02, 0.07, 0.9]]) { T.cyl(0.024, 0.029, 0.095 * k, 12, g, { x, z }); T.cyl(0.027, 0.025, 0.01, 12, 0x94969c, { x, y: 0.095 * k, z }); T.cone(0.026, 0.036, 12, r, { x, y: 0.095 * k + 0.01, z }); } },
  tourTanguy(T) { T.cyl(0.038, 0.045, 0.02, 12, 0x94969c); T.cyl(0.028, 0.033, 0.1, 12, 0xb8b6b2, { y: 0.016 }); T.cyl(0.033, 0.03, 0.012, 12, 0x94969c, { y: 0.114 }); T.cone(0.032, 0.055, 12, 0x46525f, { y: 0.126 }); T.box(0.008, 0.014, 0.004, SOMBRE, { y: 0.07, z: 0.031 }); },
  capucins(T) { const c = 0xc8c2b6; for (let i = -1; i <= 1; i++) { T.box(0.062, 0.05, 0.17, c, { x: i * 0.064 }); T.gable(0.066, 0.024, 0.172, i ? 0x8fb4cc : 0x5c6874, { x: i * 0.064, y: 0.05 }, i ? 'winWarm' : 'solid'); T.box(0.03, 0.034, 0.004, 0x7f9ab0, { x: i * 0.064, y: 0.004, z: 0.086 }, 'winWarm'); } },
  telepherique(T, x1, z1) { const l = Math.hypot(x1, z1); for (const [x, z] of [[0, 0], [x1, z1]]) { for (const s of [-1, 1]) T.rod(x + s * 0.012, 0, z, x + s * 0.004, 0.19, z, 0.004, 0.003, 0xe8ecf0); T.box(0.022, 0.008, 0.022, 0xd8433a, { x, y: 0.186, z }); } T.rod(0, 0.192, 0, x1, 0.192, z1, 0.0012, 0.0012, 0x3a3e48); for (const k of [0.32, 0.66]) { T.cyl(0.001, 0.001, 0.018, 4, SOMBRE, { x: x1 * k, y: 0.174, z: z1 * k }); T.box(0.014, 0.016, 0.022, 0xf4f6f8, { x: x1 * k, y: 0.158, z: z1 * k, ry: Math.atan2(x1 / l, z1 / l) }, 'winWarm'); } },
  hotelVilleBrest(T) { const c = 0xf0eeea; T.box(0.2, 0.07, 0.05, c); fen(T, 0.2, 0.07, 0.05, 10, 3, 0, 0x86a4bc); T.box(0.206, 0.006, 0.056, 0xfafaf6, { y: 0.07 }); T.box(0.04, 0.09, 0.056, c); T.box(0.044, 0.006, 0.06, 0xfafaf6, { y: 0.09 }); T.box(0.014, 0.045, 0.014, c, { y: 0.096 }); for (const s of [-1, 1]) T.box(0.012, 0.03, 0.002, [0x2a4f9a, 0xd8433a][(s + 1) / 2], { x: s * 0.03, y: 0.03, z: 0.029 }); },
  obelisque(T) { T.box(0.16, 0.004, 0.09, 0xdcd8cc); T.box(0.024, 0.014, 0.024, 0xb8b6b2, { y: 0.004 }); T.tronc(0.013, 0.12, 0.013, 0.007, 0.007, 0xd48a84, { y: 0.018 }); T.cone(0.005, 0.01, 4, 0xd48a84, { y: 0.138, ry: PI / 4 }); for (const s of [-1, 1]) T.box(0.036, 0.003, 0.05, 0x5cc4dc, { x: s * 0.052, y: 0.003 }, 'water'); },
  oceanopolis(T) { const c = 0xf4f6f8; T.tronc(0.14, 0.04, 0.09, 0.12, 0.06, c, {}); T.cone(0.05, 0.06, 5, c, { x: 0.04, y: 0.02 }); T.box(0.13, 0.014, 0.094, 0x6fa8c8, { y: 0.008 }, 'winWarm'); T.cyl(0.03, 0.03, 0.006, 14, 0x3f9ac0, { x: -0.04, y: 0.04 }, 'water'); },
};

export { toit, croupe, fen, fen4, porte, coupole, verre, antenne, technique, jardin, statue, bateau };

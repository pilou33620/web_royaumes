// Spécialités de la famille « mobilite » (quartier moderne : transports, le pôle de transports). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : Base « Pôle de transports » au niveau 3 : 600 emplois, transport 7 500, trafic [−1, 2] (une intensité négative efface les camions et les voitures).
// Comme residentiel.js : chaque spécialité pose deux bâtiments-décors ('d:…') dans ses secteurs et laisse le troisième libre (la gare
// routière de la base s'y pose). Dessinés à l'échelle des immeubles natifs, façade vers +z (le carrefour), puis grossis de K/RS :
// le quartier les repose en miniature (× rs de la base, voir QUARTIERS dans Quartiers.js) ; K : un peu plus grands que nature, pour
// remplir leur secteur (la base n'a pas de petits bâtiments de remplissage, décor « degage »).
import { specialite, OUTILS } from '../Quartiers.js';
import { nouveauModele, windows, geoDe, fromTris, trajet, animer, lamp, bench, METAL } from '../models.js';

const { MOB, bus, incruster, passant, auto, taille } = OUTILS;
const RS = 0.42, K = 1.3, PI = Math.PI;
const BLANC = 0xf6f6f2, BETON = 0xd6d2ca, SOMBRE = 0x2a2a30, VITRE = 0x2a3442, VERRE = 0xbfe2f2, ENROBE = 0x5a5c62, HERBE = 0x86b85a, LUM = 0xfff0c8;
const decor = (nom, f) => OUTILS.decor(nom, (m, ep, rng) => { const t = nouveauModele(); f(t, rng); incruster(m, t, 0, 0, K / RS, 0, 0); });
const B = (m, w, h, d, c, x, z, y = 0, ry = 0) => m.body.box(w, h, d, c, { x, y, z, ry });
/** Le sol du secteur (cerf-volant entre deux rues : pointe (0, 0,3), côtés (±0,28, −0,04), fond (0, −0,24)). */
const sol = (m, c) => { const T = [0, 0.002, 0.28], G = [-0.27, 0.002, -0.04], D = [0.27, 0.002, -0.04], A = [0, 0.002, -0.23]; m.body.add(fromTris([T, D, A, T, A, G, T, A, D, T, G, A]), c); };
const arbre = (m, x, z, s = 1) => { m.body.cyl(0.005 * s, 0.007 * s, 0.05 * s, 5, 0x7a5236, { x, y: 0, z }); m.body.ball(0.032 * s, 0x6c9c3a, { x, y: 0.07 * s, z }, 1); };
/** Une pièce qui fait l'aller-retour sur pts (flip : demi-tour au bout, sinon elle repart en arrière, comme une rame réversible). */
const va = (m, geo, pts, v, flip = true, y = 0.004) => animer(m, 'mob' + m.parts.length, geo, trajet(pts, v, y, { flip }));
const gens = (m, pts, k, v = 0.02) => va(m, taille(passant([0xd8433a, 0x3a6fd8, 0xf2c94c, 0x3fa86b, 0x2f3446][k % 5]), MOB), pts, v + k * 0.003);
/** Le point (lx, lz) d'un segment de (x0, z0) à (x1, z1) : l en long (0 → 1), d en travers. */
const sur = (x0, z0, x1, z1, l, d = 0) => { const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L; return [x0 + (x1 - x0) * l + nx * d, z0 + (z1 - z0) * l + nz * d]; };
/** Une voie ferrée de (x0, z0) à (x1, z1) : ballast (ou gazon), deux rails ; caténaire (poteaux d'un côté, fil au-dessus) si cat. */
function voie(m, x0, z0, x1, z1, { herbe = false, cat = true, y = 0 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), [cx, cz] = sur(x0, z0, x1, z1, 0.5);
  B(m, L, 0.003, 0.046, herbe ? HERBE : 0x8a8478, cx, cz, y, ry);
  for (const s of [-1, 1]) { const [x, z] = sur(x0, z0, x1, z1, 0.5, s * 0.011); B(m, L, 0.004, 0.003, METAL, x, z, y + 0.003, ry); }
  if (!cat) return;
  const n = Math.max(2, Math.round(L / 0.09));
  for (let k = 0; k <= n; k++) { const [x, z] = sur(x0, z0, x1, z1, k / n, 0.03), [ax, az] = sur(x0, z0, x1, z1, k / n, 0.0); m.body.cyl(0.0025, 0.003, 0.08, 4, 0x8a8f99, { x, y, z }); m.body.seg([x, y + 0.075, z], [ax, y + 0.075, az], 0.0015, 0x8a8f99); }
  B(m, L, 0.0015, 0.0015, SOMBRE, cx, cz, y + 0.07, ry);                                            // le fil de contact
}
/** Une rame (tram ou métro), nez vers +z : n caisses de longueur l, c la couleur de la livrée ; pantographe pour le tram. */
const rame = (c, n = 3, l = 0.07, tram = true) => geoDe(g => {
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * (l + 0.005);
    g.box(0.028, 0.036, l, tram ? BLANC : 0xd8dce2, { y: 0.006, z }); g.box(0.029, 0.014, l * 0.9, VITRE, { y: 0.022, z }); g.box(0.029, 0.007, l, c, { y: 0.008, z });
    if (i < n - 1) g.box(0.024, 0.03, 0.006, SOMBRE, { y: 0.008, z: z + l / 2 + 0.0025 });         // l'intercirculation
  }
  for (const s of [-1, 1]) { const z = s * (n * (l + 0.005) / 2); g.box(0.026, 0.03, 0.006, tram ? c : 0xd8dce2, { y: 0.008, z }); g.box(0.022, 0.014, 0.007, VITRE, { y: 0.022, z }); } // les nez
  if (tram) { g.seg([0, 0.042, -0.01], [0, 0.066, 0.006], 0.0015, SOMBRE); g.box(0.02, 0.002, 0.004, SOMBRE, { y: 0.066, z: 0.006 }); }
});
/** Un vélo (roues dans le plan x = 0, avant en +z) : c la couleur du cadre. */
const veloG = (c, cycliste) => geoDe(g => {
  for (const z of [-0.009, 0.009]) g.cyl(0.0065, 0.0065, 0.002, 8, SOMBRE, { y: 0.0065, z, rz: PI / 2 }); g.seg([0, 0.008, -0.009], [0, 0.014, 0.007], 0.0018, c); g.box(0.008, 0.0015, 0.0015, SOMBRE, { y: 0.017, z: 0.008 });
  if (cycliste) { g.box(0.007, 0.014, 0.006, cycliste, { y: 0.016, z: -0.002, rx: 0.3 }); g.ball(0.0045, 0xf0c8a0, { y: 0.034, z: 0.002 }); } // (à l'échelle des passants)
});
const velo = (m, x, z, ry, c) => incruster(m, { body: veloG(c) }, x, z, 1.5, ry, 0); // (un peu grossis : lisibles de loin)
/** Un abribus : toit plat sur deux poteaux, paroi vitrée au dos, banc, plan lumineux. */
function abri(m, x, z, ry = 0, w = 0.07) {
  const p = (lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  for (const s of [-1, 1]) { const [px, pz] = p(s * w / 2, -0.008); m.body.box(0.004, 0.04, 0.004, 0xb8bcc6, { x: px, y: 0, z: pz }); }
  const [bx, bz] = p(0, -0.012), [tx, tz] = p(0, 0.0), [lx, lz] = p(w / 2 + 0.008, -0.008);
  m.win.box(w, 0.032, 0.002, VERRE, { x: bx, y: 0.006, z: bz, ry }); m.body.box(w + 0.01, 0.004, 0.026, BLANC, { x: tx, y: 0.04, z: tz, ry });
  m.body.box(w * 0.7, 0.004, 0.008, 0x8a6a4a, { x: tx, y: 0.012, z: tz, ry }); m.neon.box(0.012, 0.03, 0.004, LUM, { x: lx, y: 0.008, z: lz, ry });
}

// ── Bus : dépôt à sheds, station de bus articulés ──
const LIGNES = [0xd8433a, 0x2f8fd0, 0x3fa86b, 0xf2b033];
decor('mobDepotBus', (m) => { // le dépôt : hangar à toit en sheds, portes ouvertes, bus garés devant, portique de lavage ; un bus sort
  sol(m, BETON); const z0 = -0.1, w = 0.34, d = 0.14, h = 0.08;
  B(m, w, h, d, 0xc8ccd2, 0, z0); B(m, w + 0.004, 0.012, d + 0.004, 0x2f8fd0, 0, z0, h - 0.016);
  for (let k = 0; k < 5; k++) { const x = -w / 2 + (k + 0.5) * w / 5; m.body.box(w / 5, 0.006, d * 0.62, 0x9aa0aa, { x, y: h + 0.016, z: z0 - d * 0.18, rx: -0.5 }); m.win.box(w / 5 - 0.004, 0.03, 0.003, VERRE, { x, y: h, z: z0 + d * 0.08 }); } // les sheds
  for (let k = 0; k < 4; k++) { const x = -0.12 + k * 0.08; B(m, 0.05, 0.05, 0.004, 0x3a3d44, x, z0 + d / 2 + 0.001); B(m, 0.054, 0.004, 0.006, 0xf2b033, x, z0 + d / 2 + 0.002, 0.05); }
  B(m, 0.36, 0.002, 0.16, ENROBE, 0, 0.06, 0.002);
  for (let k = 0; k < 3; k++) incruster(m, { body: bus(LIGNES[k]) }, -0.12 + k * 0.08, 0.06, 1, PI, 0.004); // garés devant leurs portes
  va(m, bus(LIGNES[3]), [[0.12, -0.02], [0.12, 0.1], [0.04, 0.27]], 0.03);                            // un bus qui part en ligne
  const px = 0.21, pz = 0.08; for (const s of [-1, 1]) B(m, 0.004, 0.06, 0.06, 0x8a8f99, px + s * 0.022, pz); B(m, 0.05, 0.006, 0.064, 0x8a8f99, px, pz, 0.06); // le portique de lavage
  for (const s of [-1, 1]) animer(m, 'brosse' + s, geoDe(g => { g.cyl(0.008, 0.008, 0.05, 8, 0x3a6fd8); for (let k = 0; k < 4; k++) g.box(0.02, 0.05, 0.002, 0x5a9ae8, { ry: k * PI / 4 }); }), { pivot: [px + s * 0.012, 0.006, pz], speed: 5 * s });
  B(m, 0.02, 0.03, 0.012, 0xe8e6e0, -0.2, 0.1); m.neon.box(0.02, 0.006, 0.013, 0x5aff8a, { x: -0.2, y: 0.03, z: 0.1 }); // la pompe (biogaz)
  arbre(m, -0.2, -0.16); arbre(m, 0.2, -0.16, 0.9); lamp(m, -0.17, 0.16, 0, 0.1);
});
decor('mobBhns', (m) => { // la station des bus articulés : couloir réservé rouge, quai central et ses abribus vitrés, un articulé à quai, un autre qui passe
  sol(m, 0xcfcac0); B(m, 0.54, 0.002, 0.13, 0xa04a3a, 0, 0.0, 0.002); B(m, 0.54, 0.001, 0.004, BLANC, 0, -0.032, 0.004); B(m, 0.54, 0.001, 0.004, BLANC, 0, 0.032, 0.004);
  B(m, 0.3, 0.012, 0.04, BETON, 0, 0.09); abri(m, -0.07, 0.096, PI); abri(m, 0.07, 0.096, PI);        // le quai, ses abris (dos à la ville)
  m.body.cyl(0.004, 0.004, 0.12, 6, 0xd8dce2, { x: 0.17, y: 0, z: 0.1 }); m.neon.box(0.04, 0.05, 0.006, 0xa04a3a, { x: 0.17, y: 0.1, z: 0.1 }); // la borne du BHNS
  incruster(m, { body: bus(0xa04a3a, 0.18) }, -0.02, 0.05, 1, -PI / 2, 0.004);                        // à quai
  va(m, bus(0xa04a3a, 0.18), [[0.32, -0.016], [-0.32, -0.016]], 0.045);                              // un autre qui passe
  for (let k = 0; k < 5; k++) gens(m, [[-0.12 + k * 0.05, 0.1], [-0.1 + k * 0.05, 0.2]], k);
  B(m, 0.24, 0.05, 0.08, 0xe8e4dc, 0, -0.15); windows(m, 0.24, 0.05, 0.08, 0, 6, 1, { z: -0.15 }); B(m, 0.25, 0.008, 0.09, 0xa04a3a, 0, -0.15, 0.05); // l'agence commerciale
  arbre(m, -0.2, 0.14, 0.9); arbre(m, 0.22, 0.14, 0.9); lamp(m, -0.24, 0.06, 0, 0.1); lamp(m, 0.24, 0.06, 0, 0.1);
});

// ── Tram : dépôt et atelier, station sur voie engazonnée ──
const VERT = 0x3fa86b;
decor('mobDepotTram', (m) => { // le remisage : grande halle à toit cintré ouverte sur ses voies, caténaires, deux rames garées, une rame qui sort
  sol(m, BETON); const z0 = -0.12;
  m.body.cyl(0.11, 0.11, 0.34, 16, 0xb8c4cc, { x: 0, y: 0.03, z: z0, rz: PI / 2, sx: 1, sz: 0.55 });   // la halle cintrée
  for (const s of [-1, 1]) B(m, 0.004, 0.03, 0.12, 0x9aa4ae, s * 0.17, z0);
  B(m, 0.34, 0.03, 0.12, 0x9aa4ae, 0, z0); B(m, 0.346, 0.004, 0.124, VERT, 0, z0, 0.03);
  for (let k = 0; k < 3; k++) { const x = -0.1 + k * 0.1; B(m, 0.07, 0.06, 0.003, 0x34373e, x, z0 + 0.061); voie(m, x, z0 + 0.06, x, 0.2, { cat: k !== 1 }); } // trois voies qui sortent
  incruster(m, { body: rame(VERT, 2) }, -0.1, 0.06, 1, 0, 0.004); incruster(m, { body: rame(VERT, 2) }, 0.1, 0.03, 1, 0, 0.004);
  va(m, rame(VERT, 2), [[0, -0.04], [0, 0.2]], 0.02, false);                                          // une rame sort et rentre
  B(m, 0.06, 0.06, 0.06, 0xe8e4dc, 0.21, 0.0); B(m, 0.064, 0.006, 0.064, VERT, 0.21, 0.0, 0.06); windows(m, 0.06, 0.06, 0.06, 0, 2, 2, { x: 0.21, z: 0.0 }); // le poste de commande
  m.body.cyl(0.002, 0.002, 0.06, 4, 0x8a8f99, { x: -0.21, y: 0, z: 0.02 }); m.neon.box(0.01, 0.01, 0.01, 0xff3b3b, { x: -0.21, y: 0.06, z: 0.02 }); // le signal
  arbre(m, -0.2, -0.16, 0.9);
});
decor('mobStationTram', (m) => { // la station : voie double engazonnée, quais et abris, caténaires, une rame qui glisse
  sol(m, 0xcfcac0);
  for (const dz of [-0.03, 0.03]) voie(m, -0.3, dz, 0.3, dz, { herbe: true, cat: false });
  for (const x of [-0.24, -0.12, 0, 0.12, 0.24]) { for (const s of [-1, 1]) m.body.cyl(0.0025, 0.003, 0.08, 4, 0x8a8f99, { x, y: 0, z: s * 0.065 }); B(m, 0.003, 0.003, 0.13, 0x8a8f99, x, 0, 0.078); } // portiques de caténaire
  for (const dz of [-0.03, 0.03]) B(m, 0.6, 0.0015, 0.0015, SOMBRE, 0, dz, 0.07);
  for (const s of [-1, 1]) { B(m, 0.24, 0.012, 0.03, BETON, 0, s * 0.08); abri(m, -0.05, s * 0.088, s > 0 ? PI : 0); abri(m, 0.07, s * 0.088, s > 0 ? PI : 0); }
  m.neon.box(0.02, 0.008, 0.004, VERT, { x: 0.15, y: 0.03, z: 0.08 });
  va(m, rame(VERT, 3), [[-0.34, 0.03], [0.34, 0.03]], 0.04, false, 0.004);                           // la rame glisse dans les deux sens
  incruster(m, { body: rame(VERT, 3) }, 0.0, -0.03, 1, PI / 2, 0.004);                                // une autre à quai
  for (let k = 0; k < 4; k++) gens(m, [[-0.1 + k * 0.06, 0.095], [-0.06 + k * 0.04, 0.2]], k + 1);
  B(m, 0.2, 0.004, 0.06, HERBE, 0, -0.15); for (const x of [-0.08, 0, 0.08]) arbre(m, x, -0.15); arbre(m, -0.2, 0.15, 0.9); arbre(m, 0.2, 0.15, 0.9);
});

// ── Métro : station et ses bouches, viaduc et trémie ──
const ROUGE = 0xd8303a;
/** Un « M » lumineux (dans le plan z, face +z) de hauteur s. */
const lettreM = (m, x, y, z, s, c = 0xf2c94c) => { for (const dx of [-0.35, 0.35]) m.neon.box(s * 0.16, s, 0.004, c, { x: x + dx * s, y, z }); for (const k of [-1, 1]) m.neon.box(s * 0.14, s * 0.6, 0.004, c, { x: x + k * s * 0.15, y: y + s * 0.28, z, rz: k * 0.6 }); };
/** Une bouche de métro : trémie d'escalier bordée de garde-corps, marches, mât « M ». */
function bouche(m, x, z, ry = 0) {
  const R = (lx, lz) => ({ x: x + lx * Math.cos(ry) + lz * Math.sin(ry), z: z - lx * Math.sin(ry) + lz * Math.cos(ry) });
  m.body.box(0.05, 0.003, 0.07, 0x34373e, { ...R(0, 0), y: 0, ry }); for (let k = 0; k < 5; k++) m.body.box(0.044, 0.002, 0.004, 0x6a6e78, { ...R(0, -0.025 + k * 0.012), y: 0.003, ry });
  for (const s of [-1, 1]) m.body.box(0.003, 0.02, 0.07, 0x3a5a4a, { ...R(s * 0.026, 0), y: 0, ry }); m.body.box(0.055, 0.02, 0.003, 0x3a5a4a, { ...R(0, -0.036), y: 0, ry });
  const p = R(0.032, 0.03); m.body.cyl(0.0025, 0.0025, 0.07, 4, 0x3a5a4a, { ...p, y: 0 }); m.neon.box(0.022, 0.022, 0.022, ROUGE, { ...p, y: 0.07 }); lettreM(m, p.x, 0.074, p.z + 0.012, 0.012, BLANC);
}
decor('mobMetroStation', (m) => { // la salle d'échanges vitrée au grand « M », deux bouches, le puits d'aération à persiennes
  sol(m, 0xd2cec6); const z0 = -0.1;
  B(m, 0.22, 0.1, 0.12, 0xe6eaee, -0.02, z0); m.win.box(0.222, 0.07, 0.122, VERRE, { x: -0.02, y: 0.012, z: z0 }); B(m, 0.24, 0.012, 0.14, BLANC, -0.02, z0, 0.1);
  B(m, 0.07, 0.07, 0.006, ROUGE, -0.02, z0 + 0.065, 0.06); lettreM(m, -0.02, 0.075, z0 + 0.07, 0.04);  // le grand M en façade
  m.body.cyl(0.005, 0.005, 0.2, 6, 0xd8dce2, { x: 0.15, y: 0, z: 0.05 }); B(m, 0.06, 0.06, 0.008, ROUGE, 0.15, 0.05, 0.17); lettreM(m, 0.15, 0.18, 0.055, 0.035); // le totem
  bouche(m, -0.12, 0.08, PI); bouche(m, 0.06, 0.12, PI);
  const vx = 0.17, vz = -0.13; B(m, 0.08, 0.04, 0.06, 0x8a8f99, vx, vz); for (let k = 0; k < 6; k++) B(m, 0.074, 0.003, 0.054, SOMBRE, vx, vz, 0.042 + k * 0.004); // le puits d'aération
  B(m, 0.03, 0.05, 0.03, 0x9aa0aa, vx, vz, 0.066); for (let k = 0; k < 4; k++) B(m, 0.032, 0.004, 0.032, SOMBRE, vx, vz, 0.075 + k * 0.01);
  for (let k = 0; k < 6; k++) gens(m, [[-0.12 + (k % 2) * 0.18, 0.08 + (k % 2) * 0.04], [-0.06 + k * 0.03, 0.22]], k, 0.018);
  arbre(m, -0.21, -0.02, 0.9); bench(m, -0.02, 0.14, 0); lamp(m, 0.2, 0.15, 0, 0.1);
});
decor('mobMetroViaduc', (m) => { // la ligne aérienne : un viaduc de béton sur piles, une rame qui le parcourt, la trémie où la voie plonge sous terre
  sol(m, 0xc8c4bc); const H = 0.09, x0 = -0.3, x1 = 0.12, z = 0.0;
  for (let x = x0 + 0.03; x < x1; x += 0.07) { B(m, 0.02, H, 0.03, BETON, x, z); B(m, 0.03, 0.01, 0.06, BETON, x, z, H - 0.01); } // les piles
  B(m, x1 - x0, 0.016, 0.06, 0xdcd8d0, (x0 + x1) / 2, z, H); voie(m, x0, z, x1, z, { cat: false, y: H + 0.016 });
  for (const s of [-1, 1]) B(m, x1 - x0, 0.01, 0.003, 0x8a8f99, (x0 + x1) / 2, z + s * 0.03, H + 0.016);
  const L = 0.2, a = Math.atan2(H + 0.016, L); m.body.box(Math.hypot(L, H), 0.012, 0.06, 0xdcd8d0, { x: x1 + L / 2, y: (H + 0.016) / 2 - 0.006, z, rz: -a }); // la rampe
  B(m, 0.07, 0.003, 0.07, 0x34373e, x1 + L + 0.02, z); for (const s of [-1, 1]) B(m, 0.08, 0.02, 0.008, BETON, x1 + L + 0.02, z + s * 0.035); // la trémie
  B(m, 0.012, 0.04, 0.08, BETON, x1 + L + 0.06, z, 0); B(m, 0.004, 0.026, 0.05, SOMBRE, x1 + L + 0.053, z);
  va(m, rame(ROUGE, 3, 0.06, false), [[x0 + 0.03, z], [x1 - 0.1, z]], 0.035, false, H + 0.02);      // la rame va et vient sur le viaduc
  B(m, 0.18, 0.004, 0.08, HERBE, -0.06, -0.13); for (const x of [-0.13, 0.0]) arbre(m, x, -0.13, 1.1); arbre(m, 0.2, -0.1, 0.9);
  for (const x of [-0.2, -0.06]) incruster(m, { body: auto([0x3a6fd8, 0xf2f0ea][x < -0.1 ? 0 : 1]) }, x, 0.1, MOB, PI / 2, 0.004); // stationnement sous le viaduc
});

// ── Vélo : vélostation et libre-service, voie verte ──
const BOIS = 0xc68f5c, BOIS2 = 0x9a6a3e, TOITV = 0x8fb63c, CADRES = [0xd8433a, 0x3a6fd8, 0xf2c94c, 0x3fa86b, 0x2f3446, 0xf07a2e];
decor('mobVelostation', (m, rng) => { // la consigne à vélos en bois et verre, toit végétalisé, enseigne verte ; les arceaux pleins ; la station en libre-service
  sol(m, 0xd8d0c0); const z0 = -0.1;
  B(m, 0.24, 0.06, 0.1, BOIS, -0.03, z0); m.win.box(0.2, 0.04, 0.102, VERRE, { x: -0.03, y: 0.01, z: z0 }); B(m, 0.25, 0.01, 0.11, TOITV, -0.03, z0, 0.06);
  for (let k = 0; k <= 12; k++) B(m, 0.003, 0.06, 0.003, BOIS2, -0.15 + k * 0.02, z0 + 0.052);          // les lames de bois
  m.neon.box(0.08, 0.016, 0.004, 0x3fc86b, { x: -0.03, y: 0.044, z: z0 + 0.055 });
  for (let k = 0; k < 6; k++) velo(m, -0.12 + k * 0.03, z0 + 0.03, 0, CADRES[k]);                      // derrière la vitre
  for (let r = 0; r < 2; r++) for (let k = 0; k < 9; k++) { const x = -0.18 + k * 0.026, zz = 0.04 + r * 0.05; m.body.box(0.002, 0.012, 0.012, METAL, { x, y: 0, z: zz }); if (rng() < 0.8) velo(m, x, zz, 0, CADRES[Math.floor(rng() * CADRES.length)]); } // les arceaux
  B(m, 0.012, 0.04, 0.012, 0x3fa86b, 0.12, 0.06); m.neon.box(0.01, 0.01, 0.002, 0x5aff8a, { x: 0.12, y: 0.03, z: 0.067 });      // la borne du libre-service
  for (let k = 0; k < 5; k++) { const x = 0.15 + k * 0.022; m.body.box(0.004, 0.014, 0.004, 0x8a8f99, { x, y: 0, z: 0.06 }); velo(m, x, 0.06 + 0.01, 0, 0x3fa86b); }
  B(m, 0.012, 0.03, 0.012, 0x8a8f99, 0.2, -0.06); m.body.box(0.03, 0.003, 0.003, 0x8a8f99, { x: 0.2, y: 0.03, z: -0.06 }); // la station de gonflage
  arbre(m, 0.18, -0.15, 0.9); arbre(m, -0.2, 0.14, 0.8);
});
decor('mobVoieVerte', (m) => { // la voie verte : pelouse plantée, piste à double sens, cyclistes, trottinettes, banc et atelier de réparation
  sol(m, HERBE); const ry = -0.35;
  m.body.box(0.6, 0.003, 0.05, 0xc87a5a, { x: 0, y: 0.002, z: 0.02, ry }); m.body.box(0.6, 0.001, 0.003, BLANC, { x: 0, y: 0.005, z: 0.02, ry }); // la piste et sa ligne
  m.body.box(0.6, 0.003, 0.03, 0xd8ccb0, { x: 0.02, y: 0.002, z: -0.035, ry });                    // le chemin des piétons
  const P = (l, d) => [l * Math.cos(ry) + d * Math.sin(ry), -l * Math.sin(ry) + d * Math.cos(ry) + 0.02];
  for (let k = 0; k < 3; k++) {
    const d = (k % 2 ? 1 : -1) * 0.012, c = CADRES[k];
    va(m, veloG(c, CADRES[(k + 3) % 6]), [P(-0.28, d), P(0.28, d)], 0.03 + k * 0.006);              // les cyclistes
  }
  for (const l of [-0.2, 0, 0.2]) { const [x, z] = P(l, 0.06); m.body.cyl(0.005, 0.007, 0.05, 5, 0x7a5236, { x, y: 0, z }); m.body.ball(0.034, 0x5e9a3a, { x, y: 0.07, z }, 1); }
  for (const l of [-0.12, 0.1]) { const [x, z] = P(l, -0.08); arbre(m, x, z, 1.1); }
  { const [x, z] = P(-0.04, -0.07); bench(m, x, z, 0, ry); }
  { const [x, z] = P(0.06, -0.075); m.body.cyl(0.003, 0.003, 0.04, 4, 0x3a6fd8, { x, y: 0, z }); m.body.box(0.02, 0.004, 0.004, 0x3a6fd8, { x, y: 0.04, z }); } // l'atelier de réparation
  for (let k = 0; k < 3; k++) { const [x, z] = P(0.18 + k * 0.014, -0.06); m.body.box(0.004, 0.003, 0.016, 0x3fc8a8, { x, y: 0.002, z, ry }); m.body.box(0.002, 0.024, 0.002, SOMBRE, { x, y: 0.002, z, ry }); } // trottinettes
  gens(m, [P(-0.26, -0.035), P(0.26, -0.035)], 2, 0.015);
});

// ── Inscription : règles (voir LISEZMOI.md) et dessin de chaque spécialité ──
const sp = (id, nom, r, regles) => specialite('transports', id, { nom, ...regles, r: [...r, null] });
sp('bus', 'Dépôt de bus', ['d:mobDepotBus', 'd:mobBhns'], {
  icone: '🚌',
  cout: 2500, entretien: 50, tech: null,
  plus: 'Des lignes de bus dans toute la ville : transport +3 000 et moins de voitures jusqu’à 2 cases, pour pas cher.',
  moins: 'Des bus au gazole : un peu de pollution et de bruit autour du dépôt.',
  effets: { emplois: 250, transport: 3000, conso: { elec: 2 } },
  voisinage: { trafic: [-1, 2], pollution: [1, 1], bruit: [1, 1] },
  profils: ['industrie', 'vin'],
});
sp('tram', 'Tramway', ['d:mobDepotTram', 'd:mobStationTram'], {
  icone: '🚊',
  cout: 7000, entretien: 120, tech: null,
  plus: 'Des rames électriques : transport +5 000, et les voitures s’effacent jusqu’à 2 cases (trafic −2), sans fumée.',
  moins: 'Rails et caténaires coûtent cher à poser et à entretenir, et les rames boivent de l’électricité.',
  effets: { emplois: 200, transport: 5000, conso: { elec: 8 } },
  voisinage: { trafic: [-2, 2] },
  profils: ['tourisme', 'chimie'],
});
sp('metro', 'Métro automatique', ['d:mobMetroStation', 'd:mobMetroViaduc'], {
  icone: '🚇',
  cout: 14000, entretien: 220, tech: 'informatique',
  plus: 'Sous terre et sans conducteur : transport +9 000, les voitures disparaissent jusqu’à 3 cases et l’air s’assainit autour (pollution −1).',
  moins: 'Très cher à creuser et à entretenir, et très gourmand en électricité.',
  effets: { emplois: 300, transport: 9000, conso: { elec: 15 } },
  voisinage: { trafic: [-3, 3], pollution: [-1, 2] },
  profils: ['savoir', 'electronique'],
});
sp('velo', 'Pôle vélo', ['d:mobVelostation', 'd:mobVoieVerte'], {
  icone: '🚲',
  cout: 1500, entretien: 20, tech: null,
  plus: 'Voie verte et vélos en libre-service : de la nature autour, des habitants plus heureux (loisirs +3) et quelques voitures en moins.',
  moins: 'Peu de capacité (transport +1 000) : il ne remplace pas un vrai transport en commun.',
  effets: { emplois: 40, transport: 1000, loisir: 3 },
  voisinage: { nature: [1, 1], trafic: [-1, 1] },
  profils: ['tourisme', 'savoir'],
});

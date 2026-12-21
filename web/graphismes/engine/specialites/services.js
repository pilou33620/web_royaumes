// Spécialités de la famille « services » (quartiers modernes : hopital, securite, dechets). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : Repères (TYPES, niveau 3) : hôpital santé [3, 3] et 900 emplois ; caserne sécurité [3, 3] ; pôle déchets 180 ♻️ par mois.
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { windows, lamp, bench, treeS, parking, floodlight, trajet, monte, animer as A, geoDe, ventilo, cabinet, car, planter, hedge, camion, crate, fenceHex, hazard, rot, DARKM, METAL } from '../models.js';

// Les pièces dessinées ici sont des décors (OUTILS.decor) posés dans la couronne comme 'd:<nom>' : dessinés à l'échelle des installations
// (≈ 1,3 de large, façade en +z, tournée vers le carrefour), incrustés en miniature dans les secteurs de l'emplacement.
const { decor } = OUTILS;
const Y = 0.012; // le dessus de la dalle des pièces
const BLANC = 0xfbfaf6, ROUGE = 0xe0453a, BLEU = 0x2a3f8f, GYRO = 0x3a8cff, VITRE = 0x2f3446, VERRE = 0xa9d3e2, BETON = 0xcfcac0;
const sol = (m, c, r = 0.6) => m.body.hexp(r, Y, c);
/** Bloc à toit plat : bandeau de couleur au sommet, fenêtres (cols × rows) sur les façades ±z. */
function bloc(m, w, h, d, c, bande, x, z, cols = 0, rows = 1, y = Y) {
  m.body.box(w, h, d, c, { x, y, z }); m.body.box(w + 0.016, 0.018, d + 0.016, bande, { x, y: y + h, z });
  if (cols) windows(m, w, h, d, y, cols, rows, { x, z });
}
/** Un repère local (x, z, ry) : b(w, h, d, couleur, ox, oy, oz) y pose une boîte (pour les véhicules garés ou animés). */
const cadre = (g, x, z, ry = 0, y = Y) => (w, h, d, c, ox = 0, oy = 0, oz = 0) => { const o = rot(ox, oz, ry); g.box(w, h, d, c, { x: x + o.x, y: y + oy, z: z + o.z, ry }); };
const roues = (b, w, L) => { for (const s of [-1, 1]) for (const z of [-L, L]) b(0.008, 0.02, 0.022, 0x26242a, s * w, 0, z); };
const ambulance = b => { b(0.06, 0.05, 0.13, BLANC, 0, 0.01); b(0.062, 0.012, 0.132, ROUGE, 0, 0.03); b(0.056, 0.02, 0.03, VITRE, 0, 0.036, 0.052); b(0.03, 0.008, 0.012, GYRO, 0, 0.06, 0.03); roues(b, 0.028, 0.04); };
const police = b => { b(0.055, 0.022, 0.11, 0xf4f4f6, 0, 0.008); b(0.057, 0.008, 0.07, BLEU, 0, 0.016); b(0.05, 0.02, 0.055, VITRE, 0, 0.03, -0.005); b(0.032, 0.006, 0.01, GYRO, 0, 0.05); roues(b, 0.026, 0.035); };
const fourgon = b => { b(0.065, 0.062, 0.14, 0xf4f4f6, 0, 0.01); b(0.067, 0.012, 0.142, BLEU, 0, 0.034); b(0.06, 0.022, 0.025, VITRE, 0, 0.044, 0.058); b(0.034, 0.008, 0.012, GYRO, 0, 0.072, 0.04); roues(b, 0.03, 0.045); };
const pompe = b => { // fourgon pompe-tonne : caisse rouge, bandes blanches, cabine vitrée, échelle à coulisse sur le toit
  b(0.075, 0.07, 0.19, 0xd8302a, 0, 0.012); b(0.077, 0.008, 0.192, BLANC, 0, 0.05); b(0.07, 0.026, 0.03, VITRE, 0, 0.05, 0.08);
  for (const s of [-1, 1]) b(0.006, 0.006, 0.15, 0xd8dce2, s * 0.022, 0.085, -0.02); b(0.034, 0.008, 0.012, GYRO, 0, 0.084, 0.07); roues(b, 0.034, 0.06);
};
const anime = (m, id, dessin, chemin, v, opts) => A(m, id, geoDe(g => dessin(cadre(g, 0, 0, 0, 0))), trajet(chemin, v, Y, opts));
const gyro = (m, id, x, y, z, c = GYRO) => A(m, id, geoDe(g => g.box(0.024, 0.008, 0.008, c, { x: 0.012 })), { glow: true, pivot: [x, y, z], speed: 8 });
const croix = (m, x, y, z, s = 0.12) => { for (const [w, d] of [[s, s * 0.32], [s * 0.32, s]]) m.neon.box(w, 0.01, d, ROUGE, { x, y, z }); };
/** Hélicoptère qui se pose et redécolle (x, z, du sol y0 à y1) : carlingue, poutre de queue, rotor qui tourne. */
function helico(m, id, x, z, y0, y1, c, w = 0.3) {
  const h = t => y0 + (y1 - y0) * (0.5 - 0.5 * Math.cos(t * w));
  A(m, id, geoDe(g => { g.ball(0.035, c, { sx: 0.9, sz: 1.5, y: 0.03 }, 1); g.box(0.012, 0.012, 0.1, c, { y: 0.03, z: -0.09 }); g.box(0.004, 0.03, 0.02, BLANC, { y: 0.035, z: -0.135 }); g.box(0.03, 0.016, 0.02, VITRE, { y: 0.034, z: 0.036 }); for (const s of [-1, 1]) g.box(0.004, 0.004, 0.07, DARKM, { x: s * 0.025, y: -0.008 }); }), monte(x, z, y0, y1, w));
  A(m, id + 'r', geoDe(g => { g.box(0.2, 0.003, 0.014, DARKM); g.box(0.014, 0.003, 0.2, DARKM); }), (t, o) => o.makeRotationY(t * 14).setPosition(x, h(t) + 0.07, z));
}
/** Hélisurface ronde (sol ou toit) : disque sombre, cercle et H blancs, balises vertes. */
function helisurface(m, x, z, y, r = 0.17) {
  m.body.cyl(r, r, 0.012, 16, 0x5a5f68, { x, y, z }); m.body.cyl(r * 0.82, r * 0.82, 0.003, 16, BLANC, { x, y: y + 0.012, z }); m.body.cyl(r * 0.74, r * 0.74, 0.004, 16, 0x5a5f68, { x, y: y + 0.012, z });
  for (const s of [-1, 1]) m.body.box(0.014, 0.004, 0.1, BLANC, { x: x + s * 0.035, y: y + 0.014, z }); m.body.box(0.07, 0.004, 0.014, BLANC, { x, y: y + 0.0145, z });
  for (let k = 0; k < 6; k++) m.neon.box(0.012, 0.01, 0.012, 0x5aff8a, { x: x + Math.cos(k * 1.047) * r, y: y + 0.012, z: z + Math.sin(k * 1.047) * r });
}
const marcheur = (m, id, c, chemin, v = 0.02) => A(m, id, geoDe(g => { g.box(0.012, 0.028, 0.009, c); g.ball(0.0075, 0xf0c8a0, { y: 0.036 }); }), trajet(chemin, v, Y));

// ── Hôpital ──────────────────────────────────────────────────
decor('svcUrgences', (m, ep, rng) => { // service des urgences : long bâtiment bas, auvent rouge des ambulances, enseigne, une ambulance qui part
  sol(m, 0xd8dbd4);
  bloc(m, 0.76, 0.32, 0.34, BLANC, ROUGE, 0, -0.2, 8, 3);
  bloc(m, 0.28, 0.12, 0.22, 0xe8f0f2, 0x3fb7a8, -0.2, -0.24, 3, 1, Y + 0.338); croix(m, 0.2, Y + 0.338, -0.22, 0.16);       // l'imagerie sur le toit, la croix
  m.neon.box(0.34, 0.036, 0.006, ROUGE, { y: Y + 0.17, z: -0.028 }); m.win.box(0.42, 0.1, 0.006, 0xcfeaf2, { y: Y, z: -0.028 }); // « URGENCES », portes vitrées
  m.body.box(0.62, 0.014, 0.22, ROUGE, { y: Y + 0.13, z: 0.08 }); for (const x of [-0.29, 0, 0.29]) m.body.box(0.012, 0.13, 0.012, BLANC, { x, y: Y, z: 0.18 });
  parking(m, -0.08, 0.1, Y, 0, 2); ambulance(cadre(m.body, -0.16, 0.1)); ambulance(cadre(m.body, -0.0, 0.1)); gyro(m, 'gyroU', -0.16, Y + 0.066, 0.13);
  anime(m, 'ambulanceU', ambulance, [[0.2, 0.08], [0.2, 0.36], [0.46, 0.42], [0.6, 0.22]], 0.07, { flip: false });
  hazard(m, 0.2, 0.3, Y, 0.18, Math.PI / 2); lamp(m, 0.42, 0.18, Y); lamp(m, -0.42, 0.18, Y); treeS(m, -0.5, 0.32, Y, rng); treeS(m, -0.3, 0.42, Y, rng); bench(m, -0.4, 0.3, Y);
  m.height = 0.5;
});
decor('svcHeliport', (m, ep, rng) => { // tour de traumatologie : hélisurface sur le toit (l'hélicoptère s'y pose), bloc opératoire devant
  sol(m, 0xd8dbd4); const H = 0.82, yt = Y + H + 0.018;
  bloc(m, 0.36, H, 0.34, BLANC, ROUGE, 0, -0.14, 4, 7); m.body.box(0.05, H, 0.006, ROUGE, { x: 0.12, y: Y, z: 0.032 });
  for (const [x, z] of [[-0.16, -0.3], [0.16, -0.3], [-0.16, 0.02], [0.16, 0.02]]) m.body.seg([x, Y + H, z], [x * 1.15, yt, z + (z < -0.1 ? -0.02 : 0.02)], 0.006, METAL);
  helisurface(m, 0, -0.14, yt, 0.2); helico(m, 'helicoT', 0, -0.14, yt + 0.015, yt + 0.5, 0xf2c230, 0.28);
  bloc(m, 0.56, 0.16, 0.2, 0xf4f3ee, 0x3fb7a8, 0, 0.2, 6, 1); ventilo(m, -0.18, Y + 0.18, 0.2, 'ventT', 0.03); cabinet(m, 0.4, -0.3, Y);
  treeS(m, 0.44, 0.3, Y, rng); treeS(m, -0.44, 0.3, Y, rng); lamp(m, 0.32, 0.4, Y);
  m.height = H + 0.12;
});
decor('svcBiotech', (m, ep, rng) => { // pôle de recherche clinique : deux ailes vitrées, passerelle, cuves cryogéniques, l'hélice d'ADN du parvis
  sol(m, 0xd6dccf);
  for (const [w, h, d, x, z] of [[0.32, 0.62, 0.3, -0.18, -0.18], [0.26, 0.4, 0.26, 0.24, -0.08]]) {
    m.body.box(w, h, d, VERRE, { x, y: Y, z }); for (let y = 0.07; y < h; y += 0.075) m.body.box(w + 0.006, 0.008, d + 0.006, BLANC, { x, y: Y + y, z });
    windows(m, w, h, d, Y, 5, Math.round(h / 0.075), { x, z }); m.body.box(w + 0.016, 0.016, d + 0.016, 0x3fb7a8, { x, y: Y + h, z });
  }
  m.body.box(0.16, 0.06, 0.08, VERRE, { x: 0.04, y: Y + 0.26, z: -0.1 }); m.body.box(0.17, 0.008, 0.09, BLANC, { x: 0.04, y: Y + 0.32, z: -0.1 }); // passerelle
  for (const x of [-0.26, -0.18, -0.1]) { m.body.cyl(0.026, 0.026, 0.09, 10, 0xe8ecf2, { x, y: Y + 0.636, z: -0.24 }); m.body.ball(0.026, 0xe8ecf2, { x, y: Y + 0.726, z: -0.24 }); } // cuves d'azote
  ventilo(m, 0.24, Y + 0.416, -0.12, 'ventB', 0.03);
  for (let k = 0; k < 16; k++) { const a = k * 0.62, y = Y + 0.02 + k * 0.02, p = [0, Math.PI].map(s => [0.26 + Math.cos(a + s) * 0.04, y, 0.3 + Math.sin(a + s) * 0.04]); // l'hélice d'ADN
    m.body.ball(0.013, 0xe2607e, { x: p[0][0], y, z: p[0][2] }); m.body.ball(0.013, 0x3fb7a8, { x: p[1][0], y, z: p[1][2] }); if (k % 2 === 0) m.body.seg(p[0], p[1], 0.003, BLANC); }
  m.body.cyl(0.07, 0.08, 0.02, 10, BETON, { x: 0.26, y: Y, z: 0.3 });
  bench(m, -0.2, 0.28, Y); planter(m, -0.36, 0.2, Y, rng); treeS(m, -0.45, 0.36, Y, rng); treeS(m, 0.5, 0.12, Y, rng); lamp(m, 0.06, 0.34, Y);
  m.height = 0.78;
});
decor('svcMaternite', (m, ep, rng) => { // maternité : façade blanche aux loggias rose, jaune et bleu ciel, entrée ronde vitrée, toit-jardin
  sol(m, 0xe2ddd2);
  bloc(m, 0.64, 0.42, 0.3, BLANC, 0xf2a6b8, 0, -0.18, 5, 4);
  const pastel = [0xf2a6b8, 0xf6d36b, 0x9fd0ee, 0xb9e0a8];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const x = -0.24 + c * 0.12, y = Y + 0.02 + r * 0.1;
    for (const s of [1, -1]) { if (s < 0 || r || c !== 2) { m.body.box(0.09, 0.07, 0.03, pastel[(r + c) % 4], { x, y, z: -0.18 + s * 0.162 }); m.win.box(0.05, 0.04, 0.004, 0xffe2a8, { x, y: y + 0.012, z: -0.18 + s * 0.178 }); } } } // (loggias aussi sur la face arrière, vue de l'extérieur de la case)
  m.body.cyl(0.09, 0.09, 0.12, 16, 0xcfeaf2, { y: Y, z: -0.01 }); m.body.cyl(0.11, 0.11, 0.016, 16, 0xf2a6b8, { y: Y + 0.12, z: -0.01 }); // l'entrée
  m.body.box(0.5, 0.012, 0.2, 0x7fae58, { y: Y + 0.438, z: -0.2 }); for (const x of [-0.18, 0, 0.18]) m.body.ball(0.03, 0x6c9c3a, { x, y: Y + 0.47, z: -0.2 }, 1); // toit-jardin
  marcheur(m, 'maman', 0xe2607e, [[-0.1, 0.14], [-0.4, 0.3], [-0.1, 0.44]], 0.015); marcheur(m, 'papa', 0x3a6fd8, [[0.1, 0.14], [0.36, 0.34]], 0.018);
  treeS(m, -0.48, 0.2, Y, rng); treeS(m, 0.48, 0.24, Y, rng); bench(m, 0.26, 0.2, Y); planter(m, -0.2, 0.14, Y, rng); lamp(m, 0.14, 0.36, Y);
  m.height = 0.52;
});
decor('svcPediatrie', (m, ep, rng) => { // pédiatrie : pavillon bas aux toits de couleur, aire de jeux (toboggan, balançoire, tourniquet), pelouse
  sol(m, 0xc6dca8);
  for (const [k, c] of [[0, 0xf6d36b], [1, 0x9fd0ee], [2, 0xb9e0a8]]) { const x = -0.28 + k * 0.26; bloc(m, 0.24, 0.18, 0.24, BLANC, c, x, -0.3, 3, 1); m.body.box(0.2, 0.05, 0.2, c, { x, y: Y + 0.198, z: -0.3 }); }
  m.body.box(0.5, 0.004, 0.32, 0x7aa8c8, { x: 0.02, y: Y, z: 0.22 });                                                       // sol souple de l'aire de jeux
  m.body.box(0.12, 0.016, 0.1, 0xe2d2a0, { x: -0.16, y: Y, z: 0.28 });                                                      // bac à sable
  m.body.box(0.04, 0.12, 0.04, ROUGE, { x: 0.06, y: Y, z: 0.12 }); m.body.seg([0.06, Y + 0.12, 0.14], [0.06, Y + 0.01, 0.3], 0.012, 0xf6d36b); // toboggan
  for (const s of [-1, 1]) { m.body.seg([0.2 + s * 0.06, Y, 0.18], [0.2 + s * 0.05, Y + 0.12, 0.2], 0.004, 0x3a6fd8); m.body.seg([0.2 + s * 0.06, Y, 0.22], [0.2 + s * 0.05, Y + 0.12, 0.2], 0.004, 0x3a6fd8); }
  m.body.seg([0.15, Y + 0.12, 0.2], [0.25, Y + 0.12, 0.2], 0.004, 0x3a6fd8);
  A(m, 'balancoire', geoDe(g => { for (const s of [-1, 1]) g.box(0.003, 0.08, 0.003, DARKM, { x: s * 0.012, y: -0.08 }); g.box(0.03, 0.005, 0.014, ROUGE, { y: -0.082 }); }), (t, o) => o.makeRotationX(Math.sin(t * 2.2) * 0.6).setPosition(0.2, Y + 0.12, 0.2));
  A(m, 'tourniquet', geoDe(g => { g.cyl(0.05, 0.05, 0.01, 8, 0xf6d36b); for (let k = 0; k < 4; k++) g.box(0.004, 0.03, 0.004, ROUGE, { x: Math.cos(k * 1.57) * 0.04, z: Math.sin(k * 1.57) * 0.04 }); }), { pivot: [-0.12, Y + 0.004, 0.12], speed: 1.5 });
  marcheur(m, 'enfant', 0xf2c94c, [[-0.24, 0.16], [-0.04, 0.34], [0.16, 0.36]], 0.03); marcheur(m, 'infirmier', 0x9fe0d0, [[-0.4, -0.12], [0.36, -0.12]], 0.02);
  hedge(m, -0.3, 0.42, 0.3, 0.42, Y); treeS(m, 0.46, 0.06, Y, rng); treeS(m, -0.48, 0.12, Y, rng); bench(m, 0.36, 0.3, Y, -0.6);
  m.height = 0.25;
});
decor('svcReeducation', (m, ep, rng) => { // centre de rééducation : pavillons bas bardés de bois en U autour d'un jardin, toits verts, promeneurs
  sol(m, 0xc6dca8);
  for (const [w, d, x, z] of [[0.64, 0.14, 0, -0.38], [0.14, 0.36, -0.32, -0.08], [0.14, 0.36, 0.32, -0.08]]) {
    bloc(m, w, 0.15, d, BLANC, 0xb88a5a, x, z, Math.round(Math.max(w, d) * 12), 1); m.body.box(w - 0.02, 0.012, d - 0.02, 0x7fae58, { x, y: Y + 0.168, z });
  }
  for (const [w, d] of [[0.03, 0.5], [0.42, 0.03]]) m.body.box(w, 0.003, d, 0xe8e0c8, { x: 0, y: Y, z: 0.0 });                // allées de gravier
  m.body.cyl(0.06, 0.06, 0.02, 12, BETON, { y: Y, z: 0 }); m.body.cyl(0.048, 0.048, 0.006, 12, 0x48c8e8, { y: Y + 0.016, z: 0 }); // bassin
  for (const s of [-1, 1]) { m.body.box(0.004, 0.04, 0.12, METAL, { x: s * 0.02 + 0.16, y: Y, z: 0.2 }); } // barres parallèles
  marcheur(m, 'patient', 0x9fd0ee, [[-0.18, 0.12], [-0.18, -0.16], [0.18, -0.16], [0.18, 0.12]], 0.01); marcheur(m, 'kine', 0x9fe0d0, [[0.0, 0.3], [0.0, -0.2]], 0.012);
  for (const [x, z] of [[-0.14, 0.14], [0.14, -0.2], [-0.48, 0.3], [0.48, 0.3], [0.0, 0.46]]) treeS(m, x, z, Y, rng);
  bench(m, -0.08, -0.12, Y); bench(m, 0.1, 0.12, Y, Math.PI); lamp(m, 0.24, 0.36, Y);
  m.height = 0.22;
});
decor('svcBalneo', (m, ep, rng) => { // balnéothérapie : halle vitrée à verrières, bassin extérieur à lignes d'eau, transats
  sol(m, 0xe2ddd2);
  m.body.box(0.5, 0.2, 0.28, VERRE, { y: Y, z: -0.24 }); for (let k = 0; k < 6; k++) m.body.box(0.008, 0.2, 0.284, BLANC, { x: -0.25 + k * 0.1, y: Y, z: -0.24 });
  for (let k = 0; k < 5; k++) m.body.roof(0.09, 0.3, 0.05, 0xe8eef2, { x: -0.2 + k * 0.1, y: Y + 0.2, z: -0.24, ry: Math.PI / 2 }); // verrières en sheds
  m.win.box(0.46, 0.06, 0.29, 0xbfe8f4, { y: Y + 0.03, z: -0.24 });
  m.body.box(0.5, 0.024, 0.24, 0xf0ece4, { y: Y, z: 0.14 }); m.body.box(0.44, 0.006, 0.18, 0x48c8e8, { y: Y + 0.02, z: 0.14 });   // bassin extérieur
  for (const z of [0.1, 0.18]) m.body.box(0.42, 0.003, 0.004, 0xf6d36b, { y: Y + 0.026, z });
  A(m, 'nageur', geoDe(g => { g.box(0.03, 0.006, 0.01, 0xf0c8a0); g.ball(0.007, 0xe2607e, { x: 0.016, y: 0.004 }); }), (t, o) => o.makeTranslation(Math.sin(t * 0.4) * 0.18, Y + 0.024, 0.14));
  for (const x of [-0.22, -0.12, 0.12, 0.22]) { m.body.box(0.04, 0.008, 0.08, BLANC, { x, y: Y + 0.008, z: 0.34 }); m.body.box(0.04, 0.03, 0.006, 0x9fd0ee, { x, y: Y + 0.012, z: 0.3, rx: -0.6 }); } // transats
  treeS(m, 0.46, 0.12, Y, rng); treeS(m, -0.46, 0.14, Y, rng); planter(m, 0.36, 0.38, Y, rng); lamp(m, -0.34, 0.4, Y);
  m.height = 0.24;
});

// ── Sécurité ─────────────────────────────────────────────────
decor('svcPompiers', (m, ep, rng) => { // caserne de pompiers : remises rouges à trois portes, deux fourgons dehors, tour de manœuvre, un fourgon qui sort
  sol(m, 0xc9c6bf);
  bloc(m, 0.62, 0.3, 0.3, BLANC, 0xd8302a, -0.04, -0.22, 6, 1); m.body.box(0.63, 0.03, 0.31, 0xd8302a, { x: -0.04, y: Y + 0.19, z: -0.22 });
  for (const [k, x] of [[0, -0.24], [1, -0.04], [2, 0.16]]) { m.body.box(0.16, 0.15, 0.006, k === 2 ? 0xe8e2d6 : 0x3a3540, { x, y: Y, z: -0.068 }); if (k === 2) for (let j = 1; j < 6; j++) m.body.box(0.16, 0.004, 0.008, 0xc8c2b8, { x, y: Y + j * 0.025, z: -0.068 }); }
  m.neon.box(0.3, 0.03, 0.006, 0xff5a3a, { x: -0.14, y: Y + 0.235, z: -0.066 });                                         // « POMPIERS »
  pompe(cadre(m.body, -0.24, 0.0)); gyro(m, 'gyroP', -0.24, Y + 0.1, 0.07); m.body.box(0.5, 0.003, 0.24, 0xb8b4ac, { x: -0.04, y: Y, z: 0.04 });
  anime(m, 'pompe', pompe, [[-0.04, -0.02], [-0.04, 0.3], [0.3, 0.44], [0.56, 0.3]], 0.06, { flip: false });             // part en intervention, rentre en marche arrière
  const tx = 0.4, tz = -0.26, th = 0.8;                                                                                      // la tour de manœuvre
  m.body.box(0.13, th, 0.13, 0xb24a3a, { x: tx, y: Y, z: tz }); m.body.box(0.15, 0.02, 0.15, 0x5a5a62, { x: tx, y: Y + th, z: tz });
  for (let k = 0; k < 6; k++) m.body.box(0.06, 0.06, 0.006, 0x2a2730, { x: tx, y: Y + 0.08 + k * 0.12, z: tz + 0.066 });
  m.body.seg([tx - 0.05, Y + th, tz + 0.07], [tx - 0.05, Y + 0.02, tz + 0.08], 0.005, 0xf2c230);                              // un tuyau qui sèche
  floodlight(m, 0.5, 0.2, Y, 0.3); treeS(m, -0.5, 0.3, Y, rng); lamp(m, 0.24, 0.3, Y);
  m.height = th + 0.05;
});
decor('svcExercice', (m, ep, rng) => { // aire d'exercice : maison à feu qui fume, grande échelle déployée, citerne, lances
  sol(m, 0xb9b5ad);
  m.body.box(0.3, 0.26, 0.24, 0x8a8680, { x: -0.18, y: Y, z: -0.24 }); m.body.box(0.32, 0.016, 0.26, 0x5a5a62, { x: -0.18, y: Y + 0.26, z: -0.24 }); // maison à feu
  for (const [x, y] of [[-0.26, 0.05], [-0.1, 0.05], [-0.26, 0.16], [-0.1, 0.16]]) { m.body.box(0.06, 0.06, 0.006, 0x2a2730, { x, y: Y + y, z: -0.118 }); }
  m.neon.box(0.05, 0.04, 0.006, 0xff8a2a, { x: -0.1, y: Y + 0.17, z: -0.114 }); m.emitters.push({ x: -0.1, y: Y + 0.26, z: -0.1, type: 'dark', rate: 2 });
  const b = cadre(m.body, 0.2, 0.06, -0.5); b(0.08, 0.07, 0.22, 0xd8302a, 0, 0.012); b(0.074, 0.026, 0.034, VITRE, 0, 0.05, 0.09); b(0.084, 0.008, 0.222, BLANC, 0, 0.05); roues(b, 0.036, 0.07); // camion échelle
  m.body.truss([0.2, Y + 0.09, 0.06], [-0.04, Y + 0.34, -0.12], 0.03, 0xe8ecf2, 0.003); m.body.box(0.04, 0.03, 0.04, 0xd8302a, { x: -0.05, y: Y + 0.33, z: -0.13 }); // l'échelle, le panier
  m.body.cyl(0.07, 0.07, 0.16, 12, 0xd8302a, { x: 0.38, y: Y, z: -0.28 }); m.body.box(0.06, 0.02, 0.04, METAL, { x: 0.38, y: Y + 0.16, z: -0.28 }); // citerne
  m.body.pipe([[0.36, Y + 0.004, -0.2], [0.2, Y + 0.004, -0.1], [0.0, Y + 0.004, -0.08]], 0.004, 0xf2c230);
  for (const [k, p] of [[0, [[0.02, -0.06], [0.08, 0.1]]], [1, [[-0.32, 0.06], [-0.1, 0.14]]], [2, [[0.3, 0.2], [0.1, 0.28]]]]) marcheur(m, 'pompier' + k, 0x2a3a5a, p, 0.012);
  hazard(m, 0.0, 0.32, Y, 0.5); floodlight(m, -0.46, 0.2, Y, 0.3); cabinet(m, 0.46, 0.1, Y);
  m.height = 0.42;
});
decor('svcCommissariat', (m, ep, rng) => { // commissariat : bâtiment blanc à bandeau bleu, enseigne POLICE, drapeau, mât radio, voitures, une patrouille
  sol(m, 0xcfccc4);
  bloc(m, 0.62, 0.4, 0.3, BLANC, BLEU, 0, -0.22, 7, 4); m.body.box(0.63, 0.02, 0.31, BLEU, { y: Y + 0.1, z: -0.22 });
  m.body.box(0.2, 0.012, 0.1, BLEU, { y: Y + 0.09, z: -0.03 }); m.win.box(0.14, 0.08, 0.006, 0xcfeaf2, { y: Y, z: -0.068 });          // entrée, marquise
  m.neon.box(0.2, 0.034, 0.006, 0x4a8aff, { y: Y + 0.15, z: -0.066 }); for (const [k, c] of [[0, 0x2a4cb0], [1, BLANC], [2, ROUGE]]) m.body.box(0.02, 0.034, 0.006, c, { x: 0.13 + k * 0.02, y: Y + 0.15, z: -0.066 });
  m.body.seg([-0.4, Y, 0.0], [-0.4, Y + 0.34, 0.0], 0.004, METAL); for (const [k, c] of [[0, 0x2a4cb0], [1, BLANC], [2, ROUGE]]) m.body.box(0.03, 0.06, 0.003, c, { x: -0.385 + k * 0.03, y: Y + 0.27, z: 0.0 }); // le drapeau
  m.body.seg([0.2, Y + 0.418, -0.28], [0.2, Y + 0.72, -0.28], 0.005, METAL); for (let k = 0; k < 3; k++) m.body.box(0.06 - k * 0.015, 0.004, 0.004, METAL, { x: 0.2, y: Y + 0.56 + k * 0.05, z: -0.28 }); // mât radio
  parking(m, 0.08, 0.12, Y, 0, 3); for (const x of [-0.04, 0.12]) police(cadre(m.body, x, 0.12)); gyro(m, 'gyroC', 0.12, Y + 0.054, 0.12);
  anime(m, 'patrouille', police, [[0.5, 0.36], [-0.5, 0.36], [-0.56, -0.1], [-0.44, -0.46], [0.44, -0.46], [0.56, -0.1]], 0.08, { loop: true });
  lamp(m, 0.36, 0.18, Y); treeS(m, -0.24, 0.24, Y, rng); planter(m, -0.18, 0.08, Y, rng);
  m.height = 0.74;
});
decor('svcParcPolice', (m, ep, rng) => { // parc des véhicules : fourgons et voitures sérigraphiés en rangs, guérite et barrière, clôture
  sol(m, 0x8f8c92);
  parking(m, -0.1, -0.24, Y, 0, 5); for (let k = 0; k < 4; k++) fourgon(cadre(m.body, -0.26 + k * 0.08 + 0.04, -0.24));
  parking(m, -0.1, 0.06, Y, 0, 5); for (let k = 0; k < 5; k++) if (k !== 2) police(cadre(m.body, -0.3 + k * 0.08 + 0.04, 0.06, Math.PI));
  bloc(m, 0.1, 0.08, 0.08, BLANC, BLEU, 0.38, 0.22, 1, 1); m.body.box(0.2, 0.008, 0.008, ROUGE, { x: 0.28, y: Y + 0.05, z: 0.3 }); for (let k = 0; k < 3; k++) m.body.box(0.03, 0.009, 0.009, BLANC, { x: 0.22 + k * 0.06, y: Y + 0.05, z: 0.3 }); // guérite, barrière
  fenceHex(m.body, 0.6, Y, 0xd8dce2, 1); floodlight(m, -0.44, -0.08, Y, 0.34); floodlight(m, 0.44, -0.2, Y, 0.34);
  anime(m, 'fourgonP', fourgon, [[0.3, -0.24], [0.3, 0.1], [0.28, 0.5]], 0.05, {});
  m.height = 0.3;
});
decor('svcCSU', (m, ep, rng) => { // centre de supervision urbaine : verre sombre, mur d'écrans, parabole, salle des serveurs, mâts de caméras
  sol(m, 0xc9ccd2);
  bloc(m, 0.5, 0.34, 0.32, 0x3a4458, 0x6a7a9a, -0.06, -0.2);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) m.neon.box(0.06, 0.05, 0.004, [0x7ad0ff, 0x8affc0, 0x9fb8ff][(r * 2 + c) % 3], { x: -0.26 + c * 0.08, y: Y + 0.04 + r * 0.07, z: -0.038 }); // le mur d'écrans
  m.body.cyl(0.004, 0.006, 0.08, 6, METAL, { x: -0.2, y: Y + 0.358, z: -0.28 }); m.body.cone(0.07, 0.03, 12, 0xf2f4f6, { x: -0.2, y: Y + 0.44, z: -0.28, rx: Math.PI * 0.8 }); // parabole
  bloc(m, 0.2, 0.12, 0.22, 0xb9bcc4, 0x6a7a9a, 0.36, -0.22); for (const [k, z] of [[0, -0.28], [1, -0.16]]) ventilo(m, 0.36, Y + 0.138, z, 'clim' + k, 0.03); // serveurs
  for (const [k, x, z] of [[0, 0.3, 0.2], [1, -0.4, 0.22], [2, 0.0, 0.4]]) { m.body.seg([x, Y, z], [x, Y + 0.3, z], 0.004, 0x5a5f68);
    A(m, 'camera' + k, geoDe(g => { g.box(0.016, 0.014, 0.036, BLANC, { z: 0.02 }); g.box(0.012, 0.01, 0.004, VITRE, { z: 0.04, y: 0.002 }); }), (t, o) => o.makeRotationY(Math.sin(t * 0.5 + k) * 1.2).setPosition(x, Y + 0.3, z)); }
  parking(m, -0.1, 0.16, Y, 0, 2); car(m, -0.14, 0.16, Y, 0, rng); cabinet(m, 0.16, 0.0, Y); treeS(m, 0.48, 0.0, Y, rng);
  m.height = 0.42;
});
decor('svcGardeCotes', (m, ep, rng) => { // station des garde-côtes : darse, cale de halage, hangar orange, canot qui sort et rentre, radar, hélicoptère
  sol(m, 0xcfccc4);
  m.body.box(0.74, 0.012, 0.26, 0x3fa6d8, { y: 0.002, z: 0.28 }); for (const x of [-0.38, 0.38]) m.body.box(0.03, 0.022, 0.26, BLANC, { x, y: 0, z: 0.28 });
  m.body.box(0.14, 0.01, 0.2, 0x8a8680, { x: -0.16, y: 0.006, z: 0.08, rx: 0.1 });                                                     // cale de halage
  bloc(m, 0.34, 0.26, 0.24, BLANC, 0xf06a2a, -0.16, -0.18, 0, 1); m.body.box(0.2, 0.18, 0.006, 0x3a3540, { x: -0.16, y: Y, z: -0.058 }); m.body.box(0.35, 0.03, 0.245, 0xf06a2a, { x: -0.16, y: Y + 0.2, z: -0.18 });
  const canot = g => { g.box(0.05, 0.03, 0.14, 0xf06a2a); g.box(0.04, 0.03, 0.05, BLANC, { y: 0.03, z: -0.01 }); g.box(0.042, 0.01, 0.052, 0x2a3a5a, { y: 0.05, z: -0.01 }); };
  m.body.box(0.05, 0.03, 0.14, 0xf06a2a, { x: -0.16, y: Y, z: -0.12 }); m.body.box(0.04, 0.03, 0.05, BLANC, { x: -0.16, y: Y + 0.03, z: -0.12 }); // un canot au hangar
  A(m, 'canot', geoDe(canot), trajet([[-0.16, 0.2], [0.0, 0.3], [0.3, 0.3]], 0.03, 0.006, {}));
  m.body.seg([-0.04, Y + 0.278, -0.24], [-0.04, Y + 0.36, -0.24], 0.004, METAL); A(m, 'radar', geoDe(g => g.box(0.09, 0.012, 0.008, BLANC)), { pivot: [-0.04, Y + 0.36, -0.24], speed: 1.6 });
  m.body.box(0.3, 0.008, 0.26, 0x5a5f68, { x: 0.32, y: Y, z: -0.2 }); helisurface(m, 0.32, -0.2, Y + 0.008, 0.11);
  helico(m, 'helicoG', 0.32, -0.2, Y + 0.024, Y + 0.4, 0xf2c230, 0.22);
  for (const x of [-0.3, 0.06, 0.3]) m.body.box(0.012, 0.03, 0.012, 0x2a2730, { x, y: Y, z: 0.15 });                                  // bollards
  lamp(m, 0.06, 0.06, Y); marcheur(m, 'sauveteur', 0xf06a2a, [[0.0, -0.02], [0.2, -0.02]], 0.015);
  m.height = 0.44;
});

// ── Déchets ──────────────────────────────────────────────────
decor('svcBalles', (m, ep, rng) => { // parc à balles : piles de balles par matière, presse sous auvent, bennes de couleur, chariot
  sol(m, 0xbdb6a6);
  const teintes = [0xc98500, 0x3987e5, 0x8d8f96, 0xe9e3d3, 0x5fae3e];
  for (const [g, gx, gz] of [[0, -0.34, 0.12], [1, -0.04, 0.2], [2, 0.26, 0.16]]) for (let i = 0; i < 9; i++) { const c = i % 3, r = (i / 3) | 0; if (r === 2 && c === 2) continue;
    m.body.box(0.075, 0.06, 0.075, teintes[(g + r) % 5], { x: gx + c * 0.082, y: Y + r * 0.062, z: gz }); m.body.box(0.078, 0.004, 0.078, 0x2a2730, { x: gx + c * 0.082, y: Y + r * 0.062 + 0.028, z: gz }); }
  m.body.box(0.42, 0.014, 0.22, 0x5fae3e, { x: -0.12, y: Y + 0.2, z: -0.26 }); for (const [x, z] of [[-0.32, -0.36], [0.08, -0.36], [-0.32, -0.16], [0.08, -0.16]]) m.body.box(0.014, 0.2, 0.014, METAL, { x, y: Y, z }); // auvent
  m.body.box(0.18, 0.12, 0.1, 0xf2c230, { x: -0.12, y: Y, z: -0.28 }); m.body.box(0.06, 0.06, 0.08, 0x6b6f75, { x: 0.0, y: Y, z: -0.28 }); // la presse
  for (const [k, c] of [[0, 0x3fb7a8], [1, 0xf2a03a]]) { const x = 0.3, z = -0.36 + k * 0.14; m.body.box(0.16, 0.06, 0.09, c, { x, y: Y, z }); m.body.box(0.17, 0.006, 0.095, 0x2a2730, { x, y: Y + 0.06, z }); } // bennes
  A(m, 'chariotB', geoDe(g => { g.box(0.04, 0.03, 0.06, 0xff8a3d, { y: 0.008 }); g.box(0.036, 0.004, 0.04, 0x2a2730, { y: 0.07 }); for (const s of [-1, 1]) g.box(0.004, 0.09, 0.004, DARKM, { x: s * 0.014, z: 0.032 }); g.box(0.045, 0.045, 0.045, 0x3987e5, { y: 0.03, z: 0.06 }); }), trajet([[-0.12, -0.12], [-0.12, 0.02], [0.3, 0.02]], 0.05, Y));
  lamp(m, 0.46, 0.0, Y); floodlight(m, -0.5, -0.1, Y, 0.34);
  m.height = 0.3;
});
decor('svcRecyclerie', (m, ep, rng) => { // usine de régénération : halle à bandeau vert et sigle lumineux, silos de granulés, convoyeur, palettes de biens
  sol(m, 0xbdb6a6);
  bloc(m, 0.56, 0.24, 0.32, 0xe8e2d4, 0x5fae3e, -0.12, -0.2, 6, 1);
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; m.neon.box(0.05, 0.012, 0.006, 0x6aff8a, { x: -0.12 + Math.cos(a) * 0.03, y: Y + 0.17 + Math.sin(a) * 0.03, z: -0.036, rz: a + Math.PI / 2 }); } // le sigle du recyclage
  for (const [k, x] of [[0, 0.26], [1, 0.4]]) { const z = -0.24; m.body.cyl(0.055, 0.055, 0.26, 12, k ? 0xe8ecf2 : 0x8fcf6a, { x, y: Y + 0.1, z }); m.body.cone(0.055, 0.05, 12, k ? 0xe8ecf2 : 0x8fcf6a, { x, y: Y + 0.05, z, rx: Math.PI }); m.body.cone(0.058, 0.04, 12, 0xb9bcc4, { x, y: Y + 0.36, z });
    for (const s of [-1, 1]) m.body.box(0.008, 0.1, 0.008, METAL, { x: x + s * 0.04, y: Y, z }); }
  m.body.seg([0.16, Y + 0.2, -0.2], [0.33, Y + 0.4, -0.24], 0.012, 0x3f8fd0);                                                       // convoyeur vers les silos
  for (const [x, z] of [[-0.3, 0.12], [-0.22, 0.12], [-0.3, 0.2], [0.0, 0.14]]) crate(m, x, z, Y, 1.1);
  A(m, 'camionR', camion(0x5fae3e), trajet([[0.12, 0.0], [0.2, 0.3], [0.56, 0.3]], 0.05, Y, { flip: false }));
  treeS(m, -0.48, 0.24, Y, rng); lamp(m, 0.3, 0.1, Y);
  m.height = 0.45;
});
decor('svcTalus', (m, ep, rng) => { // casier refermé : butte engazonnée, puits de biogaz reliés à la torchère, surpresseur
  sol(m, 0x9c8b62);
  m.body.cyl(0.42, 0.6, 0.12, 8, 0x8aab52, { y: Y, z: -0.04, ry: 0.2 }); m.body.cyl(0.24, 0.42, 0.08, 8, 0x9ab85e, { y: Y + 0.12, z: -0.06, ry: 0.4 });
  const puits = [[-0.14, -0.1], [0.12, -0.02], [0.0, 0.1], [-0.24, 0.12]];
  for (const [x, z] of puits) { const y = Y + 0.2 - Math.hypot(x, z + 0.06) * 0.2; m.body.cyl(0.012, 0.012, 0.04, 6, BLANC, { x, y, z }); m.body.seg([x, y + 0.03, z], [0.42, Y + 0.03, 0.36], 0.003, 0xf2c230); }
  m.body.cyl(0.018, 0.024, 0.26, 8, METAL, { x: 0.44, y: Y, z: 0.38 }); m.neon.box(0.02, 0.03, 0.02, 0xff8a2a, { x: 0.44, y: Y + 0.26, z: 0.38 }); m.emitters.push({ x: 0.44, y: Y + 0.3, z: 0.38, type: 'smoke', rate: 1 }); // torchère
  bloc(m, 0.12, 0.08, 0.08, 0xe8e2d4, 0x5fae3e, 0.32, 0.44); A(m, 'mouette', geoDe(g => { g.box(0.03, 0.003, 0.008, BLANC); g.box(0.006, 0.006, 0.014, BLANC); }), (t, o) => o.makeRotationY(-t * 0.6).setPosition(Math.cos(t * 0.6) * 0.25, Y + 0.34, -0.06 + Math.sin(t * 0.6) * 0.25));
  m.height = 0.34;
});

// ── La place des spécialités ─────────────────────────────────
// Sans les petits immeubles de remplissage le long des rues (décor « svcDegage », qui ne dessine rien) : ils noyaient les pièces des spécialités.
// Hôpital : les immeubles passent dans les secteurs impairs (même aspect), l'hôpital se pose dans un secteur pair libre ; avec une spécialité,
// il prend son jardin (null). Caserne : chaque spécialité laisse aussi un jardin, où se pose la caserne quand les deux emplacements sont pris.
// Pôle déchets : la liste de pièces devient une couronne (mêmes installations) ; l'emplacement 0 remplace l'incinérateur, le tri et le compost.
decor('svcDegage', () => {});
// L'hôpital tourné d'un peu moins d'un sixième de tour : son hélisurface (sur son côté) regarde le carrefour, l'hélicoptère ne monte plus contre l'immeuble voisin.
decor('svcHopital', (m, ep, rng) => { const src = OUTILS.modeleDe('e:hopital', 'moderne', rng, 0); OUTILS.incruster(m, src, 0, 0, 1, Math.atan2(0.44, 0.3), src.usesPlot ? -0.035 : 0); });
baseModerne('hopital', { c: 'd:svcHopital', r: [null, 'n:immeuble', '-', 'n:immeuble', null, 'n:immeuble'], rs: 0.44,
  rSpe: [null, 'm:immeubles', '-', 'm:immeubles', null, 'm:immeubles'] }); // (avec une spécialité : des immeubles en miniature, qui n'écrasent pas ses pièces)
baseModerne('securite', { rs: 0.42 });
baseModerne('dechets', { p: undefined, r: ['w:incin', 'w:decheterie', 'w:tri', 'w:garage', 'w:compost', null], rs: 0.38, d: 'svcDegage' });
const sp = (base, id, nom, r, regles) => specialite(base, id, { nom, ...regles, r, d: 'svcDegage' });

// ── Hôpital : la santé autour, orientée urgences, recherche, familles ou convalescence
sp('hopital', 'urgences', 'Urgences et traumatologie', ['d:svcUrgences', 'd:svcHeliport', null], {
  icone: '🚑',
  cout: 4500, entretien: 80, tech: null,
  plus: 'Santé plus forte et plus loin, et de la sécurité : les secours arrivent vite.', moins: 'Sirènes et hélicoptère jour et nuit : du bruit autour.',
  effets: { emplois: 250, conso: { elec: 4 } },
  voisinage: { sante: [2, 4], securite: [1, 2], bruit: [2, 1] },
  profils: ['savoir'],
});
sp('hopital', 'recherche', 'Recherche clinique', ['m:labo', 'd:svcBiotech', null], {
  icone: '🧬',
  cout: 9000, entretien: 60, tech: 'medecine',
  plus: 'Brevets 📜 et recherche 🔬 ; les soins de pointe renforcent l’effet de la santé sur toute l’île.', moins: 'Très chère, gourmande en électricité, il lui faut de la chimie ⚗️.',
  effets: { emplois: 250, prod: { brevets: 3 }, recherche: 2, besoin: { chimie: 2 }, conso: { elec: 8 } },
  voisinage: { education: [1, 1] },
  bonus: { sante: 0.1 },
  profils: ['savoir', 'chimie'],
});
sp('hopital', 'maternite', 'Maternité et pédiatrie', ['d:svcMaternite', 'd:svcPediatrie', null], {
  icone: '👶',
  cout: 3500, entretien: 70, tech: null,
  plus: 'Les familles s’y sentent bien : bonheur sur toute l’île et santé pour les logements voisins.', moins: 'Entretien élevé, beaucoup d’eau 💧, et les visites encombrent les rues.',
  effets: { emplois: 200, conso: { eau: 6 } },
  voisinage: { sante: [1, 2], trafic: [1, 1] },
  bonus: { bonheur: 2 },
  profils: ['savoir'],
});
sp('hopital', 'reeducation', 'Centre de rééducation', ['d:svcReeducation', 'd:svcBalneo', null], {
  icone: '🌿',
  cout: 3000, entretien: 50, tech: null,
  plus: 'Pavillons dans un parc : de la nature autour, un peu de bonheur et de curistes.', moins: 'Peu d’emplois et aucune santé de plus ; l’hôpital en emploie moins.',
  effets: { emplois: 100, loisir: 2, attrait: 4 },
  mult: { emplois: 0.85 },
  voisinage: { nature: [2, 1] },
  profils: ['tourisme'],
});

// ── Police et pompiers : la sécurité, contre le feu, la délinquance, en ville ou en mer
sp('securite', 'pompiers', 'Caserne de pompiers', ['d:svcPompiers', 'd:svcExercice', null], {
  icone: '🚒',
  cout: 3000, entretien: 60, tech: null,
  plus: 'Beaucoup moins d’incendies : sécurité forte et loin, les sites à risque inquiètent moins.', moins: 'Sirènes : du bruit plus loin ; les exercices et les lances boivent de l’eau 💧.',
  effets: { emplois: 150, conso: { eau: 6 } },
  voisinage: { securite: [2, 3], bruit: [1, 2] },
  profils: ['industrie', 'chimie'],
});
sp('securite', 'commissariat', 'Commissariat', ['d:svcCommissariat', 'd:svcParcPolice', null], {
  icone: '🚓',
  cout: 3500, entretien: 90, tech: null,
  plus: 'Patrouilles : beaucoup de sécurité tout près, commerces rassurés, impôts mieux rentrés (+3 % sur l’île).', moins: 'Entretien élevé ; gyrophares et fourgons : bruit et trafic.',
  effets: { emplois: 250 },
  voisinage: { securite: [3, 2], bruit: [1, 1], trafic: [1, 1] },
  bonus: { impots: 0.03 },
  profils: ['tourisme'],
});
sp('securite', 'video', 'Vidéoprotection', ['d:svcCSU', 'm:antennes', null], {
  icone: '📹',
  cout: 7000, entretien: 70, tech: 'informatique',
  plus: 'Des caméras dans toute la ville : sécurité très loin, sans bruit, avec peu d’agents.', moins: 'Chère, gourmande en électricité et en électronique 💻 ; mal vécue (bonheur −1 sur l’île).',
  effets: { conso: { elec: 8 }, besoin: { electronique: 1 } },
  mult: { emplois: 0.6 },
  voisinage: { securite: [2, 5] },
  bonus: { bonheur: -1 },
  profils: ['electronique'],
});
sp('securite', 'gardecotes', 'Garde-côtes', ['d:svcGardeCotes', 'm:phare', null], {
  icone: '⚓',
  cout: 4500, entretien: 80, tech: null,
  plus: 'Secours en mer : les touristes viennent plus volontiers (+5 %), les armateurs paient mieux (+2 %).', moins: 'Canots et hélicoptère coûtent cher, pour très peu de sécurité en ville.',
  effets: { emplois: 120, conso: { elec: 2 } },
  voisinage: { securite: [1, 1] },
  bonus: { tourisme: 0.05, commerce: 0.02 },
  profils: ['tourisme'],
});

// ── Pôle déchets : plus de traitement ♻️, chacun avec sa nuisance
sp('dechets', 'incinerateur', 'Incinérateur à valorisation', ['w:incin', 'w:quai', 'e:poste'], {
  icone: '🔥',
  cout: 6000, entretien: 90, tech: null,
  plus: 'Brûle beaucoup de déchets ♻️ et en tire de l’électricité ⚡.', moins: 'Fumées : pollution jusqu’à 2 cases.',
  effets: { emplois: 80, prod: { dechets: 60, elec: 15 } },
  voisinage: { pollution: [2, 2] },
  profils: ['energie', 'industrie'],
});
sp('dechets', 'recyclage', 'Centre de tri et recyclage', ['w:tri', 'd:svcBalles', 'd:svcRecyclerie'], {
  icone: '📦',
  cout: 4000, entretien: 70, tech: null,
  plus: 'Les matières triées repartent en biens manufacturés 📦, et beaucoup d’emplois.', moins: 'Traite moins que les autres ; les camions de collecte sélective encombrent.',
  effets: { emplois: 300, prod: { dechets: 25, biens: 6 }, conso: { elec: 5 } },
  voisinage: { trafic: [2, 1] },
  profils: ['industrie', 'electronique'],
});
sp('dechets', 'methanisation', 'Méthanisation et compost', ['w:metha', 'w:compost', 'm:serre'], {
  icone: '🌱',
  cout: 5000, entretien: 60, tech: 'agronomie',
  plus: 'Les biodéchets donnent du biogaz ⚡ et du compost : un peu moins de pollution sur l’île.', moins: 'Odeurs fortes jusqu’à 2 cases ; traite peu.',
  effets: { emplois: 60, prod: { dechets: 35, elec: 8 } },
  voisinage: { odeurs: [3, 2] },
  bonus: { pollution: -0.05 },
  profils: ['vin', 'energie'],
});
sp('dechets', 'decharge', 'Décharge', [{ k: 'w:decharge', s: 0.8 }, 'd:svcTalus', { k: 'w:decharge', s: 0.8 }], { // (fosses un peu réduites : leur digue débordait sur les rues)
  icone: '🚛',
  cout: 1500, entretien: 30, tech: null,
  plus: 'Pas chère : une énorme capacité de traitement ♻️.', moins: 'Très mauvaise voisine : odeurs et pollution sur 2 cases, mouettes et camions.',
  effets: { emplois: 40, prod: { dechets: 120 } },
  voisinage: { odeurs: [3, 2], pollution: [2, 2], trafic: [2, 1] },
  profils: ['industrie'],
});

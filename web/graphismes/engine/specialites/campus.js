// Spécialités de la famille « campus » (quartiers modernes : campus). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : Le campus de base fait 2 🔬 par niveau (6 au niveau 3) : une spécialité ajoute environ un niveau, orienté vers un usage de la recherche.
// Chaque spécialité dessine ses bâtiments à l'échelle des modèles (comme models.js), puis les pose en miniature dans ses secteurs.
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { nouveauModele as M, geoDe, animer as A, trajet, windows, ventilo, treeS, lamp, parking, planter, bench, PAL, METAL, DARKM } from '../models.js';

// le labo principal rejoint la couronne : sans secteur libre, il serait venu se serrer contre une spécialité
baseModerne('campus', { c: '-', r: ['m:dome', 'm:antennes', 'm:labo', 'm:meteo', 'm:labo', 'm:dome'] });

const y = 0.035, S = 0.38; // dessus de la parcelle d'un modèle, échelle de la miniature
/** Pose les trois bâtiments b[j](rng) dans les secteurs de l'emplacement k, façade (+z) vers le carrefour. */
const poser = (m, rng, k, b, O, R = 0.56) => O.secteurs(k, R).forEach((s, j) => {
  if (b[j]) O.incruster(m, b[j](rng), s.x, s.z, S, s.a + Math.PI);
  const c = Math.cos(s.a), n = Math.sin(s.a); // devant, côté carrefour : deux arbres sur le parvis
  for (const u of [-0.07, 0.07]) O.arbre(m, n * 0.3 + c * u, c * 0.3 - n * u, 'moderne', rng, 0.8);
});
const bloc = (m, w, h, d, c, x, z, cols, rows, yy = y) => { m.body.box(w, h, d, c, { x, y: yy, z }); windows(m, w, h, d, yy, cols, rows, { x, z }); };
const sol = (m, r, c) => m.body.cyl(r, r, 0.006, 6, c, { y, ry: Math.PI / 6 });
// des places réservées dans ses trois secteurs : les petits immeubles de remplissage restent hors des bâtiments dessinés
const p = [0, 2, 4].flatMap(j => [0.34, 0.6, 0.8].map(r => ['-', Math.sin(j * Math.PI / 3) * r, Math.cos(j * Math.PI / 3) * r, 1]));
const demi = (r, n = 8) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI / 2) * r, Math.sin(i / n * Math.PI / 2) * r]);

// ── Recherche médicale : laboratoire P3 (gaines d'extraction, hélice d'ADN), hôpital universitaire, cuves cryogéniques ──
function laboP3(rng) {
  const m = M(); sol(m, 0.62, 0xd9e4dc);
  bloc(m, 0.7, 0.3, 0.34, 0xf6f8f6, 0, -0.14, 7, 3);
  for (let k = 1; k <= 3; k++) m.body.box(0.71, 0.012, 0.35, 0x2fa89a, { y: y + k * 0.1 - 0.012, z: -0.14 }); // bandeaux turquoise
  m.body.box(0.24, 0.12, 0.2, 0xe6ece8, { x: 0.18, y: y + 0.3, z: -0.16 });                                    // local des filtres
  for (const x of [-0.3, -0.18, -0.06]) { m.body.cyl(0.025, 0.03, 0.34, 8, METAL, { x, y: y + 0.3, z: -0.22 }); m.body.cyl(0.035, 0.03, 0.02, 8, DARKM, { x, y: y + 0.64, z: -0.22 }); } // cheminées d'extraction
  m.body.box(0.36, 0.04, 0.04, METAL, { x: -0.12, y: y + 0.34, z: -0.08 });
  m.body.box(0.1, 0.1, 0.004, PAL.yellow, { x: 0.27, y: y + 0.16, z: 0.031, rz: Math.PI / 4 }); m.neon.ball(0.018, 0x1a1a1a, { x: 0.27, y: y + 0.2, z: 0.034 }); // panneau « risque biologique »
  m.body.box(0.18, 0.1, 0.12, 0xf6f8f6, { x: -0.22, y, z: 0.08 }); m.win.box(0.14, 0.07, 0.006, 0xcfeaf2, { x: -0.22, y: y + 0.01, z: 0.141 }); // sas d'entrée vitré
  const adn = geoDe(g => { // hélice d'ADN : deux brins de perles et leurs barreaux
    for (let i = 0; i < 16; i++) {
      const a = i * 0.55, h = 0.03 + i * 0.026, c = Math.cos(a) * 0.07, s = Math.sin(a) * 0.07;
      g.ball(0.018, 0x2fa89a, { x: c, y: h, z: s }); g.ball(0.018, 0xe0453a, { x: -c, y: h, z: -s });
      if (i % 2 === 0) g.seg([c, h, s], [-c, h, -s], 0.005, 0xf2f2f2);
    }
  });
  m.body.cyl(0.11, 0.12, 0.03, 12, 0xd0d6d2, { x: 0.12, y, z: 0.26 });
  A(m, 'adn', adn, { pivot: [0.12, y + 0.03, 0.26], speed: 0.6 });
  planter(m, -0.42, 0.3, y, { pick: l => l[0] }); bench(m, -0.12, 0.38, y);
  m.height = 0.7; return m;
}
function cryo(rng) {
  const m = M(); sol(m, 0.62, 0xd9e4dc);
  bloc(m, 0.42, 0.18, 0.3, 0xf6f8f6, -0.12, -0.2, 4, 2);
  m.body.box(0.43, 0.014, 0.31, 0x2fa89a, { x: -0.12, y: y + 0.18, z: -0.2 });
  for (const [x, z, h] of [[0.28, -0.26, 0.42], [0.28, 0.02, 0.34], [0.1, 0.18, 0.3]]) { // cuves d'azote liquide, givrées
    m.body.cyl(0.075, 0.075, h, 12, 0xf2f6fa, { x, y, z }); m.body.ball(0.075, 0xf2f6fa, { x, y: y + h, z, sy: 0.5 }, 1);
    m.body.cyl(0.08, 0.08, 0.02, 12, 0x9aa6b2, { x, y: y + 0.04, z }); m.body.cyl(0.08, 0.08, 0.02, 12, 0x9aa6b2, { x, y: y + h - 0.04, z });
  }
  m.body.pipe([[0.28, y + 0.12, -0.26], [0.14, y + 0.12, -0.26], [0.1, y + 0.12, -0.2]], 0.01, METAL);
  m.emitters.push({ x: 0.28, y: y + 0.48, z: -0.26, type: 'steam', rate: 1 });                                 // l'évent de la cuve fume
  m.body.box(0.2, 0.002, 0.2, PAL.yellow, { x: 0.2, y: y + 0.003, z: -0.12 });
  for (const [x, z] of [[-0.4, 0.2], [-0.2, 0.3]]) treeS(m, x, z, y, { pick: l => l[1] });
  m.height = 0.55; return m;
}

// ── Observatoire astronomique : grande coupole qui tourne, radiotélescope, planétarium ──
const coupole = (r, slit = 0x232838) => geoDe(g => { // demi-sphère argentée, fente sombre vers +z, et le tube du télescope
  g.lathe(demi(r, 10), 24, (x, yy, z) => (Math.abs(x) < r * 0.24 && z > -r * 0.4 && yy > r * 0.12 ? slit : 0xdfe3ea));
  g.cyl(r * 0.12, r * 0.14, r * 1.1, 10, 0x3a3f52, { y: r * 0.25, rx: 0.7 });
});
function grandTelescope(rng) {
  const m = M(); sol(m, 0.62, 0xd6d8cc);
  m.body.cyl(0.3, 0.32, 0.36, 20, 0xf4f4f0, { y, z: -0.06 });                                                   // tambour
  m.body.cyl(0.33, 0.33, 0.02, 20, 0x9aa0aa, { y: y + 0.36, z: -0.06 });
  windows(m, 0.2, 0.3, 0.64, y, 2, 2, { z: -0.06 }, false);
  A(m, 'coupole', coupole(0.3), { pivot: [0, y + 0.38, -0.06], speed: 0.08 });
  m.body.box(0.3, 0.12, 0.16, 0xe8e6e0, { x: 0, y, z: 0.28 }); m.win.box(0.22, 0.06, 0.006, 0xcfeaf2, { y: y + 0.03, z: 0.361 }); // bâtiment d'accueil
  m.body.box(0.008, 0.18, 0.008, METAL, { x: 0.4, y, z: 0.3 }); m.neon.box(0.014, 0.014, 0.014, 0xff3b3b, { x: 0.4, y: y + 0.18, z: 0.3 });
  m.height = 0.75; return m;
}
function radiotelescope(rng) {
  const m = M(); sol(m, 0.62, 0xd6d8cc);
  m.body.cyl(0.07, 0.11, 0.3, 8, 0xe8e8e4, { y, z: -0.05 });                                                    // socle
  m.body.cyl(0.13, 0.13, 0.04, 12, 0x8a909a, { y: y + 0.3, z: -0.05 });
  const bol = [[0, 0], [0.12, 0.012], [0.24, 0.05], [0.36, 0.12], [0.44, 0.19], [0.43, 0.2], [0.35, 0.135], [0.23, 0.065], [0.11, 0.025], [0, 0.015]];
  A(m, 'parabole', geoDe(g => {
    for (const sd of [-1, 1]) g.seg([sd * 0.12, 0, 0], [sd * 0.16, 0.16, 0], 0.014, 0x8a909a);                 // fourche
    g.lathe(bol, 24, (x, yy, z, t) => (t % 2 ? PAL.white : 0xeef0f4), { y: 0.16, rx: -0.75 });
    for (let k = 0; k < 3; k++) { const a = k * 2.094; g.seg([Math.cos(a) * 0.4, 0.16 + Math.sin(a) * 0.28, Math.sin(a) * 0.3], [0, 0.42, 0.26], 0.005, 0x9aa0aa); } // pieds du foyer
    g.ball(0.03, 0x9aa0aa, { y: 0.42, z: 0.26 });
  }), (t, o) => o.makeRotationY(Math.sin(t * 0.05) * 0.9).setPosition(0, y + 0.34, -0.05));
  m.body.box(0.16, 0.08, 0.1, 0xe8e6e0, { x: 0.34, y, z: 0.3 }); m.win.box(0.1, 0.04, 0.006, 0xffe2a8, { x: 0.34, y: y + 0.02, z: 0.351 });
  m.height = 0.85; return m;
}
function planetarium(rng) {
  const m = M(); sol(m, 0.62, 0xd6d8cc);
  m.body.cyl(0.26, 0.28, 0.12, 20, 0xe9e4d8, { x: -0.1, y, z: -0.12 });
  m.body.lathe(demi(0.25, 8), 20, 0x2c3e6a, { x: -0.1, y: y + 0.12, z: -0.12 });                                // dôme bleu nuit du planétarium
  for (let i = 0; i < 7; i++) m.neon.ball(0.01, 0xfff2b0, { x: -0.1 + Math.cos(i * 1.7) * 0.15, y: y + 0.12 + 0.12 + (i % 3) * 0.04, z: -0.12 + Math.sin(i * 1.7) * 0.15 });
  m.win.box(0.3, 0.05, 0.006, 0xffe2a8, { x: -0.1, y: y + 0.04, z: 0.155 });
  for (const [x, z] of [[0.32, -0.3], [0.38, 0.0]]) { m.body.cyl(0.08, 0.08, 0.1, 12, 0xf4f4f0, { x, y, z }); A(m, 'petite' + x, coupole(0.08), { pivot: [x, y + 0.1, z], speed: -0.12 }); } // deux lunettes
  parking(m, 0.0, 0.34, y, Math.PI / 2, 3);
  A(m, 'car', geoDe(g => { g.box(0.07, 0.06, 0.2, 0xf2c94c, { y: 0.008 }); g.box(0.072, 0.02, 0.2, 0x2f3446, { y: 0.04 }); }), trajet([[0.5, 0.32], [0.08, 0.32]], 0.04, y)); // car de touristes
  m.height = 0.45; return m;
}

// ── Technologies numériques : centre de calcul, incubateur vitré, mât de télécommunications ──
function datacenter(rng) {
  const m = M(); sol(m, 0.62, 0xc8cac8);
  for (const z of [-0.26, 0.06]) {
    m.body.box(0.8, 0.16, 0.26, 0x4a5060, { y, z });
    m.neon.box(0.802, 0.012, 0.262, 0x3ad0ff, { y: y + 0.12, z });                                               // bandeau bleu des baies
    for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.2; m.body.box(0.14, 0.03, 0.14, 0xb8bcc4, { x, y: y + 0.16, z }); if (z < 0) ventilo(m, x, y + 0.19, z, 'v' + i, 0.05); } // aéroréfrigérants
  }
  m.body.box(0.14, 0.08, 0.1, PAL.yellow, { x: 0.3, y, z: 0.32 }); m.body.cyl(0.012, 0.012, 0.14, 6, DARKM, { x: 0.34, y: y + 0.08, z: 0.32 }); // groupe électrogène
  for (let i = 0; i < 9; i++) m.body.box(0.004, 0.06, 0.004, METAL, { x: -0.42 + i * 0.07, y, z: 0.44 });      // clôture
  m.body.box(0.6, 0.004, 0.004, METAL, { x: -0.14, y: y + 0.055, z: 0.44 });
  m.height = 0.3; return m;
}
function incubateur(rng) {
  const m = M(); sol(m, 0.62, 0xc8d2c8);
  for (let k = 0; k < 5; k++) { // tour vitrée en gradins décalés
    const w = 0.4 - k * 0.04, x = (k % 2) * 0.04 - 0.02;
    m.body.box(w, 0.1, 0.32, 0x8fc4dc, { x, y: y + k * 0.1, z: -0.1 });
    m.win.box(w + 0.004, 0.05, 0.324, 0xd8f4ff, { x, y: y + k * 0.1 + 0.03, z: -0.1 });
    m.body.box(w + 0.01, 0.012, 0.33, 0xf2f2f4, { x, y: y + k * 0.1 + 0.09, z: -0.1 });
  }
  m.body.box(0.2, 0.01, 0.16, 0x6ab04a, { x: 0.02, y: y + 0.5, z: -0.1 });                                      // toit planté
  m.neon.box(0.16, 0.035, 0.004, 0x3ad0ff, { x: 0.0, y: y + 0.42, z: 0.062 });                                  // enseigne
  m.body.box(0.3, 0.07, 0.16, 0xf2f2f4, { x: 0.3, y, z: 0.22 }); m.win.box(0.26, 0.04, 0.006, 0xd8f4ff, { x: 0.3, y: y + 0.015, z: 0.301 });
  for (const [x, z] of [[-0.36, 0.26], [-0.2, 0.36]]) treeS(m, x, z, y, { pick: l => l[2] }); lamp(m, 0.05, 0.34, y);
  m.height = 0.6; return m;
}
function mat(rng) {
  const m = M(); sol(m, 0.62, 0xc8cac8);
  m.body.truss([0, y, -0.05], [0, y + 0.85, -0.05], 0.1, 0xe0453a, 0.006);
  for (let k = 0; k < 3; k++) { const a = k * 2.094; m.body.box(0.03, 0.12, 0.012, 0xf2f2f2, { x: Math.sin(a) * 0.07, y: y + 0.66, z: -0.05 + Math.cos(a) * 0.07, ry: a }); } // panneaux d'antennes
  m.body.cyl(0.006, 0.006, 0.12, 4, METAL, { y: y + 0.85, z: -0.05 }); m.neon.box(0.022, 0.022, 0.022, 0xff3b3b, { y: y + 0.97, z: -0.05 });
  for (const [x, z, r] of [[0.32, 0.14, 0.15], [-0.32, 0.16, 0.12], [0.3, -0.3, 0.11]]) { // paraboles des liaisons satellites (grandes : lisibles de loin)
    m.body.cyl(0.02, 0.026, 0.12, 6, PAL.offw, { x, y, z });
    m.body.lathe([[0, 0], [r * 0.5, r * 0.08], [r, r * 0.3], [r * 0.96, r * 0.32], [0, 0.01]], 12, PAL.white, { x, y: y + 0.12, z, rx: 0.8 });
  }
  m.body.box(0.2, 0.09, 0.14, 0xd8dce2, { x: -0.25, y, z: -0.25 }); m.neon.box(0.01, 0.01, 0.004, 0x5aff8a, { x: -0.2, y: y + 0.06, z: -0.179 });
  m.height = 1.0; return m;
}

// ── Robotique : halle d'essais ouverte aux bras robotisés, piste des robots mobiles, soufflerie ──
const taille = (g, k) => g.scale(k, k, k);
const bras = c => geoDe(g => { // bras articulé, vu de profil : épaule, bras, avant-bras, pince
  g.cyl(0.035, 0.04, 0.04, 8, c); g.box(0.03, 0.16, 0.03, c, { y: 0.04, z: 0.02, rx: 0.35 }); g.ball(0.025, DARKM, { y: 0.19, z: 0.07 });
  g.box(0.025, 0.025, 0.14, c, { y: 0.19, z: 0.14 }); g.box(0.04, 0.03, 0.02, DARKM, { y: 0.175, z: 0.22 });
});
function halleEssais(rng) {
  const m = M(); sol(m, 0.62, 0xc4c6ca);
  m.body.box(0.7, 0.012, 0.36, 0x8e939c, { x: -0.06, y, z: -0.2 });                                            // dalle
  m.body.box(0.7, 0.24, 0.03, 0xe6e8ec, { x: -0.06, y, z: -0.38 });                                             // mur du fond ; côtés vitrés, avant ouvert
  for (const x of [-0.4, 0.28]) { m.win.box(0.012, 0.2, 0.36, 0xbfe4f2, { x, y: y + 0.02, z: -0.2 }); m.body.box(0.03, 0.24, 0.03, 0xe6e8ec, { x, y, z: -0.03 }); }
  for (let k = 0; k < 4; k++) m.body.roof(0.175, 0.4, 0.07, k % 2 ? 0x9fc8e0 : 0xf28c28, { x: -0.32 + k * 0.175, y: y + 0.24, z: -0.2, ry: Math.PI / 2 }); // sheds, orange et vitrés
  for (const [x, d] of [[-0.24, 0], [0.1, 2]]) { // deux bras qui pivotent sur la ligne d'essai
    m.body.box(0.1, 0.03, 0.1, 0x3a3f4a, { x, y: y + 0.012, z: -0.22 });
    A(m, 'bras' + x, bras(0xf28c28), (t, o) => o.makeRotationY(Math.sin(t * 0.9 + d) * 1.3).setPosition(x, y + 0.042, -0.22));
  }
  m.body.box(0.12, 0.05, 0.08, 0x5a7ad8, { x: -0.07, y: y + 0.012, z: -0.12 });                                  // pièce sur le banc
  for (let k = 0; k < 6; k++) m.body.box(0.04, 0.003, 0.02, k % 2 ? 0x2a2730 : PAL.yellow, { x: -0.36 + k * 0.12, y: y + 0.013, z: -0.01 }); // marquage
  m.body.cyl(0.09, 0.1, 0.06, 10, 0x3a3f4a, { x: 0.36, y, z: 0.2 });                                            // le grand bras du parvis, emblème du labo
  A(m, 'grandbras', taille(bras(0xf28c28), 2.2), (t, o) => o.makeRotationY(Math.sin(t * 0.4) * 1.8 + 2.4).setPosition(0.36, y + 0.06, 0.2));
  m.height = 0.55; return m;
}
function piste(rng) {
  const m = M(); sol(m, 0.62, 0xc4c6ca);
  const P = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.283; return [Math.sin(a) * 0.42, Math.cos(a) * 0.3 - 0.02]; });
  for (let i = 0; i < 14; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % 14]; m.body.box(Math.hypot(x1 - x0, z1 - z0) + 0.02, 0.006, 0.1, 0x3a3f4a, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }).box(Math.hypot(x1 - x0, z1 - z0) * 0.6, 0.002, 0.008, PAL.yellow, { x: (x0 + x1) / 2, y: y + 0.006, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }); } // piste en anneau, ligne médiane
  m.body.cyl(0.2, 0.2, 0.008, 16, 0x8fc06a, { y, z: -0.02, sx: 1.4 });
  const tour = trajet(P, 0.05, y + 0.006, { loop: true });
  for (let k = 0; k < 3; k++) A(m, 'agv' + k, geoDe(g => { g.box(0.1, 0.04, 0.07, [0xf28c28, 0xf2f2f2, 0x5a7ad8][k], { y: 0.006 }); g.box(0.045, 0.04, 0.045, DARKM, { y: 0.046 }); g.box(0.012, 0.012, 0.012, 0x3ad0ff, { y: 0.086 }); }), (t, o) => tour(t + k * 12, o)); // robots mobiles, espacés sur l'anneau
  m.body.box(0.06, 0.12, 0.05, 0xf2f2f2, { x: 0.05, y: y + 0.008, z: -0.02 }); m.body.ball(0.03, 0xf2f2f2, { x: 0.05, y: y + 0.16, z: -0.02 }); m.neon.box(0.03, 0.008, 0.004, 0x3ad0ff, { x: 0.05, y: y + 0.165, z: 0.008 }); // robot humanoïde
  m.body.box(0.18, 0.08, 0.1, 0xe6e8ec, { x: -0.3, y, z: -0.4 }); m.win.box(0.14, 0.04, 0.006, 0xffe2a8, { x: -0.3, y: y + 0.02, z: -0.349 });
  m.height = 0.3; return m;
}
function soufflerie(rng) {
  const m = M(); sol(m, 0.62, 0xc4c6ca);
  const prof = [[0.2, 0], [0.12, 0.12], [0.11, 0.5], [0.15, 0.7], [0.17, 0.8]]; // pavillon, veine, diffuseur
  m.body.lathe(prof, 16, 0xd8dce2, { y: y + 0.2, z: 0.38, rx: -Math.PI / 2 });
  m.body.cyl(0.19, 0.19, 0.004, 16, 0x2a2e38, { y: y + 0.2, z: 0.379, rx: Math.PI / 2 });                       // la bouche, sombre
  for (const z of [0.3, 0.0, -0.3]) m.body.box(0.04, 0.2, 0.06, 0x9aa0aa, { y, z });                            // pieds
  m.body.box(0.16, 0.08, 0.18, 0xe6e8ec, { x: 0.18, y: y + 0.11, z: 0.05 }); m.win.box(0.006, 0.04, 0.12, 0xd8f4ff, { x: 0.261, y: y + 0.13, z: 0.05 }); // veine d'essai vitrée
  A(m, 'helice', geoDe(g => { g.box(0.3, 0.05, 0.004, DARKM, { y: -0.025 }); g.box(0.05, 0.3, 0.004, DARKM, { y: -0.15 }); g.ball(0.03, DARKM); }), { pivot: [0, y + 0.2, -0.42], axis: 'z', speed: 5 }); // le grand ventilateur au bout
  m.body.box(0.2, 0.12, 0.14, 0xb8bcc4, { x: -0.3, y, z: -0.3 }); m.body.cyl(0.03, 0.03, 0.1, 8, METAL, { x: -0.3, y: y + 0.12, z: -0.3 }); // poste électrique des moteurs
  m.height = 0.42; return m;
}

specialite('campus', 'medicale', {
  nom: 'Recherche médicale', r: ['e:hopital', '-', '-'], p,
  icone: '🧬',
  cout: 4000, entretien: 90, tech: null,
  plus: 'Santé ⚕️ alentour, la santé compte plus sur toute l’île, et des brevets 📜.',
  moins: 'Laboratoires classés (risque ☢️) ; il leur faut de la chimie ⚗️.',
  effets: { emplois: 250, recherche: 2, prod: { brevets: 1 }, besoin: { chimie: 2 }, conso: { elec: 4, eau: 4 } },
  voisinage: { sante: [2, 2], risque: [1, 1] },
  bonus: { sante: 0.1 },
  profils: ['savoir'],
  dessin(m, rng, k, niveau, O) { poser(m, rng, k, [null, laboP3, cryo], O); },
});
specialite('campus', 'observatoire', {
  nom: 'Observatoire astronomique', r: ['-', '-', '-'], p,
  icone: '🔭',
  cout: 5500, entretien: 120, tech: null,
  plus: 'Beaucoup de recherche 🔬 et des visiteurs : attrait touristique.',
  moins: 'Cher à poser et à entretenir, peu d’emplois et aucun brevet ; la lumière 💡 des commerces, du port ou de l’aéroport voisins aveugle ses télescopes.',
  effets: { emplois: 80, recherche: 5, attrait: 10, conso: { elec: 3 } },
  voisinage: { prestige: [1, 2] },
  sensibilite: { lumiere: -3 }, // la lumière reçue fait baisser le cadre, donc la recherche de tout le campus
  bonus: { tourisme: 0.03 },
  profils: ['savoir', 'tourisme'],
  dessin(m, rng, k, niveau, O) { poser(m, rng, k, [grandTelescope, radiotelescope, planetarium], O); },
});
specialite('campus', 'numerique', {
  nom: 'Technologies numériques', r: ['-', '-', '-'], p,
  icone: '💻',
  cout: 4500, entretien: 100, tech: null,
  plus: 'Recherche 🔬 et brevets 📜 ; toute la recherche de l’île +5 %.',
  moins: 'Son centre de calcul dévore l’électricité ⚡.',
  effets: { emplois: 300, recherche: 3, prod: { brevets: 2 }, conso: { elec: 14, eau: 3 } },
  bonus: { recherche: 0.05 },
  profils: ['electronique', 'savoir'],
  dessin(m, rng, k, niveau, O) { poser(m, rng, k, [datacenter, incubateur, mat], O); },
});
specialite('campus', 'robotique', {
  nom: 'Robotique', r: ['-', '-', '-'], p,
  icone: '🤖',
  cout: 9000, entretien: 40, tech: 'automatisation',
  plus: 'Production des zones industrielles +20 % sur toute l’île, et des brevets 📜.',
  moins: 'Chère, gourmande en électricité ⚡ et en électronique 💻 ; bancs d’essai bruyants.',
  effets: { emplois: 250, recherche: 2, prod: { brevets: 1 }, besoin: { electronique: 2 }, conso: { elec: 8 } },
  voisinage: { bruit: [1, 1] },
  bonus: { production: 0.2 },
  profils: ['electronique', 'industrie'],
  dessin(m, rng, k, niveau, O) { poser(m, rng, k, [halleEssais, piste, soufflerie], O); },
});

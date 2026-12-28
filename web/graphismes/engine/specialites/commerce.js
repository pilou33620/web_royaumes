// Spécialités de la famille « commerce » (quartiers modernes : commerce). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : (Base au niveau 3 : 2 700 emplois, impôts ×1,3, camions [1, 1].)
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';
import { nouveauModele } from '../models.js';

const { MOB, geoDe, taille, anime, incruster, auto, camion, passant, lamp, bench } = OUTILS;
const PI = Math.PI, OR = 0xe8c04a, VERRE = 0xa9cfe4, ACIER = 0x8a929c;

/** Pose un bâtiment dessiné dans son repère (sol en y = 0, façade vers +z) dans chaque secteur de l'emplacement k, façade vers le carrefour. */
function poser(m, k, R, ...dessins) {
  OUTILS.secteurs(k, R).forEach((s, j) => { const t = nouveauModele(); t.height = 0.2; dessins[j](t); incruster(m, t, s.x, s.z, 1, s.a + PI); });
}
/** Un parking (asphalte, places, voitures garées, lampadaires), w × d, à l'échelle S (S > 1 : dans un décor posé en miniature). */
function parkingDe(t, rng, w, d, S = 1, x = 0, z = 0) {
  const b = t.body;
  b.box(w * S, 0.003 * S, d * S, 0x5c5f66, { x: x * S, z: z * S });
  const n = Math.floor(w / 0.034);
  for (const r of [-1, 1]) for (let i = 0; i <= n; i++) {
    const px = x - w / 2 + 0.006 + i * (w - 0.012) / n, pz = z + r * d * 0.28;
    b.box(0.002 * S, 0.0015 * S, d * 0.36 * S, 0xf0ece4, { x: px * S, y: 0.003 * S, z: pz * S });
    if (i < n && rng() < 0.7) garer(t, taille(auto([0xe0503a, 0x3a6fd8, 0xf2f0ea, 0x2f3446, 0xf2b033, 0x6bbf59][Math.floor(rng() * 6)]), MOB * 0.9 * S), (px + (w - 0.012) / n / 2) * S, pz * S, r > 0 ? 0 : PI, 0.003 * S);
  }
  for (const s of [-1, 1]) lamp(t, (x + s * w * 0.3) * S, z * S, 0.003 * S, 0.06 * S);
}
/** Un véhicule ou un passant déjà coloré (auto, camion, passant), posé immobile. */
const garer = (t, geo, x, z, ry = 0, y = 0.003) => incruster(t, { body: geo, height: 0.01 }, x, z, 1, ry, y);

// ── La base : sans principal (deux spécialités prennent les six secteurs), ses deux parkings dans la couronne ─────────────
OUTILS.decor('parkingCommerce', (m, ep, rng) => { parkingDe(m, rng, 0.3, 0.2, 1 / 0.29); }); // (la couronne pose ses décors « d: » à l'échelle ≈ 0,29)
baseModerne('commerce', { c: '-', d: undefined, r: ['d:parkingCommerce', 'n:gratteciel', 'n:gratteciel', 'd:parkingCommerce', 'n:immeuble', 'n:gratteciel'] });

// ── Petites pièces ───────────────────────────────────────────
/** Un auvent rayé (store de boutique ou d'étal), w de large, à la hauteur y, penché vers +z. */
function auvent(t, x, z, y, w, c, d = 0.03) {
  const n = Math.max(2, Math.round(w / 0.012));
  for (let i = 0; i < n; i++) t.body.box(w / n, 0.003, d, i % 2 ? 0xf6f2ea : c, { x: x - w / 2 + (i + 0.5) * w / n, y, z, rx: 0.35 });
}
/** Un étal de marché : tréteaux, cagettes de fruits et légumes, auvent rayé (à l'échelle e). */
function etal(t, x, z, c, rng, e = 1.3) {
  t.body.box(0.05 * e, 0.016 * e, 0.022 * e, 0xb08a5a, { x, z });
  for (let i = 0; i < 3; i++) t.body.box(0.014 * e, 0.006 * e, 0.016 * e, [0xe8742e, 0xd8433a, 0x7fb23c, 0xf2c94c, 0x8a4fb0][Math.floor(rng() * 5)], { x: x + (i - 1) * 0.016 * e, y: 0.016 * e, z: z + 0.002 * e });
  for (const u of [-0.024, 0.024]) t.body.box(0.002 * e, 0.034 * e, 0.002 * e, 0x6a6a6a, { x: x + u * e, z: z - 0.01 * e });
  auvent(t, x, z, 0.034 * e, 0.056 * e, c, 0.03 * e);
}
const gens = (t, pts, v, k, dt = 0) => anime(t, taille(passant([0xe0503a, 0x3a6fd8, 0xf2c94c, 0x6bbf59, 0xb48ce0, 0x2f3446][k % 6]), MOB), pts, v, {}, dt, 0.003);
/** Des fenêtres en bandeaux sur les quatre faces d'un bloc w × d, de y0 à y1. */
const bandeaux = (t, w, d, y0, y1, pas, x = 0, z = 0, c = 0xfff0c8) => { for (let y = y0; y < y1 - 0.01; y += pas) t.win.box(w + 0.003, pas * 0.32, d + 0.003, c, { x, y, z }); };

// ── Centre commercial ─────────────────────────────────────────
// Le mall à verrière, l'hypermarché sur son parking, l'entrepôt de livraison et ses camions (le trafic qu'il répand).
specialite('commerce', 'centre_commercial', {
  nom: 'Centre commercial', icone: '🛍️',
  cout: 4000, entretien: 70, tech: null,
  plus: 'Beaucoup d’emplois et d’impôts (+40 %), un peu de tourisme.',
  moins: 'Camions de livraison 🚚 alentour, il lui faut des biens 📦 et beaucoup d’électricité.',
  effets: { emplois: 900, impots: 0.4, attrait: 3, besoin: { biens: 4 }, conso: { elec: 10, dechets: 6 } },
  voisinage: { trafic: [1, 1] },
  profils: ['industrie'],
  r: ['-', '-', '-'],
  dessin(m, rng, k) {
    poser(m, k, 0.56, t => { // le mall : galerie basse, verrière en berceau, grande enseigne d'entrée, totem lumineux
      const b = t.body;
      b.box(0.3, 0.085, 0.2, 0xf1ece2); b.box(0.306, 0.012, 0.206, 0xd9d2c4, { y: 0.085 });
      t.win.box(0.29, 0.03, 0.203, 0xcfe6f2, { y: 0.012 });                                               // vitrines du rez-de-chaussée
      for (const z of [-0.101, 0.101]) for (const [x, c] of [[-0.1, 0xff5a8a], [0.1, 0x3fc8e8]]) t.neon.box(0.06, 0.012, 0.004, c, { x, y: 0.058, z }); // enseignes des boutiques (des deux côtés)
      b.cyl(0.055, 0.055, 0.26, 14, VERRE, { rz: PI / 2, x: 0.13, y: 0.085 });                             // verrière en berceau
      for (let i = 0; i < 6; i++) b.cyl(0.057, 0.057, 0.004, 14, 0xe8ecf0, { rz: PI / 2, x: -0.11 + i * 0.044, y: 0.085 });
      for (const s of [-1, 1]) { // portail et marquise, côté carrefour et côté extérieur (vu de loin)
        b.box(0.09, 0.13, 0.03, 0xd8433a, { z: s * 0.105 }); b.box(0.1, 0.006, 0.05, 0xf6f2ea, { y: 0.045, z: s * 0.12 });
        t.neon.box(0.06, 0.03, 0.004, 0xffe27a, { y: 0.085, z: s * 0.121 }); t.win.box(0.05, 0.04, 0.004, 0xcfe6f2, { z: s * 0.121 });
      }
      for (const x of [-0.11, -0.06, 0.06]) b.box(0.03, 0.016, 0.025, 0xc8ccd4, { x, y: 0.097, z: -0.07 });  // climatiseurs
      b.box(0.012, 0.2, 0.012, 0x4a4e58, { x: 0.14, z: 0.13 }); b.box(0.05, 0.07, 0.014, 0x2f3446, { x: 0.14, y: 0.15, z: 0.13 }); // totem
      for (const [y, c] of [[0.2, 0xd8433a], [0.178, 0xffe27a], [0.156, 0x3fc8e8]]) t.neon.box(0.042, 0.014, 0.016, c, { x: 0.14, y, z: 0.13 });
      gens(t, [[-0.12, 0.13], [0.0, 0.135], [0.1, 0.16]], 0.02, 0); gens(t, [[0.08, 0.14], [-0.02, 0.15], [-0.14, 0.12]], 0.018, 1, 6);
      t.height = 0.22;
    }, t => { // l'hypermarché : grande boîte à enseigne bleue, auvent de caddies, son parking devant
      const b = t.body;
      b.box(0.26, 0.07, 0.11, 0xe9e6e0, { z: -0.07 }); b.box(0.264, 0.006, 0.114, 0xc8ccd4, { y: 0.07, z: -0.07 }); b.box(0.264, 0.024, 0.006, 0x2f6fd8, { y: 0.046, z: -0.013 }); // toit, bandeau d'enseigne
      t.neon.box(0.11, 0.014, 0.004, 0xffe27a, { y: 0.054, z: -0.012 }); t.win.box(0.06, 0.03, 0.004, 0xcfe6f2, { x: -0.05, z: -0.013 });
      b.box(0.06, 0.004, 0.03, 0x2f6fd8, { x: -0.05, y: 0.038, z: 0.0 }); for (const x of [-0.077, -0.023]) b.box(0.003, 0.038, 0.003, ACIER, { x, z: 0.013 });
      b.box(0.04, 0.025, 0.02, 0xd8dce2, { x: 0.08, z: 0.0 }); b.box(0.044, 0.003, 0.024, 0x2f6fd8, { x: 0.08, y: 0.025, z: 0.0 }); // abri à caddies
      parkingDe(t, rng, 0.26, 0.11, 1, 0, 0.075);
      anime(t, taille(auto(0xf2b033), MOB), [[0.15, 0.13], [-0.15, 0.13]], 0.03, {}, 3, 0.004);
      t.height = 0.1;
    }, t => { // l'entrepôt de livraison : bardage nervuré, quais, camions à quai et un camion qui part
      const b = t.body;
      b.box(0.24, 0.08, 0.13, 0xc9d0d8, { z: -0.05 }); b.box(0.246, 0.008, 0.136, 0x8a929c, { y: 0.08, z: -0.05 });
      for (let i = 0; i < 12; i++) b.box(0.003, 0.08, 0.134, 0xb4bcc6, { x: -0.115 + i * 0.021, z: -0.05 });
      b.box(0.3, 0.003, 0.11, 0x7a7d84, { z: 0.07 });                                                     // la cour
      for (let i = 0; i < 4; i++) {
        const x = -0.09 + i * 0.06;
        b.box(0.036, 0.05, 0.004, 0x5a5f68, { x, z: 0.016 }); b.box(0.04, 0.012, 0.012, 0xf2c94c, { x, z: 0.022 }); // portes de quai, butoirs
        if (i !== 2) garer(t, taille(camion([0xf2f0ea, 0x3a6fd8, 0xf2f0ea, 0xd8433a][i]), 0.42), x, 0.06, PI);
      }
      b.box(0.24, 0.004, 0.02, 0xf2c94c, { y: 0.003, z: 0.12 });                                          // ligne jaune de la cour
      anime(t, taille(camion(0x6bbf59), 0.42), [[0.03, 0.06], [0.03, 0.1], [0.18, 0.17]], 0.025, { flip: false }, 0, 0.004);
      t.height = 0.1;
    });
  },
});

// ── Marché et artisanat ──────────────────────────────────────
// La halle de fer et de verre, le marché en plein air, la rue des artisans et sa terrasse : petit, coloré, plein de monde.
specialite('commerce', 'marche', {
  nom: 'Marché et artisanat', icone: '🥖',
  cout: 1800, entretien: 25, tech: null,
  plus: 'Alimentation 🥖 et un peu de biens 📦, convivial : bonheur et touristes.',
  moins: 'Peu d’impôts (−25 %) et moins d’emplois ; ça sent la marée sur la place.',
  effets: { emplois: 200, impots: -0.25, prod: { alimentation: 8, biens: 2 }, loisir: 2, attrait: 4, bonheur: 4 },
  mult: { emplois: 0.85 },
  voisinage: { odeurs: [1, 0] },
  profils: ['vin', 'tourisme'],
  r: ['-', '-', '-'],
  dessin(m, rng, k) {
    poser(m, k, 0.56, t => { // la halle Baltard : piliers verts, toit d'ardoise à lanterneau vitré, étals dessous
      const b = t.body, V = 0x3f6a4a;
      b.box(0.28, 0.006, 0.2, 0xcfc6b4);
      for (const x of [-0.12, -0.06, 0, 0.06, 0.12]) for (const z of [-0.085, 0.085]) b.box(0.006, 0.075, 0.006, V, { x, z });
      b.box(0.27, 0.008, 0.19, V, { y: 0.075 });
      b.roof(0.29, 0.21, 0.045, 0x56636e, { y: 0.083 });
      b.box(0.24, 0.026, 0.07, VERRE, { y: 0.105 }); b.roof(0.25, 0.08, 0.02, 0x56636e, { y: 0.131 });  // lanterneau
      b.box(0.08, 0.05, 0.004, V, { y: 0.075, z: 0.1 }); b.cyl(0.016, 0.016, 0.004, 12, 0xf6f2ea, { y: 0.1, z: 0.103, rx: PI / 2 }); // pignon et horloge
      for (let i = 0; i < 6; i++) etal(t, -0.1 + (i % 3) * 0.1, i < 3 ? -0.035 : 0.04, [0xd8433a, 0x3fa86b, 0xf2c94c][i % 3], rng);
      gens(t, [[-0.13, 0.005], [0.13, 0.005]], 0.02, 2); gens(t, [[0.12, 0.0], [-0.12, 0.01]], 0.017, 3, 4);
      t.height = 0.15;
    }, t => { // le marché de plein air : trois rangées d'étals sous des auvents rayés, un platane, la foule
      t.body.box(0.27, 0.004, 0.22, 0xd2cfc8);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) if (!(r === 1 && i === 1)) etal(t, -0.085 + i * 0.085, -0.075 + r * 0.075, [0xd8433a, 0x3a6fd8, 0xf2c94c, 0x3fa86b, 0xe8742e][(r * 3 + i) % 5], rng);
      OUTILS.arbre(t, 0, 0, 'moderne', rng, 1.6); // (arbre() pose au-dessus de Y0 : le petit écart ne se voit pas)
      for (let i = 0; i < 4; i++) gens(t, [[-0.13, -0.04 + (i % 2) * 0.075], [0.13, -0.04 + (i % 2) * 0.075]], 0.015 + i * 0.004, i + 1, i * 5);
      t.height = 0.12;
    }, t => { // la rue des artisans : maisons étroites à toits de tuiles, boutiques à stores, four du boulanger, terrasse de café
      const b = t.body;
      [[0xf2d7a6, 0xd8433a], [0xe8b4a0, 0x3fa86b], [0xf4eee0, 0x3a6fd8], [0xc9d8b8, 0xe8742e]].forEach(([mur, store], i) => {
        const x = -0.105 + i * 0.07, h = 0.075 + (i % 2) * 0.02;
        b.box(0.066, h, 0.08, mur, { x, z: -0.06 }); b.roof(0.07, 0.086, 0.03, 0xb5523a, { x, y: h, z: -0.06 });
        t.win.box(0.046, 0.025, 0.004, 0xffe2a8, { x, y: 0.006, z: -0.019 }); t.win.box(0.04, 0.008, 0.004, 0xffe2a8, { x, y: h * 0.62, z: -0.019 });
        auvent(t, x, -0.008, 0.035, 0.06, store);
      });
      b.box(0.012, 0.05, 0.012, 0x9a5a3a, { x: -0.115, y: 0.085, z: -0.08 }); t.emitters.push({ x: -0.115, y: 0.14, z: -0.08, type: 'smoke', rate: 0.5 }); // le four à pain
      b.ball(0.012, 0xd8a24a, { x: -0.105, y: 0.06, z: -0.012, sx: 1.8 });                               // l'enseigne : un pain doré
      b.box(0.28, 0.003, 0.08, 0xd8cdb8, { z: 0.06 });                                                    // la terrasse
      for (let i = 0; i < 4; i++) {
        const x = -0.1 + i * 0.066, z = 0.055 + (i % 2) * 0.03;
        b.cyl(0.008, 0.008, 0.016, 8, 0xf6f2ea, { x, z }); b.cyl(0.0015, 0.0015, 0.05, 4, 0x6a6a6a, { x, z }); b.cone(0.03, 0.014, 8, [0xd8433a, 0xf6f2ea, 0x3fa86b, 0xf2c94c][i], { x, y: 0.045, z });
      }
      bench(t, 0.11, 0.105, 0, 0);
      gens(t, [[-0.14, 0.02], [0.14, 0.02]], 0.02, 4); gens(t, [[0.13, 0.03], [-0.13, 0.025]], 0.016, 5, 7);
      t.height = 0.14;
    });
  },
});

// ── Quartier d'affaires ──────────────────────────────────────
// Trois silhouettes que la base n'a pas : la tour ronde à enseigne tournante, les tours jumelles à passerelle, la tour à gradins et son héliport.
specialite('commerce', 'affaires', {
  nom: 'Quartier d’affaires', icone: '🏢',
  cout: 9000, entretien: 120, tech: 'informatique',
  plus: 'Impôts élevés (+50 %), prestige alentour, et +3 % d’impôts sur toute l’île.',
  moins: 'Cher, gourmand en électricité ⚡ et en électronique 💻, et peu d’emplois pour sa taille.',
  effets: { emplois: 450, impots: 0.5, besoin: { electronique: 2 }, conso: { elec: 14 } },
  voisinage: { prestige: [2, 1], lumiere: [1, 1] },
  bonus: { impots: 0.03 },
  profils: ['electronique', 'savoir'],
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau) {
    const H = niveau >= 3 ? 1 : 0.8; // (au niveau 2, les tours sont encore moins hautes)
    poser(m, k, 0.55, t => { // la tour ronde, verre bleu, couronne et enseigne qui tourne
      const b = t.body, h = 0.74 * H;
      b.box(0.2, 0.006, 0.18, 0xe9ecf0); b.cyl(0.075, 0.08, 0.03, 16, 0xdfe4ea);
      b.cyl(0.065, 0.068, h, 16, 0x7fb4d8); for (let y = 0.05; y < h - 0.02; y += 0.045) t.win.cyl(0.068, 0.07, 0.016, 16, 0xfff0c8, { y });
      b.cyl(0.072, 0.072, 0.02, 16, 0xe9f2f6, { y: h }); b.cyl(0.05, 0.05, 0.04, 12, 0xcfe3ee, { y: h + 0.02 }); b.cyl(0.003, 0.004, 0.08, 4, ACIER, { y: h + 0.06 });
      t.parts.push({ id: 'enseigne', glow: true, geo: geoDe(g => { g.box(0.1, 0.03, 0.008, OR); g.box(0.008, 0.03, 0.1, 0xd9573b); }), pivot: [0, h + 0.09, 0], axis: 'y', speed: 0.7 });
      t.height = h + 0.15;
    }, t => { // les tours jumelles : verre sombre, ailettes, passerelle à mi-hauteur, flèches
      const b = t.body, h = 0.66 * H;
      b.box(0.24, 0.006, 0.16, 0xe9ecf0);
      for (const x of [-0.06, 0.06]) {
        b.box(0.075, h, 0.075, 0x4f86a8, { x }); bandeaux(t, 0.075, 0.075, 0.04, h, 0.05, x, 0, 0xcfe6ff);
        for (const s of [-1, 1]) b.box(0.006, h + 0.02, 0.006, 0xd8e2ea, { x: x + s * 0.0375, z: 0.0375 });
        b.box(0.05, 0.04, 0.05, 0x2f5470, { x, y: h }); b.cyl(0.002, 0.005, 0.12, 4, 0xd8e2ea, { x, y: h + 0.04 }); t.neon.box(0.008, 0.008, 0.008, 0xff3b3b, { x, y: h + 0.16 });
      }
      b.box(0.05, 0.03, 0.03, 0xd8e2ea, { y: h * 0.55 }); t.win.box(0.05, 0.012, 0.032, 0xcfe6ff, { y: h * 0.55 + 0.01 });
      t.height = h + 0.17;
    }, t => { // la tour à gradins à couronne dorée, son socle à héliport, le parvis et sa sculpture
      const b = t.body, h = 0.52 * H;
      b.box(0.26, 0.006, 0.2, 0xe9ecf0);
      b.box(0.24, 0.06, 0.09, 0xd6dce4, { z: -0.05 }); bandeaux(t, 0.24, 0.09, 0.012, 0.06, 0.024, 0, -0.05);
      b.cyl(0.035, 0.035, 0.004, 12, 0x4a4e58, { x: 0.075, y: 0.06, z: -0.05 }); b.box(0.004, 0.002, 0.03, 0xf6f2ea, { x: 0.065, y: 0.064, z: -0.05 }); b.box(0.004, 0.002, 0.03, 0xf6f2ea, { x: 0.085, y: 0.064, z: -0.05 }); b.box(0.02, 0.002, 0.004, 0xf6f2ea, { x: 0.075, y: 0.064, z: -0.05 }); // héliport
      for (const [w, y0, y1, c] of [[0.1, 0, h, 0x6a80a0], [0.08, h, h * 1.15, 0x6a80a0], [0.06, h * 1.15, h * 1.27, OR]]) { b.box(w, y1 - y0, w, c, { x: -0.05, y: y0, z: -0.04 }); if (c !== OR) bandeaux(t, w, w, y0 + 0.03, y1, 0.05, -0.05, -0.04); } // gradins, couronne dorée
      b.cyl(0.002, 0.004, 0.1, 4, ACIER, { x: -0.05, y: h * 1.27, z: -0.04 });
      b.box(0.04, 0.008, 0.04, 0xd8d2c8, { x: 0.06, z: 0.06 }); b.box(0.035, 0.035, 0.035, 0xd8433a, { x: 0.06, y: 0.03, z: 0.06, rx: 0.6, rz: 0.6 }); // la sculpture
      bench(t, -0.03, 0.08, 0, 0); gens(t, [[-0.12, 0.07], [0.12, 0.09]], 0.02, 5); gens(t, [[0.1, 0.03], [-0.1, 0.1]], 0.016, 0, 5);
      t.height = h * 1.27 + 0.1;
    });
  },
});

// ── Boutiques de luxe ────────────────────────────────────────
// Le grand magasin à coupole dorée, l'allée des boutiques à stores noirs, la joaillerie de verre et son diamant qui tourne.
specialite('commerce', 'luxe', {
  nom: 'Boutiques de luxe', icone: '💎',
  cout: 11000, entretien: 110, tech: 'luxe',
  plus: 'Grand attrait touristique, prestige jusqu’à 2 cases, impôts +35 %.',
  moins: 'Très chère, peu d’emplois (boutiques au lieu de grandes surfaces), il lui faut du vin 🍷.',
  effets: { emplois: 150, impots: 0.35, attrait: 14, besoin: { vin: 2 } },
  mult: { emplois: 0.8 },
  voisinage: { prestige: [2, 2], lumiere: [1, 1] },
  bonus: { tourisme: 0.03 },
  profils: ['tourisme', 'vin'],
  r: ['-', '-', '-'],
  dessin(m, rng, k) {
    poser(m, k, 0.56, t => { // le grand magasin : pierre de taille, corniches, toit d'ardoise, coupole dorée à lanternon, drapeaux
      const b = t.body, P = 0xf0e6d0;
      b.box(0.26, 0.12, 0.17, P, { z: -0.02 });
      for (const y of [0.04, 0.08, 0.12]) b.box(0.266, 0.006, 0.176, 0xdccdb0, { y: y - 0.003, z: -0.02 });
      b.box(0.24, 0.035, 0.15, 0x4f5868, { y: 0.123, z: -0.02 });                                        // mansarde d'ardoise
      for (let i = 0; i < 7; i++) for (const y of [0.012, 0.052, 0.09]) t.win.box(0.016, 0.022, 0.004, 0xffe2a8, { x: -0.105 + i * 0.035, y, z: 0.067 });
      b.box(0.24, 0.004, 0.02, 0x2a2a30, { y: 0.036, z: 0.075 }); t.neon.box(0.2, 0.003, 0.003, OR, { y: 0.04, z: 0.086 }); // marquise noire, filet doré
      b.cyl(0.045, 0.045, 0.03, 16, P, { y: 0.12, z: 0.0 });
      b.lathe([[0.048, 0], [0.046, 0.02], [0.038, 0.04], [0.024, 0.054], [0.001, 0.06]], 16, OR, { y: 0.15 });
      b.cyl(0.008, 0.01, 0.03, 8, OR, { y: 0.205 }); b.cyl(0.002, 0.002, 0.03, 4, OR, { y: 0.235 });
      for (const s of [-1, 1]) { b.cyl(0.0015, 0.0015, 0.05, 4, ACIER, { x: s * 0.12, y: 0.155, z: 0.06 }); b.box(0.025, 0.014, 0.002, s < 0 ? 0x2f3a6a : 0xb0303a, { x: s * 0.12 + 0.012, y: 0.19, z: 0.06 }); }
      t.height = 0.25;
    }, t => { // l'allée des boutiques : vitrines éclairées, stores noirs, palmiers en bacs, tapis rouge, la berline noire
      const b = t.body;
      b.box(0.28, 0.004, 0.2, 0xf4f1ea);                                                                  // dallage de marbre
      for (let i = 0; i < 4; i++) {
        const x = -0.105 + i * 0.07, h = 0.085 + (i % 2) * 0.02;
        b.box(0.066, h, 0.08, i % 2 ? 0xf6f2ea : 0x2a2a30, { x, z: -0.06 }); b.box(0.068, 0.006, 0.082, 0xe8e2d4, { x, y: h, z: -0.06 }); t.neon.box(0.06, 0.003, 0.003, OR, { x, y: h - 0.008, z: -0.019 }); t.win.box(0.05, 0.016, 0.004, 0xffe2a8, { x, y: h * 0.62, z: -0.019 }); // corniche, filet doré, étage
        t.win.box(0.05, 0.04, 0.004, 0xfff0c8, { x, y: 0.004, z: -0.019 }); b.box(0.056, 0.004, 0.024, 0x1e1e24, { x, y: 0.048, z: -0.008, rx: 0.3 });
      }
      b.box(0.03, 0.002, 0.08, 0xb0303a, { x: 0.035, y: 0.004, z: 0.03 });                                // tapis rouge
      for (const x of [-0.12, -0.04, 0.12]) { b.box(0.02, 0.016, 0.02, 0xe8e2d4, { x, z: 0.02 }); b.cyl(0.002, 0.003, 0.06, 4, 0x8a6a4a, { x, y: 0.016, z: 0.02 }); for (let a = 0; a < 5; a++) b.box(0.03, 0.002, 0.007, 0x4f8a3a, { x: x + Math.cos(a * 1.26) * 0.012, y: 0.072, z: 0.02 + Math.sin(a * 1.26) * 0.012, ry: -a * 1.26, rz: -0.4 }); } // palmiers
      garer(t, taille(auto(0x1e1e24), MOB * 1.1), -0.02, 0.09, PI / 2);
      gens(t, [[0.035, 0.07], [0.035, -0.01]], 0.012, 5); gens(t, [[-0.13, 0.05], [0.13, 0.06]], 0.018, 4, 3);
      t.height = 0.1;
    }, t => { // la joaillerie : cube de verre cerclé d'or sur une esplanade de marbre, bassin, et le grand diamant qui tourne
      const b = t.body;
      b.box(0.26, 0.006, 0.2, 0xf4f1ea);
      b.box(0.1, 0.1, 0.1, 0xbfe0f0, { x: -0.05, z: -0.03 }); t.win.box(0.09, 0.08, 0.102, 0xfff4dc, { x: -0.05, y: 0.006, z: -0.03 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.005, 0.1, 0.005, OR, { x: -0.05 + sx * 0.05, z: -0.03 + sz * 0.05 });
      for (const s of [-1, 1]) { b.box(0.104, 0.005, 0.005, OR, { x: -0.05, y: 0.1, z: -0.03 + s * 0.05 }); b.box(0.005, 0.005, 0.104, OR, { x: -0.05 + s * 0.05, y: 0.1, z: -0.03 }); } b.box(0.104, 0.004, 0.104, OR, { x: -0.05, y: 0.006, z: -0.03 });
      b.box(0.09, 0.008, 0.07, 0xf0ece4, { x: 0.07, z: 0.04 }); b.box(0.08, 0.004, 0.06, 0x48c8e8, { x: 0.07, y: 0.006, z: 0.04 }); // bassin
      b.box(0.016, 0.06, 0.016, 0xf4f1ea, { x: 0.07, y: 0.008, z: 0.04 });
      t.parts.push({ id: 'diamant', glow: true, geo: geoDe(g => { g.cone(0.034, 0.022, 8, 0xf2d26a); g.cone(0.034, 0.048, 8, 0xe8c04a, { rx: PI }); }), pivot: [0.07, 0.11, 0.04], axis: 'y', speed: 0.6 });
      for (const x of [-0.11, 0.0]) OUTILS.arbre(t, x, 0.08, 'moderne', rng, 0.9);
      gens(t, [[-0.12, 0.04], [0.12, 0.1]], 0.016, 1); gens(t, [[0.0, 0.03], [-0.05, 0.03]], 0.008, 4, 2);
      t.height = 0.15;
    });
  },
});

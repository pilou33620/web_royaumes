// Spécialités de la famille « industrie » (quartiers modernes : industrie). Mode d'emploi : LISEZMOI.md.
// Règles (catalogue par défaut de src/ville) : La base (niveau 3) : 3 300 emplois, 30 biens 📦 ; chaque spécialité vaut à peu près un niveau de plus, orienté.
import { specialite, baseModerne, OUTILS } from '../Quartiers.js';

// La base devient une zone industrielle générale (les usines spécialisées sont les spécialités) ; sans bâtiment principal,
// pour qu'il ne vienne pas se poser dans les secteurs dessinés par une spécialité. Chaque moitié de couronne garde usine, ateliers et vieille usine.
baseModerne('industrie', { c: '-', r: ['m:usine', 'e:industriel', 'industrie:usine', 'm:usine', 'e:industriel', 'industrie:usine'] });

/** Repère local d'un secteur : x le long de la façade, z vers le carrefour ; → { x, y, z, ry } pour m.body. */
const repere = s => { const t = s.a + Math.PI, c = Math.cos(t), n = Math.sin(t); return (lx, lz, y = OUTILS.Y0, dry = 0) => ({ x: s.x + lx * c + lz * n, y, z: s.z - lx * n + lz * c, ry: t + dry }); };
const ORANGE = 0xf08a24, ACIER = 0xb9bcc4, SOMBRE = 0x4a4654;

/** Un bras robot articulé (pied, épaule, bras, avant-bras, pince), qui pivote d'un côté à l'autre. */
function bras(m, O, p, ph, s = 1) {
  const geo = O.geoDe(g => {
    g.cyl(0.009, 0.011, 0.008, 8, SOMBRE); g.box(0.012, 0.01, 0.012, ORANGE, { y: 0.008 });
    g.seg([0, 0.016, 0], [0, 0.042, 0.012], 0.0035, ORANGE); g.ball(0.005, SOMBRE, { y: 0.042, z: 0.012 });
    g.seg([0, 0.042, 0.012], [0, 0.034, 0.036], 0.0028, ORANGE); g.box(0.008, 0.008, 0.006, SOMBRE, { y: 0.028, z: 0.038 });
  }).scale(s, s, s);
  m.parts.push({ id: 'rob' + m.parts.length, geo, pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => o.makeRotationY(p.ry + Math.sin(t * 1.3 + ph) * 0.9).setPosition(p.x, p.y, p.z) });
}
/** Une pièce qui avance en boucle de a à b (convoyeur, chariot automatique) ; ph : décalage (0 à 1). */
function navette(m, geo, a, b, v, ph) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z);
  m.parts.push({ id: 'nav' + m.parts.length, geo, pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => { const k = (t * v / L + ph) % 1; return o.makeRotationY(ry).setPosition(a.x + (b.x - a.x) * k, a.y, a.z + (b.z - a.z) * k); } });
}
/** Un chariot automatique (AGV) : plateau orange, gyrophare, une caisse dessus. */
const agv = O => O.geoDe(g => { g.box(0.016, 0.005, 0.024, ORANGE); g.box(0.012, 0.01, 0.012, 0xc8a070, { y: 0.005 }); g.box(0.003, 0.003, 0.003, 0x40c0ff, { y: 0.005, z: 0.01 }); });

// ── Composants électroniques : salle blanche, cartes électroniques, laboratoire de R&D (modèles de models.js)
specialite('industrie', 'electronique', {
  nom: 'Composants électroniques', icone: '💻',
  cout: 5000, entretien: 70, tech: 'informatique',
  plus: 'Électronique 💻, la ressource la plus chère à l’export ; usine propre, sans nuisance en plus.',
  moins: 'Il lui faut de la chimie ⚗️ (sinon elle tourne au ralenti), beaucoup d’électricité et d’eau pure.',
  effets: { emplois: 500, prod: { electronique: 6 }, besoin: { chimie: 3 }, conso: { elec: 10, eau: 6 } },
  pointe: true, // industrie de pointe : à 50 % sans travailleurs qualifiés (simulation.js, EDUC)
  profils: ['electronique'],
  r: ['m:composants', 'm:cartes', 'm:labo'],
});

// ── Assemblage robotisé : usine automatisée, ligne d'assemblage à bras robots sous portique, entrepôt automatique et ses chariots
specialite('industrie', 'robotique', {
  nom: 'Assemblage robotisé', icone: '🤖',
  cout: 12000, entretien: 40, tech: 'automatisation',
  plus: 'Biens 📦 du quartier ×2,5 et plus d’impôts des entreprises : la plus productive des usines.',
  moins: 'Très chère, gourmande en électricité, et sans électronique 💻 le quartier ne produit plus rien. Plus de camions.',
  effets: { impots: 0.35, besoin: { electronique: 2 }, conso: { elec: 15 } }, // (impôts : sans électronique tout le quartier s'arrête, elle perdait ≈ 170 €/mois)
  mult: { prod: 2.5 }, // (ré-étalonnée : à −40 % d'emplois et ×1,7, elle faisait fuir plus d'habitants qu'elle ne rapportait)
  voisinage: { trafic: [1, 1] },
  bonus: { production: 0.1 },
  profils: ['industrie', 'electronique'],
  r: ['-', '-', '-'],
  dessin(m, rng, k, niveau, O) {
    const [s0, s1, s2] = O.secteurs(k).map(repere), B = m.body;
    // l'usine automatisée : grande halle blanche à bandeau bleu, toiture solaire, baie vitrée sur la cour, un bras qui charge les palettes
    B.box(0.27, 0.075, 0.18, 0xf2f4f6, s0(0, -0.03)); B.box(0.274, 0.012, 0.184, 0x2f7fd0, s0(0, -0.03, O.Y0 + 0.055));
    B.box(0.274, 0.006, 0.184, 0xd8dce2, s0(0, -0.03, O.Y0 + 0.075));
    for (let i = 0; i < 4; i++) B.box(0.055, 0.004, 0.15, 0x2a4cb0, s0(-0.1 + i * 0.066, -0.03, O.Y0 + 0.079, 0));
    m.win.box(0.2, 0.03, 0.004, 0xd8f4ff, s0(-0.02, 0.061, O.Y0 + 0.014)); m.win.box(0.274, 0.01, 0.184, 0xfff0c8, s0(0, -0.03, O.Y0 + 0.04)); // (bandeau éclairé tout autour, la nuit)
    m.neon.box(0.03, 0.03, 0.004, 0x40c0ff, s0(0.105, 0.062, O.Y0 + 0.02)); // l'enseigne
    B.box(0.12, 0.003, 0.05, 0xc8ccd2, s0(0, 0.09)); for (let i = 0; i < 3; i++) B.box(0.024, 0.014, 0.024, 0xc8a070, s0(-0.04 + i * 0.03, 0.1, O.Y0 + 0.003)); // palettes
    bras(m, O, s0(0.06, 0.1), rng() * 6, 1.8);
    // la ligne d'assemblage : convoyeur sous un portique jaune, bras robots de part et d'autre, carrosseries qui défilent
    B.box(0.3, 0.004, 0.16, 0xc8ccd2, s1(0, 0));
    B.box(0.28, 0.012, 0.03, 0x3d3a44, s1(0, 0, O.Y0 + 0.004)); for (let i = 0; i < 6; i++) B.box(0.004, 0.012, 0.03, ACIER, s1(-0.13 + i * 0.052, 0));
    for (const lx of [-0.14, 0, 0.14]) for (const lz of [-0.07, 0.07]) B.box(0.006, 0.1, 0.006, 0xf2c94c, s1(lx, lz));
    for (const lz of [-0.07, 0.07]) B.box(0.3, 0.008, 0.008, 0xf2c94c, s1(0, lz, O.Y0 + 0.1));
    for (const lx of [-0.14, 0, 0.14]) B.box(0.008, 0.008, 0.15, 0xf2c94c, s1(lx, 0, O.Y0 + 0.1));
    for (const lz of [-0.07, 0.07]) m.neon.box(0.27, 0.004, 0.006, 0xfff0c8, s1(0, lz, O.Y0 + 0.093)); // rampes d'éclairage sous le portique
    [-0.09, -0.03, 0.03, 0.09].forEach((lx, i) => { const p = s1(lx, i % 2 ? 0.04 : -0.04); bras(m, O, { ...p, ry: p.ry + (i % 2 ? Math.PI : 0) }, i * 1.7, 1.8); }); // (assez grands pour se voir de loin)
    const debut = s1(-0.14, 0, O.Y0 + 0.016), fin = s1(0.14, 0, O.Y0 + 0.016);
    for (let i = 0; i < 4; i++) navette(m, O.geoDe(g => { g.box(0.018, 0.01, 0.03, [0xd8433a, 0xf2f0ea, 0x3a6fd8, 0x2f3446][i]); g.box(0.014, 0.008, 0.016, 0x9fdcea, { y: 0.01 }); }), debut, fin, 0.02, i / 4);
    // l'entrepôt automatique : haute boîte nervurée, quais, chariots automatiques qui font la navette
    B.box(0.12, 0.17, 0.18, 0xc9ced6, s2(-0.06, -0.03)); B.box(0.124, 0.014, 0.184, 0x2f7fd0, s2(-0.06, -0.03, O.Y0 + 0.15));
    for (let i = 0; i < 5; i++) B.box(0.124, 0.17, 0.006, 0xb0b6c0, s2(-0.06, -0.11 + i * 0.04));
    B.box(0.12, 0.05, 0.13, 0xeef0f2, s2(0.08, -0.05)); for (let i = 0; i < 3; i++) B.box(0.025, 0.035, 0.004, 0x6a6f78, s2(0.045 + i * 0.035, 0.016));
    m.neon.box(0.004, 0.004, 0.004, 0xff3b3b, s2(-0.06, -0.03, O.Y0 + 0.17));
    m.win.box(0.128, 0.01, 0.188, 0xfff0c8, s2(-0.06, -0.03, O.Y0 + 0.12)); m.win.box(0.124, 0.01, 0.134, 0xfff0c8, s2(0.08, -0.05, O.Y0 + 0.037)); // fenêtres éclairées (entrepôt, bureaux)
    B.box(0.26, 0.003, 0.06, 0xc8ccd2, s2(0, 0.08));
    for (let i = 0; i < 3; i++) { const lz = 0.08 + (i % 2 ? 0.016 : -0.016); navette(m, agv(O).scale(1.8, 1.8, 1.8), s2(-0.12, lz, O.Y0 + 0.003), s2(0.12, lz, O.Y0 + 0.003), 0.025, i / 3); } // (deux voies : ils sont grands)
  },
});

// ── Pôle chimique : complexe chimique, raffinerie, parc de sphères de gaz dans sa cuvette avec sa torchère
specialite('industrie', 'chimie', {
  nom: 'Pôle chimique', icone: '⚗️',
  cout: 3500, entretien: 55, tech: null,
  plus: 'Chimie ⚗️, dont ont besoin l’électronique et bien des usines de l’archipel.',
  moins: 'Pollution, odeurs et risque industriel ☢️ en plus : à tenir loin des logements, des vignobles et des plages.',
  effets: { emplois: 400, prod: { chimie: 8 }, conso: { elec: 8, eau: 10 } },
  pointe: true,
  voisinage: { pollution: [2, 2], odeurs: [2, 1], risque: [2, 2] },
  profils: ['chimie', 'industrie'],
  r: ['m:chimie', 'm:raffinerie', '-'],
  dessin(m, rng, k, niveau, O) {
    const s = repere(O.secteurs(k)[2]), B = m.body;
    B.box(0.28, 0.004, 0.2, 0xb8b2a6, s(0, -0.01)); // la cuvette de rétention, son muret
    for (const [w, d, lx, lz] of [[0.28, 0.008, 0, -0.11], [0.28, 0.008, 0, 0.09], [0.008, 0.2, -0.14, -0.01], [0.008, 0.2, 0.14, -0.01]]) B.box(w, 0.014, d, 0xd8d4cc, s(lx, lz));
    [[-0.08, -0.05], [0.02, -0.05], [-0.03, 0.04]].forEach(([lx, lz], i) => { // sphères de stockage sur pieds, ceinture de couleur, escalier
      const c = s(lx, lz), r = 0.034;
      for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283; B.box(0.004, 0.04, 0.004, ACIER, { x: c.x + Math.sin(a) * r * 0.85, y: O.Y0, z: c.z + Math.cos(a) * r * 0.85 }); }
      B.ball(r, 0xf4f2ee, { x: c.x, y: O.Y0 + 0.04 + r * 0.6, z: c.z }, 2);
      B.cyl(r * 1.01, r * 1.01, 0.006, 16, i === 2 ? 0x3fb7a8 : 0xff8a3d, { x: c.x, y: O.Y0 + 0.04 + r * 0.5, z: c.z });
    });
    B.pipe([[s(-0.08, -0.05).x, O.Y0 + 0.03, s(-0.08, -0.05).z], [s(0.1, -0.05).x, O.Y0 + 0.03, s(0.1, -0.05).z], [s(0.1, 0.04).x, O.Y0 + 0.03, s(0.1, 0.04).z]], 0.004, 0xd8a03a);
    const f = s(0.1, 0.04); B.cyl(0.004, 0.007, 0.22, 6, SOMBRE, { ...f }); // la torchère
    for (let i = 1; i < 4; i++) B.cyl(0.008, 0.008, 0.004, 6, 0xd8433a, { ...f, y: O.Y0 + i * 0.055 });
    m.neon.cone(0.008, 0.026, 6, 0xffa040, { ...f, y: O.Y0 + 0.22 });
    m.emitters.push({ x: f.x, y: O.Y0 + 0.25, z: f.z, type: 'dark_q', rate: 1.2 });
    const p = s(-0.11, 0.08); B.box(0.026, 0.026, 0.004, 0xf2c94c, { ...p, y: O.Y0 + 0.014, rz: 0 }); B.box(0.004, 0.014, 0.004, SOMBRE, p); // panneau « danger »
  },
});

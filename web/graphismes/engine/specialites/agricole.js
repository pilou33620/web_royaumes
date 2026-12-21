// Spécialités de la famille « agricole » (quartier agricole moderne). Mode d'emploi : LISEZMOI.md. Les champs, haies, serres, pivots… : ../Agricole.js
// (atelier) ; le quartier dessine lui-même l'emplacement qu'aucune spécialité ne prend. Les couleurs suivent la saison (SAISON.v).
// Règles (catalogue par défaut de src/ville) : La base : 16 / 36 / 60 alimentation 🥖 par niveau (TYPES.agricole.niveaux) ; aux niveaux 1 et 2, les récoltes suivent la saison et la météo.
import { specialite } from '../Quartiers.js';
import { atelier, herbe } from '../Agricole.js';

/** Les trois secteurs de l'emplacement k, dans le repère des champs (atelier.secteur). */
const secteurs = (A, k, O) => O.secteurs(k).map(s => A.secteur(s.a));
const BOIS = 0x8a5a32, PIERRE = 0xe6d8b8, TUILE = 0xb5523a, INOX = 0xdfe3e8;

/** Des rangs de vigne sur un sol enherbé : ceps palissés (feuillage de la saison, sarments nus l'hiver), piquets aux bouts. */
function vignes(A, S, poly, m) {
  const { Y0, V } = A, F = [[0x6a5a4a, 0x6a5a4a], [0x9fd35a, 0x8fc04a], [0x4e7a2e, 0x5e8a34], [0xc8902a, 0xa8442a]][V];
  A.aplat(S, poly, Y0 + 0.003, V ? 0x9a8a58 : 0x8a7a5a);
  A.rangs(poly, 0, 0.028, (b, [u, v], L, i) => {
    if (L < 0.06) return;
    const p = S.P(u, v, Y0 + 0.004, -Math.PI / 2);
    m.body.box(L - 0.02, V ? 0.013 : 0.008, V ? 0.009 : 0.004, F[i % 2], p);
    for (const s of [-1, 1]) m.body.box(0.003, 0.02, 0.003, 0x6a5a4a, S.P(u + s * (L / 2 - 0.008), v, Y0 + 0.004));
  }, 0.4);
}

// ── Vignoble : rangs de vigne, petit chai de pierre (cuves inox, barriques), un cyprès
specialite('agricole', 'vignoble', {
  nom: 'Vignoble', icone: '🍷',
  cout: 2500, entretien: 30, tech: null,
  plus: 'Vin 🍷 (vendanges à l’automne), un peu de tourisme ; les vignes mettent de la verdure autour.',
  moins: 'Alimentation 🥖 du quartier −25 % ; les vignes souffrent de la pollution reçue : à tenir loin de l’industrie.',
  effets: { emplois: 150, prod: { vin: 5 }, conso: { eau: 4 }, attrait: 4 },
  mult: { prod: 0.75 },
  voisinage: { nature: [1, 1] },
  sensibilite: { pollution: -3 }, // la pollution reçue fait baisser toute la production du quartier
  profils: ['vin', 'tourisme'],
  dessin(m, rng, k, niveau, O) {
    const A = atelier(m, rng, O), [s0, s1, s2] = secteurs(A, k, O), { Y0 } = A;
    vignes(A, s0, s0.poly, m); vignes(A, s2, s2.poly, m); vignes(A, s1, A.coupe(s1.poly, 0.6, 1), m);
    A.aplat(s1, A.coupe(s1.poly, 0.58, -1), Y0 + 0.003, 0xd8c8a0); // la cour du chai
    const L = A.T(s1, 0.46, -0.04, Math.PI / 2);
    m.body.box(0.13, 0.05, 0.065, PIERRE, L()); m.body.roof(0.138, 0.073, 0.034, TUILE, L(0, 0, Y0 + 0.05));
    m.body.box(0.06, 0.04, 0.05, 0xdccca8, L(0.045, 0.055)); m.body.roof(0.066, 0.056, 0.026, 0xa8483a, L(0.045, 0.055, Y0 + 0.04));
    m.body.box(0.026, 0.032, 0.004, 0x6a4a32, L(-0.02, -0.034)); m.win.box(0.1, 0.01, 0.067, 0xffe2a8, L(0, 0, Y0 + 0.03));
    for (let i = 0; i < 4; i++) { const p = L(-0.05 + i * 0.022, -0.05, Y0 + 0.008); m.body.cyl(0.008, 0.008, 0.018, 8, BOIS, { x: p.x, y: p.y, z: p.z, ry: p.ry + Math.PI / 2, rz: Math.PI / 2 }); } // barriques
    for (let i = 0; i < 3; i++) { const p = A.T(s1, 0.48 + i * 0.035, 0.1)(); m.body.cyl(0.012, 0.012, 0.05, 10, INOX, p); m.body.cone(0.012, 0.01, 10, 0xc8ccd2, { ...p, y: Y0 + 0.05 }); }
    const c = s1.P(0.36, 0.0); m.body.cyl(0.004, 0.005, 0.02, 4, 0x6a4a2e, c); m.body.cone(0.016, 0.1, 6, 0x3e5e30, { ...c, y: Y0 + 0.012 }); // un cyprès
  },
});

// ── Agriculture biologique : petites parcelles variées (cultures, potager, prairie), haies d'arbres, ruches ; ni pivot ni serre
specialite('agricole', 'bio', {
  nom: 'Agriculture biologique', icone: '🌻',
  cout: 2000, entretien: 20, tech: null,
  plus: 'Sans engrais : ni sol ni fleuve pollués au niveau 2 ; haies et prairies, les voisins vivent mieux (nature).',
  moins: 'Rendement moindre : alimentation 🥖 du quartier −20 %.',
  effets: { emplois: 100 },
  mult: { prod: 0.8 },
  voisinage: { nature: [1.5, 1] },
  profils: ['vin', 'tourisme'],
  dessin(m, rng, k, niveau, O) {
    const A = atelier(m, rng, O), { Y0, V } = A;
    secteurs(A, k, O).forEach((S, j) => {
      const g = 0.01, cuts = [0.43, 0.57], parts = [A.coupe(S.poly, cuts[0] - g, -1), A.coupe(A.coupe(S.poly, cuts[0] + g, 1), cuts[1] - g, -1)];
      const fond = A.coupe(S.poly, cuts[1] + g, 1); parts.push(A.couper(fond, 0, 1, -g), A.couper(fond, 0, -1, -g));
      parts.forEach((P, i) => {
        const q = (i + j) % 4;
        if (q === 0) { // le potager : planches de légumes de toutes les couleurs (terre nue l'hiver)
          A.aplat(S, P, Y0 + 0.003, 0x7a5a3a);
          if (V) A.rangs(P, Math.PI / 2, 0.022, (b, c, L, n) => A.aplat(S, b, Y0 + 0.008, [0x6c9c3a, 0xe2504a, 0x9cc24a, 0xf2c94c, 0x4e8a3a][n % 5]), 0.6);
        } else if (q === 2 && i === 3) A.pre(S, P, 2);
        else A.champ(S, P, (i + j) % 2 ? 0 : Math.PI / 2, 0.03);
      });
      for (const u of cuts) { const [v0, v1] = A.travers(S.poly, u); A.haie(S, [u, v0 + 0.01], [u, v1 - 0.01], 0.2); }
      A.haie(S, [cuts[1] + 0.01, 0], [0.76, 0], 0.2);
      if (j === 1) for (let i = 0; i < 5; i++) { const p = S.P(0.5, -0.06 + i * 0.03); m.body.box(0.012, 0.012, 0.012, i % 2 ? 0xf2c94c : 0xf4f2ea, p); m.body.box(0.015, 0.003, 0.015, 0x8a8f99, { ...p, y: Y0 + 0.012 }); } // les ruches
    });
  },
});

// ── Irrigation et serres : serres-tunnels, pivot d'irrigation, serre de verre et son bassin
specialite('agricole', 'irrigation', {
  nom: 'Irrigation et serres', icone: '💧',
  cout: 4000, entretien: 50, tech: 'agronomie',
  plus: 'Récoltes moins sensibles à l’hiver, au gel et à la canicule : pertes réduites de moitié.',
  moins: 'Encore plus d’eau 💧, et de l’électricité ⚡ pour les serres.',
  effets: { conso: { eau: 10, elec: 6 } },
  profils: ['industrie', 'electronique', 'energie'],
  dessin(m, rng, k, niveau, O) {
    const A = atelier(m, rng, O), [s0, s1, s2] = secteurs(A, k, O), { Y0 } = A;
    A.aplat(s0, s0.poly, Y0 + 0.003, 0xa89a78); A.tunnels(s0, s0.poly, 0, 0.055);
    A.aplat(s1, s1.poly, Y0 + 0.003, herbe()); A.pivot(s1, 0.55, 0, 0.19);
    A.aplat(s2, s2.poly, Y0 + 0.003, 0xc9cbc0); A.serres(s2, A.coupe(s2.poly, 0.52, -1), Math.PI / 2, 0.07);
    const b = A.coupe(A.coupe(s2.poly, 0.56, 1), 0.74, -1); // le bassin : margelle de béton, eau, local de pompage et sa conduite
    A.aplat(s2, A.couper(A.couper(b, 0, 1, 0.12), 0, -1, 0.12), Y0 + 0.006, 0xd8d4cc);
    A.aplat(s2, A.couper(A.couper(A.coupe(A.coupe(b, 0.58, 1), 0.72, -1), 0, 1, 0.1), 0, -1, 0.1), Y0 + 0.008, 0x3fa6d8);
    const p = s2.P(0.52, 0.12); m.body.box(0.03, 0.026, 0.03, 0xe8e6e0, p); m.body.box(0.032, 0.006, 0.032, 0x2f8fd0, { ...p, y: Y0 + 0.022 });
  },
});

// ── Élevage et coopérative : pré et ses vaches, étables ouvertes, moutons, bâtiment de la coopérative (silos, camion à quai)
specialite('agricole', 'elevage', {
  nom: 'Élevage et coopérative', icone: '🐄',
  cout: 3000, entretien: 40, tech: null,
  plus: 'Alimentation 🥖 +10 et des emplois ; la coopérative vend mieux (prix des contrats et du marché +5 %).',
  moins: 'Un peu de CO₂ et des odeurs autour ; boit de l’eau.',
  effets: { emplois: 250, prod: { alimentation: 10 }, conso: { eau: 6 } },
  voisinage: { odeurs: [1, 1] },
  bonus: { commerce: 0.05 },
  profils: ['chimie', 'savoir', 'industrie'],
  dessin(m, rng, k, niveau, O) {
    const A = atelier(m, rng, O), [s0, s1, s2] = secteurs(A, k, O), { Y0 } = A;
    A.pre(s0, s0.poly, 7); const [a0, a1] = A.travers(s0.poly, 0.34), [b0, b1] = A.travers(s0.poly, 0.62); A.haie(s0, [0.34, a0 + 0.01], [0.62, b0 + 0.01], 0.12); A.haie(s0, [0.34, a1 - 0.01], [0.62, b1 - 0.01], 0.12);
    m.body.box(0.04, 0.012, 0.02, 0xe8c56a, s0.P(0.42, 0)); // le râtelier de foin
    // les étables : longs toits de tôle sur poteaux, vaches à l'abri, cornadis garni de foin ; des moutons au fond
    A.aplat(s1, A.coupe(s1.poly, 0.6, -1), Y0 + 0.003, 0xc8bc9a); A.pre(s1, A.coupe(s1.poly, 0.62, 1), 0);
    for (const v of [-0.075, 0.075]) {
      const L = A.T(s1, 0.47, v, Math.PI / 2);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) m.body.box(0.005, 0.04, 0.005, 0xb8b4ac, L(a * 0.065, b * 0.03));
      m.body.roof(0.14, 0.072, 0.022, 0x8a9aa4, L(0, 0, Y0 + 0.04)); m.body.box(0.12, 0.008, 0.012, 0xe8c56a, L(0, 0.022, Y0));
      for (let i = 0; i < 3; i++) { const p = L(-0.04 + i * 0.04, -0.006); A.vache(p.x, p.z, p.ry, i % 2 ? 0x2a2730 : 0x8a5a3a); }
    }
    for (let i = 0; i < 4; i++) { const [u, v] = A.dans(A.coupe(s1.poly, 0.64, 1), 0.02), p = s1.P(u, v); m.body.box(0.012, 0.009, 0.016, 0xf4f2ea, { ...p, y: Y0 + 0.003, ry: rng() * 6 }); }
    A.silo(s1.P(0.36, 0), 0.02, 0.11, 0x6a8a5a);
    // la coopérative : grande halle blanche à bandeau vert et enseigne, silos, camion à quai, bureaux éclairés
    A.aplat(s2, s2.poly, Y0 + 0.003, 0xbcb8ae);
    const C = A.T(s2, 0.47, 0, Math.PI / 2);
    m.body.box(0.17, 0.06, 0.11, 0xf4f2ee, C()); m.body.box(0.174, 0.012, 0.114, 0x3fa86b, C(0, 0, Y0 + 0.046)); m.body.roof(0.176, 0.116, 0.02, 0x8a929c, C(0, 0, Y0 + 0.06));
    for (let i = 0; i < 3; i++) m.body.box(0.03, 0.036, 0.004, 0x6a6f78, C(-0.05 + i * 0.05, 0.057));
    m.win.box(0.174, 0.01, 0.114, 0xfff0c8, C(0, 0, Y0 + 0.028)); m.neon.box(0.06, 0.012, 0.004, 0x7aff8a, C(0, -0.058, Y0 + 0.05));
    for (const v of [-0.05, 0.01]) A.silo(s2.P(0.66, v), 0.024, 0.15, 0xe0e0d8);
    const t = C(0.03, 0.1); O.incruster(m, { body: O.taille(O.camion(0xf4f6f8), O.MOB) }, t.x, t.z, 1, t.ry + Math.PI, Y0);
  },
});

// ── Silos de stockage : une batterie de grands silos de tôle, l'élévateur à grain et sa passerelle, un camion-benne ; deux champs autour
specialite('agricole', 'silos', {
  nom: 'Silos de stockage', icone: '🌾',
  cout: 2500, entretien: 25, tech: null,
  plus: 'Garde la moitié du surplus d’alimentation 🥖 de l’été et de l’automne (jusqu’à 60 par quartier) et le rend quand il en manque, l’hiver.',
  moins: 'Ce qui va au stock n’est pas vendu ; les silos consomment un peu d’électricité ⚡ (ventilation).',
  effets: { emplois: 50, conso: { elec: 2 } },
  profils: ['industrie', 'vin'],
  dessin(m, rng, k, niveau, O) {
    const A = atelier(m, rng, O), [s0, s1, s2] = secteurs(A, k, O), { Y0 } = A;
    A.champ(s0, s0.poly, 0, 0.03); A.champ(s2, s2.poly, Math.PI / 2, 0.03);
    A.aplat(s1, s1.poly, Y0 + 0.003, 0xbcb8ae);
    for (const [u, v] of [[0.4, -0.07], [0.4, 0], [0.4, 0.07], [0.56, -0.035], [0.56, 0.035]]) A.silo(s1.P(u, v), 0.03, 0.17, 0xdfe3e8);
    const E = A.T(s1, 0.7, 0, Math.PI / 2); // l'élévateur : une tour étroite, sa tête et la passerelle vers les silos
    m.body.box(0.035, 0.24, 0.035, 0xc8b48a, E()); m.body.box(0.05, 0.03, 0.05, 0xa8483a, E(0, 0, Y0 + 0.24));
    m.body.box(0.008, 0.008, 0.2, 0x8a929c, E(0, -0.1, Y0 + 0.2));
    const t = A.T(s1, 0.76, 0.08, 0)(); O.incruster(m, { body: O.taille(O.camion(0xe2504a), O.MOB) }, t.x, t.z, 1, t.ry, Y0);
  },
});

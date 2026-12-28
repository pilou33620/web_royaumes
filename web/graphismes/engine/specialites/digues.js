// La digue : une spécialité commune aux quartiers qui peuvent border la mer ou un fleuve (règles et dessin).
// Inscrite après les familles : elle est la dernière spécialité de chacune de ses bases. Dessin : un muret de béton couronné, au bord de la case,
// dans les trois secteurs de son emplacement (les rues sortent entre eux), et des enrochements au pied, côté eau.
import { specialite } from '../Quartiers.js';

export const BASES_DIGUE = ['residentiel', 'commerce', 'industrie', 'port', 'tourisme'];
const BETON = 0xb4afa4, CHAPERON = 0x8e8a82, ROCHE = 0x6f6a64;
for (const base of BASES_DIGUE) specialite(base, 'digue', {
  nom: 'Digue', icone: '🧱',
  cout: 3000, entretien: 30, tech: null, bord: true, // bord : posée seulement en bord de mer ou de fleuve
  plus: 'Un muret et des enrochements : ce quartier et ses voisins sont à l’abri des crues et des raz-de-marée.',
  moins: 'Prend un emplacement de spécialité pour une protection seulement ; le béton gâche un peu la vue (attrait −10 %).',
  effets: {},
  mult: { attrait: 0.9 },
  profils: [],
  dessin(m, rng, k, niveau, O) {
    for (const { a } of O.secteurs(k, 0.74)) {
      const t = { x: Math.sin(a) * 0.74, z: Math.cos(a) * 0.74, ry: a }; // (ry = a : le muret en travers du rayon, le long du bord)
      m.body.box(0.42, 0.06, 0.05, BETON, { ...t, y: O.Y0 }); m.body.box(0.44, 0.012, 0.065, CHAPERON, { ...t, y: O.Y0 + 0.06 });
      for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.09 + (rng() - 0.5) * 0.03, r = 0.79 + rng() * 0.03; m.body.ball(0.022 + rng() * 0.012, ROCHE, { x: Math.sin(a) * r + Math.cos(a) * u, y: O.Y0, z: Math.cos(a) * r - Math.sin(a) * u }); }
    }
  },
});

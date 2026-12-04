// Les chantiers vivants, communs aux jeux : échafaudages qui montent avec les travaux, ouvriers qui vont et viennent,
// un maçon qui frappe, un porteur qui monte les matériaux, et une grue dont le mât s'élève au fil des travaux.
// Dessin (L, ex) pour modele() ou pour un jeu qui assemble lui-même (unités de 10 par case, comme BAT).
import { piece } from './modernes.js';
import { ouvrier, porteur2, echafaudageP, chevreP, chargeLeveeP, matGrueP, flecheGrueP, fourgon } from './refaits_vie.js';

import { massetteP, banderoleGreveP, pancarteP, braseroP, flammeBraseroP, pancarteSoleilP, grilleP, banderolePorteeP, porteVoixP, gyrophareP } from './refaits_vie.js';

/** Un chantier vivant ; av : l'avancement des travaux (0 à 1) ; w, d : l'emprise (unités de 10 par case) ; haut : la hauteur
 *  de l'échafaudage une fois les travaux finis ; ancien : bois et cordes, chèvre de levage au lieu de la grue jaune. */
export function chantierVivant(av = 0, { w = 7, d = 6, haut = 5, ancien = false } = {}) {
  av = Math.max(0, Math.min(1, av));
  return (L, ex) => {
    const h = 0.8 + av * haut, etages = Math.max(1, Math.round(h / 1.6));
    // échafaudage : poteaux aux coins et le long des façades, planchers à chaque étage
    echafaudageP(L, w, d, h, etages, ancien); // poteaux, planchers, garde-corps, échelle, et le tas de matériaux au pied
    // ouvriers : l'un va et vient sur le plancher, un maçon frappe, un porteur fait la navette entre le tas et l'échafaudage
    const y1 = Math.min(h, 1.6);
    piece(L, ex, P => ouvrier(P, ancien), 0, y1 + 0.05, d / 2 + 0.25, 'glisse', 'x', w * 0.35, 0.35);
    piece(L, ex, P => { ouvrier(P, ancien); massetteP(P); }, w / 2 + 0.25, y1 + 0.05, -d * 0.2, 'oscille', 'x', 0.25, 6);
    piece(L, ex, P => ouvrier(P, ancien, true), 0, 0, 0, 'chemin', [[-w / 2 - 1.2, 0, d / 2 + 1.6, 1], [w / 2 + 0.8, 0, d / 2 + 1.2, 1]], 1, 0.12);
    // levage : le mât monte avec les travaux, la flèche tourne et la charge descend et remonte
    const mat = ancien ? 1.6 + av * haut * 0.6 : 4 + av * haut * 2, gx = -w / 2 - 0.5, gz = -d / 2 - 0.5;
    if (ancien) {  // chèvre : trois perches en faisceau, une poulie et une corde
      chevreP(L, gx, gz, mat);
      piece(L, ex, P => chargeLeveeP(P), gx, mat, gz, 'glisse', 'y', 0.6, 0.5);
    } else {
      matGrueP(L, gx, gz, mat);
      piece(L, ex, P => {
        flecheGrueP(P);
      }, gx, mat + 0.2, gz, 'oscille', 'y', 0.9, 0.25);
    }
  };
}

/** Un piquet de grève devant une installation (unités de 10 par case) : grévistes et leurs pancartes, une banderole tendue
 *  entre deux d'entre eux, un brasero dont la flamme danse ; les grévistes piétinent sur place. Dessin (L, ex). */
export function piquetGreve() {
  return (L, ex) => {
    banderoleGreveP(L);  // banderole, slogans et piquets
    [-2.6, -1.6, 1.6, 2.6, 3.4].forEach((x, k) => piece(L, ex, P => {
      ouvrier(P, false);
      if (k !== 1 && k !== 2) { pancarteP(P, [0xf2c94c, 0xffffff, 0xd9573b][k % 3]); }
    }, x, 0, 6.9 + (k % 2) * 0.5, 'glisse', 'x', 0.12, 1.2, k));
    braseroP(L, -3.8, 7.6);  // brasero
    piece(L, ex, P => flammeBraseroP(P), -3.8, 0.6, 7.6, 'pulse', 'y', 0.25, 9);
  };
}

/** Une manifestation antinucléaire devant la centrale (unités de 10 par case) : un cortège qui fait des allers-retours devant
 *  la grille, pancartes jaunes au soleil rouge, une banderole portée à deux, un porte-voix ; des fourgons de police à l'écart. Dessin (L, ex). */
export function manifAntinucleaire() {
  return (L, ex) => {
    const SOLEIL = pancarteSoleilP;
    // la grille de la centrale
    grilleP(L);
    // le cortège : chacun suit la même boucle devant la grille, décalé dans le temps
    const boucle = [[-4.5, 0, 7, 1], [4.5, 0, 7, 1], [4.5, 0, 8.2, 1], [-4.5, 0, 8.2, 1]];
    for (let k = 0; k < 8; k++) piece(L, ex, P => { ouvrier(P, true); if (k % 3 !== 2) SOLEIL(P); }, 0, 0, 0, 'chemin', boucle, 1, 0.05, k / 8);
    piece(L, ex, P => {  // la banderole, portée à deux
      ouvrier(P, true); porteur2(P);
      banderolePorteeP(P);
    }, 0, 0, 0, 'chemin', boucle, 1, 0.05, 0.56);
    // le porte-voix, immobile, qui s'agite
    piece(L, ex, P => { ouvrier(P, true); porteVoixP(P); }, -5.6, 0, 7.6, 'oscille', 'y', 0.4, 2);
    // deux fourgons de police
    for (const x of [5.8, 7.3]) fourgon(L, x, 9);
    piece(L, ex, P => gyrophareP(P), 5.8, 1.4, 9, 'clignote', 'y', 1, 4);
  };
}

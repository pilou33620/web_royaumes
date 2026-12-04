// L'eau qui vit, automatique : écume et embruns au pied des cascades (les particules d'écume du moteur) ;
// et sillage(x, y, z) : une traînée d'écume derrière un bateau, que le jeu (ou chroniques.js) appelle pendant qu'il avance.
// (Les vagues sur les côtes ne sont plus dessinées ici : ce sont celles de l'eau du moteur.)
import { chaqueImage, qualite, pres, moteur, MER } from './scene.js';
import { carte, piedsCascades } from './plateau.js';
import { bouffee } from './vie.js';
import { ecume } from './refaits_voies.js';

/** Une tache d'écume qui s'élargit puis disparaît (repère du plateau) : derrière un bateau qui avance, tous les quelques pas. */
export function sillage(x, y, z, r = 0.04) { ecume(moteur.particles, x, y + 0.006 - MER, z, r); }

chaqueImage(dt => {
  if (!carte()) return;
  // cascades : bouillonnement au pied (l'écume du moteur), embruns de temps en temps
  for (const c of piedsCascades()) {
    if (!pres(c.x, c.z)) continue;
    if (Math.random() < dt * 6 * qualite.part) ecume(moteur.particles, c.x + (Math.random() - 0.5) * 0.06, c.y + 0.004 - MER, c.z + (Math.random() - 0.5) * 0.06, 0.035);
    if (Math.random() < dt * 1.5 * qualite.part) bouffee(c.x, c.y + 0.03, c.z, 'blanche', 0.35);
  }
});

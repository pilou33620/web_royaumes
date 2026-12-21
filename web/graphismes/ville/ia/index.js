// ─────────────────────────────────────────────────────────────
//  Les IA des îles (spécification des IA du City Builder) : chaque île IA a un dirigeant (dirigeants.js) et 8 IA spécialisées.
//  Le mois d'une île IA, dans l'ordre : crise → trésorier → stratège → spécialisations et recherche → bâtisseur (+ urbaniste) ;
//  puis, pour tout l'archipel : négociant, diplomate. L'état-major militaire est dans militaire.js (mode militaire).
// ─────────────────────────────────────────────────────────────
import { crise } from './crise.js';
import { tresorier } from './tresorier.js';
import { stratege } from './stratege.js';
import { specialisations, choixTechIA } from './specialisation.js';
import { batisseur } from './batisseur.js';
import { commerceIA } from './negociant.js';
import { relations } from './diplomate.js';

/** Le mois des IA (après moisIle de chaque île, avant le mode militaire). */
export function mois(m) {
  for (const ile of m.iles) {
    if (!ile.ia) continue;
    crise(m, ile);
    if (tresorier(m, ile)) continue;
    stratege(m, ile);
    if (!specialisations(m, ile)) continue;
    batisseur(m, ile);
  }
  commerceIA(m);
  relations(m);
}
/** La prochaine technologie d'une île IA (id, ou null). */
export const recherche = (m, ile) => choixTechIA(m, ile);

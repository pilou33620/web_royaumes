// Les spécialités des quartiers : une seule liste, celle du moteur. Chacune est déclarée une fois, règles et dessin ensemble, par
// specialite(base, id, { nom, icone, cout, effets…, r, dessin… }) dans src/engine/specialites/<famille>.js (mode d'emploi : LISEZMOI.md).
// Ce module la relit pour la simulation ; un jeu en change les chiffres sur les objets rendus, ou en ajoute par nouvelleSpecialite.
import { SPECIALITES as PAR_BASE } from '../engine/Specialites.js';
/** Ajoute une spécialité (règles et dessin) : la fonction specialite(base, id, def) du moteur, avant de créer le moteur (Buildings). */
export { specialite as nouvelleSpecialite } from '../engine/Quartiers.js';

/** Les spécialités d'un quartier de base. */
export const specialitesDe = (base) => PAR_BASE[base] || [];
/** Une spécialité par sa base et son identifiant. */
export const specialite = (base, id) => specialitesDe(base).find(s => s.id === id);

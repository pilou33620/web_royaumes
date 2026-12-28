// ─────────────────────────────────────────────────────────────
//  Spécialités des quartiers modernes (city builders) : chaque quartier de base a 3 ou 4 spécialités (5 pour le résidentiel, avec l’école), deux emplacements au plus.
//  Un fichier par famille dans specialites/ ; l'API (specialite, typeSpecialise, baseModerne, OUTILS) est dans Quartiers.js.
//  Chaque spécialité y est déclarée une fois, règles (lues par src/ville/specialites.js) et dessin ensemble : specialites/LISEZMOI.md.
//  Un jeu importe ce module avant de créer Buildings (le catalogue doit être complet).
// ─────────────────────────────────────────────────────────────
import './Quartiers.js';
import './specialites/residentiel.js';
import './specialites/commerce.js';
import './specialites/industrie.js';
import './specialites/agricole.js';
import './specialites/energie.js';
import './specialites/campus.js';
import './specialites/services.js';
import './specialites/loisirs.js';
import './specialites/transports.js';
import './specialites/mobilite.js';
import './specialites/digues.js'; // (la digue, commune à plusieurs familles : en dernier)
export { SPECIALITES, specialite, typeSpecialise, baseModerne, OUTILS } from './Quartiers.js';
/** Les familles et leurs quartiers de base. */
export const FAMILLES = {
  residentiel: ['residentiel'],
  commerce: ['commerce'],
  industrie: ['industrie'],
  agricole: ['agricole'],
  energie: ['energie'],
  campus: ['campus'],
  services: ['hopital', 'securite', 'dechets'],
  loisirs: ['divertissement', 'tourisme', 'parc'],
  transports: ['port', 'aerodrome'],
  mobilite: ['transports'],
};

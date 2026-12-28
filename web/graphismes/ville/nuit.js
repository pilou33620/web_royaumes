// ─────────────────────────────────────────────────────────────
//  La ville la nuit : des quartiers restent ouverts tard (bars, enseignes, passants), un par un, au choix du joueur (q.nuit). Plus de ventes et de visiteurs ;
//  mais du bruit et de la lumière pour les voisins, et un peu plus de vols. La loi « Couvre-feu » les ferme tous tant qu'elle est en vigueur.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

export const NUIT = { types: ['centre', 'commerce', 'theatre', 'divertissement', 'tourisme'], cout: 600, entretien: 25, ventes: 0.2, attrait: 5, loisir: 1, bruit: [2, 2], lumiere: [1, 1], delits: 8 };
export const veille = (q) => NUIT.types.includes(q.type);
export const couvreFeu = (ile) => !!ile.lois?.includes('couvre_feu');
/** (ile) → (q) → ce quartier est ouvert la nuit, en ce moment. */
export const nuitEn = (ile) => { const ferme = couvreFeu(ile); return (q) => !!q.nuit && !q.eteint && !ferme && q.etat === 'actif' && veille(q); };
/** Les valeurs v d'un quartier ouvert la nuit. */
export function ajuster(v, q, ile) {
  if (!q.nuit || !nuitEn(ile)(q)) return; v.impots *= 1 + NUIT.ventes; v.attrait += NUIT.attrait * q.niveau; v.loisir += NUIT.loisir; v.entretien += NUIT.entretien * q.niveau;
  for (const g of ['bruit', 'lumiere']) { const [I, R] = NUIT[g], o = v.voisinage[g] || [0, 0]; v.voisinage[g] = [o[0] + I, Math.max(o[1], R)]; }
}
/** '' si le quartier peut ouvrir la nuit, sinon la raison. */
export function refus(ile, q) {
  if (!q || !veille(q)) return 'Seulement un centre-ville, des commerces ou des loisirs'; if (q.nuit) return 'Déjà ouvert la nuit'; if (q.etat !== 'actif') return 'Le quartier doit être en service';
  if (couvreFeu(ile)) return 'La loi « Couvre-feu » l’interdit'; return ile.tresor < NUIT.cout ? 'Pas assez d’argent' : '';
}
/** Les logements qui entendraient la fête : voisins à 2 cases au plus. */
export const genes = (m, ile, c, dist) => ile.quartiers.filter(q => q.c !== c && TYPES[q.type].genre === 'habitat' && dist(m.carte.cases[q.c], m.carte.cases[c]) <= NUIT.bruit[1]).length;

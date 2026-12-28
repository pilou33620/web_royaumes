// ─────────────────────────────────────────────────────────────
//  Les vieilles usines (option « vie ») : une zone industrielle à l'abandon, ou de plus de 25 ans, change de vie au lieu d'être rasée. On garde les murs de
//  brique et la cheminée (q.usine), le quartier devient des logements ou un lieu de culture, et son sol est dépollué pendant les travaux.
// ─────────────────────────────────────────────────────────────
import { usure } from './vie.js';

/** type : le quartier que l'usine devient (ses règles, ses spécialités) ; plus : ce que ses vieux murs lui ajoutent. */
export const USINES = {
  lofts: { type: 'residentiel', nom: 'Lofts de l’usine', icone: '🏢', cout: 2500, dit: 'Des logements recherchés, et du prestige pour les voisins', plus: { attrait: 6 }, voisinage: { prestige: [1, 2] } },
  concert: { type: 'theatre', nom: 'Salle de concert', icone: '🎸', cout: 3500, dit: 'Du bonheur et des visiteurs, mais du bruit à une case', plus: { loisir: 3, attrait: 10, emplois: 150 }, voisinage: { bruit: [1, 1] } },
  musee: { type: 'theatre', nom: 'Musée de l’industrie', icone: '🏛️', cout: 4000, dit: 'Beaucoup de touristes, et un peu d’éducation autour', plus: { attrait: 18, emplois: 100 }, voisinage: { education: [1, 2] } },
};
export const FRICHES = { travaux: 3 };
export const vieilleUsine = (q) => q?.type === 'industrie' && (q.etat === 'friche' || (q.etat === 'actif' && usure(q) > 0));
export function ajuster(v, q) {
  const X = USINES[q.usine]; if (!X) return; for (const k in X.plus) v[k] += X.plus[k];
  for (const g in X.voisinage) { const [I, R] = X.voisinage[g], o = v.voisinage[g] || [0, 0]; v.voisinage[g] = [o[0] + I, Math.max(o[1], R)]; }
}
/** '' si l'usine peut devenir id, sinon la raison. */
export function refus(ile, q, id) {
  if (!USINES[id]) return 'Inconnu'; if (!vieilleUsine(q)) return 'Seulement une usine à l’abandon ou de plus de 25 ans'; if (!ile._t.serv.has(q.c)) return 'Reliez-la d’abord par une route';
  return ile.tresor < USINES[id].cout ? 'Pas assez d’argent' : '';
}
/** Lance les travaux (le sol : à l'appelant). */
export function convertir(ile, q, id) {
  const r = refus(ile, q, id); if (r) return r; const X = USINES[id], { c, arret, sureleve, digue } = q; ile.tresor -= X.cout; for (const k in q) delete q[k];
  Object.assign(q, { type: X.type, c, niveau: 1, etat: 'chantier', mois: FRICHES.travaux, specs: [], bon: 0, malus: 0, age: 0, delits: 10, usine: id, ...(arret && { arret }), ...(sureleve && { sureleve }), ...(digue && { digue }), ...(X.type === 'residentiel' && { ages: [0.25, 0.7, 0.05], loyer: 120 }) }); return '';
}

// ─────────────────────────────────────────────────────────────
//  Le retour des animaux (option « vie ») : une île propre et verte les attire, espèce par espèce ; ils repartent si leur milieu se dégrade.
//  ile.faune = { espèce: mois passés dans de bonnes conditions } (0 à ARRIVEE + MARGE) ; ile.especes = [ceux qui vivent là]. Chacune réjouit les habitants et attire des visiteurs.
// ─────────────────────────────────────────────────────────────
import { eauProche, etat } from './environnement.js';
import { regle } from './conseil.js';

export const FAUNE = { arrivee: 12, marge: 12, bonheur: 0.6, tourisme: 0.03 }; // (mois ; par espèce)
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
const nature = (ile) => ile.quartiers.filter(q => q.type === 'reserve' && q.etat === 'actif');
const air = (m, c) => etat(m).air[c] || 0;
/** Le plus grand groupe de réserves reliées de proche en proche (2 cases au plus). */
function reliees(C, L) { let mieux = []; for (const d of L) { const g = [d]; for (let k = 0; k < g.length; k++) for (const q of L) if (!g.includes(q) && dist(C[g[k].c], C[q.c]) <= 2) g.push(q); if (g.length > mieux.length) mieux = g; } return mieux; }
/** Chaque espèce : etapes(m, ile) → [[ce qu'il faut, l'a-t-on ?]…] ; ou(m, ile) → la case où on la voit. */
export const ESPECES = {
  loutre: { icone: '🦦', nom: 'La loutre', etapes(m, i) { const L = nature(i).filter(q => rive(m, q.c)); return [['Une réserve naturelle au bord d’un fleuve ou de la mer', L.length > 0], ['Une eau propre à cet endroit', L.some(q => eauProche(m, q.c) < 0.8)]]; }, ou: (m, i) => nature(i).filter(q => rive(m, q.c)).sort((a, b) => eauProche(m, a.c) - eauProche(m, b.c))[0]?.c },
  cigogne: { icone: '🪿', nom: 'La cigogne', etapes(m, i) { const L = nature(i); return [['Deux réserves naturelles', L.length >= 2], ['Un quartier agricole', i.quartiers.some(q => q.type === 'agricole' && q.etat === 'actif')], ['Un air pur dans une réserve', L.some(q => air(m, q.c) < 0.8)]]; }, ou: (m, i) => nature(i).sort((a, b) => air(m, a.c) - air(m, b.c))[0]?.c },
  dauphin: { icone: '🐬', nom: 'Le dauphin', etapes(m, i) { const E = etat(m).eau, L = large(m, i), n = L.filter(c => (E[c] || 0) < 0.8).length; return [['Tous les égouts traités (stations d’épuration)', i.traite >= 0.95 && i.quartiers.some(q => q.type === 'epuration' && q.etat === 'actif')], ['Une mer propre autour de l’île', L.length > 0 && n >= L.length * 0.8], ['Du poisson autour de l’île', (i.poisson ?? 1) >= 0.4]]; }, ou: (m, i) => large(m, i).sort((a, b) => dist(m.carte.cases[a], m.carte.cases[i.quartiers[0].c]) - dist(m.carte.cases[b], m.carte.cases[i.quartiers[0].c]) || a - b)[0] },
  aigle: { icone: '🦅', nom: 'L’aigle', etapes(m, i) { const L = nature(i).filter(q => m.carte.cases[q.c].piedMont); return [['Une réserve naturelle au pied d’une montagne', L.length > 0], ['Cette réserve au niveau 2', L.some(q => q.niveau >= 2)]]; }, ou: (m, i) => nature(i).filter(q => m.carte.cases[q.c].piedMont).sort((a, b) => b.niveau - a.niveau)[0]?.c },
  lynx: { icone: '🐆', nom: 'Le lynx', etapes(m, i) { const g = reliees(m.carte.cases, nature(i)); return [['Trois réserves naturelles reliées (2 cases au plus de l’une à l’autre)', g.length >= 3], ['La nuit noire : aucune lumière sur l’une d’elles', g.some(q => !(q.recu?.lumiere > 0.5))]]; }, ou: (m, i) => reliees(m.carte.cases, nature(i)).sort((a, b) => (a.recu?.lumiere || 0) - (b.recu?.lumiere || 0))[0]?.c },
};
const rive = (m, c) => m.carte.cases[c].bordFleuve || m.carte.cases[c].cote;
/** Les cases de mer qui bordent l'île. */
const large = (m, i) => [...new Set(m.carte.iles[i.id].cases.flatMap(c => m.carte.cases[c].v.filter(n => m.carte.cases[n].mer)))];
/** Ce que les animaux apportent à l'île. */
export function ajouterBonus(ile, bonus) { const n = ile.especes?.length || 0; if (n) { bonus.bonheur = (bonus.bonheur || 0) + FAUNE.bonheur * n; bonus.tourisme = (bonus.tourisme || 0) + FAUNE.tourisme * n; } }
/** Où en est chaque espèce sur l'île : [{ id, la, mois, etapes }]. */
export const suivi = (m, ile) => Object.keys(ESPECES).map(id => ({ id, la: !!ile.especes?.includes(id), mois: ile.faune?.[id] || 0, etapes: ESPECES[id].etapes(m, ile) }));
/** Les animaux à montrer : [{ espece, c }]. */
export const visibles = (m) => m.iles.flatMap(i => (i.especes || []).map(espece => ({ espece, c: ESPECES[espece].ou(m, i) })).filter(x => x.c != null));
export function mois(m, ile, noter) {
  const F = (ile.faune ??= {}), L = (ile.especes ??= []), vite = regle(m, 'sanctuaires') ? 2 : 1, max = FAUNE.arrivee + FAUNE.marge;
  for (const [id, E] of Object.entries(ESPECES)) {
    const bon = E.etapes(m, ile).every(([, ok]) => ok); F[id] = Math.max(0, Math.min(max, (F[id] || 0) + (bon ? vite : -1)));
    if (!L.includes(id) && F[id] >= FAUNE.arrivee) { L.push(id); F[id] = max; noter(`${E.icone} ${E.nom} est de retour sur l’île : les habitants sont ravis, les visiteurs aussi`, 'bon'); }
    else if (L.includes(id) && !F[id]) { ile.especes = ile.especes.filter(x => x !== id); L.splice(L.indexOf(id), 1); noter(`${E.icone} ${E.nom} a quitté l’île : son milieu s’est dégradé`, 'mal'); }
  }
}

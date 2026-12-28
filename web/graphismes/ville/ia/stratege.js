// Le Stratège : les 8 priorités du mois à partir du dirigeant, des voisins, de la voie de victoire et de la menace (spécification des IA, § 1).
// Il ne construit rien : il pose ile.prio (lu par toutes les IA via priorites), ile.voie, et au premier mois le plan de ville (ile.plan).
import { occupation, relation, embargo, clamp } from '../simulation.js';
import { DIRIGEANTS, genes, reglages, penser, dirigeantDe } from './dirigeants.js';
import { dessinerPlan, dessinerAvenue } from './urbaniste.js';

const NOMS = { economie: 'l’économie', science: 'la science', expansion: 'l’expansion', commerce: 'le commerce', bonheur: 'le bonheur', infrastructure: 'les réseaux', defense: 'la protection', militaire: 'la rivalité' };
export const VOIES = { tresor: 'le trésor', recherche: 'la recherche', population: 'la population' };
const GOUT_VOIE = { tresor: 'commerce', recherche: 'science', population: 'expansion' }; // (Marchand → trésor, Savante → recherche, Pionnier → population)
const puissance = (i) => i.pop + i.tresor / 40; // (comme le classement)
const cases = (i) => i.quartiers.length + i.routes.length;
/** Le progrès d'une île sur chaque voie (0 à 1) : trésor / 60 000 €, technologies / 11, population / la plus peuplée. */
export const progres = (m, i) => ({ tresor: clamp(i.tresor / 60000, 0, 1), recherche: Math.min(1, i.techs.length / 11), population: i.pop / Math.max(1, ...m.iles.map(x => x.pop)) });

/** L'agenda du dirigeant envers une autre île : +1 (il aime), −1 (il déteste), 0. Lu par le Diplomate (relation ±1 par mois). */
export function agenda(m, ile, autre) {
  if (!ile.ia || autre === ile) return 0;
  const cle = dirigeantDe(m, ile).cle, ennemi = embargo(m, ile.id, autre.id), rel = relation(m, ile.id, autre.id);
  const agressive = ennemi || rel < -30 || (autre.ia && genes(m, autre).agressivite > 0.6), paisible = !agressive && rel >= 0;
  const r = (aime, deteste) => (deteste ? -1 : aime ? 1 : 0);
  switch (cle) {
    case 'conquerant': return r(puissance(autre) > 1.2 * puissance(ile), puissance(autre) < 0.7 * puissance(ile));
    case 'batisseuse': return r(paisible, ennemi || autre.malVue || (autre.egouts || 0) > 2);
    case 'marchand': return r(autre.tresor > 1.1 * ile.tresor + 5000, ennemi || rel < -30 || (m.memoire?.[`${ile.id}>${autre.id}>rupture`] || 0) > 1); // (mémoire du Diplomate : il a rompu un contrat)
    case 'savante': return r((autre.techs.length + 1) > 1.1 * (ile.techs.length + 1), autre.dirigeant?.cle === 'conquerant');
    case 'pionnier': return r(cases(autre) < 0.9 * cases(ile), cases(autre) > 1.2 * cases(ile));
    case 'gardien': return r(paisible, agressive);
  }
  return 0;
}
/** L'agenda en une phrase, pour le joueur. */
export function phraseAgenda(m, ile) {
  if (!ile.ia) return '';
  const D = DIRIGEANTS[dirigeantDe(m, ile).cle];
  return `${D.nom} aime ${D.aime} et déteste ${D.deteste}.`;
}

/** La voie de victoire : la plus avancée, pondérée par le goût du dirigeant ; on en change si une autre île nous y dépasse nettement. */
function voieDe(m, ile, G) {
  const p = progres(m, ile), autres = m.iles.filter(i => i !== ile).map(i => progres(m, i));
  const score = (v) => (0.3 + p[v]) * (0.3 + G[GOUT_VOIE[v]]) * (v === ile.voie && autres.some(a => a[v] > 1.5 * p[v] + 0.1) ? 0.7 : 1);
  const meilleure = Object.keys(VOIES).sort((a, b) => score(b) - score(a))[0];
  return !ile.voie || score(meilleure) > 1.3 * score(ile.voie) ? meilleure : ile.voie; // (on ne change pas d'avis pour un rien)
}

/** Les 8 priorités du mois (garde-fou : jamais sous 0,1). */
export function stratege(m, ile) {
  const G = genes(m, ile), A = reglages(m).adaptation;
  if (!ile.plan) { ile.plan = dessinerPlan(m, ile); penser(m, ile, 'Stratège', `${DIRIGEANTS[dirigeantDe(m, ile).cle].nom} dessine le plan de la ville : logements autour du centre, industrie sous le vent`); }
  ile.plan.avenue ||= dessinerAvenue(m, ile); // (aussi pour une partie d'avant les avenues)
  const voie = voieDe(m, ile, G);
  if (voie !== ile.voie) { if (ile.voie) penser(m, ile, 'Stratège', `Nouvelle voie : ${VOIES[voie]} plutôt que ${VOIES[ile.voie]}`); else penser(m, ile, 'Stratège', `Notre voie : ${VOIES[voie]}`); ile.voie = voie; }
  // la voie pèse sur les priorités (parts normalisées, comme le progrès pondéré par le goût)
  const p = progres(m, ile), poids = Object.fromEntries(Object.keys(VOIES).map(v => [v, (0.3 + p[v]) * (0.3 + G[GOUT_VOIE[v]]) * (v === voie ? 2 : 1)]));
  const somme = Object.values(poids).reduce((a, b) => a + b, 0), vp = (v) => poids[v] / somme;
  // l'adaptation aux voisins
  const b = { economie: 0, science: 0, expansion: 0, militaire: 0 };
  for (const i of m.iles) {
    if (i === ile) continue;
    const riche = (i.tresor + 5000) / (Math.max(0, ile.tresor) + 5000), savant = (i.techs.length + 1) / (ile.techs.length + 1);
    if (riche > 1.3) b.economie += 0.3 * (riche - 1) * (1 - G.agressivite);
    if (savant > 1.3) b.science += 0.3 * (savant - 1) * G.science;
    if (i.pop > 1.3 * ile.pop) b.expansion += 0.4 * G.expansion;
    if (embargo(m, ile.id, i.id) || relation(m, ile.id, i.id) < -50) b.militaire += 0.4;
  }
  for (const k in b) b[k] = Math.min(1.5, b[k]) * A;
  // la part de l'île encore libre
  const occ = occupation(m), C = m.carte.cases, terre = m.carte.iles[ile.id].cases.filter(i => C[i].sol), libre = terre.filter(i => !occ.has(i)).length / Math.max(1, terre.length);
  const prio = {
    economie: 0.4 + G.economie + b.economie + 0.5 * vp('tresor'),
    science: 0.2 + G.science + b.science + 1.5 * vp('recherche'),
    expansion: G.expansion * libre + b.expansion + 0.5 * vp('population'),
    commerce: 0.2 + G.commerce + vp('tresor'),
    bonheur: 0.3 + 0.4 * G.prudence + 0.3 * G.economie,
    infrastructure: 0.6 + 0.4 * G.prudence,
    defense: 0.15 + G.prudence * Math.min(2, ile._menace || 0),
    militaire: 0.1 + G.agressivite + b.militaire,
  };
  for (const k in prio) prio[k] = Math.round(Math.max(0.1, prio[k]) * 1000) / 1000;
  if (m.mois % 12 === 1) { const [x, y] = Object.keys(prio).sort((u, v) => prio[v] - prio[u]); penser(m, ile, 'Stratège', `Priorités de l’année : ${NOMS[x]}${b[x] ? ' (les voisins nous y poussent)' : ''}, puis ${NOMS[y]}`); } // (une fois l'an : la trace reste lisible et se relit à l'identique)
  ile.prio = prio; // (sauvegardé : la recherche du mois suivant le lit avant le Stratège)
  return prio;
}

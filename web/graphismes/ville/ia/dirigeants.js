// ─────────────────────────────────────────────────────────────
//  Les dirigeants des îles IA (spécification des IA, vue d'ensemble) : 6 gènes de 0 à 1, un agenda, un style.
//  Le dirigeant dit COMMENT gouverner ; le profil économique de l'île (vin, chimie…) dit QUOI produire.
//  Socle commun à toutes les IA : gènes effectifs (difficulté, style du conseiller), réglages de difficulté, réserve,
//  prévision du trésor, priorités du Stratège, hasard léger et trace des choix (« ce que pense l'île »).
// ─────────────────────────────────────────────────────────────
import { alea } from '../simulation.js';

export const GENES = ['agressivite', 'expansion', 'economie', 'science', 'prudence', 'commerce'];
const g = (agressivite, expansion, economie, science, prudence, commerce) => ({ agressivite, expansion, economie, science, prudence, commerce });
export const DIRIGEANTS = {
  conquerant: { nom: 'Le Conquérant', genes: g(0.9, 0.6, 0.4, 0.2, 0.25, 0.2), style: 'Croît vite, prix durs, embargos faciles', aime: 'une île puissante', deteste: 'une île faible' },
  batisseuse: { nom: 'La Bâtisseuse', genes: g(0.2, 0.4, 0.9, 0.4, 0.7, 0.4), style: 'Ville compacte et soignée, budget sain', aime: 'une île paisible', deteste: 'une île qui pollue ses côtes ou lui impose un embargo' },
  marchand: { nom: 'Le Marchand', genes: g(0.15, 0.6, 0.7, 0.3, 0.5, 0.95), style: 'Port, ferries, contrats, tourisme', aime: 'une île riche', deteste: 'une île qui lui coupe le commerce' },
  savante: { nom: 'La Savante', genes: g(0.1, 0.35, 0.5, 0.95, 0.6, 0.4), style: 'Campus, recherche, brevets', aime: 'une île savante', deteste: 'un Conquérant' },
  pionnier: { nom: 'Le Pionnier', genes: g(0.35, 0.95, 0.6, 0.3, 0.4, 0.5), style: 'Occupe toute l’île, routes, zones étalées', aime: 'une île plus petite', deteste: 'une île plus grande' },
  gardien: { nom: 'Le Gardien', genes: g(0.3, 0.3, 0.6, 0.5, 0.95, 0.3), style: 'Réserves, digues, services partout', aime: 'une île paisible', deteste: 'une île agressive' },
};
export const CLES = Object.keys(DIRIGEANTS);

/** Les réglages de difficulté des IA (aucun bonus caché de trésor ni de production) : hasard sur les scores, horizon de la prévision (mois),
 *  actions par mois, multiplicateur d'agressivité, de l'adaptation aux voisins, mois de pause (1 sur `pause`, 0 : aucun). */
export const REGLAGES = {
  facile: { hasard: 0.25, horizon: 4, actions: () => 1, agressivite: 0.6, adaptation: 0, pause: 4 },
  normal: { hasard: 0.1, horizon: 10, actions: (t) => 1 + t / 20000, agressivite: 1, adaptation: 1, pause: 0 },
  difficile: { hasard: 0.03, horizon: 18, actions: (t) => 2 + t / 15000, agressivite: 1.3, adaptation: 1.5, pause: 0 },
};
export const reglages = (m) => REGLAGES[m.difficulte] || REGLAGES.normal;
/** Le nombre d'actions du Bâtisseur ce mois-ci (1 à 9). */
export const actions = (m, ile) => Math.max(1, Math.min(9, Math.floor(reglages(m).actions(Math.max(0, ile.tresor)))));

/** Tire les dirigeants des îles IA au hasard (graine de la partie) : chacun des 6 au moins une fois avant qu'un autre revienne. */
export function attribuer(m) {
  let sac = [];
  for (const ile of m.iles) {
    if (!ile.ia || ile.dirigeant) continue;
    if (!sac.length) sac = [...CLES];
    const cle = sac.splice(Math.floor(alea(m) * sac.length), 1)[0];
    ile.dirigeant = { cle, genes: { ...DIRIGEANTS[cle].genes } };
  }
}
/** Le dirigeant de l'île (créé au besoin : une sauvegarde d'avant n'en a pas) : { cle, genes } (gènes entraînables, sauvegardés). */
export function dirigeantDe(m, ile) {
  if (!ile.dirigeant) attribuer(m);
  return ile.dirigeant || { cle: 'batisseuse', genes: { ...DIRIGEANTS.batisseuse.genes } }; // (l'île du joueur, pour le conseiller)
}
/** Les gènes effectifs : ceux du dirigeant (ou du style choisi par le conseiller, ile._conseil), agressivité selon la difficulté. */
export function genes(m, ile) {
  const base = ile._conseil ? DIRIGEANTS[ile._conseil].genes : dirigeantDe(m, ile).genes;
  return { ...base, agressivite: Math.min(1, base.agressivite * reglages(m).agressivite) };
}

/** Le hasard léger des scores (± hasard de la difficulté, graine de la partie : reproductible). */
export const bruit = (m, x) => x * (1 + (alea(m) * 2 - 1) * reglages(m).hasard);

/** La réserve minimale de trésor (Trésorier) : 1 500 € + 6 000 € × prudence. */
export const reserve = (m, ile) => 1500 + 6000 * genes(m, ile).prudence;
/** Le revenu net du mois (finances de l'île). */
export const revenuNet = (ile) => Object.values(ile.finances || {}).reduce((a, b) => a + b, 0);
/** Prévision : la dépense `cout` (et son gain mensuel estimé) garde-t-elle le trésor au-dessus de la réserve sur l'horizon de la difficulté ? */
export function peutDepenser(m, ile, cout, gain = 0) {
  const h = reglages(m).horizon, net = revenuNet(ile);
  return ile.tresor - cout >= reserve(m, ile) && ile.tresor - cout + h * Math.min(0, net + gain) >= reserve(m, ile);
}

/** Les 8 priorités : celles du Stratège ce mois-ci (ile.prio), sinon les formules de base sans bonus. */
export const PRIORITES = ['economie', 'science', 'expansion', 'commerce', 'bonheur', 'infrastructure', 'defense', 'militaire'];
export function priorites(m, ile) {
  if (ile.prio) return ile.prio;
  const G = genes(m, ile);
  return { economie: 0.4 + G.economie, science: 0.2 + G.science, expansion: G.expansion * 0.5, commerce: 0.2 + G.commerce, bonheur: 0.3 + 0.4 * G.prudence + 0.3 * G.economie,
    infrastructure: 0.6 + 0.4 * G.prudence, defense: 0.15, militaire: 0.1 + G.agressivite };
}

/** La trace lisible des IA (« ce que pense l'île ») : ile.pensees, les 40 dernières, { mois, ia, texte, refus }. */
export function penser(m, ile, ia, texte, refus = false) {
  if (ile._conseil) return; // (le conseiller fait tourner le cerveau sans agir ni noter)
  (ile.pensees ||= []).unshift({ mois: m.mois, ia, texte, refus });
  if (ile.pensees.length > 40) ile.pensees.length = 40;
}

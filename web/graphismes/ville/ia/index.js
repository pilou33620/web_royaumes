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
import { INVIVABLE, raccordIA } from './urbaniste.js';
import { commerceIA } from './negociant.js';
import { relations } from './diplomate.js';
import { transportsIA } from '../transports.js'; // transports
import { LITTORAL, MISSIONS_ESPACE, USINES, coutMission, coutSurelever, demandeRCI, demolir, endiguer, fermerNuit, genesNuit, laisserMer, ouvrirNuit, placesPeche, poisson, poserRoute, preparerMission, reglerPeche, restreindre, surelever, transformer, veille, vieilleUsine } from '../simulation.js';
import { TYPES, ROUTE } from '../donnees.js';
import { genes, penser, reserve } from './dirigeants.js';

/** Le mois des IA (après moisIle de chaque île, avant le mode militaire). */
export function mois(m) {
  for (const ile of m.iles) {
    if (!ile.ia) continue;
    crise(m, ile); entretenir(m, ile);
    if (tresorier(m, ile)) continue;
    stratege(m, ile);
    if (!specialisations(m, ile)) continue;
    batisseur(m, ile);
    transportsIA(m, ile); // transports (un réglage par trimestre au plus)
    if (m.vie) { nuitIA(m, ile); merIA(m, ile); usinesIA(m, ile); pecheIA(m, ile); eauIA(m, ile); espaceIA(m, ile); }
  }
  commerceIA(m);
  relations(m);
}
/** Avant tout le reste, chaque mois : un quartier au voisinage devenu invivable est démoli, il ne ferait que se vider et se remplir (la place ira à ce qui le supporte) ;
 *  puis une route raccroche ce qui est coupé du centre. */
function entretenir(m, ile) {
  for (const q of ile.quartiers.filter(q => TYPES[q.type].croit && q.cadre < INVIVABLE && (q.malus >= 2 || q.etat === 'friche'))) if (!demolir(m, ile, q.c)) penser(m, ile, 'Urbaniste', `${TYPES[q.type].nom} : voisinage invivable, le quartier est démoli`);
  const coupe = raccordIA(m, ile); if (coupe && ile.tresor > ROUTE.cout * 4 * coupe.length) { for (const c of coupe) poserRoute(m, ile, c); penser(m, ile, 'Urbaniste', 'Des quartiers étaient coupés du centre : une route les relie de nouveau'); }
}
/** La ville la nuit, une fois par an : un quartier de plus reste ouvert loin des logements (plus volontiers chez un commerçant) ; il referme si la délinquance s'y installe. */
function nuitIA(m, ile) {
  if (m.mois % 12 !== ile.id % 12) return; const Q = ile.quartiers.filter(q => q.etat === 'actif' && veille(q)), mal = Q.find(q => q.nuit && q.delits > 60);
  if (mal) { fermerNuit(m, ile, mal.c); return penser(m, ile, 'Urbaniste', 'Trop de vols la nuit : un quartier referme plus tôt'); }
  if (ile.pop < 6000 || ile.tresor < reserve(m, ile) + 3000 || Q.filter(q => q.nuit).length >= Math.round(ile.pop / 15000 + 2 * genes(m, ile).commerce)) return;
  const c = Q.filter(q => !q.nuit).map(q => ({ c: q.c, n: genesNuit(m, ile, q.c) })).sort((a, b) => a.n - b.n || a.c - b.c)[0]; if (c && c.n <= 2 && !ouvrirNuit(m, ile, c.c)) penser(m, ile, 'Urbaniste', 'Bars et enseignes : un quartier reste ouvert la nuit');
}
/** La mer qui monte : un quartier inondé est surélevé dès que l'île en a les moyens ; un petit quartier resté deux ans dans l'eau lui est laissé. */
function merIA(m, ile) {
  const L = ile.quartiers.filter(q => q.inonde && q.etat === 'actif').sort((a, b) => b.niveau - a.niveau || a.c - b.c), q = L.find(q => ile.tresor > coutSurelever(q) + reserve(m, ile));
  const C = m.carte.cases, abri = L.find(x => L.filter(y => y === x || C[x.c].v.includes(y.c)).length > 1); if (abri && ile.tresor > LITTORAL.digue + reserve(m, ile) && !endiguer(m, ile, abri.c)) return penser(m, ile, 'Urbaniste', 'La mer monte : une digue pour plusieurs quartiers');
  if (q) { if (!surelever(m, ile, q.c)) penser(m, ile, 'Urbaniste', `La mer monte : ${TYPES[q.type].nom} surélevé`); return; }
  const perdu = L.find(q => q.inonde > 24 && q.niveau === 1 && ['residentiel', 'commerce', 'industrie', 'agricole'].includes(q.type)); if (perdu && !laisserMer(m, ile, perdu.c)) penser(m, ile, 'Urbaniste', 'Un quartier rendu à la mer : un marais le remplace');
}
/** Les vieilles usines, chaque trimestre : des lofts si l'on manque de logements, sinon un musée ou une salle de concert (celui des deux que l'île n'a pas). */
function usinesIA(m, ile) {
  if (m.mois % 3 !== ile.id % 3) return; const q = ile.quartiers.find(q => vieilleUsine(q) && q.etat === 'friche' && ile._t.serv.has(q.c)); if (!q) return;
  const id = demandeRCI(ile).r > 0.1 ? 'lofts' : ile.quartiers.some(x => x.usine === 'musee') ? 'concert' : 'musee'; if (id === 'concert' && ile.quartiers.some(x => x.usine === 'concert')) return;
  if (ile.tresor > USINES[id].cout + reserve(m, ile) / 2 && !transformer(m, ile, q.c, id)) penser(m, ile, 'Urbaniste', `Une usine abandonnée devient : ${USINES[id].nom}`);
}
/** La pêche, une fois par an : quelques bateaux tant qu'il y a du poisson (un dirigeant imprudent en arme trop), moins quand les bancs se vident. */
function pecheIA(m, ile) {
  if (m.mois % 12 !== (ile.id + 5) % 12) return; const q = ile.quartiers.find(q => q.type === 'port' && q.etat === 'actif'); if (!q) return; const s = poisson(ile), G = genes(m, ile), n = Math.min(placesPeche(q), s < 0.3 ? 1 : s < 0.5 ? 3 : G.prudence < 0.35 ? 9 : 4 + Math.round(2 * G.commerce)), avant = q.bateaux || 0;
  if (n !== avant && !reglerPeche(m, ile, q.c, n)) penser(m, ile, 'Urbaniste', n > avant ? `La pêche : ${n} bateaux au port` : `Moins de poisson : ${n} bateau${n > 1 ? 'x' : ''} seulement`);
}
/** La sécheresse : tant qu'il manque de l'eau, une restriction de plus, celle qui gêne le moins ce dirigeant d'abord. */
function eauIA(m, ile) {
  if (!ile.secheresse) return; for (const id of genes(m, ile).commerce > 0.5 ? ['champs', 'jardins', 'piscines'] : ['piscines', 'champs', 'jardins']) { if (ile.ratio.eau >= 1) return; if (!ile.restrictions?.includes(id) && !restreindre(m, ile, id, true)) penser(m, ile, 'Urbaniste', 'Sécheresse : l’eau est rationnée'); }
}
/** Le spatioport, deux fois par an : la mission qui va le mieux à ce dirigeant et qu'il peut payer trois fois. */
function espaceIA(m, ile) {
  if (m.mois % 6 !== ile.id % 6 || !ile.quartiers.some(q => q.type === 'spatioport' && q.etat === 'actif')) return; const G = genes(m, ile), essais = G.prudence > 0.45;
  for (const id of G.science > 0.6 ? ['telescope', 'equipage', 'telecom', 'meteo'] : G.prudence > 0.6 ? ['meteo', 'observation', 'telecom'] : ['telecom', 'equipage', 'observation']) if (ile.tresor > 3 * coutMission(id, essais) + reserve(m, ile) && !preparerMission(m, ile, id, essais)) return penser(m, ile, 'Urbaniste', `Une fusée se prépare : ${MISSIONS_ESPACE[id].nom.toLowerCase()}`);
}
/** La prochaine technologie d'une île IA (id, ou null). */
export const recherche = (m, ile) => choixTechIA(m, ile);

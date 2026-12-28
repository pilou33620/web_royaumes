// La Gestion de crise : préparer, protéger, puis réparer et demander de l'aide (spécification des IA, § 8).
// Avant : digues (crue annoncée ; côte habitée si prudent), réserve avant l'éruption, police-pompiers (séisme, tornade), contrats courts et
// parc avant la canicule, pas de chantier sur la côte avant la tempête. Pendant / après : budget de crise, ruines au pied du volcan,
// recherche (Savante) ; les réparations, dans l'ordre, sont faites par le Trésorier. Prévention proportionnelle à la prudence.
import { RES } from '../donnees.js';
import { protegeDigue } from '../gestion.js';
import { volcanDe } from '../catastrophes.js';
import { MESURES, lits, contamines, coutVaccin, prendreMesure } from '../epidemies.js';
import { aider, occupation, desservis, construire, specialiser, choixSpecialites, signer, transport, prixIA, relation, embargo, demolir, techsDispo, dist, prix } from '../simulation.js';
import { verrou } from '../stades.js';
import * as U from './urbaniste.js';
import * as Sec from '../secours.js';
import { genes, reserve, peutDepenser, penser } from './dirigeants.js';

const CRISES = new Set(['eruption', 'razdemaree', 'seisme', 'tornade', 'inondation', 'crue', 'tempete', 'canicule']);
/** Les crises annoncées pour l'île (alertes à venir) : [{ type, mois, iles, forte? }]. */
export const annonces = (m, ile) => (m.alertes || []).filter(a => a.mois > m.mois && a.iles.includes(ile.id));
const annonce = (m, ile, type) => annonces(m, ile).some(a => a.type === type);
/** Une crise survenue dans les `n` derniers mois (ile.crises : les mois des crises, sauvegardés). */
const recente = (m, ile, n) => (ile.crises || []).some(x => m.mois - x <= n);
/** La menace (0 à 2) pour le Stratège : 1 par crise annoncée, 0,3 par crise survenue dans les 24 derniers mois. */
export const menace = (m, ile) => Math.min(2, annonces(m, ile).length + 0.3 * (ile.crises || []).filter(x => m.mois - x <= 24).length);
/** La réserve de trésor en plus avant une éruption annoncée (5 000 €). */
export const reserveCrise = (m, ile) => (annonce(m, ile, 'eruption') ? 5000 : 0);
/** Les budgets de crise : santé à 120 % pendant la canicule, +10 % au service des réseaux pendant une grève (production en baisse). */
export function budgetCrise(m, ile) {
  if (ile.evts?.canicule) return { sante: 1.2, raison: 'Canicule : budget santé à 120 %' };
  if (ile.epidemie?.taux >= 0.03) return { sante: 1.2, raison: 'Épidémie : budget santé à 120 %' };
  if (ile.evts?.greve) return { reseaux: 1.1, raison: 'Grève : +10 % au service touché' };
  return {};
}
/** Une case où ne pas bâtir maintenant (pour l'Urbaniste et le Bâtisseur) : côte avant une tempête, bord du fleuve avant une crue, pied du
 *  volcan avant l'éruption ; zones inondables et pied du volcan toujours pour un dirigeant prudent, et pour l'expansionniste après une crise. */
export function aEviter(m, ile, c) {
  const C = m.carte.cases[c], g = genes(m, ile), v = volcanDe(m, ile.id), pied = v != null && dist(C, m.carte.cases[v]) <= 3;
  return enDanger(m, ile, c) || ((g.prudence >= 0.7 || (g.expansion >= 0.9 && recente(m, ile, 24))) && (C.bordFleuve || pied));
}
/** Une case où une crise est annoncée. */
export function enDanger(m, ile, c) {
  const C = m.carte.cases[c], v = volcanDe(m, ile.id);
  return (annonce(m, ile, 'tempete') && C.cote) || (annonce(m, ile, 'crue') && C.bordFleuve) || (annonce(m, ile, 'eruption') && v != null && dist(C, m.carte.cases[v]) <= 5);
}

/** Une digue sur le quartier le plus peuplé du bord (fleuve ou côte), pas encore à l'abri ; true si posée.
 *  En prévention : seulement sur un logement qui ne perd pas la place de son école (niveau 3, ou école voisine). */
function digue(m, ile, bord, pourquoi, prevention = false) {
  const C = m.carte.cases, tout = genes(m, ile).prudence >= 0.9; // (le très prudent protège aussi les quartiers d'activité)
  const q = ile.quartiers.filter(q => C[q.c][bord] && (!prevention || (q.type === 'residentiel' ? q.niveau >= 3 || q._eq?.ecole : tout)) && !protegeDigue(m, ile, q.c) && choixSpecialites(m, ile, q.c).some(x => x.s.id === 'digue' && !x.raison))
    .sort((a, b) => (b.type === 'residentiel') - (a.type === 'residentiel') || b.niveau - a.niveau)[0];
  if (!q || !peutDepenser(m, ile, 3000)) return false;
  const e = specialiser(m, ile, q.c, 'digue'); penser(m, ile, 'crise', `${pourquoi} : digue ${e ? `refusée (${e})` : 'posée'}`, !!e); return !e;
}
/** Un contrat court (2 mois) pour avoir 10 % d'électricité ou d'eau d'avance pendant la canicule (+20 % de consommation). */
function contratCourt(m, ile, res) {
  const b = ile.bilan?.[res]; if (!b || (ile.ratio[res] ?? 2) >= 1.32) return;
  const qte = Math.ceil(b.conso * 1.32 - b.prod - b.imp); if (qte <= 0) return;
  const v = m.iles.filter(i => i !== ile && i.ia && i.bilan?.[res]?.solde > qte && !embargo(m, i.id, ile.id) && relation(m, i.id, ile.id) > -30 && !transport(m, i.id, ile.id, res).raison)
    .sort((a, b) => transport(m, a.id, ile.id, res).cout - transport(m, b.id, ile.id, res).cout)[0];
  if (!v || !peutDepenser(m, ile, transport(m, v.id, ile.id, res).cout + qte * 2 * prix(m, res))) return;
  signer(m, { de: v.id, vers: ile.id, res, qte, prix: prixIA(m, v, ile, res).vend, mois: 2, crise: true }, ile.id);
  penser(m, ile, 'crise', `Canicule annoncée : contrat court de ${qte} ${RES[res].icone} avec ${v.nom}`);
}
/** La case de police-pompiers qui couvre le plus de quartiers encore peu protégés (collée à la ville). */
function caseSecurite(m, ile) {
  const C = m.carte.cases, occ = occupation(m), serv = desservis(m, ile); let best = null, score = 0;
  for (const c of m.carte.iles[ile.id].cases.map(i => C[i])) {
    if (!c.sol || occ.has(c.i) || !c.v.some(n => serv.has(n))) continue;
    const s = ile.quartiers.reduce((x, q) => { const d = dist(c, C[q.c]); return x + (d <= 3 && q.type !== 'centre' ? (d <= 1 ? 1 : 1 - (d - 1) / 3) * ((q.recu?.securite || 0) < 1 ? 1 : 0.2) : 0); }, 0);
    if (s > score) { score = s; best = c.i; }
  }
  return best;
}
/** Bâtit le type à la meilleure case (Urbaniste ; police-pompiers : la plus couvrante) si la prévision le permet ; true si bâti. */
function batir(m, ile, type, pourquoi) {
  const c = type === 'securite' ? caseSecurite(m, ile) : U.caseIA?.(m, ile, type);
  if (c == null || verrou(ile, type) || !peutDepenser(m, ile, 3500)) return false;
  const e = construire(m, ile, type, c); penser(m, ile, 'crise', `${pourquoi} : ${type === 'securite' ? 'police-pompiers' : type} ${e ? `refusé (${e})` : 'en chantier'}`, !!e); return !e;
}

/** L'épidémie : les prudents ferment leurs ports dès l'alerte (jamais le Marchand), on confine quand les hôpitaux débordent, on vaccine si le trésor suit. */
function epidemie(m, ile, g) {
  const e = ile.epidemie, M = ile.mesures || {}; if (!m.epidemie || e.fini) return;
  const voulu = { ports: g.commerce < 0.8 && (e.taux ? e.taux > 0.05 : g.prudence >= 0.7),
    confinement: g.prudence >= 0.4 && e.taux > (M.confinement ? 0.03 : 0.08) && (M.confinement || contamines(ile) > lits(ile)),
    vaccin: e.immun < 0.7 && (e.taux > 0 || g.prudence >= 0.7) && peutDepenser(m, ile, 3 * coutVaccin(ile)) };
  for (const id in voulu) if (voulu[id] !== !!M[id] && !prendreMesure(m, ile, id, voulu[id])) penser(m, ile, 'crise', `${m.epidemie.nom} : ${MESURES[id].nom.toLowerCase()}${voulu[id] ? '' : ', c’est fini'}`);
}
/** Les secours (secours.js) : les prudents évacuent (tous, sauf l'agressif, devant une éruption) et refont l'exercice chaque année ; les pacifiques aident l'île amie sinistrée. */
function secours(m, ile, g) {
  for (const a of Sec.aEvacuer(m, ile)) if (!Sec.evacue(a, ile) && (g.prudence >= 0.6 || (a.type === 'eruption' && g.agressivite <= 0.5)) && !Sec.evacuer(m, ile, a.type, true)) penser(m, ile, 'crise', 'Catastrophe annoncée : la zone menacée sera évacuée');
  if (g.prudence >= 0.6 && !Sec.entraine(m, ile) && peutDepenser(m, ile, 4 * Sec.coutExercice(ile)) && !Sec.exercice(m, ile)) penser(m, ile, 'crise', 'Exercice annuel des secours : équipes plus rapides pendant un an');
  if (g.agressivite <= 0.5 && ile.sinistre?.mois !== m.mois) { const ami = Sec.amisSinistres(m, ile)[0]; if (ami && !aider(m, ile, ami)) penser(m, ile, 'crise', `Entraide : une équipe part à ${ami.nom}`); }
}
/** Le mois de la Gestion de crise (avant le Trésorier). Pose ile._menace pour le Stratège. */
export function crise(m, ile) {
  const g = genes(m, ile), C = m.carte.cases;
  // la mémoire des crises survenues (une par type et par mois), gardée 24 mois
  const vues = new Set((m.evenements || []).filter(e => e.ile === ile.id && CRISES.has(e.type)).map(e => e.type));
  if (vues.size || ile.crises) ile.crises = [...(ile.crises || []).filter(x => m.mois - x <= 24), ...[...vues].map(() => m.mois)];
  ile._menace = menace(m, ile);
  epidemie(m, ile, g);
  secours(m, ile, g);
  // avant : les crises annoncées (tous), puis la prévention selon la prudence
  if (annonce(m, ile, 'crue')) for (let k = 0; k < 2 && digue(m, ile, 'bordFleuve', 'Crue annoncée'); k++);
  if (annonce(m, ile, 'canicule')) {
    for (const res of ['elec', 'eau']) contratCourt(m, ile, res);
    if (!ile.quartiers.some(q => q.type === 'parc' || q.type === 'reserve')) batir(m, ile, 'reserve', 'Canicule annoncée');
  }
  if (g.prudence > 0.5 && ile.pop > 2000) digue(m, ile, 'cote', 'Prévention des raz-de-marée', true);
  if (g.prudence >= 0.9 && ile.pop > 2000) digue(m, ile, 'bordFleuve', 'Prévention des crues', true);
  const cible = g.prudence >= 0.9 ? 0.8 : g.prudence >= 0.4 ? 0.6 : 0, qs = (ile._t?.actifs || []).filter(q => q.type !== 'centre');
  if (cible && ile.pop > 2000 && qs.length && qs.filter(q => (q.recu?.securite || 0) >= (cible > 0.7 ? 2 : 1)).length < cible * qs.length && !ile.quartiers.some(q => q.type === 'securite' && q.etat !== 'actif'))
    batir(m, ile, 'securite', `Séismes et tornades : police-pompiers pour couvrir ${cible * 100} % des quartiers`);
  // après : ruines au pied du volcan (on rebâtira plus loin, sauf l'agressif), recherche de la Savante
  const v = volcanDe(m, ile.id);
  if (v != null && g.agressivite <= 0.5) for (const q of ile.quartiers.filter(q => q.etat === 'ruine' && dist(C[q.c], C[v]) <= 3)) if (!demolir(m, ile, q.c)) penser(m, ile, 'crise', 'Ruine au pied du volcan : déblayée, on rebâtira plus loin');
  if (vues.size && g.science >= 0.8) {
    const T = ['energie_av', 'medecine'].find(id => techsDispo(ile).some(t => t.id === id));
    if (T && ile.recherche !== T) { ile.recherche = T; penser(m, ile, 'crise', `Après la catastrophe : la recherche passe à ${T === 'medecine' ? 'la médecine' : 'les énergies avancées'}`); }
  }
}

/** Après une crise (6 derniers mois), l'île demande-t-elle de l'aide à une île amie (relation > 30) ? Pur.
 *  → null ou { de, vers, res ('eau', 'elec' ou null), raison } ; le Marchand demande toujours, l'agressif (Conquérant) jamais. */
export function demandeAide(m, ile) {
  const g = genes(m, ile);
  if (g.agressivite > 0.5 || !recente(m, ile, 6)) return null;
  const manque = ['eau', 'elec'].filter(r => (ile.ratio?.[r] ?? 2) < 1), besoin = manque.length || ile.tresor < reserve(m, ile) || ile.quartiers.some(q => q.degats > 0 || q.etat === 'ruine');
  if (!besoin && g.commerce < 0.9) return null;
  const ami = m.iles.filter(i => i !== ile && relation(m, i.id, ile.id) > 30 && !embargo(m, i.id, ile.id)).sort((a, b) => b.tresor - a.tresor)[0];
  return ami ? { de: ile.id, vers: ami.id, res: manque[0] || null, raison: manque.length ? `Après la catastrophe, ${ile.nom} manque ${manque[0] === 'eau' ? 'd’eau' : 'd’électricité'}` : `${ile.nom} se relève d’une catastrophe` } : null;
}

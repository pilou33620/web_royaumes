// ─────────────────────────────────────────────────────────────
//  Politique d'une île : les lois votées, l'opinion des habitants, les élections. Générique : n'importe aucun fichier de jeu,
//  le jeu lui passe ce qu'il faut (genre et cadre de vie des quartiers, chômage, services qui manquent…).
//  L'état d'une île (sauvegardé par le jeu) : ile.lois (identifiants), ile.opinion (0 à 100, lissée), ile.mandat ({ bloque, score, mois }) ;
//  ile.evts : les événements en cours (nom → mois restants), que le jeu décompte au début de chaque mois.
// ─────────────────────────────────────────────────────────────
import { LOIS } from './lois.js';
export { LOIS, FAMILLES, GENRES } from './lois.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** duree : mois entre deux élections · majorite : score à atteindre · impots : recettes d'impôts perdues pendant un mandat bloqué. */
export const MANDAT = { duree: 48, majorite: 50, impots: 0.15 };
/** Ce que vaut chaque événement en cours, en points d'opinion. */
export const EVENEMENTS = { greve: -8, manif: -5, scandale: -10, fete: 4, noel: 3, carnaval: 2, musique: 2, epidemie: -5, match: 3, guerre: -5, opposition: -4, victoire: 4, defaite: -6 }; // militaire (guerre…defaite : militaire.js)
Object.assign(EVENEMENTS, { jeux: 6, expo: 6, fiasco: -6 }); // idees (grands_evenements.js : la fête réussie, ou ratée)
const SCANDALES = ['un adjoint a payé ses vacances avec le budget des parcs', 'des marchés publics truqués au port', 'le maire arrosait son golf pendant la sécheresse',
  'des emplois fictifs à la mairie', 'un pont inauguré deux fois, jamais terminé'];

/** Les fêtes de l'année, par mois (0 : janvier) : [événement, ce que dit le journal]. Le jeu les montre au centre-ville (QuartiersVie.js). */
export const FETES = { 1: ['carnaval', 'Carnaval : chars et confettis dans les rues'], 5: ['musique', 'Fête de la musique : on danse au centre-ville'], 6: ['fete', 'Fête nationale : bals et feux d’artifice'], 11: ['noel', 'Marché de Noël : chalets et grand sapin au centre-ville'] };
/** Les valeurs par défaut (nouvelle partie ou ancienne sauvegarde). */
export function normaliser(ile) { ile.lois ??= []; ile.opinion ??= 55; ile.mandat ??= { bloque: false }; }

// ── Les lois ─────────────────────────────────────────────────
export const coutLoi = (id, pop) => Math.round((LOIS[id]?.cout || 0) * Math.max(0.3, pop / 10000));
export const coutLois = (lois, pop) => lois.reduce((s, id) => s + coutLoi(id, pop), 0);
/** '' si la loi est votée, sinon la raison du refus. */
export function voter(ile, id) {
  if (!LOIS[id]) return 'Loi inconnue';
  if (LOIS[id].militaire && !ile.armee) return 'Seulement en mode militaire'; // militaire
  if (ile.lois.includes(id)) return 'Déjà en vigueur';
  if (ile.mandat?.bloque) return 'Mandat bloqué : pas de nouvelle loi avant les prochaines élections';
  ile.lois.push(id); return '';
}
export function abroger(ile, id) { if (!ile.lois.includes(id)) return 'Pas en vigueur'; ile.lois = ile.lois.filter(x => x !== id); return ''; }
/** Les effets des lois sur toute l'île : { bonus, recu } (sommes des lois). */
export function effets(lois) {
  const e = { bonus: {}, recu: {} };
  for (const id of lois) for (const k of ['bonus', 'recu']) for (const [b, x] of Object.entries(LOIS[id]?.[k] || {})) e[k][b] = (e[k][b] || 0) + x;
  return e;
}
/** Applique aux valeurs v d'un quartier de ce genre les effets `genres` des lois (un champ nombre, ou chaque ressource d'un champ objet). */
export function ajuster(v, genre, lois) {
  for (const id of lois) for (const g of [LOIS[id]?.genres?.['*'], LOIS[id]?.genres?.[genre]]) for (const [k, x] of Object.entries(g || {})) {
    const [champ, res] = k.split('.');
    if (typeof v[champ] === 'number') v[champ] *= 1 + x;
    else if (v[champ]) for (const r in v[champ]) if (!res || r === res) v[champ][r] *= 1 + x;
  }
}

// ── L'opinion ────────────────────────────────────────────────
/** L'opinion visée ce mois-ci (avant lissage), en quatre causes (points autour de 50).
 *  f : { chomage, manques: { elec, eau, soins, ecoles }, bouchons, billet (points, le prix des transports), loisirs, sinistres } (parts de 0 à 1 ; sinistres : part des quartiers
 *      sinistrés par une catastrophe récente), impots (écart du taux d'impôt au taux jugé normal, en points), evts (ile.evts) ;
 *  quartiers : [{ genre, cadre (cadre de vie en points, ≈ −10 à +10), mer (vue sur la mer), poids (habitants et emplois) }].
 *  Rend { cible, causes: { services, lois, cadre, evenements }, quartiers: [opinion de chacun], poids: { genre: poids }, f }. */
export function opinion(lois, f, quartiers) {
  const m = f.manques || {};
  const services = clamp(10 - 60 * (f.chomage || 0) - 30 * (m.elec || 0) - 30 * (m.eau || 0) - 10 * (m.soins || 0) - 15 * (m.ecoles || 0) - 15 * (f.bouchons || 0) + (f.billet || 0), -40, 10);
  const evenements = Object.keys(f.evts || {}).reduce((s, k) => s + (EVENEMENTS[k] || 0), 0);
  const cadreIle = 10 * (f.loisirs || 0) - 15 * (f.sinistres || 0), impots = -1.5 * (f.impots || 0);
  const avis = (g) => lois.reduce((s, id) => s + (LOIS[id]?.avis?.[g] || 0), 0);
  const causes = { services: 0, lois: 0, cadre: 0, evenements: 0 }, poids = {}, ops = [];
  let tot = 0;
  for (const q of quartiers) {
    const c = { services, lois: clamp(impots + avis(q.genre), -25, 20), cadre: clamp(clamp(q.cadre || 0, -10, 10) * 0.8 + cadreIle + (q.mer ? 3 : 0), -25, 20), evenements };
    ops.push(clamp(Math.round(50 + c.services + c.lois + c.cadre + c.evenements), 0, 100));
    const w = Math.max(0, q.poids || 0); tot += w; poids[q.genre] = (poids[q.genre] || 0) + w;
    for (const k in causes) causes[k] += c[k] * w;
  }
  if (tot) for (const k in causes) causes[k] /= tot;
  else Object.assign(causes, { services, lois: impots, cadre: cadreIle, evenements });
  for (const k in causes) causes[k] = Math.round(causes[k] * 10) / 10;
  return { cible: clamp(50 + causes.services + causes.lois + causes.cadre + causes.evenements, 0, 100), causes, quartiers: ops, poids, f };
}
/** La popularité d'une loi auprès de l'île (moyenne des avis pondérée par genre ; ile._opinion.poids). */
export const popularite = (id, poids = {}) => { const t = Object.values(poids).reduce((a, b) => a + b, 0); return t ? Object.entries(poids).reduce((s, [g, w]) => s + w * (LOIS[id]?.avis?.[g] || 0), 0) / t : 0; };
/** Mois avant la prochaine élection. */
export const avantElection = (mois) => MANDAT.duree - (mois % MANDAT.duree);

// ── Le mois ──────────────────────────────────────────────────
/** Le mois politique d'une île, après son bilan (ile._opinion = opinion(…), calculé par le jeu) : fête, match, scandale ;
 *  l'opinion se rapproche de sa cible ; élection tous les MANDAT.duree mois ; une île de l'IA vote ou abroge.
 *  A() : le hasard du jeu ; N(texte, genre) : son journal ; o : { ia, stade (un stade où jouer un match), confinee (ni fête ni match), loi (celle que le dirigeant de l'IA vote d'abord), tresor, pop }. */
export function mois(ile, mois, A, N, o = {}) {
  const E = (ile.evts ??= {}); let neufs = 0;
  const evt = (k, n, texte, genre) => { if (E[k]) return; E[k] = n; neufs += EVENEMENTS[k]; if (texte) N(texte, genre); };
  const F = FETES[mois % 12];
  if (F && !o.confinee) evt(F[0], 1, `${F[1]}, opinion +${EVENEMENTS[F[0]]}`, 'bon');
  if (o.stade && !o.confinee && A() < 0.2) evt('match', 1, 'Grand match au stade : la ville vibre, opinion +3', 'bon');
  if (A() < 0.012) evt('scandale', 3, `Scandale : ${SCANDALES[Math.floor(A() * SCANDALES.length)]} ; opinion −10 pendant 3 mois`, 'mal');
  const cible = clamp((ile._opinion?.cible ?? ile.opinion) + neufs, 0, 100); // (les événements nés ce mois-ci comptent tout de suite)
  ile.opinion = Math.round((ile.opinion + (cible - ile.opinion) * 0.25) * 10) / 10;
  if (mois > 0 && mois % MANDAT.duree === 0) {
    const score = clamp(Math.round(ile.opinion + (A() - 0.5) * 6), 0, 100), gagne = score >= MANDAT.majorite; // (la campagne : ±3 points)
    ile.mandat = { bloque: !gagne, score, mois };
    N(gagne ? `Élections : réélu avec ${score} % des voix ! Mandat de 4 ans, les lois restent libres.`
      : `Élections : battu avec ${score} % des voix. Mandat bloqué 4 ans : aucune nouvelle loi, impôts encaissés −${MANDAT.impots * 100} %.`, gagne ? 'bon' : 'mal');
  }
  if (!o.ia) return;
  // l'IA : dans le rouge, elle abroge la loi la plus chère ; riche, elle vote une fois l'an (2 lois au plus) la plus populaire chez elle
  if ((o.tresor ?? 0) < 0 && ile.lois.length) { abroger(ile, [...ile.lois].sort((a, b) => coutLoi(b, 1e4) - coutLoi(a, 1e4))[0]); return; }
  if (ile.mandat.bloque || ile.lois.length >= 2 || mois < 12 || mois % 12 !== 3) return;
  if (o.loi && !ile.lois.includes(o.loi) && (o.tresor ?? 0) > 12 * coutLoi(o.loi, o.pop || 0) + 5000) { voter(ile, o.loi); return; } // (la loi de cœur du dirigeant d'abord)
  const choix = Object.keys(LOIS).filter(id => !LOIS[id].militaire && !ile.lois.includes(id) && (o.tresor ?? 0) > 12 * coutLoi(id, o.pop || 0) + 5000 && popularite(id, ile._opinion?.poids) > 1)
    .sort((a, b) => popularite(b, ile._opinion?.poids) - popularite(a, ile._opinion?.poids))[0]; // militaire (les lois de défense : militaire.js)
  if (choix) voter(ile, choix);
}

// Le Diplomate : relations entre toutes les îles, mémoire des faits, agenda, embargos, gestes positifs, alliances (spécification des IA, § 7).
// m.memoire (sauvegardée) : { 'de>contre>fait': poids } — ce que l'île `de` retient contre (ou pour) l'île `contre` ; le poids s'efface
// de moitié au bout de la durée du fait (× 0,5 + prudence : le Gardien oublie lentement, le Marchand vite). L'effet sur la relation est
// appliqué une fois, quand le fait arrive ; la mémoire sert à l'agenda et aux raisons d'humeur montrées au joueur.
// m.alliances (sauvegardée) : clés cle(a, b) des alliances commerciales (relation > 60 : −10 % entre alliés, refus commun des embargos).
import { RES } from '../donnees.js';
import { alea, cle, nom, modRel, noter, signer, relation, embargo, transport, classement, calculer, prix } from '../simulation.js';
import { DIRIGEANTS, genes, dirigeantDe } from './dirigeants.js';
import * as St from './stratege.js';
import * as Cr from './crise.js';
import { maxContrats, nContrats } from './negociant.js';

const FAITS = { // effet sur la relation, demi-vie de la mémoire (mois), phrase pour le joueur
  pollution: { duree: 24, texte: 'vos rejets polluent nos plages' },
  rupture: { d: -15, duree: 24, texte: 'vous avez rompu un contrat avec nous' },
  embargo: { d: -30, duree: 36, texte: 'vous nous avez imposé un embargo' },
  aide: { d: 20, duree: 36, texte: 'vous nous avez aidés après la catastrophe' },
};
const CATASTROPHES = ['eruption', 'razdemaree', 'seisme', 'tornade', 'crue', 'inondation'];

/** La rancune de l'île : × (0,7 + 0,6 × agressivité) sur les faits négatifs (1 pour le joueur). */
export const rancune = (m, ile) => (ile.ia ? 0.7 + 0.6 * genes(m, ile).agressivite : 1);
const souvenir = (m, de, contre, fait) => m.memoire?.[`${de}>${contre}>${fait}`] || 0;

/** Un fait arrive : `de` le retient contre `contre` (pollution : d donné ; sinon celui de FAITS). Applique l'effet (× rancune si négatif). */
export function fait(m, de, contre, f, d = FAITS[f].d) {
  const x = d < 0 ? d * rancune(m, m.iles[de]) : d;
  modRel(m, de, contre, x);
  const k = `${de}>${contre}>${f}`; (m.memoire ||= {})[k] = (m.memoire[k] || 0) + Math.abs(x);
}
/** Les plaintes de pollution du mois (environnement.js : { de, contre, d }), branchées dans avancer. */
export const plaintes = (m, liste) => { for (const p of liste) fait(m, p.de, p.contre, 'pollution', p.d); };

const score = (i) => i.pop + i.tresor / 40; // (comme le classement)
/** L'agenda de `ile` envers `autre` : { attitude: +1 aimé, −1 détesté, 0, texte } (Stratège si présent, sinon les phrases de DIRIGEANTS). */
export function agenda(m, ile, autre) {
  if (!ile.ia || ile === autre) return { attitude: 0, texte: '' };
  const r = St.agenda?.(m, ile, autre);
  if (typeof r === 'number') return { attitude: Math.sign(r), texte: Math.sign(r) > 0 ? 'nous aimons ce que vous êtes' : Math.sign(r) < 0 ? 'nous détestons ce que vous êtes' : '' };
  if (r && typeof r === 'object') return { attitude: Math.sign(r.attitude ?? r.valeur ?? 0), texte: r.texte ?? r.raison ?? '' };
  const k = dirigeantDe(m, ile).cle, ag = autre.ia ? genes(m, autre).agressivite : 0;
  const embargoPar = (id) => m.iles.some(x => souvenir(m, x.id, id, 'embargo') > 1);
  const paisible = !embargoPar(autre.id) && !autre.malVue && ag <= 0.5;
  const R = (a, b) => (b > 0 ? a / b : a > 0 ? 9 : 1);
  const t = {
    conquerant: [R(score(autre), score(ile)) > 1.1, 'nous respectons votre puissance', R(score(autre), score(ile)) < 0.7, 'nous méprisons votre faiblesse'],
    batisseuse: [paisible, 'vous êtes une île paisible', souvenir(m, ile.id, autre.id, 'pollution') > 2 || souvenir(m, ile.id, autre.id, 'embargo') > 1, 'vous salissez nos côtes et notre commerce'],
    marchand: [R(autre.tresor, ile.tresor) > 1.1, 'nous admirons votre richesse', embargo(m, ile.id, autre.id) || souvenir(m, ile.id, autre.id, 'embargo') + souvenir(m, ile.id, autre.id, 'rupture') > 1, 'vous nous coupez le commerce'],
    savante: [autre.techs.length >= 2 && R(autre.techs.length, ile.techs.length) > 1.1, 'nous admirons votre science', autre.dirigeant?.cle === 'conquerant', 'nous nous méfions des conquérants'],
    pionnier: [R(autre.quartiers.length, ile.quartiers.length) < 0.9, 'votre île reste modeste', R(autre.quartiers.length, ile.quartiers.length) > 1.2, 'votre île prend trop de place'],
    gardien: [paisible, 'vous êtes une île paisible', embargoPar(autre.id) || ag > 0.6, 'vous êtes trop agressifs'],
  }[k] || [];
  return t[2] ? { attitude: -1, texte: t[3] } : t[0] ? { attitude: 1, texte: t[1] } : { attitude: 0, texte: '' };
}
/** L'attitude de `ile` envers `autre` pour les prix du Négociant : +1 aimé, −1 détesté, 0. */
export const attitude = (m, ile, autre) => agenda(m, ile, autre).attitude;
export const allies = (m, a, b) => !!m.alliances?.includes(cle(a, b));
/** Les alliés de l'île id. */
const alliesDe = (m, id) => (m.alliances || []).map(k => k.split('|').map(Number)).filter(l => l.includes(id)).map(l => (l[0] === id ? l[1] : l[0]));
/** Une alliance de `cible` refuse l'embargo de `par` : un allié de la cible avec qui `par` n'est pas brouillé (relation ≥ −50). */
export const veto = (m, par, cible) => alliesDe(m, cible).find(x => x !== par && relation(m, par, x) >= -50);

/** Il me dépasse au classement (l'île juste devant moi) et je suis rival (agressivité > 0,5). */
const devant = (m) => { const c = classement(m), d = {}; c.forEach((x, k) => { if (k) d[x.id] = c[k - 1].id; }); return d; };

/** Ce que l'île pense de `autre` (onglet Commerce) : { dirigeant, agenda, attitude, relation, raisons: [2 phrases] }. Ne modifie rien. */
export function humeur(m, ile, autre) {
  const D = ile.ia ? DIRIGEANTS[dirigeantDe(m, ile).cle] : null, a = agenda(m, ile, autre), rel = Math.round(relation(m, ile.id, autre.id));
  const r = [];
  for (const f in FAITS) { const x = souvenir(m, ile.id, autre.id, f); if (x >= 1) r.push([Math.sign(FAITS[f].d ?? -1) * x, FAITS[f].texte]); }
  if (a.attitude) r.push([a.attitude * 4, a.texte]);
  if (embargo(m, ile.id, autre.id)) r.push([-15, 'un embargo nous sépare']);
  if (allies(m, ile.id, autre.id)) r.push([10, 'nous sommes alliés']);
  const n = m.contrats.filter(c => cle(c.de, c.vers) === cle(ile.id, autre.id)).length + (m.ferries.includes(cle(ile.id, autre.id)) ? 1 : 0);
  if (n) r.push([2 * n, 'nos échanges nous rapprochent']);
  if (ile.ia && genes(m, ile).agressivite > 0.5 && devant(m)[ile.id] === autre.id) r.push([-4, 'vous nous dépassez au classement']);
  r.sort((x, y) => Math.abs(y[0]) - Math.abs(x[0]));
  r.push([0, rel > 20 ? 'nos relations sont bonnes' : rel < -20 ? 'nos relations sont mauvaises' : 'nous vous connaissons encore peu'], [0, 'nous vous observons']); // (de quoi toujours en avoir 2)
  return { dirigeant: D?.nom || '', agenda: D ? `Aime ${D.aime}, déteste ${D.deteste}` : '', attitude: a.attitude, relation: rel, raisons: [...new Set(r.map(x => x[1]))].slice(0, 2) };
}

/** Décrète l'embargo de `par` contre `cible` (rompt contrats et ferry) ; '' ou la raison du refus. */
export function decreter(m, par, cible) {
  const k = cle(par.id, cible.id), v = veto(m, par.id, cible.id);
  if (v != null) { noter(m, `${par.nom} renonce à un embargo contre ${cible.nom} : son alliée ${nom(m, v)} s'y oppose`, 'info', [par.id, cible.id].includes(m.joueur) ? m.joueur : -1); return 'alliance'; }
  const mois = dirigeantDe(m, par).cle === 'conquerant' ? 9 : 6;
  m.embargos[k] = mois;
  m.contrats = m.contrats.filter(c => cle(c.de, c.vers) !== k);
  const ligne = m.ferries.includes(k); m.ferries = m.ferries.filter(x => x !== k);
  fait(m, cible.id, par.id, 'embargo');
  if (cible.id === m.joueur) noter(m, `${par.nom} décrète un embargo contre vous pour ${mois} mois : vos contrats avec elle sont rompus${ligne ? ', la ligne de ferry fermée' : ''}`, 'mal');
  else noter(m, `${par.nom} décrète un embargo contre ${cible.nom} pour ${mois} mois`, 'info', -1);
  calculer(m, par); calculer(m, cible);
  return '';
}

/** Une île touchée par une catastrophe demande-t-elle de l'aide ? (Gestion de crise si présente ; sinon : touchée ce mois, sauf un Conquérant.) */
const demande = (m, ile) => { const r = Cr.demandeAide?.(m, ile); return r !== undefined ? r : m.evenements?.some(e => e.ile === ile.id && CATASTROPHES.includes(e.type)) && dirigeantDe(m, ile).cle !== 'conquerant'; };

/** Le mois du Diplomate (après le Négociant). */
export function relations(m) {
  m.memoire ||= {}; m.alliances ||= [];
  const I = m.iles, dip = (i) => i.quartiers.some(q => q.type === 'diplomatique' && q.etat === 'actif'), dev = devant(m);
  // la mémoire s'efface : demi-vie = durée du fait × (0,5 + prudence de celle qui se souvient)
  for (const k in m.memoire) {
    const [de, , f] = k.split('>'), ile = I[de], p = ile.ia ? genes(m, ile).prudence : 0.5;
    m.memoire[k] *= 0.5 ** (1 / (FAITS[f].duree * (0.5 + p)));
    if (m.memoire[k] < 0.5) delete m.memoire[k];
  }
  // la fin des embargos, et la réconciliation (les deux ont besoin l'une de l'autre : un contrat de paix, relation remise à −10)
  for (const k of Object.keys(m.embargos)) {
    if (!(m.embargos[k] > 0) || --m.embargos[k] > 0) continue;
    const [a, b] = k.split('|').map(Number);
    noter(m, a === m.joueur || b === m.joueur ? `Fin de l’embargo de ${nom(m, a === m.joueur ? b : a)}` : `Fin de l’embargo entre ${nom(m, a)} et ${nom(m, b)}`, 'info', [a, b].includes(m.joueur) ? m.joueur : -1);
    if (!I[a].ia || !I[b].ia) continue;
    const besoin = Object.keys(RES).map(r => [r, I[a].bilan[r]?.solde ?? 0, I[b].bilan[r]?.solde ?? 0]).find(([r, x, y]) => (x > 5 && y < -5) || (y > 5 && x < -5));
    if (!besoin) continue;
    const [r, x] = besoin, de = x > 5 ? a : b, vers = de === a ? b : a, tr = transport(m, de, vers, r);
    if (tr.raison || tr.cout > I[vers].tresor * 0.2) continue;
    signer(m, { de, vers, res: r, qte: Math.max(1, Math.round(Math.min(Math.abs(I[de].bilan[r].solde), Math.abs(I[vers].bilan[r].solde)))), prix: prix(m, r), mois: 12 }, vers);
    m.rel[k] = Math.max(m.rel[k] ?? 0, -10);
    noter(m, `Contrat de paix entre ${nom(m, a)} et ${nom(m, b)} : ${RES[r].icone}`, 'info', -1);
  }
  // chaque paire : usure, échanges, quartier diplomatique, agenda, rivalité
  for (const a of I) for (const b of I) {
    if (a.id >= b.id) continue;
    const k = cle(a.id, b.id); m.rel[k] = (m.rel[k] ?? 0) * 0.98;
    if (m.contrats.some(c => cle(c.de, c.vers) === k) || m.ferries.includes(k)) modRel(m, a.id, b.id, 1);
    if (dip(a) || dip(b)) modRel(m, a.id, b.id, 1);
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!x.ia) continue;
      const t = attitude(m, x, y); if (t) modRel(m, a.id, b.id, t > 0 ? 1 : -rancune(m, x));
      if (dev[x.id] === y.id && genes(m, x).agressivite > 0.5) modRel(m, a.id, b.id, -1.5 * rancune(m, x));
    }
  }
  // les embargos : relation < −50, chance 0,05 + 0,15 × agressivité ; le Marchand s'abstient au-delà de 3 contrats avec cette île
  for (const a of I) for (const b of I) {
    if (!a.ia || a === b || embargo(m, a.id, b.id) || relation(m, a.id, b.id) >= -50) continue;
    const k = cle(a.id, b.id);
    if (dirigeantDe(m, a).cle === 'marchand' && m.contrats.filter(c => cle(c.de, c.vers) === k).length > 3) continue;
    if (alea(m) < 0.05 + 0.15 * genes(m, a).agressivite) decreter(m, a, b);
  }
  // l'aide après une catastrophe : une île amie (relation > 30) et riche offre l'eau ou l'électricité à prix coûtant pendant 6 mois
  for (const v of I) {
    const d = v.ia && demande(m, v), res = d?.res; if (!RES[res]) continue;
    const h = I.filter(x => x.ia && x !== v && nContrats(m, x.id) < maxContrats(m, x) && relation(m, x.id, v.id) > 30 && x.tresor > 20000 && (x.bilan[res]?.solde ?? 0) > 2 && !transport(m, x.id, v.id, res).raison && transport(m, x.id, v.id, res).cout < x.tresor * 0.1)
      .sort((x, y) => relation(m, y.id, v.id) - relation(m, x.id, v.id))[0];
    if (!h || nContrats(m, v.id) >= maxContrats(m, v) || m.contrats.some(c => c.de === h.id && c.vers === v.id && c.res === res) || alea(m) >= 0.3 + 0.4 * genes(m, h).prudence) continue;
    signer(m, { de: h.id, vers: v.id, res, qte: Math.max(1, Math.round(Math.min(h.bilan[res].solde, 10))), prix: prix(m, res), mois: 6 }, h.id);
    fait(m, v.id, h.id, 'aide');
    noter(m, `${h.nom} aide ${v.nom} après la catastrophe : ${RES[res].icone} à prix coûtant pendant 6 mois`, 'info', -1);
  }
  // les alliances commerciales : naissent au-dessus de 60, finissent sous 50 ou par un embargo
  for (const a of I) for (const b of I) {
    if (a.id >= b.id) continue;
    const k = cle(a.id, b.id), r = relation(m, a.id, b.id), ok = m.alliances.includes(k), moi = [a.id, b.id].includes(m.joueur);
    const txt = (debut) => moi ? `${nom(m, a.id === m.joueur ? b.id : a.id)} ${debut ? 'devient votre alliée commerciale (−10 % entre vous)' : 'n’est plus votre alliée commerciale'}` : `${debut ? 'Alliance commerciale' : 'Fin de l’alliance commerciale'} entre ${a.nom} et ${b.nom}`;
    if (!ok && r > 60 && !embargo(m, a.id, b.id)) { m.alliances.push(k); noter(m, txt(true), 'bon', moi ? m.joueur : -1); }
    else if (ok && (r < 50 || embargo(m, a.id, b.id))) { m.alliances = m.alliances.filter(x => x !== k); noter(m, txt(false), 'info', moi ? m.joueur : -1); }
  }
}

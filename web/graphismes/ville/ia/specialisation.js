// Spécialisations, recherche et brevets (spécification des IA, § 4) : le profil de l'île dit QUOI produire, les gènes du dirigeant COMMENT.
import { degres } from '../climat.js';
import { TECHS, TYPES, RES } from '../donnees.js';
import { specialitesDe, specialite } from '../specialites.js';
import * as Env from '../environnement.js';
import * as Mil from '../militaire.js';
import * as St from './stratege.js';
import { alea, slots, port, choixSpecialites, specialiser, despecialiser, techsDispo, relation, embargo, transport, prixIA, signer, noter } from '../simulation.js';
import { genes, dirigeantDe, bruit, peutDepenser, priorites, penser } from './dirigeants.js';

const borne = (x) => Math.max(0, Math.min(1, x));
const fort = (v) => Math.max(0, v?.[0] || 0); // (intensité d'un voisinage ; négative : un bienfait, pas un inconvénient)
const specialitesDeProfil = (p) => Object.keys(TYPES).flatMap(b => specialitesDe(b)).filter(s => (s.profils || []).includes(p));
/** Un logement au niveau 2 bloqué faute d'école. */
const sansEcole = (q) => q.type === 'residentiel' && q.niveau === 2 && q._eq && !q._eq.ecole;

/** Ce que la spécialité apporte à chaque gène (0 à 1) : recherche, prix/tourisme, production/impôts, sécurité/santé. */
function apports(s) {
  const e = s.effets || {}, b = s.bonus || {}, v = s.voisinage || {};
  const prod = Object.entries(e.prod || {}).reduce((t, [r, x]) => t + x * RES[r].prix, 0);
  return {
    science: borne((e.recherche || 0) / 4 + (e.prod?.brevets || 0) / 3 + 10 * (b.recherche || 0)),
    commerce: borne((e.attrait || 0) / 20 + (e.hotel || 0) / 2000 + 10 * ((b.commerce || 0) + (b.tourisme || 0))),
    economie: borne((e.impots || 0) + 10 * ((b.production || 0) + (b.impots || 0)) + prod / 600 + (e.emplois || 0) / 1500 + Math.max(0, (s.mult?.prod || 1) - 1)),
    prudence: borne((fort(v.securite) + fort(v.sante)) / 3 + 10 * (b.sante || 0) + (s.id === 'digue' ? 0.5 : 0)),
  };
}
/** La note d'une spécialité pour le quartier q : profil + gènes + besoin − inconvénients − coût / trésor. */
export function noteSpecialite(m, ile, q, s) {
  const G = genes(m, ile), A = apports(s), e = s.effets || {}, v = s.voisinage || {};
  const profil = (s.profils || []).includes(ile.profil) ? 1 : 0;
  const gen = G.science * A.science + G.commerce * A.commerce + G.economie * A.economie + G.prudence * A.prudence;
  const besoin = (s.id === 'ecole' && sansEcole(q)) || Object.keys(e.prod || {}).some(r => (ile.ratio?.[r] ?? 2) < 1) || (e.transport > 0 && (ile._t?.congestion || 0) > 1) ? 1 : 0;
  const co2 = Env.propre(s) ? 0 : 0.5; // (le CO₂ compte aussi : c'est lui qui rend l'île « mal vue »)
  const gene = ((fort(v.pollution) + fort(v.bruit) + fort(v.risque)) / 3 + co2) * (0.3 + G.prudence) * (ile.malVue || degres(m) >= 2 ? 2 : 1);
  const manque = Object.entries(e.besoin || {}).some(([r, x]) => (ile.bilan?.[r]?.solde ?? 0) < x) ? 0.5 : 0; // (sans ses intrants, elle tournerait bridée)
  return profil + gen + besoin - gene - manque - s.cout / Math.max(1000, ile.tresor);
}

/** Les spécialités possibles pour le quartier q, notées et triées : [{ s, note, refus }] (refus : la réserve passerait sous le seuil). */
export function choixSpecialite(m, ile, q) {
  const bannis = ile.specIA?.bannis || {};
  const l = choixSpecialites(m, ile, q.c).filter(x => (!x.raison || x.raison.startsWith('Pas assez')) && !(bannis[`${q.c}~${x.s.id}`] > m.mois) && (x.s.id !== 'ecole' || !q._eq?.ecole))
    .map(x => ({ s: x.s, note: bruit(m, noteSpecialite(m, ile, q, x.s)), refus: !peutDepenser(m, ile, x.s.cout, -(x.s.entretien || 0)) }))
    .sort((a, b) => b.note - a.note);
  // règles gardées : une école d'abord pour un logement bloqué ; la zone énergétique qui produit le plus quand l'électricité manque (du propre si l'île est mal vue)
  const ecole = sansEcole(q) && l.find(x => x.s.id === 'ecole');
  const elec = q.type === 'energie' && (ile.ratio?.elec ?? 2) < 1 && [...l].sort((a, b) => (ile.malVue || degres(m) >= 2 ? Env.propre(b.s) - Env.propre(a.s) : 0) || (b.s.effets?.prod?.elec || 0) - (a.s.effets?.prod?.elec || 0))[0];
  const d = ecole || elec; if (d) { l.splice(l.indexOf(d), 1); l.unshift({ ...d, note: Math.max(d.note, 1) }); }
  return l;
}

/** Remplit les emplacements libres (une spécialité par mois au plus) ; false : l'île s'arrête là ce mois-ci. */
export function specialisations(m, ile) {
  changerDAvis(m, ile);
  vendreBrevets(m, ile);
  // un logement bloqué au niveau 2, sans école à portée ni emplacement libre : sa spécialité laisse la place à une école
  const plein = ile.quartiers.find(q => q.etat === 'actif' && sansEcole(q) && q.specs.length && !q.specs.includes('ecole'));
  if (plein && peutDepenser(m, ile, specialite('residentiel', 'ecole').cout)) {
    const ancienne = plein.specs[0]; despecialiser(m, ile, plein.c, ancienne);
    if (!specialiser(m, ile, plein.c, 'ecole')) { penser(m, ile, 'specialites', `Une école remplace « ${specialite(plein.type, ancienne)?.nom} » : ce quartier pourra grandir`); return false; }
  }
  for (const q of ile.quartiers) {
    if (q.etat !== 'actif' || q.specs.length >= slots(q)) continue;
    const b = choixSpecialite(m, ile, q)[0]; if (!b || b.note <= 0) continue;
    if (b.refus) { penser(m, ile, 'specialites', `« ${b.s.nom} » attendra : ${b.s.cout} € feraient passer le trésor sous la réserve`, true); continue; } // (épargne : pas de choix moins bon à la place)
    if (!specialiser(m, ile, q.c, b.s.id)) { penser(m, ile, 'specialites', `${TYPES[q.type].nom} : « ${b.s.nom} »`); return false; }
  }
  return true;
}

/** Ce que rapporte par mois une spécialité qui ne fait que produire : la part utile au prix plein, le surplus au marché libre.
 *  shortcut: les autres (logements, attrait, recherche, bonus…) ne sont jamais jugées perdantes, faute d'une valeur simple ; à affiner. */
function rapport(ile, s) {
  const e = s.effets || {};
  if (!e.prod || e.logement || e.attrait || e.recherche || e.transport || e.hotel || e.loisir || s.bonus || s.mult) return Infinity;
  const vente = port(ile) ? 0.4 : 0.15, intrants = Object.entries(e.besoin || {}).every(([r, x]) => (ile.bilan?.[r]?.solde ?? 0) >= 0) ? 1 : 0.5;
  return intrants * Object.entries(e.prod).reduce((t, [r, x]) => {
    const surplus = Math.min(x, Math.max(0, ile.bilan?.[r]?.solde ?? 0)); // (ce qui resterait en trop sans elle)
    return t + (x - surplus) * RES[r].prix + surplus * (RES[r].produit ? RES[r].prix * vente : 0);
  }, 0);
}
/** Changer d'avis : une spécialité qui coûte plus qu'elle ne rapporte pendant 12 mois est retirée (une par an au plus, jamais pour un Gardien).
 *  Mémoire sauvegardée : ile.specIA = { pertes: { 'case~id': mois perdants }, retrait: mois du dernier retrait, bannis: { 'case~id': jusqu'au mois } }. */
function changerDAvis(m, ile) {
  if (dirigeantDe(m, ile).cle === 'gardien') return;
  const mem = (ile.specIA ||= { pertes: {}, retrait: -99, bannis: {} }), pertes = {};
  for (const q of ile.quartiers) if (q.etat === 'actif') for (const id of q.specs.slice(0, slots(q))) {
    const s = specialite(q.type, id), k = `${q.c}~${id}`;
    if (s && rapport(ile, s) < (s.entretien || 0)) pertes[k] = (mem.pertes[k] || 0) + 1;
  }
  mem.pertes = pertes; // (les autres repartent de zéro)
  if (m.mois - mem.retrait < 12) return;
  const k = Object.keys(pertes).find(x => pertes[x] >= 12); if (!k) return;
  const [c, id] = k.split('~'), q = ile.quartiers.find(x => x.c === +c);
  if (despecialiser(m, ile, +c, id)) return;
  mem.retrait = m.mois; mem.bannis[k] = m.mois + 36; delete pertes[k];
  for (const x in mem.bannis) if (mem.bannis[x] <= m.mois) delete mem.bannis[x];
  penser(m, ile, 'specialites', `« ${specialite(q.type, id)?.nom} » retirée : elle coûte plus qu'elle ne rapporte depuis un an`);
}

// ── La recherche ─────────────────────────────────────────────
const LOINTAINES = ['fusion', 'astronomie'];
/** Le goût de chaque gène pour une technologie (× 0,5) : ceux de la spécification (économie, prudence), étendus à la science (spécialités
 *  de pointe), au commerce (tourisme), à l'expansion (nourrir une île qui s'étale) et au bonheur ((prudence + économie) / 2). */
const AFFINITES = { automatisation: ['economie'], mecanisation: ['economie'], agriverticale: ['expansion'], medecine: ['prudence'], energie_av: ['prudence'],
  informatique: ['science'], luxe: ['commerce'], astronomie: ['commerce'], ecologie: ['bonheur'], agronomie: ['bonheur'] };
const mene = (id, but) => id === but || (TECHS.find(t => t.id === but)?.requiert || []).some(r => mene(id, r));
/** La note d'une technologie : profil, technologie lointaine, automatisation/mécanisation, médecine/énergies avancées, − coût / 300, course aux technologies. */
export function noteTech(m, ile, T) {
  const G = genes(m, ile);
  let n = specialitesDeProfil(ile.profil).some(s => s.tech === T.id) ? 1 : 0;
  if (ile.quartiers.some(q => TYPES[q.type].niveaux?.some(N => N?.tech === T.id))) n += 0.5; // (fait grandir des quartiers déjà là : les champs avec la mécanisation)
  if (LOINTAINES.some(b => mene(T.id, b))) n += 0.5 * G.science;
  for (const g of AFFINITES[T.id] || []) n += 0.5 * (g === 'bonheur' ? (G.prudence + G.economie) / 2 : G[g]);
  if (m.iles.some(i => i !== ile && i.techs.includes(T.id))) n += 0.5 * (0.5 + Math.max(G.science, G.agressivite)); // (course : surtout la Savante et le Conquérant)
  return n - T.cout / 300;
}
/** La recherche de l'île IA (id de technologie, ou null). */
export function choixTechIA(m, ile) {
  const d = techsDispo(ile); if (!d.length) return null;
  if (ile.armee) { // militaire : la branche militaire selon le poids de la priorité « militaire » face à la science
    const P = priorites(m, ile), v = d.find(t => t.id === (ile.etatMajor?.besoin || (genes(m, ile).agressivite >= 0.6 ? 'marine' : ''))); // (ce qui manque à l'état-major ; le Conquérant, la marine d'abord : sa voie la plus courte vers une frappe au-delà de la mer)
    if (v) { penser(m, ile, 'recherche', `Recherche militaire : « ${v.nom} » (pour recruter)`); return v.id; }
    if (alea(m) < P.militaire / (P.militaire + P.science)) { const t = Mil.techIA(m, ile, d, () => alea(m)); if (t) { penser(m, ile, 'recherche', `Recherche militaire : « ${TECHS.find(x => x.id === t)?.nom} »`); return t; } }
  }
  const civiles = d.filter(T => !T.militaire); if (!civiles.length) return d.sort((a, b) => a.cout - b.cout)[0].id;
  const T = civiles.map(T => ({ T, n: bruit(m, noteTech(m, ile, T)) })).sort((a, b) => b.n - a.n)[0].T;
  penser(m, ile, 'recherche', `Recherche : « ${T.nom} »`);
  return T.id;
}

// ── Les brevets ──────────────────────────────────────────────
/** Une Savante ou un Marchand à court d'argent (< 10 000 €) vend ses brevets à une île amie (relation > 20) qui en manque ;
 *  jamais à une île détestée (agenda du Stratège, ou relation < −50 : la règle du Conquérant vaut pour tous). Un contrat de brevets à la fois. */
function vendreBrevets(m, ile) {
  const cle = dirigeantDe(m, ile).cle, surplus = ile.bilan?.brevets?.solde ?? 0;
  if (!['savante', 'marchand'].includes(cle) || ile.tresor >= 10000 || surplus < 1 || m.contrats.some(c => c.de === ile.id && c.res === 'brevets')) return;
  const deteste = (a) => { const x = St.agenda?.(m, ile, a); return x === 'deteste' || x?.deteste || x < 0 || relation(m, ile.id, a.id) < -50; };
  const a = m.iles.filter(a => a !== ile && a.ia && relation(m, ile.id, a.id) > 20 && !embargo(m, ile.id, a.id) && (a.bilan?.brevets?.solde ?? 0) < 0 && !transport(m, ile.id, a.id, 'brevets').raison && !deteste(a))
    .sort((x, y) => relation(m, ile.id, y.id) - relation(m, ile.id, x.id))[0];
  if (!a) return;
  const qte = Math.min(surplus, -a.bilan.brevets.solde), prix = prixIA(m, ile, a, 'brevets').vend;
  if (a.tresor < qte * prix * 3) return penser(m, ile, 'specialites', `${a.nom} n'a pas les moyens de nos brevets`, true);
  const k = signer(m, { de: ile.id, vers: a.id, res: 'brevets', qte, prix, mois: 12 }, ile.id);
  noter(m, `Contrat : ${ile.nom} vend ${k.qte} ${RES.brevets.icone} par mois à ${a.nom}`, 'info', -1);
  penser(m, ile, 'specialites', `Brevets vendus à ${a.nom} : ${k.qte} par mois à ${k.prix} € (trésor bas)`);
}

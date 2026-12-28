// ─────────────────────────────────────────────────────────────
//  Les grands événements de l'archipel, sans rendu : tous les 8 ans, les Jeux ou l'Exposition universelle, en alternance.
//  m.grand = { type, phase, fin (mois où la phase s'achève), debut, candidats: [îles], hote, pret } ; m.palmares : les passés [{ type, mois, ile, pret }].
//  Candidatures (6 mois) → vote des îles → préparation (24 mois, trois exigences) → la fête (3 mois, dès juin) → bilan.
//  Prêt : touristes doublés, recettes, prestige (ile.renom, +15 % d'attrait 4 ans). Pas prêt : fête ratée, réputation en baisse (−15 %, 2 ans).
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { alea, clamp, ameliorer, construire, coutAmelioration, modRel, noter, raisonTech, relation } from './simulation.js';
import { verrou } from './stades.js';
import { dirigeantDe, penser } from './ia/dirigeants.js';
import { caseIA } from './ia/urbaniste.js';

export const GRAND = { premier: 35, cycle: 96, candidatures: 6, preparation: 24, fete: 3, cout: 3000, aide: 8000, lits: 4000 }; // (premières candidatures : décembre 2032 ; la fête : juin 2035)
export const GRANDS = {
  jeux: { icone: '🏟️', nom: 'les Jeux', Nom: 'Les Jeux', de: 'des Jeux', site: 'divertissement', appetit: { marchand: 0.8, conquerant: 0.8, batisseuse: 0.5, pionnier: 0.6, savante: 0.1, gardien: 0.2 } },
  expo: { icone: '🎡', nom: 'l’Exposition universelle', Nom: 'L’Exposition universelle', de: 'de l’Exposition universelle', site: 'campus', appetit: { marchand: 0.7, conquerant: 0.3, batisseuse: 0.7, pionnier: 0.4, savante: 0.9, gardien: 0.3 } },
};
const actifs = (ile, type) => ile.quartiers.filter(q => q.type === type && q.etat === 'actif');

/** Le dossier de l'île, noté sur 100 : cinq critères sur 20. */
export function dossier(m, ile) {
  const t = ile._t, part = (x) => Math.round(20 * clamp(x, 0, 1)), autres = m.iles.filter(i => i !== ile);
  const criteres = { 'Loisirs': part(t.loisir * 4000 / Math.max(ile.pop, 2000) / 8), 'Transports': part((1.3 - t.congestion) / 0.5), 'Hôtels': part(t.hotel / GRAND.lits), 'Bonheur': part((ile.bonheur - 30) / 45),
    'Relations': part((autres.reduce((s, i) => s + relation(m, ile.id, i.id), 0) / autres.length + 30) / 80) };
  return { note: Object.values(criteres).reduce((a, b) => a + b, 0), criteres };
}
/** Ce que l'hôte doit avoir le jour de l'ouverture : [{ cle, nom, etat, ok }]. */
export function exigences(ile, type) {
  const T = GRANDS[type], t = ile._t, niv = Math.max(0, ...actifs(ile, T.site).map(q => q.niveau)), f = (n) => Math.round(n).toLocaleString('fr-FR');
  return [
    { cle: T.site, nom: `${TYPES[T.site].nom} au niveau 2${type === 'jeux' ? ' (le stade)' : ' (les pavillons du savoir)'}`, etat: niv ? `niveau ${niv}` : 'aucun en service', ok: niv >= 2 },
    { cle: 'tourisme', nom: `${f(GRAND.lits)} lits d’hôtel (stations balnéaires)`, etat: `${f(t.hotel)} lits`, ok: t.hotel >= GRAND.lits },
    { cle: 'transports', nom: 'Des routes qui roulent (100 % de charge au plus)', etat: `${Math.round(t.congestion * 100)} %`, ok: t.congestion <= 1 },
  ];
}
/** Dépose la candidature de l'île ; '' ou la raison du refus. */
export function candidater(m, ile) {
  const G = m.grand;
  if (G?.phase !== 'candidatures') return 'Pas de candidature ouverte en ce moment';
  if (G.candidats.includes(ile.id)) return 'Votre candidature est déjà déposée';
  if (ile.tresor < GRAND.cout) return 'Pas assez d’argent';
  ile.tresor -= GRAND.cout; G.candidats.push(ile.id); return '';
}

/** Le mois du grand événement (avant le calcul des touristes). Son propre hasard : le reste de la partie n'en est pas décalé. */
export function mois(m) {
  const A = () => alea(m.aleaGrand ??= { alea: m.alea }), G = m.grand;
  if (!G) { if (m.mois >= GRAND.premier && (m.mois - GRAND.premier) % GRAND.cycle === 0) ouvrir(m, A); return; }
  const T = GRANDS[G.type], hote = m.iles[G.hote], fini = m.mois >= G.fin;
  if (G.phase === 'candidatures') { if (fini) voter(m, A); return; }
  if (G.phase === 'preparation') {
    if (!fini) { if (hote.ia) preparerIA(m, hote, G.type); return; }
    const manque = exigences(hote, G.type).filter(e => !e.ok); Object.assign(G, { phase: 'fete', debut: m.mois, fin: m.mois + GRAND.fete, pret: !manque.length });
    noter(m, manque.length ? `Ouverture ratée ${T.de} à ${hote.nom} : il manque ${manque.map(e => e.nom.replace(/ \(.*/, '').toLowerCase()).join(', ')}` : `${T.icone} Que la fête commence : ${hote.nom} accueille ${T.nom} pendant ${GRAND.fete} mois !`, manque.length && hote.id === m.joueur ? 'mal' : hote.id === m.joueur ? 'bon' : 'info');
  } else if (fini) return bilan(m, hote);
  hote.evts[G.pret ? G.type : 'fiasco'] = 1; // (l'opinion : politique.js)
  if (G.pret) { const x = Math.round(5000 + hote.pop * 0.15); hote.tresor += x; hote.finances.grand = x; }
}
function ouvrir(m, A) {
  const type = Math.round((m.mois - GRAND.premier) / GRAND.cycle) % 2 ? 'expo' : 'jeux', T = GRANDS[type];
  m.grand = { type, phase: 'candidatures', fin: m.mois + GRAND.candidatures, candidats: [] };
  for (const i of m.iles) { const envie = T.appetit[i.ia && dirigeantDe(m, i).cle] || 0; if (A() < envie && i.pop >= 3000 && i.tresor > 1.5 * GRAND.cout && !candidater(m, i)) penser(m, i, 'stratege', `Candidate pour accueillir ${T.nom}`); }
  const noms = m.grand.candidats.map(id => m.iles[id].nom);
  noter(m, `${T.icone} Qui accueillera ${T.nom} ? ${noms.length ? `Déjà candidates : ${noms.join(', ')}.` : 'Personne encore.'} Vote dans ${GRAND.candidatures} mois${m.joueur == null ? '' : ' (candidature libre : onglet Archipel)'}`);
}
/** Chaque île de l'IA vote pour une autre qu'elle : le dossier, l'amitié, un peu d'humeur. */
function voter(m, A) {
  const G = m.grand, T = GRANDS[G.type], voix = Object.fromEntries(G.candidats.map(id => [id, 0])), note = Object.fromEntries(G.candidats.map(id => [id, dossier(m, m.iles[id]).note]));
  if (!G.candidats.length) { delete m.grand; return noter(m, `Aucune candidature : l’archipel se passera ${T.de} cette fois`); }
  for (const i of m.iles) if (i.ia) { const l = G.candidats.filter(id => id !== i.id).map(id => [id, note[id] + relation(m, i.id, id) * 0.4 + A() * 20]).sort((a, b) => b[1] - a[1]); if (l[0]) voix[l[0][0]]++; }
  const rang = [...G.candidats].sort((a, b) => voix[b] - voix[a] || note[b] - note[a]), hote = m.iles[rang[0]], moi = hote.id === m.joueur;
  Object.assign(G, { phase: 'preparation', fin: m.mois + GRAND.preparation, hote: hote.id, voix }); hote.tresor += GRAND.aide;
  noter(m, `${T.icone} ${moi ? 'Vous êtes choisis' : `${hote.nom} est choisie`} pour accueillir ${T.nom} (${voix[hote.id]} voix, dossier ${note[hote.id]} / 100). Ouverture dans 2 ans ; l’archipel verse ${GRAND.aide.toLocaleString('fr-FR')} € pour les travaux`, moi ? 'bon' : 'info');
  if (!moi && G.candidats.includes(m.joueur)) noter(m, `Votre dossier : ${note[m.joueur]} / 100, ${voix[m.joueur]} voix. Ce sera pour une autre fois`);
}
function bilan(m, hote) {
  const G = m.grand, T = GRANDS[G.type], moi = hote.id === m.joueur, x = G.pret ? 1 : -1;
  hote.renom = { x: 0.15 * x, fin: m.mois + (G.pret ? 48 : 24) }; for (const i of m.iles) if (i !== hote) modRel(m, hote.id, i.id, 6 * x);
  (m.palmares ??= []).push({ type: G.type, mois: G.debut, ile: hote.id, pret: G.pret }); delete m.grand;
  noter(m, G.pret ? `${T.icone} Clôture ${T.de} : un triomphe pour ${hote.nom}. Prestige : tourisme +15 % pendant 4 ans, relations +6 avec toutes les îles` : `Clôture ${T.de} : ${hote.nom} n’était pas prête. Réputation : tourisme −15 % pendant 2 ans, relations −6`, moi ? (G.pret ? 'bon' : 'mal') : 'info');
}
/** Les touristes suivent la fête et la réputation : multiplie l'attrait de chaque île (tourisme de simulation.js). */
export function elan(m, attraits) {
  for (const i of m.iles) attraits[i.id] *= (m.grand?.phase === 'fete' && m.grand.hote === i.id ? (m.grand.pret ? 2.4 : 1.2) : 1) * (i.renom?.fin > m.mois ? 1 + i.renom.x : 1); // (2,4 à la puissance 0,8 : deux fois plus de touristes)
}
/** L'IA hôte : un chantier à la fois pour la première exigence qui manque, dès qu'elle peut le payer. */
function preparerIA(m, ile, type) {
  for (const { cle, ok } of exigences(ile, type)) {
    if (ok || verrou(ile, cle) || ile.quartiers.some(q => q.type === cle && q.etat === 'chantier')) continue;
    const q = actifs(ile, cle).filter(q => q.niveau < 3 && !raisonTech(q, ile)).sort((a, b) => a.niveau - b.niveau)[0], cout = q ? coutAmelioration(q) : TYPES[cle].cout;
    if (ile.tresor < cout + 1000) return; // (elle épargne : pas de chantier moins utile à la place)
    const c = q ? q.c : caseIA(m, ile, cle); if (c == null) continue;
    if (!(q ? ameliorer(m, ile, c) : construire(m, ile, cle, c))) { penser(m, ile, 'batisseur', `Pour ${GRANDS[type].nom} : ${TYPES[cle].nom.toLowerCase()}${q ? ` au niveau ${q.niveau}` : ''}`); return; }
  }
}

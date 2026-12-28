// ─────────────────────────────────────────────────────────────
//  Les maires de quartier, sans rendu. Entièrement facultatif : rien par défaut, le joueur confie un quartier depuis sa fiche et le reprend quand il
//  veut. q.maire = { cle, max (€ par mois), reste (l'enveloppe non dépensée, gardée 12 mois au plus) }. Un maire relève les ruines, répare, rénove, choisit
//  les spécialités (les notes des IA, avec les goûts de son caractère) et améliore : un chantier par mois au plus, jamais au-delà de son enveloppe,
//  jamais en laissant moins de RESERVE au trésor. Tout est dit au journal.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { specialitesDe } from './specialites.js';
import * as Env from './environnement.js';
import { ameliorer, choixSpecialites, coutAmelioration, noter, raisonNiveau3, raisonTech, reconstruire, renover, reparer, slots, specialiser, usure, coutRenovation } from './simulation.js';
import { coutReparation } from './gestion.js';
import { noteSpecialite } from './ia/specialisation.js';
import { polluant } from './ia/urbaniste.js';

export const RESERVE = 3000, ENVELOPPE = { min: 250, max: 5000, pas: 250, depart: 1000 };
/** style : le dirigeant d'IA dont le maire partage les goûts (dirigeants.js). */
export const MAIRES = {
  ecologiste: { icone: '🌱', nom: 'Écologiste', style: 'gardien', desc: 'Du propre et de la nature ; n’agrandit jamais ce qui pollue' },
  batisseur: { icone: '🏗️', nom: 'Bâtisseur', style: 'batisseuse', desc: 'Améliore d’abord, spécialise ensuite' },
  commercant: { icone: '💰', nom: 'Commerçant', style: 'marchand', desc: 'Ce qui rapporte : commerce et touristes' },
  savant: { icone: '🔬', nom: 'Savant', style: 'savante', desc: 'Écoles, recherche et brevets' },
};
const quartier = (ile, c) => ile.quartiers.find(q => q.c === c);
/** Un maire aurait-il quelque chose à faire ici ? (pas au centre-ville, ni dans une base) */
export const confiable = (q) => q.type !== 'centre' && !TYPES[q.type].merveille && !TYPES[q.type].militaire && (!TYPES[q.type].croit || specialitesDe(q.type).length > 0);

export function nommer(ile, c, cle) {
  const q = quartier(ile, c); if (!q || !MAIRES[cle] || !confiable(q)) return 'Ce quartier ne se confie pas';
  q.maire = { cle, max: q.maire?.max ?? ENVELOPPE.depart, reste: q.maire?.reste ?? 0 }; return '';
}
export function remercier(ile, c) { const q = quartier(ile, c); if (!q?.maire) return 'Pas de maire ici'; delete q.maire; return ''; }
export function reglerMaire(ile, c, max) {
  const q = quartier(ile, c); if (!q?.maire || !Number.isFinite(max)) return 'Pas de maire ici';
  q.maire.max = Math.min(ENVELOPPE.max, Math.max(ENVELOPPE.min, max)); q.maire.reste = Math.min(q.maire.reste, 12 * q.maire.max); return '';
}

function note(m, ile, q, s, cle) {
  const avant = ile._conseil; ile._conseil = MAIRES[cle].style; // (les goûts d'un dirigeant, comme le conseiller)
  try { return noteSpecialite(m, ile, q, s) + (cle === 'ecologiste' ? (Env.propre(s) ? 0.5 : -9) + Math.max(0, s.voisinage?.nature?.[0] || 0) / 3 : 0); } finally { ile._conseil = avant; }
}
/** Ce que le maire de q veut faire : { cout, texte, faire() }, ou null s'il n'a rien à faire. */
export function projet(m, ile, q) {
  const T = TYPES[q.type], cle = q.maire.cle;
  if (q.occupe) return null; // militaire (tenu par l'ennemi)
  if (q.etat === 'ruine') return { cout: Math.round(T.cout * 0.4), texte: 'reconstruction', faire: () => reconstruire(m, ile, q.c) };
  if (q.degats > 0) return { cout: coutReparation(q), texte: 'réparations', faire: () => reparer(m, ile, q.c) };
  if (q.etat !== 'actif') return null;
  if (usure(q) >= 0.3) return { cout: coutRenovation(q), texte: 'rénovation', faire: () => renover(m, ile, q.c) };
  const s = q.specs.length < slots(q) && choixSpecialites(m, ile, q.c).filter(x => !x.raison || x.raison.startsWith('Pas assez')).map(x => ({ s: x.s, n: note(m, ile, q, x.s, cle) })).sort((a, b) => b.n - a.n)[0];
  const spec = s && s.n > 0 && { cout: s.s.cout, texte: `spécialité « ${s.s.nom} »`, faire: () => specialiser(m, ile, q.c, s.s.id) };
  const plus = !T.croit && q.niveau < (T.niveaux?.length || 3) && !raisonNiveau3(q) && !raisonTech(q, ile) && !(cle === 'ecologiste' && polluant(q.type))
    && { cout: coutAmelioration(q), texte: `passage au niveau ${q.niveau + 1}`, faire: () => ameliorer(m, ile, q.c) };
  return (cle === 'batisseur' ? plus || spec : spec || plus) || null;
}
/** Le mois des maires, après celui des îles. */
export function mois(m) {
  for (const ile of m.iles) for (const q of ile.quartiers) if (q.maire) {
    const M = q.maire; M.reste = Math.min(12 * M.max, M.reste + M.max);
    const p = projet(m, ile, q); if (!p || p.cout > M.reste || ile.tresor - p.cout < RESERVE || p.faire()) continue;
    M.reste -= p.cout; noter(m, `${MAIRES[M.cle].icone} Maire de quartier (${TYPES[q.type].nom}) : ${p.texte}, −${p.cout.toLocaleString('fr-FR')} €`, 'info', ile.id);
  }
}

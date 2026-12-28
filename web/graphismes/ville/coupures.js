// ─────────────────────────────────────────────────────────────
//  Les coupures de courant (option « vie ») : quand l'île n'a pas assez d'électricité, des quartiers s'éteignent (q.eteint) jusqu'à ce que le reste tienne,
//  au lieu que toute la ville souffre un peu. L'ordre par défaut protège l'hôpital, les secours et les logements ; le joueur le change quartier par quartier
//  (q.courant : 'premier' coupé, ou 'dernier'). L'eau, les déchets, les centrales et le centre-ville (ses groupes de secours) ne sont jamais coupés.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

export const COUPURES = { hopital: 4, bonheur: 20, impots: 0.7, emplois: 0.75, cadre: 5 };
const RANG = { industrie: 1, divertissement: 2, parc: 2, tourisme: 3, commerce: 3, theatre: 3, agricole: 4, campus: 6, residentiel: 7, securite: 8, hopital: 9 };
const rang = (q) => (q.courant === 'premier' ? -20 : q.courant === 'dernier' ? 20 : 0) + (RANG[q.type] ?? 5);
const elec = (V, q) => V.get(q)?.conso.elec || 0;
export const coupable = (q, V) => q.type !== 'centre' && TYPES[q.type].cat !== 'reseaux' && !TYPES[q.type].merveille && elec(V, q) > 0;
/** Les quartiers qu'on peut couper, dans l'ordre où ils s'éteignent. */
export const ordre = (ile) => ile._t.actifs.filter(q => coupable(q, ile._t.V)).sort((a, b) => rang(a) - rang(b) || a.c - b.c);
/** Les valeurs v d'un quartier : l'hôpital a besoin de courant ; éteint, on y dort encore mais rien n'y marche (sa demande reste comptée : ile.ratio.elec dit le vrai manque). */
export function ajuster(v, q, ile) {
  if (ile.rayons == null) return; if (q.type === 'hopital') v.conso.elec = (v.conso.elec || 0) + COUPURES.hopital * q.niveau; // (rayons : l'île suit l'option « vie »)
  if (!q.eteint) return; v.prod = {}; v.besoin = {}; v.impots *= COUPURES.impots; v.emplois *= COUPURES.emplois; v.hotel *= 0.5; v.loisir = v.attrait = v.transport = v.recherche = 0; v.bonheur -= COUPURES.cadre;
  const { nature, prestige } = v.voisinage; v.voisinage = { ...(nature && { nature }), ...(prestige && { prestige }) };
}
/** Répartit le manque (unités d'électricité) entre les quartiers ; vrai si quelque chose s'est éteint ou rallumé. */
export function repartir(ile, manque) {
  const L = ordre(ile), V = ile._t.V, coupes = []; let reste = manque; if (manque > 0.5) for (const q of L) { if (reste <= 0) break; coupes.push(q); reste -= elec(V, q); }
  for (const q of [...coupes].reverse()) if (q.courant !== 'premier' && reste + elec(V, q) <= 0) { reste += elec(V, q); coupes.splice(coupes.indexOf(q), 1); } // (le plus précieux se rallume si les autres suffisent)
  let change = false; for (const q of ile.quartiers) { const e = coupes.includes(q); if (!!q.eteint === e) continue; change = true; if (e) q.eteint = true; else delete q.eteint; }
  ile._t.noir = { manque: Math.max(0, manque), reste: Math.max(0, reste) }; return change;
}
/** Ce que les coupures ôtent au bonheur : la part de la ville dans le noir, plus l'hôpital, plus le manque que couper ne suffit pas à combler. */
export function gene(ile) {
  const N = ile._t.noir; if (!N?.manque) return 0; let s = 0, e = 0; for (const q of ile._t.actifs) { const v = ile._t.V.get(q), p = v.logement + v.emplois / 2; s += p; if (q.eteint) e += p; }
  return COUPURES.bonheur * Math.min(1, (s ? e / s : 0) + N.reste / Math.max(1, ile.bilan.elec.conso) + (ile.quartiers.some(q => q.eteint && q.type === 'hopital') ? 0.15 : 0));
}
/** Un mois : la nouvelle de la coupure, une fois par panne. */
export function mois(ile, noter) {
  const L = ile.quartiers.filter(q => q.eteint); if (!L.length) { if (ile.panne) noter('💡 Le courant est revenu partout', 'bon'); delete ile.panne; return; } if (ile.panne) return;
  ile.panne = true; const n = [...new Set(L.map(q => TYPES[q.type].nom))]; noter(`🔌 Il manque ${Math.ceil(ile._t.noir.manque)} ⚡ : ${L.length} quartier${L.length > 1 ? 's' : ''} dans le noir (${n.slice(0, 3).join(', ')}${n.length > 3 ? '…' : ''})`, 'mal');
}

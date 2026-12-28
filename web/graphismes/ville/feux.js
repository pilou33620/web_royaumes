// ─────────────────────────────────────────────────────────────
//  Simulation de ville : les feux de forêt, sans rendu. Un feu au plus par île (m.feux : [{ ile, cases, brulees, debut }]) ; les cases brûlées
//  restent noires REPOUSSE mois (m.brulees : { case: mois où la forêt repousse }).
//  Il naît l'été en forêt (surtout par canicule et grand vent), avance chaque mois de case en case, plutôt sous le vent, et menace les quartiers
//  voisins (gestion.js endommager, type 'feu'). La pluie l'éteint ; les pompiers à portée aussi, plus vite. Catastrophes « Aucune » : jamais.
// ─────────────────────────────────────────────────────────────
import { CATASTROPHES, difficulte, endommager, saison } from './gestion.js';
import { couverture } from './secours.js';
import { frequence } from './climat.js';

const REPOUSSE = 10, DUREE = 4, FRONT = 6, CHANCE = 0.02; // mois ; mois au plus ; cases en feu au plus ; par île et par mois d'été
const PLUIE = ['pluie', 'orage', 'neige', 'tempete'], COTES = ['le nord', 'le nord-est', 'l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest'];
/** Le vent, de −1 (contre) à 1 (dans le dos), en allant de la case a à la case b. */
const pousse = (m, a, b) => { const { angle, force } = m.vent || { angle: Math.PI / 2, force: 0.5 }, x = b.x - a.x, z = b.z - a.z; return (Math.sin(angle) * x - Math.cos(angle) * z) / (Math.hypot(x, z) || 1) * force; };
/** Les cases de forêt de l'île encore debout : ni bâties, ni déjà brûlées. */
export function forets(m, ile) {
  const C = m.carte.cases, pris = new Set([...ile.quartiers.map(q => q.c), ...ile.routes]);
  return m.carte.iles[ile.id].cases.filter(c => C[c].foret && !pris.has(c) && !(c in (m.brulees || {})));
}

/** Le mois des feux. A() : le hasard des secours ; N(texte, genre, ile) : le journal. Après la météo et les catastrophes du mois. */
export function feux(m, A, N) {
  const C = m.carte.cases, K = CATASTROPHES[m.catastrophes]?.freq ?? 1, force = m.vent?.force ?? 0.5;
  m.feux ??= []; m.brulees ??= {};
  for (const c in m.brulees) if (m.brulees[c] <= m.mois) delete m.brulees[c];
  for (const f of m.feux) avancerFeu(m, A, N, f);
  m.feux = m.feux.filter(f => f.cases.length);
  if (!K || saison(m.mois % 12) !== 'ete' || PLUIE.includes(m.meteo)) return;
  for (const ile of m.iles) {
    if (A() >= CHANCE * K * frequence(m) * (m.meteo === 'canicule' ? 4 : 1) * (0.5 + force) || m.feux.some(f => f.ile === ile.id) || (ile.calme || 0) > m.mois) continue;
    const l = forets(m, ile).filter(c => ile.quartiers.some(q => Math.hypot(C[q.c].x - C[c].x, C[q.c].z - C[c].z) < 10)); if (l.length < 4) continue; // (assez de forêt près de la ville)
    allumer(m, N, ile, l[Math.floor(A() * l.length)]);
  }
}
/** Un feu naît sur la case c de l'île. */
export function allumer(m, N, ile, c) {
  (m.feux ??= []).push({ ile: ile.id, cases: [c], brulees: 0, debut: m.mois }); m.evenements.push({ type: 'feu', ile: ile.id, zone: [c] });
  const vers = COTES[Math.round((((m.vent?.angle ?? Math.PI / 2) / (Math.PI / 4)) % 8 + 8) % 8) % 8];
  if (ile.id === m.joueur) N(`Feu de forêt ! Le vent le pousse vers ${vers}. Les pompiers à portée l’arrêtent, la pluie aussi`, 'mal', ile.id); else N(`Feu de forêt à ${ile.nom}`, 'info');
}
function avancerFeu(m, A, N, f) {
  const C = m.carte.cases, ile = m.iles[f.ile], K = CATASTROPHES[m.catastrophes]?.freq ?? 1, debout = new Set(forets(m, ile)), force = difficulte(m).force;
  const finir = (raison) => { for (const c of f.cases) { m.brulees[c] = m.mois + REPOUSSE; f.brulees++; } f.cases = []; N(`Feu de forêt éteint${raison} : ${f.brulees} case${f.brulees > 1 ? 's' : ''} de forêt brûlée${f.brulees > 1 ? 's' : ''}`, 'bon', ile.id); };
  if (!K) return finir('');
  if (PLUIE.includes(m.meteo)) return finir(' par la pluie');
  if (m.mois - f.debut >= DUREE) return finir('');
  // les quartiers voisins, surtout sous le vent
  const menaces = new Map(); for (const c of f.cases) for (const n of C[c].v) menaces.set(n, Math.max(menaces.get(n) ?? -1, pousse(m, C[c], C[n])));
  let n = 0; for (const q of ile.quartiers) if (n < 3 && q.etat === 'actif' && q.type !== 'centre' && menaces.has(q.c) && A() < (0.35 + 0.4 * menaces.get(q.c)) * (1 - 0.6 * couverture(m, ile, q.c, 'securite')) * force) { endommager(m, A, N, ile, q, 'feu', 0.05, 2 + A()); n++; }
  // puis la forêt : ce que les pompiers n'ont pas éteint gagne les cases voisines
  const vifs = f.cases.filter(c => A() >= 0.1 + 0.75 * couverture(m, ile, c, 'securite')), suite = new Set();
  if (!vifs.length) return finir(' par les pompiers');
  for (const c of f.cases) { m.brulees[c] = m.mois + REPOUSSE; f.brulees++; debout.delete(c); }
  for (const c of vifs) for (const n of C[c].v) if (suite.size < FRONT && debout.has(n) && A() < 0.4 + 0.5 * pousse(m, C[c], C[n])) suite.add(n);
  f.cases = [...suite]; if (!suite.size) finir('');
}

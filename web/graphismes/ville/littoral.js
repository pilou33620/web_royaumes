// ─────────────────────────────────────────────────────────────
//  Le bord de mer (option « vie »). Le climat (climat.js) fait monter l'eau : au-delà de +2 °C, les quartiers de la côte les plus entourés d'eau ont les
//  pieds dedans (q.inonde : depuis combien de mois), puis les autres, un demi-degré par voisin de mer en moins. Le joueur choisit : une digue (q.digue : elle protège aussi les voisins),
//  surélever le quartier (q.sureleve), ou le laisser à la mer (type 'marais'). L'été, une régate passe au large des îles qui ont une plage ou un port.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { degres } from './climat.js';
import { protegeDigue } from './gestion.js';

export const LITTORAL = { debut: 2, pas: 0.5, alerte: 0.5, moitie: 0.5, impots: 0.6, cadre: 6, cout: 0.5, coutCentre: 6000, travaux: 2, digue: 3000, garde: 30, tristesse: -3, deuil: 12, regate: 0.2 };
/** Le réchauffement (°C) à partir duquel la mer atteint la case c ; Infinity loin de la côte. */
export function seuilMer(m, c) { const C = m.carte.cases, n = C[c].v.filter(i => C[i].mer).length; return n ? LITTORAL.debut + LITTORAL.pas * Math.max(0, 4 - n) : Infinity; }
const expose = (m, ile, q) => !q.sureleve && !TYPES[q.type].sauvage && !TYPES[q.type].merveille && !protegeDigue(m, ile, q.c);
/** Les quartiers que la mer atteint, ou atteindra avec un demi-degré de plus : [{ q, seuil }], les plus pressés d'abord. */
export const menacesMer = (m, ile) => (m.vie && degres(m) >= LITTORAL.debut - LITTORAL.alerte ? ile.quartiers.map(q => ({ q, seuil: seuilMer(m, q.c) })).filter(x => x.seuil <= degres(m) + LITTORAL.alerte && expose(m, ile, x.q)).sort((a, b) => a.seuil - b.seuil || a.q.c - b.q.c) : []);
/** Les valeurs v d'un quartier : l'entretien de sa digue, et les pieds dans l'eau. */
export function ajuster(v, q) {
  if (q.digue) v.entretien += LITTORAL.garde; if (!q.inonde) return; const k = LITTORAL.moitie; for (const c of ['logement', 'emplois', 'loisir', 'attrait', 'hotel', 'transport', 'recherche']) v[c] *= k; for (const r in v.prod) v.prod[r] *= k; v.impots *= LITTORAL.impots; v.bonheur -= LITTORAL.cadre;
}
export const coutSurelever = (q) => Math.round((q.type === 'centre' ? LITTORAL.coutCentre : TYPES[q.type].cout * LITTORAL.cout) * q.niveau);
/** '' si le quartier peut être surélevé, sinon la raison. */
export function refusSurelever(m, ile, q) {
  if (!q || q.sureleve || TYPES[q.type].sauvage || TYPES[q.type].merveille) return q?.sureleve ? 'Déjà surélevé' : 'Impossible ici'; if (seuilMer(m, q.c) === Infinity) return 'Seulement au bord de la mer';
  return q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < coutSurelever(q) ? 'Pas assez d’argent' : '';
}
export function surelever(m, ile, q) {
  const r = refusSurelever(m, ile, q); if (r) return r; ile.tresor -= coutSurelever(q); q.sureleve = true; delete q.inonde;
  if (q.type !== 'centre') { q.etat = 'chantier'; q.mois = LITTORAL.travaux; q.apres = 'actif'; } return '';
}
/** '' si une digue peut se bâtir devant le quartier, sinon la raison. */
export function refusDigue(m, ile, q) {
  if (!q || TYPES[q.type].sauvage || q.etat === 'ruine') return 'Impossible ici'; if (q.digue) return 'Déjà bâtie'; if (seuilMer(m, q.c) === Infinity) return 'Seulement au bord de la mer'; return ile.tresor < LITTORAL.digue ? 'Pas assez d’argent' : '';
}
/** La digue : le quartier et ses voisins sont au sec tout de suite. */
export function endiguer(m, ile, q) { const r = refusDigue(m, ile, q); if (r) return r; ile.tresor -= LITTORAL.digue; q.digue = true; for (const x of ile.quartiers) if (x.inonde && protegeDigue(m, ile, x.c)) delete x.inonde; return ''; }
/** Le quartier est rendu à la mer : un marais, que plus rien ne menace. Ses habitants le pleurent un an. */
export function laisser(m, ile, q) {
  if (!q?.inonde) return 'Seulement un quartier que la mer a gagné'; if (q.type === 'centre') return 'On n’abandonne pas le centre-ville';
  const c = q.c; for (const k in q) delete q[k]; Object.assign(q, { type: 'marais', c, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 });
  ile.trains = ile.trains.filter(l => l.a !== c && l.b !== c); (ile.humeurs ??= []).push({ c, x: LITTORAL.tristesse, fin: m.mois + LITTORAL.deuil }); return '';
}
/** La régate de l'été (juillet et août) : il faut une plage ou un port au sec. */
export const regate = (m, ile) => !!m.vie && [6, 7].includes(m.mois % 12) && ile.quartiers.some(q => q.etat === 'actif' && !q.inonde && (q.type === 'tourisme' || q.type === 'port'));
/** Les plages de l'été (indices de cases) : les stations balnéaires, puis la côte libre qui touche la ville, huit au plus. */
export function plages(m, ile) {
  if (!m.vie || ![5, 6, 7].includes(m.mois % 12)) return []; const C = m.carte.cases, pris = new Set(m.iles.flatMap(i => [...i.quartiers.map(q => q.c), ...i.routes])), Q = ile.quartiers.filter(q => q.etat === 'actif' && !q.inonde), st = Q.filter(q => q.type === 'tourisme').map(q => q.c);
  return [...new Set([...st, ...[...st, ...Q.map(q => q.c)].flatMap(c => C[c].v.filter(v => C[v].cote && C[v].ile === ile.id && !pris.has(v)))])].slice(0, 8);
}
export const ajouterBonus = (m, ile, bonus) => { if (regate(m, ile)) bonus.tourisme = (bonus.tourisme || 0) + LITTORAL.regate; };
const liste = (L) => { const n = L.map(q => TYPES[q.type].nom); return n.length > 3 ? `${n.slice(0, 2).join(', ')} et ${n.length - 2} autres quartiers` : n.join(', ').replace(/, ([^,]*)$/, ' et $1'); };
/** Un mois de l'île : l'eau monte ou se retire. noter(texte, genre). */
export function mois(m, ile, noter) {
  const deg = degres(m), noyes = [], secs = [];
  for (const q of ile.quartiers) {
    if (TYPES[q.type].sauvage) { q.etat = 'actif'; delete q.degats; continue; } // (la nature se remet seule d'une catastrophe)
    if (deg < LITTORAL.debut - 0.2 && !q.inonde) continue; const s = seuilMer(m, q.c); if (s === Infinity) continue;
    if (deg >= s - (q.inonde ? 0.2 : 0) && expose(m, ile, q)) { if (!q.inonde) noyes.push(q); q.inonde = (q.inonde || 0) + 1; } else if (q.inonde) { delete q.inonde; secs.push(q); } // (0,2 °C de marge : pas de va-et-vient)
  }
  if (noyes.length) { for (const q of noyes) m.evenements.push({ type: 'maree', ile: ile.id, c: q.c }); noter(`🌊 La mer a monté : ${liste(noyes)} ${noyes.length > 1 ? 'ont' : 'a'} les pieds dans l’eau`, 'mal'); }
  if (secs.length) noter(`🌊 ${liste(secs)} : de nouveau au sec`, 'bon');
  if (m.mois % 12 === 6 && regate(m, ile)) noter(`⛵ La régate de l’été passe au large de ${ile.nom} : touristes +${Math.round(LITTORAL.regate * 100)} % jusqu’en août`, 'bon');
}

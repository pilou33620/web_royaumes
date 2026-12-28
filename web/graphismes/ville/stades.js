// ─────────────────────────────────────────────────────────────
//  Les sept étapes de la ville, du hameau à la métropole (option « stades » de creerMonde) : la population en fait franchir une, jamais redescendre.
//  Chacune débloque des quartiers ou des niveaux, verse une prime et agrandit le centre-ville. Les IA suivent la même règle.
//  ile.stade (1 à 7) ; absent : tout est ouvert, comme avant.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

const rang = (logement, emplois, transport, hotel, attrait, c) => ({ logement, emplois, transport, hotel, attrait, conso: { elec: c, eau: c, dechets: c - 1 } });
/** pop : les habitants qu'il faut · prime (€) · ouvre : les quartiers débloqués · niveau : le plus haut des quartiers · centre : ce qu'apporte le centre-ville. */
export const STADES = [
  { nom: 'Hameau', un: 'un', pop: 0, prime: 0, ouvre: ['residentiel', 'commerce', 'industrie', 'agricole', 'energie', 'aqueduc', 'dechets'], niveau: 1, centre: rang(1200, 900, 4000, 200, 4, 6) },
  { nom: 'Village', un: 'un', pop: 1500, prime: 5000, ouvre: ['securite', 'parc', 'reserve', 'culte', 'port', 'bus'], niveau: 1, centre: rang(1700, 1250, 5000, 300, 6, 8) },
  { nom: 'Bourg', un: 'un', pop: 3000, prime: 10000, ouvre: ['campus', 'epuration', 'transports', 'tourisme', 'dessalement'], niveau: 2, centre: rang(2300, 1700, 6500, 450, 9, 10) },
  { nom: 'Petite ville', un: 'une', pop: 6000, prime: 15000, ouvre: ['hopital', 'gare', 'theatre', 'canal', 'barrage', 'tram'], niveau: 2, centre: rang(3000, 2250, 8000, 600, 12, 13) },
  { nom: 'Ville', un: 'une', pop: 10000, prime: 25000, ouvre: ['divertissement', 'aerodrome', 'gouvernement', 'militaire', 'camp'], niveau: 3, centre: rang(3800, 2850, 10000, 900, 16, 16) },
  { nom: 'Grande ville', un: 'une', pop: 16000, prime: 40000, ouvre: ['diplomatique', 'merveilles'], niveau: 3, centre: rang(4800, 3600, 12500, 1300, 20, 20) },
  { nom: 'Métropole', un: 'une', pop: 25000, prime: 60000, ouvre: ['spatioport'], niveau: 3, centre: rang(6000, 4500, 15000, 2000, 26, 25) },
];
const OUVRE = Object.fromEntries(STADES.flatMap((s, i) => s.ouvre.map(t => [t, i + 1])));
/** Le stade (1 à 7) qui débloque ce type de quartier (ou 'bus', 'tram'). */
export const stadeDe = (type) => OUVRE[TYPES[type]?.merveille ? 'merveilles' : type] || 1;
const manque = (ile, n) => (ile.stade && ile.stade < n ? `🔒 ${STADES[n - 1].nom} : ${STADES[n - 1].pop.toLocaleString('fr-FR')} habitants` : '');
/** '' si la ville est assez grande pour ce type de quartier, sinon l'étape qu'il attend. */
export const verrou = (ile, type) => manque(ile, stadeDe(type));
/** '' si la ville est assez grande pour des quartiers de niveau n, sinon l'étape qu'ils attendent. */
export const verrouNiveau = (ile, n) => manque(ile, STADES.findIndex(s => s.niveau >= Math.min(n, 3)) + 1);
export const stadePour = (pop) => STADES.findLastIndex(s => pop >= s.pop) + 1;

/** Met l'île au stade n : son centre-ville suit (rang : ce qu'il apporte et son dessin ; niveau : ses emplacements, comme un quartier). */
export function fixer(ile, n) { const q = ile.quartiers[0]; ile.stade = q.rang = n; q.niveau = STADES[n - 1].niveau; }
/** Une partie d'avant les étapes : la ville garde ce qu'elle a déjà bâti, et peut en bâtir encore. */
export const reprendre = (ile) => fixer(ile, Math.max(stadePour(ile.pop), ...ile.quartiers.slice(1).map(q => Math.max(stadeDe(q.type), STADES.findIndex(s => s.niveau >= Math.min(q.niveau, 3)) + 1))));
/** Un mois passe : une étape franchie (au plus) ; rend le nouveau stade, ou null. */
export function mois(ile) {
  if (!ile.stade) return null;
  const s = STADES[ile.stade]; ile.finances.prime = 0; if (!s || ile.pop < s.pop) return null;
  fixer(ile, ile.stade + 1); ile.tresor += s.prime; ile.finances.prime = s.prime; return s;
}

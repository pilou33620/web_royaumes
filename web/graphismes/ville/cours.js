// ─────────────────────────────────────────────────────────────
//  Le cours des ressources (option « vie ») : le prix du mois suit l'offre et la demande de tout l'archipel, et parfois le continent. Un contrat signé
//  garde son prix. État : m.cours = { [ressource] : { v: [facteurs du prix de base, 7 mois au plus, le dernier : maintenant], ref: le manque habituel } },
//  m.choc = { res, x, fin }. Sans l'option : les prix de base (RES), toujours.
// ─────────────────────────────────────────────────────────────
import { RES } from './donnees.js';

const borne = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = (x) => Math.round(x * 1000) / 1000, pct = (x) => `${x > 1 ? '+' : '−'}${Math.round(Math.abs(x - 1) * 100)} %`;
export const COURS = { min: 0.6, max: 1.8, cher: 1.25, bas: 0.8 };
/** Le facteur du mois (1 : le prix de base), et le prix d'une unité. */
export const facteur = (m, res) => m.cours?.[res]?.v.at(-1) ?? 1;
export const prix = (m, res) => Math.round(RES[res].prix * facteur(m, res) * 10) / 10;
/** Ce que le prix a gagné ou perdu en six mois, en part du prix de base. */
export const tendance = (m, res) => { const v = m.cours?.[res]?.v; return v ? v.at(-1) - v[0] : 0; };

/** Le manque de l'archipel : −1 (personne n'en veut) à 1 (personne n'en a) ; null pour ce que nulle ville ne consomme, ou presque rien. */
function manque(m, res) { let p = 0, c = 0; for (const { bilan: { [res]: b } } of m.iles) { p += b.prod; c += b.conso; } return c < 5 ? null : (c - p) / (c + p); }

/** Le mois : le prix glisse vers ce que veulent la rareté habituelle, l'écart du moment (l'hiver, une sécheresse, une usine perdue) et le continent. noter(texte, genre). */
export function mois(m, alea, noter) {
  if (m.choc && m.mois >= m.choc.fin) m.choc = null;
  if (!m.choc && m.mois > 12 && alea() < 1 / 14) {
    const L = Object.keys(RES).filter(r => RES[r].produit), res = L[Math.floor(alea() * L.length)], hausse = alea() < 0.5, R = RES[res]; m.choc = { res, x: r3((hausse ? 1 : -0.7) * (0.4 + alea() * 0.2)), fin: m.mois + 6 + Math.floor(alea() * 5) };
    noter(hausse ? `📈 Le continent réclame ${R.icone} ${R.nom.toLowerCase()} : le prix monte, c’est le moment de vendre` : `📉 Le continent brade ${R.icone} ${R.nom.toLowerCase()} : le prix baisse, c’est le moment d’acheter`, 'info');
  }
  m.cours ??= {};
  for (const res of Object.keys(RES)) {
    const x = manque(m, res), K = (m.cours[res] ??= { v: [1] }), avant = K.v.at(-1); if (x != null) K.ref = r3((K.ref ??= x) + (x - K.ref) / borne(m.mois, 2, 36)); // (les premiers mois ne disent rien : tout manque, puis les centrales arrivent)
    const vise = borne(1 + (x == null ? 0 : 0.25 * x + 1.5 * (x - K.ref)) + (m.choc?.res === res ? m.choc.x : 0), COURS.min, COURS.max), v = r3(avant + (vise - avant) * 0.35); K.v.push(v); if (K.v.length > 7) K.v.shift();
    if (avant <= COURS.cher && v > COURS.cher && m.choc?.res !== res && m.mois - (K.dit ?? -99) >= 12) { K.dit = m.mois; noter(`📈 ${RES[res].icone} ${RES[res].nom} : l’archipel en manque, le prix monte (${pct(v)})`, 'info'); }
  }
}

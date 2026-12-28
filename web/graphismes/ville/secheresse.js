// ─────────────────────────────────────────────────────────────
//  Le manque d'eau l'été (option « vie ») : une canicule ouvre trois mois de sécheresse (pas deux étés de suite : ile.humide). Les châteaux d'eau donnent moins, les piscines boivent, et le joueur choisit
//  qui se prive (ile.restrictions) : les champs, les piscines, les jardins. Les habitants râlent, mais personne n'abandonne sa maison pour un été sec (simulation.js). Le dessalement et l'épuration n'y sont pas sensibles.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';

export const SECHERESSE = { mois: 3, repit: 18, nappes: 0.75, piscine: 8 };
const champ = (q) => q.type === 'agricole' && q.niveau < 3, bassin = (q) => q.type === 'parc' || q.type === 'tourisme', jardin = (q) => TYPES[q.type].genre === 'habitat';
/** Chaque restriction : qui se prive, la part d'eau rendue, ce que cela coûte. */
export const RESTRICTIONS = {
  champs: { icone: '🌾', nom: 'Couper l’arrosage des champs', dit: 'récoltes −60 %', qui: champ, eau: 0.8, effet(v) { if (v.prod.alimentation) v.prod.alimentation *= 0.4; } },
  piscines: { icone: '🏊', nom: 'Fermer les piscines', dit: 'parcs aquatiques fermés, moins de touristes', qui: bassin, eau: 1, effet(v, q) { v.attrait *= q.type === 'parc' ? 0.2 : 0.6; v.loisir *= 0.2; v.hotel *= 0.8; } },
  jardins: { icone: '🏡', nom: 'Rationner les logements', dit: 'des habitants fâchés', qui: jardin, eau: 0.3, effet(v) { v.bonheur -= 2.5; } },
};
export function ajuster(v, q, ile) {
  if (!ile.secheresse) return; if (q.type === 'aqueduc') v.prod.eau *= SECHERESSE.nappes; if (bassin(q)) v.conso.eau = (v.conso.eau || 0) + SECHERESSE.piscine * q.niveau;
  for (const id of ile.restrictions || []) { const R = RESTRICTIONS[id]; if (R.qui(q)) { if (v.conso.eau) v.conso.eau *= 1 - R.eau; R.effet(v, q); } }
}
/** L'eau que rend (ou rendrait) chaque restriction ce mois-ci. */
export const eauRendue = (ile, id) => { const R = RESTRICTIONS[id], on = ile.restrictions?.includes(id); return Math.round(ile._t.actifs.filter(R.qui).reduce((s, q) => { const c = ile._t.V.get(q).conso.eau || 0; return s + (on ? (R.eau < 1 ? c / (1 - R.eau) * R.eau : SECHERESSE.piscine * q.niveau) : c * R.eau); }, 0)); };
export function restreindre(ile, id, oui) {
  if (!RESTRICTIONS[id]) return 'Inconnu'; if (!ile.secheresse) return 'Pas de sécheresse en ce moment'; const L = (ile.restrictions || []).filter(x => x !== id); if (oui) L.push(id);
  if (L.length) ile.restrictions = L; else delete ile.restrictions; return '';
}
/** Un mois. manque(ile) : l'eau qui manquera une fois la sécheresse là. */
export function mois(m, ile, noter, recalculer) {
  if (ile.secheresse && ile.secheresse <= m.mois) { delete ile.secheresse; ile.humide = m.mois + SECHERESSE.repit; if (ile.restrictions) delete ile.restrictions; noter('🌧️ La pluie est revenue : fin de la sécheresse, plus personne ne se prive', 'bon'); }
  else if (!ile.secheresse && ile.evts.canicule && !(ile.humide > m.mois)) {
    ile.secheresse = m.mois + SECHERESSE.mois; recalculer(); const d = ile.bilan.eau.solde; m.evenements.push({ type: 'secheresse', ile: ile.id, manque: Math.max(0, -d) });
    noter(d < 0 ? `🚱 Sécheresse : il manque ${-d} 💧. À vous de choisir qui se prive (onglet Besoins)` : `☀️ Sécheresse : les nappes baissent, mais vos réserves suffisent (${d} 💧 de reste)`, d < 0 ? 'mal' : 'info');
  }
}

// ─────────────────────────────────────────────────────────────
//  Le conseil de l'archipel (option « vie ») : une fois par an, toutes les îles votent une règle commune, en vigueur 3 ans.
//  m.conseil = { regles: { id: mois où elle s'achève }, vote: { id, fin, voix: { île: 1 | -1 }, gagnees: [îles convaincues] } | null, caisse, passes: [{ id, mois, pour, contre, ok }] }.
//  Une île IA vote selon son intérêt, le goût de son dirigeant et un peu d'humeur ; le joueur vote et peut convaincre jusqu'à deux îles amies.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { alea, clamp, modRel, noter, relation } from './simulation.js';
import { dirigeantDe, penser } from './ia/dirigeants.js';
import { coutReparation } from './gestion.js';

export const CONSEIL = { premier: 18, cycle: 12, debat: 3, duree: 36, amie: 20, faveur: 5, convaincre: 2, cotisation: 2, taxe: 30 };
const moyCo2 = (m) => m.iles.reduce((s, i) => s + (i.co2 || 0), 0) / m.iles.length, nb = (ile, type) => ile.quartiers.filter(q => q.type === type && q.etat === 'actif').length;
/** interet(m, ile) : ce que l'île y gagne (−40 à 40) ; gout : ce qu'en pense chaque dirigeant. */
export const REGLES = {
  taxe_charbon: { icone: '🏭', nom: 'Taxe sur le charbon', desc: `Chaque île paie ${CONSEIL.taxe} € par kt de CO₂ ; l’argent est partagé à égalité, et les émissions baissent de 15 %.`, gout: { gardien: 20, savante: 15, batisseuse: 10, pionnier: -5, marchand: -10, conquerant: -20 }, interet: (m, i) => (moyCo2(m) - (i.co2 || 0)) * 1.2 },
  sanctuaires: { icone: '🦦', nom: 'Sanctuaires naturels', desc: 'Les animaux reviennent deux fois plus vite, et les réserves naturelles attirent 30 % de visiteurs en plus ; mais chaque zone industrielle paie 40 € par mois.', gout: { gardien: 25, savante: 10, batisseuse: 5, marchand: 0, pionnier: -15, conquerant: -15 }, interet: (m, i) => nb(i, 'reserve') * 12 - nb(i, 'industrie') * 5 },
  echanges: { icone: '🎓', nom: 'Échanges d’étudiants', desc: 'Moitié plus de jeunes étudient dans l’archipel ; chaque île verse 0,02 € par habitant.', gout: { savante: 30, batisseuse: 5, marchand: 5, gardien: 0, pionnier: -5, conquerant: -15 }, interet: (m, i) => (nb(i, 'campus') ? 12 : -10) },
  voyages: { icone: '⛴️', nom: 'Billet unique de l’archipel', desc: 'Tourisme +15 % partout ; chaque île verse 0,03 € par habitant.', gout: { marchand: 25, batisseuse: 5, pionnier: 5, savante: 0, gardien: -10, conquerant: -10 }, interet: (m, i) => clamp((i._t?.hotel || 0) / 250 - 8, -12, 25) },
  entraide: { icone: '🤝', nom: 'Fonds d’entraide', desc: `Chaque île cotise ${CONSEIL.cotisation} € par mois pour 100 habitants ; les îles sinistrées sont remboursées de leurs réparations.`, gout: { gardien: 20, batisseuse: 15, savante: 5, marchand: 0, pionnier: -5, conquerant: -20 }, interet: (m, i) => (i.quartiers.some(q => q.degats > 0 || q.etat === 'ruine') ? 25 : 0) - i.pop / 4000 },
};
/** Cette règle est-elle en vigueur ? */
export const regle = (m, id) => (m.conseil?.regles[id] || 0) > m.mois;
const pousse = (m, i) => (m.conseil.vote.humeur?.[i.id] || 0);
/** L'avis d'une île IA sur la règle au vote : positif, elle est pour ; sous 12 points, elle hésite. */
export function avis(m, ile) { const V = m.conseil.vote, R = REGLES[V.id]; return Math.round(clamp(R.interet(m, ile), -40, 40) + (R.gout[dirigeantDe(m, ile).cle] || 0) + pousse(m, ile)); }
/** '' si le joueur peut convaincre cette île de voter comme lui, sinon la raison. */
export function peutConvaincre(m, id) {
  const V = m.conseil?.vote, i = m.iles[id]; if (!V || !i?.ia) return 'Aucun vote en cours'; if (!V.voix[m.joueur]) return 'Votez d’abord'; if (V.gagnees.includes(id)) return 'Déjà convaincue';
  if (V.gagnees.length >= CONSEIL.convaincre) return `${CONSEIL.convaincre} îles au plus par vote`; return relation(m, m.joueur, id) < CONSEIL.amie ? `Relations de ${CONSEIL.amie} au moins` : '';
}
/** Le joueur vote : 1 pour, −1 contre (il peut changer d'avis tant qu'il n'a convaincu personne). */
export function voterRegle(m, x) { const V = m.conseil?.vote; if (!V) return 'Aucun vote en cours'; if (V.gagnees.length) return 'Des îles vous suivent déjà'; V.voix[m.joueur] = x > 0 ? 1 : -1; return ''; }
/** Une île amie accepte de suivre le vote du joueur, contre une petite faveur (relations). */
export function convaincre(m, id) { const r = peutConvaincre(m, id); if (r) return r; m.conseil.vote.gagnees.push(id); modRel(m, m.joueur, id, -CONSEIL.faveur); return ''; }
/** Les bonus de la règle sur l'île (lu par calculer). */
export function ajouterBonus(m, ile, bonus) { if (regle(m, 'voyages')) bonus.tourisme = (bonus.tourisme || 0) + 0.15; }
/** Une réserve naturelle attire davantage quand les sanctuaires sont votés. */
export const attraitReserve = (m, q) => (q.type === 'reserve' && regle(m, 'sanctuaires') ? 1.3 : 1);
export const co2 = (m) => (regle(m, 'taxe_charbon') ? 0.85 : 1);

/** Le mois du conseil : la caisse commune, l'ouverture d'un débat, ou le vote. Son propre hasard : le reste de la partie n'en est pas décalé. */
export function mois(m) {
  const K = (m.conseil ??= { regles: {}, vote: null, caisse: 0, passes: [] }), A = () => alea(m.aleaConseil ??= { alea: m.alea });
  for (const id in K.regles) if (K.regles[id] <= m.mois) { delete K.regles[id]; noter(m, `${REGLES[id].icone} « ${REGLES[id].nom} » arrive à son terme : le conseil pourra la revoter`); }
  payer(m, K);
  if (K.vote) { if (m.mois >= K.vote.fin) compter(m, K); return; }
  if (m.mois < CONSEIL.premier || (m.mois - CONSEIL.premier) % CONSEIL.cycle) return;
  const dernier = K.passes[0]?.id, L = Object.keys(REGLES).filter(id => !regle(m, id) && id !== dernier); if (!L.length) return;
  const id = L[Math.floor(A() * L.length)], R = REGLES[id]; K.vote = { id, fin: m.mois + CONSEIL.debat, voix: {}, gagnees: [], humeur: Object.fromEntries(m.iles.filter(i => i.ia).map(i => [i.id, Math.round(A() * 20 - 10)])) };
  noter(m, `🏛️ Le conseil de l’archipel débat : « ${R.nom} ». Vote dans ${CONSEIL.debat} mois${m.joueur == null ? '' : ' (onglet Archipel)'}`);
}
function compter(m, K) {
  const V = K.vote, R = REGLES[V.id], moi = m.joueur; let pour = 0, contre = 0;
  for (const i of m.iles) {
    if (i.ia) { V.voix[i.id] = V.gagnees.includes(i.id) ? V.voix[moi] : avis(m, i) >= 0 ? 1 : -1; penser(m, i, 'Diplomate', `Vote ${V.voix[i.id] > 0 ? 'pour' : 'contre'} « ${R.nom} »${V.gagnees.includes(i.id) ? ', par amitié' : ''}`); }
    if (V.voix[i.id] > 0) pour++; else if (V.voix[i.id] < 0) contre++;
  }
  const ok = pour > contre; if (ok) K.regles[V.id] = m.mois + CONSEIL.duree;
  if (moi != null && V.voix[moi]) for (const i of m.iles) if (i.ia && !V.gagnees.includes(i.id)) modRel(m, moi, i.id, V.voix[i.id] === V.voix[moi] ? 1 : -1);
  K.passes.unshift({ id: V.id, mois: m.mois, pour, contre, ok, voix: V.voix }); K.passes.length = Math.min(K.passes.length, 6); K.vote = null;
  noter(m, `🏛️ « ${R.nom} » ${ok ? `est adoptée pour ${CONSEIL.duree / 12} ans` : 'est rejetée'} : ${pour} pour, ${contre} contre`, moi == null || !V.voix[moi] ? 'info' : (V.voix[moi] > 0) === ok ? 'bon' : 'mal');
}
/** Ce que chaque règle coûte et rapporte ce mois-ci (finances.conseil), et la caisse d'entraide. */
function payer(m, K) {
  const taxe = regle(m, 'taxe_charbon') ? m.iles.map(i => Math.round((i.co2 || 0) * CONSEIL.taxe)) : null, part = taxe ? Math.floor(taxe.reduce((a, b) => a + b, 0) / m.iles.length) : 0;
  for (const i of m.iles) {
    let x = taxe ? part - taxe[i.id] : 0;
    if (regle(m, 'sanctuaires')) x -= 40 * nb(i, 'industrie'); if (regle(m, 'echanges')) x -= Math.round(i.pop * 0.02); if (regle(m, 'voyages')) x -= Math.round(i.pop * 0.03);
    if (regle(m, 'entraide')) { const c = Math.round(i.pop / 100 * CONSEIL.cotisation); x -= c; K.caisse += c; }
    i.finances.conseil = x; i.tresor += x;
  }
  if (!regle(m, 'entraide')) { if (K.caisse > 0) { const p = Math.floor(K.caisse / m.iles.length); for (const i of m.iles) { i.finances.conseil += p; i.tresor += p; } K.caisse = 0; } return; } // (la règle finie, la caisse est rendue)
  for (const i of m.iles) for (const q of i.quartiers) {
    const D = q.degats > 0 || q.etat === 'ruine'; if (!D) { delete q.aide; continue; } if (q.aide || K.caisse <= 0) continue;
    const x = Math.min(K.caisse, q.etat === 'ruine' ? Math.round(TYPES[q.type].cout * 0.4) : coutReparation(q)); if (!x) continue;
    q.aide = true; K.caisse -= x; i.tresor += x; i.finances.conseil += x; if (i.id === m.joueur) noter(m, `🤝 Le fonds d’entraide verse ${x.toLocaleString('fr-FR')} € pour ${TYPES[q.type].nom}`, 'bon');
  }
}

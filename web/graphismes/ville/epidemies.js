// ─────────────────────────────────────────────────────────────
//  Simulation de ville : les épidémies, sans rendu. Une seule vague à la fois dans l'archipel (m.epidemie : { nom, r, debut, origine }) ;
//  chaque île y a son état (ile.epidemie : taux de malades et part d'immunisés de 0 à 1, morts, pic, fini) et ses mesures (ile.mesures :
//  ports, confinement, vaccin), prises par le joueur ou par la Gestion de crise des IA. Un malade l'est un mois, puis est immunisé ;
//  la maladie s'affaiblit de 3 % par mois.
//  La vague part d'une île peuplée et mal soignée, et voyage par les ferries, les cargos des contrats et les touristes. Au-delà des lits des
//  hôpitaux (LITS par niveau), on meurt quatre fois plus. Fréquence : le réglage des catastrophes (aucune : jamais d'épidémie).
// ─────────────────────────────────────────────────────────────
import { RES } from './donnees.js';
import { CATASTROPHES, budgetDe, efficacite, saison } from './gestion.js';

export const LITS = 2500; // malades soignés par niveau d'hôpital, à 100 % du budget de la santé
const REPIT = 30, DEBUT = 0.015, FIN = 0.004; // mois entre deux vagues ; part de malades à l'arrivée ; part sous laquelle c'est fini
export const MESURES = {
  ports: { icone: '⚓', nom: 'Fermer les ports', plus: 'La maladie n’entre et ne sort presque plus', moins: 'Plus de ferries, de touristes ni de cargos (contrats suspendus)' },
  confinement: { icone: '🏠', nom: 'Confiner la ville', plus: 'Deux fois moins de contagion', moins: 'Production −25 %, loisirs et tourisme −50 %, bonheur en baisse, fêtes annulées' },
  vaccin: { icone: '💉', nom: 'Vacciner', plus: '10 % des habitants protégés chaque mois (20 % avec la recherche en médecine)', moins: 'Coûte chaque mois ; il faut un hôpital en service' },
};
const actif = (ile, type) => ile.quartiers.filter(q => q.type === type && q.etat === 'actif');
export const lits = (ile) => Math.round(actif(ile, 'hopital').reduce((s, q) => s + q.niveau, 0) * LITS * efficacite(budgetDe(ile, 'sante')));
export const contamines = (ile) => Math.round((ile.epidemie?.taux || 0) * ile.pop);
export const coutVaccin = (ile) => Math.round(500 + ile.pop * 0.3);
export const portsFermes = (ile) => !!ile.mesures?.ports;
/** Ce contrat attend la réouverture d'un port (le courant et l'eau passent par les câbles et les conduites). */
export const suspendu = (m, c) => !RES[c.res].reseau && (portsFermes(m.iles[c.de]) || portsFermes(m.iles[c.vers]));

/** Prend (oui) ou lève une mesure ; '' ou la raison du refus. */
export function prendreMesure(m, ile, id, oui) {
  if (!MESURES[id]) return 'Mesure inconnue';
  if (oui && !m.epidemie) return 'Pas d’épidémie en ce moment';
  if (oui && id === 'vaccin' && !actif(ile, 'hopital').length) return 'Il faut un hôpital en service';
  ile.mesures = { ...ile.mesures, [id]: !!oui }; return '';
}

/** Le mois de l'épidémie. A() : son propre hasard ; N(texte, genre, ile) : le journal ; liee(a, b) : 'ferry', 'cargo' ou '' entre deux îles. */
export function epidemies(m, A, N, liee) {
  const K = CATASTROPHES[m.catastrophes]?.freq ?? 1, hiver = saison(m.mois % 12) === 'hiver';
  if (!m.epidemie) {
    if (!K || m.mois - (m.finEpidemie ?? 0) < REPIT || A() >= 0.04 * K * (hiver ? 1.6 : 0.8)) return;
    const poids = m.iles.map(i => (i.pop >= 1500 ? i.pop * (1.3 - (i._t?.educ?.soin || 0)) : 0)); let x = A() * poids.reduce((a, b) => a + b, 0);
    const o = m.iles[poids.findIndex(p => (x -= p) < 0)]; if (!o) return; // (personne d'assez peuplé)
    m.epidemie = { nom: hiver ? 'Grippe' : 'Fièvre des îles', r: hiver ? 2.1 : 2.4, debut: m.mois, origine: o.id };
    for (const i of m.iles) i.epidemie = { taux: 0, immun: 0, morts: 0, pic: 0 };
    infecter(m, N, o); return;
  }
  // les îles touchées d'abord (l'état du mois d'avant), puis le voyage de la maladie
  const V = m.epidemie, avant = m.iles.map(i => i.epidemie.taux);
  for (const ile of m.iles) {
    const e = ile.epidemie, M = ile.mesures || {};
    if (M.vaccin && !e.fini) {
      if (!actif(ile, 'hopital').length) prendreMesure(m, ile, 'vaccin', false);
      else { const cout = coutVaccin(ile); ile.tresor -= cout; ile.finances.vaccin = -cout; e.immun = Math.min(1 - e.taux, e.immun + (ile.techs.includes('medecine') ? 0.2 : 0.1)); if (e.immun >= 0.8) prendreMesure(m, ile, 'vaccin', false); } // (assez de monde protégé : la campagne s'arrête)
    }
    if (M.confinement) ile.bonheur = Math.max(0, ile.bonheur - 1.5);
    if (!e.taux) continue;
    const n = contamines(ile), soignes = Math.min(n, lits(ile)), morts = Math.round(soignes * 0.01 + (n - soignes) * 0.04);
    ile.pop = Math.max(0, ile.pop - morts); e.morts += morts; ile.bonheur = Math.max(0, ile.bonheur - 20 * e.taux);
    const sains = Math.max(0, 1 - e.taux - e.immun), r = V.r * 0.97 ** (m.mois - V.debut) * (M.confinement ? 0.5 : 1) * (1 - 0.25 * (ile._t?.educ?.soin || 0));
    e.immun += e.taux; e.taux = Math.min(sains, e.taux * r * sains); e.pic = Math.max(e.pic, e.taux);
    if (e.taux >= 0.03) ile.evts.epidemie = 1; // (l'opinion : politique.js)
    if (e.taux < FIN) { e.taux = 0; e.fini = true; ile.mesures = {}; N(`${V.nom} : l’épidémie est finie. ${e.morts} mort${e.morts > 1 ? 's' : ''}, jusqu’à ${Math.round(e.pic * 100)} % de malades ; les mesures sont levées`, 'bon', ile.id); }
  }
  for (const b of m.iles) {
    if (b.epidemie.taux || b.epidemie.fini || b.epidemie.immun >= 0.6) continue;
    const risque = m.iles.reduce((s, a) => s + (avant[a.id] ? avant[a.id] * ({ ferry: 4, cargo: 2 }[liee(a, b)] || 0.7) * (portsFermes(a) || portsFermes(b) ? 0.1 : 1) : 0), 0);
    if (risque && A() < Math.min(0.8, risque)) infecter(m, N, b);
  }
  if (!m.iles.some(i => i.epidemie.taux)) { for (const i of m.iles) { delete i.epidemie; i.mesures = {}; } delete m.epidemie; m.finEpidemie = m.mois; N('L’épidémie a quitté l’archipel : les ports rouvrent partout', 'bon'); }
}
function infecter(m, N, ile) {
  ile.epidemie.taux = DEBUT; m.evenements.push({ type: 'epidemie', ile: ile.id, c: ile.quartiers[0].c });
  if (ile.id === m.joueur) N(`${m.epidemie.nom} : premiers malades chez vous ! Fermer les ports, confiner, vacciner : à vous de choisir (onglet Besoins)`, 'mal', ile.id);
  else N(`${m.epidemie.nom} : premiers malades à ${ile.nom}`, 'info');
}

// Le Trésorier : impôts, budget des services, emprunts, remboursements, réparations, mode survie (spécification des IA, § 5).
// choixTresorier est PUR (le conseiller du joueur le fait tourner sans agir) ; tresorier exécute ses propositions.
import { TYPES, FAILLITE } from '../donnees.js';
import * as G from '../gestion.js';
import { clamp, reconstruire, renover, reparer, usure, coutRenovation, ameliorer, demolir, coutAmelioration, demandeRCI } from '../simulation.js';
import { genes, reserve, revenuNet, reglages, penser } from './dirigeants.js';
import { reserveCrise, budgetCrise } from './crise.js';

/** « Riche » (rend aux habitants, plusieurs chantiers) : 40 000 € + 30 000 € × prudence. */
export const riche = (m, ile) => 40000 + 30000 * genes(m, ile).prudence;
/** Le plafond d'emprunt accepté par le dirigeant (dette comprise) : 50 000 € × (1,2 − prudence). */
export const plafondIA = (m, ile) => 50000 * (1.2 - genes(m, ile).prudence);
/** Le taux d'emprunt maximal accepté (%) : 5 % + 6 % × (1 − prudence). */
export const tauxMax = (m, ile) => 5 + 6 * (1 - genes(m, ile).prudence);
/** Mode survie : sous −20 000 €, dette comprise comme pour la faillite (−30 000 €). */
export const survie = () => FAILLITE * 2 / 3; // (avant la faillite : −20 000 € pour −30 000, −6 667 € pour −10 000)
export const enSurvie = (ile) => ile.tresor < 0 && ile.tresor - G.detteDe(ile) < survie();

const fmt = (n) => Math.round(n).toLocaleString('fr-FR');
const VITAUX = ['energie', 'aqueduc', 'dessalement', 'hopital'];
/** Ordre de réparation : énergie, eau, hôpital, police-pompiers, logements, puis le reste. */
const rang = (type) => (type === 'energie' ? 0 : type === 'aqueduc' || type === 'dessalement' ? 1 : type === 'hopital' ? 2 : type === 'securite' ? 3 : TYPES[type].genre === 'habitat' ? 4 : 5);
const PROTEGES = ['sante', 'securite']; // (épargnés par les coupes d'un dirigeant prudent)
/** L'ordre des coupes : l'agressif d'abord l'éducation (le jeu n'a pas de budget « loisirs »), le prudent d'abord les transports. */
const ordreCoupes = (g) => (g.agressivite > 0.5 ? ['education', 'transports', 'sante', 'securite', 'dechets', 'reseaux']
  : g.prudence >= 0.7 ? ['transports', 'education', 'dechets', 'reseaux', 'sante', 'securite'] : ['transports', 'education', 'sante', 'securite', 'dechets', 'reseaux']);
/** Part des logements sans santé, sécurité ou éducation (pour savoir quel service renforcer). */
function nonCouverts(ile) {
  const hab = (ile._t?.actifs || []).filter(q => TYPES[q.type].genre === 'habitat'), n = Math.max(1, hab.length);
  return { sante: hab.filter(q => !(q.recu?.sante > 0)).length / n, securite: hab.filter(q => !(q.recu?.securite > 0)).length / n, education: hab.filter(q => !q._eq?.ecole).length / n };
}
/** Une ruine encore utile au Bâtisseur : un équipement, ou une zone que la demande réclame. */
function utile(ile, type) {
  if (!TYPES[type].croit) return true;
  const d = demandeRCI(ile), g = TYPES[type].genre;
  return (g === 'habitat' ? d.r : g === 'commerce' ? d.c : d.i) > 0 || type === 'agricole' && (ile.ratio?.alimentation ?? 2) < 1;
}

/** Ce que ferait le Trésorier ce mois-ci, sans rien modifier : [{ action ('impots', 'budget', 'rembourser', 'reparer', 'renover', 'demolir'), …, raison }],
 *  dans l'ordre d'exécution. */
export function choixTresorier(m, ile) {
  const g = genes(m, ile), R = reserve(m, ile) + reserveCrise(m, ile), net = revenuNet(ile), RI = riche(m, ile), survie = enSurvie(ile), res = [];
  // les impôts (5 à 15 %), un point par mois au plus ; une grève bloque toute hausse
  const triste = ile.bonheur < 45 + 10 * (1 - g.economie), greve = !!ile.evts?.greve;
  let d = 0, pourquoi = '';
  if (survie) { d = Math.sign(13 - ile.taux); pourquoi = `Mode survie (trésor ${fmt(ile.tresor)} €) : impôts vers 13 %`; }
  else if ((ile.tresor < R || (net < 0 && ile.tresor < RI)) && !(triste && ile.tresor >= 0)) { d = 1; pourquoi = ile.tresor < R ? `Le trésor (${fmt(ile.tresor)} €) est sous la réserve de ${fmt(R)} €` : `Le budget perd ${fmt(-net)} € par mois`; }
  else if (triste) { d = -1; pourquoi = `Le bonheur (${Math.round(ile.bonheur)}) est bas : on allège les impôts`; }
  else if (ile.tresor > RI && ile.bonheur < 70) { d = -1; pourquoi = `Le trésor dépasse ${fmt(RI)} € : on rend aux habitants`; }
  else if (ile.bonheur > 70 && g.economie > 0.6) { d = 1; pourquoi = 'Tout va bien : on encaisse un peu plus'; }
  if (d > 0 && greve) { d = 0; pourquoi = ''; }
  const taux = clamp(ile.taux + d, 5, 15);
  if (taux !== ile.taux) res.push({ action: 'impots', taux, raison: `${pourquoi} : impôts ${ile.taux} → ${taux} %` });
  // le budget des 6 services (50 à 150 %)
  const B = ile.budget || {}, crise = budgetCrise(m, ile), r = ile.ratio || {}, ordre = ordreCoupes(g), nc = nonCouverts(ile);
  const vital = (s) => (s === 'reseaux' ? Math.min(r.elec ?? 2, r.eau ?? 2) : s === 'dechets' ? r.dechets ?? 2 : 2); // (couper 10 % ne doit pas faire passer sous 100 %)
  const renforce = !survie && ile.tresor > RI ? ['sante', 'securite', 'education'].filter(s => nc[s] > 0.05 && (B[s] ?? 1) < 1.5).sort((a, b) => nc[b] - nc[a])[0] : null;
  for (const [k, s] of ordre.entries()) {
    const b = B[s] ?? 1; let v = b, raison = '';
    if (survie) { v = vital(s) < 1 ? Math.max(b, 1) : 0.8; raison = 'Mode survie : services à 80 %'; }
    else if (vital(s) < 1 && b < 1) { v = b + 0.1; raison = 'Un besoin vital passe sous 100 % : on rétablit le service'; }
    else if (ile.tresor < R && !(g.prudence > 0.6 && PROTEGES.includes(s)) && vital(s) > 1.12 && b > (net < 0 ? 0.5 : 0.8) + 0.01 && (k === 0 || (B[ordre[k - 1]] ?? 1) < 1)) { v = b - 0.1; raison = `Trésor sous la réserve : on coupe d'abord ${G.SERVICES[ordre[0]].toLowerCase()}`; } // (en cascade dans l'ordre ; revenu positif : pas sous 80 %)
    else if (s === renforce) { v = b + 0.1; raison = `Trésor confortable : ${Math.round(nc[s] * 100)} % des logements sans ce service`; }
    else if (crise[s] && b < crise[s]) { v = b + 0.1; raison = crise.raison; }
    else if (b !== (crise[s] || 1) && (b > (crise[s] || 1) || ile.tresor >= 1.5 * R) && s !== renforce && !(b > 1 && ile.tresor > RI)) { v = b + clamp((crise[s] || 1) - b, -0.1, 0.1); raison = 'Retour à la normale'; } // (on ne rétablit qu'avec de la marge)
    v = Math.round(clamp(v, 0.5, 1.5) * 20) / 20;
    if (v !== b) res.push({ action: 'budget', service: s, valeur: v, raison: `${G.SERVICES[s]} ${Math.round(b * 100)} → ${Math.round(v * 100)} % : ${raison}` });
  }
  // le remboursement anticipé : trésor > « riche » + 2 × capital restant (le très prudent dès 1,2 ×)
  let t = ile.tresor;
  for (const p of ile.prets || []) {
    const cout = G.coutRemboursement(p);
    if (!survie && t > RI + (g.prudence >= 0.9 ? 1.2 : 2) * p.reste && t >= cout) { t -= cout; res.push({ action: 'rembourser', id: p.id, cout, raison: `Trésor de ${fmt(t + cout)} € : on solde le prêt (${fmt(cout)} €)` }); }
  }
  // les réparations et reconstructions, dans l'ordre ; un quartier vital dès que trésor > coût + réserve, les autres dès coût × k + réserve
  const k = g.agressivite > 0.5 ? 2 : 4; // (l'agressif répare vite)
  const abimes = ile.quartiers.filter(q => q.degats > 0 || (q.etat === 'ruine' && utile(ile, q.type))).sort((a, b) => rang(a.type) - rang(b.type) || b.niveau - a.niveau);
  for (const q of abimes) {
    const ruine = q.etat === 'ruine', cout = ruine ? Math.round(TYPES[q.type].cout * 0.4) : G.coutReparation(q), vit = VITAUX.includes(q.type);
    if (survie && !vit) continue;
    const manque = (ile.ratio?.[q.type === 'energie' ? 'elec' : 'eau'] ?? 2) < 1 && q.type !== 'hopital'; // (urgence vitale : sans attendre la réserve)
    if (t <= (vit ? cout : cout * k) + (manque ? 0 : R)) continue;
    t -= cout;
    const plusBeau = g.economie > 0.8 && !ruine && !TYPES[q.type].croit && q.type !== 'centre' && q.niveau < 3 && t > coutAmelioration(q) + RI / 2; // (la Bâtisseuse rebâtit plus beau)
    if (plusBeau) t -= coutAmelioration(q);
    res.push({ action: 'reparer', c: q.c, ruine, cout, ameliorer: plusBeau, raison: `${ruine ? 'Reconstruire' : 'Réparer'} ${TYPES[q.type].nom.toLowerCase()} (${fmt(cout)} €)${vit ? ', quartier vital' : ''}${plusBeau ? ', et l’améliorer' : ''}` });
  }
  // un vieux quartier remis à neuf, un par mois au plus, le plus usé d'abord (vie.js)
  const vieux = !survie && ile.quartiers.filter(q => q.etat === 'actif' && usure(q) >= 0.4).sort((a, b) => usure(b) - usure(a))[0], cout = vieux && coutRenovation(vieux);
  if (vieux && t > cout * 2 + R) { t -= cout; res.push({ action: 'renover', c: vieux.c, type: vieux.type, cout, raison: `${TYPES[vieux.type].nom} a plus de 25 ans : remis à neuf, ses loyers et ses impôts remontent` }); }
  // mode survie : on démolit les équipements à l'abandon (ils coûtent leur entretien sans rien rendre)
  if (survie) for (const q of ile.quartiers) if (q.etat === 'friche' && !TYPES[q.type].croit) res.push({ action: 'demolir', c: q.c, raison: `Mode survie : ${TYPES[q.type].nom.toLowerCase()} à l’abandon démoli (entretien économisé)` });
  return res;
}

/** Exécute le Trésorier ; true : l'île ne fait rien d'autre ce mois-ci (pause de la difficulté, mode survie, réserve à garder). */
export function tresorier(m, ile) {
  for (const p of choixTresorier(m, ile)) {
    let e = '';
    if (p.action === 'impots') ile.taux = p.taux;
    else if (p.action === 'budget') e = G.fixerBudget(ile, p.service, p.valeur);
    else if (p.action === 'rembourser') e = G.rembourser(m, ile, p.id);
    else if (p.action === 'demolir') e = demolir(m, ile, p.c);
    else if (p.action === 'reparer') { e = p.ruine ? reconstruire(m, ile, p.c) : reparer(m, ile, p.c); if (!e && p.ameliorer) ameliorer(m, ile, p.c); }
    else if (p.action === 'renover') e = renover(m, ile, p.c);
    penser(m, ile, 'tresorier', e ? `${p.raison} : ${e}` : p.raison, !!e);
  }
  const P = reglages(m).pause, r = ile.ratio || {}, vital = Math.min(r.elec ?? 2, r.eau ?? 2, r.dechets ?? 2) < 1;
  if (P > 0 && m.mois % P === 0) return true;
  if (enSurvie(ile)) { penser(m, ile, 'tresorier', `Mode survie : aucune dépense non vitale (trésor ${fmt(ile.tresor)} €, faillite à ${fmt(FAILLITE)} €)`, true); return true; }
  const extra = reserveCrise(m, ile);
  if (extra && ile.tresor < reserve(m, ile) + extra && !vital) { penser(m, ile, 'tresorier', `Crise annoncée : on garde ${fmt(reserve(m, ile) + extra)} € de réserve`, true); return true; }
  return ile.tresor < 1500 && !vital; // (presque à sec : on attend, sauf un besoin vital)
}

/** Pourquoi refuser un emprunt pour une dépense `cout` (urgence 0 à 1, gain mensuel attendu) : '' s'il est accepté (les 4 conditions). Pur. */
export function refusEmprunt(m, ile, cout, urgence = 0, gain = 0) {
  const montant = clamp(Math.ceil((cout + reserve(m, ile) - ile.tresor) / 1000) * 1000, 5000, 50000), o = G.offreEmprunt(m, ile, montant, 60), net = revenuNet(ile), P = plafondIA(m, ile);
  if (!(urgence > 0.5 || gain * 36 >= cout)) return 'ni urgent ni assez rentable';
  if (o.raison) return o.raison;
  if (G.detteDe(ile) + montant > P) return `au-delà du plafond du dirigeant (${fmt(P)} €)`;
  if (!(o.mensualite < 0.25 * net)) return `mensualité de ${fmt(o.mensualite)} € pour un revenu net de ${fmt(net)} €`;
  if (ile.bonheur < 45) return 'bonheur trop bas';
  if ((ile.prets || []).some(p => p.reste > P / 2)) return 'un autre prêt pèse déjà lourd';
  if (o.taux > tauxMax(m, ile)) return `taux de ${o.taux} % au-dessus de ${tauxMax(m, ile).toFixed(1)} %`;
  return '';
}
/** Le Bâtisseur demande un emprunt pour une dépense `cout` : emprunte (60 mois) et rend true si le Trésorier l'accepte. */
export function accepterEmprunt(m, ile, cout, urgence = 0, gain = 0) {
  if (enSurvie(ile)) return false;
  const refus = refusEmprunt(m, ile, cout, urgence, gain);
  const montant = clamp(Math.ceil((cout + reserve(m, ile) - ile.tresor) / 1000) * 1000, 5000, 50000);
  const e = refus || G.emprunter(m, ile, montant, 60);
  penser(m, ile, 'tresorier', e ? `Emprunt refusé (${fmt(cout)} €) : ${e}` : `Emprunt de ${fmt(montant)} € sur 60 mois à ${ile.prets.at(-1).taux} %`, !!e);
  return !e;
}

/** Le risque d'une dépense pour le conseiller : '' ou une phrase (« Votre trésor passera sous 0 € dans 4 mois »). Pur. */
export function risque(m, ile, cout) {
  const h = reglages(m).horizon, net = revenuNet(ile), R = reserve(m, ile), quand = (s) => { for (let k = 0; k <= h; k++) if (ile.tresor - cout + k * net < s) return k; return -1; };
  const k0 = quand(0), kR = quand(R);
  if (k0 >= 0) return k0 ? `Votre trésor passera sous 0 € dans ${k0} mois` : 'Votre trésor passerait sous 0 € tout de suite';
  if (kR >= 0) return `Votre trésor passera${kR ? '' : 'it'} sous la réserve de prudence (${fmt(R)} €)${kR ? ` dans ${kR} mois` : ''}`;
  return '';
}

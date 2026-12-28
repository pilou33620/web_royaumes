// ─────────────────────────────────────────────────────────────
//  Le conseiller du joueur (spécification des IA, options) : le cerveau tourne sur l'île du joueur SANS AGIR.
//  Le style choisi (ile._conseil) donne ses gènes à l'île le temps du calcul ; le Bâtisseur, le Trésorier et le Négociant
//  proposent, le conseiller garde les 3 meilleures actions et leur raison, et signale les dépenses que la prévision refuserait.
//  Sans ces IA : des conseils tirés des besoins, pesés comme le cerveau (0,4 + priorité / max + 2,5 × urgence).
// ─────────────────────────────────────────────────────────────
import { TYPES, ROUTE, ARRETS } from '../donnees.js';
import { clamp, demandeRCI, coutAmelioration } from '../simulation.js';
import { DIRIGEANTS, priorites, reserve, revenuNet, peutDepenser, reglages } from './dirigeants.js';
import { verrou } from '../stades.js';
import * as B from './batisseur.js';
import * as T from './tresorier.js';
import * as N from './negociant.js';

const fmt = (n) => Math.round(n).toLocaleString('fr-FR'), pct = (x) => `${Math.round(Math.min(x || 0, 2) * 100)} %`;
const nomType = (t) => TYPES[t]?.nom || t;
/** Le texte court d'une proposition des IA (sa phrase si elle en a une). */
const TEXTE = {
  construire: (p) => `Bâtir : ${nomType(p.type)}`, ameliorer: (p) => `Améliorer : ${nomType(p.type)}`, route: () => 'Poser une route',
  impots: (p) => (p.taux != null ? `Impôts à ${p.taux} %` : 'Revoir les impôts'), budget: (p) => `Budget ${p.service || 'des services'}${p.valeur != null ? ` à ${Math.round(p.valeur * 100)} %` : ''}`,
  emprunt: (p) => `Emprunter${p.montant ? ` ${fmt(p.montant)} €` : ''}`, rembourser: () => 'Rembourser un prêt', reparer: (p) => `Réparer${p.type ? ' : ' + nomType(p.type) : ''}`,
  renover: (p) => `Rénover : ${nomType(p.type)}`, contrat: (p) => `Signer un contrat${p.res ? ` (${p.res})` : ''}`, ferry: () => 'Ouvrir une ligne de ferry',
  arret: (p) => `Poser : ${ARRETS[p.genre]?.nom || 'un arrêt'}`, demolir: () => 'Démolir un quartier à l’abandon',
};
/** Ce que coûte une proposition (0 : rien à dépenser). */
const coutDe = (ile, p) => p.cout ?? (p.action === 'construire' ? TYPES[p.type]?.cout || 0 : p.action === 'ameliorer' ? coutAmelioration(ile.quartiers.find(q => q.c === p.c) || { type: p.type, niveau: 1 }) : p.action === 'route' ? ROUTE.cout : 0);

/** Les conseils pour l'île `ile` dans le style `style` (clé de DIRIGEANTS) : au plus 3 { texte, raison, action?, risque? }. Ne modifie rien. */
export function conseils(m, ile, style = 'batisseuse') {
  if (!DIRIGEANTS[style]) style = 'batisseuse';
  const graine = m.alea; // (le hasard léger des IA tire dans la graine : on la remet, la partie ne voit rien)
  Object.defineProperty(ile, '_conseil', { value: style, configurable: true, writable: true });
  try {
    const listes = [B.choixBatisseur?.(m, ile), T.choixTresorier?.(m, ile), N.choixNegociant?.(m, ile)].map(l => (Array.isArray(l) ? l.filter(p => p?.raison) : []));
    const l = [];
    for (let k = 0; l.length < 3 && listes.some(x => x[k]); k++) for (const x of listes) if (x[k] && l.length < 3) l.push(x[k]); // (à tour de rôle : la meilleure de chaque IA)
    const res = l.length ? l.map(p => ({ texte: p.texte || TEXTE[p.action]?.(p) || String(p.action), raison: p.raison, action: p })) : besoins(m, ile);
    for (const c of res) { const r = c.action && risque(m, ile, coutDe(ile, c.action)); if (r) c.risque = r; }
    return res;
  } finally { delete ile._conseil; m.alea = graine; }
}
/** '' ou la phrase qui signale une dépense que la prévision refuserait (celle du Trésorier, sinon celle du socle). */
function risque(m, ile, cout) {
  if (!cout) return '';
  const r = T.risque?.(m, ile, cout);
  if (typeof r === 'string') return r;
  if (cout > ile.tresor) return `Trop cher pour l’instant (${fmt(cout)} €) : mettez de côté pour lui plutôt que de dépenser ailleurs`;
  return peutDepenser(m, ile, cout) ? '' : `Dépense risquée : le trésor passerait sous la réserve de ${fmt(reserve(m, ile))} € d’ici ${reglages(m).horizon} mois`;
}

/** Le repli : les besoins de l'île (0 à 1, formules du Bâtisseur), pesés par les priorités du style ; les 3 plus forts. */
function besoins(m, ile) {
  const r = ile.ratio || {}, b = (x) => clamp(x, 0, 1), d = ile._t ? demandeRCI(ile) : { r: 0, c: 0, i: 0 }, t = ile._t || {};
  const a = (type) => ile.quartiers.some(q => q.type === type), net = revenuNet(ile), res = reserve(m, ile), P = priorites(m, ile), max = Math.max(...Object.values(P));
  const bati = (type, tag, u, raison) => ({ tag, u, texte: `Bâtir : ${nomType(type)}`, raison, action: { action: 'construire', type } });
  const l = [
    bati('energie', 'infrastructure', b((1.15 - r.elec) / 0.5), `L’électricité est à ${pct(r.elec)} : une zone énergétique près du centre`),
    bati(a('aqueduc') && !a('dessalement') ? 'dessalement' : 'aqueduc', 'infrastructure', b((1.15 - r.eau) / 0.5), `L’eau est à ${pct(r.eau)} : ${a('aqueduc') ? 'du dessalement sur la côte' : 'un château d’eau près du centre'}`),
    bati('dechets', 'infrastructure', b((1.1 - r.dechets) / 0.5), `Les déchets sont traités à ${pct(r.dechets)} : un pôle déchets à l’écart des logements`),
    bati('residentiel', 'expansion', b(d.r), 'Des logements sont demandés : un quartier résidentiel loin des nuisances'),
    bati(d.c >= d.i ? 'commerce' : 'industrie', 'economie', b(Math.max(d.c, d.i)) * 0.8, `Des emplois sont demandés : une zone ${d.c >= d.i ? 'commerciale' : 'industrielle'}`),
    bati('agricole', 'economie', ile._meteo?.saison === 'hiver' ? 0 : b((1 - (r.alimentation ?? 1)) / 0.5) * 0.7, `L’alimentation est à ${pct(r.alimentation)} : un quartier agricole sur terre fertile`),
    bati('parc', 'bonheur', b((68 - ile.bonheur) / 25) * 0.8, `Le bonheur est à ${Math.round(ile.bonheur)} : un parc près des logements`),
    bati('epuration', 'infrastructure', ile.pop > 2000 ? b((0.95 - (ile.traite ?? 1)) * 3) : 0, `Seuls ${pct(ile.traite ?? 1)} des égouts sont traités : une station d’épuration`),
    bati('port', 'commerce', a('port') ? 0 : 0.3, 'Pas encore de port : ferries, contrats et touristes passent par lui'),
    bati('campus', 'science', a('campus') || ile.pop < 2000 ? 0 : 0.3, 'Pas de campus : la recherche et le niveau 3 des logements en ont besoin'),
    bati('securite', 'defense', a('securite') || ile.pop < 3000 ? 0 : 0.3, 'Personne ne protège la ville : police et pompiers avant la prochaine catastrophe'),
    bati('transports', 'infrastructure', b(((t.congestion ?? 0) - 0.8) / 0.4) * 0.5, `Les routes sont chargées à ${pct(t.congestion)} : un pôle de transports`),
  ].filter(c => c.u > 0.05 && !verrou(ile, c.action.type) && !ile.quartiers.some(q => q.type === c.action.type && q.etat === 'chantier'));
  if (ile.tresor < res || net < 0) l.push({ tag: 'economie', u: ile.tresor < res ? 0.8 : 0.5, texte: `Impôts à ${Math.min(15, ile.taux + 1)} %`, raison: net < 0 ? `Vous perdez ${fmt(-net)} € par mois : un point d’impôt de plus` : `Le trésor est sous la réserve de ${fmt(res)} € : un point d’impôt de plus`, action: { action: 'impots', taux: Math.min(15, ile.taux + 1) } });
  else if (ile.bonheur < 45 && ile.taux > 8) l.push({ tag: 'bonheur', u: 0.6, texte: `Impôts à ${ile.taux - 1} %`, raison: `Le bonheur est à ${Math.round(ile.bonheur)} : un point d’impôt de moins`, action: { action: 'impots', taux: ile.taux - 1 } });
  return l.map(c => ({ ...c, s: c.u * (0.4 + (P[c.tag] || 0.5) / max + 2.5 * c.u) })).sort((x, y) => y.s - x.s).slice(0, 3).map(({ texte, raison, action }) => ({ texte, raison, action }));
}

// ─────────────────────────────────────────────────────────────
//  Simulation de ville : l'environnement. Fonctions sur l'état du monde, appelées par simulation.js (calculer, demolir, peutConstruire, avancer).
//  L'air (poussé par le vent, accumulé), l'eau (rejets → fleuve → mer), les sols pollués qui durent, la santé, le CO₂.
//  Conventions :
//   · m.vent = { angle, force } : angle en radians, 0 = le vent souffle VERS le nord (−z du moteur), sens horaire (π/2 : vers l'est, +x) ;
//     force de 0 à 1. Dominant d'ouest (il souffle vers l'est, angle ≈ π/2) ; il tourne parfois, plus souvent l'hiver et l'été.
//   · m.env = { air, eau, sol, depol } : par index de case, creux (les cases à zéro n'y sont pas). air : stock de pollution de l'air
//     (en points de voisinage, cases des îles) ; eau : stock de pollution de l'eau (cases de fleuve et de mer) ; sol : 0 à 1 ;
//     depol : mois de dépollution restants. Les stocks tendent vers la valeur du mois : +20 % de l'écart par mois en montant, 5 % en descendant.
//   · Égouts : chaque station d'épuration en service traite les égouts de 12 000 habitants par niveau, pour toute l'île (un réseau) ;
//     le reste part de chaque quartier habité vers l'eau la plus proche. Les usines, le port et les déchets rejettent aussi (REJETS).
//   · Rejet en c : il gagne le fleuve ou la mer le plus proche (6 cases au plus, −20 % par case de terre), descend le fleuve vers la mer
//     la plus proche le long du fleuve (−7 % par case), puis s'étale en mer (×0,55 par case, 4 cases).
// ─────────────────────────────────────────────────────────────
import { TYPES, NATURE_EFFACE } from './donnees.js';
import * as Conseil from './conseil.js';
import * as Choix from './choix.js';

export const ENV = { monte: 0.2, descend: 0.05, vent: 0.5, epuration: 12000, egouts: 0.5, solDecroit: 0.99, solMax: 0.3, solCadre: 10 };
/** Rejets dans l'eau par mois : base × niveau, spécialité en plus (clé `base~spécialité`). */
export const REJETS = { industrie: 1, port: 0.4, dechets: 0.5, 'industrie~chimie': 2.5, 'industrie~electronique': 1.5, 'port~conteneurs': 0.8, 'port~chantier': 1.5, 'port~peche': 0.3, 'dechets~decharge': 1.5 };
/** Les engrais des quartiers agricoles au niveau 2 (sans l'agriculture biologique) : rejets dans l'eau, et sol pollué chaque mois (vers
 *  sol / (1 − solDecroit) = 0,35 à la longue, au-delà du seuil où l'on ne bâtit plus de logements : solMax). */
export const ENGRAIS = { eau: 1.5, sol: 0.0035 };
export const engrais = (q, ids) => q.type === 'agricole' && q.niveau === 2 && !ids.includes('bio');
/** CO₂ (kt par mois) : base × niveau, spécialité en plus ; et le trafic (camions reçus, voitures des habitants). */
export const CO2 = { agricole: 0.1, 'agricole~elevage': 1, energie: 0.5, industrie: 1, port: 1, aerodrome: 3, 'energie~thermique': 8, 'dechets~incinerateur': 2, 'dechets~decharge': 2, 'dechets~methanisation': -1, 'industrie~chimie': 2, 'aerodrome~hub': 3, 'aerodrome~lowcost': 2, 'aerodrome~fret': 2, 'port~conteneurs': 1, 'port~croisieres': 2 };
/** Le sol pollué laissé par une démolition (0 à 1) : base × niveau, spécialité en plus. */
export const SOL = { industrie: 0.15, dechets: 0.3, 'industrie~chimie': 0.6, 'industrie~electronique': 0.2, 'dechets~decharge': 0.6, 'dechets~incinerateur': 0.2, 'energie~thermique': 0.5, 'energie~nucleaire': 0.9, 'port~chantier': 0.3 };
const SENSIBLES_SOL = ['habitat', 'soin', 'savoir'];

const r3 = (x) => Math.round(x * 1000) / 1000, r1 = (x) => Math.round(x * 10) / 10, bas = (x, k) => Math.floor(x * k + 1e-6) / k; // (arrondi vers le bas en descente : sinon un stock reste bloqué)
const somme = (T, type, niveau, ids) => (T[type] || 0) * niveau + ids.reduce((s, id) => s + (T[`${type}~${id}`] || 0), 0);
const actives = (q) => (q.specs || []).slice(0, q.niveau >= 3 ? 2 : q.niveau >= 2 ? 1 : 0);
/** L'état de l'environnement (créé au premier appel). */
export function etat(m) {
  m.env ??= { air: {}, eau: {}, sol: {}, depol: {} };
  m.vent ??= { angle: Math.PI / 2, force: 0.5 };
  return m.env;
}

// ── La géographie de l'eau (calculée une fois par carte) ─────
function geo(m) {
  const carte = m.carte; if (carte._geo) return carte._geo;
  const C = carte.cases, mer = (c) => c.mer ?? false, d = new Map(), file = [];
  // le fleuve descend vers la mer la plus proche le long du fleuve (un fleuve qui traverse une île a deux bouches)
  for (const c of C) if (c.fleuve && (mer(c) || c.v.some(n => mer(C[n])))) { d.set(c.i, 0); file.push(c.i); }
  for (let k = 0; k < file.length; k++) for (const n of C[file[k]].v) if (C[n].fleuve && !d.has(n)) { d.set(n, d.get(file[k]) + 1); file.push(n); }
  const aval = new Map();
  for (const [i, x] of d) if (!mer(C[i])) aval.set(i, x === 0 ? C[i].v.find(n => mer(C[n])) : C[i].v.find(n => d.get(n) === x - 1));
  // la mer « devant » chaque île (3 cases), pour savoir qui l'on salit
  const proche = new Map(), f2 = [];
  for (const c of C) if (c.ile >= 0 && !mer(c)) { proche.set(c.i, [c.ile, 0]); f2.push(c.i); }
  for (let k = 0; k < f2.length; k++) { const [ile, x] = proche.get(f2[k]); if (x < 3) for (const n of C[f2[k]].v) if (mer(C[n]) && !proche.has(n)) { proche.set(n, [ile, x + 1]); f2.push(n); } }
  Object.defineProperty(carte, '_geo', { value: { aval, proche, exutoire: new Map(), etale: new Map() }, enumerable: false, writable: true });
  return carte._geo;
}
/** Les cases à distance ≤ R de c (anneaux du voisinage hexagonal) : [[case, distance]…]. */
function anneaux(C, c, R, filtre = () => true) {
  const out = [[c, 0]], vu = new Set([c]);
  for (let k = 0; k < out.length; k++) { const [i, d] = out[k]; if (d < R) for (const n of C[i].v) if (!vu.has(n) && filtre(C[n])) { vu.add(n); out.push([n, d + 1]); } }
  return out;
}
/** Où va un rejet posé en c : [case de fleuve ou de mer, distance], ou null (tout s'infiltre). */
function exutoire(m, G, c) {
  if (G.exutoire.has(c)) return G.exutoire.get(c);
  const C = m.carte.cases, e = anneaux(C, c, 6).find(([i]) => C[i].fleuve || C[i].mer) || null;
  G.exutoire.set(c, e); return e;
}
function deverser(m, G, c, L, eauI, ile, depot) {
  const C = m.carte.cases, e = exutoire(m, G, c); if (!e || L <= 0) return;
  let [i, d] = e, x = L * 0.8 ** d;
  for (let k = 0; C[i].fleuve && !C[i].mer && k < 200; k++) { eauI.set(i, (eauI.get(i) || 0) + x); x *= 0.93; i = G.aval.get(i); if (i == null) return; } // (un fleuve sans bouche garde tout)
  if (!G.etale.has(i)) G.etale.set(i, anneaux(C, i, 4, (n) => n.mer));
  for (const [s, ds] of G.etale.get(i)) {
    const v = x * 0.55 ** ds; eauI.set(s, (eauI.get(s) || 0) + v);
    const p = G.proche.get(s); if (p && p[0] !== ile) { depot[ile] ??= {}; depot[ile][p[0]] = (depot[ile][p[0]] || 0) + v; }
  }
}
const tendre = (stock, inst) => {
  for (const k in stock) if (!inst.has(+k)) inst.set(+k, 0);
  for (const [k, x] of inst) { const s = stock[k] || 0, v = x > s ? Math.round((s + (x - s) * ENV.monte) * 100) / 100 : Math.max(Math.round(x * 100) / 100, bas(s + (x - s) * ENV.descend, 100)); if (v >= 0.02) stock[k] = v; else delete stock[k]; }
};

// ── Lu par calculer ──────────────────────────────────────────
/** La pollution de l'air de l'île ce mois-ci, poussée par le vent : Map case → points (cases de l'île). sources : [[case, intensité, rayon]…].
 *  Sous le vent, la distance compte pour d / (1 + 0,5·force·cos θ) et l'intensité ×(1 + 0,25·force·cos θ) : plus fort et plus loin ; au vent, l'inverse. */
export function champAir(m, ile, sources) {
  const C = m.carte.cases, { angle, force } = (etat(m), m.vent), wx = Math.sin(angle), wz = -Math.cos(angle), out = new Map();
  for (const [c, I, R] of sources) {
    const s = C[c];
    for (const [i, d] of anneaux(C, c, Math.ceil(R * (1 + ENV.vent * force)))) {
      if (C[i].ile !== ile.id) continue;
      let f = 1;
      if (d > 0) { const n = C[i], cos = ((n.x - s.x) * wx + (n.z - s.z) * wz) / (Math.hypot(n.x - s.x, n.z - s.z) || 1), de = d / (1 + ENV.vent * force * cos); f = (de <= 1 ? 1 : R ? 1 - (de - 1) / R : 0) * (1 + 0.25 * force * cos); }
      if (f > 0) out.set(i, (out.get(i) || 0) + I * f);
    }
  }
  return out;
}
/** La pollution reçue en c pour le cadre de vie : le stock d'air, et les émanations d'un sol pollué. */
export const pollutionRecue = (m, c) => { const E = etat(m); return (E.air[c] || 0) + ENV.solCadre * (E.sol[c] || 0); };
/** La pollution de l'eau au bord de la case c (la plus forte de la case et de ses voisines). */
export function eauProche(m, c) { const E = etat(m).eau, C = m.carte.cases; return Math.max(E[c] || 0, ...C[c].v.map(n => E[n] || 0)); }
/** Ce que l'eau polluée retire à un quartier : multiplicateurs { attrait, prod: { ressource } }, ou null. Plages et loisirs côtiers, port (pêche), dessalement. */
export function effetEau(m, q) {
  const T = TYPES[q.type];
  if (q.type !== 'port' && q.type !== 'dessalement' && !(T.genre === 'loisir' && m.carte.cases[q.c].cote)) return null;
  const e = eauProche(m, q.c); if (!e) return null;
  return { attrait: Math.max(0.3, 1 - 0.12 * e), prod: { alimentation: Math.max(0.2, 1 - 0.15 * e), eau: Math.max(0.4, 1 - 0.08 * e) } };
}

// ── Les sols ─────────────────────────────────────────────────
/** À la démolition d'un quartier : le sol pollué qu'il laisse. */
export function polluerSol(m, q) { const x = somme(SOL, q.type, q.niveau, q.specs || []), E = etat(m); if (x > 0) E.sol[q.c] = r3(Math.min(1, (E.sol[q.c] || 0) + x)); }
/** '' si le sol permet de bâtir ce type en c, sinon la raison. */
export function raisonSol(m, type, c) {
  const E = etat(m);
  if (E.depol[c]) return `Dépollution en cours (encore ${E.depol[c]} mois)`;
  if ((E.sol[c] || 0) > ENV.solMax && SENSIBLES_SOL.includes(TYPES[type].genre)) return `Sol pollué (${Math.round(E.sol[c] * 100)} %) : il faut d’abord le dépolluer`;
  return '';
}
/** Le coût et la durée de la dépollution de la case c. */
export const coutDepollution = (m, ile, c) => { const s = etat(m).sol[c] || 0; return s ? { cout: Math.round(1500 + 6000 * s), mois: Math.ceil(2 + 6 * s) } : { cout: 0, mois: 0 }; };
export function depolluer(m, ile, c, occupee) {
  const E = etat(m), C = m.carte.cases[c], { cout, mois } = coutDepollution(m, ile, c);
  if (!C || C.ile !== ile.id) return 'Hors de votre île';
  if (!cout) return 'Le sol n’est pas pollué';
  if (E.depol[c]) return 'Dépollution déjà en cours';
  if (occupee) return 'Démolissez d’abord ce qui est bâti';
  if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; E.depol[c] = mois; return '';
}

// ── Le mois ──────────────────────────────────────────────────
/** Le mois de l'environnement (après calculer sur chaque île) : stocks d'air et d'eau, sols, santé (ile.malades : retire des habitants et du
 *  bonheur), CO₂ (ile.co2, ile.co2Cumul, ile.malVue), puis le vent du mois suivant. hasard() : le hasard à graine du monde.
 *  Rend { plaintes: [{ de, contre, d }] (à passer à modRel), notes: [{ texte, genre, ile }] (au journal) }. */
export function moisEnvironnement(m, hasard) {
  const E = etat(m), G = geo(m), C = m.carte.cases, plaintes = [], notes = [], j = m.joueur;
  // l'air
  const airI = new Map(); for (const ile of m.iles) for (const [c, x] of ile._air || []) airI.set(c, x);
  tendre(E.air, airI);
  // l'eau : égouts non traités et rejets
  const eauI = new Map(), depot = {};
  for (const ile of m.iles) {
    const t = ile._t, V = t.V, cap = t.actifs.filter(q => q.type === 'epuration').reduce((s, q) => s + q.niveau * ENV.epuration, 0);
    ile.traite = ile.pop ? r3(Math.min(1, cap / ile.pop)) : 1; ile.egouts = r1(ile.pop * (1 - ile.traite) / 1000 * ENV.egouts);
    const hab = t.actifs.filter(q => V.get(q).logement > 0), log = hab.reduce((s, q) => s + V.get(q).logement, 0), k = Math.max(0, 1 + (ile.bonus.pollution || 0));
    for (const q of hab) deverser(m, G, q.c, ile.egouts * V.get(q).logement / log, eauI, ile.id, depot);
    for (const q of t.actifs) { const ids = V.get(q).specs.map(s => s.id); deverser(m, G, q.c, (somme(REJETS, q.type, q.niveau, ids) + (engrais(q, ids) ? ENGRAIS.eau : 0)) * k, eauI, ile.id, depot); }
  }
  tendre(E.eau, eauI);
  // les sols
  const engraisses = new Set(m.iles.flatMap(ile => ile._t.actifs.filter(q => engrais(q, ile._t.V.get(q).specs.map(s => s.id))).map(q => String(q.c))));
  for (const c in E.sol) { if (engraisses.has(c)) continue; const v = bas(E.sol[c] * ENV.solDecroit, 1000); if (v >= 0.01) E.sol[c] = v; else delete E.sol[c]; }
  for (const c of engraisses) E.sol[c] = r3(Math.min(1, (E.sol[c] || 0) * ENV.solDecroit + ENGRAIS.sol)); // (sans le seuil d'effacement : le sol s'encrasse peu à peu)
  for (const c in E.depol) if (--E.depol[c] <= 0) { delete E.depol[c]; delete E.sol[c]; notes.push({ texte: 'Dépollution terminée : le terrain est constructible', genre: 'bon', ile: C[c].ile }); }
  // la santé : l'exposition des habitants (air, eau des rives, sol), soignée par la santé reçue
  for (const ile of m.iles) {
    const t = ile._t, V = t.V, hab = t.actifs.filter(q => V.get(q).logement > 0), log = hab.reduce((s, q) => s + V.get(q).logement, 0) || 1;
    let cible = 0;
    for (const q of hab) {
      const r = q.recu || {}, expo = Math.max(0, (E.air[q.c] || 0) - NATURE_EFFACE * (r.nature || 0)) + 0.5 * eauProche(m, q.c) + 3 * (E.sol[q.c] || 0);
      cible += ile.pop * V.get(q).logement / log * Math.min(0.2, 0.01 * expo) / (1 + 0.4 * Math.max(0, r.sante || 0) * (1 + (ile.bonus.sante || 0))) * (q._eq?.hopital ? 0.6 : 1); // (un hôpital à portée soigne aussi les maux de la pollution)
    }
    ile.malades = Math.round((ile.malades || 0) + (cible - (ile.malades || 0)) * 0.3);
    ile.pop = Math.max(0, ile.pop - Math.round(ile.malades * 0.03)); // (décès et départs)
    ile.bonheur = r1(ile.bonheur - 20 * ile.malades / Math.max(1000, ile.pop));
  }
  // le CO₂
  for (const ile of m.iles) {
    const t = ile._t; let x = t.trafic * 0.5 + ile.pop / 1000 * 0.2;
    for (const q of t.actifs) x += somme(CO2, q.type, q.niveau, t.V.get(q).specs.map(s => s.id));
    ile.co2 = r1(Math.max(0, x + Choix.co2(ile)) * Conseil.co2(m)); ile.co2Cumul = r1((ile.co2Cumul || 0) + ile.co2);
  }
  const moy = m.iles.reduce((s, i) => s + i.co2, 0) / m.iles.length;
  for (const ile of m.iles) {
    const avant = ile.malVue; ile.malVue = ile.co2 > 1.5 * moy && ile.co2 > 15;
    if (ile.malVue) for (const a of m.iles) if (a !== ile) plaintes.push({ de: a.id, contre: ile.id, d: -0.5 });
    if (ile.malVue && !avant && ile.id === j) notes.push({ texte: `Vos émissions de CO₂ (${ile.co2} kt par mois, ${r1(ile.co2 / moy)} fois la moyenne) indignent l’archipel : relations en baisse`, genre: 'mal', ile: j });
  }
  for (const a in depot) for (const b in depot[a]) {
    const x = depot[a][b]; if (x <= 2) continue;
    plaintes.push({ de: +b, contre: +a, d: -Math.min(2, x * 0.2) });
    if (m.mois % 6 === 0 && (+a === j || +b === j)) notes.push({ texte: +a === j ? `Vos rejets souillent la mer de ${m.iles[b].nom} : elle s’en plaint` : `Les rejets de ${m.iles[a].nom} souillent vos côtes`, genre: 'mal', ile: j });
  }
  // le vent du mois prochain : d'ouest, il tourne parfois (plus souvent l'hiver et l'été)
  const s = m.mois % 12, hiver = s === 11 || s <= 1, ete = s >= 5 && s <= 7, tourne = hasard() < (hiver ? 0.35 : ete ? 0.25 : 0.15);
  m.vent = { angle: r3(tourne ? hasard() * 2 * Math.PI : Math.PI / 2 + (hasard() - 0.5) * 0.7), force: r3((hiver ? 0.5 : 0.3) + hasard() * 0.5) };
  return { plaintes, notes };
}

// ── Pour l'interface et le moteur ────────────────────────────
/** L'environnement d'une case : { air (stock), eau (bord de l'eau), sol (0..1), depollution (mois restants, 0 sinon) }. */
export function environnementEn(m, c) { const E = etat(m); return { air: E.air[c] || 0, eau: eauProche(m, c), sol: E.sol[c] || 0, depollution: E.depol[c] || 0 }; }
/** Les cases polluées, pour les visuels du moteur : [{ i, air, eau, sol }], de 0 à 1 (air et eau : 6 points = 1). */
export function pollutionCases(m) {
  const E = etat(m), ids = [...new Set([...Object.keys(E.air), ...Object.keys(E.eau), ...Object.keys(E.sol)].map(Number))].sort((a, b) => a - b);
  return ids.map(i => ({ i, air: Math.min(1, (E.air[i] || 0) / 6), eau: Math.min(1, (E.eau[i] || 0) / 6), sol: Math.min(1, E.sol[i] || 0) })).filter(x => x.air + x.eau + x.sol >= 0.02);
}
/** Une spécialité sans fumées ni CO₂ (l'IA mal vue les préfère). */
export const propre = (s) => !s.voisinage?.pollution && !(CO2[`${s.base}~${s.id}`] > 0);

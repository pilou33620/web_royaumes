// ─────────────────────────────────────────────────────────────
//  Simulation de ville : la simulation, sans rendu (testable sous Node). Un pas = un mois.
//  Le monde : les îles (joueur et IA), leurs quartiers et spécialités, le voisinage, la recherche, les contrats entre îles.
//  Le rendu (jeu.js) lit l'état et le reporte sur le moteur ; il appelle les actions (construire, ameliorer, proposer…).
// ─────────────────────────────────────────────────────────────
import { RES, DEMANDE, VOISINAGE, SENSIBILITE, NATURE_EFFACE, TYPES, ROUTE, ARRETS, TECHS, PROFILS, PROFIL_DE, OBJECTIFS, TRESOR_DEPART, FAILLITE } from './donnees.js';
import { specialitesDe, specialite } from './specialites.js';
import * as G from './gestion.js';
import * as Env from './environnement.js';
import { catastrophes } from './catastrophes.js';
import * as Epi from './epidemies.js';
import * as Gd from './grands_evenements.js'; // idees
import { relever } from './historique.js'; // idees
import { mois as moisMaires } from './maires.js'; // idees
import * as Sec from './secours.js';
import * as Tr from './transports.js'; // transports
import * as P from './politique.js'; // politique
import * as Mil from './militaire.js'; // militaire
import * as Mer from './merveilles.js'; // merveilles
import * as St from './stades.js';
import * as Vie from './vie.js';
import * as Co from './cours.js';
import * as Cl from './climat.js';
import * as Conseil from './conseil.js';
import * as Choix from './choix.js';
import * as Nuit from './nuit.js';
import * as Faune from './faune.js';
import * as Et from './etudiants.js';
import * as Lit from './littoral.js';
import * as Coup from './coupures.js';
import * as Fri from './friches.js';
import * as Pe from './peche.js';
import * as Sech from './secheresse.js';
import * as Car from './caractere.js';
import * as Esp from './espace.js';
import * as An from './annee.js';
import { axesPont } from '../engine/hex.js';
import * as IA from './ia/index.js';
import { attribuer } from './ia/dirigeants.js'; // ia
import * as Dir from './ia/dirigeants.js'; // ia
import * as Dip from './ia/diplomate.js'; // ia
export { coutDepollution, pollutionCases, environnementEn, etat as environnement, engrais } from './environnement.js';
export { fixerBudget, emprunter, rembourser, offreEmprunt, plafondEmprunt, coutRemboursement, coutReparation, detteDe, serviceDe, efficacite, SERVICES, DIFFICULTES, CATASTROPHES } from './gestion.js';
export { EXERCICE, aEvacuer, amisSinistres, couverture, coutExercice, danger, entraine, equipes, evacue, evacuer, menaces, raisonAide } from './secours.js';
export { FREQUENCES, BILLETS, CAMIONS, AVENUE, PIETONNE, pietonnes, peutPietonniser, pietonniser, rouvrir, RELAIS, LIGNES, cleLigne, frequenceDe, avenues, coutAvenue, peutElargir, elargir, camionsEn, peutRelais, poserRelais, retirerRelais, reglerBillet, reglerCamions, reglerFrequence } from './transports.js'; // transports
export { MERVEILLES, ETAPES, MOIS_ETAPE, coutEtape, merveilleDe, possibles, avancement, course, refus as refusMerveille, peutPoursuivre, poursuivre, manqueTxt, viaducRelie } from './merveilles.js'; // merveilles
export { STADES, stadeDe, verrou, verrouNiveau } from './stades.js';
export { AGES, LOYER, DELITS, USURE, SUJETS, DEMANDES, causes as causesDelits, alertes as alertesVie, usure, coutRenovation } from './vie.js';
export { COURS, facteur, prix, tendance } from './cours.js';
export { CLIMAT, degres, bilan as bilanClimat } from './climat.js';
export { CONSEIL, REGLES, regle, avis, peutConvaincre, voterRegle, convaincre } from './conseil.js';
export { CHOIX, RYTHME, actives as suitesDe } from './choix.js';
export { NUIT, veille, nuitEn, couvreFeu } from './nuit.js';
export { LITTORAL, seuilMer, menacesMer, coutSurelever, refusSurelever, refusDigue, regate, plages } from './littoral.js';
export { COUPURES, ordre as ordreCoupures } from './coupures.js';
export { USINES, vieilleUsine, refus as refusUsine } from './friches.js';
export { PECHE, bateaux, placesPeche, poisson, prevoir as prevoirPeche } from './peche.js';
export { SECHERESSE, RESTRICTIONS, eauRendue } from './secheresse.js';
export { CARACTERE, CARACTERES, aCaractere, possibles as caracteresPossibles } from './caractere.js';
export { ESPACE, MISSIONS_ESPACE, enOrbite, cout as coutMission, risque as risqueMission, refus as refusMission } from './espace.js';
export { FAUNE, ESPECES, suivi as suiviFaune, visibles as animauxVus } from './faune.js';
export { ETUDIANTS, places as placesEtudiants, attrait as attraitEtudiants, recherche as rechercheEtudiants } from './etudiants.js';
export { MESURES, lits, contamines, coutVaccin, portsFermes, suspendu } from './epidemies.js';
export { effetsMeteo, saison, SAISONS, recolte, soleil, lumiere, cielA } from './gestion.js';
export { UNITES, DEFENSES, MISSIONS, TYPES_UNITE, AGRESSIVITE, vueMilitaire, peutRecruter, coutUnite, maxUnites, unitesPour, peutLancer, lancerMission, rappeler, peutDeclarer, enGuerre, guerresDe, bloque, puissance, forceU, ameliorations, porteeDefense, forceDefense, defenseEn, coutAmeliorationDefense, ameliorerDefense, baseDe, soldats, entretien as entretienArmee } from './militaire.js'; // militaire

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
export const alea = (m) => { m.alea = (Math.imul(m.alea, 1664525) + 1013904223) >>> 0; return m.alea / 4294967296; };
export const cle = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const slots = (q) => (q.usine ? 0 : q.niveau >= 3 ? 2 : q.niveau >= 2 ? 1 : 0);
export const nom = (m, id) => m.iles[id].nom;

// ── L'éducation et la santé ──────────────────────────────────
// Une école (spécialité des quartiers résidentiels) sert son quartier et ses voisins ; un campus ou un centre hospitalier, `portee` cases.
// Un logement passe du niveau 2 au 3 avec une école ET un campus ou un hôpital à portée. Éducation supérieure : école + campus.
// L'industrie de pointe (3e niveau des zones industrielles, spécialités `pointe`) tourne à 50 % sous `qualifies` des logements en éducation supérieure.
export const SILO = 60; // (alimentation 🥖 qu'un quartier à silos garde pour l'hiver)
export const EDUC = { portee: 3, qualifies: 0.3, recherche: 0.5 }, NIVEAUX_EDUC = ['aucune', 'de base', 'supérieure'];
const enService = (ile, serv) => ile.quartiers.filter(q => serv.has(q.c) && !q.eteint && (q.etat === 'actif' || (q.etat === 'chantier' && q.apres))); // (des travaux dans un quartier qui tournait ne ferment pas son école)
const equip = (C, sources, c) => {
  const e = { ecole: false, campus: false, hopital: false };
  for (const s of sources) {
    const d = dist(C[s.c], C[c]);
    if (d <= 1 && s.type === 'residentiel' && s.specs.slice(0, slots(s)).includes('ecole')) e.ecole = true;
    if ((s.type === 'campus' || s.type === 'hopital') && d <= EDUC.portee) e[s.type] = true;
  }
  return e;
};
/** Les équipements à portée de la case c (bâtie ou non) : { ecole, campus, hopital }. */
export const equipementsEn = (m, ile, c) => equip(m.carte.cases, enService(ile, ile._t.serv), c);
/** Le niveau d'éducation d'un logement (calculé par calculer) : 0 aucune, 1 de base, 2 supérieure (NIVEAUX_EDUC). */
export const niveauEducation = (q) => (q._eq?.ecole ? (q._eq.campus ? 2 : 1) : 0);
/** '' si le quartier peut passer au niveau 3 (pour un logement au niveau 2), sinon ce qui lui manque. */
export const raisonNiveau3 = (q) => TYPES[q.type].genre !== 'habitat' || q.niveau !== 2 ? '' : !q._eq?.ecole ? 'il faut une école dans le quartier ou un voisin' : !q._eq.campus && !q._eq.hopital ? 'il faut un campus ou un centre hospitalier à 3 cases au plus' : '';
/** '' si la recherche permet au quartier de passer au niveau suivant (TYPES[…].niveaux[n].tech), sinon ce qui lui manque. */
export const raisonTech = (q, ile) => { const v = St.verrouNiveau(ile, q.niveau + 1); if (v) return v; const t = TYPES[q.type].niveaux?.[q.niveau]?.tech; return t && !ile.techs.includes(t) ? `il faut la recherche « ${TECHS.find(x => x.id === t).nom} »` : ''; };
/** L'industrie de pointe de ce quartier tourne à 50 % faute de travailleurs qualifiés. */
export const pointeBridee = (q, ile) => q.type === 'industrie' && (ile._qualifies ?? 1) < EDUC.qualifies && (q.niveau >= 3 || (q.specs || []).slice(0, slots(q)).some(id => specialite(q.type, id)?.pointe));

// ── La carte ─────────────────────────────────────────────────
/** La carte de la simulation depuis la grille du moteur (carteArchipel) et ses îles (ILES). fleuve(c) : la case est un fleuve.
 *  fertile : prairie, herbe ou savane (biomes du moteur), où se posent les quartiers agricoles. */
const FERTILES = ['grass', 'meadow', 'savanna'];
export function carteDepuisGrille(grid, ILES, fleuve = (c) => !!c.river) {
  const villes = ILES.filter(v => v.cell && !v.decor), idx = new Map(villes.map((v, k) => [v, k]));
  const cases = grid.cells.map(c => ({ i: c.i, q: c.q, r: c.r, x: c.x, z: c.z, ile: idx.has(c.owner) ? idx.get(c.owner) : -1,
    sol: c.h >= 0 && c.h <= 0.5 && !c.mont && !fleuve(c), cote: !!c.coast, fleuve: fleuve(c), mer: c.h < 0, fertile: FERTILES.includes(c.biome), volcan: !!c.volcan || c === grid.volcano, v: c.n.filter(Boolean).map(n => n.i) }));
  for (const c of cases) c.bordFleuve = c.v.some(i => cases[i].fleuve);
  for (const c of cases) c.foret = grid.cells[c.i].biome === 'forest' || grid.cells[c.i].biome === 'jungle'; // (les feux de forêt : feux.js)
  for (const c of cases) if (c.fleuve) { const g = grid.cells[c.i], k = g.n.flatMap((n, i) => (n && fleuve(n) ? [i] : [])); c.enjambe = g.h >= 0 && g.h <= 0.5 && !g.mont && k.length === 2 && ![1, 5].includes(k[1] - k[0]) && g.n.every(n => n && n.h >= 0); if (c.enjambe) c.axes = axesPont(g, fleuve); } // merveilles (un pont géant y tient : le fleuve entre d'un côté et sort en face, deux rives de terre)
  for (const c of cases) c.piedMont = c.sol && c.v.some(i => grid.cells[i].h > 0.5 || grid.cells[i].mont); // merveilles (l'observatoire)
  return { cases, iles: villes.map((v, k) => ({ nom: v.nom, centre: v.cell.i, x: v.x, z: v.z, popReelle: v.pop, cases: cases.filter(c => c.ile === k).map(c => c.i), volcans: cases.filter(c => c.ile === k && c.volcan).map(c => c.i) })) };
}

// ── Le monde ─────────────────────────────────────────────────
/** options.difficulte : 'facile', 'normal' (défaut) ou 'difficile' (gestion.js, DIFFICULTES) ; options.catastrophes : 'aucune', 'rares',
 *  'normales' (défaut) ou 'frequentes' (gestion.js, CATASTROPHES), fixé pour toute la partie.
 *  joueur null : le mode spectateur, toutes les îles à l'IA ; le journal garde alors les nouvelles de toute l'archipel ({ …, ile }). */
export function creerMonde(carte, joueur, graine = 1, options = {}) {
  const m = { mois: 0, alea: graine >>> 0 || 1, joueur, iles: [], contrats: [], propositions: [], liens: [], ferries: [], rel: {}, embargos: {}, journal: [], objectifs: [], victoire: false, faillite: false, idc: 1, difficulte: options.difficulte, catastrophes: options.catastrophes };
  if (options.stades != null) m.stades = !!options.stades; // (les étapes de la ville : stades.js)
  if (options.vie) m.vie = true; // (les âges, la délinquance, les loyers et les filières : vie.js)
  if (options.militaire) m.militaire = true; // militaire (sans l'option : le monde et sa sauvegarde comme avant)
  const D = G.difficulte(m);
  Object.defineProperty(m, 'carte', { value: carte, writable: true, enumerable: false });
  carte.iles.forEach((v, id) => {
    const ia = id !== joueur;
    m.iles.push({ id, nom: v.nom, ia, profil: ia ? PROFIL_DE[v.nom] || 'industrie' : null, rivalite: ia ? clamp(0.2 + alea(m) * 0.7, 0, 1) : 0, // ia (plus de rivalité selon la difficulté)
      tresor: ia ? TRESOR_DEPART : D.tresor, taux: 10, pop: 600, bonheur: 60, quartiers: [{ type: 'centre', c: v.centre, niveau: 1, etat: 'actif', specs: [], bon: 0, malus: 0 }],
      routes: [], trains: [], techs: [], rp: 0, recherche: null, touristes: 0, moisHeureux: 0, bilan: {}, finances: {} });
  });
  for (const a of m.iles) for (const b of m.iles) if (a.id < b.id) m.rel[cle(a.id, b.id)] = Math.round(-10 + alea(m) * 30);
  if (m.stades) for (const ile of m.iles) St.fixer(ile, 1);
  if (m.vie) for (const ile of m.iles) Vie.reprendre(ile);
  attribuer(m); // ia (les dirigeants des îles IA, tirés au hasard de la graine)
  G.normaliser(m);
  for (const ile of m.iles) calculer(m, ile);
  return m;
}
/** La sauvegarde (sans la carte, refaite depuis le moteur au chargement). */
export const sauver = (m) => JSON.stringify(m, (k, v) => (k.startsWith('_') ? undefined : v));
/** options.stades, options.vie : une partie d'avant ces règles les adopte, sans rien perdre. */
export function charger(texte, carte, options = {}) {
  const m = JSON.parse(texte); m.ferries ??= []; Object.defineProperty(m, 'carte', { value: carte, writable: true, enumerable: false }); G.normaliser(m);
  if (options.stades && m.stades == null) { m.stades = true; for (const ile of m.iles) St.reprendre(ile); }
  if (options.vie && m.vie == null) { m.vie = true; for (const ile of m.iles) Vie.reprendre(ile); }
  attribuer(m); // ia (une sauvegarde d'avant n'a pas de dirigeants ; plan, voie et pensées viennent au fil des mois)
  for (const ile of m.iles) calculer(m, ile); return m;
}

export const relation = (m, a, b) => m.rel[cle(a, b)] ?? 0;
export const modRel = (m, a, b, d) => { const k = cle(a, b); m.rel[k] = clamp((m.rel[k] ?? 0) + d, -100, 100); };
export const embargo = (m, a, b) => (m.embargos[cle(a, b)] || 0) > 0;
export const noter = (m, texte, genre = 'info', ile = m.joueur) => {
  if (m.joueur == null) m.journal.unshift({ mois: m.mois, texte, genre, ile }); // (spectateur : tout, avec l'île ; -1 ou null : l'archipel)
  else if (ile === m.joueur || ile == null) m.journal.unshift({ mois: m.mois, texte, genre });
  m.journal.length = Math.min(m.journal.length, 80);
};

// ── Occupation des cases ─────────────────────────────────────
export function occupation(m) {
  if (m._occ) return m._occ;
  const o = new Map();
  for (const ile of m.iles) { for (const q of ile.quartiers) o.set(q.c, { ile, q }); for (const r of ile.routes) o.set(r, { ile, route: true }); for (const d of ile.armee?.defenses || []) o.set(d.c, { ile, defense: d }); } // militaire (les défenses)
  return (m._occ = o);
}
export const changer = (m) => { m._occ = null; };
export const quartierEn = (m, c) => occupation(m).get(c);

/** Les cases reliées au centre-ville par des quartiers et des routes de l'île (les autres ne fonctionnent pas : « non desservi »). */
export function desservis(m, ile) {
  const C = m.carte.cases, occ = occupation(m), vu = new Set([ile.quartiers[0].c]), file = [ile.quartiers[0].c];
  while (file.length) { const c = file.pop(); for (const n of C[c].v) { if (vu.has(n)) continue; const o = occ.get(n); if (o?.ile === ile && !o.defense && Mer.communique(m, c, n)) { vu.add(n); file.push(n); } } } // militaire (une défense ne relie rien) ; merveilles (un viaduc, par ses deux bouts)
  return vu;
}

// ── Les valeurs d'un quartier (base × niveau, spécialités) ───
const FLUX = ['prod', 'conso', 'besoin'], CHAMPS = ['logement', 'emplois', 'loisir', 'attrait', 'hotel', 'transport', 'recherche'];
/** ile (facultatif) : ajuste aussi au budget de son service, aux dégâts et aux événements de l'île (gestion.js, ajuster). */
export function valeurs(q, ile) { // (appelée des millions de fois : des boucles simples, sans tableaux de passage)
  const T = TYPES[q.type], n = q.niveau, specs = []; if (q.specs) for (let k = 0, N = Math.min(slots(q), q.specs.length); k < N; k++) { const s = specialite(q.type, q.specs[k]); if (s) specs.push(s); }
  const mult = {}; for (const s of specs) for (const k in s.mult) mult[k] = (mult[k] ?? 1) * s.mult[k];
  const N = q.rang ? St.STADES[q.rang - 1].centre : T.niveaux?.[n - 1], B = N || T, fois = N ? 1 : n; // (des valeurs propres à chaque niveau, ou la base × le niveau)
  const M = (k) => mult[k] ?? 1, v = { prod: {}, conso: {}, besoin: {}, voisinage: {}, bonus: {}, impots: B.impots || 1, bonheur: 0, specs }, bride = ile && pointeBridee(q, ile); // (sans qualifiés : 3e niveau et spécialités de pointe à moitié)
  for (const k of CHAMPS) { let e = 0; for (const s of specs) e += s.effets?.[k] || 0; v[k] = (B[k] || 0) * fois * M(k) + e; }
  for (const k of FLUX) {
    const b = B[k], o = v[k]; for (const r in b) o[r] = b[r] * (bride && k === 'prod' && n >= 3 ? n - 0.5 : fois) * (k === 'besoin' ? 1 : M(k));
    for (const s of specs) { const e = s.effets?.[k]; for (const r in e) o[r] = (o[r] || 0) + e[r] * (bride && k === 'prod' && s.pointe ? 0.5 : 1); }
  }
  let frais = 0; for (const s of specs) frais += s.entretien || 0; v.entretien = (T.entretien || 0) * (1 + 0.5 * (n - 1)) * M('entretien') + frais;
  for (const s of specs) { v.impots += s.effets?.impots || 0; v.bonheur += s.effets?.bonheur || 0; for (const b in s.bonus) v.bonus[b] = (v.bonus[b] || 0) + s.bonus[b]; }
  v.sensibilite = {}; for (const s of specs) for (const g in s.sensibilite) v.sensibilite[g] = (v.sensibilite[g] || 0) + s.sensibilite[g];
  const autour = (V) => { for (const g in V) { const o = v.voisinage[g], [I, R] = V[g]; v.voisinage[g] = o ? [o[0] + I, Math.max(o[1], R)] : [I, Math.max(0, R)]; } }; autour(B.voisinage || T.voisinage); for (const s of specs) autour(s.voisinage);
  if (ile) G.ajuster(v, q, ile);
  if (ile) P.ajuster(v, T.genre, ile.lois); // politique
  if (q.occupe) Mil.occupe(v); // militaire (quartier occupé)
  if (ile && q.loyer) v.logement *= Vie.occupes(q);
  if (ile && q.age) Vie.user(v, q);
  if (ile) { Nuit.ajuster(v, q, ile); Choix.ajuster(v, q, ile); Fri.ajuster(v, q); Lit.ajuster(v, q); Pe.ajuster(v, q, ile); Sech.ajuster(v, q, ile); Car.ajuster(v, q); Esp.ajuster(v, q, ile); Coup.ajuster(v, q, ile); }
  return v;
}

// ── Le bilan d'une île (sans rien changer, sauf ile.bilan et les caches) ─
export function calculer(m, ile, reparti = false) { // (reparti : les coupures de courant viennent d'être décidées)
  const C = m.carte.cases, serv = desservis(m, ile), actifs = ile.quartiers.filter(q => q.etat === 'actif' && serv.has(q.c)), noir = ile._t?.noir;
  ile._meteo = G.effetsMeteo(m); // (lu par valeurs → G.ajuster : éoliennes, solaire, chauffage)
  // l'éducation et la santé à portée des logements (avant les valeurs : l'industrie de pointe dépend de la part de qualifiés)
  const sources = enService(ile, serv); for (const q of ile.quartiers) q._eq = TYPES[q.type].genre === 'habitat' ? equip(C, sources, q.c) : null;
  const hab = actifs.filter(q => q._eq), logements = new Map(hab.map(q => [q, valeurs(q).logement])), logEq = hab.reduce((s, q) => s + logements.get(q), 0), partLog = (f) => (logEq ? hab.filter(f).reduce((s, q) => s + logements.get(q), 0) / logEq : 0);
  ile._qualifies = Math.min(1, partLog(q => niveauEducation(q) === 2) + Et.qualifies(ile)); // (les diplômés restés en ville)
  const V = new Map(); for (const q of ile.quartiers) V.set(q, valeurs(q, ile));
  for (const q of actifs) if (gareDesservie(ile, q, serv)) { const v = V.get(q); v.transport += 2500 * q.niveau * Tr.rendementGare(ile, q); v.voisinage.train = [2, 2]; v.voisinage.trafic = [(v.voisinage.trafic?.[0] || 0) - 1, 2]; } // (le train : moins de camions et de voitures autour)
  const vus = new Map(), bus = reseau(m, ile, serv, ['bus', 'tram'], vus), tram = reseau(m, ile, serv, ['tram'], vus), le = (L) => new Set(L.flatMap(l => l.cases)), sb = le(bus), st = le(tram);
  for (const q of actifs) { // (le long d'une ligne, à 1 case : plus de capacité et moins de trafic, davantage avec le tram)
    const pres = (S) => S.has(q.c) || C[q.c].v.some(n => S.has(n)), A = ARRETS[pres(st) ? 'tram' : pres(sb) ? 'bus' : ''];
    if (A) { const v = V.get(q), o = v.voisinage.trafic || [0, 0], k = Tr.rendementEn(C, ile, A === ARRETS.tram ? 'tram' : 'bus', A === ARRETS.tram ? tram : bus, q.c); v.transport += A.transport * q.niveau * G.efficacite(G.budgetDe(ile, 'transports')) * k; v.voisinage.trafic = [o[0] - A.trafic * k, o[1]]; } // transports (k : fréquence et billet)
    if (q.relais) { const v = V.get(q), o = v.voisinage.trafic || [0, 0]; v.transport += Tr.capaciteRelais(ile, q, A || gareDesservie(ile, q, serv)); v.voisinage.trafic = [o[0] - Tr.RELAIS.trafic, 2]; } // transports
  }
  const bonus = {}; for (const q of actifs) for (const [b, x] of Object.entries(V.get(q).bonus)) bonus[b] = (bonus[b] || 0) + x;
  for (const [b, x] of Object.entries(P.effets(ile.lois).bonus)) bonus[b] = (bonus[b] || 0) + x; // politique
  Mer.ajouterBonus(actifs, bonus); // merveilles
  Choix.ajouterBonus(ile, bonus); Conseil.ajouterBonus(m, ile, bonus); Faune.ajouterBonus(ile, bonus); Lit.ajouterBonus(m, ile, bonus); Esp.ajouterBonus(m, ile, bonus);
  // le voisinage : ce que chaque quartier reçoit des autres (et de lui-même)
  for (const q of ile.quartiers) q.recu = {};
  { const r = P.effets(ile.lois).recu; for (const q of ile.quartiers) Object.assign(q.recu, r); } // politique
  // la pollution de l'air : poussée par le vent (champ du mois, ile._air), et reçue par le cadre de vie via son stock qui s'accumule (environnement.js)
  ile._air = Env.champAir(m, ile, actifs.filter(s => V.get(s).voisinage.pollution).map(s => [s.c, V.get(s).voisinage.pollution[0] * Math.max(0, 1 + (bonus.pollution || 0)), V.get(s).voisinage.pollution[1]]));
  for (const q of ile.quartiers) { const p = Env.pollutionRecue(m, q.c); if (p) q.recu.pollution = p; }
  for (const s of actifs) {
    const v = V.get(s).voisinage, V1 = []; let loin = -1; for (const g in v) if (g !== 'pollution') { V1.push([g, v[g][0], v[g][1]]); loin = Math.max(loin, v[g][1]); } // (loin : au-delà, rien à lire ; c'est la boucle la plus lourde du jeu)
    const S0 = C[s.c]; for (const q of ile.quartiers) { const d = dist(S0, C[q.c]); if (d > loin) continue; for (const [g, I, R] of V1) { if (d > R) continue; const f = (d <= 1 ? 1 : 1 - (d - 1) / R) * (g === 'trafic' && I > 0 ? Tr.camionsEn(C, ile, q.c) : 1); q.recu[g] = (q.recu[g] || 0) + I * f; } } // transports (l'heure des camions)
  }
  for (const q of ile.quartiers) { const b = Tr.bruitAvenues(C, ile, q.c); if (b) q.recu.bruit = (q.recu.bruit || 0) + b; } // transports
  for (const q of ile.quartiers) Tr.apaiser(C, ile, q.c, q.recu); // transports (les rues piétonnes)
  for (const q of ile.quartiers) {
    const r = q.recu, nat = r.nature || 0, sens = { ...SENSIBILITE[TYPES[q.type].genre] };
    const plus = V.get(q).sensibilite; for (const g in plus) sens[g] = (sens[g] || 0) + plus[g]; // (les vignes du vignoble craignent la pollution…)
    for (const g of ['pollution', 'odeurs']) if (r[g]) r[g] = Math.max(0, r[g] - NATURE_EFFACE * nat);
    let cadre = 0; for (const g in sens) cadre += sens[g] * (g === 'sante' ? 1 + (bonus.sante || 0) : 1) * Math.min(r[g] || 0, 8);
    q.cadre = cadre + V.get(q).bonheur - Vie.gene(q);
  }
  // totaux
  const t = { logement: 0, emplois: 0, transport: ROUTE.transport * ile.routes.length * G.efficacite(G.budgetDe(ile, 'transports')), hotel: 0, attrait: 0, loisir: 0, recherche: 0, entretien: ROUTE.entretien * ile.routes.length * G.budgetDe(ile, 'transports'), prod: {}, conso: {}, besoin: {}, impotsEnt: 0, trafic: 0 };
  for (const r in RES) { t.prod[r] = 0; t.conso[r] = 0; t.besoin[r] = 0; }
  for (const q of ile.quartiers) if (q.etat !== 'ruine') t.entretien += V.get(q).entretien;
  for (const [a, b] of lignes(m, ile.id)) t.entretien += entretienFerry(m, a, b);
  for (const l of ile.trains) t.entretien += entretienTrain(l); // (chaque bout paie l'entretien de la ligne)
  for (const q of ile.quartiers) if (q.arret) t.entretien += ARRETS[q.arret].entretien * G.budgetDe(ile, 'transports');
  { const n = Tr.avenues(ile).length, p = Tr.pietonnes(ile).length, b = G.budgetDe(ile, 'transports'); t.transport += Tr.AVENUE.transport * n * G.efficacite(b); t.transport += Tr.PIETONNE.transport * p * G.efficacite(b); t.attrait += Tr.PIETONNE.attrait * p; t.entretien += (Tr.AVENUE.entretien * n + Tr.PIETONNE.entretien * p + Tr.RELAIS.entretien * ile.quartiers.filter(q => q.relais).length) * b; } // transports
  const actifsPop = Math.max(0, ile.pop * (m.vie ? Vie.actifs(ile, q => V.get(q).logement) : 0.55) * (1 - 0.8 * (ile.epidemie?.taux || 0)) - (ile.armee ? Mil.soldats(ile) : 0)); // militaire (les équipages des unités)
  for (const q of actifs) { const v = V.get(q); t.emplois += v.emplois; }
  const occupationEmplois = t.emplois ? Math.min(1, actifsPop / t.emplois) : 1;
  const brut = new Map(); // production avant les besoins
  for (const q of actifs) {
    const v = V.get(q), T = TYPES[q.type], cadre = clamp(1 + q.cadre * 0.03, 0.5, 1.25), eau = Env.effetEau(m, q); // (eau polluée : plages, pêche, dessalement)
    t.logement += v.logement; t.transport += v.transport; t.hotel += v.hotel; t.loisir += v.loisir;
    t.attrait += v.attrait * (T.genre === 'loisir' ? clamp(1 + q.cadre * 0.04, 0.3, 1.3) : 1) * (eau?.attrait ?? 1) * (T.genre === 'loisir' && C[q.c].cote ? ile._meteo.plage : 1) * Conseil.attraitReserve(m, q); // (la plage l'été)
    t.recherche += v.recherche * (T.genre === 'savoir' ? clamp(1 + q.cadre * 0.04, 0.4, 1.3) : 1);
    t.trafic += q.recu.trafic || 0;
    const f = (v.emplois ? occupationEmplois : 1) * cadre * (T.cat === 'zones' && T.genre === 'industrie' ? 1 + (bonus.production || 0) : 1) * Tr.livraisons(C, ile, q); // transports (livraisons)
    const p = {}; for (const r in v.prod) p[r] = v.prod[r] * (r === 'elec' ? 1 + (bonus.energie || 0) : f) * (eau?.prod[r] ?? 1);
    brut.set(q, p);
    for (const r in v.conso) t.conso[r] += v.conso[r] * (r === 'elec' || r === 'eau' ? Math.max(0.3, 1 + (bonus.conso || 0)) : 1);
    for (const r in v.besoin) t.besoin[r] += v.besoin[r];
    if (v.emplois) t.impotsEnt += v.emplois * occupationEmplois * v.impots * clamp(1 + q.cadre * 0.03, 0.7, 1.3) * Tr.livraisons(C, ile, q) * Tr.passants(C, ile, q) * (m.vie ? Vie.ventes(q, ile) : 1);
  }
  for (const [r, x] of Object.entries(DEMANDE)) t.conso[r] += ile.pop / 1000 * x;
  t.recherche += EDUC.recherche * hab.filter(q => niveauEducation(q) === 2).length; // (les diplômés du supérieur font un peu de recherche)
  t.recherche += Et.recherche(ile);
  const n2 = hab.filter(q => q.niveau === 2);
  t.educ = { sup: ile._qualifies, soin: partLog(q => q._eq.hopital), sansEcole: n2.filter(q => !q._eq.ecole).length, sansGrand: n2.filter(q => q._eq.ecole && !q._eq.campus && !q._eq.hopital).length, bridees: actifs.filter(q => pointeBridee(q, ile)).length };
  const imp = {}, exp = {}; for (const r in RES) { imp[r] = 0; exp[r] = 0; }
  for (const c of m.contrats) if (!Epi.suspendu(m, c)) { if (c.vers === ile.id) imp[c.res] += c.qte; if (c.de === ile.id) exp[c.res] += c.qte; }
  // les besoins (chimie de l'électronique, brevets…) : la part disponible bride la production de ceux qui en ont besoin
  const brutTot = {}; for (const r in RES) brutTot[r] = 0; for (const p of brut.values()) for (const [r, x] of Object.entries(p)) brutTot[r] += x;
  const part = {}; for (const r in RES) part[r] = t.besoin[r] ? clamp((brutTot[r] + imp[r] - exp[r]) / t.besoin[r], 0, 1) : 1;
  for (const [q, p] of brut) { const b = V.get(q).besoin, f = Math.min(1, ...Object.keys(b).map(r => part[r])); for (const [r, x] of Object.entries(p)) t.prod[r] += x * f; }
  // les silos : l'été et l'automne, la moitié du surplus d'alimentation va au stock (au lieu d'être vendue) ; il couvre les manques (l'hiver)
  const cap = SILO * ile.quartiers.filter(q => q.etat !== 'ruine' && q.specs.slice(0, slots(q)).includes('silos')).length, stock = Math.min(ile.stock || 0, cap), libreA = t.prod.alimentation + imp.alimentation - exp.alimentation - t.conso.alimentation;
  t.silos = { cap, stock, sortie: Math.min(stock, Math.max(0, -libreA)), entree: Math.min(Math.max(0, libreA) * 0.5, cap - stock) };
  imp.alimentation += t.silos.sortie; exp.alimentation += t.silos.entree;
  t.serv = serv; Mer.ressources(ile, actifs, t, imp, exp); // merveilles (le chantier se sert, l'aqueduc et le réacteur couvrent l'île)
  const bilan = {}, ratio = {};
  for (const r in RES) {
    const conso = t.conso[r] + clamp(t.prod[r] + imp[r] - exp[r], 0, t.besoin[r]); // (exporter plus qu'on n'a ne fait pas consommer moins)
    bilan[r] = { prod: Math.round(t.prod[r]), conso: Math.round(conso), imp: imp[r], exp: exp[r], solde: Math.round(t.prod[r] + imp[r] - conso - exp[r]) };
    ratio[r] = conso + exp[r] > 0 ? clamp((t.prod[r] + imp[r]) / (conso + exp[r]), 0, 2) : 2;
  }
  // couverture des besoins de la population en produits
  const satisf = Object.keys(DEMANDE).map(r => clamp((bilan[r].prod + bilan[r].imp - bilan[r].exp - Math.min(t.besoin[r], bilan[r].prod)) / Math.max(1, ile.pop / 1000 * DEMANDE[r]), 0, 1));
  const habitat = ile.quartiers.filter(q => actifs.includes(q) && TYPES[q.type].genre === 'habitat'), logH = habitat.reduce((s, q) => s + V.get(q).logement, 0);
  const cadreHabitat = logH ? habitat.reduce((s, q) => s + q.cadre * V.get(q).logement, 0) / logH : 0;
  ile.bilan = bilan; ile.ratio = ratio; ile.bonus = bonus;
  ile._t = { ...t, actifs, serv, V, bus, tram, occupationEmplois, satisf: satisf.reduce((a, b) => a + b, 0) / satisf.length, cadreHabitat, actifsPop,
    congestion: Math.min(9.99, Math.max(0, ile.pop + t.trafic * 250) / Math.max(1, t.transport) * (1 + (bonus.bouchons || 0))), chomage: actifsPop > 0 ? Math.max(0, 1 - t.emplois / actifsPop) : 0 };
  { const t = ile._t; let L; Object.defineProperty(t, 'lignes', { get: () => (L ??= Tr.bilanLignes(m, ile)) }); } // transports (à la demande : calculer tourne souvent)
  if (m.vie && !reparti) { const e = bilan.elec; if (Coup.repartir(ile, t.conso.elec + e.exp - t.prod.elec - e.imp)) return calculer(m, ile, true); } else if (m.vie) ile._t.noir = noir;
  if (m.vie) ile._t.vie = Vie.bilan(ile, ile._t, c => equip(C, sources, c));
  ile._opinion = P.opinion(ile.lois, { chomage: ile._t.chomage, manques: { elec: 1 - Math.min(1, ratio.elec), eau: 1 - Math.min(1, ratio.eau), soins: ile.pop > 3000 ? 1 - t.educ.soin : 0, ecoles: (t.educ.sansEcole + t.educ.sansGrand) / Math.max(1, hab.length) }, // politique
    billet: Tr.opinionBillet(ile), bouchons: clamp(ile._t.congestion - 1, 0, 1), impots: ile.taux - 9, loisirs: Math.min(1, t.loisir * 4000 / Math.max(ile.pop, 2000) / 15), sinistres: ile.quartiers.filter(q => q.degats > 0).length / ile.quartiers.length, evts: ile.evts }, // politique
    actifs.map(q => ({ genre: TYPES[q.type].genre, cadre: q.cadre, mer: C[q.c].cote, poids: V.get(q).logement + V.get(q).emplois / 2 }))); actifs.forEach((q, k) => { q._opinion = ile._opinion.quartiers[k]; }); // politique
  return ile._t;
}

/** La demande RCI de l'île (chaque valeur entre −1 et 1), d'après les totaux du mois :
 *  R monte quand les logements se remplissent ou que des emplois attendent des actifs ; C et I quand des actifs cherchent du travail
 *  (la moins représentée des deux est préférée), I aussi quand les biens manufacturés manquent. */
export function demandeRCI(ile) {
  const t = ile._t, E = { commerce: 0, industrie: 0 };
  for (const q of t.actifs) { const T = TYPES[q.type]; if (T.cat === 'zones' && T.genre in E) E[T.genre] += t.V.get(q).emplois; }
  const travail = t.actifsPop ? clamp((t.actifsPop - t.emplois) / t.actifsPop * 3, -1, 1) : (t.emplois ? -1 : 0); // > 0 : des actifs sans emploi
  const plein = t.logement ? clamp((ile.pop / t.logement - 0.6) / 0.4, -1, 1) : 1;
  const partC = E.commerce + E.industrie ? E.commerce / (E.commerce + E.industrie) : 0.5, b = ile.bilan.biens, manque = clamp(-b.solde / Math.max(1, b.conso), 0, 1);
  return { r: clamp(0.6 * plein - 0.4 * travail, -1, 1), c: clamp(travail + (0.5 - partC) * 0.6, -1, 1), i: clamp(travail + (partC - 0.5) * 0.6 + manque * 0.5, -1, 1) };
}

/** Le voisinage reçu en une case de l'île (bâtie ou non), d'après ses quartiers en service : { genre: intensité }. */
export function voisinageEn(m, ile, c) {
  const C = m.carte.cases, t = ile._t, out = {};
  for (const s of t.actifs) for (const [g, [I, R]] of Object.entries(t.V.get(s).voisinage)) { const d = dist(C[s.c], C[c]); if (g !== 'pollution' && d <= R) out[g] = (out[g] || 0) + I * (d <= 1 ? 1 : 1 - (d - 1) / R) * (g === 'trafic' && I > 0 ? Tr.camionsEn(C, ile, c) : 1); }
  { const b = Tr.bruitAvenues(C, ile, c); if (b) out.bruit = (out.bruit || 0) + b; Tr.apaiser(C, ile, c, out); } // transports
  const p = (ile._air?.get(c) || 0) + Env.ENV.solCadre * (Env.etat(m).sol[c] || 0); if (p) out.pollution = p; // (l'air : ce que le stock vaudra, vent du mois compris)
  for (const g of ['pollution', 'odeurs']) if (out[g]) out[g] = Math.max(0, out[g] - NATURE_EFFACE * (out.nature || 0));
  return out;
}
/** Ce que vaudrait le cadre de vie d'un quartier de ce type posé en c (somme des sensibilités × voisinage reçu). */
export const cadreEn = (m, ile, c, type) => Object.entries(SENSIBILITE[TYPES[type].genre] || {}).reduce((s, [g, k]) => s + k * Math.min(voisinageEn(m, ile, c)[g] || 0, 8), 0);

// ── Actions ──────────────────────────────────────────────────
const libre = (m, c) => !occupation(m).has(c);
const aDesTechs = (ile, tech) => !tech || ile.techs.includes(tech);
/** '' si le quartier peut être posé là, sinon la raison. */
export function peutConstruire(m, ile, type, c) {
  const T = TYPES[type], C = m.carte.cases[c];
  if (!T || !T.cat) return 'Inconnu';
  const attend = St.verrou(ile, type); if (attend) return attend;
  if (T.militaire && !m.militaire) return 'Mode militaire désactivé'; // militaire
  if (!C || C.ile !== ile.id) return 'Hors de votre île';
  if (T.merveille) { const r = Mer.refus(m, ile, type); if (r) return r; } // merveilles
  if (T.enjambe) { if (!C.enjambe) return C.fleuve ? 'Le fleuve tourne trop, ou une rive manque' : 'Doit enjamber un fleuve : posez-la sur la rivière'; } else // merveilles
  if (!C.sol) return C.fleuve ? 'Sur le fleuve' : 'Terrain trop accidenté';
  if (!libre(m, c)) return 'Case occupée';
  if (railEn(m, c)) return 'Sur une voie ferrée';
  const sol = Env.raisonSol(m, type, c); if (sol) return sol;
  if (T.cote && !C.cote) return 'Doit être sur la côte';
  if (T.fleuve && !C.bordFleuve) return 'Doit être au bord d’un fleuve';
  if (T.merveille) { const r = Mer.terrain(m, ile, type, C); if (r) return r; } // merveilles
  if (T.fertile && !C.fertile) return 'Terre non fertile : un quartier agricole se pose sur la prairie, l’herbe ou la savane (calque « Fertilité »)';
  if (T.unique && ile.quartiers.some(q => q.type === type)) return 'Un seul par île';
  if (type === 'camp' && !Mil.baseDe(ile)) return 'Il faut d’abord une base militaire'; // militaire
  if (!aDesTechs(ile, T.tech)) return `Recherche nécessaire : ${TECHS.find(x => x.id === T.tech)?.nom}`;
  if (ile.tresor < T.cout) return 'Pas assez d’argent';
  return '';
}
export function construire(m, ile, type, c) {
  const raison = peutConstruire(m, ile, type, c); if (raison) return raison;
  if (TYPES[type].merveille) return Mer.fonder(m, ile, type, c); // merveilles
  const T = TYPES[type]; ile.tresor -= T.cout;
  ile.quartiers.push({ type, c, niveau: 1, etat: 'chantier', mois: T.cout >= 8000 ? 3 : T.cout >= 4000 ? 2 : 1, specs: [], bon: 0, malus: 0 });
  changer(m); calculer(m, ile); return '';
}
export const coutAmelioration = (q) => Math.round(TYPES[q.type].cout * 0.6 * q.niveau);
export function ameliorer(m, ile, c) {
  const q = ile.quartiers.find(x => x.c === c); if (!q) return 'Pas de quartier';
  const T = TYPES[q.type];
  if (q.type === 'centre') return 'Le centre-ville grandit avec la ville';
  const bloque = raisonNiveau3(q) || raisonTech(q, ile);
  if (T.croit) return 'Ce quartier grandit tout seul quand la ville va bien' + (bloque ? ` ; pour le niveau ${q.niveau + 1}, ${bloque}` : '');
  if (q.etat !== 'actif') return 'Le quartier doit être en service';
  if (q.niveau >= (T.niveaux?.length || 3)) return 'Déjà au niveau maximum'; // (la base militaire : 5 niveaux)
  if (bloque) return `Pour le niveau ${q.niveau + 1}, ${bloque}`;
  const cout = coutAmelioration(q); if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; q.niveau++; q.etat = 'chantier'; q.mois = 1; q.apres = 'actif'; calculer(m, ile); return '';
}
/** Les spécialités possibles pour le quartier de la case (avec, pour chacune, la raison si elle ne l'est pas). */
export function choixSpecialites(m, ile, c) {
  const q = ile.quartiers.find(x => x.c === c); if (!q) return [];
  const bord = m.carte.cases[c].cote || m.carte.cases[c].bordFleuve; // (la digue : seulement en bord de mer ou de fleuve)
  return specialitesDe(q.type).map(s => ({ s, raison: s.bord && !bord ? 'Seulement en bord de mer ou de fleuve' : q.specs.includes(s.id) ? 'Déjà là' : q.specs.length >= slots(q) ? (slots(q) ? 'Plus d’emplacement libre' : 'Niveau 2 nécessaire') : !aDesTechs(ile, s.tech) ? `Recherche : ${TECHS.find(x => x.id === s.tech)?.nom}` : q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < s.cout ? 'Pas assez d’argent' : '' }));
}
export function specialiser(m, ile, c, id) {
  const ch = choixSpecialites(m, ile, c).find(x => x.s.id === id); if (!ch) return 'Spécialité inconnue';
  if (ch.raison) return ch.raison;
  const q = ile.quartiers.find(x => x.c === c); ile.tresor -= ch.s.cout; q.specs.push(id); q.etat = 'chantier'; q.mois = 1; q.apres = 'actif'; calculer(m, ile); return '';
}
export function despecialiser(m, ile, c, id) { const q = ile.quartiers.find(x => x.c === c); if (!q?.specs.includes(id)) return 'Absente'; q.specs = q.specs.filter(x => x !== id); calculer(m, ile); return ''; }
export function demolir(m, ile, c) {
  const k = ile.quartiers.findIndex(x => x.c === c);
  if (k === 0) return 'On ne démolit pas le centre-ville'; if (TYPES[ile.quartiers[k]?.type]?.sauvage) return 'La mer a repris ce terrain';
  if (k < 0 && ile.armee && Mil.retirerDefense(ile, c)) { changer(m); calculer(m, ile); return ''; } // militaire (une défense)
  if (k > 0) { Env.polluerSol(m, ile.quartiers.splice(k, 1)[0]); ile.trains = ile.trains.filter(l => l.a !== c && l.b !== c); } else if (ile.routes.includes(c)) { ile.routes = ile.routes.filter(x => x !== c); ile.avenues = Tr.avenues(ile); } else return 'Rien à démolir'; // (une gare démolie : ses lignes ferment)
  changer(m); calculer(m, ile); return '';
}
/** Dépolluer le sol d'une case libre (coût et durée : coutDepollution) ; on ne peut rien y bâtir pendant les travaux. */
export const depolluer = (m, ile, c) => Env.depolluer(m, ile, c, !libre(m, c));
export function poserRoute(m, ile, c) {
  const C = m.carte.cases[c];
  if (!C || C.ile !== ile.id) return 'Hors de votre île';
  if (!(C.sol || C.fleuve) || !libre(m, c)) return 'Case occupée ou impraticable';
  if (ile.tresor < ROUTE.cout * (C.fleuve ? 4 : 1)) return 'Pas assez d’argent';
  ile.tresor -= ROUTE.cout * (C.fleuve ? 4 : 1); ile.routes.push(c); changer(m); calculer(m, ile); return ''; // (un pont coûte quatre fois plus)
}
export function reconstruire(m, ile, c) {
  const q = ile.quartiers.find(x => x.c === c); if (q?.etat !== 'ruine') return 'Pas en ruine';
  const cout = Math.round(TYPES[q.type].cout * 0.4); if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; q.etat = 'chantier'; q.mois = 1; q.apres = 'actif'; return '';
}
/** Répare un quartier endommagé (q.degats : mois de production réduite restants) ; coût : coutReparation(q). */
export function reparer(m, ile, c) { const r = G.reparer(m, ile, c); if (!r) calculer(m, ile); return r; }
/** Remet à neuf un quartier qui a vieilli (vie.js, usure) : un mois de travaux ; coût : coutRenovation(q). */
export function renover(m, ile, c) {
  const q = ile.quartiers.find(x => x.c === c); if (!q || !Vie.usure(q)) return 'Pas besoin de travaux';
  if (q.etat !== 'actif') return 'Le quartier doit être en service';
  const cout = Vie.coutRenovation(q); if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; q.etat = 'chantier'; q.mois = 1; q.apres = 'actif'; calculer(m, ile); return '';
}
/** Promettre au quartier ce qu'il réclame (oui), ou refuser (vie.js, demandes). */
/** Contre la mer qui monte : surélever le quartier, ou le lui laisser (littoral.js). */
const enC = (ile, c) => ile.quartiers.find(q => q.c === c);
export function surelever(m, ile, c) { const r = Lit.surelever(m, ile, enC(ile, c)); if (!r) calculer(m, ile); return r; }
export function endiguer(m, ile, c) { const r = Lit.endiguer(m, ile, enC(ile, c)); if (!r) calculer(m, ile); return r; }
export function laisserMer(m, ile, c) { const r = Lit.laisser(m, ile, enC(ile, c)); if (!r) { changer(m); calculer(m, ile); } return r; }
/** Le rang du quartier dans les coupures de courant : 'premier', 'dernier' ou '' (l'ordre habituel). */
export function reglerCourant(m, ile, c, r) { const q = enC(ile, c); if (!q || !['', 'premier', 'dernier'].includes(r)) return 'Inconnu'; if (r) q.courant = r; else delete q.courant; calculer(m, ile); return ''; }
/** La vieille usine devient des lofts, une salle de concert ou un musée (friches.js). */
export function transformer(m, ile, c, id) { const r = Fri.convertir(ile, enC(ile, c), id); if (!r) { delete Env.etat(m).sol[c]; changer(m); calculer(m, ile); } return r; }
/** Le quartier reste ouvert la nuit (ou referme) ; '' ou la raison du refus. */
export function ouvrirNuit(m, ile, c) { const q = ile.quartiers.find(q => q.c === c), r = Nuit.refus(ile, q); if (r) return r; q.nuit = true; ile.tresor -= Nuit.NUIT.cout; calculer(m, ile); return ''; }
export function fermerNuit(m, ile, c) { const q = ile.quartiers.find(q => q.c === c); if (!q?.nuit) return 'Déjà fermé la nuit'; delete q.nuit; calculer(m, ile); return ''; }
/** Les logements qui entendraient la fête. */
export const genesNuit = (m, ile, c) => Nuit.genes(m, ile, c, dist);
/** La pêche (n bateaux dans le port de la case c), qui se prive d'eau, et la fusée qu'on prépare. */
export function reglerPeche(m, ile, c, n) { const q = enC(ile, c), r = q ? Pe.regler(ile, q, n) : 'Pas de quartier'; if (!r) calculer(m, ile); return r; }
export function restreindre(m, ile, id, oui) { const r = Sech.restreindre(ile, id, oui); if (!r) calculer(m, ile); return r; }
export function preparerMission(m, ile, id, essais) { return Esp.preparer(m, ile, id, essais); }
/** Répond à la carte d'un choix difficile (r : le numéro de la réponse). */
export const choisir = (m, ile, r) => { const x = Choix.choisir(m, ile, r); if (!x) calculer(m, ile); return x; };
export const raisonsEtudiants = (m, ile) => Et.raisons(ile, ligne(m, ile));
export const repondre = (m, ile, oui) => Vie.repondre(m, ile, oui);
/** La ville peut-elle bâtir ce que veut ce sujet de demande ? (étape de la ville et recherche) */
const possible = (ile) => (s) => (s === 'travaux' ? true : s === 'transport' ? Object.keys(ARRETS).some(g => !St.verrou(ile, g)) : s === 'ecole' ? !St.verrouNiveau(ile, 2) && aDesTechs(ile, specialite('residentiel', 'ecole').tech) : !St.verrou(ile, { hopital: 'hopital', police: 'securite', nature: 'reserve' }[s]));
/** Les secours : l'exercice annuel, et une équipe envoyée à une île amie sinistrée. */
export const exercice = (m, ile) => Sec.exercice(m, ile);
export function aider(m, de, vers) { const r = Sec.aider(m, de, vers, (texte, genre, i) => noter(m, texte, genre, i)); if (!r) calculer(m, vers); return r; }
export const fixerImpots = (ile, taux) => { if (Number.isFinite(+taux)) ile.taux = clamp(Math.round(+taux), 0, 25); };
export function choisirRecherche(ile, id) { const T = TECHS.find(x => x.id === id); if (!T || (T.militaire && !ile.armee) || ile.techs.includes(id) || !(T.requiert || []).every(r => ile.techs.includes(r))) return 'Indisponible'; ile.recherche = id; return ''; }
export const techsDispo = (ile) => TECHS.filter(T => (!T.militaire || ile.armee) && !ile.techs.includes(T.id) && (T.requiert || []).every(r => ile.techs.includes(r)));

// ── Commerce ─────────────────────────────────────────────────
export const port = (ile) => ile.quartiers.some(q => q.type === 'port' && q.etat === 'actif');
export const distIles = (m, a, b) => Math.hypot(m.carte.iles[a].x - m.carte.iles[b].x, m.carte.iles[a].z - m.carte.iles[b].z);
export const coutLien = (m, a, b) => Math.round(distIles(m, a, b) * 25);
const lien = (m, a, b, res) => m.liens.includes(`${cle(a, b)}|${res}`);
/** Ce qu'il faut pour échanger res entre a et b : '' si c'est possible ; cout : le câble ou la conduite à poser. */
export function transport(m, a, b, res) {
  if (m.militaire && Mil.enGuerre(m, a, b)) return { raison: 'En guerre', cout: 0 }; // militaire
  if (RES[res].reseau) return { raison: '', cout: lien(m, a, b, res) ? 0 : coutLien(m, a, b) };
  if (m.militaire && (Mil.bloque(m, a) || Mil.bloque(m, b))) return { raison: 'Port sous blocus', cout: 0 }; // militaire
  if (Epi.portsFermes(m.iles[a]) || Epi.portsFermes(m.iles[b])) return { raison: 'Port fermé par l’épidémie', cout: 0 };
  if (!port(m.iles[a]) || !port(m.iles[b])) return { raison: 'Il faut un port en service sur les deux îles', cout: 0 };
  return { raison: '', cout: 0 };
}
/** Le prix minimum auquel l'île IA vend, et le maximum auquel elle achète, à l'autre île (Négociant, spécification des IA § 6) :
 *  gènes agressivité et commerce, relation, rareté (× 1,15 sous 10 de surplus), agenda (aimé −5 %, détesté +10 %), alliance (−10 %). */
export function prixIA(m, ia, autre, res) {
  const base = Co.prix(m, res), rel = relation(m, ia.id, autre.id), dip = autre.quartiers.some(q => q.type === 'diplomatique' && q.etat === 'actif') ? 0.1 : 0, com = (autre.bonus?.commerce || 0) + Mil.dissuasion(m, ia, autre); // militaire (dissuasion)
  const g = Dir.genes(m, ia), att = Dip.attitude(m, ia, autre), all = Dip.allies(m, ia.id, autre.id) ? 0.1 : 0; // ia
  const solde = ia.bilan[res]?.solde ?? 0, rare = solde < 10 ? 1.15 : 1;
  return { vend: Math.round(base * (1 + 0.3 * g.agressivite - rel / 250 - 0.1 * g.commerce) * rare * (att > 0 ? 0.95 : att < 0 ? 1.1 : 1) * (1 - dip - com - all) * 10) / 10,
    achete: Math.round(base * (1.1 - 0.2 * g.agressivite + rel / 250 + 0.1 * g.commerce) * (att > 0 ? 1.05 : att < 0 ? 0.9 : 1) * (1 + dip + com + all) * 10) / 10 };
}
/** L'île IA accepte-t-elle ce contrat ? { ok, raison }. */
export function evaluer(m, ia, c) {
  const autre = m.iles[c.de === ia.id ? c.vers : c.de], vend = c.de === ia.id, rel = relation(m, ia.id, autre.id);
  if (embargo(m, ia.id, autre.id)) return { ok: false, raison: `${ia.nom} vous impose un embargo` };
  if (rel < -40) return { ok: false, raison: `${ia.nom} refuse de traiter avec vous (relations ${rel})` };
  const tr = transport(m, c.de, c.vers, c.res); if (tr.raison) return { ok: false, raison: tr.raison };
  const solde = ia.bilan[c.res]?.solde ?? 0, P = prixIA(m, ia, autre, c.res);
  if (vend) {
    if (solde < c.qte * 0.9) return { ok: false, raison: `${ia.nom} n’a que ${Math.max(0, solde)} ${RES[c.res].icone} de surplus` };
    if (c.prix < P.vend) { if (c.prix < P.vend * 0.7) modRel(m, ia.id, autre.id, -2); return { ok: false, raison: `Prix trop bas : ${ia.nom} vend au moins ${P.vend} €`, prix: P.vend }; } // (offre insultante sous 70 %)
  } else {
    const surplus = autre.bilan[c.res]?.solde ?? 0; if (surplus < c.qte * 0.9) return { ok: false, raison: `Vous n’avez que ${Math.max(0, surplus)} ${RES[c.res].icone} de surplus` };
    if (-solde < c.qte * 0.5) return { ok: false, raison: `${ia.nom} n’en a pas besoin (solde ${solde > 0 ? '+' : ''}${solde})` };
    if (ia.tresor < c.qte * c.prix * 3) return { ok: false, raison: `${ia.nom} n’a pas les moyens` };
    if (c.prix > P.achete) return { ok: false, raison: `Trop cher : ${ia.nom} paie au plus ${P.achete} €`, prix: P.achete }; // (le prix en dernier : accepterProposition passe outre)
  }
  return { ok: true, raison: '' };
}
export function signer(m, c, payeLien) {
  const tr = transport(m, c.de, c.vers, c.res);
  if (tr.cout) { m.iles[payeLien].tresor -= tr.cout; m.liens.push(`${cle(c.de, c.vers)}|${c.res}`); }
  const k = { id: m.idc++, de: c.de, vers: c.vers, res: c.res, qte: Math.round(c.qte), prix: c.prix, mois: c.mois, ...(c.crise && { crise: true }) }; // ia (contrat court de la Gestion de crise)
  if (!m.contrats.some(x => cle(x.de, x.vers) === cle(c.de, c.vers))) modRel(m, c.de, c.vers, 3); // (une fois par partenaire : fractionner un contrat ne rapporte rien)
  m.contrats.push(k);
  for (const ile of [m.iles[c.de], m.iles[c.vers]]) calculer(m, ile);
  return k;
}
/** Le joueur (ou une île) propose un contrat : de → vers, qte par mois, prix par unité, pendant mois. */
export function proposer(m, c) {
  const de = m.iles[c.de], vers = m.iles[c.vers]; if (!de || !vers || !Object.hasOwn(RES, c.res)) return { ok: false, raison: 'Île ou ressource inconnue' };
  const ia = de.id === m.joueur ? vers : de, prop = de.id === m.joueur ? de : vers;
  if (!(Math.round(c.qte) >= 1) || !(c.prix > 0 && c.prix < Infinity) || !(Number.isInteger(c.mois) && c.mois > 0)) return { ok: false, raison: 'Quantité (au moins 1), prix et durée (en mois entiers) doivent être positifs' };
  const tr = transport(m, c.de, c.vers, c.res); if (tr.raison) return { ok: false, raison: tr.raison };
  if (prop.tresor < tr.cout) return { ok: false, raison: `Le ${RES[c.res].reseau ? 'câble' : 'lien'} coûte ${tr.cout} €` };
  const r = evaluer(m, ia, c);
  if (!r.ok && r.prix && Dir.dirigeantDe(m, ia).cle === 'marchand') { // ia : le Marchand fait une contre-offre à son prix au lieu de refuser
    const p = { id: m.idc++, de: c.de, vers: c.vers, res: c.res, qte: Math.round(c.qte), prix: r.prix, mois: c.mois, auteur: ia.id, paye: prop.id, expire: m.mois + 3 }; // (paye : le joueur pose le câble, comme dans son offre)
    m.propositions = m.propositions.filter(x => x.auteur !== ia.id).concat(p);
    return { ok: false, raison: `${r.raison} : contre-offre à ${r.prix} € dans ses propositions`, contreOffre: p };
  }
  if (!r.ok) return r;
  const k = signer(m, c, prop.id);
  noter(m, `Contrat signé avec ${ia.nom} : ${k.qte} ${RES[k.res].icone} par mois à ${k.prix} € pendant ${k.mois} mois${tr.cout ? ` (${RES[k.res].reseau ? 'câble posé' : ''} ${tr.cout} €)` : ''}`, 'bon');
  return { ok: true, raison: '', contrat: k };
}
export function accepterProposition(m, id) {
  const p = m.propositions.find(x => x.id === id); if (!p) return 'Proposition expirée';
  m.propositions = m.propositions.filter(x => x !== p); m.iles[p.auteur].refus = 0;
  const r = evaluer(m, m.iles[p.auteur], p), tr = transport(m, p.de, p.vers, p.res), paye = m.iles[p.paye ?? p.auteur];
  if (!r.ok && !r.prix) return r.raison; // (le prix, l'IA s'y est engagée en proposant ; le reste — surplus, besoin, moyens, embargo, transport — doit encore tenir)
  if (paye.tresor < tr.cout) return `Le câble coûte ${tr.cout} €`;
  const k = signer(m, p, paye.id);
  noter(m, `Contrat signé avec ${nom(m, p.auteur)} : ${k.qte} ${RES[k.res].icone} par mois à ${k.prix} €`, 'bon'); return '';
}
// ── Les trains ───────────────────────────────────────────────
// Une ligne de train (ile.trains : { a, b, cases }) relie deux gares de la même île ; cases : les gares et la voie entre elles. La voie
// prend le chemin le moins cher sur la terre ferme de l'île : elle évite les quartiers, peut longer une route ou une autre voie (sur les
// mêmes cases) et franchit le fleuve sur un pont, plus cher. On paie la pose, puis l'entretien par case. Une gare desservie (ses deux
// bouts en service et reliés au centre) répand le voisinage « train » sur 2 cases (industrie, tourisme, trajets des habitants).
export const TRAIN = { base: 2000, parCase: 300, pont: 4, entretienCase: 8 };
export const entretienTrain = (l) => l.cases.length * TRAIN.entretienCase;
export const coutTrain = (m, cases) => TRAIN.base + cases.reduce((s, c) => s + TRAIN.parCase * (m.carte.cases[c].fleuve ? TRAIN.pont : 1), 0);
/** Une voie ferrée passe en c (hors des gares elles-mêmes). */
export const railEn = (m, c) => m.iles.some(i => i.trains?.some(l => l.a !== c && l.b !== c && l.cases.includes(c)));
const gareDesservie = (ile, q, serv) => q.type === 'gare' && ile.trains.some(l => (l.a === q.c || l.b === q.c) && [l.a, l.b].every(g => serv.has(g) && ile.quartiers.some(x => x.c === g && x.etat === 'actif')));
/** Le tracé de la voie de la gare a à la gare b (Dijkstra sur les cases de l'île), ou null. */
export function voieTrain(m, ile, a, b) {
  const C = m.carte.cases, occ = occupation(m), d = new Map([[a, 0]]), de = new Map(), file = [a], fait = new Set();
  while (file.length) {
    let k = 0; for (let i = 1; i < file.length; i++) if (d.get(file[i]) < d.get(file[k])) k = i;
    const c = file.splice(k, 1)[0]; if (c === b) break; if (fait.has(c)) continue; fait.add(c);
    for (const n of C[c].v) {
      const N = C[n], o = occ.get(n);
      if (N.ile !== ile.id || !(N.sol || N.fleuve) || (o?.q && n !== b) || o?.defense) continue; // militaire (ni à travers une défense) // (pas à travers un quartier ; une route, oui : la voie la longe)
      const x = d.get(c) + (N.fleuve ? TRAIN.pont : 1);
      if (x < (d.get(n) ?? Infinity)) { d.set(n, x); de.set(n, c); file.push(n); }
    }
  }
  if (!de.has(b)) return null;
  const l = [b]; while (l[0] !== a) l.unshift(de.get(l[0]));
  return l;
}
export function ouvrirTrain(m, ile, a, b) {
  const gare = (c) => ile.quartiers.find(q => q.c === c && q.type === 'gare');
  if (a === b || !gare(a) || !gare(b)) return 'Il faut deux gares de votre île';
  if (ile.trains.some(l => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return 'La ligne existe déjà';
  const cases = voieTrain(m, ile, a, b); if (!cases) return 'Pas de passage : la voie ne traverse ni les quartiers ni la mer';
  const cout = coutTrain(m, cases); if (ile.tresor < cout) return `Pas assez d’argent (${fmtE(cout)} €)`;
  ile.tresor -= cout; ile.trains.push({ a, b, cases }); changer(m);
  noter(m, `Ligne de train ouverte à ${ile.nom} (${cases.length} cases)`, 'bon', ile.id === m.joueur ? m.joueur : -1);
  calculer(m, ile); return '';
}
export function fermerTrain(m, ile, a, b) {
  const n = ile.trains.length; ile.trains = ile.trains.filter(l => !((l.a === a && l.b === b) || (l.a === b && l.b === a)));
  if (ile.trains.length === n) return 'Pas de ligne'; changer(m); calculer(m, ile); return '';
}
const fmtE = (n) => Math.round(n).toLocaleString('fr-FR');

// ── Les bus et les trams ─────────────────────────────────────
// Un quartier reçoit un arrêt de bus ou une station de tram (q.arret, depuis sa fiche ; pas d'emplacement de spécialité pris, le tram
// remplace le bus). Le réseau se forme tout seul, refait à chaque calcul : un arbre couvrant relie chaque arrêt au plus proche de ceux
// déjà reliés, par le plus court chemin sur les routes et les quartiers reliés au centre (les routes d'abord). Les bus passent par tous
// les arrêts, les trams d'une station de tram à l'autre ; les quartiers à 1 case d'une ligne en profitent (calculer, ARRETS).
/** Le réseau des arrêts dont le genre est dans genres : [{ a, b, cases }…] (cases : le trajet de a à b, les deux bouts compris). */
function reseau(m, ile, serv, genres, vus) { // (vus : les chemins déjà cherchés depuis un arrêt, communs aux deux réseaux)
  const C = m.carte.cases, occ = occupation(m), arrets = ile.quartiers.filter(q => genres.includes(q.arret) && q.etat !== 'ruine' && q.etat !== 'friche' && serv.has(q.c)).map(q => q.c);
  if (arrets.length < 2) return [];
  const chemins = (a) => { // (Dijkstra depuis a, file par seaux de distance : une route coûte 1, la traversée d'un quartier 2)
    const d = new Map([[a, 0]]), de = new Map(), seaux = [[a]];
    for (let x = 0; x < seaux.length; x++) for (const c of seaux[x] || []) if (d.get(c) === x) for (const n of C[c].v) {
      const dn = d.get(n) ?? Infinity; if (dn <= x || !serv.has(n)) continue; const y = x + (occ.get(n)?.q ? 2 : 1); if (y < dn && Mer.communique(m, c, n)) { d.set(n, y); de.set(n, c); (seaux[y] ||= []).push(n); }
    }
    return { d, de };
  };
  for (const c of arrets) if (!vus.has(c)) vus.set(c, chemins(c));
  const P = vus, dans = [arrets[0]], hors = new Set(arrets.slice(1)), lignes = [];
  while (hors.size) {
    let best = null; for (const a of dans) for (const b of hors) { const x = P.get(a).d.get(b); if (x != null && (!best || x < best[2])) best = [a, b, x]; }
    if (!best) break;
    const [a, b] = best, cases = [b]; while (cases[0] !== a) cases.unshift(P.get(a).de.get(cases[0]));
    lignes.push({ a, b, cases }); dans.push(b); hors.delete(b);
  }
  return lignes;
}
/** '' si l'arrêt (genre 'bus' ou 'tram') peut être posé sur le quartier de la case c, sinon la raison. */
export function peutPoserArret(m, ile, c, genre) {
  const q = ile.quartiers.find(x => x.c === c), A = ARRETS[genre];
  if (!q || !A) return 'Pas de quartier';
  const attend = St.verrou(ile, genre); if (attend) return attend;
  if (q.arret === genre) return 'Déjà là';
  if (q.arret === 'tram') return 'Une station de tram dessert déjà le quartier';
  if (q.etat === 'ruine') return 'Le quartier est en ruine';
  return ile.tresor < A.cout ? 'Pas assez d’argent' : '';
}
export function poserArret(m, ile, c, genre) {
  const r = peutPoserArret(m, ile, c, genre); if (r) return r;
  ile.tresor -= ARRETS[genre].cout; ile.quartiers.find(x => x.c === c).arret = genre; calculer(m, ile); return '';
}
export function retirerArret(m, ile, c) { const q = ile.quartiers.find(x => x.c === c); if (!q?.arret) return 'Pas d’arrêt'; delete q.arret; calculer(m, ile); return ''; }
/** La charge des routes et des quartiers reliés de l'île, pour la circulation visible : case → 0 (vide) à 2 (bouchée). La congestion de
 *  l'île, plus forte près des quartiers (selon leur niveau) et de leurs camions (voisinage trafic), allégée le long des lignes de bus et de tram. */
export function chargeRoutes(m, ile) {
  const C = m.carte.cases, t = ile._t, av = new Set(Tr.avenues(ile)), pi = new Set(Tr.pietonnes(ile)), sb = new Set(t.bus.flatMap(l => l.cases)), st = new Set(t.tram.flatMap(l => l.cases)), out = new Map();
  for (const c of t.serv) {
    let x = 0; for (const q of t.actifs) { const d = dist(C[q.c], C[c]), f = d <= 1 ? 1 : d <= 2 ? 0.4 : 0; if (f) x += f * (0.25 * q.niveau + 0.3 * Math.max(0, t.V.get(q).voisinage.trafic?.[0] || 0) * Tr.camionsEn(C, ile, c)); }
    out.set(c, pi.has(c) ? 0 : clamp(t.congestion * x / 4 * (st.has(c) ? 0.4 : sb.has(c) ? 0.6 : 1) * (av.has(c) ? 0.5 : 1), 0, 2)); // transports (une avenue : deux fois plus fluide)
  }
  return out;
}

// ── Les ferries ──────────────────────────────────────────────
// Une ligne de ferry (m.ferries : clés 'a|b') relie deux îles qui ont chacune un port en service. Elle se paie une fois (coutFerry, par
// celle qui l'ouvre), puis chaque bout paie son entretien ; tant que les deux ports marchent, les touristes de chaque île choisissent
// l'autre deux fois plus volontiers, et la ligne entretient les relations comme un contrat. Les IA en ouvrent entre elles.
export const coutFerry = (m, a, b) => Math.round(coutLien(m, a, b) * 2 * Mer.prixFerry(m, a, b));
export const entretienFerry = (m, a, b) => Math.round(coutLien(m, a, b) / 50 * Mer.prixFerry(m, a, b));
/** Les lignes de l'île id (ou toutes) : [[a, b]…]. */
export const lignes = (m, id) => m.ferries.map(k => k.split('|').map(Number)).filter(l => id == null || l.includes(id));
/** La ligne a–b existe et ses deux ports sont en service. */
export const ferry = (m, a, b) => m.ferries.includes(cle(a, b)) && port(m.iles[a]) && port(m.iles[b]) && !Epi.portsFermes(m.iles[a]) && !Epi.portsFermes(m.iles[b]) && !(m.militaire && (Mil.bloque(m, a) || Mil.bloque(m, b))); // militaire (blocus)
export function ouvrirFerry(m, ile, autre) {
  const b = m.iles[autre]; if (!b || b === ile) return 'Île inconnue';
  if (m.ferries.includes(cle(ile.id, autre))) return 'La ligne existe déjà';
  if (!port(ile) || !port(b)) return 'Il faut un port en service sur les deux îles';
  if (embargo(m, ile.id, autre) || relation(m, ile.id, autre) < -30) return `${b.nom} refuse la ligne`;
  const cout = coutFerry(m, ile.id, autre); if (ile.tresor < cout) return `Pas assez d’argent (${cout} €)`;
  ile.tresor -= cout; m.ferries.push(cle(ile.id, autre)); modRel(m, ile.id, autre, 3);
  noter(m, `Ligne de ferry ouverte entre ${ile.nom} et ${b.nom}`, 'bon', [ile.id, autre].includes(m.joueur) ? m.joueur : -1);
  calculer(m, ile); calculer(m, b); return '';
}
/** Prend ou lève une mesure contre l'épidémie (MESURES : ports, confinement, vaccin). */
export function mesure(m, ile, id, oui) { const r = Epi.prendreMesure(m, ile, id, oui); if (!r) for (const i of m.iles) calculer(m, i); return r; }
export function fermerFerry(m, ile, autre) {
  const k = cle(ile.id, autre); if (!m.ferries.includes(k)) return 'Pas de ligne';
  m.ferries = m.ferries.filter(x => x !== k); calculer(m, ile); calculer(m, m.iles[autre]); return '';
}

/** Le joueur refuse : au 3e refus de suite, plus de proposition de cette île pendant 6 mois (le Conquérant le prend mal : relation −3). */
export function refuserProposition(m, id) {
  const p = m.propositions.find(x => x.id === id); if (!p) return;
  const ia = m.iles[p.auteur]; m.propositions = m.propositions.filter(x => x !== p);
  if ((ia.refus = (ia.refus || 0) + 1) < 3) return;
  ia.refus = 0; ia.pauseOffres = m.mois + 6;
  if (Dir.dirigeantDe(m, ia).cle === 'conquerant') modRel(m, ia.id, m.joueur, -3); // ia
}
export function annulerContrat(m, id, par = m.joueur) {
  const c = m.contrats.find(x => x.id === id); if (!c || ![c.de, c.vers].includes(par)) return;
  m.contrats = m.contrats.filter(x => x !== c);
  const autre = c.de === par ? c.vers : c.de; Dip.fait(m, autre, par, 'rupture'); // ia (−15 × rancune, retenu 24 mois)
  noter(m, `${par === m.joueur ? 'Vous rompez' : nom(m, par) + ' rompt'} le contrat ${RES[c.res].icone} avec ${nom(m, par === m.joueur ? autre : m.joueur)}`, 'mal', [c.de, c.vers].includes(m.joueur) ? m.joueur : -1);
  for (const i of [c.de, c.vers]) calculer(m, m.iles[i]);
}

// ── Le mois ──────────────────────────────────────────────────
export function avancer(m) {
  m.mois++;
  Sec.debut(m, (texte, genre, ile) => noter(m, texte, genre, ile)); // (évacuations du mois)
  G.evenements(m, () => alea(m), (texte, genre, ile) => noter(m, texte, genre, ile)); // (météo, alertes, tempêtes, crues, canicule, grèves…)
  catastrophes(m, () => alea(m), (texte, genre, ile) => noter(m, texte, genre, ile)); // (éruption, raz-de-marée, grande crue, séisme, tornade)
  Sec.mois(m, (texte, genre, ile) => noter(m, texte, genre, ile)); // (feux de forêt, puis les secours : secours.js)
  for (const ile of m.iles) { ile.finances = {}; calculer(m, ile); }
  const env = Env.moisEnvironnement(m, () => alea(m)); // (environnement.js : stocks d'air et d'eau, sols, malades, CO₂, vent)
  if (m.vie) { Cl.mois(m, (texte, genre) => noter(m, texte, genre, m.joueur ?? -1)); Conseil.mois(m); Et.mois(m, i => ligne(m, i), (texte, genre) => noter(m, texte, genre)); }
  Dip.plaintes(m, env.plaintes); // ia (le Diplomate les retient : × rancune, mémoire 24 mois)
  for (const n of env.notes) noter(m, n.texte, n.genre, n.ile);
  Epi.epidemies(m, () => alea(m.aleaEpidemie ??= { alea: m.alea }), (texte, genre, ile) => noter(m, texte, genre, ile), // (son propre hasard : une partie sans épidémie se déroule comme avant)
    (a, b) => (ferry(m, a.id, b.id) ? 'ferry' : m.contrats.some(c => !RES[c.res].reseau && cle(c.de, c.vers) === cle(a.id, b.id)) ? 'cargo' : ''));
  Gd.mois(m); // idees (les Jeux ou l'Exposition universelle, tous les 8 ans)
  tourisme(m); if (m.vie) Co.mois(m, () => alea(m), (texte, genre) => noter(m, texte, genre, m.joueur ?? -1));
  // les contrats : on paie, on compte les mois
  for (const c of [...m.contrats]) {
    if (Epi.suspendu(m, c)) continue; // (un port fermé par l'épidémie : ni livré, ni payé, ni compté)
    const a = m.iles[c.vers], v = m.iles[c.de], s = Math.round(c.qte * c.prix), coupe = transport(m, c.de, c.vers, c.res).raison; // (un port démoli ou perdu : rien ne passe plus)
    if (coupe) { m.contrats = m.contrats.filter(x => x !== c); if ([c.de, c.vers].includes(m.joueur)) noter(m, `Contrat ${RES[c.res].icone} avec ${nom(m, c.de === m.joueur ? c.vers : c.de)} rompu : ${coupe}`, 'mal'); calculer(m, a); calculer(m, v); continue; }
    a.tresor -= s; v.tresor += s; a.finances.contrats = (a.finances.contrats || 0) - s; v.finances.contrats = (v.finances.contrats || 0) + s;
    if (--c.mois <= 0) { m.contrats = m.contrats.filter(x => x !== c); if ([c.de, c.vers].includes(m.joueur)) noter(m, `Fin du contrat ${RES[c.res].icone} avec ${nom(m, c.de === m.joueur ? c.vers : c.de)}`); }
  }
  for (const ile of m.iles) moisIle(m, ile);
  moisMaires(m); // idees (les quartiers confiés à un maire)
  IA.mois(m); // (ia/index.js : les IA des îles, puis le commerce et la diplomatie)
  Mer.mois(m); // merveilles (les chantiers, la course, celles des IA)
  if (m.militaire) { Mil.mois(m, ctxMil(m)); changer(m); } // militaire (missions, combats, menaces, armées des IA, guerres)
  m.propositions = m.propositions.filter(p => p.expire > m.mois);
  for (const ile of m.iles) calculer(m, ile);
  relever(m); // idees (les courbes)
  const j = m.iles[m.joueur]; if (j && m.vie) An.mois(m, j);
  if (!j) { for (const i of m.iles) { const f = G.enFaillite(i); if (f && !i.faillite) noter(m, `Faillite : ${i.nom} croule sous les dettes`, 'mal', i.id); i.faillite = f; } return; } // (spectateur : ni objectifs ni fin de partie)
  for (const o of OBJECTIFS) if (!m.objectifs.includes(o.id) && o.test(m, j)) { m.objectifs.push(o.id); noter(m, `Objectif atteint : ${o.nom}`, 'bon'); }
  if (!m.victoire && !m.faillite && m.objectifs.length === OBJECTIFS.length) { m.victoire = true; noter(m, 'Tous les objectifs sont atteints : victoire !', 'bon'); }
  // la faillite (défaite, puis bac à sable) et ses alertes, chacune une fois : 3 mois dans le rouge ; à moins de 5 000 € du trésor qui la déclenche
  const seuil = FAILLITE, bord = j.tresor < seuil - FAILLITE / 2; // (enFaillite : le découvert sous FAILLITE)
  j.moisRouge = j.tresor < 0 ? (j.moisRouge || 0) + 1 : 0;
  if (!m.faillite && j.moisRouge === 3) noter(m, `⚠️ Trésor dans le rouge depuis 3 mois : la faillite tombe s’il passe sous ${fmtE(seuil)} €`, 'mal');
  if (!m.faillite && bord && !j.auBord) noter(m, `⚠️ Au bord de la faillite : trésor ${fmtE(j.tresor)} €, la faillite tombe sous ${fmtE(seuil)} €`, 'mal');
  const averti = j.auBord; j.auBord = bord || (j.auBord && j.tresor < seuil - FAILLITE); // (réarmée une fois revenu à 10 000 € du seuil)
  if (!m.faillite && averti && G.enFaillite(j)) { m.faillite = true; noter(m, 'Faillite : le découvert est trop lourd, la partie est perdue (vous pouvez continuer en bac à sable).', 'mal'); } // (averti le mois d'avant : un mois pour réagir, même après une grosse dépense)
}

function tourisme(m) {
  const attr = m.iles.map(i => i._t.attrait * (0.5 + i.bonheur / 100) * (1 + (i.bonus.tourisme || 0)) * (i.quartiers.some(q => q.type === 'aerodrome' && q.etat === 'actif') ? 1.5 : 1));
  Gd.elan(m, attr); // idees
  for (const i of m.iles) i.touristes = 0;
  const saison = G.effetsMeteo(m).tourisme; // (plus de départs l'été, moins l'hiver)
  for (const j of m.iles) {
    if (Epi.portsFermes(j)) continue;
    const dest = m.iles.filter(i => i !== j && !Epi.portsFermes(i) && !embargo(m, i.id, j.id) && relation(m, i.id, j.id) > -30), w = (i) => attr[i.id] ** 0.8 * (ferry(m, i.id, j.id) ? 1 + Tr.envieFerry(i, j) : 1); // (rendement décroissant : la plus attirante ne prend pas tout ; un ferry double l'envie)
    const tot = dest.reduce((s, i) => s + w(i), 0);
    if (tot > 0) for (const i of dest) i.touristes += j.pop * 0.03 * saison * w(i) / tot;
  }
  for (const i of m.iles) { i.touristes = Math.round(Math.min(i.touristes, i._t.hotel)); i.finances.tourisme = i.touristes * 6; }
}

/** (q) → 'tram', 'bus' ou '' : la ligne qui passe dans ce quartier ou juste à côté. */
export function ligne(m, ile) {
  const C = m.carte.cases, pres = (L) => (q) => L.some(l => l.cases.some(c => c === q.c || C[q.c].v.includes(c))), tram = pres(ile._t.tram), bus = pres(ile._t.bus); return (q) => (tram(q) ? 'tram' : bus(q) ? 'bus' : '');
}
/** Ce qu'il faut au quartier q pour monter d'un niveau ; au niveau 3 ou en friche, pour ne pas être abandonné (un équipement : la route seule).
 *  [{ id, ok, x : où il en est, but : ce qu'il faut, grave : il finira à l'abandon }] : la règle de moisIle elle-même, que la fiche affiche. */
export function conditions(ile, q, t = ile._t, r = ile.ratio) {
  const T = TYPES[q.type], n = q.niveau, L = [], C = (id, ok, x, but, grave = false) => L.push({ id, ok, x, but, grave: !ok && grave });
  if (T.merveille || T.sauvage) return L; const noir = ile.rayons != null && q.etat !== 'friche'; // (option « vie » : seuls les quartiers coupés manquent de courant)
  if (q.type === 'centre') { const but = q.rang ? St.STADES[ile.stade]?.pop : [0, 2500, 8000][n]; if (but != null) C('etape', q.rang ? ile.pop >= but : ile.pop > but, ile.pop, but); return L; }
  C('route', t.serv.has(q.c), 0, 0, true); if (q.inonde) C('mer', false, 0, 0); if (!T.croit) { if (q.eteint) C('elec', false, r.elec, 1); return L; }
  const haut = n >= 3 || q.etat === 'friche', habitat = T.genre === 'habitat', plein = haut ? 0.6 : 1, cadre = haut ? -14 : habitat && n >= 2 ? 2 : -6, joie = haut ? 30 : habitat ? 40 + 12 * n : 35 + 10 * n;
  C('elec', noir ? !q.eteint && (haut || r.elec >= plein) : r.elec >= plein, r.elec, plein, noir ? !!q.eteint && r.elec < 0.6 : r.elec < 0.6); C('eau', r.eau >= plein, r.eau, plein, r.eau < 0.6 && !ile.secheresse);
  C('cadre', haut || cadre === 2 ? q.cadre >= cadre : q.cadre > cadre, q.cadre, cadre, q.cadre < -14); C('bonheur', ile.bonheur >= joie, ile.bonheur, joie, ile.bonheur < 30);
  if (haut) return L;
  C('trafic', t.congestion < 1.15, t.congestion, 1.15); if (habitat) C('habitants', ile.pop > t.logement * 0.8, ile.pop, t.logement * 0.8); else C('travailleurs', t.actifsPop >= t.emplois * 0.95, t.actifsPop, t.emplois * 0.95);
  if (habitat && n === 2) { C('ecole', !!q._eq?.ecole); C('superieur', !!(q._eq?.campus || q._eq?.hopital)); }
  const tech = raisonTech(q, ile); C('tech', !tech, tech); return L;
}
/** Les impôts, les ventes au marché libre, et le bonheur vers lequel va l'île, d'après son bilan. */
function impotsDe(m, ile, t = ile._t) {
  const gouv = ile.quartiers.some(q => q.type === 'gouvernement' && q.etat === 'actif') ? 1.15 : 1;
  return Math.round((ile.pop * 0.03 * (m.vie ? Vie.revenus(t.vie) : 1) + t.impotsEnt * 0.015) * ile.taux * gouv * (1 + (ile.bonus.impots || 0)));
}
function ventesDe(m, ile) {
  let s = 0; for (const res of Object.keys(RES)) if (RES[res].produit && ile.bilan[res].solde > 0) s += Math.round(ile.bilan[res].solde * Co.prix(m, res) * (port(ile) && !Epi.portsFermes(ile) ? 0.4 : 0.15) * (1 + (ile.bonus.commerce || 0))); return s; // le surplus vendu au marché libre
}
function bonheurVise(m, ile, t = ile._t, r = ile.ratio) {
  const loisir = Math.min(15, t.loisir * 4000 / Math.max(ile.pop, 2000)), congestion = clamp((t.congestion - 1) * 40, 0, 25);
  const cible = 52 + clamp(t.cadreHabitat * 1.2, -25, 25) + loisir - (ile.taux - 8) * 2.5 - (m.vie ? Coup.gene(ile) : (1 - Math.min(1, r.elec)) * 40) - (1 - Math.min(1, r.eau)) * 40
    - (1 - Math.min(1, r.dechets)) * 25 - t.chomage * 35 - congestion + (t.satisf - 0.6) * 12 + (ile.bonus.bonheur || 0) + 3 * t.educ.soin + Tr.bonheurBillet(ile) + (m.vie ? Vie.bonheur(t.vie, ile.pop, ile) : 0); // (un hôpital à portée rassure)
  return clamp(cible, 0, 100);
}
const popVisee = (t, bonheur) => Math.min(t.logement * clamp(0.35 + bonheur / 90, 0.35, 1.1), t.emplois * 2.2 + 1500);
/** Où va l'île telle qu'elle est (annee.js) : { bonheur, habitants, recettes, argent par mois }. */
export function attendu(m, ile) {
  const t = ile._t, bonheur = bonheurVise(m, ile), habitants = popVisee(t, bonheur), touristes = Math.min(t.hotel, t.attrait * (0.5 + bonheur / 100) * (1 + (ile.bonus.tourisme || 0)) * 3), recettes = impotsDe(m, { ...ile, pop: Math.min(ile.pop, habitants) }) + ventesDe(m, ile) + touristes * 6; // shortcut: le partage des touristes entre les îles est ignoré, à reprendre si le journal juge mal les quartiers touristiques
  return { bonheur, habitants, recettes, argent: recettes - t.entretien - P.coutLois(ile.lois, ile.pop) + (ile.suites ? Choix.mensuel(ile) : 0) };
}
function moisIle(m, ile) {
  const t = ile._t, r = ile.ratio, F = ile.finances;
  ile.stock = t.silos.stock + t.silos.entree - t.silos.sortie; // (le stock du mois, une fois ; les silos en travaux le gardent, en ruine il est perdu)
  // les finances
  F.impots = impotsDe(m, ile); F.ventes = ventesDe(m, ile);
  F.entretien = -Math.round(t.entretien);
  F.billets = t.lignes.recettes; F.lignes = 0 - t.lignes.frais; ile.tresor += F.billets + F.lignes; // transports (au billet et aux fréquences normaux : zéro à eux deux)
  F.interets = ile.tresor < 0 ? Math.round(ile.tresor * 0.02) : 0;
  F.emprunts = G.prelever(ile); if (ile.evts.greve) F.impots = Math.round(F.impots * 0.8);
  F.lois = 0 - P.coutLois(ile.lois, ile.pop); ile.tresor += F.lois; if (ile.mandat.bloque) F.impots = Math.round(F.impots * (1 - P.MANDAT.impots)); // politique
  if (ile.armee) { F.armee = -Mil.entretien(ile); ile.tresor += F.armee; } // militaire (unités et défenses)
  ile.tresor += F.impots + F.ventes + (F.tourisme || 0) + F.entretien + F.interets + F.emprunts;
  // le bonheur
  const cible = bonheurVise(m, ile);
  ile.bonheur = Math.round((ile.bonheur + (cible - ile.bonheur) * 0.25) * 10) / 10;
  ile.moisHeureux = ile.bonheur >= 75 && ile.pop >= 15000 ? ile.moisHeureux + 1 : 0; // (l'objectif bonheur : une vraie ville, pas un village heureux)
  // la population
  const cpop = popVisee(t, ile.bonheur);
  ile.pop = Math.max(0, Math.round(ile.pop + (cpop - ile.pop) * 0.15));
  const stade = St.mois(ile); if (stade) { m.evenements.push({ type: 'stade', ile: ile.id, c: ile.quartiers[0].c, stade: ile.stade }); if (!ile.ia || m.joueur == null) noter(m, `🎉 ${ile.nom} devient ${stade.un} ${stade.nom.toLowerCase()} : ${fmtE(stade.prime)} € de prime`, 'bon', ile.id); }
  if (m.vie) { // les âges, les loyers, la délinquance, les rayons
    if (stade) Vie.rajeunir(ile.quartiers[0]);
    Vie.mois(m, ile, { dist, pres: ligne(m, ile), noter: (texte, genre) => noter(m, texte, genre, ile.id), possible: possible(ile) });
    Faune.mois(m, ile, (texte, genre) => noter(m, texte, genre, ile.id)); Choix.mois(m, ile);
    Lit.mois(m, ile, (texte, genre) => noter(m, texte, genre, ile.id)); Coup.mois(ile, (texte, genre) => noter(m, texte, genre, ile.id));
    const dire = (texte, genre) => noter(m, texte, genre, ile.id); Pe.mois(ile, dire); Sech.mois(m, ile, dire, () => calculer(m, ile)); Car.mois(m, ile, dire); Esp.mois(m, ile, dire);
  }
  // la recherche
  ile.rp += t.recherche * (1 + (ile.bonus.recherche || 0));
  if (!ile.recherche && ile.ia) ile.recherche = IA.recherche(m, ile);
  const T = TECHS.find(x => x.id === ile.recherche);
  if (T && ile.rp >= T.cout) { ile.rp -= T.cout; ile.techs.push(T.id); ile.recherche = null; noter(m, `Découverte : ${T.nom}`, 'bon', ile.id); }
  // les quartiers : chantiers, croissance, abandon, incendies et accidents
  const triste = ile.bonheur < 30 || (r.eau < 0.6 && !ile.secheresse);
  const partent = new Set(ile.quartiers.filter(q => q.etat === 'actif' && q.malus >= 2).sort((x, y) => x.cadre - y.cadre || x.c - y.c).slice(0, Math.ceil(ile.quartiers.length / 20))); // (une ville qui va mal se vide peu à peu, les plus mal placés d'abord : toute d'un coup, elle ne s'en relevait jamais)
  for (const q of ile.quartiers) {
    const Tq = TYPES[q.type], desservi = t.serv.has(q.c), recu = q.recu || {};
    if (Tq.sauvage) continue; const mauvais = triste || (r.elec < 0.6 && (!m.vie || q.etat === 'friche' || q.eteint));
    if (Tq.merveille) continue; // merveilles (son chantier : Mer.mois ; ni incendie, ni abandon)
    if (q.etat === 'chantier') { if (--q.mois <= 0) { q.etat = 'actif'; if (m.vie && Vie.vieillit(q)) q.age = 0; if (!q.apres) noter(m, `${Tq.nom} : travaux terminés`, 'info', ile.id); q.apres = null; } continue; }
    if (q.etat === 'ruine') continue;
    if (q.etat === 'friche') { if ((!Tq.croit || !mauvais) && desservi && ++q.bon >= 2) { q.etat = 'actif'; q.bon = 0; q.malus = 0; } continue; }
    if (q.type !== 'centre' && (!desservi || (Tq.croit && (mauvais || q.cadre < -14)))) { // (un équipement ne s'arrête pas quand la ville va mal : il la ferait aller plus mal)
      if (++q.malus >= 3 && desservi && q.cadre >= -14 && !partent.has(q)) q.malus = 2; // (son tour viendra)
      if (q.malus >= 3) { q.etat = 'friche'; q.malus = 0; noter(m, `${Tq.nom} à l’abandon (${!desservi ? 'non desservi' : q.cadre < -14 ? 'voisinage invivable' : 'la ville va mal'})`, 'mal', ile.id); }
    } else q.malus = 0;
    const grandit = (Tq.croit || q.type === 'centre') && !q.rang && q.niveau < 3 && conditions(ile, q, t, r).every(c => c.ok);
    if (grandit) { if (++q.bon >= 2 && alea(m) < 0.5) { Vie.rajeunir(q); q.niveau++; q.bon = 0; q.etat = 'chantier'; q.mois = 1; q.apres = 'actif'; } } else q.bon = 0;
    if (q.type !== 'centre' && alea(m) < 0.003 * (ile.pop < 3000 ? 0.3 : 1) / (1 + (recu.securite || 0))) { q.etat = 'ruine'; m.evenements.push({ type: 'incendie', ile: ile.id, c: q.c }); noter(m, `Incendie : ${Tq.nom} en ruine${recu.securite ? '' : ' (aucune caserne à proximité)'}`, 'mal', ile.id); }
    const risque = t.V.get(q).voisinage.risque?.[0] || 0;
    if (risque && q.etat === 'actif' && alea(m) < 0.002 * risque / (1 + (recu.securite || 0))) { q.etat = 'ruine'; m.evenements.push({ type: 'accident', ile: ile.id, c: q.c }); ile.bonheur -= 8; noter(m, `Accident industriel : ${Tq.nom} détruit`, 'mal', ile.id); }
  }
  Sec.secourir(m, ile, (texte, genre, i) => noter(m, texte, genre, i)); // (incendies et accidents)
  changer(m); calculer(m, ile); // (l'IA décide sur l'état de fin de mois)
  P.mois(ile, m.mois, () => alea(m), (texte, genre) => noter(m, texte, genre, ile.id), { ia: ile.ia, stade: ile.quartiers.some(q => q.type === 'divertissement' && q.etat === 'actif'), tresor: ile.tresor, pop: ile.pop, confinee: !!ile.mesures?.confinement, loi: ile.dirigeant?.cle === 'savante' && 'education_gratuite' }); // politique
}

// ── Les îles IA (ia/) ────────────────────────────────────────

/** Le classement de l'archipel. */
export const classement = (m) => [...m.iles].sort((a, b) => b.pop + b.tresor / 40 + 10 * (b.armee?.puissance || 0) - (a.pop + a.tresor / 40 + 10 * (a.armee?.puissance || 0))); // militaire (la puissance)

// ── Le mode militaire : les actions du joueur (militaire.js), puis le bilan des îles touchées ─ // militaire
const ctxMil = (m) => ({ A: () => alea(m), N: (texte, genre, ile) => noter(m, texte, genre, ile), modRel: (a, b, d) => modRel(m, a, b, d), relation: (a, b) => relation(m, a, b),
  calculer: (ile) => { changer(m); calculer(m, ile); }, libre: (c) => { changer(m); return libre(m, c) && !railEn(m, c); }, caseDefense: (ile, type) => caseDefense(m, ile, type) });
const apres = (m, iles, r) => { if (!r) { changer(m); for (const i of iles) calculer(m, i); } return r; };
export const recruter = (m, ile, modele) => apres(m, [ile], Mil.recruter(m, ile, modele));
export const licencier = (m, ile, id) => apres(m, [ile], Mil.licencier(m, ile, id));
export const poserDefense = (m, ile, type, c) => apres(m, [ile], Mil.poserDefense(m, ile, type, c, ctxMil(m).libre));
export const peutPoserDefense = (m, ile, type, c) => Mil.peutPoserDefense(m, ile, type, c, ctxMil(m).libre);
export const declarerGuerre = (m, ile, autre) => Mil.declarerGuerre(m, ile.id, autre, ctxMil(m));
export const faireLaPaix = (m, ile, autre) => Mil.faireLaPaix(m, ile.id, autre, ctxMil(m));
/** La case d'une défense de l'IA : libre, près du centre (antinavire : sur la côte, près du port). */
function caseDefense(m, ile, type) {
  const C = m.carte.cases, D = Mil.DEFENSES[type], centre = C[(D.cote && ile.quartiers.find(q => q.type === 'port') || ile.quartiers[0]).c];
  let best = null, score = Infinity;
  for (const c of m.carte.iles[ile.id].cases.map(i => C[i])) {
    if (!c.sol || (D.cote && !c.cote) || !libre(m, c.i) || railEn(m, c.i) || !c.v.some(n => occupation(m).get(n)?.ile === ile)) continue;
    const s = Math.abs(dist(c, centre) - 3) + alea(m); if (s < score) { score = s; best = c.i; }
  }
  return best;
}

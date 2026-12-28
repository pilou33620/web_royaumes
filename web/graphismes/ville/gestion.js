// ─────────────────────────────────────────────────────────────
//  Simulation de ville : la gestion (budget des services, emprunts, météo et événements, difficulté).
//  Des fonctions sur l'état du monde, sans rendu, appelées par simulation.js ; le hasard (A) et le journal (N) leur sont passés.
// ─────────────────────────────────────────────────────────────
import * as Cl from './climat.js';
import { enOrbite } from './espace.js';
import { TYPES, VOISINAGE, RES, TRESOR_DEPART, FAILLITE } from './donnees.js';
import { normaliser as normaliserPolitique } from './politique.js'; // politique
import { normaliser as normaliserMilitaire } from './militaire.js'; // militaire
import * as T from './ia/tresorier.js'; // ia
import { normaliser as normaliserTransports } from './transports.js'; // transports
import { aLaMerveille, phareProtege } from './merveilles.js'; // merveilles

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ── La difficulté ────────────────────────────────────────────
/** Les aides du joueur et le monde : tresor : trésor de départ du joueur · freq / force : fréquence et gravité des événements (toutes les îles) ·
 *  taux : base du taux d'emprunt du joueur (%) · plafond : multiplicateur de son plafond d'emprunt. Les IA n'ont plus de bonus caché :
 *  leur difficulté passe par reglages(m) (ia/dirigeants.js : hasard, horizon, actions, agressivité, adaptation, mois de pause) et leurs
 *  emprunts suivent le niveau normal. */
export const DIFFICULTES = {
  facile: { nom: 'Facile', tresor: 40000, freq: 0.5, force: 0.7, taux: 2, plafond: 1.5 },
  normal: { nom: 'Normal', tresor: TRESOR_DEPART, freq: 1, force: 1, taux: 3, plafond: 1 },
  difficile: { nom: 'Difficile', tresor: 20000, freq: 1.6, force: 1.4, taux: 4.5, plafond: 0.7 },
};
export const difficulte = (m) => DIFFICULTES[m.difficulte] || DIFFICULTES.normal;
/** Les catastrophes naturelles (catastrophes.js), choisies au début de la partie : freq multiplie leur fréquence (0 : jamais). */
export const CATASTROPHES = { aucune: { nom: 'Aucune', freq: 0 }, rares: { nom: 'Rares', freq: 0.5 }, normales: { nom: 'Normales', freq: 1 }, frequentes: { nom: 'Fréquentes', freq: 2 } };

/** Les champs de gestion d'un monde, avec leurs valeurs par défaut (nouvelle partie ou ancienne sauvegarde). */
export function normaliser(m) {
  m.difficulte = DIFFICULTES[m.difficulte] ? m.difficulte : 'normal';
  m.catastrophes = CATASTROPHES[m.catastrophes] ? m.catastrophes : 'normales'; // (une vieille sauvegarde : normales)
  m.meteo ??= 'clair'; m.alertes ??= []; m.evenements ??= [];
  if (m.militaire) normaliserMilitaire(m); // militaire (guerres, missions, menaces, armées)
  for (const ile of m.iles) {
    ile.budget = { ...BUDGET_DEFAUT, ...ile.budget }; ile.prets ??= []; ile.evts ??= {}; ile.trains ??= []; ile.mesures ??= {};
    normaliserTransports(ile); // transports (billet, fréquences, camions, avenues)
    normaliserPolitique(ile); // politique (lois, opinion, mandat)
    for (const q of ile.quartiers) if (q.type === 'industrie' && q.specs?.includes('chai')) { // (une vieille sauvegarde : le chai a quitté l'industrie, le vignoble agricole le remplace)
      q.specs = q.specs.filter(x => x !== 'chai'); ile.tresor += CHAI_REMBOURSE;
      if (ile.id === m.joueur) m.journal.unshift({ mois: m.mois, texte: `Le chai de votre zone industrielle ferme : le vin 🍷 vient désormais du Vignoble des quartiers agricoles. ${CHAI_REMBOURSE.toLocaleString('fr-FR')} € remboursés.`, genre: 'info' });
    }
  }
}
const CHAI_REMBOURSE = 3000; // (ce que coûtait la spécialité « Agroalimentaire et chai »)

// ── Le budget des services ───────────────────────────────────
export const SERVICES = { sante: 'Santé', securite: 'Sécurité', education: 'Éducation', transports: 'Transports', dechets: 'Déchets', reseaux: 'Énergie et eau' };
const BUDGET_DEFAUT = { sante: 1, securite: 1, education: 1, transports: 1, dechets: 1, reseaux: 1 };
const SERVICE_DE = { hopital: 'sante', securite: 'securite', campus: 'education', port: 'transports', aerodrome: 'transports', transports: 'transports',
  dechets: 'dechets', epuration: 'dechets', energie: 'reseaux', aqueduc: 'reseaux', dessalement: 'reseaux', barrage: 'reseaux', canal: 'transports' };
/** Le service d'un type de quartier (undefined : hors budget). Les routes relèvent des transports. */
export const serviceDe = (type) => SERVICE_DE[type];
export const budgetDe = (ile, service) => ile.budget?.[service] ?? 1;
/** Ce que rend un budget : proportionnel en dessous de 1, rendement décroissant au-dessus (1,5 → 1,25). */
export const efficacite = (b) => (b <= 1 ? b : 1 + (b - 1) / 2);
export function fixerBudget(ile, service, valeur) {
  if (!(service in SERVICES) || !Number.isFinite(valeur)) return 'Service inconnu';
  ile.budget[service] = Math.round(clamp(valeur, 0.5, 1.5) * 20) / 20; return '';
}

/** Ajuste les valeurs d'un quartier (valeurs(q)) à son île : budget de son service, dégâts, grève, canicule. */
export function ajuster(v, q, ile) {
  const s = SERVICE_DE[q.type];
  if (s) {
    const b = budgetDe(ile, s), e = efficacite(b);
    v.entretien *= b;
    if (s === 'transports') v.transport *= e;
    else if (s === 'dechets' || s === 'reseaux') for (const r in v.prod) v.prod[r] *= e;
    else for (const [g, [I, R]] of Object.entries(v.voisinage)) if (!VOISINAGE[g]?.mal) v.voisinage[g] = [I * e, R + Math.max(0, b - 1) * 2]; // (santé, sécurité, éducation… ; au-dessus de 100 %, une case de portée de plus à 150 %)
  }
  if (q.degats > 0) { for (const k of ['transport', 'hotel', 'attrait', 'loisir', 'recherche']) v[k] *= 0.5; v.logement *= 0.8; for (const r in v.prod) v.prod[r] *= 0.5; }
  if (q.evacue) { for (const k of ['hotel', 'attrait', 'loisir', 'recherche', 'impots']) v[k] = 0; for (const r in v.prod) if (RES[r]?.produit) v.prod[r] = 0; } // (évacué, à l'arrêt ce mois-ci ; le courant et l'eau gardent une équipe : secours.js)
  if (ile.evts?.greve) for (const r in v.prod) if (RES[r]?.produit) v.prod[r] *= 0.7;
  if (ile.mesures?.confinement) { for (const r in v.prod) if (RES[r]?.produit) v.prod[r] *= 0.75; v.loisir *= 0.5; v.attrait *= 0.5; } // (épidémie : epidemies.js)
  if (ile.evts?.canicule) for (const r of ['elec', 'eau']) if (v.conso[r]) v.conso[r] *= 1.2;
  const M = ile._meteo; if (!M) return; // (la saison et la météo du mois : effetsMeteo, posé par calculer)
  for (const s of v.specs || []) if (s.base === 'energie' && M[s.id]) v.prod.elec = (v.prod.elec || 0) + (s.effets?.prod?.elec || 0) * (M[s.id] - 1); // (éolien, solaire)
  if (q.type === 'barrage' && v.prod.elec) v.prod.elec *= M.barrage;
  if (TYPES[q.type].genre === 'habitat' && v.conso.elec) v.conso.elec *= M.chauffage;
  if (q.type === 'agricole' && q.niveau < 3) for (const r in v.prod) v.prod[r] *= recolte(M, v.specs);
}

// ── Les réparations ──────────────────────────────────────────
export const coutReparation = (q) => Math.round((TYPES[q.type].cout || 1000) * 0.12 * q.niveau);
export function reparer(m, ile, c) {
  const q = ile.quartiers.find(x => x.c === c); if (!(q?.degats > 0)) return 'Pas endommagé';
  const cout = coutReparation(q); if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; delete q.degats; return '';
}

// ── Les emprunts ─────────────────────────────────────────────
export const detteDe = (ile) => Math.round((ile.prets || []).reduce((s, p) => s + p.reste, 0));
const soldeMensuel = (ile) => Object.values(ile.finances || {}).reduce((a, b) => a + b, 0);
/** Les aides d'emprunt : celles de la difficulté pour le joueur, le niveau normal pour les IA (pas de bonus caché). */
const aides = (m, ile) => (ile.ia ? DIFFICULTES.normal : difficulte(m)); // ia
/** Ce que les banques prêtent au plus à l'île (dette comprise) : selon sa population et ses recettes. */
export function plafondEmprunt(m, ile) {
  const F = ile.finances || {}, recettes = Math.max(0, (F.impots || 0) + (F.tourisme || 0) + (F.ventes || 0));
  return Math.round(aides(m, ile).plafond * (15000 + ile.pop + recettes * 2) / 1000) * 1000;
}
/** L'offre de la banque pour montant € sur mois mois : { taux (annuel, %), mensualite, total, plafond, raison ('' si accordé) }. */
export function offreEmprunt(m, ile, montant, mois) {
  const dette = detteDe(ile), plafond = plafondEmprunt(m, ile), net = soldeMensuel(ile);
  const raison = !(Number.isFinite(montant) && montant >= 5000 && montant <= 50000) ? 'Le montant va de 5 000 à 50 000 €'
    : !(mois >= 12 && mois <= 120 && Number.isInteger(mois)) ? 'La durée va de 12 à 120 mois'
    : ile.tresor < FAILLITE / 2 ? 'Les banques ne prêtent plus à une île au bord de la faillite'
    : dette + montant > plafond ? `Plafond atteint : ${Math.max(0, plafond - dette)} € empruntables au plus` : '';
  const taux = Math.round(clamp(aides(m, ile).taux + 4 * (dette + (montant || 0)) / plafond + Math.max(0, (50 - ile.bonheur) / 8) + (net < 0 ? Math.min(3, -net / 400) : 0) + (mois > 60 ? 0.5 : 0), 3, 12) * 10) / 10;
  const r = taux / 1200, mensualite = Math.round(montant * r / (1 - (1 + r) ** -mois));
  return { taux, mensualite, total: mensualite * mois, plafond, raison };
}
export function emprunter(m, ile, montant, mois) {
  const o = offreEmprunt(m, ile, montant, mois); if (o.raison) return o.raison;
  ile.tresor += montant; ile.prets.push({ id: m.idc++, montant, reste: montant, taux: o.taux, mensualite: o.mensualite, mois, debut: m.mois }); return '';
}
/** Le remboursement anticipé : le capital restant, plus 2 % de pénalité. */
export const coutRemboursement = (p) => Math.round(p.reste * 1.02);
export function rembourser(m, ile, id) {
  const p = ile.prets.find(x => x.id === id); if (!p) return 'Prêt inconnu';
  const cout = coutRemboursement(p); if (ile.tresor < cout) return `Pas assez d’argent (${cout} €)`;
  ile.tresor -= cout; ile.prets = ile.prets.filter(x => x !== p); return '';
}
/** Les mensualités du mois (montant négatif, pour F.emprunts) ; les prêts soldés disparaissent. */
export function prelever(ile) {
  let tot = 0;
  for (const p of ile.prets) {
    const du = p.reste * (1 + p.taux / 1200), paie = Math.min(p.mensualite, du);
    p.reste = Math.round((du - paie) * 100) / 100; p.mois--; tot += paie;
  }
  ile.prets = ile.prets.filter(p => p.mois > 0 && p.reste >= 1);
  return -Math.round(tot) || 0;
}
/** L'IA emprunte pour un gros vœu si son Trésorier l'accepte (ia/tresorier.js). Compatibilité : l'ancien Bâtisseur ne donne pas l'urgence ;
 *  comme avant, un seul prêt à la fois pour lui (le nouveau appelle accepterEmprunt avec l'urgence du vœu). */
export const iaEmprunt = (m, ile, cout) => T.accepterEmprunt(m, ile, cout, ile.prets.length ? 0 : 1); // ia
/** Faillite : le trésor est dans le rouge et, dette des emprunts comprise, sous le seuil. */
export const enFaillite = (ile) => ile.tresor < FAILLITE; // (le découvert seul : les emprunts, échelonnés et plafonnés, n'y comptent pas)

// ── La météo et les événements ───────────────────────────────
// Les ids de météo sont ceux du moteur (clair, nuageux, pluie, brume, neige, gel, canicule, orage, tempete) ; la tempête et la canicule
// ne viennent que des événements. Saisons : s = 0 en janvier ; s = m.mois % 12, le mois affiché par la barre (dateTxt de jeu.js).
const METEO = { hiver: ['clair', 'nuageux', 'neige', 'gel', 'brume', 'pluie'], printemps: ['clair', 'nuageux', 'pluie', 'brume', 'clair', 'orage'],
  ete: ['clair', 'clair', 'nuageux', 'orage'], automne: ['clair', 'nuageux', 'pluie', 'brume', 'pluie', 'clair'] };
export const saison = (s) => (s === 11 || s <= 1 ? 'hiver' : s <= 4 ? 'printemps' : s <= 7 ? 'ete' : 'automne');
/** Les saisons dans l'ordre du moteur (setSaison : 0 hiver, 1 printemps, 2 été, 3 automne). */
export const SAISONS = ['hiver', 'printemps', 'ete', 'automne'];
/** Lever et coucher du soleil selon la saison (s : mois 0-12, décimal) : 8 h 30 / 17 h 30 fin décembre, 6 h / 22 h fin juin. */
export const soleil = (s) => { const k = (1 + Math.cos(2 * Math.PI * (s - 5.67) / 12)) / 2; return [8.5 - 2.5 * k, 17.5 + 4.5 * k]; };
/** L'heure de la lumière du moteur (lever à 6 h, coucher à 18 h) pour l'heure h : le jour et la nuit étirés selon la saison. */
export const lumiere = (h, s) => { const [l, c] = soleil(s); return h >= l && h <= c ? 6 + 12 * (h - l) / (c - l) : 18 + 12 * ((h - c + 24) % 24) / (24 - (c - l)); };
const NOM_SAISON = { hiver: 'Hiver', printemps: 'Printemps', ete: 'Été', automne: 'Automne' };
const CIEL = { clair: 'ciel clair', nuageux: 'nuageux', pluie: 'pluie', brume: 'brume', neige: 'neige', gel: 'gel', canicule: 'canicule', orage: 'orage', tempete: 'tempête' };
const SOLEIL = { hiver: 0.75, printemps: 1, ete: 1.2, automne: 0.9 }, NUAGES = { clair: 1.1, canicule: 1.15, gel: 1.05, nuageux: 0.85, brume: 0.85, pluie: 0.75, orage: 0.75, neige: 0.7, tempete: 0.7 };
const VACANCES = { hiver: 0.75, printemps: 1, ete: 1.3, automne: 1 }, PLAGE = { hiver: 0.8, ete: 1.25 }; // (sur l'année : ≈ 1)
/** Les récoltes des quartiers agricoles (niveaux 1 et 2) : la saison (sur l'année : ≈ 1), puis la météo ; l'irrigation et les serres réduisent les pertes. */
const RECOLTE = { hiver: 0.1, printemps: 0.8, ete: 1.4, automne: 1.7 }, RECOLTE_METEO = { canicule: 0.5, gel: 0.6, neige: 0.8, pluie: 1.2, orage: 0.95, tempete: 0.7 }, RETENUE = { pluie: 1.35, orage: 1.35, neige: 1.1, canicule: 0.8, tempete: 1.4 };
export const IRRIGATION = 0.5; // (part des pertes qui reste avec l'irrigation et les serres)
const pct = (f) => `${f >= 1 ? '+' : '−'}${Math.round(Math.abs(f - 1) * 100)} %`;
/** Le temps qu'il fait change en cours de mois : à partir de la météo du mois, [[météo, part du mois], …]. Averses, éclaircies ; les temps extrêmes durent. */
const DEROULE = { clair: [[['clair', 1]], [['clair', 1]], [['clair', 0.4], ['nuageux', 0.12], ['pluie', 0.3], ['clair', 0.18]], [['clair', 0.62], ['pluie', 0.28], ['clair', 0.1]]],
  nuageux: [[['nuageux', 0.6], ['clair', 0.4]], [['nuageux', 0.3], ['pluie', 0.33], ['clair', 0.37]], [['clair', 0.35], ['nuageux', 0.65]]],
  pluie: [[['pluie', 0.35], ['clair', 0.25], ['pluie', 0.4]], [['nuageux', 0.2], ['pluie', 0.55], ['clair', 0.25]]], brume: [[['brume', 0.45], ['clair', 0.55]], [['brume', 0.4], ['nuageux', 0.6]]],
  orage: [[['clair', 0.35], ['nuageux', 0.15], ['orage', 0.33], ['clair', 0.17]]], neige: [[['neige', 0.6], ['nuageux', 0.4]], [['nuageux', 0.3], ['neige', 0.7]]], tempete: [[['tempete', 0.7], ['pluie', 0.3]]] };
/** Tire le déroulé du mois (m.ciel), sans avancer le hasard de la partie. En hiver, pas d'averse par temps clair (il gèlerait). */
export function derouler(m) {
  const L = DEROULE[m.meteo] || [[[m.meteo, 1]]], froid = saison(m.mois % 12) === 'hiver' && m.meteo === 'clair';
  m.ciel = { cle: `${m.mois}|${m.meteo}`, parts: froid ? L[0] : L[((m.alea ^ (m.alea >>> 15)) >>> 0) % L.length] };
}
export const deroule = (m) => (m.ciel?.cle === `${m.mois}|${m.meteo}` ? m.ciel.parts : [[m.meteo, 1]]);
/** La météo à la part x du mois (0 à 1). */
export function cielA(m, x) { const L = deroule(m); for (const [t, p] of L) if ((x -= p) < 0) return t; return L.at(-1)[0]; }
/** Ce que la saison (du mois affiché) et la météo font à l'économie, en multiplicateurs : eolien et solaire (la part de ces spécialités dans
 *  la production), barrage (sa production), tourisme (touristes au départ de chaque île), plage (attrait des loisirs côtiers), chauffage (électricité des logements) ;
 *  textes : ces effets en clair pour l'interface (les effets nuls n'y sont pas). */
export function effetsMeteo(m) {
  const s = saison(m.mois % 12), f = m.vent?.force ?? 0.5, froid = m.meteo === 'gel' || m.meteo === 'neige', L = deroule(m), moy = (T) => L.reduce((s, [t, p]) => s + p * (T[t] ?? 1), 0), mouille = moy({ clair: 0, nuageux: 0, brume: 0, gel: 0, canicule: 0, neige: 0 }); // (moyenne du mois)
  const e = { saison: s, eolien: Math.round((0.65 + 0.6 * f + (L.length > 1 ? 0.2 * mouille : 0)) * 100) / 100, solaire: clamp(Math.round(SOLEIL[s] * moy(NUAGES) * 100) / 100, 0.7, 1.3), barrage: Math.round(moy(RETENUE) * 100) / 100,
    tourisme: VACANCES[s], plage: PLAGE[s] ?? 1, chauffage: froid ? 1.25 : s === 'hiver' ? 1.15 : 1, recolte: Math.round(RECOLTE[s] * moy(RECOLTE_METEO) * Cl.recoltes(m) * 100) / 100 };
  const averses = L.length > 1 && mouille > 0, temps = averses && !['pluie', 'orage', 'tempete'].includes(m.meteo) ? 'averses' : CIEL[m.meteo] || m.meteo, N = NOM_SAISON[s], fort = f >= 0.7 ? 'Vent fort' : f <= 0.4 ? 'Vent faible' : 'Vent modéré', loin = (x) => Math.abs(x - 1) >= 0.05;
  e.textes = [loin(e.chauffage) && `${N}${froid ? `, ${CIEL[m.meteo]}` : ''} : chauffage ${pct(e.chauffage)} d’électricité dans les logements`,
    loin(e.eolien) && `${fort} (${Math.round(f * 100)} %)${averses ? ' et rafales sous les averses' : ''} : éoliennes ${pct(e.eolien)}`,
    loin(e.solaire) && `${N}, ${temps} : fermes solaires ${pct(e.solaire)}`,
    loin(e.barrage) && `${e.barrage > 1 ? 'Pluie : la retenue se remplit' : 'Sécheresse : la retenue baisse'}, barrage ${pct(e.barrage)}`,
    loin(e.recolte) && `${N}${averses || RECOLTE_METEO[m.meteo] ? `, ${temps}${m.meteo === 'canicule' ? ' et sécheresse' : ''}` : ''} : récoltes des quartiers agricoles ${pct(e.recolte)} (les tours agricoles n’y sont pas sensibles)`,
    loin(e.tourisme) && `${N} : touristes ${pct(e.tourisme)}${loin(e.plage) ? `, plages et loisirs côtiers ${pct(e.plage)} d’attrait` : ''}`].filter(Boolean);
  return e;
}
/** Le multiplicateur des récoltes d'un quartier agricole (niveaux 1 et 2) ce mois-ci, selon ses spécialités. */
export const recolte = (M, specs = []) => (M.recolte < 1 && specs.some(s => s.id === 'irrigation') ? 1 - (1 - M.recolte) * IRRIGATION : M.recolte);
const tirer = (A, l) => l[Math.floor(A() * l.length)];
const nomIle = (m, id) => m.iles[id].nom;
const protegeTempete = (ile) => ile.quartiers.some(q => q.etat === 'actif' && q.specs?.includes('gardecotes'));
const protegeCrue = (q) => (q.recu?.nature || 0) >= 1; // (une réserve naturelle, un parc tout près : les berges absorbent la crue)
/** Une digue (la spécialité, ou celle du bord de mer : q.digue, littoral.js) en service sur la case c ou sur une case voisine : elle arrête la crue et le raz-de-marée. */
export const protegeDigue = (m, ile, c) => ile.quartiers.some(q => (q.digue ? q.etat !== 'ruine' : q.etat === 'actif' && q.specs?.includes('digue')) && (q.c === c || m.carte.cases[q.c].v.includes(c)));
const NOMS = { tempete: 'Tempête', crue: 'Crue', inondation: 'Grande crue', seisme: 'Séisme', tornade: 'Tornade', razdemaree: 'Raz-de-marée', eruption: 'Éruption' };
NOMS.feu = 'Feu de forêt';
/** Un quartier frappé : en ruine (probabilité pRuine), sinon endommagé (production réduite `duree` mois, réparable) ; noté au journal. */
export function endommager(m, A, N, ile, q, type, pRuine = type === 'tempete' ? 0.08 : 0.03, duree) {
  const D = difficulte(m);
  if (A() < pRuine * D.force && !TYPES[q.type].merveille) { q.etat = 'ruine'; delete q.degats; }
  else q.degats = Math.max(q.degats || 0, Math.round((duree ?? 2 + A() * 2) * D.force));
  m.evenements.push({ type, ile: ile.id, c: q.c });
  N(`${NOMS[type]} : ${q.etat === 'ruine' ? `${TYPES[q.type].nom} en ruine` : `dégâts sur ${TYPES[q.type].nom} (production réduite ${q.degats} mois, réparable)`}`, 'mal', ile.id);
}
/** Les blessés d'une catastrophe qui a touché n quartiers : le bonheur baisse, moitié moins avec un hôpital en service. */
export function blesses(m, N, ile, n, type) {
  if (!n) return;
  const hop = ile.quartiers.some(q => q.etat === 'actif' && q.type === 'hopital'), perte = Math.min(10, 2 + n) / (hop ? 2 : 1);
  ile._perte = (ile._perte || 0) + Math.min(perte, ile.bonheur); // (secours.js en rend une partie)
  ile.bonheur = Math.max(0, ile.bonheur - perte);
  N(`${NOMS[type]} : ${n} quartier${n > 1 ? 's' : ''} touché${n > 1 ? 's' : ''}, bonheur −${perte}${hop ? ' (l’hôpital soigne les blessés)' : ' (sans hôpital, les blessés attendent les secours)'}`, 'mal', ile.id);
}

/** Le mois qui commence : la météo (m.meteo), les alertes à venir (m.alertes), les événements du mois (m.evenements).
 *  A() : le hasard à graine ; N(texte, genre, ile) : le journal. */
export function evenements(m, A, N) {
  const D = difficulte(m), chaud = Cl.frequence(m), s = m.mois % 12, C = m.carte.cases; // (le mois qui commence, celui qu'affiche la barre)
  for (const ile of m.iles) {
    for (const k of Object.keys(ile.evts)) if (--ile.evts[k] <= 0) delete ile.evts[k];
    for (const q of ile.quartiers) if (q.degats > 0 && --q.degats <= 0) delete q.degats;
  }
  m.evenements = [];
  m.meteo = tirer(A, METEO[saison(s)]);
  // les tempêtes et les crues annoncées arrivent (l'éruption annoncée : catastrophes.js)
  for (const a of m.alertes.filter(a => a.mois <= m.mois && a.type !== 'eruption' && a.type !== 'canicule')) {
    m.meteo = a.type === 'tempete' ? 'tempete' : 'pluie';
    for (const id of a.iles) {
      const ile = m.iles[id];
      if (a.type === 'tempete') {
        if (protegeTempete(ile) && A() < 0.6) { N('Tempête : les garde-côtes ont mis la côte à l’abri', 'bon', id); continue; }
        if (phareProtege(m, ile)) { N('Tempête : le grand phare a guidé les bateaux, la côte est épargnée', 'bon', id); continue; } // merveilles
        const cands = ile.quartiers.filter(q => q.etat === 'actif' && q.type !== 'centre' && C[q.c].cote).flatMap(q => (q.type === 'port' || q.type === 'tourisme' ? [q, q, q] : [q]));
        for (let k = 0; k < (D.force > 1.2 ? 2 : 1) && cands.length; k++) endommager(m, A, N, ile, tirer(A, cands), 'tempete');
        if (!cands.length) N('La tempête passe sans dégâts', 'info', id);
      } else { // (la grande crue, a.forte : catastrophes.js l'annonce ; plus de quartiers noyés, plus gravement, et la nature n'y suffit plus)
        let n = 0; const F = a.forte, nom = F ? 'Grande crue' : 'Crue', retenue = ile.quartiers.some(q => q.type === 'barrage' && q.etat === 'actif') ? 0.5 : 1; // (le barrage retient la moitié de la crue)
        for (const q of ile.quartiers) if (q.etat === 'actif' && q.type !== 'centre' && !TYPES[q.type].fleuve && C[q.c].bordFleuve && n < (F ? 6 : 3) && A() < (F ? 0.8 : 0.5) * retenue) {
          if (protegeDigue(m, ile, q.c)) N(`${nom} : ${TYPES[q.type].nom} épargné grâce à la digue`, 'bon', id);
          else if (protegeCrue(q) && (!F || A() < 0.5)) N(`${nom} : ${TYPES[q.type].nom} épargné grâce à la nature toute proche`, 'bon', id);
          else { if (F) endommager(m, A, N, ile, q, 'inondation', 0.12, 3 + A() * 2); else endommager(m, A, N, ile, q, 'crue'); n++; }
        }
        if (F) { if (n) blesses(m, N, ile, n, 'inondation'); else N('La grande crue passe sans noyer de quartier', 'bon', id); }
      }
    }
  }
  m.alertes = m.alertes.filter(a => a.mois > m.mois || a.type === 'eruption' || a.type === 'canicule');
  // la canicule (l'été) : tout l'archipel ; annoncée un mois avant (même chance : 15 % par mois d'été)
  if (m.alertes.some(a => a.type === 'canicule' && a.mois <= m.mois) && m.meteo !== 'tempete') {
    m.meteo = 'canicule';
    for (const ile of m.iles) {
      const nature = ile.quartiers.some(q => q.etat === 'actif' && (q.type === 'parc' || q.type === 'reserve'));
      ile.evts.canicule = 1; ile.bonheur = Math.max(0, ile.bonheur - (nature ? 2 : 5) * (1 - 0.5 * (ile._t?.educ?.soin || 0))); // (les logements près d'un hôpital souffrent moins)
      m.evenements.push({ type: 'canicule', ile: ile.id });
    }
    N(`Canicule : l’électricité et l’eau consommées grimpent de 20 % ce mois-ci${(m.iles[m.joueur]?.quartiers.some(q => q.type === 'parc' || q.type === 'reserve') ?? true) ? '' : ' ; sans parc ni réserve naturelle, les habitants souffrent'}`, 'mal');
  }
  m.alertes = m.alertes.filter(a => a.type !== 'canicule' || a.mois > m.mois);
  if (s >= 4 && s <= 6 && A() < 0.15 * D.freq * chaud) { // ia (l'annonce : la Gestion de crise s'y prépare)
    m.alertes.push({ type: 'canicule', mois: m.mois + 1, iles: m.iles.map(i => i.id) });
    N('Alerte : canicule attendue le mois prochain (électricité et eau +20 % ; parcs, réserves naturelles et hôpitaux soulagent les habitants)', m.joueur != null ? 'mal' : 'info');
  }
  // les grèves et les manifestations, île par île
  for (const ile of m.iles) {
    const t = ile._t || {}, triste = ile.bonheur < 40, chomage = (t.chomage || 0) > 0.15;
    if (!ile.evts.greve && (triste || chomage) && A() < 0.05 * D.freq * (triste && chomage ? 2 : 1)) {
      ile.evts.greve = 1 + (A() < 0.5 ? 1 : 0); m.evenements.push({ type: 'greve', ile: ile.id });
      N(`Grève générale (${triste ? 'mécontentement' : 'chômage'}) : production −30 % et impôts −20 % pendant ${ile.evts.greve} mois`, 'mal', ile.id);
    }
    const hab = (t.actifs || []).filter(q => TYPES[q.type].genre === 'habitat'), pollution = hab.length ? hab.reduce((x, q) => x + (q.recu?.pollution || 0), 0) / hab.length : 0;
    if (!ile.evts.manif && (ile.taux >= 16 || pollution > 3) && A() < 0.08 * D.freq) {
      ile.evts.manif = 1; ile.bonheur = Math.max(0, ile.bonheur - 3); m.evenements.push({ type: 'manifestation', ile: ile.id });
      N(`Manifestation contre ${ile.taux >= 16 ? 'les impôts trop lourds' : 'la pollution'} : bonheur −3`, 'mal', ile.id);
    }
  }
  // les alertes : tempêtes (automne, hiver) et crues (printemps, automne), 1 à 2 mois à l'avance
  const annoncer = (type, iles) => {
    if (!iles.length) return;
    const a = { type, mois: m.mois + 1 + (A() < 0.5 ? 1 : 0) + (type === 'tempete' && iles.some(i => aLaMerveille(m.iles[i], 'observatoire')) ? 1 : 0) + (iles.some(i => enOrbite(m, m.iles[i], 'meteo')) ? 1 : 0), iles }; m.alertes.push(a);
    if (iles.includes(m.joueur)) N(`Alerte : ${type === 'tempete' ? 'tempête attendue sur vos côtes' : 'crue du fleuve attendue'} dans ${a.mois - m.mois} mois${type === 'tempete' ? ' (des garde-côtes protègent la côte)' : ' (la nature ou une digue au bord du fleuve protège les quartiers)'}`, 'mal');
    else N(`Météo : ${type === 'tempete' ? 'tempête' : 'crue'} annoncée sur ${iles.map(i => nomIle(m, i)).join(', ')}`, 'info');
  };
  if (!m.alertes.some(a => a.type === 'tempete') && A() < ([9, 10, 11, 0, 1, 2].includes(s) ? 0.07 : s >= 5 && s <= 7 ? 0 : 0.015) * D.freq * chaud) {
    const o = m.carte.iles[Math.floor(A() * m.iles.length)], n = 3 + Math.floor(A() * 3);
    annoncer('tempete', m.iles.map(i => i.id).sort((a, b) => Math.hypot(m.carte.iles[a].x - o.x, m.carte.iles[a].z - o.z) - Math.hypot(m.carte.iles[b].x - o.x, m.carte.iles[b].z - o.z)).slice(0, n));
  }
  if (!m.alertes.some(a => a.type === 'crue') && A() < ([2, 3, 4, 9, 10].includes(s) ? 0.05 : 0.01) * D.freq * chaud) {
    const fleuve = m.iles.filter(i => i.quartiers.some(q => C[q.c].bordFleuve)).map(i => i.id).filter(() => A() < 0.4);
    annoncer('crue', fleuve.slice(0, 3));
  }
  derouler(m);
}

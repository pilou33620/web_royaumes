// ─────────────────────────────────────────────────────────────
//  La gestion des transports d'une île : ses lignes (bus, tram, train, ferry : celles que la simulation trace déjà) avec leur remplissage et leur solde,
//  la fréquence de chacune, le prix du billet, les routes élargies en avenues, l'heure des camions et les parkings relais.
//  Tout « normal » (l'état de départ, ou une vieille sauvegarde), chaque facteur vaut 1 : l'île vit exactement comme sans ce module.
//  État : ile.transports = { billet, camions, freq: { cle de ligne: 'rare' | 'renforcee' } }, ile.avenues et ile.pietonnes = [cases], q.relais (parking relais).
// ─────────────────────────────────────────────────────────────
import { TYPES, ARRETS, ROUTE } from './donnees.js';
import { budgetDe, efficacite } from './gestion.js';
import { calculer, dist, lignes, ferry, entretienFerry, entretienTrain, cle, railEn } from './simulation.js';
import { genes, reserve, revenuNet, penser } from './ia/dirigeants.js';

/** La fréquence d'une ligne : places (et ce qu'elle apporte aux quartiers desservis), frais, envie de la prendre (multiplicateurs). */
export const FREQUENCES = {
  rare: { nom: 'Rare', places: 0.6, frais: 0.55, envie: 0.8 },
  normale: { nom: 'Normale', places: 1, frais: 1, envie: 1 },
  renforcee: { nom: 'Renforcée', places: 1.5, frais: 1.7, envie: 1.15 },
};
/** Le prix du billet, le même pour toute l'île : prix et voyageurs (multiplicateurs) ; bonheur et opinion : points, si toute la ville est desservie. */
export const BILLETS = {
  gratuit: { nom: 'Gratuit', prix: 0, voyageurs: 1.3, bonheur: 3, opinion: 4 },
  reduit: { nom: 'Réduit', prix: 0.5, voyageurs: 1.15, bonheur: 1.5, opinion: 2 },
  normal: { nom: 'Normal', prix: 1, voyageurs: 1, bonheur: 0, opinion: 0 },
  cher: { nom: 'Cher', prix: 1.8, voyageurs: 0.75, bonheur: -4, opinion: -5 },
};
/** L'heure des camions. Le centre : ZONE cases autour du centre-ville. */
export const CAMIONS = {
  partout: { nom: 'Partout', desc: 'Les usines livrent à toute heure.' },
  nuit: { nom: 'La nuit seulement', desc: 'La gêne et les bouchons des camions baissent de 40 %, mais les usines livrent un peu moins (production −6 %).' },
  centre: { nom: 'Jamais au centre', desc: 'Aucun camion jusqu’à 2 cases du centre-ville : il est calme, mais ses usines et ses commerces tournent à 85 %.' },
};
const ZONE = 2;
/** Une route élargie : coût (un pont : quatre fois plus), entretien et capacité en plus de ceux de la route, bruit pour les quartiers voisins. */
export const AVENUE = { cout: 200, entretien: 6, transport: 700, bruit: 0.5 };
/** Le parking relais d'une gare ou d'un pôle de transports : capacité par niveau (à moitié si aucune ligne ne passe), camions et voitures en moins à 2 cases. */
export const RELAIS = { nom: 'Parking relais', icone: '🅿️', cout: 2500, entretien: 40, transport: 1000, trafic: 1, types: ['gare', 'transports'] };
/** Les genres de lignes : voyageurs par mois à la fréquence normale, part prise quand plusieurs lignes desservent le même quartier, un passage toutes les… minutes. */
export const LIGNES = {
  tram: { nom: 'Tram', icone: '🚋', places: 1800, part: 2, minutes: { rare: 20, normale: 10, renforcee: 5 } },
  bus: { nom: 'Bus', icone: '🚌', places: 700, part: 1, minutes: { rare: 30, normale: 15, renforcee: 8 } },
  train: { nom: 'Train', icone: '🚆', places: 3000, part: 3, minutes: { rare: 60, normale: 30, renforcee: 15 } },
  ferry: { nom: 'Ferry', icone: '⛴️', places: 700, part: 0, minutes: { rare: 240, normale: 120, renforcee: 60 } },
};
const PRIX = 0.25, USAGE = 0.22; // € par voyageur au billet normal ; part des habitants et des emplois qui prennent les transports

export function normaliser(ile) {
  const T = ile.transports ??= {}; T.billet ??= 'normal'; T.camions ??= 'partout'; T.freq ??= {}; ile.avenues ??= [];
}
export const cleLigne = (genre, a, b) => `${genre}:${cle(a, b)}`;
export const frequenceDe = (ile, k) => ile.transports?.freq[k] || 'normale';
const billet = (ile) => BILLETS[ile.transports?.billet] || BILLETS.normal;
/** Ce que rend une ligne, 1 à la fréquence et au prix normaux. */
const rendement = (ile, k) => FREQUENCES[frequenceDe(ile, k)].places * billet(ile).voyageurs;
/** Le rendement de la meilleure des lignes L (d'un genre) qui passent à côté de la case c. */
export const rendementEn = (C, ile, genre, L, c) => (!Object.keys(ile.transports?.freq || {}).length ? billet(ile).voyageurs : Math.max(...L.filter(l => aCote(C, l, c)).map(l => rendement(ile, cleLigne(genre, l.a, l.b)))));
export const rendementGare = (ile, q) => Math.max(...ile.trains.filter(l => l.a === q.c || l.b === q.c).map(l => rendement(ile, cleLigne('train', l.a, l.b))));
/** Ce qu'un ferry ajoute à l'envie d'aller sur l'autre île (1 : normal) ; chaque île règle ses départs. */
export const envieFerry = (a, b) => (rendement(a, cleLigne('ferry', a.id, b.id)) + rendement(b, cleLigne('ferry', a.id, b.id))) / 2;
const aCote = (C, l, c) => l.cases.some(x => x === c || C[c].v.includes(x));

// ── Les avenues ──────────────────────────────────────────────
export const avenues = (ile) => (ile.avenues || []).filter(c => ile.routes.includes(c));
/** Le bruit des avenues à côté de la case c. */
export const bruitAvenues = (C, ile, c) => (ile.avenues?.length ? AVENUE.bruit * avenues(ile).filter(a => a === c || C[c].v.includes(a)).length : 0);
export const coutAvenue = (m, c) => AVENUE.cout * (m.carte.cases[c].fleuve ? 4 : 1);
export const peutElargir = (m, ile, c) => (!ile.routes.includes(c) ? 'Il faut une route de votre île' : ile.avenues.includes(c) ? 'Déjà une avenue' : ile.pietonnes?.includes(c) ? 'C’est une rue piétonne' : ile.tresor < coutAvenue(m, c) ? 'Pas assez d’argent' : '');
export function elargir(m, ile, c) {
  const r = peutElargir(m, ile, c); if (r) return r;
  ile.tresor -= coutAvenue(m, c); ile.avenues = [...avenues(ile), c]; calculer(m, ile); return ''; // (une route démolie depuis n'y est plus)
}

// ── Les rues piétonnes ───────────────────────────────────────
/** Une rue rendue aux passants : coût et entretien (en plus de la route) ; pour les commerces et les loisirs voisins, part de recettes en plus (deux rues au plus) et
 *  attrait ; bruit et camions en moins à côté, voitures en plus à 2 cases ; la rue ne porte plus de circulation (les bus et les trams passent encore). */
export const PIETONNE = { nom: 'Rue piétonne', icone: '🚶', cout: 300, entretien: 4, ventes: 0.12, attrait: 3, calme: 0.8, report: 0.3, transport: -ROUTE.transport };
const vivant = (q) => q.etat === 'actif' && !TYPES[q.type].merveille && ['commerce', 'loisir'].includes(TYPES[q.type].genre);
export const pietonnes = (ile) => (ile.pietonnes || []).filter(c => ile.routes.includes(c));
export function peutPietonniser(m, ile, c) {
  const C = m.carte.cases;
  if (!ile.routes.includes(c)) return 'Il faut une route de votre île'; if (ile.pietonnes?.includes(c)) return 'Déjà une rue piétonne'; if (ile.avenues.includes(c)) return 'Une avenue porte trop de circulation';
  if (C[c].fleuve) return 'Un pont doit laisser passer les voitures'; if (railEn(m, c)) return 'Le train passe par cette rue';
  if (!ile.quartiers.some(q => vivant(q) && C[c].v.includes(q.c))) return 'Il faut un centre-ville, des commerces ou des loisirs à côté';
  return ile.tresor < PIETONNE.cout ? 'Pas assez d’argent' : '';
}
export function pietonniser(m, ile, c) { const r = peutPietonniser(m, ile, c); if (r) return r; ile.tresor -= PIETONNE.cout; ile.pietonnes = [...pietonnes(ile), c]; calculer(m, ile); return ''; }
/** Les voitures reviennent. */
export function rouvrir(m, ile, c) { if (!ile.pietonnes?.includes(c)) return 'Pas de rue piétonne ici'; ile.pietonnes = ile.pietonnes.filter(x => x !== c); calculer(m, ile); return ''; }
/** Les rues piétonnes à côté de la case c. */
export const pietonnesA = (C, ile, c) => (ile.pietonnes?.length ? pietonnes(ile).filter(p => C[c].v.includes(p)).length : 0);
/** Ce que les passants ajoutent aux recettes du quartier q. */
export const passants = (C, ile, q) => (ile.pietonnes?.length && vivant(q) ? 1 + PIETONNE.ventes * Math.min(2, pietonnesA(C, ile, q.c)) : 1);
/** Le calme à côté d'une rue piétonne (sur recu, le voisinage reçu en c), et les voitures qu'elle renvoie un peu plus loin. */
export function apaiser(C, ile, c, recu) {
  if (!ile.pietonnes?.length) return; const n = pietonnesA(C, ile, c);
  if (n) for (const g of ['bruit', 'trafic']) { if (recu[g] > 0) recu[g] = Math.max(0, recu[g] - PIETONNE.calme * n); } else if (pietonnes(ile).some(p => dist(C[p], C[c]) === 2)) recu.trafic = (recu.trafic || 0) + PIETONNE.report;
}

// ── Les camions ──────────────────────────────────────────────
const auCentre = (C, ile, c) => dist(C[ile.quartiers[0].c], C[c]) <= ZONE;
/** Ce qui reste des camions en la case c (1 : la règle « partout »). */
export const camionsEn = (C, ile, c) => { const r = ile.transports?.camions; return r === 'nuit' ? 0.6 : r === 'centre' && auCentre(C, ile, c) ? 0 : 1; };
/** Ce que produit une entreprise livrée selon la règle des camions. */
export function livraisons(C, ile, q) {
  const r = ile.transports?.camions, g = TYPES[q.type].genre;
  return r === 'nuit' && g === 'industrie' ? 0.94 : r === 'centre' && (g === 'industrie' || g === 'commerce') && q.type !== 'centre' && auCentre(C, ile, q.c) ? 0.85 : 1;
}

// ── Les parkings relais ──────────────────────────────────────
export function peutRelais(ile, c) {
  const q = ile.quartiers.find(x => x.c === c);
  return !RELAIS.types.includes(q?.type) ? 'Il faut une gare ou un pôle de transports' : q.relais ? 'Déjà là' : q.etat !== 'actif' ? 'Le quartier doit être en service' : ile.tresor < RELAIS.cout ? 'Pas assez d’argent' : '';
}
export function poserRelais(m, ile, c) { const r = peutRelais(ile, c); if (r) return r; ile.tresor -= RELAIS.cout; ile.quartiers.find(q => q.c === c).relais = true; calculer(m, ile); return ''; }
export function retirerRelais(m, ile, c) { const q = ile.quartiers.find(x => x.c === c); if (!q?.relais) return 'Pas de parking'; delete q.relais; calculer(m, ile); return ''; }
/** La capacité du parking relais du quartier q ; ligne : un bus, un tram ou un train y passe. */
export const capaciteRelais = (ile, q, ligne) => RELAIS.transport * q.niveau * (ligne ? 1 : 0.5) * efficacite(budgetDe(ile, 'transports'));

// ── Les réglages ─────────────────────────────────────────────
export function reglerBillet(m, ile, k) { if (!BILLETS[k]) return 'Prix inconnu'; ile.transports.billet = k; calculer(m, ile); return ''; }
export function reglerCamions(m, ile, k) { if (!CAMIONS[k]) return 'Règle inconnue'; ile.transports.camions = k; calculer(m, ile); return ''; }
export function reglerFrequence(m, ile, k, f) {
  if (!FREQUENCES[f]) return 'Fréquence inconnue'; if (!ile._t.lignes.some(l => l.cle === k)) return 'Pas de ligne';
  if (f === 'normale') delete ile.transports.freq[k]; else ile.transports.freq[k] = f;
  calculer(m, ile); return '';
}

// ── Le bilan des lignes ──────────────────────────────────────
// Au billet normal, les recettes de toutes les lignes paient leurs chauffeurs : la ville ne garde à sa charge que l'entretien (déjà dans « Entretien »). Chaque
// ligne porte des frais à la mesure de ses places : pleine, elle rapporte ; vide, elle coûte. Un autre prix ou une autre fréquence crée l'écart au budget.
/** Les lignes de l'île (ile._t rempli) : [{ cle, genre, a, b, cases, freq, voyageurs, places, taux (remplissage, 0 à 1), plein, recettes, frais, solde }],
 *  puis .recettes et .frais (hors entretien), du mois ; .desserte : la part des logements à côté d'une ligne. */
export function bilanLignes(m, ile) {
  const C = m.carte.cases, t = ile._t, B = billet(ile), bud = budgetDe(ile, 'transports'), out = [], arrets = (g) => ile.quartiers.filter(q => q.arret === g).length * ARRETS[g].entretien * bud;
  const ajouter = (genre, a, b, cases, entretien) => { const k = cleLigne(genre, a, b); out.push({ cle: k, genre, a, b, cases, freq: frequenceDe(ile, k), entretien, demande: 0 }); }, bords = new Map();
  const eTram = t.tram.length ? arrets('tram') / t.tram.length : 0, eBus = t.bus.length ? (arrets('bus') + (t.tram.length ? 0 : arrets('tram'))) / t.bus.length : 0; // (une station de tram seule : seuls les bus y passent)
  for (const l of t.tram) ajouter('tram', l.a, l.b, l.cases, eTram);
  for (const l of t.bus) ajouter('bus', l.a, l.b, l.cases, eBus);
  for (const l of ile.trains) if ([l.a, l.b].every(c => t.serv.has(c) && ile.quartiers.some(q => q.c === c && q.etat === 'actif'))) ajouter('train', l.a, l.b, l.cases, entretienTrain(l));
  const F = lignes(m, ile.id).filter(([a, b]) => ferry(m, a, b)); for (const [a, b] of F) ajouter('ferry', a, b, null, entretienFerry(m, a, b));
  // qui les prend : les habitants et les travailleurs des quartiers à côté, partagés entre les lignes ; les ferries, des touristes et quelques habitants
  for (const l of out) if (l.cases) bords.set(l, new Set(l.cases.flatMap(c => [c, ...C[c].v])));
  let loge = 0, desservi = 0; const plein = t.logement ? Math.min(1, ile.pop / t.logement) : 0;
  for (const q of t.actifs) {
    const v = t.V.get(q), L = out.filter(l => bords.get(l)?.has(q.c)), tot = L.reduce((s, l) => s + LIGNES[l.genre].part, 0), gens = USAGE * (v.logement * plein + v.emplois * t.occupationEmplois);
    loge += v.logement; if (tot) desservi += v.logement; for (const l of L) l.demande += gens * LIGNES[l.genre].part / tot;
  }
  for (const l of out) if (l.genre === 'ferry') l.demande = ((ile.touristes || 0) * 0.5 + ile.pop * 0.01) / F.length;
  const places = out.reduce((s, l) => s + LIGNES[l.genre].places, 0), base = out.reduce((s, l) => s + Math.min(l.demande, LIGNES[l.genre].places), 0) * PRIX;
  let recettes = 0, plus = 0;
  for (const l of out) {
    const G = LIGNES[l.genre], f = FREQUENCES[l.freq], d = l.demande * B.voyageurs * f.envie, frais = l.entretien + base * G.places / places;
    l.places = G.places * f.places; l.voyageurs = Math.min(d, l.places); l.taux = l.voyageurs / l.places; l.plein = d > l.places;
    l.recettes = l.voyageurs * PRIX * B.prix; l.frais = frais * f.frais; l.solde = l.recettes - l.frais; recettes += l.recettes; plus += frais * (f.frais - 1);
  }
  return Object.assign(out, { recettes: Math.round(recettes), frais: Math.round(base) + Math.round(plus), desserte: loge ? desservi / loge : 0 });
}
/** Ce que le billet fait au bonheur et à l'opinion, selon la part des logements desservis. */
export const bonheurBillet = (ile) => billet(ile).bonheur && billet(ile).bonheur * ile._t.lignes.desserte;
export const opinionBillet = (ile) => billet(ile).opinion && billet(ile).opinion * ile._t.lignes.desserte;

// ── Les îles de l'IA ─────────────────────────────────────────
/** Une fois par trimestre, un seul réglage : la ligne qui déborde ou roule à vide, sinon le billet selon le dirigeant, sinon les camions, un parking relais ou une avenue. */
export function transportsIA(m, ile) {
  if (m.mois % 3 !== ile.id % 3) return;
  const g = genes(m, ile), t = ile._t, T = ile.transports, C = m.carte.cases, aise = ile.tresor > 30000 + 30000 * g.prudence && revenuNet(ile) > 0, serre = ile.tresor < reserve(m, ile), dire = (x) => penser(m, ile, 'Urbaniste', x);
  const nom = (l) => `${LIGNES[l.genre].nom.toLowerCase()} ${l.genre === 'ferry' ? `vers ${m.iles[l.a === ile.id ? l.b : l.a].nom}` : TYPES[ile.quartiers.find(q => q.c === l.b).type].nom.toLowerCase()}`;
  const voulue = (l) => (l.freq === 'normale' ? (l.plein && aise && t.congestion > 0.95 ? 'renforcee' : l.taux < 0.12 && t.congestion < 0.9 ? 'rare' : 'normale') : l.freq === 'renforcee' ? (serre || l.taux < 0.5 ? 'normale' : l.freq) : l.taux > 0.4 || t.congestion > 1 ? 'normale' : l.freq);
  const l = t.lignes.find(l => voulue(l) !== l.freq); if (l) { const f = voulue(l); reglerFrequence(m, ile, l.cle, f); return dire(`Ligne de ${nom(l)} : fréquence ${FREQUENCES[f].nom.toLowerCase()}`); }
  if (t.lignes.length) { // (l'avisé et le soigneux aident les voyageurs ; l'intéressé et le brutal les font payer)
    const b = serre && ile.bonheur > 45 && g.prudence < 0.65 ? 'cher' : aise && t.congestion > 0.9 && g.agressivite < 0.35 ? 'reduit' : 'normal';
    if (b !== T.billet) { reglerBillet(m, ile, b); return dire(`Billet ${BILLETS[b].nom.toLowerCase()} dans les transports`); }
  }
  const c = g.economie > 0.8 && ile.pop > 8000 ? 'nuit' : 'partout'; // (la ville soignée : les camions la nuit)
  if (c !== T.camions) { reglerCamions(m, ile, c); return dire(`Camions : ${CAMIONS[c].nom.toLowerCase()}`); }
  if (m.vie && aise && ile.pop > 8000 && t.congestion < 0.9 && pietonnes(ile).length < 1 + ile.pop / 20000) { // (les rues respirent : une rue du centre pour les passants)
    const c = ile.routes.filter(c => !peutPietonniser(m, ile, c)).sort((a, b) => dist(C[a], C[ile.quartiers[0].c]) - dist(C[b], C[ile.quartiers[0].c]) || a - b)[0]; if (c != null) { pietonniser(m, ile, c); return dire('Une rue du centre devient piétonne'); }
  }
  if (!aise || t.congestion < 1.05) return;
  const q = ile.quartiers.find(q => !peutRelais(ile, q.c)); if (q) { poserRelais(m, ile, q.c); return dire('Un parking relais pour désengorger les rues'); }
  const a = ile.routes.filter(c => !peutElargir(m, ile, c) && !C[c].fleuve).map(c => ({ c, n: t.actifs.reduce((s, q) => s + (C[c].v.includes(q.c) ? (TYPES[q.type].genre === 'habitat' ? -2 : 1) : 0), 0) })).sort((x, y) => y.n - x.n)[0]; // (loin des logements : une avenue fait du bruit)
  if (a?.n > 0) { elargir(m, ile, a.c); dire('Une rue bouchée devient une avenue'); }
}

// Le Bâtisseur : quoi bâtir ou améliorer ce mois-ci (spécification des IA, § 2).
// score = (0,4 + priorité du tag / priorité max + 2,5 × urgence) × valeur × besoin, ± le hasard léger ; puis les meilleures actions
// que le trésor et la prévision permettent (épargne pour le meilleur choix trop cher, emprunt via le Trésorier si urgent).
import { notesCases, caseIA, caseRoute, sortieIA, polluant, suiteAvenue } from './urbaniste.js';
import { TYPES, PROFILS, ROUTE, ARRETS } from '../donnees.js';
import * as G from '../gestion.js';
import * as Mil from '../militaire.js';
import * as T from './tresorier.js';
import { dist, clamp, demandeRCI, coutAmelioration, construire, ameliorer, poserRoute, poserArret, voieTrain, coutTrain, ouvrirTrain, desservis, occupation, raisonTech, raisonNiveau3, quartierEn, verrou } from '../simulation.js';
import { dirigeantDe, priorites, actions, bruit, peutDepenser, penser, revenuNet } from './dirigeants.js';

// les tags de chaque quartier (priorités du Stratège qu'il sert)
export const TAGS = {
  energie: ['infrastructure'], aqueduc: ['infrastructure'], dessalement: ['infrastructure'], dechets: ['infrastructure'], epuration: ['infrastructure', 'bonheur'], gare: ['infrastructure'], transports: ['infrastructure'], barrage: ['infrastructure'], canal: ['infrastructure', 'commerce'],
  residentiel: ['expansion', 'economie'], commerce: ['economie', 'commerce'], industrie: ['economie'], agricole: ['economie'], gouvernement: ['economie'],
  port: ['commerce'], aerodrome: ['commerce'], tourisme: ['commerce'], diplomatique: ['commerce'], divertissement: ['commerce', 'bonheur'],
  campus: ['science'], spatioport: ['science'], parc: ['bonheur'], reserve: ['bonheur'], culte: ['bonheur'], theatre: ['bonheur'],
  securite: ['defense'], hopital: ['defense'], militaire: ['militaire'], camp: ['militaire'],
};
// gain estimé par mois pour la prévision (à affiner), moins l'entretien
const GAIN = { residentiel: 300, commerce: 250, industrie: 250, agricole: 120, tourisme: 350, gouvernement: 400 };
const SERVICES = ['hopital', 'securite', 'campus'];
// les goûts du dirigeant : multiplicateur du score (préfère > 1, évite < 1)
const GOUTS = {
  conquerant: (p, ile) => (['residentiel', 'commerce', 'industrie'].includes(p.type) ? (p.type === 'industrie' ? 1.3 : 1.15) : 1) * (TYPES[p.type]?.genre === 'loisir' && ile.bonheur > 50 ? 0.5 : 1),
  batisseuse: (p) => (p.action === 'ameliorer' ? 1.3 : 1) * (p.type === 'parc' || p.type === 'reserve' ? 1.3 : 1),
  marchand: (p, ile) => (p.type === 'port' && !ile.quartiers.some(q => q.type === 'port') ? 1.6 : p.type === 'tourisme' ? 1.4 : p.type === 'commerce' ? 1.2 : SERVICES.includes(p.type) && p.cout >= 4500 ? 0.75 : 1),
  savante: (p, ile) => (p.type === 'campus' && ile.pop >= 2000 ? 2 : p.type === 'epuration' ? 1.3 : TYPES[p.type]?.fleuve ? 0.5 : p.type === 'industrie' ? 0.75 : 1),
  pionnier: (p) => (p.type === 'residentiel' ? 1.3 : p.action === 'route' ? 1.5 : p.action === 'ameliorer' && p.cout > 5000 ? 0.6 : 1),
  gardien: (p) => (p.type === 'hopital' || p.type === 'securite' ? 1.4 : p.type === 'aqueduc' || p.type === 'dessalement' ? 1.2 : p.type === 'industrie' ? 0.85 : 1),
};
const pct = (x) => `${Math.round(x * 100)} %`;

/** Le ratio d'une ressource de réseau d'ici un mois ou deux : les chantiers finis (ce qu'ils produisent et consomment) et les zones qui vont
 *  grandir d'un niveau (elles grandissent seules : sans prévoir, l'eau et l'électricité manquent d'un coup et la ville s'effondre). */
function prevu(ile, res) {
  const b = ile.bilan[res], V = ile._t.V; let p = b.prod + b.imp, c = b.conso + b.exp;
  for (const q of ile.quartiers) {
    if (q.etat === 'chantier') { p += V.get(q)?.prod[res] || 0; c += V.get(q)?.conso[res] || 0; } else if (q.etat === 'actif' && TYPES[q.type].croit && q.bon >= 1 && q.niveau < 3) c += TYPES[q.type].conso?.[res] || 0;
  }
  return c > 0 ? clamp(p / c, 0, 2) : 2;
}
/** Les besoins de l'île (0 = aucun, 1 = vital) et leur phrase pour le joueur. */
export function besoins(m, ile) {
  const t = ile._t, r = { ...ile.ratio, elec: prevu(ile, 'elec'), eau: prevu(ile, 'eau'), dechets: prevu(ile, 'dechets') }, rci = demandeRCI(ile), cle = ile._conseil || dirigeantDe(m, ile).cle, b = (x) => clamp(x, 0, 1);
  const hab = t.actifs.filter(q => TYPES[q.type].genre === 'habitat'), sans = (f) => (hab.length ? 1 - hab.filter(f).length / hab.length : 0);
  const seuil = cle === 'gardien' ? 1500 : 3000, eau = cle === 'gardien' ? 1.3 : 1.15; // (le Gardien : services tôt, double réseau d'eau)
  const B = {
    elec: b((1.15 - r.elec) / 0.5), eau: b((eau - r.eau) / 0.5), dechets: b((1.1 - r.dechets) / 0.5), alimentation: ile._meteo?.saison === 'hiver' ? 0 : b((1 - r.alimentation) / 0.5),
    logement: b(rci.r), emplois: b(Math.max(rci.c, rci.i)), bonheur: b((68 - ile.bonheur) / 25), transport: b((t.congestion - 0.8) / 0.4), egouts: b((ile.egouts || 0) / 5),
    sante: ile.pop > seuil ? sans(q => (q.recu?.sante || 0) > 0) : 0, securite: ile.pop > seuil ? sans(q => (q.recu?.securite || 0) > 0) : 0,
    education: ile.pop > (cle === 'savante' ? 2000 : seuil) ? sans(q => q._eq?.campus) : 0,
  };
  if (t.vie && ile.pop > seuil) { B.securite = Math.max(B.securite, b((t.vie.delits - 30) / 40)); B.sante = Math.max(B.sante, b(t.vie.sansSoin * 3)); } // (les vols, les aînés loin d'un hôpital)
  if (t.educ.sansGrand) B.education = Math.max(B.education, 0.6); // (des logements bloqués au niveau 2 : un campus ou un hôpital)
  const texte = {
    elec: `L’électricité est à ${pct(r.elec)}`, eau: `L’eau est à ${pct(r.eau)}`, dechets: `Les déchets sont traités à ${pct(r.dechets)}`, alimentation: `L’alimentation est à ${pct(r.alimentation)}`,
    logement: 'Les logements se remplissent', emplois: 'Des habitants cherchent du travail', bonheur: `Le bonheur est à ${Math.round(ile.bonheur)}`, transport: `Les routes sont saturées (${pct(t.congestion)})`,
    egouts: 'Les égouts débordent', sante: `${pct(B.sante)} des logements sans soins`, securite: t.vie?.delits > 30 ? `La délinquance est à ${Math.round(t.vie.delits)} / 100` : `${pct(B.securite)} des logements sans pompiers`, education: t.educ.sansGrand ? 'Des logements bloqués au niveau 2' : `${pct(B.education)} des logements sans campus`,
  };
  return { B, texte };
}
// le besoin auquel répond chaque type, et sa part
const REPOND = {
  energie: ['elec', 1], aqueduc: ['eau', 0.8], dessalement: ['eau', 0.5], dechets: ['dechets', 1], agricole: ['alimentation', 0.6], epuration: ['egouts', 1],
  residentiel: ['logement', 1], commerce: ['emplois', 1], industrie: ['emplois', 0.8], hopital: ['sante', 1], securite: ['securite', 1], campus: ['education', 1],
  barrage: ['elec', 0.9], canal: ['transport', 0.6], aerodrome: ['transport', 0.7], transports: ['transport', 0.8], parc: ['bonheur', 0.5], reserve: ['bonheur', 0.5], culte: ['bonheur', 0.4], theatre: ['bonheur', 0.4], divertissement: ['bonheur', 0.3],
};
const VITAL = ['elec', 'eau', 'dechets'];
const PRIO = { economie: 'Pour l’économie', science: 'Pour la science', expansion: 'Pour grandir', commerce: 'Pour le commerce', bonheur: 'Pour le bonheur', infrastructure: 'Pour les réseaux', defense: 'Pour protéger la ville', militaire: 'Pour l’armée' };

/** Les propositions du mois, triées (le hasard avance : voir choixBatisseur pour la version pure). */
function propositions(m, ile) {
  const cle = ile._conseil || dirigeantDe(m, ile).cle, P = priorites(m, ile), max = Math.max(...Object.values(P)), { B, texte } = besoins(m, ile), t = ile._t;
  const prefere = (PROFILS[ile.profil] || { prefere: [] }).prefere, a = (type) => ile.quartiers.some(q => q.type === type), C = m.carte.cases, centre = C[ile.quartiers[0].c];
  const chantier = (type) => ile.quartiers.some(q => q.type === type && q.etat === 'chantier'); // (pas deux chantiers du même type)
  const nb = (g) => ile.quartiers.filter(q => TYPES[q.type].genre === g).length, loisirsOk = nb('loisir') < Math.max(1, nb('habitat')); // (pas plus de loisirs que de logements)
  const crise = ile.bonheur < 38 || ile.ratio.elec < 0.85 || ile.ratio.eau < 0.85; // (on soigne avant de grandir)
  const urgence = (type) => {
    const [k, f] = REPOND[type] || [];
    if (k) return B[k] * f;
    if (type === 'port') return a('port') ? B.transport * 0.6 : Math.max(B.transport, ile.pop > 3000 ? 0.8 : 0.3); // (le premier port : commerce et transports ; pressant passé 3 000 habitants)
    if (type === 'tourisme') return ile.profil === 'tourisme' && (!a('tourisme') || ile.touristes > t.hotel * 0.8) ? 0.6 : 0.1;
    if (type === 'gouvernement') return ile.pop > 3000 ? 0.4 : 0;
    if (type === 'diplomatique') return 0.2;
    if (type === 'spatioport') return 0.3;
    return 0;
  };
  // l'urgence : entière pour un besoin vital (eau, électricité, déchets), à moitié pour les autres ; le besoin, lui, compte en entier
  const urg = (type, f) => { const b = urgence(type) * f; return { besoin: b, urgence: VITAL.includes(REPOND[type]?.[0]) ? b : b / 2 }; };
  const score = (p, tags, valeur) => {
    const prio = Math.max(...tags.map(x => P[x] ?? 0.5));
    return bruit(m, (0.4 + prio / max + 2.5 * p.urgence) * clamp(valeur, 0.3, 1) * (0.4 + 0.6 * (p.besoin ?? p.urgence)) * (GOUTS[cle]?.(p, ile) ?? 1));
  };
  const raison = (p, quoi) => { const [k] = REPOND[p.type] || []; return `${k && B[k] > 0.2 ? texte[k] : p.type === 'port' && !a('port') ? 'Pas encore de port' : PRIO[p.tags.reduce((x, y) => ((P[y] ?? 0) > (P[x] ?? 0) ? y : x))]} : ${quoi}`; };
  const luxe = (Ty, cout) => Ty.fleuve && (ile.pop < 8000 || ile.tresor < 2 * cout); // (barrage, canal : jamais en épargnant pour eux, une petite ville y laissait sa croissance)
  const out = [];
  // bâtir : chaque type à sa meilleure case
  for (const [type, Ty] of Object.entries(TYPES)) {
    if (type === 'centre' || type === 'gare' || Ty.sauvage || Ty.merveille || Ty.militaire || (Ty.unique && a(type)) || verrou(ile, type) || (Ty.tech && !ile.techs.includes(Ty.tech)) || chantier(type) || luxe(Ty, Ty.cout)) continue; // (gare : amenagerTrain s'en occupe)
    if (Ty.genre === 'loisir' && type !== 'tourisme' && !loisirsOk) continue;
    const p = { action: 'construire', type, cout: Ty.cout, gain: (GAIN[type] || 0) - Ty.entretien, tags: TAGS[type] || ['economie'], ...urg(type, 1) };
    if (ile.stade < 3 && !p.besoin && VITAL.includes(REPOND[type]?.[0])) continue; // (un hameau a peu de choix : pas de réseaux d'avance, il s'y ruinait)
    if ((crise && Ty.croit && p.besoin < 0.7) || Ty.cout > ile.tresor + 12 * Math.max(0, revenuNet(ile)) + (p.urgence > 0.5 ? 50000 : 0)) continue; // (hors de portée même en épargnant un an : on ne le note pas)
    const [best] = notesCases(m, ile, type); if (!best) continue;
    const note = clamp(0.5 + best.note / 4, 0, 1), d = dist(C[best.c], centre);
    p.c = best.c; p.score = score(p, p.tags, (prefere.includes(type) ? 1 : 0.55) * (0.6 + 0.4 * note));
    p.raison = raison(p, `${Ty.nom.toLowerCase()} ${Ty.cote ? 'sur la côte' : Ty.fleuve ? 'au bord du fleuve' : polluant(type) ? 'à l’écart des logements' : d <= 2 ? 'près du centre' : 'en bordure de ville'}`);
    out.push(p);
  }
  // améliorer un équipement
  for (const q of ile.quartiers) {
    const Ty = TYPES[q.type];
    if (q.etat !== 'actif' || Ty.croit || q.type === 'centre' || Ty.militaire || q.niveau >= (Ty.niveaux?.length || 3) || raisonNiveau3(q) || raisonTech(q, ile) || luxe(Ty, coutAmelioration(q))) continue;
    const p = { action: 'ameliorer', type: q.type, c: q.c, cout: coutAmelioration(q), gain: -Ty.entretien * 0.5, tags: TAGS[q.type] || ['economie'], ...urg(q.type, 0.9) };
    p.score = score(p, p.tags, (prefere.includes(q.type) ? 1 : 0.55) * 0.95);
    p.raison = raison(p, `${Ty.nom.toLowerCase()} au niveau ${q.niveau + 1}`);
    out.push(p);
  }
  // les routes : bouchons, ou les rues du Pionnier jusqu'au bord ; enfermée, une sortie
  const enfermee = caseIA(m, ile, 'residentiel') == null, cr = enfermee ? sortieIA(m, ile) : suiteAvenue(m, ile) ?? caseRoute(m, ile);
  if (cr != null && (enfermee || B.transport > 0 || cle === 'pionnier')) {
    const p = { action: 'route', c: cr, cout: ROUTE.cout * (C[cr].fleuve ? 4 : 1), gain: -ROUTE.entretien, tags: ['infrastructure', 'expansion'], urgence: enfermee ? 0.8 : B.transport * 0.25, besoin: enfermee ? 0.8 : B.transport * 0.5 };
    p.score = score(p, p.tags, 0.5); p.raison = enfermee ? 'La ville est enfermée : une route vers la terre libre' : cle === 'pionnier' && B.transport <= 0 ? 'Pour grandir : une rue vers le bord de l’île' : raison({ ...p, type: 'transports' }, 'une route');
    out.push(p);
  }
  // les arrêts de bus ou de tram : les bouchons
  if (t.congestion > 1 && ile.quartiers.filter(q => q.arret).length < 2 + ile.quartiers.length / 6) {
    const q = t.actifs.filter(q => !q.arret).sort((x, y) => y.niveau - x.niveau)[0], genre = ile.tresor > 40000 && !verrou(ile, 'tram') ? 'tram' : 'bus';
    if (q && !verrou(ile, genre)) { const p = { action: 'arret', genre, c: q.c, cout: ARRETS[genre].cout, gain: -ARRETS[genre].entretien, tags: ['infrastructure'], urgence: B.transport * 0.4, besoin: B.transport * 0.8 }; p.score = score(p, p.tags, 0.8); p.raison = `${texte.transport} : ${ARRETS[genre].nom.toLowerCase()}`; out.push(p); }
  }
  // militaire (la base et ses niveaux : voeuxIA ne les demande que si l'île en a les moyens)
  if (ile.armee) for (const v of Mil.voeuxIA(m, ile)) {
    const q = Array.isArray(v) && ile.quartiers.find(q => q.c === v[1]), p = q ? { action: 'ameliorer', type: q.type, c: q.c, cout: coutAmelioration(q) } : { action: 'construire', type: v, c: caseIA(m, ile, v), cout: TYPES[v].cout };
    if (p.c == null || (q ? raisonTech(q, ile) : verrou(ile, v))) continue;
    Object.assign(p, { gain: -TYPES[p.type].entretien, tags: ['militaire'], urgence: 0.6 }); p.score = score(p, p.tags, 1); p.raison = `Pour l’armée : ${TYPES[p.type].nom.toLowerCase()}`; out.push(p);
  }
  return out.sort((x, y) => y.score - x.score);
}

/** Ce que le Bâtisseur ferait, sans rien modifier (le conseiller) : [{ action, type, c, score, raison, cout, urgence }] triées. */
export function choixBatisseur(m, ile) {
  const a = m.alea; try { return propositions(m, ile); } finally { m.alea = a; } // (le hasard est remis : le monde reste identique)
}

function executer(m, ile, p) {
  if (p.action === 'route') return poserRoute(m, ile, p.c);
  if (p.action === 'arret') return poserArret(m, ile, p.c, p.genre);
  if (p.action === 'ameliorer') return ameliorer(m, ile, p.c);
  const c = quartierEn(m, p.c) ? caseIA(m, ile, p.type) : p.c; // (la case a pu être prise ce mois-ci)
  return c == null ? 'Plus de place' : construire(m, ile, p.type, c);
}
const emprunt = (m, ile, cout, urgence) => T.accepterEmprunt?.(m, ile, cout, urgence) ?? G.iaEmprunt(m, ile, cout);

/** La grande avenue du plan (urbaniste.js) : une case de route chaque fois que la ville a grandi de trois quartiers, puis le tram, dès que la ville en a les
 *  moyens : une station au centre et une au bout de chaque branche. En plus des actions du mois : une route coûte 40 €, et le tram attend un trésor à l'aise. */
function amenager(m, ile) {
  const C = m.carte.cases, faites = (ile.plan?.avenue || []).map(b => { const k = b.findIndex(i => !ile.routes.includes(i)); return k < 0 ? b : b.slice(0, k); }), n = faites.reduce((s, b) => s + b.length, 0);
  if (n < Math.floor(ile.quartiers.length / 3) && ile.tresor > 1500) { const c = suiteAvenue(m, ile); if (c != null && !poserRoute(m, ile, c) && !n) penser(m, ile, 'Urbaniste', 'La grande avenue de la ville : la première rue est tracée'); }
  if (ile.pop < 5000 || revenuNet(ile) < 200 || ile.etatMajor?.epargne || (ile.armee && Mil.guerriere(m, ile))) return; // (militaire : l'armée d'abord)
  const centre = ile.quartiers[0], touche = (q, cases) => cases.some(i => C[i].v.includes(q.c)), stations = ile.quartiers.filter(q => q.arret === 'tram' && q !== centre), voulues = [];
  for (const [k, b] of faites.entries()) { // la station d'une branche : au bout, dès trois cases ; une seconde quand la branche est finie et la dépasse
    const bout = b.slice(-2); if (b.length < 3 || stations.some(q => touche(q, b.length < ile.plan.avenue[k].length ? b : bout))) continue;
    const q = ile.quartiers.find(q => q.etat === 'actif' && q !== centre && !stations.includes(q) && touche(q, bout)); if (q) voulues.push(q);
  }
  if (!voulues.length) return; const l = centre.arret === 'tram' ? [voulues[0]] : [centre, voulues[0]]; if (ile.tresor < ARRETS.tram.cout * l.length + 2500) return;
  for (const q of l) poserArret(m, ile, q.c, 'tram');
  penser(m, ile, 'Urbaniste', l.length > 1 ? 'Le tram arrive : une première ligne au milieu de l’avenue' : 'La ligne de tram s’allonge jusqu’au bout de l’avenue');
}

/** Le chemin de fer d'une grande ville : une gare près du centre, une autre à l'autre bout (de préférence près de l'industrie, du port ou du tourisme), puis la ligne quand
 *  les deux sont en service. Une seule ligne par ville : la voie prend de la terre à bâtir. En plus des actions du mois, seulement avec un trésor à l'aise. */
function amenagerTrain(m, ile) {
  const G = ile.quartiers.filter(q => q.type === 'gare'), C = m.carte.cases, centre = C[ile.quartiers[0].c];
  if (ile.trains.length || ile.plan?.sansTrain > m.mois) return;
  if (G.length >= 2) { const [a, b] = G; if (a.etat !== 'actif' || b.etat !== 'actif') return; const v = voieTrain(m, ile, a.c, b.c); if (!v || v.length > 14) { ile.plan.sansTrain = m.mois + 24; delete ile.plan.voie; return; }
    if (ile.tresor > coutTrain(m, v) + 3000 && !ouvrirTrain(m, ile, a.c, b.c)) { delete ile.plan.voie; penser(m, ile, 'Urbaniste', 'La première ligne de train est ouverte'); } return; }
  if (G.length || ile.pop < 12000 || revenuNet(ile) < 500 || ile.etatMajor?.epargne || (ile.armee && Mil.guerriere(m, ile))) return; // (militaire : l'armée d'abord)
  const cout = TYPES.gare.cout * 2; if (ile.tresor < cout + (dirigeantDe(m, ile).cle === 'savante' ? 50000 : 14000)) return; // (la Savante : la recherche d'abord)
  const serv = desservis(m, ile), occ = occupation(m), avenue = new Set(ile.plan?.avenue?.flat()), but = (c) => c.v.filter(n => ['industrie', 'port', 'tourisme', 'aerodrome'].includes(occ.get(n)?.q?.type)).length;
  const libres = notesCases(m, ile, 'gare').map(x => x.c).filter(c => !avenue.has(c) && C[c].v.some(n => serv.has(n))), pres = libres.filter(c => dist(C[c], centre) <= 4), loin = [...libres].sort((a, b) => but(C[b]) - but(C[a]) || dist(C[b], centre) - dist(C[a], centre) || a - b);
  let mieux = null; // (la meilleure paire : une voie de 5 à 10 cases, le moins chère possible)
  for (const a of pres.slice(0, 6)) for (const b of loin.slice(0, 12)) if (dist(C[a], C[b]) >= 4) { const v = voieTrain(m, ile, a, b); if (!v || v.length < 5 || v.length > 11) continue; const note = but(C[b]) * 2 - coutTrain(m, v) / 1000 + Math.min(v.length, 8) * 0.5; if (!mieux || note > mieux.note) mieux = { a, b, v, note }; }
  if (!mieux) { ile.plan.sansTrain = m.mois + 12; return; } // (pas de place : on regarde de nouveau dans un an)
  if (ile.tresor < cout + coutTrain(m, mieux.v) + 6000) return;
  if (construire(m, ile, 'gare', mieux.a)) return; if (construire(m, ile, 'gare', mieux.b)) return; ile.plan.voie = mieux.v.slice(1, -1);
  penser(m, ile, 'Urbaniste', 'Deux gares en chantier : bientôt le train');
}

/** Le mois du Bâtisseur : les meilleures actions que le trésor et la prévision permettent. */
export function batisseur(m, ile) {
  amenager(m, ile); amenagerTrain(m, ile);
  const n = actions(m, ile), liste = propositions(m, ile);
  let faits = 0, epargne = (revenuNet(ile) > 0 && ile.etatMajor?.epargne) || null; // (militaire : l'état-major épargne pour sa première unité de frappe)
  for (const p of liste) {
    if (faits >= n) break;
    const vital = p.urgence > 0.5 && VITAL.includes(REPOND[p.type]?.[0]); // (eau, électricité, déchets : devant la prévision)
    if (epargne && !vital && p.cout > 0.1 * epargne.cout) continue; // (on garde l'argent pour le meilleur choix)
    if (ile.tresor < p.cout) {
      if (p.urgence > 0.5 && emprunt(m, ile, p.cout, p.urgence)) penser(m, ile, 'Bâtisseur', `Emprunt pour : ${p.raison}`);
      else {
        const net = revenuNet(ile);
        if (!epargne && net > 0 && (p.cout - ile.tresor) / net <= 12) { epargne = p; penser(m, ile, 'Bâtisseur', `On épargne : ${p.raison}`, true); }
        continue;
      }
    }
    const grandir = ile.stade < 3 && p.type === 'residentiel' && p.besoin > 0.3 && ile.tresor > p.cout + 1000; // (sans habitants, un petit bourg ne sortirait jamais du rouge)
    if (!vital && !grandir && !peutDepenser(m, ile, p.cout, p.gain)) { penser(m, ile, 'Bâtisseur', `Trop risqué pour le trésor : ${p.raison}`, true); continue; }
    const r = executer(m, ile, p);
    if (r) continue;
    faits++; penser(m, ile, 'Bâtisseur', p.raison);
  }
}

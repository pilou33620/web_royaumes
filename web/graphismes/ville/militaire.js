// ─────────────────────────────────────────────────────────────
//  Simulation de ville : le mode militaire (option de la partie, m.militaire). Pur, sans rendu ; branché dans simulation.js,
//  gestion.js, politique.js, lois.js et donnees.js par les lignes « // militaire ». Sans l'option, rien de ce fichier ne s'exécute.
//  L'état (sauvegardé) : m.guerres [{ a, b, debut, paix?, offre? }], m.missions, m.menaces, m.combats (ceux du mois), m.annales (compteurs) ;
//  ile.armee = { base: { c, niveau } | null, unites: [{ id, type, modele, n, ou, mission }], defenses: [{ id, c, type, niveau }], puissance } ;
//  ile.etatMajor (îles IA) : les campagnes de l'état-major (voir « L'état-major ») ;
//  q.occupe = { par } (quartier occupé), ile.vassal = { de, fin } (île qui a capitulé : elle paie un tribut).
//  La base est un quartier (TYPES.militaire, niveaux 1 à 5) ; les défenses occupent une case de terre libre (occupation de simulation.js).
//  Le hasard (A) et le journal (N) sont ceux du jeu, passés par simulation.js (ctx) ; la vue du rendu : vueMilitaire(m, couleurs).
// ─────────────────────────────────────────────────────────────
import { TYPES, TECHS } from './donnees.js';
import { LOIS } from './lois.js';
import { genes, priorites, penser, bruit, peutDepenser, dirigeantDe } from './ia/dirigeants.js';
import * as St from './ia/stratege.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cle = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;

/** Ancien réglage (gardé pour l'interface) : l'état-major lit l'agressivité des gènes du dirigeant (difficulté comprise). */
export const AGRESSIVITE = { facile: 0, normal: 0.3, difficile: 0.8 };
/** Les unités (modèles du contrat) : type, coût, entretien par mois, force (attaque) et def (défense) par élément, n éléments à l'achat,
 *  equipage (actifs pris à l'île par unité : les robots n'en prennent pas), niveau de base nécessaire, tech, capacite (transport). */
export const UNITES = {
  fantassin: { type: 'infanterie', nom: 'Fantassins', icone: '🪖', cout: 1200, entretien: 30, force: 4, def: 4, n: 6, equipage: 120, niveau: 1 },
  fantassin_moderne: { type: 'infanterie', nom: 'Infanterie moderne', icone: '🪖', cout: 2000, entretien: 45, force: 6, def: 6, n: 6, equipage: 120, niveau: 1, tech: 'infanterie_moderne' },
  robot_fantassin: { type: 'infanterie', nom: 'Robots fantassins', icone: '🤖', cout: 3500, entretien: 55, force: 11, def: 10, n: 4, equipage: 0, niveau: 5, tech: 'robots_fantassins' },
  chien: { type: 'infanterie', nom: 'Chiens-robots', icone: '🐕', cout: 2600, entretien: 40, force: 7, def: 5, n: 6, equipage: 0, niveau: 3, tech: 'electronique_mil' },
  blinde: { type: 'vehicule', nom: 'Blindés', icone: '🛡️', cout: 3000, entretien: 60, force: 10, def: 11, n: 3, equipage: 40, niveau: 2, tech: 'motorisation' },
  blinde_moderne: { type: 'vehicule', nom: 'Blindés modernes', icone: '🛡️', cout: 4500, entretien: 80, force: 15, def: 16, n: 3, equipage: 40, niveau: 2, tech: 'blindes_modernes' },
  lancemissiles: { type: 'vehicule', nom: 'Lance-missiles mobiles', icone: '🚀', cout: 5500, entretien: 90, force: 18, def: 8, n: 2, equipage: 30, niveau: 3, tech: 'missiles' },
  charem: { type: 'vehicule', nom: 'Chars à canon électromagnétique', icone: '🧲', cout: 7000, entretien: 105, force: 25, def: 20, n: 2, equipage: 20, niveau: 4, tech: 'canon_electromagnetique' },
  grand_robot: { type: 'vehicule', nom: 'Grands robots pilotés', icone: '🦾', cout: 8000, entretien: 120, force: 28, def: 26, n: 2, equipage: 4, niveau: 5, tech: 'grands_robots' },
  chasseur: { type: 'aviation', nom: 'Chasseurs', icone: '✈️', cout: 5000, entretien: 100, force: 15, def: 7, n: 2, equipage: 20, niveau: 3, tech: 'aeronautique' },
  helico: { type: 'aviation', nom: 'Hélicoptères', icone: '🚁', cout: 3500, entretien: 70, force: 10, def: 6, n: 2, equipage: 20, niveau: 3, tech: 'aeronautique' },
  chasseur_moderne: { type: 'aviation', nom: 'Chasseurs modernes', icone: '✈️', cout: 7000, entretien: 130, force: 22, def: 10, n: 2, equipage: 20, niveau: 3, tech: 'chasseurs_modernes' },
  essaim: { type: 'aviation', nom: 'Essaims de drones', icone: '🐝', cout: 4000, entretien: 60, force: 11, def: 4, n: 4, equipage: 0, niveau: 4, tech: 'essaims' },
  drone_aerien: { type: 'aviation', nom: 'Avions-drones', icone: '🛩️', cout: 4000, entretien: 50, force: 14, def: 6, n: 4, equipage: 0, niveau: 5, tech: 'drones_aeriens' },
  fregate: { type: 'navire', nom: 'Frégates', icone: '🚢', cout: 6000, entretien: 110, force: 12, def: 14, n: 2, equipage: 60, niveau: 1, tech: 'marine', port: true },
  transport: { type: 'navire', nom: 'Navires de transport', icone: '⛴️', cout: 4000, entretien: 70, force: 1, def: 10, n: 2, equipage: 40, niveau: 1, tech: 'marine', port: true, capacite: 3 },
  destroyer: { type: 'navire', nom: 'Destroyers', icone: '🚢', cout: 9000, entretien: 150, force: 20, def: 22, n: 2, equipage: 80, niveau: 1, tech: 'destroyers', port: true },
  sousmarin: { type: 'navire', nom: 'Sous-marins', icone: '🌊', cout: 9500, entretien: 150, force: 23, def: 15, n: 2, equipage: 60, niveau: 3, tech: 'sous_marins', port: true },
  porteavions: { type: 'navire', nom: 'Porte-avions', icone: '🛳️', cout: 18000, entretien: 280, force: 45, def: 50, n: 1, equipage: 200, niveau: 4, tech: 'aeronavale', port: true },
  drone_naval: { type: 'navire', nom: 'Navires-drones', icone: '🛥️', cout: 5000, entretien: 60, force: 12, def: 9, n: 3, equipage: 0, niveau: 5, tech: 'drones_navals', port: true },
};
/** Les forces des menaces extérieures (camp −1), jamais recrutées. */
export const MENACES = {
  pirate: { type: 'navire', force: 7, def: 7 }, envahisseur: { type: 'navire', force: 12, def: 12 }, envahisseur_avion: { type: 'aviation', force: 10, def: 6 },
};
export const TYPES_UNITE = { infanterie: '🪖 Infanterie', vehicule: '🛡️ Véhicules', aviation: '✈️ Aviation', navire: '🚢 Marine' };
/** Ce que les technologies ajoutent aux unités : id visible (contrat) → [types concernés, bonus de force, bonus de défense, vitesse]. */
const AMELIORATIONS = {
  blindage: { tech: 'blindage', types: ['vehicule', 'navire'], def: 0.25 },
  radar: { tech: 'radar', types: ['aviation', 'navire'], force: 0.15 },
  missiles: { tech: 'missiles', types: ['vehicule', 'aviation', 'navire'], force: 0.3 },
  camouflage: { tech: 'camouflage', types: ['infanterie', 'vehicule'], def: 0.2 },
  moteur: { tech: 'moteurs', types: ['vehicule', 'aviation', 'navire'], vitesse: 0.3 },
  portee: { tech: 'artillerie', types: ['vehicule', 'navire'], force: 0.15 },
};
/** Vitesse (unités de la carte par mois) : un mois de mer entre deux îles voisines. */
const VITESSE = { navire: 60, aviation: 150, infanterie: 60, vehicule: 60 };
/** Les défenses posées sur une case (contre un type d'armée) ; portée : 1 case, +1 par technologie de PORTEE (jusqu'à 4). */
export const DEFENSES = {
  antiinfanterie: { nom: 'Défense anti-infanterie', icone: '🔫', contre: 'infanterie', cout: 2500, entretien: 35, force: 10, desc: 'Nids de mitrailleuses et barbelés : tire sur l’infanterie et les robots fantassins.' },
  antichar: { nom: 'Défense antichar', icone: '🎯', contre: 'vehicule', cout: 3000, entretien: 45, force: 13, desc: 'Canons et missiles antichars : contre les blindés et les grands robots.' },
  antiaerien: { nom: 'Défense antiaérienne', icone: '📡', contre: 'aviation', cout: 3500, entretien: 55, force: 13, tech: 'aeronautique', desc: 'Canons et missiles sol-air : contre l’aviation et les drones.' },
  antinavire: { nom: 'Batterie antinavire', icone: '💥', contre: 'navire', cout: 4000, entretien: 55, force: 15, cote: true, tech: 'marine', desc: 'Sur la côte : contre les navires, les pirates et les navires-drones.' },
};
const PORTEE = ['artillerie', 'radar', 'missiles'];
/** Les missions : nom, durée du combat (mois), qui peut y aller. */
export const MISSIONS = {
  raid: { nom: 'Raid', icone: '⚡', combat: 1, desc: 'Pillage et dégâts sur un quartier ennemi. Aviation, ou infanterie et véhicules transportés.' },
  conquete: { nom: 'Conquête', icone: '🚩', combat: 1, desc: 'Occuper un quartier ennemi (il vous paie un tribut) ; le centre-ville occupé, l’île capitule. Infanterie ou véhicules, transportés.' },
  blocus: { nom: 'Blocus', icone: '⚓', combat: 4, desc: 'Bloquer le port ennemi : ses contrats par cargo et ses ferries sont coupés. Navires de combat.' },
  bombardement: { nom: 'Bombardement côtier', icone: '💣', combat: 1, desc: 'Endommager des quartiers de la côte ennemie. Navires de combat ou aviation.' },
  escorte: { nom: 'Escorte des ferries', icone: '🛟', combat: 6, desc: 'Protéger vos ferries et votre port (pirates, blocus) pendant 6 mois. Navires.' },
};
export const MAX_GUERRE = 36; // mois : au-delà, une guerre entre IA s'arrête d'épuisement
const TREVE = 24; // mois sans nouvelle guerre entre deux îles après la paix

// ── L'état ───────────────────────────────────────────────────
export function normaliser(m) {
  m.guerres ??= []; m.missions ??= []; m.menaces ??= []; m.combats ??= []; m.annales ??= { guerres: 0, navales: 0, repoussees: 0, conquetes: 0, capitulations: 0, tirs: 0 }; m.annales.campagnes ??= {}; m.annales.abandons ??= 0;
  for (const ile of m.iles) { ile.armee ??= { base: null, unites: [], puissance: 0 }; ile.armee.defenses ??= [];
    for (const u of ile.armee.unites) if (u.modele === 'araignee') u.modele = 'blinde_moderne'; // (retirée du jeu : une partie enregistrée avec garde une unité de même force)
    if (ile.ia) ile.etatMajor ??= { campagnes: [], attaques: {}, repos: {}, besoin: null }; }
}
export const baseDe = (ile) => ile.quartiers.find(q => q.type === 'militaire');
const baseActive = (ile) => { const b = baseDe(ile); return b?.etat === 'actif' ? b : null; };
const portDe = (ile) => ile.quartiers.find(q => q.type === 'port' && q.etat === 'actif');
const loi = (ile, id) => ile.lois?.includes(id);
/** Les effets chiffrés des lois militaires en vigueur (champ `mil` de LOIS). */
const effetLois = (ile) => (ile.lois || []).reduce((e, id) => { for (const [k, x] of Object.entries(LOIS[id]?.mil || {})) e[k] = (e[k] || 0) + x; return e; }, {});
export const enGuerre = (m, a, b) => !!m.guerres?.some(g => g.paix == null && ((g.a === a && g.b === b) || (g.a === b && g.b === a)));
export const guerresDe = (m, id) => (m.guerres || []).filter(g => g.paix == null && (g.a === id || g.b === id));
const ennemi = (g, id) => (g.a === id ? g.b : g.a);
const treve = (m, a, b) => (m.guerres || []).some(g => g.paix != null && cle(g.a, g.b) === cle(a, b) && m.mois - g.paix < TREVE);
/** Le port de l'île est sous blocus (un blocus tenu ce mois-ci). */
export const bloque = (m, id) => !!m.missions?.some(x => x.type === 'blocus' && x.cible === id && x.phase === 'combat' && x.tenu);
/** Les soldats pris aux actifs de l'île (equipage des unités). */
export const soldats = (ile) => (ile.armee?.unites || []).reduce((s, u) => s + (UNITES[u.modele]?.equipage || 0), 0);

// ── Les unités ───────────────────────────────────────────────
export const ameliorations = (ile, type) => Object.entries(AMELIORATIONS).filter(([, a]) => a.types.includes(type) && ile.techs.includes(a.tech)).map(([id]) => id);
const bonus = (ile, type, k) => ameliorations(ile, type).reduce((s, id) => s + (AMELIORATIONS[id][k] || 0), 0);
const multLois = (ile) => 1 + (effetLois(ile).puissance || 0);
/** La force d'attaque et de défense d'une unité (éléments, technologies, lois). */
export function forceU(ile, u, k = 'force') {
  const U = UNITES[u.modele] || MENACES[u.modele]; if (!U) return 0;
  if (!ile) return U[k] * u.n; // (menaces)
  const t = (k === 'force' ? bonus(ile, U.type, 'force') + (U.type === 'infanterie' && ile.techs.includes('instruction') ? 0.15 : 0) : bonus(ile, U.type, 'def'));
  return U[k] * u.n * (1 + t) * multLois(ile);
}
const vitesse = (ile, type) => VITESSE[type] * (1 + (ile ? bonus(ile, type, 'vitesse') : 0));
/** La portée des défenses de l'île (1 à 4 cases) et leur version robotisée. */
export const porteeDefense = (ile) => 1 + PORTEE.filter(t => ile.techs.includes(t)).length;
const robotDef = (ile, d) => d.niveau >= 3 && ile.techs.includes('robotique_mil');
export const forceDefense = (ile, d) => DEFENSES[d.type].force * d.niveau * (robotDef(ile, d) ? 1.5 : 1) * multLois(ile);
const amelDef = (ile, d) => [d.niveau >= 2 && 'blindage', ile.techs.includes('radar') && 'radar', ile.techs.includes('missiles') && (d.type === 'antiaerien' || d.type === 'antinavire') && 'missiles', ile.techs.includes('artillerie') && 'portee'].filter(Boolean);
/** La puissance de l'île : ses unités, sa base, ses défenses (pèse sur les relations, les prix et le classement). */
export function puissance(ile) {
  const A = ile.armee; if (!A) return 0;
  const b = baseActive(ile);
  return Math.round(A.unites.reduce((s, u) => s + (forceU(ile, u) + forceU(ile, u, 'def')) / 2, 0) + (b ? b.niveau * 8 : 0) + A.defenses.reduce((s, d) => s + forceDefense(ile, d) / 2, 0));
}
const campDe = (ile) => ile.quartiers.find(q => q.type === 'camp' && q.etat === 'actif');
/** Le maximum d'unités : selon le niveau de la base, et du camp militaire. */
export const maxUnites = (ile) => { const b = baseActive(ile); return b ? 3 + 2 * b.niveau + 2 * (campDe(ile)?.niveau || 0) : 0; };
export const coutUnite = (ile, modele) => Math.round(UNITES[modele].cout * (UNITES[modele].type === 'infanterie' ? 1 + (effetLois(ile).coutInfanterie || 0) : 1));
/** '' si le modèle peut être recruté, sinon la raison. */
export function peutRecruter(m, ile, modele) {
  const U = Object.hasOwn(UNITES, modele) && UNITES[modele]; if (!U) return 'Unité inconnue';
  if (!m.militaire || !ile.armee) return 'Mode militaire désactivé';
  const b = baseActive(ile); if (!b) return 'Il faut une base militaire en service';
  if (b.niveau < U.niveau) return `Base de niveau ${U.niveau} nécessaire`;
  if (U.tech && !ile.techs.includes(U.tech)) return `Recherche : ${TECHS.find(t => t.id === U.tech)?.nom}`;
  if (U.port && !portDe(ile)) return 'Il faut un port en service';
  if (ile.armee.unites.length >= maxUnites(ile)) return `Pas plus de ${maxUnites(ile)} unités (améliorez la base ou le camp militaire)`;
  if (U.equipage && (ile._t?.actifsPop ?? ile.pop * 0.55) < U.equipage + 200) return 'Pas assez d’habitants pour l’équipage';
  if (ile.tresor < coutUnite(ile, modele)) return 'Pas assez d’argent';
  return '';
}
export function recruter(m, ile, modele) {
  const r = peutRecruter(m, ile, modele); if (r) return r;
  const U = UNITES[modele]; ile.tresor -= coutUnite(ile, modele);
  ile.armee.unites.push({ id: 'u' + m.idc++, type: U.type, modele, n: U.n, ou: U.port ? 'port' : 'base', mission: null });
  ile.armee.puissance = puissance(ile); return '';
}
export function licencier(m, ile, id) {
  const u = ile.armee?.unites.find(x => x.id === id); if (!u) return 'Unité inconnue';
  if (u.ou === 'mission') return 'L’unité est en mission';
  ile.armee.unites = ile.armee.unites.filter(x => x !== u); ile.armee.puissance = puissance(ile); return '';
}
/** L'entretien du mois : unités, défenses (la base est un quartier : son entretien est déjà compté). */
export const entretien = (ile) => Math.round(((ile.armee?.unites || []).reduce((s, u) => s + UNITES[u.modele].entretien, 0) * (1 + (effetLois(ile).entretien || 0)) * (ile.techs.includes('logistique') ? 0.85 : 1))
  + (ile.armee?.defenses || []).reduce((s, d) => s + DEFENSES[d.type].entretien * d.niveau, 0));

// ── Les défenses ─────────────────────────────────────────────
/** '' si la défense peut être posée en c (libre(c) : la case est libre, donnée par simulation.js), sinon la raison. */
export function peutPoserDefense(m, ile, type, c, libre) {
  const D = Object.hasOwn(DEFENSES, type) && DEFENSES[type], C = m.carte.cases[c];
  if (!D) return 'Défense inconnue';
  if (!m.militaire || !ile.armee) return 'Mode militaire désactivé';
  if (!baseDe(ile)) return 'Il faut d’abord une base militaire';
  if (!C || C.ile !== ile.id) return 'Hors de votre île';
  if (!C.sol) return 'Terrain impraticable';
  if (!libre(c)) return 'Case occupée';
  if (D.cote && !C.cote) return 'Doit être sur la côte';
  if (D.tech && !ile.techs.includes(D.tech)) return `Recherche : ${TECHS.find(t => t.id === D.tech)?.nom}`;
  if (ile.tresor < D.cout) return 'Pas assez d’argent';
  return '';
}
export function poserDefense(m, ile, type, c, libre) {
  const r = peutPoserDefense(m, ile, type, c, libre); if (r) return r;
  ile.tresor -= DEFENSES[type].cout; ile.armee.defenses.push({ id: 'd' + m.idc++, c, type, niveau: 1 }); ile.armee.puissance = puissance(ile); return '';
}
export const defenseEn = (ile, c) => ile.armee?.defenses.find(d => d.c === c);
export const coutAmeliorationDefense = (d) => Math.round(DEFENSES[d.type].cout * 0.6 * d.niveau);
export function ameliorerDefense(m, ile, c) {
  const d = defenseEn(ile, c); if (!d) return 'Pas de défense ici';
  if (d.niveau >= 3) return 'Déjà au niveau maximum';
  const cout = coutAmeliorationDefense(d); if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; d.niveau++; ile.armee.puissance = puissance(ile); return '';
}
export function retirerDefense(ile, c) { const d = defenseEn(ile, c); if (!d) return false; ile.armee.defenses = ile.armee.defenses.filter(x => x !== d); ile.armee.puissance = puissance(ile); return true; }

// ── Guerre et paix ───────────────────────────────────────────
/** '' si a peut déclarer la guerre à b, sinon la raison. */
export function peutDeclarer(m, a, b) {
  const A = m.iles[a], B = m.iles[b];
  if (!m.militaire || !A?.armee || !B || a === b) return 'Impossible';
  if (enGuerre(m, a, b)) return 'Déjà en guerre';
  if (loi(A, 'pacifisme')) return 'La loi « Pacifisme » interdit de déclarer une guerre';
  if (!baseDe(A)) return 'Il faut une base militaire';
  if (treve(m, a, b)) return 'Trêve en cours après la dernière paix';
  if ((m.alliances || []).includes(cle(a, b))) return 'Alliée commerciale : rompez d’abord l’alliance';
  if (A.vassal && A.vassal.fin > m.mois) return 'Votre île a capitulé : pas de guerre avant la fin du tribut';
  return '';
}
/** ctx : { N, modRel, relation, calculer }. */
export function declarerGuerre(m, a, b, ctx) {
  const r = peutDeclarer(m, a, b); if (r) return r;
  const A = m.iles[a], B = m.iles[b], k = cle(a, b);
  m.guerres = m.guerres.filter(g => !(g.paix != null && cle(g.a, g.b) === k));
  m.guerres.push({ a, b, debut: m.mois }); m.annales.guerres++;
  const coupes = m.contrats.filter(c => cle(c.de, c.vers) === k).length;
  m.contrats = m.contrats.filter(c => cle(c.de, c.vers) !== k); m.ferries = m.ferries.filter(x => x !== k);
  ctx.modRel(a, b, -100); for (const i of m.iles) if (i.id !== a && i.id !== b) ctx.modRel(a, i.id, -6); // (l'agresseur inquiète tout l'archipel)
  ctx.N(`⚔️ ${A.nom} déclare la guerre à ${B.nom}${coupes ? ` : ${coupes} contrat${coupes > 1 ? 's' : ''} rompu${coupes > 1 ? 's' : ''}` : ''}`, 'mal', -1);
  if (a === m.joueur || b === m.joueur) ctx.N(`⚔️ ${a === m.joueur ? `Vous déclarez la guerre à ${B.nom}` : `${A.nom} vous déclare la guerre`}`, 'mal', m.joueur);
  ctx.calculer(A); ctx.calculer(B); return '';
}
/** La paix : les quartiers occupés sont rendus contre une indemnité ; les missions entre eux rentrent. */
function signerPaix(m, g, ctx, texte) {
  g.paix = m.mois; delete g.offre;
  for (const [x, y] of [[g.a, g.b], [g.b, g.a]]) for (const q of m.iles[x].quartiers) if (q.occupe?.par === y) { delete q.occupe; m.iles[x].tresor -= 1500; m.iles[y].tresor += 1500; }
  for (const mi of m.missions) if ((mi.camp === g.a && mi.cible === g.b) || (mi.camp === g.b && mi.cible === g.a)) retour(mi);
  ctx.modRel(g.a, g.b, 40);
  ctx.N(`🕊️ ${texte || `Paix entre ${m.iles[g.a].nom} et ${m.iles[g.b].nom}`}`, 'bon', -1);
  if (g.a === m.joueur || g.b === m.joueur) ctx.N(`🕊️ Paix signée avec ${m.iles[ennemi(g, m.joueur)].nom}`, 'bon', m.joueur);
  for (const id of [g.a, g.b]) ctx.calculer(m.iles[id]);
}
/** L'île a demande la paix à b : '' si b l'accepte (ou l'avait proposée), sinon sa réponse. */
export function faireLaPaix(m, a, b, ctx) {
  const g = guerresDe(m, a).find(x => ennemi(x, a) === b); if (!g) return 'Pas en guerre';
  const B = m.iles[b], A = m.iles[a], duree = m.mois - g.debut;
  const accepte = g.offre === b || !B.ia || duree >= 24 || genes(m, B).agressivite < 0.5 && duree >= 3 || (B.armee.puissance < A.armee.puissance * 1.2 && duree >= 6) || B.opinion < 40;
  if (!accepte) return `${B.nom} refuse la paix pour l’instant (guerre depuis ${duree} mois, elle se croit la plus forte)`;
  signerPaix(m, g, ctx); return '';
}

// ── Les missions ─────────────────────────────────────────────
const sol = (u) => u.type === 'infanterie' || u.type === 'vehicule';
const combatNaval = (u) => u.type === 'navire' && u.modele !== 'transport';
/** Les unités qu'une mission accepte. */
const accepte = (type, u) => ({ raid: u.type === 'aviation' || sol(u) || u.modele === 'transport', conquete: sol(u) || u.modele === 'transport' || u.type === 'aviation', blocus: combatNaval(u),
  bombardement: combatNaval(u) || u.type === 'aviation', escorte: u.type === 'navire' })[type];
/** Les unités disponibles (pas en mission) que la mission accepte. */
export const unitesPour = (ile, type) => (ile.armee?.unites || []).filter(u => u.ou !== 'mission' && accepte(type, u));
/** La case visée sur l'île cible : un quartier côtier (le plus proche de l'attaquant), le port, ou le centre-ville. */
function caseCible(m, ile, type, cible) {
  const C = m.carte.cases, B = m.iles[cible], o = m.carte.iles[ile.id], pres = (q) => Math.hypot(C[q.c].x - o.x, C[q.c].z - o.z);
  if (type === 'escorte') { const p = portDe(ile); return p?.c; }
  if (type === 'blocus') return portDe(B)?.c;
  const l = B.quartiers.filter(q => q.etat !== 'ruine' && q.type !== 'centre' && !q.occupe && (type !== 'bombardement' || C[q.c].cote)).sort((a, b) => pres(a) - pres(b) || a.c - b.c);
  if (type === 'conquete' && B.quartiers.filter(q => q.occupe?.par === ile.id).length >= 2 && !maison(m, B).length) return B.quartiers[0].c; // (plus d'armée et deux quartiers pris : le centre-ville)
  return l[0]?.c;
}
/** '' si la mission peut partir, sinon la raison ; unites : les identifiants choisis. */
export function peutLancer(m, ile, type, cible, ids) {
  const M = Object.hasOwn(MISSIONS, type) && MISSIONS[type]; if (!M) return 'Mission inconnue';
  if (!m.militaire || !ile.armee) return 'Mode militaire désactivé';
  const us = ids.map(id => ile.armee.unites.find(u => u.id === id));
  if (!us.length || us.some(u => !u) || new Set(ids).size !== ids.length) return 'Choisissez des unités';
  if (us.some(u => u.ou === 'mission')) return 'Une unité est déjà en mission';
  if (us.some(u => !accepte(type, u))) return `Unité inadaptée à la mission « ${M.nom} »`;
  if (type !== 'escorte' && !enGuerre(m, ile.id, cible)) return 'Il faut être en guerre avec cette île';
  if (type === 'escorte' && !portDe(ile)) return 'Il faut un port en service';
  if (type === 'blocus' && !portDe(m.iles[cible])) return 'Cette île n’a pas de port';
  const nsol = us.filter(sol).length, cap = us.filter(u => u.modele === 'transport').reduce((s, u) => s + UNITES.transport.capacite * Math.ceil(u.n / 2), 0);
  if (nsol > cap) return `Infanterie et véhicules ne traversent la mer qu’en navire de transport (${cap} place${cap > 1 ? 's' : ''} pour ${nsol})`;
  if (type === 'conquete' && !nsol) return 'Une conquête demande de l’infanterie ou des véhicules';
  if (type === 'raid' && !us.some(u => u.type === 'aviation' || sol(u))) return 'Un raid demande de l’aviation ou des troupes';
  if (caseCible(m, ile, type, cible) == null) return 'Rien à viser';
  return '';
}
/** La mission part : aller (selon la distance et la vitesse), combat, retour. */
export function lancerMission(m, ile, type, cible, ids) {
  const r = peutLancer(m, ile, type, cible, ids); if (r) return r;
  const us = ids.map(id => ile.armee.unites.find(u => u.id === id)), B = m.carte.iles[type === 'escorte' ? ile.id : cible], A = m.carte.iles[ile.id];
  const v = Math.min(...us.map(u => (sol(u) ? vitesse(ile, 'navire') : vitesse(ile, u.type)))), aller = type === 'escorte' ? 1 : Math.max(1, Math.ceil(Math.hypot(A.x - B.x, A.z - B.z) / v));
  const base = baseDe(ile), port = portDe(ile), de = (us.some(u => u.type === 'navire') ? port?.c : null) ?? base?.c ?? ile.quartiers[0].c;
  const mi = { id: 'm' + m.idc++, camp: ile.id, type, cible: type === 'escorte' ? ile.id : cible, unites: ids, de, vers: caseCible(m, ile, type, cible), phase: 'aller', t: 0, ecoule: 0, duree: { aller, combat: MISSIONS[type].combat, retour: aller } };
  for (const u of us) { u.ou = 'mission'; u.mission = mi.id; }
  m.missions.push(mi); if (us.some(u => u.type === 'navire')) m.annales.navales++;
  if (type !== 'escorte' && m.iles[cible].etatMajor) m.iles[cible].etatMajor.attaques[ile.id] = m.mois; // (la cible s'en souvient 15 mois : elle peut riposter)
  return '';
}
/** Rappeler une mission : elle rentre. */
export function rappeler(m, ile, id) { const mi = m.missions.find(x => x.id === id && x.camp === ile.id); if (!mi) return 'Mission inconnue'; if (mi.phase === 'retour') return 'Déjà sur le retour'; retour(mi); return ''; }
/** Le combat de ce mois a eu lieu : la mission rentre au mois suivant (on voit le combat). */
function replier(mi) { mi.repli = true; mi.tenu = false; mi.duree.combat = mi.ecoule + 1; }
function retour(mi) { if (mi.phase === 'retour') return; mi.phase = 'retour'; mi.ecoule = 0; mi.t = 0; mi.tenu = false; mi.duree.retour ||= 1; }

// ── Les combats ──────────────────────────────────────────────
/** Les unités qui défendent l'île chez elle : hors mission, ou en défense ou en escorte chez elle. */
function maison(m, ile) {
  const ici = new Set(m.missions.filter(x => x.camp === ile.id && (x.type === 'defense' || x.type === 'escorte')).map(x => x.id));
  return (ile.armee?.unites || []).filter(u => u.ou !== 'mission' || ici.has(u.mission));
}
/** Une case de mer près de c (pour les navires, les épaves, l'arrivée des menaces) ; loin : la plus éloignée à 8 cases au plus. */
function merPres(m, c, loin = false) {
  const C = m.carte.cases, vu = new Set([c]), file = [[c, 0]]; let best = null;
  for (let k = 0; k < file.length; k++) {
    const [x, d] = file[k];
    if (C[x].mer && x !== c) { if (!loin) return x; if (d <= 8) best = x; }
    if (d < 8) for (const n of C[x].v) if (!vu.has(n)) { vu.add(n); file.push([n, d + 1]); }
  }
  return best ?? c;
}
const ARMES = { infanterie: 'balles', vehicule: 'obus', aviation: 'bombes', navire: 'obus' };
/** Retire `pertes` éléments au hasard parmi les unités (préférées : `cibles` d'abord) ; rend les unités détruites. */
function pertes(A, us, n, cibles = []) {
  const morts = [];
  for (let k = 0; k < n; k++) {
    const vivants = us.filter(u => u.n > 0), pref = vivants.filter(u => cibles.includes(u.type)), l = pref.length && A() < 0.6 ? pref : vivants;
    if (!l.length) break;
    const u = l[Math.floor(A() * l.length)]; if (--u.n <= 0) morts.push(u);
  }
  return morts;
}
/** Un combat sur l'île def (case vers) : att (unités ou forces des menaces, de l'île ia ou null), défenseurs chez eux, base, défenses à portée.
 *  Rend { gagne, pertesAtt, pertesDef }. Les combats du mois (m.combats) gardent la case, les armes, les dégâts et les épaves. */
function combat(m, ctx, ia, att, def, vers, de, type) {
  const A = ctx.A, C = m.carte.cases, D = def.armee, ilA = ia == null ? null : m.iles[ia];
  const defs = maison(m, def), b = baseActive(def), types = [...new Set(att.map(u => (UNITES[u.modele] || MENACES[u.modele]).type))];
  let fA = att.reduce((s, u) => s + forceU(ilA, u), 0);
  let fD = defs.reduce((s, u) => s + forceU(def, u, 'def'), 0) + (b ? b.niveau * 6 : 0) + (b?.niveau >= 4 && def.techs.includes('defense_cotiere') && types.some(t => t === 'navire' || t === 'aviation') ? 25 : 0);
  const tirs = (D?.defenses || []).filter(d => types.includes(DEFENSES[d.type].contre) && dist(C[d.c], C[vers]) <= porteeDefense(def));
  for (const d of tirs) { fD += forceDefense(def, d) * att.filter(u => (UNITES[u.modele] || MENACES[u.modele]).type === DEFENSES[d.type].contre).length / att.length * 2; d.cible = vers; }
  fA *= 0.8 + 0.4 * A(); fD *= 0.8 + 0.4 * A();
  if (loi(def, 'service_militaire')) fD *= 1.1;
  const gagne = fA > fD * 1.05, tot = fA + fD || 1;
  const nA = att.reduce((s, u) => s + u.n, 0), nD = defs.reduce((s, u) => s + u.n, 0);
  const morts = pertes(A, att, Math.round(nA * fD / tot * 0.45 * (0.7 + 0.6 * A())) + tirs.length, tirs.map(d => DEFENSES[d.type].contre));
  const mortsD = pertes(A, defs, Math.round(nD * fA / tot * 0.35 * (0.7 + 0.6 * A())));
  if (D) { D.unites = D.unites.filter(u => u.n > 0); D.puissance = puissance(def); }
  if (ilA) { ilA.armee.unites = ilA.armee.unites.filter(u => u.n > 0); ilA.armee.puissance = puissance(ilA); }
  const navires = [...morts, ...mortsD].filter(u => (UNITES[u.modele] || MENACES[u.modele]).type === 'navire');
  const k = { cell: vers, intensite: clamp(Math.round(tot / 150 * 100) / 100, 0.2, 1), armes: [...new Set([...types, ...defs.map(u => u.type)].map(t => ARMES[t]).concat(types.includes('aviation') || tirs.length ? ['missiles'] : []))], de: [de ?? merPres(m, vers)].concat(defs.length && b ? [b.c] : []).concat(tirs.map(d => d.c)), degats: [], epaves: navires.map(() => merPres(m, vers)) };
  m.combats.push(k); m.annales.tirs = (m.annales.tirs || 0) + tirs.length;
  if (defs.length) { // (les défenseurs vont au combat : une mission de défense, pour l'image)
    const ids = defs.filter(u => u.n > 0 && u.ou !== 'mission').slice(0, 6);
    if (ids.length) { const mi = { id: 'm' + m.idc++, camp: def.id, type: 'defense', cible: def.id, unites: ids.map(u => u.id), de: b?.c ?? def.quartiers[0].c, vers, phase: 'combat', t: 0, ecoule: 0, duree: { aller: 0, combat: 1, retour: 1 } }; for (const u of ids) { u.ou = 'mission'; u.mission = mi.id; } m.missions.push(mi); }
  }
  return { gagne, k, tirs: tirs.length, pertes: morts.length + mortsD.length };
}
/** Un quartier touché : endommagé (réparable), rarement en ruine (moins avec la défense civile). */
function frapper(m, ctx, ile, c, k, texte) {
  const q = ile.quartiers.find(x => x.c === c); if (!q || q.etat === 'ruine') return;
  const civil = loi(ile, 'defense_civile') ? 0.5 : 1;
  if (q.type !== 'centre' && ctx.A() < 0.05 * civil && !TYPES[q.type].merveille) { q.etat = 'ruine'; delete q.degats; } else q.degats = Math.max(q.degats || 0, Math.round((2 + ctx.A() * 2) * civil) || 1);
  k.degats.push(c);
  ctx.N(`${texte} : ${TYPES[q.type].nom} ${q.etat === 'ruine' ? 'en ruine' : `endommagé (${q.degats} mois)`}`, 'mal', ile.id);
}
/** Le combat d'une mission qui arrive (ou qui tient sa position : blocus, escorte). */
function resoudre(m, ctx, mi) {
  const ia = m.iles[mi.camp], B = m.iles[mi.cible], us = mi.unites.map(id => ia.armee.unites.find(u => u.id === id)).filter(Boolean);
  if (!us.length || (mi.type === 'blocus' && !portDe(B)) || (mi.type === 'conquete' && !B.quartiers.some(q => q.c === mi.vers))) { replier(mi); return; } // (cible démolie : on rentre)
  if (mi.type === 'escorte') return; // (elle défend le port : voir maison)
  const r = combat(m, ctx, ia.id, us, B, mi.vers, mi.type === 'blocus' || mi.type === 'bombardement' ? merPres(m, mi.vers) : null, mi.type);
  mi.unites = mi.unites.filter(id => ia.armee.unites.some(u => u.id === id));
  const N = (t, g, i = -1) => ctx.N(t, g, i), nom = MISSIONS[mi.type].nom, gA = r.gagne ? 'bon' : 'mal';
  N(`${MISSIONS[mi.type].icone} ${nom} de ${ia.nom} sur ${B.nom} : ${r.gagne ? 'succès' : 'repoussé'}${r.tirs ? ` (${r.tirs} défense${r.tirs > 1 ? 's' : ''} ont tiré)` : ''}`, 'info');
  if (mi.camp === m.joueur) N(`${MISSIONS[mi.type].icone} ${nom} sur ${B.nom} : ${r.gagne ? 'succès' : 'échec, vos unités rentrent'}`, gA, m.joueur);
  if (mi.cible === m.joueur) N(`${MISSIONS[mi.type].icone} ${nom} de ${ia.nom} sur votre île : ${r.gagne ? 'ils ont percé vos défenses' : 'repoussé !'}`, r.gagne ? 'mal' : 'bon', m.joueur);
  ctx.modRel(ia.id, B.id, -5);
  if (!r.gagne) { if (mi.type === 'blocus') mi.tenu = false; (ia.evts ??= {}).defaite = 2; (B.evts ??= {}).victoire = 2; replier(mi); return; }
  (ia.evts ??= {}).victoire = 2;
  if (mi.type === 'raid') {
    const butin = Math.round(clamp(B.tresor * 0.08, 0, 4000)); B.tresor -= butin; ia.tresor += butin;
    frapper(m, ctx, B, mi.vers, r.k, `Raid de ${ia.nom}${butin ? ` (${butin.toLocaleString('fr-FR')} € pillés)` : ''}`);
  } else if (mi.type === 'bombardement') {
    frapper(m, ctx, B, mi.vers, r.k, `Bombardement de ${ia.nom}`);
    const autre = B.quartiers.find(q => q.c !== mi.vers && m.carte.cases[q.c].cote && q.etat === 'actif' && dist(m.carte.cases[q.c], m.carte.cases[mi.vers]) <= 2);
    if (autre && !r.tirs) frapper(m, ctx, B, autre.c, r.k, `Bombardement de ${ia.nom}`);
  } else if (mi.type === 'conquete') {
    const q = B.quartiers.find(x => x.c === mi.vers);
    if (q && q.type === 'centre') capituler(m, ctx, B, ia);
    else if (q) { q.occupe = { par: ia.id }; m.annales.conquetes++; N(`🚩 ${ia.nom} occupe ${TYPES[q.type].nom} de ${B.nom}`, 'mal', B.id); }
  } else if (mi.type === 'blocus') {
    if (!mi.tenu) {
      const k = (c) => cle(c.de, c.vers), coupes = m.contrats.filter(c => (c.de === B.id || c.vers === B.id) && !['elec', 'eau'].includes(c.res) && (k(c) !== cle(ia.id, B.id)));
      m.contrats = m.contrats.filter(c => !coupes.includes(c));
      N(`⚓ Blocus du port de ${B.nom} par ${ia.nom} : ses cargos et ses ferries sont arrêtés${coupes.length ? `, ${coupes.length} contrat${coupes.length > 1 ? 's' : ''} rompu${coupes.length > 1 ? 's' : ''}` : ''}`, 'mal', B.id);
      for (const c of coupes) ctx.calculer(m.iles[c.de === B.id ? c.vers : c.de]);
    }
    mi.tenu = true; return;
  }
  ctx.calculer(B); replier(mi);
}
/** L'île a capitulé : la guerre s'arrête, elle paie un tribut 4 ans ; ses quartiers occupés lui sont rendus. */
function capituler(m, ctx, B, A) {
  const g = guerresDe(m, B.id).find(x => ennemi(x, B.id) === A.id);
  B.vassal = { de: A.id, fin: m.mois + 48 }; m.annales.capitulations++;
  if (g) signerPaix(m, g, ctx, `${B.nom} capitule devant ${A.nom} : tribut de 15 % de ses impôts pendant 4 ans`);
  if (B.id === m.joueur) ctx.N(`🏳️ Vous capitulez devant ${A.nom} : tribut de 15 % de vos impôts pendant 4 ans`, 'mal', m.joueur);
  if (A.id === m.joueur) ctx.N(`🏳️ ${B.nom} capitule : elle vous verse un tribut de 15 % de ses impôts pendant 4 ans`, 'bon', m.joueur);
  B.evts.defaite = 3; A.evts.victoire = 3;
}

// ── Les menaces extérieures ──────────────────────────────────
/** La dureté de la difficulté (menaces, armement et déclarations de guerre des IA). */
const durete = (m) => ({ facile: 0.5, normal: 1, difficile: 1.5 })[m.difficulte] ?? 1;
function menaces(m, ctx) {
  const A = ctx.A, ans = m.mois / 12, f = durete(m);
  if (m.mois >= 12 && A() < 0.03 * f) {
    const cibles = m.iles.filter(i => portDe(i) || i.quartiers.some(q => m.carte.cases[q.c].cote)), ile = cibles[Math.floor(A() * cibles.length)];
    const envahir = ans >= 6 && A() < 0.25, n = envahir ? 2 + Math.floor(ans / 10) : 1 + Math.floor(ans / 12);
    const forces = Array.from({ length: Math.min(5, n) }, (_, k) => ({ id: 'p' + m.idc++, type: envahir && k % 2 ? 'aviation' : 'navire', modele: envahir ? (k % 2 ? 'envahisseur_avion' : 'envahisseur') : 'pirate', n: 2 + Math.floor(ans / 8) }));
    const vers = ile && (portDe(ile) || ile.quartiers.filter(q => m.carte.cases[q.c].cote).sort((a, b) => a.c - b.c)[0])?.c; // (aucune île côtière : pas de cible, mêmes tirages)
    if (ile && vers != null) {
      const mi = { id: 'm' + m.idc++, camp: -1, type: 'menace', cible: ile.id, unites: forces.map(x => x.id), forces, de: merPres(m, vers, true), vers, phase: 'aller', t: 0, ecoule: 0, duree: { aller: 2, combat: envahir ? 6 : 1, retour: 1 } };
      m.missions.push(mi); m.menaces.push({ id: mi.id, type: envahir ? 'envahisseurs' : 'pirates', ile: ile.id, mission: mi.id });
      ctx.N(`🏴‍☠️ ${envahir ? 'Une flotte d’envahisseurs' : 'Des pirates'} approche${envahir ? '' : 'nt'} de ${ile.nom} : arrivée dans 2 mois`, 'mal', ile.id);
      if (ile.id !== m.joueur && m.joueur != null) ctx.N(`🏴‍☠️ ${envahir ? 'Des envahisseurs' : 'Des pirates'} approchent de ${ile.nom}`, 'info', m.joueur);
    }
  }
}
function resoudreMenace(m, ctx, mi) {
  const B = m.iles[mi.cible], men = m.menaces.find(x => x.mission === mi.id), nom = men?.type === 'envahisseurs' ? 'Les envahisseurs' : 'Les pirates';
  const r = combat(m, ctx, null, mi.forces, B, mi.vers, mi.de, 'menace');
  mi.forces = mi.forces.filter(u => u.n > 0); mi.unites = mi.forces.map(u => u.id);
  if (!r.gagne || !mi.forces.length) {
    m.annales.repoussees++; for (const q of B.quartiers) if (q.occupe?.par === -1) delete q.occupe;
    ctx.N(`🛡️ ${nom} sont repoussés par ${B.nom}`, 'bon', B.id); (B.evts ??= {}).victoire = 2; replier(mi); if (men) men.fini = true; ctx.calculer(B); return;
  }
  const butin = Math.round(clamp(B.tresor * 0.06, 0, 3000)); B.tresor -= butin;
  if (men?.type === 'envahisseurs') {
    const q = B.quartiers.find(x => x.c === mi.vers);
    if (q && !q.occupe && q.type !== 'centre') { q.occupe = { par: -1 }; ctx.N(`🏴 Les envahisseurs occupent ${TYPES[q.type].nom} de ${B.nom}`, 'mal', B.id); }
    else frapper(m, ctx, B, mi.vers, r.k, 'Les envahisseurs pillent la côte');
  } else {
    const c = m.contrats.find(x => (x.de === B.id || x.vers === B.id) && !['elec', 'eau'].includes(x.res));
    if (c) m.contrats = m.contrats.filter(x => x !== c);
    frapper(m, ctx, B, mi.vers, r.k, `Pirates : ${butin.toLocaleString('fr-FR')} € volés${c ? ', un cargo coulé' : ''}`);
    replier(mi); if (men) men.fini = true;
  }
  ctx.calculer(B);
}

// ── L'état-major des îles IA (spécification des IA, § 9) ─────
//  Chaque mois : les 7 stratégies sont notées (valeur de la cible × gène, ±hasard, +30 % à une campagne en cours), puis choisies
//  (mode « une » : la meilleure offensive + défense et escorte ; « plusieurs » : 4 au plus, jamais deux sur la même île) ;
//  les unités libres sont affectées, chaque campagne passe rassembler → marcher → exécuter en jouant une mission existante.
//  ile.etatMajor (sauvegardé) : { mode, campagnes: [{ id, type, cible, mission, force, score, debut, depuis, phase, unites, depart, mi, note }],
//  attaques: { île: mois de sa dernière attaque }, repos: { 'type|cible': mois d'abandon }, besoin: ce qu'il faut pour recruter }.
const SOL = ['infanterie', 'vehicule'];
/** Les 7 stratégies : nom, mission jouée, note du gène (G : gènes effectifs), offensive. */
export const STRATEGIES = {
  defense: { nom: 'Défense', mission: 'defense', gene: (G) => (0.5 + G.prudence) * 2 },
  contre_attaque: { nom: 'Contre-attaque', mission: 'raid', gene: (G) => (G.agressivite + G.prudence) / 2 + 0.2, offensive: true },
  escorte: { nom: 'Escorte', mission: 'escorte', gene: (G) => 0.3 + 0.7 * G.expansion },
  assaut: { nom: 'Assaut', mission: 'conquete', gene: (G) => G.agressivite, offensive: true },
  siege: { nom: 'Siège', mission: 'blocus', gene: (G) => (G.agressivite + G.prudence) / 2, offensive: true },
  raid: { nom: 'Raid', mission: 'raid', gene: (G) => G.agressivite * (1 - G.economie / 2), offensive: true },
  diversion: { nom: 'Diversion', mission: 'raid', gene: (G) => G.agressivite * 0.6, offensive: true },
};
/** L'île peut déclarer des guerres : sa priorité « militaire » est dans ses 2 premières et > 0,7. */
export function guerriere(m, ile) {
  const P = priorites(m, ile);
  return P.militaire > 0.7 && Object.values(P).filter(x => x > P.militaire).length < 2;
}
/** Le mode de l'état-major : plusieurs fronts pour un Conquérant, une campagne offensive à la fois sinon. */
export const modeDe = (m, ile) => (dirigeantDe(m, ile).cle === 'conquerant' ? 'plusieurs' : 'une');
const deteste = (m, ile, autre) => (St.agenda?.(m, ile, autre) ?? 0) < 0;
const forceDe = (ile, us) => us.reduce((s, u) => s + forceU(ile, u), 0);
const forceMission = (m, mi) => (mi.camp < 0 ? forceDe(null, mi.forces) : forceDe(m.iles[mi.camp], m.iles[mi.camp].armee.unites.filter(u => mi.unites.includes(u.id))));
/** La défense estimée de B contre ces types d'unités : troupes chez elle, base, défenses (la moitié à portée). */
function defIle(m, B, types) {
  const b = baseActive(B), d = B.armee.defenses.filter(x => types.includes(DEFENSES[x.type].contre));
  return maison(m, B).reduce((s, u) => s + forceU(B, u, 'def'), 0) + (b ? b.niveau * 6 : 0) + d.reduce((s, x) => s + forceDefense(B, x), 0) / Math.max(1, types.length);
}
/** Les chances de gagner au contact (Monte-Carlo, idée du MCTS de web_ia) : 12 tirages du combat avec ses aléas. */
function chances(ctx, m, ile, us, B) {
  const fA = forceDe(ile, us), fD = defIle(m, B, [...new Set(us.map(u => u.type))]); let n = 0;
  for (let k = 0; k < 12; k++) if (fA * (0.8 + 0.4 * ctx.A()) > fD * (0.8 + 0.4 * ctx.A()) * 1.05) n++;
  return n / 12;
}
/** La valeur d'une île cible : sa taille, l'agenda (détestée), sa faiblesse. */
const valeur = (m, ile, B) => 0.5 + B.pop / Math.max(1, ...m.iles.map(i => i.pop)) + (deteste(m, ile, B) ? 0.3 : 0) + (B.armee.puissance < ile.armee.puissance ? 0.2 : 0);

/** Les campagnes possibles ce mois-ci, notées. */
function candidats(m, ile) {
  const em = ile.etatMajor, G = genes(m, ile), moi = ile.id, l = [];
  const ajoute = (type, cible, force, v = 1, mission = STRATEGIES[type].mission) => {
    if (em.repos[type + '|' + cible] > m.mois - 6) return; // (abandonnée il y a peu)
    const enCours = em.campagnes.some(c => c.type === type && c.cible === cible);
    l.push({ type, cible, mission, force: Math.round(force), score: bruit(m, STRATEGIES[type].gene(G) * v) * (enCours ? 1.3 : 1) });
  };
  const hostiles = m.missions.filter(mi => mi.cible === moi && mi.camp !== moi && mi.type !== 'escorte' && mi.type !== 'defense' && mi.phase !== 'retour' && !mi.repli);
  const danger = hostiles.reduce((s, mi) => s + forceMission(m, mi), 0), guerres = guerresDe(m, moi).map(g => ennemi(g, moi));
  if (danger > 2) ajoute('defense', moi, danger * 1.1);
  if (portDe(ile) && ile.techs.includes('marine') && (hostiles.some(mi => mi.camp < 0) || bloque(m, moi) || (m.ferries.some(k => k.split('|').includes(String(moi))) && guerres.some(e => m.iles[e].armee.unites.some(u => u.type === 'navire'))))) ajoute('escorte', moi, 10);
  // les offensives : contre toute île en guerre (île guerrière), sinon seulement contre celles qui nous ont attaqués depuis 15 mois
  const libre = guerriere(m, ile), cibles = guerres.filter(e => libre || m.mois - (em.attaques[e] ?? -99) <= 15);
  for (const e of new Set(hostiles.filter(mi => cibles.includes(mi.camp)).map(mi => mi.camp))) {
    const us = unitesPour(ile, 'raid'), raid = us.some(u => u.type === 'aviation') || (us.some(sol) && us.some(u => u.modele === 'transport'));
    const f = hostiles.filter(mi => mi.camp === e).reduce((s, mi) => s + forceMission(m, mi), 0);
    ajoute('contre_attaque', e, Math.max(f * 1.3, 8 + defIle(m, m.iles[e], ['infanterie', 'aviation'])), valeur(m, ile, m.iles[e]), raid ? 'raid' : 'bombardement');
  }
  const assaut = em.mode === 'plusieurs' && em.campagnes.find(c => c.type === 'assaut');
  for (const e of cibles) {
    const E = m.iles[e], v = valeur(m, ile, E), dA = defIle(m, E, SOL) * 1.4;
    if (ile.armee.puissance > E.armee.puissance * 1.3 && forceDe(ile, ile.armee.unites.filter(u => sol(u) || u.type === 'aviation')) >= dA * 0.5) ajoute('assaut', e, Math.max(10, dA), v);
    else if (portDe(E) && ile.techs.includes('marine')) ajoute('siege', e, defIle(m, E, ['navire']) * 1.1, v); // (trop forte pour un assaut : le blocus, relancé)
    ajoute('raid', e, 8 + defIle(m, E, ['infanterie', 'aviation']), v);
    if (assaut && assaut.cible !== e) ajoute('diversion', e, 10, v * ((m.alliances || []).includes(cle(e, assaut.cible)) || E.vassal?.de === assaut.cible ? 1.3 : 1));
  }
  return l;
}
/** Le choix : mode « une » = la meilleure offensive (+ défense et escorte) ; « plusieurs » = 4 au plus, une par île. */
function selection(m, ile, l) {
  l.sort((a, b) => b.score - a.score);
  if (ile.etatMajor.mode === 'une') { const off = l.find(c => STRATEGIES[c.type].offensive); return l.filter(c => !STRATEGIES[c.type].offensive || c === off); }
  const pris = [];
  for (const c of l) if (pris.length < 4 && !pris.some(x => x.cible === c.cible)) pris.push(c);
  return pris;
}
/** Les unités libres pour la mission, les plus proches (à la maison) et les plus fortes d'abord, jusqu'à la force voulue ;
 *  l'infanterie et les véhicules ne traversent qu'avec assez de places en navire de transport. */
function affecter(ile, type, libres, force) {
  const tr = libres.filter(u => u.modele === 'transport'), pris = []; let f = 0, cap = 0, nsol = 0;
  const l = libres.filter(u => u.modele !== 'transport' && (type === 'defense' || accepte(type, u))).sort((a, b) => (type === 'conquete' ? sol(b) - sol(a) : 0) || forceU(ile, b) - forceU(ile, a));
  for (const u of l) {
    if (f >= force) break;
    if (sol(u) && type !== 'defense') {
      while (cap <= nsol && tr.length) { const t = tr.shift(); pris.push(t); cap += UNITES.transport.capacite * Math.ceil(t.n / 2); }
      if (cap <= nsol) continue; nsol++;
    }
    pris.push(u); f += forceU(ile, u);
  }
  return { pris, f };
}
/** La prochaine technologie à chercher pour obtenir id (ses prérequis d'abord). */
const prochaineTech = (ile, id) => (TECHS.find(t => t.id === id)?.requiert || []).filter(r => !ile.techs.includes(r)).map(r => prochaineTech(ile, r))[0] || id;
/** Ce qui manque pour recruter ce modèle (plan à rebours, idée du GOAP de web_ia) : 'base', 'niveau', une technologie, 'port', ou ''. */
function etape(m, ile, k) {
  const U = UNITES[k], b = baseDe(ile), N = b && TYPES.militaire.niveaux[b.niveau];
  if (!b) return 'base';
  if (U.tech && !ile.techs.includes(U.tech)) return prochaineTech(ile, U.tech);
  if (b.niveau < U.niveau || ile.armee.unites.length >= maxUnites(ile)) return N?.tech && !ile.techs.includes(N.tech) ? prochaineTech(ile, N.tech) : N ? 'niveau' : '';
  return U.port && !portDe(ile) ? 'port' : '';
}
const libelle = (b) => ({ base: 'une base militaire', niveau: 'améliorer la base', port: 'un port' })[b] || `rechercher « ${TECHS.find(t => t.id === b)?.nom} »`;
/** Recrute une unité pour la mission (un transport d'abord s'il manque des places) ; sinon note ce qui manque (em.besoin, lu par voeuxIA et techIA). */
function recruterPour(m, ctx, ile, mission, reserveMil) {
  const em = ile.etatMajor, U = ile.armee.unites, cap = U.filter(u => u.modele === 'transport').reduce((s, u) => s + UNITES.transport.capacite * Math.ceil(u.n / 2), 0);
  const veut = Object.keys(UNITES).filter(k => k !== 'transport' && (mission === 'defense' || accepte(mission, { type: UNITES[k].type, modele: k }))).sort((a, b) => UNITES[b].force - UNITES[a].force);
  if ((mission === 'conquete' || mission === 'raid') && cap <= U.filter(sol).length) veut.unshift('transport');
  for (const k of veut) {
    const cout = coutUnite(ile, k);
    if (peutRecruter(m, ile, k) || ile.tresor - cout < reserveMil * 0.7 || !peutDepenser(m, ile, cout, -UNITES[k].entretien)) continue;
    recruter(m, ile, k); ctx.calculer(ile); em.besoin = null; return k;
  }
  const e = [...veut].sort((a, b) => (b === 'transport') - (a === 'transport') || UNITES[a].niveau - UNITES[b].niveau || UNITES[a].cout - UNITES[b].cout).map(k => etape(m, ile, k));
  const besoin = e.includes('') ? null : e[0] || null;
  if (besoin && besoin !== em.besoin) penser(m, ile, 'etat-major', `Pour recruter, il nous faut ${libelle(besoin)}`);
  em.besoin = besoin; return null;
}
/** Une trace par changement d'état de la campagne (pas à chaque mois). */
const noter = (m, ile, c, etat, texte, refus = false) => { if (c.note !== etat) { c.note = etat; penser(m, ile, 'etat-major', texte, refus); } };

/** Le mois de l'état-major d'une île IA : campagnes, recrutement, défenses, lois, déclarations de guerre. */
function etatMajor(m, ctx, ile) {
  const em = ile.etatMajor, G = genes(m, ile), ag = G.agressivite;
  em.mode = modeDe(m, ile);
  const reserveMil = 12000 + 6000 * (1 - ag), nomC = (c) => (c.cible === ile.id ? 'chez nous' : `contre ${m.iles[c.cible].nom}`);
  // l'abandon : sous 40 % de la force de départ après 3 mois, ou 12 mois sans réunir ses forces ; les unités rentrent en réserve
  for (const c of em.campagnes) {
    const f = forceDe(ile, ile.armee.unites.filter(u => c.unites.includes(u.id)));
    if (c.type === 'defense' || !((c.depart && f < 0.4 * c.depart && m.mois - c.debut >= 3) || (c.phase === 'rassembler' && m.mois - c.depuis >= 12))) continue;
    const mi = m.missions.find(x => x.id === c.mi); if (mi) retour(mi);
    c.abandon = true; em.repos[c.type + '|' + c.cible] = m.mois; m.annales.abandons++;
    penser(m, ile, 'etat-major', `Abandon : ${STRATEGIES[c.type].nom.toLowerCase()} ${nomC(c)} (force ${Math.round(f)} sur ${Math.round(c.depart || c.force)}), les unités rentrent en réserve`, true);
  }
  // le choix des campagnes
  const avant = em.campagnes.filter(c => !c.abandon);
  em.campagnes = selection(m, ile, candidats(m, ile)).map(c => {
    const k = avant.find(x => x.type === c.type && x.cible === c.cible);
    if (k) return Object.assign(k, { force: c.force, score: c.score });
    m.annales.campagnes[c.type] = (m.annales.campagnes[c.type] || 0) + 1;
    penser(m, ile, 'etat-major', `Nouvelle campagne : ${STRATEGIES[c.type].nom.toLowerCase()} ${nomC(c)} (force voulue ${c.force}, mode « ${em.mode} »)`);
    return { id: 'c' + m.idc++, type: c.type, cible: c.cible, mission: c.mission, force: c.force, score: c.score, debut: m.mois, depuis: m.mois, phase: 'rassembler', unites: [], depart: 0, mi: null };
  });
  // chaque campagne, de la plus forte à la plus faible : affectation, recrutement, phases
  const occupe = new Set(); let recrute = false;
  for (const c of [...em.campagnes]) {
    const S = STRATEGIES[c.type], mi = c.mi && m.missions.find(x => x.id === c.mi);
    if (mi) { for (const id of mi.unites) occupe.add(id); if (c.phase === 'marcher' && mi.phase === 'combat') c.phase = 'executer'; continue; }
    if (c.mi) { // la mission est rentrée : le siège, l'assaut et l'escorte reprennent, les autres sont finies
      c.mi = null;
      if (!['siege', 'assaut', 'escorte'].includes(c.type)) { em.campagnes = em.campagnes.filter(x => x !== c); penser(m, ile, 'etat-major', `${S.nom} ${nomC(c)} : terminé`); continue; }
      c.phase = 'rassembler'; c.depuis = m.mois;
    }
    const { pris, f: fa } = affecter(ile, c.mission, ile.armee.unites.filter(u => u.ou !== 'mission' && !occupe.has(u.id)), c.force);
    c.unites = pris.map(u => u.id); for (const u of pris) occupe.add(u.id);
    if (fa < 0.6 * c.force && !recrute) recrute = !!recruterPour(m, ctx, ile, c.mission, reserveMil);
    if (c.type === 'defense') { c.phase = 'executer'; noter(m, ile, c, 'tenir', `Défense : ${pris.length} unité${pris.length > 1 ? 's' : ''} tiennent l’île (danger ${c.force})`); continue; }
    if (fa < 0.7 * c.force || !pris.length) { noter(m, ile, c, 'rassembler', `${S.nom} ${nomC(c)} : on rassemble (force ${Math.round(fa)} sur ${c.force})`, true); continue; }
    if (S.offensive && c.type !== 'diversion') { const p = chances(ctx, m, ile, pris, m.iles[c.cible]); if (p < 0.55 - 0.35 * ag) { noter(m, ile, c, 'risque', `${S.nom} ${nomC(c)} : trop risqué (${Math.round(p * 100)} % de chances), on attend des renforts`, true); if (!recrute) recrute = !!recruterPour(m, ctx, ile, c.mission, reserveMil); continue; } }
    const r = lancerMission(m, ile, c.mission, c.cible, c.unites);
    if (r) { noter(m, ile, c, 'refus', `${S.nom} ${nomC(c)} : ${r}`, true); if (!recrute) recrute = !!recruterPour(m, ctx, ile, c.mission, reserveMil); continue; }
    c.mi = m.missions.at(-1).id; c.phase = 'marcher'; c.depart ||= fa;
    noter(m, ile, c, 'marcher' + c.mi, `${S.nom} ${nomC(c)} : ${pris.length} unité${pris.length > 1 ? 's' : ''} en route (${MISSIONS[c.mission].nom.toLowerCase()}, force ${Math.round(fa)})`);
  }
  const b = baseActive(ile), guerres = guerresDe(m, ile.id), menace = m.missions.some(x => x.camp === -1 && x.cible === ile.id);
  em.epargne = null; if (!b) return;
  if (guerriere(m, ile) && ag >= 0.6 && !em.campagnes.length && !ile.armee.unites.some(u => u.type === 'aviation' || combatNaval(u) || u.modele === 'transport')) { // (sans quoi elle ne pourra jamais déclarer de guerre : techIA et voeuxIA lisent ce besoin)
    const k = !etape(m, ile, 'chasseur') ? 'chasseur' : ile.armee.unites.some(sol) ? 'transport' : 'fregate'; em.besoin = etape(m, ile, k) || null;
    em.epargne = em.besoin || peutRecruter(m, ile, k) ? null : { cout: coutUnite(ile, k) }; // (il ne manque que l'argent : le Bâtisseur épargne pour elle)
    if (em.epargne && peutDepenser(m, ile, em.epargne.cout, -UNITES[k].entretien)) { recruter(m, ile, k); ctx.calculer(ile); recrute = true; em.epargne = null; } // (avant la réserve, qui se remplirait de fantassins)
  }
  // les lois : en guerre, budget de défense ; très pacifique, la loi « Pacifisme » une fois installée
  if (ag < 0.15 && !guerres.length && !guerriere(m, ile) && !loi(ile, 'pacifisme') && m.mois > 48 && ile.lois.length < 3 && !ile.mandat?.bloque && ctx.A() < 0.02) ile.lois.push('pacifisme');
  if (guerres.length && !loi(ile, 'budget_defense') && ile.tresor > 25000 && ile.lois.length < 3 && !ile.mandat?.bloque) ile.lois.push('budget_defense');
  // la réserve : une puissance voulue (population, agressivité ; plus en guerre ou menacée), qui garde l'île
  const voulue = ile.pop / 500 * (0.4 + ag) * (guerres.length || menace ? 1.6 : 1);
  if (!recrute && ile.armee.puissance < voulue && ile.tresor > reserveMil && ctx.A() < 0.5) {
    const nb = (t) => ile.armee.unites.filter(u => u.type === t).length, n = ile.armee.unites.length || 1;
    for (const t of Object.keys(MIX).sort((x, y) => (nb(x) / n - MIX[x]) - (nb(y) / n - MIX[y]))) {
      const choix = Object.keys(UNITES).filter(k => UNITES[k].type === t && !peutRecruter(m, ile, k) && ile.tresor - coutUnite(ile, k) > reserveMil * 0.7);
      if (t === 'navire' && choix.includes('transport') && nb('navire') && !ile.armee.unites.some(u => u.modele === 'transport')) { recruter(m, ile, 'transport'); break; }
      const k = choix.filter(x => x !== 'transport').sort((x, y) => UNITES[y].force - UNITES[x].force)[0];
      if (k) { recruter(m, ile, k); ctx.calculer(ile); break; }
    }
  }
  // les défenses : une par niveau de base, contre l'arme la plus courante des ennemis (ou à tour de rôle)
  if (ile.armee.defenses.length < b.niveau && ile.tresor > reserveMil + 6000 && ctx.A() < 0.15 + 0.15 * G.prudence) {
    const adv = guerres.flatMap(g => m.iles[ennemi(g, ile.id)].armee.unites.map(u => u.type)), freq = (t) => adv.filter(x => x === t).length;
    const types = Object.keys(DEFENSES).filter(t => !DEFENSES[t].tech || ile.techs.includes(DEFENSES[t].tech)).sort((x, y) => freq(DEFENSES[y].contre) - freq(DEFENSES[x].contre) || ile.armee.defenses.filter(d => d.type === x).length - ile.armee.defenses.filter(d => d.type === y).length);
    for (const t of types) { const c = ctx.caseDefense(ile, t); if (c != null && !poserDefense(m, ile, t, c, ctx.libre)) break; }
  } else if (ile.tresor > reserveMil + 20000 && ctx.A() < 0.1) { const d = ile.armee.defenses.find(x => x.niveau < 3); if (d) ameliorerDefense(m, ile, d.c); }
  // la guerre : seule une île guerrière la déclare, si elle peut frapper au-delà de la mer (aviation, navires de combat, ou troupes et transport),
  // d'abord aux îles qu'elle déteste, sinon à la relation la plus basse (négative), plus faibles qu'elle
  const U = ile.armee.unites, declarees = guerres.filter(g => g.a === ile.id).length, frappe = U.some(u => u.type === 'aviation' || combatNaval(u)) || (U.some(sol) && U.some(u => u.modele === 'transport'));
  if (guerriere(m, ile) && ag >= 0.6 && frappe && declarees < (em.mode === 'plusieurs' ? 2 : 1) && m.mois >= 36 && !ile.vassal && ctx.A() < 0.08 * ag * durete(m)) {
    const rel = (i) => ctx.relation(ile.id, i.id) - (i.id === m.joueur ? 40 * durete(m) : 0); // (le joueur, rival naturel : visé d'autant plus que la partie est difficile)
    const cible = m.iles.filter(i => i !== ile && !peutDeclarer(m, ile.id, i.id) && i.armee.puissance * 1.2 < ile.armee.puissance && (deteste(m, ile, i) || ctx.relation(ile.id, i.id) < 0))
      .sort((x, y) => deteste(m, ile, y) - deteste(m, ile, x) || rel(x) - rel(y))[0];
    if (cible && !declarerGuerre(m, ile.id, cible.id, ctx)) penser(m, ile, 'etat-major', `Guerre déclarée à ${cible.nom}${deteste(m, ile, cible) ? ', que nous détestons' : ''}`);
  }
}

/** Ce que l'IA veut bâtir pour son armée (vœux du Bâtisseur, fonction pure) : la base, puis ses niveaux, selon sa priorité « militaire »,
 *  sa prudence et le besoin de l'état-major. */
export function voeuxIA(m, ile) {
  const G = genes(m, ile), b = baseDe(ile), besoin = ile.etatMajor?.besoin;
  const envie = clamp(priorites(m, ile).militaire - 0.1 + 0.3 * G.prudence + (besoin === 'base' || besoin === 'niveau' || guerresDe(m, ile.id).length ? 0.3 : 0), 0, 1);
  if (!b) return ile.pop > 5000 - 2500 * envie && ile.tresor > TYPES.militaire.cout + 9000 - 8000 * envie * durete(m) && m.mois >= 36 - 24 * envie ? ['militaire'] : [];
  const veut = besoin === 'port' ? 'port' : TECHS.some(t => t.id === besoin) ? 'campus' : null; // (un port pour les navires, un campus pour chercher : le Bâtisseur épargne au besoin)
  if (veut && !ile.quartiers.some(q => q.type === veut)) return [veut];
  const T = TYPES.militaire.niveaux[b.niveau];
  if (b.etat === 'actif' && T && (!T.tech || ile.techs.includes(T.tech)) && ile.tresor > TYPES.militaire.cout * 0.6 * b.niveau + 10000 + 8000 * (1 - envie)) return [['ameliorer', b.c]];
  const c = ile.quartiers.find(q => q.type === 'camp'), plein = maxUnites(ile) && ile.armee.unites.length >= maxUnites(ile); // (plus de place : le camp, puis ses niveaux)
  return !plein || ile.tresor < TYPES.camp.cout * (c ? 0.6 * c.niveau : 1) + 10000 + 8000 * (1 - envie) ? [] : !c ? ['camp'] : c.etat === 'actif' && c.niveau < 3 ? [['ameliorer', c.c]] : [];
}
const DEFENSIVES = ['artillerie', 'radar', 'defense_cotiere', 'blindage', 'camouflage'];
/** La technologie militaire que l'IA cherche, ou null (pour choixTechIA) : d'autant plus souvent que sa priorité « militaire » est haute ;
 *  d'abord ce qui manque à l'état-major pour recruter, sinon une des moins chères (les défensives d'abord pour une île prudente). */
export function techIA(m, ile, dispo, A) {
  const mil = dispo.filter(t => t.militaire); if (!mil.length) return null;
  const P = priorites(m, ile), voulue = mil.find(t => t.id === ile.etatMajor?.besoin), prudente = genes(m, ile).prudence >= 0.7;
  if (A() > 0.1 + 0.6 * P.militaire / Math.max(...Object.values(P)) + (voulue || guerresDe(m, ile.id).length ? 0.2 : 0)) return null;
  if (voulue) return voulue.id;
  const cout = (t) => t.cout * (prudente && DEFENSIVES.includes(t.id) ? 0.5 : 1);
  return mil.sort((a, b) => cout(a) - cout(b))[Math.floor(A() * Math.min(2, mil.length))].id;
}
const MIX = { infanterie: 0.3, vehicule: 0.2, aviation: 0.2, navire: 0.3 };
/** Les guerres de l'IA : opinion, opposition, propositions de paix, fin d'épuisement. */
function moisGuerres(m, ctx) {
  for (const g of m.guerres.filter(x => x.paix == null)) {
    const duree = m.mois - g.debut;
    for (const id of [g.a, g.b]) {
      const ile = m.iles[id]; ile.evts.guerre = 2; ctx.modRel(g.a, g.b, Math.min(0, -50 - ctx.relation(g.a, g.b))); // (la guerre : relations au plus −50)
      if (duree > 0 && duree % 12 === 0) { ile.evts.opposition = 3; ctx.N(`📣 L’opposition de ${ile.nom} dénonce ${duree / 12} an${duree >= 24 ? 's' : ''} de guerre : opinion −4 pendant 3 mois`, 'mal', id); }
    }
    const [A, B] = [m.iles[g.a], m.iles[g.b]];
    if (A.ia && B.ia) {
      const las = (I, J) => I.opinion < 38 || I.armee.puissance < J.armee.puissance * 0.6;
      if (duree >= MAX_GUERRE || (duree >= 9 && (las(A, B) || las(B, A)) && ctx.A() < 0.15)) signerPaix(m, g, ctx, duree >= MAX_GUERRE ? `Épuisées, ${A.nom} et ${B.nom} signent la paix` : undefined);
    } else {
      const ia = A.ia ? A : B, j = A.ia ? B : A;
      if (!g.offre && duree >= 6 && (ia.opinion < 40 || ia.armee.puissance < j.armee.puissance * 0.7 || genes(m, ia).agressivite < 0.5 || duree >= 24) && ctx.A() < 0.2) { g.offre = ia.id; ctx.N(`🕊️ ${ia.nom} vous propose la paix (onglet ⚔️ Armée)`, 'info', j.id); }
    }
  }
  m.guerres = m.guerres.filter(g => g.paix == null || m.mois - g.paix < TREVE);
}

// ── Le mois ──────────────────────────────────────────────────
/** Le mois militaire (après le mois des îles et de leurs IA). ctx : { A, N, modRel, relation, calculer, libre, caseDefense }. */
export function mois(m, ctx) {
  m.combats = []; for (const ile of m.iles) for (const d of ile.armee.defenses) d.cible = null;
  // les missions avancent : aller → combat → retour → rentrées
  for (const mi of [...m.missions]) {
    mi.ecoule++;
    if (mi.ecoule >= (mi.duree[mi.phase] || 0)) {
      if (mi.phase === 'aller') { mi.phase = 'combat'; mi.ecoule = 0; }
      else if (mi.phase === 'combat') { retour(mi); }
      else { finir(m, mi); continue; }
    }
    mi.t = Math.round(mi.ecoule / (mi.duree[mi.phase] || 1) * 100) / 100;
    if (mi.phase === 'combat' && mi.type !== 'defense' && !mi.repli) (mi.camp < 0 ? resoudreMenace : resoudre)(m, ctx, mi);
  }
  for (const mi of [...m.missions]) if (mi.camp >= 0) { mi.unites = mi.unites.filter(id => m.iles[mi.camp].armee.unites.some(u => u.id === id)); if (!mi.unites.length) finir(m, mi); } // (unités perdues en route)
  m.menaces = m.menaces.filter(x => !x.fini && m.missions.some(mi => mi.id === x.mission));
  menaces(m, ctx);
  for (const ile of m.iles) if (ile.ia) etatMajor(m, ctx, ile);
  moisGuerres(m, ctx);
  // la puissance, la base, les tributs (vassal, quartiers occupés), la dissuasion
  for (const ile of m.iles) {
    const b = baseDe(ile), F = ile.finances || (ile.finances = {}); ile.armee.base = b ? { c: b.c, niveau: b.niveau } : null; ile.armee.puissance = puissance(ile);
    let tribut = 0; const payer = (x, id) => { if (x <= 0) return; tribut += x; m.iles[id].tresor += x; m.iles[id].finances.tribut = (m.iles[id].finances.tribut || 0) + x; };
    if (ile.vassal) { if (ile.vassal.fin <= m.mois) { ctx.N(`${ile.nom} a fini de payer son tribut à ${m.iles[ile.vassal.de].nom}`, 'info', ile.id); delete ile.vassal; } else payer(Math.round(0.15 * Math.max(0, F.impots || 0)), ile.vassal.de); }
    for (const q of ile.quartiers) if (q.occupe && q.occupe.par >= 0) payer(100 * q.niveau, q.occupe.par);
    if (tribut) { ile.tresor -= tribut; F.tribut = (F.tribut || 0) - tribut; }
    if (loi(ile, 'pacifisme')) for (const i of m.iles) if (i !== ile) ctx.modRel(ile.id, i.id, 0.3);
  }
  // (la course aux armements : deux îles armées et agressives se méfient l'une de l'autre)
  for (const a of m.iles) for (const b of m.iles) { if (a.id >= b.id || a.armee.puissance <= 40 || b.armee.puissance <= 40) continue; const ag = (genes(m, a).agressivite + genes(m, b).agressivite) / 2; if (ag > 0.45) ctx.modRel(a.id, b.id, -0.4 * ag); }
  m.defile = m.mois % 12 === 6 || m.iles.some(i => i.evts?.victoire === 2);
}
function finir(m, mi) {
  m.missions = m.missions.filter(x => x !== mi);
  if (mi.camp < 0) { for (const q of m.iles[mi.cible].quartiers) if (q.occupe?.par === -1) delete q.occupe; return; } // (les envahisseurs repartent)
  for (const u of m.iles[mi.camp].armee.unites) if (u.mission === mi.id) { u.ou = u.type === 'navire' ? 'port' : 'base'; u.mission = null; }
}
/** Un quartier occupé produit et loge moins (valeurs de simulation.js). */
export function occupe(v) { for (const r in v.prod) v.prod[r] *= 0.5; v.emplois *= 0.6; v.logement *= 0.8; v.attrait *= 0.3; }
/** La dissuasion : une île bien plus puissante obtient de meilleurs prix (0 à 0,1) de l'île ia (prixIA de simulation.js). */
export const dissuasion = (m, ia, autre) => (m.militaire && ia.armee && autre.armee ? clamp((autre.armee.puissance - ia.armee.puissance) / Math.max(50, ia.armee.puissance) * 0.05, 0, 0.1) : 0);

// ── La vue du rendu (contrat) ────────────────────────────────
/** couleurs : tableau (ou fonction) île → couleur 0xRRGGBB. */
export function vueMilitaire(m, couleurs) {
  if (!m?.militaire) return {};
  const coul = (id) => (id < 0 ? 0x2b2b2b : typeof couleurs === 'function' ? couleurs(id) : couleurs?.[id] ?? 0x888888), C = m.carte.cases;
  const vue = { bases: [], ports: [], unites: [], missions: [], combats: [], degats: [], epaves: [], defile: !!m.defile, defenses: [] };
  for (const ile of m.iles) {
    const b = baseActive(ile), A = ile.armee;
    if (b) {
      const cotes = b.niveau >= 4 ? m.carte.iles[ile.id].cases.filter(c => C[c].cote && C[c].sol).sort((x, y) => dist(C[x], C[b.c]) - dist(C[y], C[b.c]) || x - y).slice(0, 4) : [];
      vue.bases.push({ ile: ile.id, cell: b.c, niveau: b.niveau, couleur: coul(ile.id), cotes });
      const p = portDe(ile); if (p) vue.ports.push({ ile: ile.id, cell: p.c, couleur: coul(ile.id) });
    }
    for (const u of A.unites) vue.unites.push({ id: u.id, ile: ile.id, type: u.type, modele: u.modele, n: Math.min(6, u.n), ameliorations: ameliorations(ile, u.type), couleur: coul(ile.id), ou: u.ou });
    for (const d of A.defenses) vue.defenses.push({ id: d.id, ile: ile.id, cell: d.c, type: d.type, niveau: d.niveau, portee: porteeDefense(ile), robot: robotDef(ile, d), ameliorations: amelDef(ile, d), couleur: coul(ile.id), cible: d.cible ?? null });
  }
  for (const mi of m.missions) {
    if (mi.camp < 0) for (const u of mi.forces) vue.unites.push({ id: u.id, ile: -1, type: MENACES[u.modele].type, modele: u.modele, n: Math.min(6, u.n), ameliorations: [], couleur: coul(-1), ou: 'mission' });
    vue.missions.push({ id: mi.id, camp: mi.camp, couleur: coul(mi.camp), unites: [...mi.unites], type: mi.type, de: mi.de, vers: mi.vers, phase: mi.phase, t: mi.t });
  }
  for (const k of m.combats) { vue.combats.push({ cell: k.cell, intensite: k.intensite, armes: k.armes, de: k.de }); vue.degats.push(...k.degats); vue.epaves.push(...k.epaves); }
  return vue;
}

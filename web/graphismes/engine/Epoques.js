// ─────────────────────────────────────────────────────────────
//  Époques passées (Gaule, Rome, 1700, 1750, 1789, 1816) : leurs bâtiments, armées, agents et défenses, tous dessinés pour ce moteur
//  (Empire.js), inscrits au catalogue ; et le peuplement d'une capitale d'époque.
// ─────────────────────────────────────────────────────────────
import { MODELS } from './models.js';
import { SAISON } from './shared.js';
import { CATALOG, CATEGORIES, accepte, genre, CONTENUS } from './Buildings.js';
import { hexDistance } from './hex.js';
import { REFAITS, ruine, troupesDe } from './Empire.js';

/** Les époques, dans l'ordre du temps. palier : l'allure de l'armée (absent : Antiquité). */
export const EPOQUES = [
  { id: 'gaulois', an: '−52', nom: 'Gaule' },
  { id: 'romain', an: '50', nom: 'Rome' },
  { id: 'ancien', an: '1700', nom: 'Ancien Régime', palier: 1, fusion: 'lumieres' }, // (fusion : mêmes quartiers que 1750, plus proposée au choix ; ses types restent pour les jeux et les sauvegardes qui ont les deux dates)
  { id: 'lumieres', an: '1750', nom: 'XVIIIe siècle', palier: 2 },
  { id: 'empire', an: '1789', nom: 'Révolution et Empire', palier: 3 },
  { id: 'industrie', an: '1816', nom: 'Révolution industrielle', palier: 5 },
  { id: 'moderne', an: '2000', nom: 'Moderne' },
];
/** Les époques à proposer au choix : 1700 et 1750 n'en font plus qu'une. */
export const EPOQUES_CHOIX = EPOQUES.filter(x => !x.fusion);
/** Les types du catalogue d'une époque. */
export const typesDe = (epoque, contenu = 'tous') => Object.keys(CATALOG).filter(id => (CATALOG[id].epoque || 'moderne') === epoque && !CATALOG[id].hidden && accepte(contenu, id)); // contenu : 'quartiers', 'batiments' ou 'tous'

const ROY = '#2f5fa8';
const ANCIEN = {}; // type du catalogue → [clé, époque] : les bâtiments de 1700 à 1816, qu'on peut teinter
/** Le type d'un bâtiment de 1700 à 1816 aux couleurs d'un royaume (drapeaux) : inscrit au catalogue à la première demande (caché), puis le même. */
export function teinter(engine, type, couleur) {
  const a = ANCIEN[type];
  if (!a || !couleur || couleur === ROY) return type;
  const id = `${type}~${couleur}`;
  if (!CATALOG[id]) { const R = REFAITS[a[1]][a[0]]; inscrire(id, { ...CATALOG[type], hidden: true }, (rng, v = 0) => R(rng, v, couleur)); engine.buildings.models[id] = new Array(CATALOG[id].variants || 1); }
  return id;
}
/** La saison (0 hiver … 3 automne) : le terrain et la végétation la suivent (Terrain, Vegetation) ; les modèles sont réassemblés (peu à peu : Buildings.perimer). */
export function setSaison(engine, s) { SAISON.v = s; engine.terrain?.setSeason?.(s); engine.vegetation?.setSeason?.(s); engine.buildings.perimer(); if (engine.liaisons) { engine.liaisons.dirty = true; engine.liaisons.attente = 3; } }

Object.assign(CATEGORIES, { habitat: 'Habitat', ressources: 'Ressources', artisanat: 'Artisanat', commerce: 'Commerce', services: 'Services', militaire: 'Militaire', admin: 'Expansion', batiments: 'Bâtiments', armee: 'Armée', agents: 'Agents', defense: 'Défense' });

// ── Le catalogue
// [clé, nom, catégorie, habitants] : les bâtiments de 1700 à 1816
const ANCIENS = [
  ['cabane', 'Chaumière', 'habitat', 80], ['maison', 'Maison à colombages', 'habitat', 160], ['maison_pierre', 'Maison de pierre', 'habitat', 280], ['hotel_particulier', 'Hôtel particulier', 'habitat', 450], ['immeuble', 'Immeuble ouvrier', 'habitat', 800],
  ['bucheron', 'Bûcheron', 'ressources'], ['forestier', 'Garde forestier', 'ressources'], ['carriere', 'Carrière', 'ressources'], ['ferme', 'Ferme céréalière', 'ressources'], ['champ_patates', 'Champ de pommes de terre', 'ressources'],
  ['pecheur', 'Pêcheur', 'ressources'], ['chasseur', 'Pavillon de chasse', 'ressources'], ['bergerie', 'Bergerie', 'ressources'], ['vignoble', 'Vignoble', 'ressources'], ['mine_fer', 'Mine de fer', 'ressources'], ['mine_charbon', 'Houillère', 'ressources'], ['mine_or', 'Mine d’or', 'ressources'],
  ['plantation_sucre', 'Plantation de sucre', 'ressources'], ['plantation_tabac', 'Plantation de tabac', 'ressources'], ['plantation_cafe', 'Plantation de café', 'ressources'], ['plantation_coton', 'Plantation de coton', 'ressources'],
  ['plantation_the', 'Plantation de thé', 'ressources'], ['plantation_epices', 'Plantation d’épices', 'ressources'], ['plantation_indigo', 'Plantation d’indigo', 'ressources'],
  ['scierie', 'Scierie', 'artisanat'], ['moulin', 'Moulin à vent', 'artisanat'], ['boulangerie', 'Boulangerie', 'artisanat'], ['brasserie', 'Brasserie', 'artisanat'], ['fonderie', 'Fonderie', 'artisanat'], ['haut_fourneau', 'Haut fourneau au coke', 'artisanat'],
  ['forge', 'Forge', 'artisanat'], ['armurerie', 'Manufacture d’armes', 'artisanat'], ['tisserand', 'Atelier de tissage', 'artisanat'], ['manufacture', 'Manufacture royale', 'artisanat'], ['filature', 'Filature mécanique', 'artisanat'], ['usine', 'Usine à vapeur', 'artisanat'],
  ['entrepot', 'Entrepôt', 'commerce'], ['grenier', 'Grenier à grain', 'commerce'], ['marche', 'Halle du marché', 'commerce'], ['comptoir', 'Comptoir de commerce', 'commerce'], ['port', 'Port', 'commerce'], ['banque', 'Banque', 'commerce'], ['gare', 'Gare', 'commerce'],
  ['douane', 'Douane', 'commerce'], ['phare', 'Phare', 'commerce'], ['chantier_naval', 'Chantier naval', 'commerce'], ['cale_seche', 'Cale sèche', 'commerce'],
  ['puits', 'Puits', 'services'], ['taverne', 'Taverne', 'services'], ['eglise', 'Église', 'services'], ['jardin', 'Jardin à la française', 'services'], ['ecole', 'Petite école', 'services'], ['fontaine', 'Fontaine', 'services'], ['statue', 'Statue équestre', 'services'],
  ['academie', 'Académie des sciences', 'services'], ['theatre', 'Théâtre', 'services'], ['hopital', 'Hôtel-Dieu', 'services'], ['cathedrale', 'Cathédrale', 'services'], ['universite', 'Université', 'services'], ['seminaire', 'Séminaire', 'services'], ['palais', 'Palais royal', 'services'],
  ['caserne', 'Caserne', 'militaire'], ['haras', 'Haras', 'militaire'], ['arsenal', 'Arsenal', 'militaire'], ['tour', 'Tour de guet', 'militaire'], ['ecole_militaire', 'École militaire', 'militaire'], ['remparts', 'Bastions Vauban', 'militaire'], ['citadelle', 'Citadelle étoilée', 'militaire'],
  ['colonie', 'Colonie', 'admin'], ['hotel', 'Hôtel de ville', 'admin'],
];
// [clé, nom] : l'Antiquité
const GAULOIS = [['hutte', 'Maison gauloise'], ['longue', 'Maison longue'], ['chef', 'Maison du chef'], ['grenier', 'Greniers sur pilotis'], ['ferme', 'Ferme gauloise'], ['forge', 'Forge'], ['potier', 'Atelier du potier'], ['sanctuaire', 'Sanctuaire'], ['oppidum', 'Porte d’oppidum'], ['tour', 'Tour de guet'], ['marcheG', 'Marché gaulois'], ['taverne', 'Cervoiserie'], ['pecheurs', 'Port de pêche']];
const ROMAINS = [['domus', 'Domus'], ['insula', 'Insula'], ['temple', 'Temple'], ['forum', 'Forum'], ['thermes', 'Thermes'], ['amphi', 'Amphithéâtre'], ['aqueduc', 'Aqueduc'], ['villa', 'Villa rustica'], ['moulin', 'Moulin à eau'], ['castrum', 'Camp romain'], ['macellum', 'Marché romain'], ['pistrinum', 'Boulangerie'], ['theatre', 'Théâtre']];
const ARMEES_ANTIQUES = { gaulois: [['phalange', 'Phalange gauloise'], ['char', 'Char de guerre'], ['cavalerieG', 'Cavalerie gauloise'], ['archersG', 'Archers gaulois'], ['bivouacG', 'Bivouac gaulois'], ['retranchementG', 'Retranchement gaulois'], ['defenseG', 'Cercle de chariots']], romain: [['legion', 'Légion'], ['tortue', 'Tortue'], ['onagre', 'Onagre et scorpion'], ['cavalerieR', 'Cavalerie romaine'], ['bivouacR', 'Bivouac romain'], ['retranchementR', 'Retranchement romain'], ['defenseR', 'Camp retranché']] };
const REGIMENTS = [['garde_pied', 'Garde à pied'], ['garde_cheval', 'Garde à cheval'], ['highlanders', 'Highlanders'], ['janissaires', 'Janissaires'], ['cipayes', 'Cipayes'], ['guerriers', 'Guerriers des Bois'], ['uhlans', 'Uhlans'], ['hussards_ailes', 'Hussards ailés'], ['cosaques', 'Cosaques'], ['sipahis', 'Sipahis'], ['cavaliers_plaines', 'Cavaliers des Plaines'], ['fuseens', 'Fuséens de Mysore']];
const AGENTS = { espion: 'Espion', gentilhomme: 'Gentilhomme', pretre: 'Prêtre', diplomate: 'Diplomate' };
// Les défenses : tours [rôle → nom], pièges, ennemis — à la corde dans l'Antiquité, à la poudre ensuite
export const ROLES = ['rapide', 'zone', 'lent', 'loin'], PIEGES = ['pointes', 'boue', 'mine', 'barrage'], GENRES = ['fantassin', 'rapide', 'lourd', 'chef'];
const DEFENSES = {
  antique: { tours: ['Tour d’archers', 'Onagre', 'Chaudron de poix', 'Scorpion'], pieges: ['Chausse-trappes', 'Fossé boueux', 'Trou de loup', 'Abattis'], ennemis: ['Guerriers', 'Cavaliers', 'Vétérans', 'Chef de guerre'] },
  poudre: { tours: ['Redoute des fusiliers', 'Canon', 'Pompe à bras', 'Couleuvrine'], pieges: ['Chevaux de frise', 'Marais inondé', 'Fougasse', 'Gabions'], ennemis: ['Fusiliers', 'Dragons', 'Grenadiers', 'Chef de bande'] },
};
const COTE = new Set(['port', 'pecheur', 'phare', 'chantier_naval', 'cale_seche', 'pecheurs']);
const AGRICOLE = /^(ferme|champ_patates|bergerie|vignoble|plantation_.*|villa)$/, SEUL = /^(bucheron|forestier|carriere|chasseur|mine_.*|pecheur|pecheurs)$/;
/** Famille de raccord (Liaisons.js) : les exploitations agricoles ensemble, les exploitations isolées à part, le reste d'après la catégorie. */
const lien = cle => (AGRICOLE.test(cle) ? { lien: 'champ' } : SEUL.test(cle) ? { lien: null } : {});
const inscrire = (id, def, modele) => { CATALOG[id] = { energy: 0, ...def }; MODELS[id] = modele; };

for (const { id: ep, palier } of EPOQUES) {
  if (ep === 'moderne') continue;
  const B = REFAITS[ep], T = troupesDe(ep), troupe = (suffixe, def) => inscrire(`${ep}_${suffixe}`, { epoque: ep, unite: true, ...def }, (rng, v = 0) => T[suffixe](rng, v, ROY));
  // les bâtiments : quatre variantes (cinq niveaux pour l'hôtel de ville, la maison du chef, le forum), le côté de l'eau en +z
  for (const [cle, name, cat, pop] of palier ? ANCIENS : (ep === 'gaulois' ? GAULOIS : ROMAINS).map(([c, n]) => [c, n, 'batiments'])) {
    inscrire(`${ep}_${cle}`, { name, cat, pop, epoque: ep, refait: true, ...lien(cle), ...(COTE.has(cle) && { rule: 'coast', quai: 0 }), variants: /^(hotel|chef|forum)$/.test(cle) ? 5 : 4 }, (rng, v = 0) => B[cle](rng, v, ROY));
    if (palier) { ANCIEN[`${ep}_${cle}`] = [cle, ep]; inscrire(`${ep}_${cle}_ruine`, { name: `${name} (incendié)`, cat, epoque: ep, hidden: true, ...lien(cle) }, (rng) => ruine(B[cle](rng, 0, ROY))); }
  }
  // armées, régiments, agents
  if (palier) { troupe('armee', { name: 'Armée', cat: 'militaire' }); for (const [cle, name] of REGIMENTS) troupe('armee_' + cle, { name, cat: 'militaire', hidden: !cle.startsWith('garde') }); } // (seulement des troupes françaises dans les listes ; les autres régiments restent posables par leur type)
  else for (const [cle, name] of ARMEES_ANTIQUES[ep]) troupe(cle, { name, cat: 'armee' });
  for (const [type, name] of Object.entries(AGENTS)) troupe('agent_' + type, { name, cat: 'agents' });
  // défenses
  const D = DEFENSES[palier ? 'poudre' : 'antique'];
  ROLES.forEach((role, k) => troupe('tour_' + role, { name: D.tours[k], cat: 'defense', variants: 3 }));
  PIEGES.forEach((role, k) => troupe('piege_' + role, { name: D.pieges[k], cat: 'defense' }));
  GENRES.forEach((genre, k) => troupe('ennemi_' + genre, { name: D.ennemis[k], cat: 'defense' }));
}

/** Peuple la carte pour une époque passée : une capitale, ses chemins, puis le monde vivant (engine.anciens) : remparts, fort assiégé,
 *  flottes, espion, agents, tours de défense. Selon engine.contenu, la capitale est faite de chaque quartier de l'époque ('quartiers'),
 *  de chaque bâtiment seul ('batiments' : terroir groupé, armées hors les murs) ou des deux ('tous' : les quartiers au centre, les bâtiments autour). */
export function populateEpoque(engine, rng, epoque) {
  const { grid, buildings: B, roads } = engine;
  const plat = c => c && c.h >= 0 && c.h < 0.5 && !c.lava && c.biome !== 'marsh';
  // la capitale : en terrain ouvert et vert (les falaises alentour cachent la ville), avec une côte à portée (port, pêcheurs)
  let T = null, mieux = -Infinity;
  for (const c of grid.cells) {
    if (!plat(c)) continue;
    const w = grid.within(c, 5), vert = n => /grass|meadow|forest|jungle/.test(n.biome); // (une ville sur l'herbe, comme les quartiers modernes : sur le sable, ses couleurs s'éteignent)
    const s = w.filter(plat).length - 2 * w.filter(n => n.h >= 0.5).length + (w.some(n => n.coast && plat(n)) ? 12 : 0) + 1.5 * w.filter(n => plat(n) && vert(n)).length + 2 * grid.within(c, 2).filter(n => plat(n) && Math.abs(n.h - c.h) < 0.01).length + rng(); // (et de plain-pied autour de la place : les cases voisines se raccordent)
    if (s > mieux) { mieux = s; T = c; }
  }
  if (!T) return { towns: [] };
  const routes = [];
  for (const d of [0, 2, 4]) { const r = [T]; let cur = T; for (let s = 0; s < 5; s++) { const nx = cur.n[d]; if (!plat(nx) || Math.abs(nx.h - cur.h) > 0.3) break; nx.road = true; r.push(cur = nx); } routes.push(r); }
  const libres = grid.within(T, 12).filter(c => plat(c) && !c.road && c !== T).sort((a, b) => hexDistance(a, T) - hexDistance(b, T) + (rng() - 0.5));
  const prendre = pred => { const i = libres.findIndex(pred); return i >= 0 ? libres.splice(i, 1)[0] : null; };
  const contenu = CONTENUS[engine.contenu] ? engine.contenu : 'tous', Q = contenu !== 'batiments', Bat = contenu !== 'quartiers';
  const ere = EPOQUES.find(x => x.id === epoque), tout = typesDe(epoque);
  const quartiers = Q ? tout.filter(id => genre(id) === 'quartier' && !CATALOG[id].eau) : [] /* (pas les variantes au fil de l'eau : leur canal doit rejoindre une rivière) */, batiments = Bat ? tout.filter(id => !['defense', 'agents', 'quartiers'].includes(CATALOG[id].cat)) : [];
  const mairie = Q ? quartiers.find(id => /_q_centre$/.test(id)) : batiments.find(id => /_(hotel|chef|forum)$/.test(id)), troupes = id => /armee/.test(CATALOG[id].cat + id);
  // les ouvrages du monde vivant d'abord : ils gardent leurs cases (et celles du camp de siège autour du fort)
  const defense = routes.slice().sort((a, b) => b.length - a.length)[0];
  for (const c of defense.slice(1)) for (const n of c.n) if (plat(n) && !n.road && n !== T && hexDistance(n, T) > 1) { n.reserve = true; }
  const fort = prendre(c => !c.reserve && hexDistance(c, T) >= 6 && c.n.every(plat));
  if (fort) for (const c of grid.within(fort, 3)) c.reserve = true;
  const agents = prendre(c => !c.reserve && hexDistance(c, T) === 2);
  if (agents) agents.reserve = true;
  const poser = (id, pred = () => true) => { const c = prendre(c => !c.reserve && pred(c) && B.canPlace(c, id)); if (c) B.add(c, id, { animate: false, rng }); return c; };
  if (mairie) B.add(T, mairie, { animate: false, rng, ...(!Q && { variant: 4 }) });
  // de proche en proche depuis les chemins : les quartiers se touchent et se raccordent par leurs rues
  const tient = c => c.n.some(n => n && (n.road || n.building) && Math.abs(n.h - c.h) < 0.05);
  for (const id of quartiers) if (id !== mairie) poser(id, tient) || poser(id);
  // les bâtiments seuls (autour des quartiers s'il y en a) ; les exploitations agricoles groupées en un terroir, pour que leurs champs se touchent
  const agricole = id => CATALOG[id].lien === 'champ';
  for (const id of batiments) if (id !== mairie && !troupes(id) && !agricole(id)) poser(id);
  const coeur = libres.find(c => !c.reserve && c.n.filter(n => libres.includes(n)).length >= 5) || libres[0];
  if (coeur) libres.sort((a, b) => hexDistance(a, coeur) - hexDistance(b, coeur));
  for (const id of batiments) if (agricole(id)) poser(id);
  libres.sort((a, b) => hexDistance(a, T) - hexDistance(b, T));
  for (const id of tout) if (troupes(id) && (Bat ? batiments.includes(id) : genre(id) === 'unite')) poser(id, c => hexDistance(c, T) > 2); // les armées campent hors les murs (les unités, quel que soit le contenu)
  // la mer devant la ville : trois mouillages, du plus proche au plus loin
  const eau = grid.within(T, 14).filter(c => c.h < -0.3 && c.n.every(n => n && n.h < 0)).sort((a, b) => hexDistance(a, T) - hexDistance(b, T));
  const mer = [eau[0], eau.find(c => hexDistance(c, eau[0]) >= 3), eau.find(c => hexDistance(c, eau[0]) >= 6)].filter(Boolean);
  const large = eau.filter(c => grid.within(c, 2).every(n => n.h < -0.3)).sort((a, b) => Math.abs(hexDistance(a, T) - 9) - Math.abs(hexDistance(b, T) - 9))[0]; // pleine mer, pour la bataille
  for (const c of grid.cells) c.reserve = false;
  engine.anciens?.poser({ epoque, palier: ere.palier, antique: !ere.palier, capitale: T, routes, fort, mer, large, agents, defense });
  roads.rebuild();
  return { towns: [T] };
}

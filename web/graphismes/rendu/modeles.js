// Les bâtiments (1700 → 1816), les armées, les troupes, les soldats et les canons servis aux jeux : ce sont ceux du moteur 3D
// (../engine/Empire.js) ; ce module garde l'interface de web_engine (mêmes noms, mêmes appels), en unités de 10 par case ramenées à
// l'échelle du plateau par ECH_BAT, et ses données de placement (étals du marché, pièces animées des bâtiments, paliers militaires).
import * as THREE from '../three/three.module.js';
import { troupesDe, KIT } from '../engine/Empire.js';
import { makeRng } from '../engine/noise.js';
import { geoDe } from '../engine/models.js';
import { MAT, lot, fusion } from './toon.js';
import { refait, dansLot } from './refaits.js';
import { chapeauRefait, brasRefait, bachesRefaites, carreauRefait } from './refaits_divers.js';

/** Le bâtiment du moteur ; une clé qu'il ne connaît pas est dessinée comme le logis de l'époque. */
export { maillageBatiment } from './batiments.js';

export const RW = 10, ECH_BAT = 0.1;
/** Les quatre étals du marché : vie.js et quartiers.js y placent leurs marchands. */
export const ETALS = [[-3.2, -2.6], [3, -2.8], [-3, 3], [3.2, 2.8]];
/** L'étalage sur tréteaux, côté extérieur de chaque étal (la caisse du modèle est en x + 1). */
export const ETALAGE = (x, z) => [x - 0.55, z + Math.sign(z) * 1.85];
/** Les cases d'une marelle (1, 2, 3, 4-5, 6, 7-8, ciel) le long de (ux, uz), de côté c ; dessin = true sépare les cases doubles. */
export function casesMarelle(x0, z0, ux, uz, c, dessin = false) {
  const r = [];
  [1, 1, 1, 2, 1, 2, 1].forEach((n, i) => { const x = x0 + ux * c * i, z = z0 + uz * c * i; if (n === 2 && dessin) for (const s of [-0.5, 0.5]) r.push({ x: x - uz * c * s, z: z + ux * c * s }); else r.push({ x, z }); });
  return r;
}
/** Les bâtiments dont quartiers.js anime la vie. */
export const QUARTIER = new Set(['maison', 'cabane', 'maison_pierre', 'immeuble', 'hotel_particulier', 'hotel', 'taverne', 'boulangerie', 'marche', 'ecole']);
/** Les places libres entre les chaumières (cabane). */
export const ROND = (n, r = 6.2) => { const a = 0.4 + Math.PI / 4 + n * Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; };

/** Où animations.js accroche ce qui bouge sur ces bâtiments (coordonnées du modèle) : une seule source pour les deux fichiers. */
export const PIECES_EMPIRE = {
  coque: { x: -1, y: 1.7, z: -0.5, lg: 8, lr: 2.8, h: 2.3 },  // la carcasse du chantier naval : quille (y), longueur, largeur, hauteur
  echafaud: 3.1,                                              // le plancher des charpentiers, devant la coque
  pompe: [-5.4, 2.5, 4.4],                                    // le pivot du balancier de la cale sèche
  pont: 2.95,                                                 // le pont du navire à sec
  cour: [[-2.6, 1.9], [2.6, 1.9], [2.6, -1.9], [-2.6, -1.9]], tambour: [0.9, -2.5],  // la cour de l'école militaire
  portes: [[0.03, -3.3], [5.3, 3.9]],                         // université : porte du collège, porte de la bibliothèque
  cloche: [-3.4, 6.2, 1.45],                                 // le pivot de la cloche du séminaire
  procession: [[-3.4, 2.4], [-1.4, 4.4], [3.8, 4.8], [-1.4, 4.4]],
  phare: { x: 2.4, z: -0.4, base: 1.2, h: { ancien: 6.5, lumieres: 8, empire: 9, industrie: 10.5 } },  // le feu est à base + h + 0,75
  // la route de la douane, barrière en x = 0 ; T : le cycle (s) de la charrette (animations.js) ; ouverte(u) : l'ouverture du bras (0 fermé
  // en travers de la route, 1 ouvert le long) à l'instant u du cycle : il s'ouvre quand la charrette attend, se rabat après son passage
  barriere: { x: 0, z: 3.4, T: 18, ouverte: u => { const l = (a, b) => { const f = Math.max(0, Math.min(1, (u - a) / (b - a))); return f * f * (3 - 2 * f); }; return l(0.3, 0.42) * (1 - l(0.7, 0.8)); } },
  manege: [4.2, -2.6],                                        // le moulin à sucre
  rangs: [0.4, 1.9, 3.4, 4.9, 6.4],                           // les rangs des plantations (z)
  terrasse: z => 0.3 + (6.4 - z) * 0.16,                      // la hauteur des terrasses de thé
};

// ------------------------------------------------------------------ cache de maillages
const cache = new Map();
/** Une variante quelconque assemblée une fois (fn(L, ex), unités de 10 par case) : THREE.Group neuf sur la géométrie partagée, à l'échelle 0,1. */
export function maillageCache(cle, fn) {
  let g = cache.get(cle);
  if (!g) {
    const L = lot(); fn(L, { fum: [], ailes: [], drap: [], feux: [], barr: [] }); g = fusion(L.g); cache.set(cle, g);
    if (cache.size > 600) cache.delete(cache.keys().next().value); // shortcut: la géométrie évincée n'est pas libérée (le GPU la garde tant qu'un groupe s'en sert)
  }
  const grp = new THREE.Group(), m = new THREE.Mesh(g, MAT); m.castShadow = m.receiveShadow = true; grp.add(m);
  grp.scale.setScalar(ECH_BAT);
  return grp;
}

// ------------------------------------------------------------------ armées : l'allure suit le palier technologique
export const PALIERS = [
  { date: '1700 · au départ', nom: 'Mousquets et piques', tete: 'tricorne', habit: 'long', piques: true, baionnette: false, cav: 'dragon', art: 'ancienne' },
  { date: '1703 · Fusil à silex et baïonnette', nom: 'Fini les piques', tete: 'tricorne', habit: 'long', piques: false, baionnette: true, grenadiers: true, cav: 'dragon', art: 'ancienne' },
  { date: '1765 · Système Gribeauval', nom: 'Artillerie moderne', tete: 'tricorne', habit: 'long', piques: false, baionnette: true, grenadiers: true, cav: 'dragon', art: 'gribeauval' },
  { date: '1793 · Levée en masse', nom: 'Les armées de la nation', tete: 'bicorne', habit: 'court', piques: false, baionnette: true, grenadiers: true, cav: 'cuirassier', hussard: true, art: 'gribeauval' },
  { date: '1825 · Fusil à percussion', nom: 'Capotes et pantalons garance', tete: 'shako', habit: 'capote', pantalon: 0xb8322a, piques: false, baionnette: true, chasseurs: true, cav: 'cuirassier', lanciers: true, art: 'gribeauval' },
  { date: '1832 · Chemin de fer', nom: 'Le train des équipages', tete: 'kepi', habit: 'capote', pantalon: 0xb8322a, piques: false, baionnette: true, chasseurs: true, cav: 'cuirassier', lanciers: true, art: 'gribeauval' },
];
/** Les technologies qui font passer d'un palier au suivant (palier = indice de la plus avancée possédée, 0 sans aucune). */
export const TECHS_PALIER = [null, 'silex', 'gribeauval', 'levee_masse', 'percussion', 'chemin_fer'];
export function palierDe(techs = []) { let p = 0; TECHS_PALIER.forEach((t, i) => { if (t && techs.includes(t)) p = i; }); return p; }
/** Combien de figurines de chaque arme pour une armée qui compte armes = { inf, leg, cav, art } (effectifs, ou parts) : le porte-drapeau,
 *  un canon (et son servant) s'il y a de l'artillerie, un ou deux cavaliers, un ou deux tirailleurs, le reste en infanterie de ligne ;
 *  10 figurines en tout (6 en qualité légère). Une armée sans infanterie de ligne se complète de son arme principale. */
export function compoTroupe(armes = {}, leger = false) {
  const [inf, leg, cav, art] = ['inf', 'leg', 'cav', 'art'].map(k => Math.max(0, +armes[k] || 0)), tot = inf + leg + cav + art || 1;
  const c = { ligne: 0, art: art > 0 ? 1 : 0, cav: cav > 0 ? (!leger && cav / tot >= 0.25 ? 2 : 1) : 0, leg: leg > 0 ? (!leger && leg / tot >= 0.2 ? 2 : 1) : 0 };
  const reste = (leger ? 6 : 10) - 1 - c.art * (leger ? 1 : 2) - c.cav - c.leg;
  if (inf > 0 || !(leg + cav)) c.ligne = reste;
  else if (leg >= cav) c.leg += reste; else c.cav = Math.min(4, c.cav + reste);
  return c;
}

/** Les pièces du marché qui vont et viennent : { bache, carreau } (groupes neufs à l'échelle 0,1, aux places des étals ETALS). */
export const piecesMarche = saison => ({ bache: maillageCache('baches', L => dansLot(L, g => bachesRefaites(g, ETALS, ETALAGE))), carreau: maillageCache('carreau|' + saison, L => dansLot(L, g => carreauRefait(g, saison))) });
/** Le bras de la barrière de la douane, rayé aux couleurs du camp : pivot à l'origine, ouvert le long de +x (rotation.y = −π/2 : fermé) ; groupe à l'échelle 1. */
export function brasBarriere(couleur) { const g = maillageCache('bras|' + couleur, L => dansLot(L, q => brasRefait(q, couleur))); g.scale.setScalar(1); return g; }
/** La coiffe du palier P sur une tête dont le crâne culmine vers y (unités de 10 par case). */
export function tete(L, P, x, y, z, couleurRoy) { dansLot(L, g => chapeauRefait(g, P.tete, couleurRoy), x, z, 0, y - 0.05); }

const ERES = ['ancien', 'ancien', 'lumieres', 'empire', 'industrie', 'industrie']; // l'époque dessinée pour chaque palier militaire (PALIERS)
const ere = palier => ERES[Math.max(0, Math.min(5, palier | 0))], hex = c => new THREE.Color(c).getHex();
// ce que chaque palier change à la tenue de son époque : piques puis fusils, bicorne de la levée en masse, shako et pantalon garance, képi
const GARANCE = 0xb3302a, SUR = [{ arme: 'lance' }, null, { revers: 0xe8e2d8 }, null, { coiffe: 'shako', bas: GARANCE }, { coiffe: 'kepi', bas: GARANCE }];
const borne = p => Math.max(0, Math.min(5, p | 0)), vetir = (palier, f) => { KIT.surTenue(SUR[borne(palier)]); try { return f(); } finally { KIT.surTenue(null); } };
const troupe = (cle, couleur, palier) => { const ep = ere(palier), p = borne(palier); return refait(`troupe|${cle}|${p}|${couleur}`, () => vetir(p, () => troupesDe(ep)[cle](makeRng(cle), 0, couleur))); };
/** L'échafaudage posé sur un bâtiment en construction : perches, deux planchers, croisillons, échelle, chèvre de levage, tas de planches et de pierres. */
export const maillageChantier = () => refait('chantier', () => {
  const m = KIT.modele(), B = 0x9a6a42, P = 0xc9a06a, g = m.body;
  for (const x of [-0.34, 0, 0.34]) for (const z of [-0.28, 0.28]) g.cyl(0.011, 0.013, 0.62, 5, B, { x, z });
  for (const y of [0.2, 0.42]) { for (const z of [-0.28, 0.28]) { g.box(0.72, 0.012, 0.014, B, { y, z }); g.box(0.7, 0.01, 0.1, P, { y: y + 0.012, z: z + Math.sign(z) * 0.05 }); g.box(0.7, 0.008, 0.008, B, { y: y + 0.08, z: z + Math.sign(z) * 0.1 }); } for (const x of [-0.34, 0.34]) g.box(0.014, 0.012, 0.58, B, { x, y }); }
  for (const z of [-0.29, 0.29]) for (const s of [-1, 1]) g.seg([s * 0.34, 0.02, z], [0, 0.42, z], 0.004, B);
  for (let k = 0; k < 9; k++) g.box(0.06, 0.006, 0.008, B, { x: 0.22, y: 0.03 + k * 0.045, z: 0.36 + k * 0.006 }); for (const s of [-1, 1]) g.seg([0.22 + s * 0.03, 0, 0.35], [0.22 + s * 0.03, 0.44, 0.42], 0.004, B);
  for (let i = 0; i < 5; i++) g.box(0.3, 0.014, 0.07, i % 2 ? P : 0xb8905a, { x: -0.46, y: i * 0.014, z: 0.46, ry: 0.4 + (i % 2) * 0.06 }); for (const [x, z, y] of [[0.48, 0.36, 0], [0.56, 0.3, 0], [0.52, 0.43, 0], [0.52, 0.36, 0.05]]) g.box(0.07, 0.05, 0.05, 0xcfc4ac, { x, y, z, ry: 0.2 });
  g.cyl(0.012, 0.014, 0.8, 5, B, { x: -0.46, z: -0.38 }); g.seg([-0.46, 0.78, -0.38], [-0.04, 0.72, -0.38], 0.008, B); g.seg([-0.46, 0.5, -0.38], [-0.2, 0.75, -0.38], 0.005, B);
  KIT.anime(m, 'charge', geoDe(q => { q.box(0.002, 0.3, 0.002, 0x3d3a44, { y: 0.06 }); q.box(0.06, 0.05, 0.05, 0xcfc4ac); }), (t, o) => o.makeTranslation(-0.06, 0.2 + (0.5 - 0.5 * Math.cos(t * 0.5)) * 0.2, -0.38));
  KIT.anime(m, 'macon', geoDe(q => KIT.figurine(q, 0, 0, { habit: 0x8a7a5a, bas: 0x5a4a3a, coiffe: 'nu', coiffeC: 0x4a3a2a, buffle: false, arme: null }, 2.2)), (t, o) => o.makeRotationY(Math.PI / 2).setPosition(-0.2 + Math.sin(t * 0.4) * 0.2, 0.222, 0.33));
  m.height = 0.8; return m;
});
/** L'armée d'un royaume à son palier : ligne, cavalerie, canons, drapeau. */
export const maillageArmee = (couleur, palier = 0) => troupe('armee', couleur, palier);
/** La garde d'une petite place : un régiment à pied, sans cavalerie ni canons. */
export const maillageGarde = (couleur, palier = 0) => troupe('armee_garde_pied', couleur, palier);
/** Une troupe en campagne, composée selon ses armes ({ inf, cav, art }) : rangs de ligne, cavaliers, pièces. Elle marque le pas quand
 *  userData.avance est vrai (marche : dès la pose). */
export function maillageTroupe({ couleur = '#3b6fd1', palier = 0, armes = { inf: 1 }, marche = false } = {}) {
  const ep = ere(palier), tot = (armes.inf || 0) + (armes.cav || 0) + (armes.art || 0) || 1, part = (k, n) => armes[k] > 0 ? Math.max(1, Math.round(n * armes[k] / tot)) : 0;
  const c = { inf: part('inf', 3), cav: part('cav', 5), art: part('art', 3) };
  const g = refait(`campagne|${borne(palier)}|${couleur}|${c.inf},${c.cav},${c.art}`, () => vetir(palier, () => {
    KIT.style(ep); const m = KIT.modele(), T = KIT.tenue(); KIT.socle(m, couleur, 0.5);
    if (c.inf) KIT.carre(m, 'ligne', T, c.inf, 6, 0, 0.12); if (c.cav) KIT.escadron(m, 'cavalerie', { ...T, arme: 'epee' }, c.cav, 0, c.inf ? -0.28 : 0.1); if (c.art) KIT.batterie(m, c.art, c.inf || c.cav ? 0.3 : 0.05);
    KIT.etendard(m, 0.36, -0.1, couleur, 0.3); m.height = 0.45; return m;
  }));
  Object.assign(g.userData, { troupe: true, compo: c, avance: !!marche, image: (o) => o.userData.avance }); return g;
}
/** Retire une troupe de la scène (ses géométries restent en cache, partagées). */
export function jeterTroupe(grp) { grp?.parent?.remove(grp); }

// ── Les soldats et les canons que sièges, marine, bivouacs et scènes dessinent un à un dans leurs lots : les figurines du moteur,
// à la taille de celles de web_engine (2,3 unités de haut, 10 unités par case).
const K_FIG = 4.9, tenueDe = P => { const p = PALIERS.findIndex(q => q.date === P.date); /* (par la date : le terrassier reçoit une copie du palier) */ KIT.style(ere(p)); return { ...KIT.tenue(), ...SUR[borne(p)], arme: 'fusil' }; }; // (un soldat isolé porte le fusil : les piques ne se lisent qu'en rangs)
/** Un fantassin en (x, z), face à +z, dans la tenue du palier P ; genre 'chasseur' : habit vert. */
export function fantassin(L, P, x, z, roy, genre = 'ligne') { const T = tenueDe(P); dansLot(L, g => KIT.figurine(g, 0, 0, { ...T, habit: genre === 'chasseur' ? 0x2f4a32 : hex(roy) }, K_FIG), x, z); }
/** Une pièce d'artillerie en (x, z), le tube vers +z. */
export function canon(L, P, x, z) { tenueDe(P); dansLot(L, g => KIT.piece(g, 0, 0, 6.5), x, z); }

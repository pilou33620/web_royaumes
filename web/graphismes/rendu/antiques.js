// Les bâtiments et les armées de l'Antiquité (Gaulois et Romains) servis aux jeux : les modèles sont ceux du moteur 3D (../engine/Empire.js) ;
// ce module garde l'interface de web_engine — ANT, ANTIQUES et les aides de dessin (gens, bêtes, maisons, feux), dessinées par refaits_vie.js —
// en unités de 10 par case, parties mobiles déclarées par piece().
//
//   import { ANT, ANTIQUES } from './antiques.js';
//   import { modele, animer } from './modernes.js';
//   const m = modele(ANT.hutte, 1); scene.add(m.groupe); animer(m);   // groupe à l'échelle du plateau (× 0,1) ; fige() (toon.js) monte le modèle du moteur tel quel
import { REFAITS, troupesDe } from '../engine/Empire.js';
import { makeRng } from '../engine/noise.js';
import { modeleRefait } from './refaits.js';
import { piece, fum } from './modernes.js';
import { homme, cheval, chariot, ane, poisson, pignonP, cavalierP, maisonRondeP, maisonLongueP, dormeurP, poitrineP, foyerP, marmiteP, cuillereP, flammeP, pouleP, moutonP } from './refaits_vie.js';

/** Un toit à deux pans posé en (x, y, z) : largeur w (selon x), longueur d (selon z, le faîtage), hauteur h ; ry tourne le tout. */
function pignon(L, w, d, h, col, x, y, z, ry = 0) { pignonP(L, w, d, h, col, x, y, z, ry); }
/** Un cavalier monté sur son cheval. */
function cavalier(P, x, z, robe, tunique, tete, bouclier) { cavalierP(P, x, z, robe, tunique, tete, bouclier); }
const poule = (L, ex, x, z, ph) => piece(L, ex, P => pouleP(P), x, .2, z, 'glisse', 'x', .6, .6, ph);
const mouton = (L, ex, x, z, ph) => piece(L, ex, P => moutonP(P), x, 0, z, 'glisse', 'x', .7, .2, ph);
const flamme = (L, ex, x, y, z, s = 1) => piece(L, ex, P => flammeP(P, s), x, y, z, 'pulse', 'y', .25, 8, x);

/** Quelqu'un (qui(P), tourné vers +x) qui suit un trajet en boucle : points [x, z] ou [x, y, z], parcourus en 1/v s ;
 *  charge(P) : ce qu'il porte, visible seulement sur les tronçons i où porte[i] est vrai (un sac monté au grenier, puis redescendu sans). */
function trajet(L, ex, pts, v, ph, qui, charge, porte = []) {
  const c = pts.map(q => q.length === 2 ? [q[0], .1, q[1]] : q);
  piece(L, ex, qui, ...c[0], 'chemin', c, 1, v, ph);
  if (charge) piece(L, ex, charge, ...c[0], 'chemin', c.map((q, i) => [...q, porte[i] ? 1 : 0]), 1, v, ph);
}
// ------------------------------------------------------------------ maisons gauloises : poteaux de bois, torchis, chaume
/** Une maison ronde gauloise : mur de torchis tenu par des poteaux, linteau, porte vers +z, toit conique de chaume qui fume par le haut. */
function maisonRonde(L, ex, x, z, r = 2.6, hm = 2.9) { maisonRondeP(L, x, z, r, hm); fum(ex, x, hm + .6 + r * 1.45, z, true); }
/** Une maison longue à colombages : torchis entre les poteaux, toit de chaume à deux pans, faîtage selon x. */
function maisonLongue(L, ex, x, z, lg = 7.4, pf = 3.6, hm = 2.2) { maisonLongueP(L, x, z, lg, pf, hm); fum(ex, x - lg / 4, hm + 3, z, true); }

// ------------------------------------------------------------------ au repos et au travail : aides communes aux bivouacs et aux retranchements
/** Quelqu'un couché qui dort (sa poitrine se soulève) ; tunique, tête vers -x. */
function dormeur(L, ex, x, z, tunique, cheveux) { dormeurP(L, x, z, cheveux); piece(L, ex, P => poitrineP(P, tunique, true), x, .62, z, 'pulse', 'y', .05, 2.2, x); }
/** Un feu de camp entouré de pierres, qui flambe et fume. */
function feuDeCamp(L, ex, x, z, s = 1) { foyerP(L, x, z, s, .13); flamme(L, ex, x, .75, z, s); fum(ex, x, 1.6, z, true); }
/** Une marmite sur son trépied au-dessus des braises, et le cuisinier qui touille. */
function marmite(L, ex, x, z, tunique, cheveux, casque) { marmiteP(L, x, z, .65); flamme(L, ex, x, .45, z, .6); homme(L, x + 1, z, { tunique, cheveux, casque }); piece(L, ex, cuillereP, x + .85, 1.35, z, 'oscille', 'y', .5, 2.5); }

/** Le catalogue : une entrée par modèle de ANT (clé, nom, groupe), dans l'ordre de la vitrine. */
export const ANTIQUES = [
  ['hutte', 'Maison gauloise (bois, torchis, chaume)', 'Gaulois'], ['longue', 'Maison longue', 'Gaulois'], ['chef', 'Maison du chef', 'Gaulois'],
  ['grenier', 'Greniers sur pilotis', 'Gaulois'], ['ferme', 'Ferme gauloise', 'Gaulois'], ['forge', 'Forge', 'Gaulois'], ['potier', 'Atelier du potier', 'Gaulois'],
  ['sanctuaire', 'Sanctuaire (nemeton)', 'Gaulois'], ['oppidum', 'Porte d’oppidum (murus gallicus)', 'Gaulois'], ['tour', 'Tour de guet', 'Gaulois'],
  ['marcheG', 'Marché gaulois', 'Gaulois'], ['taverne', 'Cervoiserie (taverne)', 'Gaulois'], ['pecheurs', 'Port de pêche', 'Gaulois'],
  ['domus', 'Domus', 'Romains'], ['insula', 'Insula', 'Romains'], ['temple', 'Temple', 'Romains'], ['forum', 'Forum', 'Romains'], ['thermes', 'Thermes', 'Romains'],
  ['amphi', 'Amphithéâtre', 'Romains'], ['aqueduc', 'Aqueduc', 'Romains'], ['villa', 'Villa rustica', 'Romains'], ['moulin', 'Moulin à eau', 'Romains'], ['castrum', 'Camp romain (castrum)', 'Romains'],
  ['macellum', 'Marché romain (macellum)', 'Romains'], ['pistrinum', 'Boulangerie (pistrinum)', 'Romains'], ['theatre', 'Théâtre', 'Romains'],
  ['phalange', 'Phalange gauloise', 'Armée gauloise'], ['cavalerieG', 'Cavalerie gauloise', 'Armée gauloise'], ['char', 'Char de guerre', 'Armée gauloise'], ['archersG', 'Archers gaulois', 'Armée gauloise'],
  ['legion', 'Légion (centurie, aigle et centurion)', 'Armée romaine'], ['tortue', 'Tortue (testudo)', 'Armée romaine'], ['cavalerieR', 'Cavalerie romaine (equites)', 'Armée romaine'], ['onagre', 'Onagre et scorpion', 'Armée romaine'],
  ['bivouacG', 'Bivouac gaulois (au repos)', 'Armée gauloise'], ['retranchementG', 'Retranchement gaulois (en travaux)', 'Armée gauloise'], ['defenseG', 'Position défensive gauloise (cercle de chariots)', 'Armée gauloise'],
  ['bivouacR', 'Bivouac romain (au repos)', 'Armée romaine'], ['retranchementR', 'Retranchement romain (en travaux)', 'Armée romaine'], ['defenseR', 'Position défensive romaine (camp retranché)', 'Armée romaine'],
].map(([cle, nom, groupe]) => ({ cle, nom, groupe }));

const dessin = (cle, fabrique) => (L, ex) => {
  L.refait = { cle: 'ant|' + cle, fabrique };
  for (const e of modeleRefait(L.refait.cle, fabrique).m.emitters) ex.fum?.push([e.x * 10, e.y * 10, e.z * 10, e.type === 'steam']);
};
const GROUPE = Object.fromEntries(ANTIQUES.map(a => [a.cle, a.groupe]));
/** Un dessin (L, ex) par clé de ANTIQUES, à donner à modele() : bâtiments gaulois et romains, armées, bivouacs et retranchements. */
const ANT = {};
for (const cle of ['hutte', 'longue', 'chef', 'grenier', 'ferme', 'forge', 'potier', 'sanctuaire', 'oppidum', 'tour', 'marcheG', 'taverne', 'pecheurs', 'domus', 'insula', 'temple', 'forum', 'thermes', 'amphi', 'aqueduc', 'villa', 'moulin', 'castrum',
  'macellum', 'pistrinum', 'theatre', 'phalange', 'cavalerieG', 'char', 'archersG', 'bivouacG', 'retranchementG', 'defenseG', 'legion', 'tortue', 'cavalerieR', 'onagre', 'bivouacR', 'retranchementR', 'defenseR']) {
  const ep = /gaul/i.test(GROUPE[cle]) ? 'gaulois' : 'romain', R = REFAITS[ep][cle] || troupesDe(ep)[cle];
  ANT[cle] = dessin(cle, () => R(makeRng(cle), 0, '#2f5fa8'));
}

export { ANT, homme, cheval, cavalier, maisonRonde, maisonLongue, trajet, poule, mouton, chariot, ane, poisson, flamme, pignon, dormeur, feuDeCamp, marmite };

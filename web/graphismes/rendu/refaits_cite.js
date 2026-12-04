// Lot « cité » (troisième passe) : les dernières pièces que quartiers.js et chroniques.js taillaient dans une boîte ou un cône de
// web_engine, redessinées avec la géométrie du moteur. Chacune garde l'encombrement de l'ancienne (les appelants la posent et
// l'étirent par instance, sans rien savoir de sa forme).
// (Ne dépend que du moteur : s'importe dans Node pour être vérifié.)
import * as THREE from '../three/three.module.js';
import { geoDe } from '../engine/models.js';
import { FEN, LUEUR } from '../engine/Maquette.js';

/** Un volet à persiennes dans le cube unité centré (quartiers.js l'étire à la demi-largeur de la fenêtre) : montants, traverses, lames
 *  inclinées, barre et penture. La couleur vient de l'instance. */
export const voletCite = () => geoDe(g => {
  for (const s of [-1, 1]) g.box(0.12, 1, 1, 0, { x: s * 0.44, y: -0.5 });                                   // les montants
  for (const y of [-0.5, -0.04, 0.42]) g.box(0.76, 0.08, 1, 0, { y });                                        // traverses basse, du milieu, haute
  for (let k = 0; k < 8; k++) g.box(0.76, 0.045, 0.5, 0, { y: -0.34 + k * 0.085 + (k > 3 ? 0.06 : 0), rx: 0.5 }); // les lames
  g.box(0.2, 0.03, 0.3, 0, { x: -0.3, y: 0.3, z: 0.5 }); g.box(0.2, 0.03, 0.3, 0, { x: -0.3, y: -0.36, z: 0.5 }); // les pentures
});

/** Un voilage dans le cube unité centré (étiré à la fenêtre, épais d'un centième) : la tringle, des plis qui avancent et reculent,
 *  un ourlet en festons. */
export const voilageCite = () => geoDe(g => {
  g.box(1.06, 0.04, 2.4, 0, { y: 0.47 });
  for (let k = 0; k < 6; k++) { const h = 0.9 + (k % 2) * 0.06 + (k === 2 ? 0.04 : 0); g.box(0.19, h, 1, 0, { x: -0.42 + k * 0.168, y: 0.47 - h, z: (k % 2 ? 1 : -1) * 0.9, ry: (k % 2 ? 1 : -1) * 0.02 }); }
});

/** Une flamme de rayon 1, haute de h, le pied en y = 0 (incendies et torches de chroniques.js, étirée par instance) : le pied clair,
 *  la langue du milieu, deux langues plus rouges qui s'en écartent. Ses teintes sont celles des feux du moteur : à dessiner avec LUEUR. */
export const flammeCite = (h = 2.4) => geoDe(g => {
  g.cyl(1, 0.6, h * 0.22, 6, 0xffd060); g.cone(1, h * 0.78, 6, 0xffa030, { y: h * 0.22 });
  for (const k of [-1, 1]) g.cone(0.42, h * 0.5, 5, 0xff7a20, { x: k * 0.52, y: h * 0.1, z: k * 0.2, rz: -k * 0.3 });
});

// ══ Cinquième passe : les effets (vitres, ombres, ondes, croix, traces au sol) dessinés avec la géométrie et les matériaux du moteur.
/** Le matériau des fenêtres du moteur (Maquette.FEN : sans ombrage, il porte la lumière de la pièce), en exemplaire à part : ici chaque
 *  vitre a sa propre couleur d'instance (éteinte, allumée, rideau), que le réglage commun de FEN écraserait. */
export const matVitre = () => { const m = FEN.clone(); m.color.set(0xffffff); return m; };
/** Le matériau des lueurs du moteur (Maquette.LUEUR) en additif, pour ce qui s'éteint en fondant (ondes des cloches, ondes sonores) :
 *  la couleur d'instance qui tend vers le noir efface la pièce. */
export const matOnde = (couleur = 0xffffff) => { const m = LUEUR.clone(); m.color.set(couleur); m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; return m; };

/** Une vitre dans le cube unité centré (étirée à la fenêtre) : le verre, et ses petits bois en croix un peu en avant, plus sombres
 *  (la couleur d'instance teinte l'ensemble). */
export const vitreCite = () => geoDe(g => {
  g.box(1, 1, 1, 0xffffff, { y: -0.5 });
  g.box(0.07, 1, 0.4, 0x8a8a8a, { y: -0.5, z: 0.5 }); g.box(1, 0.06, 0.4, 0x8a8a8a, { y: 0.08, z: 0.5 });
});
/** Une ombre chinoise derrière le rideau, dans le cadre de la fenêtre (largeur et hauteur 1, les pieds vers −0,42) : le buste, les
 *  épaules, le cou, la tête et un bras levé. */
export const silhouetteCite = () => geoDe(g => {
  const C = 0x2a1a10;
  g.box(0.28, 0.44, 1, C, { y: -0.42 }); g.box(0.34, 0.1, 1, C, { y: -0.02 }); g.box(0.09, 0.07, 1, C, { y: 0.08 });
  g.ball(0.5, C, { y: 0.25, sx: 0.2, sy: 0.2 }, 1);
  g.box(0.07, 0.26, 1, C, { x: 0.2, y: -0.04, rz: -0.5 });
});
/** Une onde : un anneau de rayon 1 dans le plan (x, y), face à z (à coucher pour une onde au sol). */
export const ondeCite = () => geoDe(g => g.add(new THREE.TorusGeometry(0.94, 0.055, 4, 24), 0xffffff));
/** La croix rouge peinte sur une porte (épidémie) : deux coups de pinceau croisés, hauts de 0,09, le second par-dessus le premier. */
export const croixCite = () => geoDe(g => {
  g.add(new THREE.BoxGeometry(0.04, 0.09, 0.006), 0xc8202a, { rz: 0.7 }); g.add(new THREE.BoxGeometry(0.036, 0.09, 0.006), 0xb01a24, { rz: -0.7, z: 0.002 });
  g.add(new THREE.BoxGeometry(0.012, 0.02, 0.005), 0xb01a24, { x: 0.012, y: -0.05, z: 0.001 }); // une coulure
});
/** La lune : une boule dont une moitié est éclairée (crème, ses mers peintes plus sombres) et l'autre dans l'ombre ; on la tourne autour de y pour
 *  montrer sa phase (la face claire vers +z : pleine lune). */
const MERS_LUNE = [[-0.3, 0.3, 0.26], [0.25, 0.05, 0.2], [-0.05, -0.4, 0.17], [0.45, 0.5, 0.12]];
export const luneCite = () => geoDe(g => {
  g.add(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI), (x, y) => MERS_LUNE.some(([mx, my, r]) => Math.hypot(x - mx, y - my) < r) ? 0xd4cfb6 : 0xf6f1d6);
  g.add(new THREE.SphereGeometry(1, 24, 14, Math.PI, Math.PI), 0x1c2238);
});

// ── traces.js : le sol des champs de bataille (les hauteurs sont en vraies unités du plateau : traces.js n'étire ces pièces qu'à plat)
/** Une plaque de terre retournée de rayon 1 environ : la terre nue, piétinée, ses mottes et deux ornières. */
export const terreRetournee = () => geoDe(g => {
  g.cyl(0.92, 1, 0.003, 9, 0x55402b); g.cyl(0.5, 0.6, 0.002, 7, 0x4a3726, { x: 0.2, y: 0.003, z: -0.15 });
  for (let k = 0; k < 9; k++) { const a = k * 2.4, d = 0.25 + (k % 4) * 0.17; g.ball(0.1 + (k % 3) * 0.04, k % 2 ? 0x66503a : 0x48362a, { x: Math.cos(a) * d, y: 0.003, z: Math.sin(a) * d, sy: 0.04, ry: a }, 0); }
  for (const z of [-0.3, 0.34]) g.box(1.3, 0.002, 0.07, 0x3d2e20, { y: 0.003, z, ry: 0.25 });
});
/** Le fond d'un cratère de boulet de rayon 1 (étiré d'un bloc : hauteurs relatives) : la terre brûlée, le creux plus noir, des éclats. */
export const fondCratere = () => geoDe(g => {
  g.cyl(0.95, 1, 0.05, 9, 0x2b211a); g.cyl(0.55, 0.62, 0.03, 7, 0x1c1511, { y: 0.05 });
  for (let k = 0; k < 5; k++) { const a = k * 1.3 + 0.4; g.box(0.14, 0.05, 0.1, k % 2 ? 0x3a2d22 : 0x4a3a2c, { x: Math.cos(a) * 0.74, y: 0.05, z: Math.sin(a) * 0.74, ry: a }); }
});

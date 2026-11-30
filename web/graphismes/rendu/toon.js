// toon.js de web_engine (toon0.js, copié tel quel) avec les matériaux du moteur 3D : pas d'ombrage en trois tons ni de contours,
// mais le matériau commun du moteur (facettes plates, neige, brume, nuit, brouillard de guerre). Tout ce que les modules de
// web_engine assemblent est ainsi rendu comme le reste du plateau.
import * as THREE from '../three/three.module.js';
import { surfaceMaterial } from '../engine/shared.js';
import { fusion, put as put0 } from './toon0.js';
export * from './toon0.js';

const surface = (opts) => { const m = surfaceMaterial(opts); m.flatShading = true; return m; };
/** Matériau des pièces (couleurs par sommet). */
export const MAT = surface({ snow: true, roughness: 0.7, rim: true });
/** Les contours ne sont pas dessinés. */
export const CONT = new THREE.MeshBasicMaterial({ visible: false });
/** Un matériau d'une seule couleur (drapeaux, eau, voiles…). */
export const toon = (couleur, extra = {}) => { const m = surface({ roughness: 0.8 }); m.vertexColors = false; m.color.set(couleur); m.setValues(extra); return m; };
/** Fige un lot en un groupe (les pièces seulement : le moteur ne dessine pas de contours), ajouté à parent s'il est donné. */
export function fige(L, parent = null, mat = MAT) {
  const grp = new THREE.Group();
  if (L.g.length) { const m = new THREE.Mesh(fusion(L.g), mat); m.castShadow = m.receiveShadow = true; grp.add(m); }
  if (parent) parent.add(grp);
  return grp;
}
/** Ajoute une pièce au lot (voir toon0.js), sans son contour : le moteur n'en dessine pas. */
export const put = (L, geo, col, x, y, z, ry, ep) => put0(L, geo, col, x, y, z, ry, 0);

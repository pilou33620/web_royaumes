// Les « lots » de pièces colorées que les modules des jeux assemblent (unités libres) puis figent en un maillage, rendus avec le
// matériau commun du moteur 3D (facettes plates, neige, brume, nuit, brouillard de guerre) : ni ombrage en trois tons, ni contours.
import * as THREE from '../three/three.module.js';
import { surfaceMaterial } from '../engine/shared.js';
import { refait } from './refaits.js';

const surface = (opts) => { const m = surfaceMaterial(opts); m.flatShading = true; return m; };
/** Matériau des pièces (couleurs par sommet). */
export const MAT = surface({ snow: true, roughness: 0.7, rim: true });
/** Les contours ne sont pas dessinés (matériau invisible, gardé pour les jeux qui l'importent). */
export const CONT = new THREE.MeshBasicMaterial({ visible: false });
/** Un matériau d'une seule couleur (drapeaux, eau, voiles…). */
export const toon = (couleur, extra = {}) => { const m = surface({ roughness: 0.8 }); m.vertexColors = false; m.color.set(couleur); m.setValues(extra); return m; };
/** Le matériau du moteur en transparence, sans ombres portées : fantôme de construction, chantier (couleurs par sommet, ou d'une couleur). */
export const translucide = (opacite, couleur = null) => {
  const m = surface({ roughness: 0.7 }); m.setValues({ transparent: true, opacity: opacite, depthWrite: false });
  if (couleur !== null) { m.vertexColors = false; m.color.set(couleur); }
  return m;
};

export const boite = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
export const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
/** Une sphère : les boules d'arbre (grandes, peu détaillées) sont arrondies. */
export const sphere = (r, d = 1) => new THREE.IcosahedronGeometry(r, d < 2 && r >= 0.6 ? 2 : d);

// (le décor pose des dizaines de milliers de pièces à chaque reconstruction du plateau : couleurs converties une fois par teinte,
// sommets écrits sans tableau intermédiaire)
const RVB = new Map();
function rvb(col) {
  if (typeof col === 'object') return new THREE.Color(col);
  let c = RVB.get(col);
  if (!c) { c = new THREE.Color(col); RVB.set(col, c); }
  return c;
}
/** Colore tous les sommets d'une géométrie. */
export function couleur(g, col) {
  const c = rvb(col), n = g.attributes.position.count, a = new Float32Array(n * 3), r = c.r, v = c.g, b = c.b;
  for (let i = 0; i < n * 3; i += 3) { a[i] = r; a[i + 1] = v; a[i + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
/** Fusionne des géométries non indexées (position, normale, couleur). */
export function fusion(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), souple = geos.some(g => g.attributes.souple), Sp = souple ? new Float32Array(n) : null; let o = 0;
  for (const g of geos) {
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) C.set(g.attributes.color.array, o * 3);
    if (souple && g.attributes.souple) Sp.set(g.attributes.souple.array, o);
    o += g.attributes.position.count;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(C, 3));
  if (souple) r.setAttribute('souple', new THREE.BufferAttribute(Sp, 1));  // 0 au pied, 1 à la cime : la part qui plie au vent (plateau.js)
  r.computeBoundingSphere();
  return r;
}
/** Un lot vide : ses pièces (g) ; o reste vide (les contours de web_engine, que le moteur ne dessine pas). */
export const lot = () => ({ g: [], o: [] });

// Accord avec le décor du moteur : arbres de quartier aux teintes des arbres du décor, sapins bleu nuit, dalle de parcelle fondue dans l'herbe.
const TEINTES = { 0x5fae3e: 0x8fb63c, 0x3e7f34: 0x2f5a58, 0x4c9440: 0x356a5c };
const HERBE_DALLE = new THREE.Color(0x9fb44a), _t = new THREE.Color();
const estDalle = (g) => g.type === 'CylinderGeometry' && g.parameters.radialSegments === 6 && g.parameters.radiusTop === 9 && g.parameters.height === 0.25;
const teinte = (geo, col) => estDalle(geo) && col !== 0xeef2f6 ? _t.set(col).lerp(HERBE_DALLE, 0.55).getHex() : TEINTES[col] ?? col;
/** Ajoute une pièce au lot : tournée de ry, posée en (x, y, z), colorée. */
export function put(L, geo, col, x = 0, y = 0, z = 0, ry = 0) {
  col = teinte(geo, col);
  // (copie dans une géométrie simple : clone() d'une sphère ou d'un cône de three.js en refabrique d'abord un par défaut)
  const g = geo.index ? geo.toNonIndexed() : new THREE.BufferGeometry().copy(geo);
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  // tournée de ry autour de y (comme rotateY), puis posée en (x, y, z)
  const P = g.attributes.position.array, N = g.attributes.normal.array, c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < P.length; i += 3) {
    const px = P[i], pz = P[i + 2];
    P[i] = c * px + s * pz + x; P[i + 1] += y; P[i + 2] = -s * px + c * pz + z;
    if (ry) { const nx = N[i], nz = N[i + 2]; N[i] = c * nx + s * nz; N[i + 2] = -s * nx + c * nz; }
  }
  g.boundingBox = g.boundingSphere = null;
  couleur(g, col); L.g.push(g);
  return g;
}
/** Fige un lot en un groupe, ajouté à parent s'il est donné ; un lot qui porte un modèle du moteur (L.refait) rend ce modèle,
 *  comme tout lot en unités de 10 par case (un jeu qui pose ses lots dans son propre groupe à l'échelle × 0,1, web_power, les veut ainsi). */
export function fige(L, parent = null, mat = MAT) {
  if (L.refait) { const g = refait(L.refait.cle, L.refait.fabrique, 0, mat === MAT ? undefined : mat); g.scale.setScalar(1); parent?.add(g); return g; }
  const grp = new THREE.Group();
  if (L.g.length) { const m = new THREE.Mesh(fusion(L.g), mat); m.castShadow = m.receiveShadow = true; grp.add(m); }
  if (parent) parent.add(grp);
  return grp;
}
/** Libère les géométries d'un groupe figé. */
export function jeter(obj) { if (!obj) return; obj.parent?.remove(obj); obj.traverse(o => { if (o.isMesh || o.isLineSegments || o.isPoints) o.geometry?.dispose?.(); }); }

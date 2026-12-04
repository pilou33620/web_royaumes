// ─────────────────────────────────────────────────────────────
//  Monte un modèle (models.js, Empire.js : { body, win, neon, parts, emitters }) en un groupe Three.js autonome : pièces animées,
//  fenêtres et lueurs qui s'allument la nuit. Pour ce qui ne passe pas par le catalogue instancié (monde vivant, scènes).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, surfaceMaterial } from './shared.js';

export const MAT = surfaceMaterial({ snow: true, roughness: 0.7, rim: true }); MAT.flatShading = true;
export const FEN = new THREE.MeshBasicMaterial({ vertexColors: true }), LUEUR = new THREE.MeshBasicMaterial({ vertexColors: true });
const _r = new THREE.Matrix4();
/** Le groupe d'un modèle ; ses pièces mobiles sont dans userData.pieces, ses fumées dans userData.fumees. */
export function monter(m) {
  const g = new THREE.Group(), corps = new THREE.Mesh(m.body.build(), MAT); corps.castShadow = corps.receiveShadow = true; g.add(corps);
  if (!m.win.empty) g.add(new THREE.Mesh(m.win.build(), FEN)); if (!m.neon.empty) g.add(new THREE.Mesh(m.neon.build(), LUEUR));
  g.userData.pieces = m.parts.map(p => { const o = new THREE.Mesh(p.geo, p.glow ? FEN : MAT); o.castShadow = !p.glow; o.matrixAutoUpdate = false; g.add(o); return { p, o }; });
  g.userData.fumees = m.emitters; g.userData.ph = Math.random() * 20;
  return g;
}
/** Fait vivre les pièces d'un groupe monté (t en secondes). */
export function animer(g, t) {
  for (const { p, o } of g.userData.pieces || []) {
    if (p.move) { o.matrix.copy(p.move(t + g.userData.ph, o.matrix)); continue; }
    const a = (t + g.userData.ph) * (p.speed === 'wind' ? 6 : p.speed === 'windfast' ? 2.5 : p.speed);
    (p.axis === 'z' ? _r.makeRotationZ(a) : p.axis === 'x' ? _r.makeRotationX(a) : _r.makeRotationY(a)); o.matrix.makeTranslation(p.pivot[0], p.pivot[1], p.pivot[2]).multiply(_r);
  }
}
/** À chaque image : fenêtres bleutées le jour, chaudes la nuit. */
export function majLueurs() { const n = U.uNight.value; FEN.color.setRGB(0.42 + n * 1.5, 0.5 + n * 1.2, 0.6 + n * 0.7); LUEUR.color.setScalar(1 + n * 1.6); }

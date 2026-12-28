// Les réseaux des jeux de gestion (web_power) dessinés avec les matériaux du moteur : câbles des lignes électriques, conduites d'eau
// et de chaleur (coudes, regards), particules du courant et de l'eau qui circule. Unités de 10 par case, comme les lots de toon.js ;
// ni contours ni ombrage en trois tons : facettes plates, brume, nuit et neige du moteur.
//
//   import { cables, particules, tuyau, coude, regard, matTuyau } from './reseaux.js';
//   groupe.add(cables(attaches, 225));                     // attaches : [{ x, y, z, px, pz, extr }] le long du tracé
//   const P = particules(n, 0xfff1a0); scene.add(P);       // P.setMatrixAt(i, …) à chaque image
import { THREE } from './scene.js';
import { toon, translucide, lot, put, fusion } from './toon.js';

/** Écart des conducteurs de part et d'autre de l'axe du support, épaisseur des câbles et flèche, par tension (kV). */
const ECH = { 15: 0.8, 63: 0.58, 225: 0.78, 400: 1 }, RAYON = { 15: 0.1, 63: 0.14, 225: 0.19, 400: 0.19 }, FLECHE = 1.8;
/** Le matériau des câbles (sombre, comme l'acier-alu vu de loin) et sa version en travaux. */
export const MAT_CABLE = toon(0x2d2621, { roughness: 0.5 }), MAT_CABLE_CHANTIER = translucide(0.4, 0x2d2621);
/** La hauteur d'un point du câble à u ∈ [0, 1] d'une portée, entre ya et yb : la chaînette approchée par une parabole. */
export const flecheEn = (ya, yb, u) => ya + (yb - ya) * u - FLECHE * 4 * u * (1 - u);

/** Les deux conducteurs d'une ligne, en chaînette d'un support à l'autre. attaches : [{ x, y, z, px, pz, extr }] (y : l'accroche ;
 *  px, pz : la normale au tracé ; extr : un bout, poste ou ville, où les conducteurs se resserrent). kv : 15, 63, 225 ou 400. */
export function cables(attaches, kv, { chantier = false } = {}) {
  const s = ECH[kv] || 1, L = lot();
  for (const k of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < attaches.length - 1; i++) {
      const A = attaches[i], B = attaches[i + 1], ea = (A.extr ? 0.6 : 3.3 * s) * k, eb = (B.extr ? 0.6 : 3.3 * s) * k;
      for (let st = i ? 1 : 0; st <= 8; st++) {
        const u = st / 8;
        pts.push(new THREE.Vector3(A.x + A.px * ea + (B.x + B.px * eb - A.x - A.px * ea) * u, flecheEn(A.y, B.y, u), A.z + A.pz * ea + (B.z + B.pz * eb - A.z - A.pz * ea) * u));
      }
    }
    if (pts.length >= 2) put(L, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, RAYON[kv] || 0.19, 4), 0xffffff);
  }
  const m = new THREE.Mesh(L.g.length ? fusion(L.g) : new THREE.BufferGeometry(), chantier ? MAT_CABLE_CHANTIER : MAT_CABLE);
  m.castShadow = !chantier; m.userData.propre = false; // (matériau partagé : ne pas le libérer avec la ligne)
  return m;
}

/** n particules lumineuses (courant, eau qui coule) : des boules de rayon 0,55 qui brillent la nuit et dans le halo du moteur.
 *  Couleur commune, ou par instance (setColorAt) si couleur est omise. */
export function particules(n, couleur = 0xffffff) {
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false }), Math.max(1, n));
  m.count = n; m.frustumCulled = false; m.castShadow = m.receiveShadow = false;
  return m;
}

/** Le matériau d'une conduite d'une couleur (un par tronçon : le jeu le teinte selon l'état, la vétusté). */
export const matTuyau = couleur => toon(couleur, { roughness: 0.55 });
const MAT_REGARD = toon(0xe4e8ea, { roughness: 0.6 });
/** Un tronçon de conduite droit de A à B (Vector3), de rayon ray. */
export function tuyau(A, B, ray, mat) {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, ray, 10), mat); m.castShadow = m.receiveShadow = true; return m;
}
/** Le coude arrondi d'un virage, en P. */
export function coude(P, ray, mat) { const m = new THREE.Mesh(new THREE.SphereGeometry(ray, 12, 8), mat); m.position.copy(P); m.castShadow = true; return m; }
/** Le regard d'un embranchement ou d'un bout de conduite, en P : un cylindre clair, plus large que le tuyau. */
export function regard(P, ray) { const m = new THREE.Mesh(new THREE.CylinderGeometry(ray * 1.6, ray * 1.6, ray * 2.4, 12), MAT_REGARD); m.position.copy(P); m.castShadow = true; return m; }

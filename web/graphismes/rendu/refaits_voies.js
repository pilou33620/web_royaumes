// Lot « voies » (quatrième passe) : les chaussées, les flaques, l'écume, les ailes de moulin et l'étoffe des drapeaux que routes.js,
// boue.js, eau.js et monde.js dessinaient à la façon de web_engine, rendus à la manière du moteur. Unités du plateau (1 = une case,
// comme le moteur).
// (Ne dépend que du moteur : s'importe dans Node pour être vérifié.)
import * as THREE from '../three/three.module.js';
import { surfaceMaterial, patchSurface } from '../engine/shared.js';
import { geoDe } from '../engine/models.js';

// ------------------------------------------------------------------ chaussées : le ruban de la classe Roads (../engine/Buildings.js)
// Par niveau de route : [chaussée, liseré, pointillés]. Le chemin de terre du moteur est nu ; les routes pavées prennent les teintes
// des rues de Liaisons.js et un liseré de bordure ; la route empierrée, la teinte « asph » sur l'herbe, ses liserés et ses pointillés.
const REVETEMENT = { 1: [0xb39a72], 2: [0xb0a690, 0x8f876f], 3: [0xb3ad9e, 0xe6dfcc], 4: [0xc4b596, 0xf4efe6], 5: [0x807b76, 0xd8a070, 0xf4efe6] };
const _c = new THREE.Color();
const geometrie = (P, C) => {
  const g = new THREE.BufferGeometry(), N = new Float32Array(P.length); for (let k = 1; k < N.length; k += 3) N[k] = 1; // (à plat : la normale vers le haut, comme Roads)
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  return g;
};
const tris = (B, col, ...pts) => { _c.set(col); for (const p of pts) { B.P.push(p[0], p[1], p[2]); B.C.push(_c.r, _c.g, _c.b); } };
const perp = (pts, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
// une bande le long de pts ([x, z, y]), entre les décalages w0 et w1 de part et d'autre du tracé, relevée de dy
function bande(B, pts, w0, w1, dy, col) {
  let prev = null;
  pts.forEach((p, i) => {
    const [nx, nz] = perp(pts, i), y = (p[2] ?? 0) + dy, cur = [[p[0] + nx * w1, y, p[1] + nz * w1], [p[0] + nx * w0, y, p[1] + nz * w0]];
    if (prev) tris(B, col, prev[0], cur[0], prev[1], prev[1], cur[0], cur[1]);
    prev = cur;
  });
}
// le point du tracé à l'abscisse s (pour les pointillés, espacés régulièrement quel que soit le découpage du tracé)
function abscisses(pts) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { L: cum[cum.length - 1], at(s) { let i = 1; while (i < pts.length - 1 && cum[i] < s) i++; const a = pts[i - 1], b = pts[i], t = Math.max(0, Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1))), ya = a[2] ?? 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ya + ((b[2] ?? 0) - ya) * t]; } };
}
/** Le ruban d'une chaussée de niveau n (1 terre … 5 empierrée) et de demi-largeur w le long de pts ([x, z, y]) : la chaussée, ses
 *  deux liserés et, au niveau 5, les pointillés de l'axe. Une géométrie à couleurs par sommet, pour un lot (L.g). */
export function chausseeRefaite(pts, n, w) {
  const B = { P: [], C: [] }, [sol, lisere, peinture] = REVETEMENT[n] || REVETEMENT[1];
  bande(B, pts, -w, w, 0, sol);
  if (lisere !== undefined && pts.length > 1) { bande(B, pts, w * 0.72, w * 0.9, 0.002, lisere); bande(B, pts, -w * 0.9, -w * 0.72, 0.002, lisere); }
  if (peinture !== undefined && pts.length > 1) {
    const k = w / 0.17, A = abscisses(pts); // (les mesures de Roads, à l'échelle de cette chaussée)
    for (let s = 0.08 * k; s + 0.09 * k < A.L; s += 0.22 * k) bande(B, [A.at(s), A.at(s + 0.09 * k)], -0.012 * k, 0.012 * k, 0.002, peinture);
  }
  return geometrie(B.P, B.C);
}
/** Le disque de chaussée d'un carrefour (trois branches et plus) ou d'un bout de route, comme Roads : rond, posé en (x, y, z). */
export function carrefourRefait(x, y, z, n, w, branches) {
  const B = { P: [], C: [] }, r = branches >= 3 ? w * 1.4 : w, sol = (REVETEMENT[n] || REVETEMENT[1])[0];
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, b = a + Math.PI / 8; tris(B, sol, [x, y, z], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r]); }
  return geometrie(B.P, B.C);
}
/** Le matériau des chaussées : celui de Roads (neige, sol mouillé et flaques du moteur, ombres des nuages, brouillard de guerre) ;
 *  boue.js en règle la couleur (boue, pavé mouillé, teinte des vues). */
export const matChaussee = () => surfaceMaterial({ snow: true, roughness: 0.95 });

// ------------------------------------------------------------------ flaques et traces (boue.js)
/** Une flaque de rayon 1 environ, à plat : trois nappes qui se recouvrent (boue.js l'étire par instance). */
export const flaqueRefaite = () => geoDe(g => { g.cyl(1, 1, 0.002, 12, 0xffffff); g.cyl(0.62, 0.62, 0.002, 10, 0xffffff, { x: 0.6, z: 0.3 }); g.cyl(0.5, 0.5, 0.002, 9, 0xffffff, { x: -0.55, z: -0.45 }); });
/** L'empreinte ronde des traces de boue (rayon 1, étirée par instance). */
export const disqueRefait = () => geoDe(g => g.cyl(1, 1, 0.002, 12, 0xffffff));
/** L'eau des flaques : celle des rivières du moteur (Rivers.js : lisse, opaque), troublée d'un tiers par la terre de la route. */
export const matFlaque = () => patchSurface(new THREE.MeshStandardMaterial({ color: 0x5f9cb1, roughness: 0.18, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { snow: false });

// ------------------------------------------------------------------ écume (eau.js) : les particules « foam » du moteur, comme ses sillages (Vehicles.js)
/** Une tache d'écume de rayon r en (x, y, z) du monde ; P : les particules du moteur (moteur.particles). */
export function ecume(P, x, y, z, r = 0.04) {
  if (!P?.enabled) return;
  const s = P.systems[0], i = s.next, k = Math.min(1, r / 0.14);
  P.emit('foam', x, y, z);
  // shortcut: la taille et la dérive de la particule sont réglées après coup dans les tableaux de Particles (emit ne prend pas de taille) ; à remplacer si le moteur gagne un type d'écume fine
  s.s0[i] = r * 1.2; s.s1[i] = r * 3; s.vel[i * 3] *= k; s.vel[i * 3 + 2] *= k;
}

// ------------------------------------------------------------------ pièces de monde.js
/** Les ailes du moulin du moteur (Empire.js, moulin) : quatre bras et leurs toiles dans le plan xy, l'axe à l'origine. */
export const ailesRefaites = () => geoDe(g => {
  for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2; g.box(0.014, 0.4, 0.008, 0x8b5a2b, { rz: a }); g.box(0.07, 0.3, 0.004, 0xe9dcc0, { x: -Math.sin(a) * 0.24 + Math.cos(a) * 0.04, y: Math.cos(a) * 0.24 + Math.sin(a) * 0.04, rz: a }); }
  g.cyl(0.02, 0.02, 0.02, 8, 0x6b4423, { rx: Math.PI / 2, z: -0.01 }); // le moyeu
});
/** L'étoffe d'un drapeau comme celle du moteur (Empire.js, drapeau) : trois bandes rigides le long de +x depuis la hampe, la couleur
 *  du camp de part et d'autre d'une bande blanche ; 0,22 de long, 0,13 de haut, centrée en hauteur. Une géométrie neuve par drapeau. */
export const etoffeRefaite = couleur => geoDe(g => { const c = new THREE.Color(couleur).getHex(); for (let k = 0; k < 3; k++) g.box(0.0733, 0.13, 0.004, k === 1 ? 0xf4efe6 : c, { x: 0.0367 + k * 0.0733, y: -0.065 }); });

// Lot « plateau » (quatrième passe) : ce que plateau.js posait encore sur les cases à la façon de web_engine — massifs, gisements,
// parcellaire des champs, bras de mer — dessiné avec la géométrie du moteur (Geo), dans les proportions de ses modèles (MODELS.champ,
// MODELS.mine, les placettes de Liaisons.js, les rubans de Rivers.js). Unités du plateau : celles du moteur (1 = le rayon d'une case).
// (Ne dépend que du moteur : s'importe dans Node pour être vérifié.)
import * as THREE from '../three/three.module.js';
import { geoDe, PAL, WOOD } from '../engine/models.js';

/** Une géométrie du moteur (dessin(g) sur un Geo) ajoutée à un lot du plateau, tournée de ry et posée en (x, y, z). */
export function poseP(L, dessin, x = 0, y = 0, z = 0, ry = 0) { const g = geoDe(dessin); if (ry) g.rotateY(ry); L.g.push(g.translate(x, y, z)); }

// ── Massif d'une case de montagne : trois pics à facettes (roche en trois tons, comme le massif de MODELS.mine), leur calotte de
// neige (bas : la part du pic qui reste nue, plus petite l'hiver), un contrefort et des blocs éboulés au pied.
const ROCHES = [0x8f8478, 0x7a6f66, 0x857a6e], PICS = [[0, -0.05, 1.15], [-0.38, 0.12, 0.72], [0.36, 0.2, 0.62]];
export function massif(g, rnd, bas) {
  PICS.forEach(([x, z, k], j) => {
    const s = k * 0.11, r = 5.6 * s, h = 9.5 * s, ry = rnd() * 6, hn = h * (1 - bas);
    g.cone(r, h, 6, (a, b, c, f) => ROCHES[(f + j) % 3], { x, z, ry });
    g.cone(r * (1 - bas) * 1.08, hn, 6, (a, b, c, f) => f % 2 ? PAL.white : 0xe7edf2, { x, y: h - hn + 0.002, z, ry });
    g.add(new THREE.DodecahedronGeometry(r * 0.3), ROCHES[(j + 1) % 3], { x: x + Math.cos(ry) * r * 0.5, y: r * 0.42, z: z + Math.sin(ry) * r * 0.5, sy: 1.4, ry }); // contrefort
  });
  for (let k = 0; k < 4; k++) { const a = rnd() * 6.28, d = 0.56 + rnd() * 0.14, r = 0.05 + rnd() * 0.05; g.add(new THREE.DodecahedronGeometry(r), ROCHES[k % 3], { x: Math.cos(a) * d, y: r * 0.45, z: Math.sin(a) * d, sy: 0.85, ry: rnd() * 3 }); }
}

// ── Gisement : un affleurement (deux blocs de roche) et son minerai, à la manière de la mine du moteur — pierre de taille en blocs
// équarris, fer en rognons rouille, charbon en tas noir, or en pépites à facettes ; un pic de mineur planté à côté.
export function gisement(g, type, rnd) {
  for (let k = 0; k < 2; k++) { const r = 0.07 + rnd() * 0.035; g.add(new THREE.DodecahedronGeometry(r), ROCHES[k], { x: (k - 0.5) * 0.12, y: r * 0.45, z: (rnd() - 0.5) * 0.08, sy: 0.85, ry: rnd() * 3 }); }
  const ou = k => ({ x: (rnd() - 0.5) * 0.26, z: 0.07 + (rnd() - 0.5) * 0.14, ry: rnd() * 3 });
  if (type === 'pierre') for (let k = 0; k < 3; k++) g.box(0.07, 0.04, 0.05, k % 2 ? 0xbcb6a8 : 0xd0cbbf, k === 2 ? { x: 0.01, y: 0.04, z: 0.1, ry: 0.4 } : { x: (k - 0.5) * 0.085, z: 0.1, ry: k * 0.2 });
  else if (type === 'charbon') { g.cone(0.085, 0.05, 7, 0x2e2e33, { z: 0.09 }); for (let k = 0; k < 4; k++) g.add(new THREE.DodecahedronGeometry(0.024), k % 2 ? 0x3d3a44 : 0x26262b, { ...ou(k), y: 0.016 }); }
  else if (type === 'or') for (let k = 0; k < 5; k++) g.add(new THREE.OctahedronGeometry(0.026), k % 2 ? 0xf0c43a : 0xe2b84a, { ...ou(k), y: 0.03, sy: 1.6, rz: (rnd() - 0.5) * 0.7 });
  else for (let k = 0; k < 4; k++) g.add(new THREE.DodecahedronGeometry(0.04), type === 'fer' ? (k % 2 ? 0xb0603a : 0x8a4a2e) : 0x9c9c94, { ...ou(k), y: 0.02, sy: 0.8 });
  g.seg([-0.15, 0, 0.12], [-0.11, 0.1, 0.1], 0.004, WOOD); g.box(0.07, 0.008, 0.01, PAL.dark, { x: -0.11, y: 0.096, z: 0.1, rz: -0.35 }); // le pic
}

// ── Champs (repère de la case : x le long des parcelles) : la parcelle est une planche de culture bombée de trois billons, comme le
// champ du moteur ; haie de buis à portillon au bout du parcellaire, meule ronde à chapeau, épouvantail des placettes du moteur.
const _c = new THREE.Color();
export function parcelle(g, x, z, W, D, col, billons = true) {
  g.box(W, 0.03, D, col, { x, z });
  if (billons) { const c = _c.set(col).multiplyScalar(0.8).getHex(); for (const k of [-1, 0, 1]) g.box(W * 0.92, 0.008, D / 6, c, { x, y: 0.03, z: z + k * D / 3 }); }
}
export function haie(g, z, L) {
  for (const s of [-1, 1]) { g.box(L * 0.42, 0.035, 0.026, 0x4f8a3a, { x: s * L * 0.29, z }); g.box(0.012, 0.045, 0.012, WOOD, { x: s * L * 0.07, z }); }
  g.box(L * 0.14, 0.006, 0.006, WOOD, { y: 0.03, z }); // le portillon
}
export function meule(g, x, z) { g.cyl(0.05, 0.056, 0.05, 8, 0xd8b85a, { x, z }); g.cone(0.064, 0.06, 8, 0xe3c75b, { x, y: 0.05, z }); g.ball(0.012, 0xc9a24a, { x, y: 0.11, z }); }
export function epouvantail(g, x, z) {
  g.box(0.008, 0.11, 0.008, 0x7a5236, { x, z }); g.box(0.08, 0.008, 0.008, 0x7a5236, { x, y: 0.07, z });
  g.box(0.035, 0.04, 0.014, 0xb8453a, { x, y: 0.04, z }); g.ball(0.017, 0xe3c75b, { x, y: 0.12, z }); g.cone(0.024, 0.02, 6, 0x6b3a32, { x, y: 0.13, z });
}

// ── Bras de mer : les rubans de Rivers.js (position, normale vers le haut, aFlow = [distance le long du courant, côté ±1] que lit
// le matériau d'eau du moteur : reflets qui courent, écume des rives). R : { P: [], F: [] } ; pts : [x, z, y] ; larg : une par point.
export function rubanFlot(R, pts, larg) {
  const perp = k => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
  for (let i = 0, f = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], pa = perp(i), pb = perp(i + 1), wa = larg[i], wb = larg[i + 1], f1 = f + Math.hypot(b[0] - a[0], b[1] - a[1]);
    R.P.push(a[0] + pa[0] * wa, a[2], a[1] + pa[1] * wa, b[0] + pb[0] * wb, b[2], b[1] + pb[1] * wb, a[0] - pa[0] * wa, a[2], a[1] - pa[1] * wa,
      a[0] - pa[0] * wa, a[2], a[1] - pa[1] * wa, b[0] + pb[0] * wb, b[2], b[1] + pb[1] * wb, b[0] - pb[0] * wb, b[2], b[1] - pb[1] * wb);
    R.F.push(f, 1, f1, 1, f, -1, f, -1, f1, 1, f1, -1); f = f1;
  }
}
/** Le maillage des rubans de R dans le matériau mat ; teinte : la couleur des sommets (le sable des berges du moteur). */
export function mailleFlot(R, mat, teinte = null) {
  const g = new THREE.BufferGeometry(), n = R.P.length / 3, N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) N[i * 3 + 1] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(R.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(R.F, 2));
  if (teinte != null) { const K = new Float32Array(n * 3), c = _c.set(teinte); for (let i = 0; i < n; i++) c.toArray(K, i * 3); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

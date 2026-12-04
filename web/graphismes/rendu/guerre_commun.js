// Ce que partagent la marine, les sièges et l'espionnage : écume des sillages, éclairs des canons,
// gerbes des boulets (particules du moteur), langues de feu et médaillons (lueur du moteur), pavillons qui claquent au vent,
// petits calculs de cases.
import { THREE, scene, moteur, posCase, chaqueImage } from './scene.js';
import { toon, MAT, lot, fusion } from './toon.js';
import { LUEUR } from '../engine/Maquette.js';
import { langues, etoffe, onduler, signe } from './refaits_guerre.js';
import { fantassin, PALIERS } from './modeles.js';
import { carte } from './plateau.js';
import { climat } from './vie.js';

export const MER = -0.15;
export const lisse = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export const franchit = (a, b, x) => a < x && b >= x; // un instant x passé entre deux images
export const capVers = (dx, dz) => Math.atan2(dx, dz); // pour un modèle qui regarde +z
export const capX = (dx, dz) => -Math.atan2(dz, dx); // pour un modèle qui regarde +x (les navires)
const _v = new THREE.Vector3();
/** Un point local d'un objet, dans le repère des jeux (le groupe scene, que le moteur porte à −MER : ce qu'attendent fumées, éclairs, cordages). */
export const versMonde = (o, x, y, z) => { o.updateMatrixWorld(true); return scene.worldToLocal(_v.set(x, y, z).applyMatrix4(o.matrixWorld)).clone(); };

// ------------------------------------------------------------------ cases
/** La case est-elle de l'eau (profond, haut-fond, lac) ? */
export const eau = i => { const C = carte(); return !!C && i >= 0 && C.terrain[i] < 3; };
const cube = i => { const { c, r } = posCase(i), x = c - (r - (r & 1)) / 2; return [x, -x - r, r]; };
/** Distance en cases entre deux cases. */
export function ecart(a, b) { const A = cube(a), B = cube(b); return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2])); }
export { rayon } from './scene.js';  // les cases à au plus r pas de i (dans scene.js : le brouillard s'en sert sans la guerre)
/** Tracé lissé (Chaikin) d'une suite de points [x, z] : position et cap (modèle face à +x) à une distance donnée. */
export function cheminLisse(pts, iter = 2) {
  for (let it = 0; it < iter; it++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]); } q.push(pts[pts.length - 1]); pts = q; }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const long = cum[cum.length - 1];
  const en = sd => {
    if (pts.length < 2) return { x: pts[0][0], z: pts[0][1], cap: 0 };
    sd = Math.max(0, Math.min(long - 1e-4, sd)); let i = 0; while (i < cum.length - 2 && cum[i + 1] < sd) i++;
    const f = (sd - cum[i]) / ((cum[i + 1] - cum[i]) || 1);
    return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, z: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, cap: capX(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) };
  };
  return { en, long };
}

// ------------------------------------------------------------------ particules du moteur (Particles.js), à l'échelle des jeux
/** Une particule du moteur en (x, y, z) du repère des jeux, réduite de k (taille et élan : les types du moteur sont taillés pour ses
 *  usines et son volcan), poussée de (vx, vy, vz) ; vie : facteur de sa durée. */
export function particule(type, x, y, z, k = 1, vx = 0, vy = 0, vz = 0, vie = 1) {
  const P = moteur.particles; if (!P?.enabled) return;
  const [A, B] = P.systems, a = A.next, b = B.next;
  P.emit(type, x, y - MER, z);
  const s = A.next !== a ? A : B, i = s === A ? a : b, j = i * 3; // (la case que le moteur vient d'écrire)
  s.vel[j] = s.vel[j] * k + vx; s.vel[j + 1] = s.vel[j + 1] * k + vy; s.vel[j + 2] = s.vel[j + 2] * k + vz;
  s.s0[i] *= k; s.s1[i] *= k; s.life[i] *= vie;
}
// ------------------------------------------------------------------ écume des sillages : l'écume du moteur (celle de ses bateaux)
export function ecume(x, z, k = 0.32, vie = 1.6) { particule('foam', x, MER + 0.02, z, k * 1.2, 0, 0, 0, vie / 2); }

// ------------------------------------------------------------------ éclairs des canons (flamme du moteur, brève) et gerbes des boulets (gouttes et écume)
export function eclat(p, fort = 1) { for (let n = fort > 1 ? 2 : 1; n--;) particule('fire', p.x, p.y, p.z, 0.3 * Math.min(fort, 1.6), 0, 0.48 * Math.min(fort, 1.6), 0, 0.5); } // (vy : la flamme du moteur tombe, celle-ci reste à la bouche)
export function gerbe(x, z, h = 1) {
  for (let n = 0; n < 6; n++) particule('bounce', x, MER + 0.01, z, 0.45, 0, 0.75 * h, 0, 1.4);
  for (let n = 0; n < 2; n++) particule('splash', x, MER + 0.03, z, 0.9, 0, 0.3 * h, 0, 2); particule('foam', x, MER + 0.02, z, 0.5);
}

// ------------------------------------------------------------------ feu : trois langues de flamme (lueur du moteur), animées, et leurs braises
const feux = new Set(), _f = new THREE.Vector3();
/** Un feu posé dans parent (invisible au départ) ; animé tant qu'il est visible (auto faux : l'appelant appelle animFeu). */
export function feu(parent, x, y, z, s = 1, auto = true) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
  langues().forEach((geo, i) => { const c = new THREE.Mesh(geo, LUEUR); c.position.set([0, 0.18, -0.15][i], 0, [0, 0.1, -0.12][i]); g.add(c); });
  parent.add(g); g.visible = false; if (auto) feux.add(g);
  return g;
}
/** Les langues dansent ; de temps en temps une braise du moteur s'en échappe, à la taille du feu. */
export function animFeu(g, t) {
  g.children.forEach((c, i) => c.scale.set(1 + Math.sin(t * 13 + i) * 0.2, 1 + Math.sin(t * 17 + i * 2) * 0.3, 1 + Math.cos(t * 11 + i) * 0.2));
  if (Math.random() < 0.06) { const k = _f.setFromMatrixColumn(g.matrixWorld, 1).length(), p = scene.worldToLocal(g.getWorldPosition(_f)); particule('ember', p.x, p.y + k * 0.4, p.z, Math.min(1, k * 1.1), 0, 0, 0, 0.6); }
}
/** Oublie un feu (son parent est jeté) ; les géométries des flammes sont partagées et restent. */
export const oublierFeu = g => feux.delete(g);

// ------------------------------------------------------------------ médaillons face à la caméra (« ! », étoile des plans volés)
const SIGNES = {};
/** Un médaillon du genre '!' ou 'etoile' (géométrie partagée, lueur du moteur), large de taille, caché au départ ; rien à libérer. */
export function pastille(genre, taille = 0.13) {
  const s = new THREE.Mesh(SIGNES[genre] ||= signe(genre), LUEUR);
  s.scale.setScalar(taille); s.renderOrder = 10; s.visible = false;
  s.onBeforeRender = (r, sc, camera) => s.quaternion.copy(camera.quaternion); // (son parent n'est pas tourné)
  return s;
}

/** Le fond rond d'une pastille dessinée sur un canevas 96 × 96. */
export const rond = (g, fond) => { g.fillStyle = fond; g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#24180f'; g.stroke(); };

// ------------------------------------------------------------------ pavillons : étoffes partagées par taille, ondulées une fois par image
const PAVS = new Map(), MATS_PAV = new Map();
function geoPav(w, h) {
  const k = w + 'x' + h;
  let g = PAVS.get(k);
  if (!g) { g = etoffe(w, h); g.userData.partage = true; PAVS.set(k, g); }
  return g;
}
/** Le matériau d'un pavillon : celui du moteur, à la couleur du royaume (les lés de l'étoffe la nuancent). */
export function matPav(col) {
  const k = String(col);
  let m = MATS_PAV.get(k);
  if (!m) { m = toon(new THREE.Color(col), { vertexColors: true }); MATS_PAV.set(k, m); }
  return m;
}
/** Un pavillon (étoffe qui flotte vers +x local) posé dans parent. */
export function drapeau(parent, col, x, y, z, w = 1.3, h = 0.85, ry = 0) {
  const m = new THREE.Mesh(geoPav(w, h), matPav(col));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; parent.add(m);
  return m;
}

// ------------------------------------------------------------------ soldats à pied (modèle de l'armée, face à +z), géométries partagées
const cacheSol = new Map();
export function soldat(parent, roy, palier, genre = 'ligne', ech = 0.045) {
  const cle = `${roy}|${palier}|${genre}`;
  let r = cacheSol.get(cle);
  if (!r) { const L = lot(); fantassin(L, PALIERS[palier] || PALIERS[0], 0, 0, roy, genre); r = fusion(L.g); cacheSol.set(cle, r); }
  const g = new THREE.Group(); g.add(new THREE.Mesh(r, MAT));
  g.scale.setScalar(ech); parent.add(g);
  return g;
}

// ------------------------------------------------------------------ animation commune
chaqueImage((dt, t) => {
  const ve = climat.vent || 0.3;
  for (const g of PAVS.values()) onduler(g, t * (5 + ve * 6), 0.16);
  for (const g of feux) if (g.visible) animFeu(g, t);
});

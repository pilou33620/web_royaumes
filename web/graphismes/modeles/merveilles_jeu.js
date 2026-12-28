// ─────────────────────────────────────────────────────────────
//  Les merveilles du jeu (règles : src/ville/merveilles.js) : leurs types au catalogue du moteur (moderne_q_<id>), et leur chantier qu'on voit
//  monter. L'état du quartier (ETATS, Quartiers.js) dit l'étape : ETAPE_ETAT ; le même dessin est coupé à la hauteur atteinte, une dalle de
//  béton par-dessus, des échafaudages autour des masses, une grue. En ajouter une : une ligne dans JEU.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CATALOG } from '../engine/Buildings.js';
import { MODELS } from '../engine/models.js';
import '../engine/Quartiers.js'; // (les quartiers, inscrits avant)
import { MERVEILLES } from './merveilles.js';
import { createPlan, disque } from './quartiers/villes_plan.js';

/** L'état du quartier à chaque étape (de 1 à 4), puis achevée : 'friche' ne sert à rien d'autre pour une merveille. */
export const ETAPE_ETAT = ['chantier', 'niveau1', 'niveau2', 'friche', 'niveau3'];
const ETAPES = { 4: 0.05, 1: 0.36, 2: 0.7, 6: 1 }; // (par it.variant + 1 : la hauteur bâtie, de 0 à 1)
/** o : ce que villes_plan.js pose dessous ; base : la hauteur où commence le bâti (un rocher) ; engin : le type du moteur dont elle suit les règles de pose. */
const TERRE = [[[-1.3, -1.3], [1.3, -1.3], [1.3, 0.14], [-1.3, 0.14]]];
const JEU = {
  louvre: { o: { rue: true } }, observatoire: { o: { rue: true } }, iter: { o: { rue: true } },
  pontdugard: { o: { nu: true }, def: { nu: true, traverse: false, liens: false } },
  millau: { o: { nu: true }, def: { nu: true, pont: true, traverse: false, liens: false } },
  phare: { o: { cote: true, terre: TERRE }, base: 0.14, def: { rule: 'coast', quai: 0, traverse: false, liens: false } },
};
for (const [id, { def }] of Object.entries(JEU)) { const t = `moderne_q_${id}`; CATALOG[t] = { ...CATALOG.moderne_q_parc, name: MERVEILLES[id].nom, quartier: id, merveille: true, ...def }; MODELS[t] = MODELS.moderne_q_parc; } // (sans src/modeles, un parc)

const Y = 0.026, BETON = 0xc4beb2, ACIER = 0xb4bac2, PLANCHE = 0xd0a060, JAUNE = 0xf2c23a;
/** L'enveloppe convexe d'une suite de points [x, z]. */
function enveloppe(P) {
  const s = P.map((p) => p.map((x) => Math.round(x * 2e3) / 2e3)).sort((a, b) => a[0] - b[0] || a[1] - b[1]), demi = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return [...demi(s), ...demi(s.reverse())];
}
/** Coupe le bâti à la hauteur yc : rend les masses qui dépassaient [x0, z0, x1, z1]. */
function couper(b, yc, colorize) {
  const masses = [], dalles = [];
  for (const [mat, L] of Object.entries(b.buckets)) b.buckets[mat] = L.filter((g) => {
    if (g.userData.intact) return true;
    g.computeBoundingBox(); const { min, max } = g.boundingBox; if (max.y <= yc + 0.012) return true;
    if (max.x - min.x > 0.025 && max.z - min.z > 0.025 && min.y < yc) masses.push([min.x, min.z, max.x, max.z]);
    if (min.y >= yc - 0.004) return false;
    const A = ['position', 'normal', 'color'].map((k) => g.attributes[k].array), out = [[], [], []], bord = [], mettre = (V) => { for (const q of V) q.forEach((x, k) => out[k].push(...x)); };
    for (let i = 0; i < A[0].length; i += 9) {
      const S = [0, 3, 6].map((o) => A.map((a) => [a[i + o], a[i + o + 1], a[i + o + 2]])), q = [];
      S.forEach((a, k) => { const c = S[(k + 1) % 3], da = yc - a[0][1], dc = yc - c[0][1]; if (da >= 0) q.push(a); if (da * dc < 0) { const f = da / (da - dc), m = a.map((x, n) => x.map((y, j) => y + (c[n][j] - y) * f)); q.push(m); bord.push([m[0][0], m[0][2]]); } });
      if (q.length > 2) mettre(q.length === 3 ? q : [q[0], q[1], q[2], q[0], q[2], q[3]]);
    }
    if (!out[0].length) return false;
    ['position', 'normal', 'color'].forEach((k, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(out[n], 3))); g.boundingBox = null;
    if (bord.length > 5 && mat !== 'glass' && mat !== 'water') dalles.push(enveloppe(bord));
    return true;
  });
  for (const k of ['winWarm', 'neonGold']) if (b.buckets[k]) { b.buckets.solid.push(...b.buckets[k]); delete b.buckets[k]; } // (pas encore l'électricité)
  for (const k in b.buckets) if (!b.buckets[k].length) delete b.buckets[k];
  for (const [i, P] of dalles.entries()) if (P.length > 2) { const p = [], y = yc - 0.0004 * (i % 9); for (let k = 1; k < P.length - 1; k++) for (const [x, z] of [P[0], P[k + 1], P[k]]) p.push(x, y, z); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); b.add('solid', colorize(g, BETON)); } // (un cheveu entre deux dalles : elles ne scintillent pas)
  return masses;
}
/** Les masses qui se touchent n'en font qu'une (sauf autour d'une cour) ; les plus grandes d'abord. */
function reunir(l, e = 0.02) {
  const aire = (q) => (q[2] - q[0]) * (q[3] - q[1]);
  const m = []; for (let a of l) { for (let k = 0; k < m.length; k++) { const c = m[k]; if (a[0] < c[2] + e && c[0] < a[2] + e && a[1] < c[3] + e && c[1] < a[3] + e) { const u = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]; if (aire(u) > 1.3 * (aire(a) + aire(c))) continue; a = u; m.splice(k, 1); k = -1; } } m.push(a); }
  return m.sort((a, b) => aire(b) - aire(a));
}
/** L'étape en cours d'un chantier : le dessin coupé, puis ce que les ouvriers ont apporté. */
function chantier(v, dessin, part, base, colorize) {
  const arbres = [], w = { ...v, mobile() {}, tournant() {}, remplir: (...a) => arbres.push(a) }; dessin(w);
  const bati = Object.values(v.b.buckets).flat().filter((g) => !g.userData.intact); let haut = 0; for (const g of bati) { g.computeBoundingBox(); haut = Math.max(haut, g.boundingBox.max.y); }
  const y0 = Y + base, H = haut - y0, yc = y0 + H * part, T = v.T(0, 0, 0, 1, 0), L = part < 1 ? reunir(couper(v.b, yc, colorize)) : reunir(bati.map((g) => g.boundingBox).filter((q) => q.max.y > y0 + H * 0.4 && q.max.x - q.min.x > 0.025 && q.max.z - q.min.z > 0.025).map((q) => [q.min.x, q.min.z, q.max.x, q.max.z]));
  if (part < 0.1) for (const g of bati) { const { min, max } = g.boundingBox || (g.computeBoundingBox(), g.boundingBox); if (max.y > 0.025 && max.y < Y + 0.012 && max.x - min.x > 0.08 && max.x - min.x < 1.58) { const c = g.attributes.color, t = new THREE.Color(0x9c8260); for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.3 + t.r * 0.7, c.getY(i) * 0.3 + t.g * 0.7, c.getZ(i) * 0.3 + t.b * 0.7); } } // (tout le terrain est en terre battue)
  // les échafaudages : des montants tout autour, un plancher tous les deux étages
  const sol = w.solChantier || (() => 0), pied = (base ? y0 : Y) - 0.004, sommet = part < 1 ? Math.max(yc + 0.03, pied + 0.05) : y0 + H * 0.62;
  for (const [a, c, d, f] of L.slice(0, 6)) { const e = 0.014, [x0, z0, x1, z1] = [a - e, c - e, d + e, f + e], cote = (X0, Z0, X1, Z1) => { const l = Math.hypot(X1 - X0, Z1 - Z0), n = Math.max(1, Math.round(l / 0.07)), plat = Z0 === Z1; for (let i = 0; i < n; i++) T.box(0.0035, sommet - pied, 0.0035, ACIER, { x: X0 + ((X1 - X0) * i) / n, y: pied, z: Z0 + ((Z1 - Z0) * i) / n }); for (let y = pied + 0.05; y < sommet; y += 0.05) T.box(plat ? l : 0.012, 0.003, plat ? 0.012 : l, PLANCHE, { x: (X0 + X1) / 2, y, z: (Z0 + Z1) / 2 }); };
    cote(x0, z0, x1, z0); cote(x1, z0, x1, z1); cote(x1, z1, x0, z1); cote(x0, z1, x0, z0); }
  // la grue, au plus près de l'ouvrage ; les cabanes, le camion et les tas là où c'est libre
  const place = (r, d0, n) => { const l = []; for (let x = -0.62; x <= 0.62; x += 0.04) for (let z = -0.66; z <= 0.66; z += 0.04) { const P = disque(x, z, r, 8); if (v.libre(P) && sol(x, z) < 0.03 && !L.some(([a, c, d, f]) => x > a - r && x < d + r && z > c - r && z < f + r)) l.push([Math.abs(Math.hypot(x, z) - d0), x, z]); } l.sort((a, b) => a[0] - b[0]); const o = []; for (const [, x, z] of l) if (o.length < n && o.every((p) => Math.hypot(p[0] - x, p[1] - z) > r * 2)) { o.push([x, z]); v.reserver(disque(x, z, r, 8)); } return o; };
  const [gx, gz] = place(0.045, 0.3, 1)[0] || [0.5, -0.3], gy = Y + sol(gx, gz), gh = Math.max(0.34, y0 + H + 0.09 - gy);
  T.box(0.07, 0.016, 0.07, BETON, { x: gx, y: gy - 0.006, z: gz }); for (const a of [-1, 1]) for (const c of [-1, 1]) T.box(0.004, gh, 0.004, JAUNE, { x: gx + a * 0.009, y: gy, z: gz + c * 0.009 }); for (let y = 0.02; y < gh; y += 0.026) T.box(0.021, 0.003, 0.021, JAUNE, { x: gx, y: gy + y, z: gz });
  v.tournant('grue', (G) => { G.box(0.5, 0.012, 0.012, JAUNE, { x: 0.15 }); G.box(0.05, 0.03, 0.03, 0x5a5a62, { x: -0.1, y: -0.012 }); G.box(0.02, 0.022, 0.024, 0xf4f1ea, { x: 0.018, y: -0.024 }); G.box(0.004, 0.06, 0.004, JAUNE, { y: 0.01 }); G.rod(0, 0.07, 0, 0.36, 0.012, 0, 0.0015, 0.0015, 0x4a4a52, { seg: 3 }); G.rod(0, 0.07, 0, -0.1, 0.012, 0, 0.0015, 0.0015, 0x4a4a52, { seg: 3 }); G.box(0.0025, 0.12, 0.0025, 0x4a4a52, { x: 0.29, y: -0.12 }); G.box(0.05, 0.01, 0.016, 0xc8623c, { x: 0.29, y: -0.13 }); }, gx, gy + gh, gz, gx * 9);
  place(0.06, 0.5, part < 1 ? 5 : 2).forEach(([x, z], i) => { const t = v.T(x, z, i * 1.3, 1, Y + sol(x, z)); if (i === 0) for (const k of [0, 1]) { t.box(0.07, 0.026, 0.03, k ? 0x5a86b8 : 0xf4f1ea, { y: k * 0.028 }); t.box(0.012, 0.012, 0.031, 0x3c4250, { x: 0.015, y: k * 0.028 + 0.009 }); } else if (i === 1) { t.box(0.05, 0.022, 0.026, JAUNE, { x: -0.01, y: 0.01 }); t.box(0.018, 0.024, 0.024, 0xf4f1ea, { x: 0.028, y: 0.006 }); for (const a of [-0.02, 0.026]) t.box(0.01, 0.01, 0.028, 0x2c2c30, { x: a }); } else if (i === 2) for (let k = 0; k < 6; k++) t.box(0.06, 0.007, 0.014, PLANCHE, { y: Math.floor(k / 2) * 0.008, z: (k % 2) * 0.016 }); else t.cone(0.045, 0.036, 8, i % 2 ? 0xb09068 : 0x9a8f80); });
  for (const a of arbres) v.remplir(...a);
}
/** Les constructeurs (comme ceux de quartiers_refaits.js) ; opts.niveau : it.variant + 1 ; opts.cours : le cours de la rivière, dans le repère du modèle ; opts.bouts : la hauteur des cases aux deux bouts d'un viaduc. */
export function creerMerveilles(cat) {
  const { centre } = createPlan(cat.kit, cat.makeLocal), out = {};
  for (const [id, { o, base = 0 }] of Object.entries(JEU)) {
    const m = MERVEILLES[id], f = (seed = 1, opts = {}) => { let route; const g = centre(id, (v) => { v.terre = !opts.cours; v.bouts = opts.bouts || [0, 0]; v.cours = opts.cours || [-0.87, -0.4, 0, 0.4, 0.87].map((z) => [0, z, -0.012, 0.13]); const part = ETAPES[opts.niveau]; if (part) chantier(v, m.dessin, part, base, cat.kit.colorize); else m.dessin(v); route = v.route; }, seed, opts, { ...o, sol: m.sol }); g.userData.route = route; return g; };
    out[id] = Object.assign(f, { refait: true, merveille: true, parNiveau: true, anneau: !!o.rue, cote: !!o.cote, nu: !!o.nu });
  }
  return out;
}

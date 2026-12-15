// ─────────────────────────────────────────────────────────────
//  Le quartier agricole moderne (QUARTIERS de Quartiers.js ; ses spécialités : specialites/agricole.js). Les six secteurs entre ses rues
//  sont des champs en trapèze bordés de haies, comme le bocage du décor des routes (Roads.decorer) : niveau 1 la campagne (corps de ferme
//  et grange, champs en lanières, un pré) ; niveau 2 l'agriculture moderne (grands champs réguliers, pivots d'irrigation, hangars à toit
//  solaire, silos) ; niveau 3 les fermes verticales (tours de verre végétalisées, serres en gradins, serres basses ; LED violettes la nuit).
//  Les cultures suivent la saison (CULTURES) : le quartier est réassemblé à chaque saison (setSaison → Buildings.resetModels), comme le
//  feuillage. Tracteurs et moissonneuses vont et viennent le long des sillons aux niveaux 1 et 2, sauf l'hiver.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { fromTris, geoDe, trajet, PAL } from './models.js';
import { CULTURES } from './Buildings.js';
import { SAISON } from './shared.js';

const T30 = Math.tan(Math.PI / 6), C30 = Math.cos(Math.PI / 6), APO = 0.69; // les champs s'arrêtent à 2 cm du liseré de la case (apothème 0,71)
const TERRE = 0x7a5a3a, HAIE = 0x4f7a32, VERRE = 0x9ccabe, VITRE = 0xb4dcd4, LED = 0x9a60ff, BLANC = 0xf4f4f0, TOLE = 0x9aa4ae, DALLE = 0xc9cbc0;
/** L'herbe des prés selon la saison (comme les prés du bocage) ; le sol de la case, un peu plus sombre. */
export const herbe = () => SAISON.v ? 0x9cc456 : 0xb8b07a;
export const solAgricole = () => SAISON.v ? 0x8fb35a : 0xa8a070;

/** Les engins, à l'échelle des voitures des quartiers (l'avant en +z) : tracteur et sa herse, moissonneuse et sa barre de coupe. */
const TRACTEUR = c => geoDe(g => {
  g.box(0.016, 0.012, 0.024, c, { y: 0.006, z: 0.006 }); g.box(0.017, 0.016, 0.014, 0x3a3f55, { y: 0.008, z: -0.01 }); g.box(0.019, 0.003, 0.016, c, { y: 0.024, z: -0.01 });
  for (const s of [-1, 1]) { g.cyl(0.01, 0.01, 0.006, 8, 0x2a2730, { x: s * 0.012, y: 0.01, z: -0.01, rz: Math.PI / 2 }); g.cyl(0.006, 0.006, 0.005, 6, 0x2a2730, { x: s * 0.01, y: 0.006, z: 0.014, rz: Math.PI / 2 }); }
  g.box(0.05, 0.006, 0.01, 0x6b6f75, { y: 0.002, z: -0.032 });
});
const MOISSONNEUSE = () => geoDe(g => {
  g.box(0.03, 0.026, 0.046, 0x3f9a3a, { y: 0.008 }); g.box(0.02, 0.016, 0.014, 0x9fdcea, { y: 0.034, z: 0.012 }); g.box(0.022, 0.003, 0.016, 0x3f9a3a, { y: 0.05, z: 0.012 });
  g.box(0.07, 0.01, 0.014, 0xe8c040, { y: 0.004, z: 0.032 }); g.box(0.004, 0.004, 0.036, 0x3f9a3a, { x: 0.017, y: 0.03, z: -0.004 });
  for (const s of [-1, 1]) g.cyl(0.011, 0.011, 0.007, 8, 0x2a2730, { x: s * 0.017, y: 0.011, z: 0.012, rz: Math.PI / 2 });
});

/** Le polygone convexe (u, v) coupé : ce qui reste du côté nu·u + nv·v ≤ d. */
const couper = (poly, nu, nv, d) => {
  const r = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], a = p[0] * nu + p[1] * nv - d, b = q[0] * nu + q[1] * nv - d;
    if (a <= 0) r.push(p);
    if (a * b < 0) { const t = a / (a - b); r.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return r;
};
/** La partie du polygone en deçà (cote < 0) ou au-delà (cote > 0) de u = uc. */
export const coupe = (poly, uc, cote) => cote < 0 ? couper(poly, 1, 0, uc) : couper(poly, -1, 0, -uc);
/** L'étendue en v du polygone à la hauteur u : [vmin, vmax]. */
const travers = (poly, u) => { const v = couper(couper(poly, 1, 0, u + 0.001), -1, 0, 0.001 - u).map(p => p[1]); return [Math.min(...v), Math.max(...v)]; };
/** Les rangs d'un polygone : lanières le long de (cos φ, sin φ), de largeur pas × k, tous les pas ; f(lanière, milieu [u, v], longueur, i). */
export function rangs(poly, phi, pas, f, k = 0.72) {
  const du = Math.cos(phi), dv = Math.sin(phi), t = poly.map(([u, v]) => v * du - u * dv), t1 = Math.max(...t);
  for (let d = Math.min(...t) + pas * (1 - k) / 2, i = 0; d < t1; d += pas, i++) {
    const b = couper(couper(poly, dv, -du, -d), -dv, du, d + pas * k);
    if (b.length < 3) continue;
    const l = b.map(([u, v]) => u * du + v * dv), l0 = Math.min(...l), l1 = Math.max(...l), c = d + pas * k / 2;
    f(b, [du * (l0 + l1) / 2 - dv * c, dv * (l0 + l1) / 2 + du * c], l1 - l0, i);
  }
}

/** Les outils de dessin des champs dans le modèle m (O : OUTILS de Quartiers.js), pour le quartier et ses spécialités. */
export function atelier(m, rng, O) {
  const { Y0 } = O, V = SAISON.v, B = m.body;
  /** Le secteur d'angle a (vers un coin de la case, entre deux rues) : P(u, v, y, dry), du repère du secteur (u vers le coin, v de côté ;
   *  le z local vers le coin) au monde, et poly, son champ : le pentagone (u, v) entre les deux rues (marges d0 près du carrefour, où les
   *  rues font un coude, et d1 au bord), de u0 jusqu'au bord de la case. */
  const secteur = (a, u0 = 0.27, d0 = 0.11, d1 = 0.065) => {
    const s = Math.sin(a), c = Math.cos(a), v0 = u0 * T30 - d0 / C30, u1 = (APO + 0.5 * d1 / C30) * C30, v1 = u1 * T30 - d1 / C30;
    return { a, P: (u, v, y = Y0, dry = 0) => ({ x: s * u + c * v, y, z: c * u - s * v, ry: a + dry }), poly: [[u0, -v0], [u1, -v1], [APO / C30, 0], [u1, v1], [u0, v0]] };
  };
  /** Le repère d'un bâtiment posé en (u, v) du secteur S, tourné de dry : (lx, lz, y) → { x, y, z, ry } (façade en −z local, vers le carrefour si dry = 0). */
  const T = (S, u, v, dry = 0) => { const s = Math.sin(dry), c = Math.cos(dry); return (lx = 0, lz = 0, y = Y0) => S.P(u - lx * s + lz * c, v + lx * c + lz * s, y, dry); };
  const penche = (p, rx) => ({ x: p.x, y: p.y, z: p.z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, p.ry, 0, 'YXZ')) });
  /** Un aplat à la hauteur y sur le polygone (u, v) du secteur S (champ, cour, pré). */
  const aplat = (S, poly, y, c) => {
    if (poly.length < 3) return;
    const W = poly.map(([u, v]) => { const p = S.P(u, v); return [p.x, y, p.z]; }), t = [];
    for (let i = 1; i < W.length - 1; i++) { const [a, b, d] = [W[0], W[i], W[i + 1]]; t.push(...((b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) > 0 ? [a, b, d] : [a, d, b])); }
    B.add(fromTris(t), c);
  };
  /** Un point au hasard dans le polygone, à marge du bord. */
  const dans = (poly, marge = 0.02) => {
    const n = poly.length, cu = poly.reduce((s, p) => s + p[0], 0) / n, cv = poly.reduce((s, p) => s + p[1], 0) / n, U = poly.map(p => p[0]), Vv = poly.map(p => p[1]);
    const ok = (u, v) => poly.every((p, i) => { const q = poly[(i + 1) % n], nu = q[1] - p[1], nv = p[0] - q[0], L = Math.hypot(nu, nv) || 1, s = (u - p[0]) * nu + (v - p[1]) * nv; return s * Math.sign((cu - p[0]) * nu + (cv - p[1]) * nv) / L >= marge; });
    for (let t = 0; t < 12; t++) { const u = Math.min(...U) + rng() * (Math.max(...U) - Math.min(...U)), v = Math.min(...Vv) + rng() * (Math.max(...Vv) - Math.min(...Vv)); if (ok(u, v)) return [u, v]; }
    return [cu, cv];
  };
  /** Un champ : la terre, puis des lanières le long de φ (les sillons) aux couleurs d'une culture de la saison ; rend le rang du milieu
   *  ([p, q] : ses deux bouts dans le monde), où passe un engin. */
  const champ = (S, poly, phi, pas = 0.04, cult = rng.pick(CULTURES[V])) => {
    if (poly.length < 3) return null;
    aplat(S, poly, Y0 + 0.003, TERRE);
    const l = []; rangs(poly, phi, pas, (b, c, L, i) => { aplat(S, b, Y0 + 0.007, cult[i % 2]); l.push([c, L]); });
    const [c, L] = l[l.length >> 1] || []; if (!c || L < 0.12) return null;
    const d = L / 2 - 0.04, du = Math.cos(phi) * d, dv = Math.sin(phi) * d;
    return [S.P(c[0] - du, c[1] - dv), S.P(c[0] + du, c[1] + dv)];
  };
  /** Une haie de (u0, v0) à (u1, v1), ponctuée d'arbres environ tous les pas (0 : sans arbres). */
  const haie = (S, [u0, v0], [u1, v1], pas = 0.1) => {
    const p = S.P(u0, v0), q = S.P(u1, v1), L = Math.hypot(q.x - p.x, q.z - p.z);
    B.box(0.014, 0.02, L, V ? HAIE : 0x5e6a40, { x: (p.x + q.x) / 2, y: Y0, z: (p.z + q.z) / 2, ry: Math.atan2(q.x - p.x, q.z - p.z) });
    if (pas) for (let t = 0.12 + rng() * 0.2; t < 0.95; t += pas / L + rng() * 0.25) O.arbre(m, p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t, 'moderne', rng, 1.3 + rng() * 0.5);
  };
  const arbre = (S, u, v, s = 1.4) => { const p = S.P(u, v); O.arbre(m, p.x, p.z, 'moderne', rng, s); };
  /** Un engin qui va et vient le long d'un rang ([p, q] : ses bouts) : 'tracteur' (de couleur c) ou 'moissonneuse'. */
  const engin = ([p, q], quoi, dt = 0, c = 0xd9573b) => {
    const f = trajet([[p.x, p.z], [q.x, q.z]], 0.012, Y0 + 0.007);
    m.parts.push({ id: 'engin' + m.parts.length, engin: quoi, geo: quoi === 'tracteur' ? TRACTEUR(c) : MOISSONNEUSE(), pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => f(t + dt, o) });
  };
  /** Un tracteur à l'arrêt. */
  const parque = (p, c = 0x3f9a3a) => O.incruster(m, { body: TRACTEUR(c) }, p.x, p.z, 1, p.ry, Y0);
  /** Une vache (robe blanche, taches de couleur c), tête vers ry. */
  const vache = (x, z, ry, c) => {
    B.box(0.008, 0.005, 0.018, 0x3d3a44, { x, y: Y0, z, ry }); B.box(0.011, 0.009, 0.022, 0xf4f2ec, { x, y: Y0 + 0.004, z, ry }); B.box(0.0115, 0.006, 0.009, c, { x, y: Y0 + 0.008, z, ry });
    B.box(0.008, 0.008, 0.008, c, { x: x + Math.sin(ry) * 0.014, y: Y0 + 0.008, z: z + Math.cos(ry) * 0.014, ry });
  };
  /** Un pré : l'herbe, n vaches, parfois une mare, un arbre isolé. */
  const pre = (S, poly, n = 4) => {
    aplat(S, poly, Y0 + 0.004, herbe());
    for (let i = 0; i < n; i++) { const [u, v] = dans(poly, 0.03), p = S.P(u, v); vache(p.x, p.z, rng() * 6.28, i % 2 ? 0x2a2730 : 0x8a5a3a); }
    const [u, v] = dans(poly, 0.06); if (rng() < 0.6) { const p = S.P(u, v); B.cyl(0.035, 0.035, 0.004, 10, 0x6fb8d8, { ...p, y: Y0 + 0.004 }); } else arbre(S, u, v, 1.7);
  };
  /** Une botte de paille ronde, couchée. */
  const botte = p => B.cyl(0.011, 0.011, 0.014, 8, 0xe8c56a, { x: p.x, y: Y0 + 0.011, z: p.z, ry: p.ry, rz: Math.PI / 2 });
  const silo = (p, r = 0.022, h = 0.12, c = 0xd8d4cc) => { B.cyl(r, r, h, 10, c, p); B.cone(r * 1.08, r * 0.9, 10, 0x8a8e96, { ...p, y: p.y + h }); B.cyl(r * 1.01, r * 1.01, 0.006, 10, 0xb8b4ac, { ...p, y: p.y + h * 0.7 }); };
  /** Le corps de ferme (repère L : la longère le long de x local) : pierre blonde, toit de tuiles, cheminée, fenêtres éclairées la nuit. */
  const longere = L => {
    B.box(0.11, 0.04, 0.05, 0xe8dcc0, L()); B.roof(0.118, 0.058, 0.03, 0xa8553a, L(0, 0, Y0 + 0.04)); B.box(0.008, 0.02, 0.008, 0xb8a890, L(0.04, 0, Y0 + 0.055));
    m.win.box(0.084, 0.009, 0.052, 0xffe2a8, L(0, 0, Y0 + 0.02)); B.box(0.012, 0.022, 0.004, 0x6a4a32, L(-0.02, -0.026));
  };
  /** La grange : bois rouge, toit sombre, grandes portes blanches vers −z local. */
  const grange = L => { B.box(0.12, 0.06, 0.08, 0xa8453a, L()); B.roof(0.13, 0.09, 0.042, 0x5a4a46, L(0, 0, Y0 + 0.06)); B.box(0.036, 0.042, 0.004, 0xf2efe8, L(0, -0.041)); B.box(0.004, 0.042, 0.005, 0xa8453a, L(0, -0.042)); };
  /** Un hangar de tôle (le long de x local) : bardage, bandeau, portes, toit à deux pans ; panneaux solaires sur le pan +z. */
  const hangar = (L, w, d, h, solaire) => {
    B.box(w, h, d, 0xc9d0d8, L()); B.box(w + 0.003, 0.008, d + 0.003, 0x3f8a5a, L(0, 0, Y0 + h - 0.012)); B.roof(w + 0.008, d + 0.01, 0.026, TOLE, L(0, 0, Y0 + h));
    B.box(w * 0.42, h * 0.76, 0.004, 0x6a7078, L(0, -d / 2 - 0.002)); m.win.box(w * 0.8, 0.006, d + 0.002, 0xfff0c8, L(0, 0, Y0 + h * 0.5));
    if (solaire) B.box(w * 0.92, 0.003, d * 0.46, PAL.panel, penche(L(0, (d + 0.01) / 4, Y0 + h + 0.015), Math.atan2(0.052, d + 0.01)));
  };
  /** Un pivot d'irrigation en (u, v) de rayon r : la culture en disque (anneaux du passage des tours), la rampe qui tourne autour du puits. */
  const pivot = (S, u, v, r) => {
    const p = S.P(u, v), [a, b] = rng.pick(CULTURES[V]);
    [1, 0.72, 0.44].forEach((f, i) => B.cyl(r * f, r * f, 0.005 + i * 0.001, 24, i % 2 ? b : a, { ...p, y: Y0 + 0.002 }));
    B.cyl(0.008, 0.011, 0.036, 6, PAL.steel, { ...p, y: Y0 });
    const bras = geoDe(g => { g.box(r, 0.003, 0.004, 0xd8dce2, { x: r / 2, y: 0.03 }); for (let k = 1; k <= 3; k++) { g.box(0.004, 0.03, 0.004, 0xb8bcc6, { x: k * r / 3 - 0.004 }); g.box(0.004, 0.006, 0.01, 0x2a2730, { x: k * r / 3 - 0.004 }); } });
    m.parts.push({ id: 'pivot' + m.parts.length, geo: bras, pivot: [p.x, Y0, p.z], axis: 'y', speed: 0.07 });
  };
  /** Une tour agricole en p, de n étages : cultures (plantes vertes, rampes de LED violettes la nuit) entre des dalles blanches,
   *  plantes qui débordent, poteaux d'angle, serre sur le toit et petite éolienne ; ronde ou carrée. */
  const tour = (p, n, rond) => {
    const w = 0.09, h = 0.032, f = (r, hh, c, y, g = B) => rond ? g.cyl(r / 2, r / 2, hh, 8, c, { ...p, y }) : g.box(r, hh, r, c, { ...p, y });
    f(w + 0.03, 0.014, 0xe6e8e4, Y0);
    for (let i = 0; i < n; i++) {
      const y = Y0 + 0.014 + i * h; f(w, 0.005, BLANC, y); f(w * 0.84, 0.014, i % 2 ? 0x5aa83a : 0x4a9a3a, y + 0.005); f(w * 0.95, 0.009, LED, y + 0.02, m.win);
      if (rng() < 0.45) { const a = p.ry + Math.floor(rng() * 4) * Math.PI / 2 + Math.PI / 4, r = w * (rond ? 0.45 : 0.6); B.ball(0.011, 0x5e9a3a, { x: p.x + Math.sin(a) * r, y: y + 0.004, z: p.z + Math.cos(a) * r }); }
    }
    const H = Y0 + 0.014 + n * h;
    if (!rond) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(0.005, H - Y0 - 0.014, 0.005, BLANC, { x: p.x + (a * Math.cos(p.ry) + b * Math.sin(p.ry)) * w / 2, y: Y0 + 0.014, z: p.z + (b * Math.cos(p.ry) - a * Math.sin(p.ry)) * w / 2 });
    f(w + 0.008, 0.006, BLANC, H); f(w * 0.6, 0.026, VERRE, H + 0.006); m.win.box(w * 0.5, 0.008, w * 0.5, LED, { ...p, y: H + 0.012 });
    B.box(0.003, 0.07, 0.003, 0xd8dce2, { ...p, x: p.x + w * 0.35, y: H }); m.neon.box(0.006, 0.006, 0.006, 0xff3b3b, { ...p, x: p.x + w * 0.35, y: H + 0.07 });
    m.height = Math.max(m.height, H + 0.08);
  };
  /** Des serres en gradins (repère L) : n étages de verre de moins en moins profonds, du fond (+z local) vers le carrefour, terrasses plantées,
   *  LED violettes la nuit, une verrière au sommet. */
  const gradins = (L, n = 4, w = 0.22, D = 0.2) => {
    const h = 0.034, pas = D / (n + 0.4);
    for (let i = 0; i < n; i++) {
      const d = D - i * pas, lz = D / 2 - d / 2, y = Y0 + i * h;
      B.box(w, h, d, VERRE, L(0, lz, y)); m.win.box(w + 0.002, 0.012, d + 0.002, LED, L(0, lz, y + 0.01)); B.box(w + 0.004, 0.004, d + 0.004, BLANC, L(0, lz, y + h - 0.004));
      for (const s of [-1, 1]) B.box(0.004, h, 0.004, BLANC, L(s * w / 2, D / 2 - d, y));
      if (i < n - 1) B.box(w * 0.94, 0.008, pas * 0.7, 0x5e9a3a, L(0, D / 2 - d + pas / 2, y + h)); else B.roof(w + 0.004, d + 0.004, 0.024, VITRE, L(0, lz, y + h));
    }
    m.height = Math.max(m.height, Y0 + n * h + 0.05);
  };
  /** Des serres basses en rangs dans le polygone : nefs vitrées le long de φ, faîtage, LED violettes pour une sur deux. */
  const serres = (S, poly, phi, pas = 0.075) => rangs(poly, phi, pas, (b, [u, v], L, i) => {
    if (L < 0.08) return;
    const p = S.P(u, v, Y0, phi - Math.PI / 2), l = L - 0.03, w = pas * 0.72;
    B.box(l, 0.026, w, VERRE, p); B.roof(l + 0.004, w + 0.004, 0.016, VITRE, { ...p, y: Y0 + 0.026 }); B.box(l + 0.004, 0.003, w + 0.004, BLANC, { ...p, y: Y0 + 0.024 });
    if (i % 2 === 0) m.win.box(l * 0.96, 0.008, w + 0.002, LED, { ...p, y: Y0 + 0.01 });
  }, 0.85);
  /** Des serres-tunnels (demi-cylindres de plastique blanc) le long de φ. */
  const tunnels = (S, poly, phi, pas = 0.06) => rangs(poly, phi, pas, (b, [u, v], L) => {
    if (L < 0.08) return;
    const r = pas * 0.36, g = new THREE.CylinderGeometry(r, r, L - 0.03, 8, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
    B.add(g, 0xc8d4ce, S.P(u, v, Y0, phi));
  }, 0.8);
  return { Y0, V, rng, secteur, T, penche, aplat, dans, champ, haie, arbre, engin, parque, vache, pre, botte, silo, longere, grange, hangar, pivot, tour, gradins, serres, tunnels, travers, couper, coupe, rangs };
}

// ── Les secteurs du quartier, selon le niveau ─────────────────
// Chacun dessine le secteur S ; il peut rendre les rangs où passent les engins.
const SECTEURS = {
  ferme(A, S) { // la cour (longère, grange, silo, bottes de paille, arbres), un petit champ derrière
    const { Y0 } = A;
    A.aplat(S, A.coupe(S.poly, 0.58, -1), Y0 + 0.003, A.V ? 0xc8b890 : 0xb8ac90);
    A.longere(A.T(S, 0.47, -0.1, Math.PI / 2)); A.grange(A.T(S, 0.47, 0.085, Math.PI / 2)); A.silo(S.P(0.37, 0.035));
    for (const [u, v] of [[0.55, -0.02], [0.565, 0.005], [0.545, 0.025]]) A.botte(S.P(u, v));
    A.arbre(S, 0.36, -0.06, 1.6); const [v0, v1] = A.travers(S.poly, 0.6); A.haie(S, [0.6, v0], [0.6, v1], 0);
    return [A.champ(S, A.coupe(S.poly, 0.62, 1), Math.PI / 2, 0.035)];
  },
  bocage(A, S) { // deux champs en lanières de part et d'autre d'une haie d'arbres, en long ou en travers ; parfois un pré
    const { rng } = A, long = rng() < 0.5, g = 0.012, um = 0.48 + rng() * 0.06, phi = long ? 0 : Math.PI / 2, rangs = [];
    const parts = long ? [A.couper(S.poly, 0, 1, -g), A.couper(S.poly, 0, -1, -g)] : [A.coupe(S.poly, um - g, -1), A.coupe(S.poly, um + g, 1)];
    parts.forEach((P, i) => { if (rng() < 0.2) A.pre(S, P, 3); else rangs.push(A.champ(S, P, i && !long ? 0 : phi)); });
    if (long) A.haie(S, [0.3, 0], [APO / C30 - 0.04, 0]); else { const [v0, v1] = A.travers(S.poly, um); A.haie(S, [um, v0 + 0.01], [um, v1 - 0.01]); }
    A.arbre(S, APO / C30 - 0.05, 0, 1.6);
    return rangs;
  },
  pre(A, S) { A.pre(S, S.poly, 5); const [v0, v1] = A.travers(S.poly, 0.56); A.haie(S, [0.3, 0.02], [0.56, v1 - 0.02], 0.09); A.haie(S, [0.3, -0.02], [0.56, v0 + 0.02], 0.09); },
  grand(A, S) { return [A.champ(S, S.poly, 0, 0.032)]; }, // un grand champ régulier, sillons vers le bord
  pivot(A, S) { A.aplat(S, S.poly, A.Y0 + 0.003, herbe()); A.pivot(S, 0.55, 0, 0.19); },
  hangars(A, S) { // la cour bétonnée : deux hangars à toit solaire, trois silos, deux tracteurs garés
    const { Y0 } = A;
    A.aplat(S, S.poly, Y0 + 0.003, herbe()); A.aplat(S, A.coupe(S.poly, 0.7, -1), Y0 + 0.004, 0xbcb8ae);
    A.hangar(A.T(S, 0.44, -0.075, Math.PI / 2), 0.15, 0.085, 0.05, true); A.hangar(A.T(S, 0.47, 0.09, Math.PI / 2), 0.12, 0.08, 0.045, true);
    for (const v of [-0.05, 0, 0.05]) A.silo(S.P(0.65, v), 0.022, 0.14, 0xe0e0d8);
    A.parque(S.P(0.57, -0.15, Y0, 0.4)); A.parque(S.P(0.58, 0.13, Y0, -0.3), 0xd9573b);
  },
  tour(A, S, rond) { // une tour agricole sur sa pelouse, des serres basses derrière
    A.aplat(S, S.poly, A.Y0 + 0.003, DALLE); A.aplat(S, A.coupe(S.poly, 0.6, -1), A.Y0 + 0.004, herbe());
    A.tour(S.P(0.47, 0), 10 + Math.floor(A.rng() * 3), rond); A.serres(S, A.coupe(S.poly, 0.62, 1), Math.PI / 2, 0.07);
  },
  tourRonde(A, S) { SECTEURS.tour(A, S, true); },
  gradins(A, S) { A.aplat(S, S.poly, A.Y0 + 0.003, DALLE); A.gradins(A.T(S, 0.52, 0)); A.aplat(S, [[0.66, -0.04], [0.74, -0.04], [0.74, 0.04], [0.66, 0.04]], A.Y0 + 0.005, 0x5ab8e0); A.arbre(S, 0.36, 0, 1.4); }, // (et le bassin d'eau de pluie)
  serres(A, S) { A.aplat(S, S.poly, A.Y0 + 0.003, DALLE); A.serres(S, S.poly, 0, 0.072); },
};
/** Le rôle de chaque secteur (0 à 5) à chaque niveau. */
const ROLES = [['ferme', 'bocage', 'bocage', 'pre', 'bocage', 'bocage'], ['hangars', 'grand', 'pivot', 'grand', 'grand', 'pivot'], ['tour', 'serres', 'gradins', 'tourRonde', 'serres', 'gradins']];

/** Le dessin d'un emplacement libre du quartier agricole (k : 0 les secteurs 0, 2, 4 ; 1 les secteurs 1, 3, 5), au niveau donné ;
 *  les engins (sauf l'hiver et au niveau 3) : un tracteur, et une moissonneuse l'été et l'automne. */
export function dessinAgricole(m, rng, k, niveau, O) {
  const A = atelier(m, rng, O), voies = [];
  for (const { a } of O.secteurs(k)) voies.push(...(SECTEURS[ROLES[niveau - 1][Math.round(a * 3 / Math.PI) % 6]](A, A.secteur(a)) || []).filter(Boolean));
  if (SAISON.v && niveau < 3) voies.slice(0, 2).forEach((r, i) => A.engin(r, i && SAISON.v >= 2 ? 'moissonneuse' : 'tracteur', i * 9 + k * 5, k ? 0x3f9a3a : 0xd9573b));
}

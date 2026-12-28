// ─────────────────────────────────────────────────────────────
//  Fabrique de modèles low-poly procéduraux (aucun fichier 3D externe).
//  Chaque modèle renvoie { body, win, neon, parts, emitters, height } :
//   - body : géométrie éclairée à couleurs de sommets
//   - win  : fenêtres/lampes (ternes le jour, allumées la nuit)
//   - neon : liserés lumineux (orange le jour, très lumineux la nuit)
//   - parts : pièces animées { id, geo, pivot:[x,y,z], axis:'x'|'y'|'z', speed }
//   - emitters : fumées/vapeurs { x, y, z, type, rate }
//  Unités : un hexagone a un rayon de 1 ; le modèle est posé sur y = 0, face vers +z.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { makeRng } from './noise.js';
import { feuillage } from './shared.js'; // les arbres suivent la saison

const _UP = new THREE.Vector3(0, 1, 0);
const BOX = new THREE.BoxGeometry().toNonIndexed().attributes.position.array; // (±0,5, dans l'ordre de BoxGeometry)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();

export const PAL = {
  white: 0xf5f2ed, offw: 0xe7e2d9, grey: 0x9d99a3, steel: 0xb9bcc4, dark: 0x4a4654, asph: 0x4a4556,
  orange: 0xff8a3d, red: 0xe0503a, roofR: 0xd9534a, roofP: 0xe8717a, roofV: 0x7f5d9e, roofB: 0x5b6f9a,
  blue: 0x3a6fd8, panel: 0x2a4cb0, glass: 0x9fdcea, yellow: 0xffc83d, green: 0x6bbf59, wood: 0x8a5a3a,
  pink: 0xe2607e, lilac: 0xb48ce0, teal: 0x3fb7a8,
};

const moules = new Map(), moule = (cle, f) => moules.get(cle) || moules.set(cle, f().attributes.position.array).get(cle);

/** Constructeur de géométrie fusionnée à couleurs par facette. */
export class Geo {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  get empty() { return this.pos.length === 0; }
  add(geo, color, t = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    this.tris(g.attributes.position.array, color, t);
    g.dispose(); geo.dispose?.();
    return this;
  }
  /** Les triangles p (Float32Array sans index, modifié) posés selon t, à normales de facette : les mêmes calculs et arrondis float32 que
   *  applyMatrix4 puis computeVertexNormals de three.js, sans leurs objets (l'essentiel du temps d'assemblage des quartiers). */
  tris(p, color, t) {
    const s = t.s ?? 1, n = new Float32Array(p.length);
    _m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), t.q ? _q.copy(t.q) : _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0)),
      _s.set((t.sx ?? 1) * s, (t.sy ?? 1) * s, (t.sz ?? 1) * s));
    const e = _m.elements, { pos, nor, col } = this, uni = typeof color !== 'function'; if (uni) _c.set(color); // (une couleur unie : convertie une fois, pas à chaque triangle)
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    for (let i = 0; i < p.length; i += 9) {
      const bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6] - bx, cy = p[i + 7] - by, cz = p[i + 8] - bz, ax = p[i] - bx, ay = p[i + 1] - by, az = p[i + 2] - bz;
      n[i] = cy * az - cz * ay; n[i + 1] = cz * ax - cx * az; n[i + 2] = cx * ay - cy * ax;
      const l = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1);
      n[i] *= l; n[i + 1] *= l; n[i + 2] *= l; const nx = n[i], ny = n[i + 1], nz = n[i + 2];
      if (!uni) _c.set(color((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3, i / 9));
      const { r, g, b } = _c; for (let k = i; k < i + 9; k += 3) { pos.push(p[k], p[k + 1], p[k + 2]); nor.push(nx, ny, nz); col.push(r, g, b); }
    }
    return this;
  }
  box(w, h, d, c, t = {}) { // (les 36 sommets écrits ici : ceux de BoxGeometry(w, h, d).translate(0, h / 2, 0), mêmes arrondis)
    const p = new Float32Array(108);
    for (let i = 0; i < 108; i += 3) { p[i] = BOX[i] * w; p[i + 1] = BOX[i + 1] * h; p[i + 1] += h / 2; p[i + 2] = BOX[i + 2] * d; }
    return this.tris(p, c, t);
  }
  cyl(rt, rb, h, seg, c, t = {}) { // (le cylindre de rayon et de hauteur 1 est gardé, mis à l'échelle : en construire un à chaque arbre coûtait plus que le poser)
    const T = moule('cyl' + seg + (rt > 0) + (rb > 0), () => new THREE.CylinderGeometry(rt > 0 ? 1 : 0, rb > 0 ? 1 : 0, 1, seg).toNonIndexed()), p = new Float32Array(T.length);
    for (let i = 0; i < p.length; i += 3) { const haut = T[i + 1] > 0, r = haut ? rt : rb; p[i] = T[i] * r; p[i + 1] = haut ? h : 0; p[i + 2] = T[i + 2] * r; }
    return this.tris(p, c, t);
  }
  cone(r, h, seg, c, t = {}) { return this.cyl(0, r, h, seg, c, t); }
  ball(r, c, t = {}, detail = 0) { return this.tris(moule('ico' + detail, () => new THREE.IcosahedronGeometry(1, detail)).map(x => x * r), c, t); }
  hexp(r, h, c, t = {}) { return this.cyl(r, r, h, 6, c, t); }
  lathe(pts, seg, c, t = {}) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), c, t); }
  /** Toit à deux pans, faîtage le long de x. */
  roof(w, d, h, c, t = {}) {
    const a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], cc = [w / 2, 0, d / 2], dd = [-w / 2, 0, d / 2];
    const r1 = [-w / 2, h, 0], r2 = [w / 2, h, 0];
    return this.add(fromTris([a, r1, r2, a, r2, b, dd, cc, r2, dd, r2, r1, a, dd, r1, b, r2, cc]), c, t);
  }
  /** Anneau hexagonal plat (liseré). */
  hexRing(ro, ri, y, c, t = {}) {
    const tris = [];
    for (let i = 0; i < 6; i++) {
      const a0 = Math.PI / 3 * i - Math.PI / 6, a1 = a0 + Math.PI / 3;
      const o0 = [Math.cos(a0) * ro, y, Math.sin(a0) * ro], o1 = [Math.cos(a1) * ro, y, Math.sin(a1) * ro];
      const i0 = [Math.cos(a0) * ri, y, Math.sin(a0) * ri], i1 = [Math.cos(a1) * ri, y, Math.sin(a1) * ri];
      tris.push(o0, i1, o1, o0, i0, i1);
    }
    return this.add(fromTris(tris), c, t);
  }
  /** Tige / poutre entre deux points a et b ([x,y,z]). sides = 4 → section carrée. */
  seg(a, b, r, c, sides = 4) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = d.length();
    if (L < 1e-5) return this;
    const g = sides === 4 ? new THREE.BoxGeometry(r * 2, L, r * 2) : new THREE.CylinderGeometry(r, r, L, sides);
    g.translate(0, L / 2, 0);
    return this.add(g, c, { x: a[0], y: a[1], z: a[2], q: new THREE.Quaternion().setFromUnitVectors(_UP, d.normalize()) });
  }
  /** Tuyauterie : segments ronds + coudes. */
  pipe(pts, r, c) {
    for (let i = 0; i < pts.length - 1; i++) this.seg(pts[i], pts[i + 1], r, c, 6);
    for (let i = 1; i < pts.length - 1; i++) this.ball(r * 1.35, c, { x: pts[i][0], y: pts[i][1], z: pts[i][2] });
    return this;
  }
  /** Poutre en treillis (4 membrures + croisillons) de a à b, largeur w. */
  truss(a, b, w, c, r = 0.006) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const L = d.length(); d.normalize();
    const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : _UP).normalize().multiplyScalar(w / 2);
    const v = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(w / 2);
    const corners = [u.clone().add(v), u.clone().sub(v), u.clone().negate().sub(v), u.clone().negate().add(v)];
    const n = Math.max(1, Math.round(L / (w * 1.3)));
    const P = (k, i) => A.clone().addScaledVector(d, L * i / n).add(corners[k]).toArray();
    for (let k = 0; k < 4; k++) this.seg(P(k, 0), P(k, n), r * 1.3, c);
    for (let i = 0; i <= n; i++) for (let k = 0; k < 4; k++) this.seg(P(k, i), P((k + 1) % 4, i), r, c);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) this.seg(P(k, i + (k + i) % 2), P((k + 1) % 4, i + 1 - (k + i) % 2), r, c);
    return this;
  }
  merge(other) { this.pos.push(...other.pos); this.nor.push(...other.nor); this.col.push(...other.col); return this; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export function fromTris(list) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
  return g;
}

// ── Aides ────────────────────────────────────────────────────
const M = () => ({ body: new Geo(), win: new Geo(), neon: new Geo(), parts: [], emitters: [], height: 0.5, roofs: [] });

/** Style global : 'goudron' (parcelles d'asphalte à liseré orange) ou 'herbe' (bâtiments posés sur le terrain). */
export const STYLE = { plots: 'herbe', roads: 'goudron', houses: 'moderne', ruelles: 'hexagone', quartiers: 'normal' }; // quartiers : 'dense' pour des quartiers modernes en îlots serrés (Quartiers.js), à régler avant de poser les quartiers // ruelles : une clé de RUELLES (Liaisons.js) // houses : 'moderne' (par défaut : cinq variantes mêlées), une seule variante ('villa', 'cube', 'patio', 'duplex', 'pente') ou 'classique' (toit à deux pans) // roads : 'terre' pour les chemins des époques passées

/** Socle de parcelle : hexagone d'asphalte + liseré orange lumineux (rien en style « herbe »). */
function plot(m, r = 0.84) {
  m.usesPlot = true;
  if (STYLE.plots === 'herbe') return 0.035;
  m.body.hexp(r, 0.035, PAL.asph);
  m.neon.hexRing(r - 0.005, r - 0.055, 0.037, PAL.orange);
  m.body.hexRing(r - 0.09, r - 0.11, 0.036, 0xd8d2e0);
  return 0.035;
}

/** Rangée de fenêtres sur une face (z = +d/2) d'un bloc. */
function windows(m, w, h, d, y0, cols, rows, t = {}, both = true) {
  const ww = w / cols * 0.5, wh = h / rows * 0.45;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = -w / 2 + (c + 0.5) * w / cols, y = y0 + (r + 0.3) * h / rows;
    m.win.box(ww, wh, 0.012, 0xffe2a8, { ...t, x: (t.x || 0) + rot(x, d / 2, t.ry).x, y: (t.y || 0) + y, z: (t.z || 0) + rot(x, d / 2, t.ry).z, ry: t.ry || 0 });
    if (both) m.win.box(ww, wh, 0.012, 0xffe2a8, { ...t, x: (t.x || 0) + rot(x, -d / 2, t.ry).x, y: (t.y || 0) + y, z: (t.z || 0) + rot(x, -d / 2, t.ry).z, ry: t.ry || 0 });
  }
  // de près : un appui filant sous chaque rang (niveau 1) ; un linteau au-dessus, des tableaux de part et d'autre de chaque colonne (niveau 2),
  // plus saillants que les vitres (0,006) : les fenêtres en creux
  const a = det(m, 1).body, b = det(m, 2).body, L = w - w / cols + ww + 0.012, e = Math.min(0.004, ww * 0.15), y1 = y0 + 0.3 * h / rows, y2 = y0 + (rows - 0.7) * h / rows + wh;
  const P = (g, bw, bh, bd, lx, lz, y) => { const o = rot(lx, lz, t.ry); g.box(bw, bh, bd, ENCADR, { x: (t.x || 0) + o.x, y: (t.y || 0) + y, z: (t.z || 0) + o.z, ry: t.ry || 0 }); };
  for (const s of both ? [1, -1] : [1]) {
    for (let r = 0; r < rows; r++) { const y = y0 + (r + 0.3) * h / rows; P(a, L, 0.004, 0.024, 0, s * d / 2, y - 0.004); P(b, L, 0.003, 0.02, 0, s * d / 2, y + wh); }
    for (let c = 0; c < cols; c++) for (const k of [-1, 1]) P(b, e, y2 - y1, 0.02, -w / 2 + (c + 0.5) * w / cols + k * (ww + e) / 2, s * d / 2, y1);
  }
}
function rot(x, z, a = 0) { const c = Math.cos(a), s = Math.sin(a); return { x: x * c + z * s, z: -x * s + z * c }; }

// ── Détails de près (niveau de détail) ────────────────────────
// Ce qui ne se lit que de près (appuis, linteaux et tableaux des fenêtres, corniches, trumeaux, balcons, édicules et équipements des toits,
// portes et vitrines) va dans deux couches à part : m.d1 (détails moyens) et m.d2 (complets), { body, win }. Buildings les ajoute au modèle
// selon la qualité (details : 0 rien, 1 la couche 1, 2 les deux) et ne les montre que sur les cases proches de la caméra (Buildings.detailler).
// Le modèle lui-même ne change pas : ni ses triangles, ni ses tirages (ces détails ne tirent jamais le rng).
/** La couche de détails n (1 ou 2) du modèle m. */
export const det = (m, n) => (m['d' + n] ||= { body: new Geo(), win: new Geo() });
const ENCADR = 0xdedad2; // appuis, linteaux, corniches : une pierre claire, lisible sur les enduits de couleur comme sur le blanc
/** Un pavé w × h × d dans le repère t ({ x, y, z, ry } : le milieu de la base d'un bloc), décalé de (lx, lz), à la hauteur y. */
const pave = (g, t, w, h, d, c, lx = 0, lz = 0, y = 0) => { const o = rot(lx, lz, t.ry || 0); g.box(w, h, d, c, { x: t.x + o.x, y: t.y + y, z: t.z + o.z, ry: t.ry || 0 }); };
/** Des trumeaux (meneaux) verticaux tous les ~pas sur les faces d'un bloc w × d (4 faces ; 2 : avant et arrière ; 1 : l'avant, +z), de y0 à y1 :
 *  ils coupent les bandeaux vitrés en fenêtres, mises en creux par leur saillie (e : la saillie au-delà du mur). */
export function trumeaux(g, t, w, d, y0, y1, c, pas = 0.03, faces = 4, e = 0.005) {
  const n = Math.max(1, Math.round(w / pas)), k = Math.max(1, Math.round(d / pas));
  for (let i = 0; i <= n; i++) for (const s of faces > 1 ? [-1, 1] : [1]) pave(g, t, 0.004, y1 - y0, 2 * e, c, -w / 2 + i * w / n, s * d / 2, y0);
  if (faces === 4) for (let i = 1; i < k; i++) for (const s of [-1, 1]) pave(g, t, 2 * e, y1 - y0, 0.004, c, s * w / 2, -d / 2 + i * d / k, y0);
}
/** Un balcon de largeur L devant la face +z (lz : la face) à la hauteur y : dalle, garde-corps vitré, main courante. */
function balcon(g, t, L, lx, lz, y, c = 0xeceae6) {
  pave(g, t, L, 0.005, 0.028, c, lx, lz + 0.014, y); pave(g, t, L, 0.016, 0.002, 0xb4d2de, lx, lz + 0.027, y + 0.005);
  pave(g, t, L + 0.002, 0.003, 0.004, 0x5a5f68, lx, lz + 0.027, y + 0.021); for (const s of [-1, 1]) pave(g, t, 0.003, 0.016, 0.026, 0x5a5f68, lx + s * L / 2, lz + 0.014, y + 0.005);
}
/** Les détails d'un toit plat (rf de m.roofs) : un édicule d'escalier (niveau 1) ; un groupe de ventilation, deux ventilations et un
 *  garde-corps de sécurité (niveau 2). Leur place est tirée de la position du toit, pas du rng. */
function toitDetails(m, rf) {
  const t = { x: rf.x, y: rf.y, z: rf.z, ry: rf.ry }, k = rf.small ? 0.7 : 1, u = Math.abs(Math.sin(rf.x * 12.99 + rf.z * 78.23) * 43758.5) % 1, sx = u < 0.5 ? -1 : 1;
  if (rf.w < 0.1 || rf.d < 0.1) return; // (pas sur les petits toits : ils ont déjà leurs clims)
  const a = det(m, 1).body, b = det(m, 2).body, ex = sx * Math.max(0, rf.w / 2 - 0.04 * k), ez = Math.max(0, rf.d / 2 - 0.035 * k);
  pave(a, t, 0.05 * k, 0.042 * k, 0.045 * k, 0xe4e1e8, ex, ez); pave(a, t, 0.058 * k, 0.006, 0.053 * k, 0x8a8f99, ex, ez, 0.042 * k); pave(a, t, 0.016 * k, 0.03 * k, 0.003, 0x4a4f58, ex, ez + 0.0235 * k); // l'édicule, sa dalle, sa porte
  const gx = -sx * rf.w * 0.22, gz = -rf.d * 0.25;
  pave(b, t, 0.05, 0.022, 0.032, 0xd2d6dc, gx, gz); for (let i = 0; i < 3; i++) pave(b, t, 0.052, 0.002, 0.034, 0x8a8f99, gx, gz, 0.005 + i * 0.006); // un groupe de ventilation à ailettes
  const o = rot(gx, gz, rf.ry); b.cyl(0.011, 0.011, 0.003, 8, 0x3d3a44, { x: rf.x + o.x, y: rf.y + 0.022, z: rf.z + o.z }); // son ventilateur
  for (const lx of [0.1, 0.2]) { const p = rot(sx * rf.w * lx, rf.d * 0.3, rf.ry); b.cyl(0.004, 0.004, 0.024, 5, 0x9da2ac, { x: rf.x + p.x, y: rf.y, z: rf.z + p.z }); b.cyl(0.008, 0.004, 0.005, 5, 0x9da2ac, { x: rf.x + p.x, y: rf.y + 0.024, z: rf.z + p.z }); } // ventilations
  const W = rf.w - 0.012, D = rf.d - 0.012; // le garde-corps : main courante tout autour, poteaux aux coins
  for (const s of [-1, 1]) { pave(b, t, W, 0.003, 0.003, 0xc8ccd4, 0, s * D / 2, 0.022); pave(b, t, 0.003, 0.003, D, 0xc8ccd4, s * W / 2, 0, 0.022); for (const r of [-1, 1]) pave(b, t, 0.003, 0.022, 0.003, 0xc8ccd4, s * W / 2, r * D / 2); }
}

// ── Ville ─────────────────────────────────────────────────────
/** Maison moderne, dans l'esprit des immeubles (volumes blancs, toits plats, bandeau de couleur, grandes baies) :
 *  'villa' la fusion du cube et du patio · 'duplex' maison de ville sur trois niveaux · 'cube' deux volumes décalés à toit-terrasse · 'pente' toit monopente sombre et bardage bois · 'patio' plain-pied en L, toit végétalisé, terrasse et bassin. */
const VARIANTES_MAISON = ['villa', 'villa', 'cube', 'patio', 'duplex', 'pente']; // tirées maison par maison (style « moderne »)
function houseModerne(m, x, z, ry, rng, y0, style) {
  const accent = rng.pick([PAL.orange, PAL.teal, PAL.roofP, PAL.yellow, PAL.blue]), wall = rng.pick([PAL.white, 0xeef0f4, 0xf2e8de]);
  const w = 0.2 + rng() * 0.07, d = 0.17 + rng() * 0.05, BOIS = 0xb07a4a, ACRO = 0xd4d0da, VITRE = 0xffe2a8;
  const B = (g, bw, bh, bd, c, lx, lz, yy) => { const r = rot(lx, lz, ry); g.box(bw, bh, bd, c, { x: x + r.x, y: y0 + yy, z: z + r.z, ry }); };
  const NOIR = 0x3d3a44;
  const Wn = (bw, bh, bd, c, lx, lz, yy) => { // une baie et son encadrement sombre (pas pour les verrières de toit)
    B(m.win, bw, bh, bd, c, lx, lz, yy); if (bh < 0.01) return;
    if (bd < bw) B(m.body, bw + 0.01, bh + 0.01, 0.006, NOIR, lx, lz - Math.sign(lz) * 0.003, yy - 0.005); else B(m.body, 0.006, bh + 0.01, bd + 0.01, NOIR, lx - Math.sign(lx) * 0.003, lz, yy - 0.005);
  };
  if (style === 'cube') {
    B(m.body, w, 0.11, d, wall, 0, 0, 0); B(m.body, w + 0.012, 0.012, d + 0.012, ACRO, 0, 0, 0.11);
    B(m.body, w * 0.68, 0.1, d * 0.92, wall, w * 0.2, 0.02, 0.122); B(m.body, w * 0.68 + 0.014, 0.012, d * 0.92 + 0.014, ACRO, w * 0.2, 0.02, 0.222); B(m.body, w * 0.68 + 0.008, 0.016, d * 0.92 + 0.008, accent, w * 0.2, 0.02, 0.2); // étage en porte-à-faux, bandeau de couleur
    Wn(w * 0.48, 0.07, 0.008, VITRE, w * 0.16, d / 2 + 0.002, 0.02); Wn(w * 0.5, 0.04, 0.008, VITRE, w * 0.2, d * 0.46 + 0.022, 0.16);
    Wn(w * 0.4, 0.04, 0.008, VITRE, w * 0.2, -d * 0.46 + 0.018, 0.16); Wn(0.008, 0.05, d * 0.4, VITRE, -w / 2 - 0.002, 0, 0.035);
    B(m.body, 0.036, 0.085, 0.008, accent, -w * 0.32, d / 2 + 0.003, 0);
    B(m.body, 0.06, 0.005, 0.03, ACRO, -w * 0.32, d / 2 + 0.016, 0.09); B(m.body, w * 0.3, 0.014, 0.014, 0x7a5a3a, w * 0.16, d / 2 + 0.01, 0.006); B(m.body, w * 0.28, 0.012, 0.01, 0xe2504a, w * 0.16, d / 2 + 0.01, 0.02); // auvent, jardinière fleurie
    for (const lz of [-0.2, 0.15]) B(m.body, 0.014, 0.006, 0.035, PAL.white, -w * 0.33, d * lz, 0.124);              // transats sur la terrasse
    B(m.body, 0.025, 0.02, 0.02, 0xc8ccd4, w / 2 + 0.012, -d * 0.3, 0.02);
    B(m.body, w + 0.006, 0.012, d + 0.006, 0xb8b2ba, 0, 0, 0); B(m.body, w * 0.4, 0.004, d * 0.5, PAL.panel, w * 0.2, 0.02, 0.236); B(m.body, w * 0.34, 0.1, 0.006, BOIS, -w * 0.3, d / 2 + 0.001, 0.005); // soubassement, panneaux solaires, bardage
    B(m.body, w * 0.3, 0.022, 0.004, 0xbfe0ea, -w * 0.34, d / 2 - 0.004, 0.122); B(m.body, 0.004, 0.022, d * 0.9, 0xbfe0ea, -w / 2 + 0.004, 0, 0.122); // garde-corps vitré de la terrasse
  } else if (style === 'villa') { // fusion : rez-de-chaussée en L avec aile en bois, terrasse et bassin (patio) + étage blanc en porte-à-faux à bandeau de couleur (cube)
    B(m.body, w * 1.1, 0.1, d * 0.6, wall, 0, -d * 0.25, 0); B(m.body, w * 1.1 + 0.014, 0.012, d * 0.6 + 0.014, ACRO, 0, -d * 0.25, 0.1);
    B(m.body, w * 0.4, 0.006, d * 0.5, 0x8fb63c, -w * 0.32, -d * 0.25, 0.112); Wn(w * 0.16, 0.004, d * 0.18, 0xcfeaf2, -w * 0.32, -d * 0.25, 0.118);      // toit végétalisé, verrière
    B(m.body, w * 0.62, 0.1, d * 0.7, wall, w * 0.22, -d * 0.17, 0.112); B(m.body, w * 0.62 + 0.008, 0.016, d * 0.7 + 0.008, accent, w * 0.22, -d * 0.17, 0.19); // étage en porte-à-faux, bandeau
    B(m.body, w * 0.62 + 0.014, 0.012, d * 0.7 + 0.014, ACRO, w * 0.22, -d * 0.17, 0.212);
    B(m.body, w * 0.42, 0.11, d * 0.7, BOIS, -w * 0.34, d * 0.22, 0); B(m.body, w * 0.42 + 0.012, 0.01, d * 0.7 + 0.012, ACRO, -w * 0.34, d * 0.22, 0.11);         // aile en bois, toit-terrasse
    B(m.body, w * 0.42, 0.02, 0.004, 0xbfe0ea, -w * 0.34, d * 0.57 - 0.004, 0.12); B(m.body, 0.034, 0.08, 0.008, accent, -w * 0.34, d * 0.57 + 0.003, 0);        // garde-corps vitré, porte
    Wn(w * 0.56, 0.065, 0.008, VITRE, w * 0.22, d * 0.05 + 0.002, 0.02); Wn(w * 0.5, 0.04, 0.008, VITRE, w * 0.22, d * 0.18 + 0.002, 0.145);
    Wn(w * 0.5, 0.04, 0.008, VITRE, 0.0, -d * 0.55 - 0.002, 0.04); Wn(0.008, 0.05, d * 0.4, VITRE, w * 0.53 + 0.002, -d * 0.17, 0.14);
    B(m.body, w * 0.62, 0.006, d * 0.48, 0xc9a070, w * 0.22, d * 0.3, 0); B(m.body, w * 0.3, 0.004, d * 0.2, 0x5fc8e8, w * 0.3, d * 0.36, 0.006);                  // terrasse en bois, bassin
    // Finitions : soubassement, encadrements et meneaux sombres, lames de terrasse, margelle, pergola, auvent, bardage, toiture équipée, haie
    B(m.body, w * 1.1 + 0.006, 0.012, d * 0.6 + 0.006, 0xb8b2ba, 0, -d * 0.25, 0); B(m.body, w * 0.42 + 0.006, 0.012, d * 0.7 + 0.006, 0x8a5a36, -w * 0.34, d * 0.22, 0);
    B(m.body, w * 0.56 + 0.01, 0.075, 0.006, NOIR, w * 0.22, d * 0.05 - 0.001, 0.015); B(m.body, w * 0.5 + 0.01, 0.05, 0.006, NOIR, w * 0.22, d * 0.18 - 0.001, 0.14);
    for (const k of [-1, 0, 1]) { B(m.body, 0.004, 0.065, 0.012, NOIR, w * (0.22 + k * 0.14), d * 0.05 + 0.002, 0.02); B(m.body, 0.004, 0.04, 0.012, NOIR, w * (0.22 + k * 0.125), d * 0.18 + 0.002, 0.145); }
    for (let k = 0; k < 5; k++) B(m.body, w * 0.62, 0.001, 0.003, 0xa9805a, w * 0.22, d * (0.1 + k * 0.1), 0.006);
    B(m.body, w * 0.3 + 0.012, 0.005, d * 0.2 + 0.012, 0xf2f0ea, w * 0.3, d * 0.36, 0.004);
    for (const lx of [-0.04, 0.5]) B(m.body, 0.008, 0.085, 0.008, BOIS, w * lx, d * 0.52, 0);
    B(m.body, w * 0.56, 0.008, 0.008, BOIS, w * 0.23, d * 0.52, 0.085); for (let k = 0; k < 5; k++) B(m.body, 0.006, 0.006, d * 0.48, BOIS, w * (-0.02 + k * 0.125), d * 0.29, 0.09);
    B(m.body, 0.055, 0.005, 0.03, ACRO, -w * 0.34, d * 0.57 + 0.014, 0.088); B(m.body, 0.05, 0.008, 0.022, 0xcfc8bc, -w * 0.34, d * 0.57 + 0.012, 0);
    for (const k of [-1.5, -0.5, 0.5, 1.5]) B(m.body, 0.004, 0.1, 0.004, 0x8a5a36, -w * 0.34 + k * w * 0.1, d * 0.57 + 0.001, 0.01);
    for (const lx of [0.1, 0.32]) B(m.body, w * 0.18, 0.004, d * 0.3, PAL.panel, w * lx, -d * 0.2, 0.226);
    B(m.body, 0.03, 0.02, 0.025, 0xc8ccd4, w * 0.45, -d * 0.42, 0.224); B(m.body, 0.012, 0.04, 0.012, NOIR, -w * 0.1, -d * 0.45, 0.112);
    B(m.body, w * 1.0, 0.025, 0.018, 0x5e9a3a, 0, -d * 0.6, 0); for (const lx of [-0.5, -0.18]) { const r = rot(w * lx, d * 0.62, ry); m.body.ball(0.02, 0x7fb23c, { x: x + r.x, y: y0 + 0.015, z: z + r.z }, 1); }
  } else if (style === 'duplex') { // maison de ville sur trois niveaux : socle blanc, étage en bois, attique en retrait, garage accolé
    B(m.body, w * 0.7, 0.1, d * 0.9, wall, 0, 0, 0); B(m.body, w * 0.7 + 0.006, 0.012, d * 0.9 + 0.006, 0xb8b2ba, 0, 0, 0);
    B(m.body, w * 0.7 + 0.01, 0.085, d * 0.9 + 0.01, BOIS, 0, 0, 0.1);
    B(m.body, w * 0.6, 0.075, d * 0.65, wall, -w * 0.04, -d * 0.1, 0.185); B(m.body, w * 0.6 + 0.008, 0.014, d * 0.65 + 0.008, accent, -w * 0.04, -d * 0.1, 0.246); B(m.body, w * 0.6 + 0.014, 0.01, d * 0.65 + 0.014, ACRO, -w * 0.04, -d * 0.1, 0.26);
    B(m.body, w * 0.3, 0.004, d * 0.35, PAL.panel, -w * 0.04, -d * 0.1, 0.27);
    B(m.body, w * 0.7, 0.02, 0.004, 0xbfe0ea, 0, d * 0.45 - 0.004, 0.185);                         // garde-corps de l'attique
    B(m.body, w * 0.4, 0.075, d * 0.7, 0xe4e0e8, w * 0.53, -d * 0.08, 0); B(m.body, w * 0.4 + 0.01, 0.01, d * 0.7 + 0.01, ACRO, w * 0.53, -d * 0.08, 0.075); B(m.body, w * 0.3, 0.055, 0.006, accent, w * 0.53, d * 0.27 + 0.003, 0); // garage
    Wn(w * 0.2, 0.15, 0.008, VITRE, -w * 0.15, d * 0.45 + 0.007, 0.02); Wn(w * 0.26, 0.045, 0.008, VITRE, w * 0.16, d * 0.45 + 0.007, 0.12); Wn(w * 0.4, 0.04, 0.008, VITRE, -w * 0.04, d * 0.225 + 0.002, 0.2);
    Wn(0.008, 0.05, d * 0.4, VITRE, -w * 0.35 - 0.007, 0, 0.12); Wn(w * 0.4, 0.04, 0.008, VITRE, 0, -d * 0.45 - 0.007, 0.13);
    B(m.body, 0.034, 0.08, 0.008, NOIR, w * 0.18, d * 0.45 + 0.003, 0);
    B(m.body, 0.06, 0.005, 0.03, ACRO, w * 0.18, d * 0.45 + 0.018, 0.088); B(m.body, 0.05, 0.008, 0.022, 0xcfc8bc, w * 0.18, d * 0.45 + 0.014, 0);          // auvent, marche
    for (const k of [-2, -1, 0, 1, 2]) B(m.body, 0.004, 0.085, 0.004, 0x8a5a36, w * 0.13 * k, d * 0.45 + 0.006, 0.1);                                  // lattes du bardage
    B(m.body, w * 0.34, 0.006, d * 0.6, 0x8fb63c, w * 0.53, -d * 0.08, 0.085); for (const lx of [-0.25, 0.0, 0.25]) B(m.body, 0.02, 0.016, 0.014, 0x6c9c3a, w * lx, d * 0.4, 0.185); // toit du garage planté, bacs de l'attique
  } else if (style === 'pente') {
    const H = 0.12, r = d * 0.3, p = rot(0, 0, ry);
    B(m.body, w, H, d, wall, 0, 0, 0);
    m.body.add(fromTris([[-w / 2, 0, -d / 2], [-w / 2, r, d / 2], [w / 2, r, d / 2], [-w / 2, 0, -d / 2], [w / 2, r, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, r, d / 2], [-w / 2, 0, d / 2], [w / 2, r, d / 2], [-w / 2, r, d / 2],
      [-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [-w / 2, r, d / 2], [w / 2, 0, -d / 2], [w / 2, r, d / 2], [w / 2, 0, d / 2]]), wall, { x: x + p.x, y: y0 + H, z: z + p.z, ry });
    m.body.add(new THREE.BoxGeometry(w + 0.03, 0.012, Math.hypot(d, r) + 0.035), 0x6e6a7a, { x: x + p.x, y: y0 + H + r / 2 + 0.009, z: z + p.z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(r, d), ry, 0, 'YXZ')) }); // toit monopente
    B(m.body, w + 0.044, 0.01, 0.012, accent, 0, d / 2 + 0.024, H + r - 0.002);                       // rive de couleur
    Wn(w * 0.8, r * 0.62, 0.008, VITRE, 0, d / 2 + 0.002, H + r * 0.18); Wn(w * 0.42, 0.065, 0.008, VITRE, w * 0.2, d / 2 + 0.002, 0.025);
    B(m.body, w * 0.34, H, 0.007, BOIS, -w * 0.3, d / 2 + 0.002, 0); B(m.body, 0.034, 0.08, 0.008, 0x3d3a44, -w * 0.3, d / 2 + 0.006, 0);     // bardage bois, porte
    Wn(0.008, 0.05, d * 0.4, VITRE, w / 2 + 0.002, 0, 0.04); Wn(w * 0.4, 0.04, 0.008, VITRE, 0, -d / 2 - 0.002, 0.05);
    B(m.body, w + 0.006, 0.012, d + 0.006, 0xb8b2ba, 0, 0, 0); B(m.body, 0.006, H, 0.006, 0xb8bcc6, w / 2 + 0.003, -d / 2 + 0.01, 0); B(m.body, 0.014, 0.05, 0.014, NOIR, w * 0.3, -d * 0.2, H + 0.02); // soubassement, descente d'eau, conduit
    B(m.body, w * 0.6, 0.006, d * 0.3, 0xc9a070, 0, d / 2 + d * 0.17, 0); for (const lx of [-0.12, 0.12]) B(m.body, 0.016, 0.014, 0.016, PAL.white, w * lx, d / 2 + d * 0.2, 0.006); // terrasse, fauteuils
  } else {
    B(m.body, w * 1.1, 0.1, d * 0.6, wall, 0, -d * 0.25, 0); B(m.body, w * 1.1 + 0.014, 0.012, d * 0.6 + 0.014, ACRO, 0, -d * 0.25, 0.1); B(m.body, w * 1.1 + 0.006, 0.012, d * 0.6 + 0.006, 0xb8b2ba, 0, -d * 0.25, 0);
    for (const lx of [0.0, 0.5]) B(m.body, 0.008, 0.08, 0.008, BOIS, w * lx, d * 0.52, 0); B(m.body, w * 0.56, 0.008, 0.008, BOIS, w * 0.25, d * 0.52, 0.08); // pergola
    for (let k = 0; k < 5; k++) { B(m.body, 0.006, 0.006, d * 0.48, BOIS, w * (0.0 + k * 0.125), d * 0.3, 0.086); B(m.body, w * 0.62, 0.001, 0.003, 0xa9805a, w * 0.22, d * (0.12 + k * 0.09), 0.006); }
    B(m.body, w * 0.3 + 0.012, 0.005, d * 0.22 + 0.012, 0xf2f0ea, w * 0.3, d * 0.36, 0.004); B(m.body, 0.014, 0.006, 0.035, PAL.white, w * 0.05, d * 0.36, 0.008); B(m.body, 0.012, 0.04, 0.012, NOIR, w * 0.4, -d * 0.45, 0.112); // margelle, transat, conduit
    B(m.body, w * 1.0, 0.006, d * 0.5, 0x8fb63c, 0, -d * 0.25, 0.112); Wn(w * 0.2, 0.004, d * 0.2, 0xcfeaf2, w * 0.25, -d * 0.25, 0.118);    // toit végétalisé, verrière
    B(m.body, w * 0.45, 0.115, d * 0.75, BOIS, -w * 0.33, d * 0.2, 0); B(m.body, w * 0.45 + 0.014, 0.012, d * 0.75 + 0.014, accent, -w * 0.33, d * 0.2, 0.115); // aile en bois
    Wn(w * 0.56, 0.065, 0.008, VITRE, w * 0.2, d * 0.05 + 0.002, 0.02); Wn(0.008, 0.06, d * 0.45, VITRE, -w * 0.105 + 0.002, d * 0.28, 0.025);
    Wn(w * 0.5, 0.04, 0.008, VITRE, 0, -d * 0.55 - 0.002, 0.04);
    B(m.body, w * 0.62, 0.006, d * 0.5, 0xc9a070, w * 0.22, d * 0.31, 0); B(m.body, w * 0.3, 0.004, d * 0.22, 0x5fc8e8, w * 0.3, d * 0.36, 0.006);  // terrasse en bois, bassin
  }
  // Abords : applique d'entrée allumée la nuit, haie basse sur un côté, parasol une fois sur deux
  B(m.win, 0.012, 0.012, 0.006, 0xffe2a8, -w * 0.5, d * 0.62, 0.07); B(m.body, 0.004, 0.07, 0.004, NOIR, -w * 0.5, d * 0.62, 0);
  B(m.body, 0.018, 0.022, d * 0.9, 0x5e9a3a, -w * 0.72, 0, 0);
  if (rng() < 0.5) { const r = rot(w * 0.62, d * 0.5, ry); m.body.cyl(0.003, 0.003, 0.06, 4, NOIR, { x: x + r.x, y: y0, z: z + r.z }); m.body.cone(0.035, 0.016, 6, accent, { x: x + r.x, y: y0 + 0.055, z: z + r.z }); }
}

function house(m, x, z, ry, rng, y0 = 0) {
  if (STYLE.houses !== 'classique') return houseModerne(m, x, z, ry, rng, y0, STYLE.houses === 'moderne' || STYLE.houses === 'mixte' ? rng.pick(VARIANTES_MAISON) : STYLE.houses);
  const w = 0.2 + rng() * 0.08, d = 0.18 + rng() * 0.06, h = 0.14 + rng() * 0.1;
  const roofC = rng.pick([PAL.roofR, PAL.roofR, PAL.roofP, PAL.roofV, PAL.roofB]);
  const wall = rng.pick([PAL.white, PAL.white, PAL.offw, 0xf3e3d0, 0xe8eef6]);
  const P = (lx, lz) => { const r = rot(lx, lz, ry); return { x: x + r.x, z: z + r.z }; };
  m.body.box(w, h, d, wall, { x, y: y0, z, ry });
  m.body.box(w + 0.012, 0.012, d + 0.012, 0xd8d0c4, { x, y: y0, z, ry });           // soubassement
  m.body.roof(w + 0.03, d + 0.04, 0.1, roofC, { x, y: y0 + h, z, ry });
  // Porte + perron
  const dp = P(-w * 0.22, d / 2 + 0.004); m.body.box(0.045, Math.min(0.1, h * 0.62), 0.01, 0x7a4a2e, { x: dp.x, y: y0, z: dp.z, ry });
  const st = P(-w * 0.22, d / 2 + 0.02); m.body.box(0.06, 0.012, 0.03, 0xcfc8bc, { x: st.x, y: y0, z: st.z, ry });
  // Fenêtres : façade, arrière et pignons (avec appuis)
  const wf = P(w * 0.18, d / 2 + 0.002); m.win.box(w * 0.3, h * 0.3, 0.01, 0xffd890, { x: wf.x, y: y0 + h * 0.38, z: wf.z, ry });
  m.body.box(w * 0.34, 0.01, 0.018, PAL.white, { x: wf.x, y: y0 + h * 0.36, z: wf.z, ry });
  const wb = P(0, -d / 2 - 0.002); m.win.box(w * 0.42, h * 0.3, 0.01, 0xffd890, { x: wb.x, y: y0 + h * 0.38, z: wb.z, ry });
  for (const sx of [-1, 1]) { const ws = P(sx * (w / 2 + 0.002), 0); m.win.box(0.01, h * 0.28, d * 0.3, 0xffd890, { x: ws.x, y: y0 + h * 0.4, z: ws.z, ry }); }
  // Cheminée
  if (rng() < 0.7) { const ch = P(w * 0.28, -d * 0.12); m.body.box(0.032, 0.11, 0.032, 0xa0583e, { x: ch.x, y: y0 + h + 0.03, z: ch.z, ry }); m.body.box(0.04, 0.012, 0.04, 0x6a3a2a, { x: ch.x, y: y0 + h + 0.14, z: ch.z, ry }); }
}

/** Un immeuble, parmi cinq variantes : 0 barre blanche à bandeaux et balcons · 1 gradins à terrasses plantées · 2 tour vitrée à dalles blanches ·
 *  3 terre cuite à loggias et pergola · 4 plots jumeaux sur socle, reliés par une passerelle. Chaque toit est noté dans m.roofs. */
function immeuble(m, x, z, ry, rng, y, kind, hk = 1) {
  const w = 0.28, d = 0.26, h = (0.45 + rng() * 0.45) * hk, floors = Math.round(h * 9), ACRO = 0xd4d0da, VERRE = 0xbfe0ea;
  const accent = rng.pick([PAL.orange, PAL.teal, PAL.roofP, PAL.yellow, PAL.blue]), blanc = rng.pick([PAL.white, 0xeef0f4, 0xf2e8de]);
  const B = (g, bw, bh, bd, c, lx, lz, yy) => { const r = rot(lx, lz, ry); g.box(bw, bh, bd, c, { x: x + r.x, y: y + yy, z: z + r.z, ry }); };
  const toit = (lx, lz, yy, tw, td, small) => { const r = rot(lx, lz, ry); m.roofs.push({ x: x + r.x, y: y + yy, z: z + r.z, w: tw, d: td, ry, small }); };
  const fen = (lx, lz, yy, fw, fh, fd, cols, rows) => { const r = rot(lx, lz, ry); windows(m, fw, fh, fd, y + yy, cols, rows, { x: x + r.x, z: z + r.z, ry }); };
  if (kind === 1) {                                                                           // gradins
    const hh = h / 3;
    for (let i = 0; i < 3; i++) {
      const di = d * (1 - i * 0.22), zo = -(d - di) / 2;
      B(m.body, w, hh, di, blanc, 0, zo, i * hh); B(m.body, w + 0.012, 0.012, di + 0.012, i === 2 ? accent : ACRO, 0, zo, (i + 1) * hh - 0.009); // (un rien au-dessus du toit : à la même hauteur, ils scintillaient ; de même plus bas)
      if (i) { const f = d * (0.5 - 0.22 * i); B(m.body, w * 0.9, 0.008, d * 0.16, 0x8fb63c, 0, f + d * 0.11, i * hh); B(m.body, w, 0.02, 0.004, VERRE, 0, f + d * 0.22 - 0.004, i * hh); } // terrasse plantée, garde-corps
      fen(0, zo, i * hh, w, hh, di, 3, Math.max(1, Math.round(floors / 3)));
    }
    for (let i = 1; i < 3; i++) for (const lx of [-0.3, 0, 0.3]) { const r = rot(w * lx, d * (0.61 - 0.22 * i), ry); m.body.ball(0.016, lx ? 0x6c9c3a : 0xe2504a, { x: x + r.x, y: y + i * hh + 0.014, z: z + r.z }, 1); } // arbustes des terrasses
    B(m.win, w * 0.3, 0.06, 0.008, 0xcfeaf2, 0, d / 2 + 0.003, 0); B(m.body, w * 0.4, 0.008, 0.05, accent, 0, d / 2 + 0.025, 0.07);
    toit(0, -d * 0.22, h, w, d * 0.56);
  } else if (kind === 2) {                                                                    // tour vitrée
    B(m.body, w, h, d, 0xbcd8ea, 0, 0, 0);
    for (let f = 1; f <= floors; f++) B(m.body, w + 0.016, 0.008, d + 0.016, PAL.white, 0, 0, f * h / floors - 0.005);
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B(m.body, 0.014, h, 0.014, PAL.white, cx * w / 2, cz * d / 2, 0);
    for (let f = 0; f < floors; f++) B(m.win, w + 0.004, 0.028, d + 0.004, 0xfff0c8, 0, 0, (f + 0.35) * h / floors);
    B(m.body, w * 0.8, 0.006, d * 0.8, 0x8fb63c, 0, 0, h); B(m.body, w * 0.5, 0.008, 0.07, accent, 0, d / 2 + 0.035, 0.075);                 // toit végétalisé, auvent
    B(m.neon, w * 0.34, 0.022, 0.006, accent, 0, d / 2 + 0.011, h - 0.045); B(m.body, 0.012, h + 0.03, 0.03, accent, w / 2 + 0.006, d * 0.3, 0);            // enseigne lumineuse, lame de couleur
    B(m.win, w * 0.5, 0.06, 0.008, 0xcfeaf2, 0, d / 2 + 0.003, 0);
    toit(0, 0, h + 0.006, w * 0.7, d * 0.7, true);
    trumeaux(det(m, 2).body, { x, y, z, ry }, w, d, 0, h, PAL.white, 0.035); // de près : les meneaux blancs entre les dalles
  } else if (kind === 3) {                                                                    // terre cuite à loggias
    const brique = rng.pick([0xd9a27a, 0xcf9470, 0xe0b088]);
    B(m.body, w, h, d, brique, 0, 0, 0); B(m.body, w + 0.01, 0.07, d + 0.01, PAL.white, 0, 0, 0); B(m.body, w + 0.012, 0.02, d + 0.012, PAL.white, 0, 0, h);
    for (let f = 1; f < floors; f++) for (const sz of [-1, 1]) {                              // loggias : creux sombre, dalle blanche, garde-corps
      B(m.body, w * 0.34, h / floors * 0.8, 0.006, 0x3d3a44, -w * 0.22 * sz, sz * (d / 2 + 0.002), f * h / floors);
      B(m.body, w * 0.38, 0.008, 0.03, PAL.white, -w * 0.22 * sz, sz * (d / 2 + 0.015), f * h / floors); B(m.body, w * 0.38, 0.02, 0.004, accent, -w * 0.22 * sz, sz * (d / 2 + 0.03), f * h / floors + 0.008);
    }
    for (const lx of [-0.4, 0.4]) for (const lz of [-0.35, 0.35]) B(m.body, 0.008, 0.06, 0.008, 0xb07a4a, w * lx, d * lz, h + 0.02);      // pergola du toit
    for (let k = 0; k < 5; k++) B(m.body, 0.006, 0.006, d * 0.8, 0xb07a4a, w * (-0.4 + k * 0.2), 0, h + 0.08);
    fen(w * 0.2, 0, 0, w * 0.5, h, d, 2, floors);
    for (let f = 1; f < floors; f += 2) for (const sz of [-1, 1]) B(m.body, w * 0.3, 0.01, 0.008, f % 4 === 1 ? 0xe2504a : 0x6c9c3a, -w * 0.22 * sz, sz * (d / 2 + 0.034), f * h / floors + 0.028); // jardinières des loggias
    B(m.win, w * 0.24, 0.055, 0.008, 0xcfeaf2, w * 0.2, d / 2 + 0.008, 0); B(m.body, 0.006, h, 0.006, 0xb8bcc6, -w / 2 - 0.003, -d / 2 + 0.02, 0);
    toit(0, 0, h + 0.02, w, d);
  } else if (kind === 4) {                                                                    // plots jumeaux
    B(m.body, w * 1.06, 0.09, d * 1.06, ACRO, 0, 0, 0); B(m.body, w * 1.06 + 0.008, 0.014, d * 1.06 + 0.008, accent, 0, 0, 0.079);
    [[-0.29, h, blanc], [0.29, h * 0.72, 0xeef0f4]].forEach(([lx, th, c]) => {
      const tw = w * 0.42, fl = Math.round(th * 9);
      B(m.body, tw, th - 0.09, d * 0.9, c, w * lx, 0, 0.09); B(m.body, tw + 0.012, 0.02, d * 0.9 + 0.012, ACRO, w * lx, 0, th);
      for (let f = 2; f < fl; f += 2) B(m.body, tw + 0.016, 0.01, d * 0.9 + 0.016, accent, w * lx, 0, f * th / fl);
      fen(w * lx, 0, 0.09, tw, th - 0.09, d * 0.9, 2, Math.max(1, fl - 1)); toit(w * lx, 0, th + 0.02, tw, d * 0.9, true);
      const n = Math.max(1, fl - 1); for (let r = 1; r < n; r += 2) balcon(det(m, 2).body, { x, y, z, ry }, tw * 0.8, w * lx, d * 0.45, 0.09 + (r + 0.3) * (th - 0.09) / n - 0.005); // de près : des balcons devant les portes-fenêtres
    });
    B(m.win, w * 0.9, 0.045, 0.008, 0xcfeaf2, 0, d * 0.53 + 0.003, 0.015); for (const k of [-1, 0, 1]) B(m.body, w * 0.22, 0.006, 0.03, k ? accent : PAL.white, w * 0.3 * k, d * 0.53 + 0.018, 0.066); // vitrines et stores du socle
    B(m.body, w * 0.2, 0.03, d * 0.4, VERRE, 0, 0, h * 0.45); B(m.win, w * 0.2 + 0.002, 0.014, d * 0.4 + 0.004, 0xfff0c8, 0, 0, h * 0.45 + 0.008); // passerelle vitrée
  } else {                                                                                    // barre blanche à bandeaux
    B(m.body, w, h, d, blanc, 0, 0, 0);
    for (let k = 1; k < 4; k++) B(m.body, w + 0.02, 0.018, d + 0.02, accent, 0, 0, h * k / 4);
    B(m.body, w + 0.012, 0.025, d + 0.012, ACRO, 0, 0, h);
    for (let f = 1; f < floors; f += 2) for (const sz of [-1, 1]) { B(m.body, w * 0.78, 0.01, 0.036, 0xe6e2ea, 0, sz * (d / 2 + 0.018), f * h / floors); B(m.body, w * 0.78, 0.022, 0.004, accent, 0, sz * (d / 2 + 0.035), f * h / floors + 0.01); } // balcons
    B(m.body, w * 0.4, 0.008, 0.06, accent, 0, d / 2 + 0.03, 0.07);                           // auvent
    toit(0, 0, h + 0.025, w, d); fen(0, 0, 0, w, h, d, 3, floors);
    B(m.body, w + 0.006, 0.02, d + 0.006, 0xb8b2ba, 0, 0, 0); B(m.body, 0.006, h, 0.006, 0xb8bcc6, -w / 2 - 0.003, -d / 2 + 0.02, 0);                        // soubassement, descente d'eau
    for (let f = 2; f < floors; f += 3) B(m.body, 0.02, 0.015, 0.03, 0xc8ccd4, w / 2 + 0.01, (f % 2 ? 1 : -1) * d * 0.25, f * h / floors);               // climatiseurs en façade
  }
}

/** Une tour de bureaux (MODELS.tours) en (x, z), posée à la hauteur y ; son toit est noté dans m.roofs. */
function tour(m, x, z, y, rng, w = 0.26 + rng() * 0.08, h = 1.1 + rng() * 1.0) {
  const glassy = rng() < 0.5;
  m.body.box(w, h, w, glassy ? 0xcfe3ee : PAL.white, { x, y, z });
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.014, h, 0.014, glassy ? 0xeef4f8 : 0xd6dae2, { x: x + cx * w / 2, y, z: z + cz * w / 2 });
  m.body.box(w + 0.02, 0.04, w + 0.02, 0xe4e8ee, { x, y: y + 0.06, z });
  m.body.box(w * 0.75, h * 0.18, w * 0.75, glassy ? 0xb7d3e2 : 0xe9e9ee, { x, y: y + h, z });
  m.body.box(w * 0.8, 0.02, w * 0.8, 0xd0d4dc, { x, y: y + h * 1.18, z });
  m.roofs.push({ x, y: y + h * 1.18 + 0.02, z, w: w * 0.8, d: w * 0.8, ry: 0, small: true });
  const k = Math.min(1, w / 0.3); // antenne et feu à l'échelle des tours réduites (quartiers)
  m.body.cyl(0.006 * k, 0.01 * k, 0.25 * k, 4, PAL.grey, { x, y: y + h * 1.18, z });
  m.neon.box(0.03 * k, 0.03 * k, 0.03 * k, 0xff3b3b, { x, y: y + h * 1.18 + 0.25 * k, z });
  for (let k = 0; k < Math.round(h * 7); k++) {
    m.win.box(w + 0.006, 0.035, w + 0.006, 0xfff0c8, { x, y: y + 0.08 + k * (h - 0.1) / Math.round(h * 7), z });
  }
  // de près : corniche du fût, vitrines du rez-de-chaussée sur leur soubassement, porte et marquise du hall (niveau 1) ;
  // meneaux des vitrines et des étages sur les quatre faces (niveau 2)
  const t = { x, y, z, ry: 0 }, a = det(m, 1), b = det(m, 2).body, L = w * 0.8, n = Math.round(L / 0.025);
  pave(a.body, t, w + 0.016, 0.01, w + 0.016, 0xe4e8ee, 0, 0, h - 0.01);
  for (let k = 0; k < 4; k++) { const f = { x, y, z, ry: k * Math.PI / 2 };
    pave(a.win, f, L, 0.04, 0.004, 0xfff0c8, 0, w / 2 + 0.002, 0.008); pave(a.body, f, L + 0.006, 0.008, 0.008, 0x4a4f58, 0, w / 2 + 0.003);
    for (let i = 1; i < n; i++) pave(b, f, 0.003, 0.04, 0.008, 0x4a4f58, -L / 2 + i * L / n, w / 2 + 0.003, 0.008); }
  pave(a.body, t, 0.03, 0.046, 0.008, 0x3d3a44, 0, w / 2 + 0.005); pave(a.body, t, w * 0.5, 0.005, 0.045, 0x4a4f58, 0, w / 2 + 0.022, 0.054);
  trumeaux(b, t, w, w, 0.1, h, glassy ? 0xeef4f8 : 0xd6dae2);
}

/** Un gratte-ciel (MODELS.gratteciel) de côté w et de hauteur h0 (± 15 %) en (x, z). */
function gratte(m, x, z, y, w, h0, rng) {
  const h = h0 * (0.85 + rng() * 0.3), glass = rng() < 0.55;
  const base = glass ? rng.pick([0xbcd8ea, 0xcfe3ee, 0xa9c8e0]) : rng.pick([PAL.white, 0xeceef2]);
  m.body.box(w, h, w, base, { x, y, z });
  if (rng() < 0.6) { m.body.box(w * 0.7, h * 0.15, w * 0.7, base, { x, y: y + h, z }); m.roofs.push({ x, y: y + h * 1.15, z, w: w * 0.7, d: w * 0.7, ry: 0, small: true }); }
  else m.roofs.push({ x, y: y + h, z, w, d: w, ry: 0, small: true });
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.012, h, 0.012, 0xe8eef4, { x: x + cx * w / 2, y, z: z + cz * w / 2 });
  const nb = Math.round(h * 8);
  for (let k = 0; k < nb; k++) m.win.box(w + 0.006, 0.03, w + 0.006, 0xfff0c8, { x, y: y + 0.06 + k * (h - 0.08) / nb, z });
  if (h > 2) { m.body.cyl(0.006, 0.01, 0.35, 4, PAL.grey, { x, y: y + h * 1.15, z }); m.neon.box(0.03, 0.03, 0.03, 0xff3b3b, { x, y: y + h * 1.15 + 0.35, z }); }
}

export const MODELS = {
  maisons(rng) {
    const m = M(); const y = plot(m, 0.86);
    const slots = [[0, 0], [0.42, 0.18], [-0.38, 0.28], [0.1, -0.45], [-0.32, -0.3], [0.38, -0.3], [-0.05, 0.5]];
    for (const [x, z] of slots) if (rng() < 0.85) house(m, x + (rng() - 0.5) * 0.06, z + (rng() - 0.5) * 0.06, rng.int(0, 5) * Math.PI / 3 + (rng() - 0.5) * 0.3, rng, y);
    m.body.ball(0.08, 0x6aa548, { x: 0.25, y: y + 0.1, z: 0.45 });
    m.height = 0.4; return m;
  },
  immeubles(rng) {
    const m = M(); const y = plot(m);
    const k0 = rng.int(0, 4); // trois variantes différentes par parcelle
    [[-0.25, -0.12], [0.24, 0.1], [-0.02, 0.4]].forEach(([x, z], i) => immeuble(m, x, z, rng.int(0, 2) * Math.PI / 3, rng, y, (k0 + i * 2) % 5));
    m.height = 1.0; return m;
  },
  tours(rng) {
    const m = M(); const y = plot(m);
    const n = rng() < 0.5 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n + rng(), r = n === 1 ? 0 : 0.28;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      tour(m, x, z, y, rng);
    }
    m.height = 2.2; return m;
  },
  phare(rng) {
    const m = M();
    m.body.cyl(0.16, 0.18, 0.06, 8, PAL.offw);
    m.body.add(new THREE.CylinderGeometry(0.075, 0.12, 0.9, 10, 6).translate(0, 0.45, 0), (x, y) => (Math.floor(y / 0.15) % 2 ? PAL.red : PAL.white), { y: 0.06 });
    m.body.cyl(0.12, 0.12, 0.03, 10, PAL.dark, { y: 0.96 });
    m.win.cyl(0.07, 0.07, 0.1, 8, 0xfff2b0, { y: 0.99 });
    m.body.cone(0.09, 0.08, 8, PAL.red, { y: 1.09 });
    house(m, 0.3, 0.15, 0.4, rng);
    m.height = 1.2; return m;
  },
  dome(rng) {
    const m = M(); const y = plot(m);
    const g = new THREE.IcosahedronGeometry(0.6, 1);
    m.body.add(g, (x, yy, z, i) => (yy < 0.02 ? PAL.white : (i % 3 ? 0xa8e2ee : 0xd6f2f8)), { y: y - 0.12, sy: 0.85 });
    m.win.ball(0.3, 0x9ff0ff, { y: y + 0.05, sy: 0.6 });
    m.body.cyl(0.62, 0.62, 0.06, 12, PAL.white, { y });
    m.body.add(new THREE.TorusGeometry(0.66, 0.035, 6, 32, Math.PI * 1.2), PAL.white, { y: y + 0.04, rx: 0, rz: 0, ry: 0.4 });
    m.body.add(new THREE.TorusGeometry(0.72, 0.02, 5, 32), 0xe6eaf0, { y: y + 0.03, rx: Math.PI / 2 });
    m.height = 0.6; return m;
  },
  antennes(rng) {
    const m = M(); const y = plot(m);
    for (const [x, z, s] of [[-0.3, -0.15, 1], [0.32, 0.05, 0.85], [-0.02, 0.42, 0.7]]) {
      m.body.cyl(0.04, 0.06, 0.22 * s, 6, PAL.offw, { x, y, z });
      const bowl = [[0, 0], [0.1, 0.012], [0.2, 0.05], [0.28, 0.12], [0.27, 0.135], [0.19, 0.07], [0.09, 0.03], [0, 0.02]].map(([a, b]) => [a * s, b * s]);
      const ry = rng() * 6;
      m.body.lathe(bowl, 16, (xx, yy, zz, t) => {                                          // dos tressé, face blanche
        const j = Math.floor(t / 2) % 7, seg = Math.floor(t / 14);
        if (j <= 3) return (seg + j) % 2 ? 0x8a5a36 : 0x5e3c24;
        return t % 2 ? PAL.white : 0xeef0f4;
      }, { x, y: y + 0.2 * s, z, rx: 0.65, ry });
      m.body.add(new THREE.TorusGeometry(0.28 * s, 0.012 * s, 4, 20).rotateX(Math.PI / 2).translate(0, 0.128 * s, 0), 0x7a4e30, { x, y: y + 0.2 * s, z, rx: 0.65, ry });
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; m.body.add(new THREE.BoxGeometry(0.006 * s, 0.006 * s, 0.26 * s).translate(0, 0.07 * s, 0.13 * s).rotateY(a), 0x6e4428, { x, y: y + 0.2 * s, z, rx: 0.65, ry }); }
      // Fourche (deux bras) + plateau tournant + nervures arrière
      m.body.cyl(0.09 * s, 0.1 * s, 0.03 * s, 10, 0x8a6a4a, { x, y: y + 0.17 * s, z });
      for (const sd of [-1, 1]) { const o = rot(sd * 0.2 * s, 0, ry); m.body.seg([x + o.x, y + 0.18 * s, z + o.z], [x + o.x * 1.2, y + 0.3 * s, z + o.z * 1.2], 0.012 * s, 0x6e5238); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const o = rot(Math.cos(a) * 0.22 * s, Math.sin(a) * 0.22 * s, ry); m.body.seg([x, y + 0.2 * s, z], [x + o.x, y + 0.24 * s, z + o.z], 0.006 * s, 0x6e5238); }
    }
    m.height = 0.6; return m;
  },
  meteo(rng) {
    const m = M(); const y = plot(m);
    m.body.box(0.3, 0.2, 0.25, PAL.white, { x: -0.2, y, z: 0.1 });
    m.body.roof(0.33, 0.28, 0.08, PAL.roofB, { x: -0.2, y: y + 0.2, z: 0.1 });
    m.body.cyl(0.012, 0.016, 0.85, 5, PAL.grey, { x: 0.3, y, z: -0.1 });
    m.body.ball(0.16, PAL.white, { x: 0.1, y: y + 0.3, z: -0.42 }, 1);
    m.body.cyl(0.06, 0.08, 0.16, 6, PAL.offw, { x: 0.1, y, z: -0.42 });
    m.neon.box(0.03, 0.03, 0.03, 0xff3b3b, { x: 0.3, y: y + 0.86, z: -0.1 });
    const cups = new Geo();
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; cups.box(0.14, 0.008, 0.008, PAL.grey, { x: Math.cos(a) * 0.07, z: Math.sin(a) * 0.07, ry: -a }); cups.ball(0.025, PAL.orange, { x: Math.cos(a) * 0.14, z: Math.sin(a) * 0.14 }); }
    m.parts.push({ id: 'anemo', geo: cups.build(), pivot: [0.3, y + 0.85, -0.1], axis: 'y', speed: 'wind' });
    windows(m, 0.3, 0.2, 0.25, y, 2, 1, { x: -0.2, z: 0.1 });
    m.height = 0.9; return m;
  },
  fusee(rng) {
    const m = M(); const y = plot(m);
    m.body.hexp(0.5, 0.08, 0x8d8996, { y });
    m.neon.hexRing(0.5, 0.46, y + 0.081, PAL.orange);
    // Tour de lancement en treillis

    m.body.box(0.26, 0.2, 0.26, 0x4e4a58, { x: 0.42, y, z: -0.42 });
    m.body.box(0.26, 0.2, 0.26, 0x4e4a58, { x: 0.42, y, z: 0.42 });
    m.body.hexp(0.3, 0.02, 0xc86a3a, { y: y + 0.08 });                                    // table de lancement orangée
    m.height = 2.5;
    m.rocket = true;
    return m;
  },

  // ── Énergie ────────────────────────────────────────────────
  centrale(rng) {
    const m = M(); const y = plot(m);
    const prof = [[0.3, 0], [0.24, 0.3], [0.18, 0.62], [0.2, 0.9], [0.205, 0.92]];
    for (const [x, z] of [[-0.3, -0.22], [0.12, -0.36]]) {
      m.body.add(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 20, 0, Math.PI * 2).translate(0, 0, 0), (xx, yy, zz) => {
        const lx = xx - x, lz = zz - z, ang = Math.atan2(lz, lx) / (Math.PI * 2);
        if (yy - y > 0.6 && yy - y < 0.86) return (((ang * 10 + (yy - y) * 9) % 1) + 1) % 1 < 0.5 ? PAL.orange : PAL.white;
        return yy - y > 0.86 ? 0xd9d4cc : PAL.white;
      }, { x, y, z });
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; m.body.box(0.025, 0.05, 0.025, 0xc9c3b8, { x: x + Math.cos(a) * 0.29, y, z: z + Math.sin(a) * 0.29 }); }
      m.emitters.push({ x, y: y + 0.95, z, type: 'steam', rate: 7 });
    }
    m.body.box(0.42, 0.28, 0.3, PAL.offw, { x: 0.18, y, z: 0.25 });
    m.roofs.push({ x: 0.1, y: y + 0.28, z: 0.25, w: 0.3, d: 0.26, ry: 0 });
    m.body.box(0.44, 0.03, 0.32, PAL.orange, { x: 0.18, y: y + 0.2, z: 0.25 });
    m.body.cyl(0.05, 0.06, 0.75, 8, (x, yy) => (yy > 0.55 ? PAL.red : PAL.white), { x: 0.38, y, z: 0.32 });
    m.emitters.push({ x: 0.38, y: y + 0.78, z: 0.32, type: 'smoke', rate: 3 });
    m.body.cyl(0.14, 0.14, 0.18, 10, PAL.steel, { x: -0.25, y, z: 0.35 });
    m.body.ball(0.14, PAL.white, { x: -0.25, y: y + 0.18, z: 0.35 });
    windows(m, 0.42, 0.28, 0.3, y, 4, 2, { x: 0.18, z: 0.25 });
    m.height = 1.0; return m;
  },
  eolienne(rng) {
    const m = M();
    m.body.cyl(0.07, 0.09, 0.05, 8, PAL.offw);
    m.body.add(new THREE.CylinderGeometry(0.022, 0.045, 1.45, 10).translate(0, 0.725, 0), (x, yy) => (yy > 0.12 && yy < 0.24 ? PAL.red : PAL.white), { y: 0.05 });
    m.body.box(0.07, 0.07, 0.17, PAL.white, { y: 1.47, z: 0.02 });
    m.neon.box(0.025, 0.025, 0.025, 0xff3b3b, { y: 1.55 });
    const rotor = new Geo();
    rotor.ball(0.04, PAL.white);
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3;
      rotor.add(new THREE.BoxGeometry(0.045, 0.62, 0.012).translate(0, 0.33, 0), (x, yy, z) => (Math.hypot(x, yy) > 0.55 ? PAL.red : PAL.white), { rz: a });
    }
    m.parts.push({ id: 'rotor', geo: rotor.build(), pivot: [0, 1.5, 0.12], axis: 'z', speed: 'windfast' });
    m.height = 1.7; return m;
  },
  solaire(rng) {
    const m = M(); const y = plot(m);
    if (STYLE.plots === 'herbe') {
      for (let r = -2; r <= 2; r++) for (let c = -3; c <= 3; c++) {
        const x = c * 0.2 + (r % 2 ? 0.1 : 0), z = r * 0.24;
        if (Math.abs(z) > 0.6 || Math.abs(x) > 0.78 - Math.abs(z) * 0.577) continue;
        m.body.box(0.012, 0.06, 0.012, PAL.grey, { x, y: 0, z });
        m.body.box(0.19, 0.012, 0.15, 0xe8ecf2, { x, y: 0.07, z, rx: -0.35 });
        m.body.box(0.17, 0.006, 0.13, 0x4f8ee8, { x, y: 0.079, z: z + 0.003, rx: -0.35 });
        m.neon.box(0.17, 0.002, 0.004, 0x9cc8ff, { x, y: 0.084, z: z - 0.02, rx: -0.35 });
      }
      m.height = 0.2; m.panelGlow = true; m.grassField = true; return m;
    }
    const spots = [[0, 0], [0.42, 0.24], [-0.42, 0.24], [0, -0.48], [0.42, -0.24], [-0.42, -0.24], [0, 0.48]];
    for (const [x, z] of spots) {
      m.body.cyl(0.02, 0.03, 0.1, 6, PAL.grey, { x, y, z });
      m.body.hexp(0.245, 0.03, PAL.orange, { x, y: y + 0.1, z, rx: -0.18 });
      m.body.hexp(0.215, 0.012, 0x1c2f8a, { x, y: y + 0.128, z, rx: -0.18 });
      m.neon.hexp(0.19, 0.006, 0x3f7bff, { x, y: y + 0.141, z, rx: -0.18 });
    }
    m.height = 0.25; m.panelGlow = true; return m;
  },
  reacteur(rng) {
    const m = M(); const y = plot(m);
    m.body.cyl(0.4, 0.42, 0.05, 20, 0xf0e2e6, { y });                                      // socle
    m.body.cyl(0.34, 0.36, 0.17, 20, 0xe05a74, { y: y + 0.05 });                            // cuve
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; m.body.box(0.035, 0.15, 0.02, 0xc8445e, { x: Math.cos(a) * 0.35, y: y + 0.06, z: Math.sin(a) * 0.35, ry: -a }); }
    m.body.cyl(0.37, 0.37, 0.035, 20, 0xf6eef0, { y: y + 0.21 });                           // ceinture blanche
    m.body.lathe([[0.33, 0], [0.3, 0.08], [0.22, 0.15], [0.1, 0.19], [0.0, 0.2]], 20, (x, yy, z, i) => (i % 2 ? 0xd6496a : 0xe9667f), { y: y + 0.245 });
    m.body.cyl(0.075, 0.09, 0.04, 12, 0xf6eef0, { y: y + 0.43 });
    m.neon.cyl(0.055, 0.055, 0.03, 12, 0xffd6f0, { y: y + 0.47 });                          // cœur lumineux
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; m.neon.box(0.026, 0.026, 0.026, 0xff9ad6, { x: Math.cos(a) * 0.36, y: y + 0.225, z: Math.sin(a) * 0.36 }); }
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2 + 0.2; m.body.ball(0.012, 0x9a3448, { x: Math.cos(a) * 0.27, y: y + 0.33, z: Math.sin(a) * 0.27 }); }
    m.height = 0.6; return m;
  },
  geothermie(rng) {
    const m = M(); const y = plot(m);
    m.body.box(0.5, 0.2, 0.3, PAL.offw, { y, z: 0.2 });
    m.body.box(0.52, 0.03, 0.32, PAL.teal, { y: y + 0.2, z: 0.2 });
    for (const x of [-0.25, 0.25]) {
      m.body.cyl(0.1, 0.12, 0.45, 10, PAL.steel, { x, y, z: -0.3 });
      m.emitters.push({ x, y: y + 0.48, z: -0.3, type: 'steam', rate: 5 });
    }
    m.body.add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6).rotateZ(Math.PI / 2), PAL.grey, { y: y + 0.32, z: -0.3 });
    windows(m, 0.5, 0.2, 0.3, y, 4, 1, { z: 0.2 });
    m.height = 0.6; return m;
  },
  raffinerie(rng) {
    const m = M(); const y = plot(m);
    for (const [x, z, h] of [[-0.35, -0.2, 0.9], [-0.15, -0.35, 1.1], [0.05, -0.2, 0.75]]) {
      m.body.cyl(0.07, 0.08, h, 8, (xx, yy) => (Math.floor(yy * 6) % 3 === 0 ? 0xd7d9de : PAL.steel), { x, y, z });
      m.body.cyl(0.09, 0.09, 0.02, 8, PAL.dark, { x, y: y + h * 0.6, z });
    }
    for (const [x, z] of [[0.3, 0.3], [-0.05, 0.38], [0.35, -0.12]]) {
      m.body.cyl(0.14, 0.14, 0.16, 12, PAL.white, { x, y, z });
      m.body.cyl(0.145, 0.145, 0.02, 12, PAL.orange, { x, y: y + 0.12, z });
    }
    m.body.add(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6).rotateZ(Math.PI / 2), PAL.grey, { x: -0.05, y: y + 0.45, z: -0.25 });
    m.body.add(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6).rotateX(Math.PI / 2), PAL.grey, { x: 0.15, y: y + 0.3, z: 0.05 });
    m.body.cyl(0.02, 0.03, 1.3, 5, PAL.dark, { x: 0.45, y, z: 0.05 });
    m.neon.cone(0.05, 0.12, 6, 0xffa040, { x: 0.45, y: y + 1.3, z: 0.05 });
    m.emitters.push({ x: 0.45, y: y + 1.42, z: 0.05, type: 'dark', rate: 3 }, { x: -0.15, y: y + 1.12, z: -0.35, type: 'steam', rate: 2 });
    m.height = 1.3; return m;
  },
  usine(rng) {
    const m = M(); const y = plot(m);
    const wall = rng.pick([PAL.blue, 0x4a7fd0, PAL.offw]);
    m.body.box(0.6, 0.22, 0.42, wall, { y, z: 0.05 });
    m.body.box(0.14, 0.15, 0.012, 0x8a8f99, { x: -0.12, y, z: 0.265 });             // porte de quai
    for (let k = 0; k < 5; k++) m.body.box(0.14, 0.004, 0.014, 0x6a6f78, { x: -0.12, y: y + 0.02 + k * 0.03, z: 0.268 });
    for (let k = 0; k < 4; k++) m.body.roof(0.15, 0.44, 0.1, k % 2 ? PAL.white : 0xd6dbe6, { x: -0.225 + k * 0.15, y: y + 0.22, z: 0.05, ry: Math.PI / 2 });
    m.body.cyl(0.06, 0.07, 0.85, 8, (x, yy) => (Math.floor(yy / 0.14) % 2 ? PAL.red : PAL.white), { x: 0.35, y, z: -0.32 });
    m.emitters.push({ x: 0.35, y: y + 0.88, z: -0.32, type: 'smoke', rate: 5 });
    for (const x of [-0.35, -0.12]) { m.body.cyl(0.1, 0.1, 0.22, 10, 0x6f9be8, { x, y, z: -0.35 }); m.body.ball(0.1, 0x9dbcf2, { x, y: y + 0.22, z: -0.35, sy: 0.5 }); }
    windows(m, 0.6, 0.22, 0.42, y, 5, 1, { z: 0.05 });
    m.height = 0.9; return m;
  },
  mine(rng) { // mine de cristal : massif rocheux percé d'une galerie, wagonnets sur rails, chevalement, trémie et atelier
    const m = M(); const y = plot(m);
    m.body.hexp(0.62, 0.02, 0x8a7d70, { y });
    for (const [x, z, r, c] of [[-0.3, -0.32, 0.2, 0x8f8478], [-0.46, -0.16, 0.14, 0x7a6f66], [-0.14, -0.44, 0.15, 0x857a6e], [-0.36, -0.5, 0.12, 0x7a6f66], [-0.5, -0.36, 0.11, 0x8f8478]])
      m.body.add(new THREE.DodecahedronGeometry(r), c, { x, y: y + r * 0.45, z, sy: 0.85, ry: rng() * 3 });
    for (let k = 0; k < 7; k++) {                                                             // cristaux qui affleurent sur le massif
      const a = rng() * 6.28, r = rng() * 0.18, s = 0.5 + rng() * 0.7;
      m.body.add(new THREE.OctahedronGeometry(0.06), rng() < 0.6 ? 0xf0a8d0 : 0xf6f0ff, { x: -0.32 + Math.cos(a) * r, y: y + 0.2 + rng() * 0.06, z: -0.32 + Math.sin(a) * r, sy: 2.2 * s, s, rx: (rng() - 0.5) * 0.7, rz: (rng() - 0.5) * 0.7 });
    }
    m.neon.ball(0.035, 0xff9ad6, { x: -0.3, y: y + 0.28, z: -0.3 });
    m.body.box(0.11, 0.1, 0.08, 0x1e1a22, { x: -0.17, y, z: -0.17, ry: -0.78 });                // entrée de la galerie
    m.body.box(0.24, 0.16, 0.2, PAL.yellow, { x: 0.42, y, z: 0.3 }); m.body.box(0.26, 0.02, 0.22, 0x3d3a44, { x: 0.42, y: y + 0.16, z: 0.3 });   // atelier
    m.roofs.push({ x: 0.42, y: y + 0.18, z: 0.3, w: 0.24, d: 0.2, ry: 0, small: true });
    windows(m, 0.24, 0.16, 0.2, y, 2, 1, { x: 0.42, z: 0.3 });
    m.height = 0.6; return m;
  },

  // ── Agriculture ───────────────────────────────────────────
  champ(rng) {
    const m = M();
    // Terre labourée (sillons) ; les épis sont ajoutés par la végétation
    m.body.hexp(0.86, 0.015, 0x8a6a3a);
    for (let k = -5; k <= 5; k++) {
      const z = k * 0.17, half = Math.max(0, (0.84 - Math.abs(z) * 0.577) * 0.96);
      if (half < 0.05) continue;
      m.body.box(half * 2, 0.012, 0.06, 0x6e5230, { y: 0.015, z });
    }
    m.height = 0.3; m.flat = true; return m;
  },
  pivot(rng) {
    const m = M();
    for (let k = 7; k >= 1; k--) m.body.cyl(k * 0.118, k * 0.118, 0.03 + (7 - k) * 0.003, 28, k % 2 ? 0xe58a2c : 0xf6ad52);
    m.body.hexp(0.86, 0.012, 0x8fae4a);
    m.body.cyl(0.04, 0.05, 0.14, 6, PAL.steel, { y: 0.03 });
    const arm = new Geo();
    arm.box(0.8, 0.02, 0.025, PAL.steel, { x: 0.4, y: 0.1 });
    for (let k = 1; k <= 4; k++) { arm.box(0.02, 0.1, 0.02, PAL.grey, { x: k * 0.2, y: 0.0 }); arm.cyl(0.03, 0.03, 0.02, 6, PAL.dark, { x: k * 0.2, rx: Math.PI / 2, z: 0.0 }); }
    m.parts.push({ id: 'arm', geo: arm.build(), pivot: [0, 0.03, 0], axis: 'y', speed: 0.25 });
    m.height = 0.15; m.flat = true; return m;
  },
  verger(rng) {
    const m = M();
    m.body.hexp(0.86, 0.01, 0x7da243);
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
      const x = c * 0.28 + (r % 2 ? 0.14 : 0), z = r * 0.26;
      if (Math.hypot(x, z) > 0.7) continue;
      m.body.cyl(0.015, 0.02, 0.1, 4, PAL.wood, { x, z });
      m.body.ball(0.1, rng() < 0.5 ? 0x5f9e3a : 0x6fae3e, { x, y: 0.17, z });
      for (let f = 0; f < 3; f++) m.body.ball(0.025, 0xe23b3b, { x: x + (rng() - 0.5) * 0.14, y: 0.17 + (rng() - 0.3) * 0.1, z: z + (rng() - 0.5) * 0.14 });
    }
    m.height = 0.3; m.flat = true; return m;
  },
  serre(rng) { // serres horticoles : deux nefs vitrées à charpente blanche, éclairage de culture violet, local technique, cuves
    const m = M(); const y = plot(m);
    for (const z of [-0.2, 0.16]) {
      m.body.box(0.63, 0.015, 0.31, 0xd8d2c8, { x: -0.08, y, z });
      m.body.box(0.62, 0.1, 0.3, 0xcfeee4, { x: -0.08, y, z });
      m.body.roof(0.63, 0.31, 0.09, 0xe2f6f0, { x: -0.08, y: y + 0.1, z });
      m.win.box(0.6, 0.06, 0.304, 0xc58cff, { x: -0.08, y: y + 0.025, z });                    // lampes de culture, vues à travers le vitrage
      for (let k = 0; k <= 6; k++) {                                                          // charpente : poteaux et chevrons
        const x = -0.39 + k * 0.62 / 6;
        m.body.box(0.008, 0.1, 0.308, 0xf4f4f4, { x, y, z });
        for (const s of [-1, 1]) m.body.seg([x, y + 0.1, z + s * 0.155], [x, y + 0.192, z], 0.004, 0xf4f4f4);
      }
      m.body.box(0.64, 0.008, 0.012, 0xf4f4f4, { x: -0.08, y: y + 0.188, z }); m.body.box(0.63, 0.008, 0.31, 0xf4f4f4, { x: -0.08, y: y + 0.096, z });
      m.body.box(0.006, 0.075, 0.07, 0x7f8a96, { x: 0.233, y, z });                            // porte coulissante
      for (let k = 0; k < 3; k++) m.body.box(0.05, 0.004, 0.06, 0xbfe0ea, { x: -0.3 + k * 0.22, y: y + 0.165, z: z + 0.07, rx: 0.55 }); // ouvrants de toit
    }
    m.body.box(0.2, 0.14, 0.22, PAL.white, { x: 0.5, y, z: -0.22 }); m.body.box(0.21, 0.025, 0.23, PAL.teal, { x: 0.5, y: y + 0.115, z: -0.22 });   // local technique
    m.roofs.push({ x: 0.5, y: y + 0.14, z: -0.22, w: 0.2, d: 0.22, ry: 0, small: true });
    windows(m, 0.2, 0.14, 0.22, y, 2, 1, { x: 0.5, z: -0.22 });
    m.height = 0.3; return m;
  },
  ferme(rng) {
    const m = M(); const y = plot(m);
    m.body.box(0.36, 0.22, 0.26, 0xc8402f, { x: -0.1, y, z: 0.1 });
    m.body.roof(0.4, 0.3, 0.13, 0x6b3a32, { x: -0.1, y: y + 0.22, z: 0.1 });
    m.body.box(0.12, 0.14, 0.01, PAL.white, { x: -0.1, y, z: 0.235 });
    m.body.cyl(0.08, 0.08, 0.42, 10, PAL.steel, { x: 0.32, y, z: -0.15 });
    m.body.ball(0.08, PAL.steel, { x: 0.32, y: y + 0.42, z: -0.15, sy: 0.6 });
    house(m, 0.25, 0.35, 0.3, rng, y);
    m.height = 0.5; return m;
  },
  port(rng) { // terminal à conteneurs : quai clair, piles de conteneurs, portiques de quai, portique de parc, capitainerie
    const m = M(); const y = plot(m);
    m.body.box(1.2, 0.012, 0.86, 0xd6ccbc, { y, z: -0.12 });                                 // dalle du parc
    m.body.box(1.0, 0.08, 0.6, 0xd9d0c2, { y: -0.04, z: 0.55 });                             // quai
    for (let k = 0; k < 10; k++) m.body.box(0.05, 0.004, 0.02, k % 2 ? 0x2a2730 : PAL.yellow, { x: -0.45 + k * 0.1, y: 0.04, z: 0.84 }); // bord du quai rayé
    const cc = [0xd8433a, 0x3a6fd8, 0xf2b033, 0x3fa86b, 0xf07a2e, 0xe8e2d8, 0x8a4fb0];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
      const x = -0.42 + i * 0.168, z = -0.34 + r * 0.19, st = rng.int(1, 4);
      for (let k = 0; k < st; k++) {
        const c = rng.pick(cc);
        m.body.box(0.15, 0.066, 0.07, c, { x, y: y + 0.012 + k * 0.068, z });
        m.body.box(0.004, 0.056, 0.06, 0x3a3640, { x: x + 0.076, y: y + 0.017 + k * 0.068, z });     // portes
      }
    }
    m.height = 1.0; return m;
  },
  // ── Nouveaux bâtiments
  chimie(rng) { // complexe chimique : cuves, colonnes, tuyauteries
    const m = M(); const y = plot(m);
    for (const [x, z, r, h] of [[-0.35, -0.3, 0.13, 0.32], [-0.05, -0.38, 0.11, 0.26], [-0.38, 0.05, 0.12, 0.28]]) {
      m.body.cyl(r, r, h, 12, PAL.white, { x, y, z }); m.body.ball(r, 0xe8ecf2, { x, y: y + h, z, sy: 0.45 });
      m.body.cyl(r + 0.005, r + 0.005, 0.025, 12, PAL.teal, { x, y: y + h * 0.7, z });
    }
    for (const [x, z, h] of [[0.25, -0.25, 0.95], [0.4, 0.0, 0.7]]) {
      m.body.cyl(0.05, 0.06, h, 8, (xx, yy) => (Math.floor(yy * 7) % 3 === 0 ? 0xd6d9e0 : PAL.steel), { x, y, z });
      for (let k = 1; k < 4; k++) m.body.cyl(0.075, 0.075, 0.015, 8, PAL.dark, { x, y: y + h * k / 4, z });
    }
    const pipe = (x0, z0, x1, z1, yy, c = 0xc9c3b8) => { const L = Math.hypot(x1 - x0, z1 - z0); m.body.add(new THREE.CylinderGeometry(0.018, 0.018, L, 6).rotateZ(Math.PI / 2), c, { x: (x0 + x1) / 2, y: y + yy, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }); };
    pipe(-0.35, -0.3, 0.25, -0.25, 0.2); pipe(-0.05, -0.38, 0.4, 0.0, 0.14, PAL.orange); pipe(-0.38, 0.05, 0.25, -0.25, 0.3); pipe(0.25, -0.25, 0.4, 0.0, 0.5, PAL.teal);
    m.body.box(0.42, 0.18, 0.26, PAL.offw, { x: 0.1, y, z: 0.4 }); m.body.box(0.44, 0.025, 0.28, PAL.orange, { x: 0.1, y: y + 0.18, z: 0.4 });
    windows(m, 0.42, 0.18, 0.26, y, 4, 1, { x: 0.1, z: 0.4 });
    m.neon.box(0.03, 0.03, 0.03, 0xff3b3b, { x: 0.25, y: y + 0.97, z: -0.25 });
    m.emitters.push({ x: 0.25, y: y + 0.97, z: -0.25, type: 'steam', rate: 3 }, { x: 0.4, y: y + 0.72, z: 0.0, type: 'smoke', rate: 2 });
    m.height = 1.0; return m;
  },
  composants(rng) { // usine de composants (semi-conducteurs) : salle blanche à bandeau vitré, cour des gaz, épurateur, aéroréfrigérant
    const m = M(); const y = plot(m);
    const accent = rng.pick([PAL.teal, 0x4fb0e0, PAL.lilac]), BLANC = 0xf7f8fa;
    m.body.box(0.6, 0.26, 0.4, BLANC, { x: -0.1, y, z: -0.12 });                                  // la salle blanche : un grand volume lisse
    m.body.box(0.612, 0.014, 0.412, 0xd9dde4, { x: -0.1, y: y + 0.26, z: -0.12 });                 // acrotère
    m.body.box(0.606, 0.012, 0.406, accent, { x: -0.1, y: y + 0.078, z: -0.12 });                  // filet de couleur sous le bandeau
    m.win.box(0.604, 0.04, 0.404, 0xd8f4ff, { x: -0.1, y: y + 0.095, z: -0.12 });                  // bandeau vitré continu
    m.body.box(0.3, 0.14, 0.16, 0xe6ebf0, { x: -0.22, y, z: 0.16 }); m.body.box(0.31, 0.012, 0.17, accent, { x: -0.22, y: y + 0.14, z: 0.16 }); // bureaux et sas d'habillage
    m.roofs.push({ x: -0.22, y: y + 0.152, z: 0.16, w: 0.3, d: 0.16, ry: 0, small: true });
    windows(m, 0.3, 0.14, 0.16, y, 4, 2, { x: -0.22, z: 0.16 }, false);
    for (const [x, z, h, c] of [[-0.55, -0.27, 0.4, 0x3a6fd8], [-0.55, -0.13, 0.33, 0x3fa86b]]) {      // cuves cryogéniques : azote, argon
      m.body.cyl(0.04, 0.046, 0.03, 8, 0x8e929c, { x, y, z }); m.body.cyl(0.05, 0.05, h, 12, BLANC, { x, y: y + 0.03, z });
      m.body.ball(0.05, 0xe8ecf2, { x, y: y + 0.03 + h, z, sy: 0.5 }); m.body.cyl(0.052, 0.052, 0.03, 12, c, { x, y: y + 0.03 + h * 0.6, z });
    }
    m.body.cyl(0.055, 0.06, 0.42, 10, (xx, yy) => (Math.floor(yy * 12) % 4 === 0 ? 0xa9c4b4 : 0xdce8e0), { x: 0.36, y, z: -0.38 }); // épurateur de gaz (laveur)
    m.body.cone(0.058, 0.05, 10, 0xc4d4ca, { x: 0.36, y: y + 0.42, z: -0.38 }); m.body.cyl(0.02, 0.024, 0.14, 8, 0xdce8e0, { x: 0.36, y: y + 0.45, z: -0.38 });
    m.body.box(0.2, 0.13, 0.24, 0xcfd4dc, { x: 0.42, y, z: -0.1 });                                 // aéroréfrigérant à deux cellules
    for (const z of [-0.16, -0.04]) m.body.cyl(0.05, 0.056, 0.03, 10, 0xe6e9ee, { x: 0.42, y: y + 0.13, z });
    m.neon.box(0.025, 0.025, 0.025, 0xff3b3b, { x: -0.55, y: y + 0.46, z: -0.27 });
    m.emitters.push({ x: 0.36, y: y + 0.6, z: -0.38, type: 'steam', rate: 3 }, { x: 0.42, y: y + 0.18, z: -0.1, type: 'steam', rate: 2 });
    m.height = 0.7; return m;
  },
  cartes(rng) { // usine de cartes électroniques : halle à sheds vitrés, ligne d'assemblage sous auvent, bureaux, quai d'expédition
    const m = M(); const y = plot(m);
    const mur = rng.pick([0xf2e8de, 0xe6ebee, 0xeadfc8]), VERT = 0x2e9a5c, ZINC = 0x6e7684;
    m.body.box(0.64, 0.16, 0.4, mur, { x: -0.06, y, z: -0.16 }); m.body.box(0.646, 0.03, 0.406, VERT, { x: -0.06, y: y + 0.125, z: -0.16 }); // halle, bandeau vert
    for (let k = 0; k < 4; k++) {                                                                 // sheds : versant de zinc vers +x, verrière verticale vers −x
      const x = -0.38 + k * 0.16, w = 0.16, h = 0.085, d = 0.2, A0 = [0, 0, -d], A1 = [0, 0, d], B0 = [0, h, -d], B1 = [0, h, d], C0 = [w, 0, -d], C1 = [w, 0, d];
      m.body.add(fromTris([B0, B1, C1, B0, C1, C0, A0, A1, B1, A0, B1, B0, A1, C1, B1, A0, B0, C0]), (a, b, c, i) => (i < 2 ? ZINC : mur), { x, y: y + 0.16, z: -0.16 });
      m.win.box(0.006, h * 0.7, 0.37, 0xd8f4ff, { x, y: y + 0.16 + h * 0.15, z: -0.16 });
      for (let i = 0; i <= 4; i++) m.body.box(0.009, h, 0.006, 0xf4f4f4, { x: x - 0.001, y: y + 0.16, z: -0.345 + i * 0.0925 });
    }
    windows(m, 0.64, 0.125, 0.4, y, 7, 1, { x: -0.06, z: -0.16 });
    m.body.box(0.16, 0.22, 0.24, 0xeef2f6, { x: -0.46, y, z: -0.2 }); m.body.box(0.17, 0.014, 0.25, VERT, { x: -0.46, y: y + 0.22, z: -0.2 });      // bureaux
    m.roofs.push({ x: -0.46, y: y + 0.234, z: -0.2, w: 0.16, d: 0.24, ry: 0, small: true });
    windows(m, 0.16, 0.22, 0.24, y, 2, 2, { x: -0.46, z: -0.2 }); windows(m, 0.24, 0.22, 0.16, y, 3, 2, { x: -0.46, z: -0.2, ry: -Math.PI / 2 }, false);
    // Ligne d'assemblage devant la halle : sérigraphie, portique de placement, four de refusion (les cartes défilent : ANIM)
    m.body.box(0.5, 0.008, 0.04, 0x3d3a44, { x: -0.09, y: y + 0.05, z: 0.13 }); for (let k = 0; k < 6; k++) m.body.box(0.008, 0.05, 0.036, 0x8e929c, { x: -0.33 + k * 0.096, y, z: 0.13 });
    for (const s of [-1, 1]) m.body.box(0.5, 0.006, 0.004, 0xb9bcc4, { x: -0.09, y: y + 0.056, z: 0.13 + s * 0.02 });
    m.body.box(0.12, 0.1, 0.08, 0xe8ecf2, { x: -0.28, y, z: 0.13 }); m.win.box(0.07, 0.03, 0.006, 0xd8f4ff, { x: -0.28, y: y + 0.06, z: 0.171 });     // sérigraphie
    m.body.box(0.14, 0.09, 0.08, 0xd4d8de, { x: 0.09, y, z: 0.13 }); m.win.box(0.09, 0.02, 0.006, 0xffb060, { x: 0.09, y: y + 0.06, z: 0.171 });       // four de refusion, hublot rougeoyant
    m.body.cyl(0.012, 0.012, 0.21, 6, 0xb9bcc4, { x: 0.09, y: y + 0.09, z: 0.1 });
    m.emitters.push({ x: 0.09, y: y + 0.31, z: 0.1, type: 'exhaust', rate: 2 }, { x: 0.4, y: y + 0.3, z: -0.44, type: 'smoke', rate: 1.2 });
    m.height = 0.4; return m;
  },
  labo(rng) { // laboratoire : verrière, ailes, panneaux sur le toit
    const m = M(); const y = plot(m);
    m.body.box(0.62, 0.22, 0.3, PAL.white, { y, z: -0.18 });
    m.roofs.push({ x: -0.28, y: y + 0.3, z: 0.2, w: 0.26, d: 0.26, ry: 0, small: true });
    m.body.box(0.26, 0.3, 0.26, 0xeef2f6, { x: -0.28, y, z: 0.2 });
    m.body.cyl(0.2, 0.2, 0.2, 6, 0xa8e2ee, { x: 0.2, y, z: 0.25 });
    m.body.cone(0.2, 0.12, 6, 0xd6f2f8, { x: 0.2, y: y + 0.2, z: 0.25 });
    m.win.cyl(0.16, 0.16, 0.16, 6, 0x9ff0ff, { x: 0.2, y: y + 0.02, z: 0.25 });
    for (let k = 0; k < 4; k++) m.body.box(0.12, 0.012, 0.2, PAL.panel, { x: -0.22 + k * 0.15, y: y + 0.235, z: -0.18, rz: 0.15 });
    m.body.cyl(0.008, 0.01, 0.35, 4, PAL.grey, { x: -0.28, y: y + 0.3, z: 0.2 });
    m.neon.box(0.025, 0.025, 0.025, 0x6ff0ff, { x: -0.28, y: y + 0.66, z: 0.2 });
    windows(m, 0.62, 0.22, 0.3, y, 6, 2, { z: -0.18 });
    windows(m, 0.26, 0.3, 0.26, y, 2, 3, { x: -0.28, z: 0.2 });
    m.height = 0.7; return m;
  },
  gratteciel(rng) { // centre d'affaires dense : tours serrées de hauteurs variées
    const m = M(); const y = plot(m);
    const spots = [[0, 0, 0.24, 2.6], [0.33, 0.12, 0.18, 1.7], [-0.32, 0.16, 0.2, 2.0], [0.08, 0.4, 0.16, 1.3], [-0.1, -0.36, 0.2, 1.9], [0.34, -0.26, 0.15, 1.1], [-0.38, -0.22, 0.14, 1.2]];
    for (const [x, z, w, h0] of spots) {
      gratte(m, x, z, y, w, h0, rng);
    }
    m.height = 3.0; return m;
  },
  pylone() {
    const m = M();
    const h = 1.15, c = 0x3a3438;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.018, h, 0.018, c, { x: x * 0.07, z: z * 0.07, rx: -z * 0.055, rz: x * 0.055 });
    for (let k = 1; k < 5; k++) m.body.box(0.12 - k * 0.018, 0.012, 0.12 - k * 0.018, c, { y: k * h / 5 });
    m.body.box(0.5, 0.02, 0.025, c, { y: h * 0.82 }); m.body.box(0.36, 0.02, 0.025, c, { y: h * 0.98 });
    m.body.cone(0.02, 0.1, 4, c, { y: h });
    m.height = h; return m;
  },
};

// ─────────────────────────────────────────────────────────────
//  Détails : équipements de toit, mobilier de parcelle, treillis, tuyaux, clôtures…
//  Ajoutés après chaque modèle (DETAILS[type]) sans toucher à sa silhouette.
// ─────────────────────────────────────────────────────────────
const METAL = 0x8e929c, DARKM = 0x3d3a44, WOOD = 0x9a6a42, LIGHT = 0xfff0c0;

/** Lampadaire : mât + tête lumineuse (s'allume la nuit). */
function lamp(m, x, z, y = 0, h = 0.22) {
  m.body.cyl(0.006, 0.009, h, 4, 0xe8e4ec, { x, y, z });
  m.body.box(0.05, 0.01, 0.016, 0xe8e4ec, { x: x + 0.02, y: y + h, z });
  m.win.box(0.03, 0.008, 0.014, LIGHT, { x: x + 0.035, y: y + h - 0.008, z });
}
function crate(m, x, z, y, s = 1, ry = 0) { m.body.box(0.05 * s, 0.045 * s, 0.05 * s, WOOD, { x, y, z, ry }); m.body.box(0.052 * s, 0.006, 0.052 * s, 0x7a5232, { x, y: y + 0.022 * s, z, ry }); }
function barrels(m, x, z, y, rng) { for (let k = 0; k < 3; k++) m.body.cyl(0.016, 0.016, 0.045, 6, rng.pick([0x3a6fd8, 0xd8433a, 0xf2b033, 0x6f9a4a]), { x: x + (k % 2) * 0.034, y, z: z + (k > 1 ? 0.03 : 0) }); }
function car(m, x, z, y, ry, rng) {
  const c = rng.pick([0xe0503a, 0x3a6fd8, 0xf2f0ea, 0xf2b033, 0x3fa86b, 0x2f2b36]);
  m.body.box(0.06, 0.022, 0.11, c, { x, y: y + 0.008, z, ry });
  m.body.box(0.054, 0.02, 0.055, 0x2f3446, { x, y: y + 0.03, z, ry });
}
function treeS(m, x, z, y, rng) { m.body.cyl(0.006, 0.009, 0.06, 4, 0x7a5236, { x, y, z }); const [c, f] = feuillage(rng.pick([0x7fb23c, 0xa4c23f, 0x6c9c3a, 0xc4cc48]), x, z); m.body.ball(0.045 * f, c, { x, y: y + 0.09, z }, 1); m.body.ball(0.03 * f, c, { x: x + 0.025, y: y + 0.075, z: z + 0.015 }, 1); } // arbre de parcelle : rond, aux teintes des arbres du décor
function hedge(m, x0, z0, x1, z1, y) { const L = Math.hypot(x1 - x0, z1 - z0); m.body.box(L, 0.04, 0.035, 0x5e9a3a, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }); }
/** Équipements de toit : climatiseurs, ventilations, réservoir, antenne, panneaux. */
function roofProps(m, rf, rng) {
  const R = (lx, lz) => { const r = rot(lx, lz, rf.ry); return [rf.x + r.x, rf.z + r.z]; };
  const n = rf.small ? 2 : 3;
  for (let k = 0; k < n; k++) {
    const [x, z] = R((rng() - 0.5) * rf.w * 0.6, (rng() - 0.5) * rf.d * 0.6);
    const t = rng();
    if (t < 0.45) { m.body.box(0.05, 0.03, 0.04, 0xc8ccd4, { x, y: rf.y, z, ry: rf.ry }); m.body.cyl(0.014, 0.014, 0.004, 8, DARKM, { x, y: rf.y + 0.03, z }); }
    else if (t < 0.7) { m.body.cyl(0.008, 0.008, 0.05, 5, METAL, { x, y: rf.y, z }); m.body.cyl(0.014, 0.008, 0.012, 5, METAL, { x, y: rf.y + 0.05, z }); }
    else if (t < 0.85 && !rf.small) { for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.004, 0.04, 0.004, DARKM, { x: x + lx * 0.018, y: rf.y, z: z + lz * 0.018 }); m.body.cyl(0.026, 0.026, 0.05, 8, 0x9a7a5a, { x, y: rf.y + 0.04, z }); }
    else m.body.box(0.07, 0.006, 0.05, PAL.panel, { x, y: rf.y + 0.012, z, ry: rf.ry, rx: 0.3 });
  }
  if (rng() < 0.5) { const [x, z] = R(rf.w * 0.3, -rf.d * 0.3); m.body.cyl(0.003, 0.004, 0.12, 3, METAL, { x, y: rf.y, z }); }
  toitDetails(m, rf);
}
/** Rambarde circulaire (poteaux + main courante). */
function railing(g, x, y, z, r, c, n = 14, h = 0.035) {
  const pts = [];
  for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2; pts.push([x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]); }
  for (let k = 0; k < n; k++) { g.seg(pts[k], pts[k + 1], 0.003, c); g.seg([pts[k][0], y, pts[k][2]], pts[k], 0.0025, c); }
}
/** Échelle verticale contre une paroi. */
function ladder(g, x, z, y0, y1, ry, c = METAL) {
  const o = rot(0.012, 0, ry);
  g.seg([x - o.x, y0, z - o.z], [x - o.x, y1, z - o.z], 0.0025, c); g.seg([x + o.x, y0, z + o.z], [x + o.x, y1, z + o.z], 0.0025, c);
  for (let y = y0 + 0.03; y < y1; y += 0.035) g.seg([x - o.x, y, z - o.z], [x + o.x, y, z + o.z], 0.0018, c);
}
/** Clôture le long des bords de l'hexagone (avec une ouverture). */
function fenceHex(g, r, y, c = 0xe8e2d6, gap = 0, h = 0.045) {
  for (let i = 0; i < 6; i++) {
    if (i === gap) continue;
    const a0 = Math.PI / 3 * i - Math.PI / 6, a1 = a0 + Math.PI / 3;
    const A = [Math.cos(a0) * r, y, Math.sin(a0) * r], B = [Math.cos(a1) * r, y, Math.sin(a1) * r];
    g.seg([A[0], y + h, A[2]], [B[0], y + h, B[2]], 0.003, c); g.seg([A[0], y + h * 0.5, A[2]], [B[0], y + h * 0.5, B[2]], 0.0025, c);
    for (let k = 0; k <= 4; k++) { const t = k / 4; g.seg([A[0] + (B[0] - A[0]) * t, y, A[2] + (B[2] - A[2]) * t], [A[0] + (B[0] - A[0]) * t, y + h + 0.006, A[2] + (B[2] - A[2]) * t], 0.004, c); }
  }
}
/** Marquage de parking : lignes blanches. */
function parking(m, x, z, y, ry, n = 3) { for (let k = 0; k <= n; k++) { const o = rot((k - n / 2) * 0.08, 0, ry); m.body.box(0.006, 0.002, 0.1, 0xf0ece4, { x: x + o.x, y: y + 0.001, z: z + o.z, ry }); } }

const DETAILS = {
  maisons(m, rng) {
    const y = 0.035;
    lamp(m, 0.62, -0.06, y); lamp(m, -0.6, 0.02, y);
    car(m, 0.26, 0.6, y, 0.4, rng); if (rng() < 0.6) car(m, -0.42, -0.58, y, -0.9, rng);
    treeS(m, -0.62, 0.34, y, rng); treeS(m, 0.6, 0.4, y, rng); if (rng() < 0.5) treeS(m, -0.15, -0.66, y, rng);
    hedge(m, -0.5, 0.48, -0.2, 0.66, y); hedge(m, 0.45, -0.52, 0.66, -0.2, y);
    m.body.box(0.5, 0.003, 0.05, 0xcfc8bc, { x: 0.1, y: y + 0.001, z: 0.2, ry: 0.3 });          // allée
  },
  immeubles(m, rng) {
    const y = 0.035;
    for (const rf of m.roofs) roofProps(m, rf, rng);
    parking(m, 0.42, -0.42, y, 0.5, 3); car(m, 0.38, -0.44, y, 0.5, rng); car(m, 0.5, -0.36, y, 0.5, rng);
    lamp(m, -0.6, 0.3, y); lamp(m, 0.6, 0.35, y); treeS(m, -0.55, -0.45, y, rng); treeS(m, 0.32, 0.62, y, rng);
  },
  tours(m, rng) {
    const y = 0.035;
    for (const rf of m.roofs) roofProps(m, rf, rng);
    const top = m.roofs.reduce((a, b) => (b.y > a.y ? b : a), m.roofs[0]);
    if (top) { m.body.cyl(0.07, 0.07, 0.006, 12, 0x5a5664, { x: top.x, y: top.y, z: top.z }); m.neon.hexRing(0.07, 0.064, top.y + 0.007, 0xffd25a, { x: top.x, z: top.z }); }
    lamp(m, 0.62, 0.1, y); lamp(m, -0.62, -0.1, y); treeS(m, 0.05, 0.66, y, rng); treeS(m, -0.1, -0.66, y, rng);
  },
  gratteciel(m, rng) { for (const rf of m.roofs) roofProps(m, rf, rng); },
  labo(m, rng) {
    const y = 0.035;
    for (const rf of m.roofs) roofProps(m, rf, rng);
    parking(m, 0.45, 0.55, y, -0.5, 2); car(m, 0.42, 0.55, y, -0.5, rng); lamp(m, -0.6, -0.45, y); lamp(m, 0.62, -0.4, y);
  },
  centrale(m, rng) {
    const y = 0.035;
    for (const rf of m.roofs) roofProps(m, rf, rng);
    // Conduites entre tours et salle des machines, passerelle et échelles
    m.body.pipe([[-0.3, y + 0.18, -0.22], [-0.05, y + 0.18, 0.02], [0.05, y + 0.18, 0.12]], 0.018, 0xc9c3b8);
    m.body.pipe([[0.12, y + 0.14, -0.36], [0.12, y + 0.14, 0.12]], 0.016, PAL.orange);
    for (const [x, z] of [[-0.3, -0.22], [0.12, -0.36]]) { railing(m.body, x, y + 0.91, z, 0.21, DARKM, 16, 0.03); ladder(m.body, x + 0.26, z, y, y + 0.3, Math.PI / 2); }
    ladder(m.body, 0.38, 0.385, y, y + 0.72, 0);
    // Transformateurs avec isolateurs
    for (let k = 0; k < 3; k++) { const x = -0.5 + k * 0.1, z = 0.12; m.body.box(0.06, 0.06, 0.07, 0x6a6e78, { x, y, z }); for (let i = 0; i < 3; i++) m.body.cyl(0.006, 0.006, 0.04, 5, 0xe8e2d6, { x: x - 0.02 + i * 0.02, y: y + 0.06, z }); }
    fenceHex(m.body, 0.8, y, 0xb8bcc6, 2, 0.05);
  },
  eolienne(m, rng) {
    m.body.box(0.04, 0.05, 0.004, 0x8a8f99, { y: 0.05, z: 0.045 });                        // porte
    m.body.box(0.08, 0.06, 0.06, 0xd4d8de, { x: 0.16, z: 0.05 });                            // transformateur
    m.body.box(0.09, 0.006, 0.07, 0x8a8f99, { x: 0.16, y: 0.06, z: 0.05 });
  },
  solaire(m, rng) {
    const y = 0.035;
    if (m.grassField) { m.body.box(0.08, 0.07, 0.05, 0xd4d8de, { x: 0.68, y: 0, z: 0.1 }); m.neon.box(0.012, 0.012, 0.004, 0x5aff8a, { x: 0.68, y: 0.055, z: 0.126 }); return; }
    // Quadrillage des cellules
    const spots = [[0, 0], [0.42, 0.24], [-0.42, 0.24], [0, -0.48], [0.42, -0.24], [-0.42, -0.24], [0, 0.48]];
    for (const [x, z] of spots) for (let k = -2; k <= 2; k++) {
      m.body.box(0.36, 0.004, 0.006, 0x1a2a6a, { x, y: y + 0.13 + k * 0.012, z: z + k * 0.07, rx: -0.18 });
      m.body.box(0.006, 0.004, 0.36, 0x1a2a6a, { x: x + k * 0.07, y: y + 0.13, z, rx: -0.18 });
    }
    m.body.box(0.08, 0.07, 0.05, 0xd4d8de, { x: 0.68, y, z: 0 }); m.neon.box(0.012, 0.012, 0.004, 0x5aff8a, { x: 0.68, y: y + 0.055, z: 0.026 });
    fenceHex(m.body, 0.82, y, 0xb8bcc6, 0, 0.04);
  },
  reacteur(m, rng) {
    const y = 0.035;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; m.body.box(0.05, 0.12, 0.05, 0xf3e6ea, { x: Math.cos(a) * 0.44, y, z: Math.sin(a) * 0.44 }); m.body.box(0.054, 0.012, 0.054, 0xd6496a, { x: Math.cos(a) * 0.44, y: y + 0.1, z: Math.sin(a) * 0.44 }); }
    railing(m.body, 0, y + 0.22, 0, 0.32, 0xf3e6ea, 18, 0.03);
    m.body.pipe([[0.38, y + 0.05, 0.38], [0.3, y + 0.05, 0.2], [0.3, y + 0.12, 0.2]], 0.014, PAL.steel);
    lamp(m, -0.6, 0.3, y); lamp(m, 0.6, -0.35, y);
  },
  geothermie(m, rng) {
    const y = 0.035;
    for (const x of [-0.25, 0.25]) { ladder(m.body, x + 0.13, -0.3, y, y + 0.45, Math.PI / 2); railing(m.body, x, y + 0.45, -0.3, 0.12, DARKM, 10, 0.025); }
    m.body.pipe([[-0.25, y + 0.15, -0.3], [-0.25, y + 0.15, 0.04], [0.0, y + 0.15, 0.04], [0.0, y + 0.2, 0.04]], 0.02, 0xc9c3b8);
    m.body.pipe([[0.25, y + 0.1, -0.3], [0.25, y + 0.1, 0.04]], 0.02, PAL.orange);
    for (let k = 0; k < 3; k++) m.body.cyl(0.02, 0.02, 0.015, 6, 0xd8433a, { x: -0.25, y: y + 0.13 + k * 0.0, z: -0.18 + k * 0.08 });
    lamp(m, 0.6, 0.4, y);
  },
  raffinerie(m, rng) {
    const y = 0.035;
    for (const [x, z, h] of [[-0.35, -0.2, 0.9], [-0.15, -0.35, 1.1], [0.05, -0.2, 0.75]]) {
      for (const f of [0.35, 0.7]) railing(m.body, x, y + h * f, z, 0.11, PAL.orange, 10, 0.025);
      ladder(m.body, x + 0.085, z, y, y + h * 0.95, Math.PI / 2, PAL.orange);
    }
    m.body.truss([-0.45, y + 0.3, 0.12], [0.45, y + 0.3, 0.12], 0.07, DARKM, 0.005);         // rack à tuyaux
    for (const [dz, c] of [[-0.02, 0xc9c3b8], [0.02, PAL.yellow], [0.0, PAL.teal]]) m.body.seg([-0.45, y + 0.345, 0.12 + dz], [0.45, y + 0.345, 0.12 + dz], 0.011, c, 6);
    for (const [x, z] of [[0.3, 0.3], [-0.05, 0.38], [0.35, -0.12]]) { ladder(m.body, x + 0.14, z, y, y + 0.16, Math.PI / 2); railing(m.body, x, y + 0.16, z, 0.13, DARKM, 12, 0.02); }
    fenceHex(m.body, 0.82, y, 0xb8bcc6, 3, 0.05);
  },
  usine(m, rng) {
    const y = 0.035;
    for (let k = 0; k < 3; k++) { m.body.cyl(0.018, 0.018, 0.04, 6, METAL, { x: -0.2 + k * 0.15, y: y + 0.3, z: 0.18 }); m.body.cyl(0.026, 0.018, 0.012, 6, DARKM, { x: -0.2 + k * 0.15, y: y + 0.34, z: 0.18 }); }
    m.body.pipe([[-0.35, y + 0.18, -0.35], [-0.35, y + 0.18, -0.18], [-0.2, y + 0.18, -0.18]], 0.015, 0xc9c3b8);
    m.body.pipe([[-0.12, y + 0.12, -0.35], [-0.12, y + 0.12, -0.17]], 0.015, PAL.orange);
    ladder(m.body, 0.35, -0.258, y, y + 0.8, 0);
    for (let k = 0; k < 4; k++) crate(m, 0.18 + (k % 2) * 0.06, 0.38 + Math.floor(k / 2) * 0.06, y, 1, 0.2);
    barrels(m, 0.42, 0.32, y, rng);
    // Camion au quai
    m.body.box(0.08, 0.07, 0.16, 0xf2f0ea, { x: -0.12, y: y + 0.015, z: 0.42 }); m.body.box(0.08, 0.05, 0.06, 0xd8433a, { x: -0.12, y: y + 0.015, z: 0.54 });
    lamp(m, 0.6, 0.0, y); lamp(m, -0.6, 0.1, y);
  },
  mine(m, rng) {
    const y = 0.035, B = m.body;
    for (const sx of [-1, 1]) { const o = rot(sx * 0.06, 0.045, -0.78); B.box(0.014, 0.11, 0.014, WOOD, { x: -0.17 + o.x, y, z: -0.17 + o.z }); } // cadre de la galerie
    { const o = rot(0, 0.045, -0.78); B.box(0.15, 0.016, 0.016, WOOD, { x: -0.17 + o.x, y: y + 0.105, z: -0.17 + o.z, ry: -0.78 }); m.win.box(0.02, 0.012, 0.012, LIGHT, { x: -0.17 + o.x, y: y + 0.088, z: -0.17 + o.z }); }
    // Voie : deux rails et leurs traverses, de la galerie à la trémie ; deux wagonnets chargés
    const A = [-0.12, -0.12], Z = [0.2, 0.2], L = Math.hypot(Z[0] - A[0], Z[1] - A[1]), ux = (Z[0] - A[0]) / L, uz = (Z[1] - A[1]) / L;
    for (const s of [-1, 1]) B.seg([A[0] - uz * s * 0.022, y + 0.006, A[1] + ux * s * 0.022], [Z[0] - uz * s * 0.022, y + 0.006, Z[1] + ux * s * 0.022], 0.004, METAL);
    for (let k = 0; k <= 8; k++) B.box(0.07, 0.004, 0.012, 0x6a4a30, { x: A[0] + ux * L * k / 8, y, z: A[1] + uz * L * k / 8, ry: Math.PI / 4 });
    for (const t of [0.3, 0.55]) { const x = A[0] + ux * L * t, z = A[1] + uz * L * t; B.box(0.05, 0.03, 0.07, 0x3d3a44, { x, y: y + 0.012, z, ry: -Math.PI / 4 }); B.box(0.04, 0.016, 0.06, 0xf0a8d0, { x, y: y + 0.04, z, ry: -Math.PI / 4 }); }
    // Chevalement en treillis, molette, câble
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.seg([0.12 + dx * 0.07, y, -0.42 + dz * 0.07], [0.12, y + 0.55, -0.42], 0.006, DARKM);
    B.truss([0.12, y + 0.05, -0.42], [0.12, y + 0.5, -0.42], 0.08, DARKM, 0.004); B.cyl(0.07, 0.07, 0.012, 12, PAL.red, { x: 0.12, y: y + 0.56, z: -0.42, rx: Math.PI / 2 });
    B.seg([0.12, y + 0.6, -0.42], [-0.2, y + 0.22, -0.3], 0.002, DARKM);
    // Trémie sur pieds, convoyeur vers l'atelier
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.seg([0.22 + dx * 0.05, y, 0.22 + dz * 0.05], [0.22 + dx * 0.05, y + 0.14, 0.22 + dz * 0.05], 0.005, METAL);
    B.cyl(0.075, 0.03, 0.09, 8, 0xb8bcc6, { x: 0.22, y: y + 0.1, z: 0.22 }); B.cyl(0.078, 0.078, 0.012, 8, PAL.orange, { x: 0.22, y: y + 0.185, z: 0.22 });
    B.truss([0.24, y + 0.05, 0.24], [0.4, y + 0.19, 0.3], 0.04, PAL.yellow, 0.003); B.seg([0.24, y + 0.07, 0.24], [0.4, y + 0.21, 0.3], 0.01, DARKM);
    for (const rf of m.roofs) roofProps(m, rf, rng);
  },
  serre(m, rng) {
    const y = 0.035;
    for (const rf of m.roofs) roofProps(m, rf, rng);
    for (const [x, z] of [[0.46, 0.1], [0.57, 0.19]]) { m.body.cyl(0.05, 0.05, 0.12, 10, 0x6f9be8, { x, y, z }); m.body.ball(0.05, 0x9dbcf2, { x, y: y + 0.12, z, sy: 0.4 }); m.body.cyl(0.052, 0.052, 0.012, 10, 0xd6dbe6, { x, y: y + 0.08, z }); } // cuves d'eau
    m.body.pipe([[0.46, y + 0.03, 0.1], [0.3, y + 0.03, 0.1], [0.3, y + 0.03, 0.16], [0.235, y + 0.03, 0.16]], 0.008, PAL.steel);
    m.body.pipe([[0.5, y + 0.03, -0.1], [0.3, y + 0.03, -0.1], [0.3, y + 0.03, -0.2], [0.235, y + 0.03, -0.2]], 0.008, PAL.orange);
    barrels(m, -0.55, 0.42, y, rng); crate(m, -0.6, -0.05, y); crate(m, -0.6, 0.02, y, 0.8, 0.3);
  },
  ferme(m, rng) {
    const y = 0.035;
    m.body.seg([-0.16, y, 0.236], [-0.04, y + 0.14, 0.236], 0.004, 0xffffff); m.body.seg([-0.04, y, 0.236], [-0.16, y + 0.14, 0.236], 0.004, 0xffffff); // croix de porte de grange
    for (let k = 0; k < 4; k++) m.body.cyl(0.035, 0.035, 0.06, 8, 0xe2c25a, { x: 0.35 + (k % 2) * 0.08, y: y + 0.035, z: 0.15 + Math.floor(k / 2) * 0.08, rz: Math.PI / 2 }); // bottes de foin
    m.body.box(0.07, 0.05, 0.1, 0xd8433a, { x: -0.45, y: y + 0.02, z: -0.3 }); m.body.box(0.06, 0.05, 0.04, 0x3a3f55, { x: -0.45, y: y + 0.07, z: -0.33 }); // tracteur
    for (const [x, z] of [[-0.48, -0.25], [-0.48, -0.36], [-0.42, -0.25], [-0.42, -0.36]]) m.body.cyl(0.022, 0.022, 0.016, 8, DARKM, { x, y: y + 0.022, z, rz: Math.PI / 2 });
    fenceHex(m.body, 0.82, y, 0xd8c8a8, 1, 0.045);
  },
  champ(m) { fenceHex(m.body, 0.85, 0.015, 0xb89a6a, 4, 0.04); },
  verger(m) { fenceHex(m.body, 0.85, 0.01, 0xb89a6a, 1, 0.04); },
  port(m, rng) {
    const y = 0.035, B = m.body;
    // Portiques de quai : quatre jambes contreventées, chevalet, salle des machines, flèche en treillis au-dessus de l'eau (l'une relevée)
    [[-0.3, 0x2f5fc8, 0], [0.3, 0xd8433a, 0.55]].forEach(([x, c, up]) => {
      const H = 0.62, zA = 0.4, zB = 0.66, w = 0.13;
      for (const sx of [-1, 1]) {
        for (const z of [zA, zB]) B.box(0.03, H, 0.03, c, { x: x + sx * w, y, z });
        B.seg([x + sx * w, y + 0.02, zA], [x + sx * w, y + H * 0.5, zB], 0.006, c); B.seg([x + sx * w, y + 0.02, zB], [x + sx * w, y + H * 0.5, zA], 0.006, c);
        B.box(0.022, 0.022, zB - zA, c, { x: x + sx * w, y: y + H * 0.5, z: (zA + zB) / 2 });
        B.box(0.05, 0.02, 0.07, 0x2a2730, { x: x + sx * w, y, z: zA }); B.box(0.05, 0.02, 0.07, 0x2a2730, { x: x + sx * w, y, z: zB }); // bogies
        B.seg([x + sx * w, y + H, zB], [x, y + H + 0.3, zB - 0.04], 0.008, c);                                   // chevalet
      }
      for (const z of [zA, zB]) B.box(2 * w + 0.03, 0.03, 0.03, c, { x, y: y + H - 0.03, z });
      B.box(0.16, 0.09, 0.2, PAL.white, { x, y: y + H, z: zA - 0.04 }); B.box(0.17, 0.012, 0.21, c, { x, y: y + H + 0.09, z: zA - 0.04 }); // salle des machines
      m.win.box(0.1, 0.03, 0.006, LIGHT, { x, y: y + H + 0.03, z: zA + 0.062 });
      const p0 = [x, y + H + 0.02, zB], tip = [x, y + H + 0.02 + Math.sin(up) * 0.6, zB + Math.cos(up) * 0.6], top = [x, y + H + 0.3, zB - 0.04];
      B.truss([x, y + H + 0.02, zA - 0.16], p0, 0.08, PAL.yellow, 0.005); B.truss(p0, tip, 0.08, PAL.yellow, 0.005);          // flèche
      B.seg(top, tip, 0.003, DARKM); B.seg(top, [(p0[0] + tip[0]) / 2, (p0[1] + tip[1]) / 2, (p0[2] + tip[2]) / 2], 0.003, DARKM); B.seg(top, [x, y + H + 0.03, zA - 0.14], 0.003, DARKM); // haubans
      m.neon.box(0.02, 0.02, 0.02, 0xff3b3b, { x, y: y + H + 0.3, z: zB - 0.04 });
      if (!up) {                                                                                                  // chariot, palonnier, conteneur suspendu
        B.box(0.07, 0.035, 0.07, PAL.white, { x, y: y + H - 0.02, z: 0.98 });
        for (const sx of [-1, 1]) B.seg([x + sx * 0.03, y + H - 0.02, 0.98], [x + sx * 0.05, y + 0.36, 0.98], 0.002, DARKM);
        B.box(0.13, 0.012, 0.05, PAL.yellow, { x, y: y + 0.35, z: 0.98 }); B.box(0.15, 0.066, 0.07, 0x3fa86b, { x, y: y + 0.284, z: 0.98, ry: Math.PI / 2 });
      }
    });
    // Portique de parc : enjambe les piles de conteneurs
    for (const sx of [-1, 1]) {
      for (const z of [-0.2, -0.06]) B.box(0.025, 0.4, 0.025, PAL.yellow, { x: sx * 0.56, y, z });
      B.box(0.03, 0.025, 0.2, PAL.yellow, { x: sx * 0.56, y: y + 0.4, z: -0.13 }); B.box(0.045, 0.025, 0.22, 0x2a2730, { x: sx * 0.56, y, z: -0.13 });
    }
    B.truss([-0.6, y + 0.44, -0.13], [0.6, y + 0.44, -0.13], 0.09, PAL.yellow, 0.005);
    B.box(0.08, 0.05, 0.1, PAL.white, { x: 0.12, y: y + 0.37, z: -0.13 }); m.win.box(0.06, 0.02, 0.006, LIGHT, { x: 0.12, y: y + 0.385, z: -0.078 });
    for (const sx of [-1, 1]) B.seg([0.12 + sx * 0.03, y + 0.37, -0.13], [0.12 + sx * 0.04, y + 0.3, -0.13], 0.002, DARKM);
    B.box(0.13, 0.01, 0.05, PAL.orange, { x: 0.12, y: y + 0.295, z: -0.13 });
    // Capitainerie blanche en gradins, hangar sombre
    [[0.22, 0.12, 0], [0.16, 0.1, 0.12], [0.1, 0.08, 0.22]].forEach(([w, h, yy]) => { B.box(w, h, w * 0.8, PAL.white, { x: 0.52, y: y + yy, z: -0.52 }); m.win.box(w * 0.8, 0.025, 0.006, LIGHT, { x: 0.52, y: y + yy + h * 0.5, z: -0.52 + w * 0.4 + 0.003 }); });
    B.cyl(0.004, 0.006, 0.16, 4, METAL, { x: 0.52, y: y + 0.3, z: -0.52 }); m.neon.box(0.02, 0.02, 0.02, 0xff3b3b, { x: 0.52, y: y + 0.46, z: -0.52 });
    B.box(0.3, 0.12, 0.18, 0x4e4a58, { x: -0.48, y, z: -0.54 }); B.roof(0.32, 0.2, 0.05, 0x6a6674, { x: -0.48, y: y + 0.12, z: -0.54 });
    B.box(0.08, 0.08, 0.006, 0xb8bcc6, { x: -0.48, y, z: -0.447 });
    for (let k = 0; k < 6; k++) B.cyl(0.012, 0.014, 0.025, 6, DARKM, { x: -0.45 + k * 0.18, y: 0.04, z: 0.8 });            // bittes d'amarrage
    for (const x of [-0.56, 0.56]) { B.cyl(0.008, 0.01, 0.55, 4, 0xe8e4ec, { x, y, z: 0.28 }); m.win.box(0.06, 0.012, 0.06, LIGHT, { x, y: y + 0.55, z: 0.28 }); } // mâts d'éclairage
  },
  phare(m, rng) {
    railing(m.body, 0, 0.99, 0, 0.12, DARKM, 14, 0.035);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; m.body.seg([Math.cos(a) * 0.07, 0.99, Math.sin(a) * 0.07], [Math.cos(a) * 0.07, 1.09, Math.sin(a) * 0.07], 0.004, DARKM); }
    m.body.box(0.04, 0.07, 0.01, 0x7a4a2e, { y: 0.06, z: 0.118 });
    for (const yy of [0.3, 0.55, 0.78]) m.win.box(0.02, 0.03, 0.01, LIGHT, { y: yy, z: 0.11 - yy * 0.035 });
  },
  dome(m, rng) {
    const y = 0.035;
    for (let k = 0; k < 8; k++) {                                                            // nervures
      const a = k * Math.PI / 4, pts = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI / 2; pts.push([Math.cos(a) * Math.cos(t) * 0.6, y - 0.12 + Math.sin(t) * 0.51 + 0.12 * Math.cos(t) * 0, Math.sin(a) * Math.cos(t) * 0.6]); }
      for (let i = 0; i < 6; i++) if (pts[i][1] > y) m.body.seg(pts[i], pts[i + 1], 0.006, 0xf4f4f4);
    }
    m.body.box(0.16, 0.12, 0.2, PAL.white, { y, z: 0.62 }); m.win.box(0.1, 0.07, 0.01, 0x9ff0ff, { y: y + 0.01, z: 0.72 });   // sas d'entrée
    m.body.cyl(0.08, 0.08, 0.12, 10, PAL.white, { x: -0.6, y, z: -0.25 }); m.body.cyl(0.08, 0.08, 0.12, 10, PAL.white, { x: 0.6, y, z: -0.25 });
    lamp(m, 0.55, 0.45, y); lamp(m, -0.55, 0.45, y);
  },
  antennes(m, rng) {
    const y = 0.035;
    for (const [x, z, s] of [[-0.3, -0.15, 1], [0.32, 0.05, 0.85], [-0.02, 0.42, 0.7]]) {
      // Cornet focal tenu par 3 haubans + structure arrière
      const c = [x, y + 0.2 * s + 0.12 * s, z];
      for (let k = 0; k < 3; k++) { const a = k * 2.1; m.body.seg([x + Math.cos(a) * 0.2 * s, y + 0.2 * s + 0.08 * s, z + Math.sin(a) * 0.2 * s], [c[0], c[1] + 0.12 * s, c[2]], 0.003, 0xd8dce4); }
      m.body.cyl(0.02 * s, 0.012 * s, 0.05 * s, 6, 0xe8ecf2, { x: c[0], y: c[1] + 0.1 * s, z: c[2] });
      m.body.truss([x, y + 0.02, z], [x, y + 0.2 * s, z], 0.07 * s, 0xb8bcc6, 0.004);
    }
    m.body.box(0.2, 0.12, 0.14, PAL.white, { x: 0.4, y, z: 0.45 }); m.win.box(0.12, 0.04, 0.01, LIGHT, { x: 0.4, y: y + 0.05, z: 0.52 });
    lamp(m, -0.62, 0.2, y);
  },
  meteo(m, rng) {
    const y = 0.035;
    for (const [x, z] of [[0.38, 0.32], [0.48, 0.32], [0.38, 0.42], [0.48, 0.42]]) m.body.seg([x, y, z], [x, y + 0.09, z], 0.004, PAL.white);
    m.body.box(0.12, 0.08, 0.12, PAL.white, { x: 0.43, y: y + 0.09, z: 0.37 });              // abri météo
    for (let k = 0; k < 4; k++) m.body.box(0.122, 0.004, 0.006, 0xd0d4dc, { x: 0.43, y: y + 0.1 + k * 0.018, z: 0.432 });
    m.body.cyl(0.015, 0.015, 0.08, 8, METAL, { x: -0.5, y, z: -0.3 });                        // pluviomètre
    for (const a of [0.5, 2.6, 4.7]) m.body.seg([0.3 + Math.cos(a) * 0.3, y, -0.1 + Math.sin(a) * 0.3], [0.3, y + 0.6, -0.1], 0.0015, 0xc0c4cc); // haubans
    m.body.box(0.1, 0.006, 0.07, PAL.panel, { x: -0.2, y: y + 0.29, z: 0.1, rx: 0.4 });
  },
  fusee(m, rng) {
    const y = 0.035 + 0.08;
    // Vraie tour en treillis + bras de service + château d'eau + paratonnerres
    // Tour ombilicale en treillis gris (à gauche) + bras orange courbé vers le haut de la fusée
    m.body.truss([-0.2, y, 0.34], [-0.2, y + 2.2, 0.34], 0.16, 0x8a8f99, 0.006);
    m.body.box(0.2, 0.05, 0.2, 0x6a6e78, { x: -0.2, y: y + 2.2, z: 0.34 });
    m.neon.box(0.025, 0.025, 0.025, 0xff3b3b, { x: -0.2, y: y + 2.27, z: 0.34 });
    const arm = []; for (let k = 0; k <= 8; k++) { const t = k / 8; arm.push([-0.2 + 0.18 * t, y + 2.05 - Math.sin(t * Math.PI) * 0.12 - t * 0.12, 0.34 - 0.3 * t]); }
    m.body.pipe(arm, 0.014, 0xc8783a);
    for (const h of [0.8, 1.4]) m.body.truss([-0.2, y + h, 0.26], [-0.08, y + h, 0.1], 0.04, 0x8a8f99, 0.003);
    // Tour de service sombre et massive (à droite)
    m.body.box(0.22, 2.0, 0.24, 0x4a4654, { x: -0.22, y, z: -0.36 });
    for (let k = 1; k < 9; k++) m.body.box(0.234, 0.012, 0.254, 0x5e5a68, { x: -0.22, y: y + k * 0.22, z: -0.36 });
    for (let k = 1; k < 9; k++) m.win.box(0.02, 0.05, 0.12, 0xfff0c0, { x: -0.105, y: y + k * 0.22 - 0.1, z: -0.36 });
    m.body.box(0.06, 0.25, 0.06, 0x4a4654, { x: -0.22, y: y + 2.0, z: -0.36 });
    m.body.truss([-0.11, y + 1.2, -0.3], [-0.06, y + 1.2, -0.12], 0.04, 0x5e5a68, 0.003);
    m.body.box(0.12, 0.012, 0.6, 0x2a2730, { x: 0.12, y: y - 0.074, z: 0 });                  // tranchée des flammes
    for (const [x, z] of [[0.62, -0.1], [0.68, 0.05], [0.56, 0.05]]) m.body.seg([x, y - 0.08, z], [0.62, y + 0.35, 0.0], 0.006, 0x8a8f99);
    m.body.cyl(0.07, 0.07, 0.1, 10, 0xe8ecf2, { x: 0.62, y: y + 0.35, z: 0 }); m.body.cone(0.075, 0.04, 10, 0xd8433a, { x: 0.62, y: y + 0.45, z: 0 });
    for (const [x, z] of [[-0.6, 0.45], [0.3, -0.55]]) { m.body.seg([x, y - 0.08, z], [x, y + 1.6, z], 0.006, 0xd8dce4); m.neon.box(0.025, 0.025, 0.025, 0xff3b3b, { x, y: y + 1.62, z }); }
  },
  chimie(m, rng) {
    const y = 0.035;
    for (const [x, z, h] of [[0.25, -0.25, 0.95], [0.4, 0.0, 0.7]]) ladder(m.body, x + 0.065, z, y, y + h * 0.95, Math.PI / 2, PAL.teal);
    m.body.truss([-0.45, y + 0.36, 0.15], [0.45, y + 0.36, 0.15], 0.06, DARKM, 0.004);
    for (const [dz, c] of [[-0.015, PAL.teal], [0.015, PAL.orange]]) m.body.seg([-0.45, y + 0.4, 0.15 + dz], [0.45, y + 0.4, 0.15 + dz], 0.01, c, 6);
    barrels(m, -0.55, 0.4, y, rng); lamp(m, 0.62, 0.35, y);
  },
  composants(m, rng) {
    const y = 0.035, R = y + 0.274, GAINE = 0xdfe3e8;
    for (const rf of m.roofs) roofProps(m, rf, rng);
    for (let k = 0; k < 5; k++) m.body.box(0.005, 0.044, 0.41, 0xf4f4f4, { x: -0.3 + k * 0.1, y: y + 0.093, z: -0.12 });        // meneaux du bandeau
    for (let k = 0; k < 3; k++) m.body.box(0.61, 0.044, 0.005, 0xf4f4f4, { x: -0.1, y: y + 0.093, z: -0.22 + k * 0.1 });
    // Centrale de traitement d'air sur le toit : deux caissons à ventilateurs, gaines, collecteur, évents
    for (const cx of [-0.25, 0.05]) {
      m.body.box(0.22, 0.06, 0.1, 0xc8ccd4, { x: cx, y: R, z: -0.22 }); m.body.box(0.004, 0.04, 0.08, DARKM, { x: cx - 0.111, y: R + 0.01, z: -0.22 });
      for (const s of [-1, 1]) m.body.cyl(0.032, 0.036, 0.016, 10, DARKM, { x: cx + s * 0.055, y: R + 0.06, z: -0.22 });
      m.body.box(0.035, 0.035, 0.2, GAINE, { x: cx, y: R, z: -0.07 }); for (let k = 0; k < 3; k++) m.body.box(0.04, 0.04, 0.005, METAL, { x: cx, y: R, z: -0.14 + k * 0.06 });
    }
    m.body.box(0.42, 0.03, 0.035, GAINE, { x: -0.1, y: R, z: 0.03 });
    for (let k = 0; k < 3; k++) { m.body.cyl(0.012, 0.014, 0.1, 6, PAL.steel, { x: 0.15, y: R, z: -0.08 + k * 0.04 }); m.body.cyl(0.018, 0.012, 0.01, 6, DARKM, { x: 0.15, y: R + 0.1, z: -0.08 + k * 0.04 }); }
    // Cour des gaz : rack de tuyauteries inox, piquages vers la salle, cadres de bouteilles, évaporateurs à ailettes
    m.body.truss([-0.45, y + 0.17, -0.32], [-0.45, y + 0.17, 0.24], 0.05, DARKM, 0.004);
    for (const z of [-0.3, -0.04, 0.22]) m.body.seg([-0.45, y, z], [-0.45, y + 0.15, z], 0.006, DARKM);
    for (const [dx, c] of [[-0.015, 0xd8dce4], [0, 0x3a6fd8], [0.015, 0x3fa86b]]) m.body.seg([-0.45 + dx, y + 0.203, -0.32], [-0.45 + dx, y + 0.203, 0.24], 0.006, c, 6);
    for (const [z, h] of [[-0.27, 0.3], [-0.13, 0.26]]) m.body.pipe([[-0.55, y + h, z], [-0.45, y + h, z], [-0.45, y + 0.21, z]], 0.007, 0xd8dce4);
    for (const z of [-0.2, -0.06, 0.04]) m.body.seg([-0.45, y + 0.203, z], [-0.4, y + 0.203, z], 0.006, 0xd8dce4, 6);
    for (let k = 0; k < 8; k++) { const x = -0.6 + (k % 4) * 0.03, z = 0.02 + (k >> 2) * 0.03; m.body.cyl(0.012, 0.012, 0.08, 6, [0xd8433a, 0xf2b033, 0x3a6fd8, 0xe8ecf2][k % 4], { x, y, z }); m.body.cyl(0.005, 0.005, 0.012, 4, METAL, { x, y: y + 0.08, z }); }
    m.body.box(0.13, 0.006, 0.07, DARKM, { x: -0.555, y: y + 0.05, z: 0.035 });
    for (let k = 0; k < 5; k++) m.body.box(0.004, 0.13, 0.07, 0xcfd6de, { x: -0.6 + k * 0.02, y: y + 0.02, z: 0.2 });
    for (const yy of [0.02, 0.15]) m.body.box(0.1, 0.008, 0.012, METAL, { x: -0.56, y: y + yy, z: 0.2 });
    m.emitters.push({ x: -0.56, y: y + 0.08, z: 0.2, type: 'exhaust', rate: 1 });                 // brouillard froid des évaporateurs
    // Épurateur : gaine venue de la salle, échelle, plate-forme ; aéroréfrigérant : persiennes
    m.body.pipe([[0.2, y + 0.2, -0.26], [0.3, y + 0.2, -0.26], [0.33, y + 0.2, -0.33]], 0.018, 0xc4d4ca);
    ladder(m.body, 0.425, -0.38, y, y + 0.42, Math.PI / 2); railing(m.body, 0.36, y + 0.42, -0.38, 0.062, DARKM, 10, 0.025);
    for (let k = 0; k < 4; k++) m.body.box(0.204, 0.006, 0.244, 0x8e929c, { x: 0.42, y: y + 0.02 + k * 0.022, z: -0.1 });
    m.body.box(0.1, 0.11, 0.008, 0x8a8f99, { x: 0.08, y, z: 0.084 }); m.body.box(0.14, 0.008, 0.06, 0xd9dde4, { x: 0.08, y: y + 0.125, z: 0.11 });   // porte de quai, auvent
    parking(m, -0.3, 0.52, y, 0, 3); car(m, -0.38, 0.52, y, 0, rng); car(m, -0.22, 0.52, y, Math.PI, rng);
    fenceHex(m.body, 0.8, y, 0xb8bcc6, 1, 0.05);
  },
  cartes(m, rng) {
    const y = 0.035, VERT = 0x2e9a5c, CARTON = 0xc9a070;
    for (const rf of m.roofs) roofProps(m, rf, rng);
    // Auvent à lames au-dessus de la ligne (on voit les cartes entre les lames), portique de placement
    for (const x of [-0.35, 0.25]) { m.body.box(0.01, 0.17, 0.01, 0xf4f4f4, { x, y, z: 0.205 }); m.body.box(0.01, 0.008, 0.17, 0xf4f4f4, { x, y: y + 0.165, z: 0.125 }); }
    for (let k = 0; k < 5; k++) m.body.box(0.62, 0.004, 0.012, k % 2 ? 0xe2f6f0 : 0xf4f4f4, { x: -0.05, y: y + 0.173, z: 0.07 + k * 0.034, rx: 0.3 });
    for (const x of [-0.2, 0.0]) for (const z of [0.095, 0.165]) m.body.box(0.006, 0.105, 0.006, PAL.yellow, { x, y, z });
    for (const z of [0.095, 0.165]) m.body.box(0.206, 0.006, 0.006, PAL.yellow, { x: -0.1, y: y + 0.105, z });
    for (const [x, c] of [[-0.3, 0x5aff8a], [0.13, 0xffa040]]) { m.body.cyl(0.003, 0.003, 0.03, 4, METAL, { x, y: y + 0.1, z: 0.16 }); m.neon.box(0.008, 0.012, 0.008, c, { x, y: y + 0.13, z: 0.16 }); } // colonnes lumineuses des machines
    m.body.cyl(0.014, 0.018, 0.03, 8, DARKM, { x: 0.215, y, z: 0.13 });                                   // socle du bras de palettisation
    m.body.box(0.04, 0.03, 0.04, CARTON, { x: 0.215, y, z: 0.19 }); m.body.box(0.032, 0.002, 0.032, 0x3d3a44, { x: 0.215, y: y + 0.03, z: 0.19 });  // carton ouvert
    // Quai d'expédition (+x) : portes sectionnelles, quai, auvent, palettes de cartons, camion
    m.body.box(0.06, 0.02, 0.3, 0xcfc8bc, { x: 0.29, y, z: -0.19 }); m.body.box(0.1, 0.008, 0.32, VERT, { x: 0.31, y: y + 0.118, z: -0.19 });
    for (const z of [-0.26, -0.12]) { m.body.box(0.008, 0.09, 0.09, 0x8a8f99, { x: 0.262, y: y + 0.02, z }); for (let k = 1; k < 4; k++) m.body.box(0.01, 0.003, 0.09, 0x6a6f78, { x: 0.263, y: y + 0.02 + k * 0.022, z }); }
    for (const [x, z, n, film] of [[0.45, -0.32, 2, 0], [0.45, -0.22, 3, 1], [0.54, -0.26, 2, 0], [0.5, -0.06, 1, 0], [0.29, -0.06, 2, 1]]) {
      const y0 = x < 0.33 ? y + 0.02 : y; m.body.box(0.06, 0.008, 0.06, WOOD, { x, y: y0, z });
      for (let k = 0; k < n; k++) for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.026, 0.024, 0.026, film ? 0xdfe8ee : (k + dx + dz) % 4 ? CARTON : 0xb88e5e, { x: x + dx * 0.0135, y: y0 + 0.008 + k * 0.025, z: z + dz * 0.0135 });
    }
    m.body.box(0.08, 0.07, 0.16, 0xf2f0ea, { x: 0.45, y: y + 0.015, z: 0.3 }); m.body.box(0.08, 0.05, 0.06, VERT, { x: 0.45, y: y + 0.015, z: 0.42 });   // camion en chargement, hayon ouvert
    m.body.box(0.07, 0.06, 0.004, 0x2f3446, { x: 0.45, y: y + 0.02, z: 0.219 }); m.body.box(0.08, 0.012, 0.2, DARKM, { x: 0.45, y: y + 0.004, z: 0.33 });
    // Dépoussiéreur des fumées de brasage, derrière la halle
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.006, 0.1, 0.006, METAL, { x: 0.4 + dx * 0.03, y, z: -0.44 + dz * 0.03 });
    m.body.cyl(0.045, 0.045, 0.12, 10, 0xd4d8de, { x: 0.4, y: y + 0.1, z: -0.44 }); m.body.cyl(0.045, 0.012, 0.05, 10, 0xb9bcc4, { x: 0.4, y: y + 0.05, z: -0.44 }); m.body.cyl(0.014, 0.014, 0.08, 6, PAL.steel, { x: 0.4, y: y + 0.22, z: -0.44 });
    m.body.pipe([[0.24, y + 0.19, -0.3], [0.24, y + 0.19, -0.44], [0.36, y + 0.19, -0.44]], 0.014, 0xd4d8de);
    parking(m, -0.24, 0.52, y, 0, 4); car(m, -0.36, 0.52, y, 0, rng); car(m, -0.2, 0.52, y, 0, rng); if (rng() < 0.6) car(m, -0.12, 0.52, y, Math.PI, rng);
    hedge(m, -0.62, 0.1, -0.5, 0.42, y); lamp(m, 0.1, 0.62, y);
  },
  pylone(m, rng, wood) {
    // Pylône en treillis : 4 montants, ceintures, croisillons, consoles et isolateurs
    const H = 1.15, c = m.wood ? 0x7a5234 : 0x3a3438, b = 0.11, t = 0.035;
    m.body = new Geo();
    const leg = (k, f) => { const sx = k === 0 || k === 3 ? -1 : 1, sz = k < 2 ? -1 : 1; const w = b + (t - b) * f; return [sx * w, H * f, sz * w]; };
    const lv = [0, 0.22, 0.42, 0.6, 0.76, 0.9, 1];
    for (let k = 0; k < 4; k++) m.body.seg(leg(k, 0), leg(k, 1), 0.009, c);
    for (let i = 0; i < lv.length; i++) for (let k = 0; k < 4; k++) m.body.seg(leg(k, lv[i]), leg((k + 1) % 4, lv[i]), 0.004, c);
    for (let i = 0; i < lv.length - 1; i++) for (let k = 0; k < 4; k++) { m.body.seg(leg(k, lv[i]), leg((k + 1) % 4, lv[i + 1]), 0.003, c); m.body.seg(leg((k + 1) % 4, lv[i]), leg(k, lv[i + 1]), 0.003, c); }
    for (const [yy, L] of [[H * 0.82, 0.25], [H * 0.98, 0.18]]) {
      m.body.truss([-L, yy, 0], [L, yy, 0], 0.03, c, 0.003);
      for (const sx of [-1, 1]) { m.body.cyl(0.008, 0.008, 0.06, 6, 0xd8dce4, { x: sx * L * 0.92, y: yy - 0.06, z: 0 }); }
    }
    m.body.cone(0.02, 0.1, 4, c, { y: H });
    if (!m.wood) m.neon.box(0.03, 0.03, 0.03, 0xff3b3b, { y: H + 0.1 });
  },
};
for (const k of Object.keys(DETAILS)) {
  const base = MODELS[k];
  MODELS[k] = (rng = makeRng(k)) => { const m = base(rng); DETAILS[k](m, rng); return m; };
}

// ─────────────────────────────────────────────────────────────
//  Seconde couche de détails (PLUS[type]), après DETAILS : mobilier, éclairage, équipements, dans le style de chaque bâtiment.
// ─────────────────────────────────────────────────────────────
function bench(m, x, z, y, ry = 0) { m.body.box(0.07, 0.006, 0.022, WOOD, { x, y: y + 0.02, z, ry }); m.body.box(0.06, 0.02, 0.004, DARKM, { x, y, z, ry }); const o = rot(0, -0.011, ry); m.body.box(0.07, 0.02, 0.004, WOOD, { x: x + o.x, y: y + 0.026, z: z + o.z, ry }); }
function planter(m, x, z, y, rng) { m.body.box(0.075, 0.025, 0.04, 0xd8d2c8, { x, y, z }); m.body.ball(0.024, 0x7fb23c, { x: x - 0.018, y: y + 0.03, z }, 1); m.body.ball(0.02, rng.pick([0xe2504a, 0xf2c94c, 0xb57ae0]), { x: x + 0.018, y: y + 0.03, z }, 1); }
function floodlight(m, x, z, y, h = 0.5) { m.body.cyl(0.006, 0.009, h, 4, METAL, { x, y, z }); m.body.box(0.07, 0.008, 0.012, METAL, { x, y: y + h, z }); for (const s of [-1, 1]) m.win.box(0.022, 0.016, 0.014, LIGHT, { x: x + s * 0.024, y: y + h - 0.016, z }); }
function hazard(m, x, z, y, L, ry = 0) { const n = Math.round(L / 0.03); for (let k = 0; k < n; k++) { const o = rot((k - (n - 1) / 2) * 0.03, 0, ry); m.body.box(0.03, 0.003, 0.02, k % 2 ? 0x2a2730 : PAL.yellow, { x: x + o.x, y: y + 0.001, z: z + o.z, ry }); } }
function cabinet(m, x, z, y, c = 0xd4d8de) { m.body.box(0.05, 0.06, 0.035, c, { x, y, z }); m.neon.box(0.01, 0.01, 0.004, 0x5aff8a, { x, y: y + 0.04, z: z + 0.019 }); }
function bikes(m, x, z, y) { for (let k = 0; k < 4; k++) m.body.box(0.004, 0.022, 0.03, METAL, { x: x + k * 0.018, y, z }); m.body.box(0.07, 0.004, 0.004, METAL, { x: x + 0.027, y: y + 0.022, z }); }

const PLUS = {
  maisons(m, rng) {
    const y = 0.035;
    bench(m, 0.05, 0.7, y, 0.2); planter(m, -0.55, -0.35, y, rng); m.body.box(0.02, 0.035, 0.014, PAL.red, { x: 0.55, y, z: -0.3 });                // boîte aux lettres
    for (let k = 0; k < 3; k++) { m.body.box(0.13, 0.008, 0.026, 0x7a5a3a, { x: 0.6, y, z: 0.04 + k * 0.036 }); m.body.box(0.12, 0.012, 0.012, 0x6c9c3a, { x: 0.6, y: y + 0.008, z: 0.04 + k * 0.036 }); } // potager
  },
  immeubles(m, rng) {
    const y = 0.035;
    for (const rf of m.roofs) {                                                                   // hall vitré, cage d'escalier éclairée
      const h = rf.y - y - 0.025, f = rot(0, rf.d / 2 + 0.004, rf.ry), c = rot(rf.w / 2 + 0.004, 0, rf.ry);
      m.win.box(rf.w * 0.24, 0.06, 0.008, 0xcfeaf2, { x: rf.x + f.x, y, z: rf.z + f.z, ry: rf.ry });
      m.win.box(0.008, h * 0.86, 0.03, LIGHT, { x: rf.x + c.x, y: y + 0.04, z: rf.z + c.z, ry: rf.ry });
    }
    bench(m, -0.1, -0.62, y); bikes(m, 0.02, 0.7, y); planter(m, -0.62, -0.1, y, rng);
  },
  tours(m, rng) {
    const y = 0.035;
    for (const rf of m.roofs) {                                                                   // hall vitré, auvent, lames verticales
      const w = rf.w / 0.8, h = (rf.y - y - 0.02) / 1.18;
      m.win.box(w + 0.01, 0.05, w + 0.01, 0xcfeaf2, { x: rf.x, y: y + 0.004, z: rf.z });
      m.body.box(w * 0.5, 0.008, 0.06, 0xe4e8ee, { x: rf.x, y: y + 0.058, z: rf.z + w / 2 + 0.03 });
      for (const sx of [-1, 1]) m.body.box(0.01, h, 0.03, 0xd6dae2, { x: rf.x + sx * (w / 2 + 0.005), y, z: rf.z });
    }
    planter(m, 0.66, -0.2, y, rng); planter(m, -0.66, 0.2, y, rng); bench(m, 0.3, 0.66, y, -0.4);
  },
  gratteciel(m, rng) { const y = 0.035; planter(m, 0.64, 0.3, y, rng); planter(m, -0.64, -0.3, y, rng); bench(m, 0.0, 0.74, y); lamp(m, 0.68, -0.2, y); lamp(m, -0.68, 0.25, y); bikes(m, -0.3, 0.7, y); },
  labo(m, rng) { const y = 0.035; bench(m, -0.3, 0.64, y); planter(m, 0.64, 0.1, y, rng); bikes(m, -0.66, 0.25, y); cabinet(m, 0.55, -0.5, y); },
  centrale(m, rng) {
    const y = 0.035;
    floodlight(m, -0.62, -0.5, y, 0.6); floodlight(m, 0.64, -0.05, y, 0.6); hazard(m, -0.4, 0.2, y, 0.3);
    railing(m.body, -0.25, y + 0.32, 0.35, 0.08, DARKM, 10, 0.02); cabinet(m, 0.5, 0.52, y);
  },
  eolienne(m) {
    ladder(m.body, 0.052, 0, 0.05, 0.55, Math.PI / 2); m.body.cyl(0.07, 0.07, 0.006, 10, METAL, { y: 0.555 }); railing(m.body, 0, 0.561, 0, 0.065, METAL, 8, 0.03); // échelle et palier de service
    m.body.box(0.22, 0.004, 0.06, 0xcfc8bc, { x: 0.13 });
  },
  solaire(m) {
    const y = m.grassField ? 0 : 0.035;
    cabinet(m, 0.62, -0.25, y); m.body.cyl(0.004, 0.006, 0.3, 4, METAL, { x: -0.68, y, z: 0.1 }); m.neon.box(0.02, 0.02, 0.02, 0xff3b3b, { x: -0.68, y: y + 0.3, z: 0.1 });
  },
  reacteur(m) {
    const y = 0.035;
    m.body.add(new THREE.TorusGeometry(0.43, 0.01, 5, 28).rotateX(Math.PI / 2), PAL.steel, { y: y + 0.02 });                                       // collecteur
    cabinet(m, 0.56, 0.1, y); cabinet(m, 0.56, 0.17, y); floodlight(m, -0.62, -0.3, y, 0.45); hazard(m, 0, 0.52, y, 0.24);
  },
  geothermie(m) {
    const y = 0.035;
    for (let k = 0; k < 3; k++) { m.body.box(0.07, 0.025, 0.07, 0xc8ccd4, { x: -0.16 + k * 0.16, y: y + 0.23, z: 0.2 }); m.body.cyl(0.026, 0.026, 0.004, 8, DARKM, { x: -0.16 + k * 0.16, y: y + 0.255, z: 0.2 }); } // ventilateurs de toit
    m.body.box(0.05, 0.09, 0.006, 0x7f8a96, { x: 0.18, y, z: 0.353 }); hazard(m, 0, -0.52, y, 0.3); floodlight(m, -0.62, 0.4, y, 0.45);
  },
  raffinerie(m) {
    const y = 0.035;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.cyl(0.006, 0.006, 0.1, 4, METAL, { x: -0.45 + dx * 0.05, y, z: 0.42 + dz * 0.05 });   // sphère de stockage
    m.body.ball(0.09, PAL.white, { x: -0.45, y: y + 0.15, z: 0.42 }, 1); m.body.cyl(0.092, 0.092, 0.012, 12, PAL.orange, { x: -0.45, y: y + 0.144, z: 0.42 });
    floodlight(m, 0.62, 0.45, y, 0.6); railing(m.body, 0.45, y + 0.9, 0.05, 0.04, PAL.orange, 8, 0.02);
  },
  usine(m) {
    const y = 0.035;
    m.body.box(0.606, 0.02, 0.426, PAL.orange, { y: y + 0.185, z: 0.05 }); m.body.box(0.2, 0.008, 0.07, 0xd6dbe6, { x: -0.12, y: y + 0.17, z: 0.3 });     // bandeau, auvent du quai
    m.body.box(0.035, 0.03, 0.05, PAL.yellow, { x: 0.03, y: y + 0.008, z: 0.46 }); m.body.box(0.004, 0.06, 0.004, DARKM, { x: 0.03, y, z: 0.49 });       // chariot élévateur
    m.body.box(0.06, 0.008, 0.06, WOOD, { x: -0.42, y, z: 0.42 }); m.body.box(0.05, 0.04, 0.05, 0xe8e2d8, { x: -0.42, y: y + 0.008, z: 0.42 }); hazard(m, -0.12, 0.34, y, 0.16);
  },
  chimie(m) {
    const y = 0.035;
    m.body.box(0.62, 0.02, 0.012, 0xd8d2c8, { x: -0.25, y, z: 0.22 }); m.body.box(0.012, 0.02, 0.5, 0xd8d2c8, { x: 0.075, y, z: -0.48 + 0.25 + 0.2 });   // muret de rétention
    for (const [x, z, r, h] of [[-0.35, -0.3, 0.13, 0.32], [-0.05, -0.38, 0.11, 0.26], [-0.38, 0.05, 0.12, 0.28]]) ladder(m.body, x + r + 0.004, z, y, y + h, Math.PI / 2);
    floodlight(m, 0.64, -0.4, y, 0.5); hazard(m, 0.1, 0.58, y, 0.3);
  },
  composants(m, rng) {
    const y = 0.035;
    m.body.box(0.14, 0.025, 0.008, DARKM, { x: 0.07, y: y + 0.18, z: 0.083 });                                                                  // enseigne : une puce et deux traits lumineux
    m.neon.box(0.03, 0.03, 0.006, 0x6ff0ff, { x: -0.03, y: y + 0.178, z: 0.086 }); m.neon.box(0.1, 0.01, 0.006, 0x6ff0ff, { x: 0.07, y: y + 0.196, z: 0.086 }); m.neon.box(0.07, 0.008, 0.006, 0x6ff0ff, { x: 0.055, y: y + 0.18, z: 0.086 });
    m.body.box(0.04, 0.085, 0.006, 0x7f8a96, { x: -0.22, y, z: 0.243 }); m.body.box(0.08, 0.006, 0.04, 0xd9dde4, { x: -0.22, y: y + 0.092, z: 0.26 }); m.neon.box(0.05, 0.004, 0.004, 0x6ff0ff, { x: -0.22, y: y + 0.088, z: 0.279 }); // entrée du sas
    for (const z of [0.14, 0.25]) { m.body.cyl(0.045, 0.045, 0.12, 10, 0xcfe6f2, { x: 0.5, y, z }); m.body.ball(0.045, 0xe4f2f8, { x: 0.5, y: y + 0.12, z, sy: 0.4 }); m.body.cyl(0.047, 0.047, 0.012, 10, 0x4fb0e0, { x: 0.5, y: y + 0.08, z }); } // cuves d'eau ultra-pure
    m.body.pipe([[0.5, y + 0.05, 0.14], [0.5, y + 0.05, 0.05], [0.42, y + 0.05, 0.03]], 0.008, 0x4fb0e0);
    m.body.box(0.05, 0.05, 0.05, PAL.white, { x: 0.42, y, z: 0.44 }); m.body.box(0.06, 0.006, 0.06, DARKM, { x: 0.42, y: y + 0.05, z: 0.44 }); m.win.box(0.03, 0.02, 0.052, LIGHT, { x: 0.42, y: y + 0.022, z: 0.44 }); // poste de garde
    for (const z of [-0.27, -0.13]) m.neon.box(0.012, 0.012, 0.004, 0x6ff0ff, { x: -0.5, y: y + 0.1, z });                                       // afficheurs de niveau des cuves
    hazard(m, 0.08, 0.16, y, 0.15); floodlight(m, 0.62, 0.02, y, 0.5); floodlight(m, -0.62, 0.3, y, 0.45); cabinet(m, 0.28, 0.12, y);
    lamp(m, -0.1, 0.62, y); planter(m, -0.4, 0.3, y, rng); treeS(m, -0.5, 0.42, y, rng);
  },
  cartes(m, rng) {
    const y = 0.035;
    m.body.box(0.3, 0.05, 0.008, 0x2f3446, { x: -0.06, y: y + 0.175, z: 0.046 });                                                               // enseigne sur l'acrotère : une carte et ses pastilles
    m.neon.box(0.04, 0.03, 0.006, 0x5aff8a, { x: -0.17, y: y + 0.185, z: 0.052 }); for (let k = 0; k < 5; k++) m.neon.box(0.026, k % 2 ? 0.03 : 0.02, 0.006, k === 4 ? 0xffa040 : 0x5aff8a, { x: -0.11 + k * 0.04, y: y + 0.185, z: 0.052 });
    m.body.box(0.04, 0.085, 0.006, 0x7f8a96, { x: -0.46, y, z: -0.077 }); m.body.box(0.08, 0.006, 0.04, 0x2e9a5c, { x: -0.46, y: y + 0.092, z: -0.06 });   // entrée des bureaux
    m.body.box(0.11, 0.045, 0.06, 0x3a6fd8, { x: 0.36, y, z: 0.6 }); for (let k = 0; k < 3; k++) m.body.box(0.09, 0.003, 0.016, 0xc9a070, { x: 0.36, y: y + 0.045 + k * 0.003, z: 0.585 + k * 0.014, ry: k * 0.3 }); // benne à cartons
    hazard(m, 0.36, -0.1, y, 0.3, Math.PI / 2); floodlight(m, 0.62, -0.05, y, 0.5); cabinet(m, -0.3, -0.42, y);
    bench(m, -0.5, 0.02, y, Math.PI / 2); planter(m, -0.46, 0.24, y, rng); bikes(m, -0.6, -0.02, y); treeS(m, -0.1, 0.66, y, rng);
  },
  mine(m) {
    const y = 0.035;
    m.body.cone(0.09, 0.08, 7, 0x7a6d62, { x: 0.45, y, z: -0.12 }); m.body.cone(0.07, 0.06, 7, 0x8a7d72, { x: 0.54, y, z: 0.0 }); m.body.cone(0.06, 0.055, 6, 0xf0a8d0, { x: -0.12, y, z: 0.5 }); // tas de stériles et de minerai
    floodlight(m, -0.6, 0.22, y, 0.5); floodlight(m, 0.36, -0.5, y, 0.5); hazard(m, 0.02, 0.02, y, 0.18, Math.PI / 4);
    m.body.box(0.05, 0.08, 0.006, 0x7f8a96, { x: 0.36, y, z: 0.403 }); cabinet(m, 0.58, 0.2, y);
    barrels(m, -0.42, 0.4, y, makeRng('mine+')); crate(m, -0.5, 0.3, y);
    for (const t of [0.15, 0.5, 0.85]) { const x = -0.12 + 0.32 * t + 0.06, z = -0.12 + 0.32 * t - 0.06; m.body.cyl(0.004, 0.005, 0.12, 4, WOOD, { x, y, z }); m.win.box(0.014, 0.012, 0.014, LIGHT, { x, y: y + 0.12, z }); } // lampes de la voie
    for (let k = 0; k < 4; k++) m.body.box(0.14, 0.014, 0.014, WOOD, { x: -0.52, y: y + (k >> 1) * 0.014, z: 0.05 + (k % 2) * 0.016 });       // pile d'étais
    m.body.cyl(0.05, 0.05, 0.1, 10, 0x6f9be8, { x: 0.56, y, z: -0.3 }); m.body.ball(0.05, 0x9dbcf2, { x: 0.56, y: y + 0.1, z: -0.3, sy: 0.4 }); // citerne
    for (const a of [0, 2.1, 4.2]) m.body.seg([-0.02 + Math.cos(a) * 0.04, y, 0.36 + Math.sin(a) * 0.04], [-0.02, y + 0.12, 0.36], 0.004, PAL.yellow); m.body.cyl(0.006, 0.006, 0.1, 5, DARKM, { x: -0.02, y, z: 0.36 }); // foreuse
    m.body.box(0.004, 0.06, 0.004, METAL, { x: -0.3, y, z: 0.0 }); m.body.box(0.04, 0.035, 0.004, PAL.yellow, { x: -0.3, y: y + 0.06, z: 0.0, ry: 0.78 }); // panneau
  },
  serre(m) {
    const y = 0.035;
    for (let k = 0; k < 4; k++) {                                                             // planches de culture en plein air, plants en rangs
      const z = 0.42 + k * 0.06;
      m.body.box(0.5, 0.014, 0.04, 0x7a5a3a, { x: -0.06, y, z });
      for (let i = 0; i < 9; i++) m.body.ball(0.013, (i + k) % 4 ? 0x6c9c3a : 0xe2504a, { x: -0.28 + i * 0.055, y: y + 0.018, z });
    }
    hedge(m, -0.42, -0.4, 0.2, -0.4, y); floodlight(m, 0.62, 0.42, y, 0.4);
    m.body.box(0.63, 0.012, 0.03, 0xb8bcc6, { x: -0.08, y: y + 0.1, z: -0.02 });                                                          // chéneau entre les nefs
    for (const z of [-0.2, 0.16]) for (const x of [-0.393, 0.236]) m.body.cyl(0.03, 0.03, 0.006, 10, DARKM, { x, y: y + 0.13, z, rz: Math.PI / 2 }); // ventilateurs de pignon
    for (let k = 0; k < 3; k++) m.body.box(0.05, 0.05, 0.05, WOOD, { x: -0.6, y, z: -0.38 + k * 0.06 });                                    // bacs à compost
    for (const z of [-0.06, 0.02]) { m.body.box(0.12, 0.004, 0.035, 0xd8d2c8, { x: 0.34, y: y + 0.035, z }); m.body.box(0.11, 0.008, 0.028, 0x6c9c3a, { x: 0.34, y: y + 0.039, z }); for (const dx of [-0.05, 0.05]) m.body.box(0.004, 0.035, 0.004, METAL, { x: 0.34 + dx, y, z }); } // tables de semis
    m.body.box(0.05, 0.02, 0.03, 0x3fa86b, { x: -0.5, y: y + 0.012, z: 0.28 }); m.body.cyl(0.012, 0.012, 0.008, 8, DARKM, { x: -0.53, y: y + 0.004, z: 0.28, rx: Math.PI / 2 }); // brouette
  },
  ferme(m) {
    const y = 0.035;
    m.body.cyl(0.083, 0.083, 0.012, 10, PAL.red, { x: 0.32, y: y + 0.3, z: -0.15 }); ladder(m.body, 0.32 + 0.084, -0.15, y, y + 0.42, Math.PI / 2);
    m.body.box(0.08, 0.05, 0.06, WOOD, { x: -0.5, y, z: 0.35 }); m.body.roof(0.1, 0.08, 0.03, 0x6b3a32, { x: -0.5, y: y + 0.05, z: 0.35 });                // poulailler
    m.body.box(0.09, 0.015, 0.03, 0x8a8f99, { x: 0.0, y, z: -0.45 });                                                                                       // abreuvoir
    for (let k = 0; k < 4; k++) m.body.box(0.2, 0.01, 0.018, 0x6c9c3a, { x: 0.05, y, z: -0.55 - k * 0.035 });                                               // rangs de légumes
  },
  champ(m) { // épouvantail
    m.body.cyl(0.006, 0.006, 0.3, 4, WOOD, { x: 0.2, z: -0.1 }); m.body.box(0.16, 0.012, 0.012, WOOD, { x: 0.2, y: 0.2, z: -0.1 }); m.body.box(0.07, 0.07, 0.02, 0xc8402f, { x: 0.2, y: 0.14, z: -0.1 });
    m.body.ball(0.028, 0xe2c25a, { x: 0.2, y: 0.3, z: -0.1 }, 1); m.body.cone(0.036, 0.03, 6, 0x6b3a32, { x: 0.2, y: 0.32, z: -0.1 });
  },
  pivot(m) { m.body.box(0.08, 0.07, 0.07, 0xd4d8de, { x: 0.55, y: 0.03, z: 0.38 }); m.body.seg([0.55, 0.05, 0.38], [0, 0.06, 0], 0.006, PAL.steel); }, // local de pompage, conduite
  verger(m) {
    crate(m, 0.62, 0.3, 0.01); crate(m, 0.68, 0.23, 0.01); m.body.box(0.04, 0.008, 0.04, 0xe23b3b, { x: 0.62, y: 0.055, z: 0.3 });
    for (let k = 0; k < 3; k++) { m.body.box(0.035, 0.04, 0.035, PAL.white, { x: -0.66, y: 0.01, z: -0.1 + k * 0.06 }); m.body.box(0.04, 0.006, 0.04, 0x8a8f99, { x: -0.66, y: 0.05, z: -0.1 + k * 0.06 }); } // ruches
    for (const d of [-0.012, 0.012]) m.body.seg([0.06 + d, 0.01, 0.07], [0.02 + d, 0.2, 0.02], 0.003, WOOD);                                                 // échelle contre un arbre
  },
  port(m, rng) {
    const y = 0.035;
    for (const [x, z, c] of [[-0.05, 0.3, 0xd8433a], [0.12, 0.31, 0x3a6fd8]]) {                                                             // camions porte-conteneurs sur le quai
      m.body.box(0.05, 0.035, 0.04, PAL.white, { x: x - 0.065, y: y + 0.012, z }); m.body.box(0.11, 0.008, 0.04, DARKM, { x, y: y + 0.012, z }); m.body.box(0.09, 0.04, 0.04, c, { x: x + 0.01, y: y + 0.02, z });
      for (const dx of [-0.06, 0.03, 0.05]) m.body.cyl(0.009, 0.009, 0.044, 6, 0x1e1c22, { x: x + dx, y: y + 0.009, z: z - 0.022, rx: Math.PI / 2 });
    }
    for (let k = 0; k < 4; k++) m.body.box(0.15, 0.066, 0.07, PAL.white, { x: 0.5, y: y + 0.012 + (k >> 1) * 0.068, z: 0.02 + (k % 2) * 0.08 }); // conteneurs frigorifiques
    m.body.box(0.035, 0.03, 0.05, PAL.yellow, { x: 0.33, y: y + 0.02, z: 0.22 }); m.body.box(0.004, 0.06, 0.004, DARKM, { x: 0.33, y: y + 0.012, z: 0.25 });
    hazard(m, 0, 0.36, y + 0.012, 0.9); for (const x of [-0.56, 0.56]) m.neon.box(0.02, 0.02, 0.02, 0xff3b3b, { x, y: y + 0.57, z: 0.28 });
  },
  phare(m) {
    m.body.cyl(0.004, 0.005, 0.3, 4, 0xe8e4ec, { x: -0.3, z: 0.2 }); m.body.box(0.06, 0.035, 0.004, PAL.red, { x: -0.27, y: 0.26, z: 0.2 });               // mât et pavillon
    m.body.add(new THREE.DodecahedronGeometry(0.05), 0xb0aaa2, { x: -0.35, y: 0.02, z: -0.3, sy: 0.7 }); m.body.add(new THREE.DodecahedronGeometry(0.035), 0x9d978f, { x: -0.25, y: 0.015, z: -0.38, sy: 0.7 });
    m.body.box(0.08, 0.006, 0.05, PAL.panel, { x: 0.1, y: 0.05, z: -0.35, rx: 0.4 }); m.body.box(0.004, 0.05, 0.004, METAL, { x: 0.1, z: -0.35 });
  },
  dome(m, rng) {
    const y = 0.035;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39; m.win.box(0.02, 0.012, 0.02, 0x9ff0ff, { x: Math.cos(a) * 0.7, y: y + 0.005, z: Math.sin(a) * 0.7 }); } // balises au sol
    planter(m, -0.32, 0.68, y, rng); bench(m, 0.32, 0.7, y);
  },
  antennes(m) {
    const y = 0.035;
    for (const [x, z] of [[-0.3, -0.15], [0.32, 0.05], [-0.02, 0.42]]) m.body.seg([x, y + 0.004, z], [0.4, y + 0.004, 0.45], 0.004, DARKM);                 // chemins de câbles
    m.body.box(0.09, 0.05, 0.05, 0x6f9a4a, { x: 0.58, y, z: 0.28 }); m.body.cyl(0.006, 0.006, 0.04, 4, DARKM, { x: 0.61, y: y + 0.05, z: 0.28 }); floodlight(m, -0.62, -0.45, y, 0.4);
  },
  meteo(m) {
    const y = 0.035;
    m.body.cyl(0.004, 0.005, 0.3, 4, 0xe8e4ec, { x: 0.55, y, z: -0.35 }); m.body.add(new THREE.ConeGeometry(0.02, 0.08, 6).rotateZ(Math.PI / 2), PAL.orange, { x: 0.59, y: y + 0.29, z: -0.35 }); // manche à air
    bench(m, -0.2, 0.52, y);
  },
  fusee(m) {
    const y = 0.035;
    for (const z of [-0.06, 0.08]) { m.body.add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10).rotateZ(Math.PI / 2), PAL.white, { x: -0.56, y: y + 0.07, z }); for (const dx of [-0.07, 0.07]) m.body.box(0.02, 0.03, 0.08, METAL, { x: -0.56 + dx, y, z }); } // réservoirs
    m.body.ball(0.06, 0xe8ecf2, { x: -0.64, y: y + 0.07, z: 0.26 }, 1);
    floodlight(m, 0.5, 0.6, y, 0.9); floodlight(m, -0.6, -0.5, y, 0.9);
    for (const x of [0.05, 0.19]) m.body.box(0.03, 0.003, 0.28, 0x5e5a68, { x, y: y + 0.001, z: 0.62 });                                                    // voie du transporteur
  },
};
for (const k of Object.keys(PLUS)) {
  const base = MODELS[k];
  MODELS[k] = (rng = makeRng(k)) => { const m = base(rng); PLUS[k](m, rng); return m; };
}

// ─────────────────────────────────────────────────────────────
//  Animations (ANIM[type]) : pièces mobiles ajoutées à m.parts — passants, voitures, ascenseurs, ventilateurs, engins…
//  Une pièce = une géométrie rigide et son mouvement move(t, matrice) ou pivot/axis/speed ; chaque bâtiment a sa phase.
// ─────────────────────────────────────────────────────────────
const geoDe = (f) => { const g = new Geo(); f(g); return g.build(); };
const passant = (c = 0x3a6fd8) => geoDe(g => { g.box(0.012, 0.028, 0.009, c, { y: 0 }); g.box(0.012, 0.012, 0.009, 0x2f3446, { y: -0.0 }); g.ball(0.0075, 0xf0c8a0, { y: 0.036 }); });
const auto = (c = 0xe0503a) => geoDe(g => { g.box(0.06, 0.022, 0.11, c, { y: 0.008 }); g.box(0.054, 0.02, 0.055, 0x2f3446, { y: 0.03 }); });
const camion = (c = 0xf2f0ea) => geoDe(g => { g.box(0.07, 0.06, 0.13, c, { y: 0.014, z: -0.02 }); g.box(0.066, 0.045, 0.05, 0xd8433a, { y: 0.014, z: 0.075 }); });
const helice = (r = 0.03, c = DARKM) => geoDe(g => { g.box(r * 2, 0.004, r * 0.35, c); g.box(r * 0.35, 0.004, r * 2, c); });
const gyro = (c = 0xffa040) => geoDe(g => { g.box(0.05, 0.012, 0.012, c, { x: 0.025 }); });
/** Déplacement le long d'une polyligne [[x, z], …] : en boucle (loop) ou en va-et-vient ; flip : demi-tour au retour (sinon marche arrière). */
function trajet(pts, v, y, { loop = false, flip = true } = {}) {
  const P = loop ? [...pts, pts[0]] : pts, cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = cum[cum.length - 1];
  return (t, o) => {
    let s = (((t * v) % (loop ? L : 2 * L)) + 2 * L) % (loop ? L : 2 * L), back = false;
    if (!loop && s > L) { s = 2 * L - s; back = true; }
    let i = 1; while (i < P.length - 1 && cum[i] < s) i++;
    const a = P[i - 1], b = P[i], k = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return o.makeRotationY(Math.atan2(b[0] - a[0], b[1] - a[1]) + (back && flip ? Math.PI : 0)).setPosition(a[0] + (b[0] - a[0]) * k, y, a[1] + (b[1] - a[1]) * k);
  };
}
const tour6 = (r, sens = 1) => [0, 1, 2, 3, 4, 5].map(i => [Math.cos(sens * i * Math.PI / 3) * r, Math.sin(sens * i * Math.PI / 3) * r]);
const monte = (x, z, y0, y1, w) => (t, o) => o.makeTranslation(x, y0 + (y1 - y0) * (0.5 - 0.5 * Math.cos(t * w)), z);            // ascenseur, ballon
const balance = (x, y, z, amp, w, axe = 'x') => (t, o) => (axe === 'x' ? o.makeRotationX(Math.sin(t * w) * amp) : o.makeRotationZ(Math.sin(t * w) * amp)).setPosition(x, y, z);
const A = (m, id, geo, extra) => m.parts.push({ id, geo, pivot: [0, 0, 0], axis: 'y', speed: 0, ...(typeof extra === 'function' ? { move: extra } : extra) });
/** Ascenseur éclairé sur la façade d'un toit noté dans m.roofs, et ventilateur sur ce toit. */
function ascenseur(m, rf, y, id) {
  if (!rf) return; const o = rot(rf.w / 2 + 0.01, rf.d * 0.25, rf.ry);
  m.body.box(0.006, rf.y - y, 0.006, 0xb8bcc6, { x: rf.x + o.x, y, z: rf.z + o.z });
  A(m, id, geoDe(g => g.box(0.022, 0.03, 0.022, 0xfff0c8)), { glow: true, move: monte(rf.x + o.x, rf.z + o.z, y + 0.02, rf.y - 0.05, 0.5) });
}
function ventilo(m, x, y, z, id, r = 0.03) { m.body.cyl(0.004, 0.004, 0.03, 4, METAL, { x, y, z }); A(m, id, helice(r), { pivot: [x, y + 0.032, z], speed: 6 }); }

const ANIM = {
  maisons(m) {
    const y = 0.035;
    A(m, 'voiture', auto(0x3a6fd8), trajet([[-0.12, 0.27], [0.34, 0.126], [0.8, -0.02]], 0.07, y, { flip: false }));             // la voiture sort de l'allée et y revient
    A(m, 'passant', passant(0xe0503a), trajet(tour6(0.76), 0.035, y, { loop: true }));
    A(m, 'promeneur', geoDe(g => { g.box(0.012, 0.028, 0.009, 0x3fa86b); g.ball(0.0075, 0xf0c8a0, { y: 0.036 }); g.box(0.008, 0.01, 0.02, 0x8a5a3a, { x: 0.02, y: 0, z: 0.012 }); }), trajet(tour6(0.7, -1), 0.028, y, { loop: true })); // avec son chien
    A(m, 'tondeuse', geoDe(g => { g.cyl(0.016, 0.018, 0.01, 8, 0xd8433a); }), trajet([[-0.3, 0.6], [0.0, 0.66], [-0.3, 0.66], [0.0, 0.6]], 0.02, y));  // robot tondeuse
    m.body.seg([-0.62, y, -0.12], [-0.6, y + 0.09, -0.15], 0.004, WOOD); m.body.seg([-0.58, y, -0.18], [-0.6, y + 0.09, -0.15], 0.004, WOOD);           // balançoire
    m.body.seg([-0.5, y, -0.12], [-0.52, y + 0.09, -0.15], 0.004, WOOD); m.body.seg([-0.54, y, -0.18], [-0.52, y + 0.09, -0.15], 0.004, WOOD); m.body.seg([-0.6, y + 0.09, -0.15], [-0.52, y + 0.09, -0.15], 0.004, WOOD);
    A(m, 'balancoire', geoDe(g => { g.box(0.003, 0.06, 0.003, DARKM, { x: -0.012, y: -0.06 }); g.box(0.003, 0.06, 0.003, DARKM, { x: 0.012, y: -0.06 }); g.box(0.03, 0.004, 0.012, PAL.red, { y: -0.062 }); g.ball(0.007, 0xf0c8a0, { y: -0.03 }); g.box(0.012, 0.02, 0.008, PAL.yellow, { y: -0.058 }); }), balance(-0.56, y + 0.09, -0.15, 0.55, 2.4));
    m.emitters.push({ x: 0.5, y: y + 0.04, z: 0.52, type: 'smoke', rate: 0.5 }); m.body.box(0.03, 0.03, 0.02, DARKM, { x: 0.5, y, z: 0.52 });                // barbecue
  },
  immeubles(m) {
    const y = 0.035;
    ascenseur(m, m.roofs[0], y, 'ascenseur'); ascenseur(m, m.roofs[1], y, 'ascenseur2');
    if (m.roofs[2]) ventilo(m, m.roofs[2].x, m.roofs[2].y, m.roofs[2].z, 'ventilo');
    A(m, 'voiture', auto(0xf2b033), trajet([[0.44, -0.3], [0.62, -0.5], [0.82, -0.44]], 0.06, y, { flip: false }));
    A(m, 'passant', passant(0x3a6fd8), trajet(tour6(0.76), 0.04, y, { loop: true }));
    A(m, 'passante', passant(0xe2607e), trajet(tour6(0.72, -1), 0.03, y, { loop: true }));
    A(m, 'velo', geoDe(g => { g.box(0.004, 0.014, 0.04, DARKM, { y: 0.004 }); g.box(0.012, 0.022, 0.009, 0x3fa86b, { y: 0.018 }); g.ball(0.007, 0xf0c8a0, { y: 0.046 }); }), trajet(tour6(0.8), 0.11, y, { loop: true }));
  },
  tours(m) {
    const y = 0.035;
    m.roofs.slice(0, 3).forEach((rf, i) => ascenseur(m, rf, y, 'ascenseur' + i));
    const top = m.roofs.reduce((a, b) => (b.y > a.y ? b : a), m.roofs[0]);
    if (top) A(m, 'gyro', gyro(0xff5a3a), { glow: true, pivot: [top.x, top.y + 0.26, top.z], speed: 2.5 });
    A(m, 'passant', passant(0x8a4fb0), trajet(tour6(0.76), 0.04, y, { loop: true })); A(m, 'passante', passant(0xf2b033), trajet(tour6(0.72, -1), 0.032, y, { loop: true }));
    A(m, 'taxi', auto(PAL.yellow), trajet(tour6(0.82), 0.09, y, { loop: true }));
  },
  gratteciel(m) {
    const y = 0.035;
    m.roofs.slice(0, 4).forEach((rf, i) => ascenseur(m, rf, y, 'ascenseur' + i));
    const top = m.roofs.reduce((a, b) => (b.y > a.y ? b : a), m.roofs[0]);
    if (top) { A(m, 'helico', geoDe(g => { g.box(0.03, 0.022, 0.06, PAL.red, { x: 0.3 }); g.box(0.008, 0.008, 0.05, PAL.red, { x: 0.3, y: 0.008, z: -0.05 }); g.box(0.1, 0.003, 0.012, DARKM, { x: 0.3, y: 0.026 }); g.box(0.012, 0.003, 0.1, DARKM, { x: 0.3, y: 0.026 }); }), { pivot: [top.x, top.y + 0.5, top.z], speed: 0.5 }); } // hélicoptère qui tourne au-dessus
    A(m, 'passant', passant(0x3a6fd8), trajet(tour6(0.78), 0.045, y, { loop: true })); A(m, 'passante', passant(0xe0503a), trajet(tour6(0.74, -1), 0.035, y, { loop: true }));
    A(m, 'taxi', auto(PAL.yellow), trajet(tour6(0.83, -1), 0.1, y, { loop: true }));
  },
  labo(m) {
    const y = 0.035;
    m.body.cyl(0.006, 0.008, 0.06, 4, METAL, { x: 0.0, y: y + 0.22, z: -0.18 }); A(m, 'radar', geoDe(g => { g.box(0.07, 0.03, 0.006, 0xe8ecf2, { y: 0.01, rx: -0.3 }); }), { pivot: [0.0, y + 0.28, -0.18], speed: 1.4 });
    if (m.roofs[0]) ventilo(m, m.roofs[0].x + 0.06, m.roofs[0].y, m.roofs[0].z, 'ventilo');
    A(m, 'chercheur', passant(0xf2f0ea), trajet([[-0.28, 0.4], [-0.05, 0.5], [0.2, 0.5], [0.3, 0.05]], 0.03, y)); A(m, 'chercheuse', passant(0xf2f0ea), trajet(tour6(0.74), 0.03, y, { loop: true }));
  },
  centrale(m) {
    const y = 0.035;
    A(m, 'gyro', gyro(), { glow: true, pivot: [0.38, y + 0.8, 0.32], speed: 3 });
    A(m, 'ronde', camion(0xf2b033), trajet(tour6(0.72), 0.05, y, { loop: true }));
    A(m, 'technicien', passant(PAL.orange), trajet([[-0.5, 0.2], [-0.1, 0.5], [0.4, 0.5]], 0.03, y));
    ventilo(m, 0.1, y + 0.28, 0.25, 'ventilo', 0.04);
  },
  eolienne(m) { A(m, 'technicien', passant(PAL.orange), trajet([[0.13, 0.06], [0.3, 0.2], [0.1, 0.3], [-0.15, 0.1]], 0.02, 0)); A(m, 'gyro', gyro(0xff5a3a), { glow: true, pivot: [0, 1.56, 0], speed: 2 }); },
  solaire(m) {
    const y = m.grassField ? 0 : 0.035;
    A(m, 'robot', geoDe(g => { g.box(0.03, 0.012, 0.022, 0xf2f0ea, { y: 0.1 }); g.box(0.034, 0.004, 0.006, 0x3a6fd8, { y: 0.098, z: 0.012 }); }), trajet([[-0.6, 0.0], [0.6, 0.0]], 0.05, y));         // robot nettoyeur
    A(m, 'technicien', passant(PAL.orange), trajet([[0.62, -0.2], [0.72, 0.1], [0.5, 0.42]], 0.025, y));
    A(m, 'gyro', gyro(0x5aff8a), { glow: true, pivot: [-0.68, y + 0.31, 0.1], speed: 2 });
  },
  reacteur(m) {
    const y = 0.035;
    A(m, 'anneau', geoDe(g => { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.box(0.03, 0.012, 0.012, 0xffd6f0, { x: Math.cos(a) * 0.2, z: Math.sin(a) * 0.2, ry: -a + Math.PI / 2 }); } }), { glow: true, pivot: [0, y + 0.4, 0], speed: 1.2 }); // plasma qui tourne
    A(m, 'gyro', gyro(0xff9ad6), { glow: true, pivot: [0, y + 0.5, 0], speed: -3 });
    A(m, 'technicien', passant(0xf2f0ea), trajet(tour6(0.52), 0.03, y, { loop: true })); A(m, 'chariot', geoDe(g => g.box(0.04, 0.03, 0.06, PAL.steel, { y: 0.006 })), trajet([[0.56, 0.3], [0.7, -0.1], [0.5, -0.5]], 0.04, y, { flip: false }));
  },
  geothermie(m) {
    const y = 0.035;
    for (let k = 0; k < 3; k++) A(m, 'ventilo' + k, helice(0.026), { pivot: [-0.16 + k * 0.16, y + 0.262, 0.2], speed: 7 + k });
    A(m, 'vanne', geoDe(g => { g.box(0.05, 0.006, 0.006, 0xd8433a); g.box(0.006, 0.006, 0.05, 0xd8433a); }), { pivot: [-0.25, y + 0.18, -0.1], speed: 0.8 });
    A(m, 'technicien', passant(PAL.orange), trajet([[-0.4, 0.45], [0.0, 0.5], [0.45, 0.45]], 0.03, y));
  },
  raffinerie(m) {
    const y = 0.035;
    A(m, 'torche', geoDe(g => g.cone(0.04, 0.1, 6, 0xffc060)), { glow: true, move: (t, o) => o.makeScale(1 + Math.sin(t * 9) * 0.2, 1 + Math.sin(t * 13) * 0.3, 1 + Math.cos(t * 7) * 0.2).setPosition(0.45, y + 1.32, 0.05) });   // la torchère vacille
    A(m, 'citerne', geoDe(g => { g.add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8).rotateX(Math.PI / 2), 0xe8ecf2, { y: 0.045, z: -0.02 }); g.box(0.06, 0.04, 0.045, PAL.blue, { y: 0.014, z: 0.07 }); g.box(0.05, 0.012, 0.17, DARKM, { y: 0.008 }); }), trajet(tour6(0.72), 0.05, y, { loop: true }));
    A(m, 'gyro', gyro(), { glow: true, pivot: [-0.15, y + 1.12, -0.35], speed: 3 }); A(m, 'technicien', passant(PAL.orange), trajet([[-0.4, 0.3], [0.1, 0.24], [0.45, 0.5]], 0.03, y));
  },
  usine(m) {
    const y = 0.035;
    A(m, 'chariot', geoDe(g => { g.box(0.035, 0.03, 0.05, PAL.yellow, { y: 0.008 }); g.box(0.004, 0.06, 0.004, DARKM, { z: 0.03 }); g.box(0.04, 0.03, 0.03, WOOD, { y: 0.012, z: 0.05 }); }), trajet([[0.2, 0.42], [-0.05, 0.5], [-0.35, 0.44]], 0.05, y, { flip: false }));
    A(m, 'camion', camion(), trajet([[-0.12, 0.42], [-0.12, 0.62], [0.3, 0.74], [0.75, 0.4]], 0.05, y, { flip: false }));
    for (let k = 0; k < 3; k++) A(m, 'ventilo' + k, helice(0.02), { pivot: [-0.2 + k * 0.15, y + 0.355, 0.18], speed: 8 });
    A(m, 'ouvrier', passant(0x3a6fd8), trajet([[0.45, 0.2], [0.5, -0.1], [0.2, -0.4]], 0.03, y));
  },
  chimie(m) {
    const y = 0.035;
    A(m, 'agitateur', helice(0.05, PAL.steel), { pivot: [-0.35, y + 0.39, -0.3], speed: 2 }); A(m, 'agitateur2', helice(0.04, PAL.steel), { pivot: [-0.38, y + 0.34, 0.05], speed: -2.6 });
    A(m, 'citerne', camion(0xe8ecf2), trajet(tour6(0.72, -1), 0.045, y, { loop: true })); A(m, 'gyro', gyro(), { glow: true, pivot: [0.25, y + 0.99, -0.25], speed: 3 });
    A(m, 'technicien', passant(0xf2f0ea), trajet([[0.1, 0.56], [0.45, 0.5], [0.5, 0.2]], 0.03, y));
  },
  composants(m) {
    const y = 0.035, R = y + 0.274;
    const combi = () => geoDe(g => { g.box(0.013, 0.03, 0.01, 0xf7f8fa); g.ball(0.008, 0xf7f8fa, { y: 0.037 }); g.box(0.009, 0.004, 0.003, 0x7fd0ee, { y: 0.035, z: 0.007 }); g.box(0.015, 0.004, 0.011, 0x4fb0e0, { y: 0 }); }); // combinaison intégrale, visière, surbottes
    for (const [i, cx] of [-0.305, -0.195, -0.005, 0.105].entries()) A(m, 'cta' + i, helice(0.028), { pivot: [cx, R + 0.08, -0.22], speed: 7 + i });
    for (const [i, z] of [-0.16, -0.04].entries()) A(m, 'aero' + i, helice(0.045, PAL.steel), { pivot: [0.42, y + 0.165, z], speed: 5 + i });
    A(m, 'camion', camion(), trajet([[0.08, 0.2], [0.08, 0.42], [0.34, 0.6]], 0.04, y, { flip: false }));                               // recule au quai, repart par le portail
    A(m, 'gyro', gyro(0x6ff0ff), { glow: true, pivot: [-0.55, y + 0.49, -0.27], speed: 2.5 });
    A(m, 'operateur', combi(), trajet([[-0.22, 0.29], [0.02, 0.3], [0.26, 0.12], [0.26, -0.24]], 0.028, y));
    A(m, 'gazier', combi(), trajet([[-0.5, 0.32], [-0.49, 0.12], [-0.48, -0.36]], 0.022, y));
    A(m, 'chariot', geoDe(g => { g.box(0.013, 0.03, 0.01, 0xf7f8fa, { z: -0.022 }); g.ball(0.008, 0xf7f8fa, { y: 0.037, z: -0.022 }); g.box(0.03, 0.004, 0.036, METAL, { y: 0.008 }); g.box(0.022, 0.022, 0.026, 0xffb060, { y: 0.012 }); }), trajet([[0.02, 0.24], [-0.08, 0.3], [-0.16, 0.28]], 0.02, y)); // boîte de plaquettes poussée du quai au sas
  },
  cartes(m) {
    const y = 0.035, VERT = 0x2e9a5c, pas = 0.09;
    A(m, 'cartes', geoDe(g => { for (let k = 0; k < 5; k++) { g.box(0.03, 0.003, 0.022, VERT, { x: k * pas }); g.box(0.009, 0.004, 0.009, 0x2a2730, { x: k * pas - 0.006, y: 0.003 }); g.box(0.006, 0.003, 0.004, 0xd9b84a, { x: k * pas + 0.008, y: 0.003, z: 0.005 }); } }),
      (t, o) => o.makeTranslation(-0.31 + ((t * 0.03) % pas + pas) % pas, y + 0.059, 0.13)); // le défilement boucle d'un pas, les bouts cachés dans les machines
    A(m, 'portique', geoDe(g => g.box(0.012, 0.01, 0.082, 0xe8ecf2)), (t, o) => o.makeTranslation(-0.1 + Math.sin(t * 1.7) * 0.07, y + 0.108, 0.13));
    A(m, 'tete', geoDe(g => { g.box(0.016, 0.018, 0.014, DARKM, { y: -0.012 }); g.box(0.004, 0.016, 0.004, PAL.steel, { y: -0.026 }); }), (t, o) => o.makeTranslation(-0.1 + Math.sin(t * 1.7) * 0.07, y + 0.108 - Math.max(0, Math.sin(t * 6.8)) * 0.012, 0.13 + Math.sin(t * 3.1) * 0.022));
    A(m, 'bras', geoDe(g => { g.box(0.012, 0.05, 0.012, PAL.orange); g.seg([0, 0.05, 0], [0.05, 0.068, 0], 0.005, PAL.orange); g.seg([0.05, 0.068, 0], [0.05, 0.04, 0], 0.003, DARKM); g.box(0.022, 0.003, 0.018, VERT, { x: 0.05, y: 0.037 }); }),
      (t, o) => o.makeRotationY(-Math.PI / 2 - (0.5 - 0.5 * Math.cos(t * 1.1)) * Math.PI / 2).setPosition(0.215, y + 0.03, 0.13)); // du bout de ligne (−x) au carton (+z)
    A(m, 'chariot', geoDe(g => {
      g.box(0.034, 0.026, 0.05, PAL.yellow, { y: 0.008 }); g.box(0.034, 0.02, 0.014, DARKM, { y: 0.008, z: -0.03 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(0.003, 0.03, 0.003, DARKM, { x: sx * 0.014, y: 0.034, z: sz * 0.014 - 0.004 });
      g.box(0.034, 0.003, 0.036, DARKM, { y: 0.064, z: -0.004 }); g.box(0.012, 0.016, 0.009, 0x3a6fd8, { y: 0.034, z: -0.008 }); g.ball(0.007, 0xf0c8a0, { y: 0.056, z: -0.008 });
      for (const sx of [-1, 1]) g.box(0.004, 0.075, 0.004, DARKM, { x: sx * 0.012, y: 0.004, z: 0.028 });
      g.box(0.03, 0.003, 0.034, METAL, { y: 0.014, z: 0.046 }); g.box(0.036, 0.006, 0.036, WOOD, { y: 0.017, z: 0.048 }); g.box(0.032, 0.026, 0.032, 0xc9a070, { y: 0.023, z: 0.048 });
    }), trajet([[0.36, -0.22], [0.36, 0.0], [0.45, 0.13]], 0.045, y));                                                        // du quai au camion, demi-tour au retour
    ventilo(m, -0.46, y + 0.234, -0.27, 'ventilo'); A(m, 'extracteur', helice(0.016, PAL.steel), { pivot: [0.4, y + 0.305, -0.44], speed: 9 });
    A(m, 'operatrice', passant(0x7fb8ee), trajet([[-0.3, 0.24], [-0.1, 0.25], [0.12, 0.24]], 0.02, y)); A(m, 'cariste', passant(PAL.orange), trajet([[0.4, 0.5], [0.3, 0.32], [0.3, 0.1]], 0.025, y));
  },
  mine(m) {
    const y = 0.035;
    A(m, 'wagonnet', geoDe(g => { g.box(0.05, 0.03, 0.07, 0x3d3a44, { y: 0.012 }); g.box(0.04, 0.016, 0.06, 0xf0a8d0, { y: 0.04 }); }), trajet([[-0.15, -0.15], [0.2, 0.2]], 0.05, y, { flip: false }));   // sort de la galerie, va à la trémie
    A(m, 'molette', geoDe(g => { g.box(0.12, 0.012, 0.012, 0xf2f0ea); g.box(0.012, 0.12, 0.012, 0xf2f0ea); }), { pivot: [0.12, y + 0.56, -0.42 + 0.008], axis: 'z', speed: 1.5 });
    A(m, 'mineur', passant(PAL.yellow), trajet([[-0.1, -0.02], [0.3, 0.06], [0.42, 0.18]], 0.03, y)); A(m, 'mineur2', passant(PAL.orange), trajet([[-0.45, 0.32], [-0.1, 0.4], [0.3, 0.5]], 0.025, y));
    A(m, 'gyro', gyro(), { glow: true, pivot: [0.42, y + 0.2, 0.3], speed: 3 });
  },
  serre(m) {
    const y = 0.035;
    for (const [i, z] of [-0.2, 0.16].entries()) A(m, 'ventilo' + i, geoDe(g => { g.box(0.004, 0.05, 0.01, 0xf2f2f2); g.box(0.004, 0.01, 0.05, 0xf2f2f2); }), { pivot: [0.24, y + 0.13, z], axis: 'x', speed: 5 });
    A(m, 'jardinier', passant(0x3fa86b), trajet([[-0.3, 0.39], [0.2, 0.39], [0.2, 0.63], [-0.3, 0.63]], 0.025, y, { loop: true }));
    A(m, 'brouette', geoDe(g => { g.box(0.03, 0.016, 0.04, 0x3fa86b, { y: 0.012, z: 0.03 }); g.box(0.012, 0.028, 0.009, 0x8a5a3a); g.ball(0.0075, 0xf0c8a0, { y: 0.036 }); }), trajet([[-0.5, 0.3], [-0.55, -0.1], [-0.6, -0.3]], 0.03, y));
    A(m, 'arroseur', geoDe(g => { g.box(0.12, 0.004, 0.004, 0x5fc8e8, { x: 0.06 }); g.box(0.004, 0.004, 0.12, 0x5fc8e8, { z: 0.06 }); }), { pivot: [-0.05, y + 0.04, 0.51], speed: 3 });
  },
  ferme(m) {
    const y = 0.035;
    A(m, 'tracteur', geoDe(g => { g.box(0.05, 0.035, 0.08, 0xd8433a, { y: 0.02 }); g.box(0.045, 0.035, 0.035, 0x3a3f55, { y: 0.055, z: -0.02 }); for (const sx of [-1, 1]) g.cyl(0.02, 0.02, 0.012, 8, DARKM, { x: sx * 0.03, y: 0.02, z: -0.02, rz: Math.PI / 2 }); g.box(0.06, 0.02, 0.06, WOOD, { y: 0.012, z: -0.085 }); }), trajet(tour6(0.7), 0.045, y, { loop: true }));
    m.body.seg([0.55, y, -0.45], [0.55, y + 0.3, -0.45], 0.005, METAL); A(m, 'eolienne', geoDe(g => { for (let k = 0; k < 8; k++) g.box(0.01, 0.05, 0.002, PAL.steel, { y: 0.03, rz: k * Math.PI / 4 }); }), { pivot: [0.55, y + 0.3, -0.44], axis: 'z', speed: 'wind' }); // éolienne de pompage
    A(m, 'poules', geoDe(g => { for (const [x, z] of [[0, 0], [0.03, 0.02], [-0.02, 0.035]]) { g.ball(0.008, PAL.white, { x, y: 0.008, z }); g.box(0.004, 0.004, 0.004, PAL.red, { x, y: 0.016, z: z + 0.006 }); } }), trajet([[-0.45, 0.42], [-0.38, 0.5], [-0.52, 0.52]], 0.012, y, { loop: true }));
    A(m, 'fermier', passant(0x3a6fd8), trajet([[-0.1, 0.3], [0.2, 0.4], [0.05, -0.4]], 0.025, y));
  },
  champ(m) {
    A(m, 'oiseaux', geoDe(g => { for (const [x, z, yy] of [[0.25, 0, 0], [0.2, 0.08, 0.03], [0.3, -0.07, -0.02]]) { g.box(0.03, 0.003, 0.008, 0x2a2730, { x, y: yy, z, rz: 0.3 }); g.box(0.03, 0.003, 0.008, 0x2a2730, { x: x + 0.026, y: yy, z, rz: -0.3 }); } }), { pivot: [0.2, 0.5, -0.1], speed: 0.9 }); // corbeaux autour de l'épouvantail
    A(m, 'tracteur', geoDe(g => { g.box(0.05, 0.035, 0.08, 0x3fa86b, { y: 0.02 }); g.box(0.045, 0.035, 0.035, 0x3a3f55, { y: 0.055, z: -0.02 }); }), trajet(tour6(0.8), 0.04, 0.015, { loop: true }));
    A(m, 'manche', geoDe(g => g.box(0.08, 0.012, 0.004, 0xc8402f, { x: 0.04 })), balance(0.2, 0.2, -0.1, 0.4, 3, 'z'));
  },
  pivot(m) { A(m, 'technicien', passant(PAL.orange), trajet([[0.55, 0.3], [0.7, 0.1], [0.62, -0.2]], 0.02, 0.03)); A(m, 'gyro', gyro(0x5aff8a), { glow: true, pivot: [0.55, 0.11, 0.38], speed: 2 }); },
  verger(m) {
    A(m, 'abeilles', geoDe(g => { for (let k = 0; k < 6; k++) g.box(0.005, 0.005, 0.005, PAL.yellow, { x: Math.cos(k * 1.1) * (0.03 + k * 0.008), y: (k % 3) * 0.012, z: Math.sin(k * 1.1) * (0.03 + k * 0.008) }); }), { pivot: [-0.66, 0.08, -0.04], speed: 4 });
    A(m, 'cueilleur', geoDe(g => { g.box(0.012, 0.028, 0.009, 0xe0503a); g.ball(0.0075, 0xf0c8a0, { y: 0.036 }); g.box(0.02, 0.012, 0.014, WOOD, { y: 0.012, z: 0.014 }); }), trajet([[0.6, 0.2], [0.14, 0.13], [-0.14, 0.13], [-0.42, 0.13]], 0.025, 0.01));
    A(m, 'papillons', geoDe(g => { for (let k = 0; k < 4; k++) g.box(0.008, 0.001, 0.006, k % 2 ? 0xf2c94c : PAL.white, { x: 0.3 + k * 0.05, y: Math.sin(k * 2) * 0.03, z: Math.cos(k * 3) * 0.1 }); }), { pivot: [0, 0.28, 0], speed: 0.7 });
  },
  port(m) {
    const y = 0.035;
    A(m, 'chariot-portique', geoDe(g => { g.box(0.08, 0.05, 0.1, PAL.white); g.box(0.004, 0.07, 0.004, DARKM, { x: -0.03, y: -0.07 }); g.box(0.004, 0.07, 0.004, DARKM, { x: 0.03, y: -0.07 }); g.box(0.13, 0.01, 0.05, PAL.orange, { y: -0.075 }); g.box(0.15, 0.066, 0.07, 0x3a6fd8, { y: -0.141 }); }), (t, o) => o.makeTranslation(-0.35 + (0.5 - 0.5 * Math.cos(t * 0.35)) * 0.4, y + 0.42, -0.13)); // le portique de parc déplace un conteneur
    A(m, 'camion', geoDe(g => { g.box(0.04, 0.035, 0.05, PAL.white, { y: 0.012, z: 0.065 }); g.box(0.04, 0.008, 0.11, DARKM, { y: 0.012 }); g.box(0.04, 0.04, 0.09, 0x3fa86b, { y: 0.02, z: -0.01 }); }), trajet([[-0.5, 0.22], [0.45, 0.22], [0.6, 0.0], [0.6, -0.3]], 0.06, y, { flip: false }));
    A(m, 'docker', passant(PAL.orange), trajet([[-0.4, 0.8], [0.4, 0.8]], 0.03, 0.04)); A(m, 'docker2', passant(PAL.yellow), trajet([[0.3, 0.3], [-0.2, 0.34]], 0.025, y + 0.012));
    for (const [i, x] of [-0.3, 0.3].entries()) A(m, 'gyro' + i, gyro(), { glow: true, pivot: [x, y + 0.94, 0.62], speed: 3 });
  },
  phare(m) {
    A(m, 'feu', geoDe(g => { g.box(0.2, 0.02, 0.03, 0xfff2b0, { x: 0.15 }); g.box(0.2, 0.02, 0.03, 0xfff2b0, { x: -0.15 }); }), { glow: true, pivot: [0, 1.04, 0], speed: 0.9 });      // double faisceau tournant
    A(m, 'pavillon', geoDe(g => g.box(0.06, 0.035, 0.004, PAL.red, { x: 0.03 })), balance(-0.3, 0.215, 0.2, 0.5, 4, 'z'));
    A(m, 'gardien', passant(0x3a6fd8), trajet([[0.1, 0.25], [-0.2, 0.3], [-0.3, -0.1]], 0.02, 0)); A(m, 'mouettes', geoDe(g => { for (const [x, yy] of [[0.3, 0], [0.38, 0.04]]) { g.box(0.03, 0.003, 0.008, PAL.white, { x, y: yy, rz: 0.3 }); g.box(0.03, 0.003, 0.008, PAL.white, { x: x + 0.026, y: yy, rz: -0.3 }); } }), { pivot: [0, 1.3, 0], speed: -0.7 });
  },
  dome(m) {
    const y = 0.035;
    A(m, 'balise', geoDe(g => { g.box(0.03, 0.014, 0.03, 0x9ff0ff, { x: 0.7 }); g.box(0.03, 0.014, 0.03, 0x9ff0ff, { x: -0.7 }); }), { glow: true, pivot: [0, y + 0.012, 0], speed: 0.8 });     // lumières qui courent autour du dôme
    A(m, 'visiteur', passant(0xe2607e), trajet(tour6(0.78), 0.035, y, { loop: true })); A(m, 'visiteuse', passant(0x3a6fd8), trajet([[0.0, 0.76], [0.3, 0.72], [0.0, 0.8]], 0.02, y));
    A(m, 'drone', geoDe(g => { g.box(0.03, 0.006, 0.03, DARKM, { x: 0.4 }); g.box(0.05, 0.002, 0.006, 0xe8ecf2, { x: 0.4, y: 0.006 }); g.box(0.006, 0.002, 0.05, 0xe8ecf2, { x: 0.4, y: 0.006 }); }), { pivot: [0, y + 0.75, 0], speed: 1.1 });
  },
  antennes(m) {
    const y = 0.035;
    m.body.cyl(0.005, 0.006, 0.05, 4, METAL, { x: 0.4, y: y + 0.12, z: 0.45 }); A(m, 'radar', geoDe(g => g.box(0.09, 0.02, 0.006, 0xe8ecf2, { y: 0.01 })), { pivot: [0.4, y + 0.17, 0.45], speed: 1.6 });
    A(m, 'gyro', gyro(0xff5a3a), { glow: true, pivot: [-0.3, y + 0.5, -0.15], speed: 2.5 }); A(m, 'technicien', passant(0xf2f0ea), trajet([[0.4, 0.3], [0.0, 0.1], [-0.2, -0.3]], 0.025, y));
    A(m, 'voiturette', geoDe(g => { g.box(0.04, 0.02, 0.07, PAL.white, { y: 0.008 }); g.box(0.04, 0.004, 0.05, 0x3a6fd8, { y: 0.045 }); for (const sx of [-1, 1]) g.box(0.003, 0.02, 0.003, DARKM, { x: sx * 0.017, y: 0.026, z: 0.02 }); }), trajet(tour6(0.74), 0.05, y, { loop: true }));
  },
  meteo(m) {
    const y = 0.035;
    m.body.seg([-0.5, y, 0.35], [-0.5, y + 0.02, 0.35], 0.006, DARKM); A(m, 'ballon', geoDe(g => { g.ball(0.05, 0xf2f0ea, {}, 1); g.box(0.002, 0.6, 0.002, 0xc0c4cc, { y: -0.62 }); g.box(0.016, 0.016, 0.016, PAL.orange, { y: -0.08 }); }), monte(-0.5, 0.35, y + 0.7, y + 1.0, 0.4)); // ballon-sonde captif
    A(m, 'girouette', geoDe(g => { g.box(0.07, 0.004, 0.004, DARKM); g.box(0.02, 0.016, 0.003, PAL.red, { x: -0.03 }); }), { pivot: [-0.2, y + 0.3, 0.1], speed: 'wind' }); m.body.cyl(0.003, 0.004, 0.03, 4, METAL, { x: -0.2, y: y + 0.27, z: 0.1 });
    A(m, 'manche', geoDe(g => g.add(new THREE.ConeGeometry(0.02, 0.08, 6).rotateZ(Math.PI / 2), PAL.orange, { x: 0.04 })), balance(0.55, y + 0.29, -0.35, 0.3, 3, 'z'));
    A(m, 'meteorologue', passant(0x3a6fd8), trajet([[-0.2, 0.4], [0.3, 0.45], [0.43, 0.25]], 0.025, y));
  },
  fusee(m) {
    const y = 0.035;
    A(m, 'transporteur', geoDe(g => { g.box(0.2, 0.03, 0.12, 0x6a6e78, { y: 0.008 }); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(0.05, 0.02, 0.03, DARKM, { x: sx * 0.07, z: sz * 0.05 }); g.box(0.05, 0.03, 0.04, PAL.yellow, { x: 0.06, y: 0.038 }); }), trajet([[0.12, 0.5], [0.12, 0.74]], 0.012, y, { flip: false }));
    for (const [i, [x, z]] of [[-0.6, 0.45], [0.3, -0.55]].entries()) A(m, 'gyro' + i, gyro(0xff5a3a), { glow: true, pivot: [x, y + 1.7, z], speed: 2.5 });
    A(m, 'ingenieur', passant(0xf2f0ea), trajet([[-0.5, 0.2], [-0.3, 0.55], [0.3, 0.6]], 0.03, y)); A(m, 'ingenieure', passant(PAL.orange), trajet([[0.5, -0.2], [0.6, 0.2], [0.4, 0.5]], 0.025, y));
    A(m, 'jeep', auto(0xf2f0ea), trajet(tour6(0.76), 0.06, y, { loop: true }));
  },
};
for (const k of Object.keys(ANIM)) {
  const base = MODELS[k];
  MODELS[k] = (rng = makeRng(k)) => { const m = base(rng); ANIM[k](m, rng); return m; };
}

// ── Véhicules (géométries simples, à instancier) ─────────────
export function vehicleGeo(kind, rng = makeRng(kind)) {
  const g = new Geo(), win = new Geo(); let camion = false;
  const D = 0x2a2730, DK = 0x1e1c22, YEL = 0xf2c94c, GLASS = 0xcfe6f2, HEAD = 0xfff2c0, TAIL = 0xff3030, SILVER = 0xb8bcc6;
  const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  /** Bogie : longerons latéraux, ressorts, 2 essieux à 4 roues avec moyeux. */
  const bogie = (z) => {
    g.box(0.12, 0.02, 0.11, D, { y: 0.018, z });
    for (const sx of [-1, 1]) {
      g.box(0.008, 0.026, 0.12, 0x3a3640, { x: sx * 0.074, y: 0.012, z });                   // longeron
      for (const dz of [-0.025, 0.025]) g.cyl(0.006, 0.006, 0.018, 5, 0x6a6670, { x: sx * 0.074, y: 0.018, z: z + dz }); // ressorts
      for (const dz of [-0.034, 0.034]) { g.cyl(0.022, 0.022, 0.01, 10, DK, { x: sx * 0.065, y: 0.022, z: z + dz, rz: Math.PI / 2 }); g.cyl(0.008, 0.008, 0.012, 6, SILVER, { x: sx * 0.07, y: 0.022, z: z + dz, rz: Math.PI / 2 }); }
    }
  };
  const coupler = (z) => { g.box(0.03, 0.02, 0.04, 0x3a3640, { y: 0.03, z }); g.box(0.04, 0.015, 0.012, 0x3a3640, { y: 0.032, z: z + Math.sign(z) * 0.02 }); };
  /** Main courante le long d'un passage latéral. */
  const handrail = (x, z0, z1, y0, c = YEL) => {
    g.seg([x, y0 + 0.05, z0], [x, y0 + 0.05, z1], 0.0025, c);
    for (let z = z0; z <= z1 + 1e-6; z += (z1 - z0) / 5) g.seg([x, y0, z], [x, y0 + 0.05, z], 0.002, c);
  };
  if (kind === 'vapeur') { // la locomotive des débuts du chemin de fer (vers 1830) : chaudière couchée, haute cheminée, dôme, abri du mécanicien, grandes roues rouges
    const VERT = 0x2a4a36, LAITON = 0xc8a040;
    g.box(0.13, 0.02, 0.46, D, { y: 0.03 });
    for (const z of [-0.15, 0, 0.15]) for (const sx of [-1, 1]) { g.cyl(0.044, 0.044, 0.012, 12, 0x8a2a2a, { x: sx * 0.074, y: 0.044, z, rz: Math.PI / 2 }); g.cyl(0.01, 0.01, 0.014, 6, LAITON, { x: sx * 0.076, y: 0.044, z, rz: Math.PI / 2 }); }
    g.cyl(0.052, 0.052, 0.3, 12, VERT, { y: 0.1, z: -0.09, rx: Math.PI / 2 });              // chaudière
    for (const z of [-0.04, 0.08, 0.19]) g.cyl(0.054, 0.054, 0.008, 12, LAITON, { y: 0.1, z, rx: Math.PI / 2 }); // cerclages
    g.ball(0.026, LAITON, { y: 0.15, z: 0.02 });                                              // dôme
    g.cyl(0.014, 0.018, 0.1, 8, DK, { y: 0.14, z: 0.17 }); g.cyl(0.03, 0.016, 0.03, 8, DK, { y: 0.24, z: 0.17 }); // cheminée
    g.box(0.13, 0.11, 0.1, VERT, { y: 0.04, z: -0.17 }); g.box(0.15, 0.012, 0.13, DK, { y: 0.15, z: -0.17 }); // abri
    win.box(0.132, 0.03, 0.06, HEAD, { y: 0.1, z: -0.17 });
    g.box(0.15, 0.02, 0.02, 0xb83a30, { y: 0.04, z: 0.235 }); for (const sx of [-1, 1]) g.cyl(0.008, 0.008, 0.02, 6, D, { x: sx * 0.05, y: 0.05, z: 0.24, rx: Math.PI / 2 }); // traverse et tampons
    return { body: g.build(), win: win.build() };
  }
  if (kind === 'voiture') { // une voiture de voyageurs des débuts : caisses de diligence sur un châssis, galerie de bagages sur le toit
    const col = rng.pick([0x3a5a8a, 0x8a3a3a, 0x3a6a4a, 0x6a4a2a]);
    g.box(0.13, 0.02, 0.44, D, { y: 0.03 });
    for (const z of [-0.13, 0.13]) for (const sx of [-1, 1]) g.cyl(0.034, 0.034, 0.01, 10, DK, { x: sx * 0.07, y: 0.034, z, rz: Math.PI / 2 });
    for (const z of [-0.13, 0, 0.13]) { g.box(0.13, 0.1, 0.12, col, { y: 0.05, z }); g.box(0.135, 0.012, 0.125, 0xd8c890, { y: 0.1, z }); win.box(0.134, 0.034, 0.07, 0xfff0c8, { y: 0.09, z }); }
    g.box(0.14, 0.012, 0.43, DK, { y: 0.15 }); for (let k = 0; k < 4; k++) g.box(0.05, 0.03, 0.06, [0x8a6a42, 0xd8c9a0][k % 2], { x: (k % 2 - 0.5) * 0.05, y: 0.162, z: -0.15 + k * 0.1 }); // bagages
    return { body: g.build(), win: win.build() };
  }
  if (kind === 'loco') {
    const RED = 0xd8433a, RD = 0xb83a30;
    bogie(-0.14); bogie(0.14); coupler(-0.25); coupler(0.25);
    g.box(0.17, 0.022, 0.48, D, { y: 0.034 });                                               // châssis / passerelle
    g.box(0.1, 0.035, 0.14, 0x3a3640, { y: 0.004, z: 0 });                                   // réservoir de carburant
    g.box(0.102, 0.008, 0.142, YEL, { y: 0.02, z: 0 });
    // Capot moteur long, avec portes, grilles et ventilateurs
    g.box(0.11, 0.1, 0.27, RED, { y: 0.056, z: -0.075 });
    for (let k = 0; k < 7; k++) g.box(0.112, 0.06, 0.004, RD, { y: 0.07, z: -0.2 + k * 0.042 });     // portes de visite
    for (let k = 0; k < 4; k++) g.box(0.113, 0.03, 0.022, 0x8a2a24, { y: 0.11, z: -0.19 + k * 0.05 }); // grilles
    for (const z of [-0.17, -0.09]) { g.cyl(0.03, 0.03, 0.008, 12, 0x3a3640, { y: 0.156, z }); g.cyl(0.022, 0.022, 0.006, 8, 0x5a5664, { y: 0.162, z }); } // ventilateurs
    g.cyl(0.01, 0.012, 0.03, 6, D, { y: 0.156, z: 0.0 }); g.cyl(0.013, 0.01, 0.006, 6, D, { y: 0.186, z: 0.0 }); // échappement
    g.box(0.02, 0.012, 0.03, SILVER, { y: 0.158, z: 0.03 });                                  // klaxon
    // Cabine : toit noir, vitres, porte, phares
    g.box(0.15, 0.14, 0.11, RED, { y: 0.056, z: 0.135 });
    g.box(0.158, 0.018, 0.12, D, { y: 0.196, z: 0.135 });
    win.box(0.152, 0.04, 0.03, GLASS, { y: 0.14, z: 0.12 }); win.box(0.152, 0.04, 0.03, GLASS, { y: 0.14, z: 0.16 });
    win.box(0.12, 0.04, 0.005, GLASS, { y: 0.14, z: 0.191 }); win.box(0.12, 0.04, 0.005, GLASS, { y: 0.14, z: 0.0795 });
    g.box(0.005, 0.11, 0.04, RD, { x: 0.076, y: 0.06, z: 0.11 });                            // porte
    // Nez court avec plaque, phares, chasse-pierres et bandes de sécurité
    g.box(0.12, 0.07, 0.05, RED, { y: 0.056, z: 0.215 });
    g.box(0.124, 0.012, 0.052, D, { y: 0.126, z: 0.215 });
    for (let k = 0; k < 4; k++) g.box(0.02, 0.006, 0.004, YEL, { x: -0.045 + k * 0.03, y: 0.07, z: 0.242, rz: 0.6 });
    win.box(0.026, 0.016, 0.006, HEAD, { x: -0.035, y: 0.105, z: 0.242 }); win.box(0.026, 0.016, 0.006, HEAD, { x: 0.035, y: 0.105, z: 0.242 });
    win.box(0.018, 0.012, 0.004, HEAD, { y: 0.2, z: 0.193 });
    win.box(0.02, 0.012, 0.006, TAIL, { x: -0.04, y: 0.1, z: -0.211 }); win.box(0.02, 0.012, 0.006, TAIL, { x: 0.04, y: 0.1, z: -0.211 });
    g.add(fromTris([[-0.08, 0.0, 0.24], [0.08, 0.0, 0.24], [0, 0.03, 0.27], [-0.08, 0.0, 0.24], [0, 0.03, 0.27], [-0.08, 0.035, 0.235], [0.08, 0.0, 0.24], [0.08, 0.035, 0.235], [0, 0.03, 0.27]]), 0x3a3640, {}); // chasse-pierres
    // Filet jaune, numéro, mains courantes, marchepieds
    g.box(0.172, 0.01, 0.482, YEL, { y: 0.045 });
    g.box(0.003, 0.02, 0.05, 0xf4efe6, { x: 0.076, y: 0.085, z: 0.15 });
    for (const sx of [-1, 1]) {
      handrail(sx * 0.082, -0.22, 0.07, 0.056);
      for (const z of [-0.23, 0.23]) { g.box(0.03, 0.004, 0.02, YEL, { x: sx * 0.075, y: 0.015, z }); g.box(0.03, 0.004, 0.02, YEL, { x: sx * 0.075, y: 0.03, z }); }
    }
  } else if (kind === 'wagon') {
    bogie(-0.14); bogie(0.14); coupler(-0.23); coupler(0.23);
    g.box(0.15, 0.022, 0.44, D, { y: 0.034 });                                               // plateau
    g.box(0.152, 0.012, 0.442, 0x3a3640, { y: 0.03 });                                       // longrines
    const pal = [[0xd8433a, 0x3fa86b], [0x3fa86b, 0xd8433a], [0x3fa86b, 0x3fa86b], [0xd8433a, 0xf2b033], [0x3a6fd8, 0xd8433a], [0xd8433a, 0xd8433a]];
    const c = rng.pick(pal);
    for (const [z, col] of [[-0.105, c[0]], [0.105, c[1]]]) {
      const lo = shade(col, 0.78), hi = shade(col, 1.12);
      g.box(0.14, 0.12, 0.2, col, { y: 0.056, z });
      for (let k = 0; k < 9; k++) for (const sx of [-1, 1]) g.box(0.006, 0.108, 0.01, lo, { x: sx * 0.072, y: 0.062, z: z - 0.088 + k * 0.022 }); // tôle ondulée
      for (let k = 0; k < 4; k++) g.box(0.13, 0.006, 0.01, lo, { y: 0.178, z: z - 0.07 + k * 0.047 });         // nervures de toit
      g.box(0.142, 0.006, 0.202, hi, { y: 0.176, z });
      for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) g.box(0.014, 0.014, 0.014, shade(col, 0.55), { x: sx * 0.066, y: 0.054 + sy * 0.11, z: z + sz * 0.094 }); // coins
      const ez = z + (z > 0 ? 0.101 : -0.101);                                               // porte d'extrémité
      for (const sx of [-0.035, -0.012, 0.012, 0.035]) g.box(0.004, 0.11, 0.004, SILVER, { x: sx, y: 0.06, z: ez });
      g.box(0.12, 0.004, 0.004, lo, { y: 0.1, z: ez });
      if (rng() < 0.6) g.box(0.003, 0.02, 0.09, 0xf4efe6, { x: 0.0725, y: 0.12, z });          // logo
    }
  } else if (kind === 'van') {
    const col = rng.pick([0xf5f2ed, 0x3a6fd8, 0xe0503a, 0xf2b033, 0x3fa86b, 0x2f2b36, 0xc8ccd4]);
    const type = rng.pick(['car', 'car', 'van', 'truck']); camion = type === 'truck';
    const wheel = (x, z) => { g.cyl(0.018, 0.018, 0.014, 8, DK, { x, y: 0.018, z, rz: Math.PI / 2 }); g.cyl(0.008, 0.008, 0.016, 6, SILVER, { x, y: 0.018, z, rz: Math.PI / 2 }); };
    for (const [x, z] of [[-0.046, -0.055], [0.046, -0.055], [-0.046, 0.055], [0.046, 0.055]]) wheel(x, z);
    if (type === 'truck') {
      g.box(0.09, 0.07, 0.05, col, { y: 0.018, z: 0.065 }); win.box(0.08, 0.025, 0.004, GLASS, { y: 0.06, z: 0.091 });
      g.box(0.094, 0.08, 0.12, 0xe8e4dc, { y: 0.02, z: -0.03 }); g.box(0.096, 0.008, 0.122, shade(col, 0.9), { y: 0.06, z: -0.03 });
    } else if (type === 'van') {
      g.box(0.09, 0.075, 0.17, col, { y: 0.018 }); g.box(0.088, 0.006, 0.12, shade(col, 0.85), { y: 0.094, z: -0.02 });
      win.box(0.08, 0.028, 0.004, GLASS, { y: 0.065, z: 0.086 }); win.box(0.092, 0.02, 0.04, GLASS, { y: 0.07, z: 0.055 });
    } else {
      g.box(0.09, 0.035, 0.17, col, { y: 0.016 });                                           // caisse basse
      g.box(0.082, 0.032, 0.09, col, { y: 0.05, z: -0.01 });                                 // habitacle
      win.box(0.084, 0.024, 0.07, GLASS, { y: 0.054, z: -0.01 }); win.box(0.074, 0.022, 0.004, GLASS, { y: 0.056, z: 0.036, rx: -0.4 });
    }
    g.box(0.094, 0.01, 0.006, 0x8a8f99, { y: 0.02, z: 0.088 }); g.box(0.094, 0.01, 0.006, 0x8a8f99, { y: 0.02, z: -0.088 }); // pare-chocs
    win.box(0.018, 0.01, 0.004, HEAD, { x: -0.03, y: 0.035, z: 0.089 }); win.box(0.018, 0.01, 0.004, HEAD, { x: 0.03, y: 0.035, z: 0.089 });
    win.box(0.018, 0.01, 0.004, TAIL, { x: -0.03, y: 0.035, z: -0.089 }); win.box(0.018, 0.01, 0.004, TAIL, { x: 0.03, y: 0.035, z: -0.089 });
  } else if (kind === 'ambulance' || kind === 'pompiers') { // les secours : une ambulance blanche à croix rouge, un camion de pompiers et son échelle
    const feu = kind === 'pompiers', L = feu ? 0.25 : 0.19, z1 = L / 2, col = feu ? 0xd8302a : 0xf8f8f5;
    for (const x of [-0.046, 0.046]) for (const z of [-z1 + 0.035, z1 - 0.035]) { g.cyl(0.018, 0.018, 0.014, 8, DK, { x, y: 0.018, z, rz: Math.PI / 2 }); g.cyl(0.008, 0.008, 0.016, 6, SILVER, { x, y: 0.018, z, rz: Math.PI / 2 }); }
    g.box(0.092, feu ? 0.07 : 0.085, L, col, { y: 0.018 }); g.box(0.094, 0.012, L * 0.98, feu ? 0xf4f4f0 : 0xd8302a, { y: 0.045 }); win.box(0.08, 0.03, 0.004, GLASS, { y: 0.062, z: z1 + 0.001 }); win.box(0.094, 0.022, 0.035, GLASS, { y: 0.064, z: z1 - 0.03 });
    if (feu) { for (const x of [-0.016, 0.016]) g.box(0.005, 0.006, 0.2, 0xd8dce2, { x, y: 0.1, z: -0.02 }); for (let i = 0; i < 7; i++) g.box(0.03, 0.005, 0.005, 0xd8dce2, { y: 0.1, z: -0.11 + i * 0.03 }); }
    else { g.box(0.014, 0.002, 0.044, 0xd8302a, { y: 0.103, z: -0.03 }); g.box(0.044, 0.002, 0.014, 0xd8302a, { y: 0.1032, z: -0.03 }); }
    for (const x of [-0.03, 0.03]) { win.box(0.018, 0.01, 0.004, HEAD, { x, y: 0.032, z: z1 + 0.001 }); win.box(0.018, 0.01, 0.004, TAIL, { x, y: 0.032, z: -z1 - 0.001 }); }
  } else if (kind === 'bus') { // autobus : caisse longue, bandeau vitré tout du long, toit clair
    const col = rng.pick([0x3a6fd8, 0xe0503a, 0x3fa86b, 0xf2b033]);
    for (const x of [-0.046, 0.046]) for (const z of [-0.11, 0.11]) { g.cyl(0.018, 0.018, 0.014, 8, DK, { x, y: 0.018, z, rz: Math.PI / 2 }); g.cyl(0.008, 0.008, 0.016, 6, SILVER, { x, y: 0.018, z, rz: Math.PI / 2 }); }
    g.box(0.092, 0.085, 0.3, col, { y: 0.016 }); g.box(0.086, 0.008, 0.28, 0xe8e4dc, { y: 0.101 });
    win.box(0.094, 0.028, 0.26, GLASS, { y: 0.068, z: -0.01 }); win.box(0.08, 0.034, 0.004, GLASS, { y: 0.064, z: 0.151 });
    win.box(0.018, 0.01, 0.004, HEAD, { x: -0.03, y: 0.032, z: 0.152 }); win.box(0.018, 0.01, 0.004, HEAD, { x: 0.03, y: 0.032, z: 0.152 });
    win.box(0.018, 0.01, 0.004, TAIL, { x: -0.03, y: 0.032, z: -0.152 }); win.box(0.018, 0.01, 0.004, TAIL, { x: 0.03, y: 0.032, z: -0.152 });
  } else if (kind === 'cargo') {
    const hull = new THREE.CylinderGeometry(0.2, 0.2, 1.5, 6, 1); hull.rotateX(Math.PI / 2); hull.scale(1, 0.45, 1);
    g.add(hull, (x, y) => (y < -0.04 ? 0xb8323a : y < -0.02 ? 0xf4efe6 : 0x2f3a55), { y: 0.03 });
    g.cone(0.17, 0.25, 6, 0x2f3a55, { z: 0.85, rx: Math.PI / 2, y: 0.05, sy: 1 });
    g.box(0.32, 0.012, 1.4, 0x8a5a3a, { y: 0.115, z: 0.02 });                                // pont
    // Conteneurs empilés en rangées
    const cc = [0xd8433a, 0x3a6fd8, 0xf2b033, 0x3fa86b, 0xf07a2e, 0xe8e2d8];
    for (let r = 0; r < 5; r++) for (let x = -1; x <= 1; x++) {
      const h = rng.int(1, 3);
      for (let k = 0; k < h; k++) {
        const col = rng.pick(cc);
        g.box(0.095, 0.065, 0.16, col, { x: x * 0.1, y: 0.125 + k * 0.066, z: -0.32 + r * 0.17 });
        g.box(0.097, 0.004, 0.162, shade(col, 0.7), { x: x * 0.1, y: 0.125 + k * 0.066 + 0.03, z: -0.32 + r * 0.17 });
      }
    }
    // Château : passerelle vitrée, ailerons, cheminée à bande rouge, mât radar
    g.box(0.3, 0.22, 0.16, PAL.white, { y: 0.12, z: -0.6 });
    for (let k = 0; k < 3; k++) win.box(0.302, 0.02, 0.162, HEAD, { y: 0.16 + k * 0.05, z: -0.6 });
    g.box(0.42, 0.012, 0.06, PAL.white, { y: 0.34, z: -0.56 });
    win.box(0.3, 0.03, 0.005, GLASS, { y: 0.31, z: -0.519 });
    g.cyl(0.04, 0.045, 0.12, 8, PAL.white, { y: 0.34, z: -0.67 }); g.cyl(0.042, 0.042, 0.03, 8, 0xd8433a, { y: 0.42, z: -0.67 }); g.cyl(0.042, 0.042, 0.012, 8, D, { y: 0.45, z: -0.67 });
    g.seg([0, 0.34, -0.58], [0, 0.5, -0.58], 0.004, SILVER); g.box(0.08, 0.008, 0.01, SILVER, { y: 0.47, z: -0.58 });
    // Grues de pont, garde-corps, ancres
    for (const z of [-0.12, 0.32]) { g.cyl(0.012, 0.014, 0.2, 6, YEL, { x: 0.14, y: 0.12, z }); g.seg([0.14, 0.31, z], [-0.05, 0.36, z + 0.05], 0.006, YEL); }
    for (const sx of [-1, 1]) g.seg([sx * 0.19, 0.14, -0.7], [sx * 0.19, 0.14, 0.7], 0.003, 0xf4efe6);
    for (const sx of [-1, 1]) g.box(0.006, 0.03, 0.02, D, { x: sx * 0.16, y: 0.03, z: 0.78 });
  } else if (kind === 'voilier') {
    const hull = new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6); hull.rotateX(Math.PI / 2); hull.scale(1, 0.5, 1);
    g.add(hull, (x, y) => (y < 0.0 ? 0x3a6fd8 : PAL.white), { y: 0.02 });
    g.cone(0.05, 0.1, 6, PAL.white, { z: 0.24, rx: Math.PI / 2, y: 0.03 });
    g.box(0.07, 0.035, 0.12, 0xf4efe6, { y: 0.045, z: -0.04 }); win.box(0.072, 0.012, 0.08, GLASS, { y: 0.06, z: -0.04 }); // cabine
    g.box(0.1, 0.006, 0.36, 0xc89a64, { y: 0.045 });                                         // pont en teck
    g.box(0.008, 0.45, 0.008, PAL.wood, { y: 0.03 });
    g.seg([0, 0.1, 0], [0, 0.1, -0.16], 0.004, PAL.wood);                                    // bôme
    g.add(fromTris([[0, 0.1, -0.15], [0, 0.48, 0.0], [0, 0.1, 0.0]]), 0xffffff, {}); g.add(fromTris([[0, 0.1, -0.15], [0, 0.1, 0.0], [0, 0.48, 0.0]]), 0xf0ece4, {});
    g.add(fromTris([[0, 0.08, 0.02], [0, 0.42, 0.01], [0, 0.06, 0.2]]), 0xf6d8c0, {}); g.add(fromTris([[0, 0.08, 0.02], [0, 0.06, 0.2], [0, 0.42, 0.01]]), 0xf0d0b8, {}); // foc
    g.seg([0, 0.48, 0], [0, 0.05, 0.22], 0.0015, 0x8a8f99); g.seg([0, 0.48, 0], [0, 0.05, -0.18], 0.0015, 0x8a8f99); // haubans
    win.box(0.01, 0.01, 0.01, TAIL, { y: 0.49 });
  } else if (kind === 'ballon') {
    const prof = [[0.0, 0], [0.06, 0.02], [0.2, 0.17], [0.3, 0.38], [0.31, 0.52], [0.27, 0.66], [0.16, 0.77], [0.0, 0.81]];
    g.lathe(prof, 16, (x, y, z) => { const a = Math.atan2(z, x); const b = Math.floor((a + Math.PI) / (Math.PI / 8)) % 2; return y > 0.86 ? 0xd8433a : b ? 0xf28c3a : 0xfaf4ea; }, { y: 0.2 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.seg([Math.cos(a) * 0.06, 0.22, Math.sin(a) * 0.06], [Math.cos(a) * 0.036, 0.075, Math.sin(a) * 0.036], 0.0018, 0x5a4a3a); } // suspentes
    g.box(0.08, 0.06, 0.08, 0xa0743e, { y: 0.0 });                                           // nacelle en osier
    for (let k = 0; k < 4; k++) g.box(0.082, 0.004, 0.082, 0x7a5232, { y: 0.012 + k * 0.014 });
    g.box(0.084, 0.008, 0.084, 0x6a4a2e, { y: 0.06 });
    g.cyl(0.012, 0.016, 0.02, 6, 0x8a8f99, { y: 0.1 });                                       // brûleur
    win.ball(0.022, 0xffb050, { y: 0.13 });
  } else if (kind === 'fusee') {
    g.add(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 16).translate(0, 0.5, 0), (x, y) => (y > 0.2 && y < 0.62 ? PAL.orange : y > 0.62 && y < 0.65 ? 0x2a2730 : PAL.white));
    g.lathe([[0.08, 0], [0.078, 0.08], [0.06, 0.18], [0.03, 0.26], [0, 0.3]], 16, PAL.white, { y: 1.0 });
    g.cyl(0.06, 0.07, 0.06, 12, 0x3d3a44, { y: -0.05 });                                     // tuyère
    for (const [x, z] of [[-0.11, 0.06], [0.11, 0.06], [-0.07, -0.1], [0.07, -0.1]]) {
      g.cyl(0.038, 0.038, 0.6, 12, PAL.white, { x, z }); g.lathe([[0.038, 0], [0.028, 0.07], [0, 0.12]], 12, 0xd8dce4, { x, y: 0.6, z });
      g.cyl(0.028, 0.036, 0.05, 8, 0x3d3a44, { x, y: -0.05, z }); g.cyl(0.039, 0.039, 0.02, 12, 0x2a2730, { x, y: 0.42, z });
    }
    for (let k = 0; k < 6; k++) g.box(0.004, 0.012, 0.004, 0x2a2730, { x: Math.cos(k) * 0.081, y: 0.8 + k * 0.01, z: Math.sin(k) * 0.081 });
    for (let k = 0; k < 4; k++) g.box(0.01, 0.14, 0.09, 0x3d3a44, { rx: 0, ry: k * Math.PI / 2, x: Math.sin(k * Math.PI / 2) * 0.1, z: Math.cos(k * Math.PI / 2) * 0.1 });
  }
  return { body: g.build(), win: win.empty ? null : win.build(), camion };
}

// Les aides de modelage et d'animation, pour les modèles d'époque écrits ailleurs (Empire.js)
export { M as nouveauModele, rot, geoDe, passant, trajet, tour6, monte, balance, helice, A as animer };
// (le vocabulaire des modèles modernes, prêté aux installations des jeux : InstallationsEnergie.js, InstallationsEau.js)
export { roofProps, gratte, tour, plot, windows, house, immeuble, lamp, crate, barrels, car, treeS, hedge, railing, ladder, fenceHex, parking, bench, planter, floodlight, hazard, cabinet, bikes, auto, camion, gyro, ventilo, METAL, DARKM, WOOD };

// ─────────────────────────────────────────────────────────────
//  Le bord de mer : l'eau dans les rues d'un quartier inondé (des barques entre les maisons), le mur de quai et les vannes d'un quartier surélevé, la digue et ses rochers, et l'été
//  les parasols, les baigneurs, les pédalos et la régate au large ; les bateaux de pêche et leurs bancs. set({ inondes, sureleves, digues, plages, regates }) : des indices de cases ;
//  peche : [[le port, le nombre de bateaux, les poissons de 0 à 1]…] (regates : le port ou
//  la plage d'où l'on part, la course se place sur la mer libre la plus proche).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { makeRng } from './noise.js';

const PI3 = Math.PI / 3, AP = Math.sqrt(3) / 2, EAU = 0.054, VIVES = [0xe8483c, 0xf6c445, 0x3f8fd8, 0xf4f1ea, 0x3fae7a, 0xf08a3c, 0x9a6bd0], BATEAUX = 8, BAIN = 9;
const mer = (v) => !v || v.h < 0, O = new THREE.Object3D(), COUL = new THREE.Color();
const PIERRE = 0xcfc4ae, CLAIR = 0xe9e0cc, FER = 0x4a5a68;
const mur = () => geoDe(g => { // un côté de mur, le long de z, la mer vers +x : deux pans, une vanne entre deux piliers
  for (const s of [-1, 1]) { g.box(0.045, 0.27, 0.37, PIERRE, { y: -0.17, z: s * 0.29 }); g.box(0.06, 0.012, 0.385, CLAIR, { y: 0.1, z: s * 0.29 }); g.box(0.075, 0.05, 0.37, 0xb8ac96, { x: 0.012, y: -0.17, z: s * 0.29 }); g.box(0.06, 0.29, 0.034, CLAIR, { y: -0.17, z: s * 0.09 }); for (let k = 0; k < 5; k++) g.box(0.004, 0.026, 0.004, FER, { x: 0.016, y: 0.11, z: s * (0.13 + k * 0.085) }); g.box(0.003, 0.003, 0.35, FER, { x: 0.016, y: 0.135, z: s * 0.3 }); for (let k = 0; k < 3; k++) g.box(0.052, 0.2, 0.012, 0xbfb39c, { y: -0.1, z: s * (0.17 + k * 0.12) }); }
  g.box(0.018, 0.2, 0.15, 0x3f7f98, { y: -0.12 }); g.box(0.022, 0.008, 0.15, 0xf2c23a, { y: 0.074 }); g.box(0.03, 0.014, 0.2, FER, { y: 0.118 });
});
const digue = () => geoDe(g => { // un côté de digue, comme le mur : un talus de rochers dans l'eau, un chemin dessus
  const r = makeRng('digue'); g.box(0.1, 0.2, 1.04, 0xa9a294, { y: -0.17 }); g.box(0.075, 0.012, 1.04, 0xd8c9a4, { y: 0.03 }); g.box(0.014, 0.03, 1.04, 0xbfb8a8, { x: 0.045, y: 0.03 });
  for (let k = 0; k < 34; k++) { const h = r(); g.ball(0.03 + r() * 0.022, [0x8f887c, 0xa39b8d, 0x7c766c][k % 3], { x: 0.07 + (1 - h) * 0.09, y: -0.1 + h * 0.11, z: ((k + r()) / 34 - 0.5) * 1.02 }, 0); }
});
const barque = () => geoDe(g => { g.box(0.022, 0.01, 0.062, 0xb8503c); g.box(0.016, 0.003, 0.052, 0xe0c090, { y: 0.0085 }); g.box(0.02, 0.003, 0.007, 0x7a4a34, { y: 0.0105 }); g.ball(0.006, 0xf0c8a0, { y: 0.026, z: -0.008 }); g.box(0.009, 0.014, 0.007, 0xf2c23a, { y: 0.01, z: -0.008 }); });
const toile = () => geoDe(g => { g.cone(0.052, 0.022, 8, 0xffffff, { y: 0.07 }); g.box(0.022, 0.002, 0.05, 0xffffff, { x: 0.06, y: 0.001 }); }), pied = () => geoDe(g => { g.box(0.004, 0.075, 0.004, 0xf4f1ea); g.box(0.012, 0.005, 0.03, 0xf0c8a0, { x: 0.06, y: 0.004 }); g.ball(0.0062, 0xe8b88c, { x: 0.06, y: 0.008, z: 0.021 }); });
const nageur = () => geoDe(g => { g.ball(0.0085, 0xf0c8a0, { y: 0.004 }); g.ball(0.0088, 0xd8433a, { y: 0.0075 }, 0); });
const coque = () => geoDe(g => { g.box(0.05, 0.022, 0.17, 0xf8f6f0, { y: 0.004 }); g.cone(0.029, 0.07, 4, 0xf8f6f0, { y: 0.015, z: 0.115, rx: Math.PI / 2, ry: 0 }); g.box(0.038, 0.004, 0.15, 0xc89a64, { y: 0.026 }); g.box(0.005, 0.3, 0.005, 0x8a8f99, { y: 0.026, z: 0.02 }); for (const z of [-0.05, -0.02]) g.ball(0.009, 0xf0c8a0, { x: 0.012, y: 0.045, z }); });
const voile = () => { const g = new THREE.BufferGeometry(), P = [[0, 0.05, 0.016], [0, 0.05, -0.1], [0, 0.32, 0.016], [0, 0.045, 0.028], [0, 0.27, 0.024], [0.012, 0.045, 0.13]]; g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [0.8, 0.6, 0]), 3)); g.setIndex([0, 1, 2, 3, 4, 5]); return g; };
const chalutier = () => geoDe(g => { // la proue vers +z : une coque blanche à liseré, la cabine, le portique et son filet
  g.box(0.062, 0.03, 0.15, 0xf4f1ea, { y: 0.002 }); g.box(0.0436, 0.034, 0.0436, 0xf4f1ea, { y: 0.002, z: 0.075, ry: Math.PI / 4 }); g.box(0.045, 0.007, 0.045, 0xc8503c, { y: 0.004, z: 0.075, ry: Math.PI / 4 }); g.box(0.064, 0.007, 0.152, 0xc8503c, { y: 0.004 }); g.box(0.052, 0.004, 0.14, 0xc89a64, { y: 0.032 }); g.box(0.036, 0.036, 0.04, 0xffffff, { y: 0.034, z: 0.035 }); g.box(0.037, 0.012, 0.041, 0x2f4f6a, { y: 0.05, z: 0.036 }); g.box(0.042, 0.005, 0.048, 0xc8503c, { y: 0.07, z: 0.035 });
  g.box(0.004, 0.09, 0.004, 0x5a5f6a, { y: 0.034, z: 0.008 }); for (const s of [-1, 1]) { g.box(0.004, 0.07, 0.004, 0x5a5f6a, { x: s * 0.024, y: 0.034, z: -0.062 }); g.box(0.003, 0.003, 0.07, 0x5a5f6a, { x: s * 0.014, y: 0.108, z: -0.028 }); } g.box(0.052, 0.004, 0.004, 0x5a5f6a, { y: 0.102, z: -0.062 }); g.box(0.04, 0.05, 0.004, 0x3f8a7a, { y: 0.05, z: -0.064 }); g.ball(0.007, 0xf0c8a0, { x: 0.012, y: 0.056, z: -0.03 }); g.box(0.01, 0.018, 0.008, 0xf2c23a, { x: 0.012, y: 0.034, z: -0.03 }); g.box(0.018, 0.012, 0.018, 0x3f8fd8, { x: -0.014, y: 0.035, z: -0.04 });
  for (let k = 1; k < 7; k++) { const a = (k / 7 - 0.5) * 2.2; g.ball(0.006, k % 2 ? 0xf08a3c : 0xf6e2a0, { x: Math.sin(a) * 0.1, y: 0.004, z: -0.1 - Math.cos(a) * 0.12 }, 0); } // les flotteurs du chalut
});
const ailes = () => geoDe(g => { g.ball(0.007, 0xffffff, { y: 0 }); for (const s of [-1, 1]) g.box(0.034, 0.003, 0.011, 0xf4f6f8, { x: s * 0.018, y: 0.002, rz: s * 0.35 }); }), dos = () => geoDe(g => { g.ball(0.011, 0xb8d4e0, { y: 0 }, 0); g.cone(0.007, 0.016, 4, 0x8fb4c8, { z: -0.014, rx: -Math.PI / 2 }); });
const bouee = () => geoDe(g => { g.cone(0.05, 0.12, 10, 0xff7a2a); g.cyl(0.052, 0.045, 0.02, 10, 0xff7a2a, { y: -0.012 }); g.box(0.003, 0.05, 0.003, 0x4a4a52, { y: 0.11 }); });

export class Littoral {
  constructor(engine) {
    this.e = engine; this.group = new THREE.Group(); this.group.name = 'littoral'; engine.scene.add(this.group); this.geos = {}; this.vu = '';
    this.matEau = new THREE.MeshStandardMaterial({ color: 0x62b4bc, roughness: 0.2, metalness: 0, transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide }); // (l'eau trouble des rues ; l'alpha des sommets : pas de bord net au milieu des terres)
    this.matVoile = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  }
  lots(nom, faire, n, mat = this.mat) { const m = new THREE.InstancedMesh(this.geos[nom] ||= faire(), mat, n); m.frustumCulled = false; m.castShadow = nom !== 'nageur'; this.group.add(m); return m; }
  set({ inondes = [], sureleves = [], digues = [], plages = [], regates = [], peche = [] } = {}) {
    const vu = JSON.stringify([inondes, sureleves, digues, plages, regates, peche]); if (vu === this.vu) return; this.vu = vu; const G = this.e.grid; for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); }
    this.eau = this.bain = this.flotte = this.chaluts = null; if (!G) return; const B = this.e.buildings, rng = makeRng('littoral'), C = (i) => G.cells[i]; this.mat = B.bodyMat.userData.plain || B.bodyMat;
    if (inondes.length) { this.eau = new THREE.Mesh(this.nappe(inondes.map(C), new Set(inondes)), this.matEau); this.eau.renderOrder = 3; this.group.add(this.eau); const m = this.lots('barque', barque, inondes.length * 2); inondes.forEach((i, k) => [0, 1].forEach(j => { const c = C(i), a = rng() * 6.283, r = 0.71; O.position.set(c.x + Math.cos(a) * r, c.h + EAU - 0.004, c.z + Math.sin(a) * r); O.rotation.set(0, -a + (j ? 0.2 : -0.3), 0); O.scale.setScalar(1.25); O.updateMatrix(); m.setMatrixAt(k * 2 + j, O.matrix); })); }
    O.scale.setScalar(1); for (const [nom, faire, L, d] of [['mur', mur, sureleves, 0.822], ['digue', digue, digues, 0.9]]) {
      const cotes = L.flatMap(i => C(i).n.flatMap((v, k) => (mer(v) ? [[C(i), k]] : []))); if (!cotes.length) continue; const m = this.lots(nom, faire, cotes.length);
      cotes.forEach(([c, k], i) => { const a = this.angle(c, k); O.position.set(c.x + Math.cos(a) * d, c.h, c.z + Math.sin(a) * d); O.rotation.set(0, -a, 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); });
    }
    this.ete(plages.map(C), rng); this.regate(regates.map(C), rng); this.pecher(peche.map(([c, n, s]) => [C(c), n, s]), rng); this.update(0, this.e.time || 0);
  }
  /** L'angle (de +x vers +z) du côté k de la case c. */
  angle(c, k) { const v = c.n[k]; if (v) return Math.atan2(v.z - c.z, v.x - c.x); const j = c.n.findIndex(Boolean), o = c.n[j], sens = c.n[(j + 1) % 6] ? Math.sign(Math.sin(Math.atan2(c.n[(j + 1) % 6].z - c.z, c.n[(j + 1) % 6].x - c.x) - Math.atan2(o.z - c.z, o.x - c.x))) : 1; return Math.atan2(o.z - c.z, o.x - c.x) + sens * (k - j) * PI3; }
  /** L'eau des quartiers inondés : pleine au milieu et du côté de la mer, où elle redescend jusqu'aux vagues ; elle s'efface vers les terres sèches. */
  nappe(cases, inonde) {
    const P = [], A = []; const tri = (...V) => { for (const [x, y, z, a] of V) { P.push(x, y, z); A.push(1, 1, 1, a); } }, quad = (a, b, c, d) => { tri(a, c, b); tri(b, c, d); };
    for (const c of cases) {
      const S = c.n.map((v, k) => ({ a: this.angle(c, k), mer: mer(v), plein: mer(v) || inonde.has(v.i) })).sort((x, y) => x.a - y.a), y = c.h + EAU, pt = (a, d, h, al) => [c.x + Math.cos(a) * d, h, c.z + Math.sin(a) * d, al];
      S.forEach((s, i) => {
        const av = S[(i + 5) % 6], ap = S[(i + 1) % 6], D = 0.6, coin = (sg, d, h, al) => pt(s.a + sg * PI3 / 2, d / Math.cos(PI3 / 2), h, al), g = s.plein && av.plein ? 0.8 : 0, d = s.plein && ap.plein ? 0.8 : 0, m = s.plein ? 0.8 : 0;
        const i0 = coin(-1, D, y, 0.8), im = pt(s.a, D, y, 0.8), i1 = coin(1, D, y, 0.8), b0 = coin(-1, AP, y, g), bm = pt(s.a, AP, y, m), b1 = coin(1, AP, y, d); tri(pt(0, 0, y, 0.8), im, i0); tri(pt(0, 0, y, 0.8), i1, im); quad(i0, im, b0, bm); quad(im, i1, bm, b1);
        if (s.mer) { const e0 = coin(-1, AP + 0.2, 0.012, 0), em = pt(s.a, AP + 0.26, 0.012, 0.1), e1 = coin(1, AP + 0.2, 0.012, 0); quad(b0, bm, e0, em); quad(bm, b1, em, e1); }
      });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g;
  }
  /** L'été : des parasols au bord de l'eau (là où rien n'est bâti), des baigneurs et des pédalos devant. */
  ete(cases, rng) {
    const L = cases.flatMap(c => c.n.flatMap((v, k) => (v && v.h < 0 ? [{ c, a: this.angle(c, k), libre: !c.building && !c.road }] : []))); if (!L.length) return; const secs = L.filter(x => x.libre);
    if (secs.length) { const t = this.lots('toile', toile, secs.length * 7), p = this.lots('pied', pied, secs.length * 7); let i = 0; for (const { c, a } of secs) for (let k = 0; k < 7; k++, i++) { const u = (k - 3) * 0.125 + (rng() - 0.5) * 0.05, d = 0.5 + (k % 2) * 0.13 + rng() * 0.03; O.position.set(c.x + Math.cos(a) * d - Math.sin(a) * u, c.h + 0.006, c.z + Math.sin(a) * d + Math.cos(a) * u); O.rotation.set(0, -a + (rng() - 0.5) * 0.6, 0); O.scale.setScalar(1); O.updateMatrix(); t.setMatrixAt(i, O.matrix); p.setMatrixAt(i, O.matrix); t.setColorAt(i, COUL.setHex(VIVES[Math.floor(rng() * VIVES.length)])); } }
    this.bain = { m: this.lots('nageur', nageur, L.length * BAIN), P: L.flatMap(({ c, a }) => Array.from({ length: BAIN }, () => { const u = (rng() - 0.5) * 0.8, d = 1.12 + rng() * 0.42; return [c.x + Math.cos(a) * d - Math.sin(a) * u, c.z + Math.sin(a) * d + Math.cos(a) * u, rng() * 6.283]; })) };
  }
  /** La régate : la mer libre la plus proche (deux cases d'eau tout autour), trois bouées, et les voiliers qui en font le tour, gîtant sous le vent. */
  regate(departs, rng) {
    const G = this.e.grid, L = []; for (const c0 of departs) { const vus = new Set([c0]), file = [c0]; for (let k = 0; k < file.length && k < 900; k++) { const c = file[k]; if (c.h < 0 && G.within(c, 2).length === 19 && G.within(c, 2).every(v => v.h < 0 && !v.road && !v.building)) { if (!L.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 5)) L.push(c); break; } for (const v of c.n) if (v && !vus.has(v) && (v.h < 0 || k < 7)) { vus.add(v); file.push(v); } } }
    if (!L.length) return; const b = this.lots('bouee', bouee, L.length * 3), n = L.length * BATEAUX, coq = this.lots('coque', coque, n), voi = this.lots('voile', voile, n, this.matVoile);
    this.flotte = { L, coq, voi, b, P: Array.from({ length: n }, (_, i) => { voi.setColorAt(i, COUL.setHex(VIVES[i % BATEAUX % VIVES.length])); return { a: (i % BATEAUX) * 0.42 + rng() * 0.2, r: 1.75 + (rng() - 0.5) * 0.45, v: 0.085 + rng() * 0.012 }; }) };
  }
  /** La pêche : trois bateaux au plus par case de mer libre, au large du port, qui tournent autour d'un banc ; les poissons y sautent et les mouettes suivent, tant qu'il en reste. */
  pecher(ports, rng) {
    const G = this.e.grid, B = [], F = [], M = [];
    for (const [c0, n, stock] of ports) {
      const L = [], N = Math.ceil(n / 3), R = this.flotte?.L || [], d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), mer = G.within(c0, 20).filter(c => c.h < 0 && d(c, c0) > 3.4).sort((a, b) => d(a, c0) - d(b, c0)); // (la plus proche, même si le port donne sur une anse fermée)
      for (const plat of [true, false]) for (const c of mer) { // (d'abord là où le fond est plat ; jamais dans la régate)
        if (L.length >= N) break; if (R.some(o => d(o, c) < 3.6) || L.some(o => d(o, c) < 2.4)) continue; const V = G.within(c, 1); if (V.length === 7 && V.every(v => v.h < 0 && !v.road && !v.building && (!plat || v.h === c.h))) L.push(c);
      }
      if (!L.length) continue; for (let i = 0; i < n; i++) { const c = L[i % L.length]; B.push({ c, a: ((i / L.length) | 0) * 2.09 + rng(), r: 0.7 + rng() * 0.25, v: 0.05 + rng() * 0.02 }); }
      for (const c of L) { const f = Math.round(stock * 10), o = Math.round(stock * 5); for (let k = 0; k < f; k++) F.push({ x: c.x + (rng() - 0.5) * 0.7, z: c.z + (rng() - 0.5) * 0.7, p: rng() * 6.28, v: 1.1 + rng() * 0.7 }); for (let k = 0; k < o; k++) M.push({ c, a: rng() * 6.28, r: 0.35 + rng() * 0.5, h: 0.3 + rng() * 0.25, v: 0.45 + rng() * 0.25 }); }
    }
    if (B.length) this.chaluts = { B, F, M, b: this.lots('chalutier', chalutier, B.length), f: F.length ? this.lots('dos', dos, F.length) : null, m: M.length ? this.lots('ailes', ailes, M.length) : null };
  }
  naviguer(t) {
    const { B, F, M, b, f, m } = this.chaluts; O.rotation.order = 'YXZ'; O.scale.setScalar(1.15);
    B.forEach((p, i) => { const a = p.a + t * p.v; O.position.set(p.c.x + Math.cos(a) * p.r, 0.002 + Math.sin(t * 1.5 + i) * 0.005, p.c.z + Math.sin(a) * p.r); O.rotation.set(Math.sin(t * 1.1 + i) * 0.03, -a, Math.sin(t * 0.9 + i * 2) * 0.05); O.updateMatrix(); b.setMatrixAt(i, O.matrix); }); b.instanceMatrix.needsUpdate = true; O.scale.setScalar(1);
    if (f) { F.forEach((p, i) => { const s = (t * p.v + p.p) % 6.28, h = s < 1 ? Math.sin(s * Math.PI) * 0.09 : -0.05; O.position.set(p.x + Math.cos(p.p) * s * 0.1, h, p.z + Math.sin(p.p) * s * 0.1); O.rotation.set((s - 0.5) * 2, Math.PI / 2 - p.p, 0); O.updateMatrix(); f.setMatrixAt(i, O.matrix); }); f.instanceMatrix.needsUpdate = true; } // (un saut, puis il replonge)
    if (m) { M.forEach((p, i) => { const a = p.a + t * p.v; O.position.set(p.c.x + Math.cos(a) * p.r, p.h + Math.sin(t * 0.7 + i) * 0.05, p.c.z + Math.sin(a) * p.r); O.rotation.set(0, -a, 0.35); O.scale.set(1, 1 + Math.sin(t * 7 + i) * 0.8, 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; O.scale.setScalar(1); }
    O.rotation.order = 'XYZ';
  }
  update(dt, t) {
    if (!(this.group.visible = !this.e.rig || this.e.rig.dist < 110)) return; if (this.eau) this.eau.position.y = Math.sin(t * 0.9) * 0.0025; const { bain, flotte: F } = this;
    if (bain) { O.scale.setScalar(1); bain.P.forEach(([x, z, ph], i) => { O.position.set(x + Math.cos(t * 0.25 + ph) * 0.05, 0.004 + Math.sin(t * 2.2 + ph) * 0.004, z + Math.sin(t * 0.31 + ph) * 0.05); O.rotation.set(0, ph + t * 0.2, 0); O.updateMatrix(); bain.m.setMatrixAt(i, O.matrix); }); bain.m.instanceMatrix.needsUpdate = true; }
    if (this.chaluts) this.naviguer(t); if (!F) return; O.scale.setScalar(1.25);
    F.L.forEach((c, k) => { for (let j = 0; j < 3; j++) { const a = j * 2.094 + 0.5; O.position.set(c.x + Math.cos(a) * 1.3, Math.sin(t * 1.4 + j) * 0.01, c.z + Math.sin(a) * 1.3); O.rotation.set(Math.sin(t * 1.1 + j) * 0.12, 0, 0); O.updateMatrix(); F.b.setMatrixAt(k * 3 + j, O.matrix); } });
    F.P.forEach((p, i) => { const c = F.L[(i / BATEAUX) | 0], a = p.a + t * p.v, r = p.r + Math.sin(a * 3) * 0.12; O.position.set(c.x + Math.cos(a) * r, 0.004 + Math.sin(t * 1.6 + i) * 0.006, c.z + Math.sin(a) * r); O.rotation.set(0, -a, 0.16 + Math.sin(t * 1.2 + i) * 0.05, 'YXZ'); O.updateMatrix(); F.coq.setMatrixAt(i, O.matrix); F.voi.setMatrixAt(i, O.matrix); }); O.rotation.order = 'XYZ';
    F.b.instanceMatrix.needsUpdate = F.coq.instanceMatrix.needsUpdate = F.voi.instanceMatrix.needsUpdate = true;
  }
}

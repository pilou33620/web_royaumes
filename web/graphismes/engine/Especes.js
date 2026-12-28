// ─────────────────────────────────────────────────────────────
//  Les animaux revenus sur une île (à ne pas confondre avec la faune des forêts d'Ambient.js) : loutres, cigognes et leur nid, dauphins, aigle, lynx.
//  set([{ espece, c (la case) }]) ; un appel de dessin par espèce présente, animés de près seulement. Plus grands que nature : on doit les reconnaître de la vue de jeu.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';

const PATTES = (g, c, h, w, d, e = 0.006) => { for (const x of [-w, w]) for (const z of [-d, d]) g.box(e, h, e, c, { x, z }); };
const OISEAU = (g, { corps, tete, bec, bout, L, pattes }) => { // (il plane, ailes tendues, face à +z)
  g.ball(1, corps, { sx: 0.014, sy: 0.013, sz: 0.036 }, 1); g.ball(0.011, tete, { y: 0.004, z: 0.042 }, 1); g.cone(0.0045, 0.028, 5, bec, { y: 0.003, z: 0.05, rx: Math.PI / 2 }); g.box(0.022, 0.003, 0.026, tete, { z: -0.044 });
  for (const s of [-1, 1]) { const A = (l, r0, r1, c, x, y, z, rz) => g.add(new THREE.CylinderGeometry(r1, r0, l, 7).translate(0, l / 2, 0), c, { x, y, z, rz: -s * rz, sx: 0.16 }); A(L, 0.024, 0.02, corps, 0, 0.004, 0.004, 1.42); A(L * 0.75, 0.02, 0.006, bout, s * L * 0.98, 0.004 + L * 0.15, 0.002, 1.3); } if (pattes) g.box(0.006, 0.003, 0.05, pattes, { y: -0.006, z: -0.06 });
};
const BETES = {
  loutre: { n: 3, s: 1.7, g: g => { g.ball(1, 0x6b4a30, { y: 0.004, sx: 0.012, sy: 0.009, sz: 0.032 }, 1); g.ball(0.0105, 0x7a5638, { y: 0.011, z: 0.032 }, 1); g.ball(0.005, 0xd9c0a0, { y: 0.008, z: 0.041 }, 0); g.ball(1, 0x5a3d27, { y: 0.003, z: -0.042, sx: 0.005, sy: 0.004, sz: 0.02 }, 0); for (const x of [-0.006, 0.006]) g.ball(0.003, 0x4a3220, { x, y: 0.02, z: 0.029 }, 0); } },
  cigogne: { n: 2, s: 2, g: g => OISEAU(g, { corps: 0xd9d6ce, tete: 0xe2dfd8, bec: 0xe0512e, bout: 0x23232b, L: 0.05, pattes: 0xe0512e }) },
  dauphin: { n: 3, s: 2.6, g: g => { g.ball(1, 0x5f7f9c, { sx: 0.013, sy: 0.015, sz: 0.045 }, 1); g.ball(1, 0xd6e2ea, { y: -0.005, z: 0.004, sx: 0.011, sy: 0.011, sz: 0.038 }, 1); g.box(0.007, 0.006, 0.02, 0x5f7f9c, { y: -0.004, z: 0.052 }); g.cone(0.009, 0.024, 4, 0x4d6b86, { y: 0.01, z: -0.006, rx: -0.5 }); g.box(0.04, 0.003, 0.014, 0x4d6b86, { y: 0.001, z: -0.05 }); } },
  aigle: { n: 1, s: 2.3, g: g => OISEAU(g, { corps: 0x5a3d26, tete: 0xf4f0e6, bec: 0xf0b02e, bout: 0x3a2718, L: 0.058 }) },
  lynx: { n: 2, s: 2.2, g: g => { PATTES(g, 0xb98a5a, 0.026, 0.008, 0.018); g.ball(1, 0xc99a66, { y: 0.034, sx: 0.013, sy: 0.013, sz: 0.032 }, 1); for (const [x, z] of [[-0.008, 0.01], [0.007, 0], [-0.005, -0.012], [0.008, -0.018]]) g.ball(0.004, 0x5a3d26, { x, y: 0.043, z }, 0); g.ball(0.0125, 0xd2a472, { y: 0.047, z: 0.034 }, 1); g.ball(0.006, 0xf6efe2, { y: 0.042, z: 0.044 }, 0); for (const x of [-0.0075, 0.0075]) { g.cone(0.004, 0.013, 4, 0xc99a66, { x, y: 0.055, z: 0.032 }); g.box(0.0015, 0.007, 0.0015, 0x23232b, { x, y: 0.067, z: 0.032 }); } g.box(0.007, 0.007, 0.012, 0x3a2718, { y: 0.036, z: -0.034 }); } },
};
const nid = () => geoDe(g => { g.box(0.012, 0.36, 0.012, 0x7a5a3a); g.cyl(0.06, 0.045, 0.022, 9, 0x8a6a44, { y: 0.36 }); g.cyl(0.046, 0.046, 0.004, 9, 0x5a4228, { y: 0.379 }); g.box(0.005, 0.05, 0.005, 0xe0512e, { x: 0.008, y: 0.38 }); g.ball(1, 0xd9d6ce, { x: 0.008, y: 0.442, sx: 0.019, sy: 0.017, sz: 0.034 }, 1); g.box(0.022, 0.01, 0.03, 0x23232b, { x: 0.008, y: 0.436, z: -0.024 }); g.box(0.008, 0.045, 0.008, 0xd9d6ce, { x: 0.008, y: 0.445, z: 0.026 }); g.ball(0.011, 0xe2dfd8, { x: 0.008, y: 0.494, z: 0.03 }, 1); g.cone(0.004, 0.034, 5, 0xe0512e, { x: 0.008, y: 0.492, z: 0.036, rx: Math.PI / 2 }); }); // (le mât, le nid, et l'oiseau qui y veille)
const O = new THREE.Object3D(); O.rotation.order = 'YXZ';
/** Où est la bête i de cette espèce à l'instant t : pose O. l : { x, z, y (sol ou eau), ph }. */
const ALLER = {
  loutre(l, i, t) {
    const L = l.lit; if (L) { // (elle remonte et redescend le courant, tout près d'une rive ou de l'autre)
      const w = t * 0.045 + l.ph + i * 0.13, u = (0.5 - 0.5 * Math.cos(w * 2)) * (L.length - 1.001), k = u | 0, f = u - k, A = L[k], B = L[k + 1], sens = Math.sin(w * 2) >= 0 ? 1 : -1, o = A[3] * (0.3 * (i - 1) + 0.12 * Math.sin(t * 0.8 + i * 2));
      O.position.set(A[0] + (B[0] - A[0]) * f + A[4] * o, A[2] + (B[2] - A[2]) * f + 0.004 + Math.sin(t * 2 + i) * 0.004, A[1] + (B[1] - A[1]) * f + A[5] * o); O.rotation.set(Math.sin(t * 1.3 + i * 2) * 0.1, Math.atan2((B[0] - A[0]) * sens, (B[1] - A[1]) * sens) + Math.sin(t * 0.8 + i * 2) * 0.2, 0); return;
    }
    const a = t * 0.5 + l.ph + i * 2.1, r = 0.1; O.position.set(l.x + Math.cos(a) * r, l.y + 0.004 + Math.sin(t * 2 + i) * 0.004, l.z + Math.sin(a) * r); O.rotation.set(Math.sin(t * 1.3 + i * 2) * 0.12, -a, 0); },
  cigogne(l, i, t) { const a = t * 0.4 + l.ph + i * 3.3, r = 0.75 + i * 0.35; O.position.set(l.x + Math.cos(a) * r, l.y + 1 + i * 0.25 + Math.sin(t * 0.7 + i) * 0.08, l.z + Math.sin(a) * r); O.rotation.set(0, -a, -0.3); },
  dauphin(l, i, t) { const a = t * 0.3 + l.ph + i * 0.5, r = 0.55, w = t * 1.7 - i * 0.9, h = Math.sin(w); O.position.set(l.x + Math.cos(a) * r, l.y - 0.05 + h * 0.2, l.z + Math.sin(a) * r); O.rotation.set(-Math.cos(w) * 0.8, -a, 0); }, // (il bondit, puis replonge sous l'eau)
  aigle(l, i, t) { const a = t * 0.28 + l.ph; O.position.set(l.x + Math.cos(a) * 1.3, l.y + 1.7 + Math.sin(t * 0.4) * 0.15, l.z + Math.sin(a) * 1.3); O.rotation.set(0, -a, -0.35); },
  lynx(l, i, t) { const w = t * 0.1 * (i ? -1 : 1) + l.ph + i * 2, a = w + 0.35 * Math.sin(w * 6), r = 0.86; O.position.set(l.x + Math.cos(a) * r, l.y + 0.02 + Math.abs(Math.sin(t * 5 + i)) * 0.004, l.z + Math.sin(a) * r); O.rotation.set(0, i ? -a + Math.PI : -a, 0); }, // (il longe la réserve, avec des haltes)
};

export class Especes {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'especes'; engine.scene.add(this.group); this.vues = []; this.geos = {}; }
  set(liste) {
    for (const o of [...this.group.children]) { this.group.remove(o); o.dispose(); } this.vues = []; const G = this.e.grid, B = this.e.buildings; if (!G || !liste.length) return; const mat = B.bodyMat.userData.plain || B.bodyMat;
    for (const [id, E] of Object.entries(BETES)) {
      const L = liste.filter(x => x.espece === id).map(x => { const c = G.cells[x.c], lits = this.e.rivers?.lits, eau = id === 'loutre' ? c.n.find(v => v && lits?.get(v.i)?.length > 1) || c.n.find(v => v?.h < 0) || c : c; return { x: eau.x, z: eau.z, y: Math.max(0, eau.h) + 0.03, ph: (x.c * 0.7) % 6.28, lit: id === 'loutre' && lits?.get(eau.i)?.length > 1 ? lits.get(eau.i) : null }; }); if (!L.length) continue; // (la loutre : dans l'eau, à côté de sa réserve)
      const m = new THREE.InstancedMesh(this.geos[id] ||= geoDe(E.g), mat, L.length * E.n); m.frustumCulled = false; m.castShadow = true; this.group.add(m); this.vues.push({ id, E, L, m });
      if (id === 'cigogne') { const n = new THREE.InstancedMesh(this.geos.nid ||= nid(), mat, L.length); n.castShadow = true; L.forEach((l, i) => { O.position.set(l.x + 0.72, l.y - 0.02, l.z + 0.3); O.rotation.set(0, 0.6, 0); O.scale.setScalar(1.35); O.updateMatrix(); n.setMatrixAt(i, O.matrix); }); this.group.add(n); }
    }
    this.poser(this.e.time || 0);
  }
  poser(t) { for (const { id, E, L, m } of this.vues) { L.forEach((l, k) => { for (let i = 0; i < E.n; i++) { ALLER[id](l, i, t); O.scale.setScalar(E.s); O.updateMatrix(); m.setMatrixAt(k * E.n + i, O.matrix); } }); m.instanceMatrix.needsUpdate = true; } }
  update(dt, t) { if (this.vues.length && (this.group.visible = this.e.rig.dist < 90)) this.poser(t); }
}

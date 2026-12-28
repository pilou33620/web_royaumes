// ─────────────────────────────────────────────────────────────
//  Les quartiers ouverts la nuit : guirlandes, enseignes au néon et tables autour de la place centrale du quartier ; la nuit venue, tout s'allume et des passants
//  flânent. set([indices de cases]) ; un décor et ses lumières par taille de place, un appel de dessin pour tous les passants, les lumières et les passants seulement la nuit.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';
import { geoDe } from './models.js';
import { makeRng } from './noise.js';

const NEONS = [0xff4fa8, 0x4fd8ff, 0xffd24a, 0x9a6bff, 0xff7a3a, 0x6bff9a], VETUS = [0xd8433a, 0x3a6fd8, 0xf2c94c, 0x8a4fb0, 0xf2f0ea, 0x3fa86b], Y = 0.028, PAR = 14, PI3 = Math.PI / 3, MAT = 0x8d93a1;
/** f(k, sur, ry) pour chaque côté d'un tour à l'apothème D ; sur(u, o) → [x, z] : u le long du côté (−1 à 1), o vers le dehors. */
export const cotes = (D, f) => { const L = D * Math.tan(Math.PI / 6); for (let k = 0; k < 6; k++) { const a = k * PI3, c = Math.cos(a), s = Math.sin(a); f(k, (u, o = 0) => [c * (D + o) - s * u * L, s * (D + o) + c * u * L], -a + Math.PI / 2, L); } };
const PENTE = 0.05, corde = (u, n) => { const v = ((u + 1) / 2 * n) % 1; return 0.165 - PENTE * 4 * v * (1 - v); }; // (n portées par côté : elle pend entre deux mâts)
const portees = (D) => (D > 0.35 ? 3 : 1), ENSEIGNE = 0.5;
const decor = (D) => geoDe(g => cotes(D, (k, sur, ry, L) => {
  for (let i = 0; i < portees(D); i++) { const [x, z] = sur(-1 + 2 * i / portees(D)); g.box(0.005, 0.168, 0.005, MAT, { x, z, y: Y }); }
  if (k % 2) { const [x, z] = sur(ENSEIGNE); g.box(0.005, 0.08, 0.005, MAT, { x, z, y: Y }); g.box(0.075, 0.052, 0.008, 0x2b2f3a, { x, z, y: Y + 0.075, ry }); } // l'enseigne, son dos sombre
  else for (const du of [-0.028, 0.028]) { const [x, z] = sur(du / L, D > 0.35 ? 0.03 : -0.03); g.cyl(0.013, 0.013, 0.003, 7, 0xf2f0ea, { x, z, y: Y + 0.018 }); g.box(0.003, 0.05, 0.003, MAT, { x, z, y: Y }); g.cone(0.024, 0.012, 7, NEONS[(k + (du > 0)) % 6], { x, z, y: Y + 0.05 }); } // deux tables et leur parasol
}));
const lumieres = (D) => geoDe(g => cotes(D, (k, sur, ry, L) => {
  const n = Math.round(L * 2 / 0.036); for (let i = 0; i < n; i++) { const u = -1 + 2 * i / n, [x, z] = sur(u); g.ball(0.0065, i % 3 ? 0xffd890 : NEONS[(i + k) % 6], { x, z, y: Y + corde(u, portees(D)) }, 0); }
  if (!(k % 2)) return; const c = NEONS[k], B = (w, h, y, dx = 0, col = c) => { const [x, z] = sur(ENSEIGNE + dx / L); g.box(w, h, 0.013, col, { x, z, y: Y + 0.075 + y, ry }); };
  B(0.079, 0.004, 0.05); B(0.079, 0.004, -0.002); B(0.004, 0.056, -0.002, -0.0375); B(0.004, 0.056, -0.002, 0.0375); // le cadre au néon, puis un verre ou un air de musique
  if (k === 1) { B(0.022, 0.004, 0.036, 0, NEONS[2]); B(0.014, 0.004, 0.028, 0, NEONS[2]); B(0.004, 0.018, 0.012, 0, NEONS[2]); B(0.018, 0.004, 0.01, 0, NEONS[2]); } else for (const [dx, h] of [[-0.018, 0.012], [-0.006, 0.026], [0.006, 0.018], [0.018, 0.03]]) B(0.006, h, 0.01, dx, NEONS[(k + 2) % 6]);
}));
const passant = () => geoDe(g => { g.box(0.013, 0.03, 0.01, 0xffffff, {}); g.ball(0.008, 0xf6d8b8, { y: 0.038 }); });

export class Nocturne {
  constructor(engine) {
    this.e = engine; this.group = new THREE.Group(); this.group.name = 'nocturne'; engine.scene.add(this.group); this.cases = []; this.geos = {};
    this.lueur = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); this.foule = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2a1c });
  }
  /** L'apothème du tour : au bord de la rue qui fait le tour de la place, dedans si la place est petite, dehors autour d'un grand bâtiment ; sans cette rue, la place du milieu. */
  tour(c) { const r = c.building && this.e.modeles?.ronde?.(c.building); return Math.round((!r ? 0.2 : r < 0.4 ? r - 0.055 : r + 0.06) * 100) / 100; }
  set(cases) {
    for (const o of [...this.group.children]) { this.group.remove(o); o.dispose(); } this.nuits = []; this.gens = null; const G = this.e.grid; this.cases = G ? cases.map(i => G.cells[i]) : []; this.D = this.cases.map(c => this.tour(c));
    const L = this.e.lights; if (L) { const autres = L.extra.filter(x => !x.nocturne), H = this.cases.flatMap((c, i) => [0, 1, 2, 3, 4, 5].map(k => ({ x: c.x + Math.cos(k * PI3) * this.D[i], y: c.h + 0.05, z: c.z + Math.sin(k * PI3) * this.D[i], r: 0.32, c: new THREE.Color(NEONS[k]), k: 0.7, nocturne: true }))); if (H.length || autres.length !== L.extra.length) L.setExtra([...autres, ...H]); }
    const n = this.cases.length; if (!n) return; const B = this.e.buildings, mat = B.bodyMat.userData.plain || B.bodyMat, O = new THREE.Object3D(), coul = new THREE.Color(), rng = makeRng('nocturne');
    for (const D of new Set(this.D)) {
      const [gd, gl] = this.geos[D] ||= [decor(D), lumieres(D)], L = this.cases.filter((c, i) => this.D[i] === D), corps = new THREE.InstancedMesh(gd, mat, L.length), nuit = new THREE.InstancedMesh(gl, this.lueur, L.length); corps.castShadow = true; nuit.visible = false;
      L.forEach((c, i) => { O.position.set(c.x, c.h, c.z); O.updateMatrix(); corps.setMatrixAt(i, O.matrix); nuit.setMatrixAt(i, O.matrix); }); this.group.add(corps, nuit); this.nuits.push(nuit);
    }
    this.gens = new THREE.InstancedMesh(this.gPassant ||= passant(), this.foule, n * PAR); this.gens.frustumCulled = this.gens.visible = false; this.group.add(this.gens);
    this.pas = Array.from({ length: n * PAR }, (_, i) => { this.gens.setColorAt(i, coul.setHex(VETUS[i % 6])); return { u: rng() * 6, v: (0.03 + rng() * 0.03) / this.D[(i / PAR) | 0] * (i % 2 ? 1 : -1), o: -0.012 - (i % 4) * 0.012 }; }); // (u : sa place sur le tour, un côté par unité)
  }
  update(dt, t) {
    if (!this.gens) return; const on = U.uNight.value > 0.3; for (const x of this.nuits) x.visible = on; this.gens.visible = on && this.e.rig.dist < 45; if (!this.gens.visible) return;
    const M = this.gens.instanceMatrix.array; // (l'écriture directe des matrices évite un objet par passant)
    for (let i = 0; i < this.pas.length; i++) {
      const p = this.pas[i], q0 = (i / PAR) | 0, c = this.cases[q0], w = (((p.u + t * p.v) % 6) + 6) % 6, k = w | 0, f = w - k, a = (k - 0.5) * PI3, b = a + PI3, r = (this.D[q0] + p.o) / Math.cos(Math.PI / 6), xa = Math.cos(a) * r, za = Math.sin(a) * r, dx = Math.cos(b) * r - xa, dz = Math.sin(b) * r - za, l = Math.hypot(dx, dz) * Math.sign(p.v), s = dx / l, q = dz / l, j = i * 16;
      M[j] = q; M[j + 1] = 0; M[j + 2] = -s; M[j + 4] = 0; M[j + 5] = 1; M[j + 6] = 0; M[j + 8] = s; M[j + 9] = 0; M[j + 10] = q; M[j + 12] = c.x + xa + dx * f; M[j + 13] = c.h + Y + Math.abs(Math.sin(t * 6 + i)) * 0.002; M[j + 14] = c.z + za + dz * f; M[j + 15] = 1;
    }
    this.gens.instanceMatrix.needsUpdate = true;
  }
}

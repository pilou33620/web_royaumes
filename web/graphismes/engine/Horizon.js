// ─────────────────────────────────────────────────────────────
//  Horizon : îles et villes lointaines, au-delà de la carte, noyées dans la brume.
//  Une seule géométrie fusionnée (très léger).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo, PAL } from './models.js';
import { makeRng } from './noise.js';
import { surfaceMaterial } from './shared.js';
import { hexToWorld, DIRS } from './hex.js';

export class Horizon {
  constructor(engine) {
    this.e = engine;
    this.mat = surfaceMaterial({ snow: true });
    this.mesh = null;
  }

  build(grid, seed = 'horizon') {
    if (this.mesh) { this.e.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    const rng = makeRng(seed + ':horizon');
    const g = new Geo();
    const E = grid.extent;
    const nIsl = 11;
    for (let k = 0; k < nIsl; k++) {
      const a = (k / nIsl) * Math.PI * 2 + rng() * 0.4, R = E * (1.25 + rng() * 0.9);
      const cx = (grid.cx || 0) + Math.cos(a) * R, cz = (grid.cz || 0) + Math.sin(a) * R;
      const cold = cz - (grid.cz || 0) < -E * 0.6, city = rng() < 0.45;
      // Petite île en hexagones : un noyau et quelques anneaux irréguliers
      const cells = [[0, 0]];
      let frontier = [[0, 0]];
      const size = rng.int(6, 22);
      while (cells.length < size && frontier.length) {
        const [q, r] = frontier[Math.floor(rng() * frontier.length)];
        const [dq, dr] = DIRS[rng.int(0, 5)];
        const nq = q + dq, nr = r + dr;
        if (!cells.some(([x, y]) => x === nq && y === nr)) { cells.push([nq, nr]); frontier.push([nq, nr]); }
      }
      for (const [q, r] of cells) {
        const p = hexToWorld(q, r);
        const d = Math.hypot(q, r);
        const h = Math.max(0.15, (city ? 0.3 : 0.4) + (size > 12 ? 2.2 : 1.2) * Math.max(0, 1 - d / 3.5) * (0.5 + rng() * 0.6));
        const hq = Math.round(h / 0.28) * 0.28 + 0.14;
        const top = cold ? 0xf2f5f8 : h < 0.35 ? 0xe8d4a0 : rng() < 0.7 ? 0x8fbf4c : 0x72a843;
        g.hexp(1, hq + 2.5, cold ? 0xf6f8fb : PAL.offw, { x: cx + p.x, y: -2.5, z: cz + p.z });
        g.hexp(0.92, 0.02, top, { x: cx + p.x, y: hq, z: cz + p.z });
        if (city && d < 2.2) {
          for (let b = 0; b < 3; b++) {
            const bx = cx + p.x + (rng() - 0.5) * 1.1, bz = cz + p.z + (rng() - 0.5) * 1.1, bh = 0.4 + rng() * (d < 1 ? 2.6 : 1.0);
            g.box(0.32, bh, 0.32, rng() < 0.5 ? 0xf2f2f4 : 0xcfe0ec, { x: bx, y: hq, z: bz });
          }
        } else if (!cold && rng() < 0.7) {
          for (let t = 0; t < 3; t++) g.ball(0.22, rng() < 0.8 ? 0x6aa040 : 0xf0a35c, { x: cx + p.x + (rng() - 0.5) * 1.2, y: hq + 0.3, z: cz + p.z + (rng() - 0.5) * 1.2 });
        } else if (cold) {
          for (let t = 0; t < 2; t++) g.cone(0.16, 0.5, 6, 0x2f5a3c, { x: cx + p.x + (rng() - 0.5) * 1.1, y: hq, z: cz + p.z + (rng() - 0.5) * 1.1 });
        }
      }
      if (city && rng() < 0.6) { const p = hexToWorld(0, 0); g.cyl(0.08, 0.12, 1.2, 8, (x, y) => (Math.floor(y / 0.2) % 2 ? PAL.red : PAL.white), { x: cx + p.x + 0.6, y: 0.4, z: cz + p.z - 0.4 }); }
    }
    this.mesh = new THREE.Mesh(g.build(), this.mat);
    this.mesh.receiveShadow = false; this.mesh.castShadow = false;
    this.mesh.name = 'horizon';
    this.e.scene.add(this.mesh);
  }
}

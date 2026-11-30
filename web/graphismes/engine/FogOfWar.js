// ─────────────────────────────────────────────────────────────
//  Brouillard de guerre : les zones inexplorées sont délavées et voilées.
//  Masque en texture (lu par tous les matériaux patchés et par l'eau).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';

export class FogOfWar {
  constructor(engine) {
    this.e = engine;
    this.N = 192;
    this.on = true;
    this.explored = null;
    engine.on('buildings', (ev) => { if (ev?.added) this.reveal(ev.added.cell, 3); });
  }

  init(grid) {
    this.grid = grid;
    this.explored = new Uint8Array(grid.cells.length);
    this.E = grid.extent + 3;
    U.uFowExtent.value = this.E;
    this.cx = grid.cx || 0; this.cz = grid.cz || 0; U.uFowCenter.value.set(this.cx, this.cz);
    this.dirty = true;
  }

  reveal(cell, r = 3) {
    if (!this.grid || !cell) return;
    for (const c of this.grid.within(cell, r)) this.explored[c.i] = 1;
    this.dirty = true;
  }
  revealAll() { if (this.explored) { this.explored.fill(1); this.dirty = true; } }
  isExplored(cell) { return !this.on || !this.explored || this.explored[cell.i] === 1; }
  setOn(b) { this.on = b; U.uFowOn.value = b ? 1 : 0; }

  rebuild() {
    this.dirty = false;
    const N = this.N, E = this.E, grid = this.grid;
    const v = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const border = x < 2 || y < 2 || x > N - 3 || y > N - 3;
      const c = border ? null : grid.at(this.cx + (x + 0.5) / N * 2 * E - E, this.cz + (y + 0.5) / N * 2 * E - E);
      v[y * N + x] = c ? this.explored[c.i] : 1; // hors carte = « exploré » (pas de voile sur l'horizon)
    }
    // Lissage des bords (deux passes)
    for (let pass = 0; pass < 4; pass++) {
      const src = v.slice();
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += src[(y + dy) * N + x + dx];
        v[y * N + x] = s / 9;
      }
    }
    const data = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { const k = Math.round(v[i] * 255); data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = k; data[i * 4 + 3] = 255; }
    const old = U.uFowTex.value;
    const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    U.uFowTex.value = tex;
    if (old && old.image?.width > 1) old.dispose();
  }

  update() { if (this.dirty && this.grid) this.rebuild(); }
}

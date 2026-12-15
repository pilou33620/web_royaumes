// ─────────────────────────────────────────────────────────────
//  Bulles d'information flottantes (ex. « +10 ⚡ ») accrochées aux bâtiments.
//  Calque HTML au-dessus du canvas, projeté à chaque image.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 4 13.5h6.2L9 22l10-12.2h-6.4z"/></svg>';

export class Labels {
  constructor(engine, layer) {
    this.e = engine;
    this.layer = layer;
    this.pool = new Map();
    this.visible = true;
    this.max = 40;
    this.v = new THREE.Vector3();
  }

  _el(it) {
    let el = this.pool.get(it);
    if (!el) {
      el = document.createElement('div');
      el.className = 'tag';
      el.innerHTML = '<b></b>' + BOLT;
      this.layer.appendChild(el);
      this.pool.set(it, el);
      el._val = null;
    }
    return el;
  }

  update() {
    const B = this.e.buildings, rig = this.e.rig;
    if (!B) return;
    const alive = new Set();
    const fade = this.visible ? THREE.MathUtils.clamp((95 - rig.dist) / 30, 0, 1) : 0;
    if (fade > 0) {
      const w = this.layer.clientWidth, h = this.layer.clientHeight;
      const cand = [];
      for (const it of B.items.values()) {
        const val = B.energyOf(it);
        if (val === 0 || (val < 0 && val > -3)) continue;
        const d2 = (it.cell.x - rig.target.x) ** 2 + (it.cell.z - rig.target.z) ** 2;
        cand.push({ it, val, d2 });
      }
      cand.sort((a, b) => a.d2 - b.d2);
      for (const { it, val } of cand.slice(0, this.max)) {
        const mod = B.model(it.type, it.variant, it.liens);
        this.v.set(it.cell.x, it.cell.h + mod.height + 0.35, it.cell.z).project(this.e.camera);
        if (this.v.z > 1 || Math.abs(this.v.x) > 1.1 || Math.abs(this.v.y) > 1.1) continue;
        const el = this._el(it);
        alive.add(it);
        if (el._val !== val) { el._val = val; el.firstChild.textContent = (val > 0 ? '+' : '') + val; el.classList.toggle('neg', val < 0); }
        const x = (this.v.x * 0.5 + 0.5) * w, y = (-this.v.y * 0.5 + 0.5) * h;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = fade.toFixed(2);
        el.style.display = '';
      }
    }
    for (const [it, el] of this.pool) {
      if (alive.has(it)) continue;
      if (!B.items.has(it.cell.i) || B.items.get(it.cell.i) !== it) { el.remove(); this.pool.delete(it); }
      else el.style.display = 'none';
    }
  }
}

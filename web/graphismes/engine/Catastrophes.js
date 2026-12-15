// ─────────────────────────────────────────────────────────────
//  Les catastrophes naturelles à l'image, déclenchées par le jeu : éruption (panache, cendres, braises et bombes ; ou le volcan
//  qui gronde : une fumée sombre), tornade (un entonnoir qui tourne et ondule en suivant un trajet de cases, poussière et débris
//  à sa base), vague (raz-de-marée ou crue : écume et embruns sur des cases). Faites des particules de Particles.js.
//  e.catastrophes = e.add(new Catastrophes(e)), après e.particles.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const H = 5.5, R0 = 0.12, R1 = 1.3; // l'entonnoir : hauteur, rayon au sol, rayon sous les nuages

export class Catastrophes {
  constructor(engine) {
    this.e = engine; this.actifs = [];
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  }

  /** Éruption au sommet de la case pendant `duree` s ; force < 1 : le volcan gronde (fumée seule, plus maigre). */
  eruption(cell, { duree = 14, force = 1 } = {}) {
    const P = this.e.particles, ev = { type: 'eruption', x: cell.x, y: Math.max(0, cell.h) + 0.15, z: cell.z, t: 0, duree, force, acc: {} };
    if (force >= 1 && P) {
      for (let k = 0; k < 80; k++) P.emit('spark', ev.x + (Math.random() - 0.5) * 0.5, ev.y, ev.z + (Math.random() - 0.5) * 0.5, 0, Math.random() * 2.5, 0);
      for (let k = 0; k < 18; k++) P.emit('bomb', ev.x, ev.y, ev.z);
      if (this.e.ambiance) this.e.ambiance.flash = 0.6;
    }
    this.actifs.push(ev); return ev;
  }

  /** Une tornade qui suit les cases données (dans l'ordre), en `duree` s (par défaut selon la longueur du trajet). */
  tornade(cells, { duree } = {}) {
    if (!cells.length) return null;
    const pts = cells.map(c => new THREE.Vector3(c.x, Math.max(0, c.h), c.z)); if (pts.length === 1) pts.push(pts[0].clone());
    const geo = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const k = i / 12; return new THREE.Vector2(R0 + (R1 - R0) * k * k, k * H); }), 20);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const v = 0.36 + 0.1 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + p.getY(i) * 1.8) + 0.06 * p.getY(i) / H; col.set([v, v * 0.98, v * 0.95], i * 3); } // (bandes en spirale : on la voit tourner)
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(geo, this.mat.clone()); mesh.renderOrder = 5; mesh.frustumCulled = false; this.e.scene.add(mesh);
    const ev = { type: 'tornade', courbe: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), mesh, base: p.array.slice(), t: 0, duree: duree ?? Math.min(16, Math.max(6, cells.length * 0.45)), acc: {} };
    this.actifs.push(ev); return ev;
  }

  /** Une vague qui déferle sur les cases données (raz-de-marée, crue) pendant `duree` s. */
  vague(cells, { duree = 7 } = {}) {
    if (!cells.length) return null;
    const ev = { type: 'vague', cells, t: 0, duree, acc: {} }; this.actifs.push(ev); return ev;
  }

  update(dt, t) {
    const P = this.e.particles, R = () => Math.random() - 0.5;
    for (const ev of [...this.actifs]) {
      ev.t += dt;
      if (ev.t > ev.duree) { if (ev.mesh) { this.e.scene.remove(ev.mesh); ev.mesh.geometry.dispose(); ev.mesh.material.dispose(); } this.actifs.splice(this.actifs.indexOf(ev), 1); continue; }
      const emit = (cle, taux, f) => { ev.acc[cle] = (ev.acc[cle] || 0) + dt * taux; while (ev.acc[cle] >= 1) { ev.acc[cle]--; if (P) f(); } };
      const fin = Math.min(1, ev.t / 1.5, (ev.duree - ev.t) / 1.5); // (fondu d'entrée et de sortie)
      if (ev.type === 'eruption') {
        const f = ev.force * fin, { x, y, z } = ev;
        if (ev.force >= 1) {
          emit('plume', 16 * f, () => P.emit('plume', x + R() * 0.7, y, z + R() * 0.7, 0, 0.6, 0));
          emit('ash', 14 * f, () => P.emit('ash', x + R() * 2.5, y + 2 + Math.random() * 2, z + R() * 2.5));
          emit('spark', 30 * f, () => P.emit('spark', x + R() * 0.4, y, z + R() * 0.4));
          emit('bomb', 2.5 * f, () => P.emit('bomb', x + R() * 0.3, y, z + R() * 0.3));
        } else emit('dark', 8 * fin, () => P.emit('dark', x + R() * 0.5, y, z + R() * 0.5));
      } else if (ev.type === 'tornade') {
        const p = ev.courbe.getPointAt(Math.min(1, ev.t / ev.duree)), m = ev.mesh, pos = m.geometry.attributes.position, b = ev.base;
        m.position.copy(p); m.rotation.y = -t * 4; m.material.opacity = 0.62 * fin;
        for (let i = 0; i < pos.count; i++) { const k = b[i * 3 + 1] / H; pos.array[i * 3] = b[i * 3] + Math.sin(t * 1.7 + k * 3) * 0.45 * k; pos.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 1.3 + k * 2.5) * 0.45 * k; } // (elle ondule)
        pos.needsUpdate = true;
        emit('dust', 22 * fin, () => P.emit('dust', p.x + R() * 0.8, p.y + 0.05, p.z + R() * 0.8));
        emit('debris', 14 * fin, () => P.emit('leaf', p.x + R() * 0.4, p.y + 0.1, p.z + R() * 0.4, R() * 2, 1.5 + Math.random() * 2, R() * 2));
        emit('tourbillon', 18 * fin, () => { const a = Math.random() * 6.283, h = Math.random() * H * 0.7, r = R0 + (R1 - R0) * (h / H) ** 2 + 0.1; P.emit('dark', p.x + Math.cos(a) * r, p.y + h, p.z + Math.sin(a) * r, -Math.sin(a) * 2, 0, Math.cos(a) * 2); });
      } else {
        emit('ecume', 60 * fin, () => { const c = ev.cells[Math.floor(Math.random() * ev.cells.length)]; P.emit('foam', c.x + R() * 1.4, Math.max(0, c.h) + 0.05, c.z + R() * 1.4); });
        emit('embruns', 14 * fin, () => { const c = ev.cells[Math.floor(Math.random() * ev.cells.length)]; P.emit('steam', c.x + R() * 1.2, Math.max(0, c.h) + 0.1, c.z + R() * 1.2); });
        emit('gerbes', 40 * fin, () => { const c = ev.cells[Math.floor(Math.random() * ev.cells.length)]; P.emit('bounce', c.x + R() * 1.2, Math.max(0, c.h) + 0.05, c.z + R() * 1.2); });
      }
    }
  }
}

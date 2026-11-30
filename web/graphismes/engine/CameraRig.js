// ─────────────────────────────────────────────────────────────
//  Caméra « maquette » : déplacement à la main (on attrape le sol), zoom vers le doigt/curseur,
//  rotation. Plus on zoome, plus la caméra s'incline vers l'horizon (comme sur les captures).
//  Souris : glisser = déplacer · clic droit/Maj = tourner/incliner · molette = zoom
//  Tactile : 1 doigt = déplacer · 2 doigts = zoom + rotation · Clavier : ZQSD/flèches, A/E, +/−
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { clamp, lerp, smoothstep } from './noise.js';

export class CameraRig {
  constructor(engine) {
    this.e = engine;
    this.cam = engine.camera;
    this.dom = engine.renderer.domElement;
    this.target = new THREE.Vector3(0, 0.3, 0);
    this.vel = new THREE.Vector3();
    this.dist = 40; this.goalDist = 40;
    this.yaw = 0.3; this.goalYaw = 0.3;
    this.tilt = 0; this.goalTilt = 0;
    this.lift = 0; this.needLift = 0; // relèvement quand un pilier masque le point visé : appliqué en douceur
    this.minDist = 5; this.maxDist = 110;
    this.bounds = 50;
    this.pointers = new Map();
    this.keys = new Set();
    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
    this.enabled = true;
    this._bind();
    this.apply();
  }

  pitch() {
    const t = smoothstep(this.minDist, this.maxDist * 0.65, this.dist);
    // Zoom maximal : la caméra descend presque à l'horizontale (horizon, nuages, mer au loin)
    return clamp(lerp(0.36, 1.02, t) - 0.26 * (1 - smoothstep(0, 0.32, t)) + this.tilt, 0.08, 1.45);
  }

  /** Place la caméra. snap : sans transition (saut voulu vers un autre lieu). */
  apply(snap = false) {
    const p = this.pitch();
    const place = (pp) => {
      const cp = Math.cos(pp);
      this.cam.position.set(
        this.target.x + Math.sin(this.yaw) * cp * this.dist,
        this.target.y + Math.sin(pp) * this.dist,
        this.target.z + Math.cos(this.yaw) * cp * this.dist);
    };
    place(p);
    // Anti-masquage : si un pilier cache le point visé, la caméra se relève. Le relèvement nécessaire change d'un coup quand un pilier
    // entre ou sort de la ligne de vue : on le rejoint en douceur (vite pour monter, lentement pour redescendre), sans à-coup.
    const grid = this.e.grid;
    let need = 0;
    if (grid) {
      const T = this.target, C = this.cam.position;
      const hidden = () => {
        for (let k = 1; k <= 10; k++) {
          const t = k / 11, x = T.x + (C.x - T.x) * t, y = T.y + (C.y - T.y) * t, z = T.z + (C.z - T.z) * t;
          const c = grid.at(x, z); if (c && c.h + 0.15 > y) return true;
        }
        return false;
      };
      // (une caméra qui entrerait dans un pilier compte comme masquée : elle se relève en douceur plutôt que d'être repoussée d'un coup)
      const dedans = () => { const c = grid.at(C.x, C.z); return !!c && C.y < c.h + 0.6; };
      while (need < 0.84 && p + need < 1.45 && (hidden() || dedans())) { need += 0.06; place(Math.min(1.45, p + need)); }
    }
    const now = performance.now(), dt = Math.min(0.1, (now - (this._la ?? now)) / 1000); this._la = now;
    this.needLift = need;
    this.lift = snap ? need : this.lift + (need - this.lift) * (1 - Math.exp(-dt * (need > this.lift ? 4.5 : 2.5)));
    place(Math.min(1.45, p + this.lift));
    // La caméra ne rentre pas dans les piliers
    const cell = this.e.grid?.at(this.cam.position.x, this.cam.position.z);
    if (cell && this.cam.position.y < cell.h + 0.6) this.cam.position.y = cell.h + 0.6;
    this.cam.lookAt(this.target);
    this.cam.near = Math.max(0.2, this.dist * 0.04);
    this.cam.far = this.dist * 6 + 400;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
  }

  groundPoint(cx, cy, out = new THREE.Vector3()) {
    const r = this.dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.cam);
    const R = this.ray.ray, T = this.target, max = this.dist * 2.2;
    // Près de l'horizon (ou au-dessus), le rayon touche le sol très loin, voire jamais : le point est ramené à une distance bornée
    // dans la même direction. Sans cela, un petit geste déplace la carte de façon démesurée.
    if (!R.intersectPlane(this.plane, out)) out.set(R.origin.x + R.direction.x * 1e4, T.y, R.origin.z + R.direction.z * 1e4);
    const dx = out.x - T.x, dz = out.z - T.z, L = Math.hypot(dx, dz);
    if (L > max) { out.x = T.x + dx * max / L; out.z = T.z + dz * max / L; }
    return out;
  }

  clampTarget() {
    const cx = this.e.grid?.cx || 0, cz = this.e.grid?.cz || 0, dx = this.target.x - cx, dz = this.target.z - cz, d = Math.hypot(dx, dz);
    if (d > this.bounds) { this.target.x = cx + dx * this.bounds / d; this.target.z = cz + dz * this.bounds / d; }
  }

  panBy(dx, dz) { this.target.x += dx; this.target.z += dz; this.clampTarget(); this.apply(); }

  zoomAt(factor, cx, cy) {
    const avant = this.dist, T = this.target;
    this.dist = this.goalDist = clamp(this.dist * factor, this.minDist, this.maxDist);
    if (cx != null) {
      // Le sol se resserre autour du point sous le curseur. Ce point est pris au plus à une distance de vue du point visé :
      // viser l'horizon ne doit pas emporter la carte.
      const p0 = this.groundPoint(cx, cy), dx = p0.x - T.x, dz = p0.z - T.z, k = Math.min(1, avant / (Math.hypot(dx, dz) || 1)) * (1 - this.dist / avant);
      T.x += dx * k; T.z += dz * k; this.clampTarget();
    }
    this.apply();
  }

  focus(x, z, dist, y = 0.3) { this.target.set(x, y, z); if (dist) this.dist = this.goalDist = dist; this.vel.set(0, 0, 0); this.apply(true); }

  _bind() {
    const d = this.dom;
    d.style.touchAction = 'none';
    d.addEventListener('contextmenu', e => e.preventDefault());
    d.addEventListener('pointerdown', e => this._down(e));
    d.addEventListener('pointermove', e => this._move(e));
    d.addEventListener('pointerup', e => this._up(e));
    d.addEventListener('pointercancel', e => this._up(e, true));
    d.addEventListener('wheel', e => {
      e.preventDefault();
      if (!this.enabled) return;
      const k = e.ctrlKey ? 0.01 : 0.0012; // ctrl+molette = pincement trackpad
      // (certaines souris comptent en lignes ou en pages ; un cran accéléré ne doit pas faire un bond)
      const dy = clamp(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), -200, 200);
      this.zoomAt(Math.exp(dy * k), e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('keydown', e => { if (e.target.closest?.('input,select,textarea')) return; this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  _down(e) {
    if (!this.enabled) return;
    d_capture(this.dom, e);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), btn: e.button, shift: e.shiftKey });
    this.vel.set(0, 0, 0);
    if (this.pointers.size === 1) {
      this.moved = 0;
      this.grab = this.groundPoint(e.clientX, e.clientY);
      this.rotating = e.button === 2 || e.button === 1 || e.shiftKey;
    } else if (this.pointers.size === 2) {
      this.moved = 99; // un geste à deux doigts n'est jamais un « tap »
      const [a, b] = [...this.pointers.values()];
      this.g = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
      this.grab = this.groundPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }

  _move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') this.e.emit('hover', { x: e.clientX, y: e.clientY }); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    this.moved += Math.abs(dx) + Math.abs(dy);
    if (this.pointers.size === 1) {
      if (this.rotating) {
        this.yaw = this.goalYaw = this.yaw - dx * 0.006;
        this.tilt = this.goalTilt = clamp(this.tilt + dy * 0.004, -0.3, 0.5);
        this.apply();
      } else if (this.moved > 4 || p.btn === 0) {
        const p1 = this.groundPoint(e.clientX, e.clientY);
        const mx = this.grab.x - p1.x, mz = this.grab.z - p1.z;
        this.panBy(mx, mz);
        const now = performance.now(), dtt = Math.max(1, now - (this._lt || now - 16)) / 1000;
        this._lt = now;
        this.vel.set(mx / dtt, 0, mz / dtt).clampLength(0, 80);
      }
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const nd = Math.hypot(a.x - b.x, a.y - b.y), na = Math.atan2(b.y - a.y, b.x - a.x);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      this.dist = this.goalDist = clamp(this.dist * (this.g.d / Math.max(nd, 1)), this.minDist, this.maxDist);
      let da = na - this.g.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      this.yaw = this.goalYaw = this.yaw + da;
      this.g = { d: nd, a: na };
      this.apply();
      const p1 = this.groundPoint(mx, my);
      this.panBy(this.grab.x - p1.x, this.grab.z - p1.z);
    }
  }

  _up(e, cancel) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    const quick = performance.now() - p.t < 600;
    if (!cancel && this.pointers.size === 0 && this.moved < 8 && quick && p.btn === 0) {
      this.vel.set(0, 0, 0);
      this.e.emit('tap', { x: e.clientX, y: e.clientY, pointerType: e.pointerType, event: e });
    }
    // clic droit bref, sans faire tourner la caméra
    if (!cancel && this.pointers.size === 0 && this.moved < 8 && quick && p.btn === 2) this.e.emit('rightclick', { x: e.clientX, y: e.clientY, pointerType: e.pointerType, event: e });
    if (this.pointers.size === 0 && performance.now() - (this._lt || 0) > 80) this.vel.set(0, 0, 0);
    if (this.pointers.size === 1) { // on repasse à 1 doigt : nouvelle prise
      const q = [...this.pointers.values()][0];
      this.grab = this.groundPoint(q.x, q.y);
      this.rotating = false;
    }
  }

  update(dt) {
    // Inertie après un lancer
    if (this.pointers.size === 0 && this.vel.lengthSq() > 0.0001) {
      this.panBy(this.vel.x * dt, this.vel.z * dt);
      this.vel.multiplyScalar(Math.exp(-dt * 4.5));
    }
    // Clavier
    const k = this.keys;
    if (k.size) {
      const sp = this.dist * 0.9 * dt;
      let fx = 0, fz = 0;
      if (k.has('z') || k.has('w') || k.has('arrowup')) fz -= 1;
      if (k.has('s') || k.has('arrowdown')) fz += 1;
      if (k.has('q') || k.has('arrowleft')) fx -= 1;
      if (k.has('d') || k.has('arrowright')) fx += 1;
      if (fx || fz) {
        const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
        this.panBy((fx * c + fz * s) * sp, (-fx * s + fz * c) * sp);
      }
      if (k.has('a')) this.goalYaw += dt * 1.4;
      if (k.has('e')) this.goalYaw -= dt * 1.4;
      if (k.has('+') || k.has('=')) this.goalDist = clamp(this.goalDist * Math.exp(-dt * 1.5), this.minDist, this.maxDist);
      if (k.has('-')) this.goalDist = clamp(this.goalDist * Math.exp(dt * 1.5), this.minDist, this.maxDist);
    }
    const s = 1 - Math.exp(-dt * 7);
    if (Math.abs(this.goalYaw - this.yaw) > 1e-4 || Math.abs(this.goalDist - this.dist) > 1e-3 || Math.abs(this.goalTilt - this.tilt) > 1e-4 || Math.abs(this.needLift - this.lift) > 0.003) {
      this.yaw += (this.goalYaw - this.yaw) * s;
      this.dist += (this.goalDist - this.dist) * s;
      this.tilt += (this.goalTilt - this.tilt) * s;
      this.apply();
    }
  }
}

function d_capture(dom, e) { try { dom.setPointerCapture(e.pointerId); } catch { /* ignoré */ } }

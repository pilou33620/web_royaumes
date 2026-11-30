// ─────────────────────────────────────────────────────────────
//  Hexa Engine — noyau universel.
//  Rendu Three.js, boucle de jeu, événements, systèmes branchables (plugins),
//  qualité réglable avec baisse automatique si le jeu rame.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';
import { CameraRig } from './CameraRig.js';
import { PostFX } from './PostFX.js';

export const QUALITY = {
  ultra:   { name: 'Ultra',   dpr: 2.0, shadow: 4096, msaa: 4, bloom: true, ao: true, rays: true, grass: 1 },
  haute:   { name: 'Haute',   dpr: 1.5, shadow: 2048, msaa: 4, bloom: true, ao: true, rays: true, grass: 0.85 },
  moyenne: { name: 'Moyenne', dpr: 1.15, shadow: 2048, msaa: 2, bloom: true, ao: false, rays: true, grass: 0.6 },
  basse:   { name: 'Basse',   dpr: 0.85, shadow: 1024, msaa: 0, bloom: false, ao: false, rays: false, grass: 0.4 },
};

export class Engine {
  /** container : l'élément qui reçoit le canevas ; ou, avec canvas (un canevas déjà dans la page), son parent, et la taille
   *  suivie est celle du canevas (une carte qui ne couvre qu'une partie de la page). */
  constructor(container, { quality = 'haute', canvas = null } = {}) {
    this.container = container;
    this.listeners = {};
    this.systems = [];
    this.time = 0;
    this.timeScale = 1;
    this.fps = 60;

    this.sizeEl = canvas || container;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: canvas || undefined, antialias: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    if (!canvas) container.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 1000);
    this.rig = new CameraRig(this);
    this.clock = new THREE.Clock();
    this.qualityId = quality;
    this.q = { ...QUALITY[quality] };
    this._resize();
    this.post = new PostFX(this, this.q);
    new ResizeObserver(() => this._resize()).observe(this.sizeEl);
  }

  // ── Événements
  on(type, fn) { (this.listeners[type] ||= []).push(fn); return () => this.off(type, fn); }
  off(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter(f => f !== fn); }
  emit(type, data) { for (const fn of this.listeners[type] || []) fn(data); }

  /** Branche un système : objet avec update(dt, t) facultatif. */
  add(system) { this.systems.push(system); return system; }

  setQuality(id) {
    this.qualityId = id;
    this.q = { ...QUALITY[id] };
    this._resize();
    this.ambiance?.setShadowSize(this.q.shadow);
    this.post.q = this.q;
    this.post.build();
    this.resetPerf(5);
    this.emit('quality', id);
  }

  _resize() {
    const w = this.sizeEl.clientWidth || window.innerWidth, h = this.sizeEl.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.dpr));
    this.renderer.setSize(w, h, false);
    if (this.sizeEl === this.container) { this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%'; }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post?.resize();
    this.emit('resize', { w, h });
  }

  /** Cellule sous un point de l'écran (marche le long du rayon, tient compte du relief). */
  pickCell(cx, cy) {
    const grid = this.grid; if (!grid) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y > -0.01) return null;
    let t = Math.max(0, (7 - o.y) / d.y); // départ à 7 unités de haut
    const tEnd = (-3 - o.y) / d.y;
    const step = 0.08;
    for (; t < tEnd; t += step) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const c = grid.at(x, z);
      if (!c) continue;
      if (y <= Math.max(c.h, 0)) return c;
    }
    return null;
  }

  /** Ignore la mesure des FPS quelques secondes (génération, compilation des shaders). */
  resetPerf(sec = 6) { this.grace = sec; }

  start() {
    this.clock.start();
    this.resetPerf(8);
    let acc = 0, frames = 0, slow = 0;
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.1);
      const sdt = dt * this.timeScale;
      this.time += sdt;
      U.uTime.value = this.time;
      this.rig.update(dt);
      for (const s of this.systems) s.update?.(sdt, this.time, dt);
      this.post.render(dt, this.time);
      this.emit('frame', dt);
      // Mesure des FPS et baisse automatique de qualité si ça rame longtemps
      acc += dt; frames++;
      if (acc > 1) {
        this.fps = frames / acc; acc = 0; frames = 0;
        if (this.grace > 0) { this.grace--; slow = 0; }
        slow = this.fps < 26 && !(this.grace > 0) ? slow + 1 : 0;
        if (slow >= 4 && this.autoQuality !== false) {
          const order = ['ultra', 'haute', 'moyenne', 'basse'];
          const i = order.indexOf(this.qualityId);
          if (i < order.length - 1) { this.setQuality(order[i + 1]); this.emit('autoquality', order[i + 1]); }
          slow = 0;
        }
      }
    };
    loop();
  }
}

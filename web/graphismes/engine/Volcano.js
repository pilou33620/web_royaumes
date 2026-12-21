// ─────────────────────────────────────────────────────────────
//  Volcan : lave animée (croûte qui se fissure, cœur incandescent), coulées sur les flancs,
//  halo et lumière orange qui éclairent les alentours, panache de fumée, cendres,
//  gerbes de braises avec gravité, bombes de lave et éruptions périodiques,
//  vapeur là où la lave touche l'eau.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CORNERS } from './hex.js';
import { NOISE_GLSL, U } from './shared.js';

const LAVA_GLSL = NOISE_GLSL + `
  float fbmL(vec2 p){ return vnoise(p) * 0.5 + vnoise(p * 2.1) * 0.3 + vnoise(p * 4.3) * 0.2; }
  float voroEdge(vec2 p){
    vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h21(i + g), h21(i + g + 3.7));
      float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return d2 - d1;
  }
  vec3 lavaCol(vec2 p, float t, float flow){
    vec2 q = p + vec2(0.0, t * flow);
    float n = fbmL(q * 2.0 + vec2(t * 0.12, -t * 0.08));
    float e = voroEdge(q * 2.4 + vec2(t * 0.05, -t * 0.03));
    float glow = clamp(smoothstep(0.32, 0.82, n) * 0.75 + (1.0 - smoothstep(0.0, 0.13, e)) * 0.95, 0.0, 1.0);
    vec3 crust = vec3(0.09, 0.03, 0.03);
    vec3 hot = vec3(3.4, 0.95, 0.16);
    vec3 white = vec3(4.0, 2.4, 0.9);
    vec3 c = mix(crust, hot, glow);
    return mix(c, white, smoothstep(0.78, 1.0, glow) * smoothstep(0.5, 0.9, n));
  }`;

function lavaMaterial(fall) {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uPulse: { value: 1 } }]);
  uniforms.uTime = U.uTime;
  return new THREE.ShaderMaterial({
    uniforms, fog: true,
    vertexShader: `varying vec3 vWP; varying vec2 vUv;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz;
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime, uPulse; varying vec3 vWP; varying vec2 vUv;
      #include <fog_pars_fragment>
      ${LAVA_GLSL}
      void main(){
        ${fall
          ? `vec3 c = lavaCol(vec2(vUv.x * 2.2, vWP.y * 2.4), uTime, 1.1);
             c *= 0.75 + 0.25 * smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
             float a = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);`
          : `vec3 c = lavaCol(vWP.xz, uTime, 0.0); float a = 1.0;`}
        gl_FragColor = vec4(c * uPulse, a);
        #include <fog_fragment>
      }`,
    transparent: fall, depthWrite: !fall, side: fall ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function glowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Volcano {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'volcano';
    engine.scene.add(this.group);
    this.poolMat = lavaMaterial(false);
    this.fallMat = lavaMaterial(true);
    this.glowTex = glowTexture();
    this.light = new THREE.PointLight(0xff5a1a, 0, 11, 1.4);
    this.light2 = new THREE.PointLight(0xff6a2a, 0, 7, 1.6);
    engine.scene.add(this.light, this.light2);
    this.next = 18; this.flash = 0; this.acc = {};
  }

  build(grid) {
    for (const o of [...this.group.children]) { this.group.remove(o); o.geometry?.dispose(); o.material?.dispose?.(); }
    this.grid = grid; this.vol = grid?.volcano || null;
    this.lavaCells = grid ? grid.cells.filter(c => c.lava) : [];
    this.light.intensity = this.light2.intensity = 0;
    if (!this.lavaCells.length) return;
    const pool = [], fall = [];
    const pushTri = (arr, a, b, c, ua, ub, uc) => arr.push([a, b, c, ua, ub, uc]);
    this.steamSpots = [];
    for (const c of this.lavaCells) {
      const y = c.h + 0.018;
      const ring = CORNERS.map(([x, z]) => [c.x + x * 0.86, y, c.z + z * 0.86]);
      for (let i = 0; i < 6; i++) pushTri(pool, [c.x, y, c.z], ring[(i + 1) % 6], ring[i], [0.5, 0.5], [0, 0], [1, 0]);
      // Coulées sur les flancs vers les cases plus basses
      const lowest = c.n.filter(Boolean).sort((a, b) => a.h - b.h)[0];
      c.n.forEach((nb, i) => {
        if (!nb) return;
        const drop = c.h - Math.max(nb.h, 0);
        if (drop < 0.08 || !(nb.lava || nb === lowest)) return;
        const a = Math.PI / 3 * i, ox = Math.cos(a) * 0.012, oz = Math.sin(a) * 0.012;
        const c0 = CORNERS[i], c1 = CORNERS[(i + 1) % 6];
        const p0 = [c.x + (c0[0] * 0.86 + c1[0] * 0.14) + ox, 0, c.z + (c0[1] * 0.86 + c1[1] * 0.14) + oz];
        const p1 = [c.x + (c0[0] * 0.14 + c1[0] * 0.86) + ox, 0, c.z + (c0[1] * 0.14 + c1[1] * 0.86) + oz];
        const yt = c.h + 0.02, yb = Math.max(nb.h, 0) + 0.02;
        const A = [p0[0], yt, p0[2]], B = [p1[0], yt, p1[2]], C = [p1[0], yb, p1[2]], D = [p0[0], yb, p0[2]];
        pushTri(fall, A, B, C, [0, 0], [1, 0], [1, 1]); pushTri(fall, A, C, D, [0, 0], [1, 1], [0, 1]);
        if (nb.h < 0) this.steamSpots.push([(p0[0] + p1[0]) / 2, 0.05, (p0[2] + p1[2]) / 2]);
      });
    }
    const mk = (tris, mat) => {
      const pos = [], uv = [];
      for (const [a, b, c, ua, ub, uc] of tris) { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const m = new THREE.Mesh(g, mat); m.userData.noAO = true; this.group.add(m); return m;
    };
    mk(pool, this.poolMat);
    if (fall.length) { const f = mk(fall, this.fallMat); f.renderOrder = 3; }
    // Halos lumineux au-dessus de la lave
    this.halos = [];
    for (const c of this.lavaCells) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(2.2, 0.7, 0.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true }));
      const big = c === this.vol;
      s.position.set(c.x, c.h + (big ? 0.55 : 0.3), c.z); s.scale.setScalar(big ? 4.2 : 2.0);
      s.userData.noAO = true; s.renderOrder = 4;
      this.group.add(s); this.halos.push({ s, big, ph: Math.random() * 6 });
    }
    const v = this.vol || this.lavaCells[0];
    this.light.position.set(v.x, v.h + 0.9, v.z);
    const far = this.lavaCells[this.lavaCells.length - 1];
    this.light2.position.set(far.x, far.h + 0.6, far.z);
  }

  /** Éruption : gerbe de braises, bombes de lave, bouffée de fumée, éclair de lumière. */
  erupt() {
    const P = this.e.particles, v = this.vol; if (!P || !v) return;
    for (let k = 0; k < 170; k++) P.emit('spark', v.x + (Math.random() - 0.5) * 0.5, v.h + 0.15, v.z + (Math.random() - 0.5) * 0.5, 0, Math.random() * 2.5, 0);
    for (let k = 0; k < 30; k++) P.emit('bomb', v.x + (Math.random() - 0.5) * 0.4, v.h + 0.2, v.z + (Math.random() - 0.5) * 0.4);
    for (let k = 0; k < 26; k++) P.emit('plume', v.x + (Math.random() - 0.5) * 0.8, v.h + 0.2, v.z + (Math.random() - 0.5) * 0.8, 0, 1.2, 0);
    this.flash = 1;
    this.e.emit('eruption', v);
  }

  update(dt, t) {
    if (!this.lavaCells?.length) return;
    const night = U.uNight.value, P = this.e.particles, v = this.vol || this.lavaCells[0];
    this.flash = Math.max(0, this.flash - dt * 0.6);
    const flick = 0.85 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 13.1) * 0.05 + Math.sin(t * 2.1) * 0.06;
    this.poolMat.uniforms.uPulse.value = (0.78 + Math.sin(t * 1.7) * 0.07) * (1 + this.flash * 0.6);
    this.fallMat.uniforms.uPulse.value = 0.95 + Math.sin(t * 2.3) * 0.06;
    this.light.intensity = (2.5 + night * 10) * flick * (1 + this.flash * 2.5);
    this.light2.intensity = (1.2 + night * 5) * flick;
    for (const h of this.halos) h.s.material.opacity = (0.28 + night * 0.38) * (0.85 + Math.sin(t * 3 + h.ph) * 0.15) * (h.big ? 1 + this.flash : 1);
    if (!P) return;
    const emit = (key, rate, fn) => { this.acc[key] = (this.acc[key] || 0) + dt * rate; while (this.acc[key] >= 1) { this.acc[key]--; fn(); } };
    const R = () => (Math.random() - 0.5);
    emit('plume', 9, () => P.emit('plume', v.x + R() * 0.6, v.h + 0.1, v.z + R() * 0.6));
    emit('spark', 16, () => P.emit('spark', v.x + R() * 0.45, v.h + 0.1, v.z + R() * 0.45));
    emit('ash', 6, () => P.emit('ash', v.x + R() * 1.6, v.h + 2.2 + Math.random() * 1.5, v.z + R() * 1.6));
    emit('flow', 3 * this.lavaCells.length, () => { const c = this.lavaCells[Math.floor(Math.random() * this.lavaCells.length)]; P.emit('spark', c.x + R() * 0.8, c.h + 0.05, c.z + R() * 0.8, 0, -1.4, 0); });
    if (this.steamSpots.length) emit('steamv', 5 * this.steamSpots.length, () => { const s = this.steamSpots[Math.floor(Math.random() * this.steamSpots.length)]; P.emit('steam', s[0] + R() * 0.3, s[1], s[2] + R() * 0.3); });
    this.next -= dt;
    if (this.next <= 0) { this.erupt(); this.next = 22 + Math.random() * 26; }
  }
}

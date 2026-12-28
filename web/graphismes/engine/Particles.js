// ─────────────────────────────────────────────────────────────
//  Particules : vapeur, fumée, fumée noire (mélange normal) ; braises et flammes (additif).
//  Éclairées par l'ambiance, poussées par le vent, fondues dans le brouillard.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
const _mix = new THREE.Color();

const TYPES = {
  steam: { sys: 0, life: [5, 8], size: [0.45, 2.8], rise: 0.5, spread: 0.08, alpha: 0.6, col: 0 },
  smoke: { sys: 0, life: [4, 6.5], size: [0.3, 1.7], rise: 0.38, spread: 0.06, alpha: 0.55, col: 1 },
  dark:  { sys: 0, life: [5, 8], size: [0.5, 2.6], rise: 0.45, spread: 0.12, alpha: 0.6, col: 2 },
  ember: { sys: 1, life: [1, 2.2], size: [0.14, 0.05], rise: 1.4, spread: 0.9, alpha: 1, col: 3 },
  fire:  { sys: 1, life: [0.35, 0.7], size: [0.55, 1.2], rise: -1.6, spread: 0.35, alpha: 0.9, col: 4 },
  // Météo
  splash: { sys: 0, life: [0.18, 0.3], size: [0.06, 0.22], rise: 0.5, spread: 0.3, alpha: 0.55, col: 0, drift: 0 },
  bounce: { sys: 0, life: [0.3, 0.5], size: [0.07, 0.05], rise: 1.6, spread: 1.2, alpha: 0.95, col: 5, drift: 0 },
  leaf:   { sys: 0, life: [2.5, 4.5], size: [0.17, 0.13], rise: 0.6, spread: 0.6, alpha: 1, col: 6, drift: 4.5, alt: 7 },
  foam:   { sys: 0, life: [1.6, 2.6], size: [0.1, 0.42], rise: 0, spread: 0.12, alpha: 0.55, col: 5, drift: 0 },
  dust:   { sys: 0, life: [3, 5], size: [1.5, 4.5], rise: 0.15, spread: 0.5, alpha: 0.38, col: 8, drift: 3.5 },
  exhaust: { sys: 0, life: [1.8, 2.8], size: [0.06, 0.45], rise: 0.45, spread: 0.05, alpha: 0.42, col: 1, drift: 1 },
  // Volcan
  plume:  { sys: 0, life: [9, 14], size: [1.0, 6.5], rise: 1.15, spread: 0.35, alpha: 0.78, col: 10, col2: 1, drift: 1 },
  ash:    { sys: 0, life: [5, 8], size: [0.07, 0.05], rise: -0.25, spread: 0.7, alpha: 0.85, col: 9, drift: 2.2 },
  spark:  { sys: 1, life: [1.0, 2.2], size: [0.1, 0.05], rise: 2.6, spread: 1.6, alpha: 1, col: 3, gravity: 2.6, heat: true, drift: 0.3 },
  bomb:   { sys: 1, life: [1.8, 3.0], size: [0.24, 0.14], rise: 3.6, spread: 2.4, alpha: 1, col: 4, gravity: 3.0, heat: true, drift: 0.2 },
  // Mode militaire (Militaire.js) : traînées des avions, fumée des missiles, étincelles de soudure
  trainee: { sys: 0, life: [1.4, 2.2], size: [0.05, 0.26], rise: 0.02, spread: 0.02, alpha: 0.45, col: 5, drift: 0.4 },
  soudure: { sys: 1, life: [0.2, 0.45], size: [0.05, 0.02], rise: 0.8, spread: 0.25, alpha: 1, col: 3, gravity: 3 }, // étincelles courtes d'un poste de soudure
  missile: { sys: 0, life: [1.2, 2.0], size: [0.05, 0.3], rise: 0.06, spread: 0.04, alpha: 0.6, col: 1, drift: 0.6 },
};
for (const k of ['steam', 'smoke', 'dark']) TYPES[k + '_q'] = { ...TYPES[k], size: TYPES[k].size.map(v => v * 0.3), life: TYPES[k].life.map(v => v * 0.6), rise: TYPES[k].rise * 0.45 }; // les fumées des miniatures (quartiers)
TYPES.flamme = { ...TYPES.fire, life: [0.5, 1], size: [0.42, 0.1], rise: 0.7, spread: 0.12, heat: true }; // (les flammes d'un feu de forêt : Secours.js)
TYPES.bounce.gravity = 7; TYPES.leaf.gravity = 0.9; TYPES.fire.heat = true;

function makeSystem(n, additive) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n), color = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aColor', new THREE.BufferAttribute(color, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 500 } }]),
    vertexShader: `attribute float aSize, aAlpha, aSeed; attribute vec3 aColor; uniform float uScale;
      varying float vAlpha, vSeed; varying vec3 vColor;
      #include <fog_pars_vertex>
      void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = min(aSize * uScale / -mvPosition.z, 480.0); vAlpha = aAlpha * smoothstep(0.8, 2.6, -mvPosition.z / aSize); vColor = aColor; // (une bouffée contre la caméra ne blanchit pas l'image)
        vSeed = aSeed;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying float vAlpha, vSeed; varying vec3 vColor;
      #include <fog_pars_fragment>
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p);
        float a = atan(p.y, p.x);
        ${additive ? `
        // Braise : cœur blanc chaud + halo
        float m = smoothstep(0.5, 0.0, d); m *= m;
        vec3 c = vColor * (1.0 + smoothstep(0.18, 0.0, d) * 1.5);` : `
        // Boule de fumée : bord bosselé + éclairage de sphère (dessus clair, dessous ombré)
        float lump = 0.43 + 0.05 * sin(a * 3.0 + vSeed * 20.0) + 0.035 * sin(a * 5.0 - vSeed * 13.0) + 0.02 * sin(a * 9.0 + vSeed * 7.0);
        float m = smoothstep(lump, lump - 0.22, d);
        vec2 q = p / 0.45; float z = sqrt(max(0.0, 1.0 - dot(q, q)));
        float lit = clamp(dot(normalize(vec3(q.x, -q.y, z)), normalize(vec3(-0.35, 0.75, 0.55))), 0.0, 1.0);
        vec3 c = min(vColor * (0.62 + 0.55 * lit), vec3(0.88));`} // (sous le seuil de l'éblouissement)
        if (m * vAlpha < 0.004) discard;
        gl_FragColor = vec4(c, m * vAlpha);
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = additive ? 6 : 5;
  return { pts, n, next: 0, pos, size, alpha, color, colIdx: new Uint8Array(n), vel: new Float32Array(n * 3), age: new Float32Array(n).fill(99), life: new Float32Array(n).fill(1), type: new Array(n).fill(null), s0: new Float32Array(n), s1: new Float32Array(n) };
}

export class Particles {
  constructor(engine) {
    this.e = engine;
    this.systems = [makeSystem(3600, false), makeSystem(1600, true)];
    for (const s of this.systems) engine.scene.add(s.pts);
    this.cols = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color(4, 1.5, 0.35), new THREE.Color(5, 2.4, 0.7),
      new THREE.Color(0.95, 0.97, 1), new THREE.Color(0x6aa83e), new THREE.Color(0xe8893a), new THREE.Color(0xd9a066), new THREE.Color(0x2a2628), new THREE.Color()];
    this.base = this.cols.map(c => c.clone());
    this.enabled = true;
  }

  emit(type, x, y, z, vx = 0, vy = 0, vz = 0) {
    if (!this.enabled) return;
    const T = TYPES[type]; const s = this.systems[T.sys];
    const i = s.next; s.next = (s.next + 1) % s.n;
    s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z;
    const sp = T.spread;
    s.vel[i * 3] = (Math.random() - 0.5) * sp + vx; s.vel[i * 3 + 1] = T.rise * (0.7 + Math.random() * 0.6) + vy; s.vel[i * 3 + 2] = (Math.random() - 0.5) * sp + vz;
    s.colIdx[i] = T.alt && Math.random() < 0.45 ? T.alt : T.col;
    s.age[i] = 0; s.life[i] = T.life[0] + Math.random() * (T.life[1] - T.life[0]);
    s.type[i] = T; s.s0[i] = T.size[0] * (0.8 + Math.random() * 0.4); s.s1[i] = T.size[1] * (0.8 + Math.random() * 0.4);
  }

  update(dt) {
    const A = this.e.ambiance?.s, W = this.e.weather?.s;
    if (A) {
      // Couleur éclairée de la vapeur : ciel + soleil
      const amb = this.e.ambiance; // intensités réelles (déjà réduites par les nuages)
      const lit = this.cols[0].copy(A.hs).multiplyScalar((amb.hemiI ?? amb.hemi.intensity) * 0.32).add(new THREE.Color().copy(A.sun).multiplyScalar(amb.sun.intensity * 0.16));
      lit.multiplyScalar(1.25).lerp(new THREE.Color(1, 1, 1).multiplyScalar(1 - A.night * 0.8), 0.2);
      lit.r = Math.min(lit.r, 1.15); lit.g = Math.min(lit.g, 1.15); lit.b = Math.min(lit.b, 1.2);
      this.cols[1].copy(lit).multiplyScalar(0.62);
      this.cols[2].copy(lit).multiplyScalar(0.28);
      this.cols[10].copy(lit).multiplyScalar(0.2).lerp(new THREE.Color(0.9, 0.32, 0.1), 0.25 + A.night * 0.35); // panache : base rougeoyante
      const light = 0.3 + 0.7 * (1 - A.night);
      for (let k = 5; k <= 9; k++) this.cols[k].copy(this.base[k]).multiplyScalar(light);
    }
    const wind = W ? W.wind : 0.4, wa = W ? W.windDir : 0.6;
    const PV = this.e.pollution; // vent de la pollution (Pollution.vent), nul tant que le jeu ne le règle pas
    const wx = Math.cos(wa) * wind * 0.9 + (PV ? PV.wx : 0), wz = Math.sin(wa) * wind * 0.9 + (PV ? PV.wz : 0);
    const scale = this.e.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(this.e.camera.fov / 2)));
    for (const s of this.systems) {
      s.pts.material.uniforms.uScale.value = scale;
      for (let i = 0; i < s.n; i++) {
        const T = s.type[i];
        if (!T || s.age[i] > s.life[i]) { s.alpha[i] = 0; continue; }
        s.age[i] += dt;
        const k = Math.min(1, s.age[i] / s.life[i]);
        const i3 = i * 3;
        const dr = T.drift ?? 1;
        if (T.gravity) s.vel[i3 + 1] -= dt * T.gravity; // gravité
        else s.vel[i3 + 1] *= Math.exp(-dt * 0.25);
        s.pos[i3] += (s.vel[i3] + wx * (dr === 1 ? k : dr)) * dt;
        s.pos[i3 + 1] += s.vel[i3 + 1] * dt;
        s.pos[i3 + 2] += (s.vel[i3 + 2] + wz * (dr === 1 ? k : dr)) * dt;
        s.size[i] = s.s0[i] + (s.s1[i] - s.s0[i]) * Math.sqrt(k);
        s.alpha[i] = T.alpha * Math.min(1, s.age[i] * 4) * (1 - k) * (1 - k * 0.3);
        let c = this.cols[s.colIdx[i]];
        if (T.col2 != null) c = _mix.copy(c).lerp(this.cols[T.col2], Math.min(1, k * 1.4));
        const heat = T.heat ? 1 - k * 0.75 : 1;
        s.color[i3] = c.r * heat; s.color[i3 + 1] = c.g * heat * heat; s.color[i3 + 2] = c.b * heat * heat;
      }
      const g = s.pts.geometry;
      g.attributes.position.needsUpdate = true; g.attributes.aSize.needsUpdate = true;
      g.attributes.aAlpha.needsUpdate = true; g.attributes.aColor.needsUpdate = true;
    }
  }
}

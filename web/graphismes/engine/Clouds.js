// ─────────────────────────────────────────────────────────────
//  Nappes de brume basses et cumulus en altitude (panneaux toujours face caméra).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { makeRng, clamp } from './noise.js';
import { U } from './shared.js';

const _blanc = new THREE.Color(); // (objet de travail de update)
const PLUS = 8; // niveau de ciel 2 : boules de plus par cumulus (18 cumulus)

export class Clouds {
  constructor(engine) {
    this.e = engine;
    this.nLow = 80; this.nHigh = 108; this.ciel = 0;
    const n = this.nLow + this.nHigh + 18 * PLUS;
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iData = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); // taille, graine, alpha, type
    g.setAttribute('iPos', this.iPos); g.setAttribute('iData', this.iData);
    g.instanceCount = this.nLow + this.nHigh; this.geo = g;
    this.u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
      uLitHi: { value: new THREE.Color(1, 1, 1) }, uShadeHi: { value: new THREE.Color(0.6, 0.68, 0.82) },
      uLow: { value: 0.4 }, uHigh: { value: 0.7 }, uTime: { value: 0 }, uSunDir: U.uSunDir, uRim: { value: new THREE.Color() },
    }]);
    // niveau de ciel (define CIEL) 1 : cumulus en volume (éclairés du côté du soleil, liseré quand il est derrière), sombres la nuit et
    // sous l'orage ; 2 : en plus, des boules de plus (bourgeons, tours, bases étalées) et un grain plus fin
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, fog: true, defines: { CIEL: 0 },
      vertexShader: `attribute vec3 iPos; attribute vec4 iData; varying vec2 vUv; varying vec4 vData; varying float vCamD;
        #if CIEL >= 1
          uniform vec3 uSunDir; varying vec3 vSun;
        #endif
        #include <fog_pars_vertex>
        void main(){ vUv = uv; vData = iData;
          #if CIEL >= 1
            vSun = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          #endif
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float squash = iData.w > 0.5 ? 0.62 : 0.5;
          vec3 wp = iPos + (right * position.x + up * position.y * squash) * iData.x;
          vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mvPosition; vCamD = -mvPosition.z;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 uLit, uShade, uLitHi, uShadeHi; uniform float uLow, uHigh, uTime; varying vec2 vUv; varying vec4 vData; varying float vCamD;
        #if CIEL >= 1
          uniform vec3 uRim; varying vec3 vSun;
        #endif
        #include <fog_pars_fragment>
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        #if CIEL >= 2
          float fbm(vec2 p){ return vn(p) * 0.5 + vn(p * 2.1) * 0.26 + vn(p * 4.3) * 0.15 + vn(p * 8.7) * 0.09; }
        #else
          float fbm(vec2 p){ return vn(p) * 0.55 + vn(p * 2.1) * 0.28 + vn(p * 4.3) * 0.17; }
        #endif
        void main(){
          vec2 p = vUv - 0.5;
          float high = step(0.5, vData.w);
          float n = fbm(vUv * (high > 0.5 ? 3.2 : 2.4) + vData.y * 17.0 + vec2(uTime * 0.02, 0.0));
          float r = length(p * vec2(1.0, high > 0.5 ? 1.25 : 1.0)) * 2.0;
          float m = smoothstep(1.0, 0.3, r + (n - 0.5) * (high > 0.5 ? 1.1 : 0.9));
          if (high > 0.5) m = smoothstep(0.0, 0.35, m);
          vec3 c = mix(uShade, uLit, smoothstep(0.05, 0.85, vUv.y + (n - 0.5) * 0.3));
          if (high > 0.5) {
            // Cumulus : dessous bleuté, sommet blanc éclatant, liseré lumineux
            float ty = vUv.y + (n - 0.5) * 0.45;
            c = mix(uShadeHi, uLitHi, smoothstep(0.12, 0.72, ty));
            c += uLitHi * 0.14 * smoothstep(0.62, 0.95, ty) * smoothstep(0.2, 0.6, m);
            #if CIEL >= 1
              // Volume : normale d'une boule bosselée par le bruit, éclairée par le soleil (en espace vue) ; liseré quand il est derrière
              vec2 q = p * 2.0 * vec2(1.0, 1.25) + (vec2(n, vn(vUv * 4.0 + vData.y * 9.0)) - 0.5) * 0.7;
              vec3 nb = normalize(vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))) + 0.2));
              float lam = clamp(dot(nb, vSun) * 0.5 + 0.5, 0.0, 1.0);
              c *= mix(0.8, 1.08, lam) * mix(0.92, 1.0, smoothstep(0.1, 0.5, ty));
              c += uRim * pow(1.0 - nb.z, 2.0) * max(-vSun.z, 0.0) * smoothstep(0.1, 0.5, m);
            #endif
          }
          float a = m * vData.z * mix(uLow, uHigh, high) * smoothstep(vData.x * 0.4, vData.x * 1.6, vCamD);
          if (a < 0.003) discard;
          gl_FragColor = vec4(c, a);
          #ifdef USE_FOG
            float fogF = smoothstep(fogNear, fogFar, vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogF * (high > 0.5 ? 0.12 : 1.0));
          #endif
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.userData.noAO = true;
    engine.scene.add(this.mesh);
  }

  layout(grid, seed = 'nuages') {
    const rng = makeRng(seed);
    const E = grid.extent, cx = this.cx = grid.cx || 0, cz = this.cz = grid.cz || 0;
    this.E = E;
    const P = this.iPos.array, D = this.iData.array;
    for (let i = 0; i < this.nLow + this.nHigh; i++) {
      const high = i >= this.nLow;
      if (!high) {
        // Brume basse : de préférence au-dessus des terres basses et de l'eau
        let x, z, tries = 0;
        do { x = cx + (rng() * 2 - 1) * E; z = cz + (rng() * 2 - 1) * E; tries++; }
        while (tries < 6 && (grid.at(x, z)?.h ?? 0) > 1.0);
        P[i * 3] = x; P[i * 3 + 1] = 0.7 + rng() * 1.2; P[i * 3 + 2] = z;
        D[i * 4] = 5 + rng() * 9; D[i * 4 + 2] = 0.3 + rng() * 0.45;
      } else {
        // Cumulus en grappes de 6 boules (gros nuages bien formés)
        const k = i - this.nLow, ci = Math.floor(k / 6), j = k % 6;
        const cr = makeRng(seed + ':cumulus' + ci);
        const a = ci / 18 * Math.PI * 2 + cr() * 0.3, r = E * (1.35 + cr() * 1.2), S = 14 + cr() * 14, y0 = 4.5 + cr() * 6;
        const ox = (cr() - 0.5) * 2, oz = (cr() - 0.5) * 2; void ox; void oz;
        const spread = [[0, 0, 1], [-0.55, -0.1, 0.75], [0.55, -0.08, 0.78], [-0.25, 0.32, 0.7], [0.3, 0.3, 0.66], [0.05, 0.55, 0.5]][j];
        const ang = a + Math.PI / 2;
        P[i * 3] = cx + Math.cos(a) * r + Math.cos(ang) * spread[0] * S;
        P[i * 3 + 1] = y0 + spread[1] * S;
        P[i * 3 + 2] = cz + Math.sin(a) * r + Math.sin(ang) * spread[0] * S;
        D[i * 4] = S * spread[2] * (0.9 + rng() * 0.2); D[i * 4 + 2] = 0.85 + rng() * 0.15;
      }
      D[i * 4 + 1] = rng(); D[i * 4 + 3] = high ? 1 : 0;
    }
    // Niveau de ciel 2 : PLUS boules par cumulus, en profondeur aussi (volume quand la caméra tourne) ; un sur trois monte en tour,
    // un sur trois s'étale en base plate (tirages à part : les autres nuages ne bougent pas)
    for (let ci = 0, i = this.nLow + this.nHigh; ci < 18; ci++) {
      const cr = makeRng(seed + ':cumulus' + ci), a = ci / 18 * Math.PI * 2 + cr() * 0.3, r = E * (1.35 + cr() * 1.2), S = 14 + cr() * 14, y0 = 4.5 + cr() * 6;
      const xr = makeRng(seed + ':cumulus+' + ci), genre = Math.floor(xr() * 3), ang = a + Math.PI / 2;
      for (let j = 0; j < PLUS; j++, i++) {
        const u = (xr() * 2 - 1) * (genre === 2 ? 1.1 : 0.75), v = genre === 1 ? xr() * 0.95 - 0.05 : xr() * 0.4 - 0.12, w = (xr() * 2 - 1) * 0.45;
        P[i * 3] = cx + Math.cos(a) * (r + w * S) + Math.cos(ang) * u * S;
        P[i * 3 + 1] = y0 + v * S;
        P[i * 3 + 2] = cz + Math.sin(a) * (r + w * S) + Math.sin(ang) * u * S;
        D[i * 4] = S * (genre === 1 ? 0.62 - v * 0.25 : 0.42 + xr() * 0.2) * (1 - Math.abs(u) * 0.3); D[i * 4 + 1] = xr(); D[i * 4 + 2] = 0.8 + xr() * 0.2; D[i * 4 + 3] = 1;
      }
    }
    this.iPos.needsUpdate = true; this.iData.needsUpdate = true;
  }

  update(dt, t) {
    const A = this.e.ambiance?.s, W = this.e.weather?.s;
    if (!this.E) return;
    const ciel = this.e.q.ciel ?? 0;
    if (ciel !== this.ciel) { this.ciel = this.mesh.material.defines.CIEL = ciel; this.mesh.material.needsUpdate = true; this.geo.instanceCount = this.nLow + this.nHigh + (ciel >= 2 ? 18 * PLUS : 0); }
    this.u.uTime.value = t;
    if (A) {
      const flash = this.e.ambiance.flash || 0; // éclair : les nuages s'illuminent de l'intérieur
      this.u.uLit.value.copy(A.fog).lerp(A.sun, 0.25).multiplyScalar(0.95 + this.e.ambiance.sun.intensity * 0.03 + flash * 2.5);
      this.u.uShade.value.copy(A.fog).multiplyScalar(0.9 + flash * 1.5).lerp(A.hg, 0.08);
      const sunK = this.e.ambiance.sun.intensity;
      this.u.uLitHi.value.setRGB(1, 1, 1).lerp(A.sun, 0.5).multiplyScalar(Math.min(1.15, 0.35 + sunK * 0.25) + flash * 2.5);
      this.u.uShadeHi.value.copy(A.zen).lerp(A.fog, 0.45).lerp(_blanc.setRGB(1, 1, 1).multiplyScalar(1 - A.night * 0.75), 0.45).multiplyScalar(0.85 + flash * 1.5);
      if (this.ciel) { // nuits : nuages éteints, gris bleuté ; pluie et orage : ventres sombres
        const sombre = (1 - A.night * 0.45) * (1 - (W?.rain || 0) * 0.15 - (W?.storm || 0) * 0.2);
        this.u.uLitHi.value.multiplyScalar(sombre); this.u.uShadeHi.value.multiplyScalar(sombre * (1 - (W?.rain || 0) * 0.1) + flash);
        this.u.uRim.value.copy(A.sun).multiplyScalar(0.5 * (1 - A.night) * (1 - (W?.cloud || 0) * 0.6));
      }
    }
    const fog = W ? W.fog : 0, cloud = W ? W.cloud : 0.2;
    this.u.uLow.value = clamp(0.32 + fog * 0.6 + (W ? W.rain * 0.2 + W.dust * 0.35 + W.snow * 0.15 : 0), 0, 1);
    const low = this.e.ambiance?.low || 0; // vue rasante : cumulus bien visibles à l'horizon
    this.u.uHigh.value = clamp(0.45 + cloud * 0.55 + low * 0.45, 0, 1);
    // Dérive avec le vent, rebouclage aux bords
    const wind = W ? W.wind : 0.4, wa = W ? W.windDir : 0.6;
    const vx = Math.cos(wa) * (0.15 + wind) * 0.6 * dt, vz = Math.sin(wa) * (0.15 + wind) * 0.6 * dt;
    const P = this.iPos.array, E = this.E, n = this.geo.instanceCount;
    for (let i = 0; i < n; i++) {
      const lim = i >= this.nLow ? E * 2.7 : E * 1.05;
      P[i * 3] += vx * (i >= this.nLow ? 1.6 : 1); P[i * 3 + 2] += vz * (i >= this.nLow ? 1.6 : 1);
      const cx = this.cx || 0, cz = this.cz || 0;
      if (P[i * 3] - cx > lim) P[i * 3] -= 2 * lim; if (P[i * 3] - cx < -lim) P[i * 3] += 2 * lim;
      if (P[i * 3 + 2] - cz > lim) P[i * 3 + 2] -= 2 * lim; if (P[i * 3 + 2] - cz < -lim) P[i * 3 + 2] += 2 * lim;
    }
    this.iPos.needsUpdate = true;
  }
}

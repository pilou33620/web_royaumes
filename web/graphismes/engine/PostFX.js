// ─────────────────────────────────────────────────────────────
//  Post-traitement : occlusion ambiante (GTAO, qualités Haute/Ultra), rayons de soleil,
//  halo (bloom), tonemapping, puis finition : saturation, teinte d'ambiance,
//  voile (sable/chaleur/froid), ondulation de chaleur, vignette, grain.
//  Flou de maquette (objectif à bascule) : net autour du point visé, flou devant et derrière.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';
import { EffectComposer } from '../three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from '../three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from '../three/examples/jsm/postprocessing/GTAOPass.js';

/** GTAO à demi-résolution qui ignore aussi le ciel, les nuages et les objets transparents. */
class HexaAOPass extends GTAOPass {
  setSize(w, h) { super.setSize(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))); }
  _overrideVisibility() {
    const cache = this._visibilityCache;
    this.scene.traverse((o) => {
      if (!o.visible) return;
      const m = o.material;
      if (o.isPoints || o.isLine || o.userData.noAO || (m && m.transparent && !o.userData.ao)) { o.visible = false; cache.push(o); }
    });
  }
}

/** Rayons de soleil : diffusion le long de la direction du soleil, seulement sur les zones très claires. */
const RaysShader = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 1.5) }, uStrength: { value: 0 }, uColor: { value: new THREE.Color(1, 0.9, 0.7) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uStrength; uniform vec3 uColor; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      if (uStrength < 0.005) { gl_FragColor = base; return; }
      vec2 d = (uSun - vUv); float L = length(d); d = d / max(L, 1e-4) * min(L, 0.9) / 24.0;
      vec2 uv = vUv; float w = 1.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < 24; i++) {
        uv += d;
        vec3 s = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
        float l = max(dot(s, vec3(0.333)) - 0.85, 0.0);
        acc += l * w; w *= 0.92;
      }
      gl_FragColor = vec4(base.rgb + uColor * acc * uStrength * 0.09, base.a);
    }`,
};

/** Flou de maquette : la distance de chaque pixel est celle du plan du sol sous son rayon (pas de texture de profondeur),
 *  le flou grandit avec l'écart au point visé : |1 − mise au point / distance|. */
const TiltShader = {
  uniforms: { tDiffuse: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
    uFocus: { value: 40 }, uPlaneY: { value: 0.3 }, uAmt: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos; uniform float uFocus, uPlaneY, uAmt; uniform vec2 uRes; varying vec2 vUv;
    void main(){
      vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
      vec3 dir = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
      float t = dir.y < -1e-4 ? (uPlaneY - uCamPos.y) / dir.y : 1e6;
      float r = uAmt * smoothstep(0.06, 0.8, abs(1.0 - uFocus / t)) * uRes.y * 0.017; // rayon du flou, en pixels
      vec4 base = texture2D(tDiffuse, vUv);
      if (r < 0.6) { gl_FragColor = base; return; }
      vec3 acc = base.rgb; vec2 px = r / uRes;
      for (int i = 1; i < 24; i++) { // disque en spirale (angle d'or)
        float a = float(i) * 2.39996, k = sqrt(float(i) / 23.0);
        acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * k * px).rgb;
      }
      gl_FragColor = vec4(acc / 24.0, base.a);
    }`,
};

const _v = new THREE.Color(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

const FinishShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
    uSat: { value: 1.08 }, uContrast: { value: 1.04 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0.08 },
    uVig: { value: 0.2 }, uGrain: { value: 0.025 }, uHeat: { value: 0 },
    uVeil: { value: new THREE.Color(1, 1, 1) }, uVeilAmt: { value: 0 }, uSplit: { value: 0.85 },
  },
  vertexShader: VERT,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uSat, uContrast, uTintAmt, uVig, uGrain, uHeat, uVeilAmt, uSplit; uniform vec3 uTint, uVeil; uniform vec2 uRes; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      // Ondulation de l'air chaud (déformation, pas de flou), plus forte en bas de l'écran
      vec2 uv = vUv;
      float hk = uHeat * (1.2 - vUv.y);
      uv.x += sin(vUv.y * 140.0 + uTime * 6.0) * 0.0011 * hk + sin(vUv.y * 61.0 - uTime * 3.7) * 0.0008 * hk;
      uv.y += cos(vUv.x * 90.0 + uTime * 4.3) * 0.0006 * hk;
      vec3 col = texture2D(tDiffuse, uv).rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      // Ombres violettes, lumières chaudes
      col = mix(col, col * vec3(0.84, 0.82, 1.2) + vec3(0.02, 0.008, 0.06), (1.0 - smoothstep(0.0, 0.45, l)) * uSplit);
      col = mix(col, col * vec3(1.05, 1.02, 0.9), smoothstep(0.5, 1.0, l) * uSplit);
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      col = mix(col, col * uTint * 1.12, uTintAmt);
      // Voile atmosphérique (sable, chaleur, froid), plus dense vers le haut de l'écran
      col = mix(col, uVeil, uVeilAmt * (0.75 + 0.35 * vUv.y));
      col *= 1.0 - uVig * smoothstep(0.08, 0.5, r2);
      float g = fract(sin(dot(floor(vUv * uRes) + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      col += g * uGrain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

export class PostFX {
  constructor(engine, q) {
    this.e = engine;
    this.q = q;
    this.build();
  }

  build() {
    const { renderer, scene, camera } = this.e;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer?.dispose?.();
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.q.msaa });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.ao = null;
    if (this.q.ao && this.aoEnabled !== false) {
      this.ao = new HexaAOPass(scene, camera, size.x, size.y);
      this.ao.output = GTAOPass.OUTPUT.Default;
      this.ao.blendIntensity = 0.85;
      this.ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12, distanceFallOff: 1 });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      this.composer.addPass(this.ao);
    }
    this.tilt = new ShaderPass(TiltShader);
    this.tilt.enabled = !!this.q.dof && this.dofEnabled !== false;
    this.composer.addPass(this.tilt);
    this.rays = new ShaderPass(RaysShader);
    this.rays.enabled = !!this.q.rays && this.raysEnabled !== false;
    this.composer.addPass(this.rays);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.55, 0.92);
    this.bloom.enabled = this.q.bloom;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(FinishShader);
    this.composer.addPass(this.finish);
    this.resize();
  }

  resize() {
    const { renderer } = this.e;
    const css = renderer.getSize(new THREE.Vector2());
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(css.x, css.y);
    const px = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.finish.uniforms.uRes.value.copy(px); this.tilt.uniforms.uRes.value.copy(px);
    this.dpr = renderer.getPixelRatio();
  }

  render(dt, t) {
    const amb = this.e.ambiance?.s;
    const fu = this.finish.uniforms;
    fu.uTime.value = t;
    if (amb) {
      this.bloom.strength = amb.bloom;
      fu.uSat.value = amb.sat;
      fu.uTint.value.copy(amb.tint);
      const W = this.e.weather?.s;
      fu.uHeat.value = W?.heat ?? 0;
      if (W) {
        const dust = W.dust, heat = W.heat, frost = W.frost, n = amb.night;
        const amt = dust * 0.42 + heat * 0.07 + frost * 0.06;
        fu.uVeil.value.setRGB(0, 0, 0)
          .add(_v.setRGB(0.86, 0.64, 0.4).multiplyScalar(dust))
          .add(_v.setRGB(1, 0.95, 0.82).multiplyScalar(heat))
          .add(_v.setRGB(0.88, 0.94, 1).multiplyScalar(frost))
          .multiplyScalar(1 / Math.max(0.001, dust + heat + frost) * (1 - n * 0.7));
        fu.uVeilAmt.value = amt;
      }
      this.e.renderer.toneMappingExposure = amb.exp;
      // Rayons : projetés depuis la direction du soleil (point de fuite hors écran)
      if (this.rays.enabled) {
        const amb2 = this.e.ambiance, rig = this.e.rig, cam = this.e.camera;
        const sd = amb2.sunDir, tg = rig.target;
        _a.set(tg.x, tg.y, tg.z).project(cam); _b.set(tg.x + sd.x * 10, tg.y, tg.z + sd.z * 10).project(cam);
        let dx = _b.x - _a.x, dy = _b.y - _a.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        this.rays.uniforms.uSun.value.set(0.5 + dx * 1.4, 0.5 + dy * 1.4);
        const golden = Math.max(0, 1 - Math.abs(amb2.hour - 17.8) / 2.5) + Math.max(0, 1 - Math.abs(amb2.hour - 7) / 2.2);
        const haze = (W ? W.fog * 0.8 + W.dust * 0.5 : 0) + (U.uHFog?.value || 0) * 0.6;
        const clouds = W ? W.cloud : 0;
        this.rays.uniforms.uStrength.value = (1 - amb.night) * (0.25 + golden * 0.7) * (0.5 + haze) * (1 - clouds * 0.7);
        this.rays.uniforms.uColor.value.copy(amb.sun);
      }
    }
    if (this.tilt.enabled) {
      const tu = this.tilt.uniforms, cam = this.e.camera, rig = this.e.rig;
      tu.uInvProj.value.copy(cam.projectionMatrixInverse); tu.uCamWorld.value.copy(cam.matrixWorld); tu.uCamPos.value.copy(cam.position);
      tu.uFocus.value = cam.position.distanceTo(rig.target); tu.uPlaneY.value = rig.target.y;
      tu.uAmt.value = this.dofAmount ?? 1;
    }
    this.composer.render(dt);
  }
}

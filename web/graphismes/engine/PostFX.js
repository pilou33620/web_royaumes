// ─────────────────────────────────────────────────────────────
//  Post-traitement : occlusion ambiante (GTAO, qualités Haute/Ultra), arêtes en espace écran (qualité edges), rayons de soleil,
//  halo (bloom), tonemapping, puis finition : saturation, teinte d'ambiance,
//  voile (sable/chaleur/froid), vignette, grain.
//  Flou de maquette (objectif à bascule) : net autour du point visé, flou devant et derrière.
//  Passes regroupées : une passe normales + profondeur pour l'occlusion et les arêtes, flou et rayons ensemble, sortie et finition ensemble.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, CHALEUR } from './shared.js';
import { EffectComposer } from '../three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from '../three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from '../three/examples/jsm/postprocessing/GTAOPass.js';
import { Pass, FullScreenQuad } from '../three/examples/jsm/postprocessing/Pass.js';

/** Rendu secondaire de la scène (G-buffer) : ombres et matrices sont déjà à jour pour cette image (rendu principal), pas recalculées. */
function secondaire(renderer, scene, f) {
  const sm = renderer.shadowMap, au = sm.autoUpdate, mw = scene.matrixWorldAutoUpdate;
  sm.autoUpdate = false; scene.matrixWorldAutoUpdate = false; f(); sm.autoUpdate = au; scene.matrixWorldAutoUpdate = mw;
}

/** Le rendu de la scène dans la seule cible multiéchantillonnée, puis recopié (résolu) dans la chaîne, dont les cibles n'ont ni MSAA ni profondeur. */
class MSAARenderPass extends RenderPass {
  constructor(scene, camera, ms, copie) { super(scene, camera); this.ms = ms; this.copie = copie; }
  setSize(w, h) { this.ms.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer) { super.render(renderer, writeBuffer, this.ms); this.copie.render(renderer, readBuffer, this.ms); }
  dispose() { this.ms.dispose(); super.dispose(); }
}

/** GTAO à demi-résolution, sur les normales et la profondeur de GBufferPass (qui ignore le ciel, les nuages et les objets transparents). */
class HexaAOPass extends GTAOPass {
  setSize(w, h) { super.setSize(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))); }
}
/** Arêtes en espace écran : courbure des normales (« cavité ») ; saillantes éclaircies, rentrantes assombries, rien sur le fond ni sur le
 *  feuillage (alpha nul dans GBufferPass), estompées au-delà de la mise au point (uFoc) pour ne pas cerner tout le décor lointain. */
const EdgeShader = {
  uniforms: { tDiffuse: { value: null }, tNormal: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
    uNear: { value: 0.5 }, uFar: { value: 1000 }, uPx: { value: 2 }, uHi: { value: 0.55 }, uLo: { value: 0.45 }, uFoc: { value: 20 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `#include <packing>
    uniform sampler2D tDiffuse, tNormal, tDepth; uniform vec2 uTexel; uniform float uNear, uFar, uPx, uHi, uLo, uFoc; varying vec2 vUv;
    vec4 N(vec2 uv){ vec4 n = texture2D(tNormal, uv); return vec4(n.xyz * 2.0 - 1.0, step(0.5, n.a)); } // w = 0 : feuillage ou vide
    float D(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 ox = vec2(uTexel.x * uPx, 0.0), oy = vec2(0.0, uTexel.y * uPx);
      vec4 c = N(vUv), l = N(vUv - ox), r = N(vUv + ox), d = N(vUv - oy), u = N(vUv + oy);
      if (c.w * l.w * r.w * d.w * u.w < 0.5) { gl_FragColor = base; return; }
      float dc = D(vUv), dl = D(vUv - ox), dr = D(vUv + ox), dd = D(vUv - oy), du = D(vUv + oy);
      float curv = (r.x - l.x) + (u.y - d.y); // > 0 saillant, < 0 rentrant
      // une discontinuité de profondeur (silhouette) ne compte que du côté du premier plan, en liseré plus faible
      float jump = max(max(abs(dl - dc), abs(dr - dc)), max(abs(dd - dc), abs(du - dc))) / dc;
      float sil = smoothstep(0.004, 0.012, jump);
      float front = step(dc, min(min(dl, dr), min(dd, du)) + 0.0005 * dc);
      curv *= 1.0 - sil * (1.0 - 0.5 * front);
      if (sil > 0.5 && front > 0.5) curv = max(curv, 0.6);
      float far = 1.0 - smoothstep(uFoc * 1.1, uFoc * 2.2, dc);
      float hi = clamp(curv, 0.0, 1.0) * uHi * far, lo = clamp(-curv, 0.0, 1.0) * uLo * far;
      gl_FragColor = vec4((base.rgb * (1.0 + hi) + hi * 0.05) * (1.0 - lo), base.a);
    }`,
};

/** Normales + profondeur de la scène (pleine résolution), une fois par image pour l'occlusion ambiante et les arêtes (au lieu d'une passe
 *  chacune). Le feuillage y garde ses normales (l'occlusion les lit) avec un alpha nul (les arêtes l'ignorent). */
class GBufferPass extends Pass {
  constructor(engine) {
    super();
    this.needsSwap = false;
    this.e = engine;
    this.rt = new THREE.WebGLRenderTarget(1, 1); // (normales en RGBA8 : moitié moins de mémoire que HalfFloat, même rendu)
    this.rt.depthTexture = new THREE.DepthTexture(1, 1);
    this.nMat = new THREE.MeshNormalMaterial();
    this.flag = new THREE.MeshNormalMaterial({ opacity: 0, blending: THREE.NoBlending }); // feuillage : normales, alpha 0 écrit tel quel
    this._cache = []; this._c = new THREE.Color();
  }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(renderer) {
    const { scene, camera } = this.e, veg = this.e.vegetation?.group, cache = this._cache;
    scene.traverse((o) => {
      if (!o.visible) return;
      const m = o.material;
      if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (m && m.transparent && !o.userData.ao)) { o.visible = false; cache.push(o, null); return; }
      if (o.isMesh) { let p = o; while (p && p !== veg) p = p.parent; cache.push(o, m); o.material = p || m?.userData.vent ? this.flag : this.nMat; } // (ce que le vent balance : pas d'arêtes, elles resteraient en place)
    });
    const bg = scene.background, fog = scene.fog, cc = renderer.getClearColor(this._c), ca = renderer.getClearAlpha();
    scene.background = null; scene.fog = null;
    renderer.setRenderTarget(this.rt); renderer.setClearColor(0x000000, 0); renderer.clear(); secondaire(renderer, scene, () => renderer.render(scene, camera));
    renderer.setClearColor(cc, ca); scene.background = bg; scene.fog = fog;
    for (let i = 0; i < cache.length; i += 2) { if (cache[i + 1] === null) cache[i].visible = true; else cache[i].material = cache[i + 1]; }
    cache.length = 0;
  }
  dispose() { this.rt.depthTexture.dispose(); this.rt.dispose(); this.nMat.dispose(); this.flag.dispose(); }
}

/** La passe des arêtes : EdgeShader sur l'image, avec les normales et la profondeur de GBufferPass. */
class EdgePass extends Pass {
  constructor(engine, gb) {
    super();
    this.e = engine; this.gb = gb;
    this.q = new FullScreenQuad(new THREE.ShaderMaterial(EdgeShader));
    this.u = this.q.material.uniforms;
  }
  setSize(w, h) { this.u.uTexel.value.set(1 / w, 1 / h); }
  render(renderer, writeBuffer, readBuffer) {
    const { camera } = this.e, u = this.u;
    u.tDiffuse.value = readBuffer.texture; u.tNormal.value = this.gb.rt.texture; u.tDepth.value = this.gb.rt.depthTexture;
    u.uNear.value = camera.near; u.uFar.value = camera.far; u.uPx.value = Math.max(1, renderer.getPixelRatio() * 0.75);
    u.uFoc.value = camera.position.distanceTo(this.e.rig.target);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.q.render(renderer);
  }
  dispose() { this.q.material.dispose(); this.q.dispose(); }
}
/** Flou de maquette et rayons de soleil, en une passe (une image plein écran de moins à écrire et relire).
 *  Flou : la distance de chaque pixel est celle du plan du sol sous son rayon (pas de texture de profondeur), le flou grandit avec l'écart
 *  au point visé : |1 − mise au point / distance| (uAmt 0 : coupé). Rayons : ajoutés d'après l'image de FxPass (uStrength 0 : coupés). */
const FxShader = {
  uniforms: { tDiffuse: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
    uFocus: { value: 40 }, uPlaneY: { value: 0.3 }, uAmt: { value: 0 }, uPoints: { value: 24 }, uRes: { value: new THREE.Vector2(1, 1) },
    tRayons: { value: null }, uStrength: { value: 0 }, uColor: { value: new THREE.Color(1, 0.9, 0.7) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos, uColor; uniform float uFocus, uPlaneY, uAmt, uStrength, uPoints;
    uniform vec2 uRes; uniform sampler2D tRayons; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;
      if (uAmt > 0.0) {
        vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        vec3 dir = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
        float t = dir.y < -1e-4 ? (uPlaneY - uCamPos.y) / dir.y : 1e6;
        float r = uAmt * smoothstep(0.06, 0.8, abs(1.0 - uFocus / t)) * uRes.y * 0.017; // rayon du flou, en pixels
        if (r >= 0.6) {
          vec3 acc = col; vec2 px = r / uRes;
          for (int i = 1; i < 160; i++) { // disque en spirale (angle d'or) ; uPoints : 24 en jeu, plus pour un film (un grand flou à 24 points ondule)
            if (float(i) >= uPoints) break; float a = float(i) * 2.39996, k = sqrt(float(i) / (uPoints - 1.0));
            acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * k * px).rgb;
          }
          col = acc / uPoints;
        }
      }
      if (uStrength >= 0.005) col += uColor * texture2D(tRayons, vUv).r * uStrength * 0.055;
      gl_FragColor = vec4(col, base.a);
    }`,
};
/** Les rayons de soleil : diffusion le long de la direction du soleil, seulement sur les zones très claires de l'image non floutée. Un halo flou, calculé à
 *  demi-taille d'après ses clartés à demi-taille : en pleine taille, ses 24 lectures éparpillées par pixel prenaient à elles seules un quart de l'image. */
const CLARTE = `uniform sampler2D tDiffuse; uniform vec2 uPas; varying vec2 vUv;
    float l(vec2 o){ return clamp(dot(texture2D(tDiffuse, vUv + o * uPas).rgb, vec3(0.333)) - 0.85, 0.0, 0.4); } // (plafonné : un seul éclat de soleil sur l'eau jetait un faisceau blanc sur toute l'image)
    void main(){ gl_FragColor = vec4((l(vec2(-0.5)) + l(vec2(0.5)) + l(vec2(-0.5, 0.5)) + l(vec2(0.5, -0.5))) * 0.25, 0.0, 0.0, 1.0); }`;
const RAYONS = `uniform sampler2D tDiffuse; uniform vec2 uSun; varying vec2 vUv;
    void main(){
        vec2 d = (uSun - vUv); float L = length(d); d = d / max(L, 1e-4) * min(L, 0.9) / 24.0;
        vec2 uv = vUv + d * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); // départ tramé par pixel : pas de bandes
        float w = 1.0, acc = 0.0;
        for (int i = 0; i < 24; i++) { uv += d; acc += texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).r * w; w *= 0.92; }
        gl_FragColor = vec4(acc, 0.0, 0.0, 1.0);
    }`;
class FxPass extends ShaderPass {
  constructor() {
    super(FxShader);
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false }), q = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: FxShader.vertexShader, fragmentShader }));
    this.clair = rt(); this.rayons = rt(); this.uniforms.tRayons.value = this.rayons.texture;
    this.qc = q({ tDiffuse: { value: null }, uPas: { value: new THREE.Vector2() } }, CLARTE); this.qr = q({ tDiffuse: { value: this.clair.texture }, uSun: { value: new THREE.Vector2(0.5, 1.5) } }, RAYONS);
    this.soleil = this.qr.material.uniforms.uSun.value;
  }
  setSize(w, h) { this.qc.material.uniforms.uPas.value.set(1 / w, 1 / h); for (const t of [this.clair, this.rayons]) t.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  render(renderer, writeBuffer, readBuffer, ...a) {
    if (this.uniforms.uStrength.value >= 0.005) {
      this.qc.material.uniforms.tDiffuse.value = readBuffer.texture;
      renderer.setRenderTarget(this.clair); this.qc.render(renderer); renderer.setRenderTarget(this.rayons); this.qr.render(renderer);
    }
    super.render(renderer, writeBuffer, readBuffer, ...a);
  }
  dispose() { super.dispose(); this.clair.dispose(); this.rayons.dispose(); for (const q of [this.qc, this.qr]) { q.material.dispose(); q.dispose(); } }
}

const _v = new THREE.Color(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Les réglages de la finition : saturation, contraste, teinte d'ambiance, voile, vignette, grain. */
const FINITION = {
  uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
  uSat: { value: 1.08 }, uContrast: { value: 1.06 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0.08 },
  uVig: { value: 0.22 }, uGrain: { value: 0.012 },
  uVeil: { value: new THREE.Color(1, 1, 1) }, uVeilAmt: { value: 0 }, uSplit: { value: 0.35 },
};

/** La sortie de three.js (tonemapping, sRGB) suivie de la finition, dans le même shader : une image plein écran de moins à écrire et relire. */
class FinishPass extends OutputPass {
  constructor() {
    super();
    Object.assign(this.uniforms, THREE.UniformsUtils.clone(FINITION));
    const f = this.material.fragmentShader, MAIN = 'void main() {', fin = f.lastIndexOf('}');
    if (!f.includes(MAIN)) throw new Error('[PostFX] OutputShader de three.js inattendu : finition impossible');
    this.material.fragmentShader = f.slice(0, fin).replace(MAIN, `uniform float uTime, uSat, uContrast, uTintAmt, uVig, uGrain, uVeilAmt, uSplit; uniform vec3 uTint, uVeil; uniform vec2 uRes;
      ${MAIN}`) + `
      vec3 col = gl_FragColor.rgb;
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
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
    }`;
  }
}

export class PostFX {
  constructor(engine, q) {
    this.e = engine;
    this.q = q;
    this.build();
  }

  build() {
    const { renderer, scene, camera } = this.e;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    for (const p of this.composer?.passes || []) p.dispose(); // (les cibles de rendu des passes : un changement de réglage les refait)
    this.composer?.dispose?.();
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, depthBuffer: !this.q.msaa }));
    this.composer.addPass(this.q.msaa ? new MSAARenderPass(scene, camera, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.q.msaa }), this.composer.copyPass)
      : new RenderPass(scene, camera));
    const ao = this.q.ao && this.aoEnabled !== false, edges = this.q.edges && this.edgesEnabled !== false;
    const gb = ao || edges ? new GBufferPass(this.e) : null;
    if (gb) this.composer.addPass(gb);
    this.ao = null;
    if (ao) {
      this.ao = new HexaAOPass(scene, camera, size.x, size.y, { depthTexture: gb.rt.depthTexture, normalTexture: gb.rt.texture });
      this.ao.output = GTAOPass.OUTPUT.Default;
      this.ao.blendIntensity = 1.0;
      this.ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12, distanceFallOff: 1 });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      this.composer.addPass(this.ao);
    }
    this.edge = edges ? new EdgePass(this.e, gb) : null;
    if (this.edge) this.composer.addPass(this.edge);
    this.dofOn = !!this.q.dof && this.dofEnabled !== false;
    this.raysOn = !!this.q.rays && this.raysEnabled !== false;
    this.fx = new FxPass();
    this.fx.enabled = this.dofOn || this.raysOn;
    this.composer.addPass(this.fx);
    this.bloom = this.q.bloom ? new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.55, 0.92) : null; // (coupé : pas de cibles)
    if (this.bloom) this.composer.addPass(this.bloom);
    this.finish = new FinishPass();
    this.composer.addPass(this.finish);
    this.resize();
  }

  resize() {
    const { renderer } = this.e;
    const css = renderer.getSize(new THREE.Vector2());
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(css.x, css.y);
    const px = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.finish.uniforms.uRes.value.copy(px); this.fx.uniforms.uRes.value.copy(px);
    this.dpr = renderer.getPixelRatio();
  }

  render(dt, t) {
    const amb = this.e.ambiance?.s;
    const fu = this.finish.uniforms;
    fu.uTime.value = t;
    if (amb) {
      if (this.bloom) this.bloom.strength = amb.bloom;
      fu.uSat.value = amb.sat;
      fu.uTint.value.copy(amb.tint);
      const W = this.e.weather?.s;
      if (W) {
        const dust = W.dust, heat = W.heat * CHALEUR, frost = W.frost, n = amb.night;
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
      let fort = 0;
      if (this.raysOn) {
        const amb2 = this.e.ambiance, rig = this.e.rig, cam = this.e.camera;
        const sd = amb2.sunDir, tg = rig.target;
        _a.set(tg.x, tg.y, tg.z).project(cam); _b.set(tg.x + sd.x * 10, tg.y, tg.z + sd.z * 10).project(cam);
        let dx = _b.x - _a.x, dy = _b.y - _a.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        this.fx.soleil.set(0.5 + dx * 1.4, 0.5 + dy * 1.4);
        const golden = Math.max(0, 1 - Math.abs(amb2.hour - 17.8) / 2.5) + Math.max(0, 1 - Math.abs(amb2.hour - 7) / 2.2);
        const haze = (W ? W.fog * 0.8 + W.dust * 0.5 : 0) + (U.uHFog?.value || 0) * 0.6;
        const clouds = W ? W.cloud : 0;
        fort = (1 - amb.night) * (0.25 + golden * 0.7) * (0.5 + haze) * (1 - clouds * 0.7);
        this.fx.uniforms.uColor.value.copy(amb.sun);
      }
      this.fx.uniforms.uStrength.value = fort;
    }
    const xu = this.fx.uniforms;
    xu.uAmt.value = this.dofOn ? this.dofAmount ?? 1 : 0;
    this.fx.enabled = xu.uAmt.value > 0 || xu.uStrength.value >= 0.005; // (rien à faire : la passe n'est pas dessinée)
    if (xu.uAmt.value > 0) {
      const cam = this.e.camera, rig = this.e.rig;
      xu.uInvProj.value.copy(cam.projectionMatrixInverse); xu.uCamWorld.value.copy(cam.matrixWorld); xu.uCamPos.value.copy(cam.position);
      xu.uFocus.value = cam.position.distanceTo(rig.target); xu.uPlaneY.value = rig.target.y;
    }
    this.composer.render(dt);
  }
}

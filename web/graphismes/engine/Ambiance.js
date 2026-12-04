// ─────────────────────────────────────────────────────────────
//  Ambiances lumineuses et cycle jour/nuit.
//  Chaque image-clé (heure) fixe ciel, brume, soleil, lumière d'ambiance, eau, étalonnage.
//  L'état interpolé (this.s) est lu par l'eau, les nuages, les fumées et le post-traitement.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';
import { clamp, lerp, smoothstep } from './noise.js';

const K = (h, o) => ({ h, ...o });
export const KEYS = [
  K(0,  { zen: 0x100c3a, hor: 0x3a2c8c, fog: 0x3a2f8a, sun: 0x8c9cff, sunI: 0.95, hs: 0x7a70e8, hg: 0x2a1e5c, hi: 1.5, deep: 0x141c66, shal: 0x2d58a8, night: 1, bloom: 0.85, tint: 0x9088ff, sat: 1.25, exp: 1.2 }),
  K(5,  { zen: 0x5d62b4, hor: 0xd59cc2, fog: 0xd3a2c6, sun: 0xff9e86, sunI: 1.3, hs: 0xd6a8d8, hg: 0x553a66, hi: 1.1, deep: 0x34509e, shal: 0x6fc8d2, night: 0.5, bloom: 0.55, tint: 0xffb0d0, sat: 1.08, exp: 1.0 }),
  K(7,  { zen: 0x9fb2e6, hor: 0xf8c6d8, fog: 0xf6c0d6, sun: 0xffc4a2, sunI: 2.4, hs: 0xf8c8e4, hg: 0x7a5a70, hi: 1.2, deep: 0x2f62b0, shal: 0x7fd8d2, night: 0.04, bloom: 0.5, tint: 0xffc0dc, sat: 1.06, exp: 1.0, haze: 0.28 }),
  K(10, { zen: 0x3f8eea, hor: 0xa8ccf4, fog: 0x9cc6f2, sun: 0xffecc8, sunI: 3.0, hs: 0xc6c8ff, hg: 0xb0a8a0, hi: 1.9, deep: 0x1d60b8, shal: 0x5cd8d0, night: 0, bloom: 0.3, tint: 0xe2ecff, sat: 1.08, exp: 1.0, haze: 0.4 }),
  K(13, { zen: 0x2f80ea, hor: 0xbcdcf8, fog: 0xd8e8f6, sun: 0xfff2d2, sunI: 3.0, hs: 0xccccff, hg: 0xb8b0a6, hi: 2.0, deep: 0x1a5fb6, shal: 0x58dccf, night: 0, bloom: 0.28, tint: 0xffffff, sat: 1.05, exp: 1.0 }),
  K(17, { zen: 0x8fa8d8, hor: 0xffd88c, fog: 0xffd488, sun: 0xffb040, sunI: 3.3, hs: 0xd0b0ff, hg: 0xa08878, hi: 1.6, deep: 0x5458c4, shal: 0x86b8d8, night: 0, bloom: 0.5, tint: 0xffd488, sat: 1.2, exp: 1.0, haze: 0.3 }),
  K(19, { zen: 0x6a6ab8, hor: 0xf5a98a, fog: 0xe8a890, sun: 0xff8a5a, sunI: 1.8, hs: 0xe8a8b8, hg: 0x5a3a58, hi: 1.05, deep: 0x3a64a8, shal: 0x6cc4cc, night: 0.3, bloom: 0.6, tint: 0xffb8a0, sat: 1.12, exp: 1.0 }),
  K(21, { zen: 0x2c2c86, hor: 0x7466c8, fog: 0x7060c8, sun: 0xb07aff, sunI: 0.9, hs: 0x9080f0, hg: 0x2c2458, hi: 1.3, deep: 0x1e2a82, shal: 0x3a6ab8, night: 0.85, bloom: 0.75, tint: 0xa090ff, sat: 1.22, exp: 1.12 }),
];
KEYS.push({ ...KEYS[0], h: 24 });

/** Préréglages proposés dans l'interface (heure correspondante). */
export const PRESETS = [
  { id: 'aube', name: 'Aube rose', hour: 7 },
  { id: 'matin', name: 'Matin', hour: 10 },
  { id: 'midi', name: 'Midi', hour: 13 },
  { id: 'dore', name: 'Doré', hour: 17.3 },
  { id: 'coucher', name: 'Coucher', hour: 19.2 },
  { id: 'crepuscule', name: 'Crépuscule', hour: 21 },
  { id: 'nuit', name: 'Nuit', hour: 0.5 },
];

const COLOR_KEYS = ['zen', 'hor', 'fog', 'sun', 'hs', 'hg', 'deep', 'shal', 'tint'];
const NUM_KEYS = ['sunI', 'hi', 'night', 'bloom', 'sat', 'exp', 'haze']; // haze : voile d'air (lointains noyés dans la couleur de la brume)

export class Ambiance {
  constructor(engine) {
    this.e = engine;
    this.hour = 17.3;
    this.speed = 0;           // heures de jeu par seconde réelle (0 = figé)
    this.s = {};
    for (const k of COLOR_KEYS) this.s[k] = new THREE.Color();
    this.sunDir = new THREE.Vector3();

    const scene = engine.scene;
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 6;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445544, 1.2);
    scene.add(this.hemi);
    scene.fog = new THREE.Fog(0xffffff, 40, 160);
    scene.background = new THREE.Color(0xbfd8f0);

    // Dôme de ciel en dégradé + halo solaire
    this.skyU = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSun: { value: new THREE.Color() } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uZen, uHor, uSun, uSunDir; varying vec3 vDir;
        void main(){ vec3 d = normalize(vDir);
          float h = smoothstep(-0.02, 0.32, d.y);
          vec3 c = mix(uHor, uZen, pow(h, 0.6));
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          c += uSun * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.18);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; sky.userData.noAO = true;
    this.sky = sky; scene.add(sky);
    this.flash = 0;
    this.update(0);
  }

  setHour(h) { this.hour = ((h % 24) + 24) % 24; }
  setShadowSize(n) { this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }

  /** Nom de l'ambiance la plus proche (pour l'affichage). */
  label() {
    let best = PRESETS[0], bd = 99;
    for (const p of PRESETS) { const d = Math.min(Math.abs(p.hour - this.hour), 24 - Math.abs(p.hour - this.hour)); if (d < bd) { bd = d; best = p; } }
    return best.name;
  }

  interpolate() {
    const h = this.hour;
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = clamp((h - a.h) / (b.h - a.h), 0, 1);
    const st = t * t * (3 - 2 * t);
    const ca = new THREE.Color(), cb = new THREE.Color();
    for (const k of COLOR_KEYS) this.s[k].copy(ca.setHex(a[k])).lerp(cb.setHex(b[k]), st);
    for (const k of NUM_KEYS) this.s[k] = lerp(a[k] ?? 0, b[k] ?? 0, st);
  }

  update(dt) {
    if (this.speed) this.setHour(this.hour + dt * this.speed);
    this.interpolate();
    const s = this.s, e = this.e, W = e.weather?.s || { cloud: 0, fog: 0, rain: 0, snow: 0, dust: 0, heat: 0, frost: 0 };
    const rig = e.rig;

    // Direction du soleil (jour) / de la lune (nuit)
    const dayT = (this.hour - 6) / 12;
    const elev = 0.12 + Math.max(0, Math.sin(dayT * Math.PI)) * 0.68; // soleil assez bas : ombres longues
    const az = dayT * Math.PI + 0.6;
    const dayDir = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev) * 0.6 + 0.4).normalize();
    const moonDir = new THREE.Vector3(-0.45, 0.75, -0.35).normalize();
    this.sunDir.copy(dayDir).lerp(moonDir, clamp((s.night - 0.3) / 0.6, 0, 1)).normalize();

    // Effets de la météo : ciel couvert = moins de soleil, couleurs grisées
    const overcast = clamp(W.cloud * 0.75 + W.rain * 0.4, 0, 1);
    const grey = new THREE.Color().setRGB(0.55, 0.58, 0.64).multiplyScalar(1 - s.night * 0.8);
    s.fog.lerp(grey, overcast * 0.6);
    s.hor.lerp(grey, overcast * 0.6);
    s.zen.lerp(grey, overcast * 0.7);
    s.sat *= 1 - overcast * 0.25;
    s.exp *= 1 - overcast * 0.12;
    s.tint.lerp(new THREE.Color(0.8, 0.86, 1), overcast * 0.6);
    // Sable : tout vire à l'ocre ; canicule : lumière blanche et chaude ; gel : teinte froide
    const dust = W.dust || 0, heat = W.heat || 0, frost = W.frost || 0;
    if (dust > 0.01) {
      const sand = new THREE.Color(0xd9a066).multiplyScalar(1 - s.night * 0.75);
      s.fog.lerp(sand, dust * 0.8); s.hor.lerp(sand, dust * 0.8); s.zen.lerp(sand, dust * 0.55);
      s.tint.lerp(new THREE.Color(1, 0.8, 0.55), dust * 0.6); s.sunI *= 1 - dust * 0.45;
    }
    if (heat > 0.01) {
      s.tint.lerp(new THREE.Color(1, 0.9, 0.72), heat * 0.5); s.sunI *= 1 + heat * 0.18; s.exp *= 1 + heat * 0.05; s.sat *= 1 - heat * 0.06;
      s.fog.lerp(new THREE.Color(0xf4e2c0), heat * 0.35); s.hor.lerp(new THREE.Color(0xf4e2c0), heat * 0.3);
    }
    if (frost > 0.01) { s.tint.lerp(new THREE.Color(0.82, 0.9, 1), frost * 0.55); s.sat *= 1 - frost * 0.12; s.fog.lerp(new THREE.Color(0xdde9f5).multiplyScalar(1 - s.night * 0.7), frost * 0.4); }

    // Lueur d'aurore : teinte verte/violette qui pulse doucement sur toute la carte
    const au = (W.aurora || 0) * (0.75 + 0.25 * Math.sin(e.time * 0.4));
    if (au > 0.01) {
      s.hs.lerp(new THREE.Color(0.25, 1, 0.6), au * 0.2); s.hg.lerp(new THREE.Color(0.6, 0.35, 1), au * 0.12);
      s.tint.lerp(new THREE.Color(0.6, 1, 0.85), au * 0.16);
      s.hi *= 1 + au * 0.06;
    }

    // Lumières
    const flash = this.flash; this.flash = Math.max(0, this.flash - dt * 4);
    this.sun.color.copy(s.sun);
    this.sun.intensity = s.sunI * (1 - overcast * 0.85) + flash * 2;
    this.hemi.color.copy(s.hs).lerp(grey, overcast * 0.3);
    this.hemi.groundColor.copy(s.hg);
    this.hemi.intensity = s.hi * (1 - overcast * 0.3) + flash * 6;

    // Ombres qui suivent la caméra (cadre accroché à la grille de texels pour éviter le scintillement)
    const tgt = rig ? rig.target : new THREE.Vector3();
    const half = clamp((rig ? rig.dist : 40) * 0.95, 14, 70);
    const sc = this.sun.shadow.camera;
    if (sc.right !== half) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 260; sc.updateProjectionMatrix(); }
    const texel = (2 * half) / this.sun.shadow.mapSize.x;
    const tx = Math.round(tgt.x / texel) * texel, tz = Math.round(tgt.z / texel) * texel;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + this.sunDir.x * 120, this.sunDir.y * 120, tz + this.sunDir.z * 120);
    this.sun.target.updateMatrixWorld();

    // Ciel + brouillard
    this.skyU.uZen.value.copy(s.zen); this.skyU.uHor.value.copy(s.hor);
    this.skyU.uSun.value.copy(s.sun).multiplyScalar(1 - overcast);
    this.skyU.uSunDir.value.copy(dayDir);
    U.uSunDir.value.copy(this.sunDir);
    if (rig) { this.sky.position.copy(rig.cam.position); this.sky.scale.setScalar(rig.cam.far * 0.9); }
    const fog = e.scene.fog;
    fog.color.copy(s.fog);
    e.scene.background.copy(s.hor);
    const d = rig ? rig.dist : 40;
    const thick = clamp(W.fog * 0.8 + W.rain * 0.3 + W.snow * 0.4 + (W.dust || 0) * 0.3 + s.haze, 0, 1);
    // Vue rasante : on dégage l'horizon (le brouillard recule, le ciel et les nuages apparaissent)
    const low = rig ? 1 - smoothstep(0.12, 0.5, rig.pitch()) : 0;
    this.low = low;
    fog.near = lerp(d * lerp(0.95, 0.35, thick), lerp(30, 8, thick), low);
    fog.far = lerp(d * lerp(3.4, 1.5, thick) + 30, lerp(190, 45, thick), low);

    // Eau
    const wu = e.terrain?.waterUniforms;
    if (wu) {
      wu.uDeep.value.copy(s.deep).lerp(grey, overcast * 0.3);
      wu.uShallow.value.copy(s.shal);
      wu.uSky.value.copy(s.hor).lerp(new THREE.Color(0.3, 1, 0.65), au * 0.4); // reflets d'aurore sur l'eau
      wu.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.45 * (1 - s.night * 0.9));
      wu.uWave.value = 0.7 + (e.weather?.s.wind ?? 0.4) * 1.2;
    }
    U.uNight.value = s.night;
    // Brume de vallée : forte à l'aube, présente la nuit, renforcée par la brume / la pluie
    const h = this.hour;
    const dawnMist = Math.max(0, 1 - Math.abs(h - 6.6) / 2.6);
    U.uHFog.value = clamp(0.22 + dawnMist * 0.18 + s.night * 0.12 + (W.fog || 0) * 0.55 + (W.rain || 0) * 0.12 - (W.heat || 0) * 0.15 - (W.dust || 0) * 0.1, 0, 1);
    U.uHFogTop.value = 1.0 + (W.fog || 0) * 0.9 + dawnMist * 0.8; // à l'aube, la brume monte jusqu'aux plateaux
    U.uHFog.value *= 1 - (this.low || 0) * 0.75 * (1 - (W.fog || 0));
  }
}

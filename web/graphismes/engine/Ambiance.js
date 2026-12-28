// ─────────────────────────────────────────────────────────────
//  Ambiances lumineuses et cycle jour/nuit.
//  Chaque image-clé (heure) fixe ciel, brume, soleil, lumière d'ambiance, eau, étalonnage.
//  L'état interpolé (this.s) est lu par l'eau, les nuages, les fumées et le post-traitement.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, CHALEUR } from './shared.js';
import { clamp, lerp, smoothstep } from './noise.js';

const K = (h, o) => ({ h, ...o });
// exp : exposition pour le tonemapping ACES (Engine) ; sat : saturation (ACES ternit un peu verts et ocres)
export const KEYS = [
  K(0,  { zen: 0x100c3a, hor: 0x3a2c8c, fog: 0x3a2f8a, sun: 0x8c9cff, sunI: 0.95, hs: 0x7a70e8, hg: 0x2a1e5c, hi: 1.5, deep: 0x141c66, shal: 0x2d58a8, night: 1, bloom: 0.85, tint: 0x9088ff, sat: 1.34, exp: 0.86 }),
  K(5,  { zen: 0x5d62b4, hor: 0xd59cc2, fog: 0xd3a2c6, sun: 0xff9e86, sunI: 1.3, hs: 0xd6a8d8, hg: 0x553a66, hi: 1.1, deep: 0x34509e, shal: 0x6fc8d2, night: 0.5, bloom: 0.55, tint: 0xffb0d0, sat: 1.16, exp: 0.72 }),
  K(7,  { zen: 0x9fb2e6, hor: 0xf8c6d8, fog: 0xf6c0d6, sun: 0xffc4a2, sunI: 2.4, hs: 0xf8c8e4, hg: 0x7a5a70, hi: 1.2, deep: 0x2f62b0, shal: 0x7fd8d2, night: 0.04, bloom: 0.5, tint: 0xffc0dc, sat: 1.13, exp: 0.72, haze: 0.28 }),
  K(10, { zen: 0x3f8eea, hor: 0xa8ccf4, fog: 0x9cc6f2, sun: 0xffecc8, sunI: 3.0, hs: 0xc6c8ff, hg: 0xb0a8a0, hi: 1.9, deep: 0x1d60b8, shal: 0x5cd8d0, night: 0, bloom: 0.3, tint: 0xe2ecff, sat: 1.16, exp: 0.72, haze: 0.4 }),
  K(13, { zen: 0x2f80ea, hor: 0xbcdcf8, fog: 0xd8e8f6, sun: 0xfff2d2, sunI: 3.0, hs: 0xccccff, hg: 0xb8b0a6, hi: 2.0, deep: 0x1a5fb6, shal: 0x58dccf, night: 0, bloom: 0.28, tint: 0xffffff, sat: 1.12, exp: 0.72 }),
  K(17, { zen: 0x8fa8d8, hor: 0xffd88c, fog: 0xffd488, sun: 0xffb040, sunI: 3.3, hs: 0xd0b0ff, hg: 0xa08878, hi: 1.6, deep: 0x5458c4, shal: 0x86b8d8, night: 0, bloom: 0.5, tint: 0xffd488, sat: 1.28, exp: 0.72, haze: 0.3 }),
  K(19, { zen: 0x6a6ab8, hor: 0xf5a98a, fog: 0xe8a890, sun: 0xff8a5a, sunI: 1.8, hs: 0xe8a8b8, hg: 0x5a3a58, hi: 1.05, deep: 0x3a64a8, shal: 0x6cc4cc, night: 0.3, bloom: 0.6, tint: 0xffb8a0, sat: 1.2, exp: 0.72 }),
  K(21, { zen: 0x2c2c86, hor: 0x7466c8, fog: 0x7060c8, sun: 0xb07aff, sunI: 0.9, hs: 0x9080f0, hg: 0x2c2458, hi: 1.3, deep: 0x1e2a82, shal: 0x3a6ab8, night: 0.85, bloom: 0.75, tint: 0xa090ff, sat: 1.31, exp: 0.81 }),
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

const _c = new THREE.Color(), _blanc = new THREE.Color(1, 1, 1), _c2 = new THREE.Color(), _ca = new THREE.Color(), _cb = new THREE.Color();
const _gris = new THREE.Color(), _jour = new THREE.Vector3(), _zero = new THREE.Vector3(); // (objets de travail : rien d'alloué à chaque image)
const C = (...a) => new THREE.Color(...a), COUVERT = C(0.8, 0.86, 1), OCRE = C(1, 0.8, 0.55), CANICULE = C(1, 0.9, 0.72), CHAUD = C(0xf4e2c0), FROID = C(0.82, 0.9, 1);
const LUNE = { zen: C(0x24427e), hor: C(0x6f93c8), fog: C(0x6d8fc4), sun: C(0xc8dcff), hs: C(0xa9c0f2), hg: C(0x4c5874), deep: C(0x1f4a8c), shal: C(0x4d9ac4), tint: C(0xd4e0ff) };
const AURORE_HS = C(0.25, 1, 0.6), AURORE_HG = C(0.6, 0.35, 1), AURORE = C(0.6, 1, 0.85), AURORE_EAU = C(0.3, 1, 0.65);
// ombre recalculée si le soleil a tourné de plus de 0,2°, sinon au moins toutes les OMBRE_N images : ce qui bouge (voitures, bateaux) garde
// son ombre à quelques images près, invisible ; et une moyenne sur 5 images (tests/eau.mjs) compte toujours autant d'appels de dessin
const OMBRE_N = 5, COS_OMBRE = Math.cos(0.2 * Math.PI / 180);
const MOON = new THREE.Vector3(-0.45, 0.75, -0.35).normalize(); // la lune (et la lumière de la nuit)
const COLOR_KEYS = ['zen', 'hor', 'fog', 'sun', 'hs', 'hg', 'deep', 'shal', 'tint'];
const NUM_KEYS = ['sunI', 'hi', 'night', 'bloom', 'sat', 'exp', 'haze']; // haze : voile d'air (lointains noyés dans la couleur de la brume)

export class Ambiance {
  constructor(engine) {
    this.e = engine;
    engine.on?.('contextrestored', () => { this.envRT = null; }); // (ciel cuit perdu avec le contexte : recuit à la prochaine image)
    this.hour = 17.3;
    this.clairDeLune = 0;     // 0 à 1 : la nuit s'éclaircit
    this.speed = 0;           // heures de jeu par seconde réelle (0 = figé)
    this.s = {};
    for (const k of COLOR_KEYS) this.s[k] = new THREE.Color();
    this.sunDir = new THREE.Vector3();

    const scene = engine.scene;
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = (engine.q?.taps ?? 16) >= 16 ? 3.5 : 2; // (en texels, sur le cadre resserré : voir update ; 5 échantillons sur un grand rayon font du grain)
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445544, 1.2);
    scene.add(this.hemi);
    scene.fog = new THREE.Fog(0xffffff, 40, 160);
    scene.background = new THREE.Color(0xbfd8f0);

    // Dôme de ciel en dégradé + halo solaire ; niveau de ciel (engine.q.ciel, define CIEL) 1 : lueur du lever et du coucher sur l'horizon,
    // étoiles et lune la nuit ; 2 : en plus, un voile de nuages d'altitude qui épaissit avec la météo
    this.ciel = 0;
    this.skyU = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSun: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() }, uMoonDir: { value: new THREE.Vector3(MOON.x, 0.08, MOON.z).normalize() } /* (bien plus basse que la lumière de la nuit : visible des vues rasantes) */, uMoon: { value: 0 }, uStars: { value: 0 }, uRot: { value: 0 }, uCover: { value: 0 },
      uDeck: { value: new THREE.Color() }, uDeckOff: { value: new THREE.Vector2() }, uTime: U.uTime };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false, defines: { CIEL: 0 },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uZen, uHor, uSun, uSunDir; varying vec3 vDir;
        #if CIEL >= 1
          uniform vec3 uGlow, uMoonDir, uDeck; uniform vec2 uDeckOff; uniform float uMoon, uStars, uRot, uCover, uTime;
          float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); vec3 k = vec3(i, 0.0);
            return mix(mix(h31(k), h31(k + vec3(1,0,0)), f.x), mix(h31(k + vec3(0,1,0)), h31(k + vec3(1,1,0)), f.x), f.y); }
        #endif
        void main(){ vec3 d = normalize(vDir);
          float h = smoothstep(-0.02, 0.32, d.y);
          vec3 c = mix(uHor, uZen, pow(h, 0.6));
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          #if CIEL >= 1
            // Lever, coucher : lueur chaude couchée sur l'horizon du côté du soleil, un reste rosé tout autour ; ras de l'horizon plus clair
            float cote = pow(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * 0.5 + 0.5, 3.0), y = max(d.y, 0.0);
            c += uGlow * (cote * exp(-y * 6.0) + 0.22 * exp(-y * 3.0));
            c = mix(c, uHor * 1.08, (1.0 - smoothstep(0.0, 0.07, abs(d.y))) * 0.3);
            // Étoiles : une sur cinquante cases d'une grille sur la sphère (qui tourne avec l'heure), d'un pixel environ, scintillantes
            if (uStars > 0.003) {
              vec3 q = vec3(cos(uRot) * d.x - sin(uRot) * d.z, d.y, sin(uRot) * d.x + cos(uRot) * d.z) * 240.0;
              vec3 id = floor(q); float r = h31(id);
              if (r > 0.98) {
                vec3 o = vec3(h31(id + 1.3), h31(id + 2.7), h31(id + 4.1)) - 0.5;
                float px = length(fwidth(q)), dd = length(fract(q) - 0.5 - o * 0.5);
                float st = (1.0 - smoothstep(0.0, max(px * 0.9, 0.05), dd)) * (r - 0.98) * 50.0 * (0.75 + 0.25 * sin(uTime * (2.0 + r * 3.0) + r * 90.0));
                c += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), h31(id + 6.1)) * st * uStars * 1.6 * smoothstep(0.03, 0.3, d.y);
              }
            }
            // Lune : disque pâle tacheté (mers), halo laiteux
            float m = dot(d, uMoonDir);
            if (uMoon > 0.003 && m > 0.9) {
              vec3 t1 = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), t2 = cross(t1, uMoonDir);
              vec2 mp = vec2(dot(d, t1), dot(d, t2)) / 0.022;
              float disc = 1.0 - smoothstep(0.92, 1.0, length(mp));
              vec3 mc = vec3(1.0, 0.97, 0.9) * (0.62 + 0.45 * vn(mp * 2.3 + 4.0) * vn(mp * 5.1)) * 1.05;
              c = mix(c, mc, disc * uMoon);
              c += vec3(0.7, 0.75, 0.9) * (pow(max(m, 0.0), 1500.0) * 0.3 + pow(max(m, 0.0), 80.0) * 0.08) * uMoon;
            }
            #if CIEL >= 2
              // Voile d'altitude : cirrus étirés par beau temps, plafond qui défile et s'assombrit par temps couvert ; la lueur le teinte
              if (d.y > 0.0) {
                vec2 cp = d.xz / (d.y + 0.08) * 1.4 + uDeckOff;
                float n = vn(cp * vec2(1.0, 2.6)) * 0.5 + vn(cp * 2.3 + 7.0) * 0.3 + vn(cp * 5.2 + 3.0) * 0.2;
                float cv = mix(0.3, 0.92, uCover);
                float a = smoothstep(1.0 - cv, 1.25 - cv * 0.9, n) * smoothstep(0.0, 0.15, d.y) * mix(0.45, 0.95, uCover);
                vec3 dc = uDeck * (0.8 + 0.35 * n) + uGlow * cote * 1.3;
                c = mix(c, dc, a);
              }
            #endif
          #endif
          c += uSun * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.18);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; sky.userData.noAO = true;
    this.sky = sky; scene.add(sky);

    // Éclairage d'environnement (qualité ibl) : le même ciel en dégradé au-dessus d'un sol d'herbe, cuit en PMREM ;
    // il remplace les trois quarts de la lumière d'hémisphère et n'est recuit que quand ses couleurs changent
    this.envU = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() } };
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({
      uniforms: this.envU, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uZen, uHor, uGnd, uSun, uSunDir; varying vec3 vD;
        void main(){ vec3 d = normalize(vD);
          vec3 c = d.y > 0.0 ? mix(uHor, uZen, pow(smoothstep(0.0, 0.6, d.y), 0.7)) : mix(uHor * 0.8, uGnd, smoothstep(0.0, -0.25, d.y));
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          c += uSun * (pow(s, 200.0) * 18.0 + pow(s, 8.0) * 0.35) * step(0.0, d.y + 0.05);
          gl_FragColor = vec4(c, 1.0); }`,
    })));
    this.envRT = null; this.envSig = new Float32Array(15); this.envV = new Float32Array(15); this.envT = 0;
    this.ombre = { n: 0, x: NaN, z: NaN, half: 0, dir: new THREE.Vector3() }; // (le dernier calcul de l'ombre)
    this.flash = 0;
    this.update(0);
  }

  /** Éclairage d'environnement : recuit le ciel (au plus une fois par seconde, et seulement s'il a changé de façon visible), dans la même cible. */
  majEnv(on, overcast) {
    const sc = this.e.scene;
    if (!on) { if (this.envRT && sc.environment === this.envRT.texture) sc.environment = null; return; }
    const u = this.envU, s = this.s;
    u.uZen.value.copy(s.zen); u.uHor.value.copy(s.hor);
    u.uGnd.value.setRGB(0.32, 0.36, 0.24).multiply(_c.copy(s.hg).lerp(_blanc, 0.5)); // herbe vue d'en haut, teintée par l'heure
    u.uSun.value.copy(s.sun).multiplyScalar(s.sunI * (1 - overcast * 0.85) * 0.35 * (1 - s.night));
    u.uSunDir.value.copy(this.sunDir);
    const sig = this.envSig, now = performance.now();
    const vals = this.envV; u.uZen.value.toArray(vals, 0); u.uHor.value.toArray(vals, 3); u.uGnd.value.toArray(vals, 6); u.uSun.value.toArray(vals, 9); u.uSunDir.value.toArray(vals, 12);
    let ecart = 0; for (let k = 0; k < 15; k++) ecart += Math.abs(vals[k] - sig[k]);
    if (this.envRT && (ecart < 0.05 || now - this.envT < 1000)) { sc.environment = this.envRT.texture; return; }
    sig.set(vals); this.envT = now;
    if (!this.pmrem) { // shortcut: _allocateTarget est privée (three r187, fromScene n'accepte pas de cible) ; à revoir si PMREMGenerator change
      const p = this.pmrem = new THREE.PMREMGenerator(this.e.renderer), alloue = p._allocateTarget;
      p._allocateTarget = () => this.envRT || alloue.call(p); // recuit dans la même cible : ni allocation ni programmes réévalués (même texture)
    }
    this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 50);
    sc.environment = this.envRT.texture; sc.environmentIntensity = 0.6;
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
    for (const k of COLOR_KEYS) this.s[k].copy(_ca.setHex(a[k])).lerp(_cb.setHex(b[k]), st);
    for (const k of NUM_KEYS) this.s[k] = lerp(a[k] ?? 0, b[k] ?? 0, st);
    const n = this.clairDeLune * this.s.night, s = this.s; if (!n) return; // (une nuit claire et bleutée, où l'on voit la ville pour jouer)
    for (const k in LUNE) s[k].lerp(LUNE[k], n * 0.75);
    s.sunI *= 1 + 0.9 * n; s.hi *= 1 + 0.55 * n; s.exp *= 1 + 0.12 * n; s.sat = lerp(s.sat, 1.12, n);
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
    const dayDir = _jour.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev) * 0.6 + 0.4).normalize();
    const moonDir = MOON;
    this.sunDir.copy(dayDir).lerp(moonDir, clamp((s.night - 0.3) / 0.6, 0, 1)).normalize();

    // Effets de la météo : ciel couvert = moins de soleil, couleurs grisées
    const overcast = clamp(W.cloud * 0.75 + W.rain * 0.4, 0, 1);
    const grey = _gris.setRGB(0.55, 0.58, 0.64).multiplyScalar(1 - s.night * 0.8);
    s.fog.lerp(grey, overcast * 0.6);
    s.hor.lerp(grey, overcast * 0.6);
    s.zen.lerp(grey, overcast * 0.7);
    s.sat *= 1 - overcast * 0.25;
    s.exp *= 1 - overcast * 0.12;
    s.tint.lerp(COUVERT, overcast * 0.6);
    // Sable : tout vire à l'ocre ; canicule : lumière blanche et chaude ; gel : teinte froide
    const dust = W.dust || 0, heat = (W.heat || 0) * CHALEUR, frost = W.frost || 0;
    if (dust > 0.01) {
      const sand = _c.setHex(0xd9a066).multiplyScalar(1 - s.night * 0.75);
      s.fog.lerp(sand, dust * 0.8); s.hor.lerp(sand, dust * 0.8); s.zen.lerp(sand, dust * 0.55);
      s.tint.lerp(OCRE, dust * 0.6); s.sunI *= 1 - dust * 0.45;
    }
    if (heat > 0.01) {
      s.tint.lerp(CANICULE, heat * 0.5); s.sunI *= 1 + heat * 0.18; s.exp *= 1 + heat * 0.05; s.sat *= 1 - heat * 0.06;
      s.fog.lerp(CHAUD, heat * 0.35); s.hor.lerp(CHAUD, heat * 0.3);
    }
    if (frost > 0.01) { s.tint.lerp(FROID, frost * 0.55); s.sat *= 1 - frost * 0.12; s.fog.lerp(_c.setHex(0xdde9f5).multiplyScalar(1 - s.night * 0.7), frost * 0.4); }

    // Lueur d'aurore : teinte verte/violette qui pulse doucement sur toute la carte
    const au = (W.aurora || 0) * (0.75 + 0.25 * Math.sin(e.time * 0.4));
    if (au > 0.01) {
      s.hs.lerp(AURORE_HS, au * 0.2); s.hg.lerp(AURORE_HG, au * 0.12);
      s.tint.lerp(AURORE, au * 0.16);
      s.hi *= 1 + au * 0.06;
    }

    // Lumières
    const flash = this.flash; this.flash = Math.max(0, this.flash - dt * 4);
    // avec l'éclairage d'environnement, l'hémisphère n'en garde qu'un quart (davantage la nuit, où le ciel cuit est presque noir)
    const ibl = !!e.q?.ibl;
    this.sun.color.copy(s.sun);
    this.sun.intensity = (s.sunI * (1 - overcast * 0.85) + flash * 2) * (ibl ? 1.15 : 1);
    this.hemi.color.copy(s.hs).lerp(grey, overcast * 0.3);
    this.hemi.groundColor.copy(s.hg);
    this.hemiI = s.hi * (1 - overcast * 0.3) + flash * 6; // (la lumière du ciel sans IBL : lue par les fumées)
    this.hemi.intensity = this.hemiI * (ibl ? lerp(0.25, 0.6, s.night) : 1);
    this.majEnv(ibl, overcast);

    // Ombres qui suivent la caméra (cadre accroché à la grille de texels pour éviter le scintillement)
    const tgt = rig ? rig.target : _zero;
    const half = clamp((rig ? rig.dist : 40) * 1.05, 5, 70); // (serré : les ombres des petits bâtiments restent nettes de près)
    const sc = this.sun.shadow.camera;
    if (sc.right !== half) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 260; sc.updateProjectionMatrix(); }
    const texel = (2 * half) / this.sun.shadow.mapSize.x;
    const tx = Math.round(tgt.x / texel) * texel, tz = Math.round(tgt.z / texel) * texel;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + this.sunDir.x * 120, this.sunDir.y * 120, tz + this.sunDir.z * 120);
    this.sun.target.updateMatrixWorld();
    // l'ombre n'est recalculée que si besoin (voir OMBRE_N), ou si son cadre a bougé d'un texel ou changé de taille
    const sm = e.renderer.shadowMap, o = this.ombre;
    sm.autoUpdate = false;
    if (!this.sun.shadow.map || ++o.n >= OMBRE_N || tx !== o.x || tz !== o.z || half !== o.half || this.sunDir.dot(o.dir) < COS_OMBRE) {
      sm.needsUpdate = true; o.n = 0; o.x = tx; o.z = tz; o.half = half; o.dir.copy(this.sunDir);
    }

    // Ciel + brouillard
    this.skyU.uZen.value.copy(s.zen); this.skyU.uHor.value.copy(s.hor);
    this.skyU.uSun.value.copy(s.sun).multiplyScalar(1 - overcast);
    this.skyU.uSunDir.value.copy(dayDir);
    const ciel = e.q?.ciel ?? 0;
    if (ciel !== this.ciel) { this.ciel = this.sky.material.defines.CIEL = ciel; this.sky.material.needsUpdate = true; }
    if (ciel) {
      const u = this.skyU, h = this.hour, clair = 1 - overcast * 0.9;
      const lueur = clamp(Math.max(1 - Math.abs(h - 18.7) / 2.4, 1 - Math.abs(h - 6.2) / 2.2), 0, 1); // autour du lever (6 h) et du coucher (18 h)
      u.uGlow.value.copy(s.hor).lerp(_c2.setHex(0xff7a48), 0.45).lerp(s.sun, 0.3).multiplyScalar(lueur * lueur * 0.6 * clair);
      u.uSun.value.multiplyScalar(1 - smoothstep(0.25, 0.6, s.night)); // la nuit, la lune remplace le soleil
      const voile = clamp(overcast + W.fog * 0.7 + (W.dust || 0), 0, 1);
      u.uStars.value = smoothstep(0.35, 0.85, s.night) * clamp(1 - voile * 1.3, 0, 1);
      u.uMoon.value = smoothstep(0.25, 0.7, s.night) * clamp(1 - voile * 1.1, 0, 1);
      u.uRot.value = h / 24 * Math.PI * 2;
      u.uCover.value = clamp(overcast + W.fog * 0.3, 0, 1);
      u.uDeck.value.copy(s.hor).lerp(_blanc, 0.35 * (1 - s.night)).lerp(_c2.setRGB(0.42, 0.45, 0.5).multiplyScalar(1 - s.night * 0.8), overcast * 0.7).multiplyScalar(1 - (W.storm || 0) * 0.35);
      const wv = 0.004 * (0.3 + (W.wind ?? 0.4)) * dt; u.uDeckOff.value.x += Math.cos(W.windDir ?? 0.6) * wv * 20; u.uDeckOff.value.y += Math.sin(W.windDir ?? 0.6) * wv * 20;
    }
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
      wu.uSky.value.copy(s.hor).lerp(AURORE_EAU, au * 0.4); // reflets d'aurore sur l'eau
      U.uSkyHor.value.copy(wu.uSky.value); U.uSkyZen.value.copy(s.zen); // (niveaux d'eau 1 et 2 : le ciel reflété)
      wu.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.45 * (1 - s.night * 0.9));
      wu.uWave.value = 0.7 + (e.weather?.s.wind ?? 0.4) * 1.2;
    }
    U.uNight.value = s.night;
    // Brume de vallée : forte à l'aube, présente la nuit, renforcée par la brume / la pluie
    const h = this.hour;
    const dawnMist = Math.max(0, 1 - Math.abs(h - 6.6) / 2.6);
    U.uHFog.value = clamp(0.22 + dawnMist * 0.18 + s.night * 0.12 + (W.fog || 0) * 0.55 + (W.rain || 0) * 0.12 - (W.heat || 0) * CHALEUR * 0.15 - (W.dust || 0) * 0.1, 0, 1);
    U.uHFogTop.value = 1.0 + (W.fog || 0) * 0.9 + dawnMist * 0.8; // à l'aube, la brume monte jusqu'aux plateaux
    U.uHFog.value *= 1 - (this.low || 0) * 0.75 * (1 - (W.fog || 0));
    U.uHFog.value *= 1 - 0.9 * (1 - THREE.MathUtils.smoothstep(e.rig?.dist ?? 99, 8, 30)) * (1 - (W.fog || 0)); // (vue de près, par temps clair, elle ternissait toute la ville)
  }
}

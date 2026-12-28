// ─────────────────────────────────────────────────────────────
//  Météo : clair, nuageux, brume, pluie, orage, grêle, tempête, neige, blizzard,
//  gel, tempête de sable, canicule.
//  Effets : ombres de nuages, gouttes + éclaboussures + ronds dans l'eau, flaques, crue,
//  grêlons qui rebondissent, feuilles emportées, moutons sur la mer, neige/grêle au sol,
//  givre et eau qui gèle, herbe un peu jaunie par la canicule, poussière de sable,
//  éclairs (nuages illuminés), arc-en-ciel après la pluie, aurores boréales la nuit.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, CHALEUR, NOISE_GLSL } from './shared.js';
import { clamp } from './noise.js';

const W0 = { cloud: 0.12, fog: 0.04, rain: 0, snow: 0, storm: 0, hail: 0, dust: 0, heat: 0, frost: 0, leaves: 0, wind: 0, temp: 0 };
const w = (name, o) => ({ ...W0, name, ...o });
export const WEATHERS = {
  clair:    w('Clair', {}),
  nuageux:  w('Nuageux', { cloud: 0.7, fog: 0.15, wind: 0.1, temp: -3 }),
  brume:    w('Brume', { cloud: 0.35, fog: 0.9, wind: -0.25, temp: -4 }),
  pluie:    w('Pluie', { cloud: 0.85, fog: 0.35, rain: 1, wind: 0.15, temp: -6 }),
  orage:    w('Orage', { cloud: 1, fog: 0.4, rain: 1, storm: 1, wind: 0.45, temp: -5 }),
  grele:    w('Grêle', { cloud: 0.95, fog: 0.3, rain: 0.25, hail: 1, wind: 0.3, temp: -8 }),
  tempete:  w('Tempête', { cloud: 0.8, fog: 0.2, rain: 0.45, leaves: 1, wind: 0.75, temp: -6 }),
  neige:    w('Neige', { cloud: 0.75, fog: 0.45, snow: 1, temp: -18 }),
  blizzard: w('Blizzard', { cloud: 0.95, fog: 0.8, snow: 1, wind: 0.7, temp: -24 }),
  gel:      w('Gel', { cloud: 0.05, fog: 0.3, frost: 1, wind: -0.3, temp: -14 }),
  sable:    w('Sable', { cloud: 0.3, fog: 0.75, dust: 1, wind: 0.6, temp: 10 }),
  canicule: w('Canicule', { cloud: 0, fog: 0.12, heat: 1, wind: -0.3, temp: 16 }),
};
const KEYS = ['cloud', 'fog', 'rain', 'snow', 'storm', 'hail', 'dust', 'heat', 'frost', 'leaves', 'temp'];

function fallMaterial(kind) {
  const isPts = kind !== 'line';
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 0 }, uScale: { value: 500 }, uSize: { value: 0.07 } }]),
    vertexShader: `uniform float uScale, uSize; varying float vA;
      #include <fog_pars_vertex>
      void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; vA = ${isPts ? '1.0' : 'float(1 - gl_VertexID % 2)'}; // (un trait s'efface vers le haut)
        ${isPts ? 'gl_PointSize = clamp(uSize * uScale / -mvPosition.z, 1.5, 14.0);' : ''}
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA;
      #include <fog_pars_fragment>
      void main(){ float a = uOpacity * vA;
        ${isPts ? 'float d = length(gl_PointCoord - 0.5); a *= smoothstep(0.5, 0.2, d);' : ''}
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
  });
}

/** Système de chute (pluie, neige, grêle, poussière) dans une boîte qui suit la caméra. */
class Fall {
  constructor(scene, n, kind, size = 0.07) {
    this.n = n; this.kind = kind;
    this.seed = Float32Array.from({ length: n * 3 }, Math.random);
    this.pos = new Float32Array(n * (kind === 'line' ? 6 : 3));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = fallMaterial(kind); this.mat.uniforms.uSize.value = size;
    this.mesh = kind === 'line' ? new THREE.LineSegments(g, this.mat) : new THREE.Points(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
    scene.add(this.mesh);
  }
  set visible(v) { this.mesh.visible = v; }
  get visible() { return this.mesh.visible; }
  done() { this.mesh.geometry.attributes.position.needsUpdate = true; }
}

const wrap = (v, L) => ((v % L) + L) % L;

export class Weather {
  constructor(engine) {
    this.e = engine;
    this.current = 'clair';
    this.auto = false;
    this.aurora = true;
    this.windBase = 0.4;
    this.s = { ...W0, wind: 0.4, windDir: 0.6, rainbow: 0, aurora: 0, level: 0, ice: 0 };
    this.nextChange = 60; this.nextBolt = 3; this.rainFor = 0; this.rainbowT = 0;
    const sc = engine.scene;
    this.rain = new Fall(sc, 2800, 'line');
    this.snow = new Fall(sc, 2800, 'pts', 0.07);
    this.hail = new Fall(sc, 1600, 'pts', 0.055);
    this.dust = new Fall(sc, 1800, 'line');
    // Éclair
    this.boltMat = new THREE.LineBasicMaterial({ color: new THREE.Color(7, 7, 9), transparent: true, opacity: 1 });
    this.bolt = new THREE.Line(new THREE.BufferGeometry(), this.boltMat);
    this.bolt.visible = false; this.bolt.frustumCulled = false;
    sc.add(this.bolt);
    this._makeRainbow();
    this._makeAurora();
  }

  set(id) { if (WEATHERS[id]) { this.current = id; this.e.emit('weather', id); } }

  /** Température affichée (°C) : cycle du jour + météo. */
  temperature() {
    const h = this.e.ambiance?.hour ?? 12;
    return Math.round(15 + 6 * Math.sin((h - 9) / 24 * Math.PI * 2) + this.s.temp);
  }

  // ── Arc-en-ciel : arc additif posé face à la caméra
  _makeRainbow() {
    this.rbU = { uAlpha: { value: 0 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      uniforms: this.rbU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uAlpha; varying vec2 vUv;
        vec3 hsv(float h){ vec3 k = abs(fract(h + vec3(0.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0); return clamp(k - 1.0, 0.0, 1.0); }
        void main(){ vec2 p = (vUv - vec2(0.5, 0.0)) * vec2(2.0, 1.0); float r = length(p);
          float t = (r - 0.8) / 0.14; if (t < 0.0 || t > 1.0) discard;
          vec3 c = mix(vec3(1.0), hsv(0.78 - t * 0.78), 0.8) * 1.1;
          float a = sin(t * 3.14159) * smoothstep(0.0, 0.35, vUv.y) * uAlpha * 0.42;
          gl_FragColor = vec4(c * a, a); }`,
    }));
    m.frustumCulled = false; m.renderOrder = 7; m.visible = false;
    this.rainbowMesh = m; this.e.scene.add(m);
  }

  // ── Aurores : rideaux lumineux ondulants
  _makeAurora() {
    this.auU = { uTime: U.uTime, uAlpha: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.auU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      vertexShader: `uniform float uTime; varying vec2 vUv; varying float vK;
        void main(){ vUv = uv; vec3 p = position;
          p.z += sin(p.x * 5.0 + uTime * 0.25) * 0.12 + sin(p.x * 11.0 - uTime * 0.4) * 0.04;
          p.y += sin(p.x * 3.0 + uTime * 0.2) * 0.16 + sin(p.x * 7.0 - uTime * 0.35) * 0.05;
          vK = p.z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uTime, uAlpha; uniform vec2 uRes; varying vec2 vUv; varying float vK;
        ${NOISE_GLSL}
        void main(){
          float streak = vnoise(vec2(vUv.x * 46.0 + uTime * 0.6, 0.5)) * 0.6 + vnoise(vec2(vUv.x * 13.0 - uTime * 0.3, 2.0)) * 0.6;
          // Mince ruban : plus intense au milieu de sa hauteur, fondu en haut et en bas
          float v = smoothstep(0.0, 0.4, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
          float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.65, 0.3, 1.0), smoothstep(0.3, 1.0, vUv.y));
          float a = v * ends * streak * uAlpha;
          gl_FragColor = vec4(c * a * 1.1, a * 0.8); }`,
    });
    this.auroraGroup = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 96, 1).translate(0, 0.5, 0), mat);
      m.position.set((k - 1) * 0.12, k * 0.05, -k * 0.14); m.scale.set(1 - k * 0.15, 1 - k * 0.2, 1);
      m.frustumCulled = false; m.renderOrder = 7;
      this.auroraGroup.add(m);
    }
    this.auroraGroup.visible = false;
    this.e.scene.add(this.auroraGroup);
  }

  /** Un éclair : sur le point (x, z) s'il est donné (y : la hauteur visée), sinon au hasard près du regard. */
  strike(x0, z0, y0) {
    const rig = this.e.rig, grid = this.e.grid;
    const a = Math.random() * 6.28, r = Math.random() * rig.dist * 0.5;
    const x = x0 ?? rig.target.x + Math.cos(a) * r, z = z0 ?? rig.target.z + Math.sin(a) * r;
    const groundY = y0 ?? Math.max(grid?.at(x, z)?.h ?? 0, 0);
    const pts = []; const px = x + (Math.random() - 0.5) * 4, pz = z + (Math.random() - 0.5) * 4;
    const top = 26, steps = 22;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      pts.push(new THREE.Vector3(px + (x - px) * k + (Math.random() - 0.5) * 1.2 * (1 - k), top + (groundY - top) * k, pz + (z - pz) * k + (Math.random() - 0.5) * 1.2 * (1 - k)));
    }
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    this.bolt.visible = true; this.boltLife = 0.28;
    if (this.e.ambiance) this.e.ambiance.flash = 1;
    if (this.e.particles) for (let k = 0; k < 14; k++) this.e.particles.emit('ember', x, groundY + 0.1, z);
    this.e.emit('lightning', { x, z });
  }

  groundY(x, z) { const c = this.e.grid?.at(x, z); return Math.max(c ? c.h : 0, this.s.level); }

  update(dt, t) {
    const T = WEATHERS[this.current], s = this.s, e = this.e;
    const k = 1 - Math.exp(-dt * 0.6);
    for (const key of KEYS) s[key] += (T[key] - s[key]) * k;
    s.wind += (clamp(this.windBase + T.wind, 0, 1) - s.wind) * k;
    s.windDir += dt * 0.01;
    const night = e.ambiance?.s.night ?? 0;

    // ── Sol : neige/grêle, humidité, sécheresse, givre, glace, niveau de l'eau
    const melt = 0.025 + s.heat * 0.08;
    if (s.snow > 0.5) U.uSnow.value = Math.min(1, U.uSnow.value + dt * 0.05 * s.snow);
    else if (s.hail > 0.5 && U.uSnow.value < 0.4) U.uSnow.value += dt * 0.06;
    else U.uSnow.value = Math.max(0, U.uSnow.value - dt * melt);
    const wetting = Math.max(s.rain, s.hail * 0.6);
    U.uWet.value = clamp(U.uWet.value + (wetting > 0.3 ? dt * 0.2 * wetting : -dt * (0.04 + s.heat * 0.08)), 0, 1);
    U.uDry.value = s.heat > 0.5 ? Math.min(CHALEUR, U.uDry.value + dt * 0.03) : Math.max(0, U.uDry.value - dt * (0.015 + s.rain * 0.06));
    const frostT = Math.max(s.frost, s.snow * 0.45);
    U.uFrost.value += (frostT - U.uFrost.value) * (1 - Math.exp(-dt * 0.12));
    s.ice += (Math.max(s.frost, s.snow * 0.75) - s.ice) * (1 - Math.exp(-dt * 0.08));
    const levelT = s.rain > 0.5 ? 0.24 * s.rain : s.heat > 0.5 ? -0.09 * CHALEUR : 0;
    s.level += clamp(levelT - s.level, -dt * 0.01, dt * 0.008);
    e.waterLevel = s.level;
    if (e.terrain?.water) e.terrain.water.position.y = s.level;
    const wu = e.terrain?.waterUniforms;
    if (wu) { wu.uRain.value = s.rain; wu.uFlood.value = clamp(s.level / 0.12, 0, 1); wu.uIce.value = s.ice; wu.uFlecks.value = 0.2 + s.wind * 1.3; }
    U.uWind.value = s.wind;

    // ── Ombres de nuages qui défilent avec le vent
    U.uCloudShadow.value = 0.12 + s.cloud * 0.75 + s.dust * 0.3;
    const cs = 0.045 * (0.6 + s.wind * 3) * dt;
    U.uCloudOff.value.x += Math.cos(s.windDir) * cs; U.uCloudOff.value.y += Math.sin(s.windDir) * cs;

    // ── Météo automatique
    if (this.auto) {
      this.nextChange -= dt;
      if (this.nextChange <= 0) {
        const pool = ['clair', 'clair', 'clair', 'nuageux', 'nuageux', 'brume', 'pluie', 'pluie', 'orage', 'grele', 'tempete', 'neige', 'blizzard', 'gel', 'sable', 'canicule'];
        this.set(pool[Math.floor(Math.random() * pool.length)]);
        this.nextChange = 40 + Math.random() * 45;
      }
    }

    // ── Éclairs
    if (s.storm > 0.6) { this.nextBolt -= dt; if (this.nextBolt <= 0) { this.strike(); this.nextBolt = 2 + Math.random() * 6; } }
    if (this.bolt.visible) { this.boltLife -= dt; this.boltMat.opacity = Math.max(0, this.boltLife / 0.28) * (0.6 + Math.random() * 0.4); if (this.boltLife <= 0) this.bolt.visible = false; }

    // ── Boîte de précipitations autour du point visé
    const rig = e.rig, cx = rig.target.x, cz = rig.target.z;
    const B = Math.min(rig.dist * 0.75, 45), H = Math.min(rig.dist * 0.6, 22) + 4, L2 = 2 * B;
    const wx = Math.cos(s.windDir) * s.wind * 3, wz = Math.sin(s.windDir) * s.wind * 3;
    const scale = e.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(e.camera.fov / 2)));
    const A = e.ambiance?.s;
    const lit = new THREE.Color(0.8, 0.84, 0.9);
    if (A) lit.copy(A.fog).lerp(new THREE.Color(1, 1, 1), 0.4).multiplyScalar(0.75 + (1 - A.night) * 0.4);
    const P = e.particles;

    // Pluie + éclaboussures
    const rainAmt = s.rain;
    this.rain.visible = rainAmt > 0.02;
    if (this.rain.visible) {
      const R = this.rain, sp = 16, slant = 1 + s.leaves * 1.5;
      for (let i = 0; i < R.n; i++) {
        const sx = R.seed[i * 3], sz = R.seed[i * 3 + 2];
        const y = wrap(R.seed[i * 3 + 1] * H - t * sp * (0.9 + sx * 0.2), H);
        const x = cx + wrap(sx * L2 + (H - y) * wx * slant / sp, L2) - B, z = cz + wrap(sz * L2 + (H - y) * wz * slant / sp, L2) - B;
        const L = 0.34;
        R.pos.set([x, y, z, x - wx * slant / sp * L, y + L, z - wz * slant / sp * L], i * 6);
      }
      R.done();
      R.mat.uniforms.uOpacity.value = rainAmt * 0.42; R.mat.uniforms.uColor.value.copy(lit);
      if (P) { const n = Math.round(rainAmt * 38 * Math.min(1, B / 25)); for (let i = 0; i < n; i++) { const x = cx + (Math.random() * 2 - 1) * B * 0.8, z = cz + (Math.random() * 2 - 1) * B * 0.8; P.emit('splash', x, this.groundY(x, z) + 0.02, z); } }
    }
    // Neige (et blizzard : flocons presque horizontaux)
    this.snow.visible = s.snow > 0.02;
    if (this.snow.visible) {
      const S = this.snow, sp = 1.1 + s.wind * 1.5, drift = 0.3 + s.wind * 2.2;
      for (let i = 0; i < S.n; i++) {
        const sx = S.seed[i * 3], sz = S.seed[i * 3 + 2];
        const y = wrap(S.seed[i * 3 + 1] * H - t * sp * (0.7 + sx * 0.6), H);
        const sway = Math.sin(t * 1.3 + sx * 40) * 0.4;
        S.pos[i * 3] = cx + wrap(sx * L2 + (H - y) * wx / sp * drift + sway, L2) - B;
        S.pos[i * 3 + 1] = y;
        S.pos[i * 3 + 2] = cz + wrap(sz * L2 + (H - y) * wz / sp * drift, L2) - B;
      }
      S.done();
      const mu = S.mat.uniforms; mu.uOpacity.value = s.snow * 0.9; mu.uColor.value.setRGB(1, 1, 1).lerp(lit, 0.3); mu.uScale.value = scale;
    }
    // Grêle : chute rapide + rebonds
    this.hail.visible = s.hail > 0.02;
    if (this.hail.visible) {
      const G = this.hail, sp = 13;
      for (let i = 0; i < G.n; i++) {
        const sx = G.seed[i * 3], sz = G.seed[i * 3 + 2];
        const y = wrap(G.seed[i * 3 + 1] * H - t * sp * (0.85 + sx * 0.3), H);
        G.pos[i * 3] = cx + wrap(sx * L2 + (H - y) * wx / sp, L2) - B; G.pos[i * 3 + 1] = y; G.pos[i * 3 + 2] = cz + wrap(sz * L2 + (H - y) * wz / sp, L2) - B;
      }
      G.done();
      const mu = G.mat.uniforms; mu.uOpacity.value = s.hail; mu.uColor.value.setRGB(0.95, 0.97, 1); mu.uScale.value = scale;
      if (P) { const n = Math.round(s.hail * 22 * Math.min(1, B / 25)); for (let i = 0; i < n; i++) { const x = cx + (Math.random() * 2 - 1) * B * 0.7, z = cz + (Math.random() * 2 - 1) * B * 0.7; P.emit('bounce', x, this.groundY(x, z) + 0.03, z); } }
    }
    // Sable : traînées horizontales + bouffées de poussière
    this.dust.visible = s.dust > 0.02;
    if (this.dust.visible) {
      const D = this.dust, dx = Math.cos(s.windDir), dz = Math.sin(s.windDir), sp = 9 + s.wind * 8;
      for (let i = 0; i < D.n; i++) {
        const sx = D.seed[i * 3], sy = D.seed[i * 3 + 1], sz = D.seed[i * 3 + 2];
        const along = wrap(sx * L2 + t * sp * (0.7 + sy * 0.6), L2) - B;
        const side = sz * L2 - B;
        const x = cx + dx * along - dz * side, z = cz + dz * along + dx * side, y = 0.2 + sy * sy * H * 0.45;
        D.pos.set([x, y, z, x - dx * 0.9, y + 0.02, z - dz * 0.9], i * 6);
      }
      D.done();
      D.mat.uniforms.uOpacity.value = s.dust * 0.4; D.mat.uniforms.uColor.value.setHex(0xe8c08a).multiplyScalar(0.55 + (1 - night) * 0.5);
      for (let q = 0; q < 2; q++) if (P && Math.random() < s.dust * 0.9) { const x = cx + (Math.random() * 2 - 1) * B, z = cz + (Math.random() * 2 - 1) * B; P.emit('dust', x, this.groundY(x, z) + 0.3, z); }
    }
    // Tempête : feuilles arrachées aux zones boisées
    if (P && s.leaves > 0.1) {
      const n = Math.round(s.leaves * 16);
      for (let i = 0; i < n; i++) {
        const x = cx + (Math.random() * 2 - 1) * B * 0.8, z = cz + (Math.random() * 2 - 1) * B * 0.8;
        const c = e.grid?.at(x, z);
        if (c && c.h >= 0 && ['forest', 'meadow', 'grass', 'jungle', 'tundra'].includes(c.biome)) P.emit('leaf', x, c.h + 0.3 + Math.random() * 0.3, z, 0, 0.3, 0);
      }
    }

    // ── Arc-en-ciel : après une bonne averse, de jour
    if (s.rain > 0.5) this.rainFor += dt;
    if (s.rain < 0.25 && this.rainFor > 6) { this.rainbowT = 35; this.rainFor = 0; }
    this.rainbowT = Math.max(0, this.rainbowT - dt);
    const rbT = this.rainbowT > 0 && night < 0.35 && s.cloud < 0.65 ? 1 : 0;
    s.rainbow += (rbT - s.rainbow) * (1 - Math.exp(-dt * 0.5));
    this.rbU.uAlpha.value = s.rainbow * THREE.MathUtils.smoothstep(rig.dist, 16, 28); // (de près, il se dessinerait sur la ville)
    this.rainbowMesh.visible = this.rbU.uAlpha.value > 0.01;
    // ── Aurores : nuits claires
    const auT = this.aurora && night > 0.55 && s.cloud < 0.45 && s.dust < 0.3 ? 1 : 0;
    s.aurora += (auT - s.aurora) * (1 - Math.exp(-dt * 0.4));
    this.auU.uAlpha.value = s.aurora;
    this.auroraGroup.visible = false; // bandes désactivées : seule la lueur reste (voir Ambiance)
    if (this.rainbowMesh.visible || this.auroraGroup.visible) {
      // Placés dans le champ de la caméra (vue plongeante : le ciel est rarement visible)
      const cam = e.camera, me = cam.matrixWorld.elements;
      const right = new THREE.Vector3(me[0], me[1], me[2]), up = new THREE.Vector3(me[4], me[5], me[6]), fwd = new THREE.Vector3(-me[8], -me[9], -me[10]);
      const place = (obj, D, yScreen, wK, hK, minW = 0.9) => {
        const visH = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), visW = visH * cam.aspect;
        const W = Math.max(visW * wK, visH * minW);
        obj.position.copy(cam.position).addScaledVector(fwd, D).addScaledVector(up, visH * yScreen);
        obj.quaternion.copy(cam.quaternion);
        obj.scale.set(W, hK > 0 ? visH * hK : W / 2, Math.max(W, visH) * 0.4);
        void right;
      };
      if (this.rainbowMesh.visible) place(this.rainbowMesh, rig.dist * 0.85, -0.42, 1.0, 0);
      if (this.auroraGroup.visible) place(this.auroraGroup, rig.dist * 0.95, 0.31, 1.5, 0.2, 0); // bande collée en haut de l'écran
    }
  }
}

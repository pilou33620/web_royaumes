// ─────────────────────────────────────────────────────────────
//  Pollution : ce qu'un jeu de gestion montre de la pollution, case par case (valeurs de 0 à 1).
//   air : brume brunâtre animée au-dessus de la case (bouffées en billboard, un seul appel de dessin pour toute la carte) ;
//   eau : surcouche brun-vert et écume sale sur les cases d'eau (mer, lacs) et le ruban des rivières (Rivers) ;
//   sol : surcouche terne sur la case et feuillage jauni (Vegetation, par-dessus la teinte de la saison) ;
//   vent : les fumées (Particles) et la brume dérivent dans une direction donnée.
//  Sans appel, rien n'est dessiné et rien ne change ailleurs.
//    e.pollution = e.add(new Pollution(e));
//    e.pollution.set([{ i: 120, air: 0.8, eau: 0, sol: 0.4 }, …]); e.pollution.vent(Math.PI / 2, 0.6); e.pollution.vider();
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, NOISE_GLSL } from './shared.js';
import { CORNERS } from './hex.js';

const BOUFFEES = 3;            // bouffées de brume par case
const VIE = 10;                // durée d'une bouffée (s) : elle naît, dérive avec le vent, s'efface
const NON_PLANTES = new Set(['rock', 'rockDark', 'ice', 'floe', 'coral', 'lily', 'lilyf']);
const FEUILLE_SALE = new THREE.Color(0x8c6a32); // vers où jaunit le feuillage d'une case au sol pollué
const q20 = (v) => Math.round(Math.min(1, Math.max(0, +v || 0)) * 20); // (valeurs comparées au vingtième : pas de reconstruction pour un rien)

const BRUME_VS = `attribute vec4 aP; attribute float aSeed;
  uniform float uTime; uniform vec2 uDrift;
  varying vec2 vUv; varying float vA, vSeed;
  #include <fog_pars_vertex>
  void main(){
    float ph = fract(uTime / ${VIE.toFixed(1)} + aSeed);
    vec2 off = vec2(sin(aSeed * 91.7), cos(aSeed * 57.3)) * 0.42;
    vec2 d = uDrift * ph * ${VIE.toFixed(1)};   // poussée par le vent pendant sa vie (rien sans vent)
    vec3 wp = aP.xyz + vec3(off.x + d.x, 0.18 * ph + sin(uTime * 0.5 + aSeed * 40.0) * 0.04, off.y + d.y);
    float size = (1.1 + aP.w * 1.0) * (0.85 + 0.3 * fract(aSeed * 13.0)) * (0.8 + 0.4 * ph);
    vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
    mvPosition.xy += position.xy * size;
    gl_Position = projectionMatrix * mvPosition;
    vUv = uv; vSeed = aSeed;
    vA = aP.w * sin(ph * 3.14159);
    #include <fog_vertex>
  }`;
const BRUME_FS = `uniform float uTime, uNight; uniform vec3 uCol;
  varying vec2 vUv; varying float vA, vSeed;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}
  void main(){
    vec2 p = vUv - 0.5; float d = length(p) * 2.0;
    float n = vnoise(vUv * 3.0 + vSeed * 17.0 + uTime * 0.06) * 0.6 + vnoise(vUv * 6.0 - vSeed * 9.0) * 0.4;
    float m = smoothstep(1.0, 0.15, d + (n - 0.5) * 0.5);
    float a = m * vA * 0.7 * mix(1.0, 0.5, uNight);
    if (a < 0.004) discard;
    vec3 c = uCol * (0.85 + 0.3 * n) * mix(1.0, 0.1, uNight);
    gl_FragColor = vec4(c, a);
    #include <fog_fragment>
  }`;

// Surcouche des cases (sol et eau) : aK = 0 sol, 1 eau ; aV = valeur ; aE = 0 au centre → 1 au bord (fondu vers les voisines)
const NAPPE_VS = `attribute float aV, aK, aE;
  varying float vV, vK, vE; varying vec3 vW;
  #include <fog_pars_vertex>
  void main(){
    vV = aV; vK = aK; vE = aE;
    vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const NAPPE_FS = `uniform float uTime, uNight; uniform vec2 uDrift; uniform vec3 uSol, uEau, uEcume;
  varying float vV, vK, vE; varying vec3 vW;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}
  void main(){
    float edge = 1.0 - clamp((vE - 0.54) / 0.46, 0.0, 1.0); // fondu linéaire centré sur le bord de la case : deux voisines se raccordent
    vec2 q = vW.xz - uDrift * uTime * 2.0;
    float n = vnoise(q * 1.7) * 0.6 + vnoise(q * 4.1 + 3.0) * 0.4;
    vec3 c; float a;
    if (vK > 0.5) {
      float f = vnoise(q * 6.0 + vec2(uTime * 0.11, -uTime * 0.07)) * 0.7 + vnoise(q * 13.0) * 0.3;
      float scum = smoothstep(0.66, 0.8, f) * smoothstep(0.3, 0.8, vV) * (0.6 + 0.4 * n);  // écume jaunâtre en petites plaques
      c = mix(uEau * (0.85 + 0.3 * n), uEcume, scum * 0.75);
      a = ((0.3 + 0.5 * vV) + scum * 0.2) * edge;
    } else {
      c = uSol * (0.85 + 0.3 * n);
      a = (0.12 + 0.5 * vV) * edge * (0.75 + 0.5 * n);
    }
    a *= smoothstep(0.0, 0.05, vV);
    if (a < 0.004) discard;
    gl_FragColor = vec4(c * mix(1.0, 0.15, uNight), min(a, 0.9));
    #include <fog_fragment>
  }`;

export class Pollution {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'pollution';
    engine.scene.add(this.group);
    this.air = new Map(); this.eau = new Map(); this.sol = new Map(); // indice de case → valeur (0..1)
    this.angle = 0; this.force = 0;
    this.wx = 0; this.wz = 0; // vent de la pollution (unités/s), ajouté à celui de la météo par Particles
    this.u = { uDrift: { value: new THREE.Vector2() }, uTime: U.uTime, uNight: U.uNight };
    this.brume = null; this.nappe = null;
  }

  /** Remplace l'état : liste de { i, air, eau, sol } (i = indice dans e.grid.cells, valeurs 0..1) ; les cases absentes reviennent à 0. */
  set(liste = []) {
    const air = new Map(), eau = new Map(), sol = new Map();
    for (const p of liste) {
      if (!p || !this.e.grid?.cells[p.i]) continue;
      if (q20(p.air)) air.set(p.i, q20(p.air) / 20);
      if (q20(p.eau)) eau.set(p.i, q20(p.eau) / 20);
      if (q20(p.sol)) sol.set(p.i, q20(p.sol) / 20);
    }
    const pareil = (a, b) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);
    const dixiemes = (m) => new Map([...m].map(([k, v]) => [k, Math.round(v * 10)]).filter(([, v]) => v));
    const dAir = !pareil(air, this.air), dNappe = !pareil(eau, this.eau) || !pareil(sol, this.sol), dVeg = !pareil(dixiemes(sol), dixiemes(this.sol)); // (le feuillage, plus coûteux, au dixième)
    this.air = air; this.eau = eau; this.sol = sol;
    if (dAir) this._brume();
    if (dNappe) this._nappe();
    if (dVeg) this.e.vegetation?.rebuild(); // (Vegetation lit this.sol à chaque reconstruction, saisons comprises)
  }

  /** Vent de la pollution : angle en radians, 0 = vers le nord (−z), sens horaire vu du ciel (π/2 = vers l'est +x, π = vers le sud +z) ;
   *  force 0..1 (0 = comportement d'origine). Les fumées de Particles et la brume dérivent dans ce sens. */
  vent(angle = 0, force = 0) {
    this.angle = +angle || 0; this.force = Math.min(1, Math.max(0, +force || 0));
    this.wx = Math.sin(this.angle) * this.force * 1.3; this.wz = -Math.cos(this.angle) * this.force * 1.3;
    this.u.uDrift.value.set(this.wx * 0.12, this.wz * 0.12);
  }

  /** Tout remettre à zéro (brume, eau, sol, vent). */
  vider() { this.set([]); this.vent(0, 0); }

  update() { if (this.nappeEau) this.nappeEau.position.y = this.e.waterLevel || 0; } // (l'eau sale suit la crue)

  /** La teinte d'une plante de la case i (appelé par Vegetation.rebuild) : jaunie selon la pollution du sol. */
  salir(kind, i, col) {
    const s = this.sol.get(i);
    if (s && !NON_PLANTES.has(kind)) col.lerp(FEUILLE_SALE, s * 0.75).multiplyScalar(1 - s * 0.15);
    return col;
  }

  _mat(vs, fs, uniforms) {
    return new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, uniforms]), vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide }); // (sens des triangles indifférent)
  }

  _brume() {
    const cells = this.e.grid.cells, n = this.air.size * BOUFFEES;
    if (this.brume) { this.group.remove(this.brume); this.brume.geometry.dispose(); this.brume = null; }
    if (!n) return;
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
    const P = new Float32Array(n * 4), S = new Float32Array(n);
    let k = 0;
    for (const [i, v] of this.air) {
      const c = cells[i], y = Math.max(c.h, 0) + 0.45;
      for (let b = 0; b < BOUFFEES; b++, k++) {
        P.set([c.x, y + b * 0.18, c.z, v], k * 4);
        S[k] = (b / BOUFFEES + ((i * 0.6180339) % 1) * 0.37) % 1; // phases décalées : la case ne s'éteint jamais d'un coup
      }
    }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(S, 1));
    g.instanceCount = n;
    this.matBrume ||= this._mat(BRUME_VS, BRUME_FS, { uCol: { value: new THREE.Color(0x96805a) } });
    Object.assign(this.matBrume.uniforms, this.u);
    const m = this.brume = new THREE.Mesh(g, this.matBrume);
    m.frustumCulled = false; m.renderOrder = 7;
    this.group.add(m);
  }

  _nappe() {
    const cells = this.e.grid.cells, R = this.e.rivers;
    for (const k of ['nappe', 'nappeEau']) if (this[k]) { this.group.remove(this[k]); this[k].geometry.dispose(); this[k] = null; }
    const sol = { P: [], V: [], K: [], E: [] }, eau = { P: [], V: [], K: [], E: [] };
    // Un hexagone en 6 secteurs ; le secteur j (vers la voisine c.n[j]) déborde jusqu'à 1,3 pour se fondre dans la voisine si suite(voisine), sinon s'arrête au bord
    const hex = (L, c, y, v, kind, suite) => {
      for (let j = 0; j < 6; j++) {
        const a = CORNERS[j], b = CORNERS[(j + 1) % 6], R = suite(c.n[j]) ? 1.3 : 1;
        L.P.push(c.x, y, c.z, c.x + a[0] * R, y, c.z + a[1] * R, c.x + b[0] * R, y, c.z + b[1] * R);
        L.V.push(v, v, v); L.K.push(kind, kind, kind); L.E.push(0, 1, 1);
      }
    };
    for (const [i, v] of this.sol) { const c = cells[i]; if (c.h >= 0) hex(sol, c, c.h + 0.008, v, 0, n => n && Math.abs(n.h - c.h) < 0.03); }
    for (const [i, v] of this.eau) {
      const c = cells[i];
      if (c.h < 0) hex(eau, c, 0.012, v, 1, () => true); // (sous la terre voisine, le débord est caché)
    }
    // les rivières : un ruban sale sur le leur ; d'une case à l'autre, la saleté monte et descend sans couture (−v : elle finit à 0 au bord d'une ville, qui a sa propre eau)
    for (const { i, lit, av, ap } of R?.bras || []) {
      const v = this.eau.get(i) || 0, [a, b] = [av, ap].map((o) => (!o ? v : R.portes?.has(o) ? -v : this.eau.get(o.i) || 0)), n = lit.length - 1; if (!v && !a && !b) continue;
      ruban(sol, lit, lit.map((_, k) => (k * 2 < n ? (a + v) / 2 + (v - a) * k / n : v + (b - v) * (k / n - 0.5))));
    }
    const poser = (L, k, offset) => {
      if (!L.P.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(L.P, 3));
      for (const [a, d] of [['aV', L.V], ['aK', L.K], ['aE', L.E]]) g.setAttribute(a, new THREE.Float32BufferAttribute(d, 1));
      this.matNappe ||= Object.assign(this._mat(NAPPE_VS, NAPPE_FS, { uSol: { value: new THREE.Color(0x968660) }, uEau: { value: new THREE.Color(0xa09048) }, uEcume: { value: new THREE.Color(0xeee4b4) } }), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      Object.assign(this.matNappe.uniforms, this.u);
      const m = this[k] = new THREE.Mesh(g, this.matNappe);
      m.renderOrder = offset; this.group.add(m);
    };
    poser(sol, 'nappe', 3); poser(eau, 'nappeEau', 3);
  }
}

/** Ruban d'eau sale sur une rivière (un de Rivers.lits), v : sa saleté par point ; aE : 0 au milieu → 1 aux rives. */
function ruban(L, pts, v) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const nrm = (k) => { const [, , , w, nx, nz] = pts[k]; return [nx * w * 0.98, nz * w * 0.98]; };
    const a = pts[i], b = pts[i + 1], na = nrm(i), nb = nrm(i + 1), ya = a[2] + 0.004, yb = b[2] + 0.004;
    for (const s of [1, -1]) { // une moitié du ruban de chaque côté du milieu
      const A = [a[0] + na[0] * s, a[1] + na[1] * s], B = [b[0] + nb[0] * s, b[1] + nb[1] * s];
      L.P.push(a[0], ya, a[1], A[0], ya, A[1], b[0], yb, b[1], b[0], yb, b[1], A[0], ya, A[1], B[0], yb, B[1]);
      L.E.push(0, 0.7, 0, 0, 0.7, 0.7); L.V.push(v[i], v[i], v[i + 1], v[i + 1], v[i], v[i + 1]); for (let k = 0; k < 6; k++) L.K.push(1);
    }
  }
}

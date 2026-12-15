// ─────────────────────────────────────────────────────────────
//  Rivières : des rubans courbes d'une case à l'autre (du milieu du bord d'amont au milieu du bord d'aval, tirés vers un point
//  un peu décalé du centre), sur une berge de sable ; l'eau coule vers l'aval (reflets qui descendent le courant, écume des rives),
//  une cascade tombe quand la case suivante est plus basse. Teintes : crue (eau boueuse), pollution, gel (l'eau blanchit et s'arrête).
//  Le tracé est celui des jeux de web_engine (mêmes courbes que leurs barques) : points() et falls le donnent.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, NOISE_GLSL, ATMOS_PARS, atmosGLSL, surfaceMaterial, EAU_GLSL } from './shared.js';

/** Le hasard stable de web_engine (même tracé que les jeux). */
function hache(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const EAU = new THREE.Color(0x46a9dd), HIVER = new THREE.Color(0xbfe4f5), GEL = new THREE.Color(0xeaf3f7), CRUE = new THREE.Color(0x8f8460), SALE = new THREE.Color(0x6f7f45);
const SABLE = new THREE.Color(0xdccf96);

/** Un ruban plat le long de pts ([x, y, z, flot]) de demi-largeur w (un nombre ou un par point), versé dans P (positions), F (flot, côté). */
function ruban(P, F, pts, w) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], perp = (k) => { const p = pts[Math.max(0, k - 1)], n = pts[Math.min(pts.length - 1, k + 1)], dx = n[0] - p[0], dz = n[2] - p[2], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
    const pa = perp(i), pb = perp(i + 1), wa = w[i] ?? w, wb = w[i + 1] ?? w;
    const A1 = [a[0] + pa[0] * wa, a[1], a[2] + pa[1] * wa], A2 = [a[0] - pa[0] * wa, a[1], a[2] - pa[1] * wa];
    const B1 = [b[0] + pb[0] * wb, b[1], b[2] + pb[1] * wb], B2 = [b[0] - pb[0] * wb, b[1], b[2] - pb[1] * wb];
    P.push(...A1, ...B1, ...A2, ...A2, ...B1, ...B2);
    F.push(a[3], 1, b[3], 1, a[3], -1, a[3], -1, b[3], 1, b[3], -1);
  }
}
function geometrie(P, F, teinte = null) {
  const g = new THREE.BufferGeometry(), n = P.length / 3, N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) N[i * 3 + 1] = 1;
  if (teinte) { const K = new Float32Array(n * 3); for (let i = 0; i < n; i++) teinte.toArray(K, i * 3); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(F, 2));
  return g;
}

export class Rivers {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'rivieres';
    engine.scene.add(this.group);
    this.u = { uIceR: { value: 0 } };
    this.bankMat = surfaceMaterial({ snow: true, roughness: 0.95 }); // (sable dans les sommets ; la couleur du matériau, un jeu la règle : crue, vues)
    this.bankMat.polygonOffset = true; this.bankMat.polygonOffsetFactor = -1; this.bankMat.polygonOffsetUnits = -1;
    const m = this.waterMat = new THREE.MeshStandardMaterial({ color: EAU, roughness: 0.18, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.eau = m.defines.EAU = 0; // niveau de l'eau (engine.q.eau) : 1 et 2, vaguelettes, ciel reflété et reflet du soleil, comme la mer
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, this.u, { uSunCol: this.e.terrain?.waterUniforms.uSunCol ?? { value: new THREE.Color(0) } });
      sh.vertexShader = 'attribute vec2 aFlow;\nvarying vec2 vFlow;\nvarying vec3 vWPr;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = aFlow;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n vWPr = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = `varying vec2 vFlow;\nvarying vec3 vWPr;\nuniform float uTime, uIceR;\n${ATMOS_PARS}\n${NOISE_GLSL}
        #if EAU >= 1
          ${EAU_GLSL}
          uniform vec3 uSunDir, uSunCol; uniform vec2 uCloudOff; uniform float uCloudShadow;
        #endif\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float run = uTime * (1.0 - uIceR);
          float st = vnoise(vec2(vFlow.y * 2.5, vFlow.x * 3.0 - run * 1.1)) * 0.6 + vnoise(vec2(vFlow.y * 6.0, vFlow.x * 7.0 - run * 2.3)) * 0.4;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.0), smoothstep(0.6, 0.85, st) * 0.4 * (1.0 - uIceR));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95), smoothstep(0.75, 1.0, abs(vFlow.y)) * 0.35);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          #if EAU >= 1
            vec2 sl = vaguelettes(vWPr.xz, run, length(fwidth(vWPr.xz))) * 0.06;
            normal = normalize(normal + (viewMatrix * vec4(sl.x, 0.0, sl.y, 0.0)).xyz);
          #endif`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          #if EAU >= 1
            float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
            vec3 nW = (vec4(normal, 0.0) * viewMatrix).xyz;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, cielReflet(reflect(normalize(vWPr - cameraPosition), nW), vWPr.xz, uCloudOff, uCloudShadow), (0.08 + 0.92 * fres) * 0.7 * (1.0 - uIceR));
            vec3 Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
            gl_FragColor.rgb += uSunCol * pow(max(dot(reflect(-normalize(vViewPosition), normal), Lv), 0.0), 140.0) * 1.2 * (1.0 - uIceR);
          #endif`)
        .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + atmosGLSL('vWPr'));
    };
    m.customProgramCacheKey = () => 'riviere';
    this.pts = new Map(); this.falls = [];
  }

  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.geometry.dispose(); }
    for (const c of this.e.grid?.cells || []) c.river = false;
    this.pts = new Map(); this.falls = [];
  }

  /** Les rivières de la carte : chaînes d'indices de cellules de engine.grid, d'amont en aval (les cases d'eau sont sautées ;
   *  la dernière case de terre se jette dans la suivante). */
  build(chains) {
    this.clear();
    const cells = this.e.grid.cells, W = { P: [], F: [] }, B = { P: [], F: [] }, C = { P: [], F: [] };
    const niveau = (c) => Math.max(c.h, this.e.waterLevel || 0);
    for (const ch of chains) {
      let flot = 0;
      ch.forEach((i, n) => {
        const c = cells[i]; if (!c || c.h < 0) return;
        c.river = true;
        const av = cells[ch[n - 1]], ap = cells[ch[n + 1]], milieu = (o) => [(c.x + o.x) / 2, (c.z + o.z) / 2];
        const A = av ? milieu(av) : [c.x + 0.2, c.z - 0.2], Bp = ap ? milieu(ap) : [c.x - 0.15, c.z + 0.15];
        const col = c.col ?? c.q, row = c.row ?? c.r, M = [c.x + (hache(col, row, 5) - 0.5) * 0.4, c.z + (hache(col, row, 6) - 0.5) * 0.4], pts = [];
        for (let s = 0; s <= 12; s++) {
          const t = s / 12, x = (1 - t) ** 2 * A[0] + 2 * t * (1 - t) * M[0] + t * t * Bp[0], z = (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * M[1] + t * t * Bp[1];
          if (s) { const p = pts[pts.length - 1]; flot += Math.hypot(x - p[0], z - p[2]); }
          pts.push([x, c.h + 0.012, z, flot]);
        }
        this.pts.set(i, pts.map(p => [p[0], p[2]]));
        const w = (av ? 0.19 : 0.12) * (ch.large || 1); // (ch.large : un grand fleuve, plus large)
        ruban(B.P, B.F, pts.map(p => [p[0], c.h + 0.006, p[2], p[3]]), w + 0.11);
        ruban(W.P, W.F, pts, w);
        // une cascade quand la case suivante est plus basse (ou l'eau)
        if (ap && niveau(ap) < c.h - 0.05) {
          const dh = c.h - niveau(ap), g = new THREE.BoxGeometry(0.03, dh, 2 * w).toNonIndexed();
          g.rotateY(-Math.atan2(ap.z - c.z, ap.x - c.x)); g.translate(Bp[0], niveau(ap) + dh / 2 + 0.012, Bp[1]);
          const p = g.attributes.position.array;
          for (let k = 0; k < p.length; k += 3) { C.P.push(p[k], p[k + 1], p[k + 2]); C.F.push(flot - p[k + 1] * 3, 0); }
          this.falls.push({ x: Bp[0], y: niveau(ap) + 0.02, z: Bp[1] });
        }
      });
    }
    const poser = (L, mat, ombre) => { if (!L.P.length) return; const m = new THREE.Mesh(geometrie(L.P, L.F, mat === this.bankMat ? SABLE : null), mat); m.receiveShadow = ombre; this.group.add(m); };
    poser(B, this.bankMat, true); poser(W, this.waterMat, false); poser(C, this.waterMat, false);
  }

  update() {
    const n = this.e.q.eau ?? 0;
    if (n !== this.eau) { this.eau = this.waterMat.defines.EAU = n; this.waterMat.needsUpdate = true; }
  }

  /** Les points du tracé des rivières, par case ([x, z]). */
  points() { return this.pts; }

  /** Teintes de l'eau (0 à 1) : crue (boueuse), pollution, gel (blanchit, le courant s'arrête), hiver (eau pâle). La neige
   *  sur les berges est celle du moteur. */
  setTint({ flood = 0, dirty = 0, ice = 0, winter = 0 } = {}) {
    this.waterMat.color.copy(EAU).lerp(HIVER, Math.max(ice, winter)).lerp(GEL, ice * 0.6).lerp(CRUE, flood * 0.7).lerp(SALE, dirty * 0.65);
    this.u.uIceR.value = Math.min(1, ice * 1.2);
  }
}

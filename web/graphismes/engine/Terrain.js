// ─────────────────────────────────────────────────────────────
//  Terrain : piliers hexagonaux (dessus biseauté + flancs blancs), eau, lave.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CORNERS, DIRS } from './hex.js';
import { BIOMES } from './biomes.js';
import { makeRng } from './noise.js';
import { U, surfaceMaterial, NOISE_GLSL, ATMOS_PARS, atmosGLSL } from './shared.js';

const BOTTOM = -3.2;   // base des piliers en bordure de carte
const INNER = 0.93;    // rayon du dessus (le reste = liseré blanc aux ruptures de niveau)
const _c = new THREE.Color(), _c2 = new THREE.Color();
const VERTS = new Set(['grass', 'meadow', 'forest', 'jungle', 'swamp']), SAISONS = { 0: [0xa59a78, 0.45], 1: [0xa6d860, 0.25], 3: [0xc8a050, 0.35] };
// 1 herbe · 2 sable · 3 terre craquelée · 4 roche · 5 neige · 6 boue/volcan
const SOIL = { grass: 1, meadow: 1, forest: 1, jungle: 1, tundra: 1, beach: 2, desert: 2, shallow: 8, deep: 2, savanna: 3, rock: 4, snow: 5, marsh: 6, swamp: 6, volcanic: 7 };

/** Eau abritée (rivière, lac, anse) : une case d'eau avec beaucoup de terre à deux cases à la ronde. */
export function abrite(c) {
  if (c.h >= 0) return false;
  let t = 0, l = 0; for (const n of c.n) if (n) for (const m of n.n) if (m) { t++; if (m.h >= 0) l++; }
  return t > 0 && l / t > 0.42;
}

/** Petit constructeur de géométrie non indexée à couleurs par sommet. */
export class MeshBuilder {
  constructor() { this.p = []; this.c = []; this.s = []; this.soil = 0; }
  tri(a, b, c, ca, cb = ca, cc = ca, expect = null) {
    if (expect) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * expect[0] + ny * expect[1] + nz * expect[2] < 0) { [b, c] = [c, b]; [cb, cc] = [cc, cb]; }
    }
    this.p.push(...a, ...b, ...c);
    this.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    this.s.push(this.soil, this.soil, this.soil);
  }
  quad(a, b, c, d, ca, cb, cc, cd, expect) { // a-b-c-d dans l'ordre du contour
    this.tri(a, b, c, ca, cb, cc, expect);
    this.tri(a, c, d, ca, cc, cd, expect);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSoil', new THREE.Float32BufferAttribute(this.s, 1));
    g.computeVertexNormals(); // non indexé → normales de facettes (rendu low-poly)
    return g;
  }
}

export class Terrain {
  constructor(engine) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    engine.scene.add(this.group);
    this.material = surfaceMaterial({ snow: true, roughness: 0.92, soil: true });
    this.brown = 0.8; // part d'eau brune dans les rivières, les lacs et les anses (0 : eau claire partout)
    this.season = 2; // 0 hiver (herbe jaunie), 1 printemps (vert tendre), 2 été, 3 automne (herbe rousse)
    this.waterUniforms = {
      uDepthTex: { value: null }, uExtent: { value: 40 }, uCenter: { value: new THREE.Vector2() },
      uDeep: { value: new THREE.Color(0x1d5fb0) }, uShallow: { value: new THREE.Color(0x5fd6d0) },
      uMud: { value: new THREE.Color(0x9a5236) }, uSky: { value: new THREE.Color(0xbfd8f0) },
      uWave: { value: 1 }, uFlecks: { value: 0.4 }, uRain: { value: 0 }, uFlood: { value: 0 }, uIce: { value: 0 }, uSeaIce: { value: 1 }, // uSeaIce : part de la glace qui prend hors des lacs (c.lake)
      uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
    };
  }

  build(grid) {
    this.grid = grid;
    this.dispose();
    this.buildPillars();
    this.buildWater();
    this.buildLava();
  }

  /** La saison (0 hiver … 3 automne) : la couleur des prairies et des forêts change. */
  setSeason(s) { if (s === this.season) return; this.season = s; if (this.grid) this.rebuildPillars(); }

  rebuildPillars() {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.buildPillars();
    this.buildDepthTexture();
    this.buildLava();
  }

  dispose() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.geometry?.dispose(); }
    this.mesh = this.water = this.lava = null;
  }

  /** Couleur du dessus d'une cellule (avec variation douce). */
  topColor(c, rng) {
    const b = BIOMES[c.biome] || BIOMES.grass;
    let hex = b.top;
    if (b.alt) hex = b.alt[Math.floor(rng() * b.alt.length)];
    _c.setHex(hex);
    const v = 0.93 + rng() * 0.12;
    _c.multiplyScalar(v);
    const S = SAISONS[this.season];
    if (S && VERTS.has(c.biome)) _c.lerp(_c2.setHex(S[0]), S[1]);
    // Petites taches plus jaunes sur les prairies
    if ((c.biome === 'grass' || c.biome === 'meadow') && rng() < 0.25) _c.lerp(_c2.setHex(0xc9c95a), 0.35);
    if (this.brown && abrite(c)) _c.lerp(_c2.setHex(0x8e5a3e), 0.85 * this.brown); // lit de rivière : terre rouge sous l'eau brune
    if (c.biome === 'savanna' && rng() < 0.3) _c.lerp(_c2.setHex(0x9a9a45), 0.35);
    return _c.clone();
  }

  buildPillars() {
    const grid = this.grid, mb = new MeshBuilder();
    const rng = makeRng(grid.seed + ':terrain');
    const UP = [0, 1, 0];
    const tops = new Map(); for (const c of grid.cells) tops.set(c, this.topColor(c, rng));
    for (const c of grid.cells) {
      const b = BIOMES[c.biome] || BIOMES.grass;
      const h = c.h, cx = c.x, cz = c.z;
      const top = tops.get(c);
      // Couleur d'un coin : moyenne des cases de même niveau qui s'y touchent → le sol se fond d'une case à l'autre, sans contour
      const coin = [0, 1, 2, 3, 4, 5].map((i) => {
        const k = top.clone(); let w = 1;
        for (const n of [c.n[(i + 5) % 6], c.n[i]]) if (n && Math.abs(n.h - h) < 0.03) { k.add(tops.get(n)); w++; }
        return k.multiplyScalar(1 / w);
      });
      const side = new THREE.Color(b.side);
      const sideDark = side.clone().multiplyScalar(0.86);
      const center = [cx, h, cz];
      const inner = CORNERS.map(([x, z]) => [cx + x * INNER, h, cz + z * INNER]);
      // Dessus (texture procédurale selon le biome)
      mb.soil = SOIL[c.biome] || 0;
      for (let i = 0; i < 6; i++) mb.tri(center, inner[i], inner[(i + 1) % 6], top, coin[i], coin[(i + 1) % 6], UP);
      // Biseau + flancs, arête par arête
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6, nb = c.n[i];
        const nh = nb ? nb.h : BOTTOM;
        const drop = h - nh;
        const cliff = drop > 0.03, big = drop > 0.2;
        const bev = big ? 0.045 : cliff ? 0.025 : 0;
        const rimK = c.biome === 'volcanic' ? 0.18 : c.h < 0 ? 0 /* pas de liseré sous l'eau : le fond du lagon reste uni */ : big ? 0.88 : 0.6;
        const rim = cliff ? top.clone().lerp(_c2.setHex(0xffffff), rimK) : null;
        mb.soil = cliff ? 0 : SOIL[c.biome] || 0; // à plat, la texture du sol continue jusqu'au bord
        const o0 = [cx + CORNERS[i][0], h - bev, cz + CORNERS[i][1]];
        const o1 = [cx + CORNERS[j][0], h - bev, cz + CORNERS[j][1]];
        const a = Math.PI / 3 * i;
        const outN = [Math.cos(a), 0, Math.sin(a)];
        mb.quad(inner[i], inner[j], o1, o0, rim || coin[i], rim || coin[j], rim || coin[j], rim || coin[i], [outN[0], 1, outN[2]]);
        mb.soil = 0;
        if (cliff) {
          const yb = Math.max(nh - 0.06, BOTTOM); // descend un peu sous le voisin : aucune fente visible
          const b0 = [o0[0], yb, o0[2]], b1 = [o1[0], yb, o1[2]];
          // Dégradé : plus sombre en bas (occlusion ambiante simulée)
          const t = Math.min(1, (h - yb) / 2.5);
          const bottomCol = side.clone().lerp(sideDark, 0.35 + 0.65 * t);
          mb.quad(o0, o1, b1, b0, side, side, bottomCol, bottomCol, outN);
        }
      }
    }
    const geo = mb.build();
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'pillars';
    this.group.add(this.mesh);
  }

  /** Texture de profondeur pour l'eau : R = profondeur, G = boue (marais), B = froid. */
  buildDepthTexture() {
    const grid = this.grid, N = 256, E = grid.extent + 3;
    const data = new Float32Array(N * N * 3), lac = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = (grid.cx || 0) + (x + 0.5) / N * 2 * E - E, wz = (grid.cz || 0) + (y + 0.5) / N * 2 * E - E;
      const c = grid.at(wx, wz);
      const k = (y * N + x) * 3;
      if (!c) { data[k] = 1; data[k + 1] = 0; data[k + 2] = 0.5; continue; }
      lac[y * N + x] = c.lake ? 255 : 0;
      data[k] = c.h >= 0 ? 0 : Math.min(1, -c.h / 2.2);
      data[k + 1] = c.biome === 'marsh' ? 1 : 0;
      data[k + 2] = 1 - (c.temp ?? 0.5);
    }
    // Flou 3×3 en deux passes pour adoucir les rivages
    for (let pass = 0; pass < 2; pass++) {
      const src = data.slice();
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += src[((y + dy) * N + x + dx) * 3 + ch];
        data[(y * N + x) * 3 + ch] = s / 9;
      }
    }
    // Eau abritée (rivière, lac, anse, voir abrite) et ses berges, adoucies par un flou → eau brune ; la côte ouverte reste claire
    const abri = new Map(); for (const c of grid.cells) abri.set(c, abrite(c));
    let terre = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = grid.at((grid.cx || 0) + (x + 0.5) / N * 2 * E - E, (grid.cz || 0) + (y + 0.5) / N * 2 * E - E);
      terre[y * N + x] = c && (abri.get(c) || (c.h >= 0 && c.n.some(n => n && abri.get(n)))) ? 1 : 0;
    }
    const R = Math.max(1, Math.round(0.9 / (2 * E / N)));
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const src = terre; terre = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let s = 0;
        for (let k = -R; k <= R; k++) s += src[Math.min(N - 1, Math.max(0, y + k * dy)) * N + Math.min(N - 1, Math.max(0, x + k * dx))];
        terre[y * N + x] = s / (2 * R + 1);
      }
    }
    const rgba = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) {
      const abri = Math.min(1, Math.max(0, (terre[i] - 0.25) / 0.5)) * this.brown;
      rgba[i * 4] = data[i * 3] * 255; rgba[i * 4 + 1] = Math.max(data[i * 3 + 1], abri) * 255;
      rgba[i * 4 + 2] = data[i * 3 + 2] * 255; rgba[i * 4 + 3] = lac[i];
    }
    this.waterUniforms.uDepthTex.value?.dispose();
    const tex = new THREE.DataTexture(rgba, N, N, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    this.waterUniforms.uDepthTex.value = tex;
    this.waterUniforms.uExtent.value = E;
    this.waterUniforms.uCenter.value.set(grid.cx || 0, grid.cz || 0);
  }

  buildWater() {
    this.buildDepthTexture();
    const size = this.grid.extent * 2 + 900;
    const geo = new THREE.PlaneGeometry(size, size, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, depthWrite: false });
    const wu = this.waterUniforms;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, wu, { uTime: U.uTime, uCloudShadow: U.uCloudShadow, uCloudOff: U.uCloudOff, uHFog: U.uHFog, uHFogTop: U.uHFogTop, uFowTex: U.uFowTex, uFowExtent: U.uFowExtent, uFowCenter: U.uFowCenter, uFowOn: U.uFowOn, uSunDir: U.uSunDir, uNight: U.uNight });
      sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = `varying vec3 vWPos;
        uniform sampler2D uDepthTex; uniform vec2 uCenter; uniform float uExtent, uTime, uWave, uFlecks, uRain, uFlood, uIce, uSeaIce, uCloudShadow, uNight;
        uniform vec3 uDeep, uShallow, uMud, uSky, uSunDir, uSunCol; uniform vec2 uCloudOff;
        ${ATMOS_PARS}
        ${NOISE_GLSL}
        // Ronds de pluie : anneaux qui s'élargissent sur une grille aléatoire
        float ripples(vec2 p, float sc, float sp){
          vec2 g = p * sc; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
          float ph = h21(id); vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5;
          float tt = fract(uTime * sp + ph); float d = length(f - o * 0.5);
          return (1.0 - smoothstep(0.0, 0.035, abs(d - tt * 0.45))) * (1.0 - tt);
        }
        ` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 duv = (vWPos.xz - uCenter) / (2.0 * uExtent) + 0.5;
          float inside = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
          vec4 dt = texture2D(uDepthTex, clamp(duv, 0.0, 1.0));
          float depth = mix(1.0, dt.r, inside);
          float mud = dt.g * inside;
          vec3 wc = mix(uShallow, uDeep, smoothstep(0.03, 0.6, depth));
          wc = mix(wc, uDeep * vec3(0.7, 0.85, 1.0), smoothstep(0.6, 1.0, depth) * 0.6);
          wc = mix(wc, uMud * mix(vec3(1.0), vec3(0.2, 0.24, 0.5), uNight), min(1.0, mud * 1.15)); // la nuit, l'eau brune s'assombrit et bleuit comme la mer
          float n1 = vnoise(vWPos.xz * 2.6 + vec2(uTime * 0.35, uTime * 0.21));
          float n2 = vnoise(vWPos.xz * 5.3 - vec2(uTime * 0.27, -uTime * 0.31));
          float shore = 1.0 - smoothstep(0.0, 0.11, depth);
          float landW = (1.0 - smoothstep(0.0, 0.03, depth)) * inside;
          float marais = smoothstep(0.82, 1.0, mud); // seul le marais est sans écume ni vagues
          float foam = smoothstep(0.62, 0.8, n1 * 0.6 + n2 * 0.4) * shore * (1.0 - marais) * (1.0 - landW * clamp(uFlood * 3.0, 0.0, 1.0));
          float flecks = smoothstep(0.9, 0.97, vnoise(vWPos.xz * 1.1 + vec2(uTime * 0.12, uTime * 0.05))) * uFlecks * smoothstep(0.2, 0.6, depth);
          flecks += smoothstep(0.8, 0.92, vnoise(vWPos.xz * 1.9 + vec2(uTime * 0.1, uTime * 0.06)) * (0.75 + 0.25 * n2)) * mud * (1.0 - marais) * (1.0 - smoothstep(0.05, 0.4, depth)) * smoothstep(0.0, 0.03, depth) * 1.3;
          // Crue : eau boueuse au-dessus des terres basses
          wc = mix(wc, uMud * 1.15, landW * uFlood * 0.75);
          float rip = (ripples(vWPos.xz, 2.3, 1.4) + ripples(vWPos.xz + 17.0, 3.7, 1.9)) * uRain;
          // Vagues qui viennent lécher la côte (lignes d'écume qui avancent)
          float wl = sin(depth * 75.0 - uTime * 1.7 + n1 * 3.0);
          float waves = smoothstep(0.82, 0.98, wl) * (1.0 - smoothstep(0.03, 0.17, depth)) * smoothstep(0.0, 0.025, depth) * (1.0 - marais) * (1.0 - landW);
          foam = max(foam, waves * 0.8);
          diffuseColor.rgb = mix(wc, vec3(1.0), clamp(foam * 0.85 + flecks * 0.6 + rip * 0.55, 0.0, 1.0));
          diffuseColor.a = max(max(mix(0.28, 0.97, smoothstep(0.0, 0.55, depth)), foam), min(1.0, mud * 1.2) * mix(0.5, 0.93, smoothstep(0.0, 0.45, depth)));
          // Gel : la glace prend depuis les rivages (et partout en zone froide)
          float iceM = uIce * mix(uSeaIce, 1.0, dt.a) * (1.0 - smoothstep(0.08 + dt.b * 0.5, 0.3 + dt.b * 0.6, depth));
          float crack = smoothstep(0.02, 0.0, abs(vnoise(vWPos.xz * 2.2) - 0.5)) * 0.25;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.94, 1.0) - crack, iceM);
          diffuseColor.a = mix(diffuseColor.a, 1.0, iceM);
          diffuseColor.rgb *= 1.0 - cloudShade(vWPos.xz, uCloudOff, uCloudShadow) * 0.4;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // Couleur propre de l'eau (diffusion sous la surface) : la mer reste bleue même sous une lumière chaude
          totalEmissiveRadiance += diffuseColor.rgb * (0.32 * (1.0 - uNight * 0.8)) * (1.0 - iceM);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec2 wp = vWPos.xz; float tt = uTime;
          vec3 dn = vec3(sin(wp.x * 1.7 + tt * 1.3) * 0.5 + sin(wp.x * 3.1 - wp.y * 2.3 + tt * 2.1) * 0.35, 0.0,
                         cos(wp.y * 1.9 + tt * 1.1) * 0.5 + sin(wp.y * 2.7 + wp.x * 1.3 - tt * 1.7) * 0.35);
          normal = normalize(normal + (viewMatrix * vec4(dn * 0.09 * uWave * (1.0 - iceM), 0.0)).xyz);`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky * 1.08, fres * (0.75 - 0.4 * mud)); // l'eau brune reflète moins le ciel
          gl_FragColor.a = max(gl_FragColor.a, fres * 0.9);
          // Reflet du soleil : traînée scintillante sur les vaguelettes
          vec3 Vv = normalize(vViewPosition);
          vec3 Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          float sp = pow(max(dot(reflect(-Vv, normal), Lv), 0.0), 140.0);
          float spark = smoothstep(0.5, 0.9, vnoise(vWPos.xz * 7.0 + uTime * 0.9));
          gl_FragColor.rgb += uSunCol * sp * (0.5 + spark * 1.8) * (1.0 - iceM) * (1.0 - mud * 0.7);
          gl_FragColor.a = max(gl_FragColor.a, min(1.0, sp * 2.0));`)
        .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + atmosGLSL('vWPos', 0.3, 0.55, 0.85));
    };
    this.water = new THREE.Mesh(geo, mat);
    this.water.receiveShadow = true;
    this.water.renderOrder = 2;
    this.water.userData.ao = true;
    this.water.name = 'water';
    this.group.add(this.water);

    // Fond sombre très large sous la mer (évite de voir le ciel à travers l'eau)
    const floorGeo = new THREE.PlaneGeometry(size, size); floorGeo.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(floorGeo, new THREE.MeshBasicMaterial({ color: 0x0d2a4a }));
    this.floor.position.y = BOTTOM - 0.05;
    this.group.add(this.floor);
  }

  /** Lave : disques lumineux (HDR) sur les cellules en fusion. */
  /** La lave (surface animée, coulées, halos, lumière) est gérée par le module Volcano. */
  buildLava() { this.engine.volcano?.build(this.grid); }


  update(dt, t) {
  }
}

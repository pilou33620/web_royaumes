// ─────────────────────────────────────────────────────────────
//  Uniformes partagés par tous les matériaux (temps, vent, météo, nuit, brouillards…)
//  et « patch » de shader qui ajoute aux surfaces :
//   neige / grêle, sol mouillé + flaques, ombres de nuages, sécheresse, givre,
//   textures de sol procédurales (herbe, sable, terre craquelée, roche, neige, boue),
//   feuillage « peint » (mouchetures + reflets chauds), brouillard de vallée,
//   brouillard de guerre (zones inexplorées délavées) et balancement au vent.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const blankFow = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
blankFow.needsUpdate = true;

export const U = {
  uTime: { value: 0 },
  uWind: { value: 0.4 },
  uSnow: { value: 0 },          // 0 → 1 : couverture neigeuse (ou de grêle)
  uWet: { value: 0 },           // 0 → 1 : sol mouillé, flaques
  uNight: { value: 0 },         // 0 jour → 1 nuit
  uCloudShadow: { value: 0.2 }, // force des ombres de nuages
  uCloudOff: { value: new THREE.Vector2() }, // décalage des ombres (vent)
  uDry: { value: 0 },           // 0 → 1 : sécheresse (canicule)
  uFrost: { value: 0 },         // 0 → 1 : givre
  uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3) }, // direction du soleil (monde)
  uHFog: { value: 0.12 },       // densité du brouillard de vallée
  uHFogTop: { value: 0.8 },     // hauteur du brouillard de vallée
  uFowTex: { value: blankFow }, // masque d'exploration (1 = exploré)
  uFowOn: { value: 0 },         // brouillard de guerre actif
  uFowExtent: { value: 50 },    // demi-taille couverte par le masque
  uFowCenter: { value: new THREE.Vector2() }, // centre de la carte (grid.cx, grid.cz)
};

export const NOISE_GLSL = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float cloudShade(vec2 p, vec2 off, float k){
    float n = vnoise(p * 0.045 + off) * 0.6 + vnoise(p * 0.11 + off * 1.7) * 0.4;
    return smoothstep(0.62 - k * 0.28, 0.78 - k * 0.25, n) * min(1.0, k * 1.4);
  }`;

/** Déclarations pour le brouillard de vallée et le brouillard de guerre. */
export const ATMOS_PARS = `
  uniform float uHFog, uHFogTop, uFowExtent, uFowOn; uniform vec2 uFowCenter; uniform sampler2D uFowTex;`;

/** Code à insérer après <fog_fragment> : wp = nom de la variable de position monde (vec3). */
export function atmosGLSL(wp, fogK = 1, fowK = 1, washK = 0.42) {
  return `{
    #ifdef USE_FOG
      vec3 aFog = fogColor;
    #else
      vec3 aFog = vec3(0.8, 0.85, 0.9);
    #endif
    // Brouillard de vallée : épouse les terres basses, les plateaux en sortent
    float hf = (1.0 - smoothstep(-0.15, uHFogTop, ${wp}.y)) * uHFog * (0.3 + 1.1 * smoothstep(0.3, 0.75, vnoise(${wp}.xz * 0.09 + vec2(uTime * 0.02, uTime * 0.013))));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, aFog, clamp(hf * ${fogK.toFixed(2)}, 0.0, 0.9));
    // Brouillard de guerre : zones inexplorées délavées et voilées
    vec2 fuv = (${wp}.xz - uFowCenter) / (2.0 * uFowExtent) + 0.5;
    float un = (1.0 - texture2D(uFowTex, clamp(fuv, 0.0, 1.0)).r) * uFowOn;
    float lum = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
    vec3 wash = mix(vec3(lum), aFog, ${washK.toFixed(2)}) * 0.9 + 0.035;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, wash, un * ${(0.66 * fowK).toFixed(2)});
  }`;
}

/** Textures de sol (attribut aSoil) : 1 herbe · 2 sable · 3 terre craquelée · 4 roche · 5 neige · 6 boue/volcan. */
const SOIL_GLSL = `{
    float upD = smoothstep(0.6, 0.9, vWN.y);
    vec2 q = vWP.xz;
    if (vSoil > 0.5 && vSoil < 1.5) {          // herbe : taches, brins, terre nue
      float n = vnoise(q * 2.3) * 0.55 + vnoise(q * 7.0) * 0.25 + vnoise(q * 26.0) * 0.2;
      diffuseColor.rgb *= mix(1.0, 0.8 + 0.4 * n, upD);
      float dirt = smoothstep(0.74, 0.82, vnoise(q * 1.1 + 7.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.27, 0.16), dirt * 0.4 * upD);
      float fl = smoothstep(0.86, 0.9, vnoise(q * 34.0)) * smoothstep(0.5, 0.7, vnoise(q * 0.8 + 21.0)) * upD; // fleurettes, par plages
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.0, 0.98, 0.9), vec3(1.0, 0.85, 0.3), step(0.5, h21(floor(q * 34.0)))), fl * 0.5);
    } else if (vSoil > 1.5 && vSoil < 2.5) {   // sable : rides de dunes
      float r = sin((q.x * 0.8 + q.y * 0.6) * 9.0 + vnoise(q * 1.5) * 5.0) * 0.5 + 0.5;
      diffuseColor.rgb *= mix(1.0, 0.88 + 0.16 * r + 0.06 * vnoise(q * 22.0), upD);
    } else if (vSoil > 2.5 && vSoil < 3.5) {   // terre craquelée (cellules de Voronoï)
      vec2 p = q * 3.2; vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h21(i + g), h21(i + g + 5.3));
        float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      float crack = 1.0 - smoothstep(0.03, 0.09, d2 - d1);
      diffuseColor.rgb *= mix(1.0, (0.86 + 0.18 * vnoise(q * 5.0)) * (1.0 - crack * 0.35), upD);
    } else if (vSoil > 3.5 && vSoil < 4.5) {   // roche : grain
      diffuseColor.rgb *= 0.78 + 0.36 * (vnoise(q * 9.0) * 0.7 + vnoise(q * 31.0) * 0.3);
    } else if (vSoil > 4.5 && vSoil < 5.5) {   // neige : grain scintillant
      diffuseColor.rgb *= 0.94 + 0.1 * vnoise(q * 30.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.86, 1.0), smoothstep(0.45, 0.75, vnoise(q * 1.4 + 5.0)) * 0.35 * upD); // congères bleutées
    } else if (vSoil > 5.5 && vSoil < 6.5) {   // boue : marbrures
      diffuseColor.rgb *= 0.82 + 0.3 * (vnoise(q * 4.0) * 0.6 + vnoise(q * 17.0) * 0.4);
    } else if (vSoil > 7.5) {                  // fond de lagon : herbiers sombres et taches de corail sur le sable
      float m = smoothstep(0.5, 0.68, vnoise(q * 0.9 + 3.0) * 0.65 + vnoise(q * 3.1) * 0.35);
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.92 + 0.14 * vnoise(q * 14.0)), vec3(0.16, 0.34, 0.42), m * 0.6 * upD);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.42, 0.4), smoothstep(0.74, 0.8, vnoise(q * 5.5 + 11.0)) * m * 0.7 * upD);
    } else if (vSoil > 6.5) {                  // roche volcanique : basalte + fissures incandescentes
      diffuseColor.rgb *= 0.75 + 0.35 * (vnoise(q * 5.0) * 0.6 + vnoise(q * 21.0) * 0.4);
      vec2 p = q * 2.6; vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h21(i + g + 1.7), h21(i + g + 9.1));
        float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      float crack = 1.0 - smoothstep(0.015, 0.05, d2 - d1);
      float pulse = 0.75 + 0.25 * sin(uTime * 1.3 + q.x * 2.0 + q.y * 1.7);
      soilGlow = vec3(2.2, 0.55, 0.1) * crack * upD * pulse * (0.25 + uNight * 0.8) * smoothstep(0.55, 0.8, vnoise(q * 0.7 + 4.0));
      diffuseColor.rgb *= 1.0 - crack * 0.3;
    }
  }`;

/**
 * Ajoute les effets à un MeshStandardMaterial.
 * sway : amplitude du balancement (active aussi le feuillage « peint ») ; swayBase : hauteur locale de départ ;
 * soil : textures de sol (géométrie avec attribut aSoil).
 */
export function patchSurface(mat, { snow = true, sway = 0, swayBase = 0.05, soil = false, foliage = sway > 0, rim = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `uniform float uTime;\nuniform float uWind;\nvarying vec3 vWN;\nvarying vec3 vWP;\n${soil ? 'attribute float aSoil;\nvarying float vSoil;\n' : ''}` + sh.vertexShader
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        vWN = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${soil ? 'vSoil = aSoil;' : ''}
        ${sway > 0 ? `
        #ifdef USE_BATCHING
          vec3 ip = batchingMatrix[3].xyz;
        #elif defined(USE_INSTANCING)
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = modelMatrix[3].xyz;
        #endif
        float sw = max(transformed.y - ${swayBase.toFixed(3)}, 0.0);
        float gust = 0.25 + uWind + uWind * uWind * 1.2 * (0.5 + 0.5 * sin(uTime * 0.7 + ip.x * 0.05));
        transformed.x += (sin(uTime * (1.7 + uWind) + ip.x * 0.8 + ip.z * 0.6) + uWind * 0.8) * gust * ${sway.toFixed(3)} * sw;
        transformed.z += cos(uTime * 1.3 + ip.z * 0.9 + ip.x * 0.3) * gust * ${(sway * 0.6).toFixed(3)} * sw;` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
          wp4 = batchingMatrix * wp4;
        #endif
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWP = (modelMatrix * wp4).xyz;`);
    sh.fragmentShader = `uniform float uSnow, uWet, uCloudShadow, uDry, uFrost, uTime, uNight;
      uniform vec2 uCloudOff; uniform vec3 uSunDir;
      varying vec3 vWN; varying vec3 vWP;
      ${soil ? 'varying float vSoil;' : ''}
      ${ATMOS_PARS}
      ${NOISE_GLSL}
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${soil ? 'vec3 soilGlow = vec3(0.0);\n' + SOIL_GLSL : ''}
        float upF = smoothstep(0.55, 0.85, vWN.y);
        ${foliage ? `
        // Feuillage peint : mouchetures + reflets jaunes côté soleil
        float spk = vnoise(vWP.xz * 16.0 + vWP.y * 11.0) * 0.6 + vnoise(vWP.xz * 41.0 - vWP.y * 23.0) * 0.4;
        diffuseColor.rgb *= 0.82 + 0.36 * spk;
        float sunF = dot(vWN, normalize(uSunDir)) * 0.5 + 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.26, 0.7) + vec3(0.04, 0.035, 0.0), smoothstep(0.5, 0.95, sunF) * (0.45 + 0.4 * spk));
        diffuseColor.rgb *= mix(vec3(0.6, 0.76, 0.84), vec3(1.0), smoothstep(0.15, 0.6, sunF));` : ''}
        float green = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 4.0, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.45, 0.45, 0.1))) * vec3(1.35, 1.12, 0.55), uDry * green * 0.85);
        ${snow ? `float snowM = upF * uSnow * (0.85 + 0.15 * vnoise(vWP.xz * 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98), snowM);
        float frostM = uFrost * (0.35 + 0.65 * upF) * (0.6 + 0.4 * vnoise(vWP.xz * 6.0 + 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.9, 1.0), frostM * 0.55);` : ''}
        float puddle = smoothstep(0.55, 0.72, vnoise(vWP.xz * 1.6)) * upF * smoothstep(0.3, 1.0, uWet);
        diffuseColor.rgb *= 1.0 - uWet * 0.22 - puddle * 0.25;
        diffuseColor.rgb *= 1.0 - cloudShade(vWP.xz, uCloudOff, uCloudShadow) * 0.42;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        ${foliage ? `#ifdef DOUBLE_SIDED
          normal *= faceDirection; // feuilles/brins : même éclairage des deux côtés (pas de revers noir)
        #endif` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${soil ? 'totalEmissiveRadiance += soilGlow;' : ''}
        ${rim ? `float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * rimF * 0.22 * (1.0 - uNight * 0.6);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.32, uWet * upF * 0.8);
        roughnessFactor = mix(roughnessFactor, 0.06, puddle);
        ${snow ? 'roughnessFactor = mix(roughnessFactor, 0.35, frostM * 0.6);' : ''}`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + atmosGLSL('vWP'));
  };
  mat.customProgramCacheKey = () => `surf9-${snow}-${sway}-${swayBase}-${soil}-${foliage}-${rim}`;
  return mat;
}

/** Matériau standard à couleurs de sommets, patché. */
export function surfaceMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.roughness ?? 0.88, metalness: 0 });
  return patchSurface(m, opts);
}

/** Couleur linéaire depuis un hexadécimal sRGB. */
export const col = (hex) => new THREE.Color(hex);

/** La saison en cours (0 hiver … 3 automne), posée par setSaison : lue par les modèles qui ont des arbres (quartiers, bâtiments). */
export const SAISON = { v: 2 };
/** La couleur et la taille d'un feuillage de modèle selon la saison (c : sa couleur d'été ; x, z : pour varier d'un arbre à l'autre). */
export const feuillage = (c, x, z) => saisonne('round', { color: c, dx: x, dz: z, s: 1 });
// ── Saisons : la couleur et la taille du feuillage d'une plante (feuillus, buissons, herbes, fleurs ; les conifères ne changent pas)
const AUTOMNE = [0xd9822b, 0xc9a13a, 0xb5562a, 0xe0b040, 0x9a6a2a, 0x7fa03a];
const PRINTEMPS = [0xa8d860, 0x9fd35a, 0xb5e070, 0xf2b5cf, 0xffffff];
const FEUILLUS = new Set(['round', 'bush', 'fbush']), FLEURS = new Set(['tulip', 'lilyf', 'flower']);
const pseudo = (it) => { const v = Math.sin(it.dx * 127.1 + it.dz * 311.7 + it.s * 74.7) * 43758.5453; return v - Math.floor(v); };
export function saisonne(kind, it, s = SAISON.v) {
  if (s === 2) return [it.color, 1];
  const h = pseudo(it);
  if (FLEURS.has(kind)) return [it.color, s === 1 ? 1.15 : s === 3 ? 0.5 : 0];   // fanées l'hiver, rares à l'automne
  if (kind === 'tuft' || kind === 'lawn' || kind === 'reed') return [s === 0 ? 0xb5a878 : s === 3 ? 0xc4ad62 : 0xb8e060, s === 0 ? 0.7 : 1];
  if (!FEUILLUS.has(kind)) return [it.color, 1];
  if (s === 0) return [0x8a7a66, 0.45];   // branches nues
  if (s === 3) return [AUTOMNE[Math.floor(h * AUTOMNE.length)], 1];
  return [h < 0.18 ? PRINTEMPS[3 + (h < 0.07 ? 1 : 0)] : PRINTEMPS[Math.floor(h * 3)], 1];   // quelques arbres en fleurs
}


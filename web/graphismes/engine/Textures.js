// ─────────────────────────────────────────────────────────────
//  Textures procédurales (engine.q.textures : 0 couleurs unies, 1024 ou 2048) : relief (normales), nuance de la couleur et rugosité de onze
//  matières, dessinées par un shader au chargement dans un tableau de textures (une couche par matière, mipmaps, anisotropie). Aucun fichier.
//  La texture module la couleur de sommet (son effet moyen est neutre : voir texGLSL), elle ne la remplace pas.
//  Les modèles n'ont pas d'UV : chaque facette, plane en low-poly, est projetée sur son propre plan (axe horizontal le long de la facette,
//  axe montant dans sa pente ; le plan du sol pour les dessus). Un seul échantillon par pixel (moins cher que le triplanaire, qui en prend
//  trois), et le repère de la facette sert aussi de repère tangent aux normales. Les dérivées viennent de la position monde (textureGrad) :
//  pas de couture de mipmap aux arêtes.
//  Mémoire (RGBA8, mipmaps compris) : 11 couches × 4 octets × 1,33 ≈ 59 Mio en 1024, ≈ 235 Mio en 2048 (plus, le temps de la génération,
//  une cible de travail de 4 ou 16 Mio). Durée : un rendu par couche et par passe ; TEX.ms est le temps de soumission (sans attendre le GPU).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

/** Les matières : couche du tableau, taille d'une répétition (P, unités monde ; un hexagone a un rayon de 1), profondeur du relief (D, monde). */
const M = {
  brique: [1, 0.0008], crepi: [1.5, 0.0005], tuile: [1, 0.0012], tole: [1, 0.0006], beton: [1.536, 0.0004], vitre: [1, 0.0005],
  asphalte: [2, 0.0012], herbe: [4, 0.006], terre: [3, 0.006], sable: [4, 0.003], roche: [3, 0.012],
};
const NOMS = Object.keys(M);
const L = Object.fromEntries(NOMS.map((n, i) => [n, i.toFixed(1)])); // (pour le GLSL : L.brique → '0.0')

/** L’état partagé : taille en cours (0 : rien), cible de rendu, durée de la dernière génération (ms), uniforme du tableau, matériaux à recompiler.
 *  shortcut: un seul jeu de textures par page (le dernier moteur qui change de qualité l’impose), à revoir si deux moteurs coexistent. */
export const TEX = { size: 0, rt: null, ms: 0, u: { value: null }, mats: new Set(), moteurs: new WeakSet() };

/** Aligne les textures sur engine.q.textures (au chargement et à chaque changement de qualité) : génère ou libère, puis fait recompiler les
 *  matériaux patchés (sans texture, leur shader est exactement celui d'avant : rien n'est ajouté). */
export function textures(engine) {
  const r = engine.renderer;
  engine.tex = TEX; // (lu par les tests et les mesures)
  if (r && engine.on && !TEX.moteurs.has(engine)) { TEX.moteurs.add(engine); engine.on('quality', () => textures(engine)); engine.on('contextrestored', () => { TEX.size = 0; TEX.rt = null; textures(engine); }); } // (la cible rendue est perdue avec le contexte)
  const size = r ? Math.min(engine.q?.textures ?? 0, r.capabilities.maxTextureSize) : 0;
  if (size === TEX.size) return;
  TEX.rt?.dispose(); TEX.rt = TEX.u.value = null; TEX.size = size;
  if (size) { const t0 = performance.now(); TEX.rt = generer(r, size); TEX.u.value = TEX.rt.texture; TEX.ms = performance.now() - t0; }
  for (const m of TEX.mats) m.needsUpdate = true;
}

// ── Génération ─────────────────────────────────────────────────
// Chaque matière rend h (relief 0…1), a (facteur de couleur, ≈ 1 en moyenne) et r (facteur de rugosité) sur une case [0,1)² qui se répète :
// bruits et cellules périodiques (période entière), fréquences coupées sous ~3 texels (uN) pour que 1024 et 2048 ne crénellent pas.
// Deux passes par couche (le relief n'est calculé qu'une fois par texel). Texel final : RG normale (pente du relief × D / P), B = a − 0,4, A = r / 1,6.
const GEN = `
  uniform float uL, uN; varying vec2 vUv;
  uint pcg(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v.x; }
  float hs(vec2 c, float s){ return float(pcg(uvec3(ivec3(int(c.x), int(c.y), int(s)))) & 0xffffffu) / 16777215.0; }
  float vn(vec2 p, vec2 N, float s){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 j = mod(i + 1.0, N); i = mod(i, N);
    return mix(mix(hs(i, s), hs(vec2(j.x, i.y), s), f.x), mix(hs(vec2(i.x, j.y), s), hs(j, s), f.x), f.y); }
  float vn(vec2 p, float N, float s){ return vn(p, vec2(N), s); }
  float fbm(vec2 uv, float N, float s){ float a = 1.0, t = 0.0, w = 0.0;
    for (int k = 0; k < 6; k++){ float g = 1.0 - smoothstep(uN * 0.12, uN * 0.3, N); if (g <= 0.0) break; t += a * g * (vn(uv * N, N, s + float(k)) - 0.5); w += a; N *= 2.0; a *= 0.55; }
    return 0.5 + t / max(w, 1e-3); }
  vec3 vor(vec2 uv, float N, float s){ vec2 p = uv * N, i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), c = mod(i + g, N), o = vec2(hs(c, s), hs(c, s + 7.0)); float d = length(g + o - f);
      if (d < d1){ d2 = d1; d1 = d; id = hs(c, s + 13.0); } else if (d < d2) d2 = d; }
    return vec3(d1, d2, id); }
  float coupe(float N){ return 1.0 - smoothstep(uN * 0.12, uN * 0.3, N); } // un motif de N par case : effacé s'il tombe sous ~3 texels
  // appareil décalé (briques, tuiles, dalles) : cellule, position dans la cellule
  vec4 appareil(vec2 uv, vec2 n){ vec2 q = uv * n; float rg = floor(q.y); q.x += 0.5 * mod(rg, 2.0); return vec4(mod(floor(q.x), n.x), rg, fract(q)); }

  void matiere(vec2 uv, out float h, out float a, out float r){
    int m = int(uL + 0.5); h = 0.5; a = 1.0; r = 1.0;
    if (m == 0) {        // briques : 160 rangs, mortier en creux et plus clair, briques plus ou moins cuites
      vec4 c = appareil(uv, vec2(72.0, 160.0)); float d = min(min(c.z, 1.0 - c.z) * 160.0 / 72.0, min(c.w, 1.0 - c.w));
      float b = smoothstep(0.06, 0.15, d), g = fbm(uv, 96.0, 3.0);
      h = b * (0.85 + 0.15 * g); a = mix(1.3, 0.8 + 0.3 * hs(c.xy, 1.0) + 0.12 * (g - 0.5), b); r = mix(1.1, 0.95, b);
    } else if (m == 1) { // crépi : grain fin, grandes plages un peu plus claires ou plus sombres
      float g = fbm(uv, 160.0, 5.0), p = fbm(uv, 6.0, 9.0);
      h = g; a = 0.97 + 0.14 * (p - 0.5) + 0.06 * (g - 0.5); r = 0.95 + 0.15 * g;
    } else if (m == 2) { // tuiles : rangs qui se chevauchent (le bas d'une tuile recouvre le rang du dessous), tuiles bombées, teintes mêlées
      vec4 c = appareil(uv, vec2(120.0, 160.0)); float s = sin(c.z * 3.14159), j = smoothstep(0.0, 0.08, min(c.z, 1.0 - c.z));
      h = (0.55 * (1.0 - c.w) + 0.45 * sqrt(s)) * j; a = (0.84 + 0.24 * hs(c.xy, 2.0)) * (1.0 - 0.28 * smoothstep(0.7, 1.0, c.w)) * (0.85 + 0.15 * j);
      r = 0.95 + 0.1 * hs(c.xy, 4.0);
    } else if (m == 3) { // tôle ondulée : ondes le long de la facette, joints des plaques, coulures
      float o = 0.5 + 0.5 * cos(6.28318 * uv.x * 240.0), k = coupe(240.0), j = smoothstep(0.0, 0.01, abs(fract(uv.y * 6.0) - 0.5) - 0.48);
      h = mix(0.5, o, k) * (1.0 - 0.5 * j); a = (0.93 + 0.08 * mix(0.5, o, k)) * (1.0 - 0.12 * smoothstep(0.55, 0.8, vn(vec2(uv.x * 48.0, uv.y * 3.0), vec2(48.0, 3.0), 11.0))) * (1.0 - 0.1 * j);
      r = 0.72 + 0.4 * fbm(uv, 12.0, 12.0);
    } else if (m == 4) { // béton : dalles en appareil décalé (96 par case : les dalles du sol des quartiers), joints, pores, taches
      vec4 c = appareil(uv, vec2(96.0)); float d = min(min(c.z, 1.0 - c.z), min(c.w, 1.0 - c.w)), b = smoothstep(0.02, 0.07, d);
      float p = smoothstep(0.62, 0.75, vn(uv * 900.0, 900.0, 14.0)) * coupe(900.0);
      h = b * (1.0 - 0.6 * p); a = mix(0.86, 0.93 + 0.12 * hs(c.xy, 15.0) + 0.08 * (fbm(uv, 24.0, 16.0) - 0.5), b) * (1.0 - 0.1 * p); r = 1.0 + 0.1 * p;
    } else if (m == 5) { // vitrage : montants et traverses en relief, vitres lisses et plus sombres, un reflet en biais d'une vitre à l'autre
      vec2 q = uv * vec2(96.0, 64.0), c = floor(q), f = fract(q); float d = min(min(f.x, 1.0 - f.x) * 64.0 / 96.0, min(f.y, 1.0 - f.y)), b = smoothstep(0.05, 0.11, d);
      h = 1.0 - b; a = mix(1.15, 0.86 + 0.08 * hs(c, 17.0) + 0.1 * smoothstep(0.3, 0.7, fract(f.x * 0.6 + f.y * 0.4 + hs(c, 18.0))), b); r = mix(1.0, 0.3, b);
    } else if (m == 6) { // asphalte : granulats, gravillons clairs, fissures légères par endroits
      float g = fbm(uv, 256.0, 20.0), s = smoothstep(0.78, 0.86, vn(uv * 700.0, 700.0, 21.0)) * coupe(700.0);
      vec3 v = vor(uv, 12.0, 22.0); float f = (1.0 - smoothstep(0.0, 0.025, v.y - v.x)) * smoothstep(0.55, 0.7, fbm(uv, 4.0, 23.0));
      h = g * (1.0 - 0.7 * f); a = (0.92 + 0.16 * (g - 0.5) + 0.25 * s) * (1.0 - 0.3 * f); r = 1.0 + 0.1 * (g - 0.5);
    } else if (m == 7) { // herbe : touffes (cellules), brins clairs, creux plus sombres
      vec3 v = vor(uv, 420.0, 24.0); float t = (1.0 - smoothstep(0.0, 0.9, v.x)) * coupe(420.0), g = fbm(uv, 48.0, 25.0);
      h = 0.6 * t + 0.4 * g; a = 0.84 + 0.3 * t * (0.7 + 0.6 * v.z) + 0.1 * (g - 0.5); r = 1.0 + 0.1 * (0.5 - t);
    } else if (m == 8) { // terre : mottes, petites fentes, cailloux
      vec3 v = vor(uv, 60.0, 26.0); float g = fbm(uv, 32.0, 27.0), c = smoothstep(0.82, 0.9, vn(uv * 400.0, 400.0, 28.0)) * coupe(400.0);
      float b = smoothstep(0.0, 0.12, v.y - v.x); h = 0.5 * b + 0.35 * g + 0.3 * c; a = (0.84 + 0.2 * v.z + 0.12 * (g - 0.5)) * (0.8 + 0.2 * b) + 0.2 * c; r = 1.05 - 0.1 * c;
    } else if (m == 9) { // sable : rides irrégulières, par plages, et grain
      float w = sin(6.28318 * (uv.x * 28.0 + uv.y * 18.0) + 9.0 * fbm(uv, 6.0, 29.0)) * 0.5 + 0.5, g = fbm(uv, 400.0, 30.0), p = smoothstep(0.35, 0.7, fbm(uv, 3.0, 33.0));
      h = 0.4 * w * p + 0.6 * g; a = 0.97 + 0.04 * w * p + 0.08 * (g - 0.5); r = 1.0;
    } else {             // roche : blocs à facettes, fissures, grain
      vec3 v = vor(uv, 14.0, 31.0); float g = fbm(uv, 24.0, 32.0), f = 1.0 - smoothstep(0.0, 0.05, v.y - v.x);
      h = 0.45 * (1.0 - v.x) + 0.45 * g - 0.3 * f; a = (0.86 + 0.18 * v.z + 0.2 * (g - 0.5)) * (1.0 - 0.3 * f); r = 1.0 + 0.1 * f;
    }
  }
  void main(){ // relief sur 16 bits (RG), couleur, rugosité
    float h, a, r; matiere(vUv, h, a, r); float v = floor(clamp(h, 0.0, 1.0) * 65535.0 + 0.5), hi = floor(v / 256.0);
    gl_FragColor = vec4(hi / 255.0, (v - hi * 256.0) / 255.0, clamp(a - 0.4, 0.0, 1.0), clamp(r / 1.6, 0.0, 1.0));
  }`;
/** Seconde passe : la normale, par différences centrées du relief de la première (lu texel par texel, en boucle sur les bords). */
const NORMALES = `
  uniform sampler2D uH; uniform float uL, uN;
  const float TXP[11] = float[](${NOMS.map(n => M[n][0].toFixed(3)).join(', ')});
  const float TXD[11] = float[](${NOMS.map(n => M[n][1].toFixed(4)).join(', ')});
  float H(ivec2 p){ int n = int(uN); vec2 t = texelFetch(uH, (p + n) % n, 0).rg * 255.0; return (t.x * 256.0 + t.y) / 65535.0; }
  void main(){
    ivec2 p = ivec2(gl_FragCoord.xy); int m = int(uL + 0.5);
    vec2 s = vec2(H(p + ivec2(1, 0)) - H(p - ivec2(1, 0)), H(p + ivec2(0, 1)) - H(p - ivec2(0, 1))) * 0.5 * uN * TXD[m] / TXP[m];
    gl_FragColor = vec4(normalize(vec3(-s, 1.0)).xy * 0.5 + 0.5, texelFetch(uH, p, 0).ba);
  }`;

function generer(r, n) {
  const rt = new THREE.WebGLArrayRenderTarget(n, n, NOMS.length, { depthBuffer: false }), tmp = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false });
  const t = rt.texture;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.mipmapsAutoUpdate = false; // (les mipmaps une seule fois, après la dernière couche)
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', u = { uL: { value: 0 }, uN: { value: n }, uH: { value: tmp.texture } };
  const m1 = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: GEN }), m2 = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: NORMALES });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m1), cam = new THREE.OrthographicCamera();
  q.frustumCulled = false;
  const avant = r.getRenderTarget(), face = r.getActiveCubeFace(), niv = r.getActiveMipmapLevel();
  for (let i = 0; i < NOMS.length; i++) {
    u.uL.value = i; t.mipmapsAutoUpdate = i === NOMS.length - 1;
    q.material = m1; r.setRenderTarget(tmp); r.render(q, cam);
    q.material = m2; r.setRenderTarget(rt, i); r.render(q, cam);
  }
  r.setRenderTarget(avant, face, niv);
  m1.dispose(); m2.dispose(); q.geometry.dispose(); tmp.dispose();
  return rt;
}

// ── Lecture dans les matériaux (patchSurface) ───────────────────
/** Déclarations du fragment : le tableau, les tailles de répétition. */
export const TEX_PARS = `
  uniform highp sampler2DArray uTexArr;
  const float TXP[11] = float[](${NOMS.map(n => M[n][0].toFixed(3)).join(', ')});`;

/** Choix de la matière d'une facette d'après sa couleur de sommet (c0, linéaire), son orientation (n, monde) et, pour le sol, vSoil.
 *  Pose txL (couche, −1 : aucune), txK (force 0…1) et txS (échelle). */
export const TEX_CHOIX = {
  bati: `{
      float mx = max(c0.r, max(c0.g, c0.b)), st = (mx - min(c0.r, min(c0.g, c0.b))) / max(mx, 1e-3), lu = dot(c0, vec3(0.3, 0.59, 0.11));
      if (c0.b > c0.g * 5.0 && c0.b > c0.r * 5.0) { txL = ${L.vitre}; txK = 1.0; } // panneaux solaires (bleu vif) : cellules sous verre
      else if (c0.b > c0.r * 2.5 && c0.b > c0.g * 1.15 && lu > 0.15 && n.y > 0.95) { txL = -1.0; }  // l'eau des bassins : lisse (des dalles s'y voyaient)
      else if (n.y > 0.95) {                                                // dessus : pelouses, bitume (rues, toits sombres), dalles
        if (c0.g > c0.r * 1.15 && c0.g > c0.b * 1.15) { txL = ${L.herbe}; txK = 0.8; }
        else if (lu < 0.3 && st < 0.3) { txL = ${L.asphalte}; txK = 0.8; }
        else { txL = ${L.beton}; txK = 0.8; }
      } else if (n.y > 0.3 && ((c0.g > c0.r * 1.12 && c0.g > c0.b * 1.8) || (lu > 0.3 && c0.b > c0.g * 1.1 && c0.r > c0.g * 1.2))) { txL = -1.0; } // feuillages et arbres en fleurs : pas de tuiles
      else if (n.y > 0.3) { txL = st < 0.12 ? ${L.tole} : ${L.tuile}; txK = 1.0; } // toits en pente : tuiles (ardoises si bleutées), tôle si grise
      else if (n.y > -0.3) {                                                // façades
        if (c0.b > c0.r * 1.15 && c0.b >= c0.g * 0.95 && lu > 0.2) { txL = ${L.vitre}; txK = 1.0; }
        else if (st > 0.35 && c0.r > c0.g * 1.3 && c0.g >= c0.b && lu < 0.4) { txL = ${L.brique}; txK = 1.0; }
        else if (st < 0.12 && lu < 0.5) { if (c0.b > c0.r * 1.04) { txL = ${L.tole}; txK = 0.8; } else { txL = ${L.beton}; txK = 0.8; txS = 2.0; } }
        else { txL = ${L.crepi}; txK = 0.8; }
      } else { txL = ${L.beton}; txK = 0.5; txS = 2.0; }
    }`,
  route: `{
      float mx = max(c0.r, max(c0.g, c0.b)), st = (mx - min(c0.r, min(c0.g, c0.b))) / max(mx, 1e-3), lu = dot(c0, vec3(0.3, 0.59, 0.11));
      if (n.y > 0.8 && lu < 0.3 && st < 0.3) { txL = ${L.asphalte}; txK = 1.0; } else { txL = ${L.beton}; txK = 0.6; }
    }`,
  // 1 herbe · 2 sable · 3 terre craquelée · 4 roche · 5 neige · 6 boue · 7 roche volcanique · 8 fond de lagon ; 0 (flancs, liserés) : roche discrète
  soil: `{
      float so = floor(vSoil + 0.5);
      if (so == 1.0) { txL = ${L.herbe}; txK = 1.0; } else if (so == 2.0) { txL = ${L.sable}; txK = 1.0; } else if (so == 3.0) { txL = ${L.terre}; txK = 1.0; }
      else if (so == 4.0 || so == 7.0) { txL = ${L.roche}; txK = 1.0; } else if (so == 5.0) { txL = ${L.sable}; txK = 0.3; }
      else if (so == 6.0) { txL = ${L.terre}; txK = 0.7; } else if (so == 8.0) { txL = ${L.sable}; txK = 0.6; }
      else { txL = ${L.roche}; txK = dot(c0, vec3(0.3, 0.59, 0.11)) > 0.6 ? 0.2 : 0.8; }
    }`,
};

/** Après <color_fragment> (au niveau de main : txV, txK, txNw servent plus loin) : choix de la matière, lecture du texel sur le plan de la facette,
 *  couleur modulée et ramenée à sa moyenne (le niveau 1×1 des mipmaps : de loin, la couleur reste celle d'avant). */
export const texGLSL = (choix) => `
    vec3 txNw = normalize(vWN); vec4 txV = vec4(0.5, 0.5, 0.6, 0.625); float txL = -1.0, txK = 0.0, txS = 1.0;
    vec3 txDx = dFdx(vWP), txDy = dFdy(vWP);
    { vec3 c0 = diffuseColor.rgb, n = txNw; ${choix} }
    if (txL >= 0.0) {
      vec3 tt = abs(txNw.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-txNw.z, 0.0, txNw.x)), tb = cross(tt, txNw);
      float P = TXP[int(txL)] * txS;
      txV = textureGrad(uTexArr, vec3(vec2(dot(vWP, tt), dot(vWP, tb)) / P, txL), vec2(dot(txDx, tt), dot(txDx, tb)) / P, vec2(dot(txDy, tt), dot(txDy, tb)) / P);
      float moy = textureLod(uTexArr, vec3(0.5, 0.5, txL), 16.0).b;
      diffuseColor.rgb *= mix(1.0, (0.4 + txV.b) / (0.4 + moy), txK);
      vec2 nt = (txV.rg * 2.0 - 1.0) * txK;
      txNw = normalize(tt * nt.x + tb * nt.y + txNw * sqrt(max(1.0 - dot(nt, nt), 0.0)));
    }`;
/** Après <roughnessmap_fragment>. */
export const TEX_RUGO = 'roughnessFactor *= mix(1.0, txV.a * 1.6, txK);';
/** Après <normal_fragment_maps> : la normale en relief, dans le repère de la vue. */
export const TEX_NORMALE = `if (txL >= 0.0) {
      normal = normalize((viewMatrix * vec4(txNw, 0.0)).xyz);
      #ifdef DOUBLE_SIDED
        normal *= faceDirection;
      #endif
    }`;

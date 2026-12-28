// ─────────────────────────────────────────────────────────────
//  Uniformes partagés par tous les matériaux (temps, vent, météo, nuit, brouillards…)
//  et « patch » de shader qui ajoute aux surfaces :
//   neige / grêle, sol mouillé + flaques, ombres de nuages, sécheresse, givre,
//   textures de sol procédurales (herbe, sable, terre craquelée, roche, neige, boue),
//   feuillage « peint » (mouchetures + reflets chauds), brouillard de vallée,
//   brouillard de guerre (zones inexplorées délavées) et balancement au vent.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { TEX, TEX_PARS as TX_PARS, TEX_CHOIX, texGLSL, TEX_RUGO, TEX_NORMALE } from './Textures.js';

/** La géométrie g pour la carte graphique : ses normales sur 4 octets au lieu de 12 et, avec couleurs, ses couleurs aussi (positions partagées avec g, qui garde ses
 *  couleurs en flottants : on les lit pour les sols). 20 octets par sommet au lieu de 36 : sur l'archipel, des centaines de Mo, comptés deux fois (mémoire et GPU). */
export function compacter(g, couleurs = true) {
  const { position, normal, color } = g.attributes, n = position.count, o = new THREE.BufferGeometry();
  const quatre = (a, T, k) => { if (a.itemSize === 4) return a; const s = a.array, d = new T(4 * n); for (let i = 0; i < n; i++) { d[4 * i] = Math.round(s[3 * i] * k); d[4 * i + 1] = Math.round(s[3 * i + 1] * k); d[4 * i + 2] = Math.round(s[3 * i + 2] * k); d[4 * i + 3] = k; } return new THREE.BufferAttribute(d, 4, true); };
  for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  o.setAttribute('normal', quatre(normal, Int8Array, 127)); if (couleurs) o.setAttribute('color', quatre(color, Uint8ClampedArray, 255));
  o.setIndex(g.index); return o;
}

/** Un lot (THREE.BatchedMesh) sans ses deux travaux cachés :
 *  - addInstance retriait toutes les places libres à chaque pose : des milliers de poses au changement de saison figeaient l'image plus de 2 s ;
 *  - chaque passe d'une image (ombres, image, normales) refaisait la liste des pièces dans le champ : la même pour une caméra tant que rien n'a bougé (ni matrice :
 *    la version de la texture des matrices ; ni visibilité, instance ou géométrie : _visibilityChanged). On la garde par caméra.
 *  Opaque, il n'est pas trié de l'avant vers l'arrière : à chaque passe, cela coûtait plus (1 ms et 300 Ko par image) que cela ne gagnait. */
export function lotRapide(m) {
  m.sortObjects = m.material.transparent; m._availableInstanceIds.sort = function () { return this; };
  const maj = m._updateDrawParameters, memo = new WeakMap(), M = new THREE.Matrix4(); let vis = 0, dernier = null;
  m._updateDrawParameters = function (cam, geo, mat) {
    if (this._visibilityChanged) vis++;
    M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const ind = this._indirectTexture, ver = this._matricesTexture.version, w = mat.wireframe; let c = memo.get(cam);
    if (c && c.ver === ver && c.vis === vis && c.w === w && c.M.equals(M)) {
      if (c === dernier) return; // (la passe d'avant, avec la même caméra : la carte graphique a déjà cette liste)
      this._multiDrawStarts.set(c.s.subarray(0, c.n)); this._multiDrawCounts.set(c.c.subarray(0, c.n)); ind.image.data.set(c.i.subarray(0, c.n)); this._multiDrawCount = c.n; ind.needsUpdate = true; dernier = c; return;
    }
    maj.call(this, cam, geo, mat);
    const n = this._multiDrawCount;
    if (!c || c.s.length < n) memo.set(cam, c = { M: new THREE.Matrix4(), s: new Int32Array(this._multiDrawStarts.length), c: new Int32Array(this._multiDrawStarts.length), i: new Uint32Array(this._multiDrawStarts.length) });
    Object.assign(c, { ver, vis, w, n }).M.copy(M); dernier = c;
    c.s.set(this._multiDrawStarts.subarray(0, n)); c.c.set(this._multiDrawCounts.subarray(0, n)); c.i.set(ind.image.data.subarray(0, n));
  };
  return m;
}

/** À partir de tant de quartiers posés d'un coup (une partie ouverte), tout se dessine tout de suite ; en dessous (un mois de jeu), peu à peu. */
export const VILLE_NEUVE = 60;
/** Avance un long travail écrit en étapes (un générateur) pendant ~ms, pour ne pas figer l'image ; vrai : il est fini. */
export function avancer(travail, ms = 6) { const t = performance.now(); while (!travail.next().done) if (performance.now() - t > ms) return false; return true; }

/** Un grand maillage fixe découpé par secteurs de taille t : seuls ceux du champ (ou de la carte d'ombres) sont dessinés, au lieu de tout l'archipel à chaque passe.
 *  Les sommets restent où ils sont, partagés ; seul un index les range par secteur. o ne se dessine plus lui-même (ses calques sont vides), ses morceaux suivent sa
 *  visibilité ; à rappeler quand sa géométrie change. */
export function parSecteurs(o, t = 32) {
  const g = o.geometry, P = g.attributes.position?.array, I = g.index?.array, n = I ? I.length : (P?.length || 0) / 3;
  o.clear(); o.layers.disableAll(); if (!n) return o;
  const S = new Map(), rang = new Array(n / 3), v = (k) => 3 * (I ? I[k] : k);
  for (let k = 0; k < n; k += 3) {
    const a = v(k), cle = Math.floor(P[a] / t) * 4096 + Math.floor(P[a + 2] / t); let s = S.get(cle); if (!s) S.set(cle, s = { n: 0, b: new THREE.Box3() });
    s.n += 3; rang[k / 3] = s; const { min, max } = s.b;
    for (let j = 0; j < 3; j++) { const p = v(k + j), x = P[p], y = P[p + 1], z = P[p + 2]; if (x < min.x) min.x = x; if (y < min.y) min.y = y; if (z < min.z) min.z = z; if (x > max.x) max.x = x; if (y > max.y) max.y = y; if (z > max.z) max.z = z; }
  }
  const X = new Uint32Array(n), index = new THREE.BufferAttribute(X, 1), subs = []; let d = 0; for (const s of S.values()) { s.d = s.k = d; d += s.n; }
  for (let k = 0; k < n; k += 3) { const s = rang[k / 3]; for (let j = 0; j < 3; j++) X[s.k++] = v(k + j) / 3; }
  for (const s of S.values()) {
    const q = new THREE.BufferGeometry(); for (const nom in g.attributes) q.setAttribute(nom, g.attributes[nom]); q.setIndex(index); q.setDrawRange(s.d, s.n); q.boundingSphere = s.b.getBoundingSphere(new THREE.Sphere()); subs.push(q);
    const m = new THREE.Mesh(q, o.material); m.name = o.name; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.userData = o.userData; o.add(m);
  }
  g.addEventListener('dispose', () => { for (const q of subs) q.dispose(); });
  return o;
}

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
  uSkyHor: { value: new THREE.Color(0xbfd8f0) }, uSkyZen: { value: new THREE.Color(0x3f8eea) }, // ciel reflété par l'eau (niveaux d'eau 1 et 2)
};

export const NOISE_GLSL = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float cloudShade(vec2 p, vec2 off, float k){
    if (k <= 0.0) return 0.0;
    float n = vnoise(p * 0.045 + off) * 0.6 + vnoise(p * 0.11 + off * 1.7) * 0.4;
    return smoothstep(0.62 - k * 0.28, 0.78 - k * 0.25, n) * min(1.0, k * 1.4);
  }`;

/** Eau (niveaux 1 et 2, define EAU) : vaguelettes à plusieurs échelles et ciel reflété ; partagés par la mer (Terrain) et les rivières.
 *  À inclure après NOISE_GLSL. */
export const EAU_GLSL = `
  uniform vec3 uSkyHor, uSkyZen;
  // Pente de la surface : six trains de rides croisés, du clapot au frisson ; ceux qui tombent sous quelques pixels s'effacent (pas de moiré)
  vec2 vaguelettes(vec2 p, float t, float px){
    vec2 s = vec2(0.0); float f = 1.9;
    p += vec2(vnoise(p * 0.35), vnoise(p * 0.35 + 9.0)) * 2.5; // trains déformés : pas de quadrillage régulier
    for (int k = 0; k < 6; k++) {
      float a = float(k) * 2.39996 + 0.5; vec2 d = vec2(cos(a), sin(a));
      s += d * cos(dot(p, d) * f + t * sqrt(f) * 1.6 + float(k) * 1.7) * smoothstep(3.0, 9.0, 6.2832 / (f * px)) / (1.0 + float(k) * 0.3);
      f *= 1.55;
    }
    return s;
  }
  // Ciel vu dans la direction r (monde) depuis le point p : dégradé de l'horizon au zénith, et les nuages qui font les ombres au sol
  // (même champ que cloudShade, pris à la hauteur où ils passent)
  vec3 cielReflet(vec3 r, vec2 p, vec2 off, float k){
    float y = max(r.y, 0.03);
    vec3 c = mix(uSkyHor, uSkyZen, pow(smoothstep(0.0, 0.5, y), 0.7));
    float nu = cloudShade(p + r.xz / y * 14.0, off, k);
    return mix(c, uSkyHor * 1.2 + 0.03, nu * 0.35);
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
    float hf = (1.0 - smoothstep(-0.15, uHFogTop, ${wp}.y)) * uHFog; if (hf > 0.0) hf *= (0.3 + 1.1 * smoothstep(0.3, 0.75, vnoise(${wp}.xz * 0.09 + vec2(uTime * 0.02, uTime * 0.013))));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, aFog, clamp(hf * ${fogK.toFixed(2)}, 0.0, 0.9));
    // Brouillard de guerre : zones inexplorées délavées et voilées
    if (uFowOn > 0.0) {
    vec2 fuv = (${wp}.xz - uFowCenter) / (2.0 * uFowExtent) + 0.5;
    float un = (1.0 - texture2D(uFowTex, clamp(fuv, 0.0, 1.0)).r) * uFowOn;
    float lum = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
    vec3 wash = mix(vec3(lum), aFog, ${washK.toFixed(2)}) * 0.9 + 0.035;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, wash, un * ${(0.66 * fowK).toFixed(2)});
    }
  }`;
}

/** Motifs procéduraux sans UV (coordonnées monde) : texPx, la taille d'un pixel en unités monde ; texVis(sz, px), la visibilité d'un motif
 *  de taille sz, nulle quand il tombe sous quelques pixels (sinon il scintille). */
const TEX_PARS = `
  float texPx(){ return max(length(dFdx(vWP)), length(dFdy(vWP))); }
  float texVis(float sz, float px){ return smoothstep(1.5, 4.0, sz / px); }`;

/** Bâtiments (option tex 'bati') : nuance par volume, dalles du sol des quartiers, gravillons des toits plats, crépi et coulures des façades. */
const TEX_BATI = `{
    vec3 dc = diffuseColor.rgb;
    float mx = max(dc.r, max(dc.g, dc.b)), sat = (mx - min(dc.r, min(dc.g, dc.b))) / max(mx, 1e-3);
    float upT = smoothstep(0.8, 0.95, vWN.y), sideT = 1.0 - smoothstep(0.25, 0.55, abs(vWN.y));
    float px = texPx(), fine = texVis(0.004, px);
    vec2 hz = vec2(-vWN.z, vWN.x); hz /= max(length(hz), 1e-4);
    float uu = dot(vWP.xz, hz);                  // coordonnée horizontale le long d'une façade, quelle que soit son orientation
    diffuseColor.rgb *= 0.95 + 0.1 * h21(floor(vWP.xz * 9.0 + 0.5) + floor(vLY * 12.0)); // (évite les blocs tous du même blanc)
    if (upT > 0.5 && vLY < 0.045 && sat < 0.22) {  // sol des quartiers : dalles décalées, joints, usure, traces de mousse
      vec2 q = vWP.xz / 0.016; q.x += 0.5 * step(1.0, mod(floor(q.y), 2.0));
      vec2 f = abs(fract(q) - 0.5); float joint = smoothstep(0.44, 0.49, max(f.x, f.y));
      diffuseColor.rgb *= mix(1.0, (0.95 + 0.08 * h21(floor(q))) * (1.0 - 0.12 * joint), texVis(0.016, px));
      diffuseColor.rgb *= 0.9 + 0.17 * (vnoise(vWP.xz * 3.0) * 0.6 + vnoise(vWP.xz * 11.0) * 0.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.95, 0.85), smoothstep(0.6, 0.8, vnoise(vWP.xz * 1.7 + 4.0)) * 0.5);
    } else if (upT > 0.5) {                        // toits plats : gravillons et taches
      if (fine > 0.0) diffuseColor.rgb *= mix(1.0, 0.9 + 0.16 * (vnoise(vWP.xz * 260.0) * 0.5 + vnoise(vWP.xz * 90.0) * 0.5), fine);
      diffuseColor.rgb *= 0.94 + 0.1 * vnoise(vWP.xz * 18.0);
    } else if (sideT > 0.5) {                      // façades : crépi, coulures verticales, pied de mur sali
      if (fine > 0.0) diffuseColor.rgb *= mix(1.0, 0.94 + 0.09 * (vnoise(vec2(uu, vWP.y) * 320.0) * 0.5 + vnoise(vec2(uu, vWP.y) * 120.0) * 0.5), fine);
      diffuseColor.rgb *= 1.0 - 0.1 * vnoise(vec2(uu * 70.0, vWP.y * 6.0)) * smoothstep(0.35, 0.8, vnoise(vec2(uu * 9.0, 3.0)));
      diffuseColor.rgb *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.05, vLY - 0.03));
    }
  }`;

/** Routes (option tex 'route') : grain du bitume, taches d'huile et rapiéçages ; les terre-pleins (clairs) restent unis. */
const TEX_ROUTE = `{
    if (vWN.y > 0.8 && dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) < 0.12) {
      float fin = texVis(0.004, texPx()); if (fin > 0.0) diffuseColor.rgb *= mix(1.0, 0.86 + 0.26 * (vnoise(vWP.xz * 220.0) * 0.5 + vnoise(vWP.xz * 70.0) * 0.5), fin);
      diffuseColor.rgb *= 0.9 + 0.2 * vnoise(vWP.xz * 4.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.8, smoothstep(0.65, 0.8, vnoise(vWP.xz * 9.0 + 2.0)) * 0.6);
    }
  }`;

/** Textures de sol (attribut aSoil) : 1 herbe · 2 sable · 3 terre craquelée · 4 roche · 5 neige · 6 boue/volcan. */
const SOIL_GLSL = `{
    float upD = smoothstep(0.6, 0.9, vWN.y);
    vec2 q = vWP.xz;
    if (vSoil > 0.5 && vSoil < 1.5) {          // herbe : taches, brins, terre nue
      float n = vnoise(q * 2.3) * 0.55 + vnoise(q * 7.0) * 0.25 + vnoise(q * 26.0) * 0.2;
      diffuseColor.rgb *= mix(1.0, 0.8 + 0.4 * n, upD);
      float dirt = smoothstep(0.74, 0.82, vnoise(q * 1.1 + 7.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.27, 0.16), dirt * 0.22 * upD);
      float pxS = texPx(), vf = texVis(0.01, pxS), vb = texVis(0.006, pxS);
      if (vf > 0.0) {
      vec2 fc = floor(q * 26.0); float fh = h21(fc), fd = length(fract(q * 26.0) - 0.3 - 0.4 * vec2(h21(fc + 3.1), h21(fc + 8.7)));   // fleurettes rondes, par plages
      float fl = (1.0 - smoothstep(0.1, 0.16, fd)) * step(0.72, fh) * smoothstep(0.5, 0.7, vnoise(q * 0.8 + 21.0)) * upD * vf;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.0, 0.98, 0.9), vec3(1.0, 0.85, 0.3), step(0.86, fh)), fl * 0.8);
      }
      // grandes plages plus sèches / plus grasses, brins visibles de près (effacés quand ils tombent sous quelques pixels)
      float m = vnoise(q * 0.35) * 0.6 + vnoise(q * 1.3) * 0.4;
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.8, 0.93, 0.86), diffuseColor.rgb * vec3(1.06, 1.0, 0.74), smoothstep(0.3, 0.72, m));
      if (vb > 0.0) diffuseColor.rgb *= mix(1.0, 0.88 + 0.24 * vnoise(q * 160.0), vb);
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
 * soil : textures de sol (géométrie avec attribut aSoil) ; tex : motifs procéduraux 'bati' (bâtiments) ou 'route' (bitume).
 */
export function patchSurface(mat, { snow = true, sway = 0, swayBase = 0.05, soil = false, foliage = sway > 0, rim = false, tex = '' } = {}) {
  const choix = TEX_CHOIX[soil ? 'soil' : tex]; // textures procédurales (Textures.js) : lues seulement si engine.q.textures > 0
  if (choix) TEX.mats.add(mat);
  mat.userData.vent = sway > 0;
  mat.onBeforeCompile = (sh) => {
    const tx = choix && TEX.size > 0;
    Object.assign(sh.uniforms, U);
    if (choix) sh.uniforms.uTexArr = TEX.u; // toujours : three réutilise ce jeu d’uniformes quand le programme -tx revient du cache (1024 → 0 → 2048)
    sh.vertexShader = `uniform float uTime;\nuniform float uWind;\nvarying vec3 vWN;\nvarying vec3 vWP;\n${soil ? 'attribute float aSoil;\nvarying float vSoil;\n' : ''}${tex ? 'varying float vLY;\n' : ''}` + sh.vertexShader
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        vWN = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${soil ? 'vSoil = aSoil;' : ''}
        ${tex ? 'vLY = position.y;' : ''}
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
      ${tex ? 'varying float vLY;' : ''}
      ${ATMOS_PARS}
      ${NOISE_GLSL}
      ${soil || tex ? TEX_PARS : ''}
      ${tx ? TX_PARS : ''}
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${tx ? texGLSL(choix) : ''}
        ${tex === 'bati' ? TEX_BATI : tex === 'route' ? TEX_ROUTE : ''}
        ${soil ? 'vec3 soilGlow = vec3(0.0);\n' + SOIL_GLSL : ''}
        float upF = smoothstep(0.55, 0.85, vWN.y);
        ${foliage ? `
        // Feuillage peint : mouchetures + reflets jaunes côté soleil
        float spk = vnoise(vWP.xz * 16.0 + vWP.y * 11.0) * 0.6 + vnoise(vWP.xz * 41.0 - vWP.y * 23.0) * 0.4;
        diffuseColor.rgb *= 0.82 + 0.36 * spk;
        float sunF = dot(vWN, normalize(uSunDir)) * 0.5 + 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.26, 0.7) + vec3(0.04, 0.035, 0.0), smoothstep(0.5, 0.95, sunF) * (0.45 + 0.4 * spk));
        diffuseColor.rgb *= mix(vec3(0.6, 0.76, 0.84), vec3(1.0), smoothstep(0.15, 0.6, sunF));` : ''}
        if (uDry > 0.0) { float green = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 4.0, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.45, 0.45, 0.1))) * vec3(1.35, 1.12, 0.55), uDry * green * 0.85); }
        ${snow ? `float frostM = 0.0; // (ni neige ni givre : rien à calculer)
        if (uSnow > 0.0) { float snowM = upF * uSnow * (0.85 + 0.15 * vnoise(vWP.xz * 3.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98), snowM); }
        if (uFrost > 0.0) { frostM = uFrost * (0.35 + 0.65 * upF) * (0.6 + 0.4 * vnoise(vWP.xz * 6.0 + 3.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.9, 1.0), frostM * 0.55); }` : ''}
        diffuseColor.rgb *= 1.0 - uWet * 0.2; // (mouillé : plus sombre, jamais plus lisse : le soleil et la lune y faisaient de grandes taches blanches)
        diffuseColor.rgb *= 1.0 - cloudShade(vWP.xz, uCloudOff, uCloudShadow) * 0.42;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${tx ? TEX_NORMALE : ''}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        ${foliage ? `#ifdef DOUBLE_SIDED
          normal *= faceDirection; // feuilles/brins : même éclairage des deux côtés (pas de revers noir)
        #endif` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${soil ? 'totalEmissiveRadiance += soilGlow;' : ''}
        ${rim ? `float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * rimF * 0.22 * (1.0 - uNight * 0.6);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${tx ? TEX_RUGO : ''}
        ${soil || tex ? 'roughnessFactor *= 0.9 + 0.2 * vnoise(vWP.xz * 40.0);' : ''}
        ${snow ? 'roughnessFactor = mix(roughnessFactor, 0.6, frostM * 0.6);' : ''}`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + atmosGLSL('vWP'));
  };
  mat.customProgramCacheKey = () => `surf13-${snow}-${sway}-${swayBase}-${soil}-${foliage}-${rim}-${tex}${choix && TEX.size > 0 ? '-tx' : ''}`;
  return mat;
}

/** Matériau standard à couleurs de sommets, patché. */
export function surfaceMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.roughness ?? 0.88, metalness: 0 });
  return patchSurface(m, opts);
}

/** Couleur linéaire depuis un hexadécimal sRGB. */
export const col = (hex) => new THREE.Color(hex);

/** Ce qu'on voit d'une canicule (lumière, voile, herbe jaunie, eau qui baisse), de 0 à 1 : très léger. */
export const CHALEUR = 0.12;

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


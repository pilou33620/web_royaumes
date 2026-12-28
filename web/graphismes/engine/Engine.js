// ─────────────────────────────────────────────────────────────
//  Hexa Engine — noyau universel.
//  Rendu Three.js, boucle de jeu, événements, systèmes branchables (plugins),
//  qualité réglable avec baisse automatique si le jeu rame.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';
import { CameraRig } from './CameraRig.js';
import { PostFX } from './PostFX.js';

// edges : arêtes en espace écran (une passe normales + profondeur de plus) ; ibl : éclairage d'environnement (ciel cuit en PMREM) ;
// taps : échantillons du filtrage des ombres (5 : celui de three.js) ; ssaa : suréchantillonnage (rendu à ssaa × la résolution, réduit
// à l'écran) ; textures : 0 (couleurs unies), 1024 ou 2048 ; details (des bâtiments), eau, ciel : 0, 1 ou 2 ; fpsMax : 0 (libre), 30 ou 60.
export const QUALITY = {
  ultra2k: { name: 'Ultra 2K', dpr: 2.0, shadow: 4096, msaa: 4, ssaa: 1.5, bloom: true, ao: true, rays: true, dof: true, grass: 1, edges: true, ibl: true, taps: 16, textures: 2048, details: 2, eau: 2, ciel: 2, fpsMax: 0 },
  ultra:   { name: 'Ultra',   dpr: 2.0, shadow: 4096, msaa: 4, ssaa: 1, bloom: true, ao: true, rays: true, dof: true, grass: 1, edges: true, ibl: true, taps: 16, textures: 2048, details: 2, eau: 2, ciel: 2, fpsMax: 0 },
  haute:   { name: 'Haute',   dpr: 1.5, shadow: 2048, msaa: 2, ssaa: 1, bloom: true, ao: true, rays: true, dof: true, grass: 0.85, edges: true, ibl: true, taps: 16, textures: 1024, details: 1, eau: 1, ciel: 1, fpsMax: 0 },
  moyenne: { name: 'Moyenne', dpr: 1.15, shadow: 2048, msaa: 2, ssaa: 1, bloom: true, ao: false, rays: true, dof: true, grass: 0.6, edges: false, ibl: true, taps: 16, textures: 1024, details: 0, eau: 1, ciel: 1, fpsMax: 0 },
  basse:   { name: 'Basse',   dpr: 0.85, shadow: 1024, msaa: 0, ssaa: 1, bloom: false, ao: false, rays: false, dof: false, grass: 0.4, edges: false, ibl: false, taps: 5, textures: 0, details: 0, eau: 0, ciel: 0, fpsMax: 0 },
};
/** Les réglages qui changent en cours de partie (setReglages) ; les autres ne valent qu'au chargement (new Engine). */
export const EN_DIRECT = ['dpr', 'ssaa', 'fpsMax', 'shadow', 'msaa', 'bloom', 'ao', 'rays', 'dof', 'edges'];

/** Ombres : n échantillons de Vogel au lieu des 5 de three.js (bords doux sans grain). Modifie le morceau de shader commun à tous les matériaux.
 *  shortcut: vaut pour les programmes compilés ensuite ; un changement de qualité en cours de partie garde le réglage du chargement. */
const OMBRES = THREE.ShaderChunk.shadowmap_pars_fragment;
const PCF5 = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5,[\s\S]*?\) \* 0\.2;/;
function ombres(n) {
  if (!PCF5.test(OMBRES)) { console.warn('[Engine] filtrage des ombres de three.js introuvable : 5 échantillons'); return; }
  THREE.ShaderChunk.shadowmap_pars_fragment = n === 5 ? OMBRES : OMBRES.replace(PCF5, `shadow = 0.0;
				for ( int i = 0; i < ${n}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${n}, phi ) * radius, shadowCoord.z ) );
				shadow /= ${n}.0;`);
}

/** iPhone et iPad (l'iPad se présente comme un Mac, mais tactile). Safari y tue l'onglet au-delà d'une mémoire qu'Apple ne publie pas
 *  (≈ 1,5 à 3 Go selon l'appareil ; le GPU y compte, la mémoire étant partagée) : Ultra 2K demandait ≈ 2,5 Go sur un iPad Pro 13". */
export const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0));
const PIXELS_IOS = 4e6; // pixels rendus au plus sur iOS (les cibles de rendu du post-traitement suivent : ≈ 1 Go en Ultra 2K au lieu de 2,5)
// pixels rendus au plus ailleurs : ceux d'un écran 4K. Ultra 2K (ssaa 1,5) suréchantillonne un écran 1440p jusque-là ; sur un écran Retina
// (dpr 2), ssaa × dpr faisait jusqu'à 9 fois les pixels de l'écran (18 millions sur un 4K), avec l'anticrénelage ×4 en plus.
const PIXELS_MAX = 3840 * 2160;
/** Les plafonds d'iOS : textures procédurales 1024, ombres 2048 (et PIXELS_IOS dans _resize). */
function plafonner(q) {
  if (!IOS) return q;
  q = { ...q }; if (q.textures > 1024) q.textures = 1024; if (q.shadow > 2048) q.shadow = 2048;
  return q;
}

export class Engine {
  /** container : l'élément qui reçoit le canevas ; ou, avec canvas (un canevas déjà dans la page), son parent, et la taille
   *  suivie est celle du canevas (une carte qui ne couvre qu'une partie de la page). quality : un préréglage de QUALITY ; reglages : des
   *  surcharges clé par clé ; this.q est le résultat. */
  constructor(container, { quality = 'haute', reglages = {}, canvas = null, contenu = 'tous' } = {}) {
    this.container = container;
    this.contenu = contenu; // 'quartiers' | 'batiments' | 'tous' (CONTENUS de Buildings.js) : ce que le moteur pose et propose
    this.listeners = {};
    this.systems = [];
    this.time = 0;
    this.timeScale = 1;
    this.fps = 60;

    this.sizeEl = canvas || container;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: canvas || undefined, antialias: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; // (expositions des images-clés d'Ambiance réglées pour lui)
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap; // (PCFSoftShadowMap n'existe plus dans three.js 0.187 : il retombait déjà sur celui-ci)
    if (!canvas) container.appendChild(r.domElement);
    // contexte WebGL perdu puis rendu (pilote, veille) : three.js se réinitialise seul, ce qui n'avait été rendu qu'une fois est à refaire (Textures, Ambiance, le jeu)
    r.domElement.addEventListener('webglcontextrestored', () => this.emit('contextrestored'));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 1000);
    this.rig = new CameraRig(this);
    this.clock = new THREE.Timer();
    this.qualityId = quality;
    this.q = plafonner({ ...QUALITY[quality], ...reglages });
    ombres(this.q.taps);
    this._resize();
    this.post = new PostFX(this, this.q);
    new ResizeObserver(() => this._resize()).observe(this.sizeEl);
  }

  // ── Événements
  on(type, fn) { (this.listeners[type] ||= []).push(fn); return () => this.off(type, fn); }
  off(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter(f => f !== fn); }
  emit(type, data) { for (const fn of this.listeners[type] || []) fn(data); }

  /** Branche un système : objet avec update(dt, t) facultatif. */
  add(system) { this.systems.push(system); return system; }

  setQuality(id) {
    this.qualityId = id;
    this.q = plafonner({ ...QUALITY[id] });
    this._resize();
    this.ambiance?.setShadowSize(this.q.shadow);
    this.post.q = this.q;
    this.post.build();
    this.emit('quality', id);
  }

  /** Change en cours de partie les réglages de EN_DIRECT (les autres clés sont ignorées : rechargement nécessaire). */
  setReglages(r) {
    r = plafonner(r); const a = this.q, d = EN_DIRECT.filter(k => k in r && r[k] !== a[k]); if (!d.length) return;
    this.q = { ...a }; for (const k of d) this.q[k] = r[k];
    if (d.includes('shadow')) this.ambiance?.setShadowSize(this.q.shadow);
    this.post.q = this.q;
    if (d.some(k => !['dpr', 'ssaa', 'fpsMax', 'shadow'].includes(k))) this.post.build();
    this._resize();
    this.emit('reglages', d);
  }

  _resize() {
    const w = this.sizeEl.clientWidth || window.innerWidth, h = this.sizeEl.clientHeight || window.innerHeight;
    if (!w || !h) return; // (fenêtre réduite, onglet caché : un aspect nul casserait la caméra)
    // suréchantillonnage : le canevas est rendu à ssaa × sa taille et le navigateur le réduit à sa taille à l'écran (un filtre boîte à ×2) ;
    // borné par la plus grande texture que permet la carte graphique
    let pr = Math.min(window.devicePixelRatio || 1, this.q.dpr) * (this.q.ssaa || 1);
    pr = Math.min(pr, Math.sqrt((IOS ? PIXELS_IOS : PIXELS_MAX) / (w * h)));
    this.renderer.setPixelRatio(Math.min(pr, this.renderer.capabilities.maxTextureSize / Math.max(w, h, 1)));
    this.renderer.setSize(w, h, false);
    if (this.sizeEl === this.container) { this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%'; }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post?.resize();
    this.emit('resize', { w, h });
  }

  /** Cellule sous un point de l'écran (marche le long du rayon, tient compte du relief). */
  pickCell(cx, cy) {
    const grid = this.grid; if (!grid) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y > -0.01) return null;
    let t = Math.max(0, (7 - o.y) / d.y); // départ à 7 unités de haut
    const tEnd = (-3 - o.y) / d.y;
    const step = 0.08;
    for (; t < tEnd; t += step) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const c = grid.at(x, z);
      if (!c) continue;
      if (y <= Math.max(c.h, 0)) return c;
    }
    return null;
  }

  /** Compile d'avance les programmes WebGL de la scène (en parallèle, sans figer la page, si KHR_parallel_shader_compile existe), puis rend
   *  une image pour ceux des ombres et du post-traitement : à attendre une fois la scène posée, avant start() (sinon la 1re image les compile tous). */
  async precompiler() {
    await this.renderer.compileAsync(this.scene, this.camera);
    this.post.render(0, this.time);
  }

  start() {
    this.clock.reset();
    let acc = 0, frames = 0, dernier = 0;
    const loop = (t) => {
      requestAnimationFrame(loop);
      // limite d'images/s : une image quand son intervalle est écoulé (à 1 ms près : les rafraîchissements de l'écran ne tombent pas pile)
      const iv = this.q.fpsMax ? 1000 / this.q.fpsMax : 0;
      if (iv && t - dernier < iv - 1) return;
      dernier = iv ? Math.max(dernier + iv, t - iv) : t;
      this.clock.update(); const dt = Math.min(this.clock.getDelta(), 0.1);
      const sdt = dt * this.timeScale;
      this.time += sdt;
      U.uTime.value = this.time;
      this.rig.update(dt);
      for (const s of this.systems) s.update?.(sdt, this.time, dt);
      this.post.render(dt, this.time);
      this.emit('frame', dt);
      // Mesure des images par seconde (affichée ; la qualité ne change que sur demande)
      acc += dt; frames++;
      if (acc > 1) { this.fps = frames / acc; acc = 0; frames = 0; }
    };
    requestAnimationFrame(loop);
  }
}

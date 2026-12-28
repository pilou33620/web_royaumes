// ─────────────────────────────────────────────────────────────
//  Bâtiments (catalogue + couche instanciée), routes, rails, lignes électriques, ponts.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { MODELS, Geo, vehicleGeo, PAL, STYLE, bench, rot } from './models.js';
import { MeshBuilder } from './Terrain.js';
import { makeRng, clamp } from './noise.js';
import { surfaceMaterial, U, SAISON, feuillage, compacter, lotRapide, parSecteurs } from './shared.js';
import { CORNERS, HEX_INNER as HEX_IN, routeLiee, axePont, axesPont } from './hex.js';
import { textures } from './Textures.js';
import { tracerAvenues, signatureVoies, TRAM, YTRAM } from './Avenues.js';

/** Catalogue : tout ce qui peut être posé. energy > 0 = production. */
export const CATALOG = {
  centrale:   { name: 'Centrale',          cat: 'energie',   energy: 40 },
  eolienne:   { name: 'Éolienne',          cat: 'energie',   energy: 5, wind: true },
  solaire:    { name: 'Champ solaire',     cat: 'energie',   energy: 6, sun: true },
  reacteur:   { name: 'Réacteur compact',  cat: 'energie',   energy: 10 },
  geothermie: { name: 'Géothermie',        cat: 'energie',   energy: 20 },
  raffinerie: { name: 'Raffinerie',        cat: 'industrie', energy: 15 },
  usine:      { name: 'Usine',             cat: 'industrie', energy: -4, variants: 2 },
  mine:       { name: 'Mine de cristaux',  cat: 'industrie', energy: -2 },
  chimie:     { name: 'Complexe chimique', cat: 'industrie', energy: -6 },
  composants: { name: 'Usine de composants', cat: 'industrie', energy: -8 },
  cartes:     { name: 'Usine de cartes électroniques', cat: 'industrie', energy: -3 },
  maisons:    { name: 'Maisons',           cat: 'ville',     energy: -1, variants: 5, pop: 40 },
  immeubles:  { name: 'Immeubles',         cat: 'ville',     energy: -3, variants: 5, pop: 160 },
  tours:      { name: 'Tours',             cat: 'ville',     energy: -6, variants: 3, pop: 450 },
  gratteciel: { name: 'Gratte-ciel',       cat: 'ville',     energy: -10, variants: 2, pop: 1200 },
  port:       { name: 'Port',              cat: 'ville',     energy: -2, rule: 'coast' },
  phare:      { name: 'Phare',             cat: 'ville',     energy: 0, rule: 'coast' },
  champ:      { name: 'Champ de blé',      cat: 'agri',      energy: 0 },
  pivot:      { name: 'Pivot d\'irrigation', cat: 'agri',    energy: -1 },
  verger:     { name: 'Verger',            cat: 'agri',      energy: 0 },
  serre:      { name: 'Serres',            cat: 'agri',      energy: -1 },
  ferme:      { name: 'Ferme',             cat: 'agri',      energy: 0 },
  dome:       { name: 'Dôme de recherche', cat: 'science',   energy: -4 },
  labo:       { name: 'Laboratoire',       cat: 'science',   energy: -3 },
  antennes:   { name: 'Radiotélescopes',   cat: 'science',   energy: -2 },
  meteo:      { name: 'Station météo',     cat: 'science',   energy: -1 },
  fusee:      { name: 'Pas de tir',        cat: 'science',   energy: -10 },
};
export const CATEGORIES = { energie: 'Énergie', industrie: 'Industrie', ville: 'Ville', agri: 'Agriculture', science: 'Science', outils: 'Outils' };

// (la teinte d'une pose ne prend que ce qui dépasse du sol : sinon, le terrain d'un quartier terni trancherait avec celui du voisin)
// (un alpha au-dessus de 1 : l'eau manque ; au ras du sol, les cultures virent à la paille et les bassins montrent leur fond)
THREE.ShaderChunk.color_vertex = THREE.ShaderChunk.color_vertex.replace('vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );', `vec4 teinte = getBatchingColor( getIndirectIndex( gl_DrawID ) ); vColor *= mix( vec4( 1.0 ), vec4( teinte.rgb, min( teinte.a, 1.0 ) ), smoothstep( 0.03, 0.07, position.y ) );
	if ( teinte.a > 1.5 && position.y < 0.09 ) { vec3 k = vColor.rgb; float l = dot( k, vec3( 0.3, 0.6, 0.1 ) ); vColor.rgb = mix( k, l * vec3( 1.9, 1.35, 0.55 ), smoothstep( 1.0, 1.35, k.g / max( k.r, 0.01 ) ) * step( k.b, k.g * 0.9 ) ); vColor.rgb = mix( vColor.rgb, vec3( 0.55, 0.5, 0.4 ), smoothstep( 1.25, 1.7, k.b / max( k.r, 0.01 ) ) * step( k.g * 0.9, k.b ) ); }`);
const TERNE = new THREE.Color();
/** La teinte des façades selon leur usure : u de 0 (neuf) à 1 (vieux de 40 ans). */
export const terne = u => TERNE.setRGB(1 - 0.42 * u, 1 - 0.47 * u, 1 - 0.55 * u);

/** Un lot : toutes les géométries d'un même matériau en un seul objet (THREE.BatchedMesh), donc un appel de dessin par passe
 *  au lieu d'un par modèle et par pièce animée. Ce qui sort de la vue (ou de la carte d'ombres) n'est pas dessiné. */
class Lot {
  constructor(group, mat, shadow) { this.group = group; this.mat = mat; this.shadow = shadow; this.reset(); }
  reset() {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.dispose(); }
    this.teint = false; this.nI = 0; this.maxI = 256; this.nV = 0; this.maxV = 300000; this.libres = []; // libres : [géométrie, place] rendues par liberer, gardées pour la suivante qui y tient
    const m = this.mesh = new THREE.BatchedMesh(this.maxI, this.maxV, 0, this.mat);
    m.castShadow = this.shadow; m.receiveShadow = true;
    m.frustumCulled = false; // (le tri se fait pièce par pièce : perObjectFrustumCulled)
    lotRapide(m);
    this.group.add(m);
  }
  /** Une géométrie du lot, avec l'interface de l'InstancedMesh qu'elle remplace : setMatrixAt(i, m) et count. */
  add(geo) {
    const L = this, n = geo.attributes.position.count, ids = [], C = compacter(geo); geo.setAttribute('normal', C.attributes.normal); geo = C; // (le modèle garde ses couleurs en flottants, pas ses normales)
    // une place libérée où elle tient (la plus juste) : seule cette plage part au GPU ; optimize, qui déplace et renvoie tout ce qui suit le premier trou, figeait l'image
    let k = -1; L.libres.forEach(([, p], i) => { if (p >= n && (k < 0 || p < L.libres[k][1])) k = i; });
    let g, place = n;
    if (k >= 0) { [g, place] = L.libres.splice(k, 1)[0]; L.mesh.setGeometryAt(g, geo); }
    else {
      if (L.nV + n > L.maxV && L.libres.length) { for (const [x] of L.libres) L.mesh.deleteGeometry(x); L.libres = []; L.mesh.optimize(); L.nV = L.maxV - L.mesh.unusedVertexCount; } // (la place des géométries libérées)
      if (L.nV + n > L.maxV) L.mesh.setGeometrySize(L.maxV = Math.max(Math.ceil(L.maxV * 1.25), L.nV + n), 0);
      L.nV += n;
      g = L.mesh.addGeometry(geo);
    }
    return {
      liberer() { this.count = 0; L.libres.push([g, place]); },
      instanceMatrix: {},
      get count() { return ids.length; },
      set count(k) {
        while (ids.length < k) { if (L.nI >= L.maxI) L.mesh.setInstanceCount(L.maxI *= 2); L.nI++; ids.push(L.mesh.addInstance(g)); }
        while (ids.length > k) { L.nI--; L.mesh.deleteInstance(ids.pop()); }
      },
      setMatrixAt(i, m4) { if (i >= ids.length) this.count = i + 1; L.mesh.setMatrixAt(ids[i], m4); },
      ternir(i, u) { if (u || L.teint) { L.teint = true; L.mesh.setColorAt(ids[i], terne(u)); } }, // (une place reprise garde la teinte d'avant : la remettre à neuf)
      setVisibleAt(i, v) { L.mesh.setVisibleAt(ids[i], v); },
      teindre(i, c) { L.mesh.setColorAt(ids[i], c); },
    };
  }
}

const UPV = new THREE.Vector3(0, 1, 0), JOUR = new THREE.Vector4(1, 1, 1, 1), NOIR = new THREE.Vector4(0.08, 0.09, 0.12, 1); // (la teinte des fenêtres : une coupure de courant)

/** Vitres : reflet du ciel et du sol selon le regard (uniformes uWinZen, uWinHor, uWinRefl), calculé sans carte d'environnement
 *  (three.js n'applique pas un PMREM à un MeshBasicMaterial) ; la nuit, uWinRefl tombe à 0 et les fenêtres restent lumineuses. */
function vitres(mat, u) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vWinN, vWinP;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 wn = normal; vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        wn = mat3(batchingMatrix) * wn; wp = batchingMatrix * wp;
      #endif
      #ifdef USE_INSTANCING
        wn = mat3(instanceMatrix) * wn; wp = instanceMatrix * wp;
      #endif
      vWinN = mat3(modelMatrix) * wn; vWinP = (modelMatrix * wp).xyz;`);
    sh.fragmentShader = 'uniform vec3 uWinZen, uWinHor; uniform float uWinRefl; varying vec3 vWinN, vWinP;\n' + sh.fragmentShader.replace('#include <envmap_fragment>', `#include <envmap_fragment>
      if (uWinRefl > 0.001) {
        vec3 V = normalize(vWinP - cameraPosition), N = normalize(vWinN + vec3(0.0, 1e-4, 0.0)), R = reflect(V, N);
        vec3 env = R.y > 0.0 ? mix(uWinHor, uWinZen, pow(smoothstep(0.0, 0.6, R.y), 0.7)) : mix(uWinHor * 0.7, vec3(0.1, 0.11, 0.09), smoothstep(0.0, -0.3, R.y));
        outgoingLight = mix(outgoingLight, env, uWinRefl * (0.45 + 0.55 * pow(1.0 - abs(dot(V, N)), 3.0)));
      }`);
  };
  mat.customProgramCacheKey = () => 'vitres1';
  return mat;
}
/** L'indice du modèle d'un élément dans meshes[type] : sa variante ; en mode dense, au-delà des variantes, selon ses liens (Buildings.liensDe). */
const cle = it => it.liens == null ? it.variant : it.variant + (CATALOG[it.type].variants || 1) * (1 + it.liens);
/** Niveau de détail (qualité `details`, voir models.js : les couches m.d1 et m.d2). Plutôt qu'une seconde version de chaque modèle, ses détails
 *  seuls, dans les mêmes lots (pas d'appel de dessin en plus), une instance de plus par case, montrée seulement sur les cases à moins de
 *  PROCHE[n] de la caméra (au plus PROCHES[n], les plus proches devant elle) : de loin, rien de plus à dessiner. Quand la caméra bouge, on ne
 *  fait que basculer la visibilité de ces instances (pas de géométrie à refaire, pas d'à-coup) ; un peu de marge (10 %) évite le clignotement. */
const PROCHE = [0, 7, 10], PROCHES = [0, 10, 20];
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _m4 = new THREE.Matrix4(), _pm = new THREE.Matrix4(), _rm = new THREE.Matrix4(), _base = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _fr = new THREE.Frustum(), _sph = new THREE.Sphere(), VIDE = []; // (objets de travail d'update : rien d'alloué par image)

/** Ce qu'un type est : 'quartier' (Quartiers.js : une case de ville entière), 'unite' (armée, agent, défense : pas un bâtiment)
 *  ou 'batiment' (un bâtiment seul). */
export const genre = (type) => (CATALOG[type]?.cat === 'quartiers' ? 'quartier' : CATALOG[type]?.unite ? 'unite' : 'batiment');
/** Les contenus qu'un jeu peut demander au moteur (engine.contenu) : ce qu'il pose et propose. Les unités vont avec tous. */
export const CONTENUS = { quartiers: 'Quartiers seuls', batiments: 'Bâtiments seuls', tous: 'Quartiers et bâtiments' };
export const accepte = (contenu, type) => { const g = genre(type); return g === 'unite' || !CONTENUS[contenu] || contenu === 'tous' || (contenu === 'quartiers') === (g === 'quartier'); };

/** Le modèle d'un quartier que src/modeles dessine toujours à notre place : presque rien (il est escamoté) ; l'assembler pour rien prenait 0,3 s par mois en fin de partie. */
const LEGER = () => ({ body: new Geo().box(0.01, 0.01, 0.01, 0xffffff), win: new Geo(), neon: new Geo(), parts: [], emitters: [], height: 0.5, roofs: [] });
export class Buildings {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'buildings';
    engine.scene.add(this.group);
    this.items = new Map();       // index de cellule → élément
    this.meshes = {};             // type → [variante] → { body, win, neon, parts, cap }
    this.models = {};             // type → [variante] → modèle
    this.dirty = new Set();
    this.perimes = new Set();    // modèles d'une autre saison encore affichés (perimer)
    this.bodyMat = surfaceMaterial({ snow: true, roughness: 0.7, rim: true, tex: 'bati' });
    this.bodyMat.userData.plain = surfaceMaterial({ snow: true, roughness: 0.7, rim: true }); // (ce qui roule ou vogue : des motifs en coordonnées monde y glisseraient)
    textures(engine); // (textures procédurales selon engine.q.textures)
    this.winU = { uWinZen: { value: new THREE.Color() }, uWinHor: { value: new THREE.Color() }, uWinRefl: { value: 0 } };
    this.winMat = vitres(new THREE.MeshBasicMaterial({ vertexColors: true }), this.winU);
    this.neonMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    // un lot par matériau : corps et pièces (ombres portées), fenêtres et pièces lumineuses, liserés
    this.lots = { body: new Lot(this.group, this.bodyMat, true), win: new Lot(this.group, this.winMat, false), neon: new Lot(this.group, this.neonMat, false) };
    this.rockets = new Map();
    this.details = engine.q?.details ?? 0; this.proches = new Set(); this._vu = new THREE.Vector3(1e9, 0, 0);
    engine.on?.('quality', () => { const n = engine.q.details ?? 0; if (n !== this.details) { this.details = n; this.proches = new Set(); this.resetModels(); } }); // (les détails sont dans la géométrie du modèle)
    this.buildModels();
    this.rocketGeo = vehicleGeo('fusee');
    this.rocketGeo.body.scale(1.5, 1.5, 1.5); // fusée imposante, comme sur les captures
    engine.on?.('roads', () => this.relier()); engine.on?.('buildings', (ev) => { const it = ev?.added || ev?.removed || ev?.changed; this.relier(it && [it, ...it.cell.n.map(n => n?.building)]); }); // (mode dense : un voisin a changé)
  }

  /** Les côtés du quartier it reliés à une route ou à un quartier traversable de plain-pied, dans le repère
   *  de son modèle (bit k : le côté k, où va sa chaussée) ; le même choix de côté que Vehicles.rueVers. */
  liensDe(it) {
    const c = it.cell, co = Math.cos(it.rot), si = Math.sin(it.rot);
    let l = 0;
    for (const nb of c.n) {
      if (!nb || !(voie(c, nb) || (Math.abs(nb.h - c.h) < 0.05 && (nb.road || !!CATALOG[nb.building?.type]?.traverse)))) continue;
      let best = 0, bd = -Infinity;
      for (let k = 0; k < 6; k++) {
        const a = (k + 0.5) * Math.PI / 3, x = Math.sin(a) * 0.866, z = Math.cos(a) * 0.866;
        const d = (x * co + z * si) * (nb.x - c.x) + (-x * si + z * co) * (nb.z - c.z);
        if (d > bd) { bd = d; best = k; }
      }
      l |= 1 << best;
    }
    return l;
  }

  /** Refait les quartiers dont les côtés reliés ont changé (une route ou un quartier voisin posé ou enlevé) ; liste : ceux à revoir (tous par défaut ; un quartier qui change ne touche que ses voisins). */
  relier(liste = this.items.values()) {
    for (const it of liste) if (it && this.items.get(it.cell.i) === it && CATALOG[it.type]?.liens) { const l = this.liensDe(it); if (l !== it.liens) { it.liens = l; this.dirty.add(it.type); } }
  }

  buildModels() {
    this.modelsL = {};            // mode dense : type → 'variante:liens' → modèle
    for (const id of Object.keys(CATALOG)) {
      const def = CATALOG[id];
      this.models[id] = new Array(def.variants || 1); // assemblés à la demande : voir model()
    }
  }

  /** Style des maisons : 'moderne' (par défaut : cinq variantes mêlées), une seule variante ('villa', 'cube', 'patio', 'duplex', 'pente') ou 'classique'. */
  setHouseStyle(style) { if (STYLE.houses === style) return; STYLE.houses = style; this.resetModels(); this.e.emit('plotstyle', STYLE.plots); }

  /** Style des parcelles : 'goudron' (asphalte + liseré orange) ou 'herbe' (posé sur le terrain). */
  setPlotStyle(style) {
    if (STYLE.plots === style && this._styled) return;
    STYLE.plots = style; this._styled = true; this.e.plotStyle = style;
    this.resetModels();
    this.e.emit('plotstyle', style);
  }

  /** Jette tous les modèles assemblés : ils le seront de nouveau à la demande (style des parcelles, saison). */
  resetModels() { this.resetMeshes(); this.buildModels(); }
  /** Refait les lots (les modèles assemblés restent) : changement de niveau de détail. */
  resetMeshes() {
    for (const k in this.lots) this.lots[k].reset();
    this.meshes = {};
    for (const t of Object.keys(CATALOG)) this.dirty.add(t);
  }

  /** liens : mode dense, les côtés reliés du quartier (liensDe) ; un modèle par variante et par liens. */
  model(type, variant = 0, liens, neuf) {
    const arr = this.models[type], v = variant % arr.length, L = liens == null ? arr : (this.modelsL[type] ||= {}), k = liens == null ? v : `${v}:${liens}`;
    if (neuf && this.perimes.has(L[k])) L[k] = undefined; // (neuf : pas celui d'une autre saison, voir perimer)
    if (L[k]) return L[k];
    const m = L[k] = this.e?.modeles?.dessine?.(type, v) ? LEGER() : liens == null ? MODELS[type](makeRng(type + v), v) : MODELS[type](makeRng(type + v), v, liens);
    this.e?.modeles?.retoucher(type, v, m); return m;
  }

  /** Saison : les modèles affichés le restent et sont réassemblés peu à peu (rafraichir), les autres le seront à la demande ; tout jeter
   *  d'un coup (resetModels) figeait l'image plusieurs secondes en fin de partie. */
  perimer() {
    const vus = new Set(); for (const t in this.meshes) for (const k in this.meshes[t]) vus.add(this.meshes[t][k].mod);
    for (const t in this.models) this.models[t] = this.models[t].map(m => (vus.has(m) ? m : undefined));
    for (const t in this.modelsL) for (const k in this.modelsL[t]) if (!vus.has(this.modelsL[t][k])) delete this.modelsL[t][k];
    this.perimes = vus;
  }
  /** Remplace dans les lots des modèles périmés, ~4 ms par image (au moins un). */
  rafraichir() {
    const t0 = performance.now();
    for (const type in this.meshes) for (const k in this.meshes[type]) {
      const m = this.meshes[type][k]; if (!this.perimes.has(m.mod)) continue;
      if (performance.now() - t0 > 4) return;
      for (const o of [m.body, m.win, m.neon, ...m.parts.map(p => p.inst), ...m.det]) o?.liberer();
      delete this.meshes[type][k]; if (m.list?.length) this._ensure(type, m.list[0]); this.dirty.add(type); // (rebuild place ses instances)
    }
    this.perimes.clear();
  }

  canPlace(cell, type) {
    if (!cell || cell.h < 0 || cell.lava || cell.building || cell.road || cell.rail || cell.reserve) return false; // reserve : un ouvrage d'Anciens.js
    if (!accepte(this.e.contenu, type)) return false; // (un jeu en « quartiers seuls » ne pose pas de bâtiment seul, et l'inverse)
    const def = CATALOG[type];
    if (def.rule === 'coast' && !cell.coast) return false;
    return true;
  }

  /** Orientation : face au milieu du plus long rivage pour le port, sinon multiple de 60° (ou celle que veut son modèle, src/modeles). */
  autoRot(cell, type, rng = Math.random) {
    if (type === 'fusee') return -Math.PI / 2; // tour de lancement derrière la fusée (vue par défaut)
    const droit = this.e?.modeles?.rotation(type); if (droit != null) return droit;
    if (CATALOG[type].rule === 'coast') {
      const mer = cell.n.map(n => !!n && n.h < 0 && n.biome !== 'marsh');
      const marge = (i) => { let a = 0, b = 0; while (a < 6 && mer[(i + a) % 6]) a++; while (b < 6 && mer[(i + 6 - b) % 6]) b++; return Math.min(a, b) * 10 + a + b; }; // (les côtés de mer de part et d'autre)
      const i = [0, 1, 2, 3, 4, 5].reduce((u, i) => (mer[i] && (u < 0 || marge(i) > marge(u)) ? i : u), -1);
      if (i >= 0) return Math.PI / 2 - i * Math.PI / 3 - (CATALOG[type].quai || 0); // quai : l'angle du côté de l'eau dans le modèle (0 : +z)
    }
    if (CATALOG[type].fleuve != null) { const f = cell.n.find(n => n?.river); if (f) return Math.atan2(f.x - cell.x, f.z - cell.z) - CATALOG[type].fleuve; }
    return Math.floor(rng() * 6) * Math.PI / 3;
  }

  /** force : sans canPlace (un jeu qui a déjà validé la case selon ses propres règles). */
  add(cell, type, { variant, rot, animate = true, rng = Math.random, force = false } = {}) {
    if (!force && !this.canPlace(cell, type)) return null;
    const def = CATALOG[type];
    const item = {
      cell, type, variant: variant ?? (def.cat === 'quartiers' ? 2 : Math.floor(rng() * (def.variants || 1))), // (un quartier : niveau 3, voir ETATS de Quartiers.js)
      rot: rot ?? this.autoRot(cell, type, rng), born: animate ? this.e.time : -99, acc: Math.random(), phase: Math.random() * 6.28,
    };
    cell.building = item;
    this.items.set(cell.i, item);
    const V = this.e.vegetation;
    if (V) {
      V.clearCell(cell);
      // Les champs portent des épis de blé (végétation qui ondule au vent)
      if (type === 'champ') { V.populateCell(cell, makeRng('ble' + cell.i)); if (animate) V.rebuild(); }
    }
    this.dirty.add(type);
    if (type === 'fusee') this._addRocket(item);
    this.e.emit('buildings', { added: item });
    return item;
  }

  remove(cell) {
    const it = cell?.building; if (!it) return null;
    this.items.delete(cell.i); cell.building = null;
    this.dirty.add(it.type);
    if (it.type === 'champ' && this.e.vegetation) { this.e.vegetation.clearCell(cell); this.e.vegetation.rebuild(); }
    if (it.type === 'fusee') this._removeRocket(it);
    this.e.emit('buildings', { removed: it });
    return it;
  }

  clear() {
    for (const it of this.items.values()) { it.cell.building = null; if (it.type === 'fusee') this._removeRocket(it); }
    this.items.clear();
    for (const t of Object.keys(CATALOG)) this.dirty.add(t);
  }

  /** Les façades du bâtiment de la case se ternissent : u de 0 (neuf) à 1 (vieux de 40 ans). */
  ternir(cell, u) { const it = cell?.building; if (it && (it.usure || 0) !== u) { it.usure = u; this.dirty.add(it.type); } }

  energyOf(it) {
    const def = CATALOG[it.type];
    let e = def.energy;
    const W = this.e.weather?.s, A = this.e.ambiance?.s;
    if (def.wind) e *= 0.2 + (W ? W.wind : 0.4) * 1.6;
    if (def.sun) e *= (1 - (A ? A.night : 0)) * (1 - (W ? W.cloud * 0.6 : 0));
    return Math.round(e);
  }

  totals() {
    let prod = 0, cons = 0, pop = 0;
    for (const it of this.items.values()) {
      const v = this.energyOf(it);
      if (v > 0) prod += v; else cons -= v;
      pop += CATALOG[it.type].pop || 0;
    }
    return { prod, cons, pop, count: this.items.size };
  }

  baseMatrix(it, out = new THREE.Matrix4(), grow = 1, mod) { // mod : son modèle, s'il est connu (le chercher crée une chaîne en mode dense)
    if (this.e?.modeles?.modeleDe(it)) return out.makeScale(1e-4, 1e-4, 1e-4).setPosition(it.cell.x, -40, it.cell.z); // (dessiné par src/modeles : escamoté, minuscule, sous la mer)
    _q.setFromAxisAngle(UPV, it.rot);
    const sink = STYLE.plots === 'herbe' && (mod || this.model(it.type, it.variant, it.liens)).usesPlot ? 0.035 : 0; // pas de socle : on pose au sol
    return out.compose(_p.set(it.cell.x, it.cell.h - sink, it.cell.z), _q, _s.set(1, grow, 1));
  }

  _ensure(type, it) {
    const arr = (this.meshes[type] ||= []), k = cle(it);
    let m = arr[k];
    if (m) return m;
    const mod = this.model(type, it.variant, it.liens, true), L = this.lots;
    const mk = (geo, lot) => (geo ? lot.add(geo) : null);
    if (!mod._geo) {
      const G = mod._geo = { body: mod.body.build(), win: mod.win.empty ? null : mod.win.build(), neon: mod.neon.empty ? null : mod.neon.build(), det: [] };
      if (this.details && (mod.d1 || mod.d2)) for (const k of ['body', 'win']) { // les détails de près jusqu'au niveau voulu, en une géométrie par lot
        const g = new Geo(); for (let n = 1; n <= this.details; n++) if (mod['d' + n]) for (const a of ['pos', 'nor', 'col']) g[a] = g[a].concat(mod['d' + n][k][a]); // (pas Geo.merge : trop d'arguments pour push)
        if (!g.empty) G.det.push([k, g.build()]);
      }
      for (const g of [mod.body, mod.win, mod.neon, mod.d1?.body, mod.d1?.win, mod.d2?.body, mod.d2?.win]) if (g) Object.assign(g, new Geo()); // (ces tableaux pèsent ~3 Mo par quartier : la géométrie suffit)
    }
    m = arr[k] = {
      mod,
      body: mk(mod._geo.body, L.body),
      win: mk(mod._geo.win, L.win),
      neon: mk(mod._geo.neon, L.neon),
      parts: mod.parts.map(p => ({ def: p, inst: mk(p.geo, p.glow ? L.win : L.body) })), // glow : une pièce lumineuse (faisceau de phare)
      det: mod._geo.det.map(([k, g]) => L[k].add(g)),
    };
    return m;
  }

  rebuild(type) {
    const parCle = {}, ms = (this.meshes[type] ||= []), nVar = this.models[type].length;
    for (const it of this.items.values()) if (it.type === type) (parCle[cle(it)] ||= []).push(it);
    const m4 = new THREE.Matrix4();
    for (const k of new Set([...Object.keys(parCle), ...Object.keys(ms)])) {
      const list = parCle[k] || [];
      if (!list.length && k >= nVar) { // (les liens d'un quartier dense que plus personne n'a : place libérée)
        for (const o of [ms[k].body, ms[k].win, ms[k].neon, ...ms[k].parts.map(p => p.inst), ...ms[k].det]) o?.liberer();
        delete ms[k]; delete this.modelsL[type][`${k % nVar}:${Math.floor(k / nVar) - 1}`]; continue;
      }
      const m = ms[k] || this._ensure(type, list[0]);
      list.forEach((it, i) => {
        const age = this.e.time - it.born;
        const g = age < 0.7 ? easeBack(clamp(age / 0.7, 0, 1)) : 1;
        this.baseMatrix(it, m4, Math.max(0.01, g));
        m.body.setMatrixAt(i, m4); m.win?.setMatrixAt(i, m4); m.neon?.setMatrixAt(i, m4); if (it.eteint) this.noirs = true; if (this.noirs) for (const o of [m.win, m.neon]) o?.teindre(i, it.eteint ? NOIR : JOUR); for (const o of m.det) o.setMatrixAt(i, m4);
        for (const o of [m.body, ...m.det]) o.ternir(i, it.usure || 0);
      });
      for (const o of m.det) o.count = list.length;
      if (m.det.length) this._vu.x = 1e9; // (des instances de détails refaites, visibles : à trier de nouveau)
      for (const o of [m.body, m.win, m.neon]) if (o) { o.count = list.length; o.instanceMatrix.needsUpdate = true; }
      for (const p of m.parts) p.inst.count = list.length;
      m.list = list; m.tout = true; // (ses pièces animées : toutes placées à la prochaine image, même hors champ)
    }
  }

  /** Les cases détaillées (PROCHE) : refait quand la caméra a bougé de plus de 5 cm ou que des instances de détails ont été refaites. */
  detailler() {
    const C = this.e.camera?.position, n = this.details;
    if (!n || !C || C.distanceToSquared(this._vu) < 0.0025) return;
    this._vu.copy(C);
    const f = this.e.camera.getWorldDirection(this._f ||= new THREE.Vector3()), R = PROCHE[n], pres = [];
    for (const it of this.items.values()) {
      const c = it.cell, dx = c.x - C.x, dy = c.h - C.y, dz = c.z - C.z, d = Math.hypot(dx, dy, dz);
      if (d < R * (this.proches.has(it) ? 1.1 : 1) && dx * f.x + dy * f.y + dz * f.z > -1.2) pres.push([d, it]); // (devant la caméra, à une case près)
    }
    this.proches = new Set(pres.sort((a, b) => a[0] - b[0]).slice(0, PROCHES[n]).map(p => p[1]));
    for (const type in this.meshes) for (const m of this.meshes[type]) if (m?.det.length && m.list) m.list.forEach((it, i) => { const v = this.proches.has(it); for (const o of m.det) o.setVisibleAt(i, v); });
  }

  // ── Fusées : décollage au toucher
  _addRocket(it) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.rocketGeo.body, this.bodyMat.userData.plain); body.castShadow = true;
    g.add(body);
    this.group.add(g);
    this.rockets.set(it, { g, state: 'pad', t: 0, y: 0, v: 0 });
  }
  _removeRocket(it) { const r = this.rockets.get(it); if (r) { this.group.remove(r.g); this.rockets.delete(it); } }
  launch(cell) {
    const r = cell?.building && this.rockets.get(cell.building);
    if (r && r.state === 'pad') { r.state = 'ignite'; r.t = 0; return true; }
    return false;
  }

  update(dt, t) {
    const night = U.uNight.value;
    // Fenêtres : bleutées le jour, chaudes et lumineuses la nuit (au-delà de 1 → halo)
    this.winMat.color.setRGB(0.42 + night * 1.5, 0.5 + night * 1.2, 0.6 + night * 0.7);
    const A = this.e.ambiance?.s;
    if (A?.zen) { this.winU.uWinZen.value.copy(A.zen); this.winU.uWinHor.value.copy(A.hor); }
    this.winU.uWinRefl.value = 0.45 * (1 - night);
    this.neonMat.color.setScalar(1 + night * 1.6);
    // Animation de construction ; fin d'un chantier (it.fin, it.apres : QuartiersVie.batir)
    for (const it of this.items.values()) {
      if (it.fin && t >= it.fin) { it.variant = it.apres; it.fin = 0; it.born = t; this.e.emit('buildings', { changed: it }); }
      if (t - it.born < 0.75) this.dirty.add(it.type);
    }
    if (this.perimes.size) this.rafraichir();
    for (const type of this.dirty) this.rebuild(type);
    this.dirty.clear();
    this.detailler();

    const wind = this.e.weather?.s.wind ?? 0.4, ws = this.e.weather?.s;
    const pluie = ws ? Math.min(1, Math.max(ws.rain, ws.snow * 0.6, ws.hail, ws.storm)) * 1.1 : 0; // part des passants qui ouvrent leur parapluie (pluie, neige, grêle, orage)
    const h = this.e.ambiance?.hour ?? 12, pointe = (h > 7 && h < 9.5) || (h > 16.5 && h < 19.5);
    this.affluence = h < 5.5 || h > 23 ? 0.1 : pointe ? 1 : h > 21 ? 0.35 : 0.6; // part des passants et des voitures des quartiers dehors : foule aux heures de pointe, rues presque vides la nuit
    const P = this.e.particles, cam = this.e.camera, C = cam?.position, loin = this.e.rig?.dist > 150, R2 = PROCHE[2] ** 2, n = this._n = (this._n || 0) + 1;
    if (cam) { cam.updateMatrixWorld(); _fr.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
    for (const type in this.meshes) for (let k = 0, ms = this.meshes[type]; k < ms.length; k++) {
      const m = ms[k]; if (!m || !m.list) continue;
      const tout = m.tout, L = m.list, ems = P ? m.mod.emitters : VIDE; m.tout = false;
      if (!m.parts.length && !ems.length) continue;
      for (let j = 0; j < m.parts.length; j++) { const p = m.parts[j], d = p.def; p.sp = d.speed === 'wind' ? 2 + wind * 14 : d.speed === 'windfast' ? 0.6 + wind * 6 : d.speed; p.ferme ||= []; }
      for (let i = 0; i < L.length; i++) {
        const it = L[i], c = it.cell; let base = false;
        // Pièces animées, si la case est dans le champ (sinon elles gardent leur pose : 6,5 ms par image à 270 quartiers ; m.tout : toutes
        // placées après rebuild) ; au-delà de PROCHE, une image sur deux, sur quatre au-delà du triple (de loin, ce retard ne se voit pas)
        const d2 = cam && !tout && !loin ? (c.x - C.x) ** 2 + (c.h - C.y) ** 2 + (c.z - C.z) ** 2 : 0;
        if (m.parts.length && (tout || !cam || (!loin && (d2 < R2 || ((n + i) & (d2 < 9 * R2 ? 1 : 3)) === 0) && _fr.intersectsSphere(_sph.set(_v3.set(c.x, c.h, c.z), 2))))) {
          this.baseMatrix(it, _base, 1, m.mod); base = true;
          for (let j = 0; j < m.parts.length; j++) { // (des boucles indicées : un for…of par case et par pièce allouait son itérateur)
            const p = m.parts[j], d = p.def, ferme = (d.parapluie != null && (d.parapluie + it.phase * 0.16) % 1 >= pluie) || (d.foule != null && (d.foule + it.phase * 0.13) % 1 >= this.affluence); // parapluie fermé, passant rentré (le seuil varie d'une case à l'autre)
            if (tout || ferme !== !!p.ferme[i]) { p.inst.setVisibleAt(i, !ferme); p.ferme[i] = ferme; } // (caché plutôt qu'écrasé à chaque image : ni écriture, ni tri)
            if (ferme) continue;
            _m4.copy(_base);
            if (d.envol && it.envol) { // une fusée qui décolle : allumage, puis elle monte de plus en plus vite et disparaît
              const k = t - it.envol;
              if (k > 16) it.envol = 0;
              _m4.multiply(_pm.makeTranslation(0, k > 2.5 ? (k - 2.5) ** 2 * 0.3 : 0, 0));
              if (it.rate && k > 4.4) { if (it.rate === true) { it.rate = 1; if (P) for (let n = 0; n < 60; n++) { const s = _v3.setFromMatrixPosition(_m4), r = () => (Math.random() - 0.5) * 0.5; P.emit(n % 3 ? 'spark' : n % 2 ? 'bomb' : 'fire', s.x + r(), s.y + 0.2 + r(), s.z + r()); if (n < 24) P.emit('ash', s.x + r(), s.y + 0.3 + r(), s.z + r()); } if (this.e.ambiance) this.e.ambiance.flash = 0.5; } _m4.multiply(_pm.makeScale(0, 0, 0)); if (k > 15.9) it.rate = 0; }
              else if (P && k < 9) { _v3.set(0, 0.06, 0.15).applyMatrix4(_m4); P.emit('fire', _v3.x, _v3.y, _v3.z); if (Math.random() < 0.5) P.emit('steam_q', _v3.x + (Math.random() - 0.5) * 0.2, _v3.y, _v3.z + (Math.random() - 0.5) * 0.2); }
            }
            if (d.move) { p.inst.setMatrixAt(i, _m4.multiply(d.move(t + it.phase, _rm, wind))); continue; } // mouvement propre à la pièce
            _pm.makeTranslation(d.pivot[0], d.pivot[1], d.pivot[2]);
            const a = t * p.sp + it.phase;
            if (d.axis === 'z') _rm.makeRotationZ(a); else if (d.axis === 'x') _rm.makeRotationX(a); else _rm.makeRotationY(a);
            p.inst.setMatrixAt(i, _m4.multiply(_pm).multiply(_rm));
          }
        }
        // Fumées et vapeurs
        for (let j = 0; j < ems.length; j++) {
          const em = ems[j]; it.acc += dt * em.rate;
          while (it.acc >= 1) { it.acc -= 1; if (!base) { this.baseMatrix(it, _base, 1, m.mod); base = true; } _v3.set(em.x, em.y, em.z).applyMatrix4(_base); P.emit(em.type, _v3.x, _v3.y, _v3.z); }
        }
      }
    }
    // Fusées
    for (const [it, r] of this.rockets) {
      const base = this.baseMatrix(it, _m4);
      r.t += dt;
      if (r.state === 'ignite') { if (P) for (let k = 0; k < 3; k++) { _v3.set(-0.0, 0.1, 0).applyMatrix4(base); P.emit('fire', _v3.x, _v3.y + 0.1, _v3.z); P.emit('steam', _v3.x + (Math.random() - 0.5), _v3.y, _v3.z + (Math.random() - 0.5)); } if (r.t > 2) { r.state = 'fly'; r.t = 0; r.v = 0.2; } }
      else if (r.state === 'fly') { r.v += dt * (1.2 + r.v * 0.8); r.y += r.v * dt; if (P) { _v3.set(0, r.y, 0).applyMatrix4(base); P.emit('fire', _v3.x, _v3.y, _v3.z); P.emit('fire', _v3.x, _v3.y - 0.1, _v3.z); if (Math.random() < 0.8) P.emit('smoke', _v3.x, _v3.y - 0.2, _v3.z); } if (r.y > 80) { r.state = 'gone'; r.t = 0; r.g.visible = false; } }
      else if (r.state === 'gone' && r.t > 15) { r.state = 'pad'; r.y = 0; r.v = 0; r.g.visible = true; }
      r.g.matrixAutoUpdate = false;
      r.g.matrix.copy(base).multiply(_pm.makeTranslation(0, 0.115 + r.y, 0.05));
      r.g.matrixWorldNeedsUpdate = true;
    }
  }
}

function easeBack(x) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }

// ─────────────────────────────────────────────────────────────
//  Routes : virages lissés, carrefours avec passages piétons et lignes STOP,
//  liserés lumineux, pointillés, lampadaires (+ positions pour les halos au sol)
// ─────────────────────────────────────────────────────────────
function polyline(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  const at = (s) => {
    s = Math.max(0, Math.min(L, s));
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1, k = (s - cum[i - 1]) / seg;
    const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, tx, tz };
  };
  return { L, at };
}

/** Polyligne (points [x, z]) aux sommets arrondis : chaque angle devient un arc de rayon r (moins si les segments voisins sont courts). ferme : boucle. */
function arrondi(pts, r, ferme = false) {
  pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-6);
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const P = pts[i];
    if (!ferme && (i === 0 || i === n - 1)) { out.push(P); continue; }
    const A = pts[(i + n - 1) % n], B = pts[(i + 1) % n], la = Math.hypot(A[0] - P[0], A[1] - P[1]), lb = Math.hypot(B[0] - P[0], B[1] - P[1]);
    const ax = (A[0] - P[0]) / la, az = (A[1] - P[1]) / la, bx = (B[0] - P[0]) / lb, bz = (B[1] - P[1]) / lb, demi = Math.acos(clamp(ax * bx + az * bz, -1, 1)) / 2;
    if (demi > Math.PI / 2 - 0.005) { out.push(P); continue; } // (aligné)
    const t = Math.min(r / Math.tan(demi), la / 2, lb / 2), rr = t * Math.tan(demi), ml = Math.hypot(ax + bx, az + bz), d = rr / Math.sin(demi);
    const O = [P[0] + (ax + bx) / ml * d, P[1] + (az + bz) / ml * d], a1 = Math.atan2(P[1] + az * t - O[1], P[0] + ax * t - O[0]);
    let da = Math.atan2(P[1] + bz * t - O[1], P[0] + bx * t - O[0]) - a1; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
    const k = Math.max(2, Math.ceil(Math.abs(da) / 0.16));
    for (let s = 0; s <= k; s++) out.push([O[0] + Math.cos(a1 + da * s / k) * rr, O[1] + Math.sin(a1 + da * s / k) * rr]);
  }
  if (ferme) out.push(out[0]);
  return out;
}
/** La polyligne à partir de son entrée dans le demi-plan (p − c)·n ≤ h (le bord d'une case) : le bout qui déborde chez la voisine est coupé. */
function entrer(pts, cx, cz, nx, nz, h) {
  const f = p => (p[0] - cx) * nx + (p[1] - cz) * nz - h;
  for (let i = 1; i < pts.length; i++) {
    const a = f(pts[i - 1]), b = f(pts[i]);
    if (a > 1e-9 && b <= 1e-9) { const t = a / (a - b), P = pts[i - 1], Q = pts[i]; return [[P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t], ...pts.slice(i)]; }
  }
  return pts;
}

function stopTexture() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#f4efe6'; g.font = 'bold 46px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('STOP', 64, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Demi-largeur de la chaussée (de l'axe au bord ; la chaussée fait le double), la même pour toutes les voies du moteur : routes (les deux styles),
 *  ponts, ronds-points, raccords, ruelles (Liaisons.js), rues des quartiers. Celle des rues des quartiers (0,05 de chaussée, bordée de 0,008),
 *  quel que soit le style des parcelles (STYLE.plots) : une seule taille de voie partout. */
export const LARGEUR_ROUTE = { herbe: 0.025, autre: 0.025 };
/** Bordure (trottoir, liseré) de part et d'autre de la chaussée, comme celle des rues des quartiers. */
export const BORDURE_ROUTE = 0.008;
export const demiLargeurRoute = () => STYLE.plots === 'herbe' ? LARGEUR_ROUTE.herbe : LARGEUR_ROUTE.autre;

/** Un viaduc (CATALOG.pont) posé sur la case c va de son côté k à son côté k + 3, là où arrivent les routes (-1 : nulle part) ; on n'y entre que par ces deux bouts. */
export const axeDuPont = (c) => axePont(axesPont(c), (k) => (c.n[k].road ? 2 : c.n[k].building ? 1 : 0));
const estPont = (c) => !!CATALOG[c?.building?.type]?.pont, auBout = (p, v) => { const k = axeDuPont(p); return k >= 0 && (p.n[k] === v || p.n[k + 3] === v); };
const pontOuvert = (c) => { const k = axeDuPont(c); return c.building.variant === 2 && k >= 0 && !!c.n[k].road && !!c.n[k + 3].road; }; // (achevé, une route à chaque bout)
/** Passe-t-on à niveau de a à b ? (un viaduc : sa rampe rattrape la marche) */
const dePlainPied = (a, b) => (estPont(a) || estPont(b) ? Math.abs(a.h - b.h) < 0.3 && [[a, b], [b, a]].every(([p, v]) => !estPont(p) || auBout(p, v)) : Math.abs(a.h - b.h) < 0.05);
/** L'apothème où le sol du quartier de la case c commence à monter vers un voisin plus haut (plus tard à la ferme et dans la réserve : leur chemin de ceinture reste à plat). */
export const debutPente = (c) => (['agricole', 'reserve'].includes(CATALOG[c.building?.type]?.quartier) ? 0.775 : 0.73);
/** Les voitures peuvent-elles aller de a à b ? Par la route, ou à travers un quartier dont les rues sortent par chaque bord (CATALOG.traverse). */
const traverse = (c) => (estPont(c) ? pontOuvert(c) : !!c?.building && !!CATALOG[c.building.type]?.traverse && c.building.variant <= 2);
export const voie = (a, b) => routeLiee(a, b) || (!!b && (a.road || traverse(a)) && (b.road || traverse(b)) && (traverse(a) || traverse(b)) && dePlainPied(a, b));
/** La case voisine nb porte-t-elle un quartier (Quartiers.js) de plain-pied avec c ? */
export const quartierVoisin = (c, nb) => !!nb?.building && CATALOG[nb.building.type]?.cat === 'quartiers' && dePlainPied(c, nb);

/** Distance du point (x, z) au segment [x0, z0, x1, z1]. */
const dSeg = (x, z, [x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t); };
/** Liaisons.banlieues pose-t-il sa banlieue sur la case c (voisine de plain-pied d'un quartier de niveau 2 ou 3) ? Le décor des routes la lui laisse. */
const BOCAGE = new Set(['grass', 'meadow', 'savanna', 'swamp']); // les sols où la campagne fait des champs
/** Les cultures des champs, par saison (0 hiver : labours ; 1 printemps : pousses ; 2 été : blés mûrs, prairies, lavande ; 3 automne : chaumes) :
 *  des paires de couleurs (lanières alternées), pour le bocage du décor des routes et le quartier agricole (Agricole.js). */
export const CULTURES = [[[0x8a6a3a, 0x7a5a3a], [0x9a7a4a, 0x8a6a3a]], [[0x9fd35a, 0x7fbf4a], [0xe8e04a, 0x9fd35a], [0x8a6a3a, 0x9fd35a]],
  [[0xe8c95a, 0xd9b84a], [0x8fbf4a, 0x6aa548], [0xe8c95a, 0x8fbf4a], [0xa58ad6, 0x6a9a44], [0xd8d24a, 0x9fbf3a]], [[0xc9a13a, 0xb5862a], [0x8a6a3a, 0xc9a13a], [0xd9822b, 0x6a8a3a]]];
/** Une ferme moderne : la campagne, pas de lotissement contre ses champs. */
export const champs = (c) => { const d = CATALOG[c.building?.type]; return d?.quartier === 'agricole' && d.epoque === 'moderne'; };
const banlieue = c => !c.rail && !c.tram && !c.river && !c.reserve && c.biome !== 'marsh' && !c.mont
  && c.n.some(v => quartierVoisin(c, v) && !champs(v) && CATALOG[v.building.type].epoque && !CATALOG[v.building.type].nu && (v.building.variant === 1 || v.building.variant === 2));

const RAYON_ROND = 0.115; // l'îlot des ronds-points (style 'centre')
const LAMPE = 0.5; // l'échelle des lampadaires (poteau de 17 cm, bras de 5,5 cm) : à la mesure des rues fines, la tête au-dessus de la voie

export class Roads {
  constructor(engine, neonMat, winMat) {
    this.e = engine;
    this.mat = surfaceMaterial({ snow: true, roughness: 0.95, tex: 'route' }); textures(engine);
    this.neonMat = neonMat; this.winMat = winMat || neonMat;
    this.group = new THREE.Group(); this.group.name = 'roads';
    engine.scene.add(this.group);
    this.lamps = [];
    const pole = new Geo();
    pole.box(0.016, 0.34, 0.016, 0x4a4654); pole.box(0.012, 0.012, 0.11, 0x4a4654, { y: 0.33, z: 0.05 });
    this.poleGeo = pole.build();
    this.headGeo = new Geo().box(0.045, 0.02, 0.06, 0xffe0a8, { y: 0.315, z: 0.1 }).build();
    this.stopMat = new THREE.MeshBasicMaterial({ map: stopTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.stopGeo = new THREE.PlaneGeometry(0.1, 0.05).rotateX(-Math.PI / 2); // mis à la largeur d'une voie (LARG, voir rebuild)
    this.style = 'centre'; // 'centre' : chaussée du centre vers le milieu des côtés ; 'bords' : chaussée le long des bords de la case ; 'avenues' : Avenues.js (voir setStyle)
    this.traces = new Map(); // style 'bords' : case → tracé de sa chaussée (véhicules, Liaisons)
    // décor du reste des cases de route (style 'bords', voir decorer) : refait à l'image suivante quand routes, bâtiments, rails ou saison changent
    this.decor = new THREE.Group(); this.decor.name = 'decor-routes'; engine.scene.add(this.decor);
    this.decorMat = surfaceMaterial({ snow: true, roughness: 0.9 }); this.decorAttente = 0; // (style 'avenues' : quelques images plus tard que les bâtiments, pour ne pas tout refaire dans la même)
    const sale = () => { this.decorSale = true; };
    for (const ev of ['roads', 'buildings', 'rails']) engine.on?.(ev, sale);
    engine.on?.('rails', () => { this.voiesSales = true; }); // (style 'avenues' : une route change de dessin quand un tram ou un train y passe)
    engine.on?.('frame', () => { this.suivreVoies(); if (this.decorSale || this.decorSaison !== SAISON.v) { if (this.style !== 'avenues' || !this.decor.children.length || this.decorSaison !== SAISON.v || ++this.decorAttente > 4) { this.decorAttente = 0; this.decorer(); } } this.decor.visible = !(this.e.rig?.dist > 150); });
  }

  /** Dessin des routes : 'centre' (par défaut, en étoile depuis le centre des cases) ou 'bords' (la chaussée longe les bords des hexagones,
   *  bordée de trottoirs clairs, et contourne les quartiers ; les cases de route sur un fleuve, les ponts, restent droites) ;
   *  ou 'avenues' (Avenues.js : la chaussée passe par le milieu des cases, le tram au milieu de l'avenue, passages à niveau). Seul le dessin change. */
  setStyle(style) { if (this.style === style) return; this.style = style; this.rebuild(); }

  /** Style 'bords' : le chemin d'une voiture dans la case de route c, de son point de passage jusqu'au bord commun avec v ([x, z]…), sinon null. */
  versBord(c, v) {
    const T = this.traces.get(c), a = T?.att.get(c.n.indexOf(v)); if (!a || this.style === 'avenues') return null;
    const { pl, ferme } = T, L = pl.L;
    let d = a.s - T.hub; if (ferme && Math.abs(d) > L / 2) d -= Math.sign(d) * L;
    const n = Math.max(1, Math.ceil(Math.abs(d) / 0.08)), pts = [];
    for (let k = 0; k <= n; k++) { const s = T.hub + d * k / n, p = pl.at(ferme ? (s % L + L) % L : s); pts.push([p.x, p.z]); }
    return a.branche ? pts.concat(a.branche) : pts;
  }

  /** Style 'bords' : le reste des cases de route sans bâtiment, selon l'endroit. Près d'un bâtiment : pavillons avec jardin, abribus, kiosque,
   *  square, massifs de fleurs, arbres ; à la campagne : champs en bandes, vergers, haies, bosquets ; partout, un banc et (là où la route
   *  n'en a pas) un réverbère au bord de la chaussée. Jamais sur la chaussée ni son trottoir, ni sur la voie ferrée (bande libre autour du
   *  rail) ; rien sur les cases où Liaisons pose déjà sa banlieue. Déterministe (graine : la case) ; un maillage et ses fenêtres. */
  decorer() {
    this.decorSale = false; this.decorSaison = SAISON.v;
    const vider = () => { for (const o of [...this.decor.children]) { this.decor.remove(o); o.geometry.dispose(); } this.decorCases = 0; }; if (!this.traces.size) { this.decorCle = ''; return vider(); }
    const lots = [], W = demiLargeurRoute(), BORD = W + BORDURE_ROUTE + 0.01, dirt = STYLE.roads === 'terre', V = SAISON.v;
    const voies = [...(this.e.rails?.lines || []), ...(this.e.trams?.lines || [])].map(l => l.curve.getSpacedPoints(Math.max(2, Math.ceil(l.curve.getLength() / 0.1))));
    const nrm = k => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)], sigVoies = signatureVoies(this.e); this.decorCache ||= new Map(); for (const c of this.decorCache.keys()) if (!this.traces.has(c)) this.decorCache.delete(c);
    // d'un mois à l'autre, peu de cases changent : leur décor est gardé sous la signature de ce qu'il lit (comme la banlieue, Liaisons) ; si rien n'a changé, on ne refait rien
    const cases = []; for (const [c, T] of this.traces) {
      if (c.building || c.river || c.reserve || c.lava || c.h < 0 || (this.e.liaisons && banlieue(c))) continue;
      cases.push([c, T, `${V}${dirt}${c.h}|${T.cle ||= JSON.stringify(T.pieces) + T.ferme + (T.large ?? '')}|${T.tram?.length || 0}|${c.n.map(v => (v?.building ? (quartierVoisin(c, v) ? 2 : 1) : 0))}|${c.rail || c.tram || c.n.some(v => v && (v.rail || v.tram)) ? sigVoies : ''}`]);
    }
    const cle = cases.map(([c, , s]) => c.i + s).join('\n'); if (cle === this.decorCle && this.decor.children.length) return; this.decorCle = cle; vider();
    for (const [c, T, sig] of cases) {
      const garde = this.decorCache.get(c); this.decorCases++; if (garde?.sig === sig) { lots.push(garde); continue; }
      const g = new Geo(), win = new Geo(), m = { body: g, win };
      const rng = makeRng('decor:' + c.i), y = c.h, routes = [], segs = [], pris = []; // segments [x0, z0, x1, z1, marge] ; pris : [x, z, rayon]
      T.pieces.forEach((pts, i) => { for (let k = 1; k < pts.length; k++) routes.push([...pts[k - 1], ...pts[k], T.demis ? T.demis[i] + 0.01 : BORD]); }); // (demis : style 'avenues', chaque voie a sa largeur)
      if (T.raquette) routes.push([...T.raquette, ...T.raquette, W + 0.02 + BORD]);
      segs.push(...routes);
      for (const P of voies) for (let k = 1; k < P.length; k++) if (Math.hypot(P[k].x - c.x, P[k].z - c.z) < 1.3) segs.push([P[k - 1].x, P[k - 1].z, P[k].x, P[k].z, 0.08 + Math.max(0, P[k].y - 0.03 - c.h) * 0.35]); // (ballast : 0,055 de part et d'autre du rail, plus le talus d'une rampe)
      c.n.forEach((v, j) => { if (v?.building && !quartierVoisin(c, v)) { const [nx, nz] = nrm(j); segs.push([c.x + nx * 0.87, c.z + nz * 0.87, c.x + nx * 0.3, c.z + nz * 0.3, W + 0.02]); } }); // (la ruelle de Liaisons qui rejoint la route)
      for (const l of this.lamps) if (Math.hypot(l.x - c.x, l.z - c.z) < 0.9) pris.push([l.x, l.z, 0.03]); // (le lampadaire de la route)
      const libre = (x, z, r, P = pris) => [0, 1, 2, 3, 4, 5].every(k => (x - c.x) * nrm(k)[0] + (z - c.z) * nrm(k)[1] < HEX_IN - 0.03 - r)
        && segs.every(s => dSeg(x, z, s) > s[4] + r) && P.every(([px, pz, pr]) => Math.hypot(x - px, z - pz) > r + pr);
      const poser = (x, z, r) => libre(x, z, r) && !!pris.push([x, z, r]);
      const place = (r, n = 16) => { for (let t = 0; t < n; t++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * 0.75, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (poser(x, z, r)) return [x, z]; } return null; };
      // l'angle (ry de Geo) qui tourne le z local vers la chaussée la plus proche (façades, bandes des champs le long de la route)
      const versRoute = (x, z) => { let best = Infinity, ry = 0; for (const [x0, z0, x1, z1] of routes) { const dx = x1 - x0, dz = z1 - z0, t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = x0 + dx * t - x, pz = z0 + dz * t - z, d = Math.hypot(px, pz); if (d < best) { best = d; ry = Math.atan2(px, pz); } } return ry; };
      const loc = (x, z, ry, lx, lz) => { const o = rot(lx, lz, ry); return { x: x + o.x, y, z: z + o.z, ry }; };
      const arbre = (x, z, s = 1, col = 0x6aa548) => { g.cyl(0.005 * s, 0.008 * s, 0.05 * s, 4, 0x7a5236, { x, y, z }); const [cf, k] = feuillage(col, x, z); g.ball(0.036 * s * k, cf, { x, y: y + 0.065 * s, z }); };
      // au bord de la chaussée, côté intérieur de la case (z local vers la route), au premier des points (part de la longueur du tracé) qui est libre
      const auBord = (r, parts, rangs = [0.004]) => { // rangs : les écarts au trottoir essayés tour à tour (seconde rangée, derrière une voie ferrée)
        for (const e of rangs) for (const f of parts) {
          const p = T.pl.at(T.pl.L * f); let ox = -p.tz, oz = p.tx; if (ox * (c.x - p.x) + oz * (c.z - p.z) < 0) { ox = -ox; oz = -oz; }
          const d = (T.demis ? T.demis[0] + 0.01 : BORD) + r + e, x = p.x + ox * d, z = p.z + oz * d;
          if (poser(x, z, r)) return { x, z, ry: Math.atan2(-ox, -oz) };
        }
        return null;
      }, RANGS = [0.004, 0.16, 0.3];
      const pavillon = (p) => { // pavillon avec jardin au bord de la route, façade sur la rue : pelouse, allée, haie au fond, un arbre
        const L = (lx, lz) => loc(p.x, p.z, p.ry, lx * 1.4, lz * 1.4), w = 0.058 + rng() * 0.012, d = 0.048, h = 0.034 + rng() * 0.012, M = L(0.015, -0.012);
        g.box(0.18, 0.004, 0.154, 0x7fb848, L(0, 0)); g.box(0.017, 0.005, 0.05, 0xd2cfc8, L(0.015, 0.037));
        g.box(w * 1.4, h * 1.4, d * 1.4, rng.pick([0xf2efe8, 0xe8dcc4, 0xdce4ea, 0xf0e0d0]), M); g.roof(w * 1.4 + 0.014, d * 1.4 + 0.017, 0.039, rng.pick([0xa8553a, 0x6a6a72, 0xb86a48]), { ...M, y: y + h * 1.4 });
        win.box(w * 0.77, 0.012, d * 1.4 + 0.003, 0xfff0c0, { ...M, y: y + h * 0.63 });
        g.box(0.18, 0.03, 0.017, 0x4f7a32, L(0, -0.05)); const t = L(-0.045, 0.02); arbre(t.x, t.z, 1.1, rng.pick([0x6aa548, 0x8fbf4a]));
      };
      if (T.demis) this.planter(c, T, { g, V, y, libre, poser, arbre, m });
      const ville = c.n.some(v => v?.building);
      let b = auBord(0.03, [0.3, 0.2, 0.4]); if (b) bench(m, b.x, b.z, y, b.ry);
      if ((c.q + c.r) % 2 && !dirt && (b = auBord(0.03, [0.6, 0.7, 0.5]))) { g.add(this.poleGeo.clone(), 0x4a4654, { ...b, y, s: LAMPE }); win.add(this.headGeo.clone(), 0xffe0a8, { ...b, y, s: LAMPE }); }
      if (ville) {
        if (rng() < 0.6 && (b = auBord(0.055, [0.8, 0.12, 0.9]))) { // abribus : dalle, paroi vitrée, toit, banc, poteau
          const L = (lx, lz) => loc(b.x, b.z, b.ry, lx, lz);
          g.box(0.1, 0.004, 0.04, 0xd2cfc8, L(0, 0)); g.box(0.09, 0.05, 0.003, PAL.glass, L(0, -0.016));
          for (const lx of [-0.045, 0.045]) g.box(0.004, 0.056, 0.004, PAL.dark, L(lx, -0.016));
          g.box(0.104, 0.005, 0.044, PAL.blue, { ...L(0, -0.002), y: y + 0.056 }); bench(m, L(0, -0.006).x, L(0, -0.006).z, y, b.ry);
          g.box(0.003, 0.07, 0.003, PAL.dark, L(0.065, 0.012)); win.box(0.014, 0.014, 0.004, 0xffe0a8, { ...L(0.065, 0.012), y: y + 0.06 });
        }
        const lots = Array.from({ length: 17 }, (_, i) => 0.05 + i * 0.055).sort(() => rng() - 0.5);
        for (let n = rng.int(6, 10); n--;) { const p = auBord(0.12, lots, RANGS); if (!p) break; pavillon(p); }
        if (rng() < 0.4 && (b = place(0.05))) { // kiosque à musique
          const [x, z] = b; g.cyl(0.042, 0.044, 0.008, 6, 0xd2cfc8, { x, y, z });
          for (let k = 0; k < 6; k++) g.box(0.004, 0.04, 0.004, PAL.white, { x: x + Math.cos(k * Math.PI / 3) * 0.034, y, z: z + Math.sin(k * Math.PI / 3) * 0.034 });
          g.cone(0.052, 0.032, 6, 0x4f8f7a, { x, y: y + 0.046, z });
        }
        if (rng() < 0.6 && (b = place(0.08))) { // square : pelouse bordée d'une allée, un arbre au milieu, un banc
          const [x, z] = b; g.cyl(0.078, 0.078, 0.004, 10, 0xd2cfc8, { x, y, z }); g.cyl(0.064, 0.064, 0.006, 10, V ? 0x86c552 : 0xb5a878, { x, y, z }); arbre(x, z, 1.3);
          bench(m, x, z + 0.045, y + 0.006, Math.PI);
        }
        for (let n = rng.int(0, 2); n--;) { // massif de fleurs (terre nue l'hiver)
          const p = place(0.035); if (!p) break;
          g.cyl(0.03, 0.032, 0.008, 8, 0x7a5a3a, { x: p[0], y, z: p[1] });
          if (V) for (let k = 0; k < 5; k++) { const a = k * 1.257 + rng(), r = k ? 0.018 : 0; g.box(0.011, 0.012, 0.011, rng.pick([0xe2504a, 0xf2c94c, 0xe878b0, 0xf4f0e8, 0xb57ae0]), { x: p[0] + Math.cos(a) * r, y: y + 0.006, z: p[1] + Math.sin(a) * r }); }
        }
        for (let n = rng.int(1, 3); n--;) { const p = place(0.04); if (p) arbre(p[0], p[1], 1 + rng() * 0.4, rng.pick([0x6aa548, 0x8fbf4a, 0x7aa63e])); }
      } else if (BOCAGE.has(c.biome)) { // campagne : une ferme, quelques grands champs en coins de case séparés par des haies
        const p = auBord(0.12, [0.5, 0.2, 0.8], RANGS); if (p) pavillon(p);
        let ri = 0.04;
        if (rng() < 0.5 && poser(c.x, c.z, 0.13)) { // la grange et son silo au milieu
          const ry = versRoute(c.x, c.z), L = (lx, lz) => loc(c.x, c.z, ry, lx, lz);
          g.box(0.11, 0.06, 0.07, 0xa8453a, L(-0.02, 0)); g.roof(0.122, 0.082, 0.04, 0x5a4a46, { ...L(-0.02, 0), y: y + 0.06 });
          g.box(0.03, 0.035, 0.004, 0xf2efe8, L(-0.02, 0.036)); g.cyl(0.022, 0.022, 0.11, 8, 0xd8d4cc, L(0.07, -0.02)); g.cone(0.025, 0.025, 8, 0x8a8e96, { ...L(0.07, -0.02), y: y + 0.11 });
          ri = 0.2;
        }
        // chaque sixième de case (du centre vers un côté) : un champ en trapèze, aussi grand que la route et la voie le laissent
        let prec = null;
        const coin = (k, r) => [c.x + CORNERS[k % 6][0] * r, c.z + CORNERS[k % 6][1] * r], mix = (P, Q, t) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t];
        const plaque = (P, col, h) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([P[0][0], h, P[0][1], P[2][0], h, P[2][1], P[1][0], h, P[1][1], P[0][0], h, P[0][1], P[3][0], h, P[3][1], P[2][0], h, P[2][1]], 3)); g.add(G, col, { y }); };
        const cotes = [];
        for (let k = 0; k < 6; k++) {
          let ok = 0;
          for (const ro of [0.96, 0.86, 0.76, 0.66, 0.56]) {
            const P1 = coin(k, ro), P2 = coin(k + 1, ro), Q1 = coin(k, ri), Q2 = coin(k + 1, ri), pts = [];
            for (const t of [0, 0.25, 0.5, 0.75, 1]) for (const u of [0.04, 0.3, 0.5, 0.7, 0.96]) pts.push(mix(mix(P1, P2, u), mix(Q1, Q2, u), t));
            if (pts.every(([x, z]) => libre(x, z, 0.012))) { ok = ro; break; }
          }
          cotes.push(ok); if (!ok) { prec = null; continue; }
          const g0 = 0.022 / ok, P1 = mix(coin(k, ok), coin(k + 1, ok), g0), P2 = mix(coin(k + 1, ok), coin(k, ok), g0), Q1 = mix(coin(k, ri), coin(k + 1, ri), 0.1), Q2 = mix(coin(k + 1, ri), coin(k, ri), 0.1); // (un passage entre deux champs)
          const pre = rng() < 0.22, [A, B] = prec && rng() < 0.45 ? prec : rng.pick(CULTURES[V]); prec = [A, B];
          if (pre) { plaque([P1, P2, Q2, Q1], V ? 0x9cc456 : 0xb8b07a, 0.003); continue; } // pré
          plaque([P1, P2, Q2, Q1], 0x7a5a3a, 0.003);
          const n = Math.max(3, Math.round(Math.hypot(P1[0] - Q1[0], P1[1] - Q1[1]) / 0.045));
          for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 0.72) / n; plaque([mix(P1, Q1, t0), mix(P2, Q2, t0), mix(P2, Q2, t1), mix(P1, Q1, t1)], i % 2 ? A : B, 0.007); }
        }
        for (let k = 0; k < 6; k++) if (cotes[k] && cotes[(k + 5) % 6] && rng() < 0.6) { // haie entre deux champs, ponctuée d'arbres
          const ro = Math.min(cotes[k], cotes[(k + 5) % 6]), [x0, z0] = coin(k, ri), [x1, z1] = coin(k, ro - 0.04), l = Math.hypot(x1 - x0, z1 - z0);
          g.box(0.016, 0.022, l, 0x4f7a32, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: Math.atan2(x1 - x0, z1 - z0) });
          for (let t = 0.2 + rng() * 0.2; t < 1; t += 0.3 + rng() * 0.3) arbre(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, 1.2 + rng() * 0.5, rng.pick([0x6aa548, 0x5f9e3a, 0x7aa63e]));
          pris.push([(x0 + x1) / 2, (z0 + z1) / 2, 0.02]);
        }
        for (let k = 0; k < 6; k++) if (cotes[k]) { const [x, z] = mix(coin(k, cotes[k] * 0.55 + ri * 0.45), coin(k + 1, cotes[k] * 0.55 + ri * 0.45), 0.5); pris.push([x, z, cotes[k] * 0.32]); } // (les champs : rien par-dessus)
      } else if (c.biome === 'forest' || c.biome === 'jungle') { // bois : des bosquets serrés
        const p = auBord(0.12, [0.5, 0.2, 0.8], RANGS); if (p && rng() < 0.6) pavillon(p);
        for (let m = rng.int(3, 5); m--;) { const b = place(0.12, 24); if (!b) break; for (let n = rng.int(4, 7); n--;) { const a = rng() * 6.283, r = Math.sqrt(rng()) * 0.1; arbre(b[0] + Math.cos(a) * r, b[1] + Math.sin(a) * r, 1.4 + rng() * 1, rng.pick([0x5f9e3a, 0x4f8a34, 0x6aa548])); } }
      } else { // sable, roche, marais : herbes sèches et rochers
        const p = auBord(0.12, [0.5, 0.2, 0.8], RANGS); if (p && rng() < 0.5) pavillon(p);
        for (let n = rng.int(8, 14); n--;) {
          const b = place(0.03, 8); if (!b) continue;
          if (rng() < 0.35) g.ball(0.018 + rng() * 0.014, rng.pick([0x9a948a, 0xb0a898, 0x8a847a]), { x: b[0], y: y + 0.005, z: b[1], sy: 0.6 });
          else for (let t = 0; t < 3; t++) g.cone(0.006, 0.03 + rng() * 0.02, 3, c.biome === 'beach' || c.biome === 'desert' ? 0xc9b25a : 0x7a8a4a, { x: b[0] + (rng() - 0.5) * 0.02, y, z: b[1] + (rng() - 0.5) * 0.02 });
        }
      }
      // ce qui reste libre : quelques arbres isolés, buissons (campagne) ou massifs de fleurs (près des bâtiments)
      for (let gx = -0.7; gx <= 0.7; gx += 0.14) for (let gz = -0.7; gz <= 0.7; gz += 0.14) {
        if (rng() > 0.3) continue;
        const x = c.x + gx + (rng() - 0.5) * 0.06, z = c.z + gz + (rng() - 0.5) * 0.06;
        if (!poser(x, z, 0.035)) continue;
        if (!ville && !BOCAGE.has(c.biome) && c.biome !== 'forest' && c.biome !== 'jungle') continue; // (la lande garde ses herbes)
        if (rng() < 0.45) arbre(x, z, 1.2 + rng() * 0.6, rng.pick([0x6aa548, 0x8fbf4a, 0x7aa63e]));
        else if (ville) continue;
        else { const [cf, k] = feuillage(0x5e8a3a, x, z); g.ball(0.026 * Math.max(k, 0.6), cf, { x, y: y + 0.012, z }); }
      }
      const neuf = { sig, g: ['pos', 'nor', 'col'].map(k => new Float32Array(g[k])), w: ['pos', 'nor', 'col'].map(k => new Float32Array(win[k])) }; this.decorCache.set(c, neuf); lots.push(neuf);
    }
    const reunir = (k) => { const n = lots.reduce((a, l) => a + l[k][0].length, 0), G = new THREE.BufferGeometry(); if (!n) return null; ['position', 'normal', 'color'].forEach((nom, i) => { const A = new Float32Array(n); let o = 0; for (const l of lots) { A.set(l[k][i], o); o += l[k][i].length; } G.setAttribute(nom, new THREE.BufferAttribute(A, 3)); }); return G; };
    const corps = reunir('g'), vitres = reunir('w');
    if (corps) { const o = new THREE.Mesh(compacter(corps), this.decorMat); o.castShadow = o.receiveShadow = true; this.decor.add(parSecteurs(o)); }
    if (vitres) this.decor.add(new THREE.Mesh(vitres, this.winMat));
  }

  /** Style 'avenues' : ce qui borde les routes de la case c. Le long d'une avenue, des plates-bandes : grands arbres de la même essence (une par île), massifs
   *  de fleurs, haies basses, bancs ; entre l'avenue et le train, une promenade plantée ; le long d'une rue sans tram, un arbre de loin en loin. */
  planter(c, T, { g, V, y, libre, poser, arbre, m }) {
    const ile = makeRng('avenue:' + (c.owner?.nom || '')), essence = ile.pick([0x5f9e3a, 0x8fbf4a, 0xe79ab4, 0x6aa548]), rng = makeRng('plate-bande:' + c.i), FLEURS = [0xe2504a, 0xf2c94c, 0xe878b0, 0xf4f0e8, 0xb57ae0], herbe = [0xa8a878, 0x84bd4c, 0x7cb04a, 0x97a04a][V];
    const fleurs = (x, z, ry) => { g.box(0.06, 0.007, 0.03, 0x7a5a3a, { x, y, z, ry }); const co = Math.cos(ry), si = Math.sin(ry), a = rng.pick(FLEURS), b = rng.pick(FLEURS); if (V) for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.014, w = i % 2 ? 0.006 : -0.006; g.box(0.012, 0.01, 0.012, i % 2 ? a : b, { x: x + u * co + w * si, y: y + 0.006, z: z - u * si + w * co, ry }); } };
    const haie = (x, z, ry) => g.box(0.07, 0.02, 0.018, 0x4f7a32, { x, y, z, ry });
    if (!T.main?.tram) { // une rue : un arbre tous les 30 cm, d'un côté puis de l'autre
      for (const [k, P] of T.pieces.entries()) { if (T.demis[k] < 0.05 || (T.rond && k >= T.tronçons.length)) continue; const pl = polyline(P); for (let d = 0.12, i = 0; d < pl.L - 0.05; d += 0.15, i++) { const p = pl.at(d), o = (i % 2 ? 1 : -1) * (T.demis[k] + 0.042), x = p.x - p.tz * o, z = p.z + p.tx * o; if (poser(x, z, 0.03)) arbre(x, z, 1.15 + rng() * 0.25, essence); } }
      for (const P of T.tronçons.filter(o => o.tram).map(o => polyline(o.P))) for (let d = 0.1; d < P.L - 0.1; d += 0.14) for (const s of [-1, 1]) { const p = P.at(d), o = s * (0.138 + 0.042), x = p.x - p.tz * o, z = p.z + p.tx * o; if (poser(x, z, 0.03)) arbre(x, z, 1.35 + rng() * 0.25, essence); }
      return;
    }
    if (T.train) { // la promenade, entre l'avenue et la voie ferrée : pelouse, allée, deux rangs d'arbres, bancs
      let i = 0, av = null; const bande = (A, B, wa, wb, h, col) => { const n = (P) => [P.nx, P.nz], K = (P, o) => [P.x + n(P)[0] * o, y + h, P.z + n(P)[1] * o], a = K(A, -wa), b = K(A, wa), c2 = K(B, wb), e = K(B, -wb), dir = (b[0] - a[0]) * (e[2] - a[2]) - (b[2] - a[2]) * (e[0] - a[0]); g.tris(new Float32Array(dir < 0 ? [...a, ...b, ...c2, ...a, ...c2, ...e] : [...a, ...c2, ...b, ...a, ...e, ...c2]), col, {}); }; // (face vers le haut)
      for (let d = 0.03; d < T.pl.L; d += 0.06, i++) {
        const p = T.pl.at(d); let q = null, best = 9; for (const t of T.train) { const l = Math.hypot(t[0] - p.x, t[1] - p.z); if (l < best) { best = l; q = t; } } const w = best - 0.138 - 0.1; if (w < 0.07 || w > 0.34) { av = null; continue; }
        const nx = (q[0] - p.x) / best, nz = (q[1] - p.z) / best, r = 0.146 + w / 2, x = p.x + nx * r, z = p.z + nz * r, ry = -Math.atan2(p.tz, p.tx); if (!libre(x, z, 0.022)) { av = null; continue; }
        const ici = { x, z, nx, nz, w }; if (av) { bande(av, ici, av.w / 2, w / 2, 0.0025, herbe); bande(av, ici, 0.015, 0.015, 0.0038, 0xe0d6c0); } av = ici;
        for (const s of [-1, 1]) { const o = s * (w / 2 - 0.022), a = x + nx * o, b = z + nz * o, k = (i + (s > 0 ? 1 : 0)) % 4; if (w > 0.1 && poser(a, b, 0.02)) { if (k === 0) arbre(a, b, 1.3 + rng() * 0.25, essence); else if (k === 2) fleurs(a, b, ry); else if (i % 8 === 1) bench(m, a, b, y, Math.atan2(-nx * s, -nz * s)); } }
      }
    }
    for (const s of [-1, 1]) for (let d = 0.06, i = 0; d < T.pl.L - 0.02; d += 0.075, i++) { // les plates-bandes, au bord des trottoirs
      const p = T.pl.at(d), o = s * (T.demis[0] + 0.043), x = p.x - p.tz * o, z = p.z + p.tx * o, ry = -Math.atan2(p.tz, p.tx); if (!poser(x, z, 0.031)) continue;
      g.box(0.078, 0.003, 0.056, herbe, { x, y, z, ry }); if (i % 2 === 0) arbre(x, z, 1.45 + rng() * 0.3, essence); else if (i % 8 === 3) bench(m, x, z, y, Math.atan2(p.tz * s, -p.tx * s)); else if (i % 4 === 1) fleurs(x, z, ry); else haie(x + p.tz * -s * 0.012, z + p.tx * s * 0.012, ry);
    }
  }

  /** Style 'avenues' : redessine les routes si une ligne de tram ou de train, ou la saison, a changé (appelé avant les systèmes qui lisent leur tracé : Vehicles.update). */
  suivreVoies() { if (!this.voiesSales && (this.style !== 'avenues' || this.saison === SAISON.v)) return; this.voiesSales = false; this.saison = SAISON.v; if (this.style === 'avenues' && this.voies !== signatureVoies(this.e)) this.rebuild(); }
  lampadaires() {
    if (!this.lamps.length) return;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    const pole = new THREE.InstancedMesh(this.poleGeo, this.mat, this.lamps.length), head = new THREE.InstancedMesh(this.headGeo, this.winMat, this.lamps.length);
    this.lamps.forEach((l, i) => { q.setFromAxisAngle(UPV, l.ry); m4.compose(_p.set(l.x, l.y, l.z), q, _s.setScalar(LAMPE)); pole.setMatrixAt(i, m4); head.setMatrixAt(i, m4); });
    pole.castShadow = true; pole.frustumCulled = head.frustumCulled = false;
    this.group.add(pole, head);
  }

  rebuild() {
    for (const o of [...this.group.children]) { this.group.remove(o); if (o.geometry !== this.poleGeo && o.geometry !== this.headGeo && o.geometry !== this.stopGeo) o.geometry.dispose(); }
    this.lamps = []; this.traces = new Map(); this.trainDans = this.tramDans = null; if (this.style !== 'avenues') this.passages?.refaire([]);
    const grid = this.e.grid; if (!grid) return;
    if (this.style === 'avenues') { this.voies = signatureVoies(this.e); tracerAvenues(this); this.lampadaires(); this.e.emit('roads'); return; }
    const body = new MeshBuilder(), neon = new MeshBuilder();
    const grassy = STYLE.plots === 'herbe', dirt = STYLE.roads === 'terre'; // terre : chemin nu, sans marquage ni lampadaire
    const asph = new THREE.Color(dirt ? 0xb39a72 : grassy ? 0x807b76 /* gris chaud : le violet tranchait sur l'herbe */ : PAL.asph), paint = new THREE.Color(grassy ? 0xf2c84a : 0xf4efe6), edge = new THREE.Color(grassy ? 0xd8a070 : 0xffb36b);
    const UP = [0, 1, 0], W = demiLargeurRoute(), MID = 0.866; // sur l'herbe : route (ligne jaune) ou chemin de terre, fins
    const stops = [];
    // marquages à l'échelle des rues des quartiers : tirets de 0,5 cm × 3,5 cm tous les 7 cm, liserés (bordure) juste hors de la chaussée
    const TIRET = 0.0025, BD = BORDURE_ROUTE, RJ = 1.5 * W; // RJ : le disque des carrefours à trois branches (les chaussées s'y rejoignent)
    // STOP au sol : dans la voie de droite, entre le tiret de l'axe et le bord, avec 0,3 cm de marge de chaque côté
    const LARG = W - TIRET - 0.006, VOIE = TIRET + 0.003 + LARG / 2;
    // Bande le long d'une polyligne, entre les décalages w0 et w1 (à gauche/droite de la tangente)
    const strip = (pl, s0, s1, w0, w1, y, b, col, step = 0.05) => {
      const n = Math.max(1, Math.ceil((s1 - s0) / step));
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const p = pl.at(s0 + (s1 - s0) * i / n), px = -p.tz, pz = p.tx;
        const cur = [[p.x + px * w0, y, p.z + pz * w0], [p.x + px * w1, y, p.z + pz * w1]];
        if (prev) b.quad(prev[0], cur[0], cur[1], prev[1], col, col, col, col, UP);
        prev = cur;
      }
    };
    const dressed = (pl, y, sStart, sEnd) => { // asphalte + liserés + pointillés
      strip(pl, 0, pl.L, -W, W, y, body, asph);
      if (dirt) return;
      strip(pl, sStart, pl.L - sEnd, W, W + BD, y + 0.001, neon, edge);
      strip(pl, sStart, pl.L - sEnd, -W - BD, -W, y + 0.001, neon, edge);
      for (let s = sStart + 0.04; s < pl.L - sEnd - 0.04; s += 0.07) strip(pl, s, s + 0.035, -TIRET, TIRET, y + 0.002, body, paint, 0.035);
    };
    // disque de chaussée (carrefour, bout d'impasse) : rond, un hexagone faisait un nœud anguleux
    const disque = (c, y, r, col = asph) => { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, b = a + Math.PI / 8; body.tri([c.x, y, c.z], [c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r], [c.x + Math.cos(b) * r, y, c.z + Math.sin(b) * r], col, col, col, UP); } };
    const blanc = new THREE.Color(0xf4f1ea), pelouse = new THREE.Color(0x6aa548);
    const ilot = (c, y) => { // rond-point : îlot de pelouse surélevé, bordure blanche
      const r = RAYON_ROND, hh = 0.022;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, b = a + Math.PI / 8, A = [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r], B = [c.x + Math.cos(b) * r, c.z + Math.sin(b) * r];
        body.quad([A[0], y, A[1]], [B[0], y, B[1]], [B[0], y + hh, B[1]], [A[0], y + hh, A[1]], blanc, blanc, blanc, blanc, [Math.cos(a + Math.PI / 16), 0, Math.sin(a + Math.PI / 16)]);
      }
      disque(c, y + hh, r, blanc); disque(c, y + hh + 0.001, r - 0.014, pelouse);
    };
    const lamp = (x, z, y, ry) => { if (!dirt) this.lamps.push({ x, y, z, ry }); };

    // ── Style 'bords' : l'axe de la chaussée suit le contour intérieur de l'hexagone (apothème A, angles arrondis) entre les côtés reliés.
    // Entre deux cases de route, elle franchit le côté commun près d'un de ses angles, dans le prolongement des deux contours (un léger
    // coude de 60° à cheval sur le côté) : le réseau dessine les lignes entre les cases. Vers un quartier ou un pont : au milieu du côté.
    const K = BD, A = HEX_IN - W - K - 0.003, S = (A - HEX_IN / 2) / HEX_IN, RV = 0.25; // trottoir, apothème de l'axe (le trottoir touche le bord : deux chaussées voisines font un terre-plein), décalage du passage, rayon des virages
    const trottoir = new THREE.Color(grassy ? 0xe9e4d8 : 0xd6d0c4), Rc = A / Math.cos(Math.PI / 6);
    const nrm = k => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)];
    const coinC = k => { const a = (k * 60 - 30) * Math.PI / 180; return [Math.cos(a) * Rc, Math.sin(a) * Rc]; }; // angle k du contour
    const relie = (a, b) => routeLiee(a, b) || quartierVoisin(a, b);
    const bande = (pts, w0, w1, y, col) => { // bande entre les décalages w0 et w1, normales aux sommets (les arcs sont déjà échantillonnés)
      const N = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1; return [-tz / l, tx / l]; });
      for (let i = 1; i < pts.length; i++) {
        const P = pts[i - 1], Q = pts[i], m = N[i - 1], n = N[i];
        body.quad([P[0] + m[0] * w0, y, P[1] + m[1] * w0], [Q[0] + n[0] * w0, y, Q[1] + n[1] * w0], [Q[0] + n[0] * w1, y, Q[1] + n[1] * w1], [P[0] + m[0] * w1, y, P[1] + m[1] * w1], col, col, col, col, UP);
      }
    };
    // l'angle (j ou j + 1) par lequel on franchit le côté j vers la route voisine : du côté où le réseau tourne, vu des deux cases (même choix des deux côtés)
    const coinDe = (c, j) => {
      const nb = c.n[j], [nx, nz] = nrm(j); let sx = 0, sz = 0;
      for (const [a, b] of [[c, nb], [nb, c]]) a.n.forEach((v, k) => { if (v !== b && relie(a, v)) { const [x, z] = nrm(k); sx += x; sz += z; } });
      const sc = k => { const [x, z] = CORNERS[k % 6]; return [sx * (x - nx * HEX_IN) + sz * (z - nz * HEX_IN), c.z + z]; };
      const a = sc(j), b = sc(j + 1);
      return Math.abs(a[0] - b[0]) > 1e-6 ? (a[0] > b[0] ? j : j + 1) : a[1] < b[1] ? j : j + 1; // à égalité (ligne droite) : l'angle le plus au nord
    };
    const plan = (c) => { // le tracé de la case (this.traces) : tronçons, raccords
      const abs = p => [c.x + p[0], c.z + p[1]], att = [];
      c.n.forEach((nb, j) => {
        if (!relie(c, nb)) return;
        const [nx, nz] = nrm(j), M = [nx * HEX_IN, nz * HEX_IN];
        if (nb.river || !nb.road) { att.push({ j, pos: j + 0.5, E: M, Q: [M[0] + nx * 0.3, M[1] + nz * 0.3], P: [nx * A, nz * A], ext: 0 }); return; } // (la rue du quartier, la chaussée droite du pont)
        const k = coinDe(c, j), [cx, cz] = CORNERS[k % 6], E = [M[0] + (cx - M[0]) * 2 * S, M[1] + (cz - M[1]) * 2 * S], P = coinC(k % 6);
        const l = Math.hypot(P[0] - E[0], P[1] - E[1]), u = [(P[0] - E[0]) / l, (P[1] - E[1]) / l], un = u[0] * nx + u[1] * nz, v = [u[0] - 2 * un * nx, u[1] - 2 * un * nz]; // v : le prolongement chez la voisine (symétrique)
        att.push({ j, pos: k % 6, E, Q: [E[0] + v[0] * 0.3, E[1] + v[1] * 0.3], P, ext: 0.12, u });
      });
      att.sort((a, b) => a.pos - b.pos);
      const n = att.length, coins = (p0, p1) => { const o = []; if (p1 < p0) p1 += 6; for (let m = Math.floor(p0) + 1; m < p1; m++) o.push(coinC(m % 6)); return o; };
      // la chaussée fait le tour par les raccords en laissant ouvert l'écart le plus « lourd » : le plus long, de préférence le long d'une autre case
      // de route (deux chaussées côte à côte de part et d'autre du même côté) ; elle longe volontiers les quartiers. Carrefour équilibré (aucun écart de plus
      // de deux côtés) : un rond-point qui fait le tour de la case ; impasse : une raquette ; case seule : une boucle.
      const poids = s => { const v = c.n[s % 6]; return v?.road ? 3 : quartierVoisin(c, v) ? 0.5 : 1; };
      let g = -1, gmax = -1, ecart = 0;
      if (n >= 2) for (let m = 0; m < n; m++) {
        const p0 = att[m].pos, p1 = m < n - 1 ? att[m + 1].pos : att[0].pos + 6; let w = 0;
        for (let s = Math.floor(p0); s < p1; s++) w += (Math.min(p1, s + 1) - Math.max(p0, s)) * poids(s);
        if (w > gmax + 1e-9) { gmax = w; g = m; }
      }
      const js = att.map(a => a.j).sort((a, b) => a - b); js.forEach((j, m) => { ecart = Math.max(ecart, (js[(m + 1) % n] - j + 6) % 6 || 6); });
      const ferme = n === 0 || (n >= 3 && ecart <= 2), coupe = (pts, a) => { const [nx, nz] = nrm(a.j); return entrer(pts, c.x, c.z, nx, nz, HEX_IN); };
      let main, branches = [], raquette = null;
      if (ferme) { main = arrondi([0, 1, 2, 3, 4, 5].map(k => abs(coinC(k))), RV, true); branches = att; }
      else if (n === 1) { // impasse : la chaussée longe le côté sur une demi-longueur et finit en raquette de retournement
        const a = att[0], [nx, nz] = nrm(a.j), u = a.u || [-nz, nx], F = [a.P[0] + u[0] * 0.36, a.P[1] + u[1] * 0.36], f = Math.hypot(F[0], F[1]);
        main = coupe(arrondi([a.Q, a.E, a.P, F].map(abs), RV), a);
        raquette = abs([F[0] * (1 - 0.05 / f), F[1] * (1 - 0.05 / f)]);
      } else {
        const o = [...att.slice(g + 1), ...att.slice(0, g + 1)], V = [o[0].Q, o[0].E, o[0].P];
        for (let x = 1; x < n; x++) V.push(...coins(o[x - 1].pos, o[x].pos), o[x].P);
        V.push(o[n - 1].E, o[n - 1].Q);
        main = coupe(coupe(arrondi(V.map(abs), RV), o[0]).reverse(), o[n - 1]).reverse();
        branches = o.slice(1, -1);
      }
      const pl = polyline(main), jonctions = raquette ? [raquette] : [];
      const T = { pl, ferme, hub: ferme ? 0 : n === 1 ? pl.L : pl.L / 2, att: new Map(), pieces: [main], jonctions, raquette };
      if (n === 1) T.att.set(att[0].j, { s: 0 });
      else if (n) { T.att.set(att[(g + 1) % n].j, { s: 0 }); T.att.set(att[g].j, { s: pl.L }); }
      for (const a of branches) {
        const V = [a.Q, a.E, a.P]; if (a.ext) V.push([a.P[0] + a.u[0] * a.ext, a.P[1] + a.u[1] * a.ext]);
        const pts = coupe(arrondi(V.map(abs), RV), a), [px, pz] = abs(a.P);
        let s = 0, best = Infinity; for (let i = 0, acc = 0; i < main.length; i++) { if (i) acc += Math.hypot(main[i][0] - main[i - 1][0], main[i][1] - main[i - 1][1]); const d = Math.hypot(main[i][0] - px, main[i][1] - pz); if (d < best) { best = d; s = acc; } }
        T.att.set(a.j, { s, branche: (a.ext ? pts.slice(0, -1) : pts).reverse() });
        T.pieces.push(pts); jonctions.push([px, pz]);
      }
      this.traces.set(c, T);
    };
    const dessine = (c, y) => {
      const T = this.traces.get(c), { pl, ferme, jonctions, raquette } = T;
      if (raquette) { const r = W + 0.02, R = { x: raquette[0], z: raquette[1] }; if (!dirt) disque(R, y - 0.003, r + K, trottoir); disque(R, y + 0.001, r); }
      // trottoirs (sous la chaussée : là où deux tronçons se croisent, la chaussée de l'un recouvre les trottoirs de l'autre), chaussée, tirets
      for (const pts of T.pieces) {
        if (!dirt) { bande(pts, W, W + K, y - 0.003, trottoir); bande(pts, -W - K, -W, y - 0.003, trottoir); }
        bande(pts, -W, W, y, asph);
      }
      if (!dirt) for (const pts of T.pieces) {
        const p = polyline(pts);
        for (let s = 0.04; s < p.L - 0.05; s += 0.07) { const q = p.at(s + 0.0175); if (!jonctions.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < W + 0.04)) strip(p, s, s + 0.035, -TIRET, TIRET, y + 0.002, body, paint, 0.035); }
      }
      if ((c.q + c.r) % 2 === 0) { // un lampadaire côté intérieur de la case
        const p = pl.at(ferme ? pl.L / 12 : pl.L / 2); let ox = -p.tz, oz = p.tx; if (ox * (c.x - p.x) + oz * (c.z - p.z) < 0) { ox = -ox; oz = -oz; }
        lamp(p.x + ox * (W + 0.035), p.z + oz * (W + 0.035), y, Math.atan2(-ox, -oz));
      }
    };

    const bordsCase = c => this.style === 'bords' && c.road && !c.river;
    for (const c of grid.cells) if (bordsCase(c)) plan(c);
    for (const c of grid.cells) {
      if (!c.road) continue;
      const y = c.h + 0.014;
      if (bordsCase(c)) { dessine(c, y); continue; }
      const con = [];
      c.n.forEach((nb, i) => { if (routeLiee(c, nb) || quartierVoisin(c, nb)) con.push(i); }); // (une route entre dans le quartier voisin : ses rues sortent au milieu de chaque bord)
      const mid = (i) => { const a = Math.PI / 3 * i; return [c.x + Math.cos(a) * MID, c.z + Math.sin(a) * MID]; };
      if (con.length === 0) {
        disque(c, y, 0.1);
      } else if (con.length === 2) {
        // Virage lissé (courbe de Bézier passant près du centre)
        const A = mid(con[0]), B = mid(con[1]), pts = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12, u = 1 - t;
          pts.push([u * u * A[0] + 2 * u * t * c.x + t * t * B[0], u * u * A[1] + 2 * u * t * c.z + t * t * B[1]]);
        }
        const pl = polyline(pts);
        dressed(pl, y, 0, 0);
        if ((c.q + c.r) % 2 === 0) { const p = pl.at(pl.L / 2); lamp(p.x - p.tz * (W + 0.035), p.z + p.tx * (W + 0.035), y, Math.atan2(p.tz, -p.tx)); }
      } else {
        // Impasse ou carrefour : branches depuis le centre
        const junction = con.length >= 3;
        if (!junction) disque(c, y, W);
        const rond = con.length >= 4 && !dirt; // 4 branches et plus : rond-point, on y cède le passage au lieu de marquer l'arrêt
        const Rr = RAYON_ROND + 2 * W; // (l'anneau autour de l'îlot a la largeur d'une route)
        if (junction) {
          disque(c, y, rond ? Rr : RJ);
          if (rond) ilot(c, y);
        }
        for (const i of con) {
          const M = mid(i), pl = polyline([[c.x, c.z], M]);
          dressed(pl, y, rond ? Rr + 0.03 : junction ? RJ + 0.08 : W, 0);
          if (rond) for (let o = TIRET + 0.002; o + 0.005 <= W - 0.001; o += 0.009) strip(pl, Rr + 0.006, Rr + 0.014, o, o + 0.005, y + 0.003, body, paint, 0.03); // cédez le passage (ligne pointillée)
          else if (junction && !dirt) {
            // Ligne d'arrêt + passage piéton
            strip(pl, RJ + 0.004, RJ + 0.01, 0.0, W - 0.002, y + 0.003, body, paint, 0.03);
            for (let K = Math.floor((W - 0.006) / 0.009), k = -K; k <= K; k++) { const o = k * 0.009; strip(pl, RJ + 0.016, RJ + 0.034, o - 0.003, o + 0.003, y + 0.003, body, paint, 0.06); } // (les bandes restent sur la chaussée : |o| + 0,3 cm < W)
            const p = pl.at(RJ + 0.058); stops.push({ x: p.x + p.tz * VOIE, y: y + 0.004, z: p.z - p.tx * VOIE, ry: Math.atan2(p.tx, p.tz) }); // voie de droite, lisible en arrivant, avant le premier tiret de l'axe
          }
          if (!junction || (c.i + i) % 2 === 0) { const p = pl.at(0.6); lamp(p.x - p.tz * (W + 0.035), p.z + p.tx * (W + 0.035), y, Math.atan2(p.tz, -p.tx)); }
        }
      }
    }
    if (body.p.length) { const m = new THREE.Mesh(compacter(body.build()), this.mat); m.receiveShadow = true; this.group.add(parSecteurs(m)); }
    if (neon.p.length) this.group.add(new THREE.Mesh(neon.build(), this.neonMat));
    this.lampadaires();
    // Marquages STOP
    if (stops.length) {
      const im = new THREE.InstancedMesh(this.stopGeo, this.stopMat, stops.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      stops.forEach((st, i) => { q.setFromAxisAngle(UPV, st.ry); m4.compose(_p.set(st.x, st.y, st.z), q, _s.set(LARG / 0.1, 1, LARG / 0.1)); im.setMatrixAt(i, m4); });
      im.frustumCulled = false; im.renderOrder = 3;
      this.group.add(im);
    }
    this.e.emit('roads');
  }
}

// ─────────────────────────────────────────────────────────────
//  Rails : courbe lissée passant par les centres des cellules
// ─────────────────────────────────────────────────────────────
/** Dessine dans geo les poteaux d'une caténaire de longueur L et rend { P : les poteaux, v : les segments de ses fils }. lieu(d) : { d, p, nx, nz, f } sur la voie (p : où roule
 *  la rame, (nx, nz) : le travers, f : l'écart de chacune des deux voies) ; poteau(lieu) : { x, z, sol, ... } ou null ; k : l'échelle de la rame ; centre : poteaux entre les deux voies. */
export function catenaire(geo, { L, lieu, poteau, k = 1, deux = false, centre = false }) {
  const FIL = HAUT_FIL * k, PORTEUR = FIL + 0.017 * k, ACIER = 0x7d848c, e = centre ? 0.7 : 1, P = [], v = [];
  for (let d = 0.04; d < L - 0.03;) { const m = [0, 0.05, -0.05, 0.1, -0.1, 0.15].map(q => d + q > 0.03 && d + q < L - 0.03 && poteau(lieu(d + q))).find(Boolean); if (m) P.push(m); d = (m ? m.d : d) + 0.4; }
  { const m = poteau(lieu(L - 0.04)); if (m && !(P.at(-1)?.d > L - 0.2)) P.push(m); }
  for (const o of P) {
    const haut = o.p.y + PORTEUR, r = centre ? 0.0016 : 0.0034; geo.cyl(r * 0.8, r, haut + 0.012 * k - o.sol, 6, ACIER, { x: o.x, y: o.sol, z: o.z });
    for (const s of centre ? [-1, 1] : [0]) { const x = o.p.x + o.nx * s * o.f, z = o.p.z + o.nz * s * o.f; geo.seg([o.x, haut, o.z], [x, haut, z], 0.0013 * e, ACIER); geo.seg([o.x, haut - 0.03 * k, o.z], [(o.x + x * 2) / 3, haut, (o.z + z * 2) / 3], 0.0009 * e, ACIER); }
  }
  // les fils : le contact suit la voie, le porteur pend d'un poteau au suivant
  const n = Math.max(2, Math.ceil(L / 0.05)), S = Array.from({ length: n + 1 }, (_, i) => lieu(L * i / n)), appuis = [0, ...P.map(o => o.d), L];
  const creux = (d) => { let i = 1; while (i < appuis.length - 1 && appuis[i] < d) i++; const t = (d - appuis[i - 1]) / (appuis[i] - appuis[i - 1] || 1); return PORTEUR - 4 * t * (1 - t) * 0.011 * k; };
  for (const s of deux ? [-1, 1] : [0]) { const pt = (o, h) => [o.p.x + o.nx * s * o.f, o.p.y + h, o.p.z + o.nz * s * o.f]; S.forEach((o, i) => { if (i) { const a = S[i - 1]; v.push(...pt(a, FIL), ...pt(o, FIL), ...pt(a, creux(a.d)), ...pt(o, creux(o.d))); } if (i % 2) v.push(...pt(o, FIL), ...pt(o, creux(o.d))); }); }
  return { P, v };
}
/** Les fils : un trait d'un pixel, qui s'efface avec la distance (de loin, ils feraient une bande noire). */
export const FILS = new THREE.LineBasicMaterial({ color: 0x2b2a33, transparent: true, depthWrite: false });
FILS.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= 1.0 - smoothstep(3.0, 9.0, 1.0 / gl_FragCoord.w);\n#include <opaque_fragment>'); };
const mixer = (a = 0, b = 0, t = 0) => a + (b - a) * t;
export const HAUT_FIL = 0.154; // (le fil de contact, au ras du pantographe de la rame Kenney ; moitié pour le tram)
export class Rails {
  /** opts.tram : la voie fine d'un tram (moins de moitié de la largeur), au ras du trottoir des routes qu'elle longe (derrière la voie ferrée
   *  quand un train longe aussi la case), dans l'axe des rues des quartiers qu'elle traverse ; ses cases portent cell.tram, pas cell.rail. */
  constructor(engine, opts = {}) {
    this.e = engine; this.tram = !!opts.tram; this.drapeau = this.tram ? 'tram' : 'rail';
    this.mat = surfaceMaterial({ snow: true, roughness: 0.9 });
    this.group = new THREE.Group(); this.group.name = this.tram ? 'trams' : 'rails';
    engine.scene.add(this.group);
    this.lines = []; this.vieilles = new Map(); // (vieilles : les lignes retirées par clear, reprises telles quelles si add les redemande)
    engine.on?.('roads', () => this.suivreRoutes());
    engine.on?.('buildings', () => { for (const l of this.lines) if (l.electrique && !l.sale && l.gares !== this.niveauxGares(l)) this.cabler(l); }); // (une gare agrandie : les poteaux sortent de sa verrière)
    engine.on?.('frame', () => { const vu = !(engine.rig?.dist > 16); for (const l of this.lines) if (l.fils) l.fils.visible = vu; });
  }
  /** Retire toutes les lignes (et rend leurs cases : cell.rail = false). */
  clear() {
    this.oublier(); this.group.clear();
    for (const l of this.lines) {
      const k = l.cells.map(c => c.i).join(); for (const c of l.cells) c[this.drapeau] = false;
      if (this.vieilles.has(k)) { this.jeter(l); continue; } // (deux fois la même ligne)
      l.ancien = l.fils || l.ancien; l.fils = null; l.electrique = l.sale = false; this.vieilles.set(k, l);
    }
    this.lines = [];
    this.e.emit?.('rails');
  }
  /** Une ligne par les centres des cases ; entre deux cases de hauteurs différentes, un point sur leur frontière à la hauteur de la plus
   *  haute : la voie y arrive de plain-pied et descend en rampe (sur talus) dans la case basse. Sur une case de route en style 'bords' que la
   *  route traverse dans le même sens, la voie longe la chaussée côté intérieur au lieu de la croiser. Voie à l'échelle des routes fines. */
  add(cells) {
    for (const c of cells) c[this.drapeau] = true;
    const k = cells.map(c => c.i).join(), line = this.vieilles.get(k) || { cells }; this.vieilles.delete(k); if (line.mesh) this.group.add(line.mesh);
    this.lines.push(line); this.dessiner(line);
    this.e.emit?.('rails'); // (le décor des routes laisse la place au rail)
    return line;
  }
  jeter(l) { l.mesh?.geometry.dispose(); for (const f of [l.fils, l.ancien]) for (const o of f?.children || []) o.geometry.dispose(); }
  /** Jette pour de bon les lignes retirées que personne n'a reprises. */
  oublier() { for (const l of this.vieilles.values()) this.jeter(l); this.vieilles.clear(); }
  /** Les routes ont changé : les voies qui les longent suivent (les trains gardent leur place sur la ligne). */
  suivreRoutes() {
    for (const l of this.lines) {
      const avant = l.curve; this.dessiner(l);
      for (const t of this.e.vehicles?.trains || []) if (t.curve === avant) { t.curve = l.curve; t.L = l.curve.getLength(); }
    }
    if (this.lines.length) this.e.emit?.('rails');
  }
  /** Le chemin de la voie dans la case c entre ses voisines a et b, le long de la chaussée (décalé vers l'intérieur), sinon null. */
  longeRoute(c, a, b) {
    const quais = !this.tram && this.e.modeles?.parGare(c, a, b); if (quais) return quais; // (src/modeles)
    const R = this.e.roads; if (R?.style === 'avenues') return (this.tram ? R.tramDans : R.trainDans)?.(c, a, b) || null; // (Avenues.js : au milieu de l'avenue, ou de l'autre côté de la case)
    const T = R?.style === 'bords' && c.road && !c.river && R.traces.get(c); if (!T || !a || !b) return null;
    const A = T.att.get(c.n.indexOf(a)), B = T.att.get(c.n.indexOf(b)); if (!A || !B) return null;
    const { pl, ferme } = T, L = pl.L; let d = B.s - A.s; if (ferme && Math.abs(d) > L / 2) d -= Math.sign(d) * L;
    const n = Math.max(2, Math.ceil(Math.abs(d) / 0.06)), pts = [...(A.branche || [])].reverse();
    for (let k = 0; k <= n; k++) { const s = A.s + d * k / n, p = pl.at(ferme ? (s % L + L) % L : s); pts.push([p.x, p.z]); }
    pts.push(...(B.branche || []));
    const D = demiLargeurRoute() + BORDURE_ROUTE + (this.tram ? (c.rail ? 0.165 : 0.03) : 0.075), o = []; // (la voie à côté du trottoir : ballast de 0,055)
    pts.forEach((p, i) => {
      const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], tx = r[0] - q[0], tz = r[1] - q[1], l = Math.hypot(tx, tz) || 1;
      let nx = -tz / l, nz = tx / l; if (nx * (c.x - p[0]) + nz * (c.z - p[1]) < 0) { nx = -nx; nz = -nz; }
      const P = [p[0] + nx * D, p[1] + nz * D]; if (!o.length || Math.hypot(P[0] - o.at(-1)[0], P[1] - o.at(-1)[1]) > 0.03) o.push(P);
    });
    return o.length >= 2 ? o : null;
  }
  /** Tram : le chemin dans le quartier de la case c, de sa voisine a à sa voisine b par ses rues (Vehicles.rueVers ; le centre au bout de ligne). */
  parRue(c, a, b) {
    const tour = this.e.modeles?.parRue(c, a, b); if (tour) return tour; // (src/modeles)
    const V = this.e.vehicles, A = a && V?.rueVers(c, a), B = b && V?.rueVers(c, b);
    return A || B ? [...(A ? [...A].reverse() : [[c.x, c.z]]), ...(B || [[c.x, c.z]])] : null;
  }
  dessiner(line) {
    const { cells } = line, pts = [], Y = this.tram ? 0.028 : 0.03, k = this.tram ? 0.45 : 1; // (tram : au-dessus des rues des quartiers)
    const pousse = (x, y, z, f = 0) => { const v = pts.at(-1); if (!v || Math.hypot(v.x - x, v.z - z) > 0.03) pts.push(Object.assign(new THREE.Vector3(x, y, z), { f })); }; // (f, de 0 à 1 : la voie du tram se dédouble au milieu d'une avenue)
    const deux = this.tram && this.e.roads?.style === 'avenues', RUE2 = 0.7; // (style 'avenues' : deux voies partout, serrées dans les rues des quartiers, sauf au quai d'une station)
    cells.forEach((c, i) => {
      const gare = deux && c.building && this.e.modeles?.station?.(c.building), v = cells[i - 1], w = cells[i + 1], P = this.longeRoute(c, v, w) || (this.tram && !c.road && this.parRue(c, v, w));
      if (P) { // (ses deux bouts sont sur les côtés : à la hauteur de la plus haute des deux cases)
        P.forEach((p, k) => { if (p.length > 2) return pousse(p[0], p[2] + (this.tram ? mixer(Y, YTRAM, p[4]) : Y), p[1], this.tram ? mixer(RUE2, 1, p[4]) : 0); const nb = k === 0 ? v : k === P.length - 1 ? w : null; pousse(p[0], (nb ? Math.max(nb.h, c.h) : c.h) + Y, p[1], deux && !(gare && Math.hypot(p[0] - c.x, p[1] - c.z) < 0.66) ? RUE2 : 0); });
        return;
      }
      if (v && Math.abs(v.h - c.h) > 1e-3 && !this.longeRoute(v, cells[i - 2], c)) pousse((v.x + c.x) / 2, Math.max(v.h, c.h) + Y, (v.z + c.z) / 2);
      pousse(c.x, c.h + Y, c.z);
    });
    // un train ne prend pas de virage serré (la route en fait aux carrefours) : là où la voie tourne de plus de 50° sur la longueur d'un wagon (de part et d'autre),
    // elle coupe au plus court (passage à niveau), sur un même palier
    const fin = []; pts.forEach((p, k) => { if (k) { const a = pts[k - 1], n = Math.ceil(a.distanceTo(p) / 0.04); for (let t = 1; t < n; t++) fin.push(Object.assign(a.clone().lerp(p, t / n), { f: mixer(a.f, p.f, t / n) })); } fin.push(p); });
    if (fin.some(p => p.f)) { let d = 0; for (const l of [fin, [...fin].reverse()]) { d = 0; l.forEach((p, i) => { if (i) d += p.distanceTo(l[i - 1]); p.f = Math.min(p.f, d / 0.2); }); } } // (au bout de la ligne, une seule voie : la rame y change de sens)
    const plat = (i, j) => { for (let k = i; k < j; k++) if (Math.abs(fin[k].y - fin[k + 1].y) > 1e-3) return false; return true; };
    for (let fini = this.tram; !fini;) { // (le tram tourne dans les rues)
      fini = true;
      for (let k = 1; k < fin.length - 1; k++) {
        const i = Math.max(0, k - 6), j = Math.min(fin.length - 1, k + 6), a = fin[i], p = fin[k], b = fin[j];
        const ux = p.x - a.x, uz = p.z - a.z, vx = b.x - p.x, vz = b.z - p.z, cos = (ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1);
        if (cos < Math.cos(50 * Math.PI / 180) && plat(i, j)) { fin.splice(k, 1); fini = false; break; }
      }
    }
    pts.length = 0; pts.push(...fin);
    // le même tracé que la dernière fois : la voie reste, seuls les poteaux sont à revoir (une route a pu changer à côté)
    const cle = this.e.roads?.style + pts.map(p => `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)},${(p.f || 0).toFixed(3)}`).join(' ');
    if (line.cle === cle) { if (line.electrique) this.cabler(line); return; }
    line.cle = cle; if (line.mesh) { this.group.remove(line.mesh); line.mesh.geometry.dispose(); }
    const curve = line.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const L = curve.getLength(), n = Math.ceil(L / 0.025), F = line.ecart = pts.some(p => p.f) ? (u) => { const x = curve.getUtoTmapping(u) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)); return mixer(pts[i].f, pts[i + 1].f, x - i) * TRAM; } : null; // (l'écart de chacune des deux voies à l'axe)
    const mb = new MeshBuilder();
    const ballast = new THREE.Color(0x9a8f84), talus = new THREE.Color(0x7e746a), sleeper = new THREE.Color(0x6a4a36), rail = new THREE.Color(0xd8dce4);
    const UP = [0, 1, 0], B = 0.055 * k;
    const sol = (p) => { let best = Infinity, h = 0; for (const c of cells) { const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < best) { best = d; h = c.h; } } return h; }; // (le sol sous la voie : la case de la ligne la plus proche)
    const porte = this.e.roads?.style === 'avenues' && this.tram; // (le talus est celui de l'avenue)
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = curve.getPointAt(u), tg = curve.getTangentAt(u);
      const side = new THREE.Vector3(-tg.z, 0, tg.x).normalize(), f = F ? F(u) : 0, haut = f > 0 || porte ? 0 : Math.max(0, p.y - Y - sol(p));
      if (prev) {
        const strip = (w0, w1, dy, col) => mb.quad(
          [prev.p.x + prev.s.x * w0, prev.p.y + dy, prev.p.z + prev.s.z * w0], [p.x + side.x * w0, p.y + dy, p.z + side.z * w0],
          [p.x + side.x * w1, p.y + dy, p.z + side.z * w1], [prev.p.x + prev.s.x * w1, prev.p.y + dy, prev.p.z + prev.s.z * w1], col, col, col, col, UP);
        if (f < 0.002) strip(-B, B, -0.005 * k, ballast);
        for (const s of f || prev.f ? [-1, 1] : [0]) for (const q of [-1, 1]) { const a = q * 0.026 * k, b = q * 0.034 * k, lo = Math.min(a, b), hi = Math.max(a, b); mb.quad(...[[prev, lo], [{ p, s: side, f }, lo], [{ p, s: side, f }, hi], [prev, hi]].map(([o, w]) => [o.p.x + o.s.x * (w + s * o.f), o.p.y + 0.018 * k, o.p.z + o.s.z * (w + s * o.f)]), rail, rail, rail, rail, UP); }
        if (haut > 0.004 || prev.haut > 0.004) for (const k of [-1, 1]) { // talus : le flanc du ballast descend jusqu'au sol, en s'évasant
          const A = (q, s, h, w) => [q.x + s.x * k * w, q.y - 0.005 - h, q.z + s.z * k * w];
          const quad = [A(prev.p, prev.s, 0, B), A(p, side, 0, B), A(p, side, haut, B + haut * 0.35), A(prev.p, prev.s, prev.haut, B + prev.haut * 0.35)];
          mb.quad(...quad, talus, talus, talus, talus, [side.x * k, 0.5, side.z * k]);
        }
      }
      if (i % 2 === 0 && f < 0.002) {
        const f = new THREE.Vector3().copy(tg).multiplyScalar(0.005);
        const a = p.clone().addScaledVector(side, -0.045 * k), b = p.clone().addScaledVector(side, 0.045 * k), y = 0.008 * k;
        mb.quad([a.x - f.x, a.y + y, a.z - f.z], [b.x - f.x, b.y + y, b.z - f.z], [b.x + f.x, b.y + y, b.z + f.z], [a.x + f.x, a.y + y, a.z + f.z], sleeper, sleeper, sleeper, sleeper, UP);
      }
      prev = { p, s: side, haut, f };
    }
    const m = line.mesh = new THREE.Mesh(compacter(mb.build()), this.mat); m.receiveShadow = true;
    this.group.add(m);
    if (line.electrique) this.cabler(line);
  }
  niveauxGares(line) { return line.cells.map(c => c.building?.variant ?? '').join(); }
  decabler(line) { if (!line.fils) return; this.group.remove(line.fils); for (const o of line.fils.children) o.geometry.dispose(); line.fils = null; }
  /** La caténaire d'une ligne où roule une rame à pantographe (Vehicles.addTrain) : le fil de contact, juste au-dessus du pantographe, le câble porteur,
   *  ses pendules et les poteaux : à côté de la voie du train, entre les deux voies du tram ; jamais sur une chaussée, un passage à niveau ni un bâtiment. */
  cabler(line) { line.electrique = line.sale = true; if (!line.fils && line.ancien) { line.fils = line.ancien; line.ancien = null; this.group.add(line.fils); } } // (faite par cablerVues ; l'ancienne reste en attendant)
  /** Fait les caténaires à refaire près de la caméra, ~4 ms par image (on ne les voit que de près, et l'archipel en a des centaines) ; tout : toutes, tout de suite. */
  cablerVues(tout = !this.e.rig) {
    if (this.vieilles.size) this.oublier();
    const R = this.e.rig, t0 = performance.now(); if (!tout && R.dist > 16) return;
    for (const l of this.lines) if (l.sale && (tout || l.cells.some(c => Math.hypot(c.x - R.target.x, c.z - R.target.z) < 25))) { this.poserFils(l); if (!tout && performance.now() - t0 > 4) return; }
  }
  poserFils(line) {
    this.decabler(line); line.sale = false; line.gares = this.niveauxGares(line);
    const { curve, ecart: F } = line, L = curve.getLength(), k = this.tram ? 0.5 : 1, R = this.e.roads, geo = new Geo();
    const lieu = (d) => { const u = clamp(d / L, 0, 1), p = curve.getPointAt(u), t = curve.getTangentAt(u), l = Math.hypot(t.x, t.z) || 1; return { d, p, nx: -t.z / l, nz: t.x / l, f: F ? F(u) : 0 }; };
    const surRoute = (c, x, z) => { // (le tram roule au milieu de son avenue : elle ne compte pas)
      const T = c.road && R?.traces.get(c); if (!T) return false; if (T.niveaux?.some(N => Math.hypot(N.x - x, N.z - z) < N.d + 0.02)) return true;
      return T.pieces.some((P, i) => { if (this.tram && T.tronçons?.[i]?.tram) return false; const D = (T.demis?.[i] ?? demiLargeurRoute() + BORDURE_ROUTE) + 0.012; return P.some((q, j) => { const a = P[Math.max(0, j - 1)], dx = q[0] - a[0], dz = q[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < D; }); });
    };
    const autres = this.lines.flatMap(l => (l !== line && l.fils ? l.poteaux : [])); // (deux lignes sur la même avenue partagent leurs poteaux)
    const poteau = (o) => { // sa place à la hauteur de la voie, ou null
      if (autres.some(q => Math.hypot(q.p.x - o.p.x, q.p.z - o.p.z) < 0.3)) return null;
      if (this.tram) { const c = this.e.grid.at(o.p.x, o.p.z); return o.f < TRAM * 0.65 || !c || surRoute(c, o.p.x, o.p.z) ? null : { ...o, x: o.p.x, z: o.p.z, sol: o.p.y }; }
      const g = this.e.grid.at(o.p.x, o.p.z), it = g?.building; if (it) { // une gare : le poteau entre la voie du milieu et sa voisine, hors de la verrière et de la rue en anneau
        if (!this.e.modeles?.gare?.(it)) return null; const co = Math.cos(it.rot || 0), si = Math.sin(it.rot || 0), dx = o.p.x - g.x, dz = o.p.z - g.z, X = Math.abs(dx * co - dz * si), s = o.nx * si + o.nz * co > 0 ? 0.05 : -0.05;
        return Math.abs(dx * si + dz * co) > 0.01 || (X > 0.54 && X < 0.7) || X < [0, 0.34, 0.54][it.variant] ? null : { ...o, x: o.p.x + o.nx * s, z: o.p.z + o.nz * s, sol: g.h };
      }
      for (const s of [1, -1]) { const x = o.p.x + o.nx * s * 0.085, z = o.p.z + o.nz * s * 0.085, c = this.e.grid.at(x, z); if (c && !c.building && c.h < o.p.y + 0.01 && !surRoute(c, x, z)) return { ...o, x, z, sol: Math.min(c.h, o.p.y) }; }
      return null;
    };
    const { P, v } = catenaire(geo, { L, lieu, poteau, k, deux: !!F, centre: this.tram });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    line.poteaux = P; line.fils = new THREE.Group(); line.fils.name = 'catenaire'; line.fils.add(new THREE.LineSegments(g, FILS));
    if (!geo.empty) { const m = new THREE.Mesh(compacter(geo.build()), this.mat); m.castShadow = m.receiveShadow = true; line.fils.add(m); }
    this.group.add(line.fils);
  }
}

// ─────────────────────────────────────────────────────────────
//  Lignes à haute tension : pylônes instanciés + câbles en chaînette
// ─────────────────────────────────────────────────────────────
export class PowerLines {
  constructor(engine, bodyMat) {
    this.e = engine;
    this.bodyMat = bodyMat;
    this.group = new THREE.Group(); this.group.name = 'power';
    engine.scene.add(this.group);
    this.pylonGeo = MODELS.pylone().body.build();
    this.woodGeo = this.pylonGeo.clone();                                   // pylônes en bois (lignes rurales)
    const ca = this.woodGeo.attributes.color, wc = new THREE.Color();
    for (let i = 0; i < ca.count; i += 3) { wc.setHex([0x7a5234, 0x6a462c, 0x86603c][(i / 3) % 3]); for (let k = 0; k < 3; k++) ca.setXYZ(i + k, wc.r, wc.g, wc.b); }
    this.lineCount = 0;
    this.cableMat = new THREE.LineBasicMaterial({ color: 0x2a2630 });
    this.pylons = [];
    this.segments = [];
  }
  clear() { for (const o of [...this.group.children]) { this.group.remove(o); o.geometry?.dispose(); } this.pylons = []; this.segments = []; this.cables = []; this.pulses = null; this.lineCount = 0; }
  add(cells) {
    const wood = this.lineCount++ % 2 === 1;
    // Un pylône toutes les deux cases, jamais sur une route, une voie ferrée ni un bâtiment traversé : il se pose alors sur la case libre voisine la plus
    // proche du tracé, et la ligne enjambe la route. Une case libre qui porte un pylône est gardée (reserve) : rien ne s'y bâtira.
    const libre = c => c && c.h >= 0 && !c.road && !c.rail && !c.building && !c.lava;
    const pts = [];
    cells.forEach((c, i) => {
      if (i % 2 !== 0 && i !== cells.length - 1) return;
      const bout = i === 0 || i === cells.length - 1; // (aux bouts, la ligne dessert un bâtiment : le pylône reste au bord de sa parcelle)
      if (c.road || c.rail || (c.building && !bout)) {
        const a = cells[Math.max(i - 1, 0)], b = cells[Math.min(i + 1, cells.length - 1)];
        c = c.n.filter(v => libre(v) && Math.abs(v.h - c.h) < 0.6).sort((u, v) => Math.hypot(u.x - a.x, u.z - a.z) + Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - a.x, v.z - a.z) - Math.hypot(v.x - b.x, v.z - b.z))[0];
      }
      if (!c || pts.includes(c)) return; // (aucune case libre autour : pas de pylône ici, la portée s'allonge)
      if (libre(c)) { c.reserve = true; this.e.vegetation?.clearCell(c); }
      pts.push(c);
    });
    if (pts.length < 2) return;
    const tops = [];
    pts.forEach((c, i) => {
      const nx = pts[Math.min(i + 1, pts.length - 1)], pv = pts[Math.max(i - 1, 0)];
      const ang = Math.atan2(nx.z - pv.z, nx.x - pv.x);
      const off = c.building ? 0.42 : 0; // au centre de sa case gardée ; au bord de la parcelle quand il dessert un bâtiment
      const x = c.x + Math.cos(ang + Math.PI / 2) * off, z = c.z + Math.sin(ang + Math.PI / 2) * off;
      this.pylons.push({ x, y: c.h, z, ry: -ang - Math.PI / 2 /* consoles (axe x du modèle) en travers de la ligne, là où pendent les câbles */, wood, bout: i === 0 || i === pts.length - 1 });
      const s = new THREE.Vector3(Math.cos(ang + Math.PI / 2), 0, Math.sin(ang + Math.PI / 2));
      tops.push([new THREE.Vector3(x, c.h + 0.93, z).addScaledVector(s, 0.23), new THREE.Vector3(x, c.h + 0.93, z).addScaledVector(s, -0.23)]);
    });
    for (let i = 0; i < tops.length - 1; i++) for (let k = 0; k < 2; k++) this.segments.push([tops[i][k], tops[i + 1][k]]);
    // Câbles complets (pour les impulsions d'énergie qui circulent de la centrale vers la ville)
    for (let k = 0; k < 2; k++) {
      const pts = [];
      for (let i = 0; i < tops.length - 1; i++) {
        const a = tops[i][k], b = tops[i + 1][k], sag = a.distanceTo(b) * 0.06;
        for (let j = 0; j < 10; j++) { const t = j / 10; const p = a.clone().lerp(b, t); p.y -= Math.sin(Math.PI * t) * sag; pts.push(p); }
      }
      if (tops.length) pts.push(tops[tops.length - 1][k].clone());
      if (pts.length > 2) {
        const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
        (this.cables ||= []).push({ pts, cum, L: cum[cum.length - 1] });
      }
    }
  }
  rebuild() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.geometry?.dispose?.(); }
    if (!this.pylons.length) return;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const wood of [false, true]) {
      const list = this.pylons.filter(p => !!p.wood === wood); if (!list.length) continue;
      const im = new THREE.InstancedMesh(wood ? this.woodGeo : this.pylonGeo, this.bodyMat, list.length);
      list.forEach((p, i) => { q.setFromAxisAngle(UPV, p.ry); m4.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); });
      im.castShadow = true; im.frustumCulled = false;
      this.group.add(im);
    }
    const verts = [];
    for (const [a, b] of this.segments) {
      const N = 10, sag = a.distanceTo(b) * 0.06;
      for (let k = 0; k < N; k++) {
        const t0 = k / N, t1 = (k + 1) / N;
        const p0 = a.clone().lerp(b, t0); p0.y -= Math.sin(Math.PI * t0) * sag;
        const p1 = a.clone().lerp(b, t1); p1.y -= Math.sin(Math.PI * t1) * sag;
        verts.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    this.group.add(new THREE.LineSegments(g, this.cableMat));
  }
  _makePulses() {
    const n = this.cables.reduce((a, c) => a + Math.max(2, Math.round(c.L / 3)), 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 }, uColor: { value: new THREE.Color(2.6, 1.7, 0.6) } },
      vertexShader: 'uniform float uScale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.14 * uScale / -mv.z, 2.0, 16.0); }',
      fragmentShader: 'uniform vec3 uColor; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); if (a < 0.02) discard; gl_FragColor = vec4(uColor * a, a); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 6;
    this.group.add(pts);
    this.pulses = { pts, n, list: [] };
    for (const c of this.cables) { const k = Math.max(2, Math.round(c.L / 3)); for (let i = 0; i < k; i++) this.pulses.list.push({ c, off: i / k }); }
  }

  update(dt, t) {
    // Impulsions d'énergie le long des câbles
    if (this.cables?.length) {
      if (!this.pulses || !this.pulses.pts.parent) this._makePulses();
      const arr = this.pulses.pts.geometry.attributes.position.array;
      this.pulses.list.forEach((pl, i) => {
        const c = pl.c, s = ((t * 1.6 / c.L + pl.off) % 1) * c.L;
        let j = 1; while (j < c.cum.length - 1 && c.cum[j] < s) j++;
        const a = c.pts[j - 1], b = c.pts[j], k = (s - c.cum[j - 1]) / ((c.cum[j] - c.cum[j - 1]) || 1);
        arr[i * 3] = a.x + (b.x - a.x) * k; arr[i * 3 + 1] = a.y + (b.y - a.y) * k; arr[i * 3 + 2] = a.z + (b.z - a.z) * k;
      });
      this.pulses.pts.geometry.attributes.position.needsUpdate = true;
      this.pulses.pts.material.uniforms.uScale.value = this.e.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(this.e.camera.fov / 2)));
    }
    const n = U.uNight.value;
    this.cableMat.color.setRGB(0.16 + n * 1.6, 0.15 + n * 0.55, 0.19 + n * 0.3);
  }
}

/** Pont suspendu rouge entre deux cellules de terre séparées par l'eau. */
export function makeBridge(a, b, mat) {
  const g = new Geo();
  const len = Math.hypot(b.x - a.x, b.z - a.z), y = Math.max(a.h, b.h) + 0.12;
  const red = 0xc8463a, w = demiLargeurRoute(), D = w + 0.02, T = D + 0.014; // chaussée de la largeur d'une route, trottoirs de part et d'autre ; T : plan des câbles et des pylônes
  g.box(len + 0.4, 0.04, 2 * D, red, { y: 0.01 });                                   // tablier
  g.box(len + 0.4, 0.002, 2 * w, STYLE.plots === 'herbe' ? 0x807b76 : PAL.asph, { y: 0.05 }); // chaussée
  g.box(len + 0.4, 0.003, 0.005, 0xf0ece4, { y: 0.051 });                           // ligne centrale
  for (const tz of [-D + 0.004, D - 0.004]) g.box(len + 0.4, 0.024, 0.008, 0xd95a48, { y: 0.05, z: tz }); // parapets
  for (const tx of [-len / 4, len / 4]) {
    for (const tz of [-T, T]) g.box(0.045, 0.9, 0.022, red, { x: tx, y: -0.4, z: tz });
    g.box(0.045, 0.04, 2 * T + 0.022, red, { x: tx, y: 0.45 });
  }
  // Câbles porteurs (petits segments)
  const P = [[-len / 2 - 0.2, 0.05], [-len / 4, 0.5], [0, 0.12], [len / 4, 0.5], [len / 2 + 0.2, 0.05]];
  for (const tz of [-T, T]) {
    for (let i = 0; i < P.length - 1; i++) {
      const [x0, y0] = P[i], [x1, y1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
      g.box(L, 0.009, 0.009, red, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 0.0045, z: tz, rz: Math.atan2(y1 - y0, x1 - x0) });
    }
  }
  // Suspentes verticales (accrochées au bord du tablier) + garde-corps
  const cableY = (x) => { for (let i = 0; i < P.length - 1; i++) if (x >= P[i][0] && x <= P[i + 1][0]) { const t = (x - P[i][0]) / (P[i + 1][0] - P[i][0]); return P[i][1] + (P[i + 1][1] - P[i][1]) * t; } return 0.05; };
  for (const tz of [-T, T]) for (let x = -len / 2; x <= len / 2; x += 0.16) {
    const cy = cableY(x); if (cy > 0.1) g.box(0.004, cy - 0.05, 0.004, red, { x, y: 0.05, z: tz });
    g.box(0.006, 0.04, 0.006, 0xe8e2d6, { x, y: 0.05, z: Math.sign(tz) * (D - 0.004) });
  }
  for (const tz of [-D + 0.004, D - 0.004]) g.box(len + 0.4, 0.005, 0.005, 0xe8e2d6, { y: 0.09, z: tz });
  const mesh = new THREE.Mesh(g.build(), mat);
  mesh.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
  mesh.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ─────────────────────────────────────────────────────────────
//  Bâtiments (catalogue + couche instanciée), routes, rails, lignes électriques, ponts.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { MODELS, Geo, vehicleGeo, PAL, STYLE } from './models.js';
import { MeshBuilder } from './Terrain.js';
import { makeRng, clamp } from './noise.js';
import { surfaceMaterial, U } from './shared.js';
import { CORNERS, routeLiee } from './hex.js';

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

/** Un lot : toutes les géométries d'un même matériau en un seul objet (THREE.BatchedMesh), donc un appel de dessin par passe
 *  au lieu d'un par modèle et par pièce animée. Ce qui sort de la vue (ou de la carte d'ombres) n'est pas dessiné. */
class Lot {
  constructor(group, mat, shadow) { this.group = group; this.mat = mat; this.shadow = shadow; this.reset(); }
  reset() {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.dispose(); }
    this.nI = 0; this.maxI = 256; this.nV = 0; this.maxV = 300000;
    const m = this.mesh = new THREE.BatchedMesh(this.maxI, this.maxV, 0, this.mat);
    m.castShadow = this.shadow; m.receiveShadow = true;
    m.frustumCulled = false; // (le tri se fait pièce par pièce : perObjectFrustumCulled)
    this.group.add(m);
  }
  /** Une géométrie du lot, avec l'interface de l'InstancedMesh qu'elle remplace : setMatrixAt(i, m) et count. */
  add(geo) {
    const L = this, n = geo.attributes.position.count, ids = [];
    if (L.nV + n > L.maxV) L.mesh.setGeometrySize(L.maxV = Math.max(L.maxV * 2, L.nV + n), 0);
    L.nV += n;
    const g = L.mesh.addGeometry(geo);
    return {
      instanceMatrix: {},
      get count() { return ids.length; },
      set count(k) {
        while (ids.length < k) { if (L.nI >= L.maxI) L.mesh.setInstanceCount(L.maxI *= 2); L.nI++; ids.push(L.mesh.addInstance(g)); }
        while (ids.length > k) { L.nI--; L.mesh.deleteInstance(ids.pop()); }
      },
      setMatrixAt(i, m4) { if (i >= ids.length) this.count = i + 1; L.mesh.setMatrixAt(ids[i], m4); },
    };
  }
}

const UPV = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Ce qu'un type est : 'quartier' (Quartiers.js : une case de ville entière), 'unite' (armée, agent, défense : pas un bâtiment)
 *  ou 'batiment' (un bâtiment seul). */
export const genre = (type) => (CATALOG[type]?.cat === 'quartiers' ? 'quartier' : CATALOG[type]?.unite ? 'unite' : 'batiment');
/** Les contenus qu'un jeu peut demander au moteur (engine.contenu) : ce qu'il pose et propose. Les unités vont avec tous. */
export const CONTENUS = { quartiers: 'Quartiers seuls', batiments: 'Bâtiments seuls', tous: 'Quartiers et bâtiments' };
export const accepte = (contenu, type) => { const g = genre(type); return g === 'unite' || !CONTENUS[contenu] || contenu === 'tous' || (contenu === 'quartiers') === (g === 'quartier'); };

export class Buildings {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'buildings';
    engine.scene.add(this.group);
    this.items = new Map();       // index de cellule → élément
    this.meshes = {};             // type → [variante] → { body, win, neon, parts, cap }
    this.models = {};             // type → [variante] → modèle
    this.dirty = new Set();
    this.bodyMat = surfaceMaterial({ snow: true, roughness: 0.7, rim: true });
    this.winMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.neonMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    // un lot par matériau : corps et pièces (ombres portées), fenêtres et pièces lumineuses, liserés
    this.lots = { body: new Lot(this.group, this.bodyMat, true), win: new Lot(this.group, this.winMat, false), neon: new Lot(this.group, this.neonMat, false) };
    this.rockets = new Map();
    this.buildModels();
    this.rocketGeo = vehicleGeo('fusee');
    this.rocketGeo.body.scale(1.5, 1.5, 1.5); // fusée imposante, comme sur les captures
  }

  buildModels() {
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
  resetModels() {
    for (const k in this.lots) this.lots[k].reset();
    this.meshes = {};
    this.buildModels();
    for (const t of Object.keys(CATALOG)) this.dirty.add(t);
  }

  model(type, variant = 0) { const arr = this.models[type], v = variant % arr.length; return arr[v] ||= MODELS[type](makeRng(type + v), v); }

  canPlace(cell, type) {
    if (!cell || cell.h < 0 || cell.lava || cell.building || cell.road || cell.rail || cell.reserve) return false; // reserve : un ouvrage d'Anciens.js
    if (!accepte(this.e.contenu, type)) return false; // (un jeu en « quartiers seuls » ne pose pas de bâtiment seul, et l'inverse)
    const def = CATALOG[type];
    if (def.rule === 'coast' && !cell.coast) return false;
    return true;
  }

  /** Orientation : face vers l'eau pour le port, sinon multiple de 60°. */
  autoRot(cell, type, rng = Math.random) {
    if (type === 'fusee') return -Math.PI / 2; // tour de lancement derrière la fusée (vue par défaut)
    if (CATALOG[type].rule === 'coast') {
      const i = cell.n.findIndex(n => n && n.h < 0 && n.biome !== 'marsh');
      if (i >= 0) return Math.PI / 2 - i * Math.PI / 3 - (CATALOG[type].quai || 0); // quai : l'angle du côté de l'eau dans le modèle (0 : +z)
    }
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

  baseMatrix(it, out = new THREE.Matrix4(), grow = 1) {
    _q.setFromAxisAngle(UPV, it.rot);
    const sink = STYLE.plots === 'herbe' && this.model(it.type, it.variant).usesPlot ? 0.035 : 0; // pas de socle : on pose au sol
    return out.compose(_p.set(it.cell.x, it.cell.h - sink, it.cell.z), _q, _s.set(1, grow, 1));
  }

  _ensure(type, variant, need) {
    const arr = (this.meshes[type] ||= []);
    let m = arr[variant];
    if (m) return m;
    const mod = this.model(type, variant), L = this.lots;
    const mk = (geo, lot) => (geo ? lot.add(geo) : null);
    if (!mod._geo) mod._geo = { body: mod.body.build(), win: mod.win.empty ? null : mod.win.build(), neon: mod.neon.empty ? null : mod.neon.build() };
    m = arr[variant] = {
      mod,
      body: mk(mod._geo.body, L.body),
      win: mk(mod._geo.win, L.win),
      neon: mk(mod._geo.neon, L.neon),
      parts: mod.parts.map(p => ({ def: p, inst: mk(p.geo, p.glow ? L.win : L.body) })), // glow : une pièce lumineuse (faisceau de phare)
    };
    return m;
  }

  rebuild(type) {
    const byVar = {};
    for (const it of this.items.values()) if (it.type === type) (byVar[it.variant] ||= []).push(it);
    const nVar = this.models[type].length;
    const m4 = new THREE.Matrix4();
    for (let v = 0; v < nVar; v++) {
      const list = byVar[v] || [];
      if (!list.length && !this.meshes[type]?.[v]) continue;
      const m = this._ensure(type, v, list.length);
      list.forEach((it, i) => {
        const age = this.e.time - it.born;
        const g = age < 0.7 ? easeBack(clamp(age / 0.7, 0, 1)) : 1;
        this.baseMatrix(it, m4, Math.max(0.01, g));
        m.body.setMatrixAt(i, m4); m.win?.setMatrixAt(i, m4); m.neon?.setMatrixAt(i, m4);
      });
      for (const o of [m.body, m.win, m.neon]) if (o) { o.count = list.length; o.instanceMatrix.needsUpdate = true; }
      for (const p of m.parts) p.inst.count = list.length;
      m.list = list;
    }
  }

  // ── Fusées : décollage au toucher
  _addRocket(it) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.rocketGeo.body, this.bodyMat); body.castShadow = true;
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
    this.neonMat.color.setScalar(1 + night * 1.6);
    // Animation de construction ; fin d'un chantier (it.fin, it.apres : QuartiersVie.batir)
    for (const it of this.items.values()) {
      if (it.fin && t >= it.fin) { it.variant = it.apres; it.fin = 0; it.born = t; this.e.emit('buildings', { changed: it }); }
      if (t - it.born < 0.75) this.dirty.add(it.type);
    }
    for (const type of this.dirty) this.rebuild(type);
    this.dirty.clear();

    const wind = this.e.weather?.s.wind ?? 0.4, ws = this.e.weather?.s;
    const pluie = ws ? Math.min(1, Math.max(ws.rain, ws.snow * 0.6, ws.hail, ws.storm)) * 1.1 : 0; // part des passants qui ouvrent leur parapluie (pluie, neige, grêle, orage)
    const h = this.e.ambiance?.hour ?? 12, pointe = (h > 7 && h < 9.5) || (h > 16.5 && h < 19.5);
    this.affluence = h < 5.5 || h > 23 ? 0.1 : pointe ? 1 : h > 21 ? 0.35 : 0.6; // part des passants et des voitures des quartiers dehors : foule aux heures de pointe, rues presque vides la nuit
    const m4 = new THREE.Matrix4(), pm = new THREE.Matrix4(), rm = new THREE.Matrix4(), v3 = new THREE.Vector3();
    const P = this.e.particles;
    for (const type in this.meshes) for (const m of this.meshes[type]) {
      if (!m || !m.list) continue;
      // Pièces animées
      for (const p of m.parts) {
        const d = p.def;
        const sp = d.speed === 'wind' ? 2 + wind * 14 : d.speed === 'windfast' ? 0.6 + wind * 6 : d.speed;
        m.list.forEach((it, i) => {
          if (d.parapluie != null && (d.parapluie + it.phase * 0.16) % 1 >= pluie) { p.inst.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; } // parapluie fermé (le seuil varie d'une case à l'autre)
          if (d.foule != null && (d.foule + it.phase * 0.13) % 1 >= this.affluence) { p.inst.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
          this.baseMatrix(it, m4);
          if (d.envol && it.envol) { // une fusée qui décolle : allumage, puis elle monte de plus en plus vite et disparaît
            const k = t - it.envol;
            if (k > 16) it.envol = 0;
            m4.multiply(pm.makeTranslation(0, k > 2.5 ? (k - 2.5) ** 2 * 0.3 : 0, 0));
            if (P && k < 9) { v3.set(0, 0.06, 0.15).applyMatrix4(m4); P.emit('fire', v3.x, v3.y, v3.z); if (Math.random() < 0.5) P.emit('steam_q', v3.x + (Math.random() - 0.5) * 0.2, v3.y, v3.z + (Math.random() - 0.5) * 0.2); }
          }
          if (d.move) { p.inst.setMatrixAt(i, m4.multiply(d.move(t + it.phase, rm, wind))); return; } // mouvement propre à la pièce
          pm.makeTranslation(d.pivot[0], d.pivot[1], d.pivot[2]);
          const a = t * sp + it.phase;
          if (d.axis === 'z') rm.makeRotationZ(a); else if (d.axis === 'x') rm.makeRotationX(a); else rm.makeRotationY(a);
          m4.multiply(pm).multiply(rm);
          p.inst.setMatrixAt(i, m4);
        });
        p.inst.instanceMatrix.needsUpdate = true;
      }
      // Fumées et vapeurs
      if (P && m.mod.emitters.length) {
        m.list.forEach(it => {
          this.baseMatrix(it, m4);
          for (const em of m.mod.emitters) {
            it.acc += dt * em.rate;
            while (it.acc >= 1) { it.acc -= 1; v3.set(em.x, em.y, em.z).applyMatrix4(m4); P.emit(em.type, v3.x, v3.y, v3.z); }
          }
        });
      }
    }
    // Fusées
    for (const [it, r] of this.rockets) {
      const base = this.baseMatrix(it, m4);
      r.t += dt;
      if (r.state === 'ignite') { if (P) for (let k = 0; k < 3; k++) { v3.set(-0.0, 0.1, 0).applyMatrix4(base); P.emit('fire', v3.x, v3.y + 0.1, v3.z); P.emit('steam', v3.x + (Math.random() - 0.5), v3.y, v3.z + (Math.random() - 0.5)); } if (r.t > 2) { r.state = 'fly'; r.t = 0; r.v = 0.2; } }
      else if (r.state === 'fly') { r.v += dt * (1.2 + r.v * 0.8); r.y += r.v * dt; if (P) { v3.set(0, r.y, 0).applyMatrix4(base); P.emit('fire', v3.x, v3.y, v3.z); P.emit('fire', v3.x, v3.y - 0.1, v3.z); if (Math.random() < 0.8) P.emit('smoke', v3.x, v3.y - 0.2, v3.z); } if (r.y > 80) { r.state = 'gone'; r.t = 0; r.g.visible = false; } }
      else if (r.state === 'gone' && r.t > 15) { r.state = 'pad'; r.y = 0; r.v = 0; r.g.visible = true; }
      r.g.matrixAutoUpdate = false;
      r.g.matrix.copy(base).multiply(pm.makeTranslation(0, 0.115 + r.y, 0.05));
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

function stopTexture() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#f4efe6'; g.font = 'bold 46px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('STOP', 64, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Les voitures peuvent-elles aller de a à b ? Par la route, ou à travers un quartier dont les rues sortent par chaque bord (CATALOG.traverse). */
const traverse = (c) => !!c?.building && !!CATALOG[c.building.type]?.traverse && c.building.variant <= 2;
export const voie = (a, b) => routeLiee(a, b) || (!!b && (a.road || traverse(a)) && (b.road || traverse(b)) && (traverse(a) || traverse(b)) && Math.abs(a.h - b.h) < 0.05);
/** La case voisine nb porte-t-elle un quartier (Quartiers.js) de plain-pied avec c ? */
export const quartierVoisin = (c, nb) => !!nb?.building && CATALOG[nb.building.type]?.cat === 'quartiers' && Math.abs(nb.h - c.h) < 0.05;

export class Roads {
  constructor(engine, neonMat, winMat) {
    this.e = engine;
    this.mat = surfaceMaterial({ snow: true, roughness: 0.95 });
    this.neonMat = neonMat; this.winMat = winMat || neonMat;
    this.group = new THREE.Group(); this.group.name = 'roads';
    engine.scene.add(this.group);
    this.lamps = [];
    const pole = new Geo();
    pole.box(0.016, 0.34, 0.016, 0x4a4654); pole.box(0.012, 0.012, 0.11, 0x4a4654, { y: 0.33, z: 0.05 });
    this.poleGeo = pole.build();
    this.headGeo = new Geo().box(0.045, 0.02, 0.06, 0xffe0a8, { y: 0.315, z: 0.1 }).build();
    this.stopMat = new THREE.MeshBasicMaterial({ map: stopTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.stopGeo = new THREE.PlaneGeometry(0.1, 0.05).rotateX(-Math.PI / 2); // tient dans une voie (de l'axe au liseré : ~11 cm sur l'herbe)
  }

  rebuild() {
    for (const o of [...this.group.children]) { this.group.remove(o); if (o.geometry !== this.poleGeo && o.geometry !== this.headGeo && o.geometry !== this.stopGeo) o.geometry.dispose(); }
    this.lamps = [];
    const grid = this.e.grid; if (!grid) return;
    const body = new MeshBuilder(), neon = new MeshBuilder();
    const grassy = STYLE.plots === 'herbe', dirt = STYLE.roads === 'terre'; // terre : chemin nu, sans marquage ni lampadaire
    const asph = new THREE.Color(dirt ? 0xb39a72 : grassy ? 0x807b76 /* gris chaud : le violet tranchait sur l'herbe */ : PAL.asph), paint = new THREE.Color(grassy ? 0xf2c84a : 0xf4efe6), edge = new THREE.Color(grassy ? 0xd8a070 : 0xffb36b);
    const UP = [0, 1, 0], W = grassy ? 0.135 : 0.17, MID = 0.866; // sur l'herbe : route (ligne jaune) ou chemin de terre, fins
    const stops = [];
    // STOP au sol : dans la voie de droite, entre l'axe (±1,2 cm) et le liseré (à W − 3,5 cm), avec 0,6 cm de marge de chaque côté
    const LARG = W - 0.035 - 0.012 - 0.012, VOIE = 0.012 + 0.006 + LARG / 2;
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
      strip(pl, sStart, pl.L - sEnd, W - 0.035, W - 0.012, y + 0.002, neon, edge);
      strip(pl, sStart, pl.L - sEnd, -W + 0.012, -W + 0.035, y + 0.002, neon, edge);
      for (let s = sStart + 0.08; s < pl.L - sEnd - 0.08; s += 0.22) strip(pl, s, s + 0.09, -0.012, 0.012, y + 0.002, body, paint, 0.09);
    };
    // disque de chaussée (carrefour, bout d'impasse) : rond, un hexagone faisait un nœud anguleux
    const disque = (c, y, r, col = asph) => { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, b = a + Math.PI / 8; body.tri([c.x, y, c.z], [c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r], [c.x + Math.cos(b) * r, y, c.z + Math.sin(b) * r], col, col, col, UP); } };
    const blanc = new THREE.Color(0xf4f1ea), pelouse = new THREE.Color(0x6aa548);
    const ilot = (c, y) => { // rond-point : îlot de pelouse surélevé, bordure blanche
      const r = 0.115, hh = 0.022;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, b = a + Math.PI / 8, A = [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r], B = [c.x + Math.cos(b) * r, c.z + Math.sin(b) * r];
        body.quad([A[0], y, A[1]], [B[0], y, B[1]], [B[0], y + hh, B[1]], [A[0], y + hh, A[1]], blanc, blanc, blanc, blanc, [Math.cos(a + Math.PI / 16), 0, Math.sin(a + Math.PI / 16)]);
      }
      disque(c, y + hh, r, blanc); disque(c, y + hh + 0.001, r - 0.014, pelouse);
    };
    const lamp = (x, z, y, ry) => { if (!dirt) this.lamps.push({ x, y, z, ry }); };

    for (const c of grid.cells) {
      if (!c.road) continue;
      const y = c.h + 0.014;
      const con = [];
      c.n.forEach((nb, i) => { if (routeLiee(c, nb) || quartierVoisin(c, nb)) con.push(i); }); // (une route entre dans le quartier voisin : ses rues sortent au milieu de chaque bord)
      const mid = (i) => { const a = Math.PI / 3 * i; return [c.x + Math.cos(a) * MID, c.z + Math.sin(a) * MID]; };
      if (con.length === 0) {
        disque(c, y, 0.24);
      } else if (con.length === 2) {
        // Virage lissé (courbe de Bézier passant près du centre)
        const A = mid(con[0]), B = mid(con[1]), pts = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12, u = 1 - t;
          pts.push([u * u * A[0] + 2 * u * t * c.x + t * t * B[0], u * u * A[1] + 2 * u * t * c.z + t * t * B[1]]);
        }
        const pl = polyline(pts);
        dressed(pl, y, 0, 0);
        if ((c.q + c.r) % 2 === 0) { const p = pl.at(pl.L / 2); lamp(p.x - p.tz * (W + 0.08), p.z + p.tx * (W + 0.08), y, Math.atan2(p.tz, -p.tx)); }
      } else {
        // Impasse ou carrefour : branches depuis le centre
        const junction = con.length >= 3;
        if (!junction) disque(c, y, W);
        const rond = con.length >= 4 && !dirt; // 4 branches et plus : rond-point, on y cède le passage au lieu de marquer l'arrêt
        if (junction) {
          disque(c, y, 0.24);
          if (rond) ilot(c, y);
        }
        for (const i of con) {
          const M = mid(i), pl = polyline([[c.x, c.z], M]);
          dressed(pl, y, junction ? 0.42 : 0.12, 0);
          if (rond) for (let k = 0; k < 4; k++) strip(pl, 0.3, 0.33, 0.012 + k * 0.03, 0.03 + k * 0.03, y + 0.003, body, paint, 0.03); // cédez le passage (ligne pointillée)
          else if (junction && !dirt) {
            // Ligne d'arrêt + passage piéton
            strip(pl, 0.3, 0.33, 0.0, W - 0.02, y + 0.003, body, paint, 0.03);
            for (let K = Math.floor((W - 0.045) / 0.032), k = -K; k <= K; k++) { const o = k * 0.032; strip(pl, 0.35, 0.41, o - 0.01, o + 0.01, y + 0.003, body, paint, 0.06); } // (les bandes restent entre les liserés : |o| + 1 cm < W − 3,5 cm)
            const p = pl.at(0.47); stops.push({ x: p.x + p.tz * VOIE, y: y + 0.004, z: p.z - p.tx * VOIE, ry: Math.atan2(p.tx, p.tz) }); // voie de droite, lisible en arrivant, avant le premier tiret de l'axe
          }
          if (!junction || (c.i + i) % 2 === 0) { const p = pl.at(0.6); lamp(p.x - p.tz * (W + 0.08), p.z + p.tx * (W + 0.08), y, Math.atan2(p.tz, -p.tx)); }
        }
      }
    }
    if (body.p.length) { const m = new THREE.Mesh(body.build(), this.mat); m.receiveShadow = true; this.group.add(m); }
    if (neon.p.length) this.group.add(new THREE.Mesh(neon.build(), this.neonMat));
    // Lampadaires
    if (this.lamps.length) {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      const pole = new THREE.InstancedMesh(this.poleGeo, this.mat, this.lamps.length), head = new THREE.InstancedMesh(this.headGeo, this.winMat, this.lamps.length);
      this.lamps.forEach((l, i) => { q.setFromAxisAngle(UPV, l.ry); m4.compose(_p.set(l.x, l.y, l.z), q, _s.set(1, 1, 1)); pole.setMatrixAt(i, m4); head.setMatrixAt(i, m4); });
      pole.castShadow = true; pole.frustumCulled = head.frustumCulled = false;
      this.group.add(pole, head);
    }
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
export class Rails {
  constructor(engine) {
    this.e = engine;
    this.mat = surfaceMaterial({ snow: true, roughness: 0.9 });
    this.group = new THREE.Group(); this.group.name = 'rails';
    engine.scene.add(this.group);
    this.lines = [];
  }
  clear() { for (const o of [...this.group.children]) { this.group.remove(o); o.geometry.dispose(); } this.lines = []; }
  add(cells) {
    for (const c of cells) c.rail = true;
    const pts = cells.map(c => new THREE.Vector3(c.x, c.h + 0.03, c.z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    this.lines.push({ cells, curve });
    const L = curve.getLength(), n = Math.ceil(L / 0.06);
    const mb = new MeshBuilder();
    const ballast = new THREE.Color(0x9a8f84), sleeper = new THREE.Color(0x6a4a36), rail = new THREE.Color(0xd8dce4);
    const UP = [0, 1, 0];
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = curve.getPointAt(u), tg = curve.getTangentAt(u);
      const side = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
      if (prev) {
        const strip = (w0, w1, dy, col) => mb.quad(
          [prev.p.x + prev.s.x * w0, prev.p.y + dy, prev.p.z + prev.s.z * w0], [p.x + side.x * w0, p.y + dy, p.z + side.z * w0],
          [p.x + side.x * w1, p.y + dy, p.z + side.z * w1], [prev.p.x + prev.s.x * w1, prev.p.y + dy, prev.p.z + prev.s.z * w1], col, col, col, col, UP);
        strip(-0.17, 0.17, -0.005, ballast);
        strip(0.07, 0.095, 0.03, rail); strip(-0.095, -0.07, 0.03, rail);
      }
      if (i % 2 === 0) {
        const f = new THREE.Vector3().copy(tg).multiplyScalar(0.022);
        const a = p.clone().addScaledVector(side, -0.14), b = p.clone().addScaledVector(side, 0.14);
        mb.quad([a.x - f.x, a.y + 0.012, a.z - f.z], [b.x - f.x, b.y + 0.012, b.z - f.z], [b.x + f.x, b.y + 0.012, b.z + f.z], [a.x + f.x, a.y + 0.012, a.z + f.z], sleeper, sleeper, sleeper, sleeper, UP);
      }
      prev = { p, s: side };
    }
    const m = new THREE.Mesh(mb.build(), this.mat); m.receiveShadow = true;
    this.group.add(m);
    return this.lines[this.lines.length - 1];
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
  const red = 0xc8463a;
  g.box(len + 0.4, 0.05, 0.3, red, { y: 0 });
  g.box(len + 0.4, 0.06, 0.02, 0xd95a48, { y: 0.05, z: 0.14 }); g.box(len + 0.4, 0.06, 0.02, 0xd95a48, { y: 0.05, z: -0.14 });
  for (const tx of [-len / 4, len / 4]) {
    for (const tz of [-0.15, 0.15]) g.box(0.06, 0.9, 0.05, red, { x: tx, y: -0.4, z: tz });
    g.box(0.06, 0.05, 0.36, red, { x: tx, y: 0.45 });
  }
  // Câbles porteurs (petits segments)
  for (const tz of [-0.15, 0.15]) {
    const P = [[-len / 2 - 0.2, 0.05], [-len / 4, 0.5], [0, 0.12], [len / 4, 0.5], [len / 2 + 0.2, 0.05]];
    for (let i = 0; i < P.length - 1; i++) {
      const [x0, y0] = P[i], [x1, y1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
      g.box(L, 0.015, 0.015, red, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 0.0075, z: tz, rz: Math.atan2(y1 - y0, x1 - x0) });
    }
  }
  // Suspentes verticales + garde-corps + lampadaires
  const P = [[-len / 2 - 0.2, 0.05], [-len / 4, 0.5], [0, 0.12], [len / 4, 0.5], [len / 2 + 0.2, 0.05]];
  const cableY = (x) => { for (let i = 0; i < P.length - 1; i++) if (x >= P[i][0] && x <= P[i + 1][0]) { const t = (x - P[i][0]) / (P[i + 1][0] - P[i][0]); return P[i][1] + (P[i + 1][1] - P[i][1]) * t; } return 0.05; };
  for (const tz of [-0.15, 0.15]) for (let x = -len / 2; x <= len / 2; x += 0.16) {
    const cy = cableY(x); if (cy > 0.1) g.box(0.006, cy - 0.06, 0.006, red, { x, y: 0.06, z: tz });
    g.box(0.008, 0.05, 0.008, 0xe8e2d6, { x, y: 0.05, z: tz * 0.93 });
  }
  for (const tz of [-0.14, 0.14]) g.box(len + 0.4, 0.006, 0.006, 0xe8e2d6, { y: 0.1, z: tz });
  g.box(len + 0.4, 0.004, 0.012, 0xf0ece4, { y: 0.051 });                       // ligne centrale
  const mesh = new THREE.Mesh(g.build(), mat);
  mesh.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
  mesh.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

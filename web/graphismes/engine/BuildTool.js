// ─────────────────────────────────────────────────────────────
//  Outil de construction : explorer, construire (avec fantôme), routes, terrain,
//  arbres, bulldozer, annuler. Fonctionne au toucher (tap) et à la souris (survol).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CORNERS } from './hex.js';
import { BIOMES } from './biomes.js';
import { makeRng } from './noise.js';

export const MODES = {
  explore: 'Explorer', build: 'Construire', road: 'Route', raise: 'Monter', lower: 'Creuser', trees: 'Planter', bulldoze: 'Démolir',
};

export class BuildTool {
  constructor(engine) {
    this.e = engine;
    this.mode = 'explore';
    this.type = null;
    this.undoStack = [];
    this.rng = makeRng('build');
    // Contour de la case visée
    const pts = [...CORNERS, CORNERS[0]].map(([x, z]) => new THREE.Vector3(x * 0.93, 0, z * 0.93));
    this.ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: new THREE.Color(2, 2, 2), transparent: true, depthTest: false }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.92, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }));
    this.cursor = new THREE.Group(); this.cursor.add(this.ring, fill); this.cursor.visible = false; this.cursor.renderOrder = 20;
    this.fill = fill;
    engine.scene.add(this.cursor);
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.45, depthWrite: false });
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), this.ghostMat); this.ghost.visible = false;
    engine.scene.add(this.ghost);
    engine.on('hover', (p) => this.hover(engine.pickCell(p.x, p.y)));
    engine.on('tap', (p) => this.act(engine.pickCell(p.x, p.y)));
  }

  setMode(mode, type = null) {
    this.mode = mode; this.type = type;
    this.cursor.visible = false; this.ghost.visible = false;
    if (mode === 'build' && type) {
      const B = this.e.buildings; const m = B.model(type, 0);
      if (!m._geo) B._ensure(type, 0, 0);
      this.ghost.geometry = m._geo.body;
    }
    this.e.emit('mode', { mode, type });
  }

  valid(cell) {
    if (!cell) return false;
    const B = this.e.buildings;
    switch (this.mode) {
      case 'build': return B.canPlace(cell, this.type);
      case 'road': return cell.h >= 0 && !cell.building && !cell.lava && !cell.rail;
      case 'raise': return cell.h < 4.5 && !cell.lava;
      case 'lower': return cell.h > -2 && !cell.lava;
      case 'trees': return cell.h >= 0 && !cell.building && !cell.road && !cell.rail;
      case 'bulldoze': return !!(cell.building || cell.road || this.e.vegetation.items.some(i => i.cell === cell));
      default: return true;
    }
  }

  hover(cell) {
    this.hovered = cell;
    if (!cell || this.mode === 'explore') { this.cursor.visible = false; this.ghost.visible = false; return; }
    const ok = this.valid(cell);
    const y = Math.max(cell.h, 0) + 0.03;
    this.cursor.position.set(cell.x, y, cell.z); this.cursor.visible = true;
    const col = ok ? (this.mode === 'bulldoze' ? new THREE.Color(2.4, 0.9, 0.5) : new THREE.Color(0.8, 2.4, 1.2)) : new THREE.Color(2.4, 0.5, 0.5);
    this.ring.material.color.copy(col); this.fill.material.color.copy(col).multiplyScalar(0.4);
    if (this.mode === 'build') {
      this.ghost.visible = ok;
      this.ghost.position.set(cell.x, cell.h, cell.z);
      this.ghost.rotation.y = this.e.buildings.autoRot(cell, this.type, () => 0);
    }
  }

  act(cell) {
    const e = this.e, B = e.buildings;
    if (!cell) return;
    if (this.mode === 'explore') {
      if (cell.building?.type === 'fusee' && B.launch(cell)) e.emit('toast', 'Décollage dans 2 secondes…');
      e.emit('select', cell);
      return;
    }
    if (!this.valid(cell)) { e.emit('toast', 'Impossible ici'); return; }
    switch (this.mode) {
      case 'build': {
        const it = B.add(cell, this.type, { rng: this.rng });
        if (it) this.undoStack.push({ kind: 'add', cell });
        break;
      }
      case 'road': {
        const veg = e.vegetation.items.filter(i => i.cell === cell);
        cell.road = !cell.road; e.vegetation.clearCell(cell); e.vegetation.rebuild(); e.roads.rebuild();
        this.undoStack.push({ kind: 'road', cell, veg });
        break;
      }
      case 'raise': case 'lower': {
        const prev = { h: cell.h, biome: cell.biome };
        this.reshape(cell, this.mode === 'raise' ? 1 : -1);
        this.undoStack.push({ kind: 'terrain', cell, prev });
        break;
      }
      case 'trees': {
        const before = e.vegetation.items.length;
        const saved = cell.biome;
        if (!['forest', 'jungle', 'tundra', 'snow', 'meadow'].includes(cell.biome)) cell.biome = cell.temp > 0.64 ? 'jungle' : cell.temp < 0.33 ? 'tundra' : 'forest';
        e.vegetation.populateCell(cell, this.rng); cell.biome = saved;
        e.vegetation.rebuild();
        this.undoStack.push({ kind: 'trees', cell, n: e.vegetation.items.length - before });
        break;
      }
      case 'bulldoze': {
        if (cell.building) { const it = B.remove(cell); this.undoStack.push({ kind: 'remove', cell, it }); }
        else if (cell.road) { cell.road = false; e.roads.rebuild(); this.undoStack.push({ kind: 'road', cell, veg: [] }); }
        else { const veg = e.vegetation.items.filter(i => i.cell === cell); e.vegetation.clearCell(cell); e.vegetation.rebuild(); this.undoStack.push({ kind: 'veg', cell, veg }); }
        break;
      }
    }
    if (this.undoStack.length > 60) this.undoStack.shift();
    e.emit('changed');
    this.hover(cell);
  }

  /** Monte/creuse une case d'un cran (les plaines passent en piliers). */
  reshape(cell, dir) {
    const e = this.e;
    let h = cell.h;
    if (dir > 0) h = h < 0 ? 0.14 : h < 0.42 ? h + 0.14 : h + 0.28;
    else h = h <= 0.14 ? (h > 0 ? -0.3 : h - 0.3) : h <= 0.56 ? h - 0.14 : h - 0.28;
    cell.h = Math.round(h * 100) / 100;
    if (cell.h >= 0 && (cell.biome === 'deep' || cell.biome === 'shallow' || cell.biome === 'reef' || cell.biome === 'marsh')) cell.biome = cell.temp > 0.36 ? 'beach' : 'snow';
    if (cell.h < 0 && BIOMES[cell.biome] && !['deep', 'shallow', 'reef'].includes(cell.biome)) cell.biome = 'shallow';
    this.refreshCell(cell);
  }

  refreshCell(cell) {
    const e = this.e;
    for (const c of [cell, ...cell.n.filter(Boolean)]) c.coast = c.h >= 0 && c.n.some(n => n && n.h < 0 && n.biome !== 'marsh');
    if (cell.h < 0) { if (cell.building) e.buildings.remove(cell); cell.road = false; e.vegetation.clearCell(cell); }
    e.terrain.rebuildPillars();
    e.vegetation.rebuild();
    if (cell.building) e.buildings.dirty.add(cell.building.type);
    e.roads.rebuild();
  }

  undo() {
    const u = this.undoStack.pop(), e = this.e;
    if (!u) { e.emit('toast', 'Rien à annuler'); return; }
    if (u.kind === 'add') e.buildings.remove(u.cell);
    else if (u.kind === 'remove') e.buildings.add(u.cell, u.it.type, { variant: u.it.variant, rot: u.it.rot });
    else if (u.kind === 'road') { u.cell.road = !u.cell.road; for (const v of u.veg) e.vegetation.items.push(v); e.vegetation.rebuild(); e.roads.rebuild(); }
    else if (u.kind === 'veg') { for (const v of u.veg) e.vegetation.items.push(v); e.vegetation.rebuild(); }
    else if (u.kind === 'trees') { e.vegetation.items.splice(e.vegetation.items.length - u.n, u.n); e.vegetation.rebuild(); }
    else if (u.kind === 'terrain') { u.cell.h = u.prev.h; u.cell.biome = u.prev.biome; this.refreshCell(u.cell); }
    e.emit('changed');
  }
}

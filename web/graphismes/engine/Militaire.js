// ─────────────────────────────────────────────────────────────
//  Le mode militaire, côté rendu : e.militaire.set(vue) dessine tout ce que la vue du jeu décrit (contrat : bases, ports, unités,
//  missions, combats, dégâts, épaves, défilé, défenses posées) et l'anime seul entre deux appels (comme e.ferries.set) ;
//  e.militaire.portees(oui, cell?) montre les portées des défenses. set(null) ou {} : rien, et plus rien n'est calculé.
//  Tout passe par des InstancedMesh remplis à chaque image (un lot par pièce de modèle) : peu d'appels de rendu, quel que soit l'effectif.
//  Les modèles : ModelesMilitaires.js ; le quartier « base militaire » (3 niveaux) : Quartiers.js.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { UNITES, PLAN_BASE, modeleUnite, modeleDefense, modeleEpave, modeleDrapeau, modeleQuai, modeleCommandement, modeleLaboratoire, modeleBatterie, modeleCratere } from './ModelesMilitaires.js';
import { route } from './Ferries.js';
import { Geo } from './models.js';

const Y0 = 0.022, PI = Math.PI;
/** Selon la qualité : modèles dessinés par unité (n ≤ 6), effets (cadence des tirs et des fumées), projectiles en vol au plus. */
const BUDGETS = { basse: { n: 2, fx: 0.35, proj: 50 }, moyenne: { n: 4, fx: 0.65, proj: 120 }, haute: { n: 6, fx: 1, proj: 220 } };
/** L'échelle des unités sur la carte (lisibles de loin, comme les ferries) ; les navires sont dessinés à la leur. */
const ECHELLE = { infanterie: 1.5, vehicule: 1.4, aviation: 1.3, navire: 1.25 };
const VIT = { aller: 1 / 25, combat: 1 / 30, retour: 1 / 25 }; // l'avancée de t par seconde tant que le jeu n'en a pas donné d'autre
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _r = new THREE.Matrix4(), _b = new THREE.Matrix4(), _t = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'),
  _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Color(), _z = new THREE.Vector3(0, 0, 1);
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const vers = (a, b, k) => a + ((((b - a) % (2 * PI)) + 3 * PI) % (2 * PI) - PI) * k; // l'angle a tourné vers b
const frac = x => x - Math.floor(x);
const R = () => Math.random() - 0.5;

/** Une ligne brisée parcourue à vitesse v(point) : at(s) à l'abscisse s, atT(τ) au temps τ (L : longueur, T : durée). */
class Chemin {
  constructor(pts, v = () => 1) {
    this.p = pts; this.c = [0]; this.t = [0];
    for (let i = 1; i < pts.length; i++) { const d = pts[i].distanceTo(pts[i - 1]); this.c.push(this.c[i - 1] + d); this.t.push(this.t[i - 1] + d / v(pts[i - 1], pts[i])); }
    this.L = this.c[this.c.length - 1]; this.T = this.t[this.t.length - 1];
  }
  _at(tab, x, out) {
    const n = tab.length - 1; x = clamp(x, 0, tab[n]); let a = 0, b = n;
    while (b - a > 1) { const m = (a + b) >> 1; if (tab[m] <= x) a = m; else b = m; }
    return out.lerpVectors(this.p[a], this.p[b], (x - tab[a]) / ((tab[b] - tab[a]) || 1));
  }
  at(s, out) { return this._at(this.c, s, out); }
  atT(t, out) { return this._at(this.t, t, out); }
}
const lisse = (pts, pas = 0.08) => { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); return c.getSpacedPoints(Math.max(8, Math.ceil(c.getLength() / pas))); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Militaire {
  constructor(engine) { this.e = engine; this.actif = false; this.voir = null; this.stats = { lots: 0, instances: 0, projectiles: 0, explosions: 0 }; }

  // ── Montage et nettoyage : rien n'existe tant que la vue est vide ──
  monter() {
    if (this.actif) return; this.actif = true; this.grille = this.e.grid;
    const B = this.e.buildings;
    this.matCorps = B?.bodyMat.userData.plain || B?.bodyMat || (this.matPropre = new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.matVitre = B?.winMat || this.matCorps;
    this.matFeu = new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
    this.group = new THREE.Group(); this.group.name = 'militaire'; this.e.scene.add(this.group);
    this.lots = new Map(); this.ens = new Map(); this.etats = new Map(); this.msEtat = new Map(); this.epavesEtat = new Map(); this.chemins = new Map();
    this.proj = []; this.boums = []; this.unites = []; this.missions = []; this.bases = []; this.ports = []; this.defenses = []; this.combats = []; this.degats = []; this.epaves = [];
    const geo = f => { const g = new Geo(); f(g); return g.build(); };
    this.fx = { // les géométries des effets
      traceur: new THREE.BoxGeometry(1, 1, 1), boule: new THREE.IcosahedronGeometry(1, 1),
      obus: geo(g => g.ball(0.018, 0x2a2a2a)), bombe: geo(g => { g.cyl(0.012, 0.012, 0.05, 6, 0x3a3e2a, { rx: PI / 2, z: -0.025 }); g.cone(0.012, 0.02, 6, 0x3a3e2a, { rx: PI / 2, z: 0.025 }); }),
      missile: geo(g => { g.cyl(0.007, 0.007, 0.06, 6, 0xe8e8e0, { rx: PI / 2, z: -0.03 }); g.cone(0.007, 0.018, 6, 0xd84030, { rx: PI / 2, z: 0.03 }); }),
    };
  }
  /** Retire tout (set(null) y mène) : la scène redevient celle d'une partie sans mode militaire. */
  vider() {
    if (!this.actif) return; this.actif = false;
    this.e.scene.remove(this.group);
    for (const L of this.lots.values()) L.mesh?.dispose();
    for (const en of this.ens.values()) for (const p of en.parts) p.geo.dispose();
    for (const g of Object.values(this.fx)) g.dispose();
    this.matFeu.dispose(); this.matPropre?.dispose(); this.effacerPortees();
    this.lots = this.ens = this.etats = null; this.vue = null; this.stats = { lots: 0, instances: 0, projectiles: 0, explosions: 0 };
  }

  // ── La vue du jeu ──
  /** Prend la vue (contrat du mode militaire) ; rend le nombre d'unités reconnues. Tolère : cellules en objets ou en indices, champs absents,
   *  modèles inconnus (ignorés), unités sans base (cachées), navires sans port (mouillés au large de la base), défenses (ajout au contrat). */
  set(vue) {
    const v = vue || {};
    if (this.actif && this.grille !== this.e.grid) this.vider(); // (une autre carte)
    if (!this.e.grid || !(['bases', 'ports', 'unites', 'missions', 'combats', 'degats', 'epaves', 'defenses'].some(k => v[k]?.length) || v.defile)) { this.vider(); return 0; }
    this.monter(); this.vue = v;
    const G = this.e.grid, cel = c => c == null ? null : typeof c === 'object' ? c : G.cells[c] || null, now = this.e.time;
    this.bases = (v.bases || []).map(b => ({ ...b, c: cel(b.cell), niveau: b.niveau ?? 1, cotes: (b.cotes || []).map(cel).filter(Boolean), M: new THREE.Matrix4(), rot: 0 })).filter(b => b.c);
    for (const b of this.bases) b.batteries = b.cotes.map(c => this.cote(c));
    this.ports = (v.ports || []).map(p => this.quai(p, cel(p.cell))).filter(Boolean);
    const parId = new Map(); this.unites = [];
    for (const u of v.unites || []) { const def = UNITES[u.modele]; if (!def) continue; const x = { ...u, def, type: def.type, couleur: u.couleur ?? 0x3a6ea5, mission: null }; parId.set(u.id, x); this.unites.push(x); }
    // les navires d'une île sans port : mouillés au large de sa base (un quai sans appontement)
    for (const b of this.bases) if (!this.ports.some(p => p.ile === b.ile) && this.unites.some(u => u.ile === b.ile && u.type === 'navire')) { const q = this.quai({ ile: b.ile, couleur: b.couleur, virtuel: true }, this.plage(b.c)); if (q) this.ports.push(q); }
    for (const q of this.ports) q.ronde = this.ronde(q);
    // les missions : l'avancée t interpolée entre deux appels (vitesse mesurée d'un appel à l'autre)
    this.missions = []; const vues = new Set();
    for (const m of v.missions || []) {
      const de = cel(m.de), a = cel(m.vers); if (!de || !a) continue;
      const cle = `${de.i}|${a.i}|${(m.unites || []).join()}`, t = clamp(m.t ?? 0, 0, 1), ph = ['aller', 'combat', 'retour'].includes(m.phase) ? m.phase : 'aller';
      let ms = this.msEtat.get(m.id);
      if (!ms || ms.cle !== cle) ms = { cle, phase: ph, tl: t, cible: t, vit: VIT[ph], tset: now, air: new Map() };
      else if (ms.phase !== ph) Object.assign(ms, { phase: ph, tl: t, cible: t, vit: VIT[ph], tset: now });
      else { const dt = now - ms.tset; if (dt > 0.5 && t > ms.cible) ms.vit = clamp((t - ms.cible) / dt, 0.004, 0.5); if (t < ms.tl - 0.2) ms.tl = t; ms.cible = t; ms.tset = now; }
      this.msEtat.set(m.id, ms); vues.add(m.id);
      const us = (m.unites || []).map(id => parId.get(id)).filter(Boolean), mm = { ...m, de, vers: a, ms, us, pos: [] };
      mm.navires = us.filter(u => u.type === 'navire'); mm.air = us.filter(u => u.type === 'aviation'); mm.sol = us.filter(u => u.type === 'infanterie' || u.type === 'vehicule');
      if (mm.sol.length && !mm.navires.length && this.traverseEau(de, a)) // infanterie et véhicules ne passent la mer qu'embarqués : un transport aux couleurs de la mission
        mm.navires.push({ id: m.id + ':transport', modele: 'transport', def: UNITES.transport, type: 'navire', n: 1, couleur: m.couleur ?? us[0]?.couleur ?? 0x3a6ea5, ameliorations: [], ile: m.camp, mission: mm, virtuel: true });
      mm.porteur = mm.navires.find(u => u.modele === 'transport') || mm.navires[0] || null;
      ms.plage ||= this.plage(a); ms.mer ||= mm.navires.length ? this.cheminMer(mm) : null;
      let g = 0; for (const u of mm.sol) { u.g0 = g; g += Math.min(6, u.n ?? 1); }
      let j = 0; for (const u of [...mm.navires, ...mm.air]) { u.j0 = j; j += Math.min(6, u.n ?? 1); }
      for (const u of us) u.mission = mm;
      this.missions.push(mm);
    }
    for (const id of [...this.msEtat.keys()]) if (!vues.has(id)) this.msEtat.delete(id);
    // au calme : le rang de chaque unité dans son rôle (patrouilles, places au quai, colonne du défilé)
    const rangs = {}, slots = {}, colonne = {}, helis = this.helis = {};
    for (const u of this.unites) {
      if (u.mission) continue;
      const role = u.type === 'navire' ? 'mer' : u.def.helico ? 'helico' : u.def.drone ? 'drone' : u.def.robot && u.type === 'vehicule' ? 'robot' : u.type;
      u.rang = rangs[u.ile + role] = (rangs[u.ile + role] ?? -1) + 1;
      if (u.def.helico) { u.h0 = helis[u.ile] ?? 0; helis[u.ile] = u.h0 + Math.min(6, u.n ?? 1); }
      if (u.type === 'navire') { u.slot0 = slots[u.ile] ?? 0; slots[u.ile] = u.slot0 + Math.min(6, u.n ?? 1); }
      else if (u.type !== 'aviation') { u.col0 = colonne[u.ile] ?? 0; colonne[u.ile] = u.col0 + (u.type === 'infanterie' ? Math.ceil(Math.min(6, u.n ?? 1) / 3) : 2 * Math.min(6, u.n ?? 1)) + 1; }
    }
    this.virtuels = this.missions.flatMap(mm => mm.navires.filter(u => u.virtuel));
    for (const k of [...this.etats.keys()]) { const id = k.slice(0, k.lastIndexOf(':')); if (!parId.has(id) && !this.virtuels.some(u => u.id === id)) this.etats.delete(k); }
    this.combats = (v.combats || []).map(c => ({ ...c, c: cel(c.cell), de: (c.de || []).map(cel).filter(Boolean), acc: Math.random() })).filter(c => c.c);
    this.degats = (v.degats || []).map(cel).filter(Boolean);
    const ep = new Map(); this.epaves = [];
    for (const c of (v.epaves || []).map(cel).filter(Boolean)) { const s = this.epavesEtat.get(c.i) || { c, t0: now }; ep.set(c.i, s); this.epaves.push(s); }
    this.epavesEtat = ep;
    this.defenses = (v.defenses || []).map(d => ({ ...d, c: cel(d.cell), cib: cel(d.cible), couleur: d.couleur ?? 0x3a6ea5, ph: Math.random() * 6 })).filter(d => d.c);
    const Vg = this.e.vegetation, nus = this.defenses.filter(d => Vg?.items.some(i => i.cell === d.c)); // (une défense dégage sa case, comme un bâtiment)
    if (nus.length) { nus.forEach(d => Vg.clearCell(d.c)); Vg.rebuild(); }
    for (const b of this.bases) b.batteries.forEach(x => { x.cible = this.combats.find(c => Math.hypot(c.c.x - x.x, c.c.z - x.z) < 7)?.c || null; });
    this.defile = !!v.defile;
    if (this.voir) this.tracerPortees();
    return this.unites.length;
  }

  // ── Repères sur la carte ──
  eau() { return this.e.waterLevel || 0; }
  sol(x, z) { const c = this.e.grid.at(x, z); return !c || c.h < 0 ? this.eau() : c.h + (c.building ? Y0 : 0); }
  traverseEau(a, b) { const L = Math.hypot(b.x - a.x, b.z - a.z); for (let d = 0.4; d < L; d += 0.4) { const c = this.e.grid.at(a.x + (b.x - a.x) * d / L, a.z + (b.z - a.z) * d / L); if (c && c.h < 0) return true; } return false; }
  /** La case de terre au bord de l'eau la plus proche de c (c elle-même si elle touche l'eau) : plage de débarquement, quai de fortune. */
  plage(c) {
    const vu = new Set([c.i]), file = [c];
    for (let k = 0; k < file.length && k < 600; k++) { const x = file[k]; if (x.h < 0 || x.n.some(n => n && n.h < 0)) return x; for (const n of x.n) if (n && !vu.has(n.i)) { vu.add(n.i); file.push(n); } }
    return c;
  }
  /** Le quai militaire d'un port : de la case vers l'eau la plus ouverte ; ux, uz : sa direction, (x, z) : sa racine. */
  quai(p, c) {
    if (!c) return null;
    const eau = n => n && n.h < 0; let j = -1, best = -1;
    c.n.forEach((n, i) => { if (!eau(n)) return; const sc = 1 + (eau(n.n[i]) ? 1 : 0) + (eau(n.n[i]?.n[i]) ? 1 : 0); if (sc > best) { best = sc; j = i; } });
    const w = eau(c) ? c : j >= 0 ? c.n[j] : null; if (!w) return null;
    const dx = w.x - c.x, dz = w.z - c.z, L = Math.hypot(dx, dz) || 1, ux = w === c ? 0 : dx / L, uz = w === c ? 1 : dz / L;
    return { ...p, c, w, ux, uz, x: c.x + ux * (w === c ? 0 : 0.62), z: c.z + uz * (w === c ? 0 : 0.62), yaw: Math.atan2(ux, uz), couleur: p.couleur ?? 0x3a6ea5 };
  }
  /** La place j au quai (q) d'un navire : quatre le long de l'appontement, les autres au mouillage plus loin. */
  place(q, j, def) {
    const px = -q.uz, pz = q.ux;
    if (def.W > 0.3) { const s = 2.1 + (j >> 1) * 1.7, o = (j % 2 ? 1 : -1) * 0.55; return { x: q.x + q.ux * s + px * o, z: q.z + q.uz * s + pz * o, yaw: q.yaw }; } // (un porte-avions, trop large pour l'appontement : au mouillage)
    if (j < 4) { const s = j < 2 ? 0.55 : 1.2, o = (j % 2 ? 1 : -1) * (0.08 + def.W * ECHELLE.navire / 2); return { x: q.x + q.ux * s + px * o, z: q.z + q.uz * s + pz * o, yaw: q.yaw }; }
    const k = j - 4, s = 2.1 + Math.floor(k / 3) * 0.55, o = ((k % 3) - 1) * 0.5;
    return { x: q.x + q.ux * s + px * o, z: q.z + q.uz * s + pz * o, yaw: q.yaw + 0.4 };
  }
  /** La ronde en mer d'un port : aller-retour par la mer jusqu'à une case d'eau à 5 cases (ou moins) du quai. */
  ronde(q) {
    const G = this.e.grid, prof = new Map([[q.w.i, 0]]), file = [q.w];
    for (let k = 0; k < file.length; k++) { const x = file[k], d = prof.get(x.i); if (d >= 5) continue; for (const n of x.n) if (n && n.h < 0 && !prof.has(n.i)) { prof.set(n.i, d + 1); file.push(n); } }
    const loin = file[file.length - 1]; if (!loin || loin === q.w) return null;
    const pts = q.w === q.c ? [[q.c.x, q.c.z], [loin.x, loin.z]] : route(G, q.c, loin); if (!pts) return null;
    const aller = lisse(pts.map(([x, z]) => V(x, 0, z)), 0.1);
    return new Chemin([...aller, ...aller.slice(0, -1).reverse()]);
  }
  /** Une défense côtière (niveau 4) : au bord de la case, vers l'eau. */
  cote(c) { const w = c.n.find(n => n && n.h < 0) || c, dx = w.x - c.x, dz = w.z - c.z, L = Math.hypot(dx, dz) || 1; return { c, x: c.x + dx / L * 0.5, z: c.z + dz / L * 0.5, yaw: Math.atan2(dx, dz), ph: hash(c.i) * 6 }; }
  /** Le trajet par la mer d'une mission : du port de la flotte (ou de la côte la plus proche du départ) à la côte de l'objectif. */
  cheminMer(mm) {
    const G = this.e.grid, n0 = mm.navires.find(u => !u.virtuel), q = n0 && this.ports.find(p => p.ile === n0.ile && !p.virtuel);
    const A = q ? q.c : this.plage(mm.de), B = mm.vers.h < 0 ? mm.vers : this.plage(mm.vers);
    const pts = route(G, A, B) || [[A.x, A.z], [B.x, B.z]];
    if (pts.length < 3) pts.splice(1, 0, [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]);
    return new Chemin(lisse(pts.map(([x, z]) => V(x, 0, z)), 0.1));
  }
  /** Le trajet aérien de la base (ou du départ) à la verticale de l'objectif. */
  cheminAir(ms, a, b) {
    let C = ms.air.get(a.i); if (C) return C;
    const alt = 1.3 + Math.max(a.h, b.h, 0), m = (k) => V(a.x + (b.x - a.x) * k, alt, a.z + (b.z - a.z) * k);
    C = new Chemin(lisse([V(a.x, Math.max(a.h, 0) + 0.2, a.z), m(0.15), m(0.5), m(0.85), V(b.x, alt * 0.8, b.z)], 0.1)); ms.air.set(a.i, C); return C;
  }
  /** Repère du quartier de la base : la case, tournée comme le quartier posé (les places de PLAN_BASE y sont). */
  majBase(b) { b.rot = b.c.building?.rot ?? 0; b.M.compose(_v.set(b.c.x, b.c.h, b.c.z), _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, b.rot), _s.set(1, 1, 1)); }
  loc(b, x, y, z, out = _v) { return out.set(x, y, z).applyMatrix4(b.M); }

  // ── Lots d'instances ──
  pousser(cle, geo, mat, M, col, ombre = true) {
    let L = this.lots.get(cle);
    if (!L) { L = { n: 0, cap: 0, geo, mat, ombre, mesh: null }; this.lots.set(cle, L); }
    if (L.n >= L.cap) {
      const cap = Math.max(8, L.cap * 2), m = new THREE.InstancedMesh(L.geo, L.mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = L.ombre && mat === this.matCorps;
      if (mat === this.matFeu) m.renderOrder = 6;
      if (L.mesh) { m.instanceMatrix.array.set(L.mesh.instanceMatrix.array); if (L.mesh.instanceColor) { m.setColorAt(0, _c); m.instanceColor.array.set(L.mesh.instanceColor.array); } this.group.remove(L.mesh); L.mesh.dispose(); }
      this.group.add(m); L.mesh = m; L.cap = cap;
    }
    L.mesh.setMatrixAt(L.n, M); if (col) L.mesh.setColorAt(L.n, col); L.n++;
  }
  /** Dessine le modèle `cle` (fabriqué une fois par fab()) à la matrice M ; a : l'animation de ses pièces. */
  dessiner(cle, fab, M, a = {}) {
    let en = this.ens.get(cle); if (!en) this.ens.set(cle, en = fab());
    const B = _b.copy(M);
    en.parts.forEach((p, i) => {
      let m = B;
      if (p.nom) {
        const t = a.t || 0;
        switch (p.nom) {
          case 'jambeG': _r.makeRotationX(Math.sin(a.pas || 0) * (a.amp || 0)); break;
          case 'jambeD': _r.makeRotationX(-Math.sin(a.pas || 0) * (a.amp || 0)); break;
          case 'rotor': _r.makeRotationY(t * 22); break;
          case 'rotorQ': _r.makeRotationX(t * 30); break;
          case 'helice': _r.makeRotationZ(t * 35); break;
          case 'radar': _r.makeRotationY(t * 1.4 + (a.ph || 0)); break;
          case 'tourelle': _r.makeRotationY(a.vise || 0); break;
          case 'drapeau': _r.makeRotationY(Math.sin(t * 2.3 + (a.ph || 0)) * 0.35); break;
          default: _r.identity();
        }
        m = _n.copy(B).multiply(_t.makeTranslation(p.pivot[0], p.pivot[1], p.pivot[2])).multiply(_r);
      } else if (p.move) { p.move(a.t || 0, _r, a); if (_r.determinant() === 0) return; m = _n.copy(B).multiply(_r); } // (une pièce au repos est réduite à rien)
      this.pousser(cle + '#' + i, p.geo, p.vitre ? this.matVitre : this.matCorps, m);
    });
  }
  etat(cle) { let s = this.etats.get(cle); if (!s) this.etats.set(cle, s = { p: new THREE.Vector3(), yaw: 0, roll: 0, pitch: 0, pas: 0, amp: 0, tour: 0, v: 0, feu: Math.random(), tr: 0, init: false }); return s; }

  // ── À chaque image ──
  update(dt, t) {
    if (!this.actif) return;
    this.bud = BUDGETS[this.e.qualityId] || BUDGETS.haute;
    for (const L of this.lots.values()) L.n = 0;
    for (const b of this.bases) this.majBase(b);
    for (const mm of this.missions) { const s = mm.ms; s.tl = clamp(s.tl + s.vit * dt + (s.tl < s.cible - 0.05 ? (s.cible - s.tl) * Math.min(1, dt * 1.5) : 0), 0, 1); mm.pos.length = 0; }
    this.decor(dt, t);
    for (const u of this.unites) this.unite(u, dt, t);
    for (const u of this.virtuels) this.unite(u, dt, t);
    this.effets(dt, t);
    let lots = 0, n = 0;
    for (const L of this.lots.values()) { const m = L.mesh; m.count = L.n; m.visible = L.n > 0; if (L.n) { lots++; n += L.n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    this.stats = { lots, instances: n, projectiles: this.proj.length, explosions: this.boums.length };
  }

  /** Bases (drapeau, commandement et défenses côtières, laboratoire), quais, défenses posées, cratères, épaves. */
  decor(dt, t) {
    const P = this.e.particles, fx = this.bud.fx;
    for (const b of this.bases) {
      const C = b.couleur ?? 0x3a6ea5, [dx, dz] = PLAN_BASE.drapeau;
      this.dessiner('drapeau:' + C, () => modeleDrapeau(C), _m.makeTranslation(dx, Y0, dz).premultiply(b.M), { t, ph: b.c.i });
      if (b.niveau >= 4) {
        const [cx, cz] = PLAN_BASE.commandement; this.dessiner('cmd:' + C, () => modeleCommandement(C), _m.makeTranslation(cx, Y0, cz).premultiply(b.M), { t, ph: b.c.i });
        for (const x of b.batteries) {
          const y = x.c.h + (x.c.building ? Y0 : 0), vise = x.cible ? Math.atan2(x.cible.x - x.x, x.cible.z - x.z) - x.yaw : Math.sin(t * 0.3 + x.ph) * 0.9;
          x.tour = vers(x.tour ?? 0, vise, Math.min(1, dt * 2));
          this.dessiner('bat:' + C, () => modeleBatterie(C), _m.compose(_v.set(x.x, y, x.z), _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, x.yaw), _s.setScalar(1.3)), { vise: x.tour });
          if (x.cible) { x.feu = (x.feu ?? Math.random()) + dt * 0.4 * fx; if (x.feu >= 1) { x.feu--; this.tirer('obus', _w.set(x.x, y + 0.08, x.z), this.autour(x.cible, 0.5)); } }
        }
      }
      if (b.niveau >= 5) {
        const [lx, lz] = PLAN_BASE.laboratoire; this.dessiner('labo:' + C, () => modeleLaboratoire(C), _m.makeTranslation(lx, Y0, lz).premultiply(b.M));
        if (P && Math.random() < dt * 1.5 * fx) { this.loc(b, lx + 0.13, Y0 + 0.15, lz + 0.02); for (let i = 0; i < 3; i++) P.emit('soudure', _v.x, _v.y, _v.z, R() * 0.5, 0.3, R() * 0.5); } // le soudage du robot en montage
      }
    }
    for (const q of this.ports) if (!q.virtuel) this.dessiner('quai:' + q.couleur, () => modeleQuai(q.couleur), _m.compose(_v.set(q.x, this.eau(), q.z), _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, q.yaw), _s.set(1, 1, 1)));
    for (const d of this.defenses) {
      const A = [...(d.ameliorations || [])].sort(), cle = `def:${d.type}:${d.niveau ?? 1}:${!!d.robot}:${d.couleur}:${A}`, y = d.c.h + (d.c.building ? Y0 : 0);
      const cible = d.cib && (d.type === 'antiaerien' ? _w.set(d.cib.x, this.sol(d.cib.x, d.cib.z) + 1.2, d.cib.z) : _w.set(d.cib.x, this.sol(d.cib.x, d.cib.z), d.cib.z));
      d.tour = vers(d.tour ?? 0, cible ? Math.atan2(cible.x - d.c.x, cible.z - d.c.z) : Math.sin(t * 0.25 + d.ph) * 1.4, Math.min(1, dt * 2.5));
      this.dessiner(cle, () => modeleDefense(d.type, d.niveau, d.robot, d.couleur, A), _m.compose(_v.set(d.c.x, y, d.c.z), _q.identity(), _s.setScalar(2.2)), { vise: d.tour, t, ph: d.ph });
      if (cible) this.defenseTire(d, dt, y, cible);
    }
    for (const c of this.degats) { // cratères et fumées des quartiers touchés
      const y = c.h + (c.building ? Y0 : 0) + 0.001;
      for (let k = 0; k < 4; k++) { const a = hash(c.i * 7 + k) * 6.28, r = 0.2 + hash(c.i * 3 + k) * 0.5; this.dessiner('cratere', modeleCratere, _m.compose(_v.set(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r), _q.identity(), _s.setScalar(0.8 + hash(c.i + k) * 0.6))); }
      if (P) { if (Math.random() < dt * 2.5 * fx) P.emit('dark', c.x + R() * 0.8, y + 0.05, c.z + R() * 0.8); if (Math.random() < dt * 1.2 * fx) P.emit('fire', c.x + R() * 0.6, y + 0.03, c.z + R() * 0.6); }
    }
    for (const s of this.epaves) { // les épaves fument, s'inclinent, puis coulent
      const a = this.e.time - s.t0, c = s.c, x = c.x + (hash(c.i) - 0.5) * 0.5, z = c.z + (hash(c.i + 1) - 0.5) * 0.5, w = this.eau();
      if (a > 50) continue;
      const k = clamp((a - 28) / 22, 0, 1), y = w - 0.01 - Math.min(a, 28) * 0.0005 - k * k * 0.3;
      _e.set(-k * 0.4, hash(c.i + 2) * 6.28, Math.min(a / 28, 1) * 0.35 + k * 0.3);
      this.dessiner('epave', modeleEpave, _m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _s.setScalar(1.3)));
      if (P) { if (a < 40 && Math.random() < dt * 3 * fx * (1 - a / 45)) P.emit('dark', x + R() * 0.2, w + 0.05, z + R() * 0.2); if (a < 18 && Math.random() < dt * 3 * fx) P.emit('fire', x + R() * 0.2, w + 0.04, z + R() * 0.2); if (Math.random() < dt * 4 * fx) P.emit('foam', x + R() * 0.5, w + 0.01, z + R() * 0.5); }
    }
  }

  // ── Unités ──
  unite(u, dt, t) {
    const nb = Math.max(1, Math.min(u.n ?? 1, 6, this.bud.n)), d = u.def, P = this.e.particles, fx = this.bud.fx;
    const cle = `u:${u.modele}:${u.couleur}:${[...(u.ameliorations || [])].sort()}`;
    for (let k = 0; k < nb; k++) {
      const T = u.mission ? this.poseMission(u, k, u.mission, t) : this.poseCalme(u, k, t, nb);
      if (!T) continue;
      const st = this.etat(u.id + ':' + k), ox = st.p.x, oy = st.p.y, oz = st.p.z;
      _w.set(T.x, T.y, T.z);
      if (!st.init || T.fixe || (T.saut && st.p.distanceToSquared(_w) > 0.5)) { st.p.copy(_w); if (!st.init || T.yaw != null) st.yaw = T.yaw ?? st.yaw; st.init = true; st.v = 0; }
      else {
        if (T.lisse) st.p.lerp(_w, 1 - Math.exp(-dt * (T.vol ? 2.5 : 4))); else st.p.copy(_w);
        const dx = st.p.x - ox, dz = st.p.z - oz, sp = Math.hypot(dx, dz) / (dt || 1), y0 = st.yaw;
        st.v = sp;
        st.yaw = vers(st.yaw, T.yaw ?? (sp > 0.015 ? Math.atan2(dx, dz) : st.yaw), 1 - Math.exp(-dt * (T.vol ? 2.5 : 4)));
        if (T.vol && dt > 0) { const enl = st.p.y - this.sol(st.p.x, st.p.z) > 0.06; st.roll += ((enl ? clamp(-(st.yaw - y0) / dt * 0.45, -0.75, 0.75) : 0) - st.roll) * Math.min(1, dt * 3); st.pitch += ((d.helico || !enl ? 0 : clamp(-Math.atan2(st.p.y - oy, Math.max(sp * dt, 1e-4)), -0.5, 0.5)) - st.pitch) * Math.min(1, dt * 3); }
        else { st.roll *= 0.9; st.pitch *= 0.9; }
      }
      // les jambes : le pas suit la marche ; le grand robot tangue et soulève la poussière à chaque pas
      const marche = u.type === 'infanterie' || d.robot, lourd = u.modele === 'grand_robot';
      if (marche) { st.amp += ((st.v > 0.01 ? (lourd ? 0.42 : 0.65) : 0) - st.amp) * Math.min(1, dt * 5); const avant = Math.sin(st.pas); st.pas += Math.min(st.v, 0.5) * dt * (lourd ? 16 : 75); if (lourd && P && st.amp > 0.1 && Math.sign(avant) !== Math.sign(Math.sin(st.pas))) for (let i = 0; i < 2; i++) P.emit('smoke_q', st.p.x + R() * 0.1, st.p.y + 0.01, st.p.z + R() * 0.1); }
      const bob = lourd ? Math.abs(Math.sin(st.pas)) * 0.018 * st.amp : 0, roulis = T.roulis ?? 0;
      if (T.vise) st.tour = vers(st.tour, Math.atan2(T.vise.x - st.p.x, T.vise.z - st.p.z) - st.yaw, Math.min(1, dt * 2)); else st.tour = vers(st.tour, 0, Math.min(1, dt));
      _e.set(st.pitch, st.yaw, st.roll + roulis + (lourd ? Math.sin(st.pas) * 0.04 * st.amp : 0));
      _m.compose(_u.copy(st.p).setY(st.p.y + bob), _q.setFromEuler(_e), _s.setScalar((T.echelle || 1) * (u.modele === 'grand_robot' ? 1.15 : ECHELLE[u.type])));
      this.dessiner(cle, () => modeleUnite(u.modele, u.couleur, u.ameliorations || []), _m, { pas: st.pas, amp: st.amp, t: t + k * 0.37, vise: st.tour, ph: k, feu: T.tir ? st.feu : undefined });
      if (u.mission) u.mission.pos.push(st.p);
      // traînées, sillages, tirs
      if (P && T.vol && !d.helico && st.p.y - this.sol(st.p.x, st.p.z) > 0.25) { st.tr += dt * (T.fumee ? 30 : 9) * fx; while (st.tr >= 1) { st.tr--; _u.set(0, 0, -0.16).applyQuaternion(_q).add(st.p); P.emit('trainee', _u.x, _u.y, _u.z); } }
      if (P && u.type === 'navire' && st.v > 0.05) { st.tr += dt * 12 * fx; while (st.tr >= 1) { st.tr--; const s = Math.random() < 0.5 ? -1 : 1, hx = Math.sin(st.yaw), hz = Math.cos(st.yaw), L = d.L / 2; P.emit('foam', st.p.x - hx * L + hz * 0.06 * s, this.eau() + 0.02, st.p.z - hz * L - hx * 0.06 * s, -hx * 0.15 + hz * 0.16 * s, 0, -hz * 0.15 - hx * 0.16 * s); } }
      if (T.tir && T.cible) { st.feu += dt * T.cadence * fx; if (st.feu >= 1) { st.feu -= 1; _u.set(0, T.haut ?? 0.06, 0).add(st.p); this.tirer(T.tir, _u, T.cible); } }
    }
  }

  /** Au calme : navires à quai (et en ronde), avions et hélicoptères (décollages, tours de piste, atterrissages), patrouilles, entraînements, défilé. */
  poseCalme(u, k, t, nb) {
    const T = this.T = { x: 0, y: 0, z: 0, yaw: null, lisse: false }, d = u.def;
    if (u.type === 'navire') {
      const q = this.ports.find(p => p.ile === u.ile); if (!q) return null;
      const j = u.slot0 + k, pl = this.place(q, j, d), w = this.eau();
      Object.assign(T, { x: pl.x, z: pl.z, y: w + Math.sin(t * 1.3 + j) * 0.008, yaw: pl.yaw, roulis: Math.sin(t * 0.9 + j * 2) * 0.03, lisse: true });
      if (j % 3 === 1 && q.ronde) { const per = 30 + q.ronde.T, ph = (t + j * 13) % per; if (ph > 30) { q.ronde.at((ph - 30), _v); Object.assign(T, { x: _v.x, z: _v.z, yaw: null }); } } // une ronde en mer, puis retour au quai
      return T;
    }
    const b = this.bases.find(x => x.ile === u.ile); if (!b) return null;
    const Pl = PLAN_BASE, r = u.rang;
    if (u.type === 'aviation') {
      T.vol = true;
      if (this.defile && !d.helico) { // passage en formation au-dessus de la place d'armes, traînées blanches
        const ph = (t + r * 4) % 13; if (ph > 8) return null;
        const c = Math.ceil(k / 2), s = k % 2 ? 1 : -1; this.loc(b, -4 + ph - c * 0.2, Y0 + 0.9 + r * 0.15, Pl.place[1] + s * c * 0.16);
        return Object.assign(T, { x: _v.x, y: _v.y, z: _v.z, yaw: b.rot + PI / 2, saut: true, fumee: true });
      }
      if (d.drone || (!d.helico && b.niveau < 3)) { // en orbite autour de la base
        const a = t * 0.22 + k * 2 * PI / nb + r * 1.3, rr = 2 + r * 0.4 + (k % 2) * 0.2; this.loc(b, Math.cos(a) * rr, 1.6 + r * 0.15 + k * 0.04, Math.sin(a) * rr);
        return Object.assign(T, { x: _v.x, y: _v.y, z: _v.z });
      }
      const C = d.helico ? this.cheminHelico(b) : this.circuit(b, r * 6 + k), nh = this.helis[u.ile] || 1; // (les hélicos se relaient sur l'hélisurface)
      const att = d.helico ? Math.max(1, Math.min(14, (C.T - 4 * nh) / Math.max(1, nh - 1))) : 16, per = att + C.T, ph = (t + (d.helico ? (u.h0 + k) * per / nh : k * 9 + r * 5)) % per;
      C.atT(ph < att ? 0 : ph - att, _w); this.loc(b, _w.x, _w.y, _w.z);
      if (ph < att && !d.helico) T.yaw = b.rot; // au parking, face à la piste
      return Object.assign(T, { x: _v.x, y: _v.y, z: _v.z });
    }
    // au sol : défilé, exercice sur la place, patrouilles sur la ronde, piste d'essai des blindés
    let lx, lz, v = 0;
    if (this.defile) { // une colonne au pas sur la ronde (l'infanterie par trois de front)
      const rang = u.col0 + (u.type === 'infanterie' ? Math.floor(k / 3) : k * 2), s = frac(t * 0.012 - rang * 0.03) * 6, i = Math.floor(s), f = s - i, a0 = (60 * i - 30) * PI / 180, a1 = a0 + PI / 3;
      const R = Pl.ronde + (u.type === 'infanterie' ? ((k % 3) - 1) * 0.045 : 0);
      lx = (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * f) * R; lz = (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * f) * R;
      this.loc(b, lx, Y0, lz); return Object.assign(T, { x: _v.x, y: _v.y, z: _v.z });
    }
    if (u.type === 'infanterie' && !d.robot && r === 0) { lx = Pl.place[0] - 0.05 + ((k % 3) - 1) * 0.05 + Math.sin(t * 0.25) * 0.1; lz = Pl.place[1] + (Math.floor(k / 3) - 0.5) * 0.07; }
    else if (u.type === 'vehicule' && !d.robot && b.niveau === 2 && r % 2) { const a = t * 0.12 + k * 0.9; lx = Math.cos(a) * 0.5; lz = -0.42 + Math.sin(a) * 0.17; }
    else {
      v = u.type === 'infanterie' ? 0.012 : d.robot && u.type === 'vehicule' ? 0.004 : 0.008;
      const s = frac((d.robot ? -1 : 1) * t * v + r * 0.31 + k * (u.type === 'infanterie' ? 0.025 : 0.06)) * 6, i = Math.floor(s), f = s - i, a0 = (60 * i - 30) * PI / 180, a1 = a0 + PI / 3;
      lx = (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * f) * Pl.ronde; lz = (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * f) * Pl.ronde;
    }
    this.loc(b, lx, Y0, lz); return Object.assign(T, { x: _v.x, y: _v.y, z: _v.z });
  }
  /** Le tour de piste d'un avion (repère du quartier) : du parking j à la piste, décollage, circuit, atterrissage, retour au parking. */
  circuit(b, j) {
    const cle = `c:${b.c.i}:${j}`; let C = this.chemins.get(cle); if (C) return C;
    const { z } = PLAN_BASE.piste, [px, pz] = j < 2 ? PLAN_BASE.abris[j] : [-0.62 + ((j - 2) % 4) * 0.22, -0.24], qz = j < 2 ? pz + 0.06 : pz, cz = j < 2 ? -0.5 : -0.3, h = Y0;
    const pts = [V(px, h, qz), V(px, h, cz), V(-0.7, h, cz), V(-0.76, h, z), V(-0.6, h, z), V(0.35, h, z), V(0.95, 0.15, z), V(1.9, 0.65, z - 0.1), V(2.8, 1.2, 0.3), V(2.3, 1.45, 1.9), V(0, 1.55, 2.7), V(-2.3, 1.45, 1.9), V(-2.9, 1.1, 0.2), V(-2.3, 0.6, z), V(-1.4, 0.25, z), V(-0.72, h, z), V(0.45, h, z), V(0.7, h, cz), V(px, h, cz), V(px, h, qz)];
    const p = lisse(pts, 0.05); for (const x of p) x.y = Math.max(h, x.y);
    C = new Chemin(p, (a, c) => { const y = (a.y + c.y) / 2 - h, x = (a.x + c.x) / 2, zz = (a.z + c.z) / 2; return y > 0.03 ? 1.1 : Math.abs(zz - z) < 0.03 && Math.abs(x) < 0.78 ? 0.55 : 0.12; });
    this.chemins.set(cle, C); return C;
  }
  cheminHelico(b) {
    const cle = `h:${b.c.i}:${b.niveau >= 3}`; let C = this.chemins.get(cle); if (C) return C;
    const [x, z] = b.niveau >= 3 ? PLAN_BASE.helipad : PLAN_BASE.place, h = Y0 + 0.01, tour = [];
    for (let k = 0; k <= 10; k++) { const a = PI / 2 + k / 10 * 2 * PI; tour.push(V(Math.cos(a) * 1.6, 0.8, Math.sin(a) * 1.6)); }
    const p = [V(x, h, z), V(x, h + 0.25, z), V(x, 0.55, z), ...lisse([V(x, 0.6, z + 0.2), ...tour, V(x, 0.6, z + 0.2)], 0.08), V(x, 0.55, z), V(x, h + 0.25, z), V(x, h, z)];
    C = new Chemin(p, (a, c) => Math.abs(a.y - c.y) > Math.hypot(a.x - c.x, a.z - c.z) ? 0.12 : 0.6);
    this.chemins.set(cle, C); return C;
  }

  /** En mission : aller (par la mer, par les airs, embarqués, à pied), combat autour de l'objectif, retour. */
  poseMission(u, k, mm, t) {
    const T = this.T = { x: 0, y: 0, z: 0, yaw: null, lisse: true }, ms = mm.ms, ph = ms.phase, f = ms.tl, v = mm.vers, d = u.def;
    const sv = this.sol(v.x, v.z), inten = this.combats.find(c => c.c === v)?.intensite ?? 0.6, cadence = x => x * (0.5 + inten);
    const cible = () => this.autour(v, 0.45);
    if (u.type === 'navire') {
      const C = ms.mer; if (!C) return null;
      const j = (u.j0 ?? 0) + k, ecart = j * 1.4, w = this.eau();
      if (ph === 'combat') {
        C.at(Math.max(0, C.L - 0.8 - ecart), _v); const a = t * 0.12 + j; // (un peu avant l'objectif : deux flottes venues de côtés différents ne se chevauchent pas)
        Object.assign(T, { x: _v.x + Math.cos(a) * 0.15, z: _v.z + Math.sin(a) * 0.15, y: w, yaw: Math.atan2(v.x - _v.x, v.z - _v.z) + PI / 2, vise: _u.set(v.x, sv, v.z).clone() });
        if (mm.type !== 'blocus' && mm.type !== 'escorte' && mm.type !== 'transport') Object.assign(T, { tir: d.tir || (u.ameliorations?.includes('missiles') && Math.random() < 0.3 ? 'missile' : 'obus'), cible: cible(), cadence: cadence(0.35), haut: 0.1 });
      } else { C.at(ph === 'aller' ? f * C.L - ecart : (1 - f) * C.L + ecart, _v); Object.assign(T, { x: _v.x, z: _v.z, y: w }); }
      T.roulis = Math.sin(t * 0.9 + j * 2) * 0.03; return T;
    }
    if (u.type === 'aviation') {
      T.vol = true; const j = (u.j0 ?? 0) + k, nTot = Math.max(1, mm.navires.length + mm.air.reduce((n, x) => n + Math.min(6, x.n ?? 1), 0));
      if (ph === 'combat') {
        const a = t * (d.helico ? 0.25 : 0.55) + j * 2 * PI / nTot, rr = (d.helico ? 0.6 : 0.95) + (j % 3) * 0.12, y = sv + (d.helico ? 0.45 : 0.85) + (j % 3) * 0.1;
        Object.assign(T, { x: v.x + Math.cos(a) * rr, y, z: v.z + Math.sin(a) * rr, vise: null });
        if (d.helico) Object.assign(T, { tir: Math.random() < 0.8 ? 'traceur' : 'missile', cible: cible(), cadence: cadence(1.2), haut: 0 });
        else Object.assign(T, { tir: d.tir || (['raid', 'bombardement', 'conquete'].includes(mm.type) && Math.random() < 0.5 ? 'bombe' : 'missile'), cible: cible(), cadence: cadence(d.tir ? 1.2 : 0.3), haut: -0.02 });
        return T;
      }
      const b = this.bases.find(x => x.ile === u.ile), a = b ? b.c : mm.de, C = this.cheminAir(ms, a, v), c = Math.ceil(j / 2), s = j % 2 ? 1 : -1;
      const sc = (ph === 'aller' ? f * C.L : (1 - f) * C.L) - c * 0.25 * (ph === 'aller' ? 1 : -1);
      C.at(sc, _v); C.at(sc + 0.05, _w); const tx = _w.x - _v.x, tz = _w.z - _v.z, L = Math.hypot(tx, tz) || 1;
      return Object.assign(T, { x: _v.x - tz / L * s * c * 0.18, y: _v.y, z: _v.z + tx / L * s * c * 0.18 });
    }
    // au sol : embarqués sur le transport (aller, retour), débarqués au combat ; sans transport, à pied
    const g = (u.g0 ?? 0) + k, rond = (r0, dr) => { const a = g * 2.4 + Math.sin(t * 0.3 + g) * 0.15, rr = r0 + (g % 3) * dr; return [Math.cos(a) * rr, Math.sin(a) * rr]; };
    const tir = u.type === 'infanterie' ? { tir: 'traceur', cadence: cadence(1.1), haut: 0.07 } : { tir: d.tir || (d.robot && Math.random() < 0.4 ? 'missile' : 'obus'), cadence: cadence(0.35), haut: u.modele === 'grand_robot' ? 0.3 : 0.07 };
    if (mm.porteur && ph !== 'combat') {
      const P = this.etats.get(mm.porteur.id + ':0'); if (!P?.init) return null;
      const dz = 0.25 - Math.floor(g / 3) * 0.1, dx = ((g % 3) - 1) * 0.055, c = Math.cos(P.yaw), s = Math.sin(P.yaw);
      return Object.assign(T, { x: P.p.x + dx * c + dz * s, y: P.p.y + 0.05, z: P.p.z - dx * s + dz * c, yaw: P.yaw, fixe: true, echelle: { grand_robot: 0.6 }[u.modele] || 1 });
    }
    if (ph === 'combat') {
      const a = mm.porteur ? ms.plage : mm.de, p = mm.porteur ? Math.min(1, f * 1.8) * 0.75 : 1, [ox, oz] = rond(0.3, 0.12);
      const x = a.x + (v.x - a.x) * p + ox, z = a.z + (v.z - a.z) * p + oz;
      return Object.assign(T, { x, z, y: this.sol(x, z), yaw: p >= 0.75 ? Math.atan2(v.x - x, v.z - z) : null, vise: _u.set(v.x, sv, v.z).clone(), cible: cible(), ...tir });
    }
    const p = ph === 'aller' ? f : 1 - f, [ox, oz] = rond(0.05, 0.05), x = mm.de.x + (v.x - mm.de.x) * p + ox, z = mm.de.z + (v.z - mm.de.z) * p + oz;
    return Object.assign(T, { x, z, y: this.sol(x, z) });
  }

  // ── Tirs et effets ──
  autour(c, r) { const x = c.x + R() * 2 * r, z = c.z + R() * 2 * r; return new THREE.Vector3(x, this.sol(x, z), z); }
  /** Un projectile : 'traceur' (balle traçante), 'rail' (trait bleu du canon électromagnétique), 'obus' (en cloche), 'missile' (fumée), 'bombe' (lâchée, tombe), 'flak' (éclat en l'air). */
  tirer(type, a, b) {
    if (this.proj.length >= this.bud.proj) return;
    const L = a.distanceTo(b), dur = type === 'rail' ? Math.max(0.06, L / 14) : type === 'traceur' || type === 'flak' ? Math.max(0.08, L / 7) : type === 'obus' ? 0.5 + L / 4 : type === 'missile' ? 0.6 + L / 3 : 0.9;
    this.proj.push({ type, a: a.clone(), b: b.clone(), t: 0, dur, h: type === 'obus' ? L * 0.22 : type === 'missile' ? 0.25 + L * 0.1 : 0 });
  }
  /** Une défense tire sur sa cible selon son type (et son niveau, et ses missiles). */
  defenseTire(d, dt, y, cible) {
    const fx = this.bud.fx, n = d.niveau ?? 1, taux = { antiinfanterie: 2.2, antichar: 0.45, antiaerien: 1.6, antinavire: 0.35 }[d.type] || 1;
    d.feu = (d.feu ?? Math.random()) + dt * taux * (0.7 + n * 0.2 + (d.robot ? 0.4 : 0)) * fx; if (d.feu < 1) return; d.feu--;
    const a = _u.set(d.c.x + Math.sin(d.tour) * 0.16, y + 0.18, d.c.z + Math.cos(d.tour) * 0.16), b = _w.copy(cible).add(_v.set(R() * 0.5, d.type === 'antiaerien' ? R() * 0.6 : 0, R() * 0.5));
    const missile = d.type !== 'antiinfanterie' || (d.ameliorations?.includes('missiles') && Math.random() < 0.3); // (les défenses sont des sites de missiles)
    this.tirer(missile ? 'missile' : 'traceur', a, b);
  }
  /** Les salves des combats du mois, les ripostes autour des objectifs en combat, les projectiles en vol, les explosions. */
  effets(dt, t) {
    const P = this.e.particles, fx = this.bud.fx;
    for (const c of this.combats) {
      const I = clamp(c.intensite ?? 0.5, 0, 1); c.acc += dt * (1 + 6 * I) * fx;
      while (c.acc >= 1) {
        c.acc--;
        const armes = c.armes?.length ? c.armes : ['balles'], arme = armes[Math.floor(Math.random() * armes.length)], b = this.autour(c.c, 0.45);
        const o = c.de.length ? c.de[Math.floor(Math.random() * c.de.length)] : null, ang = Math.random() * 6.28;
        const a = o ? _v.set(o.x + R() * 0.4, 0, o.z + R() * 0.4) : _v.set(c.c.x + Math.cos(ang) * 1.6, 0, c.c.z + Math.sin(ang) * 1.6); a.y = this.sol(a.x, a.z) + 0.08;
        if (arme === 'bombes') this.tirer('bombe', _w.set(b.x + R() * 0.3, b.y + 2.4, b.z + R() * 0.3), b);
        else if (arme === 'missiles') this.tirer('missile', a, b);
        else if (arme === 'obus') this.tirer('obus', a, b);
        else for (let i = 0; i < 3; i++) this.tirer('traceur', a.clone().add(V(R() * 0.1, 0, R() * 0.1)), b.clone().add(V(R() * 0.3, 0.02, R() * 0.3)));
      }
      if (P && Math.random() < dt * 2 * I * fx) P.emit('dark', c.c.x + R() * 0.8, this.sol(c.c.x, c.c.z) + 0.05, c.c.z + R() * 0.8);
    }
    for (const mm of this.missions) if (mm.ms.phase === 'combat' && mm.pos.length && mm.type !== 'blocus' && mm.type !== 'escorte') { // la riposte des défenseurs
      mm.riposte = (mm.riposte ?? 0) + dt * 1.5 * fx; if (mm.riposte < 1) continue; mm.riposte--;
      const p = mm.pos[Math.floor(Math.random() * mm.pos.length)], a = this.autour(mm.vers, 0.3); a.y += 0.05;
      this.tirer(p.y - this.sol(p.x, p.z) > 0.3 ? 'flak' : 'traceur', a, _w.copy(p).add(_u.set(R() * 0.2, 0.03, R() * 0.2)));
    }
    // projectiles : position, orientation, impact
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const p = this.proj[i]; p.t += dt; const f = Math.min(1, p.t / p.dur);
      if (f >= 1) { this.impact(p); this.proj.splice(i, 1); continue; }
      const pos = (x, o) => { const g = p.type === 'bombe' ? x * x : x; return o.lerpVectors(p.a, p.b, g).setY(o.y + p.h * 4 * g * (1 - g)); };
      pos(f, _v); pos(Math.min(1, f + 0.02), _w); _w.sub(_v); if (_w.lengthSq() < 1e-10) _w.set(0, -1, 0); _q.setFromUnitVectors(_z, _w.normalize());
      if (p.type === 'rail') this.pousser('fx:traceur', this.fx.traceur, this.matFeu, _m.compose(_v, _q, _s.set(0.016, 0.016, 0.45)), _c.setRGB(0.7, 1.8, 2.6), false);
      else if (p.type === 'traceur' || p.type === 'flak') this.pousser('fx:traceur', this.fx.traceur, this.matFeu, _m.compose(_v, _q, _s.set(0.012, 0.012, 0.16)), _c.setRGB(2.2, 1.5, 0.5), false);
      else {
        this.pousser('fx:' + p.type, this.fx[p.type], this.matCorps, _m.compose(_v, _q, _s.set(1, 1, 1)), null, false);
        if (p.type === 'missile') { this.pousser('fx:boule', this.fx.boule, this.matFeu, _m.compose(_u.copy(_w).multiplyScalar(-0.035).add(_v), _q, _s.setScalar(0.014)), _c.setRGB(2.5, 1.3, 0.4), false); if (P && Math.random() < 0.8 * fx + 0.2) P.emit('missile', _v.x, _v.y, _v.z); }
      }
    }
    for (let i = this.boums.length - 1; i >= 0; i--) { // boules de feu qui gonflent et s'éteignent
      const b = this.boums[i]; b.t += dt; const f = b.t / b.dur; if (f >= 1) { this.boums.splice(i, 1); continue; }
      const k = (1 - f) * (1 - f) * 1.6; this.pousser('fx:boule', this.fx.boule, this.matFeu, _m.compose(b.p, _q.identity(), _s.setScalar(b.r * (0.35 + 0.65 * Math.sqrt(f)))), _c.setRGB(k * 1.2, k * 0.6, k * 0.22), false);
    }
  }
  impact(p) {
    const P = this.e.particles, b = p.b, eau = this.e.grid.at(b.x, b.z)?.h < 0, fx = this.bud.fx;
    if (p.type === 'traceur') { if (P && Math.random() < 0.3 * fx + 0.1) P.emit(eau ? 'splash' : 'bounce', b.x, b.y + 0.01, b.z); return; }
    const taille = { flak: 0.4, obus: 0.7, missile: 0.9, rail: 0.8, bombe: 1.3 }[p.type] || 0.6;
    this.boums.push({ p: b.clone(), t: 0, dur: 0.25 + taille * 0.35, r: 0.12 + taille * 0.16 });
    if (!P) return;
    const n = k => Math.max(1, Math.round(k * taille * (0.4 + 0.6 * fx)));
    for (let i = 0; i < n(5); i++) P.emit('fire', b.x + R() * 0.15, b.y + 0.02, b.z + R() * 0.15, R() * 0.8, 0.4, R() * 0.8);
    for (let i = 0; i < n(7); i++) P.emit('spark', b.x, b.y + 0.04, b.z, R() * 1.5, 0.5 + Math.random(), R() * 1.5);
    if (p.type === 'flak') { P.emit('dark', b.x, b.y, b.z); return; }
    for (let i = 0; i < n(2); i++) P.emit(eau ? 'steam' : 'dark', b.x + R() * 0.2, b.y + 0.05, b.z + R() * 0.2);
    if (eau) for (let i = 0; i < n(8); i++) P.emit('bounce', b.x + R() * 0.2, b.y + 0.02, b.z + R() * 0.2, R(), 1, R());
    else if (taille > 1) P.emit('dust', b.x, b.y + 0.05, b.z);
    else P.emit('smoke', b.x, b.y + 0.05, b.z);
  }

  // ── Portées des défenses ──
  /** Montre (oui) ou cache les zones de portée des défenses (en cases) : toutes, ou celle de la défense posée sur la case cell.
   *  Rend le nombre de cases couvertes. */
  portees(oui = true, cell = null) {
    const G = this.e.grid; this.voir = oui ? { cell: cell == null ? null : typeof cell === 'object' ? cell : G?.cells[cell] } : null;
    return this.tracerPortees();
  }
  effacerPortees() { if (!this.zone) return; this.zone.parent?.remove(this.zone); for (const o of this.zone.children) { o.geometry.dispose(); o.material.dispose(); } this.zone = null; }
  tracerPortees() {
    this.effacerPortees(); if (!this.voir || !this.actif) return 0;
    const G = this.e.grid, w = this.eau(), fond = [], bord = [], cf = [], cb = [];
    let n = 0;
    for (const d of this.defenses) {
      if (this.voir.cell && d.c !== this.voir.cell) continue;
      const zone = new Set(G.within(d.c, Math.max(0, Math.round(d.portee ?? 1)))), col = _c.set(d.couleur);
      n += zone.size;
      for (const c of zone) {
        const y = Math.max(c.h, w) + 0.05 + (c.building ? 0.03 : 0), P = i => { const a = (60 * i - 30) * PI / 180; return [c.x + Math.cos(a), y, c.z + Math.sin(a)]; };
        for (let i = 0; i < 6; i++) { fond.push(c.x, y, c.z, ...P(i + 1), ...P(i)); for (let j = 0; j < 3; j++) cf.push(col.r, col.g, col.b); }
        for (let i = 0; i < 6; i++) if (!zone.has(c.n[i])) { // un bord de la zone : un ruban vers l'intérieur
          const a = P(i), b = P(i + 1), k = 0.12, ai = [a[0] + (c.x - a[0]) * k, y, a[2] + (c.z - a[2]) * k], bi = [b[0] + (c.x - b[0]) * k, y, b[2] + (c.z - b[2]) * k];
          bord.push(...a, ...b, ...bi, ...a, ...bi, ...ai); for (let j = 0; j < 6; j++) cb.push(Math.min(1, col.r * 1.25), Math.min(1, col.g * 1.25), Math.min(1, col.b * 1.25));
        }
      }
    }
    if (!fond.length) return 0;
    const maille = (pos, col, opacity) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); o.renderOrder = 4; o.frustumCulled = false; return o;
    };
    this.zone = new THREE.Group(); this.zone.name = 'portees'; this.zone.add(maille(fond, cf, 0.16), maille(bord, cb, 1)); this.group.add(this.zone);
    return n;
  }
}

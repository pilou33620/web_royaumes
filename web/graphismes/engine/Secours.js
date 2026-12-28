// ─────────────────────────────────────────────────────────────
//  Les secours et les feux de forêt à l'image, déclenchés par le jeu : l'hélicoptère (il décolle, vole au quartier sinistré ou au feu, tourne
//  au-dessus, puis rentre se poser), la sirène d'une évacuation (des ondes rouges au-dessus des quartiers), les feux de forêt (flammes et
//  fumée) et la forêt brûlée (sol noirci, sapins calcinés par src/modeles). Les camions et ambulances sont dans Vehicles.js (secours, fuir).
//  Trois appels de dessin au plus, aucun quand rien ne se passe. e.secours = e.add(new Secours(e)), après e.particles et e.vehicles.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';
import { makeRng } from './noise.js';

const MAX = 6, ONDES = 3, VOL = 2.4, POSE = 2.2, SUR = 9, TAILLE = 1.7; // hélicoptères à la fois ; ondes par sirène ; altitude de vol ; s pour monter ou descendre ; s sur place ; échelle
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const doux = (k) => k * k * (3 - 2 * k), sol = (c) => Math.max(0, c.h);

const corps = () => geoDe(g => { // jaune et rouge, comme ceux de la Sécurité civile
  g.ball(0.04, 0xf2b81e, { y: 0.045, sz: 1.5, sy: 0.85 }, 1); g.ball(0.031, 0x26405e, { y: 0.05, z: 0.034, sz: 1.1, sy: 0.8 }, 1);
  g.cyl(0.008, 0.014, 0.16, 6, 0xf2b81e, { rx: -Math.PI / 2, y: 0.05, z: -0.02 }); g.box(0.006, 0.05, 0.03, 0xd8302a, { y: 0.045, z: -0.175 }); g.box(0.084, 0.012, 0.07, 0xd8302a, { y: 0.034, z: -0.012 });
  g.box(0.05, 0.01, 0.045, 0xd8302a, { y: 0.074, z: -0.01 }); g.cyl(0.006, 0.006, 0.03, 6, 0x2f3446, { y: 0.075 });
  for (const x of [-0.032, 0.032]) { g.box(0.005, 0.005, 0.12, 0x2f3446, { x }); for (const z of [-0.03, 0.03]) g.box(0.004, 0.026, 0.004, 0x2f3446, { x: x * 0.85, z }); }
});
const pales = () => geoDe(g => { g.box(0.36, 0.003, 0.011, 0x5a6272); g.box(0.011, 0.003, 0.36, 0x5a6272); g.cyl(0.01, 0.01, 0.01, 8, 0xc8ccd4); });

export class Secours {
  constructor(engine) { this.e = engine; this.vols = []; this.sirenes = []; this.enFeu = []; this.noires = new Map(); this.acc = 0; this.rng = makeRng('secours'); }

  lot(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.visible = false; this.e.scene.add(m); return m; }
  /** Un hélicoptère de la case `de` à la case `vers`, et retour ; eau : il largue de l'eau (un feu). Rend le vol, ou null s'il y en a déjà MAX. */
  helico(de, vers, { eau = false } = {}) {
    if (this.vols.length >= MAX) return null;
    const mat = this.e.buildings.bodyMat.userData.plain; this.mCorps ||= this.lot(corps(), mat, MAX); this.mPales ||= this.lot(pales(), mat, MAX); this.mCorps.castShadow = true;
    const d = Math.hypot(vers.x - de.x, vers.z - de.z), h = (c) => sol(c) + (this.e.modeles?.hauteur?.(c) || 0), aller = Math.max(1.5, Math.min(14, d / 3)); // (loin, vers une autre île : plus vite)
    const v = { de, vers, eau, t: 0, aller, y0: h(de) + 0.03, y1: h(vers) + (eau ? 0.9 : 0.55), haut: Math.max(VOL, h(de) + 0.6, h(vers) + 0.8), cap: Math.atan2(vers.x - de.x, vers.z - de.z), acc: 0 }; this.vols.push(v); return v;
  }
  /** La sirène d'une évacuation au-dessus des cases, pendant `duree` s. */
  sirene(cells, { duree = 14 } = {}) {
    if (!cells.length) return; const n = 12 * ONDES;
    this.mOndes ||= this.lot(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), n);
    for (const c of cells) if (this.sirenes.length < 12) this.sirenes.push({ c, y: sol(c) + (this.e.modeles?.hauteur?.(c) || 0.3) + 0.12, t: 0, duree });
  }
  /** Les feux de forêt (cases qui brûlent) et la forêt brûlée (cases noires) : l'état du moment, à redonner quand il change. */
  foret(feux, brulees) {
    this.enFeu = feux; const M = this.e.modeles, V = this.e.ville, bati = new Set(this.e.liaisons?.pavillons?.map(p => p.c)), voulues = new Set([...brulees, ...feux].filter(c => !bati.has(c) && !c.building && !c.road)); // (parmi les maisons d'une banlieue : les flammes seules)
    let change = false;
    for (const c of voulues) if (!this.noires.has(c)) { this.noires.set(c, 1); change = true; }
    for (const c of brulees) if (this.noires.get(c) === 1) { this.noires.set(c, 2); V?.defricher(c); M?.bruler?.(c, true); } // (tant qu'elle brûle, la forêt est debout)
    for (const [c, k] of [...this.noires]) if (!voulues.has(c)) { this.noires.delete(c); change = true; if (k === 2 && !c.building && !c.road) { this.e.vegetation?.populateCell(c, this.rng); if (V) V.arbres = true; M?.bruler?.(c, false); } }
    if (!change) return;
    const l = [...this.noires.keys()]; if (this.mSol && l.length > this.mSol.instanceMatrix.count) { this.e.scene.remove(this.mSol); this.mSol.dispose(); this.mSol = null; }
    if (!l.length && !this.mSol) return;
    this.mSol ||= this.lot(new THREE.CircleGeometry(0.94, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6), new THREE.MeshLambertMaterial({ color: 0x17120f, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), Math.max(32, l.length * 2));
    l.forEach((c, i) => this.mSol.setMatrixAt(i, _m.makeTranslation(c.x, sol(c) + 0.012, c.z))); this.mSol.count = l.length; this.mSol.visible = l.length > 0; this.mSol.instanceMatrix.needsUpdate = true;
  }

  update(dt, t) {
    const P = this.e.particles, R = () => Math.random() - 0.5;
    if (this.vols.length || this.mCorps?.visible) {
      let n = 0;
      for (let i = this.vols.length - 1; i >= 0; i--) { this.vols[i].t += dt; if (this.vols[i].t > 4 * POSE + 2 * this.vols[i].aller + SUR) this.vols.splice(i, 1); }
      for (const v of this.vols) { // monter, voler, descendre, rester, remonter, revenir, se poser
        let u = v.t, k, y, tangage = 0, cap = v.cap; const { aller: A, y0, y1, haut } = v;
        if (u < POSE) { k = 0; y = y0 + (haut - y0) * doux(u / POSE); }
        else if ((u -= POSE) < A) { k = doux(u / A); y = haut; tangage = 0.22 * Math.sin(Math.PI * u / A); }
        else if ((u -= A) < POSE) { k = 1; y = haut + (y1 - haut) * doux(u / POSE); }
        else if ((u -= POSE) < SUR) { k = 1; y = y1 + Math.sin(u * 2) * 0.02; cap += Math.PI * doux(u / SUR); if (v.eau && P) for (v.acc += dt * 45; v.acc >= 1; v.acc--) P.emit('bounce', v.vers.x + R() * 0.25, y - 0.05, v.vers.z + R() * 0.25, R(), -2, R()); }
        else if ((u -= SUR) < POSE) { k = 1; y = y1 + (haut - y1) * doux(u / POSE); cap += Math.PI; }
        else if ((u -= POSE) < A) { k = 1 - doux(u / A); y = haut; tangage = 0.22 * Math.sin(Math.PI * u / A); cap += Math.PI; }
        else { k = 0; y = haut + (y0 - haut) * doux(Math.min(1, (u - A) / POSE)); cap += Math.PI; }
        _p.set(v.de.x + (v.vers.x - v.de.x) * k, y, v.de.z + (v.vers.z - v.de.z) * k);
        _m.compose(_p, _q.setFromEuler(_e.set(tangage, cap, 0)), _s.setScalar(TAILLE)); this.mCorps.setMatrixAt(n, _m);
        _p.y += 0.1 * TAILLE; this.mPales.setMatrixAt(n++, _m.compose(_p, _q.setFromEuler(_e.set(tangage, t * 27 + n, 0)), _s));
      }
      for (const m of [this.mCorps, this.mPales]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
    }
    if (this.sirenes.length || this.mOndes?.visible) {
      let n = 0; const m = this.mOndes;
      for (let i = this.sirenes.length - 1; i >= 0; i--) { const s = this.sirenes[i]; s.t += dt; if (s.t > s.duree) { this.sirenes.splice(i, 1); continue; }
        for (let j = 0; j < ONDES; j++) { const k = (s.t * 0.55 + j / ONDES) % 1, r = 0.12 + 0.85 * k; m.setMatrixAt(n, _m.makeScale(r, 1, r).setPosition(s.c.x, s.y, s.c.z)); m.setColorAt(n++, _c.setRGB(1.5, 0.22, 0.1).multiplyScalar((1 - k) * Math.min(1, k * 6, s.duree - s.t))); } }
      m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (this.enFeu.length && P) for (this.acc += dt * 65 * this.enFeu.length; this.acc >= 1; this.acc--) { // (des flammes dans les arbres ; une fumée légère que pousse le vent)
      const c = this.enFeu[Math.floor(Math.random() * this.enFeu.length)], a = Math.random() * 6.283, r = 0.75 * Math.sqrt(Math.random()), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = sol(c) + 0.12 + Math.random() * 0.2;
      const h = Math.random(); P.emit(h < 0.85 ? 'flamme' : h < 0.93 ? 'ember' : h < 0.985 ? 'smoke_q' : 'dark', x, y, z);
    }
  }
}

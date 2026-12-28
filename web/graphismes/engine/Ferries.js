// ─────────────────────────────────────────────────────────────
//  Ferries : des navettes maritimes entre deux cases côtières (deux ports, souvent sur deux îles de l'archipel).
//  set([[iA, iB], …]) : un ferry par lien (index de cases dans e.grid.cells), qui fait l'aller-retour par la mer avec un arrêt à quai
//  à chaque bout ; vider() les retire. Sans effet tant qu'on ne l'appelle pas.
//  Le trajet : le plus court chemin de case d'eau en case d'eau (h < 0), puis tendu en lignes droites tant qu'elles restent sur l'eau,
//  lissé en courbe. Ferry « double-bout » (symétrique avant / arrière) : il repart dans l'autre sens sans faire demi-tour.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';

const BLANC = 0xf6f6f2, COQUE = 0x1f3f7a, VITRE = 0x2a3442, LUM = 0xfff0c8;
const VITESSE = 1.3, ESCALE = 4; // unités de carte par seconde ; secondes à quai

/** Le ferry, avant en ±z (les deux bouts pareils) : coque bleue, pont-garage blanc et ses portes, deux ponts à baies, cheminée. */
function ferryGeo() {
  const L = 1.1, W = 0.28;
  const body = geoDe(g => {
    g.box(W, 0.07, L * 0.82, COQUE, { y: -0.04 }); g.box(W, 0.07, L * 0.82, BLANC, { y: 0.03 });
    for (const s of [-1, 1]) { // les étraves, en pointe aux deux bouts
      g.cyl(W / 2, W / 2, 0.07, 4, COQUE, { y: -0.04, z: s * L * 0.41, sz: 1.3 }); g.cyl(W / 2, W / 2, 0.07, 4, BLANC, { y: 0.03, z: s * L * 0.41, sz: 1.3 });
      g.box(W * 0.6, 0.05, 0.01, 0x3a3d44, { y: 0.035, z: s * L * 0.41 });                        // la porte du garage
      g.box(W * 0.9, 0.012, 0.04, BLANC, { y: 0.17, z: s * L * 0.2 });                            // les ailerons de passerelle
    }
    g.box(W * 1.01, 0.012, L * 0.8, 0xd8433a, { y: 0.0 });                                         // le liseré rouge
    g.box(W * 0.86, 0.06, L * 0.56, BLANC, { y: 0.1 }); g.box(W * 0.7, 0.05, L * 0.4, BLANC, { y: 0.16 }); // les ponts passagers
    g.box(W * 0.88, 0.006, L * 0.58, 0xd8dce2, { y: 0.16 }); g.box(W * 0.72, 0.006, L * 0.42, 0xd8dce2, { y: 0.21 });
    g.cyl(0.04, 0.045, 0.12, 10, BLANC, { y: 0.2, sx: 0.7 }); g.cyl(0.042, 0.042, 0.03, 10, COQUE, { y: 0.3, sx: 0.7 }); // la cheminée
    g.cyl(0.004, 0.004, 0.1, 4, 0x8a8f99, { y: 0.215, z: 0.12 }); g.box(0.06, 0.006, 0.01, 0x8a8f99, { y: 0.3, z: 0.12 }); // le mât radar
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) g.box(0.03, 0.02, 0.07, 0xf07a2e, { x: s * W * 0.45, y: 0.135, z: -0.12 + k * 0.12 }); // les canots
  });
  const win = geoDe(g => { g.box(W * 0.87, 0.022, L * 0.5, LUM, { y: 0.12 }); g.box(W * 0.71, 0.02, L * 0.34, LUM, { y: 0.175 }); for (const s of [-1, 1]) g.box(W * 0.6, 0.02, 0.006, VITRE, { y: 0.18, z: s * L * 0.2 }); });
  return { body, win };
}

export class Ferries {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'ferries'; engine.scene.add(this.group);
    this.liste = [];
  }

  /** Un ferry par lien [iA, iB, { cle, n, v }] (index de cases côtières de e.grid.cells ; en option : de quoi le retrouver, n ferries, vitesse v) ; remplace les précédents. Rend le nombre de ferries posés
   *  (un lien sans chemin par la mer, entre deux lacs par exemple, est ignoré). */
  set(liens) {
    this.vider();
    const G = this.e.grid; if (!G) return 0;
    const B = this.e.buildings, body = B?.bodyMat.userData.plain || B?.bodyMat || new THREE.MeshLambertMaterial({ vertexColors: true }), winM = B?.winMat || body;
    this.geo ||= ferryGeo();
    for (const [iA, iB, { cle, n = 1, v = 1 } = {}] of liens || []) {
      const pts = route(G, G.cells[iA], G.cells[iB]); if (!pts) continue;
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
      const L = curve.getLength();
      for (let j = 0; j < n; j++) {
        const g = new THREE.Group(), b = new THREE.Mesh(this.geo.body, body); b.castShadow = true; b.receiveShadow = true;
        g.add(b, new THREE.Mesh(this.geo.win, winM)); this.group.add(g);
        this.liste.push({ curve, L, cle, v, u: j % 2, dir: j % 2 ? -1 : 1, wait: ESCALE * (this.liste.length % 2 ? 0.3 : 1), g }); // (ils ne partent pas tous ensemble ; deux ferries : un de chaque port)
      }
    }
    this.update(0, 0);
    return this.liste.length;
  }

  /** Retire tous les ferries. */
  vider() { for (const f of this.liste) this.group.remove(f.g); this.liste = []; }

  update(dt, t) {
    const lvl = this.e.waterLevel || 0, P = this.e.particles;
    for (const f of this.liste) {
      if (f.wait > 0) f.wait -= dt;
      else {
        const d = Math.min(f.u, 1 - f.u) * f.L, v = VITESSE * f.v * Math.min(1, Math.max(0.2, d / 1.5)); // il ralentit en approchant du quai
        f.u += f.dir * v * dt / f.L;
        if (f.u >= 1 || f.u <= 0) { f.u = f.u >= 1 ? 1 : 0; f.dir *= -1; f.wait = ESCALE; }
      }
      const p = f.curve.getPointAt(f.u), tg = f.curve.getTangentAt(f.u);
      f.g.position.set(p.x, lvl + Math.sin(t * 1.1 + f.L) * 0.012, p.z);
      f.g.rotation.set(Math.sin(t * 0.8 + f.L) * 0.015, Math.atan2(tg.x, tg.z), 0);
      if (P && f.wait <= 0 && Math.random() < 0.7) { // le sillage : l'écume derrière la poupe (selon le sens de marche), qui s'écarte en V
        const hx = tg.x * f.dir, hz = tg.z * f.dir, s = Math.random() < 0.5 ? -1 : 1;
        P.emit('foam', p.x - hx * 0.6 + hz * 0.1 * s, lvl + 0.02, p.z - hz * 0.6 - hx * 0.1 * s, -hx * 0.15 + hz * 0.16 * s, 0, -hz * 0.15 - hx * 0.16 * s);
      }
    }
  }
}

/** Le trajet par la mer de la case côtière A à la case côtière B : [[x, z], …] du quai de A au quai de B, ou null.
 *  Plus court chemin de case d'eau en case d'eau (largeur d'abord), puis tendu : on saute aux points les plus loin encore visibles
 *  en ligne droite sur l'eau. shortcut: le lissage final (Catmull-Rom) peut mordre un peu sur un cap très pointu ; passer à un
 *  lissage contrôlé (échantillons testés) si ça se voit. */
export function route(G, A, B) {
  if (!A || !B || A === B) return null;
  const eau = (c) => c && c.h < 0, quai = (c) => c.n.filter(eau);
  const dA = eau(A) ? [A] : quai(A), dB = new Set(eau(B) ? [B] : quai(B));
  if (!dA.length || !dB.size) return null;
  const prev = new Int32Array(G.cells.length).fill(-2), file = [];
  for (const c of dA) { prev[c.i] = -1; file.push(c); }
  let fin = null;
  for (let k = 0; k < file.length && !fin; k++) for (const n of file[k].n) if (eau(n) && prev[n.i] === -2) { prev[n.i] = file[k].i; file.push(n); if (dB.has(n)) { fin = n; break; } }
  if (!fin && dA.some(c => dB.has(c))) fin = dA.find(c => dB.has(c));
  if (!fin) return null;
  const chemin = []; for (let c = fin; c; c = prev[c.i] >= 0 ? G.cells[prev[c.i]] : null) chemin.unshift(c);
  const bord = (cote, w) => [cote.x + (w.x - cote.x) * 0.8, cote.z + (w.z - cote.z) * 0.8]; // à quai : la coque juste au large de la case du port
  const pts = [eau(A) ? [A.x, A.z] : bord(A, chemin[0]), ...chemin.map(c => [c.x, c.z]), eau(B) ? [B.x, B.z] : bord(B, chemin[chemin.length - 1])];
  // tendre le chemin : une ligne droite est bonne si ses points (et un peu de chaque côté, pour la coque) sont sur l'eau (ou dans les cases des deux ports)
  const libre = ([x0, z0], [x1, z1]) => {
    const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / (L || 1), nz = (x1 - x0) / (L || 1);
    for (let d = 0; d <= L; d += 0.25) for (const o of [-0.3, 0, 0.3]) { const c = G.at(x0 + (x1 - x0) * d / L + nx * o, z0 + (z1 - z0) * d / L + nz * o); if (c !== A && c !== B && !eau(c)) return false; }
    return true;
  };
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !libre(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
  if (out.length === 2) out.splice(1, 0, [(out[0][0] + out[1][0]) / 2, (out[0][1] + out[1][1]) / 2]); // (Catmull-Rom veut trois points pour une belle tangente)
  return out;
}

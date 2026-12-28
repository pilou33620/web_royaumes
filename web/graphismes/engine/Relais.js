// ─────────────────────────────────────────────────────────────
//  Parkings relais : un petit silo de voitures et son totem P+R, au bord de la case d'une gare ou d'un pôle de transports.
//  set([indices de cases]) : un parking par case ; un seul InstancedMesh, rien par image. Le côté choisi : loin des routes et des bâtiments voisins, entre la rue qui fait le tour du quartier et le bord de la case.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { geoDe } from './models.js';

const BLEU = 0x2f7fd0, DALLE = 0xd9d5cc, AUTOS = [0xe0503a, 0x3a6fd8, 0xf2f0ea, 0xf2b033, 0x2f3446, 0x3fa86b];
/** Le parking, l'entrée vers +z : une cour, trois étages ouverts pleins de voitures, la rampe, le totem. */
const parking = () => geoDe(g => {
  g.box(0.25, 0.004, 0.13, 0x8b8780, {}); g.box(0.25, 0.03, 0.13, 0xb8b2a6, { y: -0.03 }); // (son socle : le terrain est plus bas que le quartier)
  for (let k = 0; k < 3; k++) {
    g.box(0.17, 0.006, 0.09, DALLE, { x: -0.02, y: 0.004 + k * 0.032, z: -0.012 }); g.box(0.172, 0.008, 0.003, BLEU, { x: -0.02, y: 0.01 + k * 0.032, z: 0.033 });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.box(0.02, 0.012, 0.03, AUTOS[(i * 2 + k + (s > 0 ? 3 : 0)) % 6], { x: -0.086 + i * 0.033, y: 0.01 + k * 0.032, z: -0.012 + s * 0.023 });
  }
  for (const x of [-0.102, 0.062]) for (const z of [-0.054, 0.03]) g.box(0.007, 0.07, 0.007, 0xb8b4ac, { x, y: 0.004, z });
  g.cyl(0.026, 0.026, 0.078, 12, 0xc4c0b8, { x: 0.092, y: 0.004, z: -0.02 }); g.cyl(0.028, 0.028, 0.006, 12, BLEU, { x: 0.092, y: 0.08, z: -0.02 });
  g.box(0.008, 0.15, 0.008, 0x5a6270, { x: 0.095, y: 0.004, z: 0.045 }); // le totem : un panneau bleu, le P blanc des deux côtés
  for (const s of [-1, 1]) { const z = 0.045 + s * 0.006; g.box(0.06, 0.06, 0.006, BLEU, { x: 0.095, y: 0.13, z: 0.045 }); g.box(0.008, 0.042, 0.004, 0xffffff, { x: 0.095 - s * 0.012, y: 0.139, z }); for (const y of [0.174, 0.156]) g.box(0.024, 0.007, 0.004, 0xffffff, { x: 0.095, y, z }); g.box(0.007, 0.025, 0.004, 0xffffff, { x: 0.095 + s * 0.012, y: 0.156, z }); }
});

export class Relais {
  constructor(engine) { this.e = engine; this.group = new THREE.Group(); this.group.name = 'relais'; engine.scene.add(this.group); }
  set(cases) {
    for (const o of [...this.group.children]) { this.group.remove(o); o.dispose(); }
    const G = this.e.grid; if (!cases.length || !G) return;
    const B = this.e.buildings, m = new THREE.InstancedMesh(this.geo ||= parking(), B.bodyMat.userData.plain || B.bodyMat, cases.length), O = new THREE.Object3D(); m.castShadow = m.receiveShadow = true;
    cases.forEach((i, n) => {
      const c = G.cells[i], gene = (v) => (!v ? 0 : v.road ? 2 : v.building || v.rail ? 3 : v.h < 0 ? 0.5 : 0); let k = 0, best = 9;
      for (let j = 0; j < 6; j++) if (gene(c.n[j]) < best) { best = gene(c.n[j]); k = j; }
      const a = k * Math.PI / 3, ux = Math.cos(a), uz = Math.sin(a), d = 0.816, w = 0.25; // (d : du centre vers le côté k ; w : le long du côté, à l'écart de la rue qui sort en son milieu)
      O.position.set(c.x + ux * d - uz * w, c.h + 0.028, c.z + uz * d + ux * w); O.rotation.y = -a - Math.PI / 2; O.scale.setScalar(0.78); O.updateMatrix(); m.setMatrixAt(n, O.matrix); // (la façade vers le quartier)
    });
    this.group.add(m);
  }
}

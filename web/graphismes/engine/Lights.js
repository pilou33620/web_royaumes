// ─────────────────────────────────────────────────────────────
//  Halos de lumière au sol la nuit : sous les lampadaires et autour des bâtiments.
//  Disques additifs instanciés (pas de vraies lumières : léger pour le téléphone).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';
import { CATALOG } from './Buildings.js';

const WARM = new THREE.Color(1.0, 0.68, 0.36);
const POOL = {
  ville: { r: 0.85, c: WARM, k: 0.4 }, industrie: { r: 0.85, c: new THREE.Color(1.0, 0.6, 0.3), k: 0.42 },
  science: { r: 0.8, c: new THREE.Color(0.6, 0.85, 1.0), k: 0.6 }, energie: { r: 0.75, c: new THREE.Color(1.0, 0.7, 0.45), k: 0.5 },
  agri: { r: 0.7, c: WARM, k: 0.35 },
};
const SPECIAL = { serre: new THREE.Color(0.75, 0.4, 1.0), reacteur: new THREE.Color(1.0, 0.45, 0.8), solaire: null, eolienne: null, champ: null, pivot: null, verger: null };

export class LightPools {
  constructor(engine) {
    this.e = engine;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uNight: U.uNight },
      vertexShader: `varying vec2 vUv; varying vec3 vCol;
        void main(){ vUv = uv; vCol = vec3(1.0);
          #ifdef USE_INSTANCING_COLOR
            vCol = instanceColor;
          #endif
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uNight; varying vec2 vUv; varying vec3 vCol;
        void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 1.8) * smoothstep(0.15, 0.6, uNight);
          if (a < 0.003) discard; gl_FragColor = vec4(vCol * a, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -3,
    });
    this.geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.mesh = null;
    this.extra = []; // halos donnés par un jeu : { x, y, z, r, c (THREE.Color), k }
    const re = () => { this.dirty = true; };
    engine.on('roads', re); engine.on('buildings', re);
  }

  /** Les halos d'un jeu (bâtiments qui ne sont pas au catalogue du moteur) : { x, y, z, r, c, k }. */
  setExtra(list) { this.extra = list; this.dirty = true; }

  rebuild() {
    this.dirty = false;
    if (this.mesh) { this.e.scene.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
    const src = [...this.extra];
    for (const l of this.e.roads?.lamps || []) src.push({ x: l.x + Math.sin(l.ry) * 0.08, y: l.y + 0.012, z: l.z + Math.cos(l.ry) * 0.08, r: l.r || 0.42, c: WARM, k: l.k || 1 });
    for (const it of this.e.buildings?.items.values() || []) {
      const def = CATALOG[it.type]; const sp = SPECIAL[it.type];
      if (sp === null || (def.cat === 'quartiers' && it.variant > 2) || it.eteint) continue; // (chantier, ruine, friche : pas âme qui vive)
      const P = POOL[def.cat] || POOL.ville;
      src.push({ x: it.cell.x, y: it.cell.h + 0.042, z: it.cell.z, r: P.r, c: sp || P.c, k: P.k });
    }
    if (!src.length) return;
    const im = new THREE.InstancedMesh(this.geo, this.mat, src.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    src.forEach((o, i) => { m4.compose(p.set(o.x, o.y, o.z), q, s.set(o.r, 1, o.r)); im.setMatrixAt(i, m4); im.setColorAt(i, col.copy(o.c).multiplyScalar(o.k)); });
    im.frustumCulled = false; im.renderOrder = 4;
    this.mesh = im;
    this.e.scene.add(im);
  }

  update() {
    if (this.dirty) this.rebuild();
    if (this.mesh) this.mesh.visible = U.uNight.value > 0.1;
  }
}

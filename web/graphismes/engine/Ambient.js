// ─────────────────────────────────────────────────────────────
//  Vie ambiante : vols d'oiseaux (le jour), pollen doré dans l'air, lucioles la nuit.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U } from './shared.js';
import { makeRng } from './noise.js';
import { Geo } from './models.js';

const clampB = (d) => Math.min(Math.max(d * 0.7, 5), 14); // rayon de la zone peuplée de bêtes
const _roll = new THREE.Quaternion(), _Z = new THREE.Vector3(0, 0, 1), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
// objets de travail de update (ni objet ni fonction créés à chaque image)
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

function glowPoints(n, color) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), alpha = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uScale: { value: 500 }, uSize: { value: 0.05 } },
    vertexShader: `attribute float aAlpha; uniform float uScale, uSize; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * uScale / -mv.z, 1.0, 10.0); vA = aAlpha; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 6;
  return { pts, pos, alpha, n, seed: Float32Array.from({ length: n * 4 }, Math.random) };
}

export class Ambient {
  constructor(engine) {
    this.e = engine;
    this.enabled = true;
    this.echelleFaune = 1; // la taille des bêtes des forêts (un jeu aux villes miniatures la réduit)
    // Oiseaux : quatre espèces (un vol chacune), chacune en trois pièces instanciées (corps, aile gauche, aile droite) ;
    // les ailes battent en tournant à l'épaule et se figent par moments (vol plané), l'oiseau s'incline dans le virage
    this.perFlock = 7;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const tri = (pts) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    // forme d'aile : [x, z] de l'épaule vers la pointe ; pointe : couleur au-delà de |x| > xp
    const AILE = {
      longue: [[0.006, 0.012], [0.03, 0.012], [0.058, -0.004], [0.072, -0.016], [0.05, -0.016], [0.006, -0.012]],
      digitee: [[0.006, 0.012], [0.032, 0.014], [0.056, 0.008], [0.064, -0.006], [0.05, -0.018], [0.006, -0.014]],
      faux: [[0.005, 0.01], [0.03, 0.006], [0.07, -0.022], [0.026, -0.008], [0.005, -0.008]],
      courte: [[0.006, 0.012], [0.026, 0.012], [0.046, 0.002], [0.05, -0.01], [0.006, -0.012]],
    };
    const ESPECES = [
      { nom: 'goéland', corps: 0xf2f0ea, tete: 0xf6f4ee, bec: 0xf0a63a, queue: 0xd9dcdf, aile: 0xc9ced4, pointe: 0x2b2833, xp: 0.045, forme: 'longue', taille: 1.6, battF: 9, plane: 1 },
      { nom: 'corbeau', corps: 0x24222a, tete: 0x1c1b22, bec: 0x3a3840, queue: 0x1c1b22, aile: 0x2a2831, pointe: 0x16151b, xp: 0.05, forme: 'digitee', taille: 1.5, battF: 7, plane: 0.6 },
      { nom: 'hirondelle', corps: 0xf1ece4, tete: 0x23305a, bec: 0x222222, queue: 0x23305a, aile: 0x26335f, pointe: 0x1a2244, xp: 0.06, forme: 'faux', taille: 1.1, battF: 14, plane: 0.8, fourche: true },
      { nom: 'canard', corps: 0x8a6a4e, tete: 0x2f6b3a, bec: 0xe2c23a, queue: 0x4a4a4a, aile: 0x9c8a74, pointe: 0x3b4f8f, xp: 0.032, forme: 'courte', taille: 1.4, battF: 13, plane: 0 },
    ];
    this.especes = ESPECES.map(E => {
      const corps = new Geo()
        .ball(1, E.corps, { sx: 0.011, sy: 0.01, sz: 0.032 }, 1)
        .ball(0.009, E.tete, { y: 0.004, z: 0.03 }, 1)
        .cone(0.003, 0.012, 4, E.bec, { y: 0.004, z: 0.039, rx: Math.PI / 2 })
        .add(tri(E.fourche ? [0, 0.002, -0.02, -0.014, 0.001, -0.058, 0, 0.001, -0.036, 0, 0.002, -0.02, 0, 0.001, -0.036, 0.014, 0.001, -0.058]
          : [0, 0.002, -0.02, -0.012, 0.001, -0.045, 0.012, 0.001, -0.045]), E.queue); // queue (fourchue pour l'hirondelle)
      const aile = (sx) => {
        const P = AILE[E.forme].map(([x, z]) => [x * sx, 0, z]), t = [];
        for (let k = 1; k < P.length - 1; k++) t.push(...P[0], ...P[k], ...P[k + 1]);
        return new Geo().add(tri(t), (x) => Math.abs(x) > E.xp ? E.pointe : E.aile).build();
      };
      const m = { E, corps: new THREE.InstancedMesh(corps.build(), mat, this.perFlock), ailes: [aile(-1), aile(1)].map(g => new THREE.InstancedMesh(g, mat, this.perFlock)) };
      for (const x of [m.corps, ...m.ailes]) { x.frustumCulled = false; engine.scene.add(x); }
      return m;
    });
    this.nFlocks = this.especes.length;
    const rng = makeRng('oiseaux');
    this.flocks = Array.from({ length: this.nFlocks }, () => ({ ph: rng() * 6.28, r: 3 + rng() * 4, h: 2.5 + rng() * 2.5, sp: 0.22 + rng() * 0.15, ox: (rng() - 0.5) * 16, oz: (rng() - 0.5) * 16 }));
    this.off = Array.from({ length: this.nFlocks * this.perFlock }, (_, i) => { const k = i % this.perFlock; return { x: (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.28, z: -Math.ceil(k / 2) * 0.24, ph: rng() * 6.28 }; });
    // Pollen et lucioles
    this.pollen = glowPoints(320, new THREE.Color(1.0, 0.9, 0.6));
    this.flies = glowPoints(180, new THREE.Color(1.7, 2.3, 0.6));
    this.flies.pts.material.uniforms.uSize.value = 0.07;
    engine.scene.add(this.pollen.pts, this.flies.pts);
    this.flyBase = null;
    // Faune des forêts : cerfs et biches, sangliers, renards, lapins, posés sur les cases de forêt autour du point visé
    const q4 = (g, c, y, h, w, d) => { for (const [x, z] of [[-w, d], [w, d], [-w, -d], [w, -d]]) g.box(0.005, h, 0.005, c, { x, z }); return g; };
    const BETES = {
      cerf: { n: 10, v: 0.1, g: q4(new Geo(), 0x5a3a22, 0, 0.032, 0.007, 0.018).box(0.018, 0.02, 0.05, 0x8a5a34, { y: 0.03 }).box(0.01, 0.026, 0.012, 0x8a5a34, { y: 0.042, z: 0.026, rx: -0.5 })
        .box(0.011, 0.011, 0.02, 0x7a4e2c, { y: 0.062, z: 0.036 }).box(0.012, 0.008, 0.008, 0xf1e6d2, { y: 0.034, z: -0.026 })
        .box(0.002, 0.03, 0.002, 0xd9c8a6, { x: -0.006, y: 0.068, z: 0.034, rz: 0.4 }).box(0.002, 0.03, 0.002, 0xd9c8a6, { x: 0.006, y: 0.068, z: 0.034, rz: -0.4 })
        .box(0.002, 0.014, 0.002, 0xd9c8a6, { x: -0.012, y: 0.08, z: 0.034, rx: 0.6 }).box(0.002, 0.014, 0.002, 0xd9c8a6, { x: 0.012, y: 0.08, z: 0.034, rx: 0.6 }) },
      biche: { n: 20, v: 0.1, g: q4(new Geo(), 0x6a4a30, 0, 0.028, 0.006, 0.016).box(0.015, 0.017, 0.042, 0xb07a4a, { y: 0.026 }).box(0.009, 0.022, 0.01, 0xb07a4a, { y: 0.036, z: 0.022, rx: -0.5 })
        .box(0.009, 0.009, 0.017, 0xa06c40, { y: 0.052, z: 0.03 }).cone(0.003, 0.008, 4, 0xa06c40, { x: -0.004, y: 0.058, z: 0.027 }).cone(0.003, 0.008, 4, 0xa06c40, { x: 0.004, y: 0.058, z: 0.027 })
        .box(0.01, 0.007, 0.006, 0xf1e6d2, { y: 0.03, z: -0.022 }) },
      sanglier: { n: 24, v: 0.14, g: q4(new Geo(), 0x2a211c, 0, 0.016, 0.008, 0.015).box(0.022, 0.024, 0.046, 0x4a3a30, { y: 0.012 }).box(0.014, 0.008, 0.03, 0x2f2620, { y: 0.034, z: 0.002 })
        .box(0.016, 0.016, 0.018, 0x3d3029, { y: 0.012, z: 0.03, rx: 0.35 }).box(0.008, 0.007, 0.006, 0x8a6a62, { y: 0.01, z: 0.042 })
        .box(0.002, 0.006, 0.002, 0xf4efe2, { x: -0.005, y: 0.014, z: 0.04, rx: -0.5 }).box(0.002, 0.006, 0.002, 0xf4efe2, { x: 0.005, y: 0.014, z: 0.04, rx: -0.5 }) },
      renard: { n: 10, v: 0.2, g: q4(new Geo(), 0x2a201a, 0, 0.014, 0.005, 0.013).box(0.011, 0.012, 0.034, 0xd2692a, { y: 0.013 }).box(0.008, 0.004, 0.024, 0xf2ebe0, { y: 0.012 })
        .box(0.011, 0.01, 0.012, 0xd2692a, { y: 0.02, z: 0.021 }).box(0.005, 0.005, 0.01, 0xd2692a, { y: 0.019, z: 0.031 }).box(0.003, 0.003, 0.003, 0x1a1414, { y: 0.021, z: 0.036 })
        .cone(0.0035, 0.009, 4, 0xc05a22, { x: -0.0035, y: 0.029, z: 0.019 }).cone(0.0035, 0.009, 4, 0xc05a22, { x: 0.0035, y: 0.029, z: 0.019 })
        .ball(1, 0xd2692a, { y: 0.016, z: -0.03, sx: 0.006, sy: 0.006, sz: 0.016, rx: 0.3 }).ball(0.005, 0xf6f1e8, { y: 0.011, z: -0.045 }) },
      lapin: { n: 24, v: 0.25, g: new Geo().ball(1, 0x8b7a66, { y: 0.009, sx: 0.008, sy: 0.008, sz: 0.011 }, 1).ball(0.006, 0x8b7a66, { y: 0.016, z: 0.01 }, 1)
        .box(0.003, 0.012, 0.002, 0x9a8a76, { x: -0.002, y: 0.02, z: 0.008, rx: -0.3 }).box(0.003, 0.012, 0.002, 0x9a8a76, { x: 0.002, y: 0.02, z: 0.008, rx: -0.3 })
        .ball(0.0035, 0xf6f3ee, { y: 0.011, z: -0.012 }) },
    };
    const matB = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.betes = Object.entries(BETES).map(([nom, b]) => { const m = new THREE.InstancedMesh(b.g.build(), matB, b.n); m.count = 0; m.frustumCulled = false; m.castShadow = true; engine.scene.add(m); return { nom, m, v: b.v, liste: [] }; });
    this.fauneBase = null;
  }

  /** Répartit des groupes d'animaux sur les cases de forêt autour du point visé (une famille de cerfs, une harde de sangliers, un renard ou des lapins par case). */
  seedFaune() {
    const grid = this.e.grid, rig = this.e.rig; if (!grid) return;
    const B = clampB(rig.dist), rng = makeRng('faune'), par = Object.fromEntries(this.betes.map(b => [b.nom, b]));
    for (const b of this.betes) b.liste.length = 0;
    const vues = new Set();
    for (let k = 0; k < 400; k++) {
      const c = grid.at(rig.target.x + (rng() * 2 - 1) * B, rig.target.z + (rng() * 2 - 1) * B);
      if (!c || vues.has(c) || c.biome !== 'forest' || c.building || c.road || c.river || c.h < 0) continue;
      vues.add(c);
      const r = rng(), groupe = r < 0.3 ? ['cerf', 'biche', 'biche'] : r < 0.55 ? ['sanglier', 'sanglier', 'sanglier'] : r < 0.75 ? ['renard'] : ['lapin', 'lapin'];
      const p = c, a = rng() * 6.28;
      groupe.forEach((esp, j) => {
        const b = par[esp]; if (b.liste.length >= b.m.instanceMatrix.count) return;
        b.liste.push({ x: p.x + (rng() - 0.5) * 0.5, z: p.z + (rng() - 0.5) * 0.5, y: c.h, dx: Math.cos(a + j * 0.3), dz: Math.sin(a + j * 0.3), ph: rng() * 6.28, s: esp === 'biche' && j === 2 ? 0.7 : 1 });
      });
    }
    this.fauneBase = rig.target.clone(); this.fauneDist = rig.dist;
  }

  /** Place les lucioles au-dessus des cases végétalisées autour du point visé. */
  seedFlies() {
    const grid = this.e.grid, rig = this.e.rig; if (!grid) return;
    const B = Math.min(rig.dist * 0.6, 26);
    const green = ['forest', 'meadow', 'grass', 'jungle', 'marsh', 'tundra'];
    const F = this.flies;
    for (let i = 0; i < F.n; i++) {
      let x = 0, z = 0, y = -50;
      for (let t = 0; t < 6; t++) {
        x = rig.target.x + (Math.random() * 2 - 1) * B; z = rig.target.z + (Math.random() * 2 - 1) * B;
        const c = grid.at(x, z);
        if (c && green.includes(c.biome) && !c.building) { y = Math.max(c.h, 0) + 0.15; break; }
      }
      F.seed[i * 4] = x; F.seed[i * 4 + 1] = y; F.seed[i * 4 + 2] = z;
    }
    this.flyBase = rig.target.clone(); this.flyDist = rig.dist;
  }

  update(dt, t) {
    const e = this.e, rig = e.rig, A = e.ambiance?.s, W = e.weather?.s;
    const night = A ? A.night : 0, wet = W ? Math.max(W.rain, W.snow, W.hail, W.dust) : 0;
    const on = this.enabled;
    // ── Oiseaux (jour, temps calme)
    const birdsOn = on && night < 0.6 && wet < 0.4 && (W ? W.wind < 0.85 : true);
    for (const S of this.especes) S.corps.visible = S.ailes[0].visible = S.ailes[1].visible = birdsOn;
    if (birdsOn) {
      const m4 = _m4, q = _q, p = _p, s = _s, up = _up;
      const scale = 0.55 + rig.dist / 110;
      let i = 0;
      for (let fi = 0; fi < this.flocks.length; fi++) {
        const f = this.flocks[fi], S = this.especes[fi], E = S.E;
        const a = t * f.sp + f.ph;
        const cx = rig.target.x + f.ox + Math.cos(a) * f.r, cz = rig.target.z + f.oz + Math.sin(a) * f.r;
        const hx = -Math.sin(a), hz = Math.cos(a);
        for (let k = 0; k < this.perFlock; k++, i++) {
          const o = this.off[i];
          const rx = o.x * scale, rz = o.z * scale;
          p.set(cx + rx * hz + rz * hx, f.h + Math.sin(t * 0.8 + o.ph) * 0.2 + rig.dist * 0.02, cz - rx * hx + rz * hz);
          q.setFromAxisAngle(up, Math.atan2(hx, hz)).multiply(_roll.setFromAxisAngle(_Z, -0.28)); // cap, et penché vers l'intérieur du virage
          m4.compose(p, q, s.setScalar(scale * E.taille));
          S.corps.setMatrixAt(k, m4);
          // battement : par rafales, puis ailes tendues en vol plané
          const plane = E.plane * Math.max(0, Math.sin(t * 0.35 + o.ph * 3)), batt = Math.sin(t * E.battF + o.ph) * 0.65 * (1 - plane) + 0.12;
          for (let d = 0; d < 2; d++) { _m.makeRotationZ(d ? batt : -batt); S.ailes[d].setMatrixAt(k, _m2.multiplyMatrices(m4, _m)); }
        }
        S.corps.instanceMatrix.needsUpdate = S.ailes[0].instanceMatrix.needsUpdate = S.ailes[1].instanceMatrix.needsUpdate = true;
      }
    }
    // ── Faune des forêts (le jour, de près)
    const fauneOn = on && night < 0.7 && rig.dist < 30;
    for (const b of this.betes) b.m.visible = fauneOn;
    if (fauneOn) {
      if (!this.fauneBase || this.fauneBase.distanceTo(rig.target) > clampB(rig.dist) * 0.4 || Math.abs(this.fauneDist - rig.dist) > rig.dist * 0.5) this.seedFaune();
      const m4 = _m4, q = _q, p = _p, s = _s, up = _up;
      for (const b of this.betes) {
        for (let i = 0; i < b.liste.length; i++) {
          const o = b.liste[i];
          // va-et-vient avec des haltes (pour brouter) ; le lapin bondit, le renard trotte
          const w = t * b.v + o.ph, u = Math.sin(w - 0.6 * Math.sin(w)) * 0.22, sens = Math.cos(w - 0.6 * Math.sin(w)) >= 0 ? 1 : -1, marche = Math.abs(Math.cos(w - 0.6 * Math.sin(w)));
          const saut = b.nom === 'lapin' ? Math.abs(Math.sin(t * 9 + o.ph)) * 0.012 * marche : b.nom === 'renard' ? Math.abs(Math.sin(t * 12 + o.ph)) * 0.003 * marche : 0;
          p.set(o.x + o.dx * u, o.y + saut, o.z + o.dz * u);
          q.setFromAxisAngle(up, Math.atan2(o.dx * sens, o.dz * sens));
          m4.compose(p, q, s.setScalar(o.s * 2.2 * this.echelleFaune) /* à l'échelle stylisée des arbres */); b.m.setMatrixAt(i, m4);
        }
        b.m.count = b.liste.length; b.m.instanceMatrix.needsUpdate = true;
      }
    }
    const pxScale = e.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(e.camera.fov / 2)));
    // ── Pollen (jour, surtout aux heures dorées)
    const P = this.pollen;
    const hour = e.ambiance?.hour ?? 12;
    const golden = Math.max(0, 1 - Math.abs(hour - 17.5) / 3) + Math.max(0, 1 - Math.abs(hour - 7.5) / 2.5);
    const pollenK = on ? (1 - night) * (0.35 + golden * 0.65) * (1 - wet) : 0;
    P.pts.visible = pollenK > 0.02;
    if (P.pts.visible) {
      const B = Math.min(rig.dist * 0.55, 24), wind = W ? W.wind : 0.4, wa = W ? W.windDir : 0.6;
      for (let i = 0; i < P.n; i++) {
        const s0 = P.seed[i * 4], s1 = P.seed[i * 4 + 1], s2 = P.seed[i * 4 + 2], s3 = P.seed[i * 4 + 3];
        const L = 2 * B;
        const x = ((s0 * L + t * (0.2 + wind * 0.8) * Math.cos(wa) + Math.sin(t * 0.4 + s3 * 20) * 0.5) % L + L) % L - B;
        const z = ((s2 * L + t * (0.2 + wind * 0.8) * Math.sin(wa) + Math.cos(t * 0.35 + s3 * 17) * 0.5) % L + L) % L - B;
        P.pos[i * 3] = rig.target.x + x; P.pos[i * 3 + 1] = 0.4 + s1 * 3 + Math.sin(t * 0.6 + s0 * 30) * 0.2; P.pos[i * 3 + 2] = rig.target.z + z;
        P.alpha[i] = pollenK * (0.35 + 0.65 * Math.sin(t * 1.5 + s3 * 40) ** 2);
      }
      P.pts.geometry.attributes.position.needsUpdate = true; P.pts.geometry.attributes.aAlpha.needsUpdate = true;
      P.pts.material.uniforms.uScale.value = pxScale;
    }
    // ── Lucioles (nuit, près de la végétation)
    const F = this.flies;
    const fliesK = on ? Math.max(0, (night - 0.4) / 0.6) * (1 - wet) * (W ? 1 - W.frost : 1) : 0;
    F.pts.visible = fliesK > 0.02;
    if (F.pts.visible) {
      if (!this.flyBase || this.flyBase.distanceTo(rig.target) > rig.dist * 0.3 || Math.abs(this.flyDist - rig.dist) > rig.dist * 0.4) this.seedFlies();
      for (let i = 0; i < F.n; i++) {
        const bx = F.seed[i * 4], by = F.seed[i * 4 + 1], bz = F.seed[i * 4 + 2], s3 = F.seed[i * 4 + 3];
        F.pos[i * 3] = bx + Math.sin(t * 0.7 + s3 * 30) * 0.25; F.pos[i * 3 + 1] = by + 0.2 + Math.sin(t * 1.1 + s3 * 12) * 0.12; F.pos[i * 3 + 2] = bz + Math.cos(t * 0.6 + s3 * 25) * 0.25;
        const blink = Math.max(0, Math.sin(t * (1.5 + s3) + s3 * 50));
        F.alpha[i] = by < -10 ? 0 : fliesK * blink * blink;
      }
      F.pts.geometry.attributes.position.needsUpdate = true; F.pts.geometry.attributes.aAlpha.needsUpdate = true;
      F.pts.material.uniforms.uScale.value = pxScale;
    }
    void U;
  }
}

// ─────────────────────────────────────────────────────────────
//  Terrain : piliers hexagonaux (dessus biseauté + flancs blancs), eau, lave.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CORNERS, DIRS, SQRT3, hexToWorld } from './hex.js';
import { Reflector } from '../three/examples/jsm/objects/Reflector.js';
import { BIOMES } from './biomes.js';
import { makeRng, smoothstep } from './noise.js';
import { U, surfaceMaterial, NOISE_GLSL, ATMOS_PARS, atmosGLSL, EAU_GLSL, compacter, parSecteurs, avancer } from './shared.js';
import { textures } from './Textures.js';

const BOTTOM = -3.2;   // base des piliers en bordure de carte
const INNER = 0.93;    // rayon du dessus (le reste = liseré blanc aux ruptures de niveau)
const _c = new THREE.Color(), _c2 = new THREE.Color(), _coin = [0, 1, 2, 3, 4, 5].map(() => new THREE.Color()), _side = new THREE.Color(), _sideDark = new THREE.Color(), _rim = new THREE.Color(), _bas0 = new THREE.Color(), _bas1 = new THREE.Color(), _base = new THREE.Color(), _v2 = new THREE.Vector2(), _m4 = new THREE.Matrix4();
const REFLET = 0.5; // définition de la réflexion plane (niveau d'eau 2), en part de celle de l'image : un quart des pixels
const VERTS = new Set(['grass', 'meadow', 'forest', 'jungle', 'swamp']), SAISONS = { 0: [0xa59a78, 0.45], 1: [0xa6d860, 0.25], 3: [0xc8a050, 0.35] };
// 1 herbe · 2 sable · 3 terre craquelée · 4 roche · 5 neige · 6 boue/volcan
// Relief en terrasses (grid.terrasses) : flancs de roche à strates (bandes de STRATE, alignées sur toute la carte), liseré clair et chaud, pied ombré
const STRATE = 0.05, TONS = [1, 0.8, 0.93, 0.72, 1.08, 0.86], LISERE = new THREE.Color(0xf4ead6);
const ROCHE = { beach: 0xd6bb8e, desert: 0xd0a468, savanna: 0xa8664a, rock: 0x948e86, snow: 0xa29ea8, volcanic: 0x4e4654 };
const SOIL = { grass: 1, meadow: 1, forest: 1, jungle: 1, tundra: 1, beach: 2, desert: 2, shallow: 8, deep: 2, savanna: 3, rock: 4, snow: 5, marsh: 6, swamp: 6, volcanic: 7 };

/** Eau abritée (rivière, lac, anse) : une case d'eau avec beaucoup de terre à deux cases à la ronde. */
export function abrite(c) {
  if (c.h >= 0) return false;
  let t = 0, l = 0; for (const n of c.n) if (n) for (const m of n.n) if (m) { t++; if (m.h >= 0) l++; }
  return t > 0 && l / t > 0.42;
}

/** Petit constructeur de géométrie non indexée à couleurs par sommet (tampons Float32 qui doublent : des millions de sommets sur l'archipel). */
export class MeshBuilder {
  constructor() { this.n = 0; this.P = new Float32Array(2304); this.C = new Float32Array(2304); this.S = new Float32Array(768); this.soil = 0; }
  get p() { return this.P.subarray(0, 3 * this.n); } // (les positions posées ; p.length : vide ou non)
  tri(a, b, c, ca, cb = ca, cc = ca, expect = null) {
    if (expect) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * expect[0] + ny * expect[1] + nz * expect[2] < 0) { const t = b, tc = cb; b = c; c = t; cb = cc; cc = tc; }
    }
    let C = this.out, k = this.k; // (repeindre : les couleurs seules, à leur place)
    if (C) this.k += 9;
    else {
      k = 3 * this.n;
      if (k + 9 > this.P.length) { const g = (A) => { const B = new Float32Array(2 * A.length); B.set(A); return B; }; this.P = g(this.P); this.C = g(this.C); this.S = g(this.S); }
      const P = this.P, S = this.S, n = this.n; C = this.C;
      P[k] = a[0]; P[k + 1] = a[1]; P[k + 2] = a[2]; P[k + 3] = b[0]; P[k + 4] = b[1]; P[k + 5] = b[2]; P[k + 6] = c[0]; P[k + 7] = c[1]; P[k + 8] = c[2];
      S[n] = S[n + 1] = S[n + 2] = this.soil; this.n += 3;
    }
    C[k] = ca.r; C[k + 1] = ca.g; C[k + 2] = ca.b; C[k + 3] = cb.r; C[k + 4] = cb.g; C[k + 5] = cb.b; C[k + 6] = cc.r; C[k + 7] = cc.g; C[k + 8] = cc.b;
  }
  quad(a, b, c, d, ca, cb, cc, cd, expect) { // a-b-c-d dans l'ordre du contour
    this.tri(a, b, c, ca, cb, cc, expect);
    this.tri(a, c, d, ca, cc, cd, expect);
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P.subarray(0, 3 * n), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C.subarray(0, 3 * n), 3));
    g.setAttribute('aSoil', new THREE.Float32BufferAttribute(this.S.subarray(0, n), 1));
    g.computeVertexNormals(); // non indexé → normales de facettes (rendu low-poly)
    return g;
  }
}

export class Terrain {
  constructor(engine) {
    this.engine = engine;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    engine.scene.add(this.group);
    this.material = surfaceMaterial({ snow: true, roughness: 0.92, soil: true });
    textures(engine); // (textures procédurales selon engine.q.textures)
    this.brown = 0.8; // part d'eau brune dans les rivières, les lacs et les anses (0 : eau claire partout)
    this.season = 2; // 0 hiver (herbe jaunie), 1 printemps (vert tendre), 2 été, 3 automne (herbe rousse)
    this.waterUniforms = {
      uDepthTex: { value: null }, uExtent: { value: 40 }, uCenter: { value: new THREE.Vector2() },
      uDeep: { value: new THREE.Color(0x1d5fb0) }, uShallow: { value: new THREE.Color(0x5fd6d0) },
      uMud: { value: new THREE.Color(0x9a5236) }, uSky: { value: new THREE.Color(0xbfd8f0) },
      uWave: { value: 1 }, uFlecks: { value: 0.4 }, uRain: { value: 0 }, uFlood: { value: 0 }, uIce: { value: 0 }, uSeaIce: { value: 1 }, // uSeaIce : part de la glace qui prend hors des lacs (c.lake)
      uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
      uShoreTex: { value: null }, uReflTex: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflK: { value: 0 }, // niveaux d'eau 1 et 2
    };
    this.refletVue = new THREE.Matrix4(); // projection × vue de la caméra au dernier rendu du reflet
    this.eau = 0; // niveau de l'eau (engine.q.eau) : 0 comme avant, 1 vaguelettes + ciel reflété + liseré d'écume, 2 + vrais reflets
  }

  build(grid) {
    this.grid = grid;
    this.dispose();
    this.avecMer(() => { this.buildPillars(); this.buildWater(); });
    this.buildLava();
  }

  /** cell.mer : une case de terre dont le quartier laisse entrer la mer (une ville portuaire, une plage : src/modeles). Le terrain et la mer la
   *  dessinent comme une case d'eau, son modèle apporte le sol et les quais ; pour tout le reste, c'est une case de terre. */
  avecMer(dessiner) {
    const cases = this.grid.cells.filter(c => c.mer).map(c => ({ c, h: c.h, biome: c.biome }));
    this.terres = new Map(cases.map(({ c, h }) => [c, h])); // (la vraie hauteur de ces cases)
    for (const { c } of cases) { c.h = -0.12; c.biome = 'shallow'; }
    try { dessiner(); } finally { for (const { c, h, biome } of cases) { c.h = h; c.biome = biome; } }
  }

  /** La saison (0 hiver … 3 automne) : la couleur des prairies et des forêts change. */
  setSeason(s) { if (s === this.season) return; this.season = s; if (this.mesh) this.avecMer(() => this.buildPillars(true)); } // (seules les couleurs du dessus changent : ni géométrie, ni texture de profondeur, ni lave à refaire)

  rebuildPillars() { avancer(this.piliers(), Infinity); }
  /** La même chose en étapes, pour l'étaler sur plusieurs images (shared.js, avancer) : l'ancien terrain reste montré jusqu'à la fin. */
  *piliers() {
    const T = this.etapesPiliers(), dansMer = (f) => { let x; this.avecMer(() => { x = f(); }); return x; };
    while (!dansMer(() => T.next().done)) yield;
    yield; dansMer(() => this.buildDepthTexture()); yield; this.buildLava();
  }

  dispose() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.geometry?.dispose(); }
    this.mesh = this.water = this.lava = null;
  }

  /** Couleur du dessus d'une cellule (avec variation douce). */
  topColor(c, rng) {
    const b = BIOMES[c.biome] || BIOMES.grass;
    let hex = b.top;
    if (b.alt) hex = b.alt[Math.floor(rng() * b.alt.length)];
    _c.setHex(hex);
    const v = 0.93 + rng() * 0.12;
    _c.multiplyScalar(v);
    const S = SAISONS[this.season];
    if (S && VERTS.has(c.biome)) _c.lerp(_c2.setHex(S[0]), S[1]);
    // Petites taches plus jaunes sur les prairies
    if ((c.biome === 'grass' || c.biome === 'meadow') && rng() < 0.25) _c.lerp(_c2.setHex(0xc9c95a), 0.35);
    if (this.brown && abrite(c)) _c.lerp(_c2.setHex(0x8e5a3e), 0.85 * this.brown); // lit de rivière : terre rouge sous l'eau brune
    if (c.biome === 'savanna' && rng() < 0.3) _c.lerp(_c2.setHex(0x9a9a45), 0.35);
    return _c.clone();
  }

  /** La couleur des six coins de la case c : la moyenne des cases qui s'y touchent, à une petite marche près → le sol se fond d'une case à l'autre, sans
   *  contour ; plus sombre au pied d'une case plus haute. (Une case où entre la mer, avecMer, ne compte pas : le terrain ne la dessine pas en terre.) */
  coins(c, out) {
    const terre = (o) => o.h < 0 || !this.terres?.has(o), pres = (n) => n && terre(n) && Math.abs(n.h - c.h) < (n.biome === c.biome || (n.h >= 0 && c.h >= 0) ? 0.061 : 0.03);
    for (let i = 0; i < 6; i++) {
      const k = out[i].setRGB(0, 0, 0), l = [c.n[(i + 5) % 6], c.n[i]]; let w = 0; if (terre(c)) { k.add(this.tops.get(c)); w++; }
      for (const n of l) if (pres(n)) { k.add(this.tops.get(n)); w++; }
      if (w) k.multiplyScalar(1 / w); else k.setHex(BIOMES.beach.top);
      if (this.grid.terrasses && c.h >= 0 && l.some(n => n && n.h > c.h + 0.06)) k.multiplyScalar(0.75);
    }
    return out;
  }
  /** Le dessus de la case c comme le terrain le peint : { top (au milieu), coins, sol (sa texture) } ; pour le prolonger au bord d'un quartier (src/modeles/raccords.js). */
  dessus(c) {
    const coins = this.coins(c, [0, 1, 2, 3, 4, 5].map(() => new THREE.Color())), mer = this.terres?.has(c), top = mer ? coins.reduce((a, k) => a.add(k), new THREE.Color(0, 0, 0)).multiplyScalar(1 / 6) : this.tops.get(c);
    return { top, coins, sol: this.texture(c) };
  }
  texture(c) { return this.terres?.has(c) ? SOIL.beach : SOIL[c.biome] || 0; }

  /** Les piliers ; repeindre : seulement les couleurs des cases que la saison touche, dans la géométrie déjà faite (this.debuts : début de chaque case dans l'attribut couleur). */
  buildPillars(repeindre = false) { avancer(this.etapesPiliers(repeindre), Infinity); }
  *etapesPiliers(repeindre = false) {
    const grid = this.grid, mb = new MeshBuilder();
    const rng = makeRng(grid.seed + ':terrain');
    const UP = [0, 1, 0], roc = !!grid.terrasses;
    const tops = this.tops = new Map(); for (const c of grid.cells) tops.set(c, this.topColor(c, rng));
    const col = repeindre && this.mesh.geometry.attributes.color, debuts = repeindre ? this.debuts : new Int32Array(grid.cells.length);
    if (col) mb.out = col.array; const plates = [];
    // une petite marche (4 cm) entre deux terres n'a ni flanc ni liseré : la case basse monte en pente douce jusqu'au bord de la haute (Rivers y fait descendre l'eau ; this.pentes : gardé pour repeindre, les mêmes sommets)
    const H = (c) => this.terres?.get(c) ?? c.h, douce = (a, b) => !!b && H(a) >= 0 && H(b) >= 0 && Math.abs(H(a) - H(b)) <= 0.06 && !a.lava && !b.lava, rive = (a, b) => a.h >= 0 && !!this.terres?.has(b) && douce(a, b); // (rive : à côté d'une ville où entre la mer, dont le modèle prolonge la terre)
    const pentes = repeindre ? this.pentes : grid.cells.map(c => {
      if (c.h < 0) return null; const plats = c.n.map(n => douce(c, n) && (n.h >= 0 || H(n) > c.h + 1e-4)), biseau = c.n.map((n, i) => { const d = plats[i] || rive(c, n) ? 0 : c.h - (n ? n.h : BOTTOM); return d > 0.2 ? 0.045 : d > 0.06 ? 0.025 : 0; });
      const bords = c.n.map((n, i) => (douce(c, n) ? Math.max(c.h, H(n)) : c.h - biseau[i])), coins = c.n.map((n, i) => { const u = c.n[(i + 5) % 6]; return Math.max(c.h, douce(c, n) && (!u || !douce(c, u) || douce(n, u)) ? H(n) : 0, douce(c, u) && (!n || !douce(c, n) || douce(n, u)) ? H(u) : 0) - Math.max(biseau[i], biseau[(i + 5) % 6]); }); // (un coin au bord d'une falaise descend avec son biseau, des deux côtés : sinon, un trou)
      return [...bords, ...coins].some(y => Math.abs(y - c.h) > 1e-4) || c.n.some(n => douce(c, n) && H(n) < c.h - 1e-4) ? { bords, coins, plats } : null;
    });
    for (const [ci, c] of grid.cells.entries()) {
      if (ci % 400 === 399) yield;
      if (!repeindre) debuts[ci] = 3 * mb.n;
      else if (!VERTS.has(c.biome) && !c.n.some(n => n && VERTS.has(n.biome))) continue; // (ni elle ni ses voisines n'ont de couleur de saison)
      else mb.k = debuts[ci];
      const b = BIOMES[c.biome] || BIOMES.grass;
      const h = c.h, cx = c.x, cz = c.z;
      const top = tops.get(c);
      const coin = this.coins(c, _coin);
      // terrasses : le sol s'assombrit au pied d'une case plus haute (ombre de contact)
      const pied = roc && h >= 0 ? c.n.map(n => !!n && n.h > h + 0.06) : null;
      const side = _side.set(b.side);
      const sideDark = _sideDark.copy(side).multiplyScalar(0.86);
      const center = [cx, h, cz];
      const inner = CORNERS.map(([x, z]) => [cx + x * INNER, h, cz + z * INNER]);
      // Dessus (texture procédurale selon le biome)
      mb.soil = SOIL[c.biome] || 0;
      for (let i = 0; i < 6; i++) mb.tri(center, inner[i], inner[(i + 1) % 6], top, coin[i], coin[(i + 1) % 6], UP);
      // Biseau + flancs, arête par arête
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6, nb = c.n[i];
        const nh = nb ? nb.h : BOTTOM;
        const drop = h - nh;
        const pente = pentes[ci], cliff = drop > 0.03 && !pente?.plats[i], big = drop > 0.2;
        const plan = rive(c, nb), bev = plan ? 0 : big ? 0.045 : cliff && drop > 0.06 ? 0.025 : 0;
        const rimK = c.biome === 'volcanic' ? 0.18 : c.h < 0 ? 0 /* pas de liseré sous l'eau : le fond du lagon reste uni */ : big ? 0.88 : 0.6;
        const rim = cliff && drop > 0.06 && !plan ? (pied ? _rim.copy(top).lerp(LISERE, big ? 0.5 : 0.35) : _rim.copy(top).lerp(_c2.setHex(0xffffff), rimK)) : null;
        mb.soil = cliff && drop > 0.06 && !plan ? 0 : SOIL[c.biome] || 0; // à plat, la texture du sol continue jusqu'au bord
        const o0 = [cx + CORNERS[i][0], pente?.coins[i] ?? h - bev, cz + CORNERS[i][1]];
        const o1 = [cx + CORNERS[j][0], pente?.coins[j] ?? h - bev, cz + CORNERS[j][1]];
        const a = Math.PI / 3 * i;
        const outN = [Math.cos(a), 0, Math.sin(a)];
        const bas0 = pied?.[i] ? _bas0.copy(coin[i]).multiplyScalar(0.55) : null, bas1 = pied?.[i] ? _bas1.copy(coin[j]).multiplyScalar(0.55) : null; // (le bord au pied du flanc voisin, plus sombre)
        if (pente && !cliff) { // (le bord monte vers une voisine un peu plus haute ; près d'un coin, vers celle qui le touche)
          const e = pente.bords[i], n0 = mb.n, P = (Q, t) => [Q[0][0] + (Q[1][0] - Q[0][0]) * t, 0, Q[0][2] + (Q[1][2] - Q[0][2]) * t], T = [[0, pente.coins[i]], [1 / 12, e], [11 / 12, e], [1, pente.coins[j]]], I = [inner[i], inner[j]], O = [o0, o1];
          for (let q = 1; q < 4; q++) { const [t0, y0] = T[q - 1], [t1, y1] = T[q], a = P(I, t0), b = P(I, t1), d = P(O, t1), f = P(O, t0); a[1] = b[1] = h; d[1] = y1; f[1] = y0; const c0 = _bas0.copy(coin[i]).lerp(coin[j], t0), c1 = _bas1.copy(coin[i]).lerp(coin[j], t1); mb.quad(a, b, d, f, c0, c1, c1, c0, UP); }
          mb.soil = 0; if (!col) plates.push([n0, mb.n]); continue; // (l'ombrage du sol à plat : une pente si douce ne fait pas d'arête)
        }
        const r0 = pente?.coins[i] > h + 1e-3 ? null : rim, r1 = pente?.coins[j] > h + 1e-3 ? null : rim; // (un coin relevé vers une case plus haute : la couleur du sol, pas une pointe claire)
        mb.quad(inner[i], inner[j], o1, o0, r0 || coin[i], r1 || coin[j], r1 || bas1 || coin[j], r0 || bas0 || coin[i], [outN[0], 1, outN[2]]);
        mb.soil = 0;
        if (cliff && pied) this.flanc(mb, o0, o1, Math.max(nh - 0.06, BOTTOM), nh, ROCHE[c.biome] ?? 0xa88c6c, outN);
        else if (cliff) {
          const yb = Math.max(nh - 0.06, BOTTOM); // descend un peu sous le voisin : aucune fente visible
          const b0 = [o0[0], yb, o0[2]], b1 = [o1[0], yb, o1[2]];
          // Dégradé : plus sombre en bas (occlusion ambiante simulée)
          const t = Math.min(1, (h - yb) / 2.5);
          const bottomCol = _bas0.copy(side).lerp(sideDark, 0.35 + 0.65 * t);
          mb.quad(o0, o1, b1, b0, side, side, bottomCol, bottomCol, outN);
        }
      }
    }
    if (col) { col.needsUpdate = true; return; }
    const geo = mb.build(), N = geo.attributes.normal; for (const [a, b] of plates) for (let i = a; i < b; i++) N.setXYZ(i, 0, 1, 0);
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.debuts = debuts; this.pentes = pentes; this.mesh = new THREE.Mesh(compacter(geo, false), this.material); // (couleurs en flottants : la saison les repeint sur place)
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'pillars';
    this.group.add(parSecteurs(this.mesh));
  }

  /** Flanc de falaise des terrasses, de o0-o1 jusqu'à yb : strates de roche (bandes de STRATE à hauteur fixe, donc alignées d'une case à l'autre),
   *  plus sombre en descendant et au pied (nh : le sol voisin) ; sous l'eau, un seul pan sombre. */
  flanc(mb, o0, o1, yb, nh, roche, outN) {
    const top = o0[1], bas = Math.max(yb, Math.min(-0.1, top - STRATE)), base = _base.set(roche);
    const teinte = (o, y, k) => o.copy(base).multiplyScalar(TONS[(((k + 1000) * 2654435761) >>> 0) % TONS.length] * (1 - 0.3 * Math.min(1, (top - y) / 0.5)) * (0.68 + 0.32 * smoothstep(nh - 0.02, nh + 0.08, y)));
    const pan = (y0, y1, c0, c1) => mb.quad([o0[0], y0, o0[2]], [o1[0], y0, o1[2]], [o1[0], y1, o1[2]], [o0[0], y1, o0[2]], c0, c0, c1, c1, outN);
    for (let y0 = top; y0 > bas + 1e-4;) {
      const k = Math.ceil(y0 / STRATE - 1e-4) - 1, y1 = Math.max(bas, k * STRATE); // la strate k va de k·STRATE à (k+1)·STRATE
      pan(y0, y1, teinte(_bas0, y0, k), teinte(_bas1, y1, k)); y0 = y1;
    }
    if (yb < bas) pan(bas, yb, teinte(_bas0, bas, -1).multiplyScalar(0.8), _bas1.copy(base).multiplyScalar(0.35));
  }

  /** Texture de profondeur pour l'eau : R = profondeur, G = boue (marais), B = froid. */
  buildDepthTexture() {
    const grid = this.grid, N = 256, E = grid.extent + 3;
    const data = new Float32Array(N * N * 3), lac = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = (grid.cx || 0) + (x + 0.5) / N * 2 * E - E, wz = (grid.cz || 0) + (y + 0.5) / N * 2 * E - E;
      const c = grid.at(wx, wz);
      const k = (y * N + x) * 3;
      if (!c) { data[k] = 1; data[k + 1] = 0; data[k + 2] = 0.5; continue; }
      lac[y * N + x] = c.lake ? 255 : 0;
      data[k] = c.h >= 0 ? 0 : Math.min(1, -c.h / 2.2);
      data[k + 1] = c.biome === 'marsh' ? 1 : 0;
      data[k + 2] = 1 - (c.temp ?? 0.5);
    }
    // Flou 3×3 en deux passes pour adoucir les rivages
    for (let pass = 0; pass < 2; pass++) {
      const src = data.slice();
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += src[((y + dy) * N + x + dx) * 3 + ch];
        data[(y * N + x) * 3 + ch] = s / 9;
      }
    }
    // Eau abritée (rivière, lac, anse, voir abrite) et ses berges, adoucies par un flou → eau brune ; la côte ouverte reste claire
    const abri = new Map(); for (const c of grid.cells) abri.set(c, abrite(c));
    let terre = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = grid.at((grid.cx || 0) + (x + 0.5) / N * 2 * E - E, (grid.cz || 0) + (y + 0.5) / N * 2 * E - E);
      terre[y * N + x] = c && (abri.get(c) || (c.h >= 0 && c.n.some(n => n && abri.get(n)))) ? 1 : 0;
    }
    const R = Math.max(1, Math.round(0.9 / (2 * E / N)));
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const src = terre; terre = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let s = 0;
        for (let k = -R; k <= R; k++) s += src[Math.min(N - 1, Math.max(0, y + k * dy)) * N + Math.min(N - 1, Math.max(0, x + k * dx))];
        terre[y * N + x] = s / (2 * R + 1);
      }
    }
    const rgba = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) {
      const abri = Math.min(1, Math.max(0, (terre[i] - 0.25) / 0.5)) * this.brown;
      rgba[i * 4] = data[i * 3] * 255; rgba[i * 4 + 1] = Math.max(data[i * 3 + 1], abri) * 255;
      rgba[i * 4 + 2] = data[i * 3 + 2] * 255; rgba[i * 4 + 3] = lac[i];
    }
    this.waterUniforms.uDepthTex.value?.dispose();
    const tex = new THREE.DataTexture(rgba, N, N, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    this.waterUniforms.uDepthTex.value = tex;
    this.waterUniforms.uExtent.value = E;
    this.waterUniforms.uCenter.value.set(grid.cx || 0, grid.cz || 0);
    if (this.eau >= 1) this.buildShoreTexture();
  }

  /** Distance signée à la côte (niveaux d'eau 1 et 2), exacte aux arêtes des hexagones : le liseré d'écume suit les falaises au trait.
   *  Mêmes coordonnées que la texture de profondeur ; texel = (d + 0,25) / 1,25 (d en unités, négatif sous la terre, plafonné à 1). */
  buildShoreTexture() {
    const grid = this.grid, N = 1024, E = this.waterUniforms.uExtent.value, cx = grid.cx || 0, cz = grid.cz || 0, k = N / (2 * E);
    const data = new Uint8Array(N * N).fill(255), H = SQRT3 / 2, terre = (c) => !!c && c.h >= 0;
    const D = DIRS.map(([q, r]) => { const p = hexToWorld(q, r); return [p.x / SQRT3, p.z / SQRT3]; }); // vers les voisins (arête i à H du centre)
    for (const c of grid.cells) {
      const t = terre(c), bord = c.n.map(n => terre(n) !== t);
      if (!bord.includes(true)) continue;
      const i0 = (v, o) => Math.max(0, Math.floor((v - 1 - o + E) * k)), i1 = (v, o) => Math.min(N - 1, Math.ceil((v + 1 - o + E) * k));
      for (let y = i0(c.z, cz), y1 = i1(c.z, cz); y <= y1; y++) for (let x = i0(c.x, cx), x1 = i1(c.x, cx); x <= x1; x++) {
        const px = cx - E + (x + 0.5) / k - c.x, pz = cz - E + (y + 0.5) / k - c.z;
        if (D.some(([dx, dz]) => px * dx + pz * dz > H + 1e-4)) continue; // hors de cet hexagone
        let d = 1;
        D.forEach(([dx, dz], i) => {
          if (!bord[i]) return;
          const s = Math.max(-0.5, Math.min(0.5, pz * dx - px * dz)); // le long de l'arête (demi-longueur 0,5)
          d = Math.min(d, Math.hypot(px - dx * H + dz * s, pz - dz * H - dx * s));
        });
        data[y * N + x] = Math.round(Math.max(0, ((t ? -d : d) + 0.25) / 1.25) * 255);
      }
    }
    this.waterUniforms.uShoreTex.value?.dispose();
    const tex = this.waterUniforms.uShoreTex.value = new THREE.DataTexture(data, N, N, THREE.RedFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  }

  buildWater() {
    this.buildDepthTexture();
    const size = this.grid.extent * 2 + 900;
    const geo = new THREE.PlaneGeometry(size, size, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0, transparent: true, depthWrite: false });
    mat.defines.EAU = this.eau;
    const wu = this.waterUniforms;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, wu, { uSkyHor: U.uSkyHor, uSkyZen: U.uSkyZen, uTime: U.uTime, uCloudShadow: U.uCloudShadow, uCloudOff: U.uCloudOff, uHFog: U.uHFog, uHFogTop: U.uHFogTop, uFowTex: U.uFowTex, uFowExtent: U.uFowExtent, uFowCenter: U.uFowCenter, uFowOn: U.uFowOn, uSunDir: U.uSunDir, uNight: U.uNight });
      sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = `varying vec3 vWPos;
        uniform sampler2D uDepthTex; uniform vec2 uCenter; uniform float uExtent, uTime, uWave, uFlecks, uRain, uFlood, uIce, uSeaIce, uCloudShadow, uNight;
        uniform vec3 uDeep, uShallow, uMud, uSky, uSunDir, uSunCol; uniform vec2 uCloudOff;
        ${ATMOS_PARS}
        ${NOISE_GLSL}
        #if EAU >= 1
          ${EAU_GLSL}
          uniform sampler2D uShoreTex, uReflTex; uniform mat4 uReflMat; uniform float uReflK;
        #endif
        // Ronds de pluie : anneaux qui s'élargissent sur une grille aléatoire
        float ripples(vec2 p, float sc, float sp){
          vec2 g = p * sc; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
          float ph = h21(id); vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5;
          float tt = fract(uTime * sp + ph); float d = length(f - o * 0.5);
          return (1.0 - smoothstep(0.0, 0.035, abs(d - tt * 0.45))) * (1.0 - tt);
        }
        ` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 duv = (vWPos.xz - uCenter) / (2.0 * uExtent) + 0.5;
          float inside = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
          vec4 dt = texture2D(uDepthTex, clamp(duv, 0.0, 1.0));
          float depth = mix(1.0, dt.r, inside);
          float mud = dt.g * inside;
          vec3 wc = mix(uShallow, uDeep, smoothstep(0.03, 0.6, depth));
          wc = mix(wc, uDeep * vec3(0.7, 0.85, 1.0), smoothstep(0.6, 1.0, depth) * 0.6);
          wc = mix(wc, uMud * mix(vec3(1.0), vec3(0.2, 0.24, 0.5), uNight), min(1.0, mud * 1.15)); // la nuit, l'eau brune s'assombrit et bleuit comme la mer
          float n1 = vnoise(vWPos.xz * 2.6 + vec2(uTime * 0.35, uTime * 0.21));
          float n2 = vnoise(vWPos.xz * 5.3 - vec2(uTime * 0.27, -uTime * 0.31));
          float shore = 1.0 - smoothstep(0.0, 0.11, depth);
          float landW = (1.0 - smoothstep(0.0, 0.03, depth)) * inside;
          float marais = smoothstep(0.82, 1.0, mud); // seul le marais est sans écume ni vagues
          float foam = smoothstep(0.62, 0.8, n1 * 0.6 + n2 * 0.4) * shore * (1.0 - marais) * (1.0 - landW * clamp(uFlood * 3.0, 0.0, 1.0));
          float flecks = smoothstep(0.9, 0.97, vnoise(vWPos.xz * 1.1 + vec2(uTime * 0.12, uTime * 0.05))) * uFlecks * smoothstep(0.2, 0.6, depth);
          flecks += smoothstep(0.8, 0.92, vnoise(vWPos.xz * 1.9 + vec2(uTime * 0.1, uTime * 0.06)) * (0.75 + 0.25 * n2)) * mud * (1.0 - marais) * (1.0 - smoothstep(0.05, 0.4, depth)) * smoothstep(0.0, 0.03, depth) * 1.3;
          // Crue : eau boueuse au-dessus des terres basses
          wc = mix(wc, uMud * 1.15, landW * uFlood * 0.75);
          float rip = (ripples(vWPos.xz, 2.3, 1.4) + ripples(vWPos.xz + 17.0, 3.7, 1.9)) * uRain;
          // Vagues qui viennent lécher la côte (lignes d'écume qui avancent)
          float wl = sin(depth * 75.0 - uTime * 1.7 + n1 * 3.0);
          float waves = smoothstep(0.82, 0.98, wl) * (1.0 - smoothstep(0.03, 0.17, depth)) * smoothstep(0.0, 0.025, depth) * (1.0 - marais) * (1.0 - landW);
          #if EAU >= 1
            // Écume des côtes : un liseré net collé aux falaises, rongé par le bruit, et des rouleaux qui viennent y mourir
            float dl = mix(1.0, texture2D(uShoreTex, clamp(duv, 0.0, 1.0)).r * 1.25 - 0.25, inside);
            float lis = (1.0 - smoothstep(0.03, 0.1 + 0.12 * n2, dl)) * 0.95 + (1.0 - smoothstep(0.0, 0.3, dl)) * 0.25 * n1;
            float rou = fract(dl * 2.2 + uTime * 0.3 + n1 * 0.35);
            rou = smoothstep(0.0, 0.05, rou) * (1.0 - smoothstep(0.05, 0.2, rou)) * (1.0 - smoothstep(0.1, 0.8, dl)) * smoothstep(0.35, 0.6, n1 * 0.6 + n2 * 0.4);
            foam = max(foam, min(1.0, lis + rou * 0.8) * (1.0 - marais) * (1.0 - 0.6 * mud) * (1.0 - landW * clamp(uFlood * 3.0, 0.0, 1.0)));
          #else
            foam = max(foam, waves * 0.8);
          #endif
          diffuseColor.rgb = mix(wc, vec3(1.0), clamp(foam * 0.85 + flecks * 0.6 + rip * 0.55, 0.0, 1.0));
          diffuseColor.a = max(max(mix(0.28, 0.97, smoothstep(0.0, 0.55, depth)), foam), min(1.0, mud * 1.2) * mix(0.5, 0.93, smoothstep(0.0, 0.45, depth)));
          // Gel : la glace prend depuis les rivages (et partout en zone froide)
          float iceM = uIce * mix(uSeaIce, 1.0, dt.a) * (1.0 - smoothstep(0.08 + dt.b * 0.5, 0.3 + dt.b * 0.6, depth));
          float crack = smoothstep(0.02, 0.0, abs(vnoise(vWPos.xz * 2.2) - 0.5)) * 0.25;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.94, 1.0) - crack, iceM);
          diffuseColor.a = mix(diffuseColor.a, 1.0, iceM);
          diffuseColor.rgb *= 1.0 - cloudShade(vWPos.xz, uCloudOff, uCloudShadow) * 0.4;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // Couleur propre de l'eau (diffusion sous la surface) : la mer reste bleue même sous une lumière chaude
          totalEmissiveRadiance += diffuseColor.rgb * (0.32 * (1.0 - uNight * 0.8)) * (1.0 - iceM);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec2 wp = vWPos.xz; float tt = uTime;
          vec3 dn = vec3(sin(wp.x * 1.7 + tt * 1.3) * 0.5 + sin(wp.x * 3.1 - wp.y * 2.3 + tt * 2.1) * 0.35, 0.0,
                         cos(wp.y * 1.9 + tt * 1.1) * 0.5 + sin(wp.y * 2.7 + wp.x * 1.3 - tt * 1.7) * 0.35);
          normal = normalize(normal + (viewMatrix * vec4(dn * 0.09 * uWave * (1.0 - iceM), 0.0)).xyz);
          #if EAU >= 1
            vec2 sl = vaguelettes(wp, tt, length(fwidth(wp))) * 0.1 * uWave * (1.0 - iceM) * (1.0 - 0.8 * marais);
            normal = normalize(normal + (viewMatrix * vec4(sl.x, 0.0, sl.y, 0.0)).xyz);
          #endif`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
          #if EAU >= 1
            // Ciel reflété (dégradé, nuages) ; au niveau 2, la vraie scène reflétée (réflexion plane), troublée par les vagues
            vec3 nW = (vec4(normal, 0.0) * viewMatrix).xyz;
            vec3 refl = cielReflet(reflect(normalize(vWPos - cameraPosition), nW), vWPos.xz, uCloudOff, uCloudShadow) * 1.08;
            float rk = 0.08 + 0.92 * fres;
            #if EAU >= 2
              vec4 rp = uReflMat * vec4(vWPos, 1.0);
              refl = mix(refl, texture2D(uReflTex, rp.xy / rp.w + nW.xz * 0.06).rgb, (1.0 - iceM) * uReflK);
              rk = mix(rk, 0.3 + 0.7 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0), uReflK);
            #endif
            gl_FragColor.rgb = mix(gl_FragColor.rgb, refl, rk * (0.8 - 0.45 * mud) * (1.0 - min(1.0, foam + rip) * 0.8));
            fres = rk;
          #else
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky * 1.08, fres * (0.75 - 0.4 * mud)); // l'eau brune reflète moins le ciel
          #endif
          gl_FragColor.a = max(gl_FragColor.a, fres * 0.9);
          // Reflet du soleil : traînée scintillante sur les vaguelettes
          vec3 Vv = normalize(vViewPosition);
          vec3 Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          float sp = pow(max(dot(reflect(-Vv, normal), Lv), 0.0), 140.0);
          float spark = smoothstep(0.5, 0.9, vnoise(vWPos.xz * 7.0 + uTime * 0.9));
          gl_FragColor.rgb += uSunCol * sp * (0.2 + spark * 0.7) * (1.0 - iceM) * (1.0 - mud * 0.7);
          gl_FragColor.a = max(gl_FragColor.a, min(1.0, sp * 2.0));`)
        .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + atmosGLSL('vWPos', 0.3, 0.55, 0.85));
    };
    this.water = new THREE.Mesh(geo, mat);
    this.water.receiveShadow = true;
    this.water.renderOrder = 2;
    this.water.userData.ao = true;
    this.water.name = 'water';
    this.group.add(this.water);

    // Fond sombre très large sous la mer (évite de voir le ciel à travers l'eau)
    const floorGeo = new THREE.PlaneGeometry(size, size); floorGeo.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(floorGeo, new THREE.MeshBasicMaterial({ color: 0x0d2a4a }));
    this.floor.position.y = BOTTOM - 0.05;
    this.group.add(this.floor);
  }

  /** Lave : disques lumineux (HDR) sur les cellules en fusion. */
  /** La lave (surface animée, coulées, halos, lumière) est gérée par le module Volcano. */
  buildLava() { this.engine.volcano?.build(this.grid); }


  /** Niveau de l'eau (engine.q.eau) : recompile le shader de la mer ; au niveau 2, la réflexion plane est rendue à chaque image où la caméra
   *  bouge, sinon une image sur deux (ce qui bouge dans la scène s'y reflète à mi-cadence, brouillé par les vaguelettes : invisible). */
  update() {
    const n = this.engine.q.eau ?? 0;
    if (n !== this.eau) {
      this.eau = n;
      if (this.water) { this.water.material.defines.EAU = n; this.water.material.needsUpdate = true; }
      if (n >= 1 && this.grid && !this.waterUniforms.uShoreTex.value) this.avecMer(() => this.buildShoreTexture());
      if (n < 2 && this.reflet) { this.reflet.dispose(); this.reflet.geometry.dispose(); this.reflet = null; this.waterUniforms.uReflTex.value = null; }
    }
    // de haut et de loin (vue d'archipel), le reflet de la ville ne se voit plus : il s'efface et n'est plus rendu (ciel du niveau 1)
    const k = this.waterUniforms.uReflK.value = n >= 2 ? 1 - smoothstep(90, 150, this.engine.rig.dist) : 0;
    if (k > 0 && this.water) {
      const cam = this.engine.camera; cam.updateMatrixWorld();
      const vue = _m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      if (this.refletSaute || !this.reflet || !vue.equals(this.refletVue)) { this.refletSaute = false; this.refletVue.copy(vue); this.renderReflet(); }
      else this.refletSaute = true; // (caméra immobile : le reflet de l'image précédente vaut encore)
    }
  }

  /** Réflexion plane (niveau 2) : la scène vue en miroir sous la surface, à REFLET de la définition de l'image, sans l'eau ni ses
   *  ombres recalculées (Reflector de three.js : caméra miroir et plan de coupe oblique). */
  renderReflet() {
    const e = this.engine, r = e.renderer, w = this.water, sz = r.getDrawingBufferSize(_v2), W = Math.max(1, Math.round(sz.x * REFLET)), H = Math.max(1, Math.round(sz.y * REFLET));
    if (!this.reflet) {
      this.reflet = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: W, textureHeight: H, multisample: 0 });
      this.reflet.rotation.x = -Math.PI / 2;
      this.waterUniforms.uReflTex.value = this.reflet.getRenderTarget().texture;
    }
    const R = this.reflet, rt = R.getRenderTarget();
    if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    R.position.y = w.position.y; R.updateMatrixWorld();
    e.camera.updateMatrixWorld();
    // ni l'eau, ni la pluie (des traits qui brouillent), ni les petites plantes sans ombre (herbes, fleurs), ni les arbres loin du point visé
    // (quelques pixels troublés par les vagues) : la végétation faisait 90 % des appels de dessin du reflet
    const T = e.rig.target, loin = Math.max(30, e.rig.dist * 2.5);
    const veg = e.vegetation?.group.children.filter(o => !o.castShadow || !o.boundingSphere || Math.hypot(o.boundingSphere.center.x - T.x, o.boundingSphere.center.z - T.z) - o.boundingSphere.radius > loin) || [];
    const caches = [w, ...['rain', 'snow', 'hail', 'dust'].map(k => e.weather?.[k]?.mesh), ...veg].filter(m => m?.visible);
    for (const m of caches) m.visible = false;
    R.onBeforeRender(r, e.scene, e.camera);
    for (const m of caches) m.visible = true;
    // la matrice du Reflector va du plan local à la texture : on la ramène au monde (le shader de la mer a la position monde)
    this.waterUniforms.uReflMat.value.copy(R.material.uniforms.textureMatrix.value).multiply(_m4.copy(R.matrixWorld).invert());
    this.reflets = (this.reflets || 0) + 1;
  }
}

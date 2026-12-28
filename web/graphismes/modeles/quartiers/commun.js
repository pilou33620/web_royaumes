// ─────────────────────────────────────────────────────────────────────────────
//  commun.js — Système graphique partagé pour tous les quartiers, variantes &
//  éléments 3D du City Builder (style fidèle aux 7 captures de référence :
//  plateaux hexagonaux pointy-top blancs, architecture blanche/crème épurée,
//  toits rouge/bordeaux/bleu/violet, néons cyan/violet/vert/orange sur les
//  quartiers techniques, solaire, bois chaud, béton doux, verre et eau).
// ─────────────────────────────────────────────────────────────────────────────

// Les matériaux reçoivent les effets de surface du moteur (patchSurface :
// neige, givre, pluie, ombres de nuages, sécheresse, brouillards, textures de façade, vent du feuillage) et s'allument la nuit (kit.nuit).
import { patchSurface } from '../../engine/shared.js';

/** Générateur pseudo-aléatoire déterministe (Mulberry32). */
export function makeRng(seed = 1) {
  let s = typeof seed === 'string'
    ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
    : (seed >>> 0) || 1;
  const rng = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (a, b) => a + (b - a) * rng();
  rng.int = (a, b) => Math.floor(rng.range(a, b + 1));
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return rng;
}

/** Palette unifiée extraite des 7 captures de référence. */
export const PAL = {
  // Architecture blanche & pierre claire
  wallWhite: 0xf4f1ec,
  wallCream: 0xeae3d4,
  wallCool: 0xd6dbe8,
  wallSlate: 0x5c6475,
  wallDark: 0x2e3142,
  concrete: 0xbfc2ca,
  concreteDark: 0x808592,
  asphalt: 0x4b4a56,
  roadLine: 0xf7f1e1,

  // Toits méditerranéens / village / ville (photos 1, 5, 6)
  roofRed: 0xc94132,
  roofBurgundy: 0x8c2e45,
  roofTerracotta: 0xd46a40,
  roofBlue: 0x3b6cb5,
  roofViolet: 0x6e4a8c,
  roofGold: 0xe0aa3e,
  roofGreen: 0x4e8c45,
  roofSlate: 0x566073,

  // Industrie & technique (photos 1, 5, 7)
  indOrange: 0xe86e2e,
  indRed: 0xc93b32,
  indYellow: 0xf2bf36,
  indSteel: 0x9aa4b2,
  indDark: 0x363a48,
  ecoGreen: 0x47b863,
  solarBlue: 0x1f4f9e,

  // Accents architecturaux réalistes & sobres (remplacent les néons trop sci-fi)
  neonCyan: 0x4ea3b8,
  neonBlue: 0x4679b0,
  neonViolet: 0x7b6a94,
  neonGreen: 0x5ca36e,
  neonOrange: 0xd97b38,
  neonGold: 0xe6be5c,
  neonRed: 0xc94a3d,
  windowWarm: 0xf7d794,
  windowCool: 0xa4c2d8,

  // Nature & sols
  grass: 0x7da33c,
  grassBright: 0x9ec446,
  grassPark: 0x6e9c38,
  soilRed: 0x8f4e32,
  sand: 0xdcb084,
  water: 0x2d8fb8,
  waterShallow: 0x4cb8c4,
  waterPool: 0x5cd4e6,
  wood: 0x8c623d,
  woodDark: 0x593c26,
  bark: 0x5c3e2a,
  foliageOlive: 0x6f8530,
  foliageGold: 0xc2b844,
  foliagePine: 0x384d32,
  blossomPink: 0xf59cc0,
  blossomWhite: 0xfff5f8,
  cliffWhite: 0xebe9f2,
  cliffShade: 0xb4b0ca,
};

/** Le sol autour des quartiers (celui que le moteur met entre deux quartiers voisins). */
export const TROTTOIR = 0xa3a29c;

/** Construit l'usine de matériaux et helpers géométriques liée à THREE. */
export function createKit(THREE) {
  const _c0 = new THREE.Color();
  const _c1 = new THREE.Color();
  const _c2 = new THREE.Color();
  const _up = new THREE.Vector3(0, 1, 0);

  function stdMat(name, opts = {}) {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: opts.roughness ?? 0.78,
      metalness: opts.metalness ?? 0.06,
      flatShading: opts.flatShading ?? true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      transparent: !!opts.transparent,
      opacity: opts.opacity ?? 1,
    });
    if (opts.emissive !== undefined) {
      m.emissive.setHex(opts.emissive);
      m.emissiveIntensity = opts.emissiveIntensity ?? 1.4;
    }
    m.name = name;
    m.userData.e0 = m.emissiveIntensity;
    const vitre = opts.transparent || name === 'Mat_Lave';
    patchSurface(m, name === 'Mat_Feuillage' ? { foliage: true } // (sans vent : il monte avec la hauteur, et les buissons des toits glissaient)
      : { snow: !vitre, rim: !vitre, tex: name === 'Mat_Solide' ? 'bati' : '' });
    return m;
  }

  const MAT = {
    solid: stdMat('Mat_Solide', { roughness: 0.78, metalness: 0.06 }),
    metal: stdMat('Mat_Metal', { roughness: 0.36, metalness: 0.58 }),
    foliage: stdMat('Mat_Feuillage', { roughness: 0.84, metalness: 0.02, flatShading: false }),
    doubleSide: stdMat('Mat_Double', { roughness: 0.76, metalness: 0.02, doubleSide: true }),
    verriere: stdMat('Mat_Verriere', { roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.5, doubleSide: true }), // (les grands toits de verre : mats, sans l'éblouissement du soleil)
    glass: stdMat('Mat_Verre', { roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.58, doubleSide: true }),
    water: stdMat('Mat_Eau', { roughness: 0.42, metalness: 0, transparent: true, opacity: 0.82 }),
    smoke: stdMat('Mat_Fumee', { roughness: 0.96, metalness: 0.0, transparent: true, opacity: 0.72 }),
    soil: stdMat('Mat_Sol', { roughness: 0.92, metalness: 0.0 }),
    cliff: stdMat('Mat_Falaise', { roughness: 0.88, metalness: 0.0 }),
    // Accents sobres façon architecture contemporaine (légère lueur douce de nuit, 0 effet "Tron")
    neonCyan: stdMat('Mat_AccentEau', { roughness: 0.38, metalness: 0.25, emissive: 0x4ea3b8, emissiveIntensity: 0.20, flatShading: false }),
    neonViolet: stdMat('Mat_AccentArdoise', { roughness: 0.44, metalness: 0.22, emissive: 0x7b6a94, emissiveIntensity: 0.16, flatShading: false }),
    neonGreen: stdMat('Mat_AccentEco', { roughness: 0.48, metalness: 0.14, emissive: 0x5ca36e, emissiveIntensity: 0.18, flatShading: false }),
    neonOrange: stdMat('Mat_AccentCuivre', { roughness: 0.40, metalness: 0.28, emissive: 0xd97b38, emissiveIntensity: 0.22, flatShading: false }),
    neonGold: stdMat('Mat_AccentLaiton', { roughness: 0.30, metalness: 0.45, emissive: 0xe6b84c, emissiveIntensity: 0.28, flatShading: false }),
    neonRed: stdMat('Mat_AccentSignal', { roughness: 0.34, metalness: 0.20, emissive: 0xc94a3d, emissiveIntensity: 0.30, flatShading: false }),
    lava: stdMat('Mat_Lave', { roughness: 0.38, emissive: 0xff5a12, emissiveIntensity: 1.35 }),
    winWarm: stdMat('Mat_Fenetre', { roughness: 0.26, metalness: 0.28, emissive: 0xffcb78, emissiveIntensity: 0.22 }),
  };

  /** Normalise une BufferGeometry en non-indexée avec position, normal, color. */
  function colorize(raw, colorFn) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      if (typeof colorFn === 'number') _c0.setHex(colorFn);
      else colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), i, _c0);
      cols[i * 3] = _c0.r;
      cols[i * 3 + 1] = _c0.g;
      cols[i * 3 + 2] = _c0.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    if (g.attributes.uv) g.deleteAttribute('uv');
    return g;
  }

  /** Fusionne une liste de BufferGeometry normalisées. */
  function merge(list) {
    const valid = list.filter(Boolean);
    if (!valid.length) return new THREE.BufferGeometry();
    let total = 0;
    for (const g of valid) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    let off = 0;
    for (const g of valid) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      nor.set(g.attributes.normal.array, off * 3);
      col.set(g.attributes.color.array, off * 3);
      off += n;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }

  /** Transforme une géométrie (rx, ry, rz, x, y, z, sx, sy, sz). */
  function xform(raw, o = {}) {
    if (o.sx || o.sy || o.sz) raw.scale(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    if (o.rx) raw.rotateX(o.rx);
    if (o.rz) raw.rotateZ(o.rz);
    if (o.ry) raw.rotateY(o.ry);
    raw.translate(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    return raw;
  }

  /** Constructeur de formes fluides accumulant des géométries colorées. */
  function makeBuilder() {
    const buckets = {};
    const add = (matKey, geo) => {
      if (!buckets[matKey]) buckets[matKey] = [];
      buckets[matKey].push(geo);
    };
    const b = {
      add, buckets,
      box(w, h, d, col, o = {}, matKey = 'solid') {
        const g = new THREE.BoxGeometry(w, h, d);
        xform(g, { ...o, y: (o.y ?? 0) + (o.centerY ? 0 : h * 0.5) });
        add(matKey, colorize(g, col));
        return b;
      },
      cyl(rT, rB, h, seg, col, o = {}, matKey = 'solid') {
        const g = new THREE.CylinderGeometry(rT, rB, h, seg, 1, !!o.open);
        xform(g, { ...o, y: (o.y ?? 0) + (o.centerY ? 0 : h * 0.5) });
        add(matKey, colorize(g, col));
        return b;
      },
      cone(r, h, seg, col, o = {}, matKey = 'solid') {
        const g = new THREE.ConeGeometry(r, h, seg);
        xform(g, { ...o, y: (o.y ?? 0) + (o.centerY ? 0 : h * 0.5) });
        add(matKey, colorize(g, col));
        return b;
      },
      ball(r, col, o = {}, matKey = 'solid') {
        const g = new THREE.IcosahedronGeometry(r, o.detail ?? 1);
        xform(g, o);
        add(matKey, colorize(g, col));
        return b;
      },
      dodeca(r, col, o = {}, matKey = 'solid') {
        const g = new THREE.DodecahedronGeometry(r, 0);
        xform(g, o);
        add(matKey, colorize(g, col));
        return b;
      },
      torus(r, tube, rSeg, tSeg, col, o = {}, matKey = 'solid') {
        const g = new THREE.TorusGeometry(r, tube, rSeg, tSeg, o.arc ?? Math.PI * 2);
        xform(g, o);
        add(matKey, colorize(g, col));
        return b;
      },
      lathe(pts, seg, col, o = {}, matKey = 'solid') {
        const vecs = pts.map(([r, y]) => new THREE.Vector2(r, y));
        const g = new THREE.LatheGeometry(vecs, seg);
        xform(g, o);
        add(matKey, colorize(g, col));
        return b;
      },
      rod(ax, ay, az, bx, by, bz, rBot, rTop, col, o = {}, matKey = 'solid') {
        const a = new THREE.Vector3(ax, ay, az), c = new THREE.Vector3(bx, by, bz);
        const dir = new THREE.Vector3().subVectors(c, a);
        const len = dir.length();
        if (len < 1e-5) return b;
        const g = new THREE.CylinderGeometry(rTop, rBot, len, o.seg ?? 5);
        const q = new THREE.Quaternion().setFromUnitVectors(_up, dir.normalize());
        g.applyQuaternion(q);
        const mid = a.add(c).multiplyScalar(0.5);
        g.translate(mid.x, mid.y, mid.z);
        add(matKey, colorize(g, col));
        return b;
      },
      /** Toit en bâtière (prisme triangulaire). */
      gable(w, h, d, col, o = {}, matKey = 'solid') {
        const hw = w * 0.5, hd = d * 0.5;
        const pos = [
          // pente +X
          0, h, -hd,  0, h, hd,   hw, 0, hd,
          0, h, -hd,  hw, 0, hd,  hw, 0, -hd,
          // pente -X
          0, h, hd,   0, h, -hd, -hw, 0, -hd,
          0, h, hd,  -hw, 0, -hd, -hw, 0, hd,
          // pignons +Z et -Z
         -hw, 0, hd,  hw, 0, hd,   0, h, hd,
          hw, 0, -hd,-hw, 0, -hd,  0, h, -hd,
        ];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        xform(g, o);
        add(matKey, colorize(g, col));
        return b;
      },
      /** Fenêtres régulières sur les 4 faces d'un bloc. */
      windows(w, h, d, cols, rows, o = {}, winCol = PAL.windowCool, matKey = 'winWarm') {
        const x = o.x ?? 0, y = o.y ?? 0, z = o.z ?? 0, ry = o.ry ?? 0;
        const cs = Math.cos(ry), sn = Math.sin(ry);
        const placeW = (lx, ly, lz, ww, wh, wd) => {
          const wx = x + lx * cs + lz * sn;
          const wz = z - lx * sn + lz * cs;
          b.box(ww, wh, wd, winCol, { x: wx, y: y + ly, z: wz, ry, centerY: true }, matKey);
        };
        const wyStep = h / (rows + 0.8);
        const ww = Math.min(0.042, (w / Math.max(1, cols)) * 0.52);
        const wd = Math.min(0.042, (d / Math.max(1, cols)) * 0.52);
        const wh = Math.min(0.048, wyStep * 0.52);
        for (let r = 0; r < rows; r++) {
          const ly = (r + 0.85) * wyStep;
          for (let c = 0; c < cols; c++) {
            const fx = cols === 1 ? 0 : (-0.36 + (c / (cols - 1)) * 0.72) * w;
            const fz = cols === 1 ? 0 : (-0.36 + (c / (cols - 1)) * 0.72) * d;
            placeW(fx, ly, d * 0.5 + 0.0055, ww, wh, 0.006);
            placeW(fx, ly, -d * 0.5 - 0.0055, ww, wh, 0.006);
            if (!o.frontOnly) {
              placeW(w * 0.5 + 0.0055, ly, fz, 0.006, wh, wd);
              placeW(-w * 0.5 - 0.0055, ly, fz, 0.006, wh, wd);
            }
          }
        }
        return b;
      },
      /** Petite maison blanche méditerranéenne (toit rouge/bordeaux/bleu/violet + panneau solaire optionnel). */
      house(x, z, w, h, d, roofCol, o = {}) {
        const y = o.y ?? 0, ry = o.ry ?? 0;
        b.box(w, h, d, o.wall ?? PAL.wallWhite, { x, y, z, ry });
        b.gable(w + 0.018, h * 0.55, d + 0.018, roofCol, { x, y: y + h, z, ry });
        b.windows(w, h, d, Math.max(1, Math.round(w / 0.09)), Math.max(1, Math.round(h / 0.095)), { x, y, z, ry });
        if (o.solar) {
          b.box(w * 0.42, 0.008, d * 0.55, PAL.solarBlue, {
            x: x + Math.cos(ry) * w * 0.22,
            y: y + h + h * 0.24,
            z: z - Math.sin(ry) * w * 0.22,
            ry, rz: -0.58, centerY: true,
          }, 'metal');
        }
        return b;
      },
      /** Le trottoir autour de la dalle (pointes en ±z), sans couleur : le même pour tous les quartiers. */
      hexRim(_rimCol, innerCol = null, o = {}) {
        const rimCol = TROTTOIR;
        const outer = o.outer ?? 0.922;
        const inner = o.inner ?? 0.856;
        const h = o.h ?? 0.02;
        const y = o.y ?? 0;
        b.cyl(outer, outer + 0.008, h, 6, rimCol, { y });
        if (innerCol !== null) {
          b.cyl(inner, inner, h + 0.004, 6, innerCol, { y });
        }
        return b;
      },
      /** Villa / maison moderne à toit plat, débord blanc, bois chaud, baies vitrées, balcon/pergola/piscine/solaire. */
      modernHouse(x, z, w, h, d, accentCol = PAL.roofTerracotta, o = {}) {
        const y = o.y ?? 0, ry = o.ry ?? 0;
        const cs = Math.cos(ry), sn = Math.sin(ry);
        const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
        // Rez-de-chaussée blanc + panneau d'accent bois/couleur
        const h1 = h * 0.52;
        const h2 = h - h1;
        b.box(w, h1, d, o.wall ?? PAL.wallWhite, { x, y, z, ry });
        // Parement d'accent vertical côté façade
        const pAcc = loc(-w * 0.34, d * 0.502);
        b.box(w * 0.28, h * 0.96, 0.012, accentCol, { x: pAcc.x, y, z: pAcc.z, ry });
        // Large baie vitrée RDC
        const pWin1 = loc(w * 0.14, d * 0.503);
        b.box(w * 0.56, h1 * 0.68, 0.012, PAL.windowCool, { x: pWin1.x, y: y + h1 * 0.12, z: pWin1.z, ry }, 'glass');
        // Des fenêtres à l'arrière et sur les côtés (sinon, vue de dos, la maison est un bloc blanc)
        const fenetres = (cx, cz, lw, ld, y0, hh) => { for (const k of [-0.24, 0.24]) { const p = loc(cx + lw * k, cz - ld * 0.503); b.box(lw * 0.26, hh * 0.5, 0.008, PAL.windowCool, { x: p.x, y: y0 + hh * 0.26, z: p.z, ry }, 'winWarm'); } for (const s of [-1, 1]) { const p = loc(cx + s * lw * 0.503, cz); b.box(0.008, hh * 0.5, ld * 0.36, PAL.windowCool, { x: p.x, y: y0 + hh * 0.26, z: p.z, ry }, 'winWarm'); } };
        fenetres(0, 0, w, d, y, h1); if (!o.singleStory) fenetres(-w * 0.06, -d * 0.06, w * 0.84, d * 0.82, y + h1, h2);
        // Dalle intermédiaire en débord
        b.box(w + 0.022, 0.016, d + 0.028, PAL.wallWhite, { x, y: y + h1 - 0.006, z, ry });
        // Étage légèrement en retrait (volume moderne)
        const w2 = o.singleStory ? 0 : w * 0.84;
        const d2 = o.singleStory ? 0 : d * 0.82;
        if (!o.singleStory) {
          const pUp = loc(-w * 0.06, -d * 0.06);
          b.box(w2, h2, d2, o.wallUpper ?? PAL.wallWhite, { x: pUp.x, y: y + h1, z: pUp.z, ry });
          // Garde-corps vitré de la terrasse avant
          const pRail = loc(0, d * 0.46);
          b.box(w * 0.92, 0.028, 0.008, PAL.windowCool, { x: pRail.x, y: y + h1 + 0.008, z: pRail.z, ry }, 'glass');
          // Fenêtres étage
          const pWin2 = loc(w2 * 0.08, -d * 0.06 + d2 * 0.503);
          b.box(w2 * 0.62, h2 * 0.56, 0.012, PAL.windowCool, { x: pWin2.x, y: y + h1 + h2 * 0.2, z: pWin2.z, ry }, 'glass');
          // Dalle de toit plat débordante + acrotère
          b.box(w2 + 0.03, 0.018, d2 + 0.03, PAL.wallWhite, { x: pUp.x, y: y + h, z: pUp.z, ry });
          b.box(w2 - 0.008, 0.012, d2 - 0.008, o.greenRoof ? PAL.grassBright : PAL.concrete, { x: pUp.x, y: y + h + 0.01, z: pUp.z, ry });
          if (o.solar) {
            const pSol = loc(-w2 * 0.1, -d * 0.06);
            b.box(w2 * 0.54, 0.01, d2 * 0.46, PAL.solarBlue, { x: pSol.x, y: y + h + 0.03 + d2 * 0.056, z: pSol.z, ry, rx: 0.24, centerY: true }, 'metal');
          } else if (o.greenRoof) {
            const pShr = loc(w2 * 0.14, -d * 0.08);
            b.ball(0.026, PAL.grassPark, { x: pShr.x, y: y + h + 0.034, z: pShr.z, detail: 0 }, 'foliage');
          }
          if (o.pergola) {
            const pPg = loc(w * 0.18, d * 0.24);
            b.box(w * 0.44, 0.008, d * 0.34, PAL.wood, { x: pPg.x, y: y + h - 0.006, z: pPg.z, ry });
            b.rod(pPg.x + cs * w * 0.18, y + h1, pPg.z - sn * w * 0.18, pPg.x + cs * w * 0.18, y + h - 0.006, pPg.z - sn * w * 0.18, 0.007, 0.007, PAL.woodDark);
          }
        } else {
          // Maison plain-pied contemporaine à toit plat
          b.box(w + 0.026, 0.018, d + 0.026, PAL.wallWhite, { x, y: y + h1, z, ry });
          b.box(w - 0.01, 0.01, d - 0.01, o.greenRoof ? PAL.grassBright : PAL.concrete, { x, y: y + h1 + 0.01, z, ry });
          if (o.solar) {
            b.box(w * 0.56, 0.01, d * 0.52, PAL.solarBlue, { x, y: y + h1 + 0.028 + d * 0.058, z, ry, rx: 0.22, centerY: true }, 'metal');
          }
        }
        if (o.pool) {
          const pPool = loc(0, d * 0.72);
          b.box(w * 0.68, 0.012, d * 0.34, PAL.wallWhite, { x: pPool.x, y, z: pPool.z, ry });
          b.box(w * 0.58, 0.015, d * 0.26, PAL.waterPool, { x: pPool.x, y: y + 0.002, z: pPool.z, ry }, 'water');
        }
        return b;
      },
      /** Immeuble résidentiel moderne R+2 → R+5 à bandeaux horizontaux, façade d'accent & toit végétalisé/solaire. */
      modernMidrise(x, z, w, h, d, accentCol = PAL.roofTerracotta, o = {}) {
        const y = o.y ?? 0, ry = o.ry ?? 0;
        const cs = Math.cos(ry), sn = Math.sin(ry);
        const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
        const floors = Math.max(2, o.floors ?? Math.round(h / 0.082));
        // Corps principal blanc
        b.box(w, h, d, o.wall ?? PAL.wallWhite, { x, y, z, ry });
        // Panneau d'accent sur une aile (terracotta, bleu, corail, ocre, sauge...)
        const pSide = loc(-w * 0.32, 0);
        b.box(w * 0.38, h * 0.99, d + 0.008, accentCol, { x: pSide.x, y, z: pSide.z, ry });
        // Bandeaux horizontaux blanc cassé à chaque étage + fenêtres vitrées
        for (let f = 1; f < floors; f++) {
          const fy = y + (f / floors) * h;
          b.box(w + 0.014, 0.011, d + 0.014, PAL.wallWhite, { x, y: fy - 0.005, z, ry });
        }
        b.windows(w, h, d, Math.max(2, Math.round(w / 0.085)), floors, { x, y, z, ry }, PAL.windowCool, o.lit ? 'winWarm' : 'solid');
        // Acrotère de toit plat
        b.box(w + 0.016, 0.02, d + 0.016, PAL.wallWhite, { x, y: y + h, z, ry });
        const topY = y + h + 0.012;
        if (o.solar) {
          b.box(w * 0.88, 0.01, d * 0.88, PAL.concrete, { x, y: topY - 0.004, z, ry });
          b.box(w * 0.62, 0.01, d * 0.44, PAL.solarBlue, { x, y: topY + 0.016, z, ry, rx: 0.25, centerY: true }, 'metal');
        } else if (o.greenRoof !== false) {
          b.box(w * 0.86, 0.014, d * 0.86, PAL.grassBright, { x, y: topY - 0.002, z, ry });
          const pT = loc(w * 0.16, d * 0.12);
          b.ball(0.026, PAL.grassPark, { x: pT.x, y: topY + 0.022, z: pT.z, detail: 0 }, 'foliage');
          const pH = loc(-w * 0.2, -d * 0.14);
          b.box(w * 0.24, 0.028, d * 0.24, PAL.wallCool, { x: pH.x, y: topY, z: pH.z, ry });
        } else {
          b.box(w * 0.88, 0.01, d * 0.88, PAL.concrete, { x, y: topY - 0.004, z, ry });
          b.box(w * 0.28, 0.032, d * 0.28, PAL.wallCool, { x, y: topY, z, ry });
        }
        return b;
      },
      /** Petit arbre stylisé pour garnir les quartiers. */
      tree(x, z, s = 1, col = PAL.foliageOlive, o = {}) {
        const y = o.y ?? 0;
        b.cyl(0.012 * s, 0.018 * s, 0.11 * s, 5, PAL.bark, { x, y, z });
        b.ball(0.068 * s, col, { x, y: y + 0.15 * s, z, detail: 1 }, 'foliage');
        return b;
      },
      /** Petit sapin stylisé. */
      pine(x, z, s = 1, col = PAL.foliagePine, o = {}) {
        const y = o.y ?? 0;
        b.cyl(0.01 * s, 0.016 * s, 0.08 * s, 5, PAL.bark, { x, y, z });
        b.cone(0.085 * s, 0.16 * s, 6, col, { x, y: y + 0.06 * s, z });
        b.cone(0.062 * s, 0.14 * s, 6, col, { x, y: y + 0.16 * s, z });
        b.cone(0.038 * s, 0.12 * s, 6, col, { x, y: y + 0.25 * s, z });
        return b;
      },
      /** Petit palmier stylisé. */
      palm(x, z, s = 1, o = {}) {
        const y = o.y ?? 0;
        const h = 0.28 * s;
        b.rod(x, y, z, x + 0.04 * s, y + h, z, 0.016 * s, 0.010 * s, PAL.bark);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          b.box(0.024 * s, 0.008 * s, 0.14 * s, 0x7c9632, {
            x: x + 0.04 * s + Math.sin(a) * 0.06 * s,
            y: y + h - 0.01 * s,
            z: z + Math.cos(a) * 0.06 * s,
            ry: a, rx: 0.42, centerY: true,
          }, 'doubleSide');
        }
        return b;
      },
      /** Petite digue côtière blanche en arc (variante 'digue'). */
      seawall(r = 0.88, h = 0.13) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          if (i > 2) continue;
          b.box(0.86, h, 0.09, PAL.wallCool, {
            x: Math.cos(a) * r * 0.86, y: 0, z: Math.sin(a) * r * 0.86, ry: -a + Math.PI / 2,
          });
          b.box(0.88, 0.022, 0.11, PAL.wallWhite, {
            x: Math.cos(a) * r * 0.86, y: h, z: Math.sin(a) * r * 0.86, ry: -a + Math.PI / 2,
          });
        }
        return b;
      },
      /** Construit le THREE.Group final (1 maillage par matériau utilisé). */
      build(name) {
        const g = new THREE.Group();
        g.name = name;
        for (const [matKey, geos] of Object.entries(buckets)) {
          const mesh = new THREE.Mesh(merge(geos), MAT[matKey] || MAT.solid);
          mesh.name = `${name}_${matKey}`;
          mesh.castShadow = matKey !== 'soil' && !matKey.startsWith('neon') && matKey !== 'smoke' && matKey !== 'water';
          mesh.receiveShadow = true;
          g.add(mesh);
        }
        return g;
      },
    };
    return b;
  }

  /** Base hexagonale pointy-top parfaitement alignée (R = 0.998, compatible web_cites & arbres/). */
  function hexBase(soilCol = PAL.concrete, cliffH = 0.22, o = {}) {
    const r = o.radius ?? 0.998;
    const g = new THREE.Group();
    g.name = 'socle_hex';
    const soilGeo = new THREE.CylinderGeometry(r * 0.925, r * 0.925, 0.032, 6);
    soilGeo.translate(0, -0.015, 0);
    const soil = new THREE.Mesh(colorize(soilGeo, (x, y, z, _i, out) => {
      _c1.setHex(soilCol);
      if (o.soilDark !== undefined) {
        _c2.setHex(o.soilDark);
        out.copy(_c2).lerp(_c1, Math.min(1, Math.hypot(x, z) / r * 0.75 + 0.25));
      } else {
        out.copy(_c1).multiplyScalar(y > -0.01 ? 1.03 : 0.8);
      }
    }), MAT.soil);
    soil.name = 'sol';
    soil.receiveShadow = true;

    const cliffGeo = new THREE.CylinderGeometry(r, r, cliffH, 6);
    cliffGeo.translate(0, -cliffH * 0.5 - 0.02, 0);
    const bevelGeo = new THREE.CylinderGeometry(r * 0.996, r, 0.028, 6);
    bevelGeo.translate(0, -0.024, 0);
    const cliff = new THREE.Mesh(merge([
      colorize(cliffGeo, (_x, y, _z, _i, out) => {
        _c1.setHex(o.cliffShade ?? PAL.cliffShade);
        _c2.setHex(o.cliffColor ?? PAL.cliffWhite);
        out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, (y + cliffH + 0.02) / cliffH)) * 0.85 + 0.15);
      }),
      colorize(bevelGeo, (_x, y, _z, _i, out) => {
        _c1.setHex(0xd6d3e4);
        _c2.setHex(o.rimColor ?? 0xf7f5fb);
        out.copy(_c1).lerp(_c2, Math.max(0, Math.min(1, (y + 0.038) / 0.028)));
      }),
    ]), MAT.cliff);
    cliff.name = 'falaise';
    cliff.castShadow = true;
    cliff.receiveShadow = true;
    g.add(soil, cliff);
    return g;
  }

  /** Mesure triangles / sommets / dimensions d'un Object3D. */
  function measure(obj) {
    let triangles = 0, vertices = 0, meshes = 0;
    obj.traverse((n) => {
      if (n.isMesh) {
        meshes++;
        const count = n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count;
        vertices += n.geometry.attributes.position.count;
        triangles += Math.round(count / 3);
      }
    });
    const box = new THREE.Box3().setFromObject(obj);
    const sz = box.getSize(new THREE.Vector3());
    return { meshes, vertices, triangles, size: { x: +sz.x.toFixed(3), y: +sz.y.toFixed(3), z: +sz.z.toFixed(3) } };
  }

  /** La nuit (n : 0 jour → 1 nuit, U.uNight du moteur) : fenêtres et accents s'allument. */
  function nuit(n) {
    for (const m of Object.values(MAT)) {
      if (!m.userData.e0) continue;
      m.emissiveIntensity = m.userData.e0 * (1 + n * (m === MAT.winWarm ? 9 : m === MAT.lava ? 0.4 : 4));
    }
  }
  /** La saison du moteur (0 hiver … 3 automne) : teinte du feuillage des quartiers. */
  const TEINTES = [0xc8d0d8, 0xd6f5c4, 0xffffff, 0xffc890];
  function saison(s) { MAT.foliage.color.setHex(TEINTES[s] ?? 0xffffff); }

  return { THREE, PAL, MAT, colorize, merge, makeBuilder, hexBase, makeRng, measure, nuit, saison };
}

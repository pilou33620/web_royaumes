// ─────────────────────────────────────────────────────────────────────────────
//  transports.js — Modèles 3D des quartiers de transports (port, aerodrome,
//  gare, transports), niveaux 1–3 et variantes spécialisées.
//  Style city-builder dense et fidèle aux captures : bordures hexagonales
//  colorées, terminaux blancs épurés et courbes, conteneurs colorés, quais
//  côtiers nets, véhicules/bus/trams/camions/avions ancrés au sol, kiosques,
//  réservoirs, bagages, arbres/palmiers, bornes et lampadaires.
//  Chaque variante spécialisée conserve la base principale du quartier et y
//  AJOUTE ses équipements dédiés.
// ─────────────────────────────────────────────────────────────────────────────

const HEX_R_SOIL = 0.918;

const RIM_COLS = {
  port: 0x466d82,       // bleu-ardoise maritime (moitié terre uniquement)
  aerodrome: 0x5d728a,  // bleu-ardoise piste
  gare: 0x8c6d5c,       // terre-cuite ardoise chaleureux
  transports: 0x4e7c8c, // bleu-acier sarcelle
};

/** Renvoie les sommets pointy-top (sens CCW vu de +Y) d'un hexagone de rayon r. */
function hexPoints(r = HEX_R_SOIL) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pts.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  return pts;
}

/** Découpe un polygone convexe 2D [x,z] contre un demi-plan nx*x + nz*z >= d. */
function clipPoly(pts, nx, nz, d) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const da = nx * a[0] + nz * a[1] - d;
    const db = nx * b[0] + nz * b[1] - d;
    if (da >= 0) {
      out.push(a);
      if (db < 0) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    } else if (db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** Ajoute une nappe plate (polygone convexe dans le plan XZ, normale +Y). */
function addPolyXZ(THREE, colorize, b, matKey, pts, y, col) {
  if (pts.length < 3) return;
  const pos = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[0], p1 = pts[i], p2 = pts[i + 1];
    // Ordre CCW vu de +Y => normale (0, 1, 0)
    pos.push(p0[0], y, p0[1], p1[0], y, p1[1], p2[0], y, p2[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  b.add(matKey, colorize(g, col));
}

/** Ajoute un socle plat extrudé sur un polygone convexe XZ. */
function addExtrudedPolyXZ(THREE, colorize, b, matKey, pts, y0, y1, col) {
  if (pts.length < 3) return;
  const pos = [];
  const n = pts.length;
  // Dessus (+Y)
  for (let i = 1; i < n - 1; i++) {
    const p0 = pts[0], p1 = pts[i], p2 = pts[i + 1];
    pos.push(p0[0], y1, p0[1], p1[0], y1, p1[1], p2[0], y1, p2[1]);
  }
  // Côtés
  for (let i = 0; i < n; i++) {
    const a = pts[i], c = pts[(i + 1) % n];
    pos.push(
      a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1],
      a[0], y0, a[1], c[0], y1, c[1], a[0], y1, a[1],
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  b.add(matKey, colorize(g, col));
}

export function createTransports(kit) {
  const { THREE, PAL, colorize, makeBuilder, hexBase, makeRng } = kit;

  const CONTAINER_COLS = [
    PAL.indRed, PAL.roofBlue, PAL.ecoGreen, PAL.indOrange, PAL.indYellow, PAL.wallCool,
  ];
  const CAR_COLS = [
    PAL.indRed, PAL.roofBlue, PAL.wallWhite, PAL.indYellow, PAL.ecoGreen, PAL.indOrange, PAL.roofBurgundy,
  ];

  // ── Helpers d'assemblage & bordures hexagonales ───────────────────────────

  function finish(id, soilCol, buildFn, opts = {}, baseOpts = {}) {
    const g = new THREE.Group();
    g.name = id;
    if (opts.includeBase !== false) {
      g.add(hexBase(soilCol, opts.cliffHeight ?? 0.22, baseOpts));
    }
    const b = makeBuilder();
    buildFn(b);
    g.add(b.build(id));
    return g;
  }

  /**
   * Dalle terrestre avec bordure hexagonale colorée pointy-top (b.hexRim)
   * et plateau intérieur propre pour éviter tout enfouissement de marquage.
   * Retourne la hauteur exacte ly >= 0.020 sur laquelle poser les éléments.
   */
  function landDeck(b, rimCol, innerSoilCol, o = {}) {
    const outer = o.outer ?? 0.922;
    const inner = o.inner ?? 0.858;
    const h = o.h ?? 0.018;
    b.hexRim(rimCol, null, { outer, inner, h, y: 0 });
    addPolyXZ(THREE, colorize, b, 'soil', hexPoints(inner), h + 0.001, innerSoilCol);
    return h + 0.002;
  }

  /** Bordure côtière nette sur la moitié terre du hex uniquement (z <= zCut). */
  function portQuayRim(b, zCut, h, rimCol = RIM_COLS.port, copingCol = PAL.wallWhite) {
    const outerPts = clipPoly(hexPoints(0.916), 0, -1, -zCut);
    const n = outerPts.length;
    const rimW = 0.052;
    const eps = 0.008;
    for (let i = 0; i < n; i++) {
      const a = outerPts[i];
      const c = outerPts[(i + 1) % n];
      const isSeaEdge = Math.abs(a[1] - zCut) < eps && Math.abs(c[1] - zCut) < eps;
      if (isSeaEdge) continue;
      const dx = c[0] - a[0];
      const dz = c[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.02) continue;
      const mx = (a[0] + c[0]) * 0.5;
      const mz = (a[1] + c[1]) * 0.5;
      let nx = dz / len;
      let nz = -dx / len;
      if (nx * (0 - mx) + nz * (zCut - 0.35 - mz) < 0) {
        nx = -nx;
        nz = -nz;
      }
      const ry = -Math.atan2(dz, dx);
      b.box(len + 0.004, 0.018, rimW, rimCol, {
        x: mx + nx * rimW * 0.48,
        y: h - 0.004,
        z: mz + nz * rimW * 0.48,
        ry,
      });
      b.box(len + 0.002, 0.007, 0.013, copingCol, {
        x: mx + nx * (rimW * 0.9),
        y: h + 0.011,
        z: mz + nz * (rimW * 0.9),
        ry,
      });
    }
  }

  /** Bassin d'eau turquoise coupé proprement sur le bord hexagonal. */
  function waterBasin(b, zCut, o = {}) {
    const deep = !!o.deep;
    const yWater = o.yWater ?? 0.008;
    const r = o.r ?? HEX_R_SOIL;
    const seaPts = clipPoly(hexPoints(r), 0, 1, zCut);
    const midPts = clipPoly(hexPoints(r), 0, 1, zCut + (o.band ?? 0.16));
    const shallowCol = o.shallowCol ?? (deep ? PAL.water : PAL.waterShallow);
    const deepCol = o.deepCol ?? (deep ? 0x195e8a : PAL.water);

    addPolyXZ(THREE, colorize, b, 'water', seaPts, yWater, shallowCol);
    if (midPts.length >= 3) {
      addPolyXZ(THREE, colorize, b, 'water', midPts, yWater + 0.002, deepCol);
    }
    const wLine = Math.min(1.50, 2 * Math.sqrt(Math.max(0.01, r * r - zCut * zCut)) * 0.87);
    b.box(wLine, 0.004, 0.024, 0xe8fcff, { x: 0, y: yWater + 0.004, z: zCut + 0.022 }, 'doubleSide');
  }

  /** Quai surélevé (terre côté -Z) avec bordure côtière, défenses et bittes d'amarrage. */
  function quayDeck(b, zCut, h = 0.085, deckCol = PAL.concrete, edgeCol = PAL.wallWhite, o = {}) {
    const r = o.r ?? HEX_R_SOIL;
    const landPts = clipPoly(hexPoints(r), 0, -1, -zCut);
    addExtrudedPolyXZ(THREE, colorize, b, 'solid', landPts, 0, h, deckCol);

    const hw = Math.sqrt(Math.max(0.01, (r * 0.94) ** 2 - zCut * zCut));
    const span = Math.min(1.46, hw * 1.86);
    b.box(span, 0.022, 0.056, edgeCol, { x: 0, y: h - 0.012, z: zCut - 0.02 });
    // Liseré jaune de sécurité côté eau
    b.box(span * 0.94, 0.005, 0.014, o.stripeCol ?? PAL.indYellow, { x: 0, y: h + 0.008, z: zCut - 0.044 });
    // Défenses noires sur la paroi verticale
    const nF = o.fenders ?? 4;
    for (let i = 0; i < nF; i++) {
      const fx = nF === 1 ? 0 : (-0.42 + (i / (nF - 1)) * 0.84) * span;
      b.box(0.032, h * 0.65, 0.022, PAL.indDark, { x: fx, y: h * 0.12, z: zCut + 0.008 });
    }
    // Bittes d'amarrage
    if (o.bollards !== false) {
      const nb = o.bollards ?? 4;
      for (let i = 0; i < nb; i++) {
        const bx = nb === 1 ? 0 : (-0.40 + (i / (nb - 1)) * 0.80) * span;
        b.cyl(0.015, 0.019, 0.032, 6, PAL.indDark, { x: bx, y: h, z: zCut - 0.026 }, 'metal');
      }
    }
    // Bordure côtière nette sur le bord terrestre uniquement
    if (o.rim !== false) {
      portQuayRim(b, zCut, h, o.rimCol ?? RIM_COLS.port, o.copingCol ?? PAL.wallWhite);
    }
    return h;
  }

  // ── Props & petits véhicules partagés ─────────────────────────────────────

  /** Petit arbre en fleurs (cerisier/parvis). */
  function blossomTree(b, x, z, s = 1, col = PAL.blossomPink, o = {}) {
    const y = o.y ?? 0;
    b.cyl(0.011 * s, 0.017 * s, 0.105 * s, 5, PAL.bark, { x, y, z });
    b.ball(0.068 * s, col, { x, y: y + 0.14 * s, z, detail: 1 }, 'foliage');
    b.ball(0.044 * s, PAL.blossomWhite, { x: x + 0.035 * s, y: y + 0.165 * s, z: z + 0.02 * s, detail: 0 }, 'foliage');
  }

  /** Lampadaire urbain moderne. */
  function lamp(b, x, z, y = 0, h = 0.21, glowMat = 'neonGold', glowCol = PAL.neonGold) {
    b.cyl(0.006, 0.009, h, 5, PAL.indSteel, { x, y, z }, 'metal');
    b.box(0.022, 0.008, 0.012, PAL.indDark, { x, y: y + h - 0.002, z });
    b.ball(0.015, glowCol, { x, y: y + h + 0.007, z, detail: 0 }, glowMat);
  }

  /** Borne / bollard urbain ou portuaire. */
  function bollard(b, x, y, z, col = PAL.indDark, s = 1) {
    b.cyl(0.009 * s, 0.011 * s, 0.036 * s, 6, col, { x, y, z }, 'metal');
    b.cyl(0.010 * s, 0.010 * s, 0.008 * s, 6, PAL.indYellow, { x, y: y + 0.024 * s, z });
  }

  /** Banc en bois pour parvis et quais. */
  function bench(b, x, y, z, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    b.box(0.11 * s, 0.012 * s, 0.034 * s, PAL.wood, off(0, 0.018 * s, 0));
    b.box(0.11 * s, 0.022 * s, 0.009 * s, PAL.woodDark, off(0, 0.030 * s, -0.013 * s));
    for (const lx of [-0.042, 0.042]) {
      b.box(0.01 * s, 0.022 * s, 0.03 * s, PAL.indDark, off(lx * s, 0, 0), 'metal');
    }
  }

  /** Petite voiture citadine avec roues et habitacle vitré. */
  function car(b, x, y, z, col = PAL.indRed, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    b.box(0.105 * s, 0.032 * s, 0.056 * s, col, off(0, 0.012 * s, 0));
    b.box(0.058 * s, 0.026 * s, 0.048 * s, PAL.windowCool, off(-0.004 * s, 0.040 * s, 0), 'glass');
    b.box(0.052 * s, 0.007 * s, 0.046 * s, col, off(-0.004 * s, 0.064 * s, 0));
    for (const wx of [-0.032, 0.032]) {
      b.cyl(0.012 * s, 0.012 * s, 0.062 * s, 6, PAL.indDark, { ...off(wx * s, 0.012 * s, 0), rx: Math.PI * 0.5, centerY: true });
    }
    // Phares avant
    for (const wz of [-0.016, 0.016]) {
      b.box(0.006 * s, 0.009 * s, 0.012 * s, PAL.neonGold, off(0.052 * s, 0.024 * s, wz * s), 'neonGold');
    }
  }

  /** Camion de fret / logistique avec remorque fermée. */
  function truck(b, x, y, z, cabCol = PAL.indOrange, cargoCol = PAL.wallWhite, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    // Châssis
    b.box(0.20 * s, 0.014 * s, 0.072 * s, PAL.indDark, off(0, 0.016 * s, 0));
    // Remorque
    b.box(0.135 * s, 0.078 * s, 0.076 * s, cargoCol, off(-0.03 * s, 0.028 * s, 0));
    // Bande couleur latérale
    b.box(0.138 * s, 0.014 * s, 0.080 * s, cabCol, off(-0.03 * s, 0.048 * s, 0));
    // Cabine
    b.box(0.058 * s, 0.062 * s, 0.072 * s, cabCol, off(0.072 * s, 0.026 * s, 0));
    b.box(0.014 * s, 0.026 * s, 0.062 * s, PAL.windowCool, off(0.098 * s, 0.054 * s, 0), 'glass');
    for (const wx of [-0.068, -0.022, 0.072]) {
      b.cyl(0.014 * s, 0.014 * s, 0.08 * s, 6, PAL.indDark, { ...off(wx * s, 0.014 * s, 0), rx: Math.PI * 0.5, centerY: true });
    }
  }

  /** Chariot à bagages d'aéroport (tracteur + remorque à valises colorées). */
  function baggageCart(b, x, y, z, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    // Tracteur jaune
    b.box(0.052 * s, 0.026 * s, 0.038 * s, PAL.indYellow, off(0.048 * s, 0.009 * s, 0));
    b.box(0.026 * s, 0.022 * s, 0.034 * s, PAL.windowCool, off(0.042 * s, 0.032 * s, 0), 'glass');
    // Attelage & remorque
    b.box(0.022 * s, 0.006 * s, 0.008 * s, PAL.indDark, off(0.014 * s, 0.014 * s, 0));
    b.box(0.084 * s, 0.012 * s, 0.042 * s, PAL.concreteDark, off(-0.036 * s, 0.009 * s, 0));
    // Valises colorées
    b.box(0.024 * s, 0.018 * s, 0.030 * s, PAL.indRed, off(-0.056 * s, 0.021 * s, 0));
    b.box(0.022 * s, 0.022 * s, 0.028 * s, PAL.roofBlue, off(-0.032 * s, 0.021 * s, 0));
    b.box(0.020 * s, 0.016 * s, 0.026 * s, PAL.ecoGreen, off(-0.010 * s, 0.021 * s, 0));
    for (const wx of [-0.062, -0.012, 0.048]) {
      b.cyl(0.009 * s, 0.009 * s, 0.046 * s, 6, PAL.indDark, { ...off(wx * s, 0.009 * s, 0), rx: Math.PI * 0.5, centerY: true });
    }
  }

  /** Réservoir de carburant (portuaire ou aviation). */
  function fuelTank(b, x, y, z, r = 0.062, h = 0.125, col = PAL.wallWhite, bandCol = PAL.indOrange) {
    b.cyl(r + 0.008, r + 0.012, 0.016, 10, PAL.concreteDark, { x, y, z });
    b.cyl(r, r, h, 12, col, { x, y: y + 0.014, z });
    b.cyl(r + 0.002, r + 0.002, 0.018, 12, bandCol, { x, y: y + 0.014 + h * 0.62, z });
    b.ball(r * 0.98, col, { x, y: y + 0.014 + h, z, sy: 0.34, detail: 1 });
    b.cyl(0.006, 0.006, 0.028, 5, PAL.indSteel, { x: x + r * 0.4, y: y + 0.014 + h + r * 0.2, z }, 'metal');
  }

  /** Petit kiosque / café / billetterie à auvent rayé. */
  function kiosk(b, x, y, z, accentCol = PAL.roofBlue, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    b.box(0.14 * s, 0.095 * s, 0.10 * s, PAL.wallWhite, off(0, 0, 0));
    b.box(0.10 * s, 0.044 * s, 0.01 * s, PAL.windowCool, off(0, 0.036 * s, 0.052 * s), 'glass');
    b.box(0.155 * s, 0.016 * s, 0.115 * s, accentCol, off(0, 0.095 * s, 0));
    // Auvent avant
    b.box(0.145 * s, 0.01 * s, 0.055 * s, accentCol, { ...off(0, 0.072 * s, 0.072 * s), rx: 0.28, centerY: true });
    b.box(0.032 * s, 0.012 * s, 0.056 * s, PAL.wallWhite, { ...off(-0.04 * s, 0.073 * s, 0.072 * s), rx: 0.28, centerY: true });
    b.box(0.032 * s, 0.012 * s, 0.056 * s, PAL.wallWhite, { ...off(0.04 * s, 0.073 * s, 0.072 * s), rx: 0.28, centerY: true });
  }

  /** Abri bus / navette vitré avec banc. */
  function busShelter(b, x, y, z, accentCol = PAL.roofBlue, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    b.box(0.24 * s, 0.014 * s, 0.095 * s, PAL.wallWhite, off(0, 0.105 * s, 0));
    b.box(0.245 * s, 0.01 * s, 0.016 * s, accentCol, off(0, 0.108 * s, 0.046 * s));
    b.box(0.22 * s, 0.095 * s, 0.008 * s, PAL.windowCool, off(0, 0.008 * s, -0.04 * s), 'glass');
    b.box(0.14 * s, 0.012 * s, 0.026 * s, PAL.wood, off(0, 0.024 * s, -0.018 * s));
    for (const px of [-0.10, 0.10]) {
      b.cyl(0.006 * s, 0.007 * s, 0.108 * s, 5, PAL.indSteel, off(px * s, 0, 0.038 * s), 'metal');
    }
  }

  /** Entrepôt / hangar utilitaire avec portes sectionnelles. */
  function warehouseShed(b, x, y, z, w, h, d, roofCol, o = {}) {
    const ry = o.ry ?? 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    b.box(w, h, d, o.wall ?? PAL.wallWhite, off(0, 0, 0));
    if (o.gable) {
      b.gable(w + 0.024, o.roofH ?? 0.09, d + 0.024, roofCol, off(0, h, 0));
    } else {
      b.box(w + 0.02, 0.024, d + 0.02, roofCol, off(0, h - 0.004, 0));
    }
    const doors = o.doors ?? 2;
    for (let i = 0; i < doors; i++) {
      const lx = doors === 1 ? 0 : (-0.30 + (i / (doors - 1)) * 0.60) * w;
      b.box(Math.min(0.11, (w / doors) * 0.6), h * 0.58, 0.01, o.doorCol ?? PAL.concreteDark, off(lx, 0, d * 0.5 + 0.003));
    }
    // Aérateur de toiture
    b.box(0.055, 0.024, 0.055, PAL.indSteel, off(w * 0.24, h + (o.gable ? 0.03 : 0.018), 0), 'metal');
  }

  /** Amas de caisses bois & fûts de fret. */
  function cargoCrateCluster(b, x, y, z, rng) {
    b.box(0.064, 0.052, 0.064, PAL.wood, { x, y, z });
    b.box(0.052, 0.044, 0.052, PAL.woodDark, { x: x + 0.058, y, z: z + 0.012 });
    b.box(0.044, 0.038, 0.044, PAL.wood, { x: x + 0.02, y: y + 0.052, z: z + 0.004 });
    b.cyl(0.018, 0.018, 0.046, 6, rng.pick([PAL.indRed, PAL.roofBlue, PAL.indOrange]), { x: x - 0.054, y, z: z + 0.024 });
    b.cyl(0.018, 0.018, 0.046, 6, rng.pick([PAL.indYellow, PAL.ecoGreen]), { x: x - 0.042, y, z: z - 0.024 });
  }

  /** Bande de route goudronnée avec marquages axiaux. */
  function roadStripe(b, x, y, z, len, w, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    b.box(len, 0.008, w, PAL.asphalt, off(0, 0, 0), 'soil');
    const nDash = Math.max(3, Math.floor(len / 0.17));
    for (let i = 0; i < nDash; i++) {
      const lx = (-0.42 + (i / (nDash - 1)) * 0.84) * len;
      b.box(0.075, 0.003, 0.012, PAL.roadLine, off(lx, 0.008, 0));
    }
  }

  /** Petit parking strié avec voitures garées. */
  function parkingLot(b, x, y, z, w, d, rng, o = {}) {
    const ry = o.ry ?? 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    const slots = o.slots ?? 3;
    b.box(w, 0.008, d, PAL.asphalt, off(0, 0, 0), 'soil');
    for (let i = 0; i <= slots; i++) {
      const lx = (-0.5 + i / slots) * (w * 0.92);
      b.box(0.009, 0.003, d * 0.78, PAL.roadLine, off(lx, 0.008, 0));
    }
    const maxCars = o.cars ?? slots;
    for (let i = 0; i < slots && i < maxCars; i++) {
      if (o.skip && o.skip.includes(i)) continue;
      const lx = (-0.5 + (i + 0.5) / slots) * (w * 0.92);
      const cp = off(lx, 0.008, 0);
      car(b, cp.x, cp.y, cp.z, rng.pick(CAR_COLS), ry + Math.PI * 0.5, o.carScale ?? 0.88);
    }
  }

  /** Conteneur maritime nervuré. */
  function container(b, x, y, z, col, ry = 0, s = 1) {
    const w = 0.21 * s, h = 0.088 * s, d = 0.095 * s;
    b.box(w, h, d, col, { x, y, z, ry });
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (const off of [-0.065 * s, 0, 0.065 * s]) {
      b.box(0.012 * s, h * 0.9, d + 0.006 * s, 0xffffff, {
        x: x + off * cs, y: y + h * 0.05, z: z - off * sn, ry,
      });
    }
    b.box(0.008 * s, h * 0.78, d * 0.82, PAL.indDark, {
      x: x + (w * 0.5 + 0.002) * cs, y: y + h * 0.11, z: z - (w * 0.5 + 0.002) * sn, ry,
    });
  }

  /** Pile de conteneurs colorés. */
  function containerStack(b, x, y, z, cols, rows, colPool, rng, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let c = 0; c < cols; c++) {
      const lz = (c - (cols - 1) * 0.5) * 0.112 * s;
      const height = Array.isArray(rows) ? rows[c] : rows;
      for (let r = 0; r < height; r++) {
        container(b, x + lz * sn, y + r * 0.089 * s, z + lz * cs, rng.pick(colPool), ry, s);
      }
    }
  }

  /** Grue portique de quai (STS) orange/blanche avec câble & palonnier connectés. */
  function gantryCrane(b, x, y, z, col = PAL.indOrange, s = 1, o = {}) {
    const h = (o.h ?? 0.62) * s;
    const legW = 0.22 * s;
    const legD = 0.18 * s;
    const boomFront = (o.boomFront ?? 0.42) * s;
    const boomBack = (o.boomBack ?? 0.24) * s;
    const r = 0.017 * s;

    const xs = [-legW * 0.5, legW * 0.5];
    const zs = [-legD * 0.5, legD * 0.5];
    for (const lx of xs) {
      for (const lz of zs) {
        b.box(0.028 * s, 0.026 * s, 0.045 * s, PAL.indDark, { x: x + lx, y, z: z + lz });
        b.rod(x + lx, y + 0.02 * s, z + lz, x + lx * 0.85, y + h, z + lz * 0.72, r, r * 0.85, col);
      }
      b.box(0.02 * s, 0.026 * s, legD + 0.03 * s, col, { x: x + lx, y: y + 0.025 * s, z });
      b.box(0.016 * s, 0.018 * s, legD * 0.9, col, { x: x + lx * 0.94, y: y + h * 0.42, z });
    }
    b.box(legW * 0.96, 0.032 * s, legD * 0.88, col, { x, y: y + h * 0.68, z });
    b.box(0.088 * s, 0.036 * s, boomFront + boomBack, col, {
      x, y: y + h * 0.68, z: z + (boomFront - boomBack) * 0.5,
    });
    b.box(0.096 * s, 0.018 * s, boomFront + boomBack, PAL.wallWhite, {
      x, y: y + h * 0.715, z: z + (boomFront - boomBack) * 0.5,
    });
    const apexY = y + h * 1.12;
    b.rod(x - legW * 0.42, y + h, z - legD * 0.36, x, apexY, z, r * 0.85, r * 0.65, col);
    b.rod(x + legW * 0.42, y + h, z - legD * 0.36, x, apexY, z, r * 0.85, r * 0.65, col);
    b.rod(x - legW * 0.42, y + h, z + legD * 0.36, x, apexY, z, r * 0.85, r * 0.65, col);
    b.rod(x + legW * 0.42, y + h, z + legD * 0.36, x, apexY, z, r * 0.85, r * 0.65, col);
    b.rod(x, apexY, z, x, y + h * 0.72, z + boomFront * 0.92, 0.006 * s, 0.005 * s, PAL.indSteel, {}, 'metal');
    b.rod(x, apexY, z, x, y + h * 0.72, z - boomBack * 0.88, 0.006 * s, 0.005 * s, PAL.indSteel, {}, 'metal');
    b.box(0.056 * s, 0.052 * s, 0.072 * s, PAL.wallWhite, { x: x + 0.055 * s, y: y + h * 0.63, z: z + 0.06 * s });
    b.box(0.012 * s, 0.032 * s, 0.05 * s, PAL.windowCool, { x: x + 0.084 * s, y: y + h * 0.64, z: z + 0.06 * s }, 'glass');
    b.ball(0.018 * s, PAL.neonOrange, { x, y: apexY + 0.018 * s, z, detail: 0 }, 'neonOrange');

    if (o.carrying) {
      const cz = z + boomFront * (o.carryOffset ?? 0.58);
      const cy = y + h * 0.34;
      const cScale = s * 0.78;
      const topY = cy + 0.088 * cScale;
      const trolleyBotY = y + h * 0.68 - 0.015 * s;
      // Chariot ancré sous la flèche
      b.box(0.064 * s, 0.032 * s, 0.064 * s, PAL.indDark, { x, y: trolleyBotY, z: cz });
      // Palonnier (spreader) posé flush sur le conteneur
      b.box(0.145 * s, 0.012 * s, 0.072 * s, PAL.indDark, { x, y: topY - 0.002 * s, z: cz });
      // 4 câbles de levage acier reliant le chariot au palonnier
      for (const cxOff of [-0.022 * s, 0.022 * s]) {
        for (const czOff of [-0.018 * s, 0.018 * s]) {
          b.rod(x + cxOff, trolleyBotY + 0.004 * s, cz + czOff, x + cxOff, topY, cz + czOff, 0.0045 * s, 0.0045 * s, PAL.indDark, {}, 'metal');
        }
      }
      container(b, x, cy, cz, o.carrying, 0, cScale);
    }
  }

  /** Petite grue de port orientable. */
  function miniCrane(b, x, y, z, col = PAL.indYellow, ry = 0.6, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.cyl(0.045 * s, 0.055 * s, 0.06 * s, 6, PAL.concreteDark, { x, y, z });
    b.cyl(0.028 * s, 0.032 * s, 0.14 * s, 6, col, { x, y: y + 0.055 * s, z });
    b.box(0.075 * s, 0.07 * s, 0.095 * s, col, { x, y: y + 0.18 * s, z, ry });
    b.box(0.06 * s, 0.04 * s, 0.015 * s, PAL.windowCool, {
      x: x + sn * 0.05 * s, y: y + 0.2 * s, z: z + cs * 0.05 * s, ry,
    }, 'glass');
    const tx = x + sn * 0.28 * s, ty = y + 0.44 * s, tz = z + cs * 0.28 * s;
    b.rod(x, y + 0.22 * s, z, tx, ty, tz, 0.016 * s, 0.01 * s, col);
    b.rod(tx, ty, tz, tx, y + 0.24 * s, tz, 0.004 * s, 0.004 * s, PAL.indSteel, {}, 'metal');
    b.box(0.03 * s, 0.022 * s, 0.03 * s, PAL.indDark, { x: tx, y: y + 0.22 * s, z: tz });
  }

  /** Barque ou petit chalutier de pêche. */
  function boat(b, x, y, z, hullCol = PAL.wallWhite, trimCol = PAL.indRed, ry = 0, s = 1, cabin = false) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const w = 0.095 * s, l = 0.21 * s, h = 0.048 * s;
    b.box(w, h, l * 0.72, hullCol, { x, y, z, ry });
    b.cone(w * 0.52, l * 0.36, 4, hullCol, {
      x: x + sn * l * 0.52, y: y + h * 0.52, z: z + cs * l * 0.52,
      ry: ry + Math.PI * 0.25, rx: Math.PI * 0.5, sy: 1, sx: 0.88, sz: 0.46, centerY: true,
    });
    b.box(w + 0.008 * s, 0.013 * s, l * 0.72, trimCol, { x, y: y + h * 0.62, z, ry });
    if (cabin) {
      b.box(w * 0.74, 0.068 * s, l * 0.34, PAL.wallWhite, {
        x: x - sn * l * 0.12, y: y + h, z: z - cs * l * 0.12, ry,
      });
      b.box(w * 0.8, 0.012 * s, l * 0.38, trimCol, {
        x: x - sn * l * 0.12, y: y + h + 0.066 * s, z: z - cs * l * 0.12, ry,
      });
      b.cyl(0.005 * s, 0.007 * s, 0.12 * s, 4, PAL.woodDark, {
        x: x + sn * l * 0.12, y: y + h, z: z + cs * l * 0.12,
      });
    } else {
      b.box(w * 0.76, 0.01 * s, 0.025 * s, PAL.wood, { x, y: y + h * 0.88, z, ry });
    }
  }

  /** Petit paquebot de croisière blanc/rouge. */
  function cruiseShip(b, x, y, z, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const L = 0.72 * s, W = 0.21 * s, H = 0.095 * s;
    const off = (dz, dy = 0) => ({ x: x + sn * dz, y: y + dy, z: z + cs * dz, ry });

    b.box(W, H, L * 0.78, PAL.wallWhite, off(-L * 0.05));
    b.box(W + 0.008 * s, 0.022 * s, L * 0.78, PAL.indRed, off(-L * 0.05, 0.012 * s));
    b.box(W + 0.006 * s, 0.016 * s, L * 0.78, PAL.roofBlue, off(-L * 0.05, H * 0.72));
    b.cone(W * 0.54, L * 0.32, 4, PAL.wallWhite, {
      x: x + sn * L * 0.46, y: y + H * 0.52, z: z + cs * L * 0.46,
      ry: ry + Math.PI * 0.25, rx: Math.PI * 0.5, sz: 0.42, centerY: true,
    });
    b.cyl(W * 0.48, W * 0.46, H, 8, PAL.wallWhite, off(-L * 0.43));
    b.box(W * 0.86, 0.062 * s, L * 0.62, PAL.wallWhite, off(-L * 0.08, H));
    b.box(W * 0.89, 0.022 * s, L * 0.58, PAL.windowCool, off(-L * 0.08, H + 0.02 * s), 'glass');
    b.box(W * 0.72, 0.052 * s, L * 0.46, PAL.wallWhite, off(-L * 0.1, H + 0.062 * s));
    b.box(W * 0.75, 0.018 * s, L * 0.42, PAL.windowCool, off(-L * 0.1, H + 0.078 * s), 'glass');
    b.box(W * 0.36, 0.008 * s, 0.11 * s, PAL.waterPool, off(-L * 0.25, H + 0.114 * s), 'water');
    b.box(W * 0.96, 0.03 * s, 0.06 * s, PAL.wallWhite, off(L * 0.14, H + 0.088 * s));
    b.box(0.058 * s, 0.095 * s, 0.085 * s, PAL.indRed, off(-L * 0.12, H + 0.112 * s));
    b.box(0.062 * s, 0.022 * s, 0.09 * s, PAL.wallWhite, off(-L * 0.12, H + 0.155 * s));
    b.box(0.05 * s, 0.018 * s, 0.075 * s, PAL.indDark, off(-L * 0.12, H + 0.205 * s));
    b.cyl(0.005 * s, 0.009 * s, 0.1 * s, 5, PAL.wallWhite, off(L * 0.06, H + 0.114 * s));
    b.ball(0.012 * s, PAL.neonCyan, off(L * 0.06, H + 0.218 * s), 'neonCyan');
    for (const side of [-1, 1]) {
      for (const lz of [-0.14, -0.02, 0.1]) {
        b.box(0.022 * s, 0.018 * s, 0.055 * s, PAL.indOrange, {
          x: x + Math.cos(ry) * side * W * 0.49 + sn * (lz * s),
          y: y + H + 0.008 * s,
          z: z - Math.sin(ry) * side * W * 0.49 + cs * (lz * s),
          ry,
        });
      }
    }
  }

  /** Phare / balise portuaire moderne à néon cyan. */
  function harborBeacon(b, x, y, z, s = 1, neonMat = 'neonCyan', neonCol = PAL.neonCyan) {
    b.cyl(0.068 * s, 0.088 * s, 0.07 * s, 8, PAL.concreteDark, { x, y, z });
    b.cyl(0.042 * s, 0.064 * s, 0.34 * s, 10, PAL.wallWhite, { x, y: y + 0.065 * s, z });
    b.cyl(0.048 * s, 0.05 * s, 0.036 * s, 10, neonCol, { x, y: y + 0.28 * s, z }, neonMat);
    b.cyl(0.054 * s, 0.054 * s, 0.018 * s, 10, PAL.wallCool, { x, y: y + 0.40 * s, z });
    b.cyl(0.04 * s, 0.04 * s, 0.065 * s, 8, neonCol, { x, y: y + 0.415 * s, z }, neonMat);
    b.cone(0.055 * s, 0.055 * s, 8, PAL.wallWhite, { x, y: y + 0.478 * s, z });
    b.cyl(0.005 * s, 0.005 * s, 0.05 * s, 4, PAL.indSteel, { x, y: y + 0.525 * s, z }, 'metal');
  }

  /** Bouée flottante. */
  function buoy(b, x, y, z, col = PAL.indRed) {
    b.cyl(0.022, 0.028, 0.022, 6, col, { x, y, z });
    b.cone(0.018, 0.036, 6, PAL.wallWhite, { x, y: y + 0.02, z });
    b.ball(0.008, PAL.neonOrange, { x, y: y + 0.06, z, detail: 0 }, 'neonOrange');
  }

  /** Avion léger (aéroclub / niveau 1) avec train d'atterrissage ancré au sol. */
  function smallPlane(b, x, y, z, ry = 0, s = 1, accent = PAL.indRed) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({
      x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry,
    });
    const pt = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    b.cyl(0.026 * s, 0.03 * s, 0.24 * s, 8, PAL.wallWhite, { ...off(0, 0.055 * s, 0), rx: Math.PI * 0.5, centerY: true });
    b.cone(0.026 * s, 0.065 * s, 8, accent, { ...off(0, 0.055 * s, 0.145 * s), rx: Math.PI * 0.5, centerY: true });
    b.cone(0.028 * s, 0.08 * s, 8, PAL.wallWhite, { ...off(0, 0.055 * s, -0.155 * s), rx: -Math.PI * 0.5, centerY: true });
    b.box(0.042 * s, 0.026 * s, 0.075 * s, PAL.windowCool, off(0, 0.072 * s, 0.02 * s), 'glass');
    b.box(0.36 * s, 0.01 * s, 0.068 * s, PAL.wallWhite, off(0, 0.08 * s, 0.015 * s));
    b.box(0.36 * s, 0.012 * s, 0.018 * s, accent, off(0, 0.081 * s, 0.036 * s));
    b.box(0.12 * s, 0.008 * s, 0.04 * s, accent, off(0, 0.06 * s, -0.15 * s));
    b.box(0.01 * s, 0.065 * s, 0.048 * s, accent, off(0, 0.055 * s, -0.15 * s));
    b.box(0.085 * s, 0.009 * s, 0.008 * s, PAL.indDark, off(0, 0.055 * s, 0.18 * s));
    // Train principal ancré
    for (const side of [-1, 1]) {
      b.rod(...pt(side * 0.016 * s, 0.036 * s, 0.025 * s), ...pt(side * 0.048 * s, 0.011 * s, 0.032 * s), 0.0045 * s, 0.005 * s, PAL.indSteel, {}, 'metal');
      b.cyl(0.011 * s, 0.011 * s, 0.011 * s, 8, PAL.indDark, { ...off(side * 0.048 * s, 0.011 * s, 0.032 * s), rz: Math.PI * 0.5, centerY: true });
    }
    // Roulette de queue
    b.rod(...pt(0, 0.042 * s, -0.135 * s), ...pt(0, 0.008 * s, -0.145 * s), 0.0035 * s, 0.004 * s, PAL.indSteel, {}, 'metal');
    b.cyl(0.008 * s, 0.008 * s, 0.008 * s, 6, PAL.indDark, { ...off(0, 0.008 * s, -0.145 * s), rz: Math.PI * 0.5, centerY: true });
  }

  /** Petit biplan rétro (variante aéroclub). */
  function biplane(b, x, y, z, ry = 0, s = 1, col = PAL.indYellow) {
    smallPlane(b, x, y, z, ry, s, PAL.indRed);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({
      x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry,
    });
    b.box(0.31 * s, 0.01 * s, 0.062 * s, col, off(0, 0.038 * s, 0.018 * s));
    b.box(0.36 * s, 0.012 * s, 0.066 * s, col, off(0, 0.085 * s, 0.025 * s));
    for (const sx of [-0.09, 0.09]) {
      b.cyl(0.004 * s, 0.004 * s, 0.046 * s, 4, PAL.woodDark, off(sx * s, 0.042 * s, 0.02 * s));
    }
  }

  /** Avion de ligne / jet blanc avec train d'atterrissage ancré au sol. */
  function airliner(b, x, y, z, ry = 0, s = 1, accent = PAL.indRed, cargo = false) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({
      x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry,
    });
    const pt = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const r = (cargo ? 0.056 : 0.042) * s;
    const L = (cargo ? 0.42 : 0.40) * s;
    const hy = (cargo ? 0.095 : 0.082) * s;

    b.cyl(r, r, L, 10, PAL.wallWhite, { ...off(0, hy, 0), rx: Math.PI * 0.5, centerY: true });
    b.cone(r, 0.095 * s, 10, PAL.wallWhite, { ...off(0, hy, L * 0.5 + 0.046 * s), rx: Math.PI * 0.5, centerY: true });
    b.cone(r, 0.13 * s, 10, PAL.wallWhite, { ...off(0, hy, -L * 0.5 - 0.064 * s), rx: -Math.PI * 0.5, centerY: true });
    b.box(r * 2.04, 0.015 * s, L * 0.96, accent, off(0, hy, 0));
    b.box(r * 1.4, 0.018 * s, 0.045 * s, PAL.wallDark, off(0, hy + r * 0.35, L * 0.48));

    const wy = cargo ? hy + r * 0.72 : hy - r * 0.25;
    for (const side of [-1, 1]) {
      b.box(0.28 * s, 0.012 * s, 0.095 * s, PAL.wallCool, {
        ...off(side * 0.145 * s, wy, -0.02 * s), ry: ry + side * -0.34,
      });
      b.box(0.01 * s, 0.036 * s, 0.034 * s, accent, off(side * 0.27 * s, wy + 0.005 * s, -0.062 * s));
      b.cyl(0.022 * s, 0.022 * s, 0.075 * s, 8, PAL.indSteel, {
        ...off(side * 0.115 * s, wy - 0.026 * s, 0.025 * s), rx: Math.PI * 0.5, centerY: true,
      }, 'metal');
      b.cyl(0.018 * s, 0.018 * s, 0.012 * s, 8, PAL.indDark, {
        ...off(side * 0.115 * s, wy - 0.026 * s, 0.064 * s), rx: Math.PI * 0.5, centerY: true,
      });
    }
    b.box(0.18 * s, 0.01 * s, 0.055 * s, PAL.wallCool, off(0, cargo ? hy + 0.11 * s : hy + 0.008 * s, -L * 0.56));
    b.box(0.014 * s, 0.125 * s, 0.088 * s, accent, { ...off(0, hy + 0.012 * s, -L * 0.56), rx: -0.22 });

    // Train avant (jambes + roues posées au sol)
    b.rod(...pt(0, 0.011 * s, L * 0.36), ...pt(0, hy - r * 0.35, L * 0.36), 0.005 * s, 0.006 * s, PAL.indSteel, {}, 'metal');
    b.cyl(0.011 * s, 0.011 * s, 0.02 * s, 8, PAL.indDark, { ...off(0, 0.011 * s, L * 0.36), rz: Math.PI * 0.5, centerY: true });
    // Trains principaux
    for (const side of [-1, 1]) {
      b.rod(...pt(side * 0.045 * s, 0.014 * s, -0.02 * s), ...pt(side * 0.022 * s, hy - r * 0.35, -0.02 * s), 0.006 * s, 0.007 * s, PAL.indSteel, {}, 'metal');
      b.cyl(0.014 * s, 0.014 * s, 0.024 * s, 8, PAL.indDark, { ...off(side * 0.045 * s, 0.014 * s, -0.02 * s), rz: Math.PI * 0.5, centerY: true });
    }
  }

  /** Hélicoptère moderne blanc/rouge avec patins ancrés au sol. */
  function helicopter(b, x, y, z, ry = 0, s = 1, accent = PAL.indRed) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({
      x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry,
    });
    const pt = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    b.ball(0.058 * s, PAL.wallWhite, { ...off(0, 0.072 * s, 0), sx: 0.9, sy: 0.78, sz: 1.35, detail: 1 });
    b.ball(0.048 * s, PAL.windowCool, { ...off(0, 0.076 * s, 0.036 * s), sx: 0.88, sy: 0.68, sz: 0.9, detail: 1 }, 'glass');
    b.box(0.088 * s, 0.014 * s, 0.095 * s, accent, off(0, 0.064 * s, -0.01 * s));
    b.cyl(0.011 * s, 0.02 * s, 0.16 * s, 6, accent, { ...off(0, 0.078 * s, -0.12 * s), rx: Math.PI * 0.5, centerY: true });
    b.box(0.01 * s, 0.055 * s, 0.03 * s, PAL.wallWhite, off(0, 0.068 * s, -0.195 * s));
    b.box(0.008 * s, 0.062 * s, 0.008 * s, PAL.indDark, off(0.012 * s, 0.098 * s, -0.195 * s));
    b.cyl(0.012 * s, 0.014 * s, 0.036 * s, 6, PAL.indDark, off(0, 0.11 * s, 0));
    b.box(0.32 * s, 0.006 * s, 0.018 * s, PAL.indDark, off(0, 0.145 * s, 0));
    b.box(0.018 * s, 0.006 * s, 0.32 * s, PAL.indDark, off(0, 0.145 * s, 0));
    for (const side of [-0.042, 0.042]) {
      b.cyl(0.006 * s, 0.006 * s, 0.14 * s, 5, PAL.indSteel, { ...off(side * s, 0.008 * s, 0.01 * s), rx: Math.PI * 0.5, centerY: true }, 'metal');
      b.rod(...pt(side * s, 0.012 * s, -0.025 * s), ...pt(side * 0.65 * s, 0.046 * s, -0.02 * s), 0.005 * s, 0.005 * s, PAL.indSteel, {}, 'metal');
      b.rod(...pt(side * s, 0.012 * s, 0.035 * s), ...pt(side * 0.65 * s, 0.046 * s, 0.03 * s), 0.005 * s, 0.005 * s, PAL.indSteel, {}, 'metal');
    }
  }

  /** Manche à air orange/blanche. */
  function windsock(b, x, y, z, s = 1) {
    b.cyl(0.006 * s, 0.009 * s, 0.24 * s, 5, PAL.wallWhite, { x, y, z });
    for (let i = 0; i < 4; i++) {
      b.cyl(
        (0.016 - i * 0.0025) * s,
        (0.0185 - i * 0.0025) * s,
        0.026 * s,
        6,
        i % 2 === 0 ? PAL.indOrange : PAL.wallWhite,
        { x: x + (0.024 + i * 0.025) * s, y: y + (0.23 - i * 0.006) * s, z, rz: -Math.PI * 0.42, centerY: true },
      );
    }
  }

  /** Tour de contrôle d'aéroport. */
  function controlTower(b, x, y, z, s = 1, neon = false, neonMat = 'neonCyan', neonCol = PAL.neonCyan) {
    b.box(0.14 * s, 0.06 * s, 0.14 * s, PAL.wallWhite, { x, y, z });
    if (neon) {
      b.cyl(0.042 * s, 0.068 * s, 0.36 * s, 10, PAL.wallWhite, { x, y: y + 0.05 * s, z });
      b.torus(0.055 * s, 0.008 * s, 6, 16, neonCol, { x, y: y + 0.28 * s, z, rx: Math.PI * 0.5 }, neonMat);
      b.cyl(0.095 * s, 0.062 * s, 0.05 * s, 10, PAL.wallWhite, { x, y: y + 0.4 * s, z });
      b.cyl(0.102 * s, 0.088 * s, 0.072 * s, 10, PAL.windowCool, { x, y: y + 0.448 * s, z }, 'glass');
      b.cyl(0.108 * s, 0.102 * s, 0.024 * s, 10, PAL.wallWhite, { x, y: y + 0.518 * s, z });
      b.torus(0.106 * s, 0.008 * s, 6, 18, neonCol, { x, y: y + 0.53 * s, z, rx: Math.PI * 0.5 }, neonMat);
      b.cyl(0.006 * s, 0.01 * s, 0.12 * s, 5, PAL.indSteel, { x, y: y + 0.54 * s, z }, 'metal');
      b.ball(0.015 * s, neonCol, { x, y: y + 0.665 * s, z, detail: 0 }, neonMat);
    } else {
      b.box(0.085 * s, 0.26 * s, 0.085 * s, PAL.wallWhite, { x, y: y + 0.05 * s, z });
      b.box(0.092 * s, 0.018 * s, 0.092 * s, PAL.roofBlue, { x, y: y + 0.28 * s, z });
      b.cyl(0.085 * s, 0.062 * s, 0.04 * s, 8, PAL.wallWhite, { x, y: y + 0.305 * s, z });
      b.cyl(0.092 * s, 0.082 * s, 0.062 * s, 8, PAL.windowCool, { x, y: y + 0.342 * s, z }, 'glass');
      b.cyl(0.098 * s, 0.095 * s, 0.022 * s, 8, PAL.wallWhite, { x, y: y + 0.402 * s, z });
      b.cyl(0.005 * s, 0.008 * s, 0.08 * s, 4, PAL.indSteel, { x, y: y + 0.422 * s, z }, 'metal');
      b.ball(0.012 * s, PAL.neonRed, { x, y: y + 0.505 * s, z, detail: 0 }, 'neonRed');
    }
  }

  /** Piste marquée avec feux de bord optionnels. */
  function runwayStrip(b, len, w, z, o = {}) {
    const y = o.y ?? 0.022;
    const ry = o.ry ?? 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: (o.x ?? 0) + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });

    b.box(len, 0.012, w, PAL.asphalt, off(0, 0, 0), 'soil');
    const nDash = Math.max(4, Math.floor(len / 0.19));
    for (let i = 0; i < nDash; i++) {
      const lx = (-0.42 + (i / (nDash - 1)) * 0.84) * len;
      b.box(0.095, 0.004, 0.016, PAL.roadLine, off(lx, 0.012, 0));
    }
    for (const side of [-1, 1]) {
      for (const lz of [-0.30, -0.15, 0.15, 0.30]) {
        b.box(0.056, 0.004, 0.02, PAL.roadLine, off(side * (len * 0.43), 0.012, lz * w));
      }
    }
    if (o.lights) {
      const lm = o.lightMat ?? 'neonGold';
      const lc = o.lightCol ?? PAL.neonGold;
      const nl = o.nLights ?? 6;
      for (let i = 0; i < nl; i++) {
        const lx = (-0.44 + (i / (nl - 1)) * 0.88) * len;
        for (const side of [-1, 1]) {
          b.ball(0.011, lc, off(lx, 0.018, side * (w * 0.54)), lm);
        }
      }
    }
    return y + 0.012;
  }

  /** Voie ferrée (ballast + traverses + 2 rails métal). */
  function railTrack(b, len, z, o = {}) {
    const x = o.x ?? 0, y = o.y ?? 0.020, gauge = o.gauge ?? 0.082;
    b.box(len, 0.016, gauge + 0.092, 0x8b8680, { x, y, z }, 'soil');
    const nSl = Math.max(6, Math.floor(len / 0.075));
    for (let i = 0; i < nSl; i++) {
      const sx = x + (-0.47 + (i / (nSl - 1)) * 0.94) * len;
      b.box(0.022, 0.01, gauge + 0.048, o.concrete ? PAL.concrete : PAL.woodDark, { x: sx, y: y + 0.014, z });
    }
    for (const side of [-0.5, 0.5]) {
      b.box(len, 0.014, 0.012, PAL.indSteel, { x, y: y + 0.022, z: z + side * gauge }, 'metal');
    }
  }

  /** Locomotive rouge. */
  function locoRed(b, x, y, z, s = 1) {
    const L = 0.28 * s, W = 0.105 * s, H = 0.115 * s;
    b.box(L, 0.026 * s, W * 0.92, PAL.indDark, { x, y: y + 0.022 * s, z });
    b.box(L * 0.92, H * 0.85, W, PAL.indRed, { x, y: y + 0.045 * s, z });
    b.box(L * 0.96, 0.02 * s, W + 0.008 * s, PAL.wallCream, { x, y: y + 0.045 * s + H * 0.82, z });
    b.box(L * 0.22, 0.036 * s, W + 0.008 * s, PAL.windowWarm, { x: x + L * 0.26, y: y + 0.088 * s, z }, 'winWarm');
    b.box(L * 0.22, 0.036 * s, W + 0.008 * s, PAL.windowWarm, { x: x - L * 0.26, y: y + 0.088 * s, z }, 'winWarm');
    b.box(0.01 * s, 0.038 * s, W * 0.72, PAL.windowCool, { x: x + L * 0.46, y: y + 0.088 * s, z }, 'glass');
    b.box(L * 0.94, 0.012 * s, W + 0.006 * s, PAL.indYellow, { x, y: y + 0.056 * s, z });
    b.ball(0.012 * s, PAL.neonGold, { x: x + L * 0.47, y: y + 0.064 * s, z, detail: 0 }, 'neonGold');
    b.box(0.06 * s, 0.014 * s, 0.05 * s, PAL.indSteel, { x, y: y + 0.155 * s, z }, 'metal');
    b.rod(x - 0.02 * s, y + 0.165 * s, z, x, y + 0.205 * s, z, 0.004 * s, 0.004 * s, PAL.indDark, {}, 'metal');
    b.rod(x + 0.02 * s, y + 0.165 * s, z, x, y + 0.205 * s, z, 0.004 * s, 0.004 * s, PAL.indDark, {}, 'metal');
    for (const wx of [-0.09, -0.03, 0.03, 0.09]) {
      b.cyl(0.018 * s, 0.018 * s, W + 0.012 * s, 8, PAL.indDark, { x: x + wx * s, y: y + 0.022 * s, z, rx: Math.PI * 0.5, centerY: true });
    }
  }

  /** Wagon vert voyageurs. */
  function wagonGreen(b, x, y, z, s = 1) {
    const L = 0.28 * s, W = 0.102 * s, H = 0.108 * s;
    b.box(L, 0.024 * s, W * 0.9, PAL.indDark, { x, y: y + 0.022 * s, z });
    b.box(L, H * 0.85, W, PAL.roofGreen, { x, y: y + 0.044 * s, z });
    b.box(L * 1.02, 0.022 * s, W + 0.008 * s, PAL.wallCream, { x, y: y + 0.044 * s + H * 0.82, z });
    for (const wx of [-0.09, -0.03, 0.03, 0.09]) {
      b.box(0.038 * s, 0.034 * s, W + 0.008 * s, PAL.windowWarm, { x: x + wx * s, y: y + 0.088 * s, z }, 'winWarm');
    }
    for (const wx of [-0.095, 0.095]) {
      b.cyl(0.017 * s, 0.017 * s, W + 0.012 * s, 8, PAL.indDark, { x: x + wx * s, y: y + 0.022 * s, z, rx: Math.PI * 0.5, centerY: true });
    }
  }

  /** Train TGV aérodynamique blanc avec bande cyan. */
  function tgvTrain(b, x, y, z, s = 1) {
    const carL = 0.34 * s, W = 0.102 * s, H = 0.106 * s;
    for (const side of [-1, 1]) {
      const cx = x + side * (carL * 0.56);
      b.box(carL, 0.022 * s, W * 0.9, PAL.indDark, { x: cx, y: y + 0.02 * s, z });
      b.box(carL, H * 0.84, W, PAL.wallWhite, { x: cx, y: y + 0.04 * s, z });
      b.box(carL + 0.006 * s, 0.014 * s, W + 0.006 * s, PAL.neonCyan, { x: cx, y: y + 0.056 * s, z }, 'neonCyan');
      b.box(carL * 0.9, 0.028 * s, W + 0.008 * s, PAL.wallDark, { x: cx, y: y + 0.084 * s, z });
      b.box(carL * 0.96, 0.018 * s, W * 0.86, PAL.wallCool, { x: cx, y: y + 0.126 * s, z });
    }
    const nx = x + carL * 1.06;
    b.cone(W * 0.56, 0.16 * s, 8, PAL.wallWhite, {
      x: nx + 0.075 * s, y: y + 0.082 * s, z, rz: -Math.PI * 0.5, centerY: true, sx: 0.95,
    });
    b.box(0.065 * s, 0.022 * s, W * 0.72, PAL.wallDark, { x: nx + 0.022 * s, y: y + 0.102 * s, z, rz: -0.35, centerY: true });
    b.box(0.04 * s, 0.018 * s, W * 0.5, PAL.neonCyan, { x: nx + 0.125 * s, y: y + 0.062 * s, z }, 'neonCyan');
    b.box(0.05 * s, H * 0.78, W * 0.82, PAL.indDark, { x, y: y + 0.042 * s, z });
  }

  /** Tramway articulé moderne. */
  function tram(b, x, y, z, accent = PAL.indOrange, s = 1, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    const pt = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const carL = 0.25 * s, W = 0.095 * s, H = 0.102 * s;
    for (const side of [-1, 1]) {
      const lx = side * (carL * 0.54);
      b.box(carL, 0.02 * s, W * 0.88, PAL.indDark, off(lx, 0.012 * s, 0));
      b.box(carL, H, W, PAL.wallWhite, off(lx, 0.028 * s, 0));
      b.box(carL + 0.004 * s, 0.024 * s, W + 0.006 * s, accent, off(lx, 0.032 * s, 0));
      b.box(carL * 0.84, 0.042 * s, W + 0.008 * s, PAL.windowCool, off(lx, 0.066 * s, 0), 'glass');
      b.box(carL * 0.88, 0.014 * s, W * 0.74, PAL.wallCool, off(lx, 0.128 * s, 0));
    }
    b.box(0.036 * s, H * 0.9, W * 0.82, PAL.wallDark, off(0, 0.032 * s, 0));
    for (const side of [-1, 1]) {
      b.box(0.012 * s, 0.056 * s, W * 0.78, PAL.wallDark, off(side * (carL * 1.04), 0.064 * s, 0));
    }
    b.rod(...pt(0.02 * s, 0.14 * s, 0), ...pt(-0.015 * s, 0.195 * s, 0), 0.004 * s, 0.004 * s, PAL.indDark, {}, 'metal');
    b.box(0.008 * s, 0.006 * s, 0.065 * s, PAL.indSteel, off(-0.015 * s, 0.195 * s, 0), 'metal');
  }

  /** Bus urbain coloré (option articulé). */
  function bus(b, x, y, z, col = PAL.roofBlue, ry = 0, s = 1, articulated = false) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    const L = 0.25 * s, W = 0.088 * s, H = 0.095 * s;
    if (articulated) {
      for (const side of [-1, 1]) {
        const lx = side * 0.105 * s;
        b.box(0.18 * s, H, W, PAL.wallWhite, off(lx, 0.018 * s, 0));
        b.box(0.184 * s, 0.034 * s, W + 0.005 * s, col, off(lx, 0.022 * s, 0));
        b.box(0.155 * s, 0.036 * s, W + 0.008 * s, PAL.windowCool, off(lx, 0.062 * s, 0), 'glass');
        b.box(0.12 * s, 0.012 * s, W * 0.65, PAL.wallCool, off(lx, 0.112 * s, 0));
      }
      b.box(0.036 * s, H * 0.92, W * 0.88, PAL.indDark, off(0, 0.02 * s, 0));
      b.box(0.008 * s, 0.044 * s, W * 0.84, PAL.wallDark, off(0.196 * s, 0.056 * s, 0));
      for (const wx of [-0.145, -0.055, 0.125]) {
        b.cyl(0.018 * s, 0.018 * s, W + 0.012 * s, 8, PAL.indDark, { ...off(wx * s, 0.018 * s, 0), rx: Math.PI * 0.5, centerY: true });
      }
    } else {
      b.box(L, H, W, PAL.wallWhite, off(0, 0.018 * s, 0));
      b.box(L + 0.004 * s, 0.034 * s, W + 0.005 * s, col, off(0, 0.022 * s, 0));
      b.box(L * 0.86, 0.036 * s, W + 0.008 * s, PAL.windowCool, off(0, 0.062 * s, 0), 'glass');
      b.box(0.008 * s, 0.044 * s, W * 0.84, PAL.wallDark, off(L * 0.5, 0.056 * s, 0));
      b.box(L * 0.5, 0.012 * s, W * 0.65, PAL.wallCool, off(-0.01 * s, 0.112 * s, 0));
      for (const wx of [-0.075, 0.075]) {
        b.cyl(0.018 * s, 0.018 * s, W + 0.012 * s, 8, PAL.indDark, { ...off(wx * s, 0.018 * s, 0), rx: Math.PI * 0.5, centerY: true });
      }
    }
  }

  /** Navette autonome futuriste à halo cyan. */
  function shuttle(b, x, y, z, ry = 0, s = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const off = (lx, ly, lz) => ({ x: x + lx * cs + lz * sn, y: y + ly, z: z - lx * sn + lz * cs, ry });
    b.box(0.18 * s, 0.012 * s, 0.09 * s, PAL.neonCyan, off(0, 0.014 * s, 0), 'neonCyan');
    b.box(0.175 * s, 0.08 * s, 0.086 * s, PAL.wallWhite, off(0, 0.022 * s, 0));
    b.box(0.155 * s, 0.042 * s, 0.092 * s, PAL.windowCool, off(0, 0.048 * s, 0), 'glass');
    b.box(0.182 * s, 0.042 * s, 0.074 * s, PAL.windowCool, off(0, 0.048 * s, 0), 'glass');
  }

  /** Verrière / arche courbe constituée de segments inclinés. */
  function curvedRoof(b, x, y, z, w, d, rise, segs, col, matKey = 'solid', o = {}) {
    const ry = o.ry ?? 0;
    const thick = o.thick ?? 0.016;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = 0; i < segs; i++) {
      const t0 = -Math.PI * 0.5 + (i / segs) * Math.PI;
      const t1 = -Math.PI * 0.5 + ((i + 1) / segs) * Math.PI;
      const lx0 = Math.sin(t0) * w * 0.5, ly0 = Math.cos(t0) * rise;
      const lx1 = Math.sin(t1) * w * 0.5, ly1 = Math.cos(t1) * rise;
      const segW = Math.hypot(lx1 - lx0, ly1 - ly0) + 0.008;
      const mx = (lx0 + lx1) * 0.5;
      const my = (ly0 + ly1) * 0.5;
      const ang = Math.atan2(ly1 - ly0, lx1 - lx0);
      b.box(segW, thick, d, col, {
        x: x + mx * cs, y: y + my, z: z - mx * sn, ry, rz: ang, centerY: true,
      }, matKey);
    }
    if (o.ribs) {
      const nr = o.ribs;
      for (let k = 0; k < nr; k++) {
        const lz = nr === 1 ? 0 : (-0.5 + k / (nr - 1)) * d;
        b.torus(w * 0.5, o.ribR ?? 0.016, 6, 16, o.ribCol ?? PAL.wallWhite, {
          x: x + lz * sn, y, z: z + lz * cs, ry, sy: rise / (w * 0.5), arc: Math.PI,
        });
      }
    }
  }

  /** Râtelier avec vélos colorés alignés proprement. */
  function bikeRack(b, x, y, z, count = 4, rng, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const cols = [PAL.indRed, PAL.roofBlue, PAL.ecoGreen, PAL.indYellow, PAL.indOrange];
    const span = count * 0.055;
    b.box(span + 0.04, 0.01, 0.09, PAL.concrete, { x, y, z, ry });
    for (let i = 0; i < count; i++) {
      const lx = (i - (count - 1) * 0.5) * 0.052;
      const bx = x + lx * cs, bz = z - lx * sn;
      b.box(0.008, 0.045, 0.048, PAL.indSteel, { x: bx, y: y + 0.01, z: bz, ry }, 'metal');
      const vc = rng.pick(cols);
      b.cyl(0.016, 0.016, 0.006, 6, PAL.indDark, { x: bx - sn * 0.02, y: y + 0.025, z: bz - cs * 0.02, rz: Math.PI * 0.5, ry, centerY: true });
      b.cyl(0.016, 0.016, 0.006, 6, PAL.indDark, { x: bx + sn * 0.02, y: y + 0.025, z: bz + cs * 0.02, rz: Math.PI * 0.5, ry, centerY: true });
      b.box(0.008, 0.026, 0.042, vc, { x: bx, y: y + 0.028, z: bz, ry });
    }
  }

  /** Petit parterre fleuri. */
  function flowerBed(b, x, y, z, w, d, rng) {
    b.box(w + 0.022, 0.024, d + 0.022, PAL.wallWhite, { x, y, z });
    b.box(w, 0.018, d, PAL.grassPark, { x, y: y + 0.012, z });
    const cols = [PAL.blossomPink, PAL.neonGold, PAL.blossomWhite, PAL.indOrange];
    const n = Math.max(3, Math.floor((w * d) / 0.008));
    for (let i = 0; i < n; i++) {
      b.ball(0.014, rng.pick(cols), {
        x: x + rng.range(-w * 0.36, w * 0.36),
        y: y + 0.034,
        z: z + rng.range(-d * 0.34, d * 0.34),
        detail: 0,
      }, 'foliage');
    }
  }

  /** Base commune d'un pôle de transports (place centrale, auvent courbé, kiosque, parking, route). */
  function transportsHubBase(b, ly, rng, o = {}) {
    const hubX = o.hubX ?? -0.06;
    const hubZ = o.hubZ ?? -0.26;
    const hubW = o.hubW ?? 0.56;
    const accent = o.accent ?? PAL.neonCyan;
    const accentMat = o.accentMat ?? 'neonCyan';
    // Route d'accès
    if (o.road !== false) {
      roadStripe(b, 0, ly, o.roadZ ?? 0.36, o.roadLen ?? 1.24, o.roadW ?? 0.22);
    }
    // Parvis dallé central
    b.box(o.plazaW ?? 0.94, 0.014, o.plazaD ?? 0.36, PAL.wallCream, { x: o.plazaX ?? 0, y: ly, z: o.plazaZ ?? -0.06 });
    const py = ly + 0.014;
    // Bâtiment principal + auvent courbé
    b.box(hubW, 0.16, 0.20, PAL.wallWhite, { x: hubX, y: ly, z: hubZ });
    b.box(hubW - 0.04, 0.095, 0.014, PAL.windowCool, { x: hubX, y: ly + 0.03, z: hubZ + 0.102 }, 'glass');
    curvedRoof(b, hubX, ly + 0.16, hubZ + 0.06, hubW + 0.12, 0.30, 0.09, 8, PAL.wallWhite, 'solid', { thick: 0.018 });
    b.box(hubW + 0.12, 0.012, 0.016, accent, { x: hubX, y: ly + 0.156, z: hubZ + 0.21 }, accentMat);
    // Piliers d'auvent
    for (const px of [hubX - hubW * 0.48, hubX + hubW * 0.48]) {
      b.cyl(0.008, 0.01, 0.16, 5, PAL.indSteel, { x: px, y: ly, z: hubZ + 0.19 }, 'metal');
    }
    return py;
  }

  // ── 1. PORT ───────────────────────────────────────────────────────────────

  function buildPortN1(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_n1', PAL.sand, (b) => {
      waterBasin(b, 0.08, { yWater: 0.008 });
      const qh = quayDeck(b, 0.08, 0.075, PAL.wood, PAL.woodDark, { fenders: 3, bollards: 4, rimCol: RIM_COLS.port });

      // Ponton en bois sur pilotis
      b.box(0.18, 0.024, 0.42, PAL.wood, { x: 0.14, y: qh - 0.018, z: 0.25 });
      for (const px of [0.065, 0.215]) {
        for (const pz of [0.16, 0.32, 0.44]) {
          b.cyl(0.016, 0.018, qh + 0.04, 6, PAL.woodDark, { x: px, y: 0, z: pz });
        }
      }
      // Hangar rouge/blanc + petit bureau portuaire
      warehouseShed(b, -0.24, qh, -0.34, 0.44, 0.18, 0.26, PAL.roofRed, { gable: true, roofH: 0.11, doors: 1, doorCol: PAL.indRed });
      b.windows(0.44, 0.18, 0.26, 3, 1, { x: -0.24, y: qh + 0.04, z: -0.34 });
      kiosk(b, 0.18, qh, -0.36, PAL.roofBlue, 0, 0.92);

      // Petite grue jaune + camion + caisses + réservoir
      miniCrane(b, 0.38, qh, -0.14, PAL.indYellow, 0.35, 0.9);
      truck(b, -0.02, qh, -0.06, PAL.roofBlue, PAL.wallWhite, 0, 0.78);
      cargoCrateCluster(b, -0.38, qh, -0.06, rng);
      fuelTank(b, 0.42, qh, -0.44, 0.052, 0.11, PAL.wallWhite, PAL.roofBlue);

      // Barques + bouées
      boat(b, -0.22, 0.006, 0.34, PAL.wallWhite, PAL.roofBlue, 0.9, 1.0, false);
      boat(b, 0.42, 0.006, 0.38, PAL.wallWhite, PAL.indRed, -0.6, 1.05, true);
      buoy(b, -0.48, 0.008, 0.54, PAL.indRed);
      buoy(b, 0.14, 0.008, 0.62, PAL.indOrange);

      // Palmiers, bornes, banc & lampadaires
      b.palm(-0.56, -0.20, 0.78, { y: qh });
      b.palm(0.02, -0.54, 0.86, { y: qh });
      bollard(b, -0.50, qh, 0.0, PAL.indDark, 0.9);
      bench(b, 0.08, qh, -0.18, 0, 0.85);
      lamp(b, -0.24, 0.0, qh, 0.2, 'neonGold', PAL.neonGold);
      lamp(b, 0.32, 0.0, qh, 0.2, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildPortN2(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_n2', PAL.concrete, (b) => {
      waterBasin(b, 0.12, { yWater: 0.008 });
      const qh = quayDeck(b, 0.12, 0.095, PAL.concrete, PAL.wallWhite, { fenders: 5, bollards: 5, rimCol: RIM_COLS.port });

      // Grue portique orange (câbles + palonnier connectés)
      gantryCrane(b, -0.14, qh, 0.0, PAL.indOrange, 0.95, { carrying: PAL.roofBlue, carryOffset: 0.60 });

      // Piles de conteneurs colorés
      containerStack(b, 0.34, qh, -0.14, 2, [2, 1], [PAL.indRed, PAL.ecoGreen, PAL.roofBlue], rng, Math.PI * 0.5, 0.9);
      containerStack(b, 0.36, qh, -0.42, 2, [1, 2], [PAL.roofBlue, PAL.indYellow, PAL.indRed], rng, Math.PI * 0.5, 0.88);

      // Entrepôt moderne + bureau portuaire + réservoir
      warehouseShed(b, -0.34, qh, -0.42, 0.42, 0.19, 0.26, PAL.roofBlue, { doors: 2 });
      b.windows(0.42, 0.19, 0.26, 3, 1, { x: -0.34, y: qh + 0.07, z: -0.42, frontOnly: true });
      kiosk(b, 0.04, qh, -0.46, PAL.indOrange, 0, 0.9);
      fuelTank(b, -0.58, qh, -0.16, 0.055, 0.12, PAL.wallWhite, PAL.indOrange);

      // Camion, caisses & voiture de service
      truck(b, 0.12, qh, -0.12, PAL.indOrange, PAL.wallWhite, Math.PI * 0.5, 0.82);
      car(b, -0.48, qh, -0.06, PAL.indYellow, 0.15, 0.82);
      cargoCrateCluster(b, 0.52, qh, -0.04, rng);

      // Barge porte-conteneurs au quai + barque
      b.box(0.56, 0.068, 0.17, PAL.wallSlate, { x: 0.08, y: 0.008, z: 0.44 });
      b.box(0.58, 0.018, 0.18, PAL.indRed, { x: 0.08, y: 0.018, z: 0.44 });
      container(b, -0.06, 0.076, 0.44, PAL.ecoGreen, 0, 0.85);
      container(b, 0.14, 0.076, 0.44, PAL.indOrange, 0, 0.85);
      b.box(0.08, 0.11, 0.13, PAL.wallWhite, { x: 0.32, y: 0.076, z: 0.44 });
      boat(b, -0.42, 0.006, 0.34, PAL.wallWhite, PAL.roofBlue, 1.15, 0.82, false);
      buoy(b, 0.50, 0.008, 0.48, PAL.indRed);

      b.palm(-0.08, -0.60, 0.82, { y: qh });
      lamp(b, -0.52, 0.02, qh, 0.2, 'neonGold', PAL.neonGold);
      lamp(b, 0.56, 0.02, qh, 0.2, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildPortN3(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_n3', PAL.concrete, (b) => {
      waterBasin(b, 0.18, { yWater: 0.006, deep: true });
      const qh = quayDeck(b, 0.18, 0.105, PAL.wallCool, PAL.wallWhite, { fenders: 6, bollards: 5, rimCol: RIM_COLS.port });

      // 2 grues géantes
      gantryCrane(b, -0.28, qh, 0.06, PAL.indOrange, 1.0, { h: 0.66, carrying: PAL.ecoGreen, carryOffset: 0.62 });
      gantryCrane(b, 0.22, qh, 0.06, PAL.indOrange, 1.0, { h: 0.66 });

      // Piles de conteneurs derrière les grues
      containerStack(b, -0.03, qh, -0.18, 2, [2, 3], CONTAINER_COLS, rng, Math.PI * 0.5, 0.86);
      containerStack(b, 0.48, qh, -0.28, 2, [2, 1], CONTAINER_COLS, rng, Math.PI * 0.5, 0.82);

      // Méga-terminal blanc moderne à toit courbé + néon cyan
      b.box(0.76, 0.22, 0.28, PAL.wallWhite, { x: -0.07, y: qh, z: -0.48 });
      b.box(0.72, 0.14, 0.014, PAL.windowCool, { x: -0.07, y: qh + 0.04, z: -0.336 }, 'glass');
      curvedRoof(b, -0.07, qh + 0.22, -0.48, 0.82, 0.33, 0.12, 8, PAL.wallWhite, 'solid', { thick: 0.022 });
      b.box(0.78, 0.014, 0.018, PAL.neonCyan, { x: -0.07, y: qh + 0.215, z: -0.31 }, 'neonCyan');

      // Réservoirs, camions, caisses & phare
      fuelTank(b, -0.58, qh, -0.26, 0.056, 0.14, PAL.wallWhite, PAL.neonCyan);
      truck(b, -0.52, qh, -0.04, PAL.roofBlue, PAL.wallWhite, 0, 0.78);
      truck(b, 0.40, qh, -0.04, PAL.indOrange, PAL.wallCool, Math.PI, 0.76);
      cargoCrateCluster(b, -0.04, qh, 0.02, rng);
      harborBeacon(b, 0.58, qh, 0.06, 0.90, 'neonCyan', PAL.neonCyan);

      // Navire porte-conteneurs dans l'eau profonde
      b.box(0.72, 0.085, 0.21, PAL.wallDark, { x: -0.04, y: 0.008, z: 0.50 });
      b.box(0.74, 0.022, 0.22, PAL.indRed, { x: -0.04, y: 0.02, z: 0.50 });
      container(b, -0.22, 0.092, 0.50, PAL.indOrange, 0, 0.85);
      container(b, -0.02, 0.092, 0.50, PAL.roofBlue, 0, 0.85);
      container(b, -0.12, 0.168, 0.50, PAL.indRed, 0, 0.85);
      b.box(0.11, 0.16, 0.16, PAL.wallWhite, { x: 0.24, y: 0.092, z: 0.50 });
      b.box(0.12, 0.02, 0.17, PAL.neonCyan, { x: 0.24, y: 0.24, z: 0.50 }, 'neonCyan');
      buoy(b, -0.50, 0.008, 0.48, PAL.indOrange);
      lamp(b, -0.44, 0.08, qh, 0.22, 'neonCyan', PAL.neonCyan);
      lamp(b, 0.42, 0.08, qh, 0.22, 'neonCyan', PAL.neonCyan);
    }, opts);
  }

  function buildPortConteneurs(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_conteneurs', PAL.concrete, (b) => {
      waterBasin(b, 0.18, { yWater: 0.006, deep: true });
      const qh = quayDeck(b, 0.18, 0.10, PAL.concrete, PAL.wallWhite, { fenders: 6, bollards: 5, rimCol: RIM_COLS.port });

      // Base portuaire : entrepôt/bureau du port + barge amarrée
      warehouseShed(b, -0.52, qh, -0.34, 0.24, 0.16, 0.22, PAL.roofBlue, { doors: 1 });
      b.box(0.62, 0.072, 0.18, PAL.wallSlate, { x: -0.04, y: 0.008, z: 0.48 });
      b.box(0.64, 0.018, 0.19, PAL.indRed, { x: -0.04, y: 0.018, z: 0.48 });
      container(b, -0.18, 0.080, 0.48, PAL.indYellow, 0, 0.8);
      container(b, 0.02, 0.080, 0.48, PAL.ecoGreen, 0, 0.8);
      b.box(0.09, 0.12, 0.14, PAL.wallWhite, { x: 0.22, y: 0.080, z: 0.48 });

      // Spécialité : doubles grues portiques orange + parc dense de conteneurs
      gantryCrane(b, -0.30, qh, 0.06, PAL.indOrange, 0.96, { h: 0.64, carrying: PAL.indRed, carryOffset: 0.56 });
      gantryCrane(b, 0.22, qh, 0.06, PAL.indOrange, 0.96, { h: 0.64, carrying: PAL.roofBlue, carryOffset: 0.64 });

      containerStack(b, -0.26, qh, -0.44, 3, [3, 2, 3], CONTAINER_COLS, rng, Math.PI * 0.5, 0.8);
      containerStack(b, 0.06, qh, -0.34, 3, [2, 3, 2], CONTAINER_COLS, rng, Math.PI * 0.5, 0.8);
      containerStack(b, 0.38, qh, -0.38, 3, [3, 2, 1], CONTAINER_COLS, rng, Math.PI * 0.5, 0.8);
      containerStack(b, 0.56, qh, -0.12, 2, [2, 2], CONTAINER_COLS, rng, 0, 0.75);

      // Guérite de contrôle, camions & caisses
      kiosk(b, -0.58, qh, -0.02, PAL.indOrange, 0, 0.9);
      truck(b, -0.04, qh, -0.04, PAL.indOrange, PAL.wallWhite, 0, 0.8);
      truck(b, 0.40, qh, -0.04, PAL.roofBlue, PAL.wallCool, Math.PI, 0.78);
      cargoCrateCluster(b, -0.46, qh, 0.04, rng);
      buoy(b, -0.50, 0.008, 0.48, PAL.indOrange);
      lamp(b, 0.56, 0.08, qh, 0.24, 'neonOrange', PAL.neonOrange);
      lamp(b, -0.54, 0.08, qh, 0.22, 'neonOrange', PAL.neonOrange);
    }, opts);
  }

  function buildPortCroisieres(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_croisieres', PAL.sand, (b) => {
      waterBasin(b, 0.08, { yWater: 0.008, shallowCol: PAL.waterPool, deepCol: PAL.waterShallow });
      const qh = quayDeck(b, 0.08, 0.09, PAL.wallCream, PAL.wallWhite, { fenders: 5, bollards: 5, rimCol: RIM_COLS.port });

      // Base portuaire : petit entrepôt/bureau maritime, grue d'avitaillement, annexe amarrée
      warehouseShed(b, -0.54, qh, -0.22, 0.22, 0.14, 0.18, PAL.roofBlue, { doors: 1 });
      miniCrane(b, 0.50, qh, -0.14, PAL.indYellow, -0.8, 0.78);
      boat(b, -0.50, 0.006, 0.34, PAL.wallWhite, PAL.roofBlue, 0.7, 0.78, false);
      cargoCrateCluster(b, 0.44, qh, -0.02, rng);

      // Spécialité : terminal croisières blanc à toit en vague vitré
      b.box(0.76, 0.18, 0.30, PAL.wallWhite, { x: -0.04, y: qh, z: -0.36 });
      b.box(0.72, 0.12, 0.016, PAL.windowCool, { x: -0.04, y: qh + 0.03, z: -0.205 }, 'glass');
      b.box(0.72, 0.12, 0.016, PAL.windowCool, { x: -0.04, y: qh + 0.03, z: -0.515 }, 'glass');
      curvedRoof(b, -0.24, qh + 0.175, -0.36, 0.44, 0.36, 0.11, 7, PAL.wallWhite, 'solid', { thick: 0.022 });
      curvedRoof(b, 0.18, qh + 0.175, -0.36, 0.42, 0.36, 0.075, 7, PAL.wallWhite, 'solid', { thick: 0.022 });
      b.box(0.78, 0.012, 0.018, PAL.neonCyan, { x: -0.04, y: qh + 0.172, z: -0.18 }, 'neonCyan');

      // Passerelle d'embarquement vitrée (ANCRÉE au quai y = qh, reliée au terminal et au paquebot)
      b.box(0.085, 0.068, 0.51, PAL.windowCool, { x: -0.08, y: qh, z: 0.04 }, 'glass');
      b.box(0.095, 0.016, 0.52, PAL.wallWhite, { x: -0.08, y: qh + 0.065, z: 0.04 });

      // Paquebot de croisière blanc/rouge
      cruiseShip(b, 0.02, 0.008, 0.40, Math.PI * 0.5, 1.12);

      // Promenade, café kiosque, voiture & palmiers
      kiosk(b, 0.24, qh, -0.08, PAL.indOrange, 0, 0.85);
      car(b, -0.32, qh, -0.06, PAL.indRed, 0, 0.8);
      bench(b, -0.22, qh, -0.12, 0, 0.8);
      b.palm(-0.48, -0.44, 0.88, { y: qh });
      b.palm(0.46, -0.36, 0.90, { y: qh });
      lamp(b, -0.38, 0.01, qh, 0.2, 'neonGold', PAL.neonGold);
      lamp(b, 0.32, 0.01, qh, 0.2, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildPortPeche(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_peche', PAL.sand, (b) => {
      waterBasin(b, 0.02, { yWater: 0.008 });
      const qh = quayDeck(b, 0.02, 0.074, PAL.wood, PAL.woodDark, { fenders: 4, bollards: 4, rimCol: RIM_COLS.port });

      // Base portuaire : entrepôt/bureau maritime, petite grue de déchargement, caisses & camion
      warehouseShed(b, -0.46, qh, -0.28, 0.24, 0.16, 0.22, PAL.roofBlue, { gable: true, roofH: 0.09, doors: 1 });
      miniCrane(b, 0.50, qh, -0.16, PAL.indYellow, -0.7, 0.82);
      truck(b, 0.04, qh, -0.08, PAL.ecoGreen, PAL.wallWhite, 0, 0.78);
      cargoCrateCluster(b, -0.24, qh, -0.06, rng);

      // Spécialité : trois pontons bois sur pilotis + halle aux poissons + cabanes colorées
      for (const px of [-0.36, 0.0, 0.36]) {
        const len = px === 0 ? 0.50 : 0.42;
        b.box(0.11, 0.022, len, PAL.wood, { x: px, y: qh - 0.018, z: len * 0.5 - 0.02 });
        for (const pz of [0.14, 0.30, len - 0.05]) {
          b.cyl(0.013, 0.015, qh + 0.03, 5, PAL.woodDark, { x: px - 0.04, y: 0, z: pz });
          b.cyl(0.013, 0.015, qh + 0.03, 5, PAL.woodDark, { x: px + 0.04, y: 0, z: pz });
        }
      }
      // Halle aux poissons (auvent bleu/blanc)
      b.house(-0.14, -0.34, 0.22, 0.145, 0.20, PAL.indOrange, { y: qh, wall: PAL.wallCream });
      b.house(0.14, -0.34, 0.24, 0.155, 0.22, PAL.roofRed, { y: qh, wall: PAL.wallWhite });
      kiosk(b, 0.40, qh, -0.36, PAL.roofBlue, 0, 0.92);

      // Chalutiers & barques
      boat(b, -0.18, 0.006, 0.28, PAL.wallWhite, PAL.indRed, 0.15, 0.95, true);
      boat(b, 0.18, 0.006, 0.34, PAL.wallWhite, PAL.roofBlue, -0.2, 0.9, false);
      boat(b, -0.52, 0.006, 0.30, PAL.indYellow, PAL.indRed, 0.4, 0.85, false);
      boat(b, 0.50, 0.006, 0.26, PAL.wallWhite, PAL.ecoGreen, -0.35, 0.92, true);
      buoy(b, 0.02, 0.008, 0.64, PAL.indRed);
      b.palm(-0.04, -0.58, 0.86, { y: qh });
      lamp(b, -0.36, 0.0, qh, 0.18, 'neonGold', PAL.neonGold);
      lamp(b, 0.36, 0.0, qh, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildPortChantier(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_chantier', PAL.concrete, (b) => {
      waterBasin(b, 0.50, { yWater: 0.006, deep: true });
      const qh = quayDeck(b, 0.50, 0.11, PAL.concrete, PAL.wallWhite, { fenders: 3, bollards: 4, rimCol: RIM_COLS.port });

      // Spécialité : cale sèche creusée + écluse jaune/noire + coque en construction
      b.box(0.46, 0.018, 0.84, PAL.concreteDark, { x: 0.0, y: qh - 0.085, z: 0.05 });
      b.box(0.055, 0.115, 0.84, PAL.wallCool, { x: -0.255, y: qh - 0.09, z: 0.05 });
      b.box(0.055, 0.115, 0.84, PAL.wallCool, { x: 0.255, y: qh - 0.09, z: 0.05 });
      b.box(0.56, 0.115, 0.06, PAL.wallCool, { x: 0.0, y: qh - 0.09, z: -0.37 });
      b.box(0.46, 0.105, 0.036, PAL.indYellow, { x: 0.0, y: qh - 0.085, z: 0.47 });
      b.box(0.46, 0.022, 0.04, PAL.indDark, { x: 0.0, y: qh - 0.03, z: 0.47 });

      // Coque sur bers + échafaudages
      for (const bz of [-0.14, 0.06, 0.26]) {
        b.box(0.28, 0.04, 0.04, PAL.woodDark, { x: 0.0, y: qh - 0.07, z: bz });
      }
      b.box(0.26, 0.11, 0.60, PAL.indRed, { x: 0.0, y: qh - 0.03, z: 0.05 });
      b.box(0.275, 0.045, 0.58, PAL.wallSlate, { x: 0.0, y: qh + 0.075, z: 0.05 });
      b.cone(0.15, 0.16, 4, PAL.indRed, { x: 0.0, y: qh + 0.03, z: 0.40, ry: Math.PI * 0.25, rx: Math.PI * 0.5, sz: 0.85, centerY: true });
      for (const sz of [-0.18, 0.02, 0.22]) {
        b.box(0.25, 0.06, 0.018, PAL.indSteel, { x: 0.0, y: qh + 0.12, z: sz }, 'metal');
      }

      // Base portuaire + grande grue orange de chantier naval
      miniCrane(b, -0.46, qh, -0.04, PAL.indOrange, 1.45, 1.22);
      warehouseShed(b, 0.46, qh, -0.16, 0.26, 0.18, 0.34, PAL.indOrange, { doors: 2 });
      kiosk(b, -0.40, qh, -0.42, PAL.roofBlue, 0, 0.88);
      truck(b, 0.44, qh, 0.18, PAL.indYellow, PAL.wallWhite, Math.PI * 0.5, 0.78);
      cargoCrateCluster(b, 0.42, qh, -0.42, rng);
      b.box(0.22, 0.022, 0.14, PAL.indSteel, { x: -0.46, y: qh, z: 0.28 }, 'metal');
      b.box(0.18, 0.022, 0.12, PAL.indOrange, { x: -0.46, y: qh + 0.022, z: 0.28 });
      // Annexe maritime au large de l'écluse
      boat(b, -0.18, 0.006, 0.68, PAL.wallWhite, PAL.roofBlue, 1.4, 0.78, false);
      buoy(b, 0.24, 0.008, 0.66, PAL.indRed);
      lamp(b, -0.34, 0.42, qh, 0.2, 'neonOrange', PAL.neonOrange);
      lamp(b, 0.34, 0.42, qh, 0.2, 'neonOrange', PAL.neonOrange);
    }, opts);
  }

  function buildPortDigue(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('port_digue', PAL.sand, (b) => {
      waterBasin(b, 0.06, { yWater: 0.008, shallowCol: PAL.waterPool, deepCol: PAL.water });
      const qh = quayDeck(b, 0.06, 0.088, PAL.wallCream, PAL.wallWhite, { fenders: 4, bollards: 5, rimCol: RIM_COLS.port });

      // Spécialité : digue côtière blanche courbée (rayon <= 0.88) + phare néon cyan
      const nSeg = 5;
      for (let i = 0; i < nSeg; i++) {
        const a = Math.PI * 0.14 + (i / (nSeg - 1)) * (Math.PI * 0.72);
        const rx = 0.72;
        const px = Math.cos(a) * rx;
        const pz = Math.sin(a) * rx;
        const ry = -a + Math.PI * 0.5;
        b.box(0.32, 0.135, 0.095, PAL.wallCool, { x: px, y: 0, z: pz, ry });
        b.box(0.34, 0.024, 0.115, PAL.wallWhite, { x: px, y: 0.135, z: pz, ry });
      }
      harborBeacon(b, 0.0, 0.158, 0.72, 0.66, 'neonCyan', PAL.neonCyan);

      // Base portuaire complète protégée derrière la digue
      b.box(0.12, 0.024, 0.34, PAL.wood, { x: -0.22, y: qh - 0.018, z: 0.22 });
      warehouseShed(b, -0.26, qh, -0.34, 0.38, 0.17, 0.26, PAL.roofBlue, { gable: true, roofH: 0.10, doors: 1 });
      containerStack(b, 0.28, qh, -0.26, 2, [2, 1], [PAL.indRed, PAL.ecoGreen, PAL.indYellow], rng, Math.PI * 0.5, 0.85);
      miniCrane(b, 0.38, qh, -0.02, PAL.indOrange, -0.4, 0.85);
      kiosk(b, 0.04, qh, -0.42, PAL.indOrange, 0, 0.88);
      truck(b, -0.02, qh, -0.06, PAL.roofBlue, PAL.wallWhite, 0, 0.76);
      cargoCrateCluster(b, -0.46, qh, -0.04, rng);

      boat(b, -0.02, 0.006, 0.34, PAL.wallWhite, PAL.roofBlue, 1.35, 0.92, true);
      boat(b, -0.42, 0.006, 0.30, PAL.wallWhite, PAL.indRed, 0.8, 0.85, false);
      b.palm(0.46, -0.40, 0.88, { y: qh });
      lamp(b, -0.36, 0.0, qh, 0.18, 'neonGold', PAL.neonGold);
      lamp(b, 0.20, 0.0, qh, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  // ── 2. AÉRODROME / AÉROPORT ───────────────────────────────────────────────

  function buildAerodromeN1(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('aerodrome_n1', PAL.grass, (b) => {
      const ly = landDeck(b, RIM_COLS.aerodrome, PAL.grass);
      const ryTop = runwayStrip(b, 1.30, 0.32, 0.24, { y: ly + 0.002 });
      // Taxiway vers hangar
      b.box(0.22, 0.01, 0.24, PAL.asphalt, { x: 0.06, y: ly + 0.001, z: -0.02 }, 'soil');
      // Petit hangar blanc/rouge + bureau/kiosque
      warehouseShed(b, -0.26, ly, -0.34, 0.36, 0.16, 0.26, PAL.roofRed, { gable: true, roofH: 0.095, doors: 1 });
      kiosk(b, 0.12, ly, -0.38, PAL.roofBlue, 0, 0.88);
      // Réservoir carburant, chariot à bagages & parking
      fuelTank(b, 0.38, ly, -0.34, 0.052, 0.105, PAL.wallWhite, PAL.indRed);
      baggageCart(b, -0.08, ly + 0.01, -0.06, 0.2, 0.92);
      parkingLot(b, -0.34, ly + 0.001, -0.04, 0.28, 0.16, rng, { slots: 2, cars: 2, carScale: 0.78 });
      // Manche à air + avions ancrés
      windsock(b, 0.48, ly, -0.10, 0.95);
      smallPlane(b, 0.08, ryTop, 0.24, Math.PI * 0.5, 0.92, PAL.indRed);
      smallPlane(b, 0.28, ly, -0.44, 0.4, 0.74, PAL.roofBlue);
      // Arbres & lampadaires
      b.tree(-0.56, -0.18, 0.82, PAL.foliageOlive, { y: ly });
      b.tree(-0.50, -0.36, 0.72, PAL.foliageGold, { y: ly });
      b.pine(0.56, -0.14, 0.78, PAL.foliagePine, { y: ly });
      lamp(b, 0.02, -0.22, ly, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildAerodromeN2(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('aerodrome_n2', PAL.grassPark, (b) => {
      const ly = landDeck(b, RIM_COLS.aerodrome, PAL.grassPark);
      const ryTop = runwayStrip(b, 1.36, 0.32, 0.30, { y: ly + 0.002, lights: true, nLights: 6 });
      b.box(0.96, 0.01, 0.30, PAL.concrete, { x: -0.02, y: ly + 0.001, z: -0.02 }, 'soil');

      // Aérogare blanche vitrée + tour de contrôle
      b.box(0.58, 0.17, 0.24, PAL.wallWhite, { x: -0.14, y: ly, z: -0.34 });
      b.box(0.54, 0.105, 0.014, PAL.windowCool, { x: -0.14, y: ly + 0.032, z: -0.216 }, 'glass');
      b.box(0.64, 0.024, 0.30, PAL.wallWhite, { x: -0.14, y: ly + 0.17, z: -0.34 });
      b.box(0.64, 0.012, 0.018, PAL.roofBlue, { x: -0.14, y: ly + 0.168, z: -0.19 });
      controlTower(b, 0.34, ly, -0.34, 0.94, false);

      // Parking, réservoir carburant, bagages & kiosque
      parkingLot(b, 0.18, ly + 0.001, -0.52, 0.34, 0.15, rng, { slots: 3, cars: 3, carScale: 0.72 });
      fuelTank(b, -0.52, ly, -0.34, 0.052, 0.11, PAL.wallWhite, PAL.roofBlue);
      baggageCart(b, 0.18, ly + 0.011, -0.02, -0.2, 0.95);
      truck(b, 0.34, ly + 0.011, -0.02, PAL.indYellow, PAL.wallWhite, 0, 0.72);
      kiosk(b, -0.44, ly, -0.12, PAL.indOrange, 0, 0.8);

      // Avions ancrés
      airliner(b, -0.08, ryTop, 0.30, Math.PI * 0.5, 0.86, PAL.roofBlue);
      smallPlane(b, -0.34, ly + 0.011, -0.02, 0.12, 0.7, PAL.indOrange);
      windsock(b, 0.50, ly, -0.06, 0.92);
      b.palm(-0.56, -0.16, 0.78, { y: ly });
      b.palm(0.50, -0.38, 0.74, { y: ly });
      lamp(b, 0.02, -0.18, ly, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildAerodromeN3(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('aerodrome_n3', PAL.concrete, (b) => {
      const ly = landDeck(b, RIM_COLS.aerodrome, PAL.concrete);
      // Piste resserrée pour tenir proprement dans la dalle hexagonale (maxR <= 0.88)
      const ryTop = runwayStrip(b, 1.34, 0.32, 0.34, { y: ly + 0.002, lights: true, nLights: 7, lightMat: 'neonCyan', lightCol: PAL.neonCyan });
      b.box(1.10, 0.01, 0.38, PAL.wallCool, { x: 0, y: ly + 0.001, z: -0.04 }, 'soil');

      // Grand hub blanc en aile + verrière + 2 passerelles
      b.box(0.76, 0.20, 0.24, PAL.wallWhite, { x: -0.08, y: ly, z: -0.36 });
      b.box(0.72, 0.135, 0.016, PAL.windowCool, { x: -0.08, y: ly + 0.03, z: -0.236 }, 'glass');
      curvedRoof(b, -0.08, ly + 0.195, -0.36, 0.86, 0.30, 0.13, 9, PAL.wallWhite, 'solid', { thick: 0.022 });
      b.box(0.86, 0.014, 0.018, PAL.neonCyan, { x: -0.08, y: ly + 0.192, z: -0.21 }, 'neonCyan');
      for (const px of [-0.28, 0.10]) {
        b.box(0.068, 0.062, 0.26, PAL.windowCool, { x: px, y: ly + 0.085, z: -0.10 }, 'glass');
        b.box(0.078, 0.016, 0.27, PAL.wallWhite, { x: px, y: ly + 0.145, z: -0.10 });
      }
      controlTower(b, 0.44, ly, -0.28, 1.02, true, 'neonCyan', PAL.neonCyan);

      // Réservoirs, chariots à bagages, parking & bus navette
      fuelTank(b, -0.56, ly, -0.28, 0.052, 0.125, PAL.wallWhite, PAL.neonCyan);
      baggageCart(b, -0.06, ly + 0.011, -0.02, 0, 0.92);
      baggageCart(b, 0.32, ly + 0.011, -0.02, 0.4, 0.88);
      bus(b, -0.40, ly + 0.011, -0.02, PAL.roofBlue, 0, 0.72);
      parkingLot(b, -0.12, ly + 0.001, -0.56, 0.44, 0.14, rng, { slots: 4, cars: 4, carScale: 0.68 });

      airliner(b, -0.02, ryTop, 0.34, Math.PI * 0.5, 0.98, PAL.indRed);
      b.palm(-0.60, -0.10, 0.74, { y: ly });
      b.palm(0.58, -0.06, 0.72, { y: ly });
      lamp(b, -0.48, -0.18, ly, 0.2, 'neonCyan', PAL.neonCyan);
      lamp(b, 0.48, -0.12, ly, 0.2, 'neonCyan', PAL.neonCyan);
    }, opts);
  }

  function buildAerodromeFret(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('aerodrome_fret', PAL.concrete, (b) => {
      const ly = landDeck(b, RIM_COLS.aerodrome, PAL.concrete);
      // Base aérodrome : piste, tarmac, tour de contrôle, petite aérogare d'opérations
      const ryTop = runwayStrip(b, 1.32, 0.32, 0.32, { y: ly + 0.002, lights: true, nLights: 6, lightMat: 'neonOrange', lightCol: PAL.neonOrange });
      b.box(1.06, 0.01, 0.34, PAL.wallCool, { x: 0, y: ly + 0.001, z: -0.02 }, 'soil');
      controlTower(b, 0.46, ly, -0.34, 0.84, false);
      b.box(0.28, 0.14, 0.20, PAL.wallWhite, { x: 0.24, y: ly, z: -0.42 });
      b.box(0.24, 0.08, 0.012, PAL.windowCool, { x: 0.24, y: ly + 0.03, z: -0.318 }, 'glass');
      b.box(0.30, 0.02, 0.22, PAL.roofBlue, { x: 0.24, y: ly + 0.14, z: -0.42 });

      // Spécialité : entrepôts cargo orange/blanc + conteneurs + camions + avion cargo
      warehouseShed(b, -0.24, ly, -0.38, 0.50, 0.21, 0.26, PAL.indOrange, { doors: 3, doorCol: PAL.indDark });
      containerStack(b, -0.42, ly + 0.011, -0.04, 2, [1, 2], [PAL.indOrange, PAL.roofBlue, PAL.wallCool], rng, 0, 0.74);
      containerStack(b, 0.38, ly + 0.011, -0.04, 2, [2, 1], [PAL.indOrange, PAL.indYellow, PAL.ecoGreen], rng, 0, 0.72);
      truck(b, -0.18, ly + 0.011, -0.06, PAL.indOrange, PAL.wallWhite, 0, 0.8);
      truck(b, 0.08, ly + 0.011, -0.06, PAL.roofBlue, PAL.wallWhite, Math.PI, 0.78);
      fuelTank(b, -0.56, ly, -0.32, 0.052, 0.115, PAL.wallWhite, PAL.indOrange);
      baggageCart(b, -0.02, ly + 0.011, 0.06, 0, 0.86);

      airliner(b, 0.02, ryTop, 0.32, Math.PI * 0.5, 0.94, PAL.indOrange, true);
      windsock(b, 0.52, ly, -0.08, 0.88);
      lamp(b, 0.54, 0.02, ly, 0.22, 'neonOrange', PAL.neonOrange);
      lamp(b, -0.54, 0.02, ly, 0.22, 'neonOrange', PAL.neonOrange);
    }, opts);
  }

  function buildAerodromeLowcost(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('aerodrome_lowcost', PAL.grassPark, (b) => {
      const ly = landDeck(b, RIM_COLS.aerodrome, PAL.grassPark);
      // Base aérodrome : piste, tarmac, tour de contrôle, terminal principal blanc
      const ryTop = runwayStrip(b, 1.32, 0.32, 0.34, { y: ly + 0.002, lights: true, nLights: 5 });
      b.box(1.08, 0.01, 0.38, PAL.concrete, { x: 0, y: ly + 0.001, z: -0.02 }, 'soil');
      controlTower(b, 0.44, ly, -0.34, 0.86, false);

      // Spécialité : aile terminal low-cost orange & bleue + 2 avions régionaux
      b.box(0.62, 0.16, 0.24, PAL.wallWhite, { x: -0.06, y: ly, z: -0.36 });
      b.box(0.64, 0.04, 0.26, PAL.indOrange, { x: -0.06, y: ly + 0.138, z: -0.36 });
      b.box(0.64, 0.022, 0.022, PAL.roofBlue, { x: -0.06, y: ly + 0.166, z: -0.23 });
      b.box(0.56, 0.092, 0.014, PAL.windowCool, { x: -0.06, y: ly + 0.024, z: -0.236 }, 'glass');
      b.box(0.14, 0.062, 0.02, PAL.roofBlue, { x: -0.06, y: ly + 0.18, z: -0.32 });

      // Parking, bus navette, bagages & kiosque
      parkingLot(b, -0.14, ly + 0.001, -0.56, 0.36, 0.14, rng, { slots: 3, cars: 3, carScale: 0.68 });
      bus(b, 0.0, ly + 0.011, -0.12, PAL.indOrange, 0, 0.72);
      baggageCart(b, 0.0, ly + 0.011, 0.02, 0, 0.88);
      kiosk(b, -0.46, ly, -0.36, PAL.indYellow, 0, 0.86);

      // Avions ancrés
      airliner(b, -0.32, ly + 0.011, -0.02, 0.22, 0.68, PAL.indOrange);
      airliner(b, 0.30, ly + 0.011, -0.02, -0.22, 0.68, PAL.roofBlue);
      smallPlane(b, -0.02, ryTop, 0.34, Math.PI * 0.5, 0.82, PAL.indYellow);
      windsock(b, 0.52, ly, -0.10, 0.88);
      b.tree(-0.56, -0.22, 0.74, PAL.foliageOlive, { y: ly });
      lamp(b, -0.48, -0.08, ly, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildAerodromeHub(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('aerodrome_hub', PAL.concrete, (b) => {
      // Base aérodrome + hub courbe — TOUS les éléments bâtis strictement dans R <= 0.85
      const ly = landDeck(b, RIM_COLS.aerodrome, PAL.concrete);
      const ryTop = runwayStrip(b, 1.24, 0.30, 0.32, { y: ly + 0.002, lights: true, nLights: 7, lightMat: 'neonGold', lightCol: PAL.neonGold });
      b.box(1.04, 0.01, 0.34, PAL.wallCool, { x: 0, y: ly + 0.001, z: -0.04 }, 'soil');

      // Spécialité : double concourse courbe en verre relié par passerelle centrale
      for (const sx of [-0.32, 0.32]) {
        b.box(0.36, 0.19, 0.24, PAL.windowCool, { x: sx, y: ly, z: -0.32 }, 'glass');
        curvedRoof(b, sx, ly + 0.19, -0.32, 0.42, 0.30, 0.095, 7, PAL.wallWhite, 'solid', { thick: 0.02 });
        b.box(0.40, 0.012, 0.018, PAL.neonGold, { x: sx, y: ly + 0.186, z: -0.17 }, 'neonGold');
        b.box(0.062, 0.058, 0.22, PAL.windowCool, { x: sx * 0.72, y: ly + 0.085, z: -0.09 }, 'glass');
      }
      b.box(0.28, 0.08, 0.12, PAL.windowCool, { x: 0, y: ly + 0.10, z: -0.32 }, 'glass');
      b.box(0.30, 0.018, 0.14, PAL.wallWhite, { x: 0, y: ly + 0.18, z: -0.32 });

      // Tour lumineuse centrale
      controlTower(b, 0.0, ly, -0.48, 1.0, true, 'neonGold', PAL.neonGold);

      // Parking compact, réservoir carburant, bagages & navette (strictly R <= 0.84)
      baggageCart(b, -0.10, ly + 0.011, -0.04, 0.1, 0.84);
      baggageCart(b, 0.12, ly + 0.011, -0.04, -0.1, 0.84);
      fuelTank(b, -0.54, ly, -0.18, 0.046, 0.105, PAL.wallWhite, PAL.neonGold);
      bus(b, 0.46, ly + 0.011, -0.06, PAL.roofBlue, 0, 0.62);
      car(b, -0.22, ly + 0.011, -0.54, rng.pick(CAR_COLS), 0, 0.68);
      car(b, 0.22, ly + 0.011, -0.54, rng.pick(CAR_COLS), Math.PI, 0.68);

      // Jets ancrés
      airliner(b, 0.04, ryTop, 0.32, Math.PI * 0.5, 0.90, PAL.roofBlue);
      lamp(b, -0.44, -0.04, ly, 0.18, 'neonGold', PAL.neonGold);
      lamp(b, 0.44, -0.04, ly, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildAerodromeAeroclub(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('aerodrome_aeroclub', PAL.grassBright, (b) => {
      const ly = landDeck(b, RIM_COLS.aerodrome, PAL.grassBright);
      // Base aérodrome : piste herbe/sable marquée, petite tour de contrôle & terminal club
      const ryTop = runwayStrip(b, 0.96, 0.22, 0.32, { y: ly + 0.002, x: -0.10 });
      controlTower(b, 0.38, ly, -0.32, 0.72, false);
      kiosk(b, 0.16, ly, -0.40, PAL.roofTerracotta, 0, 0.9);

      // Spécialité : héliport marqué H + hélicoptère + biplan rétro + hangar bois
      b.cyl(0.24, 0.24, 0.016, 16, PAL.concreteDark, { x: 0.34, y: ly, z: 0.08 }, 'soil');
      b.torus(0.20, 0.011, 6, 20, PAL.indYellow, { x: 0.34, y: ly + 0.018, z: 0.08, rx: Math.PI * 0.5 });
      b.box(0.024, 0.007, 0.16, PAL.wallWhite, { x: 0.29, y: ly + 0.018, z: 0.08 });
      b.box(0.024, 0.007, 0.16, PAL.wallWhite, { x: 0.39, y: ly + 0.018, z: 0.08 });
      b.box(0.12, 0.007, 0.024, PAL.wallWhite, { x: 0.34, y: ly + 0.018, z: 0.08 });
      helicopter(b, 0.34, ly + 0.018, 0.08, 0.65, 0.94, PAL.indRed);

      // Hangar en bois chaleureux + biplan + petit avion
      warehouseShed(b, -0.22, ly, -0.32, 0.42, 0.17, 0.26, PAL.roofTerracotta, { wall: PAL.wood, gable: true, roofH: 0.11, doors: 1, doorCol: PAL.woodDark });
      biplane(b, -0.18, ryTop, 0.32, 1.48, 0.90, PAL.indYellow);
      smallPlane(b, -0.24, ly, -0.02, 0.1, 0.66, PAL.roofBlue);

      // Parking, réservoir, manche à air & arbres
      parkingLot(b, 0.04, ly + 0.001, -0.10, 0.24, 0.14, rng, { slots: 2, cars: 2, carScale: 0.72 });
      fuelTank(b, -0.50, ly, -0.30, 0.044, 0.095, PAL.wallWhite, PAL.indRed);
      windsock(b, 0.54, ly, -0.20, 0.88);
      b.tree(-0.56, -0.08, 0.84, PAL.foliageOlive, { y: ly });
      b.pine(-0.48, -0.44, 0.78, PAL.foliagePine, { y: ly });
      lamp(b, 0.10, -0.24, ly, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  // ── 3. GARE ───────────────────────────────────────────────────────────────

  function buildGareN1(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('gare_n1', PAL.grass, (b) => {
      const ly = landDeck(b, RIM_COLS.gare, PAL.grass);
      railTrack(b, 1.38, 0.24, { y: ly });
      // Quai pierre
      b.box(1.16, 0.065, 0.26, PAL.concrete, { x: 0, y: ly, z: 0.0 });
      b.box(1.16, 0.01, 0.024, PAL.indYellow, { x: 0, y: ly + 0.065, z: 0.108 });

      // Bâtiment de gare blanc à toit rouge + auvent
      b.box(0.50, 0.18, 0.24, PAL.wallWhite, { x: -0.08, y: ly + 0.065, z: -0.22 });
      b.gable(0.54, 0.12, 0.28, PAL.roofRed, { x: -0.08, y: ly + 0.245, z: -0.22 });
      b.windows(0.50, 0.18, 0.24, 3, 1, { x: -0.08, y: ly + 0.065, z: -0.22 });
      b.box(0.56, 0.016, 0.16, PAL.roofRed, { x: -0.08, y: ly + 0.21, z: -0.02, rx: 0.14, centerY: true });
      for (const px of [-0.30, 0.14]) {
        b.cyl(0.01, 0.012, 0.15, 5, PAL.indDark, { x: px, y: ly + 0.065, z: 0.04 }, 'metal');
      }

      // Horloge de gare sur pied
      b.cyl(0.012, 0.016, 0.26, 6, PAL.indDark, { x: 0.36, y: ly + 0.065, z: -0.02 }, 'metal');
      b.cyl(0.048, 0.048, 0.022, 12, PAL.wallWhite, { x: 0.36, y: ly + 0.34, z: -0.02, rx: Math.PI * 0.5, centerY: true });
      b.torus(0.048, 0.008, 6, 14, PAL.indDark, { x: 0.36, y: ly + 0.34, z: -0.02 });

      // Kiosque billetterie, parking, vélos, bancs & chariot bagages
      kiosk(b, 0.34, ly, -0.34, PAL.roofRed, 0, 0.9);
      parkingLot(b, -0.18, ly + 0.001, -0.50, 0.38, 0.15, rng, { slots: 3, cars: 3, carScale: 0.72 });
      bikeRack(b, -0.46, ly + 0.065, -0.04, 3, rng, 0);
      baggageCart(b, 0.18, ly + 0.065, 0.04, 0, 0.8);
      bench(b, -0.24, ly + 0.065, 0.02, 0, 0.88);
      b.tree(-0.50, -0.34, 0.85, PAL.foliageOlive, { y: ly });
      b.tree(0.48, -0.34, 0.82, PAL.foliageGold, { y: ly });
      lamp(b, -0.18, 0.06, ly + 0.065, 0.18, 'neonGold', PAL.neonGold);
      lamp(b, 0.24, 0.06, ly + 0.065, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildGareN2(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('gare_n2', PAL.concrete, (b) => {
      const ly = landDeck(b, RIM_COLS.gare, PAL.concrete);
      railTrack(b, 1.38, 0.18, { y: ly, concrete: true });
      railTrack(b, 1.38, 0.40, { y: ly, concrete: true });
      // Quai central
      b.box(1.18, 0.068, 0.24, PAL.wallCream, { x: 0, y: ly, z: -0.03 });
      b.box(1.18, 0.009, 0.022, PAL.indYellow, { x: 0, y: ly + 0.068, z: 0.072 });

      // Bâtiment voyageurs blanc + fronton horloge
      b.box(0.64, 0.24, 0.22, PAL.wallWhite, { x: 0, y: ly, z: -0.32 });
      b.box(0.66, 0.036, 0.24, PAL.roofBurgundy, { x: 0, y: ly + 0.24, z: -0.32 });
      b.windows(0.64, 0.24, 0.22, 4, 2, { x: 0, y: ly, z: -0.32 });
      b.box(0.22, 0.10, 0.05, PAL.wallWhite, { x: 0, y: ly + 0.25, z: -0.21 });
      b.cyl(0.042, 0.042, 0.02, 12, PAL.wallCream, { x: 0, y: ly + 0.30, z: -0.18, rx: Math.PI * 0.5, centerY: true });
      b.torus(0.042, 0.007, 6, 14, PAL.roofBurgundy, { x: 0, y: ly + 0.30, z: -0.18 });

      // Verrière courbe métallique sur piliers
      curvedRoof(b, 0, ly + 0.20, 0.28, 0.88, 0.40, 0.21, 10, PAL.windowCool, 'glass', {
        thick: 0.012, ribs: 4, ribCol: PAL.indSteel, ribR: 0.015,
      });
      for (const px of [-0.44, 0.44]) {
        for (const pz of [0.08, 0.48]) {
          b.cyl(0.014, 0.016, 0.20, 6, PAL.indSteel, { x: px, y: ly, z: pz }, 'metal');
        }
      }

      // Locomotive rouge + wagon vert
      locoRed(b, 0.20, ly + 0.026, 0.18, 0.96);
      wagonGreen(b, -0.14, ly + 0.026, 0.18, 0.96);

      // Kiosque café, vélos, parking bus/voitures, bancs & arbres
      kiosk(b, -0.46, ly, -0.30, PAL.roofBurgundy, 0, 0.86);
      bikeRack(b, 0.44, ly + 0.068, -0.04, 3, rng, 0);
      baggageCart(b, -0.42, ly + 0.068, 0.01, 0, 0.82);
      bench(b, -0.12, ly + 0.068, -0.02, 0, 0.85);
      roadStripe(b, 0, ly, -0.54, 0.92, 0.14);
      bus(b, -0.16, ly + 0.008, -0.54, PAL.roofBlue, 0, 0.66);
      car(b, 0.22, ly + 0.008, -0.54, PAL.indRed, Math.PI, 0.72);
      b.tree(-0.56, -0.26, 0.78, PAL.foliageOlive, { y: ly });
      b.tree(0.56, -0.26, 0.76, PAL.foliageGold, { y: ly });
      lamp(b, -0.32, -0.02, ly + 0.068, 0.18, 'neonGold', PAL.neonGold);
      lamp(b, 0.26, -0.02, ly + 0.068, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildGareN3(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('gare_n3', PAL.wallCream, (b) => {
      const ly = landDeck(b, RIM_COLS.gare, PAL.wallCream);
      railTrack(b, 1.38, 0.14, { y: ly, concrete: true });
      railTrack(b, 1.38, 0.38, { y: ly, concrete: true });

      // Grande gare TGV blanche à arches vitrées
      b.box(0.84, 0.06, 0.26, PAL.wallWhite, { x: 0, y: ly, z: -0.06 });
      curvedRoof(b, 0, ly + 0.06, 0.16, 0.92, 0.54, 0.35, 12, PAL.windowCool, 'glass', {
        thick: 0.012, ribs: 5, ribCol: PAL.wallWhite, ribR: 0.022,
      });
      b.torus(0.46, 0.011, 6, 20, PAL.neonCyan, { x: 0, y: ly + 0.06, z: 0.43, sy: 0.76, arc: Math.PI }, 'neonCyan');
      b.torus(0.46, 0.011, 6, 20, PAL.neonCyan, { x: 0, y: ly + 0.06, z: -0.11, sy: 0.76, arc: Math.PI }, 'neonCyan');

      // Bâtiment moderne arrière
      b.box(0.64, 0.22, 0.20, PAL.wallWhite, { x: 0, y: ly, z: -0.35 });
      b.box(0.58, 0.12, 0.014, PAL.windowCool, { x: 0, y: ly + 0.04, z: -0.246 }, 'glass');
      b.box(0.66, 0.016, 0.02, PAL.neonCyan, { x: 0, y: ly + 0.215, z: -0.24 }, 'neonCyan');

      // TGV aérodynamique
      tgvTrain(b, -0.02, ly + 0.026, 0.14, 0.94);

      // Parvis fleuri, dépose navette, voitures, kiosque, vélos & cerisiers
      flowerBed(b, -0.34, ly, -0.56, 0.24, 0.11, rng);
      flowerBed(b, 0.34, ly, -0.56, 0.24, 0.11, rng);
      shuttle(b, 0.0, ly + 0.002, -0.56, 0, 0.78);
      kiosk(b, -0.46, ly, -0.34, PAL.neonCyan, 0, 0.85);
      bikeRack(b, 0.46, ly, -0.34, 3, rng, 0);
      blossomTree(b, -0.56, -0.14, 0.82, PAL.blossomPink, { y: ly });
      blossomTree(b, 0.56, -0.14, 0.82, PAL.blossomWhite, { y: ly });
      lamp(b, -0.16, -0.54, ly, 0.22, 'neonCyan', PAL.neonCyan);
      lamp(b, 0.16, -0.54, ly, 0.22, 'neonCyan', PAL.neonCyan);
    }, opts);
  }

  // ── 4. PÔLE DE TRANSPORTS ─────────────────────────────────────────────────

  function buildTransportsN1(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('transports_n1', PAL.concrete, (b) => {
      const ly = landDeck(b, RIM_COLS.transports, PAL.concrete);
      roadStripe(b, 0, ly, 0.24, 1.30, 0.26);
      parkingLot(b, 0.30, ly + 0.001, -0.24, 0.46, 0.24, rng, { slots: 3, cars: 3, carScale: 0.85 });

      // Gare routière blanche/orange + abri bus + kiosque billetterie
      b.box(0.38, 0.16, 0.22, PAL.wallWhite, { x: -0.28, y: ly, z: -0.26 });
      b.box(0.42, 0.026, 0.26, PAL.indOrange, { x: -0.28, y: ly + 0.16, z: -0.26 });
      b.windows(0.38, 0.16, 0.22, 3, 1, { x: -0.28, y: ly, z: -0.26 });
      busShelter(b, -0.18, ly, 0.02, PAL.roofBlue, 0, 1.0);
      kiosk(b, 0.22, ly, 0.0, PAL.indOrange, 0, 0.86);
      bikeRack(b, -0.44, ly, 0.02, 3, rng, 0);

      // Bus colorés + voiture en circulation
      bus(b, -0.18, ly + 0.009, 0.24, PAL.indOrange, 0, 0.94);
      car(b, 0.28, ly + 0.009, 0.24, PAL.roofBlue, Math.PI, 0.88);
      bench(b, 0.04, ly, 0.01, 0, 0.82);
      bollard(b, -0.02, ly, 0.08, PAL.indDark, 0.9);
      b.tree(-0.54, -0.16, 0.8, PAL.foliageOlive, { y: ly });
      lamp(b, 0.10, 0.05, ly, 0.2, 'neonGold', PAL.neonGold);
      lamp(b, -0.34, 0.05, ly, 0.2, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildTransportsN2(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('transports_n2', PAL.wallCream, (b) => {
      const ly = landDeck(b, RIM_COLS.transports, PAL.wallCream);
      railTrack(b, 1.38, 0.24, { y: ly, concrete: true });
      const py = transportsHubBase(b, ly, rng, {
        road: false, plazaW: 1.06, plazaD: 0.24, plazaZ: -0.04, hubX: -0.10, hubZ: -0.30, hubW: 0.58,
      });

      // Tramway moderne + bus + parking + kiosque + arrêt vélo
      tram(b, 0.02, ly + 0.026, 0.24, PAL.roofBlue, 0.94, 0);
      parkingLot(b, 0.36, ly + 0.001, -0.36, 0.26, 0.18, rng, { slots: 2, cars: 2, carScale: 0.72 });
      bikeRack(b, 0.38, py, -0.06, 4, rng, 0);
      kiosk(b, -0.44, py, -0.04, PAL.neonCyan, 0, 0.82);
      bench(b, 0.08, py, -0.02, 0, 0.82);
      flowerBed(b, -0.08, ly, -0.56, 0.28, 0.10, rng);
      b.palm(-0.56, -0.24, 0.8, { y: ly });
      lamp(b, -0.32, -0.02, py, 0.2, 'neonCyan', PAL.neonCyan);
      lamp(b, 0.54, -0.16, ly, 0.2, 'neonCyan', PAL.neonCyan);
    }, opts);
  }

  function buildTransportsN3(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('transports_n3', PAL.wallCool, (b) => {
      const ly = landDeck(b, RIM_COLS.transports, PAL.wallCool);
      // Esplanade futuriste
      b.cyl(0.64, 0.68, 0.028, 18, PAL.wallWhite, { x: 0, y: ly, z: 0 });
      b.torus(0.62, 0.012, 6, 28, PAL.neonCyan, { x: 0, y: ly + 0.03, z: 0, rx: Math.PI * 0.5 }, 'neonCyan');

      // Pôle multi-niveaux à anneaux lumineux cyan
      b.cyl(0.30, 0.36, 0.14, 14, PAL.wallWhite, { x: 0, y: ly + 0.028, z: -0.10 });
      b.cyl(0.31, 0.31, 0.085, 14, PAL.windowCool, { x: 0, y: ly + 0.055, z: -0.10 }, 'glass');
      b.torus(0.36, 0.016, 6, 24, PAL.neonCyan, { x: 0, y: ly + 0.17, z: -0.10, rx: Math.PI * 0.5 }, 'neonCyan');
      b.torus(0.40, 0.022, 6, 24, PAL.wallWhite, { x: 0, y: ly + 0.195, z: -0.10, rx: Math.PI * 0.5 });

      b.cyl(0.22, 0.24, 0.16, 12, PAL.wallWhite, { x: 0, y: ly + 0.19, z: -0.10 });
      b.cyl(0.23, 0.23, 0.09, 12, PAL.windowCool, { x: 0, y: ly + 0.225, z: -0.10 }, 'glass');
      b.torus(0.28, 0.014, 6, 22, PAL.neonCyan, { x: 0, y: ly + 0.355, z: -0.10, rx: Math.PI * 0.5 }, 'neonCyan');
      b.ball(0.17, PAL.windowCool, { x: 0, y: ly + 0.36, z: -0.10, sy: 0.55, detail: 1 }, 'glass');
      b.cyl(0.008, 0.014, 0.18, 6, PAL.indSteel, { x: 0, y: ly + 0.44, z: -0.10 }, 'metal');
      b.ball(0.022, PAL.neonCyan, { x: 0, y: ly + 0.625, z: -0.10, detail: 0 }, 'neonCyan');

      // 2 passerelles vitrées rayonnantes
      for (const ang of [-0.62, 0.62]) {
        b.box(0.088, 0.068, 0.40, PAL.windowCool, { x: Math.sin(ang) * 0.36, y: ly + 0.13, z: -0.10 + Math.cos(ang) * 0.36, ry: ang }, 'glass');
        b.box(0.10, 0.014, 0.42, PAL.wallWhite, { x: Math.sin(ang) * 0.36, y: ly + 0.198, z: -0.10 + Math.cos(ang) * 0.36, ry: ang });
      }

      // Navettes autonomes, vélos, parterres, kiosque & arbres fleuris
      shuttle(b, -0.22, ly + 0.028, 0.38, 0.12, 0.96);
      shuttle(b, 0.24, ly + 0.028, 0.36, -0.35, 0.9);
      bikeRack(b, -0.44, ly + 0.028, 0.08, 3, rng, Math.PI * 0.5);
      kiosk(b, 0.44, ly + 0.028, 0.08, PAL.neonCyan, -Math.PI * 0.5, 0.8);
      flowerBed(b, -0.22, ly + 0.028, -0.48, 0.20, 0.10, rng);
      flowerBed(b, 0.22, ly + 0.028, -0.48, 0.20, 0.10, rng);
      blossomTree(b, -0.50, -0.32, 0.82, PAL.blossomPink, { y: ly });
      blossomTree(b, 0.50, -0.32, 0.82, PAL.blossomWhite, { y: ly });
      lamp(b, 0, 0.46, ly + 0.028, 0.2, 'neonCyan', PAL.neonCyan);
    }, opts);
  }

  function buildTransportsBus(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('transports_bus', PAL.concrete, (b) => {
      const ly = landDeck(b, RIM_COLS.transports, PAL.concrete);
      // Base hub transports (place centrale + auvent courbé + route)
      const py = transportsHubBase(b, ly, rng, {
        roadZ: 0.36, roadLen: 1.24, roadW: 0.24,
        plazaW: 1.0, plazaD: 0.20, plazaZ: 0.14,
        hubX: -0.34, hubZ: -0.30, hubW: 0.36, accent: PAL.roofBlue, accentMat: 'neonCyan',
      });

      // Spécialité : dépôt de bus bleu/blanc avec baies + bus articulés
      warehouseShed(b, 0.18, ly, -0.38, 0.56, 0.19, 0.26, PAL.roofBlue, { doors: 3, doorCol: PAL.indDark });
      bus(b, -0.24, ly + 0.009, 0.36, PAL.roofBlue, 0, 0.88, true);
      bus(b, 0.22, ly + 0.009, 0.36, PAL.indRed, 0, 0.88, true);
      bus(b, 0.12, ly + 0.004, -0.08, PAL.indOrange, Math.PI * 0.5, 0.72);
      bus(b, 0.34, ly + 0.004, -0.08, PAL.ecoGreen, Math.PI * 0.5, 0.72);

      // Abris bus, parking, kiosque & vélos
      busShelter(b, -0.30, py, 0.14, PAL.indRed, 0, 0.92);
      busShelter(b, 0.26, py, 0.14, PAL.roofBlue, 0, 0.92);
      bikeRack(b, -0.04, py, 0.14, 3, rng, 0);
      kiosk(b, -0.54, ly, -0.06, PAL.indOrange, 0, 0.78);
      car(b, -0.28, ly + 0.004, -0.04, rng.pick(CAR_COLS), 0.1, 0.78);
      b.tree(-0.56, -0.28, 0.74, PAL.foliageOlive, { y: ly });
      lamp(b, -0.46, 0.14, py, 0.18, 'neonGold', PAL.neonGold);
      lamp(b, 0.44, 0.14, py, 0.18, 'neonGold', PAL.neonGold);
    }, opts);
  }

  function buildTransportsTram(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('transports_tram', PAL.grassPark, (b) => {
      const ly = landDeck(b, RIM_COLS.transports, PAL.grassPark);
      // Base hub transports (place centrale + auvent courbé + route)
      transportsHubBase(b, ly, rng, {
        road: false, plazaW: 1.04, plazaD: 0.20, plazaZ: -0.18,
        hubX: -0.16, hubZ: -0.42, hubW: 0.48, accent: PAL.indOrange, accentMat: 'neonOrange',
      });

      // Spécialité : double voie tramway + caténaires + abri vitré + 2 rames de tram
      railTrack(b, 1.34, 0.08, { y: ly, concrete: true });
      railTrack(b, 1.34, 0.34, { y: ly, concrete: true });
      b.box(1.06, 0.056, 0.14, PAL.wallWhite, { x: 0, y: ly, z: 0.21 });
      b.box(1.06, 0.008, 0.016, PAL.indOrange, { x: 0, y: ly + 0.056, z: 0.152 });
      b.box(1.06, 0.008, 0.016, PAL.indOrange, { x: 0, y: ly + 0.056, z: 0.268 });
      curvedRoof(b, 0, ly + 0.18, 0.21, 0.56, 0.18, 0.055, 6, PAL.windowCool, 'glass', {
        thick: 0.012, ribs: 3, ribCol: PAL.indOrange, ribR: 0.012,
      });
      for (const px of [-0.24, 0.24]) {
        b.cyl(0.008, 0.01, 0.13, 5, PAL.indSteel, { x: px, y: ly + 0.056, z: 0.21 }, 'metal');
      }
      for (const px of [-0.46, 0.46]) {
        b.cyl(0.008, 0.012, 0.30, 5, PAL.indSteel, { x: px, y: ly, z: -0.05 }, 'metal');
        b.box(0.012, 0.012, 0.44, PAL.indSteel, { x: px, y: ly + 0.27, z: 0.17 }, 'metal');
      }
      tram(b, -0.06, ly + 0.026, 0.08, PAL.indOrange, 0.94, 0);
      tram(b, 0.08, ly + 0.026, 0.34, PAL.roofBlue, 0.88, Math.PI);

      // Kiosque, vélos, parking, bancs & arbres
      kiosk(b, 0.30, ly, -0.40, PAL.indOrange, 0, 0.84);
      bikeRack(b, -0.34, ly + 0.014, -0.18, 3, rng, 0);
      car(b, 0.32, ly + 0.014, -0.18, rng.pick(CAR_COLS), 0, 0.78);
      bench(b, -0.10, ly + 0.056, 0.21, 0, 0.82);
      b.tree(-0.54, -0.26, 0.78, PAL.foliageOlive, { y: ly });
      b.tree(0.54, -0.26, 0.76, PAL.foliageGold, { y: ly });
      lamp(b, 0.02, -0.18, ly + 0.014, 0.2, 'neonOrange', PAL.neonOrange);
    }, opts);
  }

  function buildTransportsMetro(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('transports_metro', PAL.wallCream, (b) => {
      const ly = landDeck(b, RIM_COLS.transports, PAL.wallCream);
      // Base hub transports (route, place pavée, petit pavillon courbe d'interconnexion)
      roadStripe(b, 0, ly, 0.44, 1.12, 0.18);
      b.cyl(0.62, 0.64, 0.022, 6, PAL.wallWhite, { x: 0, y: ly, z: -0.06 });
      const py = ly + 0.022;
      b.torus(0.48, 0.01, 6, 24, PAL.neonCyan, { x: 0, y: py + 0.002, z: -0.06, rx: Math.PI * 0.5 }, 'neonCyan');
      // Petit pavillon hub arrière
      b.box(0.42, 0.13, 0.16, PAL.wallWhite, { x: 0, y: py, z: -0.44 });
      curvedRoof(b, 0, py + 0.13, -0.44, 0.48, 0.22, 0.065, 7, PAL.wallWhite, 'solid', { thick: 0.016 });
      b.box(0.46, 0.01, 0.014, PAL.neonCyan, { x: 0, y: py + 0.128, z: -0.33 }, 'neonCyan');

      // Spécialité : bouche de métro vitrée à arches + escalier descendant + totem "M"
      b.box(0.32, 0.02, 0.36, PAL.wallDark, { x: 0, y: ly + 0.008, z: -0.06 });
      for (let i = 0; i < 4; i++) {
        b.box(0.26, 0.014, 0.052, PAL.concrete, { x: 0, y: py - i * 0.004, z: 0.08 - i * 0.064 });
      }
      for (const px of [-0.22, 0.22]) {
        for (const pz of [-0.22, -0.06, 0.10]) {
          b.cyl(0.013, 0.015, 0.145, 6, PAL.wallWhite, { x: px, y: py, z: pz });
        }
        b.box(0.022, 0.018, 0.38, PAL.wallWhite, { x: px, y: py + 0.125, z: -0.06 });
      }
      curvedRoof(b, 0, py + 0.13, -0.06, 0.48, 0.44, 0.17, 10, PAL.windowCool, 'glass', {
        thick: 0.012, ribs: 4, ribCol: PAL.wallWhite, ribR: 0.016,
      });
      b.torus(0.24, 0.011, 6, 18, PAL.neonCyan, { x: 0, y: py + 0.13, z: 0.16, sy: 0.72, arc: Math.PI }, 'neonCyan');
      // Totem "M" lumineux cyan
      b.cyl(0.014, 0.018, 0.36, 6, PAL.wallWhite, { x: -0.32, y: py, z: 0.18 });
      b.cyl(0.056, 0.056, 0.024, 12, PAL.neonCyan, { x: -0.32, y: py + 0.38, z: 0.18, rx: Math.PI * 0.5, centerY: true }, 'neonCyan');

      // Bus, voiture, vélos, parterres & arbres fleuris
      bus(b, -0.18, ly + 0.008, 0.44, PAL.roofBlue, 0, 0.72);
      car(b, 0.24, ly + 0.008, 0.44, rng.pick(CAR_COLS), Math.PI, 0.76);
      bikeRack(b, 0.38, py, 0.04, 3, rng, Math.PI * 0.5);
      kiosk(b, -0.40, py, -0.14, PAL.neonCyan, Math.PI * 0.5, 0.78);
      flowerBed(b, -0.38, py, -0.36, 0.16, 0.16, rng);
      flowerBed(b, 0.38, py, -0.36, 0.16, 0.16, rng);
      blossomTree(b, 0.46, 0.22, 0.8, PAL.blossomPink, { y: ly });
      b.tree(-0.48, 0.16, 0.76, PAL.foliageOlive, { y: ly });
      lamp(b, 0.32, 0.20, py, 0.2, 'neonCyan', PAL.neonCyan);
    }, opts);
  }

  function buildTransportsVelo(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    return finish('transports_velo', PAL.grassBright, (b) => {
      const ly = landDeck(b, RIM_COLS.transports, PAL.grassBright);
      // Base hub transports (route, pavillon courbe central)
      roadStripe(b, 0, ly, 0.50, 0.96, 0.16);
      b.cyl(0.42, 0.44, 0.022, 16, PAL.wallCream, { x: 0, y: ly, z: -0.04 });
      const py = ly + 0.022;

      // Piste cyclable bleue en boucle (strictement au-dessus de ly)
      b.torus(0.48, 0.056, 6, 28, PAL.roofBlue, { x: 0, y: ly + 0.009, z: -0.04, rx: Math.PI * 0.5, sy: 1, sz: 0.12 });

      // Spécialité : station solaire vélos-partage (dômes blancs + panneaux solaires + râteliers)
      const domes = [
        [0, -0.10, 0.22],
        [-0.22, 0.04, 0.16],
        [0.22, 0.04, 0.16],
      ];
      for (const [dx, dz, r] of domes) {
        b.ball(r, PAL.wallWhite, { x: dx, y: py + 0.125, z: dz, sy: 0.46, detail: 1 });
        b.torus(r * 0.96, 0.01, 6, 16, PAL.ecoGreen, { x: dx, y: py + 0.127, z: dz, rx: Math.PI * 0.5 });
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + 0.5;
          b.cyl(0.008, 0.01, 0.125, 5, PAL.indSteel, { x: dx + Math.cos(a) * r * 0.78, y: py, z: dz + Math.sin(a) * r * 0.78 }, 'metal');
        }
      }
      // Panneau solaire incliné sur le dôme central
      b.box(0.18, 0.01, 0.12, PAL.solarBlue, { x: 0, y: py + 0.23, z: -0.10, rx: 0.24, centerY: true }, 'metal');

      // Râteliers de vélos colorés alignés
      bikeRack(b, -0.14, py, 0.10, 4, rng, 0.22);
      bikeRack(b, 0.16, py, 0.10, 4, rng, -0.22);
      bikeRack(b, 0.0, py, -0.20, 5, rng, 0);

      // Kiosque borne hub, abri banc, voiture, parterres & arbres fleuris
      kiosk(b, -0.34, ly, -0.38, PAL.ecoGreen, 0.35, 0.78);
      car(b, -0.18, ly + 0.008, 0.50, rng.pick(CAR_COLS), 0, 0.76);
      bench(b, 0.20, ly, 0.34, -0.35, 0.8);
      flowerBed(b, 0.36, ly, -0.36, 0.18, 0.11, rng);
      blossomTree(b, -0.52, -0.24, 0.84, PAL.blossomPink, { y: ly });
      blossomTree(b, 0.52, -0.24, 0.82, PAL.blossomWhite, { y: ly });
      lamp(b, -0.32, 0.26, ly, 0.18, 'neonGreen', PAL.neonGreen);
      lamp(b, 0.32, 0.26, ly, 0.18, 'neonGreen', PAL.neonGreen);
    }, opts);
  }

  // ── CATALOGUE & EXPORT ────────────────────────────────────────────────────

  const CATALOG = [
    // Port
    { id: 'port_n1', quartierId: 'port', niveau: 1, variante: null, label: 'Port (N1)', category: 'transports', desc: 'Quai en bois avec bordure côtière, hangar rouge/blanc, petite grue, camion, barques, bouées et kiosque.' },
    { id: 'port_n2', quartierId: 'port', niveau: 2, variante: null, label: 'Port (N2)', category: 'transports', desc: 'Quai béton, grue portique orange, conteneurs, entrepôt, réservoir carburant, barge et camions.' },
    { id: 'port_n3', quartierId: 'port', niveau: 3, variante: null, label: 'Port (N3)', category: 'transports', desc: 'Méga-terminal blanc à toit courbé, 2 grues géantes, conteneurs, réservoirs, phare néon cyan et cargo.' },
    { id: 'port_conteneurs', quartierId: 'port', niveau: 2, variante: 'conteneurs', label: 'Port à conteneurs', category: 'transports', desc: 'Base portuaire avec doubles grues portiques orange, parc dense de conteneurs, barge et file de camions.' },
    { id: 'port_croisieres', quartierId: 'port', niveau: 2, variante: 'croisieres', label: 'Terminal croisières', category: 'transports', desc: 'Base portuaire avec terminal en vague vitrée, passerelle ancrée, paquebot de croisière et promenade.' },
    { id: 'port_peche', quartierId: 'port', niveau: 1, variante: 'peche', label: 'Port de pêche', category: 'transports', desc: 'Base portuaire avec trois pontons sur pilotis, halle aux poissons, cabanes colorées et chalutiers.' },
    { id: 'port_chantier', quartierId: 'port', niveau: 2, variante: 'chantier', label: 'Chantier naval', category: 'transports', desc: 'Base portuaire avec cale sèche bétonnée, coque en construction sur bers et grande grue orange.' },
    { id: 'port_digue', quartierId: 'port', niveau: 2, variante: 'digue', label: 'Port à digue', category: 'transports', desc: 'Base portuaire protégée par une digue côtière blanche courbée et sa balise néon cyan.' },

    // Aérodrome / Aéroport
    { id: 'aerodrome_n1', quartierId: 'aerodrome', niveau: 1, variante: null, label: 'Aérodrome (N1)', category: 'transports', desc: 'Piste marquée, hangar blanc/rouge, réservoir, bagages, parking, manche à air et petits avions ancrés.' },
    { id: 'aerodrome_n2', quartierId: 'aerodrome', niveau: 2, variante: null, label: 'Aéroport (N2)', category: 'transports', desc: 'Piste éclairée, aérogare vitrée, tour de contrôle, parking, réservoir, bagages et avions ancrés.' },
    { id: 'aerodrome_n3', quartierId: 'aerodrome', niveau: 3, variante: null, label: 'Aéroport (N3)', category: 'transports', desc: 'Hub international blanc en aile, tour cyan, 2 passerelles, navette, bagages, parking et jet.' },
    { id: 'aerodrome_fret', quartierId: 'aerodrome', niveau: 2, variante: 'fret', label: 'Terminal de fret', category: 'transports', desc: 'Base aérodrome avec entrepôts cargo orange, conteneurs, camions et avion cargo large.' },
    { id: 'aerodrome_lowcost', quartierId: 'aerodrome', niveau: 2, variante: 'lowcost', label: 'Terminal low-cost', category: 'transports', desc: 'Base aérodrome avec aile terminal orange/bleue, deux avions régionaux, navette et parking.' },
    { id: 'aerodrome_hub', quartierId: 'aerodrome', niveau: 3, variante: 'hub', label: 'Hub international', category: 'transports', desc: 'Base aérodrome avec double concourse courbe vitré, tour lumineuse dorée et piste éclairée (R <= 0.85).' },
    { id: 'aerodrome_aeroclub', quartierId: 'aerodrome', niveau: 1, variante: 'aeroclub', label: 'Aéroclub & héliport', category: 'transports', desc: 'Base aérodrome avec hangar en bois, biplan rétro, héliport marqué H et hélicoptère.' },

    // Gare
    { id: 'gare_n1', quartierId: 'gare', niveau: 1, variante: null, label: 'Gare (N1)', category: 'transports', desc: 'Quai pierre, abri toit rouge, horloge, rails traversants, kiosque, parking, vélos et bagages.' },
    { id: 'gare_n2', quartierId: 'gare', niveau: 2, variante: null, label: 'Gare (N2)', category: 'transports', desc: 'Verrière courbe métallique, bâtiment voyageurs, loco rouge, wagon vert, bus, parking et kiosque.' },
    { id: 'gare_n3', quartierId: 'gare', niveau: 3, variante: null, label: 'Gare TGV (N3)', category: 'transports', desc: 'Gare TGV blanche à arches vitrées cyan, rame TGV, navette, vélos, kiosque et parvis fleuri.' },

    // Pôle de transports
    { id: 'transports_n1', quartierId: 'transports', niveau: 1, variante: null, label: 'Pôle transports (N1)', category: 'transports', desc: 'Gare routière orange, abri vitré, bus, parking, kiosque billetterie, vélos et banc.' },
    { id: 'transports_n2', quartierId: 'transports', niveau: 2, variante: null, label: 'Pôle transports (N2)', category: 'transports', desc: 'Hub multimodal blanc à auvent courbé, tramway, parking, kiosque, vélos et parterre fleuri.' },
    { id: 'transports_n3', quartierId: 'transports', niveau: 3, variante: null, label: 'Pôle transports (N3)', category: 'transports', desc: 'Pôle futuriste multi-niveaux à anneaux cyan, passerelles vitrées, navettes, vélos et kiosque.' },
    { id: 'transports_bus', quartierId: 'transports', niveau: 2, variante: 'bus', label: 'Dépôt de bus', category: 'transports', desc: 'Base pôle transports avec dépôt bleu/blanc, bus articulés, abris voyageurs et vélos.' },
    { id: 'transports_tram', quartierId: 'transports', niveau: 2, variante: 'tram', label: 'Station de tram', category: 'transports', desc: 'Base pôle transports avec double voie tramway, caténaires, abri vitré et deux tramways.' },
    { id: 'transports_metro', quartierId: 'transports', niveau: 2, variante: 'metro', label: 'Station de métro', category: 'transports', desc: 'Base pôle transports avec bouche de métro vitrée, escalier descendant et totem lumineux M.' },
    { id: 'transports_velo', quartierId: 'transports', niveau: 1, variante: 'velo', label: 'Station vélo', category: 'transports', desc: 'Base pôle transports avec piste bleue en boucle, station solaire à dômes et râteliers alignés.' },
  ];

  const builders = {
    port_n1: buildPortN1,
    port_n2: buildPortN2,
    port_n3: buildPortN3,
    port_conteneurs: buildPortConteneurs,
    port_croisieres: buildPortCroisieres,
    port_peche: buildPortPeche,
    port_chantier: buildPortChantier,
    port_digue: buildPortDigue,
    aerodrome_n1: buildAerodromeN1,
    aerodrome_n2: buildAerodromeN2,
    aerodrome_n3: buildAerodromeN3,
    aerodrome_fret: buildAerodromeFret,
    aerodrome_lowcost: buildAerodromeLowcost,
    aerodrome_hub: buildAerodromeHub,
    aerodrome_aeroclub: buildAerodromeAeroclub,
    gare_n1: buildGareN1,
    gare_n2: buildGareN2,
    gare_n3: buildGareN3,
    transports_n1: buildTransportsN1,
    transports_n2: buildTransportsN2,
    transports_n3: buildTransportsN3,
    transports_bus: buildTransportsBus,
    transports_tram: buildTransportsTram,
    transports_metro: buildTransportsMetro,
    transports_velo: buildTransportsVelo,
  };

  return { CATALOG, builders };
}

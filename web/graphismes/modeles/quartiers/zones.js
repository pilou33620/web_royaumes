// ─────────────────────────────────────────────────────────────────────────────
//  zones.js — Tous les niveaux (n1, n2, n3) et variantes/spécialités des
//  5 grands quartiers du City Builder (35 modèles) :
//    1. centre      (n1, n2, n3)
//    2. residentiel (n1, n2, n3 + ecoquartier, social, pavillons, luxe, ecole, digue)
//    3. commerce    (n1, n2, n3 + centre_commercial, marche, affaires, luxe, digue)
//    4. industrie   (n1, n2, n3 + electronique, robotique, chimie, digue)
//    5. agricole    (n1, n2, n3 + vignoble, bio, irrigation, elevage, silos)
//
//  Style city-builder dense : bordures hexagonales colorées (b.hexRim), anneau
//  radial à 6 secteurs autour d'une cour centrale verte/fontaine, architecture
//  moderne (b.modernHouse / b.modernMidrise), et variantes de spécialité qui
//  conservent la base du quartier principal en y intégrant leurs bâtiments dédiés.
// ─────────────────────────────────────────────────────────────────────────────

export function createZones(kit) {
  const { THREE, PAL, makeBuilder, hexBase, makeRng } = kit;

  // ── Constantes géométriques (alignées avec hexRim dans commun.js) ──────────
  // hexRim dessine le bord jusqu'à y = 0.02 et le plateau intérieur jusqu'à y = 0.024.
  const Y_FLOOR = 0.024;
  const Y_BUILD = 0.020; // léger ancrage de 0.004 pour zéro fissure / flottement
  const APOTHEM_IN = 0.856 * 0.8660254; // ≈ 0.741 (distance centre -> bord plat intérieur)

  // ── Palettes par quartier ──────────────────────────────────────────────────
  const RIM = {
    centre:      { rim: 0xd8b25a, inner: 0xc6c9d2, park: 0x7cb048 },
    residentiel: { rim: 0x7ca64d, inner: 0xc8cbd1, grass: 0x92b360, park: 0x75aa43 },
    commerce:    { rim: 0xd4af5a, inner: 0xc4c7cf, park: 0x76aa46 },
    industrie:   { rim: 0xcf6a3c, inner: 0x9ea4b0, park: 0x6ea042 },
    agricole:    { rim: 0x9eb84c, inner: 0x86ad4c, park: 0x72a644 },
  };

  const RES_ACCENTS = [
    PAL.roofTerracotta, // terracotta
    0xd96e5a,           // corail
    0xe0b04f,           // ocre doux
    0x5b8fc9,           // bleu ciel
    0x6ea378,           // sauge
    0x8f77b5,           // lavande
    0xd6c7ae,           // crème bois
    0xa97c52,           // cèdre
  ];
  const RES_VILLA_ACCENTS = [
    PAL.wood,
    PAL.roofTerracotta,
    0x6ea378,
    0x5b8fc9,
    0xd96e5a,
    0xc9a96e,
  ];
  const CAR_COLS = [
    PAL.roofRed, PAL.roofBlue, PAL.indYellow, PAL.wallWhite,
    PAL.indOrange, PAL.ecoGreen, 0x7d8ea6, 0xd86f8c,
  ];
  const STALL_COLS = [
    PAL.roofRed, PAL.indOrange, PAL.indYellow, PAL.roofBlue,
    PAL.ecoGreen, PAL.roofViolet, PAL.blossomPink,
  ];
  const AWNING_COLS = [
    PAL.roofRed, PAL.roofBlue, PAL.indOrange, PAL.ecoGreen, PAL.indYellow, PAL.roofBurgundy,
  ];
  const IND_ROOFS = [0x59667a, 0x4b586e, 0x6e3f3a, 0x667385, 0x78443d];

  // ── Enveloppe standard d'une tuile hexagonale ──────────────────────────────
  function wrap(name, soilCol, buildFn, seed = 1, opts = {}) {
    const group = new THREE.Group();
    group.name = name;
    if (opts.includeBase !== false) {
      group.add(hexBase(soilCol, opts.cliffHeight ?? 0.22, opts.baseOpts));
    }
    const b = makeBuilder();
    const rng = makeRng(seed);
    buildFn(b, rng, opts);
    group.add(b.build(`${name}_geo`));
    return group;
  }

  // ── Géométrie radiale des 6 secteurs (pointy-top : faces plates à i * 60°) ─
  function secAngle(i) {
    return (i * Math.PI) / 3;
  }

  /** Position et orientations locales dans le secteur i (r radial, t tangentiel). */
  function secPt(i, r, t = 0) {
    const a = secAngle(i);
    const cs = Math.cos(a), sn = Math.sin(a);
    return {
      x: cs * r - sn * t,
      z: sn * r + cs * t,
      a,
      ryIn: -a - Math.PI / 2,  // façade +Z tournée vers le centre (0,0)
      ryOut: -a + Math.PI / 2, // façade +Z tournée vers le bord extérieur
    };
  }

  function makeSkipSet(reserve) {
    if (!reserve) return new Set();
    if (reserve instanceof Set) return reserve;
    if (Array.isArray(reserve)) return new Set(reserve);
    return new Set([reserve]);
  }

  // ── Helpers d'aménagement & de mobilier urbain (tous solidement posés) ────
  function centralPark(b, r = 0.20, o = {}) {
    const y = o.y ?? Y_FLOOR;
    const shape = o.hex ? 6 : 16;
    const rimCol = o.rimCol ?? PAL.wallWhite;
    const grassCol = o.grassCol ?? RIM.residentiel.park;
    const h = o.h ?? 0.012;
    // Allées radiales discrètes depuis la cour centrale
    if (o.paths) {
      for (let i = 0; i < 6; i++) {
        const p = secPt(i, r + 0.14);
        b.box(0.055, 0.008, 0.34, o.pathCol ?? PAL.wallCream, { x: p.x, y: y - 0.001, z: p.z, ry: p.ryIn });
      }
    }
    b.cyl(r + 0.022, r + 0.026, h * 0.72, shape, rimCol, { y: y - 0.002 });
    b.cyl(r, r, h, shape, grassCol, { y: y - 0.001 });
    const topY = y + h - 0.001;
    if (o.fountain !== false) {
      fountain(b, 0, 0, o.fountainScale ?? 0.56, o.neonMat ?? null, topY - 0.002);
    }
    if (o.trees) {
      const n = o.trees;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + (o.treePhase ?? Math.PI / 6);
        const tr = r * (o.treeRatio ?? 0.74);
        const tx = Math.cos(a) * tr;
        const tz = Math.sin(a) * tr;
        if (o.blossom && k % 2 === 0) {
          blossomTree(b, tx, tz, o.treeScale ?? 0.42, PAL.blossomPink, topY - 0.002);
        } else {
          b.tree(tx, tz, o.treeScale ?? 0.42, k % 2 === 0 ? PAL.grassPark : PAL.foliageOlive, { y: topY - 0.002 });
        }
      }
    }
    return topY;
  }

  function fountain(b, x, z, s = 1, neonMat = null, y = Y_BUILD) {
    b.cyl(0.145 * s, 0.155 * s, 0.048 * s, 12, PAL.wallWhite, { x, z, y });
    b.cyl(0.122 * s, 0.122 * s, 0.028 * s, 12, PAL.waterPool, { x, z, y: y + 0.022 * s }, 'water');
    b.cyl(0.024 * s, 0.04 * s, 0.105 * s, 8, PAL.wallCool, { x, z, y: y + 0.008 * s });
    b.cyl(0.056 * s, 0.022 * s, 0.022 * s, 10, PAL.wallWhite, { x, z, y: y + 0.095 * s });
    b.ball(0.024 * s, neonMat ? PAL.neonCyan : PAL.waterShallow, { x, y: y + 0.128 * s, z, detail: 0 }, neonMat ?? 'water');
    if (neonMat) {
      b.torus(0.14 * s, 0.007 * s, 5, 16, PAL.neonCyan, { x, y: y + 0.046 * s, z, rx: Math.PI / 2 }, neonMat);
    }
  }

  function lamp(b, x, z, h = 0.14, matKey = 'neonGold', col = PAL.neonGold, y = Y_BUILD) {
    b.cyl(0.006, 0.009, h, 5, PAL.wallSlate, { x, z, y }, 'metal');
    b.ball(0.015, col, { x, y: y + h + 0.009, z, detail: 0 }, matKey);
  }

  function blossomTree(b, x, z, s = 1, col = PAL.blossomPink, y = Y_BUILD) {
    b.cyl(0.01 * s, 0.016 * s, 0.105 * s, 5, PAL.bark, { x, y, z });
    b.ball(0.064 * s, col, { x, y: y + 0.14 * s, z, detail: 1 }, 'foliage');
    b.ball(0.038 * s, PAL.blossomWhite, { x: x + 0.024 * s, y: y + 0.158 * s, z: z - 0.015 * s, detail: 0 }, 'foliage');
  }

  function hedge(b, x, z, w, d, ry = 0, col = PAL.grassPark, h = 0.038, y = Y_BUILD) {
    b.box(w, h, d, col, { x, y, z, ry });
    b.box(w * 0.92, h * 0.25, d * 0.9, PAL.grassBright, { x, y: y + h * 0.85, z, ry });
  }

  function solarPanel(b, x, y, z, w = 0.11, d = 0.07, ry = 0, tilt = 0.26) {
    b.box(w + 0.012, 0.008, d + 0.012, PAL.wallWhite, { x, y, z, ry, rx: tilt, centerY: true });
    b.box(w, 0.01, d, PAL.solarBlue, { x, y: y + 0.002, z, ry, rx: tilt, centerY: true }, 'metal');
  }

  function roofTerrace(b, x, y, z, w, d, ry = 0, treeCount = 2, rng = null) {
    b.box(w * 0.88, 0.016, d * 0.88, PAL.grassBright, { x, y, z, ry });
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = 0; i < treeCount; i++) {
      const lx = treeCount === 1 ? 0 : (i / (treeCount - 1) - 0.5) * w * 0.52;
      const lz = rng ? rng.range(-d * 0.16, d * 0.16) : 0;
      const wx = x + lx * cs + lz * sn;
      const wz = z - lx * sn + lz * cs;
      b.ball(0.025, i % 2 === 0 ? PAL.grassPark : PAL.foliageOlive, { x: wx, y: y + 0.028, z: wz, detail: 0 }, 'foliage');
    }
  }

  function stripedAwning(b, x, y, z, w, d, ry, colA, colB = PAL.wallWhite, stripes = 4) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const lx = -w * 0.5 + (i + 0.5) * sw;
      b.box(sw * 0.98, 0.01, d, i % 2 === 0 ? colA : colB, {
        x: x + lx * cs, y, z: z - lx * sn, ry, rx: 0.34, centerY: true,
      });
    }
  }

  function car(b, x, z, ry, col, y = Y_FLOOR) {
    b.box(0.032, 0.015, 0.062, col, { x, y, z, ry });
    b.box(0.027, 0.013, 0.034, PAL.wallWhite, { x, y: y + 0.014, z, ry });
    b.box(0.029, 0.008, 0.028, PAL.windowCool, { x, y: y + 0.016, z, ry }, 'glass');
  }

  function truck(b, x, z, ry, cabCol = PAL.indOrange, boxCol = PAL.wallWhite, y = Y_FLOOR) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    const pCargo = loc(0, -0.024);
    b.box(0.052, 0.052, 0.095, boxCol, { x: pCargo.x, y: y + 0.012, z: pCargo.z, ry });
    const pCab = loc(0, 0.044);
    b.box(0.048, 0.042, 0.038, cabCol, { x: pCab.x, y: y + 0.012, z: pCab.z, ry });
    const pWin = loc(0, 0.063);
    b.box(0.04, 0.018, 0.006, PAL.windowCool, { x: pWin.x, y: y + 0.028, z: pWin.z, ry }, 'glass');
    // Châssis & roues au sol
    b.box(0.042, 0.014, 0.125, PAL.indDark, { x, y, z, ry });
  }

  function parkingBay(b, x, z, w, d, ry = 0, cars = [], rng = null, y = Y_FLOOR) {
    b.box(w, 0.008, d, PAL.asphalt, { x, y: y - 0.002, z, ry });
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const bays = Math.max(2, Math.floor(w / 0.058));
    for (let i = 1; i < bays; i++) {
      const lx = -w * 0.5 + (i / bays) * w;
      b.box(0.004, 0.01, d * 0.72, PAL.roadLine, {
        x: x + lx * cs, y: y - 0.001, z: z - lx * sn, ry,
      });
    }
    cars.forEach((slot) => {
      const lx = slot.lx ?? 0, lz = slot.lz ?? 0;
      const wx = x + lx * cs + lz * sn;
      const wz = z - lx * sn + lz * cs;
      car(b, wx, wz, ry + (slot.flip ? Math.PI : 0), slot.col ?? (rng ? rng.pick(CAR_COLS) : PAL.roofBlue), y + 0.005);
    });
  }

  function pool(b, x, z, w, d, ry = 0, y = Y_BUILD) {
    b.box(w + 0.032, 0.014, d + 0.032, PAL.wallWhite, { x, y, z, ry });
    b.box(w, 0.012, d, PAL.waterPool, { x, y: y + 0.006, z, ry }, 'water');
  }

  function flagPole(b, x, z, h = 0.28, colA = PAL.roofBlue, colB = PAL.roofRed, y = Y_BUILD) {
    b.cyl(0.005, 0.008, h, 5, PAL.wallWhite, { x, z, y }, 'metal');
    b.box(0.085, 0.048, 0.006, colA, { x: x + 0.042, y: y + h - 0.052, z }, 'doubleSide');
    b.box(0.042, 0.048, 0.007, colB, { x: x + 0.063, y: y + h - 0.052, z }, 'doubleSide');
  }

  function silo(b, x, z, h = 0.26, r = 0.055, col = PAL.wallWhite, capCol = PAL.indSteel, matKey = 'solid', y = Y_BUILD) {
    b.cyl(r, r, h, 10, col, { x, z, y }, matKey);
    b.ball(r * 0.99, capCol, { x, y: y + h, z, sy: 0.52, detail: 1 }, 'metal');
    b.torus(r + 0.002, 0.0045, 5, 12, PAL.concreteDark, { x, y: y + h * 0.36, z, rx: Math.PI / 2 }, 'metal');
    b.torus(r + 0.002, 0.0045, 5, 12, PAL.concreteDark, { x, y: y + h * 0.72, z, rx: Math.PI / 2 }, 'metal');
  }

  function smokestack(b, x, z, h = 0.38, r = 0.026, stripeCol = PAL.indOrange, withSmoke = true, y = Y_BUILD, stackCol = PAL.wallWhite) {
    b.cyl(r * 0.76, r * 1.18, h, 8, stackCol, { x, z, y });
    b.cyl(r * 0.85, r * 0.90, 0.036, 8, stripeCol, { x, z, y: y + h * 0.64 });
    b.cyl(r * 0.80, r * 0.84, 0.032, 8, stripeCol, { x, z, y: y + h * 0.84 });
    b.cyl(r * 0.88, r * 0.80, 0.02, 8, PAL.indDark, { x, z, y: y + h }, 'metal');
    if (withSmoke) {
      b.ball(r * 0.92, 0xe8ebf2, { x: x + 0.015, y: y + h + 0.045, z: z - 0.01, detail: 0 }, 'smoke');
      b.ball(r * 1.25, 0xf2f4f8, { x: x + 0.042, y: y + h + 0.095, z: z - 0.02, detail: 0 }, 'smoke');
    }
  }

  function greenhouse(b, x, z, w = 0.24, h = 0.095, d = 0.15, ry = 0, y = Y_BUILD) {
    b.box(w + 0.01, 0.018, d + 0.01, PAL.wallWhite, { x, y, z, ry });
    b.box(w * 0.84, 0.036, d * 0.72, PAL.grassBright, { x, y: y + 0.012, z, ry });
    b.box(w, h, d, 0xcbeeff, { x, y: y + 0.016, z, ry }, 'glass');
    b.gable(w + 0.006, h * 0.52, d + 0.006, 0xd8f3ff, { x, y: y + 0.016 + h, z, ry }, 'glass');
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = -1; i <= 1; i++) {
      const lx = i * w * 0.42;
      b.box(0.008, h + 0.008, d + 0.008, PAL.wallWhite, {
        x: x + lx * cs, y: y + 0.016, z: z - lx * sn, ry,
      });
    }
  }

  function neonRing(b, x, y, z, w, d, col, matKey, ry = 0) {
    b.box(w + 0.012, 0.014, d + 0.012, col, { x, y, z, ry, centerY: true }, matKey);
  }

  function flatBuilding(b, x, z, w, h, d, o = {}) {
    const ry = o.ry ?? 0;
    const y = o.y ?? Y_BUILD;
    b.box(w, h, d, o.wall ?? PAL.wallWhite, { x, y, z, ry });
    b.box(w + 0.012, 0.018, d + 0.012, o.trim ?? PAL.wallCream, { x, y: y + h, z, ry });
    b.windows(
      w, h, d,
      o.cols ?? Math.max(1, Math.round(w / 0.085)),
      o.rows ?? Math.max(1, Math.round(h / 0.095)),
      { x, y, z, ry, frontOnly: o.frontOnly },
      o.winCol ?? PAL.windowWarm,
      o.winMat ?? 'winWarm',
    );
    if (o.neonMat) {
      neonRing(b, x, y + h - 0.012, z, w, d, o.neonCol ?? PAL.neonCyan, o.neonMat, ry);
    }
  }

  function steppedTower(b, x, z, tiers, opts = {}) {
    let curY = opts.y ?? Y_BUILD;
    const ry = opts.ry ?? 0;
    tiers.forEach((t, idx) => {
      const col = t.col ?? PAL.wallWhite;
      b.box(t.w, t.h, t.d, col, { x, y: curY, z, ry });
      b.box(t.w + 0.012, 0.016, t.d + 0.012, t.trim ?? PAL.wallCream, { x, y: curY + t.h, z, ry });
      // Bandeaux horizontaux sur les tours hautes
      const floors = Math.max(2, t.rows ?? Math.round(t.h / 0.082));
      for (let f = 1; f < floors; f++) {
        b.box(t.w + 0.008, 0.008, t.d + 0.008, PAL.wallWhite, {
          x, y: curY + (f / floors) * t.h - 0.004, z, ry,
        });
      }
      b.windows(
        t.w, t.h, t.d,
        t.cols ?? Math.max(2, Math.round(t.w / 0.072)),
        floors,
        { x, y: curY, z, ry },
        t.winCol ?? (opts.coolWin ? PAL.windowCool : PAL.windowWarm),
        t.winMat ?? (opts.coolWin ? 'glass' : 'winWarm'),
      );
      if (t.neonMat) {
        neonRing(b, x, curY + t.h - 0.012, z, t.w, t.d, t.neonCol ?? PAL.neonCyan, t.neonMat, ry);
      }
      if (t.terrace) {
        roofTerrace(b, x, curY + t.h + 0.015, z, t.w, t.d, ry, t.trees ?? 2);
      }
      if (idx === tiers.length - 1 && t.solar) {
        solarPanel(b, x, curY + t.h + 0.025, z, t.w * 0.62, t.d * 0.48, ry, 0.22);
      }
      if (idx === tiers.length - 1 && t.greenTop) {
        b.box(t.w * 0.84, 0.014, t.d * 0.84, PAL.grassBright, { x, y: curY + t.h + 0.014, z, ry });
      }
      if (idx === tiers.length - 1 && t.flag) {
        flagPole(b, x + t.w * 0.16, z, 0.14, PAL.roofRed, PAL.roofRed, curY + t.h + 0.012);
      }
      curY += t.h;
    });
    return curY;
  }

  /** Petite boutique commerciale avec auvent rayé & enseigne de façade. */
  function shopBlock(b, x, z, w, h, d, ry, awningCol, o = {}) {
    const y = o.y ?? Y_BUILD;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    b.box(w, h, d, o.wall ?? PAL.wallWhite, { x, y, z, ry });
    b.box(w + 0.01, 0.016, d + 0.01, o.trim ?? PAL.wallCream, { x, y: y + h, z, ry });
    // Bandeaux vitrés aux étages si R+2+
    const floors = Math.max(1, Math.round(h / 0.075));
    for (let f = 1; f < floors; f++) {
      b.box(w + 0.008, 0.008, d + 0.008, PAL.wallWhite, { x, y: y + (f / floors) * h - 0.004, z, ry });
    }
    b.windows(w, h, d, Math.max(2, Math.round(w / 0.068)), floors, { x, y, z, ry }, PAL.windowCool, o.lit ? 'winWarm' : 'solid');
    // Auvent rayé coloré au RDC
    const pAw = loc(0, d * 0.5 + 0.022);
    stripedAwning(b, pAw.x, y + 0.048, pAw.z, w * 0.92, 0.048, ry, awningCol, PAL.wallWhite, 4);
    // Petite climatisation ou panneau solaire sur le toit
    if (o.solar) {
      solarPanel(b, x, y + h + 0.026, z, w * 0.58, d * 0.45, ry, 0.24);
    } else if (o.sign) {
      const pSg = loc(0, d * 0.42);
      b.box(w * 0.62, 0.022, 0.014, awningCol, { x: pSg.x, y: y + h + 0.014, z: pSg.z, ry });
    } else {
      const pH = loc(-w * 0.16, -d * 0.12);
      b.box(w * 0.28, 0.02, d * 0.28, PAL.wallCool, { x: pH.x, y: y + h + 0.014, z: pH.z, ry });
    }
  }

  /** Usine à toit en dents de scie (sawtooth) fidèle à industrie_n2.webp. */
  function sawtoothFactory(b, x, z, w, h, d, ry, wallCol = PAL.wallWhite, roofCol = 0x59667a, stripeCol = PAL.indOrange, teeth = 3, y = Y_BUILD) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    b.box(w, h, d, wallCol, { x, y, z, ry });
    // Bandeau de couleur industriel
    b.box(w + 0.008, 0.016, d + 0.008, stripeCol, { x, y: y + h * 0.72, z, ry });
    // Porte de chargement / quai côté +Z
    const pDoor = loc(-w * 0.18, d * 0.503);
    b.box(Math.min(0.08, w * 0.36), Math.min(0.068, h * 0.62), 0.008, PAL.indDark, { x: pDoor.x, y: y + 0.004, z: pDoor.z, ry });
    const pWin = loc(w * 0.24, d * 0.503);
    b.box(Math.min(0.06, w * 0.28), Math.min(0.032, h * 0.3), 0.008, PAL.windowCool, { x: pWin.x, y: y + h * 0.36, z: pWin.z, ry }, 'glass');
    // Dents de scie (sawtooth) sur le toit
    const tw = w / teeth;
    for (let t = 0; t < teeth; t++) {
      const lx = -w * 0.5 + (t + 0.5) * tw;
      const pT = loc(lx, 0);
      b.gable(tw * 0.98, 0.042, d + 0.006, roofCol, { x: pT.x, y: y + h, z: pT.z, ry });
    }
  }

  /** Citerne horizontale sur 2 berceaux béton posés solidement au sol. */
  function horizontalTank(b, x, z, len, r, ry, col = PAL.wallWhite, y = Y_BUILD) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    const cradleH = 0.028;
    b.cyl(r, r, len, 10, col, { x, y: y + cradleH + r, z, ry, rz: Math.PI / 2, centerY: true }, 'metal');
    for (const s of [-0.3, 0.3]) {
      const p = loc(len * s, 0);
      b.box(0.018, cradleH + r * 0.45, r * 1.45, PAL.concreteDark, { x: p.x, y, z: p.z, ry });
    }
  }

  /** Paire de cuves cylindriques verticales bleues/blanches avec tuyau. */
  function tankPair(b, x, z, r, h, ry, col = 0x457fc4, capCol = 0x7cb0ea, y = Y_BUILD) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const p1 = { x: x - r * 1.15 * cs, z: z + r * 1.15 * sn };
    const p2 = { x: x + r * 1.15 * cs, z: z - r * 1.15 * sn };
    b.cyl(r, r, h, 10, col, { x: p1.x, z: p1.z, y }, 'metal');
    b.ball(r * 0.99, capCol, { x: p1.x, y: y + h, z: p1.z, sy: 0.45, detail: 0 }, 'metal');
    b.cyl(r * 0.92, r * 0.92, h * 0.86, 10, col, { x: p2.x, z: p2.z, y }, 'metal');
    b.ball(r * 0.91, capCol, { x: p2.x, y: y + h * 0.86, z: p2.z, sy: 0.45, detail: 0 }, 'metal');
    b.rod(p1.x, y + h * 0.55, p1.z, p2.x, y + h * 0.55, p2.z, 0.008, 0.008, PAL.indSteel, {}, 'metal');
  }

  /** Digue côtière blanche alignée exactement sur les bords plats d'hexagone (secteurs). */
  function coastalEdge(b, sectors = [1, 2], y = Y_FLOOR) {
    sectors.forEach((sec) => {
      const pWater = secPt(sec, 0.65);
      const pProm = secPt(sec, 0.52);
      const pWall = secPt(sec, 0.72);
      b.box(0.84, 0.012, 0.22, PAL.waterShallow, { x: pWater.x, y: y - 0.001, z: pWater.z, ry: pWater.ryIn }, 'water');
      b.box(0.84, 0.022, 0.11, PAL.wallCream, { x: pProm.x, y: y - 0.002, z: pProm.z, ry: pProm.ryIn });
      b.box(0.88, 0.115, 0.072, PAL.wallCool, { x: pWall.x, y: y - 0.004, z: pWall.z, ry: pWall.ryIn });
      b.box(0.90, 0.022, 0.092, PAL.wallWhite, { x: pWall.x, y: y + 0.111, z: pWall.z, ry: pWall.ryIn });
    });
  }

  /** Champ agricole en anneaux concentriques avec bras d'irrigation à pivot. */
  function pivotField(b, cx, cz, r, armAngle = 0.55, lavender = false, y = Y_FLOOR) {
    const rings = lavender
      ? [
          { rad: r, col: 0x8b67b5 },
          { rad: r * 0.78, col: 0x6ea34e },
          { rad: r * 0.56, col: 0x9b79c6 },
          { rad: r * 0.34, col: 0x639845 },
          { rad: r * 0.16, col: 0x8b67b5 },
        ]
      : [
          { rad: r, col: 0xd9a841 },
          { rad: r * 0.78, col: 0xbfa13e },
          { rad: r * 0.56, col: 0xe3ba52 },
          { rad: r * 0.34, col: 0x9ab344 },
          { rad: r * 0.16, col: 0xd8a63c },
        ];
    rings.forEach((rg, idx) => {
      b.cyl(rg.rad, rg.rad, 0.006 + idx * 0.0018, 20, rg.col, { x: cx, z: cz, y: y - 0.001 });
    });
    b.cyl(0.014, 0.022, 0.07, 6, PAL.indSteel, { x: cx, z: cz, y }, 'metal');
    const ex = cx + Math.cos(armAngle) * (r * 0.94);
    const ez = cz + Math.sin(armAngle) * (r * 0.94);
    b.rod(cx, y + 0.055, cz, ex, y + 0.055, ez, 0.007, 0.007, PAL.indSteel, {}, 'metal');
    b.rod(cx, y + 0.074, cz, (cx + ex) * 0.5, y + 0.058, (cz + ez) * 0.5, 0.003, 0.003, PAL.wallWhite, {}, 'metal');
    for (let k = 1; k <= 2; k++) {
      const t = k / 2.3;
      const wx = cx + (ex - cx) * t;
      const wz = cz + (ez - cz) * t;
      b.rod(wx, y + 0.008, wz, wx, y + 0.055, wz, 0.004, 0.004, PAL.indSteel, {}, 'metal');
      b.cyl(0.011, 0.011, 0.009, 8, PAL.indDark, { x: wx, y: y + 0.011, z: wz, rz: Math.PI / 2, ry: -armAngle, centerY: true }, 'metal');
    }
  }

  /** Parcelle agricole en sillons orientée dans un secteur radial. */
  function wedgeField(b, i, colBase = 0xc9aa46, colRow = 0xa68930, rows = 5, y = Y_FLOOR) {
    const p = secPt(i, 0.48);
    b.box(0.42, 0.006, 0.36, colBase, { x: p.x, y: y - 0.001, z: p.z, ry: p.ryIn });
    const cs = Math.cos(p.ryIn), sn = Math.sin(p.ryIn);
    for (let r = 0; r < rows; r++) {
      const lz = -0.13 + (r / (rows - 1)) * 0.26;
      const wx = p.x + lz * sn;
      const wz = p.z + lz * cs;
      b.box(0.39, 0.014, 0.022, colRow, { x: wx, y: y - 0.001, z: wz, ry: p.ryIn });
    }
  }

  /** Petit tracteur stylisé solidement posé. */
  function tractor(b, x, z, ry = 0, col = PAL.roofRed, y = Y_FLOOR) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    b.box(0.044, 0.028, 0.068, col, { x, y: y + 0.014, z, ry });
    const pCab = loc(0, -0.014);
    b.box(0.036, 0.028, 0.034, PAL.wallWhite, { x: pCab.x, y: y + 0.04, z: pCab.z, ry });
    for (const [lx, lz, wr] of [[-0.026, -0.02, 0.018], [0.026, -0.02, 0.018], [-0.024, 0.022, 0.012], [0.024, 0.022, 0.012]]) {
      const pw = loc(lx, lz);
      b.cyl(wr, wr, 0.012, 8, PAL.indDark, { x: pw.x, y: y + wr, z: pw.z, rz: Math.PI / 2, ry, centerY: true });
    }
  }

  /** Grange agricole blanche/rouge ou grise/bleue. */
  function barn(b, x, z, w, h, d, ry, wallCol = PAL.roofRed, roofCol = PAL.wallWhite, y = Y_BUILD) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const pDoor = { x: x + (d * 0.503) * sn, z: z + (d * 0.503) * cs };
    b.box(w, h, d, wallCol, { x, y, z, ry });
    b.gable(w + 0.018, h * 0.56, d + 0.018, roofCol, { x, y: y + h, z, ry });
    b.box(w * 0.36, h * 0.62, 0.008, PAL.wallWhite, { x: pDoor.x, y: y + 0.004, z: pDoor.z, ry });
    b.box(w * 0.28, h * 0.50, 0.01, wallCol, { x: pDoor.x, y: y + 0.01, z: pDoor.z, ry });
  }

  /** Verger ordonné de pommiers dans un secteur. */
  function orchardSector(b, i, y = Y_FLOOR) {
    const p = secPt(i, 0.48);
    b.box(0.42, 0.006, 0.34, 0x7cb048, { x: p.x, y: y - 0.001, z: p.z, ry: p.ryIn });
    const cs = Math.cos(p.ryIn), sn = Math.sin(p.ryIn);
    for (const lx of [-0.14, 0, 0.14]) {
      for (const lz of [-0.09, 0.07]) {
        const wx = p.x + lx * cs + lz * sn;
        const wz = p.z - lx * sn + lz * cs;
        b.tree(wx, wz, 0.44, PAL.grassPark, { y: y + 0.002 });
        b.ball(0.012, PAL.roofRed, { x: wx + 0.018, y: y + 0.076, z: wz + 0.016, detail: 0 });
        b.ball(0.011, PAL.roofRed, { x: wx - 0.016, y: y + 0.068, z: wz - 0.014, detail: 0 });
      }
    }
  }

  /** Batterie de 3 cuves sphériques de chimie sur pieds métalliques (industrie__chimie). */
  function sphereTankCluster(b, x, z, ry = 0, y = Y_BUILD) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    b.box(0.36, 0.016, 0.28, PAL.wallCream, { x, y, z, ry });
    const spheres = [
      { lx: -0.095, lz: -0.03, r: 0.068, band: PAL.indRed },
      { lx: 0.085, lz: -0.04, r: 0.062, band: PAL.indOrange },
      { lx: 0.0, lz: 0.075, r: 0.056, band: PAL.indRed },
    ];
    spheres.forEach((sp) => {
      const pc = loc(sp.lx, sp.lz);
      const cy = y + 0.04 + sp.r;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        b.rod(
          pc.x + Math.cos(a) * sp.r * 0.62, y + 0.01, pc.z + Math.sin(a) * sp.r * 0.62,
          pc.x + Math.cos(a) * sp.r * 0.62, cy, pc.z + Math.sin(a) * sp.r * 0.62,
          0.006, 0.006, PAL.indSteel, {}, 'metal',
        );
      }
      b.ball(sp.r, PAL.wallWhite, { x: pc.x, y: cy, z: pc.z, detail: 1 });
      b.torus(sp.r + 0.003, 0.007, 5, 14, sp.band, { x: pc.x, y: cy, z: pc.z, rx: Math.PI / 2 });
    });
  }

  /** Colonnes de distillation / craquage pétrochimique (industrie__chimie). */
  function chemicalCracker(b, x, z, ry = 0, y = Y_BUILD) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const loc = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    b.box(0.36, 0.016, 0.28, PAL.concrete, { x, y, z, ry });
    const p1 = loc(-0.1, -0.02);
    const p2 = loc(0.02, -0.04);
    const p3 = loc(0.12, 0.02);
    silo(b, p1.x, p1.z, 0.44, 0.036, PAL.indSteel, PAL.indRed, 'metal', y + 0.012);
    silo(b, p2.x, p2.z, 0.36, 0.042, PAL.wallWhite, PAL.indOrange, 'solid', y + 0.012);
    smokestack(b, p3.x, p3.z, 0.48, 0.022, PAL.indRed, true, y + 0.012);
    // Passerelles & tuyaux d'interconnexion
    b.rod(p1.x, y + 0.24, p1.z, p2.x, y + 0.24, p2.z, 0.01, 0.01, PAL.indOrange, {}, 'metal');
    b.rod(p2.x, y + 0.16, p2.z, p3.x, y + 0.16, p3.z, 0.01, 0.01, PAL.indSteel, {}, 'metal');
    const pBox = loc(0.02, 0.085);
    b.box(0.18, 0.085, 0.09, PAL.wallWhite, { x: pBox.x, y: y + 0.012, z: pBox.z, ry });
    b.box(0.19, 0.016, 0.1, PAL.indRed, { x: pBox.x, y: y + 0.097, z: pBox.z, ry });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  1. CENTRE-VILLE (n1, n2, n3) — bordure dorée / ocre
  // ═══════════════════════════════════════════════════════════════════════════
  function buildCentreN1(seed, opts) {
    return wrap('centre_n1', PAL.wallCream, (b, rng) => {
      b.hexRim(RIM.centre.rim, RIM.centre.inner);
      centralPark(b, 0.20, { grassCol: RIM.centre.park, fountainScale: 0.62, trees: 6, blossom: true, treeScale: 0.44, paths: true });

      // Mairie civique blanche au nord (secteur 4-5)
      const pHall = secPt(4.5, 0.44);
      b.box(0.40, 0.18, 0.21, PAL.wallWhite, { x: pHall.x, y: Y_BUILD, z: pHall.z, ry: pHall.ryIn });
      b.gable(0.42, 0.09, 0.23, PAL.roofTerracotta, { x: pHall.x, y: Y_BUILD + 0.18, z: pHall.z, ry: pHall.ryIn });
      b.windows(0.40, 0.18, 0.21, 4, 2, { x: pHall.x, y: Y_BUILD, z: pHall.z, ry: pHall.ryIn }, PAL.windowWarm, 'winWarm');
      b.box(0.09, 0.16, 0.09, PAL.wallWhite, { x: pHall.x, y: Y_BUILD + 0.18, z: pHall.z, ry: pHall.ryIn });
      b.cone(0.072, 0.11, 4, PAL.roofBlue, { x: pHall.x, y: Y_BUILD + 0.34, z: pHall.z, ry: pHall.ryIn + Math.PI / 4 });
      flagPole(b, pHall.x + 0.14, pHall.z + 0.1, 0.24, PAL.roofBlue, PAL.roofRed, Y_BUILD);

      // Couronne de bâtiments civiques & modernes dans les 4 autres secteurs
      for (const i of [0, 1, 2, 3]) {
        const p1 = secPt(i, 0.50, -0.14);
        const p2 = secPt(i, 0.50, 0.14);
        b.modernHouse(p1.x, p1.z, 0.18, 0.12 + rng.range(0, 0.04), 0.15, RES_VILLA_ACCENTS[i % RES_VILLA_ACCENTS.length], {
          y: Y_BUILD, ry: p1.ryIn, solar: i % 2 === 0, greenRoof: i % 2 === 1,
        });
        shopBlock(b, p2.x, p2.z, 0.18, 0.14 + rng.range(0, 0.05), 0.15, p2.ryIn, AWNING_COLS[i % AWNING_COLS.length], { solar: i === 2 });
        const pt = secPt(i, 0.33, 0);
        lamp(b, pt.x, pt.z, 0.12);
      }
      // Petites maisons civiques sur les côtés de la mairie
      for (const [sec, t] of [[4, 0.28], [5, -0.28]]) {
        const p = secPt(sec, 0.50, t);
        shopBlock(b, p.x, p.z, 0.15, 0.14, 0.14, p.ryIn, sec === 4 ? PAL.roofBlue : PAL.roofRed);
      }
    }, seed, opts);
  }

  function buildCentreN2(seed, opts) {
    return wrap('centre_n2', PAL.concrete, (b, rng) => {
      b.hexRim(RIM.centre.rim, RIM.centre.inner);
      centralPark(b, 0.22, { hex: true, grassCol: RIM.centre.park, fountainScale: 0.65, trees: 6, blossom: true, treeScale: 0.42, paths: true, neonMat: 'neonCyan' });

      // Anneau dense de 12 immeubles civiques, bureaux & hôtels modernes
      for (let i = 0; i < 6; i++) {
        const pL = secPt(i, 0.51, -0.145);
        const pR = secPt(i, 0.51, 0.145);
        const hL = i === 4 ? 0.36 : 0.22 + rng.range(0, 0.10);
        const hR = i === 5 ? 0.40 : 0.20 + rng.range(0, 0.10);
        b.modernMidrise(pL.x, pL.z, 0.21, hL, 0.17, i % 2 === 0 ? 0x5b8fc9 : PAL.roofTerracotta, {
          y: Y_BUILD, ry: pL.ryIn, greenRoof: i % 2 === 0, solar: i % 2 === 1,
        });
        b.modernMidrise(pR.x, pR.z, 0.21, hR, 0.17, i % 2 === 0 ? 0xe0b04f : 0x6ea378, {
          y: Y_BUILD, ry: pR.ryIn, greenRoof: i % 2 === 1, solar: i % 2 === 0,
        });
        // Petits auvents commerciaux face à la place
        const pLam = secPt(i, 0.34, 0.12);
        lamp(b, pLam.x, pLam.z, 0.13, 'neonCyan', PAL.neonCyan);
      }

      // Tour d'horloge / Hôtel de ville en retrait au nord-est
      const pCivic = secPt(4.5, 0.38);
      steppedTower(b, pCivic.x, pCivic.z, [
        { w: 0.24, d: 0.18, h: 0.24, col: PAL.wallWhite, cols: 3, rows: 3 },
        { w: 0.16, d: 0.14, h: 0.22, col: PAL.wallCool, cols: 2, rows: 3, greenTop: true, flag: true },
      ], { y: Y_BUILD, ry: pCivic.ryIn, coolWin: true });

      // Petites voitures garées sur la chaussée sud
      for (const [sec, t] of [[1, 0], [2, 0]]) {
        const p = secPt(sec, 0.32, t);
        car(b, p.x, p.z, p.ryIn + Math.PI / 2, rng.pick(CAR_COLS));
      }
    }, seed, opts);
  }

  function buildCentreN3(seed, opts) {
    return wrap('centre_n3', PAL.wallCool, (b, rng) => {
      b.hexRim(RIM.centre.rim, RIM.centre.inner);
      // Cour centrale verte bordée de blanc avec fontaine (fidèle à centre_n2.webp !)
      centralPark(b, 0.23, { hex: true, grassCol: RIM.centre.park, fountainScale: 0.6, trees: 6, blossom: true, treeScale: 0.38, neonMat: 'neonCyan' });

      // Couronne périmétrique très dense d'immeubles blancs/bleus (R+3..R+5)
      for (let i = 0; i < 6; i++) {
        for (const t of [-0.21, 0, 0.21]) {
          const isMid = t === 0;
          const p = secPt(i, isMid ? 0.56 : 0.52, t);
          const h = 0.22 + rng.range(0.02, 0.14) + (isMid ? 0.06 : 0);
          b.modernMidrise(p.x, p.z, 0.175, h, 0.15, i % 2 === 0 ? 0x5b8fc9 : 0x7b8fb0, {
            y: Y_BUILD, ry: p.ryIn, greenRoof: rng() > 0.35, solar: rng() > 0.65,
          });
        }
      }

      // 3 grands gratte-ciels blancs étagés emblématiques (autour de la place !)
      const heroSpecs = [
        { sec: 4, r: 0.36, t: -0.04, h1: 0.42, h2: 0.30, h3: 0.16 },
        { sec: 5, r: 0.36, t: 0.04,  h1: 0.52, h2: 0.38, h3: 0.20 },
        { sec: 1.5, r: 0.34, t: 0.0, h1: 0.38, h2: 0.28, h3: 0.12 },
      ];
      heroSpecs.forEach((hs, idx) => {
        const p = secPt(hs.sec, hs.r, hs.t);
        const topY = steppedTower(b, p.x, p.z, [
          { w: 0.21, d: 0.19, h: hs.h1, col: PAL.wallWhite, winCol: PAL.windowCool, winMat: 'glass', cols: 3, rows: 5, neonMat: 'neonCyan', neonCol: PAL.neonCyan },
          { w: 0.15, d: 0.14, h: hs.h2, col: idx === 1 ? 0xdce8f8 : PAL.wallWhite, winCol: PAL.windowCool, winMat: 'glass', cols: 2, rows: 4 },
          { w: 0.10, d: 0.10, h: hs.h3, col: PAL.wallCool, winCol: PAL.windowCool, winMat: 'glass', cols: 2, rows: 2, flag: true },
        ], { y: Y_BUILD, ry: p.ryIn, coolWin: true });
        b.cyl(0.004, 0.008, 0.09, 5, PAL.wallWhite, { x: p.x, y: topY, z: p.z }, 'metal');
      });
    }, seed, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  2. QUARTIER RÉSIDENTIEL (n1, n2, n3 + 6 variantes) — bordure verte
  // ═══════════════════════════════════════════════════════════════════════════
  function drawResN1Base(b, rng, opts = {}) {
    const skip = makeSkipSet(opts.reserveSector);
    b.hexRim(RIM.residentiel.rim, RIM.residentiel.grass);
    centralPark(b, 0.19, { grassCol: RIM.residentiel.park, fountainScale: 0.56, trees: 6, blossom: true, treeScale: 0.42, paths: true });

    // Anneau dense de villas & maisons modernes à toit plat (12 bâtiments !)
    for (let i = 0; i < 6; i++) {
      if (skip.has(i)) continue;
      for (let k = 0; k < 2; k++) {
        const t = k === 0 ? -0.145 : 0.145;
        const p = secPt(i, 0.50, t);
        const acc = RES_VILLA_ACCENTS[(i * 2 + k + rng.int(0, 3)) % RES_VILLA_ACCENTS.length];
        b.modernHouse(p.x, p.z, 0.185, 0.12 + rng.range(0, 0.045), 0.155, acc, {
          y: Y_BUILD,
          ry: p.ryIn,
          singleStory: (i + k) % 4 === 3,
          solar: (i + k) % 2 === 0,
          greenRoof: (i + k) % 2 === 1,
          pergola: k === 0 && i % 2 === 0,
          pool: k === 1 && i % 2 === 0,
        });
      }
      // Haie & petit arbre en bordure de jardin
      const pT = secPt(i, 0.34, 0.24);
      b.tree(pT.x, pT.z, 0.38, i % 2 === 0 ? PAL.grassPark : PAL.foliageOlive, { y: Y_BUILD });
      const pH = secPt(i, 0.67, 0);
      hedge(b, pH.x, pH.z, 0.18, 0.032, pH.ryIn, PAL.grassPark, 0.03, Y_BUILD);
    }
  }

  function drawResN2Base(b, rng, opts = {}) {
    const skip = makeSkipSet(opts.reserveSector);
    b.hexRim(RIM.residentiel.rim, RIM.residentiel.inner);
    // Cour centrale verte avec fontaine, arbres & 2 petites maisons modernes (residentiel_n2.webp !)
    centralPark(b, 0.20, { grassCol: RIM.residentiel.park, fountainScale: 0.48, trees: 6, blossom: true, treeScale: 0.38, paths: true });

    // Anneau TRÈS DENSE d'immeubles modernes R+2 → R+5 à bandeaux horizontaux, toits verts & solaires
    for (let i = 0; i < 6; i++) {
      if (skip.has(i)) continue;
      // Rangée extérieure (3 immeubles serrés le long du bord plat)
      const slotsOuter = [
        { t: -0.21, w: 0.18, d: 0.155, r: 0.56, h: rng.range(0.20, 0.32) },
        { t:  0.00, w: 0.17, d: 0.155, r: 0.56, h: rng.range(0.24, 0.38) },
        { t:  0.21, w: 0.18, d: 0.155, r: 0.56, h: rng.range(0.18, 0.30) },
      ];
      slotsOuter.forEach((sl, k) => {
        const p = secPt(i, sl.r, sl.t);
        const acc = RES_ACCENTS[(i * 3 + k + rng.int(0, 4)) % RES_ACCENTS.length];
        b.modernMidrise(p.x, p.z, sl.w, sl.h, sl.d, acc, {
          y: Y_BUILD,
          ry: p.ryIn,
          greenRoof: (i + k) % 3 !== 0,
          solar: (i + k) % 3 === 0,
          lit: (i + k) % 2 === 0,
        });
      });
      // Rangée intérieure (maison moderne ou petit R+2 bordant le parc)
      const pIn = secPt(i, 0.34, i % 2 === 0 ? -0.05 : 0.05);
      if (i % 3 === 0) {
        b.modernHouse(pIn.x, pIn.z, 0.15, 0.12, 0.125, RES_VILLA_ACCENTS[i % RES_VILLA_ACCENTS.length], {
          y: Y_BUILD, ry: pIn.ryIn, solar: true,
        });
      } else {
        b.modernMidrise(pIn.x, pIn.z, 0.16, rng.range(0.16, 0.28), 0.13, RES_ACCENTS[(i + 2) % RES_ACCENTS.length], {
          y: Y_BUILD, ry: pIn.ryIn, greenRoof: i % 2 === 0, solar: i % 2 === 1,
        });
      }
      // Petit arbre entre la cour et les immeubles
      const pTree = secPt(i, 0.30, i % 2 === 0 ? 0.13 : -0.13);
      b.tree(pTree.x, pTree.z, 0.34, PAL.grassPark, { y: Y_BUILD });
      // Petite voiture garée sur la voie
      if (i % 2 === 0) {
        const pCar = secPt(i, 0.44, 0.24);
        car(b, pCar.x, pCar.z, pCar.ryIn, rng.pick(CAR_COLS));
      }
    }
  }

  function drawResN3Base(b, rng, opts = {}) {
    const skip = makeSkipSet(opts.reserveSector);
    b.hexRim(RIM.residentiel.rim, 0xc3c8d0);
    centralPark(b, 0.21, { grassCol: RIM.residentiel.park, fountainScale: 0.54, trees: 6, blossom: true, treeScale: 0.4, neonMat: 'neonCyan', paths: true });

    // Double couronne dense de tours résidentielles modernes R+4 → R+7 avec terrasses végétalisées & solaires
    for (let i = 0; i < 6; i++) {
      if (skip.has(i)) continue;
      for (const [t, r, h] of [
        [-0.21, 0.55, rng.range(0.28, 0.44)],
        [ 0.00, 0.56, rng.range(0.36, 0.56)],
        [ 0.21, 0.55, rng.range(0.28, 0.46)],
      ]) {
        const p = secPt(i, r, t);
        const acc = RES_ACCENTS[(i * 2 + Math.round(t * 10 + 4)) % RES_ACCENTS.length];
        b.modernMidrise(p.x, p.z, 0.175, h, 0.15, acc, {
          y: Y_BUILD,
          ry: p.ryIn,
          greenRoof: rng() > 0.35,
          solar: rng() > 0.65,
          lit: true,
        });
      }
      // Immeuble en retrait / tour étagée côté parc
      const pIn = secPt(i, 0.34, 0);
      if (i % 2 === 0) {
        steppedTower(b, pIn.x, pIn.z, [
          { w: 0.16, d: 0.13, h: 0.24, col: PAL.wallWhite, terrace: true, trees: 1 },
          { w: 0.11, d: 0.10, h: 0.22, col: PAL.wallCool, solar: true, neonMat: 'neonCyan', neonCol: PAL.neonCyan },
        ], { y: Y_BUILD, ry: pIn.ryIn, coolWin: true });
      } else {
        b.modernMidrise(pIn.x, pIn.z, 0.16, rng.range(0.24, 0.38), 0.13, RES_ACCENTS[(i + 3) % RES_ACCENTS.length], {
          y: Y_BUILD, ry: pIn.ryIn, greenRoof: true,
        });
      }
      const pCar = secPt(i, 0.44, 0.22);
      car(b, pCar.x, pCar.z, pCar.ryIn, rng.pick(CAR_COLS));
    }
  }

  function buildResN1(seed, opts) {
    return wrap('residentiel_n1', PAL.grass, (b, rng) => {
      drawResN1Base(b, rng, opts);
    }, seed, opts);
  }

  function buildResN2(seed, opts) {
    return wrap('residentiel_n2', PAL.concrete, (b, rng) => {
      drawResN2Base(b, rng, opts);
    }, seed, opts);
  }

  function buildResN3(seed, opts) {
    return wrap('residentiel_n3', PAL.wallCool, (b, rng) => {
      drawResN3Base(b, rng, opts);
    }, seed, opts);
  }

  function buildResEcoquartier(seed, opts) {
    return wrap('residentiel_ecoquartier', PAL.grassBright, (b, rng) => {
      // Garde tout le quartier résidentiel N2 et réserve les secteurs 1 & 2 pour le cœur écologique
      drawResN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Pelouse écologique dans la zone réservée
      for (const sec of [1, 2]) {
        const pLawn = secPt(sec, 0.47);
        b.box(0.46, 0.008, 0.42, PAL.grassBright, { x: pLawn.x, y: Y_FLOOR - 0.001, z: pLawn.z, ry: pLawn.ryIn });
      }
      // Serre communautaire vitrée (secteur 1)
      const pGh = secPt(1, 0.49, 0.04);
      greenhouse(b, pGh.x, pGh.z, 0.26, 0.10, 0.16, pGh.ryIn, Y_FLOOR);
      // Bassin écologique & petits immeubles bois/sauge à toits végétalisés (secteur 2)
      const pPond = secPt(2, 0.43, -0.05);
      b.cyl(0.11, 0.12, 0.014, 12, PAL.waterPool, { x: pPond.x, z: pPond.z, y: Y_FLOOR - 0.001 }, 'water');
      const pEco = secPt(2, 0.56, 0.08);
      b.modernMidrise(pEco.x, pEco.z, 0.18, 0.24, 0.15, 0x569c65, {
        y: Y_BUILD, ry: pEco.ryIn, greenRoof: true,
      });
      // Arbres & ombrières solaires
      const pSol = secPt(1, 0.34, -0.10);
      b.cyl(0.008, 0.01, 0.068, 6, PAL.indSteel, { x: pSol.x, z: pSol.z, y: Y_FLOOR }, 'metal');
      solarPanel(b, pSol.x, Y_FLOOR + 0.072, pSol.z, 0.12, 0.08, pSol.ryIn, 0.25);
      for (const [sec, r, t] of [[1, 0.61, -0.14], [1, 0.37, 0.16], [2, 0.37, 0.16], [2, 0.62, -0.14]]) {
        const pt = secPt(sec, r, t);
        b.tree(pt.x, pt.z, 0.46, PAL.ecoGreen, { y: Y_FLOOR });
      }
    }, seed, opts);
  }

  function buildResSocial(seed, opts) {
    return wrap('residentiel_social', PAL.concrete, (b, rng) => {
      drawResN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Barre moderne blanche à balcons bleus et jaunes (secteur 1)
      const pBar = secPt(1, 0.54, 0);
      b.modernMidrise(pBar.x, pBar.z, 0.42, 0.30, 0.16, PAL.roofBlue, {
        y: Y_BUILD, ry: pBar.ryIn, solar: true,
      });
      const cs = Math.cos(pBar.ryIn), sn = Math.sin(pBar.ryIn);
      for (let f = 1; f <= 2; f++) {
        const wx = pBar.x + 0.095 * sn;
        const wz = pBar.z + 0.095 * cs;
        b.box(0.36, 0.022, 0.032, f % 2 === 0 ? PAL.indYellow : PAL.roofBlue, {
          x: wx, y: Y_BUILD + f * 0.095, z: wz, ry: pBar.ryIn,
        });
      }
      // Terrain de sport multisports coloré (secteur 2)
      const pCourt = secPt(2, 0.48, 0);
      b.box(0.36, 0.01, 0.25, PAL.ecoGreen, { x: pCourt.x, y: Y_FLOOR - 0.001, z: pCourt.z, ry: pCourt.ryIn });
      b.box(0.32, 0.012, 0.21, PAL.roofTerracotta, { x: pCourt.x, y: Y_FLOOR, z: pCourt.z, ry: pCourt.ryIn });
      b.box(0.006, 0.014, 0.21, PAL.wallWhite, { x: pCourt.x, y: Y_FLOOR + 0.001, z: pCourt.z, ry: pCourt.ryIn });
      b.torus(0.038, 0.004, 5, 14, PAL.wallWhite, { x: pCourt.x, y: Y_FLOOR + 0.015, z: pCourt.z, rx: Math.PI / 2 });
      const pT = secPt(2, 0.34, 0.18);
      b.tree(pT.x, pT.z, 0.42, PAL.grassPark, { y: Y_FLOOR });
    }, seed, opts);
  }

  function buildResPavillons(seed, opts) {
    return wrap('residentiel_pavillons', PAL.grass, (b, rng) => {
      // Base résidentielle N1 (déjà full villas modernes) + 2 secteurs dédiés à de grands pavillons avec piscines & haies
      drawResN1Base(b, rng, { ...opts, reserveSector: [1, 2] });
      for (const [sec, acc] of [[1, PAL.roofTerracotta], [2, 0x5b8fc9]]) {
        const pH = secPt(sec, 0.54, -0.02);
        b.modernHouse(pH.x, pH.z, 0.26, 0.14, 0.20, acc, {
          y: Y_BUILD, ry: pH.ryIn, solar: true, pergola: true, pool: true,
        });
        const pCar = secPt(sec, 0.49, 0.19);
        car(b, pCar.x, pCar.z, pCar.ryIn, rng.pick(CAR_COLS));
        const pHedge = secPt(sec, 0.68, 0);
        hedge(b, pHedge.x, pHedge.z, 0.36, 0.036, pHedge.ryIn, PAL.ecoGreen, 0.035, Y_BUILD);
        const pP = secPt(sec, 0.35, 0.18);
        b.palm(pP.x, pP.z, 0.56, { y: Y_BUILD });
      }
    }, seed, opts);
  }

  function buildResLuxe(seed, opts) {
    return wrap('residentiel_luxe', PAL.grassBright, (b, rng) => {
      drawResN3Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Terrasses de pierre blanche pour le domaine de luxe
      for (const sec of [1, 2]) {
        const pPad = secPt(sec, 0.47);
        b.box(0.46, 0.01, 0.42, PAL.wallWhite, { x: pPad.x, y: Y_FLOOR - 0.001, z: pPad.z, ry: pPad.ryIn });
      }
      // Grande villa d'architecte blanche + grande piscine turquoise à débordement
      const pV = secPt(1.5, 0.52);
      b.modernHouse(pV.x, pV.z, 0.36, 0.20, 0.22, 0xc9a96e, {
        y: Y_FLOOR, ry: pV.ryIn, solar: false, greenRoof: true, pergola: true,
      });
      const pPool = secPt(1.5, 0.33);
      pool(b, pPool.x, pPool.z, 0.28, 0.14, pPool.ryIn, Y_FLOOR);
      // Deuxième villa moderne + palmiers
      const pV2 = secPt(2, 0.54, 0.1);
      b.modernHouse(pV2.x, pV2.z, 0.2, 0.16, 0.18, PAL.wood, {
        y: Y_FLOOR, ry: pV2.ryIn, greenRoof: true,
      });
      for (const [sec, r, t] of [[1, 0.42, -0.16], [1, 0.34, 0.15], [2, 0.36, -0.15], [2, 0.52, -0.16]]) {
        const p = secPt(sec, r, t);
        b.palm(p.x, p.z, 0.62, { y: Y_FLOOR });
      }
      lamp(b, pPool.x - 0.14, pPool.z + 0.04, 0.13, 'neonGold', PAL.neonGold, Y_FLOOR);
      lamp(b, pPool.x + 0.14, pPool.z - 0.04, 0.13, 'neonGold', PAL.neonGold, Y_FLOOR);
    }, seed, opts);
  }

  function buildResEcole(seed, opts) {
    return wrap('residentiel_ecole', PAL.wallCream, (b, rng) => {
      drawResN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Cour de récréation & petit terrain de sport
      const pYard = secPt(1.5, 0.40);
      b.box(0.42, 0.008, 0.32, PAL.wallCream, { x: pYard.x, y: Y_FLOOR - 0.001, z: pYard.z, ry: pYard.ryIn });
      b.box(0.24, 0.01, 0.16, PAL.roofTerracotta, { x: pYard.x, y: Y_FLOOR, z: pYard.z, ry: pYard.ryIn });
      b.box(0.005, 0.012, 0.16, PAL.wallWhite, { x: pYard.x, y: Y_FLOOR + 0.001, z: pYard.z, ry: pYard.ryIn });

      // Campus scolaire moderne en U sur les secteurs 1 & 2
      const pMain = secPt(1.5, 0.56);
      b.modernMidrise(pMain.x, pMain.z, 0.38, 0.18, 0.16, PAL.roofBlue, {
        y: Y_BUILD, ry: pMain.ryIn, solar: true,
      });
      const pWing1 = secPt(1, 0.48, 0.11);
      b.modernMidrise(pWing1.x, pWing1.z, 0.16, 0.16, 0.16, PAL.roofRed, {
        y: Y_BUILD, ry: pWing1.ryIn, greenRoof: true,
      });
      const pWing2 = secPt(2, 0.48, -0.11);
      b.modernMidrise(pWing2.x, pWing2.z, 0.16, 0.16, 0.16, PAL.indYellow, {
        y: Y_BUILD, ry: pWing2.ryIn, greenRoof: true,
      });
      flagPole(b, pYard.x - 0.14, pYard.z, 0.24, PAL.roofBlue, PAL.roofRed, Y_FLOOR);
      const pT = secPt(1, 0.34, -0.14);
      blossomTree(b, pT.x, pT.z, 0.42, PAL.blossomPink, Y_FLOOR);
    }, seed, opts);
  }

  function buildResDigue(seed, opts) {
    return wrap('residentiel_digue', PAL.sand, (b, rng) => {
      drawResN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      coastalEdge(b, [1, 2]);
      for (const [sec, r, t] of [[1, 0.44, -0.1], [1, 0.44, 0.12], [2, 0.44, -0.12], [2, 0.44, 0.1]]) {
        const p = secPt(sec, r, t);
        b.palm(p.x, p.z, 0.56, { y: Y_FLOOR + 0.01 });
      }
      for (const sec of [1, 2]) {
        const pL = secPt(sec, 0.52);
        lamp(b, pL.x, pL.z, 0.14, 'neonGold', PAL.neonGold, Y_FLOOR + 0.015);
      }
    }, seed, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  3. ZONE COMMERCIALE (n1, n2, n3 + 5 variantes) — bordure ocre dorée
  // ═══════════════════════════════════════════════════════════════════════════
  function buildComN1(seed, opts) {
    return wrap('commerce_n1', PAL.concrete, (b, rng) => {
      b.hexRim(RIM.commerce.rim, RIM.commerce.inner);
      centralPark(b, 0.19, { grassCol: RIM.commerce.park, fountainScale: 0.56, trees: 6, treeScale: 0.38, paths: true });

      // Couronne de petites boutiques colorées avec auvents rayés
      for (let i = 0; i < 6; i++) {
        for (let k = 0; k < 2; k++) {
          const p = secPt(i, 0.51, k === 0 ? -0.14 : 0.14);
          shopBlock(b, p.x, p.z, 0.19, 0.14 + rng.range(0, 0.06), 0.15, p.ryIn, AWNING_COLS[(i * 2 + k) % AWNING_COLS.length], {
            solar: (i + k) % 3 === 0,
          });
        }
        // Parasol de café face au parc sur 3 secteurs
        if (i % 2 === 0) {
          const pu = secPt(i, 0.33, 0);
          b.cyl(0.022, 0.022, 0.01, 6, PAL.wallWhite, { x: pu.x, z: pu.z, y: Y_FLOOR + 0.028 });
          b.cyl(0.005, 0.006, 0.08, 5, PAL.bark, { x: pu.x, z: pu.z, y: Y_FLOOR });
          b.cone(0.06, 0.028, 7, AWNING_COLS[i % AWNING_COLS.length], { x: pu.x, y: Y_FLOOR + 0.08, z: pu.z });
        } else {
          const pL = secPt(i, 0.33, 0);
          lamp(b, pL.x, pL.z, 0.12);
        }
      }
    }, seed, opts);
  }

  function drawComN2Base(b, rng, opts = {}) {
    const skip = makeSkipSet(opts.reserveSector);
    b.hexRim(RIM.commerce.rim, RIM.commerce.inner);
    // Cour centrale verte avec fontaine & arbres (fidèle à commerce_n2.webp !)
    centralPark(b, 0.19, { grassCol: RIM.commerce.park, fountainScale: 0.52, trees: 6, treeScale: 0.38, paths: true });

    // Anneau dense de boutiques, bureaux & petits immeubles commerciaux + 1 tour repère + parkings
    for (let i = 0; i < 6; i++) {
      if (skip.has(i)) continue;
      if (i === 2) {
        // Parking animé de voitures côté SW + boutiques en bordure
        const pLot = secPt(i, 0.45, -0.06);
        parkingBay(b, pLot.x, pLot.z, 0.28, 0.22, pLot.ryIn, [
          { lx: -0.09, lz: -0.045 }, { lx: -0.03, lz: -0.045 }, { lx: 0.03, lz: -0.045 }, { lx: 0.09, lz: -0.045 },
          { lx: -0.07, lz: 0.05, flip: true }, { lx: 0.01, lz: 0.05, flip: true },
        ], rng);
        const pSh = secPt(i, 0.56, 0.19);
        shopBlock(b, pSh.x, pSh.z, 0.17, 0.16, 0.14, pSh.ryIn, PAL.roofBlue, { sign: true });
        continue;
      }
      if (i === 5) {
        // Deuxième parking compact + petit bureau
        const pLot = secPt(i, 0.53, 0.05);
        parkingBay(b, pLot.x, pLot.z, 0.26, 0.18, pLot.ryIn, [
          { lx: -0.08, lz: -0.03 }, { lx: -0.02, lz: -0.03 }, { lx: 0.04, lz: -0.03 }, { lx: 0.09, lz: -0.03 },
        ], rng);
        const pSh = secPt(i, 0.36, -0.10);
        shopBlock(b, pSh.x, pSh.z, 0.16, 0.18, 0.14, pSh.ryIn, PAL.indOrange, { solar: true });
        continue;
      }

      // Boutiques + bureaux en double rangée dense
      for (const [t, r, w, h, d] of [
        [-0.20, 0.55, 0.17, rng.range(0.16, 0.28), 0.145],
        [ 0.00, 0.56, 0.16, rng.range(0.18, 0.32), 0.145],
        [ 0.20, 0.55, 0.17, rng.range(0.15, 0.26), 0.145],
      ]) {
        const p = secPt(i, r, t);
        shopBlock(b, p.x, p.z, w, h, d, p.ryIn, AWNING_COLS[(i * 3 + Math.round(t * 10 + 2)) % AWNING_COLS.length], {
          solar: rng() > 0.65,
          sign: rng() > 0.6,
          lit: rng() > 0.5,
        });
      }
      // Petite boutique face à la fontaine
      const pIn = secPt(i, 0.34, i % 2 === 0 ? -0.04 : 0.04);
      shopBlock(b, pIn.x, pIn.z, 0.15, rng.range(0.14, 0.22), 0.125, pIn.ryIn, AWNING_COLS[(i + 1) % AWNING_COLS.length]);
    }

    // Tour repère blanche & verre côté ouest/nord-ouest (signature de commerce_n2.webp !)
    if (!skip.has(3)) {
      const pTow = secPt(3, 0.50, -0.05);
      steppedTower(b, pTow.x, pTow.z, [
        { w: 0.18, d: 0.17, h: 0.44, col: PAL.wallWhite, winCol: PAL.windowCool, winMat: 'glass', cols: 3, rows: 5 },
        { w: 0.13, d: 0.12, h: 0.22, col: PAL.wallCool, winCol: PAL.windowCool, winMat: 'glass', cols: 2, rows: 3, flag: true },
      ], { y: Y_BUILD, ry: pTow.ryIn, coolWin: true });
    }
  }

  function drawComN3Base(b, rng, opts = {}) {
    const skip = makeSkipSet(opts.reserveSector);
    b.hexRim(RIM.commerce.rim, 0xbec3cc);
    centralPark(b, 0.20, { hex: true, grassCol: RIM.commerce.park, fountainScale: 0.56, trees: 6, blossom: true, treeScale: 0.38, neonMat: 'neonCyan', paths: true });

    for (let i = 0; i < 6; i++) {
      if (skip.has(i)) continue;
      // Couronne dense de boutiques / bureaux modernes + tours de verre
      for (const [t, r, h] of [
        [-0.20, 0.55, rng.range(0.22, 0.36)],
        [ 0.00, 0.56, rng.range(0.28, 0.46)],
        [ 0.20, 0.55, rng.range(0.22, 0.36)],
      ]) {
        const p = secPt(i, r, t);
        if (Math.abs(t) < 0.05 && i % 2 === 0) {
          steppedTower(b, p.x, p.z, [
            { w: 0.17, d: 0.15, h: h * 0.72, col: PAL.wallWhite, winMat: 'glass', neonMat: 'neonCyan', neonCol: PAL.neonCyan, cols: 3, rows: 4 },
            { w: 0.12, d: 0.11, h: h * 0.58, col: 0xd0e8ff, winMat: 'glass', cols: 2, rows: 3, greenTop: true },
          ], { y: Y_BUILD, ry: p.ryIn, coolWin: true });
        } else {
          shopBlock(b, p.x, p.z, 0.165, h, 0.14, p.ryIn, AWNING_COLS[(i + Math.round(t * 10 + 2)) % AWNING_COLS.length], { lit: true, sign: true });
        }
      }
      // Parking compact ou petite boutique côté parc
      if (i === 1) {
        const pLot = secPt(i, 0.35, 0);
        parkingBay(b, pLot.x, pLot.z, 0.24, 0.15, pLot.ryIn, [
          { lx: -0.07, lz: -0.02 }, { lx: 0, lz: -0.02 }, { lx: 0.07, lz: -0.02 },
        ], rng);
      } else {
        const pIn = secPt(i, 0.34, 0);
        shopBlock(b, pIn.x, pIn.z, 0.15, rng.range(0.16, 0.26), 0.125, pIn.ryIn, AWNING_COLS[(i + 2) % AWNING_COLS.length], { lit: true });
      }
    }
  }

  function buildComN2(seed, opts) {
    return wrap('commerce_n2', PAL.concrete, (b, rng) => {
      drawComN2Base(b, rng, opts);
    }, seed, opts);
  }

  function buildComN3(seed, opts) {
    return wrap('commerce_n3', PAL.wallCool, (b, rng) => {
      drawComN3Base(b, rng, opts);
    }, seed, opts);
  }

  function buildComCentreCommercial(seed, opts) {
    return wrap('commerce_centre_commercial', PAL.concrete, (b, rng) => {
      drawComN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Grand centre commercial à coupole vitrée (secteur 1.5)
      const pMall = secPt(1.5, 0.54);
      b.box(0.46, 0.17, 0.24, PAL.wallWhite, { x: pMall.x, y: Y_BUILD, z: pMall.z, ry: pMall.ryIn });
      b.box(0.48, 0.022, 0.26, PAL.wallCream, { x: pMall.x, y: Y_BUILD + 0.17, z: pMall.z, ry: pMall.ryIn });
      b.ball(0.12, 0xcceeff, { x: pMall.x, y: Y_BUILD + 0.18, z: pMall.z, sy: 0.65, detail: 1 }, 'glass');
      b.torus(0.12, 0.008, 5, 16, PAL.wallWhite, { x: pMall.x, y: Y_BUILD + 0.185, z: pMall.z, rx: Math.PI / 2 });
      // Enseignes colorées sur la façade
      const cs = Math.cos(pMall.ryIn), sn = Math.sin(pMall.ryIn);
      for (const [lx, col, mk] of [[-0.14, PAL.neonOrange, 'neonOrange'], [0, PAL.neonCyan, 'neonCyan'], [0.14, PAL.neonViolet, 'neonViolet']]) {
        b.box(0.11, 0.036, 0.014, col, { x: pMall.x + lx * cs + 0.122 * sn, y: Y_BUILD + 0.115, z: pMall.z - lx * sn + 0.122 * cs, ry: pMall.ryIn }, mk);
      }
      // Grand parking devant la galerie
      const pLot = secPt(1.5, 0.34);
      parkingBay(b, pLot.x, pLot.z, 0.42, 0.18, pLot.ryIn, [
        { lx: -0.15, lz: -0.02 }, { lx: -0.07, lz: -0.02 }, { lx: 0.01, lz: -0.02 },
        { lx: 0.09, lz: -0.02 }, { lx: 0.16, lz: -0.02 },
      ], rng);
    }, seed, opts);
  }

  function buildComMarche(seed, opts) {
    return wrap('commerce_marche', PAL.wallCream, (b, rng) => {
      drawComN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Hall couvert à charpente métallique & toit terracotta (secteur 1)
      const pHall = secPt(1, 0.50);
      b.box(0.36, 0.014, 0.24, PAL.wallCream, { x: pHall.x, y: Y_FLOOR - 0.001, z: pHall.z, ry: pHall.ryIn });
      const cs = Math.cos(pHall.ryIn), sn = Math.sin(pHall.ryIn);
      for (const sx of [-0.14, 0, 0.14]) {
        for (const sz of [-0.095, 0.095]) {
          b.cyl(0.009, 0.011, 0.14, 6, PAL.indSteel, {
            x: pHall.x + sx * cs + sz * sn, z: pHall.z - sx * sn + sz * cs, y: Y_FLOOR,
          }, 'metal');
        }
      }
      b.box(0.39, 0.014, 0.26, PAL.wallWhite, { x: pHall.x, y: Y_FLOOR + 0.135, z: pHall.z, ry: pHall.ryIn });
      b.gable(0.38, 0.085, 0.25, PAL.roofTerracotta, { x: pHall.x, y: Y_FLOOR + 0.145, z: pHall.z, ry: pHall.ryIn });

      // Étals colorés solidement posés au sol (secteur 2)
      const pSec2 = secPt(2, 0.48);
      const cs2 = Math.cos(pSec2.ryIn), sn2 = Math.sin(pSec2.ryIn);
      for (let k = 0; k < 6; k++) {
        const lx = -0.14 + (k % 3) * 0.14;
        const lz = k < 3 ? -0.07 : 0.07;
        const sx = pSec2.x + lx * cs2 + lz * sn2;
        const sz = pSec2.z - lx * sn2 + lz * cs2;
        const col = STALL_COLS[k % STALL_COLS.length];
        b.box(0.095, 0.044, 0.058, PAL.wood, { x: sx, y: Y_FLOOR, z: sz, ry: pSec2.ryIn });
        b.box(0.08, 0.018, 0.046, k % 2 === 0 ? PAL.indYellow : PAL.ecoGreen, { x: sx, y: Y_FLOOR + 0.044, z: sz, ry: pSec2.ryIn });
        // Poteaux jusqu'au sol
        for (const px of [-0.044, 0.044]) {
          for (const pz of [-0.028, 0.028]) {
            b.box(0.008, pz < 0 ? 0.105 : 0.09, 0.008, PAL.woodDark, {
              x: sx + px * cs2 + pz * sn2, y: Y_FLOOR, z: sz - px * sn2 + pz * cs2, ry: pSec2.ryIn,
            });
          }
        }
        stripedAwning(b, sx, Y_FLOOR + 0.098, sz, 0.11, 0.086, pSec2.ryIn, col, PAL.wallWhite, 3);
      }
    }, seed, opts);
  }

  function buildComAffaires(seed, opts) {
    return wrap('commerce_affaires', PAL.wallCool, (b, rng) => {
      drawComN3Base(b, rng, { ...opts, reserveSector: [4, 5] });
      // Duo de gratte-ciels verre/blanc style métropole sur les secteurs 4 & 5
      const p1 = secPt(4, 0.46);
      const top1 = steppedTower(b, p1.x, p1.z, [
        { w: 0.25, d: 0.23, h: 0.46, col: 0xeaf4ff, winCol: PAL.windowCool, winMat: 'glass', neonCol: PAL.neonCyan, neonMat: 'neonCyan', cols: 4, rows: 5 },
        { w: 0.19, d: 0.18, h: 0.36, col: PAL.wallWhite, winCol: PAL.windowCool, winMat: 'glass', neonCol: PAL.neonCyan, neonMat: 'neonCyan', cols: 3, rows: 4 },
        { w: 0.13, d: 0.12, h: 0.24, col: 0xd0e8ff, winMat: 'glass', cols: 2, rows: 3 },
      ], { y: Y_BUILD, ry: p1.ryIn });
      b.cyl(0.005, 0.01, 0.2, 6, PAL.wallWhite, { x: p1.x, y: top1, z: p1.z }, 'metal');
      b.ball(0.015, PAL.neonCyan, { x: p1.x, y: top1 + 0.2, z: p1.z, detail: 0 }, 'neonCyan');

      const p2 = secPt(5, 0.46);
      steppedTower(b, p2.x, p2.z, [
        { w: 0.22, d: 0.21, h: 0.40, col: PAL.wallWhite, winCol: PAL.windowCool, winMat: 'glass', neonCol: PAL.neonViolet, neonMat: 'neonViolet', cols: 3, rows: 4 },
        { w: 0.16, d: 0.15, h: 0.32, col: 0xcce4ff, winMat: 'glass', cols: 2, rows: 3, flag: true },
      ], { y: Y_BUILD, ry: p2.ryIn });
    }, seed, opts);
  }

  function buildComLuxe(seed, opts) {
    return wrap('commerce_luxe', PAL.wallCream, (b, rng) => {
      drawComN3Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Arcade blanche monumentale à coupole dorée (secteur 1.5)
      const pL = secPt(1.5, 0.52);
      b.box(0.46, 0.20, 0.22, PAL.wallWhite, { x: pL.x, y: Y_BUILD, z: pL.z, ry: pL.ryIn });
      b.box(0.48, 0.024, 0.24, PAL.wallCream, { x: pL.x, y: Y_BUILD + 0.20, z: pL.z, ry: pL.ryIn });
      const cs = Math.cos(pL.ryIn), sn = Math.sin(pL.ryIn);
      for (let i = -3; i <= 3; i++) {
        b.cyl(0.011, 0.014, 0.19, 6, PAL.wallWhite, {
          x: pL.x + i * 0.062 * cs + 0.112 * sn, z: pL.z - i * 0.062 * sn + 0.112 * cs, y: Y_BUILD,
        });
      }
      b.box(0.38, 0.11, 0.014, PAL.windowWarm, { x: pL.x + 0.106 * sn, y: Y_BUILD + 0.02, z: pL.z + 0.106 * cs, ry: pL.ryIn }, 'winWarm');
      // Coupole dorée centrale + 2 coupoles latérales
      b.cyl(0.115, 0.125, 0.048, 12, PAL.wallWhite, { x: pL.x, y: Y_BUILD + 0.215, z: pL.z });
      b.ball(0.11, PAL.roofGold, { x: pL.x, y: Y_BUILD + 0.26, z: pL.z, sy: 0.78, detail: 1 }, 'metal');
      b.cone(0.022, 0.08, 6, PAL.neonGold, { x: pL.x, y: Y_BUILD + 0.34, z: pL.z }, 'neonGold');
      for (const lx of [-0.17, 0.17]) {
        b.ball(0.052, PAL.roofGold, { x: pL.x + lx * cs, y: Y_BUILD + 0.23, z: pL.z - lx * sn, sy: 0.72, detail: 0 }, 'metal');
      }
      for (const [sec, r, t] of [[1, 0.36, 0.12], [2, 0.36, -0.12], [1, 0.38, -0.14], [2, 0.38, 0.14]]) {
        const p = secPt(sec, r, t);
        b.palm(p.x, p.z, 0.56, { y: Y_FLOOR });
      }
    }, seed, opts);
  }

  function buildComDigue(seed, opts) {
    return wrap('commerce_digue', PAL.sand, (b, rng) => {
      drawComN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      coastalEdge(b, [1, 2]);
      // Parasols & palmiers de promenade marchande
      for (const [sec, t, col] of [[1, -0.12, PAL.roofBlue], [1, 0.12, PAL.indYellow], [2, -0.12, PAL.roofRed], [2, 0.12, PAL.ecoGreen]]) {
        const p = secPt(sec, 0.44, t);
        b.cyl(0.005, 0.007, 0.08, 5, PAL.bark, { x: p.x, z: p.z, y: Y_FLOOR + 0.015 });
        b.cone(0.058, 0.028, 7, col, { x: p.x, y: Y_FLOOR + 0.095, z: p.z });
      }
      for (const sec of [1, 2]) {
        const p = secPt(sec, 0.36, 0);
        b.palm(p.x, p.z, 0.56, { y: Y_FLOOR });
      }
    }, seed, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  4. ZONE INDUSTRIELLE (n1, n2, n3 + 4 variantes) — bordure orange
  // ═══════════════════════════════════════════════════════════════════════════
  function buildIndN1(seed, opts) {
    return wrap('industrie_n1', PAL.concrete, (b, rng) => {
      b.hexRim(RIM.industrie.rim, RIM.industrie.inner);
      centralPark(b, 0.15, { grassCol: RIM.industrie.park, fountain: false, trees: 4, treeScale: 0.36, paths: true, pathCol: PAL.concrete });

      for (let i = 0; i < 6; i++) {
        if (i === 0) {
          // Petit parking / chargement
          const p = secPt(i, 0.48);
          parkingBay(b, p.x, p.z, 0.28, 0.20, p.ryIn, [{ lx: -0.07, lz: -0.03 }, { lx: 0.07, lz: 0.03, flip: true }], rng);
        } else if (i === 3) {
          // Couple de silos & cheminée
          const p1 = secPt(i, 0.46, -0.08);
          const p2 = secPt(i, 0.52, 0.08);
          silo(b, p1.x, p1.z, 0.24, 0.058, PAL.wallWhite, PAL.indOrange);
          smokestack(b, p2.x, p2.z, 0.34, 0.025, PAL.indOrange, true);
        } else {
          const p = secPt(i, 0.50);
          sawtoothFactory(b, p.x, p.z, 0.24, 0.13 + rng.range(0, 0.04), 0.18, p.ryIn, PAL.wallWhite, IND_ROOFS[i % IND_ROOFS.length], PAL.indOrange, 2);
        }
      }
      // Caisses empilées près de la cour
      const pBox = secPt(1, 0.32, 0.08);
      b.box(0.055, 0.04, 0.055, PAL.wood, { x: pBox.x, y: Y_FLOOR, z: pBox.z });
      b.box(0.045, 0.036, 0.045, PAL.indOrange, { x: pBox.x + 0.048, y: Y_FLOOR, z: pBox.z + 0.015 });
    }, seed, opts);
  }

  function drawIndN2Base(b, rng, opts = {}) {
    const skip = makeSkipSet(opts.reserveSector);
    b.hexRim(RIM.industrie.rim, RIM.industrie.inner);
    // Cour centrale verte avec fontaine & petits arbres (fidèle à industrie_n2.webp !)
    centralPark(b, 0.17, { grassCol: RIM.industrie.park, fountainScale: 0.46, trees: 5, treeScale: 0.36, paths: true, pathCol: PAL.concrete });

    // Anneau très dense d'usines sawtooth, cheminées, silos, cuves bleues, camions & parkings
    for (let i = 0; i < 6; i++) {
      if (skip.has(i)) continue;
      if (i === 0) {
        // Entrepôt sawtooth sombre + cuves bleues & cheminée brique
        const pF = secPt(i, 0.54, -0.09);
        sawtoothFactory(b, pF.x, pF.z, 0.24, 0.15, 0.17, pF.ryIn, PAL.wallWhite, IND_ROOFS[2], PAL.indOrange, 3);
        const pT = secPt(i, 0.50, 0.16);
        tankPair(b, pT.x, pT.z, 0.045, 0.17, pT.ryIn, 0x3b72ba, 0x6ea3e0);
        const pSm = secPt(i, 0.35, -0.06);
        smokestack(b, pSm.x, pSm.z, 0.36, 0.022, PAL.indRed, true, Y_BUILD, 0x8f4e3c);
      } else if (i === 1) {
        // Hall + parking rempli de voitures + petite cheminée blanche
        const pF = secPt(i, 0.56, 0.08);
        sawtoothFactory(b, pF.x, pF.z, 0.22, 0.14, 0.16, pF.ryIn, PAL.wallWhite, IND_ROOFS[0], PAL.indYellow, 2);
        const pLot = secPt(i, 0.38, -0.09);
        parkingBay(b, pLot.x, pLot.z, 0.20, 0.14, pLot.ryIn, [
          { lx: -0.06, lz: -0.02 }, { lx: 0, lz: -0.02 }, { lx: 0.06, lz: -0.02 },
        ], rng);
        const pSm = secPt(i, 0.56, -0.14);
        smokestack(b, pSm.x, pSm.z, 0.42, 0.024, PAL.indOrange, true);
      } else if (i === 2) {
        // Grande usine à dents de scie + citerne horizontale + camion de livraison
        const pF = secPt(i, 0.54, -0.06);
        sawtoothFactory(b, pF.x, pF.z, 0.28, 0.16, 0.18, pF.ryIn, PAL.wallWhite, IND_ROOFS[1], PAL.indOrange, 4);
        const pHt = secPt(i, 0.36, 0.06);
        horizontalTank(b, pHt.x, pHt.z, 0.16, 0.036, pHt.ryIn, PAL.wallWhite);
        const pTr = secPt(i, 0.40, -0.14);
        truck(b, pTr.x, pTr.z, pTr.ryIn + Math.PI / 2, PAL.indOrange, PAL.wallWhite);
      } else if (i === 3) {
        // Double atelier sawtooth + batterie de 2 silos blancs
        const pF = secPt(i, 0.55, 0.08);
        sawtoothFactory(b, pF.x, pF.z, 0.24, 0.15, 0.16, pF.ryIn, PAL.wallWhite, IND_ROOFS[0], PAL.indRed, 3);
        const pS1 = secPt(i, 0.54, -0.16);
        const pS2 = secPt(i, 0.42, -0.16);
        silo(b, pS1.x, pS1.z, 0.24, 0.048, PAL.wallWhite, PAL.indSteel);
        silo(b, pS2.x, pS2.z, 0.19, 0.042, PAL.indSteel, PAL.wallWhite);
        const pTr = secPt(i, 0.34, 0.08);
        truck(b, pTr.x, pTr.z, pTr.ryIn, PAL.roofBlue, PAL.wallCool);
      } else if (i === 4) {
        // Grande cheminée blanche + atelier bleu-gris + cuves bleues
        const pF = secPt(i, 0.54, 0.06);
        sawtoothFactory(b, pF.x, pF.z, 0.26, 0.17, 0.17, pF.ryIn, PAL.wallWhite, IND_ROOFS[3], PAL.indOrange, 3);
        const pT = secPt(i, 0.54, -0.16);
        tankPair(b, pT.x, pT.z, 0.042, 0.15, pT.ryIn, 0x3b72ba, 0x7cb0ea);
        const pSm = secPt(i, 0.36, -0.08);
        smokestack(b, pSm.x, pSm.z, 0.46, 0.025, PAL.indOrange, true);
      } else {
        // Secteur 5 : entrepôt brique + cheminée rouge + silos
        const pF = secPt(i, 0.54, -0.05);
        sawtoothFactory(b, pF.x, pF.z, 0.28, 0.15, 0.17, pF.ryIn, 0xdfd8cf, IND_ROOFS[4], PAL.indYellow, 3);
        const pS = secPt(i, 0.36, 0.10);
        silo(b, pS.x, pS.z, 0.22, 0.046, PAL.wallWhite, PAL.indOrange);
        const pSm = secPt(i, 0.54, 0.16);
        smokestack(b, pSm.x, pSm.z, 0.34, 0.022, PAL.indRed, true, Y_BUILD, 0x8f4e3c);
      }
      // Petit marquage jaune de zone de chargement près de la cour
      const pMk = secPt(i, 0.26, 0);
      b.box(0.11, 0.006, 0.02, PAL.indYellow, { x: pMk.x, y: Y_FLOOR - 0.001, z: pMk.z, ry: pMk.ryIn });
    }
  }

  function buildIndN2(seed, opts) {
    return wrap('industrie_n2', PAL.concreteDark, (b, rng) => {
      drawIndN2Base(b, rng, opts);
    }, seed, opts);
  }

  function buildIndN3(seed, opts) {
    return wrap('industrie_n3', PAL.wallCool, (b, rng) => {
      b.hexRim(RIM.industrie.rim, 0xc3c8d2);
      centralPark(b, 0.18, { hex: true, grassCol: RIM.industrie.park, fountainScale: 0.48, trees: 6, treeScale: 0.36, neonMat: 'neonGreen', paths: true, pathCol: PAL.wallWhite });

      // Complexe haute-technologie blanc/verre + silos propres + éolienne + panneaux solaires
      for (let i = 0; i < 6; i++) {
        if (i === 1) {
          const pS1 = secPt(i, 0.52, -0.09);
          const pS2 = secPt(i, 0.52, 0.09);
          silo(b, pS1.x, pS1.z, 0.34, 0.068, PAL.wallWhite, PAL.indSteel);
          b.torus(0.072, 0.006, 5, 14, PAL.neonGreen, { x: pS1.x, y: Y_BUILD + 0.24, z: pS1.z, rx: Math.PI / 2 }, 'neonGreen');
          silo(b, pS2.x, pS2.z, 0.28, 0.056, PAL.wallWhite, PAL.indSteel);
          b.torus(0.060, 0.006, 5, 14, PAL.neonCyan, { x: pS2.x, y: Y_BUILD + 0.19, z: pS2.z, rx: Math.PI / 2 }, 'neonCyan');
          continue;
        }
        if (i === 4) {
          // Mini éolienne propre + parking véhicules électriques
          const pW = secPt(i, 0.52, -0.08);
          b.cyl(0.009, 0.016, 0.38, 6, PAL.wallWhite, { x: pW.x, z: pW.z, y: Y_BUILD });
          b.ball(0.018, PAL.neonGreen, { x: pW.x, y: Y_BUILD + 0.38, z: pW.z, detail: 0 }, 'neonGreen');
          b.box(0.016, 0.18, 0.007, PAL.wallWhite, { x: pW.x, y: Y_BUILD + 0.44, z: pW.z + 0.015, centerY: true });
          b.box(0.18, 0.016, 0.007, PAL.wallWhite, { x: pW.x, y: Y_BUILD + 0.38, z: pW.z + 0.015, centerY: true });
          const pLot = secPt(i, 0.42, 0.10);
          parkingBay(b, pLot.x, pLot.z, 0.19, 0.14, pLot.ryIn, [{ lx: -0.05, lz: 0 }, { lx: 0.05, lz: 0 }], rng);
          continue;
        }
        const p = secPt(i, 0.52);
        flatBuilding(b, p.x, p.z, 0.32, 0.18 + (i % 2) * 0.06, 0.19, {
          ry: p.ryIn,
          neonCol: i % 2 === 0 ? PAL.neonCyan : PAL.neonGreen,
          neonMat: i % 2 === 0 ? 'neonCyan' : 'neonGreen',
          winCol: PAL.windowCool,
          winMat: 'glass',
          cols: 4,
          rows: 2,
        });
        if (i % 2 === 0) {
          solarPanel(b, p.x, Y_BUILD + 0.20 + (i % 2) * 0.06, p.z, 0.16, 0.11, p.ryIn, 0.22);
        }
      }
      // Convoyeur aérien reliant les deux halls opposés au-dessus du côté ouest
      const pA = secPt(2, 0.44), pB = secPt(3, 0.44);
      b.rod(pA.x, Y_BUILD + 0.14, pA.z, pB.x, Y_BUILD + 0.14, pB.z, 0.024, 0.024, PAL.wallCool, {}, 'metal');
      b.rod(pA.x, Y_BUILD + 0.162, pA.z, pB.x, Y_BUILD + 0.162, pB.z, 0.006, 0.006, PAL.neonCyan, {}, 'neonCyan');
    }, seed, opts);
  }

  function buildIndElectronique(seed, opts) {
    return wrap('industrie_electronique', PAL.wallCool, (b, rng) => {
      drawIndN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Salles blanches ultra-propres à néons cyan (secteur 1)
      const pFab = secPt(1, 0.50);
      flatBuilding(b, pFab.x, pFab.z, 0.36, 0.18, 0.24, {
        ry: pFab.ryIn, neonCol: PAL.neonCyan, neonMat: 'neonCyan', winCol: PAL.windowCool, winMat: 'glass', cols: 4, rows: 2,
      });
      b.box(0.26, 0.08, 0.14, PAL.wallWhite, { x: pFab.x, y: Y_BUILD + 0.185, z: pFab.z, ry: pFab.ryIn });
      neonRing(b, pFab.x, Y_BUILD + 0.26, pFab.z, 0.26, 0.14, PAL.neonCyan, 'neonCyan', pFab.ryIn);
      // HVAC sur toit
      const cs = Math.cos(pFab.ryIn), sn = Math.sin(pFab.ryIn);
      for (const lx of [-0.075, 0, 0.075]) {
        b.box(0.048, 0.032, 0.068, PAL.indSteel, { x: pFab.x + lx * cs, y: Y_BUILD + 0.265, z: pFab.z - lx * sn, ry: pFab.ryIn }, 'metal');
      }
      // Antenne relais + parabole satellite + bloc serveur (secteur 2)
      const pAnt = secPt(2, 0.54, -0.10);
      b.cyl(0.008, 0.014, 0.34, 6, PAL.wallWhite, { x: pAnt.x, z: pAnt.z, y: Y_BUILD }, 'metal');
      b.ball(0.016, PAL.neonCyan, { x: pAnt.x, y: Y_BUILD + 0.34, z: pAnt.z, detail: 0 }, 'neonCyan');
      const pDish = secPt(2, 0.42, 0.06);
      b.cyl(0.014, 0.02, 0.08, 6, PAL.indSteel, { x: pDish.x, z: pDish.z, y: Y_BUILD }, 'metal');
      b.cone(0.072, 0.046, 10, PAL.wallWhite, { x: pDish.x, y: Y_BUILD + 0.095, z: pDish.z, rx: -0.58 }, 'metal');
      const pSrv = secPt(2, 0.54, 0.12);
      flatBuilding(b, pSrv.x, pSrv.z, 0.19, 0.14, 0.15, {
        ry: pSrv.ryIn, neonCol: PAL.neonCyan, neonMat: 'neonCyan', winCol: PAL.windowCool, winMat: 'glass', cols: 2, rows: 2,
      });
    }, seed, opts);
  }

  function buildIndRobotique(seed, opts) {
    return wrap('industrie_robotique', PAL.wallSlate, (b, rng) => {
      drawIndN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Hangar R&D blanc + grand dôme violet/cyan (secteur 1)
      const pH = secPt(1, 0.52);
      b.box(0.36, 0.15, 0.24, PAL.wallWhite, { x: pH.x, y: Y_BUILD, z: pH.z, ry: pH.ryIn });
      neonRing(b, pH.x, Y_BUILD + 0.15, pH.z, 0.36, 0.24, PAL.neonCyan, 'neonCyan', pH.ryIn);
      b.ball(0.115, PAL.wallWhite, { x: pH.x, y: Y_BUILD + 0.155, z: pH.z, sy: 0.85, detail: 1 });
      b.torus(0.112, 0.008, 5, 16, PAL.neonViolet, { x: pH.x, y: Y_BUILD + 0.16, z: pH.z, rx: Math.PI / 2 }, 'neonViolet');
      b.ball(0.025, PAL.neonCyan, { x: pH.x, y: Y_BUILD + 0.255, z: pH.z, detail: 0 }, 'neonCyan');
      // Bras robotique articulé sur socle d'essai (secteur 2)
      const pArm = secPt(2, 0.48, 0);
      b.box(0.34, 0.012, 0.26, PAL.concrete, { x: pArm.x, y: Y_FLOOR - 0.001, z: pArm.z, ry: pArm.ryIn });
      b.cyl(0.056, 0.068, 0.04, 8, PAL.indDark, { x: pArm.x, z: pArm.z, y: Y_FLOOR }, 'metal');
      b.rod(pArm.x, Y_FLOOR + 0.04, pArm.z, pArm.x + 0.06, Y_FLOOR + 0.15, pArm.z - 0.03, 0.018, 0.014, PAL.indOrange, {}, 'metal');
      b.rod(pArm.x + 0.06, Y_FLOOR + 0.15, pArm.z - 0.03, pArm.x + 0.14, Y_FLOOR + 0.11, pArm.z + 0.02, 0.012, 0.009, PAL.wallWhite, {}, 'metal');
      b.ball(0.016, PAL.neonViolet, { x: pArm.x + 0.06, y: Y_FLOOR + 0.15, z: pArm.z - 0.03, detail: 0 }, 'neonViolet');
      const pCtrl = secPt(2, 0.56, 0.13);
      flatBuilding(b, pCtrl.x, pCtrl.z, 0.14, 0.12, 0.12, { ry: pCtrl.ryIn, neonCol: PAL.neonCyan, neonMat: 'neonCyan', cols: 2, rows: 1 });
    }, seed, opts);
  }

  function buildIndChimie(seed, opts) {
    return wrap('industrie_chimie', PAL.concreteDark, (b, rng) => {
      // Garde la base complète industrie_n2 et libère 2 secteurs opposés pour sphères blanches & tours de craquage (industrie__chimie.webp !)
      drawIndN2Base(b, rng, { ...opts, reserveSector: [1, 5] });
      const pSph = secPt(5, 0.49);
      sphereTankCluster(b, pSph.x, pSph.z, pSph.ryIn, Y_BUILD);
      const pCrk = secPt(1, 0.49);
      chemicalCracker(b, pCrk.x, pCrk.z, pCrk.ryIn, Y_BUILD);
    }, seed, opts);
  }

  function buildIndDigue(seed, opts) {
    return wrap('industrie_digue', PAL.concrete, (b, rng) => {
      drawIndN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      coastalEdge(b, [1, 2]);
      for (const sec of [1, 2]) {
        const pY = secPt(sec, 0.44);
        b.box(0.32, 0.008, 0.025, PAL.indYellow, { x: pY.x, y: Y_FLOOR + 0.018, z: pY.z, ry: pY.ryIn });
        const pL = secPt(sec, 0.52, 0.18);
        lamp(b, pL.x, pL.z, 0.14, 'neonOrange', PAL.neonOrange, Y_FLOOR + 0.018);
      }
    }, seed, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  5. QUARTIER AGRICOLE (n1, n2, n3 + 5 variantes) — bordure paille / verte
  // ═══════════════════════════════════════════════════════════════════════════
  function buildAgriN1(seed, opts) {
    return wrap('agricole_n1', PAL.grass, (b) => {
      b.hexRim(RIM.agricole.rim, RIM.agricole.inner);
      centralPark(b, 0.15, { hex: true, grassCol: RIM.agricole.park, fountain: false, trees: 4, treeScale: 0.34, paths: true, pathCol: 0xbda478 });

      // 4 champs en sillons dorés & verts
      wedgeField(b, 0, 0xd9a841, 0xb8892c, 5);
      wedgeField(b, 1, 0xc7a23b, 0x9e7d26, 5);
      wedgeField(b, 2, 0xd9a841, 0xb8892c, 5);
      wedgeField(b, 3, 0x8bb247, 0x678f32, 4);

      // Grange rouge & blanche + silo (secteur 4)
      const pBarn = secPt(4, 0.48, -0.06);
      barn(b, pBarn.x, pBarn.z, 0.24, 0.14, 0.17, pBarn.ryIn, PAL.roofRed, PAL.wallWhite);
      const pS = secPt(4, 0.50, 0.14);
      silo(b, pS.x, pS.z, 0.24, 0.052, PAL.wallWhite, PAL.indSteel);

      // Petit tracteur & bottes de foin (secteur 5)
      const pTr = secPt(5, 0.44, -0.06);
      tractor(b, pTr.x, pTr.z, pTr.ryIn + 0.5, PAL.roofRed);
      for (const [lx, lz] of [[0.06, 0.02], [0.14, 0.06], [0.09, 0.11]]) {
        const pB = secPt(5, 0.50, lx);
        b.cyl(0.032, 0.032, 0.052, 8, PAL.roofGold, { x: pB.x, y: Y_FLOOR + 0.032, z: pB.z + lz * 0.4, rz: Math.PI / 2, ry: 0.4, centerY: true });
      }
      const pT = secPt(5, 0.34, 0.16);
      b.tree(pT.x, pT.z, 0.48, PAL.foliageOlive, { y: Y_FLOOR });
    }, seed, opts);
  }

  function drawAgriN2Base(b, rng, opts = {}) {
    const skip = makeSkipSet(opts.reserveSector);
    b.hexRim(RIM.agricole.rim, RIM.agricole.inner);
    // Petit parc hexagonal central avec fontaine & 6 arbres (fidèle à agricole_n2.webp !)
    centralPark(b, 0.16, { hex: true, grassCol: RIM.agricole.park, fountainScale: 0.44, trees: 6, treeScale: 0.32, paths: false });

    // 6 secteurs agricoles variés
    for (let i = 0; i < 6; i++) {
      if (skip.has(i)) continue;
      if (i === 0 || i === 3 || i === 4) {
        // Champs labourés dorés + petit tracteur sur le secteur 3
        wedgeField(b, i, 0xd4b04e, i === 4 ? 0x9b8030 : 0x7da142, 6);
        if (i === 3) {
          const pTr = secPt(i, 0.44, 0.05);
          tractor(b, pTr.x, pTr.z, pTr.ryIn, PAL.roofRed);
        } else if (i === 0) {
          const pTr = secPt(i, 0.48, -0.05);
          tractor(b, pTr.x, pTr.z, pTr.ryIn + Math.PI, 0x3b72ba);
        }
      } else if (i === 5) {
        // Pivot circulaire doré (NE)
        const pP = secPt(i, 0.47);
        pivotField(b, pP.x, pP.z, 0.21, 0.8, false);
      } else if (i === 2) {
        // Pivot circulaire lavande / violet (SW, fidèle à agricole_n2.webp !)
        const pP = secPt(i, 0.47);
        pivotField(b, pP.x, pP.z, 0.21, -0.7, true);
      } else if (i === 1) {
        // Cour de ferme en béton avec 2 hangars gris/blancs & 3 silos blancs (SE, agricole_n2.webp !)
        const pPad = secPt(i, 0.48);
        b.box(0.42, 0.008, 0.34, PAL.concrete, { x: pPad.x, y: Y_FLOOR - 0.001, z: pPad.z, ry: pPad.ryIn });
        const pB1 = secPt(i, 0.50, -0.10);
        const pB2 = secPt(i, 0.52, 0.08);
        barn(b, pB1.x, pB1.z, 0.16, 0.095, 0.12, pB1.ryIn, PAL.wallCool, 0x5c6d82);
        barn(b, pB2.x, pB2.z, 0.14, 0.085, 0.11, pB2.ryIn, PAL.wallWhite, 0x5c6d82);
        for (const [dr, dt, sh] of [[0.38, 0.14, 0.21], [0.35, 0.08, 0.18], [0.41, 0.02, 0.16]]) {
          const pS = secPt(i, dr, dt);
          silo(b, pS.x, pS.z, sh, 0.028, PAL.wallWhite, PAL.indSteel, 'solid', Y_FLOOR);
        }
      }
    }
  }

  function buildAgriN2(seed, opts) {
    return wrap('agricole_n2', PAL.grass, (b, rng) => {
      drawAgriN2Base(b, rng, opts);
    }, seed, opts);
  }

  function buildAgriN3(seed, opts) {
    return wrap('agricole_n3', PAL.grassBright, (b) => {
      b.hexRim(RIM.agricole.rim, 0xc3d6b0);
      centralPark(b, 0.19, { hex: true, grassCol: RIM.agricole.park, fountainScale: 0.5, trees: 6, treeScale: 0.36, neonMat: 'neonGreen', paths: true, pathCol: PAL.wallWhite });

      // 2 tours agricoles verticales blanches vitrées
      const pT1 = secPt(4, 0.48);
      steppedTower(b, pT1.x, pT1.z, [
        { w: 0.24, d: 0.21, h: 0.30, col: PAL.wallWhite, winCol: PAL.ecoGreen, winMat: 'glass', neonCol: PAL.neonGreen, neonMat: 'neonGreen', cols: 3, rows: 3 },
        { w: 0.17, d: 0.16, h: 0.26, col: 0xd0ffdc, winCol: PAL.ecoGreen, winMat: 'glass', neonCol: PAL.neonGreen, neonMat: 'neonGreen', cols: 2, rows: 3 },
      ], { y: Y_BUILD, ry: pT1.ryIn });
      const pT2 = secPt(5, 0.48);
      steppedTower(b, pT2.x, pT2.z, [
        { w: 0.22, d: 0.20, h: 0.24, col: PAL.wallWhite, winCol: PAL.ecoGreen, winMat: 'glass', neonCol: PAL.neonGreen, neonMat: 'neonGreen', cols: 3, rows: 2 },
        { w: 0.16, d: 0.15, h: 0.22, col: 0xd0ffdc, winCol: PAL.ecoGreen, winMat: 'glass', neonCol: PAL.neonCyan, neonMat: 'neonCyan', cols: 2, rows: 2 },
      ], { y: Y_BUILD, ry: pT2.ryIn });

      // 2 serres géodésiques vitrées (demi-sphères propres à base plate)
      for (const [sec, r] of [[1, 0.47], [2, 0.47]]) {
        const pD = secPt(sec, r);
        const rad = 0.15;
        b.cyl(rad * 0.94, rad * 0.97, 0.022, 12, PAL.grassBright, { x: pD.x, z: pD.z, y: Y_BUILD });
        const pts = [];
        for (let k = 0; k <= 5; k++) {
          const a = (k / 5) * (Math.PI * 0.5);
          pts.push([Math.max(0.001, Math.cos(a) * rad), Math.sin(a) * rad * 0.82]);
        }
        b.lathe(pts, 12, 0xd9f7ff, { x: pD.x, y: Y_BUILD + 0.012, z: pD.z }, 'glass');
        b.torus(rad + 0.002, 0.006, 5, 14, PAL.neonGreen, { x: pD.x, y: Y_BUILD + 0.022, z: pD.z, rx: Math.PI / 2 }, 'neonGreen');
      }

      // Cultures hydroponiques / vergers & panneaux solaires
      wedgeField(b, 0, 0x86c255, 0x4e9640, 5);
      const pSol = secPt(3, 0.48);
      for (const t of [-0.08, 0.08]) {
        const ps = secPt(3, 0.48, t);
        b.cyl(0.008, 0.01, 0.062, 6, PAL.indSteel, { x: ps.x, z: ps.z, y: Y_FLOOR }, 'metal');
        solarPanel(b, ps.x, Y_FLOOR + 0.066, ps.z, 0.11, 0.08, ps.ryIn, 0.30);
      }
      b.tree(pSol.x, pSol.z - 0.15, 0.4, PAL.ecoGreen, { y: Y_FLOOR });
    }, seed, opts);
  }

  function buildAgriVignoble(seed, opts) {
    return wrap('agricole_vignoble', PAL.grass, (b, rng) => {
      drawAgriN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Vignes vertes & rangs de lavande (secteur 2)
      wedgeField(b, 2, 0x76a844, 0x527f2f, 6);
      // Domaine viticole / pressoir en pierre claire & fûts de bois (secteur 1)
      const pDom = secPt(1, 0.52, -0.02);
      barn(b, pDom.x, pDom.z, 0.24, 0.13, 0.17, pDom.ryIn, PAL.wallCream, PAL.roofTerracotta);
      const pBar1 = secPt(1, 0.36, -0.08);
      const pBar2 = secPt(1, 0.36, -0.01);
      b.cyl(0.022, 0.022, 0.044, 8, PAL.wood, { x: pBar1.x, y: Y_FLOOR + 0.022, z: pBar1.z, rz: Math.PI / 2, centerY: true });
      b.cyl(0.022, 0.022, 0.044, 8, PAL.wood, { x: pBar2.x, y: Y_FLOOR + 0.022, z: pBar2.z, rz: Math.PI / 2, centerY: true });
      for (const [sec, r, t] of [[1, 0.46, 0.15], [1, 0.36, 0.14], [2, 0.34, -0.15]]) {
        const p = secPt(sec, r, t);
        b.pine(p.x, p.z, 0.52, PAL.foliagePine, { y: Y_FLOOR });
      }
    }, seed, opts);
  }

  function buildAgriBio(seed, opts) {
    return wrap('agricole_bio', PAL.grassBright, (b, rng) => {
      drawAgriN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Verger de pommiers bio (secteur 2)
      orchardSector(b, 2);
      // Serre blanche bio & panneaux solaires (secteur 1)
      const pGh = secPt(1, 0.52, -0.04);
      greenhouse(b, pGh.x, pGh.z, 0.28, 0.095, 0.16, pGh.ryIn, Y_FLOOR);
      const pSol = secPt(1, 0.36, 0.08);
      b.cyl(0.008, 0.01, 0.06, 6, PAL.indSteel, { x: pSol.x, z: pSol.z, y: Y_FLOOR }, 'metal');
      solarPanel(b, pSol.x, Y_FLOOR + 0.064, pSol.z, 0.14, 0.09, pSol.ryIn, 0.32);
    }, seed, opts);
  }

  function buildAgriIrrigation(seed, opts) {
    return wrap('agricole_irrigation', PAL.grass, (b, rng) => {
      drawAgriN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Grand bassin d'irrigation bleu (secteur 1)
      const pPool = secPt(1, 0.48);
      b.box(0.32, 0.026, 0.22, PAL.wallWhite, { x: pPool.x, y: Y_FLOOR - 0.001, z: pPool.z, ry: pPool.ryIn });
      b.box(0.28, 0.022, 0.18, PAL.waterPool, { x: pPool.x, y: Y_FLOOR + 0.01, z: pPool.z, ry: pPool.ryIn }, 'water');
      // Serre vitrée & canalisation métallique vers le pivot (secteur 2)
      const pGh = secPt(2, 0.50);
      greenhouse(b, pGh.x, pGh.z, 0.26, 0.095, 0.15, pGh.ryIn, Y_FLOOR);
      b.rod(pPool.x, Y_FLOOR + 0.022, pPool.z, pGh.x, Y_FLOOR + 0.022, pGh.z, 0.012, 0.012, PAL.indSteel, {}, 'metal');
    }, seed, opts);
  }

  function buildAgriElevage(seed, opts) {
    return wrap('agricole_elevage', PAL.grass, (b, rng) => {
      drawAgriN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Grande étable rouge/blanche + silo (secteur 1)
      const pBarn = secPt(1, 0.52, -0.04);
      barn(b, pBarn.x, pBarn.z, 0.26, 0.14, 0.18, pBarn.ryIn, PAL.roofRed, PAL.wallWhite);
      const pS = secPt(1, 0.50, 0.15);
      silo(b, pS.x, pS.z, 0.24, 0.046, PAL.wallWhite, PAL.indSteel);

      // Enclos en bois + vaches blanches/noires posées au sol + bottes de foin (secteur 2)
      const pPen = secPt(2, 0.46, 0);
      b.box(0.36, 0.006, 0.26, 0xb89660, { x: pPen.x, y: Y_FLOOR - 0.001, z: pPen.z, ry: pPen.ryIn });
      const cs = Math.cos(pPen.ryIn), sn = Math.sin(pPen.ryIn);
      const loc = (lx, lz) => ({ x: pPen.x + lx * cs + lz * sn, z: pPen.z - lx * sn + lz * cs });
      for (const [lx, lz] of [[-0.17, -0.12], [0, -0.12], [0.17, -0.12], [-0.17, 0.12], [0, 0.12], [0.17, 0.12]]) {
        const pp = loc(lx, lz);
        b.box(0.016, 0.062, 0.016, PAL.woodDark, { x: pp.x, y: Y_FLOOR, z: pp.z, ry: pPen.ryIn });
      }
      for (const lz of [-0.12, 0.12]) {
        const pp = loc(0, lz);
        b.box(0.35, 0.012, 0.012, PAL.wood, { x: pp.x, y: Y_FLOOR + 0.04, z: pp.z, ry: pPen.ryIn });
      }
      for (const lx of [-0.17, 0.17]) {
        const pp = loc(lx, 0);
        b.box(0.012, 0.012, 0.25, PAL.wood, { x: pp.x, y: Y_FLOOR + 0.04, z: pp.z, ry: pPen.ryIn });
      }
      // Vaches solidement posées (pattes à Y_FLOOR)
      for (const [lx, lz, cry] of [[-0.07, -0.02, 0.4], [0.07, 0.03, -0.5]]) {
        const pc = loc(lx, lz);
        const ry = pPen.ryIn + cry;
        const ccs = Math.cos(ry), csn = Math.sin(ry);
        b.box(0.064, 0.038, 0.038, PAL.wallWhite, { x: pc.x, y: Y_FLOOR + 0.022, z: pc.z, ry });
        for (const blx of [-0.022, 0.022]) {
          for (const blz of [-0.012, 0.012]) {
            b.box(0.01, 0.024, 0.01, PAL.wallDark, {
              x: pc.x + blx * ccs + blz * csn, y: Y_FLOOR, z: pc.z - blx * csn + blz * ccs, ry,
            });
          }
        }
      }
      // Bottes de foin dorées posées au sol (centerY: true, y = Y_FLOOR + r)
      for (const [lx, lz] of [[-0.06, -0.18], [0.02, -0.18]]) {
        const pb = loc(lx, lz);
        b.cyl(0.028, 0.028, 0.046, 8, PAL.roofGold, { x: pb.x, y: Y_FLOOR + 0.028, z: pb.z, rz: Math.PI / 2, ry: pPen.ryIn + 0.2, centerY: true });
      }
    }, seed, opts);
  }

  function buildAgriSilos(seed, opts) {
    return wrap('agricole_silos', PAL.concrete, (b, rng) => {
      drawAgriN2Base(b, rng, { ...opts, reserveSector: [1, 2] });
      // Dalle de terminal céréalier (secteurs 1 & 2)
      const pPad = secPt(1.5, 0.48);
      b.box(0.46, 0.01, 0.34, PAL.wallCream, { x: pPad.x, y: Y_FLOOR - 0.001, z: pPad.z, ry: pPad.ryIn });
      const cs = Math.cos(pPad.ryIn), sn = Math.sin(pPad.ryIn);
      const loc = (lx, lz) => ({ x: pPad.x + lx * cs + lz * sn, z: pPad.z - lx * sn + lz * cs });

      // Batterie de 4 grands silos métalliques alignés + convoyeur supérieur
      const xs = [-0.15, -0.05, 0.05, 0.15];
      xs.forEach((lx, i) => {
        const ps = loc(lx, -0.05);
        silo(b, ps.x, ps.z, 0.36 + (i % 2) * 0.03, 0.044, PAL.indSteel, PAL.wallWhite, 'metal', Y_FLOOR);
      });
      const pConv = loc(0, -0.05);
      b.box(0.38, 0.034, 0.052, PAL.indSteel, { x: pConv.x, y: Y_FLOOR + 0.41, z: pConv.z, ry: pPad.ryIn }, 'metal');
      b.box(0.39, 0.012, 0.058, PAL.wallWhite, { x: pConv.x, y: Y_FLOOR + 0.444, z: pConv.z, ry: pPad.ryIn });

      // Hangar de chargement & élévateur incliné
      const pShed = loc(0, 0.11);
      b.box(0.28, 0.11, 0.12, PAL.wallWhite, { x: pShed.x, y: Y_FLOOR, z: pShed.z, ry: pPad.ryIn });
      b.box(0.30, 0.018, 0.13, PAL.roofGold, { x: pShed.x, y: Y_FLOOR + 0.11, z: pShed.z, ry: pPad.ryIn });
      const pTop = loc(-0.05, -0.05);
      b.rod(pShed.x, Y_FLOOR + 0.10, pShed.z, pTop.x, Y_FLOOR + 0.41, pTop.z, 0.015, 0.015, PAL.indOrange, {}, 'metal');
      const pYel = loc(0, 0.185);
      b.box(0.26, 0.008, 0.022, PAL.indYellow, { x: pYel.x, y: Y_FLOOR + 0.004, z: pYel.z, ry: pPad.ryIn });
    }, seed, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CATALOGUE & REGISTRE (35 IDs inchangés)
  // ═══════════════════════════════════════════════════════════════════════════
  const entries = [
    // Centre-ville
    { id: 'centre_n1', quartierId: 'centre', niveau: 1, variante: null, label: 'Centre-ville N1', desc: 'Mairie, place verte à fontaine, bordure dorée et couronne civique.', fn: buildCentreN1 },
    { id: 'centre_n2', quartierId: 'centre', niveau: 2, variante: null, label: 'Centre-ville N2', desc: 'Anneau dense de bureaux et commerces, hôtel de ville étagé et bordure dorée.', fn: buildCentreN2 },
    { id: 'centre_n3', quartierId: 'centre', niveau: 3, variante: null, label: 'Centre-ville N3', desc: 'Métropole blanche & verre : double anneau dense et 3 gratte-ciels emblématiques.', fn: buildCentreN3 },

    // Résidentiel
    { id: 'residentiel_n1', quartierId: 'residentiel', niveau: 1, variante: null, label: 'Résidentiel N1', desc: 'Villas modernes à toit plat, baies vitrées, solaires, piscines et cour verte.', fn: buildResN1 },
    { id: 'residentiel_n2', quartierId: 'residentiel', niveau: 2, variante: null, label: 'Résidentiel N2', desc: 'Anneau très dense d’immeubles modernes R+2 à R+5, toits verts, solaires et parc central.', fn: buildResN2 },
    { id: 'residentiel_n3', quartierId: 'residentiel', niveau: 3, variante: null, label: 'Résidentiel N3', desc: 'Double couronne de tours résidentielles modernes à terrasses végétalisées et solaires.', fn: buildResN3 },
    { id: 'residentiel_ecoquartier', quartierId: 'residentiel', niveau: null, variante: 'ecoquartier', label: 'Écoquartier', desc: 'Base résidentielle N2 complétée de serre, bassin écologique, bois et solaires.', fn: buildResEcoquartier },
    { id: 'residentiel_social', quartierId: 'residentiel', niveau: null, variante: 'social', label: 'Logement social', desc: 'Base résidentielle N2 complétée de barre à balcons bleus/jaunes et terrain multisports.', fn: buildResSocial },
    { id: 'residentiel_pavillons', quartierId: 'residentiel', niveau: null, variante: 'pavillons', label: 'Pavillons', desc: 'Base résidentielle N1 complétée de grands pavillons modernes avec piscines et haies.', fn: buildResPavillons },
    { id: 'residentiel_luxe', quartierId: 'residentiel', niveau: null, variante: 'luxe', label: 'Résidentiel luxe', desc: 'Base résidentielle N3 complétée de villas design blanches, piscine à débordement et palmiers.', fn: buildResLuxe },
    { id: 'residentiel_ecole', quartierId: 'residentiel', niveau: null, variante: 'ecole', label: 'École', desc: 'Base résidentielle N2 complétée de campus scolaire moderne en U et cour de récréation.', fn: buildResEcole },
    { id: 'residentiel_digue', quartierId: 'residentiel', niveau: null, variante: 'digue', label: 'Résidentiel digue', desc: 'Base résidentielle N2 protégée par une digue blanche alignée et front de mer palmé.', fn: buildResDigue },

    // Commerce
    { id: 'commerce_n1', quartierId: 'commerce', niveau: 1, variante: null, label: 'Commerce N1', desc: 'Couronne de boutiques colorées à auvents rayés, parasols et bordure ocre dorée.', fn: buildComN1 },
    { id: 'commerce_n2', quartierId: 'commerce', niveau: 2, variante: null, label: 'Commerce N2', desc: 'Anneau dense de boutiques, tour repère, parkings animés et parc central à fontaine.', fn: buildComN2 },
    { id: 'commerce_n3', quartierId: 'commerce', niveau: 3, variante: null, label: 'Commerce N3', desc: 'Double anneau de boutiques et tours d’affaires en verre autour de la place centrale.', fn: buildComN3 },
    { id: 'commerce_centre_commercial', quartierId: 'commerce', niveau: null, variante: 'centre_commercial', label: 'Centre commercial', desc: 'Base commerce N2 intégrant une galerie à coupole vitrée, enseignes et parking.', fn: buildComCentreCommercial },
    { id: 'commerce_marche', quartierId: 'commerce', niveau: null, variante: 'marche', label: 'Marché', desc: 'Base commerce N2 intégrant une halle couverte et des étals colorés.', fn: buildComMarche },
    { id: 'commerce_affaires', quartierId: 'commerce', niveau: null, variante: 'affaires', label: 'Quartier d’affaires', desc: 'Base commerce N3 complétée de gratte-ciels verre/blanc style métropole.', fn: buildComAffaires },
    { id: 'commerce_luxe', quartierId: 'commerce', niveau: null, variante: 'luxe', label: 'Commerce luxe', desc: 'Base commerce N3 complétée d’une arcade blanche à coupole dorée et palmiers.', fn: buildComLuxe },
    { id: 'commerce_digue', quartierId: 'commerce', niveau: null, variante: 'digue', label: 'Commerce digue', desc: 'Base commerce N2 bordée d’une digue blanche, parasols et palmiers.', fn: buildComDigue },

    // Industrie
    { id: 'industrie_n1', quartierId: 'industrie', niveau: 1, variante: null, label: 'Industrie N1', desc: 'Ateliers sawtooth, silos, cheminée, parking et bordure orange.', fn: buildIndN1 },
    { id: 'industrie_n2', quartierId: 'industrie', niveau: 2, variante: null, label: 'Industrie N2', desc: 'Anneau dense d’usines sawtooth, cheminées, cuves bleues, camions et cour verte.', fn: buildIndN2 },
    { id: 'industrie_n3', quartierId: 'industrie', niveau: 3, variante: null, label: 'Industrie N3', desc: 'Complexe haute-technologie blanc à néons verts/cyan, silos propres et éolienne.', fn: buildIndN3 },
    { id: 'industrie_electronique', quartierId: 'industrie', niveau: null, variante: 'electronique', label: 'Électronique', desc: 'Base industrie N2 intégrant salles blanches cyan, HVAC et antennes.', fn: buildIndElectronique },
    { id: 'industrie_robotique', quartierId: 'industrie', niveau: null, variante: 'robotique', label: 'Robotique', desc: 'Base industrie N2 intégrant hangar R&D à dôme et bras robotique.', fn: buildIndRobotique },
    { id: 'industrie_chimie', quartierId: 'industrie', niveau: null, variante: 'chimie', label: 'Chimie', desc: 'Base industrie N2 intégrant cuves sphériques blanches/rouges et colonnes de craquage.', fn: buildIndChimie },
    { id: 'industrie_digue', quartierId: 'industrie', niveau: null, variante: 'digue', label: 'Industrie digue', desc: 'Base industrie N2 protégée par une digue blanche et un quai sécurisé.', fn: buildIndDigue },

    // Agricole
    { id: 'agricole_n1', quartierId: 'agricole', niveau: 1, variante: null, label: 'Agricole N1', desc: 'Champs en sillons, grange rouge/blanche, silo, tracteur et bottes de foin.', fn: buildAgriN1 },
    { id: 'agricole_n2', quartierId: 'agricole', niveau: 2, variante: null, label: 'Agricole N2', desc: 'Cour centrale à fontaine, 2 pivots (doré & lavande), champs labourés et corps de ferme.', fn: buildAgriN2 },
    { id: 'agricole_n3', quartierId: 'agricole', niveau: 3, variante: null, label: 'Agricole N3', desc: 'Tours agricoles verticales vitrées, serres géodésiques et panneaux solaires.', fn: buildAgriN3 },
    { id: 'agricole_vignoble', quartierId: 'agricole', niveau: null, variante: 'vignoble', label: 'Vignoble', desc: 'Base agricole N2 intégrant domaine viticole en pierre, fûts et rangs de vignes.', fn: buildAgriVignoble },
    { id: 'agricole_bio', quartierId: 'agricole', niveau: null, variante: 'bio', label: 'Agriculture bio', desc: 'Base agricole N2 intégrant vergers de pommiers, serre blanche et solaires.', fn: buildAgriBio },
    { id: 'agricole_irrigation', quartierId: 'agricole', niveau: null, variante: 'irrigation', label: 'Irrigation', desc: 'Base agricole N2 intégrant bassin d’irrigation bleu, serre et conduite d’eau.', fn: buildAgriIrrigation },
    { id: 'agricole_elevage', quartierId: 'agricole', niveau: null, variante: 'elevage', label: 'Élevage', desc: 'Base agricole N2 intégrant étable rouge/blanche, enclos, vaches et foin.', fn: buildAgriElevage },
    { id: 'agricole_silos', quartierId: 'agricole', niveau: null, variante: 'silos', label: 'Silos', desc: 'Base agricole N2 intégrant batterie de 4 grands silos métalliques et convoyeur.', fn: buildAgriSilos },
  ];

  const CATALOG = entries.map(({ fn, ...meta }) => ({ ...meta, category: 'zones' }));
  const builders = {};
  for (const e of entries) {
    builders[e.id] = (seed = 1, opts = {}) => e.fn(seed, opts);
  }

  return { CATALOG, builders };
}

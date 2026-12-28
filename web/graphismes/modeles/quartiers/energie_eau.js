// ─────────────────────────────────────────────────────────────────────────────
//  energie_eau.js — Quartiers techniques contemporains & éco-modernes (24 modèles) :
//  1. energie (n1, n2, n3 + thermique, eolien, solaire, nucleaire, fusion)
//  2. aqueduc (n1, n2, n3)
//  3. dessalement (n1, n2, n3)
//  4. epuration (n1, n2, n3)
//  5. dechets (n1, n2, n3 + incinerateur, recyclage, methanisation, decharge)
//
//  Style : city-builder dense & réaliste avec bordure hexagonale colorée
//  (b.hexRim pointy-top, ry: 0), dalle béton claire, cour centrale verte à
//  fontaine, clusters denses de cuves/transformateurs/bassins/containers/
//  véhicules/arbres, et variantes spécialisées CONSERVANT la base du quartier
//  tout en intégrant leurs bâtiments emblématiques dans des secteurs dégagés.
// ─────────────────────────────────────────────────────────────────────────────

export function createEnergieEau(kit) {
  const { THREE, PAL, makeBuilder, hexBase, makeRng } = kit;
  const _cA = new THREE.Color();
  const _cB = new THREE.Color();

  // Hauteur exacte du dessus de la dalle intérieure créée par b.hexRim(rim, inner)
  // (défaut commun.js : y = 0, h = 0.02, inner top = h + 0.004 = 0.024)
  const Y0 = 0.024;

  // Couleurs des bordures hexagonales colorées (alignées sur les aperçus)
  const RIM = {
    energie: 0x7a655e,     // acier/brun chaud sobre
    aqueduc: 0x5b8fa6,     // bleu pierre propre
    dessalement: 0x4c8ea3, // bleu-gris côtier
    epuration: 0x568a78,   // vert sauge-sarcelle
    dechets: 0x8c7b5c,     // ardoise-ambre chaud
  };

  // Dalles intérieures claires en béton / enrobé clair
  const YARD = {
    energie: 0xc4c3c7,
    aqueduc: 0xc5cbd0,
    dessalement: 0xc2cacd,
    epuration: 0xc4cbca,
    dechets: 0xc5c4c0,
  };

  // Palette architecturale locale (tons sobres et réalistes, 0 néon Tron)
  const ARCH = {
    concreteLight: 0xd9d8d3,
    concreteMid: 0xbcbab4,
    concreteDark: 0x7a7c82,
    asphaltLight: 0x9ea0a4,
    gravel: 0x9b9d99,
    aluminum: 0xbec5cc,
    steelDark: 0x4b535e,
    copper: 0xb86f47,
    terracotta: 0xc26843,
    brick: 0x9c4e38,
    waterReal: 0x3b889c,
    waterCenter: 0x5da9ba,
    waterDeep: 0x266a82,
    waterReed: 0x548573,
    sedumDark: 0x5c7c42,
    sedumLight: 0x7a994d,
    glassTint: 0x7ca6bd,
    slateBlue: 0x4f687a,
    tealSteel: 0x487d8a,
    hallBlue: 0x3b74b8,
    hallTeal: 0x3d8b85,
    lawn: 0x729642,
    lawnBright: 0x7fa548,
    shrub: 0x537a3a,
    reedGreen: 0x62803e,
    reedTip: 0x9e9264,
    compostDark: 0x5e4a35,
    compostMid: 0x7c6244,
    coalDark: 0x3c3e44,
    safetyYellow: 0xe3b63a,
  };

  // ── Enveloppe socle hexagonal commun ────────────────────────────────────────
  function finish(name, group, soilCol, opts = {}, baseOpts = {}) {
    group.name = name;
    if (opts.includeBase === false) return group;
    const root = new THREE.Group();
    root.name = name;
    const base = hexBase(soilCol, opts.cliffHeight ?? 0.22, baseOpts);
    root.add(base, group);
    return root;
  }

  // ── Géométrie polaire de secteur (hexagone pointy-top, ry: 0) ──────────────
  // 6 secteurs perpendiculaires aux 6 faces planes (apothème dalle = 0.741) :
  // s=0 E(+X), s=1 SE, s=2 SW, s=3 W(-X), s=4 NW, s=5 NE
  function sectorPos(s, dist, lat = 0) {
    const a = s * (Math.PI / 3);
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    return {
      x: cs * dist - sn * lat,
      z: sn * dist + cs * lat,
      ry: -a, // +X local pointe radialement vers l'extérieur (xform: rotateY)
      a,
    };
  }

  // Repère local correspondant exactement à xform() (rotation ry autour de Y)
  function localP(x, z, ry, y0 = Y0) {
    const cs = Math.cos(ry);
    const sn = Math.sin(ry);
    return (lx, ly, lz, extra = {}) => ({
      x: x + lx * cs + lz * sn,
      y: y0 + ly,
      z: z - lx * sn + lz * cs,
      ry,
      ...extra,
    });
  }

  function hasSector(skip, s) {
    return !skip || !skip.has(s);
  }

  function toSet(arr) {
    if (!arr) return new Set();
    return arr instanceof Set ? arr : new Set(arr);
  }

  // ── Helpers géométriques partagés ──────────────────────────────────────────

  /** Anneau architectural plat (béton, acier ou accent sobre). */
  function archRing(b, x, y, z, r, tube, col = ARCH.concreteMid, matKey = 'solid', seg = 18, ry = 0) {
    b.torus(r, tube, 5, seg, col, { x, y, z, rx: Math.PI / 2, ry }, matKey);
  }

  /** Petit ruban de dalle / voie de circulation posé sur le plateau. */
  function roadStrip(b, x, z, w, d, ry = 0, col = ARCH.asphaltLight, y = Y0, h = 0.004) {
    b.box(w, h, d, col, { x, y, z, ry });
  }

  /** Séparateurs radiaux discrets en béton clair / marquage d'allées. */
  function radialPaths(b, rIn = 0.23, rOut = 0.72, w = 0.045, col = 0xb1b2b6, y = Y0) {
    for (let i = 0; i < 6; i++) {
      const a = i * (Math.PI / 3) + Math.PI / 6;
      const dist = (rIn + rOut) * 0.5;
      const len = rOut - rIn;
      b.box(len, 0.003, w, col, {
        x: Math.cos(a) * dist,
        y,
        z: Math.sin(a) * dist,
        ry: -a,
      });
    }
  }

  /** Arbre rond stylisé réaliste. */
  function ecoTree(b, x, z, s = 0.65, col = PAL.foliageOlive, y = Y0) {
    b.cyl(0.01 * s, 0.015 * s, 0.092 * s, 5, PAL.bark, { x, y, z });
    b.ball(0.06 * s, col, { x, y: y + 0.132 * s, z, detail: 1 }, 'foliage');
  }

  /** Buisson / arbuste bas pour aménagements paysagers. */
  function shrub(b, x, z, s = 0.6, col = ARCH.shrub, y = Y0) {
    b.ball(0.038 * s, col, { x, y: y + 0.022 * s, z, sy: 0.7, detail: 0 }, 'foliage');
    b.ball(0.026 * s, PAL.grassPark, { x: x + 0.024 * s, y: y + 0.017 * s, z: z + 0.013 * s, sy: 0.68, detail: 0 }, 'foliage');
  }

  /** Haie taillée basse sur bordure béton. */
  function hedgeRow(b, x, z, len, ry = 0, y = Y0, col = ARCH.shrub) {
    b.box(len, 0.008, 0.042, ARCH.concreteLight, { x, y, z, ry });
    b.box(len - 0.008, 0.032, 0.032, col, { x, y: y + 0.008, z, ry }, 'foliage');
  }

  /** Cour centrale verte hexagonale avec fontaine bleue et petits arbres. */
  function centralCourtyard(b, r = 0.21, o = {}) {
    const y = o.y ?? Y0;
    const x = o.x ?? 0;
    const z = o.z ?? 0;
    // Bordure pierre/béton clair + pelouse (pointy-top ry: 0)
    b.cyl(r * 1.07, r * 1.1, 0.012, 6, ARCH.concreteLight, { x, y, z });
    b.cyl(r * 0.96, r * 0.97, 0.014, 6, o.lawnCol ?? ARCH.lawnBright, { x, y: y + 0.002, z });
    // Mini allées en croix à l'intérieur du square
    b.box(r * 1.8, 0.005, 0.028, ARCH.concreteLight, { x, y: y + 0.014, z });
    b.box(0.028, 0.005, r * 1.8, ARCH.concreteLight, { x, y: y + 0.014, z });
    // Fontaine centrale turquoise sobre
    if (o.fountain !== false) {
      const fr = r * 0.34;
      b.cyl(fr * 1.16, fr * 1.2, 0.016, 12, ARCH.concreteLight, { x, y: y + 0.014, z });
      b.cyl(fr, fr, 0.008, 12, PAL.waterShallow, { x, y: y + 0.026, z }, 'water');
      b.cyl(fr * 0.2, fr * 0.26, 0.024, 8, PAL.wallWhite, { x, y: y + 0.024, z });
      b.ball(fr * 0.17, 0xd9f3f8, { x, y: y + 0.052, z, sy: 0.7, detail: 0 }, 'water');
    }
    // Petits arbres/arbustes autour des coins de l'hexagone
    const tCount = o.trees ?? 4;
    for (let i = 0; i < tCount; i++) {
      const a = (i / tCount) * Math.PI * 2 + 0.45;
      const tr = r * 0.7;
      ecoTree(
        b,
        x + Math.cos(a) * tr,
        z + Math.sin(a) * tr,
        o.treeScale ?? 0.48,
        i % 2 === 0 ? PAL.foliageOlive : PAL.grassPark,
        y + 0.015,
      );
    }
  }

  /** Véhicule de service compact et réaliste posé exactement à y0. */
  function serviceVehicle(b, x, z, ry = 0, kind = 'van', col = PAL.wallWhite, y0 = Y0) {
    const P = localP(x, z, ry, y0);
    if (kind === 'car') {
      b.box(0.082, 0.018, 0.042, col, P(0, 0.01, 0));
      b.box(0.048, 0.016, 0.036, col, P(-0.004, 0.027, 0));
      b.box(0.034, 0.011, 0.038, ARCH.glassTint, P(-0.002, 0.029, 0), 'glass');
      for (const wx of [-0.026, 0.026]) {
        for (const wz of [-0.019, 0.019]) {
          b.box(0.015, 0.012, 0.007, PAL.indDark, P(wx, 0, wz));
        }
      }
      return;
    }
    if (kind === 'van') {
      b.box(0.105, 0.034, 0.046, col, P(0, 0.01, 0));
      b.box(0.032, 0.018, 0.044, ARCH.glassTint, P(0.036, 0.026, 0), 'glass');
      for (const wx of [-0.032, 0.032]) {
        for (const wz of [-0.021, 0.021]) {
          b.box(0.017, 0.013, 0.008, PAL.indDark, P(wx, 0, wz));
        }
      }
      return;
    }
    // truck / dump / tanker
    b.box(0.145, 0.014, 0.052, ARCH.steelDark, P(0, 0.012, 0));
    b.box(0.042, 0.042, 0.05, PAL.wallWhite, P(0.05, 0.022, 0));
    b.box(0.016, 0.018, 0.046, ARCH.glassTint, P(0.065, 0.04, 0), 'glass');
    if (kind === 'tanker') {
      b.cyl(0.024, 0.024, 0.095, 10, col, P(-0.022, 0.05, 0, { rz: Math.PI / 2, centerY: true }), 'metal');
    } else if (kind === 'dump') {
      b.box(0.092, 0.034, 0.052, col, P(-0.022, 0.026, 0));
      b.box(0.082, 0.01, 0.042, ARCH.concreteDark, P(-0.022, 0.058, 0));
    } else {
      b.box(0.094, 0.044, 0.052, col, P(-0.022, 0.026, 0));
    }
    for (const wx of [-0.048, -0.014, 0.05]) {
      for (const wz of [-0.024, 0.024]) {
        b.box(0.02, 0.016, 0.009, PAL.indDark, P(wx, 0, wz));
      }
    }
  }

  /** Petit parking asphalté avec lignes de place et véhicules de service. */
  function parkingLot(b, x, z, ry = 0, cars = 3, y0 = Y0, colors = [PAL.wallWhite, ARCH.slateBlue, ARCH.terracotta, ARCH.aluminum]) {
    const P = localP(x, z, ry, y0);
    const w = cars * 0.068 + 0.026;
    const d = 0.135;
    b.box(w, 0.005, d, PAL.asphalt, P(0, 0, 0));
    for (let i = 0; i <= cars; i++) {
      const lx = -w * 0.5 + 0.013 + i * 0.068;
      b.box(0.004, 0.006, d * 0.78, ARCH.concreteLight, P(lx, 0, 0));
    }
    for (let i = 0; i < cars; i++) {
      if (cars === 4 && i === 2) continue; // petite place libre réaliste
      const lx = -w * 0.5 + 0.047 + i * 0.068;
      const vp = P(lx, 0.005, (i % 2 === 0 ? 0.005 : -0.006));
      serviceVehicle(b, vp.x, vp.z, ry + Math.PI / 2, i === 0 ? 'van' : 'car', colors[i % colors.length], y0 + 0.005);
    }
  }

  /** Tuyau industriel avec collerettes et support béton optionnel. */
  function pipe(b, x1, y1, z1, x2, y2, z2, r = 0.016, col = ARCH.copper, matKey = 'metal', support = false, baseY = Y0) {
    b.rod(x1, y1, z1, x2, y2, z2, r, r, col, { seg: 6 }, matKey);
    b.ball(r * 1.15, col, { x: x1, y: y1, z: z1, detail: 0 }, matKey);
    b.ball(r * 1.15, col, { x: x2, y: y2, z: z2, detail: 0 }, matKey);
    if (support) {
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      if (my > baseY + 0.025) {
        b.cyl(r * 0.52, r * 0.68, my - baseY, 5, ARCH.concreteDark, { x: mx, y: baseY, z: mz });
      }
    }
  }

  /** Réservoir vertical industriel (blanc ou aluminium) avec dôme et collerette. */
  function storageTank(b, x, z, r, h, o = {}) {
    const y0 = o.y ?? Y0;
    const seg = o.seg ?? 12;
    const col = o.col ?? PAL.wallWhite;
    const matKey = o.matKey ?? 'solid';
    b.cyl(r * 1.07, r * 1.1, 0.016, seg, ARCH.concreteMid, { x, y: y0, z });
    b.cyl(r, r, h, seg, col, { x, y: y0 + 0.016, z }, matKey);
    b.ball(r * 0.98, o.capCol ?? col, { x, y: y0 + 0.016 + h, z, sy: 0.34, detail: 1 }, matKey);
    if (o.rail !== false) {
      archRing(b, x, y0 + 0.02 + h, z, r * 0.94, 0.004, ARCH.aluminum, 'metal', seg);
    }
    if (o.bandCol !== undefined) {
      b.cyl(r * 1.018, r * 1.018, h * 0.14, seg, o.bandCol, {
        x, y: y0 + 0.016 + h * 0.58, z,
      }, o.bandMat ?? 'solid');
    }
    if (o.vent) {
      b.cyl(r * 0.17, r * 0.21, 0.024, 6, ARCH.steelDark, { x, y: y0 + 0.016 + h + r * 0.3, z }, 'metal');
    }
  }

  /** Groupe dense de cuves cylindriques blanches/alu sur dalle de rétention. */
  function tankCluster(b, x, z, ry = 0, count = 3, o = {}) {
    const y0 = o.y ?? Y0;
    const P = localP(x, z, ry, y0);
    const padW = o.padW ?? 0.3;
    const padD = o.padD ?? 0.22;
    b.box(padW, 0.01, padD, ARCH.concreteMid, P(0, 0, 0));
    b.box(padW - 0.02, 0.012, padD - 0.02, ARCH.concreteLight, P(0, 0.002, 0));
    const specs = count === 2
      ? [[-0.068, 0, 0.056, 0.16], [0.068, 0, 0.05, 0.13]]
      : count === 3
        ? [[-0.072, -0.04, 0.052, 0.17], [0.068, -0.036, 0.048, 0.14], [0.0, 0.052, 0.046, 0.12]]
        : [[-0.08, -0.044, 0.048, 0.18], [0.062, -0.044, 0.046, 0.16], [-0.055, 0.052, 0.044, 0.13], [0.068, 0.05, 0.042, 0.12]];
    specs.forEach(([lx, lz, r, h], i) => {
      const tp = P(lx, 0.012, lz);
      storageTank(b, tp.x, tp.z, r, h, {
        y: y0 + 0.012,
        seg: 10,
        col: i % 3 === 1 && o.mixAlu !== false ? ARCH.aluminum : PAL.wallWhite,
        matKey: i % 3 === 1 && o.mixAlu !== false ? 'metal' : 'solid',
        bandCol: o.bandCol ?? (i % 2 === 0 ? ARCH.slateBlue : ARCH.terracotta),
        vent: i === 0,
        rail: r >= 0.048,
      });
    });
    if (count >= 2) {
      const p1 = P(specs[0][0], 0.055, specs[0][1]);
      const p2 = P(specs[1][0], 0.055, specs[1][1]);
      pipe(b, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, 0.009, ARCH.aluminum, 'metal', false, y0);
    }
  }

  /** Bloc de refroidissement industriel (chillers / condenseurs). */
  function chillerBank(b, x, z, ry = 0, count = 3, y0 = Y0) {
    const P = localP(x, z, ry, y0);
    const w = count * 0.084 + 0.028;
    b.box(w, 0.009, 0.145, ARCH.concreteMid, P(0, 0, 0));
    for (let i = 0; i < count; i++) {
      const lx = -w * 0.5 + 0.056 + i * 0.084;
      b.box(0.068, 0.068, 0.105, PAL.wallWhite, P(lx, 0.009, 0));
      b.box(0.072, 0.008, 0.109, ARCH.concreteMid, P(lx, 0.077, 0));
      b.cyl(0.022, 0.022, 0.01, 8, ARCH.steelDark, P(lx, 0.083, -0.024), 'metal');
      b.cyl(0.022, 0.022, 0.01, 8, ARCH.steelDark, P(lx, 0.083, 0.024), 'metal');
      b.box(0.062, 0.012, 0.107, ARCH.slateBlue, P(lx, 0.054, 0));
    }
    const p1 = P(-w * 0.4, 0.045, 0.058);
    const p2 = P(w * 0.4, 0.045, 0.058);
    pipe(b, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, 0.008, ARCH.copper, 'metal', false, y0);
  }

  /** Bloc de stockage batterie industriel (BESS). */
  function batteryBlock(b, x, z, w = 0.2, h = 0.085, d = 0.082, ry = 0, y = Y0) {
    b.box(w + 0.012, 0.01, d + 0.012, ARCH.concreteMid, { x, y, z, ry });
    b.box(w, h, d, PAL.wallWhite, { x, y: y + 0.01, z, ry });
    b.box(w + 0.006, 0.01, d + 0.006, ARCH.concreteMid, { x, y: y + 0.01 + h, z, ry });
    b.box(w + 0.004, 0.014, d + 0.004, ARCH.slateBlue, { x, y: y + 0.01 + h * 0.62, z, ry });
    b.box(w * 0.22, h * 0.44, d + 0.006, ARCH.steelDark, { x, y: y + 0.02, z, ry }, 'metal');
  }

  /** Baie de transformateurs / cellules switchgear avec isolateurs et bande jaune sobre. */
  function switchgearBay(b, x, z, ry = 0, y0 = Y0, scale = 1) {
    const P = localP(x, z, ry, y0);
    const w = 0.28 * scale;
    const d = 0.2 * scale;
    b.box(w, 0.01, d, ARCH.concreteMid, P(0, 0, 0));
    b.box(w - 0.02, 0.011, d - 0.02, ARCH.gravel, P(0, 0.002, 0));
    b.box(w * 0.9, 0.006, 0.01, ARCH.safetyYellow, P(0, 0.01, d * 0.44));
    // 2 transformateurs gris acier
    for (const lx of [-0.065 * scale, 0.035 * scale]) {
      b.box(0.072 * scale, 0.078 * scale, 0.062 * scale, ARCH.steelDark, P(lx, 0.011, -0.015 * scale), 'metal');
      b.box(0.084 * scale, 0.05 * scale, 0.042 * scale, ARCH.concreteDark, P(lx, 0.022 * scale, -0.015 * scale));
      for (const ix of [-0.02 * scale, 0.02 * scale]) {
        b.cyl(0.006 * scale, 0.008 * scale, 0.034 * scale, 5, ARCH.terracotta, P(lx + ix, 0.089 * scale, -0.015 * scale));
      }
    }
    // Armoire de commande blanche
    b.box(0.052 * scale, 0.092 * scale, 0.1 * scale, PAL.wallWhite, P(0.1 * scale, 0.011, -0.01 * scale));
    b.box(0.056 * scale, 0.012 * scale, 0.106 * scale, ARCH.slateBlue, P(0.1 * scale, 0.095 * scale, -0.01 * scale));
  }

  /** Poste électrique extérieur (transformateurs + portique acier complet). */
  function substationYard(b, x, z, w = 0.34, d = 0.25, y = Y0, ry = 0) {
    const P = localP(x, z, ry, y);
    b.box(w, 0.01, d, ARCH.concreteMid, P(0, 0, 0));
    b.box(w - 0.022, 0.012, d - 0.022, ARCH.gravel, P(0, 0.002, 0));
    b.box(w - 0.04, 0.005, 0.01, ARCH.safetyYellow, P(0, 0.012, d * 0.43));
    // Transformateurs
    b.box(0.09, 0.082, 0.068, ARCH.steelDark, P(-w * 0.18, 0.012, 0), 'metal');
    b.box(0.104, 0.054, 0.046, ARCH.concreteDark, P(-w * 0.18, 0.022, 0));
    b.box(0.064, 0.066, 0.056, ARCH.aluminum, P(w * 0.16, 0.012, 0.025), 'metal');
    b.box(0.054, 0.062, 0.046, ARCH.steelDark, P(w * 0.16, 0.012, -0.05), 'metal');
    // Portique acier
    const gx = w * 0.29;
    for (const s of [-1, 1]) {
      b.cyl(0.007, 0.008, 0.21, 5, ARCH.steelDark, P(gx, 0.01, s * d * 0.34), 'metal');
      b.cyl(0.007, 0.008, 0.21, 5, ARCH.steelDark, P(-gx, 0.01, s * d * 0.34), 'metal');
    }
    b.box(0.012, 0.012, d * 0.76, ARCH.aluminum, P(gx, 0.205, 0), 'metal');
    b.box(0.012, 0.012, d * 0.76, ARCH.aluminum, P(-gx, 0.205, 0), 'metal');
    b.box(gx * 2 + 0.01, 0.009, 0.009, ARCH.aluminum, P(0, 0.205, d * 0.34), 'metal');
    b.box(gx * 2 + 0.01, 0.009, 0.009, ARCH.aluminum, P(0, 0.205, -d * 0.34), 'metal');
    for (const lz of [-d * 0.2, 0, d * 0.2]) {
      b.cyl(0.006, 0.007, 0.03, 5, ARCH.terracotta, P(gx, 0.175, lz));
      b.cyl(0.006, 0.007, 0.03, 5, ARCH.terracotta, P(-gx, 0.175, lz));
      const a = P(-gx, 0.174, lz);
      const c = P(gx, 0.174, lz);
      b.rod(a.x, a.y, a.z, c.x, c.y, c.z, 0.003, 0.003, ARCH.steelDark, { seg: 4 }, 'metal');
    }
  }

  /** Pylône électrique treillis acier sobre. */
  function pylon(b, x, z, h = 0.38, ry = 0, y0 = Y0) {
    const legR = 0.048;
    const topR = 0.013;
    for (let i = 0; i < 4; i++) {
      const a = ry + (i / 4) * Math.PI * 2 + Math.PI / 4;
      b.rod(
        x + Math.cos(a) * legR, y0, z + Math.sin(a) * legR,
        x + Math.cos(a) * topR, y0 + h, z + Math.sin(a) * topR,
        0.007, 0.0045, ARCH.steelDark, { seg: 4 }, 'metal',
      );
    }
    const cw1 = 0.175;
    const cw2 = 0.115;
    b.box(cw1, 0.011, 0.013, ARCH.aluminum, { x, y: y0 + h * 0.64, z, ry }, 'metal');
    b.box(cw2, 0.01, 0.011, ARCH.aluminum, { x, y: y0 + h * 0.84, z, ry }, 'metal');
    const cs = Math.cos(ry);
    const sn = Math.sin(ry);
    for (const side of [-1, 1]) {
      b.cyl(0.006, 0.007, 0.024, 5, ARCH.concreteLight, {
        x: x + cs * side * cw1 * 0.48, y: y0 + h * 0.64 - 0.024, z: z - sn * side * cw1 * 0.48,
      });
      b.cyl(0.005, 0.006, 0.02, 5, ARCH.concreteLight, {
        x: x + cs * side * cw2 * 0.46, y: y0 + h * 0.84 - 0.02, z: z - sn * side * cw2 * 0.46,
      });
    }
    b.cone(0.012, 0.05, 4, ARCH.aluminum, { x, y: y0 + h, z, ry }, 'metal');
  }

  /** Tour de refroidissement hyperbolique en béton avec contreforts en V et bande d'aviation. */
  function coolingTower(b, x, z, rBot, rWaist, rTop, h, o = {}) {
    const seg = o.seg ?? 16;
    const y0 = o.y ?? Y0;
    const pts = [];
    const steps = 9;
    const waistT = 0.68;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const d = (t - waistT) / (t < waistT ? waistT : 1 - waistT);
      const rTarget = t < waistT ? rBot : rTop;
      const r = rWaist + (rTarget - rWaist) * (d * d);
      pts.push([r, t * h]);
    }
    pts.push([rTop - 0.012, h + 0.006]);
    pts.push([rTop - 0.02, h - 0.004]);
    pts.push([rWaist - 0.016, h * waistT]);

    const baseCol = o.col ?? 0xedeae3;
    const shadeCol = o.shadeCol ?? ARCH.concreteMid;
    b.lathe(pts, seg, (_x, y, _z, _i, out) => {
      _cA.setHex(shadeCol);
      _cB.setHex(baseCol);
      const k = Math.max(0, Math.min(1, (y - y0) / h));
      out.copy(_cA).lerp(_cB, 0.35 + k * 0.65);
    }, { x, y: y0, z });

    b.cyl(rWaist - 0.014, rWaist - 0.014, 0.018, seg, PAL.indDark, { x, y: y0 + h * waistT - 0.008, z });
    b.cyl(rBot * 1.05, rBot * 1.08, 0.024, seg, ARCH.concreteMid, { x, y: y0, z });
    b.cyl(rBot * 0.96, rBot * 0.96, 0.008, seg, ARCH.waterDeep, { x, y: y0 + 0.02, z }, 'water');

    const legCount = 8;
    for (let i = 0; i < legCount; i++) {
      const a0 = (i / legCount) * Math.PI * 2;
      const a1 = ((i + 0.5) / legCount) * Math.PI * 2;
      const a2 = ((i - 0.5) / legCount) * Math.PI * 2;
      const bx = x + Math.cos(a0) * rBot * 1.03;
      const bz = z + Math.sin(a0) * rBot * 1.03;
      b.rod(bx, y0 + 0.012, bz, x + Math.cos(a1) * rBot * 0.95, y0 + 0.068, z + Math.sin(a1) * rBot * 0.95, 0.007, 0.006, ARCH.concreteDark, { seg: 4 });
      b.rod(bx, y0 + 0.012, bz, x + Math.cos(a2) * rBot * 0.95, y0 + 0.068, z + Math.sin(a2) * rBot * 0.95, 0.007, 0.006, ARCH.concreteDark, { seg: 4 });
    }
    if (o.bandCol !== undefined) {
      b.cyl(rTop * 0.985, rWaist + (rTop - rWaist) * 0.36, h * 0.085, seg, o.bandCol, {
        x, y: y0 + h * 0.8, z,
      }, o.bandMat ?? 'solid');
    }
    archRing(b, x, y0 + h * waistT, z, rWaist + 0.004, 0.005, ARCH.concreteMid, 'solid', seg);
    b.torus(rTop - 0.007, 0.01, 5, seg, o.rimCol ?? PAL.wallWhite, { x, y: y0 + h, z, rx: Math.PI / 2 });
  }

  /** Panache de vapeur blanche douce qui monte et dérive légèrement. */
  function smokePlume(b, x, y, z, scale = 1, rng, driftX = 0.04, driftZ = -0.03, count = 5, col = 0xf4f6f8) {
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const r = (0.036 + t * 0.072) * scale * rng.range(0.9, 1.15);
      const px = x + driftX * t * 2.6 * scale + rng.range(-0.014, 0.014) * scale;
      const pz = z + driftZ * t * 2.6 * scale + rng.range(-0.014, 0.014) * scale;
      const py = y + t * 0.32 * scale;
      b.ball(r, col, {
        x: px, y: py, z: pz,
        sx: rng.range(0.95, 1.18), sy: rng.range(0.75, 0.95), sz: rng.range(0.95, 1.18),
        detail: 1,
      }, 'smoke');
    }
  }

  /** Panneau solaire incliné bleu cobalt avec cadre aluminium. */
  function solarPanel(b, x, z, w = 0.14, d = 0.09, ry = 0, y = Y0, tilt = 0.42, onRoof = false) {
    if (!onRoof) {
      b.cyl(0.007, 0.01, 0.046, 5, ARCH.steelDark, { x, y, z }, 'metal');
    }
    const py = onRoof ? y + 0.018 : y + 0.05;
    b.box(w + 0.01, 0.008, d + 0.01, ARCH.aluminum, { x, y: py, z, ry, rx: tilt, centerY: true }, 'metal');
    b.box(w, 0.01, d, PAL.solarBlue, { x, y: py + 0.003, z, ry, rx: tilt, centerY: true }, 'metal');
    b.box(w * 0.94, 0.011, 0.004, 0x8db2de, { x, y: py + 0.004, z, ry, rx: tilt, centerY: true }, 'metal');
  }

  /** Champ dense de panneaux solaires inclinés sur dalle gravier. */
  function solarBank(b, x, z, rows = 3, cols = 4, ry = 0, y0 = Y0, scale = 1) {
    const P = localP(x, z, ry, y0);
    const stepX = 0.088 * scale;
    const stepZ = 0.082 * scale;
    const pw = 0.072 * scale;
    const pd = 0.052 * scale;
    b.box(cols * stepX + 0.03 * scale, 0.006, rows * stepZ + 0.03 * scale, ARCH.gravel, P(0, 0, 0));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lx = (-0.5 * (cols - 1) + c) * stepX;
        const lz = (-0.5 * (rows - 1) + r) * stepZ;
        const sp = P(lx, 0.006, lz);
        solarPanel(b, sp.x, sp.z, pw, pd, ry, y0 + 0.006, 0.44, false);
      }
    }
  }

  /** Demi-sphère propre coupée à l'équateur. */
  function hemi(b, r, col, o = {}, matKey = 'solid') {
    const g = new THREE.SphereGeometry(r, o.segW ?? 14, o.segH ?? 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
    if (o.sx || o.sy || o.sz) g.scale(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    if (o.rx) g.rotateX(o.rx);
    if (o.rz) g.rotateZ(o.rz);
    if (o.ry) g.rotateY(o.ry);
    g.translate(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    b.add(matKey, colorizeSafe(g, col));
  }

  function colorizeSafe(g, col) {
    return kit.colorize(g, col);
  }

  /** Groupe éolienne contemporaine blanche avec rotor SÉPARÉ nommé 'rotor' (axe Z local). */
  function buildWindTurbine(x, z, h, bladeLen, ry = 0, rng, y0 = Y0) {
    const wrap = new THREE.Group();
    wrap.name = 'eolienne';
    wrap.position.set(x, y0, z);
    wrap.rotation.y = ry;

    const tb = makeBuilder();
    // Fondation circulaire en béton posée à local y = 0 (monde y = y0)
    tb.cyl(0.068, 0.082, 0.028, 10, ARCH.concreteMid);
    tb.cyl(0.048, 0.056, 0.048, 10, ARCH.concreteLight, { y: 0.026 });
    // Mât blanc effilé
    tb.cyl(0.018, 0.04, h - 0.072, 12, PAL.wallWhite, { y: 0.072 });
    // Nacelle aérodynamique sobre
    tb.box(0.052, 0.046, 0.13, PAL.wallWhite, { y: h - 0.002, z: -0.014 });
    tb.box(0.054, 0.009, 0.055, ARCH.concreteMid, { y: h + 0.042, z: -0.036 });
    // Petit feu de balisage aérien rouge discret
    tb.ball(0.007, PAL.neonRed, { y: h + 0.054, z: -0.048, detail: 0 }, 'neonRed');
    wrap.add(tb.build('eolienne_mat'));

    // Rotor SÉPARÉ nommé 'rotor' (rotation autour de local Z)
    const rotor = new THREE.Group();
    rotor.name = 'rotor';
    rotor.position.set(0, h + 0.021, 0.06);
    rotor.rotation.z = rng ? rng.range(0, Math.PI * 2) : 0;

    const rb = makeBuilder();
    rb.cone(0.022, 0.056, 10, PAL.wallWhite, { rx: Math.PI / 2, z: 0.014, centerY: true });
    // Ordre exact des transformations locales de pale préservé !
    const pitch = 0.16;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const bladeGeo = new THREE.BoxGeometry(0.022, bladeLen * 0.88, 0.008);
      bladeGeo.rotateY(pitch);
      bladeGeo.translate(0, bladeLen * 0.44, 0.003);
      bladeGeo.rotateZ(-a);
      rb.add('solid', kit.colorize(bladeGeo, PAL.wallWhite));
      // Extrémité de balisage terracotta/rouge sobre alignée sur la pale
      const tipGeo = new THREE.BoxGeometry(0.014, bladeLen * 0.18, 0.009);
      tipGeo.rotateY(pitch);
      tipGeo.translate(0, bladeLen * 0.89, 0.003);
      tipGeo.rotateZ(-a);
      rb.add('solid', kit.colorize(tipGeo, ARCH.terracotta));
    }
    rotor.add(rb.build('rotor_pale'));
    wrap.add(rotor);
    return wrap;
  }

  /** Petit hall contemporain propre avec socle, fenêtres, bardage/nervures ou toiture végétalisée. */
  function techHall(b, x, z, w, h, d, o = {}) {
    const y0 = o.y ?? Y0;
    const ry = o.ry ?? 0;
    const P = localP(x, z, ry, y0);

    b.box(w, h, d, o.wall ?? PAL.wallWhite, P(0, 0, 0));
    b.box(w + 0.016, 0.02, d + 0.016, o.baseCol ?? ARCH.concreteMid, P(0, 0, 0));

    if (o.corrugated) {
      const nX = Math.max(2, Math.floor(w / 0.065));
      for (let i = 0; i < nX; i++) {
        const lx = -w * 0.42 + (i / Math.max(1, nX - 1)) * w * 0.84;
        b.box(0.007, h * 0.78, d + 0.006, ARCH.concreteLight, P(lx, h * 0.14, 0));
      }
    }

    if (o.greenRoof) {
      b.box(w + 0.02, 0.02, d + 0.02, PAL.wallWhite, P(0, h, 0));
      b.box(w - 0.016, 0.012, d - 0.016, ARCH.sedumDark, P(0, h + 0.016, 0));
      b.box(w * 0.52, 0.014, d * 0.56, ARCH.sedumLight, P(-w * 0.14, h + 0.016, d * 0.08));
    } else {
      b.box(w + 0.022, 0.018, d + 0.022, o.roofCol ?? ARCH.concreteLight, P(0, h, 0));
    }

    if (o.accentCol !== undefined) {
      b.box(w + 0.008, 0.016, d + 0.008, o.accentCol, P(0, h * 0.76, 0), o.accentMat ?? 'solid');
    }
    if (o.skylight) {
      b.box(w * 0.74, 0.024, d * 0.4, ARCH.glassTint, P(0, h + 0.018, 0), 'glass');
      b.box(w * 0.76, 0.005, d * 0.42, PAL.wallWhite, P(0, h + 0.042, 0));
      for (let i = -1; i <= 1; i++) {
        b.box(0.007, 0.026, d * 0.42, ARCH.aluminum, P(i * w * 0.24, h + 0.018, 0), 'metal');
      }
    }
    if (o.windows !== false) {
      b.windows(w, h * 0.74, d, Math.max(1, Math.round(w / 0.11)), Math.max(1, Math.round(h / 0.11)), {
        x, y: y0 + 0.02, z, ry,
      }, o.winCol ?? PAL.windowCool, o.winMat ?? 'winWarm');
    }
    if (o.roofUnit) {
      b.box(w * 0.24, 0.026, d * 0.28, ARCH.concreteLight, P(-w * 0.18, h + 0.018, 0));
      b.cyl(0.022, 0.022, 0.02, 8, ARCH.aluminum, P(w * 0.2, h + 0.018, 0), 'metal');
    }
    if (o.solarRoof) {
      const nS = Math.max(1, Math.floor(w / 0.11));
      for (let i = 0; i < nS; i++) {
        const lx = -w * 0.34 + (nS === 1 ? w * 0.34 : (i / (nS - 1)) * w * 0.68);
        const sp = P(lx, h + 0.016, -d * 0.08);
        solarPanel(b, sp.x, sp.z, 0.072, 0.056, ry, y0 + h + 0.016, 0.3, true);
      }
    }
  }

  /** Bassin clarificateur circulaire en béton blanc (eau turquoise + pont racleur acier optionnel). */
  function basin(b, x, z, r, h = 0.072, o = {}) {
    const seg = o.seg ?? 16;
    const y0 = o.y ?? Y0;
    const wallCol = o.wallCol ?? PAL.wallWhite;
    const waterCol = o.waterCol ?? ARCH.waterReal;
    const centerCol = o.waterCenter ?? ARCH.waterCenter;
    b.cyl(r * 1.05, r * 1.07, 0.012, seg, ARCH.concreteMid, { x, y: y0, z });
    b.cyl(r, r * 1.02, h, seg, wallCol, { x, y: y0 + 0.006, z });
    b.cyl(r * 0.88, r * 0.88, 0.01, seg, (px, _py, pz, _i, out) => {
      const dist = Math.min(1, Math.hypot(px - x, pz - z) / Math.max(0.01, r * 0.88));
      _cA.setHex(centerCol);
      _cB.setHex(waterCol);
      out.copy(_cA).lerp(_cB, dist * 0.8);
    }, { x, y: y0 + h - 0.004, z }, 'water');
    b.torus(r * 0.94, 0.011, 5, seg, o.rimCol ?? ARCH.concreteLight, { x, y: y0 + h + 0.005, z, rx: Math.PI / 2 });
    if (o.bridge) {
      const ry = o.bridgeRy ?? 0;
      const cs = Math.cos(ry);
      const sn = Math.sin(ry);
      const half = r * 0.97;
      b.cyl(r * 0.14, r * 0.16, h * 0.56, 8, ARCH.concreteLight, { x, y: y0 + h - 0.014, z });
      b.cyl(r * 0.16, r * 0.16, 0.01, 8, ARCH.aluminum, { x, y: y0 + h + 0.01, z }, 'metal');
      b.box(half * 1.96, 0.01, 0.032, ARCH.aluminum, { x, y: y0 + h + 0.014, z, ry }, 'metal');
      for (const side of [-1, 1]) {
        const ox = sn * side * 0.015;
        const oz = cs * side * 0.015;
        b.box(half * 1.92, 0.004, 0.004, ARCH.steelDark, { x: x + ox, y: y0 + h + 0.032, z: z + oz, ry }, 'metal');
      }
      b.box(0.034, 0.024, 0.034, o.hubCol ?? ARCH.slateBlue, { x, y: y0 + h + 0.02, z }, 'metal');
      b.box(0.02, 0.018, 0.044, ARCH.steelDark, {
        x: x + cs * (half - 0.008), y: y0 + h + 0.018, z: z - sn * (half - 0.008), ry,
      }, 'metal');
    }
    if (o.foamRing) {
      archRing(b, x, y0 + h + 0.003, z, r * 0.56, 0.004, 0xd4eef2, 'water', seg);
    }
  }

  /** Petit bassin circulaire léger (idéal en grappes denses autour d'aqueduc/épuration/dessalement). */
  function miniBasin(b, x, z, r = 0.072, h = 0.046, o = {}) {
    basin(b, x, z, r, h, {
      seg: 10,
      bridge: o.bridge ?? false,
      bridgeRy: o.bridgeRy ?? 0.4,
      waterCol: o.waterCol ?? PAL.waterShallow,
      waterCenter: o.waterCenter ?? 0x72d4e2,
      y: o.y ?? Y0,
    });
  }

  /** Batterie horizontale de membranes d'osmose inverse (RO) empilées sur châssis acier. */
  function roRack(b, x, z, ry = 0, cols = 4, len = 0.25, y0 = Y0) {
    const P = localP(x, z, ry, y0);
    const stepZ = 0.036;
    const rackD = cols * stepZ + 0.028;
    b.box(len + 0.03, 0.01, rackD, ARCH.concreteMid, P(0, 0, 0));
    // Supports métalliques verticaux
    for (const lx of [-len * 0.34, len * 0.34]) {
      b.box(0.014, 0.085, rackD - 0.012, ARCH.steelDark, P(lx, 0.01, 0), 'metal');
    }
    for (let row = 0; row < 2; row++) {
      const cy = 0.034 + row * 0.038;
      for (let c = 0; c < cols; c++) {
        const lz = (-0.5 * (cols - 1) + c) * stepZ;
        b.cyl(0.015, 0.015, len, 8, PAL.wallWhite, P(0, cy, lz, { rz: Math.PI / 2, centerY: true }));
        b.cyl(0.016, 0.016, 0.012, 8, ARCH.hallBlue, P(len * 0.5, cy, lz, { rz: Math.PI / 2, centerY: true }), 'metal');
        b.cyl(0.016, 0.016, 0.012, 8, ARCH.hallBlue, P(-len * 0.5, cy, lz, { rz: Math.PI / 2, centerY: true }), 'metal');
      }
    }
    // Collecteur frontal bleu/alu
    b.cyl(0.01, 0.01, rackD, 6, ARCH.aluminum, P(len * 0.54, 0.052, 0, { rx: Math.PI / 2, centerY: true }), 'metal');
  }

  /** Bac planté de roseaux / lagunage filtrant. */
  function reedBed(b, x, z, w, d, ry = 0, rng, y = Y0) {
    b.box(w, 0.038, d, PAL.wallWhite, { x, y, z, ry });
    b.box(w - 0.026, 0.012, d - 0.026, ARCH.waterReed, { x, y: y + 0.032, z, ry }, 'water');
    const cs = Math.cos(ry);
    const sn = Math.sin(ry);
    const cols = Math.max(2, Math.floor(w / 0.075));
    const rows = Math.max(2, Math.floor(d / 0.075));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lx = -w * 0.35 + (c / Math.max(1, cols - 1)) * w * 0.7 + (rng ? rng.range(-0.01, 0.01) : 0);
        const lz = -d * 0.33 + (r / Math.max(1, rows - 1)) * d * 0.66 + (rng ? rng.range(-0.01, 0.01) : 0);
        const wx = x + lx * cs + lz * sn;
        const wz = z - lx * sn + lz * cs;
        const h = rng ? rng.range(0.044, 0.075) : 0.058;
        b.cyl(0.004, 0.007, h, 4, (r + c) % 2 === 0 ? ARCH.reedGreen : PAL.grassPark, { x: wx, y: y + 0.036, z: wz }, 'foliage');
        if ((r + c) % 3 === 0) {
          b.cyl(0.005, 0.005, 0.018, 4, ARCH.reedTip, { x: wx, y: y + 0.036 + h, z: wz }, 'foliage');
        }
      }
    }
  }

  /** Rangée de bennes / conteneurs de tri colorés sur dalle béton. */
  function containerRow(b, x, z, ry = 0, cols = [PAL.roofBlue, PAL.indYellow, PAL.ecoGreen, ARCH.terracotta], y0 = Y0) {
    const P = localP(x, z, ry, y0);
    const step = 0.068;
    const d = cols.length * step + 0.024;
    b.box(0.145, 0.007, d, ARCH.concreteMid, P(0, 0, 0));
    cols.forEach((col, i) => {
      const lz = (-0.5 * (cols.length - 1) + i) * step;
      b.box(0.11, 0.054, 0.054, col, P(0, 0.007, lz));
      b.box(0.116, 0.01, 0.058, ARCH.steelDark, P(0, 0.061, lz));
    });
  }

  /** Pont-bascule (weighbridge) avec guérite et barrière. */
  function weighbridge(b, x, z, ry = 0, y0 = Y0) {
    const P = localP(x, z, ry, y0);
    b.box(0.24, 0.01, 0.14, ARCH.concreteMid, P(0, 0, 0));
    b.box(0.21, 0.012, 0.088, ARCH.steelDark, P(-0.005, 0.004, 0.018), 'metal');
    b.box(0.21, 0.016, 0.01, ARCH.safetyYellow, P(-0.005, 0.006, 0.064));
    b.box(0.21, 0.016, 0.01, ARCH.safetyYellow, P(-0.005, 0.006, -0.028));
    // Petite guérite de contrôle vitrée
    b.box(0.068, 0.072, 0.044, PAL.wallWhite, P(0.04, 0.01, -0.048));
    b.box(0.074, 0.01, 0.05, ARCH.slateBlue, P(0.04, 0.082, -0.048));
    b.box(0.046, 0.028, 0.046, ARCH.glassTint, P(0.04, 0.04, -0.048), 'glass');
    // Barrière levante rouge/blanc
    b.box(0.012, 0.036, 0.012, ARCH.steelDark, P(-0.095, 0.01, -0.032));
    b.box(0.006, 0.006, 0.078, ARCH.terracotta, P(-0.095, 0.036, 0.008));
  }

  /** Andains de compostage (lignes brunes & vertes). */
  function compostRows(b, x, z, ry = 0, count = 3, y0 = Y0) {
    const P = localP(x, z, ry, y0);
    const w = 0.24;
    const d = count * 0.058 + 0.03;
    b.box(w + 0.02, 0.007, d, ARCH.concreteMid, P(0, 0, 0));
    for (let i = 0; i < count; i++) {
      const lz = (-0.5 * (count - 1) + i) * 0.058;
      const col = i === 0 ? ARCH.compostDark : i === 1 ? ARCH.compostMid : ARCH.sedumDark;
      b.box(w, 0.028, 0.038, col, P(0, 0.007, lz));
      b.box(w - 0.018, 0.016, 0.024, col, P(0, 0.035, lz));
    }
  }

  /** Petite pelleteuse / tractopelle stylisée jaune-orange (décharge). */
  function excavator(b, x, z, ry = 0, y0 = Y0) {
    const P = localP(x, z, ry, y0);
    b.box(0.11, 0.028, 0.028, PAL.indDark, P(0, 0, 0.034));
    b.box(0.11, 0.028, 0.028, PAL.indDark, P(0, 0, -0.034));
    b.box(0.088, 0.034, 0.066, PAL.indYellow, P(-0.008, 0.026, 0));
    b.box(0.054, 0.044, 0.054, PAL.indYellow, P(0.008, 0.058, 0));
    b.box(0.036, 0.026, 0.046, PAL.windowCool, P(0.02, 0.07, 0), 'glass');
    const a1 = P(0.032, 0.056, 0);
    const a2 = P(0.11, 0.145, 0);
    const a3 = P(0.175, 0.072, 0);
    b.rod(a1.x, a1.y, a1.z, a2.x, a2.y, a2.z, 0.013, 0.01, PAL.indOrange, { seg: 5 });
    b.rod(a2.x, a2.y, a2.z, a3.x, a3.y, a3.z, 0.01, 0.008, PAL.indOrange, { seg: 5 });
    b.box(0.042, 0.026, 0.044, ARCH.concreteDark, P(0.184, 0.05, 0), 'metal');
  }

  /** Petit château d'eau blanc sculptural moderne (style aqueduc_n2.webp). */
  function waterTowerChalice(b, x, z, hScale = 1, y0 = Y0, o = {}) {
    const seg = o.seg ?? 16;
    b.cyl(0.125, 0.14, 0.026, seg, ARCH.concreteMid, { x, y: y0, z });
    // Fût effilé en béton blanc
    const shaftH = 0.36 * hScale;
    b.cyl(0.052, 0.072, shaftH, seg, PAL.wallWhite, { x, y: y0 + 0.024, z });
    // Nervures verticales discrètes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.rod(
        x + Math.cos(a) * 0.088, y0 + 0.024, z + Math.sin(a) * 0.088,
        x + Math.cos(a) * 0.058, y0 + 0.024 + shaftH, z + Math.sin(a) * 0.058,
        0.009, 0.007, ARCH.concreteLight, { seg: 4 },
      );
    }
    // Cuve calice évasée
    const bowlY = y0 + 0.02 + shaftH;
    b.lathe([
      [0.054, 0],
      [0.105, 0.045],
      [0.165, 0.11],
      [0.17, 0.21],
      [0.155, 0.232],
      [0.008, 0.252],
    ], seg, PAL.wallWhite, { x, y: bowlY, z });
    b.cyl(0.172, 0.169, 0.03, seg, ARCH.hallBlue, { x, y: bowlY + 0.135, z });
    archRing(b, x, bowlY + 0.228, z, 0.156, 0.005, ARCH.aluminum, 'metal', seg);
    b.cyl(0.024, 0.028, 0.022, 8, ARCH.aluminum, { x, y: bowlY + 0.244, z }, 'metal');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  1. ÉNERGIE — Base modulaire dense + 3 niveaux + 5 variantes spécialisées
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Construit le plateau dense d'une station énergétique (bordure 0x7a655e,
   * cour centrale verte à fontaine, 6 secteurs dégagés au besoin via skipSectors).
   */
  function populateEnergieBase(b, rng, level = 2, opts = {}) {
    const skip = toSet(opts.skipSectors);
    b.hexRim(RIM.energie, YARD.energie);
    radialPaths(b, 0.22, 0.72, 0.038, 0xb4b3b8);

    // Cour centrale verte + fontaine bleue (signature visuelle energie_n2.webp)
    centralCourtyard(b, level === 1 ? 0.19 : 0.21, {
      trees: level === 1 ? 3 : 5,
      treeScale: 0.48,
      fountain: true,
    });

    // Secteur 0 (E) : Poste électrique extérieur / portique acier + pylône
    if (hasSector(skip, 0)) {
      const s = sectorPos(0, 0.49);
      if (level === 1) {
        switchgearBay(b, s.x, s.z, s.ry, Y0, 0.9);
        const py = sectorPos(0, 0.65, 0.14);
        pylon(b, py.x, py.z, 0.34, 0.2);
      } else {
        substationYard(b, s.x, s.z, level === 3 ? 0.36 : 0.32, 0.25, Y0, s.ry + Math.PI / 2);
        const py = sectorPos(0, 0.64, -0.18);
        pylon(b, py.x, py.z, 0.38, 0.35);
        if (level === 3) {
          const p2 = sectorPos(0, 0.44, -0.2);
          switchgearBay(b, p2.x, p2.z, s.ry, Y0, 0.65);
        }
      }
    }

    // Secteur 1 (SE) : Grappe dense de cuves cylindriques blanches/alu + véhicule
    if (hasSector(skip, 1)) {
      const s = sectorPos(1, 0.47);
      tankCluster(b, s.x, s.z, s.ry, level === 1 ? 2 : level === 2 ? 3 : 4, {
        padW: level === 3 ? 0.32 : 0.28,
        padD: 0.22,
        bandCol: ARCH.slateBlue,
      });
      if (level >= 2) {
        const vp = sectorPos(1, 0.64, 0.14);
        serviceVehicle(b, vp.x, vp.z, s.ry + Math.PI / 2, 'tanker', PAL.wallWhite);
      }
      const tr = sectorPos(1, 0.66, -0.17);
      ecoTree(b, tr.x, tr.z, 0.46, PAL.foliageOlive);
    }

    // Secteur 2 (SW) : Hall technique blanc à verrière + parking véhicules
    if (hasSector(skip, 2)) {
      const s = sectorPos(2, 0.44);
      if (level === 1) {
        techHall(b, s.x, s.z, 0.28, 0.15, 0.2, {
          ry: s.ry + Math.PI / 2, accentCol: ARCH.terracotta, corrugated: true, roofUnit: true,
        });
        const ch = sectorPos(2, 0.6, -0.14);
        b.cyl(0.032, 0.044, 0.42, 10, PAL.wallWhite, { x: ch.x, y: Y0, z: ch.z });
        b.cyl(0.035, 0.038, 0.045, 10, ARCH.terracotta, { x: ch.x, y: Y0 + 0.31, z: ch.z });
        smokePlume(b, ch.x, Y0 + 0.44, ch.z, 0.55, rng, 0.03, -0.02, 4);
      } else {
        techHall(b, s.x, s.z, 0.31, level === 3 ? 0.18 : 0.15, 0.2, {
          ry: s.ry + Math.PI / 2,
          accentCol: level === 3 ? ARCH.tealSteel : ARCH.copper,
          skylight: true,
          corrugated: true,
          solarRoof: level === 3,
          winMat: 'glass',
          winCol: ARCH.glassTint,
        });
        const pk = sectorPos(2, 0.63, 0.02);
        parkingLot(b, pk.x, pk.z, s.ry + Math.PI / 2, 3);
      }
    }

    // Secteur 3 (W) : Switchgear + unités de refroidissement + camion + haie
    if (hasSector(skip, 3)) {
      const s = sectorPos(3, 0.44, -0.08);
      chillerBank(b, s.x, s.z, s.ry + Math.PI / 2, level === 1 ? 2 : 3);
      const sw = sectorPos(3, 0.54, 0.14);
      switchgearBay(b, sw.x, sw.z, s.ry + Math.PI / 2, Y0, level === 1 ? 0.72 : 0.85);
      if (level >= 2) {
        const vp = sectorPos(3, 0.36, 0.19);
        serviceVehicle(b, vp.x, vp.z, s.ry, 'truck', ARCH.slateBlue);
      }
      const hg = sectorPos(3, 0.67, -0.08);
      hedgeRow(b, hg.x, hg.z, 0.22, s.ry + Math.PI / 2);
    }

    // Secteur 4 (NW) : Deuxième ferme de cuves blanches + abri + arbres
    if (hasSector(skip, 4)) {
      const s = sectorPos(4, 0.49);
      tankCluster(b, s.x, s.z, s.ry + Math.PI / 2, level === 1 ? 2 : level === 2 ? 4 : 4, {
        padW: 0.3,
        padD: 0.22,
        bandCol: ARCH.terracotta,
      });
      if (level >= 2) {
        const sh = sectorPos(4, 0.31, -0.18);
        techHall(b, sh.x, sh.z, 0.14, 0.09, 0.11, { ry: s.ry, accentCol: ARCH.safetyYellow, roofUnit: false });
      }
      const tr = sectorPos(4, 0.64, 0.18);
      ecoTree(b, tr.x, tr.z, 0.52, PAL.grassPark);
      const tr2 = sectorPos(4, 0.62, -0.19);
      shrub(b, tr2.x, tr2.z, 0.55);
    }

    // Secteur 5 (NE) : Blocs batteries (BESS) + poste de commande + pylône / parking
    if (hasSector(skip, 5)) {
      const s = sectorPos(5, 0.43);
      batteryBlock(b, s.x, s.z, 0.22, 0.082, 0.085, s.ry + Math.PI / 2);
      if (level >= 2) {
        const b2 = sectorPos(5, 0.55, 0.04);
        batteryBlock(b, b2.x, b2.z, 0.2, 0.082, 0.082, s.ry + Math.PI / 2);
        const py = sectorPos(5, 0.65, -0.15);
        pylon(b, py.x, py.z, 0.34, -0.4);
      }
      if (level === 3) {
        const th = sectorPos(5, 0.48, -0.2);
        techHall(b, th.x, th.z, 0.18, 0.13, 0.13, { ry: s.ry, accentCol: ARCH.slateBlue, skylight: true });
      }
      const pk = sectorPos(5, 0.63, 0.18);
      serviceVehicle(b, pk.x, pk.z, s.ry, 'van', ARCH.safetyYellow);
    }

    // Touches de haies / arbustes périmétriques discrets (niveau 2/3)
    if (level >= 2) {
      for (const sIdx of [0, 2, 4]) {
        if (!hasSector(skip, sIdx)) continue;
        const p = sectorPos(sIdx, 0.68, 0.19);
        shrub(b, p.x, p.z, 0.46, ARCH.shrub);
      }
    }
  }

  function buildEnergieN1(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    populateEnergieBase(b, rng, 1);
    return finish('energie_n1', b.build('energie_n1'), 0x8a8c8f, opts);
  }

  function buildEnergieN2(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    populateEnergieBase(b, rng, 2);
    return finish('energie_n2', b.build('energie_n2'), 0x82878c, opts);
  }

  function buildEnergieN3(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    populateEnergieBase(b, rng, 3);
    return finish('energie_n3', b.build('energie_n3'), 0x7c8678, opts);
  }

  function buildEnergieThermique(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base energie N2 complète, en libérant secteurs 2 (SW) et 5 (NE)
    populateEnergieBase(b, rng, 2, { skipSectors: [2, 5] });

    // Secteur 2 (SW) : Grande chaufferie brique/terracotta + tas de combustible + haute cheminée blanche
    const s2 = sectorPos(2, 0.48);
    techHall(b, s2.x, s2.z, 0.34, 0.2, 0.22, {
      ry: s2.ry + Math.PI / 2,
      wall: ARCH.brick,
      accentCol: ARCH.concreteMid,
      roofCol: ARCH.concreteDark,
      corrugated: true,
      winCol: PAL.windowWarm,
    });
    const ch1 = sectorPos(2, 0.54, -0.23);
    b.cyl(0.036, 0.052, 0.56, 12, PAL.wallWhite, { x: ch1.x, y: Y0, z: ch1.z });
    b.cyl(0.04, 0.044, 0.06, 12, ARCH.terracotta, { x: ch1.x, y: Y0 + 0.41, z: ch1.z });
    archRing(b, ch1.x, Y0 + 0.55, ch1.z, 0.038, 0.005, ARCH.steelDark, 'metal', 12);
    smokePlume(b, ch1.x, Y0 + 0.59, ch1.z, 0.85, rng, 0.045, -0.03, 5);
    const coal = sectorPos(2, 0.62, 0.2);
    b.cone(0.088, 0.088, 7, ARCH.coalDark, { x: coal.x, y: Y0, z: coal.z });
    b.cone(0.058, 0.058, 6, 0x4c4e56, { x: coal.x + 0.05, y: Y0, z: coal.z - 0.02 });

    // Secteur 5 (NE) : Unité thermique blanche/terracotta + cheminée rayée rouge/blanc + vapeur
    const s5 = sectorPos(5, 0.46);
    techHall(b, s5.x, s5.z, 0.3, 0.22, 0.2, {
      ry: s5.ry + Math.PI / 2,
      wall: PAL.wallWhite,
      accentCol: ARCH.terracotta,
      skylight: true,
      roofUnit: true,
    });
    const ch2 = sectorPos(5, 0.53, 0.21);
    b.cyl(0.034, 0.048, 0.58, 12, PAL.wallWhite, { x: ch2.x, y: Y0, z: ch2.z });
    for (let k = 0; k < 3; k++) {
      b.cyl(0.036 + (2 - k) * 0.003, 0.039 + (2 - k) * 0.003, 0.07, 12, PAL.indRed, {
        x: ch2.x, y: Y0 + 0.24 + k * 0.12, z: ch2.z,
      });
    }
    smokePlume(b, ch2.x, Y0 + 0.61, ch2.z, 0.82, rng, 0.04, -0.03, 5);

    return finish('energie_thermique', b.build('energie_thermique'), 0x808286, opts);
  }

  function buildEnergieEolien(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base energie N2 complète, en dégageant l'empreinte des 3 mâts d'éoliennes (secteurs 0, 2, 4)
    populateEnergieBase(b, rng, 2, { skipSectors: [0, 2, 4] });

    // On conserve aussi des équipements bas (poste switchgear, petits blocs batteries) dans les secteurs dégagés
    const sw = sectorPos(0, 0.36, -0.1);
    switchgearBay(b, sw.x, sw.z, sw.ry + Math.PI / 2, Y0, 0.72);
    const bt = sectorPos(2, 0.38, 0.08);
    batteryBlock(b, bt.x, bt.z, 0.18, 0.072, 0.072, bt.ry + Math.PI / 2);
    const tk = sectorPos(4, 0.36, -0.06);
    tankCluster(b, tk.x, tk.z, tk.ry, 2, { padW: 0.22, padD: 0.16, bandCol: ARCH.tealSteel });

    const group = b.build('energie_eolien_base');
    // 3 grandes éoliennes blanches épurées à rotors SÉPARÉS nommés 'rotor'
    const t0 = sectorPos(0, 0.5, 0.06); // (les pales tournent sans sortir de la case)
    const t2 = sectorPos(2, 0.545, -0.04);
    const t4 = sectorPos(4, 0.61, 0.04);
    group.add(
      buildWindTurbine(t0.x, t0.z, 0.64, 0.29, 0.25, rng, Y0),
      buildWindTurbine(t2.x, t2.z, 0.72, 0.31, 0.18, rng, Y0),
      buildWindTurbine(t4.x, t4.z, 0.68, 0.3, 0.34, rng, Y0),
    );
    return finish('energie_eolien', group, PAL.grass, opts);
  }

  function buildEnergieSolaire(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base energie N2 complète, en libérant secteurs 0 (E), 2 (SW) et 4 (NW) pour le solaire
    populateEnergieBase(b, rng, 2, { skipSectors: [0, 2, 4] });

    // Secteur 4 (NW) : Champ dense de panneaux solaires inclinés bleu cobalt + onduleur
    const s4 = sectorPos(4, 0.5);
    solarBank(b, s4.x, s4.z, 3, 4, s4.ry + Math.PI / 2, Y0, 0.96);
    const inv4 = sectorPos(4, 0.3, 0.02);
    batteryBlock(b, inv4.x, inv4.z, 0.15, 0.064, 0.066, s4.ry + Math.PI / 2);

    // Secteur 0 (E) : Deuxième champ dense de panneaux solaires + onduleur
    const s0 = sectorPos(0, 0.5);
    solarBank(b, s0.x, s0.z, 3, 4, s0.ry + Math.PI / 2, Y0, 0.96);
    const inv0 = sectorPos(0, 0.3, -0.02);
    batteryBlock(b, inv0.x, inv0.z, 0.15, 0.064, 0.066, s0.ry + Math.PI / 2);

    // Secteur 2 (SW) : Tour solaire concentratrice blanche avec récepteur laiton & couronne d'héliostats
    const s2 = sectorPos(2, 0.5);
    b.cyl(0.22, 0.23, 0.008, 16, ARCH.concreteLight, { x: s2.x, y: Y0, z: s2.z });
    b.cyl(0.036, 0.056, 0.48, 12, PAL.wallWhite, { x: s2.x, y: Y0 + 0.008, z: s2.z });
    b.cyl(0.044, 0.04, 0.08, 12, PAL.indDark, { x: s2.x, y: Y0 + 0.45, z: s2.z }, 'metal');
    b.cyl(0.046, 0.046, 0.028, 12, PAL.neonGold, { x: s2.x, y: Y0 + 0.478, z: s2.z }, 'neonGold');
    b.cone(0.048, 0.045, 12, ARCH.concreteLight, { x: s2.x, y: Y0 + 0.53, z: s2.z });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      solarPanel(
        b,
        s2.x + Math.cos(a) * 0.145,
        s2.z + Math.sin(a) * 0.145,
        0.072,
        0.046,
        -a + Math.PI / 2,
        Y0 + 0.008,
        0.42,
      );
    }

    return finish('energie_solaire', b.build('energie_solaire'), PAL.sand, opts);
  }

  function buildEnergieNucleaire(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base energie N3 complète, en libérant secteurs 1 (SE), 3 (W) et 5 (NE)
    populateEnergieBase(b, rng, 3, { skipSectors: [1, 3, 5] });

    // Deux tours hyperboliques de refroidissement en béton avec vapeur douce
    const t1 = sectorPos(3, 0.5);
    coolingTower(b, t1.x, t1.z, 0.175, 0.112, 0.132, 0.62, {
      y: Y0,
      bandCol: ARCH.slateBlue,
    });
    smokePlume(b, t1.x, Y0 + 0.64, t1.z, 0.85, rng, 0.045, -0.03, 6);

    const t2 = sectorPos(1, 0.5);
    coolingTower(b, t2.x, t2.z, 0.17, 0.11, 0.13, 0.6, {
      y: Y0,
      bandCol: ARCH.slateBlue,
    });
    smokePlume(b, t2.x, Y0 + 0.62, t2.z, 0.82, rng, 0.04, -0.03, 5);

    // Secteur 5 (NE) : Dôme de confinement du réacteur en béton blanc + hall turbine bleu/blanc
    const rx = sectorPos(5, 0.54, 0.08);
    b.cyl(0.145, 0.155, 0.16, 18, PAL.wallWhite, { x: rx.x, y: Y0, z: rx.z });
    b.ball(0.142, 0xedeae3, { x: rx.x, y: Y0 + 0.155, z: rx.z, sy: 0.84, detail: 2 });
    archRing(b, rx.x, Y0 + 0.155, rx.z, 0.148, 0.006, ARCH.concreteMid, 'solid', 18);
    archRing(b, rx.x, Y0 + 0.06, rx.z, 0.154, 0.005, ARCH.slateBlue, 'solid', 18);

    const th = sectorPos(5, 0.43, -0.18);
    techHall(b, th.x, th.z, 0.24, 0.14, 0.15, {
      ry: th.ry,
      roofCol: ARCH.hallBlue,
      accentCol: ARCH.slateBlue,
      skylight: false,
      winCol: ARCH.glassTint,
      winMat: 'glass',
    });
    pipe(b, rx.x, Y0 + 0.1, rx.z, th.x, Y0 + 0.1, th.z, 0.016, ARCH.aluminum, 'metal', false);

    return finish('energie_nucleaire', b.build('energie_nucleaire'), 0x7d868c, opts);
  }

  function buildEnergieFusion(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base energie N3 complète, en libérant secteur 4 (NW) pour le tokamak type ITER
    populateEnergieBase(b, rng, 3, { skipSectors: [4] });

    // Complexe tokamak contemporain réaliste (béton blanc, dôme verrière acier, 0 néon violet !)
    const s4 = sectorPos(4, 0.47);
    const cx = s4.x;
    const cz = s4.z;
    b.cyl(0.24, 0.255, 0.016, 20, ARCH.concreteMid, { x: cx, y: Y0, z: cz });
    b.cyl(0.205, 0.215, 0.18, 20, PAL.wallWhite, { x: cx, y: Y0 + 0.016, z: cz });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.box(0.016, 0.175, 0.02, ARCH.concreteMid, {
        x: cx + Math.cos(a) * 0.21, y: Y0 + 0.016, z: cz + Math.sin(a) * 0.21, ry: -a,
      });
    }
    archRing(b, cx, Y0 + 0.085, cz, 0.216, 0.007, ARCH.slateBlue, 'metal', 20);
    archRing(b, cx, Y0 + 0.185, cz, 0.212, 0.008, ARCH.tealSteel, 'metal', 20);
    archRing(b, cx, Y0 + 0.204, cz, 0.208, 0.008, PAL.wallWhite, 'solid', 20);
    // Cryostat intérieur alu visible sous la verrière
    b.cyl(0.125, 0.132, 0.14, 14, ARCH.aluminum, { x: cx, y: Y0 + 0.024, z: cz }, 'metal');
    archRing(b, cx, Y0 + 0.125, cz, 0.134, 0.008, ARCH.slateBlue, 'metal', 16);
    // Dôme verrière vitrée avec nervures acier
    hemi(b, 0.195, ARCH.glassTint, { x: cx, y: Y0 + 0.2, z: cz, sy: 0.5, segW: 16, segH: 7 }, 'glass');
    for (let i = 0; i < 4; i++) {
      b.torus(0.198, 0.006, 5, 16, ARCH.aluminum, {
        x: cx, y: Y0 + 0.2, z: cz, ry: (i / 4) * Math.PI, sy: 0.5, arc: Math.PI,
      }, 'metal');
    }
    b.cyl(0.036, 0.044, 0.026, 10, ARCH.slateBlue, { x: cx, y: Y0 + 0.292, z: cz }, 'metal');
    // Petite aile diagnostic & refroidisseurs cryo accolés
    const wing = sectorPos(4, 0.64, -0.18);
    techHall(b, wing.x, wing.z, 0.16, 0.13, 0.12, {
      ry: wing.ry, accentCol: ARCH.tealSteel, greenRoof: true, winCol: ARCH.glassTint, winMat: 'glass',
    });
    const cryo = sectorPos(4, 0.62, 0.2);
    storageTank(b, cryo.x, cryo.z, 0.048, 0.14, {
      y: Y0, seg: 10, col: ARCH.aluminum, matKey: 'metal', bandCol: ARCH.tealSteel, vent: true,
    });
    pipe(b, cryo.x, Y0 + 0.09, cryo.z, cx, Y0 + 0.1, cz, 0.014, ARCH.aluminum, 'metal');

    return finish('energie_fusion', b.build('energie_fusion'), ARCH.lawn, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  2. AQUEDUC — Bordure bleu pierre (0x5b8fa6), château d'eau central & bassins
  // ═══════════════════════════════════════════════════════════════════════════

  function buildAqueducN1(seed = 1, opts = {}) {
    const _rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.aqueduc, YARD.aqueduc);
    radialPaths(b, 0.23, 0.72, 0.036, 0xb2bcc4);

    // Îlot vert central + château d'eau blanc
    centralCourtyard(b, 0.22, { fountain: false, trees: 2, treeScale: 0.48 });
    waterTowerChalice(b, 0, 0, 0.85, Y0 + 0.014, { seg: 14 });

    // Bassins circulaires turquoise & pavillon de pompage
    const s0 = sectorPos(0, 0.46);
    miniBasin(b, s0.x, s0.z, 0.12, 0.056, { bridge: true, bridgeRy: 0.3 });
    const s2 = sectorPos(2, 0.46);
    miniBasin(b, s2.x, s2.z, 0.11, 0.054, { bridge: false });
    const s4 = sectorPos(4, 0.48);
    techHall(b, s4.x, s4.z, 0.24, 0.13, 0.16, {
      ry: s4.ry + Math.PI / 2, roofCol: ARCH.hallBlue, accentCol: ARCH.slateBlue, winCol: ARCH.glassTint, winMat: 'glass',
    });
    const s1 = sectorPos(1, 0.46);
    storageTank(b, s1.x, s1.z, 0.082, 0.16, { y: Y0, seg: 12, bandCol: ARCH.hallBlue, vent: true });
    pipe(b, 0, Y0 + 0.1, 0, s0.x, Y0 + 0.08, s0.z, 0.016, ARCH.copper, 'metal');
    pipe(b, 0, Y0 + 0.1, 0, s4.x, Y0 + 0.09, s4.z, 0.014, ARCH.aluminum, 'metal');

    const t3 = sectorPos(3, 0.5);
    ecoTree(b, t3.x, t3.z, 0.62, PAL.foliageOlive);
    const sh5 = sectorPos(5, 0.48);
    shrub(b, sh5.x, sh5.z, 0.58);
    return finish('aqueduc_n1', b.build('aqueduc_n1'), PAL.grass, opts);
  }

  function buildAqueducN2(seed = 1, opts = {}) {
    const _rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.aqueduc, YARD.aqueduc);
    radialPaths(b, 0.23, 0.72, 0.036, 0xb2bcc4);

    // Îlot vert central + grand château d'eau calice blanc (signature aqueduc_n2.webp)
    centralCourtyard(b, 0.23, { fountain: false, trees: 3, treeScale: 0.46 });
    waterTowerChalice(b, 0, 0, 1.0, Y0 + 0.014, { seg: 16 });

    // Grappes denses de bassins circulaires turquoise avec ponts fins
    const basinCoords = [
      [0, 0.43, -0.09, 0.082], [0, 0.57, 0.08, 0.075],
      [1, 0.46, -0.08, 0.08],
      [3, 0.42, 0.06, 0.082], [3, 0.58, -0.08, 0.072],
      [4, 0.46, 0.08, 0.08],
    ];
    for (const [si, d, lat, r] of basinCoords) {
      const bp = sectorPos(si, d, lat);
      miniBasin(b, bp.x, bp.z, r, 0.052, { bridge: r >= 0.08, bridgeRy: si * 0.5 });
    }

    // Pavillon de pompage bleu/blanc (NE) + station secondaire (SW)
    const p5 = sectorPos(5, 0.49);
    techHall(b, p5.x, p5.z, 0.27, 0.14, 0.18, {
      ry: p5.ry + Math.PI / 2, roofCol: ARCH.hallBlue, accentCol: ARCH.slateBlue, skylight: false, winCol: ARCH.glassTint, winMat: 'glass',
    });
    const p2 = sectorPos(2, 0.52, -0.06);
    techHall(b, p2.x, p2.z, 0.2, 0.11, 0.14, {
      ry: p2.ry + Math.PI / 2, roofCol: ARCH.slateBlue, accentCol: ARCH.hallBlue,
    });

    // Conduites bleues/acier sur tréteaux (SW)
    const pr1 = sectorPos(2, 0.36, 0.14);
    const pr2 = sectorPos(2, 0.64, 0.14);
    pipe(b, pr1.x, Y0 + 0.065, pr1.z, pr2.x, Y0 + 0.065, pr2.z, 0.014, ARCH.hallBlue, 'metal', true);
    pipe(b, pr1.x, Y0 + 0.095, pr1.z, pr2.x, Y0 + 0.095, pr2.z, 0.012, ARCH.aluminum, 'metal', true);

    // Grappes de réservoirs blancs
    const tk1 = sectorPos(1, 0.54, 0.12);
    tankCluster(b, tk1.x, tk1.z, tk1.ry, 2, { padW: 0.22, padD: 0.14, bandCol: ARCH.hallBlue, mixAlu: false });
    const tk4 = sectorPos(4, 0.54, -0.14);
    storageTank(b, tk4.x, tk4.z, 0.062, 0.15, { y: Y0, seg: 10, bandCol: ARCH.hallBlue });
    const tk5 = sectorPos(5, 0.62, -0.18);
    storageTank(b, tk5.x, tk5.z, 0.056, 0.14, { y: Y0, seg: 10, bandCol: ARCH.slateBlue });

    // Véhicule & arbres paysagers
    const pk = sectorPos(3, 0.44, -0.18);
    serviceVehicle(b, pk.x, pk.z, pk.ry, 'van', PAL.wallWhite);
    for (const [si, d, lat] of [[0, 0.66, -0.16], [1, 0.66, -0.16], [4, 0.67, 0.14], [5, 0.66, 0.16]]) {
      const tp = sectorPos(si, d, lat);
      ecoTree(b, tp.x, tp.z, 0.5, si % 2 === 0 ? PAL.foliageOlive : PAL.grassPark);
    }
    return finish('aqueduc_n2', b.build('aqueduc_n2'), ARCH.lawn, opts);
  }

  function buildAqueducN3(seed = 1, opts = {}) {
    const _rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.aqueduc, YARD.aqueduc);
    radialPaths(b, 0.24, 0.72, 0.036, 0xb2bcc4);

    // Grand îlot vert central + château d'eau monumental
    centralCourtyard(b, 0.23, { fountain: false, trees: 4, treeScale: 0.46 });
    waterTowerChalice(b, 0, 0, 1.08, Y0 + 0.014, { seg: 18 });

    // Aqueduc architectural blanc à arches le long du bord arrière (NW -> NE)
    const archPts = [];
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 1.18 + (i / 4) * Math.PI * 0.64;
      const px = Math.cos(a) * 0.58;
      const pz = Math.sin(a) * 0.58;
      archPts.push([px, pz, a]);
      b.box(0.068, 0.03, 0.068, ARCH.concreteMid, { x: px, y: Y0, z: pz, ry: -a });
      b.box(0.056, 0.34, 0.056, PAL.wallWhite, { x: px, y: Y0 + 0.028, z: pz, ry: -a });
      b.box(0.068, 0.02, 0.068, ARCH.concreteLight, { x: px, y: Y0 + 0.355, z: pz, ry: -a });
      if (i > 0) {
        const [ox, oz] = archPts[i - 1];
        const mx = (px + ox) * 0.5;
        const mz = (pz + oz) * 0.5;
        const len = Math.hypot(px - ox, pz - oz);
        const ry = Math.atan2(px - ox, pz - oz);
        b.box(0.098, 0.06, len + 0.04, PAL.wallWhite, { x: mx, y: Y0 + 0.355, z: mz, ry });
        b.box(0.06, 0.016, len + 0.03, PAL.waterShallow, { x: mx, y: Y0 + 0.405, z: mz, ry }, 'water');
        b.torus(len * 0.43, 0.019, 5, 12, ARCH.concreteLight, {
          x: mx, y: Y0 + 0.28, z: mz, ry: ry + Math.PI / 2, arc: Math.PI,
        });
      }
    }

    // 8 petits bassins circulaires turquoise répartis proprement
    const basins = [
      [0, 0.44, -0.06, 0.088], [0, 0.6, 0.1, 0.072],
      [1, 0.44, -0.08, 0.085], [1, 0.6, 0.08, 0.072],
      [2, 0.44, -0.08, 0.082],
      [3, 0.44, 0.07, 0.088], [3, 0.6, -0.08, 0.072],
      [3, 0.34, -0.18, 0.068],
    ];
    for (const [si, d, lat, r] of basins) {
      const bp = sectorPos(si, d, lat);
      miniBasin(b, bp.x, bp.z, r, 0.054, { bridge: r >= 0.082, bridgeRy: si * 0.45 });
    }

    // Deux pavillons de pompage bleus/blancs symétriques + cuves blanches
    const p1 = sectorPos(2, 0.56, 0.1);
    techHall(b, p1.x, p1.z, 0.25, 0.14, 0.16, {
      ry: p1.ry + Math.PI / 2, roofCol: ARCH.hallBlue, accentCol: ARCH.slateBlue, winCol: ARCH.glassTint, winMat: 'glass',
    });
    const p2 = sectorPos(0, 0.49, 0.14);
    techHall(b, p2.x, p2.z, 0.2, 0.12, 0.14, {
      ry: p2.ry, roofCol: ARCH.slateBlue, accentCol: ARCH.hallBlue,
    });

    const tkL = sectorPos(2, 0.4, -0.16);
    storageTank(b, tkL.x, tkL.z, 0.078, 0.2, { y: Y0, seg: 12, bandCol: ARCH.hallBlue, vent: true });
    const tkR = sectorPos(1, 0.49, 0.15);
    storageTank(b, tkR.x, tkR.z, 0.078, 0.2, { y: Y0, seg: 12, bandCol: ARCH.hallBlue, vent: true });
    pipe(b, tkL.x, Y0 + 0.1, tkL.z, 0, Y0 + 0.12, 0, 0.016, ARCH.copper, 'metal');
    pipe(b, tkR.x, Y0 + 0.1, tkR.z, 0, Y0 + 0.12, 0, 0.016, ARCH.aluminum, 'metal');

    // Parking & arbres paysagers
    const pk = sectorPos(3, 0.56, 0.18);
    parkingLot(b, pk.x, pk.z, pk.ry, 2);
    for (const [si, d, lat] of [[0, 0.66, -0.16], [2, 0.67, -0.16], [1, 0.66, -0.14], [3, 0.66, 0.02]]) {
      const tp = sectorPos(si, d, lat);
      ecoTree(b, tp.x, tp.z, 0.5, PAL.foliageOlive);
    }
    return finish('aqueduc_n3', b.build('aqueduc_n3'), ARCH.lawn, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  3. DESSALEMENT — Bordure bleu-gris côtier (0x4c8ea3), RO, bassins & palmiers
  // ═══════════════════════════════════════════════════════════════════════════

  function buildDessalementN1(seed = 1, opts = {}) {
    const _rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.dessalement, YARD.dessalement);

    techHall(b, -0.14, -0.14, 0.42, 0.18, 0.24, {
      ry: 0, roofCol: ARCH.hallBlue, accentCol: ARCH.tealSteel, corrugated: true, roofUnit: true,
    });
    roRack(b, 0.08, 0.22, 0, 3, 0.24, Y0);
    basin(b, 0.34, -0.06, 0.16, 0.064, { y: Y0, waterCol: PAL.waterShallow, waterCenter: 0x76d9e6, foamRing: true });
    miniBasin(b, -0.34, 0.24, 0.11, 0.052, { bridge: false });
    storageTank(b, -0.44, -0.16, 0.078, 0.16, { y: Y0, seg: 12, bandCol: ARCH.hallBlue, vent: true });
    pipe(b, 0.08, Y0 + 0.07, -0.02, 0.08, Y0 + 0.07, 0.14, 0.015, ARCH.aluminum, 'metal');
    pipe(b, 0.22, Y0 + 0.06, 0.18, 0.32, Y0 + 0.06, 0.06, 0.015, ARCH.copper, 'metal');
    b.palm(-0.46, 0.36, 0.56, { y: Y0 });
    b.palm(0.46, 0.3, 0.52, { y: Y0 });
    return finish('dessalement_n1', b.build('dessalement_n1'), PAL.sand, opts);
  }

  function buildDessalementN2(seed = 1, opts = {}) {
    const _rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.dessalement, YARD.dessalement);

    // Canal de prise d'eau marine encastré proprement DANS la dalle
    b.box(0.68, 0.026, 0.14, ARCH.concreteMid, { x: 0, y: Y0, z: 0.49 });
    b.box(0.64, 0.012, 0.105, ARCH.waterDeep, { x: 0, y: Y0 + 0.018, z: 0.49 }, 'water');
    b.box(0.11, 0.065, 0.11, PAL.wallWhite, { x: -0.22, y: Y0, z: 0.49 });
    b.box(0.118, 0.012, 0.118, ARCH.hallBlue, { x: -0.22, y: Y0 + 0.065, z: 0.49 });

    // Grand hall central d'osmose inverse à toit bleu cobalt (signature dessalement_n2.webp)
    techHall(b, -0.02, -0.08, 0.44, 0.18, 0.22, {
      ry: 0, roofCol: ARCH.hallBlue, accentCol: ARCH.tealSteel, corrugated: true, winCol: ARCH.glassTint, winMat: 'glass',
    });

    // Banc proéminent de membranes RO horizontales blanches devant le hall
    roRack(b, -0.06, 0.2, 0, 5, 0.28, Y0);

    // Deux cuves verticales blanches d'eau potable à droite du banc RO
    storageTank(b, 0.22, 0.16, 0.062, 0.16, { y: Y0, seg: 10, bandCol: ARCH.hallBlue, vent: true });
    storageTank(b, 0.22, 0.02, 0.056, 0.14, { y: Y0, seg: 10, bandCol: ARCH.slateBlue });

    // Tuyauterie saumure cuivre & alimentation alu
    pipe(b, 0.1, Y0 + 0.06, 0.22, 0.22, Y0 + 0.06, 0.22, 0.013, ARCH.copper, 'metal');
    pipe(b, -0.2, Y0 + 0.06, 0.42, -0.08, Y0 + 0.06, 0.26, 0.015, ARCH.aluminum, 'metal', true);

    // Grappes latérales de bassins circulaires de pré-filtration turquoise
    const basins = [
      [-0.44, -0.04, 0.088], [-0.46, 0.14, 0.072],
      [0.44, -0.08, 0.088], [0.46, 0.12, 0.072],
      [-0.14, -0.4, 0.082], [0.06, -0.4, 0.076],
    ];
    for (const [bx, bz, r] of basins) {
      miniBasin(b, bx, bz, r, 0.048, { bridge: r >= 0.082, bridgeRy: 0.4 });
    }

    // Petits cabanons de pompage à l'arrière & tuyaux bleus
    techHall(b, 0.3, -0.34, 0.18, 0.1, 0.13, { ry: -0.3, roofCol: ARCH.slateBlue, accentCol: ARCH.hallBlue });
    techHall(b, -0.36, -0.3, 0.16, 0.1, 0.12, { ry: 0.25, roofCol: ARCH.hallBlue });
    pipe(b, -0.3, Y0 + 0.06, -0.24, -0.18, Y0 + 0.06, -0.18, 0.013, ARCH.hallBlue, 'metal');

    // Véhicules de service & palmiers côtiers
    serviceVehicle(b, 0.36, 0.3, 0.25, 'van', PAL.wallWhite);
    b.palm(-0.56, 0.32, 0.56, { y: Y0 });
    b.palm(0.56, 0.28, 0.54, { y: Y0 });
    b.palm(-0.34, -0.5, 0.48, { y: Y0 });
    return finish('dessalement_n2', b.build('dessalement_n2'), 0xb8c0bd, opts);
  }

  function buildDessalementN3(seed = 1, opts = {}) {
    const _rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.dessalement, YARD.dessalement);

    // Canal de prise d'eau marine encastré proprement (arrière NW-NE)
    b.box(0.76, 0.028, 0.15, ARCH.concreteMid, { x: 0, y: Y0, z: -0.46 });
    b.box(0.72, 0.012, 0.11, ARCH.waterDeep, { x: 0, y: Y0 + 0.02, z: -0.46 }, 'water');
    for (let i = -2; i <= 2; i++) {
      b.box(0.006, 0.03, 0.115, ARCH.steelDark, { x: -0.2 + i * 0.018, y: Y0 + 0.014, z: -0.46 }, 'metal');
    }
    b.box(0.12, 0.072, 0.12, PAL.wallWhite, { x: 0.24, y: Y0, z: -0.46 });
    b.box(0.128, 0.012, 0.128, ARCH.hallBlue, { x: 0.24, y: Y0 + 0.072, z: -0.46 });

    // Double hall moderne de dessalement avec verrières bleutées
    techHall(b, -0.06, -0.1, 0.48, 0.19, 0.24, {
      ry: 0, roofCol: ARCH.hallBlue, accentCol: ARCH.tealSteel, skylight: true, corrugated: true, winCol: ARCH.glassTint, winMat: 'glass',
    });
    techHall(b, 0.34, -0.18, 0.2, 0.13, 0.18, {
      ry: 0, roofCol: ARCH.slateBlue, accentCol: ARCH.hallBlue, solarRoof: true,
    });

    // Double batterie horizontale de membranes RO
    roRack(b, -0.14, 0.22, 0, 5, 0.26, Y0);
    roRack(b, 0.22, 0.22, 0, 4, 0.22, Y0);

    // 3 cuves blanches / aluminium de stockage eau potable
    storageTank(b, -0.46, 0.16, 0.062, 0.18, { y: Y0, seg: 10, bandCol: ARCH.hallBlue, vent: true });
    storageTank(b, -0.48, -0.02, 0.056, 0.15, { y: Y0, seg: 10, col: ARCH.aluminum, matKey: 'metal', bandCol: ARCH.slateBlue });
    storageTank(b, 0.48, 0.16, 0.058, 0.16, { y: Y0, seg: 10, bandCol: ARCH.hallBlue, vent: true });

    // Grappe de bassins circulaires de filtration
    const basins = [
      [-0.44, -0.22, 0.078], [0.46, -0.01, 0.078],
      [-0.24, 0.46, 0.088], [0.02, 0.46, 0.082],
      [0.24, 0.44, 0.074],
    ];
    for (const [bx, bz, r] of basins) {
      miniBasin(b, bx, bz, r, 0.05, { bridge: r >= 0.08, bridgeRy: 0.35 });
    }

    // Collecteurs acier & cuivre
    pipe(b, 0.24, Y0 + 0.06, -0.38, 0.12, Y0 + 0.07, -0.22, 0.016, ARCH.aluminum, 'metal', true);
    pipe(b, -0.02, Y0 + 0.06, 0.22, 0.1, Y0 + 0.06, 0.22, 0.014, ARCH.copper, 'metal');

    // Parking & palmiers côtiers
    parkingLot(b, 0.44, 0.35, -0.2, 2);
    b.palm(-0.56, 0.34, 0.6, { y: Y0 });
    b.palm(-0.42, 0.46, 0.5, { y: Y0 });
    b.palm(0.56, 0.08, 0.55, { y: Y0 });
    b.palm(-0.52, -0.36, 0.5, { y: Y0 });
    return finish('dessalement_n3', b.build('dessalement_n3'), 0xb8c6c8, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  4. ÉPURATION — Bordure sauge-sarcelle (0x568a78), clarificateurs & roseaux
  // ═══════════════════════════════════════════════════════════════════════════

  function buildEpurationN1(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.epuration, YARD.epuration);
    radialPaths(b, 0.2, 0.7, 0.034, 0xb2bab8);

    basin(b, -0.2, -0.1, 0.21, 0.068, { y: Y0, bridge: true, bridgeRy: 0.4, waterCol: ARCH.waterReal, foamRing: true });
    basin(b, 0.22, 0.08, 0.19, 0.068, { y: Y0, bridge: true, bridgeRy: -0.5, waterCol: 0x3b8090 });
    reedBed(b, -0.12, 0.32, 0.24, 0.15, 0.1, rng, Y0);
    techHall(b, 0.24, -0.28, 0.28, 0.13, 0.16, {
      ry: 0, roofCol: ARCH.hallTeal, accentCol: ARCH.sedumDark, greenRoof: true, winCol: ARCH.glassTint, winMat: 'glass',
    });
    miniBasin(b, -0.46, 0.16, 0.078, 0.048, { bridge: true });
    pipe(b, 0, Y0 + 0.06, -0.02, 0.04, Y0 + 0.06, 0.04, 0.014, ARCH.aluminum, 'metal');
    ecoTree(b, -0.44, -0.28, 0.56, PAL.foliageOlive);
    ecoTree(b, 0.48, -0.1, 0.52, PAL.grassPark);
    shrub(b, 0.24, 0.38, 0.55);
    return finish('epuration_n1', b.build('epuration_n1'), PAL.grass, opts);
  }

  function buildEpurationN2(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.epuration, YARD.epuration);
    radialPaths(b, 0.2, 0.72, 0.036, 0xb2bab8);

    // Paire centrale de grands clarificateurs béton à ponts racleurs (signature epuration_n2.webp)
    basin(b, -0.14, -0.14, 0.185, 0.07, {
      y: Y0, bridge: true, bridgeRy: 0.55, waterCol: ARCH.waterReed, waterCenter: 0x6ea394, foamRing: true,
    });
    basin(b, 0.17, 0.02, 0.165, 0.07, {
      y: Y0, bridge: true, bridgeRy: -0.45, waterCol: ARCH.waterReed, waterCenter: 0x6ea394,
    });
    // Petit îlot vert / fontaine entre les bassins
    b.cyl(0.055, 0.06, 0.012, 10, ARCH.lawnBright, { x: 0.0, y: Y0, z: 0.16 });
    b.cyl(0.03, 0.034, 0.016, 10, PAL.waterShallow, { x: 0.0, y: Y0 + 0.008, z: 0.16 }, 'water');

    // Lit de roseaux filtrant naturel (phytoépuration)
    reedBed(b, -0.22, 0.24, 0.28, 0.15, 0.15, rng, Y0);

    // Digesteur ovoïde / cylindrique blanc en béton
    storageTank(b, 0.08, 0.34, 0.095, 0.18, {
      y: Y0, seg: 14, col: PAL.wallWhite, capCol: ARCH.concreteLight, bandCol: ARCH.sedumDark, vent: true,
    });

    // Bâtiment laboratoire / contrôle à toit sarcelle-vert
    techHall(b, -0.02, 0.5, 0.26, 0.13, 0.15, {
      ry: 0, roofCol: ARCH.hallTeal, accentCol: ARCH.sedumDark, winCol: ARCH.glassTint, winMat: 'glass',
    });

    // Tertre végétalisé avec 2 bassins de lagunage (E/NE)
    b.cyl(0.18, 0.22, 0.042, 7, ARCH.lawn, { x: 0.45, y: Y0, z: -0.2 });
    miniBasin(b, 0.41, -0.22, 0.068, 0.028, { y: Y0 + 0.04, waterCol: ARCH.waterReed, waterCenter: 0x6ea394 });
    miniBasin(b, 0.51, -0.14, 0.062, 0.028, { y: Y0 + 0.04, waterCol: ARCH.waterReed, waterCenter: 0x6ea394 });

    // Grappes périphériques de petits clarificateurs & cuves blanches
    const extras = [
      [-0.46, -0.14, 0.072], [-0.48, 0.06, 0.072],
      [0.14, -0.44, 0.072], [-0.08, -0.48, 0.072],
      [0.44, 0.18, 0.072], [0.46, 0.36, 0.068],
    ];
    for (const [bx, bz, r] of extras) {
      miniBasin(b, bx, bz, r, 0.046, { bridge: true, bridgeRy: bx + bz });
    }
    storageTank(b, -0.44, -0.34, 0.056, 0.14, { y: Y0, seg: 10, bandCol: ARCH.hallTeal });
    storageTank(b, 0.32, -0.44, 0.054, 0.13, { y: Y0, seg: 10, bandCol: ARCH.sedumDark });

    // Parkings & arbres
    parkingLot(b, 0.28, 0.52, 0, 2);
    parkingLot(b, -0.44, 0.34, 0.45, 2);
    ecoTree(b, -0.28, -0.46, 0.52, PAL.foliageOlive);
    ecoTree(b, 0.56, -0.02, 0.5, PAL.grassPark);
    shrub(b, -0.18, 0.46, 0.52);
    return finish('epuration_n2', b.build('epuration_n2'), ARCH.lawn, opts);
  }

  function buildEpurationN3(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    b.hexRim(RIM.epuration, YARD.epuration);
    radialPaths(b, 0.21, 0.72, 0.036, 0xb2bab8);

    // 3 grands clarificateurs béton avec ponts racleurs acier
    basin(b, -0.18, -0.08, 0.185, 0.072, {
      y: Y0, bridge: true, bridgeRy: 0.48, waterCol: ARCH.waterReal, foamRing: true,
    });
    basin(b, 0.2, -0.22, 0.155, 0.07, {
      y: Y0, bridge: true, bridgeRy: -0.6, waterCol: ARCH.waterReed, waterCenter: 0x6ea394,
    });
    basin(b, 0.22, 0.16, 0.145, 0.068, {
      y: Y0, bridge: true, bridgeRy: 0.25, waterCol: 0x4b99ab,
    });

    // Deux grands bacs plantés de roseaux (phytoépuration étagée)
    reedBed(b, -0.22, 0.26, 0.28, 0.16, 0.08, rng, Y0);
    reedBed(b, -0.04, -0.44, 0.26, 0.14, 0.12, rng, Y0);

    // Serre architecturale vitrée abritant la végétation filtrante
    b.box(0.22, 0.082, 0.15, ARCH.glassTint, { x: -0.22, y: Y0, z: 0.48 }, 'glass');
    b.gable(0.234, 0.06, 0.16, ARCH.glassTint, { x: -0.22, y: Y0 + 0.082, z: 0.48 }, 'glass');
    for (const dx of [-0.11, 0, 0.11]) {
      b.box(0.008, 0.085, 0.162, PAL.wallWhite, { x: -0.22 + dx, y: Y0, z: 0.48 });
    }
    b.ball(0.04, PAL.grassPark, { x: -0.26, y: Y0 + 0.04, z: 0.48, sy: 0.7, detail: 0 }, 'foliage');
    b.ball(0.036, ARCH.sedumLight, { x: -0.18, y: Y0 + 0.038, z: 0.48, sy: 0.68, detail: 0 }, 'foliage');

    // Twin digesteurs béton à dômes vert-mousse + laboratoire vitré à toit sedum
    storageTank(b, 0.48, -0.1, 0.072, 0.16, { y: Y0, seg: 12, capCol: ARCH.sedumDark, bandCol: ARCH.sedumDark, vent: true });
    storageTank(b, 0.46, 0.08, 0.064, 0.14, { y: Y0, seg: 12, capCol: ARCH.sedumDark, bandCol: ARCH.hallTeal, vent: true });
    techHall(b, 0.08, 0.48, 0.25, 0.13, 0.15, {
      ry: 0, roofCol: ARCH.hallTeal, greenRoof: true, winCol: ARCH.glassTint, winMat: 'glass',
    });

    // Petits clarificateurs périphériques
    for (const [bx, bz, r] of [[-0.48, -0.12, 0.07], [-0.46, 0.08, 0.07], [-0.34, -0.36, 0.068], [0.34, -0.42, 0.068]]) {
      miniBasin(b, bx, bz, r, 0.046, { bridge: true, bridgeRy: bx });
    }
    parkingLot(b, 0.36, 0.44, -0.2, 2);
    pipe(b, 0.0, Y0 + 0.06, -0.14, 0.06, Y0 + 0.06, -0.18, 0.014, ARCH.aluminum, 'metal');
    pipe(b, 0.34, Y0 + 0.07, 0.06, 0.42, Y0 + 0.07, 0.06, 0.013, ARCH.copper, 'metal');

    ecoTree(b, -0.48, 0.28, 0.56, PAL.foliageOlive);
    ecoTree(b, 0.52, -0.3, 0.52, PAL.grassPark);
    shrub(b, 0.54, 0.24, 0.5);
    shrub(b, -0.44, -0.28, 0.48);
    return finish('epuration_n3', b.build('epuration_n3'), ARCH.lawn, opts);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  5. DÉCHETS — Base modulaire dense + 3 niveaux + 4 variantes spécialisées
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Construit le plateau dense d'un pôle déchets (bordure 0x8c7b5c,
   * cour centrale verte à fontaine, 6 secteurs dégagés au besoin via skipSectors).
   */
  function populateDechetsBase(b, rng, level = 2, opts = {}) {
    const skip = toSet(opts.skipSectors);
    b.hexRim(RIM.dechets, YARD.dechets);
    radialPaths(b, 0.22, 0.72, 0.036, 0xb4b3b0);

    // Cour centrale verte + fontaine bleue (signature dechets_n2.webp)
    centralCourtyard(b, level === 1 ? 0.19 : 0.2, {
      trees: level === 1 ? 3 : 5,
      treeScale: 0.46,
      fountain: true,
    });

    // Secteur 0 (E) : Baie de transfert à toit sarcelle + camion benne
    if (hasSector(skip, 0)) {
      const s = sectorPos(0, 0.52);
      techHall(b, s.x, s.z, 0.22, 0.12, 0.15, {
        ry: s.ry + Math.PI / 2, roofCol: ARCH.hallTeal, accentCol: ARCH.sedumDark, corrugated: true,
      });
      const tr = sectorPos(0, 0.34, 0.1);
      serviceVehicle(b, tr.x, tr.z, s.ry + Math.PI / 2, 'dump', ARCH.hallTeal);
      const t = sectorPos(0, 0.65, -0.16);
      ecoTree(b, t.x, t.z, 0.48, PAL.foliageOlive);
    }

    // Secteur 1 (SE) : Hall de tri principal à toit bleu + convoyeur caréné + bennes
    if (hasSector(skip, 1)) {
      const s = sectorPos(1, 0.49);
      if (level === 1) {
        containerRow(b, s.x, s.z, s.ry + Math.PI / 2, [PAL.roofBlue, PAL.indYellow, PAL.ecoGreen]);
      } else {
        techHall(b, s.x, s.z, 0.3, 0.15, 0.2, {
          ry: s.ry + Math.PI / 2,
          roofCol: ARCH.hallBlue,
          accentCol: ARCH.slateBlue,
          solarRoof: level === 3,
          corrugated: true,
        });
        const cv = sectorPos(1, 0.34, -0.06);
        b.box(0.18, 0.038, 0.056, ARCH.hallBlue, { x: cv.x, y: Y0 + 0.072, z: cv.z, ry: cv.ry + 0.2, rz: 0.15 });
        const bn = sectorPos(1, 0.64, 0.12);
        serviceVehicle(b, bn.x, bn.z, s.ry, 'truck', PAL.wallWhite);
      }
    }

    // Secteur 2 (SW) : Pont-bascule (weighbridge) + baie de compactage
    if (hasSector(skip, 2)) {
      const wb = sectorPos(2, 0.48, 0.06);
      weighbridge(b, wb.x, wb.z, wb.ry + Math.PI / 2, Y0);
      if (level >= 2) {
        const sh = sectorPos(2, 0.52, -0.15);
        techHall(b, sh.x, sh.z, 0.18, 0.11, 0.12, {
          ry: sh.ry, roofCol: ARCH.concreteDark, accentCol: ARCH.terracotta,
        });
      }
      const tr = sectorPos(2, 0.33, -0.08);
      serviceVehicle(b, tr.x, tr.z, wb.ry, 'van', PAL.wallWhite);
    }

    // Secteur 3 (W) : Aire de bennes / conteneurs de tri colorés + camion
    if (hasSector(skip, 3)) {
      const s = sectorPos(3, 0.47);
      const cols = level === 1
        ? [PAL.roofBlue, PAL.indYellow, PAL.ecoGreen]
        : [PAL.roofBlue, PAL.indYellow, PAL.ecoGreen, ARCH.terracotta, ARCH.slateBlue];
      containerRow(b, s.x, s.z, s.ry + Math.PI / 2, cols.slice(0, 4));
      if (level >= 2) {
        const tr = sectorPos(3, 0.33, 0.12);
        serviceVehicle(b, tr.x, tr.z, s.ry + Math.PI / 2, 'dump', ARCH.terracotta);
        const h2 = sectorPos(3, 0.64, -0.14);
        ecoTree(b, h2.x, h2.z, 0.48, PAL.grassPark);
      }
    }

    // Secteur 4 (NW) : Hangars éco blancs nervurés à toits sedum/solaire + silo filtration
    if (hasSector(skip, 4)) {
      const s = sectorPos(4, 0.47);
      techHall(b, s.x, s.z, 0.24, 0.14, 0.16, {
        ry: s.ry + Math.PI / 2, greenRoof: true, corrugated: true, solarRoof: level >= 2,
      });
      if (level >= 2) {
        const sl = sectorPos(4, 0.54, 0.18);
        storageTank(b, sl.x, sl.z, 0.056, 0.16, {
          y: Y0, seg: 10, col: ARCH.aluminum, matKey: 'metal', bandCol: ARCH.sedumDark, vent: true,
        });
      }
      if (level === 3) {
        const ch = sectorPos(4, 0.62, -0.16);
        b.cyl(0.032, 0.046, 0.48, 12, PAL.wallWhite, { x: ch.x, y: Y0, z: ch.z });
        b.cyl(0.035, 0.038, 0.042, 12, ARCH.sedumDark, { x: ch.x, y: Y0 + 0.36, z: ch.z });
        smokePlume(b, ch.x, Y0 + 0.5, ch.z, 0.52, rng, 0.03, -0.02, 4, 0xf2f6f4);
      }
    }

    // Secteur 5 (NE) : Andains de compostage + cabane bureau + camions & arbres
    if (hasSector(skip, 5)) {
      const s = sectorPos(5, 0.48);
      if (level === 1) {
        ecoTree(b, s.x - 0.06, s.z, 0.54, PAL.foliageOlive);
        shrub(b, s.x + 0.08, s.z + 0.04, 0.56);
      } else {
        compostRows(b, s.x, s.z, s.ry + Math.PI / 2, level === 3 ? 3 : 2, Y0);
        const vp = sectorPos(5, 0.33, 0.12);
        serviceVehicle(b, vp.x, vp.z, s.ry, 'van', PAL.ecoGreen);
        const tr = sectorPos(5, 0.65, -0.14);
        ecoTree(b, tr.x, tr.z, 0.52, PAL.foliageOlive);
      }
    }

    // Arbustes périmétriques discrets
    if (level >= 2) {
      for (const si of [1, 3, 5]) {
        if (!hasSector(skip, si)) continue;
        const p = sectorPos(si, 0.67, 0.18);
        shrub(b, p.x, p.z, 0.46, ARCH.shrub);
      }
    }
  }

  function buildDechetsN1(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    populateDechetsBase(b, rng, 1);
    return finish('dechets_n1', b.build('dechets_n1'), 0x868a86, opts);
  }

  function buildDechetsN2(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    populateDechetsBase(b, rng, 2);
    return finish('dechets_n2', b.build('dechets_n2'), 0x7e996b, opts);
  }

  function buildDechetsN3(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    populateDechetsBase(b, rng, 3);
    return finish('dechets_n3', b.build('dechets_n3'), 0x7a9a65, opts);
  }

  function buildDechetsIncinerateur(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base déchets N2 complète, en libérant secteur 2 (SW) pour l'incinérateur
    populateDechetsBase(b, rng, 2, { skipSectors: [2] });

    const s2 = sectorPos(2, 0.48);
    techHall(b, s2.x, s2.z, 0.34, 0.21, 0.22, {
      ry: s2.ry + Math.PI / 2,
      wall: PAL.wallWhite,
      accentCol: ARCH.terracotta,
      corrugated: true,
      roofUnit: true,
    });
    const ch = sectorPos(2, 0.54, -0.23);
    b.cyl(0.036, 0.056, 0.62, 12, PAL.wallWhite, { x: ch.x, y: Y0, z: ch.z });
    b.cyl(0.04, 0.044, 0.058, 12, ARCH.terracotta, { x: ch.x, y: Y0 + 0.45, z: ch.z });
    archRing(b, ch.x, Y0 + 0.59, ch.z, 0.04, 0.006, ARCH.steelDark, 'metal', 12);
    smokePlume(b, ch.x, Y0 + 0.65, ch.z, 0.78, rng, 0.04, -0.03, 5, 0xf2f0ee);

    const sc = sectorPos(2, 0.58, 0.22);
    storageTank(b, sc.x, sc.z, 0.068, 0.18, {
      y: Y0, seg: 10, col: ARCH.aluminum, matKey: 'metal', bandCol: ARCH.terracotta, vent: true,
    });
    pipe(b, sc.x, Y0 + 0.11, sc.z, s2.x, Y0 + 0.12, s2.z, 0.014, ARCH.copper, 'metal');

    return finish('dechets_incinerateur', b.build('dechets_incinerateur'), 0x82817f, opts);
  }

  function buildDechetsRecyclage(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base déchets N2 complète, en libérant secteurs 1 (SE) et 4 (NW) pour les grands halls de tri
    populateDechetsBase(b, rng, 2, { skipSectors: [1, 4] });

    // Secteur 1 (SE) : Grand hall bleu de tri optique + double convoyeur
    const s1 = sectorPos(1, 0.48);
    techHall(b, s1.x, s1.z, 0.36, 0.18, 0.24, {
      ry: s1.ry + Math.PI / 2,
      roofCol: ARCH.hallBlue,
      accentCol: ARCH.slateBlue,
      corrugated: true,
      winCol: ARCH.glassTint,
      winMat: 'glass',
    });
    const cv = sectorPos(1, 0.31, -0.08);
    b.box(0.19, 0.042, 0.06, ARCH.hallBlue, { x: cv.x, y: Y0 + 0.08, z: cv.z, ry: cv.ry + 0.2, rz: 0.14 });

    // Secteur 4 (NW) : Triple baie blanche nervurée à toits sedum/solaire + bennes
    const s4 = sectorPos(4, 0.54, 0.04);
    techHall(b, s4.x, s4.z, 0.28, 0.16, 0.18, {
      ry: s4.ry + Math.PI / 2, greenRoof: true, corrugated: true, solarRoof: true,
    });
    const s4b = sectorPos(4, 0.42, -0.22);
    techHall(b, s4b.x, s4b.z, 0.18, 0.13, 0.14, {
      ry: s4b.ry, greenRoof: true, corrugated: true,
    });
    const bn = sectorPos(4, 0.34, 0.14);
    containerRow(b, bn.x, bn.z, bn.ry + Math.PI / 2, [PAL.roofBlue, PAL.indYellow, PAL.ecoGreen]);

    return finish('dechets_recyclage', b.build('dechets_recyclage'), 0x7fa06c, opts);
  }

  function buildDechetsMethanisation(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base déchets N2 complète, en libérant secteurs 2 (SW) et 5 (NE)
    populateDechetsBase(b, rng, 2, { skipSectors: [2, 5] });

    // Secteur 2 (SW) : Twin digesteurs béton à dômes vert-mousse + cuves biogaz + torchère
    const d1 = sectorPos(2, 0.48, -0.1);
    const d2 = sectorPos(2, 0.56, 0.13);
    for (const [dx, dz, r] of [[d1.x, d1.z, 0.118], [d2.x, d2.z, 0.105]]) {
      b.cyl(r * 1.02, r * 1.04, 0.095, 14, PAL.wallWhite, { x: dx, y: Y0, z: dz });
      b.cyl(r * 1.04, r * 1.04, 0.016, 14, ARCH.concreteMid, { x: dx, y: Y0 + 0.088, z: dz });
      hemi(b, r, ARCH.sedumDark, { x: dx, y: Y0 + 0.096, z: dz, sy: 0.62, segW: 14, segH: 7 });
    }
    pipe(b, d1.x, Y0 + 0.06, d1.z, d2.x, Y0 + 0.06, d2.z, 0.012, ARCH.copper, 'metal');
    const fl = sectorPos(2, 0.34, 0.16);
    b.cyl(0.012, 0.018, 0.38, 8, ARCH.steelDark, { x: fl.x, y: Y0, z: fl.z }, 'metal');
    b.cyl(0.018, 0.014, 0.036, 8, ARCH.aluminum, { x: fl.x, y: Y0 + 0.37, z: fl.z }, 'metal');
    b.ball(0.011, PAL.neonOrange, { x: fl.x, y: Y0 + 0.415, z: fl.z, detail: 0 }, 'neonOrange');

    // Secteur 5 (NE) : Zone de compostage étendue (3 longs andains) + chargeuse
    const s5 = sectorPos(5, 0.48);
    compostRows(b, s5.x, s5.z, s5.ry + Math.PI / 2, 3, Y0);
    const bg = sectorPos(5, 0.56, 0.18);
    storageTank(b, bg.x, bg.z, 0.056, 0.14, {
      y: Y0, seg: 10, col: ARCH.aluminum, matKey: 'metal', bandCol: ARCH.sedumDark, vent: true,
    });

    return finish('dechets_methanisation', b.build('dechets_methanisation'), 0x7b9662, opts);
  }

  function buildDechetsDecharge(seed = 1, opts = {}) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    // Base déchets N2 complète (avec cour centrale, tris, camions, pont-bascule),
    // en libérant secteurs 1 (SE) et 4 (NW) pour les cellules de décharge (cf. dechets__decharge.webp)
    populateDechetsBase(b, rng, 2, { skipSectors: [1, 4] });

    // Secteur 1 (SE) : Tertre en terrasses végétalisées (cellule réhabilitée)
    const g1 = sectorPos(1, 0.48);
    b.cyl(0.22, 0.25, 0.042, 8, PAL.grass, { x: g1.x, y: Y0, z: g1.z });
    b.cyl(0.16, 0.19, 0.046, 8, ARCH.lawnBright, { x: g1.x, y: Y0 + 0.038, z: g1.z, ry: 0.3 });
    b.cyl(0.095, 0.125, 0.04, 8, PAL.grassPark, { x: g1.x, y: Y0 + 0.08, z: g1.z, ry: 0.6 });
    b.cyl(0.008, 0.008, 0.06, 5, ARCH.steelDark, { x: g1.x + 0.04, y: Y0 + 0.11, z: g1.z - 0.02 }, 'metal');

    // Secteur 4 (NW) : Cellule active en terre terrassée + gravats + pelleteuse jaune
    const m4 = sectorPos(4, 0.5);
    b.cyl(0.21, 0.24, 0.038, 8, 0x8f7e68, { x: m4.x, y: Y0, z: m4.z });
    b.cyl(0.15, 0.18, 0.042, 8, 0x9b825d, { x: m4.x, y: Y0 + 0.034, z: m4.z, ry: 0.4 });
    b.dodeca(0.068, 0x7e6c56, { x: m4.x - 0.03, y: Y0 + 0.08, z: m4.z - 0.02, sy: 0.55 });
    b.dodeca(0.052, 0xb09a76, { x: m4.x + 0.04, y: Y0 + 0.075, z: m4.z + 0.02, sy: 0.52 });
    const ex = sectorPos(4, 0.31, -0.1);
    excavator(b, ex.x, ex.z, ex.ry + Math.PI * 0.85, Y0);

    return finish('dechets_decharge', b.build('dechets_decharge'), 0x7e8a52, opts);
  }

  // ── Catalogue & table de builders (24 IDs inchangés) ───────────────────────
  const CATALOG = [
    // Énergie
    { id: 'energie_n1', quartierId: 'energie', niveau: 1, variante: null, label: 'Centrale thermique I', category: 'technique', desc: 'Station énergétique dense à cour verte centrale, cuves blanches, cheminée et transformateurs.' },
    { id: 'energie_n2', quartierId: 'energie', niveau: 2, variante: null, label: 'Centrale thermique II', category: 'technique', desc: 'Station complète à bordure chaude, cour à fontaine, cuves, portique HT, chillers et véhicules.' },
    { id: 'energie_n3', quartierId: 'energie', niveau: 3, variante: null, label: 'Centrale moderne III', category: 'technique', desc: 'Campus énergétique dense : halls solaires, double poste HT, BESS, cuves et cour centrale.' },
    { id: 'energie_thermique', quartierId: 'energie', niveau: 2, variante: 'thermique', label: 'Centrale thermique', category: 'technique', desc: 'Base énergie complète augmentée de halls thermiques, tas de combustible et cheminées rayées.' },
    { id: 'energie_eolien', quartierId: 'energie', niveau: 2, variante: 'eolien', label: 'Parc éolien', category: 'technique', desc: 'Base énergie complète avec 3 grandes éoliennes blanches à rotors séparés animables.' },
    { id: 'energie_solaire', quartierId: 'energie', niveau: 2, variante: 'solaire', label: 'Centrale solaire', category: 'technique', desc: 'Base énergie complète enrichie de deux champs solaires denses et d’une tour concentratrice.' },
    { id: 'energie_nucleaire', quartierId: 'energie', niveau: 3, variante: 'nucleaire', label: 'Centrale nucléaire', category: 'technique', desc: 'Base énergie N3 avec dôme réacteur, hall turbine bleu et twin tours hyperboliques à vapeur.' },
    { id: 'energie_fusion', quartierId: 'energie', niveau: 3, variante: 'fusion', label: 'Tokamak à fusion', category: 'technique', desc: 'Base énergie N3 intégrant un hall tokamak cylindrique type ITER à verrière et cryo.' },

    // Aqueduc
    { id: 'aqueduc_n1', quartierId: 'aqueduc', niveau: 1, variante: null, label: 'Château d’eau I', category: 'technique', desc: 'Château d’eau blanc sur îlot vert, bassins turquoise, réservoir et pompage.' },
    { id: 'aqueduc_n2', quartierId: 'aqueduc', niveau: 2, variante: null, label: 'Château d’eau II', category: 'technique', desc: 'Réservoir calice central, couronne de bassins turquoise, conduites et pavillons de pompage.' },
    { id: 'aqueduc_n3', quartierId: 'aqueduc', niveau: 3, variante: null, label: 'Complexe hydraulique III', category: 'technique', desc: 'Aqueduc architectural à arches, château d’eau monumental et nombreux bassins de filtration.' },

    // Dessalement
    { id: 'dessalement_n1', quartierId: 'dessalement', niveau: 1, variante: null, label: 'Dessalement I', category: 'technique', desc: 'Hall bleu côtier, banc de membranes RO, bassin turquoise, réservoir et palmiers.' },
    { id: 'dessalement_n2', quartierId: 'dessalement', niveau: 2, variante: null, label: 'Osmose inverse II', category: 'technique', desc: 'Usine côtière dense : hall bleu, canal de prise, membranes RO, bassins et palmiers.' },
    { id: 'dessalement_n3', quartierId: 'dessalement', niveau: 3, variante: null, label: 'Station marine III', category: 'technique', desc: 'Double hall vitré, double batterie RO, canal de prise, bassins, cuves et palmiers.' },

    // Épuration
    { id: 'epuration_n1', quartierId: 'epuration', niveau: 1, variante: null, label: 'Épuration I', category: 'technique', desc: 'Clarificateurs à ponts racleurs, lit de roseaux filtrant et laboratoire végétalisé.' },
    { id: 'epuration_n2', quartierId: 'epuration', niveau: 2, variante: null, label: 'Épuration II', category: 'technique', desc: 'Clarificateurs centraux, digesteur, roseaux, bassins satellites et tertre de lagunage.' },
    { id: 'epuration_n3', quartierId: 'epuration', niveau: 3, variante: null, label: 'Bio-station III', category: 'technique', desc: 'Bio-station complète : 3 grands clarificateurs, roseaux, serre vitrée et twin digesteurs.' },

    // Déchets
    { id: 'dechets_n1', quartierId: 'dechets', niveau: 1, variante: null, label: 'Aire de tri I', category: 'technique', desc: 'Cour centrale verte, baie de transfert, pont-bascule et bennes de tri sélectif.' },
    { id: 'dechets_n2', quartierId: 'dechets', niveau: 2, variante: null, label: 'Centre de recyclage II', category: 'technique', desc: 'Pôle déchets dense : halls bleu/sarcelle, convoyeur, conteneurs, pont-bascule et compost.' },
    { id: 'dechets_n3', quartierId: 'dechets', niveau: 3, variante: null, label: 'Éco-valorisation III', category: 'technique', desc: 'Campus éco-moderne : toits sedum et solaires, cheminée filtrée, tri, compost et camions.' },
    { id: 'dechets_incinerateur', quartierId: 'dechets', niveau: 2, variante: 'incinerateur', label: 'Incinérateur', category: 'technique', desc: 'Base déchets complète augmentée d’une unité d’incinération, silo et cheminée filtrée.' },
    { id: 'dechets_recyclage', quartierId: 'dechets', niveau: 2, variante: 'recyclage', label: 'Tri & recyclage', category: 'technique', desc: 'Base déchets complète enrichie de grands halls bleus de tri optique et toits solaires.' },
    { id: 'dechets_methanisation', quartierId: 'dechets', niveau: 2, variante: 'methanisation', label: 'Méthanisation', category: 'technique', desc: 'Base déchets complète avec digesteurs à dômes verts, torchère et compostage étendu.' },
    { id: 'dechets_decharge', quartierId: 'dechets', niveau: 1, variante: 'decharge', label: 'Décharge aménagée', category: 'technique', desc: 'Base déchets complète avec cellule réhabilitée végétalisée, terre terrassée et pelleteuse.' },
  ];

  const builders = {
    energie_n1: buildEnergieN1,
    energie_n2: buildEnergieN2,
    energie_n3: buildEnergieN3,
    energie_thermique: buildEnergieThermique,
    energie_eolien: buildEnergieEolien,
    energie_solaire: buildEnergieSolaire,
    energie_nucleaire: buildEnergieNucleaire,
    energie_fusion: buildEnergieFusion,
    aqueduc_n1: buildAqueducN1,
    aqueduc_n2: buildAqueducN2,
    aqueduc_n3: buildAqueducN3,
    dessalement_n1: buildDessalementN1,
    dessalement_n2: buildDessalementN2,
    dessalement_n3: buildDessalementN3,
    epuration_n1: buildEpurationN1,
    epuration_n2: buildEpurationN2,
    epuration_n3: buildEpurationN3,
    dechets_n1: buildDechetsN1,
    dechets_n2: buildDechetsN2,
    dechets_n3: buildDechetsN3,
    dechets_incinerateur: buildDechetsIncinerateur,
    dechets_recyclage: buildDechetsRecyclage,
    dechets_methanisation: buildDechetsMethanisation,
    dechets_decharge: buildDechetsDecharge,
  };

  return { CATALOG, builders };
}

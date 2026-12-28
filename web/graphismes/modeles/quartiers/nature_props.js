// ─────────────────────────────────────────────────────────────────────────────
//  nature_props.js — Nature marine/volcanique/fleurie, Transports (trains,
//  rails, routes, voitures), Port/Rue/Ambiance et Props/Monuments bonus
//  fidèles au style épuré blanc / heure dorée / néons des 7 captures.
// ─────────────────────────────────────────────────────────────────────────────

export function createNatureProps(kit) {
  const { THREE, PAL, colorize, makeBuilder, hexBase, makeRng } = kit;
  const _c = new THREE.Color();

  // Helpers locaux ------------------------------------------------------------
  const vary = (hex, amt, rng) => {
    _c.setHex(hex);
    const f = 1 + rng.range(-amt, amt);
    _c.multiplyScalar(f);
    return _c.getHex();
  };

  const lerpHex = (a, b, t) => {
    _c.setHex(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
    return _c.getHex();
  };

  /** Ruban horizontal plat en arc de cercle (normales +Y, sans z-fighting). */
  function arcStrip(b, cx, cz, rIn, rOut, a0, a1, seg, y0, h, col, matKey = 'solid') {
    const pos = [];
    const pushTri = (ax, ay, az, bx, by, bz, dx, dy, dz) => {
      pos.push(ax, ay, az, bx, by, bz, dx, dy, dz);
    };
    const y1 = y0 + h;
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + (a1 - a0) * (i / seg);
      const t1 = a0 + (a1 - a0) * ((i + 1) / seg);
      const c0 = Math.cos(t0), s0 = Math.sin(t0);
      const c1 = Math.cos(t1), s1 = Math.sin(t1);
      const ix0 = cx + c0 * rIn, iz0 = cz + s0 * rIn;
      const ox0 = cx + c0 * rOut, oz0 = cz + s0 * rOut;
      const ix1 = cx + c1 * rIn, iz1 = cz + s1 * rIn;
      const ox1 = cx + c1 * rOut, oz1 = cz + s1 * rOut;

      // Dessus (+Y)
      pushTri(ix0, y1, iz0, ox1, y1, oz1, ox0, y1, oz0);
      pushTri(ix0, y1, iz0, ix1, y1, iz1, ox1, y1, oz1);
      // Dessous (-Y)
      pushTri(ix0, y0, iz0, ox0, y0, oz0, ox1, y0, oz1);
      pushTri(ix0, y0, iz0, ox1, y0, oz1, ix1, y0, iz1);
      // Bord extérieur
      pushTri(ox0, y0, oz0, ox1, y1, oz1, ox1, y0, oz1);
      pushTri(ox0, y0, oz0, ox0, y1, oz0, ox1, y1, oz1);
      // Bord intérieur
      pushTri(ix0, y0, iz0, ix1, y0, iz1, ix1, y1, iz1);
      pushTri(ix0, y0, iz0, ix1, y1, iz1, ix0, y1, iz0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    b.add(matKey, colorize(g, col));
  }

  /** Câble caténaire segmenté entre deux points. */
  function catenary(b, ax, ay, az, bx, by, bz, sag, seg, r, col, matKey = 'metal') {
    let px = ax, py = ay, pz = az;
    for (let i = 1; i <= seg; i++) {
      const t = i / seg;
      const nx = ax + (bx - ax) * t;
      const nz = az + (bz - az) * t;
      const drop = 4 * t * (1 - t) * sag;
      const ny = ay + (by - ay) * t - drop;
      b.rod(px, py, pz, nx, ny, nz, r, r, col, { seg: 4 }, matKey);
      px = nx; py = ny; pz = nz;
    }
  }

  /** Petit arbre fleuri générique (rose ou blanc). */
  function buildFloweringTree(name, seed, palette) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    const h = rng.range(0.32, 0.38);

    // Socle mousse discret & pétales tombés
    b.cyl(0.18, 0.21, 0.022, 8, PAL.grassPark, { y: 0 }, 'soil');
    for (let i = 0; i < 16; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0.08, 0.26);
      b.box(rng.range(0.018, 0.032), 0.006, rng.range(0.014, 0.026), rng.pick(palette.petals), {
        x: Math.cos(a) * d, y: 0.022, z: Math.sin(a) * d, ry: rng.range(0, Math.PI),
      });
    }

    // Racines apparentes
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.25, 0.25);
      b.rod(Math.cos(a) * 0.08, 0.015, Math.sin(a) * 0.08, Math.cos(a) * 0.02, 0.085, Math.sin(a) * 0.02, 0.018, 0.012, PAL.bark, { seg: 5 });
    }

    // Tronc légèrement incliné + 3 branches charpentières
    const topX = rng.range(-0.02, 0.02);
    const topZ = rng.range(-0.02, 0.02);
    b.rod(0, 0.01, 0, topX, h * 0.56, topZ, 0.042, 0.028, PAL.bark, { seg: 6 });
    const branchTips = [
      [topX, h * 0.78, topZ],
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const rad = rng.range(0.11, 0.16);
      const bx = topX + Math.cos(a) * rad;
      const bz = topZ + Math.sin(a) * rad;
      const by = h * rng.range(0.68, 0.80);
      b.rod(topX, h * 0.45, topZ, bx, by, bz, 0.022, 0.011, PAL.bark, { seg: 5 });
      branchTips.push([bx, by, bz]);
    }

    // Couronne multi-lobes fleurie
    const lobes = [
      { p: [topX, h * 0.90, topZ], r: 0.17, sx: 1.15, sy: 0.82, sz: 1.15 },
      { p: [branchTips[1][0], branchTips[1][1] + 0.04, branchTips[1][2]], r: 0.125, sx: 1.08, sy: 0.84, sz: 1.05 },
      { p: [branchTips[2][0], branchTips[2][1] + 0.05, branchTips[2][2]], r: 0.13, sx: 1.05, sy: 0.85, sz: 1.1 },
      { p: [branchTips[3][0], branchTips[3][1] + 0.04, branchTips[3][2]], r: 0.12, sx: 1.1, sy: 0.82, sz: 1.02 },
      { p: [branchTips[4][0], branchTips[4][1] + 0.05, branchTips[4][2]], r: 0.125, sx: 1.05, sy: 0.84, sz: 1.08 },
    ];
    for (const lb of lobes) {
      b.ball(lb.r, rng.pick(palette.crown), {
        x: lb.p[0], y: lb.p[1], z: lb.p[2],
        sx: lb.sx, sy: lb.sy, sz: lb.sz, detail: 1,
      }, 'foliage');
    }
    // Petits bourgeons / reflets lumineux
    for (let i = 0; i < 12; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0.06, 0.21);
      const y = h * rng.range(0.76, 1.06);
      b.ball(rng.range(0.022, 0.036), rng.pick(palette.accents), {
        x: Math.cos(a) * r, y, z: Math.sin(a) * r, detail: 0,
      }, palette.accentMat ?? 'foliage');
    }

    return b.build(name);
  }

  /** Helper commun pour les 5 voitures low-poly stylisées. */
  function buildCar(name, bodyColor, accentColor, seed, style = 'sedan') {
    const rng = makeRng(seed);
    const b = makeBuilder();
    const isHatch = style === 'hatch';
    const isSport = style === 'sport';
    const isSuv = style === 'suv';

    const L = isSport ? 0.42 : isSuv ? 0.40 : isHatch ? 0.34 : 0.38;
    const W = isSport ? 0.20 : 0.19;
    const chH = isSuv ? 0.088 : isSport ? 0.064 : 0.072;
    const wheelR = isSuv ? 0.042 : 0.036;
    const wheelY = wheelR;
    const bodyY = wheelR * 0.72;

    // Roues + jantes argentées
    const axZ = L * 0.31;
    const axX = W * 0.50;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.cyl(wheelR, wheelR, 0.034, 8, 0x232630, {
          x: sx * axX, y: wheelY, z: sz * axZ, rz: Math.PI / 2, centerY: true,
        });
        b.cyl(wheelR * 0.54, wheelR * 0.54, 0.038, 6, PAL.indSteel, {
          x: sx * axX, y: wheelY, z: sz * axZ, rz: Math.PI / 2, centerY: true,
        }, 'metal');
      }
    }

    // Châssis bas sombre
    b.box(W * 0.94, 0.022, L * 0.96, PAL.indDark, { y: bodyY });
    // Pare-chocs avant / arrière
    b.box(W + 0.008, 0.024, 0.03, 0x303440, { y: bodyY + 0.008, z: L * 0.48 });
    b.box(W + 0.008, 0.024, 0.03, 0x303440, { y: bodyY + 0.008, z: -L * 0.48 });

    // Carrosserie principale
    b.box(W, chH, L, vary(bodyColor, 0.03, rng), { y: bodyY + 0.016 });

    // Bande de capot / accent subtil
    if (isSport) {
      b.box(0.036, 0.006, L * 0.98, accentColor, { y: bodyY + 0.016 + chH });
      // Aileron arrière
      b.box(0.012, 0.032, 0.014, PAL.indDark, { x: -W * 0.36, y: bodyY + 0.016 + chH, z: -L * 0.42 });
      b.box(0.012, 0.032, 0.014, PAL.indDark, { x: W * 0.36, y: bodyY + 0.016 + chH, z: -L * 0.42 });
      b.box(W * 1.02, 0.009, 0.044, accentColor, { y: bodyY + 0.048 + chH, z: -L * 0.43 });
    }

    // Habitacle / serre vitrée
    const cabL = isSuv ? L * 0.62 : isHatch ? L * 0.56 : isSport ? L * 0.46 : L * 0.50;
    const cabH = isSuv ? 0.072 : isSport ? 0.048 : 0.062;
    const cabZ = isSuv ? -L * 0.08 : isHatch ? -L * 0.10 : -L * 0.03;
    const cabBaseY = bodyY + 0.016 + chH;
    // Vitres teintées
    b.box(W * 0.86, cabH, cabL, 0x2f435c, { y: cabBaseY, z: cabZ }, 'glass');
    // Montants / toit peint
    b.box(W * 0.82, 0.016, cabL * 0.86, bodyColor, { y: cabBaseY + cabH - 0.002, z: cabZ });
    if (isSuv) {
      // Barres de toit
      b.box(0.010, 0.012, cabL * 0.72, PAL.indSteel, { x: -W * 0.31, y: cabBaseY + cabH + 0.012, z: cabZ }, 'metal');
      b.box(0.010, 0.012, cabL * 0.72, PAL.indSteel, { x: W * 0.31, y: cabBaseY + cabH + 0.012, z: cabZ }, 'metal');
    }

    // Rétroviseurs
    for (const sx of [-1, 1]) {
      b.box(0.036, 0.015, 0.016, bodyColor, { x: sx * (W * 0.47), y: cabBaseY - 0.002, z: cabZ + cabL * 0.25 });
    }

    // Phares avant (chauds) & feux arrière (rouges)
    for (const sx of [-1, 1]) {
      b.box(0.038, 0.020, 0.012, PAL.neonGold, { x: sx * W * 0.32, y: bodyY + 0.044, z: L * 0.5 + 0.002 }, 'neonGold');
      b.box(0.042, 0.018, 0.012, PAL.neonRed, { x: sx * W * 0.32, y: bodyY + 0.044, z: -L * 0.5 - 0.002 }, 'neonRed');
    }
    // Calandre
    b.box(W * 0.38, 0.022, 0.010, 0x22252e, { y: bodyY + 0.034, z: L * 0.5 + 0.001 });

    return b.build(name);
  }

  /** Helper commun pour les wagons porte-conteneurs. */
  function buildContainerWagon(name, containerHex, stripeHex, seed) {
    const rng = makeRng(seed);
    const b = makeBuilder();
    const len = 0.86;
    const w = 0.28;

    // 2 bogies (chacun 2 essieux + flasques)
    for (const bz of [-0.26, 0.26]) {
      b.box(0.26, 0.032, 0.22, PAL.indDark, { y: 0.040, z: bz }, 'metal');
      for (const wz of [bz - 0.072, bz + 0.072]) {
        b.cyl(0.010, 0.010, 0.25, 6, PAL.indSteel, { y: 0.042, z: wz, rz: Math.PI / 2, centerY: true }, 'metal');
        for (const sx of [-1, 1]) {
          b.cyl(0.042, 0.042, 0.022, 10, 0x252832, { x: sx * 0.125, y: 0.042, z: wz, rz: Math.PI / 2, centerY: true }, 'metal');
          b.cyl(0.022, 0.022, 0.026, 6, PAL.indSteel, { x: sx * 0.125, y: 0.042, z: wz, rz: Math.PI / 2, centerY: true }, 'metal');
        }
      }
    }

    // Châssis plateforme
    b.box(w, 0.038, len, 0x3b3f4e, { y: 0.072 }, 'metal');
    b.box(w + 0.02, 0.014, len - 0.02, PAL.indSteel, { y: 0.072 + 0.036 }, 'metal');
    // Attelages / tampons
    for (const sz of [-1, 1]) {
      b.box(0.06, 0.024, 0.06, PAL.indDark, { y: 0.078, z: sz * (len * 0.5 + 0.025) }, 'metal');
      for (const sx of [-0.09, 0.09]) {
        b.cyl(0.016, 0.016, 0.045, 6, 0x2a2d36, { x: sx, y: 0.09, z: sz * (len * 0.5 + 0.02), rx: Math.PI / 2, centerY: true }, 'metal');
      }
    }

    // Conteneur ondulé
    const cLen = 0.72, cW = 0.255, cH = 0.275, cY = 0.122;
    const cCol = vary(containerHex, 0.04, rng);
    b.box(cW, cH, cLen, cCol, { y: cY });
    // Nervures verticales d'ondulation
    const ribs = 11;
    for (let i = 0; i < ribs; i++) {
      const z = -cLen * 0.44 + (i / (ribs - 1)) * cLen * 0.88;
      b.box(cW + 0.016, cH * 0.88, 0.022, lerpHex(cCol, 0x000000, 0.14), { y: cY + cH * 0.06, z });
    }
    // Bande horizontale / logo
    b.box(cW + 0.022, 0.034, cLen * 0.56, stripeHex, { y: cY + cH * 0.52 });
    // Cadre coins acier
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box(0.026, cH + 0.012, 0.026, lerpHex(cCol, 0x000000, 0.26), { x: sx * (cW * 0.5 - 0.004), y: cY, z: sz * (cLen * 0.5 - 0.004) });
      }
    }
    // Portes arrière avec barres de verrouillage
    for (const sx of [-0.048, 0.048]) {
      b.rod(sx, cY + 0.02, cLen * 0.5 + 0.003, sx, cY + cH - 0.02, cLen * 0.5 + 0.003, 0.006, 0.006, PAL.indSteel, { seg: 4 }, 'metal');
    }

    return b.build(name);
  }

  /** Helper pour ajouter des traverses + rails droits sur une longueur. */
  function addStraightRail(b, x0, z0, x1, z1, sleeperCount, yBase = 0) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const nx = dz / len, nz = -dx / len;
    const gauge = 0.125;

    // Traverses en bois
    for (let i = 0; i < sleeperCount; i++) {
      const t = (i + 0.5) / sleeperCount;
      const sx = x0 + dx * t;
      const sz = z0 + dz * t;
      b.box(0.36, 0.022, 0.052, i % 2 ? PAL.woodDark : PAL.wood, {
        x: sx, y: yBase + 0.026, z: sz, ry: ang,
      });
    }
    // Deux rails acier + tirefonds discrets
    for (const s of [-1, 1]) {
      b.box(0.024, 0.028, len, PAL.indSteel, {
        x: (x0 + x1) * 0.5 + nx * s * gauge,
        y: yBase + 0.046,
        z: (z0 + z1) * 0.5 + nz * s * gauge,
        ry: ang,
      }, 'metal');
    }
  }

  /** Helper pour ajouter une courbe ferroviaire d'angle a0 -> a1. */
  function addCurvedRail(b, cx, cz, radius, a0, a1, sleeperCount, yBase = 0) {
    const gauge = 0.125;
    // Ballast courbé
    arcStrip(b, cx, cz, radius - 0.25, radius + 0.25, a0, a1, 16, yBase, 0.028, 0x7b787e, 'soil');
    // Traverses radiales
    for (let i = 0; i < sleeperCount; i++) {
      const t = (i + 0.5) / sleeperCount;
      const a = a0 + (a1 - a0) * t;
      const sx = cx + Math.cos(a) * radius;
      const sz = cz + Math.sin(a) * radius;
      b.box(0.36, 0.022, 0.05, i % 2 ? PAL.woodDark : PAL.wood, {
        x: sx, y: yBase + 0.026, z: sz, ry: -a,
      });
    }
    // Rails intérieur & extérieur
    arcStrip(b, cx, cz, radius - gauge - 0.012, radius - gauge + 0.012, a0, a1, 18, yBase + 0.046, 0.028, PAL.indSteel, 'metal');
    arcStrip(b, cx, cz, radius + gauge - 0.012, radius + gauge + 0.012, a0, a1, 18, yBase + 0.046, 0.028, PAL.indSteel, 'metal');
  }

  /** Helper pour passages piétons zébrés. */
  function addCrosswalk(b, cx, cz, ry = 0, y = 0.027) {
    const count = 6;
    const span = 0.44;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = 0; i < count; i++) {
      const lx = -span * 0.5 + (i + 0.5) * (span / count);
      b.box(0.044, 0.005, 0.13, PAL.roadLine, {
        x: cx + lx * cs, y, z: cz - lx * sn, ry,
      });
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  //  CATALOGUE (37 modèles)
  // ───────────────────────────────────────────────────────────────────────────
  const CATALOG = [
    // Nature (5)
    { id: 'corail', label: 'Récif corallien', category: 'nature', group: 'Sous-marin', desc: 'Grappe de coraux ramifiés rouge, orange, magenta et turquoise.' },
    { id: 'algues', label: 'Herbier d’algues', category: 'nature', group: 'Sous-marin', desc: 'Touffes d’algues marines ondulantes émeraude et sarcelle.' },
    { id: 'sapin_calcine', label: 'Sapin calciné', category: 'nature', group: 'Volcanique', desc: 'Conifère mort noirci par la lave avec quelques braises rougeoyantes.' },
    { id: 'arbre_fleuri_rose', label: 'Cerisier fleuri', category: 'nature', group: 'Avenue', desc: 'Arbre d’avenue à couronne rose multi-lobes et pétales tombés.' },
    { id: 'arbre_fleuri_blanc', label: 'Arbre fleuri blanc', category: 'nature', group: 'Avenue', desc: 'Arbre de parc à floraison crème et bourgeons dorés.' },

    // Transports & Routes (16)
    { id: 'locomotive', label: 'Locomotive diesel', category: 'transports_props', group: 'Train', desc: 'Locomotive de fret rouge/anthracite, vitres teintées, phare LED et échappement.' },
    { id: 'wagon_vert', label: 'Wagon conteneur vert', category: 'transports_props', group: 'Train', desc: 'Wagon plat à bogies portant un conteneur ondulé vert.' },
    { id: 'wagon_rouge', label: 'Wagon conteneur rouge', category: 'transports_props', group: 'Train', desc: 'Wagon plat à bogies portant un conteneur ondulé rouge.' },
    { id: 'rail_droit', label: 'Rail droit', category: 'transports_props', group: 'Rails', desc: 'Segment ferroviaire droit (1.0) avec ballast, traverses bois et rails acier.' },
    { id: 'rail_courbe', label: 'Rail courbe', category: 'transports_props', group: 'Rails', desc: 'Virage ferroviaire 90° fluide raccordant deux segments droits.' },
    { id: 'rail_aiguillage', label: 'Aiguillage rail', category: 'transports_props', group: 'Rails', desc: 'Jonction en Y avec déviation courbe et levier de manœuvre.' },
    { id: 'route_droite', label: 'Route droite', category: 'transports_props', group: 'Routes', desc: 'Tuile de route asphaltée (1.0), bordures crème, ligne pointillée et passage piéton.' },
    { id: 'route_virage', label: 'Route virage', category: 'transports_props', group: 'Routes', desc: 'Virage asphalté 90° avec trottoirs crème et marquages courbes.' },
    { id: 'route_t', label: 'Route en T', category: 'transports_props', group: 'Routes', desc: 'Intersection en T avec passages piétons et ligne STOP.' },
    { id: 'route_croix', label: 'Carrefour croix', category: 'transports_props', group: 'Routes', desc: 'Intersection 4 voies avec passages zébrés et bandes STOP.' },
    { id: 'route_stop', label: 'Route + STOP', category: 'transports_props', group: 'Routes', desc: 'Segment routier avec bande STOP blanche et panneau octogonal rouge.' },
    { id: 'voiture_rouge', label: 'Voiture rouge', category: 'transports_props', group: 'Véhicules', desc: 'Coupé sportif rouge avec bande blanche et aileron.' },
    { id: 'voiture_bleue', label: 'Voiture bleue', category: 'transports_props', group: 'Véhicules', desc: 'Berline bleue moderne avec vitres teintées et phares.' },
    { id: 'voiture_blanche', label: 'Voiture blanche', category: 'transports_props', group: 'Véhicules', desc: 'SUV blanc épuré avec barres de toit.' },
    { id: 'voiture_jaune', label: 'Voiture jaune', category: 'transports_props', group: 'Véhicules', desc: 'Citadine compacte jaune façon taxi urbain.' },
    { id: 'voiture_verte', label: 'Voiture verte', category: 'transports_props', group: 'Véhicules', desc: 'Berline éco verte aux finitions claires.' },

    // Port, Rue & Ambiance (8)
    { id: 'ponton', label: 'Ponton en bois', category: 'infra_props', group: 'Port', desc: 'Appontement côtier sur pilotis avec planches, bollards et cordages.' },
    { id: 'barque', label: 'Barque de pêche', category: 'infra_props', group: 'Port', desc: 'Petite barque en bois avec bancs, rames et lanterne chaude.' },
    { id: 'lampadaire_jour', label: 'Lampadaire (jour)', category: 'infra_props', group: 'Rue', desc: 'Réverbère moderne courbé, finition métal clair.' },
    { id: 'lampadaire_nuit', label: 'Lampadaire (nuit)', category: 'infra_props', group: 'Rue', desc: 'Réverbère allumé diffusant un halo or chaleureux.' },
    { id: 'bouee', label: 'Bouée marine', category: 'infra_props', group: 'Port', desc: 'Bouée de chenal rayée rouge et blanc à balise lumineuse.' },
    { id: 'fumee_volcan', label: 'Fumée volcanique', category: 'infra_props', group: 'Ambiance', desc: 'Panache de fumée gris-lavande sculpté en strates translucides.' },
    { id: 'braises', label: 'Amas de braises', category: 'infra_props', group: 'Ambiance', desc: 'Roches volcaniques incandescentes parsemées d’étincelles.' },
    { id: 'oiseaux', label: 'Volée d’oiseaux', category: 'infra_props', group: 'Ambiance', desc: 'Nuée de 7 oiseaux stylisés en formation en V.' },

    // Props / Monuments bonus des 7 captures (8)
    { id: 'cabane_plage', label: 'Cabane de plage', category: 'batiments_props', group: 'Côte', desc: 'Cabane bois côtière avec auvent rayé, terrasse et caisse/surf.' },
    { id: 'parc_fontaine', label: 'Parc à fontaine', category: 'batiments_props', group: 'Parc', desc: 'Hexagone de parc avec allées croisées, bancs, fontaine lumineuse et arbres fleuris.' },
    { id: 'sculpture_fleche', label: 'Sculpture flèche', category: 'batiments_props', group: 'Monument', desc: 'Obélisque minimaliste blanc élancé sur place circulaire à degrés (capture 7).' },
    { id: 'place_lumineuse', label: 'Place lumineuse', category: 'batiments_props', group: 'Tech', desc: 'Place hexagonale high-tech avec orbe central blanc et anneaux orange/cyan (capture 1).' },
    { id: 'pylone_ht', label: 'Pylône HT', category: 'infra_props', group: 'Énergie', desc: 'Pylône treillis haute tension avec bras, isolateurs et câbles caténaires (capture 3).' },
    { id: 'ferme_solaire', label: 'Ferme solaire', category: 'infra_props', group: 'Énergie', desc: 'Rangées de panneaux solaires bleus inclinés avec onduleur technique.' },
    { id: 'station_radar', label: 'Station radar', category: 'batiments_props', group: 'Tech', desc: 'Base circulaire segmentée avec radôme/parabole blanche et mât antenne (capture 7).' },
    { id: 'chateau_eau_treillis', label: 'Château d’eau treillis', category: 'batiments_props', group: 'Industrie', desc: 'Tour treillis métallique à contreventements et réservoir rayé orange/blanc (captures 1 & 5).' },
  ];

  // ───────────────────────────────────────────────────────────────────────────
  //  BUILDERS
  // ───────────────────────────────────────────────────────────────────────────
  const builders = {
    // ── NATURE (5) ──────────────────────────────────────────────────────────
    corail(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const colors = [0xe84855, 0xff7b47, 0xd8469f, 0x2ec4b6, 0xffa630];

      // Base calcaire / récif rocheux
      b.cyl(0.24, 0.30, 0.055, 7, 0xd9cbb8, { y: 0 }, 'soil');
      b.dodeca(0.11, 0xc7b9a8, { x: -0.10, y: 0.05, z: 0.06, sy: 0.65 }, 'soil');
      b.dodeca(0.09, 0xd1c4b4, { x: 0.12, y: 0.04, z: -0.05, sy: 0.6 }, 'soil');

      // Coraux ramifiés type corne de cerf
      const clusters = [
        { x: -0.06, z: 0.02, h: 0.28, col: colors[0] },
        { x: 0.09, z: 0.05, h: 0.23, col: colors[1] },
        { x: 0.01, z: -0.09, h: 0.25, col: colors[2] },
        { x: -0.13, z: -0.07, h: 0.18, col: colors[3] },
      ];
      const tips = [];
      for (const cl of clusters) {
        b.rod(cl.x, 0.03, cl.z, cl.x, 0.03 + cl.h * 0.45, cl.z, 0.028, 0.018, cl.col, { seg: 6 });
        const arms = rng.int(3, 4);
        for (let k = 0; k < arms; k++) {
          const a = (k / arms) * Math.PI * 2 + rng.range(-0.35, 0.35);
          const midY = 0.03 + cl.h * 0.42;
          const tx = cl.x + Math.cos(a) * rng.range(0.06, 0.11);
          const tz = cl.z + Math.sin(a) * rng.range(0.06, 0.11);
          const ty = midY + rng.range(0.08, 0.14);
          b.rod(cl.x, midY, cl.z, tx, ty, tz, 0.016, 0.008, vary(cl.col, 0.1, rng), { seg: 5 });
          b.ball(0.012, lerpHex(cl.col, 0xffffff, 0.22), { x: tx, y: ty, z: tz, detail: 0 });
          tips.push([tx, ty, tz]);
          // Sous-ramification
          const sx = tx + Math.cos(a + 0.5) * 0.045;
          const sz = tz + Math.sin(a + 0.5) * 0.045;
          b.rod(tx * 0.5 + cl.x * 0.5, (midY + ty) * 0.5, tz * 0.5 + cl.z * 0.5, sx, ty + 0.04, sz, 0.011, 0.006, cl.col, { seg: 5 });
        }
      }

      // Corail cerveau turquoise & anémones orange
      b.ball(0.075, 0x2ec4b6, { x: 0.13, y: 0.065, z: -0.07, sx: 1.15, sy: 0.72, sz: 0.95, detail: 1 }, 'foliage');
      b.ball(0.055, 0xffa630, { x: -0.14, y: 0.055, z: 0.11, sx: 1.1, sy: 0.7, sz: 1.0, detail: 1 }, 'foliage');

      // Petites perles d'eau ancrées sur les pointes de corail et le récif
      for (let i = 0; i < 6; i++) {
        if (i < tips.length) {
          const [tx, ty, tz] = tips[i];
          b.ball(rng.range(0.011, 0.016), PAL.waterPool, {
            x: tx, y: ty + 0.008, z: tz, detail: 0,
          }, 'glass');
        } else {
          const a = (i / 6) * Math.PI * 2;
          b.ball(rng.range(0.012, 0.017), PAL.waterPool, {
            x: Math.cos(a) * 0.15, y: 0.054, z: Math.sin(a) * 0.15, detail: 0,
          }, 'glass');
        }
      }
      return b.build('corail');
    },

    algues(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const shades = [0x1c8c6d, 0x22a67a, 0x2ec4a3, 0x166e5f, 0x45d19c];
      const up = new THREE.Vector3(0, 1, 0);

      // Sable sous-marin discret
      b.cyl(0.24, 0.28, 0.03, 7, 0xb8ad8c, { y: 0 }, 'soil');

      const strands = 11;
      for (let i = 0; i < strands; i++) {
        const a = (i / strands) * Math.PI * 2 + rng.range(-0.25, 0.25);
        const r = rng.range(0.02, 0.19);
        const baseX = Math.cos(a) * r;
        const baseZ = Math.sin(a) * r;
        let px = baseX;
        let pz = baseZ;
        let py = 0.01;
        const h = rng.range(0.26, 0.56);
        const segs = rng.int(4, 6);
        const col = rng.pick(shades);
        const swayAng = rng.range(0, Math.PI * 2);
        const swayAmp = rng.range(0.04, 0.09);

        for (let s = 1; s <= segs; s++) {
          const t0 = (s - 1) / segs;
          const t = s / segs;
          const wave = Math.sin(t * Math.PI * 1.4 + i) * swayAmp;
          const nx = baseX + Math.cos(swayAng) * wave;
          const nz = baseZ + Math.sin(swayAng) * wave;
          const ny = 0.01 + t * h;
          const segCol = lerpHex(col, 0x7ff0c2, t * 0.35);

          // Tige centrale continue ancrée du sable jusqu'au sommet
          const r0 = 0.009 * (1 - t0 * 0.45);
          const r1 = 0.009 * (1 - t * 0.45);
          b.rod(px, py, pz, nx, ny, nz, r0, r1, segCol, { seg: 5 }, 'foliage');

          // Fronde ruban orientée exactement le long du segment
          const dir = new THREE.Vector3(nx - px, ny - py, nz - pz);
          const segLen = dir.length();
          if (segLen > 1e-4) {
            const bladeW = 0.036 * (1 - t * 0.42);
            const g = new THREE.BoxGeometry(bladeW, segLen * 1.18, 0.010);
            g.rotateY(swayAng + s * 0.22);
            const q = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
            g.applyQuaternion(q);
            g.translate((px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5);
            b.add('doubleSide', colorize(g, segCol));
          }

          // Petites frondes latérales / flotteurs solidement ancrés sur la tige
          if (s >= 2 && s < segs) {
            const side = s % 2 === 0 ? 1 : -1;
            const ox = Math.cos(swayAng) * side * 0.012;
            const oz = Math.sin(swayAng) * side * 0.012;
            b.ball(0.014, lerpHex(col, 0xcfffe5, 0.4), {
              x: nx + ox, y: ny, z: nz + oz, detail: 0,
            }, 'foliage');
          }
          px = nx; py = ny; pz = nz;
        }
      }
      return b.build('algues');
    },

    sapin_calcine(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const h = rng.range(0.56, 0.70);

      // Sol cendreux & roches noires
      b.cyl(0.20, 0.24, 0.036, 7, 0x2a262b, { y: 0 }, 'soil');
      b.dodeca(0.075, 0x1e1c21, { x: 0.11, y: 0.035, z: 0.06, sy: 0.65 }, 'soil');
      b.dodeca(0.06, 0x242126, { x: -0.10, y: 0.03, z: -0.05, sy: 0.6 }, 'soil');

      // Tronc tordu calciné
      const midX = rng.range(-0.025, 0.025);
      const midZ = rng.range(-0.025, 0.025);
      const topX = midX + rng.range(-0.03, 0.03);
      const topZ = midZ + rng.range(-0.03, 0.03);
      b.rod(0, 0.01, 0, midX, h * 0.48, midZ, 0.044, 0.028, 0x1b191d, { seg: 6 });
      b.rod(midX, h * 0.46, midZ, topX, h, topZ, 0.028, 0.008, 0x232026, { seg: 5 });

      // Racines noircies
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + rng.range(-0.2, 0.2);
        b.rod(Math.cos(a) * 0.10, 0.015, Math.sin(a) * 0.10, 0, 0.10, 0, 0.018, 0.010, 0x19171b, { seg: 5 });
      }

      // Branches squelettiques mortes étagées
      for (let tier = 0; tier < 5; tier++) {
        const f = 0.24 + tier * 0.15;
        const bx0 = midX * (1 - f) + topX * f;
        const bz0 = midZ * (1 - f) + topZ * f;
        const by0 = h * f;
        const count = tier < 2 ? 4 : 3;
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + tier * 0.9 + rng.range(-0.35, 0.35);
          const len = (0.20 - tier * 0.028) * rng.range(0.8, 1.2);
          const tx = bx0 + Math.cos(a) * len;
          const tz = bz0 + Math.sin(a) * len;
          const ty = by0 + rng.range(-0.04, 0.03);
          b.rod(bx0, by0, bz0, tx, ty, tz, 0.014, 0.005, 0x252228, { seg: 4 });
          if (rng() > 0.4) {
            const subX = (bx0 + tx) * 0.5 + Math.cos(a + 0.7) * len * 0.45;
            const subZ = (bz0 + tz) * 0.5 + Math.sin(a + 0.7) * len * 0.45;
            b.rod((bx0 + tx) * 0.5, (by0 + ty) * 0.5, (bz0 + tz) * 0.5, subX, ty + 0.035, subZ, 0.008, 0.003, 0x2b272e, { seg: 4 });
          }
        }
      }

      // Braises rougeoyantes sur tronc et base
      for (let i = 0; i < 8; i++) {
        const a = rng.range(0, Math.PI * 2);
        const y = i < 4 ? rng.range(0.03, 0.07) : rng.range(0.14, h * 0.65);
        const r = i < 4 ? rng.range(0.06, 0.16) : 0.028;
        b.dodeca(rng.range(0.010, 0.018), i % 2 ? PAL.neonOrange : 0xff4512, {
          x: Math.cos(a) * r, y, z: Math.sin(a) * r,
        }, 'lava');
      }
      return b.build('sapin_calcine');
    },

    arbre_fleuri_rose(seed = 1) {
      return buildFloweringTree('arbre_fleuri_rose', seed, {
        crown: [PAL.blossomPink, 0xf27ea9, 0xfab3cf],
        accents: [0xffd1e3, 0xff8cb8],
        petals: [0xfab3cf, 0xf59cc0, 0xffe0ec],
      });
    },

    arbre_fleuri_blanc(seed = 1) {
      return buildFloweringTree('arbre_fleuri_blanc', seed, {
        crown: [PAL.blossomWhite, 0xf7efe4, 0xfcf7f0],
        accents: [PAL.neonGold, 0xffe99a],
        petals: [0xfff5f8, 0xf7efe4, 0xffe699],
      });
    },

    // ── TRANSPORTS & ROUTES (16) ────────────────────────────────────────────
    locomotive(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const len = 0.90, w = 0.30;
      const bodyRed = vary(PAL.indRed, 0.03, rng);
      const dark = 0x2d313d;

      // Châssis & roues (2 bogies de 3 essieux)
      for (const bz of [-0.26, 0.25]) {
        b.box(0.27, 0.042, 0.29, dark, { y: 0.040, z: bz }, 'metal');
        for (const dz of [-0.09, 0, 0.09]) {
          for (const sx of [-1, 1]) {
            b.cyl(0.046, 0.046, 0.026, 10, 0x1e212b, { x: sx * 0.132, y: 0.046, z: bz + dz, rz: Math.PI / 2, centerY: true }, 'metal');
            b.cyl(0.022, 0.022, 0.030, 6, PAL.indSteel, { x: sx * 0.132, y: 0.046, z: bz + dz, rz: Math.PI / 2, centerY: true }, 'metal');
          }
        }
      }

      // Réservoir ventral + plateforme
      b.box(w * 0.86, 0.056, 0.22, 0x262933, { y: 0.045 }, 'metal');
      b.box(w, 0.036, len, dark, { y: 0.088 }, 'metal');
      // Chasse-pierres avant & arrière (jaune/noir discret)
      b.box(w * 0.96, 0.056, 0.055, PAL.indYellow, { y: 0.036, z: len * 0.5 - 0.01 });
      b.box(w * 0.96, 0.032, 0.045, dark, { y: 0.058, z: -len * 0.5 + 0.01 });

      // Capot moteur principal rouge
      b.box(w * 0.86, 0.175, len * 0.84, bodyRed, { y: 0.124, z: -0.02 });
      // Bande crème horizontale + ligne anthracite
      b.box(w * 0.88, 0.030, len * 0.85, PAL.wallCream, { y: 0.185, z: -0.02 });
      // Toit moteur sombre avec grilles de ventilation
      b.box(w * 0.88, 0.024, len * 0.82, dark, { y: 0.299, z: -0.02 }, 'metal');
      for (const gz of [-0.28, -0.16, -0.04]) {
        b.cyl(0.058, 0.058, 0.018, 8, PAL.indSteel, { y: 0.320, z: gz }, 'metal');
      }
      // Cheminée d'échappement
      b.box(0.08, 0.052, 0.09, 0x252832, { y: 0.320, z: 0.10 }, 'metal');
      b.box(0.06, 0.014, 0.07, 0x15171d, { y: 0.370, z: 0.10 }, 'metal');

      // Cabine de conduite avant surélevée
      const cabZ = 0.22;
      b.box(w * 0.94, 0.12, 0.24, bodyRed, { y: 0.26, z: cabZ });
      b.box(w * 0.96, 0.024, 0.26, PAL.wallCream, { y: 0.38, z: cabZ });
      // Pare-brise & vitres latérales
      b.box(w * 0.82, 0.068, 0.014, 0x3b607e, { y: 0.298, z: cabZ + 0.118 }, 'glass');
      b.box(0.014, 0.064, 0.16, 0x3b607e, { x: w * 0.47, y: 0.30, z: cabZ }, 'glass');
      b.box(0.014, 0.064, 0.16, 0x3b607e, { x: -w * 0.47, y: 0.30, z: cabZ }, 'glass');

      // Nez profilé avant + phare LED central + feux de position
      b.box(w * 0.86, 0.14, 0.085, bodyRed, { y: 0.124, z: len * 0.5 - 0.04 });
      b.cyl(0.030, 0.030, 0.016, 8, PAL.neonGold, { y: 0.225, z: len * 0.5 - 0.001, rx: Math.PI / 2, centerY: true }, 'neonGold');
      for (const sx of [-1, 1]) {
        b.box(0.034, 0.022, 0.014, PAL.neonGold, { x: sx * 0.095, y: 0.145, z: len * 0.5 - 0.001 }, 'neonGold');
        b.box(0.034, 0.020, 0.014, PAL.neonRed, { x: sx * 0.095, y: 0.145, z: -0.400 }, 'neonRed');
        // Garde-corps latéraux fins solidement ancrés sur la plateforme
        b.rod(sx * 0.142, 0.120, -0.40, sx * 0.142, 0.19, -0.40, 0.006, 0.006, PAL.wallCream, { seg: 4 });
        b.rod(sx * 0.142, 0.19, -0.40, sx * 0.142, 0.19, 0.10, 0.005, 0.005, PAL.wallCream, { seg: 4 });
        b.rod(sx * 0.142, 0.120, 0.10, sx * 0.142, 0.19, 0.10, 0.006, 0.006, PAL.wallCream, { seg: 4 });
      }
      return b.build('locomotive');
    },

    wagon_vert(seed = 1) {
      return buildContainerWagon('wagon_vert', PAL.ecoGreen, PAL.wallWhite, seed);
    },

    wagon_rouge(seed = 1) {
      return buildContainerWagon('wagon_rouge', PAL.indRed, PAL.wallCream, seed);
    },

    rail_droit(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      // Lit de ballast trapézoïdal (1.0 exact en Z)
      b.box(0.56, 0.026, 1.0, vary(0x7d7a80, 0.04, rng), { y: 0 }, 'soil');
      b.box(0.46, 0.016, 1.0, vary(0x6d6a70, 0.04, rng), { y: 0.016 }, 'soil');
      addStraightRail(b, 0, -0.5, 0, 0.5, 7, 0);
      return b.build('rail_droit');
    },

    rail_courbe() {
      const b = makeBuilder();
      // Arc 90° centré en (+0.5, +0.5), rayon 0.5 : connecte (0, 0.5) à (0.5, 0)
      addCurvedRail(b, 0.5, 0.5, 0.5, Math.PI, Math.PI * 1.5, 7, 0);
      return b.build('rail_courbe');
    },

    rail_aiguillage() {
      const b = makeBuilder();
      // Voie principale droite (-0.5 -> +0.5)
      b.box(0.56, 0.026, 1.0, 0x7b787e, { y: 0 }, 'soil');
      b.box(0.46, 0.016, 1.0, 0x6b686e, { y: 0.016 }, 'soil');
      addStraightRail(b, 0, -0.5, 0, 0.5, 7, 0);

      // Voie déviée courbe identique à rail_courbe (0, +0.5) -> (+0.5, 0)
      addCurvedRail(b, 0.5, 0.5, 0.5, Math.PI, Math.PI * 1.5, 6, 0);

      // Boîtier & levier d'aiguillage jaune/rouge
      b.box(0.085, 0.042, 0.085, PAL.indDark, { x: -0.34, y: 0, z: 0.10 }, 'metal');
      b.rod(-0.34, 0.036, 0.10, -0.37, 0.17, 0.10, 0.010, 0.008, PAL.indSteel, { seg: 5 }, 'metal');
      b.box(0.042, 0.042, 0.016, PAL.indYellow, { x: -0.37, y: 0.165, z: 0.10, rz: Math.PI / 4, centerY: true });
      b.ball(0.018, PAL.neonRed, { x: -0.37, y: 0.20, z: 0.10, detail: 0 }, 'neonRed');
      return b.build('rail_aiguillage');
    },

    route_droite() {
      const b = makeBuilder();
      // Base trottoirs / bordures crème sur tuile 1.0 × 1.0
      b.box(1.0, 0.024, 1.0, PAL.asphalt, { y: 0 }, 'soil');
      for (const sx of [-1, 1]) {
        b.box(0.21, 0.048, 1.0, PAL.wallCream, { x: sx * 0.395, y: 0 });
        b.box(0.025, 0.052, 1.0, PAL.wallWhite, { x: sx * 0.295, y: 0 });
      }
      // Ligne axiale pointillée
      for (const z of [-0.36, -0.12, 0.12]) {
        b.box(0.028, 0.005, 0.12, PAL.roadLine, { y: 0.025, z });
      }
      // Passage piéton discret en bordure +Z
      addCrosswalk(b, 0, 0.38, 0, 0.025);
      return b.build('route_droite');
    },

    route_virage() {
      const b = makeBuilder();
      // Trottoir coin intérieur + extérieur (centre du virage en +0.5, +0.5)
      b.box(1.0, 0.046, 1.0, PAL.wallCream, { y: 0 });
      // Chaussée courbée au-dessus (légèrement plus haute que 0.024, bordures en relief)
      arcStrip(b, 0.5, 0.5, 0.21, 0.79, Math.PI, Math.PI * 1.5, 20, 0.0, 0.049, PAL.asphalt, 'soil');
      // Rebords crème lissés
      arcStrip(b, 0.5, 0.5, 0.185, 0.215, Math.PI, Math.PI * 1.5, 20, 0.0, 0.054, PAL.wallWhite);
      arcStrip(b, 0.5, 0.5, 0.785, 0.815, Math.PI, Math.PI * 1.5, 20, 0.0, 0.054, PAL.wallWhite);
      // Tirets axiaux courbés
      for (let i = 0; i < 4; i++) {
        const a0 = Math.PI + (i + 0.2) * (Math.PI * 0.5 / 4);
        const a1 = a0 + (Math.PI * 0.5 / 4) * 0.55;
        arcStrip(b, 0.5, 0.5, 0.486, 0.514, a0, a1, 4, 0.049, 0.004, PAL.roadLine);
      }
      return b.build('route_virage');
    },

    route_t() {
      const b = makeBuilder();
      // Asphalte complet en T (Z: -0.5..+0.5, X: -0.5..+0.5 côté +X)
      b.box(1.0, 0.024, 1.0, PAL.asphalt, { y: 0 }, 'soil');
      // Trottoir continu sur -X
      b.box(0.21, 0.048, 1.0, PAL.wallCream, { x: -0.395, y: 0 });
      b.box(0.025, 0.052, 1.0, PAL.wallWhite, { x: -0.295, y: 0 });
      // Deux coins trottoir sur +X
      for (const sz of [-1, 1]) {
        b.box(0.21, 0.048, 0.21, PAL.wallCream, { x: 0.395, y: 0, z: sz * 0.395 });
        b.box(0.22, 0.052, 0.025, PAL.wallWhite, { x: 0.39, y: 0, z: sz * 0.295 });
        b.box(0.025, 0.052, 0.22, PAL.wallWhite, { x: 0.295, y: 0, z: sz * 0.39 });
      }
      // Lignes pointillées & passages piétons
      b.box(0.028, 0.005, 0.14, PAL.roadLine, { y: 0.025, z: -0.40 });
      b.box(0.028, 0.005, 0.14, PAL.roadLine, { y: 0.025, z: 0.40 });
      b.box(0.14, 0.005, 0.028, PAL.roadLine, { x: 0.40, y: 0.025 });
      addCrosswalk(b, 0.36, 0, Math.PI / 2, 0.025);
      addCrosswalk(b, 0, -0.36, 0, 0.025);
      addCrosswalk(b, 0, 0.36, 0, 0.025);
      // Ligne STOP sur la branche +X
      b.box(0.036, 0.005, 0.26, PAL.roadLine, { x: 0.24, y: 0.025, z: -0.13 });
      return b.build('route_t');
    },

    route_croix() {
      const b = makeBuilder();
      b.box(1.0, 0.024, 1.0, PAL.asphalt, { y: 0 }, 'soil');
      // 4 coins trottoir crème + bordure blanche
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          b.box(0.21, 0.048, 0.21, PAL.wallCream, { x: sx * 0.395, y: 0, z: sz * 0.395 });
          b.box(0.22, 0.052, 0.024, PAL.wallWhite, { x: sx * 0.39, y: 0, z: sz * 0.295 });
          b.box(0.024, 0.052, 0.22, PAL.wallWhite, { x: sx * 0.295, y: 0, z: sz * 0.39 });
        }
      }
      // 4 passages piétons zébrés
      addCrosswalk(b, 0, 0.36, 0, 0.025);
      addCrosswalk(b, 0, -0.36, 0, 0.025);
      addCrosswalk(b, 0.36, 0, Math.PI / 2, 0.025);
      addCrosswalk(b, -0.36, 0, Math.PI / 2, 0.025);
      // Bandes STOP
      b.box(0.26, 0.005, 0.034, PAL.roadLine, { x: 0.13, y: 0.025, z: 0.25 });
      b.box(0.26, 0.005, 0.034, PAL.roadLine, { x: -0.13, y: 0.025, z: -0.25 });
      b.box(0.034, 0.005, 0.26, PAL.roadLine, { x: 0.25, y: 0.025, z: -0.13 });
      b.box(0.034, 0.005, 0.26, PAL.roadLine, { x: -0.25, y: 0.025, z: 0.13 });
      // Carré central discret
      b.box(0.06, 0.004, 0.06, PAL.roadLine, { y: 0.025 });
      return b.build('route_croix');
    },

    route_stop() {
      const b = makeBuilder();
      b.box(1.0, 0.024, 1.0, PAL.asphalt, { y: 0 }, 'soil');
      for (const sx of [-1, 1]) {
        b.box(0.21, 0.048, 1.0, PAL.wallCream, { x: sx * 0.395, y: 0 });
        b.box(0.025, 0.052, 1.0, PAL.wallWhite, { x: sx * 0.295, y: 0 });
      }
      // Ligne axiale pointillée
      for (const z of [-0.36, -0.12]) {
        b.box(0.028, 0.005, 0.12, PAL.roadLine, { y: 0.025, z });
      }
      // Bande STOP franche sur la voie droite
      b.box(0.26, 0.006, 0.055, PAL.roadLine, { x: 0.13, y: 0.025, z: 0.18 });
      // Panneau STOP octogonal rouge sur poteau acier
      b.cyl(0.012, 0.014, 0.30, 6, PAL.indSteel, { x: 0.36, y: 0.048, z: 0.18 }, 'metal');
      b.cyl(0.072, 0.072, 0.014, 8, PAL.wallWhite, { x: 0.36, y: 0.35, z: 0.18, rx: Math.PI / 2, centerY: true });
      b.cyl(0.060, 0.060, 0.018, 8, PAL.indRed, { x: 0.36, y: 0.35, z: 0.18, rx: Math.PI / 2, centerY: true });
      // Barre blanche stylisée représentant "STOP"
      b.box(0.076, 0.018, 0.022, PAL.wallWhite, { x: 0.36, y: 0.35, z: 0.18, centerY: true });
      return b.build('route_stop');
    },

    voiture_rouge(seed = 1) {
      return buildCar('voiture_rouge', PAL.indRed, PAL.wallWhite, seed, 'sport');
    },
    voiture_bleue(seed = 1) {
      return buildCar('voiture_bleue', PAL.roofBlue, PAL.wallCream, seed, 'sedan');
    },
    voiture_blanche(seed = 1) {
      return buildCar('voiture_blanche', PAL.wallWhite, PAL.wallCool, seed, 'suv');
    },
    voiture_jaune(seed = 1) {
      return buildCar('voiture_jaune', PAL.indYellow, PAL.indDark, seed, 'hatch');
    },
    voiture_verte(seed = 1) {
      return buildCar('voiture_verte', PAL.ecoGreen, PAL.wallCream, seed, 'sedan');
    },

    // ── PORT, RUE & AMBIANCE (8) ────────────────────────────────────────────
    ponton(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const deckY = 0.22;
      const len = 0.92, w = 0.42;

      // Pilotis enfoncés dans l'eau
      const pZ = [-0.36, -0.06, 0.24, 0.40];
      for (const z of pZ) {
        for (const sx of [-1, 1]) {
          const px = sx * (w * 0.46);
          const extra = z === 0.40 || z === -0.36 ? 0.14 : 0.09;
          b.cyl(0.028, 0.032, deckY + extra, 6, vary(PAL.woodDark, 0.08, rng), { x: px, y: 0, z });
          // Embout chapeau
          b.cyl(0.031, 0.031, 0.014, 6, PAL.wood, { x: px, y: deckY + extra, z });
        }
        // Traverse porteuse
        b.box(w, 0.028, 0.045, PAL.woodDark, { y: deckY - 0.028, z });
      }
      // Longerons
      for (const sx of [-1, 1]) {
        b.box(0.036, 0.028, len, PAL.woodDark, { x: sx * (w * 0.34), y: deckY - 0.016 });
      }
      // Planches de platelage espacées
      const planks = 13;
      for (let i = 0; i < planks; i++) {
        const z = -len * 0.47 + (i / (planks - 1)) * len * 0.94;
        b.box(w, 0.018, 0.058, vary(PAL.wood, 0.1, rng), { y: deckY, z });
      }
      // Cordages entre les pieux
      for (let i = 0; i < pZ.length - 1; i++) {
        for (const sx of [-1, 1]) {
          const px = sx * (w * 0.46);
          catenary(b, px, deckY + 0.075, pZ[i], px, deckY + 0.075, pZ[i + 1], 0.035, 5, 0.008, PAL.wallCream, 'solid');
        }
      }
      // Bollards d'amarrage fonte + caisse de pêche
      for (const sx of [-1, 1]) {
        b.cyl(0.022, 0.028, 0.052, 6, PAL.indDark, { x: sx * 0.15, y: deckY + 0.018, z: 0.33 }, 'metal');
        b.cyl(0.030, 0.024, 0.016, 6, PAL.indDark, { x: sx * 0.15, y: deckY + 0.070, z: 0.33 }, 'metal');
      }
      b.box(0.11, 0.075, 0.09, PAL.roofTerracotta, { x: -0.09, y: deckY + 0.018, z: -0.22, ry: 0.25 });
      return b.build('ponton');
    },

    barque(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const wood = vary(PAL.wood, 0.05, rng);
      const hullH = 0.095;

      // Coque profilée basse en bois
      b.box(0.22, hullH * 0.55, 0.34, wood, { y: 0.01 });
      // Proue pointue (+Z) et poupe rétrécie (-Z)
      b.cone(0.145, 0.16, 4, wood, { y: 0.058, z: 0.22, rx: Math.PI / 2, sx: 1.05, sz: 0.34, centerY: true });
      b.box(0.18, hullH * 0.52, 0.12, PAL.woodDark, { y: 0.014, z: -0.20 });

      // Bordés intérieurs + liston crème
      for (const sx of [-1, 1]) {
        b.box(0.022, hullH, 0.36, vary(PAL.wallCream, 0.04, rng), { x: sx * 0.105, y: 0.016 });
        b.box(0.024, hullH * 0.85, 0.16, PAL.indRed, { x: sx * 0.078, y: 0.022, z: 0.20, ry: -sx * 0.36 });
      }
      // Fond sombre & quille
      b.box(0.18, 0.014, 0.34, PAL.woodDark, { y: 0.028 });
      // Bancs en travers
      for (const z of [-0.14, 0.02, 0.14]) {
        b.box(0.19, 0.016, 0.052, PAL.wallCream, { y: 0.074, z });
      }
      // Deux rames posées
      for (const sx of [-1, 1]) {
        b.rod(sx * 0.095, 0.095, 0.04, sx * 0.20, 0.11, -0.18, 0.007, 0.006, 0xcaa070, { seg: 4 });
        b.box(0.036, 0.008, 0.095, PAL.roofBlue, { x: sx * 0.215, y: 0.11, z: -0.21, ry: sx * 0.42, centerY: true });
      }
      // Petite lanterne à l'avant
      b.rod(0, 0.08, 0.25, 0, 0.22, 0.25, 0.008, 0.006, PAL.indDark, { seg: 4 }, 'metal');
      b.ball(0.024, PAL.neonGold, { x: 0, y: 0.23, z: 0.25, detail: 0 }, 'neonGold');
      return b.build('barque');
    },

    lampadaire_jour() {
      const b = makeBuilder();
      b.cyl(0.048, 0.068, 0.055, 8, PAL.indDark, { y: 0 }, 'metal');
      b.cyl(0.022, 0.030, 0.44, 8, PAL.wallSlate, { y: 0.055 }, 'metal');
      // Potence courbée moderne
      b.rod(0, 0.48, 0, 0, 0.56, 0.05, 0.018, 0.014, PAL.wallSlate, { seg: 6 }, 'metal');
      b.rod(0, 0.56, 0.05, 0, 0.57, 0.16, 0.014, 0.012, PAL.wallSlate, { seg: 6 }, 'metal');
      // Tête de luminaire éteinte
      b.box(0.072, 0.022, 0.11, PAL.wallWhite, { y: 0.555, z: 0.18 }, 'metal');
      b.box(0.056, 0.012, 0.088, PAL.wallCool, { y: 0.545, z: 0.18 }, 'glass');
      return b.build('lampadaire_jour');
    },

    lampadaire_nuit() {
      const b = makeBuilder();
      b.cyl(0.048, 0.068, 0.055, 8, PAL.indDark, { y: 0 }, 'metal');
      b.cyl(0.022, 0.030, 0.44, 8, PAL.wallSlate, { y: 0.055 }, 'metal');
      b.rod(0, 0.48, 0, 0, 0.56, 0.05, 0.018, 0.014, PAL.wallSlate, { seg: 6 }, 'metal');
      b.rod(0, 0.56, 0.05, 0, 0.57, 0.16, 0.014, 0.012, PAL.wallSlate, { seg: 6 }, 'metal');
      // Luminaire + orbe / halo doré chaud
      b.box(0.074, 0.024, 0.115, PAL.indDark, { y: 0.556, z: 0.18 }, 'metal');
      b.box(0.058, 0.016, 0.092, PAL.neonGold, { y: 0.542, z: 0.18 }, 'neonGold');
      b.ball(0.052, PAL.neonGold, { x: 0, y: 0.515, z: 0.18, detail: 1 }, 'neonGold');
      return b.build('lampadaire_nuit');
    },

    bouee() {
      const b = makeBuilder();
      // Flotteur conique rayé rouge et blanc
      b.cyl(0.11, 0.14, 0.07, 10, PAL.indRed, { y: 0 });
      b.cyl(0.095, 0.11, 0.065, 10, PAL.wallWhite, { y: 0.07 });
      b.cyl(0.08, 0.095, 0.055, 10, PAL.indRed, { y: 0.135 });
      b.torus(0.125, 0.016, 6, 12, PAL.wallWhite, { y: 0.055, rx: Math.PI / 2 });
      // Cage métallique supérieure
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        b.rod(Math.cos(a) * 0.07, 0.18, Math.sin(a) * 0.07, Math.cos(a) * 0.028, 0.36, Math.sin(a) * 0.028, 0.008, 0.006, PAL.indRed, { seg: 4 }, 'metal');
      }
      b.cyl(0.044, 0.05, 0.022, 8, PAL.indDark, { y: 0.355 }, 'metal');
      // Balise lumineuse sommitale
      b.cyl(0.028, 0.028, 0.058, 8, PAL.neonGold, { y: 0.375 }, 'neonGold');
      b.cone(0.038, 0.028, 8, PAL.indRed, { y: 0.432 });
      return b.build('bouee');
    },

    fumee_volcan(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const layers = [
        { x: 0.00, y: 0.08, z: 0.00, r: 0.12, col: 0x6f687a },
        { x: 0.05, y: 0.21, z: -0.02, r: 0.16, col: 0x827b8d },
        { x: -0.04, y: 0.35, z: 0.04, r: 0.20, col: 0x9790a3 },
        { x: 0.07, y: 0.50, z: -0.03, r: 0.24, col: 0xaba5b8 },
        { x: -0.02, y: 0.68, z: 0.05, r: 0.28, col: 0xc2bdd0 },
      ];
      for (const l of layers) {
        b.ball(l.r, l.col, { x: l.x, y: l.y, z: l.z, sy: 0.80, detail: 1 }, 'smoke');
        for (let k = 0; k < 2; k++) {
          const a = rng.range(0, Math.PI * 2);
          b.ball(l.r * rng.range(0.55, 0.72), vary(l.col, 0.06, rng), {
            x: l.x + Math.cos(a) * l.r * 0.58,
            y: l.y + rng.range(-0.04, 0.05),
            z: l.z + Math.sin(a) * l.r * 0.58,
            detail: 1,
          }, 'smoke');
        }
      }
      return b.build('fumee_volcan');
    },

    braises(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      // Lit de scories basaltiques
      b.cyl(0.24, 0.29, 0.036, 7, 0x241e22, { y: 0 }, 'soil');
      // Blocs volcaniques sombres
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng.range(-0.3, 0.3);
        const r = rng.range(0.06, 0.19);
        b.dodeca(rng.range(0.05, 0.095), 0x262128, {
          x: Math.cos(a) * r, y: 0.045, z: Math.sin(a) * r, sy: rng.range(0.55, 0.9),
        });
      }
      // Poches & fissures incandescentes
      for (let i = 0; i < 8; i++) {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(0.02, 0.17);
        b.dodeca(rng.range(0.028, 0.055), i % 2 ? PAL.neonOrange : 0xff420e, {
          x: Math.cos(a) * r, y: rng.range(0.03, 0.07), z: Math.sin(a) * r, sy: 0.65,
        }, 'lava');
      }
      // Étincelles flottantes
      for (let i = 0; i < 10; i++) {
        b.ball(rng.range(0.009, 0.016), i % 3 === 0 ? PAL.neonGold : PAL.neonOrange, {
          x: rng.range(-0.18, 0.18), y: rng.range(0.14, 0.42), z: rng.range(-0.18, 0.18), detail: 0,
        }, i % 3 === 0 ? 'neonGold' : 'neonOrange');
      }
      return b.build('braises');
    },

    oiseaux(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      // 7 oiseaux stylisés en formation V / courbe aérienne
      const flock = [
        [0.00, 0.44, 0.24, 1.15, 0.25],
        [-0.14, 0.40, 0.12, 1.0, 0.55],
        [0.14, 0.42, 0.10, 1.0, -0.35],
        [-0.26, 0.36, -0.02, 0.92, 0.15],
        [0.25, 0.48, -0.04, 0.95, 0.42],
        [-0.08, 0.52, -0.16, 0.85, -0.25],
        [0.11, 0.38, -0.22, 0.90, 0.30],
      ];
      for (let i = 0; i < flock.length; i++) {
        const [x, y, z, s, bank] = flock[i];
        const col = i % 3 === 0 ? PAL.roofTerracotta : i % 3 === 1 ? 0x3b3545 : PAL.wallWhite;
        // Corps fin
        b.box(0.020 * s, 0.014 * s, 0.068 * s, col, { x, y, z, centerY: true });
        // Ailes en dièdre ouvert
        for (const sx of [-1, 1]) {
          b.box(0.092 * s, 0.007 * s, 0.032 * s, col, {
            x: x + sx * 0.046 * s, y: y + Math.sin(bank) * 0.018 * s, z: z + 0.006 * s,
            rz: sx * (0.28 + Math.sin(i * 1.4 + seed) * 0.22), ry: -sx * 0.22, centerY: true,
          }, 'doubleSide');
          // Pointe d'aile
          b.box(0.056 * s, 0.006 * s, 0.020 * s, lerpHex(col, 0x22202b, 0.25), {
            x: x + sx * 0.106 * s, y: y + Math.sin(bank) * 0.03 * s, z: z - 0.012 * s,
            rz: sx * (0.05 + rng.range(-0.15, 0.15)), ry: -sx * 0.45, centerY: true,
          }, 'doubleSide');
        }
      }
      return b.build('oiseaux');
    },

    // ── PROPS / MONUMENTS BONUS (8) ─────────────────────────────────────────
    cabane_plage(seed = 1) {
      const rng = makeRng(seed);
      const b = makeBuilder();
      const deckY = 0.09;

      // Dalle de sable fin + petits pilotis
      b.cyl(0.42, 0.46, 0.032, 8, PAL.sand, { y: 0 }, 'soil');
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          b.cyl(0.022, 0.026, deckY, 6, PAL.woodDark, { x: sx * 0.22, y: 0.02, z: sz * 0.24 });
        }
      }
      // Terrasse plancher bois
      b.box(0.54, 0.024, 0.58, PAL.wood, { y: deckY });
      // Cabane
      const cabY = deckY + 0.024;
      b.box(0.44, 0.24, 0.34, PAL.wallCream, { y: cabY, z: -0.09 });
      // Bardage horizontal discret
      for (let i = 0; i < 4; i++) {
        b.box(0.452, 0.010, 0.352, PAL.wood, { y: cabY + 0.04 + i * 0.055, z: -0.09 });
      }
      // Toit à deux pentes bleu/turquoise côtier
      b.gable(0.50, 0.16, 0.40, PAL.roofBlue, { y: cabY + 0.24, z: -0.09 });
      // Porte bois & fenêtre
      b.box(0.11, 0.16, 0.018, PAL.woodDark, { x: -0.09, y: cabY, z: 0.085 });
      b.box(0.11, 0.095, 0.016, PAL.waterPool, { x: 0.10, y: cabY + 0.09, z: 0.085 }, 'winWarm');

      // Auvent rayé rouge & blanc sur la véranda
      for (let i = 0; i < 5; i++) {
        const stripeCol = i % 2 === 0 ? PAL.indRed : PAL.wallWhite;
        b.box(0.088, 0.016, 0.22, stripeCol, {
          x: -0.176 + i * 0.088, y: cabY + 0.19, z: 0.18, rx: 0.34, centerY: true,
        });
      }
      // Poteaux de véranda
      for (const sx of [-0.21, 0.21]) {
        b.cyl(0.014, 0.016, 0.165, 6, PAL.wallWhite, { x: sx, y: cabY, z: 0.26 });
      }
      // Planche de surf appuyée + caisse
      b.box(0.085, 0.28, 0.018, PAL.neonOrange, { x: 0.25, y: cabY + 0.01, z: 0.03, rz: -0.22, ry: 0.2 });
      b.box(0.088, 0.032, 0.022, PAL.wallWhite, { x: 0.25, y: cabY + 0.14, z: 0.03, rz: -0.22, ry: 0.2 });
      b.box(0.10, 0.08, 0.08, vary(PAL.roofTerracotta, 0.06, rng), { x: -0.16, y: cabY, z: 0.21 });
      return b.build('cabane_plage');
    },

    parc_fontaine(seed = 1, opts = {}) {
      const rng = makeRng(seed);
      const g = new THREE.Group();
      g.name = 'parc_fontaine';
      if (opts.includeBase !== false) {
        g.add(hexBase(PAL.grassPark, 0.22, { soilDark: 0x4f782b }));
      }

      const b = makeBuilder();
      // Allées croisées en pierre claire
      b.box(0.24, 0.020, 1.62, PAL.wallCream, { y: 0 });
      b.box(1.62, 0.020, 0.24, PAL.wallCream, { y: 0 });
      // Rond-point central dalé
      b.cyl(0.38, 0.40, 0.024, 12, PAL.wallWhite, { y: 0 });

      // Bassin de fontaine + eau lumineuse cyan
      b.cyl(0.28, 0.30, 0.075, 12, PAL.wallWhite, { y: 0.022 });
      b.cyl(0.23, 0.23, 0.064, 12, PAL.waterPool, { y: 0.028 }, 'water');
      b.torus(0.26, 0.022, 6, 16, PAL.wallCream, { y: 0.098, rx: Math.PI / 2 });
      // Vasque & jet lumineux central
      b.cyl(0.055, 0.082, 0.16, 8, PAL.wallWhite, { y: 0.04 });
      b.cyl(0.12, 0.06, 0.045, 10, PAL.wallCream, { y: 0.18 });
      b.cyl(0.10, 0.10, 0.02, 10, PAL.waterPool, { y: 0.215 }, 'water');
      b.cone(0.055, 0.16, 8, PAL.neonCyan, { y: 0.22 }, 'neonCyan');
      b.ball(0.042, PAL.wallWhite, { y: 0.38, detail: 1 }, 'neonCyan');

      // 4 bancs orientés vers la fontaine
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const bx = Math.cos(a) * 0.45, bz = Math.sin(a) * 0.45;
        b.box(0.16, 0.022, 0.058, PAL.wood, { x: bx, y: 0.042, z: bz, ry: -a + Math.PI / 2 });
        b.box(0.16, 0.042, 0.016, PAL.woodDark, { x: bx + Math.cos(a) * 0.022, y: 0.062, z: bz + Math.sin(a) * 0.022, ry: -a + Math.PI / 2 });
      }
      // 4 arbres fleuris aux quadrants (alternance rose & blanc)
      const qPos = [[-0.50, -0.42], [0.50, -0.42], [-0.46, 0.46], [0.46, 0.46]];
      for (let i = 0; i < 4; i++) {
        const [tx, tz] = qPos[i];
        const col = i % 2 === 0 ? PAL.blossomPink : PAL.blossomWhite;
        b.cyl(0.016, 0.024, 0.18, 5, PAL.bark, { x: tx, y: 0, z: tz });
        b.ball(rng.range(0.12, 0.145), col, { x: tx, y: 0.24, z: tz, sy: 0.85, detail: 1 }, 'foliage');
        b.ball(0.08, lerpHex(col, 0xffffff, 0.25), { x: tx + 0.06, y: 0.21, z: tz - 0.05, detail: 1 }, 'foliage');
      }
      g.add(b.build('parc_fontaine_detail'));
      return g;
    },

    sculpture_fleche() {
      const b = makeBuilder();
      // Place circulaire à degrés épurée (capture 7)
      b.cyl(0.56, 0.60, 0.042, 16, PAL.wallCool, { y: 0 });
      b.cyl(0.46, 0.49, 0.042, 16, PAL.wallWhite, { y: 0.042 });
      b.cyl(0.32, 0.35, 0.048, 12, PAL.wallCream, { y: 0.084 });
      // Anneau lumineux fin cyan intégré au socle
      b.torus(0.38, 0.012, 6, 20, PAL.neonCyan, { y: 0.092, rx: Math.PI / 2 }, 'neonCyan');

      // Piédestal sombre contrasté
      b.cyl(0.12, 0.16, 0.14, 4, PAL.indDark, { y: 0.132, ry: Math.PI / 4 });
      // Haute flèche / obélisque blanc sculpté (deux lames entrecroisées effilées)
      b.cone(0.115, 1.15, 4, PAL.wallWhite, { y: 0.25, ry: Math.PI / 4, sx: 1.0, sz: 0.55 });
      b.cone(0.095, 0.96, 4, PAL.wallCool, { y: 0.25, ry: Math.PI / 4, sx: 0.48, sz: 1.15 });
      // Ailette dorée / crête verticale néon subtile
      b.box(0.018, 0.62, 0.022, PAL.neonGold, { y: 0.36, z: 0.04 }, 'neonGold');
      b.ball(0.030, PAL.neonCyan, { y: 1.41, detail: 1 }, 'neonCyan');
      return b.build('sculpture_fleche');
    },

    place_lumineuse(_seed = 1, opts = {}) {
      const g = new THREE.Group();
      g.name = 'place_lumineuse';
      if (opts.includeBase !== false) {
        g.add(hexBase(PAL.wallDark, 0.22, { soilDark: 0x222536, rimColor: 0xe6eaf4 }));
      }

      const b = makeBuilder();
      // Dalles tech en gradins
      b.cyl(0.76, 0.80, 0.026, 6, PAL.wallSlate, { y: 0 });
      b.cyl(0.62, 0.64, 0.028, 18, 0x32374a, { y: 0.026 });

      // Anneaux concentriques orange & cyan (capture 1)
      b.torus(0.56, 0.022, 8, 28, PAL.neonCyan, { y: 0.062, rx: Math.PI / 2 }, 'neonCyan');
      b.torus(0.41, 0.026, 8, 24, PAL.neonOrange, { y: 0.066, rx: Math.PI / 2 }, 'neonOrange');
      b.torus(0.26, 0.018, 8, 20, PAL.neonCyan, { y: 0.072, rx: Math.PI / 2 }, 'neonCyan');

      // 6 rayons lumineux & pylônes bas périphériques
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.box(0.026, 0.012, 0.42, i % 2 ? PAL.neonOrange : PAL.neonCyan, {
          x: Math.cos(a) * 0.42, y: 0.056, z: Math.sin(a) * 0.42, ry: -a + Math.PI / 2,
        }, i % 2 ? 'neonOrange' : 'neonCyan');
        b.box(0.08, 0.14, 0.08, PAL.wallWhite, {
          x: Math.cos(a) * 0.72, y: 0.026, z: Math.sin(a) * 0.72, ry: -a,
        });
        b.box(0.05, 0.024, 0.05, PAL.neonCyan, {
          x: Math.cos(a) * 0.72, y: 0.166, z: Math.sin(a) * 0.72, ry: -a,
        }, 'neonCyan');
      }

      // Socle & grand orbe blanc central rayonnant
      b.cyl(0.18, 0.22, 0.11, 12, PAL.wallWhite, { y: 0.054 });
      b.ball(0.20, 0xffffff, { y: 0.34, detail: 2 }, 'neonGold');
      // Anneau orbital incliné
      b.torus(0.29, 0.012, 6, 24, PAL.neonCyan, { y: 0.34, rx: 1.05, rz: 0.35 }, 'neonCyan');
      g.add(b.build('place_lumineuse_detail'));
      return g;
    },

    pylone_ht() {
      const b = makeBuilder();
      const steel = PAL.indSteel;
      const levels = [
        { y: 0.0, w: 0.22 },
        { y: 0.32, w: 0.165 },
        { y: 0.64, w: 0.118 },
        { y: 0.96, w: 0.080 },
        { y: 1.24, w: 0.048 },
      ];

      // 4 dés de fondation en béton
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          b.box(0.08, 0.05, 0.08, PAL.concrete, { x: sx * 0.22, y: 0, z: sz * 0.22 });
        }
      }

      // Montants principaux + contreventements en X sur les 4 faces
      for (let i = 0; i < levels.length - 1; i++) {
        const l0 = levels[i], l1 = levels[i + 1];
        const pts0 = [[-l0.w, -l0.w], [l0.w, -l0.w], [l0.w, l0.w], [-l0.w, l0.w]];
        const pts1 = [[-l1.w, -l1.w], [l1.w, -l1.w], [l1.w, l1.w], [-l1.w, l1.w]];
        for (let k = 0; k < 4; k++) {
          const nk = (k + 1) % 4;
          // Montant vertical incliné
          b.rod(pts0[k][0], l0.y, pts0[k][1], pts1[k][0], l1.y, pts1[k][1], 0.013, 0.011, steel, { seg: 4 }, 'metal');
          // Ceinture horizontale haute
          b.rod(pts1[k][0], l1.y, pts1[k][1], pts1[nk][0], l1.y, pts1[nk][1], 0.008, 0.008, steel, { seg: 4 }, 'metal');
          // Croix de Saint-André
          b.rod(pts0[k][0], l0.y, pts0[k][1], pts1[nk][0], l1.y, pts1[nk][1], 0.006, 0.006, steel, { seg: 4 }, 'metal');
          b.rod(pts0[nk][0], l0.y, pts0[nk][1], pts1[k][0], l1.y, pts1[k][1], 0.006, 0.006, steel, { seg: 4 }, 'metal');
        }
      }

      // Pointe sommitale
      b.cone(0.056, 0.14, 4, steel, { y: 1.24, ry: Math.PI / 4 }, 'metal');

      // 3 étages de bras (crossarms) + isolateurs + câbles caténaires
      const arms = [
        { y: 0.78, span: 0.44, baseW: 0.10 },
        { y: 1.00, span: 0.36, baseW: 0.075 },
        { y: 1.18, span: 0.25, baseW: 0.052 },
      ];
      for (const arm of arms) {
        for (const sx of [-1, 1]) {
          // Bras triangulé
          b.rod(sx * arm.baseW, arm.y, 0, sx * arm.span, arm.y, 0, 0.011, 0.007, steel, { seg: 4 }, 'metal');
          b.rod(sx * arm.baseW, arm.y + 0.09, 0, sx * arm.span, arm.y, 0, 0.007, 0.006, steel, { seg: 4 }, 'metal');
          // Chaîne d'isolateurs en verre/céramique cyan pâle
          b.cyl(0.016, 0.016, 0.072, 6, PAL.waterPool, { x: sx * (arm.span - 0.01), y: arm.y - 0.072 }, 'metal');
          b.torus(0.022, 0.006, 5, 8, PAL.wallWhite, { x: sx * (arm.span - 0.01), y: arm.y - 0.036, rx: Math.PI / 2 });
          // Portions de câbles caténaires de part et d'autre
          catenary(b, sx * (arm.span - 0.01), arm.y - 0.074, -0.46, sx * (arm.span - 0.01), arm.y - 0.074, 0, 0.045, 5, 0.0045, 0x262a34, 'metal');
          catenary(b, sx * (arm.span - 0.01), arm.y - 0.074, 0, sx * (arm.span - 0.01), arm.y - 0.074, 0.46, 0.045, 5, 0.0045, 0x262a34, 'metal');
        }
      }
      return b.build('pylone_ht');
    },

    ferme_solaire() {
      const b = makeBuilder();
      // Dalle technique gravier clair
      b.box(0.92, 0.028, 0.88, PAL.wallCream, { y: 0 }, 'soil');

      // 2 rangées × 3 panneaux photovoltaïques inclinés
      for (const rz of [-0.20, 0.16]) {
        for (const cx of [-0.26, 0.02, 0.30]) {
          // Châssis / pieds acier
          b.cyl(0.012, 0.015, 0.11, 5, PAL.indSteel, { x: cx, y: 0.028, z: rz - 0.05 }, 'metal');
          b.cyl(0.012, 0.015, 0.06, 5, PAL.indSteel, { x: cx, y: 0.028, z: rz + 0.05 }, 'metal');
          // Cadre alu + panneau bleu solaire
          b.box(0.24, 0.016, 0.21, PAL.indSteel, { x: cx, y: 0.125, z: rz, rx: 0.46, centerY: true }, 'metal');
          b.box(0.222, 0.012, 0.192, PAL.solarBlue, { x: cx, y: 0.132, z: rz, rx: 0.46, centerY: true }, 'metal');
          // Quadrillage cellules
          b.box(0.224, 0.004, 0.006, 0x8bc4ff, { x: cx, y: 0.138, z: rz, rx: 0.46, centerY: true });
          b.box(0.006, 0.004, 0.194, 0x8bc4ff, { x: cx, y: 0.138, z: rz, rx: 0.46, centerY: true });
        }
      }
      // Armoire onduleur blanche + LED verte
      b.box(0.11, 0.19, 0.12, PAL.wallWhite, { x: -0.35, y: 0.028, z: 0.34 });
      b.box(0.06, 0.022, 0.012, PAL.neonGreen, { x: -0.35, y: 0.16, z: 0.402 }, 'neonGreen');
      return b.build('ferme_solaire');
    },

    station_radar() {
      const b = makeBuilder();
      // Base circulaire segmentée blanche & béton (capture 7)
      b.cyl(0.46, 0.50, 0.065, 12, PAL.concrete, { y: 0 });
      b.cyl(0.40, 0.42, 0.11, 12, PAL.wallWhite, { y: 0.065 });
      // Segments techniques verticaux autour du tambour
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.box(0.042, 0.09, 0.04, i % 2 ? PAL.wallSlate : PAL.wallCool, {
          x: Math.cos(a) * 0.40, y: 0.072, z: Math.sin(a) * 0.40, ry: -a,
        });
      }
      // Bandeau lumineux cyan autour de la plateforme
      b.torus(0.39, 0.012, 6, 20, PAL.neonCyan, { y: 0.178, rx: Math.PI / 2 }, 'neonCyan');

      // Tourelle support
      b.cyl(0.18, 0.24, 0.16, 10, PAL.wallCream, { y: 0.175 });
      // Radôme blanc sphérique géodésique
      b.ball(0.24, PAL.wallWhite, { y: 0.52, detail: 1 });
      b.torus(0.242, 0.012, 6, 16, PAL.wallCool, { y: 0.42, rx: Math.PI / 2 });

      // Antenne secondaire latérale (parabole inclinée + mât)
      b.cyl(0.016, 0.022, 0.44, 6, PAL.indSteel, { x: 0.30, y: 0.175, z: -0.14 }, 'metal');
      b.ball(0.022, PAL.neonRed, { x: 0.30, y: 0.625, z: -0.14, detail: 0 }, 'neonRed');
      b.rod(0.30, 0.46, -0.14, 0.42, 0.46, -0.14, 0.008, 0.006, PAL.indSteel, { seg: 4 }, 'metal');
      b.cone(0.11, 0.055, 10, PAL.wallWhite, { x: -0.27, y: 0.33, z: 0.20, rx: -0.65, rz: 0.45, centerY: true });
      b.cyl(0.022, 0.032, 0.14, 6, PAL.indDark, { x: -0.27, y: 0.175, z: 0.20 }, 'metal');
      return b.build('station_radar');
    },

    chateau_eau_treillis() {
      const b = makeBuilder();
      const steel = PAL.indSteel;
      const H = 0.78;
      const rB = 0.24, rT = 0.165;

      // Dalle de fondation circulaire
      b.cyl(0.34, 0.36, 0.048, 8, PAL.concrete, { y: 0 });
      // 4 piliers treillis inclinés + contreventements sur 3 niveaux
      const tiers = 3;
      for (let t = 0; t < tiers; t++) {
        const f0 = t / tiers, f1 = (t + 1) / tiers;
        const y0 = 0.048 + f0 * (H - 0.048);
        const y1 = 0.048 + f1 * (H - 0.048);
        const w0 = rB + (rT - rB) * f0;
        const w1 = rB + (rT - rB) * f1;
        const c0 = [[-w0, -w0], [w0, -w0], [w0, w0], [-w0, w0]];
        const c1 = [[-w1, -w1], [w1, -w1], [w1, w1], [-w1, w1]];
        for (let k = 0; k < 4; k++) {
          const nk = (k + 1) % 4;
          b.rod(c0[k][0], y0, c0[k][1], c1[k][0], y1, c1[k][1], 0.016, 0.014, steel, { seg: 5 }, 'metal');
          b.rod(c1[k][0], y1, c1[k][1], c1[nk][0], y1, c1[nk][1], 0.010, 0.010, steel, { seg: 4 }, 'metal');
          b.rod(c0[k][0], y0, c0[k][1], c1[nk][0], y1, c1[nk][1], 0.007, 0.007, steel, { seg: 4 }, 'metal');
          b.rod(c0[nk][0], y0, c0[nk][1], c1[k][0], y1, c1[k][1], 0.007, 0.007, steel, { seg: 4 }, 'metal');
        }
      }
      // Conduite d'eau centrale verticale
      b.cyl(0.056, 0.062, H + 0.02, 8, PAL.wallSlate, { y: 0.048 }, 'metal');

      // Passerelle circulaire + garde-corps
      b.cyl(0.30, 0.30, 0.028, 14, PAL.wallSlate, { y: H }, 'metal');
      b.torus(0.295, 0.009, 6, 18, steel, { y: H + 0.075, rx: Math.PI / 2 }, 'metal');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.rod(Math.cos(a) * 0.295, H + 0.02, Math.sin(a) * 0.295, Math.cos(a) * 0.295, H + 0.078, Math.sin(a) * 0.295, 0.006, 0.006, steel, { seg: 4 }, 'metal');
      }

      // Réservoir cylindrique rayé orange & blanc (captures 1 & 5)
      const tankY = H + 0.028;
      b.cyl(0.24, 0.24, 0.095, 16, PAL.indOrange, { y: tankY });
      b.cyl(0.242, 0.242, 0.095, 16, PAL.wallWhite, { y: tankY + 0.095 });
      b.cyl(0.24, 0.24, 0.095, 16, PAL.indOrange, { y: tankY + 0.190 });
      b.cyl(0.242, 0.242, 0.065, 16, PAL.wallWhite, { y: tankY + 0.285 });
      // Fond conique inférieur discret
      b.cyl(0.24, 0.08, 0.09, 16, PAL.indOrange, { y: tankY - 0.09 });

      // Toit conique acier + balise rouge de sécurité
      b.cone(0.265, 0.14, 16, PAL.wallSlate, { y: tankY + 0.35 }, 'metal');
      b.rod(0, tankY + 0.48, 0, 0, tankY + 0.60, 0, 0.008, 0.005, steel, { seg: 4 }, 'metal');
      b.ball(0.022, PAL.neonRed, { y: tankY + 0.61, detail: 0 }, 'neonRed');
      return b.build('chateau_eau_treillis');
    },
  };

  return { CATALOG, builders };
}

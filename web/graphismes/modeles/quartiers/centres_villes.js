// ─────────────────────────────────────────────────────────────────────────────
//  centres_villes.js — Les 13 centres-villes : chacun est sa ville en miniature.
//    • le plan réel, très simplifié (est à +x, sud à +z) : fleuve, port, mer, colline, grandes rues
//    • ses monuments, bien en vue ; ses vraies tours, seulement si elle en a (plus la ville est grande, plus il y en a)
//    • son vieux quartier et ses immeubles, dans le style de la région (villes_lieux.js : STYLES)
//  Le moteur du plan (villes_plan.js) pose tout sans chevauchement ni dépassement.
// ─────────────────────────────────────────────────────────────────────────────
import { createPlan, rect, disque, Y } from './villes_plan.js';
import { LIEUX as L, STYLES as S } from './villes_lieux.js';

export function createCentresVilles(kit) {
  const { THREE, PAL, colorize } = kit;

  const FOUNTAIN_WATER = 0x5cd4e6;
  const PIERRE = 0xebe1c8;
  const PIERRE_WARM = 0xe4d4b4;
  const BLANC = 0xf4f1ea;
  const ARDOISE = 0x56606c;
  const ZINC = 0x8a96a2;
  const OR = 0xe2b84a;
  const BRONZE = 0x765a40;
  const BOIS = 0x6a4a32;

  // ── Contexte local (translation, rotation Y, échelle) pour un monument ─────
  // Facilite la pose précise des détails sans erreur de trigonométrie ni flottement.
  function makeLocal(b, ox, oy, oz, ry = 0, scale = 1) {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const pt = (lx, ly, lz) => [
      ox + (lx * cs + lz * sn) * scale,
      oy + ly * scale,
      oz + (-lx * sn + lz * cs) * scale,
    ];
    const xf = (o = {}) => {
      const [wx, wy, wz] = pt(o.x ?? 0, o.y ?? 0, o.z ?? 0);
      return {
        ...o,
        x: wx,
        y: wy,
        z: wz,
        ry: (o.ry ?? 0) + ry,
      };
    };
    const api = {
      pt,
      box(w, h, d, col, o = {}, matKey = 'solid') {
        b.box(w * scale, h * scale, d * scale, col, xf(o), matKey);
        return api;
      },
      cyl(rT, rB, h, seg, col, o = {}, matKey = 'solid') {
        b.cyl(rT * scale, rB * scale, h * scale, seg, col, xf(o), matKey);
        return api;
      },
      cone(r, h, seg, col, o = {}, matKey = 'solid') {
        b.cone(r * scale, h * scale, seg, col, xf(o), matKey);
        return api;
      },
      ball(r, col, o = {}, matKey = 'solid') {
        b.ball(r * scale, col, xf(o), matKey);
        return api;
      },
      torus(r, tube, rSeg, tSeg, col, o = {}, matKey = 'solid') {
        b.torus(r * scale, tube * scale, rSeg, tSeg, col, xf(o), matKey);
        return api;
      },
      gable(w, h, d, col, o = {}, matKey = 'solid') {
        b.gable(w * scale, h * scale, d * scale, col, xf(o), matKey);
        return api;
      },
      rod(ax, ay, az, bx, by, bz, rBot, rTop, col, o = {}, matKey = 'solid') {
        const [x0, y0, z0] = pt(ax, ay, az);
        const [x1, y1, z1] = pt(bx, by, bz);
        b.rod(x0, y0, z0, x1, y1, z1, rBot * scale, rTop * scale, col, o, matKey);
        return api;
      },
      windows(w, h, d, cols, rows, o = {}, winCol = PAL.windowCool, matKey = 'solid') {
        b.windows(w * scale, h * scale, d * scale, cols, rows, xf(o), winCol, matKey);
        return api;
      },
      lathe(pts, seg, col, o = {}, matKey = 'solid') {
        b.lathe(pts.map(([r, y]) => [r * scale, y * scale]), seg, col, xf(o), matKey);
        return api;
      },
      /** Tronc de pyramide : base w × d, sommet tw × td. */
      tronc(w, h, d, tw, td, col, o = {}, matKey = 'solid') {
        const g = new THREE.BoxGeometry(w * scale, h * scale, d * scale), P = g.attributes.position, q = xf(o);
        for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setXYZ(i, (P.getX(i) * tw) / w, P.getY(i), (P.getZ(i) * td) / d);
        g.rotateY(q.ry); g.translate(q.x, q.y + (h * scale) / 2, q.z);
        const n = g.toNonIndexed(); n.computeVertexNormals();
        b.add(matKey, colorize(n, col));
        return api;
      },
      // Sous-helpers architecturaux locaux
      mansart(w, d, y, x = 0, z = 0, col = ARDOISE, lry = 0, h = 0.045) {
        api.box(w, h * 0.62, d, col, { x, y, z, ry: lry });
        api.gable(w * 0.96, h * 0.72, d * 0.72, col, { x, y: y + h * 0.6, z, ry: lry });
        return api;
      },
      hipRoof(w, d, h, y, x = 0, z = 0, col = ARDOISE, lry = 0) {
        // Toit à 4 pentes stylisé (tronc de pyramide + crête)
        api.box(w, h * 0.3, d, col, { x, y, z, ry: lry });
        api.gable(w * 0.92, h * 0.78, d * 0.88, col, { x, y: y + h * 0.28, z, ry: lry });
        return api;
      },
      miniTree(x, z, s = 1, col = PAL.grassPark, y = 0) {
        api.cyl(0.008 * s, 0.012 * s, 0.062 * s, 5, PAL.bark, { x, y, z });
        api.ball(0.044 * s, col, { x, y: y + 0.088 * s, z, detail: 1 }, 'foliage');
        return api;
      },
      miniPalm(x, z, h = 0.22, y = 0) {
        api.rod(x, y, z, x + 0.025, y + h, z + 0.01, 0.011, 0.007, 0x8a6a48);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          api.box(0.018, 0.005, 0.1, 0x529a42, {
            x: x + 0.025 + Math.sin(a) * 0.045,
            y: y + h - 0.008,
            z: z + 0.01 + Math.cos(a) * 0.045,
            ry: a,
            rx: 0.45,
            centerY: true,
          }, 'doubleSide');
        }
        return api;
      },
      colRow(x0, x1, z, y, h, n, col = BLANC, r = 0.01) {
        for (let i = 0; i < n; i++) {
          const cx = n === 1 ? (x0 + x1) * 0.5 : x0 + ((x1 - x0) * i) / (n - 1);
          api.cyl(r * 0.9, r, h, 7, col, { x: cx, y, z });
        }
        return api;
      },
      colombage(x, z, w, h, d, wallCol, beamCol, roofCol, lry = 0, y = 0, flowers = false) {
        const csL = Math.cos(lry), snL = Math.sin(lry);
        const oL = (dx, dz) => ({ x: x + dx * csL + dz * snL, z: z - dx * snL + dz * csL });
        api.box(w, h, d, wallCol, { x, y, z, ry: lry });
        // Toit pentu en bâtière
        api.gable(w + 0.022, h * 0.72, d + 0.024, roofCol, { x, y: y + h, z, ry: lry });
        // Pans de bois verticaux et horizontaux sur ±Z
        for (const s of [-1, 1]) {
          for (const f of [-0.42, -0.14, 0.14, 0.42]) {
            api.box(0.009, h, 0.005, beamCol, { ...oL(f * w, s * (d * 0.5 + 0.002)), y, ry: lry });
          }
          for (const fy of [0.34, 0.68, 0.96]) {
            api.box(w + 0.002, 0.009, 0.005, beamCol, { ...oL(0, s * (d * 0.5 + 0.002)), y: y + h * fy, ry: lry });
          }
          // Diagonales caractéristiques
          const pA = oL(-0.42 * w, s * (d * 0.5 + 0.003));
          const pB = oL(-0.14 * w, s * (d * 0.5 + 0.003));
          api.rod(pA.x, y + h * 0.34, pA.z, pB.x, y + h * 0.68, pB.z, 0.004, 0.004, beamCol);
          const pC = oL(0.42 * w, s * (d * 0.5 + 0.003));
          const pD = oL(0.14 * w, s * (d * 0.5 + 0.003));
          api.rod(pC.x, y + h * 0.34, pC.z, pD.x, y + h * 0.68, pD.z, 0.004, 0.004, beamCol);
          // Fenêtres
          for (const fx of [-0.28, 0.28]) {
            api.box(w * 0.16, h * 0.18, 0.006, 0x9cb4c8, { ...oL(fx * w, s * (d * 0.5 + 0.004)), y: y + h * 0.46, ry: lry });
            if (flowers) {
              api.box(w * 0.17, 0.012, 0.014, 0xd84638, { ...oL(fx * w, s * (d * 0.5 + 0.01)), y: y + h * 0.42, ry: lry });
            }
          }
        }
        return api;
      },
      gothicSpire(x, z, w, hTower, hSpire, stoneCol, spireCol = stoneCol, y = 0) {
        api.box(w, hTower, w, stoneCol, { x, y, z });
        // Corniche et contreforts
        api.box(w * 1.1, 0.014, w * 1.1, stoneCol, { x, y: y + hTower - 0.01, z });
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          api.cone(w * 0.13, w * 0.55, 4, stoneCol, {
            x: x + sx * w * 0.42, y: y + hTower, z: z + sz * w * 0.42, ry: Math.PI / 4,
          });
        }
        // Flèche octogonale élancée + croix/épi
        api.cone(w * 0.41, hSpire, 8, spireCol, { x, y: y + hTower, z });
        api.cyl(0.003, 0.004, 0.04, 4, spireCol, { x, y: y + hTower + hSpire - 0.005, z });
        // Baies gothiques sombres
        for (const sz of [1, -1]) {
          api.box(w * 0.28, hTower * 0.3, 0.006, 0x3b3c46, {
            x, y: y + hTower * 0.52, z: z + sz * (w * 0.5 + 0.002),
          });
        }
        return api;
      },
    };
    return api;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  1. PARIS — Tour Eiffel + Arc de Triomphe & Place de l'Étoile
  // ═══════════════════════════════════════════════════════════════════════════
  function lmTourEiffel(m) {
    // Parvis Champ-de-Mars
    m.cyl(0.24, 0.25, 0.008, 16, 0xd4cab0, { y: 0 });
    m.box(0.32, 0.004, 0.12, 0x82b250, { x: 0, y: 0.008, z: 0.12 });
    const y0 = 0.008;
    const FER = 0x765e46, FER_D = 0x5c4835;

    // 4 socles en pierre au sol
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [sx, sz] of corners) {
      m.box(0.056, 0.022, 0.056, 0xd0c6b2, { x: sx * 0.135, y: y0, z: sz * 0.135 });
    }
    const yBase = y0 + 0.02;
    const r0 = 0.135, r1 = 0.078, r2 = 0.042, r3 = 0.014;
    const y1 = 0.24, y2 = 0.48, y3 = 0.78;

    // 4 piliers en treillis métallique (2 niveaux + flèche)
    for (const [sx, sz] of corners) {
      // Niveau 1 : 4 arêtes par pilier + croisillons
      const spread = 0.018;
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        m.rod(
          sx * r0 + dx * spread, yBase, sz * r0 + dz * spread,
          sx * r1 + dx * 0.01, y1, sz * r1 + dz * 0.01,
          0.007, 0.0055, FER, {}, 'metal',
        );
      }
      // Croisillons de la base au 1er étage
      m.rod(sx * r0, yBase + 0.04, sz * r0, sx * r1, y1 - 0.03, sz * r1, 0.005, 0.004, FER_D, {}, 'metal');
      // Niveau 2 (1er → 2e étage)
      m.rod(sx * r1 + 0.006, y1, sz * r1, sx * r2 + 0.004, y2, sz * r2, 0.0065, 0.005, FER, {}, 'metal');
      m.rod(sx * r1 - 0.006, y1, sz * r1, sx * r2 - 0.004, y2, sz * r2, 0.0065, 0.005, FER, {}, 'metal');
      // Niveau 3 (2e → sommet)
      m.rod(sx * r2, y2, sz * r2, sx * r3, y3, sz * r3, 0.006, 0.004, FER, {}, 'metal');
    }

    // Croisillons en X sur les 4 faces (niveaux 1, 2 et 3)
    const facePairs = [
      [[1, 1], [-1, 1]],
      [[1, -1], [-1, -1]],
      [[1, 1], [1, -1]],
      [[-1, 1], [-1, -1]],
    ];
    for (const [[ax, az], [bx, bz]] of facePairs) {
      // Arche inférieure en 3 segments courbes
      const aPts = [
        [ax * r0, yBase + 0.055, az * r0],
        [(ax * 0.65 + bx * 0.35) * 0.125, yBase + 0.135, (az * 0.65 + bz * 0.35) * 0.125],
        [(ax * 0.35 + bx * 0.65) * 0.125, yBase + 0.135, (az * 0.35 + bz * 0.65) * 0.125],
        [bx * r0, yBase + 0.055, bz * r0],
      ];
      for (let i = 0; i < 3; i++) {
        m.rod(...aPts[i], ...aPts[i + 1], 0.0055, 0.0055, FER_D, {}, 'metal');
      }
      // X-bracing niveau 2
      m.rod(ax * r1, y1 + 0.02, az * r1, bx * r2, y2 - 0.02, bz * r2, 0.0038, 0.0038, FER_D, {}, 'metal');
      m.rod(bx * r1, y1 + 0.02, bz * r1, ax * r2, y2 - 0.02, az * r2, 0.0038, 0.0038, FER_D, {}, 'metal');
      // Ceinture intermédiaire niveau 3
      for (const t of [0.35, 0.7]) {
        const rr = r2 + (r3 - r2) * t;
        const yy = y2 + (y3 - y2) * t;
        m.rod(ax * rr, yy, az * rr, bx * rr, yy, bz * rr, 0.0035, 0.0035, FER_D, {}, 'metal');
      }
    }

    // 1er étage
    m.box(0.19, 0.022, 0.19, FER, { y: y1 }, 'metal');
    m.box(0.205, 0.008, 0.205, 0x8f765b, { y: y1 + 0.018 }, 'metal');
    // 2e étage
    m.box(0.115, 0.02, 0.115, FER, { y: y2 }, 'metal');
    m.box(0.125, 0.008, 0.125, 0x8f765b, { y: y2 + 0.016 }, 'metal');
    // 3e étage / plateforme sommet
    m.box(0.052, 0.026, 0.052, FER, { y: y3 }, 'metal');
    m.box(0.058, 0.01, 0.058, 0xffd27a, { y: y3 + 0.016 }, 'neonGold');
    m.cone(0.024, 0.05, 8, FER_D, { y: y3 + 0.024 }, 'metal');
    // Antenne / flèche sommitale
    m.cyl(0.003, 0.006, 0.21, 6, 0xd8dce2, { y: y3 + 0.06 }, 'metal');
    m.ball(0.009, 0xffd27a, { y: y3 + 0.27, detail: 0 }, 'neonGold');
  }

  function lmArcEtoile(m) {
    // Anneau routier de l'Étoile
    m.cyl(0.255, 0.26, 0.006, 24, 0x5c5e64, { y: 0 });
    m.cyl(0.18, 0.182, 0.009, 24, 0xdcd5c5, { y: 0 });
    // 12 avenues rayonnantes courtes (restent dans la dalle)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      m.box(0.014, 0.005, 0.075, 0x5c5e64, { x: Math.sin(a) * 0.23, y: 0.001, z: Math.cos(a) * 0.23, ry: a });
    }
    const y0 = 0.009;
    const S = 0xeee4cc, SD = 0xd6cab0;
    // Socles et 2 piles massives
    for (const s of [-1, 1]) {
      m.box(0.086, 0.022, 0.132, SD, { x: s * 0.088, y: y0 });
      m.box(0.076, 0.18, 0.12, S, { x: s * 0.088, y: y0 + 0.022 });
      // Bas-reliefs discrets
      m.box(0.042, 0.07, 0.008, 0xe0d3b6, { x: s * 0.088, y: y0 + 0.06, z: 0.062 });
      m.box(0.042, 0.07, 0.008, 0xe0d3b6, { x: s * 0.088, y: y0 + 0.06, z: -0.062 });
    }
    // Bandeau voûté (linteau + demi-arche)
    m.box(0.252, 0.068, 0.12, S, { y: y0 + 0.19 });
    // Corniche saillante
    m.box(0.272, 0.016, 0.14, 0xf6eee0, { y: y0 + 0.232 });
    // Attique supérieur + parapet
    m.box(0.254, 0.042, 0.124, S, { y: y0 + 0.248 });
    m.box(0.264, 0.01, 0.132, SD, { y: y0 + 0.288 });
    // Voûte intérieure (cylindre transverse au sommet de l'ouverture)
    m.cyl(0.052, 0.052, 0.118, 12, SD, { y: y0 + 0.186, rx: Math.PI / 2, centerY: true });
    // Dalle & flamme du Soldat inconnu
    m.box(0.04, 0.006, 0.04, 0x808088, { y: y0 });
    m.cone(0.01, 0.024, 6, 0xffaa38, { y: y0 + 0.006 }, 'neonOrange');
    m.ball(0.008, 0xffd26a, { y: y0 + 0.014, detail: 0 }, 'neonGold');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  2. MARSEILLE — Notre-Dame-de-la-Garde + Vieux-Port & Ombrière
  // ═══════════════════════════════════════════════════════════════════════════
  function lmNotreDameGarde(m) {
    // Rocher calcaire en terrasses
    m.cyl(0.22, 0.265, 0.08, 7, 0xa89d8a, { y: 0 });
    m.cyl(0.175, 0.21, 0.09, 7, 0xbab09c, { y: 0.075 });
    m.cyl(0.14, 0.165, 0.07, 7, 0xcac0ac, { y: 0.16 });
    const y0 = 0.225;
    // Parvis clair
    m.cyl(0.148, 0.155, 0.016, 8, 0xe4dac6, { y: y0 });
    const yB = y0 + 0.016;
    const STRIPE = 0x7a8d80;

    // Nef rayée néo-byzantine (crème & pierre grise/verte)
    for (let i = 0; i < 6; i++) {
      m.box(0.18, 0.019, 0.11, i % 2 ? STRIPE : BLANC, { y: yB + i * 0.019, z: -0.028 });
    }
    // Abside & coupole verte
    m.ball(0.045, 0x6f8b7d, { y: yB + 0.115, z: -0.042, sy: 0.82, detail: 1 });
    m.cone(0.012, 0.032, 6, OR, { y: yB + 0.15, z: -0.042 }, 'metal');
    // Petits transepts latéraux
    m.box(0.22, 0.072, 0.056, BLANC, { y: yB, z: -0.025 });
    m.gable(0.23, 0.028, 0.062, 0x8a998e, { y: yB + 0.072, z: -0.025 });

    // Clocher rayé carré
    for (let i = 0; i < 9; i++) {
      m.box(0.076, 0.024, 0.076, i % 2 ? STRIPE : BLANC, { y: yB + i * 0.024, z: 0.062 });
    }
    const yTop = yB + 9 * 0.024;
    // Beffroi supérieur & corniche
    m.box(0.068, 0.058, 0.068, BLANC, { y: yTop, z: 0.062 });
    m.box(0.08, 0.012, 0.08, 0xe8e2d6, { y: yTop + 0.056, z: 0.062 });
    // Piédestal octogonal & Bonne Mère dorée
    m.cyl(0.022, 0.03, 0.048, 8, BLANC, { y: yTop + 0.066, z: 0.062 });
    m.cyl(0.014, 0.02, 0.052, 8, OR, { y: yTop + 0.114, z: 0.062 }, 'metal');
    m.ball(0.015, OR, { y: yTop + 0.172, z: 0.062, detail: 1 }, 'metal');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  3. LYON — Basilique de Fourvière + Tour Part-Dieu (« le Crayon »)
  // ═══════════════════════════════════════════════════════════════════════════
  function lmFourviere(m) {
    // Colline verte en terrasses + mur de soutènement
    m.cyl(0.24, 0.27, 0.065, 8, 0x6f9e4a, { y: 0 });
    m.cyl(0.19, 0.225, 0.055, 8, 0x82b25a, { y: 0.062 });
    m.cyl(0.175, 0.18, 0.012, 8, 0xe4dccb, { y: 0.114 });
    const y0 = 0.126;

    // Nef blanche de la basilique
    m.box(0.22, 0.125, 0.12, BLANC, { y: y0, z: 0 });
    m.gable(0.228, 0.045, 0.128, 0x9aa2aa, { y: y0 + 0.125, z: 0 });
    m.windows(0.22, 0.125, 0.12, 4, 2, { y: y0, z: 0 }, 0x8ba2bc);
    // Fronton d'entrée à colonnes
    m.colRow(-0.056, 0.056, 0.072, y0, 0.088, 4, 0xfaf7f2, 0.007);
    m.box(0.145, 0.02, 0.028, BLANC, { y: y0 + 0.088, z: 0.066 });

    // 4 tours octogonales d'angle couronnées de créneaux
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const tx = sx * 0.122, tz = sz * 0.064;
      m.cyl(0.026, 0.029, 0.19, 8, BLANC, { x: tx, y: y0, z: tz });
      m.cyl(0.03, 0.028, 0.016, 8, 0xe8e2d6, { x: tx, y: y0 + 0.188, z: tz });
      for (let k = 0; k < 4; k++) {
        const a = k * (Math.PI / 2);
        m.box(0.009, 0.018, 0.009, BLANC, {
          x: tx + Math.sin(a) * 0.022, y: y0 + 0.204, z: tz + Math.cos(a) * 0.022,
        });
      }
    }
    // Petite chapelle + Vierge dorée
    m.cone(0.022, 0.05, 6, 0x8a929a, { x: 0, y: y0 + 0.165, z: -0.02 });
    m.cyl(0.004, 0.005, 0.05, 5, OR, { x: 0, y: y0 + 0.21, z: -0.02 }, 'metal');
    m.ball(0.011, OR, { x: 0, y: y0 + 0.264, z: -0.02, detail: 0 }, 'metal');
    // Arbres sur les pentes
    m.miniTree(-0.18, 0.12, 0.65, 0x5f8f3c, 0.06);
    m.miniTree(0.18, 0.11, 0.65, 0x70a246, 0.06);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  4. TOULOUSE — Capitole & croix occitane + Fusée Ariane
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCapitole(m) {
    // Place rose-ocre du Capitole
    m.cyl(0.245, 0.25, 0.008, 12, 0xdcbca4, { y: 0 });
    const y0 = 0.008;
    const BRIQUE = 0xd38268;
    // Grande façade en brique rose
    m.box(0.45, 0.14, 0.12, BRIQUE, { y: y0, z: -0.085 });
    m.box(0.46, 0.018, 0.13, 0x8a8f96, { y: y0 + 0.14, z: -0.085 });
    m.windows(0.45, 0.14, 0.12, 8, 2, { y: y0, z: -0.085 }, 0x9fb8cc);

    // Avant-corps blanc central + 8 colonnes classiques
    m.box(0.18, 0.155, 0.135, BLANC, { y: y0, z: -0.078 });
    m.colRow(-0.072, 0.072, -0.006, y0, 0.128, 8, 0xf7f1e6, 0.0065);
    m.box(0.19, 0.022, 0.032, BLANC, { y: y0 + 0.128, z: -0.008 });
    // Fronton central sculpté
    m.gable(0.14, 0.044, 0.046, BLANC, { y: y0 + 0.15, z: -0.016 });
    m.box(0.085, 0.01, 0.008, 0xffe0a0, { y: y0 + 0.088, z: -0.002 }, 'neonGold');

    // Croix occitane dorée posée sur la place
    const cz = 0.115;
    m.box(0.17, 0.004, 0.022, OR, { y: y0, z: cz }, 'metal');
    m.box(0.022, 0.004, 0.17, OR, { y: y0, z: cz }, 'metal');
    m.torus(0.082, 0.007, 6, 16, OR, { y: y0 + 0.004, z: cz, rx: Math.PI / 2 }, 'metal');
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      m.ball(0.008, OR, { x: Math.sin(a) * 0.095, y: y0 + 0.006, z: cz + Math.cos(a) * 0.095, detail: 0 }, 'metal');
    }
  }

  function lmAriane(m) {
    // Pelouse circulaire Cité de l'espace
    m.cyl(0.24, 0.245, 0.008, 20, 0x82b452, { y: 0 });
    const y0 = 0.008;
    // Aire béton de lancement
    m.box(0.19, 0.026, 0.11, 0x6a6e78, { y: y0, z: -0.03 });
    const yPad = y0 + 0.026;
    // Fusée Ariane 5 : étage principal blanc + bande bleue + coiffe
    m.cyl(0.032, 0.032, 0.46, 12, BLANC, { x: 0, y: yPad, z: -0.03 });
    m.cyl(0.0335, 0.0335, 0.026, 12, 0x2a5f9a, { x: 0, y: yPad + 0.28, z: -0.03 });
    m.cyl(0.0335, 0.0335, 0.018, 12, 0xc94a3d, { x: 0, y: yPad + 0.32, z: -0.03 });
    m.cone(0.033, 0.11, 12, BLANC, { x: 0, y: yPad + 0.46, z: -0.03 });
    // Tuyère
    m.cone(0.018, 0.024, 8, 0x3b3e48, { x: 0, y: yPad - 0.002, z: -0.03 }, 'metal');
    // 2 boosters latéraux reliés au corps principal
    for (const s of [-1, 1]) {
      m.cyl(0.017, 0.017, 0.31, 10, 0xe8e4dc, { x: s * 0.056, y: yPad, z: -0.03 });
      m.cone(0.017, 0.055, 10, 0xe8e4dc, { x: s * 0.056, y: yPad + 0.31, z: -0.03 });
      m.rod(s * 0.028, yPad + 0.12, -0.03, s * 0.056, yPad + 0.12, -0.03, 0.006, 0.006, 0x6a6e78, {}, 'metal');
      m.rod(s * 0.028, yPad + 0.27, -0.03, s * 0.056, yPad + 0.27, -0.03, 0.006, 0.006, 0x6a6e78, {}, 'metal');
    }
    // Hall d'exposition + dôme planétarium
    m.box(0.16, 0.068, 0.095, 0xeef2f6, { x: 0.115, y: y0, z: 0.12 });
    m.windows(0.16, 0.068, 0.095, 3, 1, { x: 0.115, y: y0, z: 0.12 }, 0x8db2cc, 'glass');
    m.cyl(0.058, 0.062, 0.026, 12, 0xd8dde2, { x: -0.11, y: y0, z: 0.115 });
    m.ball(0.058, 0xe4ecf2, { x: -0.11, y: y0 + 0.028, z: 0.115, sy: 0.85, detail: 1 }, 'metal');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  5. NICE — Promenade des Anglais & Hôtel Negresco (1 monument, 5 secteurs)
  // ═══════════════════════════════════════════════════════════════════════════
  function lmNegresco(m) {
    // Hôtel Negresco : façade Belle Époque + ailes + célèbre dôme rose
    const y0 = 0.008;
    m.box(0.46, 0.175, 0.17, BLANC, { x: 0, y: y0, z: -0.075 });
    m.box(0.47, 0.016, 0.18, 0xf6eee0, { x: 0, y: y0 + 0.172, z: -0.075 });
    m.windows(0.46, 0.175, 0.17, 7, 3, { x: 0, y: y0, z: -0.075 }, 0x8ba8c4);
    // Toits d'ailes ardoise / rose
    for (const s of [-1, 1]) {
      m.mansart(0.16, 0.16, y0 + 0.184, s * 0.155, -0.075, ARDOISE, 0, 0.042);
      m.box(0.14, 0.014, 0.155, 0xe4909a, { x: s * 0.155, y: y0 + 0.21, z: -0.075 });
    }
    // Rotonde centrale & coupole rose iconique
    m.cyl(0.068, 0.072, 0.068, 14, BLANC, { x: 0, y: y0 + 0.182, z: -0.055 });
    m.ball(0.07, 0xe4909a, { x: 0, y: y0 + 0.252, z: -0.055, sy: 0.88, detail: 1 });
    m.cyl(0.014, 0.018, 0.025, 8, OR, { x: 0, y: y0 + 0.308, z: -0.055 }, 'metal');
    m.cone(0.012, 0.042, 6, 0x5c9678, { x: 0, y: y0 + 0.33, z: -0.055 });
    // Marquise lumineuse d'entrée
    m.box(0.16, 0.014, 0.04, 0xe4909a, { x: 0, y: y0 + 0.055, z: 0.022 });

  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  6. NANTES — Château des ducs de Bretagne + Grand Éléphant
  // ═══════════════════════════════════════════════════════════════════════════
  function lmChateauDucs(m) {
    // Pelouse périphérique + douves turquoise
    m.box(0.46, 0.006, 0.44, 0x7fae5a, { y: 0 });
    m.box(0.4, 0.008, 0.38, 0x4b94ad, { y: 0.005 }, 'water');
    const y0 = 0.01;
    const P = 0xebe4d4, w = 0.27;
    // Remparts en pierre blanche
    for (const [x, z, ww, dd] of [
      [0, -w / 2, w, 0.028], [0, w / 2, w, 0.028],
      [-w / 2, 0, 0.028, w], [w / 2, 0, 0.028, w],
    ]) {
      m.box(ww, 0.088, dd, P, { x, y: y0, z });
      m.box(ww + 0.006, 0.01, dd + 0.006, 0xd8d0be, { x, y: y0 + 0.086, z });
    }
    // 4 grosses tours rondes aux angles + mâchicoulis
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      m.cyl(0.036, 0.044, 0.125, 10, P, { x: sx * w / 2, y: y0, z: sz * w / 2 });
      m.cyl(0.04, 0.038, 0.018, 10, 0xd4cbb8, { x: sx * w / 2, y: y0 + 0.12, z: sz * w / 2 });
      m.cone(0.038, 0.052, 10, ARDOISE, { x: sx * w / 2, y: y0 + 0.136, z: sz * w / 2 });
    }
    // Cour intérieure + Grand Logis au toit d'ardoise
    m.box(0.24, 0.012, 0.24, 0xddd4c2, { y: y0 });
    m.box(0.175, 0.105, 0.095, BLANC, { x: 0.015, y: y0 + 0.012, z: -0.055 });
    m.windows(0.175, 0.105, 0.095, 4, 2, { x: 0.015, y: y0 + 0.012, z: -0.055 }, 0x8ba2bc);
    m.gable(0.185, 0.068, 0.102, ARDOISE, { x: 0.015, y: y0 + 0.117, z: -0.055 });
    // Lucarnes blanches en façade
    for (const lx of [-0.035, 0.015, 0.065]) {
      m.cone(0.01, 0.038, 4, BLANC, { x: lx, y: y0 + 0.128, z: -0.012, ry: Math.PI / 4 });
    }
    // Pont d'entrée enjambant les douves
    m.box(0.068, 0.014, 0.11, 0xc8b89a, { x: 0, y: y0 + 0.008, z: 0.175 });
  }

  function lmElephant(m) {
    // Esplanade des Machines de l'Île + rails métalliques
    m.cyl(0.23, 0.238, 0.008, 12, 0xc8c2b6, { y: 0 });
    const y0 = 0.008;
    for (const rz of [-0.045, 0.045]) {
      m.box(0.36, 0.005, 0.008, 0x767c84, { x: 0, y: y0, z: rz }, 'metal');
    }
    const WOOD = 0x9c7f5c, BRONZE_M = 0x5c4c3e;
    // 4 pattes articulées posées fermement sur la dalle
    for (const [sx, sz] of [[-0.085, 0.052], [0.075, 0.052], [-0.085, -0.052], [0.075, -0.052]]) {
      m.cyl(0.025, 0.029, 0.135, 8, WOOD, { x: sx, y: y0, z: sz });
      m.cyl(0.032, 0.032, 0.014, 8, BRONZE_M, { x: sx, y: y0, z: sz }, 'metal');
      m.cyl(0.027, 0.027, 0.016, 8, BRONZE_M, { x: sx, y: y0 + 0.068, z: sz }, 'metal');
    }
    // Corps mécanique bois & sangles bronze
    m.ball(0.105, WOOD, { x: -0.01, y: y0 + 0.175, z: 0, sx: 1.25, sy: 0.88, detail: 1 });
    for (const bx of [-0.06, 0.0, 0.05]) {
      m.torus(0.088, 0.006, 5, 14, BRONZE_M, { x: bx, y: y0 + 0.175, z: 0, ry: Math.PI / 2 }, 'metal');
    }
    // Tête, oreilles éventail & défenses
    m.ball(0.062, WOOD, { x: 0.145, y: y0 + 0.215, z: 0, sx: 0.92, detail: 1 });
    for (const s of [-1, 1]) {
      m.box(0.012, 0.095, 0.072, BRONZE_M, { x: 0.125, y: y0 + 0.17, z: s * 0.066, ry: s * 0.35 }, 'metal');
      m.rod(0.18, y0 + 0.185, s * 0.028, 0.235, y0 + 0.17, s * 0.042, 0.009, 0.003, 0xf2ece0);
    }
    // Trompe courbée segmentée
    const tPts = [
      [0.19, y0 + 0.21, 0], [0.228, y0 + 0.165, 0],
      [0.24, y0 + 0.105, 0], [0.255, y0 + 0.055, 0],
    ];
    for (let i = 0; i < tPts.length - 1; i++) {
      m.rod(...tPts[i], ...tPts[i + 1], 0.014 - i * 0.002, 0.012 - i * 0.002, BRONZE_M, {}, 'metal');
    }
    // Nacelle passagers (howdah) + auvent terracotta
    const yH = y0 + 0.258;
    m.box(0.125, 0.016, 0.1, 0xddd4c2, { x: -0.015, y: yH });
    for (const [px, pz] of [[-0.068, -0.04], [0.038, -0.04], [-0.068, 0.04], [0.038, 0.04]]) {
      m.cyl(0.004, 0.004, 0.056, 4, BOIS, { x: px, y: yH + 0.014, z: pz });
    }
    m.box(0.138, 0.012, 0.112, 0xb84a38, { x: -0.015, y: yH + 0.068 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  7. MONTPELLIER — Opéra Comédie & Trois Grâces + Peyrou & Aqueduc
  // ═══════════════════════════════════════════════════════════════════════════
  function lmComedie(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xe8dcc4, { y: 0 });
    const y0 = 0.008;
    // Opéra Comédie classique
    m.box(0.32, 0.155, 0.18, 0xf0e4cc, { y: y0, z: -0.08 });
    m.windows(0.32, 0.155, 0.18, 5, 2, { y: y0, z: -0.08 }, 0x8ea6bc);
    // Péristyle 6 colonnes + fronton
    m.box(0.24, 0.025, 0.04, 0xebe0c8, { y: y0, z: 0.02 });
    m.colRow(-0.095, 0.095, 0.022, y0 + 0.024, 0.105, 6, 0xf8f2e6, 0.007);
    m.box(0.245, 0.028, 0.04, 0xf0e4cc, { y: y0 + 0.128, z: 0.02 });
    // Toit de zinc + 2 groupes sculptés dorés
    m.box(0.335, 0.032, 0.195, ZINC, { y: y0 + 0.156, z: -0.08 });
    m.gable(0.31, 0.04, 0.17, 0x76828e, { y: y0 + 0.186, z: -0.08 });
    for (const s of [-1, 1]) {
      m.box(0.026, 0.028, 0.026, OR, { x: s * 0.12, y: y0 + 0.184, z: 0.01 }, 'metal');
    }

    // Fontaine des Trois Grâces
    m.cyl(0.056, 0.062, 0.02, 12, 0xd8ccb4, { y: y0, z: 0.135 });
    m.cyl(0.046, 0.046, 0.008, 12, FOUNTAIN_WATER, { y: y0 + 0.016, z: 0.135 }, 'water');
    m.cyl(0.018, 0.024, 0.022, 8, 0xefe8d8, { y: y0 + 0.018, z: 0.135 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      m.cyl(0.006, 0.009, 0.048, 6, 0xf6f2ea, {
        x: Math.sin(a) * 0.012, y: y0 + 0.038, z: 0.135 + Math.cos(a) * 0.012,
      });
    }
    m.miniTree(-0.16, 0.13, 0.65, 0x6fa442, y0);
    m.miniTree(0.16, 0.13, 0.65, 0x6fa442, y0);
  }

  function lmPeyrou(m) {
    // Promenade surélevée en pierre chaude
    m.box(0.38, 0.026, 0.34, 0xcfc4a8, { y: 0, z: 0.02 });
    const y0 = 0.026;
    const P = 0xeee4cc;
    // Château d'eau hexagonal corinthien
    m.cyl(0.09, 0.098, 0.018, 6, P, { y: y0, z: 0.03 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      m.cyl(0.007, 0.008, 0.11, 7, 0xf7f0e0, {
        x: Math.sin(a) * 0.072, y: y0 + 0.018, z: 0.03 + Math.cos(a) * 0.072,
      });
    }
    m.cyl(0.094, 0.094, 0.024, 6, P, { y: y0 + 0.128, z: 0.03 });
    m.cyl(0.046, 0.082, 0.036, 6, 0xe4d8bc, { y: y0 + 0.152, z: 0.03 });
    m.cone(0.022, 0.032, 6, P, { y: y0 + 0.186, z: 0.03 });

    // Aqueduc Saint-Clément : rangée d'arches en pierre au fond
    const zAq = -0.17;
    for (let i = 0; i < 6; i++) {
      const px = -0.2 + i * 0.08;
      m.box(0.02, 0.165, 0.036, P, { x: px, y: 0, z: zAq });
      if (i < 5) {
        m.box(0.082, 0.028, 0.036, P, { x: px + 0.04, y: 0.145, z: zAq });
      }
    }
    // Arbres alignés sur la promenade
    for (const s of [-1, 1]) {
      m.miniTree(s * 0.14, 0.02, 0.58, 0x6ea040, y0);
      m.miniTree(s * 0.14, 0.12, 0.58, 0x7ab048, y0);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  8. STRASBOURG — Cathédrale de grès rose + Petite France
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCathedraleStras(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xd8cab8, { y: 0 });
    const y0 = 0.008;
    const G = 0xc67c6e, GD = 0xa86458;
    // Façade principale en grès rose
    m.box(0.22, 0.28, 0.13, G, { y: y0, z: 0.05 });
    // 3 portails gothiques
    for (const px of [-0.062, 0, 0.062]) {
      m.box(0.038, 0.088, 0.01, 0x5c424a, { x: px, y: y0, z: 0.116 });
    }
    // Grande rosace centrale
    m.cyl(0.042, 0.042, 0.01, 16, 0x6f4a68, { y: y0 + 0.19, z: 0.116, rx: Math.PI / 2, centerY: true });
    m.cyl(0.022, 0.022, 0.012, 12, 0xe8b468, { y: y0 + 0.19, z: 0.118, rx: Math.PI / 2, centerY: true });

    // Tour nord + flèche unique monumentale (la tour sud reste plate !)
    m.gothicSpire(-0.072, 0.05, 0.074, 0.17, 0.3, G, GD, y0 + 0.275);
    // Tour sud plate caractéristique
    m.box(0.074, 0.09, 0.074, G, { x: 0.072, y: y0 + 0.275, z: 0.05 });
    m.box(0.08, 0.012, 0.08, GD, { x: 0.072, y: y0 + 0.362, z: 0.05 });

    // Nef en grès rose + toit pentu
    m.box(0.15, 0.175, 0.27, G, { y: y0, z: -0.11 });
    m.gable(0.16, 0.085, 0.27, 0x5f8f7c, { y: y0 + 0.175, z: -0.11 }); // (le toit de cuivre, dans l'axe de la nef)
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -0.22 + i * 0.05; m.box(0.012, 0.15, 0.014, GD, { x: s * 0.094, y: y0, z }); m.rod(s * 0.092, y0 + 0.14, z, s * 0.074, y0 + 0.17, z, 0.004, 0.004, GD); m.box(0.004, 0.08, 0.02, 0x5a5a7c, { x: s * 0.076, y: y0 + 0.06, z: z + 0.025 }, 'winWarm'); }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  9. BORDEAUX — Place de la Bourse & Miroir d'eau + Grand Théâtre
  // ═══════════════════════════════════════════════════════════════════════════
  function lmPlaceBourse(m) {
    m.box(0.48, 0.008, 0.44, 0xdcd4c2, { y: 0 });
    const y0 = 0.008;
    // Miroir d'eau gris-bleu ardoise encadré de granit
    m.box(0.42, 0.01, 0.185, 0xd3cab6, { y: y0, z: 0.115 });
    m.box(0.395, 0.012, 0.162, 0x5c626a, { y: y0, z: 0.115 });
    m.box(0.382, 0.004, 0.15, 0x465b70, { y: y0 + 0.011, z: 0.115 }, 'water');

    // Pavillon central en U + toits à la Mansart
    m.box(0.28, 0.11, 0.088, PIERRE, { y: y0, z: -0.145 });
    m.windows(0.28, 0.11, 0.088, 6, 2, { y: y0, z: -0.145 }, 0x889fb4);
    m.mansart(0.286, 0.092, y0 + 0.11, 0, -0.145, ARDOISE, 0, 0.044);
    // Fronton central
    m.gable(0.085, 0.028, 0.028, PIERRE_WARM, { y: y0 + 0.11, z: -0.098 });

    // Ailes latérales en U
    for (const s of [-1, 1]) {
      m.box(0.078, 0.102, 0.185, PIERRE, { x: s * 0.17, y: y0, z: -0.065 });
      m.windows(0.078, 0.102, 0.185, 2, 2, { x: s * 0.17, y: y0, z: -0.065 }, 0x889fb4);
      m.mansart(0.188, 0.082, y0 + 0.102, s * 0.17, -0.065, ARDOISE, Math.PI / 2, 0.04);
    }

    // Fontaine des Trois Grâces au cœur de la place
    m.cyl(0.032, 0.038, 0.016, 10, 0xcfc4ae, { y: y0, z: -0.028 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      m.cyl(0.004, 0.006, 0.036, 5, BRONZE, {
        x: Math.sin(a) * 0.009, y: y0 + 0.016, z: -0.028 + Math.cos(a) * 0.009,
      }, 'metal');
    }
  }

  function lmGrandTheatre(m) {
    m.box(0.46, 0.01, 0.36, 0xd8d0be, { y: 0 });
    const y0 = 0.01;
    const P = 0xe6dac0, C = 0xf2e8d2;
    // Marches d'accès
    for (let i = 0; i < 3; i++) {
      m.box(0.38, 0.008, 0.25 - i * 0.02, C, { y: y0 + i * 0.008, z: 0.02 - i * 0.01 });
    }
    const yB = y0 + 0.024;
    // Corps principal
    m.box(0.38, 0.125, 0.21, P, { y: yB, z: -0.025 });
    m.windows(0.38, 0.125, 0.21, 7, 2, { y: yB, z: -0.025 }, 0xd8be7c);

    // Entablement + corniche
    m.box(0.392, 0.024, 0.25, C, { y: yB + 0.124, z: -0.005 });
    m.box(0.4, 0.008, 0.258, 0xf7efe0, { y: yB + 0.148, z: -0.005 });

    // Péristyle iconique de 12 colonnes + 12 statues sur la balustrade
    for (let k = 0; k < 12; k++) {
      const cx = -0.172 + (0.344 * k) / 11;
      m.cyl(0.0072, 0.0078, 0.116, 7, C, { x: cx, y: yB, z: 0.105 });
      // Statue sur la balustrade
      m.box(0.01, 0.01, 0.01, C, { x: cx, y: yB + 0.156, z: 0.105 });
      m.cyl(0.004, 0.0045, 0.026, 5, 0xf8f2e6, { x: cx, y: yB + 0.166, z: 0.105 });
    }
    // Balustrade
    m.box(0.388, 0.016, 0.008, C, { y: yB + 0.156, z: 0.108 });
    // Salle surélevée + toit en zinc ardoise + lanternon
    m.box(0.24, 0.048, 0.155, P, { y: yB + 0.156, z: -0.032 });
    m.hipRoof(0.255, 0.168, 0.056, yB + 0.204, 0, -0.032, 0x5c6874);
    m.box(0.048, 0.016, 0.028, 0x5c6874, { y: yB + 0.26, z: -0.032 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  10. LILLE — Beffroi & Hôtel de Ville + Vieille Bourse
  // ═══════════════════════════════════════════════════════════════════════════
  function lmBeffroiLille(m) {
    m.cyl(0.23, 0.24, 0.008, 12, 0xcfc6b6, { y: 0 });
    const y0 = 0.008;
    const B = 0xb8664a, S = 0xe8dfd0;
    // Hôtel de Ville en brique flamande
    m.box(0.36, 0.115, 0.14, B, { y: y0, z: -0.075 });
    m.windows(0.36, 0.115, 0.14, 7, 2, { y: y0, z: -0.075 }, 0xa8c0d4);
    m.gable(0.37, 0.042, 0.148, ARDOISE, { y: y0 + 0.115, z: -0.075 });

    // Beffroi élancé en brique + bandeaux de pierre blanche
    const bw = 0.098, bh = 0.54, bz = 0.042;
    m.box(bw, bh, bw, B, { y: y0, z: bz });
    for (let i = 1; i <= 5; i++) {
      m.box(bw + 0.008, 0.01, bw + 0.008, S, { y: y0 + i * 0.092, z: bz });
    }
    // Bande vitrée verticale & horloge ronde
    m.box(0.02, 0.22, 0.006, 0x9cb8cc, { y: y0 + 0.16, z: bz + bw * 0.5 + 0.002 });
    m.cyl(0.024, 0.024, 0.006, 12, BLANC, { y: y0 + 0.48, z: bz + bw * 0.5 + 0.003, rx: Math.PI / 2, centerY: true });
    // Couronnement blanc + coupole octogonale & flèche zinc
    const yT = y0 + bh;
    m.box(0.114, 0.075, 0.114, S, { y: yT, z: bz });
    m.cyl(0.026, 0.048, 0.068, 8, S, { y: yT + 0.075, z: bz });
    m.cone(0.028, 0.088, 8, ZINC, { y: yT + 0.142, z: bz });
  }

  function lmVieilleBourse(m) {
    m.box(0.44, 0.008, 0.44, 0xc8c0b0, { y: 0 });
    const y0 = 0.008;
    const B = 0xc4744e, S = 0xeee2c4;
    // 4 ailes en carré autour de la cour intérieure des bouquinistes
    const sides = [
      [0, -0.155, 0], [0, 0.155, Math.PI],
      [-0.155, 0, Math.PI / 2], [0.155, 0, -Math.PI / 2],
    ];
    for (const [sx, sz, sry] of sides) {
      const csS = Math.cos(sry), snS = Math.sin(sry);
      for (let i = 0; i < 4; i++) {
        const lx = -0.1125 + i * 0.075;
        const px = sx + lx * csS;
        const pz = sz - lx * snS;
        const col = i % 2 === 0 ? B : S;
        m.box(0.071, 0.118, 0.07, col, { x: px, y: y0, z: pz, ry: sry });
        // Pignons à gradins flamands
        for (let k = 0; k < 3; k++) {
          m.box(0.071 - k * 0.02, 0.018, 0.068, col, { x: px, y: y0 + 0.118 + k * 0.018, z: pz, ry: sry });
        }
        m.windows(0.071, 0.118, 0.07, 1, 2, { x: px, y: y0, z: pz, ry: sry }, 0x8ea4ba);
      }
    }
    // Pavés de la cour intérieure & étals colorés de bouquinistes
    m.box(0.22, 0.004, 0.22, 0xb6aea0, { y: y0 });
    const cols = [0xd84a3a, 0x3a6fd8, 0xf2c94c, 0x4e8c45, 0xc95a3c, 0x3b6cb5];
    for (let i = 0; i < 6; i++) {
      m.box(0.036, 0.018, 0.026, cols[i], {
        x: -0.055 + (i % 3) * 0.055,
        y: y0 + 0.004,
        z: i < 3 ? -0.036 : 0.036,
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  11. BAYONNE — Cathédrale Sainte-Marie + Quais de la Nive
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCathedraleBayonne(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xcfc6b6, { y: 0 });
    const y0 = 0.008;
    const G = 0xc8c0ae, GD = 0xaba290;
    // Façade principale
    m.box(0.21, 0.16, 0.12, G, { y: y0, z: 0.045 });
    m.cyl(0.034, 0.034, 0.01, 14, 0x6a5a7a, { y: y0 + 0.112, z: 0.106, rx: Math.PI / 2, centerY: true });
    m.box(0.046, 0.068, 0.008, 0x4c4854, { y: y0, z: 0.105 });
    // Deux flèches gothiques jumelles élancées
    for (const s of [-1, 1]) {
      m.gothicSpire(s * 0.082, 0.045, 0.064, 0.24, 0.26, G, GD, y0);
    }
    // Nef & toit d'ardoise
    m.box(0.145, 0.15, 0.26, G, { y: y0, z: -0.105 });
    m.gable(0.158, 0.072, 0.26, 0x626872, { y: y0 + 0.15, z: -0.105 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  12. CLERMONT-FERRAND — Cathédrale noire de Volvic + Jaude & Puy de Dôme
  // ═══════════════════════════════════════════════════════════════════════════
  function lmCathedraleNoire(m) {
    m.cyl(0.24, 0.245, 0.008, 12, 0xb8b2a8, { y: 0 });
    const y0 = 0.008;
    const V = 0x45444b, VD = 0x35343b;
    // Façade en pierre de Volvic sombre
    m.box(0.21, 0.175, 0.12, V, { y: y0, z: 0.05 });
    m.cyl(0.034, 0.034, 0.01, 14, 0x8a6a9a, { y: y0 + 0.118, z: 0.112, rx: Math.PI / 2, centerY: true });
    m.box(0.044, 0.068, 0.008, 0x26252b, { y: y0, z: 0.111 });
    // Deux flèches noires gothiques
    for (const s of [-1, 1]) {
      m.gothicSpire(s * 0.08, 0.05, 0.062, 0.26, 0.28, V, VD, y0);
    }
    // Nef noire + arcs-boutants obliques
    m.box(0.15, 0.175, 0.26, V, { y: y0, z: -0.1 });
    m.gable(0.162, 0.072, 0.26, 0x56565e, { y: y0 + 0.175, z: -0.1 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const bz = -0.18 + i * 0.08;
        m.box(0.022, 0.12, 0.02, V, { x: s * 0.115, y: y0, z: bz });
        m.rod(s * 0.11, y0 + 0.105, bz, s * 0.072, y0 + 0.155, bz, 0.009, 0.009, VD);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  13. BREST (NOUVEAU) — Pont de Recouvrance + Château de Brest & Tour Tanguy
  // ═══════════════════════════════════════════════════════════════════════════
  function lmPontRecouvrance(m) {
    // Rives en granit breton & chenal profond de la Penfeld
    m.box(0.46, 0.018, 0.42, 0x9ea0a8, { y: 0 });
    m.box(0.18, 0.012, 0.42, 0x2e6f96, { x: 0, y: 0.011, z: 0 }, 'water');
    // Quais en granit bordant le chenal
    for (const s of [-1, 1]) {
      m.box(0.14, 0.036, 0.42, 0xaab0b8, { x: s * 0.16, y: 0 });
      m.box(0.145, 0.008, 0.42, 0xc8ccd4, { x: s * 0.16, y: 0.036 });
    }
    const yQ = 0.042;
    const STEEL = 0x4f789a, STEEL_L = 0xeaf0f6, DARK = 0x48505a;

    // 2 hauts pylônes métalliques bleu-acier / blanc du pont levant
    for (const s of [-1, 1]) {
      const px = s * 0.125;
      // Piles en béton fondées sur les quais
      m.box(0.068, 0.02, 0.14, 0xc0c4cc, { x: px, y: yQ });
      const yP = yQ + 0.018;
      const hP = 0.48;
      // 4 montants convergents en treillis
      for (const sz of [-1, 1]) {
        m.rod(px - s * 0.02, yP, sz * 0.058, px - s * 0.006, yP + hP, sz * 0.048, 0.01, 0.008, STEEL, {}, 'metal');
        m.rod(px + s * 0.022, yP, sz * 0.058, px + s * 0.008, yP + hP, sz * 0.048, 0.01, 0.008, STEEL, {}, 'metal');
        // Traverses horizontales & croisillons latéraux
        for (const t of [0.22, 0.48, 0.74, 1.0]) {
          const yy = yP + hP * t;
          m.rod(px - s * 0.015, yy, sz * 0.054, px + s * 0.015, yy, sz * 0.054, 0.005, 0.005, STEEL_L, {}, 'metal');
        }
      }
      // Portiques transversaux avant/arrière en haut
      m.box(0.026, 0.032, 0.118, STEEL_L, { x: px, y: yP + hP - 0.018 }, 'metal');
      m.box(0.034, 0.02, 0.126, STEEL, { x: px, y: yP + hP + 0.01 }, 'metal');
      // Croisillons X entre les 2 jambes du pylône
      m.rod(px, yP + 0.16, -0.052, px, yP + 0.34, 0.052, 0.0045, 0.0045, STEEL_L, {}, 'metal');
      m.rod(px, yP + 0.16, 0.052, px, yP + 0.34, -0.052, 0.0045, 0.0045, STEEL_L, {}, 'metal');
      m.rod(px, yP + 0.35, -0.05, px, yP + 0.46, 0.05, 0.0045, 0.0045, STEEL_L, {}, 'metal');
      m.rod(px, yP + 0.35, 0.05, px, yP + 0.46, -0.05, 0.0045, 0.0045, STEEL_L, {}, 'metal');
    }

    // Tablier levant en acier suspendu entre les 2 pylônes + câbles de levage
    const yDeck = yQ + 0.255;
    m.box(0.24, 0.018, 0.095, DARK, { x: 0, y: yDeck }, 'metal');
    for (const sz of [-1, 1]) {
      m.box(0.245, 0.022, 0.012, STEEL, { x: 0, y: yDeck + 0.006, z: sz * 0.048 }, 'metal');
      // Câbles verticaux du tablier aux poulies sommitales
      for (const s of [-1, 1]) {
        m.rod(s * 0.112, yDeck + 0.024, sz * 0.046, s * 0.118, yQ + 0.495, sz * 0.046, 0.0032, 0.0032, 0xd8dce2, {}, 'metal');
      }
    }
    // Petit voilier passant sous le pont levant
    m.box(0.022, 0.012, 0.068, BLANC, { x: 0, y: 0.022, z: 0.095 });
    m.cyl(0.002, 0.0025, 0.09, 4, 0xe8e4dc, { x: 0, y: 0.032, z: 0.095 }, 'metal');
    m.cone(0.015, 0.058, 3, BLANC, { x: 0.006, y: 0.052, z: 0.102 }, 'doubleSide');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  LES 13 VILLES
  // ═══════════════════════════════════════════════════════════════════════════
  const { centre } = createPlan(kit, makeLocal);
  const E = 0, SE = 1, SO = 2, O = 3, NO = 4, NE = 5; // les côtés par où passent les fleuves (src/archipel/fleuves.js, PASSAGES : les mêmes)
  const Q = Math.PI / 2, pres = (x, z, a, c, r) => Math.hypot(x - a, z - c) < r;

  function paris(v) { // la Seine et l'île de la Cité, les Champs-Élysées, La Défense à l'ouest, Montmartre au nord
    v.eau([SE, [0.46, 0.42], [0.43, 0.25], [0.36, 0.205], [0.27, 0.155], [0.18, 0.105], [0.09, 0.055], [-0.18, 0.02], [-0.42, 0.11], [-0.5, 0.3], [-0.46, 0.5], SO], [0.1, 0.1, 0.13, 0.25, 0.285, 0.25, 0.12, 0.095, 0.095, 0.1, 0.1, 0.1]); // (elle s'élargit autour de l'île)
    v.sol([[0, 0.155], [0.062, 0.09], [0.066, -0.09], [0, -0.15], [-0.066, -0.09], [-0.062, 0.09]].map(([x, z]) => [0.27 + x * 0.515 + z * 0.857, 0.155 - x * 0.857 + z * 0.515]), 0xd8ceb6, { h: 0.036, garde: false });
    v.rue([[-0.36, -0.17], [0.04, -0.16]], 0.05, { arbres: true });
    v.rue([[0.42, -0.85], [0.4, -0.3], [0.44, 0.02]]); v.rue([[0.4, -0.08], [0.85, -0.12]]); v.rue([[0.04, 0.2], [0.2, 0.47], [0.2, 0.85]]);
    v.pont(0.02, 0.046, 0.13, 0.14); v.pont(-0.31, 0.069, 0.36, 0.14); v.pont(0.45, 0.35, Q - 0.17, 0.14); v.pont(0.374, 0.214, 1.03 + Q, 0.27, 0.026, { arches: 5, h: 0.04 });
    v.lieu('Tour Eiffel', lmTourEiffel, -0.21, 0.36, 0, 0.8, 0.25);
    v.lieu('Arc de Triomphe', lmArcEtoile, -0.5, -0.155, -Q, 0.58, 0.26);
    v.lieu('Notre-Dame', () => L.notreDame(v.T(0.25, 0.143, 1.03 + Math.PI, 0.56, Y + 0.034)), 0.25, 0.143, 1.03 + Math.PI, 0.56, 0.2, 0.36);
    v.lieu('Louvre', L.louvre, 0.12, -0.16, -Q, 0.62, 0.34, 0.21);
    v.lieu('Sacré-Cœur', L.sacreCoeur, 0.2, -0.45, 0, 0.88, 0.19);
    v.lieu('Montparnasse', L.montparnasse, 0.055, 0.6, 0.1, 1, 0.2, 0.12);
    v.lieu('Grande Arche', L.grandeArche, -0.34, -0.46, 0.55, 0.95, 0.17, 0.15);
    v.lieu('Tour First', (T) => L.tour(T, { w: 0.075, d: 0.075, h: 0.56, col: 0x5f8fb8, mat: 0.07 }), -0.19, -0.58, 0, 1, 0.11, 0.11);
    v.lieu('Tour Majunga', (T) => L.tour(T, { w: 0.07, d: 0.08, h: 0.46, col: 0x86aecb }), -0.49, -0.375, 0.5, 1, 0.09, 0.1);
    v.lieu('Tour Total', (T) => L.tour(T, { w: 0.08, d: 0.06, h: 0.5, col: 0x44668c }), -0.165, -0.43, 0.2, 1, 0.11, 0.09);
    v.remplir((x, z) => (pres(x, z, -0.33, -0.5, 0.2) ? 'moderne' : pres(x, z, 0.32, -0.04, 0.27) || pres(x, z, 0.4, 0.38, 0.2) ? 'parisAncien' : 'haussmann'), { moderne: S.moderne, haussmann: S.haussmann, parisAncien: S.parisAncien });
  }

  function marseille(v) { // le Vieux-Port ouvert sur la mer, le Panier au nord, la Bonne Mère au sud, Euroméditerranée
    v.mer([[-1, -0.58], [-0.62, -0.36], [-0.59, 0.36], [-1, 0.597]], undefined, [[[-1, -0.58], [-0.62, -0.36], [-0.6, -0.02]], [[-0.59, 0.14], [-0.59, 0.36], [-1, 0.597]]]);
    v.mer([[-0.6, -0.015], [-0.14, -0.015], [-0.14, 0.135], [-0.6, 0.135]], undefined, [[[-0.6, -0.021], [-0.14, -0.021]], [[-0.59, 0.141], [-0.14, 0.141]], [[-0.134, -0.027], [-0.134, 0.147]]], { facades: true });
    v.sol(rect(-0.075, 0.06, 0.1, 0.19), 0xe2dccc); L.ombriere(v.T(-0.075, 0.05, Q));
    v.rue([[-0.02, 0.06], [0.9, 0.04]], 0.056, { arbres: true }); v.rue([[0.24, 0.04], [0.2, -0.4], [0.24, -0.9]]);
    L.bateaux(v.flot(-0.36, 0.06), [[-0.16, -0.05, 0], [-0.12, -0.05, 0], [-0.08, -0.05, 0], [-0.04, -0.05, 0], [0, -0.05, 0], [0.05, -0.05, 0], [0.1, -0.05, 0], [0.15, -0.05, 0], [-0.13, 0.05, 0], [-0.09, 0.05, 0], [-0.04, 0.05, 0], [0.01, 0.05, 0], [0.06, 0.05, 0], [0.11, 0.05, 0], [0.16, 0.05, 0]], v.rng);
    L.navette(v.flot(-0.38, 0.062, Q)); L.navette(v.flot(-0.655, 0.12, 0.2), 0x2c5f9a);
    v.lieu('Fort Saint-Jean', L.fort, -0.5, -0.075, 0, 1, 0.1, 0.085); v.lieu('Fort Saint-Nicolas', L.fort, -0.49, 0.2, Math.PI, 1, 0.1, 0.085);
    v.lieu('Mucem', L.mucem, -0.51, -0.19, 0, 0.95, 0.125, 0.125);
    v.lieu('Notre-Dame-de-la-Garde', (T) => { lmNotreDameGarde(T); for (let k = 0; k < 11; k++) { const a = k * 0.571; T.miniTree(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.55, k % 2 ? 0x5f8f3c : 0x7aa648, 0.078); } }, -0.09, 0.46, -0.5, 0.95, 0.265);
    v.lieu('Stade Vélodrome', L.velodrome, 0.37, 0.36, 0.5, 1.1, 0.138);
    v.lieu('Tour CMA CGM', L.cmaCgm, -0.3, -0.5, 0.5, 1, 0.1); v.lieu('La Marseillaise', L.marseillaise, -0.12, -0.57, 0.1, 1, 0.1, 0.1);
    v.lieu('Tour Mirabeau', (T) => L.tour(T, { w: 0.07, d: 0.07, h: 0.33, col: 0x7ba3c2 }), 0.03, -0.55, 0, 1, 0.1, 0.1);
    v.lieu('Tour D2', (T) => L.tour(T, { w: 0.065, d: 0.065, h: 0.28, col: 0x9ab6c8 }), -0.44, -0.37, 0.4, 1, 0.1, 0.1);
    v.remplir((x, z) => (z < -0.42 && x < 0.16 ? 'moderne' : (x < -0.05 && z < 0.02) || (x < 0.18 && z > 0.13) ? 'provence' : 'bourgeois'), { provence: S.provence, moderne: S.moderne, bourgeois: S.bourgeois }, { plante: 'palmier' });
  }

  function lyon(v) { // Fourvière et le Vieux Lyon, la Saône, la Presqu'île, le Rhône, la Part-Dieu
    v.eau([NO, [-0.24, -0.3], [-0.3, 0.1], [-0.235, 0.42], [-0.12, 0.6]], 0.07); v.eau([NE, [0.16, -0.3], [0.15, 0.2], [0.08, 0.47], [-0.1, 0.61], [-0.27, 0.6], SO], [0.095, 0.095, 0.095, 0.095, 0.11, 0.12, 0.12]);
    v.rue([[-0.05, -0.85], [-0.05, 0]], 0.04); v.rue([[0.22, 0.045], [0.9, 0.045]], 0.05, { arbres: true }); v.rue([[0.46, 0.05], [0.42, 0.8]]);
    v.pont(0.15, 0.045, Q, 0.15); v.pont(0.165, -0.32, Q, 0.15); v.pont(-0.275, -0.03, Q, 0.12); v.pont(-0.262, 0.28, 1.77, 0.12);
    v.lieu('Fourvière', lmFourviere, -0.52, -0.06, Q, 0.72, 0.27);
    v.lieu('Bellecour', L.bellecour, -0.065, 0.1, 0, 1, 0.21, 0.18);
    v.lieu('Musée des Confluences', L.confluences, -0.025, 0.36, Q, 0.85, 0.21, 0.13);
    v.lieu('Tour Part-Dieu', L.crayon, 0.42, -0.1, 0, 1, 0.09); v.lieu('Tour Incity', L.incity, 0.32, -0.27, 0, 0.98, 0.13, 0.12);
    v.lieu('Tour Oxygène', L.oxygene, 0.56, -0.2, 0, 1, 0.12, 0.1); v.lieu('To-Lyon', (T) => L.tour(T, { w: 0.075, d: 0.075, h: 0.42, col: 0x3f5f80, mat: 0.05 }), 0.37, 0.15, 0, 1, 0.11, 0.11);
    v.remplir((x, z) => (x > 0.2 && z < 0.24 && z > -0.42 ? 'moderne' : x > 0.18 ? 'bourgeois' : 'lyonnais'), { moderne: S.moderne, lyonnais: S.lyonnais, bourgeois: S.bourgeois });
  }

  function toulouse(v) { // la ville rose au bord de la Garonne, le Pont-Neuf, le Capitole, Saint-Sernin, l'aéronautique
    v.eau([SO, [-0.42, 0.42], [-0.34, 0.05], [-0.44, -0.3], NO], 0.11);
    v.rue([[-0.25, 0.12], [0.1, 0.23], [0.9, 0.08]], 0.046, { arbres: true }); v.rue([[0.24, 0.18], [0.24, -0.9]]); v.rue([[0.08, 0.22], [0.1, 0.9]]);
    v.pont(-0.355, 0.11, 1.8, 0.17, 0.05, { col: 0xd8987c, arches: 6, h: 0.04 });
    v.lieu('Capitole', lmCapitole, 0, -0.04, 0, 0.84, 0.25); v.lieu('Saint-Sernin', L.saintSernin, -0.02, -0.42, 0.3, 1.15, 0.2, 0.28);
    v.lieu('Dôme de la Grave', L.domeGrave, -0.56, 0.05, Q, 1.1, 0.16, 0.1); v.lieu('Ariane', lmAriane, 0.4, 0.355, -0.3, 0.76, 0.25); v.lieu('Airbus', L.airbus, 0.5, -0.05, 0.7, 1, 0.14);
    v.lieu('Tour du Belvédère', (T) => L.tour(T, { w: 0.07, d: 0.07, h: 0.3, col: 0x7ba3c2, vert: true }), 0.35, -0.4, 0.5, 1, 0.1, 0.1);
    v.lieu('Compans', (T) => L.tour(T, { w: 0.07, d: 0.08, h: 0.23, col: 0x9ab8c8, vert: true }), 0.49, -0.31, 0.5, 1, 0.09, 0.1);
    v.remplir((x, z) => (x > 0.28 && z < -0.2 ? 'moderne' : 'brique'), { moderne: S.moderne, brique: S.brique }, { arbres: 50 });
  }

  function nice(v) { // la baie des Anges, la Promenade et le Negresco, Masséna, le Vieux-Nice et la colline du Château
    v.mer([[-1, 0.435], [1, 0.4], [1, 1], [-1, 1]], 0x2f9fc8); v.sol([[-1, 0.43], [1, 0.395], [1, 0.47], [-1, 0.505]], 0xecdcb4, { h: (x, z) => 0.0435 - (z + 0.0175 * x - 0.4175) * 1.75 }); v.sol([[-1, 0.39], [1, 0.355], [1, 0.4], [-1, 0.435]], 0xecdcb4, { h: 0.0175 });
    v.reserver(rect(0, 0.335, 1.6, 0.085, 0.0175)); L.promenade(v.T(0, 0.345, 0.0175, 0.62), 1.86); L.parasols(v.T(0, 0.392, 0.0175, 1, 0.0435), 1.02);
    v.rue([[0.06, 0], [0.04, -0.9]], 0.046, { arbres: true });
    L.bateaux(v.flot(0, 0.55), [[-0.3, 0, 0.4], [-0.12, 0.08, 0.2], [0.1, -0.02, -0.3], [0.28, 0.02, 0.5], [0, 0.18, 0]], v.rng);
    v.lieu('Negresco', () => lmNegresco(v.T(-0.34, 0.235, 0, 0.86)), -0.34, 0.17, 0, 0.86, 0.48, 0.22);
    v.lieu('Masséna', L.massena, 0.07, 0.15, 0, 0.92, 0.25, 0.275); v.lieu('Colline du Château', L.colline, 0.55, 0.15, 0, 1.1, 0.135);
    v.lieu('Cathédrale russe', L.cathRusse, -0.42, -0.25, 0, 1.5, 0.125, 0.125);
    v.lieu('Hôtel', (T) => L.hotelPlage(T, { h: 0.24 }), -0.14, -0.5, 0, 1, 0.13, 0.07); v.lieu('Arénas', (T) => L.tour(T, { w: 0.07, d: 0.07, h: 0.28, col: 0x86b4cc, vert: true }), 0.22, -0.5, -0.5, 1, 0.1, 0.1);
    v.remplir((x, z) => (z < -0.44 ? 'moderne' : x > 0.16 && z > -0.16 ? 'provence' : 'bourgeois'), { moderne: S.moderne, provence: S.provence, bourgeois: S.bourgeois }, { plante: 'palmier', arbres: 55 });
  }

  function nantes(v) { // le château des ducs, la cathédrale, la tour Bretagne ; sur l'île, l'Éléphant et la grue Titan
    v.eau([E, [0.64, 0.17], [0.47, 0.325], [0.2, 0.29], [-0.04, 0.283], [-0.3, 0.3], [-0.55, 0.2], O], 0.09);
    v.rue([[-0.1, -0.9], [-0.1, -0.08]], 0.044, { arbres: true }); v.rue([[-0.6, -0.06], [-0.2, 0.02]]); v.rue([[0, 0.02], [0.11, 0.03]]);
    v.pont(-0.04, 0.284, 0, 0.13); v.pont(-0.42, 0.252, -0.38, 0.13);
    v.lieu('Place Royale', (T) => L.place(T, { r: 0.09, arbres: 0 }), -0.1, 0.02, 0, 1, 0.09);
    v.lieu('Château des ducs', lmChateauDucs, 0.3, 0.05, 0, 0.76, 0.46, 0.44); v.lieu('Cathédrale', L.cathNantes, 0.26, -0.3, -0.25, 1.2, 0.125, 0.28);
    v.lieu('Tour Bretagne', L.tourBretagne, -0.3, -0.24, 0.2, 1.05, 0.17, 0.14); v.lieu('Grand Éléphant', lmElephant, -0.17, 0.5, 0.35, 0.64, 0.24);
    v.lieu('Grue Titan', L.grueTitan, 0.12, 0.52, 0.5, 1.15, 0.1); v.lieu('Anneaux de Buren', (T) => L.anneaux(T, 5), 0.32, 0.405, -0.12, 0.9, 0.26, 0.05);
    L.navette(v.flot(-0.3, 0.308, Q + 0.08), 0xd8433a);
    v.lieu('Tour LU', (T) => L.tour(T, { w: 0.065, d: 0.065, h: 0.2, col: 0x8fb4c8, vert: true }), -0.5, -0.24, 0.5, 1, 0.095, 0.095);
    v.remplir((x, z) => (z > 0.34 ? 'moderne' : x > -0.04 && z > -0.32 ? 'parisAncien' : 'tuffeau'), { moderne: S.moderne, parisAncien: S.parisAncien, tuffeau: S.tuffeau });
  }

  function montpellier(v) { // le Peyrou et l'aqueduc, l'Écusson, la Comédie, Antigone et l'Arbre blanc
    v.rue([[-0.2, -0.02], [-0.08, 0.02]], 0.04, { facades: false }); v.rue([[0.32, 0.06], [0.36, 0.05]], 0.044, { facades: false }); v.rue([[-0.12, 0.2], [-0.18, 0.85]]); v.rue([[0.3, 0.26], [0.42, 0.7]]); v.rue([[0.28, -0.16], [0.3, -0.42], [0.42, -0.85]], 0.044, { arbres: true });
    v.lieu('Comédie', lmComedie, 0.12, 0.08, 0, 0.82, 0.25); v.lieu('Peyrou', lmPeyrou, -0.49, -0.02, Q, 0.8, 0.44, 0.4); v.lieu('Arc du Peyrou', L.arcPeyrou, -0.25, -0.03, Q, 1.3, 0.11, 0.05);
    v.lieu('Cathédrale Saint-Pierre', L.cathMontpellier, -0.17, -0.36, 0.2, 1.2, 0.135, 0.25); v.lieu('Antigone', L.antigone, 0.51, 0.03, -Q, 0.98, 0.155);
    v.lieu("L'Arbre blanc", L.arbreBlanc, 0.44, -0.27, 0.4, 0.95, 0.1); v.lieu('Esplanade', (T) => L.parc(T, 0.13, 0.2, 12, v.rng), 0.14, -0.25, 0, 1, 0.13, 0.2);
    v.lieu('Tour Higher Roch', (T) => L.tour(T, { w: 0.065, d: 0.065, h: 0.22, col: 0x9cc0d4, vert: true }), 0.2, -0.5, 0, 1, 0.095, 0.095);
    v.remplir((x, z) => (x > 0.3 && z < 0.24 ? 'moderne' : pres(x, z, -0.12, -0.08, 0.36) ? 'ecusson' : 'bourgeois'), { moderne: S.moderne, ecusson: S.ecusson, bourgeois: S.bourgeois }, { arbres: 50 });
  }

  function strasbourg(v) { // la Grande Île entre les deux bras de l'Ill, la cathédrale, la Petite France, le Parlement
    v.eau([O, [-0.46, 0.08], [-0.24, -0.27], [0.24, -0.3], [0.52, 0.0], E], 0.062); v.eau([[-0.46, 0.08], [-0.24, 0.33], [0.24, 0.34], [0.52, 0.0]], 0.052);
   
    v.pont(-0.02, -0.285, 0, 0.09); v.pont(0.38, -0.15, -0.82, 0.09); v.pont(-0.03, 0.335, 0, 0.085); v.pont(0.38, 0.17, 0.88, 0.085); v.pont(-0.35, -0.095, 1.0, 0.09);
    v.rue([[-0.02, 0.38], [0, 0.9]]); v.rue([[-0.02, -0.34], [-0.04, -0.9]], 0.044, { arbres: true });
    v.lieu('Cathédrale', () => lmCathedraleStras(v.T(0.08, 0.02, -Q, 0.94)), 0.138, 0.02, -Q, 0.94, 0.27, 0.4); v.lieu('Place Kléber', (T) => L.place(T, { r: 0.07, eau: false, st: 0x4c5a50 }), -0.2, -0.02, 0, 1, 0.07);
    for (const [x, z, a] of [[-0.55, -0.04, 0.1], [-0.55, 0.18, -0.1], [-0.45, 0.25, 0.8]]) v.lieu('Ponts couverts', L.tourCouverte, x, z, a, 1.05, 0.062, 0.062);
    v.lieu('Parlement européen', () => L.parlement(v.T(0.2, -0.485, 0, 0.84)), 0.27, -0.47, 0, 0.84, 0.36, 0.22); v.lieu('Black Swans', L.blackSwans, 0.29, 0.46, 0.5, 1, 0.21, 0.085);
    const ile = (x, z) => (x / 0.5) ** 2 + (z / 0.36) ** 2 < 1;
    v.remplir((x, z) => (pres(x, z, 0.3, 0.46, 0.17) ? 'moderne' : ile(x, z) || (x < 0.1 && z > -0.2) ? 'colombage' : 'haussmann'), { colombage: S.colombage, moderne: S.moderne, haussmann: S.haussmann });
  }

  function bordeaux(v) { // le port de la Lune : la Garonne en croissant contre la ville, la Bourse et son miroir d'eau au creux, le pont de pierre, La Bastide en face
    v.eau([SE, [0.29, 0.42], [0.178, 0.03], [0.215, -0.33], NE], [0.12, 0.145, 0.22, 0.15, 0.12], { col: 0x6fa3a0 }); // (plus large au milieu : la lune)
    v.sol([[0.31, 0.03], [0.33, -0.26], [0.46, -0.52], [0.62, -0.62], [0.9, -0.6], [0.9, 0.6], [0.62, 0.62], [0.5, 0.54], [0.4, 0.38], [0.34, 0.2]], 0x86b058, { garde: false });
    v.rue([[0.115, 0.295], [-0.2, 0.27], [-0.9, 0.2]], 0.046, { arbres: true }); v.rue([[0.37, 0.19], [0.56, 0.06], [0.9, 0]], 0.04, { arbres: true }); v.rue([[-0.3, -0.14], [-0.34, -0.9]]); v.rue([[0.0, 0.29], [0.0, 0.9]], 0.036);
    v.pont(0.24, 0.24, 1.963, 0.26, 0.05, { arches: 9, h: 0.04, col: 0xd8a888 });
    v.lieu('Place de la Bourse', lmPlaceBourse, -0.105, -0.045, Q, 0.68, 0.48, 0.44); v.lieu('Grand Théâtre', lmGrandTheatre, -0.12, -0.355, 0, 0.72, 0.46, 0.36);
    v.lieu('Saint-André', () => L.saintAndre(v.T(-0.495, 0.06, 0, 1.12)), -0.46, 0.05, 0, 1.12, 0.25, 0.26); v.lieu('Grosse Cloche', L.grosseCloche, 0.1, 0.4, 0, 1.35, 0.115, 0.055);
    v.lieu('Cité du Vin', L.citeVin, 0.12, -0.58, 0.4, 1.05, 0.095); v.lieu('Girondins', L.deesse, -0.06, -0.57, 0, 1, 0.1, 0.1);
    v.lieu('Mériadeck', (T) => L.tour(T, { w: 0.075, d: 0.075, h: 0.27, col: 0x8fa8b8 }), -0.61, -0.18, 0, 1, 0.105, 0.105); v.lieu('Cité administrative', (T) => L.tour(T, { w: 0.09, d: 0.05, h: 0.32, col: 0xa4b4c0 }), -0.45, -0.2, 0.3, 1, 0.12, 0.08);
    L.navette(v.flot(0.2, -0.17, 0.1)); L.bateaux(v.flot(0.185, 0), [[-0.03, 0.1, 0.5], [0.045, 0.02, 0.2], [-0.05, -0.05, 0.1], [0.03, -0.29, -0.3]], v.rng);
    const bastide = (x, z) => x > 0.24 + 0.55 * z * z;
    v.remplir((x, z) => (bastide(x, z) ? (x < 0.6 && Math.abs(z) < 0.3 ? 'ecusson' : null) : x < -0.38 && z < -0.08 && z > -0.4 ? 'moderne' : pres(x, z, 0.02, 0.36, 0.2) ? 'ecusson' : 'bordelais'), { moderne: S.moderne, ecusson: S.ecusson, bordelais: S.bordelais }, { arbres: 75 });
  }

  function lille(v) { // la citadelle, la Grand'Place et le Vieux-Lille, le beffroi, les tours d'Euralille
    v.rue([[-0.3, -0.02], [-0.13, 0.0]], 0.044, { arbres: true }); v.rue([[0.1, 0.28], [-0.02, 0.4], [-0.04, 0.9]]); v.rue([[0.36, 0.02], [0.9, 0.0]], 0.05); v.rue([[-0.2, 0.2], [-0.7, 0.34]]); v.rue([[0.14, -0.14], [0.12, -0.9]], 0.036);
    v.sol([[-0.9, -0.36], [-0.3, -0.36], [-0.27, -0.06], [-0.3, 0.19], [-0.9, 0.44]], 0x86b058, { garde: false }); // (le bois de Boulogne, autour de la citadelle)
    v.lieu('Citadelle', L.citadelle, -0.5, -0.06, 0.3, 1.12, 0.166); v.lieu('Vieille Bourse', lmVieilleBourse, -0.0, -0.01, 0, 0.58, 0.44, 0.44);
    v.lieu("Grand'Place", L.deesse, 0, 0.2, 0, 1.15, 0.175, 0.135); v.lieu('Opéra', () => L.operaLille(v.T(0.27, 0.03, 0, 1.05)), 0.245, 0.03, 0, 1.05, 0.2, 0.11);
    v.lieu('Beffroi', lmBeffroiLille, 0.31, 0.34, -0.3, 0.92, 0.24); v.lieu('Église Saint-Maurice', L.notreDamePort, -0.16, 0.42, 0.2, 1.1, 0.13, 0.2); v.lieu('Porte de Paris', L.arcPeyrou, 0.03, 0.56, 0, 1.2, 0.11, 0.05);
    v.lieu('Tour de Lille', L.tourLille, 0.5, -0.15, 0, 1, 0.175, 0.105); v.lieu('Tour Lilleurope', L.lilleurope, 0.36, -0.36, 0.5, 1, 0.16, 0.085); v.lieu('Euralille', (T) => L.tour(T, { w: 0.075, d: 0.06, h: 0.25, col: 0x7ba3c2 }), 0.22, -0.52, 0.5, 1, 0.11, 0.09);
    v.remplir((x, z) => (x > 0.18 && z < -0.02 ? 'moderne' : x < -0.28 && z > -0.36 && z < 0.2 ? null : x > -0.3 && x < 0.2 && z > -0.36 && z < 0.24 ? 'flamand' : x > 0.12 && z < 0.55 ? 'brique' : 'haussmann'), { moderne: S.moderne, flamand: S.flamand, brique: S.brique, haussmann: S.haussmann }, { arbres: 90 });
  }

  function bayonne(v) { // la Nive rejoint l'Adour : Grand et Petit Bayonne, les maisons basques des quais, les remparts
    v.eau([NE, [0.29, -0.5], [0.12, -0.41], [-0.16, -0.41], [-0.32, -0.52], NO], 0.11); v.eau([SE, [0.2, 0.42], [0.1, 0], [0.13, -0.38]], 0.075, { col: 0x4f9a88 });
    v.pont(0.117, -0.19, Q - 0.1, 0.12); v.pont(0.13, 0.13, Q + 0.2, 0.12); v.pont(-0.02, -0.41, 0, 0.16, 0.05, { arches: 5 });
    v.rue([[0.3, -0.36], [0.36, 0.1], [0.35, 0.38]], 0.04); v.rue([[-0.2, 0.24], [-0.16, 0.8]], 0.034);
    v.lieu('Sainte-Marie', lmCathedraleBayonne, -0.2, -0.03, 0.25, 0.98, 0.245); v.lieu('Château-Vieux', L.chateauVieux, -0.52, -0.22, 0.2, 1.1, 0.155, 0.145);
    v.lieu('Arènes', L.arenes, -0.38, 0.4, 0, 1.05, 0.112); v.lieu('Remparts', (T) => L.rempart(T, 0.32), -0.66, 0.09, Q, 1, 0.32, 0.055); v.lieu('Halles', L.halles, 0.02, 0.3, Q + 0.2, 1, 0.14, 0.085);
    L.bateaux(v.flot(0, -0.43), [[-0.13, 0, 1.5], [0.05, 0.03, 1.4], [0.22, -0.02, 2.1]], v.rng);
    v.remplir((x, z) => (z < -0.46 || x > 0.48 ? 'bourgeois' : 'basque'), { basque: S.basque, bourgeois: S.bourgeois }, { arbres: 60 });
  }

  function clermont(v) { // la cathédrale noire sur sa butte, Jaude et Vercingétorix, le puy de Dôme, les pistes Michelin
    v.rue([[-0.14, 0.2], [-0.02, 0.36], [0.02, 0.85]]); v.rue([[-0.4, 0.34], [-0.75, 0.5]]); v.rue([[0.24, 0.04], [0.9, 0.12]], 0.044, { arbres: true }); v.rue([[0.02, -0.34], [0.04, -0.9]], 0.036);
    v.lieu('Cathédrale', lmCathedraleNoire, 0, -0.08, 0, 1.04, 0.245); v.lieu('Place de Jaude', L.jaude, -0.27, 0.27, 0.45, 1.12, 0.25, 0.14); v.lieu('Notre-Dame-du-Port', L.notreDamePort, 0.34, -0.2, 0.3, 1.2, 0.13, 0.2);
    v.lieu('Puy de Dôme', L.puyDome, -0.5, -0.13, 0.2, 0.98, 0.205); v.lieu('Pistes Michelin', L.pistes, 0.27, 0.42, 0.4, 1.05, 0.245, 0.12);
    v.lieu('Tour', (T) => L.tour(T, { w: 0.07, d: 0.07, h: 0.25, col: 0x8fa8b8, vert: true }), 0.52, 0.0, 0, 1, 0.1, 0.1);
    v.remplir((x, z) => (x > 0.4 && z > -0.12 && z < 0.3 ? 'moderne' : pres(x, z, 0.04, -0.06, 0.56) ? 'volvic' : 'bourgeois'), { moderne: S.moderne, volvic: S.volvic, bourgeois: S.bourgeois }, { arbres: 60 });
  }

  function brest(v) { // la rade, la Penfeld et le pont de Recouvrance, le château, la rue de Siam reconstruite en blanc
    v.mer([[-1, 0.5], [1, 0.45], [1, 1], [-1, 1]], 0x2e6f96, [[[-1, 0.5], [-0.247, 0.481]], [[-0.123, 0.478], [1, 0.45]]]); v.eau([NO, [-0.235, -0.38], [-0.2, 0], [-0.185, 0.48]], 0.1, { col: 0x2e6f96, quai: 0xaab0b8, estuaire: [0, 0.48] });
    v.rue([[-0.05, 0], [0.34, -0.13], [0.9, -0.3]], 0.054, { arbres: true }); v.rue([[0.3, -0.1], [0.32, 0.24]]); v.rue([[-0.34, 0], [-0.9, 0.06]]);
    v.lieu('Pont de Recouvrance', () => lmPontRecouvrance(v.T(-0.2, 0, 0, 0.6, Y + 0.012)), -0.2, 0, 0, 0.6, 0.46, 0.42); v.lieu('Château', L.chateauBrest, 0.04, 0.36, 0, 1.05, 0.28, 0.19); v.lieu('Tour Tanguy', L.tourTanguy, -0.31, 0.24, 0, 1.15, 0.046);
    v.lieu('Capucins', L.capucins, -0.5, -0.17, 0.5, 0.95, 0.205, 0.185); v.lieu('Téléphérique', (T) => L.telepherique(T, 0.3, 0.02), -0.34, -0.31, 0, 1, 0.026); v.reserver(disque(-0.04, -0.29, 0.03));
    v.lieu('Hôtel de ville', L.hotelVilleBrest, 0.18, -0.44, 0, 1.1, 0.21, 0.062); v.lieu('Place de la Liberté', L.obelisque, 0.18, -0.31, 0, 1.1, 0.165, 0.095); v.lieu('Église Saint-Louis', L.notreDamePort, 0.12, 0.1, 0.2, 1.05, 0.13, 0.2); v.lieu('Océanopolis', L.oceanopolis, 0.52, 0.24, -0.4, 1, 0.15, 0.1);
    v.lieu('Grues', (T) => L.grueTitan(T, 0x3a6fb0), 0.3, 0.37, -0.6, 0.9, 0.09); L.bateaux(v.flot(0, 0.58), [[-0.24, 0, 0.6], [-0.1, 0.06, 0.3], [0.08, 0, -0.4], [0.2, 0.05, 0.2]], v.rng); L.navette(v.flot(-0.02, 0.7, 1.2), 0x6a7480);
    v.lieu('Tour', (T) => L.tour(T, { w: 0.065, d: 0.075, h: 0.24, col: 0x82aac8 }), 0.55, -0.08, 0, 1, 0.095, 0.105);
    v.remplir((x) => (x < -0.27 ? 'granit' : 'reconstruction'), { granit: S.granit, reconstruction: S.reconstruction }, { arbres: 50 });
  }

  // ── Catalogue ──────────────────────────────────────────────────────────────
  const VILLES = [
    ['Paris', paris, 0xdad4c6, 'La Seine et Notre-Dame, tour Eiffel, Arc de Triomphe, Louvre, Sacré-Cœur, Montparnasse et La Défense, immeubles haussmanniens.'],
    ['Marseille', marseille, 0xe0d8c6, 'Le Vieux-Port et ses forts, la Bonne Mère, le Panier, le Mucem, le Vélodrome, les tours CMA CGM et La Marseillaise.'],
    ['Lyon', lyon, 0xdcd4c4, 'Fourvière et le Vieux Lyon, la Presqu’île entre Saône et Rhône, les Confluences, les tours de la Part-Dieu.'],
    ['Toulouse', toulouse, 0xe0cdbc, 'La ville rose : Capitole, Saint-Sernin, le Pont-Neuf sur la Garonne, le dôme de la Grave, Ariane et Airbus.'],
    ['Nice', nice, 0xe4dac6, 'La Promenade des Anglais et sa plage, le Negresco, la place Masséna, le Vieux-Nice et la colline du Château.'],
    ['Nantes', nantes, 0xd8d6ce, 'Le château des ducs, la cathédrale, la tour Bretagne ; sur l’île, le Grand Éléphant et la grue Titan.'],
    ['Montpellier', montpellier, 0xe6dcc4, 'La Comédie, le Peyrou et l’aqueduc, l’Écusson, Antigone et l’Arbre blanc.'],
    ['Strasbourg', strasbourg, 0xdcd2c6, 'La cathédrale de grès rose sur la Grande Île, les colombages de la Petite France, le Parlement européen.'],
    ['Bordeaux', bordeaux, 0xe2d8c0, 'La Garonne en croissant, la place de la Bourse et son miroir d’eau, le Grand Théâtre, le pont de pierre, la Cité du Vin.'],
    ['Lille', lille, 0xd6cec2, 'La Grand’Place et la Vieille Bourse, le Vieux-Lille à pignons, le beffroi, la citadelle, les tours d’Euralille.'],
    ['Bayonne', bayonne, 0xdcd4c4, 'La Nive et l’Adour, les maisons basques des quais, la cathédrale Sainte-Marie, les remparts et les arènes.'],
    ['Clermont-Ferrand', clermont, 0xd0cac2, 'La cathédrale noire en pierre de Volvic, la place de Jaude, Notre-Dame-du-Port et le puy de Dôme.'],
    ['Brest', brest, 0xd4d8dc, 'La Penfeld et le pont de Recouvrance, le château sur la rade, la tour Tanguy, la rue de Siam reconstruite.'],
  ];
  // les villes côtières : leur sol, en polygones convexes (le reste de la case est la mer)
  const TERRES = {
    Marseille: [[[-0.62, -1.2], [1.2, -1.2], [1.2, -0.015], [-0.6, -0.015], [-0.62, -0.36]], [[-1.2, -1.2], [-0.62, -1.2], [-0.62, -0.36], [-1.2, -0.696]], [[-0.59, 0.135], [1.2, 0.135], [1.2, 1.2], [-0.59, 1.2]], [[-1.2, 0.713], [-0.59, 0.36], [-0.59, 1.2], [-1.2, 1.2]], [[-0.14, -0.05], [1.2, -0.05], [1.2, 0.2], [-0.14, 0.2]]],
    Nice: [[[-1.2, -1.2], [1.2, -1.2], [1.2, 0.3965], [-1.2, 0.4385]]],
    Brest: [[[-1.2, -1.2], [1.2, -1.2], [1.2, 0.05], [-1.2, 0.05]], [[-1.2, 0], [-0.256, 0], [-0.241, 0.481], [-1.2, 0.505]], [[-0.144, 0], [1.2, 0], [1.2, 0.445], [-0.129, 0.478]]],
  };
  // ce qui apparaît à chaque étape (stades.js des règles), autour du cœur ; l'église d'abord, les tours en dernier
  const STADES = {
    Paris: { coeur: [0.24, 0.0], lieux: [['Notre-Dame'], [], ['Louvre'], ['Sacré-Cœur'], ['Arc de Triomphe', 'Tour Eiffel'], ['Montparnasse', 'Tour Majunga'], ['Grande Arche', 'Tour First', 'Tour Total']] },
    Marseille: { coeur: [-0.04, 0.2], lieux: [['Notre-Dame-de-la-Garde'], ['Fort Saint-Jean'], ['Fort Saint-Nicolas'], [], ['Stade Vélodrome'], ['Mucem', 'Tour D2', 'Tour Mirabeau'], ['Tour CMA CGM', 'La Marseillaise']] },
    Lyon: { coeur: [-0.1, 0.06], lieux: [['Fourvière'], [], ['Bellecour'], [], ['Tour Part-Dieu'], ['Musée des Confluences', 'Tour Oxygène'], ['Tour Incity', 'To-Lyon']] },
    Toulouse: { coeur: [0, -0.18], lieux: [['Saint-Sernin'], [], ['Capitole'], ['Dôme de la Grave'], ['Airbus'], ['Ariane', 'Compans'], ['Tour du Belvédère']] },
    Nice: { coeur: [-0.16, -0.08], lieux: [['Cathédrale russe'], [], ['Colline du Château'], ['Masséna'], ['Negresco'], ['Hôtel'], ['Arénas']] },
    Nantes: { coeur: [0.05, -0.12], lieux: [['Cathédrale'], ['Place Royale'], ['Château des ducs'], [], ['Grue Titan', 'Anneaux de Buren'], ['Grand Éléphant', 'Tour LU'], ['Tour Bretagne']] },
    Montpellier: { coeur: [-0.06, -0.12], lieux: [['Cathédrale Saint-Pierre'], ['Arc du Peyrou'], ['Peyrou'], ['Comédie'], ['Esplanade'], ['Antigone', "L'Arbre blanc"], ['Tour Higher Roch']] },
    Strasbourg: { coeur: [0, 0.02], lieux: [['Cathédrale'], ['Ponts couverts'], ['Place Kléber'], [], [], ['Parlement européen'], ['Black Swans']] },
    Bordeaux: { coeur: [-0.22, 0.06], lieux: [['Saint-André'], ['Grosse Cloche'], ['Place de la Bourse'], ['Grand Théâtre'], ['Girondins'], ['Cité administrative'], ['Cité du Vin', 'Mériadeck']] },
    Lille: { coeur: [0.0, 0.2], lieux: [['Église Saint-Maurice'], [], ["Grand'Place", 'Vieille Bourse'], ['Porte de Paris', 'Citadelle'], ['Opéra', 'Beffroi'], ['Tour Lilleurope'], ['Tour de Lille', 'Euralille']] },
    Bayonne: { coeur: [-0.12, 0.06], lieux: [['Sainte-Marie'], ['Remparts'], ['Château-Vieux'], ['Halles'], ['Arènes'], [], []] },
    'Clermont-Ferrand': { coeur: [0, 0.02], lieux: [['Cathédrale', 'Puy de Dôme'], [], ['Notre-Dame-du-Port'], ['Place de Jaude'], [], ['Pistes Michelin'], ['Tour']] },
    Brest: { coeur: [0.08, 0.06], lieux: [['Église Saint-Louis', 'Pont de Recouvrance'], ['Tour Tanguy'], ['Château'], ['Grues'], ['Place de la Liberté', 'Hôtel de ville'], ['Capucins', 'Téléphérique', 'Océanopolis'], ['Tour']] },
  };
  const cle = (nom) => 'ville_' + nom.toLowerCase().replace(/[^a-z]/g, '');
  const CATALOG = VILLES.map(([ville, , , desc]) => ({ id: 'centre_' + cle(ville), variante: cle(ville), ville, label: ville, desc, quartierId: 'centre_ville', niveau: 3, category: 'centres_villes' }));
  const builders = Object.fromEntries(VILLES.map(([ville, f, sol]) => ['centre_' + cle(ville), (seed = 1, opts = {}) => centre('centre_' + cle(ville), f, seed, opts, { sol, terre: TERRES[ville], stades: STADES[ville] })]));
  return { CATALOG, builders, makeLocal };
}

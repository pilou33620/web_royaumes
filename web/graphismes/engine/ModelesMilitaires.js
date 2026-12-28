// ─────────────────────────────────────────────────────────────
//  Les modèles du mode militaire, tous procéduraux : unités (infanterie, véhicules, grands robots pilotés, avions, hélicoptères,
//  drones, navires, menaces), défenses posées, épaves, et le quartier « base militaire » à trois niveaux (caserne → blindés → aérodrome).
//  Une unité = { parts: [{ geo, vitre, nom, pivot }] } : le corps et ses vitres (nom null), puis les pièces animées par Militaire.js
//  (jambeG / jambeD, rotor, rotorQ, helice, radar, tourelle), dans le repère de l'unité (sol en y = 0, avant vers +z).
//  Couleur du camp sur chaque modèle ; chaque amélioration (blindage, radar, missiles, camouflage, moteur, portee) se voit.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { arme } from './Armes.js';
import { Geo } from './models.js';

const OLIVE = 0x5b6440, SABLE = 0xb4a275, BRUN = 0x5e4a36, GRIS = 0x7c838c, ACIER = 0xa9aeb6, NOIR = 0x26272b, BETON = 0xa9a69d,
  PEAU = 0xe0b48a, VERRE = 0x9fdcea, FEU = 0xffa040, BLEU = 0x60d8ff, ROUGE = 0xff3a2a, BLANC = 0xf2f0ea, SACS = 0xb39d6e, ROUILLE = 0x8a4a2a;
const PI = Math.PI, _a = new THREE.Color(), _b = new THREE.Color();
export const mix = (a, b, k) => _a.set(a).lerp(_b.set(b), k).getHex();
/** La teinte unie d'une peinture (celle de fond, si elle est camouflée). */
const ton = (P, d) => typeof P === 'number' ? P : d;
/** Une peinture dont le haut (y > y0) est à la couleur C : dérives et ailerons. */
const sommet = (P, C, y0) => (x, y, z, i) => y > y0 ? C : typeof P === 'function' ? P(x, y, z, i) : P;

/** Une peinture unie, ou camouflée (taches de quatre tons selon la position). */
function peinture(base, camo, tons = [OLIVE, BRUN, SABLE]) {
  if (!camo) return base;
  const t = [base, mix(base, tons[0], 0.65), mix(base, tons[1], 0.6), mix(base, tons[2], 0.55)];
  return (x, y, z) => t[Math.floor((Math.sin(x * 83 + z * 31) + Math.sin(z * 67 - y * 53 + x * 17) + 2) * 0.999)];
}
/** Une plaque d'épaisseur ep (y de 0 à ep) au contour [[x, z], …] : ailes, coques, toits. */
function plaque(pts, ep) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: ep, bevelEnabled: false });
  return g.rotateX(-PI / 2);
}
const miroir = pts => pts.map(([x, z]) => [-x, z]);

/** Un modèle en cours : corps g, vitres w (allumées la nuit), pièces animées ; P : la peinture, C : la couleur du camp, A : les améliorations. */
function nouveau(C, A, base, tons) {
  const m = { g: new Geo(), w: new Geo(), pieces: [], C, A, P: peinture(base, A.has('camouflage'), tons) };
  m.piece = (nom, pivot) => { const p = { nom, pivot, g: new Geo(), w: new Geo() }; m.pieces.push(p); return p; };
  return m;
}
function finir(m) {
  const parts = [], mettre = (geo, vitre, nom = null, pivot = [0, 0, 0]) => { if (!geo.empty) parts.push({ geo: geo.build(), vitre, nom, pivot }); };
  mettre(m.g, false); mettre(m.w, true);
  for (const p of m.pieces) { mettre(p.g, false, p.nom, p.pivot); mettre(p.w, true, p.nom, p.pivot); }
  return { parts };
}
/** Une antenne radar tournante (pièce 'radar') posée en (x, y, z), de largeur r. */
function radar(m, x, y, z, r = 0.03, c = ACIER) {
  m.g.cyl(0.003, 0.004, 0.012, 4, NOIR, { x, y, z });
  const p = m.piece('radar', [x, y + 0.012, z]);
  p.g.box(r * 2, r * 0.5, 0.004, c, { y: 0.002 }); p.g.box(0.006, 0.006, 0.01, NOIR, { y: 0, z: -0.004 });
  return p;
}

// ── Infanterie ───────────────────────────────────────────────
/** Une demi-sphère (dôme) de rayon r, base en y = 0. */
const dome = (geo, r, c, t = {}) => geo.add(new THREE.SphereGeometry(r, 10, 5, 0, PI * 2, 0, PI / 2), c, t);
/** Un fantassin, de trois genres : 'classique' (figurine trapue, gros casque, gros fusil), 'moderne' (exosquelette : épaulières,
 *  visière lumineuse, réacteurs dorsaux), 'robot' (drone bipède à jambes inversées et œil-capteur). Jambes : pièces jambeG / jambeD. */
function soldat(m, genre) {
  const { g, w, P, C, A } = m, robot = genre === 'robot', mod = genre === 'moderne';
  const tenue = robot ? 0xd8dce2 : P, sombre = robot ? 0x3a3f48 : mix(OLIVE, NOIR, 0.45), LUM = robot ? ROUGE : 0x7ff0ff;
  let yArme, xArme = 0.012, L = A.has('portee') ? 0.085 : 0.06;
  if (genre === 'classique') { // ── la figurine : tête et casque énormes, corps court, petites jambes
    for (const s of [-1, 1]) {
      const j = m.piece(s < 0 ? 'jambeG' : 'jambeD', [s * 0.011, 0.034, 0]);
      j.g.box(0.015, 0.026, 0.017, tenue, { y: -0.026 }); j.g.box(0.019, 0.012, 0.026, 0x3a2a20, { y: -0.036, z: 0.004 });
    }
    g.box(0.04, 0.036, 0.028, tenue, { y: 0.032 }); g.box(0.042, 0.007, 0.03, 0x5a4030, { y: 0.034 }); g.box(0.008, 0.007, 0.004, 0xd8c040, { y: 0.034, z: 0.015 }); // le ceinturon et sa boucle
    for (const s of [-1, 1]) g.box(0.012, 0.026, 0.013, tenue, { x: s * 0.025, y: 0.042, z: 0.01, rx: -0.9 }); // les bras, en joue
    g.ball(0.021, PEAU, { y: 0.088 }, 1); for (const s of [-1, 1]) g.box(0.004, 0.006, 0.002, NOIR, { x: s * 0.008, y: 0.088, z: 0.02 }); // la tête et ses yeux
    dome(g, 0.026, mix(tenue, OLIVE, 0.3), { y: 0.093 }); g.cyl(0.03, 0.03, 0.004, 12, mix(tenue, NOIR, 0.25), { y: 0.092 }); g.box(0.012, 0.008, 0.004, C, { y: 0.106, z: 0.024 }); // le gros casque, l'insigne
    g.box(0.03, 0.03, 0.014, 0x7a6a4a, { y: 0.03, z: -0.02 }); g.cyl(0.006, 0.006, 0.03, 6, 0x9a8a5a, { y: 0.06, z: -0.02, rz: PI / 2, x: -0.015 }); // le sac et sa couverture roulée
    yArme = 0.05; L *= 1.15;
    g.box(0.008, 0.012, L, 0x4a3a2a, { x: xArme, y: yArme, z: L / 2 - 0.006 }); g.box(0.006, 0.006, 0.02, NOIR, { x: xArme, y: yArme + 0.004, z: L + 0.004 }); // le gros fusil (crosse de bois)
  } else if (mod) { // ── l'exosquelette
    for (const s of [-1, 1]) {
      const j = m.piece(s < 0 ? 'jambeG' : 'jambeD', [s * 0.013, 0.056, 0]);
      j.g.box(0.017, 0.026, 0.019, tenue, { y: -0.026 }); j.g.box(0.02, 0.012, 0.012, C, { y: -0.03, z: 0.008 }); // la cuisse, la genouillère
      j.g.box(0.019, 0.026, 0.021, sombre, { y: -0.052 }); j.g.seg([s * 0.011, -0.004, -0.006], [s * 0.011, -0.046, -0.006], 0.0018, ACIER); // le tibia renforcé, le vérin
      j.g.box(0.022, 0.008, 0.028, NOIR, { y: -0.058, z: 0.004 });
    }
    g.box(0.034, 0.024, 0.024, sombre, { y: 0.048 }); g.box(0.044, 0.03, 0.03, tenue, { y: 0.066 }); g.box(0.028, 0.008, 0.004, mix(tenue, BLANC, 0.15), { y: 0.08, z: 0.015 }); // le bassin, la cuirasse
    w.box(0.012, 0.004, 0.003, LUM, { y: 0.07, z: 0.0165 }); // le voyant de poitrine
    for (const s of [-1, 1]) { g.box(0.024, 0.016, 0.03, C, { x: s * 0.03, y: 0.084, rz: -s * 0.25 }); g.box(0.012, 0.028, 0.014, sombre, { x: s * 0.03, y: 0.056, z: 0.008, rx: -0.8 }); } // les épaulières, les bras
    g.box(0.022, 0.02, 0.024, tenue, { y: 0.095 }); dome(g, 0.0135, tenue, { y: 0.113, sz: 1.05 }); g.box(0.006, 0.006, 0.026, C, { y: 0.122 }); w.box(0.024, 0.006, 0.004, LUM, { y: 0.104, z: 0.012 }); // le casque, sa crête, sa visière
    g.box(0.03, 0.034, 0.014, sombre, { y: 0.054, z: -0.021 }); for (const sx of [-1, 1]) { g.cyl(0.006, 0.008, 0.02, 8, ACIER, { x: sx * 0.009, y: 0.044, z: -0.03 }); w.cyl(0.005, 0.005, 0.004, 8, A.has('moteur') ? FEU : BLEU, { x: sx * 0.009, y: 0.04, z: -0.03 }); } // les réacteurs
    yArme = 0.06; g.box(0.01, 0.014, L, 0x2e3238, { x: xArme + 0.004, y: yArme, z: L / 2 - 0.004 }); tw(w, xArme + 0.004, yArme, L);
  } else { // ── le drone bipède
    for (const s of [-1, 1]) {
      const j = m.piece(s < 0 ? 'jambeG' : 'jambeD', [s * 0.014, 0.06, 0]);
      const H = [0, 0, 0], G = [0, -0.028, -0.012], T = [0, -0.054, 0.004]; // la hanche, le genou (en arrière : jambe inversée), la cheville
      j.g.seg(H, G, 0.005, tenue); j.g.seg(G, T, 0.004, sombre); j.g.ball(0.006, sombre, { y: G[1], z: G[2] }); j.g.seg([0, -0.01, -0.004], [0, -0.03, -0.016], 0.002, ACIER);
      j.g.box(0.014, 0.005, 0.024, sombre, { y: -0.06, z: 0.008 }); // le pied
    }
    g.box(0.03, 0.03, 0.026, tenue, { y: 0.06 }); g.box(0.032, 0.008, 0.028, C, { y: 0.075 }); g.box(0.02, 0.012, 0.03, sombre, { y: 0.054, z: -0.004 });
    g.box(0.026, 0.016, 0.024, mix(tenue, BLANC, 0.3), { y: 0.086 }); g.box(0.028, 0.004, 0.026, sombre, { y: 0.102 }); w.cyl(0.004, 0.004, 0.003, 10, LUM, { y: 0.094, z: 0.012, rx: PI / 2 }); // la tête-capteur, son œil
    g.seg([-0.008, 0.106, -0.006], [-0.008, 0.13, -0.01], 0.0012, NOIR); w.ball(0.0025, BLEU, { x: -0.008, y: 0.131, z: -0.01 });
    for (const s of [-1, 1]) g.box(0.009, 0.03, 0.01, sombre, { x: s * 0.021, y: 0.05, z: 0.006, rx: -0.6 });
    yArme = 0.066; xArme = 0.024; g.cyl(0.007, 0.008, L, 8, NOIR, { x: xArme, y: yArme, z: 0.0, rx: PI / 2 }); w.box(0.002, 0.003, L * 0.6, BLEU, { x: xArme + 0.007, y: yArme, z: L * 0.4 }); // le canon du bras droit
  }
  // ── les améliorations, visibles
  if (A.has('blindage')) { g.box(0.034, 0.05, 0.004, 0x3a3e44, { x: -0.022, y: 0.026, z: 0.032 }); w.box(0.012, 0.004, 0.005, VERRE, { x: -0.022, y: 0.062, z: 0.033 }); }
  if (A.has('radar')) { g.seg([-0.012, 0.07, -0.026], [-0.012, 0.14, -0.026], 0.0012, NOIR); g.cyl(0.008, 0.003, 0.004, 8, ACIER, { x: -0.012, y: 0.138, z: -0.026 }); }
  if (A.has('missiles')) { g.cyl(0.007, 0.007, 0.07, 6, mix(OLIVE, NOIR, 0.2), { x: 0.026, y: 0.09, z: -0.04, rx: PI / 2 }); g.cyl(0.0072, 0.0072, 0.008, 6, C, { x: 0.026, y: 0.09, z: 0.03, rx: PI / 2 }); }
  if (A.has('camouflage') && !robot) for (const [x, z] of [[-0.01, 0], [0.01, 0.004], [0, -0.01]]) g.ball(0.007, 0x4a6a2a, { x, y: mod ? 0.124 : 0.118, z });
  if (A.has('moteur') && !mod) for (const s of [-1, 1]) { g.cyl(0.006, 0.006, 0.03, 6, ACIER, { x: s * 0.008, y: 0.04, z: -0.03 }); w.cyl(0.005, 0.004, 0.006, 6, FEU, { x: s * 0.008, y: 0.034, z: -0.03 }); }
}
/** Le liseré lumineux d'une arme futuriste. */
const tw = (w, x, y, L) => w.box(0.003, 0.003, L * 0.7, 0x7ff0ff, { x: x + 0.0055, y: y + 0.004, z: L * 0.35 });

// ── Véhicules ────────────────────────────────────────────────
function chenilles(g, W, L) {
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.015);
    g.box(0.03, 0.034, L, NOIR, { x, y: 0.002 });
    for (let k = 0; k < 5; k++) g.cyl(0.013, 0.013, 0.034, 8, 0x4a4d52, { x: x + 0.017, y: 0.019, z: -L * 0.38 + k * L * 0.19, rz: PI / 2 });
  }
}
/** Les améliorations d'un véhicule : sur la caisse (W, L, toit y) et sur la tourelle T (canon de longueur Lc en z0, hauteur yc). */
function amVehicule(m, T, { W, L, y, yc, z0 }) {
  const { g, w, C, A } = m;
  if (A.has('blindage')) for (const s of [-1, 1]) { g.box(0.006, 0.026, L * 0.8, mix(OLIVE, NOIR, 0.3), { x: s * (W / 2 + 0.004), y: 0.01 }); for (let k = 0; k < 4; k++) T.g.box(0.012, 0.012, 0.012, mix(OLIVE, NOIR, 0.15), { x: s * 0.05, y: 0.006, z: -0.02 + k * 0.016 }); }
  if (A.has('radar')) { T.g.seg([-0.03, 0.03, -0.04], [-0.03, 0.08, -0.04], 0.002, NOIR); T.g.box(0.03, 0.012, 0.004, ACIER, { x: -0.03, y: 0.078, z: -0.04 }); }
  if (A.has('missiles')) { T.g.box(0.022, 0.022, 0.05, mix(OLIVE, NOIR, 0.2), { x: 0.058, y: 0.012, z: -0.01 }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) T.g.cyl(0.004, 0.004, 0.004, 6, C, { x: 0.058 + a * 0.005, y: 0.022 + b * 0.005, z: 0.015, rx: PI / 2 }); }
  if (A.has('moteur')) for (const s of [-1, 1]) { g.cyl(0.005, 0.006, 0.03, 6, NOIR, { x: s * 0.03, y, z: -L * 0.44 }); w.cyl(0.0045, 0.0045, 0.004, 6, FEU, { x: s * 0.03, y: y + 0.03, z: -L * 0.44 }); }
  if (A.has('camouflage')) g.box(W * 0.7, 0.006, L * 0.3, 0x4a5a30, { y, z: -L * 0.3 }); // le filet roulé sur la plage arrière
  if (A.has('portee')) T.g.cyl(0.008, 0.008, 0.018, 8, NOIR, { y: yc - 0.002, z: z0, rx: PI / 2 }); // le frein de bouche au bout du long tube
}
function blinde(m, mod) {
  const { g, w, P, C, A } = m, L = mod ? 0.24 : 0.2, W = mod ? 0.12 : 0.11, Lc = (mod ? 0.13 : 0.1) * (A.has('portee') ? 1.35 : 1);
  chenilles(g, W, L);
  g.box(W - 0.05, 0.036, L * 0.9, P, { y: 0.02 });
  g.box(W - 0.05, 0.03, 0.05, P, { y: 0.018, z: L * 0.42, rx: 0.7 });
  for (const s of [-1, 1]) g.box(0.034, 0.004, L * 1.02, P, { x: s * (W / 2 - 0.015), y: 0.036 });
  if (mod) for (const s of [-1, 1]) g.box(0.006, 0.02, L * 0.8, P, { x: s * (W / 2 + 0.002), y: 0.016 }); // les jupes
  for (const s of [-1, 1]) w.box(0.01, 0.008, 0.004, 0xfff2c0, { x: s * 0.025, y: 0.046, z: L * 0.46 });
  const T = m.piece('tourelle', [0, 0.056, -L * 0.06]);
  if (mod) {
    T.g.add(plaque([[-0.05, -0.06], [0.05, -0.06], [0.056, 0.02], [0.03, 0.055], [-0.03, 0.055], [-0.056, 0.02]], 0.032), P);
    T.g.box(0.1, 0.006, 0.06, C, { y: 0.026, z: -0.04 });
    w.box(0.01, 0.01, 0.01, VERRE); T.w.box(0.012, 0.01, 0.014, VERRE, { x: -0.03, y: 0.032, z: 0.02 });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) T.g.cyl(0.003, 0.003, 0.01, 4, NOIR, { x: s * 0.05, y: 0.022, z: 0.01 + k * 0.006, rx: PI / 2.6 });
  } else {
    T.g.cyl(0.04, 0.046, 0.03, 10, P, { sz: 1.2 });
    T.g.cyl(0.0465, 0.0465, 0.007, 10, C, { y: 0.012, sz: 1.2 });
    T.g.cyl(0.012, 0.012, 0.008, 8, mix(OLIVE, NOIR, 0.3), { x: -0.014, y: 0.03, z: -0.01 });
  }
  T.g.box(0.03, 0.022, 0.02, P, { y: 0.004, z: mod ? 0.05 : 0.045 });
  T.g.cyl(0.0055, 0.006, Lc, 8, mix(OLIVE, NOIR, 0.5), { y: 0.015, z: 0.05, rx: PI / 2 });
  if (mod) T.g.cyl(0.0085, 0.0085, 0.022, 8, mix(OLIVE, NOIR, 0.5), { y: 0.0115, z: 0.05 + Lc * 0.45, rx: PI / 2 });
  T.g.seg([-0.02, 0.03, -0.04], [-0.02, 0.1, -0.05], 0.0008, NOIR);
  amVehicule(m, T, { W, L, y: 0.056, yc: 0.015, z0: 0.05 + Lc });
}

/** Le grand robot piloté : deux jambes massives (genou en avant, pieds à trois orteils), un buste large où le pilote est assis sous une
 *  verrière ronde, un canon au bras droit, un bouclier-pince au bras gauche, un réacteur dorsal qui luit. */
/** Le grand robot piloté : mech lourd et trapu. Jambes puissantes (pièces jambeG / jambeD : cuisse, genouillère du camp, tibia, pied à
 *  orteils), bassin, torse large à cockpit-trappe vitré, tête-capteur, épaules massives, bras canon rotatif (droit) et poing blindé (gauche),
 *  réacteurs dorsaux. */
function grandRobot(m) {
  const { g, w, P, C, A } = m, H = 0.2, sombre = 0x34373e, metal = mix(GRIS, 0x50555e, 0.45), clair = mix(ton(P, GRIS), BLANC, 0.15), LUM = 0xffb040;
  for (const s of [-1, 1]) {
    const j = m.piece(s < 0 ? 'jambeG' : 'jambeD', [s * 0.075, H, 0]);
    j.g.ball(0.034, sombre, {}, 1); // la rotule de hanche
    j.g.box(0.072, 0.085, 0.074, P, { y: -0.09 }); j.g.box(0.076, 0.03, 0.06, clair, { y: -0.06, z: 0.008 }); // la cuisse
    j.g.seg([s * 0.04, -0.02, -0.035], [s * 0.04, -0.15, -0.04], 0.006, ACIER); // le vérin
    j.g.ball(0.03, sombre, { y: -0.1, z: 0.004 }, 1); j.g.box(0.06, 0.05, 0.02, C, { y: -0.125, z: 0.042, rx: -0.2 }); // le genou et sa genouillère
    j.g.box(0.066, 0.075, 0.07, metal, { y: -0.185, z: 0.0 }); j.g.box(0.07, 0.04, 0.012, clair, { y: -0.17, z: 0.037 }); // le tibia
    j.g.box(0.08, 0.022, 0.06, sombre, { y: -H, z: -0.012 }); for (const a of [-0.35, 0.35]) j.g.box(0.026, 0.018, 0.05, sombre, { x: Math.sin(a) * 0.022, y: -H, z: 0.035, ry: a }); // le pied et ses orteils
    if (A.has('blindage')) j.g.box(0.06, 0.06, 0.008, mix(sombre, ton(P, GRIS), 0.3), { y: -0.2, z: 0.034 });
  }
  g.box(0.12, 0.045, 0.08, sombre, { y: H - 0.02 }); // le bassin
  g.add(plaque([[-0.11, -0.075], [0.11, -0.075], [0.125, 0.02], [0.085, 0.085], [-0.085, 0.085], [-0.125, 0.02]], 0.12), P, { y: H + 0.02 }); // le torse
  g.add(plaque([[-0.1, -0.07], [0.1, -0.07], [0.11, 0.02], [0.075, 0.075], [-0.075, 0.075], [-0.11, 0.02]], 0.02), clair, { y: H + 0.14 });
  g.box(0.24, 0.012, 0.03, C, { y: H + 0.12, z: -0.03 }); // la bande du camp
  // le cockpit : trappe blindée encadrée, vitrage, phares
  g.box(0.1, 0.07, 0.012, sombre, { y: H + 0.04, z: 0.085, rx: -0.15 }); w.box(0.07, 0.03, 0.006, VERRE, { y: H + 0.07, z: 0.091, rx: -0.15 }); g.box(0.09, 0.008, 0.006, clair, { y: H + 0.058, z: 0.094, rx: -0.15 });
  for (const s of [-1, 1]) w.box(0.014, 0.008, 0.004, 0xfff2c0, { x: s * 0.07, y: H + 0.1, z: 0.07 });
  // la tête-capteur
  g.box(0.06, 0.035, 0.05, metal, { y: H + 0.16, z: 0.02 }); w.box(0.05, 0.008, 0.004, LUM, { y: H + 0.176, z: 0.046 }); g.box(0.062, 0.006, 0.052, sombre, { y: H + 0.195, z: 0.02 });
  g.seg([0.025, H + 0.2, -0.0], [0.03, H + 0.27, -0.01], 0.0015, NOIR);
  // les épaules et les bras
  for (const s of [-1, 1]) {
    const x = s * 0.15;
    g.ball(0.035, sombre, { x: s * 0.13, y: H + 0.1 }, 1); g.box(0.075, 0.05, 0.09, P, { x, y: H + 0.11, rz: -s * 0.15 }); g.box(0.08, 0.012, 0.094, C, { x, y: H + 0.16, rz: -s * 0.15 }); // l'épaulière
    g.box(0.045, 0.08, 0.05, metal, { x: s * 0.16, y: H + 0.03 }); g.ball(0.022, sombre, { x: s * 0.16, y: H + 0.03 }, 1); // le bras
  }
  // bras droit : le canon rotatif ; bras gauche : le poing blindé
  g.box(0.055, 0.055, 0.09, sombre, { x: 0.16, y: H - 0.03, z: 0.03 });
  const Lc = A.has('portee') ? 0.16 : 0.11; g.cyl(0.022, 0.022, 0.02, 10, metal, { x: 0.16, y: H - 0.003, z: 0.075, rx: PI / 2 });
  for (let k = 0; k < 6; k++) g.cyl(0.005, 0.005, Lc, 6, NOIR, { x: 0.16 + Math.cos(k) * 0.012, y: H - 0.003 + Math.sin(k) * 0.012, z: 0.09, rx: PI / 2 });
  g.box(0.06, 0.06, 0.07, P, { x: -0.16, y: H - 0.05, z: 0.015 }); g.box(0.062, 0.05, 0.045, sombre, { x: -0.16, y: H - 0.09, z: 0.03 }); for (let k = 0; k < 3; k++) g.box(0.012, 0.012, 0.018, metal, { x: -0.178 + k * 0.018, y: H - 0.07, z: 0.058 }); // l'avant-bras et le poing
  // les réacteurs dorsaux
  g.box(0.14, 0.09, 0.04, sombre, { y: H + 0.04, z: -0.09 });
  for (const s of [-1, 1]) { g.cyl(0.022, 0.028, 0.06, 10, metal, { x: s * 0.045, y: H + 0.02, z: -0.115 }); w.cyl(0.018, 0.018, 0.006, 10, A.has('moteur') ? FEU : BLEU, { x: s * 0.045, y: H + 0.015, z: -0.115 }); }
  // les améliorations
  if (A.has('missiles')) { g.box(0.07, 0.045, 0.06, sombre, { x: -0.1, y: H + 0.17, z: -0.03 }); for (let k = 0; k < 6; k++) g.cyl(0.006, 0.006, 0.006, 6, k ? BLANC : C, { x: -0.12 + (k % 3) * 0.02, y: H + 0.18 + (k > 2 ? 0.018 : 0), z: 0.0, rx: PI / 2 }); }
  if (A.has('radar')) radar(m, 0.08, H + 0.16, -0.05, 0.03);
  if (A.has('moteur')) for (const s of [-1, 1]) { g.cyl(0.012, 0.016, 0.05, 6, sombre, { x: s * 0.06, y: H + 0.13, z: -0.11 }); w.cyl(0.011, 0.011, 0.005, 6, FEU, { x: s * 0.06, y: H + 0.18, z: -0.11 }); }
  if (A.has('blindage')) g.box(0.13, 0.05, 0.012, mix(sombre, GRIS, 0.5), { y: H + 0.0, z: 0.085 });
  if (A.has('camouflage')) g.box(0.18, 0.012, 0.1, 0x4a5a30, { y: H + 0.162 });
}

// ── Aviation ─────────────────────────────────────────────────
function amAvion(m, { e, y = 0, z = -0.03, nez = 0.1, queue = -0.13 }) {
  const { g, w, C, A } = m;
  if (A.has('missiles')) for (const s of [-1, 1]) for (const d of [0.55, 0.85]) { g.cyl(0.005, 0.005, 0.07, 6, BLANC, { x: s * e * d, y: y - 0.01, z: z - 0.03, rx: PI / 2 }); g.cone(0.005, 0.014, 6, C, { x: s * e * d, y: y - 0.01, z: z + 0.04, rx: PI / 2 }); }
  if (A.has('portee')) for (const s of [-1, 1]) { g.cyl(0.009, 0.009, 0.07, 8, ACIER, { x: s * e * 0.35, y: y - 0.018, z: z - 0.03, rx: PI / 2 }); g.cone(0.009, 0.02, 8, ACIER, { x: s * e * 0.35, y: y - 0.018, z: z + 0.04, rx: PI / 2 }); }
  if (A.has('blindage')) g.box(0.03, 0.008, (nez - queue) * 0.6, 0x3a3e44, { y: y - 0.022, z: (nez + queue) / 2 });
  if (A.has('radar')) { g.box(0.004, 0.014, 0.01, NOIR, { y: y + 0.018, z: queue * 0.4 }); const p = m.piece('radar', [0, y + 0.032, queue * 0.4]); p.g.cyl(0.035, 0.035, 0.007, 12, BLANC); p.g.box(0.05, 0.0075, 0.01, C); }
  if (A.has('moteur')) w.cyl(0.016, 0.01, 0.03, 8, FEU, { y, z: queue - 0.03, rx: PI / 2 });
}
function chasseur(m, mod) {
  const { g, w, P, C } = m;
  g.cyl(0.017, 0.02, 0.22, 8, P, { rx: PI / 2, z: -0.12 }); g.cone(0.017, 0.07, 8, P, { rx: PI / 2, z: 0.1 });
  w.ball(0.013, VERRE, { y: 0.015, z: 0.07, sz: 2.2, sy: 0.8 }, 1);
  const aile = mod ? [[0.018, 0.07], [0.15, -0.08], [0.15, -0.1], [0.018, -0.1]] : [[0.018, 0.035], [0.15, -0.05], [0.15, -0.075], [0.018, -0.055]];
  for (const pts of [aile, miroir(aile)]) g.add(plaque(pts, 0.005), P, { y: -0.002 });
  const st = [[0.016, -0.09], [0.07, -0.13], [0.07, -0.145], [0.016, -0.135]];
  if (!mod) for (const pts of [st, miroir(st)]) g.add(plaque(pts, 0.004), P, { y: 0.002 });
  else { const ca = [[0.016, 0.1], [0.05, 0.08], [0.05, 0.07], [0.016, 0.07]]; for (const pts of [ca, miroir(ca)]) g.add(plaque(pts, 0.004), P, { y: 0.004 }); } // (canards)
  const fin = [[0, -0.07], [0.075, -0.125], [0.075, -0.145], [0, -0.135]];
  for (const s of mod ? [-1, 1] : [0]) g.add(plaque(fin, 0.004), sommet(P, C, 0.06), { x: s * 0.016, y: 0.012, rz: PI / 2 - s * 0.35 });
  for (const s of [-1, 1]) { g.cyl(0.02, 0.02, 0.0015, 12, C, { x: s * 0.095, y: 0.0035, z: -0.04 }); g.cyl(0.01, 0.01, 0.002, 10, BLANC, { x: s * 0.095, y: 0.0036, z: -0.04 }); }
  if (mod) for (const s of [-1, 1]) g.box(0.016, 0.02, 0.05, P, { x: s * 0.024, y: -0.016, z: 0.02 }); // les entrées d'air
  g.cyl(0.016, 0.014, 0.02, 8, NOIR, { rx: PI / 2, z: -0.14 }); w.cyl(0.011, 0.011, 0.004, 8, FEU, { rx: PI / 2, z: -0.142 });
  amAvion(m, { e: 0.13 });
}
function helico(m) {
  const { g, w, P, C, A } = m;
  g.ball(0.04, P, { y: 0.045, sz: 1.5, sy: 0.85 }, 1);
  g.cyl(0.008, 0.014, 0.16, 6, P, { rx: -PI / 2, y: 0.05, z: -0.02 });
  g.add(plaque([[0, -0.15], [0.05, -0.18], [0.05, -0.19], [0, -0.185]], 0.004), C, { y: 0.05, rz: PI / 2, x: 0.002 });
  g.box(0.06, 0.004, 0.012, P, { y: 0.052, z: -0.16 });
  w.ball(0.03, VERRE, { y: 0.05, z: 0.035, sz: 1.1, sy: 0.8 }, 1);
  g.box(0.05, 0.008, 0.03, C, { y: 0.07, z: -0.01 });
  for (const s of [-1, 1]) { g.box(0.005, 0.005, 0.11, NOIR, { x: s * 0.032, y: 0 }); g.seg([s * 0.032, 0.002, 0.03], [s * 0.022, 0.025, 0.025], 0.002, NOIR); g.seg([s * 0.032, 0.002, -0.03], [s * 0.022, 0.025, -0.03], 0.002, NOIR); g.box(0.04, 0.004, 0.012, P, { x: s * 0.04, y: 0.04 }); }
  g.cyl(0.006, 0.006, 0.03, 6, NOIR, { y: 0.075 });
  const r = m.piece('rotor', [0, 0.1, 0]); r.g.box(0.36, 0.003, 0.014, NOIR); r.g.box(0.014, 0.003, 0.36, NOIR); r.g.cyl(0.01, 0.01, 0.008, 8, ACIER);
  const q = m.piece('rotorQ', [0.01, 0.065, -0.18]); q.g.box(0.003, 0.06, 0.008, NOIR); q.g.box(0.003, 0.008, 0.06, NOIR);
  amAvion(m, { e: 0.06, y: 0.04, z: 0, nez: 0.06, queue: -0.06 });
  if (A.has('missiles')) for (const s of [-1, 1]) g.cyl(0.008, 0.008, 0.04, 8, mix(OLIVE, NOIR, 0.2), { x: s * 0.06, y: 0.032, z: -0.01, rx: PI / 2 });
}
function droneAerien(m) {
  const { g, w, P, C } = m;
  g.cyl(0.011, 0.015, 0.2, 8, P, { rx: PI / 2, z: -0.1 }); g.ball(0.018, P, { z: 0.1, sz: 1.4 }, 1);
  w.ball(0.01, BLEU, { y: -0.012, z: 0.09 });
  const aile = [[0.012, 0.025], [0.17, 0.012], [0.17, -0.008], [0.012, -0.01]];
  for (const pts of [aile, miroir(aile)]) g.add(plaque(pts, 0.004), P, { y: 0.004 });
  for (const s of [-1, 1]) g.box(0.02, 0.0045, 0.03, C, { x: s * 0.15, y: 0.0042 });
  const v = [[0, -0.07], [0.06, -0.1], [0.06, -0.11], [0, -0.1]];
  for (const s of [-1, 1]) g.add(plaque(v, 0.003), C, { y: 0.008, rz: PI / 2 - s * 0.9 });
  const h = m.piece('helice', [0, 0, -0.105]); h.g.box(0.08, 0.004, 0.004, NOIR); h.g.cyl(0.006, 0.006, 0.01, 6, ACIER, { rx: PI / 2 });
  amAvion(m, { e: 0.15, y: 0, z: 0.005, nez: 0.1, queue: -0.09 });
}

// ── Navires ──────────────────────────────────────────────────
function coque(g, L, W, H, haut, bas, pont, nez = 0.5) {
  const pts = [[-W / 2, -L / 2], [W / 2, -L / 2], [W / 2, L * 0.12], [W * 0.3, L * 0.36], [0, L * nez], [-W * 0.3, L * 0.36], [-W / 2, L * 0.12]];
  g.add(plaque(pts, 0.035), bas, { y: -0.035 });
  g.add(plaque(pts, H), haut);
  g.add(plaque(pts.map(([x, z]) => [x * 0.88, z * 0.97]), 0.003), pont, { y: H });
}
/** Les améliorations d'un navire : L, W, H de la coque, mât en (0, ym, zm), place libre au milieu en zl. */
function amNavire(m, { L, W, H, ym, zm, zl }) {
  const { g, w, C, A } = m;
  if (A.has('blindage')) for (const s of [-1, 1]) g.box(0.006, H * 0.6, L * 0.55, 0x3a3e44, { x: s * (W / 2 + 0.002), y: H * 0.15, z: -L * 0.1 });
  if (A.has('radar')) { g.cyl(0.006, 0.008, 0.05, 6, NOIR, { y: ym, z: zm }); const p = m.piece('radar', [0, ym + 0.05, zm]); p.g.box(0.12, 0.024, 0.008, ACIER); p.g.box(0.012, 0.01, 0.03, NOIR, { y: -0.004 }); }
  if (A.has('missiles')) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { g.box(0.02, 0.018, 0.05, 0x5a5f68, { x: s * 0.02, y: H, z: zl - 0.06 + i * 0.055, }); g.box(0.018, 0.003, 0.012, C, { x: s * 0.02, y: H + 0.018, z: zl - 0.06 + i * 0.055 + 0.018 }); }
  if (A.has('moteur')) { g.cyl(0.018, 0.022, 0.05, 8, 0x4a4f58, { y: H + 0.02, z: zm - 0.12 }); w.cyl(0.015, 0.015, 0.004, 8, FEU, { y: H + 0.07, z: zm - 0.12 }); }
}
const GRIS_MARINE = 0x8a9098, PONT = 0x5a5f66, CARENE = 0x7a3530;
function fregate(m) {
  const { g, w, P, C, A } = m, L = 0.85, W = 0.13, H = 0.05, sup = mix(GRIS_MARINE, 0xc8ccd2, 0.3);
  coque(g, L, W, H, P, CARENE, PONT);
  g.box(W * 1.01, 0.012, 0.5, C, { y: H - 0.02, z: -0.17 });
  g.box(0.095, 0.05, 0.22, sup, { y: H, z: -0.06 }); g.box(0.08, 0.035, 0.08, sup, { y: H + 0.05, z: 0.04 });
  w.box(0.082, 0.01, 0.004, VERRE, { y: H + 0.07, z: 0.08 }); for (const s of [-1, 1]) w.box(0.004, 0.01, 0.15, 0xfff0c8, { x: s * 0.048, y: H + 0.025, z: -0.06 });
  g.cyl(0.02, 0.025, 0.05, 8, sup, { y: H + 0.05, z: -0.06 }); g.cyl(0.021, 0.021, 0.008, 8, NOIR, { y: H + 0.1, z: -0.06 });
  g.seg([0, H + 0.085, 0.03], [0, H + 0.2, 0.025], 0.003, NOIR); g.box(0.06, 0.004, 0.004, NOIR, { y: H + 0.16, z: 0.026 });
  if (!A.has('radar')) g.box(0.04, 0.01, 0.006, ACIER, { y: H + 0.17, z: 0.026 });
  g.cyl(0.045, 0.045, 0.002, 16, BLANC, { y: H + 0.003, z: -0.31 }); g.cyl(0.04, 0.04, 0.0025, 16, PONT, { y: H + 0.003, z: -0.31 });
  g.seg([0, H, -0.42], [0, H + 0.06, -0.42], 0.0015, NOIR); g.box(0.002, 0.022, 0.035, C, { y: H + 0.04, z: -0.438 });
  const T = m.piece('tourelle', [0, H, 0.22]);
  T.g.cyl(0.03, 0.035, 0.03, 8, sup); T.g.cyl(0.006, 0.007, A.has('portee') ? 0.14 : 0.09, 8, NOIR, { y: 0.016, z: 0.02, rx: PI / 2 });
  amNavire(m, { L, W, H, ym: H + 0.09, zm: -0.12, zl: 0.12 });
}
function transport(m) {
  const { g, w, P, C, A } = m, L = 0.9, W = 0.2, H = 0.045, sup = mix(GRIS_MARINE, 0xc8ccd2, 0.3);
  coque(g, L, W, H, P, CARENE, PONT, 0.42);
  for (const s of [-1, 1]) { g.box(0.012, 0.03, L * 0.75, P, { x: s * (W / 2 - 0.006), y: H, z: -0.02 }); g.box(0.013, 0.01, L * 0.75, C, { x: s * (W / 2 - 0.006), y: H + 0.02, z: -0.02 }); }
  g.box(W * 0.8, 0.004, 0.55, 0x4a4f44, { y: H + 0.001, z: 0.04 }); for (let k = 0; k < 5; k++) g.box(W * 0.78, 0.002, 0.004, 0xd8c040, { y: H + 0.005, z: -0.2 + k * 0.12 });
  g.box(0.16, 0.06, 0.12, sup, { y: H, z: -0.33 }); g.box(0.12, 0.04, 0.08, sup, { y: H + 0.06, z: -0.33 });
  w.box(0.122, 0.012, 0.004, VERRE, { y: H + 0.08, z: -0.289 }); for (const s of [-1, 1]) w.box(0.004, 0.012, 0.08, 0xfff0c8, { x: s * 0.081, y: H + 0.03, z: -0.33 });
  g.seg([0, H + 0.1, -0.33], [0, H + 0.2, -0.33], 0.003, NOIR);
  g.add(plaque([[-0.07, 0.3], [0.07, 0.3], [0.05, 0.38], [-0.05, 0.38]], 0.012), mix(ton(P, GRIS_MARINE), NOIR, 0.2), { y: H + 0.004 }); // la rampe
  for (const s of [-1, 1]) { g.cyl(0.006, 0.008, 0.09, 6, 0xd8c040, { x: s * 0.07, y: H, z: -0.24 }); g.seg([s * 0.07, H + 0.09, -0.24], [s * 0.03, H + 0.11, -0.12], 0.003, 0xd8c040); }
  g.box(0.002, 0.02, 0.035, C, { y: H + 0.17, z: -0.35 });
  amNavire(m, { L, W, H: H + 0.03, ym: H + 0.1, zm: -0.3, zl: -0.2 });
}
function destroyer(m) {
  const { g, w, P, C, A } = m, L = 1.1, W = 0.14, H = 0.055, sup = mix(ton(P, GRIS_MARINE), 0xb8bcc4, 0.3);
  coque(g, L, W, H, P, CARENE, PONT, 0.52);
  g.box(W * 1.01, 0.012, 0.6, C, { y: H - 0.02, z: -0.2 });
  g.add(plaque([[-0.055, -0.2], [0.055, -0.2], [0.055, 0.08], [0.03, 0.12], [-0.03, 0.12], [-0.055, 0.08]], 0.055), sup, { y: H, z: 0 });
  g.add(plaque([[-0.04, -0.06], [0.04, -0.06], [0.04, 0.06], [0.02, 0.09], [-0.02, 0.09], [-0.04, 0.06]], 0.04), sup, { y: H + 0.055 });
  w.box(0.06, 0.01, 0.004, VERRE, { y: H + 0.08, z: 0.095 });
  g.cone(0.03, 0.14, 4, sup, { y: H + 0.095, z: 0.01, ry: PI / 4 });
  for (const z0 of [0.27, -0.33]) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) g.box(0.018, 0.006, 0.018, 0x50555c, { x: -0.012 + j * 0.024, y: H, z: z0 + i * 0.024 });
  g.cyl(0.02, 0.024, 0.04, 8, sup, { y: H + 0.055, z: -0.15 });
  g.box(0.002, 0.022, 0.035, C, { y: H + 0.05, z: -0.53 }); g.seg([0, H, -0.52], [0, H + 0.07, -0.52], 0.0015, NOIR);
  const T = m.piece('tourelle', [0, H, 0.38]);
  T.g.add(plaque([[-0.028, -0.03], [0.028, -0.03], [0.022, 0.03], [-0.022, 0.03]], 0.025), sup); T.g.cyl(0.0055, 0.0065, A.has('portee') ? 0.16 : 0.1, 8, NOIR, { y: 0.013, z: 0.02, rx: PI / 2 });
  amNavire(m, { L, W, H, ym: H + 0.2, zm: 0.01, zl: -0.05 });
}
function droneNaval(m) {
  const { g, w, P, C, A } = m, L = 0.4, W = 0.08, H = 0.025, sombre = mix(ton(P, 0x3a3e44), NOIR, 0.4);
  coque(g, L, W, H, P, NOIR, sombre, 0.55);
  g.cone(0.04, 0.05, 4, sombre, { y: H, z: -0.04, ry: PI / 4, sz: 1.8 });
  g.box(0.082, 0.008, 0.12, C, { y: H - 0.008, z: -0.08 });
  g.seg([0, H + 0.04, -0.04], [0, H + 0.08, -0.04], 0.002, NOIR); w.ball(0.008, BLEU, { y: H + 0.082, z: -0.04 });
  const T = m.piece('tourelle', [0, H, 0.08]); T.g.box(0.02, 0.012, 0.02, sombre); T.g.cyl(0.003, 0.003, 0.04, 6, NOIR, { y: 0.007, rx: PI / 2 });
  amNavire(m, { L, W, H, ym: H + 0.04, zm: -0.08, zl: 0.0 });
}
function pirate(m) {
  const { g, w, C, A } = m, L = 0.6, W = 0.13, H = 0.05;
  coque(g, L, W, H, peinture(0x4a3a30, true, [ROUILLE, 0x2a2420, 0x6a5040]), 0x2a2420, 0x6a5a44, 0.47);
  g.box(0.08, 0.06, 0.09, 0xc8c0a8, { y: H, z: -0.18 }); g.box(0.07, 0.03, 0.06, ROUILLE, { y: H + 0.06, z: -0.17 });
  w.box(0.072, 0.01, 0.004, 0xffd080, { y: H + 0.075, z: -0.139 });
  g.seg([0, H, 0.02], [0, H + 0.24, 0.02], 0.003, 0x5a4030); g.seg([0, H + 0.12, 0.02], [0.0, H + 0.05, 0.2], 0.002, 0x5a4030);
  g.box(0.002, 0.05, 0.08, NOIR, { y: H + 0.18, z: -0.02 }); g.box(0.0025, 0.016, 0.016, BLANC, { y: H + 0.2, z: -0.02 }); g.box(0.0025, 0.004, 0.03, BLANC, { y: H + 0.19, z: -0.02, rx: 0.7 }); // le pavillon noir
  g.box(0.0025, 0.008, 0.08, C, { y: H + 0.172, z: -0.02 });
  g.box(0.05, 0.02, 0.12, 0xd8d0b8, { x: 0.035, y: H, z: 0.1, ry: 0.1 }); // l'esquif
  for (let k = 0; k < 4; k++) g.cyl(0.012, 0.012, 0.022, 6, [0x3a6fd8, 0xd8433a, 0x5a5a5a, 0x3a6fd8][k], { x: -0.04, y: H, z: 0.04 + k * 0.03 });
  const T = m.piece('tourelle', [0, H, 0.2]); T.g.box(0.02, 0.02, 0.02, NOIR); T.g.cyl(0.004, 0.004, 0.06, 6, NOIR, { y: 0.012, rx: PI / 2 });
  amNavire(m, { L, W, H, ym: H + 0.09, zm: -0.17, zl: 0.05 });
}
function envahisseur(m) {
  const { g, w, C, A } = m, L = 1.0, W = 0.22, H = 0.06, sombre = 0x2c2a33, coqueC = peinture(0x3a3642, A.has('camouflage'), [0x1a1a22, 0x4a3a4a, 0x2a2a30]);
  const pts = [[-W / 2, -L / 2], [W / 2, -L / 2], [W * 0.56, -L * 0.1], [W * 0.3, L * 0.42], [-W * 0.3, L * 0.42], [-W * 0.56, -L * 0.1]];
  g.add(plaque(pts, 0.035), NOIR, { y: -0.035 }); g.add(plaque(pts, H), coqueC); g.add(plaque(pts.map(([x, z]) => [x * 0.86, z * 0.95]), 0.004), sombre, { y: H });
  for (const s of [-1, 1]) w.box(0.004, 0.006, L * 0.7, ROUGE, { x: s * W * 0.53, y: H * 0.55, z: -0.08, ry: -s * 0.12 });
  g.add(plaque([[0, -0.3], [0.17, -0.22], [0, 0.06]], 0.02), sombre, { y: H + 0.01, rz: PI / 2, x: 0.01 });
  w.box(0.022, 0.012, 0.004, ROUGE, { y: H + 0.12, z: -0.05 }); w.box(0.022, 0.012, 0.004, ROUGE, { y: H + 0.08, z: -0.0 });
  g.box(0.12, 0.004, 0.1, C, { y: H + 0.004, z: -0.36 });
  g.add(plaque([[-0.06, 0.38], [0.06, 0.38], [0.04, 0.44], [-0.04, 0.44]], 0.01), sombre, { y: H - 0.01 });
  for (const z of [0.22, -0.28]) { const T = m.piece('tourelle', [0, H, z]); T.g.add(plaque([[-0.03, -0.03], [0.03, -0.03], [0, 0.04]], 0.022), sombre); for (const s of [-1, 1]) T.g.cyl(0.004, 0.004, 0.08, 6, NOIR, { x: s * 0.01, y: 0.012, z: 0.02, rx: PI / 2 }); T.w.box(0.01, 0.004, 0.004, ROUGE, { y: 0.023, z: 0.02 }); }
  amNavire(m, { L, W, H, ym: H + 0.17, zm: -0.12, zl: 0.0 });
}
function envahisseurAvion(m) {
  const { g, w, C } = m, sombre = peinture(0x34303c, m.A.has('camouflage'), [0x1a1a22, 0x4a3a4a, 0x2a2a30]);
  g.add(plaque([[0, 0.16], [0.14, -0.1], [0.05, -0.06], [0, -0.1], [-0.05, -0.06], [-0.14, -0.1]], 0.012), sombre);
  for (const s of [-1, 1]) { g.box(0.016, 0.02, 0.18, 0x24222a, { x: s * 0.06, y: -0.004, z: -0.06 }); g.add(plaque([[0, -0.12], [0.05, -0.15], [0.05, -0.16], [0, -0.15]], 0.003), C, { x: s * 0.06, y: 0.016, rz: PI / 2 }); w.box(0.012, 0.012, 0.004, ROUGE, { x: s * 0.06, y: 0.0, z: -0.152 }); }
  w.ball(0.018, ROUGE, { y: 0.012, z: 0.05, sz: 2, sy: 0.6 }, 1);
  for (const s of [-1, 1]) w.box(0.004, 0.003, 0.14, ROUGE, { x: s * 0.07, y: 0.011, z: -0.02, ry: s * 0.55 });
  amAvion(m, { e: 0.12, y: 0.0, z: -0.02, nez: 0.15, queue: -0.1 });
}

/** Les modèles d'unités du contrat : leur type, et ce que le rendu doit savoir d'eux (navires : longueur L et largeur W). */
export const UNITES = {
  fantassin: { type: 'infanterie', f: m => soldat(m, 'classique') },
  fantassin_moderne: { type: 'infanterie', f: m => soldat(m, 'moderne') },
  robot_fantassin: { type: 'infanterie', f: m => soldat(m, 'robot'), robot: true },
  blinde: { type: 'vehicule', f: m => blinde(m, false) },
  blinde_moderne: { type: 'vehicule', f: m => blinde(m, true) },
  grand_robot: { type: 'vehicule', f: grandRobot, robot: true },
  chasseur: { type: 'aviation', f: m => chasseur(m, false) },
  helico: { type: 'aviation', f: helico, helico: true },
  chasseur_moderne: { type: 'aviation', f: m => chasseur(m, true) },
  drone_aerien: { type: 'aviation', f: droneAerien, drone: true },
  fregate: { type: 'navire', f: fregate, L: 0.85, W: 0.13 },
  transport: { type: 'navire', f: transport, L: 0.9, W: 0.2 },
  destroyer: { type: 'navire', f: destroyer, L: 1.1, W: 0.14 },
  drone_naval: { type: 'navire', f: droneNaval, L: 0.4, W: 0.08 },
  // celles d'Armes.js (e : l'échelle ; tir : le projectile, si ce n'est pas celui de leur type)
  lancemissiles: { type: 'vehicule', arme: true, e: 0.34, tir: 'missile' },
  charem: { type: 'vehicule', arme: true, e: 0.38, tir: 'rail' },
  chien: { type: 'infanterie', arme: true, e: 0.3, robot: true },
  essaim: { type: 'aviation', arme: true, e: 0.42, drone: true, tir: 'traceur' },
  sousmarin: { type: 'navire', arme: true, e: 0.8, L: 1.03, W: 0.16, tir: 'missile' },
  porteavions: { type: 'navire', arme: true, e: 0.8, L: 1.23, W: 0.4, tir: 'missile' },
  pirate: { type: 'navire', f: pirate, L: 0.6, W: 0.13 },
  envahisseur: { type: 'navire', f: envahisseur, L: 1.0, W: 0.22 },
  envahisseur_avion: { type: 'aviation', f: envahisseurAvion },
};
/** La peinture de fond d'un modèle, teintée par le camp. */
function fond(id, C) {
  const t = UNITES[id].type;
  if (id === 'robot_fantassin') return ACIER;
  if (t === 'infanterie') return mix(C, OLIVE, 0.45);
  if (t === 'vehicule') return mix(C, id === 'blinde' ? OLIVE : 0x6a6e5a, 0.45);
  if (t === 'aviation') return mix(C, id === 'drone_aerien' ? 0xc8ccd0 : GRIS, 0.6);
  return mix(C, GRIS_MARINE, 0.75);
}
/** Combien d'améliorations existent pour un type : une arme est à son niveau 3 quand elle les a toutes. */
const TOUTES = { infanterie: 1, vehicule: 5, aviation: 3, navire: 5 };
/** Une arme d'Armes.js à l'échelle des unités : ses pièces portent leur propre mouvement (move, voir Armes.js). */
function modeleArme(id, C, n) {
  const { e, type } = UNITES[id], A = arme(id, 1 + Math.floor(2 * Math.min(1, n / TOUTES[type])), C, true), parts = [];
  for (const { g, n, move } of [A, ...A.parts]) for (const [G, vitre] of [[g, false], [n, true]]) if (!G.empty) parts.push({ geo: G.build().scale(e, e, e), vitre, nom: null, pivot: [0, 0, 0], move: move && ((t, o, a = {}) => { move(t, o, a); for (const i of [12, 13, 14]) o.elements[i] *= e; return o; }) });
  return { parts };
}
/** Le modèle d'une unité (id de UNITES) aux couleurs du camp, avec ses améliorations. */
export function modeleUnite(id, C = 0x3a6ea5, ameliorations = []) {
  if (UNITES[id].arme) return modeleArme(id, C, ameliorations.length);
  const A = new Set(ameliorations), m = nouveau(C, A, fond(id, C), UNITES[id].type === 'navire' ? [0x5a6068, 0xb8bcc4, 0x3a3e44] : undefined);
  UNITES[id].f(m);
  return finir(m);
}

// ── Défenses posées ──────────────────────────────────────────
/** Une défense, en site de missiles : socle fixe selon le niveau (1 : dalle hexagonale balisée et groupe électrogène ; 2 : casemate de béton
 *  à bandeau aux couleurs du camp ; 3 : plate-forme blindée à deux étages, mât de capteurs ; version robotisée : socle blanc et anneau lumineux),
 *  et lanceur (pièce 'tourelle', tournée vers la cible) selon le type : tourelle automatique à canons rotatifs (anti-infanterie), rampes de
 *  missiles filoguidés (antichar), caissons de missiles sol-air dressés vers le ciel et radar (antiaérien), conteneurs de missiles antinavires. */
export function modeleDefense(type, niveau = 1, robot = false, C = 0x3a6ea5, ameliorations = []) {
  const A = new Set(ameliorations), n = Math.max(1, Math.min(3, niveau | 0)), m = nouveau(C, A, robot ? 0xe6eaee : mix(C, OLIVE, 0.62));
  const { g, w, P } = m, sombre = robot ? 0x4a5058 : mix(OLIVE, NOIR, 0.5), L = A.has('portee') ? 1.25 : 1, LUM = robot ? BLEU : 0x7ff0ff;
  const JAUNE = 0xe0b830, bord = mix(BETON, NOIR, 0.25);
  // ── le socle
  let y0;
  if (robot) {
    g.cyl(0.13, 0.15, 0.035, 6, 0xeef1f4); w.cyl(0.132, 0.132, 0.008, 6, BLEU, { y: 0.024 }); g.cyl(0.1, 0.12, 0.03, 6, 0xdfe3e8, { y: 0.035 });
    w.cyl(0.095, 0.095, 0.004, 6, BLEU, { y: 0.064 }); y0 = 0.066;
  } else if (n === 1) {
    g.cyl(0.13, 0.135, 0.012, 6, BETON); for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 6; g.box(0.13, 0.004, 0.008, k % 2 ? JAUNE : NOIR, { x: Math.sin(a) * 0.112, y: 0.012, z: Math.cos(a) * 0.112, ry: a }); }
    g.box(0.045, 0.03, 0.03, sombre, { x: -0.09, z: -0.06, ry: 0.5 }); w.box(0.012, 0.006, 0.002, 0x60ff80, { x: -0.085, y: 0.02, z: -0.044, ry: 0.5 }); // groupe électrogène et son voyant
    g.seg([-0.09, 0.005, -0.06], [0, 0.012, 0], 0.003, NOIR); y0 = 0.014;
  } else {
    const R0 = n === 3 ? 0.15 : 0.13;
    g.cyl(R0 - 0.015, R0, 0.05, 6, BETON); g.cyl(R0 - 0.014, R0 - 0.014, 0.012, 6, m.C, { y: 0.034 }); w.cyl(R0 - 0.012, R0 - 0.012, 0.004, 6, LUM, { y: 0.026 });
    g.cyl(R0 - 0.03, R0 - 0.015, 0.012, 6, bord, { y: 0.05 });
    g.box(0.03, 0.03, 0.004, 0x3a3e44, { x: 0, z: R0 - 0.012, ry: 0 }); // la porte blindée
    for (let k = 0; k < 3; k++) g.box(0.03, 0.006, 0.004, NOIR, { x: Math.sin(k * 2.1 + 1) * (R0 - 0.02), y: 0.015, z: Math.cos(k * 2.1 + 1) * (R0 - 0.02), ry: k * 2.1 + 1 }); // les ouïes
    y0 = 0.062;
    if (n === 3) {
      g.cyl(0.085, 0.1, 0.022, 6, mix(BETON, BLANC, 0.2), { y: y0 }); w.cyl(0.086, 0.086, 0.004, 6, LUM, { y: y0 + 0.012 });
      for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; g.box(0.06, 0.04, 0.012, sombre, { x: Math.sin(a) * 0.14, z: Math.cos(a) * 0.14, ry: a, rx: -0.25 }); } // les plaques de blindage
      g.seg([0.1, y0, -0.06], [0.1, y0 + 0.13, -0.06], 0.003, 0x8a8f99); g.ball(0.012, BLANC, { x: 0.1, y: y0 + 0.135, z: -0.06 }, 1); w.ball(0.004, ROUGE, { x: 0.1, y: y0 + 0.152, z: -0.06 }); // le mât de capteurs
      y0 += 0.022;
    }
  }
  g.cyl(0.05, 0.055, 0.008, 12, sombre, { y: y0 }); y0 += 0.008; // la couronne d'orientation
  const T = m.piece('tourelle', [0, y0, 0]), tg = T.g, tw = T.w;
  const coque = robot ? 0xe8ecf0 : P, ogive = robot ? 0xf4f6f8 : BLANC;
  /** Un caisson de missiles : nc × nr alvéoles, de profondeur l, dressé de e radians, posé au-dessus du pivot à la hauteur h (avant : +z). */
  const caisson = (x, h, z, nc, nr, l, e, c = coque) => {
    const r = 0.011, W = nc * r * 2.3 + 0.008, H = nr * r * 2.3 + 0.008, q = { x, y: h, z, rx: PI / 2 - e };
    tg.box(W, l, H, c, q); tg.box(W + 0.004, 0.004, H + 0.004, sombre, { ...q, sy: 1 }); // le caisson et son cadre arrière
    const ce = Math.cos(e), se = Math.sin(e), fy = h + se * l, fz = z + ce * l;
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) {
      const dx = (i - (nc - 1) / 2) * r * 2.3, dv = (j - (nr - 1) / 2) * r * 2.3;
      const px = x + dx, py = fy + dv * ce, pz = fz - dv * se;
      tg.cyl(r * 0.85, r * 0.85, 0.004, 8, j === 0 && i === 0 && !robot ? m.C : ogive, { x: px, y: py, z: pz, rx: PI / 2 - e }); // les opercules
    }
    tw.box(W * 0.8, 0.004, 0.003, LUM, { x, y: h + H / 2 * ce + 0.002, z: z - H / 2 * se + 0.01, rx: PI / 2 - e }); // le liseré lumineux
  };
  const berceau = (W, h) => { for (const s of [-1, 1]) tg.box(0.008, h, 0.04, sombre, { x: s * W / 2, z: -0.01 }); }; // les flasques du berceau
  if (type === 'antiaerien') {
    tg.box(0.08, 0.025, 0.07, coque); tg.box(0.06, 0.006, 0.05, sombre, { y: 0.025 });
    if (robot) { berceau(0.11, 0.05); for (const s of [-1, 1]) caisson(s * 0.04, 0.04, -0.03, 2, 3, 0.1 * L, 0.85); }
    else if (n === 1) { berceau(0.07, 0.045); caisson(0, 0.04, -0.03, 2, 2, 0.09 * L, 0.75); }
    else if (n === 2) { berceau(0.09, 0.05); caisson(0, 0.045, -0.035, 3, 2, 0.1 * L, 0.8); }
    else { berceau(0.12, 0.05); for (const s of [-1, 1]) caisson(s * 0.035, 0.045, -0.035, 2, 3, 0.11 * L, 0.85); }
    if (n >= 2 || robot) { const p = radar(m, -0.09, y0 + 0.01, -0.08, 0.03, robot ? 0xeef1f4 : ACIER); p.g.box(0.004, 0.02, 0.004, NOIR, { y: -0.004 }); }
  } else if (type === 'antinavire') {
    tg.box(0.1, 0.02, 0.1, coque, { z: -0.01 }); berceau(0.1, 0.035);
    const nb = robot ? 4 : n === 1 ? 2 : n === 2 ? 4 : 6, cols = nb <= 2 ? 2 : nb === 4 ? 2 : 3, rows = nb / cols, e = 0.35, l = (robot ? 0.2 : 0.17 + n * 0.015) * L;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i - (cols - 1) / 2) * 0.03, h = 0.03 + j * 0.028, z = -0.06;
      tg.cyl(0.013, 0.013, l, 10, coque, { x, y: h, z, rx: PI / 2 - e }); // le conteneur, à l'oblique
      tg.cyl(0.0145, 0.0145, 0.006, 10, sombre, { x, y: h, z, rx: PI / 2 - e }); tg.cyl(0.0145, 0.0145, 0.006, 10, sombre, { x: x, y: h + Math.sin(e) * l * 0.6, z: z + Math.cos(e) * l * 0.6, rx: PI / 2 - e });
      tg.cyl(0.011, 0.011, 0.004, 10, robot ? BLEU : j === rows - 1 ? m.C : ogive, { x, y: h + Math.sin(e) * l, z: z + Math.cos(e) * l, rx: PI / 2 - e });
    }
    tg.box(0.025, 0.03, 0.03, sombre, { x: 0.055, y: 0.02, z: 0.03 }); tw.box(0.012, 0.008, 0.002, ROUGE, { x: 0.055, y: 0.035, z: 0.046 }); // le poste de visée
  } else if (type === 'antichar') {
    if (n === 1 && !robot) {
      for (let k = 0; k < 3; k++) { const a = k * 2.094; tg.seg([0, 0.035, 0], [Math.sin(a) * 0.05, -0.006, Math.cos(a) * 0.05 - 0.01], 0.003, sombre); } // le trépied
      tg.cyl(0.011, 0.011, 0.11 * L, 10, coque, { y: 0.04, z: -0.05, rx: PI / 2 - 0.08 }); tg.cyl(0.009, 0.009, 0.004, 10, ogive, { y: 0.049, z: 0.06 * L, rx: PI / 2 - 0.08 });
      tg.box(0.02, 0.018, 0.03, sombre, { x: 0.02, y: 0.035, z: -0.01 }); tw.box(0.008, 0.008, 0.002, ROUGE, { x: 0.02, y: 0.044, z: 0.006 }); // la lunette
    } else {
      const k = robot || n === 3 ? 2 : 1;
      tg.add(plaque([[-0.045, -0.05], [0.045, -0.05], [0.04, 0.035], [0.015, 0.055], [-0.015, 0.055], [-0.04, 0.035]], 0.04), coque);
      tg.box(0.07, 0.006, 0.07, sombre, { y: 0.04, z: -0.005 });
      for (const s of [-1, 1]) for (let j = 0; j < k; j++) { const x = s * 0.052, h = 0.012 + j * 0.022;
        tg.box(0.02, 0.02, 0.1 * L, sombre, { x, y: h, z: 0.0 }); tg.cyl(0.007, 0.007, 0.004, 8, ogive, { x: x - 0.004, y: h + 0.01, z: 0.05 * L, rx: PI / 2 }); tg.cyl(0.007, 0.007, 0.004, 8, ogive, { x: x + 0.004, y: h + 0.01, z: 0.05 * L, rx: PI / 2 }); }
      tg.ball(0.016, sombre, { y: 0.05, z: 0.03 }, 1); tw.cyl(0.008, 0.008, 0.004, 10, robot ? BLEU : ROUGE, { y: 0.05, z: 0.045, rx: PI / 2 }); // la boule de visée
    }
  } else {
    const r = robot ? 0.045 : n === 1 ? 0.03 : 0.04, ng = robot || n === 3 ? 2 : 1;
    tg.ball(r, coque, { y: r * 0.7, sy: 0.75 }, 1); tg.cyl(r * 1.05, r * 1.1, 0.01, 10, sombre);
    for (let i = 0; i < ng; i++) { const x = ng === 1 ? 0 : (i - 0.5) * r * 1.4;
      tg.cyl(0.011, 0.011, 0.03, 8, sombre, { x, y: r * 0.6, z: r * 0.5, rx: PI / 2 });
      for (let k = 0; k < 6; k++) tg.cyl(0.0025, 0.0025, 0.05 * L, 4, NOIR, { x: x + Math.cos(k) * 0.006, y: r * 0.6 + Math.sin(k) * 0.006, z: r * 0.5 + 0.03, rx: PI / 2 }); } // les canons rotatifs
    tw.box(r * 0.9, 0.006, 0.003, robot ? BLEU : ROUGE, { y: r * 1.05, z: r * 0.75 }); // l'œil du capteur
    if (n >= 2 && !robot) { tg.box(0.006, 0.03, 0.05, sombre, { x: -r - 0.006, y: 0.004 }); tg.box(0.006, 0.03, 0.05, sombre, { x: r + 0.006, y: 0.004 }); }
    if (n === 3 || robot) { tg.box(0.03, 0.025, 0.035, sombre, { y: 0.004, z: -r - 0.01 }); } // la réserve de munitions
  }
  // ── les améliorations, visibles
  if (A.has('blindage')) for (const s of [-1, 1]) tg.box(0.008, 0.035, 0.07, sombre, { x: s * 0.065, y: 0.004, rz: s * 0.15 });
  if (A.has('radar') && !(type === 'antiaerien' && (n >= 2 || robot))) radar(m, 0.1, y0 - 0.008, -0.07, 0.025);
  if (A.has('missiles') && type === 'antiinfanterie') caisson(0.06, 0.03, -0.03, 1, 2, 0.05, 0.6);
  if (A.has('camouflage')) g.add(plaque([[-0.15, -0.11], [0.13, -0.15], [0.15, 0.11], [-0.11, 0.15]], 0.003), peinture(0x4a5a30, true), { y: y0 - 0.004 });
  if (A.has('moteur')) { g.box(0.05, 0.035, 0.04, sombre, { x: -0.1, z: 0.08 }); w.cyl(0.004, 0.004, 0.006, 6, FEU, { x: -0.1, y: 0.035, z: 0.08 }); }
  if (A.has('portee')) { g.seg([0.09, 0, 0.09], [0.09, 0.17, 0.09], 0.0015, NOIR); w.ball(0.004, ROUGE, { x: 0.09, y: 0.172, z: 0.09 }); }
  return finir(m);
}

// ── Décors du mode : épave, mât, quai, extras de la base ────
/** Une épave calcinée (coque cassée en deux). */
export function modeleEpave() {
  const g = new Geo(), pts = [[-0.06, -0.3], [0.06, -0.3], [0.06, 0.1], [0, 0.3], [-0.06, 0.1]];
  g.add(plaque(pts, 0.06), peinture(0x3a3230, true, [0x1e1a18, 0x5a3a2a, 0x2a2624]), { y: -0.03 });
  g.box(0.08, 0.05, 0.1, 0x2a2624, { y: 0.03, z: -0.12, rx: 0.2 }); g.seg([0, 0.03, 0.0], [0.03, 0.15, -0.04], 0.004, 0x1e1a18);
  g.add(plaque([[-0.06, -0.15], [0.06, -0.15], [0.06, 0.02], [-0.06, 0.02]], 0.05), 0x2e2826, { x: 0.02, y: -0.06, z: -0.4, rx: -0.5, ry: 0.4 });
  return finir({ g, w: new Geo(), pieces: [] });
}
/** Un mât et son drapeau aux couleurs du camp (pièce 'drapeau', qui flotte), de hauteur h. */
export function modeleDrapeau(C, h = 0.32) {
  const m = nouveau(C, new Set(), C); m.g.cyl(0.004, 0.006, h, 6, BLANC); m.g.ball(0.007, 0xd8c040, { y: h });
  const p = m.piece('drapeau', [0, h - 0.01, 0]); p.g.box(0.002, 0.05, 0.08, C, { y: -0.05, z: 0.04 }); p.g.box(0.0025, 0.012, 0.08, BLANC, { y: -0.031, z: 0.04 });
  return finir(m);
}
/** Le quai militaire (le long de +z, de 0 à L) : appontement sur pieux, bittes, grue, lampadaires, guérite. */
export function modeleQuai(C, L = 1.3) {
  const m = nouveau(C, new Set(), BETON), { g, w } = m;
  g.box(0.12, 0.03, L, BETON, { y: 0.01, z: L / 2 }); g.box(0.124, 0.006, L, mix(BETON, NOIR, 0.3), { y: 0.0, z: L / 2 });
  for (let z = 0.1; z < L; z += 0.2) for (const s of [-1, 1]) { g.cyl(0.008, 0.008, 0.06, 6, 0x4a4540, { x: s * 0.055, y: -0.05, z }); g.cyl(0.006, 0.007, 0.014, 6, NOIR, { x: s * 0.052, y: 0.04, z: z + 0.1 }); }
  for (const s of [-1, 1]) g.box(0.004, 0.004, L, 0xd8c040, { x: s * 0.058, y: 0.04, z: L / 2 });
  for (const z of [0.35, 0.95]) { g.cyl(0.003, 0.004, 0.09, 4, ACIER, { x: 0.05, y: 0.04, z }); w.box(0.02, 0.006, 0.01, 0xfff0c0, { x: 0.042, y: 0.13, z }); }
  g.box(0.04, 0.05, 0.04, BLANC, { x: -0.03, y: 0.04, z: 0.08 }); w.box(0.042, 0.012, 0.042, 0xfff0c8, { x: -0.03, y: 0.07, z: 0.08 }); g.box(0.05, 0.006, 0.05, C, { x: -0.03, y: 0.09, z: 0.08 });
  g.box(0.03, 0.03, 0.03, 0xd8c040, { x: 0.02, y: 0.04, z: L * 0.65 }); g.cyl(0.006, 0.008, 0.16, 6, 0xd8c040, { x: 0.02, y: 0.07, z: L * 0.65 }); g.seg([0.02, 0.23, L * 0.65], [-0.12, 0.26, L * 0.62], 0.004, 0xd8c040);
  return finir(m);
}
/** Le commandement (niveau 4) : un bunker de béton à antennes, une tour radar à treillis et son antenne qui tourne (pièce 'radar'). */
export function modeleCommandement(C) {
  const m = nouveau(C, new Set(), BETON), { g, w } = m;
  g.box(0.24, 0.06, 0.16, BETON, { x: -0.03 }); g.box(0.25, 0.012, 0.17, mix(BETON, NOIR, 0.2), { x: -0.03, y: 0.06 }); g.box(0.1, 0.03, 0.08, BETON, { x: -0.06, y: 0.072 });
  w.box(0.18, 0.012, 0.162, 0xfff0c8, { x: -0.03, y: 0.03 }); g.box(0.05, 0.035, 0.004, 0x3a3e44, { x: -0.03, z: 0.081 });
  for (const x of [-0.12, 0.0]) g.seg([x, 0.072, -0.04], [x, 0.2, -0.04], 0.0015, NOIR);
  g.truss([0.12, 0, 0], [0.12, 0.26, 0], 0.05, 0x8a8f99, 0.003); g.box(0.07, 0.01, 0.07, 0x5a5f68, { x: 0.12, y: 0.26 });
  g.box(0.05, 0.005, 0.005, C, { x: 0.12, y: 0.24, z: 0.026 });
  const p = m.piece('radar', [0.12, 0.27, 0]); p.g.cyl(0.006, 0.008, 0.03, 6, NOIR); p.g.add(new THREE.SphereGeometry(0.07, 12, 6, 0, PI * 2, 0, 0.9), BLANC, { y: 0.04, rx: PI / 2 + 0.3, sy: 0.4 }); p.g.box(0.004, 0.004, 0.06, NOIR, { y: 0.04, z: 0.02 });
  w.ball(0.006, ROUGE, { x: 0.12, y: 0.272, z: 0.035 });
  return finir(m);
}
/** Le laboratoire de robotique (niveau 5) : halle blanche à bandeau lumineux, coupole, portique où se monte un grand robot. */
export function modeleLaboratoire(C) {
  const m = nouveau(C, new Set(), BLANC), { g, w } = m;
  g.box(0.2, 0.07, 0.14, 0xeef0f2, { x: -0.04 }); w.box(0.202, 0.012, 0.142, BLEU, { x: -0.04, y: 0.05 }); g.box(0.21, 0.008, 0.15, C, { x: -0.04, y: 0.07 });
  g.add(new THREE.SphereGeometry(0.05, 12, 6, 0, PI * 2, 0, PI / 2), 0xdfe6ee, { x: -0.08, y: 0.078 }); w.box(0.06, 0.02, 0.004, VERRE, { x: 0.0, y: 0.02, z: 0.071 });
  for (const s of [-1, 1]) g.box(0.01, 0.2, 0.01, 0xd8c040, { x: 0.13 + s * 0.05, z: 0.0 }); g.box(0.12, 0.012, 0.02, 0xd8c040, { x: 0.13, y: 0.2 });
  g.box(0.04, 0.05, 0.04, 0x5a5f68, { x: 0.13, y: 0.08 }); g.ball(0.02, 0x4a5058, { x: 0.13, y: 0.15 }, 1); for (const s of [-1, 1]) g.box(0.012, 0.08, 0.014, 0x5a5f68, { x: 0.13 + s * 0.015, y: 0.0 });
  w.ball(0.006, BLEU, { x: 0.13, y: 0.155, z: 0.018 });
  return finir(m);
}
/** Une défense côtière de la base (niveau 4) : la batterie antinavire de niveau 3 (casemate, conteneurs de missiles : pièce 'tourelle'). */
export const modeleBatterie = (C) => modeleDefense('antinavire', 3, false, C);
/** Un cratère d'obus : cuvette sombre et bourrelet de terre. */
export function modeleCratere() {
  const g = new Geo(); g.cyl(0.11, 0.12, 0.006, 10, 0x6a5a48); g.cyl(0.08, 0.09, 0.008, 10, 0x2a2420); g.cyl(0.04, 0.05, 0.009, 8, 0x1a1614);
  return finir({ g, w: new Geo(), pieces: [] });
}

// ── Le quartier « base militaire » (dessiné dans la case par Quartiers.js) ─────────────────
/** Les places de la base, en coordonnées du quartier (avant : +z) : Militaire.js y pose ses unités et ses extras. */
export const PLAN_BASE = {
  place: [0, 0.02], helipad: [0, 0.42], drapeau: [0.2, 0.22], commandement: [-0.34, 0.42], laboratoire: [0.34, 0.42],
  piste: { z: -0.4, x0: -0.8, x1: 0.8 }, abris: [[-0.36, -0.62], [0.36, -0.62]], garage: [[0.32, 0.06], [0.42, 0.06], [0.52, 0.06]], ronde: 0.66,
};
/** Le quartier de la base militaire au niveau n (1 : caserne, 2 : + hangars de blindés et piste d'essai, 3 : + aérodrome avec piste,
 *  abris d'avions, tour de contrôle et héliport). O : les outils de Quartiers.js (Y0, box, arbre, lamp, floodlight, anime, taille, passant, camion). */
export function dessinBase(m, n, rng, O) {
  const { Y0, box, arbre, lamp, floodlight } = O, b = m.body, KAKI = 0x6a6e4a, TOIT = 0x4a5a3a, ASPH = 0x55575c;
  const bande = (x0, z0, x1, z1, w, c, y = Y0) => b.box(Math.hypot(x1 - x0, z1 - z0), 0.004, w, c, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: Math.atan2(-(z1 - z0), x1 - x0) });
  // la clôture, la ronde (chemin de patrouille), l'entrée et ses miradors
  const R = PLAN_BASE.ronde, coin = k => { const a = (60 * k - 30) * PI / 180; return [Math.cos(a), Math.sin(a)]; };
  for (let k = 0; k < 6; k++) { const [a, c] = coin(k), [d, e] = coin(k + 1); bande(a * R, c * R, d * R, e * R, 0.07, 0x7a7466);
    for (let j = 0; j < 8; j++) { const t = j / 8, x = (a + (d - a) * t) * 0.82, z = (c + (e - c) * t) * 0.82; if (k === 1 && Math.abs(x) < 0.08) continue; b.box(0.006, 0.05, 0.006, 0x8a8f99, { x, y: Y0, z }); }
    b.seg([a * 0.82, Y0 + 0.045, c * 0.82], [d * 0.82, Y0 + 0.045, e * 0.82], 0.0015, 0x9a9fa8); b.seg([a * 0.82, Y0 + 0.025, c * 0.82], [d * 0.82, Y0 + 0.025, e * 0.82], 0.0015, 0x9a9fa8); }
  box(m, 0.05, 0.05, 0.05, 0xd8d4c8, 0.1, 0.72); b.box(0.06, 0.006, 0.06, 0x8a2a24, { x: 0.1, y: Y0 + 0.05, z: 0.72 }); b.box(0.12, 0.006, 0.008, 0xd84030, { x: -0.03, y: Y0 + 0.035, z: 0.74 }); // la guérite et la barrière
  for (const k of [3, 5]) { const [a, c] = coin(k), x = a * 0.78, z = c * 0.78; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.005, 0.16, 0.005, 0x6a5a48, { x: x + i * 0.018, y: Y0, z: z + j * 0.018 }); b.box(0.05, 0.03, 0.05, 0x7a6a52, { x, y: Y0 + 0.16, z }); b.roof(0.06, 0.06, 0.02, TOIT, { x, y: Y0 + 0.19, z }); m.win.box(0.01, 0.008, 0.01, 0xfff0c0, { x, y: Y0 + 0.2, z }); }
  // la place d'armes, ses lignes, le mât (le drapeau du camp : Militaire.js)
  const [px, pz] = PLAN_BASE.place; b.box(0.34, 0.004, 0.3, ASPH, { x: px, y: Y0, z: pz }); for (let k = 0; k < 5; k++) b.box(0.3, 0.002, 0.004, 0xe8e4dc, { x: px, y: Y0 + 0.004, z: pz - 0.12 + k * 0.06 });
  // les casernements (deux longs bâtiments) et le mess
  for (const [x, z] of [[-0.38, -0.1], [-0.38, 0.12]]) { b.box(0.26, 0.05, 0.1, 0xc8c2a8, { x, y: Y0, z }); b.roof(0.28, 0.12, 0.035, TOIT, { x, y: Y0 + 0.05, z }); m.win.box(0.22, 0.012, 0.102, 0xfff0c8, { x, y: Y0 + 0.025, z }); for (let j = 0; j < 4; j++) b.box(0.012, 0.024, 0.004, 0x4a4540, { x: x - 0.09 + j * 0.06, y: Y0, z: z + 0.051 }); }
  box(m, 0.12, 0.045, 0.08, 0xd8d0b8, -0.12, 0.3); b.box(0.13, 0.008, 0.09, 0x6a6e78, { x: -0.12, y: Y0 + 0.045, z: 0.3 }); m.win.box(0.1, 0.012, 0.082, 0xfff0c8, { x: -0.12, y: Y0 + 0.022, z: 0.3 });
  // les deux places réservées au commandement (niveau 4) et au laboratoire (niveau 5) : dalles de béton marquées
  for (const [x, z] of [PLAN_BASE.commandement, PLAN_BASE.laboratoire]) { b.box(0.28, 0.006, 0.22, 0xb8b4aa, { x, y: Y0, z }); for (const s of [-1, 1]) b.box(0.28, 0.002, 0.006, 0xd8c040, { x, y: Y0 + 0.006, z: z + s * 0.1 }); }
  for (const [x, z] of [[-0.55, 0.3], [0.55, 0.3], [-0.2, 0.5], [0.2, 0.55]]) arbre(m, x, z, 'moderne', rng, 1.1);
  lamp(m, 0.2, 0.3, Y0, 0.1); lamp(m, -0.25, 0.25, Y0, 0.1);
  // côté droit : niveau 1, tentes et dépôt ; niveau 2+, deux hangars de blindés et le parc
  if (n === 1) { for (const [x, z] of [[0.3, -0.12], [0.45, -0.12], [0.3, 0.1], [0.45, 0.1]]) { b.box(0.1, 0.03, 0.08, 0x7a7a52, { x, y: Y0, z }); b.roof(0.11, 0.09, 0.03, 0x6a6a44, { x, y: Y0 + 0.03, z }); } for (let k = 0; k < 4; k++) O.box(m, 0.04, 0.03, 0.04, 0x7a5a3a, 0.52, -0.3 + k * 0.05); }
  else {
    for (const z of [-0.16, 0.04]) { b.box(0.24, 0.09, 0.16, 0x8a8e7a, { x: 0.42, y: Y0, z: z - 0.02 }); b.box(0.25, 0.012, 0.17, 0x5a5e50, { x: 0.42, y: Y0 + 0.09, z: z - 0.02 }); b.box(0.004, 0.07, 0.12, 0x4a4d44, { x: 0.298, y: Y0, z: z - 0.02 }); b.box(0.004, 0.012, 0.12, 0xd8c040, { x: 0.297, y: Y0 + 0.072, z: z - 0.02 }); }
    b.box(0.08, 0.004, 0.3, ASPH, { x: 0.25, y: Y0, z: -0.06 }); floodlight(m, 0.27, 0.2, Y0, 0.16);
  }
  // le fond : terrain d'entraînement (niveaux 1 et 2 : parcours du combattant, stand de tir ; niveau 2 : piste d'essai des blindés),
  // niveau 3 : l'aérodrome (piste, abris d'avions, tour de contrôle, héliport)
  if (n < 3) {
    b.box(1.0, 0.003, 0.26, 0x9a8a62, { x: 0, y: Y0, z: -0.42 });
    for (let k = 0; k < 6; k++) b.box(0.012, 0.025 + (k % 2) * 0.02, 0.1, 0x7a5a3a, { x: -0.36 + k * 0.08, y: Y0, z: -0.4 });
    b.truss([-0.02, Y0, -0.48], [-0.02, Y0 + 0.08, -0.48], 0.04, 0x6a5a48, 0.003);
    for (let k = 0; k < 4; k++) { b.box(0.004, 0.04, 0.03, 0xe8e4dc, { x: 0.2 + k * 0.08, y: Y0, z: -0.52 }); b.cyl(0.01, 0.01, 0.005, 8, 0xd8433a, { x: 0.2 + k * 0.08, y: Y0 + 0.03, z: -0.515, rx: PI / 2 }); }
    b.box(0.4, 0.02, 0.02, 0x8a7a5a, { x: 0.32, y: Y0, z: -0.3 });
    if (n === 2) { for (let k = 0; k < 24; k++) { const a = k / 24 * PI * 2; b.box(0.06, 0.003, 0.03, 0x6a5a44, { x: Math.cos(a) * 0.5, y: Y0 + 0.003, z: -0.42 + Math.sin(a) * 0.17, ry: -a + PI / 2 }); } }
  } else {
    const { z, x0, x1 } = PLAN_BASE.piste;
    b.box(x1 - x0, 0.005, 0.15, 0x3a3d44, { x: 0, y: Y0, z }); for (let k = 0; k < 10; k++) b.box(0.07, 0.002, 0.008, 0xf4f4f0, { x: x0 + 0.12 + k * 0.155, y: Y0 + 0.005, z });
    for (const s of [-1, 1]) { b.box(x1 - x0, 0.002, 0.004, 0xf4f4f0, { x: 0, y: Y0 + 0.005, z: z + s * 0.068 }); for (let k = 0; k < 4; k++) b.box(0.05, 0.002, 0.01, 0xf4f4f0, { x: s * (x1 - 0.06), y: Y0 + 0.005, z: z - 0.045 + k * 0.03 }); }
    for (let k = 0; k < 12; k++) m.win.box(0.01, 0.006, 0.01, k % 2 ? 0x60ff80 : 0xfff0c0, { x: x0 + 0.04 + k * 0.138, y: Y0 + 0.005, z: z + (k % 2 ? 0.08 : -0.08) });
    for (const [x, zz] of PLAN_BASE.abris) { O.box(m, 0.2, 0.003, 0.14, 0x5a5c60, x, zz + 0.06); b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 12, 1, false, -PI / 2, PI).translate(0, 0.08, 0), 0x7a7e6a, { x, y: Y0, z: zz - 0.02, rx: PI / 2 }); } // abris cintrés, ouverts vers la piste
    b.box(0.06, 0.004, 0.12, 0x5a5c60, { x: 0, y: Y0, z: -0.27 });
    b.cyl(0.025, 0.03, 0.22, 8, 0xe8e6e0, { x: 0.62, y: Y0, z: -0.2 }); m.win.cyl(0.045, 0.04, 0.035, 8, 0x9fdcea, { x: 0.62, y: Y0 + 0.22, z: -0.2 }); b.cyl(0.05, 0.05, 0.01, 8, 0x5a5a62, { x: 0.62, y: Y0 + 0.255, z: -0.2 });
    const [hx, hz] = PLAN_BASE.helipad; b.cyl(0.085, 0.085, 0.006, 16, 0x5a5c60, { x: hx, y: Y0, z: hz }); b.cyl(0.07, 0.07, 0.007, 16, 0xf0ece4, { x: hx, y: Y0, z: hz }); b.cyl(0.064, 0.064, 0.008, 16, 0x5a5c60, { x: hx, y: Y0, z: hz });
    for (const [w, d, x, zz] of [[0.012, 0.07, hx - 0.025, hz], [0.012, 0.07, hx + 0.025, hz], [0.05, 0.012, hx, hz]]) b.box(w, 0.002, d, 0xf0ece4, { x, y: Y0 + 0.008, z: zz });
  }
}

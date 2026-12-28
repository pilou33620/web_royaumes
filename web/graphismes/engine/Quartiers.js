// ─────────────────────────────────────────────────────────────
//  Quartiers à la Civilization VI, pour chaque époque (Gaule → moderne) : une case qui rassemble, en miniature, des bâtiments déjà
//  dessinés par le moteur (Empire.js, models.js, InstallationsEnergie.js, InstallationsEau.js), sur un sol à la couleur du quartier,
//  avec ce que le quartier a en propre (canal, barrage, piste, stade, bassins, gradins…). Inscrits au catalogue : `${époque}_q_${quartier}`.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { MODELS, Geo, vehicleGeo, nouveauModele as M, geoDe, lamp, bench, camion, parking, floodlight, passant, auto, trajet, tour6, immeuble, house, tour, roofProps, STYLE, PAL, det, trumeaux } from './models.js';
import { CATALOG, CATEGORIES, demiLargeurRoute, BORDURE_ROUTE } from './Buildings.js';
import { REFAITS, KIT } from './Empire.js';
import { ENERGIE } from './InstallationsEnergie.js';
import { EAU } from './InstallationsEau.js';
import './Epoques.js'; // (les bâtiments des époques passées doivent être inscrits avant)
import { feuillage } from './shared.js';
import { dessinAgricole, solAgricole } from './Agricole.js';
import { dessinBase } from './ModelesMilitaires.js';
import { construirePasse, solPasse, DECORS_PASSE } from './QuartiersPasse.js';
import { INDE } from './QuartiersInde.js';
import { OTTOMAN, MAGHREB, palmier } from './QuartiersOrient.js';

const XVIII = ['ancien', 'lumieres', 'empire', 'industrie'];
export const Y0 = 0.022; // le dessus du sol du quartier
/** L'échelle des gens, véhicules et trains autour des bâtiments, qui sont posés en miniature (≈ 0,35 de leur taille) dans la case. */
export const MOB = 0.4;
const PALS = {
  gaulois: { sol: 0x9a8a5e, pave: 0x8a7a52, pierre: 0x9a948a, bois: 0x7a5a3a, toit: 0xc8a860, mur: 0xd8c8a0, eau: 0x4f8fb0, feuille: 0x5e8a3a },
  romain: { sol: 0xcdbf9e, pave: 0xe0d6c0, pierre: 0xe8e0cc, bois: 0x8a6a48, toit: 0xb5523a, mur: 0xf0e8d8, eau: 0x4f9fc0, feuille: 0x4a6e34 },
  xviii: { sol: 0xb9ae95, pave: 0xa8a29a, pierre: 0xd8ceb8, bois: 0x7a5a3a, toit: 0x5a6070, mur: 0xe6dcc4, eau: 0x4f98c0, feuille: 0x6a9a44 },
  industrie: { sol: 0xa89f8c, pave: 0x8e8a86, pierre: 0xb08a70, bois: 0x6a4a32, toit: 0x4f5560, mur: 0xc08a6a, eau: 0x4a8ab0, feuille: 0x5e8a3e },
  inde: { sol: 0xc8a878, pave: 0xdcc49a, pierre: 0xd8b48c, bois: 0x7a5236, toit: 0xb8553c, mur: 0xf0e2c4, eau: 0x3f9a9a, feuille: 0x5f8a34 },
  ottoman: { sol: 0xb8a884, pave: 0xc8bda4, pierre: 0xe0d6c0, bois: 0x6a4226, toit: 0xb8553a, mur: 0xf2e8d4, eau: 0x4aa0b8, feuille: 0x5a8a3a },
  maghreb: { sol: 0xd6bc8c, pave: 0xdcc8a0, pierre: 0xe8dcc0, bois: 0x6a4226, toit: 0xe2bc8c, mur: 0xf8f4ea, eau: 0x4aa0b8, feuille: 0x6a8a3a },
  moderne: { sol: 0xa3a29c, pave: 0xd2cfc8, pierre: 0xc8c6c0, bois: 0x8a6a4a, toit: 0x5a5a62, mur: 0xeceae6, eau: 0x3fa6d8, feuille: 0x6ab04a },
};
export const palDe = ep => PALS[ep] || PALS.xviii;
const kitStyle = ep => KIT.style(ep === 'moderne' ? 'industrie' : ep); // (le kit d'Empire.js n'a pas de style moderne)

// ── Incrustation d'un modèle en miniature dans un autre ───────
const _v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** Une géométrie construite (BufferGeometry à couleurs) → Geo. */
function versGeo(buf) {
  const b = buf.index ? buf.toNonIndexed() : buf, g = new Geo(), P = b.attributes.position.array, N = b.attributes.normal?.array, C = b.attributes.color?.array;
  for (let i = 0; i < P.length; i++) { g.pos.push(P[i]); g.nor.push(N ? N[i] : 0); g.col.push(C ? C[i] : 0.8); }
  return g;
}
function copier(dst, src, Mx, Nx) {
  const p = src.pos, n = src.nor, c = src.col;
  for (let i = 0; i < p.length; i += 3) {
    _v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(Mx); dst.pos.push(_v.x, _v.y, _v.z);
    _v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(Nx).normalize(); dst.nor.push(_v.x, _v.y, _v.z);
    dst.col.push(c[i], c[i + 1], c[i + 2]);
  }
}
/** Pose le modèle src dans m, en (x, z), à l'échelle s, tourné de ry : corps, fenêtres, lueurs, pièces animées et fumées. */
export function incruster(m, src, x, z, s, ry = 0, y = Y0) {
  const Mx = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s));
  const Nx = new THREE.Matrix3().getNormalMatrix(Mx);
  for (const k of ['body', 'win', 'neon']) { const g = src[k]; if (g && !(g instanceof Geo && g.empty)) copier(m[k], g instanceof Geo ? g : versGeo(g), Mx, Nx); }
  for (const n of [1, 2]) if (src['d' + n]) for (const k of ['body', 'win']) copier(det(m, n)[k], src['d' + n][k], Mx, Nx); // (ses détails de près)
  for (const p of src.parts || []) {
    const tmp = new THREE.Matrix4(), r = new THREE.Matrix4();
    m.parts.push({ id: 'q' + m.parts.length, geo: p.geo, glow: p.glow, pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o, vent = 0.4) => {
      let L; const sp = p.speed === 'wind' ? 2 + vent * 14 : p.speed === 'windfast' ? 0.6 + vent * 6 : p.speed || 0; // (comme Buildings.update : les pales suivent le vent)
      if (p.move) L = p.move(t, tmp);
      else { L = tmp.makeTranslation(p.pivot[0], p.pivot[1], p.pivot[2]); const a = t * sp; L.multiply(p.axis === 'z' ? r.makeRotationZ(a) : p.axis === 'x' ? r.makeRotationX(a) : r.makeRotationY(a)); }
      return o.multiplyMatrices(Mx, L);
    } });
  }
  for (const em of src.emitters || []) { _v.set(em.x, em.y, em.z).applyMatrix4(Mx); m.emitters.push({ ...em, x: _v.x, y: _v.y, z: _v.z, rate: em.rate * 0.3, type: ['steam', 'smoke', 'dark'].includes(em.type) ? em.type + '_q' : em.type }); } // (des fumées à l'échelle des miniatures)
  m.height = Math.max(m.height, y + (src.height || 0.5) * s);
}

/** Le modèle d'une clé : 'forge' (de l'époque), 'industrie:cathedrale' (d'une autre époque), 'm:usine' (moderne), 'e:barrage' (énergie), 'w:chateau' (eau). */
export function modeleDe(cle, ep, rng, k, couleur) {
  const [pre, nom] = cle.includes(':') ? cle.split(':') : [ep, cle];
  if (pre === 'e') return ENERGIE[nom](rng);
  if (pre === 'w') return EAU[nom](rng);
  const id = pre === 'm' ? nom : `${pre}_${nom}`;
  if (!MODELS[id]) throw new Error(`Quartiers : modèle inconnu ${id}`);
  const v = k % (CATALOG[id]?.variants || 1);
  return couleur && REFAITS[pre]?.[nom] ? REFAITS[pre][nom](rng, v, couleur) : MODELS[id](rng, v);
}

/** Les bâtiments modernes à l'échelle de la démo ('n:immeuble', 'n:maison', 'n:gratteciel') : dessinés en place, pas en miniature
 *  (les tours vitrées de la démo, moins hautes, pour ne pas écraser les autres quartiers). */
function natif(m, nom, x, z, ry, rng, k, grand) {
  if (nom === 'immeuble') return immeuble(m, x, z, ry, rng, Y0, k % 5, 0.6); // moins haut que les tours du centre-ville
  if (nom === 'gratteciel') return tour(m, x, z, Y0, rng, 0.15 + rng() * 0.03, grand ? 0.6 + rng() * 0.25 : 0.45 + rng() * 0.15); // les tours vitrées à bandeaux lumineux de la démo
  if (nom !== 'maison') throw new Error(`Quartiers : modèle natif inconnu ${nom}`);
  const tx = Math.cos(ry) * 0.13, tz = -Math.sin(ry) * 0.13; // deux maisons côte à côte, le long de la rue
  house(m, x + tx, z + tz, ry, rng, Y0); house(m, x - tx, z - tz, ry, rng, Y0);
}

/** Un petit bâtiment de remplissage, à l'échelle des miniatures : maison de l'époque (hutte ronde en Gaule, toit plat au moderne)
 *  ou entrepôt (zones industrielles, camps), une bande de fenêtres éclairées la nuit. */
function maisonnette(m, ep, x, z, ry, rng, entrepot, look = {}) { // look : { toit, h }
  const P = palDe(ep), w = 0.056 + rng() * 0.008, d = 0.045 + rng() * 0.006, h = (0.032 + rng() * 0.03) * (look.h || 1), t = { x, y: Y0, z, ry };
  if (entrepot) {
    m.body.box(w * 1.5, h * 0.8, d * 1.3, rng() < 0.5 ? P.mur : 0xa8a49c, t);
    if (ep === 'industrie' || ep === 'moderne') m.body.box(w * 1.5 + 0.008, 0.006, d * 1.3 + 0.008, P.toit, { ...t, y: Y0 + h * 0.8 });
    else m.body.roof(w * 1.5 + 0.01, d * 1.3 + 0.01, 0.03, P.toit, { ...t, y: Y0 + h * 0.8 }); // (halle ou longue maison : chaume, tuiles, ardoise)
    if (ep === 'industrie' && rng() < 0.4) m.body.cyl(0.008, 0.01, 0.12, 6, 0x8a4a3a, { x: x + 0.03, y: Y0, z });
    if (ep === 'industrie' || ep === 'moderne') { // de près : porte de quai, son linteau et son butoir (niveau 1) ; bardage à nervures et lanterneaux (niveau 2)
      const W = w * 1.5, D = d * 1.3, H = h * 0.8, a = det(m, 1).body, b = det(m, 2).body, o = (lx, lz) => ({ ...t, x: x + Math.cos(ry) * lx + Math.sin(ry) * lz, z: z - Math.sin(ry) * lx + Math.cos(ry) * lz });
      a.box(0.03, Math.min(0.028, H - 0.006), 0.005, 0x6a6f78, o(-W * 0.2, D / 2 + 0.0015)); a.box(0.036, 0.004, 0.01, 0xe8c040, { ...o(-W * 0.2, D / 2 + 0.004), y: Y0 + Math.min(0.028, H - 0.006) }); a.box(0.034, 0.006, 0.008, 0x3d3a44, o(-W * 0.2, D / 2 + 0.006));
      trumeaux(b, t, W, D, 0, H, 0xb8bcc4, 0.022, 1, 0.002);
      for (const lx of [-0.25, 0.25]) b.box(0.014, 0.006, 0.014, 0xcfe8f4, { ...o(W * lx, 0), y: Y0 + H + 0.006 });
    }
    return;
  }
  if (ep === 'moderne') { // un petit immeuble à toit plat, un bandeau de fenêtres par étage, plus haut vers le centre
    const r = Math.hypot(x, z), W = 0.1 + rng() * 0.02, D = 0.08 + rng() * 0.015, n = (r < 0.45 ? 4 : r < 0.62 ? 3 : 2) + Math.floor(rng() * 2), H = n * 0.032 + 0.01, T = { x, y: Y0, z, ry };
    const verre = rng() < 0.5, c = (rx, rz) => ({ ...T, x: x + Math.cos(ry) * rx + Math.sin(ry) * rz, z: z - Math.sin(ry) * rx + Math.cos(ry) * rz }); // comme les tours de la démo
    m.body.box(W, H, D, verre ? 0xcfe3ee : 0xf2f2f4, T);
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.006, H, 0.006, verre ? 0xeef4f8 : 0xd6dae2, c(cx * W / 2, cz * D / 2)); // poteaux d'angle
    m.body.box(W + 0.008, 0.014, D + 0.008, 0xe4e8ee, { ...T, y: Y0 + 0.004 });                                                       // socle
    for (let k = 0; k < n; k++) m.win.box(W + 0.003, 0.014, D + 0.003, 0xfff0c8, { ...T, y: Y0 + 0.022 + k * 0.032 });                // bandeaux lumineux sur tout le tour
    m.body.box(W * 0.75, 0.02, D * 0.75, verre ? 0xb7d3e2 : 0xe9e9ee, { ...T, y: Y0 + H });                                           // couronnement
    m.roofs.push({ x, y: Y0 + H + 0.02, z, w: W * 0.7, d: D * 0.7, ry, small: true });
    const a = det(m, 1); // de près : un appui sous chaque bandeau, la porte vitrée et son auvent (niveau 1) ; des trumeaux (niveau 2)
    for (let k = 0; k < n; k++) a.body.box(W + 0.012, 0.003, D + 0.012, 0xdedad2, { ...T, y: Y0 + 0.019 + k * 0.032 });
    a.win.box(0.02, 0.02, 0.004, 0xfff0c8, c(0, D / 2 + 0.003)); a.body.box(0.003, 0.02, 0.007, 0x4a4f58, c(0, D / 2 + 0.003)); a.body.box(0.036, 0.003, 0.018, 0x4a4f58, { ...c(0, D / 2 + 0.009), y: Y0 + 0.02 });
    trumeaux(det(m, 2).body, T, W, D, 0.019, 0.022 + (n - 1) * 0.032 + 0.016, verre ? 0xdce8ee : 0xe4e6ea, 0.045, 4, 0.003);
    return;
  }
  if (ep === 'gaulois') { m.body.cyl(w * 0.45, w * 0.5, h * 0.7, 8, P.mur, t); m.body.cone(w * 0.6, w * 0.75, 8, P.toit, { ...t, y: Y0 + h * 0.7 }); return; }
  const teinte = (c, k) => new THREE.Color(c).offsetHSL((rng() - 0.5) * 0.04, (rng() - 0.5) * 0.1, (rng() - 0.5) * k).getHex(); // des voisines, pas des jumelles
  m.body.box(w, h, d, teinte(P.mur, 0.12), t);
  if (ep === 'ancien') { m.body.roof(w + 0.012, d + 0.012, 0.045, teinte(look.toit ?? 0x9a5236, 0.12), { ...t, y: Y0 + h }); m.body.box(w + 0.002, 0.004, d + 0.002, 0x5b3a1e, { ...t, y: Y0 + h * 0.5 }); } // 1700 : tuiles brunes, toit pentu, sablière de colombage
  else m.body.roof(w + 0.01, d + 0.01, 0.035, teinte(look.toit ?? P.toit, 0.12), { ...t, y: Y0 + h });
  m.win.box(w * 0.7, 0.008, d + 0.003, 0xffe2a8, { ...t, y: Y0 + h * 0.55 });
  m.body.box(0.01, 0.016, d + 0.004, 0x5b3a1e, t); // la porte
  if (ep !== 'moderne' && rng() < 0.6) m.body.box(0.008, 0.03, 0.008, ep === 'romain' ? P.pierre : 0x8a4a3a, { x: x + Math.cos(ry) * w * 0.3, y: Y0 + h, z: z - Math.sin(ry) * w * 0.3 });
}
/** La distance « hexagonale » du milieu de la case : celle de l'apothème le plus proche (le bord du sol d'un quartier est à 0,78). */
const hexN = (x, z) => Math.max(Math.abs(x), Math.abs(0.5 * x + 0.866 * z), Math.abs(0.5 * x - 0.866 * z));
/** Distance d'un point à un segment. */
const dSeg = (x, z, [[x0, z0], [x1, z1]]) => { const dx = x1 - x0, dz = z1 - z0, k = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - x0 - dx * k, z - z0 - dz * k); };
const REMPLIT = ['bief', 'amenee', 'fourTuiles', 'drapeaux', 'mats', 'gardes']; // les décors qui laissent la place à des petits bâtiments autour
const pres = (...c) => (x, z) => c.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
/** Les décors qui gardent une zone pour eux (x, z → réservé) : on remplit autour. */
export const ZONES = {
  bief: (x, z) => Math.abs(x - XR) < 0.2 && Math.abs(z) < 0.6, // (le bief des moulins et ses quais)
  amenee: (x, z) => (Math.abs(x - XR) < 0.2 && Math.abs(z) < 0.6) || (x < XR && Math.abs(z) < 0.12),
  menhirs: pres([0, 0.5, 0.22]), autel: pres([0, 0.5, 0.12]), parking: pres([0, 0.62, 0.26], [0, -0.62, 0.26]), manege: pres([0, -0.55, 0.16]),
  fontaineRomaine: (x, z) => Math.abs(x) < 0.22 && Math.abs(z - 0.55) < 0.14, canal: (x, z) => Math.abs(z) < 0.27, barrage: (x, z) => Math.abs(x) < 0.3,
  arcadesPierre: (x, z) => Math.abs(z + 0.2) < 0.08, conduiteBois: (x, z) => Math.abs(z + 0.1) < 0.05 || pres([-0.35, 0.12, 0.16], [0.35, 0.05, 0.1])(x, z),
  bains: (x, z) => z > 0.04 && Math.abs(x) < 0.4, bassinThermes: (x, z) => z > 0.24 && Math.abs(x) < 0.36,
  baseModerne: pres([0.45, 0.28, 0.22], [0, -0.55, 0.22], [-0.45, 0.28, 0.2], [0.42, -0.32, 0.17]),
};

// ── Petits décors dessinés ici ───────────────────────────────
const box = (m, w, h, d, c, x, z, y = Y0, ry = 0) => m.body.box(w, h, d, c, { x, y, z, ry });
const arc = (m, rt, rb, h, a0, da, c, t) => m.body.add(new THREE.CylinderGeometry(rt, rb, h, 16, 1, false, a0, da).translate(0, h / 2, 0), c, t);
export function arbre(m, x, z, ep, rng, s = 1) {
  s *= 0.55; // (à l'échelle des bâtiments en miniature)
  const P = palDe(ep);
  if (ep === 'romain' && rng() < 0.6) { m.body.cyl(0.006, 0.008, 0.03 * s, 4, 0x6a4a2e, { x, y: Y0, z }); m.body.cone(0.03 * s, 0.17 * s, 6, 0x3e5e30, { x, y: Y0 + 0.02 * s, z }); return; } // cyprès
  if (ep === 'maghreb' && rng() < 0.7) return void palmier(m.body, x, z, 0.17 * s);
  if (ep === 'inde' && rng() < 0.45) { m.body.cyl(0.006 * s, 0.01 * s, 0.17 * s, 5, 0x8a6a48, { x, y: Y0, z }); for (let k = 0; k < 6; k++) m.body.cone(0.014 * s, 0.085 * s, 3, k % 2 ? 0x5a8a36 : 0x6f9a3e, { x, y: Y0 + 0.17 * s, z, ry: k * 1.047, rz: 1.95 }); return; } // palmier
  m.body.cyl(0.007 * s, 0.01 * s, 0.06 * s, 4, 0x7a5236, { x, y: Y0, z });
  const [c, k] = feuillage(rng.pick ? rng.pick([P.feuille, 0x7fa83c, 0x5a8a36]) : P.feuille, x, z); // le feuillage suit la saison, comme la végétation de la carte
  m.body.ball(0.055 * s * k, c, { x, y: Y0 + 0.09 * s, z });
}
/** Le long d'une rue : une lumière de l'époque et un arbre. */
export function garnirRue(m, ep, x, z) {
  if (ep === 'moderne') lamp(m, x, z, Y0, 0.08);
  else { kitStyle(ep); if (ep === 'gaulois' || ep === 'romain') KIT.torche(m, x, z, 0.045); else KIT.lanterne(m, x, z, 0.06); }
}
/** Un emplacement libre : arbre et lumière de l'époque. */
function garnir(m, x, z, ep, rng) {
  arbre(m, x - 0.05, z, ep, rng, 1.3);
  if (ep === 'moderne') { lamp(m, x + 0.07, z + 0.02, Y0, 0.09); return; }
  kitStyle(ep);
  if (ep === 'gaulois' || ep === 'romain') KIT.torche(m, x + 0.07, z + 0.03, 0.05); else KIT.lanterne(m, x + 0.07, z + 0.03, 0.065);
  m.body.box(0.04, 0.003, 0.04, palDe(ep).pave, { x: x + 0.07, y: Y0, z: z + 0.03 });
}
function eau(m, w, d, x, z, ep, y = Y0 - 0.006, ry = 0) { m.body.box(w, 0.01, d, palDe(ep).eau, { x, y, z, ry }); }
function menhirs(m, ep, cx = 0, cz = 0, r = 0.2, n = 7) { for (let k = 0; k < n; k++) { const a = k / n * 6.283; box(m, 0.03, 0.09 + (k % 3) * 0.02, 0.022, 0x8f8a80, cx + Math.sin(a) * r, cz + Math.cos(a) * r, Y0, a); } }
/** Gradins en demi-cercle, ouverts vers +z (théâtre, lieu d'assemblée). */
function gradins(m, ep, x, z, r, n, c) { for (let k = 0; k < n; k++) arc(m, r - k * 0.03, r - k * 0.03, 0.02 * (n - k), Math.PI / 2, Math.PI, k % 2 ? c : new THREE.Color(c).multiplyScalar(0.9).getHex(), { x, y: Y0, z }); box(m, r * 1.4, 0.012, r * 0.5, palDe(ep).pave, x, z + r * 0.35); }
/** Bâtiment à portique (bibliothèque, basilique, ambassade antique). */
function portique(m, ep, x, z, w, d, h, ry = 0) {
  const P = palDe(ep), o = (a, b) => ({ x: x + a * Math.cos(ry) + b * Math.sin(ry), z: z - a * Math.sin(ry) + b * Math.cos(ry) });
  m.body.box(w + 0.04, 0.02, d + 0.04, P.pierre, { ...o(0, 0), y: Y0, ry });
  m.body.box(w * 0.8, h, d * 0.6, P.mur, { ...o(0, -d * 0.15), y: Y0 + 0.02, ry });
  for (let k = 0; k < 6; k++) m.body.cyl(0.008, 0.009, h, 6, 0xf4efe4, { ...o(-w / 2 + 0.02 + k * (w - 0.04) / 5, d / 2 - 0.02), y: Y0 + 0.02 });
  m.body.box(w, 0.015, d, P.pierre, { ...o(0, 0), y: Y0 + 0.02 + h, ry });
  m.body.roof(w, d, 0.05, P.toit, { ...o(0, 0), y: Y0 + 0.035 + h, ry: ry + Math.PI / 2 });
  for (let k = 0; k < 3; k++) m.win.box(0.02, h * 0.4, 0.004, 0xffe0a0, { ...o(-w * 0.25 + k * w * 0.25, d * 0.15 + 0.001), y: Y0 + 0.03, ry });
}
/** Arcades d'aqueduc le long de x. */
function arcades(m, ep, z, n = 7, h = 0.24, c = palDe(ep).pierre, bois = false) {
  const L = 1.5, dx = L / n;
  for (let k = 0; k <= n; k++) box(m, bois ? 0.016 : 0.04, h, bois ? 0.016 : 0.06, c, -L / 2 + k * dx, z);
  if (!bois) for (let k = 0; k < n; k++) arc(m, dx / 2 - 0.02, dx / 2 - 0.02, 0.06, 0, Math.PI, c, { x: -L / 2 + (k + 0.5) * dx, y: Y0 + h - 0.06, z, rx: Math.PI / 2 });
  box(m, L + 0.04, 0.03, 0.07, c, 0, z, Y0 + h); eau(m, L, 0.03, 0, z, ep, Y0 + h + 0.026);
}
const XR = -0.45; // l'axe du bief des quartiers à moulins
/** Un bief de moulin fermé dans la case (1700 à 1816) : bassin à quais de pierre, vanne à chaque bout, roseaux et canards ; l'eau ne sort pas du quartier. */
function bief(m, ep, ouvert = false) {
  const P = palDe(ep), L = 0.96;
  box(m, 0.16, 0.01, L, P.eau, XR, 0, Y0 - 0.008);
  for (const d of [-0.095, 0.095]) for (const [z, l] of ouvert && d < 0 ? [[-(L + 0.06) / 4 - 0.035, (L + 0.06) / 2 - 0.07], [(L + 0.06) / 4 + 0.035, (L + 0.06) / 2 - 0.07]] : [[0, L + 0.06]]) box(m, 0.03, 0.02, l, P.pierre, XR + d, z, Y0 - 0.006); // (ouvert : le quai ouest s'ouvre sur le canal d'amenée)
  for (const s of [-1, 1]) { box(m, 0.22, 0.03, 0.03, P.pierre, XR, s * (L / 2 + 0.015), Y0 - 0.006); box(m, 0.14, 0.05, 0.012, 0x6a4a30, XR, s * (L / 2 - 0.01), Y0 - 0.004); } // murs et vannes de bois
  for (const [x, z] of [[XR - 0.07, -0.38], [XR + 0.07, 0.4]]) for (let k = 0; k < 4; k++) m.body.box(0.004, 0.04 + k * 0.006, 0.004, 0x6a8a3a, { x: x + k * 0.008, y: Y0, z: z + (k % 2) * 0.01 });
  anime(m, geoDe(g => { for (let k = 0; k < 2; k++) { g.box(0.012, 0.01, 0.02, k ? 0x8a6a4a : 0xf4f1ea, { z: -k * 0.035 }); g.box(0.007, 0.008, 0.007, 0x3a6a4a, { y: 0.008, z: -k * 0.035 + 0.012 }); } }), [[XR - 0.02, 0.4], [XR - 0.02, -0.4]], 0.02, {}, 0, Y0 - 0.004);
}
/** Le bief ouvert sur un canal d'amenée qui sort de la case par le milieu du bord ouest (−x) et va jusqu'au milieu de la case voisine, où passe
 *  la rivière (Rivers : du milieu d'un bord au milieu d'un autre, par le centre) : le quartier est tourné vers elle (ROT_EAU). */
export const ROT_EAU = -Math.PI / 2; // l'angle du canal dans le modèle : rotation = atan2(dx, dz) vers la case de la rivière − ROT_EAU
function amenee(m, ep) {
  const P = palDe(ep), x0 = XR - 0.08, x1 = -1.62;
  bief(m, ep, true);
  box(m, x0 - x1, 0.01, 0.1, P.eau, (x0 + x1) / 2, 0, Y0 - 0.008);
  for (const s of [-1, 1]) box(m, x0 - x1, 0.018, 0.026, P.pierre, (x0 + x1) / 2, s * 0.063, Y0 - 0.006);
  box(m, 0.05, 0.01, 0.17, P.bois, -0.62, 0, Y0 + 0.01); box(m, 0.012, 0.05, 0.13, 0x6a4a30, -1.1, 0, Y0 - 0.004); // une passerelle, la vanne de prise d'eau
}
function canal(m, ep) {
  const P = palDe(ep), berge = ep === 'moderne' ? 0xc8c4bc : ep === 'romain' ? P.pierre : 0xb8ab90;
  eau(m, 1.74, 0.26, 0, 0, ep, Y0 - 0.004);
  for (const s of [-1, 1]) box(m, 1.74, 0.03, 0.05, berge, 0, s * 0.155, Y0 - 0.005);
  if (ep !== 'romain') for (const x of [-0.25, 0.25]) { box(m, 0.02, 0.04, 0.27, ep === 'moderne' ? 0x8a9aaa : 0x8a6a48, x, 0, Y0 - 0.004); box(m, 0.05, 0.012, 0.36, P.pave, x, 0, Y0 + 0.056); } // écluse : portes et passerelles
  const bateau = ep === 'moderne' ? geoDe(g => { g.box(0.09, 0.03, 0.4, 0x2a3a5a); g.box(0.08, 0.04, 0.07, 0xf0ece4, { y: 0.03, z: -0.15 }); g.box(0.08, 0.02, 0.24, 0xc8442e, { y: 0.03, z: 0.04 }); })
    : (kitStyle(ep), KIT.navire(ep === 'romain' ? 'galere' : 'chaloupe'));
  anime(m, taille(bateau, ep === 'moderne' ? 1 : 0.7), [[-0.72, 0.03], [0.72, 0.03]], 0.04, {}, 0, Y0 - 0.004); // le bateau passe l'écluse
  if (ep !== 'moderne') for (let k = 0; k < 5; k++) arbre(m, -0.7 + k * 0.35, 0.22, ep, () => 0.9, 0.9); // arbres de halage
}
function barrage(m, ep) {
  const P = palDe(ep), mur = ep === 'romain' ? P.pierre : 0xa8a090;
  eau(m, 0.34, 0.8, 0, -0.42, ep, Y0 + 0.07); eau(m, 0.3, 0.8, 0, 0.42, ep, Y0 - 0.004);
  for (const s of [-1, 1]) { box(m, 0.05, 0.1, 0.8, 0x8a8070, s * 0.19, -0.42); box(m, 0.04, 0.03, 0.8, mur, s * 0.17, 0.42, Y0 - 0.005); }
  box(m, 0.5, 0.15, 0.08, mur, 0, -0.02); box(m, 0.5, 0.012, 0.1, P.pave, 0, -0.02, Y0 + 0.15);
  for (let k = 0; k < 3; k++) m.neon.box(0.04, 0.12, 0.012, 0xdff4ff, { x: -0.1 + k * 0.1, y: Y0 + 0.02, z: 0.025 }); // l'eau qui passe par les vannes
}
function bassin(m, ep, x, z, w, d) { const P = palDe(ep); box(m, w + 0.05, 0.02, d + 0.05, ep === 'moderne' ? 0xf0ece4 : P.pierre, x, z); m.body.box(w, 0.006, d, ep === 'moderne' ? 0x48c8e8 : P.eau, { x, y: Y0 + 0.016, z }); }
function stade(m) {
  // terrain de rugby : en-buts aux deux bouts, lignes d'essai, des 22 mètres et médiane, poteaux en H sur les lignes d'essai
  box(m, 0.62, 0.008, 0.4, 0x5ea84a, 0, 0); for (const x of [-0.285, 0.285]) box(m, 0.05, 0.0085, 0.4, 0x4f9a3e, x, 0);
  for (const x of [-0.26, -0.15, 0, 0.15, 0.26, -0.31, 0.31]) box(m, 0.006, 0.002, 0.4, 0xf4f4f0, x, 0, Y0 + 0.009);
  for (const z of [-0.2, 0.2]) box(m, 0.62, 0.002, 0.006, 0xf4f4f0, 0, z, Y0 + 0.009);
  for (const x of [-0.26, 0.26]) { for (const z of [-0.03, 0.03]) m.body.box(0.005, 0.14, 0.005, 0xf4f4f0, { x, y: Y0, z }); m.body.box(0.005, 0.005, 0.065, 0xf4f4f0, { x, y: Y0 + 0.04, z: 0 }); }
  for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283, x = Math.cos(a) * 0.48, z = Math.sin(a) * 0.34;
    for (let r = 0; r < 3; r++) m.body.box(0.12, 0.03 + r * 0.03 + (k % 3) * 0.001, 0.05, r % 2 ? 0xd8d4cc : [0x3a6fd8, 0xd8433a, 0xf2c94c][k % 3], { x: x * (1 + r * 0.08), y: Y0, z: z * (1 + r * 0.1), ry: -a + Math.PI / 2 }); }
  for (const [x, z] of [[-0.62, -0.42], [0.62, -0.42], [-0.62, 0.42], [0.62, 0.42]]) floodlight(m, x, z, Y0, 0.4);
}
const avionGeo = () => geoDe(g => {
    g.cyl(0.03, 0.03, 0.42, 8, 0xf2f2f4, { rx: Math.PI / 2 }); g.cone(0.03, 0.06, 8, 0xf2f2f4, { z: 0.21, rx: Math.PI / 2 });
    g.box(0.5, 0.008, 0.08, 0xdcdce4, { y: 0, z: 0.02 }); g.box(0.16, 0.006, 0.05, 0xdcdce4, { y: 0.01, z: -0.19 }); g.box(0.006, 0.07, 0.06, 0x2f5fa8, { y: 0.03, z: -0.19 });
    for (const sx of [-1, 1]) g.cyl(0.014, 0.014, 0.06, 8, 0x8a8f99, { x: sx * 0.12, y: -0.02, z: 0.04, rx: Math.PI / 2 });
});
function avion(m, x, z, ry, s = 1) { incruster(m, { body: avionGeo() }, x, z, s, ry, Y0 + 0.04); }
function hangar(m, x, z, w, d, c = 0xb8bcc6) { arc(m, w / 2, w / 2, d, -Math.PI / 2, Math.PI, c, { x, y: Y0, z, rz: 0, rx: Math.PI / 2 }); box(m, w, 0.004, d, 0x6a6e78, x, z); }
function drapeaux(m, ep, pts, couleurs) { kitStyle(ep); pts.forEach(([x, z], k) => KIT.drapeau(m, x, Y0, z, couleurs[k % couleurs.length], 0.2)); }
/** Des nageurs qui vont et viennent dans des bassins [x, z, demi-largeur, demi-profondeur]. */
/** Des soldats qui font la ronde. */
function patrouille(m, ep, r, n = 4) { for (let k = 0; k < n; k++) anime(m, soldatDe(ep), tour6(r), 0.03, { loop: true }, k * 4.5); }
function nageurs(m, bassins, n) {
  for (let k = 0; k < n; k++) { const [x, z, w, d] = bassins[k % bassins.length], f = 0.4 + k * 0.13, ph = k * 1.7;
    m.parts.push({ id: 'nageur' + k, geo: NAGEUR([0xd8433a, 0xf2c94c, 0x3a6fd8][k % 3]), pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => o.makeRotationY(Math.cos(t * f + ph) > 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(x + Math.sin(t * f + ph) * w * 0.8, Y0 + 0.018 + Math.sin(t * 3 + ph) * 0.002, z + ((k * 0.37) % 1 - 0.5) * d * 1.4) }); }
}
const ROY = '#2f5fa8', NATIONS = ['#c0392b', '#2a8a4a', '#e0b020', '#6a3aa8', '#f2f2f2', '#2a2a2a'];

/** Les décors propres à un quartier (dessinés avant les bâtiments). */
const CENTRAUX = ['bibliotheque', 'basilique', 'gradinsBois', 'assemblee', 'arene']; // les décors qui occupaient le milieu de la case
/** Un bus urbain à l'échelle des autos du quartier, nez vers +z : c la couleur de la ligne, L la longueur (au-delà de 0,15 : articulé, avec son soufflet). */
const bus = (c = 0x2f8fd0, L = 0.12) => geoDe(g => {
  const w = 0.03, art = L > 0.15;
  g.box(w, 0.034, L, 0xf4f4f0, { y: 0.004 }); g.box(w * 1.02, 0.01, L * 0.98, c, { y: 0.006 });   // caisse blanche, jupe à la couleur de la ligne
  g.box(w * 1.04, 0.012, L * 0.94, 0x2a3442, { y: 0.02 }); g.box(w * 0.96, 0.02, 0.004, 0x2a3442, { y: 0.014, z: L / 2 }); // vitrages, pare-brise
  g.box(w * 0.8, 0.006, L * 0.3, 0xd8dce2, { y: 0.038, z: -L * 0.2 }); g.box(w * 0.7, 0.006, 0.004, 0xffb020, { y: 0.03, z: L / 2 + 0.001 }); // clim, girouette
  if (art) g.box(w * 1.06, 0.03, 0.012, 0x3a3a40, { y: 0.006 });                                  // le soufflet
  for (const s of [-1, 1]) for (const z of art ? [L * 0.38, 0.03, -L * 0.38] : [L * 0.3, -L * 0.28]) g.box(0.004, 0.012, 0.014, 0x26242a, { x: s * w / 2, z });
});
/** La gare routière (quartier « transports »), dessinée à l'échelle des immeubles puis grossie de 1,25/0,46 (elle est posée en miniature
 *  dans son secteur) : façade vers +z (le carrefour). Le hall vitré, le grand auvent papillon blanc au-dessus des quais en épi, le totem bleu. */
function gareRoutiere(m) {
  const t = M(), B = (w, h, d, c, x, z, y = 0, ry = 0) => t.body.box(w, h, d, c, { x, y, z, ry }), BLEU = 0x2f8fd0, BLANC = 0xf6f6f2;
  B(0.4, 0.003, 0.32, 0xc9c4ba, 0, 0.0); B(0.38, 0.002, 0.14, 0x5a5c62, 0, 0.03, 0.003);              // le parvis, la chaussée des quais
  for (let k = 0; k < 4; k++) B(0.004, 0.001, 0.07, 0xf0ece4, -0.15 + k * 0.1, 0.0, 0.005, 0.4);     // le marquage des quais en épi
  B(0.3, 0.075, 0.1, 0xdfe6ec, 0, -0.12); t.win.box(0.302, 0.045, 0.102, 0xbfe2f2, { x: 0, y: 0.012, z: -0.12 }); // le hall vitré
  B(0.32, 0.01, 0.12, BLANC, 0, -0.12, 0.075); B(0.322, 0.012, 0.004, BLEU, 0, -0.06, 0.06);
  for (const s of [-1, 1]) B(0.24, 0.006, 0.09, BLANC, s * 0.11, 0.03, 0.085 + 0.012, s * -0.12);    // l'auvent papillon, en deux ailes relevées
  for (let k = 0; k < 4; k++) t.body.cyl(0.004, 0.005, 0.09, 6, 0xb8bcc6, { x: -0.18 + k * 0.12, y: 0, z: 0.05 });
  [0xd8433a, BLEU, 0x3fa86b].forEach((c, k) => incruster(t, { body: bus(c) }, -0.1 + k * 0.1, 0.0, 1, Math.PI + 0.4, 0.004)); // à quai, nez vers le hall
  t.parts.push({ id: 'busGare', geo: bus(0xf2b033), pivot: [0, 0, 0], axis: 'y', speed: 0, move: trajet([[0.2, -0.02], [0.2, 0.12], [0.05, 0.3]], 0.03, 0.004) }); // un bus qui part
  t.body.cyl(0.005, 0.005, 0.18, 6, 0xd8dce2, { x: 0.15, y: 0, z: 0.1 }); t.neon.box(0.05, 0.065, 0.008, BLEU, { x: 0.15, y: 0.15, z: 0.1 }); // le totem
  B(0.026, 0.016, 0.01, BLANC, 0.15, 0.104, 0.175);
  for (const [x, c] of [[-0.2, 0xf2c94c], [-0.15, 0xf2f0ea]]) incruster(t, { body: auto(c) }, x, 0.17, MOB, 0, 0.004);  // la dépose-minute
  for (const x of [-0.22, 0.12]) lamp(t, x, 0.12, 0, 0.1);
  for (let k = 0; k < 4; k++) t.parts.push({ id: 'voyageur' + k, geo: taille(passant([0xd8433a, 0x3a6fd8, 0xf2c94c, 0x2f3446][k]), MOB), pivot: [0, 0, 0], axis: 'y', speed: 0, move: trajet([[-0.12 + k * 0.05, -0.06], [-0.05 + k * 0.03, 0.2]], 0.02, 0.003) });
  incruster(m, t, 0, 0, 1.25 / 0.46, 0, 0); // (un peu plus grande que nature : le bâtiment phare du quartier)
}
/** Le parc relais (quartier « transports ») : un silo à étages ouverts plein de voitures, sa rampe hélicoïdale, l'enseigne P+R ;
 *  dessiné à l'échelle des immeubles, posé dans la couronne à l'échelle rs (0,42) de la base, façade vers +z. */
function parcRelais(m, rng) {
  const t = M(), B = (w, h, d, c, x, z, y = 0) => t.body.box(w, h, d, c, { x, y, z }), w = 0.26, d = 0.15, z0 = -0.06;
  B(0.34, 0.003, 0.3, 0xc9c4ba, 0, 0.0);
  for (let k = 0; k < 4; k++) {
    B(w, 0.008, d, 0xd6d2ca, 0, z0, k * 0.04); B(w + 0.004, 0.008, 0.004, 0x2f8fd0, 0, z0 + d / 2, k * 0.04 + 0.008); // les dalles, leur garde-corps bleu
    if (k < 3) for (let i = 0; i < 7; i++) for (const s of [-1, 1]) if (rng() < 0.75) B(0.024, 0.014, 0.04, [0xe0503a, 0x3a6fd8, 0xf2f0ea, 0xf2b033, 0x2f3446][Math.floor(rng() * 5)], -0.1 + i * 0.033, z0 + s * 0.04, k * 0.04 + 0.008);
  }
  for (const [x, z] of [[-w / 2, z0 - d / 2], [w / 2, z0 - d / 2], [-w / 2, z0 + d / 2], [w / 2, z0 + d / 2]]) B(0.01, 0.13, 0.01, 0xb8b4ac, x, z);
  t.body.cyl(0.05, 0.05, 0.13, 12, 0xb8b4ac, { x: w / 2 + 0.045, y: 0, z: z0 + 0.03 }); t.body.cyl(0.054, 0.054, 0.008, 12, 0x2f8fd0, { x: w / 2 + 0.045, y: 0.13, z: z0 + 0.03 }); // la rampe
  t.neon.box(0.06, 0.03, 0.006, 0x2f8fd0, { x: -0.08, y: 0.13, z: z0 + d / 2 + 0.004 }); B(0.03, 0.012, 0.007, 0xf6f6f2, -0.08, z0 + d / 2 + 0.004, 0.139);
  t.parts.push({ id: 'voiturePR', geo: taille(auto(0xf2f0ea), MOB), pivot: [0, 0, 0], axis: 'y', speed: 0, move: trajet([[0.06, z0 + d / 2 + 0.01], [0.06, 0.2]], 0.03, 0.004) });
  lamp(t, -0.15, 0.12, 0, 0.1); lamp(t, 0.15, 0.12, 0, 0.1);
  incruster(m, t, 0, 0, 1.3 / 0.42, 0, 0);
}
/** La gare (quartier « gare ») : la voie du jeu (Rails : ballast ±0,17, à 0,03 au-dessus du sol) entre par le milieu d'un côté, n'importe
 *  lequel, et le train (rames Kenney : hautes de 0,30 au-dessus des rails, larges de 0,21) s'arrête au milieu de la case. Tout est donc hors des six couloirs qui vont du
 *  milieu de la case au milieu des côtés : la halle hexagonale de verre et d'acier, haute de 0,36, sur six piliers arborescents aux coins,
 *  ses six quais en losange entre les couloirs ; dans les coins de la couronne, le bâtiment voyageurs et son parvis (coin 0), la station de
 *  taxis (coin 2), l'arrêt de bus et les vélos (coin 4) ; des arbres ailleurs (mode dense : des îlots). n : le niveau (étages, horloge, bureaux). */
const GARE = { halle: 0.6, couloir: 0.19, coins: pres(...[0, 1, 2, 3, 4, 5].map(k => [Math.sin(k * Math.PI / 3) * 0.7, Math.cos(k * Math.PI / 3) * 0.7, 0.17])) };
/** (x, z) est-il à moins de w de l'axe d'un des six couloirs (du milieu de la case au milieu d'un côté) ? */
const surVoie = (x, z, w) => [0, 1, 2, 3, 4, 5].some(k => { const a = (k + 0.5) * Math.PI / 3, s = Math.sin(a), c = Math.cos(a); return x * s + z * c > 0 && Math.abs(x * c - z * s) < w; });
function gare(m, rng, n = 3) {
  const H = 0.36, Rp = 0.5, Rt = 0.58, g = 0.115, hq = 0.024, ACIER = 0xeef1f4, VERRE = 0x9cc8de, BLEU = 0x2f5f9f, dense = STYLE.quartiers === 'dense';
  /** Un point du coin k (repère : +z vers le coin, à la distance z du milieu ; x de côté), et sa rotation. */
  const L = (k, x, z, y = Y0, ry = 0) => { const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a); return { x: x * c + z * s, y, z: -x * s + z * c, ry: a + ry }; };
  const xz = p => [p.x, p.z], lathe = (pts, c, geo = m.body) => geo.lathe([...pts, pts[0]], 6, c, { y: Y0 }); // (6 côtés : sommets vers les coins, comme la case)
  // les quais : losanges entre deux couloirs, à 0,115 de leur axe (rails à ±0,095, rames à ±0,106), plus hauts que les traverses (0,042)
  const u = [0.5, 0.866], nv = [-0.866, 0.5], s1 = Rp * 0.866 - 0.012, P1 = [g * nv[0] + s1 * u[0], g * nv[1] + s1 * u[1]], s0 = 2 * g * 0.866;
  const quai = new THREE.Shape([[0, 2 * g], P1, [0, Rp - 0.01], [-P1[0], P1[1]]].map(([x, z]) => new THREE.Vector2(x, -z)));
  for (let k = 0; k < 6; k++) {
    m.body.add(new THREE.ExtrudeGeometry(quai, { depth: hq, bevelEnabled: false }).rotateX(-Math.PI / 2), 0xd8d4cc, L(k, 0, 0));
    for (const o of [-1, 1]) { const sm = (s0 + s1) / 2 + 0.01, d = g + 0.008; m.body.box(0.006, 0.001, s1 - s0 - 0.03, 0xf2c230, L(k, o * (d * nv[0] + sm * u[0]), d * nv[1] + sm * u[1], Y0 + hq, o * Math.PI / 6)); } // la bande d'éveil jaune
    m.body.box(0.004, 0.05, 0.004, 0x5a5f68, L(k, 0, 0.27, Y0 + hq)); m.neon.box(0.036, 0.014, 0.006, 0xffb020, L(k, 0, 0.27, Y0 + hq + 0.044)); // le tableau des départs
    for (const z of [0.33, 0.38]) m.body.box(0.008, 0.006, 0.03, 0x6a6e78, L(k, 0, z, Y0 + hq));                                              // les bancs
    lamp(m, L(k, 0, 0.44).x, L(k, 0, 0.44).z, Y0 + hq, 0.07);                                                                                // (la nuit, sous la halle)
    anime(m, taille(passant([0xe0503a, 0x3a6fd8, 0xf2c94c, 0x6bbf59, 0xb48ce0, 0x2f3446][k]), MOB), [xz(L(k, 0.03, 0.24)), xz(L(k, -0.03, 0.46))], 0.012, {}, k * 2.5, Y0 + hq);
    // le pilier arborescent du coin : un fût, trois branches vers la toiture (deux le long des bords, au-dessus du gabarit du train ; une vers le milieu)
    const p = L(k, 0, Rp), b = (x, z) => { const q = L(k, x, z); return [q.x, Y0 + H, q.z]; };
    m.body.cyl(0.016, 0.02, 0.01, 6, 0xb8bcc6, p); m.body.cyl(0.007, 0.009, H * 0.72, 8, ACIER, p);
    for (const q of [b(0.11, Rp - 0.065), b(-0.11, Rp - 0.065), b(0, Rp - 0.14)]) m.body.seg([p.x, Y0 + H * 0.7, p.z], q, 0.004, ACIER, 6);
    for (const [r, a] of [[Rt, k * Math.PI / 3], [Rt * 0.866, (k + 0.5) * Math.PI / 3]]) m.body.seg([Math.sin(a) * r, Y0 + H + 0.013, Math.cos(a) * r], [Math.sin(a) * 0.17 * r / Rt, Y0 + H + 0.043, Math.cos(a) * 0.17 * r / Rt], 0.004, ACIER); // les nervures
  }
  // la toiture de verre qui monte vers l'oculus (on voit le train arrêté au milieu), sa rive d'acier éclairée la nuit
  lathe([[0.17, H + 0.03], [Rt, H], [Rt, H + 0.012], [0.17, H + 0.042]], VERRE);
  lathe([[Rt - 0.004, H - 0.01], [Rt + 0.008, H - 0.01], [Rt + 0.008, H + 0.016], [Rt - 0.004, H + 0.016]], ACIER);
  lathe([[Rt - 0.03, H - 0.012], [Rt - 0.004, H - 0.012], [Rt - 0.004, H - 0.008], [Rt - 0.03, H - 0.008]], 0xfff0c8, m.win);
  lathe([[0.15, H + 0.028], [0.175, H + 0.028], [0.175, H + 0.056], [0.15, H + 0.056]], ACIER);
  lathe([[0.176, H + 0.036], [0.18, H + 0.036], [0.18, H + 0.05], [0.176, H + 0.05]], BLEU);
  // coin 0 : le bâtiment voyageurs, façade vitrée vers la halle, son auvent, l'enseigne ; une horloge sur un mât (niveau 2), des bureaux (niveau 3)
  const h = 0.045 + 0.03 * n;
  m.body.box(0.3, 0.002, 0.24, PAVE_DENSE, L(0, 0, 0.7));
  m.body.box(0.22, h, 0.13, 0xe6e8ea, L(0, 0, 0.7)); m.win.box(0.2, h - 0.03, 0.004, 0xbfe2f2, L(0, 0, 0.633, Y0 + 0.008));
  for (let y = 0.045; y < h - 0.01; y += 0.03) m.body.box(0.222, 0.004, 0.132, 0xb8bcc6, L(0, 0, 0.7, Y0 + y));
  m.body.box(0.232, 0.008, 0.14, ACIER, L(0, 0, 0.7, Y0 + h)); m.body.box(0.26, 0.006, 0.05, ACIER, L(0, 0, 0.615, Y0 + 0.05));
  m.neon.box(0.1, 0.016, 0.004, 0x3fa0ff, L(0, 0, 0.633, Y0 + h - 0.022)); m.body.box(0.104, 0.02, 0.003, BLEU, L(0, 0, 0.6345, Y0 + h - 0.024));
  if (n >= 2) { const c = L(0, 0.14, 0.64); m.body.box(0.014, 0.2, 0.014, 0xd8dce2, c); m.body.box(0.03, 0.03, 0.03, ACIER, { ...c, y: Y0 + 0.2 }); m.win.box(0.022, 0.022, 0.032, 0xfff6e0, { ...c, y: Y0 + 0.204 }); m.win.box(0.032, 0.022, 0.022, 0xfff6e0, { ...c, y: Y0 + 0.204 }); }
  if (n >= 3) { const t = L(0, -0.02, 0.8); m.body.box(0.16, 0.16, 0.07, 0x8fb8d8, t); etages(m, repere(t.x, t.z, 0), 0.16, 0.07, 0.01, 0.16, 0xdff0ff); m.body.box(0.164, 0.008, 0.074, ACIER, { ...t, y: Y0 + 0.16 }); }
  for (const x of [-0.13, 0.13]) lamp(m, L(0, x, 0.79).x, L(0, x, 0.79).z, Y0, 0.07);
  for (let i = 0; i < 2; i++) anime(m, taille(passant([0x3a6fd8, 0xd8433a][i]), MOB), [xz(L(0, -0.12, 0.6)), xz(L(0, 0.12, 0.6))], 0.015, {}, i * 9);
  // coin 2 : la station de taxis (des voitures jaunes en file, la borne) ; coin 4 : l'arrêt de bus, l'abri et les vélos
  m.body.box(0.24, 0.002, 0.13, 0x5f6268, L(2, 0, 0.7)); m.body.box(0.22, 0.001, 0.004, 0xf0ece4, L(2, 0, 0.7, Y0 + 0.002));
  for (let i = 0; i < 1 + n; i++) incruster(m, { body: auto(0xf2c94c) }, L(2, -0.08 + i * 0.055, 0.735).x, L(2, -0.08 + i * 0.055, 0.735).z, MOB * 1.2, L(2, 0, 0, 0, Math.PI / 2).ry, Y0 + 0.002);
  { const c = L(2, 0.1, 0.645); m.body.box(0.004, 0.05, 0.004, 0x5a5f68, c); m.neon.box(0.026, 0.012, 0.006, 0xf2c94c, { ...c, y: Y0 + 0.044 }); }
  m.body.box(0.24, 0.002, 0.13, 0x5f6268, L(4, 0, 0.7)); incruster(m, { body: bus(BLEU) }, L(4, 0, 0.735).x, L(4, 0, 0.735).z, 1.3, L(4, 0, 0, 0, -Math.PI / 2).ry, Y0 + 0.002);
  m.body.box(0.08, 0.004, 0.03, ACIER, L(4, -0.04, 0.645, Y0 + 0.04)); m.win.box(0.076, 0.03, 0.003, 0xbfe2f2, L(4, -0.04, 0.632, Y0 + 0.008));
  for (const x of [-0.075, -0.005]) m.body.box(0.004, 0.04, 0.004, 0x5a5f68, L(4, x, 0.658));
  for (let i = 0; i < 5; i++) m.body.box(0.004, 0.012, 0.022, [0x3fa86b, 0xd8433a, 0x2f3446, 0xf2c94c, 0x3a6fd8][i], L(4, 0.05 + i * 0.012, 0.645, Y0 + 0.004)); // les vélos en libre-service
  // coins 1, 3, 5 : des arbres et un réverbère ; en mode dense, un îlot bas du genre transport (dépôt ou parking à étages, FACADES) devant ses arbres
  for (const k of [1, 3, 5]) {
    if (dense) { const t = L(k, 0, 0.68, Y0, Math.PI); m.body.box(0.21, 0.005, 0.12, PAVE_DENSE, t); FACADES.transport(m, repere(t.x, t.z, t.ry), 0.2, 0.11, 0.06 + 0.03 * n, rng); }
    for (const [x, z] of dense ? [[-0.08, 0.74], [0.08, 0.74]] : [[-0.07, 0.64], [0.07, 0.66], [0, 0.76]]) arbre(m, L(k, x, z).x, L(k, x, z).z, 'moderne', rng, 1.2 + rng() * 0.4);
    if (!dense) lamp(m, L(k, 0, 0.58).x, L(k, 0, 0.58).z, Y0, 0.07);
  }
  m.height = Math.max(m.height, Y0 + H + 0.06);
}
export const DECOR = {
  bief, amenee,
  menhirs: (m, ep) => menhirs(m, ep, 0, 0.5, 0.14, 6),
  autel: (m, ep) => { box(m, 0.08, 0.04, 0.05, palDe(ep).pierre, 0, 0.5); KIT.feu?.(m, 0, 0.5); },
  bibliotheque: (m, ep) => portique(m, ep, 0, 0, 0.42, 0.3, 0.13),
  basilique: (m, ep) => { portique(m, ep, 0, 0, 0.46, 0.32, 0.14); drapeaux(m, ep, [[-0.3, 0.3], [0, 0.32], [0.3, 0.3]], NATIONS); },
  gradinsBois: (m, ep) => { gradins(m, ep, 0, -0.05, 0.36, 4, palDe(ep).bois); kitStyle(ep); KIT.feu(m, 0, 0.18); },
  // le fort de la ville (web_conquete : il garde son rôle en bataille) : redoute palissadée autour d'une tour (niveau 1), citadelle bastionnée (2), plus grande (3)
  fort: (m, ep, rng, niveau = 3) => {
    kitStyle(ep);
    if (niveau > 1) return incruster(m, modeleDe('citadelle', ep, rng, 0), 0, 0, niveau === 2 ? 0.8 : 1);
    const R = 0.52; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = a + Math.PI / 3; if (k) KIT.palissade(m, Math.sin(a) * R, Math.cos(a) * R, Math.sin(b) * R, Math.cos(b) * R, 0.1); } // (le côté 0 : l'entrée)
    incruster(m, modeleDe('tour', ep, rng, 0), 0, 0, 0.5);
  },
  assemblee: (m, ep) => { gradins(m, ep, 0, 0.3, 0.28, 3, palDe(ep).bois); kitStyle(ep); [-0.5, -0.17, 0.17, 0.5].forEach((x, k) => KIT.etendard(m, x, -0.05 + Math.abs(x) * 0.3, NATIONS[k], 0.24)); },
  arene: (m, ep) => { const P = palDe(ep); box(m, 0.5, 0.006, 0.5, 0xc8b078, 0, 0); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; m.body.cyl(0.008, 0.01, 0.07, 4, P.bois, { x: Math.sin(a) * 0.26, y: Y0, z: Math.cos(a) * 0.26 }); } },
  fourTuiles: (m, ep) => { for (const [x, z] of [[0.55, 0.36], [0.62, -0.2]]) { m.body.cyl(0.07, 0.09, 0.1, 10, 0xa86a4a, { x, y: Y0, z }); m.emitters.push({ x, y: Y0 + 0.12, z, type: 'smoke_q', rate: 1.5 }); } },
  parking: (m) => { parking(m, 0, 0.62, Y0, 0, 4); parking(m, 0, -0.62, Y0, 0, 4); },
  gareRoutiere: (m) => gareRoutiere(m),
  parcRelais: (m, ep, rng) => parcRelais(m, rng),
  gare: (m, ep, rng, n) => gare(m, rng, n),
  degage: () => {}, // (ne dessine rien : un quartier sans les petits bâtiments de remplissage le long des rues)
  stade: (m) => { stade(m); for (let k = 0; k < 6; k++) anime(m, taille(passant(k % 2 ? 0xd8433a : 0x3a6fd8), MOB), [[-0.25 + (k % 3) * 0.1, -0.14 + (k >> 1) * 0.05], [0.25 - (k % 3) * 0.1, 0.14 - (k >> 1) * 0.05]], 0.06 + k * 0.01, {}, k * 3, Y0 + 0.008); }, // les joueurs
  baseModerne: (m, ep) => { patrouille(m, ep, 0.68);
    box(m, 0.26, 0.006, 0.26, 0x5a5e58, 0.45, 0.28); for (const [w, d, x, z] of [[0.012, 0.12, 0.41, 0.28], [0.012, 0.12, 0.49, 0.28], [0.08, 0.012, 0.45, 0.28]]) box(m, w, 0.002, d, 0xf0ece4, x, z, Y0 + 0.006); // héliport
    hangar(m, 0, -0.55, 0.26, 0.3, 0x7a8a6a); hangar(m, -0.45, 0.28, 0.2, 0.24, 0x7a8a6a);
    for (const x of [0.32, 0.42, 0.52]) incruster(m, { body: camion(0x5a6a4a) }, x, -0.32, 1);
  },
  aerostation: (m, ep) => {
    const b = vehicleGeo('ballon');
    [[-0.35, 0.2], [0.3, 0.3], [0, -0.15]].forEach(([x, z], k) => {
      m.body.cyl(0.04, 0.04, 0.01, 8, 0x7a6a50, { x, y: Y0, z });
      for (const s of [-1, 1]) m.body.seg([x + s * 0.03, Y0, z], [x + s * 0.02, Y0 + 0.2, z], 0.002, 0x5a4a3a);
      m.parts.push({ id: 'ballon' + k, geo: b.body.clone().scale(0.5, 0.5, 0.5), pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => o.makeTranslation(x, Y0 + 0.2 + Math.sin(t * 0.7 + k) * 0.02, z) });
    });
    kitStyle(ep); KIT.etendard(m, 0.55, -0.2, ROY, 0.28);
    for (const [x, z] of [[0.5, 0.0], [-0.55, -0.2]]) { m.body.cone(0.06, 0.08, 4, 0xe8e0c8, { x, y: Y0, z, ry: Math.PI / 4 }); } // tentes
  },
  aeroport: (m, ep) => {
    box(m, 1.7, 0.006, 0.2, 0x3a3d44, 0, 0.3); for (let k = 0; k < 8; k++) box(m, 0.08, 0.002, 0.012, 0xf4f4f0, -0.7 + k * 0.2, 0.3, Y0 + 0.006);
    box(m, 0.08, 0.004, 0.4, 0x4a4d54, 0.4, 0.0); anime(m, taille(avionGeo(), 0.8), [[-0.72, 0.3], [0.72, 0.3]], 0.1, {}, 0, Y0 + 0.035); avion(m, 0.25, -0.25, 0.4, 0.7); anime(m, vehicule('moderne', 2), [[0.4, 0.2], [0.4, -0.25]], 0.04);
    m.body.cyl(0.03, 0.04, 0.34, 8, 0xe8e6e0, { x: -0.5, y: Y0, z: -0.25 }); m.win.cyl(0.06, 0.05, 0.05, 8, 0x9fdcea, { x: -0.5, y: Y0 + 0.34, z: -0.25 }); m.body.cyl(0.065, 0.065, 0.01, 8, 0x5a5a62, { x: -0.5, y: Y0 + 0.39, z: -0.25 });
    hangar(m, 0.0, -0.5, 0.28, 0.3);
  },
  fuseeSurPas: (m) => { const r = vehicleGeo('fusee').body.clone().scale(0.54, 0.54, 0.54); m.parts.push({ id: 'fusee', geo: r, pivot: [0, 0, 0], axis: 'y', speed: 0, envol: true, move: (t, o) => o.makeTranslation(0, Y0 + 0.03, 0.15) }); /* (décolle lors d'un lancement : QuartiersVie) */ anime(m, vehicule('moderne', 2), [[-0.45, -0.25], [-0.1, 0.0]], 0.04); },
  conduiteBois: (m, ep) => { arcades(m, ep, -0.1, 8, 0.16, palDe(ep).bois, true); kitStyle(ep); KIT.tonneaux(m, 0.35, 0.05, 3); bassin(m, ep, -0.35, 0.12, 0.16, 0.12); },
  fontaineRomaine: (m, ep) => bassin(m, ep, 0, 0.55, 0.3, 0.14),
  arcadesPierre: (m, ep) => arcades(m, ep, -0.2, 9, 0.17),
  canal: (m, ep) => canal(m, ep),
  barrage: (m, ep) => barrage(m, ep),
  foret: (m, ep, rng) => {
    for (let k = 0; k < 40; k++) { const a = rng() * 6.283, r = 0.15 + Math.sqrt(rng()) * 0.65, x = Math.sin(a) * r, z = Math.cos(a) * r; if (ep === 'moderne' && [1, 3, 5].some((j) => Math.abs(x * Math.cos(j * Math.PI / 6) - z * Math.sin(j * Math.PI / 6)) < 0.11)) continue; /* (une route peut entrer par chaque côté) */ if (Math.abs(x) < 0.55 && Math.abs(z) < 0.45 && ep !== 'gaulois' && ep !== 'romain' && Math.abs(x - (ep === 'moderne' ? 0.25 : 0)) < 0.2) continue; arbre(m, x, z, ep, rng, 1.2 + rng() * 0.6); }
    rue(m, 'gaulois', -0.85, 0.1, -0.3, 0.05, 0.05); rue(m, 'gaulois', -0.3, 0.05, 0.1, -0.35, 0.05); rue(m, 'gaulois', 0.1, -0.35, 0.55, -0.6, 0.05); // le sentier
    for (let k = 0; k < 2; k++) anime(m, taille(CERF(), MOB), tour6(0.32 + k * 0.12, k ? 1 : -1), 0.02, { loop: true }, k * 9);
    if (ep === 'gaulois') menhirs(m, ep, 0, 0, 0.12, 5);
    if (ep === 'romain') { box(m, 0.07, 0.04, 0.05, palDe(ep).pierre, 0, 0); kitStyle(ep); KIT.feu(m, 0, 0.1); }
    if (ep === 'moderne') { const P = palDe(ep); [[0.18, 0.04, 0.115], [0.3, 0.07, 0.13], [0.36, -0.01, 0.09]].forEach(([x, z, r], i) => { m.body.cyl(r + 0.014, r + 0.014, 0.008, 14, 0xb8b08a, { x, y: Y0 - 0.004 + i * 3e-4, z }); m.body.cyl(r, r, 0.01, 14, P.eau, { x, y: Y0 - 0.002 + i * 3e-4, z }); }); /* un étang, sa rive */ for (const [x, z] of [[-0.03, -0.03], [0.03, -0.03], [-0.03, 0.03], [0.03, 0.03]]) m.body.cyl(0.004, 0.004, 0.16, 4, P.bois, { x: -0.25 + x, y: Y0, z: 0.25 + z }); box(m, 0.09, 0.05, 0.09, P.bois, -0.25, 0.25, Y0 + 0.16); m.body.roof(0.11, 0.11, 0.04, 0x5a4a3a, { x: -0.25, y: Y0 + 0.21, z: 0.25 }); }
  },
  bassinThermes: (m, ep) => { bassin(m, ep, 0, 0.42, 0.5, 0.22); for (const x of [-0.3, 0.3]) arbre(m, x, 0.68, ep, () => 0.3); nageurs(m, [[0, 0.42, 0.22, 0.09]], 5); },
  bains: (m, ep) => { bassin(m, ep, 0, 0.25, 0.6, 0.3); const P = palDe(ep); for (let k = 0; k < 5; k++) { box(m, 0.06, 0.07, 0.05, k % 2 ? 0xf0ece4 : 0x3a6fd8, -0.24 + k * 0.12, 0.5); m.body.roof(0.07, 0.06, 0.03, P.toit, { x: -0.24 + k * 0.12, y: Y0 + 0.07, z: 0.5 }); } nageurs(m, [[0, 0.25, 0.26, 0.12]], 5); },
  plage: (m, ep, rng) => { // le sable devant la mer, parasols, transats et baigneurs
    box(m, 1.5, 0.006, 0.36, 0xe8d29a, 0, 0.38, Y0 - 0.003); eau(m, 1.5, 0.24, 0, 0.72, ep);
    for (let k = 0; k < 8; k++) { const x = -0.6 + k * 0.17 + (rng() - 0.5) * 0.05, z = 0.3 + (k % 2) * 0.12; m.body.cyl(0.003, 0.003, 0.07, 4, 0xe8e4ec, { x, y: Y0, z }); m.body.cone(0.045, 0.022, 8, [0xd8433a, 0xf2c94c, 0x3a6fd8, 0xf0ece4][k % 4], { x, y: Y0 + 0.06, z }); box(m, 0.05, 0.006, 0.02, 0xf0ece4, x + 0.04, z + 0.03); }
    nageurs(m, [[-0.2, 0.72, 0.3, 0.06], [0.35, 0.72, 0.2, 0.06]], 6);
  },
  aquapark: (m, ep, rng) => {
    bassin(m, ep, -0.15, 0.25, 0.5, 0.3); bassin(m, ep, 0.35, -0.05, 0.25, 0.25);
    m.body.cyl(0.02, 0.02, 0.32, 6, 0xd8d4cc, { x: 0.45, y: Y0, z: 0.4 }); box(m, 0.08, 0.02, 0.08, 0xd8d4cc, 0.45, 0.4, Y0 + 0.32);
    const pts = [], pts2 = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * 4.5, r = 0.12; pts.push([0.45 + Math.cos(a) * r - 0.12, Y0 + 0.32 - k * 0.019, 0.4 + Math.sin(a) * r]); pts2.push([0.45 - k * 0.04, Y0 + 0.32 - k * 0.018, 0.4 - k * 0.006]); }
    m.body.pipe(pts, 0.016, 0xf2c94c); m.body.pipe(pts2, 0.016, 0xd8433a);
    for (let k = 0; k < 6; k++) { const x = -0.55 + k * 0.16, z = -0.25 - (k % 2) * 0.1; m.body.cyl(0.003, 0.003, 0.07, 4, 0xe8e4ec, { x, y: Y0, z }); m.body.cone(0.05, 0.025, 8, [0xd8433a, 0xf2c94c, 0x3a6fd8][k % 3], { x, y: Y0 + 0.06, z }); }
    for (const [x, z] of [[-0.6, 0.55], [0.1, 0.6], [0.65, 0.2]]) arbre(m, x, z, ep, rng, 1.2);
    nageurs(m, [[-0.15, 0.25, 0.2, 0.1], [0.35, -0.05, 0.08, 0.08]], 7);
  },
  drapeaux: (m, ep) => drapeaux(m, ep, [[-0.2, 0.62], [0, 0.66], [0.2, 0.62]], [ROY]),
  manege: (m, ep) => { // le manège de chevaux de bois, qui tourne
    m.body.cyl(0.11, 0.11, 0.012, 16, 0xd8c8a8, { x: 0, y: Y0, z: -0.55 });
    m.parts.push({ id: 'manege', geo: geoDe(g => { g.cyl(0.006, 0.006, 0.12, 6, 0xf2c94c, { y: 0.01 }); g.cone(0.12, 0.05, 12, 0xd8433a, { y: 0.13 }); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.cyl(0.002, 0.002, 0.11, 4, 0xf2c94c, { x: Math.sin(a) * 0.08, y: 0.02, z: Math.cos(a) * 0.08 }); g.box(0.012, 0.02, 0.03, [0xf4f0e8, 0x7a5236, 0x2a2a2a][k % 3], { x: Math.sin(a) * 0.08, y: 0.04, z: Math.cos(a) * 0.08, ry: a + Math.PI / 2 }); } }), pivot: [0, Y0 + 0.012, -0.55], axis: 'y', speed: 0.8 });
  },
  gardes: (m, ep) => { for (const s of [-1, 1]) anime(m, soldatDe(ep), [[s * 0.12, 0.7], [s * 0.38, 0.62]], 0.03, {}, s > 0 ? 0 : 6); }, // la relève de la garde
  baseMilitaire: (m, ep, rng, n) => dessinBase(m, n, rng, OUTILS),
  mats: (m, ep) => { for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.52; drapeaux(m, 'industrie', [[Math.sin(a) * 0.3, Math.cos(a) * 0.3]], [NATIONS[k]]); } },
};

// ── Rues, gens et véhicules ──────────────────────────────────
const RUES = { gaulois: { c: 0xa48c5e }, romain: { c: 0xd9cfb6, b: 0xa89e88 }, xviii: { c: 0x9c968c, b: 0x857f75, p: 1 }, industrie: { c: 0x8c8882, b: 0x9c978f, p: 1 }, inde: { c: 0xb89868, b: 0xa88858 }, ottoman: { c: 0xa89e8a, b: 0x948a76, p: 1 }, maghreb: { c: 0xc8ac7c, b: 0xb89a6a }, moderne: { c: 0x807b76, b: 0xe9e4d8, l: 0xf2c84a } /* (de la couleur des routes) */ };
export const rueDe = ep => RUES[ep] || RUES.xviii;
/** Une rue de (x0, z0) à (x1, z1) : chemin de terre, dalles, pavés (joints), ou chaussée et trottoirs à ligne pointillée. */
export function rue(m, ep, x0, z0, x1, z1, w = 2 * demiLargeurRoute()) { // (la largeur des routes : une seule taille de voie partout)
  const R = rueDe(ep), dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
  if (L < 0.02) return;
  const ry = Math.atan2(-dz, dx), at = (k, y) => ({ x: x0 + dx * k, y, z: z0 + dz * k, ry });
  if (R.b) m.body.box(L, 0.003, w + 0.016, R.b, at(0.5, Y0));
  m.body.box(L, 0.005, w, R.c, at(0.5, Y0));
  if (R.l) for (let d = 0.04; d < L - 0.03; d += 0.07) m.body.box(0.035, 0.002, 0.005, R.l, at(d / L, Y0 + 0.005));
  if (R.p) for (let d = 0.02; d < L; d += 0.035) m.body.box(0.004, 0.002, w * 0.9, R.b, at(d / L, Y0 + 0.005));
}
export const taille = (geo, s) => geo.scale(s, s, s);
/** Un passant de l'époque (k : le choix des habits). */
export function gens(ep, k) {
  const c = (l) => l[k % l.length];
  let g;
  if (ep === 'moderne') g = passant(c([0xe0503a, 0x3a6fd8, 0xf2c94c, 0x6bbf59, 0xb48ce0, 0x2f3446]));
  else if (ep === 'gaulois') g = KIT.perso(c([0x8a5a3a, 0x5a7a3a, 0x9a3a2a, 0x6a5a8a]), c([0xc8742e, 0x6a4a2a, 0xe0b050]), 0x6a5a3a);
  else if (ep === 'romain') g = k % 3 === 2 ? KIT.dame(c([0xe8dcc4, 0xa8546a])) : KIT.perso(c([0xf0ece0, 0xa83a2a, 0xd8c8a0]), 0x3a2a1a, 0xf0ece0);
  else if (ep === 'inde') g = k % 3 === 2 ? KIT.dame(c([0xd8367a, 0xf08a24, 0x2f8fa8, 0x6a3a9a])) : KIT.perso(c([0xf4efe2, 0xe8d8b8, 0xf6f1e6]), c([0xd8367a, 0xf08a24, 0xf4efe2, 0xe8c030]), 0xf4efe2);   // (saris ; tuniques blanches et turbans)
  else if (ep === 'ottoman' || ep === 'maghreb') g = k % 3 === 2 ? KIT.dame(c(ep === 'ottoman' ? [0x5a7a9a, 0x8a4a5a, 0x4a6a4a] : [0xf4efe2, 0xe8dcc4, 0x4a5a7a])) : KIT.perso(c(ep === 'ottoman' ? [0x8a3a2a, 0x3a5a7a, 0x5a6a3a, 0xc89a4a] : [0xf4efe2, 0xd8c8a4, 0x8a6a4a]), c([0xf4efe2, 0xb8302a, 0xe8dcc0]), 0xe8dcc4);   // (caftans, burnous, turbans et fez)
  else if (k % 5 === 4) g = KIT.enfant(c([0x6a8ac0, 0xc0604a]));
  else if (k % 3 === 2) g = KIT.dame(ep === 'industrie' ? c([0x4a3a5a, 0x6a4a3a, 0x3a4a5a]) : c([0xc06080, 0x6a8ac0, 0xe0c070]));
  else g = KIT.perso(ep === 'industrie' ? c([0x3a3a40, 0x5a4a3a, 0x4a5060]) : c([0x3a4a7a, 0x7a3a3a, 0x4a6a3a, 0x6a5a4a]), 0x2a2a2a, 0xeeeeee);
  return taille(g, MOB);
}
/** Un soldat de l'époque. */
export function soldatDe(ep) {
  const g = ep === 'moderne' ? passant(0x5a6a4a) : ep === 'romain' ? KIT.legionnaire() : ep === 'gaulois' ? KIT.perso(0x6a5a3a, 0xc8742e, 0x5a4a3a) : KIT.soldat();
  return taille(g, MOB);
}
/** Un véhicule de l'époque : charrette, carrosse, voiture, camion. */
/** Un véhicule de l'époque, en miniature : voitures et camions au moderne, charrettes et carrosses avant. */
export function vehicule(ep, k) {
  if (ep === 'moderne') return taille(k % 3 === 2 ? camion() : auto([0xe0503a, 0x3a6fd8, 0xf2f0ea, 0x2f3446][k % 4]), MOB);
  return taille(ep !== 'gaulois' && ep !== 'romain' && ep !== 'ancien' && k % 2 ? KIT.carrosse(ep === 'industrie' ? 0x3a2a2a : 0x2a2a2a) : KIT.charrette(0xd8c9a0), MOB);
}
/** Une pièce animée qui suit un trajet (décalé de dt secondes, pour que deux passants du même trajet ne marchent pas ensemble). */
export function anime(m, geo, pts, v, opt = {}, dt = 0, y = Y0 + 0.003, parapluie, foule) {
  const f = trajet(pts, v, y, opt);
  m.parts.push({ id: 'a' + m.parts.length, geo, pivot: [0, 0, 0], axis: 'y', speed: 0, parapluie, foule, move: (t, o) => f(t + dt, o) }); // foule : seuil d'affluence (heures de pointe, voir Buildings.update)
}
/** Les gens et les véhicules qui vont et viennent sur les rues du quartier (voies : [[x0, z0], [x1, z1]]). */
/** Ce qui protège un passant g de la pluie, à sa taille : avant 1700 une cape de laine à capuche (sagum gaulois, paenula romaine),
 *  ensuite un parapluie (une baleine tenue sur le côté, une toile colorée au-dessus de la tête). */
function PARAPLUIE(g, k, ep) {
  if (!g.boundingBox) g.computeBoundingBox();
  const h = g.boundingBox.max.y, x = h * 0.18, c = [0xd8433a, 0x2f3446, 0x3a6fd8, 0xf2c94c, 0x6bbf59][k % 5];
  if (ep === 'gaulois' || ep === 'romain') {
    const laine = (ep === 'gaulois' ? [0x7a5a3a, 0x5a6a3a, 0x8a6a42, 0x6a4a3a] : [0x8a6a4a, 0x6a5a48, 0x9a7a52, 0x5a4a3a])[k % 4];
    return geoDe(p => { p.cyl(h * 0.16, h * 0.24, h * 0.5, 8, laine, { y: h * 0.32 }); p.cone(h * (ep === 'gaulois' ? 0.38 : 0.3), h * 0.46, 8, laine, { y: h * 0.66 }); /* (le capuchon gaulois couvre aussi le chapeau) */ });
  }
  return geoDe(p => { p.cyl(h * 0.025, h * 0.025, h * 0.6, 4, 0x2a2a2a, { x, y: h * 0.55 }); p.cone(h * 0.55, h * 0.22, 8, c, { x, y: h * 1.1 }); });
}
export function circulation(m, ep, voies, rng, nGens, nVeh) {
  if (!voies.length) return;
  const voie = (k, d) => { const [[x0, z0], [x1, z1]] = voies[k % voies.length], L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L * d, nz = (x1 - x0) / L * d; return [[x0 + nx, z0 + nz], [x1 + nx, z1 + nz]]; };
  for (let k = 0; k < nGens; k++) {
    const g = gens(ep, k), pts = voie(k * 2 + 1, k % 2 ? 0.031 : -0.031), v = 0.025 + rng() * 0.025, dt = rng() * 30, seuil = rng();
    const foule = k < 2 ? null : rng(); // (les deux premiers passants sont là à toute heure)
    anime(m, g, pts, v, {}, dt, undefined, undefined, foule);
    anime(m, PARAPLUIE(g, k, ep), pts, v, {}, dt, undefined, seuil, foule); // son parapluie (sa capuche), ouvert quand la pluie dépasse ce seuil (Buildings.update)
  }
  for (let k = 0; k < nVeh; k++) anime(m, vehicule(ep, k), voie(k * 3, 0.01 * (k % 2 ? 1 : -1)), 0.05 + rng() * 0.03, {}, rng() * 30, undefined, undefined, k ? rng() : null);
}
const CERF = () => geoDe(g => { g.box(0.03, 0.022, 0.06, 0x8a5a32, { y: 0.03 }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.006, 0.03, 0.006, 0x5a3a22, { x: a * 0.011, z: b * 0.022 }); g.box(0.014, 0.03, 0.014, 0x8a5a32, { y: 0.045, z: 0.032 }); for (const s of [-1, 1]) g.seg([s * 0.004, 0.075, 0.034], [s * 0.022, 0.1, 0.03], 0.002, 0xd8c8a8); });
const NAGEUR = (c) => geoDe(g => { g.ball(0.008, 0xf0c8a0); g.box(0.02, 0.004, 0.006, c, { y: -0.004, z: -0.006 }); });

// ── Les quartiers ────────────────────────────────────────────
// Pour chaque époque (xviii : 1700 à 1816, sauf si l'époque a sa propre ligne) :
//   c : bâtiment du centre ('-' : rien), r : les six places autour (null : arbre et lumière, '-' : rien), p : [clé, x, z, échelle, rot] à la main,
//   d : décor (DECOR), v : rues en plus [[x0, z0], [x1, z1]], vert : des arbres au lieu de maisons, n : nom d'époque, cs / rs / R : échelles du centre, de la couronne, rayon de la couronne.
//   Une place peut être { k, v, col } : variante, couleurs d'un royaume.
//   Les époques passées dont la ligne a un `g` (genre d'îlots) sont dessinées par QuartiersPasse.js, sur le modèle des modernes ; les autres
//   (centre de 1789, canal, barrage, embarcadère, eau et place du chef des Antiques) gardent leur dessin d'origine.
const QUAIS = [[[-0.8, -0.3], [0.8, -0.3]], [[-0.8, 0.3], [0.8, 0.3]]]; // les deux rues de quai le long du canal
const RIVES = [-0.29, 0.29].map(x => [[x, -0.66], [x, 0.66]]); // les deux rues le long du barrage
export const QUARTIERS = [
  { id: 'centre', nom: 'Centre-ville', couleur: 0xd8b04a, par: {
    gaulois: { n: 'Cœur de l’oppidum', c: { k: 'chef', v: 4 }, rc: 0.27, mur: true, g: 'ville', sol: 'terre', coins: ['marcheG', 'sanctuaire', 'taverne', 'longue', 'grenier', 'forge'], vif: [9, 3] },
    romain: { n: 'Forum de la cité', c: { k: 'forum', v: 4 }, rc: 0.29, mur: true, g: 'ville', coins: ['temple', 'theatre', 'macellum', 'thermes'], vif: [10, 3] },
    xviii: { c: { k: 'cathedrale', v: 1 }, rc: 0.28, mur: true, g: 'ville', coins: [{ k: 'hotel', v: 4 }, 'marche', 'fontaine', 'hotel_particulier'], vif: [10, 3] },
    empire: { c: { k: 'hotel', v: 4 }, rc: 0.29, mur: true, g: 'ville', coins: ['cathedrale', 'marche', 'fontaine', 'theatre'], vif: [10, 3] },
    industrie: { c: { k: 'hotel', v: 4 }, rc: 0.29, mur: true, g: 'ville', coins: ['cathedrale', 'marche', 'banque', 'theatre'], vif: [10, 4] },
    moderne: { r: ['n:gratteciel', 'n:gratteciel', 'n:gratteciel', 'n:gratteciel', 'n:gratteciel', 'n:gratteciel'], R: 0.4 } } }, // (moderne : les tours serrées autour du carrefour, la ville plus basse vers le bord)
  { id: 'campus', nom: 'Campus', couleur: 0x4a8fd8, par: {
    gaulois: { n: 'École des druides', c: { k: 'longue', v: 1 }, g: 'noble', sol: 'herbe', coins: ['d:menhirs', 'hutte', 'longue', 'grenier'] },
    romain: { n: 'Bibliothèque et écoles', c: 'd:bibliotheque', g: 'noble', sol: 'herbe', coins: ['domus', 'villa', 'domus', 'temple'] },
    xviii: { n: 'Quartier universitaire', c: 'universite', g: 'noble', sol: 'herbe', coins: ['academie', 'jardin', 'ecole', 'eglise'] },
    moderne: { c: 'm:labo', r: ['m:dome', 'm:antennes', 'm:labo', 'm:meteo', null, 'm:dome'] } } },
  { id: 'culte', nom: 'Site de culte', couleur: 0xe0dcf0, par: {
    gaulois: { n: 'Nemeton (sanctuaire)', c: 'sanctuaire', g: 'res', sol: 'herbe', coins: ['d:menhirs', 'longue', 'd:menhirs', 'chef'] },
    romain: { n: 'Quartier des temples', c: 'temple', g: 'res', coins: [{ k: 'temple', v: 1 }, 'thermes', { k: 'temple', v: 2 }, 'domus'] },
    xviii: { n: 'Quartier de la cathédrale', c: 'cathedrale', rc: 0.32, g: 'res', sol: 'herbe', coins: ['seminaire', 'eglise', 'jardin', 'fontaine'] },
    moderne: { c: 'industrie:cathedrale', r: ['industrie:eglise', null, 'n:immeuble', null, 'n:maison', null] } } },
  { id: 'theatre', nom: 'Place du théâtre', couleur: 0x9a5ad0, par: {
    gaulois: { n: 'Place des bardes', c: 'd:gradinsBois', g: 'loisir', sol: 'herbe', coins: ['taverne', 'longue', 'taverne', 'chef'] },
    romain: { n: 'Théâtre romain', c: 'theatre', rc: 0.33, g: 'ville', coins: ['temple', 'domus', 'thermes', 'insula'] },
    xviii: { c: 'theatre', rc: 0.32, g: 'noble', coins: ['academie', 'jardin', 'hotel_particulier', 'fontaine'] },
    moderne: { n: 'Quartier culturel', c: 'industrie:theatre', r: ['n:immeuble', 'industrie:statue', 'n:gratteciel', null, 'm:antennes', null] } } },
  { id: 'commerce', nom: 'Zone commerciale', couleur: 0xe8c53a, par: {
    gaulois: { n: 'Marché de l’oppidum', c: 'marcheG', g: 'com', sol: 'terre', coins: ['grenier', 'potier', 'taverne', 'grenier'], vif: [10, 3] },
    romain: { n: 'Quartier marchand', c: 'macellum', g: 'com', coins: ['pistrinum', 'insula', 'domus', 'pistrinum'], vif: [10, 3] },
    xviii: { n: 'Quartier de la bourse', c: 'banque', g: 'com', coins: ['marche', 'comptoir', 'entrepot', 'fontaine'], vif: [10, 3] },
    moderne: { c: 'n:gratteciel', r: ['-', 'n:gratteciel', 'n:immeuble', '-', 'n:immeuble', 'n:gratteciel'], d: 'parking' } } },
  { id: 'industrie', nom: 'Zone industrielle', couleur: 0xe0842e, par: {
    gaulois: { n: 'Quartier des artisans', c: 'forge', g: 'ind', sol: 'terre', coins: ['potier', 'grenier', 'forge', 'longue'], vif: [5, 4] },
    romain: { n: 'Quartier des ateliers', c: 'pistrinum', g: 'ind', sol: 'terre', coins: ['pistrinum', 'insula', 'pistrinum', 'domus'], vif: [5, 4],
      eau: { n: 'Ateliers au fil de l’eau', d: 'amenee', g: 'ind', sol: 'terre', j: [0.04, 0], p: [['moulin', XR + 0.151, -0.16, 0.36], ['pistrinum', 0.5, 0.29, 0.36, -1.05], ['pistrinum', 0.5, -0.29, 0.34, -2.09], ['insula', 0.02, 0.58, 0.28, Math.PI]], vif: [5, 4] } },
    xviii: { n: 'Quartier des manufactures', c: 'manufacture', rc: 0.31, g: 'ind', sol: 'terre', coins: ['moulin', 'fonderie', 'forge', 'tisserand'], vif: [5, 4], // loin de l'eau : un grand moulin à vent ; au bord d'une rivière (eau : le type `<époque>_q_industrie_eau`, à tourner vers elle, voir ROT_EAU) : la scierie à roue sur son bief, que le canal d'amenée relie à la rivière voisine
      eau: { n: 'Manufactures au fil de l’eau', d: 'amenee', g: 'ind', sol: 'terre', j: [0.04, 0], p: [['scierie', XR + 0.151, 0.16, 0.28], ['manufacture', 0.5, 0.29, 0.34, -1.05], ['fonderie', 0.5, -0.29, 0.3, -2.09], ['forge', 0, 0.56, 0.28, Math.PI], ['tisserand', -0.02, -0.56, 0.28]], vif: [5, 4] } },
    empire: { n: 'Quartier des manufactures', c: 'armurerie', rc: 0.31, g: 'ind', sol: 'terre', coins: ['moulin', 'manufacture', 'fonderie', 'tisserand'], vif: [5, 4],
      eau: { n: 'Manufactures au fil de l’eau', d: 'amenee', g: 'ind', sol: 'terre', j: [0.04, 0], p: [['scierie', XR + 0.151, 0.16, 0.28], ['armurerie', 0.5, 0.29, 0.34, -1.05], ['manufacture', 0.5, -0.29, 0.34, -2.09], ['fonderie', 0, 0.56, 0.28, Math.PI], ['tisserand', -0.02, -0.56, 0.28]], vif: [5, 4] } },
    industrie: { c: 'usine', rc: 0.32, g: 'ind', sol: 'terre', coins: ['haut_fourneau', 'mine_charbon', 'filature', 'fonderie'], vif: [6, 5] },
    moderne: { c: 'm:usine', r: ['m:chimie', 'm:composants', 'm:cartes', 'm:raffinerie', null, 'm:usine'] } } },
  { id: 'divertissement', nom: 'Complexe de divertissement', couleur: 0x5ab84a, par: {
    gaulois: { n: 'Arène des jeux', c: 'd:arene', g: 'loisir', sol: 'herbe', coins: ['taverne', 'marcheG', 'taverne', 'longue'] },
    romain: { n: 'Amphithéâtre', c: 'amphi', rc: 0.37, g: 'ville', coins: ['thermes', 'pistrinum', 'temple', 'insula'] },
    xviii: { n: 'Jardins et guinguettes', c: 'jardin', g: 'loisir', sol: 'herbe', coins: ['taverne', { k: 'd:manege', s: 0.6 }, 'fontaine', 'theatre'] },
    moderne: { n: 'Complexe sportif (stade de rugby)', c: '-', d: 'stade', r: [], rues: false } } },
  { id: 'port', nom: 'Port', couleur: 0x3a7fd8, cote: true, par: {
    gaulois: { n: 'Port de pêche', c: 'pecheurs', rc: 0.23, g: 'port', sol: 'terre', coins: ['grenier', 'longue', 'grenier', 'pecheurs'] },
    romain: { n: 'Port fluvial', c: 'macellum', rc: 0.23, g: 'port', coins: ['insula', 'temple', 'pistrinum', 'domus'] },
    xviii: { c: 'douane', rc: 0.23, g: 'port', coins: ['entrepot', 'comptoir', 'phare', 'entrepot'] },
    moderne: { p: [['m:port', 0, 0.28, 0.5], ['m:phare', 0.55, 0.35, 0.28], ['m:usine', -0.45, -0.3, 0.32], ['n:immeuble', 0.45, -0.3]] } } },
  { id: 'camp', nom: 'Camp militaire', couleur: 0xc83a3a, par: {
    gaulois: { n: 'Camp des guerriers', c: 'tour', g: 'camp', sol: 'terre', coins: ['bivouacG', 'd:arme_belier', 'cavalerieG', 'archersG'] },
    romain: { n: 'Castrum', c: 'castrum', rc: 0.35, g: 'camp', sol: 'terre', coins: ['d:arme_pretoriens', 'd:arme_tour', 'd:arme_carrobaliste', 'legion'] },
    xviii: { n: 'Quartier militaire', c: 'caserne', g: 'camp', sol: 'terre', coins: ['arsenal', 'd:arme_mortier', 'd:arme_grenadiers', 'haras'] },
    empire: { n: 'Quartier militaire', c: 'ecole_militaire', rc: 0.32, g: 'camp', sol: 'terre', coins: ['caserne', 'd:arme_chasseurs', 'd:arme_volante', 'armee_garde_cheval'] },
    industrie: { n: 'Quartier militaire', c: 'caserne', g: 'camp', sol: 'terre', coins: ['arsenal', 'd:arme_carre', 'd:arme_cuirassiers', 'haras'] },
    moderne: { n: 'Base militaire', c: 'industrie:caserne', cs: 0.36, r: ['m:antennes', '-', null, '-', null, '-'], d: 'baseModerne' } } },
  { id: 'aerodrome', nom: 'Aérodrome', couleur: 0x8a9aa8, par: {
    empire: { n: 'Parc d’aérostation', c: 'd:aerostation', rc: 0.38, g: 'camp', sol: 'herbe', coins: ['caserne', 'd:arme_ballon', 'entrepot', 'academie'] },
    industrie: { n: 'Parc d’aérostation', c: 'd:aerostation', rc: 0.38, g: 'ind', sol: 'herbe', coins: ['entrepot', 'filature', 'caserne', 'academie'] },
    moderne: { rues: 'acces', d: 'aeroport', p: [['n:immeuble', 0.5, -0.45]] } } },
  { id: 'spatioport', nom: 'Spatioport', couleur: 0x3a3a5a, par: {
    moderne: { rues: 'acces', d: 'fuseeSurPas', p: [['m:fusee', 0, 0.15, 0.36], ['m:dome', -0.59, -0.34, 0.28], ['m:antennes', 0.59, -0.34, 0.28]] } } },
  { id: 'aqueduc', nom: 'Aqueduc', couleur: 0x3ac0c8, par: {
    gaulois: { n: 'Conduite d’eau', d: 'conduiteBois', g: 'eau', sol: 'herbe', j: [0, 0], p: [['longue', 0, 0.42, 0.32], ['grenier', 0.45, 0.3, 0.28], ['sanctuaire', 0, -0.48, 0.3]] },
    romain: { d: ['arcadesPierre', 'fontaineRomaine'], g: 'eau', j: [0, 0], p: [['thermes', 0, 0.36, 0.3], ['domus', -0.46, 0.28, 0.3, 1.05], ['temple', 0.46, 0.28, 0.28, -1.05]] },
    xviii: { n: 'Aqueduc et fontaines', d: 'arcadesPierre', g: 'eau', j: [0, 0], p: [['fontaine', 0, 0.36, 0.42], ['puits', -0.42, 0.3, 0.3], ['jardin', 0.45, 0.3, 0.34]] },
    moderne: { n: 'Château d’eau et réseau', p: [['w:chateau', 0, 0, 0.5], ['w:pompage', -0.48, 0.3, 0.32], ['w:potab', 0.48, -0.3, 0.34], ['w:reservoir', 0.42, 0.42, 0.3], ['n:immeuble', -0.42, -0.45]] } } },
  { id: 'residentiel', nom: 'Quartier résidentiel', couleur: 0x9ad06a, par: {
    gaulois: { n: 'Village', c: 'longue', rc: 0.24, g: 'res', sol: 'herbe', coins: ['grenier', null, 'ferme'] },
    romain: { n: 'Quartier d’insulae', c: 'insula', rc: 0.24, g: 'res', coins: ['villa', null, 'thermes'] },
    xviii: { c: 'hotel_particulier', rc: 0.24, g: 'res', coins: ['eglise', null, 'jardin'] },
    industrie: { c: 'jardin', rc: 0.24, g: 'res', coins: ['eglise', null, 'ecole'] },
    moderne: { c: 'n:immeuble', r: ['n:immeuble', 'n:maison', 'n:immeuble', 'n:immeuble', 'n:maison', 'n:immeuble'] } } },
  { id: 'gouvernement', nom: 'Place du gouvernement', couleur: 0xb07a3a, par: {
    gaulois: { n: 'Place du chef', c: { k: 'chef', v: 4 }, rc: 0.31, d: 'gardes', g: 'noble', sol: 'terre', coins: ['tour', 'sanctuaire', 'longue', 'tour'] },
    romain: { n: 'Forum du gouverneur', c: { k: 'forum', v: 4 }, rc: 0.33, g: 'noble', coins: ['temple', 'villa', 'domus', 'temple'] },
    xviii: { n: 'Place royale', c: 'palais', rc: 0.34, d: 'gardes', g: 'noble', coins: ['statue', 'jardin', 'hotel_particulier', 'fontaine'] },
    empire: { c: 'palais', rc: 0.34, d: 'gardes', g: 'noble', coins: ['statue', 'jardin', 'hotel', 'fontaine'] },
    moderne: { c: 'industrie:palais', r: ['-', 'industrie:hotel', 'n:immeuble', 'industrie:jardin', 'n:gratteciel', null], d: 'drapeaux' } } },
  { id: 'diplomatique', nom: 'Quartier diplomatique', couleur: 0x4ab0a0, par: {
    gaulois: { n: 'Assemblée des tribus', c: 'd:assemblee', g: 'noble', sol: 'herbe', coins: ['chef', 'longue', 'chef', 'sanctuaire'] },
    romain: { n: 'Basilique des ambassades', c: 'd:basilique', g: 'noble', coins: ['villa', 'domus', 'villa', 'temple'] },
    xviii: { n: 'Quartier des ambassades', c: 'jardin', g: 'noble', sol: 'herbe', coins: [{ k: 'hotel_particulier', col: '#c0392b' }, { k: 'hotel_particulier', col: '#2a8a4a' }, { k: 'hotel_particulier', col: '#e0b020' }, 'fontaine'] },
    moderne: { c: 'n:gratteciel', r: ['n:immeuble', null, 'n:immeuble', null, 'n:immeuble', null], d: 'mats' } } },
  { id: 'canal', nom: 'Canal', couleur: 0x3a9ad0, fleuve: ROT_EAU, par: { // (fleuve : l'angle, dans le modèle, du côté tourné vers la rivière ; le barrage : son aval)
    romain: { n: 'Fossa (canal romain)', rues: 'acces', d: 'canal', v: QUAIS, g: 'com', p: [['macellum', 0, -0.52, 0.34], ['temple', 0, 0.52, 0.3, Math.PI]] },
    xviii: { n: 'Canal à écluse', rues: 'acces', d: 'canal', v: QUAIS, g: 'com', p: [['entrepot', 0, -0.52, 0.34], ['taverne', 0, 0.52, 0.32, Math.PI]] },
    moderne: { rues: 'acces', d: 'canal', v: QUAIS, p: [['n:immeuble', -0.45, -0.45], ['m:usine', 0.45, -0.45, 0.3], ['n:immeuble', 0.45, 0.45]] } } },
  { id: 'barrage', nom: 'Barrage', couleur: 0x6a8aa0, fleuve: Math.PI / 2, par: {
    romain: { n: 'Barrage romain', rues: 'acces', d: 'barrage', v: RIVES, g: 'ind', sol: 'terre', p: [['pistrinum', 0.5, 0.16, 0.32, -Math.PI / 2], ['thermes', -0.5, -0.16, 0.3, Math.PI / 2]] },
    xviii: { n: 'Barrage et moulins', rues: 'acces', d: 'barrage', v: RIVES, g: 'ind', sol: 'terre', p: [['forge', 0.5, 0.16, 0.32, -Math.PI / 2], ['tisserand', -0.5, -0.16, 0.32, Math.PI / 2]] },
    moderne: { n: 'Barrage hydroélectrique', p: [['e:barrage', 0, 0, 0.72]] } } },
  { id: 'reserve', nom: 'Réserve naturelle', couleur: 0x3a8a3a, par: {
    gaulois: { n: 'Forêt sacrée', d: 'grandeForet', rues: false, g: 'foret', sol: 'herbe' },
    romain: { n: 'Bois sacré (lucus)', d: 'grandeForet', rues: false, g: 'foret', sol: 'herbe', p: [['temple', -0.36, 0.14, 0.32, 0.6]] },
    xviii: { n: 'Forêt royale', d: 'grandeForet', rues: false, g: 'foret', sol: 'herbe', p: [['chasseur', -0.36, 0.14, 0.38, 0.6], ['forestier', 0.3, 0.42, 0.3, Math.PI]] },
    moderne: { d: 'foret', p: [] } } },
  { id: 'parc', nom: 'Parc aquatique', couleur: 0x3ad0e0, par: {
    romain: { n: 'Thermes et bassins', d: 'bassinThermes', g: 'loisir', sol: 'herbe', j: [0, 0.08], p: [['thermes', 0, -0.36, 0.48]] },
    xviii: { n: 'Bains publics', d: 'bains', g: 'loisir', sol: 'herbe', j: [0, -0.06], p: [['fontaine', 0, -0.38, 0.36], ['taverne', -0.42, -0.34, 0.3, 0.6], ['jardin', 0.42, -0.34, 0.32]] },
    moderne: { d: 'aquapark', p: [['n:immeuble', -0.55, -0.5]] } } },
  // ── Quartiers modernes des jeux de gestion (web_cites) : énergie, eau, déchets, services, tourisme (leurs spécialités : Specialites.js)
  { id: 'energie', nom: 'Zone énergétique', couleur: 0x8a6a5a, par: {
    romain: { n: 'Moulins de Barbegal', c: 'd:barbegal', rc: 0.36, g: 'ind', sol: 'terre', coins: ['pistrinum', 'pistrinum', 'domus', 'pistrinum'],
      eau: { n: 'Moulins au fil de l’eau', d: 'amenee', g: 'ind', sol: 'terre', j: [0.04, 0], p: [['moulin', XR + 0.151, -0.16, 0.36], ['d:barbegal', 0.5, -0.29, 0.5, -2.09], ['pistrinum', 0.5, 0.29, 0.34, -1.05]] } },
    xviii: { n: 'Moulins et chantier de bois', c: 'moulin', rc: 0.27, g: 'bois', sol: 'terre', coins: ['bucheron', 'moulin', 'entrepot', 'moulin'],
      eau: { n: 'Moulins au fil de l’eau', d: 'amenee', g: 'bois', sol: 'terre', j: [0.04, 0], p: [['scierie', XR + 0.151, 0.16, 0.28], ['moulin', 0.5, 0.29, 0.36, -1.05], ['bucheron', 0.5, -0.29, 0.32, -2.09]] } },
    empire: null, industrie: null,
    moderne: { c: 'e:poste', cs: 0.32, r: ['e:tac', null, null, null, null, null] } } }, // (ses spécialités : centrales, éolien, solaire… voir specialites/)
  { id: 'dechets', nom: 'Pôle déchets', couleur: 0x7a8a4a, par: { moderne: { p: [['w:incin', -0.15, 0.2, 0.42], ['w:tri', 0.45, -0.25, 0.32], ['w:decheterie', -0.45, -0.4, 0.3], ['w:compost', 0.45, 0.4, 0.28]] } } },
  { id: 'dessalement', nom: 'Usine de dessalement', couleur: 0x5ab8d8, cote: true, par: { moderne: { p: [['w:dessal', 0, 0.2, 0.55, -Math.PI / 2], ['w:reservoir', -0.33, -0.57, 0.3], ['w:pompage', 0.33, -0.57, 0.3]] } } },
  { id: 'epuration', nom: 'Station d’épuration', couleur: 0x6a9a7a, par: { moderne: { p: [['w:step', 0, 0.05, 0.6], ['w:lagunage', 0.45, -0.45, 0.3], ['n:immeuble', -0.5, -0.45]] } } },
  { id: 'hopital', nom: 'Centre hospitalier', couleur: 0xe85a6a, par: {
    xviii: { n: 'Hôtel-Dieu', c: 'hopital', rc: 0.31, g: 'sante', sol: 'herbe', coins: ['eglise', 'jardin', 'seminaire', 'jardin'] },
    empire: { n: 'Hôpital militaire', c: 'hopital', rc: 0.31, g: 'sante', sol: 'herbe', coins: ['caserne', 'jardin', 'haras', 'eglise'] },
    industrie: { n: 'Hôpital à pavillons', c: 'hopital', rc: 0.31, g: 'sante', sol: 'herbe', coins: ['academie', 'jardin', 'eglise', 'jardin'] },
    moderne: { c: 'e:hopital', cs: 0.5, r: ['n:immeuble', null, 'n:immeuble', '-', 'n:immeuble', null], d: 'parking' } } },
  { id: 'securite', nom: 'Police et pompiers', couleur: 0x3a4ab8, par: {
    gaulois: { n: 'Tour de guet', c: 'tour', rc: 0.27, g: 'guet', sol: 'terre', coins: ['longue', null, 'grenier'] },
    xviii: { n: 'Guet et gardes-pompes', c: 'tour', rc: 0.27, g: 'guet', coins: ['caserne', 'fontaine', 'puits'] },
    empire: { n: 'Sapeurs-pompiers et gendarmerie', c: 'caserne', rc: 0.29, g: 'guet', coins: ['haras', 'fontaine', 'tour'] },
    industrie: { n: 'Pompiers et gendarmerie', c: 'caserne', rc: 0.29, g: 'guet', coins: ['haras', 'fontaine', 'tour'] },
    moderne: { c: 'industrie:caserne', cs: 0.4, r: ['w:garage', 'n:immeuble', null, 'n:immeuble', 'w:garage', null] } } },
  { id: 'tourisme', nom: 'Station balnéaire', couleur: 0xf0c878, cote: true, par: { moderne: { d: 'plage', p: [['n:gratteciel', -0.45, -0.35], ['n:gratteciel', 0.1, -0.5], ['n:immeuble', 0.55, -0.2]] } } },
  { id: 'transports', nom: 'Pôle de transports', couleur: 0x2f8fd0, par: { moderne: { c: 'd:gareRoutiere', cs: 0.4, r: [null, 'm:immeubles', 'd:parcRelais', 'm:immeubles', null, 'm:immeubles'], rs: 0.42, d: 'degage' } } }, // (rs : l'échelle des décors de la couronne : le parc relais, ceux des spécialités, voir specialites/mobilite.js)
  { id: 'gare', nom: 'Gare', couleur: 0x2f5f9f, par: {
    xviii: { n: 'Relais de poste', c: 'haras', rc: 0.3, g: 'ecurie', sol: 'terre', coins: ['taverne', 'puits', 'hotel_particulier', 'grenier'], vif: [6, 7] },
    empire: { n: 'Poste et télégraphe Chappe', c: 'd:telegraphe', rc: 0.2, cs: 0.68, g: 'ecurie', sol: 'terre', coins: ['haras', 'taverne', 'comptoir', 'haras'], vif: [6, 7] },
    industrie: { n: 'Embarcadère du chemin de fer', c: 'gare', rc: 0.36, g: 'ind', coins: ['entrepot', 'taverne', 'forge', 'comptoir'], vif: [8, 6] }, moderne: { rues: false, d: 'gare' } } }, // (1816 : la gare des débuts, sa locomotive à vapeur) // (pas de rues : la voie ferrée du jeu arrive par le milieu d'un côté, voir DECOR.gare)
  { id: 'agricole', nom: 'Quartier agricole', couleur: 0xb8862e, par: {
    gaulois: { n: 'Champs et greniers', c: 'ferme', rc: 0.26, g: 'agri', sol: 'herbe', coins: ['grenier', null, 'longue', null, 'grenier'], vif: [4, 4] },
    romain: { n: 'Domaine de la villa', c: 'villa', rc: 0.29, g: 'agri', sol: 'herbe', coins: ['pistrinum', null, 'domus'], vif: [4, 4] },
    xviii: { n: 'Terroir et moulin', c: 'ferme', rc: 0.27, g: 'agri', sol: 'herbe', coins: ['moulin', 'vignoble', 'bergerie'], vif: [4, 4] },
    empire: { n: 'Grande ferme', c: 'ferme', rc: 0.29, g: 'agri', sol: 'herbe', coins: ['champ_patates', 'moulin', 'bergerie'], vif: [4, 4] },
    industrie: { n: 'Ferme modèle', c: 'ferme', rc: 0.29, g: 'agri', sol: 'herbe', coins: ['grenier', 'moulin', 'bergerie'], vif: [4, 5] },
    moderne: { c: '-', r: ['-', '-', '-', '-', '-', '-'], get sol() { return solAgricole(); }, dessin: dessinAgricole } } }, // (ses six secteurs : champs, fermes, serres, tours selon le niveau, voir Agricole.js ; sol : l'herbe de la saison)
  { id: 'fort', nom: 'Fort', couleur: 0x6a5a4a, par: {
    gaulois: { n: 'Oppidum fortifié', rues: false, mur: true, c: 'tour', g: 'camp', sol: 'terre', coins: ['grenier', 'longue', 'forge', 'cavalerieG'] },
    romain: { n: 'Castellum', rues: false, c: 'castrum', rc: 0.52, g: 'camp', sol: 'terre' },
    xviii: { n: 'Fort bastionné', rues: false, c: 'd:fort', rc: 0.56, g: 'camp', sol: 'herbe' },
  } },
  { id: 'militaire', nom: 'Base militaire', couleur: 0x5a6b3a, par: { moderne: { rues: false, d: 'baseMilitaire', sol: 0x9a9a84 } } }, // (mode militaire : caserne, blindés, aérodrome selon le niveau ; ses unités et extras : Militaire.js)
];

// ── Mode dense (STYLE.quartiers = 'dense', quartiers modernes seulement) ─────────────────────────────
// Pas de rues en étoile : des îlots en rangées parallèles aux six bords de la case, façades tournées vers les routes qui longent
// les bords (une marge libre de ~0,1 le long du bord), deux rangs dos à dos, une desserte, deux autres ; six allées piétonnes du
// milieu des bords à une petite place. Plus de rangs et plus haut à chaque niveau ; une silhouette par genre de quartier.
const SOL_DENSE = 0xbdb9b0, SOLS_DENSES = { res: 0x9dbb6a, loisir: 0x92c062, campus: 0x93bd66 }, PAVE_DENSE = 0xdcd8cf, GRAND = 1.12; // le sol entre les îlots, les allées et trottoirs ; les modèles de la couronne un peu plus gros
const APO = 0.7, ALLEE = 0.06, T30 = Math.tan(Math.PI / 6); // l'apothème des façades extérieures (bord de la case : 0,866), la largeur des allées
/** La place du milieu (rayon) : celle du marché au centre-ville (QuartiersVie), du cortège au gouvernement. */
const PLACE = { centre: 0.3, gouvernement: 0.2 };
/** Les décors qui laissent poser des îlots autour d'eux en mode dense (en plus de REMPLIT, CENTRAUX, ZONES) : (x, z) → réservé. */
const ZONES_DENSES = { parking: () => false, degage: () => false, siteEnergie: () => false, svcDegage: () => false, gare: (x, z) => Math.hypot(x, z) < GARE.halle || surVoie(x, z, GARE.couloir) || GARE.coins(x, z), plageStation: (x, z) => z > 0.2, pelouseParc: (x, z) => Math.hypot(x, z / 0.85) < 0.5 };
/** Le genre d'îlots de chaque quartier (FACADES) ; aucun pour le barrage et la réserve (un seul grand sujet). */
const GENRE = { residentiel: 'res', canal: 'res', centre: 'tour', commerce: 'com', industrie: 'ind', campus: 'campus', spatioport: 'campus',
  energie: 'nrj', hopital: 'sante', securite: 'secu', dechets: 'dechets', aqueduc: 'eau', dessalement: 'eau', epuration: 'eau', divertissement: 'loisir', tourisme: 'loisir',
  parc: 'loisir', transports: 'transport', gare: 'transport', aerodrome: 'transport', port: 'port', camp: 'camp', gouvernement: 'civique', diplomatique: 'civique', culte: 'civique', theatre: 'civique' };
const LARGES = ['ind', 'nrj', 'dechets', 'eau', 'port', 'transport', 'camp']; // des lots plus larges
const choix = (rng, l) => l[Math.floor(rng() * l.length)];
const MURS_RES = [0xf2e6d0, 0xe0a888, 0xe8c690, 0xbcd2e2, 0xf4efe6, 0xeec2b8, 0xd8e4c8, 0xc9a48a], TUILES = [0xc0573e, 0xb8653e, 0x8a5a4a, 0x6a6e7a];
const VIFS = [0xd8433a, 0xf2c94c, 0x3a6fd8, 0x3fa86b, 0xe2607e, 0xff8a3d], NEONS = [0xff4a7a, 0x3fd8ff, 0xffd24a, 0x7aff8a];
/** Le repère d'un îlot posé en (x, z), tourné de ry : (lx, lz, y) → { x, y, z, ry } (+z local : la façade). */
export const repere = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (lx = 0, lz = 0, y = 0) => ({ x: x + lx * c + lz * s, y: Y0 + y, z: z - lx * s + lz * c, ry }); };
/** Le même point, incliné de rx autour de l'axe x local (toits en sheds, stores, panneaux). */
const penche = (T, lx, lz, y, rx) => { const p = T(lx, lz, y); return { x: p.x, y: p.y, z: p.z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, p.ry, 0, 'YXZ')) }; };
/** Une bande de fenêtres par étage sur les quatre faces (allumées la nuit). */
const etages = (m, T, w, d, y0, y1, c = 0xfff0c8, pas = 0.03, lz = 0) => {
  let y = y0 + pas * 0.3;
  for (; y < y1 - pas * 0.45; y += pas) { m.win.box(w + 0.003, pas * 0.3, d + 0.003, c, T(0, lz, y)); det(m, 1).body.box(w + 0.012, 0.003, d + 0.012, 0xdedad2, T(0, lz, y - 0.003)); } // de près : un appui filant sous chaque bandeau
  if (y > y0 + pas) trumeaux(det(m, 2).body, T(0, lz), w, d, y0 + pas * 0.3 - 0.003, y - pas * 0.7 + 0.002, 0xe2ded6, 0.035, 1, 0.004); // et des trumeaux qui le coupent en fenêtres, sur la façade (côtés et dos touchent les voisins)
};
const acrotere = (m, T, w, d, h, c = 0xd8d4cc) => m.body.box(w + 0.006, 0.008, d + 0.006, c, T(0, 0, h));
/** Les îlots de chaque genre : f(m, T, w, d, h, rng) dessine un lot w × d (façade vers +z), de hauteur h environ. */
const FACADES = {
  res(m, T, w, d, h, rng) { // immeubles d'habitation (enduits de couleur, balcons, toit vert, gravier ou panneaux), maisons de ville, quelques tours
    const acc = choix(rng, [0xd86a4a, 0x4a8ac0, 0x6aa84a, 0xe8b040, 0xb06ab0, 0xf4f1ea]), r = rng();
    if (h < 0.1 || r < 0.2) { // trois maisons de ville étroites, façades de couleur, toits de tuiles
      for (let i = 0; i < 3; i++) { const lx = -w / 3 + i * w / 3, hh = 0.05 + (i % 2) * 0.014 + rng() * 0.01;
        m.body.box(w / 3 - 0.002, hh, d, choix(rng, MURS_RES), T(lx)); m.win.box(w / 3 * 0.6, 0.012, d + 0.003, 0xffe2a8, T(lx, 0, hh * 0.55));
        m.body.roof(d + 0.01, w / 3 + 0.002, 0.03, choix(rng, TUILES), { ...T(lx, 0, hh), ry: T().ry + Math.PI / 2 }); m.body.box(0.012, 0.022, 0.004, 0x5b3a1e, T(lx, d / 2 + 0.002));
        const a = det(m, 1).body, b = det(m, 2).body; // de près : appui, cheminée (niveau 1) ; rives du toit, marquise et seuil de la porte (niveau 2)
        a.box(w / 3 * 0.6 + 0.008, 0.003, d + 0.01, 0xdedad2, T(lx, 0, hh * 0.55 - 0.003)); a.box(0.012, 0.034, 0.012, 0x9a5a44, T(lx + w / 12, -d * 0.2, hh + 0.004)); a.box(0.016, 0.004, 0.016, 0x6a4a3a, T(lx + w / 12, -d * 0.2, hh + 0.038));
        for (const s of [-1, 1]) b.box(0.004, 0.005, d + 0.012, 0xeeeae2, T(lx + s * (w / 6 + 0.002), 0, hh - 0.004));
        b.box(0.02, 0.003, 0.01, 0xeeeae2, T(lx, d / 2 + 0.005, 0.024)); b.box(0.02, 0.003, 0.012, 0xcfc8bc, T(lx, d / 2 + 0.006)); }
      return;
    }
    if (r > 0.9) h *= 1.5; // (une tour d'habitation au-dessus des toits)
    m.body.box(w, h, d, choix(rng, MURS_RES), T()); etages(m, T, w, d, 0.01, h);
    for (let y = 0.036; y < h - 0.015; y += 0.03) for (const s of [-1, 1]) { m.body.box(w * 0.78, 0.006, 0.014, acc, T(0, s * (d / 2 + 0.007), y));
      if (s > 0) { det(m, 2).body.box(w * 0.78, 0.013, 0.002, 0xb4d2de, T(0, d / 2 + 0.013, y + 0.006)); det(m, 2).body.box(w * 0.78 + 0.002, 0.003, 0.004, 0x5a5f68, T(0, d / 2 + 0.013, y + 0.018)); } } // de près : garde-corps vitré et main courante, côté rue (derrière : le rang dos à dos)
    m.body.box(0.018, 0.026, 0.004, 0x4a4654, T(0, d / 2 + 0.002));
    acrotere(m, T, w, d, h); const t = rng();
    if (t < 0.35) m.body.box(w * 0.75, 0.006, d * 0.7, 0x7fae4a, T(0, 0, h + 0.006));
    else if (t < 0.65) m.body.box(w * 0.5, 0.004, d * 0.55, PAL.panel, penche(T, w * 0.12, 0, h + 0.009 + d * 0.107, -0.4)); // (son bas posé sur le toit, à côté du climatiseur)
    else { m.body.box(w * 0.85, 0.004, d * 0.8, 0xb8b4ac, T(0, 0, h + 0.0065)); m.body.box(0.02, 0.02, 0.02, 0x6a8ab0, T(w * 0.25, d * 0.15, h + 0.008)); }
    m.body.box(0.026, 0.02, 0.022, 0xcfcbc4, T(-w * 0.28, -d * 0.2, h + 0.006));
  },
  tour(m, T, w, d, h, rng) { // tour de bureaux : socle à vitrines, fût de verre, arêtes claires, couronne lumineuse ou antenne
    const v = choix(rng, [0x8fb8d8, 0x6f9cc0, 0xa8c8dc, 0x7aa0b8, 0xb8c8d0]), b = 0.84, H = h + 0.035;
    m.body.box(w, 0.035, d, 0xe6e2da, T()); m.win.box(w + 0.003, 0.016, d + 0.003, 0xfff0c8, T(0, 0, 0.008));
    m.body.box(w * b, h, d * b, v, T(0, 0, 0.035)); etages(m, T, w * b, d * b, 0.05, H, 0xdff0ff, 0.034);
    det(m, 1).body.box(w * 0.45, 0.004, 0.026, 0x4a4f58, T(0, d / 2 + 0.013, 0.026)); det(m, 1).body.box(0.004, 0.024, 0.006, 0x4a4f58, T(0, d / 2 + 0.002)); // de près : la marquise et le meneau de l'entrée
    for (const s of [-1, 1]) m.body.box(0.006, h, 0.006, 0xeef2f6, T(s * w * b / 2, d * b / 2, 0.035));
    const r = rng();
    if (r < 0.3) { const k = h * 0.14; m.body.box(w * 0.55, k, d * 0.55, v, T(0, 0, H)); m.body.box(0.004, 0.07, 0.004, 0xd8dce4, T(0, 0, H + k)); m.neon.box(0.008, 0.008, 0.008, 0xff3b3b, T(0, 0, H + k + 0.07)); }
    else if (r < 0.65) { m.body.box(w * b + 0.008, 0.012, d * b + 0.008, 0xeef2f6, T(0, 0, H)); m.neon.box(w * b + 0.01, 0.004, d * b + 0.01, choix(rng, [0x7fe0ff, 0xffd77a, 0xff8ad8]), T(0, 0, H - 0.008)); }
    else { m.body.box(w * b * 0.7, 0.03, d * b * 0.7, 0x4a5a6e, T(0, 0, H)); m.body.box(w * b * 0.5, 0.004, d * b * 0.4, 0x7fae4a, T(0, 0, H + 0.03)); } // (un attique sombre, une terrasse plantée)
  },
  com(m, T, w, d, h, rng) { // commerces : rez-de-chaussée vitré, store rayé, enseigne ; bureaux au-dessus ; panneau publicitaire sur le toit
    const r0 = 0.045, acc = choix(rng, VIFS), n = 4;
    m.body.box(w, r0, d, choix(rng, [0xf2efe8, 0xf4d8b0, 0xd8e8f0, 0xf0c8c0, 0xe0ecd0]), T()); m.win.box(w * 0.86, 0.026, 0.004, 0xfff0c8, T(0, d / 2 + 0.002, 0.004));
    m.body.box(w + 0.004, 0.008, d + 0.004, acc, T(0, 0, r0 - 0.007)); // (le bandeau de l'enseigne, tout autour ; un rien au-dessus du toit, qu'il couvre)
    for (let i = 0; i < n; i++) m.body.box(w * 0.9 / n, 0.003, 0.03, i % 2 ? 0xf6f2ea : acc, penche(T, -w * 0.45 + (i + 0.5) * w * 0.9 / n, d / 2 + 0.013, 0.032, 0.4));
    m.neon.box(w * 0.5, 0.01, 0.004, choix(rng, NEONS), T(0, d / 2 + 0.003, r0 - 0.008));
    const a = det(m, 1).body; a.box(w * 0.86 + 0.006, 0.005, 0.008, 0x8a8f99, T(0, d / 2 + 0.003)); a.box(0.018, 0.026, 0.006, 0x3d3a44, T(w * 0.3, d / 2 + 0.003, 0.004)); // de près : soubassement et porte (niveau 1), meneaux de la vitrine (niveau 2)
    for (let i = 1, k = Math.round(w * 0.86 / 0.022); i < k; i++) det(m, 2).body.box(0.0025, 0.026, 0.007, 0x4a4f58, T(-w * 0.43 + i * w * 0.86 / k, d / 2 + 0.003, 0.004));
    let H = r0;
    if (rng() < 0.4) { m.body.box(w * 0.94, 0.004, d * 0.9, choix(rng, [0xe8742e, 0x3fa86b, 0x2f8fd0, 0xd8433a]), T(0, 0, r0)); m.body.cyl(d * 0.22, d * 0.22, w * 0.8, 8, 0xbfe0f0, { ...T(w * 0.4, 0, r0), rz: Math.PI / 2 }); } // (une galerie basse à toit de couleur et verrière)
    else if (h > 0.08) { H = h; m.body.box(w * 0.9, h - r0, d * 0.82, choix(rng, [0x8fb8d8, 0x9ec4d8, 0x7aa8c8, 0xb0c8d8, 0xe8dcc8]), T(0, -d * 0.06, r0)); etages(m, T, w * 0.9, d * 0.82, r0, h, 0xdff0ff, 0.03, -d * 0.06); acrotere(m, (x, z, y) => T(x, z - d * 0.06, y), w * 0.9, d * 0.82, h); }
    if (rng() < 0.55) { for (const s of [-1, 1]) m.body.box(0.003, 0.03, 0.003, 0x5a5a62, T(s * w * 0.2, -d * 0.1, H)); m.neon.box(w * 0.55, 0.024, 0.004, choix(rng, NEONS), T(0, -d * 0.1, H + 0.026)); }
    else m.body.box(0.03, 0.018, 0.026, 0xc8ccd4, T(w * 0.2, -d * 0.15, H));
  },
  ind(m, T, w, d, h, rng) { // halle à sheds vitrés, bandeau de couleur, portes de quai ; silos, cheminée qui fume ou tuyauterie
    const r = rng(), silos = r < 0.35, wh = silos ? w * 0.68 : w, x0 = silos ? -w * 0.16 : 0, hh = 0.05 + h * 0.12, n = 3;
    const H = (lx, lz, y) => T(x0 + lx, lz, y);
    m.body.box(wh, hh, d, choix(rng, [0xc9d0d8, 0xb8c4cc, 0xd8d0c0, 0xa8b4c0]), H(0, 0, 0));
    m.body.box(wh + 0.004, 0.01, d + 0.004, choix(rng, [0x2f7fd0, 0xd8433a, 0xf08a24, 0x3fa86b]), H(0, 0, hh - 0.016));
    for (let i = 0; i < n; i++) { const lz = -d / 2 + (i + 0.5) * d / n; m.body.box(wh, 0.004, d / n * 1.1, 0x8a929c, penche(H, 0, lz, hh + 0.011, -0.42)); m.win.box(wh * 0.96, 0.02, 0.003, 0xdff0ff, H(0, lz + d / n * 0.48, hh)); }
    for (const s of [-1, 1]) m.body.box(0.024, 0.03, 0.004, 0x5a5f68, H(s * wh * 0.25, d / 2 + 0.002, 0));
    for (const s of [-1, 1]) { det(m, 1).body.box(0.03, 0.004, 0.012, 0xe8c040, H(s * wh * 0.25, d / 2 + 0.006, 0.03)); det(m, 1).body.box(0.028, 0.006, 0.008, 0x3d3a44, H(s * wh * 0.25, d / 2 + 0.006)); } // de près : linteaux et butoirs des portes (1) ; bardage, lanterneaux (2)
    trumeaux(det(m, 2).body, H(0, 0, 0), wh, d, 0, hh - 0.016, 0xb8bcc4, 0.018, 2, 0.002); for (const lx of [-0.3, 0, 0.3]) det(m, 2).body.cyl(0.006, 0.006, 0.026, 6, 0xd8dce2, H(wh * lx, 0, hh));
    if (silos) for (const lz of [-d * 0.22, d * 0.22]) { const p = T(w * 0.34, lz); m.body.cyl(0.016, 0.016, hh + 0.05, 8, 0xe4e4dc, p); m.body.cone(0.017, 0.014, 8, 0xbfc2c4, { ...p, y: p.y + hh + 0.05 }); }
    else if (r < 0.62) { const p = T(-w * 0.3, -d * 0.25, hh); m.body.cyl(0.008, 0.011, 0.12, 6, 0x9a5a44, p); m.body.cyl(0.0085, 0.0085, 0.01, 6, 0xf2f0ea, { ...p, y: p.y + 0.09 }); m.emitters.push({ x: p.x, y: p.y + 0.13, z: p.z, type: 'smoke_q', rate: 0.5 }); }
    else if (r < 0.85) { const a = T(-w * 0.45, d * 0.25, hh + 0.01), b = T(w * 0.45, d * 0.25, hh + 0.01), c = T(w * 0.45, d * 0.25, 0); m.body.pipe([[a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z]], 0.005, 0xd8a03a); }
  },
  campus(m, T, w, d, h, rng) { // facultés : brique et pierre, chaînes d'angle, toit d'ardoise, coupole d'observatoire ou verrière
    const brique = rng() < 0.5, mur = brique ? 0xb8674c : 0xeee8dc, r = rng();
    m.body.box(w, h, d, mur, T()); etages(m, T, w, d, 0.01, h, 0xffe6b8);
    for (const s of [-1, 1]) m.body.box(0.008, h, 0.008, brique ? 0xeee8dc : 0xb8674c, T(s * w / 2, d / 2));
    m.body.box(0.026, 0.034, 0.006, brique ? 0xeee8dc : 0x4a5a7a, T(0, d / 2 + 0.002));
    if (r < 0.45) return m.body.roof(w + 0.01, d + 0.01, 0.04, 0x55606e, T(0, 0, h));
    acrotere(m, T, w, d, h);
    if (r < 0.75) { const p = T(w * 0.15, 0, h + 0.008); m.body.cyl(0.026, 0.026, 0.02, 10, 0xeeeae2, p); m.body.ball(0.026, 0xdfe6ec, { x: p.x, y: p.y + 0.02, z: p.z, sy: 0.8 }, 1); }
    else m.win.box(w * 0.5, 0.03, d * 0.5, 0xcfe8f4, T(0, 0, h + 0.008));
  },
  nrj(m, T, w, d, h, rng) { // poste électrique (transformateurs à ailettes, clôture jaune), cuves, conteneurs de batteries ou pylône
    const r = rng();
    m.body.box(w, 0.004, d, 0xbdb6a6, T());
    if (r < 0.35) {
      for (const lx of [-w * 0.22, w * 0.22]) { m.body.box(0.036, 0.036, 0.03, 0x8a929c, T(lx)); for (const s of [-1, 1]) m.body.box(0.004, 0.03, 0.03, 0x6b7078, T(lx + s * 0.021)); for (let k = -1; k <= 1; k++) m.body.cyl(0.003, 0.003, 0.022, 4, 0xd8c8a0, T(lx + k * 0.011, 0, 0.036)); }
      m.body.box(w * 0.9, 0.022, 0.004, 0xe8c040, T(0, d / 2 - 0.004));
    } else if (r < 0.6) for (const lx of [-w * 0.22, w * 0.22]) { const p = T(lx), k = 0.06 + h * 0.3; m.body.cyl(0.03, 0.03, k, 12, 0xeceae4, p); m.body.cyl(0.031, 0.031, 0.008, 12, 0x2f7fd0, { ...p, y: p.y + k * 0.6 }); m.body.cyl(0.026, 0.03, 0.01, 12, 0xd8dce2, { ...p, y: p.y + k }); }
    else if (r < 0.75) { // salle des machines : bandeau, extracteurs, deux cheminées courtes
      const k = 0.06 + h * 0.2; m.body.box(w * 0.85, k, d * 0.7, 0xd8d4cc, T(0, -d * 0.1)); m.body.box(w * 0.85 + 0.004, 0.01, d * 0.7 + 0.004, 0xf2b033, T(0, -d * 0.1, k - 0.016)); m.win.box(w * 0.7, 0.012, d * 0.7 + 0.003, 0xfff0c8, T(0, -d * 0.1, k * 0.4));
      for (const lx of [-w * 0.25, w * 0.25]) m.body.cyl(0.009, 0.011, 0.05, 6, 0x8a929c, T(lx, -d * 0.2, k));
    } else if (r < 0.88) for (let i = -1; i <= 1; i++) { m.body.box(w * 0.85, 0.024, 0.024, 0xf2f2ee, T(0, i * d * 0.3)); m.neon.box(w * 0.85 + 0.002, 0.003, 0.025, 0x5ad86a, T(0, i * d * 0.3, 0.016)); }
    else { const P = (lx, lz, y) => { const p = T(lx, lz, y); return [p.x, p.y, p.z]; }, H = 0.16;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.seg(P(a * 0.025, b * 0.025, 0), P(0, 0, H), 0.0025, 0x8a929c);
      for (const y of [H * 0.7, H * 0.9]) m.body.seg(P(-0.05, 0, y), P(0.05, 0, y), 0.0025, 0x8a929c); }
  },
  sante(m, T, w, d, h, rng) { // pavillons hospitaliers : blanc, vitrages bleutés, bandeau rouge, croix sur le toit ou hélisurface
    const r = rng(); if (r < 0.3) h *= 0.55; // (une aile basse à toit-jardin)
    m.body.box(w, h, d, 0xf6f6f4, T()); etages(m, T, w, d, 0.01, h, 0xcfe8ff);
    m.body.box(w + 0.004, 0.008, d + 0.004, 0xe85a6a, T(0, 0, h - 0.012)); acrotere(m, T, w, d, h, 0xe6e6e2);
    if (r < 0.3) { m.body.box(w * 0.8, 0.006, d * 0.7, 0x86c25a, T(0, 0, h + 0.006)); m.body.box(w * 0.5, 0.004, 0.03, 0xd8433a, T(0, d / 2 + 0.015, 0.03)); }
    else if (r > 0.88) { m.body.cyl(0.034, 0.034, 0.004, 10, 0x3d3a44, T(0, 0, h + 0.008)); for (const s of [-1, 1]) m.body.box(0.004, 0.002, 0.022, 0xf6f6f4, T(s * 0.008, 0, h + 0.012)); m.body.box(0.016, 0.002, 0.004, 0xf6f6f4, T(0, 0, h + 0.012)); }
    else { m.body.box(0.034, 0.005, 0.01, 0xe03a3a, T(0, 0, h + 0.008)); m.body.box(0.01, 0.005, 0.034, 0xe03a3a, T(0, 0, h + 0.008)); }
    m.neon.box(0.014, 0.014, 0.003, 0xff4a5a, T(w * 0.3, d / 2 + 0.003, h * 0.7));
  },
  secu(m, T, w, d, h, rng) { // casernes et commissariats : remises à grandes portes, bandeau rouge ou bleu, mât radio, tour de manœuvre
    const pompiers = rng() < 0.5, c = pompiers ? 0xd8433a : 0x2f4fb8;
    m.body.box(w, h, d, pompiers ? 0xf0e6dc : 0xe6ecf4, T()); etages(m, T, w, d, 0.04, h); m.body.box(w + 0.004, 0.012, d + 0.004, c, T(0, 0, h - 0.014)); acrotere(m, T, w, d, h, c);
    m.body.box(w * 0.8, 0.004, d * 0.75, pompiers ? 0xb83a30 : 0x2a3f8a, T(0, 0, h + 0.006)); // (le toit à la couleur du service, lisible de haut)
    for (let i = -1; i <= 1; i++) m.body.box(w * 0.24, 0.032, 0.004, pompiers ? 0xc8322a : 0x4a4e58, T(i * w * 0.3, d / 2 + 0.002));
    const r = rng();
    if (pompiers && r < 0.5) { m.body.box(0.03, h + 0.07, 0.03, c, T(-w * 0.32, -d * 0.22)); m.body.box(0.034, 0.008, 0.034, 0xeeeeea, T(-w * 0.32, -d * 0.22, h + 0.07)); }
    else if (r > 0.75) { const p = T(w * 0.32, -d * 0.25, h); m.body.box(0.005, 0.1, 0.005, 0xb0b4bc, p); m.neon.box(0.008, 0.008, 0.008, 0xff3b3b, { ...p, y: p.y + 0.1 }); }
    m.neon.box(0.03, 0.005, 0.005, pompiers ? 0xff4a3a : 0x4a8aff, T(0, d / 2 + 0.003, 0.04));
  },
  dechets(m, T, w, d, h, rng) { // halle de tri à bandeau vert et bennes de couleur, tas de matières, ou conteneurs empilés
    const r = rng();
    m.body.box(w, 0.004, d, 0xa8a49a, T());
    if (r < 0.45) {
      m.body.box(w, 0.06, d * 0.7, 0xd8dcd0, T(0, -d * 0.15)); m.body.box(w + 0.004, 0.01, d * 0.7 + 0.004, 0x3fa86b, T(0, -d * 0.15, 0.049)); m.body.roof(w + 0.008, d * 0.7 + 0.008, 0.022, 0x8a929c, T(0, -d * 0.15, 0.06));
      for (let i = -1; i <= 1; i++) m.body.box(0.026, 0.014, 0.018, choix(rng, VIFS), T(i * w * 0.3, d * 0.36));
    } else if (r < 0.75) {
      for (const [lx, lz] of [[-w * 0.25, -d * 0.15], [w * 0.2, -d * 0.2], [0, d * 0.22]]) m.body.cone(0.032, 0.03 + rng() * 0.02, 6, choix(rng, [0x8a7a5a, 0x7a7a72, 0x9a8a6a, 0x5e7a3a]), T(lx, lz));
      m.body.box(0.03, 0.016, 0.02, choix(rng, VIFS), T(w * 0.32, d * 0.25));
    } else for (let i = 0; i < 6; i++) m.body.box(w * 0.42, 0.018, 0.024, choix(rng, [0x3a6fd8, 0xd8433a, 0x3fa86b, 0xf2c94c, 0x8a929c]), T((i % 2 - 0.5) * w * 0.48, ((i >> 1) % 2 - 0.5) * d * 0.5, (i >> 2) * 0.018));
  },
  eau(m, T, w, d, h, rng) { // bassin rond à pont racleur, réservoir blanc à ceinture bleue, ou station de pompage et ses conduites
    const r = rng(), p = T();
    if (r < 0.45) { m.body.cyl(d * 0.46, d * 0.48, 0.02, 14, 0xd8d4cc, p); m.body.cyl(d * 0.41, d * 0.41, 0.004, 14, 0x4fa6c8, { ...p, y: p.y + 0.018 }); m.body.box(d * 0.9, 0.008, 0.01, 0xe8c040, T(0, 0, 0.024)); }
    else if (r < 0.8) { m.body.cyl(d * 0.42, d * 0.42, 0.06 + h * 0.15, 14, 0xf2f2ee, p); m.body.cyl(d * 0.43, d * 0.43, 0.01, 14, 0x2f8fd0, { ...p, y: p.y + 0.04 }); m.body.cone(d * 0.43, 0.02, 14, 0xd8dce2, { ...p, y: p.y + 0.06 + h * 0.15 }); }
    else { m.body.box(w * 0.7, 0.05, d * 0.7, 0xe8e6e0, T()); m.body.box(w * 0.7 + 0.004, 0.01, d * 0.7 + 0.004, 0x2f8fd0, T(0, 0, 0.041)); const a = T(-w * 0.45, d * 0.3, 0.02), b = T(w * 0.45, d * 0.3, 0.02); m.body.seg([a.x, a.y, a.z], [b.x, b.y, b.z], 0.006, 0x4a8ab0, 6); }
  },
  loisir(m, T, w, d, h, rng) { // pavillons à toit pointu de couleur, petit hôtel à piscine, ou kiosque et parasols
    const r = rng(), c = choix(rng, VIFS);
    if (r < 0.4) { m.body.box(w * 0.7, 0.045, d * 0.7, 0xf6f2ea, T()); m.win.box(w * 0.5, 0.02, d * 0.72, 0xfff0c8, T(0, 0, 0.01)); m.body.cone(Math.max(w, d) * 0.55, 0.06, 4, c, { ...T(0, 0, 0.045), ry: T().ry + Math.PI / 4 }); }
    else if (r < 0.75) { m.body.box(w, h, d * 0.55, 0xf6f4ee, T(0, -d * 0.2)); etages(m, T, w, d * 0.55, 0.01, h, 0xcfe8f8, 0.03, -d * 0.2); for (let y = 0.03; y < h - 0.01; y += 0.03) m.body.box(w * 1.02, 0.004, 0.012, c, T(0, d * 0.08, y)); acrotere(m, T, w, d * 0.55, h); m.body.box(w * 0.75, 0.008, d * 0.28, 0xf0ece4, T(0, d * 0.3)); m.body.box(w * 0.65, 0.004, d * 0.2, 0x48c8e8, T(0, d * 0.3, 0.006)); }
    else { m.body.box(0.04, 0.035, 0.03, c, T(-w * 0.25, -d * 0.1)); m.body.box(0.046, 0.005, 0.036, 0xf6f2ea, T(-w * 0.25, -d * 0.1, 0.035)); for (let i = 0; i < 3; i++) { const lx = w * 0.05 + i * w * 0.14, lz = (i % 2 ? 0.2 : -0.2) * d; m.body.cyl(0.002, 0.002, 0.045, 4, 0xe8e4ec, T(lx, lz)); m.body.cone(0.026, 0.012, 8, VIFS[(i + 2) % 6], T(lx, lz, 0.04)); } }
  },
  transport(m, T, w, d, h, rng) { // dépôt à toit cintré et ses bus, ou parking à étages plein de voitures
    if (rng() < 0.5) { const p = T(w / 2, 0, 0.035); m.body.box(w, 0.035, d, 0xd8dce2, T()); m.body.cyl(d * 0.5, d * 0.5, w, 10, 0x8fb0c8, { x: p.x, y: p.y, z: p.z, ry: p.ry, rz: Math.PI / 2 }); m.win.box(w + 0.002, 0.012, d * 0.6, 0xdff0ff, T(0, 0, 0.02)); for (let i = -1; i <= 1; i += 2) m.body.box(0.022, 0.026, 0.004, 0x3d3a44, T(i * w * 0.25, d / 2 + 0.002)); return; }
    const n = 2 + Math.round(h * 8);
    const K = Math.min(n, 4), auto = () => choix(rng, [0xe0503a, 0x3a6fd8, 0xf2f0ea, 0xf2b033, 0x2f3446]);
    for (let k = 0; k <= K; k++) { m.body.box(w, 0.006, d, 0xc4c0b8, T(0, 0, k * 0.032)); m.body.box(w + 0.003, 0.008, 0.003, 0x2f8fd0, T(0, d / 2, k * 0.032 + 0.006));
      for (const s of [-1, 1]) for (const u of [-1, 1]) if (rng() < 0.8) m.body.box(w * 0.36, 0.01, 0.016, auto(), T(u * w * 0.22, s * d * 0.25, k * 0.032 + 0.006)); } // (des voitures à chaque étage, et sur le toit)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.008, K * 0.032, 0.008, 0xb8b4ac, T(a * w / 2, b * d / 2));
  },
  port(m, T, w, d, h, rng) { // entrepôt de quai à toit bas, ou piles de conteneurs
    if (rng() < 0.45) { m.body.box(w, 0.055, d, choix(rng, [0xc9b8a0, 0xb8c4cc, 0xd8d0c0]), T()); m.body.roof(w + 0.006, d + 0.006, 0.025, 0x6a7078, T(0, 0, 0.055)); for (let i = -1; i <= 1; i++) m.body.box(0.022, 0.03, 0.004, 0x5a5f68, T(i * w * 0.3, d / 2 + 0.002)); return; }
    m.body.box(w, 0.004, d, 0x8a8a86, T());
    for (let i = 0; i < 4; i++) for (let k = 0; k < 1 + Math.floor(rng() * 3); k++) m.body.box(w * 0.44, 0.017, d * 0.4, choix(rng, [0xd8433a, 0x3a6fd8, 0x3fa86b, 0xf2c94c, 0xe8742e, 0x8a929c]), T((i % 2 - 0.5) * w * 0.5, ((i >> 1) - 0.5) * d * 0.46, k * 0.017));
  },
  camp(m, T, w, d, h, rng) { // casernement vert olive à toit bas, ou hangar cintré
    if (rng() < 0.5) { m.body.box(w, 0.045, d * 0.8, 0x7a8a62, T()); m.body.roof(w + 0.006, d * 0.8 + 0.006, 0.02, 0x4a5640, T(0, 0, 0.045)); m.win.box(w * 0.8, 0.012, d * 0.8 + 0.003, 0xffe2a8, T(0, 0, 0.02)); return; }
    const p = T(w / 2); m.body.cyl(d * 0.5, d * 0.5, w, 10, 0x6a7a5a, { x: p.x, y: p.y, z: p.z, ry: p.ry, rz: Math.PI / 2 }); m.body.box(w * 0.4, 0.035, 0.004, 0x3d3a34, T(0, d / 2 - 0.002));
  },
  civique(m, T, w, d, h, rng) { // bâtiments publics : pierre claire, colonnade, fronton, toit d'ardoise ou de cuivre
    const toit = rng() < 0.5 ? 0x55606e : 0x6aa898;
    m.body.box(w, 0.012, d, 0xd8d0bc, T()); m.body.box(w * 0.92, h, d * 0.8, 0xece4d2, T(0, -d * 0.06, 0.012)); etages(m, T, w * 0.92, d * 0.8, 0.02, h + 0.012, 0xffe2a8, 0.032, -d * 0.06);
    for (let i = 0; i < 4; i++) m.body.box(0.006, h * 0.8, 0.006, 0xf6f2e8, T(-w * 0.3 + i * w * 0.2, d * 0.4, 0.012));
    m.body.box(w * 0.7, 0.01, 0.024, 0xf2ecdc, T(0, d * 0.38, 0.012 + h * 0.8)); m.body.roof(w * 0.96, d * 0.84, 0.04, toit, T(0, -d * 0.06, h + 0.012));
  },
};
/** La hauteur d'un lot du genre g au niveau n, à la distance r du milieu. */
function hauteurDense(g, n, r, rng) {
  const f = [2, 3, 4][n - 1] + Math.floor(rng() * (n + 1)); // étages
  if (g === 'tour') return (0.1 + n * 0.08) * (0.75 + rng() * 0.5) * (1.3 - r * 0.6);
  if (g === 'campus' || g === 'civique' || g === 'secu') return (f - 1) * 0.03 + 0.012;
  return f * 0.03 + 0.012;
}
/** Les allées piétonnes (ALLEES : du milieu de ces bords à la place de rayon p), et la place ; rend les voies des passants. */
const ALLEES = [0, 3];
/** Une allée piétonne droite de (x0, z0) à (x1, z1). */
const allee = (m, x0, z0, x1, z1) => m.body.box(ALLEE, 0.004, Math.hypot(x1 - x0, z1 - z0), PAVE_DENSE, { x: (x0 + x1) / 2, y: Y0, z: (z0 + z1) / 2, ry: Math.atan2(x1 - x0, z1 - z0) }); // (une avenue d'un bord à l'autre, celle du cortège de QuartiersVie)
function allees(m, p, rng) {
  const voies = [];
  m.body.hexp(p + 0.02, 0.004, PAVE_DENSE, { x: 0, y: Y0, z: 0, ry: Math.PI / 6 });
  m.body.cyl(0.05, 0.054, 0.014, 12, 0xe8e4dc, { y: Y0 }); m.body.cyl(0.044, 0.044, 0.004, 12, 0x48b8e0, { y: Y0 + 0.012 }); m.neon.cyl(0.004, 0.004, 0.05, 4, 0xe8f8ff, { y: Y0 + 0.012 }); // la fontaine
  for (let k = 0; k < 6; k++) if (!ALLEES.includes(k)) { const a = (k + 0.5) * Math.PI / 3; arbre(m, Math.sin(a) * (p - 0.03), Math.cos(a) * (p - 0.03), 'moderne', rng, 1.3); } // (entre les étals du marché : QuartiersVie)
  for (const k of ALLEES) {
    const a = (k + 0.5) * Math.PI / 3, s = Math.sin(a), c = Math.cos(a);
    lamp(m, s * 0.45 + c * 0.04, c * 0.45 - s * 0.04, Y0, 0.07);
    voies.push([[s * p, c * p], [s * 0.76, c * 0.76]]);
  }
  return voies;
}
const BORD = 0.866; // le milieu des côtés de la case, où les routes voisines arrivent (MID de Roads)
/** Mode dense : les chaussées du carrefour au milieu des côtés reliés (liens : bit k pour le côté k, voir Buildings.liensDe), comme les routes
 *  de case (asphalte, liserés, tirets) ; m.rues pour les voitures (Vehicles.rueVers), une place autour du carrefour (petite sans chaussée),
 *  l'avenue (ALLEES) éclairée ; rend les voies des passants. */
function chaussees(m, p, rng, liens = 63) {
  const W = demiLargeurRoute(), terre = STYLE.roads === 'terre', herbe = STYLE.plots === 'herbe', s0 = 2 * W; // (en deçà de s0 : le carrefour, où les chaussées se recouvrent)
  const asph = terre ? 0xb39a72 : herbe ? 0x807b76 : PAL.asph, peinture = herbe ? 0xf2c84a : 0xf4efe6; // (les couleurs de Roads)
  const R = (liens ? Math.max(p, s0 + 0.09) : p) + 0.05, voies = [];
  m.liens = liens;
  m.body.hexp(R, 0.004, PAVE_DENSE, { y: Y0 }); m.body.hexp(R - 0.03, 0.005, 0x76a84e, { y: Y0 }); // la place : un square planté (pelouse, bancs ; une fontaine sans chaussée)
  if (liens) m.body.hexp(s0 + 0.03, 0.006, PAVE_DENSE, { y: Y0 }); // (le carrefour, pavé)
  else { m.body.cyl(0.04, 0.044, 0.012, 12, 0xe8e4dc, { y: Y0 }); m.body.cyl(0.034, 0.034, 0.004, 12, 0x48b8e0, { y: Y0 + 0.011 }); m.neon.cyl(0.003, 0.003, 0.04, 4, 0xe8f8ff, { y: Y0 + 0.011 }); }
  for (let k = 0; k < 6; k++) if (!(liens >> k & 1) && (k % 2 || liens)) { const b = (k + 0.5) * Math.PI / 3, d = R * 0.62; m.body.box(0.03, 0.008, 0.008, 0x8a6a4a, { x: Math.sin(b) * d, y: Y0 + 0.004, z: Math.cos(b) * d, ry: b }); }
  for (let k = 0; k < 6; k++) {
    const b = k * Math.PI / 3; if (!liens || (liens >> k & 1 && liens >> (k + 5) % 6 & 1)) arbre(m, Math.sin(b) * (R - 0.04), Math.cos(b) * (R - 0.04), 'moderne', rng, 1.3); // (entre deux chaussées, ou autour de la petite place)
    if (!(liens >> k & 1)) continue; // (ni route ni quartier de ce côté : des îlots à la place)
    const a = (k + 0.5) * Math.PI / 3, s = Math.sin(a), c = Math.cos(a), at = (d, o, y) => ({ x: s * d + c * o, y, z: c * d - s * o, ry: a });
    m.body.box(2 * W, 0.005, BORD, asph, at(BORD / 2, 0, Y0));
    if (!terre) {
      for (const o of [-1, 1]) m.body.box(BORDURE_ROUTE, 0.002, BORD - s0, 0xe9e4d8, at((BORD + s0) / 2, o * (W + BORDURE_ROUTE / 2), Y0 + 0.004)); // (la bordure de pierre des avenues : en néon, elle brûlait la nuit)
      for (let d = s0 + 0.04; d < BORD - 0.04; d += 0.07) m.body.box(0.005, 0.002, 0.035, peinture, at(d + 0.0175, 0, Y0 + 0.005));
    }
    if (ALLEES.includes(k)) for (const o of [-1, 1]) lamp(m, at(0.5, o * (W + 0.03)).x, at(0.5, o * (W + 0.03)).z, Y0, 0.07);
    const pts = [[0, 0], [s * 0.45, c * 0.45], [s * BORD, c * BORD]];
    (m.rues ||= []).push(pts); voies.push(Object.assign([pts[0], pts[2]], { w: W + 0.012 })); // (w : la demi-largeur à laisser libre, trottoir compris)
  }
  return voies;
}
/** Le rayon au sol d'un modèle (au-dessus de sa parcelle). */
export const emprise = src => { let r = 0; const p = src.body.pos; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 0.036) r = Math.max(r, Math.hypot(p[i], p[i + 2])); return r || 0.3; };
/** Mode dense à chaussées : la place (x, z) d'un bâtiment de rayon r, hors des chaussées ; s'il y mord, il glisse au milieu de son coin entre
 *  deux chaussées, assez loin du carrefour, sans passer l'apothème des lots ; rend [x, z, f] (f < 1 : il rapetisse pour tenir). */
function degager(x, z, r, liens = 63) {
  const W = demiLargeurRoute() + 0.012, k = Math.PI / 3, th = Math.atan2(x, z), rho = Math.hypot(x, z);
  const mord = j => { const d = th - (j + 0.5) * k; return (Math.cos(d) > 0 ? rho * Math.abs(Math.sin(d)) : rho) < W + r; }; // (distance à la chaussée j, du carrefour au bord)
  if (![0, 1, 2, 3, 4, 5].some(j => liens >> j & 1 && mord(j))) return [x, z, 1];
  const f = Math.min(1, (APO / Math.cos(k / 2) - 2 * W) / ((2 + 1 / Math.cos(k / 2)) * r)), b = Math.round(th / k) * k;
  const d = Math.min(Math.max(rho, 2 * (W + r * f)), (APO - r * f) / Math.cos(k / 2)); // (entre les deux chaussées : 2 (W + r) ; dans la case : (APO - r) / cos 30°)
  return [Math.sin(b) * d, Math.cos(b) * d, f];
}
/** Remplit la case d'îlots, autour de ce qui est déjà posé (pris : [x, z, rayon]) et des zones de ses décors. */
export function densifier(m, q, decors, rng, n, pris, voies, o = {}) { // (o : les époques passées, QuartiersPasse.js : { F, large, hd, place, apo, remplir, pave, jardin, hauteur, zone })
  const g = GENRE[q.id], F = o.F || FACADES[g], large = o.large || (LARGES.includes(g) ? 1.3 : 1), apo = o.apo ?? APO, pave = o.pave === undefined ? PAVE_DENSE : o.pave;
  if (!F) return;
  const w0 = (0.1 + n * 0.012) * large, hd = o.hd ?? 0.047 + n * 0.006, place = o.place ?? PLACE[q.id] ?? 0.15, remplir = o.remplir ?? [0.72, 0.9, 1][n - 1];
  const zone = (x, z) => decors.some(d => (ZONES_DENSES[d] || ZONES[d])?.(x, z)) || (o.zone ? o.zone(x, z) : q.cote && z > 0.42);
  const faits = []; // les coins des lots déjà posés (ou laissés en jardin)
  /** Un lot de w × dd centré en (x, z), façade vers ry (le +z local) ; rend s'il a trouvé sa place (ni bâtiment, ni zone, ni voie, ni autre lot, ni hors de la case). */
  const lot = (x, z, ry, w, dd, jardin) => {
    const ux = Math.cos(ry), uz = -Math.sin(ry), vx = Math.sin(ry), vz = Math.cos(ry), rl = Math.hypot(w, dd) * 0.4;
    const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (ux * a * w + vx * b * dd) / 2, z + (uz * a * w + vz * b * dd) / 2]);
    if (coins.some(([u, v]) => DEDANS.some(([nx, nz]) => u * nx + v * nz > apo + 0.002)) || pris.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + rl)) return false;
    if ([...coins, [x, z]].some(([u, v]) => zone(u, v) || voies.some(s => dSeg(u, v, s) < (s.w ?? s.l ?? ALLEE / 2) + 0.004)) || faits.some(f => chevauche(f, coins))) return false;
    faits.push(coins);
    if (jardin || rng() > remplir) { (o.jardin || jardinDense)(m, x, z, ry, w, dd, g, rng); return true; } // (un lot libre : jardin ou parking, jamais un trou)
    if (pave) m.body.box(w + 0.012, 0.005, dd + 0.012, pave, { x, y: Y0, z, ry }); // le trottoir
    const h = o.hauteur ? o.hauteur() : hauteurDense(g, n, Math.hypot(x, z), rng); F(m, repere(x, z, ry), w, dd, h, rng); m.height = Math.max(m.height, Y0 + h + 0.1);
    return true;
  };
  // d'abord le long des chaussées (w : leur demi-largeur libre), de part et d'autre, façades sur la rue ; puis les rangs parallèles aux bords
  for (const v of voies) if (v.w) {
    const [[x0, z0], [x1, z1]] = v, L = Math.hypot(x1 - x0, z1 - z0), s = (x1 - x0) / L, c = (z1 - z0) / L;
    for (const o of [-1, 1]) for (let i = 0; i < 3; i++) {
      const t0 = v.w + 0.008 + i * (2 * hd + 0.03);
      for (let d = 0.12; d < L;) {
        const w = w0 * (0.8 + rng() * 0.4), e = d + w / 2, dd = Math.min(2 * hd, d * T30 - t0 - 0.006), t = t0 + dd / 2; // (moins profond vers le carrefour : la moitié du coin entre deux chaussées)
        if (dd > 0.07 && lot(x0 + s * e + o * c * t, z0 + c * e - o * s * t, Math.atan2(-o * c, o * s), w, dd, i > n)) d += w + 0.014; else d += 0.03;
      }
    }
  }
  // les rangs : profondeur du milieu du lot, et s'il tourne le dos au bord (deux rangs dos à dos, une desserte, deux autres)
  const rangs = []; for (let i = 0, d = apo - hd; i < 4; i++) { rangs.push([d, i % 2, i > n + 1]); d -= 2 * hd + (i % 2 ? 0.05 : 0.012); } // (au-delà du niveau : des jardins)
  for (let e = 0; e < 6; e++) {
    const a = (e + 0.5) * Math.PI / 3, nx = Math.sin(a), nz = Math.cos(a), tx = Math.cos(a), tz = -Math.sin(a);
    for (const [d, dos, jardin] of rangs) {
      if (d - hd < place) continue;
      const U = (d - hd) * T30 - 0.012; // (la demi-largeur du triangle de ce bord, côté milieu de la case)
      const t0 = m.liens != null ? (m.liens >> e & 1) * (demiLargeurRoute() + 0.02) : ALLEES.includes(e) ? ALLEE / 2 + 0.01 : 0; // (de part et d'autre de la chaussée ou de l'avenue de ce bord ; sans : le rang entier)
      for (const cote of t0 ? [-1, 1] : [1]) for (let t = t0 || -U; ;) {
        let w = w0 * (0.8 + rng() * 0.4); if (t + w > U) { w = U - t; if (w < w0 * 0.6) break; } // (le dernier lot prend ce qui reste)
        const c = (t + w / 2) * cote;
        t += w + 0.014;
        lot(nx * d + tx * c, nz * d + tz * c, a + (dos ? Math.PI : 0), w, 2 * hd, jardin);
      }
    }
  }
  // les époques passées : de petites maisons seules dans les trous qui restent (autour des monuments), façade vers le milieu ou vers le bord
  if (o.petits) for (let e = 0; e < 6; e++) {
    const a = (e + 0.5) * Math.PI / 3, nx = Math.sin(a), nz = Math.cos(a), tx = Math.cos(a), tz = -Math.sin(a), [w, dd] = o.petits;
    for (let d = apo - dd / 2; d > place + dd / 2; d -= 0.022) for (let u = -d * T30; u < d * T30; u += 0.022) lot(nx * d + tx * u, nz * d + tz * u, a + (d < 0.55 ? Math.PI : 0), w * (0.9 + rng() * 0.2), dd);
  }
}
const ACTIVITES = ['com', 'ind', 'nrj', 'dechets', 'eau', 'port', 'transport', 'tour', 'sante', 'secu'];
/** Mode dense : un lot libre de w × dd en (x, z), tourné de ry. Chez les activités, un parking (enrobé, places, voitures) ;
 *  ailleurs un jardin : pelouse, haie au fond, un ou deux arbres, et parfois une piscine, un potager ou des jeux. */
function jardinDense(m, x, z, ry, w, dd, g, rng) {
  const T = repere(x, z, ry);
  if (ACTIVITES.includes(g)) {
    m.body.box(w, 0.004, dd, 0x5f6268, T(0, 0, 0.001));
    const n = Math.max(2, Math.floor(w / 0.034)), p = w / n;
    for (let i = 0; i < n; i++) {
      const lx = -w / 2 + (i + 0.5) * p;
      m.body.box(0.003, 0.002, dd * 0.42, 0xe6e6e0, T(lx - p / 2, dd * 0.25, 0.005)); m.body.box(0.003, 0.002, dd * 0.42, 0xe6e6e0, T(lx - p / 2, -dd * 0.25, 0.005));
      for (const lz of [-dd * 0.25, dd * 0.25]) if (rng() < 0.55) { const c = choix(rng, [...VIFS, 0xe8e8ea, 0x30343a, 0x9aa0a8]); m.body.box(p * 0.55, 0.011, dd * 0.3, c, T(lx, lz, 0.005)); m.body.box(p * 0.48, 0.008, dd * 0.16, c, T(lx, lz, 0.016)); }
    }
    return;
  }
  m.body.box(w, 0.004, dd, 0x76a84e, T(0, 0, 0.001)); // la pelouse
  m.body.box(w, 0.016, 0.012, 0x3f6a32, T(0, -dd / 2 + 0.006, 0.005)); // la haie au fond
  const r = rng();
  if (r < 0.3 && g === 'res') { m.body.box(w * 0.44, 0.003, dd * 0.4, 0xe2d6bc, T(-w * 0.12, dd * 0.06, 0.005)); m.body.box(w * 0.36, 0.004, dd * 0.3, 0x48b6e2, T(-w * 0.12, dd * 0.06, 0.006)); } // une piscine et sa plage
  else if (r < 0.5) for (let i = 0; i < 3; i++) m.body.box(w * 0.4, 0.006, 0.008, i % 2 ? 0x5e8a3a : 0x7a5a3c, T(-w * 0.15, -dd * 0.12 + i * 0.016, 0.005)); // un potager
  else if (r < 0.65) { m.body.box(0.024, 0.003, 0.024, 0xd8b878, T(-w * 0.14, 0, 0.005)); m.body.box(0.004, 0.026, 0.024, choix(rng, VIFS), T(-w * 0.14 - 0.012, 0, 0.005)); m.body.box(0.02, 0.004, 0.004, choix(rng, VIFS), T(-w * 0.14, 0, 0.026)); } // des jeux : bac à sable, portique
  arbre(m, T(w * 0.28, 0).x, T(w * 0.28, 0).z, 'moderne', rng, 1 + rng() * 0.4);
  if (w > 0.1 && rng() < 0.5) arbre(m, T(-w * 0.34, -dd * 0.2).x, T(-w * 0.34, -dd * 0.2).z, 'moderne', rng, 0.8 + rng() * 0.3);
}
/** Les normales des six bords de la case (un point p est dedans si p · n <= apothème pour chacune). */
const DEDANS = [0, 1, 2, 3, 4, 5].map(e => [Math.sin((e + 0.5) * Math.PI / 3), Math.cos((e + 0.5) * Math.PI / 3)]);
/** Deux quadrilatères convexes (leurs coins dans l'ordre) se recouvrent-ils ? (axes séparateurs ; se toucher n'est pas se recouvrir) */
const chevauche = (A, B) => ![A, B].some(P => P.some(([px, pz], i) => {
  const [qx, qz] = P[(i + 1) % 4], ax = qz - pz, az = px - qx, a = A.map(([x, z]) => x * ax + z * az), b = B.map(([x, z]) => x * ax + z * az), l = Math.hypot(ax, az) * 0.003;
  return Math.max(...a) <= Math.min(...b) + l || Math.max(...b) <= Math.min(...a) + l;
}));

const TROTTOIR = 0xa3a29c; // le liseré des cases modernes, le même partout (les époques passées n'en ont pas)
/** Assemble le quartier q (une ligne de QUARTIERS) à l'époque ep. */
function construire(q, s, ep, rng, niveau = 3, liens = 63) {
  if (s.g) return construirePasse(q, s, ep, rng, niveau, liens); // (les époques passées, sauf les dessins gardés)
  const m = M(), P = palDe(ep), dense = ep === 'moderne' && STYLE.quartiers === 'dense';
  if (ep !== 'moderne') solPasse(m, P.sol, false, q.id.length); // (sans contour : il se fond dans la carte)
  else { m.body.hexp(0.9, Y0, s.sol ?? (dense ? SOLS_DENSES[GENRE[q.id]] ?? SOL_DENSE : P.sol)); m.body.hexRing(0.9, 0.82, Y0 + 0.001, TROTTOIR); }
  m.height = 0.2;
  if (q.cote) { // l'eau devant le quai (+z : côté de la mer), et une barque qui y croise
    eau(m, 1.5, 0.22, 0, 0.72, ep); box(m, 1.5, 0.03, 0.05, P.pierre, 0, 0.6, Y0 - 0.005);
    const b = geoDe(g => { g.box(0.06, 0.03, 0.2, 0xf0ece4); g.box(0.05, 0.04, 0.06, 0x3a6fd8, { y: 0.03, z: -0.04 }); });
    if (!s._dessins) anime(m, b, [[-0.65, 0.76], [0.65, 0.76]], 0.03, {}, 5, Y0 - 0.006); // (pas avec des spécialités : elle traverserait leurs navires et leurs pontons)
  }
  const centre = s.c === '-' && s.r?.length ? [].concat(s.d || []).find(d => CENTRAUX.includes(d)) : null; // un monument du milieu de la place : posé dans un secteur, comme les autres
  for (const d of [].concat(s.d || [])) if (d !== centre && !(dense && d === 'parking')) DECOR[d](m, ep, rng, niveau); // (mode dense : des îlots à la place des parkings)
  let k = 0;
  const pris = []; // ce qui occupe le sol (x, z, rayon), pour les petits bâtiments de remplissage
  const poser = (e, x, z, sc, ry, princ) => {
    if (dense && (e === null || e === 'n:immeuble' || e === 'n:maison')) return; // (mode dense : la place d'un jardin ou d'un immeuble ordinaire revient aux îlots)
    if (dense && sc < 0.5 && !/^(d:|n:|-$)/.test(typeof e === 'string' ? e : e.k)) sc *= GRAND; // (les modèles en miniature, un peu plus gros ; pas les grands sujets, les décors ni les bâtiments natifs)
    let src, so, rp = e === null ? 0.1 : e === '-' ? 0.24 : typeof e === 'string' && e.startsWith('n:') ? (dense && { 'n:gratteciel': 0.14, 'n:immeuble': 0.2 }[e]) || 0.22 : sc * (dense ? 0.52 : 0.6);
    if (e !== null && e !== '-' && !/^(d:|n:)/.test(typeof e === 'string' ? e : '')) { const o = typeof e === 'string' ? { k: e } : e; src = modeleDe(o.k, ep, rng, o.v ?? k++, o.col); so = sc * (o.s ?? 1); } // (o.s : plus petit ou plus grand que les autres)
    const dec = typeof e === 'string' && e.startsWith('d:') ? M() : null; if (dec) DECOR[e.slice(2)](dec, ep, rng);
    if (dense && m.rues && traversable(s) && e !== '-') { let f; [x, z, f] = degager(x, z, src ? emprise(src) * so : dec ? emprise(dec) * sc : rp * 0.85, m.liens); sc *= f; so *= f; rp *= f; } // (pas sur les chaussées du carrefour ; celles d'un quartier sans carrefour partent de ses bâtiments)
    else if (!dense && !q.cote && (src || dec)) { const r = (src ? emprise(src) * so : emprise(dec) * sc) * 0.8, d = hexN(x, z), lim = 0.77 - r; if (d > lim) { const f = Math.max(0, lim) / d; x *= f; z *= f; } } // (rien ne dépasse du sol du quartier : on le rapproche du milieu)
    pris.push([x, z, rp + (princ ? 0.07 : 0)]); // (le principal garde une petite place autour de lui)
    if (e === '-') return;
    if (e === null) return garnir(m, x, z, ep, rng);
    if (dec) return incruster(m, dec, x, z, sc, ry);
    if (typeof e === 'string' && e.startsWith('n:')) return natif(m, e.slice(2), x, z, ry, rng, k++, q.id === 'centre'); // (les plus hautes tours au centre-ville)
    incruster(m, src, x, z, so, ry, Y0 - (src.usesPlot ? 0.035 * so : 0));
  };
  // les rues : en étoile entre les bâtiments autour d'une place, ou d'un bâtiment à l'autre et vers le bord de la case
  const voies = [];
  const jx = (rng() - 0.5) * 0.16, jz = (rng() - 0.5) * 0.16; // le carrefour : un peu à côté du milieu, sans place ni monument
  const pietons = dense && s.rues !== false && s.rues !== 'acces'; // (mode dense : six chaussées là où le mode normal a ses rues en étoile, sinon des allées piétonnes)
  if (dense && traversable(s)) voies.push(...chaussees(m, PLACE[q.id] ?? 0.15, rng, liens));
  else if (pietons && !s.p?.length) voies.push(...allees(m, PLACE[q.id] ?? 0.15, rng));
  else if (traversable(s)) {
    for (let k = 0; k < 6; k++) { // de ce carrefour vers chaque bord ; jusqu'au milieu du bord (raccord avec la rue du voisin) seulement du côté d'un quartier ou d'une route (liens)
      const a = (k + 0.5) * Math.PI / 3, b = a + (rng() - 0.5) * 0.25, rm = 0.45 + (rng() - 0.5) * 0.1, relie = liens >> k & 1;
      const pts = [[jx, jz], [Math.sin(b) * rm, Math.cos(b) * rm], ...(relie ? [[Math.sin(a) * 0.88, Math.cos(a) * 0.88]] : [])];
      for (let i = 1; i < pts.length; i++) { rue(m, ep, ...pts[i - 1], ...pts[i]); voies.push([pts[i - 1], pts[i]]); }
      if (relie) (m.rues ||= []).push(pts); // (les voitures de la carte les suivent : Vehicles)
    }
    m.body.hexp(0.06, 0.006, rueDe(ep).c, { x: jx, y: Y0, z: jz });
    for (let k = 0; k < 6; k += 2) { const a = (k + 0.5) * Math.PI / 3, d = 0.07; garnirRue(m, ep, Math.sin(a) * 0.7 + Math.cos(a) * d, Math.cos(a) * 0.7 - Math.sin(a) * d); }
  } else if (s.rues !== false && s.p?.length) {
    const pts = s.p.filter(([, , z]) => !(q.cote && z > 0.2)).map(([, x, z]) => [x, z]);
    if (pietons) voies.push(...allees(m, PLACE[q.id] ?? 0.15, rng));
    if (s.rues !== 'acces' && !dense) for (let i = 1; i < pts.length; i++) { rue(m, ep, ...pts[i - 1], ...pts[i]); voies.push([pts[i - 1], pts[i]]); }
    if (s.rues === 'acces' || (ep === 'moderne' && q.cote) || !pts.length) { if (!dense) for (const [x, z] of pts) { const d = Math.hypot(x, z); if (d < 0.15) continue; const v = [[x, z], [x / d * 0.88, z / d * 0.88]]; rue(m, ep, ...v[0], ...v[1]); voies.push(v); }
    } else for (let k = 0; k < 6; k++) if (liens >> k & 1) { // (du bâtiment le plus proche au milieu de chaque côté relié, où arrivent les routes et les rues des voisins ; mode dense : ces seules chaussées, entre les îlots)
      const a = (k + 0.5) * Math.PI / 3, b = [Math.sin(a) * BORD, Math.cos(a) * BORD], p = pts.reduce((u, w) => Math.hypot(w[0] - b[0], w[1] - b[1]) < Math.hypot(u[0] - b[0], u[1] - b[1]) ? w : u);
      rue(m, ep, ...p, ...b); voies.push([p, b]); (m.rues ||= []).push([p, b]);
    }
  }
  for (const v of s.v || []) { if (dense) allee(m, ...v[0], ...v[1]); else rue(m, ep, ...v[0], ...v[1]); voies.push(v); } // (mode dense : allées piétonnes)
  if (s.p) for (const [cle, x, z, sc, ry = 0] of s.p) poser(cle, x, z, sc, ry);
  const J = (d) => (rng() - 0.5) * d; // un peu de désordre : rien n'est aligné au cordeau
  // pas de bâtiment au milieu : le principal (s.c, ou le monument central) prend un des six secteurs entre les rues, de préférence
  // celui d'un jardin ou d'un vide ; s'il n'y en a pas, il partage un secteur (devant, l'autre derrière, plus petit)
  const r = (s.r || []).map((e, i) => niveau === 3 ? e : niveau === 1 && i % 2 && e !== '-' ? null /* (niveau 1 : un bâtiment sur deux est encore un jardin) */ : e === 'n:gratteciel' && (niveau === 1 || i % 2) ? 'n:immeuble' : e), R = s.R || 0.55, princ = s.c && s.c !== '-' ? s.c : centre ? 'd:' + centre : null;
  let ip = -1, seul = false;
  if (princ && r.length) {
    const libres = r.map((e, i) => i).filter(i => r[i] === null || r[i] === '-');
    seul = libres.length > 0; ip = seul ? libres[Math.floor(rng() * libres.length)] : Math.floor(rng() * r.length);
  }
  if (centre) r.forEach((e, i) => { if (e === '-') r[i] = null; }); // (les vides gardés devant le monument deviennent des jardins)
  r.forEach((e, i) => {
    const a = i * Math.PI / 3 + J(e === null ? 0.5 : 0.14);
    if (i === ip) {
      const sc = Math.min(s.cs || 0.42, centre ? 0.62 : 0.4) * (seul ? 1.15 : 0.85), rp = seul ? R : 0.42;
      poser(princ, Math.sin(a) * rp, Math.cos(a) * rp, sc, a + Math.PI + J(0.3), true);
      if (seul) return;
      poser(e, Math.sin(a) * 0.72, Math.cos(a) * 0.72, (s.rs || 0.32) * 0.75, a + Math.PI + J(0.6)); return;
    }
    const d = R + J(e === null ? 0.16 : 0.08); poser(e, Math.sin(a) * d, Math.cos(a) * d, (s.rs || 0.32) * (0.9 + J(0.2)), a + Math.PI + J(0.6)); // façades à peu près tournées vers le carrefour
  });
  if (princ && !r.length) poser(princ, J(0.05), J(0.05), s.cs || 0.42, J(0.5), true); // (un quartier sans couronne : son seul bâtiment)
  // remplir : des petits bâtiments le long des rues, dans ce qui reste libre (ni rue, ni bâtiment, ni eau)
  const decors = [].concat(s.d || []);
  if (dense) { if (decors.every(d => REMPLIT.includes(d) || CENTRAUX.includes(d) || ZONES[d] || ZONES_DENSES[d])) densifier(m, q, decors, rng, niveau, pris, voies); }
  else if (voies.length && !s.dessin && decors.every(d => REMPLIT.includes(d) || CENTRAUX.includes(d) || ZONES[d])) { // (pas chez un quartier qui dessine ses secteurs)
    const entrepot = q.id === 'industrie' || q.id === 'camp', grand = entrepot || ep === 'moderne', pas = grand ? 0.12 : 0.075, ray = grand ? 0.055 : 0.034;
    const dense = (q.id === 'centre' || q.id === 'residentiel') && niveau === 3; // ailleurs : un seul rang, des trous et des arbres, pour laisser voir le monument
    const libre = (x, z, off) => hexN(x, z) < 0.71 && !(q.cote && z > 0.42) && !decors.some(d => ZONES[d]?.(x, z))
      && voies.every(v => dSeg(x, z, v) > off - 0.006) && !pris.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + ray);
    // des rangées le long de chaque rue, des deux côtés, façade sur la rue ; une seconde rangée derrière dans les quartiers denses
    const dw = demiLargeurRoute() - 0.025; // (les rangs étaient réglés pour des rues de 0,05 : ils s'écartent avec la largeur des routes)
    for (const off of (grand ? [0.09] : dense ? [0.066, 0.14] : [0.066]).map(o => o + dw)) for (const [[x0, z0], [x1, z1]] of voies) {
      const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, ry = Math.atan2(-uz, ux);
      for (const c of [-1, 1]) for (let d = pas * 0.6; d < L - pas * 0.4; d += pas) {
        const x = x0 + ux * d - uz * off * c, z = z0 + uz * d + ux * off * c;
        if (!libre(x, z, off)) continue;
        const h = rng(), verdure = !dense && !grand && h < 0.16;
        if ((!dense && !grand && h > 0.8) || (niveau === 1 && h > 0.45) || (niveau === 2 && h > 0.85)) continue; // (un trou dans le rang ; peu de maisons aux premiers niveaux)
        if (verdure) arbre(m, x, z, ep, rng, 1 + rng() * 0.5); else maisonnette(m, ep, x, z, ry, rng, entrepot, q.id === 'centre' ? { toit: 0x56606e, h: 1.5 } : undefined); // (au centre : ardoise, plus hautes)
        pris.push([x, z, ray]);
      }
    }
  }
  const vif = { centre: [7, 2], residentiel: [6, 2], commerce: [8, 1], gouvernement: [4, 1], industrie: [3, 2], port: [4, 1] }[q.id] || [4, 1];
  circulation(m, ep, voies, rng, ...vif.map(n => Math.max(1, Math.round(n * niveau / 3))));
  for (const [sp, k] of s._dessins || []) sp.dessin?.(m, rng, k, niveau, OUTILS); // les spécialités qui dessinent elles-mêmes (Specialites.js)
  if (s.dessin) for (const k of [0, 1]) if (!s._dessins?.some(([, j]) => j === k)) s.dessin(m, rng, k, niveau, OUTILS); // (un quartier qui dessine lui-même ses emplacements libres : l'agricole)
  for (const rf of m.roofs) roofProps(m, rf, rng); // les toits des bâtiments natifs : clims, antennes, comme dans la démo
  m.height = Math.max(m.height, ...m.roofs.map(rf => rf.y));
  return m;
}

/** Une route entre deux quartiers voisins (une case entre eux) : segments [[x0, z0], [x1, z1]] dans la case, d'un bord à l'autre ;
 *  la rue de l'époque, des arbres et des lumières sur le bas-côté, des passants et un véhicule. */
export function liaison(ep, segs, rng) {
  const m = M(); m.height = 0.2;
  segs.forEach(([[x0, z0], [x1, z1]], i) => {
    rue(m, ep, x0, z0, x1, z1);
    const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, at = (t, d) => [x0 + (x1 - x0) * t + nx * d, z0 + (z1 - z0) * t + nz * d];
    for (let k = 0; k < 3; k++) if (rng() < 0.7) arbre(m, ...at(0.15 + k * 0.3 + (rng() - 0.5) * 0.12, (k + i) % 2 ? 0.14 + rng() * 0.1 : -0.14 - rng() * 0.1), ep, rng, 1 + rng() * 0.4);
    garnirRue(m, ep, ...at(0.5, 0.07));
  });
  if (segs.length > 1) m.body.hexp(0.05, 0.005, rueDe(ep).c, { x: segs[0][1][0], y: Y0, z: segs[0][1][1] }); // (le coude)
  circulation(m, ep, segs, rng, 1, 1);
  return m;
}

/** Les états d'un quartier : ses variantes au catalogue (it.variant est l'indice) ; voir QuartiersVie pour les changer. */
export const ETATS = ['niveau1', 'niveau2', 'niveau3', 'chantier', 'ruine', 'friche'];
/** Un quartier en chantier : sol de terre, grues dont la flèche tourne, carcasses d'immeubles dans leurs échafaudages, tas de matériaux, camions. */
function chantier(q, ep, rng) {
  const m = M(), P = palDe(ep), bois = ep !== 'moderne';
  if (ep === 'moderne') { m.body.hexp(0.9, Y0, 0x9a8466); m.body.hexRing(0.9, 0.82, Y0 + 0.001, TROTTOIR); } else solPasse(m, 0x9a8466);
  m.height = 0.5;
  for (const [x, z, w, d, n] of [[-0.3, -0.25, 0.22, 0.18, 3], [0.3, 0.1, 0.18, 0.2, 2], [-0.1, 0.38, 0.16, 0.14, 1]]) {
    for (let k = 0; k < n; k++) m.body.box(w, 0.008, d, bois ? P.bois : 0xc8c6c0, { x, y: Y0 + k * 0.06 + 0.05, z }); // dalles
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.008, n * 0.06 + 0.05, 0.008, bois ? P.bois : 0xb8b4ac, { x: x + a * w / 2, y: Y0, z: z + b * d / 2 }); // poteaux
    m.body.box(w + 0.02, 0.004, 0.006, 0xd88a3a, { x, y: Y0 + n * 0.03 + 0.03, z: z + d / 2 + 0.012 }); // échafaudage (garde-corps)
  }
  for (const [x, z] of [[0.45, -0.35], [-0.5, 0.15], [0.1, -0.5]]) m.body.cone(0.06, 0.04, 6, [0xb8a27a, 0x8a8680, 0xa8553a][Math.floor(rng() * 3)], { x, y: Y0, z }); // tas de sable, gravier, briques
  const grues = bois ? [] : [[0.05, -0.05], [-0.42, -0.45]];
  grues.forEach(([x, z], k) => {
    m.body.box(0.018, 0.48, 0.018, 0xf2c94c, { x, y: Y0, z }); m.body.box(0.05, 0.02, 0.05, 0x5a5a62, { x, y: Y0, z });
    m.parts.push({ id: 'grue' + k, geo: geoDe(g => { g.box(0.36, 0.014, 0.014, 0xf2c94c, { x: 0.1 }); g.box(0.05, 0.03, 0.03, 0x5a5a62, { x: -0.1, y: -0.008 }); g.box(0.004, 0.08, 0.004, 0x3a3a3a, { x: 0.22, y: -0.08 }); }), pivot: [x, Y0 + 0.48, z], axis: 'y', speed: k ? -0.3 : 0.22 });
  });
  if (bois) for (const [x, z] of [[0.05, -0.05]]) { m.body.box(0.012, 0.24, 0.012, P.bois, { x, y: Y0, z }); m.body.box(0.14, 0.01, 0.01, P.bois, { x: x + 0.05, y: Y0 + 0.24, z }); } // une chèvre de levage en bois
  const voies = [[[-0.8, 0.0], [0.6, 0.0]], [[0.0, 0.75], [0.0, -0.6]]];
  for (const v of voies) rue(m, ep, ...v[0], ...v[1]);
  circulation(m, ep, voies, rng, 3, 2);
  return m;
}
/** Un quartier abîmé : en ruine (calciné, fumant, sans âme qui vive ni lumière) ou à l'abandon (délavé, envahi de broussailles). */
function abime(m, etat, rng) {
  if (etat !== 'ruine' && etat !== 'friche') return m;
  const c = m.body.col, gris = [0.52, 0.56, 0.46];
  for (let i = 0; i < c.length; i += 3) for (let k = 0; k < 3; k++) c[i + k] = etat === 'ruine' ? c[i + k] * 0.26 + 0.03 : c[i + k] * 0.45 + gris[k] * 0.45;
  m.win = new Geo(); m.neon = new Geo(); m.parts = []; m.emitters = []; delete m.d1; delete m.d2; // (ni lumière ni détails de près)
  for (let k = 0; k < (etat === 'ruine' ? 5 : 26); k++) {
    const a = rng() * 6.283, d = Math.sqrt(rng()) * 0.75, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (etat === 'ruine') m.emitters.push({ x, y: Y0 + 0.05, z, type: k % 2 ? 'smoke_q' : 'dark_q', rate: 1.2 });
    else m.body.ball(0.025 + rng() * 0.03, [0x5e8a3a, 0x6a9a44, 0x7a8a3a][k % 3], { x, y: Y0 + 0.01, z });
  }
  return m;
}

/** La spécification d'un quartier à une époque, ou rien s'il n'existe pas encore. */
export const specDe = (q, ep) => (ep in q.par ? q.par[ep] : XVIII.includes(ep) ? q.par.xviii : null); // (null : ce quartier n'existe plus à cette époque)
/** Les types du catalogue des quartiers d'une époque, dans l'ordre de QUARTIERS. */
export const quartiersDe = ep => QUARTIERS.filter(q => specDe(q, ep)).map(q => `${ep}_q_${q.id}`);

/** Un quartier traversable a des rues de bord à bord (en étoile ; en mode dense, ses chaussées vers les côtés reliés : CATALOG.liens, voir
 *  Buildings.relier) ; à refaire quand sa spécification change (baseModerne), sinon ses chaussées partent vers les six côtés. */
const traversable = s => s.rues !== false && !!(s.c || s.r?.length);
function traverser(id, s) { const c = CATALOG[id]; c.traverse = traversable(s) || (s.rues !== false && s.rues !== 'acces' && !!s.p?.length && c.rule !== 'coast'); if (c.rule === 'coast' && s.g) c.traverse = false; c.liens = c.traverse; } // (liens : ses rues ne vont qu'aux côtés reliés, Buildings.relier) (au bord de l'eau : pas traversable, tourné vers la mer ses côtés ne tombent pas sur ceux de la grille)
CATEGORIES.quartiers = 'Quartiers';
Object.assign(DECOR, DECORS_PASSE);
/** Les époques passées ont une cheminée ou un foyer par maison : à plein débit, leurs fumées cachent le quartier. */
const moinsDeFumee = (m, ep) => { if (ep !== 'moderne') for (const f of m.emitters) f.rate *= ep === 'industrie' ? 0.35 : 0.5; return m; };
for (const q of QUARTIERS) for (const [style, S] of Object.entries({ inde: INDE, ottoman: OTTOMAN, maghreb: MAGHREB })) if (S[q.id]) q.par[style] = S[q.id]; // (QuartiersInde.js, QuartiersOrient.js : des styles, pas des époques)
for (const ep of ['gaulois', 'romain', ...XVIII, 'moderne', 'inde', 'ottoman', 'maghreb']) for (const q of QUARTIERS) {
  const s = specDe(q, ep);
  if (!s) continue;
  const id = `${ep}_q_${q.id}`;
  CATALOG[id] = { name: s.n || q.nom, cat: 'quartiers', epoque: ep, energy: 0, lien: null, quartier: q.id, variants: ETATS.length, ...(q.cote && { rule: 'coast', quai: 0 }), ...(ep === 'moderne' && { fleuve: q.fleuve }) };
  traverser(id, s);
  const ere = ep === 'ancien' ? 'lumieres' : ep, dessiner = s => (rng, v = 2, liens) => ETATS[v] === 'chantier' ? chantier(q, ere, rng) : abime(moinsDeFumee(construire(q, s, ere, rng, v < 3 ? v + 1 : 3, liens), ere), ETATS[v], rng); // (1700 et 1750 : un seul XVIIIe siècle, un seul dessin)
  MODELS[id] = dessiner(s);
  if (s.eau) { // la variante au bord d'une rivière : `<id>_eau` (même quartier, même catalogue, son dessin à elle)
    const e = { ...s.eau, eau: undefined };
    CATALOG[id + '_eau'] = { ...CATALOG[id], name: e.n, eau: true }; traverser(id + '_eau', e);
    MODELS[id + '_eau'] = dessiner(e);
  }
}

// ── Spécialités (époque moderne) ───────────────────────────────
// Un quartier de base reçoit jusqu'à deux spécialités (deux emplacements : les jeux les ouvrent aux niveaux 2 et 3). Chaque spécialité
// prend trois des six secteurs autour du carrefour : l'emplacement 0 les secteurs 0, 2, 4, l'emplacement 1 les secteurs 1, 3, 5.
// Au catalogue : `moderne_q_<base>~<spé>` et `moderne_q_<base>~<spé1>~<spé2>` (dans l'ordre d'inscription), `specialites` : [ids].
/** base → [{ id, nom, r?, p?, d?, dessin? }] dans l'ordre d'inscription. */
export const SPECIALITES = {};
/** Ce dont un dessin de spécialité a besoin (voir specialites/LISEZMOI.md). */
export const OUTILS = { Y0, MOB, bus, box, arbre, eau, garnir, bassin, rue, anime, taille, incruster, palDe, modeleDe, natif, geoDe, passant, auto, parking, lamp, bench, camion, floodlight, nageurs, drapeaux, maisonnette,
  /** Les trois secteurs d'un emplacement : [{ x, z, a }] à la distance R du carrefour (a : l'angle, façade tournée vers le carrefour avec ry = a + π). */
  secteurs: (k, R = 0.55) => [0, 2, 4].map(j => { const a = (j + k) * Math.PI / 3; return { x: Math.sin(a) * R, z: Math.cos(a) * R, a }; }),
  /** Ajoute un décor nommé, utilisable dans `d` (dessin (m, ep, rng) sur toute la case). */
  decor: (nom, f) => { DECOR[nom] = f; },
};
/** Change la spécification moderne d'un quartier de base (pour faire de la place aux spécialités). */
export function baseModerne(base, patch) {
  const q = QUARTIERS.find(x => x.id === base); if (!q?.par.moderne) throw new Error(`Quartiers : pas de quartier moderne ${base}`); Object.assign(q.par.moderne, patch);
  traverser(`moderne_q_${base}`, q.par.moderne);
  for (const id in CATALOG) if (id.startsWith(`moderne_q_${base}~`)) traverser(id, fusion(q, CATALOG[id].specialites.map(x => SPECIALITES[base].find(sp => sp.id === x)))); // (les combinaisons déjà inscrites)
}
/** Inscrit une spécialité du quartier base. def : { nom, r: [3 éléments, comme ceux de QUARTIERS] , p: [[clé, x, z, échelle, ry]] (miroir pour l'emplacement 1),
 *  d: décor(s) de DECOR, dessin(m, rng, emplacement, niveau, OUTILS), et les règles d'un jeu (icone, cout, effets… : src/ville) }.
 *  La même entrée sert au dessin et aux règles : une seule liste (specialites/LISEZMOI.md). */
export function specialite(base, id, def) {
  const q = QUARTIERS.find(x => x.id === base); if (!q?.par.moderne) throw new Error(`Quartiers : pas de quartier moderne ${base}`);
  const liste = (SPECIALITES[base] ||= []); if (liste.some(x => x.id === id)) throw new Error(`Quartiers : spécialité ${base}~${id} déjà inscrite`);
  const sp = { base, id, ...def }; liste.push(sp);
  inscrireCombo(q, [sp]);
  for (const autre of liste.slice(0, -1)) inscrireCombo(q, [autre, sp]);
  return sp;
}
/** L'identifiant au catalogue d'un quartier et de ses spécialités (dans n'importe quel ordre ; [] : le quartier de base). */
export function typeSpecialise(base, ids = []) {
  const l = SPECIALITES[base] || [], tri = [...ids].sort((a, b) => l.findIndex(x => x.id === a) - l.findIndex(x => x.id === b));
  return `moderne_q_${base}` + tri.map(x => '~' + x).join('');
}
function inscrireCombo(q, specs) {
  const id = typeSpecialise(q.id, specs.map(x => x.id)), base = CATALOG[`moderne_q_${q.id}`];
  CATALOG[id] = { ...base, name: `${base.name} · ${specs.map(x => x.nom).join(' · ')}`, specialites: specs.map(x => x.id) };
  traverser(id, fusion(q, specs));
  MODELS[id] = (rng, v = 2, liens) => ETATS[v] === 'chantier' ? chantier(q, 'moderne', rng) : abime(construire(q, fusion(q, specs), 'moderne', rng, v < 3 ? v + 1 : 3, liens), ETATS[v], rng);
}
/** La spécification du quartier avec ses spécialités : leurs secteurs dans la couronne, leurs pièces, leurs décors et leurs dessins. */
function fusion(q, specs) {
  const s = specDe(q, 'moderne'), b = s.rSpe || s.r, r = b || specs.some(x => x.r) ? Array.from({ length: 6 }, (_, i) => b?.[i] ?? null) : undefined; // (rSpe : la couronne de la base quand une spécialité est posée)
  const p = [...(s.p || [])], d = [].concat(s.d || []);
  specs.forEach((sp, k) => {
    if (sp.r) sp.r.forEach((e, j) => { r[2 * j + k] = e; });
    for (const [cle, x, z, sc, ry = 0] of sp.p || []) p.push(k ? [cle, -x, -z, sc, ry + Math.PI] : [cle, x, z, sc, ry]);
    d.push(...[].concat(sp.d || []));
  });
  return { ...s, r, p: p.length ? p : undefined, d: d.length ? d : undefined, _dessins: specs.map((sp, k) => [sp, k]) };
}

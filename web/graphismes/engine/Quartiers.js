// ─────────────────────────────────────────────────────────────
//  Quartiers à la Civilization VI, pour chaque époque (Gaule → moderne) : une case qui rassemble, en miniature, des bâtiments déjà
//  dessinés par le moteur (Empire.js, models.js, InstallationsEnergie.js, InstallationsEau.js), sur un sol à la couleur du quartier,
//  avec ce que le quartier a en propre (canal, barrage, piste, stade, bassins, gradins…). Inscrits au catalogue : `${époque}_q_${quartier}`.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { MODELS, Geo, vehicleGeo, nouveauModele as M, geoDe, lamp, bench, camion, parking, floodlight, passant, auto, trajet, tour6, immeuble, house, tour, roofProps } from './models.js';
import { CATALOG, CATEGORIES } from './Buildings.js';
import { REFAITS, KIT } from './Empire.js';
import { ENERGIE } from './InstallationsEnergie.js';
import { EAU } from './InstallationsEau.js';
import './Epoques.js'; // (les bâtiments des époques passées doivent être inscrits avant)
import { feuillage } from './shared.js';

const XVIII = ['ancien', 'lumieres', 'empire', 'industrie'];
const Y0 = 0.022; // le dessus du sol du quartier
/** L'échelle des gens, véhicules et trains autour des bâtiments, qui sont posés en miniature (≈ 0,35 de leur taille) dans la case. */
export const MOB = 0.4;
const PALS = {
  gaulois: { sol: 0x9a8a5e, pave: 0x8a7a52, pierre: 0x9a948a, bois: 0x7a5a3a, toit: 0xc8a860, mur: 0xd8c8a0, eau: 0x4f8fb0, feuille: 0x5e8a3a },
  romain: { sol: 0xcdbf9e, pave: 0xe0d6c0, pierre: 0xe8e0cc, bois: 0x8a6a48, toit: 0xb5523a, mur: 0xf0e8d8, eau: 0x4f9fc0, feuille: 0x4a6e34 },
  xviii: { sol: 0xb9ae95, pave: 0xa8a29a, pierre: 0xd8ceb8, bois: 0x7a5a3a, toit: 0x5a6070, mur: 0xe6dcc4, eau: 0x4f98c0, feuille: 0x6a9a44 },
  industrie: { sol: 0xa89f8c, pave: 0x8e8a86, pierre: 0xb08a70, bois: 0x6a4a32, toit: 0x4f5560, mur: 0xc08a6a, eau: 0x4a8ab0, feuille: 0x5e8a3e },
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
function modeleDe(cle, ep, rng, k, couleur) {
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
function maisonnette(m, ep, x, z, ry, rng, entrepot) {
  const P = palDe(ep), w = 0.056 + rng() * 0.008, d = 0.045 + rng() * 0.006, h = 0.032 + rng() * 0.03, t = { x, y: Y0, z, ry };
  if (entrepot) {
    m.body.box(w * 1.5, h * 0.8, d * 1.3, rng() < 0.5 ? P.mur : 0xa8a49c, t);
    if (ep === 'industrie' || ep === 'moderne') m.body.box(w * 1.5 + 0.008, 0.006, d * 1.3 + 0.008, P.toit, { ...t, y: Y0 + h * 0.8 });
    else m.body.roof(w * 1.5 + 0.01, d * 1.3 + 0.01, 0.03, P.toit, { ...t, y: Y0 + h * 0.8 }); // (halle ou longue maison : chaume, tuiles, ardoise)
    if (ep === 'industrie' && rng() < 0.4) m.body.cyl(0.008, 0.01, 0.12, 6, 0x8a4a3a, { x: x + 0.03, y: Y0, z });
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
    return;
  }
  if (ep === 'gaulois') { m.body.cyl(w * 0.45, w * 0.5, h * 0.7, 8, P.mur, t); m.body.cone(w * 0.6, w * 0.75, 8, P.toit, { ...t, y: Y0 + h * 0.7 }); return; }
  const teinte = (c, k) => new THREE.Color(c).offsetHSL((rng() - 0.5) * 0.04, (rng() - 0.5) * 0.1, (rng() - 0.5) * k).getHex(); // des voisines, pas des jumelles
  m.body.box(w, h, d, teinte(P.mur, 0.12), t);
  if (ep === 'ancien') { m.body.roof(w + 0.012, d + 0.012, 0.045, teinte(0x9a5236, 0.12), { ...t, y: Y0 + h }); m.body.box(w + 0.002, 0.004, d + 0.002, 0x5b3a1e, { ...t, y: Y0 + h * 0.5 }); } // 1700 : tuiles brunes, toit pentu, sablière de colombage
  else m.body.roof(w + 0.01, d + 0.01, 0.035, teinte(P.toit, 0.12), { ...t, y: Y0 + h });
  m.win.box(w * 0.7, 0.008, d + 0.003, 0xffe2a8, { ...t, y: Y0 + h * 0.55 });
  m.body.box(0.01, 0.016, d + 0.004, 0x5b3a1e, t); // la porte
  if (ep !== 'moderne' && rng() < 0.6) m.body.box(0.008, 0.03, 0.008, ep === 'romain' ? P.pierre : 0x8a4a3a, { x: x + Math.cos(ry) * w * 0.3, y: Y0 + h, z: z - Math.sin(ry) * w * 0.3 });
}
/** Distance d'un point à un segment. */
const dSeg = (x, z, [[x0, z0], [x1, z1]]) => { const dx = x1 - x0, dz = z1 - z0, k = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - x0 - dx * k, z - z0 - dz * k); };
const REMPLIT = ['riviere', 'fourTuiles', 'drapeaux', 'mats', 'gardes', 'palissade']; // les décors qui laissent la place à des petits bâtiments autour
const pres = (...c) => (x, z) => c.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
/** Les décors qui gardent une zone pour eux (x, z → réservé) : on remplit autour. */
const ZONES = {
  menhirs: pres([0, 0.5, 0.22]), autel: pres([0, 0.5, 0.12]), parking: pres([0, 0.62, 0.26], [0, -0.62, 0.26]), manege: pres([0, -0.55, 0.16]),
  fontaineRomaine: (x, z) => Math.abs(x) < 0.22 && Math.abs(z - 0.55) < 0.14, canal: (x, z) => Math.abs(z) < 0.27, barrage: (x, z) => Math.abs(x) < 0.3,
  arcadesPierre: (x, z) => Math.abs(z + 0.2) < 0.08, conduiteBois: (x, z) => Math.abs(z + 0.1) < 0.05 || pres([-0.35, 0.12, 0.16], [0.35, 0.05, 0.1])(x, z),
  bains: (x, z) => z > 0.04 && Math.abs(x) < 0.4, bassinThermes: (x, z) => z > 0.24 && Math.abs(x) < 0.36,
  baseModerne: pres([0.45, 0.28, 0.22], [0, -0.55, 0.22], [-0.45, 0.28, 0.2], [0.42, -0.32, 0.17]),
};

// ── Petits décors dessinés ici ───────────────────────────────
const box = (m, w, h, d, c, x, z, y = Y0, ry = 0) => m.body.box(w, h, d, c, { x, y, z, ry });
const arc = (m, rt, rb, h, a0, da, c, t) => m.body.add(new THREE.CylinderGeometry(rt, rb, h, 16, 1, false, a0, da).translate(0, h / 2, 0), c, t);
function arbre(m, x, z, ep, rng, s = 1) {
  s *= 0.55; // (à l'échelle des bâtiments en miniature)
  const P = palDe(ep);
  if (ep === 'romain' && rng() < 0.6) { m.body.cyl(0.006, 0.008, 0.03 * s, 4, 0x6a4a2e, { x, y: Y0, z }); m.body.cone(0.03 * s, 0.17 * s, 6, 0x3e5e30, { x, y: Y0 + 0.02 * s, z }); return; } // cyprès
  m.body.cyl(0.007 * s, 0.01 * s, 0.06 * s, 4, 0x7a5236, { x, y: Y0, z });
  const [c, k] = feuillage(rng.pick ? rng.pick([P.feuille, 0x7fa83c, 0x5a8a36]) : P.feuille, x, z); // le feuillage suit la saison, comme la végétation de la carte
  m.body.ball(0.055 * s * k, c, { x, y: Y0 + 0.09 * s, z });
}
/** Le long d'une rue : une lumière de l'époque et un arbre. */
function garnirRue(m, ep, x, z) {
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
/** Une bande droite de (x0, z0) à (x1, z1), de largeur w et de hauteur h. */
const bande = (m, x0, z0, x1, z1, w, h, c, y) => m.body.box(Math.hypot(x1 - x0, z1 - z0), h, w, c, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: Math.atan2(-(z1 - z0), x1 - x0) });
const XR = -0.45; // l'axe de la rivière des quartiers à moulins (droite entre z = ±0.35, où se posent les biefs)
/** Une rivière qui traverse la case du nord au sud, à berges de pierre (ou de terre en Gaule), roseaux et canards. */
function riviere(m, ep) {
  const P = palDe(ep), berge = ep === 'gaulois' ? 0x8a7a52 : P.pierre, pts = [[XR + 0.06, -0.64], [XR, -0.35], [XR, 0.35], [XR - 0.05, 0.63]];
  for (let i = 1; i < pts.length; i++) {
    const [[x0, z0], [x1, z1]] = [pts[i - 1], pts[i]];
    bande(m, x0, z0, x1, z1, 0.16, 0.01, P.eau, Y0 - 0.008);
    for (const d of [-0.095, 0.095]) bande(m, x0 + d, z0, x1 + d, z1, 0.03, 0.02, berge, Y0 - 0.006);
  }
  for (const [x, z] of [[XR - 0.07, -0.5], [XR + 0.08, 0.5], [XR - 0.07, 0.45]]) for (let k = 0; k < 4; k++) m.body.box(0.004, 0.04 + k * 0.006, 0.004, 0x6a8a3a, { x: x + k * 0.008, y: Y0, z: z + (k % 2) * 0.01 });
  anime(m, geoDe(g => { for (let k = 0; k < 3; k++) { g.box(0.012, 0.01, 0.02, k ? 0x8a6a4a : 0xf4f1ea, { z: -k * 0.035 }); g.box(0.007, 0.008, 0.007, 0x3a6a4a, { y: 0.008, z: -k * 0.035 + 0.012 }); } }), [[XR - 0.02, 0.6], [XR - 0.02, -0.6]], 0.02, {}, 0, Y0 - 0.002);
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
    for (let r = 0; r < 3; r++) m.body.box(0.12, 0.03 + r * 0.03, 0.05, r % 2 ? 0xd8d4cc : [0x3a6fd8, 0xd8433a, 0xf2c94c][k % 3], { x: x * (1 + r * 0.08), y: Y0, z: z * (1 + r * 0.1), ry: -a + Math.PI / 2 }); }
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
const DECOR = {
  riviere,
  menhirs: (m, ep) => menhirs(m, ep, 0, 0.5, 0.14, 6),
  autel: (m, ep) => { box(m, 0.08, 0.04, 0.05, palDe(ep).pierre, 0, 0.5); KIT.feu?.(m, 0, 0.5); },
  bibliotheque: (m, ep) => portique(m, ep, 0, 0, 0.42, 0.3, 0.13),
  basilique: (m, ep) => { portique(m, ep, 0, 0, 0.46, 0.32, 0.14); drapeaux(m, ep, [[-0.3, 0.3], [0, 0.32], [0.3, 0.3]], NATIONS); },
  gradinsBois: (m, ep) => { gradins(m, ep, 0, -0.05, 0.36, 4, palDe(ep).bois); kitStyle(ep); KIT.feu(m, 0, 0.18); },
  assemblee: (m, ep) => { gradins(m, ep, 0, 0.3, 0.28, 3, palDe(ep).bois); kitStyle(ep); [-0.5, -0.17, 0.17, 0.5].forEach((x, k) => KIT.etendard(m, x, -0.05 + Math.abs(x) * 0.3, NATIONS[k], 0.24)); },
  arene: (m, ep) => { const P = palDe(ep); box(m, 0.5, 0.006, 0.5, 0xc8b078, 0, 0); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; m.body.cyl(0.008, 0.01, 0.07, 4, P.bois, { x: Math.sin(a) * 0.26, y: Y0, z: Math.cos(a) * 0.26 }); } },
  fourTuiles: (m, ep) => { for (const [x, z] of [[0.55, 0.36], [0.62, -0.2]]) { m.body.cyl(0.07, 0.09, 0.1, 10, 0xa86a4a, { x, y: Y0, z }); m.emitters.push({ x, y: Y0 + 0.12, z, type: 'smoke_q', rate: 1.5 }); } },
  parking: (m) => { parking(m, 0, 0.62, Y0, 0, 4); parking(m, 0, -0.62, Y0, 0, 4); },
  stade: (m) => { stade(m); for (let k = 0; k < 6; k++) anime(m, taille(passant(k % 2 ? 0xd8433a : 0x3a6fd8), MOB), [[-0.25 + (k % 3) * 0.1, -0.14 + (k >> 1) * 0.05], [0.25 - (k % 3) * 0.1, 0.14 - (k >> 1) * 0.05]], 0.06 + k * 0.01, {}, k * 3, Y0 + 0.008); }, // les joueurs
  quaiRomain: (m, ep) => { const P = palDe(ep); box(m, 1.5, 0.04, 0.12, P.pierre, 0, 0.5); eau(m, 1.5, 0.3, 0, 0.72, ep); incruster(m, { body: (kitStyle(ep), KIT.navire('galere')) }, 0.1, 0.72, 0.8, Math.PI / 2); portique(m, ep, 0, 0.12, 0.4, 0.22, 0.1); },
  palissade: (m, ep) => { patrouille(m, ep, 0.7); const P = palDe(ep); for (let k = 0; k < 30; k++) { const a = k / 30 * 6.283; m.body.cyl(0.009, 0.011, 0.08, 4, P.bois, { x: Math.sin(a) * 0.8, y: Y0, z: Math.cos(a) * 0.8 }); } },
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
    for (let k = 0; k < 40; k++) { const a = rng() * 6.283, r = 0.15 + Math.sqrt(rng()) * 0.65, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 0.55 && Math.abs(z) < 0.45 && ep !== 'gaulois' && ep !== 'romain' && Math.abs(x - (ep === 'moderne' ? 0.25 : 0)) < 0.2) continue; arbre(m, x, z, ep, rng, 1.2 + rng() * 0.6); }
    rue(m, 'gaulois', -0.85, 0.1, -0.3, 0.05, 0.05); rue(m, 'gaulois', -0.3, 0.05, 0.1, -0.35, 0.05); rue(m, 'gaulois', 0.1, -0.35, 0.55, -0.6, 0.05); // le sentier
    for (let k = 0; k < 2; k++) anime(m, taille(CERF(), MOB), tour6(0.32 + k * 0.12, k ? 1 : -1), 0.02, { loop: true }, k * 9);
    if (ep === 'gaulois') menhirs(m, ep, 0, 0, 0.12, 5);
    if (ep === 'romain') { box(m, 0.07, 0.04, 0.05, palDe(ep).pierre, 0, 0); kitStyle(ep); KIT.feu(m, 0, 0.1); }
    if (ep === 'moderne') { eau(m, 0.32, 0.2, 0.25, 0.05, ep, Y0 - 0.002); const P = palDe(ep); for (const [x, z] of [[-0.03, -0.03], [0.03, -0.03], [-0.03, 0.03], [0.03, 0.03]]) m.body.cyl(0.004, 0.004, 0.16, 4, P.bois, { x: -0.25 + x, y: Y0, z: 0.25 + z }); box(m, 0.09, 0.05, 0.09, P.bois, -0.25, 0.25, Y0 + 0.16); m.body.roof(0.11, 0.11, 0.04, 0x5a4a3a, { x: -0.25, y: Y0 + 0.21, z: 0.25 }); }
  },
  bassinThermes: (m, ep) => { bassin(m, ep, 0, 0.42, 0.5, 0.22); for (const x of [-0.3, 0.3]) arbre(m, x, 0.68, ep, () => 0.3); nageurs(m, [[0, 0.42, 0.22, 0.09]], 5); },
  bains: (m, ep) => { bassin(m, ep, 0, 0.25, 0.6, 0.3); const P = palDe(ep); for (let k = 0; k < 5; k++) { box(m, 0.06, 0.07, 0.05, k % 2 ? 0xf0ece4 : 0x3a6fd8, -0.24 + k * 0.12, 0.5); m.body.roof(0.07, 0.06, 0.03, P.toit, { x: -0.24 + k * 0.12, y: Y0 + 0.07, z: 0.5 }); } nageurs(m, [[0, 0.25, 0.26, 0.12]], 5); },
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
  mats: (m, ep) => { for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.52; drapeaux(m, 'industrie', [[Math.sin(a) * 0.3, Math.cos(a) * 0.3]], [NATIONS[k]]); } },
};

// ── Rues, gens et véhicules ──────────────────────────────────
const RUES = { gaulois: { c: 0xa48c5e }, romain: { c: 0xd9cfb6, b: 0xa89e88 }, xviii: { c: 0x9c968c, b: 0x6f6a62, p: 1 }, industrie: { c: 0x8c8882, b: 0xc4beb2, p: 1 }, moderne: { c: 0x4b4c52, b: 0xd2cdc4, l: 0xf2f0e8 } };
export const rueDe = ep => RUES[ep] || RUES.xviii;
/** Une rue de (x0, z0) à (x1, z1) : chemin de terre, dalles, pavés (joints), ou chaussée et trottoirs à ligne pointillée. */
function rue(m, ep, x0, z0, x1, z1, w = 0.05) {
  const R = rueDe(ep), dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
  if (L < 0.02) return;
  const ry = Math.atan2(-dz, dx), at = (k, y) => ({ x: x0 + dx * k, y, z: z0 + dz * k, ry });
  if (R.b) m.body.box(L, 0.003, w + 0.016, R.b, at(0.5, Y0));
  m.body.box(L, 0.005, w, R.c, at(0.5, Y0));
  if (R.l) for (let d = 0.04; d < L - 0.03; d += 0.07) m.body.box(0.035, 0.002, 0.005, R.l, at(d / L, Y0 + 0.005));
  if (R.p) for (let d = 0.02; d < L; d += 0.035) m.body.box(0.004, 0.002, w * 0.9, R.b, at(d / L, Y0 + 0.005));
}
const taille = (geo, s) => geo.scale(s, s, s);
/** Un passant de l'époque (k : le choix des habits). */
function gens(ep, k) {
  const c = (l) => l[k % l.length];
  let g;
  if (ep === 'moderne') g = passant(c([0xe0503a, 0x3a6fd8, 0xf2c94c, 0x6bbf59, 0xb48ce0, 0x2f3446]));
  else if (ep === 'gaulois') g = KIT.perso(c([0x8a5a3a, 0x5a7a3a, 0x9a3a2a, 0x6a5a8a]), c([0xc8742e, 0x6a4a2a, 0xe0b050]), 0x6a5a3a);
  else if (ep === 'romain') g = k % 3 === 2 ? KIT.dame(c([0xe8dcc4, 0xa8546a])) : KIT.perso(c([0xf0ece0, 0xa83a2a, 0xd8c8a0]), 0x3a2a1a, 0xf0ece0);
  else if (k % 5 === 4) g = KIT.enfant(c([0x6a8ac0, 0xc0604a]));
  else if (k % 3 === 2) g = KIT.dame(ep === 'industrie' ? c([0x4a3a5a, 0x6a4a3a, 0x3a4a5a]) : c([0xc06080, 0x6a8ac0, 0xe0c070]));
  else g = KIT.perso(ep === 'industrie' ? c([0x3a3a40, 0x5a4a3a, 0x4a5060]) : c([0x3a4a7a, 0x7a3a3a, 0x4a6a3a, 0x6a5a4a]), 0x2a2a2a, 0xeeeeee);
  return taille(g, MOB);
}
/** Un soldat de l'époque. */
function soldatDe(ep) {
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
function anime(m, geo, pts, v, opt = {}, dt = 0, y = Y0 + 0.003, parapluie, foule) {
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
function circulation(m, ep, voies, rng, nGens, nVeh) {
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
const QUAIS = [[[-0.8, -0.3], [0.8, -0.3]], [[-0.8, 0.3], [0.8, 0.3]]]; // les deux rues de quai le long du canal
export const QUARTIERS = [
  { id: 'centre', nom: 'Centre-ville', couleur: 0xd8b04a, par: {
    gaulois: { n: 'Cœur de l’oppidum', c: { k: 'chef', v: 4 }, r: ['hutte', 'longue', 'grenier', 'marcheG', 'hutte', 'taverne'] },
    romain: { n: 'Forum de la cité', c: { k: 'forum', v: 4 }, cs: 0.46, r: ['domus', 'insula', 'macellum', 'domus', 'pistrinum', 'insula'] },
    xviii: { c: { k: 'hotel', v: 4 }, r: ['maison_pierre', 'maison', 'marche', 'fontaine', 'maison_pierre', 'puits'] },
    industrie: { c: { k: 'hotel', v: 4 }, r: ['immeuble', 'maison_pierre', 'marche', 'fontaine', 'immeuble', 'banque'] },
    moderne: { r: ['n:gratteciel', 'n:gratteciel', 'n:gratteciel', 'n:gratteciel', 'n:gratteciel', 'n:gratteciel'], R: 0.4 } } }, // (moderne : les tours serrées autour du carrefour, la ville plus basse vers le bord)
  { id: 'campus', nom: 'Campus', couleur: 0x4a8fd8, par: {
    gaulois: { n: 'École des druides', c: 'sanctuaire', r: ['-', 'hutte', null, 'longue', null, 'hutte'], d: 'menhirs' },
    romain: { n: 'Bibliothèque et écoles', c: '-', d: 'bibliotheque', r: ['-', 'domus', null, 'insula', null, 'domus'] },
    xviii: { n: 'Quartier universitaire', c: 'universite', r: ['academie', 'ecole', null, 'jardin', 'ecole', null] },
    moderne: { c: 'm:labo', r: ['m:dome', 'm:antennes', 'm:labo', 'm:meteo', null, 'm:dome'] } } },
  { id: 'culte', nom: 'Site de culte', couleur: 0xe0dcf0, par: {
    gaulois: { n: 'Nemeton (sanctuaire)', c: 'sanctuaire', r: ['-', null, 'hutte', null, 'hutte', null], d: 'menhirs' },
    romain: { n: 'Quartier des temples', c: 'temple', r: ['-', 'domus', null, 'temple', null, 'domus'], d: 'autel' },
    xviii: { n: 'Quartier de la cathédrale', c: 'cathedrale', r: ['eglise', null, 'seminaire', null, 'fontaine', null] },
    moderne: { c: 'industrie:cathedrale', r: ['industrie:eglise', null, 'n:immeuble', null, 'n:maison', null] } } },
  { id: 'theatre', nom: 'Place du théâtre', couleur: 0x9a5ad0, par: {
    gaulois: { n: 'Place des bardes', c: '-', d: 'gradinsBois', r: ['-', null, 'hutte', 'longue', 'hutte', null] },
    romain: { n: 'Théâtre romain', c: 'theatre', cs: 0.46, r: ['domus', null, 'insula', null, 'domus', null] },
    xviii: { c: 'theatre', r: ['academie', 'statue', 'hotel_particulier', 'jardin', 'fontaine', null] },
    moderne: { n: 'Quartier culturel', c: 'industrie:theatre', r: ['n:immeuble', 'industrie:statue', 'n:gratteciel', null, 'm:antennes', null] } } },
  { id: 'commerce', nom: 'Zone commerciale', couleur: 0xe8c53a, par: {
    gaulois: { n: 'Marché de l’oppidum', etals: true, c: 'marcheG', r: ['grenier', 'potier', 'taverne', 'hutte', 'grenier', null] },
    romain: { n: 'Quartier marchand', etals: true, c: 'macellum', r: ['pistrinum', 'insula', 'domus', 'insula', null, 'pistrinum'] },
    xviii: { n: 'Quartier de la bourse', etals: true, c: 'banque', r: ['marche', 'comptoir', 'entrepot', 'douane', 'grenier', null] },
    moderne: { c: 'n:gratteciel', r: ['-', 'n:gratteciel', 'n:immeuble', '-', 'n:immeuble', 'n:gratteciel'], d: 'parking' } } },
  { id: 'industrie', nom: 'Zone industrielle', couleur: 0xe0842e, par: {
    gaulois: { n: 'Quartier des artisans', c: 'forge', r: ['potier', 'grenier', 'forge', 'longue', null, 'potier'] },
    romain: { n: 'Quartier des ateliers', d: ['riviere', 'fourTuiles'], p: [['moulin', XR + 0.151, -0.1, 0.42], ['pistrinum', 0.12, -0.52, 0.3, 0.3], ['pistrinum', 0.3, -0.05, 0.28, -0.4], ['insula', 0.1, 0.45, 0.32, Math.PI]] }, // le moulin à eau sur la rivière (son bief dans le lit)
    xviii: { n: 'Quartier des manufactures', d: 'riviere', p: [['scierie', XR + 0.16, 0.3, 0.32], ['moulin', 0.12, 0.6, 0.26, 0.4], ['forge', 0.5, 0.3, 0.28, -0.5], ['fonderie', 0.48, -0.38, 0.28, 0.3], ['manufacture', 0.08, -0.08, 0.42, 0.15], ['tisserand', -0.18, -0.52, 0.28, -0.2]] }, // la scierie sur la rivière
    empire: { n: 'Quartier des manufactures', d: 'riviere', p: [['scierie', XR + 0.16, 0.3, 0.32], ['forge', 0.15, 0.58, 0.28, 0.4], ['fonderie', 0.5, 0.25, 0.28, -0.5], ['manufacture', 0.45, -0.4, 0.3, 0.3], ['armurerie', 0.06, -0.06, 0.4, -0.15], ['tisserand', -0.2, -0.52, 0.28, -0.2]] },
    industrie: { c: 'usine', r: ['haut_fourneau', 'filature', 'fonderie', 'mine_charbon', 'usine', null] },
    moderne: { c: 'm:usine', r: ['m:chimie', 'm:composants', 'm:cartes', 'm:raffinerie', null, 'm:usine'] } } },
  { id: 'divertissement', nom: 'Complexe de divertissement', couleur: 0x5ab84a, par: {
    gaulois: { n: 'Arène des jeux', c: '-', d: 'arene', r: ['taverne', null, 'marcheG', null, 'taverne', null], R: 0.6 },
    romain: { n: 'Amphithéâtre', c: 'amphi', cs: 0.5, R: 0.66, rs: 0.26, r: [null, 'insula', null, 'pistrinum', null, 'insula'] },
    xviii: { n: 'Jardins et guinguettes', vert: true, c: 'jardin', r: ['taverne', 'statue', 'fontaine', '-', 'taverne', null], d: 'manege' },
    moderne: { n: 'Complexe sportif (stade de rugby)', c: '-', d: 'stade', r: [], rues: false } } },
  { id: 'port', nom: 'Port', couleur: 0x3a7fd8, cote: true, par: {
    gaulois: { n: 'Port de pêche', p: [['pecheurs', 0, 0.28, 0.5], ['hutte', -0.45, -0.3, 0.32], ['grenier', 0.45, -0.3, 0.32], ['hutte', 0, -0.6, 0.3]] },
    romain: { n: 'Port fluvial', d: 'quaiRomain', p: [['macellum', -0.42, -0.4, 0.32], ['insula', 0.42, -0.4, 0.32]] },
    xviii: { p: [['port', 0, 0.28, 0.5], ['entrepot', -0.45, -0.3, 0.32], ['comptoir', 0.45, -0.3, 0.32], ['douane', 0, -0.6, 0.3]] },
    moderne: { p: [['m:port', 0, 0.28, 0.5], ['m:phare', 0.55, 0.35, 0.28], ['m:usine', -0.45, -0.3, 0.32], ['n:immeuble', 0.45, -0.3]] } } },
  { id: 'camp', nom: 'Camp militaire', couleur: 0xc83a3a, par: {
    gaulois: { n: 'Camp des guerriers', c: 'tour', r: ['bivouacG', 'archersG', 'phalange', 'cavalerieG', null, 'retranchementG'], R: 0.52, rs: 0.3, d: 'palissade' },
    romain: { n: 'Castrum', c: 'castrum', cs: 0.5, R: 0.66, rs: 0.26, r: ['legion', null, 'onagre', null, 'bivouacR', null] },
    xviii: { n: 'Quartier militaire', c: 'caserne', r: ['arsenal', 'haras', 'tour', 'armee', null, 'armee_garde_pied'] },
    empire: { n: 'Quartier militaire', c: 'ecole_militaire', r: ['caserne', 'arsenal', 'haras', 'armee', 'armee_garde_cheval', null] },
    moderne: { n: 'Base militaire', c: 'industrie:caserne', cs: 0.36, r: ['m:antennes', '-', null, '-', null, '-'], d: 'baseModerne' } } },
  { id: 'aerodrome', nom: 'Aérodrome', couleur: 0x8a9aa8, par: {
    empire: { n: 'Parc d’aérostation', d: 'aerostation', p: [['caserne', 0, -0.58, 0.3]] }, // (les aérostiers de 1794)
    industrie: { n: 'Parc d’aérostation', d: 'aerostation', p: [['caserne', 0, -0.58, 0.3]] },
    moderne: { rues: 'acces', d: 'aeroport', p: [['n:immeuble', 0.5, -0.45]] } } },
  { id: 'spatioport', nom: 'Spatioport', couleur: 0x3a3a5a, par: {
    moderne: { rues: 'acces', d: 'fuseeSurPas', p: [['m:fusee', 0, 0.15, 0.36], ['m:dome', -0.5, -0.42, 0.28], ['m:antennes', 0.5, -0.42, 0.28]] } } },
  { id: 'aqueduc', nom: 'Aqueduc', couleur: 0x3ac0c8, par: {
    gaulois: { n: 'Conduite d’eau', d: 'conduiteBois', p: [['hutte', -0.45, 0.42, 0.3], ['grenier', 0.45, 0.42, 0.3]] },
    romain: { d: 'fontaineRomaine', p: [['aqueduc', 0, -0.08, 0.62], ['domus', -0.58, 0.4, 0.28, 0.4], ['insula', 0.58, 0.4, 0.28, -0.4]] },
    xviii: { n: 'Aqueduc et fontaines', d: 'arcadesPierre', p: [['fontaine', 0, 0.42, 0.32], ['puits', -0.5, 0.32, 0.26], ['maison_pierre', 0.5, 0.32, 0.28]] },
    moderne: { n: 'Château d’eau et réseau', p: [['w:chateau', 0, 0, 0.5], ['w:pompage', -0.48, 0.3, 0.32], ['w:potab', 0.48, -0.3, 0.34], ['w:reservoir', 0.42, 0.42, 0.3], ['n:immeuble', -0.42, -0.45]] } } },
  { id: 'residentiel', nom: 'Quartier résidentiel', couleur: 0x9ad06a, par: {
    gaulois: { n: 'Village', c: 'longue', r: ['hutte', 'hutte', 'hutte', 'hutte', 'hutte', 'hutte'] },
    romain: { n: 'Quartier d’insulae', c: 'insula', r: ['domus', 'domus', 'insula', 'villa', 'domus', 'insula'] },
    xviii: { c: 'hotel_particulier', r: ['maison_pierre', 'maison', 'cabane', 'maison', 'maison_pierre', 'maison'] },
    industrie: { c: 'immeuble', r: ['immeuble', 'maison_pierre', 'immeuble', 'maison', 'immeuble', 'maison_pierre'] },
    moderne: { c: 'n:immeuble', r: ['n:immeuble', 'n:maison', 'n:immeuble', 'n:immeuble', 'n:maison', 'n:immeuble'] } } },
  { id: 'gouvernement', nom: 'Place du gouvernement', couleur: 0xb07a3a, par: {
    gaulois: { n: 'Place du chef', c: { k: 'chef', v: 4 }, r: ['-', 'tour', null, 'sanctuaire', null, 'longue'], d: 'drapeaux' },
    romain: { n: 'Forum du gouverneur', c: { k: 'forum', v: 4 }, cs: 0.46, R: 0.62, rs: 0.28, r: ['-', 'temple', null, 'domus', null, 'domus'] },
    xviii: { n: 'Place royale', c: 'palais', r: ['-', 'statue', 'jardin', 'fontaine', 'hotel_particulier', 'hotel'], d: 'gardes' },
    empire: { c: 'palais', r: ['-', 'statue', 'jardin', 'fontaine', 'hotel_particulier', 'hotel'], d: 'gardes' },
    moderne: { c: 'industrie:palais', r: ['-', 'industrie:hotel', 'n:immeuble', 'industrie:jardin', 'n:gratteciel', null], d: 'drapeaux' } } },
  { id: 'diplomatique', nom: 'Quartier diplomatique', couleur: 0x4ab0a0, par: {
    gaulois: { n: 'Assemblée des tribus', c: '-', d: 'assemblee', r: ['-', null, 'chef', '-', 'hutte', null] },
    romain: { n: 'Basilique des ambassades', c: '-', d: 'basilique', r: ['-', null, 'domus', null, 'villa', null] },
    xviii: { n: 'Quartier des ambassades', c: 'jardin', r: [{ k: 'hotel_particulier', col: '#c0392b' }, 'fontaine', { k: 'hotel_particulier', col: '#2a8a4a' }, null, { k: 'hotel_particulier', col: '#e0b020' }, null] },
    moderne: { c: 'n:gratteciel', r: ['n:immeuble', null, 'n:immeuble', null, 'n:immeuble', null], d: 'mats' } } },
  { id: 'canal', nom: 'Canal', couleur: 0x3a9ad0, par: {
    romain: { n: 'Fossa (canal romain)', rues: 'acces', d: 'canal', v: QUAIS, p: [['domus', -0.45, -0.45, 0.3], ['insula', 0.45, 0.45, 0.3], ['macellum', 0.45, -0.45, 0.3]] },
    xviii: { n: 'Canal à écluse', rues: 'acces', d: 'canal', v: QUAIS, p: [['entrepot', -0.45, -0.45, 0.3], ['taverne', 0.45, 0.45, 0.3], ['maison_pierre', 0.45, -0.45, 0.28]] },
    moderne: { rues: 'acces', d: 'canal', v: QUAIS, p: [['n:immeuble', -0.45, -0.45], ['m:usine', 0.45, -0.45, 0.3], ['n:immeuble', 0.45, 0.45]] } } },
  { id: 'barrage', nom: 'Barrage', couleur: 0x6a8aa0, par: {
    romain: { n: 'Barrage romain', rues: 'acces', d: 'barrage', p: [['moulin', 0.48, 0.4, 0.32], ['domus', -0.52, 0.35, 0.3], ['insula', -0.52, -0.35, 0.3], ['pistrinum', 0.52, -0.35, 0.28]] },
    xviii: { n: 'Barrage et moulins', rues: 'acces', d: 'barrage', p: [['scierie', 0.48, 0.4, 0.3], ['forge', -0.48, 0.4, 0.3], ['maison_pierre', 0.52, -0.38, 0.28], ['entrepot', -0.52, -0.38, 0.3]] },
    moderne: { n: 'Barrage hydroélectrique', p: [['e:barrage', 0, 0, 0.72]] } } },
  { id: 'reserve', nom: 'Réserve naturelle', couleur: 0x3a8a3a, par: {
    gaulois: { n: 'Forêt sacrée', d: 'foret', p: [] },
    romain: { n: 'Bois sacré (lucus)', d: 'foret', p: [] },
    xviii: { n: 'Forêt royale', d: 'foret', p: [['forestier', -0.4, 0.3, 0.3], ['chasseur', 0.0, -0.1, 0.32]] },
    moderne: { d: 'foret', p: [] } } },
  { id: 'parc', nom: 'Parc aquatique', couleur: 0x3ad0e0, par: {
    romain: { n: 'Thermes et bassins', d: 'bassinThermes', p: [['thermes', 0, -0.25, 0.48]] },
    xviii: { n: 'Bains publics', d: 'bains', p: [['taverne', -0.45, -0.4, 0.3], ['fontaine', 0.45, -0.4, 0.28]] },
    moderne: { d: 'aquapark', p: [['n:immeuble', -0.55, -0.5]] } } },
];

/** Assemble le quartier q (une ligne de QUARTIERS) à l'époque ep. */
function construire(q, s, ep, rng, niveau = 3) {
  const m = M(), P = palDe(ep);
  m.body.hexp(0.9, Y0, P.sol); m.body.hexRing(0.9, 0.82, Y0 + 0.001, q.couleur);
  m.height = 0.2;
  if (q.cote) { // l'eau devant le quai (+z : côté de la mer), et une barque qui y croise
    if (s.d !== 'quaiRomain') { eau(m, 1.5, 0.22, 0, 0.72, ep); box(m, 1.5, 0.03, 0.05, P.pierre, 0, 0.6, Y0 - 0.005); }
    const b = ep === 'moderne' ? geoDe(g => { g.box(0.06, 0.03, 0.2, 0xf0ece4); g.box(0.05, 0.04, 0.06, 0x3a6fd8, { y: 0.03, z: -0.04 }); }) : (kitStyle(ep), taille(KIT.navire('chaloupe'), 1.2));
    anime(m, b, [[-0.65, 0.76], [0.65, 0.76]], 0.03, {}, 5, Y0 - 0.006);
  }
  const centre = s.c === '-' && s.r?.length ? [].concat(s.d || []).find(d => CENTRAUX.includes(d)) : null; // un monument du milieu de la place : posé dans un secteur, comme les autres
  for (const d of [].concat(s.d || [])) if (d !== centre) DECOR[d](m, ep, rng);
  let k = 0;
  const pris = []; // ce qui occupe le sol (x, z, rayon), pour les petits bâtiments de remplissage
  const poser = (e, x, z, sc, ry, princ) => {
    pris.push([x, z, (e === null ? 0.1 : e === '-' ? 0.24 : typeof e === 'string' && e.startsWith('n:') ? 0.22 : sc * 0.6) + (princ ? 0.07 : 0)]); // (le principal garde une petite place autour de lui)
    if (e === '-') return;
    if (e === null) return garnir(m, x, z, ep, rng);
    if (typeof e === 'string' && e.startsWith('d:')) { const t = M(); DECOR[e.slice(2)](t, ep, rng); return incruster(m, t, x, z, sc, ry); }
    if (typeof e === 'string' && e.startsWith('n:')) return natif(m, e.slice(2), x, z, ry, rng, k++, q.id === 'centre'); // (les plus hautes tours au centre-ville)
    const o = typeof e === 'string' ? { k: e } : e, src = modeleDe(o.k, ep, rng, o.v ?? k++, o.col);
    incruster(m, src, x, z, sc, ry, Y0 - (src.usesPlot ? 0.035 * sc : 0));
  };
  // les rues : en étoile entre les bâtiments autour d'une place, ou d'un bâtiment à l'autre et vers le bord de la case
  const voies = [];
  const jx = (rng() - 0.5) * 0.16, jz = (rng() - 0.5) * 0.16; // le carrefour : un peu à côté du milieu, sans place ni monument
  if (s.rues !== false && (s.c || s.r?.length)) {
    for (let k = 0; k < 6; k++) { // de ce carrefour au milieu de chaque bord (pour se raccorder aux routes voisines) ; elle tourne un peu en chemin
      const a = (k + 0.5) * Math.PI / 3, b = a + (rng() - 0.5) * 0.25, rm = 0.45 + (rng() - 0.5) * 0.1;
      const pts = [[jx, jz], [Math.sin(b) * rm, Math.cos(b) * rm], [Math.sin(a) * 0.88, Math.cos(a) * 0.88]];
      for (let i = 1; i < 3; i++) { rue(m, ep, ...pts[i - 1], ...pts[i]); voies.push([pts[i - 1], pts[i]]); }
      (m.rues ||= []).push(pts); // (les voitures de la carte les suivent : Vehicles)
    }
    m.body.hexp(0.06, 0.006, rueDe(ep).c, { x: jx, y: Y0, z: jz });
    for (let k = 0; k < 6; k += 2) { const a = (k + 0.5) * Math.PI / 3, d = 0.07; garnirRue(m, ep, Math.sin(a) * 0.7 + Math.cos(a) * d, Math.cos(a) * 0.7 - Math.sin(a) * d); }
  } else if (s.rues !== false && s.p?.length) {
    const pts = s.p.filter(([, , z]) => !(q.cote && z > 0.2)).map(([, x, z]) => [x, z]);
    if (s.rues !== 'acces') for (let i = 1; i < pts.length; i++) { rue(m, ep, ...pts[i - 1], ...pts[i]); voies.push([pts[i - 1], pts[i]]); }
    for (const [x, z] of pts) { const d = Math.hypot(x, z); if (d < 0.15) continue; const v = [[x, z], [x / d * 0.88, z / d * 0.88]]; rue(m, ep, ...v[0], ...v[1]); voies.push(v); }
  }
  for (const v of s.v || []) { rue(m, ep, ...v[0], ...v[1]); voies.push(v); }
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
  if (voies.length && decors.every(d => REMPLIT.includes(d) || CENTRAUX.includes(d) || ZONES[d])) {
    const entrepot = q.id === 'industrie' || q.id === 'camp', grand = entrepot || ep === 'moderne', pas = grand ? 0.12 : 0.075, ray = grand ? 0.055 : 0.034;
    const dense = (q.id === 'centre' || q.id === 'residentiel') && niveau === 3; // ailleurs : un seul rang, des trous et des arbres, pour laisser voir le monument
    const libre = (x, z, off) => Math.hypot(x, z) < 0.8 && !(q.cote && z > 0.42) && !(decors.includes('riviere') && Math.abs(x - XR) < 0.2) && !decors.some(d => ZONES[d]?.(x, z))
      && voies.every(v => dSeg(x, z, v) > off - 0.006) && !pris.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + ray);
    // des rangées le long de chaque rue, des deux côtés, façade sur la rue ; une seconde rangée derrière dans les quartiers denses
    for (const off of grand ? [0.09] : dense ? [0.066, 0.14] : [0.066]) for (const [[x0, z0], [x1, z1]] of voies) {
      const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, ry = Math.atan2(-uz, ux);
      for (const c of [-1, 1]) for (let d = pas * 0.6; d < L - pas * 0.4; d += pas) {
        const x = x0 + ux * d - uz * off * c, z = z0 + uz * d + ux * off * c;
        if (!libre(x, z, off)) continue;
        const h = rng(), verdure = s.vert ? h < 0.75 : ep === 'lumieres' ? (off > 0.1 ? h < 0.5 : h < 0.12) : !dense && !grand && h < 0.16; // 1750 : des rues plantées, des cours derrière
        if ((!dense && !grand && !s.vert && h > 0.8) || (niveau === 1 && h > 0.45) || (niveau === 2 && h > 0.85)) continue; // (un trou dans le rang ; peu de maisons aux premiers niveaux)
        if (verdure) arbre(m, x, z, ep, rng, 1 + rng() * 0.5); else maisonnette(m, ep, x, z, ry, rng, entrepot);
        pris.push([x, z, ray]);
      }
    }
  }
  if (s.etals && ep !== 'moderne') { kitStyle(ep); for (let k = 1; k < 6; k += 2) { const a = (k + 0.5) * Math.PI / 3; KIT.etal(m, Math.sin(a) * 0.45 + Math.cos(a) * 0.08, Math.cos(a) * 0.45 - Math.sin(a) * 0.08, -a, [0xd8433a, 0xf2c94c, 0x3a6fd8][k % 3]); } } // jour de marché
  const vif = { centre: [7, 2], residentiel: [6, 2], commerce: [8, 1], gouvernement: [4, 1], industrie: [3, 2], port: [4, 1] }[q.id] || [4, 1];
  circulation(m, ep, voies, rng, ...vif.map(n => Math.max(1, Math.round(n * niveau / 3))));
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
  const m = M(), P = palDe(ep), bois = ep === 'gaulois' || ep === 'romain';
  m.body.hexp(0.9, Y0, 0x9a8466); m.body.hexRing(0.9, 0.82, Y0 + 0.001, q.couleur); m.height = 0.5;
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
  m.win = new Geo(); m.neon = new Geo(); m.parts = []; m.emitters = [];
  for (let k = 0; k < (etat === 'ruine' ? 5 : 26); k++) {
    const a = rng() * 6.283, d = Math.sqrt(rng()) * 0.75, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (etat === 'ruine') m.emitters.push({ x, y: Y0 + 0.05, z, type: k % 2 ? 'smoke_q' : 'dark_q', rate: 1.2 });
    else m.body.ball(0.025 + rng() * 0.03, [0x5e8a3a, 0x6a9a44, 0x7a8a3a][k % 3], { x, y: Y0 + 0.01, z });
  }
  return m;
}

/** La spécification d'un quartier à une époque, ou rien s'il n'existe pas encore. */
export const specDe = (q, ep) => q.par[ep] || (XVIII.includes(ep) ? q.par.xviii : null);
/** Les types du catalogue des quartiers d'une époque, dans l'ordre de QUARTIERS. */
export const quartiersDe = ep => QUARTIERS.filter(q => specDe(q, ep)).map(q => `${ep}_q_${q.id}`);

CATEGORIES.quartiers = 'Quartiers';
for (const ep of ['gaulois', 'romain', ...XVIII, 'moderne']) for (const q of QUARTIERS) {
  const s = specDe(q, ep);
  if (!s) continue;
  const id = `${ep}_q_${q.id}`;
  CATALOG[id] = { name: s.n || q.nom, cat: 'quartiers', epoque: ep, energy: 0, lien: null, quartier: q.id, variants: ETATS.length, traverse: s.rues !== false && !!(s.c || s.r?.length), ...(q.cote && { rule: 'coast', quai: 0 }) };
  MODELS[id] = (rng, v = 2) => ETATS[v] === 'chantier' ? chantier(q, ep, rng) : abime(construire(q, s, ep, rng, v < 3 ? v + 1 : 3), ETATS[v], rng);
}

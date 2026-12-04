// Les pièces de la guerre redessinées par le moteur (géométries Geo de ../engine/models.js, aides KIT de ../engine/Empire.js) pour
// remparts.js et sieges.js : la logique de web_engine (tracé de l'enceinte, portes, brèche, plan du siège) reste la leur, seules
// les pièces posées changent. Chaque fonction ajoute une géométrie au lot L, dans le repère et les unités de l'appelant :
//  - remparts, échafaudages, tranchées, gabions : unités du monde (1 = une case), comme le moteur ;
//  - batterie (1 unité = 0,0625 case), camp (0,07), gravats (0,1) : unités du modèle en cache, à la taille des soldats de sieges.js.
// Le long d'un mur a → b (sens du tracé Q, polygone direct) : x local suit le mur depuis a, −z local regarde dehors.
// Ce fichier n'importe ni scene.js ni toon.js : il se charge dans Node.
import * as THREE from '../three/three.module.js';
import { Geo, geoDe } from '../engine/models.js';
import { KIT } from '../engine/Empire.js';
import { LUEUR } from '../engine/Maquette.js';


const ARDOISE = 0x5d6f80, BOIS = 0x7a5a3a, BRUN = 0x5b3a1e, PLANCHE = 0xb08a5a, FER = 0x3a3d42, NOIR = 0x2a2420, TOILE = 0xe8e2d0, TERRE = 0x9c7a4a, OSIER = 0xa8894e, BRONZE = 0xb08d57, OR = 0xe2b84a, FLAMME = 0xffa040, BRAISE = 0xffb060, BOULET = 0x3d3a44, PIERRE = 0xcfc4ac, HERBE = 0x9fb44a, EAU = 0x5fc0ee, GLACIS = 0xb4c866, SABLE = 0xc9b88a;
const _c = new THREE.Color();
const hex = c => _c.set(c).getHex(), ombre = (c, k = 0.86) => _c.set(c).multiplyScalar(k).getHex();
const kit = g => ({ body: g, win: g, neon: g, parts: [], emitters: [] }); // les aides KIT écrivent dans m.body, m.win, m.neon : ici un seul Geo
const axe = (a, b) => ({ l: Math.hypot(b[0] - a[0], b[1] - a[1]), ry: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) });
const alea = (i, k = 1) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; // tirage fixe : les modèles sont en cache

/** Une géométrie du moteur (dessin(g, f) sur un Geo) ajoutée au lot : agrandie de k, tournée de ry, posée en (x, y, z).
 *  Ce que le dessin met dans f (flammes, braises) va à part dans L.feu : flammes(L, parent) en fait un maillage qui ne s'éteint pas la nuit. */
export function piece(L, dessin, x = 0, y = 0, z = 0, ry = 0, k = 1) {
  const f = new Geo(), g = geoDe(gg => dessin(gg, f));
  for (const [m, tas] of f.empty ? [[g, L.g]] : [[g, L.g], [f.build(), L.feu ||= []]]) { if (k !== 1) m.scale(k, k, k); if (ry) m.rotateY(ry); tas.push(m.translate(x, y, z)); }
}
const MAT_FEU = LUEUR; // la lueur du moteur (Maquette.js) : sans éclairage le jour, plus vive la nuit
/** Les flammes d'un lot (torches des portes) en un maillage à part, ajouté à parent (le groupe des murs : il monte et se jette avec eux). */
export function flammes(L, parent) {
  if (!L.feu?.length) return null;
  const cat = nom => new THREE.Float32BufferAttribute(L.feu.flatMap(g => Array.from(g.attributes[nom].array)), 3), b = new THREE.BufferGeometry();
  for (const nom of ['position', 'normal', 'color']) b.setAttribute(nom, cat(nom));
  const m = new THREE.Mesh(b, MAT_FEU); parent?.add(m); return m;
}
// une torche du moteur (hampe, braise, flamme) penchée vers dehors ; un canon de rempart (tube, affût, deux roues) pointé vers (dx, dz)
const torche = (g, f, x, y, z, vers = -1) => { g.box(0.004, 0.03, 0.004, BRUN, { x, y, z, rx: vers * 0.5 }); g.cyl(0.007, 0.004, 0.006, 5, FER, { x, y: y + 0.022, z: z + vers * 0.014 }); f.box(0.009, 0.006, 0.009, BRAISE, { x, y: y + 0.027, z: z + vers * 0.014 }); f.cone(0.007, 0.02, 5, FLAMME, { x, y: y + 0.033, z: z + vers * 0.014 }); };
function tube(g, x, y, z, dx, dz, c) {
  const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  g.seg([x - ux * 0.022, y + 0.02, z - uz * 0.022], [x + ux * 0.048, y + 0.024, z + uz * 0.048], 0.008, c, 6); g.seg([x - ux * 0.026, y + 0.02, z - uz * 0.026], [x - ux * 0.012, y + 0.021, z - uz * 0.012], 0.0105, c, 6);
  g.box(0.02, 0.01, 0.042, BOIS, { x: x - ux * 0.006, y: y + 0.006, z: z - uz * 0.006, ry: Math.atan2(ux, uz) });
  for (const s of [-1, 1]) g.seg([x + uz * s * 0.011, y + 0.013, z - ux * s * 0.011], [x + uz * s * 0.015, y + 0.013, z - ux * s * 0.015], 0.013, BRUN, 8);
}

// ════════════════════════════════════════════════════════════════ remparts (unités du monde)
/** Palissade (niveau 1) : pieux ronds épointés de deux teintes et de hauteurs inégales (planches plates à l'ère industrielle), du pied yb au sommet yt, liés par une lisse. */
export function pieux(L, a, b, w, yb, yt, st, indus) {
  const { l, ry } = axe(a, b), n = Math.max(1, Math.round(l / 0.027)), h = yt - yb, c2 = ombre(st.bois, 0.88);
  piece(L, g => {
    for (let k = 0; k <= n; k++) {
      const x = l * k / n, hh = h + (k % 2) * 0.009, c = k % 3 ? st.bois : c2;
      if (indus) g.box(0.021, hh + 0.012, w * 0.95, c, { x, z: w / 2 });
      else { g.cyl(0.012, 0.014, hh, 5, c, { x, z: w / 2 }); g.cone(0.012, 0.02, 5, c, { x, y: hh, z: w / 2 }); }
    }
    g.box(l, 0.006, 0.005, BRUN, { x: l / 2, y: h - 0.028, z: w + 0.003 }); // la lisse, côté ville
  }, a[0], yb, a[1], ry);
}
/** Cordon de pierre sous le parapet (remparts bastionnés, faces des bastions), à y. */
export function cordon(L, a, b, y, st) {
  const { l, ry } = axe(a, b); if (l < 0.01) return;
  piece(L, g => g.box(l, 0.008, 0.008, ombre(st.pierre), { x: l / 2, y: -0.014, z: -0.002 }), a[0], y, a[1], ry);
}
/** Le haut d'une courtine (niveau 2), y = le chemin de ronde : cordon, merlons sur le parapet de profondeur pw (parapet plein sous l'Empire), meurtrières. */
export function creneaux(L, a, b, y, pw, st, EPOQUE) {
  const { l, ry } = axe(a, b); if (l < 0.01) return;
  const n = Math.max(1, Math.round(l / 0.028)) | 1, c2 = ombre(st.pierre);
  piece(L, g => {
    g.box(l, 0.007, 0.008, c2, { x: l / 2, y: -0.03, z: -0.002 });
    if (EPOQUE !== 'empire') for (let k = 0; k < n; k += 2) g.box(l / n * 0.92, 0.02, pw, st.haut, { x: l * (k + 0.5) / n, y: 0.012, z: pw / 2 });
    for (let x = 0.045; x < l - 0.03; x += 0.09) g.box(0.005, 0.024, 0.003, NOIR, { x, y: -0.07, z: -0.0006 });
  }, a[0], y, a[1], ry);
}
/** Tour d'angle (niveau 2) : fût à fruit du pied yb sur la hauteur h, cordon, encorbellement ; toit conique à épi et girouette si l'époque en a un,
 *  sinon couronne de merlons sur plate-forme (et une pièce vers (ox, oz) sous l'Empire). */
export function tourAngle(L, x, yb, z, h, r, st, EPOQUE, ox = 0, oz = 1) {
  const c2 = ombre(st.pierre), ao = Math.atan2(oz, ox);
  piece(L, g => {
    g.cyl(r, r * 1.12, h, 10, st.pierre); g.cyl(r * 1.06, r * 1.06, 0.008, 10, c2, { y: h - 0.034 }); g.cyl(r * 1.14, r, 0.014, 10, st.haut, { y: h - 0.014 });
    for (const da of [-0.7, 0, 0.7]) g.box(0.005, 0.024, 0.004, NOIR, { x: Math.cos(ao + da) * r * 1.03, y: h - 0.075, z: Math.sin(ao + da) * r * 1.03, ry: -(ao + da) + Math.PI / 2 });
    if (st.toit) {
      g.cone(r * 1.26, 0.09, 10, st.toit, { y: h }); g.cyl(0.002, 0.002, 0.03, 4, FER, { y: h + 0.088 }); g.ball(0.005, OR, { y: h + 0.092 }); g.box(0.022, 0.011, 0.002, st.toit, { x: 0.012, y: h + 0.104 });
    } else {
      g.cyl(r * 0.9, r * 0.9, 0.004, 10, EPOQUE === 'industrie' ? 0x6a3020 : 0x9fb44a, { y: h });
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; g.box(0.024, 0.018, 0.012, st.haut, { x: Math.cos(a) * r * 1.04, y: h, z: Math.sin(a) * r * 1.04, ry: -a + Math.PI / 2 }); }
      if (EPOQUE === 'empire') tube(g, 0, h + 0.004, 0, ox, oz, BRONZE);
    }
  }, x, yb, z);
}
/** Échauguette à la pointe d'un bastion : cul-de-lampe, guérite à six pans percée de fentes, toit en poivrière, boule dorée. */
export function echauguette(L, x, y, z, st) {
  const c2 = ombre(st.haut);
  piece(L, g => {
    g.cyl(0.03, 0.02, 0.014, 6, c2); g.cyl(0.028, 0.028, 0.056, 6, st.haut, { y: 0.014 }); g.cyl(0.033, 0.033, 0.006, 6, c2, { y: 0.07 });
    g.cone(0.041, 0.056, 6, st.toit || ARDOISE, { y: 0.076 }); g.ball(0.005, OR, { y: 0.134 });
    for (let k = 0; k < 6; k += 2) { const a = k * Math.PI / 3 + Math.PI / 6; g.box(0.005, 0.022, 0.004, NOIR, { x: Math.cos(a) * 0.0245, y: 0.034, z: Math.sin(a) * 0.0245, ry: -a + Math.PI / 2 }); }
  }, x, y, z);
}
/** Une pièce de rempart posée en (x, y, z), pointée vers (dx, dz) : bronze, fer à l'ère industrielle. */
export function canonRempart(L, x, y, z, dx, dz, indus) { piece(L, g => tube(g, 0, 0, 0, dx, dz, indus ? FER : BRONZE), x, y, z); }
/** Porte de palissade (niveau 1), au milieu de l'épaisseur du mur : deux gros pieux, linteau, guette de planches, vantaux ouverts, torches ;
 *  auvent de tuile ou d'ardoise aux Lumières, vantaux de fer à l'ère industrielle. */
export function porteBois(L, x, y, z, ry, larg, H, st, EPOQUE) {
  const indus = EPOQUE === 'industrie', hp = H + 0.05, xp = larg / 2 + 0.008, cv = indus ? FER : 0x6b4426;
  piece(L, (g, f) => {
    for (const s of [-1, 1]) {
      g.cyl(0.017, 0.02, hp + 0.04, 6, st.bois, { x: s * xp, y: -0.04 }); g.cone(0.017, 0.024, 6, st.bois, { x: s * xp, y: hp });
      torche(g, f, s * xp, H * 0.5, -0.022);
      g.box(0.007, H * 0.8, larg * 0.42, cv, { x: s * (larg / 2 - 0.012), z: 0.02 + larg * 0.21 }); // vantail ouvert vers la ville
      for (const hh of [0.2, 0.62]) g.box(0.009, 0.005, larg * 0.42, indus ? 0x6a6f76 : FER, { x: s * (larg / 2 - 0.012), y: H * 0.8 * hh, z: 0.02 + larg * 0.21 });
    }
    g.box(larg + 0.06, 0.016, 0.03, ombre(st.bois, 0.9), { y: H + 0.012 }); g.box(larg + 0.02, 0.005, 0.05, PLANCHE, { y: H + 0.028 });
    if (EPOQUE === 'lumieres') g.roof(larg + 0.08, 0.07, 0.03, st.toit || ARDOISE, { y: H + 0.05 });
    else for (const s of [-1, 1]) g.box(larg + 0.02, 0.014, 0.004, st.bois, { y: H + 0.033, z: s * 0.024 }); // garde-corps de la guette
  }, x, y, z, ry);
}
/** Porte de pierre (niveaux 2 à 4), au milieu de l'épaisseur w du mur : deux tours carrées (toits à deux pans ou merlons), corps de garde en linteau
 *  au-dessus du passage, herse levée, vantaux ouverts, torches, oriflamme (à la couleur st.roy du royaume quand elle est connue) ; fronton aux
 *  niveaux 3-4 quand l'époque a des toits. place = [avant, après] : la longueur de mur libre de chaque côté du passage, jusqu'à la tour d'angle
 *  voisine ; la tour de porte de ce côté s'y tient (plus étroite), ou laisse sa place à la tour d'angle. */
export function porte(L, x, y, z, ry, larg, w, H, st, niveau, EPOQUE, place = [1, 1]) {
  const indus = EPOQUE === 'industrie', TW = 0.046, d = w + 0.03, th = H + (niveau === 2 ? 0.07 : 0.045), hp = H * 0.72, c2 = ombre(st.pierre), top = H + 0.03;
  piece(L, (g, f) => {
    for (const s of [-1, 1]) {
      g.box(0.006, hp * 0.9, larg * 0.4, indus ? FER : 0x6b4426, { x: s * (larg / 2 - 0.014), z: d / 2 + larg * 0.2 }); // vantail ouvert vers la ville
      g.box(0.008, 0.005, larg * 0.4, FER, { x: s * (larg / 2 - 0.014), y: hp * 0.6, z: d / 2 + larg * 0.2 });
      const tw = Math.min(TW, place[(s + 1) / 2] + 0.008), tx = larg / 2 + tw / 2 - 0.008; if (tw < 0.018) continue;
      g.box(tw, th + 0.06, d, st.pierre, { x: s * tx, y: -0.06 }); g.box(tw + 0.008, 0.008, d + 0.008, c2, { x: s * tx, y: th - 0.03 });
      for (const zz of [-1, 1]) g.box(0.005, 0.024, 0.003, NOIR, { x: s * tx, y: th * 0.58, z: zz * (d / 2 + 0.0006) });
      if (st.toit) { g.roof(d + 0.014, tw + 0.014, 0.05, st.toit, { x: s * tx, y: th, ry: Math.PI / 2 }); g.ball(0.004, OR, { x: s * tx, y: th + 0.05 }); } // toit à deux pans, pignon vers la campagne
      else for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) g.box(0.013, 0.014, 0.013, st.haut, { x: s * tx + a * (tw / 2 - 0.0065), y: th, z: b * (d / 2 - 0.0065) });
      torche(g, f, s * tx, H * 0.45, -d / 2 - 0.003);
    }
    g.box(larg, top - hp, w + 0.012, st.pierre, { y: hp }); g.box(larg, 0.007, w + 0.02, c2, { y: top - 0.022 }); g.box(0.022, 0.02, 0.006, st.haut, { y: hp + 0.003, z: -w / 2 - 0.006 }); // linteau, cordon, clef
    for (let xx = -larg / 2 + 0.02; xx < larg / 2 - 0.012; xx += 0.022) g.box(0.003, 0.034, 0.003, FER, { x: xx, y: hp - 0.034, z: -w / 2 + 0.008 }); // la herse levée
    g.box(larg - 0.016, 0.003, 0.004, FER, { y: hp - 0.02, z: -w / 2 + 0.008 });
    if (st.toit && niveau >= 3) g.roof(larg + 0.004, w + 0.03, 0.03, st.toit, { y: top });
    else for (let k = 0; k < 5; k += 2) g.box(larg / 5, 0.016, 0.014, st.haut, { x: (k - 2) * larg / 5, y: top, z: -w / 2 + 0.001 });
    const ym = top + (st.toit && niveau >= 3 ? 0.03 : 0); g.box(0.003, 0.07, 0.003, BRUN, { y: ym }); g.box(0.034, 0.02, 0.002, st.roy != null ? hex(st.roy) : st.toit || 0xb3302a, { x: 0.018, y: ym + 0.048 }); // oriflamme
  }, x, y, z, ry);
}
/** L'échafaudage d'un côté a → b du tracé (déjà écarté du mur), au sol y : deux files de perches, lisses, deux planchers, croisillons, une échelle ;
 *  selon le côté j, un tas de pierres de taille et une auge, ou une chèvre de levage avec sa charge. */
export function echafaudage(L, a, b, y, H, j = 0) {
  const { l, ry } = axe(a, b); if (l < 0.06) return;
  const h = H + 0.05, n = Math.max(1, Math.round((l - 0.04) / 0.075));
  piece(L, g => {
    for (let k = 0; k <= n; k++) { const x = 0.02 + (l - 0.04) * k / n; for (const z of [-0.018, -0.05]) g.box(0.005, h, 0.005, BOIS, { x, z }); if (k < n) g.seg([x, h * 0.45, -0.051], [x + (l - 0.04) / n, k % 2 ? h * 0.9 : 0.01, -0.051], 0.002, BRUN); }
    for (const hh of [0.45, 0.9]) { g.box(l - 0.02, 0.005, 0.005, BOIS, { x: l / 2, y: h * hh - 0.006, z: -0.052 }); g.box(l - 0.03, 0.003, 0.034, PLANCHE, { x: l / 2, y: h * hh, z: -0.034 }); }
    if (l > 0.2) { const x = l * 0.3; for (const s of [-1, 1]) g.seg([x + s * 0.008, 0, -0.085], [x + s * 0.008, h * 0.47, -0.054], 0.0017, BRUN); for (let k = 1; k < 5; k++) g.seg([x - 0.008, h * 0.094 * k, -0.085 + 0.0062 * k], [x + 0.008, h * 0.094 * k, -0.085 + 0.0062 * k], 0.0014, BRUN); } // l'échelle
    if (j % 3 === 0 && l > 0.45) { for (let k = 0; k < 5; k++) g.box(0.03, 0.02, 0.025, k % 2 ? PIERRE : 0xdcd3bf, { x: l * 0.62 + (k % 3) * 0.034, y: k > 2 ? 0.02 : 0, z: -0.1, ry: k * 0.2 }); g.box(0.05, 0.012, 0.03, BOIS, { x: l * 0.62 - 0.06, z: -0.1 }); g.box(0.042, 0.004, 0.022, 0xd8d2c4, { x: l * 0.62 - 0.06, y: 0.01, z: -0.1 }); }
    if (j % 3 === 1 && l > 0.45) { const x = l * 0.7; g.seg([x, h, -0.034], [x, h + 0.05, -0.034], 0.003, BOIS); g.seg([x, h + 0.048, -0.034], [x, h + 0.048, -0.1], 0.0025, BOIS); g.seg([x, h + 0.01, -0.034], [x, h + 0.046, -0.07], 0.002, BRUN); g.box(0.001, h * 0.5, 0.001, NOIR, { x, y: h * 0.5 + 0.046, z: -0.096 }); g.box(0.026, 0.018, 0.022, PIERRE, { x, y: h * 0.5 + 0.03, z: -0.096 }); }
  }, a[0], y, a[1], ry);
}

// ════════════════════════════════════════════════════════════════ travaux de siège (unités du monde, grossis de E)
/** Un tronçon de tranchée centré en (x, z), long de len, tourné de cap, le parapet du côté (nx, nz) (la place) : terre foulée, fossé, parapet en dos
 *  d'âne ; d'un tronçon s à l'autre, une fascine sur la crête, un caillebotis au fond, une pelle plantée. */
export function tranchee(L, x, y, z, cap, len, nx, nz, s = 0, E = 1) {
  const sz = nx * Math.sin(cap) + nz * Math.cos(cap) >= 0 ? 1 : -1;
  piece(L, g => {
    g.box(len + 0.05 * E, 0.0015 * E, 0.062 * E, 0xb59c68, { z: sz * 0.008 * E });
    g.box(len + 0.026 * E, 0.003 * E, 0.026 * E, 0x4a3522, { z: -sz * 0.004 * E });
    g.roof(len + 0.03 * E, 0.026 * E, 0.006 * E, TERRE, { y: 0.001 * E, z: sz * 0.028 * E }); // parapet bas, à l'écart du fossé : les soldats de l'assaut l'enjambent
    if (s % 2 === 0) { g.cyl(0.0035 * E, 0.0035 * E, len * 0.8, 6, OSIER, { x: len * 0.4, y: 0.0085 * E, z: sz * 0.028 * E, rz: Math.PI / 2 }); for (const k of [-0.25, 0.25]) g.box(0.003 * E, 0.0076 * E, 0.0076 * E, BRUN, { x: len * k, y: 0.0047 * E, z: sz * 0.028 * E }); }
    if (s % 3 === 1) for (const k of [-0.2, 0, 0.2]) g.box(len * 0.16, 0.0012 * E, 0.016 * E, PLANCHE, { x: len * k, y: 0.003 * E, z: -sz * 0.004 * E });
    if (s % 4 === 2) { g.box(0.002 * E, 0.028 * E, 0.002 * E, BOIS, { x: len * 0.3, y: 0.004 * E, z: sz * 0.03 * E, rz: 0.2 }); g.box(0.007 * E, 0.008 * E, 0.0015 * E, 0x9a9a9a, { x: len * 0.3 + 0.0012 * E, y: 0.002 * E, z: sz * 0.03 * E, rz: 0.2 }); }
  }, x, y, z, cap);
}
// un gabion dans un Geo : panier d'osier cerclé, piquets qui dépassent, plein de terre
function panier(g, x, z, r, h) {
  g.cyl(r, r, h, 8, OSIER, { x, z }); for (const k of [0.22, 0.66]) g.cyl(r * 1.06, r * 1.06, h * 0.1, 8, 0x8a6a3a, { x, y: h * k, z });
  for (let k = 0; k < 6; k++) g.box(r * 0.13, h * 1.2, r * 0.13, BRUN, { x: x + Math.cos(k * 1.047) * r * 0.96, z: z + Math.sin(k * 1.047) * r * 0.96 });
  g.cyl(r * 0.6, r * 0.9, h * 0.1, 8, TERRE, { x, y: h, z });
}
/** Un gabion de la deuxième parallèle. */
export function gabion(L, x, y, z, E = 1) { piece(L, g => panier(g, 0, 0, 0.014 * E, 0.034 * E), x, y, z); }
/** Le canon rayé de l'ère industrielle (unités de la batterie : tube vers +z, bouche en (x, 1,12, 2,05) comme le lit sieges.js). */
export function canonFer(L, x) {
  piece(L, g => {
    g.seg([0, 0.98, -1], [0, 1.12, 2.05], 0.19, FER, 8); g.seg([0, 0.97, -1.15], [0, 1.02, -0.1], 0.27, FER, 8); g.seg([0, 1.115, 1.9], [0, 1.12, 2.05], 0.23, 0x2b2b30, 8);
    g.box(0.6, 0.4, 2.1, 0x5a5f66, { y: 0.42, z: -0.25 }); g.box(0.24, 0.2, 1.6, 0x5a5f66, { y: 0.22, z: -1.6, rx: -0.22 }); // affût et flèche de fer
    for (const s of [-1, 1]) { g.seg([s * 0.48, 0.6, 0], [s * 0.62, 0.6, 0], 0.6, 0x2b2b30, 12); g.seg([s * 0.62, 0.6, 0], [s * 0.68, 0.6, 0], 0.14, 0x6a6f76, 8); }
  }, x, 0, 0);
}
/** Ce qui entoure les deux pièces d'une batterie (unités de la batterie ; pièces en x = ±1,25, tube vers +z) : plates-formes de madriers, épaulement
 *  de gabions ouvert de deux embrasures, barils de poudre, caisses, pile de boulets, écouvillon. */
export function batterieRefaite(L) {
  piece(L, g => {
    for (const x of [-1.25, 1.25]) { g.box(1.7, 0.05, 3.2, PLANCHE, { x, z: 0.1 }); for (let k = -2; k <= 2; k++) g.box(1.72, 0.055, 0.05, BOIS, { x, z: 0.1 + k * 0.64 }); }
    for (const x of [-2.45, -1.95, -0.3, 0.3, 1.95, 2.45]) panier(g, x, 2.5, 0.26, 0.72);
    g.roof(5.4, 0.9, 0.3, TERRE, { z: 3.05 });                                          // la terre rejetée devant l'épaulement
    for (let k = 0; k < 10; k++) g.ball(0.13, BOULET, { x: 0.75 + (k % 3) * 0.26 + (k > 5 ? 0.13 : 0) + (k === 9 ? 0.13 : 0), y: 0.12 + (k > 5 ? 0.2 : 0) + (k === 9 ? 0.2 : 0), z: -2.1 + ((k / 3 | 0) % 2) * 0.26 }, 0);
    g.seg([2.3, 0, -1.2], [2.3, 2.1, -0.9], 0.04, BOIS); g.cyl(0.1, 0.1, 0.3, 6, TOILE, { x: 2.3, y: 2.05, z: -0.91 }); // l'écouvillon
  });
  piece(L, g => KIT.tonneaux(kit(g), 0, 0, 3), -0.5, 0, -2.4, 0, 20);
  piece(L, g => KIT.caisses(kit(g), 0, 0, 3), -2.3, 0, -2.3, 0.3, 20);
}
/** Les gravats d'une brèche (unités ×10, agrandis par sieges.js à mesure que la brèche s'ouvre) : talus d'éboulis, blocs culbutés, un merlon tombé, deux poutres. */
export function gravats(L, pierre) {
  const c2 = ombre(pierre, 0.82), c3 = ombre(pierre, 0.93);
  piece(L, g => {
    g.ball(1.5, c2, { x: -0.3, sx: 1.3, sy: 0.55, sz: 1.9 }, 1);
    for (let k = 0; k < 16; k++) { const a = alea(k) * 6.283, r = 0.5 + alea(k, 2) * 1.9, s = 0.3 + alea(k, 3) * 0.5; g.box(s * 1.3, s * 0.7, s, k % 3 ? pierre : c3, { x: -0.3 + Math.cos(a) * r * 0.8, y: Math.max(0, 0.75 - r * 0.38), z: Math.sin(a) * r * 1.15, rx: alea(k, 4) - 0.5, ry: a, rz: alea(k, 5) - 0.5 }); }
    g.box(0.9, 0.6, 0.5, pierre, { x: 1.3, y: 0.05, z: 0.4, rz: 0.5, ry: 0.4 });
    for (const [x, z, ry] of [[0.6, -1.2, 0.5], [-0.2, 1.4, -0.9]]) g.box(2, 0.14, 0.14, BRUN, { x, y: 0.5, z, ry, rz: 0.3 });
  });
}
/** Le camp des assiégeants (unités du camp ; mât du drapeau à l'origine, feu en (−1, 0), sentinelles en (1,5, ±1,6) posées par sieges.js) : tentes à
 *  deux pans sur leurs mâts, fanions aux couleurs du royaume, tente ronde de l'état-major, mât, foyer et marmite, faisceau de fusils, vivres, charrette. */
export function campRefait(L, roy) {
  const col = hex(roy);
  piece(L, g => {
    [[-1.5, -4.5], [2.5, -4], [-5, -3], [-1.5, 4.6], [2.5, 4]].forEach(([x, z], i) => {
      const toile = i % 2 ? 0xdcd3bf : TOILE;
      g.roof(2.7, 2.3, 1.6, toile, { x, z }); g.box(0.04, 0.95, 0.55, NOIR, { x: x + 1.34, z }); if (i % 2 === 0) g.roof(0.5, 2.36, 1.63, col, { x: x - 0.6, z }); // toile, entrée, bande du régiment
      for (const s of [-1, 1]) g.box(0.07, 1.95, 0.07, BOIS, { x: x + s * 1.36, z }); g.box(0.5, 0.26, 0.03, col, { x: x + 1.36 + 0.25, y: 1.66, z });
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.seg([x + a * 1.1, 0.75, z + b * 0.6], [x + a * 1.25, 0, z + b * 1.45], 0.02, 0x8a7a5a); // haubans
    });
    g.cyl(1.45, 1.45, 0.95, 8, TOILE, { x: -5, z: 3.2 }); g.cone(1.8, 1.5, 8, col, { x: -5, y: 0.95, z: 3.2 }); g.ball(0.14, OR, { x: -5, y: 2.5, z: 3.2 }); g.box(0.04, 0.8, 0.6, NOIR, { x: -3.55, z: 3.2 }); // l'état-major
    g.cyl(0.07, 0.1, 5.4, 5, BOIS); g.cyl(0.32, 0.4, 0.2, 6, PIERRE);                                                                                          // le mât du drapeau
    for (let k = 0; k < 7; k++) g.box(0.22, 0.14, 0.2, k % 2 ? 0x8a8478 : 0x9a9488, { x: -1 + Math.cos(k * 0.9) * 0.62, z: Math.sin(k * 0.9) * 0.62, ry: -k * 0.9 }); // le foyer
    for (const a of [0, 1.2, 2.4]) g.box(1, 0.14, 0.14, BRUN, { x: -1, y: 0.04, ry: a });
    for (const a of [0.5, 2.6, 4.7]) g.seg([-1 + Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75], [-1, 1.7, 0], 0.03, FER); g.cyl(0.26, 0.2, 0.3, 8, 0x2a2730, { x: -1, y: 0.7 }); // la marmite sur son trépied
    g.box(1.3, 0.2, 0.26, BOIS, { x: -1, z: 1.25 }); g.box(1.3, 0.2, 0.26, BOIS, { x: -1, z: -1.25 });                                                          // deux bancs
    for (const a of [0, 2.1, 4.2]) g.seg([3.4 + Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [3.4 - Math.cos(a) * 0.08, 2, -Math.sin(a) * 0.08], 0.035, BRUN);       // le faisceau de fusils
  });
  piece(L, g => KIT.tonneaux(kit(g), 0, 0, 3), -3.4, 0, 0.9, 0, 20);
  piece(L, g => KIT.caisses(kit(g), 0, 0, 3), -3.6, 0, -1.3, 0.4, 20);
  piece(L, g => KIT.sacs(kit(g), 0, 0, 5), 0.4, 0, 2.5, 0, 22);
  L.g.push(KIT.charrette(PLANCHE).scale(26, 26, 26).rotateY(-0.5).translate(5.2, 0, -0.3));
}

// ════════════════════════════════════════════════════════════════ maçonnerie sur un tracé (unités du monde)
// Le corps des murs, le fossé et le glacis suivent des polygones [x, z] calculés par remparts.js (contour réel de la ville, onglets, bastions) :
// ici on ne pose plus des pièces, on habille ces polygones triangle par triangle (un « tas » { p, c } versé dans un Geo).
const HAUT = [0, 1, 0];
const aire = P => { let A = 0; for (let i = 0; i < P.length; i++) { const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % P.length]; A += x1 * z2 - x2 * z1; } return A / 2; };
/** Polygone décalé vers l'extérieur de d : copie de decale de remparts.js (qui importe scene.js : ce fichier-ci doit se charger dans Node). */
function decale(P, d, lim = 2.2) {
  const n = P.length, sg = aire(P) > 0 ? 1 : -1;
  const nor = i => { const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % n], l = Math.hypot(x2 - x1, z2 - z1) || 1; return [sg * (z2 - z1) / l, -sg * (x2 - x1) / l]; };
  return P.map((p, i) => { const a = nor((i - 1 + n) % n), b = nor(i), c = a[0] * b[0] + a[1] * b[1], f = Math.min(lim, Math.sqrt(2 / Math.max(1 + c, 0.05))), sx = a[0] + b[0], sz = a[1] + b[1], l = Math.hypot(sx, sz) || 1; return [p[0] + sx / l * d * f, p[1] + sz / l * d * f]; });
}
const tas = () => ({ p: [], c: [] });
function tri(T, a, b, c, col, vers = HAUT) { // un triangle dont la face regarde du côté de vers ; les triangles plats sont laissés
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * nx + ny * ny + nz * nz < 1e-18) return;
  if (nx * vers[0] + ny * vers[1] + nz * vers[2] < 0) T.p.push(...a, ...c, ...b); else T.p.push(...a, ...b, ...c);
  T.c.push(col);
}
const quad = (T, a, b, c, d, col, vers) => { tri(T, a, b, c, col, vers); tri(T, a, c, d, col, vers); };
const verse = (g, T) => { if (T.c.length) g.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)), (x, y, z, i) => T.c[i]); };
function plat(T, P, y, col, trous = []) { // le dessus d'un polygone (troué), à plat
  const v = Q => Q.map(([x, z]) => new THREE.Vector2(x, z)), S = [P, ...trous].flat().map(([x, z]) => [x, y, z]);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v(P), trous.map(v))) tri(T, S[a], S[b], S[c], col);
}
function anneau(T, A, B, ya, yb, col) { // la bande entre deux polygones de mêmes sommets (deux décalages du même tracé), de la hauteur ya à yb : à plat ou en pente
  for (let i = 0, n = A.length; i < n; i++) { const k = (i + 1) % n; quad(T, [A[i][0], ya, A[i][1]], [A[k][0], ya, A[k][1]], [B[k][0], yb, B[k][1]], [B[i][0], yb, B[i][1]], col); }
}

/** Le corps d'un mur sur le polygone P (les mêmes arguments que dalle de remparts.js : même tracé, de y0 à y1), dans le style du moteur.
 *  faces[i] dit ce qu'est le côté P[i] → P[i+1] : 1 = parement extérieur (fruit : le pied s'écarte de fruit × hauteur, assises de deux teintes,
 *  pierres en saillie), 2 = parement droit côté ville (assises), 0 = coupe (joint avec le morceau voisin, lèvre d'une brèche ou d'une porte).
 *  Le pied glisse le long des coupes : deux morceaux voisins se rejoignent à l'onglet sans jour. Aux angles saillants entre deux parements,
 *  une chaîne d'angle plus claire (un bloc une assise sur deux). o = { fruit, assises } (assises: false : une levée de terre d'une seule teinte). */
export function mur(L, P, y0, y1, st, faces = null, o = {}) {
  const n = P.length, sg = aire(P) > 0 ? 1 : -1, F = faces || P.map(() => 1), assises = o.assises ?? true, d = (o.fruit ?? 0.1) * (y1 - y0), PAS = 0.02;
  if (n < 3 || !(y1 > y0)) return;
  const c1 = hex(st.pierre), c2 = assises ? ombre(st.pierre, 0.92) : c1, cj = assises ? ombre(st.pierre, 0.8) : c1, c3 = ombre(st.pierre, 0.84), clair = hex(st.haut ?? st.pierre);
  const E = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; return { ux, uz, l, nx: sg * uz, nz: -sg * ux }; });
  const glisse = (p, u, m) => { const k = u.ux * m.nx + u.uz * m.nz; return Math.abs(k) < 0.4 ? [p[0] + m.nx * d, p[1] + m.nz * d] : [p[0] + u.ux * d / k, p[1] + u.uz * d / k]; }; // le long de la coupe u, jusqu'à s'écarter de d du parement m
  const B = P.map((p, i) => { // le pied de chaque sommet
    const a = E[(i - 1 + n) % n], b = E[i], fa = F[(i - 1 + n) % n] === 1, fb = F[i] === 1;
    if (fa && fb) { const c = a.nx * b.nx + a.nz * b.nz, f = Math.min(2.2, Math.sqrt(2 / Math.max(1 + c, 0.05))), sx = a.nx + b.nx, sz = a.nz + b.nz, l = Math.hypot(sx, sz) || 1; return [p[0] + sx / l * d * f, p[1] + sz / l * d * f]; }
    return fa ? glisse(p, b, a) : fb ? glisse(p, a, b) : p;
  });
  const pt = (i, y) => { const t = (y - y0) / (y1 - y0); return [B[i][0] + (P[i][0] - B[i][0]) * t, y, B[i][1] + (P[i][1] - B[i][1]) * t]; };
  const ys = [y0]; if (assises) for (let k = Math.floor(y0 / PAS) + 1; k * PAS < y1 - 1e-6; k++) if (k * PAS > y0 + 1e-6) ys.push(k * PAS); ys.push(y1);
  const T = tas(), blocs = [];
  plat(T, P, y1, c2);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, e = E[i], vers = [e.nx, 0, e.nz];
    if (!F[i]) { quad(T, pt(i, y1), pt(k, y1), pt(k, y0), pt(i, y0), cj, vers); continue; }
    for (let s = 0; s < ys.length - 1; s++) { // les assises : mêmes niveaux d'un morceau à l'autre
      const ya = ys[s], yb = ys[s + 1], r = Math.round(ya / PAS);
      quad(T, pt(i, yb), pt(k, yb), pt(k, ya), pt(i, ya), r & 1 ? c2 : c1, vers);
      if (F[i] !== 1 || !assises || r & 1 || yb - ya < PAS * 0.9 || ya < y0 + 0.03) continue;
      const a = pt(i, ya), b = pt(k, ya), m = Math.floor(e.l / 0.25); // quelques pierres en saillie
      for (let j = 0; j < m; j++) { const f = (j + 0.2 + 0.6 * alea(r * 7 + j, i + 1)) / m; blocs.push([0.024, PAS * 0.8, 0.006, (j + r / 2) & 1 ? clair : c3, { x: a[0] + (b[0] - a[0]) * f, y: ya + PAS * 0.1, z: a[2] + (b[2] - a[2]) * f, ry: Math.atan2(-e.uz, e.ux) }]); }
    }
    const a = E[(i - 1 + n) % n]; // chaîne d'angle au sommet i
    if (assises && F[i] === 1 && F[(i - 1 + n) % n] === 1 && sg * (a.ux * e.uz - a.uz * e.ux) > 0.05) {
      const bx = a.nx + e.nx, bz = a.nz + e.nz, bl = Math.hypot(bx, bz) || 1;
      for (let s = 0; s < ys.length - 1; s++) { const ya = ys[s], q = pt(i, ya), c = Math.round(ya / PAS) & 2 ? 0.028 : 0.02; if (ys[s + 1] - ya > PAS * 0.9 && Math.round(ya / PAS) & 1) blocs.push([c, PAS * 0.9, c, clair, { x: q[0] - bx / bl * c * 0.45, y: ya + PAS * 0.05, z: q[2] - bz / bl * c * 0.45, ry: Math.atan2(-bz, bx) + Math.PI / 4 }]); }
    }
  }
  piece(L, g => { verse(g, T); for (const [w, h, p, c, t] of blocs) g.box(w, h, p, c, t); });
}
/** Un prisme droit d'une teinte (le dalle de remparts.js, sans son contour). */
export const prisme = (L, P, y0, y1, col) => mur(L, P, y0, y1, { pierre: col }, null, { fruit: 0, assises: false });
/** Le terre-plein d'un bastion ou d'une demi-lune : P est déjà rentré de l'épaisseur du parapet. */
export const plateforme = (L, P, y, col) => prisme(L, P, y, y + 0.004, col);
/** Levée de terre sous la palissade (Empire) : talus sur les deux longs côtés du quadrilatère [dehors a, dehors b, dedans b, dedans a]. */
export const levee = (L, P, y0, y1, col, _ep, faces = [1, 0, 1, 0]) => mur(L, P, y0, y1, { pierre: col }, faces, { fruit: 0.3, assises: false });
/** Banquette de terre derrière la palissade (Lumières) : talus côté ville seulement. */
export const banquette = (L, P, y0, y1, col) => levee(L, P, y0, y1, col, 0, [0, 0, 1, 0]);

/** Le dessus d'une courtine entre la face extérieure o0 → o1 et la face intérieure i0 → i1 (onglets compris), au niveau y du chemin de ronde :
 *  niveau 2, le muret du parapet (les merlons de creneaux s'y posent) et le chemin dallé ; niveaux 3-4, derrière le parapet (posé par parapet),
 *  la banquette de tir, le chemin de ronde dallé et le terre-plein gazonné. pw : l'épaisseur du parapet. */
export function dessus(L, o0, o1, i1, i0, y, pw, st, niveau) {
  const l = Math.hypot(o1[0] - o0[0], o1[1] - o0[1]), w = l && Math.abs((i0[0] - o0[0]) * (o1[1] - o0[1]) - (i0[1] - o0[1]) * (o1[0] - o0[0])) / l; if (!(l > 0.01 && w > pw)) return;
  const T = tas(), dedans = [i0[0] - o0[0], 0, i0[1] - o0[1]], dehors = [-dedans[0], 0, -dedans[2]], c2 = ombre(st.haut, 0.92);
  const en = (t, f, yy) => { const ax = o0[0] + (i0[0] - o0[0]) * t, az = o0[1] + (i0[1] - o0[1]) * t, bx = o1[0] + (i1[0] - o1[0]) * t, bz = o1[1] + (i1[1] - o1[1]) * t; return [ax + (bx - ax) * f, yy, az + (bz - az) * f]; };
  const bande = (z0, z1, h, col, nb = 1) => { // entre les profondeurs z0 et z1 depuis la face extérieure, en nb dalles de deux teintes
    const t0 = z0 / w, t1 = Math.min(1, z1 / w);
    for (let k = 0; k < nb; k++) {
      const f0 = k / nb, f1 = (k + 1) / nb, c = nb > 1 && k & 1 ? c2 : col;
      quad(T, en(t0, f0, y + h), en(t0, f1, y + h), en(t1, f1, y + h), en(t1, f0, y + h), c);
    }
    quad(T, en(t1, 0, y + h), en(t1, 1, y + h), en(t1, 1, y), en(t1, 0, y), col, dedans); quad(T, en(t0, 0, y + h), en(t0, 1, y + h), en(t0, 1, y), en(t0, 0, y), col, dehors); // les deux chants
  };
  const nb = Math.max(1, Math.round(l / 0.04));
  if (niveau === 2) { bande(0, pw, 0.012, hex(st.haut)); bande(pw, w, 0.004, hex(st.haut), nb); }
  else { bande(pw, pw + 0.012, 0.007, ombre(st.haut, 0.86)); bande(pw + 0.012, pw + 0.036, 0.004, hex(st.haut), nb); bande(pw + 0.036, w, 0.004, HERBE); }
  piece(L, g => verse(g, T));
}
/** Le parapet d'un rempart bastionné sur la face a → b (dehors du côté −z), à y : muret percé d'embrasures à canon, merlons de deux teintes ; à l'ère
 *  industrielle, un parapet de terre gazonné revêtu de brique côté place. banq : avec sa banquette de tir (faces des bastions). */
export function parapet(L, a, b, y, pw, st, EPOQUE, banq = false) {
  const { l, ry } = axe(a, b); if (l < 0.01) return;
  const c2 = ombre(st.haut, 0.86), n = Math.max(1, Math.round(l / 0.11));
  piece(L, g => {
    if (EPOQUE === 'industrie') { g.roof(l, pw * 1.2, 0.022, HERBE, { x: l / 2, z: pw * 0.55 }); g.box(l, 0.012, 0.004, st.pierre, { x: l / 2, z: pw }); }
    else {
      g.box(l, 0.009, pw, st.haut, { x: l / 2, z: pw / 2 });
      for (let k = 0; k < n; k++) g.box(l / n - 0.014, 0.011, pw + 0.003, k & 1 ? st.haut : c2, { x: l * (k + 0.5) / n, y: 0.009, z: pw / 2 });
    }
    if (banq) g.box(l, 0.007, 0.012, c2, { x: l / 2, z: pw + 0.006 });
  }, a[0], y, a[1], ry);
}
/** Les deux lisses de fer boulonnées sur la palissade de planches de l'ère industrielle (face a → b, pied à y). */
export function rails(L, a, b, y) {
  const { l, ry } = axe(a, b); if (l < 0.01) return;
  piece(L, g => { for (const hh of [0.022, 0.05]) { g.box(l, 0.007, 0.004, 0x5a5f66, { x: l / 2, y: hh, z: -0.002 }); for (let x = 0.0135; x < l; x += 0.108) g.box(0.004, 0.004, 0.002, FER, { x, y: hh + 0.0015, z: -0.005 }); } }, a[0], y, a[1], ry);
}
/** Estacade (niveau 1) là où la rivière traverse la palissade, centrée en c sur la face (u : le sens du mur) : deux gros pieux, une file de
 *  pieux espacés plantés dans l'eau, une lisse, une passerelle de planches. */
export function estacade(L, c, u, y, larg, w, H, st) {
  const c2 = ombre(st.bois, 0.86), n = Math.max(2, Math.round(larg / 0.045));
  piece(L, g => {
    for (const s of [-1, 1]) { g.cyl(0.013, 0.015, H + 0.07, 6, st.bois, { x: s * larg / 2, y: -0.04, z: w / 2 }); g.cone(0.013, 0.02, 6, st.bois, { x: s * larg / 2, y: H + 0.03, z: w / 2 }); }
    for (let k = 1; k < n; k++) g.cyl(0.006, 0.007, H * 0.6 + 0.04 + (k % 2) * 0.008, 5, k % 3 ? st.bois : c2, { x: -larg / 2 + larg * k / n, y: -0.04, z: w / 2, rx: k % 2 ? 0.1 : -0.1 });
    g.box(larg, 0.008, 0.008, BRUN, { y: H * 0.42, z: w / 2 + 0.008 });
    g.box(larg + 0.03, 0.005, 0.028, PLANCHE, { y: H * 0.66, z: w / 2 + 0.02 }); for (const s of [-1, 1]) g.box(0.006, 0.006, 0.034, BRUN, { x: s * larg * 0.3, y: H * 0.66 - 0.006, z: w / 2 + 0.02 });
  }, c[0], y, c[1], Math.atan2(-u.uz, u.ux));
}
/** Arche(s) de pierre (niveaux 2 à 4) là où la rivière traverse le mur, centrée(s) en c sur la face extérieure (u : le sens du mur) : culées,
 *  une pile à avant-becs quand le passage est large, voûtes surbaissées à claveaux de deux teintes et clef claire, grilles de fer dans l'eau,
 *  tympan, et par-dessus le chemin de ronde et son parapet qui continuent. */
export function arche(L, c, u, y, larg, w, H, st, niveau, EPOQUE) {
  const n = larg > 0.36 ? 2 : 1, ep = 0.03, sp = (larg - (n - 1) * ep) / n, fl = Math.min(0.028, sp * 0.3), hs = H * 0.5, c2 = ombre(st.pierre), pw = niveau === 2 ? 0.016 : 0.022;
  const R = (sp * sp / 4 + fl * fl) / (2 * fl), a0 = Math.asin(sp / 2 / R), nv = 7;
  piece(L, g => {
    g.box(larg + 0.01, H - hs, w, st.pierre, { y: hs, z: w / 2 });                                                     // le tympan
    for (const s of [-1, 1]) g.box(0.03, H + 0.04, w + 0.012, st.pierre, { x: s * (larg / 2 + 0.01), y: -0.04, z: w / 2 }); // les culées
    if (n === 2) { g.box(ep, hs + 0.04, w + 0.008, st.pierre, { y: -0.04, z: w / 2 }); for (const s of [0, 1]) g.cyl(ep * 0.58, ep * 0.58, hs * 0.7 + 0.04, 3, c2, { y: -0.04, z: s ? w + 0.002 : -0.002, ry: s ? 0 : Math.PI }); }
    for (let k = 0; k < n; k++) {
      const xc = -larg / 2 + sp / 2 + k * (sp + ep);
      for (let i = 0; i < nv; i++) { const a = -a0 + (i + 0.5) / nv * 2 * a0, cle = i === (nv - 1) / 2; g.box(2 * a0 * R / nv * 1.03, cle ? 0.04 : 0.034, w + (cle ? 0.012 : 0.007), cle ? st.haut : i & 1 ? c2 : st.pierre, { x: xc + R * Math.sin(a), y: hs - R + R * Math.cos(a), z: w / 2, rz: -a }); }
      for (let x = xc - sp / 2 + 0.02; x < xc + sp / 2 - 0.012; x += 0.03) g.box(0.004, hs + 0.03, 0.004, FER, { x, y: -0.03, z: w * 0.3 }); // la grille
      g.box(sp, 0.004, 0.004, FER, { x: xc, y: (hs - fl) * 0.55, z: w * 0.3 });
    }
    g.box(larg + 0.01, 0.004, w - pw, niveau >= 3 ? HERBE : st.haut, { y: H, z: pw + (w - pw) / 2 });
    if (niveau === 2) g.box(larg + 0.01, 0.012, pw, st.haut, { y: H, z: pw / 2 });
  }, c[0], y, c[1], Math.atan2(-u.uz, u.ux));
  const a = [c[0] - u.ux * larg / 2, c[1] - u.uz * larg / 2], b = [c[0] + u.ux * larg / 2, c[1] + u.uz * larg / 2];
  if (niveau === 2) creneaux(L, a, b, y + H, pw, st, EPOQUE); else { cordon(L, a, b, y + H, st); parapet(L, a, b, y + H, pw, st, EPOQUE, true); }
}

/** Fossé devant la palissade (niveau 1) : un creux en V autour du tracé Q et la terre rejetée en bourrelet vers la campagne. */
export function fossePalissade(L, Q, y) {
  const T = tas(), A = decale(Q, 0.012), B = decale(Q, 0.032), C = decale(Q, 0.055), D = decale(Q, 0.068);
  anneau(T, A, B, y + 0.006, y + 0.002, 0x6a4e30); anneau(T, B, C, y + 0.002, y + 0.008, 0x8a6a44); anneau(T, C, D, y + 0.008, y + 0.002, TERRE);
  piece(L, g => verse(g, T));
}
/** Le bassin d'une demi-lune (niveau 4) : l'eau autour du triangle tri, tenue par une margelle de pierre en pente. */
export function douve(L, tri, y, st) {
  const T = tas(), A = decale(tri, 0.04), B = decale(tri, 0.054);
  plat(T, A, y + 0.014, EAU); anneau(T, A, B, y + 0.014, y + 0.003, ombre(st.pierre, 0.9));
  piece(L, g => verse(g, T));
}
/** Les dehors d'un rempart bastionné (niveaux 3-4), autour de l'enveloppe ENV des bastions (FULL : le pied exact des murs, trou du fossé), au sol y :
 *  fossé large de dm (en eau à la citadelle, à sec sinon), contrescarpe maçonnée, chemin couvert sablé et sa palissade basse, glacis en pente
 *  large de dg et son liseré. passes = [[x, z, ux, uz, largeur, eau, y de la porte]] : les passages (routes, rivières, demi-lunes) sur la face,
 *  u le sens du mur ; la palissade s'y ouvre, et chaque route franchit le fossé sur un pont dormant de bois (de pierre à l'ère industrielle)
 *  prolongé d'un pont-levis baissé, tenu par ses chaînes à la porte (H : la hauteur du mur). */
export function fosse(L, ENV, FULL, y, dm, dg, niveau, st, passes = [], H = 0.13, indus = false) {
  const eau = niveau === 4, M0 = decale(ENV, dm - 0.012, 1.6), M = decale(ENV, dm, 1.6), C0 = decale(ENV, dm + 0.03, 1.6), C = decale(ENV, dm + 0.036, 1.6), Gl = decale(ENV, dm + dg, 1.6), T = tas();
  plat(T, M, y + (eau ? 0.008 : 0.006), eau ? EAU : TERRE, [FULL]);
  anneau(T, M0, M, y + 0.006, y + 0.01, ombre(st.pierre, 0.88));   // la contrescarpe
  anneau(T, M, C0, y + 0.01, y + 0.01, SABLE);                     // le chemin couvert
  anneau(T, C0, C, y + 0.01, y + 0.014, ombre(GLACIS, 0.9));       // la crête du glacis
  anneau(T, C, Gl, y + 0.014, y + 0.005, GLACIS);
  anneau(T, Gl, decale(Gl, 0.012), y + 0.005, y + 0.003, 0x6f8a44); // liseré du glacis, lisible de loin
  const dans = (x, z) => passes.some(([cx, cz, ux, uz, g]) => { const dx = x - cx, dz = z - cz, t = dx * uz - dz * ux; return Math.abs(dx * ux + dz * uz) < g / 2 + 0.03 && t > 0 && t < 0.7; });
  piece(L, g => {
    verse(g, T);
    C0.forEach((a, i) => { // la palissade du chemin couvert (pieux épointés, une lisse), au pied de la crête : ouverte devant les passages
      const b = C0[(i + 1) % C0.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.06)); let d = null, f = null;
      const lisse = () => { if (d && f !== d) g.seg([d[0], y + 0.017, d[1]], [f[0], y + 0.017, f[1]], 0.0015, BRUN); d = null; };
      for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (dans(x, z)) { lisse(); continue; } g.cone(0.0045, 0.022, 4, k & 1 ? BOIS : BRUN, { x, y: y + 0.008, z }); d ||= [x, z]; f = [x, z]; }
      if (d && !dans(b[0], b[1])) f = b; lisse();
    });
  });
  for (const [cx, cz, ux, uz, larg, rive, yp] of passes) { // les ponts
    if (rive) continue;
    const nx = uz, nz = -ux; let lp = 9;
    M.forEach((A, i) => { const B = M[(i + 1) % M.length], ex = B[0] - A[0], ez = B[1] - A[1], den = nx * ez - nz * ex; if (Math.abs(den) < 1e-9) return; const t = ((A[0] - cx) * ez - (A[1] - cz) * ex) / den, s = ((A[0] - cx) * nz - (A[1] - cz) * nx) / den; if (s >= 0 && s <= 1 && t > 0.02 && t < lp) lp = t; });
    lp = lp > 0.5 ? (eau ? 0.15 : 0.12) : lp + 0.014; // la contrescarpe en face de la porte (à défaut, la longueur de web_engine)
    const wd = Math.min(0.085, larg * 0.6), ya = yp + 0.004, yb = y + 0.011, lv = Math.min(0.05, lp * 0.4), yd = z => ya + (yb - ya) * (-z / lp), T = tas(), nb = Math.max(2, Math.round(lp / 0.018));
    for (let k = 0; k < nb; k++) { // le tablier, planche par planche : le pont-levis (sombre) contre la porte, puis le pont dormant
      const z0 = -lp * k / nb, z1 = -lp * (k + 1) / nb, levis = -z1 <= lv + 1e-6, c = levis ? (k & 1 ? 0x6b4426 : 0x5b3a1e) : indus ? (k & 1 ? 0x8a867e : 0x9a968e) : k & 1 ? PLANCHE : ombre(PLANCHE, 0.9);
      quad(T, [-wd / 2, yd(z0), z0], [wd / 2, yd(z0), z0], [wd / 2, yd(z1), z1], [-wd / 2, yd(z1), z1], c);
      for (const s of [-1, 1]) quad(T, [s * wd / 2, yd(z0), z0], [s * wd / 2, yd(z1), z1], [s * wd / 2, yd(z1) - 0.006, z1], [s * wd / 2, yd(z0) - 0.006, z0], ombre(c, 0.8), [s, 0, 0]);
    }
    quad(T, [-wd / 2, yb, -lp], [wd / 2, yb, -lp], [wd / 2, yb - 0.006, -lp], [-wd / 2, yb - 0.006, -lp], BRUN, [0, 0, -1]);
    piece(L, g => {
      verse(g, T);
      for (let z = -lv; z > -lp + 0.015; z -= 0.05) { // les palées du pont dormant
        const h = yd(z) - 0.006 - (y - 0.03);
        if (indus) g.box(wd + 0.008, h, 0.012, 0x8a867e, { y: y - 0.03, z }); else { for (const s of [-1, 1]) g.cyl(0.004, 0.005, h + 0.02, 5, BRUN, { x: s * (wd / 2 - 0.006), y: y - 0.03, z }); g.box(wd + 0.006, 0.005, 0.006, BOIS, { y: yd(z) - 0.011, z }); }
      }
      for (const s of [-1, 1]) {
        g.seg([s * wd / 2, yd(-lv) + 0.014, -lv], [s * wd / 2, yb + 0.014, -lp], 0.0016, indus ? FER : BOIS);                                     // garde-corps du pont dormant
        for (let k = 0; k <= 2; k++) { const z = -lv - (lp - lv) * k / 2; g.box(0.004, 0.016, 0.004, indus ? FER : BOIS, { x: s * wd / 2, y: yd(z), z }); }
        g.seg([s * wd / 2, yd(-lv) + 0.002, -lv], [s * wd * 0.42, yp + H * 0.72, -0.004], 0.0011, FER);                                          // les chaînes du pont-levis
      }
    }, cx, 0, cz, Math.atan2(-uz, ux));
  }
}

// ════════════════════════════════════════════════════════════════ troisième passe : ce que sieges.js, forts.js et marine.js posaient encore en boîtes
/** Ce que porte un soldat de sieges.js (unités du soldat : la figurine du moteur y fait 2,2 de haut, face à +z) : la pelle du terrassier,
 *  la caisse cerclée ou le sac noué du pillard, sur l'épaule. */
export function charge(L, objet) {
  piece(L, g => {
    if (objet === 'pelle') { g.seg([-0.36, 1.4, 0.2], [-0.36, 0.5, 0.95], 0.035, BRUN, 5); g.box(0.26, 0.3, 0.035, 0x9a9a9a, { x: -0.36, y: 0.2, z: 1.03, rx: -0.7 }); g.box(0.14, 0.035, 0.035, BRUN, { x: -0.36, y: 1.4, z: 0.2 }); }
    if (objet === 'caisse') { g.box(0.95, 0.7, 0.8, 0xb07a3a, { y: 1.95, z: -0.3, ry: 0.3 }); for (const y of [2.05, 2.45]) g.box(0.98, 0.07, 0.83, BRUN, { y, z: -0.3, ry: 0.3 }); }
    if (objet === 'sac') { g.ball(0.52, 0xd9c08a, { y: 2.35, z: -0.32, sy: 0.85 }, 1); g.cone(0.14, 0.26, 5, 0xc9b07a, { y: 2.72, z: -0.32 }); g.box(0.3, 0.04, 0.3, BRUN, { y: 2.72, z: -0.32 }); }
  });
}
/** La hampe d'un drapeau planté (celui de la brèche, le drapeau blanc de la place) : haute de h, de rayon r, pomme dorée. */
export function hampe(L, h, r) { piece(L, g => { g.cyl(r * 0.7, r, h, 5, BRUN); g.ball(r * 1.6, OR, { y: h }, 0); }); }

/** La tour des signaux d'un fort de niveau 3, pied à l'origine du lot (unités du monde) : en 1700 une tour de guet de bois (poteaux, croisillons,
 *  plate-forme, échelle) et son brasero — forts.js y pose les flammes, à y = h + 0,026 ; ensuite la tour du télégraphe (pierre ; brique et mât
 *  de fer à l'ère industrielle), dont forts.js fait battre le régulateur et les bras (brasSignaux) sur un pivot à y = h + 0,12. */
export function tourSignaux(L, EPOQUE, h = 0.2) {
  const indus = EPOQUE === 'industrie', C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  piece(L, g => {
    if (EPOQUE === 'ancien') {
      C.forEach(([a, b], k) => {
        const [c, d] = C[(k + 1) % 4];
        g.seg([a * 0.034, 0, b * 0.034], [a * 0.026, h, b * 0.026], 0.005, BOIS);
        g.seg([a * 0.032, h * 0.08, b * 0.032], [c * 0.029, h * 0.5, d * 0.029], 0.0022, BRUN); g.seg([a * 0.03, h * 0.5, b * 0.03], [c * 0.03, h * 0.5, d * 0.03], 0.003, BOIS); g.seg([a * 0.029, h * 0.52, b * 0.029], [c * 0.027, h * 0.96, d * 0.027], 0.0022, BRUN);
        g.box(0.004, 0.026, 0.004, BOIS, { x: a * 0.038, y: h + 0.006, z: b * 0.038 }); g.seg([a * 0.038, h + 0.03, b * 0.038], [c * 0.038, h + 0.03, d * 0.038], 0.002, BOIS); // garde-corps
      });
      g.box(0.084, 0.008, 0.084, PLANCHE, { y: h });
      g.cyl(0.004, 0.007, 0.012, 5, FER, { y: h + 0.008 }); g.cyl(0.017, 0.01, 0.012, 8, FER, { y: h + 0.018 });                                       // le brasero
      for (const s of [-1, 1]) g.seg([s * 0.009, 0, 0.075], [s * 0.009, h, 0.044], 0.0017, BRUN); for (let k = 1; k < 9; k++) g.seg([-0.009, h * k / 9, 0.075 - 0.031 * k / 9], [0.009, h * k / 9, 0.075 - 0.031 * k / 9], 0.0014, BRUN); // l'échelle
      return;
    }
    const c = indus ? 0xa0583e : PIERRE, c2 = ombre(c), ct = indus ? FER : BRUN;
    g.cyl(0.039, 0.047, h, 4, c, { ry: Math.PI / 4 }); g.box(0.064, 0.007, 0.064, c2, { y: h - 0.034 }); g.box(0.072, 0.008, 0.072, indus ? c2 : 0xdfd6c0, { y: h });  // fût à fruit, cordon, plate-forme
    for (const [a, b] of C) g.box(0.014, 0.014, 0.014, indus ? c2 : 0xdfd6c0, { x: a * 0.029, y: h + 0.008, z: b * 0.029 });
    g.box(0.018, 0.034, 0.004, NOIR, { z: 0.032 }); for (const y of [0.08, 0.14]) g.box(0.006, 0.022, 0.004, NOIR, { y, z: 0.03 });                    // porte, fentes
    g.box(0.03, 0.026, 0.03, indus ? 0x5a5f66 : BOIS, { y: h + 0.008 }); g.roof(0.036, 0.036, 0.012, indus ? FER : ARDOISE, { y: h + 0.034 });            // la cabine du guetteur, sous le mât
    g.cyl(0.003, 0.004, 0.085, 5, ct, { y: h + 0.044 }); for (const s of [-1, 1]) g.seg([0, h + 0.1, 0], [s * 0.03, h + 0.01, 0], 0.001, ct);          // le mât et ses haubans
  });
}
/** Les pièces mobiles du télégraphe, autour de leur axe (l'origine) : 'regulateur' (la grande barre, son moyeu) ou 'bras' (un indicateur et son contrepoids). */
export function brasSignaux(L, quoi, fer = false) {
  const c = fer ? FER : 0x2b2b30;
  piece(L, g => {
    if (quoi === 'regulateur') { g.box(0.13, 0.012, 0.005, c, { y: -0.006 }); g.box(0.016, 0.016, 0.008, fer ? 0x6a6f76 : BRUN, { y: -0.008 }); }
    else { g.box(0.008, 0.05, 0.004, c, { y: -0.003 }); g.box(0.012, 0.008, 0.005, fer ? 0x6a6f76 : 0xdfd6c0, { y: 0.04 }); }
  });
}
/** Un ouvrier des travaux d'un fort (unités de son modèle : 2,2 de haut comme les soldats, face à +x) : figurine du moteur en chemise et
 *  chapeau de paille ; un bloc de pierre sur la tête, ou la masse à la main. */
export function ouvrierRefait(L, bloc) {
  piece(L, g => {
    KIT.figurine(g, 0, 0, { habit: 0xe8e2d0, bas: 0x5a4632, coiffe: 'nu', coiffeC: 0xd9b45a, buffle: false, arme: null }, 49, Math.PI / 2);
    g.cyl(0.52, 0.52, 0.05, 8, 0xd9b45a, { y: 2.02 });                                                                       // le bord du chapeau
    if (bloc) g.box(0.6, 0.4, 0.5, PIERRE, { y: 2.3, x: -0.05, ry: 0.2 });
    else { g.seg([0.3, 1.0, 0.3], [0.75, 1.75, 0.3], 0.035, BRUN, 5); g.box(0.2, 0.2, 0.34, FER, { x: 0.75, y: 1.66, z: 0.13 }); }
  });
}
/** Un tronçon du retranchement d'une armée (unités de l'arc de forts.js ; x le long de l'arc sur la longueur l, +z vers l'ennemi) : fossé et
 *  son caillebotis, banquette, parapet de terre en dos d'âne, clayonnage tenu par des piquets. */
export function retranche(L, l, ry, i = 0) {
  piece(L, g => {
    g.box(l, 0.004, 0.034, 0x4a3522, { z: -0.026 }); if (i % 3 === 1) for (const k of [-0.25, 0.25]) g.box(l * 0.3, 0.002, 0.018, PLANCHE, { x: l * k, y: 0.004, z: -0.026 });
    g.box(l, 0.008, 0.012, ombre(TERRE, 0.9), { z: -0.004 });
    g.roof(l, 0.05, 0.032, i % 2 ? TERRE : ombre(TERRE, 0.94), { z: 0.026 });
    g.box(l, 0.016, 0.003, OSIER, { z: 0.003 }); for (const k of [-0.3, 0.3]) g.box(0.004, 0.024, 0.004, BRUN, { x: l * k, z: 0.001 });
  }, 0, 0, 0, ry);
}
/** Ce qui couronne un tronçon du retranchement une fois creusé (même repère) : 'gabion', 'fascine' liée de deux harts, ou 'sacs' de terre. */
export function garniture(L, genre, l, ry) {
  piece(L, g => {
    if (genre === 'gabion') panier(g, 0, 0.026, 0.018, 0.04);
    else if (genre === 'fascine') { g.cyl(0.011, 0.011, l * 0.9, 6, OSIER, { x: l * 0.45, y: 0.011, z: 0.026, rz: Math.PI / 2 }); for (const k of [-0.28, 0.28]) g.box(0.005, 0.024, 0.024, BRUN, { x: l * k, y: -0.001, z: 0.026 }); }
    else { for (const d of [-0.026, 0, 0.026]) g.ball(0.016, d ? 0xd8c9a0 : 0xcbbb90, { x: d, y: 0.008, z: 0.026, sx: 1.3, sy: 0.7 }, 0); for (const d of [-0.013, 0.013]) g.ball(0.015, 0xd8c9a0, { x: d, y: 0.026, z: 0.026, sx: 1.3, sy: 0.7 }, 0); }
  }, 0, 0.024, 0, ry);
}
/** La fiche d'un navire de marine.js sans son ancien dessin (T : sa ligne de TYPES) : les sabords d'où partent les bordées, le haut de la cheminée
 *  d'où sort la fumée, les axes des roues à aubes, la place des pavillons (poupe, grand mât). La coque et le gréement viennent du moteur. */
export function ficheNavire(type, T) {
  const { L: Lg, W, H } = T, ports = { d: [], g: [] }, yP = H + T.dunette, grand = T.mats.reduce((a, b) => (b[1] > a[1] ? b : a));
  for (const yb of T.bandes) for (let x = -Lg * 0.27; x <= Lg * 0.18; x += 0.56) for (const s of [1, -1]) (s > 0 ? ports.d : ports.g).push([x, yb, s * (W / 2 + 0.2)]);
  return { type, T, ports, fum: T.cheminee ? [T.cheminee[0], H + T.cheminee[1] + 0.1, 0] : null, roues: T.roues ? [1, -1].map(s => [0, H * 0.5, s * (W / 2 + 0.26)]) : [],
    drapeaux: [[-Lg / 2 + 0.06, yP + 1.12, 0, 1.25, 0.8, Math.PI], [grand[0], H + grand[1] + 0.02, 0, 1.7, 0.28, Math.PI]] };
}

// ── Cinquième passe : les effets et l'interface de la guerre, dessinés avec Geo et rendus par la lueur du moteur (Maquette.LUEUR) ou
// son matériau de surface. Les géométries sont partagées (userData.partage : sieges.oter ne les libère pas).
const part = g => { g.userData.partage = true; return g; };
let _langues = null;
/** Les trois langues d'un feu (cônes aux teintes des feux du moteur), chacune posée sur sa base. */
export const langues = () => _langues ||= [[0.5, FLAMME], [0.34, 0xffd34d], [0.38, BRAISE]].map(([h, c]) => part(geoDe(g => { g.cone(0.12, h, 5, c); g.cone(0.07, h * 0.5, 5, 0xfff2b0, { y: h * 0.62 }); })));
/** Une lueur du moteur qui peut s'estomper (ondes, halos) : un matériau à soi, à jeter par dispose() ; il suit l'heure comme LUEUR. */
export function lueur(extra = {}) { const m = LUEUR.clone(); m.setValues({ transparent: true, depthWrite: false, ...extra }); m.onBeforeRender = () => m.color.copy(LUEUR.color); return m; }
/** L'étoffe d'un pavillon (w × h, flotte vers +x, attachée en x = 0) : six lés de toile un peu épais, l'ourlet plus sombre. Couleurs par
 *  sommet en gris : la couleur du royaume est celle du matériau. onduler() la fait claquer. */
export function etoffe(w, h) {
  const g = geoDe(g => { for (let k = 0; k < 6; k++) g.box(w / 6, h, w * 0.02, k === 5 ? 0xb4b4b4 : k % 2 ? 0xe6e6e6 : 0xffffff, { x: (k + 0.5) * w / 6, y: -h / 2 }); });
  g.userData.w = w; g.userData.z0 = Float32Array.from({ length: g.attributes.position.count }, (_, i) => g.attributes.position.getZ(i));
  return g;
}
/** Fait onduler une étoffe : la vague (phase) court de la hampe au bout, d'amplitude amp × w. */
export function onduler(g, phase, amp) {
  const p = g.attributes.position, { w, z0 } = g.userData;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w; p.setZ(i, z0[i] + Math.sin(phase - u * 5) * u * amp * w); }
  p.needsUpdate = true;
}
/** Un anneau plein (tore à quatre pans, aplati) de rayon r et d'épaisseur e, à plat sur le sol. */
export const cerceau = (r, e, c, seg = 48) => part(geoDe(g => g.add(new THREE.TorusGeometry(r, e, 4, seg).rotateX(Math.PI / 2), c, { sy: 0.45 })));
/** Un chevron posé sur l'eau, pointe vers +x : deux réglettes en V. */
export const chevron = c => part(geoDe(g => { for (const s of [-1, 1]) g.box(0.22, 0.014, 0.06, c, { x: 0.02, z: s * 0.075, ry: s * 0.75 }); }));
/** Un médaillon face à +z (diamètre 1) : « ! » sur fond orange, ou étoile à quatre branches sur fond clair. */
export const signe = genre => part(geoDe(g => {
  const N = 0x24180f; g.add(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 18).rotateX(Math.PI / 2), genre === '!' ? 0xffb02e : 0xfff2b8); g.add(new THREE.TorusGeometry(0.46, 0.045, 4, 18), N);
  if (genre === '!') { g.box(0.14, 0.36, 0.05, N, { y: -0.06, z: 0.04 }); g.box(0.14, 0.13, 0.05, N, { y: -0.3, z: 0.04 }); }
  else for (const t of [{ sx: 0.3, sz: 0.2 }, { sy: 0.3, sz: 0.2 }]) g.add(new THREE.OctahedronGeometry(0.36), 0x2f5fa8, { ...t, z: 0.05 });
}));
/** Un tiret de route de mer (long de 0,15 selon x, large de 1 selon z : la largeur est donnée par l'échelle), sur sa semelle sombre. */
export const tiret = () => part(geoDe(g => { g.box(0.19, 0.006, 1.5, 0x30261e, { y: -0.004 }); g.box(0.15, 0.012, 1, 0xffffff); }));
/** Un brin de cordage de longueur 1 selon +z et de rayon 1 (mis à l'échelle par l'appelant). */
export const brin = () => part(geoDe(g => g.seg([0, 0, 0], [0, 0, 1], 1, 0xe0c890, 5)));
/** La lanterne sourde d'un espion : le cœur de la flamme. */
export const flammeche = () => part(geoDe(g => g.ball(1, 0xffc86a, {}, 1)));

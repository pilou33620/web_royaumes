// ─────────────────────────────────────────────────────────────
//  Les bords des quartiers : le sol de chacun va jusqu'au bord de sa case (ni bordure, ni liseré, ni bande entre deux), en pente douce vers un voisin
//  plus haut ; vers la campagne, c'est elle qui entre chez lui : une lisière, le vrai sol de la carte (ses couleurs, sa texture), au bord irrégulier ;
//  et ses accès :
//  - une chaussée de la même allure que les routes du jeu, au milieu de chaque côté qui a une route, une ruelle ou un quartier où l'on roule ; elle
//    débouche en s'évasant dans la rue en anneau, rejoint la rue d'un centre-ville, ou entre dans le quartier jusqu'à sa place centrale ou son premier grand bâtiment (acces.js ; les voitures y font demi-tour) ;
//  - un quartier qu'aucune rue n'atteint en reçoit une d'un quartier voisin ; autour d'une ferme, un chemin de terre mène au sien ; là où passe un bus, une vraie rue d'un côté à l'autre.
//  creerRaccords(e, monde) → { *refaire(poses), place } ; poses : [{ it, t }], t : le type posé (index.js, preparer), null : dessiné par le moteur.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CATALOG, champs, demiLargeurRoute, BORDURE_ROUTE, voie, debutPente } from '../engine/Buildings.js';
import { surfaceMaterial, compacter, parSecteurs } from '../engine/shared.js';
import { rueDe } from '../engine/Quartiers.js';
import { TROTTOIR as BORDURE } from './quartiers/commun.js';
import { ruesTraversee } from './quartiers/villes_plan.js';
import { essenceDe, occupation, planter } from './alignements.js';
import { CHEMIN_FERME } from './quartiers/fermes.js';
import { coteVers, libre, interdit, couloirs, ENTREE, PARC, SOL_MER } from './acces.js';

const COTE = 0.866, CHAUSSEE = 0x807b76, TROTTOIR = 0xe9e4d8, TIRETS = 0xf2c84a, CHEMIN = 0xd9c59a, PLAT = 0.05;
const quartier = (c) => (CATALOG[c?.building?.type]?.cat === 'quartiers' ? c.building : null);
/** Le moteur trace-t-il une ruelle de banlieue du quartier it vers la case v ? (Liaisons : mêmes conditions) */
const ruelle = (it, v) => !champs(it.cell) && (it.variant === 1 || it.variant === 2) && !v.building && !v.rail && !v.tram && !v.river && !v.reserve && !v.lava && v.h >= 0 && v.biome !== 'marsh' && !v.mont;

/** Dans la direction [dx, dz] du modèle, la distance au centre du premier obstacle en venant du bord (une fois par type et par direction). */
function obstacle(t, dx, dz, demi) {
  const cle = Math.round(dx * 9) + ',' + Math.round(dz * 9), M = t.obstacles ||= new Map(); if (M.has(cle)) return M.get(cle);
  let r0 = 0.2; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); t.src.updateMatrixWorld(true);
  const inv = t.src.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  t.src.traverse((o) => {
    if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (t.garde.has(p)) return;
    const { position: P, color: K } = o.geometry.attributes, I = o.geometry.index, n = I ? I.count : P.count; m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < n; i += 3) {
      [A, B, C].forEach((v, k) => v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m)); const long = Math.max(A.distanceTo(B), A.distanceTo(C), B.distanceTo(C)), q = I ? I.getX(i) : i;
      if (Math.max(A.y, B.y, C.y) < 0.05 && !(K && interdit(K.getX(q), K.getY(q), K.getZ(q), long))) continue;
      const g = Math.max(1, Math.ceil(long / 0.025));
      for (let a = 0; a <= g; a++) for (let b = 0; a + b <= g; b++) { const u = a / g, v = b / g, w = 1 - u - v, x = A.x * w + B.x * u + C.x * v, z = A.z * w + B.z * u + C.z * v, r = x * dx + z * dz; if (r > r0 && r < 0.82 && Math.abs(x * dz - z * dx) < demi) r0 = r; }
    }
  });
  M.set(cle, r0); return r0;
}

/** Les quartiers qui ont un parking à l'entrée : les zones techniques, le stade et la réserve. */
const PARKINGS = new Set(['energie', 'industrie', 'epuration', 'dessalement', 'aqueduc', 'port', 'aerodrome', 'spatioport', 'divertissement', 'reserve']);
/** Ceux, dessinés par le moteur, dont les rues d'entrée se rejoignent autour de la piste ou du pas de tir. */
const DESSERTE = new Set(['aerodrome', 'spatioport']);
const vert = (c) => c[1] > c[0] * 1.08;
/** Par où une rue arrêtée du côté k rejoint l'autre entrée la plus proche (cotes : les côtés qui en ont une), ou la boucle : { s : le sens, B : les tronçons, j : le côté atteint } ; undefined : nulle part. */
const liaison = (T, k, cotes, boucle) => [1, 5].map((s) => { const B = []; for (let j = k; ;) { const a = s === 1 ? j : (j + 5) % 6; if (!T.relie?.[a]) return null; B.push(a); j = (j + s) % 6; if (j === k) return null; if (cotes.has(j) || (boucle && libre(T.fin, j))) return { s, B, j }; } }).filter(Boolean).sort((a, b) => a.B.length - b.B.length)[0];
const RIEN = new Uint8Array(12), PAS = 12, HAUT = 0.0262, PLI = 0.806; // (colonnes d'un côté ; le sol au bord entre deux quartiers ; où commence la pente ;)
// La lisière : où elle commence et où elle couvre tout (apothèmes), selon le quartier ; ses rangs, du dedans au bord de la case
const LISIERE = { champs: [0.64, 0.735], ville: [0.64, 0.752], anneau: [0.744, 0.8], cour: [0.68, 0.775], rues: [0.68, 0.775] }, RANGS = [0.64, 0.68, 0.715, 0.752, 0.78, PLI, COTE], TOURNE = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]);
const doux = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Le sol du terrain, transparent : l'opacité des sommets, déchiquetée par un bruit, dit où l'herbe gagne sur le pavé. */
function matLisiere() {
  const m = surfaceMaterial({ snow: true, roughness: 0.92, soil: true }), f = m.onBeforeCompile, cle = m.customProgramCacheKey; m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetUnits = -1; // (pas de facteur : en gros pixels, l'herbe passait devant les accès)
 
  m.onBeforeCompile = (sh) => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('float upF =', 'diffuseColor.a = smoothstep(-0.13, 0.13, mix(-0.14, 1.14, diffuseColor.a) - vnoise(vWP.xz * 8.0) * 0.5 - vnoise(vWP.xz * 21.0) * 0.3 - vnoise(vWP.xz * 58.0) * 0.2);\nfloat upF ='); };
  m.customProgramCacheKey = () => cle() + '-lisiere'; return m;
}
/** Le sol d'un type : { col, y, haut (le dessus de sa dalle) }, sa couleur dominante et sa hauteur, et bord[k][i] : la colonne i du côté k (repère du modèle) est-elle bordée de terre ferme (ni eau, ni plage, ni vide) ? deborde[k] : le dessin va-t-il plus loin de ce côté ? */
function lireSol(tris, moteur, ville) { // (ville : ses maisons vont jusqu'au bord, seule la dalle compte)
  const parCoul = new Map(), rim = new THREE.Color(BORDURE), haut = Array.from({ length: 6 }, () => new Float32Array(PAS).fill(-9)), ferme = haut.map(() => new Uint8Array(PAS)), R = 0.772;
  const rang = (R) => haut.map((_, k) => Array.from({ length: PAS }, (_, i) => { const a = k * Math.PI / 3, w = ((i + 0.5) / PAS - 0.5) * R / COTE; return [Math.cos(a) * R - Math.sin(a) * w, Math.sin(a) * R + Math.cos(a) * w]; })), pts = rang(R);
  const tapis = [0.65, 0.68].flatMap((r) => rang(r).flat().map((p) => ({ p, y: -9, k: null, n: r > 0.66 ? 3 : 1 }))), rive = rang(0.812), deborde = new Uint8Array(6); // (ce qu'on voit du sol près du bord : une pelouse posée sur la dalle, pas la dalle)
  for (const [P, C] of tris) for (let i = 0; i < P.length; i += 9) {
    const ax = P[i], ay = P[i + 1], az = P[i + 2], bx = P[i + 3], by = P[i + 4], bz = P[i + 5], cx = P[i + 6], cy = P[i + 7], cz = P[i + 8], aire = (bz - az) * (cx - ax) - (bx - ax) * (cz - az); if (aire <= 1e-7) continue; // (tournés vers le haut)
    const y = Math.max(ay, by, cy), r = C[i], g = C[i + 1], b = C[i + 2], borde = Math.abs(r - rim.r) + Math.abs(g - rim.g) + Math.abs(b - rim.b) < 0.02;
    let cle = null; if (y > 0.0195 && y < 0.045 && !borde && b < Math.max(r, g) * 1.15) { const k = `${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)}`, q = parCoul.get(k) || parCoul.set(k, { a: 0, y: 0, c: [r, g, b] }).get(k); if (y < 0.03) { q.a += aire; q.y = Math.max(q.y, y); } cle = k; }
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz); if (x1 * x1 < 0.3 && x0 * x0 < 0.3 && z1 * z1 < 0.3 && z0 * z0 < 0.3) continue;
    const dans = (x, z, min) => { if (x < x0 || x > x1 || z < z0 || z > z1 || y <= min) return -9; const u = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / -aire, v = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / -aire; return u < -1e-4 || v < -1e-4 || u + v > 1.0001 ? -9 : u * ay + v * by + (1 - u - v) * cy; };
    if (y > 0.012 && y < 0.05) for (let k = 0; k < 6; k++) if (!deborde[k] && rive[k].some(([x, z]) => dans(x, z, 0.012) > 0.012)) deborde[k] = 1;
    for (const t of tapis) { const h = dans(t.p[0], t.p[1], t.y); if (h > t.y + 1e-5) { t.y = h; t.k = cle; } }
    for (let k = 0; k < 6; k++) for (let q = 0; q < PAS; q++) {
      const h = dans(...pts[k][q], haut[k][q]); if (h > haut[k][q] + 1e-5) { haut[k][q] = h; ferme[k][q] = h > 0.015 && (borde || (moteur && h < 0.03 && b < Math.max(r, g) * 1.6)) ? 1 : 0; }
    }
  }
  if (!ville) for (const t of tapis) if (t.k) { const q = parCoul.get(t.k); q.n = (q.n || 0) + t.n; } const note = (q) => (q.n || 0) * (q.c[1] > q.c[0] * 1.08 ? 3 : 1), m = [...parCoul.values()].sort((a, b) => note(b) - note(a) || b.a - a.a)[0]; return { col: m?.c || [0.35, 0.34, 0.33], y: Math.max(0.0238, Math.min(HAUT, (m?.y || 0) + 0.0009)), haut: m?.y || 0, bord: ferme, deborde };
}

export function creerRaccords(e, monde) {
  const W = demiLargeurRoute(), K = BORDURE_ROUTE, neuf = (nom, mat) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), mat); o.name = nom; o.receiveShadow = true; o.frustumCulled = false; monde.add(o); return o; };
  const mesh = neuf('raccords', surfaceMaterial({ snow: true, roughness: 0.9 })), sols = neuf('sols', e.buildings.bodyMat), lisiere = neuf('lisiere', matLisiere()), lus = new WeakMap(), places = new Map(), seules = []; // (seules : les rues qui n'aboutissent ni à une autre ni à un parking, pour l'essai)
  const pre = new THREE.Color(0x83b03e), PRE = [pre.r, pre.g, pre.b]; // (autour des champs : de l'herbe, pas la terre des labours)
  const cols = [TROTTOIR, CHAUSSEE, TIRETS, CHEMIN].map(h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }), [, , , TERRE] = cols, teintes = new Map();
  /** Le bord, la chaussée et les tirets des accès d'une époque : ceux des routes au moderne, la rue du quartier avant (sans tirets). */
  const rueDeLEpoque = (ep) => { if (ep === 'moderne') return cols; if (!teintes.has(ep)) { const R = rueDe(ep), c = [R.b ?? R.c, R.c, R.c].map(h => { const k = new THREE.Color(h); return [k.r, k.g, k.b]; }); teintes.set(ep, c); } return teintes.get(ep); };
  mesh.material.polygonOffset = true; mesh.material.polygonOffsetUnits = -4; lisiere.userData.ao = true; lisiere.renderOrder = -3; // (l'ombre de contact la voit : sinon elle dessine la dalle dessous ; sous les berges des rivières)
  e.on('frame', () => { mesh.visible = sols.visible = lisiere.visible = !(e.rig?.dist > 150); });
  /** Le sol d'un quartier posé : lu une fois par type (null : pas encore assemblé). */
  function solDe(it, t) {
    const cle = t || e.buildings.model(it.type, it.variant, it.liens); if (lus.has(cle)) return lus.get(cle); const tris = [];
    if (t) {
      t.src.updateMatrixWorld(true); const inv = t.src.matrixWorld.clone().invert(), m = new THREE.Matrix4();
      t.src.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.color) return; for (let p = o; p; p = p.parent) if (t.garde.has(p)) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)); tris.push([g.attributes.position.array, g.attributes.color.array]); });
    } else { const g = cle._geo?.body; if (g) tris.push([g.attributes.position.array, g.attributes.color.array]); else if (cle.body?.pos.length) tris.push([cle.body.pos, cle.body.col]); else return null; }
    const s = lireSol(tris, !t, t?.src.userData.entree === 'rue'); if (CATALOG[it.type].quartier === 'agricole' && it.variant <= 2) s.col = PRE; lus.set(cle, s); return s;
  }
  /** Un quartier dessiné par le moteur, comme un type posé : obstacle() y cherche où s'arrête la rue. */
  const moteurs = new WeakMap(), moteurDe = (it) => { const m = e.buildings.model(it.type, it.variant, it.liens); if (moteurs.has(m)) return moteurs.get(m); const g = m._geo?.body || new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(m.body.pos, 3)), t = { src: new THREE.Mesh(g), garde: new Set() }; if (PARKINGS.has(CATALOG[it.type].quartier) && CATALOG[it.type].epoque === 'moderne' && it.variant <= 2) { const dessert = DESSERTE.has(CATALOG[it.type].quartier), C = couloirs([{ geo: g.index ? g.toNonIndexed() : g }], false, false, true, false, !dessert), { parcs, relie, fin, ronde, arc } = C; Object.assign(t, { parcs }, dessert && ronde && { fin, ronde, arc, relie }); } moteurs.set(m, t); return t; };
  /** Où finit l'accès du quartier de la case c vers sa voisine v ([la distance au centre où une voiture fait demi-tour, le rayon de son rond]) ; null : on ne roule pas jusque-là, ou on traverse. */
  const place = (c, v) => places.get(c.i + ':' + v.i) ?? null;
  const parcs = []; // (les parkings à poser : { cle, x, y, z, ry, v })
  const plantes = new WeakMap(); // (case → { cle, vide, P } : ses arbres, gardés tant que ni son dessin ni ses rues ne changent)
  const arbres = []; // (les arbres le long des rues et des chemins : { nom, v, x, y, z, ry, s })
  const acces = places, rendu = { mesh, place, parcs, arbres, seules, *refaire(poses) { const places = new Map(), parcs = [], arbres = [], seules = [], ouvertures = []; // (rien n'est montré ni lu avant la fin : le travail s'étale sur plusieurs images, voir index.js)
    const G = () => ({ P: [], N: [], C: [] }), R = G(), S = G(), H = { P: [], K: [], T: [], I: [] }, par = new Map(poses.map((p) => [p.it.cell, p])), bus = new Map(), avant = [...acces].join();
    const quad = (g, a, b, c, d, col) => { for (const q of [a, b, c, a, c, d]) { g.P.push(q[0], q[1], q[2]); g.C.push(col[0], col[1], col[2]); } const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (let i = 0; i < 6; i++) g.N.push(n[0] / l, n[1] / l, n[2] / l); };
    for (const x of e.vehicles?.cars || []) if (x.ligne && !x.urgence) x.ligne.forEach((c, i) => { const a = x.ligne[i - 1], b = x.ligne[i + 1]; if (a && b && a !== b && par.has(c)) (bus.get(c) || bus.set(c, []).get(c)).push([a, b]); });
    const lie = (a, b) => par.has(b) && Math.abs(a.h - b.h) < PLAT, sorte = (c) => { const p = par.get(c); return !p ? null : !p.t ? (p.it.variant <= 2 && CATALOG[p.it.type].traverse ? 'rues' : 'cour') : { anneau: 'anneau', rue: 'ville' }[p.t.src.userData.entree] || 'cour'; };
    // un quartier que ni route ni rue n'atteint : une rue vers un voisin de plain-pied, de préférence déjà desservi
    const ouvertVers = (c, v) => { const { it, t } = par.get(c), k = c.n.indexOf(v), a = k * Math.PI / 3 + it.rot, U = t?.src.userData || {}; return it.variant <= 2 && !!sorte(c) && (!U.acces || U.acces.some(([x, z]) => x * Math.cos(a) + z * Math.sin(a) > 0.95)) && (!t?.fin || t.fin[coteVers(Math.cos(a), Math.sin(a), t.eau)] <= ENTREE); };
    const desservi = (c) => c.n.some((v) => v && v.h >= 0 && Math.abs(v.h - c.h) < PLAT && ouvertVers(c, v) && (v.road || (lie(c, v) ? voie(c, v) && !(sorte(c) === 'cour' && sorte(v) === 'cour') : ruelle(par.get(c).it, v)))), liens = new Set();
    for (const { it: { cell: c } } of poses) if (['cour', 'anneau'].includes(sorte(c)) && !desservi(c)) { const V = c.n.filter((v) => v && lie(c, v) && ouvertVers(c, v) && ouvertVers(v, c)), v = V.find(desservi) || V[0]; if (v) liens.add(c.i + ':' + v.i).add(v.i + ':' + c.i); }
    for (const { it, t, p: pose } of poses) { yield; let rues = 0, gare = false, sentier = false; const voies = [], bouts = new Map(), arretees = new Set(), fermes = new Set(); /* (ce qui sera bordé d'arbres ; où finit la rue de chaque côté du modèle ; celles qui n'aboutissent à rien ; celles dont le parking a pris la place de la liaison) */ // (gare : un parking suffit autour d'une place centrale)
      const c = it.cell, sol = solDe(it, t), [BORDS, ASPH, TIRET] = rueDeLEpoque(CATALOG[it.type].epoque || 'moderne'); if (!sol) continue; const U = t?.src.userData || {}, nature = CATALOG[it.type].quartier === 'reserve' && it.variant <= 2, co = Math.cos(it.rot), si = Math.sin(it.rot), genre = sorte(c), T = t || (genre === 'cour' ? moteurDe(it) : null), Y = genre === 'anneau' ? Math.max(0.0212, sol.y - 0.004) : sol.y, lignes = bus.get(c) || [], anneau = genre === 'anneau' ? 0.706 : 0.765;
      const verdure = c.n.map((v, k) => { if (!v || U.herbe || U.champs || U.entree === null || !lie(c, v) || !sol.bord[coteVers(Math.cos(k * Math.PI / 3 + it.rot), Math.sin(k * Math.PI / 3 + it.rot))].every(Boolean)) return null; const q = par.get(v), K = solDe(q.it, q.t)?.col; return K && vert(K) && (!vert(sol.col) || (c.i < v.i && K.some((x, i) => Math.abs(x - sol.col[i]) > 0.03))) ? K : null; }); // (contre un quartier vert, son herbe mord sur le pavé ou sur une autre herbe)
      const campagne = c.n.map((v, k) => !!verdure[k] || (!!v && v.h >= 0 && !(!U.herbe && !U.champs && Math.abs(v.h - c.h) < PLAT && lie(c, v)))) /* (un village, une ferme : l'herbe jusqu'au bord, même contre un quartier) */, D = e.terrain?.tops && c.h >= 0 && (U.herbe || campagne.includes(true)) ? e.terrain.dessus(c) : null, [l0, l1] = LISIERE[U.champs ? 'champs' : genre] || LISIERE.cour, dessus = Math.max(Y, (U.entree === null && t.fin ? SOL_MER : sol.haut) + (t ? 0.004 : 0)), dalle = dessus + 0.0009; // (un modèle est posé 4 mm au-dessus de sa case)
      const herbe = (px, pz) => { let a = 0; for (let k = 0; k < 6; k++) if (campagne[k]) a = Math.max(a, doux(l0, l1, px * TOURNE[k][0] + pz * TOURNE[k][1])); return a; }; // (elle passe le coin vers un côté pavé)
      /** Un sommet de lisière (w : −0,5 à 0,5 d'un coin à l'autre du côté k ; a : l'opacité), de la couleur qu'y aurait le terrain ; rend son rang. Un quadrilatère : quatre rangs. */
      const sommet = (k, M, [r, w, y, a]) => { const p = M(r, w * r / COTE, y), u = Math.min(1, r / 0.805), A = D.coins[k], B = D.coins[(k + 1) % 6], v = Math.max(0, Math.min(1, w + 0.5)), m = (x) => D.top[x] * (1 - u) + (A[x] * (1 - v) + B[x] * v) * u; H.P.push(p[0], p[1], p[2]); const g = TOURNE.reduce((g, [i, j], q) => { const d = campagne[q] ? (p[0] - c.x) * i + (p[2] - c.z) * j : -9; return d > g[0] ? [d, q] : g; }, [-9, k])[1]; H.K.push(...(verdure[g] || [m('r'), m('g'), m('b')]), a); return H.T.push(D.sol) - 1; };
      const pan = (a, b, c, d) => H.I.push(a, b, c, a, c, d), brin = (k, M, ...q) => pan(...q.map((p) => sommet(k, M, p)));
      if (D && it.variant <= 2) for (const P of U.herbe || []) { // (un bourg entouré de champs : l'herbe du terrain sur la dalle, sous les rues)
        const aire = P.reduce((s, [x, z], i) => { const [u, w] = P[(i + 1) % P.length]; return s + x * w - u * z; }, 0), Q = aire > 0 ? [...P].reverse() : P, m = [0, 1].map((i) => Q.reduce((s, p) => s + p[i], 0) / Q.length);
        const S = [m, ...Q].map(([a, b]) => { const x = a * co + b * si, z = -a * si + b * co, k = ((Math.round(Math.atan2(z, x) / (Math.PI / 3)) % 6) + 6) % 6, [nx, nz] = TOURNE[k], r = Math.max(1e-3, x * nx + z * nz); return sommet(k, (r, s, y) => [c.x + nx * r - nz * s, c.h + y, c.z + nz * r + nx * s], [r, (z * nx - x * nz) * COTE / r, 0.0303, 1]); });
        for (let i = 0; i < Q.length; i++) H.I.push(S[0], S[i + 1], S[(i + 1) % Q.length + 1]);
      }
      /** Une bande le long de pts (repère de la case), de x à y en travers. */
      const ruban = (pts, x, y, dy, col) => {
        if (col === BORDS || col === TERRE) voies.push({ pts, demi: y });
        const n = pts.length, cote = (o) => pts.map((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(n - 1, i + 1)], u = [p[0] - q[0], p[1] - q[1]], w = [r[0] - p[0], r[1] - p[1]], lu = Math.hypot(...u) || 1, lw = Math.hypot(...w) || 1, m = [u[0] / lu + w[0] / lw, u[1] / lu + w[1] / lw], l = Math.hypot(...m), s = o / (i && i < n - 1 ? l / 2 : 1); return [p[0] - m[1] / l * s, p[1] + m[0] / l * s]; });
        const A = cote(x), B = cote(y); for (let i = 1; i < n; i++) quad(R, ...[A[i - 1], A[i], B[i], B[i - 1]].map(p => [c.x + p[0], c.h + dessus + 0.003 + dy, c.z + p[1]]).reverse(), col);
      };
      const auCentre = (v) => { if (!T?.ronde) return false; const k = c.n.indexOf(v), a = k * Math.PI / 3 + it.rot; return libre(T.fin, coteVers(Math.cos(a), Math.sin(a), T.eau)); }, parLeBord = lignes.filter((l) => !l.every(auCentre)), versBus = new Set(parLeBord.flat().filter((v) => !auCentre(v)).map((v) => c.n.indexOf(v))); // (les bus passent par la rue de la place, sinon par le bord)
            const coinH = (k) => { const l = [c, c.n[k], c.n[(k + 5) % 6]].filter(v => v && v.h >= 0 && Math.abs(v.h - c.h) < PLAT); return Math.max(...l.map(v => v.h)) - c.h + (l.filter(v => par.has(v)).length > 1 ? HAUT : 0.0035); }; // (au coin entre les côtés k − 1 et k)
      const cotes = new Set(c.n.flatMap((v, k) => (v?.road ? [coteVers(Math.cos(k * Math.PI / 3 + it.rot), Math.sin(k * Math.PI / 3 + it.rot), T?.eau)] : [])));
      const rondes = T?.arc && it.variant <= 2 ? [...new Set([...cotes].map((k) => (libre(T.fin, k) ? k : liaison(T, k, cotes, T.ronde)?.j)).filter((k) => k !== undefined && libre(T.fin, k)))].sort((a, b) => (a * 4 - T.arc[0] + 24) % 24 - (b * 4 - T.arc[0] + 24) % 24) : [], angles = new Set(rondes.length > 1 ? [rondes[0], rondes.at(-1)] : []); // (aux deux bouts d'une boucle coupée, la rue tourne à angle franc)
      c.n.forEach((v, k) => {
        const nx = Math.cos(k * Math.PI / 3), nz = Math.sin(k * Math.PI / 3), dx = nx * co - nz * si, dz = nx * si + nz * co, km = ((Math.round(Math.atan2(dz, dx) / (Math.PI / 3)) % 6) + 6) % 6; // (la direction, et le côté, dans le repère du modèle)
        const M = (r, w, y) => [c.x + nx * r - nz * w, c.h + y, c.z + nz * r + nx * w], plat = v && v.h >= 0 && Math.abs(v.h - c.h) < PLAT, joint = plat && lie(c, v), voisin = joint ? sorte(v) : null;
        // ── l'accès de ce côté : 'rue', ou rien
        const ouvert = !U.acces || U.acces.some(([a, b]) => a * dx + b * dz > 0.95); let acces = null, y0 = 0;
        if (plat && ouvert && genre) {
          if (v.road) { acces = 'rue'; y0 = Math.max(0, v.h - c.h) + 0.0145; } else if (joint) { acces = voisin && (versBus.has(k) || liens.has(c.i + ':' + v.i) || (voie(c, v) && !(genre === 'cour' && voisin === 'cour'))) ? 'rue' : null; y0 = Math.max(0, v.h - c.h) + HAUT + 0.003; } else if (ruelle(it, v)) { acces = 'rue'; y0 = Math.max(0, v.h - c.h) + 0.0125; }
        }
        // ── le sol, jusqu'au bord
        const passe = U.fleuves?.some((P) => [P[0], P.at(-1)].some(([x, z]) => x * dx + z * dz > 0.85)), plein = sol.deborde[km] ? 0.0278 : c.mer ? 0.0065 : 0.0035, E = joint ? Math.max(0, v.h - c.h) + HAUT : plat ? Math.max(0, v.h - c.h) + plein : v?.h >= 0 ? plein : Math.max(0.022, plein * 0.99), A = Math.max(coinH(k), plat ? 0 : E), B = Math.max(coinH((k + 1) % 6), plat ? 0 : E), r0 = genre === 'anneau' ? 0.757 : 0.706, pli = plat && v.h > c.h + 0.01 ? debutPente(c) : PLI;
        const pre = campagne[k] && D, f = U.entree === null || t?.eau ? RIEN /* (au bord de l'eau, le quai du modèle va déjà jusqu'au bord) */ : sol.bord[km], tous = U.champs || f.every(Boolean), seuil = W + K + 0.006, fleuve = U.fleuves?.length, ferme = (w) => U.entree !== null && (tous || fleuve || f[Math.min(PAS - 1, Math.floor((w + 0.5) * PAS))]), noeuds = tous ? [-0.5, -5 / 12, -0.15, -seuil, seuil, 0.15, 5 / 12, 0.5] : Array.from({ length: PAS + 1 }, (_, i) => i / PAS - 0.5);
        const bordY = (w) => (acces === 'rue' && Math.abs(w) <= seuil + 1e-6 ? y0 - 0.003 : Math.abs(w) > 0.4999 ? (w < 0 ? A : B) : E);
        for (let i = 1; i < noeuds.length; i++) {
          const w0 = noeuds[i - 1], w1 = noeuds[i], mid = (w0 + w1) / 2; if (passe && Math.abs(mid) < 0.13) continue; if (!tous && !f[i - 1] && !(U.entree !== null && acces === 'rue' && Math.abs(mid) < 0.07)) continue;
          const q = (r, w, y) => M(r, w * r / COTE, y), a = bordY(w0), b = bordY(w1);
          quad(S, q(r0, w0, Y), q(r0, w1, Y), q(pli, w1, Y), q(pli, w0, Y), sol.col); if (!pre || !ferme(mid)) quad(S, q(pli, w0, Y), q(pli, w1, Y), q(COTE, w1, b), q(COTE, w0, a), sol.col); // (vers la campagne, la lisière couvre déjà toute la pente)
          if (!joint && v && acces !== 'rue') { const h = v.h >= 0 && v.h - c.h < -PLAT && v.h - c.h > -0.2 ? v.h - c.h + 0.002 : v.h < 0 ? -0.03 : null; if (h !== null && pre) brin(k, M, [COTE, w0, a, 1], [COTE, w1, b, 1], [0.92, w1, h, 1], [0.92, w0, h, 1]); else if (h !== null) quad(S, q(COTE, w0, a), q(COTE, w1, b), q(COTE + 0.001, w1, h), q(COTE + 0.001, w0, h), sol.col); } // (vers une case plus basse : un talus)
        }
        // ── la lisière : elle suit le sol (la dalle, puis la pente jusqu'au bord), au-dessus des rues qui ne mènent nulle part, au-dessous des accès
        if (D && (pre || campagne[(k + 1) % 6] || campagne[(k + 5) % 6])) {
          const sous = seuil - 0.011, W5 = passe ? [-0.5, -5 / 12, -0.25, -0.17, -0.11, 0.11, 0.17, 0.25, 5 / 12, 0.5] : [-0.5, -5 / 12, -0.25, -0.15, -sous, sous, 0.15, 0.25, 5 / 12, 0.5];
          const leve = (r, w) => ((genre === 'ville' && !U.herbe) || U.champs ? 0.011 * doux(l0, 0.68, r) * (passe ? doux(0.11, 0.2, Math.abs(w)) : acces ? doux(seuil, 0.15, Math.abs(w)) : 1) * (1 - doux(0.78, COTE, r)) : 0), rangs = RANGS.filter((r, i) => !(RANGS[i + 1] <= l0)), G = rangs.map((r) => W5.map((w) => { const s = w * r / COTE; const y = acces && Math.abs(w) <= seuil ? Y + 0.0008 : dalle; return [r, w, leve(r, w) + (r <= pli ? y : y + (bordY(w) + 0.0008 - y) * (r - pli) / (COTE - pli)), herbe(nx * r - nz * s, nz * r + nx * s)]; }));
          const rg = (i, j) => (G[i][j][4] ??= sommet(k, M, G[i][j]));
          for (let i = 1; i < rangs.length; i++) for (let j = 1; j < W5.length; j++) { const q = [G[i - 1][j - 1], G[i - 1][j], G[i][j], G[i][j - 1]]; if (!q.some((p) => p[3] > 0) || !ferme((W5[j - 1] + W5[j]) / 2) || (acces === 'rue' && j === 5 && rangs[i - 1] > 0.75)) continue; /* (sous une rue : rien, de loin l'herbe repassait devant) */ if (passe && j === 5) brin(k, M, ...q.map((p) => [...p.slice(0, 3), 0])); else pan(rg(i - 1, j - 1), rg(i - 1, j), rg(i, j), rg(i, j - 1)); } // (sous un fleuve, invisible : elle n'est là que pour cacher les arêtes de la dalle)
          if (pre && plat && !v.building && (plein > 0.005 || e.terrain.texture(v) !== D.sol)) for (let j = 1; j < W5.length; j++) if (!((acces === 'rue' || v.road) && j === 5)) { // (elle déborde un peu chez la voisine : un quartier plus haut que l'herbe d'à côté, ou du sable contre de l'herbe)
            const bas = v.h - c.h + 0.002, L = [[COTE, 0, 1], [0.927, 1, 0.55], [1.03, 1, 0]].map(([r, t, a]) => [W5[j - 1], W5[j]].map((w) => [r, w * COTE / r, t ? bas : bordY(w) + 0.0008, passe && j > 3 && j < 7 ? 0 : a])); for (const q of [1, 2]) brin(k, M, L[q - 1][0], L[q - 1][1], L[q][1], L[q][0]);
          }
        }
        if (!acces) return; if (acces === 'rue' && T?.fin) rues |= 1 << coteVers(dx, dz, T.eau);
        // ── l'accès lui-même
        let biais = 0; if (genre === 'rues' && acces === 'rue') { const P = e.vehicles?.rueVers(c, v)?.slice(-2); if (P?.length === 2) { const [r, w] = [P[0], P[1]].map(([x, z]) => [(x - c.x) * nx + (z - c.z) * nz, (z - c.z) * nx - (x - c.x) * nz]).reduce((a, b) => [b[0] - a[0], b[1] - a[1]]); if (r > 0.05) biais = -w / r; } } // (la rue du moteur arrive parfois en biais)
        const solR = (r) => (r >= pli ? dessus + (y0 - 0.003 - dessus) * (r - pli) / (COTE - pli) : dessus) + 0.003, bande = (r0, r1, a0, a1, b0, b1, dy, col) => quad(R, M(r0, a0 + biais * (COTE - r0), solR(r0) + dy), M(r0, b0 + biais * (COTE - r0), solR(r0) + dy), M(r1, b1 + biais * (COTE - r1), solR(r1) + dy), M(r1, a1 + biais * (COTE - r1), solR(r1) + dy), col);
        const suite = (rs, demi, dy, col) => { for (let i = 1; i < rs.length; i++) bande(rs[i - 1], rs[i], -demi(rs[i - 1]), -demi(rs[i]), demi(rs[i - 1]), demi(rs[i]), dy, col); };
        const bloc = genre === 'anneau' ? 0.3 : genre === 'cour' ? obstacle(T, dx, dz, W + K) : 0;
        const bout = COTE + (v.road ? 0.004 : 0), Tv = v.road && e.roads.traces?.get(v), o = Tv?.tronçons && (Tv.sorties.get((k + 3) % 6) || Tv.main), [Wr, Kr] = o && !o.tram ? [o.demi, o.trot] : [W, K]; let fin, dyR = 0, demi = () => W; // (Wr, Kr : la route qui arrive, un peu plus large qu'une rue)
        if (genre === 'rues' && (v.road || joint)) { fin = 0.735; dyR = 0.0018; } // (la rue tracée par le moteur s'arrête avant le bord)
        else if (U.champs || it.variant > 2) { const s = U.champs && [0, -1, 1, 0, -1, 1][km]; fin = s ? 0.785 : 0.74; if (s) ruban([...ruesTraversee(k, k + s, 0.785).slice(1, -1), TOURNE[(k + s + 6) % 6].map((x) => x * 0.7)], -0.021, 0.021, 0.0105, TERRE); if (U.champs) demi = (r) => 0.021 + (W - 0.021) * doux(0.74, 0.83, r); places.set(c.i + ':' + v.i, [fin - 0.02, 0.0125]); } // (elle se resserre à la largeur du chemin de la ferme)
        else if (genre === 'ville') { // (au village, un chemin continue jusqu'à la rue la plus proche)
          fin = 0.728; const ch = U.chemins?.find(({ cote: [a, b] }) => a * dx + b * dz > 0.95); if (ch) { const pts = [[dx * 0.735, dz * 0.735], ...ch.pts.slice(1)].map(([a, b]) => [a * co + b * si, -a * si + b * co]); ruban(pts, -W - K, W + K, -0.0014, BORDS); ruban(pts, -W, W, 0, ASPH); }
          places.set(c.i + ':' + v.i, [0.7, 0.0125]); }
        else if (genre === 'anneau' || versBus.has(k) || (genre === 'cour' && auCentre(v))) { const boucle = genre === 'cour' && auCentre(v), rayon = boucle ? T.ronde : anneau, bord = rayon + W; if (boucle) rues |= 64; fin = bord - 0.004; demi = (r) => { const u = Math.max(0, 0.035 - (r - bord)); return W + (u > 0 ? 0.035 - Math.sqrt(Math.max(0, 0.035 ** 2 - u ** 2)) : 0); }; if (boucle && angles.has(coteVers(dx, dz, T.eau))) { fin = rayon - W; demi = () => W; suite([fin, fin - K], () => W + K, -0.0014, BORDS); } else if (boucle && T.arc && T.ronde < 0.24 && rondes.length < 2) demi = () => W; if (genre === 'cour') places.set(c.i + ':' + v.i, boucle ? (T.arc ? [rayon, 0.0125] : [0, rayon]) : [anneau, 0.0125]); } // (évasée vers la rue où elle débouche)
        else { const km = coteVers(dx, dz, T?.eau), P = it.variant <= 2 && T?.parcs?.[km]; fin = (T?.fin ? T.fin[km] : t ? Math.max(0.7, bloc) : bloc) + K; if (nature) { sentier = true; fin = 0.72; } const voie = T?.fin && it.variant <= 2 && !libre(T.fin, km) && liaison(T, km, cotes, T.ronde), a = (km + 5) % 6; if (voie) { const L = [km, a].filter((i) => T.relie[i] && (cotes.has(i === a ? a : (km + 1) % 6) || voie.B[0] === i)).map((i) => T.relie[i]); fin = Math.max(fin, Math.min(...L, P && !P[2] ? P[0] - PARC[0] / 2 - 0.01 + W : 9) - W); } /* (elle s'arrête au bord de la rue qu'elle rejoint, pas au-delà ; plus loin s'il y a son parking) */ else if (P && (nature || (T.fin && !libre(T.fin, km)))) fin = P[0] - PARC[0] / 2 - 0.01; /* (elle ne mène pas plus loin : au bout du parking, l'on continue à pied) */ suite([fin, fin - K], () => W + K, -0.0014, BORDS); places.set(c.i + ':' + v.i, [fin + 0.02, 0.0125]); }
        if (genre === 'cour') { const km = coteVers(dx, dz, T?.eau); bouts.set(km, fin); if (it.variant <= 2 && (nature || T?.fin) && !(T.fin && libre(T.fin, km)) && !versBus.has(k)) arretees.add(km); }
        if (genre === 'cour' && it.variant <= 2 && PARKINGS.has(CATALOG[it.type].quartier) && !(gare && auCentre(v))) { // le parking, contre la rue
          const km = coteVers(dx, dz, T.eau), P = T.parcs?.[km]; if (P && P[0] - PARC[0] / 2 > fin && !(P[2] && liaison(T, km, cotes, T.ronde))) { if (P[2]) fermes.add(km); const [x, y, z] = M(P[0], P[1] * (W + PARC[1] / 2), solR(P[0]) - 0.001); gare = true; voies.push({ nu: true, demi: PARC[1] / 2, pts: [-1, 1].map((i) => P[0] + i * PARC[0] / 2).map((r) => [nx * r - nz * P[1] * (W + PARC[1] / 2), nz * r + nx * P[1] * (W + PARC[1] / 2)]) }); rues |= 1 << (7 + km); parcs.push({ cle: [c.i, k, P[0], P[1], y.toFixed(3)].join(), x, y, z, ry: Math.atan2(-nz * P[1], nx * P[1]), v: (c.i + k) % 3 }); }
        }
        const rs = [bout, ...[pli, ...(demi(fin) > W ? [0, 1, 2, 3, 4, 5].map(i => fin + 0.036 * (1 - i / 5)) : [fin])].filter(r => r < bout - 0.004).sort((a, b) => b - a)];
        const vers = (r) => doux(0.745, COTE, r); suite(rs, (r) => demi(r) + (Wr + Kr - W - K) * vers(r) + K * Math.max(0, 1 - (demi(r) - W) / 0.03), dyR - 0.0014, BORDS); suite(rs, (r) => demi(r) + (Wr - W) * vers(r), dyR, ASPH); if (genre !== 'rues') voies.push({ pts: [[nx * fin, nz * fin], [nx * COTE, nz * COTE]], demi: W + K });
        if (!v.road && !joint && v.h < c.h - 0.01) for (const [a, d, col] of [[W + K, -0.0014, BORDS], [W, 0, ASPH]]) quad(R, M(0.94, -a, v.h - c.h + 0.0125 + d), M(0.94, a, v.h - c.h + 0.0125 + d), M(COTE, a, y0 + d), M(COTE, -a, y0 + d), col); // (la ruelle de la case plus basse monte le talus)
        for (let r = COTE - 0.012; r - 0.03 > Math.max(fin + 0.02, 0.745); r -= 0.06) bande(r, r - 0.03, -0.0025, -0.0025, 0.0025, 0.0025, dyR + 0.0012, TIRET);
      });
      if (sentier) ruban(Array.from({ length: 7 }, (_, i) => { const a = (i + 0.5) * Math.PI / 3; return [Math.cos(a) * 0.895, Math.sin(a) * 0.895]; }), -0.017, 0.017, -0.0018, TERRE); // (une réserve : un sentier de l'une à l'autre de ses entrées, sous les arbres du bord)
      const autour = (rayon, d, n) => Array.from({ length: n }, (_, i) => { const u = (d + i) % 24, a = u * Math.PI / 12, r = rayon / Math.cos(a - Math.round(u / 4) * Math.PI / 3), o = (T.eau ? Math.PI / 6 : 0) - it.rot; return [Math.cos(a + o) * r, Math.sin(a + o) * r]; }); // (n points, tous les 15° depuis d)
      const bras = (k, f, g) => { // la rue du côté k au suivant, puis droit jusqu'aux apothèmes f et g de ces côtés (0 : elle s'arrête au coin)
        const r = T.relie[k], P = autour(r, k * 4, 5), pts = [...(f ? [P[0].map((x) => x * f / r)] : []), ...P, ...(g ? [P[4].map((x) => x * g / r)] : [])]; rues |= 1 << (13 + k);
        ruban(pts, -W - K, W + K, -0.0014, BORDS); ruban(pts, -W, W, 0, ASPH);
      }, dela = (k, r) => (bouts.get(k) > r ? bouts.get(k) : 0);
      if (T?.relie && it.variant <= 2) {
        for (const k of bouts.keys()) { const r = T.relie[k], j = (k + 1) % 6; if (r && bouts.has(j) && !fermes.has(k) && !fermes.has(j)) { bras(k, dela(k, r), dela(j, r)); arretees.delete(k); arretees.delete(j); } } // (une rue arrêtée rejoint celle d'à côté)
        for (const k of [...arretees]) { // (sinon la première qu'elle trouve en longeant le bord, ou la boucle)
          const voie = !fermes.has(k) && liaison(T, k, bouts, T.ronde); if (!voie || fermes.has(voie.j)) continue;
          const { s, B, j } = voie, vers = B.map((a, i) => { const r = T.relie[a], n = T.relie[B[i + 1]]; return i < B.length - 1 ? (n > r ? n : 0) : bouts.has(j) ? dela(j, r) : T.ronde; }), de = B.map((a, i) => { const r = T.relie[a], n = T.relie[B[i - 1]]; return i ? (n > r ? n : 0) : dela(k, r); });
          B.forEach((a, i) => (s === 1 ? bras(a, de[i], vers[i]) : bras(a, vers[i], de[i]))); if (!bouts.has(j)) rues |= 64 | 1 << j; arretees.delete(k); arretees.delete(j);
        }
      }
      for (const k of arretees) if (!T.parcs?.[k]) seules.push({ it, k, eau: !!T.eau });
      if (t?.fin) ouvertures.push([pose, t, rues]);
      if (rues & 64) { // (la boucle autour du milieu, ou ce qu'un grand bâtiment en laisse)
        const S = T.arc && [0, 1, 2, 3, 4, 5].filter((k) => rues >> k & 1 && libre(T.fin, k)).map((k) => (k * 4 - T.arc[0] + 24) % 24).sort((a, b) => a - b), [d, n] = !S ? [0, 25] : S.length > 1 || T.ronde < 0.24 ? [T.arc[0] + S[0], S.at(-1) - S[0] + 1] : T.arc, pts = autour(T.ronde, d, n); if (n < 2) pts.push(pts[0].map((x) => x * (1 - (W + K + 0.05) / T.ronde))), pts[0] = pts[0].map((x) => x * (1 + W / T.ronde)); /* (une seule rue : jusque sous le bord de la place) */ ruban(pts, -W - K, W + K, -0.0014, BORDS); ruban(pts, -W, W, 0, ASPH);
      }
      // ── la rue du bus, d'un côté à l'autre d'un quartier sans rue
      if (genre === 'cour' || genre === 'ville') { const faites = new Set(); for (const [a, b] of parLeBord) {
        const ka = c.n.indexOf(a), kb = c.n.indexOf(b), cle = [ka, kb].sort().join(); if (ka < 0 || kb < 0 || faites.has(cle)) continue; faites.add(cle); const pts = ruesTraversee(ka, kb, anneau).slice(1, -1), n = pts.length;
        ruban(pts, -W - K, W + K, -0.0016, BORDS); ruban(pts, -W, W, -0.0002, ASPH);
        for (let i = 1; i < n; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L; for (let d = 0.05; d + 0.03 < L - 0.03; d += 0.06) quad(R, ...[[d, -1], [d + 0.03, -1], [d + 0.03, 1], [d, 1]].map(([s, o]) => [c.x + x0 + ux * s - uz * o * 0.0025, c.h + dessus + 0.0042, c.z + z0 + uz * s + ux * o * 0.0025]).reverse(), TIRET); }
      } }
      // ── les arbres le long de tout cela
      const essence = it.variant <= 2 && essenceDe(CATALOG[it.type].quartier, CATALOG[it.type].epoque, it.type.split('~')[1]); if (!essence) continue;
      const deCase = ([x, z]) => [x * co + z * si, z * co - x * si], dessin = T || t || moteurDe(it), vide = dessin.libre ||= occupation([{ geo: dessin.src.geometry }]);
      if (!t) for (const pts of e.buildings.model(it.type, it.variant, it.liens).rues || []) voies.push({ pts: pts.map(deCase), demi: W + K });
      if (genre === 'anneau') voies.push({ pts: Array.from({ length: 7 }, (_, i) => { const a = (i + 0.5) * Math.PI / 3; return [Math.cos(a) * anneau / COTE, Math.sin(a) * anneau / COTE]; }), demi: W + K });
      if (U.champs) voies.push({ pts: CHEMIN_FERME.map(deCase), demi: 0.021, ecart: 0.018 });
      const cle = [essence, it.type, it.variant, it.rot, rues, ...voies.map(({ pts }) => [pts.length, pts[0], pts.at(-1)])].join(); let q = plantes.get(c); if (q?.cle !== cle || q.vide !== vide) plantes.set(c, q = { cle, vide, P: planter(voies, essence, (x, z) => vide(x * co - z * si, x * si + z * co, rues)) });
      for (const [n, [x, z]] of q.P.entries()) {
        const [r, k] = TOURNE.reduce((m, [a, b], k) => { const d = x * a + z * b; return d > m[0] ? [d, k] : m; }, [-9]), v = c.n[k], h = v && v.h > c.h + 0.01 && v.h - c.h < PLAT && r > debutPente(c) ? (v.h - c.h) * (r - debutPente(c)) / (COTE - debutPente(c)) : 0, u = Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5) % 1;
        arbres.push({ nom: essence, v: Math.floor(u * 3), x: c.x + x, y: c.h + dessus - 0.001 + h, z: c.z + z, ry: u * 6.28, s: 0.92 + (u * 7 % 1) * 0.28, loin: n % 2 });
      }
    }
    acces.clear(); for (const [k, v] of places) acces.set(k, v); for (const [k, v] of Object.entries({ parcs, arbres, seules })) { rendu[k].length = 0; for (const x of v) rendu[k].push(x); }
    for (const [pose, t, rues] of ouvertures) t.ouvrir(pose, t, rues);
    if ([...places].join() !== avant) for (const x of e.vehicles?.cars || []) x.sa = null; // (les accès ont changé : les voitures refont leur chemin)
    for (const [o, g] of [[mesh, R], [sols, S]]) {
      for (let i = 0; i < g.N.length; i += 9) if (g.N[i + 1] < -1e-9) { for (let j = 0; j < 3; j++) { const p = i + 3 + j, q = i + 6 + j, x = g.P[p]; g.P[p] = g.P[q]; g.P[q] = x; } for (let j = 0; j < 9; j++) g.N[i + j] = -g.N[i + j]; } // (tout regarde vers le haut)
      for (let i = 0; i < g.N.length; i += 3) { g.N[i] = g.N[i + 2] = 0; g.N[i + 1] = 1; } // (une pente douce garde la lumière et les dalles du sol à plat)
      o.geometry.dispose(); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.N, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(g.C, 3)); o.geometry = compacter(b); parSecteurs(o);
    }
    lisiere.geometry.dispose(); const l = lisiere.geometry = new THREE.BufferGeometry(), haut = new Float32Array(H.P.length); for (let i = 1; i < haut.length; i += 3) haut[i] = 1;
    for (const [nom, a, n] of [['position', H.P, 3], ['normal', haut, 3], ['color', H.K, 4], ['aSoil', H.T, 1]]) l.setAttribute(nom, new THREE.Float32BufferAttribute(a, n)); l.setIndex(H.I); parSecteurs(lisiere);
  } };
  return rendu;
}

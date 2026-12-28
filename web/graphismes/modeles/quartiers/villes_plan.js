// ─────────────────────────────────────────────────────────────────────────────
//  villes_plan.js — Le plan d'un centre-ville : eau, rues, ponts, monuments, puis les îlots de
//  bâtiments qui remplissent ce qui reste, chacun dans le style de sa zone.
//  Rien ne se chevauche : chaque chose réserve son emprise (un polygone convexe) et un îlot ne se
//  pose que sur une place libre, à l'intérieur de la bordure de l'hexagone.
//  Les conflits entre monuments sont rendus dans group.userData.conflits (vide : tout tient).
// ─────────────────────────────────────────────────────────────────────────────

import { TROTTOIR } from './commun.js';

export const Y = 0.026; // le sol de la ville (dessus de la dalle)
const EAU = Y + 0.019, QUAI = 0.0055; // l'eau passe au-dessus du halo de lumière du moteur (0,042 au-dessus de la case), sinon elle disparaît la nuit ; le dessus d'un quai, au-dessus de l'eau
const AP = 0.722, BORD = 0.741, COTE = 0.866; // l'apothème des bâtiments ; celui du sol (l'intérieur de la bordure) ; celui de la case
const MER = -0.054, FOND = -0.11; // la mer devant une ville côtière, au niveau de celle du jeu (la case est à 0,05) ; le pied de ses quais
const normales = (d) => [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(((k + d) * Math.PI) / 3), Math.sin(((k + d) * Math.PI) / 3)]);
const N6 = normales(0); // (pointes en ±z)
const N6C = normales(0.5); // un quartier de la côte : un côté plat vers la mer, en +z
const RUE = 0.672; // l'apothème de l'îlot d'un quartier entouré de sa rue (jusqu'à BORD)

/** L'eau descend doucement jusqu'à celle de la case voisine (Rivers : LEVEE) : sa hauteur en (x, z), de y à bas au bord de la case. */
const rayon = (x, z) => Math.max(...N6.map(([a, c]) => x * a + z * c));
const pente = (y, bas) => (x, z) => y - (y - bas) * Math.max(0, Math.min(1, (rayon(x, z) - 0.6) / (COTE - 0.6)));
/** Les points d'une rivière ; un nombre à un bout : le côté de la case (k·60°, 0 à l'est) par le milieu duquel elle passe, large de PORTE. */
const PORTE = 0.16;
const cours = (pts, w) => {
  const P = [], W = [], l = (i) => w[i] ?? w;
  pts.forEach((p, i) => {
    if (typeof p !== 'number') { P.push(p); W.push(l(i)); return; }
    const [a, c] = N6[p], bouts = [[COTE, PORTE], [0.765, (PORTE + l(i)) / 2], [0.68, l(i)]]; for (const [d, e] of i ? bouts.reverse() : bouts) { P.push([a * d, c * d]); W.push(e); }
  });
  return lisser(P, W);
};
/** Une courbe lisse par les points P, un tous les PAS (W : la largeur à chacun ; sans angle, comme le cours d'une rivière). */
const PAS = 0.035;
const lisser = (P, W) => {
  const Q = [], L = [], n = P.length, d = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
  const loin = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]], p = [loin(P[0], P[1]), ...P, loin(P[n - 1], P[n - 2])]; // (Catmull-Rom centripète : ni boucle ni dépassement)
  for (let i = 1; i < n; i++) {
    const [A, B, C, D] = p.slice(i - 1, i + 3), t1 = d(A, B), t2 = t1 + d(B, C), t3 = t2 + d(C, D), m = Math.max(1, Math.round((t2 - t1) ** 2 / PAS)), l = (a, b, s, e, t) => [0, 1].map((k) => (a[k] * (e - t) + b[k] * (t - s)) / (e - s));
    for (let q = i > 1 ? 1 : 0; q <= m; q++) { const u = q / m, t = t1 + (t2 - t1) * u, x = l(A, B, 0, t1, t), y = l(B, C, t1, t2, t), z = l(C, D, t2, t3, t); Q.push(l(l(x, y, 0, t2, t), l(y, z, t1, t3, t), t1, t2, t)); L.push(W[i - 1] + (W[i] - W[i - 1]) * u * u * (3 - 2 * u)); }
  }
  return [Q, L];
};

/** La part d'un polygone convexe où x·a + z·c ≤ lim. */
export const demi = (P, a, c, lim) => {
  const q = [];
  for (let i = 0; i < P.length; i++) {
    const A = P[i], B = P[(i + 1) % P.length], u = A[0] * a + A[1] * c - lim, v = B[0] * a + B[1] * c - lim;
    if (u <= 0) q.push(A);
    if (u * v < 0) { const t = u / (u - v); q.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
  }
  return q.length < 3 ? [] : q;
};
const couper = (P, lim, N = N6) => N.reduce((p, [a, c]) => demi(p, a, c, lim), P);
/** Ce que deux polygones convexes ont en commun. */
const commun = (P, Q) => { const s = Math.sign(Q.reduce((t, [x, z], i) => { const [u, v] = Q[(i + 1) % Q.length]; return t + x * v - u * z; }, 0)); return Q.reduce((p, [x, z], i) => { const [u, v] = Q[(i + 1) % Q.length], a = (v - z) * s, c = (x - u) * s; return demi(p, a, c, x * a + z * c); }, P); };
/** L'anneau de la case entre deux apothèmes : un trapèze par côté. */
const dansPoly = (x, z, P) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
const coin = (d, i, tourne = 0) => [Math.cos((i - 0.5 + tourne) * Math.PI / 3) * d * 1.1547, Math.sin((i - 0.5 + tourne) * Math.PI / 3) * d * 1.1547];
const anneau = (r, R, tourne = 0) => [0, 1, 2, 3, 4, 5].map((k) => [coin(r, k, tourne), coin(R, k, tourne), coin(R, k + 1, tourne), coin(r, k + 1, tourne)]);
/** Les rues d'un quartier entouré de sa rue, pour les voitures et les trams (Vehicles.rueVers, Rails.parRue) : du carrefour (le milieu
 *  du côté est de l'anneau) au milieu de chaque côté, par le plus court. */
export const ruesAnneau = (r = 0.706) => [0, 1, 2, 3, 4, 5].map((k) => { const pas = k <= 2 ? [0, 1, 2].slice(0, k).map((i) => coin(r, i + 1)) : [5, 4, 3].slice(0, 6 - k).map((i) => coin(r, i + 1)), [a, c] = N6[k]; return [[r, 0], ...pas, ...(k ? [[a * r, c * r]] : []), [a * 0.88, c * 0.88]]; });
/** D'un côté à l'autre par l'anneau, au plus court, d'un bord de la case à l'autre. */
export const ruesTraversee = (a, b, r = 0.706) => { const d = (((b - a) % 6) + 6) % 6, s = d <= 3 ? 1 : -1, bout = (k, d) => N6[((k % 6) + 6) % 6].map((x) => x * d); return [bout(a, 0.88), bout(a, r), ...Array.from({ length: s > 0 ? d : 6 - d }, (_, i) => coin(r, s > 0 ? a + 1 + i : a - i)), ...(d ? [bout(b, r)] : []), bout(b, 0.88)]; };
/** Le tour de la rue en anneau, pour un véhicule qui patrouille (sens : 1 ou −1). */
export const tourAnneau = (r = 0.706, sens = 1) => [0, 1, 2, 3, 4, 5].map((i) => coin(r, i * sens));
/** Deux polygones convexes se recouvrent-ils ? (se toucher n'est pas se recouvrir) */
const touche = (A, B) => ![A, B].some((P) => P.some(([px, pz], i) => {
  const [qx, qz] = P[(i + 1) % P.length], ax = qz - pz, az = px - qx, l = Math.hypot(ax, az) * 0.002;
  const a = A.map(([x, z]) => x * ax + z * az), c = B.map(([x, z]) => x * ax + z * az);
  return Math.max(...a) <= Math.min(...c) + l || Math.max(...c) <= Math.min(...a) + l;
}));
export const rect = (x, z, w, d, ry = 0) => {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => [x + (a * w * c + e * d * s) / 2, z + (-a * w * s + e * d * c) / 2]);
};
export const disque = (x, z, r, n = 12) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * 6.2832) * r, z + Math.sin((k / n) * 6.2832) * r]);

/** Place un objet mobile (userData.trajet) sur son trajet à l'instant t, dans le repère du quartier. */
export function suivreTrajet(o, t) {
  const T = o.userData.trajet, P = T.pts;
  if (!T.cumul) { T.cumul = [0]; const n = P.length - (T.retour ? 1 : 0); for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % P.length]; T.cumul.push(T.cumul[i] + Math.hypot(B[0] - A[0], B[2] - A[2])); } }
  const L = T.cumul[T.cumul.length - 1], tours = T.retour ? 2 : 1, attente = T.pauses.reduce((s, p) => s + p[1], 0) * tours, duree = (L * tours) / T.v + attente;
  let r = t % duree, s = 0; const arrets = [...T.pauses.map((p) => [p[0], p[1]]), ...(T.retour ? T.pauses.map((p) => [2 * L - p[0], p[1]]) : [])].sort((a, b) => a[0] - b[0]);
  for (const [d, x] of arrets) { const j = (d - s) / T.v; if (r < j) break; r -= j; s = d; r = Math.max(0, r - x); if (!r) break; }
  s += r * T.v; if (T.retour) { if (s > L) s = 2 * L - s; s = Math.max(0, s - T.retard); } else s = (((s - T.retard) % L) + L) % L;
  let i = 0; while (i < T.cumul.length - 2 && T.cumul[i + 1] < s) i++;
  const A = P[i], B = P[(i + 1) % P.length], k = (s - T.cumul[i]) / (T.cumul[i + 1] - T.cumul[i] || 1);
  o.position.set(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); o.rotation.set(0, Math.atan2(B[0] - A[0], B[2] - A[2]), 0);
}

export function createPlan(kit, makeLocal) {
  const { THREE, PAL, makeBuilder, hexBase, makeRng, colorize } = kit;

  /** Un polygone convexe épais, de y0 à y1. */
  function prisme(b, P, y0, haut, col, mat = 'solid') { // (haut : un nombre, ou (x, z) → y ; y0 null : le dessus seul)
    if (P.length < 3) return; const h = typeof haut === 'function' ? haut : () => haut;
    let aire = 0; P.forEach(([x, z], i) => { const [u, v] = P[(i + 1) % P.length]; aire += x * v - u * z; });
    const p = aire > 0 ? [...P].reverse() : P, v = [];
    for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) v.push(q[0], h(q[0], q[1]), q[1]);
    if (y0 !== null) p.forEach((A, i) => { const B = p[(i + 1) % p.length]; const a = h(...A), c = h(...B); v.push(A[0], a, A[1], A[0], y0, A[1], B[0], y0, B[1], A[0], a, A[1], B[0], y0, B[1], B[0], c, B[1]); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    b.add(mat, colorize(g, col));
  }
  /** Les morceaux (quadrilatères jointifs) d'une bande de largeur w le long de pts, décalée de dec (w, dec : un nombre, ou un par point). */
  function bande(pts, w, dec = 0) {
    const n = pts.length, dir = pts.slice(1).map((q, i) => { const l = Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]); return [(q[0] - pts[i][0]) / l, (q[1] - pts[i][1]) / l]; });
    const bords = pts.map((p, i) => {
      const a = dir[Math.max(0, i - 1)], c = dir[Math.min(n - 2, i)], nx = -(a[1] + c[1]), nz = a[0] + c[0], l = Math.hypot(nx, nz), k = 1 / Math.max(0.5, (l / 2));
      const f = (o) => [p[0] + (nx / l) * o * k, p[1] + (nz / l) * o * k];
      const o = dec[i] ?? dec, e = (w[i] ?? w) / 2; return [f(o - e), f(o + e)];
    });
    return bords.slice(1).map((q, i) => [bords[i][0], bords[i][1], q[1], q[0]]);
  }

  /**
   * Un centre-ville. dessin(v) reçoit le plan v et y pose, dans l'ordre : eau, rues, ponts, lieux, puis v.remplir.
   * sol : la teinte du pavé. terre : pour une ville côtière, les polygones convexes de son sol (le reste est la mer ; opts.mer false : celle du jeu).
   * champs : une ferme : de l'herbe jusqu'au bord, ni rue ni place des fêtes.
   * stades : { coeur: [x, z], lieux: [noms de l'étape 1, …, de l'étape 7] } ; opts.etape (1 à 7 ; 7 : la ville entière) : le bourg grandit autour de son cœur, l'herbe recule.
   * nu : ni dalle ni rue, le sol du jeu (une merveille sur sa rivière).
   * rue : une rue en anneau autour de l'îlot, ouverte sur les six côtés ; cote : la case tournée, un côté plat vers la mer (+z).
   */
  function centre(id, dessin, seed, opts, { sol = 0xd6d2c8, terre = null, rue = false, cote = false, nu = false, champs = false, stades = null } = {}) {
    const et = stades ? opts.etape || 7 : 7, petit = et < 7, [cx, cz] = stades?.coeur || [0, 0], RAYON = [0.31, 0.38, 0.47, 0.56, 0.68, 0.82, 9][et - 1], BATI = [0.75, 0.8, 0.85, 0.88, 0.93, 1, 1][et - 1], HAUT = [0.5, 0.58, 0.68, 0.78, 0.88, 0.95, 1][et - 1];
    const absents = new Set(petit ? stades.lieux.slice(et).flat() : []), HERBE = 0x86b058, sable = sol; if (petit) sol = HERBE;
    const N = cote ? N6C : N6, tourne = cote ? 0.5 : 0, ap = rue ? RUE - 0.007 : AP, bordSol = rue ? RUE : BORD;
    const group = new THREE.Group(); group.name = id;
    if (opts.includeBase !== false) { const s = hexBase(terre ? 0xd8c79a : PAL.concrete, opts.cliffHeight ?? 0.22, opts.baseOpts); if (terre) s.position.y = FOND; if (cote) s.rotation.y = Math.PI / 6; group.add(s); }
    const b = makeBuilder(), rng = makeRng(seed), pris = [], lieux = [], voies = [], conflits = [], eaux = [], fleuves = [], quais = [], chaussees = [], chemins = [];
    if (rue) { // (les entrées, là où il y a une route : raccords.js)
      for (const q of anneau(BORD, 0.798)) prisme(b, q, 0, 0.02, TROTTOIR);
      b.cyl(BORD * 1.1547, BORD * 1.1547, 0.016, 6, 0x807b76); b.cyl(RUE * 1.1547, RUE * 1.1547, 0.0255, 6, sol);
      for (let k = 0; k < 6; k++) { const A = coin(0.706, k), B = coin(0.706, k + 1); for (let i = 1; i < 14; i++) { if (i === 7) continue; const t = i / 14; b.box(0.026, 0.0168, 0.004, 0xf2c84a, { x: A[0] + (B[0] - A[0]) * t, z: A[1] + (B[1] - A[1]) * t, ry: Math.atan2(-(B[1] - A[1]), B[0] - A[0]) }); } }
    } else if (!terre && !nu) { b.hexRim(0, petit ? HERBE : PAL.concrete); b.cyl(0.85, 0.85, 0.003, 6, sol, { y: 0.0225 }); }
    for (const t of terre || []) { prisme(b, couper(t, BORD, N), FOND, 0.0255, sol); for (const [r, R, y, col] of [[BORD, 0.798, 0.02, TROTTOIR], [0.798, COTE + 0.004, 0.001, 0xe6c79c]]) for (const q of anneau(r, R, tourne)) prisme(b, commun(q, t), FOND, y, col); }
    if (petit) { const P = disque(cx, cz, RAYON + 0.03, 28); for (const t of terre || [null]) prisme(b, t ? commun(P, couper(t, 0.75, N)) : couper(P, 0.75, N), 0.02, Y + 0.0012, sable); } // (le bourg pavé)
    const PIED = terre ? FOND : 0;
    const T = (x, z, ry = 0, s = 1, y = Y) => makeLocal(b, x, y, z, ry, s);
    const dedans = (P, lim = ap) => P.every(([x, z]) => N.every(([a, c]) => x * a + z * c <= lim));
    const libre = (P) => dedans(P) && !pris.some((q) => touche(P, q));

    const v = {
      b, rng, T, pris, libre,
      reserver(P) { pris.push(P); },
      /** Le repère d'une chose qui flotte. */
      flot: (x, z, ry = 0, s = 1) => T(x, z, ry, s, (terre ? MER : EAU) - 0.004),
      /** Un sol particulier (parvis, pelouse, plage) : polygone convexe ; h : sa hauteur au-dessus de la ville, ou (x, z) → y. */
      sol(P, col, { h = 0.004, mat = 'solid', garde = true } = {}) { if (petit && col === HERBE) return; const q = couper(P, bordSol, N); prisme(b, q, terre ? FOND : 0.02, typeof h === 'function' ? h : Y + h, col, mat); if (garde && q.length) pris.push(q); },
      /** Une rivière entre deux quais, d'amont en aval (pts, w : voir cours). */
      eau(ligne, larg, { col = 0x3f93b8, quai = 0xcfc6b2, estuaire = null } = {}) { // (estuaire : [z0, z1], où elle descend jusqu'à la mer)
        const [pts, w] = cours(ligne, larg), Q = bande(pts, w), rang = fleuves.length, bord = pente(EAU, 0.02), nue = estuaire ? (x, z) => bord(x, z) - (EAU - MER) * Math.max(0, Math.min(1, (z - estuaire[0]) / (estuaire[1] - estuaire[0]))) : bord, rive = (s, d) => w.map((x) => s * (x / 2 + d));
        for (const q of Q) { if (opts.mer !== false) { prisme(b, q, null, (x, z) => nue(x, z) - rang * 0.0004, col, 'water'); prisme(b, q, 0, (x, z) => nue(x, z) - 0.0045, 0x2c6f8f); } pris.push(q); eaux.push({ q, rang }); } // (dans le jeu, l'eau et le lit sont ceux des rivières : Rivers.traverser)
        fleuves.push(pts.map(([x, z], i) => [x, z, nue(x, z), w[i] / 2]));
        for (const s of [-1, 1]) for (const q of bande(pts, 0.012, rive(s, 0.006))) { quais.push({ q, rang, quai, haut: (x, z) => bord(x, z) + QUAI }); pris.push(q); }
        for (const s of [-1, 1]) voies.push({ pts: bande(pts, 0.001, rive(s, 0.034)).flatMap((q, i, t) => (i === t.length - 1 ? [q[0], q[3]] : i % 5 ? [] : [q[0]])), w: 0.036, cotes: [s] }); // (des façades sur les quais)
      },
      /** La mer d'une ville côtière : un polygone convexe ; rives : les lignes de quai ; facades : des immeubles sur ces quais. */
      mer(P, col = 0x2f8fbf, rives = [], { facades = false } = {}) {
        for (const l of rives) { for (const q of bande(l, 0.012)) prisme(b, couper(q, 0.798, N), FOND, EAU + QUAI, 0xcfc6b2); if (facades) voies.push({ pts: l, w: 0.07, cotes: [-1, 1] }); }
        const c = couper(P, 0.8, N); if (opts.mer !== false) { prisme(b, c, null, MER, col, 'water'); prisme(b, c, null, MER - 0.0045, 0x2a7da6); } pris.push(c);
      },
      /** Une rue ; arbres : un alignement de chaque côté. */
      rue(pts, w = 0.044, { col = 0x7c7873, arbres = false, axe = true, facades = true } = {}) {
        if (petit) pts = pts.map((p, i) => { // (au village, une rue s'arrête avant les champs du bord : un chemin la prolonge là où arrive une route)
          const r = (q) => Math.max(...N.map(([a, c]) => q[0] * a + q[1] * c)), q = pts[i ? i - 1 : 1]; if ((i && i < pts.length - 1) || r(p) <= 0.54 || r(q) >= 0.54) return p;
          let k = 1; while (k > 0 && r([q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k]) > 0.54) k -= 0.02; return [q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k];
        });
        for (const q of bande(pts, w + 0.014)) { const c = couper(q, bordSol, N); prisme(b, c, 0.02, Y + 0.002, 0xe2ddd0); if (c.length) pris.push(c); }
        for (const q of bande(pts, w)) prisme(b, couper(q, bordSol, N), 0.02, Y + 0.0055, col);
        if (axe) for (const q of bande(pts, 0.003)) prisme(b, couper(q, Math.min(bordSol, 0.7), N), 0.02, Y + 0.008, 0xf0e9d8);
        chaussees.push(...pts); if (facades) voies.push({ pts, w: w + 0.014, cotes: [-1, 1] });
        if (arbres) pts.slice(1).forEach((q, i) => {
          const p = pts[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L;
          for (let t = 0.03; t < L; t += 0.06) for (const s of [-1, 1]) { const x = p[0] + dx * t - dz * s * (w / 2 + 0.012), z = p[1] + dz * t + dx * s * (w / 2 + 0.012); if (dedans([[x, z]]) && !eaux.some((o) => touche(disque(x, z, 0.012, 5), o.q))) T(x, z).miniTree(0, 0, 0.55, 0x6f9c3c); }
        });
      },
      /** Un lieu : fn(T local) dessinée en (x, z), tournée de ry, à l'échelle s ; w × d : son emprise à l'échelle 1 (d absent : un disque de rayon w). */
      lieu(nom, fn, x, z, ry, s, w, d) {
        if (absents.has(nom)) return; // (il viendra à une autre étape)
        const P = d === undefined ? disque(x, z, w * s) : rect(x, z, w * s, d * s, ry);
        for (const l of lieux) if (touche(P, l.P)) conflits.push(`${nom} × ${l.nom}`);
        if (!/^(Notre-Dame$|Pont )/.test(nom) && eaux.some((e) => touche(P, e.q))) conflits.push(`${nom} dans l'eau`); // (Notre-Dame est sur son île)
        if (!dedans(P, bordSol + 0.004)) conflits.push(`${nom} hors de l'hexagone`);
        lieux.push({ nom, P }); pris.push(d === undefined ? disque(x, z, w * s + 0.014) : rect(x, z, w * s + 0.026, d * s + 0.026, ry)); // (un peu d'air autour : on voit le monument)
        fn(T(x, z, ry, s));
      },
      /** Un objet qui suit un trajet (bus, tram, train) : fn(T local, avant vers +z) ; pts : [x, z] ou [x, z, y] ; v : sa vitesse ; pauses : [[distance, secondes]] ;
       *  retour : il revient sur ses pas, sinon il tourne en boucle ; retard : une voiture derrière la tête. */
      mobile(fn, pts, { v: vitesse = 0.12, pauses = [], retour = false, retard = 0, y = Y } = {}) {
        const m = makeBuilder(); fn(makeLocal(m, 0, 0, 0)); const g = new THREE.Group(), geos = []; m.build('mobile').traverse((o) => { if (o.isMesh) geos.push(o.geometry); }); const o = new THREE.Mesh(kit.merge(geos), kit.MAT.solid); o.castShadow = o.receiveShadow = true; g.add(o); g.name = 'mobile'; // (un seul maillage)
       
        g.userData.trajet = { pts: pts.map((p) => [p[0], p[2] ?? y, p[1]]), v: vitesse, pauses, retour, retard }; suivreTrajet(g, 0); group.add(g);
      },
      /** Une pièce qui tourne : nom 'helice' (à plat, vite), 'radar' (à plat, lentement), 'roue' ou 'rotor' (debout, axe z). */
      tournant(nom, fn, x, y, z, ry = 0) { const m = makeBuilder(); fn(makeLocal(m, 0, 0, 0)); const g = new THREE.Group(), h = m.build(nom); h.name = nom; g.add(h); g.position.set(x, y, z); g.rotation.y = ry; group.add(g); },
      /** Un pont droit de longueur l, large de w, au milieu (x, z) ; arches de pierre, ou tablier fin. */
      pont(x, z, ry, l, w = 0.05, { col = 0xd9cdb4, arches = 3, h = 0.034 } = {}) {
        const t = T(x, z, ry); t.box(w, 0.012, l, col, { y: h - 0.012 }); t.box(w * 0.72, 0.003, l, 0x6a6c74, { y: h });
        for (const s of [-1, 1]) t.box(0.005, 0.009, l, col, { x: s * w * 0.47, y: h });
        for (let i = 1; i < arches; i++) t.box(w * 0.94, h - 0.01, 0.014, col, { z: -l / 2 + (i * l) / arches });
        for (const s of [-1, 1]) t.box(w, h - 0.004, 0.02, col, { z: s * (l / 2 - 0.004) }); // (les culées, jusqu'à la chaussée)
        pris.push(rect(x, z, w + 0.01, l + 0.03, ry));
      },
      /**
       * Remplit la ville : zone(x, z) → le nom d'un style (ou null : rien), styles : { nom: { w: [min, max], d, h: [min, max], f(T, w, d, h, rng) } }.
       * D'abord les façades le long des rues et des quais, puis des rangs parallèles aux côtés, puis les trous ; enfin des arbres.
       */
      remplir(zone, styles, { arbres = 40, plante = 'arbre' } = {}) {
        if (!rue && !cote && !champs) { entrees(); placeDesFetes(); }
        const ancien = Object.keys(styles).find(k => k !== 'moderne'), pleine = zone; let n = 0;
        if (petit) { arbres = 26 + et * 5; zone = (x, z) => { if (Math.hypot(x - cx, z - cz) > RAYON) return null; const s = pleine(x, z); return s === 'moderne' && et < 5 ? ancien : s; }; }
        const lot = (x, z, ry, st, w) => {
          if (zone(x, z) !== st.nom) return false;
          const P = rect(x, z, w + 0.004, st.d + 0.004, ry); if (!libre(P)) return false;
          pris.push(P); if (petit && rng() > BATI) return true; // (un jardin)
          st.f(T(x, z, ry), w, st.d, rng.range(...st.h) * HAUT, rng); n++; return true;
        };
        const L = Object.entries(styles).map(([nom, s]) => ({ ...s, nom }));
        for (const st of L) {
          for (const { pts, w: lw, cotes } of voies) for (const s of cotes) pts.slice(1).forEach((q, i) => {
            const p = pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, off = s * (lw / 2 + 0.005 + st.d / 2);
            for (let t = 0.01; t < l;) { const w = rng.range(...st.w), m = t + w / 2; if (lot(p[0] + dx * m - dz * off, p[1] + dz * m + dx * off, Math.atan2(dz * s, -dx * s), st, w)) t += w + 0.005; else t += 0.012; }
          });
          for (let e = 0; e < 6; e++) { const [nx, nz] = N[e];
            for (let r = 0, d = ap - st.d / 2 - 0.002; d > 0.08; r++) {
              const U = (d + st.d / 2) * 0.577;
              for (let t = -U; t < U;) { const w = rng.range(...st.w), m = t + w / 2; if (lot(nx * d - nz * m, nz * d + nx * m, Math.atan2(nx, nz) + (r % 2 ? Math.PI : 0), st, w)) t += w + 0.005; else t += 0.014; }
              d -= st.d + (r % 2 ? 0.034 : 0.006);
            }
          }
        }
        for (const st of L) for (let x = -0.72; x < 0.72; x += 0.032) for (let z = -0.82; z < 0.82; z += 0.032) { // (les trous)
          const a = Math.round(Math.atan2(x, z) / (Math.PI / 3)) * (Math.PI / 3); for (const ry of [a, a + Math.PI / 6]) if (lot(x, z, ry, st, st.w[0])) break;
        }
        for (let k = 0, m = 0; petit && k < 400 && m < 12 - et * 2; k++) { // (les champs autour du bourg, que la ville mangera)
          const x = rng.range(-0.66, 0.66), z = rng.range(-0.72, 0.72), w = rng.range(0.13, 0.22), d = rng.range(0.1, 0.16), ry = Math.round(rng() * 6) * (Math.PI / 6), P = rect(x, z, w + 0.02, d + 0.02, ry); if (!libre(P)) continue;
          pris.push(P); m++; const t = T(x, z, ry, 1, 0.02), col = rng.pick([0xd9b84e, 0xa8bf4a, 0x9a7a4c, 0x7fae46]); t.box(w, 0.0085, d, col); for (let i = 1; i < d / 0.018; i++) t.box(w - 0.012, 0.003, 0.007, col === 0x9a7a4c ? 0x7d613b : 0x93a640, { y: 0.0085, z: -d / 2 + i * 0.018 });
        }
        for (let k = 0, m = 0; k < 900 && m < arbres; k++) {
          const x = rng.range(-0.72, 0.72), z = rng.range(-0.82, 0.82), palme = plante === 'palmier' && rng() < 0.5, P = disque(x, z, palme ? 0.045 : 0.02, 6); if (!libre(P)) continue;
          pris.push(P); m++; const t = T(x, z); if (palme) T(x, z, rng() * 6, 0.62).miniPalm(0, 0, 0.16); else t.miniTree(0, 0, rng.range(0.5, 0.75), rng.pick([0x6f9c3c, 0x86b04a, 0x5f8c36]));
        }
        group.userData.batiments = n;
      },
    };
    /** Un côté est-il accessible par la terre ? (ni fleuve ni mer à son milieu) */
    const ouvert = ([a, c]) => { const P = rect(a * 0.77, c * 0.77, 0.07, 0.1, Math.atan2(a, c)); return !eaux.some((e) => touche(P, e.q)) && (!terre || terre.some((t) => dansPoly(a * 0.79, c * 0.79, t))); };
    /** Un centre-ville : du milieu de chaque côté accessible, une rue entre tout droit puis rejoint la rue la plus proche sans rien traverser (sinon une impasse) ; au village, raccords.js ne la trace que s'il y a une route. */
    function entrees() {
      for (const [a, c] of N) {
        if (!ouvert([a, c])) continue; const D = [a * 0.8, c * 0.8], E = [a * 0.66, c * 0.66]; if (chaussees.some(([x, z]) => Math.hypot(x - a * 0.741, z - c * 0.741) < 0.07)) continue;
        const passe = ([x, z]) => { const l = Math.hypot(x - E[0], z - E[1]), P = rect((x + E[0]) / 2, (z + E[1]) / 2, 0.056, l, Math.atan2(x - E[0], z - E[1])); return !lieux.some((o) => touche(P, o.P)) && !eaux.some((o) => touche(P, o.q)); };
        const buts = [...chaussees.slice(1).flatMap((p, i) => { const q = chaussees[i], l = Math.hypot(p[0] - q[0], p[1] - q[1]); return l > 1.2 ? [] : [0.25, 0.5, 0.75, 1].map((k) => [q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k]); })].filter(([x, z]) => N.every(([n, m]) => x * n + z * m < 0.7) && (E[0] - x) * a + (E[1] - z) * c > 0.6 * Math.hypot(x - E[0], z - E[1])).sort((p, q) => Math.hypot(p[0] - D[0], p[1] - D[1]) - Math.hypot(q[0] - D[0], q[1] - D[1]));
        const but = buts.find((p) => Math.hypot(p[0] - D[0], p[1] - D[1]) < 0.75 && passe(p)) || [0.42, 0.52, 0.6].map((r) => [a * r, c * r]).find(passe) || [a * 0.6, c * 0.6], u = 0.55 * ((E[0] - but[0]) * a + (E[1] - but[1]) * c), C = [E[0] - a * u, E[1] - c * u], pts = [D, ...[0, 1, 2, 3, 4, 5, 6].map((k) => { const t = k / 6, q = 1 - t; return [0, 1].map((i) => q * q * E[i] + 2 * q * t * C[i] + t * t * but[i]); })]; if (petit) { chemins.push({ cote: [a, c], pts }); pris.push(...bande(pts, 0.058)); } else v.rue(pts, 0.044);
      }
    }
    /** La place des fêtes : le plus grand rond encore libre, le plus au centre possible, pavé et gardé sans immeuble (QuartiersVie.js y joue les fêtes). */
    function placeDesFetes() {
      for (let r = petit ? 0.08 + et * 0.01 : 0.16; r >= 0.06; r -= 0.01) {
        let best = null; for (let x = -0.66; x < 0.67; x += 0.02) for (let z = -0.74; z < 0.75; z += 0.02) { const d = petit ? Math.hypot(x - cx, z - cz) : Math.hypot(x, z); if ((!best || d < best[2]) && libre(disque(x, z, r))) best = [x, z, d]; }
        if (!best) continue;
        const [x, z] = best, t = T(x, z); pris.push(disque(x, z, r)); group.userData.fete = { x, z, r };
        t.cyl(r - 0.004, r - 0.004, 0.003, 24, 0xe9e2d2); t.cyl(r * 0.62, r * 0.62, 0.0038, 24, 0xd8cdb6); t.cyl(r * 0.56, r * 0.56, 0.0046, 24, 0xefe9da); return;
      }
    }
    dessin(v);
    for (const { q, rang, quai, haut } of quais) { // les quais s'arrêtent au bord de la ville (au-delà, les berges de la campagne) et là où une autre eau arrive
      const [x, z] = [0, 1].map((k) => q.reduce((t, p) => t + p[k], 0) / 4); if (!eaux.some((o) => o.rang !== rang && dansPoly(x, z, o.q))) prisme(b, couper(q, 0.752), PIED, haut, quai);
    }
    group.userData.conflits = conflits; group.userData.fleuves = fleuves; group.userData.acces = N.filter(ouvert); group.userData.champs = champs; if (petit) group.userData.chemins = chemins; if (petit) group.userData.herbe = terre ? terre.map((t) => couper(t, 0.752, N)) : [[0, 1, 2, 3, 4, 5].map((k) => coin(0.752, k))]; // (raccords.js y met l'herbe du terrain, saison comprise)
    group.userData.entree = rue ? 'anneau' : cote || nu ? null : champs ? undefined : 'rue';
    group.add(b.build(`${id}_geo`));
    return group;
  }
  return { centre };
}

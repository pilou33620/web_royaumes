// ─────────────────────────────────────────────────────────────
//  Les gens des quartiers modernes : ils marchent, travaillent, jouent, discutent, selon le métier du quartier (METIERS) et l'heure.
//  - solDe : où l'on peut marcher, lu une fois par dessin dans ses triangles (ni bâtiment, ni eau, ni chaussée du tour) ; aucun quartier n'a de
//    trajets écrits à la main ;
//  - une seule figure pour tous (figure) : ses membres bougent dans le shader selon le geste (GESTES), ses accessoires (casque, caisse, outil,
//    sac) se montrent selon sa tenue ; tout le monde tient dans un seul appel de dessin, les engins (chariots, tracteurs) dans un autre ;
//  - seulement près de la caméra (PRES) : de loin, on ne les verrait pas.
//  creerGens(e, monde) → { suivre(liste) : les quartiers posés, [{ it, t }] (t : le modèle préparé d'index.js, ou null : dessin du moteur) }.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CATALOG } from '../engine/Buildings.js';
import { Geo } from '../engine/models.js';
import { makeRng } from '../engine/noise.js';
import { surfaceMaterial, SAISON } from '../engine/shared.js';
import { trottoirs } from '../engine/Avenues.js';

const TAILLE = 0.031, PRES = 15, MAX = 1400, ENGINS = 160, PAS = 0.02, N = 84, DEMI = N * PAS / 2; // (la taille d'un adulte : un peu plus que nature, pour qu'on le voie)
// ── Où marcher ───────────────────────────────────────────────
/** Le sol d'un dessin : { libres : [x, z, y], postes : [x, z, y, angle] (au pied d'un bâtiment, tourné vers lui), noeuds, liens } ; parts : [{ geo, eau }]. */
function solDe(parts, rng, bord, rails, trajets = []) { // (personne ne marche sur rails, la bande des voies est-ouest [z, z], ni sur les trajets des bus, trains, chariots… du dessin)
  const haut = new Float32Array(N * N).fill(-1), eau = new Uint8Array(N * N), A = [0, 0, 0], case_ = (v) => Math.floor((v + DEMI) / PAS);
  for (const { geo, eau: mouille } of parts) {
    const P = geo.attributes.position, C = geo.attributes.color, I = geo.index, n = I ? I.count : P.count;
    for (let i = 0; i < n; i += 3) {
      const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
      const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), bx = P.getX(b), by = P.getY(b), bz = P.getZ(b), cx = P.getX(c), cy = P.getY(c), cz = P.getZ(c), y = Math.max(ay, by, cy);
      const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), x0 = Math.max(0, case_(Math.min(ax, bx, cx))), x1 = Math.min(N - 1, case_(Math.max(ax, bx, cx))), z0 = Math.max(0, case_(Math.min(az, bz, cz))), z1 = Math.min(N - 1, case_(Math.max(az, bz, cz)));
      const bleu = mouille || (C && y < 0.07 && C.getZ(a) > 0.3 && C.getZ(a) > C.getX(a) * 2.2);
      for (let v = z0; v <= z1; v++) for (let u = x0; u <= x1; u++) {
        if (x1 > x0 + 1 && z1 > z0 + 1) { // (un grand triangle : seulement les cases dont le milieu est dedans)
          if (Math.abs(D) < 1e-9) continue; const x = (u + 0.5) * PAS - DEMI, z = (v + 0.5) * PAS - DEMI; A[0] = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D; A[1] = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D; if (A[0] < -0.05 || A[1] < -0.05 || A[0] + A[1] > 1.05) continue;
        }
        const k = v * N + u; if (y > haut[k] + 1e-4) { haut[k] = y; eau[k] = bleu ? 1 : 0; }
      }
    }
  }
  // la hauteur du sol : la plus commune, au ras de la case ; on marche là où c'est plat, à peu près à cette hauteur (pelouses et trottoirs compris, rails non)
  const H = new Map(); for (let k = 0; k < N * N; k++) if (haut[k] > 0.005 && haut[k] < 0.075) { const q = Math.round(haut[k] * 250); H.set(q, (H.get(q) || 0) + 1); }
  const base = ([...H].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 7) / 250, ok = new Uint8Array(N * N), plat = (k) => haut[k] > base - 0.014 && haut[k] < base + 0.018 && !eau[k];
  const dedans = (x, z, r) => { for (let i = 0; i < 6; i++) if (x * Math.cos(i * Math.PI / 3) + z * Math.sin(i * Math.PI / 3) > r) return false; return true; };
  const libres = [], postes = [], eaux = [], roule = new Uint8Array(N * N);
  for (const { pts, retour } of trajets) for (let i = 0; i < pts.length - (retour ? 1 : 0); i++) { const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / PAS) + 1; if (Math.max(a[1], b[1]) < 0.1) for (let j = 0; j <= n; j++) { const u = case_(a[0] + (b[0] - a[0]) * j / n), v = case_(a[2] + (b[2] - a[2]) * j / n); for (let y = v - 2; y <= v + 2; y++) for (let x = u - 2; x <= u + 2; x++) if (x >= 0 && y >= 0 && x < N && y < N) roule[y * N + x] = 1; } }
  for (let v = 2; v < N - 2; v++) for (let u = 2; u < N - 2; u++) {
    const k = v * N + u, x = (u + 0.5) * PAS - DEMI, z = (v + 0.5) * PAS - DEMI; if (!dedans(x, z, bord) || (rails && z > rails[0] && z < rails[1])) continue; if (eau[k] && [-2, 2, -2 * N, 2 * N, -1, 1, -N, N].every(d => eau[k + d]) && haut[k] < 0.075) eaux.push([x, z, haut[k]]); if (!plat(k) || roule[k]) continue;
    if ([-1, 1, -N, N].every(d => plat(k + d) && Math.abs(haut[k + d] - haut[k]) < 0.0065)) { ok[k] = 1; libres.push([x, z, haut[k]]); }
  }
  const mur = (k) => haut[k] > base + 0.045;
  for (const [x, z, y] of libres) { const u = case_(x), v = case_(z), k = v * N + u; for (const [du, dv] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (u + du >= 0 && u + du < N && v + dv >= 0 && v + dv < N && mur(k + du + dv * N)) { postes.push([x, z, y, Math.atan2(du, dv)]); break; } }
  const passe = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / (PAS * 0.6)); for (let i = 1; i < n; i++) if (!ok[case_(a[1] + (b[1] - a[1]) * i / n) * N + case_(a[0] + (b[0] - a[0]) * i / n)]) return false; return true; };
  // des repères bien répartis, reliés quand on va de l'un à l'autre tout droit
  const noeuds = [], liens = []; for (let k = 0; k < 26 && libres.length; k++) { let m = null, d = -1; for (let i = 0; i < 24; i++) { const p = libres[Math.floor(rng() * libres.length)], q = noeuds.length ? Math.min(...noeuds.map(o => Math.hypot(o[0] - p[0], o[1] - p[1]))) : 1; if (q > d) { d = q; m = p; } } noeuds.push(m); }
  noeuds.forEach((a, i) => { liens[i] = noeuds.map((b, j) => [j, Math.hypot(b[0] - a[0], b[1] - a[1])]).filter(([j, d]) => j !== i && d < 0.75 && passe(a, noeuds[j])).sort((p, q) => p[1] - q[1]).slice(0, 6).map(p => p[0]); });
  return { libres, postes, noeuds, liens, eaux };
}

// ── La figure : haute de 1, ses pièces numérotées pour le shader ─
const TETE = 0, HAUT = 1, JG = 2, JD = 3, BG = 4, BD = 5, CHEVEUX = 6, CASQUE = 7, CAISSE = 8, OUTIL = 9, SAC = 10, PARAPLUIE = 11, MANTEAU = 12, BONNET = 13;
export const GESTES = { marche: 0, parle: 1, travaille: 2, porte: 3, joue: 4, assis: 5, creuse: 6, garde: 7, court: 8, nage: 9 };
const T_CASQUE = 1, T_CAISSE = 2, T_OUTIL = 4, T_SAC = 8, T_PARAPLUIE = 16;
const TEMPS = { uPluie: { value: 0 }, uFroid: { value: 0 } }; // (0 ou 1 : ceux qui en ont un ouvrent leur parapluie ; chacun met manteau et bonnet)
function figure() {
  const g = new Geo(), piece = [], P = (id, f) => { const n = g.pos.length; f(); for (let i = (g.pos.length - n) / 3; i > 0; i--) piece.push(id); }, PEAU = 0xf0c8a0;
  P(JG, () => g.box(0.13, 0.46, 0.15, 0xffffff, { x: -0.085, y: 0 })); P(JD, () => g.box(0.13, 0.46, 0.15, 0xffffff, { x: 0.085, y: 0 }));
  P(HAUT, () => g.box(0.34, 0.36, 0.21, 0xffffff, { y: 0.44 }));
  for (const [id, s] of [[BG, -1], [BD, 1]]) P(id, () => { g.box(0.1, 0.27, 0.12, 0xffffff, { x: s * 0.225, y: 0.5 }); });
  P(TETE, () => g.ball(0.135, PEAU, { y: 0.93 }, 1)); P(CHEVEUX, () => g.box(0.25, 0.1, 0.25, 0xffffff, { y: 0.985, z: -0.02 }));
  P(CASQUE, () => { g.cyl(0.1, 0.165, 0.12, 8, 0xffffff, { y: 0.985 }); g.box(0.2, 0.025, 0.1, 0xffffff, { y: 0.985, z: 0.16 }); });
  P(CAISSE, () => g.box(0.34, 0.24, 0.26, 0xb07a45, { y: 0.5, z: 0.3 })); P(OUTIL, () => { g.box(0.035, 0.62, 0.035, 0x8a5e3c, { x: 0.225, y: 0.2, z: 0.08 }); g.box(0.13, 0.09, 0.06, 0x8a929c, { x: 0.225, y: 0.16, z: 0.08 }); });
  P(SAC, () => g.box(0.22, 0.26, 0.12, 0x5a4a7a, { y: 0.5, z: -0.17 }));
  P(PARAPLUIE, () => { g.box(0.025, 0.78, 0.025, 0x4a4654, { x: 0.2, y: 0.62, z: 0.12 }); g.cyl(0.03, 0.46, 0.16, 8, 0xffffff, { x: 0.12, y: 1.3, z: 0.06 }); });
  P(MANTEAU, () => { g.cyl(0.2, 0.27, 0.56, 8, 0xffffff, { y: 0.26 }); g.cyl(0.15, 0.17, 0.07, 8, 0xd8d0c4, { y: 0.79 }); }); P(BONNET, () => { g.cyl(0.07, 0.15, 0.12, 8, 0xffffff, { y: 0.98 }); g.ball(0.045, 0xf4f1ea, { y: 1.12 }, 0); });
  const geo = g.build(); geo.setAttribute('aPiece', new THREE.Float32BufferAttribute(piece, 1)); return geo;
}
const DECL = `uniform float uPluie, uFroid; attribute float aPiece; attribute vec2 aAnim; attribute float aTenue; attribute vec3 aBas; attribute vec3 aChef; attribute vec3 aHaut;
  vec3 plie(vec3 p, float y, float a){ float c = cos(a), s = sin(a), v = p.y - y; return vec3(p.x, y + v * c - p.z * s, v * s + p.z * c); }
  bool porte(float bit){ return mod(floor(aTenue / bit + 0.01), 2.0) > 0.5; }\n`;
const BOUGE = `{ float q = aPiece, geste = aAnim.x, ph = aAnim.y, s = sin(ph), a = 0.0, haut = 0.0, buste = 0.0;
    bool jg = q == 2.0, jd = q == 3.0, bg = q == 4.0, bd = q == 5.0 || q == 9.0, jambe = jg || jd;
    if (geste == 0.0 || geste == 3.0 || geste == 8.0) { float k = geste == 8.0 ? 0.95 : 0.55; if (jambe) a = (jg ? s : -s) * k; else if (geste == 3.0) { if (bg || bd) a = -1.35; } else if (bg) a = -s * k; else if (bd) a = s * k; haut = abs(cos(ph)) * (geste == 8.0 ? 0.08 : 0.03); if (geste == 8.0) buste = 0.15; }
    else if (geste == 1.0) { if (bd) a = -0.7 - 0.5 * s; if (bg) a = -0.15 + 0.12 * cos(ph * 0.7); }
    else if (geste == 2.0) { if (bd) a = -1.9 + 1.2 * abs(s); if (bg) a = -0.7; buste = 0.14 + 0.08 * abs(s); }
    else if (geste == 4.0) { if (bg || bd) a = -2.7 + 0.35 * s; haut = max(0.0, s) * 0.22; if (jambe) a = max(0.0, s) * (jg ? 0.35 : -0.25); }
    else if (geste == 5.0) { if (jambe) a = -1.45; if (bg || bd) a = -0.55 + 0.05 * s; haut = -0.32; }
    else if (geste == 6.0) { buste = 0.5 + 0.22 * s; if (bg || bd) a = -0.9 - 0.35 * s; }
    else if (geste == 9.0) { if (bg) a = -ph; if (bd) a = -ph - 3.14; if (jambe) a = 0.25 * sin(ph * 2.0 + (jg ? 0.0 : 3.14)); }
    bool abri = uPluie > 0.5 && porte(16.0); if (abri && bd) a = -2.0;
    if (jambe) transformed = plie(transformed, 0.46, -a); else { if (bg || bd) transformed = plie(transformed, 0.76, -a); if (buste > 0.0) transformed = plie(transformed, 0.46, buste); }
    transformed.y += haut; if (geste == 9.0) { transformed = plie(transformed, 0.5, 1.45); transformed.y -= 0.52; }
    if ((q == 6.0 && porte(1.0)) || (q == 7.0 && !porte(1.0)) || (q == 8.0 && !porte(2.0)) || (q == 9.0 && !porte(4.0)) || (q == 10.0 && !porte(8.0)) || (q == 11.0 && !abri) || (q == 12.0 && (uFroid < 0.5 || geste == 5.0 || geste == 9.0)) || (q == 13.0 && (uFroid < 0.5 || porte(1.0))) || (q == 6.0 && uFroid > 0.5)) transformed = vec3(0.0, 0.5, 0.0); }`;
const TEINTE = `\n  if (aPiece == 1.0 || aPiece == 4.0 || aPiece == 5.0 || aPiece == 12.0) vColor.rgb *= aHaut * (1.0 - 0.35 * uFroid); else if (aPiece == 11.0) vColor.rgb *= aHaut.brg * 0.8 + 0.08; else if (aPiece == 13.0) vColor.rgb *= aHaut.gbr * 0.8 + 0.06; else if (aPiece == 2.0 || aPiece == 3.0) vColor.rgb *= aBas; else if (aPiece == 6.0 || aPiece == 7.0) vColor.rgb *= aChef;`;
function animer(mat, teinte) {
  const f = mat.onBeforeCompile, cle = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => { f?.call(mat, sh, r); Object.assign(sh.uniforms, TEMPS); sh.vertexShader = DECL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + BOUGE); if (teinte) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>' + TEINTE); };
  mat.customProgramCacheKey = () => 'gens-' + teinte + (cle?.call(mat) || ''); return mat;
}
/** Un chariot élévateur (les autres engins en sont des teintes) : nez vers +z, 1 de long. */
const engin = () => new Geo().box(0.5, 0.3, 0.62, 0xffffff, { y: 0.12, z: -0.1 }).box(0.42, 0.04, 0.42, 0x3d3a44, { y: 0.74, z: -0.08 }).box(0.04, 0.34, 0.04, 0x3d3a44, { x: 0.18, y: 0.42, z: 0.1 }).box(0.04, 0.34, 0.04, 0x3d3a44, { x: -0.18, y: 0.42, z: 0.1 }).box(0.04, 0.34, 0.04, 0x3d3a44, { x: 0.18, y: 0.42, z: -0.27 }).box(0.04, 0.34, 0.04, 0x3d3a44, { x: -0.18, y: 0.42, z: -0.27 })
  .box(0.22, 0.24, 0.16, 0x2f5fa8, { y: 0.42, z: -0.1 }).ball(0.08, 0xf0c8a0, { y: 0.74, z: -0.1 }).box(0.34, 0.62, 0.05, 0x5a5f68, { y: 0.06, z: 0.25 }).box(0.4, 0.28, 0.32, 0xb07a45, { y: 0.14, z: 0.46 })
  .cyl(0.12, 0.12, 0.54, 8, 0x2f2b36, { x: 0.27, y: 0.12, z: 0.1, rz: Math.PI / 2 }).cyl(0.1, 0.1, 0.52, 8, 0x2f2b36, { x: 0.26, y: 0.1, z: -0.3, rz: Math.PI / 2 }).build();

// ── Les métiers ──────────────────────────────────────────────
const VIFS = [0xd8433a, 0x3a6fd8, 0xf2c94c, 0x3fa86b, 0xe2607e, 0xf4f1ea, 0xff8a3d, 0x6a8fc0, 0x9a6ab8], SOMBRES = [0x2f3446, 0x4a4654, 0x3a4a6a, 0x5b4a3a, 0x6a6a72], TIFS = [0x3b2a1e, 0x1e1a18, 0x8a5a34, 0xc9a05a, 0x6a6460], PEAUX = [0xf0c8a0, 0xd8a47a];
const J = 'jour', S = 'soir', T = 'toujours';
/** Un rôle : ou : 'marche' (d'un repère à l'autre), 'poste' (au pied d'un bâtiment), 'place' (là où c'est libre), 'groupe' (à deux ou trois, face à face), 'file' (à la queue leu leu). */
const R = (ou, geste, o = {}) => ({ ou, geste, haut: VIFS, bas: SOMBRES, chef: TIFS, tenue: 0, quand: T, ...o });
const PROMENEUR = R('marche', 'marche'), CHALAND = R('marche', 'marche', { tenue: T_SAC, quand: J }), VOISINS = R('groupe', 'parle'), ENFANT = R('place', 'joue', { taille: 0.68, quand: J }), COUREUR = R('marche', 'court', { vite: 2.6, haut: [0xff8a3d, 0x3fd8c0, 0xf2c94c], quand: J });
const gilet = (haut, chef) => ({ haut: [haut], bas: [0x2f4a7a, 0x3a4a6a], chef: [chef], tenue: T_CASQUE, quand: J });
const OUVRIER = R('poste', 'travaille', { ...gilet(0xff8a3d, 0xf2c94c), tenue: T_CASQUE | T_OUTIL }), PORTEUR = R('marche', 'porte', { ...gilet(0xff8a3d, 0xf2c94c), tenue: T_CASQUE | T_CAISSE }), CHEF = R('marche', 'marche', gilet(0xf4f1ea, 0xf4f1ea)), PELLETEUR = R('place', 'creuse', { ...gilet(0xd8e040, 0xf2c94c), tenue: T_CASQUE | T_OUTIL });
const TECHNICIEN = R('poste', 'travaille', { ...gilet(0x3a6fd8, 0xf4f1ea), tenue: T_CASQUE | T_OUTIL }), RONDE = R('marche', 'marche', gilet(0x3a6fd8, 0xf4f1ea)), JARDINIER = R('place', 'creuse', { haut: [0x3fa86b, 0x5a8a4a], chef: [0xd8b878], tenue: T_CASQUE | T_OUTIL, quand: J });
const VOYAGEUR = R('marche', 'marche', { tenue: T_SAC, vite: 1.3 }), ATTEND = R('place', 'garde', { tenue: T_SAC }), ASSIS = R('place', 'assis', { quand: J }), COSTUME = R('marche', 'marche', { haut: SOMBRES, quand: J }), GARDE = R('poste', 'garde', { haut: [0x2a3f7a], bas: [0x1e2438], chef: [0x1e2438], tenue: T_CASQUE, dos: true });
const SOIGNANT = R('marche', 'marche', { haut: [0xf4f8f8, 0x8fd0d8], bas: [0xf4f8f8, 0x8fd0d8], vite: 1.3 }), SOLDAT = R('file', 'marche', { haut: [0x5a6b3a], bas: [0x4a5a32], chef: [0x4a5a32], tenue: T_CASQUE, quand: J }), POLICIER = R('marche', 'marche', { haut: [0x2a4a9a], bas: [0x1e2a4a], chef: [0x1e2a4a], tenue: T_CASQUE }), POMPIER = R('file', 'court', { haut: [0xc8322a], bas: [0x3a3440], chef: [0xe8c040], tenue: T_CASQUE, vite: 2.2, quand: J });
const NAGEUR = R('eau', 'nage', { ete: true, haut: PEAUX, bas: VIFS, quand: J }), BAIGNEUR = R('place', 'joue', { ete: true, haut: PEAUX, bas: VIFS, quand: J }), SPECTATEUR = R('groupe', 'parle', { quand: S }), SUPPORTER = R('place', 'joue', { haut: [0xd8433a, 0x3a6fd8], quand: S }), FERMIER = R('place', 'creuse', { haut: [0x4a78b0, 0xb0583a, 0x6a8a4a], chef: [0xd8b878], tenue: T_CASQUE | T_OUTIL, quand: J });
const ORANGE = 0xf2a024, ROUGE = 0xd8433a, VERT = 0x3fa86b;
/** Quartier → { gens : [part, rôle], n : combien aux niveaux 1, 2, 3, engins : combien (et leur teinte) }. Les spécialités d'abord. */
const METIERS = {
  chantier: { n: [18, 18, 18], gens: [[5, OUVRIER], [3, PORTEUR], [2, PELLETEUR], [1, CHEF]], engins: [2, ORANGE] },
  centre: { n: [24, 33, 42], gens: [[6, PROMENEUR], [4, CHALAND], [3, VOISINS], [2, COSTUME], [1, JARDINIER], [1, POLICIER], [1, ASSIS]] },
  residentiel: { n: [18, 24, 30], gens: [[5, PROMENEUR], [2, VOISINS], [3, ENFANT], [2, JARDINIER], [1, COUREUR], [1, ASSIS]] },
  'residentiel~ecole': { n: [30, 36, 42], gens: [[9, ENFANT], [2, R('marche', 'court', { taille: 0.68, vite: 2.2, quand: J })], [2, R('groupe', 'parle', { taille: 0.7, quand: J })], [2, PROMENEUR], [1, VOISINS]] },
  commerce: { n: [24, 30, 36], gens: [[8, CHALAND], [2, VOISINS], [2, R('poste', 'parle', { haut: [0xf4f1ea], dos: true, quand: J })], [2, R('marche', 'porte', { tenue: T_CAISSE, haut: [0x3fa86b], quand: J })], [2, PROMENEUR]] },
  industrie: { n: [21, 27, 33], gens: [[7, OUVRIER], [4, PORTEUR], [2, CHEF], [1, R('groupe', 'parle', gilet(0xff8a3d, 0xf2c94c))]], engins: [3, ORANGE] },
  agricole: { n: [15, 18, 18], gens: [[6, FERMIER], [3, R('marche', 'porte', { haut: [0x4a78b0], chef: [0xd8b878], tenue: T_CASQUE | T_CAISSE, quand: J })], [1, PROMENEUR]], engins: [2, ROUGE] },
  energie: { n: [12, 16, 21], gens: [[4, TECHNICIEN], [4, RONDE], [1, CHEF]], engins: [1, ORANGE] },
  aqueduc: { n: [10, 14, 16], gens: [[3, TECHNICIEN], [3, RONDE], [1, PROMENEUR]] },
  dechets: { n: [15, 20, 24], gens: [[5, PELLETEUR], [3, PORTEUR], [2, OUVRIER], [1, CHEF]], engins: [3, VERT] },
  port: { n: [21, 27, 33], gens: [[6, PORTEUR], [5, OUVRIER], [2, CHEF], [1, R('groupe', 'parle', gilet(0xff8a3d, 0xf2c94c))]], engins: [4, ORANGE] },
  aerodrome: { n: [15, 21, 27], gens: [[5, VOYAGEUR], [3, R('marche', 'marche', gilet(0xd8e040, 0xff8a3d))], [2, ATTEND], [2, PORTEUR]], engins: [2, ORANGE] },
  transports: { n: [21, 30, 39], gens: [[7, VOYAGEUR], [5, ATTEND], [2, VOISINS], [1, ASSIS]] },
  hopital: { n: [18, 24, 30], gens: [[6, SOIGNANT], [3, PROMENEUR], [2, R('groupe', 'parle', { haut: [0xf4f8f8, 0x8fd0d8] })], [2, ASSIS]] },
  campus: { n: [21, 27, 33], gens: [[6, CHALAND], [4, VOISINS], [4, ASSIS], [1, COUREUR]] },
  securite: { n: [18, 22, 27], gens: [[4, POLICIER], [4, POMPIER], [2, GARDE], [2, R('poste', 'travaille', { haut: [0xc8322a], bas: [0x3a3440], tenue: T_OUTIL, quand: J })]] },
  parc: { n: [24, 30, 39], gens: [[6, NAGEUR], [4, BAIGNEUR], [4, ENFANT], [3, ASSIS], [3, PROMENEUR], [1, VOISINS]] },
  reserve: { n: [9, 12, 15], gens: [[4, CHALAND], [1, JARDINIER], [1, VOISINS], [1, COUREUR]] },
  culte: { n: [14, 18, 22], gens: [[5, PROMENEUR], [3, VOISINS], [1, ASSIS]] },
  theatre: { n: [21, 27, 36], gens: [[5, PROMENEUR], [5, SPECTATEUR], [3, VOISINS], [2, ASSIS], [1, SUPPORTER]] },
  divertissement: { n: [24, 33, 42], gens: [[6, SUPPORTER], [5, PROMENEUR], [3, VOISINS], [2, ENFANT]] },
  tourisme: { n: [24, 30, 36], gens: [[4, NAGEUR], [6, BAIGNEUR], [4, R('place', 'assis', { ete: true, haut: PEAUX, bas: VIFS, quand: J })], [4, PROMENEUR], [2, ENFANT], [1, VOISINS]] },
  gouvernement: { n: [16, 21, 27], gens: [[5, COSTUME], [3, GARDE], [2, R('groupe', 'parle', { haut: SOMBRES, quand: J })], [2, PROMENEUR]] },
  militaire: { n: [21, 27, 36], gens: [[9, SOLDAT], [3, R('poste', 'garde', { haut: [0x5a6b3a], bas: [0x4a5a32], chef: [0x4a5a32], tenue: T_CASQUE, dos: true })], [2, R('poste', 'travaille', { haut: [0x5a6b3a], bas: [0x4a5a32], tenue: T_OUTIL, quand: J })]], engins: [1, 0x5a6b3a] },
  spatioport: { n: [15, 20, 24], gens: [[5, R('marche', 'marche', { haut: [0xf4f8fa], bas: [0xf4f8fa], chef: [0xf4f8fa], tenue: T_CASQUE })], [3, TECHNICIEN], [2, VOISINS]], engins: [1, 0xf4f1ea] },
};
Object.assign(METIERS, { gare: METIERS.transports, dessalement: METIERS.aqueduc, epuration: METIERS.aqueduc, diplomatique: METIERS.gouvernement, camp: METIERS.militaire, barrage: METIERS.energie, canal: METIERS.commerce });
Object.assign(METIERS, { louvre: METIERS.theatre, observatoire: METIERS.campus, phare: METIERS.culte, millau: METIERS.culte, iter: METIERS.energie }); // (les merveilles)
/** Combien de monde, de 0 à 1, à l'heure h : les métiers le jour, les sorties l'après-midi et le soir, les autres un peu tout le temps. */
const presence = { jour: (h) => (h > 7 && h < 19.5 ? 1 : 0), soir: (h) => (h > 13 && h < 24 ? 1 : 0.25), toujours: (h) => (h > 6.5 && h < 22.5 ? 1 : 0.3) };

export function creerGens(e, monde) {
  const g = figure(), dyn = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); if (k) a.setUsage(THREE.DynamicDrawUsage); return a; };
  const aAnim = dyn(2, true), aTenue = dyn(1), aHaut = dyn(3), aBas = dyn(3), aChef = dyn(3); for (const [k, a] of Object.entries({ aAnim, aTenue, aHaut, aBas, aChef })) g.setAttribute(k, a);
  const foule = new THREE.InstancedMesh(g, animer(surfaceMaterial({ snow: false, roughness: 0.85 }), true), MAX); foule.name = 'gens'; foule.count = 0; foule.frustumCulled = false; foule.castShadow = true; foule.userData.noAO = true; // (hors de la passe des arêtes : elle ignore les gestes)
  foule.customDepthMaterial = animer(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false); foule.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const parc = new THREE.InstancedMesh(engin(), e.buildings.bodyMat.userData.plain || e.buildings.bodyMat, ENGINS); parc.name = 'engins'; parc.count = 0; parc.frustumCulled = false; parc.castShadow = true; parc.userData.noAO = true; parc.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parc.setColorAt(0, new THREE.Color(1, 1, 1));
  monde.add(foule, parc);
  const sols = new WeakMap(), villages = new Map(), c = new THREE.Color(), sphere = new THREE.Sphere(new THREE.Vector3(), 1.1), champ = new THREE.Frustum(), M4 = new THREE.Matrix4(); let liste = [], actifs = [], sale = true, attente = 0, version = 0, dessin = null; const ICI = { x: 0, z: 0, h: 0 };

  /** Le sol du quartier q, s'il est prêt (un seul calcul par image : quelques millisecondes). */
  function solPour(q) {
    const { it, t } = q; let cle = t, parts = null;
    if (t) { if (sols.has(t)) return sols.get(t); } else { const mod = e.buildings.model(it.type, it.variant, it.liens); if (!mod._geo?.body) return null; if (sols.has(mod)) return sols.get(mod); cle = mod; parts = [{ geo: mod._geo.body, eau: false }]; }
    if (attente > 0) return null; attente = 3;
    if (t) { parts = []; const inv = t.src.matrixWorld.clone().invert(); t.src.updateMatrixWorld(true); t.src.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; for (let p = o; p; p = p.parent) if (t.garde.has(p)) return; parts.push({ geo: o.geometry.clone().applyMatrix4(M4.multiplyMatrices(inv, o.matrixWorld)), eau: /eau|water|mer/i.test(o.material.name || '') }); }); if (t.fleuve) parts.push({ geo: t.fleuve[1].geometry.clone(), eau: true }); }
    const anneau = t?.src.userData.entree === 'anneau', s = solDe(parts, makeRng('sol'), anneau ? 0.655 : 0.75, t?.src.userData.rails, t ? [...t.garde].map(o => o.userData.trajet).filter(Boolean) : []); if (t) for (const p of parts) p.geo.dispose(); sols.set(cle, s); return s;
  }
  /** Les passants d'une case de route : sur ses trottoirs, d'une case à l'autre, et sur les quais de sa station de tram. */
  function peuplerRue({ it, rue }) {
    const rng = makeRng('rue' + it.cell.i), gens = [], pose = poseur(gens, rng);
    for (const { P, tram, pieton } of rue.chemins) { const tr = tracer(P), n = Math.min(pieton ? 18 : tram ? 14 : 6, Math.ceil(tr.L * (pieton ? 9 : tram ? 5 : 2.4))); for (let k = 0; k < n; k++) { const r = rng.pick([PROMENEUR, PROMENEUR, CHALAND, VOYAGEUR, COSTUME, COUREUR]); pose(r, { trajet: tr, serre: true, ph: rng() * 400 }); } }
    for (const [x, z, y, a] of rue.quais || []) if (rng() < 0.6) pose(rng() < 0.7 ? ATTEND : VOISINS, { x, z, y, a: a + (rng() - 0.5) * 0.7 });
    for (const [x, z, y, a] of rue.assis || []) if (rng() < 0.6) pose(ASSIS, { x, z, y: y + 0.004, a });
    return { gens, engins: [] };
  }
  const poseur = (gens, rng) => (r, o) => gens.push({ r, quand: r.quand, g: GESTES[r.geste], taille: TAILLE * (r.taille || 1) * (0.94 + rng() * 0.12), haut: rng.pick(r.haut), bas: rng.pick(r.bas), chef: rng.pick(r.chef), tenue: r.tenue | (!(r.tenue & (T_CASQUE | T_CAISSE | T_OUTIL)) && ['marche', 'parle', 'garde'].includes(r.geste) && rng() < 0.8 ? T_PARAPLUIE : 0), ph: rng() * 60, v: 0.034 * (r.vite || 1) * (0.85 + rng() * 0.3), seuil: rng(), ...o });
  /** Les habitants d'un quartier, toujours les mêmes : { gens, engins }. */
  function peupler(q, s) {
    const { it } = q, d = CATALOG[it.type], rng = makeRng('gens' + it.cell.i + it.type), V = d.specialites?.map(x => METIERS[`${d.quartier}~${x}`]).find(Boolean), W = it.variant === 3 || (d.merveille && it.variant !== 2) ? METIERS.chantier : V || METIERS[d.quartier] || METIERS.residentiel;
    const gens = [], tot = W.gens.reduce((a, x) => a + x[0], 0), n = Math.min(W.n[Math.min(2, it.variant)], Math.ceil(s.libres.length / 5)); if (!s.noeuds.length) return { gens, engins: [] };
    const chemin = (long) => { let i = Math.floor(rng() * s.noeuds.length); for (let k = 0; k < 8 && !s.liens[i].length; k++) i = Math.floor(rng() * s.noeuds.length); const l = [i]; for (let k = 0; k < long && s.liens[i].length; k++) { const v = s.liens[i].filter(j => j !== l.at(-2)), j = rng.pick(v.length ? v : s.liens[i]); l.push(j); i = j; } return tracer(l.map(j => s.noeuds[j])); };
    const libre = () => s.libres[Math.floor(rng() * s.libres.length)], pose = poseur(gens, rng);
    for (let k = 0; k < n;) {
      let x = rng() * tot, r = W.gens[0][1]; for (const [p, q] of W.gens) { if ((x -= p) < 0) { r = q; break; } }
      if (r.ou === 'marche') { pose(r, { trajet: chemin(3 + Math.floor(rng() * 4)) }); k++; }
      else if (r.ou === 'file') { const tr = chemin(6), m = Math.min(5, n - k); for (let i = 0; i < m; i++) pose(r, { trajet: tr, ph: 20 - i * 0.034 / 0.034 * 0.9 / (r.vite || 1), v: 0.034 * (r.vite || 1), serre: true }); k += m; }
      else if (r.ou === 'groupe') { const [a, b, y] = libre(), m = Math.min(2 + Math.floor(rng() * 2), Math.max(1, n - k)), a0 = rng() * 6.28; for (let i = 0; i < m; i++) { const u = a0 + i / m * 6.28; pose(r, { x: a + Math.sin(u) * 0.021, z: b + Math.cos(u) * 0.021, y, a: u + Math.PI }); } k += m; }
      else if (r.ou === 'eau') { if (s.eaux.length) { const [a, b, y] = s.eaux[Math.floor(rng() * s.eaux.length)]; pose(r, { x: a, z: b, y, a: rng() * 6.28, nage: 0.03 + rng() * 0.03 }); } k++; }
      else { const p = r.ou === 'poste' && s.postes.length ? s.postes[Math.floor(rng() * s.postes.length)] : null, [a, b, y, d] = p || libre(); pose(r, { x: a, z: b, y, a: (d ?? rng() * 6.28) + (r.dos && p ? Math.PI : 0) }); k++; }
    }
    const engins = []; for (let k = 0; k < (W.engins?.[0] || 0) + (W.engins ? Math.min(1, it.variant) : 0); k++) { const tr = chemin(5); if (tr.L > 0.25) engins.push({ trajet: tr, ph: rng() * 60, v: 0.075 * (0.85 + rng() * 0.3), teinte: W.engins[1] }); }
    return { gens, engins };
  }
  const tracer = (pts) => { const l = [0]; for (let i = 1; i < pts.length; i++) l.push(l[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, l, L: l.at(-1) }; };
  const O = { x: 0, z: 0, y: 0, a: 0, d: 0, arret: false }, PAUSE = 2.2;
  /** Où en est, à l'instant t, quelqu'un qui va et vient sur son trajet à la vitesse v, avec une pause à chaque repère (serre : sans pause). */
  function avancer(tr, t, v, serre) {
    const { pts, l, L } = tr, n = pts.length - 1; if (n < 1 || L < 0.01) { [O.x, O.z, O.y] = pts[0]; O.a = 0; O.arret = true; O.d = 0; return; }
    const pause = serre ? 0 : PAUSE, D = 2 * (L / v + n * pause); let u = ((t % D) + D) % D; const retour = u >= D / 2; if (retour) u -= D / 2;
    for (let k = 0; k < n; k++) { const i = retour ? n - k : k, j = retour ? i - 1 : i + 1, d = Math.abs(l[j] - l[i]), T = d / v; if (u < T || k === n - 1 && pause === 0) { const f = Math.min(1, u / T), p = pts[i], q = pts[j]; O.x = p[0] + (q[0] - p[0]) * f; O.z = p[1] + (q[1] - p[1]) * f; O.y = p[2] + (q[2] - p[2]) * f; O.a = Math.atan2(q[0] - p[0], q[1] - p[1]); O.d = (retour ? L - l[i] : l[i]) + d * f; O.arret = false; return; } u -= T; if (u < pause) { const p = pts[j], q = pts[i]; O.x = p[0]; O.z = p[1]; O.y = p[2]; O.a = Math.atan2(p[0] - q[0], p[1] - q[1]) + Math.min(1, u) * 0.9; O.arret = true; return; } u -= pause; }
    [O.x, O.z, O.y] = pts[retour ? 0 : n]; O.arret = true;
  }
  const ecrire = (A, i, x, y, z, a, s) => { const o = i * 16, co = Math.cos(a) * s, si = Math.sin(a) * s; A[o] = co; A[o + 1] = 0; A[o + 2] = -si; A[o + 3] = 0; A[o + 4] = 0; A[o + 5] = s; A[o + 6] = 0; A[o + 7] = 0; A[o + 8] = si; A[o + 9] = 0; A[o + 10] = co; A[o + 11] = 0; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1; };
  const teinter = (A, i, hex) => { c.setHex(hex); A.array[i * 3] = c.r; A.array[i * 3 + 1] = c.g; A.array[i * 3 + 2] = c.b; };

  /** Qui est là : les quartiers proches et dans le champ, leurs habitants à cette heure ; refait quand cela change. */
  function choisir(h, pluie, froid) {
    const C = e.camera.position, vus = [];
    champ.setFromProjectionMatrix(M4.multiplyMatrices(e.camera.projectionMatrix, e.camera.matrixWorldInverse));
    for (const q of liste) { const k = q.it.cell, d = Math.hypot(k.x - C.x, k.h - C.y, k.z - C.z); if (d > PRES) continue; sphere.center.set(k.x, k.h, k.z); if (champ.intersectsSphere(sphere)) vus.push([d, q]); }
    vus.sort((a, b) => a[0] - b[0]); const cle = vus.map(v => v[1].it.cell.i).join() + '|' + Math.floor(h * 2) + '|' + (pluie > 0.4) + froid; if (cle === choisir.cle && !sale) return; choisir.cle = cle; sale = false; actifs = []; let n = 0, m = 0;
    for (const [, q] of vus) {
      let v = villages.get(q.cle); if (!v && q.rue) villages.set(q.cle, v = peuplerRue(q)); if (!v) { const s = solPour(q); if (!s) { sale = true; continue; } villages.set(q.cle, v = peupler(q, s)); }
      const gens = v.gens.filter(p => p.seuil < presence[p.quand](h) * (pluie > 0.4 ? (p.tenue & T_PARAPLUIE ? 0.75 : 0.35) : 1) && !((froid || pluie > 0.4) && (p.r.ete || p.g === GESTES.assis))), engins = h > 6.5 && h < 21 ? v.engins : []; if (n + gens.length > MAX || m + engins.length > ENGINS) break;
      actifs.push({ q, gens, engins, n, m });
      for (const p of gens) { aTenue.array[n] = p.tenue; teinter(aHaut, n, p.haut); teinter(aBas, n, p.bas); teinter(aChef, n, p.chef); n++; } for (const p of engins) parc.setColorAt(m++, c.setHex(p.teinte));
    }
    foule.count = n; parc.count = m; for (const a of [aTenue, aHaut, aBas, aChef, parc.instanceColor]) a.needsUpdate = true;
  }
  return {
    foule, parc, villages,
    /** Les quartiers posés, et les routes (en style 'avenues' : des passants sur leurs trottoirs). */
    suivre(l, roads) {
      liste = l.map(q => ({ ...q, cle: `${q.it.cell.i}:${q.it.type}:${q.it.variant}:${q.it.rot}` }));
      if (roads?.style === 'avenues') { if (dessin !== roads.traces) { dessin = roads.traces; version++; } const R = new Map(); for (const x of trottoirs(roads)) (R.get(x.c) || R.set(x.c, { chemins: [], quais: roads.traces.get(x.c).quais, assis: roads.traces.get(x.c).assis }).get(x.c)).chemins.push(x); for (const [cell, rue] of R) liste.push({ it: { cell, type: 'rue', variant: 1, rot: 0 }, rue, cle: `rue:${cell.i}:${version}` }); }
      const garde = new Set(liste.map(q => q.cle)); for (const k of villages.keys()) if (!garde.has(k)) villages.delete(k); sale = true; },
    update(dt, t) {
      if (attente > 0) attente--; const loin = e.rig?.dist > PRES * 1.3; foule.visible = parc.visible = !loin; if (loin) return;
      const M = e.weather?.s || {}, froid = SAISON.v === 0 || M.snow > 0.3 || M.frost > 0.3; TEMPS.uPluie.value = M.rain > 0.3 ? 1 : 0; TEMPS.uFroid.value = froid ? 1 : 0;
      choisir(e.ambiance?.hour ?? 12, Math.max(M.rain || 0, M.snow || 0), froid); if (!foule.count) return;
      const gros = 1 + 0.7 * Math.min(1, Math.max(0, ((e.rig?.dist ?? 5) - 3.5) / 9)); // (un peu plus grands de loin : on voit encore du monde)
      const A = foule.instanceMatrix.array, B = parc.instanceMatrix.array, G = aAnim.array;
      for (const v of actifs) {
        const { cell, rot } = v.q.it, k = v.q.rue ? ICI : cell, co = Math.cos(rot), si = Math.sin(rot), y0 = k.h + (v.q.t && !v.q.t.fusion ? 0.004 : 0); let i = v.n, j = v.m;
        for (const p of v.gens) {
          let { x, z, y, a } = p, geste = p.g, ph = (t + p.ph) * 4.5;
          if (p.trajet) { avancer(p.trajet, t + p.ph, p.v, p.serre); x = O.x; z = O.z; y = O.y; a = O.a; if (O.arret) { geste = p.tenue & T_CAISSE ? 3 : 1; ph = p.tenue & T_CAISSE ? 1.57 : (t + p.ph) * 2.2; } else ph = O.d / p.taille * (geste === 8 ? 2.6 : 4.2); }
          else if (geste === 1) ph = (t + p.ph) * 2.4; else if (geste === 6) ph = (t + p.ph) * 2.6; else if (geste === 4) ph = (t + p.ph) * 6; else if (geste === 9) { const u = (t + p.ph) * 0.6; x += Math.cos(u) * p.nage; z += Math.sin(u) * p.nage; a = -u; ph = (t + p.ph) * 3.4; } // (en rond)
          ecrire(A, i, k.x + x * co + z * si, y0 + y, k.z - x * si + z * co, a + rot, p.taille * gros); G[i * 2] = geste; G[i * 2 + 1] = ph % 6.2831853; i++;
        }
        for (const p of v.engins) { avancer(p.trajet, t + p.ph, p.v, false); ecrire(B, j++, k.x + O.x * co + O.z * si, y0 + O.y, k.z - O.x * si + O.z * co, O.a + rot, 0.044 * (0.6 + 0.4 * gros)); }
      }
      foule.instanceMatrix.needsUpdate = parc.instanceMatrix.needsUpdate = aAnim.needsUpdate = true;
    },
  };
}

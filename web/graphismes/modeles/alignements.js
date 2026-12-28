// ─────────────────────────────────────────────────────────────
//  Les arbres le long des rues et des chemins des quartiers : une essence par genre de quartier, de chaque côté, là où rien ne gêne.
// ─────────────────────────────────────────────────────────────
import { geoDe } from '../engine/models.js';
import { SAISON, feuillage } from '../engine/shared.js';

const N = 128, PAS = 2 / N, TOUJOURS = 1 << 30, TRONC = 0x7a5236;
const boule = (r, h, cols, d = 0, fleurs = false) => (g, v) => { g.cyl(r * 0.16, r * 0.24, h, 5, TRONC); const [c, k] = fleurs && SAISON.v === 1 ? [cols[v], 1] : feuillage(cols[v], v * 0.37, v * 0.61); /* (en fleurs au printemps) */ g.ball(r * Math.max(k, 0.55), c, { y: h + r * 0.62 }, 1); if (d) g.ball(r * 0.62 * Math.max(k, 0.55), c, { x: r * 0.55, y: h + r * 0.3, z: r * 0.2 }); };
/** Les essences : leur écart le long de la rue, leur dessin (v : la variante, 0 à 2). */
const ESSENCES = {
  platane: { pas: 0.135, f: boule(0.036, 0.04, [0x6fa442, 0x7fb04a, 0x5f9438], 1) },
  tilleul: { pas: 0.16, f: boule(0.031, 0.034, [0x7fb04a, 0x8fbf4a, 0x6aa548]) },
  cerisier: { pas: 0.15, f: boule(0.031, 0.032, [0xf0a8c4, 0xf6c0d4, 0x8fbf4a], 1, true) },
  fruitier: { pas: 0.13, f: (g, v) => { boule(0.03, 0.026, [0x6fa040, 0x7fae4a, 0x86b04a])(g, v); for (const a of [0.4, 2.5, 4.6]) g.ball(0.0055, [0xd8433a, 0xf2a03a, 0xd8433a][v], { x: Math.cos(a) * 0.026, y: 0.046, z: Math.sin(a) * 0.026 }); } },
  peuplier: { pas: 0.12, f: (g, v) => { g.cyl(0.005, 0.007, 0.03, 5, TRONC); const [c, k] = feuillage([0x6fa040, 0x7fae4a, 0x5f9438][v], v * 0.37, 0.2), r = 0.025 * Math.max(k, 0.55); g.cyl(r, r * 0.55, 0.05, 7, c, { y: 0.018 }); g.cone(r, 0.085, 7, c, { y: 0.068 }); } },
  cypres: { pas: 0.12, f: (g, v) => { g.cyl(0.005, 0.006, 0.016, 5, TRONC); g.cone(0.021, 0.13, 7, [0x3e6a34, 0x4a7a3c, 0x44703a][v], { y: 0.012 }); } },
  sapin: { pas: 0.13, f: (g, v) => { g.cyl(0.005, 0.007, 0.02, 5, TRONC); for (const [r, y, h] of [[0.032, 0.016, 0.045], [0.025, 0.042, 0.04], [0.017, 0.066, 0.036]]) g.cone(r, h, 7, [0x3f7a44, 0x4c8a4a, 0x376b3e][v], { y }); } },
  palmier: { pas: 0.16, f: (g, v) => { const h = 0.085 + v * 0.012; g.cyl(0.0045, 0.007, h, 5, 0x9a7a52); for (let k = 0; k < 7; k++) { const a = k * 0.898 + v, x = Math.cos(a), z = Math.sin(a); g.seg([0, h, 0], [x * 0.024, h + 0.009, z * 0.024], 0.0055, 0x5fa046); g.seg([x * 0.024, h + 0.009, z * 0.024], [x * 0.044, h - 0.008, z * 0.044], 0.0045, 0x6fb04e); } } },
};
const PAR_QUARTIER = { agricole: 'platane', reserve: 'sapin', residentiel: 'cerisier', campus: 'cerisier', culte: 'cypres', parc: 'tilleul', hopital: 'tilleul', securite: 'tilleul', divertissement: 'tilleul', militaire: 'sapin', diplomatique: 'cypres',
  tourisme: 'palmier', port: 'palmier', dessalement: 'palmier', energie: 'peuplier', industrie: 'peuplier', dechets: 'peuplier', epuration: 'peuplier', aqueduc: 'peuplier', aerodrome: null, spatioport: null };
const FERMES = { vignoble: 'cypres', bio: 'fruitier', elevage: 'platane' };
/** L'essence d'un quartier (q : son genre, ep : son époque, specialite : celle d'une ferme) ; null : aucune (une piste d'avions). */
export const essenceDe = (q, ep, specialite) => (ep === 'romain' ? 'cypres' : (q === 'agricole' && FERMES[specialite]) || (q in PAR_QUARTIER ? PAR_QUARTIER[q] : 'platane'));
/** Le dessin d'un arbre, aux couleurs de la saison ; sa clé change avec elle. */
export const cleArbre = (nom, v) => `alignement_${nom}_${v}_${SAISON.v}`;
export const dessiner = (nom, v) => geoDe((g) => ESSENCES[nom].f(g, v));

/** Ce qui occupe le sol d'un quartier (parts : [{ geo, masque }]) → (x, z, rues) → la place est-elle libre quand ces rues y entrent ? */
export function occupation(parts) {
  const O = new Uint32Array(N * N).fill(0x7fffffff);
  for (const { geo, masque = 0 } of parts) {
    const P = geo.attributes.position, C = geo.attributes.color, I = geo.index, n = I ? I.count : P.count;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2], h = Math.max(P.getY(a), P.getY(b), P.getY(c)); if (h < 0.02) continue;
      if (h < 0.042 && (!C || !(C.getZ(a) > 0.2 && C.getZ(a) > C.getX(a) * 1.8) && Math.max(C.getX(a), C.getY(a), C.getZ(a)) > 0.075)) continue; // (le sol, sauf l'eau et l'enrobé)
      const X = [P.getX(a), P.getX(b), P.getX(c)], Z = [P.getZ(a), P.getZ(b), P.getZ(c)], k = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + 1) / PAS)));
      const aire = (X[1] - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (Z[1] - Z[0]), x1 = k(Math.max(...X)), z1 = k(Math.max(...Z));
      for (let z = k(Math.min(...Z)); z <= z1; z++) for (let x = k(Math.min(...X)); x <= x1; x++) {
        if (Math.abs(aire) > 0.002) { const px = (x + 0.5) * PAS - 1, pz = (z + 0.5) * PAS - 1; if ([0, 1, 2].some((i) => { const j = (i + 1) % 3, ex = X[j] - X[i], ez = Z[j] - Z[i]; return ((px - X[i]) * ez - (pz - Z[i]) * ex) * Math.sign(aire) > PAS * Math.hypot(ex, ez); })) continue; }
        O[z * N + x] &= masque;
      }
    }
  }
  return (x, z, rues) => { const c = Math.floor((z + 1) / PAS) * N + Math.floor((x + 1) / PAS); return !!(O[c] & (rues | TOUJOURS)); };
}

const loin = ([x, z], pts) => { let d = 9; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], u = pts[i][0] - a, w = pts[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * w) / (u * u + w * w || 1))); d = Math.min(d, Math.hypot(x - a - u * t, z - b - w * t)); } return d; };
const COTES = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]);
/** Les places des arbres le long des voies ([{ pts, demi }], repère de la case) : à écart régulier des deux côtés, jamais sur une autre voie, seulement là où libre(x, z) le dit. (nu : un parking, sans arbres ; ecart : au bord de la voie) */
export function planter(voies, nom, libre) {
  const pas = ESSENCES[nom].pas, out = [];
  for (const { pts, demi, nu, ecart = 0.026 } of voies) if (!nu) for (const s of [1, -1]) {
    let reste = pas * (s > 0 ? 0.5 : 0.25);
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1], u = pts[i][0] - a, w = pts[i][1] - b, l = Math.hypot(u, w); let d = reste;
      for (; d < l; d += pas) {
        const p = [a + u * d / l - w / l * s * (demi + ecart), b + w * d / l + u / l * s * (demi + ecart)];
        if (COTES.some(([x, z]) => p[0] * x + p[1] * z > 0.838) || voies.some((v) => loin(p, v.pts) < v.demi + 0.011) || out.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.062)) continue;
        if ([[0, 0], [0.012, 0], [-0.012, 0], [0, 0.012], [0, -0.012]].every(([x, z]) => libre(p[0] + x, p[1] + z))) out.push(p);
      }
      reste = d - l;
    }
  }
  return out;
}

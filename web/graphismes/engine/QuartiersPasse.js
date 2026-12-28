// ─────────────────────────────────────────────────────────────
//  Les quartiers des époques passées, au même dessin que les modernes (Quartiers.js, mode dense) : pas de contour, un sol qui se fond dans la
//  carte, le grand sujet du quartier au milieu, une rue en anneau autour, des rues vers les côtés reliés, et tout le reste de la case en
//  îlots serrés dont les façades sont celles de l'époque. Les centres-villes ont leur muraille, percée d'une porte là où passe une rue.
//  construirePasse(q, s, ep, rng, niveau, liens) ; s, une ligne de QUARTIERS :
//    c : le grand sujet (clé de modeleDe, ou 'd:decor'), rc : son rayon ; coins : jusqu'à six autres sujets, dans l'ordre où ils arrivent avec les niveaux ;
//    p : [[clé, x, z, échelle, rot]] à la main, à la place de c (rues en étoile depuis j) ; d : décors ; mur : la muraille ; g : le genre d'îlots ; sol : 'pave', 'terre' ou 'herbe'.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { nouveauModele as M, geoDe, tour6, det } from './models.js';
import { demiLargeurRoute } from './Buildings.js';
import { KIT } from './Empire.js';
import { ARMES, arme, joindre } from './Armes.js';
import { SAISON } from './shared.js';
import { DECORS_INDE, dome, chhatri } from './QuartiersInde.js';
import { DECORS_ORIENT } from './QuartiersOrient.js';
import { Y0, palDe, incruster, modeleDe, arbre, rue, circulation, anime, taille, soldatDe, garnirRue, rueDe, emprise, densifier, repere, DECOR, ZONES } from './Quartiers.js';

const BORD = 0.866, C30 = Math.cos(Math.PI / 6), PI3 = Math.PI / 3;
const choix = (rng, l) => l[Math.floor(rng() * l.length)];

// ── Les époques : murs, toits, bois, hauteur des maisons ──────
const STY = {
  gaulois: { murs: [0xe0d0b0, 0xd2bd92, 0xcdb48a], toits: [0xc9a85a, 0xb8964a, 0xd4b468], bois: 0x6a4a2e, pierre: 0x9a948a, h: [0.034, 0.01], volet: null, accent: [0xc8402f, 0x3a6a8a, 0xe2b84a, 0x4a7a3a] },
  romain: { murs: [0xf4ecd8, 0xf0dcb8, 0xe8c8a0, 0xf8f2e4, 0xd98a68], toits: [0xc4593a, 0xb8553a, 0xcf6a45], bois: 0x7a5236, pierre: 0xe8e0cc, h: [0.05, 0.03], volet: null, accent: [0xc8402f, 0xe2b84a, 0x8a3a6a, 0xf4ecd8] },
  lumieres: { murs: [0xf6eedb, 0xf2d8a8, 0xf0c8b0, 0xe6dcc0, 0xd8dcd0, 0xf4e2b8], toits: [0xc4573c, 0xb8603c, 0xd06a44, 0x6a7078], bois: 0x5b3a1e, pierre: 0xd8ceb8, h: [0.056, 0.022], volet: [0x7a95b0, 0x6f8f6a, 0x8a3a2a, 0xe8e2d8], accent: [0xc0403a, 0x2f5fa8, 0xe2b84a, 0x3f7a4a] },
  empire: { murs: [0xf2ead6, 0xeadfc4, 0xe6dcc8, 0xf4efe2], toits: [0x5a6472, 0x66707c, 0x505a68], bois: 0x5b3a1e, pierre: 0xe2dac6, h: [0.064, 0.024], volet: [0x9aa8b8, 0xd8dcd8, 0x7a8a90], accent: [0x2f4a8a, 0xc0403a, 0xe2b84a, 0xf4f0e6] },
  industrie: { murs: [0xb7634a, 0xa8553c, 0xc07a5a, 0xcfa888, 0xd8cdb4], toits: [0x58606c, 0x4f5560, 0x6b6470], bois: 0x4a3a2e, pierre: 0xc8bca8, h: [0.066, 0.028], volet: null, accent: [0x2a5a4a, 0x7a2a2a, 0x2a3f7a, 0xd8a040] },
  inde: { murs: [0xf2e4c8, 0xecd0a4, 0xe8b890, 0xf6efe0, 0xdc9a74, 0xf0dcc0], toits: [0xb8553c, 0xc06a48, 0xa84a34], bois: 0x6a4226, pierre: 0xd8b48c, h: [0.05, 0.02], volet: [0x2f7f8a, 0x7a3a2a, 0x3a7a4a], accent: [0xd8367a, 0xf08a24, 0x2f8fa8, 0xe8c030] },
  ottoman: { murs: [0xf2e8d4, 0xb8604a, 0xd8a070, 0xe8dcc0, 0xa8b0a0, 0xc88a5a], toits: [0xb8553a, 0xc4633f, 0xa84c34], bois: 0x5a3822, pierre: 0xe0d6c0, h: [0.056, 0.02], volet: [0x6a4226, 0xf2e8d4, 0x4a6a5a], accent: [0xb8302a, 0x2f6f9a, 0xe0a030, 0x3a8a5a] },
  maghreb: { murs: [0xf8f4ea, 0xf4ecd8, 0xf0e2c0, 0xf8f4ea, 0xe2bc8c, 0xd8ac78], toits: [0x2f8a6a], bois: 0x5a3822, pierre: 0xe8dcc0, h: [0.046, 0.018], volet: [0x2f6f9a, 0x2f8a6a], accent: [0xb8302a, 0x2f6f9a, 0xe0a030, 0x3a8a5a] },
};
const PLATS = new Set(['inde', 'maghreb']), TUILES = new Set(['lumieres', 'ottoman']); // (les styles à terrasses ; ceux dont les beaux toits sont de tuiles)
const sty = (ep) => STY[ep] || STY.lumieres;
const SOLS = {
  pave: { gaulois: 0x9f9a66, romain: 0xcfc3a6, lumieres: 0xb9ad94, empire: 0xc0b6a0, industrie: 0xa59c8e, inde: 0xcdb48a, ottoman: 0xbfb294, maghreb: 0xd6c094 },
  terre: { gaulois: 0x98955c, romain: 0xc8b288, lumieres: 0xb8a276, empire: 0xb8a880, industrie: 0x94866f, inde: 0xc8a878, ottoman: 0xb8a680, maghreb: 0xd4b888 },
  herbe: { gaulois: 0x93ad58, romain: 0xa3b264, lumieres: 0x94b45c, empire: 0x94b45c, industrie: 0x8dac5a, inde: 0xa8b060, ottoman: 0x9cb05c, maghreb: 0xb8b068 },
};
const PAVES = { gaulois: 0x8b8452, romain: 0xe0d6c0, lumieres: 0xcbbfa6, empire: 0xd4cab4, industrie: 0xb4aa9a, inde: 0xdcc49a, ottoman: 0xccc2a8, maghreb: 0xe0cca4 }; // (le seuil des maisons)

// ── Morceaux ──────────────────────────────────────────────────
/** Un toit en croupe (k : ce qui reste du sommet) : pavillons, mansardes (k grand). */
const croupe = (g, T, w, d, h, k, c, lx, lz, y) => { const p = T(lx, lz, y); g.add(new THREE.CylinderGeometry(k, 1, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2, 0), c, { ...p, sx: w / Math.SQRT2, sz: d / Math.SQRT2 }); };
/** Le devant et le derrière d'une boîte, sans ses autres faces, noyées dans le mur (fenêtres, volets) : quatre triangles au lieu de douze. */
const plaques = (g, w, h, d, c, t) => { const x = w / 2, z = d / 2; g.tris(new Float32Array([-x, 0, z, x, 0, z, x, h, z, -x, 0, z, x, h, z, -x, h, z, x, 0, -z, -x, 0, -z, -x, h, -z, x, 0, -z, -x, h, -z, x, h, -z]), c, t); };
/** Un corps de bâtiment : murs, fenêtres (des plaques devant et derrière), porte, toit ; o : { mur, toit, forme, et, lx, lz, porte, chem, lucarne }. */
function corps(m, T, w, d, h, ep, rng, o = {}) {
  const S = sty(ep), lx = o.lx || 0, lz = o.lz || 0, y0 = o.y || 0, mur = o.mur ?? choix(rng, S.murs), toit = o.toit ?? choix(rng, S.toits), forme = PLATS.has(ep) ? 'plat' : o.forme || 'pignon', et = o.et ?? Math.max(1, Math.round(h / 0.027)), nf = o.nf ?? Math.max(1, Math.round(w / 0.03));
  m.body.box(w, h, d, mur, T(lx, lz, y0));
  const a = det(m, 1).body, b = det(m, 2).body, rez = o.boutique || o.porte === false ? 1 : 0;
  if (o.fen !== false) for (let e = o.boutique ? 1 : 0; e < et; e++) for (let k = 0; k < nf; k++) {
    if (e === 0 && !rez && nf > 1 && k === nf >> 1) continue; // (la porte)
    const x = lx - w / 2 + (k + 0.5) * w / nf, y = y0 + (e + 0.32) * h / et, H = h / et * 0.46;
    plaques(m.win, 0.009, H, d + 0.003, 0xffe2a8, T(x, lz, y)); a.box(0.014, 0.003, d + 0.008, 0xf0eadc, T(x, lz, y - 0.003));
    if (S.volet) for (const s of [-1, 1]) plaques(b, 0.0045, H, d + 0.006, S.volet[Math.floor(w * 997) % S.volet.length], T(x + s * 0.0075, lz, y));
  }
  if (o.porte !== false && !o.boutique) { m.body.box(0.011, Math.min(0.022, h * 0.6), 0.004, S.bois, T(lx + (nf > 1 ? (((nf >> 1) + 0.5) / nf - 0.5) * w : w * 0.24), lz + d / 2 + 0.001, y0)); }
  if (o.colomb) { for (let k = 0; k <= 2; k++) m.body.box(0.003, h, d + 0.003, S.bois, T(lx + (k / 2 - 0.5) * (w - 0.007), lz, y0)); for (let e = 1; e <= et; e++) m.body.box(w + 0.002, 0.003, d + 0.003, S.bois, T(lx, lz, y0 + e * h / et - 0.003)); }
  let top = y0 + h;
  if (forme === 'croupe') { const H = o.ht ?? d * 0.36; croupe(m.body, T, w + 0.01, d + 0.01, H, 0.15, toit, lx, lz, top); top += H; }
  else if (forme === 'mansarde') { croupe(m.body, T, w + 0.008, d + 0.008, 0.022, 0.8, toit, lx, lz, top); croupe(m.body, T, w * 0.8 + 0.006, d * 0.8 + 0.006, 0.014, 0.3, toit, lx, lz, top + 0.022); for (let k = 0; k < nf; k++) { const x = lx - w / 2 + (k + 0.5) * w / nf; plaques(m.win, 0.008, 0.012, d * 0.93, 0xffe2a8, T(x, lz, top + 0.004)); a.box(0.013, 0.003, d * 0.97, 0xe8e2d4, T(x, lz, top + 0.016)); } top += 0.036; }
  else if (forme === 'plat') { m.body.box(w + 0.006, 0.006, d + 0.006, S.pierre, T(lx, lz, top)); top += 0.006;
    if (PLATS.has(ep)) { const r = rng(), p = T(lx - w * 0.2, lz - d * 0.18, top); plaques(m.body, w + 0.004, 0.007, d + 0.004, mur, T(lx, lz, top)); if (r < 0.5) m.body.box(w * 0.42, 0.02, d * 0.4, mur, p); else if (r < 0.62 && ep === 'inde') chhatri(m.body, p.x, p.z, p.y, 0.009, S.murs[3], toit); else if (r < 0.7) dome(m.body, p.x, p.z, p.y, Math.min(w, d) * 0.24, S.murs[3], 8); else if (r < 0.85) m.body.box(w * 0.5, 0.002, d * 0.34, choix(rng, S.accent), T(lx, lz, top + 0.001)); } } // (la terrasse : son garde-corps, une chambre haute, un kiosque, un dôme ou une étoffe qui sèche)
  else if (forme === 'rue') { const H = o.ht ?? w * 0.62, p = T(lx, lz, top); m.body.roof(d + 0.01, w + 0.003, H, toit, { ...p, ry: p.ry + Math.PI / 2 }); top += H; } // (le pignon sur la rue)
  else { const H = o.ht ?? d * 0.42; m.body.roof(w + 0.006, d + 0.012, H, toit, T(lx, lz, top)); if (o.lucarne) { const q = T(lx, lz + d * 0.3, top + H * 0.12); m.body.box(0.014, H * 0.42, d * 0.26, mur, q); m.body.roof(d * 0.3, 0.018, 0.008, toit, { ...q, y: q.y + H * 0.42, ry: q.ry + Math.PI / 2 }); plaques(m.win, 0.007, H * 0.24, d * 0.26 + 0.003, 0xffe2a8, { ...q, y: q.y + H * 0.1 }); } top += H; }
  for (let k = 0; k < (PLATS.has(ep) ? 0 : o.chem || 0); k++) { const x = lx + (k ? -1 : 1) * w * 0.32; m.body.box(0.01, 0.026, 0.012, ep === 'industrie' ? 0x8a4634 : 0xa8785e, T(x, lz - d * 0.12, top - 0.016)); a.box(0.013, 0.003, 0.015, 0x6a4a3a, T(x, lz - d * 0.12, top + 0.009)); if (o.fume && !k) { const p = T(x, lz - d * 0.12, top + 0.02); m.emitters.push({ x: p.x, y: p.y, z: p.z, type: 'smoke_q', rate: 0.25 }); } }
  return top;
}
/** Une maison ronde gauloise. */
function hutte(m, T, r, rng, lx = 0, lz = 0) { const S = STY.gaulois, p = T(lx, lz), h = 0.024 + rng() * 0.006; m.body.cyl(r * 0.86, r * 0.9, h, 9, choix(rng, S.murs), p); m.body.cone(r * 1.22, r * 1.35, 9, choix(rng, S.toits), { ...p, y: p.y + h - 0.004 }); m.body.box(0.013, 0.02, 0.004, S.bois, T(lx, lz + r * 0.9)); det(m, 1).body.cone(r * 0.4, r * 0.4, 7, 0x8a7240, { ...p, y: p.y + h + r * 1.02 }); }
/** Une maison longue gauloise : murs de torchis, grand toit de chaume jusqu'aux épaules, faîtage croisé. */
function longue(m, T, w, d, rng, lx = 0, lz = 0, k = 1) {
  const S = STY.gaulois, h = 0.026 * k, H = d * 0.78, t = choix(rng, S.toits); m.body.box(w * 0.92, h, d * 0.8, choix(rng, S.murs), T(lx, lz)); m.body.roof(w + 0.008, d * 1.14, H, t, T(lx, lz, h - 0.006));
  for (const s of [-1, 1]) { const x = lx + s * (w / 2 + 0.002); det(m, 1).body.box(0.004, 0.02, 0.004, S.bois, { ...T(x, lz, h + H - 0.012) }); m.body.box(0.004, h + H * 0.75, 0.005, S.bois, T(lx + s * w * 0.462, lz)); }
  m.body.box(w * 0.98, 0.005, 0.01, 0x8a7240, T(lx, lz, h + H - 0.009)); m.body.box(0.015, h * 0.85, 0.004, S.bois, T(lx + w * 0.12, lz + d * 0.4 + 0.001)); plaques(m.win, 0.01, 0.008, d * 0.8 + 0.003, 0xffb860, T(lx - w * 0.2, lz, h * 0.45));
  return h + H;
}
/** Une domus : quatre ailes de tuiles autour d'un atrium et de son bassin. */
function domus(m, T, w, d, rng) {
  const S = STY.romain, h = 0.03 + rng() * 0.008, e = Math.min(w, d) * 0.3, mur = choix(rng, S.murs), t = choix(rng, S.toits);
  m.body.box(w, 0.004, d, 0xe6dcc6, T()); m.body.box(w * 0.22, 0.004, d * 0.22, 0x4f9fc0, T(0, 0, 0.003));
  for (const s of [-1, 1]) { m.body.box(w, h, e, mur, T(0, s * (d - e) / 2)); m.body.roof(w + 0.008, e + 0.01, 0.014, t, T(0, s * (d - e) / 2, h)); const p = T(s * (w - e) / 2, 0); m.body.box(e, h - 0.002, d - e * 1.6, mur, p); m.body.roof(d - e * 1.1, e + 0.008, 0.013, t, { ...p, y: p.y + h - 0.002, ry: p.ry + Math.PI / 2 }); }
  m.body.box(0.015, 0.021, 0.004, S.bois, T(0, d / 2 + 0.001)); for (const s of [-1, 1]) { m.body.box(0.005, 0.024, 0.005, 0xf8f2e4, T(s * 0.013, d / 2 + 0.004)); det(m, 1).body.cyl(0.003, 0.003, h, 5, 0xf8f2e4, T(s * w * 0.13, d * 0.13)); }
  plaques(m.win, w * 0.6, 0.007, d + 0.003, 0xffe2a8, T(0, 0, h * 0.62));
}
/** Une insula : des boutiques sous des arcades, deux à quatre étages, balcons de bois, toit de tuiles bas. */
function insula(m, T, w, d, h, rng) {
  const S = STY.romain, top = corps(m, T, w, d, h, 'romain', rng, { porte: false, et: Math.max(2, Math.round(h / 0.026)), forme: 'croupe', ht: 0.02 });
  const n = Math.max(2, Math.round(w / 0.034)); for (let k = 0; k < n; k++) m.body.box(w / n * 0.62, 0.018, d + 0.004, 0x6a4a3a, T(-w / 2 + (k + 0.5) * w / n, 0));
  m.body.box(w + 0.006, 0.004, d + 0.006, S.pierre, T(0, 0, 0.022)); if (h > 0.07) m.body.box(w * 0.6, 0.004, d + 0.022, S.bois, T(0, 0, h * 0.62)); return top;
}
/** Deux à trois maisons mitoyennes, toutes différentes ; boutique : devanture, store et enseigne au rez-de-chaussée. */
function rangee(m, T, w, d, h, ep, rng, boutique) {
  const S = sty(ep), n = Math.max(1, Math.round(w / (ep === 'empire' ? 0.066 : 0.052)));
  for (let i = 0; i < n; i++) {
    const W = w / n, lx = -w / 2 + (i + 0.5) * W, H = h * (0.85 + rng() * 0.3), D = d * (0.82 + rng() * 0.16), r = rng(), lz = (d - D) / 2;
    const forme = ep === 'empire' ? (r < 0.55 ? 'mansarde' : 'croupe') : ep === 'industrie' ? (r < 0.25 ? 'rue' : 'pignon') : r < 0.35 ? 'rue' : r < 0.5 ? 'croupe' : 'pignon';
    corps(m, T, W - 0.0015, D, H, ep, rng, { lx, lz, forme, ht: ep === 'industrie' && forme === 'pignon' ? D * 0.3 : undefined, nf: W > 0.045 ? 2 : 1, chem: ep === 'industrie' ? 2 : rng() < 0.75 ? 1 : 0, fume: rng() < 0.08, lucarne: forme === 'pignon' && rng() < 0.55, colomb: TUILES.has(ep) && rng() < 0.3, boutique });
    if (boutique) devanture(m, T, W - 0.004, lx, d / 2, S, rng);
  }
}
/** Une devanture : la vitrine, le store rayé, l'enseigne qui pend. */
function devanture(m, T, w, lx, z, S, rng) {
  const c = choix(rng, S.accent), n = 4; m.body.box(w, 0.02, 0.004, S.bois, T(lx, z)); plaques(m.win, w * 0.8, 0.014, 0.006, 0xffe2a8, T(lx, z, 0.003));
  for (let k = 0; k < n; k++) { const p = T(lx - w / 2 + (k + 0.5) * w / n, z + 0.01, 0.019); m.body.box(w / n, 0.002, 0.022, k % 2 ? 0xf6f0e2 : c, { x: p.x, y: p.y, z: p.z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, p.ry, 0, 'YXZ')) }); }
  if (rng() < 0.5) { m.body.box(0.002, 0.002, 0.016, 0x2f3038, T(lx + w * 0.4, z + 0.008, 0.036)); m.body.box(0.002, 0.011, 0.011, c, T(lx + w * 0.4, z + 0.012, 0.024)); }
}
/** Une halle ouverte : poteaux et grand toit, des étals dessous. */
function halle(m, T, w, d, ep, rng) {
  const S = sty(ep), h = 0.034, H = d * 0.4; for (const a of [-1, 0, 1]) for (const b of [-1, 1]) m.body.box(0.006, h, 0.006, ep === 'romain' ? S.pierre : S.bois, T(a * w * 0.42, b * d * 0.36));
  croupe(m.body, T, w, d * 0.95, H, 0.3, choix(rng, S.toits), 0, 0, h); for (let k = 0; k < 4; k++) { const x = ((k % 2) - 0.5) * w * 0.44, z = ((k >> 1) - 0.5) * d * 0.34; m.body.box(w * 0.26, 0.011, d * 0.18, S.bois, T(x, z)); m.body.box(w * 0.24, 0.005, d * 0.15, choix(rng, [0xe2504a, 0xf2c94c, 0x7fb23c, 0xe98a5a, 0xd8c9a0]), T(x, z, 0.011)); }
}
/** Ce qui traîne devant un atelier, un quai, une boutique : tonneaux, caisses, sacs, bois ou charbon. */
function fatras(m, T, w, z, ep, rng, n = 3, noir = false) {
  for (let k = 0; k < n; k++) { const x = (rng() - 0.5) * w * 0.8, r = rng(), p = T(x, z + (rng() - 0.5) * 0.012);
    if (r < 0.4) { m.body.cyl(0.0065, 0.0065, 0.016, 7, 0x8a5a32, p); det(m, 1).body.cyl(0.0072, 0.0072, 0.002, 7, 0x3d3a44, { ...p, y: p.y + 0.01 }); } else if (r < 0.7) m.body.box(0.014, 0.012, 0.014, r < 0.55 ? 0xb08a5a : 0x9a6a42, p);
    else if (noir) m.body.cone(0.014, 0.012, 6, 0x2e2a28, p); else for (let i = 0; i < 2; i++) m.body.box(0.026, 0.005, 0.012, 0x9a6a3e, { ...p, y: p.y + i * 0.005 }); }
}
/** Un grand bâtiment public : pierre, pilastres, avant-corps à fronton, toit en croupe ; ou en U autour d'une cour. */
function noble(m, T, w, d, h, ep, rng) {
  const S = sty(ep);
  if (ep === 'gaulois') { longue(m, T, w * 0.94, d * 0.62, rng, 0, -d * 0.1, 1.25); for (const s of [-1, 1]) { m.body.box(0.005, 0.062, 0.005, S.bois, T(s * w * 0.4, d * 0.38)); m.body.box(0.018, 0.024, 0.002, choix(rng, S.accent), T(s * w * 0.4 + 0.01, d * 0.38, 0.036)); } return; }
  if (ep === 'romain') { // un portique devant une salle à fronton
    const H = 0.05 + rng() * 0.014, t = choix(rng, S.toits); m.body.box(w, 0.008, d, S.pierre, T()); m.body.box(w * 0.86, H, d * 0.66, choix(rng, [0xf4ecd8, 0xf8f2e4, 0xf0dcb8]), T(0, -d * 0.13, 0.008));
    for (let k = 0; k < 5; k++) m.body.cyl(0.0042, 0.005, H, 6, 0xfaf4e6, T(-w * 0.4 + k * w * 0.2, d * 0.38, 0.008)); m.body.box(w * 0.94, 0.007, d * 0.94, S.pierre, T(0, 0, 0.008 + H)); const p = T(0, 0, 0.015 + H); m.body.roof(d + 0.004, w * 0.98, 0.034, t, { ...p, ry: p.ry + Math.PI / 2 }); plaques(m.win, w * 0.6, H * 0.4, 0.004, 0xffe2a8, T(0, d * 0.2 + 0.001, 0.014)); return;
  }
  const H = h * 1.05, mur = ep === 'industrie' ? choix(rng, [0xb7634a, 0xe0d4ba]) : choix(rng, [0xf4ecd8, 0xefe4cc, 0xf6eedb]), toit = PLATS.has(ep) ? choix(rng, sty(ep).toits) : TUILES.has(ep) && rng() < 0.4 ? 0xc4573c : choix(rng, [0x5a6472, 0x66707c]), forme = ep === 'empire' || rng() < 0.4 ? 'mansarde' : 'croupe';
  if (rng() < 0.4) { const e = w * 0.27; corps(m, T, w, d * 0.42, H, ep, rng, { mur, toit, forme, lz: -d * 0.27, chem: 2 }); for (const s of [-1, 1]) corps(m, T, e, d * 0.5, H * 0.8, ep, rng, { mur, toit, forme: 'croupe', lx: s * (w - e) / 2, lz: d * 0.2, nf: 1, porte: false }); m.body.box(w - 2 * e, 0.003, d * 0.5, 0x86a85a, T(0, d * 0.2)); m.body.cyl(0.011, 0.012, 0.008, 8, S.pierre, T(0, d * 0.2)); m.body.cyl(0.009, 0.009, 0.002, 8, 0x4f98c0, T(0, d * 0.2, 0.0075)); return; } // (l'hôtel et ses deux ailes)
  corps(m, T, w * 0.96, d * 0.74, H, ep, rng, { mur, toit, forme, lz: -d * 0.08, chem: 2, porte: false });
  m.body.box(w * 0.34, H + 0.004, 0.02, 0xf8f2e4, T(0, d * 0.29)); { const p = T(0, d * 0.29, H + 0.004); m.body.roof(0.03, w * 0.38, 0.018, toit, { ...p, ry: p.ry + Math.PI / 2 }); } m.body.box(0.014, 0.026, 0.004, S.bois, T(0, d * 0.29 + 0.011)); for (const s of [-1, 1]) plaques(m.win, 0.009, H * 0.24, 0.023, 0xffe2a8, T(s * w * 0.1, d * 0.29, H * 0.58));
  for (const s of [-1, -0.5, 0.5, 1]) det(m, 1).body.box(0.005, H, d * 0.75, 0xfaf4e6, T(s * w * 0.46, -d * 0.08)); m.body.box(w * 0.98, 0.004, d * 0.77, 0xfaf4e6, T(0, -d * 0.08, H - 0.004));
}
/** Un atelier : longue halle, grandes portes, cheminée ou four qui fume, matériaux devant. */
function atelier(m, T, w, d, h, ep, rng) {
  const S = sty(ep), fume = (p, y, r = 0.5) => m.emitters.push({ x: p.x, y: p.y + y, z: p.z, type: 'smoke_q', rate: r });
  if (ep === 'gaulois') { if (rng() < 0.4) { const p = T(-w * 0.22, -d * 0.1); m.body.cone(0.032, 0.05, 8, 0xa8644a, p); m.body.cyl(0.009, 0.011, 0.012, 7, 0x6a3a2a, { ...p, y: p.y + 0.042 }); fume(p, 0.06, 0.4); longue(m, T, w * 0.42, d * 0.5, rng, w * 0.26, 0); } else longue(m, T, w * 0.9, d * 0.56, rng, 0, -d * 0.12); fatras(m, T, w, d * 0.34, ep, rng, 5); return; }
  if (ep === 'romain' && rng() < 0.16) { for (const s of [-1, 1]) { const p = T(s * w * 0.24, -d * 0.05); m.body.cyl(0.03, 0.034, 0.028, 10, 0xb8704a, p); m.body.ball(0.03, 0xa8603e, { ...p, y: p.y + 0.028, sy: 0.75 }, 1); m.body.box(0.014, 0.016, 0.006, 0x3a2a22, T(s * w * 0.24, -d * 0.05 + 0.032)); fume(p, 0.06, 0.4); } fatras(m, T, w, d * 0.4, ep, rng, 5); return; } // (les fours du tuilier)
  const H = ep === 'industrie' ? 0.05 + h * 0.25 : 0.036 + h * 0.12, D = d * 0.72, lz = -d * 0.12, mur = ep === 'industrie' ? choix(rng, [0xa8553c, 0xb7634a]) : choix(rng, S.murs);
  if (ep === 'industrie' && rng() < 0.55) { m.body.box(w, H, D, mur, T(0, lz)); for (let i = 0; i < 3; i++) { const x = -w / 2 + (i + 0.5) * w / 3, p = T(x, lz, H); m.body.roof(D + 0.004, w / 3, 0.022, choix(rng, S.toits), { ...p, ry: p.ry + Math.PI / 2 }); } plaques(m.win, w * 0.86, H * 0.34, D + 0.003, 0xffe2a8, T(0, lz, H * 0.45)); for (let k = 0; k <= 6; k++) m.body.box(0.004, H * 0.4, D + 0.005, mur, T(-w * 0.43 + k * w * 0.143, lz, H * 0.42)); }
  else corps(m, T, w, D, H, ep, rng, { lz, mur, et: ep === 'industrie' ? 2 : 1, porte: false, ht: D * 0.34 });
  m.body.box(0.026, 0.026, 0.004, S.bois, T(w * 0.2, lz + D / 2 + 0.001)); det(m, 1).body.box(0.03, 0.003, 0.008, S.pierre, T(w * 0.2, lz + D / 2 + 0.002, 0.026));
  if (rng() < (ep === 'industrie' ? 0.7 : 0.4)) { const p = T(-w * 0.34, lz - D * 0.2), k = ep === 'industrie' ? 0.17 : 0.09; m.body.cyl(0.0065, 0.011, k, 7, 0x8f4a36, p); m.body.cyl(0.008, 0.008, 0.005, 7, 0x5a2e22, { ...p, y: p.y + k - 0.004 }); fume(p, k + 0.01, ep === 'industrie' ? 0.8 : 0.35); }
  fatras(m, T, w, d * 0.36, ep, rng, 5, ep !== 'romain');
}
/** Des rangs de tentes (fanion devant), ou un casernement. */
function casernement(m, T, w, d, h, ep, rng) {
  const S = sty(ep);
  if (rng() < 0.5) { m.body.box(w, 0.003, d, 0xa8986a, T()); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const p = T((i - 1) * w * 0.31, (j - 0.5) * d * 0.46, 0.002), c = ep === 'gaulois' ? 0xb08a5e : ep === 'romain' ? 0xc8a478 : 0xf0e8d4; m.body.roof(d * 0.34, w * 0.2, 0.026, c, { ...p, ry: p.ry + Math.PI / 2 }); m.body.box(0.008, 0.012, 0.002, 0x3a2e24, T((i - 1) * w * 0.31, (j - 0.5) * d * 0.46 + d * 0.171, 0.002)); } m.body.box(0.002, 0.045, 0.002, S.bois, T(w * 0.44, d * 0.42)); m.body.box(0.014, 0.01, 0.002, S.accent[0], T(w * 0.44 + 0.007, d * 0.42, 0.034)); return; }
  if (ep === 'gaulois') return void longue(m, T, w * 0.94, d * 0.6, rng);
  corps(m, T, w, d * 0.6, ep === 'romain' ? 0.034 : h * 0.8, ep, rng, { lz: -d * 0.14, mur: ep === 'romain' ? 0xf0dcb8 : ep === 'industrie' ? 0xb7634a : 0xefe4cc, toit: ep === 'romain' ? 0xc4593a : 0x5a6472, chem: ep === 'romain' ? 0 : 2 });
  for (let k = 0; k < 4; k++) { const x = -w * 0.3 + k * w * 0.2; m.body.box(0.002, 0.02, 0.002, S.bois, T(x, d * 0.32)); m.body.box(0.002, 0.018, 0.002, S.bois, T(x + 0.006, d * 0.33)); } // (les armes en faisceaux)
}
/** Des écuries : long bâtiment bas à portes, foin, abreuvoir, chevaux au pré. */
function ecuries(m, T, w, d, h, ep, rng) {
  const S = sty(ep), D = d * 0.44, lz = -d * 0.26; m.body.box(w, 0.003, d, 0xa89a6c, T()); corps(m, T, w, D, 0.034, ep, rng, { lz, fen: false, porte: false, lucarne: true });
  for (let k = 0; k < 4; k++) m.body.box(0.012, 0.02, 0.004, k % 2 ? S.bois : 0x7a4a2a, T(-w * 0.36 + k * w * 0.24, lz + D / 2 + 0.001)); const p = T(w * 0.36, d * 0.2); m.body.cone(0.018, 0.026, 8, 0xd8b850, p); m.body.box(w * 0.3, 0.008, 0.012, S.pierre, T(-w * 0.28, d * 0.12)); m.body.box(w * 0.27, 0.002, 0.008, 0x4f98c0, T(-w * 0.28, d * 0.12, 0.0075));
  for (let k = 0; k < 2; k++) { const x = -w * 0.18 + k * w * 0.28, z = d * 0.3, c = choix(rng, [0x7a5236, 0x4a3426, 0xe8e0d0, 0x9a6a42]); m.body.box(0.02, 0.008, 0.007, c, T(x, z, 0.009)); m.body.box(0.005, 0.012, 0.005, c, T(x + 0.011, z, 0.014)); for (const s of [-1, 1]) m.body.box(0.002, 0.01, 0.005, c, T(x + s * 0.007, z)); }
  for (const s of [-1, 1]) m.body.box(0.003, 0.01, d * 0.5, S.bois, T(s * w * 0.49, d * 0.22)); m.body.box(w, 0.003, 0.003, S.bois, T(0, d * 0.47, 0.009));
}
/** Un pavillon de plaisance : toit pointu, tonnelle, tables ou petit bassin, sous les arbres. */
function guinguette(m, T, w, d, h, ep, rng) {
  const S = sty(ep), c = choix(rng, S.accent); m.body.box(w, 0.003, d, 0x8fb458, T());
  if (ep === 'gaulois') hutte(m, T, 0.032, rng, -w * 0.18, -d * 0.12); else { const H = 0.034 + rng() * 0.01; corps(m, T, w * 0.44, d * 0.44, H, ep, rng, { lx: -w * 0.2, lz: -d * 0.18, forme: 'croupe', ht: 0.032, toit: rng() < 0.5 ? c : undefined }); }
  for (let k = 0; k < 3; k++) { const x = w * (0.1 + (k % 2) * 0.24), z = d * (-0.25 + k * 0.25), p = T(x, z); m.body.cyl(0.0095, 0.004, 0.009, 7, S.bois, p); if (ep !== 'gaulois' && k !== 1) { m.body.cyl(0.0012, 0.0012, 0.03, 4, S.bois, p); m.body.cone(0.018, 0.009, 8, k ? 0xf4ecd8 : c, { ...p, y: p.y + 0.026 }); } }
  arbreT(m, T(-w * 0.32, d * 0.3), ep, rng, 0.9);
}
/** Des pavillons d'hôpital : enduits clairs, galerie, croix de bois ou de pierre, carrés de simples. */
function pavillon(m, T, w, d, h, ep, rng) {
  if (rng() < 0.35) { m.body.box(w, 0.003, d, 0xd8ccb0, T()); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = (i - 1) * w * 0.31, z = (j - 0.5) * d * 0.44; m.body.box(w * 0.25, 0.006, d * 0.34, 0x5f7f3a, T(x, z)); m.body.box(w * 0.19, 0.005, d * 0.24, choix(rng, [0x9ac04a, 0xb48ad0, 0xe8d05a, 0x7fae5a]), T(x, z, 0.006)); } return; }
  const H = h * 0.95, D = d * 0.62, lz = -d * 0.14; corps(m, T, w, D, H, ep, rng, { lz, mur: ep === 'industrie' && rng() < 0.4 ? 0xc07a5a : 0xf6f2e6, toit: TUILES.has(ep) ? 0xb8603c : 0x5a6472, forme: 'croupe', chem: 2 });
  for (let k = 0; k <= 5; k++) m.body.box(0.004, 0.02, 0.004, 0xf4ecd8, T(-w * 0.47 + k * w * 0.188, lz + D / 2 + 0.018)); m.body.box(w, 0.003, 0.024, 0xa8604a, T(0, lz + D / 2 + 0.011, 0.02));
  m.body.box(0.004, 0.024, 0.004, 0xd8c070, T(0, lz, H + D * 0.34)); m.body.box(0.014, 0.004, 0.004, 0xd8c070, T(0, lz, H + D * 0.34 + 0.013));
}
/** Le guet et les gardes-pompes : remises à grandes portes, tour à cloche, pompe à bras ou seaux. */
function remise(m, T, w, d, h, ep, rng) {
  const S = sty(ep), c = ep === 'gaulois' ? S.accent[0] : TUILES.has(ep) ? 0x9a3a2a : 0xb8322a;
  if (ep === 'gaulois') { longue(m, T, w * 0.7, d * 0.56, rng, w * 0.12, -d * 0.1); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.004, 0.09, 0.004, S.bois, T(-w * 0.34 + a * 0.012, b * 0.012)); m.body.box(0.034, 0.004, 0.034, S.bois, T(-w * 0.34, 0, 0.068)); m.body.cone(0.028, 0.026, 4, S.toits[0], T(-w * 0.34, 0, 0.09)); for (let k = 0; k < 4; k++) m.body.cyl(0.007, 0.007, 0.002, 8, S.accent[k], { ...T(-w * 0.02 + k * 0.02, d * 0.2, 0.012), rx: Math.PI / 2 }); return; }
  const D = d * 0.62, lz = -d * 0.14, H = 0.04 + h * 0.3; corps(m, T, w, D, H, ep, rng, { lz, porte: false, forme: 'croupe', chem: 1, toit: TUILES.has(ep) ? 0xc4573c : 0x5a6472 });
  for (let k = -1; k <= 1; k++) m.body.box(w * 0.2, 0.024, 0.004, c, T(k * w * 0.28, lz + D / 2 + 0.001)); m.body.box(0.02, H + 0.05, 0.02, S.pierre, T(-w * 0.36, lz)); croupe(m.body, T, 0.026, 0.026, 0.024, 0.05, 0x5a6472, -w * 0.36, lz, H + 0.05); m.body.box(0.008, 0.01, 0.022, 0xd8b040, T(-w * 0.36, lz, H + 0.034));
  m.body.box(0.034, 0.01, 0.014, c, T(w * 0.12, d * 0.34, 0.007)); m.body.box(0.05, 0.002, 0.003, 0xd8b040, T(w * 0.12, d * 0.34, 0.021)); for (const s of [-1, 1]) for (const z of [-1, 1]) m.body.cyl(0.007, 0.007, 0.002, 8, S.bois, { ...T(w * 0.12 + s * 0.012, d * 0.34 + z * 0.008, 0.007), rx: Math.PI / 2 });
}
/** Entrepôts de quai, barques tirées à terre, filets et tonneaux. */
function quai(m, T, w, d, h, ep, rng) {
  if (rng() < 0.35) { m.body.box(w, 0.003, d, 0xb0a07c, T()); for (const s of [-1, 1]) { const p = T(s * w * 0.24, -d * 0.08); m.body.ball(0.03, choix(rng, [0x7a4a2e, 0x3a6a8a, 0xa8553a]), { ...p, y: p.y + 0.004, sx: 0.42, sy: 0.4, sz: 1.2 }, 1); } for (let k = 0; k < 3; k++) m.body.box(0.002, 0.026, 0.002, 0x6a4a2e, T(-w * 0.3 + k * w * 0.3, d * 0.38)); m.body.box(w * 0.6, 0.014, 0.001, 0xb8a888, T(0, d * 0.38, 0.01)); return; }
  if (ep === 'gaulois') longue(m, T, w * 0.9, d * 0.56, rng, 0, -d * 0.12); else corps(m, T, w, d * 0.7, 0.05 + h * 0.3, ep, rng, { lz: -d * 0.12, et: 2, porte: false, forme: 'pignon', lucarne: ep !== 'romain' });
  fatras(m, T, w, d * 0.36, ep, rng, 6);
}
/** Bûchers, meules de charbonnier qui fument, et la cabane. */
function bois(m, T, w, d, h, ep, rng) {
  m.body.box(w, 0.003, d, 0xa08a62, T()); const r = rng();
  if (r < 0.4) for (const s of [-1, 1]) { const p = T(s * w * 0.24, 0); m.body.cone(0.032, 0.036, 9, s < 0 ? 0x5a4a38 : 0x3e342c, p); m.emitters.push({ x: p.x, y: p.y + 0.04, z: p.z, type: 'smoke_q', rate: 0.35 }); }
  else if (r < 0.75) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) m.body.box(w * 0.84 - k * 0.006, 0.009, 0.022, [0x9a6a3e, 0x8a5a32, 0xa87a4a][(i + k) % 3], T(0, (i - 1) * d * 0.3, 0.003 + k * 0.009));
  else { corps(m, T, w * 0.6, d * 0.5, 0.03, ep, rng, { chem: 1, fume: true }); fatras(m, T, w, d * 0.38, ep, rng, 5, true); }
}
/** Un lavoir ou un bassin de pierre, sous son toit. */
function lavoir(m, T, w, d, h, ep, rng) {
  if (rng() < 0.45) return rangee(m, T, w, d * 0.9, h * 0.8, ep, rng); const S = sty(ep); m.body.box(w, 0.004, d, PAVES[ep] ?? PAVES.lumieres, T()); m.body.box(w * 0.7, 0.012, d * 0.5, S.pierre, T()); m.body.box(w * 0.6, 0.002, d * 0.38, 0x4f98c0, T(0, 0, 0.0115));
  if (rng() < 0.6) { for (const a of [-1, 1]) for (const b of [-1, 1]) m.body.box(0.005, 0.036, 0.005, S.bois, T(a * w * 0.36, b * d * 0.28)); m.body.roof(w * 0.86, d * 0.72, 0.026, choix(rng, S.toits), T(0, 0, 0.036)); } else m.body.cyl(0.008, 0.012, 0.03, 8, S.pierre, T());
}
// Les cultures selon la saison (0 hiver … 3 automne)
const CULTURES = [[0xd9b84a, 0x7a6442, 0x8fb84a, 0x8a6a42], [0x6f9a3a, 0x6a583c, 0x7fae44, 0x7a5e3c], [0xc8cc58, 0x8a7a50, 0x9cc25a, 0x94703e], [0x8a5fb0, 0x6e6048, 0x7f9a5a, 0x86684a], [0x86583a, 0x7a5236, 0x86583a, 0x7a5236]]; // [été, hiver, printemps, automne]
const culture = (k) => CULTURES[k % CULTURES.length][[1, 2, 0, 3][SAISON.v] ?? 0];
/** Une parcelle : sillons, vigne ou oliviers, verger, prairie et son troupeau, potager ou meules, selon l'époque. */
function parcelle(m, T, w, d, h, ep, rng) {
  const S = sty(ep), r = rng(), k = choix(rng, [0, 0, 1, 1, 1, 2, 3, 4]), sol = (c) => m.body.box(w, 0.004, d, c, T());
  if (r < 0.46) { sol(culture(4)); const c = culture(k), n = 6; for (let i = 0; i < n; i++) m.body.box(w * 0.95, 0.007 + (i % 2) * 0.002, d / n * 0.62, c, T(0, -d / 2 + (i + 0.5) * d / n, 0.003)); }
  else if (r < 0.64 && ep !== 'gaulois') { sol(0xa88c5c); for (let i = 0; i < 4; i++) { m.body.box(w * 0.92, 0.016, 0.009, culture(1) === 0x7a5e3c ? 0xa8683a : SAISON.v === 0 ? 0x6a583c : 0x5e8a34, T(0, (i - 1.5) * d * 0.24, 0.006)); det(m, 1).body.box(w * 0.94, 0.002, 0.002, 0x6a4a2e, T(0, (i - 1.5) * d * 0.24, 0.02)); } } // (la vigne)
  else if (r < 0.78) { sol(0x94b45c); for (let i = 0; i < 6; i++) { const p = T(((i % 3) - 1) * w * 0.32, ((i / 3 | 0) - 0.5) * d * 0.5); arbreT(m, p, ep === 'romain' ? 'olivier' : ep, rng, 0.75); } }
  else if (r < 0.9) { sol(0x8fb858); for (const s of [-1, 1]) { m.body.box(w, 0.003, 0.002, S.bois, T(0, s * d * 0.49, 0.009)); m.body.box(0.002, 0.003, d, S.bois, T(s * w * 0.495, 0, 0.009)); } for (let i = 0; i < 5; i++) { const x = (rng() - 0.5) * w * 0.8, z = (rng() - 0.5) * d * 0.8, c = ep === 'gaulois' || i % 2 ? 0xf0ebe0 : 0x9a6a42; m.body.box(0.013, 0.008, 0.007, c, T(x, z, 0.007)); m.body.box(0.005, 0.005, 0.005, 0x3a2e28, T(x + 0.008, z, 0.011)); } } // (le pré et son troupeau)
  else { sol(0xc8b060); for (let i = 0; i < 4; i++) { const p = T(((i % 2) - 0.5) * w * 0.5, ((i >> 1) - 0.5) * d * 0.48); m.body.cyl(0.013, 0.012, 0.014, 8, 0xdcbc58, p); m.body.cone(0.017, 0.018, 8, 0xc8a444, { ...p, y: p.y + 0.014 }); } } // (les meules)
}
const maisons = (m, T, w, d, h, ep, rng, boutique) => ep === 'gaulois' ? (rng() < 0.45 ? (hutte(m, T, 0.029, rng, -w * 0.2, -d * 0.1), hutte(m, T, 0.022, rng, w * 0.24, d * 0.12)) : (longue(m, T, w * 0.88, d * 0.56, rng, 0, -d * 0.14), fatras(m, T, w, d * 0.36, ep, rng, 2)))
  : ep === 'romain' ? (rng() < (h > 0.085 ? 0.2 : 0.5) ? domus(m, T, w, d, rng) : insula(m, T, w, d * 0.92, h, rng)) : rangee(m, T, w, d, h, ep, rng, boutique);
/** Les îlots de chaque genre : f(m, T, w, d, h, ep, rng), façade vers +z. */
const ILOTS = {
  res: (m, T, w, d, h, ep, rng) => maisons(m, T, w, d, h, ep, rng),
  ville: (m, T, w, d, h, ep, rng) => (rng() < 0.12 && ep !== 'gaulois' ? noble(m, T, w, d, h, ep, rng) : maisons(m, T, w, d, h * 1.18, ep, rng, rng() < 0.4)),
  com: (m, T, w, d, h, ep, rng) => { if (rng() < 0.22) return halle(m, T, w, d, ep, rng); maisons(m, T, w, d, h, ep, rng, true); if (ep === 'gaulois' || ep === 'romain') devanture(m, T, w * 0.8, 0, d * 0.46, sty(ep), rng); },
  ind: atelier, noble, camp: casernement, ecurie: ecuries, loisir: guinguette, sante: pavillon, guet: (m, T, w, d, h, ep, rng) => (rng() < 0.45 ? remise : maisons)(m, T, w, d, h, ep, rng), port: quai, bois, eau: lavoir, agri: parcelle,
};
const PETITS = { res: [0.058, 0.066], ville: [0.058, 0.066], com: [0.06, 0.068], ind: [0.085, 0.07], port: [0.08, 0.07], noble: [0.085, 0.078], camp: [0.1, 0.075], guet: [0.085, 0.07], sante: [0.09, 0.078], eau: [0.07, 0.07], loisir: [0.09, 0.08], bois: [0.085, 0.07], ecurie: [0.1, 0.085], agri: [0.1, 0.075] }; // un lot de rattrapage dans les trous : largeur, profondeur
const AERE = { ville: 0.52, res: 0.55, com: 0.66 }; // la part de bâti, le reste en jardins et en cours ; les autres genres : 0.8
const LARGES = { agri: 1.75, ind: 1.25, camp: 1.2, ecurie: 1.35, port: 1.25, noble: 1.15, sante: 1.15 };
/** Un arbre au point p. */
function arbreT(m, p, ep, rng, s = 1) {
  if (ep === 'olivier') { m.body.cyl(0.0035, 0.005, 0.016, 5, 0x7a6a52, p); m.body.ball(0.017 * s, 0x8a9a62, { ...p, y: p.y + 0.024, sy: 0.8 }, 1); return; }
  arbre(m, p.x, p.z, ep, rng, s);
}
/** Un lot libre : potager, verger, parterre à la française ou cour, selon le genre. */
function jardin(g, ep) {
  const S = sty(ep);
  return (m, x, z, ry, w, d, _g, rng) => {
    const T = repere(x, z, ry), r = rng();
    if (g === 'agri') return parcelle(m, T, w, d, 0, ep, rng);
    if (['com', 'ind', 'port', 'bois'].includes(g) || (g === 'ville' && rng() < 0.4)) { m.body.box(w, 0.004, d, PAVES[ep], T()); fatras(m, T, w, -d * 0.25, ep, rng, 4, g === 'ind' && ep !== 'romain'); if (r < 0.6) arbreT(m, T(w * 0.2, d * 0.2), ep, rng, 1.2); else { m.body.cyl(0.013, 0.014, 0.013, 9, S.pierre, T(0, d * 0.15)); for (const s of [-1, 1]) m.body.box(0.002, 0.026, 0.002, S.bois, T(s * 0.013, d * 0.15)); m.body.roof(0.034, 0.024, 0.01, S.toits[0], T(0, d * 0.15, 0.026)); } return; } // (une cour : son puits, ou un arbre)
    m.body.box(w, 0.004, d, 0x88aa50, T());
    if (['noble', 'sante', 'loisir'].includes(g) && ep !== 'gaulois' && r < 0.6) { m.body.box(w * 0.94, 0.002, d * 0.94, 0xe0d6bc, T(0, 0, 0.0035)); for (const a of [-1, 1]) for (const b of [-1, 1]) { m.body.box(w * 0.36, 0.009, d * 0.34, 0x4f7a34, T(a * w * 0.23, b * d * 0.23, 0.004)); m.body.box(w * 0.26, 0.008, d * 0.22, choix(rng, [0xe8607a, 0xf2d05a, 0xf4f0e6, 0x9ac04a]), T(a * w * 0.23, b * d * 0.23, 0.007)); } m.body.cone(0.009, 0.03, 7, 0x35602f, T()); return; }
    m.body.box(w, 0.013, 0.007, ep === 'gaulois' ? S.bois : 0x466f35, T(0, -d / 2 + 0.004));
    if (r < 0.75) for (let i = 0; i < 3; i++) m.body.box(w * 0.46, 0.008, d * 0.14, [0x5e8a32, 0x86ae44, 0xb8863a][(i + (r * 10 | 0)) % 3], T(-w * 0.2, (i - 1) * d * 0.23, 0.003));
    for (let i = 0; i < (r < 0.35 ? 2 : 1); i++) arbreT(m, T(w * (0.18 + i * 0.16), d * (i ? 0.22 : -0.2)), ep, rng, 0.85 + rng() * 0.3);
  };
}

// ── La muraille ───────────────────────────────────────────────
const MURS = { gaulois: { c: 0xa09888, h: 0.062, e: 0.036 }, romain: { c: 0xe4d6b4, h: 0.082, e: 0.034 }, lumieres: { c: 0xcfc4a8, h: 0.082, e: 0.036 }, empire: { c: 0xd8ceb6, h: 0.08, e: 0.036 }, industrie: { c: 0xbcae96, h: 0.074, e: 0.032 }, inde: { c: 0xc06a4c, h: 0.082, e: 0.036 }, ottoman: { c: 0xd2c4a4, h: 0.082, e: 0.036 }, maghreb: { c: 0xd8a878, h: 0.082, e: 0.036 } };
const AMUR = 0.742; // l'apothème de la muraille ; les îlots s'arrêtent à APO_MUR
const APO_MUR = 0.672;
/** L'enceinte : six pans, une tour à chaque coin et une au milieu des pans pleins, une porte entre deux tours sur chaque côté relié (toujours une au moins). */
function muraille(m, ep, liens, niveau) {
  const S = sty(ep), W = MURS[ep], h = W.h * [0.72, 0.88, 1][niveau - 1], n = demiLargeurRoute() + 0.018, demi = AMUR * Math.tan(Math.PI / 6), a = det(m, 1).body;
  const tour = (T, lx, lz, r, H, porte) => {
    if (ep === 'gaulois') { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(0.006, H + 0.04, 0.006, S.bois, T(lx + i * r * 0.8, lz + j * r * 0.8)); m.body.box(r * 2, 0.005, r * 2, S.bois, T(lx, lz, H)); m.body.box(r * 1.9, 0.014, r * 1.9, 0x8a6038, T(lx, lz, H + 0.004)); croupe(m.body, T, r * 2.6, r * 2.6, 0.036, 0.02, S.toits[0], lx, lz, H + 0.038); return; }
    if (ep === 'maghreb') { m.body.box(r * 2, H, r * 2, W.c, T(lx, lz)); m.body.box(r * 2.2, 0.006, r * 2.2, S.pierre, T(lx, lz, H - 0.004)); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.body.box(r * 0.6, 0.016, r * 0.6, W.c, T(lx + i * r * 0.75, lz + j * r * 0.75, H + 0.002)); return; }
    if (ep === 'inde') { m.body.cyl(r * 0.95, r * 1.12, H, 10, W.c, T(lx, lz)); m.body.cyl(r * 1.16, r * 1.1, 0.008, 10, S.pierre, T(lx, lz, H - 0.004)); const p = T(lx, lz, H + 0.004); chhatri(m.body, p.x, p.z, p.y, r * 0.66, 0xf6f1e6); return; }
    if (ep === 'romain' || porte) { m.body.box(r * 2, H, r * 2, W.c, T(lx, lz)); m.body.box(r * 2.2, 0.006, r * 2.2, S.pierre, T(lx, lz, H)); croupe(m.body, T, r * 2.4, r * 2.4, ep === 'romain' ? 0.022 : 0.05, 0.04, ep === 'romain' ? S.toits[0] : 0x5a6472, lx, lz, H + 0.006); plaques(m.win, 0.007, 0.014, r * 2 + 0.003, 0xffc870, T(lx, lz, H * 0.62)); return; }
    m.body.cyl(r, r * 1.08, H, 10, W.c, T(lx, lz)); m.body.cyl(r * 1.16, r * 1.16, 0.008, 10, S.pierre, T(lx, lz, H - 0.004)); m.body.cone(r * 1.3, 0.056, 10, TUILES.has(ep) ? S.toits[0] : 0x5a6472, T(lx, lz, H + 0.004)); // (tour ronde à poivrière)
  };
  const pan = (T, x0, x1) => {
    const L = x1 - x0, x = (x0 + x1) / 2; if (L < 0.02) return; m.body.box(L, h, W.e, W.c, T(x, 0));
    if (ep === 'gaulois') { for (let k = 0.012; k < L; k += 0.034) m.body.box(0.007, 0.007, W.e + 0.006, S.bois, T(x0 + k, 0, h * (Math.round(k / 0.034) % 2 ? 0.28 : 0.66))); for (let k = 0.005; k < L; k += 0.0125) m.body.box(0.008, 0.028 + (Math.round(k * 80) % 2) * 0.004, 0.007, Math.round(k * 80) % 3 ? 0x9a6a42 : 0x855a36, T(x0 + k, W.e * 0.3, h)); return; } // (murus gallicus : pierres et têtes de poutres, palissade dessus)
    m.body.box(L, 0.004, W.e + 0.006, S.pierre, T(x, 0, h - 0.012)); for (let k = 0.008; k < L; k += 0.021) m.body.box(0.011, 0.011, 0.007, W.c, T(x0 + k, W.e / 2 - 0.0035, h)); a.box(L, 0.005, W.e + 0.012, S.pierre, T(x, 0));
    if (ep === 'romain') m.body.box(L, 0.006, W.e + 0.002, 0xc4704a, T(x, 0, h * 0.4)); // (le lit de briques)
  };
  for (let k = 0; k < 6; k++) {
    const A = (k + 0.5) * PI3, T = repere(Math.sin(A) * AMUR, Math.cos(A) * AMUR, A), porte = (liens >> k & 1) || (!liens && k === 0), b = k * PI3;
    if (porte) {
      pan(T, -demi, -n - 0.03); pan(T, n + 0.03, demi); for (const s of [-1, 1]) tour(T, s * (n + 0.02), 0, 0.022, h + 0.045, true);
      m.body.box(2 * n, h * 0.42, W.e * 0.9, W.c, T(0, 0, h * 0.86)); if (ep !== 'gaulois') m.body.roof(2 * n + 0.01, W.e + 0.012, 0.02, ep === 'romain' || TUILES.has(ep) || PLATS.has(ep) ? S.toits[0] : 0x5a6472, T(0, 0, h * 1.28)); else m.body.roof(2 * n + 0.03, W.e + 0.03, 0.03, S.toits[1], T(0, 0, h * 1.28));
      m.body.box(0.02, 0.018, 0.003, S.accent[0], T(0, W.e / 2 + 0.002, h * 0.98));
    } else { pan(T, -demi, demi); tour(T, 0, 0.006, 0.021, h + 0.02); }
    tour(repere(Math.sin(b) * AMUR / C30, Math.cos(b) * AMUR / C30, b), 0, 0, 0.03, h + 0.038);
  }
  anime(m, soldatDe(ep), tour6(AMUR / C30 - 0.05), 0.022, { loop: true }, 3); // (le guet fait sa ronde)
}

// ── Le sol ────────────────────────────────────────────────────
const QUAI = 0.45, MER = Math.PI / 6, versMer = (x, z) => x * Math.sin(MER) + z * Math.cos(MER); // un port se dessine avec la mer sur son côté 0 (à 30°) ; il est tourné à la fin pour l'avoir vers +z (la règle « coast » de Buildings)
/** Le sol, sans contour : un polygone au bord irrégulier, qui descend dans l'herbe de la case ; coupé au quai dans un port. */
export function solPasse(m, c, cote = false, graine = 0) {
  const n = 48, pts = [], hors = [], borne = ([x, z]) => { const d = cote ? Math.max(0, versMer(x, z) - QUAI) : 0; return [x - d * Math.sin(MER), z - d * Math.cos(MER)]; };
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2, d = C30 / Math.max(...[0, 1, 2].map(i => Math.abs(Math.cos(a - (i + 0.5) * PI3)))), u = Math.sin(k * 2.7 + graine) * 0.5 + Math.sin(k * 5.3 + graine * 2) * 0.5; // (d : le bord de la case)
    const r = d * (0.915 + u * 0.018); pts.push(borne([Math.sin(a) * r, Math.cos(a) * r])); hors.push(borne([Math.sin(a) * (r + 0.05), Math.cos(a) * (r + 0.05)]));
  }
  const tris = []; for (let k = 0; k < n; k++) { const j = (k + 1) % n, [A, B, a, b] = [pts[k], pts[j], hors[k], hors[j]]; tris.push([0, Y0, 0], [A[0], Y0, A[1]], [B[0], Y0, B[1]], [A[0], Y0, A[1]], [a[0], 0.001, a[1]], [b[0], 0.001, b[1]], [A[0], Y0, A[1]], [b[0], 0.001, b[1]], [B[0], Y0, B[1]]); }
  triangles(m, c, tris);
}
const triangles = (m, c, pts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); m.body.add(g, c); };
/** Le bassin d'un port : l'eau du quai au bord de la case, le quai de pierre (de bois en Gaule), des pontons, un navire à quai et des barques. */
function bassinPort(m, ep, rng, niveau) {
  const P = palDe(ep), bois = ep === 'gaulois', T = repere(0, 0, MER), larg = z => (2 * C30 - z) / Math.sqrt(3), at = (x, z, y) => { const p = T(x, z); return [p.x, y, p.z]; }, F = 0.82, a = larg(QUAI) - 0.01, b = larg(F) - 0.01;
  triangles(m, P.eau, [at(-a, QUAI, 0.012), at(-b, F, 0.012), at(b, F, 0.012), at(-a, QUAI, 0.012), at(b, F, 0.012), at(a, QUAI, 0.012)]);
  m.body.box(2 * a, 0.034, 0.05, bois ? P.bois : P.pierre, { ...T(0, QUAI - 0.01), y: 0.002 }); for (let k = 0; k < 9; k++) m.body.cyl(0.005, 0.006, 0.016, 6, P.bois, { ...T(-0.64 + k * 0.16, QUAI), y: 0.034 });
  for (const px of [-0.3, 0.3].slice(0, niveau)) { m.body.box(0.045, 0.006, 0.18, P.bois, { ...T(px, QUAI + 0.09), y: 0.026 }); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) m.body.box(0.005, 0.034, 0.005, 0x5a4028, { ...T(px + s * 0.022, QUAI + 0.02 + k * 0.075), y: 0.004 }); }
  const navire = (type, x, z, s, ry) => { const p = T(x, z); incruster(m, { body: KIT.navire(type) }, p.x, p.z, s, MER + ry, 0.01); }, va = (x, z) => { const p = T(x, z); return [p.x, p.z]; };
  KIT.style(ep); if (niveau > 1 && bois) { const p = T(0, 0.6); incruster(m, { body: arme('venete', niveau).g }, p.x, p.z, 0.32, MER + Math.PI / 2, 0.016); } // (un navire vénète)
  else if (niveau > 1) navire(ep === 'romain' ? 'galere' : 'marchand', 0, 0.6, 0.55, Math.PI / 2);
  anime(m, taille(KIT.navire('chaloupe'), 0.6), [va(-0.42, 0.72), va(0.42, 0.76)], 0.025, {}, 4, 0.01); for (const s of [-1, 1]) navire('chaloupe', s * 0.42, 0.55, 0.55, s * 0.3);
}
/** Le quartier m tourné de a, avec ses gens, ses fumées et ses réglages (seuils d'affluence et de pluie). */
function tourner(m, a) { const r = M(); incruster(r, m, 0, 0, 1, a, 0); r.height = m.height; r.parts.forEach((p, k) => { p.foule = m.parts[k].foule; p.parapluie = m.parts[k].parapluie; }); r.emitters.forEach((e, k) => { e.rate = m.emitters[k].rate; }); return r; }

// ── Les grands décors propres à une époque (joints à DECOR par Quartiers.js) ──
export const DECORS_PASSE = {
...DECORS_INDE, ...DECORS_ORIENT,
/** Les moulins en cascade de Barbegal : l'eau de l'aqueduc descend de roue en roue entre deux rangs de meuneries. */
barbegal: (m, ep, rng, niveau = 3) => {
  const n = 2 + niveau * 2, L = 0.62, P = palDe(ep), S = sty(ep);
  for (let k = 0; k < n; k++) {
    const z = -L / 2 + (k + 0.5) * L / n, y = (n - k) * 0.03, d = L / n;
    m.body.box(0.44, y, d, 0xc8b48e, { y: Y0, z }); m.body.box(0.034, 0.004, d, P.eau, { y: Y0 + y, z }); m.neon.box(0.03, 0.03, 0.004, 0xdff4ff, { y: Y0 + y - 0.03, z: z + d / 2 + 0.001 });
    for (const s of [-1, 1]) { const T = repere(s * 0.13, z, s * Math.PI / 2); corps(m, T, d * 0.92, 0.12, 0.034, 'romain', rng, { y, et: 1, nf: 1, toit: S.toits[k % 3], ht: 0.024 });
      m.parts.push({ id: `roue${k}${s}`, geo: geoDe(g => { for (let i = 0; i < 8; i++) g.box(0.006, 0.05, 0.01, 0x6a4a2e, { rx: i * Math.PI / 8, y: -0.025 * Math.cos(i * Math.PI / 8), z: -0.025 * Math.sin(i * Math.PI / 8) }); }), pivot: [s * 0.036, Y0 + y + 0.014, z], axis: 'x', speed: 1.3 }); }
  }
  const H = n * 0.03 + 0.012; for (let k = 0; k < 4; k++) m.body.box(0.02, H, 0.026, P.pierre, { x: 0, y: Y0, z: -L / 2 - 0.02 - k * 0.05 }); m.body.box(0.05, 0.012, 0.22, P.pierre, { y: Y0 + H, z: -L / 2 - 0.09 }); m.body.box(0.026, 0.004, 0.22, P.eau, { y: Y0 + H + 0.01, z: -L / 2 - 0.09 }); // l'aqueduc qui l'alimente
  m.body.box(0.4, 0.006, 0.07, P.eau, { y: Y0, z: L / 2 + 0.05 }); m.height = Math.max(m.height, H + 0.1);
},
/** Un télégraphe Chappe sur sa tour : les bras changent de signal. */
telegraphe: (m) => {
  m.body.cyl(0.075, 0.09, 0.3, 10, 0xe2dac6, { y: Y0 }); m.body.cyl(0.092, 0.092, 0.014, 10, 0xc8bca4, { y: Y0 + 0.3 }); m.body.cone(0.095, 0.06, 10, 0x5a6472, { y: Y0 + 0.314 }); m.body.box(0.012, 0.3, 0.012, 0x3a3a40, { y: Y0 + 0.34 }); m.body.box(0.034, 0.06, 0.004, 0x5b3a1e, { y: Y0, z: 0.088 }); for (const y of [0.1, 0.2]) plaques(m.win, 0.02, 0.03, 0.172, 0xffe2a8, { y: Y0 + y });
  const pas = (t, k) => { const u = t / 4 + k, i = Math.floor(u), f = Math.min(1, (u - i) * 4), a = (j) => (((j * 7 + k * 3) % 8) + 8) % 8 * Math.PI / 4; return a(i - 1) + (a(i) - a(i - 1)) * f; }, y = Y0 + 0.62;
  m.parts.push({ id: 'regulateur', geo: geoDe(g => g.box(0.24, 0.022, 0.008, 0x26262c, { y: -0.011 })), pivot: [0, 0, 0], axis: 'z', speed: 0, move: (t, o) => o.makeRotationZ(pas(t, 0) / 2).setPosition(0, y, 0.012) });
  const r = new THREE.Matrix4(); for (const s of [-1, 1]) m.parts.push({ id: 'indicateur' + s, geo: geoDe(g => g.box(0.09, 0.016, 0.008, 0x26262c, { x: 0.04, y: -0.008 })), pivot: [0, 0, 0], axis: 'z', speed: 0, move: (t, o) => { const a = pas(t, 0) / 2; o.makeTranslation(Math.cos(a) * s * 0.115, y + Math.sin(a) * s * 0.115, 0.022); return o.multiply(r.makeRotationZ(a + pas(t, s + 2))); } });
  m.height = 0.75;
},
/** Une forêt : grands arbres serrés, clairière et étang, cerfs ; au milieu, ce que l'époque y a mis. */
grandeForet: (m, ep, rng, niveau = 3, sujets = []) => {
  const P = palDe(ep), pris = [], T = repere(0.14, -0.59, Math.atan2(0.19, -0.8)), o = T(0.1, 0); // (au bord du chemin, près de l'entrée : la cour d'attelage, dans une clairière)
  cour(m, (x, z, y = 0) => T(0.1 + x, z, y), ep); sujets.push([o.x, o.z, 0.09]);
  for (let k = 0; k < 400 && pris.length < 40 + niveau * 14; k++) { const a = rng() * 6.283, r = 0.25 + Math.sqrt(rng()) * 0.58, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.hypot(x - 0.33, z + 0.12) < 0.2 || Math.abs(x + z * 0.25) < 0.05 || Math.max(Math.abs(x), Math.abs(x / 2 + z * 0.866), Math.abs(x / 2 - z * 0.866)) > 0.79 || pris.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.074) || sujets.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + 0.04)) continue; pris.push([x, z]); arbre(m, x, z, ep === 'romain' && k % 4 ? 'lumieres' : ep, rng, 2 + rng() * 1.3); }
  m.body.cyl(0.155, 0.155, 0.004, 16, 0xb8b08a, { x: 0.33, y: Y0, z: -0.12, sz: 0.8 }); m.body.cyl(0.14, 0.14, 0.004, 16, P.eau, { x: 0.33, y: Y0 + 0.001, z: -0.12, sz: 0.8 }); rue(m, 'gaulois', 0.19, -0.8, -0.0, 0.0, 0.04); rue(m, 'gaulois', 0.0, 0.0, -0.18, 0.78, 0.04);
},
};
/** Les armes de l'époque (Armes.js), au repos dans les camps : 'd:arme_belier'… au niveau du quartier. */
for (const id in ARMES) DECORS_PASSE['arme_' + id] = (m, ep, rng, niveau = 3) => {
  const A = arme(id, niveau); joindre(m.body, A.g, { y: Y0 }); joindre(m.neon, A.n, { y: Y0 });
  for (const { g, n, move } of A.parts) for (const [G, glow] of [[g, false], [n, true]]) if (!G.empty) m.parts.push({ id: 'arme' + m.parts.length, geo: G.build(), glow, pivot: [0, 0, 0], axis: 'y', speed: 0, move: (t, o) => { move(t, o, {}); o.elements[13] += Y0; return o; } });
};

/** Le rayon qui contient 90 % des façades et des toits d'un modèle : le bâtiment, sans ses lanternes ni ses étals éloignés. */
function utile(src) {
  const p = src.body.pos, l = []; let S = 0;
  for (let i = 0; i < p.length; i += 9) {
    const y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3; if (y < 0.045) continue;
    const a = p[i + 3] - p[i], b = p[i + 4] - p[i + 1], c = p[i + 5] - p[i + 2], d = p[i + 6] - p[i], e = p[i + 7] - p[i + 1], f = p[i + 8] - p[i + 2];
    const s = Math.hypot(b * f - c * e, c * d - a * f, a * e - b * d); S += s; l.push([Math.max(Math.hypot(p[i], p[i + 2]), Math.hypot(p[i + 3], p[i + 5]), Math.hypot(p[i + 6], p[i + 8])), s]);
  }
  l.sort((a, b) => a[0] - b[0]); let k = 0; for (const [r, s] of l) if ((k += s) > S * 0.9) return Math.max(r, emprise(src) * 0.45);
  return 0.3;
}
const TROUPES = /^(armee|legion|onagre|phalange|cavalerie|archers|bivouac)/;
/** Le milieu au sol d'un modèle, et son rayon autour de ce milieu. */
const milieu = (src) => [0, 2].map(k => { let a = 1e9, b = -1e9; for (let i = k; i < src.body.pos.length; i += 3) { a = Math.min(a, src.body.pos[i]); b = Math.max(b, src.body.pos[i]); } return (a + b) / 2; });
const rayon = (src, cx = 0, cz = 0) => { let r = 0.05; const p = src.body.pos; for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i] - cx, p[i + 2] - cz)); return r; };
/** Ne garde d'une géométrie que les triangles f(pos, i). */
function garder(g, f) {
  let j = 0; for (let i = 0; i < g.pos.length; i += 9) if (f(g.pos, i, g.nor)) { if (i !== j) for (const k of ['pos', 'nor', 'col']) for (let a = 0; a < 9; a++) g[k][j + a] = g[k][i + a]; j += 9; }
  for (const k of ['pos', 'nor', 'col']) g[k].length = j;
}
/** Retire d'un modèle ce qui dépasse du rayon R (sol, lanternes, passants) : les îlots voisins y sont. */
function elaguer(src, R) {
  for (const g of [src.body, src.win, src.neon, src.d1?.body, src.d1?.win, src.d2?.body, src.d2?.win]) if (g?.pos) garder(g, (p, i) => Math.hypot(p[i] + p[i + 3] + p[i + 6], p[i + 2] + p[i + 5] + p[i + 8]) / 3 < R); // shortcut: au triangle près ; un objet à cheval sur le bord peut être entamé, à couper par objet si ça se voit
  const o = new THREE.Matrix4(); src.parts = src.parts.filter(p => (p.move ? [0, 3, 7, 13, 21, 34, 55] : [0]).every(t => { const e = p.move ? p.move(t, o).elements : null; return Math.hypot(e ? e[12] : p.pivot[0], e ? e[14] : p.pivot[2]) < R; }));
}

/** Où une rue rejoint l'anneau (demi-apothème ra) : ses nœuds, du milieu du côté 0 au milieu du côté k, par le plus court. */
function arc(ra, k) { const pts = [], sens = k <= 3 ? 1 : -1, n = k <= 3 ? k : 6 - k, at = (u) => { const a = u * PI3, r = Number.isInteger(u) ? ra / C30 : ra; return [Math.sin(a) * r, Math.cos(a) * r]; }; for (let i = 0; i <= n * 2; i++) pts.push(at(0.5 + sens * i / 2)); return pts; }

/** Les quartiers techniques et de loisirs, qui ont un parking au moderne : avant l'automobile, une cour d'attelage. */
const COURS = new Set(['energie', 'industrie', 'aqueduc', 'port', 'aerodrome', 'divertissement']);
/** La cour d'attelage le long d'une rue (T : son repère, z vers le bord de la case) : une charrette attelée, la barre d'attache, l'abreuvoir, le foin. */
function cour(m, T, ep) {
  m.body.box(0.09, 0.0045, 0.18, rueDe(ep).c, T(0, 0)); const g = det(m, 1).body;
  let c = KIT.charrette(ep === 'industrie' ? 0x5a5660 : 0xe2c25a); if (c.index) c = c.toNonIndexed(); const C = c.attributes.color, teinte = new THREE.Color();
  m.body.add(c, (x, y, z, i) => teinte.fromBufferAttribute(C, i * 3), { ...T(-0.02, -0.01, 0.004), s: 0.85 });
  g.box(0.003, 0.003, 0.08, 0x6b4526, T(0.02, -0.035, 0.022)); for (const z of [-0.072, 0.002]) g.box(0.004, 0.024, 0.004, 0x6b4526, T(0.02, z));
  m.body.box(0.014, 0.012, 0.034, 0x9a9488, T(0.03, 0.03, 0.004)); m.body.box(0.009, 0.001, 0.028, 0x6fb4d8, T(0.03, 0.03, 0.016));
  for (const [x, z] of [[0.03, 0.066], [0.016, 0.072], [0.034, -0.074]]) m.body.box(0.013, 0.012, 0.017, 0xe2c25a, T(x, z, 0.004));
}

export function construirePasse(q, s, ep, rng, niveau, liens) {
  if (ep === 'ancien') ep = 'lumieres'; // (1700 et 1750 : un seul XVIIIe siècle)
  const m = M(), g = s.g, W = demiLargeurRoute(), pris = [], voies = [], traverse = s.rues !== false && s.rues !== 'acces', L = traverse ? liens : 0; m.height = 0.2;
  solPasse(m, SOLS[s.mur ? 'herbe' : s.sol || 'pave'][ep], q.cote, q.id.length); if (s.mur) m.body.hexp(AMUR / C30, 0.002, SOLS[s.sol || 'pave'][ep], { y: Y0 }); // (hors des murs, l'herbe du glacis)
  /** Pose un sujet (un bâtiment du moteur ou un décor), pour qu'il tienne dans le rayon r. */
  const sujet = (cle, x, z, r, ry, k = 0, ech) => { // (ech : son échelle, à la place du rayon r)
    const o = typeof cle === 'string' ? { k: cle } : cle, decor = o.k.startsWith('d:'), troupe = TROUPES.test(o.k), src = decor ? M() : modeleDe(o.k, ep, rng, o.v ?? k, o.col); let dx = 0, dz = 0, e = ech, y = src.usesPlot ? 0.035 : 0;
    if (decor) { DECOR[o.k.slice(2)](src, ep, rng, niveau); y = Y0; if (o.k.startsWith('d:arme_')) e ??= r * 1.7; else { [dx, dz] = milieu(src); e ??= r * (o.s || 1) / rayon(src, dx, dz); } } // (les armes : la même échelle pour toutes, leurs soldats sont des pièces qui bougent)
    else if (troupe) { e ??= r / rayon(src); y = 0.02; garder(src.body, (p, i) => Math.max(p[i + 1], p[i + 4], p[i + 7]) > 0.0205); } // (sans le socle ni l'anneau des pions de la carte)
    else if (!ech) { e = r / utile(src); elaguer(src, r * 1.03 / e); }
    pris.push([x, z, (ech ? ech * emprise(src) : r) * 0.86]); const c = Math.cos(ry) * e, s = Math.sin(ry) * e;
    incruster(m, src, x - dx * c - dz * s, z + dx * s - dz * c, e, ry, Y0 - y * e);
  };
  const decors = [].concat(s.d || []); let place = 0.12;
  if (q.cote) bassinPort(m, ep, rng, niveau);
  if (s.c) { // le grand sujet, sa rue en anneau, les rues vers les côtés reliés
    const r = s.rc ?? 0.3, ra = Math.min(0.46, r + W + 0.012); place = ra + W + 0.014; sujet(s.c, 0, 0, r, s.rot ?? (s.mur ? Math.PI / 6 : 0), 0, s.cs);
    if (s.rues === false) place = r + 0.02; else {
      const an = [0, 1, 2, 3, 4, 5].map(k => [Math.sin(k * PI3) * ra / C30, Math.cos(k * PI3) * ra / C30]);
      an.forEach((p, k) => { const z = an[(k + 1) % 6]; rue(m, ep, ...p, ...z); voies.push(Object.assign([p, z], { l: W + 0.01 })); });
      for (const p of an) m.body.cyl(W, W, 0.005, 8, rueDe(ep).c, { x: p[0], y: Y0 + 0.0002, z: p[1] });
      for (let k = 0; k < 6; k++) if (L >> k & 1) { const a = arc(ra, k), b = [Math.sin((k + 0.5) * PI3) * BORD, Math.cos((k + 0.5) * PI3) * BORD]; rue(m, ep, ...a.at(-1), ...b); (m.rues ||= []).push([...a, b]); voies.push(Object.assign([a.at(-1), b], { w: W + 0.012 })); garnirRue(m, ep, Math.sin((k + 0.5) * PI3) * 0.62 + Math.cos((k + 0.5) * PI3) * (W + 0.02), Math.cos((k + 0.5) * PI3) * 0.62 - Math.sin((k + 0.5) * PI3) * (W + 0.02)); }
      for (let k = 0; k < 6; k += 2) { const a = k * PI3; garnirRue(m, ep, Math.sin(a) * (ra - 0.035), Math.cos(a) * (ra - 0.035)); }
      m.liens = L;
    }
  } else { // les sujets posés à la main, des rues en étoile depuis j
    const j = s.j || [0, 0]; (s.p || []).slice(0, 1 + niveau * 2).forEach(([cle, x, z, ech, ry = 0], k) => sujet(cle, x, z, 0, ry, k, ech));
    if (traverse) { m.liens = L; for (let k = 0; k < 6; k++) if (L >> k & 1 && !(k === 4 && decors.includes('amenee'))) { const b = [Math.sin((k + 0.5) * PI3) * BORD, Math.cos((k + 0.5) * PI3) * BORD]; rue(m, ep, ...j, ...b); (m.rues ||= []).push([j, b]); voies.push(Object.assign([j, b], { w: W + 0.012 })); } if (L) m.body.cyl(0.05, 0.05, 0.006, 12, rueDe(ep).c, { x: j[0], y: Y0, z: j[1] }); }
    for (const v of s.v || []) { rue(m, ep, ...v[0], ...v[1]); voies.push(Object.assign([...v], { w: W + 0.012 })); }
  }
  const rcoin = s.rcoin ?? 0.165, dcoin = s.mur ? 0.575 : 0.625; // les autres sujets, dans les coins de la case (1, 3 puis tous)
  (s.coins || []).slice(0, [2, 4, 6][niveau - 1]).forEach((cle, i) => { if (!cle) return; const k = (q.cote ? [3, 4, 2, 5, 3, 3] : [0, 3, 1, 4, 2, 5])[i], a = k * PI3; sujet(cle, Math.sin(a) * dcoin, Math.cos(a) * dcoin, rcoin, a + Math.PI, i); });
  for (const d of decors) DECOR[d](m, ep, rng, niveau, pris);
  if (COURS.has(q.id)) for (let k = 0, n = 0; k < 6 && n < 2; k++) if (L >> k & 1) for (const o of [1, -1]) { // (deux entrées au plus, là où rien d'autre n'est posé)
    const a = (k + 0.5) * PI3, T = repere(Math.sin(a) * 0.64, Math.cos(a) * 0.64, a), u = o * (W + 0.057), P = [-0.045, 0.045].map(z => T(u, z)); if (P.some(({ x, z }) => (q.cote && versMer(x, z) > QUAI - 0.14) || decors.some(d => ZONES[d]?.(x, z)) || pris.some(([X, Z, r]) => Math.hypot(X - x, Z - z) < r + 0.05))) continue;
    cour(m, (x, z, y = 0) => T(u + x * o, z, y), ep); for (const p of P) pris.push([p.x, p.z, 0.05]); n++; break;
  }
  if (ILOTS[g]) { const F = ILOTS[g], [h0, dh] = sty(ep).h; densifier(m, q, decors, rng, niveau, pris, voies, { F: (m, T, w, d, h, rng) => F(m, T, w, d, h, ep, rng), genre: g, large: LARGES[g] || 1, jardin: jardin(g, ep), pave: ['agri', 'loisir', 'camp', 'ecurie'].includes(g) ? null : PAVES[ep], place, apo: s.mur ? APO_MUR : 0.735, hd: 0.038 + niveau * 0.005, petits: niveau > 1 && PETITS[g], remplir: [0.6, 0.85, 1][niveau - 1] * (AERE[g] ?? 0.8), zone: (x, z) => q.cote && versMer(x, z) > QUAI - 0.05, hauteur: () => (h0 + dh * niveau) * (0.85 + rng() * 0.4) }); }
  if (s.mur) muraille(m, ep, L, niveau);
  else if (g !== 'agri') for (let k = 0; k < 12; k++) { const a = (k + 0.5) * PI3 / 2, d = 0.79 / Math.max(...[0, 1, 2].map(i => Math.abs(Math.cos(a - (i + 0.5) * PI3)))), x = Math.sin(a) * d, z = Math.cos(a) * d; if (rng() < 0.75 && !(q.cote && versMer(x, z) > 0.36) && !(L && [0, 1, 2, 3, 4, 5].some(i => L >> i & 1 && Math.abs(Math.sin(a - (i + 0.5) * PI3)) < 0.12 && Math.cos(a - (i + 0.5) * PI3) > 0)) && !pris.some(([X, Z, r]) => Math.hypot(X - x, Z - z) < r + 0.03)) arbre(m, x, z, ep, rng, 1.2 + rng() * 0.6); } // (des arbres sur la lisière)
  if (g === 'foret') { for (let k = 0; k < niveau; k++) circulation(m, ep, [[[-0.18, 0.76], [0, 0]], [[0, 0], [0.19, -0.78]]], rng, 1, 0); } else if (voies.length) circulation(m, ep, voies, rng, ...(s.vif || [7, 2]).map(n => Math.max(1, Math.round(n * (niveau + 1) / 4))));
  // les faces qu'on ne voit jamais : le dessous de ce qui touche le sol, le dessus et le dessous des vitres
  for (const c of [m, m.d1, m.d2]) if (c) { garder(c.body, (p, i, n) => !(n[i + 1] < -0.9 && Math.max(p[i + 1], p[i + 4], p[i + 7]) < 0.03)); garder(c.win, (p, i, n) => Math.abs(n[i + 1]) < 0.9); }
  return q.cote ? tourner(m, -MER) : m;
}

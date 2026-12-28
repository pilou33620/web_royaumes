// ─────────────────────────────────────────────────────────────
//  Les murs aveugles d'un quartier dessiné : on réunit ses façades droites, on y essaie des rectangles, et on garde ceux que rien ne coupe : ni fenêtre, ni
//  arbre devant, ni gros relief. Un dixième de seconde au plus par quartier : à demander une fois, pas à chaque image.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';

const M = new THREE.Matrix4(), V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], N = new THREE.Vector3(), E = new THREE.Vector3(), RECUL = 0.1, RELIEF = 0.03, COTE = 5, N2 = COTE * COTE, TAILLES = [[0.24, 0.26], [0.17, 0.2], [0.12, 0.14], [0.09, 0.1]];
/** cell : la case ; parts : [[BatchedMesh, instance]…] ; vitre(b) : ce lot est-il fait de fenêtres ? */
export function mursAveugles(cell, parts, n, vitre) {
  const T = []; // chaque triangle : 9 nombres (repère de la case), puis 1 pour une vitre
  for (const [b, id] of parts) {
    const g = b.getGeometryRangeAt(b.getGeometryIdAt(id)), P = b.geometry.attributes.position, I = b.geometry.index, de = I ? g.indexStart : g.vertexStart, nb = I ? g.indexCount : g.vertexCount, v = +vitre(b); b.getMatrixAt(id, M);
    for (let k = de; k < de + nb; k += 3) { for (let j = 0; j < 3; j++) V[j].fromBufferAttribute(P, I ? I.getX(k + j) : k + j).applyMatrix4(M); if (Math.max(V[0].y, V[1].y, V[2].y) - cell.h < 0.05) continue; T.push([V[0].x - cell.x, V[0].y - cell.h, V[0].z - cell.z, V[1].x - cell.x, V[1].y - cell.h, V[1].z - cell.z, V[2].x - cell.x, V[2].y - cell.h, V[2].z - cell.z, v]); }
  }
  // les pans : les triangles d'un même plan vertical réunis (un mur est fait d'étages empilés), puis des rectangles de trois tailles essayés le long de chacun
  const pans = new Map();
  for (const t of T) {
    if (t[9]) continue; N.set(t[3] - t[0], t[4] - t[1], t[5] - t[2]).cross(E.set(t[6] - t[0], t[7] - t[1], t[8] - t[2])); if (N.length() < 4e-4) continue; N.normalize(); if (Math.abs(N.y) > 0.05) continue;
    const d = t[0] * N.x + t[2] * N.z, cle = `${Math.round(Math.atan2(N.x, N.z) * 40)}|${Math.round(d * 60)}`; let p = pans.get(cle); if (!p) pans.set(cle, p = { nx: N.x, nz: N.z, ux: N.z, uz: -N.x, d, u0: 9, u1: -9, y0: 9, y1: -9 }); p.d = Math.max(p.d, d);
    for (const k of [0, 3, 6]) { const u = t[k] * p.ux + t[k + 2] * p.uz; p.u0 = Math.min(p.u0, u); p.u1 = Math.max(p.u1, u); p.y0 = Math.min(p.y0, t[k + 1]); p.y1 = Math.max(p.y1, t[k + 1]); }
  }
  const L = [], choisis = [];
  for (const p of pans.values()) for (const [l, h] of TAILLES) for (let y = Math.max(0.05, p.y0) + h / 2; y < p.y1 - h / 2 + 0.004; y += h / 2) for (let u = p.u0 + l * 0.52; u < p.u1 - l * 0.5; u += l / 2) {
    const x = p.nx * p.d + p.ux * u, z = p.nz * p.d + p.uz * u, r = Math.hypot(x, z); if (r > 0.84) continue; const dehors = r ? (x * p.nx + z * p.nz) / r : 0; L.push({ x, y, z, nx: p.nx, nz: p.nz, ux: p.ux, uz: p.uz, l, h, note: l * h * (1.6 + dehors) * (1 + Math.min(y, 0.3)) });
  }
  L.sort((a, b) => b.note - a.note);
  const essais = {}; for (const m of L) { if (choisis.length >= n) break; if (choisis.some(o => Math.hypot(o.x - m.x, o.z - m.z) < 0.2) || (essais[m.l] = (essais[m.l] || 0) + 1) > 130) continue; const d = libre(m, T); if (d != null) { m.x += m.nx * d; m.z += m.nz * d; choisis.push(m); } }
  return choisis.map(m => ({ x: cell.x + m.x + m.nx * 0.005, y: cell.h + m.y, z: cell.z + m.z + m.nz * 0.005, a: Math.atan2(m.nx, m.nz), l: m.l * 0.9, h: m.h * 0.9 }));
}
/** Des rayons vers le mur, depuis RECUL devant lui : tous doivent toucher un mur presque plat, et pas une vitre. Rend de combien le mur avance sur son plan, ou null. */
function libre(m, T) {
  const D = new Array(N2).fill(Infinity), vit = new Array(N2).fill(0), ox = m.x + m.nx * RECUL, oz = m.z + m.nz * RECUL, L2 = m.l / 2, H2 = m.h / 2;
  for (const t of T) {
    if ((t[1] > m.y + H2 && t[4] > m.y + H2 && t[7] > m.y + H2) || (t[1] < m.y - H2 && t[4] < m.y - H2 && t[7] < m.y - H2)) continue; const X = t[0] - m.x, Z = t[2] - m.z, X1 = t[3] - m.x, Z1 = t[5] - m.z, X2 = t[6] - m.x, Z2 = t[8] - m.z, a = X * m.ux + Z * m.uz, b = X1 * m.ux + Z1 * m.uz, c = X2 * m.ux + Z2 * m.uz; if ((a > L2 && b > L2 && c > L2) || (a < -L2 && b < -L2 && c < -L2)) continue; // (loin du rectangle)
    const e1x = t[3] - t[0], e1y = t[4] - t[1], e1z = t[5] - t[2], e2x = t[6] - t[0], e2y = t[7] - t[1], e2z = t[8] - t[2], dx = -m.nx, dz = -m.nz, px = -dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) continue;
    for (let k = 0; k < N2; k++) {
      const s = ((k % COTE) / (COTE - 1) - 0.5) * m.l * 0.96, tx = ox + m.ux * s - t[0], ty = m.y + (((k / COTE) | 0) / (COTE - 1) - 0.5) * m.h * 0.96 - t[1], tz = oz + m.uz * s - t[2], bu = (tx * px + ty * py + tz * pz) / det; if (bu < 0 || bu > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, bv = (dx * qx + dz * qz) / det; if (bv < 0 || bu + bv > 1) continue; const d = (e2x * qx + e2y * qy + e2z * qz) / det; if (d > 0 && d < D[k]) { D[k] = d; vit[k] = t[9]; }
    }
  }
  const prs = Math.min(...D), loin = Math.max(...D); return loin - prs < RELIEF && prs > 0.02 && !vit.some(Boolean) ? RECUL - prs : null;
}

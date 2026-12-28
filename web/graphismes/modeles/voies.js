// ─────────────────────────────────────────────────────────────
//  Les voies dans les quartiers des modèles (quartiers/quartiers_refaits.js) :
//  - creerVoies(tour) : trams et voitures contournent les bâtiments par la rue en anneau, ou par le trottoir qui fait le tour du quartier, au
//    plus court ; les trams entrent en station dans un quartier de transports ; les trains entrent dans la gare par l'axe de ses quais ;
//  - lignesDeTram : les trams qu'on voit partir d'un quartier de transports (niveau 2 et 3) vers les quartiers voisins. Un décor : la
//    desserte et ses effets restent ceux des stations posées par le joueur.
// ─────────────────────────────────────────────────────────────
import { CATALOG } from '../engine/Buildings.js';
import { ruesTraversee } from './quartiers/villes_plan.js';
import { libre } from './acces.js';

const SIX = Math.PI / 3, reste = (k) => ((k % 6) + 6) % 6;
const cote = (c, v) => reste(c.n.indexOf(v) + Math.round((c.building.rot || 0) / SIX)); // (le côté de la case, dans le repère du modèle)
const monde = (c, P) => { const co = Math.cos(c.building.rot || 0), si = Math.sin(c.building.rot || 0); return P.map(([x, z]) => [c.x + x * co + z * si, c.z - x * si + z * co]); };
/** Du côté k au milieu de la gare : droit par l'axe des quais, ou en rejoignant son bout le plus proche. */
const entree = (k) => { const s = k === 0 || k === 1 || k === 5 ? 1 : -1, t = k === 1 || k === 2 ? 1 : -1; return [...(k % 3 ? [[s * 0.44, t * 0.76], [s * 0.62, t * 0.46], [s * 0.72, t * 0.2], [s * 0.68, t * 0.04]] : [[s * 0.866, 0]]), [s * 0.5, 0], [0, 0]]; };

/** Les chemins des voies dans la case c, de sa voisine a à sa voisine b (Buildings.js, Rails) ; null : ceux du moteur.
 *  tour(it) : comment on contourne le quartier it, { r : le rayon du tour, station, gare }, ou null (dessiné par le moteur, qui a ses rues). */
export const creerVoies = (tour) => ({
  parRue(c, a, b) {
    const f = c.building && tour(c.building); if (!f) return null;
    if (f.station) { // (par le bout de la station le plus proche du côté)
      const [x, z] = f.station, sortie = (v) => { const k = cote(c, v), s = k >= 2 && k <= 4 ? -1 : 1; return { s, P: [[s * x, z], [s * (x + 0.055), z], ...ruesTraversee(s > 0 ? 0 : 3, k).slice(1)] }; }, A = a && sortie(a), B = b && sortie(b), quai = (o) => [[-o.s * 0.3, z]];
      return monde(c, A && B ? [...A.P.reverse(), ...(A.s === B.s ? quai(A) : []), ...B.P] : A ? [...A.P.reverse(), ...quai(A)] : [...quai(B), ...B.P]);
    }
    if (a && b) return monde(c, ruesTraversee(cote(c, a), cote(c, b), f.r));
    const k = cote(c, a || b), bout = ruesTraversee(k, k + 1, f.r).slice(0, 3); return monde(c, a ? bout : bout.reverse()); // (terminus : un peu plus loin sur l'anneau)
  },
  /** Une voiture, d'un côté à l'autre du quartier : la rue en anneau, celle autour de la place centrale, ou celle du bus (raccords.js). */
  traversee: (c, a, b) => { const f = c.building && tour(c.building); if (!f) return null; const A = cote(c, a), B = cote(c, b); return monde(c, ruesTraversee(A, B, f.ronde && libre(f.fin, A) && libre(f.fin, B) ? f.ronde : f.r)); },
  parGare(c, a, b) {
    if (!c.building || !(a || b) || !tour(c.building)?.gare) return null;
    return monde(c, [...(a ? entree(cote(c, a)) : []), ...(b ? entree(cote(c, b)).reverse() : [])].filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]));
  },
});

/** L'angle d'une gare : son axe (est-ouest dans le modèle) dans celui de la première ligne qui y arrive, son bâtiment vers le nord. */
export function angleGare(e, c) {
  for (const l of e.rails.lines) { const i = l.cells.indexOf(c); if (i < 0) continue; const k = c.n.indexOf(l.cells[i + 1] || l.cells[i - 1]); if (k >= 0) return -((k % 3 === 2 ? -1 : k % 3) * SIX); }
  return 0;
}

const ATTRAIT = { transports: 9, centre: 8, gare: 7, commerce: 5, residentiel: 5, tourisme: 4, parc: 4, theatre: 4, hopital: 4, campus: 4 };
/** Les lignes [cases…] des trams qu'on voit partir de chaque quartier de transports d'une île : deux au plus, dans deux directions. */
export function lignesDeTram(e, ile) {
  const cells = e.grid.cells, Q = new Map(ile.quartiers.filter(q => q.etat === 'actif').map(q => [q.c, q])), R = new Set(ile.routes), dessertes = new Set((ile._t?.tram || []).flatMap(l => l.cases)), out = [], reliees = new Set();
  const passe = (c) => R.has(c) || (Q.has(c) && !!CATALOG[cells[c].building?.type]?.traverse);
  for (const q of ile.quartiers) {
    if (q.type !== 'transports' || q.etat !== 'actif' || q.niveau < 2 || dessertes.has(q.c) || !cells[q.c].building) continue;
    const de = new Map([[q.c, null]]), long = new Map([[q.c, 0]]), depart = new Map(), file = [q.c];
    for (const c of file) if (Q.get(c)?.type !== 'centre') for (const n of cells[c].n) { // (de proche en proche : une route monte une marche, deux quartiers sont de plain-pied)
      if (!n || de.has(n.i) || !passe(n.i) || long.get(c) >= 7 || Math.abs(n.h - cells[c].h) > (R.has(c) || R.has(n.i) ? 0.3 : 0.05)) continue;
      de.set(n.i, c); long.set(n.i, long.get(c) + 1); depart.set(n.i, c === q.c ? n.i : depart.get(c)); file.push(n.i);
    }
    const buts = file.slice(1).filter(c => Q.has(c)).map(c => ({ c, note: (ATTRAIT[Q.get(c).type] || 1) + Math.min(5, long.get(c)) * 1.6 })).sort((a, b) => b.note - a.note || a.c - b.c), pris = new Set();
    for (const { c } of buts) {
      if (pris.size === 2) break; const lien = [q.c, c].sort().join(); if (pris.has(depart.get(c)) || reliees.has(lien)) continue;
      pris.add(depart.get(c)); reliees.add(lien); const l = [c]; while (l[0] !== q.c) l.unshift(de.get(l[0])); out.push(l);
    }
  }
  return out;
}

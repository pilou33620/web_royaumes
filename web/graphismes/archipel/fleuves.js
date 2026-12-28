// ─────────────────────────────────────────────────────────────
//  L'eau de l'archipel traverse les centres-villes (carteArchipel en terrasses, avec les modèles de src/modeles) :
//  - tracerEaux(g) : avant creerVille, les fleuves de la carte sont déviés pour entrer et sortir au milieu des côtés où le modèle de la
//    ville a son fleuve (PASSAGES) ; Marseille, Nice et Brest descendent sur la côte, la mer devant leur port ;
//    la ville est dans sa vallée : le centre et ses voisines au niveau du fleuve ou du rivage.
//  - raccorderEaux(e) : après creerVille, les fleuves se resserrent à l'entrée des villes.
//  Les centres-villes sont posés sans être tournés (le nord en haut) : un côté du modèle est le même côté de la case.
// ─────────────────────────────────────────────────────────────
import { ILES, PALIERS } from './carte.js';
import { hexDistance } from '../engine/hex.js';

/** Les paliers : des marches douces, plus basses que l'écart (0,05) au-delà duquel le moteur ne relie plus une route à un quartier. */
const DOUX = [0.05, 0.094, 0.138];
// les côtés d'une case : 0 est, 1 sud-est, 2 sud-ouest, 3 ouest, 4 nord-ouest, 5 nord-est (les voisines c.n du moteur)
const E = 0, SE = 1, SO = 2, O = 3, NO = 4, NE = 5;
/** Par ville : ses fleuves [rang dans g.chains, côté d'entrée, côté de sortie (null : il finit au centre)] ; une source nouvelle a pour rang null
 *  et la longueur de son cours ; mer : les côtés tournés vers la mer. */
const PASSAGES = {
  Paris: { fleuves: [[0, SE, SO]] },
  Lyon: { fleuves: [[3, NO, null], [2, NE, SO]] },
  Toulouse: { fleuves: [[4, SO, NO]] },
  Nantes: { fleuves: [[7, E, O]] },
  Strasbourg: { fleuves: [[11, O, E]] },
  Bordeaux: { fleuves: [[12, SE, NE]] },
  Bayonne: { fleuves: [[15, NE, NO], [null, SE, null, 4]] },
  Marseille: { mer: [O] },
  Nice: { mer: [SE, SO] },
  Brest: { mer: [SE, SO], fleuves: [[null, NO, null, 4]] },
};

/** Le chemin le moins cher de a jusqu'à la case c où prix du chemin + but(c) est le plus petit (Dijkstra) ; prix, but : Infinity, on n'y va pas. */
function chemin(a, but, prix) {
  const d = new Map([[a, 0]]), de = new Map(), file = [a], fait = new Set(); let fin = null, mieux = Infinity;
  while (file.length) {
    let k = 0; for (let i = 1; i < file.length; i++) if (d.get(file[i]) < d.get(file[k])) k = i;
    const c = file.splice(k, 1)[0]; if (fait.has(c)) continue; fait.add(c);
    if (d.get(c) >= mieux || d.get(c) > 40) break;
    if (d.get(c) + but(c) < mieux) { mieux = d.get(c) + but(c); fin = c; }
    for (const n of c.n) if (n && !fait.has(n)) { const x = d.get(c) + prix(n); if (x < (d.get(n) ?? Infinity)) { d.set(n, x); de.set(n, c); file.push(n); } }
  }
  const l = [fin]; while (l[0] !== a) l.unshift(de.get(l[0]));
  return l;
}

/** La ville descend sur la côte : la case la plus proche dont les côtés `mer` donnent (presque) sur la mer ; ce qui manque de mer est creusé. */
function versLaCote(g, v, mer) {
  const terre = (c) => c && c.h >= 0, cout = (c) => {
    if (!terre(c) || c.mont || c.owner !== v || g.chains.some(ch => ch.includes(c.i))) return Infinity;
    const creux = mer.filter(k => terre(c.n[k])).length, sec = [E, SE, SO, O, NO, NE].filter(k => !mer.includes(k) && !terre(c.n[k])).length;
    const large = mer.filter(k => terre(c.n[k]?.n[k])).length; // (la mer continue au-delà : un vrai rivage, pas une mare)
    return hexDistance(c, v.cell) + creux * 3 + sec * 3 + large * 3;
  };
  v.cell = g.within(v.cell, 7).reduce((a, c) => (cout(c) < cout(a) ? c : a));
  const eau = new Set();
  for (const k of mer) { // jusqu'à la mer libre, droit devant
    const devant = chemin(v.cell.n[k], (c) => (c.h < 0 && c.n.filter(n => n && n.h < 0).length >= 4 ? 0 : Infinity), (c) => (c === v.cell || c.mont ? Infinity : c.h < 0 ? 0.2 : 1));
    for (const c of devant) if (c.h >= 0) eau.add(c);
  }
  for (const c of eau) { c.h = -0.12; c.biome = 'shallow'; c.coast = false; c.owner = null; }
  for (const c of eau) for (const n of c.n) if (terre(n)) { n.coast = true; if (!n.mont) n.biome = 'beach'; }
}

/** Dévie le fleuve ch de g.chains (ou en crée un) pour qu'il entre dans c par le côté `entre` et en sorte par `sort`. */
function devier(g, c, [rang, entre, sort, longueur], pris, devies) {
  const autres = new Set(g.chains.flatMap((ch, k) => (devies.has(k) ? [] : ch))), ch = rang == null ? [] : g.chains[rang], sien = new Set(ch);
  const portes = new Set([entre, sort].filter(k => k != null).map(k => c.n[k])), abords = new Set([c, ...c.n.filter(n => !portes.has(n))]);
  const prix = (n) => (abords.has(n) || pris.has(n) || n.h < 0 ? Infinity : (n.mont ? 6 : 1) + (autres.has(n.i) ? 8 : 0) + (n.coast ? 1 : 0) + (sien.has(n.i) ? 0 : 0.3)
    + n.n.filter(m => m && m !== c && pris.has(m)).length * 0.8); // (deux bras ne se collent pas)
  if (rang == null) { // une source, à `longueur` cases
    const amont = chemin(c.n[entre], (n) => (hexDistance(n, c) >= longueur ? 0 : Infinity), prix); for (const n of [c, ...amont]) pris.add(n);
    g.chains.push([...amont.reverse(), c].map(n => n.i)); return;
  }
  // on quitte le vieux lit et on le rejoint là où le fleuve entier est le plus court
  const place = new Map(ch.map((i, k) => [i, k])), pres = ch.reduce((a, i, k) => (hexDistance(g.cells[i], c) < hexDistance(g.cells[ch[a]], c) ? k : a), 0);
  const amont = chemin(c.n[entre], (n) => (place.get(n.i) <= pres ? place.get(n.i) : Infinity), prix), quitte = place.get(amont.at(-1).i), debut = ch.slice(0, quitte);
  for (const n of [c, ...amont, ...debut.map(i => g.cells[i])]) pris.add(n);
  if (sort == null) { g.chains[rang] = [...debut, ...amont.reverse().map(n => n.i), c.i]; return; }
  const aval = chemin(c.n[sort], (n) => (place.get(n.i) > quitte ? ch.length - place.get(n.i) : Infinity), prix); for (const n of aval) pris.add(n);
  g.chains[rang] = [...debut, ...amont.reverse().map(n => n.i), c.i, ...aval.map(n => n.i), ...ch.slice(place.get(aval.at(-1).i) + 1)];
}

/** La vallée : le centre et ses voisines au niveau `h`, puis les paliers se suivent (deux voisines : un palier d'écart). */
function vallee(g, c, h) {
  for (const n of [c, ...c.n]) if (n && n.h > h && (n === c || !n.mont)) n.h = h;
  adoucir([c, ...c.n].filter(n => n && n.h >= 0));
}
/** Abaisse les voisines de proche en proche, à partir des cases de file, jusqu'à ce qu'aucune marche ne dépasse le permis. */
function adoucir(file) {
  const pas = DOUX[1] - DOUX[0];
  for (let k = 0; k < file.length; k++) for (const n of file[k].n) {
    if (!n || n.h < 0 || n.mont) continue; // (les massifs gardent leur hauteur)
    const max = file[k].h + pas;
    if (n.h > max + 1e-6) { n.h = Math.round(max * 1000) / 1000; file.push(n); }
  }
}

/** Dévie les fleuves de la grille g (carteArchipel, et les îles que le jeu y ajoute) et pose les ports sur la côte ; à appeler avant creerVille. */
export function tracerEaux(g) {
  if (g.eaux) return; g.eaux = true;
  for (const c of g.cells) if (c.h >= 0 && !c.mont) c.h = DOUX[PALIERS.reduce((b, p, i) => (Math.abs(p - c.h) < Math.abs(PALIERS[b] - c.h) ? i : b), 0)];
  const cote = g.cells.filter(c => c.coast && c.h > DOUX[0] && !c.mont); for (const c of cote) c.h = DOUX[0]; adoucir(cote); // (tout le rivage au ras de la mer : ports et plages s'y raccordent)
  for (const v of ILES) {
    const P = PASSAGES[v.nom]; if (!P || !v.cell) continue; v.eaux = P;
    if (P.mer) { versLaCote(g, v, P.mer); v.cell.mer = true; } // (la mer entre dans la case : Terrain.avecMer)
    const lits = new Set(g.chains.flat()), pris = new Set(); for (const f of P.fleuves || []) devier(g, v.cell, f, pris, new Set(P.fleuves.map(x => x[0])));
    const h = DOUX[P.mer ? 0 : 1]; for (const ch of g.chains) for (const i of ch) { const c = g.cells[i]; if (pris.has(c) && !c.mont && c.h > DOUX[1]) c.h = DOUX[1]; }
    const coule = new Set(g.chains.flat()); // (l'ancien lit, à sec : comblé au niveau de ses voisines)
    for (const i of lits) { const c = g.cells[i]; if (!coule.has(i) && c.h >= 0 && !c.mont && !c.coast) c.h = Math.min(DOUX[2], ...c.n.filter(n => n && n.h >= 0).map(n => Math.round((n.h + DOUX[1] - DOUX[0]) * 1000) / 1000)); }
    vallee(g, v.cell, h);
  }
}

// ── Le raccord, une fois le monde bâti (après creerVille) ────
/** Les fleuves se resserrent à l'approche d'un centre-ville, jusqu'à la largeur du sien, et y entrent dans l'axe du côté (Rivers.portes). */
export function raccorderEaux(e) {
  e.rivers.portes = new Set(ILES.filter(v => v.eaux?.fleuves).map(v => v.cell)); e.rivers.build(e.grid.chains || []);
}

// ─────────────────────────────────────────────────────────────
//  La rue qui entre dans un quartier sans rue, et le parking à son entrée : un couloir du milieu de chaque côté à la rue qui fait le tour de la place centrale, ou jusqu'au premier grand bâtiment.
//  Ce qui s'y trouve (arbres, voitures, petits bâtiments) est mis à part, par côtés : index.js ne le montre que si aucune route n'y entre (raccords.js trace la rue).
// ─────────────────────────────────────────────────────────────
import { lire, commun, extraire } from './fusion.js';
import { demiLargeurRoute, BORDURE_ROUTE } from '../engine/Buildings.js';

/** Le sol des modèles de bord de mer, plus haut que les autres. */
export const SOL_MER = 0.0312;
const N = 128, PAS = 2 / N, PI3 = Math.PI / 3, BORD = 0.87, HAUTE = 0.0275; // (HAUTE : une dalle qui recouvrirait la rue ; la grille de fusion.js)
/** Les apothèmes possibles de la rue qui fait le tour de la place centrale, ou du grand bâtiment du milieu. */
const RAYONS = [0.236, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6];
/** Où finit une rue qui atteint cette boucle, sinon le bord de la place centrale. */
export const PLACE = 0.2;
/** Au-delà, la rue s'arrête dès l'entrée : ce côté est fermé. */
export const ENTREE = 0.5;
/** Le parking le long de la rue : sa longueur, sa profondeur. */
export const PARC = [0.18, 0.09];
/** La rue du côté k va-t-elle jusqu'à cette boucle ? */
export const libre = (fin, k) => fin[k] === PLACE;
/** Une couleur au sol où l'on ne roule pas : l'eau, une piste d'avions (longue et noire). */
export const interdit = (r, g, b, long) => (b > r * 2.5 && b > 0.25 && long > 0.2) || (Math.max(r, g, b) < 0.075 && long > 0.9);
const milieu = (c) => [(c % N + 0.5) * PAS - 1, (Math.floor(c / N) + 0.5) * PAS - 1];
/** Le côté du modèle (0 à 5) dans la direction [dx, dz] ; au bord de l'eau, les modèles sont tournés d'un demi-côté. */
export const coteVers = (dx, dz, eau) => ((Math.round((Math.atan2(dz, dx) - (eau ? PI3 / 2 : 0)) / PI3) % 6) + 6) % 6;
/** parts : [{ geo, mat, petit }] ; place : a-t-il une place centrale ? ; seul : aucune rue ne relie les entrées ; rend { parts : les mêmes, coupées par masque (bit k : ôtée quand une rue entre par le côté k ; bit 6 : par n'importe lequel ; bit 7 + k : pour le parking de ce côté ; bit 13 + k : pour la rue qui relie les côtés k et k + 1), parcs : par côté, [r, s], le milieu du parking et sa rive (1 : à droite en sortant), et true s'il prend la place d'une liaison, ou null, ronde : l'apothème de la rue qui fait le tour du milieu (0 : aucune), arc : [d, n] s'il est coupé (n pas de 15° depuis d ; null : entier), relie : par côté, l'apothème de la rue vers le côté suivant (0 : aucune), fin : où s'arrête la rue de chaque côté, masque(x, z) : celui d'un point }. */
export function couloirs(parts, eau, place, entier, mer, seul) {
  const L = lire(parts.map(({ geo, mat, petit }) => ({ geo, cle: mat, petit }))); if (mer) return percer(parts, L, eau, 0, entier, mer, seul); // (sur la plage, pas de boucle)
  const notes = RAYONS.map((rayon) => percer(parts, L, eau, rayon, entier, mer, seul, true)), k = place && notes[0] < 1 ? 0 : notes.indexOf(Math.min(...notes));
  return percer(parts, L, eau, notes[k] < 9 ? RAYONS[k] : 0, entier, mer, seul);
}
/** Les cases de la grille sous la rue de chaque côté, hors de la boucle à l'apothème rayon, puis (6) sous cette boucle : Map case → distance. */
const traces = new Map();
function tracer(rayon, eau, D) {
  const cle = rayon + '|' + !!eau; if (traces.has(cle)) return traces.get(cle);
  const A = [0, 1, 2, 3, 4, 5].map((k) => k * PI3 + (eau ? PI3 / 2 : 0)).map((a) => [Math.cos(a), Math.sin(a)]), K = Array.from({ length: rayon ? 7 : 6 }, () => new Map());
  for (let c = 0; c < N * N; c++) { const [x, z] = milieu(c), R = A.map(([a, b]) => x * a + z * b); R.forEach((r, k) => { if (r > Math.max(PLACE, rayon - D) && r < BORD && Math.abs(z * A[k][0] - x * A[k][1]) < D) K[k].set(c, r); }); const r = Math.max(...R); if (rayon && Math.abs(r - rayon) < D - 0.01) K[6].set(c, r); }
  traces.set(cle, K); return K;
}
/** Les rues d'un quartier, autour d'une boucle à l'apothème rayon (0 : aucune) ; essai : seulement ce que cette boucle coûte en bâtiments effacés et en côtés fermés. */
function percer(parts, L, eau, rayon, entier, mer, seul, essai) { // (entier : rien ne s'enlève, un parking ne va que sur du vide ; mer : un modèle de bord de mer, son plus gros bâtiment reste)
  const haute = mer ? SOL_MER + 0.003 : HAUTE;
  const D = demiLargeurRoute() + BORDURE_ROUTE + 0.01, bruts = new Map(), M = new Map();
  const K = tracer(rayon, eau, D).slice();
  const gros = mer && L.bat.reduce((v, b) => (b.aire * b.h > (v ? v.aire * v.h : 0) ? b : v), null), grand = (b) => entier || b === gros || b.aire > 0.05 || b.h > 0.42; for (const b of L.bat) if (grand(b)) b.cells = new Set(b.ms.filter((m) => m.y0 < 0.14).flatMap((m) => [...m.cells])); // (son pied : la rue passe sous la flèche d'une grue)
  const touche = (b, k) => { let r = 0, n = 0; for (const c of b.cells) if (K[k].has(c)) { n++; r = Math.max(r, K[k].get(c)); } return n > 2 ? r : 0; };
  const murs = [...L.bat.filter(grand), ...[...L.plats, ...L.sol].filter((m) => { const C = m.geo.attributes.color, i = m.tri[0]; return C && interdit(C.getX(i), C.getY(i), C.getZ(i), m.et) && (m.cells.size < N * N * 0.18 || C.getZ(i) > 0.1); })];
  const dalles = [...L.plats.filter((m) => m.et >= 0.45 && m.y1 > haute && !(mer && m.cells.size > N * N * 0.06)), ...L.sol.filter((m) => m.y1 > haute && m.cells.size < N * N * 0.25)]; // (plus hautes que la rue : elle s'arrête à leur bord ; mer : le quai lui-même, de part et d'autre d'un canal, la porte)
  // ce qui barrerait la boucle, ou une rue jusqu'à elle, s'efface ; jamais le plus gros du quartier, ni s'il ne fait qu'en découvrir un autre
  const vedette = murs.reduce((v, b) => (b.ms && b.aire * b.h > (v ? v.aire * v.h : 0) ? b : v), null), plaques = dalles.filter((m) => m.cells.size >= 900), cedes = K.map((_, k) => {
    if (entier || (eau && k === 6)) return new Set(); // (sur un quai, la boucle ne prend rien aux grues ni aux cuves ; tout ce qui est sur la rue, sauf une grande cuve d'un quai, sinon ce qui en barre l'entrée ; à la boucle, elle contourne ce qui reste)
    for (const seuil of rayon && k < 6 ? [0, ENTREE] : [k === 6 ? 0 : ENTREE]) { const loin = (k === 6 ? [...murs, ...plaques] : [...murs, ...dalles]).filter((b) => touche(b, k) > seuil), cede = loin.filter((b) => b.ms && b !== vedette); if (cede.length && !(eau && !seuil && cede.some((b) => b.aire > 0.08)) && (k === 6 || cede.length === loin.length)) return new Set(cede); }
    return new Set(); });
  const reste = (k) => [...murs, ...(k < 6 ? dalles : plaques)].filter((b) => !cedes[k].has(b)), fin = [0, 1, 2, 3, 4, 5].map((k) => Math.min(0.71, Math.max(PLACE, ...reste(k).map((b) => { const r = touche(b, k); return r && r + 0.012; }))));
  // la boucle, d'un milieu ou d'un coin de ses côtés au suivant (24 pas) ; un grand bâtiment qui la coupe en laisse le plus long morceau
  let ronde = rayon, arc = null; const pas = (c) => { const [x, z] = milieu(c); return (((Math.round((Math.atan2(z, x) - (eau ? PI3 / 2 : 0)) / PI3 * 4)) % 24) + 24) % 24; };
  if (rayon) {
    const pris = new Uint8Array(24); for (const b of reste(6)) if (touche(b, 6)) for (const c of b.cells) if (K[6].has(c)) pris[pas(c)] = 1;
    if (pris.includes(1)) { let n = 0, d = 0; for (let i = 0; i < 24; i++) { let l = 0; while (l < 24 && !pris[(i + l) % 24]) l++; if (l > n) { n = l; d = i; } } if (n < 5) ronde = 0; else { arc = [d, n]; K[6] = new Map([...K[6]].filter(([c]) => (pas(c) - d + 24) % 24 < n)); fin.forEach((f, k) => { if ((k * 4 - d + 24) % 24 >= n) fin[k] = Math.max(f, Math.min(0.71, rayon + D)); }); } }
  }
  if (!ronde) K.length = 6;
  if (essai) { const poids = (B) => B.reduce((s, b) => s + b.aire * (0.15 + b.h), 0); return (!ronde ? 9 : arc && rayon >= ENTREE ? 3 : 0) + (arc ? 1 + 2 * rayon : 0) + poids([...new Set(cedes.flatMap((S) => [...S]))]) / (poids(L.bat) || 1) + 0.4 * fin.filter((f) => f > PLACE).length + (rayon - RAYONS[0]) * 0.3; }
  const parti = (b) => cedes[6].has(b) || (L.plats.includes(b) && b.y1 > haute && b.cells.size < 900 && commun(b.cells, new Set(K[6].keys())) > 3); // (la boucle l'enlève : il n'arrête plus la rue qui y mène)
  if (ronde && !arc) fin.forEach((f, k) => { if (f > PLACE && reste(k).every((b) => !touche(b, k) || parti(b))) fin[k] = PLACE; });
  const libres = K.map((S, k) => new Set([...S].filter(([, r]) => k === 6 || r > fin[k]).map(([c]) => c))), otes = K.map(() => new Set()), marque = (ms, k) => { for (const m of ms) M.set(m, (M.get(m) || 0) | 1 << k); };
  // une rue arrêtée tourne et rejoint celle du côté voisin, sur du terrain libre (entier : ni sur un parking peint, qu'on ne peut pas enlever) : relie[k], son apothème entre les côtés k et k + 1 (0 : pas la place)
  const barre = new Set([...murs, ...dalles, ...(entier ? L.plats : [])].flatMap((b) => [...b.cells])), petits = new Set(L.bat.filter((b) => !grand(b) && b.aire > 0.004).flatMap((b) => [...b.cells])), bras = new Map();
  const relie = [0, 1, 2, 3, 4, 5].map((k) => {
    const j = (k + 1) % 6; if (seul || (fin[k] === PLACE && fin[j] === PLACE)) return 0;
    for (const r of [...RAYONS, 0.64, 0.68, 0.72, 0.76]) {
      if (r < Math.max(fin[k], fin[j], ronde && ronde + 2 * D)) continue; const S = new Set([...tracer(r, eau, D)[6].keys()].filter((c) => (pas(c) - k * 4 + 24) % 24 <= 4));
      if (!commun(S, barre) && commun(S, petits) <= (entier ? 0 : S.size * 0.15)) { bras.set(13 + k, S); return r; }
    }
    return 0; });
  // le parking : le plus près de l'entrée possible, où il gêne le moins, loin des grands bâtiments, des autres rues et de l'eau
  const zones = new Map([...libres.entries(), ...bras]), occupe = new Set([...K.flatMap((S) => [...S.keys()]), ...barre, ...[...bras.values()].flatMap((S) => [...S])]), menus = new Set(L.bat.filter((b) => b.aire > 0.004).flatMap((b) => [...b.cells]));
  const parcs = [], garer = (k, pris) => {
    const a = k * PI3 + (eau ? PI3 / 2 : 0), dx = Math.cos(a), dz = Math.sin(a); let choix = null;
    for (let r = 0.67; r > Math.max(fin[k], ronde && ronde + D) + PARC[0] / 2 + 0.02; r -= 0.03) for (const s of [1, -1]) {
      const S = new Set(); for (let u = -PARC[0] / 2; u <= PARC[0] / 2; u += PAS / 2) for (let w = D + 0.01; w <= D + PARC[1] - 0.01; w += PAS / 2) S.add(Math.floor((dx * (r + u) - dz * w * s + 1) / PAS) + N * Math.floor((dz * (r + u) + dx * w * s + 1) / PAS));
      if (commun(S, pris)) continue; const n = commun(S, menus); if (entier && n) continue; const note = n + (0.67 - r) * 60; if (!choix || note < choix.note) choix = { note, r, s, S };
    }
    if (!choix) return null; zones.set(7 + k, choix.S); otes[7 + k] = new Set(); for (const c of choix.S) occupe.add(c); return [choix.r, choix.s];
  };
  for (let k = 0; k < 6; k++) parcs[k] = garer(k, occupe);
  for (let k = 0; k < 6; k++) if (!parcs[k] && fin[k] > PLACE) { // (sinon à la place de la rue qui la relierait à celle d'à côté : il ne sert que si elle est seule, r, s, true)
    const voies = [k, (k + 5) % 6].flatMap((i) => [...(bras.get(13 + i) || [])]), fixes = new Set([...K.flatMap((S) => [...S.keys()]), ...barre]), P = garer(k, new Set([...occupe].filter((c) => !voies.includes(c) || fixes.has(c)))); if (P) parcs[k] = [...P, true];
  }
  for (const k of bras.keys()) otes[k] = new Set();
  for (const [k, libre] of zones) {
    const O = otes[k], autres = L.bat.filter((b) => { if (!cedes[k]?.has(b) && (grand(b) || commun(b.cells, libre) < 2)) return true; marque(b.ms, k); for (const c of b.cells) O.add(c); return false; });
    for (const m of L.plats) if ((m.et < 0.45 && commun(m.cells, libre) > (m.y1 > haute ? 1 : m.cells.size * 0.12)) || (k === 6 && m.y1 > haute && m.cells.size < 900 && commun(m.cells, libre) > 3)) { marque([m], k); for (const c of m.cells) O.add(c); } // (un parking, une pelouse : avec ce qui est dessus ; une allée qui barrerait la rue de la place)
    for (const b of autres) if (b.aire < 0.02 && commun(b.cells, O) > b.cells.size * 0.45) marque(b.ms, k);
    for (const m of L.plats) if (m.et < 0.2 && commun(m.cells, O) > m.cells.size * 0.4) marque([m], k);
  }
  for (const m of [...L.sol, ...L.plats, ...L.bat.flatMap((b) => b.ms)]) { const q = M.get(m) || 0, p = bruts.get(m.geo) || bruts.set(m.geo, new Map()).get(m.geo); (p.get(q) || p.set(q, []).get(q)).push(...m.tri); }
  return { fin, ronde, arc, parcs, relie, masque: (x, z) => { const c = Math.floor((x + 1) / PAS) + N * Math.floor((z + 1) / PAS); return otes.reduce((s, O, k) => s | (O?.has(c) ? 1 << k : 0), 0); },
    parts: parts.flatMap(({ geo, mat, petit }) => [...(bruts.get(geo) || [])].map(([masque, tri]) => ({ mat, petit, masque, geo: extraire({ geo, tri }) }))) };
}

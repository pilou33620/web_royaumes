// L'Urbaniste : la case de chaque nouveau quartier (spécification des IA, § 3), et le plan de ville du dirigeant.
// Note d'une case = voisinage + compacité + accès + goût − gêne − risque + hasard, plus le plan de ville et les particularités du dirigeant.
import { TYPES, VOISINAGE, SENSIBILITE } from '../donnees.js';
import * as Env from '../environnement.js';
import { alea, occupation, dist, EDUC, voisinageEn, railEn, clamp } from '../simulation.js';
import { dirigeantDe, genes } from './dirigeants.js';
import * as Crise from './crise.js';
import * as Mer from '../merveilles.js'; // merveilles

// compacité, terrain aimé (case → vrai) par dirigeant
const GOUT = {
  conquerant: { compacite: 0.2, terrain: (c) => c.cote || c.fertile },
  batisseuse: { compacite: 0.9, terrain: (c) => c.fertile || c.bordFleuve },
  marchand: { compacite: 0.4, terrain: (c) => c.cote },
  savante: { compacite: 0.7, terrain: (c) => !c.cote && !c.bordFleuve && !c.fertile }, // (les collines calmes : l'intérieur)
  pionnier: { compacite: 0.1, terrain: () => false },
  gardien: { compacite: 1, terrain: (c) => !c.bordFleuve && !c.cote },
};
const cleDe = (m, ile) => ile._conseil || dirigeantDe(m, ile).cle;
/** Le quartier gêne-t-il ses voisins (pollution, odeurs, risque, gros bruit) ? */
export const polluant = (type) => Object.entries(TYPES[type]?.voisinage || {}).some(([g, [I]]) => (g === 'bruit' ? I >= 2 : VOISINAGE[g].mal && I > 0 && g !== 'lumiere' && g !== 'trafic'));
// la zone du plan pour un genre de quartier
const ZONE = (type) => { const T = TYPES[type]; return T.genre === 'habitat' ? 'habitat' : T.genre === 'industrie' || (polluant(type) && T.cat === 'reseaux') ? 'industrie' : T.genre === 'loisir' && type !== 'tourisme' ? 'loisir' : ''; };

// ── Le plan de ville ─────────────────────────────────────────
const VENT = Math.PI / 2; // (le vent dominant souffle d'ouest, vers l'est : environnement.js)
const angle = (o, c) => Math.atan2(c.x - o.x, -(c.z - o.z)); // (0 : vers le nord, sens horaire, comme le vent)
const ecart = (a, b) => Math.abs((((a - b) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
/** Le plan que le dirigeant dessine au départ : anneau de logements (rayon), secteur industriel sous le vent [angle, demi-largeur, distance min],
 *  secteur des loisirs [angle, demi-largeur, distance min, distance max], branches de logements (Pionnier), côté du port. Sans hasard. */
export function dessinerPlan(m, ile) {
  const C = m.carte.cases, o = C[ile.quartiers[0].c], cases = m.carte.iles[ile.id].cases.map(i => C[i]);
  const cote = cases.filter(c => c.cote && c.sol).sort((a, b) => dist(a, o) - dist(b, o))[0];
  const moi = m.carte.iles[ile.id], voisine = m.carte.iles.filter(v => v !== moi).sort((a, b) => Math.hypot(a.x - moi.x, a.z - moi.z) - Math.hypot(b.x - moi.x, b.z - moi.z))[0];
  const mer = cote ? angle(o, cote) : VENT + Math.PI, face = voisine ? Math.atan2(voisine.x - moi.x, -(voisine.z - moi.z)) : mer, r = (x) => Math.round(x * 100) / 100;
  const P = {
    conquerant: { habitat: 2, industrie: [face, 1.1, 2], loisir: [face + Math.PI, 0.7, 2, 4] }, // (l'industrie face aux voisins, vers le port, pour exporter)
    batisseuse: { habitat: 3, industrie: [VENT, 0.8, 4], loisir: [VENT, 1.1, 2, 3] }, // (les parcs en tampon entre les logements et l'industrie)
    marchand: { habitat: 2, industrie: [VENT, 0.7, 3], loisir: [mer, 0.9, 1, 4] }, // (commerce et loisirs vers la côte et le port)
    savante: { habitat: 3, industrie: [VENT, 0.7, 5], loisir: [VENT + Math.PI, 0.9, 2, 4] }, // (l'industrie loin, le campus au milieu des logements)
    pionnier: { habitat: 1, industrie: [VENT, 0.5, 3], loisir: [VENT + Math.PI, 0.5, 2, 3], branches: [0, 1, 2, 3].map(k => VENT + Math.PI / 4 + k * Math.PI / 2) }, // (des rues jusqu'aux bords)
    gardien: { habitat: 2, industrie: [VENT, 0.7, 3], loisir: [VENT + Math.PI / 2, 0.8, 2, 3] },
  }[cleDe(m, ile)] || { habitat: 2, industrie: [VENT, 0.8, 3], loisir: [VENT + Math.PI, 0.8, 2, 3] };
  const plan = { habitat: P.habitat, industrie: P.industrie.map(r), loisir: P.loisir.map(r), mer: r(mer) };
  if (P.branches) plan.branches = P.branches.map(r);
  return plan;
}
/** Les branches de la grande avenue du plan : deux au plus, du centre vers l'extérieur ([[cases]…]), droites tant que c'est possible, là où il reste le plus
 *  de terre à bâtir de chaque côté. Les quartiers s'alignent le long (notesCases), les routes puis le tram suivent (batisseur.js, amenager). Sans hasard. */
export function dessinerAvenue(m, ile) {
  const C = m.carte.cases, occ = occupation(m), o = C[ile.quartiers[0].c], libre = (i) => C[i].ile === ile.id && C[i].sol && !occ.has(i) && !railEn(m, i);
  const bords = (c) => c.v.filter(n => C[n].ile === ile.id && C[n].sol).length, pris = new Set(), branches = [];
  const tracer = (k0) => {
    const l = [k0]; let dx = C[k0].x - o.x, dz = C[k0].z - o.z;
    while (l.length < 6) {
      const c = C[l.at(-1)], n = c.v.filter(i => libre(i) && !l.includes(i) && !pris.has(i) && dist(C[i], o) > dist(c, o) && !l.slice(0, -1).some(j => C[j].v.includes(i))).map(i => [i, ((C[i].x - c.x) * dx + (C[i].z - c.z) * dz) / (Math.hypot(dx, dz) * Math.hypot(C[i].x - c.x, C[i].z - c.z)) * 3 + bords(C[i]) * 0.3]).filter(([, s]) => s > 1).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
      if (!n) break; dx = C[n[0]].x - c.x; dz = C[n[0]].z - c.z; l.push(n[0]);
    }
    return l;
  };
  for (let b = 0; b < 2; b++) {
    const l = o.v.filter(i => libre(i) && !pris.has(i) && !C[i].v.some(j => pris.has(j))).map(tracer).map(l => [l, l.reduce((s, i) => s + bords(C[i]), 0)]).filter(([l]) => l.length >= 3).sort((x, y) => y[1] - x[1] || x[0][0] - y[0][0])[0];
    if (!l) break; branches.push(l[0]); for (const i of l[0]) pris.add(i);
  }
  return branches;
}
/** La prochaine case de l'avenue à paver : la plus proche du centre, une branche après l'autre (null : finie, ou barrée). */
export function suiteAvenue(m, ile) {
  const occ = occupation(m), R = new Set(ile.routes);
  return (ile.plan?.avenue || []).map(b => { const k = b.findIndex(i => !R.has(i)); return k >= 0 && !occ.has(b[k]) && !railEn(m, b[k]) ? [k, b[k]] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
}
/** La zone du plan en c : 'industrie', 'loisir', 'habitat' (l'anneau autour du centre, les branches du Pionnier) ou ''. */
export function zonePlan(m, ile, c, plan = ile.plan || dessinerPlan(m, ile)) {
  const C = m.carte.cases, o = C[ile.quartiers[0].c], x = C[c], d = dist(o, x), a = angle(o, x), [ia, il, id] = plan.industrie, [la, ll, l1, l2] = plan.loisir;
  if (ecart(a, ia) <= il && d >= id) return 'industrie';
  if (ecart(a, la) <= ll && d >= l1 && d <= l2) return 'loisir';
  return !plan.branches || d <= plan.habitat || plan.branches.some(b => ecart(a, b) <= 0.35) ? 'habitat' : ''; // (le Pionnier : des branches jusqu'aux bords)
}

// ── Le voisinage reçu par case, gardé tant que le bilan de l'île ne change pas (calculer refait ile._t) ─
function voisinage(m, ile, c) {
  if (ile._vois?.t !== ile._t) Object.defineProperty(ile, '_vois', { value: { t: ile._t, cases: new Map() }, writable: true, configurable: true, enumerable: false });
  const V = ile._vois.cases; if (!V.has(c)) V.set(c, voisinageEn(m, ile, c));
  return V.get(c);
}
/** En dessous, un quartier finit à l'abandon (moisIle). */
export const INVIVABLE = -14;
const cadre = (m, ile, c, type) => Object.entries(SENSIBILITE[TYPES[type].genre] || {}).reduce((s, [g, k]) => s + k * Math.min(voisinage(m, ile, c)[g] || 0, 8), 0);

/** Les cases possibles pour ce type, notées (plus haut = mieux), triées : [{ c, note }]. Ne modifie que le hasard (alea). */
export function notesCases(m, ile, type) {
  const C = m.carte.cases, occ = occupation(m), T = TYPES[type], centre = C[ile.quartiers[0].c], cle = cleDe(m, ile), G = genes(m, ile), gout = GOUT[cle] || GOUT.batisseuse;
  const libre = (i) => C[i].ile === ile.id && C[i].sol && !occ.has(i);
  const ville = (i) => { const o = occ.get(i); return o?.ile === ile && !o.defense; };
  const avenue = new Set(ile.plan?.avenue?.flat()), cases = m.carte.iles[ile.id].cases, tout = cases.filter(i => libre(i) && C[i].v.some(ville)), voie = new Set([...(ile.plan?.voie || []), Mer.reservee(m, ile)]), hors = tout.filter(i => !avenue.has(i) && !voie.has(i)), front = hors.length ? hors : tout; // (l'avenue du plan reste libre pour la route, la voie prévue entre deux gares en chantier pour le train)
  const plan = ile.plan || dessinerPlan(m, ile), zone = ZONE(type), gene = polluant(type), sensible = ['habitat', 'soin', 'savoir'].includes(T.genre);
  const de = (f) => ile.quartiers.filter(q => q.etat !== 'ruine' && f(q)).map(q => C[q.c]);
  const habitat = de(q => TYPES[q.type].genre === 'habitat'), pollueurs = gene || sensible ? de(q => polluant(q.type)) : [], ports = de(q => q.type === 'port'), gares = de(q => q.type === 'gare' && q.etat === 'actif');
  const industrie = de(q => TYPES[q.type].genre === 'industrie'), volcan = m.carte.iles[ile.id].volcans?.map(i => C[i]) || [];
  const bloques = type === 'campus' || type === 'hopital' ? de(q => q._eq && q.niveau === 2 && !q._eq.campus && !q._eq.hopital) : [];
  const pres = (L, c, r) => L.filter(x => dist(x, c) <= r).length, arrets = new Set(ile.quartiers.filter(q => q.arret).map(q => q.c));
  const eviter = front.every(i => Crise.aEviter?.(m, ile, i)) ? Crise.enDanger : Crise.aEviter; // (le fleuve traverse la ville : que des berges autour, un prudent y bâtit quand même)
  const out = [];
  for (const i of front) {
    const c = C[i];
    if ((T.cote && !c.cote) || (T.fleuve && !c.bordFleuve) || (T.fertile && !c.fertile) || railEn(m, i) || Env.raisonSol(m, type, i) || (!T.fleuve && eviter?.(m, ile, i))) continue; // (crue, tempête, volcan annoncés ; zones à risque d'un prudent)
    if (front.length === 1 && !c.v.some(libre) && cases.some(j => j !== i && libre(j))) continue; // (jamais la case qui enferme la ville)
    const d = dist(c, centre);
    let s = clamp(cadre(m, ile, i, type) / 8, -1, 1) // voisinage
      + (1 - d / 8) * gout.compacite // compacité
      + (c.v.some(n => ile.routes.includes(n) || arrets.has(n)) ? 0.3 : 0) + (avenue.size && c.v.some(n => avenue.has(n)) ? 0.25 : 0) + ((T.genre === 'industrie' || type === 'tourisme') && pres(gares, c, 2) ? 0.5 : 0) // accès
      + (gout.terrain(c) ? 0.3 : 0) + (cle === 'pionnier' ? 0.3 * Math.min(1, d / 6) : 0) // goût (le Pionnier : vers les bords)
      - (gene ? 0.4 * pres(habitat, c, 2) * (cle === 'batisseuse' && T.genre === 'industrie' ? 2 : 1) : 0) - (sensible ? 0.4 * pres(pollueurs, c, 2) : 0) // gêne
      - G.prudence * ((c.bordFleuve ? 0.5 : 0) + (volcan.some(v => dist(v, c) <= 3) ? 1 : 0) + (c.cote && !T.cote ? 0.3 : 0)) // risque (crue, coulée, raz-de-marée)
      + (alea(m) * 2 - 1) * 0.1; // hasard
    // le plan de ville
    const z = zonePlan(m, ile, i, plan);
    if (zone && z === zone) s += 0.6; else if ((zone === 'habitat' && z === 'industrie') || (zone === 'industrie' && z === 'habitat')) s -= 0.8;
    // les particularités du dirigeant
    if (cle === 'conquerant' && T.genre === 'industrie' && pres(ports, c, 2)) s += 0.4; // (exporter)
    if (cle === 'batisseuse' && T.genre === 'loisir' && pres(industrie, c, 2) && pres(habitat, c, 2)) s += 0.4; // (zone tampon)
    if (cle === 'marchand' && (T.genre === 'commerce' || T.genre === 'loisir') && pres(ports, c, 2)) s += 0.4;
    if (cle === 'savante' && type === 'campus') s += 0.1 * Math.min(5, pres(habitat, c, 3));
    if (cle === 'gardien' && (type === 'hopital' || type === 'securite')) s += 0.1 * Math.min(6, pres(habitat, c, 3));
    // règle fixe : campus et hôpital à portée des logements bloqués au niveau 2
    if (bloques.length) s += Math.min(1.5, 0.6 * pres(bloques, c, EDUC.portee)) - 0.3 * bloques.filter(b => dist(c, b) > EDUC.portee).length;
    out.push({ c: i, note: s });
  }
  return out.sort((a, b) => b.note - a.note);
}
/** La meilleure case pour un quartier de l'IA (ou null). */
export const caseIA = (m, ile, type) => notesCases(m, ile, type)[0]?.c ?? null;
/** La case d'une route : vers les bords pour le Pionnier (et le long de ses branches), sinon là où elle relie le plus de quartiers. */
export function caseRoute(m, ile) {
  const C = m.carte.cases, occ = occupation(m), o = C[ile.quartiers[0].c], pion = cleDe(m, ile) === 'pionnier', plan = ile.plan || dessinerPlan(m, ile);
  let best = null, score = -Infinity;
  for (const i of m.carte.iles[ile.id].cases) {
    const c = C[i]; if (!c.sol || occ.has(i) || railEn(m, i) || !c.v.some(n => occ.get(n)?.ile === ile)) continue;
    const s = pion ? dist(c, o) + (zonePlan(m, ile, i, plan) === 'habitat' ? 2 : 0) : c.v.filter(n => occ.get(n)?.ile === ile).length - dist(c, o) * 0.1;
    if (s > score) { score = s; best = i; }
  }
  return best;
}
/** Des quartiers coupés du centre (un pont perdu, un quartier rasé) : les cases de route, six au plus, qui les y raccrochent au plus court ; ou null. */
export function raccordIA(m, ile) {
  const C = m.carte.cases, occ = occupation(m), serv = ile._t.serv; if (ile.quartiers.every(q => serv.has(q.c))) return null;
  const avant = new Map(), file = []; for (const c of serv) { avant.set(c, null); file.push([c, 0]); }
  for (const [c, d] of file) for (const n of C[c].v) {
    if (avant.has(n) || !Mer.communique(m, c, n)) continue; const o = occ.get(n);
    if (o) { if (o.ile !== ile || o.defense || !d) continue; const r = []; for (let x = c; avant.get(x) !== null; x = avant.get(x)) r.unshift(x); return r; }
    if (d < 6 && C[n].ile === ile.id && (C[n].sol || C[n].fleuve) && !railEn(m, n)) { avant.set(n, c); file.push([n, d + 1]); }
  }
  return null;
}
/** Ville enfermée (fleuve, montagne, voisins) : la première case, route ou pont, du plus court chemin vers une terre libre. */
export function sortieIA(m, ile) {
  const C = m.carte.cases, occ = occupation(m), avant = new Map(), file = [];
  for (const [c, o] of occ) if (o.ile === ile) for (const n of C[c].v) if (!avant.has(n) && !occ.has(n) && C[n].ile === ile.id && (C[n].sol || C[n].fleuve)) { avant.set(n, null); file.push(n); }
  for (let k = 0; k < file.length; k++) {
    const c = file[k];
    if (C[c].sol && avant.get(c) !== null) { let x = c; while (avant.get(x) !== null) x = avant.get(x); return x; } // une terre libre au-delà du premier pas
    for (const n of C[c].v) if (!avant.has(n) && !occ.has(n) && C[n].ile === ile.id && (C[n].sol || C[n].fleuve)) { avant.set(n, c); file.push(n); }
  }
  return null;
}

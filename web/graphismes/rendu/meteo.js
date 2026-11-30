// Le temps qu'il fait et l'heure du jour des jeux, rendus par le moteur 3D : sa météo (Weather : pluie, orage, grêle, tempête, neige,
// blizzard, gel, brume, canicule… avec flaques, crue, givre, éclairs, arc-en-ciel) et son ciel (Ambiance : aube, jour, crépuscule,
// nuit). Même interface que meteo.js de web_engine : appliquerMeteo(m, saison), forcerHeure, forcerMarche, foudreSur ; le climat
// de vie.js (lu par la vie, les quartiers, la marine…) reste tenu ici, avec le cycle lent du jour de web_engine (~7 min).
import { moteur, MER } from './scene.js';
import * as P from './plateau.js';
import { climat, MONDE, bouffee } from './vie.js';
import './boue.js';      // routes mouillées, crue, eau sale, traces de boue
import './ambiance.js';  // brume du matin sur l'eau, feuilles d'automne, givre sur les toits
import './nuit.js';      // lune, lucioles, lumières des villes dans les rivières
import './faune.js';     // oiseaux migrateurs, bancs de poissons
import './eau.js';       // vagues sur les côtes, écume des cascades, sillages

const W = moteur.weather, A = moteur.ambiance;
moteur.on('lightning', () => { climat.eclair = 1; }); // les vitres flashent (quartiers.js)

/** La foudre frappe ce point (repère de web_engine) : éclair, flash, étincelles et fumée (web_power : un pylône pendant l'orage). */
export function foudreSur(x, y, z) {
  W.strike(x, z, y - MER);
  for (let k = 0; k < 4; k++) setTimeout(() => bouffee(x + (Math.random() - 0.5) * 0.1, y, z + (Math.random() - 0.5) * 0.1, k ? 'noire' : 'blanche', 0.5), k * 80);
}

// ------------------------------------------------------------------ heure du jour : ~5 min de jour, crépuscule, ~1 min de nuit, aube (comme web_engine)
const JOUR_S = 300, CREP_S = 30, NUIT_S = 60, AUBE_S = 30, CYCLE = JOUR_S + CREP_S + NUIT_S + AUBE_S;
let force = null, tForce = 0, marcheForce = null;
/** 'jour', 'aube', 'crepuscule', 'nuit' (l'horloge de la phase repart de 0), ou un instant du cycle en secondes (0 = début du jour) ;
 *  null = cycle automatique. */
export function forcerHeure(h) { force = h; tForce = 0; }
/** true ou false force le jour de marché, null le rend au cycle (un jour sur deux). */
export function forcerMarche(v) { marcheForce = v; }
/** Poids [jour, aube, nuit], phase et secondes écoulées dans la phase, à l'instant t. */
function poids(t) {
  if (typeof force === 'string') return [force === 'jour' ? 1 : 0, force === 'aube' || force === 'crepuscule' ? 1 : 0, force === 'nuit' ? 1 : 0, force, tForce];
  const p = typeof force === 'number' ? force % CYCLE : (t + 20) % CYCLE;
  if (p < JOUR_S) return [1, 0, 0, 'jour', p];
  if (p < JOUR_S + CREP_S) { const u = (p - JOUR_S) / CREP_S; return [Math.max(0, 1 - 2 * u), 1 - Math.abs(2 * u - 1), Math.max(0, 2 * u - 1), 'crepuscule', p - JOUR_S]; }
  if (p < JOUR_S + CREP_S + NUIT_S) return [0, 0, 1, 'nuit', p - JOUR_S - CREP_S];
  const u = (p - JOUR_S - CREP_S - NUIT_S) / AUBE_S;
  return [Math.max(0, 2 * u - 1), 1 - Math.abs(2 * u - 1), Math.max(0, 1 - 2 * u), 'aube', p - JOUR_S - CREP_S - NUIT_S];
}
/** L'heure du moteur (0 à 24) de la phase : le jour va de 7 h 30 à 18 h 30, la nuit de 21 h à 5 h. */
const HEURE = { jour: [7.5, 18.5], crepuscule: [18.5, 21], nuit: [21, 29], aube: [5, 7.5] };
const DUREE = { jour: JOUR_S, crepuscule: CREP_S, nuit: NUIT_S, aube: AUBE_S };
function heure(phase, p) {
  if (typeof force === 'string') return { jour: 12.5, crepuscule: 19.6, nuit: 0.5, aube: 6.2 }[phase];
  const [a, b] = HEURE[phase]; return (a + (b - a) * Math.min(1, p / DUREE[phase])) % 24;
}

// ------------------------------------------------------------------ appliquer le temps du mois
const PLUVIEUX = ['pluie', 'orage', 'tempete', 'neige'];
/** Le temps de web_engine → celui du moteur. */
function tempsMoteur(g, saison, neigeTombe) {
  if (neigeTombe) return g === 'tempete' ? 'blizzard' : 'neige';
  return { soleil: 'clair', nuages: 'nuageux', pluie: 'pluie', orage: 'orage', grele: 'grele', brouillard: 'brume', gel: 'gel', grand_froid: 'gel', froid: 'gel',
    canicule: 'canicule', secheresse: saison === 0 ? 'clair' : 'canicule', tempete: 'tempete' }[g] || 'clair';
}
/** m : la météo du jeu ({ genre, pluie, vent, temperature, direction, neige_sol, tir, secheresse }) ; saison : 0 hiver … 3 automne. */
export function appliquerMeteo(m, saison) {
  if (!m) return;
  const g = m.genre, tombe = PLUVIEUX.includes(g);
  const neigeTombe = g === 'neige' || (saison === 0 && tombe);
  const v = Math.min(1, m.vent ?? 0.3), gel = m.temperature < -1 ? Math.min(1, (-m.temperature + 1) / 6) : 0;
  Object.assign(climat, {
    genre: g, saison, pluie: tombe, neige: neigeTombe, gel, froid: m.temperature < 12, dir: m.direction || 0,
    vent: g === 'tempete' ? 1.4 : g === 'brouillard' ? 0.05 : 0.2 + v * 0.6,
    nuages: { soleil: 3, nuages: 10, pluie: 14, orage: 16, brouillard: 2, neige: 13, gel: 4, canicule: 1, tempete: 16 }[g] ?? 6,
    gris: { pluie: 0.6, orage: 0.85, tempete: 0.8, neige: 0.35, brouillard: 0.3 }[g] ?? 0,
    oiseaux: !tombe, neigeSol: (m.neige_sol ?? 0) > 0.3,
    poudre: m.tir ?? (tombe && !neigeTombe ? 0.8 : 1),
    pluieForte: (g === 'orage' || g === 'tempete' || (m.pluie ?? 0) > 0.6) && !neigeTombe,
    sec: saison === 0 ? 0 : (m.secheresse ?? 0) > 1 ? 2 : g === 'canicule' || (m.secheresse ?? 0) > 0.6 ? 1 : 0,
  });
  P.secher(climat.sec);
  P.geler(saison === 0 && m.temperature < 3 ? Math.max(gel, 0.3) : gel);
  P.U.vent.value = climat.vent; P.U.dir.value = climat.dir;
  if (MONDE.vent) { MONDE.vent.v = g === 'tempete' ? 1 : v; MONDE.vent.dir = -(m.direction || 0); }
  W.set(tempsMoteur(g, saison, neigeTombe));
  W.windBase = Math.min(1, 0.15 + v * 0.6);
}

// chaque image (avant la météo du moteur) : l'heure du cycle passe au ciel du moteur, le climat suit
moteur.systems.splice(1, 0, {
  update(sdt, t, dt) {
    tForce += dt;
    climat.eclair = Math.max(0, (climat.eclair || 0) - dt * 5);
    const [j, a, n, phase, p] = poids(t);
    climat.jour = j; climat.aube = a; climat.nuit = n;
    climat.heure = j >= a && j >= n ? 'jour' : n > a ? 'nuit' : 'aube';
    climat.phase = phase; climat.p = p;
    climat.marcheForce = marcheForce;
    climat.marche = marcheForce ?? (Math.floor((typeof force === 'number' ? force : t + 20) / CYCLE) % 2 === 0);
    A.setHour(heure(phase, p));
    W.s.windDir = climat.dir;
  },
});

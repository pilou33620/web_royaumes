// Le brouillard de guerre des jeux, sur celui du moteur 3D (FogOfWar : terres délavées et voilées, bords adoucis). Même interface que
// brouillard.js de web_engine : terres jamais explorées sous le voile, terres connues mais hors de vue à demi voilées, terres en vue
// nettes ; la brume se lève au passage de nos armées et de nos flottes pendant le mois joué.
import { moteur, chaqueImage, rayon } from './scene.js';
import { carte } from './plateau.js';

const fow = moteur.fow;
const CONNU = 0.55; // part du voile levée sur une terre connue mais hors de vue
let actif = false, vu = new Uint8Array(0), eclaire = null;

/** Gardé pour compatibilité : le voile du moteur ne touche que ses propres matériaux. */
export const sansBrouillard = () => {};
function appliquer() {
  if (!fow.explored || fow.explored.length !== vu.length) fow.explored = new Float32Array(vu.length);
  for (let i = 0; i < vu.length; i++) fow.explored[i] = vu[i] === 2 ? 1 : vu[i] === 1 ? CONNU : 0;
  fow.dirty = true;
}
/** Applique l'état : ce que le joueur a exploré (etat.explore) et ce qu'il voit (etat.visible). Sans état (accueil), plus de brouillard. */
export function majBrouillard(etat) {
  if (!etat || !carte() || !etat.explore || !moteur.grid) { actif = false; fow.setOn(false); return; }
  const N = moteur.grid.cells.length, ex = etat.explore, vi = etat.visible || [];
  if (vu.length !== N) vu = new Uint8Array(N);
  for (let i = 0; i < N; i++) vu[i] = vi[i] ? 2 : ex[i] ? 1 : 0;
  actif = true; fow.setOn(true);
  appliquer();
}
/** La case n'a jamais été explorée (sous la brume). */
export const enBrouillard = i => actif && vu[i] === 0;
/** La case est en vue (toujours vrai sans brouillard). */
export const caseVisible = i => !actif || vu[i] === 2;

/** À appeler avec jouerMois de monde.js (mêmes rapport et durée) : nos marches découvrent le pays au fil du trajet. */
export function jouerMoisBrouillard(rapport, duree = 2800) {
  if (!actif) return;
  const etapes = Math.max(1, ...rapport.mouvements.map(m => m.trajet.length - 1), ...rapport.combats.map(c => c.etape || 1));
  const marches = rapport.mouvements.filter(m => m.proprio === 0 && m.trajet.length > 1).map(m => ({ trajet: m.trajet, r: m.flotte ? 2 : 1, d: duree * (m.trajet.length - 1) / etapes, fait: -1 }));
  eclaire = marches.length ? { t0: performance.now(), marches } : null;
}
chaqueImage(() => {
  if (!actif || !eclaire) return;
  const now = performance.now();
  let change = false;
  for (const m of eclaire.marches) {
    const k = Math.min(1, (now - eclaire.t0) / Math.max(1, m.d)), i = Math.round(k * (m.trajet.length - 1));
    if (i <= m.fait) continue;
    for (let j = m.fait + 1; j <= i; j++) for (const c of rayon(m.trajet[j], m.r)) if (vu[c] !== 2) { vu[c] = 2; change = true; }
    m.fait = i;
  }
  if (eclaire.marches.every(m => m.fait >= m.trajet.length - 1)) eclaire = null;
  if (change) appliquer();
});

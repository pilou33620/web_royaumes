// Les agents sur la carte (espion, gentilhomme, prêtre, diplomate) et les scènes courtes de mission, servis aux jeux avec l'interface de
// web_engine : figurines du moteur 3D (../engine/Empire.js), scènes du moteur (../engine/Anciens.js).
import { REFAITS, troupesDe } from '../engine/Empire.js';
import { MAT } from '../engine/Maquette.js';
import { makeRng } from '../engine/noise.js';
import { refait, vivant } from './refaits.js';
import { posCase } from './scene.js';
import { dessus } from './plateau.js';
import { Anciens } from '../engine/Anciens.js';

export const TYPES_AGENT = ['espion', 'gentilhomme', 'pretre', 'diplomate'];

const FANTOME = MAT.clone(); FANTOME.transparent = true; FANTOME.opacity = 0.4; FANTOME.depthWrite = false;
// à chaque image : l'agent en marche sautille, l'agent caché devient translucide
function image(g) {
  const u = g.userData; g.children[1].position.y = u.marche ? Math.abs(Math.sin(performance.now() / 160 + u.phase)) * 0.012 : 0;
  if (u.cache !== u._cache) { u._cache = u.cache; g.traverse(o => { if (o.isMesh && (o.material === MAT || o.material === FANTOME)) { o.material = u.cache ? FANTOME : MAT; o.castShadow = !u.cache; } }); }
}
/** Un agent (espion, gentilhomme, prêtre, diplomate) aux couleurs de son royaume, dans le costume de son époque ; niveau 1 à 5 : autant de
 *  galons dorés sur son socle. userData.marche et userData.cache se changent à tout moment. */
export function maillageAgent({ type = 'espion', couleur = '#3b6fd1', epoque = 'ancien', marche = false, cache = false, niveau = 1 } = {}) {
  const t = TYPES_AGENT.includes(type) ? type : 'espion', ep = REFAITS[epoque] ? epoque : 'ancien', n = Math.max(1, Math.min(5, niveau | 0));
  const g = refait(`agent|${t}|${ep}|${couleur}|${n}`, () => { const m = troupesDe(ep)['agent_' + t](makeRng(t), 0, couleur); for (let k = 0; k < n; k++) m.body.box(0.02, 0.012, 0.012, 0xe0b23a, { x: (k - (n - 1) / 2) * 0.03, y: 0.02, z: 0.19 }); return m; });
  Object.assign(g.userData, { agent: true, type: t, niveau: n, marche: !!marche, cache: !!cache, phase: Math.random() * 9, image }); return g;
}
/** Retire un agent de la scène. */
export function jeterAgent(grp) { grp?.parent?.remove(grp); }

/** Les scènes de mission du moteur (les douze de web_engine, mêmes noms). */
export const TYPES_MISSION = Anciens.MISSIONS;
let nMission = 0;
/** Joue une scène de mission au point donné (position : { x, y, z } ou [x, y, z], sinon case), aux couleurs des deux camps, et rend sa
 *  durée en ms (0 : type inconnu). Plusieurs scènes peuvent se jouer en même temps ; chacune se retire seule à la fin.
 *  shortcut: echelle, cap et duree ne sont pas repris (scène à la taille des agents, de profil, 12 s), à ajouter si un jeu les règle. */
export function sceneMission({ type, position, case: c, couleurs, reussite = true, epoque = 'ancien' } = {}) {
  const p = Array.isArray(position) ? { x: position[0], y: position[1], z: position[2] } : position || (c != null ? { ...posCase(c), y: dessus(c) } : { x: 0, y: 0, z: 0 });
  return vivant(epoque).mission(type, reussite, { place: { x: p.x || 0, h: p.y || 0, z: (p.z || 0) - 0.64 }, nom: 'mission' + nMission++, couleurs }) ? 12000 : 0;
}
/** Arrête et retire toutes les scènes de mission en cours. */
export function finirMissions() { const A = vivant(); for (const nom of Object.keys(A.scenes)) if (nom.startsWith('mission')) A.vider(nom); }

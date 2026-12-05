// La scène des jeux, sur le moteur de web_engine_3D : même interface que scene.js de web_engine (cases, caméra, qualité, boucle),
// mais c'est le moteur 3D qui tient le canevas #carte, le rendu (post-traitements), la caméra et ses gestes, la lumière et l'heure
// (Ambiance), la météo (Weather), les nuages, les particules, le brouillard de guerre, la faune et le terrain (plateau.js).
// Les modules de web_engine posent leurs objets dans `scene` : un groupe dans la scène du moteur, remonté de −MER (la mer de
// web_engine est à −0,15, celle du moteur à 0). Les coordonnées des cases restent celles de web_engine : la case (0, 0) à l'origine.
import * as THREE from '../three/three.module.js';
import { Engine } from '../engine/Engine.js';
import { Weather } from '../engine/Weather.js';
import { Ambiance } from '../engine/Ambiance.js';
import { Particles } from '../engine/Particles.js';
import { Clouds } from '../engine/Clouds.js';
import { FogOfWar } from '../engine/FogOfWar.js';
import { Ambient } from '../engine/Ambient.js';
import { Terrain } from '../engine/Terrain.js';
import { Vegetation } from '../engine/Vegetation.js';
import { Horizon } from '../engine/Horizon.js';
import { Rivers } from '../engine/Rivers.js';
import { LightPools } from '../engine/Lights.js';
import { Buildings } from '../engine/Buildings.js';
import { Vehicles } from '../engine/Vehicles.js';
import { Liaisons } from '../engine/Liaisons.js';
import { QuartiersVie } from '../engine/QuartiersVie.js';

export { THREE };
export const SQ3 = Math.sqrt(3);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function hache(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** La mer de web_engine (repère des modules) ; celle du moteur est à 0. */
export const MER = -0.15;

// ------------------------------------------------------------------ géométrie des hexagones (comme web_engine)
export const geo = { l: 1, h: 1 };
export function posCase(i) {
  const c = i % geo.l, r = (i / geo.l) | 0;
  return { x: SQ3 * (c + 0.5 * (r & 1)), z: 1.5 * r, c, r };
}
export function caseA(x, z) {
  const q = SQ3 / 3 * x - z / 3, r = 2 / 3 * z, cy = -q - r;
  let rx = Math.round(q), ry = Math.round(cy), rz = Math.round(r);
  const dx = Math.abs(rx - q), dy = Math.abs(ry - cy), dz = Math.abs(rz - r);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  const col = rx + (rz - (rz & 1)) / 2;
  if (col < 0 || rz < 0 || col >= geo.l || rz >= geo.h) return -1;
  return rz * geo.l + col;
}
const DP = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], DI = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]];
export function voisin(i, d) {
  const c = i % geo.l, r = (i / geo.l) | 0, [dc, dr] = ((r & 1) ? DI : DP)[d];
  const cc = c + dc, rr = r + dr;
  return cc < 0 || rr < 0 || cc >= geo.l || rr >= geo.h ? -1 : rr * geo.l + cc;
}
export function voisins(i) { const v = []; for (let d = 0; d < 6; d++) { const n = voisin(i, d); if (n >= 0) v.push(n); } return v; }
/** Les cases à au plus r pas de i. */
export function rayon(i, r) {
  const vu = new Set([i]); let bord = [i];
  for (let k = 0; k < r; k++) { const n = []; for (const c of bord) for (const v of voisins(c)) if (!vu.has(v)) { vu.add(v); n.push(v); } bord = n; }
  return vu;
}

// ------------------------------------------------------------------ réglage de qualité (niveaux de web_engine → qualités du moteur)
const NIVEAUX = {
  leger: { pr: 1, ombres: false, carte: 1024, part: 0.35, loin: 14, q3d: 'basse' },
  normal: { pr: 1.5, ombres: true, carte: 2048, part: 1, loin: 35, q3d: 'moyenne' },
  riche: { pr: 2, ombres: true, carte: 4096, part: 1.5, loin: 90, q3d: 'haute' },
};
const adresse = k => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
const lire = () => { try { return adresse('qualite') || localStorage.getItem('web_engine.qualite'); } catch { return null; } };
const devine = () => (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || !!globalThis.matchMedia?.('(pointer: coarse)').matches ? 'leger' : 'normal';
const n0 = NIVEAUX[lire()] ? lire() : devine();
/** Le réglage en cours (lecture) : niveau ('leger', 'normal', 'riche'), part (facteur des particules), loin (distance des petites
 *  animations), echelle, decor, vie ; aa n'existe que pour compatibilité (le moteur fait son anticrénelage en post-traitement). */
export const qualite = { niveau: n0, ...NIVEAUX[n0], echelle: 1, decor: true, vie: true, aa: true };
export const NIVEAUX_QUALITE = Object.keys(NIVEAUX);

// ------------------------------------------------------------------ le moteur 3D et ses systèmes
export const canvas = document.getElementById('carte');
/** Le moteur de web_engine_3D (Engine) : ses systèmes sont moteur.weather, .ambiance, .terrain, .vegetation, .particles, .clouds, .fow… */
export const moteur = new Engine(canvas.parentElement, { quality: qualite.q3d, canvas });
const e = moteur;
e.weather = e.add(new Weather(e));
e.ambiance = e.add(new Ambiance(e));
e.ambiance.setShadowSize(e.q.shadow);
e.terrain = e.add(new Terrain(e));
e.vegetation = new Vegetation(e); e.vegetation.scale = 0.62; // (à l'échelle des bâtiments de web_engine)
e.particles = e.add(new Particles(e));
e.clouds = e.add(new Clouds(e));
e.fow = e.add(new FogOfWar(e)); e.fow.setOn(false);
e.ambient = e.add(new Ambient(e)); e.ambient.echelleFaune = 0.45; // (les bêtes des forêts à l'échelle des quartiers)
e.horizon = new Horizon(e);
e.rivers = new Rivers(e);
e.lights = e.add(new LightPools(e));
// les quartiers des jeux (quartiers_moteur.js) : bâtis par le moteur, avec leur vie, leurs rues raccordées et le trafic d'époque
e.buildings = e.add(new Buildings(e));
e.vehicles = e.add(new Vehicles(e, e.buildings.bodyMat, e.buildings.winMat));
e.liaisons = e.add(new Liaisons(e));
e.quartiersVie = e.add(new QuartiersVie(e));
e.terrain.waterUniforms.uSeaIce.value = 0.15; // l'hiver, seuls les lacs prennent vraiment la glace
e.weather.windBase = 0.3;
e.ambiance.hour = 12;

export const renderer = e.renderer;
export const camera = e.camera;
e.scene.add(camera); // (quartiers.js accroche la lune à la caméra : elle doit déjà avoir un parent)
/** Le groupe des modules de web_engine, dans la scène du moteur. */
export const scene = new THREE.Group(); scene.name = 'web_engine'; scene.position.y = -MER;
e.scene.add(scene);
export const CIEL = new THREE.Color(0xbfd8f0);
/** Les lumières du moteur (Ambiance) : le soleil (ou la lune) et le ciel. */
export const hemi = e.ambiance.hemi, soleil = e.ambiance.sun;
/** Gardé pour compatibilité : les consignes de lumière de l'ancienne scène (le moteur règle ses lumières lui-même). */
export const lumiere = { soleil: 2.6, hemi: 1.5, couleurSoleil: new THREE.Color(0xfff0d4), couleurHemi: new THREE.Color(0xeef7ff), ciel: CIEL.clone(), brume: 1, hauteurSoleil: 1 };

function appliquerQualite() {
  if (e.qualityId !== qualite.q3d) { e.setQuality(qualite.q3d); if (e.grid) e.vegetation.populate(e.grid, e.grid.seed); } // (la densité des herbes suit la qualité)
  e.q.dpr = Math.min(e.q.dpr, qualite.pr) * qualite.echelle;
  e._resize();
}
appliquerQualite();
/** Change la qualité (voir scene.js de web_engine) : n, le niveau ('leger', 'normal', 'riche' ; null : inchangé), et les options
 *  retenir, echelle, decor (faux : décor clairsemé), vie (faux : plus de figures qui bougent). */
export function reglerQualite(n, { retenir = true, echelle, decor, vie } = {}) {
  if (n != null && !NIVEAUX[n]) return;
  if (n != null) Object.assign(qualite, { niveau: n }, NIVEAUX[n]);
  if (echelle > 0) qualite.echelle = echelle;
  if (decor != null) qualite.decor = !!decor;
  if (vie != null) qualite.vie = !!vie;
  if (n != null && retenir) try { localStorage.setItem('web_engine.qualite', n); } catch { /* stockage indisponible : le choix vaut pour cette visite */ }
  appliquerQualite();
}

// ------------------------------------------------------------------ caméra : celle du moteur (CameraRig), vue par l'objet cam de web_engine
/** Le regard (repère de web_engine) : x, z le point visé, d la distance, cible la distance voulue, lacet ; auto : rotation lente
 *  (écran d'accueil) ; l, h : l'étendue de la carte. Le jeu peut l'écrire : la caméra du moteur suit à l'image suivante. */
export const cam = { x: 30, z: 24, d: 30, cible: 30, lacet: 0, auto: true, l: 80, h: 60 };
const vu = { ...cam };
const rig = e.rig;
rig.minDist = 6; rig.maxDist = 95;
// l'inclinaison de la caméra de web_engine (de 35° de près à 64° de loin) : les jeux se jouent en vue plongeante
rig.pitch = () => clamp(lerp(0.62, 1.12, clamp((rig.dist - 7) / 60, 0, 1)) + rig.tilt, 0.08, 1.45);
canvas.addEventListener('pointerdown', () => { cam.auto = false; });
canvas.addEventListener('wheel', () => { cam.auto = false; }, { passive: true });
export const pres = (x, z) => Math.abs(x - cam.x) < qualite.loin && Math.abs(z - cam.z) < qualite.loin;

function suivreCam(dt) {
  // ce que le jeu a écrit dans cam depuis l'image précédente passe à la caméra du moteur
  if (cam.x !== vu.x || cam.z !== vu.z) { rig.target.x = cam.x; rig.target.z = cam.z; rig.vel.set(0, 0, 0); rig.clampTarget(); rig.apply(); }
  if (cam.cible !== vu.cible) rig.goalDist = clamp(cam.cible, rig.minDist, rig.maxDist);
  else if (cam.d !== vu.d) rig.dist = rig.goalDist = clamp(cam.d, rig.minDist, rig.maxDist);
  if (cam.lacet !== vu.lacet) rig.yaw = rig.goalYaw = cam.lacet;
  if (cam.auto) rig.goalYaw += dt * 0.04;
  cam.x = rig.target.x; cam.z = rig.target.z; cam.d = rig.dist; cam.cible = rig.goalDist; cam.lacet = rig.goalYaw;
  Object.assign(vu, cam);
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), _pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
/** Le point du sol (repère de web_engine) sous le point (px, py) de l'écran, en tenant compte du relief ; null hors de la carte. */
export function solA(px, py) {
  const c = e.pickCell(px, py), r = canvas.getBoundingClientRect();
  ndc.set((px - r.left) / r.width * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  _pl.constant = -(c ? Math.max(c.h, 0) : 0.3);
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(_pl, p)) return null;
  p.y += MER;
  return p;
}
/** Vise le point (x, z) du repère de web_engine, à la distance d si elle est donnée. */
export function viser(x, z, d) { cam.x = x; cam.z = z; if (d) cam.cible = d; cam.auto = false; }

const ecouteurs = { tap: [], droit: [] };
const caseSous = ({ x, y }) => { const c = e.pickCell(x, y); return c ? c.i : -1; };
e.on('tap', ev => { const i = caseSous(ev); if (i >= 0) for (const f of ecouteurs.tap) f(i, ev.event || ev); });
e.on('rightclick', ev => { const i = caseSous(ev); if (i >= 0) for (const f of ecouteurs.droit) f(i, ev.event || ev); });
export function surTap(f) { ecouteurs.tap.push(f); }
/** Clic droit bref (sans faire tourner la caméra) sur une case. */
export function surClicDroit(f) { ecouteurs.droit.push(f); }

// ------------------------------------------------------------------ boucle : celle du moteur
const animations = [], apres = [];
export function chaqueImage(f) { animations.push(f); }
/** Après le placement de la caméra (étiquettes HTML posées sur la scène). */
export function apresCamera(f) { apres.push(f); }
export const horloge = { t: 0 };
// avant les systèmes du moteur : la caméra suit cam, puis les animations des modules
e.systems.unshift({ update(sdt, t, dt) { horloge.t += dt; suivreCam(dt); for (const f of animations) f(dt, horloge.t); } });
e.on('frame', dt => { for (const f of apres) f(dt, horloge.t); });
/** Le moteur tourne une fois la page prête (les modules ont posé leurs écouteurs). */
queueMicrotask(() => e.start());

/** Compile les shaders de la scène telle qu'elle est (pendant le chargement) : rend une promesse. */
export function prechauffer() {
  camera.updateMatrixWorld();
  if (!renderer.extensions.has('KHR_parallel_shader_compile')) { renderer.compile(e.scene, camera); return Promise.resolve(e.scene); }
  return renderer.compileAsync(e.scene, camera);
}

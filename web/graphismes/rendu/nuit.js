// La nuit, toute automatique (elle suit climat, posé par meteo.js, ou par eclairage() sans meteo.js), au rendu du moteur 3D :
// étoiles et lune (qui change de phase d'une nuit à l'autre) : de petits volumes à facettes, le moteur n'a ni l'un ni l'autre ;
// lumières des villes dans les rivières et taches de lumière au sol sous les lanternes et devant les phares (lueur()) : les halos
// du moteur (LightPools, Lights.js) ; feux des phares (feuPhare()) : la lanterne (LUEUR) et le double faisceau (FEN) des phares du moteur.
// Ce que le moteur fait déjà seul n'est plus dessiné ici : lucioles (Ambient), reflet du soleil ou de la lune sur la mer (son eau),
// halo des grandes villes (les halos des cases bâties, posés par plateau.js).
import { THREE, scene, chaqueImage, hache, cam, camera, posCase, qualite, lumiere, moteur } from './scene.js';
import { carte, hauteur, hauteurEn, pointsRiviere, casesBaties } from './plateau.js';
import { climat } from './vie.js';
import { geoDe, PAL } from '../engine/models.js';
import { FEN, LUEUR } from '../engine/Maquette.js';
import { U } from '../engine/shared.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color(), _Y = new THREE.Vector3(0, 1, 0);
const MER = -0.15;
const inst = (geo, mat, n, ordre = 3) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = ordre; scene.add(m); return m; };
// les halos au sol du moteur (son disque et son matériau : ils ne s'allument qu'à la nuit du moteur, uNight), d'une teinte chaude k fois vive
const C_CHAUD = new THREE.Color(1, 0.68, 0.36);  // (WARM de Lights.js)
const taches = (n, k) => { const m = inst(moteur.lights.geo, moteur.lights.mat, n, 4); for (let i = 0; i < n; i++) m.setColorAt(i, _c.copy(C_CHAUD).multiplyScalar(k)); return m; };
// le ciel : couleurs par sommet sans éclairage, comme LUEUR, mais hors de la brume et en fondu
const matCiel = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false });

// ------------------------------------------------------------------ l'éclairage de chaque heure (couleurs de la maquette), partagé avec meteo.js
export const LUMIERE = {
  jour: { sol: 0xfff0d4, sI: 2.6, hemi: 0xeef7ff, hI: 1.5, fond: 0x1b211a, el: 1 },
  aube: { sol: 0xff9f5a, sI: 1.9, hemi: 0xd8d4e8, hI: 1.15, fond: 0x3b2717, el: 0.25 },
  // le crépuscule, plus rosé que l'aube (maquette « vie des quartiers »)
  crep: { sol: 0xff7f6a, sI: 1.75, hemi: 0xcdbde0, hI: 1.1, fond: 0x2c1b2a, el: 0.22 },
  // nuit : lune bleutée, mais la carte reste lisible (hemi pas sous 0,9)
  nuit: { sol: 0x8ea6ff, sI: 0.6, hemi: 0x7484b4, hI: 0.95, fond: 0x090d1a, el: 0.6 },
};
for (const L of Object.values(LUMIERE)) { L.sol = new THREE.Color(L.sol); L.hemi = new THREE.Color(L.hemi); L.fond = new THREE.Color(L.fond); }
/** L'éclairage d'une heure fixe, sans meteo.js : pour un jeu qui pilote lui-même son heure (et sa caméra). heure : 'jour', 'aube',
 *  'crepuscule' ou 'nuit', ou des poids { jour, aube, nuit, phase } (par exemple { aube: 1, nuit: 0.2, phase: 'crepuscule' } pour un
 *  soir). Pose climat (jour, aube, nuit, heure, phase : les fenêtres, les lueurs, les feux des phares, les étoiles s'allument) et
 *  les consignes de lumière de la scène (soleil, ciel, hauteur du soleil), vers lesquelles la boucle de scene.js va en douceur.
 *  À rappeler quand l'heure change (rien ne tourne tout seul) ; avec meteo.js, c'est son cycle (ou forcerHeure) qui décide. */
export function eclairage(heure) {
  const h = typeof heure === 'string' ? { jour: +(heure === 'jour'), aube: +(heure === 'aube' || heure === 'crepuscule'), nuit: +(heure === 'nuit'), phase: heure } : heure || {};
  const j = h.jour || 0, a = h.aube || 0, n = h.nuit || 0, phase = h.phase || (j >= a && j >= n ? 'jour' : n > a ? 'nuit' : 'aube'), tot = j + a + n || 1;
  Object.assign(climat, { jour: j, aube: a, nuit: n, heure: j >= a && j >= n ? 'jour' : n > a ? 'nuit' : 'aube', phase });
  moteur.ambiance.setHour({ jour: 12.5, crepuscule: 19.6, nuit: 0.5, aube: 6.2 }[phase] ?? 12.5);  // le ciel, les fenêtres et les halos du moteur suivent (mêmes heures que meteo.js)
  const L = { ...LUMIERE, aube: phase === 'crepuscule' ? LUMIERE.crep : LUMIERE.aube }, k = c => (L.jour[c] * j + L.aube[c] * a + L.nuit[c] * n) / tot;
  const mix = (c, cible) => { cible.setRGB(0, 0, 0); for (const [x, w] of [[L.jour, j], [L.aube, a], [L.nuit, n]]) cible.r += x[c].r * w / tot, cible.g += x[c].g * w / tot, cible.b += x[c].b * w / tot; };
  lumiere.soleil = k('sI'); lumiere.hemi = k('hI'); lumiere.hauteurSoleil = k('el');
  mix('sol', lumiere.couleurSoleil); mix('hemi', lumiere.couleurHemi); mix('fond', lumiere.ciel);
}

// ------------------------------------------------------------------ étoiles : un dôme de petits éclats à facettes autour du regard, qui s'efface sous les nuages
const NE = 600, TEINTES_E = [PAL.white, PAL.white, 0xfff2b0, PAL.glass], M_ETOILE = matCiel();
const ETOILES = new THREE.Mesh(geoDe(g => {
  for (let i = 0; i < NE; i++) { const a = hache(i, 1, 90) * Math.PI * 2, h = 0.08 + hache(i, 2, 91) * 0.9; g.ball(0.001 + hache(i, 3, 92) ** 3 * 0.002, TEINTES_E[i % 4], { x: Math.cos(a) * Math.cos(h), y: Math.sin(h), z: Math.sin(a) * Math.cos(h) }); }
}), M_ETOILE);
ETOILES.frustumCulled = false; ETOILES.renderOrder = -1; scene.add(ETOILES);

// ------------------------------------------------------------------ lune : une demi-boule claire (la face éclairée, avec ses mers) qui tourne d'un huitième de tour par nuit
const M_LUNE = matCiel();
const LUNE = new THREE.Mesh(geoDe(g => {
  g.add(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI), 0xfdf6dc);  // l'hémisphère tourné vers +z : vu de biais, il donne le croissant
  for (const [x, y, r] of [[-0.3, 0.3, 0.26], [0.25, 0.1, 0.2], [-0.05, -0.4, 0.22], [0.4, -0.35, 0.12]]) g.ball(r, 0xd8d0b8, { x, y, z: Math.sqrt(1 - x * x - y * y) - 0.03, sz: 0.2 }, 1);
}), M_LUNE);
LUNE.frustumCulled = false; LUNE.renderOrder = -1; LUNE.visible = false; scene.add(LUNE);
let nuitN = 0, etaitNuit = false;
/** La phase de la lune (0 nouvelle, 4 pleine, de 0 à 7) ; elle avance d'un huitième à chaque nuit. */
export const phaseLune = () => nuitN % 8;

// ------------------------------------------------------------------ lumières des villes dans les rivières, la nuit
const NV = 300, VILLES = taches(NV, 1.3);
let lueurs = [], sigLueurs = '';
function poserLueurs() {
  const R = pointsRiviere(), B = casesBaties(), C = carte(); lueurs = [];
  if (!R || !B || !C) return;
  for (const [i, pts] of R) {
    const q = posCase(i), pres = B.has(i) || [...B].some(b => { const p = posCase(b); return (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 1.2; });
    if (!pres) continue;
    pts.forEach(([x, z], k) => { if (k % 2 === 0 && lueurs.length < NV) lueurs.push({ x, z, y: hauteur(i) + 0.016, ph: hache(i, k, 95) * 6, s: 0.05 + hache(i, k, 96) * 0.05 }); });
  }
}

// ------------------------------------------------------------------ taches de lumière au sol : demandées à chaque image par lueur()
const NG = 400, LUEURS = taches(NG, 1);
const aPoser = [];
/** Une tache de lumière au sol cette image-ci (repère du plateau) : sous une lanterne allumée, devant les phares d'une voiture.
 *  r : son rayon ; allongement : étirée vers cap (radians, 0 = +x), pour un faisceau de phares. */
export function lueur(x, y, z, r = 0.1, allongement = 1, cap = 0) { if (aPoser.length < NG * 6) aPoser.push(x, y, z, r, allongement, cap); }

// ------------------------------------------------------------------ feux des phares : demandés à chaque image par feuPhare()
// (monde.js pour les bâtiments posés, modernes.js pour leurs pièces mobiles : une même lanterne demandée deux fois ne compte qu'une fois)
const NPH = 32, LG_F = 0.9;
// le double faisceau des phares du moteur (la pièce « feu » d'Empire.js), dans son matériau des fenêtres : chaud la nuit
const FAISCEAUX = inst(geoDe(g => { g.cone(0.04, LG_F, 6, 0xfff2b0, { rz: Math.PI / 2, x: LG_F }); g.cone(0.04, LG_F, 6, 0xfff2b0, { rz: -Math.PI / 2, x: -LG_F }); }), FEN, NPH);
const LANTERNES = inst(geoDe(g => g.ball(1, 0xffffff, {}, 1)), LUEUR, NPH);  // la lanterne : une boule qui luit la nuit (et que le halo du rendu fait rayonner)
const C_LAMPE = new THREE.Color(0xfff2b0), C_BRASIER = new THREE.Color(PAL.orange);
const phares = [];
/** Le feu d'un phare cette image-ci (repère du plateau) : la lanterne et, si faisceau, deux faisceaux tournants, la nuit et au
 *  crépuscule seulement, comme ceux du moteur (sans faisceau : le brasier de 1700, une lanterne orangée). En qualité légère,
 *  pas de taches du faisceau sur l'eau : la lanterne et les faisceaux seuls. */
export function feuPhare(x, y, z, faisceau = true) {
  for (let k = 0; k < phares.length; k += 4) if (Math.abs(phares[k] - x) + Math.abs(phares[k + 1] - y) + Math.abs(phares[k + 2] - z) < 0.05) return;
  if (phares.length < NPH * 4) phares.push(x, y, z, faisceau ? 1 : 0);
}
function dessinerPhares(t) {
  const k = Math.min(1, (climat.nuit || 0) + (climat.aube || 0) * 0.75), halo = qualite.niveau !== 'leger';
  let nf = 0, nh = 0;
  for (let i = 0; i < phares.length; i += 4) {
    const x = phares[i], y = phares[i + 1], z = phares[i + 2], a = t * 1.1 + x * 3 + z * 7;
    if (phares[i + 3] && k > 0.35) {
      FAISCEAUX.setMatrixAt(nf++, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_Y, a), _s.set(1, 1, 1)));
      if (halo && carte()) for (const s of [1, -1]) {  // la tache du faisceau sur l'eau (ou la côte), à son bout
        const ex = x + Math.cos(a) * s * LG_F, ez = z - Math.sin(a) * s * LG_F;
        lueur(ex, Math.max(MER, hauteurEn(ex, ez)) + 0.012, ez, 0.22, 2.6, a);
      }
    }
    LANTERNES.setMatrixAt(nh, _m.compose(_p.set(x, y, z), _q.identity(), _s.setScalar((phares[i + 3] ? 0.045 : 0.036) * (1 + 0.3 * k)))); LANTERNES.setColorAt(nh++, phares[i + 3] ? C_LAMPE : C_BRASIER);
  }
  FAISCEAUX.count = nf; FAISCEAUX.visible = nf > 0; FAISCEAUX.instanceMatrix.needsUpdate = true;  // (sans phare : pas d'appel de dessin)
  LANTERNES.count = nh; LANTERNES.visible = nh > 0; LANTERNES.instanceMatrix.needsUpdate = true; if (LANTERNES.instanceColor) LANTERNES.instanceColor.needsUpdate = true;
  phares.length = 0;
}

chaqueImage((dt, t) => {
  dessinerPhares(t);  // (même sans plateau : les vitrines de bâtiments)
  const C = carte(); if (!C) return;
  const nuit = Math.min(1, (climat.nuit || 0) + (climat.aube || 0) * 0.3), couvert = Math.min(1, (climat.nuages || 0) / 12);
  if (climat.heure === 'nuit' && !etaitNuit) nuitN++;
  etaitNuit = climat.heure === 'nuit';
  // étoiles et lune : un ciel lointain, centré sur la caméra, qui tourne lentement ; plus vives que le blanc la nuit, pour le halo du rendu
  ETOILES.position.copy(camera.position); ETOILES.scale.setScalar(Math.max(60, cam.d * 4)); ETOILES.rotation.y = t * 0.004;
  M_ETOILE.opacity = nuit * (1 - couvert) * 0.9; M_ETOILE.color.setScalar(1 + nuit * 0.8);
  ETOILES.visible = M_ETOILE.opacity > 0.02;
  const lune = phaseLune() !== 0 && nuit > 0.1 && couvert < 0.8;
  M_LUNE.opacity += ((lune ? nuit * (1 - couvert * 0.7) : 0) - M_LUNE.opacity) * Math.min(1, dt * 2);
  LUNE.visible = M_LUNE.opacity > 0.02;
  if (LUNE.visible) {
    _v.set(cam.x - camera.position.x, 0, cam.z - camera.position.z).normalize();  // au loin, devant le regard, haut dans le ciel
    const k = cam.d * 2.2; LUNE.position.set(cam.x + _v.x * k - _v.z * k * 0.3, cam.d * 0.9, cam.z + _v.z * k + _v.x * k * 0.3); LUNE.scale.setScalar(cam.d * 0.09);
    LUNE.quaternion.copy(camera.quaternion).multiply(_q.setFromAxisAngle(_Y, (phaseLune() - 4) * Math.PI / 4));  // face au regard à la pleine lune, de dos à la nouvelle
  }
  // lumières des villes dans les rivières, et taches demandées depuis l'image précédente : éteintes le jour (comme les halos du moteur)
  const sig = (pointsRiviere()?.size || 0) + ':' + (casesBaties()?.size || 0);
  if (sig !== sigLueurs) { sigLueurs = sig; poserLueurs(); }
  let nv = 0, ng = 0;
  VILLES.visible = LUEURS.visible = U.uNight.value > 0.1;
  if (VILLES.visible) {
    for (const l of lueurs) {
      const s = l.s * (0.8 + 0.3 * Math.sin(t * 3 + l.ph));
      VILLES.setMatrixAt(nv++, _m.compose(_p.set(l.x, l.y, l.z), _q.identity(), _s.set(s * 0.6, 1, s * 1.8)));
    }
    for (let k = 0; k < aPoser.length; k += 6) {
      const r = aPoser[k + 3];
      LUEURS.setMatrixAt(ng++, _m.compose(_p.set(aPoser[k], aPoser[k + 1], aPoser[k + 2]), _q.setFromAxisAngle(_Y, aPoser[k + 5]), _s.set(r * aPoser[k + 4], 1, r)));
    }
  }
  aPoser.length = 0;
  VILLES.count = nv; VILLES.instanceMatrix.needsUpdate = true; LUEURS.count = ng; LUEURS.instanceMatrix.needsUpdate = true;
});

// Petites touches du temps qui passe, toutes automatiques (elles suivent climat, posé par meteo.js) :
// feuilles qui tombent près des forêts en automne (les particules « leaf » du moteur, rousses) ;
// (la brume du matin sur l'eau n'est plus dessinée ici : c'est la brume de vallée du moteur, forte à l'aube, voir Ambiance.js) ;
// givre sur les toits quand il gèle sans neige au sol (d'après les toits relevés par modeles.js ; monde.js donne ses bâtiments par toitsDe()).
import { THREE, scene, chaqueImage, hache, cam, posCase, voisins, qualite, moteur, MER } from './scene.js';
import { carte, hauteur, solEn, TERRE, casesBaties, casesBiome } from './plateau.js';
import { toon, MAT } from './toon.js';
import { geoDe } from '../engine/models.js';
import { touffeRefaite, duneRefaite } from './refaits_divers.js';
import { climat, bouffee } from './vie.js';

const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; scene.add(m); return m; };
let carteVue = null, forets = [];

// les lieux : les cases boisées, pour les feuilles (refaits quand la carte change)
function lieux(C) {
  carteVue = C; forets = [];
  for (let i = 0; i < C.terrain.length; i++) if (TERRE(C.terrain[i]) && (C.foret?.[i] || C.arbres?.[i] > 0)) forets.push(i);
}

// ------------------------------------------------------------------ feuilles d'automne : les feuilles du moteur (celles que ses tempêtes arrachent), rousses
function feuille() {  // une feuille part du haut d'un arbre d'une case boisée proche du regard
  const P = moteur.particles, R = Math.max(4, cam.d * 0.45); if (!P?.enabled) return;
  for (let essai = 0; essai < 8; essai++) {
    const i = forets[Math.random() * forets.length | 0], q = posCase(i);
    if (Math.hypot(q.x - cam.x, q.z - cam.z) > R) continue;
    const S = P.systems[0], k = S.next;
    P.emit('leaf', q.x + (Math.random() - 0.5) * 0.8, hauteur(i) + 0.25 + Math.random() * 0.3 - MER, q.z + (Math.random() - 0.5) * 0.8, 0, -0.6, 0);  // (−0,6 : elle tombe au lieu de s'envoler)
    // shortcut: emit ne prend pas de couleur, la teinte est réglée après coup dans le tableau de Particles (7 : orangé, 8 : ocre) ; à remplacer si le moteur gagne une feuille d'automne
    S.colIdx[k] = Math.random() < 0.7 ? 7 : 8;
    return;
  }
}

// ------------------------------------------------------------------ herbes hautes des prés proches du regard, qui ondulent au vent
const NH = 420, M_HERBE = toon(0xa8d060, { vertexColors: true }); // (les nuances des brins, teintées par la saison)
const HERBES = inst(touffeRefaite(), M_HERBE, NH), herbes = [];
let herbesX = 1e9, herbesZ = 1e9;
function semerHerbes(C) {  // autour du regard, sur les prés et plaines sans bâti ni forêt (case de terrain 4)
  herbes.length = 0; herbesX = cam.x; herbesZ = cam.z;
  const B = casesBaties() || new Set(), R = 6;
  for (let k = 0; k < NH * 4 && herbes.length < NH; k++) {
    const x = cam.x + (hache(k, 1, 130) - 0.5) * 2 * R, z = cam.z + (hache(k, 2, 131) - 0.5) * 2 * R;
    let i = -1, best = 1e9; for (const n of autour) { const q = posCase(n), d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < best) { best = d; i = n; } }
    if (i < 0 || C.terrain[i] !== 4 || C.foret?.[i] || B.has(i)) continue;
    herbes.push({ x, z, y: hauteur(i), ph: hache(k, 3, 132) * 6, s: 0.7 + hache(k, 4, 133) * 0.7 });
  }
}
let autour = [];  // la case du regard et ses voisines sur 4 rangs : on y cherche la case de chaque brin

// ------------------------------------------------------------------ givre sur les toits
const PRISME = geoDe(g => g.roof(1, 1, 1, 0xffffff, { ry: Math.PI / 2, y: -1 / 6 })); // (le toit à deux pans du moteur, faîtage selon z, un peu enfoncé pour couvrir le toit)
const M_GIVRE = toon(0xeef5ff, { transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
let GIVRE = null, givreT = 0;
var batisPoses;  // var : monde.js peut s'inscrire avant que ce module ait fini de se charger (imports circulaires)
/** f() : les bâtiments posés (itérable de [id, { mesh, rel }]) dont les toits givrent ; monde.js s'inscrit lui-même. */
export function toitsDe(f) { batisPoses = f; }
function poserGivre() {
  const toits = [];
  for (const [, b] of batisPoses?.() || []) if (b.mesh?.parent && b.rel?.toits?.length) { b.mesh.updateMatrixWorld(); for (const t of b.rel.toits) toits.push([b.mesh.matrixWorld, t]); }
  if (!GIVRE || GIVRE.instanceMatrix.count < toits.length) { if (GIVRE) { scene.remove(GIVRE); GIVRE.dispose(); } GIVRE = inst(PRISME, M_GIVRE, Math.max(64, Math.ceil(toits.length * 1.3))); }
  toits.forEach(([M, t], k) => {
    _l.compose(_p.set(t.x, t.y + t.h / 6, t.z), _q.setFromEuler(_e.set(0, t.ry || 0, 0)), _s.set(t.w * 1.03, t.h * 1.06, t.d * 1.03));
    GIVRE.setMatrixAt(k, _m.multiplyMatrices(M, _l));
  });
  GIVRE.count = toits.length; GIVRE.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ dunes du désert (biome de plateau.js) : elles migrent sous le vent,
// se couchent en travers, s'effacent d'un côté de la case pour renaître de l'autre ; du sable s'envole par grand vent
const ND = 300, M_DUNE = MAT;
const DUNES = inst(duneRefaite(), M_DUNE, ND);
DUNES.castShadow = true;
let deserts = [], dunesT = 0;
function majDunes(dt, t) {
  if ((dunesT -= dt) <= 0) { dunesT = 2; deserts = casesBiome('desert'); }
  let n = 0;
  const v = Math.min(1.4, climat.vent || 0.3), dx = Math.cos(climat.dir || 0), dz = Math.sin(climat.dir || 0), cap = -(climat.dir || 0);
  for (const i of deserts) {
    const q = posCase(i);
    if (Math.abs(q.x - cam.x) > cam.d + 6 || Math.abs(q.z - cam.z) > cam.d + 6) continue;
    for (let k = 0; k < 4 && n < ND; k++) {
      const u = (t * 0.004 * (0.3 + v) + hache(i, k, 7)) % 1, d = (u - 0.5) * 0.9, ox = (hache(i, k, 8) - 0.5) * 0.7, s = Math.sin(u * Math.PI) * (0.8 + hache(i, k, 9) * 0.5);
      const x = q.x + dx * d - dz * ox, z = q.z + dz * d + dx * ox;
      DUNES.setMatrixAt(n++, _m.compose(_p.set(x, solEn(x, z), z), _q.setFromAxisAngle(_s.set(0, 1, 0), cap + Math.PI / 2), _s.set(s, s, s)));
      if (v > 0.6 && !climat.pluie && !climat.neige && Math.random() < dt * 0.4 * v * qualite.part) bouffee(x + dx * 0.05, solEn(x, z) + 0.02, z + dz * 0.05, 'poussiere', 0.35);
    }
  }
  DUNES.count = n; DUNES.instanceMatrix.needsUpdate = true;
}

chaqueImage((dt, t) => {
  const C = carte(); if (!C) return;
  majDunes(dt, t);
  if (C !== carteVue) lieux(C);
  // feuilles : seulement en automne, près des forêts que l'on regarde (une trentaine par seconde)
  if (climat.saison === 3 && !climat.neige && forets.length) for (let k = dt * 30 * Math.min(1, qualite.part) + Math.random() | 0; k > 0; k--) feuille();
  // herbes : refaites quand le regard s'éloigne ; couchées par le vent, absentes sous la neige
  if (Math.hypot(cam.x - herbesX, cam.z - herbesZ) > 2.5) {
    let i = -1, best = 1e9; for (let n = 0; n < C.terrain.length; n++) { const q = posCase(n), d = (q.x - cam.x) ** 2 + (q.z - cam.z) ** 2; if (d < best) { best = d; i = n; } }
    autour = [i]; for (let r = 0; r < 4; r++) for (const n of [...autour]) for (const v of voisins(n)) if (!autour.includes(v)) autour.push(v);
    semerHerbes(C);
  }
  const herbe = climat.saison !== 0 && !climat.neigeSol && cam.d < 22;
  HERBES.visible = herbe;
  if (herbe) {
    const v = Math.min(1.4, climat.vent || 0.3), dx = Math.cos(climat.dir || 0), dz = Math.sin(climat.dir || 0);
    M_HERBE.color.setHex(climat.sec ? 0xc8b860 : climat.saison === 3 ? 0xb0a850 : 0xa8d060);  // plus clair que le pré, pour se voir
    const n = Math.round(herbes.length * Math.min(1, qualite.part));
    for (let k = 0; k < n; k++) {
      const h = herbes[k], pli = (0.15 + 0.35 * v) * (0.6 + 0.4 * Math.sin(t * (1.5 + v * 2) + h.ph + h.x * 3));
      HERBES.setMatrixAt(k, _m.compose(_p.set(h.x, h.y, h.z), _q.setFromEuler(_e.set(dz * pli, 0, -dx * pli)), _s.set(h.s, h.s, h.s)));
    }
    HERBES.count = n; HERBES.instanceMatrix.needsUpdate = true;
  }
  // givre : il gèle, sans neige au sol ; les toits se refont de temps en temps (bâtiments construits ou détruits)
  const givre = climat.gel > 0.05 && !climat.neigeSol ? Math.min(1, climat.gel * 1.5) : 0;
  M_GIVRE.opacity += (givre * 0.6 - M_GIVRE.opacity) * Math.min(1, dt);
  if (M_GIVRE.opacity > 0.02) { if ((givreT -= dt) <= 0) { givreT = 2; poserGivre(); } }
  if (GIVRE) GIVRE.visible = M_GIVRE.opacity > 0.02;
});

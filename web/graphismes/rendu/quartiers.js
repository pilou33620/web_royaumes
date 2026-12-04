// La vie des quartiers, sur les seuls bâtiments proches du centre du regard : fenêtres qui s'allument une à une et volets selon l'heure
// et le temps, ombres chinoises, voilages, gouttières, flaques, seaux, personnages de la saison et de la nuit (veilleur, allumeur,
// boulanger, coq, chats, hibou, chauves-souris), rues peuplées (promeneurs, métiers, crieur, patrouille, attelages), marché et école,
// lune et étoiles filantes. Personnages : les figurines du moteur (refaits_vie.js), regroupées en InstancedMesh par modèle (troupe de vie.js).
// S'y ajoute la vie des quartiers du moteur (../engine/Anciens.js) autour des bâtiments redessinés : promeneurs, linge, jour de marché,
// réverbères et allumeur.
import { THREE, scene, chaqueImage, hache, cam, camera, posCase, voisins, qualite, MER } from './scene.js';
import * as P from './plateau.js';
import * as M from './monde.js';
import { climat, troupe, PROCHES, remplirFenetres, bouffee, particule as particuleMoteur, teinteParticule, lueurs, matModules } from './vie.js';
import { caseVisible } from './brouillard.js';
import { lueur } from './nuit.js';
import { toon } from './toon.js';
import { voletCite, voilageCite, vitreCite, silhouetteCite, ondeCite, luneCite, matVitre, matOnde } from './refaits_cite.js';
import { flaqueRefaite, matFlaque } from './refaits_voies.js';
import { piecesMarche, casesMarelle, ETALS, ROND, QUARTIER } from './modeles.js';
import { MODELES_QUARTIERS, modeleQuartier } from './refaits_vie.js';
import { vivant } from './refaits.js';
import { REFAITS } from '../engine/Empire.js';

const ECH = 0.04, ECH_BAT = 0.1, DALLE = 0.025;
const RAYON = 2.6, MAX_BATS = 10, D_MAX = 30; // le voisinage du regard : bâtiments à moins de RAYON du centre, les MAX_BATS plus proches, caméra à moins de D_MAX
const MAX_PERSOS = 170, MAX_PARTS = 600;
const VITRE = 0x3a4652;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const AXE_Y = V(0, 1, 0), UN = V(1, 1, 1);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(), _p = V(), _v = V(), _w = V(), _col = new THREE.Color(), _e = new THREE.Euler();
const ROOT = new THREE.Group(); scene.add(ROOT);

// ------------------------------------------------------------------ le temps qu'il fait et l'heure (climat, tenu par meteo.js)
let ETAT = null, EPOQUE = 'ancien', SAISON = 2, MOIS = 3, METEO = 'beau', tMeteo = 99, t = 0, FLAQUE = 0, VENT = 0.3;
const H = { phase: 'jour', p: 0 };
const METEO_DE = { soleil: 'beau', gel: 'beau', nuages: 'nuageux' };
const PLUVIEUX = () => METEO === 'pluie' || METEO === 'orage' || METEO === 'tempete';
const PLUIE = () => climat.pluie && !climat.neige;
const NEIGE_SOL = () => !!climat.neigeSol;
const SEC = () => !PLUVIEUX() && METEO !== 'neige';
const DOUX = () => METEO === 'beau' || METEO === 'nuageux';
const CLAIR = () => ({ beau: 1, canicule: 1, nuageux: 0.45 })[METEO] || 0;
const JOUR = () => H.phase === 'jour', SOIR = () => H.phase === 'crepuscule', NUIT = () => H.phase === 'nuit', AUBE = () => H.phase === 'aube';
const DEHORS = () => JOUR() || (AUBE() && H.p > 12) || (SOIR() && H.p < 14); // les heures où l'on est dehors
const ORAGEUX = () => METEO === 'orage' || METEO === 'tempete';
// la phase de la lune suit le mois du tour (0 nouvelle, 0,5 pleine) : huit phases sur l'année
const PHASE_LUNE = m => ((m + 4) % 8) / 8;

// ------------------------------------------------------------------ repères des bâtiments proches (coordonnées locales de web_power → monde)
let BATS = []; // { b, cle, id, M, x, y, z, th, cos, sin, rel, case }
const posB = (k, lx, lz) => ({ x: k.x + (lx * k.cos + lz * k.sin) * ECH_BAT, z: k.z + (-lx * k.sin + lz * k.cos) * ECH_BAT });
const pres = (k, lx, lz) => { const p = posB(k, lx, lz); return { x: p.x, z: p.z, y: k.y + DALLE }; };
const capB = (k, dx, dz) => k.th - Math.atan2(dz, dx); // cap d'un modèle (face à +x) qui regarde la direction locale (dx, dz)
const monde = (k, x, y, z) => V(x, y, z).applyMatrix4(k.M);
const cadre = (k, x, y, z, ry) => new THREE.Matrix4().multiplyMatrices(k.M, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(AXE_Y, ry), UN));
const dansCadre = (Mc, x, y, z) => V(x, y, z).applyMatrix4(Mc);
/** Une pièce accrochée à un cadre (fenêtre, porte, toit) : le cadre est en unités de web_power, le modèle aussi (échelle 1 = 0,1 dans le monde). */
function surCadre(o, Mc, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { _m.copy(Mc).multiply(_m2.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s, s, s))); _m.decompose(o.position, o.quaternion, o.scale); }

// ------------------------------------------------------------------ pièces dynamiques en InstancedMesh (une seule passe de dessin par sorte)
function mkInst(geo, mat, n, couleurs = false) { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.visible = false; if (couleurs) { m.setColorAt(0, _col.set(0xffffff)); for (let i = 1; i < n; i++) m.setColorAt(i, _col); } scene.add(m); return m; }
const fin = m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = m.count > 0; };
const NF = 700;
const VITRES = mkInst(vitreCite(), matVitre(), NF, true); // la vitre, posée juste devant celle du modèle : éteinte, allumée, rideau, ouverte
const VOLETS = mkInst(voletCite(), toon(0xffffff), NF * 2, true);
const VOILES = mkInst(voilageCite(), toon(0xf6f2ea, { side: THREE.DoubleSide }), NF);
const SILS = mkInst(silhouetteCite(), matVitre(), 120); // (une ombre : sans ombrage, comme la vitre devant laquelle elle passe)
const FLAQUES = mkInst(flaqueRefaite(), matFlaque(), 160); // (l'eau des flaques du moteur, comme sur les routes : boue.js)
// points lumineux : les braises du moteur (lueurs de vie.js), avancées vers la caméra pour que le mur qui les porte ne les coupe pas
const HALO = lueurs(900, 0.05, 0.07), GRAND = lueurs(80, 0.14, 0.14), PETIT = lueurs(60, 0.012, 0.01);
// particules : celles du moteur (Particles.js, par vie.js). Boules de neige, gouttes, poussière, copeaux, tuiles et feuilles sont ses
// boules éclairées ; les étincelles (braise) ses braises ; les ronds dans l'eau son éclaboussure (splash) à la taille de la flaque.
// Seules les ondes sonores restent des pièces : des anneaux face au regard, qui s'élargissent en s'éteignant.
const SON = mkInst(ondeCite(), matOnde(), 60, true);
const parts = [], sons = []; // parts : les particules en vol (leur temps restant, et ce qui se passe à leur arrivée)
function particule(o) {
  const { genre = 'boule', vie = 1, s = 0.01, col = 0xffffff, g = 0, vx = 0, vy = 0, vz = 0, x, y, z } = o;
  if (genre === 'son') { if (sons.length < 60) sons.push({ age: 0, vie, s, col, x, y, z }); return; }
  if (genre === 'ride') { particuleMoteur({ sys: 0, life: [vie * 0.5, vie * 0.7], size: [s, s * 3.5], alpha: 0.55, col: 0, drift: 0 }, x, y, z); return; }
  if (parts.length >= MAX_PARTS) return;
  // le moteur ne connaît pas le sol : la particule s'éteint en y arrivant
  let T = vie; if (o.sol != null && g > 0 && y > o.sol) T = Math.min(vie, (vy + Math.sqrt(vy * vy + 2 * g * (y - o.sol))) / g);
  const d = genre === 'plaque' ? s * 1.3 : s * 2.4, braise = !!o.braise;
  particuleMoteur({ sys: braise ? 1 : 0, life: [T, T], size: [d, d * (1 + (o.grandit || 0))], alpha: o.grandit ? 0.5 : 3, col: teinteParticule(col, !braise, braise ? 2.5 : 1), gravity: g, drift: (o.vent || 0) * 0.15, heat: braise }, x, y, z, vx, vy, vz);
  parts.push({ t: T, fin: o.fin, x: x + vx * T, y: y + vy * T - g * T * T / 2, z: z + vz * T });
}
function majParticules(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if ((p.t -= dt) <= 0) { parts.splice(i, 1); if (p.fin) p.fin(p); } }
  let n = 0;
  for (let i = sons.length - 1; i >= 0; i--) { const p = sons[i]; if ((p.age += dt) > p.vie) sons.splice(i, 1); }
  for (const p of sons) { const u = p.age / p.vie, e = p.s * (0.35 + u * 1.8); SON.setMatrixAt(n, _m.compose(_p.set(p.x, p.y, p.z), camera.quaternion, _s.set(e, e, e))); SON.setColorAt(n++, _col.setHex(p.col).multiplyScalar(1 - u)); }
  SON.count = n; fin(SON);
}
// ------------------------------------------------------------------ la lune dans un coin du ciel (sa phase suit le mois), étoiles filantes des nuits d'été
// La caméra regarde vers le sol : il n'y a pas de ciel dans le cadre ; la lune et les filantes sont posées devant la caméra, comme dans la maquette.
// La lune est une boule du moteur à demi éclairée, tournée selon sa phase ; son halo, un point lumineux du moteur ; l'étoile filante,
// une traînée de ses braises. Halo et filante sont lâchés tout près de l'objectif (à 3 unités) pour passer devant le relief.
const MAT_LUNE = Object.assign(matVitre(), { transparent: true, fog: false, depthWrite: false, depthTest: false });
const LUNE = new THREE.Mesh(luneCite(), MAT_LUNE); LUNE.renderOrder = 10; LUNE.visible = false;
camera.add(LUNE);
if (!camera.parent) scene.add(camera);
const HALO_LUNE = lueurs(1, 1), C_HALO_LUNE = new THREE.Color(0x9fb4ff), BLANC_FILANTE = teinteParticule(0xffffff, false, 1.5), PRES = 0.03;
/** Un point donné dans le repère de la caméra, rendu dans celui des modules. */
const devant = (x, y, z) => { camera.localToWorld(_w.set(x, y, z)); _w.y += MER; return _w; };
const fil = { t: 2, x: 0, y: 0, vx: 0, vy: 0 };
function majCiel(dt) {
  const nuit = Math.min(1, (climat.nuit || 0) + (climat.aube || 0) * 0.35) * CLAIR();
  const f = PHASE_LUNE(MOIS);
  const D = 100, hh = D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), hw = hh * camera.aspect;
  LUNE.visible = nuit > 0.02 && f !== 0;
  LUNE.position.set(hw - hh * 0.24, hh * 0.62, -D); LUNE.scale.setScalar(hh * 0.08); LUNE.rotation.y = Math.PI - 2 * Math.PI * f; // (0 : nouvelle, la face claire au loin ; 0,5 : pleine)
  MAT_LUNE.opacity = Math.min(1, nuit * 1.3); MAT_LUNE.color.setScalar(1.4);
  if (LUNE.visible) { HALO_LUNE.geometry.attributes.aSize.setX(0, hh * PRES * 0.55 * (0.4 + Math.sin(f * Math.PI))); HALO_LUNE.geometry.attributes.aSize.needsUpdate = true; HALO_LUNE.mettre(devant((hw - hh * 0.24) * PRES, hh * 0.62 * PRES, -D * PRES), C_HALO_LUNE, 0.4 * nuit); }
  HALO_LUNE.fin();
  fil.t -= dt;
  const actif = NUIT() && SAISON === 2 && CLAIR() >= 1;
  if (actif && fil.t <= 0 && fil.t > -0.7) {
    if (!fil.vx) { fil.x = (Math.random() * 1.2 - 0.6) * hw; fil.y = hh * (0.3 + Math.random() * 0.35); const a = -0.35 - Math.random() * 0.5; fil.vx = Math.cos(a) * hw * 1.6 * (Math.random() < 0.5 ? 1 : -1); fil.vy = Math.sin(a) * hw * 1.6; }
    // trois braises par image le long du chemin parcouru : elles restent derrière la tête et s'éteignent, c'est la traînée
    const u = -fil.t, T = { sys: 1, life: [0.18, 0.28], size: [hh * PRES * 0.02, hh * PRES * 0.006], alpha: 4 * Math.sin(u / 0.7 * Math.PI), col: BLANC_FILANTE, drift: 0 };
    for (let k = 0; k < 3; k++) { const v = Math.max(0, u - dt * k / 3), p = devant((fil.x + fil.vx * v) * PRES, (fil.y + fil.vy * v) * PRES, -D * PRES); particuleMoteur(T, p.x, p.y, p.z); }
  } else { if (fil.t <= -0.7) { fil.t = 3 + Math.random() * 4; fil.vx = 0; } if (!actif && fil.t < 0) fil.t = 1; }
}

// ------------------------------------------------------------------ personnages et bêtes : les modèles du moteur (refaits_vie.js), face à +x
const MODELES = { ...MODELES_QUARTIERS };
/** Un modèle nommé, assemblé à la première demande (seules les tenues de l'époque affichée sont assemblées). */
const mod = nom => { if (!MODELES[nom]) MODELES[nom] = modeleQuartier(nom); return nom; };
const TROUPE = troupe(MODELES, MAX_PERSOS, false); // sans ombre portée : à cette taille, elle coûterait une passe de plus par modèle pour presque rien

// ------------------------------------------------------------------ les animations : un acteur, son mouvement, sa condition
let ACT = [];
/** o : l'acteur ; f(t, dt, o) : son mouvement ; quand() : visible ou non. */
const ajoute = (o, f, quand) => { ACT.push({ o, f, quand }); return o; };
const RIEN = new THREE.Object3D(); // le support des animations sans personnage (chef d'orchestre, tuiles, lueur du four…)
/** Marche le long d'une ligne brisée (points du monde), en boucle ou en va-et-vient ; y : hauteur du sol. */
function longer(o, pts, d, boucle, y, saut = 0.004) {
  const segs = []; let L = 0;
  const n = boucle ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6; segs.push([a, b, l, L]); L += l; }
  const u = boucle ? ((d % L) + L) % L : L - Math.abs(((d % (2 * L)) + 2 * L) % (2 * L) - L);
  const sens = boucle || ((d % (2 * L)) + 2 * L) % (2 * L) < L ? 1 : -1;
  const s = segs.find(x => u <= x[3] + x[2]) || segs[segs.length - 1], f = (u - s[3]) / s[2];
  o.position.set(s[0].x + (s[1].x - s[0].x) * f, y + Math.abs(Math.sin(d * 60)) * saut, s[0].z + (s[1].z - s[0].z) * f);
  o.rotation.set(0, -Math.atan2((s[1].z - s[0].z) * sens, (s[1].x - s[0].x) * sens), 0);
}

// ------------------------------------------------------------------ les rues : joints entre les dalles des cases bâties, et routes du royaume
// Les promeneurs vont de carrefour en carrefour et choisissent au hasard la rue suivante.
let GRAPHE = [];
const coinCase = (c, i, r = 0.98) => { const k = posCase(c); return { x: k.x + Math.sin(i * Math.PI / 3) * r, z: k.z + Math.cos(i * Math.PI / 3) * r }; };
function construireGraphe(cases) {
  const nds = [], idx = new Map();
  const n = p => { const c = `${Math.round(p.x * 50)},${Math.round(p.z * 50)}`; if (!idx.has(c)) { idx.set(c, nds.length); nds.push({ x: p.x, z: p.z, v: [], y: 0 }); } return idx.get(c); };
  const lier = (a, b) => { const i = n(a), j = n(b); if (i === j || nds[i].v.includes(j)) return; nds[i].v.push(j); nds[j].v.push(i); };
  for (const c of cases) for (let i = 0; i < 6; i++) lier(coinCase(c, i), coinCase(c, i + 1));
  // les routes : du milieu du bord commun de deux cases (sur le joint) au point de passage d'une case non bâtie (comme routes.js)
  const bati = new Set((ETAT?.batiments || []).map(b => b.case)), pres = new Set(cases);
  for (const c of cases) for (const v of voisins(c)) pres.add(v);
  const P0 = i => { const q = posCase(i); return { x: q.x + (hache(q.c, q.r, 17) - 0.5) * 0.3, z: q.z + (hache(q.c, q.r, 19) - 0.5) * 0.3 }; };
  for (const [a, b] of ETAT?.routes || []) {
    if (!pres.has(a) || !pres.has(b) || !caseVisible(a) || !caseVisible(b)) continue;
    const A = posCase(a), B = posCase(b), mil = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 };
    for (const c of [a, b]) if (!bati.has(c)) lier(mil, P0(c));
    // au bord d'une case bâtie, le milieu du bord se raccorde à ses deux coins (le bord n est entre les coins n et n + 1)
    const c0 = cases.includes(a) ? a : cases.includes(b) ? b : -1;
    if (c0 >= 0) { const K = posCase(c0), d = Math.atan2(mil.x - K.x, mil.z - K.z), k = Math.round(d / (Math.PI / 3) - 0.5); for (const i of [k, k + 1]) lier(mil, coinCase(c0, i)); }
  }
  for (const nd of nds) nd.y = Math.max(P.solEn(nd.x + 0.08, nd.z), P.solEn(nd.x - 0.08, nd.z), P.solEn(nd.x, nd.z + 0.08), P.solEn(nd.x, nd.z - 0.08)) + 0.012;
  return nds;
}
const PROMENEURS = [];
function promeneur(i, v, o = {}) {
  const a = (i * 5 + 3) % GRAPHE.length;
  const w = { a, b: GRAPHE[a].v[i % GRAPHE[a].v.length] ?? a, u: hache(i, 3, 61), v, pause: 0, salut: 0, attente: 1 + (i % 4), d: i, x: 0, z: 0, y: 0, cap: 0, dx: 1, dz: 0, lat: 0.04, f: 50 + hache(i, 4, 61) * 35, saut: 0.002 + hache(i, 5, 61) * 0.004, flane: 0.25, pauseL: 2, veh: false, vis: false, salue: true, visible: () => false, ...o };
  PROMENEURS.push(w); pasPromeneur(w, 0); return w;
}
function pasPromeneur(w, dt) {
  if (w.salut > 0) w.salut -= dt;
  w.attente -= dt;
  if (w.pause > 0) { w.pause -= dt; return; }
  let A = GRAPHE[w.a], B = GRAPHE[w.b], L = Math.hypot(B.x - A.x, B.z - A.z) || 1e-3;
  w.u += w.v * dt / L; w.d += w.v * dt;
  if (w.u >= 1) { // au carrefour : une autre rue au hasard (pas celle d'où l'on vient, sauf au bout d'une impasse) ; les attelages évitent les impasses
    const prec = w.a; w.a = w.b;
    let vs = GRAPHE[w.a].v.filter(j => j !== prec);
    if (w.veh) { const ok = vs.filter(j => GRAPHE[j].v.length > 1); if (ok.length) vs = ok; }
    w.b = vs.length ? vs[Math.random() * vs.length | 0] : prec; w.u = 0;
    if (Math.random() < w.flane) w.pause = 0.8 + Math.random() * w.pauseL;
    A = GRAPHE[w.a]; B = GRAPHE[w.b]; L = Math.hypot(B.x - A.x, B.z - A.z) || 1e-3;
  }
  w.dx = (B.x - A.x) / L; w.dz = (B.z - A.z) / L;
  w.x = A.x + (B.x - A.x) * w.u - w.dz * w.lat; w.z = A.z + (B.z - A.z) * w.u + w.dx * w.lat; w.y = A.y + (B.y - A.y) * Math.min(1, w.u); w.cap = -Math.atan2(w.dz, w.dx); // chacun garde sa droite
}
/** Pose un acteur sur un promeneur, décalé de av le long de la marche et de cote sur le côté (unités du monde). */
function poser(o, w, av = 0, cote = 0, sautK = 1) {
  const marche = w.pause <= 0;
  o.position.set(w.x + w.dx * av - w.dz * cote, w.y + (marche ? Math.abs(Math.sin(w.d * w.f)) * w.saut * sautK : 0), w.z + w.dz * av + w.dx * cote);
  o.rotation.set(0, w.cap, w.salut > 0 ? -Math.sin(w.salut / 1.6 * Math.PI) * 0.35 : marche ? Math.sin(w.d * w.f * 0.5) * 0.04 : 0);
}
function saluts() {
  for (let i = 0; i < PROMENEURS.length; i++) {
    const a = PROMENEURS[i]; if (!a.vis || !a.salue || a.pause > 0 || a.attente > 0) continue;
    for (let j = i + 1; j < PROMENEURS.length; j++) {
      const b = PROMENEURS[j]; if (!b.vis || !b.salue || b.pause > 0 || b.attente > 0) continue;
      if (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 0.11) continue;
      if (Math.random() < 0.65) { for (const [p, q] of [[a, b], [b, a]]) { p.pause = 1.8; p.salut = 1.6; p.attente = 9; p.cap = -Math.atan2(q.z - p.z, q.x - p.x); } }
      else a.attente = b.attente = 3;
      break;
    }
  }
}

// ------------------------------------------------------------------ fenêtres, volets, voilages, ombres chinoises ; lanternes et réverbères
let FEN = [], SILWIN = [], LAMPES = [], LANTERNES = [], TABLES = [], RUISS = [], FLAQUES_POS = [], TOITS = [];
// la lumière des fenêtres selon l'époque : chandelle, lampe à huile, lampe plus claire (quinquet), bec de gaz ; et son vacillement
const LAMPE = { ancien: [0xffa24a, 0.3], lumieres: [0xffb85a, 0.14], empire: [0xffc870, 0.08], industrie: [0xfff2cc, 0.015] };
const RUE = { ancien: 0xffa850, lumieres: 0xffc060, empire: 0xffcc70, industrie: 0xfff4d0 };
// l'horaire de l'école sur la journée du jeu (300 s), fermée l'été (vacances) et hors du jour
function ECOLE() {
  if (SAISON === 2) return 'vacances';
  if (!JOUR()) return 'fermee';
  const s = H.p;
  return s < 90 ? 'arrivee' : s < 120 ? 'classe' : s < 200 ? 'recre' : s < 225 ? 'classe' : s < 295 ? 'sortie' : 'fermee';
}
const EN_CLASSE = () => { const e = ECOLE(); return e === 'arrivee' || e === 'classe' || e === 'recre'; };
const DEHORS_ECOLE = () => !ORAGEUX(); // par orage ou tempête, les écoliers restent en classe
function cibleLum(f) {
  const ph = H.phase, p = H.p, ind = EPOQUE === 'industrie', cle = f.k.cle;
  if (cle === 'taverne' && ((ph === 'crepuscule' && p > 3) || (ph === 'nuit' && p < 50))) return 1.25; // la taverne s'anime le soir
  if (cle === 'ecole') return EN_CLASSE() && (SAISON === 0 || !CLAIR()) ? 0.8 : 0; // l'école est vide le soir et la nuit
  if (cle === 'marche') return 0;
  if (cle === 'boulangerie' && ((ph === 'nuit' && p > 35) || ph === 'aube')) return 1; // le boulanger se lève avant l'aube
  if (ph === 'crepuscule') return p > 2 + f.rang * 24 ? 1 : 0; // une à une
  if (ph === 'nuit') return f.r2 < (ind ? 0.5 : 0.35) || p < 12 + f.r2 * 42 ? 1 : 0; // elles s'éteignent tard, une à une ; les veilleurs gardent la leur
  if (ph === 'aube') return f.r3 < 0.3 && p < 5 + f.r3 * 60 ? 1 : 0; // quelques lève-tôt
  return (METEO === 'brouillard' && f.r3 < 0.4) || (METEO === 'orage' && f.r3 < 0.25) ? 0.75 : 0;
}
function cibleVolet(f) {
  if (METEO === 'tempete') return f.r2 < 0.55 ? -1 : 0; // la moitié battent, les autres ont été fermés
  if (PLUVIEUX() || (METEO === 'neige' && !DEHORS())) return tMeteo > 0.6 + f.rang * 7 ? 0 : 1; // on les ferme un à un
  if (NUIT()) return f.cible > 0 ? 1 : 0;
  if (AUBE()) return H.p > 2 + f.rang * 24 ? 1 : 0; // on les ouvre un à un
  return 1;
}
// les volets du jeu (vert sous le chaume, bleu-gris ailleurs), un peu ravivés pour qu'on les distingue de la vitre une fois fermés
const VOLET_VIF = { [0x5c7a4a]: 0x6f9a52, [0x4a6a7a]: 0x5a8fb4 };
const VITRE_C = new THREE.Color(VITRE), INTERIEUR = new THREE.Color(0x1c130d), FLASH = new THREE.Color(0xf4f8ff), C_LAMPE = new THREE.Color(), C_ON = new THREE.Color(), C_RID = new THREE.Color();
function majFenetres(dt) {
  const [lc, fl] = LAMPE[EPOQUE], clarte = 0.3 + 0.7 * Math.min(1, (climat.jour || 0) + (climat.aube || 0) * 0.6), ouvertes = METEO === 'canicule' && JOUR(), eclair = climat.eclair || 0;
  C_LAMPE.setHex(lc);
  let nv = 0, nvo = 0;
  for (const f of FEN) {
    f.cible = cibleLum(f);
    f.lum += Math.sign(f.cible - f.lum) * Math.min(Math.abs(f.cible - f.lum), dt * 2.5);
    const vac = 1 - fl * (0.5 + 0.5 * Math.sin(t * 17 + f.i * 3.1) * Math.sin(t * 7.3 + f.i));
    const rideau = METEO === 'orage' || (f.lum > 0.3 && (NUIT() || SOIR()) && f.r3 > 0.6);
    C_RID.setHex(f.rideau);
    _col.copy(ouvertes ? INTERIEUR : rideau ? C_RID : VITRE_C).multiplyScalar(ouvertes ? 1 : clarte * (rideau ? 0.75 : 1));
    if (f.lum > 0) { C_ON.copy(C_LAMPE); if (rideau) C_ON.lerp(C_RID, 0.45).multiplyScalar(1.15); _col.lerp(C_ON.multiplyScalar(vac * 1.5), Math.min(1, f.lum)); } // (plus vive que le blanc, comme les fenêtres du moteur la nuit : elle rayonne)
    if (eclair > 0) _col.lerp(FLASH, eclair * 0.85);
    VITRES.setColorAt(f.i, _col);
    // volets : charnière au bord de la fenêtre, 0 fermé, 1 rabattu contre le mur ; rabattus, ce sont ceux du modèle qu'on voit
    if (f.volet) {
      const c = cibleVolet(f);
      if (c < 0) f.o = THREE.MathUtils.clamp(0.5 + 0.8 * Math.sin(t * (1.7 + f.r3 * 2.2) + f.i) * Math.sin(t * 0.63 + f.i * 3), 0, 1);
      else f.o += Math.sign(c - f.o) * Math.min(Math.abs(c - f.o), dt * 1.4);
      if (f.o < 0.97 && nv < VOLETS.instanceMatrix.count - 1) {
        const ww = f.w, ph = Math.PI * f.o;
        for (const v of [-1, 1]) {
          const cx = v * ww / 2 - v * ww / 4 * Math.cos(v * ph), cz = 0.07 + v * ww / 4 * Math.sin(v * ph);
          _m.copy(f.m).multiply(_m2.compose(_p.set(cx, 0, cz), _q.setFromAxisAngle(AXE_Y, v * ph), _s.set(ww / 2 * 0.93, f.h * 1.05, 0.03)));
          VOLETS.setMatrixAt(nv, _m); VOLETS.setColorAt(nv++, _col.setHex(VOLET_VIF[f.volet] || f.volet));
        }
      }
    } else f.o = 1;
    // lueur de la fenêtre (affaiblie derrière un volet clos)
    if (f.lum > 0.04) HALO.mettre(_p.copy(f.c).addScaledVector(f.n, 0.006), C_ON.copy(C_LAMPE), Math.min(1, f.lum) * vac * (f.volet ? 0.25 + 0.75 * f.o : 1) * (JOUR() ? 0.45 : 0.9));
    // canicule : fenêtres grandes ouvertes, voilage qui ondule dehors
    if (ouvertes && nvo < NF) {
      const a = 0.25 + 0.22 * Math.sin(t * 1.3 + f.i * 1.7);
      _m.copy(f.m).multiply(_m2.compose(_p.set(0, f.h / 2, 0.06), _q.setFromAxisAngle(_v.set(1, 0, 0), -a), UN)).multiply(_m2.compose(_p.set(0, -f.h * 0.45, 0), _q.identity(), _s.set(f.w * 0.8, f.h * 0.9, 0.01)));
      VOILES.setMatrixAt(nvo++, _m);
    }
  }
  VITRES.count = FEN.length; fin(VITRES);
  VOLETS.count = nv; fin(VOLETS);
  VOILES.count = nvo; fin(VOILES);
  // ombres chinoises : on passe derrière le rideau ; on danse derrière ceux de la taverne
  let ns = 0;
  if (NUIT() || SOIR()) for (const f of SILWIN) {
    const tav = f.k.cle === 'taverne';
    if (f.lum < 0.6 || f.o < 0.6 || (!tav && Math.sin(t * 0.21 + f.i * 2.3) < -0.1) || ns > 118) continue;
    const x = Math.sin(t * (tav ? 1.6 : 0.45) + f.i) * (f.w / 2 - f.w * 0.17) * 0.92, saut = tav ? Math.abs(Math.sin(t * 6 + f.i)) * f.h * 0.07 : 0;
    _m.copy(f.m).multiply(_m2.compose(_p.set(x, saut, 0.052), _q.identity(), _s.set(f.w, f.h, 0.004))); SILS.setMatrixAt(ns++, _m); // (la silhouette entière, à l'échelle de la fenêtre)
  }
  SILS.count = ns; fin(SILS);
}
const lampeAllumee = j => (SOIR() && H.p > 1.5 + j * 5) || NUIT() || (AUBE() && H.p < 1.5 + j * 5) || (METEO === 'brouillard' && !NUIT()); // l'allumeur passe toutes les 5 s
function majLampes() {
  const vac = EPOQUE === 'ancien' ? 0.85 + Math.sin(t * 13) * 0.08 + Math.sin(t * 29) * 0.05 : 1, c = _col.setHex(RUE[EPOQUE]);
  LAMPES.forEach((l, j) => { if (lampeAllumee(l.j ?? j)) { GRAND.mettre(l.p, c, (JOUR() ? 0.55 : 1) * vac); lueur(l.p.x, P.solEn(l.p.x, l.p.z) + 0.012, l.p.z, 0.13 * vac); } });  // et sa flaque de lumière au sol
  for (const L of LANTERNES) {
    const tav = L.k.cle === 'taverne' || L.k.cle === 'boulangerie';
    if (METEO === 'brouillard' || (SOIR() && H.p > 4 + L.r * 18) || (NUIT() && (tav || H.p < 30 + L.r * 50))) { HALO.mettre(L.p, c, (JOUR() ? 0.7 : 0.95) * vac); lueur(L.p.x, P.solEn(L.p.x, L.p.z) + 0.012, L.p.z, 0.08 * vac); }
  }
  if (SAISON === 2 && SEC() && (SOIR() || (NUIT() && H.p < 35))) for (const T of TABLES) { HALO.mettre(T.lampe, c, vac); GRAND.mettre(T.lampe, c, 0.3 * vac); }
}
// eau : gouttières qui ruissellent, flaques qui grandissent puis sèchent
function majEau(dt) {
  const pl = PLUIE();
  FLAQUE = NEIGE_SOL() ? 0 : THREE.MathUtils.clamp(FLAQUE + (pl ? dt * 0.12 : -dt * 0.035), 0, 1); // la neige recouvre les flaques
  let n = 0;
  if (FLAQUE > 0.01) FLAQUES_POS.forEach((p, i) => { if (n >= 160) return; const r = (0.028 + hache(i, 4, 4) * 0.03) * FLAQUE; _m.compose(p, _q.identity(), _s.set(r, 1, r * (0.7 + hache(i, 5, 4) * 0.5))); FLAQUES.setMatrixAt(n++, _m); });
  FLAQUES.count = n; fin(FLAQUES);
  if (pl && FLAQUE > 0.2 && FLAQUES_POS.length) for (let i = 0; i < 2; i++) if (Math.random() < dt * 9) { const j = Math.random() * FLAQUES_POS.length | 0, p = FLAQUES_POS[j], r = (0.028 + hache(j, 4, 4) * 0.03) * FLAQUE; particule({ genre: 'ride', x: p.x + (Math.random() - 0.5) * r, y: p.y + 0.002, z: p.z + (Math.random() - 0.5) * r * 0.6, s: r * 0.55, vie: 0.7 }); }
  // filets d'eau des avant-toits : des gouttes du moteur (son blanc d'écume) qui tombent de la rive du toit jusqu'au sol, ou dans le seau
  if (pl) for (const r of RUISS) {
    if ((r.seau && EPOQUE !== 'ancien') || Math.random() > dt * (r.seau ? 2.2 : 5) * Math.min(1, qualite.part)) continue;
    const T = r.seau ? 0.9 : 0.55, g = 2 * (r.a.y - r.b.y) / (T * T);
    if (r.seau) particule({ x: r.a.x, y: r.a.y, z: r.a.z, g, s: 0.004, col: 0xcfe6f8, vie: T, fin: () => particule({ genre: 'ride', x: r.b.x, y: r.b.y, z: r.b.z, s: 0.014, vie: 0.5 }) });
    else particuleMoteur({ sys: 0, life: [T, T], size: [0.012, 0.01], alpha: 3, col: 5, gravity: g, drift: 0 }, r.a.x, r.a.y, r.a.z);
  }
}

// ------------------------------------------------------------------ le voisinage du regard
let sigVois = '', prochaine = 0, sale = true, MARCHES = [];
/** Les bâtiments des quartiers les plus proches du centre du regard, s'il est assez près (arrêtés et cases dans le brouillard exclus). */
function voisinage() {
  if (!ETAT || cam.d > D_MAX) return [];
  const r = [];
  for (const b of ETAT.batiments) {
    if (b.reste !== 0 || !QUARTIER.has(b.cle) || M.estArrete(b) || !caseVisible(b.case)) continue;
    const k = posCase(b.case), d = Math.hypot(k.x - cam.x, k.z - cam.z);
    if (d < RAYON) r.push([d, b]);
  }
  return r.sort((a, b) => a[0] - b[0]).slice(0, MAX_BATS).map(x => x[1]);
}
/** Met la vie des quartiers d'accord avec l'état (appelé par main.js après majVie). */
let cleMoteur = '';
export function majQuartiers(etat) {
  ETAT = etat; EPOQUE = etat?.epoque?.cle || 'ancien'; MOIS = etat?.mois ?? MOIS; sale = true; prochaine = 0;
  // la vie des quartiers du moteur, autour des bâtiments achevés qu'il a redessinés
  const ep = EPOQUE, B = (etat?.batiments || []).filter(b => !(b.reste > 0) && REFAITS[ep]?.[b.cle]), k = ep + '|' + B.map(b => b.case + b.cle).join(',');
  if (k === cleMoteur) return; cleMoteur = k;
  vivant(ep).quartier(B.slice(0, 60).map(b => { const p = posCase(b.case); return { x: p.x, h: P.dessus(b.case), z: p.z, cle: b.cle }; })); // shortcut: 60 bâtiments au plus, à borner par la distance au regard si les villes grossissent
}

function reconstruire(liste) {
  TROUPE.vider(); ACT = []; PROMENEURS.length = 0; parts.length = 0; sons.length = 0;
  for (const g of MARCHES) ROOT.remove(g.bache, g.carreau);
  MARCHES = []; FEN = []; SILWIN = []; LAMPES = []; LANTERNES = []; TABLES = []; RUISS = []; FLAQUES_POS = []; TOITS = []; GRAPHE = [];
  PROCHES.clear();
  BATS = [];
  for (const b of liste) {
    const B = M.batiPose(b.id); if (!B?.rel) continue;
    const m = B.mesh; m.updateMatrixWorld();
    BATS.push({ b, cle: b.cle, id: b.id, case: b.case, M: matModules(m), x: m.position.x, y: m.position.y, z: m.position.z, th: m.rotation.y, cos: Math.cos(m.rotation.y), sin: Math.sin(m.rotation.y), rel: B.rel });
    PROCHES.add(b.id);
  }
  remplirFenetres();
  if (!BATS.length) { TROUPE.installer(); return; }
  // ---- relevés → cadres
  let id = 0;
  for (const k of BATS) {
    const R = { fen: [], seaux: [], lant: [], lampes: [], tables: [], ...k.rel }; // (les bâtiments du moteur ne relèvent que toits, portes et panneaux)
    for (const f of R.fen) {
      if (FEN.length >= NF) break;
      const m = cadre(k, f.x, f.y, f.z, f.ry), i = id++;
      FEN.push({ k, m, w: f.w, h: f.h, volet: f.volet, c: V().setFromMatrixPosition(m), n: V(m.elements[8], m.elements[9], m.elements[10]).normalize(), rang: hache(i, 1, 5), r2: hache(i, 2, 5), r3: hache(i, 3, 5), rideau: [0xb8453a, 0xd9a43a, 0x5c7a4a, 0xe8d8b0, 0x7a4a7a][i % 5], lum: 0, o: 1, i, rec: f });
    }
    for (const r of R.toits) if (r.w < 9) {
      TOITS.push({ k, m: cadre(k, r.x, r.y, r.z, r.ry), ...r, petit: r.w < 3.4 && r.d < 3.4 });
      if (TOITS.length % 2 === 0) for (const sz of [1, -1]) { const x = r.x + (r.w / 2 * 0.95) * Math.cos(r.ry) + sz * r.d / 2 * 0.9 * Math.sin(r.ry), z = r.z - (r.w / 2 * 0.95) * Math.sin(r.ry) + sz * r.d / 2 * 0.9 * Math.cos(r.ry); RUISS.push({ a: monde(k, x, r.y, z), b: monde(k, x, 0.25, z), ph: hache(RUISS.length, 3, 9) }); } // l'eau dégouline des avant-toits
    }
    for (const s of R.seaux) RUISS.push({ a: monde(k, s[0], s[1], s[2]), b: monde(k, s[0], 0.6, s[2]), ph: 0.3, seau: true });
    for (const [x, y, z, r] of R.lant) LANTERNES.push({ p: monde(k, x, y, z), k, r: r ?? 0.3 });
    R.lampes.forEach(([x, y, z], j) => LAMPES.push({ p: monde(k, x, y, z), k, j }));
    for (const T of R.tables) if (T.lampe) TABLES.push({ k, ...T, lampe: monde(k, ...T.lampe) });
    R.portes.forEach((p, j) => { if (hache(p.x * 7, p.z * 5, 23) < 0.6) FLAQUES_POS.push(dansCadre(cadre(k, p.x, 0.26, p.z, p.ry), 0.3, 0, 0.9 + hache(j, 2, 3))); });
  }
  for (const f of FEN) { _m.copy(f.m).multiply(_m2.compose(_p.set(0, 0, 0.045), _q.identity(), _s.set(f.w, f.h, 0.012))); VITRES.setMatrixAt(f.i, _m); }
  VITRES.count = FEN.length; fin(VITRES);
  // ombres chinoises : toutes les fenêtres de la taverne et une fenêtre sur sept ailleurs
  SILWIN = FEN.filter(f => f.k.cle === 'taverne' || (f.r3 > 0.86 && f.k.cle !== 'ecole')).slice(0, 55);
  GRAPHE = construireGraphe(BATS.map(k => k.case));
  for (let i = 0; i < GRAPHE.length; i++) for (const j of GRAPHE[i].v) if (j > i && hache(i, j, 7) < 0.35) { const a = GRAPHE[i], b = GRAPHE[j], u = 0.3 + hache(i, j, 8) * 0.4; FLAQUES_POS.push(V(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + 0.001, a.z + (b.z - a.z) * u)); }
  construireVie();
  TROUPE.installer();
}

// ------------------------------------------------------------------ la vie des logements (maquette : construireVie), par sorte de bâtiment proche
function construireVie() {
  const A = (nom, s = ECH) => TROUPE.acteur(nom, s);
  const de = cle => BATS.filter(k => k.cle === cle), un = cle => BATS.find(k => k.cle === cle);
  const kh = un('hotel'), kt = un('taverne'), kb = un('boulangerie'), centre = kh || BATS[0];
  const S = 0.4; // échelle d'un personnage dans un cadre (unités de web_power)
  const portesDe = k => k.rel.portes.map(p => ({ k, m: cadre(k, p.x, 0, p.z, p.ry), w: p.w, h: p.h, rec: p }));
  const fenetreLibre = (k, rang = 0) => FEN.filter(f => f.k === k && f.n.z > 0.3 && !f.rec.jardin).sort((a, b) => b.c.y - a.c.y || a.i - b.i)[rang];

  // ---- la mairie : enfants autour de la fontaine (qui s'aspergent en canicule), allumeur, veilleur, crieur, chauves-souris
  if (kh) {
    ['enfant0', 'enfant1', 'enfant2'].forEach((nom, i) => ajoute(A(nom, ECH * 0.75), (t, dt, o) => { const a = i * 2.1 + t * 1.1, p = pres(kh, 1.8 + Math.cos(a) * 1.15, 2.6 + Math.sin(a) * 1.15); o.position.set(p.x, p.y + Math.abs(Math.sin(t * 9 + i)) * 0.01, p.z); o.rotation.y = capB(kh, -Math.sin(a), Math.cos(a)); }, () => DEHORS() && DOUX() && !NEIGE_SOL()));
    ['enfant1', 'enfant2'].forEach((nom, i) => { const fo = pres(kh, 1.8, 2.6); ajoute(A(nom, ECH * 0.75), (t, dt, o) => { const a = i * Math.PI + Math.sin(t * 0.7) * 0.6, p = pres(kh, 1.8 + Math.cos(a) * 0.95, 2.6 + Math.sin(a) * 0.95), saut = Math.max(0, Math.sin(t * 5 + i * 2)); o.position.set(p.x, p.y + saut * 0.02, p.z); o.rotation.y = capB(kh, -Math.cos(a), -Math.sin(a)); if (saut > 0.97 && Math.random() < 0.5) for (let n = 0; n < 3; n++) particule({ x: fo.x + (Math.random() - 0.5) * 0.04, y: fo.y + 0.06, z: fo.z + (Math.random() - 0.5) * 0.04, vx: (p.x - fo.x) * 2 + (Math.random() - 0.5) * 0.1, vy: 0.35 + Math.random() * 0.2, vz: (p.z - fo.z) * 2 + (Math.random() - 0.5) * 0.1, g: 1.4, s: 0.004, col: 0x9fd4f2, vie: 0.6 }); }, () => DEHORS() && METEO === 'canicule'); });
    // l'allumeur de réverbères, à toutes les époques
    const lampes = LAMPES.filter(l => l.k === kh);
    if (lampes.length) {
      const pts = lampes.map(l => ({ x: l.p.x - 0.03, z: l.p.z }));
      ajoute(A('allumeur'), (t, dt, o) => {
        const q = Math.max(0, H.p - 1), j = Math.min(pts.length - 1, Math.floor(q / 5)), tau = q - j * 5;
        const a = pts[j], b = pts[Math.min(pts.length - 1, j + 1)], f = tau < 1 ? 0 : Math.min(1, (tau - 1) / 4);
        o.position.set(a.x + (b.x - a.x) * f, kh.y + DALLE + (f > 0 && f < 1 ? Math.abs(Math.sin(t * 9)) * 0.004 : 0), a.z + (b.z - a.z) * f);
        o.rotation.set(0, f > 0 ? -Math.atan2(b.z - a.z, b.x - a.x) : o.rotation.y, tau < 1 ? 0.35 : 0);
      }, () => (SOIR() || AUBE()) && H.p < 5 * pts.length + 1);
    }
    // le veilleur de nuit, sa lanterne et sa cloche, autour de la place
    { const ronde = [0, 1, 2, 3, 4, 5].map(i => coinCase(kh.case, -i, 0.95)), cloche = A('cloche', ECH * 1.4), y = kh.y + DALLE; let avant = 0;
      const v = ajoute(A('veilleur'), (t, dt, o) => {
        longer(o, ronde, t * 0.035, true, y, 0.003); o.updateMatrix();
        HALO.mettre(_v.set(0.45, 1.1, 0.38).applyMatrix4(o.matrix), _col.setHex(RUE[EPOQUE]), 1); GRAND.mettre(_v, _col, 0.35);
        const cy = t % 6, ag = cy < 1.6 ? Math.sin(cy * 12) * 0.7 : 0;
        _v.set(0.1, 3.1, -0.42).applyMatrix4(o.matrix); cloche.position.copy(_v); cloche.rotation.set(0, o.rotation.y, ag);
        if (cy < 1.6 && Math.floor(cy * 12 / Math.PI) !== avant) { avant = Math.floor(cy * 12 / Math.PI); if (avant % 2 === 0) particule({ genre: 'son', x: _v.x, y: _v.y + 0.01, z: _v.z, s: 0.035, col: 0xfff0c0, vie: 0.6 }); }
      }, () => NUIT() || (SOIR() && H.p > 18));
      ajoute(cloche, null, () => v.visible);
    }
    // brouillard : un passant éclaire son chemin à la lanterne
    { const tour = [0, 1, 2, 3, 4, 5].map(i => coinCase(kh.case, i, 0.98)); ajoute(A('porteLanterne'), (t, dt, o) => { longer(o, tour, t * 0.04 + 2, true, kh.y + DALLE); o.updateMatrix(); GRAND.mettre(_v.set(0.55, 1.3, 0.3).applyMatrix4(o.matrix), _col.setHex(RUE[EPOQUE]), 0.55); }, () => METEO === 'brouillard' && !NUIT()); }
    // chauves-souris autour des toits
    for (let i = 0; i < 4; i++) ajoute(A('chauvesouris', 0.022), (t, dt, o) => { const a = t * (0.9 + i * 0.25) + i * 1.6, r = 0.55 + 0.3 * Math.sin(t * 0.8 + i * 2); o.position.set(kh.x + Math.cos(a) * r + Math.sin(t * 3.1 + i) * 0.08, kh.y + 0.36 + Math.sin(t * 2.3 + i) * 0.1, kh.z + Math.sin(a) * r + Math.cos(t * 2.7 + i) * 0.08); o.rotation.set(0, -a - Math.PI / 2, Math.sin(t * 3 + i) * 0.4); o.scale.set(0.022, 0.022, 0.022 * (0.2 + Math.abs(Math.sin(t * 18 + i)))); }, () => (SOIR() || NUIT()) && SAISON !== 0 && SEC() && METEO !== 'brouillard');
  }

  // ---- les maisons de quartier : voisines sur le pas de la porte, déneigement, chat sur le faîtage, chat au rebord en canicule, tapis battus, hirondelles
  de('maison').slice(0, 2).forEach((km, n) => {
    const ps = portesDe(km), d = ps[1] || ps[0];
    if (d && n === 0) [['commere0', -0.5, 0], ['commere1', 0.5, Math.PI]].forEach(([nom, x, ry], i) => ajoute(A(nom), (t, dt, o) => surCadre(o, d.m, x, 0.25, 1.1, ry, 0, Math.sin(t * 2.2 + i * 2) * 0.06, S), () => DEHORS() && DOUX()));
    if (ps[0]) { const d0 = ps[0]; ajoute(A('pelleteur'), (t, dt, o) => { const u = t * 0.45, x = Math.sin(u) * 0.7, sens = Math.cos(u) > 0 ? 0 : Math.PI, pelle = Math.max(0, Math.sin(t * 3.5)); surCadre(o, d0.m, x, 0.25, 1.35, sens, 0, -pelle * 0.5, S); if (pelle > 0.98 && Math.random() < 0.35) { const p = dansCadre(d0.m, x, 0.4, 1.9); for (let k = 0; k < 4; k++) particule({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.15, vy: 0.2 + Math.random() * 0.15, vz: (Math.random() - 0.5) * 0.15, g: 0.9, s: 0.005, col: 0xf6f8fb, vie: 0.8, sol: km.y + DALLE }); } }, () => NEIGE_SOL() && DEHORS() && METEO !== 'tempete'); }
    if (n === 0) {
      const r = TOITS.find(x => x.k === km && x.petit);
      if (r) ajoute(A('chat0', ECH * 1.3), (t, dt, o) => { const u = t * 0.22, z = Math.sin(u) * r.d * 0.36, sens = Math.cos(u) >= 0; surCadre(o, r.m, 0, r.h - 0.05, z, sens ? -Math.PI / 2 : Math.PI / 2, 0, 0, S * 1.3); o.updateMatrix(); if (NUIT()) for (const e of [0.07, -0.07]) PETIT.mettre(_v.set(0.62, 0.66, e).applyMatrix4(o.matrix), _col.setHex(0xd8ff6a), 1); }, () => (SOIR() || NUIT()) && SEC());
      const f = fenetreLibre(km, 1) || fenetreLibre(km);
      if (f) ajoute(A('chat0', ECH * 1.3), (t, dt, o) => { surCadre(o, f.m, 0, -f.h / 2 - 0.01, 0.2, 0, 0, 0, S * 1.3); o.scale.y *= 0.7; }, () => JOUR() && METEO === 'canicule');
      // hirondelles autour des toits
      for (let i = 0; i < 5; i++) ajoute(A('hirondelle', 0.02), (t, dt, o) => { const a = t * (1.3 + i * 0.12) + i * 1.3, r = 0.35 + 0.2 * Math.sin(t * 0.7 + i); o.position.set(km.x + Math.cos(a) * r, km.y + 0.25 + Math.sin(t * 2.1 + i) * 0.07, km.z + Math.sin(a) * r * 0.8); o.rotation.set(0, -a - Math.PI / 2, Math.sin(t * 2.1 + i) * 0.3); o.scale.set(0.02, 0.02, 0.02 * (0.25 + Math.abs(Math.sin(t * 15 + i)))); }, () => (SAISON === 1 || SAISON === 2) && JOUR() && SEC());
    }
  });
  // ménage de printemps : tapis battus aux fenêtres (une fenêtre libre par maison, maison de pierre, immeuble)
  [...de('maison'), ...de('maison_pierre'), ...de('immeuble')].slice(0, 5).map(k => fenetreLibre(k)).filter(Boolean).forEach((f, i) => ajoute(A(`tapis${i % 2}`), (t, dt, o) => { const cy = (t + i * 1.1) % 3, bat = cy < 1.2 ? Math.max(0, Math.sin(cy * 13)) : 0; surCadre(o, f.m, 0, -f.h / 2 + 0.02, 0.09, 0, -bat * 0.35, 0, 0.7); if (bat > 0.95 && Math.random() < 0.5) { const p = dansCadre(f.m, 0, -f.h / 2 - 0.35, 0.3); for (let n = 0; n < 3; n++) particule({ x: p.x + (Math.random() - 0.5) * 0.03, y: p.y, z: p.z, vx: f.n.x * 0.05 + (Math.random() - 0.5) * 0.04, vy: 0.03, vz: f.n.z * 0.05 + (Math.random() - 0.5) * 0.04, s: 0.008, grandit: 2.5, col: 0xd9c9a0, vie: 1.3 }); } }, () => SAISON === 1 && DEHORS() && SEC()));

  // ---- les maisons de pierre : bataille de boules de neige, on ratisse les feuilles
  const kp = un('maison_pierre');
  if (kp) {
    const equipes = [[-2.6, 0.9, 0], [-2.3, -1.0, 0], [2.6, 1.3, Math.PI], [2.9, -0.1, Math.PI]], gamins = [], neigeux = () => NEIGE_SOL() && DEHORS() && (METEO === 'beau' || METEO === 'nuageux' || METEO === 'neige');
    equipes.forEach(([x, z, ry], i) => gamins.push(ajoute(A(`enfantH${i}`, ECH * 0.75), (t, dt, o) => { const p = pres(kp, x + Math.sin(t * 0.8 + i) * 0.4, z + Math.cos(t * 0.6 + i) * 0.3); o.position.set(p.x, p.y + Math.max(0, Math.sin(t * 4 + i * 1.7)) * 0.008, p.z); o.rotation.y = kp.th + ry; }, neigeux)));
    let pro = 0;
    ajoute(RIEN, (t, dt) => { if ((pro -= dt) > 0) return; pro = 0.45 + Math.random() * 0.4; const a = Math.random() * 4 | 0, b = a < 2 ? 2 + (Math.random() * 2 | 0) : Math.random() * 2 | 0, A_ = gamins[a].position, B = gamins[b].position, T = 0.75, g = 0.7; particule({ x: A_.x, y: A_.y + 0.07, z: A_.z, vx: (B.x - A_.x) / T, vz: (B.z - A_.z) / T, vy: 0.5 * g * T, g, s: 0.0055, col: 0xffffff, vie: T, fin: p => { for (let n = 0; n < 4; n++) particule({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.2, vy: 0.1 + Math.random() * 0.1, vz: (Math.random() - 0.5) * 0.2, g: 0.8, s: 0.0028, col: 0xffffff, vie: 0.4 }); } }); }, neigeux);
    const arbre = monde(kp, 1.8, 1.6, -1.6);
    ajoute(A('rateleur'), (t, dt, o) => { const u = (Math.sin(t * 0.3) + 1) / 2, p = pres(kp, -0.6 + 2.4 * u, 2.5 - 0.4 * u); o.position.set(p.x, p.y, p.z); o.rotation.set(0, capB(kp, 0.3, 1), Math.sin(t * 3.2) * 0.12); if (Math.random() < dt * 3) particule({ genre: 'plaque', x: arbre.x + (Math.random() - 0.5) * 0.1, y: arbre.y + 0.02, z: arbre.z + (Math.random() - 0.5) * 0.1, vx: 0.02 + (Math.random() - 0.5) * 0.04, vy: -0.03, vz: (Math.random() - 0.5) * 0.04, g: 0.02, spin: 3, s: 0.012, forme: [1, 0.2, 0.7], col: [0xd9822b, 0xc9a13a, 0xb5562a, 0xe0b040][Math.random() * 4 | 0], vie: 4, sol: kp.y + DALLE }); }, () => SAISON === 3 && DEHORS() && SEC());
  }

  // ---- les chaumières : le linge, le potager et son jardinier, le bois, le coq sur la meule, le chat devant la porte, les voisins à l'ombre en canicule
  de('cabane').slice(0, 2).forEach((kc, n) => {
    const R = kc.rel, y = kc.y + DALLE;
    if (R.linge) { // le linge sur sa corde : il sèche, claque dans la tempête, on le décroche quand le ciel se couvre
      const [lx, lz, cap] = R.linge, nb = () => METEO === 'nuageux' ? 4 - Math.min(4, Math.floor((t % 20) / 3)) : 4;
      for (let j = 0; j < 4; j++) {
        const q = posB(kc, lx + (-1.0 + j * 0.66) * Math.cos(cap), lz - (-1.0 + j * 0.66) * Math.sin(cap)); // le long de la corde
        const o = A(`drap${j}`, ECH_BAT); o.rotation.order = 'YXZ';
        ajoute(o, (t, dt, o) => { o.position.set(q.x, kc.y + 2.34 * ECH_BAT, q.z); const a = Math.sin(t * (2 + VENT * 4) + j * 1.3) * (0.15 + VENT * 0.5); o.rotation.set(METEO === 'tempete' ? -1.2 + Math.sin(t * 9 + j) * 0.35 : a, kc.th + cap, 0); }, () => ((DEHORS() && SEC()) || (METEO === 'tempete' && !NUIT())) && j < nb());
      }
      if (n === 0) ajoute(A('commere1'), (t, dt, o) => { const u = Math.min(3, Math.floor((t % 20) / 3)), d = -1 + u * 0.66, q = posB(kc, lx + Math.cos(cap) * d + Math.sin(cap) * 0.6, lz - Math.sin(cap) * d + Math.cos(cap) * 0.6); o.position.set(q.x, y, q.z); o.rotation.y = kc.th + cap + Math.PI / 2; }, () => DEHORS() && METEO === 'nuageux');
    }
    if (n > 0) return;
    const d = portesDe(kc)[0];
    if (d) ajoute(A('chat1', ECH * 1.3), (t, dt, o) => surCadre(o, d.m, 0.62, 0.25, 0.4, -Math.PI / 2 + Math.sin(t * 0.4) * 0.5, 0, 0, S * 1.3), () => JOUR() && DOUX());
    // le jardinier arrose le potager l'été
    { const [px, pz] = ROND(0), a0 = 0.4 + Math.PI / 4, tg = [Math.cos(a0 - Math.PI / 2 + Math.PI), Math.sin(a0 - Math.PI / 2 + Math.PI)]; let pro = 0;
      ajoute(A('jardinier'), (t, dt, o) => { const u = Math.sin(t * 0.25) * 1.1, p = pres(kc, px + Math.cos(a0) * 1.15 + tg[0] * u, pz + Math.sin(a0) * 1.15 + tg[1] * u); o.position.set(p.x, p.y, p.z); o.rotation.y = capB(kc, -Math.cos(a0), -Math.sin(a0)); o.updateMatrix(); if ((pro -= dt) <= 0) { pro = 0.12; const b = _v.set(1.05, 0.95, 0.3).applyMatrix4(o.matrix); particule({ x: b.x, y: b.y, z: b.z, vx: (Math.random() - 0.5) * 0.02, vy: 0, vz: (Math.random() - 0.5) * 0.02, g: 0.6, s: 0.003, col: 0x9fd4f2, vie: 0.35 }); } }, () => SAISON === 2 && JOUR() && SEC() && METEO !== 'brouillard'); }
    // on fend du bois à l'automne, on le rentre l'hiver
    { const [bx, bz] = ROND(1), bil = monde(kc, bx + 1.4, 0.8, bz + 0.6);
      ajoute(A('fendeur'), (t, dt, o) => { const p = pres(kc, bx + 0.55, bz + 0.6), s = Math.sin(t * 4); o.position.set(p.x, p.y, p.z); o.rotation.set(0, capB(kc, 1, 0), -Math.max(0, s) * 0.6); if (s < -0.97 && Math.random() < 0.4) for (let k = 0; k < 3; k++) particule({ genre: 'plaque', x: bil.x, y: bil.y, z: bil.z, vx: (Math.random() - 0.5) * 0.25, vy: 0.2 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.25, g: 1.2, spin: 10, s: 0.006, forme: [1, 0.4, 0.6], col: 0xd9b07a, vie: 0.7, sol: y }); }, () => SAISON === 3 && DEHORS() && SEC());
      const tas = pres(kc, bx, bz + 1.4), porte = portesDe(kc).map(p => dansCadre(p.m, 0, 0, 1.0)).sort((a, b) => Math.hypot(a.x - tas.x, a.z - tas.z) - Math.hypot(b.x - tas.x, b.z - tas.z))[0];
      if (porte) ajoute(A('porteurBois'), (t, dt, o) => longer(o, [tas, porte], t * 0.04, false, y), () => SAISON === 0 && DEHORS() && !ORAGEUX());
    }
    // le coq chante sur la meule
    { const p = pres(kc, 0, 0); let avant = 0;
      ajoute(A('coq', ECH * 1.4), (t, dt, o) => { const cy = t % 2.6, chante = cy < 0.9; o.position.set(p.x, kc.y + 0.108, p.z); o.rotation.set(0, Math.atan2(camera.position.x - p.x, camera.position.z - p.z) - Math.PI / 2 + 0.7, chante ? 0.45 : Math.sin(t * 3) * 0.05); if (chante && avant >= 0.9) { o.updateMatrix(); const b = _v.set(0.5, 1.0, 0).applyMatrix4(o.matrix); for (let k = 0; k < 3; k++) particule({ genre: 'son', x: b.x, y: b.y + 0.004, z: b.z, s: 0.018 + k * 0.008, col: 0xfff6d0, vie: 0.5 + k * 0.25 }); } avant = cy; }, () => AUBE() || (JOUR() && H.p < 25)); }
    // canicule : deux voisins s'éventent à l'ombre de l'arbre
    [['assis0', 0.4, 4.0, -0.4], ['assis1', 2.7, 3.7, Math.PI + 0.5]].forEach(([nom, x, z, ry], i) => ajoute(A(nom), (t, dt, o) => { const p = pres(kc, x, z); o.position.set(p.x, p.y, p.z); o.rotation.set(0, kc.th + ry, Math.sin(t * 7 + i) * 0.05); }, () => METEO === 'canicule' && JOUR()));
    // les seaux sous les fuites des chaumières (1700)
    for (const s of kc.rel.seaux) { const p = pres(kc, s[0], s[2]); ajoute(A('seau', ECH_BAT), (t, dt, o) => o.position.set(p.x, p.y, p.z), () => PLUIE() && EPOQUE === 'ancien'); }
  });

  // ---- on dîne dehors les soirs d'été (tables relevées : chaumière, hôtel particulier)
  TABLES.slice(0, 3).forEach((T, n) => {
    const Mt = cadre(T.k, T.x, 0.25, T.z, T.ry);
    [[-0.5, 0.95, Math.PI / 2], [0.5, 0.95, Math.PI / 2], [-0.5, -0.95, -Math.PI / 2], [0.5, -0.95, -Math.PI / 2]].forEach(([x, z, ry], i) => ajoute(A(`assis${(i + n) % 4}`), (t, dt, o) => surCadre(o, Mt, x, 0, z, ry, 0, Math.sin(t * 1.7 + i * 2 + n) * 0.07, S), () => SAISON === 2 && SEC() && (SOIR() || (NUIT() && H.p < 35))));
  });

  // ---- le hibou, dans l'arbre d'une maison ou d'une chaumière
  { const k = un('maison') || un('cabane');
    if (k) { const p = monde(k, k.cle === 'maison' ? 3 : 1.5, k.cle === 'maison' ? 3.25 : 2.9, k.cle === 'maison' ? 1.2 : 3);
      ajoute(A('hibou', ECH * 1.5), (t, dt, o) => { o.position.copy(p); const vif = Math.sin(t * 0.37) > 0.6 ? 1.6 : 0; o.rotation.y = Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z) - Math.PI / 2 + Math.sin(t * 0.5) * 1.1 + vif; o.updateMatrix(); for (const e of [0.12, -0.12]) PETIT.mettre(_v.set(0.33, 0.95, e).applyMatrix4(o.matrix), _col.setHex(0xffd34d), NUIT() ? 1 : 0.4); }, () => (NUIT() || (SOIR() && H.p > 15)) && !PLUVIEUX()); }
  }
  // ---- le boulanger : il allume son four avant l'aube, puis sort ses pains
  if (kb) {
    const four = monde(kb, 3.2, 0.55, 0.4);
    ajoute(A('boulanger'), (t, dt, o) => { const p = pres(kb, 3.2, 1.35); o.position.set(p.x, p.y, p.z); o.rotation.set(0, capB(kb, 0, -1), -Math.max(0, Math.sin(t * 1.4)) * 0.45); }, () => NUIT() && H.p > 35);
    ajoute(A('boulanger'), (t, dt, o) => longer(o, [pres(kb, 3.2, 1.35), pres(kb, 1.2, 1.9)], t * 0.03, false, kb.y + DALLE), () => AUBE() || (JOUR() && H.p < 60));
    ajoute(RIEN, (t) => GRAND.mettre(four, _col.setHex(0xff7a1c), 0.75 + Math.sin(t * 11) * 0.12 + Math.sin(t * 23) * 0.08), () => (NUIT() && H.p > 32) || AUBE() || (JOUR() && H.p < 90));
  }
  // ---- la taverne s'anime le soir
  if (kt) {
    const d = portesDe(kt)[0], quand = () => ((SOIR() && H.p > 3) || (NUIT() && H.p < 50)) && !ORAGEUX(), y = kt.y + DALLE;
    if (d) {
      const a = dansCadre(d.m, 0, 0, 0.35), b = dansCadre(d.m, 2.2, 0, 3.4), c2 = dansCadre(d.m, -1.8, 0, 3.0);
      ajoute(A('buveur0'), (t, dt, o) => longer(o, [a, b], t * 0.03, false, y), quand);
      ajoute(A('buveur1'), (t, dt, o) => longer(o, [a, c2], t * 0.026 + 0.1, false, y), quand);
      ajoute(A('buveur2'), (t, dt, o) => surCadre(o, d.m, 0.9 + Math.sin(t * 0.5) * 0.35, 0.25, 1.4 + Math.sin(t * 0.37) * 0.2, Math.sin(t * 0.8) * 1.2, 0, Math.sin(t * 2.1) * 0.3, S), quand);
    }
  }
  // ---- tuiles qui s'envolent dans la tempête
  { let pro = 0; const toits = TOITS.filter(r => r.petit); ajoute(RIEN, (t, dt) => { if ((pro -= dt) > 0 || !toits.length) return; pro = 0.5 + Math.random() * 0.8; const r = toits[Math.random() * toits.length | 0], p = dansCadre(r.m, (Math.random() - 0.5) * r.w * 0.4, r.h * 0.75, (Math.random() - 0.5) * r.d * 0.7); particule({ genre: 'plaque', x: p.x, y: p.y, z: p.z, vx: 0.25 + Math.random() * 0.2, vy: 0.3 + Math.random() * 0.25, vz: 0.1 + Math.random() * 0.1, g: 0.55, spin: 7 + Math.random() * 6, s: 0.03, forme: [1, 0.15, 0.7], col: r.col, vie: 2.6, sol: r.k.y + 0.004, vent: 0.6 }); }, () => METEO === 'tempete'); }

  if (GRAPHE.length > 3) construireRues(A, centre, kt);
  for (const k of de('marche').slice(0, 2)) construireMarche(A, k);
  for (const k of de('ecole').slice(0, 2)) construireEcole(A, k);
  if (kh) construireCrieur(A, kh, portesDe);
}

// ------------------------------------------------------------------ les rues : promeneurs, couples, enfants, métiers, patrouille, attelages
/** La part des promeneurs dehors (0 : personne, 1 : tout le monde) selon le temps, la saison et l'heure. */
function foule() {
  if (ORAGEUX() || NUIT()) return 0;
  let f = { beau: 1, nuageux: 0.85, pluie: 0.35, brouillard: 0.45, neige: 0.5, canicule: 0.3 }[METEO] ?? 0.8;
  if (SAISON === 0 && METEO !== 'neige') f *= 0.75;
  if (AUBE()) return H.p > 15 ? 0.2 * f : 0;
  if (SOIR()) return (SAISON === 2 && (SEC() || METEO === 'canicule') ? 1 : 0.3 * f) * (H.p < 20 ? 1 : 0.35); // la promenade du soir l'été
  return f;
}
const PROMENADE_SOIR = () => SOIR() && SAISON === 2 && foule() > 0.5;
const MARCHE_OUVERT = () => (JOUR() || (SOIR() && H.p < 8)) && !ORAGEUX();
// le jour de marché vient du moteur (villes[].jour_marche : pas de marché sous siège, blocus ou disette) ; à défaut, le cycle
const JOUR_MARCHE = kM => {
  if (climat.marcheForce != null) return climat.marcheForce;
  const v = kM && ETAT?.villes?.find(x => x.id === kM.b?.ville);
  return v && 'jour_marche' in v ? !!v.jour_marche : !!climat.marche;
};

function construireRues(A, centre, kt) {
  const ep = EPOQUE;
  const nomH = i => mod(`homme_${ep}_${i}`), nomF = i => mod(`dame_${ep}_${i}`);
  const pluieH = i => mod(`hommeP_${ep}_${i}`), pluieF = i => mod(`dameP_${ep}_${i}`);
  const gamin = (i, b = false) => mod(`ecolier_${ep}_${i}${b ? 'b' : ''}`);
  const pluieP = { ancien: 'sac', lumieres: 'parapluieVert', empire: 'parapluieRouge', industrie: 'parapluieNoir' }[ep];
  // le chef d'orchestre : il fait avancer tous les promeneurs (visibles ou non) et déclenche les saluts
  ajoute(RIEN, (t, dt) => { for (const w of PROMENEURS) { w.vis = w.visible(); pasPromeneur(w, dt); } saluts(); }, null);
  // ---- promeneurs seuls : bourgeois de l'époque et gens du peuple ; le rang décide qui reste dehors quand la foule baisse
  const SOLO = [['h', 0, 0.05, 0.05], ['f', 1, 0.12, 0.042], ['p', 'passante0', 0.2, 0.055], ['h', 1, 0.28, 0.062], ['f', 0, 0.33, 0.038], ['p', 'passant1', 0.42, 0.066],
    ['p', 'commere1', 0.5, 0.045], ['h', 0, 0.58, 0.032, 0.6], ['f', 1, 0.66, 0.05], ['p', 'passant0', 0.75, 0.072], ['f', 0, 0.83, 0.04], ['p', 'passante1', 0.92, 0.052]];
  const solos = SOLO.map(([g, m, r, v, flane = 0.25], i) => {
    const w = promeneur(i, v, { flane, visible: () => r < foule() });
    const nom = g === 'h' ? nomH(m) : g === 'f' ? nomF(m) : m, np = g === 'h' ? pluieH(m) : g === 'f' ? pluieF(m) : pluieP;
    ajoute(A(nom), (t, dt, o) => poser(o, w), () => w.vis && !PLUIE());
    ajoute(A(np), (t, dt, o) => poser(o, w), () => w.vis && PLUIE());
    return w;
  });
  // les chiens qui suivent leur maître
  [[0, 'chien0'], [3, 'chien1']].forEach(([n, nom]) => ajoute(A(mod(nom), ECH * 1.1), (t, dt, o) => poser(o, solos[n], -0.03, 0.014, 2.2), () => solos[n].vis));
  // ---- couples bras dessus bras dessous : tous dehors à la promenade du soir l'été
  [[0, 1, 0.55], [1, 0, 0.7], [0, 0, 0.85]].forEach(([h, f, r], i) => {
    const w = promeneur(20 + i, 0.03, { flane: 0.35, visible: () => (r < foule() && !PLUIE()) || PROMENADE_SOIR() });
    ajoute(A(nomH(h)), (t, dt, o) => poser(o, w, 0, -0.011), () => w.vis);
    ajoute(A(nomF(f)), (t, dt, o) => poser(o, w, 0, 0.011), () => w.vis);
  });
  // ---- mères avec leurs enfants
  [['commere0', 0.38, 2], [nomF(0), 0.62, 1]].forEach(([nom, r, nb], i) => {
    const w = promeneur(30 + i, 0.035, { flane: 0.4, visible: () => r < foule() && !PLUIE() });
    ajoute(A(nom), (t, dt, o) => poser(o, w), () => w.vis);
    for (let n = 0; n < nb; n++) ajoute(A(gamin(n), ECH * 0.72), (t, dt, o) => poser(o, w, -0.008 - n * 0.012, n ? -0.016 : 0.016, 1.8), () => w.vis);
  });
  // ---- les enfants qui courent : pas pendant l'école (sauf les vacances), ni sous la pluie ; le cerceau
  const libres = () => DEHORS() && SEC() && METEO !== 'canicule' && !EN_CLASSE();
  [0.1, 0.4, 0.7].forEach((r, i) => {
    const w = promeneur(40 + i, 0.1 + i * 0.012, { flane: 0.4, saut: 0.008, f: 90, lat: 0.03, salue: false, visible: () => libres() && r < foule() });
    ajoute(A(gamin(i % 2), ECH * 0.72), (t, dt, o) => poser(o, w), () => w.vis);
  });
  { const w = promeneur(45, 0.085, { flane: 0.2, saut: 0.006, f: 80, salue: false, visible: () => libres() && foule() > 0.4 });
    ajoute(A(gamin(1), ECH * 0.72), (t, dt, o) => poser(o, w), () => w.vis);
    ajoute(A(mod('cerceau'), ECH * 0.72), (t, dt, o) => { poser(o, w, 0.022, 0.004); o.position.y = w.y; o.rotation.set(0, w.cap, -w.d / (0.55 * ECH * 0.72)); }, () => w.vis);
  }
  // ---- la marelle de la rue : sur le joint le plus proche du centre, on saute à cloche-pied jusqu'au ciel, puis on revient
  { const a = GRAPHE.reduce((m, n, i) => (n.v.length && Math.hypot(n.x - centre.x, n.z - centre.z) < Math.hypot(GRAPHE[m].x - centre.x, GRAPHE[m].z - centre.z) ? i : m), 0), b = GRAPHE[GRAPHE[a].v[0] ?? a];
    const A0 = GRAPHE[a], l = Math.hypot(b.x - A0.x, b.z - A0.z) || 1, ux = (b.x - A0.x) / l, uz = (b.z - A0.z) / l, x0 = A0.x + ux * 0.2, z0 = A0.z + uz * 0.2, y = A0.y;
    const cases = casesMarelle(x0, z0, ux, uz, 0.034), n = cases.length;
    ajoute(A(gamin(0), ECH * 0.72), (t, dt, o) => {
      const u = (t / 0.45) % (2 * n), i = Math.floor(u), f = u - i, ia = i < n ? i : 2 * n - 1 - i, ib = Math.min(n - 1, Math.max(0, i < n ? ia + 1 : ia - 1));
      const ca = cases[ia], cb = i === n - 1 || i === 2 * n - 1 ? ca : cases[ib], g = f < 0.6 ? 0 : (f - 0.6) / 0.4;
      o.position.set(ca.x + (cb.x - ca.x) * g, y + Math.sin(Math.PI * g) * 0.012, ca.z + (cb.z - ca.z) * g); o.rotation.set(0, -Math.atan2(uz * (i < n ? 1 : -1), ux * (i < n ? 1 : -1)), 0);
    }, () => libres() && !NEIGE_SOL());
    ajoute(A(gamin(1), ECH * 0.72), (t, dt, o) => { o.position.set(x0 - uz * 0.03 - ux * 0.04, y, z0 + ux * 0.03 - uz * 0.04); o.rotation.set(0, -Math.atan2(uz, ux), Math.sin(t * 1.3) * 0.04); }, () => libres() && !NEIGE_SOL());
  }
  // ---- les métiers de la rue
  const matin = () => (AUBE() && H.p > 10) || (JOUR() && H.p < 160);
  { const w = promeneur(50, 0.034, { flane: 0.6, saut: 0.002, visible: () => matin() && !ORAGEUX() }); ajoute(A(mod('porteurEau')), (t, dt, o) => poser(o, w), () => w.vis); }
  { const w = promeneur(51, 0.03, { flane: 0.5, visible: () => JOUR() && SEC() && foule() > 0.3 }); ajoute(A(mod('colporteur')), (t, dt, o) => poser(o, w), () => w.vis); }
  { const w = promeneur(52, 0.028, { flane: 0.8, pauseL: 4, salue: false, visible: () => JOUR() && SEC() && foule() > 0.3 });
    ajoute(A(mod('remouleur')), (t, dt, o) => { poser(o, w); if (w.pause > 0.4 && Math.random() < 0.6) { o.updateMatrix(); const p = _v.set(1.0, 1.72, 0).applyMatrix4(o.matrix); particule({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.2, vy: 0.08 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.2, g: 1.4, s: 0.0022, col: Math.random() < 0.5 ? 0xffd04a : 0xff8a2a, vie: 0.35, braise: true }); } }, () => w.vis); }
  { const w = promeneur(53, 0.03, { flane: 0.6, pauseL: 3, salue: false, visible: () => JOUR() && SEC() && foule() > 0.3 }); ajoute(A(mod(`charrette${SAISON}`)), (t, dt, o) => poser(o, w), () => w.vis); }
  // ---- la patrouille : deux soldats au pas, l'uniforme de l'époque
  { const w = promeneur(60, 0.045, { veh: true, lat: 0, flane: 0.15, saut: 0.004, f: 70, salue: false, visible: () => (JOUR() || SOIR() || (AUBE() && H.p > 10)) && !ORAGEUX() });
    const nom = mod(`soldat_${ep}`);
    ajoute(A(nom), (t, dt, o) => poser(o, w, 0, -0.014), () => w.vis);
    ajoute(A(nom), (t, dt, o) => poser(o, w, 0, 0.014), () => w.vis);
  }
  // ---- les attelages : un cavalier à toutes les époques, la calèche (Empire) ou le fiacre (Industrie), l'omnibus à cheval (Industrie)
  { const w = promeneur(70, 0.085, { veh: true, lat: 0.01, flane: 0.1, saut: 0.005, f: 60, salue: false, visible: () => JOUR() && foule() >= 0.3 }); ajoute(A(mod(`cavalier_${ep}`)), (t, dt, o) => poser(o, w), () => w.vis); }
  if (ep === 'empire' || ep === 'industrie') {
    const w = promeneur(71, 0.06, { veh: true, lat: 0, flane: 0.1, saut: 0.002, f: 60, salue: false, visible: ep === 'empire' ? () => JOUR() && SEC() && foule() >= 0.45 : () => (JOUR() || (SOIR() && H.p < 20)) && !ORAGEUX() });
    ajoute(A(mod(`voiture_${ep}`)), (t, dt, o) => { poser(o, w); if (ep === 'industrie' && (SOIR() || METEO === 'brouillard')) { o.updateMatrix(); for (const z of [0.62, -0.62]) HALO.mettre(_v.set(-0.2, 1.7, z).applyMatrix4(o.matrix), _col.setHex(RUE.industrie), 0.8); } }, () => w.vis);
  }
  if (ep === 'industrie') { const w = promeneur(72, 0.05, { veh: true, lat: 0, flane: 0.3, pauseL: 4, saut: 0.002, f: 60, salue: false, visible: () => (JOUR() || (SOIR() && H.p < 20)) && !ORAGEUX() }); ajoute(A(mod('omnibus')), (t, dt, o) => poser(o, w), () => w.vis); }
  // ---- la nuit : on rentre de la taverne en zigzag, la lanterne à la main
  if (kt) {
    const p0 = V(kt.x, 0, kt.z), proche = GRAPHE.map((n, i) => [Math.hypot(n.x - p0.x, n.z - p0.z), i]).sort((a, b) => a[0] - b[0])[0][1];
    ['porteLanterne', 'buveur2'].forEach((nom, i) => {
      const w = promeneur(80 + i, 0.022, { flane: 0.5, salue: false, visible: () => NUIT() && H.p < 50 && !ORAGEUX() });
      w.a = proche; w.b = GRAPHE[proche].v[i % GRAPHE[proche].v.length] ?? proche;
      ajoute(A(nom), (t, dt, o) => { w.lat = 0.03 + Math.sin(t * 1.7 + i) * 0.02; poser(o, w); o.rotation.z = Math.sin(t * 2.1 + i * 2) * 0.22; if (i === 0) { o.updateMatrix(); HALO.mettre(_v.set(0.55, 1.3, 0.3).applyMatrix4(o.matrix), _col.setHex(RUE[ep]), 1); } }, () => w.vis);
    });
  }
}

// ------------------------------------------------------------------ le crieur public devant la mairie : roulement de tambour (clochette avant l'Empire), lecture, on s'attroupe
function construireCrieur(A, kh, portesDe) {
  const ep = EPOQUE, d = portesDe(kh).find(p => p.rec.mairie) || portesDe(kh).at(-1); if (!d) return;
  const quand = () => JOUR() && foule() >= 0.3 && !PLUIE(), cy = () => t % 22, S = 0.4;
  ajoute(A(mod(`crieur_${ep}`)), (t, dt, o) => {
    const c = cy(), appel = c < 3; surCadre(o, d.m, -1.3, 0.25, 1.2, -Math.PI / 2, 0, appel ? Math.sin(t * 18) * 0.06 : c < 14 ? 0.12 + Math.sin(t * 1.5) * 0.03 : 0, S);
    if (appel && Math.random() < 0.15) { o.updateMatrix(); const p = _v.set(0.35, 1.3, 0.4).applyMatrix4(o.matrix); particule({ genre: 'son', x: p.x, y: p.y + 0.01, z: p.z, s: 0.03, col: 0xfff0c0, vie: 0.5 }); }
  }, quand);
  [['passant1', -2.1, 2.3, 0.2], [mod(`dame_${ep}_0`), -1.25, 2.6, 0], ['commere0', -0.5, 2.35, -0.25]].forEach(([nom, x, z, a], i) => ajoute(A(nom), (t, dt, o) => surCadre(o, d.m, x, 0.25, z, Math.PI / 2 + a, 0, Math.sin(t * 1.1 + i) * 0.03, S), () => quand() && cy() > 2 + i * 0.6 && cy() < 15 - i * 0.4));
}

// ------------------------------------------------------------------ le marché : marchands derrière leurs étals, clients d'étal en étal ; plus de monde le jour de marché
function construireMarche(A, kM) {
  const ep = EPOQUE, yM = kM.y + DALLE;
  // les bâches de la nuit et le carreau du jour de marché, posés sur le modèle
  const g = piecesMarche(SAISON);
  for (const x of [g.bache, g.carreau]) { x.matrixAutoUpdate = false; x.matrix.copy(kM.M); x.visible = false; ROOT.add(x); }
  MARCHES.push(g);
  ajoute(RIEN, () => { const o = MARCHE_OUVERT(); g.bache.visible = !o; g.carreau.visible = o && JOUR_MARCHE(kM) && SEC(); }, null);
  const ANG = [...ETALS.map(([x, z]) => Math.atan2(z, x)), -Math.PI / 2], clients = [];
  const nbClients = () => !MARCHE_OUVERT() ? 0 : Math.round((JOUR_MARCHE(kM) ? 8 : 3) * (PLUIE() ? 0.5 : 1) * (SAISON === 0 || METEO === 'neige' ? 0.75 : 1) * (METEO === 'canicule' ? 0.5 : 1));
  const nomsClients = [mod('clienteP0'), mod('clienteP1'), mod(`dameP_${ep}`), mod('clientP')];
  for (let i = 0; i < 8; i++) {
    const c = { ang: i * 0.8, r: 2.0 + (i % 3) * 0.18, cible: i % 5, pause: i * 0.4, sens: 1 };
    clients.push(c);
    ajoute(A(nomsClients[i % 4]), (t, dt, o) => {
      const cible = ANG[c.cible], diff = Math.atan2(Math.sin(cible - c.ang), Math.cos(cible - c.ang));
      if (c.pause > 0) { c.pause -= dt; if (c.pause <= 0) { let n; do n = Math.random() * 5 | 0; while (n === c.cible); c.cible = n; } } // fini à cet étal : on en choisit un autre
      else if (Math.abs(diff) < 0.01) c.pause = 2 + Math.random() * 3;
      else { c.sens = Math.sign(diff); c.ang += c.sens * Math.min(Math.abs(diff), 0.036 / (c.r * ECH_BAT) * dt); }
      const p = pres(kM, Math.cos(c.ang) * c.r, Math.sin(c.ang) * c.r), arret = c.pause > 0;
      o.position.set(p.x, yM + (arret ? 0 : Math.abs(Math.sin(t * 9 + i)) * 0.003), p.z);
      o.rotation.set(0, arret ? capB(kM, Math.cos(c.ang), Math.sin(c.ang)) : capB(kM, -Math.sin(c.ang) * c.sens, Math.cos(c.ang) * c.sens), arret ? Math.sin(t * 2 + i) * 0.05 - 0.08 : 0);
    }, () => i < nbClients());
  }
  [['marchand_0', [0xc0504a, false]], ['marchande_1', [0x6a8aa4, true]], ['marchand_2', [0x5a7a4a, false]], ['marchande_3', [0xb8603f, true]], ['volaillere', [0x8a6a4a, true]]].forEach(([nom, [c, femme]], i) => {
    const [sx, sz] = i < 4 ? ETALS[i] : [0, -2.6], [mx, mz] = i < 4 ? [sx + Math.sign(sx) * 1.9, sz + Math.sign(sz) * 0.4] : [0, -3.6];
    ajoute(A(mod(nom)), (t, dt, o) => {
      const p = pres(kM, mx, mz), client = clients.some((c2, j) => j < nbClients() && c2.cible === i && c2.pause > 0);
      o.position.set(p.x, yM, p.z); o.rotation.set(0, capB(kM, -sx, -sz) + (client ? 0 : Math.sin(t * 0.6 + i) * 0.5), client ? -0.18 + Math.sin(t * 5 + i) * 0.05 : Math.sin(t * 2.2 + i) * 0.04);
    }, MARCHE_OUVERT);
  });
  // le jour de marché : le carreau (marchandes assises au sol), des poules échappées, plus de clients
  const jm = () => JOUR_MARCHE(kM) && MARCHE_OUVERT() && SEC();
  [['assis1', 0, 6.45, 0, -1], ['assis3', -6.85, 2.9, 1, 0], ['assis1', 6.85, 3.0, -1, 0]].forEach(([nom, x, z, dx, dz], i) => ajoute(A(nom), (t, dt, o) => { const p = pres(kM, x, z); o.position.set(p.x, yM, p.z); o.rotation.set(0, capB(kM, dx, dz), Math.sin(t * 1.2 + i) * 0.05); }, jm));
  [[mod(`dame_${ep}_1`), 0.3, 4.75, 0, 1], ['passant0', -5.05, 2.6, -1, 0.1]].forEach(([nom, x, z, dx, dz], i) => ajoute(A(nom), (t, dt, o) => { const p = pres(kM, x + Math.sin(t * 0.3 + i) * 0.4, z); o.position.set(p.x, yM, p.z); o.rotation.set(0, capB(kM, dx, dz) + Math.sin(t * 0.5 + i) * 0.4, -0.06); }, () => jm() && foule() > 0.4));
  for (let i = 0; i < 5; i++) ajoute(A(mod(`poule${i % 2}`), ECH * 0.9), (t, dt, o) => {
    const a = t * 0.3 * (1 + i * 0.2) + i * 1.3, rr = 0.35 + 0.25 * Math.sin(t * 0.5 + i), p = pres(kM, 2.4 + Math.cos(a) * rr, 6.95 + Math.sin(a) * rr * 0.6);
    o.position.set(p.x, yM, p.z); o.rotation.set(0, capB(kM, -Math.sin(a), Math.cos(a) * 0.8), -Math.max(0, Math.sin(t * 4 + i * 2)) * 0.7);
  }, jm);
  // l'hiver : marrons chauds au brasero
  const braise = kM.rel.braise ? monde(kM, ...kM.rel.braise) : null;
  if (braise) ajoute(A(mod('marronnier')), (t, dt, o) => {
    const p = pres(kM, 5.25, 1.35); o.position.set(p.x, yM, p.z); o.rotation.set(0, capB(kM, 0.6, -0.7), Math.sin(t * 6) * 0.08);
    GRAND.mettre(braise, _col.setHex(0xff7a1c), 0.55 + Math.sin(t * 11) * 0.1); if (Math.random() < 0.08) bouffee(braise.x, braise.y + 0.02, braise.z, 'blanche', 0.5);
  }, () => SAISON === 0 && MARCHE_OUVERT());
}

// ------------------------------------------------------------------ l'école : cloche, arrivée du matin, classe, récréation, sortie ; fermée l'été, vide la nuit
function construireEcole(A, kE) {
  const ep = EPOQUE, E = { ancien: 1, lumieres: 1.15, empire: 1.5, industrie: 1.7 }[ep], hm = 2.4 * E, yE = kE.y + DALLE, yC = kE.y + 0.045; // yC : la cour, un peu surélevée
  const loc = (x, z) => posB(kE, x, z);
  const gamin = (i, b = false) => mod(`ecolier_${ep}_${i}${b ? 'b' : ''}`);
  const SONNE = [[0, 7], [90, 96], [120, 126], [200, 206], [225, 231]], sonne = () => JOUR() && SAISON !== 2 && SONNE.some(([a, b]) => H.p >= a && H.p < b);
  { const cl = A('cloche', 0.1), pos = monde(kE, 1.4, hm + 1.62, -1.47); let pro = 0;
    ajoute(cl, (t, dt, o) => { o.position.copy(pos); const s = sonne(); o.rotation.set(0, kE.th, s ? Math.sin(t * 13) * 0.55 : 0); if (s && (pro -= dt) <= 0) { pro = 0.28; particule({ genre: 'son', x: pos.x, y: pos.y + 0.01, z: pos.z + 0.01, s: 0.035, col: 0xfff0c0, vie: 0.6 }); } }, null); }
  const CHEMINS = [[[-7.8, 2.0], [-3.6, 0.35], [-0.6, 0.3], [0.65, 0.05]], [[-7.4, -4.0], [-3.5, -0.2], [-0.6, 0.25], [0.65, 0.05]], [[2.4, -6.0], [3.4, -4.2], [3.5, 0.15], [1.7, 0.3], [0.65, 0.05]]].map(c => c.map(([x, z]) => loc(x, z)));
  const lg = c => c.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - c[i].x, p.z - c[i].z), 0);
  const hiver = SAISON === 0;
  for (let j = 0; j < 10; j++) {
    const ch = CHEMINS[j % 3], L = lg(ch), retour = [...ch].reverse(), s0 = j * 3, s1 = 228 + j * 2.2;
    ajoute(A(gamin(j % 2, hiver), ECH * 0.72), (t, dt, o) => {
      const ar = ECOLE() === 'arrivee';
      longer(o, ar ? ch : retour, Math.min(0.9999, Math.max(0, (H.p - (ar ? s0 : s1)) / (ar ? 60 : 45))) * L, false, yE, ar ? 0.006 : 0.012);
    }, () => { const e = ECOLE(), s = H.p; return DEHORS_ECOLE() && ((e === 'arrivee' && s > s0 && s < s0 + 60) || (e === 'sortie' && s > s1 && s < s1 + 45)); });
  }
  ajoute(A('commere0'), (t, dt, o) => longer(o, CHEMINS[0].slice(0, 2), Math.max(0, H.p - 2) / 85 * 2 * lg(CHEMINS[0].slice(0, 2)), false, yE), () => ECOLE() === 'arrivee' && DEHORS_ECOLE() && H.p > 2);
  [['commere1', -1.1, 5.0], [mod(`dame_${ep}_1`), 1.2, 5.1]].forEach(([nom, x, z], i) => ajoute(A(nom), (t, dt, o) => { const p = loc(x, z); o.position.set(p.x, yE, p.z); o.rotation.set(0, capB(kE, 0.3 - i * 0.6, -1) + Math.sin(t * 0.4 + i) * 0.3, 0); }, () => ECOLE() === 'sortie' && DEHORS_ECOLE()));
  ajoute(A(mod(`maitre_${ep}`)), (t, dt, o) => { const p = loc(1.55, 0.05); o.position.set(p.x, yE, p.z); o.rotation.set(0, capB(kE, 0, 1) + Math.sin(t * 0.5) * 0.6, sonne() ? -0.1 : 0); }, () => { const e = ECOLE(); return (e === 'arrivee' || e === 'recre' || e === 'sortie') && DEHORS_ECOLE(); });
  // la classe : on récite, les voix sortent par les fenêtres
  { const fens = FEN.filter(f => f.k === kE && f.rec.ry === 0); let pro = 0;
    ajoute(RIEN, (t, dt) => { if ((pro -= dt) > 0 || !fens.length) return; pro = 0.7; const f = fens[Math.random() * fens.length | 0]; particule({ genre: 'son', x: f.c.x + f.n.x * 0.01, y: f.c.y, z: f.c.z + f.n.z * 0.01, s: 0.022, col: 0xfff6d0, vie: 0.7 }); }, () => ECOLE() === 'classe' && SEC()); }
  // la récréation : marelle, ballon, corde à sauter ; sous la neige, boules de neige et glissades ; sous la pluie, en classe (sous le préau à l'ère industrielle)
  const neige = NEIGE_SOL(), recre = () => ECOLE() === 'recre' && DEHORS_ECOLE() && (SEC() || METEO === 'neige'), preau = () => ECOLE() === 'recre' && PLUVIEUX() && DEHORS_ECOLE() && ep === 'industrie';
  const enCour = (o, x, z, cap, y = yC) => { const p = loc(x, z); o.position.set(p.x, y, p.z); o.rotation.set(0, cap, 0); };
  if (!neige) {
    const cases = casesMarelle(-1.6, 3.5, 1, 0, 0.42).map(c => loc(c.x, c.z)), n = cases.length;
    ajoute(A(gamin(0), ECH * 0.72), (t, dt, o) => {
      const u = (t / 0.45) % (2 * n), i = Math.floor(u), f = u - i, a = i < n ? i : 2 * n - 1 - i, b = i === n - 1 || i === 2 * n - 1 ? a : i < n ? a + 1 : a - 1, g = f < 0.6 ? 0 : (f - 0.6) / 0.4;
      o.position.set(cases[a].x + (cases[b].x - cases[a].x) * g, yC + Math.sin(Math.PI * g) * 0.012, cases[a].z + (cases[b].z - cases[a].z) * g); o.rotation.set(0, capB(kE, i < n ? 1 : -1, 0), 0);
    }, recre);
    ajoute(A(gamin(1), ECH * 0.72), (t, dt, o) => enCour(o, -2.25, 3.0, capB(kE, 1, 0.5)), recre);
    // la corde : deux enfants la font tourner, un troisième saute quand elle passe sous ses pieds
    const corde = A(mod('corde'), 0.034), mil = loc(0.15, 1.5);
    ajoute(A(gamin(1), ECH * 0.72), (t, dt, o) => enCour(o, -0.6, 1.5, capB(kE, 1, 0)), recre);
    ajoute(A(gamin(0), ECH * 0.72), (t, dt, o) => enCour(o, 0.9, 1.5, capB(kE, -1, 0)), recre);
    corde.rotation.order = 'YXZ';
    ajoute(corde, (t, dt, o) => { o.position.set(mil.x, yC + 0.0005, mil.z); o.rotation.set(t * 7, kE.th + Math.PI / 2, 0); }, recre);
    ajoute(A(gamin(1), ECH * 0.72), (t, dt, o) => enCour(o, 0.15, 1.5, capB(kE, 0, 1), yC + Math.pow(Math.max(0, -Math.cos(t * 7)), 3) * 0.016), recre);
  }
  { // le ballon (ou les boules de neige) entre trois enfants
    const K = [[-1.7, 2.4], [1.6, 2.5], [0.1, 2.95]].map(([x, z]) => loc(x, z)), ball = A(mod('ballon'), ECH * 0.6);
    const passe = t => { const n = Math.floor(t / 1.1), f = (t / 1.1) % 1; return { a: n % 3, b: (n + 1) % 3, f }; };
    K.forEach((p, i) => ajoute(A(gamin(i % 2), ECH * 0.72), (t, dt, o) => { const { a, b, f } = passe(t), q = a === i ? K[b] : K[a]; o.position.set(p.x, yC + (b === i && f > 0.85 ? 0.004 : 0), p.z); o.rotation.set(0, -Math.atan2(q.z - p.z, q.x - p.x), a === i && f < 0.15 ? -0.25 : 0); }, recre));
    let avant = -1;
    ajoute(ball, (t, dt, o) => { const { a, b, f } = passe(t); o.position.set(K[a].x + (K[b].x - K[a].x) * f, yC + 0.007 + Math.sin(Math.PI * f) * 0.03, K[a].z + (K[b].z - K[a].z) * f); o.rotation.set(t * 5, t * 3, 0); }, () => recre() && !neige);
    ajoute(RIEN, (t) => { const { a, b } = passe(t), n = Math.floor(t / 1.1); if (n === avant) return; avant = n; const T = 1.0, g = 0.7, A_ = K[a], B = K[b]; particule({ x: A_.x, y: yC + 0.06, z: A_.z, vx: (B.x - A_.x) / T, vz: (B.z - A_.z) / T, vy: 0.5 * g * T, g, s: 0.005, col: 0xffffff, vie: T }); }, () => recre() && neige);
    if (neige) [0, 1].forEach(i => ajoute(A(gamin(i), ECH * 0.72), (t, dt, o) => { const u = ((t * 0.5 + i * 0.5) % 1); enCour(o, -1.8 + u * 3.2, 3.4 - i * 0.5, capB(kE, 1, 0)); o.rotation.z = -0.15; }, recre));
    // sous le préau quand il pleut (ère industrielle)
    if (ep === 'industrie') [[3.4, -2.8], [4.1, -2.2], [4.6, -1.3], [3.5, -1.3], [4.5, -3.0]].forEach(([x, z], i) => ajoute(A(gamin(i % 2), ECH * 0.72), (t, dt, o) => { enCour(o, x, z, capB(kE, Math.cos(i * 2.3 + t * 0.2), Math.sin(i * 2.3)), yE); o.position.y += Math.abs(Math.sin(t * 3 + i)) * 0.003; }, preau));
  }
}

// ------------------------------------------------------------------ boucle
chaqueImage((dt, tt) => {
  t = tt;
  const g = METEO_DE[climat.genre] || climat.genre || 'beau';
  if (g !== METEO) { METEO = g; tMeteo = 0; } else tMeteo += dt;
  SAISON = climat.saison ?? 2; H.phase = climat.phase || climat.heure || 'jour'; H.p = climat.p || 0;
  VENT = climat.vent ?? 0.3;
  majCiel(dt);
  if ((prochaine -= dt) <= 0) {
    prochaine = 0.4;
    const liste = voisinage(), sig = liste.map(b => b.id).join() + '|' + SAISON;
    if (sig !== sigVois || sale) { sigVois = sig; sale = false; reconstruire(liste); }
  }
  if (!BATS.length) { for (const m of [VITRES, VOLETS, VOILES, SILS, FLAQUES, SON]) { m.count = 0; m.visible = false; } TROUPE.dessiner(); HALO.fin(); GRAND.fin(); PETIT.fin(); return; }
  majFenetres(dt); majLampes();
  if (qualite.vie) for (const a of ACT) { if (a.quand) { a.o.visible = a.quand(); if (!a.o.visible) continue; } if (a.f) a.f(t, dt, a.o); }
  majEau(dt); majParticules(dt); TROUPE.dessiner();
  HALO.fin(); GRAND.fin(); PETIT.fin();
});

/** Pour les bancs d'essai : ce que fait la vie des quartiers en ce moment. */
export function etatQuartiers() {
  return { proches: BATS.length, persos: TROUPE.nb, acteurs: ACT.length, particules: parts.length, fenetres: FEN.length, allumees: FEN.filter(f => f.lum > 0.5).length, promeneurs: PROMENEURS.filter(w => w.vis).length, rues: GRAPHE.length, phase: H.phase, p: +H.p.toFixed(1), meteo: METEO, saison: SAISON, ecole: ECOLE(), marche: JOUR_MARCHE(), foule: +foule().toFixed(2) };
}

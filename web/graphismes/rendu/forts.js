// Les forts d'armée et les retranchements : le fort est celui du moteur (fortRefait), ce module le place, l'anime et le fait vivre.
// Fort permanent à trois niveaux (Redoute, Fort bastionné, Fort à batteries) dont l'aspect suit l'époque ; niveau 0 : le chantier
// de la redoute. Pendant les travaux, le nouvel ouvrage s'élève derrière ses échafaudages, des ouvriers frappent et portent les
// pierres (rien ne bouge si les travaux sont suspendus). Une sentinelle fait sa ronde sur le rempart, le drapeau du royaume flotte
// au mât ; tour de guet au brasier ou sémaphore au niveau 3 ; quand le fort change de mains, le drapeau descend et l'autre monte.
// Anneau de la vision (cases vues depuis le fort) et onde : pour le fort sélectionné (selectionnerFort) et après une montée de niveau.
// Retranchement (armees[].retranche) : tranchée basse en arc devant l'armée, parapet de terre, gabions et fascines (sacs de terre
// sous l'Empire et à l'ère industrielle), six terrassiers à la pelle pendant le mois de travaux.
// Tout est en unités du plateau ; chaque fort est posé au centre de sa case, porte au sud (+z), décalé vers le nord (cz) pour
// laisser l'armée qui le garde sur le glacis devant la porte (monde.js la range là).
import { THREE, scene, posCase, chaqueImage } from './scene.js';
import { lot, fige } from './toon.js';
import { dessus, solEn } from './plateau.js';
import { maillageCache } from './modeles.js';
import { bouffee } from './vie.js';
import { aire, decale, contourGroupe, echafaudages, ryDe, lisse } from './remparts.js';
import { soldat, feu, animFeu, drapeau, oter, partage, capVers } from './sieges.js';
import { couleurDe, palierRoyaume, posArmee } from './monde.js';
import { fortRefait } from './refaits.js';
import { versMonde } from './guerre_commun.js';
import { LUEUR } from '../engine/Maquette.js';
import { geoDe } from '../engine/models.js';

import { tourSignaux, brasSignaux, ouvrierRefait, retranche, garniture, cerceau, lueur } from './refaits_guerre.js';
const SQ3 = Math.sqrt(3), ECH_GENS = 0.045;
// polygone régulier, toujours direct (aire > 0 : la normale [uz, -ux] des côtés regarde dehors, comme pour les remparts)
const polyR = (n, r, a0, cx, cz) => { const P = []; for (let i = 0; i < n; i++) { const a = a0 + i * 2 * Math.PI / n; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return aire(P) > 0 ? P : P.reverse(); };

/** Le fort au niveau n (1 à 3) à l'époque donnée : { g, murs, sol, T (tracé, coordonnées de la case), H, ronde, anime, drap, hm }. */
function modeleFort(n, roy, EPOQUE) {
  const indus = EPOQUE === 'industrie', cx = 0, cz = -0.16;
  const g = new THREE.Group(), murs = new THREE.Group(), sol = new THREE.Group(); g.add(sol); g.add(murs);
  const anime = {};
  // l'emprise du fort du moteur (redoute et citadelle à cinq côtés, fort carré), et sa tour des signaux
  const T = polyR(n === 2 ? 4 : 5, [0.34, 0.38, 0.54][n - 1], n === 2 ? Math.PI / 4 : Math.PI / 2, cx, cz), mat = [cx, cz];
  if (n === 3) { // derrière le logis : tour de guet au brasier (1700), sinon télégraphe dont le régulateur et les bras battent (plus bas, à chaque image)
    const tour = anime.tour = new THREE.Group(), Lq = lot(), mobile = (quoi, parent) => { const Lm = lot(); brasSignaux(Lm, quoi, indus); return fige(Lm, parent); };
    tour.position.set(cx + 0.1, 0, cz - 0.23); murs.add(tour); tourSignaux(Lq, EPOQUE); fige(Lq, tour);
    if (EPOQUE === 'ancien') { anime.brasier = feu(tour, 0, 0.226, 0, 0.12); anime.brasier.visible = true; }
    else { const pivot = new THREE.Group(); pivot.position.set(0, 0.32, 0.008); tour.add(pivot); const reg = mobile('regulateur', pivot); anime.semaphore = { reg, bras: [-1, 1].map(s => { const b = mobile('bras', reg); b.position.set(s * 0.062, 0, 0.004); return b; }) }; }
  }
  // le drapeau du royaume (matériau propre : il change de couleur quand le fort est pris)
  const hm = n === 1 ? 0.34 : 0.4;
  const drap = drapeau(murs, roy, mat[0] + 0.006, hm - 0.05, mat[1], 0.17, 0.11, true);
  const RF = fortRefait(murs, n, roy, EPOQUE, drap); // (le fort du moteur, avec son glacis)
  // le pavillon du fort du moteur (sa pièce « drapeau » la plus haute) : à la prise du fort, c'est à sa hampe que drap descend puis monte
  const fm = murs.children[murs.children.length - 1], k = fm.scale.x * 10, pav = (fm.children[1]?.userData.pieces || []).filter(q => String(q.p.id).startsWith('drapeau')).sort((a, b) => b.o.matrix.elements[13] - a.o.matrix.elements[13])[0];
  if (pav) { const e = pav.o.matrix.elements; drap.scale.setScalar(0.45); drap.position.set(fm.position.x + e[12] * k, e[13] * k, fm.position.z + e[14] * k); }
  return { g, murs, sol, T, H: RF.H, ronde: RF.ronde, anime, drap, hm: pav ? drap.position.y : hm, pav: pav?.o };
}

const ONDES = {};
// ---------------------------------------------------------------- l'anneau léger de la vision : le contour exact des cases vues depuis le fort
const cube = i => { const p = posCase(i), x = p.c - (p.r - (p.r & 1)) / 2; return [x, -x - p.r, p.r]; };
const ecart = (a, b) => { const A = cube(a), B = cube(b); return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2])); };
function anneauVision(c, r, roy, N) {
  const vues = []; for (let i = 0; i < N; i++) if (ecart(c, i) <= r) vues.push(i);
  const { P: P0, ed } = contourGroupe(vues), P = decale(P0, -0.1), col = new THREE.Color(roy).lerp(new THREE.Color(0xffffff), 0.12).getHex();
  // un liseré de réglettes dessiné par le moteur, rendu par sa lueur (lisible la nuit) ; il respire au lieu de s'estomper
  const g = new THREE.Mesh(geoDe(G => P.forEach((a, j) => { const b = P[(j + 1) % P.length], y = Math.max(dessus(ed[j].k), -0.15) + 0.01, ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz); G.box(l + 0.07, 0.012, 0.1, col, { x: (a[0] + b[0]) / 2, y, z: (a[1] + b[1]) / 2, ry: ryDe(ux / l, uz / l) }); })), LUEUR);
  g.renderOrder = 3; groupe.add(g); return g;
}

// ---------------------------------------------------------------- figurants : ouvriers des travaux (un bloc sur l'épaule pour deux d'entre eux)
function ouvrier(parent, bloc) {
  const g = partage(maillageCache(`ouvrier|${bloc ? 1 : 0}`, L => ouvrierRefait(L, bloc)));
  g.scale.setScalar(0.05); g.rotation.order = 'YXZ'; g.visible = false; parent.add(g); return g;
}

// ---------------------------------------------------------------- les forts du plateau
const groupe = new THREE.Group();
scene.add(groupe);
const forts = new Map();  // id → F
const rets = new Map();   // id de l'armée → retranchement
let horloge = 0, selFort = null, nbCases = 0;
const DUREE_FIN = 3.5;
const hautMurs = p => 0.03 + 0.97 * p * 0.9;

const oterAnneau = F => { if (F.anneau) { oter(F.anneau); F.anneau = null; } };
const retirer = F => { oterAnneau(F); F.ondeM.material.dispose(); oter(F.g); };

function poserModele(F, n, roy, ep) {
  const m = modeleFort(n, roy, ep), p = posCase(F.case), y = dessus(F.case);
  if (m.anime.tour) m.anime.tour.visible = true; // (fortRefait masque tout ce que murs portait avant lui)
  m.g.position.set(p.x, y, p.z);
  m.Tw = m.T.map(([x, z]) => [p.x + x, p.z + z]);
  return m;
}

/** Met les forts et les retranchements d'accord avec l'état (forts[], armees[].retranche). À appeler après la mise à jour des armées. */
export function majForts(etat, R) {
  const ep = etat.epoque?.cle || 'ancien', vus = new Set();
  nbCases = (etat.cases?.proprio || []).length;
  for (const f of etat.forts || []) {
    vus.add(f.id);
    const roy = couleurDe(f.proprio), travaux = f.travaux > 0 && f.niveau < 3;
    const duree = R?.forts?.niveaux?.find(x => x.niveau === f.niveau + 1)?.duree || 1, prog = travaux ? Math.max(0, Math.min(1, 1 - f.travaux / duree)) : 1;
    const cle = [f.case, f.niveau, travaux ? 1 : 0, roy, ep, dessus(f.case).toFixed(2)].join('|');
    let F = forts.get(f.id);
    if (F && F.cle === cle) { F.prog = prog; F.suspendu = !!f.suspendu; F.garnison = !!f.garnison; if (F.neuf && !F.anim) F.neuf.murs.scale.y = hautMurs(prog); continue; }
    const fin = F && F.niveau < f.niveau && F.neuf, depart = fin ? F.neuf.murs.scale.y : 1, pris = F && F.proprio !== f.proprio ? couleurDe(F.proprio) : null;
    if (F) retirer(F);
    const g = new THREE.Group(); groupe.add(g);
    const N = { cle, g, case: f.case, id: f.id, niveau: f.niveau, proprio: f.proprio, roy, prog, suspendu: !!f.suspendu, garnison: !!f.garnison, cur: null, neuf: null, vieux: null, echaf: null, anim: null, pris: null, onde: -99 };
    const pose = n => { const m = poserModele(N, n, roy, ep); g.add(m.g); return m; };
    if (f.niveau > 0) N.cur = pose(f.niveau);
    if (travaux) { N.neuf = pose(f.niveau + 1); N.neuf.murs.scale.y = hautMurs(prog); if (N.cur) N.cur.sol.visible = false; N.echaf = echafaudages(g, decale(N.neuf.Tw, 0.02), N.neuf.H); }
    if (fin && N.cur) { // les travaux s'achèvent : le nouveau fort finit de monter, l'ancien disparaît, l'onde annonce la vision étendue
      N.anim = { debut: horloge, de: depart }; N.cur.murs.scale.y = depart; N.echaf = echafaudages(g, decale(N.cur.Tw, 0.02), N.cur.H);
      if (f.niveau > 1) { N.vieux = pose(f.niveau - 1); N.vieux.sol.visible = false; }
      N.onde = horloge + DUREE_FIN;
    }
    if (pris && N.cur) N.pris = { debut: horloge, de: pris };
    N.sentinelle = soldat(g, roy, palierRoyaume(f.proprio), ECH_GENS * 0.9);
    N.ouvriers = [0, 1, 2, 3].map(i => ouvrier(g, i >= 2));
    N.ondeM = new THREE.Mesh(ONDES[roy] ||= cerceau(0.965, 0.035, new THREE.Color(roy).getHex(), 72), lueur({ opacity: 0 })); // (cerceau du moteur, à la couleur du royaume)
    N.ondeM.renderOrder = 3; N.ondeM.visible = false; g.add(N.ondeM);
    N.vision = R?.forts?.niveaux?.find(x => x.niveau === f.niveau)?.vision || 1;
    if (selFort === f.id) N.anneau = anneauVision(f.case, N.vision, roy, nbCases);
    forts.set(f.id, N);
  }
  for (const [id, F] of forts) if (!vus.has(id)) { retirer(F); forts.delete(id); }
  majRetranchements(etat, ep);
}

/** Montre l'anneau de la vision du fort choisi (null : aucun). */
export function selectionnerFort(id) {
  selFort = id ?? null;
  for (const F of forts.values()) { oterAnneau(F); if (F.id === selFort) F.anneau = anneauVision(F.case, F.vision, F.roy, nbCases); }
}

// ---------------------------------------------------------------- les retranchements
function majRetranchements(etat, ep) {
  const vus = new Set();
  for (const a of etat.armees || []) {
    if (!a.retranche) continue;
    const pa = posArmee(a.id); if (!pa) continue;
    vus.add(a.id);
    const roy = couleurDe(a.proprio), P = palierRoyaume(a.proprio);
    const cle = [pa.x.toFixed(3), pa.z.toFixed(3), pa.ry.toFixed(2), pa.s.toFixed(3), ep, roy, P].join('|');
    let Rt = rets.get(a.id);
    if (Rt && Rt.cle !== cle) { oter(Rt.g); Rt = null; }
    if (!Rt) { Rt = construireRetranchement(pa, ep, roy, P, a.retranche === 'pret'); Rt.cle = cle; rets.set(a.id, Rt); }
    if (Rt.etat === 'en_cours' && a.retranche === 'pret') Rt.fini = horloge; // gabions et fascines arrivent
    Rt.etat = a.retranche;
  }
  for (const [id, Rt] of rets) if (!vus.has(id)) { oter(Rt.g); rets.delete(id); }
}
// une tranchée basse en arc devant l'armée (dessin de la maquette, à l'échelle de l'icône d'armée)
function construireRetranchement(pa, ep, roy, P, pret) {
  const g = new THREE.Group(); groupe.add(g);
  const k = pa.s / 0.06, fx = Math.sin(pa.ry), fz = Math.cos(pa.ry), c = Math.cos(pa.ry), s = Math.sin(pa.ry);
  // le centre de l'icône d'armée (ses pièces sont décalées vers l'artillerie, à +x local)
  const cx = pa.x + (2.05 * c - 0.55 * s) * pa.s, cz = pa.z + (-2.05 * s - 0.55 * c) * pa.s;
  const bx = cx - fx * 0.14 * k, bz = cz - fz * 0.14 * k, y = solEn(cx, cz);
  const arc = new THREE.Group(); arc.position.set(bx, y, bz); arc.scale.setScalar(k); g.add(arc);
  const nb = 12, rayon = 0.5, a0 = Math.atan2(fx, fz), pt = (a, r = rayon) => [Math.sin(a) * r, Math.cos(a) * r];
  const R = { g, segs: [], gabions: [], terr: [], debut: horloge, etat: pret ? 'pret' : 'en_cours', fini: pret ? -99 : null, y };
  for (let i = 0; i < nb; i++) {
    const a = a0 + (i / (nb - 1) - 0.5) * 2.1, [x, z] = pt(a), ry = ryDe(Math.cos(a), -Math.sin(a)), l = rayon * 2.1 / (nb - 1) + 0.02, Lt = lot();
    retranche(Lt, l, ry, i); // la tranchée et son parapet de terre côté ennemi
    const sg = fige(Lt, arc); sg.position.set(x, 0, z); R.segs.push(sg);
    let Lg = null;
    if (i % 2 || (i > 0 && i < nb - 1)) { Lg = lot(); garniture(Lg, i % 2 ? (ep === 'empire' || ep === 'industrie' ? 'sacs' : 'fascine') : 'gabion', l, ry); }
    if (Lg) { const gs = fige(Lg, arc); gs.position.set(x, 0, z); gs.userData.i = i; R.gabions.push(gs); }
  }
  R.terr = [0, 1, 2, 3, 4, 5].map(i => { const a = a0 + (i / 5 - 0.5) * 1.8, [x, z] = pt(a, rayon - 0.08), t = soldat(g, roy, P, ECH_GENS * 1.15, 'pelle'); t.userData.p = [bx + x * k, bz + z * k]; t.userData.a = a; t.visible = false; return t; });
  return R;
}

// ---------------------------------------------------------------- à chaque image
chaqueImage((dt, t) => {
  horloge = t;
  for (const F of forts.values()) {
    const u = F.anim ? (t - F.anim.debut) / DUREE_FIN : -1, enTravaux = !!F.neuf || !!F.anim, actifs = (F.neuf && !F.suspendu) || !!F.anim;
    const e = F.anim ? F.cur : F.neuf || F.cur, p = posCase(F.case), y = dessus(F.case);
    if (F.anim) {
      F.cur.murs.scale.y = F.anim.de + (1 - F.anim.de) * lisse(0, 1, u);
      if (F.vieux) F.vieux.g.visible = u < 0.45;
      if (u >= 1) { F.cur.murs.scale.y = 1; oter(F.vieux?.g); F.vieux = null; oter(F.echaf); F.echaf = null; F.anim = null; }
    } else if (F.neuf && F.cur) F.cur.g.visible = F.prog < 0.45;
    // poussière et ouvriers des travaux
    if (actifs && e && Math.random() < dt * (F.anim ? 8 : 2.5)) { const q = e.Tw[Math.random() * e.Tw.length | 0]; bouffee(q[0], y + 0.03, q[1], 'poussiere', 0.7); }
    F.ouvriers.forEach((o, i) => {
      o.visible = actifs && !!e; if (!o.visible) return;
      const n = e.Tw.length, a = e.Tw[(i * 3 + 1) % n], b = e.Tw[(i * 3 + 2) % n], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = mx - p.x, dz = mz - (p.z - 0.16), l = Math.hypot(dx, dz) || 1, ox = dx / l, oz = dz / l;
      if (i < 2) { o.position.set(mx + ox * 0.1, y + Math.abs(Math.sin(t * 7 + i)) * 0.008, mz + oz * 0.1); o.rotation.y = Math.atan2(-ox, -oz) - Math.PI / 2; o.rotation.z = Math.sin(t * 7 + i) * 0.15; } // ils frappent la pierre
      else { const f = (Math.sin(t * 1.4 + i) + 1) / 2; o.position.set(mx + ox * (0.12 + f * 0.25), y + Math.abs(Math.sin(t * 9 + i)) * 0.006, mz + oz * (0.12 + f * 0.25)); o.rotation.y = Math.atan2(ox, oz) - Math.PI / 2 + (Math.cos(t * 1.4 + i) > 0 ? Math.PI : 0); } // ils portent les blocs
    });
    // la sentinelle fait sa ronde sur le rempart (pas pendant les travaux, ni sans garnison)
    const r = F.cur, sn = F.sentinelle;
    sn.visible = !!r && F.garnison && !enTravaux;
    if (sn.visible) {
      const P = r.ronde, n = P.length, lg = []; let tot = 0; for (let j = 0; j < n; j++) { const a = P[j], b = P[(j + 1) % n]; lg.push(Math.hypot(b[0] - a[0], b[1] - a[1])); tot += lg[j]; }
      let d = (t * 0.06 + F.id) % tot, j = 0; while (d > lg[j]) { d -= lg[j]; j++; }
      const a = P[j], b = P[(j + 1) % n], f = d / lg[j];
      sn.position.set(p.x + a[0] + (b[0] - a[0]) * f, y + r.H + 0.004 + Math.abs(Math.sin(t * 8)) * 0.004, p.z + a[1] + (b[1] - a[1]) * f); sn.rotation.y = capVers(b[0] - a[0], b[1] - a[1]);
    }
    // sémaphore qui signale, brasier
    for (const m of [F.cur, F.neuf]) {
      if (!m) continue;
      const sm = m.anime.semaphore; if (sm) { sm.reg.rotation.z = Math.round(Math.sin(t * 0.7 + F.id) * 2) * Math.PI / 8 + Math.sin(t * 3) * 0.04; sm.bras.forEach((b, i) => { b.rotation.z = (Math.floor(t * 0.9 + i * 1.3) % 4) * Math.PI / 4; }); }
      if (m.anime.brasier) { m.anime.brasier.visible = m === F.cur && !enTravaux; if (m.anime.brasier.visible) { animFeu(m.anime.brasier, t); if (Math.random() < dt * 2) { const q = versMonde(m.anime.brasier, 0, 0, 0); bouffee(q.x, q.y + 0.03, q.z, 'blanche', 0.35); } } }
    }
    // le fort change de mains : l'ancien drapeau descend, le nouveau monte
    if (F.pris && r) {
      const w = t - F.pris.debut, bas = lisse(0, 1.4, w), haut = lisse(1.8, 3.4, w), notre = w > 1.6;
      r.drap.material.color.set(notre ? F.roy : F.pris.de); r.drap.position.y = r.hm - 0.03 - (1 - (notre ? haut : 1 - bas)) * Math.min(0.1, r.hm * 0.6); // (r.hm : le haut de la hampe)
      r.drap.visible = w <= 3.4; if (r.pav) r.pav.visible = !r.drap.visible; // (le temps de la scène, drap remplace le pavillon du modèle)
      if (w > 3.4) F.pris = null;
    }
    // l'onde de la vision : en boucle pour le fort sélectionné, trois fois après une montée de niveau
    const onde = (selFort === F.id && !enTravaux) || t < F.onde + 9.6;
    F.ondeM.visible = onde && !F.anim;
    if (F.ondeM.visible) { const w = (t % 3.2) / 3.2, Rv = F.vision * SQ3 + 0.4; F.ondeM.position.set(p.x, y + 0.05, p.z - 0.16); F.ondeM.scale.setScalar(0.4 + w * Rv); F.ondeM.material.opacity = (1 - w) * 0.7; }
    if (F.anneau) F.anneau.position.y = Math.sin(t * 2) * 0.004;
  }
  // les retranchements : creuser (le mois de travaux), puis gabions et fascines
  for (const R of rets.values()) {
    const w = t - R.debut, creuse = R.etat === 'en_cours', wf = R.fini === null ? -1 : t - R.fini;
    R.segs.forEach((g, i) => { const h = creuse ? 0.15 + 0.85 * lisse(0.4 + i * 0.32, 1 + i * 0.32, w) * (i < 8 ? 1 : 0.4) : 1; g.scale.y = Math.max(0.01, h); });
    R.gabions.forEach(g => { const i = g.userData.i, h = creuse ? 0 : R.fini < 0 ? 1 : lisse(0.2 + i * 0.12, 0.7 + i * 0.12, wf); g.visible = h > 0.01; g.scale.setScalar(Math.max(0.01, h)); });
    R.terr.forEach((g, i) => {
      g.visible = creuse; if (!creuse) return;
      const [x, z] = g.userData.p, a = g.userData.a, sw = Math.sin(t * 7 + i * 1.7);
      g.position.set(x, R.y, z); g.rotation.y = a; g.rotation.x = 0.25 + sw * 0.3;
      if (sw > 0.97 && Math.random() < 0.5) bouffee(x + Math.sin(a) * 0.06, R.y + 0.02, z + Math.cos(a) * 0.06, 'poussiere', 0.4);
    });
  }
});

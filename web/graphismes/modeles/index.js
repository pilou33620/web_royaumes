// ─────────────────────────────────────────────────────────────
//  Les modèles des quartiers modernes et de la nature, par-dessus la scène du moteur (module facultatif : un jeu qui ne l'importe pas garde
//  les dessins de Quartiers.js et de Vegetation.js) :
//  - chaque quartier est dessiné selon choix.js : par le moteur, par son modèle (centre-ville de la ville, base_n1…n3, ou base_spécialité)
//    ou par la fusion des deux (fusion.js) ; dans ces deux cas le quartier du moteur reste sur sa case (rues, ruelles, voitures s'y
//    accrochent) mais son dessin est escamoté. Chantier, ruine et friche gardent le dessin du moteur. Suivi en direct : construit, amélioré,
//    spécialisé, démoli (événements 'buildings' et 'roads') ; chaque côté relié reçoit son bout de chaussée (raccords.js, voies.js).
//  - la nature des modèles (forêts, champs, arbres, plantes, roches) de près, allégée à mi-distance (sans herbes ni petits objets),
//    la végétation du moteur au loin (lod) ; ôtée d'une case bâtie ou traversée par une route, ressemée quand la case se libère.
//  - le décor et la vie : voiliers, montgolfières, poissons sauteurs, coraux, bouées, barques, fumée du volcan ; rien de bâti hors des villes.
//  installerModeles(e, iles, options) : après creerVille (e.grid posée) ; iles : les villes [{ nom, cell, x, z, rad, R }] (ILES de
//  l'archipel) : leur centre prend le modèle de leur nom, s'il existe. Sans elles, le centre-ville du moteur.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { mergeGeometries } from '../three/examples/jsm/utils/BufferGeometryUtils.js';
import { CATALOG, axeDuPont, terne } from '../engine/Buildings.js';
import { mursAveugles } from './murs.js';
import { hexDistance } from '../engine/hex.js';
import { makeRng } from '../engine/noise.js';
import { U, SAISON, patchSurface, compacter, lotRapide, avancer, VILLE_NEUVE } from '../engine/shared.js';
import { createCatalogue } from './quartiers/catalogue.js';
import { createTreeLibrary, CATALOG as ARBRES } from './arbres/arbres_forets.js';
import { CHOIX, DUOS } from './choix.js';
import { fusionnerForet, fusionnerPlante, fusionnerQuartier } from './fusion.js';
import { creerRaccords } from './raccords.js';
import { cleArbre, dessiner, occupation } from './alignements.js';
import { couloirs, PARC, ENTREE, PLACE } from './acces.js';
import { geoDe } from '../engine/models.js';
import { creerVoies, angleGare } from './voies.js';
import { creerGens } from './gens.js';
import { suivreTrajet, ruesAnneau, Y } from './quartiers/villes_plan.js';
import { retoucher, DROITS } from './retouches.js';
import { creerMerveilles } from './merveilles_jeu.js';
import { creerUsines } from './usines.js';
export { lignesDeTram } from './voies.js';

const BATI = 0, VEG = 1, PETIT = 2; // toujours là ; de près et à mi-distance ; de près seulement
const SECT = 32; // le secteur de végétation du moteur (Vegetation.js : SECTEUR) : de près, ses arbres cèdent la place aux modèles
const PROCHE = 26, MOYEN = 62; // (au bord du secteur) tout ; arbres sans herbes ni petits objets ; au-delà la végétation du moteur
const PETITS = new Set(['Mat_Herbe', 'Mat_Fleur', 'Mat_Fleurs', 'Mat_Petales']); // (le tapis des forêts : de près seulement)
const ANIMES = new Set(['rotor', 'roue', 'radar', 'helice', 'mobile', 'grue']);
const VARIANTES = 4, VARIANTES_Q = 3, VARIANTES_F = 2; // (la nature, les modèles, les fusions)
const LOIN_ANIMES = 48; // (bus, trams, hélicoptères des quartiers redessinés : plus petits)
const LOIN_MOBILES = 90; // (bateaux, bouées, rotors : cachés au-delà ; montgolfières un peu plus loin)
const NON = new Set(['fumee_volcan', 'braises', 'oiseaux', 'locomotive', 'wagon_rouge', 'wagon_vert', 'corail', 'algues', 'bouee', 'barque', 'sapin_calcine',
  'route_droite', 'route_virage', 'route_t', 'route_croix', 'route_stop', 'rail_droit', 'rail_courbe', 'rail_aiguillage']);
const VIDE = [], POISSON = 0.2; // (la taille d'un poisson : celle des gens, pas celle des arbres)
const COTE = /^port_|digue|marina|gardecotes|croisieres|thalasso|dessalement/;
const PROPS = ['arbre_fleuri_rose', 'arbre_fleuri_blanc']; // (rien de bâti hors des villes : ni cabane, ni phare, ni éolienne, ni monument)
const PALMIERS = new Set(['palmier', 'palmier_nain']);
const SEULS = ARBRES.filter(a => !a.id.startsWith('foret_') && !['phare', 'eolienne', 'montgolfiere', 'voilier', 'biodome', 'rocher_volcanique', 'nenuphar'].includes(a.id)).map(a => a.id);
const ARBRES_NORD = ['feuillu_olive', 'feuillu_dore', 'feuillu_prune', 'feuillu_etage', 'sapin', 'buisson', 'buisson_fleur'], ARBRES_SUD = ['cypres', 'feuillu_olive', 'arbre_fruitier', 'palmier_nain', 'buisson_mauve'];
const idVille = (nom) => 'centre_ville_' + nom.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');

/** options : graine (le hasard du décor), tousLesModeles (une maquette : chaque autre modèle de quartier posé une fois hors des villes). */
export function installerModeles(e, iles = [], { graine = 'archipel', tousLesModeles = false } = {}) {
  const g = e.grid, B = e.buildings;
  const cat = createCatalogue(THREE), lib = createTreeLibrary(THREE), IDS = new Set(cat.CATALOG.map(it => it.id));
  Object.assign(cat.builders, creerMerveilles(cat)); // (les merveilles : à toutes les étapes de leur chantier)
  const usines = creerUsines(cat); Object.assign(cat.builders, usines); for (const id in usines) IDS.add(id); // (les vieilles usines transformées, et le marais)
  for (const id of DUOS) cat.builders[id] = {}; for (const id in cat.builders) if (id.includes('+')) IDS.add(id); // (deux spécialités ensemble : par fusion.js, ou un modèle à part)
  const rng = makeRng('modeles:' + graine);
  const monde = new THREE.Group(); monde.name = 'modeles'; e.scene.add(monde);
  const PI3 = Math.PI / 3, UP = new THREE.Vector3(0, 1, 0), EAU = 0, HAUT = (c) => c.h + 0.004;
  const ry6 = () => Math.floor(rng() * 6) * PI3;
  const villes = iles.filter(v => !v.decor && v.cell);
  const utilises = new Set();
  let nPoses = 0;

  // ── Le quartier du moteur → son modèle (null : le moteur le dessine)
  const modeleDe = (it) => { const id = idDe(it); return CHOIX[id] === 'moteur' ? null : id; };
  function idDe(it) {
    const d = CATALOG[it.type]; if (d?.merveille) return it.variant === 4 ? null : d.quartier;
    if (d?.cat !== 'quartiers' || d.epoque !== 'moderne' || !(it.variant <= 2)) return null; // (chantier, ruine, friche : le modèle du moteur)
    if (d.quartier === 'centre') { const v = iles.find(v => v.cell === it.cell), id = v && idVille(v.nom); return IDS.has(id) ? id : null; }
    const [s1, s2] = d.specialites || [], duo = s2 && [`${d.quartier}_${s1}+${s2}`, `${d.quartier}_${s2}+${s1}`].find(id => IDS.has(id)); if (duo) return duo;
    for (const s of d.specialites || []) if (IDS.has(`${d.quartier}_${s}`)) return `${d.quartier}_${s}`;
    const b = d.quartier;
    return [`${b}_n${it.variant + 1}`, `${b}_n3`].find(id => IDS.has(id)) || null;
  }
  // ce que le moteur demande aux modèles (Buildings.js) : voitures et trams font le tour des quartiers des modèles et des fusions, par leur
  // rue en anneau, sinon par son bord ; un centre-ville n'est pas tourné (le nord en haut : ses fleuves et sa mer sont en face de ceux de la carte)
  const etapeDe = (it) => CATALOG[it.type].quartier === 'centre' && villes.find(v => v.cell === it.cell)?.etape || 0; // (la ville grandit, 1 à 7 ; 0 : entière)
  const TOURS = { 0.706: ruesAnneau(0.706), 0.765: ruesAnneau(0.765) }, centre = (type) => villes.length > 0 && CATALOG[type].quartier === 'centre';
  const tour = (it) => { const id = modeleDe(it), f = id && cat.builders[id], t = it.cell && quartiers.get(it.cell.i)?.p.t; return id ? { r: f.anneau ? 0.706 : 0.765, station: f.station, gare: f.gare, ronde: !t?.arc && t?.ronde, fin: t?.fin } : null; };
  e.modeles = {
    modeleDe, ...creerVoies(tour), monde,
    /** Tout est-il dessiné ? (en cours de partie, le travail s'étale sur plusieurs images) */
    get pret() { return !sale && !bords; },
    /** Le centre-ville de la case passe à l'étape n (1 à 7, voir stades.js) : il est redessiné, et sort de terre. */
    etape(cell, n) { const v = villes.find(v => v.cell === cell); if (!v || v.etape === n) return; v.etape = n; sale = true; if (enJeu && cell.building) cell.building.born = e.time; },
    /** Les façades du quartier de la case se ternissent : u de 0 (neuf) à 1 (vieux de 40 ans). */
    ternir(cell, u) { u = Math.round(u * 4) / 4; if ((usures.get(cell.i) || 0) === u) return; if (u) usures.set(cell.i, u); else usures.delete(cell.i); const q = quartiers.get(cell.i); if (q) teinter(q.p, u, q.it); },
    /** Le quartier de la case n'a plus de courant ou plus d'eau, ou en a de nouveau (it.eteint, it.sec). */
    eteindre(cell) { const q = quartiers.get(cell.i); if (q) teinter(q.p, usures.get(cell.i) || 0, q.it); },
    /** Les n plus beaux murs aveugles du quartier de la case, pour y peindre : [{ x, y, z, a (l'angle de la façade), l, h }] ; cle change quand il est redessiné. Null : pas encore dessiné. */
    murs(cell, n) { const q = quartiers.get(cell.i); return q ? { cle: q.p, L: mursAveugles(cell, q.p.parts, n, b => b.material === B.winMat || b.material === B.neonMat || b.material.transparent || /Verre|Fenetre/.test(b.material.name)) } : null; }, cleMurs: (cell) => quartiers.get(cell.i)?.p,
    /** Tous les quartiers de ce type et de cette variante sont-ils dessinés ici ? (le moteur n'assemble alors pas les siens) */
    dessine: (type, v) => (CATALOG[type]?.quartier === 'centre' ? v <= 2 && CATALOG[type].epoque === 'moderne' && villes.length > 0 && villes.every(x => IDS.has(idVille(x.nom))) : !!modeleDe({ type, variant: v })), station: (it) => !!tour(it)?.station, gare: (it) => !!tour(it)?.gare,
    rotation: (type) => (DROITS.test(type) || centre(type) || (CATALOG[type].merveille && CATALOG[type].rule !== 'coast') ? 0 : null),
    retoucher(type, v, mod) { retoucher(type, v, mod); const f = v <= 2 && CATALOG[type]?.traverse && (centre(type) ? { r: 0.765 } : tour({ type, variant: v })); if (f) mod.rues = TOURS[f.r]; },
    /** Un quartier où l'on ne roule pas d'un côté à l'autre (sauf les bus) : on y entre, et on fait demi-tour. */
    /** Les arbres plantés le long des rues des quartiers : [{ nom, x, y, z… }]. */
    alignements: () => raccords.arbres, ruesSeules: () => raccords.seules,
    ronde: (it) => tour(it)?.ronde || 0, // (l'apothème de la rue autour de la place, 0 s'il n'y en a pas)
    impasse: (it) => { const f = tour(it); return !!f && f.r !== 0.706; }, place: (c, v) => raccords.place(c, v),
    /** La route du viaduc posé sur la case c, vue de la carte et parcourue depuis sa voisine a : [x, z, y]… ; null : ce n'en est pas un. */
    viaduc(c, a) { const q = quartiers.get(c.i), R = q?.p.t.src.userData.route; if (!R) return null; const co = Math.cos(q.it.rot), si = Math.sin(q.it.rot), P = R.map(([x, z, y]) => [c.x + x * co + z * si, c.z - x * si + z * co, HAUT(c) + Y + y]), d = (p) => Math.hypot(p[0] - (c.x + a.x) / 2, p[1] - (c.z + a.z) / 2); return d(P[0]) <= d(P.at(-1)) ? P : P.reverse(); },
    /** La hauteur du modèle posé sur la case c (0 : dessiné par le moteur). */
    /** Le repère d'un quartier dessiné ici, et la place des fêtes d'un centre-ville { x, z, r } (les événements de QuartiersVie.js) ; null : le moteur le dessine. */
    repere: (it) => { const q = quartiers.get(it.cell.i); return q ? { m: matrice(it.cell.x, HAUT(it.cell), it.cell.z, it.rot), fete: q.p.t.src.userData.fete } : null; },
    hauteur: (c) => { const q = quartiers.get(c.i); return q ? new THREE.Box3().setFromObject(q.p.t.src).max.y : 0; },
    /** La forêt de la case brûle (oui : des sapins calcinés clairsemés) ou repousse. */
    bruler(c, oui) { for (const p of [...(parCase.get(c.i) || [])]) retirer(p); if (occupee(c)) return; if (oui) for (let k = 0; k < 5; k++) { const a = k * 1.257 + rng(), r = 0.2 + rng() * 0.45; objet('sapin_calcine', c, c.x + Math.cos(a) * r, HAUT(c), c.z + Math.sin(a) * r, 0.5 + rng() * 0.3, VEG); } else semer(c); },
    poses: () => nPoses, types: () => new Set([...utilises, ...[...types.keys()].map(k => k.replace(/^(quartier|q)_/, '').replace(/_\d+$/, ''))]).size,
  };
  B.resetModels(); // (ceux déjà assemblés)

  // ── Fusion : les maillages statiques d'un modèle, un par matériau ; les pièces animées (rotor, roue, radar) à part
  function fusionner(root, garde) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), parMat = new Map(), proches = new Map(), m = new THREE.Matrix4(); // (proches : les détails d'une fusion, de près seulement)
    root.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      for (let p = o; p && p !== root; p = p.parent) if (garde.has(p)) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const n = geo.attributes.position.count, out = new THREE.BufferGeometry();
      out.setAttribute('position', geo.attributes.position);
      out.setAttribute('normal', geo.attributes.normal);
      out.setAttribute('color', geo.attributes.color?.itemSize === 3 ? geo.attributes.color : new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      out.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      const par = o.userData.petit ? proches : parMat;
      (par.get(o.material) || par.set(o.material, []).get(o.material)).push(out);
    });
    return [parMat, proches].flatMap((par, k) => [...par].map(([mat, geos]) => ({ mat, petit: k > 0, geo: mergeGeometries(geos) }))).filter(p => p.geo);
  }
  const ombre = (o, mat) => { o.castShadow = !mat.transparent; o.receiveShadow = true; };
  const animes = new Set(), sauts = [], bouchons = [], bateaux = [], ballons = [];

  // ── Lots : un BatchedMesh par matériau (un appel de dessin), qui grandit à la demande ; la caméra et l'ombre écartent chaque pose
  const lots = new Map();
  function lot(mat) {
    let b = lots.get(mat);
    if (!b) {
      b = lotRapide(new THREE.BatchedMesh(256, 1 << 16, 0, mat)); b.frustumCulled = false; ombre(b, mat); monde.add(b);
      if (mat === B.winMat || mat === B.neonMat) b.castShadow = false;
      if (mat.name === 'Mat_Herbe') b.castShadow = false; // (des millions de brins : leur ombre ne se voit pas)
      b.userData.petit = PETITS.has(mat.name); lots.set(mat, b);
    }
    return b;
  }
  function inscrire(b, geo) {
    const n = geo.attributes.position.count;
    if (b.unusedVertexCount < n) b.setGeometrySize(Math.max(Math.ceil(b._maxVertexCount * 1.25), b._maxVertexCount + n), 0); // (d'un quart, et non du double : la place vide se paie deux fois, en mémoire et sur la carte graphique)
    return b.addGeometry(compacter(geo)); // (sans garder geo, copiée dans le lot)
  }
  /** Un modèle prêt à poser : ses maillages inscrits dans les lots, et ses pièces animées (copiées à chaque pose). */
  function preparer(src, eau) { // (eau : un quartier, au bord de l'eau ou non ; s'il n'a pas de rue, une y entre du côté de chaque route : acces.js)
    src.updateMatrixWorld(true);
    const garde = new Set(); src.traverse(o => { if (ANIMES.has(o.name)) garde.add(o); });
    const F = fusionner(src, garde), mer = src.userData.entree === null && eau, A = eau === undefined || (src.userData.entree !== undefined && !mer) || src.userData.champs ? null : couloirs(F, eau, src.userData.place, false, mer), libre = eau === undefined ? null : occupation(A?.parts || F), parts = (A?.parts || F).map(({ geo, mat, petit, masque = 0 }) => { const b = lot(mat); return { b, gid: inscrire(b, geo), petit, masque }; });
    // la source ne sert plus qu'à lire son sol (raccords, passants) : positions et couleurs suffisent (les pièces animées, dessinées telles quelles, gardent tout)
    src.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return; for (let p = o; p && p !== src; p = p.parent) if (garde.has(p)) return;
      const { position, color } = o.geometry.attributes, g = new THREE.BufferGeometry(); g.setAttribute('position', position); if (color) g.setAttribute('color', color); g.setIndex(o.geometry.index); o.geometry = g;
    });
    return { src, garde, parts, eau, fin: A?.fin, ronde: A?.ronde, arc: A?.arc, relie: A?.relie, parcs: A?.parcs, masque: A?.masque, libre, ouvrir };
  }
  const types = new Map();
  const type = (cle, fabrique, eau) => types.get(cle) || types.set(cle, preparer(fabrique(), eau)).get(cle);
  const matrice = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s));

  const raccords = creerRaccords(e, monde), gens = e.modeles.gens = creerGens(e, monde);
  // les poses : { parts: [[lot, id, niveau]], S (secteur), cell, anim (pièces animées) } ; par case (décor, nature) et par secteur (lod)
  const parCase = new Map(), secteurs = new Map(), quartiers = new Map(), degages = new Set();
  const etatDe = (S) => { const C = e.camera.position, d = Math.hypot(C.x - S.x, C.y, C.z - S.z) - SECT * 0.71; return d < PROCHE ? PETIT : d < MOYEN ? VEG : BATI; };
  function secteur(x, z) {
    const sx = Math.floor(x / SECT), sz = Math.floor(z / SECT), k = sx + ',' + sz;
    let S = secteurs.get(k);
    if (!S) { S = { x: (sx + 0.5) * SECT, z: (sz + 0.5) * SECT, poses: new Set(), veg: 0, etat: -1 }; S.etat = etatDe(S); secteurs.set(k, S); }
    return S;
  }
  function poser(t, m, { niv = BATI, cell = null } = {}) {
    const p = { m, parts: [], S: null, cell, anim: [], veg: niv === VEG, rues: 0 }; // (rues : les côtés par où une rue entre, un bit chacun)
    if (niv !== BATI || t.parts.some(x => x.petit)) { p.S = secteur(m.elements[12], m.elements[14]); p.S.poses.add(p); if (p.veg) p.S.veg++; }
    for (const { b, gid, petit, masque = 0 } of t.parts) {
      if (b.instanceCount >= b.maxInstanceCount) b.setInstanceCount(b.maxInstanceCount * 2);
      const id = b.addInstance(gid), nv = petit || (niv === VEG && b.userData.petit) ? PETIT : niv;
      b.setMatrixAt(id, m); if (p.S) b.setVisibleAt(id, nv <= p.S.etat);
      p.parts.push([b, id, nv, masque]);
    }
    if (t.garde.size) { // les pièces animées, copiées et placées dans le monde
      const inv = t.src.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
      for (const o of t.garde) {
        const c = o.clone(); rel.multiplyMatrices(m, rel.multiplyMatrices(inv, o.matrixWorld)); rel.decompose(c.position, c.quaternion, c.scale);
        c.traverse(x => x.isMesh && ombre(x, x.material)); monde.add(c); animes.add(c); p.anim.push(c);
        if (c.name === 'mobile') { c.userData.pose = m; c.userData.ry = Math.atan2(m.elements[8], m.elements[10]); c.userData.phase = nPoses * 7.3; }
      }
    }
    if (cell) (parCase.get(cell.i) || parCase.set(cell.i, new Set()).get(cell.i)).add(p);
    nPoses++; return p;
  }
  /** Les côtés par où une rue entre dans le quartier posé p ont changé : ce qui était sur son passage s'efface ou revient. */
  function ouvrir(p, t, rues) {
    if (p.rues === rues) return; p.rues = rues;
    for (const [b, id, nv, masque] of p.parts) if (masque) b.setVisibleAt(id, (!p.S || nv <= p.S.etat) && !(masque & rues));
    [...t.garde].forEach((o, i) => { const c = p.anim[i], q = t.masque(o.position.x, o.position.z); if (q & rues) c.removeFromParent(); else if (!c.parent) monde.add(c); });
  }
  function retirer(p) {
    for (const [b, id] of p.parts) b.deleteInstance(id); p.parts = [];
    for (const o of p.anim) { o.removeFromParent(); animes.delete(o); }
    if (p.S) { p.S.poses.delete(p); if (p.veg) p.S.veg--; }
    if (p.cell) parCase.get(p.cell.i)?.delete(p);
    nPoses--;
  }
  /** Un objet qui bouge (bateau, train…) : un groupe, un maillage par matériau, ses pièces animées. */
  function figer(src) {
    const out = new THREE.Group(), garde = new Set(); src.traverse(o => { if (ANIMES.has(o.name)) garde.add(o); });
    for (const { geo, mat } of fusionner(src, garde)) { const me = new THREE.Mesh(geo, mat); ombre(me, mat); out.add(me); }
    for (const o of garde) { o.removeFromParent(); o.traverse(x => x.isMesh && ombre(x, x.material)); out.add(o); animes.add(o); }
    return out;
  }
  const mobile = (o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); monde.add(o); return o; };

  // la nature fusionnée : les teintes semées par le moteur, et ce qu'il ferait pousser sur la case
  const teintes = {}, matNat = {}; for (const it of e.vegetation.items) if ((teintes[it.kind] ||= []).length < 40) teintes[it.kind].push(it.color);
  for (const id of ['feuillu_olive', 'herbe_epaisse']) lib.createById(id, 1).traverse(o => { if (o.isMesh) matNat[o.material.name] = o.material; });
  const creerPlante = (id, graine, v) => { const o = lib.createById(id, graine); return CHOIX[id] === 'fusion' ? fusionnerPlante(id, o, e.vegetation.K, teintes, v) : o; };
  function creerForet(t, graine, c) {
    const o = lib.createForestHex(t, graine, { includeBase: false }); if (CHOIX['foret_' + t] !== 'fusion') return o;
    const V = e.vegetation, n = V.items.length; V.populateCell(c, makeRng('semis:' + t + graine));
    return fusionnerForet(t, o, V.items.splice(n), V.K, { cime: matNat.Mat_Feuillage, herbe: matNat.Mat_Herbe, tronc: matNat.Mat_Ecorce });
  }
  // poses usuelles
  let defriche = false;
  const prendre = (c) => { if (e.vegetation.items.some(it => it.cell === c)) { e.vegetation.clearCell(c); defriche = true; } }; // (sous un décor : pas d'arbre du moteur)
  const v4 = () => Math.floor(rng() * VARIANTES);
  const foret = (t, c, s = 1) => { const v = v4(); poser(type(`foret_${t}_${v}`, () => creerForet(t, 101 + v * 37, c)), matrice(c.x, HAUT(c), c.z, ry6(), s), { niv: VEG, cell: c }); };
  const arbre = (id, c, x, y, z, s = 1, niv = VEG) => { const v = v4(); poser(type(`${id}_${v}`, () => creerPlante(id, 11 + v * 53, v)), matrice(x, y, z, rng() * 6.283, s), { niv, cell: c }); };
  const objet = (id, c, x, y, z, s = 1, niv = PETIT) => { const v = v4(); utilises.add(id); poser(type(`q_${id}_${v}`, () => cat.createById(id, 7 + v * 31, { includeBase: false })), matrice(x, y, z, rng() * 6.283, s), { niv, cell: c }); };
  const unique = (src, c, x, y, z, ry = 0, s = 1) => poser(preparer(src), matrice(x, y, z, ry, s), { cell: c });
  const plusieurs = (c, liste, n = 2, niv = VEG) => { for (let k = 0; k < n; k++) arbre(rng.pick(liste), c, c.x + (rng() - 0.5) * 1.1, HAUT(c), c.z + (rng() - 0.5) * 1.1, 0.8 + rng() * 0.3, niv); };
  const versMer = (c) => { const n = c.n.find(n => n && n.h < 0); return n ? Math.atan2(n.x - c.x, n.z - c.z) : ry6(); };
  const occupee = (c) => !!(c.road || c.building || c.rail);

  // ── Les quartiers : synchronisés avec ceux du moteur
  /** Ce qu'une merveille posée sur sa rivière doit savoir de sa case, dans son repère : le cours de l'eau, la hauteur du sol à ses deux bouts (un viaduc : tourné vers ses routes). */
  const surPlace = ({ cell: c, rot }) => { const co = Math.cos(rot), si = Math.sin(rot), k = CATALOG[c.building.type].pont ? axeDuPont(c) : -1; return { cours: e.rivers.lits.get(c.i)?.map(([x, z, y, w]) => [(x - c.x) * co - (z - c.z) * si, (x - c.x) * si + (z - c.z) * co, y - HAUT(c), w]), bouts: k < 0 ? null : [c.n[k].h - c.h, c.n[k + 3].h - c.h] }; };
  const poserQuartier = (id, it) => {
    utilises.add(id);
    if (CHOIX[id] === 'fusion') {
      const v = it.cell.i % VARIANTES_F, deux = (CATALOG[it.type].specialites || []).length > 1;
      const t = type(`fusion_${id}_${it.type}_${it.variant}_${v}`, () => fusionnerQuartier({ id, type: it.type, variant: it.variant, deux, details: B.details, existe: (x) => IDS.has(x),
        creer: (x) => cat.createById(x, 7 + v * 131, { includeBase: false }), mats: { body: B.bodyMat, win: B.winMat, neon: B.neonMat } }), CATALOG[it.type].rule === 'coast'), m = matrice(it.cell.x, it.cell.h, it.cell.z, it.rot), p = poser(t, m); t.fusion = true; p.t = t;
      p.fumees = (t.src.userData.fumees || []).map(f => ({ type: f.type, rate: f.rate, acc: rng(), masque: t.masque?.(f.x, f.z), pos: new THREE.Vector3(f.x, f.y, f.z).applyMatrix4(m) }));
      return p;
    }
    const etape = etapeDe(it);
    const v = it.cell.i % VARIANTES_Q, niveau = cat.builders[id].parNiveau ? it.variant + 1 : 0, nu = cat.builders[id].nu, t = type(`quartier_${id}_${niveau || etape || ''}_${nu ? `${it.cell.i}_${it.rot}` : v}`, () => cat.createById(id, 7 + v * 131, { includeBase: false, mer: false, ...(niveau && { niveau }), ...(etape && { etape }), ...(nu && surPlace(it)) }), CATALOG[it.type].rule === 'coast'), m = matrice(it.cell.x, HAUT(it.cell), it.cell.z, it.rot), p = poser(t, m);
    p.t = t; const F = t.src.userData.fleuves; if (F?.length) for (const o of t.fleuve ||= e.rivers.traverser(it.cell, F)) { m.decompose(o.position, o.quaternion, o.scale); monde.add(o); p.anim.push(o); } // (une ville, une case : jamais deux fois le même modèle)
    return p;
  };
  THREE.ShaderChunk.emissivemap_fragment += '\n#ifdef USE_COLOR_ALPHA\n\ttotalEmissiveRadiance *= vColor.a;\n#endif'; // (l'alpha de la teinte : 0, plus de courant)
  const usures = new Map(), TERNE = new THREE.Vector4(), NOIR = new THREE.Vector4(0.1, 0.11, 0.14, 0), teinter = (p, u, { eteint: noir, sec }) => { const f = terne(u); TERNE.set(f.r, f.g, f.b, sec ? 2 : 1); for (const [b, id] of p.parts) b.setColorAt(id, noir && (b.material === B.winMat || b.material === B.neonMat || b.material.emissiveIntensity > 0 && b.material.emissive?.getHex()) ? NOIR : TERNE); };
  /** Les parkings à l'entrée des zones techniques (raccords.js) : l'enrobé, ses cinq places et quelques voitures. */
  const parkings = new Map(), TEINTES = [0xd8433a, 0xf0f0ec, 0x3a6fd8, 0xf2a03a, 0x2f3446, 0x4a9a5a];
  const garer = () => {
    const voulus = new Map(raccords.parcs.map((q) => [q.cle, q])); for (const [cle, p] of parkings) if (!voulus.has(cle)) { retirer(p); parkings.delete(cle); }
    for (const [cle, { x, y, z, ry, v }] of voulus) if (!parkings.has(cle)) parkings.set(cle, poser(type('parking_' + v, () => new THREE.Mesh(geoDe((g) => { // (la rue est du côté des z négatifs)
      const [L, P] = PARC; g.box(L, 0.002, P, 0x3a3d48); g.box(L + 0.012, 0.0015, P + 0.012, 0xe9e4d8, { z: 0.006 }); for (let k = 0; k <= 5; k++) g.box(0.003, 0.0026, P * 0.62, 0xf0ece4, { x: (k / 5 - 0.5) * (L - 0.004), z: P * 0.18 });
      for (let k = 0; k < 5; k++) if ((k * 2 + v) % 5 < 3 + (v & 1)) { const q = { x: ((k + 0.5) / 5 - 0.5) * L, z: P * 0.18 }; g.box(0.02, 0.008, 0.04, TEINTES[(k * 2 + v * 3) % 6], { ...q, y: 0.004 }); g.box(0.018, 0.007, 0.02, 0x2f3446, { ...q, y: 0.012 }); }
    }), B.bodyMat)), matrice(x, y, z, ry)));
  };
  /** Les arbres le long des rues et des chemins des quartiers (raccords.js, alignements.js). */
  const alignes = new Map();
  const aligner = () => {
    const voulus = new Map(raccords.arbres.map((q) => [[cleArbre(q.nom, q.v), q.x.toFixed(3), q.y.toFixed(3), q.z.toFixed(3)].join(), q])); for (const [cle, p] of alignes) if (!voulus.has(cle)) { retirer(p); alignes.delete(cle); }
    for (const [cle, { nom, v, x, y, z, ry, s, loin }] of voulus) if (!alignes.has(cle)) alignes.set(cle, poser(type(cleArbre(nom, v), () => new THREE.Mesh(dessiner(nom, v), B.bodyMat)), matrice(x, y, z, ry, s), { niv: loin ? VEG : PETIT })); // (à mi-distance, un arbre sur deux)
  };
  // un quartier bâti ou amélioré sort de terre, comme ceux du moteur (it.born)
  const pousses = new Map(), POUSSE = 0.9, MP = new THREE.Matrix4(), MH = new THREE.Matrix4();
  const pousser = (p, h) => { MP.multiplyMatrices(p.m, MH.makeScale(1, h, 1)); for (const [b, id] of p.parts) b.setMatrixAt(id, MP); for (const o of p.anim) o.visible = h >= 1; };
  let sale = true, enJeu = false, tourner = false, casesMer = new Set(); // (casesMer : les quartiers de bord de mer dont le modèle laisse entrer la mer, voir Terrain.avecMer)
  e.on('buildings', () => { sale = true; }); e.on('roads', () => { sale = true; }); e.on('rails', () => { sale = true; }); e.on('liaisons', () => { banlieue = true; }); let bords = null, banlieue = false, rivage = false; // (banlieue : elle a changé, la nature lui laisse la place) (bords : les raccords en cours, étalés sur plusieurs images)
  let herbe = e.terrain?.season; e.on('frame', () => { if (e.terrain && e.terrain.season !== herbe) { herbe = e.terrain.season; sale = true; } }); e.on('bus', () => { sale = true; });
  /** Un quartier présente à ses routes ses côtés ouverts : s'il le faut, il tourne d'un ou plusieurs côtés. */
  const seTourner = (it, t) => {
    if (!t?.fin || t.eau) return false; const R = it.cell.n.flatMap((v, k) => (v?.road ? [k] : [])), s = Math.round(it.rot / PI3) + 12;
    const vers = (max) => [0, 1, 2, 3, 4, 5].find((j) => R.every((k) => t.fin[(k + s + j) % 6] <= max)), longueur = (j) => R.reduce((n, k) => n + t.fin[(k + s + j) % 6], 0), j = vers(PLACE) ?? vers(ENTREE) ?? [0, 1, 2, 3, 4, 5].reduce((a, b) => (longueur(b) < longueur(a) - 1e-6 ? b : a)); if (!j) return false; // (aucun ne convient : là où les rues entrent le plus loin, l'aérodrome et sa piste)
    it.rot += j * PI3; for (const x of e.vehicles.cars) x.sa = null; return true;
  };
  function synchroniser() {
    sale = false; let assembles = 0;
    const vus = new Set(), mer = new Set(), aPoser = enJeu ? [...B.items.values()].filter(it => modeleDe(it) && !quartiers.has(it.cell.i)).length : 99, neuve = aPoser >= VILLE_NEUVE || !quartiers.size; // (neuve : une ville qu'on ouvre, petite ou grande)
    for (const it of B.items.values()) {
      const id = modeleDe(it); if (!id) continue;
      const f = cat.builders[id]; if (f?.cote && f.refait) mer.add(it.cell);
      if (f?.gare) { const a = angleGare(e, it.cell); if (a !== it.rot) { it.rot = a; for (const x of e.vehicles.cars) x.sa = null; tourner = true; } }
      if (f?.champs) { const k = it.cell.n.findIndex((v) => v?.road), a = k < 0 ? it.rot : k > 0 ? -k * PI3 : 0; if (a !== it.rot) { it.rot = a; for (const x of e.vehicles.cars) x.sa = null; } } // (le chemin de la ferme prolonge la route)
      if (CATALOG[it.type].pont) { const k = axeDuPont(it.cell), a = k > 0 ? -k * PI3 : 0; if (a !== it.rot) { it.rot = a; for (const x of e.vehicles.cars) x.sa = null; } }
      seTourner(it, quartiers.get(it.cell.i)?.p.t);
      const i = it.cell.i, cleDe = () => id + (f?.parNiveau ? it.variant : '') + '|' + it.rot + '|' + etapeDe(it), cle = cleDe(), q = quartiers.get(i); vus.add(i);
      if (q?.cle === cle) { q.it = it; continue; }
      if (!neuve && assembles > 0) { sale = true; continue; } // (en cours de partie : un nouveau dessin par image, pour ne pas figer ; au chargement, tous d'un coup)
      if (q) retirer(q.p);
      const nT = types.size; let p = poserQuartier(id, it); if (types.size > nT) assembles++; if (seTourner(it, p.t)) { retirer(p); p = poserQuartier(id, it); } quartiers.set(i, { cle: cleDe(), p, it, fumees: p.fumees }); if (usures.has(i) || it.eteint || it.sec) teinter(p, usures.get(i) || 0, it); if (e.time - it.born < POUSSE) { pousses.set(p, it.born); pousser(p, 0.02); }
    }
    for (const [i, q] of quartiers) if (!vus.has(i)) { retirer(q.p); quartiers.delete(i); }
    if (mer.size !== casesMer.size || [...mer].some(c => !casesMer.has(c))) { for (const c of casesMer) c.mer = false; casesMer = mer; for (const c of mer) c.mer = true; rivage = true; } // (la mer entre dans ces cases : le terrain est à refaire, seulement quand on en pose ou en retire une)
    bords = aborder([...B.items.values()].filter(it => CATALOG[it.type]?.cat === 'quartiers' && !CATALOG[it.type].nu).map(it => ({ it, t: quartiers.get(it.cell.i)?.p.t || null, p: quartiers.get(it.cell.i)?.p }))); if (neuve) border(Infinity); // (une ville nouvelle : tout de suite ; sinon peu à peu, voir update)
    gens.suivre([...B.items.values()].filter(it => CATALOG[it.type]?.cat === 'quartiers' && CATALOG[it.type].epoque === 'moderne' && !CATALOG[it.type].nu && (it.variant <= 3 || CATALOG[it.type].merveille)).map(it => ({ it, t: quartiers.get(it.cell.i)?.p.t || null })), e.roads); // (4 : ruine, 5 : friche, sans personne)
    if (tourner) { tourner = false; e.rails.suivreRoutes(); e.trams.suivreRoutes(); } // (les voies suivent la gare qui a tourné)
    nature();
  }
  /** Ce qui entoure les quartiers, en étapes : le rivage, les raccords, les parkings, les arbres des rues. */
  function* aborder(poses) { if (rivage) { yield* e.terrain.piliers(); rivage = false; yield; } yield* raccords.refaire(poses); yield; garer(); yield; aligner(); }
  const border = (ms = 8) => { if (bords && avancer(bords, ms)) bords = null; };
  function nature() { banlieue = false;
    // la nature et le décor quittent une case bâtie ou traversée par une route, et reviennent quand elle se libère
    for (const [i, ps] of parCase) if (ps.size && occupee(g.cells[i])) { for (const p of [...ps]) retirer(p); degages.add(i); }
    // une case de banlieue : les maisons et les ruelles du moteur, sans forêt ni champ par-dessus
    const maisons = new Set(e.liaisons.pavillons?.map(p => p.c.i)); for (const i of maisons) { const ps = parCase.get(i); if (ps?.size) { for (const p of [...ps]) retirer(p); degages.add(i); } }
    for (const i of degages) { const c = g.cells[i]; if (!occupee(c) && !maisons.has(i)) { degages.delete(i); semer(c); } }
  }

  // ── La nature, selon le biome et la latitude : forêts et clairières, champs et vignes, plages (palmiers au sud seulement), roches
  let iProp = 0, iSeul = 0, debut = true;
  function semer(c) {
    if (c.h < 0 || c.lava || c.reserve) return;
    const sud = c.z > 45, tresSud = c.z > 55, ouest = c.x < -30, nom = c.owner?.nom; // (sud : sous ≈ 44° de latitude, en coordonnées de la carte du jeu)
    if (c.river) { // la rivière du moteur traverse la case : massettes et sarracénies sur les berges
      if (rng() < 0.6) { const b = c.n.find(n => n && !n.river && n.h >= 0) || c; arbre(rng() < 0.6 ? 'massette' : 'sarracenie', c, c.x + (b.x - c.x) * 0.38, HAUT(c), c.z + (b.z - c.z) * 0.38, 0.9, PETIT); }
      return;
    }
    if (c.islet) { plusieurs(c, ['rocher', 'herbe_doree', 'pampa'], 2, PETIT); return; }
    if (c.biome === 'beach') {
      if (sud) foret(tresSud && rng() < 0.4 ? 'palmeraie' : 'plage', c);
      else if (rng() < 0.4) plusieurs(c, ['pampa', 'herbe_doree', 'rocher'], 2, PETIT);
      return;
    }
    if (c.biome === 'snow' || c.biome === 'rock' || c.biome === 'volcanic') {
      arbre(c.biome === 'volcanic' ? 'rocher_volcanique' : 'rocher', c, c.x + (rng() - 0.5) * 0.35, HAUT(c), c.z + (rng() - 0.5) * 0.35, 0.85 + rng() * 0.4);
      if (c.biome === 'rock') arbre(rng() < 0.5 ? 'sapin_jeune' : 'sapin', c, c.x - 0.25, HAUT(c), c.z + 0.25);
      return;
    }
    if (c.biome === 'marsh') { if (rng() < 0.5) foret('marais', c); return; }
    if (debut && !c.mont && iProp < PROPS.length * 2 && rng() < 0.012) { objet(PROPS[iProp++ % PROPS.length], c, c.x, HAUT(c), c.z, 1, BATI); prendre(c); return; }
    // chaque plante isolée de la bibliothèque au moins une fois, sur un pré (pas de palmier au nord)
    if (debut && (c.biome === 'meadow' || c.biome === 'grass') && iSeul < SEULS.length * 2) {
      const id = SEULS[iSeul++ % SEULS.length];
      if (!PALMIERS.has(id) || sud) { plusieurs(c, [id], 3); return; }
    }
    const pres = c.n.some(n => n?.river);
    let t;
    if (c.biome === 'forest') {
      if (rng() < 0.28) { plusieurs(c, sud ? ARBRES_SUD : ARBRES_NORD, 1 + Math.floor(rng() * 2)); return; } // (une clairière : un ou deux arbres)
      t = c.owner?.corse || sud ? rng.pick(tresSud ? ['parc_cypres', 'mixte', 'palmeraie', 'coniferes'] : ['parc_cypres', 'mixte', 'feuillue'])
        : rng.pick(ouest ? ['feuillue', 'feuillue', 'coniferes'] : ['feuillue', 'coniferes', 'coniferes']); // (« mixte » a des palmiers : au sud seulement)
    } else if (c.biome === 'meadow') t = pres && rng() < 0.5 ? 'marais' : ['Bordeaux', 'Montpellier', 'Toulouse'].includes(nom) ? rng.pick(['vigne', 'verger', 'prairie', 'ble'])
      : ['Lille', 'Paris'].includes(nom) ? rng.pick(['ble', 'prairie', 'prairie', 'ble']) : rng.pick(sud ? ['prairie', 'verger', 'vigne', 'parc_cypres'] : ['prairie', 'ble', 'verger', 'prairie']);
    else t = sud ? rng.pick(['parc_cypres', 'verger', 'vigne', 'prairie']) : rng.pick(['prairie', 'ble', 'prairie', 'prairie']);
    foret(t, c);
  }

  // ── La pose de départ
  synchroniser(); // (les quartiers déjà là)
  const fumerolles = []; // (au-dessus du cratère des petits volcans)
  // le volcan de Clermont : fumée, braises, et autour roches volcaniques et sapins calcinés
  for (const s of g.volcans || []) {
    unique(cat.createById('fumee_volcan', 1, { includeBase: false }), null, s.x, HAUT(s) + 0.1, s.z, 0, 1.45);
    unique(cat.createById('braises', 2, { includeBase: false }), null, s.x, HAUT(s) + 0.08, s.z, 0, 1.3);
    utilises.add('fumee_volcan').add('braises'); s.volcanPose = true;
    for (const n of s.n) if (n && n.h >= 0 && !n.river && !occupee(n)) { foret('volcan', n); fumerolles.push({ c: n, acc: rng(), pos: new THREE.Vector3(n.x, HAUT(n) + 0.55, n.z) }); objet('sapin_calcine', n, n.x + 0.28, HAUT(n), n.z - 0.18, 0.88, VEG); n.volcanPose = true; }
  }
  for (const c of g.cells) if (c.h >= 0 && !c.volcanPose) { if (occupee(c)) degages.add(c.i); else semer(c); }
  debut = false;
  const libre = (c) => c && c.h >= 0 && c.h <= 0.5 && !occupee(c) && !c.river && !c.mont && !c.lava && c.biome !== 'marsh';
  // la maquette : chaque autre modèle de quartier une fois, à l'écart des villes (hameaux, installations, ports de pêche…)
  if (tousLesModeles) {
    const reste = cat.CATALOG.map(it => it.id).filter(id => !utilises.has(id) && !NON.has(id) && !id.startsWith('centre_ville_') && !id.startsWith('voiture_'));
    const abords = new Map(villes.map(v => [v, g.within(v.cell, v.R + 8).filter(c => libre(c) && hexDistance(c, v.cell) >= v.R + 2).sort((a, b) => hexDistance(a, v.cell) - hexDistance(b, v.cell) + (rng() - 0.5) * 2)]));
    const pris = new Set(), isolee = (c) => libre(c) && !pris.has(c) && c.n.every(n => !n || (!pris.has(n) && !n.building));
    reste.forEach((id, k) => {
      const v = villes[k % villes.length], l = abords.get(v), c = (COTE.test(id) && l.find(c => c.coast && isolee(c))) || l.find(c => !c.coast && isolee(c));
      if (!c) return;
      for (const p of [...(parCase.get(c.i) || [])]) retirer(p);
      try { unique(cat.createById(id, Math.floor(rng() * 9999), { includeBase: false }), c, c.x, HAUT(c), c.z, COTE.test(id) && c.coast ? versMer(c) : ry6()); utilises.add(id); pris.add(c); prendre(c); }
      catch (err) { console.warn('[modeles]', id, err.message); }
    });
  }
  if (defriche) { defriche = false; e.vegetation.rebuild(); }

  // ── La vie de l'eau : poissons sauteurs et nénuphars sur les fleuves, coraux, algues, bouées, barques, voiliers, montgolfières
  const anneau = new THREE.RingGeometry(0.08, 0.14, 16).rotateX(-Math.PI / 2);
  const poisson = (c1, c2) => {
    const o = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.3, metalness: 0.2, emissive: c1, emissiveIntensity: 0.16 }), f = new THREE.MeshStandardMaterial({ color: c2, roughness: 0.4, side: THREE.DoubleSide });
    const corps = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), m); corps.scale.set(0.58, 0.78, 1.85);
    const queue = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 4), f); queue.position.z = -0.19; queue.rotation.x = -Math.PI / 2; queue.scale.set(0.28, 1, 1);
    o.add(corps, queue); return o;
  };
  // (à la taille du fleuve : des nénuphars le long d'une rive calme, un petit poisson de loin en loin)
  for (const lit of e.rivers.lits.values()) if (rng() < 0.3) { const k = 3 + Math.floor(rng() * (lit.length - 6)), [x, z, y, w] = lit[k], [a, b] = lit[k + 1], l = Math.hypot(a - x, b - z) || 1, s = rng() < 0.5 ? -1 : 1; if (w > 0.12) for (let i = 0; i < 2 + rng() * 3; i++) { const o = s * w * (0.5 + rng() * 0.3), t = (rng() - 0.5) * 0.3; arbre('nenuphar', null, x - (b - z) / l * o + (a - x) / l * t, y + 0.001, z + (a - x) / l * o + (b - z) / l * t, 0.09 + rng() * 0.07, PETIT); } }
  [...e.rivers.lits.values()].flat().forEach(([x, z, y, w], k) => {
    if (w < 0.12 || k % 97 !== 7) return;
    const [c1, c2] = [[0xff7a3d, 0xffe4b8], [0xf5b841, 0xfff2cf], [0xe85a6a, 0xffd6d6]][k % 3], f = poisson(c1, c2); f.scale.setScalar(POISSON);
    const rm = new THREE.MeshBasicMaterial({ color: 0xfbf8f0, transparent: true, opacity: 0, depthWrite: false }), r = new THREE.Mesh(anneau, rm);
    r.position.set(x, y + 0.004, z); monde.add(f, r);
    sauts.push({ o: f, r, rm, x, y, z, ph: k * 1.41, a: rng() * 6.28 });
  });
  const large = g.cells.filter(c => c.biome === 'shallow' && !c.estuaire && !c.reserve);
  for (let k = 0; k < 90 && large.length; k++) {
    const c = large[Math.floor(rng() * large.length)];
    if (k < 25) objet('corail', null, c.x, EAU - 0.1, c.z);
    else if (k < 50) objet('algues', null, c.x, EAU - 0.12, c.z);
    else { const id = k < 70 ? 'bouee' : 'barque', o = mobile(figer(cat.createById(id, k, { includeBase: false })), c.x, EAU + 0.01, c.z, rng() * 6.28); bouchons.push({ o, y: EAU + 0.01, ph: rng() * 6.28 }); utilises.add(id); }
  }
  villes.forEach((v, i) => {
    for (let k = 0; k < 2; k++) bateaux.push({ o: mobile(figer(lib.createById('voilier', i * 2 + k + 3)), v.x, EAU, v.z, 0, 1.1), x: v.x, z: v.z, r: v.rad * 1.35 + 2 + rng() * 3, a: rng() * 6.28, v: (0.04 + rng() * 0.04) * (k ? 1 : -1) });
    if (i % 2 === 0) ballons.push({ o: mobile(figer(lib.createById('montgolfiere', i * 13 + 5)), v.x, 4, v.z, 0, 1.2), x: v.cell.x, z: v.cell.z, r: 2 + rng() * 2.4, y: 4 + rng() * 1.5, a: rng() * 6.28, v: 0.12 + rng() * 0.08 });
  });
  // ── Le niveau de détail : par secteur, selon la distance de la caméra ; les arbres du moteur cachés là où ceux des modèles sont montrés
  function lod() {
    for (const S of secteurs.values()) {
      const etat = etatDe(S); if (etat === S.etat) continue;
      S.etat = etat;
      for (const p of S.poses) for (const [b, id, nv, masque] of p.parts) b.setVisibleAt(id, nv <= etat && !(masque & p.rues));
    }
    for (const cle in e.vegetation.secteurs) {
      const ms = e.vegetation.secteurs[cle], S = secteurs.get(cle.split('|')[1]), vu = !(S?.veg > 0 && S.etat >= VEG);
      ms.crown.visible = vu; if (ms.trunk) ms.trunk.visible = vu;
    }
  }

  // ── Chaque image
  let saison = -1;
  e.add({
    update(dt, t) {
      enJeu = true;
      if (sale) synchroniser(); else { border(); if (banlieue) nature(); }
      if (defriche) { defriche = false; e.vegetation.rebuild(); }
      lod(); gens.update(dt, t);
      for (const [p, ne] of pousses) { const u = (t - ne) / POUSSE, v = u - 1; if (u >= 1 || !p.parts.length) { pousses.delete(p); if (p.parts.length) pousser(p, 1); } else pousser(p, Math.max(0.02, 1 + 2.7 * v ** 3 + 1.7 * v ** 2)); } // (un petit rebond)
      for (const q of quartiers.values()) for (const f of q.fumees || VIDE) if (!(f.masque & q.p.rues)) { f.acc += dt * f.rate; while (f.acc >= 1) { f.acc -= 1; e.particles?.emit(f.type, f.pos.x, f.pos.y, f.pos.z); } } // (les cheminées des fusions, comme celles du moteur)
      for (const f of fumerolles) if (!occupee(f.c) && (f.acc += dt * 0.7) >= 1) { f.acc -= 1; e.particles?.emit('smoke', f.pos.x, f.pos.y, f.pos.z); }
      const n = U.uNight.value; cat.kit.nuit(n); lib.nuit(n);
      if (SAISON.v !== saison) { saison = SAISON.v; cat.kit.saison(saison); lib.saison(saison); }
      for (const o of animes) {
        if (o.name === 'mobile') { const u = o.userData, P = u.pose.elements, C = e.camera.position; o.visible = (P[12] - C.x) ** 2 + (P[13] - C.y) ** 2 + (P[14] - C.z) ** 2 < LOIN_ANIMES ** 2; if (o.visible) { suivreTrajet(o, t + u.phase); o.position.applyMatrix4(u.pose); o.rotation.y += u.ry; } }
        else if (o.name === 'helice') o.rotation.y += dt * 14; else if (o.name === 'radar') o.rotation.y += dt * 1.15; else if (o.name === 'roue') o.rotation.z += dt * 0.42; else if (o.name === 'grue') o.rotation.y += dt * 0.12; else o.rotation.z -= dt * (1 + U.uWind.value * 2); }
      for (const b of bateaux) { const a = b.a + t * b.v; b.o.position.set(b.x + Math.cos(a) * b.r, EAU + 0.01 + Math.sin(t * 1.8 + b.a) * 0.02, b.z + Math.sin(a) * b.r); b.o.rotation.y = -a + (b.v > 0 ? 0 : Math.PI); }
      for (const b of ballons) { const a = b.a + t * b.v; b.o.position.set(b.x + Math.cos(a) * b.r, b.y + Math.sin(t * 0.9 + b.a) * 0.35, b.z + Math.sin(a) * b.r); }
      for (const b of bouchons) { b.o.position.y = b.y + Math.sin(t * 1.7 + b.ph) * 0.022; b.o.rotation.z = Math.sin(t * 1.2 + b.ph) * 0.05; }
      // les objets mobiles et les pièces animées, petits : seulement de près (comme la nature)
      const C = e.camera.position, pres = (o, d) => { o.visible = (o.position.x - C.x) ** 2 + (o.position.y - C.y) ** 2 + (o.position.z - C.z) ** 2 < d * d; };
      for (const b of bateaux) pres(b.o, LOIN_MOBILES); for (const b of bouchons) pres(b.o, LOIN_MOBILES);
      for (const b of ballons) pres(b.o, LOIN_MOBILES * 1.6); for (const o of animes) if (o.parent === monde && o.name !== 'mobile') pres(o, o.name === 'helice' ? LOIN_ANIMES : LOIN_MOBILES);
      for (const f of sauts) {
        const u = (t * 0.55 + f.ph) % 2.6;
        f.o.visible = u < 1;
        if (u < 1) { const d = (u - 0.5) * 0.22; f.o.position.set(f.x + Math.cos(f.a) * d, f.y + Math.sin(u * Math.PI) * 0.14, f.z + Math.sin(f.a) * d); f.o.rotation.set((0.5 - u) * 1.9, -f.a + Math.PI / 2, 0); f.rm.opacity = 0; }
        else { const s = (u - 1) / 0.7; f.rm.opacity = s < 1 ? (1 - s) * 0.58 : 0; f.r.scale.setScalar((0.6 + Math.min(s, 1) * 3.8) * POISSON); }
      }
    },
  });
  return e.modeles;
}

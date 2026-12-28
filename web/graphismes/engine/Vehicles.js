// ─────────────────────────────────────────────────────────────
//  Véhicules animés : trains et trams sur rails, camionnettes et bus sur les routes,
//  cargos et voiliers sur l'eau, montgolfières portées par le vent.
// ─────────────────────────────────────────────────────────────
import { voie, demiLargeurRoute, CATALOG, HAUT_FIL, debutPente } from './Buildings.js';
import { trajet, croisees, YAUTO } from './Avenues.js';
import * as THREE from '../three/three.module.js';
import { vehicleGeo, Geo } from './models.js';
import { makeRng } from './noise.js';
import { GLTFLoader } from '../three/examples/jsm/loaders/GLTFLoader.js';

// ── Les rames Kenney (train-kit, CC0 : assets/kenney/train-kit, recopiées dans lib/assets par outils/lib.mjs) ──
/** Les modèles d'une rame : voyageurs (motrice, voitures, motrice arrière) ou fret (diesel, wagons). */
export const RAMES = { voyageurs: ['train-electric-city-a', 'train-electric-city-b', 'train-electric-city-c'], fret: ['train-diesel-a', 'train-carriage-container-red', 'train-carriage-tank', 'train-carriage-container-blue', 'train-carriage-box'] };
const LONGUEUR = 0.22, ECART = 0.235, MINCE = 0.75; // la longueur d'une voiture à l'échelle des routes et des quartiers, l'écart entre deux voitures, la largeur gardée (les rames du kit sont trapues)
const TOUR = 6, VOISINE = 0.116, doux = (x) => { const k = Math.min(1, Math.max(0, (x - 0.15) / 0.7)); return k * k * (3 - 2 * k); }; // (la manœuvre d'une locomotive au terminus : sa durée, l'écart de la voie d'à côté)
const DOSSIERS = ['../assets/kenney/train-kit/', '../../assets/kenney/train-kit/']; // (lib/engine → lib/assets ; src/engine → assets/ à la racine)
let rames = null;
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), S = [0, 0, 0, 0]; // (objets de travail : rien d'alloué par image)
/** Les rames en géométries du moteur (couleurs de sommet lues dans l'atlas colormap à l'UV, comme les bâtiments) : { nom: BufferGeometry }.
 *  Hors navigateur, ou sans les fichiers : rejet (les trains gardent leur modèle dessiné). */
function chargerRames() {
  return rames ||= (async () => {
    if (typeof createImageBitmap === 'undefined' || typeof OffscreenCanvas === 'undefined') throw new Error('sans navigateur');
    let base = null, px = null;
    for (const d of DOSSIERS) { const u = new URL(d, import.meta.url), r = await fetch(new URL('Textures/colormap.png', u)).catch(() => null); if (r?.ok) { base = u; px = await r.blob(); break; } }
    if (!base) throw new Error('rames Kenney introuvables');
    const im = await createImageBitmap(px), cv = new OffscreenCanvas(im.width, im.height).getContext('2d'); cv.drawImage(im, 0, 0);
    const A = { w: im.width, h: im.height, d: cv.getImageData(0, 0, im.width, im.height).data }, loader = new GLTFLoader(), out = {};
    await Promise.all([...new Set(Object.values(RAMES).flat())].map(async nom => { out[nom] = convertir(await loader.loadAsync(new URL(nom + '.glb', base).href), A); }));
    return out;
  })();
}
function convertir(g, A) {
  const pos = [], nor = [], col = [], c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    const b = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = b.attributes.position, N = b.attributes.normal, U = b.attributes.uv;
    const mc = o.material.color || new THREE.Color(1, 1, 1), miroir = o.matrixWorld.determinant() < 0; nm.getNormalMatrix(o.matrixWorld);
    for (let j = 0; j < P.count; j++) {
      const i = miroir ? j - j % 3 + [0, 2, 1][j % 3] : j;
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(n.x, n.y, n.z);
      if (U) { const x = Math.min(A.w - 1, Math.floor((U.getX(i) % 1 + 1) % 1 * A.w)), y = Math.min(A.h - 1, Math.floor((U.getY(i) % 1 + 1) % 1 * A.h)), k = (y * A.w + x) * 4; c.setRGB(A.d[k] / 255, A.d[k + 1] / 255, A.d[k + 2] / 255, THREE.SRGBColorSpace).multiply(mc); }
      else c.copy(mc);
      col.push(c.r, c.g, c.b);
    }
  });
  // posée au sol, centrée, la longueur (z) à l'échelle des cases, un peu tassée en hauteur (les rames du kit sont hautes pour la voie)
  const bb = new THREE.Box3().setFromArray(pos), cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, s = LONGUEUR / (bb.max.z - bb.min.z);
  for (let i = 0; i < pos.length; i += 3) { pos[i] = (pos[i] - cx) * s * MINCE; pos[i + 1] = (pos[i + 1] - bb.min.y) * s * 0.8 + 0.008; pos[i + 2] = (pos[i + 2] - cz) * s; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere(); return geo;
}

/** Le pantographe d'une rame qui n'en a pas : un socle, deux bras pliés, l'archet au ras du fil. */
const pantographe = () => { const g = new Geo(), N = 0x3a3d44, y = 0.11, h = HAUT_FIL - 0.002; g.box(0.03, 0.006, 0.05, N, { y }); for (const s of [-1, 1]) { g.seg([s * 0.011, y + 0.004, 0.02], [s * 0.011, y + 0.022, -0.022], 0.0018, N); g.seg([s * 0.011, y + 0.022, -0.022], [s * 0.011, h - 0.002, 0.004], 0.0018, N); } g.box(0.056, 0.003, 0.007, N, { y: h - 0.003, z: 0.004 }); return g.build(); };

export class Vehicles {
  constructor(engine, bodyMat, winMat) {
    this.e = engine;
    this.bodyMat = bodyMat?.userData.plain || bodyMat; this.winMat = winMat; // (sans les motifs des bâtiments : ils glisseraient sur les carrosseries)
    this.group = new THREE.Group(); this.group.name = 'vehicles';
    engine.scene.add(this.group);
    this.charge = null; // la circulation, posée par le jeu : Map (indice de case → 0 vide … 2 bouchée) ; les voitures y vont plus et y roulent moins vite
    this.camions = null; // l'heure des camions, posée par le jeu : Map (indice de case → 1 la nuit seulement, 2 jamais) ; ailleurs, ils roulent à toute heure
    this.geos = {};
    for (const k of ['loco', 'wagon', 'vapeur', 'voiture', 'van', 'cargo', 'voilier', 'ballon']) this.geos[k] = vehicleGeo(k);
    this.clear();
    engine.on?.('roads', () => { for (const c of this.cars) c.sa = null; }); // routes redessinées : chemins à recalculer (rueVers)
  }

  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); }
    this.trains = []; this.cars = []; this.ships = []; this.boats = []; this.balloons = [];
    this.lots = new Map(); // géométrie → { m : InstancedMesh, k : voitures inscrites, n } : les voitures, une instance chacune (voir voiture)
  }

  variante(kind, rngSeed) { const v = rngSeed % 16; return rngSeed != null ? (this.geos[kind + ':' + v] ||= vehicleGeo(kind, makeRng(kind + v))) : this.geos[kind]; } // (16 variantes partagées : rien à libérer quand un véhicule s'en va)

  mesh(kind, rngSeed) {
    const g = new THREE.Group(), geo = this.variante(kind, rngSeed);
    const b = new THREE.Mesh(geo.body, this.bodyMat); b.castShadow = true; b.receiveShadow = true; g.add(b);
    if (geo.win) g.add(new THREE.Mesh(geo.win, this.winMat));
    this.group.add(g);
    return g;
  }

  /** Un train qui fait l'aller-retour sur la ligne : une rame Kenney (genre 'voyageurs' ou 'fret', voir RAMES) dès qu'elle est chargée,
   *  le modèle dessiné en attendant (et hors navigateur). Il repart dans l'autre sens sans faire demi-tour (une motrice à chaque bout) ;
   *  à vapeur ou de fret, sa seule locomotive passe d'abord à l'autre bout, toujours en tête, l'avant devant.
   *  Genre 'tram' : la rame voyageurs à moitié taille, plus lente, pour la voie fine des trams (Rails, opts.tram).
   *  Genre 'vapeur' : la locomotive à vapeur et les voitures des débuts du chemin de fer (1816 et après), dessinées, qui fument. */
  addTrain(line, wagons = 4, genre = 'voyageurs') {
    const R = RAMES[genre] || RAMES.voyageurs, noms = genre === 'fret' ? [R[0], ...Array.from({ length: wagons }, (_, i) => R[1 + i % (R.length - 1)])] : [R[0], ...Array(Math.max(0, wagons - 1)).fill(R[1]), R[2]];
    const k = genre === 'tram' ? 0.5 : 1, vap = genre === 'vapeur', parts = noms.map((_, i) => this.mesh(vap ? (i ? 'voiture' : 'vapeur') : i ? 'wagon' : 'loco', i ? i : undefined)); for (const g of parts) g.scale.setScalar(0.42 * k); // (le modèle dessiné, à l'échelle des rames)
    const L = line.curve.getLength(), tr = { curve: line.curve, L, u: 0.3, dir: 1, speed: k * (vap ? 0.7 : 1.1), parts, line, genre, long: (parts.length - 1) * ECART * k, wait: 0, fumee: genre !== 'tram', k, machine: vap || genre === 'fret', tour: 0 }; // (machine : une seule locomotive, en tête ; les autres rames ont une cabine à chaque bout)
    this.trains.push(tr);
    if (line.cells && !vap && genre !== 'fret') (genre === 'tram' ? this.e.trams : this.e.rails)?.cabler(line); // (une rame électrique : la caténaire au-dessus de sa voie)
    if (vap) return tr; // (pas de rame du kit : elles sont modernes)
    chargerRames().then(G => {
      if (!this.trains.includes(tr)) return;
      parts.forEach((g, i) => { g.scale.setScalar(k); for (const o of [...g.children]) g.remove(o); const b = new THREE.Mesh(G[noms[i]], this.bodyMat); b.castShadow = true; b.receiveShadow = true; g.add(b); });
      if (genre === 'tram' && noms.length < 3) { const b = new THREE.Mesh(this.geos.pantographe ||= pantographe(), this.bodyMat); b.castShadow = true; parts.at(-1).add(b); } // (la rame courte n'a pas la voiture du kit qui porte le sien)
      tr.fumee = genre === 'fret'; // (une rame électrique ne fume pas ; le diesel, un peu)
    }).catch(() => {});
    return tr;
  }

  /** n véhicules sur les routes (plutôt les chargées, voir charge) ; modele(i) : une géométrie à la place de la camionnette (un véhicule d'époque), mise à sa longueur. */
  addCars(n, rng, modele) {
    const roads = this.e.grid.cells.filter(c => c.road && !c.pieton), w = c => 0.25 + (this.charge?.get(c.i) || 0), tot = roads.reduce((s, c) => s + w(c), 0);
    if (roads.length < 2) return;
    for (let i = 0; i < n; i++) {
      let r = rng() * tot; const a = this.charge ? roads.find(c => (r -= w(c)) < 0) || roads[0] : rng.pick(roads);
      const nbs = a.n.filter(x => voie(a, x) && !x.pieton);
      if (!nbs.length) continue;
      this.cars.push({ a, b: rng.pick(nbs), t: rng(), camion: !modele && this.variante('van', i).camion, speed: (0.7 + rng() * 0.5) * (modele ? 0.6 : 1), g: modele ? this.meshGeo(modele(i)) : this.voiture(this.variante('van', i)) }); // (attelages : plus lents)
    }
  }

  /** Les bus : un par trajet (les cases de sa ligne, de quartier en quartier par les routes), en aller-retour ; remplace les précédents.
   *  regles[i], si donné : { cle (pour le retrouver), n bus, v (vitesse, 1 : normale) } de la ligne i. */
  setBus(lignes, regles = []) {
    this.cars = this.cars.filter(c => !c.ligne || void c.g.userData.lots.forEach(L => L.k--));
    lignes.forEach((l, i) => { const { cle, n = 1, v = 1 } = regles[i] || {}; for (let j = 0; j < n && l.length > 1; j++) { const cells = j % 2 ? [...l].reverse() : l; this.cars.push({ a: cells[0], b: cells[1], k: 1, dir: 1, ligne: cells, cle, t: Math.random(), speed: 0.55 * v, g: this.voiture(this.variante('bus', this.cars.length)) }); } }); // (deux bus : un de chaque bout)
    this.e.emit?.('bus'); // (les quartiers où ils passent : une rue de plus, src/modeles/raccords.js)
  }

  meshGeo(geo) {
    const L = (x) => { x.computeBoundingBox(); const s = x.boundingBox; return Math.max(s.max.x - s.min.x, s.max.z - s.min.z) || 1; };
    const g = this.voiture({ body: this.pareille(geo) }, false); g.userData.base = L(this.geos.van.body) / L(geo);
    return g;
  }

  /** Une voiture : un repère hors de la scène (position, rotation, échelle) dont update copie la matrice dans le maillage instancié
   *  de chacune de ses géométries (carrosserie, vitres) : un appel de dessin par variante, pas par voiture. */
  voiture(geo, recoit = true) {
    const g = new THREE.Object3D();
    g.userData.lots = [this.lot(geo.body, this.bodyMat, recoit)];
    if (geo.win) g.userData.lots.push(this.lot(geo.win, this.winMat, false));
    return g;
  }

  lot(geo, mat, recoit) {
    let L = this.lots.get(geo);
    if (!L || L.k >= L.m.instanceMatrix.count) { // (plein : on le refait deux fois plus grand ; update réécrit toutes les matrices)
      const m = new THREE.InstancedMesh(geo, mat, Math.max(16, (L?.k || 0) * 2));
      m.castShadow = mat === this.bodyMat; m.receiveShadow = recoit;
      if (L) { this.group.remove(L.m); L.m.dispose(); L.m = m; } else this.lots.set(geo, L = { m, k: 0, n: 0 });
      this.group.add(m);
    }
    L.k++;
    return L;
  }

  /** Une géométrie déjà vue identique à geo (les modèles d'époque en refont une par voiture), sinon geo : une variante instanciée par modèle.
   *  shortcut: reconnue à une empreinte de 2 × 32 bits de ses attributs, sans tout comparer ; une collision mêlerait deux modèles. */
  pareille(geo) {
    let h1 = 0x811c9dc5, h2 = 7;
    for (const a of [...Object.values(geo.attributes), geo.index]) if (a?.array) {
      const A = a.array, U = new Uint32Array(A.buffer, A.byteOffset, A.byteLength >> 2);
      for (let i = 0; i < U.length; i++) { h1 = Math.imul(h1 ^ U[i], 16777619); h2 = Math.imul(h2 + U[i], 2654435761) ^ (h2 >>> 13); }
    }
    const M = this.modeles ||= new Map(), k = h1 + ':' + h2;
    if (!M.has(k)) M.set(k, geo);
    return M.get(k);
  }

  addShip(cells, kind = 'cargo') {
    const pts = cells.map(c => new THREE.Vector3(c.x, 0, c.z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.ships.push({ curve, L: curve.getLength(), u: Math.random(), dir: 1, speed: kind === 'cargo' ? 0.55 : 0.8, g: this.mesh(kind, this.ships.length) });
  }

  addBoat(cx, cz, r) { this.boats.push({ cx, cz, r, a: Math.random() * 6.28, speed: 0.2 + Math.random() * 0.15, g: this.mesh('voilier') }); }

  addBalloon(x, z, y) { const g = this.mesh('ballon'); g.scale.setScalar(1.6); this.balloons.push({ x, z, y, ph: Math.random() * 6.28, g }); }

  /** La rue du quartier de la case c qui mène vers sa voisine v, du carrefour au bord, en coordonnées de la carte (null hors des quartiers) ;
   *  sur une case de route en style 'bords', le chemin le long de sa chaussée (Roads.versBord). */
  rueVers(c, v) {
    const it = c.building, B = this.e.buildings;
    if (c.road) return this.e.roads?.versBord?.(c, v) || null; // (style de routes 'bords' : la voiture suit la chaussée le long des bords)
    if (!it || !B) return null;
    const rues = B.model(it.type, it.variant, it.liens).rues; if (!rues?.length) return null; // (liens : mode dense, seulement vers les côtés reliés)
    const co = Math.cos(it.rot), si = Math.sin(it.rot), w = ([x, z]) => [c.x + x * co + z * si, c.z - x * si + z * co]; // (la rotation du quartier, comme Buildings.baseMatrix)
    const dx = v.x - c.x, dz = v.z - c.z;
    let best = null, bd = -Infinity;
    for (const r of rues) { const [ex, ez] = w(r[r.length - 1]), d = (ex - c.x) * dx + (ez - c.z) * dz; if (d > bd) { bd = d; best = r; } }
    return best.map(w);
  }

  /** La voiture c est-elle prise par un train sur un passage à niveau ? Alors un accident : elle est projetée, le train freine, et le jeu est prévenu (e.on('accident'), { x, z, cell, secours }). */
  heurter(c) {
    const p = c.g.position;
    for (const tr of this.trains) if (tr.genre !== 'tram' && !(tr.wait > 0)) for (const h of tr.parts) {
      const dx = p.x - h.position.x, dz = p.z - h.position.z; if (dx * dx + dz * dz > 0.002) continue;
      const a = h.rotation.y, d = tr.machine && h === tr.parts[0] ? 1 : tr.dir, tx = Math.sin(a) * d, tz = Math.cos(a) * d, s = dx * tz - dz * tx > 0 ? 1 : -1; // (du côté où elle se trouve, un peu dans le sens du train)
      c.choc = { t: 0, vx: tz * s * 0.55 + tx * 0.35, vz: -tx * s * 0.55 + tz * 0.35, sol: p.y, tour: s * (5 + Math.random() * 3) }; tr.wait = 7;
      c.choc.secours = this.secours(c.c, c); this.e.emit('accident', { x: p.x, z: p.z, cell: c.c, secours: c.choc.secours.map(v => v.urgence) }); return;
    }
  }
  /** Les secours vers l'accident de la voiture epave, dans la case but : l'ambulance de l'hôpital et le camion de la caserne les plus proches par les rues (rien si la ville n'en a pas).
   *  Ils viennent vite, restent quelques secondes près de l'épave, puis s'en vont (urgence : 'ambulance' ou 'pompiers') ; rentre : ils font demi-tour et reviennent
   *  à leur quartier (un sinistre : epave = { g: { position } }, le point où s'arrêter). */
  secours(but, epave, { rentre = false } = {}) {
    const de = new Map([[but, null]]), file = [but], out = [], voulus = { hopital: 'ambulance', securite: 'pompiers' };
    for (let i = 0; i < file.length && i < 400; i++) {
      const c = file[i], d = c.building && CATALOG[c.building.type], q = d?.cat === 'quartiers' && c.building.variant <= 2 ? d.quartier : '';
      if (voulus[q]) { const l = [c]; while (l.at(-1) !== but) l.push(de.get(l.at(-1))); const fin = !rentre && but.n.find(v => v && v !== l.at(-2) && this.passe(but, v, true)); if (l.length > 1 && (fin || rentre)) out.push([voulus[q], fin ? [...l, fin] : l]); delete voulus[q]; }
      for (const v of c.n) if (v && !de.has(v) && this.passe(v, c, true)) { de.set(v, c); file.push(v); }
    }
    return out.map(([urgence, ligne]) => { const v = { a: ligne[0], b: ligne[1], ligne, dir: 1, k: 1, t: 0, speed: 1.7, urgence, but, epave, rentre, g: this.voiture(this.geos[urgence] ||= vehicleGeo(urgence)) }; this.cars.push(v); return v; });
  }
  /** Une évacuation : n voitures quittent la case de vers la case vers, par les rues, et y disparaissent (rien si aucune rue n'y mène). */
  fuir(de, vers, n = 4) {
    const vue = new Map([[vers, null]]), file = [vers]; for (let i = 0; i < file.length && i < 600 && !vue.has(de); i++) for (const v of file[i].n) if (v && !vue.has(v) && this.passe(v, file[i])) { vue.set(v, file[i]); file.push(v); }
    if (de === vers || !vue.has(de)) return []; const ligne = [de]; while (ligne.at(-1) !== vers) ligne.push(vue.get(ligne.at(-1)));
    return Array.from({ length: n }, (_, i) => { const v = { a: de, b: ligne[1], ligne, dir: 1, k: 1, t: 0, speed: 1 - i * 0.12, fuite: true, g: this.voiture(this.variante('van', i)) }; this.cars.push(v); return v; });
  }
  /** Un véhicule de secours : la vitesse voulue ; il s'arrête au plus près de l'épave, puis finit sa route et disparaît. */
  intervenir(c, dt) {
    if (c.arret > 0) { c.arret -= dt; return 0; }
    if (c.fait && c.rentre) { if (c.c === c.ligne[0]) c.parti = true; return c.speed * 0.8; }
    if (c.fait) { if (c.c !== c.but) c.parti = true; return c.speed * 0.6; }
    if (c.c !== c.but) return c.speed;
    const p = c.g.position, q = c.epave.g.position, d = Math.hypot(p.x - q.x, p.z - q.z), loin = c.dmin != null && d > c.dmin + 0.004; c.dmin = Math.min(c.dmin ?? 9, d);
    if (d < 0.13 || (loin && d < 0.8) || (c.file && d < 0.6)) { c.fait = true; c.arret = 9; return 0; }
    return Math.min(c.speed, 0.25 + d * 1.6);
  }
  /** Les gyrophares des secours, bleus, qui clignotent. */
  gyrophares(t) {
    const l = this.cars.filter(c => c.urgence); if (!l.length && !this.gyros?.count) return;
    const G = this.gyros ||= (() => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), 16); m.frustumCulled = false; this.e.scene.add(m); return m; })(), M = new THREE.Matrix4(), C = new THREE.Color();
    G.count = Math.min(16, l.length); l.slice(0, 16).forEach((c, i) => { const p = c.g.position; G.setMatrixAt(i, M.makeTranslation(p.x, p.y + 0.029, p.z)); G.setColorAt(i, C.setHex(Math.sin(t * 13 + i * 2) > 0 ? 0x4a8aff : 0x10204a).multiplyScalar(Math.sin(t * 13 + i * 2) > 0 ? 2.2 : 1)); });
    G.instanceMatrix.needsUpdate = true; if (G.instanceColor) G.instanceColor.needsUpdate = true;
  }
  /** La voiture accidentée : un vol court, puis l'épave fume au bord de la voie ; au bout de douze secondes (ou quand les secours sont repartis) elle est enlevée, et la voiture repart d'une autre route. */
  accidenter(c, dt) {
    const k = c.choc, g = c.g, P = this.e.particles; k.t += dt;
    if (k.t < 0.6) { g.position.x += k.vx * dt; g.position.z += k.vz * dt; g.position.y = k.sol + Math.sin(k.t / 0.6 * Math.PI) * 0.07; g.rotation.set(0, g.rotation.y + k.tour * dt, k.t / 0.6 * 1.5, 'YXZ'); }
    else { g.position.y = k.sol + 0.006; if (P && Math.random() < dt * 14) P.emit('exhaust', g.position.x, g.position.y + 0.02, g.position.z, 0, 0.09, 0); if (P && k.t < 2 && Math.random() < dt * 40) P.emit('soudure', g.position.x, g.position.y + 0.01, g.position.z, 0, 0.1, 0); }
    if (k.secours?.length ? k.secours.every(v => (v.fait && !(v.arret > 0)) || !this.cars.includes(v)) || k.t > 60 : k.t > 12) { c.choc = null; c.sa = null; if (!c.ligne) this.ailleurs(c); }
    g.updateMatrix(); const ls = g.userData.lots; for (let j = 0; j < ls.length; j++) ls[j].m.setMatrixAt(ls[j].n++, g.matrix);
  }

  /** Le tram tr s'arrête-t-il là : devant un passage à niveau fermé, ou un moment à chacune de ses stations (style de routes 'avenues') ? */
  tramAttend(tr, dt) {
    const R = this.e.roads; if (R?.style !== 'avenues') return false;
    const u = tr.u * tr.L, tete = tr.dir > 0 ? u : u - tr.long, avance = tr.speed * dt;
    for (const [N, s] of R.passages ? croisees(R.passages, tr) : []) { const d = (s - tete) * tr.dir; if ((N.clos || N.ferme > 0.3) && d > N.d && d < N.d + 0.16) return true; }
    if (this.gene(tr, tete, dt)) return true;
    if (tr.arrets?.curve !== tr.curve) { // ses stations : [distance depuis le début de la ligne]
      const pts = tr.curve.getSpacedPoints(Math.ceil(tr.L / 0.04)), l = []; for (const c of tr.line?.cells || []) { const S = R.traces.get(c)?.station; if (!S) continue; let d = 0.06, s = -1; pts.forEach((p, i) => { const q = Math.hypot(p.x - S[0], p.z - S[1]); if (q < d) { d = q; s = i / (pts.length - 1) * tr.L; } }); if (s >= 0) l.push(s); }
      tr.arrets = { curve: tr.curve, l };
    }
    const milieu = u - tr.long / 2; for (const s of tr.arrets.l) if ((s - milieu) * tr.dir > 0 && (s - milieu) * tr.dir <= avance) { tr.wait = 2; tr.u += (s - milieu + tr.dir * 1e-3) / tr.L; return true; }
    return false;
  }

  /** Le tram tr doit-il laisser la place à un autre : une voie unique (le quai d'une station, un bout de ligne) déjà prise, ou une rame juste devant lui, sur sa voie ? */
  gene(tr, tete, dt) {
    if (tr.unique?.curve !== tr.curve) { // ses voies uniques : [début, fin, la case]
      const l = [], n = Math.ceil(tr.L / 0.03); let z = null;
      for (let i = 0; i <= n; i++) { const u = i / n; if ((tr.line?.ecart?.(u) || 0) < 0.012) { const p = tr.curve.getPointAt(u); if (!z) l.push(z = [u * tr.L, 0, this.e.grid.at(p.x, p.z)]); z[1] = u * tr.L; } else z = null; }
      tr.unique = { curve: tr.curve, l };
    }
    const occupe = (o, c) => o.unique && o.unique.l.some(([a, b, k]) => k === c && o.u * o.L > a && o.u * o.L - o.long < b), trams = this.trains.filter(o => o !== tr && o.genre === 'tram');
    let bloque = false;
    for (const [a, b, c] of tr.unique.l) { const d = tr.dir > 0 ? a - tete : tete - b; if (d > -0.02 && d < 0.1 && trams.some(o => occupe(o, c))) bloque = true; }
    if (!bloque) { const g = tr.parts[tr.dir > 0 ? 0 : tr.parts.length - 1], x = g.position.x, z = g.position.z, dx = Math.sin(g.rotation.y) * tr.dir, dz = Math.cos(g.rotation.y) * tr.dir;
      for (const o of trams) for (const h of o.parts) { const ax = (h.position.x - x) * dx + (h.position.z - z) * dz; if (ax > 0.02 && ax < 0.2 && Math.abs((h.position.x - x) * dz - (h.position.z - z) * dx) < 0.034) bloque = true; } }
    tr.patience = bloque ? (tr.patience || 0) + dt : 0; if (tr.patience > 15) { tr.force = 2; tr.patience = 0; } if (tr.force > 0) { tr.force -= dt; return false; } // (deux rames qui s'attendent : l'une finit par passer)
    return bloque;
  }

  /** Une voiture en style 'avenues' : le chemin entier de chaque case (Avenues.trajet), d'une voisine à l'autre ; c.c : sa case, c.d : où elle en est. */
  rouler(c, dt, charge) {
    const R = this.e.roads;
    if (c.sa !== R.traces || !c.c) { // (routes redessinées : elle reprend au milieu de sa case)
      const f = c.ch ? c.d / c.ch.L : c.t; c.sa = R.traces; if ((c.c || c.a).pieton && !c.ligne) this.ailleurs(c); if (!c.c) { c.c = c.a; c.p = null; c.n = c.b; } if (c.p && !c.ligne && !this.passe(c.p, c.c)) c.p = null; /* (avant suivante : sans autre issue, elle y retournerait) */ if (!(c.c.road || c.c.building) || (c.n && !c.ligne && !this.passe(c.c, c.n))) c.n = this.suivante(c, charge); // (un bus suit sa ligne, même là où les voitures ne passent pas)
      c.ch = this.chemin(c.c, c.p, c.n); c.d = f * c.ch.L; c.file = null;
    }
    let v = c.urgence ? this.intervenir(c, dt) : c.speed / (1 + charge(c.c));
    if (c.fuite && c.c === c.ligne.at(-1)) c.parti = true;
    for (const [ligne, voie, N, cote] of c.ch.arrets || []) { // un passage à niveau fermé : elle s'arrête à la ligne, ou derrière celles qui attendent
      const clos = N.clos || N.ferme > 0.3, F = N.files[cote];
      if (c.file === N && !clos) { const i = F.indexOf(c); c.repart = (c.repart ?? i * 0.35) - dt; if (c.repart <= 0) { F.splice(i, 1); c.file = null; c.repart = null; } else v = 0; continue; } // (elles repartent l'une après l'autre)
      if (!clos || c.d > voie) continue; if (c.d > ligne + 0.01 && !c.file) { v = Math.max(v, 0.7); continue; } // (déjà engagée : elle dégage, même dans un bouchon)
      const reste = ligne - (c.file ? F.indexOf(c) : F.length) * 0.075 - c.d; if (reste < 0.02) { if (!c.file) { c.file = N; F.push(c); } v = 0; } else if (reste < 0.15) v *= 0.45;
    }
    c.d += v * dt;
    while (c.d >= c.ch.L) { c.d -= c.ch.L; const p = c.c; c.c = c.n; c.p = p; c.n = this.suivante(c, charge); c.ch = this.chemin(c.c, c.p, c.n); }
    const { P, s } = c.ch; let i = 1; while (i < s.length - 1 && s[i] < c.d) i++; const a = P[i - 1], b = P[i], l = s[i] - s[i - 1] || 1, u = (c.d - s[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    c.g.position.set(a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u + YAUTO, a[1] + (b[1] - a[1]) * u); c.g.rotation.set(-Math.atan2(b[2] - a[2], l), Math.atan2(dx, dz), 0, 'YXZ');
    this.inscrire(c, demiLargeurRoute() / 0.105, c.c, dt);
  }
  /** Écrit la voiture c dans ses lots, à l'échelle k ; un camion là où la règle l'interdit s'efface (et revient) en une seconde. */
  inscrire(c, k, cell, dt) {
    if (c.camion) { const r = this.camions?.get(cell.i), voulu = r === 2 || (r === 1 && this.jour) ? 0 : 1; c.vu = c.vu == null ? voulu : Math.max(0, Math.min(1, c.vu + (voulu ? dt : -dt))); if (!c.vu) return; k *= c.vu; }
    c.g.scale.setScalar(k * (c.g.userData.base || 1)); c.g.updateMatrix(); const ls = c.g.userData.lots; for (let j = 0; j < ls.length; j++) ls[j].m.setMatrixAt(ls[j].n++, c.g.matrix); // (pas de for…of : son itérateur est alloué à chaque voiture)
  }
  /** La voiture c repart d'une autre route, au hasard (son accident est fini, ou sa rue est devenue piétonne). */
  ailleurs(c) {
    const l = [...this.e.roads.traces.keys()].filter(r => r !== c.c && !r.pieton); if (!l.length) return;
    c.a = l[Math.floor(Math.random() * l.length)]; c.b = c.a.n.find(v => v && this.passe(c.a, v)) || c.a; c.c = null; c.ch = null; c.t = 0;
  }
  /** La case où va la voiture c après c.c (le bus : sa ligne ; les autres : plutôt vers les routes chargées, sans faire demi-tour si elle peut). */
  suivante(c, charge) {
    if (c.ligne) { const i = c.ligne.indexOf(c.c); if (i >= 0) { const k = i + c.dir; if (!c.ligne[k]) c.dir = -c.dir; return c.ligne[i + c.dir] || c.c; } }
    if (c.p && c.c.building && this.e.modeles?.impasse?.(c.c.building)) return c.p; // (une petite place au bout de l'accès : demi-tour)
    const nbs = c.c.n.filter(x => this.passe(c.c, x)), fwd = nbs.filter(x => x !== c.p), L = fwd.length ? fwd : nbs; let r = Math.random() * L.reduce((s, x) => s + 0.25 + charge(x), 0); return L.find(x => (r -= 0.25 + charge(x)) < 0) || L[0] || c.p || c.c;
  }
  /** Une voiture va-t-elle de a à b en style 'avenues' ? (pas de rue vers un quartier par le lit de son fleuve, ni de voiture sur les sentiers d'une réserve naturelle ou dans une rue piétonne, sauf les secours) */
  passe(a, b, secours = false) { if (!secours && (a.pieton || b.pieton)) return false; const T = this.e.roads.traces, M = this.e.modeles; if (M?.impasse && a.building && b.building && M.impasse(a.building) && M.impasse(b.building)) return false; if (b.building && CATALOG[b.building.type]?.quartier === 'reserve') return false; const ok = (r, v) => !r.road || !!T.get(r)?.att.has(r.n.indexOf(v)); return voie(a, b) && ok(a, b) && ok(b, a); }
  /** Le chemin dans la case c, de a (null : du milieu) à b : { P : [x, z, y]…, s, L }. */
  chemin(c, a, b) {
    const T = c.road && b !== c && trajet(this.e.roads, c, a, b); if (T) return T;
    const V = c.building && (a || b) !== c && this.e.modeles?.viaduc?.(c, a || b); if (V) return this.surViaduc(V, a, b);
    const M = c.building && this.e.modeles, q = M?.place && a === b && a ? M.place(c, a) : null; if (q) return this.demiTour(c, a, q);
    const W = demiLargeurRoute(), y = c.h + 0.026 - YAUTO, tour = M?.traversee && a && b && a !== b && M.traversee(c, a, b), va = (P, v) => P && Math.hypot(P.at(-1)[0] - (c.x + v.x) / 2, P.at(-1)[1] - (c.z + v.z) / 2) < 0.3 && P, /* (un quartier sans rue de ce côté : tout droit, pas jusqu'à la rue d'un autre) */ vers = (v) => (v && v !== c && va(this.rueVers(c, v), v)) || [[c.x, c.z], [(c.x + (v || c).x) / 2, (c.z + (v || c).z) / 2]], A = a ? vers(a) : [], B = vers(b), n = A.findIndex((p, i) => !B[i] || Math.hypot(p[0] - B[i][0], p[1] - B[i][1]) > 1e-3), tronc = a !== b && n > 1 ? n - 1 : 0, /* (deux rues qui partent ensemble le long d'un anneau : jusqu'à leur séparation) */ pts = (tour || [...A.slice(tronc).reverse(), ...B.slice(tronc)]).filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 1e-3);
    if (pts.length < 2) pts.push([pts[0][0] + 0.01, pts[0][1]]);
    const P = pts.map((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [p[0] - (r[1] - q[1]) / l * W / 2, p[1] + (r[0] - q[0]) / l * W / 2, y]; });
    if (M) for (const [v, i, j] of [[b, P.length - 1, P.length - 2], [a, 0, 1]]) if (v && v !== c && v.h > c.h + 0.01) { // (le sol monte vers un voisin plus haut : voir raccords.js)
      const d = (p) => ((p[0] - c.x) * (v.x - c.x) + (p[1] - c.z) * (v.z - c.z)) / Math.hypot(v.x - c.x, v.z - c.z), A = P[j], B = P[i], u = (debutPente(c) - 0.005 - d(A)) / (d(B) - d(A)); B[2] += v.h - c.h; if (u > 0.05 && u < 0.95) P.splice(Math.max(i, j), 0, [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, y]);
    }
    return this.mesure(P);
  }
  /** D'un bout à l'autre du viaduc par sa route V (vue de a, ou de b sans a), sur la voie de droite ; sans a, depuis le milieu ; de a à a (le terminus d'un bus), demi-tour au milieu. */
  surViaduc(V, a, b) {
    const o = demiLargeurRoute() / 2, droite = (L) => L.map((p, i) => { const q = L[Math.max(0, i - 1)], r = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [p[0] - (r[1] - q[1]) / l * o, p[1] + (r[0] - q[0]) / l * o, p[2] + 0.002 - YAUTO]; }), m = V.length >> 1;
    if (!a) return this.mesure(droite(V.slice(0, m + 1).reverse())); return this.mesure(a === b ? [...droite(V.slice(0, m + 1)), ...droite(V.slice(0, m + 1).reverse())] : droite(V));
  }
  mesure(P) { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, s, L: Math.max(0.02, s.at(-1)) }; }
  /** Entrer dans la case c depuis v, tourner autour de la petite place au bout de l'accès (à r du centre, en décrivant un rond de rayon R) et ressortir. */
  demiTour(c, v, [r, R]) {
    const l = Math.hypot(v.x - c.x, v.z - c.z), nx = (v.x - c.x) / l, nz = (v.z - c.z) / l, o = demiLargeurRoute() / 2, y = c.h + 0.03 - YAUTO, bord = v.road ? Math.max(v.h, c.h) + 0.0165 - YAUTO : Math.max(v.h, c.h) + 0.031 - YAUTO;
    const m = R > 0.1 ? [[R + o, -o, y], ...Array.from({ length: 6 }, (_, i) => { const a = (i + 0.5) * Math.PI / 3, q = (R + o) * 1.1547; return [Math.cos(a) * q, -Math.sin(a) * q, y]; }), [R + o, o, y]] /* (la rue autour d'une place centrale) */ : Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.25 + i * 1.5 / 8); return [r + Math.cos(a) * R, -Math.sin(a) * R, y]; });
    return this.mesure([[0.88, -o, bord], [0.806, -o, y], ...m, [0.806, o, y], [0.88, o, bord]].filter(([d], i, L) => i === 0 || i === L.length - 1 || d < 0.83).flatMap((p, i, L) => { const q = L[i - 1]; if (!q) return [p]; const n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.1); return Array.from({ length: n }, (_, j) => p.map((x, k) => q[k] + (x - q[k]) * (j + 1) / n)); }).map(([d, w, h]) => [c.x + nx * d - nz * w, c.z + nz * d + nx * w, h]));
  }

  update(dt, t) {
    this.e.roads?.suivreVoies?.(); // (avant Liaisons, qui lit le tracé des routes)
    this.e.rails?.cablerVues?.(); this.e.trams?.cablerVues?.();
    // Trains : aller-retour avec arrêt en gare
    for (const tr of this.trains) {
      const E = ECART * (tr.k || 1), u0 = Math.min(0.5, (tr.parts.length - 1) * E / tr.L); // (la tête parcourt [u0, 1] : la rame entière reste sur la voie)
      if (tr.wait > 0) tr.wait -= dt;
      else if (!(tr.genre === 'tram' && this.tramAttend(tr, dt))) {
        tr.u += tr.dir * tr.speed * dt / tr.L;
        if (tr.u > 1 || tr.u < u0) { tr.u = Math.min(1, Math.max(u0, tr.u)); tr.dir *= -1; tr.wait = 3; if (tr.machine) { tr.u += tr.dir * E / tr.L; tr.wait = tr.tour = TOUR; } }
      }
      const n = tr.parts.length, w = 1 - (tr.tour = Math.max(0, tr.tour - dt)) / TOUR, dep = Math.min(1, w * 4, (1 - w) * 4), sens = tr.dir > 0; // (au terminus, la locomotive se retourne et double ses voitures par la voie d'à côté, pour repartir en tête)
      for (let i = 0; i < tr.parts.length; i++) {
        const loco = tr.machine && !i, rang = !tr.machine ? i : i ? i - !sens : sens ? n * (1 - doux(w)) : -1 + n * doux(w), uu = Math.min(1, Math.max(0, tr.u - rang * E / tr.L));
        tr.curve.getPointAt(uu, _p); tr.curve.getTangentAt(uu, _t);
        if (tr.line?.ecart) { const f = tr.line.ecart(uu) * tr.dir, l = Math.hypot(_t.x, _t.z) || 1; _p.x -= _t.z / l * f; _p.z += _t.x / l * f; } // (au milieu d'une avenue : la voie de droite)
        tr.parts[i].position.copy(_p);
        if (loco && dep > 0) { const l = Math.hypot(_t.x, _t.z) || 1; _p.x += _t.z / l * VOISINE * dep; _p.z -= _t.x / l * VOISINE * dep; tr.parts[i].position.copy(_p); }
        tr.parts[i].rotation.set(0, Math.atan2(_t.x, _t.z) + (loco ? Math.PI * (sens ? 1 - Math.min(1, w * 4) : Math.min(1, w * 4)) : 0), 0);
      }
      // Fumée d'échappement de la locomotive (plus dense au démarrage)
      const P = this.e.particles;
      if (P && tr.fumee) {
        tr.smk = (tr.smk || 0) + dt * (tr.wait > 0 ? 1.5 : 6);
        if (tr.smk >= 1) {
          tr.smk = 0;
          const loco = tr.parts[0]; loco.updateMatrixWorld();
          const v = (tr.genre === 'vapeur' ? _p.set(0, 0.28, 0.17) : _p.set(0, 0.2, 0)).applyMatrix4(loco.matrixWorld); // (la cheminée de la locomotive à vapeur est à l'avant)
          P.emit('exhaust', v.x, v.y, v.z, 0, 0.05, 0);
        }
      }
    }
    const avenues = this.e.roads?.style === 'avenues'; if (avenues) this.e.roads.passages?.update(dt, t, this.trains);
    // Camionnettes : de cellule en cellule sur le réseau routier
    const charge = (x) => this.charge?.get(x.i) || 0;
    const h = this.e.ambiance?.hour ?? 12; this.jour = h > 6 && h < 21;
    for (const L of this.lots.values()) L.n = 0;
    for (const c of this.cars) {
      if (avenues) { if (c.choc) this.accidenter(c, dt); else { this.rouler(c, dt, charge); if (c.c.road && c.ch.arrets?.length && !c.file && !c.urgence && c.vu !== 0) this.heurter(c); } continue; }
      c.t += dt * c.speed / 1.73 / (1 + charge(c.t < 0.5 ? c.a : c.b)); // (bouchons : jusqu'à trois fois plus lent)
      if (c.t >= 1) {
        c.t -= 1;
        const prev = c.b;
        if (c.ligne) { if (!c.ligne[c.k + c.dir]) c.dir = -c.dir; c.k += c.dir; c.b = c.ligne[c.k]; } // (le bus suit sa ligne, demi-tour aux terminus)
        else {
          const nbs = c.b.n.filter(x => voie(c.b, x)), fwd = nbs.filter(x => x !== c.a), L = fwd.length ? fwd : nbs; // (y compris à travers les quartiers)
          let r = Math.random() * L.reduce((s, x) => s + 0.25 + charge(x), 0); c.b = L.find(x => (r -= 0.25 + charge(x)) < 0) || L[0] || c.a; // (plutôt vers les routes chargées)
        }
        c.a = prev;
      }
      if (c.sa !== c.a || c.sb !== c.b) { c.sa = c.a; c.sb = c.b; c.pa = this.rueVers(c.a, c.b); c.pb = this.rueVers(c.b, c.a); } // les rues des quartiers traversés
      const ici = c.t < 0.5 ? c.a : c.b, q = !ici.road && !!ici.building, W = demiLargeurRoute(), k = W / 0.105; // à la mesure des voies (routes et rues des quartiers ont la même) : la largeur d'une camionnette (0,094) tient dans 90 % de sa voie
      // dans un quartier : du carrefour au bord par sa rue (en sortant), du bord au carrefour (en entrant) ; sinon de centre à centre
      let x, z, mx = c.b.x - c.a.x, mz = c.b.z - c.a.z;
      if (c.t < 0.5 && c.pa) { suivre(c.pa, c.t * 2); x = S[0]; z = S[1]; mx = S[2]; mz = S[3]; }
      else if (c.t >= 0.5 && c.pb) { suivre(c.pb, (1 - c.t) * 2); x = S[0]; z = S[1]; mx = -S[2]; mz = -S[3]; }
      else { x = c.a.x + mx * c.t; z = c.a.z + mz * c.t; }
      const L = Math.sqrt(mx * mx + mz * mz) || 1; // (Math.hypot alloue à chaque appel)
      const o = W / 2; c.g.position.set(x - mz / L * o, ici.h + (q ? 0.026 : 0.016), z + mx / L * o); // conduite à droite, au milieu de sa voie
      c.g.rotation.y = Math.atan2(mx, mz);
      this.inscrire(c, k, ici, dt);
    }
    if (this.cars.some(c => c.parti)) this.cars = this.cars.filter(c => !c.parti || void c.g.userData.lots.forEach(L => L.k--)); this.gyrophares(t);
    for (const L of this.lots.values()) { L.m.count = L.n; L.m.visible = L.n > 0; L.m.instanceMatrix.needsUpdate = true; if (L.n) L.m.computeBoundingSphere(); } // (sphère refaite : hors champ, un lot n'est pas dessiné)
    // Cargos : aller-retour sur leur route maritime
    for (const s of this.ships) {
      s.u += s.dir * s.speed * dt / s.L;
      if (s.u > 1 || s.u < 0) { s.u = Math.min(1, Math.max(0, s.u)); s.dir *= -1; }
      const p = s.curve.getPointAt(s.u, _p), tg = s.curve.getTangentAt(s.u, _t);
      s.g.position.set(p.x, (this.e.waterLevel || 0) + Math.sin(t * 1.2 + s.L) * 0.015, p.z);
      s.g.rotation.set(Math.sin(t * 0.9) * 0.02, Math.atan2(tg.x, tg.z) + (s.dir < 0 ? Math.PI : 0), 0);
      // Sillage : écume derrière la poupe, qui s'écarte en V
      const P = this.e.particles;
      if (P && s.u > 0.001 && s.u < 0.999) {
        const hx = tg.x * s.dir, hz = tg.z * s.dir, lvl = (this.e.waterLevel || 0) + 0.02;
        for (let side = -1; side <= 1; side += 2) P.emit('foam', p.x - hx * 0.75 + hz * 0.12 * side, lvl, p.z - hz * 0.75 - hx * 0.12 * side, -hx * 0.15 + hz * 0.18 * side, 0, -hz * 0.15 - hx * 0.18 * side);
      }
    }
    // Voiliers : petites boucles
    for (const b of this.boats) {
      b.a += dt * b.speed;
      b.g.position.set(b.cx + Math.cos(b.a) * b.r, (this.e.waterLevel || 0) + Math.sin(t * 1.7 + b.cx) * 0.02, b.cz + Math.sin(b.a) * b.r);
      b.g.rotation.set(0, -b.a, Math.sin(t * 1.3 + b.cz) * 0.06 - 0.08);
      if (this.e.particles && Math.random() < 0.35) this.e.particles.emit('foam', b.g.position.x + Math.sin(b.a) * 0.18, (this.e.waterLevel || 0) + 0.02, b.g.position.z - Math.cos(b.a) * 0.18);
    }
    // Montgolfières : dérivent avec le vent et flottent doucement
    const W = this.e.weather?.s, E = this.e.grid?.extent || 50;
    const wind = W ? W.wind : 0.4, wa = W ? W.windDir : 0.6;
    for (const b of this.balloons) {
      b.x += Math.cos(wa) * (0.1 + wind * 0.5) * dt; b.z += Math.sin(wa) * (0.1 + wind * 0.5) * dt;
      if (b.x > E) b.x -= 2 * E; if (b.x < -E) b.x += 2 * E; if (b.z > E) b.z -= 2 * E; if (b.z < -E) b.z += 2 * E;
      b.g.position.set(b.x, b.y + Math.sin(t * 0.6 + b.ph) * 0.3, b.z);
      b.g.rotation.y = t * 0.05 + b.ph;
      // Brûleur : flamme par intermittence
      b.burn = (b.burn ?? Math.random() * 6) - dt;
      if (b.burn < 0) { if (b.burn < -0.8) b.burn = 3 + Math.random() * 6; else if (this.e.particles && Math.random() < 0.6) this.e.particles.emit('fire', b.g.position.x, b.g.position.y + 0.22, b.g.position.z, 0, 1.4, 0); }
    }
  }
}

/** Point et direction à la fraction s (0 → 1) de la polyligne pl, dans S : [x, z, dx, dz] (réutilisé : appelé par voiture et par image). */
function suivre(pl, s) {
  let L = 0;
  for (let i = 0; i < pl.length - 1; i++) L += lg(pl, i);
  let d = Math.max(0, Math.min(1, s)) * L, i = 0, l = lg(pl, 0);
  while (i < pl.length - 2 && d > l) { d -= l; l = lg(pl, ++i); }
  const x0 = pl[i][0], z0 = pl[i][1], x1 = pl[i + 1][0], z1 = pl[i + 1][1], u = l ? d / l : 0;
  S[0] = x0 + (x1 - x0) * u; S[1] = z0 + (z1 - z0) * u; S[2] = x1 - x0; S[3] = z1 - z0;
}
const lg = (pl, i) => { const dx = pl[i + 1][0] - pl[i][0], dz = pl[i + 1][1] - pl[i][1]; return Math.sqrt(dx * dx + dz * dz); }; // (Math.hypot alloue à chaque appel)

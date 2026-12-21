// ─────────────────────────────────────────────────────────────
//  Véhicules animés : trains et trams sur rails, camionnettes et bus sur les routes,
//  cargos et voiliers sur l'eau, montgolfières portées par le vent.
// ─────────────────────────────────────────────────────────────
import { voie, demiLargeurRoute } from './Buildings.js';
import * as THREE from '../three/three.module.js';
import { vehicleGeo } from './models.js';
import { makeRng } from './noise.js';
import { GLTFLoader } from '../three/examples/jsm/loaders/GLTFLoader.js';

// ── Les rames Kenney (train-kit, CC0 : assets/kenney/train-kit, recopiées dans lib/assets par outils/lib.mjs) ──
/** Les modèles d'une rame : voyageurs (motrice, voitures, motrice arrière) ou fret (diesel, wagons). */
export const RAMES = { voyageurs: ['train-electric-city-a', 'train-electric-city-b', 'train-electric-city-c'], fret: ['train-diesel-a', 'train-carriage-container-red', 'train-carriage-tank', 'train-carriage-container-blue', 'train-carriage-box'] };
const LONGUEUR = 0.22, ECART = 0.235, MINCE = 0.75; // la longueur d'une voiture à l'échelle des routes et des quartiers, l'écart entre deux voitures, la largeur gardée (les rames du kit sont trapues)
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

export class Vehicles {
  constructor(engine, bodyMat, winMat) {
    this.e = engine;
    this.bodyMat = bodyMat?.userData.plain || bodyMat; this.winMat = winMat; // (sans les motifs des bâtiments : ils glisseraient sur les carrosseries)
    this.group = new THREE.Group(); this.group.name = 'vehicles';
    engine.scene.add(this.group);
    this.charge = null; // la circulation, posée par le jeu : Map (indice de case → 0 vide … 2 bouchée) ; les voitures y vont plus et y roulent moins vite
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
   *  le modèle dessiné en attendant (et hors navigateur). Il repart dans l'autre sens sans faire demi-tour (une motrice à chaque bout).
   *  Genre 'tram' : la rame voyageurs à moitié taille, plus lente, pour la voie fine des trams (Rails, opts.tram).
   *  Genre 'vapeur' : la locomotive à vapeur et les voitures des débuts du chemin de fer (1816 et après), dessinées, qui fument. */
  addTrain(line, wagons = 4, genre = 'voyageurs') {
    const R = RAMES[genre] || RAMES.voyageurs, noms = genre === 'fret' ? [R[0], ...Array.from({ length: wagons }, (_, i) => R[1 + i % (R.length - 1)])] : [R[0], ...Array(Math.max(0, wagons - 1)).fill(R[1]), R[2]];
    const k = genre === 'tram' ? 0.5 : 1, vap = genre === 'vapeur', parts = noms.map((_, i) => this.mesh(vap ? (i ? 'voiture' : 'vapeur') : i ? 'wagon' : 'loco', i ? i : undefined)); for (const g of parts) g.scale.setScalar(0.42 * k); // (le modèle dessiné, à l'échelle des rames)
    const L = line.curve.getLength(), tr = { curve: line.curve, L, u: 0.3, dir: 1, speed: k * (vap ? 0.7 : 1.1), parts, wait: 0, fumee: genre !== 'tram', k };
    this.trains.push(tr);
    if (vap) return tr; // (pas de rame du kit : elles sont modernes)
    chargerRames().then(G => {
      if (!this.trains.includes(tr)) return;
      parts.forEach((g, i) => { g.scale.setScalar(k); for (const o of [...g.children]) g.remove(o); const b = new THREE.Mesh(G[noms[i]], this.bodyMat); b.castShadow = true; b.receiveShadow = true; g.add(b); });
      tr.fumee = genre === 'fret'; // (une rame électrique ne fume pas ; le diesel, un peu)
    }).catch(() => {});
    return tr;
  }

  /** n véhicules sur les routes (plutôt les chargées, voir charge) ; modele(i) : une géométrie à la place de la camionnette (un véhicule d'époque), mise à sa longueur. */
  addCars(n, rng, modele) {
    const roads = this.e.grid.cells.filter(c => c.road), w = c => 0.25 + (this.charge?.get(c.i) || 0), tot = roads.reduce((s, c) => s + w(c), 0);
    if (roads.length < 2) return;
    for (let i = 0; i < n; i++) {
      let r = rng() * tot; const a = this.charge ? roads.find(c => (r -= w(c)) < 0) || roads[0] : rng.pick(roads);
      const nbs = a.n.filter(x => voie(a, x));
      if (!nbs.length) continue;
      this.cars.push({ a, b: rng.pick(nbs), t: rng(), speed: (0.7 + rng() * 0.5) * (modele ? 0.6 : 1), g: modele ? this.meshGeo(modele(i)) : this.voiture(this.variante('van', i)) }); // (attelages : plus lents)
    }
  }

  /** Les bus : un par trajet (les cases de sa ligne, de quartier en quartier par les routes), en aller-retour ; remplace les précédents. */
  setBus(lignes) {
    this.cars = this.cars.filter(c => !c.ligne || void c.g.userData.lots.forEach(L => L.k--));
    for (const cells of lignes) if (cells.length > 1) this.cars.push({ a: cells[0], b: cells[1], k: 1, dir: 1, ligne: cells, t: Math.random(), speed: 0.55, g: this.voiture(this.variante('bus', this.cars.length)) });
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

  update(dt, t) {
    // Trains : aller-retour avec arrêt en gare
    for (const tr of this.trains) {
      const E = ECART * (tr.k || 1), u0 = Math.min(0.5, (tr.parts.length - 1) * E / tr.L); // (la tête parcourt [u0, 1] : la rame entière reste sur la voie)
      if (tr.wait > 0) tr.wait -= dt;
      else {
        tr.u += tr.dir * tr.speed * dt / tr.L;
        if (tr.u > 1 || tr.u < u0) { tr.u = Math.min(1, Math.max(u0, tr.u)); tr.dir *= -1; tr.wait = 3; }
      }
      for (let i = 0; i < tr.parts.length; i++) {
        const uu = Math.min(1, Math.max(0, tr.u - i * E / tr.L));
        tr.curve.getPointAt(uu, _p); tr.curve.getTangentAt(uu, _t);
        tr.parts[i].position.copy(_p);
        tr.parts[i].rotation.set(0, Math.atan2(_t.x, _t.z), 0);
      }
      // Fumée d'échappement de la locomotive (plus dense au démarrage)
      const P = this.e.particles;
      if (P && tr.fumee) {
        tr.smk = (tr.smk || 0) + dt * (tr.wait > 0 ? 1.5 : 6);
        if (tr.smk >= 1) {
          tr.smk = 0;
          const loco = tr.parts[0]; loco.updateMatrixWorld();
          const v = _p.set(0, 0.2, 0).applyMatrix4(loco.matrixWorld);
          P.emit('exhaust', v.x, v.y, v.z, 0, 0.05, 0);
        }
      }
    }
    // Camionnettes : de cellule en cellule sur le réseau routier
    const charge = (x) => this.charge?.get(x.i) || 0;
    for (const L of this.lots.values()) L.n = 0;
    for (const c of this.cars) {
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
      c.g.scale.setScalar(k * (c.g.userData.base || 1));
      c.g.updateMatrix();
      const ls = c.g.userData.lots; for (let j = 0; j < ls.length; j++) ls[j].m.setMatrixAt(ls[j].n++, c.g.matrix); // (pas de for…of : son itérateur est alloué à chaque voiture)
    }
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

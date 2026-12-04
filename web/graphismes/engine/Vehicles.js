// ─────────────────────────────────────────────────────────────
//  Véhicules animés : trains sur rails, camionnettes sur les routes,
//  cargos et voiliers sur l'eau, montgolfières portées par le vent.
// ─────────────────────────────────────────────────────────────
import { voie } from './Buildings.js';
import * as THREE from '../three/three.module.js';
import { vehicleGeo } from './models.js';
import { makeRng } from './noise.js';

export class Vehicles {
  constructor(engine, bodyMat, winMat) {
    this.e = engine;
    this.bodyMat = bodyMat; this.winMat = winMat;
    this.group = new THREE.Group(); this.group.name = 'vehicles';
    engine.scene.add(this.group);
    this.geos = {};
    for (const k of ['loco', 'wagon', 'van', 'cargo', 'voilier', 'ballon']) this.geos[k] = vehicleGeo(k);
    this.clear();
  }

  clear() {
    for (const o of [...this.group.children]) this.group.remove(o);
    this.trains = []; this.cars = []; this.ships = []; this.boats = []; this.balloons = [];
  }

  mesh(kind, rngSeed) {
    const g = new THREE.Group();
    const geo = rngSeed != null ? vehicleGeo(kind, makeRng(kind + rngSeed)) : this.geos[kind];
    const b = new THREE.Mesh(geo.body, this.bodyMat); b.castShadow = true; b.receiveShadow = true; g.add(b);
    if (geo.win) g.add(new THREE.Mesh(geo.win, this.winMat));
    this.group.add(g);
    return g;
  }

  addTrain(line, wagons = 4) {
    const parts = [this.mesh('loco')];
    for (let i = 0; i < wagons; i++) parts.push(this.mesh('wagon', i));
    const L = line.curve.getLength();
    this.trains.push({ curve: line.curve, L, u: 0.3, dir: 1, speed: 1.1, parts, wait: 0 });
  }

  /** n véhicules sur les routes ; modele(i) : une géométrie à la place de la camionnette (un véhicule d'époque), mise à sa longueur. */
  addCars(n, rng, modele) {
    const roads = this.e.grid.cells.filter(c => c.road);
    if (roads.length < 2) return;
    for (let i = 0; i < n; i++) {
      const a = rng.pick(roads);
      const nbs = a.n.filter(x => voie(a, x));
      if (!nbs.length) continue;
      this.cars.push({ a, b: rng.pick(nbs), t: rng(), speed: (0.7 + rng() * 0.5) * (modele ? 0.6 : 1), g: modele ? this.meshGeo(modele(i)) : this.mesh('van', i) }); // (attelages : plus lents)
    }
  }

  meshGeo(geo) {
    const g = new THREE.Group(), b = new THREE.Mesh(geo, this.bodyMat), L = (x) => { x.computeBoundingBox(); const s = x.boundingBox; return Math.max(s.max.x - s.min.x, s.max.z - s.min.z) || 1; };
    b.castShadow = true; g.add(b); g.userData.base = L(this.geos.van.body) / L(geo); this.group.add(g);
    return g;
  }

  addShip(cells, kind = 'cargo') {
    const pts = cells.map(c => new THREE.Vector3(c.x, 0, c.z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.ships.push({ curve, L: curve.getLength(), u: Math.random(), dir: 1, speed: kind === 'cargo' ? 0.55 : 0.8, g: this.mesh(kind, this.ships.length) });
  }

  addBoat(cx, cz, r) { this.boats.push({ cx, cz, r, a: Math.random() * 6.28, speed: 0.2 + Math.random() * 0.15, g: this.mesh('voilier') }); }

  addBalloon(x, z, y) { const g = this.mesh('ballon'); g.scale.setScalar(1.6); this.balloons.push({ x, z, y, ph: Math.random() * 6.28, g }); }

  /** La rue du quartier de la case c qui mène vers sa voisine v, du carrefour au bord, en coordonnées de la carte (null hors des quartiers). */
  rueVers(c, v) {
    const it = c.building, B = this.e.buildings;
    if (c.road || !it || !B) return null;
    const rues = B.model(it.type, it.variant).rues; if (!rues) return null;
    const co = Math.cos(it.rot), si = Math.sin(it.rot), w = ([x, z]) => [c.x + x * co + z * si, c.z - x * si + z * co]; // (la rotation du quartier, comme Buildings.baseMatrix)
    const dx = v.x - c.x, dz = v.z - c.z;
    let best = null, bd = -Infinity;
    for (const r of rues) { const [ex, ez] = w(r[r.length - 1]), d = (ex - c.x) * dx + (ez - c.z) * dz; if (d > bd) { bd = d; best = r; } }
    return best.map(w);
  }

  update(dt, t) {
    // Trains : aller-retour avec arrêt en gare
    for (const tr of this.trains) {
      if (tr.wait > 0) tr.wait -= dt;
      else {
        tr.u += tr.dir * tr.speed * dt / tr.L;
        if (tr.u > 1 || tr.u < 0) { tr.u = Math.min(1, Math.max(0, tr.u)); tr.dir *= -1; tr.wait = 3; }
      }
      tr.parts.forEach((g, i) => {
        const uu = Math.min(1, Math.max(0, tr.u - tr.dir * i * 0.46 / tr.L));
        const p = tr.curve.getPointAt(uu), tg = tr.curve.getTangentAt(uu);
        g.position.copy(p);
        g.rotation.set(0, Math.atan2(tg.x, tg.z) + (tr.dir < 0 ? Math.PI : 0), 0);
      });
      // Fumée d'échappement de la locomotive (plus dense au démarrage)
      const P = this.e.particles;
      if (P) {
        tr.smk = (tr.smk || 0) + dt * (tr.wait > 0 ? 1.5 : 6);
        if (tr.smk >= 1) {
          tr.smk = 0;
          const loco = tr.parts[0]; loco.updateMatrixWorld();
          const v = new THREE.Vector3(0, 0.2, 0).applyMatrix4(loco.matrixWorld);
          P.emit('exhaust', v.x, v.y, v.z, 0, 0.05, 0);
        }
      }
    }
    // Camionnettes : de cellule en cellule sur le réseau routier
    for (const c of this.cars) {
      c.t += dt * c.speed / 1.73;
      if (c.t >= 1) {
        c.t -= 1;
        const nbs = c.b.n.filter(x => voie(c.b, x)); // (y compris à travers les quartiers)
        const fwd = nbs.filter(x => x !== c.a);
        const prev = c.b;
        c.b = (fwd.length ? fwd : nbs)[Math.floor(Math.random() * (fwd.length || nbs.length || 1))] || c.a;
        c.a = prev;
      }
      if (c.seg !== c.a.i + ':' + c.b.i) { c.seg = c.a.i + ':' + c.b.i; c.pa = this.rueVers(c.a, c.b); c.pb = this.rueVers(c.b, c.a); } // les rues des quartiers traversés
      const ici = c.t < 0.5 ? c.a : c.b, q = !ici.road && !!ici.building, k = q ? 0.45 : 1; // dans un quartier : à l'échelle des miniatures, sur sa dalle
      // dans un quartier : du carrefour au bord par sa rue (en sortant), du bord au carrefour (en entrant) ; sinon de centre à centre
      let x, z, mx = c.b.x - c.a.x, mz = c.b.z - c.a.z;
      if (c.t < 0.5 && c.pa) [x, z, mx, mz] = suivre(c.pa, c.t * 2);
      else if (c.t >= 0.5 && c.pb) { [x, z, mx, mz] = suivre(c.pb, (1 - c.t) * 2); mx = -mx; mz = -mz; }
      else { x = c.a.x + mx * c.t; z = c.a.z + mz * c.t; }
      const L = Math.hypot(mx, mz) || 1;
      c.g.position.set(x - mz / L * 0.075 * k, ici.h + (q ? 0.026 : 0.016), z + mx / L * 0.075 * k); // conduite à droite
      c.g.rotation.y = Math.atan2(mx, mz);
      c.g.scale.setScalar(k * (c.g.userData.base || 1));
    }
    // Cargos : aller-retour sur leur route maritime
    for (const s of this.ships) {
      s.u += s.dir * s.speed * dt / s.L;
      if (s.u > 1 || s.u < 0) { s.u = Math.min(1, Math.max(0, s.u)); s.dir *= -1; }
      const p = s.curve.getPointAt(s.u), tg = s.curve.getTangentAt(s.u);
      s.g.position.set(p.x, (this.e.waterLevel || 0) + Math.sin(t * 1.2 + s.L) * 0.015, p.z);
      s.g.rotation.set(Math.sin(t * 0.9) * 0.02, Math.atan2(tg.x, tg.z) + (s.dir < 0 ? Math.PI : 0), 0);
      // Sillage : écume derrière la poupe, qui s'écarte en V
      const P = this.e.particles;
      if (P && s.u > 0.001 && s.u < 0.999) {
        const hx = tg.x * s.dir, hz = tg.z * s.dir, lvl = (this.e.waterLevel || 0) + 0.02;
        for (const side of [-1, 1]) P.emit('foam', p.x - hx * 0.75 + hz * 0.12 * side, lvl, p.z - hz * 0.75 - hx * 0.12 * side, -hx * 0.15 + hz * 0.18 * side, 0, -hz * 0.15 - hx * 0.18 * side);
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

/** Point et direction à la fraction s (0 → 1) de la polyligne pl : [x, z, dx, dz]. */
function suivre(pl, s) {
  const lg = []; let L = 0;
  for (let i = 1; i < pl.length; i++) { lg.push(Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1])); L += lg[i - 1]; }
  let d = Math.max(0, Math.min(1, s)) * L, i = 0;
  while (i < lg.length - 1 && d > lg[i]) d -= lg[i++];
  const [x0, z0] = pl[i], [x1, z1] = pl[i + 1], u = lg[i] ? d / lg[i] : 0;
  return [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, x1 - x0, z1 - z0];
}

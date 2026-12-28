// ─────────────────────────────────────────────────────────────
//  Le monde vivant des époques passées, dessiné et animé par ce moteur : remparts de la capitale (une porte sur chaque route),
//  fort assiégé et son camp, flottes et scènes de marine, agents et scènes de mission, tours de défense qui tirent sur une colonne
//  d'ennemis, événements (incendie, sacre, fête, révolte, épidémie). Tout vient du kit d'Empire.js ; rien de web_engine.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CORNERS, hexDistance } from './hex.js';
import { Geo, nouveauModele as M, geoDe } from './models.js';
import { REFAITS, troupesDe, KIT } from './Empire.js';
import './Quartiers.js'; // (avant QuartiersInde.js : ces modules s'importent en rond, celui-ci doit ouvrir)
import { chhatri } from './QuartiersInde.js';
import { monter, animer, majLueurs, MAT, FEN } from './Maquette.js';
import { makeRng } from './noise.js';
import { U } from './shared.js';

const ROY = '#2f5fa8', ENNEMI = '#8a2a2a', FORTIF = { gaulois: 1, romain: 1, ancien: 2, lumieres: 3, empire: 3, industrie: 4 };
const ROLES = ['rapide', 'zone', 'lent', 'loin'], GENRES = ['fantassin', 'rapide', 'lourd', 'chef'];
const MISSIONS = ['duel', 'sabotage', 'assassinat', 'espionnage', 'apaisement', 'diplomate', 'pris', 'inciter', 'voler_tech', 'universite', 'denoncer', 'expulsion'];
const eau = c => c && c.h < 0, plat = c => c && c.h >= 0 && c.h < 0.5;

/** Les remparts des styles d'Inde et d'Orient : la couleur des murs, tour(g, x, z, rayon, hauteur). */
const MURAILLES = {
  inde: { c: 0xc06a4c, toit: 0xb8553c, tour: (g, x, z, r, h) => { g.cyl(r, r * 1.15, h, 10, 0xb05a40, { x, z }); g.cyl(r * 1.18, r, 0.014, 10, 0xe8c8a0, { x, y: h, z }); chhatri(g, x, z, h + 0.014, r * 0.62, 0xf6f1e6); } },
  ottoman: { c: 0xd2c4a4, toit: 0x8a97a4, tour: (g, x, z, r, h) => { g.cyl(r, r * 1.1, h, 12, 0xc9bb9e, { x, z }); g.cyl(r * 1.12, r, 0.014, 12, 0xe6dcc6, { x, y: h, z }); g.cone(r * 1.2, r * 1.6, 12, 0x8a97a4, { x, y: h + 0.014, z }); } },
  maghreb: { c: 0xd8a878, toit: 0x2f8a6a, tour: (g, x, z, r, h) => { g.box(r * 1.9, h, r * 1.9, 0xcc9866, { x, z }); g.box(r * 2.1, 0.012, r * 2.1, 0xe8c89c, { x, y: h, z }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(r * 0.55, 0.035, r * 0.55, 0xcc9866, { x: x + a * r * 0.7, y: h + 0.012, z: z + b * r * 0.7 }); } },
};
export class Anciens {
  constructor(engine) {
    this.e = engine; this.racine = new THREE.Group(); this.racine.name = 'anciens'; engine.scene.add(this.racine);
    this.etat = null; this.agents = []; this.tours = []; this.ennemis = []; this.vivants = []; this.montes = []; this.scenes = {}; this.t = 0; this.tir = 0;
  }
  /** Les scènes de mission que le moteur sait jouer. */
  static get MISSIONS() { return MISSIONS; }
  /** La position d'une case de l'état (une cellule de la grille). */
  static pos(c) { return { x: c.x, z: c.z }; }

  // ── Les briques
  /** Un modèle du kit, monté et posé ; il vit tout seul (pièces animées). */
  pose(m, x, y, z, ry = 0, parent = this.racine) { const g = monter(m); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); this.montes.push(g); return g; }
  /** Un acteur : une géométrie menée par f(t, dt, objet) à chaque image. */
  acteur(geo, f, parent = this.racine, lueur = false) { const o = new THREE.Mesh(geo, lueur ? FEN : MAT); o.castShadow = !lueur; parent.add(o); this.vivants.push({ o, f }); return o; }
  /** Marche le long de points [x, y, z] du monde, en boucle ou en va-et-vient, tourné dans le sens de la marche. */
  marche(pts, v, boucle = true, ph = 0) {
    const P = boucle ? [...pts, pts[0]] : pts, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const L = cum[cum.length - 1] || 1;
    return (t, dt, o) => { let s = ((t + ph) * v) % (boucle ? L : 2 * L), retour = false; if (!boucle && s > L) { s = 2 * L - s; retour = true; } let i = 1; while (i < P.length - 1 && cum[i] < s) i++;
      const a = P[i - 1], b = P[i], k = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); o.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.abs(Math.sin(t * 6)) * 0.004, a[2] + (b[2] - a[2]) * k); o.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]) + (retour ? Math.PI : 0); };
  }
  /** Une étiquette qui flotte au-dessus d'un point (effectifs d'une flotte, nom d'une scène), toujours face au regard ; opaque et dans la
   *  profondeur, pour que la mise au point de la maquette la garde nette. */
  etiquette(texte, x, y, z, couleur = ROY, parent = this.racine) {
    const k = document.createElement('canvas'), c = k.getContext('2d'); k.width = 512; k.height = 96; c.font = '600 44px system-ui, sans-serif'; const w = Math.min(500, c.measureText(texte).width + 56);
    c.fillStyle = '#1c212b'; c.beginPath(); c.roundRect((512 - w) / 2, 10, w, 76, 38); c.fill(); c.fillStyle = couleur; c.beginPath(); c.arc((512 - w) / 2 + 30, 48, 11, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texte, 256 + 12, 50, 420);
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, alphaTest: 0.5 })); o.scale.set(0.96, 0.18, 1); o.position.set(x, y, z); o.renderOrder = 5; parent.add(o); return o;
  }
  fumee(x, y, z, genre = 'smoke') { this.e.particles?.emit(genre, x, y, z); }
  vider(nom) { const S = this.scenes[nom]; if (!S) return; this.racine.remove(S.g); this.vivants = this.vivants.filter(v => !S.dans(v.o)); this.montes = this.montes.filter(g => !S.dans(g)); delete this.scenes[nom]; }
  /** Une scène nommée (marine, mission, événement) : son groupe, sa durée, ce qu'elle joue à chaque image. */
  scene(nom, duree = Infinity, joue = null) { this.vider(nom); const g = new THREE.Group(); this.racine.add(g); const S = this.scenes[nom] = { g, t: 0, duree, joue, dans: (o) => { for (let p = o; p; p = p.parent) if (p === g) return true; return false; } }; return S; }

  clear() {
    this.racine.clear(); this.etat = null; this.agents = []; this.tours = []; this.ennemis = []; this.vivants = []; this.montes = []; this.scenes = {}; this.chemin = null; this.place = null; this.large = null; this.projectiles = [];
  }

  /** Pose le monde d'une époque autour d'une capitale.
   *  o : { epoque, capitale, routes: [[cellules]], fort, mer: [cellules de mer], large: cellule de pleine mer, agents: cellule, defense: [cellules d'une route] }
   *  Rend les cellules prises par les ouvrages (fort, camp de siège, tours) : à garder libres. */
  poser(o) {
    const e = this.e, ep = this.ep = o.epoque, prises = [], T = o.capitale, K = KIT, rng = makeRng('monde:' + ep + e.grid.seed), Tr = troupesDe(ep);
    this.clear(); K.style(ep); this.large = o.large;
    const E = this.etat = { epoque: ep, villes: [{ nom: 'Capitale', case: T, fortif: FORTIF[ep] }], forts: [], sieges: [], flottes: [], sorties: [] };
    this.remparts(T, E.villes[0].fortif, o.enceinte);
    // le fort assiégé : une citadelle (un oppidum, un castrum), trois batteries ennemies autour, tentes et tranchées, les boulets qui volent
    const F = o.fort;
    if (F) {
      const cle = ep === 'gaulois' ? 'oppidum' : ep === 'romain' ? 'castrum' : 'citadelle'; this.pose(REFAITS[ep][cle](rng, 1, ROY), F.x, F.h, F.z); E.forts.push({ case: F, niveau: 3 }); this.etiquette(K.ANTIQUE() ? 'Fort assiégé · 3 engins de siège' : 'Fort assiégé · 3 batteries', F.x, F.h + 0.62, F.z, ENNEMI); /* (pas de batterie d'artillerie avant la poudre) */ E.sieges.push({ case: F, fort: true }); prises.push(F);
      const camp = e.grid.within(F, 2).filter(c => plat(c) && hexDistance(c, F) === 2 && !c.road && !c.building), bat = camp.filter((c, k) => k % Math.max(1, Math.floor(camp.length / 3)) === 0).slice(0, 3);
      for (const c of camp) { prises.push(c); const a = Math.atan2(F.x - c.x, F.z - c.z);
        if (bat.includes(c)) { this.pose(Tr.tour_zone(rng, 1, ENNEMI), c.x, c.h, c.z, a); const ph = rng() * 3; this.acteur(geoDe(g => g.ball(0.018, 0x2a2630, {}, 0)), (t, dt, ob) => { const u = ((t + ph) % 3) / 1.1; ob.visible = u < 1; if (!ob.visible) return; ob.position.set(c.x + (F.x - c.x) * u, c.h + 0.1 + (F.h - c.h + 0.1) * u + Math.sin(u * Math.PI) * 0.5, c.z + (F.z - c.z) * u); if (u > 0.96) this.fumee(F.x + (rng() - 0.5) * 0.5, F.h + 0.2, F.z + (rng() - 0.5) * 0.5); }); }
        else { const m = M(); for (let k = 0; k < 4; k++) m.body.cone(0.07, 0.1, 6, 0xe8e2d0, { x: -0.3 + (k % 2) * 0.24 + (k >> 1) * 0.1, z: -0.2 + (k >> 1) * 0.3 }); for (let k = 0; k < 5; k++) m.body.box(K.ANTIQUE() ? 0.17 : 0.3, K.ANTIQUE() ? 0.06 : 0.03, K.ANTIQUE() ? 0.02 : 0.05, 0x7a5a3a, { x: -0.3 + k * 0.16, z: 0.5, ry: K.ANTIQUE() ? 0 : k % 2 ? 0.5 : -0.5 }); /* tranchée en zigzag (à l'Antiquité : une palissade de circonvallation, droite) */ K.feu(m, 0.3, 0.1, 0.5); K.tonneaux(m, 0.44, -0.3, 3); this.pose(m, c.x, c.h, c.z, a); // tentes, tranchée en zigzag, feu de camp
          this.acteur(K.peloton(4), this.marche([[c.x - 0.3, c.h, c.z - 0.2], [c.x + 0.3, c.h, c.z + 0.2]], 0.06, false, rng() * 9)); } }
    }
    // les flottes : l'escadre de la ville, les marchands, un corsaire ; chaque navire croise autour de son mouillage
    const [a, b, c] = o.mer || [], flotte = (cell, navires, couleur, nom) => { const f = { case: cell, navires: [] }; f.etiquette = this.etiquette(`${nom} · ${navires.length} navire${navires.length > 1 ? 's' : ''}`, cell.x, 0.5, cell.z, couleur); navires.forEach((genre, k) => f.navires.push(this.navire(genre, couleur, cell, k, navires.length))); E.flottes.push(f); };
    if (a) flotte(a, K.ANTIQUE() ? ['galere', 'galere'] : ep === 'industrie' ? ['vaisseau', 'fregate', 'vapeur'] : ['vaisseau', 'fregate', 'fregate'], ROY, 'Escadre');
    if (b) flotte(b, K.ANTIQUE() ? ['galere', 'chaloupe'] : ['flute', 'flute'], ROY, 'Marchands');
    if (c) flotte(c, [K.ANTIQUE() ? 'galere' : 'corvette'], ENNEMI, 'Corsaire');
    if (o.large && a) E.sorties.push({ case: o.large });
    // les quatre agents, côte à côte sur une case
    if (o.agents) { const A = o.agents; ['espion', 'gentilhomme', 'pretre', 'diplomate'].forEach((type, k) => this.agents.push(this.pose(Tr['agent_' + type](rng, 0, ROY), A.x + (k - 1.5) * 0.36, A.h, A.z + 0.1))); prises.push(A); this.place = A; }
    // la défense : des tours le long d'une route, une colonne d'ennemis qui la remonte sans fin
    const D = o.defense || [];
    if (D.length >= 3) {
      const libre = k => plat(k) && !k.building && !k.road && !k.reserve && !prises.includes(k);
      [...new Set(D.slice(1).flatMap(k => k.n.filter(libre)))].slice(0, 4).forEach((k, i) => { const near = D.reduce((m, d) => (hexDistance(d, k) < hexDistance(m, k) ? d : m), D[1]); this.tours.push({ role: ROLES[i], groupe: this.pose(Tr['tour_' + ROLES[i]](rng, i % 3, ROY), k.x, k.h, k.z, Math.atan2(near.x - k.x, near.z - k.z)) }); prises.push(k); });
      this.chemin = D.map(k => [k.x, k.h + 0.016, k.z]).reverse(); // du bout de la route vers la ville
      GENRES.forEach((genre, i) => { const g = this.pose(Tr['ennemi_' + genre](rng, 0, ENNEMI), 0, 0, 0), f = this.marche(this.chemin, 0.22, false, 0); this.ennemis.push({ groupe: g, genre }); this.vivants.push({ o: g, f: (t, dt, ob) => { const L = this.chemin.length * 1.6, s = ((t * 0.22 - i * 0.55) % L + L) % L; f(s / 0.22, dt, ob); ob.visible = s < (this.chemin.length - 1) * 1.732; } }); });
      this.projectiles = [];
    }
    for (const k of prises) { k.reserve = true; e.vegetation?.clearCell(k); }
    this.quartier([...(e.buildings?.items.values() || [])].filter(i => hexDistance(i.cell, T) <= 3).map(i => ({ x: i.cell.x, h: i.cell.h, z: i.cell.z, cle: i.type })));
    return prises;
  }

  /** (MURAILLES : dans une ville d'Inde ou d'Orient, KIT.style('inde' | 'ottoman' | 'maghreb') avant l'appel, la pierre et les tours du pays.) */
  /** Les remparts : une enceinte autour de la capitale (et de ses voisines dès le niveau 3), ouverte par une porte sur chaque route.
   *  1 palissade · 2 muraille crénelée · 3 et 4 remparts bastionnés à terre-plein, avec échauguettes. */
  /** Enceinte de la ville T, au niveau de fortification f. enceinte : les cases enclavées (par défaut T, et ses voisines dès f = 3) ;
   *  une grande enceinte est fondue en un seul objet, avec quelques gardes en ronde. breches : Set de c.i * 6 + côté, les pans tombés (siège). */
  remparts(T, f, enceinte = null, breches = null) {
    const K = KIT, C = K.couleurs(), S = new Set(enceinte || (f >= 3 ? [T, ...T.n.filter(plat)] : [T])), R = 0.96, ST = MURAILLES[K.ere()], pierre = ST?.c ?? 0xcfc4ac, toit = ST?.toit ?? 0x5d6f80;
    const tout = enceinte && M(); let gardes = 0;
    for (const c of S) {
      const m = M(); let ronde = null;
      for (let i = 0; i < 6; i++) {
        const v = c.n[i]; if (S.has(v) || (enceinte && v && v.h < 0)) continue; /* (pas de mur face à l'eau : le port s'ouvre sur la mer) */ const [ax, az] = CORNERS[i].map(q => q * R), [bx, bz] = CORNERS[(i + 1) % 6].map(q => q * R), porte = v && (((v.road || v.rail) && (c.road || c === T || !!enceinte)) || (c.river && v.river) || (v.river && !!enceinte)); /* (une porte d'eau vers la rivière ; une grande enceinte : une porte sur chaque route qui arrive) */ /* (sur un fleuve : une porte d'eau) */
        const mur = (x0, z0, x1, z1) => { if (f === 1) K.palissade(m, x0, z0, x1, z1, 0.11); else if (f === 2 || ST) { const L = Math.hypot(x1 - x0, z1 - z0), H = 0.1 + f * 0.03, ry = -Math.atan2(z1 - z0, x1 - x0), X = (x0 + x1) / 2, Z = (z0 + z1) / 2; m.body.box(L, H, 0.05, pierre, { x: X, z: Z, ry }); for (let k = 0; k < Math.round(L / 0.07); k += 2) m.body.box(0.035, 0.03, 0.05, pierre, { x: x0 + (x1 - x0) * (k + 0.5) / Math.round(L / 0.07), y: H, z: z0 + (z1 - z0) * (k + 0.5) / Math.round(L / 0.07), ry }); } else K.rempart(m, x0, z0, x1, z1, 0.12 + (f - 3) * 0.03, pierre); };
        if (porte) { const p = (k) => [ax + (bx - ax) * k, az + (bz - az) * k]; mur(ax, az, ...p(0.34)); mur(...p(0.66), bx, bz); for (const k of [0.34, 0.66]) { const [x, z] = p(k); f === 1 ? m.body.cyl(0.03, 0.035, 0.2, 6, C.BRUN, { x, z }) : (m.body.box(0.09, 0.24, 0.09, pierre, { x, z, ry: -Math.atan2(bz - az, bx - ax) }), ST ? ST.tour(m.body, x, z, 0.05, 0.27) : m.body.cone(0.07, 0.07, 4, toit, { x, y: 0.24, z, ry: 0.785 })); K.torche(m, x * 0.9, z * 0.9, 0.12); } const [x, z] = p(0.5); m.body.box(Math.hypot(bx - ax, bz - az) * 0.34, 0.03, 0.06, f === 1 ? C.BRUN : pierre, { x, y: 0.2, z, ry: -Math.atan2(bz - az, bx - ax) }); } // la porte : deux tours, un linteau
        else if (breches?.has(c.i * 6 + i)) { const p = (k) => [ax + (bx - ax) * k, az + (bz - az) * k]; mur(ax, az, ...p(0.32)); mur(...p(0.68), bx, bz); const ry = -Math.atan2(bz - az, bx - ax); for (let k = 0; k < 9; k++) { const [x, z] = p(0.34 + (k % 5) * 0.08); m.body.box(0.05 + (k % 3) * 0.02, 0.025 + (k % 2) * 0.02, 0.05, k % 2 ? pierre : 0xa89a80, { x: x + ((k * 7) % 5 - 2) * 0.012, y: (k > 4 ? 0.02 : 0), z: z + ((k * 3) % 5 - 2) * 0.016, ry: ry + k }); } } // la brèche : le mur tombé, ses éboulis
        else { mur(ax, az, bx, bz); if (!ronde) ronde = [[c.x + ax * 0.97, c.h + (f === 1 ? 0 : f === 2 ? 0 : 0.14), c.z + az * 0.97], [c.x + bx * 0.97, c.h + (f >= 3 ? 0.14 : 0), c.z + bz * 0.97]]; }
        if (!S.has(c.n[(i + 5) % 6])) { ST && f > 1 ? ST.tour(m.body, ax, az, f >= 3 ? 0.095 : 0.07, f >= 3 ? 0.26 : 0.22) : f >= 3 ? (m.body.cyl(0.08, 0.1, 0.16, 8, pierre, { x: ax * 1.02, z: az * 1.02 }), m.body.cyl(0.03, 0.03, 0.06, 6, pierre, { x: ax * 1.06, y: 0.16, z: az * 1.06 }), m.body.cone(0.04, 0.05, 6, 0x5d6f80, { x: ax * 1.06, y: 0.22, z: az * 1.06 })) : f === 2 ? (m.body.cyl(0.06, 0.07, 0.22, 8, pierre, { x: ax, z: az }), m.body.cone(0.075, 0.08, 8, 0xa8553a, { x: ax, y: 0.22, z: az })) : m.body.cyl(0.03, 0.035, 0.16, 6, C.BRUN, { x: ax, z: az }); } // bastion, tour d'angle ou gros pieu
      }
      if (m.body.empty) continue; if (c === T) K.drapeau(m, CORNERS[0][0] * R, 0.16, CORNERS[0][1] * R, undefined, 0.16);
      if (tout) for (const k of ['body', 'win', 'neon']) { const P = m[k].pos; for (let j = 0; j < P.length; j += 3) { P[j] += c.x - T.x; P[j + 1] += c.h - T.h; P[j + 2] += c.z - T.z; } tout[k].merge(m[k]); }
      else this.pose(m, c.x, c.h, c.z);
      if (ronde && (!tout || gardes++ % 6 === 0)) this.acteur(K.ANTIQUE() ? K.legionnaire() : K.soldat(), this.marche(ronde, 0.05, false, c.x));
    }
    if (tout && !tout.body.empty) this.pose(tout, T.x, T.h, T.z);
  }

  /** Un navire de la flotte mouillée en cell : il croise sur une petite boucle, tangue, laisse un sillage. */
  navire(genre, couleur, cell, k = 0, n = 1, parent = this.racine) {
    const r = 0.5 + k * 0.28, ph = k * 2.1 + cell.x, v = genre === 'chaloupe' ? 0.3 : 0.12;
    return this.acteur(KIT.navire(genre, couleur), (t, dt, o) => { if (o.userData.fige) return; const a = t * v / r + ph; o.position.set(cell.x + Math.cos(a) * r, Math.sin(t * 1.1 + ph) * 0.008, cell.z + Math.sin(a) * r * 0.7); o.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a) * 0.7); o.rotation.z = Math.sin(t * 1.3 + ph) * 0.04; if (genre === 'vapeur' && Math.random() < dt * 3) this.fumee(o.position.x, 0.2, o.position.z, 'dark'); }, parent);
  }

  /** Un événement sur une cellule (la capitale par défaut) : 'incendie', 'couronnement', 'fete', 'revolte', 'epidemie', 'calme'. */
  evenement(genre, cell) {
    const E = this.etat; if (!E) return false; const c = cell || E.villes[0].case, K = KIT, C = K.couleurs(), tour6 = (r, y = c.h + 0.01) => [0, 1, 2, 3, 4, 5].map(i => [c.x + Math.cos(i * 1.047) * r, y, c.z + Math.sin(i * 1.047) * r]);
    K.style(this.ep); this.vider('evenement'); if (genre === 'calme') return true;
    const S = this.scene('evenement', genre === 'incendie' ? 30 : 45), foule = (n, col, torches) => geoDe(g => { for (let k = 0; k < n; k++) { const x = (k % 4) * 0.03, z = (k >> 2) * 0.034; g.box(0.012, 0.03, 0.009, col(k), { x, z }); g.ball(0.007, C.PEAU, { x, y: 0.037, z }, 0); if (torches && k % 3 === 0) { g.box(0.002, 0.03, 0.002, C.BRUN, { x: x + 0.008, y: 0.03, z }); g.ball(0.006, 0xffa040, { x: x + 0.008, y: 0.062, z }, 0); } } });
    if (genre === 'incendie') { for (let k = 0; k < 5; k++) { const x = c.x + Math.cos(k * 1.3) * 0.3, z = c.z + Math.sin(k * 1.3) * 0.3; this.acteur(geoDe(g => g.cone(0.05, 0.16, 5, k % 2 ? 0xffa040 : 0xff6a2a)), (t, dt, o) => { o.position.set(x, c.h + 0.1, z); o.scale.set(1 + Math.sin(t * 9 + k) * 0.2, 1 + Math.sin(t * 13 + k) * 0.3, 1 + Math.cos(t * 7 + k) * 0.2); if (Math.random() < dt * 3) this.fumee(x, c.h + 0.3, z, 'dark'); }, S.g, true); }
      this.acteur(foule(6, () => 0x5a6a7a), this.marche([[c.x + 0.7, c.h, c.z + 0.5], [c.x + 0.4, c.h, c.z + 0.2]], 0.12, false), S.g); }                                                                                              // la chaîne des seaux
    else if (genre === 'couronnement') { this.acteur(K.carrosse(0x8a2a3a), this.marche(tour6(0.82), 0.1), S.g); this.acteur(K.ANTIQUE() ? K.centurie(9) : K.peloton(9), this.marche(tour6(0.82), 0.1, true, 4), S.g); this.acteur(K.cavalier(C.ROUGE), this.marche(tour6(0.82), 0.1, true, -3), S.g);
      for (let k = 0; k < 14; k++) this.acteur(geoDe(g => g.box(0.012, 0.012, 0.002, [C.OR, C.BLANC, C.ROUGE][k % 3])), (t, dt, o) => { const u = (t * 0.25 + k * 0.37) % 1; o.position.set(c.x + Math.cos(k * 2.4) * 0.5 * u, c.h + 0.6 - u * 0.6, c.z + Math.sin(k * 2.4) * 0.5 * u); o.rotation.set(t * 3 + k, t * 2, 0); }, S.g, true); } // le cortège, les confettis
    else if (genre === 'fete') { for (let k = 0; k < 8; k++) this.acteur(geoDe(g => g.ball(0.016, [0xffc060, 0xff8a6a, 0x9ad0f0, 0xf2c94c][k % 4], {}, 0)), (t, dt, o) => o.position.set(c.x + Math.cos(k * 0.785) * 0.6, c.h + 0.22 + Math.sin(t * 2 + k) * 0.01, c.z + Math.sin(k * 0.785) * 0.6), S.g, true); // lampions
      this.acteur(geoDe(g => { for (let k = 0; k < 8; k++) { const a = k * 0.785; k % 2 ? g.cone(0.012, 0.026, 6, [0xd8a8c8, 0xf0e0a0][k >> 2], { x: Math.cos(a) * 0.14, z: Math.sin(a) * 0.14 }) : g.box(0.012, 0.03, 0.009, [0x3a4a6a, 0x8a3a3a][k >> 2], { x: Math.cos(a) * 0.14, z: Math.sin(a) * 0.14 }); g.ball(0.007, C.PEAU, { x: Math.cos(a) * 0.14, y: 0.037, z: Math.sin(a) * 0.14 }, 0); } }), (t, dt, o) => { o.position.set(c.x + 0.3, c.h + 0.01 + Math.abs(Math.sin(t * 4)) * 0.006, c.z + 0.4); o.rotation.y = t * 0.8; }, S.g); // la ronde
      for (let k = 0; k < 3; k++) this.acteur(geoDe(g => { for (let q = 0; q < 10; q++) g.box(0.01, 0.01, 0.01, [0xffc060, 0xff6a8a, 0x9ad0f0][k], { x: Math.cos(q * 0.63) * 0.12, y: Math.sin(q * 0.63) * 0.12 }); }), (t, dt, o) => { const u = (t * 0.4 + k * 0.33) % 1; o.visible = u > 0.4; o.position.set(c.x + (k - 1) * 0.4, c.h + 0.5 + u * 0.5, c.z - 0.2); o.scale.setScalar(u > 0.4 ? (u - 0.4) * 3 : 0.01); o.rotation.z = t; }, S.g, true); } // feu d'artifice
    else if (genre === 'revolte') { for (let k = 0; k < 3; k++) this.acteur(foule(12, q => [0x6a5a4a, 0x7a6a4a, 0x8a3a2a][q % 3], true), this.marche(tour6(0.5 + k * 0.14), 0.09, true, k * 5), S.g); S.joue = (t, dt) => { if (Math.random() < dt * 2) this.fumee(c.x + (Math.random() - 0.5), c.h + 0.2, c.z + (Math.random() - 0.5), 'dark'); }; }
    else if (genre === 'epidemie') { this.acteur(K.charrette(0x4a4654), this.marche(tour6(0.8), 0.04), S.g); this.acteur(geoDe(g => { for (let k = 0; k < 5; k++) { g.box(0.006, 0.04, 0.006, C.BOIS, { x: k * 0.06 }); g.box(0.022, 0.006, 0.006, C.BOIS, { x: k * 0.06, y: 0.028 }); } }), (t, dt, o) => o.position.set(c.x - 0.3, c.h, c.z + 0.6), S.g);                    // le tombereau, les croix
      this.acteur(geoDe(g => { g.cone(0.014, 0.034, 6, 0x2a2630); g.ball(0.008, 0xe8e2d0, { y: 0.04 }, 0); g.cone(0.004, 0.016, 4, 0xe8e2d0, { y: 0.04, z: 0.01, rx: 1.57 }); }), this.marche(tour6(0.6), 0.03, true, 3), S.g); S.joue = (t, dt) => { if (Math.random() < dt * 1.5) this.fumee(c.x + (Math.random() - 0.5) * 1.4, c.h + 0.1, c.z + (Math.random() - 0.5) * 1.4, 'exhaust'); }; } // le médecin au masque à bec
    else return false;
    return true;
  }

  /** Une scène de mission d'agent (un des Anciens.MISSIONS), réussie ou manquée, jouée devant les agents. Rend la cellule où regarder, ou null.
   *  place : { x, h, z } (les agents par défaut) ; nom : celui de la scène (deux noms différents jouent en même temps) ; couleurs : [camp de l'agent, camp adverse]. */
  mission(type, reussite = true, { place = this.place, nom = 'mission', couleurs = [ROY, ENNEMI] } = {}) {
    const c = place; if (!c || !this.etat || !MISSIONS.includes(type)) return null; const K = KIT, C = K.couleurs(); K.style(this.ep);
    const camp = [0, 1].map(i => new THREE.Color(couleurs[i] || [ROY, ENNEMI][i]).getHex()); // l'agent porte les revers de son royaume, la cible et les gardes l'habit du leur
    const S = this.scene(nom, 12), x0 = c.x, y = c.h + 0.01, z0 = c.z + 0.5, fig = (o, k = 3.4) => geoDe(g => K.figurine(g, 0, 0, o, k)), T = { ...K.tenue(), habit: camp[1] }, habit = { duel: 0x8a3a5a, sabotage: 0x2a2630, assassinat: 0x2a2630, espionnage: 0x2a2630, apaisement: 0x2a2630, diplomate: 0x3a4a6a, pris: 0x2a2630, inciter: 0x8a3a2a, voler_tech: 0x2a2630, universite: 0x4a3a5a, denoncer: 0x3a4a6a, expulsion: 0x6a5a4a }[type];
    // le décor de la mission, à droite ; l'agent part de la gauche, agit, puis réussit (lueur dorée) ou est pris (gardes, lueur rouge)
    const d = M(), B = d.body;
    ({ duel: () => { }, sabotage: () => { K.tonneaux(d, 0.02, -0.04, 4); B.box(0.2, 0.12, 0.14, 0x8a5a3a, { x: 0.2, z: -0.1 }); }, assassinat: () => { B.cone(0.1, 0.14, 6, 0xe8e2d0, { x: 0.12 }); K.feu(d, -0.06, 0.1, 0.3); }, espionnage: () => { B.box(0.14, 0.05, 0.08, C.BOIS, { x: 0.06 }); B.box(0.05, 0.004, 0.04, C.BLANC, { x: 0.04, y: 0.05 }); B.box(0.04, 0.004, 0.05, C.BLANC, { x: 0.1, y: 0.05, ry: 0.4 }); },
      apaisement: () => { B.box(0.006, 0.12, 0.006, C.OR, { x: 0.1 }); B.box(0.05, 0.006, 0.006, C.OR, { x: 0.1, y: 0.09 }); }, diplomate: () => { B.box(0.16, 0.05, 0.1, C.BOIS, { x: 0.06 }); B.box(0.17, 0.004, 0.11, 0x8a2a3a, { x: 0.06, y: 0.05 }); K.drapeau(d, -0.04, 0, -0.1, couleurs[0], 0.2); K.drapeau(d, 0.18, 0, -0.1, couleurs[1], 0.2); },
      pris: () => { for (const s of [-1, 1]) B.box(0.01, 0.2, 0.01, C.BRUN, { x: 0.1 + s * 0.06 }); B.box(0.14, 0.01, 0.01, C.BRUN, { x: 0.1, y: 0.2 }); for (let k = 0; k < 4; k++) B.box(0.004, 0.2, 0.004, C.FER, { x: 0.06 + k * 0.026 }); }, inciter: () => { B.box(0.1, 0.05, 0.1, C.BOIS, { x: 0.02 }); },
      voler_tech: () => { B.box(0.12, 0.1, 0.1, 0x4a4654, { x: 0.1 }); B.add(new THREE.TorusGeometry(0.04, 0.008, 5, 12), C.OR, { x: 0.1, y: 0.14 }); }, universite: () => { B.box(0.05, 0.1, 0.05, C.BOIS, { x: 0.1 }); B.box(0.07, 0.01, 0.06, 0x8a2a3a, { x: 0.1, y: 0.1, rz: 0.3 }); for (let k = 0; k < 3; k++) B.box(0.04, 0.012, 0.05, [0x3a5a8a, 0x8a3a3a, 0x3a6a4a][k], { x: -0.02, y: k * 0.012 }); },
      denoncer: () => { B.box(0.006, 0.14, 0.006, C.BOIS, { x: 0.16 }); B.box(0.07, 0.05, 0.004, C.BLANC, { x: 0.16, y: 0.1 }); }, expulsion: () => { B.box(0.3, 0.004, 0.1, 0xb39a72, { x: 0.2 }); } })[type]();
    this.pose(d, x0 + 0.3, y, z0, 0, S.g);
    const agent = this.acteur(fig({ habit, bas: habit, coiffe: K.ANTIQUE() ? 'capuche' : 'tricorne', arme: /duel|assassinat/.test(type) ? 'epee' : null, buffle: false, revers: camp[0] }), null, S.g), cible = this.acteur(/duel|assassinat|diplomate|pris|denoncer|expulsion/.test(type) ? fig(type === 'diplomate' ? { habit: 0x8a2a3a, coiffe: 'tricorne', buffle: false } : type === 'duel' ? { habit: 0x3a5a8a, coiffe: 'tricorne', arme: 'epee', buffle: false } : { ...T }) : /apaisement|inciter|universite/.test(type) ? geoDe(g => { for (let k = 0; k < 6; k++) K.figurine(g, (k % 3) * 0.06, (k >> 1) * 0.05, { habit: [0x6a5a4a, 0x7a6a4a, 0x5a6a7a][k % 3], bas: 0x6a5a4a, coiffe: 'nu', coiffeC: 0x4a3a2a, buffle: false }, 2.6); }) : new THREE.BufferGeometry(), null, S.g);
    const gardes = this.acteur(geoDe(g => { for (const s of [-1, 1]) K.figurine(g, s * 0.05, 0, T, 3.2); }), null, S.g), lueur = this.acteur(geoDe(g => { for (let k = 0; k < 8; k++) g.box(0.014, 0.014, 0.014, reussite ? C.OR : C.ROUGE, { x: Math.cos(k * 0.785) * 0.1, y: 0.1 + (k % 2) * 0.06, z: Math.sin(k * 0.785) * 0.1 }); }), null, S.g, true);
    cible.position.set(x0 + 0.36, y, z0 + 0.14); cible.rotation.y = -Math.PI / 2; gardes.visible = lueur.visible = false;
    S.joue = (t) => { const u = S.t, va = Math.min(1, u / 3), ax = x0 - 0.5 + va * 0.66; agent.position.set(ax, y + Math.abs(Math.sin(t * 6)) * (va < 1 ? 0.006 : 0), z0 + 0.14); agent.rotation.y = Math.PI / 2;
      if (u > 3 && u < 7) { agent.rotation.z = Math.sin(t * 9) * 0.12; if (/duel|assassinat/.test(type)) cible.rotation.z = Math.sin(t * 9 + 2) * 0.12; if (/sabotage/.test(type) && Math.random() < 0.1) this.fumee(x0 + 0.4, y + 0.1, z0, 'dark'); if (/inciter|apaisement|universite/.test(type)) cible.position.y = y + Math.abs(Math.sin(t * (type === 'inciter' ? 8 : 3))) * 0.008; }
      if (u >= 7) { agent.rotation.z = 0; lueur.visible = true; lueur.position.set(reussite ? x0 + 0.36 : ax, y, z0 + 0.14); lueur.rotation.y = t * 2; lueur.scale.setScalar(1 + Math.sin(t * 6) * 0.2);
        if (reussite) { agent.position.x = x0 + 0.16 - (u - 7) * 0.16; agent.rotation.y = -Math.PI / 2; if (/duel|assassinat/.test(type)) { cible.rotation.x = -Math.min(1.5, (u - 7) * 2); } if (type === 'expulsion') cible.position.x = x0 + 0.36 + (u - 7) * 0.2; if (type === 'voler_tech' || type === 'espionnage') lueur.position.x = agent.position.x; }
        else { gardes.visible = true; gardes.position.set(x0 + 0.9 - Math.min(0.74, (u - 7) * 0.5), y, z0 + 0.14); gardes.rotation.y = -Math.PI / 2; agent.rotation.x = type === 'duel' ? -Math.min(1.5, (u - 7) * 2) : 0; agent.rotation.z = type === 'duel' ? 0 : Math.sin(t * 14) * 0.1; } } };
    return c;
  }

  /** Une scène de marine : 'bataille' (deux lignes, bordées, un navire coulé), 'abordage' (le corsaire prend un marchand), 'depart'
   *  (une flotte gagne l'horizon), 'interception' (des chaloupes sous les bordées), 'calme'. Rend la cellule où regarder, ou null si la mer manque. */
  marine(genre) {
    const E = this.etat, F = E?.flottes || [], L = this.large, K = KIT; this.vider('marine'); for (const f of F) for (const n of f.navires) { n.userData.fige = false; n.visible = true; n.scale.setScalar(1); n.rotation.x = 0; }
    if (!E || genre === 'calme') return null; K.style(this.ep);
    const g1 = K.ANTIQUE() ? ['galere', 'galere', 'galere'] : ['vaisseau', 'fregate', 'fregate'], g2 = K.ANTIQUE() ? ['galere', 'galere'] : ['vaisseau', 'fregate', 'corvette'], bordee = (o, cote) => { for (let k = 0; k < 3; k++) this.fumee(o.position.x + Math.cos(o.rotation.y) * 0.1 * cote, 0.08, o.position.z - Math.sin(o.rotation.y) * 0.1 * cote + (k - 1) * 0.08); };
    const titre = (S, texte, c) => this.etiquette(texte, c.x, 0.8, c.z, '#f2c94c', S.g);
    if (genre === 'bataille' && L) { const S = this.scene('marine', 34); titre(S, 'Bataille navale', L); const A = g1.map(n => this.acteur(K.navire(n, ROY), null, S.g)), B = g2.map(n => this.acteur(K.navire(n, ENNEMI), null, S.g));
      S.joue = (t, dt) => { const u = S.t; A.forEach((o, k) => { o.position.set(L.x - 1.6 + Math.min(u, 16) * 0.14 + k * 0.5, Math.sin(t + k) * 0.008, L.z + 0.3); o.rotation.y = Math.PI / 2; if (u > 7 && u < 25 && Math.random() < dt * 0.7 && !K.ANTIQUE()) bordee(o, -1); });
        B.forEach((o, k) => { const coule = k === 2 && u > 16; o.position.set(L.x + 1.6 - Math.min(u, 16) * 0.14 - k * 0.5, coule ? -Math.min(0.2, (u - 16) * 0.02) : Math.sin(t + k + 2) * 0.008, L.z - 0.3 + (u > 16 && k < 2 ? -(u - 16) * 0.05 : 0)); o.rotation.y = -Math.PI / 2; o.rotation.x = coule ? Math.min(0.9, (u - 16) * 0.1) : 0; if (u > 7 && u < 16 && Math.random() < dt * 0.7 && !K.ANTIQUE()) bordee(o, 1); if (coule && Math.random() < dt * 2) this.fumee(o.position.x, 0.1, o.position.z, 'dark'); }); };
      return L; }
    if (genre === 'abordage' && F[2] && F[1]) { const S = this.scene('marine', 26); titre(S, 'Abordage du marchand', F[1].case); const c = F[2].navires[0], m = F[1].navires[0]; c.userData.fige = m.userData.fige = true; const d = c.position.clone(), a = m.position.clone();
      S.joue = (t) => { const u = S.t, k = Math.min(1, u / 9); c.position.set(d.x + (a.x + 0.12 - d.x) * k, Math.sin(t) * 0.006, d.z + (a.z - d.z) * k); c.rotation.y = k < 1 ? Math.atan2(a.x - d.x, a.z - d.z) : m.rotation.y; m.rotation.z = u > 9 ? Math.sin(t * 5) * 0.05 : 0; if (u > 9 && u < 16 && Math.random() < 0.05) this.fumee(a.x + 0.06, 0.12, a.z); if (u > 18) { c.position.x += (u - 18) * 0.06; m.position.x = c.position.x - 0.14; } if (u > 25) c.userData.fige = m.userData.fige = false; };
      return F[1].case; }
    if (genre === 'depart' && F[0]) { const S = this.scene('marine', 30); titre(S, 'Départ de l’escadre', F[0].case); const N = F[0].navires, d = N.map(n => n.position.clone()), vers = L || { x: F[0].case.x + 6, z: F[0].case.z + 6 }; for (const n of N) n.userData.fige = true;
      S.joue = (t) => { const u = S.t; N.forEach((n, k) => { const q = Math.max(0, u - k * 1.5) / 24; n.position.set(d[k].x + (vers.x + (vers.x - d[k].x) * 0.5 - d[k].x) * q, Math.sin(t + k) * 0.008, d[k].z + (vers.z + (vers.z - d[k].z) * 0.5 - d[k].z) * q); n.rotation.y = Math.atan2(vers.x - d[k].x, vers.z - d[k].z); n.scale.setScalar(Math.max(0.01, 1 - Math.max(0, q - 0.7) * 3)); }); if (u > 29) for (const n of N) { n.userData.fige = false; n.scale.setScalar(1); } };
      return L || F[0].case; }
    if (genre === 'interception' && L) { const S = this.scene('marine', 28); titre(S, 'Interception en chaloupes', L); const fr = this.acteur(K.navire(K.ANTIQUE() ? 'galere' : 'fregate', ENNEMI), null, S.g), ch = [0, 1, 2, 3].map(() => this.acteur(K.navire('chaloupe', ROY), null, S.g));
      S.joue = (t, dt) => { const u = S.t; fr.position.set(L.x + 0.9, Math.sin(t) * 0.008, L.z - 0.6 + u * 0.03); fr.rotation.y = 0; if (u > 4 && Math.random() < dt * 1.2 && !K.ANTIQUE()) bordee(fr, -1); ch.forEach((o, k) => { const coule = k === 3 && u > 14; o.position.set(L.x - 1.2 + u * 0.07, coule ? -Math.min(0.08, (u - 14) * 0.02) : Math.sin(t * 2 + k) * 0.006, L.z - 0.4 + k * 0.26); o.rotation.y = Math.PI / 2; if (u > 5 && Math.random() < dt * 0.4) this.fumee(o.position.x + (Math.random() - 0.5) * 0.3, 0.02, o.position.z + (Math.random() - 0.5) * 0.3, 'steam'); }); };
      return L; }
    return null;
  }

  /** La vie d'un quartier autour de bâtiments [{ x, h, z, cle }] : promeneurs d'une porte à l'autre, linge tendu entre maisons voisines,
   *  jour de marché un jour sur deux (étals, chalands), réverbères et allumeur qui fait sa tournée à la tombée de la nuit. */
  quartier(bats) {
    const K = KIT, C = K.couleurs(), S = this.scene('quartier'); K.style(this.ep); if (!bats.length) return S;
    const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pt = (b, a = 0, k = 0.5) => [b.x + Math.sin(a) * k, b.h + 0.012, b.z + Math.cos(a) * k], antique = K.ANTIQUE();
    const maisons = bats.filter(b => /maison|hutte|longue|domus|insula|immeuble|villa|taverne|auberge/.test(b.cle)), habits = [0x3a4a6a, 0x6a5a4a, 0x8a3a3a, 0x4a6a4a];
    bats.forEach((b, i) => { const v = bats.find(o => o !== b && d(o, b) > 0.6 && d(o, b) < 2.3 && Math.abs(o.h - b.h) < 0.3); if (!v || i % 2) return; // promeneurs
      const geo = i % 6 === 0 ? K.dame([0xd8a8c8, 0xa8c0d8, 0xe8dca0][i % 3]) : i % 6 === 2 ? K.enfant(habits[i % 4]) : K.perso(habits[i % 4], antique ? 0x4a3a2a : C.NOIR, antique ? C.PEAU : C.BLANC); this.acteur(geo, this.marche([pt(b, i), pt(v, i + 2)], 0.045 + (i % 3) * 0.012, false, i * 3.1), S.g); });
    maisons.forEach((b, i) => { const v = maisons.find(o => o !== b && d(o, b) > 0.5 && d(o, b) < 1.9 && Math.abs(o.h - b.h) < 0.1); if (!v || i % 3) return; // le linge, d'une maison à sa voisine
      const L = d(v, b); this.acteur(K.linge(), (t, dt, o) => { o.position.set((b.x + v.x) / 2, b.h + 0.2, (b.z + v.z) / 2); o.rotation.set(Math.sin(t * 1.7 + i) * 0.12, -Math.atan2(v.z - b.z, v.x - b.x), 0); o.scale.set(L / 0.14 * 0.5, 2.2, 2.2); }, S.g); });
    const jour = new THREE.Group(); S.g.add(jour); // le jour de marché
    for (const b of bats.filter(b => /marche|macellum|forum|halle/i.test(b.cle))) { const m = M(); for (let k = 0; k < 4; k++) K.etal(m, Math.cos(k * 1.57 + 0.4) * 0.66, Math.sin(k * 1.57 + 0.4) * 0.66, -(k * 1.57 + 0.4) + 1.57, [0xb8553a, 0x3a5a8a, 0x6a8a4a, 0xc9a24a][k]); K.tonneaux(m, 0.5, 0.5, 3); this.pose(m, b.x, b.h + 0.012, b.z, 0, jour);
      this.acteur(geoDe(g => { for (let k = 0; k < 9; k++) { const a = k * 0.7, r = 0.52 + (k % 3) * 0.1, x = Math.cos(a) * r, z = Math.sin(a) * r; k % 3 ? g.box(0.012, 0.03, 0.009, habits[k % 4], { x, z }) : g.cone(0.012, 0.028, 6, [0xd8a8c8, 0xe8dca0][k % 2], { x, z }); g.ball(0.007, C.PEAU, { x, y: 0.037, z }, 0); } }), (t, dt, o) => { o.position.set(b.x, b.h + 0.012 + Math.abs(Math.sin(t * 5)) * 0.002, b.z); o.rotation.y = t * 0.1; }, jour);
      this.acteur(K.charrette(0xc9a85a), this.marche([pt(b, 0, 0.9), pt(b, 2, 0.9), pt(b, 4, 0.9)], 0.04), jour); }
    const tournee = maisons.filter((b, i) => i % 2 === 0).slice(0, 8).map((b, i) => pt(b, i * 1.3, 0.62)); // les réverbères (des torches dans l'Antiquité) et l'allumeur
    for (const [x, y, z] of tournee) { const m = M(); antique ? K.torche(m, 0, 0, 0.12) : K.lanterne(m, 0, 0); this.pose(m, x, y - 0.012, z, 0, S.g); }
    const allumeur = tournee.length > 1 && this.acteur(geoDe(g => { K.figurine(g, 0, 0, { habit: 0x4a4654, bas: 0x4a4654, coiffe: antique ? 'capuche' : 'tricorne', buffle: false }, 2.2); g.box(0.003, 0.12, 0.003, C.BRUN, { x: 0.02, y: 0.02 }); }), this.marche(tournee, 0.07), S.g);
    const flamme = allumeur && this.acteur(geoDe(g => g.ball(0.012, 0xffb060, {}, 0)), (t, dt, o) => { o.visible = allumeur.visible; o.position.copy(allumeur.position); o.position.y += 0.15; o.position.x += 0.02; }, S.g, true);
    S.joue = (t) => { jour.visible = Math.floor(t / 45) % 2 === 0 && U.uNight.value < 0.4; if (allumeur) allumeur.visible = U.uNight.value > 0.12 && U.uNight.value < 0.9; };
    return S;
  }

  /** Ce qui vit dans le monde : pièces montées et acteurs. */
  quartiers() { return { proches: this.montes.length, persos: this.vivants.length }; }

  update(dt, t) {
    if (!this.etat) return; this.t = t; majLueurs();
    for (const g of this.montes) animer(g, t);
    for (const v of this.vivants) v.f?.(t, dt, v.o);
    for (const nom of Object.keys(this.scenes)) { const S = this.scenes[nom]; S.t += dt; S.joue?.(t, dt); if (S.t > S.duree) { if (nom === 'marine') this.marine('calme'); else this.vider(nom); } }
    // la défense : à tour de rôle, une tour vise l'ennemi le plus proche et tire ; le projectile vole, l'impact fume
    if (!this.chemin || !this.tours.length) return;
    if ((this.tir += dt) > 1.1) { this.tir = 0; const T = this.tours[(this.n = (this.n || 0) + 1) % this.tours.length], cible = this.ennemis.filter(x => x.groupe.visible).sort((a, b) => a.groupe.position.distanceTo(T.groupe.position) - b.groupe.position.distanceTo(T.groupe.position))[0];
      if (cible && cible.groupe.position.distanceTo(T.groupe.position) < 4) { const o = new THREE.Mesh(this.balle ||= geoDe(g => g.ball(0.02, 0x2a2630, {}, 0)), MAT); this.racine.add(o); this.projectiles.push({ o, de: T.groupe.position.clone().setY(T.groupe.position.y + 0.14), vers: cible.groupe, u: 0, arc: T.role === 'rapide' || T.role === 'loin' ? 0.1 : 0.5 }); this.fumee(T.groupe.position.x, T.groupe.position.y + 0.16, T.groupe.position.z); } }
    for (let i = this.projectiles.length - 1; i >= 0; i--) { const p = this.projectiles[i]; p.u += dt * 1.6; const a = p.de, b = p.vers.position; p.o.position.set(a.x + (b.x - a.x) * p.u, a.y + (b.y + 0.05 - a.y) * p.u + Math.sin(p.u * Math.PI) * p.arc, a.z + (b.z - a.z) * p.u);
      if (p.u >= 1) { this.fumee(b.x, b.y + 0.06, b.z); this.racine.remove(p.o); this.projectiles.splice(i, 1); } }
  }
}

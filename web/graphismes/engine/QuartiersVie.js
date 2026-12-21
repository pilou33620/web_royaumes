// ─────────────────────────────────────────────────────────────
//  La vie des quartiers (Quartiers.js) au-delà de leurs animations propres :
//   - événements : match au stade (la foule arrive, feu d'artifice), jour de marché au centre-ville (étals et chalands),
//     cortège à travers la place du gouvernement, lancement au spatioport ;
//   - niveaux, chantier, ruine et friche : les états d'un quartier (ETATS), changés à la volée ;
//   - vue « carte » : de loin, chaque quartier devient un hexagone de sa couleur avec son icône.
//  e.quartiersVie = e.add(new QuartiersVie(e)) ; les heures de pointe et le décollage sont joués par Buildings.update.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { CATALOG } from './Buildings.js';
import { geoDe, passant } from './models.js';
import { QUARTIERS, ETATS, MOB } from './Quartiers.js';
import { smoothstep } from './noise.js';
import { BONUS } from './Liaisons.js';

/** Les événements, et le quartier où chacun se joue. */
export const EVENEMENTS = { match: 'divertissement', marche: 'centre', cortege: 'gouvernement', lancement: 'spatioport' };
/** Le jour du marché (jour % 7). */
export const SAMEDI = 5;
/** L'icône de chaque quartier dans la vue « carte ». */
export const ICONES = { centre: '🏛️', campus: '🎓', culte: '⛪', theatre: '🎭', commerce: '💰', industrie: '🏭', divertissement: '🏉', port: '⚓', camp: '⚔️', aerodrome: '✈️',
  spatioport: '🚀', aqueduc: '💧', residentiel: '🏠', gouvernement: '👑', diplomatique: '🤝', canal: '🚤', barrage: '🌊', reserve: '🌲', parc: '🏊',
  energie: '⚡', dechets: '♻️', dessalement: '🚰', epuration: '🫧', hopital: '🏥', securite: '🚒', tourisme: '🏖️', transports: '🚌', gare: '🚉', agricole: '🌾' };
const COULEUR = Object.fromEntries(QUARTIERS.map(q => [q.id, q.couleur]));

export class QuartiersVie {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'quartiersVie'; engine.scene.add(this.group);
    this.carte = new THREE.Group(); this.carte.name = 'carteQuartiers'; engine.scene.add(this.carte);
    this.actifs = [];
    this.croissance = 0; // 0 : pas de croissance ; n : un niveau toutes les n secondes ; ou (it) => niveau voulu (1 à 3), donné par le jeu
    this.jour = 0; this.marcheAuto = true; // le jour de la semaine (jour % 7 : 0 lundi … 5 samedi) ; le marché revient chaque samedi
    this.vueCarte = true; // la vue « carte » au dézoom (de 45 à 75 de distance)
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.feu = new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.icones = {};
    this.sale = true;
    engine.on('buildings', () => { this.sale = true; });
  }

  /** Les quartiers posés, éventuellement d'un type (id de QUARTIERS). */
  quartiers(id) { return [...(this.e.buildings?.items.values() || [])].filter(it => CATALOG[it.type]?.cat === 'quartiers' && (!id || CATALOG[it.type].quartier === id)); }

  // ── États : niveau 1 à 3, chantier, ruine, friche
  /** Met le quartier de la case dans l'état voulu ('niveau1', 'niveau2', 'niveau3', 'chantier', 'ruine' ou 'friche'). */
  etat(cell, etat) {
    const it = cell?.building, v = ETATS.indexOf(etat);
    if (!it || CATALOG[it.type]?.cat !== 'quartiers' || v < 0) return false;
    it.variant = v; it.fin = 0; it.born = this.e.time; // (il « pousse » de nouveau, comme à sa pose)
    this.e.buildings.dirty.add(it.type);
    this.e.emit('buildings', { changed: it });
    return true;
  }
  /** Fait monter (+1) ou descendre (−1) le quartier d'un niveau. */
  niveau(cell, sens = 1) { const it = cell?.building; if (!it || it.variant > 2) return false; return this.etat(cell, ETATS[Math.max(0, Math.min(2, it.variant + sens))]); }
  /** Bâtit un quartier : un chantier de `duree` secondes, puis le quartier au niveau voulu (1 à 3). */
  batir(cell, type, { duree = 8, niveau = 1, rot } = {}) {
    const it = this.e.buildings.add(cell, type, { variant: ETATS.indexOf('chantier'), rot });
    if (it) { it.fin = this.e.time + duree; it.apres = niveau - 1; }
    return it;
  }

  /** Ce qu'il faut savoir d'un quartier (pour une bulle d'information) : nom, époque, niveau ou état, bonus d'adjacence reçus. */
  infos(cell) {
    const it = cell?.building, d = it && CATALOG[it.type];
    if (d?.cat !== 'quartiers') return null;
    const id = (c) => { const x = c?.building && CATALOG[c.building.type]; return x?.cat === 'quartiers' ? x.quartier : null; }, bonus = [];
    for (const r of BONUS) if (r.q === d.quartier) for (const b of cell.n) if (b && r.si(b, id(b))) bonus.push({ genre: r.genre, de: b.building ? CATALOG[b.building.type].name : b.river ? 'fleuve' : b.h >= 1 ? 'montagne' : b.biome });
    const etat = ETATS[it.variant];
    return { nom: d.name, quartier: d.quartier, epoque: d.epoque, niveau: it.variant <= 2 ? it.variant + 1 : null, etat, chantier: etat === 'chantier' ? Math.max(0, Math.ceil(it.fin - this.e.time)) : null, bonus };
  }

  // ── Événements
  /** Joue un événement (EVENEMENTS) sur la case donnée, ou sur le premier quartier qui convient. Rend vrai s'il a lieu. */
  evenement(type, cell) {
    const id = EVENEMENTS[type]; if (!id) return false;
    const it = cell?.building && CATALOG[cell.building.type]?.quartier === id ? cell.building : this.quartiers(id).find(x => x.variant <= 2);
    if (!it) return false;
    if (type === 'lancement') { it.envol = this.e.time; return true; }
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(this.e.buildings.baseMatrix(it)); this.group.add(g);
    const ev = { type, it, g, t0: this.e.time, gens: [], duree: type === 'marche' ? 60 : type === 'match' ? 16 : 14 };
    const geo = (c) => passant(c).scale(MOB, MOB, MOB), Y = 0.025;
    const gens = (n, cols, trajet) => { for (let k = 0; k < n; k++) { const m = new THREE.Mesh(geo(cols[k % cols.length]), this.mat); g.add(m); ev.gens.push({ m, k, f: trajet(k) }); } };
    const rues = (k) => (k + 0.5) * Math.PI / 3; // les six rues d'un quartier sortent au milieu des bords (repère du modèle : x = sin, z = cos)
    if (type === 'match') { // la foule arrive par les six rues et entre dans le stade, puis le feu d'artifice
      gens(36, [0xd8433a, 0x3a6fd8, 0xf2c94c, 0xffffff], k => { const a = rues(k % 6) + (k % 3 - 1) * 0.08, d0 = 0.95 + (k % 4) * 0.1; return (s) => { const d = Math.max(0.5, d0 - s * 0.09); return [Math.sin(a) * d, Math.cos(a) * d, d <= 0.5]; }; });
      ev.feux = [];
    } else if (type === 'marche') { // des étals sur la place, des chalands qui vont de l'un à l'autre
      const etals = geoDe(p => { for (let k = 0; k < 6; k++) { const a = rues(k) + Math.PI / 6, x = Math.sin(a) * 0.3, z = Math.cos(a) * 0.3, c = [0xd8433a, 0xf2c94c, 0x3a6fd8, 0x6bbf59][k % 4];
        p.box(0.07, 0.022, 0.035, 0x8a6a48, { x, y: Y, z, ry: a }); p.box(0.085, 0.004, 0.05, c, { x, y: Y + 0.045, z, ry: a }); for (const s of [-1, 1]) p.box(0.004, 0.045, 0.004, 0x5a4a3a, { x: x + Math.cos(a) * 0.04 * s, y: Y, z: z - Math.sin(a) * 0.04 * s }); } });
      g.add(new THREE.Mesh(etals, this.mat));
      gens(18, [0x8a5a3a, 0x3a6fd8, 0xd8433a, 0x6a6a72, 0xe8d8b8], k => (s) => { const a = k * 0.35 + s * (0.12 + (k % 3) * 0.04) * (k % 2 ? 1 : -1), d = 0.22 + (k % 4) * 0.04; return [Math.sin(a) * d, Math.cos(a) * d]; });
    } else if (type === 'cortege') { // un cortège traverse la place d'un bord à l'autre, drapeaux en tête
      const a = rues(0), b = rues(3);
      gens(16, [0x2f3446, 0x2f3446, 0xd8433a, 0x3a6fd8], k => (s) => { const u = s * 0.12 - (k >> 1) * 0.06, r = 0.85 - u, o = (k % 2 ? 0.02 : -0.02); const [x0, z0] = r >= 0 ? [Math.sin(a) * r, Math.cos(a) * r] : [Math.sin(b) * -r, Math.cos(b) * -r]; return [x0 + Math.cos(a) * o, z0 - Math.sin(a) * o, u < 0 || u > 1.7]; });
      const drapeau = geoDe(p => { p.box(0.003, 0.08, 0.003, 0x5a4a3a); for (const [c, x] of [[0x2f5fa8, 0.008], [0xf4f1ea, 0.024], [0xd8433a, 0.04]]) p.box(0.016, 0.03, 0.002, c, { x, y: 0.05 }); });
      for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(drapeau, this.mat); g.add(m); ev.gens.push({ m, k, f: (s) => { const u = s * 0.12 + 0.06, r = 0.85 - u; return r >= 0 ? [Math.sin(a) * r + (k ? 0.03 : -0.03), Math.cos(a) * r, u > 1.7] : [Math.sin(b) * -r + (k ? 0.03 : -0.03), Math.cos(b) * -r, u > 1.7]; } }); }
    }
    this.actifs.push(ev);
    return true;
  }

  // ── Vue « carte »
  icone(id) {
    if (this.icones[id]) return this.icones[id];
    const cv = document.createElement('canvas'); cv.width = cv.height = 96; const x = cv.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,0.92)'; x.beginPath(); x.arc(48, 48, 44, 0, 6.283); x.fill();
    x.font = '56px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ICONES[id] || '◆', 48, 52);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return (this.icones[id] = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  }
  refaireCarte() {
    this.sale = false;
    for (const o of [...this.carte.children]) { this.carte.remove(o); o.geometry?.dispose(); if (o.isMesh) o.material.dispose(); }
    for (const it of this.quartiers()) {
      const id = CATALOG[it.type].quartier, y = it.cell.h + 0.75;
      const hex = new THREE.Mesh(new THREE.CircleGeometry(0.93, 6, Math.PI / 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COULEUR[id] ?? 0xffffff, transparent: true, depthWrite: false }));
      hex.position.set(it.cell.x, y, it.cell.z); hex.renderOrder = 5;
      const ic = new THREE.Sprite(this.icone(id)); ic.scale.setScalar(0.85); ic.position.set(it.cell.x, y + 0.05, it.cell.z); ic.renderOrder = 6;
      this.carte.add(hex, ic);
    }
  }

  update(dt, t) {
    // les jours passent avec l'heure de l'ambiance (minuit franchi : un jour de plus) ; le samedi à 8 h, jour de marché dans chaque centre-ville
    const h = this.e.ambiance?.hour;
    if (h != null && this.h0 != null) {
      if (h < this.h0 - 12) this.jour++;
      if (this.marcheAuto && this.jour % 7 === SAMEDI && this.h0 < 8 && h >= 8) for (const it of this.quartiers('centre')) if (it.variant <= 2) this.evenement('marche', it.cell);
    }
    this.h0 = h;
    // croissance : un quartier qui doit grandir passe par un court chantier, puis gagne un niveau
    if (this.croissance) for (const it of this.quartiers()) {
      if (it.variant >= 2 || it.fin) continue; // (niveau 3, chantier en cours, ruine ou friche)
      const voulu = typeof this.croissance === 'function' ? this.croissance(it) : t - it.born >= this.croissance ? 3 : 0;
      if (voulu > it.variant + 1) { it.apres = it.variant + 1; it.variant = ETATS.indexOf('chantier'); it.fin = t + 4; it.born = t; this.e.buildings.dirty.add(it.type); this.e.emit('buildings', { changed: it }); }
    }
    // vue « carte » : apparaît en fondu quand on s'éloigne
    if (this.sale) this.refaireCarte();
    const f = this.vueCarte ? smoothstep(45, 75, this.e.rig?.dist ?? 0) : 0;
    this.carte.visible = f > 0.01;
    if (this.carte.visible) for (const o of this.carte.children) { if (o.isSprite) o.material.opacity = f; else o.material.opacity = f * 0.85; }
    // événements en cours
    for (const ev of [...this.actifs]) {
      const s = t - ev.t0;
      if (s > ev.duree || !this.e.buildings.items.has(ev.it.cell.i)) { this.group.remove(ev.g); ev.g.traverse(o => o.geometry?.dispose()); this.actifs.splice(this.actifs.indexOf(ev), 1); continue; }
      ev.g.matrix.copy(this.e.buildings.baseMatrix(ev.it));
      for (const p of ev.gens) { const [x, z, cache] = p.f(s); p.m.visible = !cache; p.m.position.set(x, 0.025 + Math.abs(Math.sin(s * 9 + p.k)) * 0.004, z); p.m.rotation.y = s * 0.5 + p.k; }
      if (ev.type === 'match' && s > 6 && Math.floor(s * 1.6) !== ev.dernier) { ev.dernier = Math.floor(s * 1.6); ev.feux.push(this.bouquet(ev.g, s)); } // un bouquet toutes les 0,6 s
      for (const b of ev.feux || []) { const k = s - b.t0, pos = b.p.geometry.attributes.position; for (let i = 0; i < b.v.length; i++) pos.setXYZ(i, b.v[i][0] * k, 0.9 + b.v[i][1] * k - k * k * 0.25, b.v[i][2] * k); pos.needsUpdate = true; b.p.material.opacity = Math.max(0, 1 - k / 1.6); }
    }
  }
  bouquet(g, t0) {
    const n = 60, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = [], c = new THREE.Color([0xff5a5a, 0xffd54a, 0x5ab4ff, 0x7aff8a, 0xff7ae0][Math.floor(Math.random() * 5)]);
    const ox = (Math.random() - 0.5) * 0.6, oz = (Math.random() - 0.5) * 0.6;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), r = 0.35; v.push([ox / 1.6 + Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, oz / 1.6 + Math.sin(b) * Math.sin(a) * r]); col.set([c.r, c.g, c.b], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(geo, this.feu.clone()); g.add(p);
    return { p, v, t0 };
  }
}

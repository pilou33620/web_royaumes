// ─────────────────────────────────────────────────────────────
//  Une ville prête à l'emploi, pour un city builder :
//   - creerVille(el, grille, options) monte en une ligne la scène de Cités de l'archipel (tous ses systèmes, sur la grille donnée) ;
//   - e.ville pose les quartiers modernes (Quartiers.js) sur les cases, sans que le jeu connaisse le catalogue
//     (moderne_q_<id>, combinaisons de spécialités, ETATS, défrichage des cases, végétation qui repousse).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Engine } from './Engine.js';
import { Terrain } from './Terrain.js';
import { Vegetation } from './Vegetation.js';
import { Buildings, Roads, Rails, PowerLines, CATALOG } from './Buildings.js';
import { Ambiance } from './Ambiance.js';
import { Weather } from './Weather.js';
import { Particles } from './Particles.js';
import { Catastrophes } from './Catastrophes.js';
import { Secours } from './Secours.js';
import { Clouds } from './Clouds.js';
import { Vehicles } from './Vehicles.js';
import { LightPools } from './Lights.js';
import { Horizon } from './Horizon.js';
import { Ambient } from './Ambient.js';
import { Liaisons } from './Liaisons.js';
import { QuartiersVie } from './QuartiersVie.js';
import { Rivers } from './Rivers.js';
import { Pollution } from './Pollution.js';
import { Ferries } from './Ferries.js';
import { Relais } from './Relais.js';
import { Nocturne } from './Nocturne.js';
import { Ambiances } from './Ambiances.js';
import { Littoral } from './Littoral.js';
import { Especes } from './Especes.js';
import { Militaire } from './Militaire.js';
import { STYLE } from './models.js';
import { makeRng } from './noise.js';
import { SAISON } from './shared.js';
import { ETATS } from './Quartiers.js';
import { typeSpecialise } from './Specialites.js'; // (inscrit les spécialités au catalogue, avant Buildings)

/** La scène d'un city builder sur la grille donnée (generateMap, carteArchipel…), démarrée. options : celles de new Engine
 *  (quality, reglages, contenu — 'quartiers' par défaut), plus routes (le style des routes : 'bords' ou 'avenues', Roads.setStyle) et graine (le hasard du décor : arbres, nuages, horizon). */
export function creerVille(el, grille, { graine = 'ville', routes = 'bords', ...options } = {}) {
  const e = new Engine(el, { contenu: 'quartiers', ...options });
  e.weather = e.add(new Weather(e));
  e.ambiance = e.add(new Ambiance(e)); e.ambiance.setShadowSize?.(e.q.shadow);
  e.terrain = e.add(new Terrain(e));
  e.vegetation = new Vegetation(e);
  e.buildings = e.add(new Buildings(e));
  e.roads = new Roads(e, e.buildings.neonMat, e.buildings.winMat);
  e.rails = new Rails(e);
  e.trams = new Rails(e, { tram: true }); // (la voie fine des trams, au ras des routes)
  e.power = e.add(new PowerLines(e, e.buildings.bodyMat));
  e.vehicles = e.add(new Vehicles(e, e.buildings.bodyMat, e.buildings.winMat));
  e.particles = e.add(new Particles(e));
  e.catastrophes = e.add(new Catastrophes(e)); // (éruption, tornade, vague)
  e.secours = e.add(new Secours(e)); // (hélicoptère, sirène, feux de forêt)
  e.clouds = e.add(new Clouds(e));
  e.props = new THREE.Group(); e.scene.add(e.props);
  e.lights = e.add(new LightPools(e));
  e.horizon = new Horizon(e);
  e.ambient = e.add(new Ambient(e));
  e.liaisons = e.add(new Liaisons(e));
  e.quartiersVie = e.add(new QuartiersVie(e));
  e.rivers = e.add(new Rivers(e));
  e.pollution = e.add(new Pollution(e)); // (après Vegetation et Rivers : il salit leur feuillage et leurs rubans)
  e.ferries = e.add(new Ferries(e));
  e.relais = new Relais(e); // (rien à animer)
  e.nocturne = e.add(new Nocturne(e)); // (les quartiers ouverts la nuit)
  e.ambiances = e.add(new Ambiances(e)); // (le caractère des quartiers : fresques, fanions, filets…)
  e.especes = e.add(new Especes(e)); // (les animaux revenus)
  e.littoral = e.add(new Littoral(e)); // (quartiers inondés ou surélevés, plages et régate de l'été)
  e.militaire = e.add(new Militaire(e)); // (mode militaire : rien tant que le jeu n'appelle pas e.militaire.set)
  e.ville = e.add(new Ville(e));
  e.buildings.setPlotStyle('herbe'); e.buildings.setHouseStyle?.('moderne');
  STYLE.roads = 'goudron'; STYLE.quartiers = 'dense'; // (avant toute pose : les modèles des quartiers en dépendent)
  e.rig.maxDist = 520;
  e.grid = grille; e.terrain.build(grille); e.rivers.build(grille.chains || []); e.liaisons.dirty = true;
  e.vegetation.populate(grille, graine); e.clouds.layout(grille, graine); e.horizon.build(grille, graine);
  e.roads.setStyle(routes); e.rig.bounds = grille.extent * 0.85;
  e.start();
  return e;
}

/** Les quartiers et les routes d'une ville (e.ville). Les cases sont celles de e.grid.cells ; base : un id de QUARTIERS ('residentiel',
 *  'port'…) ; etat : un de ETATS ('niveau1', 'niveau2', 'niveau3', 'chantier', 'ruine', 'friche'). Le feuillage et les routes sont
 *  refaits une fois, à l'image suivante (ou tout de suite par refaire()), quel que soit le nombre de poses. */
export class Ville {
  constructor(e) { this.e = e; this.rng = makeRng('ville'); this.arbres = false; this.routes = false; } // rng : le hasard des arbres qui repoussent

  /** Pose (ou remplace) le quartier de la case ; le rend tel quel s'il est déjà là, en changeant seulement son état. Une spécialité
   *  sans dessin donne le quartier de base, un quartier sans dessin un champ. animer : il « pousse » (faux : posé d'un coup, au chargement). */
  poser(cell, base, { etat = 'niveau1', specialites = [], animer = true } = {}) {
    if (!ETATS.includes(etat)) throw new Error(`Ville : état inconnu ${etat}`);
    let type = typeSpecialise(base, specialites); if (!CATALOG[type]) type = `moderne_q_${base}`;
    if (!CATALOG[type]) type = 'champ';
    const it = cell.building;
    if (it?.type === type) { if (ETATS[it.variant] !== etat) this.etat(cell, etat); return it; }
    if (it) this.e.buildings.remove(cell);
    if (cell.road) { cell.road = false; this.routes = true; }
    this.defricher(cell);
    return this.e.buildings.add(cell, type, { force: true, variant: ETATS.indexOf(etat), animate: animer });
  }
  /** Retire le quartier de la case ; la nature y repousse (sauf sous une route). */
  retirer(cell) {
    if (!this.e.buildings.remove(cell)) return false;
    if (!cell.road) { this.e.vegetation.populateCell(cell, this.rng); this.arbres = true; }
    return true;
  }
  /** Le quartier de la case : { base, specialites, etat }, ou null. */
  quartier(cell) {
    const it = cell?.building, d = it && CATALOG[it.type];
    return d?.cat === 'quartiers' ? { base: d.quartier, specialites: d.specialites || [], etat: ETATS[it.variant] } : null;
  }
  /** Coupe le courant des quartiers de ces cases (indices) et le rend aux autres : fenêtres, enseignes et halos. */
  eteindre(cases) {
    const S = new Set(cases), { buildings: B, lights, modeles } = this.e; for (const it of B.items.values()) { const x = S.has(it.cell.i); if (!!it.eteint === x) continue; it.eteint = x; B.dirty.add(it.type); modeles?.eteindre(it.cell); if (lights) lights.dirty = true; }
  }
  /** L'eau manque dans les quartiers de ces cases (indices) : cultures jaunies, bassins à sec. */
  assecher(cases) { const S = new Set(cases); for (const it of this.e.buildings.items.values()) { const x = S.has(it.cell.i); if (!!it.sec !== x) { it.sec = x; this.e.modeles?.eteindre(it.cell); } } }
  /** Change l'état du quartier (il « pousse » de nouveau). */
  etat(cell, etat) { return this.e.quartiersVie.etat(cell, etat); }
  /** Met le quartier au niveau 1, 2 ou 3. */
  niveau(cell, n) { return this.etat(cell, 'niveau' + n); }
  /** Ajoute une spécialité au quartier (deux au plus ont un dessin), ou la retire. */
  ajouterSpecialite(cell, id) { const q = this.quartier(cell); return !!q && !!this.poser(cell, q.base, { etat: q.etat, specialites: [...new Set([...q.specialites, id])] }); }
  retirerSpecialite(cell, id) { const q = this.quartier(cell); return !!q && !!this.poser(cell, q.base, { etat: q.etat, specialites: q.specialites.filter(x => x !== id) }); }
  /** Joue un événement de vie : 'match', 'marche', 'noel'… (EVENEMENTS de QuartiersVie.js), sur la case ou le premier quartier qui convient, temps { delai, duree } en secondes. */
  evenement(type, cell, temps) { return this.e.quartiersVie.evenement(type, cell, temps); }
  /** Pose (oui) ou retire une route sur la case ; retirée, la nature y repousse (sauf sous un quartier). */
  route(cell, oui = true) {
    if (!!cell.road === oui) return;
    cell.road = oui; this.routes = true;
    if (oui) this.defricher(cell); else if (!cell.building) { this.e.vegetation.populateCell(cell, this.rng); this.arbres = true; }
  }
  /** Élargit (oui) la route de la case en avenue, ou la rend simple rue (style de routes 'avenues'). */
  avenue(cell, oui = true) { if (!!cell.avenue !== oui) { cell.avenue = oui; this.routes = true; } }
  /** Rend (oui) la rue de la case aux passants, ou aux voitures (style de routes 'avenues'). */
  pietonne(cell, oui = true) { if (!!cell.pieton !== oui) { cell.pieton = oui; this.routes = true; } }
  defricher(cell) { const V = this.e.vegetation; if (V.items.some(it => it.cell === cell)) { V.clearCell(cell); this.arbres = true; } }

  /** Refait le feuillage et les routes changés par les poses (sinon fait à l'image suivante). */
  refaire() {
    if (this.arbres) { this.arbres = false; this.e.vegetation.rebuild(); }
    if (this.routes) { this.routes = false; this.e.roads.rebuild(); this.e.emit('roads'); }
  }
  /** À chaque image : les poses en attente, et les fleuves suivent la météo (ils gèlent par grand froid, se troublent quand la pluie les gonfle). */
  update() {
    this.refaire(); const s = this.e.weather?.s; if (s) this.e.rivers?.setTint({ ice: s.ice, flood: Math.min(1, Math.max(0, s.level / 0.24)), winter: SAISON.v ? 0 : 0.3 });
  }
}

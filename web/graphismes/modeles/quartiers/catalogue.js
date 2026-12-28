// ─────────────────────────────────────────────────────────────────────────────
//  catalogue.js — Registre unifié des 197 modèles 3D (quartiers N1→N3,
//  variantes, 13 centres-villes personnalisés dont Brest, nature, transports,
//  routes, véhicules, monuments & décors).
// ─────────────────────────────────────────────────────────────────────────────
import { createKit } from './commun.js';
import { createNatureProps } from './nature_props.js';
import { createZones } from './zones.js';
import { createEnergieEau } from './energie_eau.js';
import { createTransports } from './transports.js';
import { createServicesLoisirs } from './services_loisirs.js';
import { createCentresVilles } from './centres_villes.js';
import { createQuartiersRefaits } from './quartiers_refaits.js';
import { createFermes } from './fermes.js';

export function createCatalogue(THREE) {
  const kit = createKit(THREE);
  const villes = createCentresVilles(kit);
  const packs = [
    createNatureProps(kit),
    createZones(kit),
    createEnergieEau(kit),
    createTransports(kit),
    createServicesLoisirs(kit),
    villes,
  ];

  const CATALOG = [];
  const builders = {};
  for (const p of packs) {
    for (const item of p.CATALOG) CATALOG.push(item);
    Object.assign(builders, p.builders);
  }

  const refaits = createQuartiersRefaits(kit, villes.makeLocal); const fermes = createFermes(kit, villes.makeLocal); Object.assign(builders, refaits.builders, fermes.builders); Object.assign(refaits.DESCRIPTIONS, fermes.DESCRIPTIONS); // (ceux-là remplacent l'ancien dessin du même id)
  for (const [q, nom, category] of [['barrage', 'Barrage', 'technique'], ['canal', 'Canal', 'transports'], ['camp', 'Camp militaire', 'militaire']]) for (const niveau of [1, 2, 3]) CATALOG.push({ id: `${q}_n${niveau}`, quartierId: q, niveau, variante: null, label: `${nom} ${niveau}`, category }); // (sans ancien dessin)
  for (const it of CATALOG) if (refaits.DESCRIPTIONS[it.id]) it.desc = refaits.DESCRIPTIONS[it.id];

  /** Liste ordonnée des 27 familles de quartiers (pour le Comparateur N1→N2→N3). */
  const QUARTIERS_MAP = new Map();
  for (const item of CATALOG) {
    if (!item.quartierId) continue;
    if (!QUARTIERS_MAP.has(item.quartierId)) {
      QUARTIERS_MAP.set(item.quartierId, {
        id: item.quartierId,
        category: item.category,
        items: [],
      });
    }
    QUARTIERS_MAP.get(item.quartierId).items.push(item);
  }
  const QUARTIERS = [...QUARTIERS_MAP.values()];

  function createById(id, seed = 42, opts = {}) {
    const fn = builders[id];
    if (!fn) throw new Error(`Modèle inconnu : ${id}`);
    return fn(seed, opts);
  }

  return {
    kit, makeLocal: villes.makeLocal,
    CATALOG,
    QUARTIERS,
    builders,
    createById,
    measure: kit.measure,
  };
}

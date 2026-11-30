// ─────────────────────────────────────────────────────────────
//  Biomes : couleurs du dessus des piliers, des flancs, et règles de décor.
//  Couleurs en sRGB (hexadécimal), converties en linéaire par Three.js.
// ─────────────────────────────────────────────────────────────

export const BIOMES = {
  deep:     { name: 'Océan profond', top: 0x2f6f8c, side: 0xdfe8ea },
  shallow:  { name: 'Lagon',         top: 0x9adbc7, side: 0xeef0ea },
  reef:     { name: 'Récif',         top: 0xe8907a, side: 0xf3e6dc, alt: [0xe8907a, 0xf2b25a, 0xd77aa8, 0x8fd6c4] },
  beach:    { name: 'Plage',         top: 0xebd49e, side: 0xf4ead6 },
  grass:    { name: 'Prairie',       top: 0x9cc44e, side: 0xf1ebe1 },
  meadow:   { name: 'Prairie humide',top: 0x84b84b, side: 0xf1ebe1 },
  forest:   { name: 'Forêt',         top: 0x6e9f40, side: 0xefe9de },
  jungle:   { name: 'Jungle',        top: 0x55913a, side: 0xeee8dc },
  savanna:  { name: 'Terre rouge',   top: 0xb86a43, side: 0xefe2d2 },
  desert:   { name: 'Désert',        top: 0xe4b66e, side: 0xf3e6cc },
  swamp:    { name: 'Prairie humide', top: 0x6f8a4c, side: 0xece6d6 },
  marsh:    { name: 'Marais',        top: 0x6f5f37, side: 0xe9e3d3 },
  tundra:   { name: 'Taïga',         top: 0xb7c8ad, side: 0xf3f4f1 },
  snow:     { name: 'Banquise',      top: 0xf3f6f9, side: 0xf7f9fb },
  rock:     { name: 'Rocher',        top: 0xa8a197, side: 0xd2ccc3 },
  volcanic: { name: 'Volcan',        top: 0x4a4250, side: 0x6c6478 },
};

export const isWater = (c) => c.h < 0;
export const isLand = (c) => c.h >= 0;

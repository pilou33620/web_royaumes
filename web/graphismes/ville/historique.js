// ─────────────────────────────────────────────────────────────
//  L'histoire des îles, pour les courbes : m.histo = { mois: [dates], v: [par île, une liste par mesure], marques: [par île, [mois, type]] }.
//  Un point par mois pendant 2 ans, puis un par trimestre (10 ans), un par an (50 ans), un tous les 4 ans : 100 ans tiennent en une centaine de
//  dates. Les valeurs sont gardées en entiers (echelle), sans clés répétées : la sauvegarde va dans localStorage.
// ─────────────────────────────────────────────────────────────
export const MESURES = {
  pop: { icone: '👥', nom: 'Population', unite: '', echelle: 1, lire: (i) => i.pop },
  tresor: { icone: '💰', nom: 'Trésor', unite: ' €', echelle: 100, lire: (i) => i.tresor },
  solde: { icone: '💶', nom: 'Solde du mois', unite: ' €', echelle: 10, lire: (i) => Object.values(i.finances).reduce((s, x) => s + (x || 0), 0) },
  bonheur: { icone: '😊', nom: 'Bonheur', unite: ' / 100', echelle: 1, lire: (i) => i.bonheur },
  pollution: { icone: '🏭', nom: 'Pollution des quartiers', unite: '', echelle: 0.1, lire: (i) => i.quartiers.reduce((s, q) => s + (q.recu?.pollution || 0), 0) / i.quartiers.length }, // (reçue en moyenne : 0, air pur ; au-delà de 3, on tousse)
};
const CLES = Object.keys(MESURES), MARQUES_MAX = 24; // (repères gardés par île)
/** Les événements marquants : l'icône et le mot du repère. */
export const MARQUES = {
  elu: ['🗳️', 'Réélu'], battu: ['🗳️', 'Battu aux élections'], epidemie: ['🦠', 'Épidémie'], eruption: ['🌋', 'Éruption'], razdemaree: ['🌊', 'Raz-de-marée'], inondation: ['💧', 'Grande crue'],
  seisme: ['🫨', 'Séisme'], tornade: ['🌪️', 'Tornade'], guerre: ['⚔️', 'Guerre'], jeux: ['🏟️', 'Les Jeux'], expo: ['🎡', 'Exposition universelle'],
};
/** L'espacement voulu (en mois) d'un point de cet âge ; chacun divise le suivant : un point gardé l'a toujours été. */
const pas = (age) => (age <= 24 ? 1 : age <= 120 ? 3 : age <= 600 ? 12 : 48);

/** Le relevé du mois, une fois tout calculé. */
export function relever(m) {
  const H = (m.histo ??= { mois: [], v: m.iles.map(() => CLES.map(() => [])), marques: m.iles.map(() => []) });
  H.mois.push(m.mois); m.iles.forEach((ile, k) => CLES.forEach((c, n) => H.v[k][n].push(Math.round(MESURES[c].lire(ile) / MESURES[c].echelle))));
  const garde = H.mois.map((t, k) => k === 0 || t % pas(m.mois - t) === 0); // (le premier point reste : le début de l'histoire)
  if (garde.includes(false)) { const tri = (l) => l.filter((_, k) => garde[k]); H.mois = tri(H.mois); H.v = H.v.map(l => l.map(tri)); }
  for (const x of m.evenements) if (MARQUES[x.type]) marquer(m, x.ile, x.type);
  for (const i of m.iles) if (i.mandat?.mois === m.mois) marquer(m, i.id, i.mandat.bloque ? 'battu' : 'elu');
  for (const g of m.guerres || []) if (g.debut === m.mois) for (const id of [g.a, g.b]) marquer(m, id, 'guerre');
  if (m.grand?.phase === 'fete' && m.grand.debut === m.mois) marquer(m, m.grand.hote, m.grand.type);
}
function marquer(m, ile, type) {
  const l = m.histo.marques[ile]; if (!l || l.some(([t, x]) => t === m.mois && x === type)) return;
  l.push([m.mois, type]); if (l.length > MARQUES_MAX) l.shift();
}
/** Les valeurs d'une mesure (clé de MESURES) pour une île, une par date de m.histo.mois. */
export const serie = (m, ile, cle) => (m.histo?.v[ile]?.[CLES.indexOf(cle)] || []).map(x => x * MESURES[cle].echelle);

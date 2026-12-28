// ─────────────────────────────────────────────────────────────
//  Le climat de l'archipel (option « vie ») : le CO₂ de toutes les îles s'accumule dans l'air et le réchauffe ; la nature en reprend un peu chaque mois.
//  m.climat = { stock (kt), deg (°C de plus qu'au départ), dit (le dernier palier annoncé) }. Plus chaud : canicules, tempêtes, crues et feux plus
//  fréquents (frequence, lu par gestion.js et feux.js), récoltes plus maigres. Des îles propres le font redescendre, en une vingtaine d'années.
// ─────────────────────────────────────────────────────────────
export const CLIMAT = { oubli: 1 / 240, parDegre: 65000, max: 5, evenements: 0.4, recolte: 0.05, paliers: [1, 2, 3] };
const r2 = (x) => Math.round(x * 100) / 100;
export const degres = (m) => m.climat?.deg || 0;
/** Combien de fois plus de canicules, de tempêtes, de crues et de feux de forêt. */
export const frequence = (m) => 1 + CLIMAT.evenements * degres(m);
export const recoltes = (m) => 1 - CLIMAT.recolte * degres(m);
const emissions = (m) => m.iles.reduce((s, i) => s + (i.co2 || 0), 0), versDeg = (stock) => Math.min(CLIMAT.max, stock / CLIMAT.parDegre);
/** Où en est le climat : { deg, vers (où il va si rien ne change), parts: [{ ile, co2, part }] de la plus polluante à la plus propre }. */
export function bilan(m) {
  const tot = emissions(m);
  return { deg: degres(m), vers: r2(versDeg(tot / CLIMAT.oubli)), frequence: frequence(m), parts: m.iles.map(i => ({ ile: i.id, co2: i.co2 || 0, part: tot ? (i.co2 || 0) / tot : 0 })).sort((a, b) => b.co2 - a.co2 || a.ile - b.ile) };
}
/** Le mois du climat, après le CO₂ des îles. noter(texte, genre). */
export function mois(m, noter) {
  const K = (m.climat ??= { stock: 0, deg: 0, dit: 0 }); K.stock = Math.round(K.stock * (1 - CLIMAT.oubli) + emissions(m)); K.deg = r2(versDeg(K.stock));
  const haut = CLIMAT.paliers.filter(p => K.deg >= p).length, bas = CLIMAT.paliers.filter(p => K.deg >= p - 0.2).length; // (0,2 °C de marge : pas d'annonce en va-et-vient)
  if (haut > K.dit) { K.dit = haut; noter(`🌡️ L’archipel s’est réchauffé de ${CLIMAT.paliers[haut - 1]} °C : canicules, tempêtes, crues et feux ${Math.round((frequence(m) - 1) * 100)} % plus fréquents`, 'mal'); }
  else if (bas < K.dit) { noter(`🌿 Le climat se calme : moins de ${CLIMAT.paliers[K.dit - 1]} °C de réchauffement`, 'bon'); K.dit = bas; }
}

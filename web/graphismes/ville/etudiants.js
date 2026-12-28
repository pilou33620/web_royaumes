// ─────────────────────────────────────────────────────────────
//  La vie étudiante (option « vie ») : les jeunes de l'archipel choisissent un campus. Des loyers bas, un tram ou un bus, des soirées et une ville
//  heureuse les attirent ; trop cher, ils vont chez le voisin. Ils font avancer la recherche ; chaque été, des diplômés restent travailler si la ville leur plaît.
//  État : ile.etudiants ; ile.talents (les diplômés restés : recherche, et travailleurs qualifiés de l'industrie de pointe).
// ─────────────────────────────────────────────────────────────
import { regle } from './conseil.js';
import { nuitEn } from './nuit.js';

export const ETUDIANTS = { places: 800, part: 0.03, arrive: 0.12, recherche: 1 / 500, talents: 1 / 900, diplome: 0.3, oubli: 0.006 };
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), campus = (ile) => ile.quartiers.filter(q => q.type === 'campus' && q.etat === 'actif');
export const places = (ile) => campus(ile).reduce((s, q) => s + ETUDIANTS.places * q.niveau, 0);
/** Ce qui attire ou repousse les étudiants : [[nom, points]…], autour de 0. ligne(q) : 'tram', 'bus' ou ''. */
export function raisons(ile, ligne) {
  const L = campus(ile), loyer = ile._t?.vie?.loyer ?? 100, n = L.length || 1, tram = L.filter(q => ligne(q) === 'tram').length / n, bus = L.filter(q => ligne(q) === 'bus').length / n, fete = ile.quartiers.some(nuitEn(ile));
  return [[loyer <= 105 ? 'Loyers abordables' : 'Loyers trop chers', Math.round(borne((110 - loyer) * 0.8, -40, 20))], [tram ? 'Tram au campus' : bus ? 'Bus au campus' : 'Campus sans bus ni tram', Math.round(20 * tram + 10 * bus - (tram + bus ? 0 : 10))],
    [fete ? 'Des soirées en ville' : 'Rien d’ouvert le soir', fete ? 15 : -5], ...(ile.quartiers.some(q => q.caractere === 'etudiant') ? [['Un quartier étudiant', 10]] : []), [ile.bonheur >= 55 ? 'Ville agréable' : 'Ville triste', Math.round(borne((ile.bonheur - 55) * 0.8, -20, 20))]];
}
export const attrait = (ile, ligne) => Math.max(0.1, 1 + raisons(ile, ligne).reduce((s, [, x]) => s + x, 0) / 60);
/** La recherche que font les étudiants et les diplômés restés. */
export const recherche = (ile) => (ile.etudiants || 0) * ETUDIANTS.recherche + (ile.talents || 0) * ETUDIANTS.talents;
/** Leur part parmi les travailleurs qualifiés. */
export const qualifies = (ile) => borne((ile.talents || 0) / Math.max(2000, ile.pop) * 2, 0, 0.3);
/** Un mois : les jeunes se répartissent entre les îles, selon les places et l'attrait. ligne(ile) → (q) → 'tram' | 'bus' | '' ; noter(texte, genre). */
export function mois(m, ligne, noter) {
  const pool = m.iles.reduce((s, i) => s + i.pop, 0) * ETUDIANTS.part * (regle(m, 'echanges') ? 1.5 : 1), W = m.iles.map(i => places(i) ** 0.8 * attrait(i, ligne(i))), tot = W.reduce((a, b) => a + b, 0);
  for (const i of m.iles) {
    const P = places(i), avant = i.etudiants || 0, vers = tot ? Math.min(P, pool * W[i.id] / tot) : 0; i.etudiants = Math.round(avant + (vers - avant) * ETUDIANTS.arrive); if (Math.abs(vers - i.etudiants) < 5) i.etudiants = Math.round(vers);
    i.talents = (i.talents || 0) * (1 - ETUDIANTS.oubli);
    if (m.mois % 12 === 6 && avant > 50) { // (juillet : les diplômes)
      const D = avant * ETUDIANTS.diplome, reste = borne(0.5 * attrait(i, ligne(i)) - Math.max(0, i._t.chomage - 0.1) * 2, 0.05, 0.9), n = Math.round(D * reste); i.talents += n;
      if (i.id === m.joueur) noter(`🎓 ${Math.round(D)} diplômés cette année : ${n} restent travailler dans votre ville`, reste >= 0.4 ? 'bon' : 'info');
    }
    i.talents = Math.round(i.talents * 10) / 10;
  }
}

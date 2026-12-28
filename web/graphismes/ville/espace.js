// ─────────────────────────────────────────────────────────────
//  Les missions spatiales (option « vie ») : le spatioport lance ce que le joueur choisit. On prépare quelques mois, puis la fusée part, ou rate : l'argent est perdu et le pas de
//  tir abîmé. Des essais avant le départ coûtent plus cher et prennent deux mois, mais divisent le risque par trois. ile.espace = { mission, orbite: { id: mois de fin }, reussis, rates }.
// ─────────────────────────────────────────────────────────────
import { alea } from './simulation.js';

export const ESPACE = { preparation: 3, risque: 0.25, appris: 0.03, mini: 0.05, essais: { cout: 1.3, mois: 2, risque: 0.35 }, degats: 3 };
export const MISSIONS_ESPACE = {
  meteo: { icone: '🛰️', nom: 'Satellite météo', cout: 8000, dure: 60, dit: 'Tempêtes et crues annoncées un mois plus tôt' },
  telecom: { icone: '📡', nom: 'Satellite de télécoms', cout: 12000, dure: 60, dit: '+450 € par mois', mensuel: 450 },
  observation: { icone: '🌍', nom: 'Satellite d’observation', cout: 10000, dure: 60, dit: 'Récoltes et pêche +20 %', champs: 0.2 },
  telescope: { icone: '🔭', nom: 'Télescope spatial', cout: 15000, dure: 60, dit: 'Recherche +30 %', bonus: { recherche: 0.3 } },
  equipage: { icone: '👩‍🚀', nom: 'Vol habité', cout: 25000, dure: 36, plus: 0.05, dit: 'La ville entière est fière : bonheur +5, touristes +25 %', bonus: { bonheur: 5, tourisme: 0.25 } },
};
/** Ce satellite tourne-t-il encore ? */
export const enOrbite = (m, ile, id) => (ile.espace?.orbite?.[id] || 0) > m.mois;
export const cout = (id, essais) => Math.round(MISSIONS_ESPACE[id].cout * (essais ? ESPACE.essais.cout : 1));
export const risque = (ile, id, essais) => Math.round(Math.max(ESPACE.mini, (ESPACE.risque + (MISSIONS_ESPACE[id].plus || 0) - ESPACE.appris * (ile.espace?.reussis || 0)) * (essais ? ESPACE.essais.risque : 1)) * 100) / 100;
const pas = (ile) => ile.quartiers.find(q => q.type === 'spatioport');
export function refus(m, ile, id, essais) {
  const q = pas(ile); if (!MISSIONS_ESPACE[id]) return 'Inconnu'; if (!q || q.etat !== 'actif') return 'Il faut un spatioport en service'; if (q.degats > 0) return 'Le pas de tir est à réparer'; if (ile.espace?.mission) return 'Une fusée se prépare déjà';
  if (enOrbite(m, ile, id) && ile.espace.orbite[id] > m.mois + 12) return 'Encore en service'; return ile.tresor < cout(id, essais) ? 'Pas assez d’argent' : '';
}
export function preparer(m, ile, id, essais = false) {
  const r = refus(m, ile, id, essais); if (r) return r; ile.tresor -= cout(id, essais); const E = (ile.espace ??= { orbite: {}, reussis: 0, rates: 0 });
  E.mission = { id, mois: ESPACE.preparation + (essais ? ESPACE.essais.mois : 0), risque: risque(ile, id, essais), cout: cout(id, essais) }; return '';
}
export function ajouterBonus(m, ile, bonus) { for (const id in ile.espace?.orbite) if (enOrbite(m, ile, id)) for (const [k, x] of Object.entries(MISSIONS_ESPACE[id].bonus || {})) bonus[k] = (bonus[k] || 0) + x; }
export function ajuster(v, q, ile) { if (ile.espace?.oeil && (q.type === 'agricole' || q.type === 'port') && v.prod.alimentation) v.prod.alimentation *= 1 + MISSIONS_ESPACE.observation.champs; }
/** Un mois : la fusée se prépare puis part, les satellites rapportent, les plus vieux s'éteignent. */
export function mois(m, ile, noter) {
  const E = ile.espace; if (!E) return; const q = pas(ile), M = E.mission;
  for (const id in E.orbite) if (E.orbite[id] <= m.mois) { delete E.orbite[id]; noter(`${MISSIONS_ESPACE[id].icone} ${MISSIONS_ESPACE[id].nom} : fin de service`, 'info'); }
  if (M && q?.etat === 'actif' && !(q.degats > 0) && !q.eteint && m.meteo !== 'tempete' && --M.mois <= 0) { // (pas de lancement dans la tempête ni sans courant : il attend)
    const X = MISSIONS_ESPACE[M.id], ok = alea(m.aleaEspace ??= { alea: m.alea }) >= M.risque; delete E.mission; E.dernier = { id: M.id, ok, mois: m.mois, cout: M.cout };
    m.evenements.push({ type: 'lancement', ile: ile.id, c: q.c, id: M.id, ok });
    if (ok) { E.orbite[M.id] = m.mois + X.dure; E.reussis++; noter(`🚀 Décollage réussi : ${X.nom}. ${X.dit}`, 'bon'); }
    else { E.rates++; q.degats = ESPACE.degats; ile.bonheur = Math.max(0, ile.bonheur - 4); noter(`💥 Lancement raté : ${X.nom} est perdu (${M.cout.toLocaleString('fr-FR')} €), le pas de tir est abîmé${M.id === 'equipage' ? ', l’équipage est sain et sauf' : ''}`, 'mal'); }
  }
  E.oeil = enOrbite(m, ile, 'observation') || undefined; const F = enOrbite(m, ile, 'telecom') ? MISSIONS_ESPACE.telecom.mensuel : 0; if (F) { ile.finances.espace = F; ile.tresor += F; }
}

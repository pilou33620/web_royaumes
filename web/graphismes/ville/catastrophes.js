// ─────────────────────────────────────────────────────────────
//  Simulation de ville : les catastrophes naturelles (éruption, raz-de-marée, grande crue, séisme, tornade), sans rendu.
//  Leur fréquence est choisie au début de la partie (m.catastrophes : CATASTROPHES de gestion.js) ; simulation.js appelle catastrophes()
//  chaque mois, après gestion.evenements. Protections : la digue (spécialité : crues et raz-de-marée, gestion.js protegeDigue), la sécurité
//  reçue (police et pompiers : séisme, tornade), l'hôpital (les blessés : gestion.js blesses). Les dégâts sont ceux des tempêtes
//  (q.degats, réparables) ; les plus graves (éruption, raz-de-marée) laissent plus souvent une ruine.
// ─────────────────────────────────────────────────────────────
import { CATASTROPHES, endommager, blesses, protegeDigue } from './gestion.js';

const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
const tirer = (A, l) => l[Math.floor(A() * l.length)];
/** Le cratère de l'île (une case de la carte), ou undefined : seules les îles volcaniques ont des éruptions. */
export const volcanDe = (m, id) => m.carte.iles[id].volcans?.[0];
const REPIT = 8; // mois sans nouvelle catastrophe sur une île après la précédente (même en « Fréquentes »)

/** Les chances par île et par mois en « Normales » (multipliées par CATASTROPHES[…].freq) ; s : le mois de l'année (0 : janvier).
 *  En tout, une île en subit une tous les quatre à cinq ans environ (deux fois plus souvent en « Fréquentes »). */
const CHANCES = {
  eruption: (m, ile) => (volcanDe(m, ile.id) != null ? 0.012 : 0),
  razdemaree: (m, ile) => (ile.quartiers.some(q => m.carte.cases[q.c].cote) ? 0.005 : 0),
  inondation: (m, ile, s) => (ile.quartiers.some(q => m.carte.cases[q.c].bordFleuve) ? ([2, 3, 4, 9, 10].includes(s) ? 0.008 : 0.002) : 0), // (comme les crues : printemps et automne)
  seisme: () => 0.006,
  tornade: (m, ile, s) => (s >= 3 && s <= 7 ? 0.014 : 0.002), // (d'avril à août)
};
const NOMS = { eruption: 'Éruption', razdemaree: 'Raz-de-marée', seisme: 'Séisme', tornade: 'Tornade' };

/** Le mois qui commence : l'éruption annoncée arrive, puis chaque île peut subir une catastrophe (A : le hasard, N : le journal). */
export function catastrophes(m, A, N) {
  const K = CATASTROPHES[m.catastrophes]?.freq ?? 1, s = m.mois % 12; // (le mois qui commence, comme gestion.js evenements)
  for (const a of m.alertes.filter(a => a.type === 'eruption' && a.mois <= m.mois)) for (const id of a.iles) frapper(m, A, N, 'eruption', m.iles[id]);
  m.alertes = m.alertes.filter(a => a.type !== 'eruption' || a.mois > m.mois);
  if (!K) return;
  for (const ile of m.iles) {
    if ((ile.calme || 0) > m.mois || m.alertes.some(a => a.iles.includes(ile.id) && a.type !== 'tempete' && a.type !== 'canicule')) continue; // (une crue ou une éruption attendue : pas une autre par-dessus)
    const type = Object.keys(CHANCES).find(k => A() < CHANCES[k](m, ile, s) * K); if (!type) continue;
    ile.calme = m.mois + REPIT;
    const moi = ile.id === m.joueur;
    if (type === 'eruption') { // un mois d'avance : le volcan gronde
      m.alertes.push({ type: 'eruption', mois: m.mois + 1, iles: [ile.id] }); m.evenements.push({ type: 'grondement', ile: ile.id, zone: [volcanDe(m, ile.id)] });
      N(moi ? 'Le volcan gronde : éruption attendue le mois prochain. Coulée au pied du volcan (3 cases), cendres jusqu’à 5 cases' : `Le volcan de ${ile.nom} gronde`, moi ? 'mal' : 'info', moi ? ile.id : undefined);
    } else if (type === 'inondation') { // la crue existante, renforcée (gestion.js) : annoncée un mois d'avance
      m.alertes.push({ type: 'crue', forte: true, mois: m.mois + 1, iles: [ile.id] });
      N(moi ? 'Alerte : grande crue du fleuve le mois prochain ; elle peut noyer plusieurs quartiers du bord (une digue protège son quartier et ses voisins)' : `Météo : grande crue annoncée à ${ile.nom}`, moi ? 'mal' : 'info', moi ? ile.id : undefined);
    } else frapper(m, A, N, type, ile);
  }
}

/** La catastrophe `type` (eruption, razdemaree, seisme, tornade) frappe l'île maintenant ; rend les quartiers touchés.
 *  m.evenements reçoit un événement par quartier touché, et un pour l'image : { type, ile, zone: [cases] } (le cratère, la côte, le trajet…). */
export function frapper(m, A, N, type, ile) {
  const C = m.carte.cases, qs = ile.quartiers.filter(q => q.etat === 'actif' && q.type !== 'centre'), touches = [], ev = { type, ile: ile.id, zone: [] };
  const abimer = (q, pRuine, duree) => { endommager(m, A, N, ile, q, type, pRuine, duree); touches.push(q); };
  const sec = (q) => 1 + (q.recu?.securite || 0); // (police et pompiers tout près : moins de quartiers touchés, moins gravement)
  let digues = 0;
  m.evenements.push(ev);
  if (type === 'eruption') {
    const v = volcanDe(m, ile.id); if (v == null) return touches; ev.zone = [v];
    for (const q of qs) { const d = dist(C[q.c], C[v]); if (d <= 3) abimer(q, 0.35, 4 + A() * 2); else if (d <= 5 && A() < 0.5) abimer(q, 0, 2 + A()); } // (la coulée, puis les cendres)
  } else if (type === 'razdemaree') {
    ev.zone = m.carte.iles[ile.id].cases.filter(c => C[c].cote);
    for (const q of qs) if (C[q.c].cote && A() < 0.7) { if (protegeDigue(m, ile, q.c)) digues++; else abimer(q, 0.25, 3 + A() * 2); }
  } else if (type === 'seisme') {
    ev.zone = [ile.quartiers[0].c];
    for (const q of qs) if (touches.length < 6 && A() < 0.3 / sec(q)) abimer(q, 0.04 / sec(q), 2 + A() * 2); // (des dégâts dispersés)
  } else if (type === 'tornade') {
    ev.zone = trajetTornade(m, A, ile.id); const sur = new Set(ev.zone);
    for (const q of qs) if (sur.has(q.c) && A() < 0.85 / sec(q)) abimer(q, 0.05 / sec(q), 2 + A() * 2);
  }
  const moi = ile.id === m.joueur, pompiers = ile.quartiers.some(q => q.etat === 'actif' && q.type === 'securite');
  if (digues) N(`${NOMS[type]} : ${digues} quartier${digues > 1 ? 's' : ''} à l’abri derrière la digue`, 'bon', ile.id);
  if (touches.length) blesses(m, N, ile, touches.length, type); else N(`${NOMS[type]} : aucun quartier touché`, 'bon', ile.id);
  if (moi && (type === 'seisme' || type === 'tornade')) N(pompiers ? `${NOMS[type]} : police et pompiers ont limité les dégâts autour d’eux` : `${NOMS[type]} : sans police ni pompiers, les secours tardent (bâtissez « Police et pompiers »)`, pompiers ? 'info' : 'mal', ile.id);
  if (!moi) N(`${NOMS[type]} à ${ile.nom}${touches.length ? ` : ${touches.length} quartier${touches.length > 1 ? 's' : ''} touché${touches.length > 1 ? 's' : ''}` : ''}`, 'info');
  return touches;
}

/** Le trajet d'une tornade sur l'île id : d'une case de la côte à une autre, loin en face, en marche au hasard (deux pas sur trois vers
 *  le but, sinon de côté ou en arrière). Rend les cases dans l'ordre. */
export function trajetTornade(m, A, id) {
  const C = m.carte.cases, bord = m.carte.iles[id].cases.filter(c => C[c].cote), a = tirer(A, bord);
  const loin = [...bord].sort((x, y) => dist(C[a], C[y]) - dist(C[a], C[x])), b = tirer(A, loin.slice(0, Math.max(1, Math.floor(loin.length / 4))));
  const t = [a]; let c = a;
  while (c !== b && t.length < 4 * dist(C[a], C[b]) + 4) {
    const v = C[c].v.filter(n => C[n].ile === id), d = dist(C[c], C[b]), vers = v.filter(n => dist(C[n], C[b]) < d); if (!v.length) break; // (une pointe isolée)
    c = vers.length && A() < 0.67 ? tirer(A, vers) : tirer(A, v); t.push(c);
  }
  return t;
}

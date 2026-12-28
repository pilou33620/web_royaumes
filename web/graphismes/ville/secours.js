// ─────────────────────────────────────────────────────────────
//  Simulation de ville : les secours, sans rendu. Les équipes (casernes et hôpitaux en service, une par niveau) partent d'elles-mêmes vers les
//  quartiers sinistrés du mois : réparations plus rapides, moins de bonheur perdu, moins de victimes (secourir). S'y ajoutent l'évacuation avant une
//  catastrophe annoncée (alerte.evac : les îles qui évacuent ; q.evacue : le quartier est vide ce mois-ci), l'exercice annuel (ile.exercice : le
//  mois où il expire), l'entraide entre îles amies (ile.sinistre, ile.prete) et la carte des risques (danger, couverture).
//  m.interventions : les trajets du mois, pour l'image : [{ ile, c, de: [cases], helico: case ou null, aide?: île qui aide, feu? }].
//  Son propre hasard (m.aleaSecours) : le reste de la partie garde le sien.
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { budgetDe, efficacite, protegeDigue } from './gestion.js';
import { volcanDe } from './catastrophes.js';
import { feux, forets } from './feux.js';
import { alea, embargo, modRel, relation } from './simulation.js';

const PORTEE = 3, LOIN = 4, AMIE = 20; // cases couvertes à plein, puis en baisse sur LOIN cases ; relation d'une île amie
export const EXERCICE = { mois: 12, portee: 2 };
const SINISTRES = { tempete: 'la tempête', crue: 'la crue', inondation: 'la grande crue', seisme: 'le séisme', tornade: 'la tornade', razdemaree: 'le raz-de-marée', eruption: 'l’éruption', feu: 'le feu de forêt', incendie: 'l’incendie', accident: 'l’accident industriel' };
const SANS_BLESSES = ['tempete', 'crue', 'feu']; // (gestion.js blesses ne compte que les autres, plus graves : ici, −2 de bonheur par quartier, moitié moins avec un hôpital)
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
const hasard = (m) => () => alea(m.aleaSecours ??= { alea: m.alea });

// ── Les équipes ──────────────────────────────────────────────
const sources = (ile, type) => ile.quartiers.filter(q => (type ? q.type === type : q.type === 'securite' || q.type === 'hopital') && q.etat === 'actif');
/** Une équipe prêtée le mois dernier ou ce mois-ci : la moitié des secours manque. */
const pretee = (m, ile) => ile.prete != null && m.mois - ile.prete <= 1;
export const entraine = (m, ile) => (ile.exercice || 0) > m.mois;
/** Les équipes prêtes à partir : { pompiers, ambulances, helico (la case d'où il décolle, ou null), total }. L'hélicoptère : une caserne, ou un hôpital de niveau 2 (héliport). */
export function equipes(m, ile) {
  const n = (t) => sources(ile, t).reduce((s, q) => s + q.niveau, 0), pompiers = n('securite'), ambulances = n('hopital');
  const h = sources(ile, 'hopital').find(q => q.niveau >= 2) || sources(ile, 'securite')[0];
  return { pompiers, ambulances, helico: h ? h.c : null, total: Math.ceil((pompiers + ambulances) / (pretee(m, ile) ? 2 : 1)) };
}
/** Ce que les secours couvrent sur la case c, de 0 à 1 (la distance, le budget, l'exercice, l'équipe prêtée ; l'hélicoptère va partout). */
export function couverture(m, ile, c, type) {
  const C = m.carte.cases, P = PORTEE + (entraine(m, ile) ? EXERCICE.portee : 0), loin = equipes(m, ile).helico != null ? 0.4 : 0; let x = 0;
  for (const q of sources(ile, type)) { const d = dist(C[q.c], C[c]), f = Math.max(0, 1 - Math.max(0, d - P) / LOIN); x = Math.max(x, Math.max(f, loin) * Math.min(1.2, efficacite(budgetDe(ile, q.type === 'hopital' ? 'sante' : 'securite')))); }
  return Math.min(1, x) * (pretee(m, ile) ? 0.5 : 1);
}

// ── Les zones dangereuses et l'évacuation ────────────────────
/** Le danger d'une case, de 0 à 1 : fleuve et côte sans digue, volcan, forêt (si les catastrophes sont permises). */
export function danger(m, ile, c) {
  const C = m.carte.cases, k = C[c], v = volcanDe(m, ile.id), libre = m.catastrophes !== 'aucune', d = v != null && libre ? dist(k, C[v]) : 99, F = libre && bois(m, ile);
  return Math.max(d <= 3 ? 1 : d <= 5 ? 0.55 : 0, (k.bordFleuve || k.cote) && !protegeDigue(m, ile, c) ? (k.bordFleuve ? 0.75 : 0.55) : 0, F && (F.has(c) || k.v.some(n => F.has(n))) ? 0.45 : 0,
    (m.feux || []).some(f => f.cases.some(x => x === c || k.v.includes(x))) ? 1 : 0);
}
const bois = (m, ile) => (ile._bois?.mois === m.mois ? ile._bois : (ile._bois = Object.assign(new Set(forets(m, ile)), { mois: m.mois }))); // (une fois par mois : le calque le demande pour chaque case)
/** Les quartiers que menace l'alerte a sur l'île. */
export function menaces(m, ile, a) {
  const C = m.carte.cases, v = volcanDe(m, ile.id);
  const dedans = { tempete: (c) => C[c].cote, crue: (c) => C[c].bordFleuve && !protegeDigue(m, ile, c), eruption: (c) => v != null && dist(C[c], C[v]) <= 5 }[a.type];
  return dedans ? ile.quartiers.filter(q => q.type !== 'centre' && q.etat === 'actif' && !(a.type === 'crue' && TYPES[q.type].fleuve) && dedans(q.c)) : [];
}
/** Les alertes dont on peut évacuer la zone. */
export const aEvacuer = (m, ile) => (m.alertes || []).filter(a => a.mois > m.mois && a.iles.includes(ile.id) && ['tempete', 'crue', 'eruption'].includes(a.type));
/** Prépare (oui) ou annule l'évacuation avant l'alerte du type donné ; '' ou la raison du refus. */
export function evacuer(m, ile, type, oui) {
  const a = aEvacuer(m, ile).find(a => a.type === type); if (!a) return 'Aucune alerte de ce genre';
  if (oui && !menaces(m, ile, a).length) return 'Aucun quartier dans la zone menacée';
  a.evac = [...(a.evac || []).filter(i => i !== ile.id), ...(oui ? [ile.id] : [])]; return '';
}
export const evacue = (a, ile) => !!a.evac?.includes(ile.id);

// ── L'exercice annuel et l'entraide ──────────────────────────
export const coutExercice = (ile) => Math.round((1500 + ile.pop * 0.15) / 100) * 100;
export function exercice(m, ile) {
  if (!sources(ile).length) return 'Il faut une caserne ou un hôpital en service';
  if (entraine(m, ile)) return `Équipes déjà entraînées (encore ${ile.exercice - m.mois} mois)`;
  const cout = coutExercice(ile); if (ile.tresor < cout) return 'Pas assez d’argent';
  ile.tresor -= cout; ile.exercice = m.mois + EXERCICE.mois; return '';
}
/** Pourquoi l'île `de` ne peut pas envoyer une équipe à l'île `vers` ('' si elle peut). */
export function raisonAide(m, de, vers) {
  if (!sources(de).length) return 'Il faut une caserne ou un hôpital en service';
  if (de === vers || !vers?.sinistre || m.mois - vers.sinistre.mois > 1) return 'Cette île n’a pas besoin d’aide';
  if (vers.sinistre.aide != null) return `Déjà aidée par ${m.iles[vers.sinistre.aide].nom}`;
  if (relation(m, de.id, vers.id) < AMIE || embargo(m, de.id, vers.id)) return `Pas assez amie (relation ${AMIE} au moins)`;
  if (pretee(m, de)) return 'Votre équipe est déjà partie'; return '';
}
/** Les îles sinistrées et amies que l'île peut aider. */
export const amisSinistres = (m, ile) => m.iles.filter(i => !raisonAide(m, ile, i));
/** Envoie une équipe : les trois quartiers les plus abîmés gagnent deux mois, les deux îles se rapprochent ; ici, les secours sont réduits de moitié jusqu'au mois prochain. */
export function aider(m, de, vers, N) {
  const r = raisonAide(m, de, vers); if (r) return r;
  de.prete = m.mois; vers.sinistre.aide = de.id; vers.bonheur = Math.min(100, vers.bonheur + 2); modRel(m, de.id, vers.id, de.ia && vers.ia ? 4 : 12); // (moins entre IA : elles s'aident souvent)
  const l = vers.quartiers.filter(q => q.degats > 0).sort((a, b) => b.degats - a.degats).slice(0, 3); for (const q of l) if ((q.degats -= 2) <= 0) delete q.degats;
  (m.interventions ??= []).push({ ile: vers.id, c: l[0]?.c ?? vers.quartiers[0].c, de: [], helico: equipes(m, de).helico, aide: de.id });
  if (vers.id === m.joueur) N?.(`Entraide : ${de.nom} vous envoie une équipe de secours (réparations 2 mois plus vite)`, 'bon', vers.id); else if (de.id !== m.joueur) N?.(`Entraide : ${de.nom} envoie une équipe à ${vers.nom}`, 'info');
  return '';
}

// ── Le mois ──────────────────────────────────────────────────
/** Le début du mois, avant les événements : les évacués d'hier rentrent, ceux d'une catastrophe qui arrive partent. */
export function debut(m, N) {
  m.interventions = [];
  for (const ile of m.iles) {
    for (const q of ile.quartiers) delete q.evacue;
    if (ile.exercice === m.mois) { delete ile.exercice; N('L’entraînement des secours a un an : un nouvel exercice les garderait au mieux (onglet 🚨 Secours)', 'info', ile.id); }
  }
  for (const a of m.alertes || []) if (a.mois <= m.mois) for (const id of a.evac || []) {
    const l = menaces(m, m.iles[id], a); for (const q of l) q.evacue = 1;
    if (l.length) N(`Évacuation : ${l.length} quartier${l.length > 1 ? 's' : ''} à l’abri, à l’arrêt ce mois-ci`, 'info', id);
  }
}
/** Après les catastrophes du mois : les feux de forêt, puis les secours de chaque île, et l'appel des îles amies. */
export function mois(m, N) {
  feux(m, hasard(m), N);
  for (const ile of m.iles) secourir(m, ile, N);
  for (const f of m.feux) { const E = equipes(m, m.iles[f.ile]), s = sources(m.iles[f.ile], 'securite')[0]; if (s) m.interventions.push({ ile: f.ile, c: f.cases[0], de: [], helico: E.helico ?? s.c, feu: true }); }
  const j = m.iles[m.joueur]; if (j) for (const i of amisSinistres(m, j)) if (i.sinistre.mois === m.mois) N(`${i.nom}, île amie, est sinistrée : vous pouvez lui envoyer une équipe (onglet 🚨 Secours)`, 'info', j.id);
}
/** Les secours de l'île vers ses quartiers sinistrés du mois (m.evenements avec une case), les plus abîmés d'abord, tant qu'il reste des équipes. */
export function secourir(m, ile, N) {
  const evs = m.evenements.filter(x => x.ile === ile.id && x.c != null && SINISTRES[x.type] && !x.vu); if (!evs.length) return;
  for (const x of evs) x.vu = 1;
  const touches = [...new Map(evs.map(x => [x.c, x])).values()].map(x => ({ x, q: ile.quartiers.find(q => q.c === x.c) })).filter(t => t.q); if (!touches.length) return;
  const legers = touches.filter(t => SANS_BLESSES.includes(t.x.type)).length;
  if (legers) { const p = Math.min(ile.bonheur, 2 * legers / (sources(ile, 'hopital').length ? 2 : 1)); ile._perte = (ile._perte || 0) + p; ile.bonheur -= p; N(`Après ${SINISTRES[touches[0].x.type]} : bonheur −${p.toLocaleString('fr-FR')}`, 'mal', ile.id); }
  const type = touches[0].x.type, ruines = (t) => t === 'incendie' || t === 'accident', A = hasard(m), E = equipes(m, ile), fort = entraine(m, ile) ? 0.65 : 0.5, C = m.carte.cases;
  if (touches.some(t => !ruines(t.x.type))) ile.sinistre = { mois: m.mois };
  let n = 0, aides = 0, gagnes = 0, sauves = 0, victimes = 0, evitees = 0; const evac = touches.filter(t => t.q.evacue).length / touches.length;
  for (const { x, q } of touches.sort((a, b) => (b.q.degats || 9) - (a.q.degats || 9))) {
    const f = n < E.total ? couverture(m, ile, q.c) : 0, v = ile.pop / ile.quartiers.length * (q.etat === 'ruine' ? 0.02 : 0.008) * (1 - 0.5 * f);
    victimes += q.evacue ? v * 0.1 : v; evitees += q.evacue ? v * 0.9 : 0;
    if (!f) continue; n++; aides += f;
    const pres = (t) => sources(ile, t).filter(s => s !== q).sort((a, b) => dist(C[a.c], C[q.c]) - dist(C[b.c], C[q.c]))[0]?.c;
    m.interventions.push({ ile: ile.id, c: q.c, de: [pres('securite'), pres('hopital')].filter(c => c != null), helico: E.helico === q.c ? null : E.helico });
    if (ruines(x.type) && q.etat === 'ruine') { if (A() < (fort + 0.1) * f) { q.etat = 'actif'; q.degats = 3; sauves++; } } // (arrivés à temps : abîmé, pas perdu)
    else if (q.degats > 1) { const d = Math.max(1, Math.round(q.degats * (1 - fort * f))); gagnes = Math.max(gagnes, q.degats - d); q.degats = d; }
  }
  ile.pop = Math.max(0, ile.pop - (victimes = Math.round(victimes)));
  // le bonheur perdu (gestion.js blesses) revient en partie : évacués, puis secourus
  const perte = ile._perte || 0, rendu = Math.round(perte * (1 - (1 - 0.75 * evac) * (1 - 0.5 * aides / touches.length)) * 10) / 10; ile._perte = 0; ile.bonheur = Math.min(100, ile.bonheur + rendu);
  const nb = (k, t) => `${k} ${t}${k > 1 ? 's' : ''}`;
  if (sauves) N(`Pompiers : ${nb(sauves, 'quartier')} ${sauves > 1 ? 'sauvés' : 'sauvé'} de ${SINISTRES[type]} (abîmé, réparable)`, 'bon', ile.id);
  else if (n) N(`Secours après ${SINISTRES[type]} : ${nb(n, 'quartier')} sur ${touches.length}${gagnes ? `, réparation${n > 1 ? 's' : ''} ${gagnes} mois plus vite` : ''}${rendu ? `, bonheur +${rendu.toLocaleString('fr-FR')}` : ''}`, 'bon', ile.id);
  else if (!ruines(type)) N('Aucune équipe de secours : bâtissez « Police et pompiers » ou un hôpital', 'mal', ile.id);
  if (victimes) N(`${SINISTRES[type][0].toUpperCase() + SINISTRES[type].slice(1)} : ${nb(victimes, 'victime')}${evitees >= 1 ? ` (l’évacuation en a évité ${Math.round(evitees)})` : ''}`, 'mal', ile.id);
}

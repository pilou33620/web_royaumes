// Les quartiers des jeux (clés « q_<id> » de etat.batiments : q_centre, q_residentiel, q_port…) posés par le système de bâtiments du
// moteur (Buildings), au lieu d'être redessinés à part : ils ont toute la vie du moteur — pièces animées, fumées, fenêtres la nuit,
// passants et voitures aux heures de pointe, rues raccordées entre quartiers voisins (Liaisons), chantier, niveaux et ruine, jour de
// marché, cortège, vue « carte » au dézoom (QuartiersVie) — et le trafic d'époque (Vehicles) roule sur les routes du jeu et à travers eux.
import { moteur as e } from './scene.js';
import { CATALOG } from '../engine/Buildings.js';
import { makeRng } from '../engine/noise.js';
import { ETATS, vehicule } from '../engine/Quartiers.js';

const niveaux = new Map(); // case → niveau voulu (1 à 3), que QuartiersVie atteint en passant par un court chantier
let sigTrafic = '', tour = null;
e.quartiersVie.croissance = it => niveaux.get(it.cell.i) || 0;

/** Le niveau d'un quartier (1 à 3) : selon ses améliorations (n), ou, pour le centre-ville, le rang de sa ville (Hameau 1 … Cité 5). */
function niveauDe(b, etat, n) {
  if (b.cle === 'q_centre') return Math.min(3, Math.ceil((etat.villes.find(v => v.case === b.case)?.niveau || 1) * 3 / 5));
  return n <= 1 ? 1 : n <= 3 ? 2 : 3;
}

/** Met les quartiers du moteur d'accord avec l'état (après plateau.majEtat : les routes des cases sont à jour). */
export function majQuartiersMoteur(etat) {
  const B = e.buildings, QV = e.quartiersVie, g = e.grid;
  if (!g) return;
  const ep = etat.epoque.cle, nb = new Map(), vus = new Set();
  for (const a of etat.ameliorations || []) nb.set(a.case, (nb.get(a.case) || 0) + 1);
  niveaux.clear();
  for (const b of etat.batiments) {
    if (!b.cle.startsWith('q_')) continue;
    const cell = g.cells[b.case], q = b.cle.slice(2), type = CATALOG[`${ep}_q_${q}`] ? `${ep}_q_${q}` : `${ep}_q_centre`;
    const n = niveauDe(b, etat, nb.get(b.case) || 0);
    const voulu = b.reste > 0 ? 'chantier' : b.arret != null ? 'ruine' : ETATS[n - 1]; // (pillé ou saboté : en ruine)
    vus.add(b.case);
    let it = cell.building;
    if (it && it.type !== type) { B.remove(cell); it = null; } // (une autre époque)
    if (!it) {
      cell.road = false; // (une route du jeu y mène : ses rues la prolongent)
      const rot = CATALOG[type].rule === 'coast' ? b.face || 0 : Math.round((b.face || 0) / (Math.PI / 3)) * Math.PI / 3; // le port, quai vers la mer
      B.add(cell, type, { variant: ETATS.indexOf(voulu), rot, force: true });
      continue;
    }
    if (voulu.startsWith('niveau')) niveaux.set(b.case, n);
    if (it.fin) continue; // (QuartiersVie le fait grandir : court chantier en cours)
    const v = ETATS[it.variant];
    if (v !== voulu && !(v.startsWith('niveau') && voulu.startsWith('niveau') && voulu > v)) QV.etat(cell, voulu); // (monter d'un niveau : par la croissance)
  }
  for (const it of [...B.items.values()]) if (!vus.has(it.cell.i)) B.remove(it.cell);
  // le trafic d'époque (charrettes, carrosses, puis voitures), refait quand les routes ou les quartiers changent
  const routes = g.cells.filter(c => c.road), sig = `${ep}|${routes.length}|${B.items.size}`;
  if (sig !== sigTrafic) {
    sigTrafic = sig;
    e.vehicles.clear();
    e.vehicles.addCars(Math.round((routes.length + B.items.size) / 4), makeRng('trafic' + sig), k => vehicule(ep, k));
  }
  // un mois nouveau : parfois un cortège sur la place du gouvernement (le jour de marché revient seul chaque samedi)
  if (tour != null && etat.tour !== tour && Math.random() < 0.3) QV.evenement('cortege');
  tour = etat.tour;
}

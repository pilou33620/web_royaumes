// ─────────────────────────────────────────────────────────────────────────────
//  quartiers_refaits.js — Les quartiers redessinés après discussion (page « Les « Bof », on en discute ») :
//  gare, transports, tourisme, parc aquatique, théâtre, base militaire, sécurité, hôpital, dessalement, décharge, école, industries de pointe.
//  Peu de gros éléments bien lisibles, posés sur un plan (villes_plan.js : rien ne se chevauche, rien ne dépasse), le même sujet qui grandit
//  d'un niveau à l'autre. Autour de l'îlot, une rue en anneau où passent les voitures et les trams du jeu ; des objets animés
//  (group.userData.trajet, pièces 'helice', 'radar').
// ─────────────────────────────────────────────────────────────────────────────
import { createPlan, rect, disque, Y, tourAnneau } from './villes_plan.js';
import { STYLES, toit, croupe, fen, fen4, coupole, verre, antenne, technique, jardin, statue, bateau } from './villes_lieux.js';

const PI = Math.PI, Q = PI / 2;
const BLANC = 0xf6f4ee, CREME = 0xeadfc8, PIERRE = 0xe4d6b8, GRIS = 0xc9cdd2, SOMBRE = 0x3c4250, VITRE = 0x9fc3da, ROUGE = 0xd0402f, BLEU = 0x2f6fc4, VERT = 0x78a848, ARDOISE = 0x56606c, BOIS = 0xd9b27c, PAILLE = 0xd8b060, SABLE = 0xecd4a4;

// ── Les morceaux ─────────────────────────────────────────────────────────────
const auto = (T, x, z, ry = 0, col = BLANC, y = 0) => { T.box(0.021, 0.011, 0.044, col, { x, y: y + 0.004, z, ry }); T.box(0.018, 0.009, 0.022, 0x35404e, { x, y: y + 0.015, z, ry }, 'winWarm'); };
/** Un fourgon ou un camion : cabine cab, caisse col, longueur l. */
const camion = (T, x, z, ry = 0, col = BLANC, cab = col, l = 0.075) => {
  const c = Math.cos(ry), s = Math.sin(ry), en = (d) => ({ x: x + s * d, z: z + c * d, ry });
  T.box(0.028, 0.03, l * 0.68, col, { ...en(-l * 0.15), y: 0.007 }); T.box(0.026, 0.024, l * 0.24, cab, { ...en(l * 0.36), y: 0.007 }); T.box(0.0265, 0.009, l * 0.16, 0x35404e, { ...en(l * 0.4), y: 0.019 }, 'winWarm'); for (const d of [-0.32, 0.3]) T.box(0.03, 0.011, 0.012, 0x26282e, en(l * d));
};
/** Un bus, une voiture de tram ou de train, avant vers +z, au milieu du repère. */
const caisse = (T, l, col, { w = 0.034, h = 0.036, toitCol = BLANC, nez = 0, bas = null } = {}) => {
  T.box(w * 0.8, 0.008, l * 0.9, 0x2c2e34); T.box(w, h * 0.42, l, bas ?? col, { y: 0.006 }); T.box(w * 0.99, h * 0.34, l * 0.985, 0x2f3d4c, { y: 0.006 + h * 0.42 }, 'winWarm'); T.box(w, h * 0.24, l, toitCol, { y: 0.006 + h * 0.76 }); T.box(w * 0.5, 0.005, l * 0.5, GRIS, { y: 0.006 + h });
  for (let k = -1; k <= 1; k++) T.box(w + 0.001, h * 0.36, 0.005, col, { y: 0.006 + h * 0.41, z: k * l * 0.29 });
  if (nez) { T.tronc(w, h * 0.9, nez * 2, w * 0.7, nez * 0.7, col, { y: 0.006, z: l / 2 }); T.box(w * 0.6, h * 0.22, nez * 1.5, 0x2f3d4c, { y: h * 0.62, z: l / 2 + nez * 0.12 }, 'winWarm'); }
};
/** Deux rails sur leur ballast, le long de x, de x0 à x1. */
const voie = (T, x0, x1, z, { ballast = 0x9a8f84, w = 0.07, y = 0 } = {}) => {
  const l = x1 - x0, x = (x0 + x1) / 2; if (ballast) T.box(l, 0.004, w, ballast, { x, y, z }); for (let u = x0 + 0.012; u < x1; u += 0.026) T.box(0.008, 0.0055, w * 0.76, 0x6a4a36, { x: u, y, z }); for (const s of [-1, 1]) T.box(l, 0.009, 0.004, 0xaeb4be, { x, y, z: z + s * w * 0.27 }); // (mat : en métal, au soleil, tout le faisceau éblouissait)
};
const quai = (T, x0, x1, z, w, col = 0xd8d2c4) => { const l = x1 - x0, x = (x0 + x1) / 2; T.box(l, 0.018, w, col, { x, z }); for (const s of [-1, 1]) T.box(l, 0.0005, 0.006, 0xf2c94c, { x, y: 0.018, z: z + s * (w / 2 - 0.006) }); };
/** Un auvent plat sur ses poteaux. */
const auvent = (T, w, d, h, col, { x = 0, z = 0, n = 4, pied = GRIS, ep = 0.007 } = {}) => { T.box(w, ep, d, col, { x, y: h, z }); for (let i = 0; i < n; i++) T.cyl(0.004, 0.004, h, 6, pied, { x: x + (n > 1 ? (i / (n - 1) - 0.5) * w * 0.88 : 0), z }, 'metal'); };
/** Une verrière en berceau, le long de x : arcs blancs et verre. */
const verriere = (T, l, r, h, { x = 0, z = 0, y = 0, n = 6, col = BLANC } = {}) => {
  const seg = 12, P = (i) => { const a = (i / seg) * PI; return [Math.sin(a) * h + y, z + Math.cos(a) * r]; };
  for (let k = 0; k <= n; k++) { const u = x - l / 2 + (k / n) * l; for (let i = 0; i < seg; i++) { const [y0, z0] = P(i), [y1, z1] = P(i + 1); T.rod(u, y0, z0, u, y1, z1, 0.005, 0.005, col); } }
  for (let i = 0; i < seg; i++) { const [y0, z0] = P(i), [y1, z1] = P(i + 1), d = Math.hypot(y1 - y0, z1 - z0); T.box(l, 0.002, d, 0xb8dcf0, { x, y: (y0 + y1) / 2, z: (z0 + z1) / 2, rx: -Math.atan2(y1 - y0, z1 - z0), centerY: true }, 'verriere'); }
};
const horloge = (T, x, y, z, r = 0.014) => { T.cyl(r, r, 0.006, 14, SOMBRE, { x, y, z, rx: Q, centerY: true }); T.cyl(r * 0.86, r * 0.86, 0.008, 14, 0xfdfaf0, { x, y, z, rx: Q, centerY: true }, 'winWarm'); T.box(0.002, r * 0.6, 0.01, SOMBRE, { x, y, z }); T.box(r * 0.5, 0.002, 0.01, SOMBRE, { x: x + r * 0.22, y, z }); };
const lampe = (T, x, z, h = 0.07) => { T.cyl(0.002, 0.003, h, 5, SOMBRE, { x, z }); T.ball(0.007, 0xffe9a8, { x, y: h, z, detail: 0 }, 'neonGold'); };
const parasol = (T, x, z, col, s = 1, y = 0) => { T.cyl(0.0016, 0.0016, 0.034 * s, 4, BLANC, { x, y, z }); T.cone(0.021 * s, 0.012 * s, 8, col, { x, y: y + 0.03 * s, z }); };
const transat = (T, x, z, ry = 0, col = BLANC, y = 0) => { T.box(0.011, 0.005, 0.028, col, { x, y, z, ry }); T.box(0.011, 0.01, 0.004, col, { x: x - Math.sin(ry) * 0.013, y: y + 0.003, z: z - Math.cos(ry) * 0.013, ry }); };
const drapeau = (T, x, z, h, cols) => { T.cyl(0.002, 0.003, h, 5, 0xdadde2, { x, z }, 'metal'); cols.forEach((c, i) => T.box(0.013, 0.024, 0.002, c, { x: x + 0.008 + i * 0.013, y: h - 0.028, z })); };
const TRICOLORE = [0x2b4fa8, 0xffffff, 0xd8402f];
/** Un tube (toboggan, tuyau) le long de pts [x, y, z]. */
const tube = (T, pts, r, col, mat = 'solid') => { for (let i = 1; i < pts.length; i++) T.rod(...pts[i - 1], ...pts[i], r, r, col, { seg: 7 }, mat); for (const p of pts.slice(1, -1)) T.ball(r, col, { x: p[0], y: p[1], z: p[2] }, mat); };
/** Une spirale descendante autour de (x, z), de y1 à y0, prolongée jusqu'à fin. */
const spirale = (x, z, r, y1, y0, tours, a0, fin, n = 12) => { const P = []; for (let i = 0; i <= n * tours; i++) { const a = a0 + (i / n) * 2 * PI; P.push([x + Math.cos(a) * r, y1 + ((y0 - y1) * i) / (n * tours), z + Math.sin(a) * r]); } return fin ? [...P, fin] : P; };
const croix = (T, x, y, z, s = 0.05, plat = true, col = 0xe0342c) => { for (const [w, d] of [[s, s * 0.32], [s * 0.32, s]]) if (plat) T.box(w, 0.005, d, col, { x, y, z }, 'neonRed'); else T.box(w, d, 0.004, col, { x, y, z, centerY: true }, 'neonRed'); };
const heliport = (T, r, y = 0) => { T.cyl(r, r, 0.005, 20, 0x4a4e58, { y }); T.torus(r * 0.82, 0.003, 4, 24, 0xf2c94c, { y: y + 0.0055, rx: Q }); for (const s of [-1, 1]) T.box(r * 0.16, 0.002, r * 0.8, BLANC, { x: s * r * 0.27, y: y + 0.005 }); T.box(r * 0.5, 0.002, r * 0.16, BLANC, { y: y + 0.005 }); };
/** Un hangar en demi-tonneau, portes vers +z. */
const hangar = (T, w, h, d, col, { x = 0, z = 0, porte = 0x4a5260 } = {}) => { T.cyl(w / 2, w / 2, d, 16, col, { x, y: 0.002, z, rx: Q, centerY: true, sy: 1, sz: (h * 2) / w }); T.box(w * 0.62, h * 0.7, 0.004, porte, { x, z: z + d / 2 + 0.001 }); for (let k = -1; k <= 1; k++) T.box(0.003, h * 0.7, 0.006, GRIS, { x: x + k * w * 0.155, z: z + d / 2 + 0.002 }); };
/** Une rangée de garages : n portes de large p, façade vers +z. */
const garages = (T, n, p, h, d, mur, porteCol, toitCol) => { const w = n * p + 0.02; T.box(w, h, d, mur); T.box(w + 0.014, 0.012, d + 0.014, toitCol, { y: h }); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * p; T.box(p * 0.76, h * 0.7, 0.005, porteCol, { x, z: d / 2 + 0.001 }); for (const y of [0.3, 0.5]) T.box(p * 0.7, 0.003, 0.007, BLANC, { x, y: h * y, z: d / 2 + 0.001 }); } };
/** Une façade de théâtre : perron, colonnes et fronton, vers +z. */
const portique = (T, w, h, n, col, z, { fronton = true, y = 0 } = {}) => { for (let i = 0; i < n; i++) T.cyl(h * 0.055, h * 0.07, h, 10, col, { x: (i / (n - 1) - 0.5) * w * 0.9, y, z }); T.box(w, h * 0.12, 0.044, col, { y: y + h, z }); if (fronton) T.gable(w + 0.012, h * 0.34, 0.046, col, { y: y + h * 1.12, z }); };
const perron = (T, w, n, z, col = 0xeee8da) => { for (let i = 0; i < n; i++) T.box(w + (n - i) * 0.02, 0.008 * (i + 1), 0.02 * (n - i), col, { z: z + 0.01 * (n - i) }); };

/** Ce que montre chaque quartier redessiné (le catalogue du studio). */
const DESCRIPTIONS = {
  gare_n1: "Gare de campagne : deux voies d’un bord à l’autre, bâtiment à toit rouge, horloge et château d’eau, un train qui manœuvre.",
  gare_n2: "Gare de ville en pierre, sa tour d’horloge et sa verrière sur trois voies, deux trains.",
  gare_n3: "Grande gare TGV : cinq voies sous une verrière, hall vitré et tour d’horloge, trains à grande vitesse.",
  transports_n1: "Gare de bus : trois quais couverts, bus qui arrivent et repartent.",
  transports_n2: "Station de tram et ses deux voies, quai de bus, bâtiment voyageurs.",
  transports_n3: "Grand pôle : tram et bus sous un même toit blanc, bouches de métro, tour.",
  tourisme_n1: "Île tropicale : plage, paillotes, bungalows à toits rouges et bleus, petit ponton en bois clair.",
  tourisme_n2: "Île tropicale : bungalows sur pilotis au-dessus de la mer, hôtel et piscine.",
  tourisme_n3: "Île tropicale : lagon entre les pilotis, grand ponton et bateaux, complexe hôtelier.",
  tourisme_digue: "Île tropicale protégée par deux digues de rochers et son petit phare.",
  parc_n1: "Piscine, premier toboggan, pataugeoire, vestiaires et transats.",
  parc_n2: "Lagon et son île, rivière aux bouées, tour à trois toboggans.",
  parc_n3: "Grand dôme, tour de toboggans en spirale, lagon et piscine à vagues.",
  theatre_n1: "Petit théâtre à colonnes et fronton, tapis rouge, cafés et maisons autour.",
  theatre_n2: "Opéra à coupole et grand escalier, place à fontaine, immeubles haussmanniens.",
  theatre_n3: "Grande salle aux voiles blanches, miroirs d’eau et écran géant.",
  camp_n1: "Camp d’entraînement : tentes en rangs autour du drapeau, parcours d’obstacles, champ de tir.",
  camp_n2: "Camp agrandi : cantine, sections à l’exercice, tranchées et sacs de sable, miradors.",
  camp_n3: "Grand camp : baraquements en dur, village d’entraînement, hélicoptère, deux champs de tir.",
  barrage_n1: "Petit barrage-voûte entre deux collines : retenue, déversoir et usine au pied.",
  barrage_n2: "Barrage plus haut : trois déversoirs, usine agrandie, poste électrique.",
  barrage_n3: "Grand barrage : quatre déversoirs, deux usines, tours de prise d’eau, lignes à haute tension.",
  canal_n1: "Canal et son écluse : péniches, entrepôts de brique, quais plantés.",
  canal_n2: "Le canal, son port de plaisance, ses cafés et ses premiers immeubles.",
  canal_n3: "Le canal au cœur d’un quartier animé : passerelle, port de plaisance, péniches-restaurants, immeubles.",
  militaire_n1: "Camp clôturé : état-major et place d’armes, une caserne, tentes, sections d’infanterie, trois chars, camions et jeeps.",
  militaire_n2: "Camp clôturé : deux casernes, hangars, rangée de chars, artillerie, lance-missiles, radar, hélicoptère.",
  militaire_n3: "Camp clôturé : grand état-major, dix chars, artillerie, lance-missiles, piste et avions de chasse, tour de contrôle, radar, hélicoptère.",
  securite_n1: "Poste de police bleu et caserne rouge séparés, garages, centre d’appel à antenne, terrain d’entraînement.",
  securite_n2: "Police et pompiers agrandis, antenne plus haute, tour d’exercice, cible et cônes.",
  securite_n3: "Hôtel de police avec héliport, grande caserne, centre d’appel avec antenne et parabole, terrain d’entraînement.",
  securite_commissariat: "Le quartier de la sécurité où la police domine : grand hôtel de police et ses garages.",
  "securite_pompiers+commissariat": "Police et pompiers à égalité, un héliport chacun, un poste de commandement commun entre les deux.",
  securite_pompiers: "Le quartier de la sécurité où les pompiers dominent : grande caserne, camions et terrain d’entraînement.",
  hopital_n1: "Clinique au centre, entrée des ambulances, jardin et trois petits bâtiments.",
  hopital_n2: "Hôpital à trois ailes, urgences et héliport, cinq petits bâtiments autour.",
  dessalement_n2: "Usine tournée vers la mer : canal et prise d’eau, membranes, réservoirs et bassin.",
  dechets_decharge: "Grand tas de déchets, bulldozer, pelleteuse, camions et mouettes ; une partie recouverte d’herbe.",
  residentiel_ecole: "École en L et sa cour (marelle, terrain de sport, préau, horloge), logements autour.",
  industrie_electronique: "Salle blanche vitrée, puce géante sur le toit, gaz purs, expéditions ; aucune cheminée.",
  industrie_robotique: "Hall vitré où travaillent des bras robots, chaîne, piste d’essai et robot géant.",
};

export function createQuartiersRefaits(kit, makeLocal) {
  const { THREE, colorize } = kit, { centre } = createPlan(kit, makeLocal), builders = {};
  /** Inscrit un modèle : dessin(v, niveau, T) ; o : { sol, bord, rue, cote, terre } de centre ; niveau : celui de l'id, ou opts.niveau (une spécialité). */
  const poser = (id, dessin, o, niveau) => { const f = (seed = 1, opts = {}) => { const n = niveau ?? opts.niveau ?? 3; const s = centre(id, (v) => dessin(v, n), seed, opts, Array.isArray(o.sol) ? { ...o, sol: o.sol[n - 1] } : o); s.userData.rails = o.rails?.[n - 1]; return s; }; // (rails : la bande de ses voies, de z à z, où personne ne marche : gens.js)
    Object.assign(f, { refait: true, anneau: !!o.rue, station: o.station?.[niveau - 1], gare: !!o.gare, parNiveau: niveau == null, cote: !!o.cote }); builders[id] = f; };
  const niveaux = (base, dessin, o) => { for (const n of [1, 2, 3]) poser(`${base}_n${n}`, dessin, o, n); };
  const verdure = (v, arbres, plante) => v.remplir(() => null, {}, { arbres, plante });

  // ═══════════════════════════════════════════════════════════════════════════
  //  GARE : les voies vont d'un bord à l'autre (est-ouest) ; celle du milieu est laissée aux trains du jeu
  // ═══════════════════════════════════════════════════════════════════════════
  function gare(v, n) {
    const t = v.T(0, 0), voies = [[0, 0.085], [0, 0.085, -0.085], [0, 0.085, -0.085, 0.24, -0.24]][n - 1], bout = 0.862, quais = [[-0.1, 0.19], [-0.165, 0.165], [-0.163, 0.163]][n - 1];
    for (const z of voies) voie(t, -bout, bout, z);
    v.reserver(rect(0, 0, 1.8, [0.5, 0.42, 0.6][n - 1])); for (const a of [-1, 1]) for (const b of [-1, 1]) v.reserver(rect(a * 0.58, b * 0.36, 0.07, 0.4, a * b * -0.45));
    const lq = [0.62, 0.84, 1.0][n - 1]; quais.forEach((z, i) => quai(t, -lq / 2, lq / 2, z + (n === 1 && !i ? 0.02 : 0), [0.07, 0.08, 0.07][n - 1]));
    const rame = (z, cols, l, m, o) => { for (let i = 0; i < m; i++) v.mobile((T) => caisse(T, l, cols[0], { toitCol: cols[1], bas: cols[2], nez: i === 0 || i === m - 1 ? 0.0001 : 0 }), [[-0.8, z], [0.8, z]], { retour: true, retard: i * (l + 0.008), y: Y + 0.008, ...o }); };
    if (n === 1) { // la gare de campagne
      v.lieu('Gare', (T) => {
        T.box(0.24, 0.085, 0.1, CREME); fen(T, 0.24, 0.085, 0.1, 6, 2, 0, 0x8fb0c4); croupe(T, 0.25, 0.11, 0.085, 0.045, 0xc4553a); for (const s of [-1, 1]) { T.box(0.09, 0.055, 0.085, CREME, { x: s * 0.165 }); toit(T, 0.09, 0.085, 0.055, 0.03, 0xc4553a, s * 0.165); T.box(0.012, 0.035, 0.012, 0xa85a44, { x: s * 0.07, y: 0.105 }); }
        T.box(0.26, 0.006, 0.05, 0xc4553a, { y: 0.05, z: 0.075 }); for (let i = 0; i < 5; i++) T.cyl(0.003, 0.003, 0.05, 5, BLANC, { x: (i - 2) * 0.06, z: 0.095 }); T.box(0.044, 0.03, 0.02, CREME, { y: 0.085, z: 0.046 }); T.gable(0.05, 0.018, 0.022, 0xc4553a, { y: 0.115, z: 0.046 }); horloge(T, 0, 0.1, 0.058, 0.013);
      }, 0, -0.25, 0, 1.25, 0.42, 0.13);
      t.cyl(0.032, 0.026, 0.05, 10, 0x8a5a3a, { x: 0.42, y: 0.075, z: -0.24 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) t.rod(0.42 + a * 0.024, 0, -0.24 + b * 0.024, 0.42 + a * 0.018, 0.078, -0.24 + b * 0.018, 0.004, 0.003, 0x6a4a36); t.cone(0.037, 0.022, 10, 0x56606c, { x: 0.42, y: 0.125, z: -0.24 }); v.reserver(disque(0.42, -0.24, 0.05));
      auvent(t, 0.2, 0.05, 0.055, 0xc4553a, { z: 0.19, n: 3 }); for (const x of [-0.24, 0.24]) lampe(t, x, 0.19);
      v.sol(rect(0, -0.16, 0.7, 0.1), 0xe0d8c4, { garde: false }); v.rue([[0, -0.35], [0, -0.8]], 0.05); v.lieu('Parking', (T) => { T.box(0.2, 0.003, 0.1, 0x5b5d66); [ROUGE, BLEU, BLANC, 0xf2c94c].forEach((c, i) => auto(T, -0.07 + i * 0.046, 0, 0, c)); }, -0.2, -0.45, 0, 1, 0.2, 0.1);
      rame(0.085, [0x2f8f5a, BLANC, BLANC], 0.15, 2, { v: 0.09, pauses: [[0.85, 6]] }); verdure(v, 46);
    } else if (n === 2) { // la gare de ville en pierre
      v.lieu('Gare de ville', (T) => {
        T.box(0.5, 0.12, 0.11, PIERRE); fen(T, 0.5, 0.12, 0.11, 13, 2, 0, 0x8fb0c4); T.box(0.51, 0.008, 0.12, BLANC, { y: 0.12 }); T.tronc(0.5, 0.034, 0.11, 0.45, 0.05, ARDOISE, { y: 0.128 });
        for (const s of [-1, 1]) { T.box(0.1, 0.15, 0.13, PIERRE, { x: s * 0.21 }); fen(T, 0.1, 0.15, 0.13, 3, 3, 0, 0x8fb0c4, s * 0.21); T.tronc(0.106, 0.045, 0.136, 0.05, 0.06, ARDOISE, { x: s * 0.21, y: 0.15 }); }
        T.box(0.15, 0.15, 0.13, PIERRE); T.cyl(0.05, 0.05, 0.134, 16, VITRE, { y: 0.075, rx: Q, centerY: true }, 'winWarm'); T.box(0.104, 0.075, 0.134, VITRE, {}, 'winWarm'); T.gable(0.16, 0.04, 0.134, 0xf2e8d0, { y: 0.15 });
        T.box(0.05, 0.27, 0.05, PIERRE, { x: 0.105 }); horloge(T, 0.105, 0.235, 0.027, 0.018); T.box(0.058, 0.008, 0.058, BLANC, { x: 0.105, y: 0.27 }); T.cone(0.038, 0.06, 4, ARDOISE, { x: 0.105, y: 0.278, ry: PI / 4 }); T.box(0.26, 0.006, 0.05, 0x7f98a8, { y: 0.055, z: 0.09 }, 'glass');
      }, 0, -0.31, PI, 1, 0.52, 0.15);
      verriere(t, 0.6, 0.215, 0.185, { n: 7 }); v.rue([[-0.5, -0.47], [0.5, -0.47]], 0.05); v.rue([[0, -0.5], [0, -0.9]], 0.05);
      for (const [x, c] of [[-0.28, 0xf2c94c], [-0.2, 0xf2c94c], [-0.12, 0xf2c94c]]) auto(t, x, -0.44, Q, c, 0.006); camion(t, 0.24, -0.44, Q, 0xf08a3a, 0xf08a3a, 0.1);
      v.lieu('Place', (T) => { T.cyl(0.1, 0.1, 0.004, 18, 0xe4dcc8); statue(T, 0, 0, 0.07); for (let k = 0; k < 6; k++) T.miniTree(Math.cos(k * 1.05) * 0.08, Math.sin(k * 1.05) * 0.08, 0.55); }, 0, 0.42, 0, 1, 0.1);
      for (const s of [-1, 1]) v.lieu('Hôtel', (T) => { STYLES.haussmann.f(T, 0.14, 0.1, 0.12, v.rng); }, s * 0.3, 0.38, 0, 1, 0.14, 0.1);
      rame(0.085, [0x2f6fc4, BLANC, BLANC], 0.16, 3, { v: 0.1, pauses: [[1.0, 6]] }); rame(-0.085, [ROUGE, BLANC, 0xf2e8d0], 0.14, 3, { v: 0.07, pauses: [[1.05, 9]] }); verdure(v, 40);
    } else { // la grande gare TGV
      for (let k = 0; k < 5; k++) { const x = (k - 2) * 0.2, h = 0.19 + 0.03 * Math.cos(k - 2); verriere(t, 0.19, 0.31, h, { x, n: 2 }); }
      v.lieu('Hall', (T) => {
        T.box(0.62, 0.012, 0.16, GRIS); T.box(0.58, 0.12, 0.1, 0x8fc0dc, { y: 0.012 }, 'winWarm'); for (let i = 0; i <= 12; i++) T.box(0.006, 0.12, 0.106, BLANC, { x: (i - 6) * 0.048, y: 0.012 }); T.box(0.66, 0.014, 0.17, BLANC, { y: 0.132, rx: 0.06 }); T.box(0.3, 0.02, 0.1, BLANC, { y: 0.146 });
        T.box(0.044, 0.3, 0.044, 0xeef2f6, { x: 0.25 }); for (const y of [0.24]) { horloge(T, 0.25, y, 0.024, 0.019); } T.box(0.05, 0.01, 0.05, 0x2f6fc4, { x: 0.25, y: 0.3 }); T.box(0.1, 0.03, 0.006, 0x2f6fc4, { y: 0.165, z: 0.06 }, 'neonCyan');
      }, 0, -0.43, PI, 1, 0.62, 0.17);
      v.sol(rect(0, 0.42, 0.9, 0.2), 0xe6e2d6); v.lieu('Bureaux', (T) => { const y = verre(T, 0.12, 0.09, 0.26, { col: 0x5f93b4 }); technique(T, 0.12, 0.09, y); }, -0.27, 0.43, 0, 1, 0.13, 0.1); v.lieu('Hôtel', (T) => { const y = verre(T, 0.1, 0.09, 0.2, { col: 0x86aecb }); technique(T, 0.1, 0.09, y); }, 0.29, 0.43, 0, 1, 0.11, 0.1);
      v.lieu('Fontaine', (T) => { T.cyl(0.06, 0.06, 0.01, 20, BLANC); T.cyl(0.054, 0.054, 0.004, 20, 0x5cd4e6, { y: 0.009 }, 'water'); T.torus(0.026, 0.004, 6, 20, 0x2f6fc4, { y: 0.036 }, 'metal'); }, 0.02, 0.43, 0, 1, 0.06);
      const tgv = (z, c1, o) => { for (let i = 0; i < 5; i++) v.mobile((T) => { const nez = i === 0 ? 0.05 : i === 4 ? -0.05 : 0; caisse(T, 0.13, c1, { toitCol: 0xe8ecf0, bas: 0xd8dde4, h: 0.032 }); if (nez) { T.tronc(0.034, 0.03, 0.1, 0.02, 0.03, c1, { y: 0.006, z: Math.sign(nez) * 0.08 }); T.box(0.02, 0.006, 0.05, 0x2f3d4c, { y: 0.026, z: Math.sign(nez) * 0.075 }, 'winWarm'); } }, [[-0.74, z], [0.74, z]], { retour: true, retard: i * 0.134, y: Y + 0.008, ...o }); };
      tgv(0.085, 0x2b4fa8, { v: 0.13, pauses: [[1.0, 6]] }); tgv(-0.24, 0x8a1f3c, { v: 0.1, pauses: [[1.05, 9]] }); rame(0.24, [0x2f8f5a, BLANC, BLANC], 0.15, 3, { v: 0.08, pauses: [[0.95, 8]] }); verdure(v, 34);
    }
  }
  niveaux('gare', gare, { gare: true, rails: [0, 1, 2].map(() => [-0.27, 0.27]), rue: true, sol: [0x9cc068, 0xd8d2c4, 0xd4d1c8] });

  // ═══════════════════════════════════════════════════════════════════════════
  //  TRANSPORTS : la gare de bus, puis le tram, puis tout sous un même toit ; la voie z = −0,02 est celle des trams du jeu
  // ═══════════════════════════════════════════════════════════════════════════
  const bus = (T, col = 0xf0842c) => { caisse(T, 0.135, col, { w: 0.042, h: 0.052, toitCol: col }); T.box(0.026, 0.009, 0.002, 0xffe9a8, { y: 0.046, z: 0.068 }, 'neonGold'); };
  const quaiBus = (T, w, col) => { quai(T, -w / 2, w / 2, 0, 0.044); auvent(T, w * 0.94, 0.056, 0.062, col, { n: 5 }); T.box(w * 0.86, 0.034, 0.002, 0xb8dcf0, { y: 0.02 }, 'glass'); for (let i = -1; i <= 1; i++) T.box(0.05, 0.004, 0.012, 0x8a6a48, { x: i * w * 0.28, y: 0.026, z: 0.01 }); };
  const totem = (T, x, z, lettre, h = 0.13) => { T.box(0.03, h, 0.012, BLEU, { x, z }); T.box(0.026, 0.026, 0.014, BLANC, { x, y: h - 0.036, z }, 'winWarm'); if (lettre === 'M') { for (const s of [-1, 1]) T.box(0.003, 0.018, 0.016, BLEU, { x: x + s * 0.007, y: h - 0.032, z }); T.box(0.01, 0.003, 0.016, BLEU, { x, y: h - 0.022, z }); } else { T.box(0.014, 0.004, 0.016, BLEU, { x, y: h - 0.018, z }); T.box(0.004, 0.018, 0.016, BLEU, { x, y: h - 0.034, z }); } };
  function transports(v, n) {
    const t = v.T(0, 0), tram = (z, x0, x1, o) => { for (let i = 0; i < 3; i++) v.mobile((T) => caisse(T, 0.12, 0x1f9aa8, { w: 0.038, h: 0.046, nez: i !== 1 ? 0.0001 : 0 }), [[x0, z], [x1, z]], { retour: true, retard: i * 0.124, y: Y + 0.006, ...o }); };
    if (n === 1) {
      v.lieu('Gare routière', (T) => {
        T.box(0.44, 0.1, 0.14, BLANC); T.box(0.42, 0.05, 0.144, VITRE, { y: 0.012 }, 'winWarm'); for (let i = -4; i <= 4; i++) T.box(0.006, 0.062, 0.148, BLANC, { x: i * 0.052, y: 0.006 }); T.box(0.47, 0.018, 0.18, 0xf0842c, { y: 0.1 }); T.box(0.12, 0.15, 0.1, BLANC, { x: -0.13 }); fen(T, 0.12, 0.15, 0.1, 3, 4, 0, VITRE, -0.13); T.box(0.13, 0.012, 0.11, 0xf0842c, { x: -0.13, y: 0.15 }); horloge(T, 0.1, 0.109, 0.092, 0.018); technique(T, 0.24, 0.12, 0.118, 0.08);
      }, 0, -0.35, 0, 1.15, 0.47, 0.19);
      v.sol([[-0.5, -0.17], [0.5, -0.17], [0.5, 0.33], [0.42, 0.47], [-0.42, 0.47], [-0.5, 0.33]], 0x5b5d66, { h: 0.001 });
      for (const [z, c] of [[-0.04, 0xf0842c], [0.13, 0x2f6fc4], [0.3, 0xf0842c]]) quaiBus(v.T(0, z), 0.56, c);
      totem(t, 0.33, -0.36, 'T'); v.reserver(disque(0.33, -0.36, 0.03));
      for (const [z, c, x] of [[0.185, 0x2f6fc4, -0.1], [0.355, 0xf0842c, 0.12]]) { const b = v.T(x, z, Q, 1, Y + 0.001); bus(b, c); }
      const boucle = (z0, z1) => [[-0.4, z0], [0.4, z0], [0.43, (z0 + z1) / 2], [0.4, z1], [-0.4, z1], [-0.43, (z0 + z1) / 2]];
      v.mobile((T) => bus(T), boucle(-0.11, 0.045), { v: 0.075, pauses: [[0.45, 5], [1.35, 4]], y: Y + 0.001 }); v.mobile((T) => bus(T, 0xf0842c), boucle(-0.11, 0.425).reverse(), { v: 0.065, pauses: [[0.5, 6]], y: Y + 0.001, retard: 0.6 });
      verdure(v, 40);
    } else {
      const g = n === 3, herbe = { ballast: 0xb8c4a0, w: 0.06, y: 0 }; voie(t, -0.655, 0.655, -0.02, herbe); voie(t, -0.42, 0.42, -0.12, herbe);
      for (const s of [-1, 1]) { // (aux deux bouts, un aiguillage : la seconde voie rejoint la première, qui va jusqu'à la rue en anneau, où passent les trams du jeu)
        const P = Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [s * (0.42 + 0.18 * u), -0.12 + 0.1 * u * u * (3 - 2 * u)]; }); v.reserver(rect(s * 0.6, -0.04, 0.16, 0.1));
        for (let i = 1; i < 13; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b), ry = Math.atan2(b - d, c - a), x = (a + c) / 2, z = (b + d) / 2, nx = (d - b) / l, nz = (a - c) / l;
          t.box(l + 0.004, 0.0036, 0.06, 0xb8c4a0, { x, z, ry }); if (i % 2) t.box(0.008, 0.0052, 0.0456, 0x6a4a36, { x, z, ry }); for (const k of [-1, 1]) t.box(l + 0.001, 0.0088, 0.004, 0xd8dce4, { x: x + nx * k * 0.0162, z: z + nz * k * 0.0162, ry }, 'metal'); }
      }
      v.reserver(rect(0, -0.07, 1.3, g ? 0.36 : 0.3)); quai(t, -0.36, 0.36, 0.05, 0.06); quai(t, -0.36, 0.36, -0.19, 0.06);
      if (!g) for (const z of [0.05, -0.19]) { auvent(t, 0.5, 0.066, 0.075, 0x1f9aa8, { z, n: 6 }); t.box(0.46, 0.03, 0.002, 0xb8dcf0, { y: 0.024, z }, 'glass'); }
      tram(-0.12, -0.36, 0.36, { v: 0.06, pauses: [[0.42, 6]] });
      if (g) { // le grand toit commun
        const W = 0.86, D = 0.5; for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) { const x = (i - 3.5) * (W / 8), z = -0.02 + (k - 2.5) * (D / 6), y = (a) => 0.19 + 0.03 * Math.sin(a * 7.5); t.box(W / 8 + 0.002, 0.006, D / 6 + 0.002, i % 3 === 1 ? 0xbfe2f2 : 0xfaf9f5, { x, y: y(x), z, rz: Math.atan(0.225 * Math.cos(x * 7.5)) }, i % 3 === 1 ? 'glass' : 'solid'); }
        for (const x of [-0.36, -0.12, 0.12, 0.36]) for (const z of [-0.235, 0.195]) { t.rod(x, 0, z, x, 0.11, z, 0.007, 0.006, BLANC); for (const s of [-1, 1]) t.rod(x, 0.11, z, x + s * 0.07, 0.185, z + 0.02, 0.005, 0.004, BLANC); }
        v.sol(rect(0, 0.17, 0.84, 0.14), 0x5b5d66, { h: 0.001 }); quaiBus(v.T(0, 0.265), 0.66, 0x2f6fc4); v.reserver(rect(0, 0.265, 0.7, 0.06));
      } else { v.sol(rect(0, 0.23, 0.96, 0.22), 0x5b5d66, { h: 0.001 }); quaiBus(v.T(0, 0.23), 0.6, 0xf0842c); }
      const zb = g ? [0.14, 0.2] : [0.165, 0.3]; v.mobile((T) => bus(T), [[-0.38, zb[1]], [0.38, zb[1]], [0.42, (zb[0] + zb[1]) / 2], [0.38, zb[0]], [-0.38, zb[0]], [-0.42, (zb[0] + zb[1]) / 2]], { v: 0.07, pauses: [[0.4, 6]], y: Y + 0.001 });
      v.lieu('Bâtiment voyageurs', (T) => {
        const h = g ? 0.2 : 0.12, w = g ? 0.4 : 0.46; T.box(w, h, 0.13, BLANC); for (let y = 0.02; y < h - 0.02; y += 0.036) T.box(w * 0.96, 0.02, 0.134, VITRE, { y }, 'winWarm'); T.box(w + 0.03, 0.014, 0.16, 0x1f9aa8, { y: h }); technique(T, w, 0.13, h + 0.014); horloge(T, 0, h - 0.018, 0.069, 0.017);
        if (g) { T.box(0.07, 0.34, 0.07, 0x8fc0dc, { x: -0.13 }, 'winWarm'); for (let y = 0.05; y < 0.34; y += 0.05) T.box(0.076, 0.006, 0.076, BLANC, { x: -0.13, y }); T.box(0.08, 0.012, 0.08, 0x1f9aa8, { x: -0.13, y: 0.34 }); antenne(T, -0.13, 0.352, 0, 0.06); }
      }, 0, g ? -0.4 : -0.38, 0, 1, g ? 0.42 : 0.48, 0.16);
      if (g) { for (const s of [-1, 1]) v.lieu('Métro', (T) => { T.box(0.1, 0.004, 0.07, 0x8a8e96); T.box(0.07, 0.006, 0.04, 0x26282e, { y: 0.001 }); for (const z of [-0.026, 0.026]) T.box(0.09, 0.026, 0.004, 0x3a7a5a, { z }); T.torus(0.028, 0.003, 5, 12, 0x3a7a5a, { x: 0.044, y: 0.026, ry: Q, arc: PI }); totem(T, 0.062, 0, 'M', 0.09); }, s * 0.24, 0.42, 0, 1, 0.16, 0.08); v.lieu('Place', (T) => { T.cyl(0.075, 0.075, 0.004, 18, 0xe4dcc8); T.cyl(0.02, 0.024, 0.03, 8, 0x1f9aa8); for (let k = 0; k < 5; k++) T.miniTree(Math.cos(k * 1.256) * 0.055, Math.sin(k * 1.256) * 0.055, 0.5); }, 0, 0.49, 0, 1, 0.076); }
      else { v.lieu('Vélos', (T) => { T.box(0.16, 0.004, 0.06, 0xb8bcc4); for (let i = 0; i < 7; i++) { T.torus(0.007, 0.0015, 4, 8, 0x2f8f5a, { x: -0.066 + i * 0.022, y: 0.011, ry: Q }); T.box(0.002, 0.012, 0.024, 0x2f8f5a, { x: -0.066 + i * 0.022, y: 0.008 }); } }, -0.14, 0.43, 0, 1, 0.16, 0.06); totem(t, 0.12, 0.43, 'T'); v.reserver(disque(0.12, 0.43, 0.03)); }
      verdure(v, 40);
    }
  }
  niveaux('transports', transports, { rue: true, sol: [0xa6c47c, 0xd6d6d2, 0xd6d6d2], station: [null, [0.6, -0.02], [0.6, -0.02]], rails: [null, [-0.155, 0.015], [-0.155, 0.015]] });
  // ═══════════════════════════════════════════════════════════════════════════
  //  TOURISME : l'île tropicale ; la plage descend dans la vraie mer, au sud de la case (+z) ; pilotis, ponton et toits de couleur en bois clair
  // ═══════════════════════════════════════════════════════════════════════════
  const paillote = (T, r = 0.036, h = 0.034) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.cyl(0.0035, 0.0035, h, 5, 0x8a6238, { x: a * r * 0.6, z: b * r * 0.6 }); T.cone(r * 1.25, r * 0.95, 9, PAILLE, { y: h }); T.cone(r * 0.7, r * 0.6, 9, 0xe6c47a, { y: h + r * 0.5 }); };
  /** Un bungalow en bois clair ; pilotis : la hauteur des pieux sous son plancher. */
  const bungalow = (T, col, pilotis = 0) => {
    const y = pilotis; if (pilotis) for (const a of [-1, 1]) for (const b of [-1, 0, 1]) T.cyl(0.004, 0.004, pilotis + 0.03, 5, 0xb98f58, { x: a * 0.036, y: -0.03, z: b * 0.04 });
    T.box(0.09, 0.006, 0.11, BOIS, { y }); T.box(0.07, 0.042, 0.07, 0xe8c896, { y: y + 0.006, z: -0.014 }); T.box(0.016, 0.03, 0.002, 0x7a5232, { y: y + 0.006, z: 0.022 }); for (const s of [-1, 1]) { T.box(0.014, 0.014, 0.002, VITRE, { x: s * 0.022, y: y + 0.02, z: 0.022 }, 'winWarm'); T.box(0.002, 0.014, 0.022, VITRE, { x: s * 0.036, y: y + 0.02, z: -0.014 }, 'winWarm'); T.cyl(0.002, 0.002, 0.044, 4, 0xb98f58, { x: s * 0.038, y: y + 0.004, z: 0.05 }); }
    T.tronc(0.1, 0.034, 0.12, 0.03, 0.05, col, { y: y + 0.046, z: 0 });
  };
  const planches = (T, x0, z0, x1, z1, w = 0.034, y = 0) => { const l = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 0.09)); T.box(w, 0.006, l, BOIS, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry }); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) T.cyl(0.0035, 0.0035, 0.11, 5, 0xb98f58, { x: x0 + ((x1 - x0) * i) / n + s * Math.cos(ry) * w * 0.45, y: y - 0.1, z: z0 + ((z1 - z0) * i) / n - s * Math.sin(ry) * w * 0.45 }); };
  function tourisme(v, n, digue = false) {
    const t = v.T(0, 0), couleurs = [0x2f78d0, 0xd8432f], mer = (x, z, ry = 0, s = 1) => v.T(x, z, ry, s, 0.012), zp = [0.5, 0.62, 0.68][n - 1];
    v.sol([[-1, -0.12], [1, -0.12], [1, 0.14], [-1, 0.14]], SABLE, { h: 0.003, garde: false }); v.sol([[-1, 0.12], [1, 0.12], [1, 0.34], [-1, 0.34]], SABLE, { h: (x, z) => 0.0285 - Math.max(0, z - 0.13) * 0.62, garde: false });
    v.mer([[-1, 0.13], [1, 0.13], [1, 1], [-1, 1]], 0x4fc4cf);
    planches(mer(0, 0), 0, 0.06, 0, zp); planches(mer(0, 0), -0.09, zp - 0.02, 0.09, zp - 0.02, 0.05);
    if (n >= 2) { const x = n === 2 ? 0.3 : 0.46; planches(mer(0, 0), -x, 0.4, x, 0.4); }
    // les bungalows sur pilotis, de part et d'autre du ponton
    const pil = n === 1 ? [] : n === 2 ? [[-0.3, 0.49, 0], [-0.17, 0.49, 0], [0.17, 0.49, 0], [0.3, 0.49, 0]] : [[-0.45, 0.49, 0], [-0.32, 0.49, 0], [-0.19, 0.49, 0], [0.19, 0.49, 0], [0.32, 0.49, 0], [0.45, 0.49, 0], [-0.46, 0.31, PI], [0.46, 0.31, PI]];
    pil.forEach(([x, z, ry], i) => v.lieu('Pilotis ' + i, (T) => bungalow(T, couleurs[i % 2], 0.001), x, z, ry + PI, 1, 0.1, 0.12));
    if (n === 3) { // le lagon entre les pilotis
      const L = v.T(0, 0, 0, 1, -0.052); for (const s of [-1, 1]) { L.cyl(0.115, 0.115, 0.003, 20, 0x8ff0e4, { x: s * 0.24, z: 0.31, sz: 0.55 }, 'water'); for (let k = 0; k < 5; k++) L.ball(0.012, [0xf08a7a, 0xf2c94c, 0xd86aa0][k % 3], { x: s * (0.17 + k * 0.035), y: -0.004, z: 0.29 + (k % 2) * 0.035, detail: 0 }); }
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = 0.5 + k * 0.5; L.ball(0.013, 0xc8b898, { x: s * 0.24 + Math.cos(a) * 0.12, z: 0.31 - Math.sin(a) * 0.066, detail: 0 }); }
    }
    if (digue) { // une digue de rochers de chaque côté du lagon, un petit phare au bout
      const D = v.T(0, 0, 0, 1, -0.09); for (const s of [-1, 1]) for (let i = 0; i < 22; i++) { const u = i / 21, x = s * (0.68 - u * 0.36), z = 0.18 + Math.min(1, u * 1.7) * 0.5 + Math.max(0, u - 0.59) * 0.05; D.ball(0.03 + (i % 3) * 0.006, [0xb8b0a4, 0xa8a098, 0xc8c0b4][i % 3], { x: x + (i % 2) * 0.012, y: 0.07, z: Math.min(0.69, z), ry: i, sy: 0.9, detail: 0 }); }
      const P = v.T(0.33, 0.67, 0, 1, 0.012); P.cyl(0.013, 0.018, 0.08, 10, BLANC); P.cyl(0.0155, 0.017, 0.018, 10, ROUGE, { y: 0.03 }); P.cyl(0.011, 0.011, 0.014, 8, 0xffe9a8, { y: 0.08 }, 'neonGold'); P.cone(0.015, 0.014, 10, ROUGE, { y: 0.094 });
    }
    // à terre : la verdure, l'accueil et les paillotes
    v.sol([[-1, -1], [1, -1], [1, -0.12], [-1, -0.12]], 0x86b84e, { h: 0.002, garde: false }); v.rue([[0, -0.9], [0, -0.3]], 0.05, { facades: false });
    v.lieu('Accueil', (T) => {
      const g = [1, 1.25, 1.7][n - 1]; T.box(0.16 * g, 0.05, 0.1, 0xf4e8d0); fen(T, 0.16 * g, 0.05, 0.1, Math.round(5 * g), 1, 0, VITRE); if (n > 1) { T.box(0.14 * g, 0.045, 0.085, 0xf4e8d0, { y: 0.05 }); fen(T, 0.14 * g, 0.045, 0.085, Math.round(5 * g), 1, 0.05, VITRE); T.box(0.17 * g, 0.005, 0.12, BOIS, { y: 0.05 }); }
      const h = n > 1 ? 0.095 : 0.05; T.tronc(0.19 * g, 0.06, 0.14, 0.08 * g, 0.03, PAILLE, { y: h }); if (n === 3) for (const s of [-1, 1]) { T.box(0.1, 0.08, 0.09, 0xf4e8d0, { x: s * 0.185 }); fen(T, 0.1, 0.08, 0.09, 3, 2, 0, VITRE, s * 0.185); T.tronc(0.125, 0.045, 0.12, 0.04, 0.03, PAILLE, { x: s * 0.185, y: 0.08 }); }
    }, 0, -0.23, 0, 1, [0.19, 0.24, 0.5][n - 1], 0.14);
    if (n >= 2) v.lieu('Piscine', (T) => { T.cyl(0.075, 0.075, 0.006, 18, 0xf2ead8, { sx: 1.5 }); T.cyl(0.064, 0.064, 0.004, 18, 0x4fd0dc, { y: 0.004, sx: 1.5 }, 'water'); T.cyl(0.016, 0.018, 0.01, 9, SABLE, { x: 0.05, y: 0.004 }); T.miniPalm(0.05, 0, 0.07); for (let i = 0; i < 5; i++) transat(T, -0.08 + i * 0.04, 0.085, 0, i % 2 ? 0x2f78d0 : BLANC); }, n === 3 ? 0.36 : 0.33, -0.06, 0, 1, 0.24, 0.19);
    const P = [[-0.3, 0.02], [-0.42, -0.04], [-0.2, -0.05], ...(n === 1 ? [[0.3, 0.02], [0.42, -0.04]] : [[-0.54, 0.02]])]; P.forEach(([x, z], i) => v.lieu('Paillote ' + i, (T) => paillote(T, 0.034), x, z, 0, 1, 0.044));
    const J = n === 1 ? [[-0.3, -0.24], [0.3, -0.24], [0.2, -0.42]] : n === 2 ? [[-0.32, -0.24], [-0.46, -0.24], [-0.22, -0.43], [0.32, -0.27], [0.22, -0.43]] : [[-0.38, -0.25], [-0.52, -0.25], [-0.3, -0.45], [-0.16, -0.47], [0.4, -0.28], [0.3, -0.45], [0.16, -0.47]]; J.forEach(([x, z], i) => v.lieu('Bungalow ' + i, (T) => bungalow(T, couleurs[(i + 1) % 2]), x, z, 0, 1, 0.1, 0.12));
    for (let i = 0; i < 9; i++) { const x = -0.56 + i * 0.14; if (Math.abs(x) < 0.05) continue; parasol(t, x, 0.115, [0xf2c94c, ROUGE, 0x2f78d0][i % 3], 1.1, 0.004); transat(t, x + 0.025, 0.12, PI, BLANC, 0.004); }
    for (const [x, z] of [[-0.62, 0.05], [0.62, 0.05], [0.1, 0.05], [-0.1, 0.04], [-0.5, 0.09], [0.52, 0.07]]) t.miniPalm(x, z, 0.12 + v.rng() * 0.05);
    const ba = (x, z, ry, c) => bateau(v.flot(x, z, ry, 1.35), 0, 0, 0, c); if (n >= 2) ba(0.13, 0.64, 0.3, BLANC); if (n === 3) { ba(-0.16, 0.66, -0.2, 0xd8432f); v.mobile((T) => { T.box(0.03, 0.014, 0.085, BLANC); T.tronc(0.03, 0.014, 0.05, 0.004, 0.05, BLANC, { z: 0.05 }); T.box(0.022, 0.014, 0.03, 0x2f78d0, { y: 0.014, z: -0.01 }); T.box(0.03, 0.003, 0.05, BOIS, { y: 0.03, z: -0.01 }); }, [[-0.32, 0.62], [0.32, 0.62]], { v: 0.03, retour: true, pauses: [[0.64, 4]], y: -0.056 }); }
    v.remplir((x, z) => (z > 0.1 ? 'mer' : null), {}, { arbres: 34, plante: 'palmier' });
  }
  const plage = { cote: true, sol: 0xe2d2a4, terre: [[[-1.3, -1.3], [1.3, -1.3], [1.3, 0.14], [-1.3, 0.14]]] };
  niveaux('tourisme', (v, n) => tourisme(v, n), plage); poser('tourisme_digue', (v, n) => tourisme(v, n, true), plage);

  // ═══════════════════════════════════════════════════════════════════════════
  //  PARC AQUATIQUE
  // ═══════════════════════════════════════════════════════════════════════════
  const bassin = (v, P, eau = 0x45c8e0) => { v.sol(P(0.018), 0xfaf8f0, { h: 0.006 }); v.sol(P(0), eau, { h: 0.0075, mat: 'water', garde: false }); };
  const tourTob = (T, h, col) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.rod(a * 0.034, 0, b * 0.034, a * 0.026, h, b * 0.026, 0.005, 0.004, BLANC); for (let y = 0.05; y < h; y += 0.055) T.box(0.07, 0.004, 0.07, 0xd8dce2, { y }); for (let i = 0; i * 0.016 < h; i++) { const a = i * 0.55; T.box(0.022, 0.003, 0.012, 0xf2c94c, { x: Math.cos(a) * 0.022, y: i * 0.016, z: Math.sin(a) * 0.022, ry: -a }); } T.box(0.08, 0.006, 0.08, col, { y: h }); T.cone(0.062, 0.045, 8, col, { y: h + 0.05 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.cyl(0.0025, 0.0025, 0.05, 4, BLANC, { x: a * 0.03, y: h, z: b * 0.03 }); };
  function parc(v, n) {
    const t = v.T(0, 0), ORANGE = 0xf0802c, TURQ = 0x1fa8c0, JAUNE = 0xf2c038;
    v.lieu('Entrée', (T) => { for (const s of [-1, 1]) { T.box(0.05, 0.05, 0.05, BLANC, { x: s * 0.085 }); T.cone(0.045, 0.03, 4, s < 0 ? ORANGE : TURQ, { x: s * 0.085, y: 0.05, ry: PI / 4 }); T.box(0.026, 0.016, 0.002, VITRE, { x: s * 0.085, y: 0.02, z: 0.026 }, 'winWarm'); } T.torus(0.06, 0.007, 6, 16, JAUNE, { y: 0.03, arc: PI }); T.box(0.11, 0.024, 0.006, TURQ, { y: 0.082 }, 'neonCyan'); }, 0, 0.6, 0, 1, 0.22, 0.05);
    if (n === 1) {
      bassin(v, (m) => rect(0.02, 0.04, 0.6 + 2 * m, 0.34 + 2 * m)); for (let i = 1; i < 5; i++) t.box(0.56, 0.003, 0.004, i % 2 ? ROUGE : BLANC, { x: 0.02, y: 0.0076, z: -0.13 + i * 0.068 });
      v.lieu('Tour', (T) => tourTob(T, 0.2, ORANGE), -0.42, -0.24, 0, 1, 0.08, 0.08); tube(t, [[-0.39, 0.2, -0.21], [-0.33, 0.17, -0.15], [-0.3, 0.13, -0.05], [-0.33, 0.09, 0.05], [-0.3, 0.05, 0.1], [-0.22, 0.026, 0.1]], 0.014, ORANGE);
      v.lieu('Vestiaires', (T) => { T.box(0.42, 0.055, 0.09, BLANC); for (let i = 0; i < 8; i++) T.box(0.034, 0.038, 0.003, i % 2 ? TURQ : ORANGE, { x: (i - 3.5) * 0.05, z: 0.046 }); T.box(0.45, 0.01, 0.12, TURQ, { y: 0.055 }); T.box(0.12, 0.004, 0.06, 0x2a5a9a, { x: -0.1, y: 0.066 }); }, 0.12, -0.33, 0, 1, 0.45, 0.12);
      v.lieu('Pataugeoire', (T) => { T.cyl(0.075, 0.075, 0.006, 18, 0xfaf8f0); T.cyl(0.062, 0.062, 0.004, 18, 0x7fe0e8, { y: 0.005 }, 'water'); T.cyl(0.004, 0.004, 0.05, 6, ROUGE); T.cone(0.034, 0.018, 10, ROUGE, { y: 0.046 }); }, -0.3, 0.38, 0, 1, 0.076);
      v.lieu('Buvette', (T) => { T.box(0.09, 0.045, 0.06, BLANC); T.gable(0.1, 0.03, 0.08, ORANGE, { y: 0.045 }); parasol(T, 0.075, 0.03, JAUNE, 1.1); }, 0.26, 0.4, 0, 1, 0.2, 0.09);
    } else {
      // le lagon et son île, la rivière qui en fait le tour (les bouées y dérivent)
      const cx = n === 2 ? 0.08 : -0.26, cz = n === 2 ? 0.06 : 0.12, R = n === 2 ? 0.27 : 0.2, D = (r) => disque(cx, cz, r, 28);
      v.sol(D(R + 0.082), 0xfaf8f0, { h: 0.005 }); v.sol(D(R + 0.07), 0x45c8e0, { h: 0.0068, mat: 'water', garde: false }); v.sol(D(R + 0.012), 0xfaf8f0, { h: 0.0085, garde: false }); v.sol(D(R), 0x5cd4e6, { h: 0.0105, mat: 'water', garde: false });
      const cercle = Array.from({ length: 24 }, (_, k) => [cx + Math.cos((k / 24) * 2 * PI) * (R + 0.041), cz + Math.sin((k / 24) * 2 * PI) * (R + 0.041)]); [ROUGE, JAUNE, 0x5ca36e, 0xd86aa0].forEach((c, i) => v.mobile((T) => { T.torus(0.013, 0.0055, 6, 12, c, { y: 0.004, rx: Q }); T.ball(0.005, 0xe8b890, { y: 0.011, detail: 0 }); T.box(0.006, 0.003, 0.02, 0xe8b890, { y: 0.008 }); }, cercle, { v: 0.022, retard: i * 0.43, y: Y + 0.007 }));
      if (n === 2) {
        t.cyl(0.075, 0.085, 0.014, 12, SABLE, { x: cx - 0.06, z: cz + 0.05 }); t.miniPalm(cx - 0.08, cz + 0.04, 0.15); t.miniPalm(cx - 0.035, cz + 0.075, 0.12);
        v.lieu('Tour de toboggans', (T) => tourTob(T, 0.34, TURQ), 0.02, -0.4, 0, 1, 0.09, 0.09); // (derrière le lagon : les trois glissades y plongent)
        tube(t, [[-0.01, 0.34, -0.38], ...spirale(-0.12, -0.3, 0.075, 0.31, 0.1, 1.75, 0, [-0.03, 0.03, -0.1])], 0.015, ORANGE); tube(t, [[0.05, 0.33, -0.38], ...spirale(0.17, -0.31, 0.07, 0.28, 0.12, 1.25, PI, [0.17, 0.03, -0.1])], 0.015, 0x2f78d0); tube(t, [[0.02, 0.3, -0.36], [0.03, 0.2, -0.27], [0.035, 0.17, -0.22], [0.05, 0.06, -0.12], [0.055, 0.028, -0.06]], 0.016, JAUNE);
        v.reserver(rect(-0.12, -0.3, 0.19, 0.19)); v.reserver(rect(0.17, -0.31, 0.18, 0.18));
        v.lieu('Buvette', (T) => { T.box(0.09, 0.045, 0.06, BLANC); T.gable(0.1, 0.03, 0.08, ORANGE, { y: 0.045 }); parasol(T, -0.065, 0.03, JAUNE, 1.1); }, -0.4, 0.2, Q, 1, 0.18, 0.09); v.lieu('Vestiaires', (T) => { T.box(0.2, 0.05, 0.075, BLANC); for (let i = 0; i < 4; i++) T.box(0.032, 0.034, 0.003, i % 2 ? TURQ : ORANGE, { x: (i - 1.5) * 0.046, z: 0.038 }); T.box(0.22, 0.01, 0.1, TURQ, { y: 0.05 }); }, -0.42, -0.16, 0.9, 1, 0.22, 0.1);
      } else {
        t.cyl(0.05, 0.058, 0.014, 12, SABLE, { x: cx, z: cz }); t.miniPalm(cx, cz, 0.15);
        v.lieu('Grand dôme', (T) => { const r = 0.21; T.cyl(r, r, 0.008, 28, 0xfaf8f0); T.cyl(r * 0.8, r * 0.8, 0.004, 24, 0x45c8e0, { y: 0.008 }, 'water'); for (const [x, z] of [[-0.05, 0.03], [0.07, -0.04], [0.02, 0.09]]) T.miniPalm(x, z, 0.09); T.ball(r, 0xc8ecf8, { sy: 0.72, detail: 2 }, 'glass'); for (let k = 0; k < 6; k++) T.torus(r * 1.004, 0.0036, 4, 26, BLANC, { ry: (k / 6) * PI, sy: 0.72, arc: PI }); for (const h of [0.3, 0.62]) T.torus(r * Math.sqrt(1 - h * h) * 1.004, 0.0032, 4, 28, BLANC, { y: r * 0.72 * h, rx: Q }); T.box(0.08, 0.05, 0.05, BLANC, { z: r }); T.box(0.05, 0.036, 0.052, VITRE, { z: r }, 'winWarm'); }, 0.32, -0.12, 0, 1, 0.225);
        v.lieu('Tour de toboggans', (T) => tourTob(T, 0.42, ORANGE), -0.12, -0.4, 0, 1, 0.09, 0.09);
        tube(t, [[-0.15, 0.42, -0.39], ...spirale(-0.29, -0.3, 0.085, 0.38, 0.12, 2.25, 0, [-0.26, 0.032, -0.04])], 0.016, 0x2f78d0); tube(t, [[-0.1, 0.4, -0.36], ...spirale(-0.06, -0.22, 0.075, 0.33, 0.11, 1.6, -Q, [-0.16, 0.032, 0.02])], 0.016, JAUNE); v.reserver(rect(-0.29, -0.3, 0.21, 0.2)); v.reserver(rect(-0.05, -0.23, 0.16, 0.18));
        // la piscine à vagues : un éventail, la plage devant
        const vague = (r) => [[0.1 - r, 0.24 - r], [0.42 + r, 0.24 - r], [0.36 + r, 0.42 + r], [0.14 - r, 0.42 + r]]; v.sol(vague(0.014), 0xfaf8f0, { h: 0.006 }); v.sol(vague(0), 0x2fb4d8, { h: 0.0078, mat: 'water', garde: false }); for (let i = 0; i < 4; i++) t.box(0.24 - i * 0.012, 0.007, 0.012, i % 2 ? 0x8fe4f0 : 0x5cd4e6, { x: 0.255, y: 0.005, z: 0.27 + i * 0.038 }, 'water'); t.box(0.3, 0.03, 0.02, BLANC, { x: 0.26, z: 0.23 });
      }
    }
    // des transats et des parasols partout où il reste de la place, en rangs
    let k = 0; for (let z = -0.45; z < 0.56; z += 0.085) for (let x = -0.6; x < 0.62; x += 0.095) { const P = rect(x, z, 0.062, 0.055); if (Math.abs(x) + Math.abs(z) < 0.2 || !v.libre(P)) continue; v.reserver(P); parasol(t, x, z, [ORANGE, JAUNE, TURQ, 0xd86aa0][k++ % 4], 1.15); for (const s of [-1, 1]) transat(t, x + s * 0.017, z + 0.008, 0, s < 0 ? BLANC : 0xcfe6f2); if (k > [16, 14, 12][n - 1]) z = 9; }
    v.remplir(() => null, {}, { arbres: 26, plante: 'palmier' });
  }
  niveaux('parc', parc, { rue: true, sol: 0x9cc860 });

  // ═══════════════════════════════════════════════════════════════════════════
  //  THÉÂTRE : le petit théâtre à colonnes, l'opéra et son grand escalier, la salle aux grandes voiles blanches
  // ═══════════════════════════════════════════════════════════════════════════
  /** Une voile : une coque pointue ouverte vers +z ; w sa demi-largeur, h sa hauteur, d sa profondeur. */
  const voile = (v, x, z, ry, w, h, d) => {
    const p = [], nu = 8, nv = 10, c = Math.cos(ry), s = Math.sin(ry), P = (i, j) => { const u = i / nu, f = (j / nv) * 2 - 1, H = h * Math.pow(u, 0.9), W = w * Math.pow(u, 0.5), X = W * f, y = H * (1 - Math.pow(Math.abs(f), 1.7)) * (1 - 0.12 * (1 - Math.abs(f))) + H * 0.12 * (1 - Math.abs(f)), Z = d * (u - 0.7) + y * 0.5; return [x + X * c + Z * s, Y + 0.03 + y, z - X * s + Z * c]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1); p.push(...A, ...B, ...C, ...A, ...C, ...D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); v.b.add('doubleSide', colorize(g, 0xfcfbf7));
    for (let j = 0; j < nv; j++) { const A = P(nu, j), B = P(nu, j + 1); v.b.rod(...A, ...B, 0.005, 0.005, 0xe6e2d8); } const R = P(nu * 0.9, nv / 2); v.b.box(w * 1.1, h * 0.36, 0.006, 0xc4e6f4, { x: x + d * 0.3 * s, y: Y + 0.03, z: z + d * 0.3 * c, ry }, 'winWarm'); return R;
  };
  const affiche = (T, x, z, col, ry = 0) => { T.cyl(0.013, 0.013, 0.05, 10, col, { x, z, ry }); T.cone(0.017, 0.016, 10, 0x3a6a5a, { x, y: 0.05, z }); };
  const cafe = (v, x, z, col) => { const T = v.T(x, z); v.reserver(disque(x, z, 0.05)); for (const [a, b] of [[-0.024, -0.014], [0.024, -0.01], [0, 0.026]]) { parasol(T, a, b, col, 1.05); T.cyl(0.008, 0.008, 0.012, 8, BLANC, { x: a, z: b }); } };
  function theatre(v, n) {
    const t = v.T(0, 0); const place = (z, w, d) => v.sol(rect(0, z, w, d), 0xe8e0d0, { h: 0.002, garde: false });
    if (n === 1) {
      place(0.18, 0.62, 0.4); v.lieu('Théâtre', (T) => {
        T.box(0.34, 0.15, 0.3, 0xf2e6cc, { z: -0.02 }); fen(T, 0.34, 0.15, 0.3, 7, 2, 0, 0xffd890, 0, -0.02); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) T.box(0.003, 0.05, 0.026, VITRE, { x: s * 0.171, y: 0.06, z: -0.13 + k * 0.07 }, 'winWarm'); toit(T, 0.3, 0.34, 0.15, 0.001, 0x9a3a30); T.gable(0.35, 0.075, 0.31, 0xa84436, { y: 0.15, z: -0.02 });
        perron(T, 0.28, 4, 0.13); portique(T, 0.3, 0.115, 6, BLANC, 0.165, { y: 0.032 }); T.box(0.07, 0.036, 0.004, ROUGE, { y: 0.045, z: 0.133 }); T.box(0.05, 0.002, 0.13, 0xb8242c, { y: 0.0335, z: 0.17 }); T.torus(0.018, 0.004, 6, 14, 0xe2b84a, { y: 0.178, z: 0.19 }, 'neonGold'); for (const s of [-1, 1]) T.box(0.036, 0.09, 0.003, [0x2f6fc4, 0xc83a5a][s > 0 ? 1 : 0], { x: s * 0.155, y: 0.05, z: 0.134 });
      }, 0, -0.16, 0, 1, 0.36, 0.42);
      t.box(0.055, 0.003, 0.16, 0xb8242c, { z: 0.15 }); v.reserver(rect(0, 0.17, 0.12, 0.2)); for (const [x, z, c] of [[-0.2, 0.14, 0xc83a5a], [0.2, 0.14, 0x2f6fc4]]) { affiche(t, x, z, c); v.reserver(disque(x, z, 0.03)); }
      v.lieu('Fontaine', (T) => { T.cyl(0.045, 0.05, 0.012, 14, BLANC); T.cyl(0.038, 0.038, 0.004, 14, 0x5cd4e6, { y: 0.01 }, 'water'); statue(T, 0, 0, 0.05); }, 0, 0.36, 0, 1, 0.05); cafe(v, -0.26, 0.32, ROUGE); cafe(v, 0.26, 0.32, 0xf2c94c);
      v.remplir((x, z) => (Math.abs(x) > 0.27 && z < 0.34 ? 'maisons' : null), { maisons: { ...STYLES.bourgeois, h: [0.07, 0.1] } }, { arbres: 44 });
    } else if (n === 2) {
      place(0.3, 0.8, 0.46); v.lieu('Opéra', (T) => {
        const c = 0xf0e2c4, V = 0x5f9c8a, OR = 0xe2b84a; T.box(0.5, 0.03, 0.42, 0xe8dcc0); T.box(0.44, 0.14, 0.24, c, { y: 0.03, z: -0.02 }); fen4(T, 0.44, 0.14, 0.24, 9, 2, 0.03, 0xffd890, 0, -0.02); T.box(0.46, 0.01, 0.26, BLANC, { y: 0.17, z: -0.02 }); T.box(0.24, 0.12, 0.2, c, { y: 0.17, z: -0.08 }); T.gable(0.25, 0.06, 0.21, V, { y: 0.29, z: -0.08 });
        for (const s of [-1, 1]) { T.box(0.09, 0.17, 0.28, c, { x: s * 0.2, y: 0.03, z: 0 }); fen(T, 0.09, 0.17, 0.28, 2, 3, 0.03, 0xffd890, s * 0.2, 0); T.tronc(0.1, 0.04, 0.29, 0.03, 0.2, V, { x: s * 0.2, y: 0.2 }); statue(T, s * 0.2, 0.12, 0.05, OR, 0.2); }
        coupole(T, 0, 0.18, 0.02, 0.085, c, V, 0.036); portique(T, 0.3, 0.1, 8, BLANC, 0.115, { y: 0.07, fronton: false }); T.box(0.3, 0.04, 0.03, c, { y: 0.03, z: 0.112 }); T.box(0.31, 0.022, 0.05, c, { y: 0.182, z: 0.115 }); T.box(0.24, 0.006, 0.052, OR, { y: 0.188, z: 0.115 }, 'neonGold'); for (let i = -2; i <= 2; i++) T.box(0.026, 0.034, 0.003, 0xffd890, { x: i * 0.052, y: 0.034, z: 0.129 }, 'winWarm');
        perron(T, 0.24, 5, 0.13, 0xf2ead8); T.box(0.06, 0.004, 0.11, 0xb8242c, { y: 0.03, z: 0.185, rx: 0.33 }); for (const s of [-1, 1]) lampe(T, s * 0.15, 0.2, 0.08);
      }, 0, -0.17, 0, 1, 0.52, 0.48);
      v.lieu('Fontaine', (T) => { T.cyl(0.06, 0.066, 0.014, 18, BLANC); T.cyl(0.052, 0.052, 0.004, 18, 0x5cd4e6, { y: 0.012 }, 'water'); T.cyl(0.022, 0.026, 0.026, 10, BLANC, { y: 0.01 }); T.cyl(0.018, 0.018, 0.004, 10, 0x5cd4e6, { y: 0.035 }, 'water'); statue(T, 0, 0, 0.04, 0xe2b84a, 0.03); }, 0, 0.33, 0, 1, 0.066);
      cafe(v, -0.2, 0.42, ROUGE); cafe(v, 0.2, 0.42, ROUGE); for (const [x, z, c] of [[-0.18, 0.24, 0xc83a5a], [0.18, 0.24, 0x2f6fc4]]) { affiche(t, x, z, c); v.reserver(disque(x, z, 0.03)); }
      v.remplir((x, z) => (Math.abs(x) > 0.33 || z < -0.44 ? 'maisons' : null), { maisons: STYLES.haussmann }, { arbres: 40 });
    } else {
      v.sol(rect(0, 0.14, 0.9, 1.1), 0xe8e4dc, { h: 0.002, garde: false }); v.lieu('Salle aux voiles', (T) => { T.box(0.76, 0.014, 0.54, 0xe6dccb); T.box(0.7, 0.03, 0.46, 0xeee6d6, { z: -0.02 }); for (let i = 0; i < 4; i++) T.box(0.4 + i * 0.02, 0.028 - i * 0.007, 0.018, 0xf4eee2, { z: 0.218 + i * 0.018 }); }, 0, -0.06, 0, 1, 0.78, 0.56);
      for (const [x, z, w, h, d] of [[-0.18, -0.2, 0.13, 0.24, 0.13], [-0.18, -0.09, 0.15, 0.37, 0.15], [-0.18, 0.05, 0.12, 0.25, 0.12], [0.18, -0.2, 0.105, 0.2, 0.11], [0.18, -0.1, 0.125, 0.31, 0.13], [0.18, 0.02, 0.1, 0.21, 0.1]]) voile(v, x, z - 0.02, 0, w * 1.22, h * 1.25, d * 1.25); voile(v, 0, 0.13, 0, 0.055, 0.13, 0.07);
      for (const s of [-1, 1]) v.lieu('Miroir d’eau', (T) => { T.box(0.14, 0.005, 0.1, BLANC); T.box(0.126, 0.004, 0.086, 0x5cd4e6, { y: 0.003 }, 'water'); }, s * 0.2, 0.33, 0, 1, 0.14, 0.1);
      v.lieu('Écran', (T) => { for (const s of [-1, 1]) T.cyl(0.004, 0.005, 0.11, 6, SOMBRE, { x: s * 0.05 }); T.box(0.14, 0.075, 0.008, SOMBRE, { y: 0.05 }); T.box(0.13, 0.066, 0.01, 0x7a5ad8, { y: 0.054 }, 'neonViolet'); T.box(0.05, 0.03, 0.012, 0xf2c94c, { x: -0.02, y: 0.07 }, 'neonGold'); }, -0.12, 0.5, 0.3, 1, 0.15, 0.03);
      t.box(0.06, 0.003, 0.3, 0xb8242c, { z: 0.42 }); v.reserver(rect(0, 0.42, 0.13, 0.32)); cafe(v, 0.17, 0.5, 0x7a5ad8); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) lampe(t, s * 0.05, 0.3 + k * 0.08, 0.05); verdure(v, 60);
    }
   
  }
  niveaux('theatre', theatre, { rue: true, sol: [0xd8d2c6, 0xd8d2c6, 0xa6c47c] });

  // ═══════════════════════════════════════════════════════════════════════════
  //  BASE MILITAIRE : le plan des camps d'époque (l'état-major au milieu, des rues, l'armée en rangs autour) ; infanterie, puis blindés et artillerie, puis aviation
  // ═══════════════════════════════════════════════════════════════════════════
  const KAKI = 0x5f7046, KAKI2 = 0x75845a;
  const caserne = (T, l = 0.26) => { T.box(l, 0.055, 0.1, 0xb8b496); fen(T, l, 0.055, 0.1, Math.round(l / 0.032), 1, 0, 0x8fa8b0); T.gable(0.12, 0.045, l + 0.012, KAKI, { y: 0.055, ry: Q }); T.box(0.022, 0.034, 0.004, 0x4a5236, { z: 0.052 }); for (const s of [-1, 1]) T.box(0.012, 0.02, 0.012, 0x8a8e80, { x: s * l * 0.3, y: 0.09 }); };
  const mirador = (T, h = 0.13) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.rod(a * 0.022, 0, b * 0.022, a * 0.016, h, b * 0.016, 0.004, 0.003, 0x6a5a40); T.box(0.048, 0.005, 0.048, 0x6a5a40, { y: h }); T.box(0.04, 0.024, 0.04, KAKI2, { y: h + 0.005 }); T.box(0.042, 0.01, 0.042, 0x35404e, { y: h + 0.016 }, 'winWarm'); T.cone(0.04, 0.02, 4, KAKI, { y: h + 0.034, ry: PI / 4 }); };
  const helico = (v, x, z, ry, k = 1.2) => { const T = v.T(x, z, ry, k); T.ball(0.024, KAKI, { y: 0.032, sz: 1.7, detail: 1 }); T.ball(0.019, 0x35404e, { y: 0.035, z: 0.022, sz: 1.1, detail: 1 }, 'winWarm'); T.rod(0, 0.036, -0.03, 0, 0.044, -0.095, 0.007, 0.004, KAKI); T.box(0.004, 0.028, 0.014, KAKI, { y: 0.04, z: -0.095 }); T.cyl(0.003, 0.003, 0.014, 5, SOMBRE, { y: 0.054 }); for (const s of [-1, 1]) T.box(0.003, 0.003, 0.07, SOMBRE, { x: s * 0.018, y: 0.004 }); const [a, b, c] = T.pt(0, 0.068, 0); v.tournant('helice', (H) => { for (const r of [0, Q]) H.box(0.17 * k, 0.0025, 0.008 * k, 0x2c3036, { ry: r }); H.cyl(0.005, 0.005, 0.006, 6, SOMBRE); }, a, b, c); };
  const jet = (T, col = 0x8a98a4) => { T.cyl(0.011, 0.009, 0.1, 9, col, { y: 0.02, rx: Q, centerY: true }); T.cone(0.011, 0.04, 9, col, { y: 0.02, z: 0.07, rx: Q, centerY: true }); T.ball(0.008, 0x35404e, { y: 0.03, z: 0.03, sz: 1.9, detail: 1 }, 'winWarm'); T.tronc(0.13, 0.004, 0.05, 0.05, 0.04, col, { y: 0.017, z: -0.012 }); T.tronc(0.06, 0.004, 0.024, 0.03, 0.02, col, { y: 0.022, z: -0.052 }); for (const s of [-1, 1]) T.box(0.003, 0.026, 0.022, col, { x: s * 0.013, y: 0.026, z: -0.05, rz: -s * 0.25 }); for (const [x, z] of [[0, 0.045], [-0.02, -0.01], [0.02, -0.01]]) T.cyl(0.002, 0.002, 0.012, 4, SOMBRE, { x, y: 0.004, z }); };
  /** Le même repère, k fois plus grand (un objet mobile est dessiné autour de son origine). */
  const agrandi = (T, k) => Object.fromEntries(['box', 'cyl', 'cone', 'ball', 'tronc'].map((f) => [f, (...a) => { const n = { box: 3, cyl: 3, cone: 2, ball: 1, tronc: 5 }[f], i = { box: 4, cyl: 5, cone: 4, ball: 2, tronc: 6 }[f], o = { ...a[i] }; for (const c of ['x', 'y', 'z']) if (o[c]) o[c] *= k; a = a.map((x, j) => (j < n ? x * k : x)); a[i] = o; return T[f](...a); }]));
  const obstacles = (T) => { T.box(0.2, 0.003, 0.09, 0xb89a6a); for (let i = 0; i < 3; i++) T.box(0.004, 0.024, 0.07, 0x7a5a38, { x: -0.075 + i * 0.022, y: 0 }); T.rod(-0.01, 0, -0.035, -0.01, 0.05, 0, 0.003, 0.003, 0x7a5a38); T.rod(-0.01, 0, 0.035, -0.01, 0.05, 0, 0.003, 0.003, 0x7a5a38); for (let i = 0; i < 3; i++) T.torus(0.012, 0.004, 5, 10, 0x2c2e34, { x: 0.03 + i * 0.02, y: 0.005, rx: Q, z: (i % 2) * 0.03 - 0.015 }); };
  // l'armée moderne, comme les légions et les grenadiers des camps d'époque : des unités alignées, plus nombreuses à chaque niveau (avant vers +z)
  const soldat = (T, x = 0, z = 0, haut = KAKI) => { for (const s of [-1, 1]) T.box(0.0045, 0.012, 0.006, 0x3c4230, { x: x + s * 0.0032, z }); T.box(0.013, 0.014, 0.008, haut, { x, y: 0.012, z }); T.ball(0.0045, 0xe0b48a, { x, y: 0.029, z, detail: 0 }); T.box(0.011, 0.005, 0.011, 0x3f4a2c, { x, y: 0.0305, z }); T.rod(x + 0.008, 0.012, z + 0.004, x + 0.008, 0.036, z + 0.001, 0.0014, 0.001, SOMBRE); };
  const char = (T) => { for (const s of [-1, 1]) T.box(0.014, 0.015, 0.092, 0x2c2e28, { x: s * 0.024 }); T.box(0.05, 0.012, 0.084, KAKI, { y: 0.009 }); T.tronc(0.048, 0.008, 0.074, 0.038, 0.056, KAKI2, { y: 0.021 }); T.tronc(0.036, 0.014, 0.044, 0.024, 0.03, KAKI, { y: 0.028, z: -0.006 }); T.rod(0, 0.035, 0.012, 0, 0.038, 0.078, 0.0032, 0.0026, 0x3f4a2c); T.cyl(0.007, 0.007, 0.004, 8, 0x3f4a2c, { x: -0.006, y: 0.042, z: -0.01 }); T.box(0.005, 0.003, 0.012, ROUGE, { x: 0.018, y: 0.029, z: -0.03 }); };
  const obusier = (T) => { for (const s of [-1, 1]) { T.cyl(0.012, 0.012, 0.005, 10, 0x26282e, { x: s * 0.018, y: 0.012, z: 0, rz: Q, centerY: true }); T.rod(s * 0.006, 0.012, 0, s * 0.022, 0.002, -0.052, 0.003, 0.0024, KAKI); } T.box(0.034, 0.02, 0.003, KAKI2, { y: 0.01, z: 0.008 }); T.rod(0, 0.018, -0.014, 0, 0.044, 0.062, 0.0046, 0.0034, 0x3f4a2c); for (const s of [-1, 1]) soldat(T, s * 0.032, -0.024); };
  const lanceMissiles = (T) => { T.box(0.032, 0.012, 0.106, KAKI, { y: 0.008 }); T.box(0.032, 0.022, 0.022, KAKI2, { y: 0.02, z: 0.042 }); T.box(0.0325, 0.009, 0.014, 0x35404e, { y: 0.03, z: 0.046 }, 'winWarm'); for (const s of [-1, 1]) for (const z of [-0.036, -0.006, 0.036]) T.cyl(0.008, 0.008, 0.005, 8, 0x26282e, { x: s * 0.016, y: 0.008, z, rz: Q, centerY: true }); for (const s of [-1, 1]) for (const h of [0, 0.017]) { T.rod(s * 0.009, 0.024 + h, -0.048, s * 0.009, 0.05 + h, 0.022, 0.0078, 0.0078, 0x4a5236); T.rod(s * 0.009, 0.05 + h, 0.022, s * 0.009, 0.0545 + h, 0.034, 0.0062, 0.001, BLANC); } };
  const tente = (T) => { T.gable(0.075, 0.045, 0.09, KAKI2); T.box(0.018, 0.026, 0.002, 0x3c4230, { z: 0.046 }); };
  const TERRE = 0xd9c79a, BETON = 0x9a9ca0;
  const sommet = (i, r = 0.755) => [Math.cos((i - 0.5) * PI / 3) * r, Math.sin((i - 0.5) * PI / 3) * r];
  /** La clôture, ouverte à l'est et à l'ouest là où passent les rues (leurs z). */
  const cloture = (v, RUES) => {
    const t = v.T(0, 0);
    for (let k = 0; k < 6; k++) {
      const A = sommet(k), B = sommet(k + 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), ry = Math.atan2(-(B[1] - A[1]), B[0] - A[0]), M = 12;
      for (let i = 0; i < M; i++) { const u = (i + 0.5) / M, x = A[0] + (B[0] - A[0]) * u, z = A[1] + (B[1] - A[1]) * u; if (k % 3 === 0 && RUES.some((r) => Math.abs(z - r) < 0.05)) continue; t.box(l / M, 0.0025, 0.002, 0xc8ccc4, { x, y: 0.036, z, ry }); t.box(l / M, 0.0025, 0.002, 0xc8ccc4, { x, y: 0.02, z, ry }); t.box(0.004, 0.042, 0.004, 0x8a8e84, { x: A[0] + (B[0] - A[0]) * (i / M), z: A[1] + (B[1] - A[1]) * (i / M) }); }
    }
  };
  const troupes = (v) => {
    /** Des unités en rangs : f, nx × nz, tous les dx et dz, sur leur terre-plein. */
    const rangs = (nom, f, x, z, nx, nz, dx, dz, { k = 1, ry = 0, sol = TERRE } = {}) => { v.lieu(nom, (T) => T.box(nx * dx, 0.003, nz * dz, sol), x, z, 0, 1, nx * dx, nz * dz); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) f(v.T(x + (i - (nx - 1) / 2) * dx, z + (j - (nz - 1) / 2) * dz, ry, k, Y + 0.003)); };
    const section = (x, z, nx, nz) => { rangs('Section', (T) => soldat(T), x, z, nx, nz, 0.026, 0.026, { k: 1.15 }); const T = v.T(x, z + nz * 0.013 + 0.012, PI, 1.15); soldat(T, 0, 0, 0x2f4a6a); drapeau(T, 0.03, 0, 0.075, TRICOLORE); }; // (son officier et son drapeau devant)
    return { rangs, section };
  };
  function militaire(v, n) {
    const t = v.T(0, 0), RUES = [-0.29, 0.21], { rangs, section } = troupes(v);
    cloture(v, RUES);
    for (const z of RUES) v.rue([[-0.7, z], [0.7, z]], 0.04); for (const s of [-1, 1]) v.rue([[s * 0.2, RUES[0]], [s * 0.2, RUES[1]]], 0.034);
    for (const i of n === 1 ? [1, 5] : [1, 3, 4, 5]) { const [x, z] = sommet(i, 0.69); v.lieu('Mirador ' + i, (T) => mirador(T), x * 0.965, z * 0.965, 0, 1.2, 0.032); }
    for (const s of [-1, 1]) { v.lieu('Poste de garde', (T) => { T.box(0.034, 0.04, 0.034, BLANC); T.box(0.036, 0.012, 0.036, 0x35404e, { y: 0.018 }, 'winWarm'); T.box(0.044, 0.006, 0.044, KAKI, { y: 0.04 }); }, s * 0.62, 0.268, 0, 1, 0.044, 0.044); for (let i = 0; i < 4; i++) t.box(0.004, 0.005, 0.012, i % 2 ? BLANC : ROUGE, { x: s * 0.644, y: 0.024, z: 0.236 - i * 0.012 }); }
    // au milieu : l'état-major, qui grandit, et sa place d'armes
    v.lieu('État-major', (T) => {
      const h = [0.055, 0.075, 0.1][n - 1]; T.box(0.2, h, 0.07, 0xd8cfae); fen(T, 0.2, h, 0.07, 7, n === 3 ? 3 : n, 0, 0x8fa8b0); T.gable(0.084, 0.034, 0.21, KAKI, { y: h, ry: Q });
      T.box(0.05, h + 0.016, 0.084, 0xe6dfc6, { z: 0.002 }); T.gable(0.056, 0.022, 0.09, KAKI, { y: h + 0.016 }); T.box(0.018, 0.028, 0.004, 0x4a5236, { z: 0.045 });
      if (n > 1) for (const s of [-1, 1]) { T.box(0.046, h * 0.8, 0.1, 0xe0d8ba, { x: s * 0.115, z: 0.012 }); fen(T, 0.046, h * 0.8, 0.1, 2, n === 3 ? 2 : 1, 0.012, 0x8fa8b0, s * 0.115); T.gable(0.052, 0.024, 0.108, KAKI, { x: s * 0.115, y: h * 0.8, z: 0.012 }); }
      if (n === 3) antenne(T, 0.06, h + 0.02, 0, 0.09);
    }, 0, -0.2, 0, 1.08, 0.29, 0.11);
    v.lieu('Place d’armes', (T) => { T.box(0.3, 0.003, 0.24, 0x7c7f86); for (let i = 0; i < 5; i++) T.box(0.26, 0.001, 0.003, BLANC, { y: 0.003, z: -0.09 + i * 0.045 }); drapeau(T, 0, -0.1, 0.17, TRICOLORE); }, 0, 0.035, 0, 1, 0.3, 0.24);
    v.mobile((T) => { for (let i = 0; i < 3; i++) for (let j = 0; j < [2, 3, 4][n - 1]; j++) soldat(T, (i - 1) * 0.026, -j * 0.028); }, [[-0.1, 0], [0.1, 0], [0.1, 0.12], [-0.1, 0.12]], { v: 0.035, pauses: [[0.52, 3]], y: Y + 0.003 });
    // à l'ouest, l'infanterie : ses casernes, ses sections
    const etage = (T, l) => { caserne(T, l); if (n === 3) { const U = v.T(...[T.pt(0, 0, 0)].map((p) => [p[0], p[2]])[0], 0, 1, Y + 0.05); caserne(U, l); } };
    v.lieu('Caserne A', (T) => etage(T, 0.34), -0.43, -0.205, 0, 1, 0.355, 0.12); if (n > 1) v.lieu('Caserne B', (T) => etage(T, 0.34), -0.43, -0.07, 0, 1, 0.355, 0.12);
    if (n === 1) { section(-0.52, 0.0, 6, 4); v.lieu('Obstacles', obstacles, -0.33, 0.02, Q, 1.1, 0.2, 0.09); } else { section(-0.53, 0.085, 7, 5); section(-0.32, 0.085, 7, 5); }
    // à l'est, les blindés : camions, puis hangar et chars, puis chars et lance-missiles
    const parc = (x, z, m) => v.lieu('Camions', (T) => { T.box(m * 0.052 + 0.02, 0.003, 0.11, BETON); for (let i = 0; i < m; i++) camion(T, (i - (m - 1) / 2) * 0.052, 0, 0, KAKI, KAKI2, 0.085); }, x, z, 0, 1.1, m * 0.052 + 0.02, 0.11);
    if (n === 1) { parc(0.42, -0.18, 5); rangs('Chars', char, 0.42, 0.05, 3, 1, 0.09, 0.13, { k: 1.1 }); }
    else { for (const x of [0.33, 0.53]) v.lieu('Hangar', (T) => { hangar(T, 0.17, 0.09, 0.13, 0x7f8c74); T.box(0.18, 0.004, 0.15, BETON); }, x, -0.175, 0, 1, 0.18, 0.15); rangs('Chars', char, 0.43, n === 2 ? 0.05 : 0.04, 5, n === 2 ? 1 : 2, 0.077, 0.118, { k: 1.05 }); }
    // au sud : tentes et jeeps, puis artillerie, hélicoptère et lance-missiles
    const jeep = (T) => { T.box(0.024, 0.012, 0.046, KAKI, { y: 0.005 }); T.box(0.022, 0.01, 0.022, KAKI2, { y: 0.017, z: -0.006 }); T.box(0.02, 0.008, 0.002, 0x9fc3da, { y: 0.017, z: 0.007 }, 'winWarm'); for (const a of [-1, 1]) for (const b of [-1, 1]) T.cyl(0.006, 0.006, 0.004, 8, 0x26282e, { x: a * 0.013, y: 0.004, z: b * 0.015, rz: Q }); };
    if (n === 1) { rangs('Tentes', tente, -0.24, 0.36, 3, 2, 0.1, 0.1); rangs('Jeeps', jeep, 0.24, 0.33, 4, 1, 0.05, 0.09, { k: 1.3, sol: BETON }); }
    else {
      v.lieu('Hélistation', (T) => heliport(T, 0.1), 0, 0.42, 0, 1, 0.1); helico(v, 0, 0.42, 0.5, 1.35);
      rangs('Artillerie', obusier, -0.32, 0.36, n === 2 ? 2 : 3, 1, 0.095, 0.14, { k: 1.25 }); rangs('Lance-missiles', lanceMissiles, 0.31, 0.36, n === 2 ? 2 : 3, 1, 0.075, 0.15, { k: 1.15, sol: BETON });
    }
    // au nord : le bivouac, puis le radar, puis la piste et ses avions
    const radar = (x, z, s) => { v.lieu('Radar', (T) => { T.cyl(0.075, 0.08, 0.04, 12, 0xb8bcb0); T.cyl(0.016, 0.022, 0.05, 8, GRIS, { y: 0.04 }); }, x, z, 0, s, 0.082); v.tournant('radar', (H) => { H.box(0.02 * s, 0.03 * s, 0.02 * s, SOMBRE); H.cyl(0.062 * s, 0.02 * s, 0.022 * s, 14, BLANC, { y: 0.045 * s, z: 0.012 * s, rx: 1.15, centerY: true }, 'doubleSide'); }, x, Y + 0.095 * s, z); };
    if (n === 1) { rangs('Bivouac', tente, 0, -0.42, 5, 1, 0.1, 0.11); section(0, -0.56, 7, 3); }
    else if (n === 2) { rangs('Bivouac', tente, -0.15, -0.43, 4, 2, 0.1, 0.105); radar(0.27, -0.42, 0.95); section(0, -0.62, 6, 2); }
    else {
      v.lieu('Piste', (T) => { T.box(0.98, 0.003, 0.1, 0x4a4e58); for (let i = -4; i <= 4; i++) T.box(0.05, 0.001, 0.006, BLANC, { x: i * 0.1, y: 0.003 }); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) T.box(0.04, 0.001, 0.008, BLANC, { x: s * 0.455, y: 0.003, z: (k - 2) * 0.017 }); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) T.ball(0.004, 0xffe9a8, { x: (i - 4) * 0.115, y: 0.004, z: s * 0.053, detail: 0 }, 'neonGold'); }, 0, -0.385, 0, 1, 0.98, 0.11);
      v.mobile((T) => jet({ ...T, ...agrandi(T, 1.2) }), [[-0.4, -0.385], [0.4, -0.385]], { v: 0.07, pauses: [[0.8, 4], [0, 4]], y: Y + 0.003 });
      rangs('Avions', jet, -0.09, -0.52, 3, 1, 0.115, 0.15, { k: 0.85, sol: BETON }); radar(0.27, -0.51, 0.6);
      v.lieu('Tour de contrôle', (T) => { T.cyl(0.024, 0.034, 0.17, 10, BLANC); T.cyl(0.05, 0.036, 0.034, 10, 0x35404e, { y: 0.17 }, 'winWarm'); T.cyl(0.054, 0.054, 0.007, 10, BLANC, { y: 0.204 }); antenne(T, 0, 0.21, 0, 0.05); }, 0.15, -0.53, 0, 1, 0.056);
    }
    v.mobile(jeep, tourAnneau(0.706), { v: 0.05, y: 0.017, pauses: [[1.2, 3]] });
    const depot = { w: [0.07, 0.1], d: 0.06, h: [0.034, 0.05], f: (T, w, d, h, rng) => { T.box(w, h, d, rng() < 0.5 ? 0xd8cfae : 0xb8b496); T.gable(d + 0.01, 0.024, w + 0.008, KAKI, { y: h, ry: Q }); T.box(0.016, h * 0.6, 0.003, 0x4a5236, { z: d / 2 + 0.001 }); } };
    v.remplir(() => (v.rng() < [0.02, 0.06, 0.12][n - 1] ? 'depot' : null), { depot }, { arbres: [46, 42, 38][n - 1] });
  }
  niveaux('militaire', militaire, { rue: true, sol: 0xc6bd90 });

  // ═══════════════════════════════════════════════════════════════════════════
  //  SÉCURITÉ : la police en bleu à l'ouest, les pompiers en rouge à l'est et leur terrain d'entraînement, le centre d'appel et son antenne entre eux
  // ═══════════════════════════════════════════════════════════════════════════
  const patrouille = (T, x, z, ry = 0) => { auto(T, x, z, ry, BLANC); T.box(0.0215, 0.004, 0.044, BLEU, { x, y: 0.009, z, ry }); T.box(0.014, 0.004, 0.005, 0x3a7ae8, { x, y: 0.024, z, ry }, 'neonCyan'); };
  const pompe = (T, x, z, ry = 0, echelle = false) => { camion(T, x, z, ry, ROUGE, ROUGE, echelle ? 0.11 : 0.085); const c = Math.cos(ry), s = Math.sin(ry); T.box(0.029, 0.005, echelle ? 0.07 : 0.055, 0xf4f4f0, { x: x - s * 0.012, y: 0.018, z: z - c * 0.012, ry }); T.box(0.014, 0.005, 0.005, 0x3a7ae8, { x: x + s * 0.03, y: 0.031, z: z + c * 0.03, ry }, 'neonCyan'); if (echelle) for (const k of [-1, 1]) T.rod(x + c * k * 0.005 - s * 0.04, 0.04, z - s * k * 0.005 - c * 0.04, x + c * k * 0.005 + s * 0.05, 0.058, z - s * k * 0.005 + c * 0.05, 0.002, 0.002, 0xd8dce2); };
  const mat = (T, h) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.rod(a * 0.018, 0, b * 0.018, a * 0.004, h, b * 0.004, 0.003, 0.002, ROUGE); for (let k = 1; k < 6; k++) { const u = k / 6, w = 0.036 * (1 - u * 0.78); T.box(w, 0.003, w, k % 2 ? BLANC : ROUGE, { y: h * u }); } T.cyl(0.002, 0.002, h * 0.16, 4, BLANC, { y: h }); T.ball(0.006, 0xff4a3a, { y: h * 1.16, detail: 0 }, 'neonRed'); };
  const parabole = (T, x, y, z, r, ry = 0.5) => { T.cyl(0.005, 0.007, r * 0.9, 6, GRIS, { x, y, z }); T.cyl(r, r * 0.25, r * 0.36, 14, BLANC, { x, y: y + r * 1.1, z, rx: 0.9, ry, centerY: true }, 'doubleSide'); };
  function securite(v, n, spe) {
    const t = v.T(0, 0), gp = spe === 'deux' ? 1.12 : spe === 'commissariat' ? 1.3 : spe === 'pompiers' ? 0.78 : 1, gf = spe === 'deux' ? 1.12 : spe === 'pompiers' ? 1.3 : spe === 'commissariat' ? 0.78 : 1, axe = spe === 'commissariat' ? 0.1 : spe === 'pompiers' ? -0.14 : -0.02;
    const nP = Math.max(1, Math.round((n + 1) * gp)), nF = Math.max(1, Math.round((n + 1) * gf)), hP = [0.11, 0.16, 0.225][n - 1] * (0.6 + gp * 0.4), hF = [0.1, 0.125, 0.15][n - 1] * (0.6 + gf * 0.4);
    // la police
    const wP = [0.25, 0.29, 0.32][n - 1] * gp, xP = axe - 0.09 - wP / 2, gwP = nP * 0.066 + 0.02; v.sol(rect(0, -0.15, 1.16, 0.64), 0xd6d8dc, { h: 0.001, garde: false });
    v.lieu('Police', (T) => {
      T.box(wP, hP, 0.15, BLANC); fen4(T, wP, hP, 0.15, Math.round(wP / 0.036), Math.round(hP / 0.04), 0, 0x7fa8cc); for (let y = 0.04; y < hP - 0.01; y += 0.045) T.box(wP + 0.004, 0.005, 0.154, BLEU, { y }); T.box(wP + 0.02, 0.016, 0.17, BLEU, { y: hP });
      T.box(0.07, 0.034, 0.03, BLEU, { z: 0.086 }); T.box(0.09, 0.02, 0.006, 0x2456c8, { y: hP * 0.6, z: 0.08 }, 'neonCyan'); T.ball(0.009, 0x3a7ae8, { y: 0.042, z: 0.1, detail: 1 }, 'neonCyan'); if (n === 3) { const H = v.T(xP, -0.33, 0, 1, Y + hP + 0.016); heliport(H, 0.06); } else technique(T, wP, 0.15, hP + 0.016);
    }, xP, -0.33, 0, 1, wP + 0.02, 0.2);
    v.lieu('Garages de la police', (T) => { garages(T, nP, 0.066, 0.058, 0.09, BLANC, 0x4f86d8, BLEU); T.box(gwP, 0.003, 0.09, 0x5b5d66, { z: 0.09 }); }, xP, -0.12, 0, 1, gwP + 0.014, 0.1);
    for (let i = 0; i < nP; i++) if (i % 2 === 0 || n === 3) patrouille(t, xP + (i - (nP - 1) / 2) * 0.066, -0.035, 0); v.reserver(rect(xP, -0.02, gwP, 0.1));
    v.lieu('Parking de la police', (T) => { T.box(0.24, 0.003, 0.1, 0x5b5d66); for (let i = 0; i < 5; i++) T.box(0.002, 0.001, 0.08, BLANC, { x: (i - 2) * 0.046, y: 0.003 }); for (let i = 0; i < 2 + n; i++) if (i < 4) patrouille(T, (i - 1.5) * 0.046, 0, PI); }, xP, 0.15, 0, 1, 0.24, 0.1); drapeau(t, xP - 0.03, 0.26, 0.13, TRICOLORE); v.reserver(disque(xP - 0.01, 0.26, 0.04));
    // le centre d'appel
    const ha = [0.2, 0.32, 0.38][n - 1]; v.lieu('Centre d’appel', (T) => { T.box(0.12, 0.05, 0.11, 0xe8ecf0); T.box(0.122, 0.018, 0.112, 0x35404e, { y: 0.02 }, 'winWarm'); T.box(0.13, 0.01, 0.12, 0xf2b23c, { y: 0.05 }); T.box(0.05, 0.014, 0.004, 0xf2b23c, { y: 0.036, z: 0.058 }, 'neonGold'); mat(v.T(axe, -0.45, 0, 1.25, Y + 0.068), ha); if (n === 3) parabole(T, 0.038, 0.06, 0.02, 0.03); if (spe === 'deux') for (const s of [-1, 1]) { T.cyl(0.012, 0.014, 0.16, 8, s < 0 ? BLEU : ROUGE, { x: s * 0.05, z: 0.045 }); T.ball(0.015, s < 0 ? 0x3a7ae8 : 0xff4a3a, { x: s * 0.05, y: 0.172, z: 0.045, detail: 1 }, s < 0 ? 'neonCyan' : 'neonRed'); } }, axe, -0.45, 0, 1.15, 0.13, 0.12); // (deux : le poste de commandement commun, une balise bleue et une rouge)
    // les pompiers
    const pF = 0.088, wF = nF * pF + 0.03, xF = Math.min(axe + 0.1 + wF / 2 + 0.05, 0.6 - wF / 2); v.lieu('Caserne', (T) => {
      T.box(wF, hF, 0.16, 0xf4ede2); T.box(wF + 0.02, 0.018, 0.18, ROUGE, { y: hF }); for (let i = 0; i < nF; i++) { const x = (i - (nF - 1) / 2) * pF; T.box(0.068, 0.066, 0.004, ROUGE, { x, z: 0.081 }); for (const y of [0.022, 0.038]) T.box(0.06, 0.005, 0.006, 0xf8e8e0, { x, y, z: 0.081 }); } if (hF > 0.09) for (let i = 0; i < nF * 2; i++) T.box(0.02, 0.018, 0.003, 0x7fa8cc, { x: (i - (nF * 2 - 1) / 2) * pF / 2, y: hF - 0.03, z: 0.081 }, 'winWarm');
      const h = hF + [0.06, 0.12, 0.17][n - 1]; T.box(0.05, h, 0.05, ROUGE, { x: -wF / 2 - 0.028, z: -0.03 }); for (const y of [0.7, 0.85]) T.box(0.052, 0.012, 0.03, 0x35404e, { x: -wF / 2 - 0.028, y: h * y, z: -0.03 }, 'winWarm'); T.box(0.06, 0.01, 0.06, BLANC, { x: -wF / 2 - 0.028, y: h, z: -0.03 }); if (spe === 'deux') heliport(v.T(xF + 0.04, -0.22, 0, 1, Y + hF + 0.018), 0.062); else technique(T, wF, 0.16, hF + 0.018);
    }, xF, -0.22, 0, 1, wF + 0.02 + 0.1, 0.18);
    t.box(wF, 0.003, 0.13, 0x5b5d66, { x: xF, z: -0.065 }); v.reserver(rect(xF, -0.065, wF, 0.13)); for (let i = 0; i < nF; i++) if (i % 2 === 0) pompe(v.T(xF + (i - (nF - 1) / 2) * pF, -0.055, 0, 1.2), 0, 0, 0, i === 0 && n > 1);
    // leur terrain d'entraînement : la tour d'exercice, la cible et les cônes
    const zT = 0.24; v.sol(rect(0.3, zT + 0.02, 0.44, 0.34), 0xd8b48a, { h: 0.003, garde: false });
    v.lieu('Tour d’exercice', (T) => { const h = [0.17, 0.22, 0.27][n - 1]; T.box(0.085, h, 0.07, 0xc8382c); for (let y = 0.02; y < h - 0.03; y += 0.05) { T.box(0.03, 0.028, 0.003, 0x2c2e34, { x: -0.014, y, z: 0.036 }); T.box(0.05, 0.004, 0.02, GRIS, { x: 0.052, y: y + 0.03 }); } T.box(0.095, 0.008, 0.08, BLANC, { y: h }); T.rod(0.055, 0, 0.03, 0.055, h, 0.03, 0.002, 0.002, GRIS); for (const y of [0.05, 0.1]) T.ball(0.012, 0xff8a2a, { x: -0.014, y, z: 0.034, detail: 0 }, 'neonOrange'); }, 0.42, zT - 0.08, 0, 1, 0.12, 0.08);
    v.lieu('Cible', (T) => { for (const s of [-1, 1]) T.cyl(0.002, 0.002, 0.03, 4, 0x7a5a38, { x: s * 0.02 }); [[0.036, BLANC], [0.026, ROUGE], [0.016, BLANC], [0.008, ROUGE]].forEach(([r, c], i) => T.cyl(r, r, 0.006 + i * 0.002, 16, c, { y: 0.045, rx: Q, centerY: true })); }, 0.18, zT - 0.09, 0.5, 1, 0.08, 0.03);
    for (let i = 0; i < 6; i++) { const x = 0.15 + i * 0.052, z = zT + 0.05 + (i % 2) * 0.055; t.box(0.022, 0.003, 0.022, 0xf0742a, { x, y: 0.003, z }); t.cone(0.011, 0.034, 8, 0xf0742a, { x, y: 0.004, z }); t.cyl(0.0055, 0.0075, 0.007, 8, BLANC, { x, y: 0.018, z }); } v.reserver(rect(0.3, zT + 0.02, 0.44, 0.34));
    v.mobile((T) => patrouille(T, 0, 0), tourAnneau(0.7), { v: 0.07, y: 0.017, pauses: [[0.8, 3]] }); if (n > 1) v.mobile((T) => pompe(T, 0, 0), tourAnneau(0.712, -1), { v: 0.055, y: 0.017, pauses: [[0.5, 5]] });
    verdure(v, 44);
  }
  niveaux('securite', (v, n) => securite(v, n), { rue: true, sol: 0x9cc068 });
  for (const spe of ['commissariat', 'pompiers']) poser('securite_' + spe, (v, n) => securite(v, n, spe), { rue: true, sol: 0x9cc068 });
  poser('securite_pompiers+commissariat', (v, n) => securite(v, n, 'deux'), { rue: true, sol: 0x9cc068 });

  // ═══════════════════════════════════════════════════════════════════════════
  //  HÔPITAL (niveaux 1 et 2) : l'hôpital au centre, quelques petits bâtiments autour
  // ═══════════════════════════════════════════════════════════════════════════
  function hopital(v, n) {
    const TEAL = 0x2f98a8, t = v.T(0, 0), aile = (T, w, h, d, x, z) => { T.box(w, h, d, BLANC, { x, z }); fen4(T, w, h, d, Math.round(Math.max(w, d) / 0.036), Math.max(1, Math.round(h / 0.04)), 0, VITRE, x, z); T.box(w + 0.012, 0.014, d + 0.012, TEAL, { x, y: h, z }); }, ambulance = (T, x, z, ry) => { camion(T, x, z, ry, BLANC, BLANC, 0.07); T.box(0.029, 0.005, 0.045, ROUGE, { x, y: 0.02, z, ry }); T.box(0.012, 0.005, 0.005, 0x3a7ae8, { x, y: 0.037, z, ry }, 'neonCyan'); };
    const petit = (nom, x, z, ry) => v.lieu(nom, (T) => { T.box(0.13, 0.07, 0.09, BLANC); fen4(T, 0.13, 0.07, 0.09, 4, 2, 0, VITRE); T.box(0.14, 0.01, 0.1, 0xe8486a, { y: 0.07 }); T.box(0.1, 0.004, 0.06, 0x86b84e, { y: 0.08 }); croix(T, 0, 0.05, 0.048, 0.02, false); }, x, z, ry, 1.15, 0.14, 0.1);
    v.sol([[-0.3, -0.42], [0.36, -0.42], [0.42, 0.0], [0.36, 0.36], [-0.3, 0.2]], 0xe0dfda, { h: 0.001, garde: false }); if (n === 1) {
      v.lieu('Clinique', (T) => { aile(T, 0.36, 0.11, 0.15, 0, 0); aile(T, 0.14, 0.085, 0.15, -0.11, 0.14); croix(T, 0.07, 0.124, 0, 0.07); T.box(0.14, 0.008, 0.08, 0xe8486a, { x: 0.08, y: 0.05, z: 0.11 }); for (const x of [0.02, 0.14]) T.cyl(0.003, 0.003, 0.05, 5, BLANC, { x, z: 0.145 }); croix(T, 0.08, 0.085, 0.078, 0.034, false); }, 0, -0.16, 0, 1.25, 0.38, 0.4);
      t.box(0.24, 0.003, 0.16, 0x5b5d66, { x: 0.13, z: 0.12 }); v.reserver(rect(0.13, 0.14, 0.24, 0.16)); ambulance(t, 0.12, 0.09, Q); petit('Cabinet A', -0.46, -0.16, Q); petit('Cabinet B', 0.46, -0.16, -Q); petit('Laboratoire', 0.0, -0.53, 0);
      v.lieu('Parking', (T) => { T.box(0.26, 0.003, 0.1, 0x5b5d66); [BLANC, BLEU, 0xc8ccd2, ROUGE, 0xf2c94c].forEach((c, i) => i !== 3 && auto(T, -0.1 + i * 0.05, 0, 0, c)); }, 0.34, 0.32, 0.35, 1, 0.26, 0.1);
      v.lieu('Jardin', (T) => { T.cyl(0.11, 0.11, 0.004, 18, 0x86b84e); T.cyl(0.034, 0.034, 0.007, 14, BLANC); T.cyl(0.028, 0.028, 0.004, 14, 0x5cd4e6, { y: 0.005 }, 'water'); for (let k = 0; k < 6; k++) T.miniTree(Math.cos(k * 1.05) * 0.08, Math.sin(k * 1.05) * 0.08, 0.6, k % 2 ? 0xf0a8c4 : 0x74a644); }, -0.24, 0.36, 0, 1, 0.11);
    } else {
      v.lieu('Hôpital', (T) => {
        aile(T, 0.42, 0.15, 0.13, 0, -0.1); aile(T, 0.13, 0.21, 0.3, -0.12, 0.03); aile(T, 0.13, 0.13, 0.26, 0.145, 0.04); T.box(0.12, 0.06, 0.12, BLANC, { x: 0.01, z: 0.04 }); T.box(0.1, 0.05, 0.004, VITRE, { x: 0.01, z: 0.101 }, 'winWarm'); T.box(0.14, 0.01, 0.1, 0xe8486a, { x: 0.01, y: 0.06, z: 0.09 });
        croix(T, -0.12, 0.224, 0.12, 0.07); croix(T, -0.12, 0.17, 0.184, 0.05, false); T.box(0.11, 0.01, 0.06, ROUGE, { x: 0.145, y: 0.052, z: 0.195 }); for (const x of [0.1, 0.19]) T.cyl(0.003, 0.003, 0.052, 5, BLANC, { x, z: 0.22 }); T.box(0.07, 0.014, 0.004, 0xe0342c, { x: 0.145, y: 0.066, z: 0.226 }, 'neonRed');
        const H = v.T(0.167, -0.235, 0, 1, Y + 0.189); heliport(H, 0.052);
      }, 0, -0.12, 0, 1.15, 0.44, 0.42);
      t.box(0.3, 0.003, 0.16, 0x5b5d66, { x: 0.14, z: 0.2 }); v.reserver(rect(0.14, 0.2, 0.3, 0.17)); ambulance(t, 0.12, 0.15, 0); ambulance(t, 0.18, 0.16, 0); ambulance(t, 0.21, 0.24, Q);
      petit('Consultations', -0.45, -0.24, Q); petit('Maternité', 0.45, -0.24, -Q); petit('Laboratoire', 0, -0.545, 0); petit('Pharmacie', 0.46, 0.06, -Q); petit('Rééducation', -0.46, 0.02, Q);
      v.lieu('Jardin', (T) => { T.cyl(0.12, 0.12, 0.004, 18, 0x86b84e); T.cyl(0.036, 0.036, 0.007, 14, BLANC); T.cyl(0.03, 0.03, 0.004, 14, 0x5cd4e6, { y: 0.005 }, 'water'); for (let k = 0; k < 7; k++) T.miniTree(Math.cos(k * 0.9) * 0.088, Math.sin(k * 0.9) * 0.088, 0.6, k % 2 ? 0xf0a8c4 : 0x74a644); }, -0.2, 0.34, 0, 1, 0.12);
      v.lieu('Parking', (T) => { T.box(0.26, 0.003, 0.1, 0x5b5d66); [BLANC, BLEU, 0xc8ccd2, ROUGE, 0xf2c94c].forEach((c, i) => auto(T, -0.1 + i * 0.05, 0, 0, c)); }, 0.18, 0.46, 0, 1, 0.26, 0.1);
      v.tournant('helice', (H) => { for (const r of [0, Q]) H.box(0.08, 0.002, 0.004, 0x2c3036, { ry: r }); }, 0.167, Y + 0.23, -0.235); const T = v.T(0.167, -0.235, 0.4, 0.62, Y + 0.194); T.ball(0.024, BLANC, { y: 0.03, sz: 1.6, detail: 1 }); T.ball(0.019, 0x35404e, { y: 0.032, z: 0.02, detail: 1 }, 'winWarm'); T.rod(0, 0.034, -0.03, 0, 0.042, -0.09, 0.006, 0.004, ROUGE);
    }
    v.mobile((T) => ambulance(T, 0, 0, 0), tourAnneau(0.7), { v: 0.08, y: 0.017, pauses: [[1, 4]] }); verdure(v, 50);
  }
  for (const n of [1, 2]) poser('hopital_n' + n, hopital, { rue: true, sol: 0x9cc068 }, n);

  // ═══════════════════════════════════════════════════════════════════════════
  //  DESSALEMENT (niveau 2) : l'usine tournée vers la mer, sa prise d'eau dans un canal ouvert sur le large
  // ═══════════════════════════════════════════════════════════════════════════
  poser('dessalement_n2', (v) => {
    const t = v.T(0, 0), B = 0x2f78c8;
    v.mer([[-0.1, 0.26], [0.1, 0.26], [0.1, 1], [-0.1, 1]], 0x3fa8cc, [[[-0.106, 1], [-0.106, 0.254]], [[0.106, 0.254], [0.106, 1]], [[-0.112, 0.254], [0.112, 0.254]]]);
    v.lieu('Prise d’eau', (T) => { T.box(0.2, 0.05, 0.08, 0xd8dce0); for (let i = 0; i < 5; i++) T.box(0.026, 0.1, 0.004, 0x6a7480, { x: (i - 2) * 0.036, y: -0.07, z: 0.042 }); T.box(0.21, 0.01, 0.09, B, { y: 0.05 }); for (const s of [-1, 1]) T.cyl(0.012, 0.012, 0.03, 8, 0xf2b23c, { x: s * 0.05, y: 0.06 }); }, 0, 0.19, 0, 1, 0.21, 0.09);
    v.lieu('Usine', (T) => { T.box(0.46, 0.13, 0.17, BLANC); fen(T, 0.46, 0.13, 0.17, 12, 2, 0, VITRE); for (let i = 0; i < 4; i++) T.gable(0.116, 0.04, 0.18, B, { x: (i - 1.5) * 0.115, y: 0.13 }); T.box(0.1, 0.07, 0.006, 0x4a5a6a, { x: -0.12, z: 0.086 }); T.box(0.09, 0.026, 0.006, 0x3fc0e0, { x: 0.12, y: 0.09, z: 0.087 }, 'neonCyan'); }, 0, -0.24, 0, 1, 0.48, 0.19);
    for (const s of [-1, 1]) v.lieu('Membranes', (T) => { T.box(0.2, 0.005, 0.15, 0xb8bec6); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) T.cyl(0.0095, 0.0095, 0.13, 8, k === 1 ? 0xdfe8f0 : BLANC, { x: (i - 1.5) * 0.046, y: 0.018 + k * 0.022, rx: Q, centerY: true }); for (const z of [-0.06, 0.06]) T.box(0.19, 0.074, 0.005, B, { z }); }, s * 0.28, -0.04, 0, 1, 0.2, 0.15);
    for (const s of [-1, 1]) v.lieu('Réservoir', (T) => { T.cyl(0.075, 0.075, 0.09, 18, BLANC); T.cyl(0.0765, 0.0765, 0.014, 18, B, { y: 0.06 }); T.cone(0.077, 0.026, 18, 0xdfe6ec, { y: 0.09 }); }, s * 0.42, -0.26, 0, 1, 0.08);
    v.lieu('Bassin', (T) => { T.cyl(0.09, 0.09, 0.02, 20, 0xd8dce0); T.cyl(0.08, 0.08, 0.004, 20, 0x3fb4d8, { y: 0.018 }, 'water'); T.box(0.16, 0.005, 0.012, 0xf2b23c, { y: 0.026 }); T.cyl(0.012, 0.012, 0.03, 8, B, { y: 0.01 }); }, -0.36, 0.27, 0, 1, 0.095);
    v.lieu('Pompes', (T) => { T.box(0.17, 0.06, 0.09, BLANC); fen(T, 0.17, 0.06, 0.09, 4, 1, 0, VITRE); T.box(0.18, 0.01, 0.1, B, { y: 0.06 }); }, 0.34, 0.24, -0.4, 1, 0.18, 0.1);
    v.lieu('Laboratoire', (T) => { T.box(0.22, 0.08, 0.09, BLANC); fen4(T, 0.22, 0.08, 0.09, 6, 2, 0, VITRE); T.box(0.23, 0.01, 0.1, B, { y: 0.08 }); T.box(0.14, 0.004, 0.06, 0x2a4a8a, { y: 0.095, rx: 0.2 }); }, -0.02, -0.45, 0, 1, 0.23, 0.11);
    for (const s of [-1, 1]) tube(t, [[s * 0.05, 0.03, 0.14], [s * 0.05, 0.03, 0.04], [s * 0.16, 0.03, 0.04]], 0.01, 0x3f98c0); tube(t, [[-0.03, 0.025, 0.14], [-0.03, 0.025, -0.14]], 0.011, B); tube(t, [[0.03, 0.025, 0.14], [0.03, 0.025, -0.14]], 0.011, 0x5ca36e); v.reserver(rect(0, 0, 0.34, 0.26)); verdure(v, 34, 'palmier');
  }, { cote: true, sol: 0xcfd4d8, terre: [[[-1.3, -1.3], [1.3, -1.3], [1.3, 0.26], [-1.3, 0.26]], [[-1.3, 0.25], [-0.1, 0.25], [-0.1, 1.3], [-1.3, 1.3]], [[0.1, 0.25], [1.3, 0.25], [1.3, 1.3], [0.1, 1.3]]] }, 2);

  // ═══════════════════════════════════════════════════════════════════════════
  //  DÉCHARGE : le grand tas d'ordures, ses engins et ses mouettes ; une partie déjà recouverte d'herbe
  // ═══════════════════════════════════════════════════════════════════════════
  poser('dechets_decharge', (v) => {
    const t = v.T(0, 0), rng = v.rng, C = [0xd8433a, 0x3a6fd8, 0xf2c94c, 0xf4f2ec, 0x5ca36e, 0xf08a3a, 0x8a6a48, 0x4a4e58, 0xc8ccd2, 0x7ab8d8];
    const bosse = (x, z) => { const h = (a, b, r, k) => k * Math.max(0, 1 - ((x - a) ** 2 + (z - b) ** 2) / (r * r)); return Math.max(h(-0.17, -0.2, 0.33, 0.2), h(0.03, -0.1, 0.26, 0.14), h(-0.33, 0.0, 0.2, 0.1)); };
    { // le tas : une surface bosselée, couverte de déchets de toutes les couleurs
      const p = [], pas = 0.036, col = []; for (let x = -0.52; x < 0.32; x += pas) for (let z = -0.54; z < 0.2; z += pas) { const q = [[x, z], [x, z + pas], [x + pas, z + pas], [x + pas, z]].map(([a, b]) => { const h = bosse(a, b); return [a, Y + (h > 0 ? h + Math.sin(a * 91 + b * 57) * 0.006 : -0.004), b]; }); if (q.every((k) => k[1] < Y)) continue; p.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); col.push(rng.pick([0x7a6a52, 0x8a785c, 0x6a5e4c, 0x94826a])); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); v.b.add('solid', colorize(g, (x, y, z, i, out) => out.setHex(col[Math.floor(i / 6)])));
      for (let i = 0; i < 520; i++) { const x = rng.range(-0.5, 0.3), z = rng.range(-0.52, 0.18), h = bosse(x, z); if (h < 0.012) continue; const s = rng.range(0.009, 0.022), o = { x, y: h - 0.002, z, ry: rng() * 3, rz: rng.range(-0.5, 0.5), rx: rng.range(-0.4, 0.4) }; if (i % 9 === 0) t.torus(0.012, 0.005, 5, 9, 0x2c2e34, { ...o, y: h + 0.004, rx: Q - 0.3 }); else if (i % 7 === 0) t.ball(s * 0.62, 0x2f333c, { ...o, detail: 0 }); else t.box(s, s * rng.range(0.4, 1), s * rng.range(0.6, 1.5), rng.pick(C), o); }
      v.reserver(disque(-0.17, -0.2, 0.32)); v.reserver(disque(0.03, -0.1, 0.25)); v.reserver(disque(-0.33, 0, 0.19));
    }
    // le bulldozer et la pelle, qui travaillent au pied du tas ; les camions qui arrivent
    const chenilles = (T, l = 0.06) => { for (const s of [-1, 1]) T.box(0.012, 0.014, l, 0x2c2e34, { x: s * 0.02 }); };
    v.mobile((T) => { chenilles(T); T.box(0.034, 0.018, 0.048, 0xf2b01e, { y: 0.012 }); T.box(0.026, 0.02, 0.022, 0x35404e, { y: 0.03, z: -0.008 }, 'winWarm'); T.box(0.03, 0.004, 0.026, 0xf2b01e, { y: 0.05, z: -0.008 }); T.box(0.062, 0.026, 0.006, 0xd89a18, { y: 0.002, z: 0.042, rx: -0.2 }); }, [[-0.26, 0.3], [0.1, 0.24]], { retour: true, v: 0.03, pauses: [[0.36, 3], [0, 3]] });
    v.lieu('Pelleteuse', (T) => { chenilles(T, 0.064); T.box(0.044, 0.022, 0.05, 0xf08a1e, { y: 0.016 }); T.box(0.02, 0.022, 0.022, 0x35404e, { x: -0.01, y: 0.038, z: 0.008 }, 'winWarm'); T.rod(0.012, 0.034, 0.02, 0.012, 0.1, 0.07, 0.006, 0.005, 0xf08a1e); T.rod(0.012, 0.1, 0.07, 0.012, 0.045, 0.11, 0.005, 0.004, 0xf08a1e); T.box(0.026, 0.018, 0.018, 0x4a4e58, { x: 0.012, y: 0.03, z: 0.112 }); }, 0.25, 0.12, -2.2, 1.15, 0.06, 0.08);
    v.mobile((T) => { camion(T, 0, 0, 0, 0x3f8a4a, BLANC, 0.095); T.box(0.03, 0.006, 0.05, 0x2f6a3a, { y: 0.037, z: -0.014 }); }, [[0.54, 0.24], [0.44, 0.34], [0.3, 0.37], [0.16, 0.36]], { retour: true, v: 0.045, pauses: [[0.4, 6], [0, 5]] });
    v.sol([[0.6, 0.18], [0.6, 0.3], [0.3, 0.44], [0.08, 0.42], [0.08, 0.3], [0.32, 0.3]], 0x9a8a70, { h: 0.001, garde: false }); v.reserver(rect(0.32, 0.35, 0.56, 0.16, 0.3)); v.reserver(rect(-0.08, 0.27, 0.46, 0.1, 0.16));
    v.lieu('Partie recouverte', (T) => { T.cyl(0.09, 0.15, 0.05, 14, 0x86b04a); T.cyl(0.045, 0.09, 0.03, 14, 0x94bc56, { y: 0.05 }); for (const [x, z] of [[0, 0], [0.05, 0.02], [-0.045, -0.03]]) { T.cyl(0.003, 0.003, 0.05, 5, GRIS, { x, y: 0.055, z }); T.cyl(0.005, 0.005, 0.005, 6, 0xf2b23c, { x, y: 0.104, z }); } for (let k = 0; k < 6; k++) T.miniTree(Math.cos(k) * 0.115, Math.sin(k) * 0.115, 0.5, 0x5f8f3c, 0.02); }, 0.44, -0.2, 0, 1, 0.15);
    v.lieu('Pont-bascule', (T) => { T.box(0.08, 0.05, 0.06, BLANC); fen(T, 0.08, 0.05, 0.06, 2, 1, 0, VITRE); T.box(0.09, 0.008, 0.07, 0x3f8a4a, { y: 0.05 }); T.box(0.05, 0.004, 0.13, 0x8a8e96, { x: 0.075 }); }, 0.12, 0.54, Q, 1, 0.2, 0.13);
    for (let i = 0; i < 5; i++) v.lieu('Benne ' + i, (T) => { T.tronc(0.06, 0.036, 0.03, 0.07, 0.04, [0x3a6fd8, 0xf2c94c, 0x5ca36e, 0xd8433a, 0x8a6a48][i]); for (let k = 0; k < 4; k++) T.box(0.014, 0.012, 0.014, C[(i + k * 3) % 10], { x: (k - 1.5) * 0.014, y: 0.033, z: (k % 2) * 0.01, ry: k }); }, -0.44 + i * 0.09, 0.4 + (i % 2) * 0.0, 0, 1, 0.074, 0.046);
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.1 + (i % 3) * 0.05, cx = -0.14, cz = -0.16, P = Array.from({ length: 14 }, (_, k) => [cx + Math.cos(a + (k / 14) * 2 * PI) * r, cz + Math.sin(a + (k / 14) * 2 * PI) * r]); v.mobile((T) => { T.ball(0.006, BLANC, { sz: 1.7, detail: 0 }); for (const s of [-1, 1]) T.box(0.022, 0.0015, 0.008, 0xe8eaee, { x: s * 0.013, y: 0.004, rz: s * 0.4 }); }, P, { v: 0.09 + i * 0.008, retard: i * 0.1, y: Y + 0.27 + (i % 4) * 0.026 }); }
    verdure(v, 26);
  }, { rue: true, sol: 0xb8a888 });

  // ═══════════════════════════════════════════════════════════════════════════
  //  ÉCOLE : l'école en L et sa grande cour, au cœur des logements ; ce sont eux qui montent avec le niveau du quartier
  // ═══════════════════════════════════════════════════════════════════════════
  /** Des logements blancs à pan de couleur, plus hauts à chaque niveau. */
  const ACCENTS = [0xd8805a, 0x4f8ab8, 0xe0b048, 0x6fa86a, 0xb86a9a];
  const logis = (n) => ({ w: [0.085, 0.105], d: 0.085, h: [[0.06, 0.085], [0.09, 0.13], [0.13, 0.19]][n - 1], f(T, w, d, h, rng) { T.box(w, h, d, BLANC); T.box(w * 0.36, h * 0.99, d + 0.004, rng.pick(ACCENTS), { x: -w * 0.31 }); fen4(T, w, h, d, 3, Math.max(2, Math.round(h / 0.036)), 0, VITRE); for (let y = 0.036; y < h - 0.02; y += 0.036) T.box(w * 0.5, 0.003, d + 0.018, BLANC, { x: w * 0.2, y }); T.box(w + 0.008, 0.008, d + 0.008, BLANC, { y: h }); if (rng() < 0.55) T.box(w * 0.84, 0.004, d * 0.84, 0x8cc054, { y: h + 0.007 }); else T.box(w * 0.6, 0.004, d * 0.5, 0x2a4a9a, { y: h + 0.016, rx: 0.25 }); } });
  poser('residentiel_ecole', (v, n) => {
    const t = v.T(0, 0), BR = 0xd8805a;
    v.sol(rect(0.03, 0.05, 0.6, 0.5), 0xe8d8b8, { h: 0.002, garde: false });
    v.lieu('École', (T) => { T.box(0.46, 0.085, 0.1, 0xf6ecd4); fen(T, 0.46, 0.085, 0.1, 12, 2, 0, VITRE); toit(T, 0.46, 0.1, 0.085, 0.045, BR); T.box(0.08, 0.13, 0.11, 0xf6ecd4, { x: 0.06 }); T.gable(0.09, 0.034, 0.12, BR, { x: 0.06, y: 0.13 }); horloge(T, 0.06, 0.112, 0.056, 0.016); T.box(0.03, 0.036, 0.004, 0x3a7a9a, { x: 0.06, z: 0.056 }); T.box(0.02, 0.026, 0.02, BLANC, { x: 0.06, y: 0.158 }); T.cone(0.018, 0.022, 4, BR, { x: 0.06, y: 0.184, ry: PI / 4 }); T.ball(0.005, 0xe2b84a, { x: 0.06, y: 0.168, z: 0.011, detail: 0 }, 'metal'); }, 0.03, -0.24, 0, 1, 0.47, 0.12);
    v.lieu('Aile', (T) => { T.box(0.27, 0.07, 0.09, 0xf6ecd4); fen(T, 0.27, 0.07, 0.09, 7, 1, 0.012, VITRE); toit(T, 0.27, 0.09, 0.07, 0.038, BR); }, -0.215, -0.02, Q, 1, 0.28, 0.1);
    v.lieu('Préau', (T) => { auvent(T, 0.18, 0.07, 0.05, 0x3a9ab0, { n: 5 }); T.box(0.14, 0.008, 0.012, 0x8a6a48, { y: 0.01, z: -0.02 }); }, -0.05, -0.12, 0, 1, 0.18, 0.08);
    // la cour : la marelle, le terrain de sport, le toboggan (les enfants : gens.js)
    t.box(0.2, 0.003, 0.13, 0x4f9a5a, { x: 0.2, z: 0.2 }); t.box(0.18, 0.001, 0.11, 0xc8604a, { x: 0.2, y: 0.003, z: 0.2 }); for (const [w, d, x, z] of [[0.18, 0.003, 0.2, 0.146], [0.18, 0.003, 0.2, 0.254], [0.003, 0.11, 0.111, 0.2], [0.003, 0.11, 0.289, 0.2], [0.003, 0.11, 0.2, 0.2]]) t.box(w, 0.0012, d, BLANC, { x, y: 0.0036, z }); t.torus(0.02, 0.0015, 4, 16, BLANC, { x: 0.2, y: 0.005, z: 0.2, rx: Q });
    for (const s of [-1, 1]) { t.cyl(0.0025, 0.0025, 0.055, 5, SOMBRE, { x: 0.2 + s * 0.094, z: 0.2 }); t.box(0.003, 0.018, 0.026, BLANC, { x: 0.2 + s * 0.09, y: 0.046, z: 0.2 }); t.torus(0.006, 0.001, 4, 8, 0xf0742a, { x: 0.2 + s * 0.082, y: 0.047, z: 0.2, rx: Q }); } v.reserver(rect(0.2, 0.2, 0.21, 0.14));
    [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]].forEach(([a, b], i) => t.box(0.016, 0.0015, 0.016, [0xd8433a, 0xf2c94c, 0x3a6fd8, 0x5ca36e][i % 4], { x: -0.07 + a * 0.018, y: 0.0025, z: 0.06 + b * 0.018 })); v.reserver(rect(-0.07, 0.105, 0.06, 0.12));
    v.lieu('Toboggan', (T) => { for (const [x, z] of [[-0.012, -0.03], [0.012, -0.03]]) T.cyl(0.002, 0.002, 0.04, 4, 0x3a6fd8, { x, z }); T.box(0.026, 0.003, 0.024, 0xf2c94c, { y: 0.04, z: -0.026 }); T.rod(0, 0.041, -0.014, 0, 0.004, 0.045, 0.007, 0.007, ROUGE); T.gable(0.03, 0.014, 0.028, 0x5ca36e, { y: 0.062, z: -0.026 }); }, -0.05, 0.235, 0.4, 1.2, 0.04, 0.1);
    v.reserver(rect(0.12, 0.02, 0.38, 0.2)); [[0.33, 0.05], [0.3, -0.08], [0.02, 0.2]].forEach(([x, z]) => t.miniTree(x, z, 0.85, 0x6f9c3c));
    for (let i = 0; i < 9; i++) { if (i === 4) continue; t.box(0.055, 0.016, 0.004, 0x3a9ab0, { x: -0.23 + i * 0.065, z: 0.31 }); } for (const s of [-1, 1]) t.box(0.012, 0.045, 0.012, BR, { x: 0.03 + s * 0.034, z: 0.31 }); t.torus(0.034, 0.004, 5, 12, 0x3a9ab0, { x: 0.03, y: 0.04, z: 0.31, arc: PI }); v.reserver(rect(0.03, 0.31, 0.6, 0.03)); v.rue([[0.03, 0.34], [0.03, 0.8]], 0.05, { facades: false });
    v.remplir((x, z) => (Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866) < 0.5 || (z > 0.2 && Math.abs(x) < 0.36) ? null : 'logis'), { logis: logis(n) }, { arbres: 60 });
  }, { rue: true, sol: 0xb8cc94 });

  // ═══════════════════════════════════════════════════════════════════════════
  //  INDUSTRIES DE POINTE : l'électronique (salle blanche, puce géante) et la robotique (hall vitré où l'on voit travailler les bras)
  // ═══════════════════════════════════════════════════════════════════════════
  const cuves = (T, m, col) => { for (let i = 0; i < m; i++) { T.cyl(0.018, 0.018, 0.09, 10, BLANC, { x: (i - (m - 1) / 2) * 0.046 }); T.ball(0.018, BLANC, { x: (i - (m - 1) / 2) * 0.046, y: 0.09, sy: 0.6, detail: 1 }); T.cyl(0.0185, 0.0185, 0.012, 10, col, { x: (i - (m - 1) / 2) * 0.046, y: 0.055 }); } T.box(m * 0.046 + 0.01, 0.006, 0.05, 0xb0b6be); };
  const chariot = (col) => (T) => { T.box(0.034, 0.012, 0.044, col, { y: 0.004 }); T.box(0.026, 0.02, 0.028, 0xd8b080, { y: 0.016 }); T.box(0.03, 0.003, 0.003, 0x3fe0e8, { y: 0.01, z: 0.023 }, 'neonCyan'); };
  const batiment = (T, w, h, d, bande, m = 2) => { T.box(w, h, d, BLANC); for (let i = 0; i < m; i++) T.box(w + 0.003, h * 0.3 / m + 0.008, d + 0.003, VITRE, { y: h * (0.25 + (i * 0.6) / m) }, 'winWarm'); T.box(w + 0.014, 0.014, d + 0.014, bande, { y: h }); };
  poser('industrie_electronique', (v, n) => {
    const t = v.T(0, 0), CY = 0x2a9ab8, g = [0.78, 0.9, 1][n - 1]; v.sol([[-0.4, -0.56], [0.4, -0.56], [0.56, -0.2], [0.5, 0.2], [0.4, 0.44], [-0.02, 0.44], [-0.44, 0.14], [-0.5, -0.2]], 0xd8dce0, { h: 0.001, garde: false });
    v.lieu('Salle blanche', (T) => {
      const h = 0.15 * g; T.box(0.54, h, 0.27, BLANC); T.box(0.5, h * 0.5, 0.004, 0xbfe8f4, { y: h * 0.16, z: 0.136 }, 'winWarm'); for (let i = 0; i <= 10; i++) T.box(0.005, h * 0.54, 0.008, BLANC, { x: (i - 5) * 0.05, y: h * 0.14, z: 0.136 }); T.box(0.55, 0.014, 0.28, CY, { y: h }); T.box(0.2, 0.02, 0.006, 0x3fc8e0, { x: -0.14, y: h * 0.78, z: 0.137 }, 'neonCyan');
      const y = h + 0.014; T.box(0.17, 0.02, 0.17, 0x2a2e3a, { x: 0.1, y }); T.box(0.09, 0.006, 0.09, 0x4a5264, { x: 0.1, y: y + 0.02 }); T.box(0.05, 0.003, 0.05, 0xe2b84a, { x: 0.1, y: y + 0.026 }, 'neonGold'); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { T.box(0.012, 0.006, 0.026, 0xe2b84a, { x: 0.1 + (i - 3) * 0.022, y: y + 0.004, z: s * 0.095 }, 'metal'); T.box(0.026, 0.006, 0.012, 0xe2b84a, { x: 0.1 + s * 0.095, y: y + 0.004, z: (i - 3) * 0.022 }, 'metal'); }
      for (let i = 0; i < 3; i++) { T.box(0.05, 0.026, 0.07, GRIS, { x: -0.21 + i * 0.066, y }); T.cyl(0.018, 0.018, 0.004, 12, SOMBRE, { x: -0.21 + i * 0.066, y: y + 0.026 }); }
    }, 0, -0.13, 0, 1.12, 0.56, 0.3);
    v.lieu('Recherche', (T) => { const y = verre(T, 0.15, 0.1, 0.2 * g + 0.04 * n, { col: 0x5f9cc0 }); technique(T, 0.15, 0.1, y); antenne(T, 0.05, y, -0.03, 0.06); }, -0.25, -0.45, 0, 1.1, 0.16, 0.11); v.lieu('Tests', (T) => { batiment(T, 0.24, 0.1, 0.11, CY); parabole(T, -0.07, 0.114, 0, 0.026); T.box(0.09, 0.004, 0.07, 0x2a4a9a, { x: 0.05, y: 0.125, rx: 0.2 }); }, 0.12, -0.46, 0, 1.1, 0.26, 0.13);
    v.lieu('Gaz purs', (T) => cuves(T, 5, CY), 0.45, -0.08, Q, 1, 0.24, 0.05); v.lieu('Expéditions', (T) => { batiment(T, 0.26, 0.085, 0.12, CY, 1); for (let i = 0; i < 4; i++) T.box(0.044, 0.05, 0.004, 0x5a6a7a, { x: (i - 1.5) * 0.06, z: 0.061 }); T.box(0.27, 0.003, 0.12, 0x5b5d66, { z: 0.12 }); camion(T, -0.09, 0.115, PI, BLANC, CY, 0.09); camion(T, 0.03, 0.115, PI, BLANC, CY, 0.09); }, 0.24, 0.25, 0, 1, 0.28, 0.36);
    v.lieu('Plaquettes', (T) => { T.cyl(0.085, 0.085, 0.004, 24, 0xe4e8ec); T.cyl(0.05, 0.05, 0.007, 28, 0xb89ad8, { y: 0.06, rx: Q - 0.35, centerY: true }, 'metal'); for (let i = -2; i <= 2; i++) T.box(0.086 - Math.abs(i) * 0.012, 0.0015, 0.009, 0x7a5ab8, { y: 0.06 - i * 0.0055, z: i * 0.016 + 0.004, rx: -0.35 + 0.0 }, 'metal'); T.box(0.03, 0.014, 0.02, SOMBRE, { y: 0.003 }); for (let k = 0; k < 5; k++) T.miniTree(Math.cos(k * 1.25 + 0.3) * 0.068, Math.sin(k * 1.25 + 0.3) * 0.068, 0.5); }, -0.24, 0.28, 0, 1.35, 0.09);
    t.box(0.4, 0.0025, 0.05, 0x8a929c, { x: -0.12, z: 0.1 }); v.reserver(rect(-0.12, 0.1, 0.42, 0.05)); v.mobile(chariot(BLANC), [[-0.3, 0.1], [0.06, 0.1]], { retour: true, v: 0.03, pauses: [[0.36, 4], [0, 4]] }); v.mobile(chariot(CY), [[-0.3, 0.1], [0.06, 0.1]], { retour: true, v: 0.03, retard: 0.09, pauses: [[0.36, 4], [0, 4]] });
    v.lieu('Panneaux', (T) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) T.box(0.07, 0.004, 0.045, 0x2a4a9a, { x: (i - 1) * 0.08, y: 0.02, z: (k - 0.5) * 0.06, rx: 0.35, centerY: true }, 'metal'); }, -0.08, 0.5, 0, 1, 0.24, 0.12); verdure(v, 50);
  }, { rue: true, sol: 0x9cc068 });
  poser('industrie_robotique', (v, n) => {
    v.sol([[-0.4, -0.56], [0.4, -0.56], [0.56, -0.2], [0.46, 0.44], [-0.46, 0.4], [-0.5, -0.2]], 0xd8dce0, { h: 0.001, garde: false }); const OR = 0xf08a2a, g = [0.85, 0.94, 1][n - 1], h = 0.19 * g, zh = -0.08;
    v.lieu('Hall vitré', (T) => { // (ouvert devant : le sol, la chaîne, les bras et le toit de verre)
      T.box(0.62, 0.006, 0.32, 0xe6eaee); T.box(0.62, h, 0.012, BLANC, { z: -0.154 }); for (const s of [-1, 1]) { T.box(0.01, h, 0.32, 0xcfe8f4, { x: s * 0.306 }, 'glass'); for (const z of [-0.15, 0, 0.15]) T.box(0.014, h, 0.014, BLANC, { x: s * 0.306, z }); } T.box(0.61, h, 0.004, 0xcfe8f4, { z: 0.156 }, 'glass'); for (let i = 0; i <= 3; i++) { T.box(0.008, h, 0.01, BLANC, { x: (i - 1.5) * 0.204, z: 0.156 }); T.box(0.008, 0.012, 0.32, BLANC, { x: (i - 1.5) * 0.204, y: h }); } for (const z of [-0.156, 0.156]) T.box(0.64, 0.016, 0.016, OR, { y: h, z });
      T.box(0.56, 0.022, 0.05, 0x3a4048, { y: 0.004, z: 0.02 }); T.box(0.56, 0.002, 0.04, 0x5a626c, { y: 0.026, z: 0.02 }); for (let i = 0; i < 8; i++) T.box(0.05, 0.03, 0.003, [OR, 0x3a4048][i % 2], { x: (i - 3.5) * 0.07, y: h * 0.62, z: -0.146 });
    }, 0, zh, 0, 1, 0.64, 0.34);
    const bras = (H0) => { const H = { ...H0, ...agrandi(H0, 1.55), rod: (a, b, c, d, e, f, g1, g2, col) => H0.rod(a * 1.55, b * 1.55, c * 1.55, d * 1.55, e * 1.55, f * 1.55, g1 * 1.55, g2 * 1.55, col) }; H.cyl(0.02, 0.024, 0.016, 10, SOMBRE); H.cyl(0.013, 0.015, 0.03, 8, OR, { y: 0.014 }); H.rod(0, 0.044, 0, 0, 0.098, 0.018, 0.01, 0.008, OR); H.ball(0.011, SOMBRE, { y: 0.098, z: 0.018, detail: 1 }); H.rod(0, 0.098, 0.018, 0, 0.072, 0.07, 0.008, 0.005, OR); H.box(0.016, 0.006, 0.01, SOMBRE, { y: 0.064, z: 0.072 }); for (const s of [-1, 1]) H.box(0.003, 0.014, 0.006, SOMBRE, { x: s * 0.007, y: 0.05, z: 0.074 }); };
    for (let i = 0; i < 2 + n; i++) v.tournant('radar', bras, (i - (1 + n) / 2) * (0.52 / (2 + n)), Y + 0.006, zh + (i % 2 ? -0.07 : 0.095), i * 1.7);
    for (let i = 0; i < 5; i++) v.mobile((T) => { T.box(0.024, 0.016, 0.022, [0xd8b080, BLANC, 0x3fa8c8][i % 3]); if (i % 2) T.ball(0.007, OR, { y: 0.02, detail: 0 }); }, [[-0.27, zh + 0.02], [0.27, zh + 0.02], [0.27, zh + 0.0201], [-0.27, zh + 0.0201]].slice(0, 2), { v: 0.03, retard: i * 0.108, y: Y + 0.028 });
    v.lieu('Robot', (T) => { T.cyl(0.07, 0.075, 0.012, 18, 0xe4e8ec); for (const s of [-1, 1]) { T.box(0.022, 0.05, 0.024, SOMBRE, { x: s * 0.019, y: 0.012 }); T.box(0.028, 0.012, 0.036, OR, { x: s * 0.019, y: 0.012, z: 0.004 }); T.ball(0.013, SOMBRE, { x: s * 0.048, y: 0.112, detail: 1 }); T.rod(s * 0.048, 0.112, 0, s * 0.06, 0.062, 0.012, 0.008, 0.007, OR); T.ball(0.009, SOMBRE, { x: s * 0.06, y: 0.058, z: 0.012, detail: 0 }); } T.box(0.07, 0.06, 0.042, BLANC, { y: 0.062 }); T.box(0.034, 0.022, 0.004, 0x3fe0e8, { y: 0.084, z: 0.022 }, 'neonCyan'); T.box(0.044, 0.036, 0.036, BLANC, { y: 0.13 }); T.box(0.036, 0.014, 0.004, 0x24303c, { y: 0.142, z: 0.019 }); for (const s of [-1, 1]) T.ball(0.005, 0x3fe0e8, { x: s * 0.009, y: 0.149, z: 0.021, detail: 0 }, 'neonCyan'); T.cyl(0.0018, 0.0018, 0.02, 4, SOMBRE, { y: 0.166 }); T.ball(0.0045, OR, { y: 0.188, detail: 0 }, 'neonOrange'); }, 0.0, 0.32, 0, 1.15, 0.078);
    v.lieu('Laboratoire', (T) => { batiment(T, 0.24, 0.13, 0.12, OR); T.ball(0.045, 0xeef2f6, { x: 0.05, y: 0.14, sy: 0.8, detail: 2 }); antenne(T, -0.07, 0.144, 0, 0.06); }, -0.2, -0.43, 0, 1, 0.26, 0.14); v.lieu('Bureaux', (T) => { const y = verre(T, 0.13, 0.1, 0.16 + 0.04 * n, { col: 0x5f86a8 }); technique(T, 0.13, 0.1, y); }, 0.16, -0.43, 0, 1, 0.14, 0.11);
    v.lieu('Expéditions', (T) => { batiment(T, 0.17, 0.08, 0.1, OR, 1); for (const x of [-0.045, 0.045]) T.box(0.05, 0.05, 0.004, 0x5a6a7a, { x, z: 0.051 }); T.box(0.18, 0.003, 0.11, 0x5b5d66, { z: 0.105 }); camion(T, -0.045, 0.1, PI, BLANC, OR, 0.09); }, 0.3, 0.27, 0, 1, 0.18, 0.32);
    v.lieu('Piste d’essai', (T) => { T.box(0.24, 0.003, 0.2, 0x4a505a); T.torus(0.06, 0.004, 4, 24, 0xf2c94c, { y: 0.004, rx: Q, sx: 1.4 }); for (const [x, z] of [[-0.05, 0], [0, 0.015], [0.05, -0.01]]) T.cone(0.008, 0.02, 7, OR, { x, y: 0.003, z }); }, -0.3, 0.27, 0, 1, 0.24, 0.2);
    { const P = Array.from({ length: 18 }, (_, k) => [-0.3 + Math.cos((k / 18) * 2 * PI) * 0.084, 0.27 + Math.sin((k / 18) * 2 * PI) * 0.06]); v.mobile(chariot(OR), P, { v: 0.035 }); v.mobile(chariot(BLANC), P, { v: 0.035, retard: 0.23 }); }
    verdure(v, 50);
  }, { rue: true, sol: 0x9cc068 });

  // ═══════════════════════════════════════════════════════════════════════════
  //  CAMP : l'entraînement (la base militaire garde les blindés et les avions) ; des tentes, un parcours, un champ de tir
  // ═══════════════════════════════════════════════════════════════════════════
  niveaux('camp', (v, n) => {
    const { rangs, section } = troupes(v), SACS = 0xcbb98a, BOIS2 = 0x8a6a44;
    cloture(v, [0]); v.rue([[-0.7, 0], [0.7, 0]], 0.04); v.rue([[0, 0], [0, 0.46]], 0.034);
    for (const i of [[2], [2, 5], [2, 3, 5, 6]][n - 1]) { const [x, z] = sommet(i, 0.66); v.lieu('Mirador ' + i, (T) => mirador(T), x, z, 0, 1.2, 0.032); }
    const grande = (T) => { T.box(0.1, 0.022, 0.15, KAKI2); T.gable(0.11, 0.05, 0.16, KAKI, { y: 0.022 }); T.box(0.026, 0.038, 0.002, 0x3c4230, { z: 0.081 }); for (const s of [-1, 1]) T.rod(s * 0.052, 0.024, 0.07, s * 0.072, 0, 0.076, 0.0012, 0.0012, 0xe4dcc0); };
    const muret = (T, l) => { for (let k = 0; k < 2; k++) for (let i = 0; i < Math.round(l / 0.02) - k; i++) T.box(0.019, 0.009, 0.014, SACS, { x: (i - (Math.round(l / 0.02) - k - 1) / 2) * 0.02, y: k * 0.0085 }); };
    // au nord-ouest, le campement : les grandes tentes en rangs, puis des baraquements en dur
    if (n < 3) rangs('Tentes', grande, -0.36, -0.2, n + 2, 1, 0.13, 0.2); else for (const z of [-0.12, -0.26]) v.lieu('Baraquement', (T) => caserne(T, 0.36), -0.38, z, 0, 1, 0.375, 0.12);
    if (n < 3) rangs('Petites tentes', tente, -0.24, -0.42, n + 2, 1, 0.1, 0.11); else rangs('Petites tentes', tente, -0.17, -0.45, 3, 2, 0.1, 0.11);
    // au nord-est, la place du drapeau et les sections à l'exercice
    v.lieu('Drapeau', (T) => { T.cyl(0.03, 0.034, 0.012, 10, BLANC); drapeau(T, 0, 0, 0.2, TRICOLORE); }, 0.1, -0.12, 0, 1, 0.034);
    section(0.27, -0.16, 7, 4); if (n > 1) section(0.49, -0.16, 6, 4);
    v.mobile((T) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 3 + n; j++) soldat(T, (i - 0.5) * 0.026, -j * 0.03); }, [[0.1, -0.31], [0.56, -0.31], [0.56, -0.35], [0.1, -0.35]], { v: 0.06, y: Y + 0.003 }); v.reserver(rect(0.33, -0.33, 0.54, 0.09));
    if (n > 1) v.lieu('Cantine', (T) => { T.box(0.2, 0.003, 0.16, TERRE); T.box(0.09, 0.05, 0.09, 0xd8cfae, { x: -0.05 }); T.gable(0.1, 0.03, 0.1, KAKI, { x: -0.05, y: 0.05 }); T.cyl(0.006, 0.006, 0.04, 6, SOMBRE, { x: -0.07, y: 0.055, z: -0.02 }); for (let i = 0; i < 3; i++) { T.box(0.05, 0.004, 0.014, BOIS2, { x: 0.05, y: 0.014, z: (i - 1) * 0.045 }); for (const s of [-1, 1]) T.box(0.05, 0.003, 0.006, BOIS2, { x: 0.05, y: 0.008, z: (i - 1) * 0.045 + s * 0.014 }); } }, 0.23, -0.48, 0, 1, 0.2, 0.16);
    // au sud-ouest, le parcours d'obstacles : mur, filet, poutre, tunnel, pneus
    v.lieu('Parcours', (T) => {
      T.box(0.46, 0.003, 0.24, 0xc49a66); T.box(0.42, 0.001, 0.2, 0xd2aa74, { y: 0.003 });
      T.box(0.006, 0.05, 0.08, BOIS2, { x: -0.18, z: -0.05 }); for (const z of [-0.09, -0.01]) T.rod(-0.18, 0, z, -0.18, 0.07, z, 0.0035, 0.0035, BOIS2);
      for (const z of [-0.09, -0.01]) for (const s of [-1, 1]) T.rod(-0.09 + s * 0.04, 0, z, -0.09, 0.08, z, 0.0035, 0.003, BOIS2); T.rod(-0.09, 0.08, -0.09, -0.09, 0.08, -0.01, 0.003, 0.003, BOIS2); for (let i = 1; i < 6; i++) for (const s of [-1, 1]) T.rod(-0.09 + s * 0.04 * (i / 6), 0.08 * (1 - i / 6), -0.09, -0.09 + s * 0.04 * (i / 6), 0.08 * (1 - i / 6), -0.01, 0.0012, 0.0012, 0xe4dcc0);
      T.box(0.14, 0.006, 0.008, BOIS2, { x: 0.05, y: 0.026, z: -0.05 }); for (const x of [-0.01, 0.11]) T.box(0.008, 0.026, 0.016, BOIS2, { x, z: -0.05 });
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) T.torus(0.011, 0.0042, 5, 10, 0x2c2e34, { x: -0.17 + i * 0.028, y: 0.006, z: 0.05 + s * 0.013, rx: Q });
      T.cyl(0.02, 0.02, 0.11, 12, 0x9a9ca0, { x: 0.07, y: 0.012, z: 0.05, rz: Q, centerY: true }); T.box(0.05, 0.004, 0.06, 0x7a5a38, { x: 0.18, y: 0.003, z: 0.05 }); for (let i = 0; i < 4; i++) T.box(0.012, 0.006 + i * 0.008, 0.06, BOIS2, { x: 0.166 + i * 0.012, z: -0.05 });
    }, -0.28, 0.19, 0, 1.05, 0.46, 0.24);
    v.mobile((T) => { for (let j = 0; j < 3; j++) soldat(T, 0, -j * 0.05); }, [[-0.52, 0.19], [-0.08, 0.19]], { retour: true, v: 0.07, y: Y + 0.006 });
    // au sud-est, le champ de tir : les tireurs derrière leurs sacs, les cibles devant la butte
    const tir = (T) => {
      T.box(0.3, 0.003, 0.36, 0xb8b27c); T.gable(0.06, 0.05, 0.3, 0x8a9a56, { z: 0.155, ry: Q });
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.054; T.box(0.002, 0.03, 0.002, BOIS2, { x, z: 0.1 }); T.cyl(0.015, 0.015, 0.003, 12, BLANC, { x, y: 0.036, z: 0.1, rx: Q, centerY: true }); T.cyl(0.0095, 0.0095, 0.004, 12, ROUGE, { x, y: 0.036, z: 0.1, rx: Q, centerY: true }); T.cyl(0.004, 0.004, 0.005, 8, BLANC, { x, y: 0.036, z: 0.1, rx: Q, centerY: true }); soldat(T, x, -0.135); T.box(0.002, 0.0015, 0.2, 0xe4dcc0, { x: x + 0.027, y: 0.003, z: 0 }); }
      const c = Math.round(0.28 / 0.02); for (let k = 0; k < 2; k++) for (let i = 0; i < c - k; i++) T.box(0.019, 0.009, 0.014, SACS, { x: (i - (c - k - 1) / 2) * 0.02, y: 0.003 + k * 0.0085, z: -0.11 });
    };
    v.lieu('Champ de tir', tir, 0.23, 0.25, 0, 1, 0.3, 0.36); if (n === 3) v.lieu('Second champ de tir', tir, 0.482, 0.18, 0, 0.62, 0.3, 0.36);
    if (n === 1) v.lieu('Camions', (T) => { T.box(0.12, 0.003, 0.11, BETON); for (const s of [-1, 1]) camion(T, s * 0.028, 0, 0, KAKI, KAKI2, 0.085); }, 0.5, -0.12, 0, 1.1, 0.12, 0.11);
    if (n > 1) v.lieu('Tranchées', (T) => { T.box(0.32, 0.004, 0.13, 0xa88458); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.075, z = i % 2 ? 0.02 : -0.02; T.box(0.07, 0.001, 0.024, 0x4a3a28, { x, y: 0.004, z }); muret({ box: (w, h, d, c, o) => T.box(w, h, d, c, { ...o, x: x + o.x, z: z - 0.022 }) }, 0.07); for (const s of [-1, 1]) soldat(T, x + s * 0.016, z); } }, -0.2, 0.41, 0, 1, 0.32, 0.13);
    if (n === 3) { v.lieu('Hélistation', (T) => heliport(T, 0.075), 0.42, -0.45, 0, 1, 0.075); helico(v, 0.42, -0.45, 0.6, 1.15); v.lieu('Village d’entraînement', (T) => { T.box(0.24, 0.003, 0.11, 0xc8b48a); [[-0.08, 0.05], [0, 0.07], [0.08, 0.04]].forEach(([x, h], i) => { T.box(0.06, h, 0.06, [0xd8c8a4, 0xc8b490, 0xe0d2b0][i], { x }); T.box(0.014, 0.024, 0.002, SOMBRE, { x: x - 0.01, z: 0.031 }); T.box(0.012, 0.012, 0.002, SOMBRE, { x: x + 0.014, y: 0.018, z: 0.031 }); T.box(0.064, 0.006, 0.064, 0xb8a482, { x, y: h }); }); }, 0.0, 0.555, 0, 1, 0.24, 0.11); }
    verdure(v, [54, 44, 36][n - 1]);
  }, { rue: true, sol: [0xaab670, 0xb4b878, 0xbcba80] });

  // ═══════════════════════════════════════════════════════════════════════════
  //  BARRAGE : une voûte entre deux collines, la retenue à l'ouest, l'usine et le bassin à l'est (l'aval, tourné vers la rivière)
  // ═══════════════════════════════════════════════════════════════════════════
  niveaux('barrage', (v, n) => {
    const t = v.T(0, 0), H = [0.13, 0.18, 0.24][n - 1], EAUX = 0x3f93b8, BET = 0xdcd8cc, X0 = -0.02, FL = 0.07, DZ = 0.36, rng = v.rng;
    const lisse = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); }, rayon = (x, z) => Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.866), voute = (z) => X0 - FL * (1 - (z / DZ) ** 2);
    /** Les collines : autour de la retenue, elles s'arrêtent peu après le barrage et avant la rue. */
    const colline = (x, z) => Math.max(0, (H + 0.035 + 0.02 * Math.sin(x * 11 + z * 7)) * lisse((0.66 - rayon(x, z)) / 0.2) * Math.max(lisse((Math.abs(z) - 0.27) / 0.1), lisse((-x - 0.42) / 0.08)) * (1 - lisse((x - 0.03) / 0.16)));
    const p = [], col = [], pas = 0.036;
    for (let x = -0.684; x < 0.22; x += pas) for (let z = -0.756; z < 0.75; z += pas) {
      const q = [[x, z], [x, z + pas], [x + pas, z + pas], [x + pas, z]].map(([a, b]) => { const h = colline(a, b); return [a, Y + (h > 0.001 ? h : -0.004), b]; }); if (q.every((k) => k[1] < Y)) continue;
      const hs = q.map((k) => k[1]), raide = Math.max(...hs) - Math.min(...hs), roche = rayon(x, z) < 0.5 && raide > 0.034; const [A, B, C, D] = x * z > 0 ? q : [q[1], q[2], q[3], q[0]]; p.push(...A, ...B, ...C, ...A, ...C, ...D); col.push(rng.pick(roche ? [0xa09684, 0x92897a, 0xaca28e] : [0x7fae4a, 0x76a444, 0x88b652]));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); v.b.add('solid', colorize(g, (x, y, z, i, out) => out.setHex(col[Math.floor(i / 6)])));
    const lac = (P) => { v.sol(P, 0x2c6f8f, { h: H - 0.027, garde: false }); v.sol(P, EAUX, { h: H - 0.022, mat: 'water', garde: false }); }; // (un fond opaque : l'eau est transparente)
    lac([[X0 - FL, -0.36], [X0 - FL, 0.36], [-0.36, 0.37], [-0.5, 0.2], [-0.5, -0.2], [-0.36, -0.37]]); v.reserver(rect(-0.2, 0, 0.9, 1.5));
    // la voûte, sa route de crête, ses déversoirs (vannes levées, l'eau blanche jusqu'au bassin)
    const N = 13, vannes = [[6], [4, 6, 8], [3, 5, 7, 9]][n - 1];
    for (let i = 0; i < N; i++) {
      const z0 = (i / N * 2 - 1) * DZ, z1 = ((i + 1) / N * 2 - 1) * DZ, x0 = voute(z0), x1 = voute(z1), l = Math.hypot(x1 - x0, z1 - z0), S = v.T((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0));
      lac([[X0 - FL, z0], [X0 - FL, z1], [x1, z1], [x0, z0]]);
      S.tronc(0.13, H, l + 0.003, 0.04, l + 0.003, i % 2 ? BET : 0xd2cebf); S.box(0.05, 0.007, l + 0.004, 0x7c7873, { y: H }); for (const s of [-1, 1]) S.box(0.005, 0.014, l + 0.004, BLANC, { x: s * 0.024, y: H + 0.004 });
      if (!vannes.includes(i)) continue;
      S.tronc(0.136, H - 0.018, l * 0.7, 0.056, l * 0.7, 0xe2f2f8, { x: 0.004 }); S.box(0.012, 0.024, l * 0.7, 0x2f6fc4, { x: 0.024, y: H - 0.016 }); for (const s of [-1, 1]) { S.box(0.04, 0.052, 0.009, BLANC, { x: 0.012, y: H, z: s * l * 0.42 }); } S.box(0.04, 0.008, l * 0.98, 0x56606c, { x: 0.012, y: H + 0.052 });
      for (let k = 0; k < 5; k++) S.ball(0.013 + (k % 2) * 0.005, 0xf4fafc, { x: 0.078 + (k % 3) * 0.012, y: 0.012, z: (k / 4 - 0.5) * l * 0.8, detail: 1 });
    }
    if (n > 1) for (const s of n === 2 ? [1] : [-1, 1]) { const T = v.T(X0 - 0.12, s * 0.23, 0, 1, Y); T.cyl(0.024, 0.028, H + 0.05, 12, BET); T.cyl(0.03, 0.03, 0.02, 12, 0x35404e, { y: H + 0.05 }, 'winWarm'); T.cone(0.035, 0.024, 12, 0x2f78c8, { y: H + 0.07 }); T.box(0.09, 0.005, 0.018, GRIS, { x: 0.05, y: H + 0.012 }); } // (les tours de prise d'eau)
    v.mobile((T) => { T.box(0.022, 0.01, 0.05, BLANC); T.box(0.016, 0.012, 0.02, 0x35404e, { y: 0.01, z: -0.004 }, 'winWarm'); T.box(0.018, 0.003, 0.024, 0xf08a3a, { y: 0.022, z: -0.004 }); }, [[-0.4, -0.12], [-0.22, -0.2], [-0.16, 0], [-0.22, 0.2], [-0.4, 0.12]], { v: 0.03, y: Y + H - 0.024 });
    // le bassin de l'aval, entre ses murs
    v.sol([[0.0, -0.15], [0.2, -0.15], [0.62, -0.085], [0.62, 0.085], [0.2, 0.15], [0.0, 0.15]], 0xcfc6b2, { h: 0.012 }); v.sol([[0.0, -0.138], [0.198, -0.138], [0.612, -0.074], [0.612, 0.074], [0.198, 0.138], [0.0, 0.138]], EAUX, { h: 0.014, mat: 'water', garde: false });
    t.box(0.034, 0.016, 0.16, 0xe2ddd0, { x: 0.5, y: 0.014 }); for (const s of [-1, 1]) t.box(0.004, 0.012, 0.16, BLANC, { x: 0.5 + s * 0.016, y: 0.03 }); // (la passerelle)
    // l'usine au pied, ses conduites, son poste électrique
    const usine = (s, m) => { v.lieu('Usine', (T) => { const w = 0.07 * m; T.box(w, 0.07, 0.1, 0xf2eee2); T.box(w + 0.002, 0.028, 0.102, VITRE, { y: 0.026 }, 'winWarm'); for (let i = 0; i <= m; i++) T.box(0.008, 0.07, 0.108, BLANC, { x: (i - m / 2) * 0.07 }); T.gable(0.116, 0.03, w + 0.012, 0x2f78c8, { y: 0.07, ry: Q }); }, 0.3, s * 0.235, 0, 1, 0.07 * m, 0.11); for (let i = 0; i < m - 1; i++) { const z = s * (0.2 + i * 0.03); tube(t, [[0.0, H * 0.45, z], [0.1, 0.03, z], [0.3 - m * 0.035, 0.03, z]], 0.011, 0x2f78c8); } };
    usine(-1, n + 1); if (n === 3) usine(1, 3); else v.lieu('Maison du barrage', (T) => { T.box(0.12, 0.05, 0.08, CREME); fen(T, 0.12, 0.05, 0.08, 4, 1, 0, VITRE); toit(T, 0.12, 0.08, 0.05, 0.035, 0xc4553a); }, 0.32, 0.25, 0, 1, 0.13, 0.09);
    v.lieu('Poste électrique', (T) => { T.box(0.06 * n + 0.08, 0.003, 0.1, 0xb8b4aa); for (let i = 0; i <= n; i++) { const x = (i - n / 2) * 0.06; T.box(0.03, 0.026, 0.03, 0x8a98a4, { x, z: 0.02 }); for (const s of [-1, 0, 1]) T.cyl(0.003, 0.004, 0.016, 6, 0xb86a4a, { x: x + s * 0.009, y: 0.026, z: 0.02 }); T.rod(x, 0, -0.03, x, 0.07, -0.03, 0.003, 0.002, GRIS); } T.box(0.06 * n + 0.02, 0.004, 0.004, GRIS, { y: 0.066, z: -0.03 }); }, 0.31, -0.4, 0, 1, 0.06 * n + 0.08, 0.1);
    const pylone = (x, z, h) => v.lieu('Pylône', (T) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.rod(a * 0.018, 0, b * 0.018, a * 0.003, h, b * 0.003, 0.0026, 0.0018, 0xc4553a); for (const [y, l] of [[0.66, 0.1], [0.84, 0.074]]) T.box(0.006, 0.004, l, BLANC, { y: h * y }); }, x, z, 0, 1, 0.03);
    for (const [x, z] of [[0.52, -0.24], [0.52, 0.22], [0.34, 0.42]].slice(0, n)) pylone(x, z, 0.17 + n * 0.02);
    for (let i = 0; i < 70; i++) { const x = rng.range(-0.6, 0.12), z = rng.range(-0.68, 0.68), h = colline(x, z); if (h < 0.03 || rayon(x, z) < 0.5 && h < H + 0.012) continue; if (rng() < 0.5) { const T = v.T(x, z, 0, 1, Y + h - 0.006); T.cyl(0.004, 0.005, 0.02, 5, 0x6a4a34); T.cone(0.022, 0.04, 7, 0x4f8a48, { y: 0.014 }); T.cone(0.016, 0.034, 7, 0x5a9850, { y: 0.036 }); } else v.T(x, z, 0, 1, Y + h - 0.006).miniTree(0, 0, 0.6, rng.pick([0x6f9c3c, 0x86b04a])); }
    verdure(v, 34);
  }, { rue: true, sol: 0x9cc068 });

  // ═══════════════════════════════════════════════════════════════════════════
  //  CANAL : d'est en ouest, son écluse et ses péniches ; des entrepôts d'abord, puis un port de plaisance et des immeubles
  // ═══════════════════════════════════════════════════════════════════════════
  niveaux('canal', (v, n) => {
    const t = v.T(0, 0), EAUX = 0x3f93b8, L = 0.085, XE = -0.3, HB = 0.03, BRIQUE = [0xd08460, 0xc87858, 0xdc9870], QC = 0xd8cdb4, B0 = [0.12, 0.44], port = n > 1; // (B0 : le bassin du port de plaisance, au sud)
    const quais = (x0, x1, z, h) => { const l = x1 - x0; t.box(l, h, 0.014, 0xc4b89c, { x: (x0 + x1) / 2, z }); };
    v.sol(rect(0, 0, 1.3, 0.34), QC, { h: 0.003 }); if (port) v.sol(rect((B0[0] + B0[1]) / 2, 0.23, 0.4, 0.2), QC, { h: 0.003 });
    v.sol(rect((XE + 0.65) / 2, 0, 0.65 - XE, L * 2), EAUX, { h: 0.006, mat: 'water', garde: false }); v.sol(rect((XE - 0.65) / 2, 0, XE + 0.65, L * 2), EAUX, { h: HB - 0.008, mat: 'water', garde: false }); // (l'amont, à l'ouest de l'écluse, plus haut)
    if (port) v.sol(rect((B0[0] + B0[1]) / 2, L + 0.095, B0[1] - B0[0], 0.19), EAUX, { h: 0.0058, mat: 'water', garde: false });
    quais(XE, 0.65, -L - 0.007, 0.014); quais(-0.65, XE, -L - 0.007, HB); quais(-0.65, XE, L + 0.007, HB); if (port) { quais(XE, B0[0], L + 0.007, 0.014); quais(B0[1], 0.65, L + 0.007, 0.014); quais(...B0, L + 0.197, 0.014); for (const x of B0) t.box(0.014, 0.014, 0.2, 0xc4b89c, { x, z: L + 0.1 }); } else quais(XE, 0.65, L + 0.007, 0.014);
    // l'écluse : ses bajoyers, ses deux paires de portes en V, sa maison
    for (const s of [-1, 1]) { t.box(0.24, HB + 0.004, 0.036, 0xb8ae98, { x: XE, z: s * (L - 0.018) }); for (const x of [XE - 0.1, XE + 0.1]) { t.box(0.012, HB + 0.012, 0.074, 0x2f5a48, { x: x - 0.012, z: s * 0.034, ry: s * 0.36 }); t.box(0.008, 0.007, 0.1, BLANC, { x: x - 0.002, y: HB + 0.012, z: s * 0.074, ry: s * 0.36 }); } }
    v.sol(rect(XE, 0, 0.18, (L - 0.036) * 2), EAUX, { h: HB - 0.014, mat: 'water', garde: false });
    v.lieu('Maison de l’éclusier', (T) => { T.box(0.08, 0.05, 0.06, CREME); fen(T, 0.08, 0.05, 0.06, 3, 1, 0, 0x4f8a74); toit(T, 0.08, 0.06, 0.05, 0.036, 0xc4553a); T.box(0.012, 0.03, 0.012, 0xa85a40, { x: 0.024, y: 0.062 }); }, XE, -0.225, 0, 1.1, 0.09, 0.07);
    // à chaque bout, la rue passe sur le canal
    for (const s of [-1, 1]) { t.box(0.03, 0.044, 0.24, 0xcdbf9f, { x: s * 0.654 }); t.box(0.036, 0.007, 0.25, BLANC, { x: s * 0.654, y: 0.044 }); t.cyl(0.05, 0.05, 0.033, 16, 0x2a3440, { x: s * 0.654, y: 0.0, rz: Q, centerY: true }); }
    // les péniches : une qui navigue, les autres à quai
    const peniche = (T, coque, cargo, resto = false) => { T.box(0.044, 0.014, 0.17, coque); T.tronc(0.044, 0.014, 0.03, 0.02, 0.012, coque, { z: 0.096 }); T.box(0.046, 0.003, 0.17, BLANC, { y: 0.014 }); if (cargo) for (let i = 0; i < 4; i++) T.box(0.034, 0.012, 0.024, cargo[i % cargo.length], { y: 0.016, z: 0.066 - i * 0.03 }); else { T.box(0.034, 0.016, 0.1, resto ? 0xf2e4c4 : BLANC, { y: 0.016, z: 0.014 }); T.box(0.0345, 0.008, 0.09, 0x35404e, { y: 0.02, z: 0.014 }, 'winWarm'); T.box(0.038, 0.003, 0.106, resto ? ROUGE : 0x4f8a74, { y: 0.032, z: 0.014 }); if (resto) for (const z of [-0.016, 0.014, 0.044]) parasol(T, 0, z, 0xf2c94c, 0.8, 0.034); } T.box(0.032, 0.026, 0.026, BLANC, { y: 0.016, z: -0.066 }); T.box(0.033, 0.01, 0.018, 0x35404e, { y: 0.027, z: -0.062 }, 'winWarm'); };
    v.mobile((T) => peniche(T, 0xb03a2c, [0xd8b080, 0x8a6a48]), [[-0.09, 0.03], [0.53, 0.03]], { retour: true, v: 0.03, pauses: [[0.02, 5]], y: Y + 0.004 });
    [[0.02, 0x2f4a74, [BLEU, 0xf2c94c, ROUGE]], [0.26, 0x3f6a4a, null], [0.47, 0x2a3a50, null]].slice(0, n).forEach(([x, c, cargo], i) => peniche(v.T(x, -0.056, Q, 1, Y + 0.004), c, i && cargo ? cargo : i ? null : cargo, i === 2));
    if (port) { for (const [k, x] of [0.17, 0.225, 0.28, 0.335, 0.39].entries()) { bateau(v.T(x, L + 0.15, 0, 1.25, Y + 0.004), 0, 0, 0, [BLANC, ROUGE, BLEU, BLANC, 0xf2c94c][k]); if (k) t.box(0.008, 0.004, 0.07, BOIS, { x: x - 0.0275, y: 0.012, z: L + 0.155 }); } }
    if (n === 3) { const pts = Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [0.02 + 0.05 * (1 - u * u), u * 0.15]; }); for (const s of [-1, 1]) for (let i = 1; i < 9; i++) t.rod(-0.12 + s * 0.02, pts[i - 1][0] + 0.02, pts[i - 1][1], -0.12 + s * 0.02, pts[i][0] + 0.02, pts[i][1], 0.0022, 0.0022, 0x2f5a48); for (let i = 1; i < 9; i++) t.rod(-0.12, pts[i - 1][0], pts[i - 1][1], -0.12, pts[i][0], pts[i][1], 0.016, 0.016, BOIS, { sy: 1 }); } // (la passerelle)
    for (let x = -0.56; x < 0.6; x += 0.075) for (const s of [-1, 1]) { if (Math.abs(x - XE) < 0.13 || (n === 3 && Math.abs(x + 0.12) < 0.04) || (port && s > 0 && x > B0[0] - 0.03 && x < B0[1] + 0.03)) continue; if (Math.round((x + 0.56) / 0.075) % 3 === 1) lampe(t, x, s * 0.14, 0.06); else t.miniTree(x, s * 0.14, 0.62, 0x7aa844, 0.003); }
    // les entrepôts de brique au nord, les cafés au bord de l'eau
    const entrepot = (i) => (T) => { const h = 0.075 + (i % 2) * 0.015; T.box(0.12, h, 0.12, BRIQUE[i % 3]); fen(T, 0.12, h, 0.12, 4, 2, 0, 0xf2e4c4); T.gable(0.13, 0.036, 0.126, 0x8494a4, { y: h }); T.box(0.026, 0.036, 0.003, 0x3c4a3c, { z: 0.061 }); T.box(0.006, 0.006, 0.03, SOMBRE, { y: h + 0.02, z: 0.07 }); };
    [[-0.06, -0.255], [0.08, -0.255], [0.22, -0.255]].slice(0, [3, 2, 2][n - 1]).forEach(([x, z], i) => v.lieu('Entrepôt ' + i, entrepot(i), x, z, 0, 1, 0.13, 0.13));
    if (n === 1) v.lieu('Grue', (T) => { T.box(0.034, 0.02, 0.034, SOMBRE); T.cyl(0.006, 0.008, 0.07, 8, 0xf2b01e, { y: 0.02 }); T.box(0.026, 0.02, 0.026, 0xf2b01e, { y: 0.07 }); T.rod(0, 0.08, 0.01, 0, 0.13, 0.08, 0.004, 0.003, 0xf2b01e); T.rod(0, 0.13, 0.08, 0, 0.05, 0.08, 0.001, 0.001, SOMBRE); T.box(0.02, 0.014, 0.02, 0xd8b080, { y: 0.036, z: 0.08 }); }, 0.36, -0.2, 0, 1.1, 0.036, 0.036);
    else for (const [i, x] of (n === 3 ? [-0.02, 0.52] : [-0.02]).entries()) v.lieu('Café ' + i, (T) => { T.box(0.11, 0.045, 0.06, [0xf4dcae, 0xe8c8b0][i]); T.box(0.09, 0.024, 0.062, VITRE, { y: 0.008 }, 'winWarm'); T.box(0.116, 0.006, 0.066, 0x56606c, { y: 0.045 }); for (let k = 0; k < 5; k++) T.box(0.022, 0.004, 0.024, k % 2 ? BLANC : ROUGE, { x: (k - 2) * 0.022, y: 0.034, z: -0.04, rx: -0.3 }); for (const s of [-1, 0, 1]) parasol(T, s * 0.036, -0.07, [ROUGE, 0xf2c94c, BLEU][s + 1]); }, x, 0.255, 0, 1, 0.12, 0.17);
    v.rue([[-0.7, -0.36], [0.7, -0.36]], 0.042); v.rue([[-0.7, 0.4], [0.7, 0.4]], 0.042);
    const atelier = { w: [0.09, 0.12], d: 0.08, h: [0.05, 0.07], f(T, w, d, h, r) { T.box(w, h, d, r.pick(BRIQUE)); fen(T, w, h, d, 3, 1, 0, 0xf2e4c4); toit(T, w, d, h, 0.034, r() < 0.5 ? 0x8494a4 : 0xc4654a); } };
    v.remplir((x, z) => (Math.abs(z) < 0.18 || v.rng() < 0.86 ? null : v.rng() < [0.65, 0.4, 0.2][n - 1] ? 'atelier' : 'logis'), { atelier, logis: logis(n) }, { arbres: 50 });
  }, { rue: true, sol: 0xb8cc94 });

  return { builders, DESCRIPTIONS };
}

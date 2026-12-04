// Les installations modernes (1900 → 2035) servies aux jeux : les modèles sont ceux du moteur 3D (../engine/InstallationsEnergie.js,
// InstallationsEau.js) ; ce module garde l'interface de web_engine — BAT, QBAT, bFerme, le catalogue, l'assembleur modele() et animer(),
// les pièces mobiles piece() — en unités de 10 par case.
//
//   import { BAT, QBAT, bFerme, modele, animer, INSTALLATIONS, QUARTIERS, EPOQUES } from './modernes.js';
//   const m = modele(BAT.nucleaire, 1); scene.add(m.groupe); animer(m);   // groupe à l'échelle du plateau (× 0,1)
import { THREE, chaqueImage, pres } from './scene.js';
import { lot, fige } from './toon.js';
import { climat, bouffee } from './vie.js';
import { reflets, eteint } from './crises.js';
import { feuPhare } from './nuit.js';
import { ENERGIE } from '../engine/InstallationsEnergie.js';
import { EAU } from '../engine/InstallationsEau.js';
import { makeRng } from '../engine/noise.js';
import { surfaceMaterial } from '../engine/shared.js';
import { geoDe } from '../engine/models.js';
import { FEN, LUEUR } from '../engine/Maquette.js';
import { modeleRefait, dansLot, oiseauRefait, arbreRefait, tasRefait, grueRefaite, pyloneRefait } from './refaits.js';
import { toitRefait, dalleRefaite, cablesRefaits, rotorRefait } from './refaits_divers.js';
import { releve } from './batiments.js';

const R = 10;
// un hasard reproductible : les variantes suivent la graine
let g = 1;
function rnd() { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** semer({ q, r }) : la graine du hasard (modele() la pose ; debordDecharge s'en sert). */
const semer = t => { g = t.q * 7919 + t.r * 104729 + 13; };
const entre = (a, b) => a + rnd() * (b - a);

/** Un arbre du décor du moteur en (x, z), de taille s. */
function arbre(L, x, z, s = 1) { return arbreRefait(L, x, z, s); }
// une pièce animée, dessinée à part autour de l'origine (dessin(P)), posée en (x, y, z) et animée par animer() :
// a = 'tourne' (v rad/s autour de axe), 'oscille' (± amp rad), 'glisse' (± amp le long de axe), 'pulse' (échelle 1 ± amp), 'clignote',
// 'marche' (glisse en sautillant, comme une troupe au pas), 'coule' (avance de -amp à +amp puis repart du début : eau, flèches),
// 'chemin' (axe = liste de points [x, y, z, visible] parcourus en boucle en 1/v s, la pièce tournée vers où elle va ; visible = 0 la cache sur ce tronçon),
// 'rare' (une scène qui n'apparaît qu'une fraction amp du temps, toutes les 1/v s, et s'agite pendant ce temps : clins d'œil) ;
// v : vitesse, ph : décalage. Sans ex.pieces (modèle dessiné hors de modele()), la pièce est posée immobile dans L.
function piece(L, ex, dessin, x, y, z, a, axe = 'y', amp = 1, v = 1, ph = 0) {
  if (ex?.pieces) { ex.pieces.push({ dessin, pos: [x, y, z], a, axe, amp, v, ph }); return; }
  const P = lot(); dessin(P); transfere(P, L, x, y, z);
}
const fum = (ex, ...f) => ex?.fum?.push(f);
// des oiseaux qui tournent en rond au-dessus de (x, z), à la hauteur h, sur un cercle de rayon r (ailes en V)
const oiseaux = (L, ex, x, z, h, r, n = 3, col = 0x3a3a3a, v = .6) => piece(L, ex, P => {
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + k * .4, bx = Math.cos(a) * r, bz = Math.sin(a) * r, by = (k % 2) * .7;
    oiseauRefait(P, bx, by, bz, -a, col); }
}, x, h, z, 'tourne', 'y', 1, v);
// un arbre qui ploie dans le vent
const arbreVent = (L, ex, x, z, s = 1, ph = 0) => piece(L, ex, P => arbre(P, 0, 0, s), x, 0, z, 'oscille', 'z', .07, 1.3, ph);

// ------------------------------------------------------------------ les modèles du moteur, par clé
const INST = { ...ENERGIE, ...EAU };
let n = 0;
// (la graine de modele() n'arrive pas jusqu'au dessin : les variantes tournent, quatre par clé)
const dessin = (cle, fabrique) => (L, ex) => {
  const v = n++ % 4; L.refait = { cle: `mod|${cle}|${v}`, fabrique: () => releve(() => fabrique(makeRng(cle + v))) }; // (releve : les places des panneaux solaires)
  const { m } = modeleRefait(L.refait.cle, L.refait.fabrique);
  for (const e of m.emitters) ex.fum?.push([e.x * 10, e.y * 10, e.z * 10, e.type === 'steam']);
  for (const p of m.rel.panneaux) ex.reflets?.push(p);  // l'éclat du soleil sur chaque panneau (crises.js, par modele())
};
const relais = cles => Object.fromEntries(cles.map(cle => [cle, dessin(cle, INST[cle])]));
/** Les installations : un dessin (L, ex) par clé, à donner à modele(). */
const BAT = relais(['solaire', 'eolien', 'offshore', 'barrage', 'charbon', 'gaz', 'tac', 'biomasse', 'nucleaire', 'smr', 'fusion', 'batterie', 'poste', 'frontiere', 'grue', 'charbonG', 'usine', 'fil', 'fioul',
  'prise', 'potab', 'chateau', 'reservoir', 'forage', 'source', 'pompage', 'step', 'lagunage', 'dessal', 'forageP', 'decharge', 'decheterie', 'compost', 'tri', 'dangereux', 'garage', 'quai', 'metha', 'incin']);
/** Les quartiers. */
const QBAT = relais(['centre', 'residentiel', 'affaires', 'industriel', 'hopital', 'village']);
/** La ferme : cultures, ou élevage. */
const bFerme = (L, elevage, ex) => dessin('ferme' + (elevage ? 'E' : 'C'), rng => ENERGIE.ferme(rng, !!elevage))(L, ex);
// lignes électriques : poteau en bois en 15 kV, pylône en treillis au-delà, chacun à l'échelle de sa tension
const ECH_KV = { 15: .8, 63: .58, 225: .78, 400: 1 };
function transfere(src, L, x, y, z, ry = 0, s = 1) { for (const k of ['g', 'o']) for (const geo of src[k]) { if (s !== 1) geo.scale(s, s, s); if (ry) geo.rotateY(ry); geo.translate(x, y, z); L[k].push(geo); } }
/** Un support de ligne posé en (x, y, z), sa traverse tournée de ry ; kv : 15, 63, 225 ou 400. */
function pylone(L, x, y, z, ry, kv) { pyloneRefait(L, x, y, z, ry, kv, ECH_KV[kv]); }
// un tronçon de ligne qui traverse la case (selon z) : deux supports et leurs conducteurs ; ex.courant : où modele() fait courir le courant
for (const kv of [15, 63, 225, 400]) BAT['ligne' + kv] = (L, ex) => {
  const s = ECH_KV[kv];
  for (const z of [-4.5, 4.5]) pylone(L, 0, 0, z, 0, kv);
  dansLot(L, g => cablesRefaits(g, kv, s)); for (const k of [-1, 1]) ex?.courant?.push([k * 3.3 * s, 8.4 * s]);
};
/** Le rotor d'une éolienne (il tourne autour de z). */
function rotor() { const L = lot(); rotorRefait(L); return fige(L, new THREE.Group()); }
/** Un toit à deux pans posé en (x, y, z) : largeur w (selon x), faîtage de longueur d (selon z), hauteur h ; ry tourne le tout (unités de 10 par case). */
function toit(L, w, d, h, col, x, y, z, ry = 0) { dansLot(L, g => toitRefait(g, w / 10, d / 10, h / 10, col), x, z, ry, y); }
/** La dalle hexagonale de la case, sous un modèle. */
const sol = (L, col) => dansLot(L, g => dalleRefaite(g, col));

// ------------------------------------------------------------------ catalogue (données de web_power)
/** Une entrée par modèle de BAT : clé, nom, groupe, première année de construction (an) et dernière (fin, si la technologie est dépassée). */
export const INSTALLATIONS = [{"cle": "usine", "nom": "Usine électrique au charbon", "groupe": "Production", "an": 1900, "fin": 1960}, {"cle": "fil", "nom": "Usine au fil de l’eau", "groupe": "Production", "an": 1900}, {"cle": "barrage", "nom": "Barrage", "groupe": "Production", "an": 1922}, {"cle": "charbon", "nom": "Centrale à charbon", "groupe": "Production", "an": 1925, "fin": 1975}, {"cle": "charbonG", "nom": "Grande centrale à charbon", "groupe": "Production", "an": 1955, "fin": 2000}, {"cle": "fioul", "nom": "Centrale au fioul", "groupe": "Production", "an": 1952, "fin": 1985}, {"cle": "tac", "nom": "Turbine à combustion", "groupe": "Production", "an": 1965}, {"cle": "nucleaire", "nom": "Réacteur nucléaire 900 MW", "groupe": "Production", "an": 1974}, {"cle": "gaz", "nom": "Cycle combiné gaz", "groupe": "Production", "an": 1992}, {"cle": "eolien", "nom": "Parc éolien", "groupe": "Production", "an": 1996}, {"cle": "biomasse", "nom": "Centrale biomasse", "groupe": "Production", "an": 1998}, {"cle": "solaire", "nom": "Ferme solaire", "groupe": "Production", "an": 2006}, {"cle": "offshore", "nom": "Éolien en mer", "groupe": "Production", "an": 2012}, {"cle": "batterie", "nom": "Batteries", "groupe": "Stockage", "an": 2012}, {"cle": "smr", "nom": "Petit réacteur modulaire", "groupe": "Production", "an": 2030}, {"cle": "fusion", "nom": "Centrale à fusion", "groupe": "Production", "an": 2042}, {"cle": "poste", "nom": "Poste 225/63 kV", "groupe": "Réseau", "an": 1935}, {"cle": "frontiere", "nom": "Interconnexion avec la région voisine", "groupe": "Réseau", "an": 1938}, {"cle": "ligne15", "nom": "Ligne 15 kV (poteaux en bois)", "groupe": "Réseau", "an": 1900}, {"cle": "ligne63", "nom": "Ligne 63 kV", "groupe": "Réseau", "an": 1920}, {"cle": "ligne225", "nom": "Ligne 225 kV", "groupe": "Réseau", "an": 1935}, {"cle": "ligne400", "nom": "Ligne 400 kV", "groupe": "Réseau", "an": 1960}, {"cle": "source", "nom": "Captage de source", "groupe": "Eau", "an": 1900}, {"cle": "forage", "nom": "Forage en nappe", "groupe": "Eau", "an": 1900}, {"cle": "prise", "nom": "Prise d’eau en rivière", "groupe": "Eau", "an": 1900}, {"cle": "potab", "nom": "Usine de potabilisation", "groupe": "Eau", "an": 1905}, {"cle": "chateau", "nom": "Château d’eau", "groupe": "Eau", "an": 1900}, {"cle": "reservoir", "nom": "Réservoir sur colline", "groupe": "Eau", "an": 1900}, {"cle": "pompage", "nom": "Station de pompage", "groupe": "Eau", "an": 1910}, {"cle": "lagunage", "nom": "Lagunage", "groupe": "Eau", "an": 1900}, {"cle": "forageP", "nom": "Forage profond", "groupe": "Eau", "an": 1955}, {"cle": "step", "nom": "Station d’épuration", "groupe": "Eau", "an": 1950}, {"cle": "dessal", "nom": "Usine de dessalement", "groupe": "Eau", "an": 1985}, {"cle": "garage", "nom": "Dépôt de camions", "groupe": "Déchets", "an": 1900}, {"cle": "quai", "nom": "Quai de transfert", "groupe": "Déchets", "an": 1970}, {"cle": "decharge", "nom": "Décharge", "groupe": "Déchets", "an": 1900}, {"cle": "decheterie", "nom": "Déchèterie", "groupe": "Déchets", "an": 1985}, {"cle": "compost", "nom": "Plateforme de compostage", "groupe": "Déchets", "an": 1980}, {"cle": "tri", "nom": "Centre de tri", "groupe": "Déchets", "an": 1990}, {"cle": "incin", "nom": "Usine d’incinération", "groupe": "Déchets", "an": 1960}, {"cle": "dangereux", "nom": "Centre de traitement des déchets dangereux", "groupe": "Déchets", "an": 1955}, {"cle": "metha", "nom": "Méthaniseur", "groupe": "Déchets", "an": 2005}, {"cle": "grue", "nom": "Chantier (grue et palissade)", "groupe": "Chantier", "an": 1900}];
/** Une entrée par modèle de QBAT. Les fermes : bFerme(L, false, ex) pour la culture, bFerme(L, true, ex) pour l’élevage. */
export const QUARTIERS = [{"cle": "centre", "nom": "Centre-ville"}, {"cle": "residentiel", "nom": "Quartier résidentiel"}, {"cle": "affaires", "nom": "Quartier d'affaires"}, {"cle": "industriel", "nom": "Zone industrielle"}, {"cle": "hopital", "nom": "Hôpital (critique)"}, {"cle": "village", "nom": "Village"}];
/** Les époques modernes de web_power. */
export const EPOQUES = [{"an": 1900, "nom": "Les pionniers", "txt": "L’électricité éclaire les rues et fait tourner les premiers ateliers. Petites usines au charbon et au fil de l’eau, réseau en 15 kV."}, {"an": 1920, "nom": "L’entre-deux-guerres", "txt": "Le 63 kV relie les vallées et les premiers grands barrages sortent de terre."}, {"an": 1935, "nom": "Le réseau régional", "txt": "Le 225 kV et les postes de transformation arrivent. L’interconnexion avec la région voisine ouvre en 1938."}, {"an": 1946, "nom": "La reconstruction", "txt": "Après la guerre, la demande s’envole : grandes centrales au charbon, fioul et barrages."}, {"an": 1960, "nom": "Les Trente Glorieuses", "txt": "La consommation double tous les dix ans. Le 400 kV et les turbines à combustion font leur apparition."}, {"an": 1974, "nom": "Le choc pétrolier", "txt": "Le prix du fioul quadruple. Le programme nucléaire est lancé."}, {"an": 1990, "nom": "Le marché", "txt": "Cycles combinés au gaz, échanges entre régions et premiers parcs éoliens."}, {"an": 2005, "nom": "Le climat", "txt": "La taxe carbone arrive ; le solaire et l’éolien se développent."}, {"an": 2020, "nom": "La transition", "txt": "Le charbon doit fermer avant 2032. Batteries et éolien en mer."}, {"an": 2035, "nom": "Le futur", "txt": "Petits réacteurs, hydrogène, et peut-être la fusion."}];

/** Une décharge qui déborde, à poser par-dessus BAT.decharge (mêmes unités, même centre) : des tas d'ordures et des sacs
 *  qui passent la clôture, des goélands en plus ; n : 1 presque pleine, 2 pleine. Dessin (L, ex), comme ceux de BAT. */
function debordDecharge(n = 1) {
  return (L, ex) => {
    const nb = n >= 2 ? 16 : 7;
    for (let i = 0; i < nb; i++) {
      const a = i / nb * Math.PI * 2 + entre(-0.2, 0.2), r = entre(6.4, n >= 2 ? 9.4 : 8.2), x = Math.cos(a) * r, z = Math.sin(a) * r;
      tasRefait(L, x, z, a, i);
    }
    oiseaux(L, ex, 2, 1.5, 4.5, 4, n >= 2 ? 6 : 3, 0xf6f6f1, 0.8);
  };
}
export { BAT, QBAT, bFerme, rotor, pylone, semer, piece, oiseaux, fum, arbreVent, arbre, toit, sol, debordDecharge };

// ------------------------------------------------------------------ assemblage et animations
const CHANT = Object.assign(surfaceMaterial({ roughness: .7 }), { flatShading: true, transparent: true, opacity: .42, depthWrite: false }); // (le matériau du moteur, en transparence)
const BALLE = geoDe(g => g.ball(.55, 0xfff1a0)); // une particule du courant, dans le matériau lumineux du moteur

/** Assemble un modèle : { groupe (THREE.Group à l'échelle du plateau : une case de 10 → 1), fumees: [[x, y, z, vapeur]] (coordonnées
 *  locales), rotors: [THREE.Group] (à faire tourner autour de z), lumieres (points de fenêtres la nuit, si le dessin pose ex.lumiere ; sinon null), courant (lignes),
 *  pieces (les parties mobiles déclarées par piece() : bras, véhicules, voyants…), feux (ex.feux : [x, y, z, faisceau], feux de phare
 *  dessinés par nuit.js) }.
 *  dessin(L, ex) : BAT[cle], QBAT[cle] ou (L, ex) => bFerme(L, elevage, ex) ; graine : pour les variantes aléatoires ;
 *  chantier : le modèle en transparence sous une grue, pendant les travaux. */
export function modele(dessin, graine = 1, { chantier = false } = {}) {
  semer({ q: graine, r: 7 });
  const L = lot(), ex = { fum: [], rotors: [], courant: [], pieces: [], reflets: [], feux: [] };
  dessin(L, ex);
  const groupe = fige(L, null, chantier ? CHANT : undefined);
  const rotors = ex.rotors.map(r => {
    const o = rotor(); o.position.set(...r); groupe.add(o);
    if (chantier) o.traverse(m => { if (m.isMesh) m.material = CHANT; });
    return o;
  });
  const faire = (liste, mat) => liste.map(p => { const P = lot(); p.dessin(P); const o = fige(P, groupe, mat); o.position.set(...p.pos); return { ...p, o, base: o.position[p.axe] }; });
  let pieces = faire(ex.pieces, chantier ? CHANT : undefined);
  if (chantier) {  // en travaux : les pièces restent immobiles et transparentes, seule la grue bouge
    const G = lot(), eg = { pieces: [] }; grueRefaite(G, eg); groupe.add(fige(G)); pieces = faire(eg.pieces);
  }
  let lumieres = null;
  if (ex.lumiere) {  // ex.lumiere : un dessin d'habitation d'un jeu qui s'éclaire la nuit (cinq points de fenêtres)
    const geo = geoDe(g => { for (let k = 0; k < 5; k++) g.box(1.2, .9, .3, k % 3 ? 0xffbd5c : 0xffe6a6, { x: (rnd() - .5) * 14, y: 1.5 + rnd() * 5, z: (rnd() - .5) * 12 }); });
    lumieres = new THREE.Mesh(geo, FEN); lumieres.visible = false; groupe.add(lumieres);
  }
  const courant = chantier ? [] : ex.courant.map(([x, y]) => {  // particules du courant le long des câbles, comme animParticules()
    const ps = [0, 1 / 3, 2 / 3].map(u => { const m = new THREE.Mesh(BALLE, LUEUR); m.userData.u = u; m.position.set(x, y, 0); groupe.add(m); return m; });
    return ps;
  }).flat();
  groupe.scale.setScalar(1 / R);
  if (!chantier && ex.reflets.length) reflets(groupe, ex.reflets);
  return { groupe, fumees: chantier ? [] : ex.fum, rotors: chantier ? [] : rotors, lumieres, courant, pieces, feux: chantier ? [] : ex.feux };
}

// les modèles confiés à animer() ; ils sortent de la liste quand on les retire de la scène
const ANIMES = [], _f = new THREE.Vector3();
/** Anime un modèle posé (après l'avoir placé et ajouté à la scène) : fumées (bouffées de vie.js), éoliennes selon le vent,
 *  fenêtres allumées la nuit, courant dans les lignes ; pop : le rebond de la construction (650 ms). */
export function animer(m, { pop = false } = {}) {
  m.groupe.updateMatrixWorld(true);
  const fum = m.fumees.map(([x, y, z, vapeur]) => ({ p: new THREE.Vector3(x, y, z).applyMatrix4(m.groupe.matrixWorld), genre: vapeur ? 'blanche' : 'noire', t: Math.random() }));
  const a = { m, fum, t0: pop ? performance.now() : 0, sy: m.groupe.scale.y };
  if (pop) m.groupe.scale.y = a.sy * .01;
  ANIMES.push(a);
  return m;
}
chaqueImage(dt => {
  const nuit = Math.min(1, climat.nuit + climat.aube * .5), maintenant = performance.now();
  for (let i = ANIMES.length - 1; i >= 0; i--) {
    const a = ANIMES[i], { groupe, rotors, lumieres, courant, pieces = [] } = a.m;
    if (!groupe.parent) { ANIMES.splice(i, 1); continue; }
    for (const f of a.m.feux || []) { _f.set(f[0], f[1], f[2]).applyMatrix4(groupe.matrixWorld); feuPhare(_f.x, _f.y, _f.z, f[3]); }
    for (const f of a.fum) if ((f.t -= dt) < 0) { f.t = f.genre === 'blanche' ? .55 : .7; bouffee(f.p.x, f.p.y, f.p.z, f.genre); }
    for (const r of rotors) r.rotation.z -= dt * 2 * (.5 + climat.vent * 1.5);
    if (lumieres) { lumieres.visible = nuit > .05 && !eteint(groupe.matrixWorld.elements[12], groupe.matrixWorld.elements[14]); }  // blackout : la vague éteint les fenêtres
    const loin = pieces.length && !pres(groupe.matrixWorld.elements[12], groupe.matrixWorld.elements[14]);  // qualité : au loin, les pièces se figent
    if (!loin) for (const p of pieces) {
      const f = Math.sin(maintenant / 1000 * p.v + p.ph);
      if (p.a === 'tourne') p.o.rotation[p.axe] += dt * p.v;
      else if (p.a === 'oscille') p.o.rotation[p.axe] = f * p.amp;
      else if (p.a === 'glisse') p.o.position[p.axe] = p.base + f * p.amp;
      else if (p.a === 'pulse') p.o.scale.setScalar(1 + f * p.amp);
      else if (p.a === 'marche') { p.o.position[p.axe] = p.base + f * p.amp; p.o.position.y = p.pos[1] + Math.abs(Math.sin(maintenant / 1000 * 6)) * .3; }
      else if (p.a === 'chemin') {
        const c = p.axe, u = ((maintenant / 1000 * p.v + p.ph) % 1) * c.length, i = u | 0, k = u - i, A = c[i], B = c[(i + 1) % c.length];
        p.o.position.set(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
        if (B[0] !== A[0] || B[2] !== A[2]) p.o.rotation.y = Math.atan2(A[2] - B[2], B[0] - A[0]);
        p.o.visible = A[3] !== 0;
      } else if (p.a === 'rare') {
        const t = maintenant / 1000; p.o.visible = (t * p.v + p.ph) % 1 < p.amp;
        if (p.o.visible) { const j = p.pos[0] * 1.7 + p.pos[2] * 2.3; p.o.rotation.y = Math.sin(t * 9 + j) * .6; p.o.position.y = p.pos[1] + Math.abs(Math.sin(t * 12 + j)) * .3; }
      }
      else if (p.a === 'coule') p.o.position[p.axe] = p.base + (((maintenant / 1000 * p.v + p.ph) % 1) - .5) * 2 * p.amp;
      else p.o.visible = f > 0;
    }
    for (const p of courant) { p.userData.u = (p.userData.u + dt * .5) % 1; p.position.z = (p.userData.u - .5) * 17; }
    if (a.t0) { const q = Math.min(1, (maintenant - a.t0) / 650); groupe.scale.y = a.sy * (q < 1 ? 1 + Math.sin(q * Math.PI * 1.5) * (1 - q) * .5 - (1 - q) ** 3 : 1); if (q >= 1) a.t0 = 0; }
  }
});

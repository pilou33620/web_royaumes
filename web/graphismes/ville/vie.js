// ─────────────────────────────────────────────────────────────
//  La vie des quartiers (option « vie » de creerMonde) : les âges des habitants, la délinquance, les loyers et les filières de production ; l'usure des
//  bâtiments et leur rénovation ; les demandes des habitants au joueur.
//  Tout avance d'un mois à la fois dans mois() ; calculer() ne fait que lire. Sans l'option : le monde vit exactement comme avant.
//  État : q.ages = [enfants, adultes, aînés] (parts, somme 1) et q.loyer (100 : le loyer moyen) là où l'on habite ; q.delits (0 à 100) là où passent
//  des gens ; ile.rayons (0 à 1 : ce que les commerces trouvent à vendre) ; q.age (mois depuis les derniers travaux) ; ile.demande = { c, sujet, fin, promis }
//  et ile.humeurs = [{ c, x (points de bonheur), fin }].
// ─────────────────────────────────────────────────────────────
import { TYPES, DEMANDE } from './donnees.js';
import { NUIT, nuitEn } from './nuit.js';

const borne = (v, a, b) => Math.max(a, Math.min(b, v)), glisse = (de, vers, k) => Math.round((de + (vers - de) * k) * 10) / 10;
export const AGES = ['Enfants', 'Adultes', 'Retraités'];
const NEUF = [0.34, 0.58, 0.08], MUR = [0.28, 0.54, 0.18]; // (un quartier neuf attire des familles ; une ville déjà faite)
const PASSE = [1 / (18 * 12), 1 / (40 * 12), 1 / (20 * 12)], NAIT = 1 / PASSE.reduce((s, p) => s + 1 / p, 0); // (la part qui change d'âge chaque mois : 18 ans d'enfance, 40 de travail, 20 de retraite)
export const LOYER = { cher: 150, bas: 70 }, DELITS = 50; // (au-dessus de cher, les revenus modestes partent ; sous bas, le quartier se dégrade ; à DELITS, l'alerte)
/** Les logements et le centre-ville : on y habite. */
export const habite = (q) => q.type === 'centre' || TYPES[q.type].genre === 'habitat';
const GENRES = ['habitat', 'commerce', 'loisir'], visite = (q) => GENRES.includes(TYPES[q.type].genre) && !TYPES[q.type].merveille;
/** L'usure : rien pendant 25 ans, puis de plus en plus jusqu'à 40 (mois depuis les derniers travaux). */
export const USURE = { debut: 300, fin: 480, loyer: 20, cadre: 6, impots: 0.25, entretien: 0.3 };
export const vieillit = (q) => q.type !== 'centre' && !TYPES[q.type].merveille && !TYPES[q.type].sauvage; // (le centre-ville se rebâtit à chaque étape de la ville)
export const usure = (q) => (vieillit(q) ? borne(((q.age || 0) - USURE.debut) / (USURE.fin - USURE.debut), 0, 1) : 0);
export const coutRenovation = (q) => Math.round(TYPES[q.type].cout * 0.2 * q.niveau);
/** Un vieux quartier rapporte moins et coûte plus cher à entretenir (v : ses valeurs). */
export function user(v, q) { const u = usure(q); if (u) { v.impots *= 1 - USURE.impots * u; v.entretien *= 1 + USURE.entretien * u; v.bonheur -= USURE.cadre * u; } }
const social = (q, ile) => !!q.specs?.includes('social') || !!ile.lois?.includes('logement_social');

/** Une île adopte la règle (une partie neuve, ou d'avant) ; ages : ceux des quartiers qui n'en ont pas encore. */
export function reprendre(ile, ages = MUR) { ile.rayons ??= 0.5; for (const q of ile.quartiers) { if (habite(q)) { q.ages ??= [...ages]; q.loyer ??= 100; } if (visite(q)) q.delits ??= 10; } }
/** Le quartier s'agrandit : de nouvelles familles s'installent. */
export function rajeunir(q) { if (q.ages) q.ages = q.ages.map((a, k) => (a * (q.niveau || 1) + NEUF[k]) / ((q.niveau || 1) + 1)); }

// ── Ce que lit calculer() ────────────────────────────────────
/** La part des logements encore occupée quand les loyers chassent les revenus modestes. */
export const occupes = (q) => (q.loyer > LOYER.cher ? 1 - Math.min(0.2, (q.loyer - LOYER.cher) / 250) : 1);
/** La gêne de la délinquance, en points de cadre de vie. */
export const gene = (q) => (q.delits || 0) * 0.08;
/** Ce que vend un commerce : ses rayons, et les vols. */
export const ventes = (q, ile) => (TYPES[q.type].genre === 'commerce' ? 0.85 + 0.3 * (ile.rayons ?? 0.5) : 1) * (1 - (q.delits || 0) * 0.0035);
/** La part des habitants en âge de travailler. poids(q) : ses logements. */
export function actifs(ile, poids) { let n = 0, s = 0; for (const q of ile.quartiers) if (q.ages) { const w = poids(q); n += w; s += w * q.ages[1]; } return n ? s / n : MUR[1]; }

/** Le bilan de l'île, une fois le reste calculé. equip(c) : { ecole, campus, hopital } à portée. */
export function bilan(ile, t, equip) {
  const B = { ages: [0, 0, 0], sansEcole: 0, sansSoin: 0, loyer: 0, delits: 0 }; let w = 0, g = 0;
  for (const q of t.actifs) {
    const v = t.V.get(q), p = v.logement; if (q.delits != null) { g += p + v.emplois; B.delits += q.delits * (p + v.emplois); }
    if (!q.ages || !p) continue; const e = (q._acces = q._eq || equip(q.c)); w += p; B.loyer += p * q.loyer; q.ages.forEach((a, k) => { B.ages[k] += p * a; });
    if (!e.ecole) B.sansEcole += p * q.ages[0]; if (!e.hopital) B.sansSoin += p * q.ages[2];
  }
  if (w) { B.ages = B.ages.map(a => a / w); for (const k of ['sansEcole', 'sansSoin', 'loyer']) B[k] /= w; } else { B.ages = [...MUR]; B.loyer = 100; }
  if (g) B.delits /= g; B.filieres = filieres(ile, t); return B;
}
/** Les filières de l'île : chaque maillon, ce qu'il fournit et sa part du besoin (0 à 1) ; rayon : ce qui arrive dans les commerces. */
function filieres(ile, t) {
  const b = ile.bilan, dispo = (r) => Math.max(0, b[r].prod + b[r].imp - b[r].exp), besoin = (r) => Math.max(0.5, ile.pop / 1000 * DEMANDE[r]), part = (x, n) => borne(x / n, 0, 1); let usines = 0;
  for (const q of t.actifs) usines += (q.type === 'industrie' ? 10 * q.niveau : 0) + (q.specs.includes('elevage') ? 10 : 0) + (q.specs.includes('marche') ? 8 : 0); // (une coopérative ou un marché de producteurs se passe d'usine)
  const nA = besoin('alimentation'), nB = besoin('biens'), a = part(dispo('alimentation'), nA), u = part(usines * t.occupationEmplois, nA), k = part(dispo('biens'), nB);
  const P = t.besoin.chimie || t.besoin.electronique ? { chimie: t.besoin.chimie ? part(dispo('chimie'), t.besoin.chimie) : 1, electronique: part(dispo('electronique'), Math.max(0.5, t.besoin.electronique)) } : null;
  return { alimentation: { ferme: a, usine: u, rayon: Math.min(a, u) }, biens: { usine: k, rayon: k }, pointe: P, rayon: (Math.min(a, u) + k) / 2 };
}
/** Les enfants sans école et les aînés sans soins pèsent sur le bonheur d'une vraie ville, pas d'un hameau. */
export const bonheur = (B, pop, ile) => -(15 * B.sansEcole + 20 * B.sansSoin) * borne((pop - 1500) / 3000, 0, 1) + borne((ile?.humeurs || []).reduce((s, h) => s + h.x, ile?.demande?.promis ? DEMANDES.promis : 0), -6, 6);
/** Les impôts des habitants suivent les loyers : des logements chers logent des gens aisés. */
export const revenus = (B) => 1 + (B.loyer - 100) * 0.003;

// ── Le mois ──────────────────────────────────────────────────
/** Vers où vont les loyers du quartier q : le cadre de vie, les transports, le centre, l'école, et le manque de logements. d : distance au centre ; ligne : 'tram', 'bus' ou ''. */
export function loyerVise(ile, q, d, ligne) {
  const t = ile._t, e = q._acces || {}, tension = t.logement ? borne((ile.pop / t.logement - 0.8) * 100, -20, 20) : 0;
  const y = 75 + (q.cadre || 0) * 3 + (ligne === 'tram' ? 15 : ligne ? 7 : 0) + Math.max(0, 4 - d) * 6 + (e.ecole ? 5 : 0) + (e.campus ? 5 : 0) + tension + (q.specs?.includes('luxe') ? 30 : 0) - USURE.loyer * usure(q);
  return borne(social(q, ile) ? Math.min(95, y * 0.8) : y, 40, 220);
}
/** Vers où va la délinquance du quartier q, avec ses causes : [[nom, points]…]. */
export function causes(ile, q) {
  const t = ile._t, e = q._acces || {}, r = q.recu || {}, l = [['Vie de tous les jours', 18], ['Chômage', Math.min(45, t.chomage * 150)], ['Quartier dense', 5 * (q.niveau - 1)]];
  if (TYPES[q.type].genre === 'commerce') l.push(['Vitrines tentantes', 6]);
  if (q.ages && !e.ecole) l.push(['Enfants sans école', q.ages[0] * 40]); if (q.loyer < LOYER.bas) l.push(['Quartier délaissé', 12]);
  if (r.securite > 0) l.push(['Police', -7 * Math.min(3, r.securite)]); if (e.ecole) l.push(['École', -6]); if (r.education > 0 || e.campus) l.push(['Campus et savoir', -4]);
  if (nuitEn(ile)(q)) l.push(['Ouvert la nuit', NUIT.delits]);
  if (t.loisir) l.push(['Loisirs', -Math.min(5, t.loisir * 1500 / Math.max(ile.pop, 2000))]);
  return l;
}
export const delitsVises = (ile, q) => borne(causes(ile, q).reduce((s, [, x]) => s + x, 0), 0, 100) * borne(ile.pop / 4000, 0.2, 1); // (dans un village, tout le monde se connaît)

/** Un mois passe. outils : { dist(a, b), pres(q) → 'tram' | 'bus' | '', noter(texte, genre), possible(sujet) : la ville peut-elle bâtir ce que veut cette demande ? }. */
export function mois(m, ile, { dist, pres, noter, possible }) {
  const t = ile._t, C = m.carte.cases, centre = C[ile.quartiers[0].c];
  reprendre(ile, NEUF); ile.rayons = Math.round((ile.rayons + (t.vie.filieres.rayon - ile.rayons) * 0.3) * 1000) / 1000;
  for (const q of ile.quartiers) {
    if (q.etat !== 'actif') continue;
    if (vieillit(q)) { q.age = (q.age ?? q.c * 37 % 240) + 1; if (q.age === USURE.debut + 1) dire(m, ile, 'usure', () => noter(`${TYPES[q.type].nom} : après 25 ans, les façades se ternissent (à rénover)`, 'info')); } // (une partie d'avant : des âges variés, de 0 à 20 ans)
    if (q.ages) { const [e, a, r] = q.ages, n = [e + NAIT - e * PASSE[0], a + e * PASSE[0] - a * PASSE[1], r + a * PASSE[1] - r * PASSE[2]], s = n[0] + n[1] + n[2]; q.ages = n.map(x => Math.round(x / s * 1e5) / 1e5); }
    if (q.loyer != null) { const avant = q.loyer; q.loyer = glisse(q.loyer, loyerVise(ile, q, dist(C[q.c], centre), pres(q)), 0.08); if (avant <= LOYER.cher && q.loyer > LOYER.cher) dire(m, ile, 'loyer', () => noter(`${TYPES[q.type].nom} : les loyers s’envolent, les revenus modestes partent`, 'mal')); }
    if (q.delits != null) { const avant = q.delits; q.delits = glisse(q.delits, delitsVises(ile, q), 0.12); if (avant <= DELITS && q.delits > DELITS) dire(m, ile, 'delits', () => noter(`${TYPES[q.type].nom} : les vols se multiplient`, 'mal')); }
  }
  if (ile.id === m.joueur) demandes(m, ile, pres, noter, possible);
}

// ── Les demandes des habitants (au joueur seulement) ─────────
/** Chaque sujet : ce que veut le quartier, quand il y pense (veut) et quand il est servi (a). ligne : 'tram', 'bus' ou ''. */
export const SUJETS = {
  ecole: { icone: '🏫', texte: 'une école', aide: 'la spécialité « École » d’un quartier résidentiel à 3 cases au plus', veut: (q) => !q._acces?.ecole, a: (q) => !!q._acces?.ecole },
  hopital: { icone: '🏥', texte: 'un hôpital', aide: 'un centre hospitalier à 3 cases au plus', veut: (q) => !q._acces?.hopital, a: (q) => !!q._acces?.hopital },
  police: { icone: '🚓', texte: 'plus de sécurité', aide: 'un quartier « Police et pompiers » à 3 cases au plus', veut: (q) => q.delits > 30 && !(q.recu?.securite >= 1), a: (q) => q.recu?.securite >= 1 },
  nature: { icone: '🌳', texte: 'un coin de nature', aide: 'une réserve naturelle à 2 cases au plus, ou un parc aquatique à côté', veut: (q) => !(q.recu?.nature >= 1), a: (q) => q.recu?.nature >= 1 },
  transport: { icone: '🚌', texte: 'un bus ou un tram', aide: 'un arrêt dans ce quartier ou juste à côté (fiche d’un quartier)', veut: (q, ligne) => !ligne, a: (q, ligne) => !!ligne },
  travaux: { icone: '🔧', texte: 'des travaux', aide: '« Rénover » dans la fiche du quartier', veut: (q) => usure(q) > 0, a: (q) => !usure(q) },
};
export const DEMANDES = { reponse: 6, delai: 18, pause: 8, duree: 18, merci: 4, promis: 1, boude: -2, trahi: -4 }; // (mois ; points de bonheur)
const humeur = (m, ile, c, x) => { (ile.humeurs ??= []).push({ c, x, fin: m.mois + DEMANDES.duree }); };
const clore = (m, ile) => { delete ile.demande; ile.prochaine = m.mois + DEMANDES.pause; };
function demandes(m, ile, pres, noter, possible) {
  if (ile.humeurs) { ile.humeurs = ile.humeurs.filter(h => h.fin > m.mois); if (!ile.humeurs.length) delete ile.humeurs; }
  const D = ile.demande, q = D && ile.quartiers.find(q => q.c === D.c), nom = (q) => TYPES[q.type].nom;
  if (D) {
    const S = SUJETS[D.sujet]; if (!q || q.etat === 'ruine' || q.etat === 'friche') return clore(m, ile); if (q.etat !== 'actif') return;
    if (S.a(q, pres(q))) { humeur(m, ile, q.c, DEMANDES.merci); noter(`💚 ${nom(q)} a obtenu ${S.texte} : les habitants vous remercient`, 'bon'); return clore(m, ile); }
    if (m.mois >= D.fin) { humeur(m, ile, q.c, D.promis ? DEMANDES.trahi : DEMANDES.boude); noter(`${D.promis ? '💔 Promesse non tenue' : '😒 Sans réponse'} : ${nom(q)} attendait ${S.texte}`, 'mal'); clore(m, ile); }
    return;
  }
  if (ile.pop < 1500 || m.mois < (ile.prochaine ??= m.mois + 3)) return;
  const L = ile.quartiers.filter(q => q.ages && q.type !== 'centre' && q.etat === 'actif').flatMap(q => Object.keys(SUJETS).filter(s => possible(s) && SUJETS[s].veut(q, pres(q))).map(s => ({ c: q.c, sujet: s, q })));
  const autres = L.filter(x => x.sujet !== ile.dernier), choix = autres.length ? autres : L; if (!choix.length) return;
  const sujets = [...new Set(choix.map(x => x.sujet))], s = sujets[(m.mois * 7 + ile.quartiers.length) % sujets.length], P = choix.filter(x => x.sujet === s), p = P[m.mois % P.length]; // (d'abord le sujet, puis le quartier : des demandes variées, sans toucher au hasard de la partie)
  ile.demande = { c: p.c, sujet: s, fin: m.mois + DEMANDES.reponse }; ile.dernier = s; noter(`${SUJETS[s].icone} ${nom(p.q)} réclame ${SUJETS[s].texte} (onglet Habitants)`, 'info');
}
/** Le joueur répond à la demande en cours : promettre (un délai pour tenir parole), ou refuser. '' ou la raison. */
export function repondre(m, ile, oui) {
  const D = ile.demande; if (!D || D.promis) return 'Aucune demande en attente';
  if (oui) { D.promis = true; D.fin = m.mois + DEMANDES.delai; } else { humeur(m, ile, D.c, DEMANDES.boude); clore(m, ile); } return '';
}
/** Une nouvelle de ce genre par an au plus. */
function dire(m, ile, cle, f) { const V = (ile.nouvelles ??= {}); if (m.mois - (V[cle] ?? -99) < 12) return; V[cle] = m.mois; f(); }

/** Ce qui ne va pas et quoi faire, pour le joueur : [[clé, texte]…]. */
export function alertes(ile) {
  const B = ile._t?.vie; if (!B) return []; const D = ile.demande, vieux = ile.quartiers.filter(q => usure(q) > 0).length, l = [];
  if (D) l.push(['demande', `${SUJETS[D.sujet].icone} Un quartier ${D.promis ? 'attend' : 'réclame'} ${SUJETS[D.sujet].texte}${D.promis ? ' : vous l’avez promis' : ''} (onglet Habitants).`]);
  if (vieux) l.push(['usure', `${vieux} quartier${vieux > 1 ? 's' : ''} de plus de 25 ans : loyers et impôts en baisse. « Rénover » dans leur fiche les remet à neuf.`]);
  if (ile.pop < 2000) return l; const A = B.filieres.alimentation, pct = (x) => `${Math.round(x * 100)} %`;
  if (B.delits > 35) l.push(['delits', `Délinquance à ${Math.round(B.delits)} / 100 : ${ile._t.chomage > 0.1 ? 'des emplois, ' : ''}un poste de police près des logements et des commerces, une école.`]);
  if (B.sansEcole > 0.1) l.push(['enfants', `${pct(B.sansEcole / B.ages[0])} des enfants sont sans école : spécialité « École » d’un quartier résidentiel (elle sert aussi ses voisins).`]);
  if (B.sansSoin > 0.08) l.push(['aines', `La ville vieillit : ${pct(B.ages[2])} de retraités, dont ${pct(B.sansSoin / B.ages[2])} loin d’un hôpital (3 cases au plus).`]);
  if (B.loyer > LOYER.cher) l.push(['loyers', 'Loyers trop chers : des quartiers résidentiels de plus, ou la spécialité « Logements sociaux ».']);
  if (B.filieres.rayon < 0.6) l.push(['filieres', A.rayon < B.filieres.biens.rayon ? (A.ferme < A.usine ? 'Rayons vides faute de récoltes : un quartier agricole de plus.' : 'Les récoltes attendent une usine : une zone industrielle, une coopérative agricole ou un marché.') : 'Rayons vides faute de produits 📦 : une zone industrielle de plus.']);
  return l;
}

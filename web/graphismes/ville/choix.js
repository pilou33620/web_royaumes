// ─────────────────────────────────────────────────────────────
//  Les choix difficiles (option « vie ») : de temps en temps, une carte et deux ou trois réponses, avec des suites pendant des années.
//  ile.choix = { id, c (le quartier concerné), fin } : la carte ouverte ; sans réponse, la dernière s'applique. ile.suites = [{ id, r, c, fin }] : les effets
//  en cours, relus dans CHOIX (rien de chiffré n'est sauvegardé) ; ile.rebonds = [{ id, r, c, mois }] : ce qui peut encore arriver.
//  Les îles IA ont leurs cartes aussi, et répondent selon leur dirigeant, sans le dire au journal.
//  Un effet : argent (une fois), pop, relations (avec toutes les îles) ; puis, pendant `duree` mois : mensuel (€), bonus (ceux de calculer : bonheur,
//  tourisme, recherche, impots, commerce…), q (sur le quartier concerné : emplois, attrait, bruit, pollution, nature, prestige, delits), co2 (kt par mois).
// ─────────────────────────────────────────────────────────────
import { TYPES } from './donnees.js';
import { alea, modRel, noter } from './simulation.js';
import { genes } from './ia/dirigeants.js';

export const RYTHME = { premier: 10, pause: 14, reponse: 4 };
const de = (...types) => (ile) => ile.quartiers.filter(q => types.includes(q.type) && q.etat === 'actif'), partout = (ile) => [ile.quartiers[0]];
/** ou(ile) : les quartiers où cela peut arriver ; si(ile) : l'île s'y prête. Une réponse : nom, dit (ce qu'elle entraîne), effet, puis rebond { dans, chance, texte, genre, effet }. gout : le gène qui la fait préférer à une IA. */
export const CHOIX = {
  usine: { icone: '🏭', titre: 'Une grande usine veut s’installer', texte: 'Un industriel promet 400 emplois dans votre zone industrielle. Mais ses cheminées fumeront.', ou: de('industrie'), reponses: [
    { nom: 'Accepter', dit: '400 emplois et 350 € par mois pendant 10 ans, mais beaucoup de fumée autour', gout: 'economie', effet: { duree: 120, mensuel: 350, q: { emplois: 400, pollution: 2 }, co2: 4 }, rebond: { dans: 24, chance: 0.6, genre: 'mal', texte: 'La fumée de la grande usine inquiète les familles : elles manifestent', effet: { duree: 18, bonus: { bonheur: -3 } } } },
    { nom: 'Exiger des filtres', dit: '250 emplois et 150 € par mois, presque pas de fumée', gout: 'prudence', effet: { duree: 120, mensuel: 150, q: { emplois: 250, pollution: 0.4 }, co2: 1 } },
    { nom: 'Refuser', dit: 'l’air reste pur : bonheur +1 pendant 1 an', gout: 'prudence', effet: { duree: 12, bonus: { bonheur: 1 } } }] },
  promoteur: { icone: '🌳', titre: 'Un promoteur convoite un coin de nature', texte: 'Il offre une fortune pour bâtir des villas au bord de votre espace vert.', ou: de('reserve', 'parc'), reponses: [
    { nom: 'Vendre une partie', dit: '+15 000 € tout de suite, mais moins de nature autour et bonheur −2 pendant 5 ans', gout: 'economie', effet: { argent: 15000, duree: 60, bonus: { bonheur: -2 }, q: { nature: -1.5 } }, rebond: { dans: 8, chance: 0.5, genre: 'mal', texte: 'Des riverains bloquent le chantier des villas : procès perdu', effet: { argent: -5000 } } },
    { nom: 'Le protéger pour toujours', dit: '−4 000 €, plus de nature autour pendant 10 ans', gout: 'prudence', effet: { argent: -4000, duree: 120, q: { nature: 1, attrait: 6 } } },
    { nom: 'Refuser poliment', dit: 'rien ne change', effet: {} }] },
  eboueurs: { icone: '🚛', titre: 'Les éboueurs demandent une augmentation', texte: 'Ils menacent d’arrêter les camions. La ville serait vite sale.', ou: partout, si: (i) => i.pop > 3000, reponses: [
    { nom: 'Accepter', dit: '−300 € par mois pendant 5 ans, et une ville bien tenue : bonheur +1', gout: 'prudence', effet: { duree: 60, mensuel: -300, bonus: { bonheur: 1 } } },
    { nom: 'Négocier la moitié', dit: '−150 € par mois ; une chance sur trois de grève', gout: 'commerce', effet: { duree: 60, mensuel: -150 }, rebond: { dans: 2, chance: 0.35, genre: 'mal', texte: 'La négociation échoue : les éboueurs cessent le travail', effet: { evt: 'greve', mois: 1 } } },
    { nom: 'Refuser', dit: 'rien à payer, mais la grève est probable', gout: 'agressivite', effet: {}, rebond: { dans: 1, chance: 0.7, genre: 'mal', texte: 'Les éboueurs entraînent toute la ville dans la grève', effet: { evt: 'greve', mois: 2 } } }] },
  tournage: { icone: '🎬', titre: 'Un film veut se tourner chez vous', texte: 'L’équipe bloquerait le centre-ville pendant des semaines. Mais quelle publicité !', ou: partout, si: (i) => i.pop > 2500, reponses: [
    { nom: 'Dérouler le tapis rouge', dit: 'bonheur −2 pendant 4 mois ; si le film marche, les touristes affluent pendant 3 ans', gout: 'commerce', effet: { duree: 4, bonus: { bonheur: -2 } }, rebond: { dans: 14, chance: 0.65, genre: 'bon', texte: 'Le film est un triomphe : tout le monde veut voir votre ville !', effet: { duree: 36, bonus: { tourisme: 0.2 } } } },
    { nom: 'Faire payer le tournage', dit: '+5 000 €, et bonheur −2 pendant 4 mois', gout: 'economie', effet: { argent: 5000, duree: 4, bonus: { bonheur: -2 } } },
    { nom: 'Refuser', dit: 'le centre-ville reste calme', effet: {} }] },
  refugies: { icone: '⛵', titre: 'Des familles arrivent par la mer', texte: 'Une tempête a détruit leur village. Quatre cents personnes demandent un toit.', ou: partout, si: (i) => i.pop > 2000, reponses: [
    { nom: 'Les accueillir', dit: '400 habitants de plus, −3 000 €, relations +6 avec toutes les îles', gout: 'prudence', effet: { argent: -3000, pop: 400, relations: 6 }, rebond: { dans: 30, chance: 0.6, genre: 'bon', texte: 'Les familles accueillies ont ouvert des ateliers et des restaurants', effet: { duree: 60, bonus: { commerce: 0.1, tourisme: 0.05 } } } },
    { nom: 'Envoyer de l’argent', dit: '−5 000 €, relations +3', gout: 'commerce', effet: { argent: -5000, relations: 3 } },
    { nom: 'Fermer le port', dit: 'rien à payer, mais relations −8 avec toutes les îles', gout: 'agressivite', effet: { relations: -8 } }] },
  startup: { icone: '💡', titre: 'Trois étudiants ont une idée folle', texte: 'Ils cherchent 6 000 € pour monter leur laboratoire au campus. Tout peut rater.', ou: de('campus'), reponses: [
    { nom: 'Investir', dit: '−6 000 € ; une chance sur deux d’un grand succès', gout: 'science', effet: { argent: -6000 }, rebond: { dans: 18, chance: 0.5, genre: 'bon', texte: 'Le laboratoire des trois étudiants devient célèbre : la recherche s’accélère', sinon: 'Le laboratoire des trois étudiants ferme : l’idée ne marchait pas', effet: { duree: 120, mensuel: 250, bonus: { recherche: 0.25 } } } },
    { nom: 'Prêter un local', dit: 'un peu de recherche en plus pendant 3 ans', gout: 'science', effet: { duree: 36, mensuel: -60, bonus: { recherche: 0.06 } } },
    { nom: 'Refuser', dit: 'ils tenteront leur chance ailleurs', effet: {} }] },
  hypermarche: { icone: '🛒', titre: 'Une chaîne de grands magasins frappe à la porte', texte: 'Des prix bas et des recettes pour la ville. Les petits commerçants, eux, tremblent.', ou: de('commerce'), reponses: [
    { nom: 'Accepter', dit: '+400 € par mois et 200 emplois pendant 10 ans, mais bonheur −2 et plus de camions', gout: 'economie', effet: { duree: 120, mensuel: 400, bonus: { bonheur: -2 }, q: { emplois: 200, trafic: 1.5 } } },
    { nom: 'Aider les petits commerces', dit: '−200 € par mois pendant 5 ans, bonheur +2 et une rue plus belle', gout: 'prudence', effet: { duree: 60, mensuel: -200, bonus: { bonheur: 2 }, q: { attrait: 5, prestige: 0.5 } } },
    { nom: 'Refuser', dit: 'rien ne change', effet: {} }] },
  fermeture: { icone: '🔩', titre: 'Votre plus vieille usine va fermer', texte: 'Trois cents ouvriers perdraient leur travail. Le patron demande de l’aide.', ou: (i) => de('industrie')(i).filter(() => i.pop > 4000), reponses: [
    { nom: 'La sauver', dit: '−8 000 € ; une chance sur trois qu’elle ferme quand même', gout: 'economie', effet: { argent: -8000 }, rebond: { dans: 12, chance: 0.33, genre: 'mal', texte: 'Malgré votre aide, la vieille usine ferme ses portes', effet: { duree: 48, q: { emplois: -300 } } } },
    { nom: 'Former les ouvriers', dit: '−4 000 €, 300 emplois en moins pendant 2 ans, puis de la recherche en plus', gout: 'science', effet: { argent: -4000, duree: 24, q: { emplois: -300 } }, rebond: { dans: 24, chance: 1, genre: 'bon', texte: 'Les anciens ouvriers sont devenus techniciens', effet: { duree: 96, bonus: { recherche: 0.08, production: 0.05 } } } },
    { nom: 'La laisser fermer', dit: 'rien à payer, 300 emplois en moins pendant 6 ans', gout: 'agressivite', effet: { duree: 72, q: { emplois: -300 } } }] },
  croisieres: { icone: '🛳️', titre: 'Un géant des croisières veut votre port', texte: 'Des milliers de visiteurs chaque été, et des bateaux qui fument à quai.', ou: de('port'), reponses: [
    { nom: 'Accepter', dit: 'tourisme +25 % et 300 € par mois pendant 8 ans, mais fumée au port et bonheur −1', gout: 'commerce', effet: { duree: 96, mensuel: 300, bonus: { tourisme: 0.25, bonheur: -1 }, q: { pollution: 1.5, bruit: 1 }, co2: 5 } },
    { nom: 'Seulement les bateaux propres', dit: 'tourisme +10 % pendant 8 ans', gout: 'prudence', effet: { duree: 96, bonus: { tourisme: 0.1 } } },
    { nom: 'Refuser', dit: 'le port reste tranquille', effet: {} }] },
  vieille_tour: { icone: '🏰', titre: 'Une vieille tour menace de s’écrouler', texte: 'Elle a vu naître la ville. La réparer coûte cher ; la raser libérerait une belle place.', ou: partout, si: (i) => i.pop > 5000, reponses: [
    { nom: 'La restaurer', dit: '−10 000 €, tourisme +8 % et bonheur +1 pendant 15 ans', gout: 'commerce', effet: { argent: -10000, duree: 180, bonus: { tourisme: 0.08, bonheur: 1 } } },
    { nom: 'La raser', dit: '−1 000 €, bonheur −3 pendant 2 ans', gout: 'expansion', effet: { argent: -1000, duree: 24, bonus: { bonheur: -3 } } },
    { nom: 'Attendre', dit: 'rien à payer… pour l’instant', effet: {}, rebond: { dans: 10, chance: 0.6, genre: 'mal', texte: 'La vieille tour s’est écroulée dans la nuit : des blessés, et la colère', effet: { argent: -4000, duree: 24, bonus: { bonheur: -4 } } } }] },
};
const quartier = (ile, c) => ile.quartiers.find(q => q.c === c);
/** L'effet d'une suite en cours. */
const effetDe = (s) => { const R = CHOIX[s.id]?.reponses[s.r]; return (s.rebond ? R?.rebond?.effet : R?.effet) || {}; };
export const actives = (ile) => (ile.suites || []).map(s => ({ ...s, icone: CHOIX[s.id].icone, nom: CHOIX[s.id].titre, reponse: CHOIX[s.id].reponses[s.r].nom, texte: s.rebond ? CHOIX[s.id].reponses[s.r].rebond.texte : CHOIX[s.id].reponses[s.r].dit, effet: effetDe(s) }));

// ── Ce que lit calculer() ────────────────────────────────────
export function ajouterBonus(ile, bonus) { for (const s of ile.suites || []) for (const [k, x] of Object.entries(effetDe(s).bonus || {})) bonus[k] = (bonus[k] || 0) + x; }
/** Ce que rapportent (ou coûtent) chaque mois les choix passés. */
export const mensuel = (ile) => (ile.suites || []).reduce((s, x) => s + (effetDe(x).mensuel || 0), 0);
export const co2 = (ile) => (ile.suites || []).reduce((s, x) => s + (effetDe(x).co2 || 0), 0);
/** Les valeurs v du quartier q : ce que ses suites y changent. */
export function ajuster(v, q, ile) {
  for (const s of ile.suites || []) if (s.c === q.c) for (const [k, x] of Object.entries(effetDe(s).q || {})) {
    if (typeof v[k] === 'number') v[k] = Math.max(0, v[k] + x); else { const o = v.voisinage[k] || [0, 0]; v.voisinage[k] = [k === 'nature' ? Math.max(0, o[0] + x) : o[0] + x, Math.max(o[1], 2)]; }
  }
}

// ── Le mois ──────────────────────────────────────────────────
function appliquer(m, ile, id, r, c, rebond) {
  const R = CHOIX[id].reponses[r], E = (rebond ? R.rebond.effet : R.effet) || {};
  ile.tresor += E.argent || 0; if (E.pop) ile.pop += E.pop; if (E.evt) { ile.evts[E.evt] = E.mois; if (E.evt === 'greve') m.evenements.push({ type: 'greve', ile: ile.id }); }
  if (E.relations) for (const i of m.iles) if (i !== ile) modRel(m, ile.id, i.id, E.relations);
  if (E.duree) (ile.suites ??= []).push({ id, r, c, fin: m.mois + E.duree, ...(rebond && { rebond: true }) });
}
/** Répond à la carte ouverte par la réponse r. '' ou la raison. */
export function choisir(m, ile, r) {
  const X = ile.choix, R = X && CHOIX[X.id].reponses[r]; if (!R) return 'Aucun choix en attente'; if ((R.effet.argent || 0) < 0 && ile.tresor < -R.effet.argent) return 'Pas assez d’argent';
  appliquer(m, ile, X.id, r, X.c); if (R.rebond) (ile.rebonds ??= []).push({ id: X.id, r, c: X.c, mois: m.mois + R.rebond.dans }); delete ile.choix; ile.prochainChoix = m.mois + RYTHME.pause; return '';
}
export function mois(m, ile) {
  const A = () => alea(m.aleaChoix ??= { alea: m.alea }), moi = ile.id === m.joueur, dire = (t, g) => noter(m, t, g, ile.id);
  if (ile.suites) { ile.suites = ile.suites.filter(s => s.fin > m.mois && quartier(ile, s.c)); if (!ile.suites.length) delete ile.suites; }
  const F = mensuel(ile); ile.finances.choix = F; ile.tresor += F;
  for (const b of (ile.rebonds || []).filter(b => b.mois <= m.mois)) {
    const R = CHOIX[b.id].reponses[b.r].rebond; if (!quartier(ile, b.c)) continue;
    if (A() < R.chance) { appliquer(m, ile, b.id, b.r, b.c, true); if (moi) dire(`${CHOIX[b.id].icone} ${R.texte}`, R.genre); } else if (R.sinon && moi) dire(`${CHOIX[b.id].icone} ${R.sinon}`, 'info');
  }
  if (ile.rebonds) { ile.rebonds = ile.rebonds.filter(b => b.mois > m.mois); if (!ile.rebonds.length) delete ile.rebonds; }
  if (ile.choix) {
    if (m.mois < ile.choix.fin && quartier(ile, ile.choix.c)) return;
    const X = CHOIX[ile.choix.id]; if (!quartier(ile, ile.choix.c)) { delete ile.choix; return; } dire(`${X.icone} Sans réponse de votre part : « ${X.reponses.at(-1).nom} »`, 'info'); choisir(m, ile, X.reponses.length - 1); return;
  }
  if (m.mois < (ile.prochainChoix ??= m.mois + RYTHME.premier + ile.id % 5) || ile.pop < 1500) return;
  const vus = (ile.choixVus ??= []), L = Object.entries(CHOIX).filter(([id, X]) => !vus.includes(id) && (!X.si || X.si(ile)) && X.ou(ile).length); if (!L.length) { ile.choixVus = vus.slice(-3); ile.prochainChoix = m.mois + 6; return; }
  const [id, X] = L[Math.floor(A() * L.length)], O = X.ou(ile); vus.push(id); ile.choix = { id, c: O[Math.floor(A() * O.length)].c, fin: m.mois + RYTHME.reponse };
  if (!ile.ia) { m.evenements.push({ type: 'choix', ile: ile.id }); return dire(`${X.icone} ${X.titre} : à vous de décider (onglet Habitants)`, 'info'); }
  const G = genes(m, ile), l = X.reponses.map((R, r) => ({ r, n: (G[R.gout] ?? 0.35) + A() * 0.3 - ((R.effet.argent || 0) < 0 && ile.tresor < 15000 ? 1 : 0) })).sort((a, b) => b.n - a.n); if (l.every(({ r }) => choisir(m, ile, r))) delete ile.choix;
}
/** Où se joue la carte ouverte, en clair. */
export const lieu = (ile) => (ile.choix ? TYPES[quartier(ile, ile.choix.c)?.type]?.nom : '');

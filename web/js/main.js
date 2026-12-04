// Royaumes des Rives : démarrage, écran d'accueil (réglage de la carte avec aperçu 3D), boucle des tours.
import { api } from './api.js';
import { renderer, cam, viser, surTap, surClicDroit, posCase, chaqueImage, scene, voisins, qualite, reglerQualite, NIVEAUX_QUALITE, solA, caseA } from '../graphismes/rendu/scene.js';
import * as plateau from '../graphismes/rendu/plateau.js';
import { initMonde, synchroniser, jouerMois, selectionnerArmee } from '../graphismes/rendu/monde.js';
import { majVie } from '../graphismes/rendu/vie.js';
import { majQuartiers } from '../graphismes/rendu/quartiers.js';
import { selectionnerFort } from '../graphismes/rendu/forts.js';
import { majBrouillard, jouerMoisBrouillard } from '../graphismes/rendu/brouillard.js';
import { majMarine, jouerMoisMarine } from '../graphismes/rendu/marine.js';
import { majEspions, jouerMoisEspions } from '../graphismes/rendu/espions.js';
import { appliquerMeteo } from '../graphismes/rendu/meteo.js';
import { majChroniques } from '../graphismes/rendu/chroniques.js';
import { majRoutes, effacerRoutes, niveauRoutes } from '../graphismes/rendu/routes.js';
import { toutEffacer, effet } from '../graphismes/rendu/etiquettes.js';
import * as ui from './ui.js';
import { installerStylet } from './stylet.js';
import * as roulette from './roulette.js'; // la roulette de commandes (comme web_cao) // stylet et doigt : paume ignorée, appui long, bouton latéral (comme web_cao)
import { suivreArmees } from './bivouacs.js'; // armées au repos (la nuit, ou campées hors des villes) : le bivouac de web_engine 2.12

const $ = s => document.querySelector(s);
const J = { R: null, carte: null, etat: null, info: null, mode: null, occupe: false, versionCarte: -1 };
window.__jeu = J; // pour les bancs d'essai

chaqueImage(plateau.animer);

// ------------------------------------------------------------------ accueil
const CHAMPS = ['forme', 'taille', 'graine', 'oceans', 'forets', 'lacs', 'rivieres', 'montagnes', 'mines', 'rivaux', 'attitude', 'difficulte', 'brigands', 'capitale'];
// le questionnaire de la nouvelle partie : ❶ la carte (aléatoire ou France en archipel), ❷ ses réglages ou la ville du joueur, ❸ les voisins
const Q = { etape: 0, carte: 'aleatoire', ville: 'Paris' };
function montrerEtape(n) {
  Q.etape = n;
  document.querySelectorAll('#accueil-panneau .etape').forEach(el => { el.hidden = +el.dataset.etape !== n; });
  $('#q-aleatoire').hidden = Q.carte !== 'aleatoire'; $('#q-france').hidden = Q.carte !== 'france';
  $('#r-capitale').hidden = Q.carte === 'france'; // (la capitale porte le nom de la ville choisie)
  $('#q-prec').hidden = n === 0; $('#q-suiv').hidden = n === 2; $('#btn-fonder').hidden = n !== 2;
}
function choisir(liste, cle, valeur) {
  Q[cle] = valeur;
  document.querySelectorAll(liste + ' .choix').forEach(b => b.classList.toggle('on', b.dataset[cle] === valeur));
}
function lireOptions() {
  const v = id => $('#o_' + id).value;
  const o = {
    forme: Q.carte === 'france' ? 'france' : v('forme'), ville: Q.ville, taille: v('taille'), graine: parseInt(v('graine')) || 1, oceans: +v('oceans'), forets: +v('forets'), lacs: +v('lacs'), rivieres: +v('rivieres'),
    montagnes: +v('montagnes'), mines: +v('mines'), rivaux: +v('rivaux'), attitude: v('attitude'), difficulte: +v('difficulte'), brigands: v('brigands') === '1', capitale: v('capitale').trim() || 'Valdor',
  };
  $('#d_forme').textContent = $('#o_forme').selectedOptions[0]?.dataset.d || '';
  $('#v_oceans').textContent = o.oceans + ' %'; $('#v_forets').textContent = o.forets + ' %'; $('#v_lacs').textContent = o.lacs; $('#v_rivieres').textContent = o.rivieres;
  $('#v_montagnes').textContent = o.montagnes + ' %'; $('#v_mines').textContent = ['', 'Pauvre', 'Normale', 'Riche'][o.mines]; $('#v_rivaux').textContent = o.rivaux;
  try { localStorage.setItem('royaumes-options', JSON.stringify({ ...o, forme: v('forme'), carte: Q.carte })); } catch { /* stockage indisponible */ }
  return o;
}
let minuterie = null, demande = 0;
async function apercu() {
  const n = ++demande, c = await api.apercu(lireOptions());
  if (n !== demande || !c || c.ok === false) return;
  J.carte = c;
  const ex = { cases: { proprio: new Array(c.l * c.h).fill(-1), arbres: c.arbres, foret: c.foret, bois: [] }, batiments: [], royaumes: [], saison: 2, meteo: { neige_sol: 0 } };
  plateau.construire(c, ex); // avec son état : le décor n'est bâti qu'une fois
  effacerRoutes();
  toutEffacer();
  majBrouillard(null); majMarine(null); majEspions(null);
  plateau.majSaison(2, 0);
  cadrer(c);
  cam.cible = Math.min(95, Math.max(cam.l, cam.h)); // l'aperçu montre toute la carte : la forme se reconnaît d'un coup d'œil
  cam.auto = true;
}
function cadrer(c) {
  cam.l = Math.sqrt(3) * c.l; cam.h = 1.5 * c.h;
  cam.x = cam.l / 2; cam.z = cam.h / 2;
  cam.cible = Math.max(cam.l, cam.h) * 0.72;
}
function accueil(montrer) {
  $('#accueil').hidden = !montrer;
  for (const id of ['#haut', '#bas', '#fin-tour']) $(id).hidden = montrer;
}

// ------------------------------------------------------------------ partie
async function chargerCarte(etat) {
  const c = await api.carte();
  J.carte = c;
  J.versionCarte = c.version;
  plateau.construire(c, etat); // avec l'état : le majEtat() d'appliquer() ne rebâtit pas le décor
  effacerRoutes();
  cadrer(c);
}
function appliquer(etat, rapport) {
  J.etat = etat;
  plateau.majEtat(etat);
  plateau.majSaison(etat.saison, etat.meteo.neige_sol);
  synchroniser(etat); suivreArmees(etat);
  majBrouillard(etat); majMarine(etat); majEspions(etat, rapport);
  niveauRoutes(etat.joueur?.routes?.niveau || 1);
  majRoutes(etat.routes);
  majVie(etat, rapport);
  majQuartiers(etat);
  appliquerMeteo(etat.meteo, etat.saison);
  majChroniques(etat, rapport);  // incendies, épidémie, famine, feux d'artifice, bateaux, traces de bataille, couronnement, révolte, mariage, fuite des assiégés (après la météo : la famine vide les champs)
  ui.majHUD();
}
async function lancer() {
  $('#chargement').classList.remove('cache');
  $('#chargement-texte').textContent = 'Le royaume s\'éveille…';
  toutEffacer();
  const etat = await api.etat();
  if (!etat || etat.ok === false) { ui.annonce('Aucune partie en cours', 'guerre'); return; }
  await chargerCarte(etat);
  accueil(false);
  appliquer(etat);
  const cap = etat.villes.find(v => v.proprio === 0 && v.capitale) || etat.villes.find(v => v.proprio === 0);
  if (cap) { const p = posCase(cap.case); viser(p.x, p.z, 24); cam.lacet = 0; }
  $('#chargement').classList.add('cache');
  if (etat.tour === 3 && ![...etat.batiments, ...(etat.ameliorations || [])].some(b => b.proprio === 0 && !b.quartier && b.cle !== 'cabane')) {
    await ui.modale(`👑 Avril 1700 — ${cap ? cap.nom : ''}`, `<p>Votre hameau s'éveille au printemps. Chaque <b>tour dure un mois</b> : donnez vos ordres, puis touchez <b>« Fin du mois »</b>.</p>
      <p>🏗️ <b>Construisez</b> bûcherons, pêcheurs, carrières, et des fermes sans tarder : le blé se récolte l'été et l'automne, rien ne pousse l'hiver, et le froid demande du bois de chauffage.</p>
      <p>🌦️ <b>Le temps compte</b> : neige et boue ralentissent les armées, la pluie mouille la poudre, la canicule brûle les récoltes. Touchez la météo pour les prévisions.</p>
      <p>🤝 Commercez, alliez-vous… ou faites la guerre. De 1700 à 1850, les découvertes changent vos bâtiments et vos armées.</p>
      <p class="mini">Glisser = déplacer · pincer = zoom · deux doigts = tourner · toucher une case pour l'inspecter.</p>`, [{ l: 'C\'est parti !', v: true }]);
  }
  propositions();
  decisions();
  finDePartie();
}

async function cmd(c) {
  const r = await api.cmd(c);
  if (r && r.etat) appliquer(r.etat);
  return r || { ok: false, msg: 'Serveur injoignable' };
}

async function finTour() {
  if (J.occupe || !J.etat || J.etat.fin && !J.etat.sans_victoire) return;
  // un événement à choix attend : on le tranche avant de finir le mois (sinon le moteur prendrait la dernière option)
  if (J.etat.choix?.length) { await decisions(); return; }
  J.occupe = true;
  annulerMode();
  ui.fermerFeuille();
  const bouton = $('#fin-tour');
  bouton.disabled = true; bouton.classList.add('anime');
  try {
    const r = await api.finTour();
    if (!r || !r.ok) { ui.annonce('❌ ' + (r?.msg || 'Erreur du serveur'), 'guerre'); return; }
    jouerMoisBrouillard(r.rapport); jouerMoisMarine(r.rapport, r.etat); jouerMoisEspions(r.rapport, r.etat);
    await jouerMois(r.rapport, r.etat);
    if (r.etat.version_carte !== J.versionCarte) await chargerCarte(r.etat);
    appliquer(r.etat, r.rapport);
    for (const c of r.rapport.termines || []) { const p = posCase(c); effet(p.x, plateau.dessus(c) + 0.8, p.z, '🔨', 1400); }
    for (const ev of r.rapport.evenements.slice(0, 3)) ui.annonce(ev.texte, ev.genre);
    ui.recap(r.rapport, r.etat);
    propositions();
    decisions();
    finDePartie();
  } finally {
    J.occupe = false;
    bouton.disabled = false; bouton.classList.remove('anime');
  }
}

async function propositions() {
  if (J.etat.fin && !J.etat.sans_victoire) return;
  // un refus peut amener une contre-proposition : on la présente à son tour
  const vues = new Set();
  let p;
  while ((p = (J.etat.propositions || []).find(x => !vues.has(x.id)))) {
    vues.add(p.id);
    const qui = p.de > 0 ? J.etat.royaumes.find(r => r.id === p.de) : null;
    const titre = p.manche ? '↩️ Contre-proposition' : { echange: '⚖️ Proposition commerciale', alliance: '🤝 Proposition d\'alliance', paix: '🕊️ Proposition de paix', tribut: '💰 Ultimatum', marchand: '🧳 Un colporteur', aide: '🆘 Un allié appelle à l\'aide' }[p.genre] || 'Proposition';
    const oui = await ui.modale(titre, `<p>${qui ? `<span class="pastille" style="--c:${qui.couleur}"></span>` : ''}${p.texte.replace(/[<>]/g, '')}</p>`, [
      { l: p.genre === 'tribut' ? 'Payer' : p.genre === 'aide' ? '⚔️ Entrer en guerre' : 'Accepter', c: 'vert', v: true },
      { l: p.genre === 'tribut' ? 'Refuser' : 'Décliner', c: p.genre === 'tribut' ? 'rouge' : 'b2', v: false },
    ]);
    if (!(J.etat.propositions || []).some(x => x.id === p.id)) continue; // déjà réglée depuis le panneau Diplomatie
    const r = await cmd({ action: 'repondre', proposition: p.id, accepte: oui });
    if (r.msg) ui.annonce(r.msg, r.ok ? 'bon' : 'guerre');
  }
}
// les événements à choix : la carte reste à l'écran tant que le joueur n'a pas choisi
let enDecision = false;
async function decisions() {
  if (enDecision) return;
  enDecision = true;
  try {
    for (const c of (J.etat?.choix || []).slice()) {
      const option = await ui.carteChoix(c);
      const r = await cmd({ action: 'choisir', evenement: c.id, option });
      ui.annonce(r.ok ? r.msg : '❌ ' + r.msg, r.ok ? 'bon' : 'guerre');
    }
  } finally { enDecision = false; }
}
async function finDePartie() {
  const f = J.etat.fin;
  if (!f || J.etat.sans_victoire) return;
  const suite = await ui.modale(f.victoire ? `🏆 ${f.titre}` : `💀 ${f.titre}`, `<p>${f.texte}</p><p class="mini">${J.etat.date} · ${J.etat.joueur.pop} habitants</p>`,
    f.victoire ? [{ l: 'Continuer à jouer', c: 'b2', v: 'continuer' }, { l: 'Nouvelle partie', v: 'nouvelle' }] : [{ l: 'Nouvelle partie', v: 'nouvelle' }]);
  if (suite === 'continuer') await cmd({ action: 'continuer' });
  else retourAccueil();
}

// ------------------------------------------------------------------ modes (construire, déplacer)
async function modeConstruire(cle) {
  const b = J.R.batiments.find(x => x.cle === cle), j = J.etat.joueur;
  if (b.niveau > j.niveau_capitale) return ui.annonce(`🔒 Il faut une capitale au rang ${J.R.niveaux.find(n => n.niveau === b.niveau).nom}`, 'guerre');
  if (b.tech && !j.techs.includes(b.tech)) return ui.annonce(`🔒 Il faut découvrir « ${J.R.techs.find(t => t.cle === b.tech).nom} »`, 'guerre');
  const r = await api.cmd({ action: 'cases_valides', cle });
  if (r.ok) r.cases = r.cases.filter(c => J.etat.explore?.[c]); // brouillard : rien sur une terre inconnue
  if (!r.ok || !r.cases.length) return ui.annonce(`Aucun emplacement possible pour ${b.nom}`, 'guerre');
  ui.fermerFeuille();
  J.mode = { genre: 'construire', cle, cases: new Set(r.cases) };
  plateau.surbrillance(r.cases);
  $('#texte-mode').textContent = `${b.icone} ${b.nom} — touchez une case en surbrillance`;
  $('#bandeau-mode').style.display = 'flex';
  document.body.classList.add('mode');
}
function entrerMode(mode, texte, caseSel, cases = []) {
  ui.fermerFeuille();
  J.mode = mode;
  plateau.surbrillance(cases, mode.couleur);
  plateau.selection(caseSel, 0xffd34d);
  $('#texte-mode').textContent = texte;
  $('#bandeau-mode').style.display = 'flex';
  document.body.classList.add('mode');
}
const EAU = i => J.carte.terrain[i] < 3;
function modeDeplacer(id) {
  const a = J.etat.armees.find(x => x.id === id);
  if (a) entrerMode({ genre: 'deplacer', armee: id }, `🚩 Touchez une destination à terre (${a.effectif} soldats)`, a.case);
}
// la flotte : les cases d'eau reliées à la sienne, jusqu'à 14 cases (au-delà, le moteur juge quand même)
function modeFlotte(id) {
  const f = J.etat.flottes.find(x => x.id === id);
  if (!f) return;
  const vu = new Map([[f.case, 0]]), file = [f.case];
  while (file.length) {
    const c = file.shift(), d = vu.get(c);
    if (d < 14) for (const n of voisins(c)) if (EAU(n) && !vu.has(n)) { vu.set(n, d + 1); file.push(n); }
  }
  vu.delete(f.case);
  entrerMode({ genre: 'flotte', flotte: id, couleur: 0xd9f7ff }, '🧭 Touchez une case de mer', f.case, [...vu.keys()]);
}
function modeDebarquer(id) {
  const f = J.etat.flottes.find(x => x.id === id);
  if (!f) return;
  const cases = voisins(f.case).filter(c => J.carte.terrain[c] >= 3 && J.carte.terrain[c] !== 6);
  if (!cases.length) return ui.annonce('❌ Aucune terre où débarquer à côté de la flotte : approchez-la de la côte', 'guerre');
  entrerMode({ genre: 'debarquer', flotte: id, cases: new Set(cases) }, '⚓ Touchez la côte où débarquer', f.case, cases);
}
function modeEspion(id) {
  const x = J.etat.espions.find(k => k.id === id);
  if (x) entrerMode({ genre: 'espion', espion: id }, '🕵️ Touchez la destination de l\'espion', x.case);
}
function annulerMode() {
  J.mode = null;
  plateau.surbrillance([]);
  $('#bandeau-mode').style.display = 'none';
  document.body.classList.remove('mode');
}
/** Les cases qu'une de nos armées peut atteindre ce mois-ci (serveur : routes, terrain, biomes et météo comptés), en bleu clair. */
function montrerPortee(id) {
  if (J.mode) return;
  plateau.surbrillance(J.etat.armees.find(a => a.id === id && a.proprio === 0)?.portee || [], 0x8fd0ff);
}
function choisirArmee(id) {
  const a = J.etat.armees.find(x => x.id === id);
  if (!a) return;
  selectionnerArmee(id); J.armeeSel = id; montrerPortee(id);
  plateau.selection(a.case, 0xffd34d);
  plateau.trace(a.chemin);
  ui.ouvrirFeuille('⚔️ Armée', () => ui.vueArmee(id));
}
function choisirFlotte(id) {
  const f = J.etat.flottes.find(x => x.id === id);
  if (!f) return;
  selectionnerArmee(null); J.armeeSel = null;
  plateau.selection(f.case, 0xffd34d);
  plateau.trace(f.chemin);
  ui.ouvrirFeuille('⛵ Flotte', () => ui.vueFlotte(id));
}
function choisirEspion(id) {
  const x = J.etat.espions.find(k => k.id === id);
  if (!x) return;
  selectionnerArmee(null); J.armeeSel = null;
  plateau.selection(x.case, 0xffd34d);
  plateau.trace(x.chemin);
  ui.ouvrirFeuille('🕵️ Espion', () => ui.vueEspion(id));
}
function viserCase(i) { const p = posCase(i); viser(p.x, p.z); }
function inspecter(i) {
  annulerMode();
  // notre armée sur la case est sélectionnée : un clic droit ailleurs l'y envoie
  J.armeeSel = J.etat.armees.find(a => a.case === i && a.proprio === 0)?.id ?? null;
  selectionnerArmee(J.armeeSel); montrerPortee(J.armeeSel);
  plateau.trace([]);
  plateau.selection(i);
  viserCase(i);
  selectionnerFort(J.etat.forts?.find(f => f.case === i && f.proprio === 0)?.id); // anneau de vision de notre fort
  ui.ouvrirFeuille(ui.titreCase(i), () => ui.vueCase(i));
}

// l'ordre de marche d'une armée vers la case i (mode « destination » ou clic droit)
async function marcher(armee, i) {
  if (EAU(i)) return { ok: false, msg: 'Une armée ne marche pas sur l\'eau : embarquez-la sur des flûtes (⛵ dans la fiche de l\'armée, à côté d\'une flotte)' };
  const c = { action: 'deplacer', armee, case: i };
  let r = await cmdMarche(c);
  if (!r.ok && r.confirmer) {
    const oui = await ui.modale('⚔️ Déclarer la guerre ?', `<p>${r.confirmer}</p>`, [{ l: 'Attaquer', c: 'rouge', v: true }, { l: 'Annuler', c: 'b2', v: false }]);
    if (!oui) return { ok: false, msg: 'Ordre annulé' };
    r = await cmdMarche({ ...c, confirme: true });
  }
  return r;
}
// l'armée marche tout de suite (dans la limite de ses points du mois) : on joue sa marche avant le nouvel état
async function cmdMarche(c) {
  const r = await api.cmd(c);
  if (r?.mouvements?.length) {
    const m = { mouvements: r.mouvements, combats: r.combats || [] }, duree = 350 * Math.max(...r.mouvements.map(x => x.trajet.length - 1));
    J.occupe = true;
    try { jouerMoisBrouillard(m, duree); await jouerMois(m, r.etat, duree); } finally { J.occupe = false; }
  }
  if (r?.etat) appliquer(r.etat);
  return r || { ok: false, msg: 'Serveur injoignable' };
}
// clic droit : l'armée sélectionnée (ou celle du mode « destination ») marche vers la case
const armeeChoisie = () => { const id = J.mode?.genre === 'deplacer' ? J.mode.armee : J.armeeSel; return id != null && J.etat?.armees.some(a => a.id === id && a.proprio === 0) ? id : null; };
// appui long et bouton latéral du stylet (stylet.js) : la roulette de la case sous la pointe
installerStylet((x, y) => { const s = solA(x, y), i = s ? caseA(s.x, s.z) : -1; if (i >= 0) ouvrirRoulette(i, x, y); });
// clic droit : avec une armée choisie, elle y marche ; sinon, la roulette (comme web_cao)
surClicDroit((i, e) => armeeChoisie() != null ? clicDroit(i) : ouvrirRoulette(i, e.clientX, e.clientY));

/** La roulette de la case i, ouverte en (x, y) : ce que l'on peut y faire (armée, construction, terres, fiche). */
async function ouvrirRoulette(i, x, y) {
  if (!J.etat || J.occupe || J.etat.fin && !J.etat.sans_victoire) return;
  const E = J.etat, entrees = [], go = d => () => ui.agir(d);
  const sel = armeeChoisie(), selA = E.armees.find(a => a.id === sel);
  const ici = E.armees.find(a => a.case === i && a.proprio === 0 && !a.chemin.length) || E.armees.find(a => a.case === i && a.proprio === 0);
  let ctx = 'case';
  if (selA && selA.case !== i) { entrees.push({ ico: '🚶', nom: 'Marcher ici', fn: () => clicDroit(i) }); ctx = 'armée'; }
  if (ici) {
    ctx = 'armée';
    entrees.push({ ico: '🚩', nom: 'Destination', fn: () => modeDeplacer(ici.id) });
    const autres = E.armees.filter(a => a.proprio === 0 && a.id !== ici.id && a.case === i && !a.chemin.length);
    const ordres = [
      { ico: '📋', nom: 'Fiche de l\'armée', fn: () => choisirArmee(ici.id) },
      { ico: '✂️', nom: 'Diviser', fn: go({ a: 'diviser', v: ici.id }) },
      ...(ici.chemin.length ? [] : autres.map(a => ({ ico: '🤝', nom: `Fusionner (${a.effectif} soldats)`, fn: go({ a: 'fusionner', v: ici.id, f: a.id }) }))),
      { ico: '⛏️', nom: 'Se retrancher', fn: go({ a: 'retrancher', v: ici.id }), off: !!ici.retrancher_verrou, info: ici.retrancher_verrou || '' },
      { ico: '🏗️', nom: 'Construire un fort', fn: go({ a: 'fort', v: ici.id }), off: !!ici.fort_verrou || !ui.payable(J.R.forts.niveaux[0].cout), info: ici.fort_verrou || ui.coutCourt(J.R.forts.niveaux[0].cout) },
    ];
    if (ici.chemin.length) ordres.push({ ico: '✋', nom: 'Halte', fn: go({ a: 'halte', v: ici.id }) });
    entrees.push({ ico: '⚔️', nom: 'Armée', items: ordres });
  }
  // construction : un groupe par catégorie, avec ce qui peut se bâtir ici (le serveur en juge)
  const r = await api.cmd({ action: 'batiments_ici', case: i });
  if (r.ok && r.batiments.length) {
    if (ctx === 'case') ctx = 'construire';
    for (const c of J.R.categories) {
      const items = r.batiments.map(k => J.R.batiments.find(b => b.cle === k)).filter(b => b.cat === c.cle)
        .map(b => ({ ico: b.icone, nom: b.nom, info: ui.coutCourt(b.cout), off: !ui.payable(b.cout), fn: go({ a: 'ici', v: b.cle, c: i }) }));
      if (items.length) entrees.push({ ico: c.icone, nom: c.nom, items, cat: true });
    }
  }
  // terres libres au bord du royaume
  const j = E.joueur;
  if (E.cases.proprio[i] === -1 && J.carte.terrain[i] >= 3 && voisins(i).some(v => E.cases.proprio[v] === 0)) entrees.push({ ico: '🗺️', nom: `Acheter (${j.prix_terre} 🪙)`, fn: go({ a: 'acheter', c: i }), danger: false });
  const b = E.batiments.find(x => x.case === i && x.proprio === 0);
  if (b && (b.cle !== 'q_centre' || E.ameliorations?.some(x => x.case === i && x.proprio === 0))) entrees.push({ ico: '🔨', nom: 'Démolir', danger: true, fn: go({ a: 'demolir', c: i }) });
  entrees.push({ ico: '🔍', nom: 'Fiche', fn: () => inspecter(i) });
  entrees.push({ ico: '🎯', nom: 'Centrer', fn: () => viserCase(i) });
  // huit secteurs au plus : la fiche et le centrage restent, les catégories en trop cèdent la place
  while (entrees.length > 8 && entrees.some(e => e.cat)) entrees.splice(entrees.findLastIndex(e => e.cat), 1);
  const titre = ui.titreCase(i).replace(/<[^>]*>/g, '').replace(/^\S+\s/, '');
  roulette.ouvrir(x, y, { titre, ctx, entrees });
}
async function clicDroit(i) {
  if (!J.etat || J.occupe) return;
  const id = armeeChoisie();
  if (id == null) return;
  const r = await marcher(id, i);
  if (!r.ok) return ui.annonce('❌ ' + r.msg, 'guerre');
  ui.annonce(r.msg, 'bon'); if (J.mode) annulerMode();
  plateau.trace(r.chemin || [i]); plateau.selection(i, 0xffd34d);
  J.armeeSel = id; selectionnerArmee(id); // l'armée reste sélectionnée : on peut changer d'avis d'un autre clic droit
}
surTap(async i => {
  if (!J.etat || J.occupe) return;
  if (J.mode?.genre === 'construire') {
    if (!J.mode.cases.has(i)) return ui.annonce('❌ Impossible ici', 'guerre');
    const cle = J.mode.cle;
    const r = await cmd({ action: 'construire', cle, case: i });
    if (r.ok) { const p = posCase(i); effet(p.x, plateau.dessus(i) + 0.7, p.z, '🔨'); ui.annonce(r.msg, 'bon'); annulerMode(); }
    else ui.annonce('❌ ' + r.msg, 'guerre');
    return;
  }
  // un ordre de marche (armée, flotte, débarquement, espion) : le moteur vérifie, on montre la trace
  const fini = r => {
    if (r.ok) { ui.annonce(r.msg, 'bon'); annulerMode(); plateau.trace(r.chemin || [i]); plateau.selection(i, 0xffd34d); }
    else ui.annonce('❌ ' + r.msg, 'guerre');
    return r;
  };
  if (J.mode?.genre === 'deplacer') return fini(await marcher(J.mode.armee, i));
  if (J.mode?.genre === 'flotte') {
    if (!EAU(i)) return ui.annonce('❌ Une flotte navigue sur l\'eau : touchez une case de mer', 'guerre');
    return fini(await cmd({ action: 'deplacer_flotte', flotte: J.mode.flotte, case: i }));
  }
  if (J.mode?.genre === 'debarquer') {
    if (!J.mode.cases.has(i)) return ui.annonce('❌ Débarquez sur une case de terre voisine de la flotte (pas une montagne)', 'guerre');
    return fini(await cmd({ action: 'debarquer', flotte: J.mode.flotte, case: i }));
  }
  if (J.mode?.genre === 'espion') {
    if (EAU(i)) return ui.annonce('❌ Un espion voyage à pied : touchez une case de terre', 'guerre');
    return fini(await cmd({ action: 'deplacer_espion', espion: J.mode.espion, case: i }));
  }
  // notre armée sur la case est sélectionnée : un clic droit ailleurs l'y envoie
  J.armeeSel = J.etat.armees.find(a => a.case === i && a.proprio === 0)?.id ?? null;
  selectionnerArmee(J.armeeSel); montrerPortee(J.armeeSel);
  plateau.trace([]);
  plateau.selection(i);
  // une seule de vos unités, seule sur la case : sa fiche directement ; sinon la fiche de la case liste tout
  const o = ui.surCase(i), tout = [...o.armees, ...o.flottes, ...o.espions];
  if (tout.length === 1 && tout[0].proprio === 0 && !o.batiment && !o.fort && !o.siege) {
    if (o.armees.length) return choisirArmee(o.armees[0].id);
    if (o.flottes.length) return choisirFlotte(o.flottes[0].id);
    return choisirEspion(o.espions[0].id);
  }
  ui.ouvrirFeuille(ui.titreCase(i), () => ui.vueCase(i));
});

// ------------------------------------------------------------------ menu
async function menu(v) {
  if (v === 'diplomatie') return ui.panneau('diplomatie');
  if (v === 'sauver') {
    const nom = `partie-${J.etat.annee}-${String(J.etat.mois + 1).padStart(2, '0')}`;
    const r = await api.sauver(nom);
    ui.annonce(r.ok ? `💾 ${r.msg}` : '❌ ' + r.msg, r.ok ? 'bon' : 'guerre');
  }
  if (v === 'charger') {
    const l = (await api.sauvegardes()).liste || [];
    if (!l.length) return ui.annonce('Aucune sauvegarde', 'guerre');
    const nom = await ui.modale('📂 Charger une partie', '<p>Choisissez une sauvegarde :</p>', [...l.slice(-8).map(s => ({ l: `${s.nom} (${s.date})`, c: 'b2', v: s.nom })), { l: 'Annuler', v: null }]);
    if (!nom) return;
    const r = await api.charger(nom);
    if (r.ok) { ui.fermerFeuille(); await lancer(); } else ui.annonce('❌ ' + r.msg, 'guerre');
  }
  if (v === 'nouvelle') retourAccueil();
  if (v === 'qualite') { reglerQualite(NIVEAUX_QUALITE[(NIVEAUX_QUALITE.indexOf(qualite.niveau) + 1) % NIVEAUX_QUALITE.length]); ui.rafraichir(); }  // léger → normal → riche
  if (v === 'aide') ui.modale('❓ Comment jouer', `<p><b>Tour par tour</b> — un tour = un mois. Ordres pendant le mois, puis « Fin du mois » : chantiers, récoltes, marches et batailles se jouent.</p>
    <p><b>Saisons</b> — le blé pousse au printemps et se récolte l'été et l'automne ; rien l'hiver. Greniers et pêche aident à passer l'hiver ; le froid consomme du bois.</p>
    <p><b>Météo</b> — neige : armées ralenties de moitié ; pluie : boue et poudre mouillée ; canicule et sécheresse : mauvaises récoltes et incendies ; tempête : pas de pêche.</p>
    <p><b>Routes</b> — elles se tracent toutes seules entre vos bâtiments et vos villes. Dans 📊 Royaume, pavez-les puis faites-en des routes royales : production et marches plus rapides.</p>
    <p><b>Chaînes</b> — bois → planches ; blé → farine → pain ; minerai + bois (puis charbon) → fer → outils / fusils ; laine → drap.</p>
    <p><b>Époques</b> — 1700 Ancien Régime, 1750 Lumières, 1789 Révolution et Empire, 1816 Révolution industrielle : les technologies changent bâtiments et armées.</p>
    <p><b>Guerre</b> — recrutez à la caserne, au haras, à l'arsenal ; touchez une armée puis « Donner une destination ». Une armée qui ne bouge plus peut se retrancher ou bâtir un fort (redoute, fort bastionné, fort à batteries).</p>
    <p><b>Fortifications</b> — dans la fiche d'une ville : palissade, murailles, bastions à la Vauban, citadelle. Une ville fortifiée ne tombe pas d'une bataille : on l'assiège (murs usés, vivres épuisés, faubourgs pillés) jusqu'à la reddition ou l'assaut.</p>
    <p><b>Marine</b> — navires au Port : flûtes pour le commerce et le transport des armées (elles ne marchent pas sur l'eau), corvettes, frégates et vaisseaux pour la bataille et le blocus des ports ennemis.</p>
    <p><b>Espions</b> — recrutés à la Taverne : renseignement, vol de technologie ou sabotage dans les villes étrangères. L'Académie améliore leurs chances.</p>
    <p><b>Brouillard</b> — on ne voit que ce que voient vos villes, armées, navires et espions ; les terres jamais explorées restent inconnues.</p>
    <p><b>Événements</b> — tous les trois ou quatre mois, une affaire se présente : à vous de trancher.</p>`, [{ l: 'Compris', v: true }]);
  if (v === 'reseau') {
    const i = await api.info();
    ui.modale('📱 Jouer depuis un autre appareil', i.reseau?.length ? `<p>Sur le même Wi-Fi, ouvrez :</p>${i.reseau.map(a => `<p><b>${a}</b></p>`).join('')}<p class="mini">Le serveur affiche un code d'appairage à saisir la première fois.</p>` : '<p>Le jeu n\'est ouvert qu\'à cet ordinateur. Lancez <b>lancer-reseau.bat</b> (Windows) ou <b>./demarrer_WEB_ROYAUMES.sh --lan</b> pour y jouer depuis l\'iPad.</p>', [{ l: 'OK', v: true }]);
  }
}
function retourAccueil() {
  ui.fermerFeuille();
  annulerMode();
  J.etat = null;
  toutEffacer();
  accueil(true);
  $('#reprendre').hidden = true;
  apercu();
}

// ------------------------------------------------------------------ démarrage
async function demarrer() {
  try {
    [J.R, J.info] = await Promise.all([api.regles(), api.info()]);
  } catch (err) {
    $('#chargement-texte').textContent = 'Le serveur du jeu ne répond pas. Lancez-le avec demarrer_WEB_ROYAUMES (.sh ou .cmd).';
    return;
  }
  initMonde(J.R);
  ui.installerUI(J, { cmd, finTour, modeConstruire, modeDeplacer, modeFlotte, modeDebarquer, modeEspion, annulerMode, choisirArmee, choisirFlotte, choisirEspion, inspecter, viserCase, menu, centrer: id => { const a = J.etat.armees.find(x => x.id === id); if (a) { const p = posCase(a.case); viser(p.x, p.z); } }, surFermeture: () => { selectionnerFort(null); if (!J.mode) plateau.selection(null); } });
  try {
    const o = JSON.parse(localStorage.getItem('royaumes-options') || 'null');
    if (o) for (const k of CHAMPS) if (o[k] !== undefined && k !== 'graine') $('#o_' + k).value = typeof o[k] === 'boolean' ? (o[k] ? '1' : '0') : o[k];
    if (o?.carte === 'france') choisir('.choix-carte', 'carte', 'france');
    if (o?.ville && document.querySelector(`#o_villes [data-ville="${CSS.escape(o.ville)}"]`)) choisir('#o_villes', 'ville', o.ville);
  } catch { /* rien */ }
  document.querySelectorAll('.choix-carte .choix').forEach(b => { b.onclick = () => { choisir('.choix-carte', 'carte', b.dataset.carte); lireOptions(); apercu(); }; });
  document.querySelectorAll('#o_villes .choix').forEach(b => { b.onclick = () => { choisir('#o_villes', 'ville', b.dataset.ville); lireOptions(); }; });
  $('#q-suiv').onclick = () => montrerEtape(Math.min(2, Q.etape + 1));
  $('#q-prec').onclick = () => montrerEtape(Math.max(0, Q.etape - 1));
  montrerEtape(0);
  $('#o_graine').value = Math.floor(Math.random() * 99999);
  document.querySelectorAll('#accueil-panneau input, #accueil-panneau select').forEach(el => el.addEventListener('input', () => {
    lireOptions();
    if (!['o_rivaux', 'o_attitude', 'o_difficulte', 'o_brigands', 'o_capitale'].includes(el.id)) { clearTimeout(minuterie); minuterie = setTimeout(apercu, 250); }
  }));
  $('#de').onclick = () => { $('#o_graine').value = Math.floor(Math.random() * 99999); apercu(); };
  $('#btn-fonder').onclick = async () => {
    $('#btn-fonder').disabled = true;
    const r = await api.nouvelle(lireOptions());
    $('#btn-fonder').disabled = false;
    if (r.ok) lancer(); else ui.annonce('❌ ' + r.msg, 'guerre');
  };
  $('#btn-reprendre').onclick = () => lancer();
  $('#accueil-info').textContent = `Version ${J.info.version}. ${J.info.maj || ''}`;
  if (J.info.partie && !J.info.fin) $('#reprendre').hidden = false;
  accueil(true);
  await apercu();
  $('#chargement').classList.add('cache');
}
demarrer();

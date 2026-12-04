// Les bâtiments redessinés pour le moteur (../engine/Empire.js : 1700 à 1816, Gaule et Rome), servis aux jeux à la place de ceux de
// web_engine : même contrat que maillageBatiment — { mesh (groupe à l'échelle 0,1), anim (fumées, feu du phare), boites, rel } — avec
// leurs pièces animées et leurs fenêtres qui s'allument la nuit. Une clé inconnue du moteur est dessinée comme le logis de l'époque.
// rel : { toits, portes } relevés pendant le dessin du modèle (unités de 10 par case), pour le givre (ambiance.js) et les croix de
// l'épidémie (chroniques.js). (La vie des quartiers de web_engine, calée sur les autres relevés des anciens volumes, ne s'y accroche pas.)
import { refait } from './refaits.js';
import { makeRng } from '../engine/noise.js';
import { Geo, MODELS } from '../engine/models.js';
import { REFAITS, ruine } from '../engine/Empire.js';
import '../engine/Quartiers.js'; // (inscrit les quartiers « ${époque}_q_${id} » dans MODELS)

/** Dessine un modèle du moteur (fabrique() → m) en notant ce que son corps reçoit : m.rel = { toits: [{ x, y, z, w, d, h, ry }] (base du
 *  toit en y, w en travers, faîtage de longueur d selon z avant ry), portes: [{ x, z, ry, w, h }] (face tournée vers +z avant ry),
 *  panneaux: [[x, y, z]] (panneaux solaires) }, en unités de 10 par case. Le moteur ne note pas ces places : on écoute Geo le temps du
 *  dessin — roof() (toits à deux pans), les troncs de pyramide (croupes, haut des mansardes), les boîtes aux mesures d'une porte.
 *  Les toits coniques, plats ou en flèche ne sont pas relevés. */
export function releve(fabrique) {
  const { roof, add } = Geo.prototype, T = [], P = [], S = [], q = v => v * 10, droit = t => !t.rx && !t.rz && !t.q;
  Geo.prototype.roof = function (w, d, h, c, t = {}) { if (droit(t)) T.push({ g: this, x: q(t.x || 0), y: q(t.y || 0), z: q(t.z || 0), w: q(d), d: q(w), h: q(h), ry: (t.ry || 0) + Math.PI / 2 }); return roof.call(this, w, d, h, c, t); };
  Geo.prototype.add = function (geo, c, t = {}) {
    const a = geo.parameters;
    if (geo.type === 'CylinderGeometry' && a.radialSegments === 4 && t.sx && a.radiusTop >= 0.1 && a.radiusTop <= 0.5 && droit(t)) T.push({ g: this, x: q(t.x || 0), y: q(t.y || 0), z: q(t.z || 0), w: q(t.sz * Math.SQRT2), d: q(t.sx * Math.SQRT2 * (1 + a.radiusTop) / 2), h: q(a.height), ry: (t.ry || 0) + Math.PI / 2 });
    else if (geo.type === 'BoxGeometry' && typeof c === 'number') {
      if (a.depth <= 0.012 && a.width >= 0.025 && a.width <= 0.09 && a.height >= 0.05 && a.height <= 0.11 && (t.y || 0) < 0.08 && droit(t)) P.push({ g: this, x: q(t.x || 0), z: q(t.z || 0), ry: t.ry || 0, w: q(a.width), h: q(a.height) });
      else if ((c === 0x4f8ee8 || c === 0x1c2f8a) && t.rx) S.push([q(t.x || 0), q((t.y || 0) + 0.01), q(t.z || 0)]); // (le vitrage bleu d'un panneau incliné)
    } else if (geo.type === 'CylinderGeometry' && c === 0x1c2f8a && t.rx) S.push([q(t.x || 0), q((t.y || 0) + 0.02), q(t.z || 0)]); // (panneau hexagonal des plots)
    return add.call(this, geo, c, t);
  };
  let m; try { m = fabrique(); } finally { Geo.prototype.roof = roof; Geo.prototype.add = add; }
  const duCorps = L => L.filter(e => e.g === m.body).map(({ g, ...e }) => e), toits = duCorps(T);
  let portes = duCorps(P);
  if (!portes.length && toits.length) { // pas de porte reconnue : le milieu de la façade, au sol, sous le plus grand toit
    const t = toits.reduce((a, b) => (b.w * b.d > a.w * a.d ? b : a)), ry = t.ry - Math.PI / 2, r = t.w / 2 - 0.15;
    portes = [{ x: t.x + Math.sin(ry) * r, z: t.z + Math.cos(ry) * r, ry, w: 0.3, h: 0.55 }];
  }
  m.rel = { toits, portes, panneaux: S };
  return m;
}
/** Le haut du vitrage d'un modèle (la lanterne d'un phare), en unités de 10 par case. */
function lanterne(m) {
  const p = m.win.pos; let h = -1, x = 0, z = 0, n = 0;
  for (let i = 1; i < p.length; i += 3) h = Math.max(h, p[i]);
  for (let i = 1; i < p.length; i += 3) if (p[i] > h - 0.02) { x += p[i - 1]; z += p[i + 1]; n++; }
  return n ? [x / n * 10, (h - 0.035) * 10, z / n * 10] : null;
}

const ALIAS = { mine: 'mine_fer' }; // (la mine de web_engine n'a pas de minerai : celle de fer)
/** id : l'identifiant du bâtiment, qui fixe sa variante (quatre par type ; l'hôtel de ville suit son niveau). Une clé que l'époque ne connaît pas : son logis.
 *  Une clé « q_<quartier> » (q_centre, q_campus, q_port… : les id de QUARTIERS, ../engine/Quartiers.js) : le quartier entier du moteur
 *  à cette époque, qui occupe toute la case (le port a son quai vers +z). */
export function maillageBatiment(o) {
  const ep = REFAITS[o.epoque] ? o.epoque : 'ancien', T = REFAITS[ep], c = ALIAS[o.cle] || o.cle; // (époque inconnue : celle de 1700, comme web_engine)
  if (c.startsWith('q_')) return maillageQuartier(o, ep, c.slice(2));
  const cle = T[c] ? c : T.maison ? 'maison' : Object.keys(T)[0], R = T[cle];
  const v = o.cle === 'hotel' ? Math.max(0, (o.niveau || 1) - 1) : (o.id || 0) % 4, couleur = o.couleur || '#2f5fa8';
  const mesh = refait(`bat|${ep}|${cle}|${v}|${couleur}|${!!o.ruine}`, () => {
    const m = releve(() => R(makeRng(`${ep}_${cle}${v}`), v, couleur));
    if (cle === 'phare') m.feu = lanterne(m); // (avant la ruine, qui vide le vitrage)
    if (o.ruine) { ruine(m); m.rel.toits = []; m.feu = null; } // (une ruine n'a plus de toit ni de feu ; ses portes restent)
    return m;
  }, (o.id || 0) * 1.7);
  const m = mesh.userData.modele, anim = m.emitters.map(e => ({ type: 'fumee', pos: [e.x * 10, e.y * 10, e.z * 10], noire: e.type === 'dark' }));
  // le feu du phare (nuit.js, par monde.js) : le halo de la lanterne seulement — les faisceaux tournants sont déjà la pièce « feu » du modèle du moteur
  if (m.feu) anim.push({ type: 'phare', pos: m.feu, faisceau: false });
  return { mesh, anim, boites: [], rel: m.rel };
}

/** Le quartier `q` (id de QUARTIERS) à l'époque `ep` ; s'il n'existe pas encore à cette époque, le centre-ville. */
function maillageQuartier(o, ep, q) {
  const id = MODELS[`${ep}_q_${q}`] ? `${ep}_q_${q}` : `${ep}_q_centre`, v = (o.id || 0) % 4;
  const mesh = refait(`q|${id}|${v}`, () => releve(() => MODELS[id](makeRng(`${id}${v}`))), (o.id || 0) * 1.7);
  const m = mesh.userData.modele, anim = m.emitters.map(e => ({ type: 'fumee', pos: [e.x * 10, e.y * 10, e.z * 10], noire: e.type === 'dark' }));
  return { mesh, anim, boites: [], rel: m.rel };
}

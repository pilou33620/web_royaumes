// ─────────────────────────────────────────────────────────────
//  Liaisons : des cases voisines de même famille (ville, champs, industrie, champ solaire) sont raccordées en un seul ensemble,
//  à toutes les époques. Les effets s'ajoutent avec la taille du groupe :
//   2 cases et plus : le sol est raccordé le long des arêtes communes (en ville : ruelles entre îlots de 3 ou 6 cases, bordées d'arbres
//                     et de lampadaires, voir RUELLES ; ailleurs terre labourée, dalle), et un embranchement
//                     rejoint chaque route qui longe le groupe ;
//   3 cases et plus : une placette à chaque angle commun à trois cases (arbre, meule, cuve…) et une bordure autour du groupe
//                     (trottoir, haie, clôture), ouverte du côté des routes ;
//   6 cases et plus : réverbères ou lanternes le long des rues (allumés la nuit), puits, épouvantails.
//  Tout est fondu en deux maillages, refaits quand un bâtiment est posé ou retiré.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { Geo, STYLE, PAL } from './models.js';
import { CATALOG, champs, quartierVoisin, demiLargeurRoute, BORDURE_ROUTE } from './Buildings.js';
import { CORNERS, HEX_INNER, routeLiee } from './hex.js';
import { clamp, makeRng } from './noise.js';
import { palDe, rueDe } from './Quartiers.js';
import { surfaceMaterial, SAISON, feuillage, compacter, parSecteurs, avancer, VILLE_NEUVE } from './shared.js';

const PAR_CAT = { ville: 'ville', habitat: 'ville', commerce: 'ville', services: 'ville', artisanat: 'ville', admin: 'ville', batiments: 'ville', agri: 'champ', industrie: 'industrie' };
/** La famille d'un type du catalogue (def.lien, sinon d'après sa catégorie), ou undefined s'il ne se raccorde à rien. */
export const familleDe = (type) => { const d = CATALOG[type]; return d && ('lien' in d ? d.lien : PAR_CAT[d.cat]); };
CATALOG.solaire.lien = 'solaire';
for (const t of ['serre', 'eolienne', 'centrale', 'reacteur', 'geothermie', 'mine', 'fusee', 'antennes', 'meteo', 'dome', 'labo']) if (CATALOG[t]) CATALOG[t].lien = null;

// le sol de chaque famille, par époque (moderne : d'après le style des parcelles)
const SECTEUR = 32; // (la taille des morceaux de banlieue)
const PAVE = { gaulois: 0xb39a72, romain: 0xcdbf9e, ancien: 0xc9b488, lumieres: 0xcfbd92, empire: 0xc4b596, industrie: 0xb0a690 }; // rues en terre claire, pas en pavé blanc
const sol = (fam, ep) => fam === 'champ' ? 0x8a6a3a : fam === 'solaire' ? 0x6a6e78 : fam === 'industrie' ? 0xbdb7aa /* cour de béton clair : en gris de chaussée, elle passait pour une route */
  : ep === 'moderne' ? (STYLE.plots === 'herbe' ? 0x807b76 /* le gris des chaussées : les ruelles sont de la même famille que les routes */ : PAL.asph) : PAVE[ep];

/** Les propositions de ruelles (STYLE.ruelles) : taille des îlots, ondulation, arbres (positions le long de l'arête, des deux côtés), lampadaires (1 ou 2 par arête). */
export const RUELLES = {
  hexagone: { nom: 'Hexagone', bloc: 3, amp: 0, arbres: [0.22, 0.78], lampes: 1 },
  avenues: { nom: 'Allées plantées', bloc: 6, amp: 0, arbres: [0.12, 0.31, 0.69, 0.88], lampes: 2 },
  courbes: { nom: 'Courbes', bloc: 3, amp: 0.035, arbres: [0.22, 0.78], lampes: 1 },
};

export class Liaisons {
  constructor(engine) {
    this.e = engine;
    this.mat = surfaceMaterial({ snow: true, roughness: 0.9 });
    this.group = new THREE.Group(); this.group.name = 'liaisons'; engine.scene.add(this.group);
    this.n = { joints: 0, places: 0, bordures: 0, acces: 0 };
    this.dirty = true;
    this.attente = 0; // (images à laisser passer après un changement : pas dans la même que les quartiers, qui figent déjà un peu)
    this.travail = null; this.poses = 0; // (le dessin en cours, étalé sur plusieurs images : l'ancien reste montré jusqu'au bout ; les quartiers posés ou retirés depuis le dernier)
    const sale = (x) => { this.dirty = true; this.attente = 3; if (x?.added || x?.removed) this.poses++; };
    engine.on('roads', sale);
    engine.on('buildings', sale); engine.on('plotstyle', sale); engine.on('rails', sale); // (rails : la banlieue laisse les voies ferrées et de tram)
  }

  rebuild() { avancer(this.etapes(), Infinity); }

  *etapes() {
    this.dirty = false; this.poses = 0;
    const B = this.e.buildings, n = { joints: 0, places: 0, bordures: 0, acces: 0 }, vider = (gardes) => { this.n = n; for (const o of [...this.group.children]) if (!gardes?.has(o)) { this.group.remove(o); o.geometry.dispose(); } };
    const jonctions = []; // raccords ruelle / grande route : { genre: stop, cedez, feux ou rond, x, z, h }
    if (!B?.items.size) { vider(); this.secteurs = null; this.jonctions = jonctions; return; }
    // la famille de chaque case bâtie ; deux cases se raccordent si elles sont de même famille, de même époque et à la même hauteur
    const F = new Map();
    for (const it of B.items.values()) { const fam = familleDe(it.type); if (fam) F.set(it.cell, { fam, ep: CATALOG[it.type].epoque || 'moderne', taille: 0 }); }
    const lie = (a, b) => { const A = F.get(a), C = b && F.get(b); return !!C && A.fam === C.fam && A.ep === C.ep && Math.abs(a.h - b.h) < 0.05; };
    for (const [c, f] of F) { // taille des groupes
      if (f.taille) continue;
      const groupe = [c]; f.taille = -1;
      for (let k = 0; k < groupe.length; k++) for (const v of groupe[k].n) if (lie(groupe[k], v) && !F.get(v).taille) { F.get(v).taille = -1; groupe.push(v); }
      for (const x of groupe) F.get(x).taille = groupe.length;
    }
    // En ville, les cases sont groupées en îlots (3 ou 6 cases serrées) : les ruelles ne passent qu'entre les îlots, pas autour de chaque case
    const st = RUELLES[STYLE.ruelles] || RUELLES.hexagone, bloc = new Map();
    for (const [c, f] of F) {
      if (f.fam !== 'ville' || f.taille < 2 || bloc.has(c)) continue;
      const ilot = [c]; bloc.set(c, c);
      while (ilot.length < st.bloc) {
        let best = null, nb = 0; // la case libre qui touche le plus de cases de l'îlot : un îlot compact
        for (const x of ilot) for (const v of x.n) if (v && !bloc.has(v) && lie(x, v)) { const k = ilot.filter(y => y.n.includes(v)).length; if (k > nb) { nb = k; best = v; } }
        if (!best) break;
        bloc.set(best, c); ilot.push(best);
      }
    }
    const rues = [], possibles = [], servies = new Set(), coins = []; // ruelles : [case, arête, embranchement vers la route ?]
    const g = new Geo(), win = new Geo();
    for (const [c, f] of F) {
      if (f.taille < 2) continue;
      const moderne = f.ep === 'moderne', R = moderne ? 0.84 : 0.9, col = sol(f.fam, f.ep);
      const y = c.h + (moderne ? (STYLE.plots === 'herbe' ? 0 : 0.012) : 0.002), h = 0.02; // juste sous le dessus des dalles
      const ville = f.fam === 'ville', large = f.fam === 'industrie' ? 0.2 : 2 * (0.866 - R * 0.866) + 0.05, grand = f.taille >= 6;
      for (let i = 0; i < 6; i++) {
        const v = c.n[i], a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a), ry = -(a + Math.PI / 2);
        const mx = c.x + ca * 0.866, mz = c.z + sa * 0.866;
        if (lie(c, v) && i > 2) { /* arête commune déjà raccordée depuis l'autre case */ } else if (lie(c, v)) {
          n.joints++;
          if (ville) { possibles.push([c, i, false]); if (bloc.get(c) !== bloc.get(v)) rues.push([c, i, false]); } else g.box(R, h, large, col, { x: mx, y, z: mz, ry });
          if (f.fam === 'champ') for (const d of [-0.05, 0, 0.05]) g.box(R, 0.006, 0.014, 0x6e5230, { x: mx + ca * d, y: y + h, z: mz + sa * d, ry }); // sillons
        } else if (v && v.road && Math.abs(v.h - c.h) < 0.05) {
          // une route longe le groupe : la rue fait le tour de la case de ce côté, et un embranchement rejoint la chaussée
          if (ville) { possibles.push([c, i, false]); if (!servies.has(v)) { servies.add(v); n.acces++; rues.push([c, i, true]); } } // en ville : un seul embranchement par case de route
          else {
            n.acces++;
            g.box(R, h, large, col, { x: mx, y, z: mz, ry });
            g.box(0.75, 0.011, 2 * demiLargeurRoute(), col, { x: mx + ca * 0.375, y: v.h + 0.002, z: mz + sa * 0.375, ry: -a }); // (juste sous le dessus de la route, qui le recouvre au raccord)
          }
        } else if (f.taille >= 3 && !(v && (v.road || v.rail))) { // bordure du groupe, ouverte vers les routes
          n.bordures++;
          const d = R * 0.866 + 0.035, t = { x: c.x + ca * d, y: c.h, z: c.z + sa * d, ry };
          if (f.fam === 'champ') g.box(R, 0.05, 0.035, 0x5e9a3a, t);
          else if (f.fam === 'ville') { if (!moderne) g.box(R, 0.022, 0.03, 0xe6dcc4, t); } // (moderne : plus de trottoir isolé, les ruelles bordées d'arbres font le tour)
          else g.box(R, 0.05, 0.008, 0x4a4654, t);
        }
        // l'angle i touche cette case et ses voisines i−1 et i : une placette quand les trois sont du groupe
        const u = c.n[(i + 5) % 6];
        if (f.taille >= 3 && lie(c, u) && lie(c, v) && c.i < u.i && c.i < v.i) {
          n.places++;
          const [kx, kz] = CORNERS[i], x = c.x + kx, z = c.z + kz, k = (c.i * 7 + i) % 5;
          if (ville) coins.push([x, y, z, k, f, grand, moderne]); // décor posé plus bas, seulement si aucune ruelle n'y passe
          else { g.cyl((1 - R) * 1.7, (1 - R) * 1.7, h, 6, col, { x, y, z }); decor(g, win, f, x, y + h, z, k, grand, moderne); }
        }
      }
    }
    const pris = new Set(), cle = (x, z) => `${Math.round(x * 50)},${Math.round(z * 50)}`;
    // On ne garde que les ruelles reliées (par leurs coins) à un embranchement : pas de bout de rue isolé qui ne mène nulle part
    const chef = new Map(), racine = (k) => { while (chef.has(k) && chef.get(k) !== k) k = chef.get(k); return k; };
    const bouts = ([c, i]) => [i, (i + 1) % 6].map(j => cle(c.x + CORNERS[j][0], c.z + CORNERS[j][1]));
    // Chaque bout en impasse est raccordé au reste du réseau par le plus court chemin (4 arêtes au plus, entre cases de ville ou le long d'une route)
    const ek = r => bouts(r).sort().join('|'), choisies = new Map(rues.map(r => [ek(r), r])), parCoin = new Map();
    for (const r of possibles) for (const k of bouts(r)) { if (!parCoin.has(k)) parCoin.set(k, []); parCoin.get(k).push(r); }
    const deg = k => (parCoin.get(k) || []).filter(r => choisies.has(ek(r))).length;
    for (let passe = 0; passe < 2; passe++) for (const k of parCoin.keys()) {
      if (deg(k) !== 1) continue;
      const prev = new Map([[k, null]]); let file = [k], but = null;
      for (let d = 0; d < 4 && !but && file.length; d++) {
        const suiv = [];
        for (const q of file) {
          for (const r of parCoin.get(q)) {
            if (choisies.has(ek(r))) continue;
            const [a, b] = bouts(r), o = a === q ? b : a;
            if (prev.has(o)) continue;
            prev.set(o, [q, r]);
            if (deg(o) > 0) { but = o; break; }
            suiv.push(o);
          }
          if (but) break;
        }
        file = suiv;
      }
      for (let o = but; o && prev.get(o); o = prev.get(o)[0]) { const r = prev.get(o)[1]; choisies.set(ek(r), r); }
    }
    const reseau = [...choisies.values()];
    for (const r of reseau) { const [a, b] = bouts(r).map(racine); if (a !== b) chef.set(a, b); else chef.set(a, a); }
    const relie = new Set(reseau.filter(r => r[2]).map(r => racine(bouts(r)[0])));
    for (const r of reseau) if (!relie.has(racine(bouts(r)[0]))) r.length = 0;
    for (const [c, i, branche] of reseau) {
      if (!c) continue;
      const Tv = branche && this.e.roads?.traces?.get(c.n[i]);
      if (Tv && bordRoute(c.n[i], c, Tv)[0] < 0.15) continue; // (routes en style 'bords' : la chaussée longe déjà cette arête, pas de ruelle en doublon)
      const f = F.get(c), moderne = f.ep === 'moderne', col = sol('ville', f.ep), y = c.h, h = 0.02, W = 2 * demiLargeurRoute(); // (une ruelle a la largeur d'une route)
      const a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a), mx = c.x + ca * 0.866, mz = c.z + sa * 0.866, sens = (c.i + i) % 2 ? 1 : -1;
      // point de la ruelle à t (0 → 1, d'un coin à l'autre de l'arête) ; en style « courbes » elle ondule doucement
      const P = (t, o = 0) => { const s = t - 0.5, w = Math.sin(t * Math.PI * 2) * st.amp * sens + o; return [mx - sa * s + ca * w, mz + ca * s + sa * w]; };
      const N = st.amp ? 8 : 1;
      for (let k = 1; k <= N; k++) {
        const [x0, z0] = P((k - 1) / N), [x1, z1] = P(k / N);
        g.box(Math.hypot(x1 - x0, z1 - z0), h, W, col, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) });
        if (k < N) g.cyl(W / 2, W / 2, h, 10, col, { x: x1, y, z: z1 });
      }
      for (const t of [0, 1]) { const [x, z] = P(t), q = cle(x, z); pris.add(q); g.cyl(W / 2, W / 2, h, 12, col, { x, y, z }); } // coins arrondis où les ruelles se rejoignent
      if (moderne) for (let t = 0.17; t < 0.9; t += 0.22) { // pointillés au centre
        const [x0, z0] = P(t - 0.045), [x1, z1] = P(t + 0.045);
        g.box(Math.hypot(x1 - x0, z1 - z0), 0.004, 0.012, 0xf4f1ea, { x: (x0 + x1) / 2, y: y + h, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) });
      }
      const bord = W / 2 + 0.045;
      for (const t of st.arbres) for (const o of [-bord, bord]) { const [x, z] = P(t, o); arbre(g, x, y, z, (c.i + i + (o > 0)) % 3 ? 0x6aa548 : 0x8fbf4a, 0.7); }
      for (const o of st.lampes === 2 ? [-bord, bord] : [bord * sens]) { const [x, z] = P(0.5, o); lampe(g, win, x, y, z, moderne); }
      if (branche) { // embranchement vers la route, depuis le milieu de l'arête
        const v = c.n[i], [L, tx, tz, nb] = bordRoute(v, c, this.e.roads?.traces?.get(v)), yr = v.h + 0.002;
        g.box(L + 0.06, 0.011, W, col, { x: mx + ca * (L + 0.06) / 2, y: yr, z: mz + sa * (L + 0.06) / 2, ry: -a }); // (le bout passe sous la route, qui le recouvre)
        // Bouche évasée : deux arrondis raccordent la ruelle au bord de la grande route, comme un vrai carrefour
        // (repère de la ruelle : x en travers, y vers la route ; le bord de la route y passe en biais, selon sa direction (ex, ey))
        let ex = tx * -sa + tz * ca, ey = tx * ca + tz * sa; if (ex < 0) { ex = -ex; ey = -ey; }
        if (ex < 0.5) { ex = 1; ey = 0; } // (bord trop en long de la ruelle : on garde une bouche droite)
        const r = 0.09, w = W / 2, k = ey / ex, f = new THREE.Shape();
        f.moveTo(-w, -w * k - r); f.quadraticCurveTo(-w, -w * k, -w - r * ex, -w * k - r * ey);
        f.lineTo(-w - r * ex, -w * k - r * ey + 0.04); f.lineTo(w + r * ex, w * k + r * ey + 0.04); f.lineTo(w + r * ex, w * k + r * ey);
        f.quadraticCurveTo(w, w * k, w, w * k - r); f.closePath();
        g.add(new THREE.ShapeGeometry(f, 4).rotateX(-Math.PI / 2), col, { x: mx + ca * L, y: yr + 0.009, z: mz + sa * L, ry: Math.atan2(-ca, -sa) });
        if (moderne && STYLE.roads !== 'terre') {
          // Le liseré orange de la grande route s'ouvre devant la bouche : une bande de chaussée le recouvre
          const ry = -Math.atan2(tz, tx), en = 0.0235 / Math.max(0.5, ex); // (le liseré court à 1,2–3,5 cm à l'intérieur du bord)
          g.box(2 * w / ex + 2 * r * 0.85, 0.003, 0.034, col, { x: mx + ca * (L + en), y: v.h + 0.0155, z: mz + sa * (L + en), ry });
          // Selon le nombre de branches de la grande route à cet endroit : impasse → stop, ligne droite ou virage → cédez le passage,
          // carrefour à 3 branches → feux, 4 branches et plus → rond-point
          const genre = nb <= 1 ? 'stop' : nb === 2 ? 'cedez' : nb === 3 ? 'feux' : 'rond', L0 = L - 0.07;
          const P = (d, o = 0) => ({ x: mx + ca * d - sa * o, z: mz + sa * d + ca * o });
          jonctions.push({ genre, x: mx + ca * L, z: mz + sa * L, h: v.h }); // point de la ruelle : d vers la route, o en travers
          const B = 0xf4f1ea, cote = (w + 0.06) * (sens > 0 ? 1 : -1); // panneau sur le bas-côté
          for (let d = 0.14; d < L0 - (genre === 'feux' ? 0.22 : 0.13); d += 0.2) g.box(0.09, 0.004, 0.012, B, { ...P(d), y: yr + 0.011, ry: -a }); // pointillés jusqu'à la ligne
          if (genre === 'cedez' || genre === 'rond') for (let o = -w + 0.015; o < w - 0.01; o += 0.034) g.box(0.016, 0.004, 0.02, B, { ...P(L0 + o * k, o), y: yr + 0.011, ry }); // ligne pointillée
          else g.box(W * 0.9 / ex, 0.004, genre === 'stop' ? 0.03 : 0.02, B, { ...P(L0), y: yr + 0.011, ry }); // ligne continue
          const pied = P(L0 - 0.05, cote), y0 = c.h;
          if (genre !== 'rond') g.box(0.008, genre === 'feux' ? 0.17 : 0.13, 0.008, genre === 'feux' ? 0x34343a : 0xd8d8de, { ...pied, y: y0 });
          if (genre === 'cedez') { // triangle pointe en bas, bord rouge
            panneau(g, 3, 0.032, 0.004, 0xd23a2e, pied.x, y0 + 0.125, pied.z, ca, sa, 0); panneau(g, 3, 0.019, 0.006, 0xffffff, pied.x, y0 + 0.125, pied.z, ca, sa, 0);
          } else if (genre === 'stop') { // octogone rouge
            panneau(g, 8, 0.028, 0.005, 0xd23a2e, pied.x, y0 + 0.13, pied.z, ca, sa, Math.PI / 8);
          } else if (genre === 'feux') { // feu tricolore et passage piéton
            g.box(0.022, 0.06, 0.02, 0x2a2a30, { ...pied, y: y0 + 0.15 });
            [0xd23a2e, 0xf0a43a, 0x4ac06a].forEach((cl, n) => (n === 2 ? win : g).box(0.012, 0.012, 0.022, cl, { ...pied, y: y0 + 0.193 - n * 0.018 }));
            for (let o = -w + 0.018; o < w; o += 0.03) g.box(0.07, 0.004, 0.016, B, { ...P(L0 - 0.1, o), y: yr + 0.011, ry: -a });
          } // (rond-point : l'îlot est dessiné par la route elle-même, voir Roads.rebuild)
        }
      }
    }
    const lots = []; yield* this.banlieues(g, win, n, lots); // (lots : la banlieue de chaque case, voir plus bas)
    for (const [x, y, z, k, f, grand, moderne] of coins) if (!pris.has(cle(x, z))) decor(g, win, f, x, y + 0.02, z, k, grand, moderne); // au cœur des îlots : un jardin
    // ce qui vient d'être dessiné en un maillage ; les banlieues reprises, un maillage par secteur, gardé tant qu'aucune de ses cases n'a changé
    const reunir = (lots) => { const o = new THREE.BufferGeometry(); ['position', 'normal', 'color'].forEach((nom, i) => { const A = new Float32Array(lots.reduce((n, l) => n + l[i].length, 0)); let k = 0; for (const l of lots) { A.set(l[i], k); k += l[i].length; } o.setAttribute(nom, new THREE.BufferAttribute(A, 3)); }); return o; };
    const corps = (geo) => { const m = new THREE.Mesh(compacter(geo), this.mat); m.castShadow = m.receiveShadow = true; return m; }, neufs = [], S = new Map(), vieux = this.secteurs || new Map();
    for (const K of lots) { const k = Math.floor(K.x / SECTEUR) + ',' + Math.floor(K.z / SECTEUR); (S.get(k) || S.set(k, []).get(k)).push(K); }
    for (const [k, l] of S) {
      const v = vieux.get(k); if (v && v.l.length === l.length && v.l.every((K, i) => K === l[i])) { S.set(k, v); continue; }
      yield; const M = [corps(reunir(l.map(K => K.g)))]; if (l.some(K => K.w[0].length)) M.push(new THREE.Mesh(reunir(l.map(K => K.w)), B.winMat)); S.set(k, { l, M });
    }
    yield; if (!g.empty) neufs.push(parSecteurs(corps(g.build()))); if (!win.empty) neufs.push(parSecteurs(new THREE.Mesh(win.build(), B.winMat)));
    const gardes = new Set([...S.values()].flatMap(v => v.M)); vider(gardes); this.secteurs = S; this.jonctions = jonctions;
    for (const m of [...gardes, ...neufs]) if (m.parent !== this.group) this.group.add(m);
    this.bonusLumineux(n);
  }

  /** Autour des quartiers (Quartiers.js) :
   *  - entre deux quartiers voisins, un raccord selon leur nature : parc entre quartiers d'habitation, voie ferrée de fret entre
   *    l'industrie et le port (ou un autre quartier de production), mur autour du camp militaire, sinon le sol des quartiers ;
   *  - sur les cases libres (et les bords des cases de route) qui touchent un quartier de niveau 2 ou 3, une petite banlieue :
   *    pavillons près des quartiers d'habitation, entrepôts près de l'industrie et du port, jardins ouvriers vers la campagne ;
   *    pleine entre deux quartiers, sur la moitié tournée vers le quartier sinon ; fenêtres allumées et réverbères la nuit ;
   *  - les bonus d'adjacence (this.bonus), voir BONUS. */
  *banlieues(g, win, n, lots) {
    const grid = this.e.grid, V = this.e.vegetation;
    const def = (c) => { const d = c?.building && CATALOG[c.building.type]; return d?.cat === 'quartiers' ? d : null; };
    const epQ = (c) => (def(c)?.nu ? null : def(c)?.epoque), /* (nu : un pont géant sur sa rivière, pas un quartier à prolonger) */ idQ = (c) => def(c)?.quartier;
    const plat = (a, b) => Math.abs(a.h - b.h) < 0.05, dir = (i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)];
    n.banlieues = 0; n.bonus = 0; const pavillons = []; // pavillons : les maisons de banlieue posées ({ c : la case, coins }), pour les tests
    // ── raccords entre quartiers voisins (une arête : une fois), et l'angle commun à trois quartiers
    const HABITE = ['residentiel', 'centre', 'gouvernement', 'diplomatique', 'theatre', 'campus', 'culte', 'commerce'], PROD = ['port', 'industrie', 'camp', 'aerodrome', 'spatioport', 'barrage', 'canal'];
    for (const c of grid.cells) {
      const ep = epQ(c); if (!ep) continue;
      const col = palDe(ep).sol;
      for (let i = 0; i < 6; i++) {
        const v = c.n[i], u = c.n[(i + 5) % 6];
        if (i < 3 && epQ(v) && plat(c, v)) {
          const [ca, sa] = dir(i), ry = -(i * Math.PI / 3 + Math.PI / 2), x = c.x + ca * 0.866, z = c.z + sa * 0.866, y = Math.min(c.h, v.h), a = idQ(c), b = idQ(v);
          const genre = (a === 'camp') !== (b === 'camp') ? 'mur' : (a === 'industrie' || b === 'industrie') && PROD.includes(a) && PROD.includes(b) ? 'rail'
            : (a === 'residentiel' || b === 'residentiel') && HABITE.includes(a) && HABITE.includes(b) ? 'parc' : 'sol';
          g.box(0.92, 0.021, 0.2, genre === 'parc' ? 0x6aa548 : genre === 'rail' ? 0x8a8478 : col, { x, y, z, ry });
          const le = (t, o) => ({ x: x - sa * t + ca * o, z: z + ca * t + sa * o }); // le long de l'arête (t), en travers (o)
          if (genre === 'parc') for (const t of STYLE.quartiers === 'dense' ? [-0.3, 0.3] : [-0.3, 0, 0.3]) { /* (dense : les chaussées passent au milieu du côté) */ const p = le(t, 0), [cf, sf] = feuillage(0x5e9a3a, p.x, p.z); arbre(g, p.x, y + 0.021, p.z, cf, 0.6 * Math.max(sf, 0.6)); }
          if (genre === 'rail') { for (const o of [-0.025, 0.025]) g.box(0.92, 0.006, 0.006, 0x4a4654, { ...le(0, o), y: y + 0.021, ry }); for (let t = -0.42; t <= 0.42; t += 0.06) g.box(0.012, 0.004, 0.08, 0x6a4a32, { ...le(t, 0), y: y + 0.02, ry }); }
          if (genre === 'mur') g.box(0.9, 0.07, 0.03, 0x9a948a, { ...le(0, 0), y, ry });
          n.joints++;
        }
        if (epQ(u) && epQ(v) && plat(c, u) && plat(c, v) && c.i < u.i && c.i < v.i) g.cyl(0.14, 0.14, 0.021, 6, col, { x: c.x + CORNERS[i][0], y: c.h, z: c.z + CORNERS[i][1] });
      }
    }
    // ── la banlieue
    const plantes = new Map(), parties = new Set(); if (V) for (const it of V.items) (plantes.get(it.cell) || plantes.set(it.cell, []).get(it.cell)).push(it); // (par case : relire les 40 000 plantes à chaque case prenait l'essentiel du temps)
    const oter = (c, K) => { for (const it of plantes.get(c) || []) if (!garde(K, c.x + it.dx, c.z + it.dz)) parties.add(it); };
    const copie = (G) => [new Float32Array(G.pos), new Float32Array(G.nor), new Float32Array(G.col)]; // (float32 : la géométrie bâtie l'est aussi)
    for (const c of grid.cells) {
      if (c.building || c.rail || c.tram || c.river || c.reserve || c.lava || c.h < 0 || c.biome === 'marsh' || c.mont) continue; // (reserve : un ouvrage, ou ce qu'un jeu dessine lui-même)
      const q = [], force = []; // les quartiers voisins de niveau 2 ou 3 (le 3 étend sa banlieue plus loin)
      c.n.forEach((v, i) => { if (epQ(v) && !champs(v) && plat(c, v) && (v.building.variant === 1 || v.building.variant === 2)) { q.push(i); force.push(v.building.variant === 2 ? 1 : 0.55); } });
      if (!q.length) continue;
      n.banlieues++; yield;
      // d'un mois à l'autre, la plupart des cases ne changent pas : leur banlieue est gardée sous la signature de ce qu'elle lit (~1,6 s par mois sinon à 270 quartiers)
      const sig = signature(c, this.e.roads?.traces), K = (this.cache ||= new Map()).get(c);
      if (K?.sig === sig) { lots.push(K); for (const coins of K.p) pavillons.push({ c, coins }); oter(c, K); continue; }
      const g = new Geo(), win = new Geo(), p0 = pavillons.length;
      const ep = epQ(c.n[q[0]]), P = palDe(ep), rng = makeRng('banlieue:' + c.i), plein = q.length >= 2, y = c.h, moderne = ep === 'moderne';
      const ids = q.map(i => idQ(c.n[i])), entrepots = ids.filter(id => PROD.includes(id)).length > ids.length / 2;
      const murs = entrepots ? [0xb8b4ac, 0xa8a49c, 0xc8c0b0] : moderne ? [0xf2efe8, 0xe8dcc4, 0xdce4ea, 0xf0e0d0] : ep === 'industrie' ? [0xb06a50, 0xc08a6a, 0xd8ccb8] : [P.mur, 0xe2d6bc, 0xd4c4a4];
      const toits = entrepots ? [0x6a6e78, 0x8a8e96] : moderne ? [0xa8553a, 0x6a6a72, 0xb86a48] : ep === 'ancien' ? [0x9a5a3a, P.toit] : [P.toit];
      // vers où la banlieue s'étend : toute la case, ou le côté du quartier (poids : 1 au bord du quartier, 0 au milieu de la case)
      const poids = (x, z) => Math.max(...q.map((i, k) => { const [ca, sa] = dir(i); return force[k] * (plein ? 1 : ((x - c.x) * ca + (z - c.z) * sa) / 0.75); }));
      // ruelles : du centre (ou du milieu, côté quartier) vers les quartiers voisins, et vers les routes voisines (jusqu'à leur chaussée)
      const W = demiLargeurRoute(), rues = [], lignes = [], R = c.road, T = R && this.e.roads?.traces?.get(c); // lignes : les voies (polylignes) le long desquelles s'alignent les maisons
      const con = R ? [0, 1, 2, 3, 4, 5].filter(i => routeLiee(c, c.n[i]) || quartierVoisin(c, c.n[i])) : [];
      if (T) lignes.push(...T.pieces); // (routes en style 'bords' : leur tracé)
      else if (con.length === 2) { // (style 'centre' : le virage en courbe de Bézier de Roads.rebuild)
        const [A, B] = con.map(i => [c.x + dir(i)[0] * 0.866, c.z + dir(i)[1] * 0.866]), pts = [];
        for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t; pts.push([u * u * A[0] + 2 * u * t * c.x + t * t * B[0], u * u * A[1] + 2 * u * t * c.z + t * t * B[1]]); }
        lignes.push(pts);
      } else for (const i of con) lignes.push([[c.x, c.z], [c.x + dir(i)[0] * 0.87, c.z + dir(i)[1] * 0.87]]);
      for (let i = 0; i < 6 && !R; i++) {
        const v = c.n[i], lr = plein && v?.road && plat(c, v) ? bordRoute(v, c, this.e.roads?.traces?.get(v))[0] : 1, route = lr < 0.35; // (vers une route dont la chaussée passe près du côté commun)
        if (!q.includes(i) && !route) continue;
        const [ca, sa] = dir(i), d0 = plein ? 0 : 0.3, d1 = route ? 0.866 + lr : 0.87, P = { x: c.x + ca * (d0 + d1) / 2, y, z: c.z + sa * (d0 + d1) / 2, ry: -i * Math.PI / 3 }; // (vers une route : jusqu'au bord de sa chaussée)
        g.box(d1 - d0, route ? 0.012 : 0.008, 2 * W, rueDe(ep).c, P); if (rueDe(ep).b) g.box(d1 - d0, route ? 0.011 : 0.007, 2 * (W + BORDURE_ROUTE), rueDe(ep).b, P); // (chaussée et bordure, comme les rues des quartiers)
        lignes.push([[c.x + ca * d0, c.z + sa * d0], [c.x + ca * 0.87, c.z + sa * 0.87]]);
        for (let d = d0 + 0.2; d < 0.8; d += 0.3) { // réverbères (lanternes avant 1900), allumés la nuit
          const x = c.x + ca * d - sa * 0.04, z = c.z + sa * d + ca * 0.04;
          g.box(0.006, 0.075, 0.006, moderne ? 0xd8d8de : 0x2b2b30, { x, y, z }); win.box(0.014, 0.012, 0.014, 0xfff0c0, { x, y: y + 0.075, z });
        }
      }
      for (const pts of lignes) for (let k = 1; k < pts.length; k++) rues.push([...pts[k - 1], ...pts[k]]);
      if (plein && !R) g.cyl(0.04, 0.04, 0.008, 8, rueDe(ep).c, { x: c.x, y, z: c.z });
      const dRue = (x, z) => Math.min(...rues.map(([x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t); }));
      const bord = T?.large ?? W + BORDURE_ROUTE, carrefour = R && !T && con.length >= 3 ? 0.175 + 2 * W : 0; // le bord de la voie (trottoir compris) ; style 'centre' : le disque du carrefour, le rond-point
      const pris = [], libre = (x, z, r) => !pris.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < r + pr); // [x, z, rayon] : ce qui est déjà posé
      const dedans = (x, z, m) => [0, 1, 2, 3, 4, 5].every(k => (x - c.x) * dir(k)[0] + (z - c.z) * dir(k)[1] < HEX_INNER - m);
      const arbreJardin = (x, z, k = 0.7, yy = y) => { const [cf, sf] = feuillage(rng() < 0.5 ? 0x6aa548 : 0x8fbf4a, x, z); arbre(g, x, yy, z, cf, k * Math.max(sf, 0.6)); }; // (aux couleurs de la saison)
      if (T?.ferme) { // au milieu d'un rond-point (la chaussée fait le tour de la case) : un îlot planté, pelouse bordée, arbres, massif de fleurs
        const yi = y + 0.018;
        g.cyl(0.83, 0.83, 0.014, 6, 0xe9e4d8, { x: c.x, y, z: c.z }); g.cyl(0.81, 0.81, 0.018, 6, 0x5f9a40, { x: c.x, y, z: c.z });
        for (let k = 0; k < 6; k++) {
          const a = (k * 60 - 30) * Math.PI / 180, b = k * Math.PI / 3;
          arbreJardin(c.x + Math.cos(a) * 0.5, c.z + Math.sin(a) * 0.5, 1, yi); arbreJardin(c.x + Math.cos(b) * 0.6, c.z + Math.sin(b) * 0.6, 0.8, yi); // des arbres vers les angles et les côtés
          for (const e of [-0.16, 0.16]) g.ball(0.032, 0x4f7a32, { x: c.x + Math.cos(b + e) * 0.36, y: yi + 0.018, z: c.z + Math.sin(b + e) * 0.36 }); // des buissons
        }
        g.cyl(0.17, 0.17, 0.008, 16, 0x7a5a3a, { x: c.x, y: yi, z: c.z }); arbreJardin(c.x, c.z, 1.2, yi + 0.008); // le massif, autour d'un grand arbre
        if (SAISON.v) for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, r = 0.1 + (k % 2) * 0.04; g.ball(0.018, [0xd8433a, 0xf2c94c, 0xe878b0, 0xf4f0e8][k % 4], { x: c.x + Math.cos(a) * r, y: yi + 0.018, z: c.z + Math.sin(a) * r }); } // (fleurs : pas l'hiver)
      } else for (const pts of lignes) { // les pavillons en rang le long des voies, façade sur la rue : jardin devant, allée, haie ou arbre au fond
        const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
        const L = cum.at(-1), at = s => { let k = 1; while (k < pts.length - 1 && cum[k] < s) k++; const l = cum[k] - cum[k - 1] || 1, u = (s - cum[k - 1]) / l, P = pts[k - 1], Q = pts[k]; return [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, (Q[0] - P[0]) / l, (Q[1] - P[1]) / l]; };
        for (const o of [-1, 1]) for (let s = 0.03; s < L - 0.03;) {
          const w = (entrepots ? 0.1 : 0.062) + rng() * 0.012, d = entrepots ? 0.07 : 0.05 + rng() * 0.008, f = 0.03; // largeur sur rue, profondeur, jardin devant
          const [px, pz, tx, tz] = at(s + w / 2), nx = -tz * o, nz = tx * o, t = bord + f + d / 2, x = px + nx * t, z = pz + nz * t, ry = Math.atan2(-tz, tx);
          s += w + 0.03; // (un jardin entre deux maisons)
          const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (tx * a * w + nx * b * d) / 2, z + (tz * a * w + nz * b * d) / 2]), r = Math.hypot(w, d) / 2;
          if (!coins.every(([u, v]) => dedans(u, v, 0.03) && dRue(u, v) > bord + 0.012 && Math.hypot(u - c.x, v - c.z) > carrefour) || !libre(x, z, r)) continue;
          if (rng() > poids(x, z) * 0.95) { if (poids(x, z) > 0.2 && rng() < 0.4) { arbreJardin(x, z); pris.push([x, z, r]); } continue; } // (plus loin du quartier : un terrain arboré)
          const h = (0.034 + rng() * 0.014) * (entrepots ? 0.8 : 1), mur = murs[Math.floor(rng() * murs.length)], toit = toits[Math.floor(rng() * toits.length)];
          if (ep === 'gaulois') { g.cyl(d * 0.5, d * 0.55, h, 7, mur, { x, y, z }); g.cone(d * 0.68, 0.045, 7, toit, { x, y: y + h, z }); }
          else if (entrepots || (moderne && rng() < 0.3)) { g.box(w, h, d, mur, { x, y, z, ry }); g.box(w + 0.006, 0.006, d + 0.006, entrepots ? toit : 0xd8d6d0, { x, y: y + h, z, ry }); } // (toit plat)
          else { g.box(w, h, d, mur, { x, y, z, ry }); g.roof(w + 0.01, d + 0.012, 0.028, toit, { x, y: y + h, z, ry }); }
          if (ep !== 'gaulois' && !entrepots) win.box(w * 0.55, 0.009, d + 0.003, 0xfff0c0, { x, y: y + h * 0.45, z, ry }); // une bande de fenêtres, allumées la nuit
          g.box(entrepots ? 0.03 : 0.012, 0.004, f, entrepots ? 0xbdb7aa : 0xcfc8b8, { x: px + nx * (bord + f / 2), y, z: pz + nz * (bord + f / 2), ry }); // l'allée jusqu'au trottoir
          const hx = x + tx * (w / 2 + 0.015) - nx * f / 2, hz = z + tz * (w / 2 + 0.015) - nz * f / 2, fx = x + nx * (d / 2 + 0.035), fz = z + nz * (d / 2 + 0.035);
          if (!entrepots && rng() < 0.5 && dedans(hx, hz, 0.05)) g.box(0.008, 0.016, d + f, 0x4f7a32, { x: hx, y, z: hz, ry }); // une haie entre deux jardins
          else if (!entrepots && rng() < 0.6 && dedans(fx, fz, 0.05) && dRue(fx, fz) > bord + 0.03 && libre(fx, fz, 0.03)) { arbreJardin(fx, fz, 0.6); pris.push([fx, fz, 0.03]); } // un arbre au fond du jardin
          pris.push([x, z, r]); pavillons.push({ c, coins });
        }
      }
      // derrière les rangs : arbres de jardin ; jardins ouvriers vers la campagne
      for (let gx = -0.72; gx <= 0.72 && !T?.ferme; gx += 0.12) for (let gz = -0.72; gz <= 0.72; gz += 0.12) {
        const x = c.x + gx + (rng() - 0.5) * 0.05, z = c.z + gz + (rng() - 0.5) * 0.05, w0 = poids(x, z);
        if (!dedans(x, z, 0.06) || dRue(x, z) < bord + 0.05 || Math.hypot(x - c.x, z - c.z) < carrefour || !libre(x, z, 0.05)) continue;
        if (rng() > w0 * 0.9) { // un jardin ouvrier de temps en temps (terre, rangs de légumes : rien l'hiver, tendres au printemps, dorés à l'automne)
          if (!plein && !R && w0 > 0.02 && w0 < 0.5 && rng() < 0.3) { const ry = rng() * 0.3; g.box(0.09, 0.006, 0.065, 0x7a5a3a, { x, y, z, ry }); if (SAISON.v) for (const o of [-0.02, 0, 0.02]) g.box(0.08, 0.008, 0.008, [0, 0x9fd35a, 0x6aa548, 0xc9a13a][SAISON.v], { x: x - Math.sin(ry) * o, y, z: z + Math.cos(ry) * o, ry }); pris.push([x, z, 0.055]); }
          continue;
        }
        if (rng() < 0.2) { arbreJardin(x, z, 0.75); pris.push([x, z, 0.04]); }
      }
      // les arbres de la carte laissent la place aux maisons, aux ruelles et à l'îlot du rond-point
      const neuf = { sig, x: c.x, z: c.z, g: copie(g), w: copie(win), p: pavillons.slice(p0).map(x => x.coins), rues, pris, bord, ferme: !!T?.ferme }; // (des données, pas une fonction : elle retiendrait g et win)
      this.cache.set(c, neuf); lots.push(neuf); oter(c, neuf);
    }
    this.pavillons = pavillons;
    if (parties.size) { V.items = V.items.filter(it => !parties.has(it)); V.rebuild(); }
  }

  /** Les bonus d'adjacence : un liseré lumineux le long de l'arête et un losange au-dessus, de la couleur du bonus. */
  bonusLumineux(n) {
    const grid = this.e.grid, dir = (i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)];
    this.bonusListe = this.bonus === true ? bonusAdjacence(grid) : Array.isArray(this.bonus) ? this.bonus : [];
    if (this.bonusListe.length) {
      const lum = new Geo();
      for (const { a, b, genre } of this.bonusListe) {
        const i = a.n.indexOf(b); if (i < 0) continue;
        const [ca, sa] = dir(i), col = BONUS_COULEUR[genre] || 0xffffff, x = a.x + ca * 0.75, z = a.z + sa * 0.75;
        lum.box(0.78, 0.016, 0.05, col, { x, y: a.h + 0.024, z, ry: -(i * Math.PI / 3 + Math.PI / 2) }); // (sur le liseré du quartier, au bord de la dalle)
        lum.add(new THREE.OctahedronGeometry(0.09), col, { x: a.x + ca * 0.6, y: a.h + 0.8, z: a.z + sa * 0.6 });
        n.bonus++;
      }
      this.group.add(new THREE.Mesh(lum.build(), this.lumMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    }
  }

  update() {
    // un changement (attente) : le dessin s'étale sur plusieurs images ; une ville nouvelle, ou une demande directe (dirty seul, attente à 0) : tout de suite
    if (this.dirty) { this.travail = null; if (this.attente <= 0 || (--this.attente <= 0 && (this.poses >= VILLE_NEUVE || !this.group.children.length))) { this.rebuild(); this.e.emit?.('liaisons'); } else if (this.attente <= 0) this.travail = this.etapes(); }
    if (this.travail && avancer(this.travail, 4)) { this.travail = null; this.e.emit?.('liaisons'); }
    this.group.visible = !(this.e.rig?.dist > 150); // au dézoom, maisons et raccords ne font plus qu'un pixel : on les masque
  }
}

/** Couleurs des bonus d'adjacence : science, production, or, foi, culture, agrément. */
export const BONUS_COULEUR = { science: 0x4aa8ff, production: 0xff8a3a, or: 0xffd54a, foi: 0xd8c8ff, culture: 0xff5aa8, agrement: 0x6ad86a };
/** Les règles par défaut, à la Civilization (un jeu peut donner les siennes : e.liaisons.bonus = [{ a, b, genre }], a : la case du quartier
 *  qui reçoit le bonus, b : sa voisine qui le donne) : quartier, ce qui le renforce (case voisine, id du quartier voisin), genre. */
export const BONUS = [
  { q: 'campus', si: (v, id) => v.h >= 1 || v.biome === 'jungle' || id === 'gouvernement', genre: 'science' },
  { q: 'industrie', si: (v, id) => ['aqueduc', 'canal', 'barrage'].includes(id), genre: 'production' },
  { q: 'commerce', si: (v, id) => v.river || id === 'port', genre: 'or' },
  { q: 'port', si: (v, id) => id === 'centre' || id === 'commerce', genre: 'or' },
  { q: 'centre', si: (v) => v.river, genre: 'or' },
  { q: 'culte', si: (v) => v.h >= 1, genre: 'foi' },
  { q: 'theatre', si: (v, id) => id === 'gouvernement' || id === 'divertissement', genre: 'culture' },
  { q: 'divertissement', si: (v, id) => id === 'residentiel', genre: 'agrement' },
  { q: 'residentiel', si: (v, id) => id === 'reserve' || id === 'parc', genre: 'agrement' },
];
/** Les bonus d'adjacence de la carte selon BONUS : [{ a, b, genre }]. */
export function bonusAdjacence(grid) {
  const out = [], id = (c) => { const d = c?.building && CATALOG[c.building.type]; return d?.cat === 'quartiers' ? d.quartier : null; };
  for (const a of grid.cells) { const q = id(a); if (!q) continue; for (const r of BONUS) if (r.q === q) for (const b of a.n) if (b && r.si(b, id(b))) out.push({ a, b, genre: r.genre }); }
  return out;
}

/** Distance, depuis le milieu de l'arête entre la case de ville c et la case de route v, jusqu'au bord de la chaussée de v (voir Roads.rebuild :
 *  branches du centre vers les arêtes, disque de 0,24 aux carrefours, virage en courbe de Bézier quand il y a deux branches non opposées),
 *  et la direction du bord de la route à cet endroit. */
function bordRoute(v, c, T) {
  const W = demiLargeurRoute(), j = v.n.indexOf(c), con = [];
  v.n.forEach((nb, k) => { if (routeLiee(v, nb)) con.push(k); });
  const dir = (k) => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)];
  if (T) { // routes en style 'bords' (T : le tracé de v, Roads.traces) : on avance depuis le milieu de l'arête jusqu'à toucher la chaussée
    const [dx, dz] = dir(j), mx = v.x + dx * 0.866, mz = v.z + dz * 0.866;
    for (let L = 0; L < 1.2; L += 0.01) {
      const x = mx - dx * L, z = mz - dz * L;
      for (const pts of T.pieces) for (let k = 1; k < pts.length; k++) {
        const [x0, z0] = pts[k - 1], [x1, z1] = pts[k], ex = x1 - x0, ez = z1 - z0, l = Math.hypot(ex, ez) || 1, t = clamp(((x - x0) * ex + (z - z0) * ez) / (l * l), 0, 1);
        if (Math.hypot(x - x0 - ex * t, z - z0 - ez * t) < W) return [L, ex / l, ez / l, con.length];
      }
    }
    return [1.2, -dz, dx, con.length];
  }
  let m = 0, e = W / Math.sin(Math.PI / 3), t = con.length === 2 ? dir(con[0]) : [-Math.sin(j * Math.PI / 3), Math.cos(j * Math.PI / 3)]; // la chaussée coupe la ruelle à 60° : bord à W / sin 60° du milieu
  if (con.length >= 3) e = Math.max(e, con.length >= 4 && STYLE.roads !== 'terre' ? 0.115 + 2 * W : 1.5 * W); // (rond-point : îlot + anneau de la largeur d'une route ; sinon le disque du carrefour, voir Roads.rebuild)
  else if (con.length === 2 && (con[1] - con[0]) % 3) { // virage : il s'approche (ou s'écarte) de la ruelle ; au milieu, sa tangente va de A vers B
    m = 0.25 * 0.866 * con.reduce((s, k) => s + Math.cos((k - j) * Math.PI / 3), 0);
    const [a, b] = con.map(dir); t = [b[0] - a[0], b[1] - a[1]];
  }
  else if (con.length <= 1) e = W;
  const n = Math.hypot(t[0], t[1]) || 1;
  return [clamp(0.866 - m - e, 0.3, 1.2), t[0] / n, t[1] / n, con.length]; // (avec la direction du bord de la route au raccord et le nombre de branches)
}

/** Un arbre de la carte en (x, z) reste-t-il sur une case de banlieue (K : ses rues, ce qui y est posé) ? Loin des rues et de ce qui est posé, hors d'un rond-point. */
function garde(K, x, z) {
  const dRue = Math.min(...K.rues.map(([x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t); }));
  return !K.ferme && dRue > K.bord + 0.03 && !K.pris.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < 0.04 + pr);
}
/** Ce que lit la banlieue de la case c (Liaisons.banlieues) : ses voisines et les leurs (hauteur, route ; quartier et tracé de route des
 *  voisines), la saison et les styles. */
function signature(c, tr) {
  let s = `${SAISON.v}${STYLE.roads}${STYLE.plots}`;
  for (const v of [c, ...c.n]) {
    if (!v) { s += '|'; continue; }
    const T = tr?.get(v); s += `|${v.building?.type}:${v.building?.variant}:${v.h}:${v.road ? 1 : 0}:${T ? (T.cle ||= JSON.stringify(T.pieces) + T.ferme + (T.large ?? '')) : ''}`;
    for (const w of v.n) s += w ? `,${w.h}${w.road ? 'r' : ''}` : ',';
  }
  return s;
}
/** Panneau plat (polygone à n côtés) tourné face à la direction (dx, dz) ; phi tourne le polygone dans son plan (n = 3, phi = 0 : pointe en bas). */
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0), _X = new THREE.Vector3(1, 0, 0);
function panneau(g, n, r, ep, col, x, y, z, dx, dz, phi) {
  const q = new THREE.Quaternion().setFromAxisAngle(_Y, Math.atan2(dx, dz)).multiply(_qa.setFromAxisAngle(_X, Math.PI / 2)).multiply(_qb.setFromAxisAngle(_Y, phi));
  g.cyl(r, r, ep, n, col, { x, y, z, q });
}
/** Réverbère (moderne) ou lanterne sur son poteau : la tête s'allume la nuit. */
function lampe(g, win, x, y, z, moderne) {
  g.box(0.012, 0.2, 0.012, moderne ? 0xe8e4ec : 0x2b2b30, { x, y, z });
  win.box(0.032, 0.03, 0.032, 0xfff0c0, { x, y: y + 0.2, z });
  if (!moderne) g.cone(0.028, 0.025, 4, 0x2b2b30, { x, y: y + 0.23, z, ry: Math.PI / 4 });
}
const arbre = (g, x, y, z, vert = 0x6aa548, k = 1) => { g.cyl(0.008 * k, 0.012 * k, 0.07 * k, 5, 0x7a5236, { x, y, z }); g.ball(0.055 * k, vert, { x, y: y + 0.11 * k, z }); };
/** Ce qui se dresse sur une placette, selon la famille, le hasard k (0 à 4) et la taille du groupe. */
function decor(g, win, f, x, y, z, k, grand, moderne) {
  if (f.fam === 'ville') {
    if (grand && k === 0 && !moderne) { // un puits
      g.cyl(0.045, 0.045, 0.045, 8, 0xbcb6a8, { x, y, z }); g.cyl(0.034, 0.034, 0.004, 8, 0x2f6fa8, { x, y: y + 0.045, z });
      for (const d of [-0.04, 0.04]) g.box(0.01, 0.1, 0.01, 0x5b3a1e, { x: x + d, y, z });
      g.roof(0.11, 0.07, 0.035, 0xa8553a, { x, y: y + 0.1, z });
    } else if (grand && k === 1) lampe(g, win, x, y, z, moderne);
    else arbre(g, x, y, z, k % 2 ? 0x6aa548 : 0x8fbf4a);
  } else if (f.fam === 'champ') {
    if (grand && k === 0) { // un épouvantail
      g.box(0.012, 0.16, 0.012, 0x7a5236, { x, y, z }); g.box(0.12, 0.012, 0.012, 0x7a5236, { x, y: y + 0.1, z });
      g.box(0.05, 0.06, 0.02, 0xb8453a, { x, y: y + 0.06, z }); g.ball(0.025, 0xe3c75b, { x, y: y + 0.175, z });
    } else if (k < 3) g.cone(0.07, 0.1, 8, 0xe3c75b, { x, y, z }); // une meule
    else arbre(g, x, y, z, 0x5e9a3a);
  } else if (f.fam === 'industrie') {
    if (k < 2) { g.cyl(0.05, 0.05, 0.1, 10, moderne ? 0xb9bcc4 : 0x8a5a2b, { x, y, z }); g.cyl(0.052, 0.052, 0.01, 10, 0x4a4654, { x, y: y + 0.07, z }); } // cuve ou tonneau
    else for (let j = 0; j < 3; j++) g.box(0.05, 0.045, 0.05, 0xb07a45, { x: x + (j - 1) * 0.055, y: y + (j === 1 ? 0.045 : 0), z: z + (j === 1 ? 0 : 0.01), ry: j * 0.4 }); // caisses
    if (grand) lampe(g, win, x + 0.07, y, z - 0.05, moderne);
  } else g.box(0.08, 0.07, 0.05, 0xd4d8de, { x, y, z }); // champ solaire : un transformateur
}

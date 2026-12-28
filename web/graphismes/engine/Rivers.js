// ─────────────────────────────────────────────────────────────
//  Rivières : un seul cours continu de la source à l'embouchure (il passe au milieu des bords des cases, tiré vers un point un peu décalé de leur
//  centre), étroit à la source, large à la mer, jamais tout à fait de la même largeur. En travers : le lit de sable qu'on voit au bord, sous l'eau
//  claire, l'eau plus sombre au milieu ; une grève au creux des méandres, une berge plus raide en face, qui se fondent dans l'herbe ; des galets, des roseaux.
//  L'eau coule vers l'aval : filets de courant, écume le long des rives ; d'une case à une autre un peu plus basse, un petit rapide ; plus basse
//  encore, une cascade ; à la mer, elle s'étale et se perd. Teintes : crue (eau boueuse), pollution, gel (l'eau blanchit et s'arrête).
//  points() (par case, le milieu du courant) et falls (le pied des cascades) servent aux jeux et aux autres systèmes ; lits : [x, z, y, demi-largeur, travers x, travers z] ; bras : [{ i, lit, av, ap }],
//  les mêmes et les bouts d'affluents, avec la case d'amont et celle d'aval. Deux cours qui se rejoignent : le plus court se jette dans l'autre.
//  portes : les cases (un centre-ville) qui ont leur propre fleuve : le cours s'y resserre, monte un peu (l'eau d'une ville est plus haute) et y entre
//  d'équerre (archipel/fleuves.js) ; traverser() y prolonge la même eau, le même lit et les mêmes berges sur le tracé du modèle de la ville.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { U, NOISE_GLSL, ATMOS_PARS, atmosGLSL, surfaceMaterial, EAU_GLSL, SAISON, saisonne } from './shared.js';
import { Geo } from './models.js';
import { makeRng } from './noise.js';

/** Le hasard stable de web_engine (même tracé que les jeux). */
function hache(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const EAU = new THREE.Color(0x3f8c94), HIVER = new THREE.Color(0xa9d3e4), GEL = new THREE.Color(0xeaf3f7), CRUE = new THREE.Color(0x8f8460), SALE = new THREE.Color(0x6f7f45);
const c3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, FOND = c3(0x5c6b52), GREVE = c3(0xd6c79a), HUMIDE = c3(0x9c8a62), TERRE = c3(0x93914f), DUNE = c3(0xcdb48c);
const doux = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const MARCHE = 0.06, PENTE = 0.1, R3 = Math.sqrt(3) / 2; // (Terrain : une marche plus petite est une pente douce ; sur quelle longueur l'eau la descend)
const LEVEE = 0.014; // (de combien l'eau est relevée au bord d'une ville qu'elle traverse : villes_plan.js y mène la sienne)
/** Le lit et la berge en travers d'un cours, d'une rive à l'autre : [écart au milieu, hauteur au-dessus du sol, couleur, opacité, part de l'eau (1 : suit le niveau de l'eau, 0 : celui du sol)]. */
function profil(o, g, sable) {
  const bosse = 0.012 + 0.006 * onde(o.flot * 5, g + 5), T0 = sable ? DUNE : TERRE;
  return [-1, 1].flatMap((s) => {
    const b = o.bd[s > 0 ? 0 : 1], greve = doux(0.05, 0.12, b), C = (A, Z) => A.map((v, q) => mix(v, Z[q], greve) * (0.94 + 0.08 * onde(o.flot * 9, g + 9 + s)));
    const l = [[o.w * 0.45, 0.003, FOND, 1, 1], [o.w - 0.012, 0.0045, HUMIDE, 1, 1], [o.w + 0.014, bosse, C(HUMIDE, GREVE), 1, 1], [o.w + b * 0.55, bosse + 0.002, C(T0, GREVE), 0.95, 0.45], [o.w + b * 1.35, 0.0035, T0, 0, 0]].map(([a, ...q]) => [a * s, ...q]);
    return s < 0 ? l.reverse() : l;
  });
}
const TRAVERS = [-1, -0.6, 0, 0.6, 1];
/** Relie le rang de m sommets qui vient d'être posé au précédent (T.n0, T.n1 : leur premier sommet). */
const rang = (T, m) => { if (T.n0 != null) for (let i = 0; i + 1 < m; i++) { const a = T.n0 + i, b = T.n1 + i; T.I.push(a, b, a + 1, a + 1, b, b + 1); } };
const geometrie = (T, attrs) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(T.P, 3)); for (const [n, a, k] of attrs) o.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); o.setIndex(T.I); return versLeHaut(o); };
/** Les faces tournées vers le haut, et leurs normales. */
function versLeHaut(geo) {
  geo.computeVertexNormals(); if (geo.attributes.normal.array.reduce((a, y, i) => (i % 3 === 1 ? a + y : a), 0) >= 0) return geo;
  const I = geo.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } geo.computeVertexNormals(); return geo;
}
/** Une ondulation douce et stable le long du cours, de −1 à 1. */
const onde = (x, k) => { const i = Math.floor(x), t = x - i, u = t * t * (3 - 2 * t); return mix(hache(i, k, 77), hache(i + 1, k, 77), u) * 2 - 1; };

export class Rivers {
  constructor(engine) {
    this.e = engine;
    this.group = new THREE.Group(); this.group.name = 'rivieres';
    engine.scene.add(this.group);
    this.u = { uIceR: { value: 0 } };
    this.bankMat = surfaceMaterial({ snow: true, roughness: 0.95 }); // (sable dans les sommets ; la couleur du matériau, un jeu la règle : crue, vues)
    this.bankMat.transparent = true; this.bankMat.depthWrite = false; // (la berge s'efface dans l'herbe)
    this.bankMat.polygonOffset = true; this.bankMat.polygonOffsetFactor = -1; this.bankMat.polygonOffsetUnits = -1;
    const m = this.waterMat = new THREE.MeshStandardMaterial({ color: EAU, roughness: 0.75, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.eau = m.defines.EAU = 0; // niveau de l'eau (engine.q.eau) : 1 et 2, vaguelettes, ciel reflété et reflet du soleil, comme la mer
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, this.u, { uSunCol: this.e.terrain?.waterUniforms.uSunCol ?? { value: new THREE.Color(0) } });
      sh.vertexShader = 'attribute vec2 aFlow;\nattribute vec3 aVif;\nvarying vec2 vFlow;\nvarying vec3 vVif;\nvarying vec3 vWPr;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = aFlow; vVif = aVif;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n vWPr = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = `varying vec2 vFlow;\nvarying vec3 vVif; // (vVif : le rapide, la demi-largeur — 0 : un canal de ville, sans rive de sable —, l'effacement à la mer)\nvarying vec3 vWPr;\nuniform float uTime, uIceR;\n${ATMOS_PARS}\n${NOISE_GLSL}
        #if EAU >= 1
          ${EAU_GLSL}
          uniform vec3 uSunDir, uSunCol; uniform vec2 uCloudOff; uniform float uCloudShadow;
        #endif\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float run = uTime * (1.0 - uIceR), sauvage = step(0.001, vVif.y), demi = mix(0.12, vVif.y, sauvage), vif = vVif.x * (1.0 - uIceR), pxe = length(fwidth(vWPr.xz));
          vec2 fl = vec2(vFlow.y * demi, vFlow.x); // en travers, le long
          fl.x += (vnoise(vec2(fl.y * 2.3, fl.x * 5.0 + 7.0)) - 0.5) * 0.05;
          float rive = demi * (1.0 - abs(vFlow.y)), d = rive + (vnoise(vWPr.xz * 9.0) - 0.5) * 0.035;
          float prof = mix(1.0, smoothstep(0.0, 0.1, d), sauvage);
          vec3 haut = mix(diffuseColor.rgb * 1.35, vec3(0.42, 0.55, 0.36), 0.35);              // l'eau claire du bord, où le sable transparaît
          vec3 creux = diffuseColor.rgb * mix(1.0, 0.74, smoothstep(0.35, 0.75, vnoise(vec2(fl.x * 7.0, fl.y * 1.1))) * sauvage);
          diffuseColor.rgb = mix(mix(haut, creux, prof), diffuseColor.rgb, uIceR);
          float net = smoothstep(0.03, 0.008, pxe);                                              // (de loin, les filets fins s'effacent : pas de scintillement)
          float f1 = vnoise(vec2(fl.x * 24.0, fl.y * 2.6 - run * 0.42)), f2 = vnoise(vec2(fl.x * 52.0 + 5.0, fl.y * 5.5 - run * 0.7));
          float filet = smoothstep(0.56, 0.8, f1 * 0.62 + f2 * 0.38);
          float bulle = vnoise(vec2(fl.x * 60.0, fl.y * 9.0 - run * 1.9)) * 0.5 + vnoise(vec2(fl.x * 130.0, fl.y * 24.0 - run * 3.4)) * 0.3 + vnoise(vec2(fl.x * 22.0 + 3.0, fl.y * 16.0 - run * 2.4)) * 0.2;
          float ecume = vif * smoothstep(0.62 - 0.42 * vif, 0.78 - 0.3 * vif, bulle);
          ecume = max(ecume, smoothstep(0.011, 0.001, abs(rive - 0.01 - 0.016 * f1)) * smoothstep(0.5, 0.8, vnoise(vec2(vFlow.y * 3.0, fl.y * 5.0 - run * 0.2))) * smoothstep(0.35, 0.65, f2) * 0.4 * net); // (l'écume des rives : par endroits, déchiquetée)
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + vec3(0.07, 0.1, 0.11), filet * 0.55 * net * (1.0 - uIceR));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.97, 0.98), ecume * 0.9 * (1.0 - uIceR));
          diffuseColor.a *= mix(1.0, max(mix(smoothstep(0.0, 0.03, rive) * mix(0.45, 0.94, prof), 1.0, uIceR * smoothstep(0.0, 0.02, rive)), ecume), sauvage) * (1.0 - vVif.z);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          #if EAU >= 1
            vec2 sl = vaguelettes(vWPr.xz, run, length(fwidth(vWPr.xz))) * 0.06;
            normal = normalize(normal + (viewMatrix * vec4(sl.x, 0.0, sl.y, 0.0)).xyz);
          #endif`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          #if EAU >= 1
            float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
            vec3 nW = (vec4(normal, 0.0) * viewMatrix).xyz;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, cielReflet(reflect(normalize(vWPr - cameraPosition), nW), vWPr.xz, uCloudOff, uCloudShadow), (0.08 + 0.92 * fres) * 0.7 * (1.0 - uIceR));
            vec3 Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
            gl_FragColor.rgb += uSunCol * pow(max(dot(reflect(-normalize(vViewPosition), normal), Lv), 0.0), 140.0) * (0.12 + 0.5 * smoothstep(0.5, 0.9, vnoise(vWPr.xz * 7.0 + uTime * 0.9))) * (1.0 - uIceR); // (des paillettes : une tache pleine blanchissait l'eau et la rive)
          #endif`)
        .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + atmosGLSL('vWPr'));
    };
    m.customProgramCacheKey = () => 'riviere';
    this.pts = new Map(); this.falls = []; this.lits = new Map(); this.bras = []; this.seuils = []; this.portes = new Set(); this.ponts = new Set(); // (ponts : des cases franchies par une route que la grille ne connaît pas)
    this.decorMat = surfaceMaterial({ snow: true, roughness: 0.95 });
    engine.on?.('roads', () => { this.decorSale = true; }); engine.on?.('buildings', () => { this.decorSale = true; }); // (ni roseau ni galet sous un pont ou un quartier)
  }

  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); if (o === this.decor) for (const m of o.children) m.dispose(); else o.geometry.dispose(); }
    for (const c of this.e.grid?.cells || []) c.river = false;
    this.pts = new Map(); this.falls = []; this.lits = new Map(); this.bras = []; this.seuils = []; this.semis = []; this.decor = null;
  }

  /** Les rivières de la carte : chaînes d'indices de cellules de engine.grid, d'amont en aval (les cases d'eau sont sautées ;
   *  la dernière case de terre se jette dans la suivante). */
  build(chains) {
    this.clear();
    const cells = this.e.grid.cells, W = { P: [], F: [], V: [], I: [] }, B = { P: [], K: [], I: [] }, niveau = (c) => Math.max(c.h, this.e.waterLevel || 0);
    // ── les cours : chaque chaîne, la plus longue d'abord ; une autre qui retombe sur des cases déjà prises s'arrête dans la première (elle s'y jette, ou elle en part)
    const pris = new Map(), cours = [], confluents = new Map();
    for (const ch of [...chains].sort((a, b) => b.length - a.length)) {
      const N = ch.map((i, n) => n).filter((n) => cells[ch[n]]?.h >= 0), libre = (n) => N.includes(n) && !pris.has(ch[n]); for (const n of N) cells[ch[n]].river = true;
      for (let k = 0; k < N.length; k++) {
        if (!libre(N[k])) continue; const l = [N[k]]; while (libre(l.at(-1) + 1)) l.push(l.at(-1) + 1); k += l.length - 1; const a = l[0] - 1, b = l.at(-1) + 1;
        const T = this.tracer(ch, l, pris.get(ch[a]), pris.get(ch[b]), confluents); cours.push(T); for (const n of l) pris.set(ch[n], T);
      }
    }
    for (const T of cours) {
      const { S, g } = T;
      // ── le niveau du sol en un point : la pente douce vers une voisine un peu plus haute, le biseau au bord d'une falaise (comme Terrain)
      const bord = (c, m, x, z) => { const dx = (m.x - c.x), dz = (m.z - c.z), l = Math.hypot(dx, dz); return l / 2 - ((x - c.x) * dx + (z - c.z) * dz) / l; };
      const sol = (o, x, z) => { let y = o.c.h; for (const m of o.c.n) { if (!m) continue; const d = bord(o.c, m, x, z), dh = m.h - o.c.h; if (d >= PENTE) continue; const q = Math.max(0, d); if (dh > 1e-4 && dh <= MARCHE && m.h >= 0) y = Math.max(y, o.c.h + dh * (1 - doux(0, PENTE, q))); else if (dh < -MARCHE && (m === o.ap || m === o.av)) y = Math.min(y, o.c.h - (dh < -0.2 ? 0.022 : 0.012) * Math.max(0, 1 - q / 0.061)); } return y; };
      const eauRang = (o, f) => { W.n1 = W.P.length / 3; TRAVERS.forEach(f); rang(W, 5); W.n0 = W.n1; };
      /** L'embouchure : l'eau s'étale et se perd dans la mer. */
      const eventail = (o, ax, az, bas, f0) => { for (const [av, k, fondu] of [[0.16, 1.15, 0.05], [0.32, 1.45, 0.35], [0.55, 1.85, 0.75], [0.8, 2.2, 1]]) eauRang(o, (s) => { W.P.push(o.x + ax * av + o.nx * o.w * k * s, bas, o.z + az * av + o.nz * o.w * k * s); W.F.push(f0 + av, s); W.V.push(0.45 * (1 - fondu), o.w * k, fondu); }); };
      W.n0 = B.n0 = null; let cascade = 0, lit = null; // (cascade : la dernière chute, l'eau bouillonne à son pied)
      /** À un confluent, la distance de (x, z) à l'eau des autres cours (négative : dedans). */
      const autre = (o, x, z) => { let d = 9; for (const q of o.autres) d = Math.min(d, Math.hypot(q.x - x, q.z - z) - q.w); return d; };
      S.forEach((o, i) => {
        const p = S[i - 1], partiel = T.partiel.has(o.c), neuve = !p || p.c !== o.c; o.autres = confluents.has(o.c) ? (neuve ? [...confluents.get(o.c)].filter((X) => X !== T).flatMap((X) => X.S.filter((q) => q.c === o.c)) : p.autres) : null;
        if (!partiel) { if (neuve) this.pts.set(o.c.i, p ? [[p.x, p.z]] : []); this.pts.get(o.c.i).push([o.x, o.z]); } // (chaque case a ses deux bouts)
        if (this.portes.has(o.c)) { if (neuve && p) this.seuils.push([p.x, p.z, p.flot]); W.n0 = B.n0 = null; return; } if (p && neuve && this.portes.has(p.c)) this.seuils.push([p.x, p.z, p.flot]); // (où le courant entre dans une ville, et en sort)
        const y0 = sol(o, o.x, o.z), voisin = o.u < 0.5 ? o.av : o.ap, marche = voisin && Math.abs(voisin.h - o.c.h) > 0.01 && Math.abs(voisin.h - o.c.h) <= MARCHE && voisin.h >= 0 ? Math.hypot(o.x - (o.c.x + voisin.x) / 2, o.z - (o.c.z + voisin.z) / 2) : 9;
        const vif = Math.max(0.85 * (1 - doux(0.02, 0.24, marche)), cascade ? 1 - doux(0, 0.45, o.flot - cascade) : 0); o.vif = vif;
        const leve = LEVEE * (1 - doux(0.87, 1.5, o.porte)); o.y = y0 + 0.0115 + leve; if (neuve) { lit = p && !this.portes.has(p.c) ? [[p.x, p.z, Math.abs(p.c.h - o.c.h) > MARCHE ? o.y : p.y, p.w, p.nx, p.nz]] : []; this.bras.push({ i: o.c.i, lit, av: o.av, ap: o.ap }); if (!partiel) this.lits.set(o.c.i, lit); }
        if (!partiel || autre(o, o.x, o.z) > -0.13) lit.push([o.x, o.z, o.y, o.w, o.nx, o.nz]);
        if (!i && o.av?.h < 0) { // (un bras qui part de la mer)
          const ax = (o.av.x - o.c.x) / (2 * R3), az = (o.av.z - o.c.z) / (2 * R3); for (let q = 0; q <= 4; q++) { const f = q / 4; eauRang(o, (s) => { W.P.push(o.x + ax * 0.03 * f + o.nx * o.w * s, mix(o.y, 0.006, f), o.z + az * 0.03 * f + o.nz * o.w * s); W.F.push(-f * 0.06, s); W.V.push(0.3, o.w, 0); }); }
          eventail(o, ax, az, 0.006, 0); W.n0 = null;
        }
        eauRang(o, (s) => { const x = o.x + o.nx * o.w * s, z = o.z + o.nz * o.w * s; W.P.push(x, sol(o, x, z) + 0.0115 + leve, z); W.F.push(o.flot, s); W.V.push(vif, o.w, (i === 0 && T.nait) || (i === S.length - 1 && T.meurt) ? 1 : partiel ? 1 - doux(-0.07, -0.005, autre(o, x, z)) : 0); });
        // la berge et le lit, d'une rive à l'autre : [écart au milieu, hauteur, couleur, opacité]
        const P = profil(o, g, o.c.biome === 'beach' || o.c.biome === 'desert');
        B.n1 = B.P.length / 3; for (const [a, h, k, op, part] of P) { const x = o.x + o.nx * a, z = o.z + o.nz * a; B.P.push(x, sol(o, x, z) + h + leve * part, z); const d = o.autres ? autre(o, x, z) : 9; B.K.push(...k, (i === 0 && T.nait) || (i === S.length - 1 && T.meurt) ? 0 : op * (d > 0.05 ? 1 : Math.abs(a) > o.w ? doux(-0.015, 0.045, d) : partiel ? doux(-0.06, -0.02, d) : 1)); } rang(B, P.length); B.n0 = B.n1;
        if (o.c.biome !== 'snow') this.semis.push(o);
        // ── au bout de la case : une cascade, ou la mer
        const ap = o.ap; if (o.u !== 1 || !ap || o.c.h - niveau(ap) < 0.045 || this.portes.has(ap)) return; const mer = ap.h < 0, bas = niveau(ap) + (mer ? 0.006 : 0.0115), hy = y0 + 0.0115; if (!mer && hy - bas < MARCHE) return;
        const ax = (ap.x - o.c.x) / (2 * R3), az = (ap.z - o.c.z) / (2 * R3), chute = Math.min(0.09, 0.03 + (hy - bas) * 0.12); let flot = o.flot;
        for (let q = 1; q <= 6; q++) { const f = q / 6, av = chute * Math.sqrt(f), yy = mix(hy, bas, f * f * 0.5 + f * 0.5); flot = o.flot + (hy - yy) * 1.2; const wl = o.w * (1 - 0.06 * f); eauRang(o, (s) => { W.P.push(o.x + ax * av + o.nx * wl * s, yy, o.z + az * av + o.nz * wl * s); W.F.push(flot, s); W.V.push(mer ? 0.75 : 1, o.w, 0); }); }
        if (mer) eventail(o, ax, az, bas, flot);
        else cascade = o.flot;
        this.falls.push({ x: o.x + ax * chute, y: niveau(ap) + 0.02, z: o.z + az * chute });
        W.n0 = B.n0 = null;
      });
    }
    for (const m of this.maillages(W, B)) this.group.add(m); this.decorSale = true;
  }
  /** Le lit (dessous) et l'eau (après la mer, où l'embouchure se fond). */
  maillages(W, B) {
    const l = []; for (const [T, mat, attrs, ordre] of [[B, this.bankMat, [['color', B.K, 4]], -2], [W, this.waterMat, [['aFlow', W.F, 2], ['aVif', W.V, 3]], 2.5]]) if (T.I.length) { const m = new THREE.Mesh(geometrie(T, attrs), mat); m.receiveShadow = T === B; m.renderOrder = ordre; l.push(m); }
    return l;
  }

  /** Les fleuves d'un centre-ville posé sur la case c (fleuves : userData.fleuves de son modèle, villes_plan.js : [[x, z, y, demi-largeur], …] d'amont en aval, dans son repère) :
   *  la même eau et le même lit que dehors ; entre ses quais, sans berge ; au-delà (apothème > 0,75), la berge de la campagne. Rend [lit, eau], dans le repère du modèle. */
  traverser(c, fleuves) {
    const W = { P: [], F: [], V: [], I: [] }, B = { P: [], K: [], I: [] }, apo = (x, z) => Math.max(...[0, 1, 2].map((k) => Math.abs(x * Math.cos(k * Math.PI / 3) + z * Math.sin(k * Math.PI / 3)))), sable = c.biome === 'beach' || c.biome === 'desert';
    const entier = (P) => [P[0], P.at(-1)].every(([x, z]) => apo(x, z) > 0.86), sol = (r) => 0.0315 * (1 - doux(0.8, 0.866, r)) - 0.004; // (sol : la lisière de raccords.js)
    fleuves.forEach((P, f) => {
      const n = P.length, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      // le courant continue celui de dehors, à l'entrée et à la sortie
      const seuil = ([x, z]) => this.seuils.find((s) => Math.hypot(s[0] - c.x - x, s[1] - c.z - z) < 0.12)?.[2], F0 = seuil(P[0]), F1 = seuil(P[n - 1]), total = L[n - 1], a0 = F0 ?? (F1 ?? total) - total, a1 = F1 ?? a0 + total;
      const autres = entier(P) ? [] : fleuves.filter((_, k) => k !== f), autre = (x, z) => Math.min(9, ...autres.flatMap((Q) => Q.map((q) => Math.hypot(q[0] - x, q[1] - z) - q[3]))); // (un bras se fond dans le fleuve qu'il rejoint)
      W.n0 = B.n0 = null;
      P.forEach(([x, z, y, w], i) => {
        const p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, flot = mix(a0, a1, L[i] / total), r = apo(x, z), quai = r < 0.75;
        W.n1 = W.P.length / 3; for (const s of TRAVERS) { const X = x + nx * w * s, Z = z + nz * w * s; W.P.push(X, y + 0.0015, Z); W.F.push(flot, s); W.V.push(0, mix(w, Math.max(w, 0.1), 1 - doux(0.7, 0.86, r)), 1 - doux(-0.07, -0.005, autre(X, Z))); } rang(W, 5); W.n0 = W.n1;
        const T = profil({ w, flot, bd: [0.05, 0.05] }, 3, sable); B.n1 = B.P.length / 3;
        for (const [a, h, k, op, part] of T) { const hors = Math.abs(a) > w, e = quai && hors ? w * Math.sign(a) : a, X = x + nx * e, Z = z + nz * e, s = sol(apo(X, Z)); B.P.push(X, Math.max(quai ? 0.0265 : -9, mix(s, y - 0.0075, part) + h), Z); B.K.push(...(hors ? k : k.map((v, j) => mix(v, FOND[j] * 0.7, 1 - doux(0.72, 0.84, r)))), (quai && hors ? 0 : op) * doux(-0.06, -0.02, autre(X, Z))); } rang(B, T.length); B.n0 = B.n1;
      });
    });
    const l = this.maillages(W, B), eau = l[1]; eau.onBeforeRender = () => { this.waterMat.depthWrite = true; }; eau.onAfterRender = () => { this.waterMat.depthWrite = false; }; return l; // (la nuit, le halo de lumière de la ville reste sous l'eau)
  }

  /** Un cours : les cases ch[l…], et le bout qui le relie à un autre (depuis : celui dont il part, vers : celui où il se jette). Rend { S : ses points, de l'amont à l'aval —
   *  x, z, c (la case), u (0 à 1 dans la case), flot, av, ap, nx, nz (le travers), tourne, w, bd —, g, entieres, partiel }. */
  tracer(ch, l, depuis, vers, confluents) {
    const cells = this.e.grid.cells, niveau = (c) => Math.max(c.h, this.e.waterLevel || 0), large = ch.large || 1, K = [], tenir = [], raide = (a, b) => this.portes.has(a) || this.portes.has(b) || Math.abs(niveau(a) - niveau(b)) > MARCHE || b.h < 0;
    const entieres = l.map((n) => [cells[ch[n]], n]), terre = [...(depuis ? [[cells[ch[l[0] - 1]], l[0] - 1, 'depart']] : []), ...entieres, ...(vers ? [[cells[ch[l.at(-1) + 1]], l.at(-1) + 1, 'arrivee']] : [])];
    /** Dans la case c, le point de l'autre cours où celui-ci le touche : un peu en aval (sens 1) ou en amont (-1) du plus proche de P. */
    const touche = (T, c, P, sens) => { const l = T.S.filter((o) => o.c === c), k = l.reduce((m, o, i) => (Math.hypot(o.x - P[0], o.z - P[1]) < Math.hypot(l[m].x - P[0], l[m].z - P[1]) ? i : m), 0), o = l[Math.max(1, Math.min(l.length - 2, k + sens * Math.round(l.length * 0.22)))]; return [o.x, o.z]; };
    // une courbe lisse par le milieu des bords communs ; d'équerre au bord d'une ville ou d'une cascade
    terre.forEach(([c, n, role], k) => {
      const av = role === 'depart' ? null : cells[ch[n - 1]], ap = role === 'arrivee' ? null : cells[ch[n + 1]], milieu = (o) => [(c.x + o.x) / 2, (c.z + o.z) / 2], loin = (o, k) => [c.x + (c.x - o.x) * k, c.z + (c.z - o.z) * k], col = c.col ?? c.q, row = c.row ?? c.r;
      const A = role === 'depart' ? touche(depuis, c, milieu(ap), -1) : av ? milieu(av) : ap ? loin(ap, 0.13) : [c.x + 0.2, c.z - 0.2], Z = role === 'arrivee' ? touche(vers, c, milieu(av), 1) : ap ? milieu(ap) : av ? loin(av, 0.13) : [c.x - 0.15, c.z + 0.15]; // (une source, un étang : droit devant)
      const M = [c.x + (hache(col, row, 5) - 0.5) * 0.4, c.z + (hache(col, row, 6) - 0.5) * 0.4], droit = (P, o) => [P[0] + (c.x - o.x) * 0.085, P[1] + (c.z - o.z) * 0.085]; // (un point juste après le bord, droit devant)
      if (role) (confluents.get(c) || confluents.set(c, new Set()).get(c)).add(role === 'depart' ? depuis : vers);
      if (!k) K.push(A); tenir.push([K.length - 1, c]); if (av && raide(c, av)) K.push(droit(A, av));
      if (!role) K.push([0.25 * A[0] + 0.5 * M[0] + 0.25 * Z[0], 0.25 * A[1] + 0.5 * M[1] + 0.25 * Z[1]]); if (ap && raide(c, ap)) K.push(droit(Z, ap)); K.push(Z); tenir.at(-1).push(K.length - 1, av, ap);
    });
    const courbe = new THREE.CatmullRomCurve3(K.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), t = (k) => k / (K.length - 1), S = [], v = new THREE.Vector3(); let flot = 0;
    tenir.forEach(([a, c, b, av, ap], k) => {
      const N = Math.max(12, (b - a) * 6);
      for (let q = k ? 1 : 0; q <= N; q++) {
        courbe.getPoint(t(a + (b - a) * q / N), v); const p = S.at(-1); if (p) flot += Math.hypot(v.x - p.x, v.z - p.z); S.push({ x: v.x, z: v.z, c, k, u: q / N, flot, av, ap });
      }
    });
    const L = flot || 1, n = S.length;
    S.forEach((o, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; o.nx = -(b.z - a.z) / l; o.nz = (b.x - a.x) / l; });
    // la courbure (de quel côté tourne le cours) : la grève est au creux du méandre
    S.forEach((o, i) => { const a = S[Math.max(0, i - 5)], b = S[Math.min(n - 1, i + 5)]; o.tourne = Math.max(-1, Math.min(1, ((b.x + a.x - 2 * o.x) * o.nx + (b.z + a.z - 2 * o.z) * o.nz) * 14)); });
    const g = ch[0] * 7, dernier = S.at(-1).ap, mer = dernier?.h < 0, source = !depuis && !(S[0].av?.h < 0);
    for (const o of S) {
      const aval = mer ? L - o.flot : 9, amont = source ? o.flot : 9; let w = mix(0.03, 0.115, doux(0, 1.2, amont)) + 0.075 * doux(1, 9, amont) + 0.03 * doux(3.5, 0, aval); w *= (1 + 0.13 * onde(o.flot * 1.7, g) + 0.08 * onde(o.flot * 4.3, g + 1)) * large;
      let bd = [1, -1].map((s) => (0.07 + 0.03 * onde(o.flot * 2.6, g + 2 + s) + 0.055 * Math.max(0, o.tourne * s) - 0.02 * Math.max(0, -o.tourne * s)) * Math.min(1, w / 0.1));
      o.porte = 9; for (const P of this.portes) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < 1.9 && o.c !== P) { const f = doux(0.87, 1.7, d); o.porte = Math.min(o.porte, d); w = Math.min(w, mix(0.08, w, f)); bd = bd.map((b) => mix(0.05, b, f)); } }
      Object.assign(o, { w, bd });
    }
    for (let i = n - 1; i > 0; i--) if (this.portes.has(S[i - 1].c) && !this.portes.has(S[i].c)) { const { x, z, flot, nx, nz } = S[i - 1]; S.splice(i, 0, { ...S[i], x, z, flot, nx, nz, u: 0 }); } // (à la sortie d'une ville, le cours reprend juste au bord)
    const T = { S, g, entieres, partiel: new Set(terre.filter(([, , r]) => r).map(([c]) => c)), nait: source, meurt: !dernier && !vers }; for (const c of T.partiel) confluents.get(c).add(T);
    return T;
  }

  /** Les galets et les roseaux des rives, toujours les mêmes ; pas sous un pont, un quartier ni une voie. */
  semer() {
    const libre = (c) => !(c.road || c.building || c.rail || c.tram || this.ponts.has(c)), sig = SAISON.v + ':' + [...new Set(this.semis.map(o => o.c))].filter(c => !libre(c)).map(c => c.i).join(); this.decorSale = false; this.saison = SAISON.v;
    if (this.decor && this.sig === sig) return; this.sig = sig; // (une route posée ailleurs : rien à refaire)
    if (this.decor) { this.group.remove(this.decor); for (const m of this.decor.children) m.dispose(); } this.decor = null; if (!this.semis.length) return;
    const F = this.formes ||= { galet: new Geo().ball(1, 0xffffff, { sy: 0.62 }, 0).build(), roseau: roseau(), touffe: touffe() }, L = { galet: [], roseau: [], touffe: [] }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
    const GALETS = [0xb9b2a4, 0x9a948a, 0xcfc8b8, 0x857d72, 0xa8a08c];
    for (const o of this.semis) {
      if (!libre(o.c)) continue; const rng = makeRng('rive' + Math.round(o.x * 50) + ',' + Math.round(o.z * 50)), sable = o.c.biome === 'beach' || o.c.biome === 'desert';
      for (const s of [1, -1]) {
        const b = o.bd[s > 0 ? 0 : 1], dedans = o.tourne * s, y = o.c.h; if (o.w < 0.03) continue;
        const mettre = (genre, ecart, t, haut, c) => { const g = (rng() - 0.5) * 0.06, x = o.x + o.nx * s * ecart + o.nz * g, z = o.z + o.nz * s * ecart - o.nx * g; if (o.autres?.some((v) => Math.hypot(v.x - x, v.z - z) < v.w + 0.01)) return; L[genre].push([x, y + haut, z, rng() * 6.28, t, c, rng()]); };
        for (let k = 0; k < 3; k++) if (rng() < 0.2 + (o.w < 0.06 ? 0.6 : 0) + 0.5 * o.vif + 0.2 * Math.max(0, dedans)) mettre('galet', o.w + (rng() < 0.35 + 0.4 * o.vif ? -rng() * 0.05 : rng() * b * 0.8), 0.005 + rng() ** 4 * 0.022, 0.012, GALETS[Math.floor(rng() * GALETS.length)]);
        const touffu = doux(0.45, 0.7, 0.5 + 0.5 * onde(o.flot * 0.9, 31 + s)); // (les roseaux vont par bouquets, là où l'eau est calme)
        if (!sable && o.vif < 0.2) for (let k = 0; k < 3; k++) if (rng() < touffu * 0.6) mettre('roseau', o.w - 0.03 + rng() * 0.05, 0.06 + rng() * 0.055, 0.004, 'reed');
        if (!sable && rng() < 0.3) mettre('touffe', o.w + b * (0.7 + rng() * 0.6), 0.028 + rng() * 0.026, 0.006, 'tuft');
      }
    }
    this.decor = new THREE.Group(); this.decor.name = 'rives'; const c = new THREE.Color(), saison = SAISON.v;
    for (const [genre, l] of Object.entries(L)) { if (!l.length) continue; const M = new THREE.InstancedMesh(F[genre], this.decorMat, l.length); M.receiveShadow = true; M.frustumCulled = false; M.userData.noAO = true;
      l.forEach(([x, y, z, a, t, col, h], i) => { let k = 1; if (typeof col === 'string') { [col, k] = saisonne(col, { color: col === 'reed' ? 0x86a848 : 0x7fae45, dx: h, dz: x % 1, s: 1 }, saison); } m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(UP, a), new THREE.Vector3(t, t * k * (genre === 'galet' ? 1 : 0.85 + h * 0.35), t)); M.setMatrixAt(i, m); M.setColorAt(i, c.set(col).multiplyScalar(0.88 + h * 0.24)); }); this.decor.add(M); }
    this.group.add(this.decor);
  }

  update() {
    const n = this.e.q.eau ?? 0;
    if (n !== this.eau) { this.eau = this.waterMat.defines.EAU = n; this.waterMat.needsUpdate = true; }
    const pres = !(this.e.rig?.dist > 26); if (pres && this.semis?.length && (this.decorSale || this.saison !== SAISON.v)) this.semer(); if (this.decor) this.decor.visible = pres;
  }

  /** Les points du tracé des rivières, par case ([x, z]). */
  points() { return this.pts; }

  /** Teintes de l'eau (0 à 1) : crue (boueuse), pollution, gel (blanchit, le courant s'arrête), hiver (eau pâle). La neige
   *  sur les berges est celle du moteur. */
  setTint({ flood = 0, dirty = 0, ice = 0, winter = 0 } = {}) {
    this.waterMat.color.copy(EAU).lerp(HIVER, Math.max(ice, winter)).lerp(GEL, ice * 0.6).lerp(CRUE, flood * 0.7).lerp(SALE, dirty * 0.65);
    this.u.uIceR.value = Math.min(1, ice * 1.2);
  }
}

/** Un bouquet de roseaux haut de 1 : des feuilles fines qui s'écartent, deux massettes. */
function roseau() {
  const g = new Geo(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 + (i % 3) * 0.07, h = 0.62 + (i * 37 % 10) * 0.035; g.cone(0.028, h, 3, 0xffffff, { x: Math.cos(a) * r, z: Math.sin(a) * r, rx: Math.sin(a) * 0.22, rz: -Math.cos(a) * 0.22 }); }
  for (const [x, z, h] of [[0.03, 0.02, 0.86], [-0.08, 0.05, 0.74]]) { g.cyl(0.01, 0.012, h, 3, 0xe0d8b0, { x, z }); g.cyl(0.03, 0.03, 0.17, 5, 0x6a4326, { x, y: h - 0.05, z }); }
  return g.build();
}
/** Une touffe d'herbe haute de 1. */
function touffe() { const g = new Geo(); for (let i = 0; i < 7; i++) { const a = i * 2.4; g.cone(0.09, 0.6 + (i * 29 % 10) * 0.04, 3, 0xffffff, { x: Math.cos(a) * 0.14, z: Math.sin(a) * 0.14, rx: Math.sin(a) * 0.45, rz: -Math.cos(a) * 0.45 }); } return g.build(); }

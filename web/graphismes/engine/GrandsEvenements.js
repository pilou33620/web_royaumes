// Le décor des grands événements (joués par QuartiersVie) : les Jeux autour du stade, l'Exposition universelle sur la place du centre-ville.
// Ni anneaux ni emblème réel. Un seul appel de dessin pour le décor, un pour ce qui s'allume, un par couleur de foule.
const VIFS = [0xe0524a, 0xf0b93a, 0x3a7fd0, 0x4cae62, 0xc85aa8], SOL = 0.025, TOUR = Math.PI * 2;
/** Un mât et son drapeau de deux couleurs, à l'angle a et à la distance d. */
function drapeau(p, a, d, k, h = 0.2) {
  const x = Math.sin(a) * d, z = Math.cos(a) * d, c = VIFS[k % 5], c2 = VIFS[(k + 2) % 5];
  p.box(0.005, h, 0.005, 0xb9bec6, { x, y: SOL, z }); p.box(0.05, 0.017, 0.003, c, { x: x + 0.027, y: SOL + h - 0.018, z }); p.box(0.05, 0.017, 0.003, c2, { x: x + 0.027, y: SOL + h - 0.035, z });
}
/** Les Jeux : dix-huit drapeaux autour du stade, la vasque et sa flamme, trois marches du podium, la foule qui entre par les six rues. */
export function jeux(decor, lueur, gens) {
  const A = Math.PI / 6 * 5, D = 0.7, x = Math.sin(A) * D, z = Math.cos(A) * D; // (la vasque, vers un coin de la case : loin des rues)
  decor(p => {
    for (let k = 0; k < 18; k++) if (k % 3 !== 1) drapeau(p, k / 18 * TOUR, 0.76, k); // (le milieu des bords : les rues)
    p.cyl(0.012, 0.022, 0.17, 8, 0xd8d3c8, { x, y: SOL, z }); p.cyl(0.05, 0.018, 0.03, 12, 0xc9a24a, { x, y: SOL + 0.17, z });
    [[0, 0.05, 0xf0b93a], [-0.05, 0.034, 0xc6ccd4], [0.05, 0.022, 0xb9793f]].forEach(([dx, h, c]) => { p.box(0.045, h, 0.045, c, { x: -x + dx, y: SOL, z }); });
  });
  decor(p => { p.cone(0.024, 0.075, 8, 0xff8a2a, { x, y: SOL + 0.195, z }); p.cone(0.013, 0.05, 8, 0xffd36a, { x, y: SOL + 0.2, z: z + 0.012 }); }, lueur);
  gens(48, VIFS, k => { const a = (k % 6 + 0.5) * TOUR / 6 + (k % 3 - 1) * 0.07, v = 0.05 + (k % 4) * 0.008; return (s) => { const u = (k * 0.137 + s * v) % 1, d = 0.96 - u * 0.44; return [Math.sin(a) * d, Math.cos(a) * d]; }; }); // (toujours de nouveaux spectateurs)
}
/** L'Exposition universelle : une grande sphère, six pavillons à dôme de couleurs, des drapeaux, les visiteurs qui font le tour. */
export function expo(decor, lueur, gens) {
  decor(p => {
    p.cyl(0.03, 0.045, 0.03, 12, 0xd8d3c8, { y: SOL }); p.ball(0.058, 0x4a86c0, { y: SOL + 0.085 });
    for (let k = 0; k < 6; k++) { const a = (k + 0.5) * TOUR / 6, x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.2; p.cyl(0.036, 0.036, 0.034, 10, 0xe6dfd0, { x, y: SOL, z }); p.ball(0.034, VIFS[k % 5], { x, y: SOL + 0.034, z }); drapeau(p, k * TOUR / 6, 0.2, k, 0.13); }
  });
  decor(p => { for (let k = 0; k < 24; k++) { const a = k / 24 * TOUR; p.ball(0.0045, k % 2 ? 0xffe2a0 : 0xa8d8ff, { x: Math.sin(a) * 0.063, y: SOL + 0.085 + Math.sin(a * 2) * 0.02, z: Math.cos(a) * 0.063 }, 0); p.ball(0.004, 0xffd98a, { x: Math.sin(a) * 0.155, y: SOL + 0.012, z: Math.cos(a) * 0.155 }, 0); } }, lueur);
  gens(40, VIFS, k => (s) => { const a = k * 0.62 + s * (0.05 + (k % 3) * 0.02) * (k % 2 ? 1 : -1), d = k % 3 ? 0.11 + (k % 4) * 0.012 : 0.255; return [Math.sin(a) * d, Math.cos(a) * d]; });
}

//! La carte « France en archipel » de web_engine_3D (`src/archipel/carte.js`) : douze îles-villes à leur place sur la carte
//! de France, la Corse, leurs massifs et leurs fleuves. Mêmes villes, mêmes îles, mêmes fleuves que le moteur (rayons d'île,
//! fleuves en rayons d'île), ramenés à la grille du jeu selon la taille choisie. Le reste (forêts, plages, gisements, biomes)
//! vient de `Carte::generer`, comme pour les autres formes.

use crate::carte::{Carte, Terrain, SQ3};
use crate::hasard::Bruit;

/// Une île-ville : longitude, latitude, population (millions), rotation de l'île, aspect, massifs [dx, dz, rayon, hauteur].
pub struct Ville {
    pub nom: &'static str,
    lon: f64,
    lat: f64,
    pop: f64,
    rot: f64,
    asp: (f64, f64),
    mont: &'static [(f64, f64, f64, f64)],
}

const fn v(nom: &'static str, lon: f64, lat: f64, pop: f64, rot: f64, asp: (f64, f64), mont: &'static [(f64, f64, f64, f64)]) -> Ville {
    Ville { nom, lon, lat, pop, rot, asp, mont }
}

pub const VILLES: [Ville; 12] = [
    v("Paris", 2.35, 48.86, 2.1, 0.25, (1.1, 0.85), &[]),
    v("Marseille", 5.37, 43.3, 0.87, 0.9, (1.0, 0.9), &[(0.35, 0.3, 0.35, 0.8)]),
    v("Lyon", 4.84, 45.76, 0.52, 1.3, (1.1, 0.85), &[(-0.35, 0.0, 0.4, 1.0)]),
    v("Toulouse", 1.44, 43.6, 0.51, 0.5, (1.1, 0.85), &[]),
    v("Nice", 7.27, 43.7, 0.34, 0.4, (1.1, 0.85), &[(-0.1, -0.55, 0.6, 3.3)]),
    v("Nantes", -1.55, 47.22, 0.32, -0.4, (1.1, 0.85), &[]),
    v("Montpellier", 3.55, 43.61, 0.3, 1.2, (1.1, 0.85), &[(0.0, -0.55, 0.4, 0.9)]),
    v("Strasbourg", 7.75, 48.58, 0.29, 1.25, (1.1, 0.85), &[(-0.55, 0.0, 0.45, 1.7)]),
    v("Bordeaux", -0.58, 44.84, 0.26, 1.0, (1.1, 0.85), &[]),
    v("Lille", 3.06, 50.63, 0.23, 0.4, (1.1, 0.85), &[]),
    v("Bayonne", -1.475, 43.49, 0.052, 0.5, (1.1, 0.85), &[(0.1, 0.65, 0.5, 2.0)]),
    v("Clermont-Ferrand", 3.09, 45.78, 0.147, 0.9, (1.1, 0.85), &[(-0.3, -0.1, 0.3, 1.7), (0.15, 0.25, 0.28, 1.4), (-0.05, 0.5, 0.25, 1.5)]),
];
const CORSE: (f64, f64) = (7.8, 42.25);

/// Les fleuves de chaque île, en rayons d'île depuis son centre (de la source à la mer).
const FLEUVES: [(&str, &[&[(f64, f64)]]); 11] = [
    ("Paris", &[&[(1.4, 0.9), (0.5, 0.5), (0.0, 0.1), (-0.5, 0.3), (-1.0, 0.1), (-1.7, -0.3)], &[(1.4, -0.3), (0.8, 0.15), (0.3, 0.4)]]),
    ("Lyon", &[&[(0.0, -1.4), (0.05, -0.4), (0.1, 0.3), (0.0, 1.4)], &[(-0.9, -1.2), (-0.4, -0.4), (0.05, 0.05)]]),
    ("Toulouse", &[&[(-1.2, 1.1), (-0.3, 0.4), (0.15, 0.0), (0.5, -0.5), (1.3, -1.1)]]),
    ("Nice", &[&[(-0.7, -1.4), (-0.55, -0.4), (-0.7, 0.4), (-0.8, 1.6)], &[(0.4, -1.4), (0.25, -0.4), (0.2, 0.4), (0.25, 1.5)]]),
    ("Nantes", &[&[(1.5, -0.1), (0.8, 0.2), (0.0, 0.0), (-0.8, 0.25), (-1.7, 0.1)], &[(0.1, -1.3), (0.1, -0.5), (0.0, 0.0)]]),
    ("Montpellier", &[&[(-0.2, -1.4), (-0.1, -0.4), (0.15, 0.4), (0.1, 1.6)]]),
    ("Strasbourg", &[&[(0.7, -1.4), (0.65, -0.4), (0.7, 0.4), (0.65, 1.4)], &[(-0.1, 1.3), (-0.15, 0.4), (0.1, 0.0), (0.4, -0.6), (0.7, -1.1)]]),
    ("Bordeaux", &[&[(1.5, 1.2), (0.8, 0.7), (0.2, 0.15), (-0.3, -0.25), (-0.75, -0.65), (-1.2, -1.05), (-1.65, -1.5)], &[(1.7, -0.2), (1.0, -0.45), (0.35, -0.45), (-0.3, -0.28)]]),
    ("Lille", &[&[(-1.2, 0.6), (-0.5, 0.2), (0.2, 0.0), (1.2, -0.5)]]),
    ("Bayonne", &[&[(1.5, -0.2), (0.7, 0.1), (0.0, 0.0), (-0.7, -0.1), (-1.5, -0.2)]]),
    ("Clermont-Ferrand", &[&[(0.6, 1.5), (0.45, 0.3), (0.5, -0.5), (0.2, -1.5)]]),
];

/// Une île dans les coordonnées du moteur (centre, rayon, rotation, aspect, massifs) ; `ville` : son rang dans VILLES (la Corse : aucun).
struct Ile {
    x: f64,
    z: f64,
    rad: f64,
    rot: f64,
    asp: (f64, f64),
    mont: &'static [(f64, f64, f64, f64)],
    ville: Option<usize>,
}

/// La mer à laisser entre deux îles, en cases du jeu.
const BRAS_DE_MER: f64 = 5.0;

/// Les îles à leur place (grossies pour le jeu), repoussées jusqu'à laisser un bras de mer entre elles en restant près de leur place.
fn iles(taille: &str) -> Vec<Ile> {
    let (ech, cos, lon0, lat0) = (21.0, (46.2f64).to_radians().cos(), 1.8, 46.2);
    let place = |lon: f64, lat: f64| ((lon - lon0) * cos * ech, (lat0 - lat) * ech);
    let mut v: Vec<Ile> = VILLES.iter().enumerate().map(|(i, c)| {
        let (x, z) = place(c.lon, c.lat);
        Ile { x, z, rad: 10.8 + 3.4 * c.pop.sqrt(), rot: c.rot, asp: c.asp, mont: c.mont, ville: Some(i) }
    }).collect();
    let (x, z) = place(CORSE.0, CORSE.1);
    v.push(Ile { x, z, rad: 9.0, rot: 1.5, asp: (1.3, 0.55), mont: &[(0.0, 0.0, 0.5, 3.6), (0.3, 0.25, 0.35, 2.4), (-0.3, -0.25, 0.35, 2.4)], ville: None });
    for i in v.iter_mut() {
        i.rad *= grosseur(taille);
    }
    let depart: Vec<(f64, f64)> = v.iter().map(|i| (i.x, i.z)).collect();
    let mer = BRAS_DE_MER / echelle(taille); // (en unités du moteur)
    for _ in 0..200 {
        for a in 0..v.len() {
            for b in a + 1..v.len() {
                let (dx, dz) = (v[b].x - v[a].x, v[b].z - v[a].z);
                let d = dx.hypot(dz).max(0.01);
                let min = (v[a].rad + v[b].rad) * 1.3 + mer; // (1,3 : l'aspect et le bruit des côtes débordent du rayon)
                if d < min {
                    let f = (min - d) / 2.0 / d;
                    v[a].x -= dx * f;
                    v[a].z -= dz * f;
                    v[b].x += dx * f;
                    v[b].z += dz * f;
                }
            }
        }
        for (i, &(x0, z0)) in v.iter_mut().zip(&depart) {
            i.x += (x0 - i.x) * 0.015;
            i.z += (z0 - i.z) * 0.015;
        }
    }
    v
}

/// Les îles du jeu sont un peu plus grosses que celles du moteur (mêmes places) : de quoi bâtir une ville en quartiers et ses
/// exploitations ; un bras de mer reste entre deux îles (`relief`).
fn grosseur(taille: &str) -> f64 {
    if taille == "petite" { 1.15 } else { 1.25 }
}

/// Unités du moteur par unité de la grille du jeu (une case a un rayon de 1), selon la taille de la carte.
fn echelle(taille: &str) -> f64 {
    match taille {
        "petite" => 0.36,
        "grande" => 0.55,
        _ => 0.45,
    }
}

/// Le coin nord-ouest de la carte (coordonnées du moteur) et ses dimensions en cases.
fn cadre(iles: &[Ile], taille: &str) -> (f64, f64, i32, i32) {
    let s = echelle(taille);
    let marge = |i: &Ile| i.rad * 1.25 + 4.0;
    let x0 = iles.iter().map(|i| i.x - marge(i)).fold(f64::MAX, f64::min);
    let x1 = iles.iter().map(|i| i.x + marge(i)).fold(f64::MIN, f64::max);
    let z0 = iles.iter().map(|i| i.z - marge(i)).fold(f64::MAX, f64::min);
    let z1 = iles.iter().map(|i| i.z + marge(i)).fold(f64::MIN, f64::max);
    (x0, z0, ((x1 - x0) * s / SQ3).ceil() as i32 + 1, ((z1 - z0) * s / 1.5).ceil() as i32 + 1)
}

pub fn dimensions(taille: &str) -> (i32, i32) {
    let (_, _, l, h) = cadre(&iles(taille), taille);
    (l, h)
}

/// La case de la grille où tombe un point du moteur.
fn reperes(iles: &[Ile], m: &Carte, taille: &str) -> impl Fn(f64, f64) -> Option<usize> {
    let (x0, z0, _, _) = cadre(iles, taille);
    let (s, l, h) = (echelle(taille), m.l, m.h);
    move |x: f64, z: f64| {
        let (gx, gz) = ((x - x0) * s, (z - z0) * s);
        let r = (gz / 1.5).round() as i32;
        let c = (gx / SQ3 - 0.5 * (r & 1) as f64).round() as i32;
        (c >= 0 && r >= 0 && c < l && r < h).then(|| (r * l + c) as usize)
    }
}

/// Le relief de la carte, déjà dimensionnée (`dimensions`) : la mer partout, les îles en plaine, leurs massifs en collines et
/// montagnes, leurs fleuves.
pub fn relief(m: &mut Carte, taille: &str, graine: u64) {
    let iles = iles(taille);
    let (x0, z0, _, _) = cadre(&iles, taille);
    let s = echelle(taille);
    let moteur = |c: usize, m: &Carte| { let (x, z) = m.cases[c].pos(); (x0 + x / s, z0 + z / s) };
    let (be, bx) = (Bruit::new(graine.wrapping_add(707)), Bruit::new(graine.wrapping_add(808)));
    let tourne = |x: f64, z: f64, a: f64| (x * a.cos() + z * a.sin(), -x * a.sin() + z * a.cos());
    let n = m.cases.len();
    let mut ile_de = vec![usize::MAX; n];
    for c in 0..n {
        let (x, z) = moteur(c, m);
        let k = &mut m.cases[c];
        k.t = Terrain::Profond;
        k.alt = -1.0;
        for (ii, i) in iles.iter().enumerate() {
            let (dx, dz) = tourne(x - i.x, z - i.z, i.rot);
            let f = (dx / i.asp.0).hypot(dz / i.asp.1) / i.rad * (1.0 + 0.42 * (be.octaves(x * 0.2, z * 0.2, 3) - 0.5) * 2.0);
            if f < 1.0 {
                k.t = Terrain::Plaine;
                k.alt = (0.2 + (1.0 - f) * 0.3) as f32;
                ile_de[c] = ii;
            }
        }
    }
    // au moins deux cases de mer entre deux îles : la terre à deux cases d'une autre île redevient la mer
    let avant = ile_de.clone();
    for c in 0..n {
        if avant[c] != usize::MAX && m.rayon(c, 2).iter().any(|&v| avant[v] != usize::MAX && avant[v] != avant[c]) {
            m.cases[c].t = Terrain::Profond;
            m.cases[c].alt = -1.0;
            ile_de[c] = usize::MAX;
        }
    }
    // massifs : collines, puis montagnes au-dessus de 1,6 (les hauteurs du moteur)
    for (ii, i) in iles.iter().enumerate() {
        for &(dx, dz, r, haut) in i.mont {
            let (ox, oz, rr) = (i.x + dx * i.rad, i.z + dz * i.rad, r * i.rad);
            for c in 0..n {
                if ile_de[c] != ii {
                    continue;
                }
                let (x, z) = moteur(c, m);
                let d = (x - ox).hypot(z - oz) / rr;
                if d > 1.0 {
                    continue;
                }
                let h = 0.28 + (haut - 0.28) * (1.0 - d).powf(0.9) + (bx.octaves(x * 0.4, z * 0.4, 2) - 0.5) * 0.4;
                let k = &mut m.cases[c];
                k.alt = k.alt.max(h as f32);
                if h >= 1.6 {
                    k.t = Terrain::Montagne;
                } else if h >= 0.5 && k.t != Terrain::Montagne {
                    k.t = Terrain::Colline;
                }
            }
        }
    }
    let case_a = reperes(&iles, m, taille);
    // fleuves : la suite des cases traversées, jusqu'à la mer
    let mut chaines = Vec::new();
    for i in &iles {
        let Some(vi) = i.ville else { continue };
        let Some((_, fl)) = FLEUVES.iter().find(|f| f.0 == VILLES[vi].nom) else { continue };
        for p in fl.iter() {
            let mut cases: Vec<usize> = Vec::new();
            for w in p.windows(2) {
                let ((ax, az), (bx, bz)) = (w[0], w[1]);
                let pas = (((bx - ax).hypot(bz - az) * i.rad * s / 0.5).ceil() as usize).max(2);
                for t in 0..=pas {
                    let t = t as f64 / pas as f64;
                    if let Some(c) = case_a(i.x + (ax + (bx - ax) * t) * i.rad, i.z + (az + (bz - az) * t) * i.rad) {
                        if cases.last() != Some(&c) && !cases.contains(&c) {
                            cases.push(c);
                        }
                    }
                }
            }
            // la source sur l'île ; le cours s'arrête à la première eau (la mer, ou un fleuve déjà tracé)
            let Some(debut) = cases.iter().position(|&c| m.cases[c].terre()) else { continue };
            let mut chaine = Vec::new();
            for &c in &cases[debut..] {
                chaine.push(c);
                if !m.cases[c].terre() || m.cases[c].riviere {
                    break;
                }
            }
            if chaine.len() < 3 {
                continue;
            }
            for &c in &chaine {
                if m.cases[c].terre() && m.cases[c].t != Terrain::Montagne {
                    m.cases[c].riviere = true;
                }
            }
            chaines.push(chaine);
        }
    }
    m.rivieres = chaines;
}

/// La case du centre de chaque ville, dans l'ordre de VILLES : près de sa place, une plaine hors du fleuve, avec de la terre où bâtir autour.
pub fn centres(m: &Carte, taille: &str) -> Vec<usize> {
    let iles = iles(taille);
    let case_a = reperes(&iles, m, taille);
    // le centre de chaque ville : près de sa place, une plaine hors du fleuve, avec de la terre où bâtir autour
    VILLES.iter().enumerate().map(|(vi, _)| {
        let i = iles.iter().find(|i| i.ville == Some(vi)).unwrap();
        let vise = case_a(i.x, i.z).unwrap_or(0);
        let place = |c: usize| m.rayon(c, 2).iter().filter(|&&x| matches!(m.cases[x].t, Terrain::Plaine | Terrain::Sable) && !m.cases[x].riviere).count() as i32 - 3 * m.dist(c, vise);
        m.rayon(vise, 4).into_iter().filter(|&c| m.cases[c].t == Terrain::Plaine && !m.cases[c].riviere).max_by_key(|&c| place(c)).unwrap_or(vise)
    }).collect()
}

#[cfg(test)]
mod essais {
    use super::*;

    #[test]
    fn iles_separees_et_dans_la_carte() {
        for taille in ["petite", "moyenne", "grande"] {
            let v = iles(taille);
            assert_eq!(v.len(), 13);
            for a in 0..v.len() {
                for b in a + 1..v.len() {
                    assert!((v[a].x - v[b].x).hypot(v[a].z - v[b].z) > v[a].rad + v[b].rad, "{taille} : îles {a} et {b} collées");
                }
            }
            // chaque ville sur son île, sur la terre
            let mut o = crate::carte::Options { forme: "france".into(), taille: taille.into(), ..Default::default() };
            o.borner();
            let mut m = Carte::generer(&o);
            m.composantes();
            let c = centres(&m, taille);
            for (i, &x) in c.iter().enumerate() {
                assert!(m.cases[x].terre(), "{taille} : {} dans l'eau", VILLES[i].nom);
                assert!(c[..i].iter().all(|&y| m.cases[y].comp != m.cases[x].comp), "{taille} : {} partage son île", VILLES[i].nom);
            }
            // au moins trois cases de mer entre les îles de deux villes (les terres d'un seul tenant, villes comprises)
            let mut ile = vec![usize::MAX; m.cases.len()];
            for (k, &x) in c.iter().enumerate() {
                let mut f = vec![x];
                ile[x] = k;
                while let Some(y) = f.pop() {
                    for v in m.voisins(y) {
                        if m.cases[v].terre() && ile[v] == usize::MAX {
                            ile[v] = k;
                            f.push(v);
                        }
                    }
                }
            }
            let terre: Vec<usize> = (0..m.cases.len()).filter(|&i| ile[i] != usize::MAX).collect();
            for &a in &terre {
                for &b in &terre {
                    assert!(ile[a] == ile[b] || m.dist(a, b) > 3, "{taille} : {} et {} à moins de trois cases", VILLES[ile[a]].nom, VILLES[ile[b]].nom);
                }
            }
            let (l, h) = dimensions(taille);
            assert!(l > 20 && h > 30 && l < 80 && h < 100, "{taille} : {l}×{h}");
        }
    }
}

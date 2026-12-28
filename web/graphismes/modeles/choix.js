// ─────────────────────────────────────────────────────────────
//  Ce qui est affiché pour chaque modèle, choisi un par un :
//  'moteur' (le dessin de Quartiers.js), 'fusion' (fusion.js), et, pour tous les autres, le modèle de quartiers/ ou d'arbres/.
// ─────────────────────────────────────────────────────────────
const MOTEUR = `aerodrome_n1 campus_n1 campus_n2 campus_n3 campus_medicale campus_numerique
  campus_observatoire campus_robotique commerce_affaires commerce_centre_commercial commerce_marche culte_n1 culte_n2 culte_n3 dechets_n1 dechets_n2 dechets_n3
  diplomatique_n1 diplomatique_n2 diplomatique_n3 divertissement_n1
  gouvernement_n1 gouvernement_n2 gouvernement_n3 reserve_n1 reserve_n2 reserve_n3 spatioport_n1`;
const FUSION = `aerodrome_n2 aerodrome_n3 aqueduc_n1 aqueduc_n2 aqueduc_n3 commerce_n1 commerce_n2 commerce_n3
  commerce_luxe dessalement_n1 dessalement_n3 divertissement_n2 divertissement_n3 energie_n1 energie_n2 energie_n3 energie_eolien energie_fusion energie_nucleaire energie_solaire energie_thermique epuration_n1 epuration_n2 epuration_n3
  hopital_n3 industrie_n1 industrie_n2 industrie_n3 industrie_chimie port_n1 port_n2 port_n3 residentiel_n1 residentiel_n2 residentiel_n3 residentiel_ecoquartier
  residentiel_pavillons residentiel_social spatioport_n2 spatioport_n3
  foret_ble foret_feuillue foret_marais foret_mixte foret_palmeraie foret_parc_cypres foret_pivot foret_plage foret_prairie foret_verger
  ble buisson buisson_mauve feuillu_dore feuillu_etage feuillu_olive feuillu_prune fougere herbe_doree herbe_epaisse massette nenuphar palmier pampa
  rocher_volcanique sarracenie tulipe_violette`;
// (le modèle, redessiné après discussion : les 13 centres-villes, et ceux de quartiers/quartiers_refaits.js : gare, transports, tourisme, parc,
//  théâtre, fermes (quartiers/fermes.js), militaire, sécurité, hôpital n1 et n2, dessalement n2, décharge, école, électronique, robotique)
const mots = (t) => t.trim().split(/\s+/);
/** Les paires de spécialités dont le dessin d'une seule ne montrait pas l'autre : les deux pièces maîtresses côte à côte (fusion.js). */
export const DUOS = ['industrie_electronique+chimie', 'industrie_electronique+robotique', 'industrie_robotique+chimie', 'energie_solaire+nucleaire',
  'energie_thermique+eolien', 'energie_thermique+fusion', 'energie_thermique+nucleaire', 'energie_thermique+solaire', 'energie_eolien+solaire', 'energie_nucleaire+fusion',
  'residentiel_social+pavillons', 'residentiel_social+luxe', 'dechets_methanisation+decharge', 'dechets_recyclage+methanisation',
  'dechets_recyclage+decharge', 'dechets_incinerateur+decharge', 'dechets_incinerateur+methanisation', 'dechets_incinerateur+recyclage', 'residentiel_luxe+ecole'];
export const CHOIX = Object.fromEntries([...mots(MOTEUR).map(id => [id, 'moteur']), ...mots(FUSION).map(id => [id, 'fusion']), ...DUOS.map(id => [id, 'fusion'])]);

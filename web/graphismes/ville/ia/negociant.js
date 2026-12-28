// Le Négociant : contrats entre îles, ferries, propositions au joueur (spécification des IA, § 6).
// choixNegociant(m, ile) : ce qu'il ferait (PUR : ne modifie rien, sans hasard) ; commerceIA(m) : le mois, qui en exécute le meilleur.
import { RES } from '../donnees.js';
import { cle, nom, noter, signer, port, distIles, relation, embargo, transport, prixIA, ouvrirFerry, coutFerry, lignes, alea } from '../simulation.js';
import { genes, dirigeantDe, peutDepenser, penser } from './dirigeants.js';

const r1 = (x) => Math.round(x * 10) / 10;
/** Le nombre de contrats au plus : 3 + 5 × commerce (Marchand 8, Savante 5, Conquérant 4). */
export const maxContrats = (m, ile) => Math.round(3 + 5 * genes(m, ile).commerce);
export const nContrats = (m, id) => m.contrats.filter(c => c.de === id || c.vers === id).length;
const solde = (ile, res) => ile.bilan[res]?.solde ?? 0;
// « le Marchand accepte une marge plus faible mais signe plus souvent » (§ 6) : il vend dès 3,5 de trop et achète dès 3,3 de manque ; le Gardien attend 9 / 6,5
const enTrop = (m, x, r) => solde(x, r) > 12 - 9 * genes(m, x).commerce;
const enManque = (m, x, r) => solde(x, r) < -(8 - 5 * genes(m, x).commerce);

/** Le contrat de `de` vers `vers` pour res : prix (le vendeur demande au moins vend, l'acheteur paie au plus achete ; on coupe la poire
 *  en deux, et l'acheteur en manque paie le prix du vendeur), coût du câble, ou null si l'échange est impossible. `paye` : qui pose le câble. */
function offre(m, de, vers, res, paye) {
  const tr = transport(m, de.id, vers.id, res), lim = paye.tresor * (0.1 + 0.2 * genes(m, paye).commerce);
  if (tr.raison || tr.cout >= lim || (tr.cout && !peutDepenser(m, paye, tr.cout))) return null;
  if (embargo(m, de.id, vers.id) || relation(m, de.id, vers.id) <= -30) return null;
  const v = prixIA(m, de, vers, res).vend, a = vers.ia ? prixIA(m, vers, de, res).achete : v, prix = r1(v <= a ? (v + a) / 2 : v);
  if (!de.ia && v > a) return null; // (conseil au joueur vendeur : l'IA refuserait au-dessus de son prix d'achat)
  const qte = Math.max(1, Math.round(Math.min(solde(de, res), -solde(vers, res))));
  return { action: 'contrat', de: de.id, vers: vers.id, res, qte, prix, mois: relation(m, de.id, vers.id) > 40 ? 24 : 12, cout: tr.cout, rendu: prix + tr.cout / (qte * 12) };
}

/** L'offre de l'île IA au joueur (ce dont il manque et qu'elle a en trop, ou l'inverse), au prix du Négociant ; null s'il n'y a rien. */
export function offreAuJoueur(m, ile) {
  const j = m.iles[m.joueur]; if (!j || !ile.ia || embargo(m, ile.id, j.id) || relation(m, ile.id, j.id) < -30) return null;
  const o = Object.keys(RES).map(res => {
    const si = solde(ile, res), sj = solde(j, res), P = prixIA(m, ile, j, res);
    if (si < -5 && sj > 5) return { de: j.id, vers: ile.id, res, qte: Math.round(Math.min(-si, sj)), prix: r1(P.achete), besoin: -si };
    if (si > 8 && sj < 0) return { de: ile.id, vers: j.id, res, qte: Math.round(Math.min(si, -sj)), prix: r1(P.vend), besoin: -sj };
    return null;
  }).filter(o => o && o.qte > 0 && !transport(m, o.de, o.vers, o.res).raison && transport(m, o.de, o.vers, o.res).cout <= ile.tresor * 0.3).sort((a, b) => b.besoin - a.besoin)[0];
  return o ? { action: 'proposition', ...o, mois: relation(m, ile.id, j.id) > 40 ? 24 : 12, score: o.besoin * 0.5, raison: `${RES[o.res].icone} : ${o.de === ile.id ? 'vous en manquez, nous en avons en trop' : 'nous en manquons, vous en avez en trop'} (${o.qte} par mois à ${o.prix} €)` } : null;
}

/** Ce que ferait le Négociant de l'île (PUR) : [{ action: 'contrat' | 'ferry' | 'proposition', …, score, raison }], du meilleur au moins bon.
 *  Pour l'île du joueur (conseiller), les partenaires sont les îles IA. */
export function choixNegociant(m, ile) {
  const G = genes(m, ile), res = [], autres = m.iles.filter(x => x !== ile && x.ia && x.id !== m.joueur);
  const libre = (x) => !x.ia || nContrats(m, x.id) < maxContrats(m, x);
  if (libre(ile)) for (const r of Object.keys(RES)) {
    const s = solde(ile, r), vital = !RES[r].produit ? 2 : 1;
    if (enManque(m, ile, r)) { // manque : le vendeur au meilleur prix rendu (prix + câble)
      const o = autres.filter(v => enTrop(m, v, r) && libre(v)).map(v => offre(m, v, ile, r, ile)).filter(Boolean).sort((a, b) => a.rendu - b.rendu)[0];
      if (o) res.push({ ...o, score: -s * vital, raison: `${RES[r].nom} : il en manque ${-Math.round(s)} par mois, ${nom(m, o.de)} en vend ${o.qte} à ${o.prix} €${o.cout ? ` (câble ${o.cout} €)` : ''}` });
    } else if (enTrop(m, ile, r)) { // surplus : aux îles en manque, les amies d'abord
      const o = autres.filter(b => enManque(m, b, r) && libre(b)).sort((a, b) => relation(m, ile.id, b.id) - relation(m, ile.id, a.id)).map(b => offre(m, ile, b, r, ile)).find(Boolean);
      if (o) res.push({ ...o, score: s * 0.5, raison: `${RES[r].nom} : ${Math.round(s)} de trop, vendus à ${nom(m, o.vers)} (${o.qte} par mois à ${o.prix} €)` });
    }
  }
  // une ligne de ferry : port actif, trésor > 20 000 €, moins de 1 + 2 × commerce lignes, une île amie avec un port (le Marchand : la plus attirante)
  if (port(ile) && ile.tresor > 20000 && lignes(m, ile.id).length < 1 + 2 * G.commerce) {
    const marchand = ile.ia && dirigeantDe(m, ile).cle === 'marchand';
    const b = autres.filter(x => port(x) && !m.ferries.includes(cle(ile.id, x.id)) && relation(m, ile.id, x.id) > 0 && !embargo(m, ile.id, x.id) && (!x.ia || lignes(m, x.id).length < 1 + 2 * genes(m, x).commerce)) // (l'autre île aussi doit avoir de la place)
      .sort((x, y) => (marchand ? (y._t?.attrait || 0) - (x._t?.attrait || 0) : distIles(m, ile.id, x.id) - distIles(m, ile.id, y.id)))[0];
    const cout = b && coutFerry(m, ile.id, b.id);
    if (b && ile.tresor > cout * 3 && peutDepenser(m, ile, cout)) res.push({ action: 'ferry', vers: b.id, cout, score: 2 * G.commerce, raison: `Une ligne de ferry vers ${b.nom}, ${marchand ? 'la plus attirante pour les touristes' : 'l’île amie la plus proche'} (${cout} €)` });
  }
  const p = offreAuJoueur(m, ile); if (p) res.push(p);
  return res.sort((a, b) => b.score - a.score);
}

/** Le mois du Négociant pour tout l'archipel : un contrat au plus par île (plus souvent pour le Marchand), parfois un ferry, et les propositions au joueur. */
export function commerceIA(m) {
  const j = m.iles[m.joueur];
  for (const ile of m.iles) {
    if (!ile.ia) continue;
    const G = genes(m, ile), choix = choixNegociant(m, ile);
    const c = choix.find(x => x.action === 'contrat');
    if (c && alea(m) < 0.5 + 0.5 * G.commerce) {
      const k = signer(m, c, ile.id); penser(m, ile, 'negociant', c.raison);
      noter(m, `Contrat : ${nom(m, k.de)} vend ${k.qte} ${RES[k.res].icone} par mois à ${nom(m, k.vers)}`, 'info', -1); // (au journal du spectateur seulement)
    }
    const f = choix.find(x => x.action === 'ferry');
    if (f && alea(m) < 0.04 + 0.06 * G.commerce && !ouvrirFerry(m, ile, f.vers)) penser(m, ile, 'negociant', f.raison);
    // la proposition au joueur : une seule ouverte, pas pendant la pause (3 refus), chance 0,1 × (1 + relation / 100) × (0,5 + commerce)
    const p = j && choix.find(x => x.action === 'proposition');
    if (!p || (ile.pauseOffres || 0) > m.mois || m.propositions.some(x => x.auteur === ile.id) || alea(m) > 0.1 * (1 + relation(m, ile.id, j.id) / 100) * (0.5 + G.commerce)) continue;
    m.propositions.push({ id: m.idc++, de: p.de, vers: p.vers, res: p.res, qte: p.qte, prix: p.prix, mois: p.mois, auteur: ile.id, expire: m.mois + 3 });
    penser(m, ile, 'negociant', `Proposition au joueur : ${p.raison}`);
    noter(m, `${ile.nom} vous propose un contrat ${RES[p.res].icone}`, 'info');
  }
}

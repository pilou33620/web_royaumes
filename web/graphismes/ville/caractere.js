// ─────────────────────────────────────────────────────────────
//  Le caractère des quartiers (option « vie ») : au bout d'un an, un quartier résidentiel ou commerçant prend une ambiance selon ce qui l'entoure (q.caractere), et la perd
//  si cela dure un an sans ses voisins. q.ambiance = { id, n } : ce qu'il devient, et depuis combien de mois.
// ─────────────────────────────────────────────────────────────
export const CARACTERE = { mois: 12 };
/** quand(q, pres) : ce qui l'entoure ; pres(f, d) : un quartier en service comme f à d cases au plus. */
export const CARACTERES = {
  artiste: { icone: '🎨', nom: 'artiste', faut: 'une vieille usine transformée à 2 cases, ou un quartier culturel juste à côté', dit: 'des fresques sur les murs, et des visiteurs', quand: (q, pres) => !!q.usine || pres(x => !!x.usine, 2) || pres(x => x.type === 'theatre', 1), plus: { attrait: 10, loisir: 1 } },
  etudiant: { icone: '🎓', nom: 'étudiant', faut: 'un campus et des bars ouverts la nuit (ou un lieu de loisirs) à 2 cases', dit: 'des soirées, un peu de bruit, et plus d’étudiants', quand: (q, pres) => pres(x => x.type === 'campus', 2) && pres(x => x.nuit || x.type === 'theatre' || x.type === 'divertissement', 2), plus: { loisir: 2 }, voisinage: { bruit: 0.5 } },
  marin: { icone: '⚓', nom: 'marin', faut: 'un port de pêche à 2 cases', dit: 'des filets et des barques, un but de promenade', quand: (q, pres) => pres(x => x.type === 'port' && x.bateaux > 0, 2), plus: { attrait: 6, loisir: 1 } },
  chic: { icone: '💎', nom: 'chic', faut: 'beaucoup de prestige et un air pur', dit: 'des vitrines de luxe : plus d’impôts', quand: (q) => q.niveau >= 2 && (q.recu?.prestige || 0) >= 4 && !(q.recu?.pollution > 0.5), plus: { attrait: 3 }, bonus: { impots: 0.01 } },
  populaire: { icone: '🧺', nom: 'populaire', faut: 'une zone industrielle juste à côté et une autre à 2 cases', dit: 'on s’entraide : les habitants y sont mieux', quand: (q, pres, combien) => pres(x => x.type === 'industrie', 1) && combien(x => x.type === 'industrie', 2) >= 2, plus: { bonheur: 3 } },
};
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
export const aCaractere = (q) => q.type === 'residentiel' || q.type === 'commerce';
/** Les caractères que ses voisins lui donneraient, dans l'ordre où il les prend. */
export function possibles(m, ile, q) {
  const C = m.carte.cases, combien = (f, d) => ile.quartiers.filter(x => x !== q && x.etat === 'actif' && f(x) && dist(C[x.c], C[q.c]) <= d).length, pres = (f, d) => combien(f, d) > 0;
  return Object.keys(CARACTERES).filter(id => CARACTERES[id].quand(q, pres, combien));
}
export function ajuster(v, q) {
  const X = CARACTERES[q.caractere]; if (!X) return; for (const k in X.plus) v[k] += X.plus[k]; for (const k in X.bonus) v.bonus[k] = (v.bonus[k] || 0) + X.bonus[k];
  for (const g in X.voisinage) { const o = v.voisinage[g] || [0, 0]; v.voisinage[g] = [o[0] + X.voisinage[g], Math.max(o[1], 1)]; }
}
export function mois(m, ile, noter) {
  for (const q of ile.quartiers) {
    if (!aCaractere(q)) { if (q.caractere) delete q.caractere; if (q.ambiance) delete q.ambiance; continue; } if (q.etat !== 'actif') continue;
    const L = possibles(m, ile, q), A = q.ambiance;
    if (q.caractere) { // (il reste ce qu'il est tant que ses voisins le permettent)
      if (L.includes(q.caractere)) delete q.ambiance; else if (!A || A.id !== '') q.ambiance = { id: '', n: 1 };
      else if (++A.n >= CARACTERE.mois) { noter(`${CARACTERES[q.caractere].icone} Un quartier ${CARACTERES[q.caractere].nom} a perdu son âme`, 'mal', q); delete q.caractere; delete q.ambiance; }
      continue;
    }
    if (!L.length) { if (A) delete q.ambiance; continue; } if (!A || !L.includes(A.id)) { q.ambiance = { id: L[0], n: 1 }; continue; }
    if (++A.n >= CARACTERE.mois) { const X = CARACTERES[q.caractere = A.id]; delete q.ambiance; noter(`${X.icone} Un quartier devient « ${X.nom} » : ${X.dit}`, 'bon', q); }
  }
}

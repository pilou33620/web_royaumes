// Étiquettes HTML posées sur la carte : bannières des villes (rang + nom), effectifs des armées, effets (⚔️, 🔨, 🎉…).
// À la manière des bulles du moteur (../engine/Labels.js, .tag) : pastilles sombres (rendu.css), posées au dixième de pixel,
// qui s'estompent en s'éloignant au lieu de disparaître d'un coup.
import { THREE, camera, apresCamera, cam } from './scene.js';

const calque = document.getElementById('etiquettes');
const v = new THREE.Vector3();
const items = new Map();   // clé → { el, x, y, z, dy, loin }
const effets = [];

function poser(el, x, y, z, dy = 0, fondu = 1) {
  v.set(x, y, z).project(camera);
  if (v.z > 1 || v.x < -1.25 || v.x > 1.25 || v.y < -1.25 || v.y > 1.25) { el.style.display = 'none'; return; }
  el.style.display = ''; el.style.opacity = fondu < 1 ? fondu.toFixed(2) : '';
  el.style.transform = `translate3d(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight + dy).toFixed(1)}px,0) translate(-50%,-100%)`;
}

export function etiquette(cle, html, x, y, z, opts = {}) {
  let it = items.get(cle);
  if (!it) {
    const el = document.createElement('div');
    el.className = 'lbl';
    calque.appendChild(el);
    it = { el, html: '' };
    items.set(cle, it);
  }
  if (it.html !== html) { it.el.innerHTML = html; it.html = html; }
  Object.assign(it, { x, y, z, dy: opts.dy || 0, loin: opts.loin ?? 999, vu: true });
  return it;
}
/** Cache (ou remontre) une étiquette sans la détruire. */
export function masquer(cle, oui) { const it = items.get(cle); if (it) it.el.style.visibility = oui ? 'hidden' : ''; }
export function deplacer(cle, x, y, z) { const it = items.get(cle); if (it) { it.x = x; it.y = y; it.z = z; } }
/** Retire les étiquettes non revues depuis le dernier balayage. */
export function balayer(prefixe) {
  for (const [k, it] of items) {
    if (!k.startsWith(prefixe)) continue;
    if (!it.vu) { it.el.remove(); items.delete(k); } else it.vu = false;
  }
}
export function toutEffacer() { for (const [, it] of items) it.el.remove(); items.clear(); }

export function effet(x, y, z, emoji, duree = 1800) {
  const el = document.createElement('div');
  el.className = 'lbl';
  el.innerHTML = `<div class="fx" style="animation-duration:${duree}ms">${emoji}</div>`; // (la pastille vit le temps de l'effet)
  calque.appendChild(el);
  effets.push({ el, x, y, z, fin: performance.now() + duree });
}

apresCamera(() => {
  for (const [, it] of items) {
    const fondu = Math.min(1, (it.loin - cam.d) / (it.loin * 0.2)); // (comme les bulles du moteur : fondu sur le dernier cinquième de la portée)
    if (fondu <= 0) { it.el.style.display = 'none'; continue; }
    poser(it.el, it.x, it.y, it.z, it.dy, fondu);
  }
  const t = performance.now();
  for (let i = effets.length - 1; i >= 0; i--) {
    const f = effets[i];
    if (t > f.fin) { f.el.remove(); effets.splice(i, 1); continue; }
    poser(f.el, f.x, f.y, f.z);
  }
});

// (des pictogrammes tracés, comme l'éclair des bulles du moteur, plutôt que des emoji)
const COURONNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18l1.5-10-5.5 4L12 4 7 12 1.5 8z"/></svg>';
export const BOUCLIER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5z"/></svg>';
export function banniere(ville, couleur) {
  return `<div class="ban" style="--c:${couleur}"><b>${ville.niveau}</b>${ville.capitale ? COURONNE : ''}${echapper(ville.nom)}</div><div class="barres">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= ville.niveau ? 'on' : ''}"></i>`).join('')}</div>`;
}
export function echapper(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

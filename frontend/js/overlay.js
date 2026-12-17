// Full-screen "Signing in" / "Signing out" card. A <dialog> so it sits above everything and blocks the page.
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { brandMark } from './art.js';

/* pale circle with a rounded emerald arc that turns */
function ring() {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  ['ring-bg', 'ring-arc'].forEach((c) => { const el = document.createElementNS(NS, 'circle'); for (const [k, v] of [['cx', 50], ['cy', 50], ['r', 44], ['class', c]]) el.setAttribute(k, v); svg.append(el); });
  return svg;
}

const MIN_MS = 1000; // long enough to read, so a fast server does not make the card flash

export function showAuthOverlay(kind) {
  document.querySelectorAll('dialog.auth-overlay').forEach((d) => d.remove());
  const out = kind === 'out';
  const dlg = h('dialog', { class: 'auth-overlay', 'aria-labelledby': 'ao-t', 'aria-describedby': 'ao-x' },
    h('div', { class: 'ao-card', tabindex: '-1', autofocus: true },
      !out && h('div', { class: 'ao-brand' }, brandMark(52), h('strong', { text: 'BIZ MITRA' })),
      h('div', { class: `ao-ring${out ? ' ao-ring-out' : ''}`, 'aria-hidden': 'true' }, ring(), out && h('span', { class: 'ao-door' }, icon('logout', { size: 50, flip: true }))),
      h('h2', { id: 'ao-t', text: t(`overlay.${kind}.t`) }),
      h('p', { id: 'ao-x', text: t(`overlay.${kind}.x`) })));
  dlg.addEventListener('cancel', (e) => e.preventDefault());
  document.body.append(dlg);
  dlg.showModal();
  const shownAt = performance.now();
  return {
    /** Fade out, after the minimum time unless something failed and the user must see the page now. */
    async done({ now = false } = {}) {
      const left = now ? 0 : MIN_MS - (performance.now() - shownAt);
      if (left > 0) await new Promise((r) => setTimeout(r, left));
      dlg.classList.add('leaving');
      await new Promise((r) => setTimeout(r, 200));
      dlg.remove();
    },
  };
}

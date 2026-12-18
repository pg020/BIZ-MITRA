// Compact "Market map" card for the dashboard. js/map.js builds the working panel (one search bar, map, results);
// this file only adds the card's header, the "View map" toggle and the badges on the map.
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { mapArt } from './art.js';

export function dressMap(panel, onToggle) {
  const $ = (sel) => panel.querySelector(sel);
  const box = $('.map-box'), biz = $('.map-search [name="business"]'), place = $('.map-search [name="place"]'), bar = $('.map-search'), results = panel.lastElementChild;

  const setOpen = (open) => {
    panel.classList.toggle('is-open', open); view.setAttribute('aria-expanded', String(open)); onToggle?.(open);
    if (open && !box.querySelector('iframe') && place.value.trim() && biz.value.trim()) bar.requestSubmit();
  };
  const view = h('button', { type: 'button', class: 'mp-view', 'aria-expanded': 'false', onclick: () => setOpen(!panel.classList.contains('is-open')) }, h('span', { text: t('map.view') }), icon('arrow', { size: 18, flip: true }));
  const title = $('.grow-k'); title.className = 'mp-title';
  const head = h('div', { class: 'mp-head' }, icon('bars', { size: 26 }), title, view);

  const badge = h('span', { class: 'mp-badge', hidden: true });
  const open = h('a', { class: 'mp-open', target: '_blank', rel: 'noopener noreferrer' }, icon('map', { size: 20 }), t('map.open'), h('span', { class: 'sr-only', text: ` (${t('common.opensNewTab')})` }));
  const frame = h('div', { class: 'mp-map' });
  box.before(frame); frame.append(box, badge, open);
  box.replaceChildren(mapArt());
  panel.prepend(head);
  // a search opens the big map
  bar.addEventListener('submit', () => { if (!panel.classList.contains('is-open')) setOpen(true); });

  function paint() {
    const where = place.value.trim(), found = results.querySelector('.place-list li') && results.querySelector('.map-sum strong');
    badge.hidden = !where && !found;
    badge.textContent = found ? found.textContent : t('map.near', { place: where });   // a count appears only after a real search
    const ext = results.querySelector('.map-sum a');
    open.href = ext?.href || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([biz.value.trim(), where].filter(Boolean).join(' near ') || 'India')}`;
  }
  const watch = new MutationObserver(paint);
  watch.observe(results, { childList: true, subtree: true });
  place.addEventListener('input', paint); biz.addEventListener('input', paint);
  paint();
  return { paint, destroy: () => watch.disconnect() };
}

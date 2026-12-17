// Compact "Market map" card for the dashboard. js/map.js builds the working panel (type, place, search, results);
// this file only re-arranges its elements and drives its own buttons, so the map logic stays in one place.
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { TYPES, detectType } from './map.js';
import { mapArt } from './art.js';

export function dressMap(panel, onToggle) {
  const $ = (sel) => panel.querySelector(sel);
  const box = $('.map-box'), place = $('.map-row input'), me = $('.map-row .btn-quiet'), go = $('.map-row .btn-primary'), results = panel.lastElementChild;
  const chips = () => [...panel.querySelectorAll('.type-chips .chip-btn')];
  const chosen = () => chips().find((c) => c.getAttribute('aria-pressed') === 'true');

  const setOpen = (open) => {
    panel.classList.toggle('is-open', open); view.setAttribute('aria-expanded', String(open)); onToggle?.(open);
    if (open && !box.querySelector('iframe') && place.value.trim() && chosen()) go.click();
  };
  const view = h('button', { type: 'button', class: 'mp-view', 'aria-expanded': 'false', onclick: () => setOpen(!panel.classList.contains('is-open')) }, h('span', { text: t('map.view') }), icon('arrow', { size: 18, flip: true }));
  const title = $('.grow-k'); title.className = 'mp-title';
  const head = h('div', { class: 'mp-head' }, icon('bars', { size: 26 }), title, view);

  const find = h('input', { type: 'search', class: 'mp-input', autocomplete: 'off', enterkeyhint: 'search', placeholder: t('map.search'), 'aria-label': t('map.search') });
  find.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const ty = detectType(find.value);
    if (ty) chips()[TYPES.indexOf(ty)]?.click();
    if (!ty && find.value.trim()) { setOpen(true); $('.type-chips .chip-btn')?.focus(); return; }   // not in our list: pick from the buttons
    if (!place.value.trim()) { setOpen(true); place.focus(); return; }
    go.click();
  });
  me.classList.add('mp-me'); me.title = me.textContent;
  const search = h('div', { class: 'mp-search' }, h('div', { class: 'mp-find' }, icon('search', { size: 20 }), find), me);

  const badge = h('span', { class: 'mp-badge', hidden: true });
  const open = h('a', { class: 'mp-open', target: '_blank', rel: 'noopener noreferrer' }, icon('map', { size: 20 }), t('map.open'), h('span', { class: 'sr-only', text: ` (${t('common.opensNewTab')})` }));
  const frame = h('div', { class: 'mp-map' });
  box.before(frame); frame.append(box, badge, open);
  box.replaceChildren(mapArt());
  panel.prepend(head, search);

  function paint() {
    const where = place.value.trim(), found = results.querySelector('.place-list li') && results.querySelector('.map-sum strong');
    badge.hidden = !where && !found;
    badge.textContent = found ? found.textContent : t('map.near', { place: where });   // a count appears only after a real search
    const ext = results.querySelector('.map-sum a');
    open.href = ext?.href || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([chosen()?.textContent, where].filter(Boolean).join(' near ') || 'India')}`;
  }
  const watch = new MutationObserver(paint);
  watch.observe(results, { childList: true, subtree: true });
  watch.observe($('.type-chips'), { childList: true });
  place.addEventListener('input', paint);
  paint();
  return { paint, destroy: () => watch.disconnect() };
}

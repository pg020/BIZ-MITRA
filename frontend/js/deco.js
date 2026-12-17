// Page header with its large icon, and icons for form fields. Layout only: inputs keep their name, id and value.
import { h, icon } from './ui.js';

export function pageHead({ ic, title, sub, action, cls = '' }) {
  return h('div', { class: `page-head ph ${cls}`.trim() },
    h('span', { class: 'ph-ic', 'aria-hidden': 'true' }, icon(ic, { size: 54 })),
    h('div', { class: 'ph-t' }, h('h1', { id: 'page-title', tabindex: '-1', text: title }), sub && h('p', { class: 'lead', text: sub })), action);
}
/** Icon inside the input or select of a field() element. */
export function inIcon(fieldEl, ic) {
  const c = fieldEl.querySelector('input, select');
  const wrap = h('div', { class: 'ctl' });
  c.before(wrap); wrap.append(icon(ic, { size: 20 }), c);
  return fieldEl;
}
/** Round icon in front of a field's label. */
export function sideIcon(fieldEl, ic) {
  fieldEl.classList.add('has-side');
  fieldEl.prepend(h('span', { class: 'side-ic', 'aria-hidden': 'true' }, icon(ic, { size: 22 })));
  return fieldEl;
}
/** Section title with an icon. */
export const iconTitle = (tag, ic, text, attrs = {}) => h(tag, { class: 'ic-title', ...attrs }, icon(ic, { size: 24 }), h('span', { text }));

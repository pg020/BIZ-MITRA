import { h, icon } from '../ui.js';
import { t } from '../i18n.js';
import { pageHead } from '../deco.js';

const ITEMS = [['store', 'feeds'], ['bank', 'rates'], ['video', 'video'], ['cube', 'studio'], ['brain', 'memory']];

export default function roadmap() {
  const el = h('div', { class: 'page' },
    pageHead({ ic: 'map', title: t('road.title'), sub: t('road.sub') }),
    h('ul', { class: 'road-grid' }, ITEMS.map(([ic, k]) => h('li', { class: 'card road-card', 'aria-disabled': 'true' },
      h('span', { class: 'road-ic', 'aria-hidden': 'true' }, icon(ic, { size: 68 })),
      h('div', { class: 'road-t' }, h('h2', { text: t(`road.${k}.title`) }), h('p', { text: t(`road.${k}.text`) })),
      h('span', { class: 'badge badge-planned' }, icon('clock', { size: 18 }), t('road.planned'))))),
    h('p', { class: 'hint road-note', text: t('road.note') }));
  return { el, title: t('road.title') };
}

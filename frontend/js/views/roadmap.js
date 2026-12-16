import { h, icon } from '../ui.js';
import { t } from '../i18n.js';

const ITEMS = [['video', 'video'], ['store', 'feeds'], ['bank', 'rates'], ['cube', 'studio'], ['brain', 'memory']];

export default function roadmap() {
  const el = h('div', { class: 'page' },
    h('h1', { id: 'page-title', tabindex: '-1', text: t('road.title') }),
    h('p', { class: 'lead', text: t('road.sub') }),
    h('ul', { class: 'card-grid road-grid' }, ITEMS.map(([ic, k]) => h('li', { class: 'card road-card', 'aria-disabled': 'true' },
      h('div', { class: 'row-between' }, h('span', { class: 'vp-icon' }, icon(ic, { size: 22 })), h('span', { class: 'badge badge-planned', text: t('road.planned') })),
      h('h2', { text: t(`road.${k}.title`) }), h('p', { text: t(`road.${k}.text`) })))),
    h('p', { class: 'hint road-note', text: t('road.note') }));
  return { el, title: t('road.title') };
}

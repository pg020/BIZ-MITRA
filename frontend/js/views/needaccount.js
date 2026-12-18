// What a guest sees on pages that keep data in an account.
import { h, emptyState } from '../ui.js';
import { t } from '../i18n.js';

export default function needAccount() {
  const el = h('div', { class: 'page page-narrow' }, h('h1', { id: 'page-title', tabindex: '-1', text: t('guest.needT') }),
    emptyState({ iconName: 'lock', title: t('guest.needX'), action: h('div', { class: 'actions' }, h('a', { class: 'btn btn-primary', href: '#/welcome', text: t('nav.signin') }), h('a', { class: 'btn btn-quiet', href: '#/bizai', text: t('nav.bizai') })) }));
  return { el, title: t('guest.needT') };
}

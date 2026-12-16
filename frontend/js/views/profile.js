import { h, icon, confirmDialog, toast, notice } from '../ui.js';
import { t } from '../i18n.js';
import { state } from '../state.js';
import { buildProfileForm } from './profileform.js';

export default function profile() {
  const { form } = buildProfileForm({ submitText: t('common.saveChanges'), emailReadOnly: true, onSaved: (_p, changes) => { if (Object.keys(changes).length) toast(t('profile.saved'), { type: 'success' }); } });
  const ai = state.meta?.geminiConfigured
    ? notice('info', t('profile.aiOn'), t('profile.aiTitle'))
    : notice('warn', t('profile.aiOff'), t('profile.aiTitle'));
  const signOut = h('button', { type: 'button', class: 'btn btn-danger-outline', onclick: async () => {
    const ok = await confirmDialog({ title: t('profile.signOutTitle'), message: t('profile.signOutText'), confirmText: t('profile.signOut'), danger: true });
    if (ok) state.hooks.signOut();
  } }, icon('x', { size: 20 }), t('profile.signOut'));
  const el = h('div', { class: 'page page-narrow' },
    h('h1', { id: 'page-title', tabindex: '-1', text: t('profile.title') }),
    form,
    h('section', { class: 'panel', 'aria-labelledby': 'ai-h' }, h('h2', { id: 'ai-h', text: t('profile.aiTitle') }), ai),
    h('section', { class: 'panel', 'aria-labelledby': 'data-h' }, h('h2', { id: 'data-h', text: t('profile.dataTitle') }),
      h('ul', { class: 'plain-list' }, ['profile.data1', 'profile.data2', 'profile.data3'].map((k) => h('li', { text: t(k) })))),
    h('div', { class: 'actions actions-wrap' }, h('a', { class: 'btn btn-quiet', href: '#/roadmap', text: t('nav.roadmap') }), signOut));
  return { el, title: t('profile.title') };
}

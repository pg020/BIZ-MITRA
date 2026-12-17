import { h, icon, confirmDialog, toast } from '../ui.js';
import { t } from '../i18n.js';
import { state, replaceHash } from '../state.js';
import { buildProfileForm } from './profileform.js';
import { pageHead } from '../deco.js';
import { createDataPanel } from './profile-data.js';
import { createSecurityPanel } from './profile-security.js';

export default function profile(ctx) {
  const name = h('strong', { text: state.profile?.fullName || t('profile.title') });
  const email = state.session?.user?.email || state.profile?.email || '';
  const signOut = h('button', { type: 'button', class: 'btn btn-danger-outline', onclick: async () => {
    const ok = await confirmDialog({ title: t('profile.signOutTitle'), message: t('profile.signOutText'), confirmText: t('profile.signOut'), danger: true });
    if (ok) state.hooks.signOut();
  } }, icon('logout', { size: 20, flip: true }), t('profile.signOut'));
  // puts the preferences back to what a new account starts with; nothing is stored until Save changes
  const reset = h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => {
    form.querySelectorAll('input[name="assistanceMode"]').forEach((r) => { r.checked = r.value === 'MANUAL'; });
    form.elements.autoDetectLanguage.checked = false;
    form.dispatchEvent(new Event('change', { bubbles: true }));
    toast(t('prof.resetDone'));
  } }, icon('refresh', { size: 20 }), t('prof.reset'));

  const { form } = buildProfileForm({ submitText: t('common.saveChanges'), emailReadOnly: true,
    extraActions: [reset],
    onSaved: (p, changes) => {
      if (!Object.keys(changes).length) return;
      name.textContent = p.fullName || t('profile.title');
      toast(t('profile.saved'), { type: 'success' });
    } });

  /* one part on screen at a time; a half-filled form keeps its values while another part is open */
  const parts = {
    details: { ic: 'user', label: t('profile.details'), el: form },
    data: { ic: 'database', label: t('profile.dataTitle'), ...createDataPanel() },
    security: { ic: 'lock', label: t('profile.account'), ...createSecurityPanel({ email, signOut }) },
  };
  const links = {};
  const show = (name, init) => {
    for (const [k, p] of Object.entries(parts)) {
      p.el.hidden = k !== name;
      if (k === name) links[k].setAttribute('aria-current', 'true'); else links[k].removeAttribute('aria-current');
    }
    parts[name].onShow?.();
    if (!init) { replaceHash(name === 'details' ? '#/profile' : `#/profile?tab=${name}`); window.scrollTo(0, 0); }
  };
  for (const [k, p] of Object.entries(parts)) links[k] = h('button', { type: 'button', class: 'pf-link', onclick: () => show(k) }, icon(p.ic, { size: 24 }), h('span', { text: p.label }));
  const aiLink = h('a', { class: 'pf-link', href: '#/mentor' }, icon('spark', { size: 24 }), h('span', { text: t('land.f1.t') }));
  const tab = ctx?.query?.get('tab');
  show(parts[tab] ? tab : 'details', true);

  const el = h('div', { class: 'page page-profile' },
    h('div', { class: 'pf-layout' },
      h('aside', { class: 'pf-side' },
        h('div', { class: 'pf-me' },
          h('div', { class: 'pf-face' }, icon('user', { size: 96 }),
            h('button', { type: 'button', class: 'pf-pen', 'aria-label': `${t('common.edit')}: ${t('profile.fullName')}`, onclick: () => { show('details'); form.elements.fullName.focus(); } }, icon('edit', { size: 22 }))),
          name, email && h('small', { text: email })),
        h('nav', { class: 'pf-nav', 'aria-label': t('profile.title') }, links.details, aiLink, links.data, links.security)),
      h('div', { class: 'pf-main' }, pageHead({ ic: 'user', title: t('profile.title'), sub: t('prof.sub') }), Object.values(parts).map((p) => p.el))));
  return { el, title: t('profile.title') };
}

// Three-line menu. One drawer for signed-in and signed-out visitors: everything needed, big targets.
import { brandMark } from './art.js';
import { h, icon, confirmDialog, append } from './ui.js';
import { t, LANGS, getLang, setLang } from './i18n.js';
import { state } from './state.js';
import { getTheme, toggleTheme } from './theme.js';
import { openVoice } from './voice.js';
import { guideOn, setGuide } from './guide.js';

export function openMenu({ nav, activeKey, onTour }) {
  const signed = !!state.session;
  const dlg = h('dialog', { class: 'drawer', 'aria-labelledby': 'drawer-h' });
  const close = () => dlg.close();
  const link = (href, ic, label, cur) => h('a', { class: 'drawer-link', href, 'aria-current': cur ? 'page' : undefined, onclick: close }, icon(ic, { size: 24 }), h('span', { text: label }));
  const btn = (ic, label, fn, cls = '') => h('button', { type: 'button', class: `drawer-link ${cls}`.trim(), onclick: () => { close(); fn(); } }, icon(ic, { size: 24 }), h('span', { text: label }));
  const scrollTo = (id) => () => {
    const go = () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (location.hash === '' || location.hash === '#/') go(); else { location.hash = '#/'; setTimeout(go, 450); }
  };

  const sel = h('select', { id: 'drawer-lang', 'aria-label': t('lang.pick'), onchange: (e) => { setLang(e.target.value); close(); } },
    LANGS.map((l) => h('option', { value: l.code, lang: l.code, selected: l.code === getLang(), text: l.name })));
  const themeLabel = () => (getTheme() === 'dark' ? t('theme.toLight') : t('theme.toDark'));

  const body = h('div', { class: 'drawer-body' });
  if (signed) {
    append(body, [
      h('p', { class: 'drawer-h', text: t('menu.explore') }),
      nav.map(([href, ic, label, k]) => link(href, ic, t(label), k === activeKey)),
    ]);
  } else {
    append(body, [
      h('p', { class: 'drawer-h', text: t('menu.explore') }),
      state.guest && nav.map(([href, ic, label, k]) => link(href, ic, t(label), k === activeKey)),
      link('#/', 'home', t('menu.home')),
      btn('spark', t('menu.what'), scrollTo('what')),
      btn('map', t('menu.how'), scrollTo('how')),
      btn('pin', t('map.k'), scrollTo('map-panel')),
      link('#/welcome', 'user', t('nav.signin')),
    ]);
  }
  append(body, [
    h('p', { class: 'drawer-h', text: t('menu.settings') }),
    btn('mic', t('menu.speak'), openVoice),
    btn(guideOn() ? 'mute' : 'speaker', t(guideOn() ? 'guide.off' : 'guide.on'), () => setGuide(!guideOn())),
    onTour && btn('info', t('tour.btn'), () => setTimeout(onTour, 60)),
    h('div', { class: 'drawer-field' }, h('label', { for: 'drawer-lang', class: 'hint', text: t('menu.language') }), sel),
    btn(getTheme() === 'dark' ? 'sun' : 'moon', themeLabel(), toggleTheme),
    signed && btn('logout', t('menu.signout'), async () => {
      const ok = await confirmDialog({ title: t('profile.signOutTitle'), message: t('profile.signOutText'), confirmText: t('profile.signOut'), danger: true });
      if (ok) state.hooks.signOut();
    }, 'drawer-danger'),
  ]);

  append(dlg, [
    h('div', { class: 'drawer-head' },
      h('span', { class: 'brand' }, brandMark(36), h('strong', { id: 'drawer-h', text: t('menu.title') })),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('menu.close'), onclick: close }, icon('x', { size: 24 }))),
    body,
  ]);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  document.body.append(dlg);
  dlg.showModal();
}

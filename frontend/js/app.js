// Bootstrap, hash router, session handling, header + nav.
import { h, icon, mount, clear, toast, confirmDialog, errorText, prefersReducedMotion, stopSpeaking } from './ui.js';
import { t, LANGS, getLang, setLang, applyDocLang, langMeta } from './i18n.js';
import './i18n-extra.js';
import { getTheme, toggleTheme } from './theme.js';
import { openMenu } from './drawer.js';
import { mountVoice } from './voice.js';
import { state, navigate, isDirty } from './state.js';
import * as auth from './auth.js';
import { api, configureApi } from './api.js';
import welcome from './views/welcome.js';
import landing from './views/landing.js';
import dashboard from './views/dashboard.js';
import onboarding, { markOnboardingPending, onboardingPending } from './views/onboarding.js';
import projects from './views/projects.js';
import projectView from './views/project.js';
import suppliers from './views/suppliers.js';
import schemes from './views/schemes.js';
import legal from './views/legal.js';
import profile from './views/profile.js';
import roadmap from './views/roadmap.js';

const main = document.getElementById('main');
const header = document.getElementById('site-header');
const nav = document.getElementById('site-nav');
let current = null;      // { cleanup }
let lastHash = location.hash;
let expiredHandled = false;

/* ---------- session ---------- */
async function bootstrapSession() {
  const r = await api.session();             // idempotent
  state.profile = r.profile;
  if (r.newUser) markOnboardingPending();
  else if (r.profile?.preferredLanguage && r.profile.preferredLanguage !== getLang()) setLang(r.profile.preferredLanguage);
  return r;
}
function clearSession() {
  state.session = null; state.profile = null;
  state.cache.projects = null; state.cache.projectById.clear();
  state.dirtyGuards.clear();
  stopSpeaking();
}
state.hooks.afterSignIn = async () => {
  state.session = await auth.getSession();
  expiredHandled = false;
  await bootstrapSession();
  renderChrome();
  navigate(onboardingPending() ? '#/onboarding' : '#/dashboard');
};
state.hooks.signOut = async () => {
  await auth.signOut(); clearSession(); redirect('#/'); route();
};
state.hooks.routeAgain = () => route();

function handleExpired() {
  if (!state.session || expiredHandled) return;
  expiredHandled = true;
  state.flash = t('auth.expired');
  auth.signOut().finally(() => { clearSession(); redirect('#/welcome'); route(); });
}
let ensuring = false;
configureApi({
  onUnauthorized: handleExpired,
  ensureProfile: async () => { if (ensuring) return; ensuring = true; try { const r = await api.session(); state.profile = r.profile; } finally { ensuring = false; } },
});

/* ---------- chrome ---------- */
const NAV = [
  ['#/dashboard', 'grid', 'nav.dashboard', 'dashboard'],
  ['#/projects', 'folder', 'nav.projects', 'projects'],
  ['#/tools/suppliers', 'store', 'nav.prices', 'tools/suppliers'],
  ['#/tools/schemes', 'bank', 'nav.loans', 'tools/schemes'],
  ['#/tools/legal', 'clipboard', 'nav.legal', 'tools/legal'],
  ['#/roadmap', 'map', 'nav.roadmap', 'roadmap', 'desktop-only'],
  ['#/profile', 'user', 'nav.profile', 'profile'],
];
function activeKey() {
  const p = location.hash.replace(/^#\/?/, '').split('?')[0];
  return NAV.map((n) => n[3]).find((k) => p === k || p.startsWith(`${k}/`)) || '';
}
function renderChrome() {
  document.querySelector('.skip').textContent = t('nav.skip');
  document.getElementById('offline').textContent = t('offline.banner');
  const signed = !!state.session;
  const sel = h('select', { class: 'lang-select', 'aria-label': t('lang.pick'), onchange: async (e) => {
    const code = e.target.value;
    if (isDirty() && !(await confirmDialog({ title: t('lang.changeTitle'), message: t('lang.changeText'), confirmText: t('lang.change') }))) { e.target.value = getLang(); return; }
    state.dirtyGuards.clear(); setLang(code);
  } }, LANGS.map((l) => h('option', { value: l.code, lang: l.code, selected: l.code === getLang(), text: l.name })));
  const themeBtn = h('button', { type: 'button', role: 'switch', 'aria-checked': String(getTheme() === 'dark'), class: 'theme-toggle', 'aria-label': t('theme.dark'), onclick: (e) => {
    toggleTheme(); e.currentTarget.setAttribute('aria-checked', String(getTheme() === 'dark'));
  } }, icon('sun', { size: 16, cls: 'i-sun' }), icon('moon', { size: 16, cls: 'i-moon' }), h('span', { class: 'knob', 'aria-hidden': 'true' }));
  const menuBtn = h('button', { type: 'button', class: 'menu-btn', 'aria-label': t('menu.open'), 'aria-haspopup': 'dialog', onclick: () => openMenu({ nav: NAV, activeKey: activeKey() }) }, icon('menu', { size: 26 }));
  const onSignIn = location.hash.startsWith('#/welcome');
  document.body.classList.toggle('signed-out', !signed);
  const home = signed ? '#/dashboard' : '#/';
  mount(header,
    h('div', { class: 'header-inner' },
      h('div', { class: 'header-left' }, menuBtn,
        // the logo always takes you home (and back to the top if you are already there)
        h('a', { class: 'brand', href: home, 'aria-label': `BIZ MITRA — ${t('menu.home')}`, onclick: (e) => {
          if (location.hash === home || (!signed && (location.hash === '' || location.hash === '#/'))) { e.preventDefault(); window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); }
        } }, h('img', { class: 'brand-logo', src: 'assets/logo-192.png', alt: '', width: 38, height: 38 }), h('span', { class: 'brand-name', text: 'BIZ MITRA' }))),
      h('div', { class: 'header-tools' },
        !signed && !onSignIn && h('a', { class: 'btn btn-quiet btn-small', href: '#/welcome', text: t('nav.signin') }),
        h('div', { class: 'header-opts' }, h('label', { class: 'lang-box' }, icon('globe', { size: 18 }), h('span', { class: 'lang-cur', text: langMeta(getLang()).name }), icon('down', { size: 16 }), sel), themeBtn))));
  if (!signed) { nav.hidden = true; clear(nav); return; }
  nav.hidden = false;
  const key = activeKey();
  mount(nav, h('ul', {}, NAV.map(([href, ic, label, k, extra]) => h('li', { class: extra || '' }, h('a', { href, class: 'nav-link', 'aria-current': k === key ? 'page' : undefined }, icon(ic, { size: 24 }), h('span', { text: t(label) }))))));
}

/* ---------- router ---------- */
function parse() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { segs: path.split('/').filter(Boolean), query: new URLSearchParams(qs || '') };
}
function resolve(segs) {
  const [a, b] = segs;
  if (!a) return 'home';
  if (a === 'welcome') return 'welcome';
  if (a === 'dashboard') return 'dashboard';
  if (a === 'onboarding') return 'onboarding';
  if (a === 'projects') return b ? 'project' : 'projects';
  if (a === 'tools' && ['suppliers', 'schemes', 'legal'].includes(b)) return b;
  if (a === 'profile') return 'profile';
  if (a === 'roadmap') return 'roadmap';
  return 'home';
}
const VIEWS = { landing, dashboard, welcome, onboarding, projects, project: projectView, suppliers, schemes, legal, profile, roadmap };

function redirect(hash) { history.replaceState(null, '', hash); lastHash = hash; }

function route({ keepScroll = false } = {}) {
  // a popup (e.g. 'new business') must not stay open on top of the next screen
  if (!keepScroll) document.querySelectorAll('dialog.modal[open]').forEach((d) => d.close());
  const { segs, query } = parse();
  let name = resolve(segs);
  if (!state.session) { if (name === 'home') name = 'landing'; else if (name !== 'welcome') { redirect('#/'); name = 'landing'; } }
  else if (onboardingPending() && name !== 'onboarding' && name !== 'profile') { redirect('#/onboarding'); name = 'onboarding'; }
  else if (name === 'welcome' || name === 'home') { redirect('#/dashboard'); name = 'dashboard'; }
  else if (name === 'onboarding' && !onboardingPending() && !state.profile) { redirect('#/projects'); name = 'projects'; }

  const params = name === 'project' ? { id: decodeURIComponent(segs[1]) } : {};
  const scrollY = window.scrollY;
  current?.cleanup?.();
  let view;
  try { view = VIEWS[name]({ params, query }); }
  catch (e) { console.error(e); view = { el: h('div', { class: 'page' }, h('h1', { id: 'page-title', tabindex: '-1', text: t('err.generic') })), title: t('err.generic') }; }
  current = view;
  renderChrome();
  const swap = () => {
    mount(main, view.el);
    document.title = `${view.title || ''}${view.title ? ' · ' : ''}BIZ MITRA`;
    if (keepScroll) { window.scrollTo(0, scrollY); return; }
    window.scrollTo(0, 0);
    (main.querySelector('h1') || main).focus({ preventScroll: true });   // screen readers hear the new page
  };
  if (document.startViewTransition && !prefersReducedMotion() && !keepScroll) { const vt = document.startViewTransition(swap); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p?.catch?.(() => {})); }
  else swap();
}

window.addEventListener('hashchange', async () => {
  if (isDirty()) {
    const target = location.hash;
    history.replaceState(null, '', lastHash);   // undo the navigation without firing another event
    const ok = await confirmDialog({ title: t('leave.title'), message: t('leave.text'), confirmText: t('leave.confirm'), danger: true });
    if (ok) { state.dirtyGuards.clear(); history.replaceState(null, '', target); lastHash = target; route(); }
    return;
  }
  lastHash = location.hash; route();
});
window.addEventListener('langchange', () => {
  applyDocLang(); mountVoice();
  const p = state.profile;
  if (state.session && p && p.preferredLanguage !== getLang()) {
    api.updateProfile({ preferredLanguage: getLang() }).then((r) => { state.profile = r; }).catch((e) => toast(t('lang.notSaved', { reason: errorText(e) }), { type: 'error' }));
  }
  route({ keepScroll: true });
});
window.addEventListener('offline', () => { document.getElementById('offline').hidden = false; });
window.addEventListener('online', () => { document.getElementById('offline').hidden = true; });

/* ---------- boot ---------- */
function bootError(err, retry) {
  mount(main, h('div', { class: 'page page-narrow' },
    h('h1', { id: 'page-title', tabindex: '-1', text: navigator.onLine ? t('boot.errorTitle') : t('boot.offlineTitle') }),
    h('p', { text: navigator.onLine ? t('boot.errorText') : t('boot.offlineText') }),
    err && h('p', { class: 'hint', text: errorText(err) }),
    h('button', { type: 'button', class: 'btn btn-primary', onclick: retry, text: t('common.retry') })));
  main.querySelector('h1').focus();
}

async function boot() {
  applyDocLang(); renderChrome();
  mount(main, h('div', { class: 'page boot' }, h('div', { class: 'spinner big', role: 'status', 'aria-label': t('common.loading') })));
  if (!navigator.onLine) document.getElementById('offline').hidden = false;
  try { state.meta = await auth.fetchMeta(); }
  catch (e) { bootError(e, boot); return; }
  try {
    await auth.initAuth(state.meta);
    state.session = await auth.getSession();
    if (state.session) await bootstrapSession();
  } catch (e) {
    if (e?.status === 401) { clearSession(); } else { bootError(e, boot); return; }
  }
  auth.onAuthChange((event, session) => {
    if (event === 'SIGNED_OUT' && state.session) handleExpired();
    if (event === 'TOKEN_REFRESHED' && session) state.session = session;
  });
  if (!location.hash) redirect(state.session ? '#/dashboard' : '#/');
  lastHash = location.hash;
  route();
  mountVoice();
}
boot();

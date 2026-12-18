// Bootstrap, hash router, session handling, header + nav.
import { h, icon, mount, clear, toast, confirmDialog, errorText, prefersReducedMotion, stopSpeaking } from './ui.js';
import { t, getLang, setLang, applyDocLang, langMeta } from './i18n.js';
import './i18n-extra.js';
import './i18n-v9.js';
import './i18n-v10.js';
import './i18n-v11.js';
import { getTheme, toggleTheme } from './theme.js';
import { sunArt, moonArt, brandMark } from './art.js';
import { openMenu } from './drawer.js';
import { mountVoice } from './voice.js';
import { showAuthOverlay } from './overlay.js';
import { openLanguagePicker } from './langpicker.js';
import { openSearch } from './search.js';
import { autoTour, startTour, stopTour, tourPage } from './tour.js';
import { initGuide, guidePage, closeGuide } from './guide.js';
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
import bizai from './views/bizai.js';
import analysis from './views/analysis.js';
import radar from './views/radar.js';
import needAccount from './views/needaccount.js';
import roadmap from './views/roadmap.js';

const main = document.getElementById('main');
const header = document.getElementById('site-header');
const nav = document.getElementById('site-nav');
let current = null;      // { cleanup }
let lastHash = location.hash;
let expiredHandled = false;
let signingOut = false;  // the founder is signing out on purpose: do not report it as "session expired"

/* ---------- session ---------- */
async function bootstrapSession() {
  const r = await api.session();             // idempotent
  state.profile = r.profile; setGuest(false);
  // A language picked at "Get started" wins over the one saved earlier in the profile.
  let picked = false;
  try { picked = sessionStorage.getItem('bm.langPicked') === '1'; sessionStorage.removeItem('bm.langPicked'); } catch { /* ignore */ }
  if (r.newUser) markOnboardingPending();
  else if (r.profile?.preferredLanguage && r.profile.preferredLanguage !== getLang()) {
    if (picked) api.updateProfile({ preferredLanguage: getLang() }).then((p) => { state.profile = p; }).catch((e) => toast(t('lang.notSaved', { reason: errorText(e) }), { type: 'error' }));
    else setLang(r.profile.preferredLanguage);
  }
  return r;
}
function clearSession() {
  state.session = null; state.profile = null;
  state.cache.projects = null; state.cache.projectById.clear();
  state.dirtyGuards.clear();
  stopSpeaking();
}
state.hooks.afterSignIn = async () => {
  const overlay = showAuthOverlay('in');
  try {
    state.session = await auth.getSession();
    expiredHandled = false;
    await bootstrapSession();
    renderChrome();
    navigate(onboardingPending() ? '#/onboarding' : '#/dashboard');
  } catch (e) { await overlay.done({ now: true }); throw e; }
  await overlay.done();
  focusHeading();
};
state.hooks.signOut = async () => {
  if (signingOut) return;
  signingOut = true;
  const overlay = showAuthOverlay('out');
  try { await auth.signOut(); }
  finally {
    clearSession(); redirect('#/'); route();
    await overlay.done();
    signingOut = false; focusHeading();
  }
};
const focusHeading = () => (main.querySelector('h1') || main).focus({ preventScroll: true });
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
  ['#/projects', 'folder', 'nav.category', 'projects'],
  ['#/analysis', 'bars', 'ana.nav', 'analysis', 'desktop-only'],
  ['#/tools/suppliers', 'tag', 'nav.prices', 'tools/suppliers'],
  ['#/tools/schemes', 'bank', 'nav.loans', 'tools/schemes'],
  ['#/tools/legal', 'doc', 'nav.legal', 'tools/legal', 'desktop-only'],
  ['#/roadmap', 'map', 'nav.roadmap', 'roadmap', 'desktop-only'],
  ['#/bizai', 'spark', 'nav.bizai', 'bizai'],
  ['#/profile', 'user', 'nav.profile', 'profile'],
];
// the menu and search also list the radar
const ALL_PAGES = [...NAV, ['#/radar', 'radar', 'rad.t', 'radar']];
/* what a guest can open: pages that need no account on the server either */
const GUEST = ['bizai', 'suppliers', 'schemes', 'legal', 'roadmap'];
const GUEST_NAV = ['#/bizai', '#/tools/suppliers', '#/tools/schemes', '#/tools/legal', '#/roadmap'].map((x) => NAV.find((n) => n[0] === x).slice(0, 4));
const setGuest = (on) => { state.guest = on; try { if (on) sessionStorage.setItem('bm.guest', '1'); else sessionStorage.removeItem('bm.guest'); } catch { /* ignore */ } };
state.hooks.startGuest = () => { setGuest(true); navigate('#/bizai'); };
function activeKey() {
  const p = location.hash.replace(/^#\/?/, '').split('?')[0];
  return ALL_PAGES.map((n) => n[3]).find((k) => p === k || p.startsWith(`${k}/`)) || '';
}
function renderChrome() {
  document.querySelector('.skip').textContent = t('nav.skip');
  document.getElementById('offline').textContent = t('offline.banner');
  const signed = !!state.session;
  const langBtn = h('button', { type: 'button', class: 'lang-box', 'aria-haspopup': 'dialog', 'aria-label': `${t('lang.pick')}: ${langMeta(getLang()).name}`, onclick: () => openLanguagePicker() },
    icon('globe', { size: 18 }), h('span', { class: 'lang-cur', text: langMeta(getLang()).name }), icon('down', { size: 16 }));
  const searchBtn = h('button', { type: 'button', class: 'hdr-search', 'aria-haspopup': 'dialog', 'aria-keyshortcuts': 'Control+K', 'aria-label': t('common.search'), onclick: () => openSearch({ nav: ALL_PAGES }) },
    icon('search', { size: 18 }), h('span', { class: 'hdr-search-t', text: t('hdr.search') }), h('kbd', { dir: 'ltr', text: 'Ctrl + K' }));
  const tourBtn = h('button', { type: 'button', class: 'tour-btn', title: t('tour.btn'), onclick: () => startTour() }, h('span', { class: 'tour-q', 'aria-hidden': 'true', text: '?' }), h('span', { class: 'sr-only', text: t('tour.btn') }));
  const who = (state.profile?.fullName || state.session?.user?.email || '').trim();
  const avatar = h('a', { class: 'avatar', href: '#/profile', 'aria-label': who ? `${t('nav.profile')}: ${who}` : t('nav.profile') }, who ? h('span', { 'aria-hidden': 'true', text: [...who][0].toLocaleUpperCase() }) : icon('user', { size: 20 }));
  const themeBtn = h('button', { type: 'button', role: 'switch', 'aria-checked': String(getTheme() === 'dark'), class: 'theme-toggle', 'aria-label': t('theme.dark'), onclick: (e) => {
    toggleTheme(); e.currentTarget.setAttribute('aria-checked', String(getTheme() === 'dark'));
  } }, sunArt(), moonArt());
  const menuBtn = h('button', { type: 'button', class: 'menu-btn', 'aria-label': t('menu.open'), 'aria-haspopup': 'dialog', onclick: () => openMenu({ nav: signed ? ALL_PAGES : GUEST_NAV, activeKey: activeKey(), onTour: signed && tourPage() ? () => startTour() : null }) }, icon('menu', { size: 26 }));
  const onSignIn = location.hash.startsWith('#/welcome');
  const guest = !signed && state.guest;
  document.body.classList.toggle('signed-out', !signed && !guest);
  const home = signed ? '#/dashboard' : '#/';
  mount(header,
    h('div', { class: 'header-inner' },
      h('div', { class: 'header-left' }, menuBtn,
        // the logo always takes you home (and back to the top if you are already there)
        h('a', { class: 'brand', href: home, 'aria-label': `BIZ MITRA — ${t('menu.home')}`, onclick: (e) => {
          if (location.hash === home || (!signed && (location.hash === '' || location.hash === '#/'))) { e.preventDefault(); window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); }
        } }, brandMark(42), h('span', { class: 'brand-name', text: 'BIZ MITRA' }))),
      signed && searchBtn,
      h('div', { class: 'header-tools' },
        !signed && !onSignIn && h('a', { class: 'btn btn-quiet btn-small', href: '#/welcome', text: t('nav.signin') }),
        h('div', { class: 'header-opts' }, langBtn, themeBtn, signed && tourPage() && tourBtn), signed && avatar)));
  if (!signed && !guest) { nav.hidden = true; clear(nav); return; }
  nav.hidden = false;
  const key = activeKey();
  mount(nav, h('ul', {}, (guest ? GUEST_NAV : NAV).map(([href, ic, label, k, extra]) => h('li', { class: extra || '' }, h('a', { href, class: 'nav-link', 'aria-current': k === key ? 'page' : undefined }, icon(ic, { size: 24 }), h('span', { text: t(label) }))))));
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
  if (a === 'bizai' || a === 'mentor') return 'bizai';   // '#/mentor' is the older address of this page
  if (a === 'analysis') return 'analysis';
  if (a === 'radar') return 'radar';
  if (a === 'roadmap') return 'roadmap';
  return 'home';
}
const VIEWS = { landing, dashboard, welcome, onboarding, projects, project: projectView, suppliers, schemes, legal, profile, bizai, analysis, radar, roadmap, needAccount };

function redirect(hash) { history.replaceState(null, '', hash); lastHash = hash; }

function route({ keepScroll = false } = {}) {
  // a popup (e.g. 'new business') must not stay open on top of the next screen
  if (!keepScroll) document.querySelectorAll('dialog.modal[open]').forEach((d) => d.close());
  const { segs, query } = parse();
  let name = resolve(segs);
  if (!state.session) {
    if (name === 'home') name = 'landing';
    else if (name !== 'welcome' && state.guest) { if (!GUEST.includes(name)) name = 'needAccount'; }
    else if (name !== 'welcome') { redirect('#/'); name = 'landing'; }
  }
  else if (onboardingPending() && name !== 'onboarding' && name !== 'profile') { redirect('#/onboarding'); name = 'onboarding'; }
  else if (name === 'welcome' || name === 'home') { redirect('#/dashboard'); name = 'dashboard'; }
  else if (name === 'onboarding' && !onboardingPending() && !state.profile) { redirect('#/projects'); name = 'projects'; }

  const params = name === 'project' ? { id: decodeURIComponent(segs[1]) } : {};
  const scrollY = window.scrollY;
  stopTour();
  closeGuide();
  current?.cleanup?.();
  let view;
  try { view = VIEWS[name]({ params, query }); }
  catch (e) { console.error(e); view = { el: h('div', { class: 'page' }, h('h1', { id: 'page-title', tabindex: '-1', text: t('err.generic') })), title: t('err.generic') }; }
  current = view;
  renderChrome();
  const afterSwap = () => { if (!keepScroll) { if (!autoTour()) guidePage(name); } };
  const swap = () => {
    mount(main, view.el);
    document.title = `${view.title || ''}${view.title ? ' · ' : ''}BIZ MITRA`;
    if (keepScroll) { window.scrollTo({ top: scrollY, behavior: 'instant' }); return; }
    window.scrollTo({ top: 0, behavior: 'instant' });
    (main.querySelector('h1') || main).focus({ preventScroll: true });   // screen readers hear the new page
  };
  if (document.startViewTransition && !prefersReducedMotion() && !keepScroll) {
    const vt = document.startViewTransition(swap);
    vt.updateCallbackDone?.then(afterSwap).catch(() => {});
    [vt.ready, vt.finished].forEach((p) => p?.catch?.(() => {}));
  } else { swap(); afterSwap(); }
}
window.addEventListener('bm:tab', () => autoTour());   // project tabs change without a route change
window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k' || !state.session) return;
  e.preventDefault(); openSearch({ nav: ALL_PAGES });
});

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

// Google sign-in comes back through auth-callback.html, which always lands on "#/".
const cameFromCallback = () => { try { return new URL(document.referrer).pathname.endsWith('/auth-callback.html'); } catch { return false; } };
let fromGoogle = cameFromCallback() && location.hash === '#/' && performance.getEntriesByType('navigation')[0]?.type === 'navigate';

async function boot() {
  applyDocLang(); initGuide(); renderChrome();
  const overlay = fromGoogle ? showAuthOverlay('in') : null;
  fromGoogle = false;
  mount(main, h('div', { class: 'page boot' }, h('div', { class: 'spinner big', role: 'status', 'aria-label': t('common.loading') })));
  if (!navigator.onLine) document.getElementById('offline').hidden = false;
  try { state.guest = sessionStorage.getItem('bm.guest') === '1'; } catch { /* ignore */ }
  try { state.meta = await auth.fetchMeta(); }
  catch (e) { await overlay?.done({ now: true }); bootError(e, boot); return; }
  try {
    await auth.initAuth(state.meta);
    state.session = await auth.getSession();
    if (state.session) await bootstrapSession();
  } catch (e) {
    if (e?.status === 401) { clearSession(); } else { await overlay?.done({ now: true }); bootError(e, boot); return; }
  }
  auth.onAuthChange((event, session) => {
    if (event === 'SIGNED_OUT' && state.session && !signingOut) handleExpired();
    if (event === 'TOKEN_REFRESHED' && session) state.session = session;
  });
  if (!location.hash) redirect(state.session ? '#/dashboard' : '#/');
  lastHash = location.hash;
  mountVoice();
  route();
  if (overlay) { await overlay.done(); focusHeading(); }
}
boot();

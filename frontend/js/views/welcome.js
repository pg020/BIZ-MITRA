// Sign-in page (route #/welcome). Calm and flat on purpose: logo, one card, two ways in.
import { brandMark } from '../art.js';
import { h, icon, notice, mount } from '../ui.js';
import { t, fallbackNote } from '../i18n.js';
import { state } from '../state.js';
import * as auth from '../auth.js';
import { fillBar } from '../voice-fill.js';

const IDEA_KEY = 'bm.idea';
export const getSavedIdea = () => { try { return localStorage.getItem(IDEA_KEY) || ''; } catch { return ''; } };
export const clearSavedIdea = () => { try { localStorage.removeItem(IDEA_KEY); } catch { /* ignore */ } };
export const saveIdea = (text) => { try { const v = String(text || '').trim(); v ? localStorage.setItem(IDEA_KEY, v) : localStorage.removeItem(IDEA_KEY); } catch { /* ignore */ } };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function welcome() {
  const signin = buildSignIn();
  const note = fallbackNote();
  const card = h('section', { class: 'auth-card', 'aria-labelledby': 'page-title' },
    h('span', { class: 'auth-mark', role: 'img', 'aria-label': 'BIZ MITRA' }, brandMark(72)),
    h('h1', { id: 'page-title', tabindex: '-1', text: t('signin.title') }),
    h('p', { class: 'auth-sub', text: t('signin.sub') }),
    state.flash && notice('warn', state.flash),
    signin.el,
    note && h('p', { class: 'hint', role: 'status', text: note }),
    h('div', { class: 'auth-guest' }, h('button', { type: 'button', class: 'btn btn-quiet btn-block', 'data-voice': 'ok', onclick: () => state.hooks.startGuest() }, icon('user', { size: 20 }), t('guest.btn')), h('p', { class: 'hint', text: t('guest.what') })),
    h('p', { class: 'hint auth-foot', text: t('signin.terms') }),
    h('p', { class: 'auth-foot' }, h('a', { class: 'btn btn-quiet btn-small auth-back', href: '#/' }, icon('left', { size: 18, flip: true }), t('signin.back'))));
  state.flash = null;
  return { el: h('div', { class: 'auth-wrap' }, card), title: t('signin.title'), cleanup: signin.cleanup };
}

function buildSignIn() {
  const el = h('div', { class: 'signin' });
  let resendTimer = null;
  if (!state.meta?.authConfigured || !auth.authReady()) {
    el.append(notice('warn', t('auth.notConfiguredText'), t('auth.notConfigured')));
    return { el, cleanup() {} };
  }
  const tabs = ['google', 'email'];
  const tablist = h('div', { class: 'tabs tabs-2', role: 'tablist', 'aria-label': t('auth.title') });
  const panels = {}, tabEls = {};
  const select = (name, focus) => tabs.forEach((n) => {
    tabEls[n].setAttribute('aria-selected', String(n === name)); tabEls[n].tabIndex = n === name ? 0 : -1;
    panels[n].hidden = n !== name; if (n === name && focus) tabEls[n].focus();
  });
  tabs.forEach((n) => {
    tabEls[n] = h('button', { type: 'button', role: 'tab', class: 'tab', id: `tab-${n}`, 'aria-controls': `pnl-${n}`, text: t(`auth.tab.${n}`), onclick: () => select(n) });
    tabEls[n].addEventListener('keydown', (e) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); select(e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[1] : tabs[(tabs.indexOf(n) + 1) % 2], true); } });
    tablist.append(tabEls[n]);
  });

  /* Google */
  const gErr = h('p', { class: 'field-error', role: 'alert' });
  const gBtn = h('button', { type: 'button', class: 'btn btn-google btn-block btn-lg' }, googleG(), t('auth.google'));
  gBtn.addEventListener('click', async () => {
    gBtn.disabled = true; gErr.textContent = '';
    try { await auth.signInWithGoogle(); } catch (e) { gErr.textContent = e.message || t('err.generic'); gBtn.disabled = false; }
  });
  panels.google = h('div', { role: 'tabpanel', id: 'pnl-google', 'aria-labelledby': 'tab-google' }, h('p', { class: 'hint', style: 'margin-bottom:.75rem', text: t('auth.googleHint') }), gBtn, gErr);

  /* Email code (6-digit OTP) */
  const body = h('div', { role: 'tabpanel', id: 'pnl-email', 'aria-labelledby': 'tab-email', hidden: true });
  panels.email = body;
  let email = '';
  const renderEmail = () => {
    const err = h('p', { class: 'field-error', role: 'alert' });
    const input = h('input', { id: 'em', type: 'email', name: 'email', autocomplete: 'email', inputmode: 'email', required: true, value: email, placeholder: 'name@example.com' });
    const send = h('button', { type: 'submit', class: 'btn btn-primary btn-block btn-lg', text: t('auth.sendCode') });
    const form = h('form', { class: 'form', novalidate: true }, fillBar(), h('div', { class: 'field' }, h('label', { for: 'em', text: t('auth.email') }), input), send, err);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '';
      const v = input.value.trim();
      if (!EMAIL_RE.test(v)) { input.setAttribute('aria-invalid', 'true'); err.textContent = t('auth.emailInvalid'); input.focus(); return; }
      input.removeAttribute('aria-invalid');
      send.disabled = true; send.textContent = t('auth.sending');
      try { await auth.sendEmailCode(v); email = v; renderCode(); }
      catch (ex) { err.textContent = ex.status === 429 ? t('auth.tooMany') : (ex.message || t('err.generic')); send.disabled = false; send.textContent = t('auth.sendCode'); }
    });
    mount(body, form);
  };
  const renderCode = () => {
    const err = h('p', { class: 'field-error', role: 'alert' });
    const info = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite', text: t('auth.codeSent', { email }) });
    const input = h('input', { id: 'otp', type: 'text', name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, pattern: '[0-9]{6}', required: true, class: 'otp', placeholder: '••••••' });
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); });
    const verify = h('button', { type: 'submit', class: 'btn btn-primary btn-block btn-lg', text: t('auth.verify') });
    const resend = h('button', { type: 'button', class: 'btn btn-quiet btn-small', disabled: true });
    const change = h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: t('auth.changeEmail'), onclick: () => { clearInterval(resendTimer); renderEmail(); } });
    let left = 30;
    const tick = () => { resend.textContent = left > 0 ? t('auth.resendIn', { s: left }) : t('auth.resend'); resend.disabled = left > 0; };
    const startTimer = () => { clearInterval(resendTimer); left = 30; tick(); resendTimer = setInterval(() => { left -= 1; tick(); if (left <= 0) clearInterval(resendTimer); }, 1000); };
    startTimer();
    resend.addEventListener('click', async () => {
      resend.disabled = true; err.textContent = '';
      try { await auth.sendEmailCode(email); info.textContent = t('auth.codeResent', { email }); startTimer(); }
      catch (ex) { err.textContent = ex.status === 429 ? t('auth.tooMany') : (ex.message || t('err.generic')); resend.disabled = false; }
    });
    const form = h('form', { class: 'form', novalidate: true }, info, fillBar(),
      h('div', { class: 'field' }, h('label', { for: 'otp', text: t('auth.code') }), input),
      verify, err, h('div', { class: 'actions actions-wrap' }, resend, change), h('p', { class: 'hint', text: t('auth.spam') }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '';
      if (!/^\d{6}$/.test(input.value)) { input.setAttribute('aria-invalid', 'true'); err.textContent = t('auth.codeInvalid'); input.focus(); return; }
      input.removeAttribute('aria-invalid');
      verify.disabled = true; verify.textContent = t('auth.verifying');
      try { await auth.verifyEmailCode(email, input.value); await state.hooks.afterSignIn(); }
      catch (ex) { err.textContent = ex.message || t('err.generic'); verify.disabled = false; verify.textContent = t('auth.verify'); input.focus(); }
    });
    mount(body, form);
    input.focus();
  };
  renderEmail();
  el.append(tablist, panels.google, panels.email);
  select('google');
  return { el, cleanup: () => clearInterval(resendTimer) };
}

function googleG() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('width', '22'); s.setAttribute('height', '22'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.5 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.4-4.8 7.1l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.4z"/><path fill="#FBBC05" d="M10.4 28.7a14.5 14.5 0 0 1 0-9.4l-7.8-6.1a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.2 0 11.4-2 15.2-5.5l-7.5-5.8c-2.1 1.4-4.7 2.3-7.7 2.3-6.4 0-11.7-4-13.6-9.8l-7.8 6C6.5 42.6 14.6 48 24 48z"/>';
  return s;
}

// What voice may touch. The rules live here, in code: the AI only suggests, this file decides.
//  • Anything not on the OK list is only lit up, and the person taps it.
//  • Delete, sign out, save, submit and permissions are never pressed. Passwords and codes are never filled.
import { prefersReducedMotion } from './ui.js';

const OK = 'a[href^="#/"], .chip-btn, .tab, .pf-link, .cta-pill, .tour-btn, summary, [data-voice="ok"]';
const MANUAL = '[type="submit"], [data-voice="manual"], [class*="btn-danger"], .drawer-danger, .modal-confirm button';
const SECRET = /pass(word|code)|otp|^code$|\bpin\b|cvv|card|account.?number|upi|aadhaar/i;

export const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert], [hidden]'); };
/** The open popup, or the page. The voice panel itself is never a target. */
export const voiceScope = () => [...document.querySelectorAll('dialog[open]:not(.voice-panel)')].pop() || document.getElementById('main') || document.body;

export function canFill(el) {
  return !!el && el.matches('input, select, textarea') && !el.disabled && !el.readOnly && !['hidden', 'password', 'file', 'button', 'submit'].includes(el.type)
    && el.autocomplete !== 'one-time-code' && !SECRET.test(`${el.name} ${el.id}`) && !SECRET.test(el.name) && !('noVoice' in el.dataset) && !el.closest('.voice-panel');
}
export const mayPress = (el) => el.matches(OK) && !el.matches(MANUAL) && !el.disabled;

const nameOf = (el) => (el.getAttribute('aria-label') || el.textContent || el.title || '').replace(/\s+/g, ' ').trim().slice(0, 110);
let registry = new Map();
/** Registers what is on screen right now and returns the list for the AI. Old ids stop working. */
export function collectControls() {
  registry = new Map();
  const scope = voiceScope(), out = [];
  const places = scope.id === 'main' ? [scope, document.getElementById('site-header')] : [scope];
  const vh = window.innerHeight;
  const found = places.flatMap((p) => (p ? [...p.querySelectorAll('button, summary, a[href]')] : [])).filter((el) => visible(el) && !el.disabled && nameOf(el));
  // what the person can see comes first, the rest of the page after it
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < vh ? 0 : 1; };
  found.map((el, i) => [inView(el), i, el]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 60).forEach(([, , el], i) => {
    const id = `c${i + 1}`; registry.set(id, el);
    out.push({ id, label: nameOf(el), manual: !mayPress(el) });
  });
  return out;
}
/** 'pressed', 'pointed' (the person must tap it) or null when it is not on screen any more. */
export function pressControl(id) {
  const el = registry.get(id);
  if (!el?.isConnected || !visible(el)) return null;
  const name = nameOf(el);
  if (mayPress(el)) { el.click(); return { how: 'pressed', name }; }
  pointAt(el);
  return { how: 'pointed', name };
}
export function pointAt(el) {
  if (!el) return false;
  document.querySelectorAll('.voice-point').forEach((n) => n.classList.remove('voice-point'));
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  el.classList.add('voice-point'); el.focus({ preventScroll: true });
  const off = () => { el.classList.remove('voice-point'); el.removeEventListener('click', off); };
  el.addEventListener('click', off); setTimeout(off, 15000);
  return true;
}

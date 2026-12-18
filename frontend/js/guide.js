// Voice help: says once what a page is for, and explains a form field when it is opened. Can be switched off at any time.
// Needs no AI: it uses the app's own translated text and the voices already on the device.
import { h, icon, speak, stopSpeaking, pickVoice, whenVoicesReady } from './ui.js';
import { t, getLang, isUiFallback } from './i18n.js';
import { state } from './state.js';

const KEY = 'bm.guide';
const FIELDS = ['name', 'category', 'description', 'location', 'estimatedBudget', 'stage', 'revenue', 'expenses', 'customers', 'team', 'fullName', 'age', 'gender'];
const SKIP = ['landing', 'welcome', 'onboarding'];   // these pages explain themselves step by step
const toldPages = new Set(), toldFields = new Set();
let bubble = null, timer = 0, mic = false;

export const guideOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export function setGuide(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* this tab only */ }
  if (!on) { hush(); close(); document.querySelectorAll('.guide-tip').forEach((n) => n.remove()); }
  else show(`${t('guide.on')}. ${document.getElementById('page-title')?.textContent || ''}`);
}
export const hush = () => { clearTimeout(timer); stopSpeaking(); };
/** Speaks only when help is on, no microphone is open, and the device has a voice for the language. */
export function say(text) {
  if (!text || !guideOn() || mic || isUiFallback()) return;
  clearTimeout(timer);
  timer = setTimeout(() => whenVoicesReady().then(() => { if (!mic && guideOn()) speak(text, getLang()); }), 250);
}
function close() { bubble?.remove(); bubble = null; }

function show(text) {
  close();
  const mine = bubble = h('aside', { class: 'guide no-print', 'aria-label': t('guide.on') },
    h('button', { type: 'button', class: 'guide-say', 'aria-label': t('guide.again'), title: t('guide.again'), onclick: () => say(text) }, icon('speaker', { size: 22 })),
    h('p', { text }),
    h('button', { type: 'button', class: 'guide-x', 'aria-label': t('common.close'), onclick: () => { hush(); close(); } }, icon('x', { size: 18 })),
    h('button', { type: 'button', class: 'guide-off link-btn', text: t('guide.off'), onclick: () => setGuide(false) }));
  document.body.append(mine);
  whenVoicesReady().then(() => { if (bubble === mine && (isUiFallback() || !pickVoice(getLang()))) mine.querySelector('p').append(h('small', { text: t('guide.noVoice') })); });
  setTimeout(() => { if (bubble === mine && !mine.matches(':hover, :focus-within')) close(); }, 12000);
  say(text);
}
/** Called after a page has been shown. */
export function guidePage(name) {
  hush(); close();
  if (!guideOn() || toldPages.has(name) || SKIP.includes(name) || (!state.session && !state.guest)) return;
  const title = document.querySelector('#main h1')?.textContent.trim(), sub = document.querySelector('#main .lead')?.textContent.trim();
  if (!title || !sub) return;
  toldPages.add(name); show(`${title}. ${sub}`.replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, ''));   // emoji would be read aloud
}

function fieldTip(el) {
  const name = el.name, box = el.closest('.field');
  if (!guideOn() || !box || !FIELDS.includes(name) || box.querySelector('.guide-tip')) return;
  const text = t(`guide.f.${name}`);
  document.querySelectorAll('.guide-tip').forEach((n) => n.remove());
  // pressing the speaker must not take the keyboard away from the field
  box.append(h('p', { class: 'guide-tip' }, h('button', { type: 'button', tabindex: '-1', 'aria-label': t('guide.again'), onpointerdown: (e) => e.preventDefault(), onclick: () => say(text) }, icon('speaker', { size: 18 })), h('span', { text })));
  if (!toldFields.has(name)) { toldFields.add(name); say(text); }
}
export function initGuide() {
  document.addEventListener('focusin', (e) => { if (e.target.matches?.('input, select, textarea')) fieldTip(e.target); });
  window.addEventListener('bm:mic', (e) => { mic = e.detail; if (mic) { clearTimeout(timer); close(); } });
  window.addEventListener('langchange', () => { hush(); close(); toldFields.clear(); });
}

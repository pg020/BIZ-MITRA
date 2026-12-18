// Voice guide. Explains each page out loud, and explains every answer box when it is tapped.
//  • Tapping a box: the box's question and what to write is read out, a short tip shows under it, and a small mic
//    appears inside the box. Type the answer, or tap that mic and say it. Moving to another box moves the mic there.
//  • With the gold mic on, the guide pauses the listening while it talks, then listens for the answer to the box.
//  • Browsers only allow speech after the first tap on a page: until then the words wait, and play on that tap.
// Needs no AI: it uses the app's own translated text and the voices already on the device. It can be switched off.
import { h, icon, speak, stopSpeaking, pickVoice, whenVoicesReady, recognitionSupported } from './ui.js';
import { t, getLang, isUiFallback } from './i18n.js';
import { state } from './state.js';
import { canFill, visible } from './voice-controls.js';
import { micIsOn, holdMic, releaseMic, setVoiceTarget, listenFor, isListeningFor, isOneShotFor, stopMic, boxLabel, useBoxHelpers } from './voice.js';

const KEY = 'bm.guide';
const SKIP = ['landing', 'welcome', 'onboarding'];   // these pages explain themselves step by step
const toldPages = new Set();
let bubble = null, timer = 0;

export const guideOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export function setGuide(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* this tab only */ }
  if (!on) { hush(); close(); }
  else show(`${t('guide.on')}. ${document.getElementById('page-title')?.textContent || ''}`);
}

/* ---------- talking ---------- */
const canTalk = () => !isUiFallback() && 'speechSynthesis' in window;
const activated = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;
let holding = false, guard = 0, waiting = null, wake = null;
function endHold() { clearTimeout(guard); if (holding) { holding = false; releaseMic(); } }
export const hush = () => { clearTimeout(timer); waiting = null; wake?.remove(); wake = null; stopSpeaking(); endHold(); };

/**
 * Says the text when voice help is on. The gold mic, if on, waits meanwhile and listens again afterwards.
 * after() runs once the words were spoken to the end. keepHold: the mic keeps waiting afterwards (the tour has more
 * to say; hush() or the next talk() ends the wait). Returns false when nothing can be said.
 */
export function talk(text, { after, keepHold = false } = {}) {
  if (!text || !guideOn() || !canTalk()) return false;
  clearTimeout(timer);
  if (!activated()) { waiting = { text, after, keepHold }; showWake(); return true; }
  if (micIsOn()) { holding = true; holdMic(); }
  timer = setTimeout(() => whenVoicesReady().then(() => {
    if (!pickVoice(getLang())) { endHold(); return; }
    let ended = false;
    const finish = () => { if (ended) return; ended = true; clearTimeout(guard); if (!keepHold) endHold(); after?.(); };
    const r = speak(text, getLang(), {
      onEnd: finish,
      onError: (e) => { ended = true; endHold(); if (e === 'not-allowed') { waiting = { text, after, keepHold }; showWake(); } },
    });
    if (!r.ok) { endHold(); return; }
    clearTimeout(guard); guard = setTimeout(finish, 5000 + text.length * 110);   // some browsers never say "ended"
  }), 120);
  return true;
}
/** Old name, used by the tour. */
export const say = (text) => talk(text);

/** Before the first tap the browser keeps the guide silent: say so, and speak on that tap. */
function showWake() {
  if (wake) return;
  wake = h('p', { class: 'guide-wake no-print', role: 'status' }, icon('speaker', { size: 18 }), h('span', { text: t('guide.tapToHear') }));
  document.body.append(wake);
}
function onFirstTap() {
  if (!waiting || !activated()) return;
  const w = waiting; waiting = null; wake?.remove(); wake = null;
  talk(w.text, { after: w.after, keepHold: w.keepHold });
}

/* ---------- the page ---------- */
function close() { bubble?.remove(); bubble = null; }
export function closeGuide() { close(); }
function show(text) {
  close();
  const mine = bubble = h('aside', { class: 'guide no-print', 'aria-label': t('guide.on') },
    h('button', { type: 'button', class: 'guide-say', 'aria-label': t('guide.again'), title: t('guide.again'), onclick: () => talk(text) }, icon('speaker', { size: 22 })),
    h('p', { text }),
    h('button', { type: 'button', class: 'guide-x', 'aria-label': t('common.close'), onclick: () => { hush(); close(); } }, icon('x', { size: 18 })),
    h('button', { type: 'button', class: 'guide-off link-btn', text: t('guide.off'), onclick: () => setGuide(false) }));
  document.body.append(mine);
  whenVoicesReady().then(() => { if (bubble === mine && (isUiFallback() || !pickVoice(getLang()))) mine.querySelector('p').append(h('small', { text: t('guide.noVoice') })); });
  setTimeout(() => { if (bubble === mine && !mine.matches(':hover, :focus-within')) close(); }, 14000);
  talk(text);
}
/** Called after a page without a tour has been shown: what the page is for, then what to do next. */
export function guidePage(name) {
  hush(); close();
  if (!guideOn() || toldPages.has(name) || SKIP.includes(name) || (!state.session && !state.guest)) return;
  const title = document.querySelector('#main h1')?.textContent.trim(), sub = document.querySelector('#main .lead')?.textContent.trim();
  if (!title || !sub) return;
  toldPages.add(name);
  show(`${title}. ${sub} ${askText()}`.replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, ''));   // emoji would be read aloud
}
const askText = () => (micIsOn() ? t('tour.askOn') : t('tour.ask'));
/** After a page has been explained: ask what the person wants to do (the gold mic then listens, if on). */
export function askNext() { talk(askText()); }

/* ---------- answer boxes ---------- */
const NO_MIC_TYPES = ['date', 'time', 'datetime-local', 'month', 'week', 'color', 'range'];
const canListen = () => recognitionSupported() || (!!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
/** A box the guide explains: something to write or choose, on the page or in a popup, never a secret. */
export const isBox = (el) => !!el?.matches?.('input, select, textarea') && canFill(el)
  && !['checkbox', 'radio', 'submit', 'button', 'reset', 'image'].includes(el.type)
  && !el.closest('.site-header, .site-nav, .drawer, .composer, .biz-composer, .tour, [data-no-guide]')
  && !!el.closest('#main, dialog');
const touched = new WeakSet();   // lists the person (or the voice) has already chosen from
useBoxHelpers({ isBox, touched });

let cur = null, mic = null, tip = null, lastBox = null, leftAt = 0, ro = null, typedBox = null, micWasOn = false;

const clean = (s) => String(s || '').replace(/\(\s*₹\s*\)|₹/g, '').replace(/\s*\*\s*$/, '').replace(/\s+/g, ' ').trim();
// end a sentence with the language's own full stop
const stop = (s) => {
  if (!s || /[.?!।॥؟۔:]$/.test(s)) return s;
  if (/[\u0600-\u06FF]/.test(s)) return `${s}۔`;
  if (/[\u0900-\u09FF]/.test(s)) return `${s}।`;   // Hindi, Marathi, Bengali, Assamese
  return `${s}.`;
};
function hintOf(el) {
  const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  const described = ids.map((id) => document.getElementById(id)).find((n) => n && !n.matches('.field-error, [role="alert"]') && n.textContent.trim());
  const near = el.closest('.field')?.querySelector('.hint:not(.field-error)');
  return clean(described?.textContent || near?.textContent || '');
}
/** What is read out for a box: its question, what to put in it, the choices, and how to answer. */
export function explainBox(el) {
  const parts = [stop(clean(boxLabel(el)))];
  const own = (el.name && t(`guide.f.${el.name}`, {}, true)) || hintOf(el);
  if (own) parts.push(stop(own));
  if (el.tagName === 'SELECT') {
    const opts = [...el.options].filter((o) => o.value !== '' && o.textContent.trim()).map((o) => o.textContent.trim());
    if (opts.length && opts.length <= 8) parts.push(t('fg.choose', { list: opts.join(', ') }));
  }
  if (el.required) parts.push(t('fg.required'));
  parts.push(micIsOn() ? t('fg.howOn') : showsMic(el) ? t('fg.howMic') : t('fg.howType'));
  return parts.join(' ');
}
const showsMic = (el) => canListen() && !NO_MIC_TYPES.includes(el.type);

function paintMic() {
  if (!mic || !cur) return;
  const live = isListeningFor(cur);
  mic.classList.toggle('is-live', live);
  mic.setAttribute('aria-pressed', String(live));
  mic.setAttribute('aria-label', live ? t('fg.micStop') : t('fg.mic'));
  mic.title = live ? t('fg.micStop') : t('fg.mic');
}
/** The box's mic sits inside the box, at its end. */
function placeMic() {
  if (!mic || !cur || !mic.isConnected) return;
  const size = 38, select = cur.tagName === 'SELECT', area = cur.tagName === 'TEXTAREA';
  const inset = 5 + (select ? 26 : 0), rtl = getComputedStyle(cur).direction === 'rtl';
  mic.style.top = `${area ? cur.offsetTop + 6 : cur.offsetTop + (cur.offsetHeight - size) / 2}px`;
  mic.style.left = `${rtl ? cur.offsetLeft + inset : cur.offsetLeft + cur.offsetWidth - size - inset}px`;
}
function placeTip(el) {
  const field = el.closest('.field');
  if (field) { field.append(tip); return; }
  const row = el.closest('.map-search, .ms-field, .ctl');
  (row?.closest('.map-search') || row || el).after(tip);
}
function leave() {
  if (!cur) return;
  const was = cur;
  ro?.disconnect(); ro = null;
  mic?.parentElement?.classList.remove('fmic-host'); mic?.remove(); tip?.remove();
  was.classList.remove('has-fmic');
  if (isOneShotFor(was)) stopMic();      // that box's own mic goes off with it (the gold mic, if on, stays on)
  setVoiceTarget(null);
  cur = mic = tip = null; leftAt = Date.now();
}
function enter(el) {
  // the same box with its tip still showing: nothing to do (a page may rebuild around a box, taking the tip away)
  if (cur === el && tip?.isConnected && (!mic || mic.isConnected)) return;
  leave();
  close();
  cur = el; typedBox = null;
  const text = explainBox(el);
  tip = h('p', { class: 'guide-tip', role: 'note' },
    h('button', { type: 'button', tabindex: '-1', 'aria-label': t('guide.again'), title: t('guide.again'), onpointerdown: (e) => e.preventDefault(), onclick: () => talk(explainBox(el)) }, icon('speaker', { size: 18 })),
    h('span', { text }));
  placeTip(el);
  if (showsMic(el)) {
    mic = h('button', { type: 'button', class: 'fmic no-print', tabindex: '-1', 'aria-pressed': 'false' }, icon('mic', { size: 20 }));
    // pressing the mic must not take the keyboard away from the box
    mic.addEventListener('pointerdown', (e) => e.preventDefault());
    mic.addEventListener('click', () => { if (isListeningFor(el)) stopMic(); else { hush(); listenFor(el); } });
    el.parentElement.classList.add('fmic-host'); el.parentElement.append(mic); el.classList.add('has-fmic');
    placeMic(); paintMic();
    ro = new ResizeObserver(placeMic); ro.observe(el);
  }
  // with the gold mic on, what is said now goes into this box
  if (micIsOn()) setVoiceTarget(el);
  // the same box again straight away (e.g. after pressing its own mic) is not read twice
  if (el !== lastBox || Date.now() - leftAt > 4000) talk(text);
  lastBox = el;
}

export function initGuide() {
  let blurTimer = 0;
  document.addEventListener('focusin', (e) => { clearTimeout(blurTimer); if (isBox(e.target)) enter(e.target); });
  document.addEventListener('focusout', () => {
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
      const a = document.activeElement;
      if (cur && a !== cur && !isBox(a)) leave();
    }, 180);
  });
  // typing wins: the guide stops talking, and the gold mic stops writing into this box
  document.addEventListener('input', (e) => { if (e.isTrusted && e.target === cur && !e.target.matches('select')) { typedBox = cur; hush(); if (micIsOn()) setVoiceTarget(null); } });
  document.addEventListener('change', (e) => { if (e.target?.tagName === 'SELECT') touched.add(e.target); });
  window.addEventListener('bm:voice', (e) => {
    // the gold mic was just switched on while a box is open (and not being typed in): answers go into that box
    const justOn = e.detail.on && !micWasOn; micWasOn = e.detail.on;
    if (justOn && cur && !e.detail.target && document.activeElement === cur && typedBox !== cur) setVoiceTarget(cur);
    paintMic();
  });
  window.addEventListener('resize', placeMic);
  ['click', 'keydown'].forEach((ev) => document.addEventListener(ev, onFirstTap, true));
  window.addEventListener('langchange', () => { hush(); close(); if (cur) { const el = cur; leave(); lastBox = null; if (document.activeElement === el) enter(el); } });
  // a new page: drop the old box (the page itself stops old speech when it explains itself)
  window.addEventListener('hashchange', () => { clearTimeout(blurTimer); if (cur && (!cur.isConnected || document.activeElement !== cur)) leave(); });
}

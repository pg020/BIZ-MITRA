// Voice assistant: one floating mic on every screen.
//  • Tap with a text box focused → dictation into that box.
//  • Tap anywhere else → full Gemini-powered voice command & form-filling assistant in all 13 languages.
//  • Works with browser SpeechRecognition AND MediaRecorder → Gemini audio fallback.
import { h, icon, createRecognizer, recognitionSupported, micErrorText, speak, stopSpeaking, toast, errorText, micOn } from './ui.js';
import { t, getLang, setLang, langMeta, isUiFallback, LANGS } from './i18n.js';
import { state, navigate } from './state.js';
import { INTENTS, matchIntent, matchLanguage, exampleWord } from './voice-intents.js';
import { interpretWithGemini, collectScreenContext } from './voice-gemini.js';
import { toggleTheme, setTheme } from './theme.js';
import { lastProjectId } from './growth.js';
import { canFill, pointAt, pressControl, visible, voiceScope } from './voice-controls.js';

const ROUTES = {
  dashboard: '#/dashboard', projects: '#/projects', prices: '#/tools/suppliers',
  loans: '#/tools/schemes', legal: '#/tools/legal', profile: '#/profile',
  onboarding: '#/onboarding', roadmap: '#/roadmap', newproject: '#/projects?new=1',
  welcome: '#/welcome', bizai: '#/bizai', analysis: '#/analysis', radar: '#/radar',
};
const TEXT_FIELD = 'textarea, input[type="text"], input[type="search"], input[type="email"], input[type="number"], input:not([type])';
let panel, ui, rec = null, listening = false, mediaRec = null, recording = false, dictTarget = null, fab = null;

const signed = () => !!state.session;
const say = (msg, lang = getLang()) => { if (msg && !isUiFallback()) speak(msg, lang); };

/* ---------- form filling ---------- */
const FIELD_ALIASES = {
  sales: 'revenue', income: 'revenue', costs: 'expenses', cost: 'expenses',
  businessDescription: 'description', idea: 'description', work: 'description', summary: 'description',
  businessName: 'name', title: 'name', projectName: 'name',
  budget: 'estimatedBudget', budgetInr: 'estimatedBudget', estimated_budget: 'estimatedBudget',
  city: 'location', place: 'location', district: 'location', address: 'location',
  projectId: 'project', people: 'team', workers: 'team', staff: 'team', customersCount: 'customers',
  query: 'q', search: 'q', loanQuery: 'q', q: 'query',
};

function findFieldElement(scope, rawKey) {
  for (const k of [rawKey, FIELD_ALIASES[rawKey]].filter(Boolean)) {
    const exact = [...scope.querySelectorAll(`[name="${CSS.escape(k)}"], #${CSS.escape(k)}`)].find((el) => canFill(el) && visible(el));
    if (exact) return exact;
  }
  return null;   // no guessing by similar words: an unknown field stays empty
}
const labelOf = (el) => {
  const l = el.type === 'radio' ? el.closest('.field, fieldset')?.querySelector('legend, label') : el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
  return (l?.textContent || el.getAttribute('aria-label') || el.name).replace(/\s*\*\s*$/, '').replace(/\s+/g, ' ').trim();
};
const fire = (el, ...types) => types.forEach((ty) => el.dispatchEvent(new Event(ty, { bubbles: true })));

/** Fills what is on screen and returns what the fields really contain afterwards, as "label: value". */
function applyFields(fields = {}) {
  const scope = voiceScope(), done = [];
  for (const [key, rawVal] of Object.entries(fields || {})) {
    const val = rawVal == null ? '' : String(rawVal).trim();
    const el = val && findFieldElement(scope, key);
    if (!el) continue;
    const low = val.toLowerCase();
    let shown = '';
    if (el.type === 'radio') {
      const match = [...scope.querySelectorAll(`input[type="radio"][name="${CSS.escape(el.name)}"]`)].find((r) => r.value.toLowerCase() === low);
      if (!match) continue;
      match.checked = true; fire(match, 'change'); shown = (match.closest('label')?.textContent || match.value).replace(/\s+/g, ' ').trim();
    } else if (el.type === 'checkbox') {
      el.checked = /^(true|1|yes|on)$/i.test(val); fire(el, 'change'); shown = el.checked ? '✓' : '✗';
    } else if (el.tagName === 'SELECT') {
      const opts = [...el.options], same = (o) => o.textContent.trim().toLowerCase();
      const near = opts.filter((o) => o.value && same(o).includes(low));
      const match = opts.find((o) => o.value.toLowerCase() === low) || opts.find((o) => same(o) === low) || (near.length === 1 ? near[0] : null);
      if (!match) continue;
      el.value = match.value; fire(el, 'change'); shown = el.selectedOptions[0]?.textContent.trim() || '';
    } else {
      el.value = el.type === 'number' ? val.replace(/[^\d.]/g, '') : el.maxLength > 0 ? val.slice(0, el.maxLength) : val;
      if (!el.value) continue;
      fire(el, 'input', 'change'); shown = el.value;
    }
    el.classList.add('voice-filled'); setTimeout(() => el.classList.remove('voice-filled'), 2200);
    done.push({ el, text: `${labelOf(el)}: ${shown}` });
  }
  done[0]?.el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  return done;
}
/** A search form may run by voice. Every other form is only pointed at: the person presses the button. */
function finishForm(el) {
  const form = el?.form || el?.closest('form'); if (!form) return false;
  if (form.matches('.filters')) { setTimeout(() => form.requestSubmit(), 350); return false; }
  const btn = form.querySelector('[type="submit"]');
  return btn && !btn.disabled ? pointAt(btn) : false;
}

/* ---------- actions ---------- */
function run(id, customReply, lang = getLang()) {
  const it = INTENTS.find((x) => x.id === id);
  const needsAuth = ['dashboard', 'projects', 'newproject', 'profile', 'onboarding', 'mentor', 'blueprint', 'plan', 'tasks', 'slides', 'analyse', 'analysis', 'radar'].includes(id)
    || (!state.guest && ['bizai', 'prices', 'loans', 'legal', 'roadmap'].includes(id));
  if (needsAuth && !signed()) {
    setResult(t('voice.needSignin'), true);
    navigate('#/welcome');
    closeSoon();
    return true;
  }
  const name = it ? t(it.nav) : { onboarding: t('nav.profile'), roadmap: t('nav.roadmap'), welcome: t('nav.signin'), analysis: t('ana.nav'), radar: t('rad.t') }[id] || (['blueprint', 'plan', 'tasks', 'slides'].includes(id) ? t(`tab.${id}`) : id);
  const go = (hash, then) => {
    setResult(customReply || t('voice.opening', { name }), false);
    navigate(hash);
    closeSoon();
    if (then) setTimeout(then, 700);
  };
  const pid = lastProjectId() || [...state.cache.projectById.keys()][0];
  switch (id) {
    case 'home': go(signed() ? '#/dashboard' : '#/'); break;
    case 'start': case 'welcome': go('#/welcome'); break;
    case 'analyse': go('#/dashboard', () => { const el = document.getElementById('g-desc'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.focus({ preventScroll: true }); }); break;
    case 'map':
      if (signed()) go('#/dashboard', () => document.getElementById('map-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      else go('#/', () => document.getElementById('map-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      break;
    case 'mentor': case 'blueprint': case 'plan': case 'tasks': case 'slides':
      go(pid ? `#/projects/${encodeURIComponent(pid)}?tab=${id}` : '#/projects');
      break;
    case 'theme': toggleTheme(); setResult(customReply || t('voice.themeSet'), false); closeSoon(); break;
    case 'help': setResult(t('voice.tryFull'), false); break;
    default:
      if (ROUTES[id]) go(ROUTES[id]);
      else return false;
  }
  if (id !== 'help' && id !== 'theme') say(customReply || t('voice.opening', { name }), customReply ? lang : getLang());
  return true;
}

let closeTimer = null;
function closeSoon() { clearTimeout(closeTimer); closeTimer = setTimeout(() => panel?.open && panel.close(), 1200); }

let handsFreeTurns = 0, previous = '', viaMic = false;   // viaMic: the last message was spoken, not typed
/** After a question or a filled form the mic opens once more, but only when the app has finished speaking. */
function listenAgain() {
  if (!viaMic || handsFreeTurns >= 2 || !panel?.open) return;
  handsFreeTurns++;
  setTimeout(() => { if (panel?.open && !recording && !listening) startMic(); }, 350);
}
function answer(msg, lang, then) {
  setResult(msg);
  const r = msg && !isUiFallback() ? speak(msg, lang, { onEnd: then, onError: then }) : { ok: false };
  if (!r.ok && then) setTimeout(then, 2500);
}
function askBizAi(text, reply, lang) {
  if (!signed() && !state.guest) { setResult(t('voice.needSignin'), true); navigate('#/welcome'); closeSoon(); return true; }
  answer(reply || t('voice.opening', { name: t('nav.bizai') }), lang);
  // in a project's mentor chat the question stays there; everywhere else it goes to Biz AI
  const box = document.getElementById('chat-input'), btn = document.querySelector('.mentor .send-btn');
  if (box && btn && visible(box) && !btn.disabled) { box.value = text; fire(box, 'input'); btn.click(); }
  else if (state.hooks.askBizAi) state.hooks.askBizAi(text);
  else { state.pendingAsk = text; navigate('#/bizai'); }
  closeSoon();
  return true;
}

function executeAiResult(res, heard = '') {
  if (!res || res.error) return false;
  const lang = res.spokenLanguage || getLang();
  if (res.transcript && ui?.heard) ui.heard.textContent = t('voice.heardIs', { text: res.transcript });
  previous = `The user said: ${res.transcript || heard}. You answered: ${res.reply || ''}`;
  const hasFields = res.fields && Object.keys(res.fields).length > 0;
  const currentBase = (location.hash || '#/').split('?')[0];
  const targetBase = res.target && ROUTES[res.target] ? ROUTES[res.target].split('?')[0] : '';
  const sameScreen = targetBase && currentBase === targetBase && res.target !== 'newproject';

  if (res.action === 'navigate' && sameScreen && hasFields) res = { ...res, action: 'fill_fields' };
  const openEmail = () => { if (res.fields?.email) document.getElementById('tab-email')?.click(); };
  const fill = () => {
    openEmail();
    const done = applyFields(res.fields);
    if (!done.length) return false;
    const list = done.map((d) => d.text).join(' · ');
    if (panel?.open) {
      // always shown from the fields themselves; spoken by the AI in the speaker's language, or read from the fields
      setResult(t('voice.filledList', { list }));
      const say = lang === getLang() || !res.reply ? t('voice.filledList', { list }) : res.reply;
      const then = () => { if (res.submit) { panel?.close(); finishForm(done[0].el); } else listenAgain(); };
      const r = speak(say, lang, { onEnd: then, onError: then });
      if (!r.ok) setTimeout(then, 3500);
    } else { toast(t('voice.filledList', { list }), { timeout: 9000 }); if (res.submit) finishForm(done[0].el); }
    return true;
  };

  if (res.action === 'navigate' && hasFields && res.target) {
    const ok = run(res.target, res.reply, lang);
    if (ok) setTimeout(fill, 1500);   // the panel has closed and the new page or popup is ready
    return ok;
  }
  switch (res.action) {
    case 'language':
      if (res.languageCode) {
        const name = langMeta(res.languageCode).name;
        setLang(res.languageCode);
        answer(res.reply || t('voice.langSet', { name }), res.languageCode);
        closeSoon();
        return true;
      }
      return false;
    case 'theme':
      if (res.themeMode === 'dark' || res.themeMode === 'light') setTheme(res.themeMode);
      else toggleTheme();
      answer(res.reply || t('voice.themeSet'), lang);
      closeSoon();
      return true;
    case 'sign_out':
      if (!signed()) return false;
      // never signed out by voice: show the button instead
      answer(t('voice.tapIt', { name: t('profile.signOut') }), getLang());
      panel?.close(); navigate('#/profile?tab=security');
      setTimeout(() => pointAt(document.querySelector('.sec-how .btn-danger-outline')), 700);
      return true;
    case 'press': {
      panel?.close();
      const r = pressControl(res.controlId);
      if (!r) return false;
      const msg = t(r.how === 'pressed' ? 'voice.opening' : 'voice.tapIt', { name: r.name });
      toast(msg); say(msg, getLang());
      return true;
    }
    case 'ask':
      answer(res.reply || t('voice.nomatch'), lang, listenAgain);
      return true;
    case 'fill_fields':
      if (fill()) return true;
      if (res.target && !sameScreen) return run(res.target, res.reply, lang);
      return false;
    case 'mentor_ask':
      return askBizAi(res.mentorMessage || res.transcript || heard, res.reply, lang);
    case 'navigate':
      return res.target ? run(res.target, res.reply, lang) : false;
    case 'help':
      answer(res.reply || t('voice.tryFull'), lang);
      return true;
    default:
      return false;
  }
}

async function handle(text) {
  const spoken = String(text || '').trim();
  if (!spoken) return;
  ui.heard.textContent = t('voice.heardIs', { text: spoken });

  const words = spoken.split(/\s+/).filter(Boolean);
  const ctx = collectScreenContext();
  const simpleCommand = words.length <= 2 && ctx.visibleFields.length === 0 && !previous;

  const lc = words.length <= 3 ? matchLanguage(spoken) : null;
  if (lc) { const name = langMeta(lc).name; setLang(lc); answer(t('voice.langSet', { name }), lc); closeSoon(); return; }

  if (simpleCommand) {
    const id = matchIntent(spoken, getLang(), signed());
    if (id && run(id)) return;
  }

  setResult(t('voice.thinking'), false);
  const ai = await interpretWithGemini({ transcript: spoken, language: getLang(), signedIn: signed(), previous });
  if (executeAiResult(ai, spoken)) return;

  const fallbackId = matchIntent(spoken, getLang(), signed());
  if (fallbackId && run(fallbackId)) return;

  setResult(ai?.error ? errorText(ai.error) : ai?.reply || t('voice.nomatch'), true);
}

/* ---------- recognition + Gemini any-language audio capture (with auto-silence stop) ---------- */
let audioCtx = null, silenceTimer = null;
function stop() {
  clearTimeout(silenceTimer);
  try { audioCtx?.close(); } catch { /* ignore */ }
  audioCtx = null;
  try { rec?.stop(); } catch { /* ignore */ }
  try { if (mediaRec && mediaRec.state !== 'inactive') mediaRec.stop(); } catch { /* ignore */ }
}

function listen({ target = null } = {}) {
  if (listening) { stop(); return; }
  dictTarget = target;
  const base = target ? target.value.trim() : '';
  rec = createRecognizer({
    lang: langMeta(getLang()).bcp47, interim: true,
    onStart: () => { listening = true; paint(); setResult(target ? t('voice.dictating') : t('voice.listeningNow'), false); },
    onResult: (text, final) => {
      if (target) { target.value = (base ? `${base} ` : '') + text; target.dispatchEvent(new Event('input', { bubbles: true })); }
      else { ui.heard.textContent = text; if (final) { viaMic = true; handle(text); } }
    },
    onError: (code) => { setResult(micErrorText(code), true); },
    onEnd: () => { listening = false; paint(); },
  });
  try { rec.start(); } catch { setResult(micErrorText('unknown'), true); }
}

async function toggleAudioRecord() {
  if (recording) { stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    if (recognitionSupported()) { listen(); return; }
    setResult(t('voice.panelUnsupported'), true);
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
    mediaRec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    const chunks = [];
    mediaRec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    mediaRec.onstop = async () => {
      recording = false; micOn(false); paint();
      clearTimeout(silenceTimer);
      try { audioCtx?.close(); } catch { /* ignore */ }
      audioCtx = null;
      stream.getTracks().forEach((tr) => tr.stop());
      const blob = new Blob(chunks, { type: mediaRec.mimeType || 'audio/webm' });
      if (blob.size < 400) return;
      const reader = new FileReader();
      reader.onloadend = async () => {
        const b64 = String(reader.result || '').split(',')[1] || '';
        if (!b64) return;
        setResult(t('voice.thinking'), false);
        const ai = await interpretWithGemini({ audioBase64: b64, audioMimeType: blob.type || 'audio/webm', language: getLang(), signedIn: signed(), previous });
        if (!executeAiResult(ai)) {
          if (ai?.error) setResult(errorText(ai.error), true);
          else answer(ai?.reply || t('voice.nomatch'), ai?.reply ? ai.spokenLanguage || getLang() : getLang());
        }
      };
      reader.readAsDataURL(blob);
    };
    micOn(true);   // stops any speech first, so the app does not record itself
    viaMic = true; mediaRec.start();
    recording = true;
    paint();
    setResult(t('voice.listeningNow'), false);

    // Auto-stop shortly after the user finishes speaking so it feels completely hands-free
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        const src = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        let heardSpeech = false;
        let lastSoundAt = performance.now();
        const startedAt = lastSoundAt;
        const watch = () => {
          if (!recording || !audioCtx) return;
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / buf.length);
          const now = performance.now();
          if (rms > 0.015) { heardSpeech = true; lastSoundAt = now; }
          if ((heardSpeech && now - lastSoundAt > 1600) || now - startedAt > 12000) {
            stop();
            return;
          }
          silenceTimer = setTimeout(watch, 160);
        };
        silenceTimer = setTimeout(watch, 350);
      } else {
        silenceTimer = setTimeout(() => { if (recording) stop(); }, 7000);
      }
    } catch {
      silenceTimer = setTimeout(() => { if (recording) stop(); }, 7000);
    }
  } catch {
    if (recognitionSupported()) { listen(); return; }
    setResult(micErrorText('not-allowed'), true);
  }
}

function paint() {
  const active = listening || recording;
  fab?.classList.toggle('listening', active); ui?.mic.classList.toggle('listening', active);
  fab?.setAttribute('aria-pressed', String(active)); ui?.mic.setAttribute('aria-pressed', String(active));
  if (ui?.recBtn) ui.recBtn.textContent = recording ? t('voice.recording') : t('voice.recordFallback');
  if (ui) ui.state.textContent = active ? t('voice.listeningNow') : t('voice.tap');
}
function setResult(msg) { if (ui) ui.result.textContent = msg; }

/* ---------- UI ---------- */
function renderChips() {
  const lang = getLang();
  const list = INTENTS.filter((i) => (signed() || !i.signed) && !(i.only === 'out' && signed()) && i.id !== 'theme');
  ui.chips.replaceChildren(...list.map((it) => h('button', { type: 'button', class: 'chip-btn', onclick: () => run(it.id) }, icon(it.icon, { size: 18 }), ` ${t(it.nav)}`, h('span', { class: 'sr-only', text: ` — ${t('voice.say')}: ${exampleWord(it, lang)}` }), h('small', { 'aria-hidden': 'true', style: 'opacity:.7', text: `  “${exampleWord(it, lang)}”` }))));
}
function buildPanel() {
  const canAudio = !!(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
  const recBtn = h('button', { type: 'button', class: 'btn btn-quiet btn-small voice-rec-btn', onclick: () => (canAudio ? toggleAudioRecord() : listen()) }, icon('mic', { size: 18 }), t('voice.recordFallback'));
  ui = {
    mic: h('button', { type: 'button', class: 'voice-mic', 'aria-pressed': 'false', 'aria-label': t('voice.title'), onclick: () => (canAudio ? toggleAudioRecord() : listen()) }, icon('mic', { size: 52 })),
    recBtn,
    state: h('p', { class: 'voice-state', role: 'status', 'aria-live': 'polite' }),
    heard: h('p', { class: 'voice-heard', 'aria-live': 'polite' }),
    result: h('p', { class: 'voice-result', role: 'status', 'aria-live': 'polite' }),
    chips: h('div', { class: 'voice-chips' }),
  };
  const typed = h('input', { type: 'text', 'aria-label': t('voice.typeInstead'), placeholder: t('voice.cmdPlaceholder') });
  const typeForm = h('form', { class: 'voice-type', onsubmit: (e) => { e.preventDefault(); viaMic = false; handle(typed.value); typed.value = ''; } }, typed, h('button', { type: 'submit', class: 'btn btn-primary', text: t('voice.go') }));
  panel = h('dialog', { class: 'voice-panel', 'aria-labelledby': 'voice-h' },
    h('div', { class: 'voice-head' }, h('h2', { id: 'voice-h', text: t('voice.title') }), h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('common.close'), onclick: () => panel.close() }, icon('x', { size: 22 }))),
    h('div', { class: 'voice-body' }, ui.mic, ui.state, ui.heard, ui.result,
      recBtn,
      h('p', { class: 'hint', text: t('voice.tryFull') }),
      !recognitionSupported() && !canAudio && h('p', { class: 'notice notice-warn', style: 'text-align:start', text: t('voice.panelUnsupported') }),
      h('div', { class: 'voice-try' }, h('h3', { text: t('voice.try') }), ui.chips),
      h('details', { class: 'voice-try' }, h('summary', { class: 'link-btn', text: t('voice.typeInstead') }), typeForm)));
  panel.addEventListener('close', () => { stop(); clearTimeout(closeTimer); });
  document.body.append(panel);
}
function startMic() {
  if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') toggleAudioRecord(); else listen();
}
function openPanel() {
  handsFreeTurns = 0; previous = ''; stopSpeaking();
  if (panel) panel.remove();
  buildPanel(); renderChips(); paint(); ui.heard.textContent = ''; ui.result.textContent = '';
  panel.showModal();
  setTimeout(startMic, 220);
}

export function openVoice() { openPanel(); }

/** Floating mic. Re-created on language change so labels stay right. */
export function mountVoice() {
  fab?.remove();
  fab = h('button', { type: 'button', class: 'voice-fab', 'aria-label': t('voice.title'), 'aria-pressed': 'false', 'data-label': t('voice.fab') }, icon('mic', { size: 30 }));
  fab.addEventListener('click', () => {
    if (listening || recording) { stop(); return; }
    openPanel();
  });
  document.body.append(fab);
}

/** Small "speak your answer" button to place under a text box. */
export function dictateButton(textarea) {
  if (!recognitionSupported()) return null;
  const b = h('button', { type: 'button', class: 'btn btn-quiet btn-small dictate-btn', 'aria-pressed': 'false' }, icon('mic', { size: 20 }), t('voice.dictate'));
  let on = false, r = null;
  b.addEventListener('click', () => {
    if (on) { r?.stop(); return; }
    const base = textarea.value.trim();
    r = createRecognizer({ lang: langMeta(getLang()).bcp47, interim: true,
      onStart: () => { on = true; b.classList.add('listening'); b.setAttribute('aria-pressed', 'true'); },
      onResult: (text) => { textarea.value = (base ? `${base} ` : '') + text; textarea.dispatchEvent(new Event('input', { bubbles: true })); },
      onError: (c) => toast(micErrorText(c), { type: 'error' }),
      onEnd: () => { on = false; b.classList.remove('listening'); b.setAttribute('aria-pressed', 'false'); } });
    try { r.start(); } catch { /* ignore */ }
  });
  return b;
}
export { LANGS };

// Voice assistant: one floating mic on every screen, and no panel.
//  • Tap the mic: it turns on and listens. Tap again: it turns off (muted icon).
//  • While it is on, it listens → understands (in all 13 languages) → says the answer aloud → listens again.
//  • A small caption next to the mic shows what it heard and what it answered, for noisy places and for people who cannot hear.
//  • Listening uses the device's own speech-to-text when it supports the language (fast), else a short recording sent to Gemini.
//  • Nothing that was silent is ever sent. After two silent turns in a row the mic turns itself off.
import { h, icon, createRecognizer, recognitionSupported, micErrorText, speak, stopSpeaking, toast, errorText, micOn, whenVoicesReady } from './ui.js';
import { t, getLang, setLang, langMeta, isUiFallback, LANGS } from './i18n.js';
import { state, navigate } from './state.js';
import { INTENTS, matchIntent, matchLanguage } from './voice-intents.js';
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
const SILENT_TURNS_BEFORE_OFF = 2;

let on = false;            // the mic is switched on (a conversation is going on)
let phase = 'off';         // off | listening | thinking | speaking | waiting (between turns)
let fab = null, cap = null, capTimer = 0;
let rec = null, mediaRec = null, audioCtx = null, silenceTimer = null;
let silentTurns = 0, previous = '', turn = 0;
const noDeviceStt = new Set();   // languages this browser cannot listen in: recorded and sent to Gemini instead

const signed = () => !!state.session;

/* ---------- caption + speech ---------- */
function caption(text, { error = false } = {}) {
  if (!cap) return;
  clearTimeout(capTimer);
  cap.textContent = text || '';
  cap.classList.toggle('is-error', error);
  cap.hidden = !text;
  // when the mic is off, the last answer stays readable for a while and then goes
  if (!on && text) capTimer = setTimeout(() => { if (!on) cap.hidden = true; }, 9000);
}
/** Says the text (and shows it), then carries on listening if the mic is still on. */
function answer(text, lang = getLang(), { error = false, then } = {}) {
  const myTurn = turn;
  caption(text, { error });
  let done = false, guard = 0;
  const next = () => { if (done) return; done = true; clearTimeout(guard); if (myTurn !== turn) return; then?.(); resume(); };
  if (!text) { next(); return; }
  phase = 'speaking'; paint();
  const r = isUiFallback() ? { ok: false } : speak(text, lang, { onEnd: next, onError: next });
  // no voice on this device for the language: leave time to read the caption
  if (!r.ok) setTimeout(next, Math.min(6000, 1500 + text.length * 45));
  // some browsers never say that speech ended: never stay stuck on "speaking"
  else guard = setTimeout(next, 4000 + text.length * 110);
}
/** One turn is over (an answer was spoken, or nothing was heard): listen again while the mic is on. */
function resume() {
  if (!on) { phase = 'off'; paint(); return; }
  phase = 'waiting'; paint();
  setTimeout(() => { if (on && phase === 'waiting') listen(); }, 250);
}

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
  if (form.matches('.filters, .map-search')) { setTimeout(() => form.requestSubmit(), 350); return false; }
  const btn = form.querySelector('[type="submit"]');
  return btn && !btn.disabled ? pointAt(btn) : false;
}

/* ---------- actions ---------- */
function run(id, customReply, lang = getLang()) {
  const it = INTENTS.find((x) => x.id === id);
  const needsAuth = ['dashboard', 'projects', 'newproject', 'profile', 'onboarding', 'mentor', 'blueprint', 'plan', 'tasks', 'slides', 'analyse', 'analysis', 'radar'].includes(id)
    || (!state.guest && ['bizai', 'prices', 'loans', 'legal', 'roadmap'].includes(id));
  if (needsAuth && !signed()) {
    navigate('#/welcome');
    answer(t('voice.needSignin'), getLang(), { error: true });
    return true;
  }
  const name = it ? t(it.nav) : { onboarding: t('nav.profile'), roadmap: t('nav.roadmap'), welcome: t('nav.signin'), analysis: t('ana.nav'), radar: t('rad.t') }[id] || (['blueprint', 'plan', 'tasks', 'slides'].includes(id) ? t(`tab.${id}`) : id);
  const said = customReply || t('voice.opening', { name }), sayLang = customReply ? lang : getLang();
  const go = (hash, then) => { navigate(hash); if (then) setTimeout(then, 700); answer(said, sayLang); };
  const pid = lastProjectId() || [...state.cache.projectById.keys()][0];
  switch (id) {
    case 'home': go(signed() ? '#/dashboard' : '#/'); break;
    case 'start': case 'welcome': go('#/welcome'); break;
    case 'analyse': go('#/dashboard', () => { const el = document.getElementById('g-desc'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.focus({ preventScroll: true }); }); break;
    case 'map':
      go(signed() ? '#/dashboard' : '#/', () => document.getElementById('map-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      break;
    case 'mentor': case 'blueprint': case 'plan': case 'tasks': case 'slides':
      go(pid ? `#/projects/${encodeURIComponent(pid)}?tab=${id}` : '#/projects');
      break;
    case 'theme': toggleTheme(); answer(customReply || t('voice.themeSet'), sayLang); break;
    case 'help': answer(t('voice.tryFull')); break;
    default:
      if (ROUTES[id]) go(ROUTES[id]);
      else return false;
  }
  return true;
}

/** Plain text for speaking: no markdown stars, bullets or emoji. */
const speakable = (s) => String(s || '').replace(/\*\*?|__|`|#+\s/g, '').replace(/^\s*[•\-–]\s*/gm, '').replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/([.!?:;।॥؟])[ \t]*\n+/g, '$1 ').replace(/\n+/g, '. ').replace(/\s+/g, ' ').trim();

function askBizAi(text, reply, lang) {
  if (!signed() && !state.guest) { navigate('#/welcome'); answer(t('voice.needSignin'), getLang(), { error: true }); return true; }
  const myTurn = turn;
  phase = 'thinking'; paint(); caption(reply || t('voice.thinking'));
  // the AI's answer is read aloud when it arrives, then the mic listens again
  const onReply = (answerText, answerLang, err) => {
    if (myTurn !== turn) return;
    if (err) answer(errorText(err), getLang(), { error: true });
    else answer(speakable(answerText).slice(0, 900), answerLang || lang);
  };
  // in a project's mentor chat the question stays there; everywhere else it goes to Biz AI
  const box = document.getElementById('chat-input'), btn = document.querySelector('.mentor .send-btn');
  if (box && btn && visible(box) && !btn.disabled) {
    const list = document.querySelector('.mentor .chat-log') || document.querySelector('.mentor');
    const bots = () => list.querySelectorAll('.msg-bot:not(.pending)');
    const before = bots().length;
    box.value = text; fire(box, 'input'); btn.click();
    const started = Date.now();
    const wait = setInterval(() => {
      const ai = bots();
      if (ai.length > before) { clearInterval(wait); const last = ai[ai.length - 1]; onReply((last.querySelector('.msg-text') || last).textContent, last.querySelector('.msg-text')?.lang || lang); }
      else if (Date.now() - started > 45000 || myTurn !== turn) { clearInterval(wait); if (myTurn === turn) resume(); }
    }, 400);
  } else if (state.hooks.askBizAi) state.hooks.askBizAi(text, onReply);
  else { state.pendingAsk = { text, onReply }; navigate('#/bizai'); }
  return true;
}

function executeAiResult(res, heard = '') {
  if (!res || res.error) return false;
  const lang = res.spokenLanguage || getLang();
  if (res.transcript) caption(t('voice.heardIs', { text: res.transcript }));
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
    // spoken by the AI in the speaker's language, or read back from the fields themselves
    const said = lang === getLang() || !res.reply ? t('voice.filledList', { list }) : res.reply;
    answer(said, lang, { then: () => { if (res.submit) finishForm(done[0].el); } });
    caption(t('voice.filledList', { list }));
    return true;
  };

  if (res.action === 'navigate' && hasFields && res.target) {
    const ok = run(res.target, res.reply, lang);
    if (ok) setTimeout(fill, 1500);   // the new page or popup is ready
    return ok;
  }
  switch (res.action) {
    case 'language':
      if (res.languageCode) {
        const name = langMeta(res.languageCode).name;
        setLang(res.languageCode);
        answer(res.reply || t('voice.langSet', { name }), res.languageCode);
        return true;
      }
      return false;
    case 'theme':
      if (res.themeMode === 'dark' || res.themeMode === 'light') setTheme(res.themeMode);
      else toggleTheme();
      answer(res.reply || t('voice.themeSet'), lang);
      return true;
    case 'sign_out':
      if (!signed()) return false;
      // never signed out by voice: show the button instead
      navigate('#/profile?tab=security');
      setTimeout(() => pointAt(document.querySelector('.sec-how .btn-danger-outline')), 700);
      answer(t('voice.tapIt', { name: t('profile.signOut') }), getLang());
      return true;
    case 'press': {
      const r = pressControl(res.controlId);
      if (!r) return false;
      answer(t(r.how === 'pressed' ? 'voice.opening' : 'voice.tapIt', { name: r.name }), getLang());
      return true;
    }
    case 'ask':
      answer(res.reply || t('voice.nomatch'), lang);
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
  if (!spoken) { resume(); return; }
  silentTurns = 0;
  const myTurn = turn;
  caption(t('voice.heardIs', { text: spoken }));

  const words = spoken.split(/\s+/).filter(Boolean);
  const lc = words.length <= 3 ? matchLanguage(spoken) : null;
  if (lc) { const name = langMeta(lc).name; setLang(lc); answer(t('voice.langSet', { name }), lc); return; }

  // short, clear commands are understood on the device: no waiting for the AI
  const ctx = collectScreenContext();
  if (words.length <= 2 && ctx.visibleFields.length === 0 && !previous) {
    const id = matchIntent(spoken, getLang(), signed());
    if (id && run(id)) return;
  }

  phase = 'thinking'; paint();
  const ai = await interpretWithGemini({ transcript: spoken, language: getLang(), signedIn: signed(), previous });
  if (myTurn !== turn) return;                 // the mic was switched off meanwhile
  if (executeAiResult(ai, spoken)) return;
  const fallbackId = matchIntent(spoken, getLang(), signed());
  if (fallbackId && run(fallbackId)) return;
  answer(ai?.error ? errorText(ai.error) : ai?.reply || t('voice.nomatch'), ai?.reply ? ai.spokenLanguage || getLang() : getLang(), { error: !!ai?.error });
}

async function handleAudio(blob) {
  const myTurn = turn;
  phase = 'thinking'; paint(); caption(t('voice.thinking'));
  const b64 = await new Promise((res) => { const r = new FileReader(); r.onloadend = () => res(String(r.result || '').split(',')[1] || ''); r.onerror = () => res(''); r.readAsDataURL(blob); });
  if (!b64 || myTurn !== turn) { resume(); return; }
  silentTurns = 0;
  const ai = await interpretWithGemini({ audioBase64: b64, audioMimeType: blob.type || 'audio/webm', language: getLang(), signedIn: signed(), previous });
  if (myTurn !== turn) return;
  if (executeAiResult(ai)) return;
  if (ai?.error) answer(errorText(ai.error), getLang(), { error: true });
  else answer(ai?.reply || t('voice.nomatch'), ai?.reply ? ai.spokenLanguage || getLang() : getLang());
}

/* ---------- listening ---------- */
function stopCapture() {
  clearTimeout(silenceTimer);
  try { audioCtx?.close(); } catch { /* ignore */ }
  audioCtx = null;
  try { rec?.abort(); } catch { /* ignore */ }
  rec = null;
  try { if (mediaRec && mediaRec.state !== 'inactive') { mediaRec.onstop = null; mediaRec.stop(); } } catch { /* ignore */ }
  try { mediaRec?.stream?.getTracks().forEach((tr) => tr.stop()); } catch { /* ignore */ }
  mediaRec = null;
}
function heardNothing() {
  if (!on) return;
  silentTurns++;
  if (silentTurns >= SILENT_TURNS_BEFORE_OFF) { turnOff(); caption(t('voice.autoOff')); return; }
  resume();
}
function micFailed(code) {
  // a blocked or missing microphone will not fix itself: switch off and say why
  turnOff();
  caption(micErrorText(code), { error: true });
  toast(micErrorText(code), { type: 'error' });
}

function listen() {
  if (!on) return;
  stopCapture();
  const lang = getLang();
  phase = 'listening'; paint(); caption(t('voice.on'));
  if (recognitionSupported() && !noDeviceStt.has(lang)) listenOnDevice(lang);
  else if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') record();
  else micFailed('unknown');
}

/** The device turns speech into text itself: fastest, and nothing is uploaded until the words are ready. */
function listenOnDevice(lang) {
  let gotText = '', done = false;
  const myTurn = turn;
  const r = createRecognizer({
    lang: langMeta(lang).bcp47, interim: true,
    onResult: (text, final) => {
      if (myTurn !== turn) return;
      gotText = text; caption(text);
      if (final && !done) { done = true; try { r.stop(); } catch { /* ignore */ } handle(text); }
    },
    onError: (code) => {
      if (myTurn !== turn || done) return;
      if (code === 'language-not-supported' || code === 'service-not-allowed' || code === 'network') {
        // this browser cannot listen in this language (or needs a server it cannot reach): record instead
        done = true; noDeviceStt.add(lang); setTimeout(() => { if (on && myTurn === turn) record(); }, 150);
      } else if (code === 'not-allowed' || code === 'audio-capture') { done = true; micFailed(code); }
      else if (code === 'no-speech') { done = true; heardNothing(); }
      else if (code !== 'aborted') { done = true; heardNothing(); }
    },
    onEnd: () => {
      if (myTurn !== turn || done) return;
      done = true;
      if (gotText) handle(gotText); else heardNothing();
    },
  });
  rec = r;
  try { r.start(); } catch { noDeviceStt.add(lang); record(); }
}

/** Records one short sentence and sends it to Gemini. Stops soon after the person stops talking. */
async function record() {
  const myTurn = turn;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { if (myTurn === turn) micFailed(e?.name === 'NotFoundError' ? 'audio-capture' : 'not-allowed'); return; }
  if (myTurn !== turn || !on) { stream.getTracks().forEach((tr) => tr.stop()); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
  const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  mediaRec = mr;
  const chunks = [];
  let heardSpeech = false;
  mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  mr.onstop = () => {
    stream.getTracks().forEach((tr) => tr.stop());
    micOn(false);
    clearTimeout(silenceTimer);
    try { audioCtx?.close(); } catch { /* ignore */ }
    audioCtx = null; mediaRec = null;
    if (myTurn !== turn || !on) return;
    const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
    if (!heardSpeech || blob.size < 1500) { heardNothing(); return; }   // silence is never sent
    handleAudio(blob);
  };
  micOn(true);   // stops any speech first, so the app does not record itself
  mr.start(250);

  // voice activity: learn the room's noise for a moment, then wait for speech and for the pause after it
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { heardSpeech = true; silenceTimer = setTimeout(() => { if (mr.state !== 'inactive') mr.stop(); }, 6000); return; }
  try {
    audioCtx = new AC();
    const analyser = audioCtx.createAnalyser(); analyser.fftSize = 1024;
    audioCtx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    const startedAt = performance.now();
    let noise = 0, samples = 0, lastSoundAt = startedAt, loudFrames = 0;
    const watch = () => {
      if (mr.state === 'inactive') return;
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const rms = Math.sqrt(sum / buf.length), now = performance.now();
      if (now - startedAt < 300) { noise += rms; samples++; }
      else {
        const floor = samples ? noise / samples : 0.01;
        const threshold = Math.max(0.02, floor * 2.2);
        if (rms > threshold) { loudFrames++; if (loudFrames >= 2) heardSpeech = true; lastSoundAt = now; } else loudFrames = 0;
      }
      const quietFor = now - lastSoundAt;
      if ((heardSpeech && quietFor > 900) || (!heardSpeech && now - startedAt > 8000) || now - startedAt > 15000) { mr.stop(); return; }
      silenceTimer = setTimeout(watch, 80);
    };
    silenceTimer = setTimeout(watch, 60);
  } catch {
    heardSpeech = true; silenceTimer = setTimeout(() => { if (mr.state !== 'inactive') mr.stop(); }, 6000);
  }
}

/* ---------- on / off ---------- */
function turnOn() {
  if (on) return;
  on = true; turn++; silentTurns = 0; previous = '';
  stopSpeaking();
  whenVoicesReady();   // load the device voices now, so the first answer is not delayed
  listen();
}
function turnOff() {
  on = false; turn++;
  stopCapture(); stopSpeaking(); micOn(false);
  phase = 'off'; paint();
  caption('');
}

function paint() {
  if (!fab) return;
  fab.classList.toggle('is-on', on);
  fab.classList.toggle('listening', phase === 'listening');
  fab.classList.toggle('thinking', phase === 'thinking');
  fab.classList.toggle('speaking', phase === 'speaking');
  fab.setAttribute('aria-pressed', String(on));
  const label = on ? t('voice.on') : t('voice.off');
  fab.setAttribute('aria-label', label);
  fab.setAttribute('data-label', on ? '' : t('voice.fab'));
  fab.replaceChildren(icon(on ? 'mic' : 'micOff', { size: 30 }));
}

/** Turns the mic on (used by "Speak to fill" buttons and the menu). */
export function openVoice() { turnOn(); }

/** Floating mic. Re-created on language change so labels stay right; a conversation in progress goes on. */
export function mountVoice() {
  fab?.remove(); cap?.remove();
  fab = h('button', { type: 'button', class: 'voice-fab', 'aria-pressed': 'false' });
  fab.addEventListener('click', () => (on ? turnOff() : turnOn()));
  cap = h('p', { class: 'voice-cap', role: 'status', 'aria-live': 'polite', hidden: true });
  document.body.append(cap, fab);
  paint();
  if (on) { turn++; stopCapture(); stopSpeaking(); phase = 'idle'; resume(); }   // listen again in the new language
}

/** Small "speak your answer" button to place under a text box. */
export function dictateButton(textarea) {
  if (!recognitionSupported()) return null;
  const b = h('button', { type: 'button', class: 'btn btn-quiet btn-small dictate-btn', 'aria-pressed': 'false' }, icon('mic', { size: 20 }), t('voice.dictate'));
  let busy = false, r = null;
  b.addEventListener('click', () => {
    if (busy) { r?.stop(); return; }
    if (on) turnOff();   // one microphone at a time
    const base = textarea.value.trim();
    r = createRecognizer({ lang: langMeta(getLang()).bcp47, interim: true,
      onStart: () => { busy = true; b.classList.add('listening'); b.setAttribute('aria-pressed', 'true'); },
      onResult: (text) => { textarea.value = (base ? `${base} ` : '') + text; textarea.dispatchEvent(new Event('input', { bubbles: true })); },
      onError: (c) => toast(micErrorText(c), { type: 'error' }),
      onEnd: () => { busy = false; b.classList.remove('listening'); b.setAttribute('aria-pressed', 'false'); } });
    try { r.start(); } catch { /* ignore */ }
  });
  return b;
}
export { LANGS };

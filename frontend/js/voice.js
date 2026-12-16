// Voice assistant: one floating mic on every screen.
//  • Tap with a text box focused → dictation into that box.
//  • Tap anywhere else → full Gemini-powered voice command & form-filling assistant in all 13 languages.
//  • Works with browser SpeechRecognition AND MediaRecorder → Gemini audio fallback.
import { h, icon, createRecognizer, recognitionSupported, micErrorText, speak, toast } from './ui.js';
import { t, getLang, setLang, langMeta, isUiFallback, LANGS } from './i18n.js';
import { state, navigate } from './state.js';
import { INTENTS, matchIntent, matchLanguage, exampleWord } from './voice-intents.js';
import { interpretWithGemini, collectScreenContext } from './voice-gemini.js';
import { toggleTheme, setTheme } from './theme.js';
import { lastProjectId } from './growth.js';

const ROUTES = {
  dashboard: '#/dashboard', projects: '#/projects', prices: '#/tools/suppliers',
  loans: '#/tools/schemes', legal: '#/tools/legal', profile: '#/profile',
  onboarding: '#/onboarding', roadmap: '#/roadmap', newproject: '#/projects?new=1',
  welcome: '#/welcome',
};
const TEXT_FIELD = 'textarea, input[type="text"], input[type="search"], input[type="email"], input[type="number"], input:not([type])';
let panel, ui, rec = null, listening = false, mediaRec = null, recording = false, dictTarget = null, fab = null;

const signed = () => !!state.session;
const sayAloud = (msg) => { if (msg && !isUiFallback()) speak(msg, getLang()); };

/* ---------- form filling via Gemini ---------- */
const FIELD_ALIASES = {
  monthlySales: 'revenue', sales: 'revenue', income: 'revenue',
  monthlyCosts: 'expenses', costs: 'expenses', cost: 'expenses',
  businessDescription: 'description', idea: 'description', work: 'description', summary: 'description',
  businessName: 'name', title: 'name', projectName: 'name',
  budget: 'estimatedBudget', budgetInr: 'estimatedBudget', estimated_budget: 'estimatedBudget',
  city: 'location', place: 'location', district: 'location', address: 'location',
  projectId: 'project', people: 'team', workers: 'team', staff: 'team', customersCount: 'customers',
  query: 'q', search: 'q', loanQuery: 'q', otp: 'code',
};

function findFieldElement(scope, rawKey) {
  const candidates = [rawKey, FIELD_ALIASES[rawKey]].filter(Boolean);
  for (const k of candidates) {
    const exact = scope.querySelector(`[name="${CSS.escape(k)}"]`) || scope.querySelector(`#${CSS.escape(k)}`);
    if (exact && !exact.disabled && !exact.readOnly) return exact;
  }
  const low = rawKey.toLowerCase();
  for (const el of scope.querySelectorAll('input, select, textarea')) {
    if (el.disabled || el.readOnly || el.type === 'hidden') continue;
    const lbl = (el.getAttribute('aria-label') || el.placeholder || el.name || '').toLowerCase();
    if (lbl && (lbl === low || lbl.includes(low))) return el;
  }
  return null;
}

function applyFields(fields = {}, shouldSubmit = false) {
  const modal = document.querySelector('dialog[open]:not(.voice-panel)');
  const scope = modal || document.getElementById('main') || document;
  let count = 0;
  let firstFilled = null;

  for (const [key, rawVal] of Object.entries(fields || {})) {
    const val = rawVal == null ? '' : String(rawVal).trim();
    if (!val) continue;
    const el = findFieldElement(scope, key);
    if (!el) continue;

    if (el.type === 'radio') {
      const rName = el.name || key;
      const radios = [...scope.querySelectorAll(`input[type="radio"][name="${CSS.escape(rName)}"]`)];
      const match = radios.find((r) => r.value.toLowerCase() === val.toLowerCase());
      if (match) { match.checked = true; match.dispatchEvent(new Event('change', { bubbles: true })); count++; firstFilled ||= match; }
      continue;
    }
    if (el.type === 'checkbox') {
      el.checked = /^(true|1|yes|on|हाँ|হ্যাঁ)$/i.test(val);
      el.dispatchEvent(new Event('change', { bubbles: true }));
      count++;
      firstFilled ||= el;
      continue;
    }
    if (el.tagName === 'SELECT') {
      const opts = [...el.options];
      const match = opts.find((o) => o.value.toLowerCase() === val.toLowerCase())
        || opts.find((o) => o.textContent.trim().toLowerCase() === val.toLowerCase())
        || opts.find((o) => o.textContent.trim().toLowerCase().includes(val.toLowerCase()));
      if (match) {
        el.value = match.value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.classList.add('voice-filled');
        setTimeout(() => el.classList.remove('voice-filled'), 2200);
        count++;
        firstFilled ||= el;
      }
      continue;
    }
    let cleanVal = val;
    if (el.type === 'number') cleanVal = val.replace(/[^\d.-]/g, '');
    el.value = cleanVal;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.classList.add('voice-filled');
    setTimeout(() => el.classList.remove('voice-filled'), 2200);
    count++;
    firstFilled ||= el;
  }

  if (firstFilled) {
    firstFilled.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }
  if (shouldSubmit && count > 0) {
    setTimeout(() => {
      const btn = scope.querySelector('form button[type="submit"], .send-btn, .grow-run');
      if (btn && !btn.disabled) btn.click();
    }, 350);
  }
  return count;
}

/* ---------- actions ---------- */
function run(id, customReply) {
  const it = INTENTS.find((x) => x.id === id);
  const needsAuth = ['dashboard', 'projects', 'newproject', 'prices', 'loans', 'legal', 'profile', 'onboarding', 'mentor', 'plan', 'tasks', 'slides', 'analyse'].includes(id);
  if (needsAuth && !signed()) {
    setResult(t('voice.needSignin'), true);
    navigate('#/welcome');
    closeSoon();
    return true;
  }
  const name = it ? t(it.nav) : id;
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
    case 'mentor': case 'plan': case 'tasks': case 'slides':
      go(pid ? `#/projects/${encodeURIComponent(pid)}?tab=${id}` : '#/projects');
      break;
    case 'theme': toggleTheme(); setResult(customReply || t('voice.themeSet'), false); closeSoon(); break;
    case 'help': setResult(t('voice.tryFull'), false); break;
    default:
      if (ROUTES[id]) go(ROUTES[id]);
      else return false;
  }
  sayAloud(customReply || t('voice.opening', { name }));
  return true;
}

let closeTimer = null;
function closeSoon() { clearTimeout(closeTimer); closeTimer = setTimeout(() => panel?.open && panel.close(), 1200); }

let handsFreeTurns = 0;
function executeAiResult(res) {
  if (!res) return false;
  if (res.transcript && ui?.heard) ui.heard.textContent = t('voice.heardIs', { text: res.transcript });
  const hasFields = res.fields && Object.keys(res.fields).length > 0;
  const currentBase = (location.hash || '#/').split('?')[0];
  const targetBase = res.target && ROUTES[res.target] ? ROUTES[res.target].split('?')[0] : '';
  const sameScreen = targetBase && currentBase === targetBase && res.target !== 'newproject';

  if (res.action === 'navigate' && sameScreen && hasFields) {
    res = { ...res, action: 'fill_fields' };
  }
  if (res.action === 'navigate' && hasFields && res.target) {
    const pendingFields = res.fields;
    const pendingSubmit = !!res.submit;
    const ok = run(res.target, res.reply);
    if (ok) {
      setTimeout(() => {
        if (pendingFields.email && document.getElementById('tab-email')) {
          document.getElementById('tab-email').click();
        }
        applyFields(pendingFields, pendingSubmit);
      }, 750);
    }
    return ok;
  }
  switch (res.action) {
    case 'language':
      if (res.languageCode) {
        const name = langMeta(res.languageCode).name;
        setLang(res.languageCode);
        setResult(res.reply || t('voice.langSet', { name }), false);
        sayAloud(res.reply || t('voice.langSet', { name }));
        closeSoon();
        return true;
      }
      return false;
    case 'theme':
      if (res.themeMode === 'dark' || res.themeMode === 'light') setTheme(res.themeMode);
      else toggleTheme();
      setResult(res.reply || t('voice.themeSet'), false);
      sayAloud(res.reply || t('voice.themeSet'));
      closeSoon();
      return true;
    case 'sign_out':
      if (signed()) { closeSoon(); state.hooks.signOut?.(); return true; }
      return false;
    case 'fill_fields': {
      if (res.fields?.email && document.getElementById('tab-email')) {
        document.getElementById('tab-email').click();
      }
      const filled = applyFields(res.fields, res.submit);
      if (filled > 0) {
        const msg = res.reply || t('voice.filled');
        setResult(msg, false);
        sayAloud(msg);
        if (res.submit) {
          handsFreeTurns = 0;
          closeSoon();
        } else if (handsFreeTurns < 2 && panel?.open) {
          handsFreeTurns++;
          setTimeout(() => {
            if (panel?.open && !recording && !listening) {
              const canAudio = !!(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
              if (canAudio) toggleAudioRecord(); else if (recognitionSupported()) listen();
            }
          }, 1800);
        } else {
          closeSoon();
        }
        return true;
      }
      if (res.target && !sameScreen) return run(res.target, res.reply);
      return false;
    }
    case 'mentor_ask': {
      const msgText = res.mentorMessage || res.transcript;
      if (!signed()) { setResult(t('voice.needSignin'), true); navigate('#/welcome'); closeSoon(); return true; }
      const pid = lastProjectId() || [...state.cache.projectById.keys()][0];
      if (!pid) { navigate('#/projects?new=1'); setResult(res.reply || t('voice.opening', { name: t('intent.newproject') })); closeSoon(); return true; }
      setResult(res.reply || t('voice.opening', { name: t('intent.mentor') }));
      sayAloud(res.reply);
      navigate(`#/projects/${encodeURIComponent(pid)}?tab=mentor`);
      closeSoon();
      setTimeout(() => {
        const box = document.getElementById('chat-input');
        const sendBtn = document.querySelector('.send-btn');
        if (box && sendBtn) {
          box.value = msgText;
          box.dispatchEvent(new Event('input', { bubbles: true }));
          sendBtn.click();
        }
      }, 650);
      return true;
    }
    case 'navigate':
      return res.target ? run(res.target, res.reply) : false;
    case 'help':
      setResult(res.reply || t('voice.tryFull'), false);
      sayAloud(res.reply);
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
  const simpleCommand = words.length <= 2 && ctx.visibleFields.length === 0;

  const lc = words.length <= 3 ? matchLanguage(spoken) : null;
  if (lc) { const name = langMeta(lc).name; setLang(lc); setResult(t('voice.langSet', { name }), false); sayAloud(t('voice.langSet', { name })); closeSoon(); return; }

  if (simpleCommand) {
    const id = matchIntent(spoken, getLang(), signed());
    if (id && run(id)) return;
  }

  setResult(t('voice.thinking'), false);
  const ai = await interpretWithGemini({ transcript: spoken, language: getLang(), signedIn: signed() });
  if (executeAiResult(ai)) return;

  const fallbackId = matchIntent(spoken, getLang(), signed());
  if (fallbackId && run(fallbackId)) return;

  setResult(ai?.reply || t('voice.nomatch'), true);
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
      else { ui.heard.textContent = text; if (final) handle(text); }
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
      recording = false; paint();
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
        const ai = await interpretWithGemini({ audioBase64: b64, audioMimeType: blob.type || 'audio/webm', language: getLang(), signedIn: signed() });
        if (!executeAiResult(ai)) {
          const msg = ai?.reply || t('voice.nomatch');
          setResult(msg, !ai?.reply);
          if (ai?.reply) sayAloud(ai.reply);
        }
      };
      reader.readAsDataURL(blob);
    };
    mediaRec.start();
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
  const typeForm = h('form', { class: 'voice-type', onsubmit: (e) => { e.preventDefault(); handle(typed.value); typed.value = ''; } }, typed, h('button', { type: 'submit', class: 'btn btn-primary', text: t('voice.go') }));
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
function openPanel() {
  handsFreeTurns = 0;
  if (panel) panel.remove();
  buildPanel(); renderChips(); paint(); ui.heard.textContent = ''; ui.result.textContent = '';
  panel.showModal();
  const canAudio = !!(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
  setTimeout(() => (canAudio ? toggleAudioRecord() : listen()), 220);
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

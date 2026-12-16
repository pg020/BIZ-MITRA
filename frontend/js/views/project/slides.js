// Simple Slides: one idea or action per slide, huge text, read-aloud (speechSynthesis) and
// voice commands (SpeechRecognition). Everything stops when the tab or page is left.
import { h, icon, errorText, toast, createRecognizer, recognitionSupported, micErrorText, ttsSupported, speak, stopSpeaking, voicesFor, whenVoicesReady, mount, clear, prefersReducedMotion } from '../../ui.js';
import { t, langMeta } from '../../i18n.js';
import { setTaskStatus } from './tasks.js';

const CMD = {
  done: ['done', 'complete', 'completed', 'finished', 'हो गया', 'हो गयी', 'पूरा', 'डन'],
  next: ['next', 'forward', 'अगला', 'आगे', 'नेक्स्ट'],
  back: ['back', 'previous', 'पीछे', 'वापस', 'पिछला', 'बैक'],
  read: ['read', 'repeat', 'again', 'पढ़ो', 'पढ़ें', 'पढ़िए', 'दोहराओ', 'रीड'],
};

export function leadText(text, max = 200) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('। '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  if (stop > max * 0.45) return cut.slice(0, stop + 1);
  const sp = cut.lastIndexOf(' ');
  return `${cut.slice(0, sp > 0 ? sp : max)}…`;
}

export function createSlidesPanel(store) {
  const lang = () => store.project.projectLanguage;
  const el = h('section', { class: 'slides', tabindex: '-1' });
  let slides = [], idx = 0, stale = true, autoRead = false, speaking = false, voiceOn = false, restarting = false;
  let rec = null, markBusy = false, voiceAvailable = false, loadedOnce = false, shownOnce = false;
  let currentId = null;

  const stage = h('div', { class: 'slide-stage' });
  const progressText = h('p', { class: 'slide-progress', role: 'status', 'aria-live': 'polite' });
  const bar = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '1' }, h('span'));
  const voiceNote = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' });
  const heard = h('p', { class: 'heard', role: 'status', 'aria-live': 'polite' });

  const btn = (cls, ic, label, fn, extra = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick: fn, ...extra }, icon(ic, { size: 24, flip: ic === 'left' || ic === 'right' }), h('span', { text: label }));
  const backBtn = btn('btn-quiet btn-lg', 'left', t('slides.back'), () => go(-1));
  const nextBtn = btn('btn-primary btn-lg', 'right', t('slides.next'), () => go(1));
  const readBtn = btn('btn-quiet btn-lg', 'speaker', t('slides.read'), () => (speaking ? stopRead() : read()));
  const repeatBtn = btn('btn-quiet btn-lg', 'repeat', t('slides.repeat'), () => read());
  const autoId = 'auto-read';
  const autoToggle = h('label', { class: 'switch', for: autoId }, h('input', { type: 'checkbox', id: autoId, onchange: (e) => { autoRead = e.target.checked; if (autoRead) read(); else stopRead(); } }), h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: t('slides.autoRead') }));
  const voiceBtn = h('button', { type: 'button', class: 'btn btn-quiet', 'aria-pressed': 'false', onclick: () => (voiceOn ? stopVoice() : startVoice()) }, icon('mic', { size: 22 }), h('span', { class: 'voice-label', text: t('slides.voiceOff') }));
  if (!recognitionSupported()) { voiceBtn.disabled = true; }

  /* ---------- build the deck from plan + open tasks ---------- */
  function build() {
    const out = [];
    const sec = store.plan?.sections || {};
    const planSlides = [['executiveSummary', 'flag', 'summary'], ['targetCustomers', 'users', 'customers'], ['capitalRecommended', 'rupee', 'money'], ['risks', 'shield', 'risks']];
    for (const [key, ic, k] of planSlides) {
      const c = sec[key]?.content;
      if (c && c.trim()) out.push({ id: `plan:${key}`, kind: 'plan', icon: ic, kicker: t(`slides.k.${k}`), text: leadText(c), full: c.trim() });
    }
    const tasks = store.tasks || [];
    const open = tasks.filter((x) => x.status !== 'DONE');
    for (const task of open) out.push({ id: `task:${task.id}`, kind: 'task', icon: 'check', kicker: t('slides.k.task'), text: task.title, full: task.description || '', task });
    if (tasks.length && !open.length) out.push({ id: 'done', kind: 'done', icon: 'star', kicker: t('slides.k.done'), text: t('slides.allDone') });
    else if (!tasks.length && out.length) out.push({ id: 'notasks', kind: 'info', icon: 'plus', kicker: t('slides.k.next'), text: t('slides.noTasks') });
    if (!out.length) out.push({ id: 'empty', kind: 'info', icon: 'info', kicker: t('slides.k.empty'), text: t('slides.empty') });
    return out;
  }

  async function ensureData() {
    const jobs = [];
    if (store.plan === undefined) jobs.push(store.loadPlan().catch(() => {}));
    if (store.tasks === undefined) jobs.push(store.loadTasks().catch(() => {}));
    if (jobs.length) { mount(stage, h('p', { class: 'slide-text', text: t('common.loading') })); await Promise.all(jobs); }
  }

  function refresh({ keepId = true } = {}) {
    const prevId = currentId;
    slides = build();
    if (keepId && prevId) { const at = slides.findIndex((s) => s.id === prevId); if (at >= 0) idx = at; }
    idx = Math.min(idx, slides.length - 1);
    stale = false;
    render(prevId && slides[idx].id !== prevId ? 1 : 0, prevId !== null && slides[idx].id !== prevId);
  }

  function render(dir = 0, autoplay = false) {
    const s = slides[idx];
    currentId = s.id;
    const card = h('article', { class: `slide slide-${s.kind}${dir > 0 ? ' enter-next' : dir < 0 ? ' enter-prev' : ''}`, lang: s.kind === 'plan' || s.kind === 'task' ? lang() : undefined },
      h('div', { class: 'slide-icon', 'aria-hidden': 'true' }, icon(s.icon, { size: 96 })),
      h('p', { class: 'slide-kicker', text: s.kicker }),
      h('h2', { class: 'slide-text', text: s.text }),
      s.kind === 'task' && s.full && h('p', { class: 'slide-sub', text: s.full }),
      s.kind === 'plan' && s.full.length > s.text.length && h('details', { class: 'slide-more' }, h('summary', { text: t('slides.showFull') }), h('p', { text: s.full })),
      s.kind === 'task' && h('button', { type: 'button', class: 'btn btn-success btn-xl', disabled: markBusy, onclick: markDone }, icon('check', { size: 28 }), t('slides.markDone')));
    mount(stage, card);
    const n = slides.length;
    progressText.textContent = t('slides.progress', { n: idx + 1, total: n });
    bar.setAttribute('aria-valuenow', String(idx + 1)); bar.setAttribute('aria-valuemax', String(n));
    bar.firstChild.style.transform = `scaleX(${n > 1 ? (idx + 1) / n : 1})`;
    backBtn.disabled = idx === 0; nextBtn.disabled = idx >= n - 1;
    if (autoRead && autoplay !== false) read();
  }

  function go(d) {
    const to = Math.max(0, Math.min(slides.length - 1, idx + d));
    if (to === idx) return;
    idx = to; stopRead(); render(d, true);
  }

  async function markDone() {
    const s = slides[idx]; if (s.kind !== 'task' || markBusy) return;
    markBusy = true; render(0, false);
    try { await setTaskStatus(store, s.task, 'DONE'); toast(t('slides.marked'), { type: 'success' }); }
    catch (e) { toast(errorText(e), { type: 'error' }); }
    finally { markBusy = false; if (!el.hidden) refresh(); }
  }

  /* ---------- read aloud ---------- */
  function setSpeaking(v) {
    speaking = v;
    readBtn.querySelector('span').textContent = v ? t('slides.stop') : t('slides.read');
    readBtn.firstChild.replaceWith(icon(v ? 'stop' : 'speaker', { size: 24 }));
  }
  function read() {
    if (!voiceAvailable) { voiceNote.textContent = ttsSupported() ? t('slides.noVoice', { language: langMeta(lang()).name }) : t('slides.noTts'); return; }
    const s = slides[idx];
    const text = [s.kicker, s.text, s.kind === 'task' ? s.full : ''].filter(Boolean).join('. ');
    const r = speak(text, lang(), { onEnd: () => setSpeaking(false), onError: () => { setSpeaking(false); voiceNote.textContent = t('slides.speakFail'); } });
    setSpeaking(r.ok);
  }
  function stopRead() { stopSpeaking(); setSpeaking(false); }

  /* ---------- voice commands ---------- */
  function startVoice() {
    if (!recognitionSupported()) return;
    voiceOn = true; setVoiceUi(true);
    spawnRecognizer();
  }
  function spawnRecognizer() {
    if (!voiceOn) return;
    rec = createRecognizer({
      lang: langMeta(lang()).bcp47, continuous: true, interim: false,
      onResult: (text) => { if (speaking) return; heard.textContent = t('slides.heard', { text }); handleCommand(text); },
      onError: (code) => {
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture' || code === 'language-not-supported') { voiceOn = false; setVoiceUi(false); heard.textContent = micErrorText(code); }
        else if (code !== 'no-speech' && code !== 'aborted') heard.textContent = micErrorText(code);
      },
      onEnd: () => { if (voiceOn && !restarting) { restarting = true; setTimeout(() => { restarting = false; spawnRecognizer(); }, 300); } },
    });
    try { rec.start(); } catch { voiceOn = false; setVoiceUi(false); }
  }
  function stopVoice() {
    voiceOn = false; setVoiceUi(false);
    try { rec?.abort(); } catch { /* ignore */ }
    rec = null; heard.textContent = '';
  }
  function setVoiceUi(on) {
    voiceBtn.setAttribute('aria-pressed', String(on)); voiceBtn.classList.toggle('listening', on);
    voiceBtn.querySelector('.voice-label').textContent = on ? t('slides.voiceOn') : t('slides.voiceOff');
    if (on) heard.textContent = t('slides.voiceHint');
  }
  function handleCommand(raw) {
    const text = raw.toLowerCase().replace(/[.,!?।]/g, ' ').replace(/\s+/g, ' ').trim();
    const has = (k) => CMD[k].some((w) => text.includes(w));
    if (has('done')) { if (slides[idx].kind === 'task') markDone(); else heard.textContent = t('slides.notTask'); }
    else if (has('next')) go(1);
    else if (has('back')) go(-1);
    else if (has('read')) read();
    else heard.textContent = t('slides.notUnderstood', { text: raw });
  }

  function stopAll() { stopRead(); if (voiceOn) stopVoice(); }

  /* ---------- keyboard + swipe ---------- */
  el.addEventListener('keydown', (e) => {
    if (e.target.closest('input, select, textarea, button, a, summary')) return;
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'ArrowRight') { e.preventDefault(); go(rtl ? -1 : 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(rtl ? 1 : -1); }
    else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); go(1); }
  });
  let sx = null;
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  stage.addEventListener('pointerup', (e) => {
    if (sx === null) return; const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 60) { const rtl = document.documentElement.dir === 'rtl'; go((dx < 0) !== rtl ? 1 : -1); }
  });
  stage.addEventListener('pointercancel', () => { sx = null; });

  const onVis = () => { if (document.hidden) stopAll(); };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', stopAll);
  const off = store.on((what) => { if (what === 'project') { /* language may have changed */ return; } if (!el.hidden && el.isConnected && !markBusy) refresh(); else stale = true; });

  mount(el,
    h('div', { class: 'row-between' }, h('h2', { text: t('tab.slides') }), h('div', { class: 'slide-opts' }, autoToggle, voiceBtn)),
    progressText, bar, stage,
    h('div', { class: 'slide-controls' }, backBtn, readBtn, repeatBtn, nextBtn),
    voiceNote, heard);

  return {
    el,
    async onShow() {
      await ensureData();
      if (!loadedOnce) {
        loadedOnce = true;
        await whenVoicesReady();
        voiceAvailable = ttsSupported() && voicesFor(lang()).length > 0;
        voiceNote.textContent = voiceAvailable ? t('slides.voiceUsing', { name: voicesFor(lang())[0].name }) : (ttsSupported() ? t('slides.noVoice', { language: langMeta(lang()).name }) : t('slides.noTts'));
        [readBtn, repeatBtn, autoToggle.querySelector('input')].forEach((b) => { b.disabled = !voiceAvailable; });
      }
      refresh();
      el.focus({ preventScroll: true });
    },
    onHide() { stopAll(); },
    destroy() { stopAll(); off(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', stopAll); },
  };
}

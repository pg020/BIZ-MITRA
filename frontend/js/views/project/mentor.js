import { h, icon, richText, skeleton, emptyState, errorState, errorText, notice, formatDateTime, createRecognizer, recognitionSupported, micErrorText, statusLine } from '../../ui.js';
import { t, langMeta, getLang } from '../../i18n.js';
import { api } from '../../api.js';
import { mount, clear } from '../../ui.js';
import { fillBar } from '../../voice-fill.js';

/* The AI page also takes personal questions. The mentor on the server is set up for business, so each message from that page
   carries this short note. It is cut off again wherever the chat is shown. */
const NOTE = '\n\n(Note for the mentor: answer fully, whether this is a business or a personal problem. Be kind and practical. Use the language of the message above.)';
const unnote = (s) => String(s ?? '').split('\n\n(Note for the mentor:')[0];
/* growth-analysis requests and their JSON replies are for the dashboard, not for reading */
const isGrowth = (list) => (m, i) => String(m.content).startsWith('[GROWTH_ANALYSIS]') || (m.sender === 'MENTOR' && String(list[i - 1]?.content).startsWith('[GROWTH_ANALYSIS]'));

export function createMentorPanel(store, { general = false } = {}) {
  const pid = store.project.id;
  const el = h('section', { class: 'mentor' });
  const log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite', 'aria-label': t('mentor.logLabel'), tabindex: '0' });
  const banner = h('div', { class: 'banner-slot' });
  const typing = h('div', { class: 'typing', hidden: true, role: 'status' }, h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', { text: t('mentor.typing') }));
  const status = statusLine();
  let messages = [];
  let loaded = false, sending = false, voiceUsed = false, rec = null, listening = false;

  const quick = (general ? ['ai.q1', 'ai.q2', 'ai.q3', 'ai.q4'] : ['mentor.q1', 'mentor.q2', 'mentor.q3']).map((k) => h('button', { type: 'button', class: 'chip-btn', text: t(k), onclick: () => send(t(k)) }));
  const language = () => (general ? getLang() : store.project.projectLanguage);
  const input = h('textarea', { id: 'chat-input', rows: 2, maxlength: general ? 2000 - NOTE.length : 2000, placeholder: t('mentor.placeholder'), 'aria-label': t('mentor.inputLabel') });
  const sendBtn = h('button', { type: 'button', class: 'btn btn-primary send-btn', 'aria-label': t('mentor.send') }, icon('send', { size: 22, flip: true }), h('span', { class: 'btn-text', text: t('mentor.send') }));
  const micBtn = h('button', { type: 'button', class: 'btn btn-quiet mic-btn', 'aria-label': t('mentor.voice'), 'aria-pressed': 'false' }, icon('mic', { size: 22 }));
  const reload = h('button', { type: 'button', class: 'btn btn-small btn-quiet', onclick: () => loadHistory(true) }, icon('refresh', { size: 18 }), t('mentor.reload'));
  if (!recognitionSupported()) { micBtn.disabled = true; micBtn.title = t('voice.unsupported'); }

  const bubble = (m) => {
    const mine = m.sender === 'FOUNDER';
    const src = !mine && m.source ? (m.source === 'GEMINI' ? t('mentor.srcAi') : t('mentor.srcLocal')) : null;
    return h('div', { class: `msg ${mine ? 'msg-me' : 'msg-bot'}${m.pending ? ' pending' : ''}` },
      h('div', { class: 'msg-meta' }, h('strong', { text: mine ? t('mentor.you') : t('mentor.mentor') }),
        m.createdAt && h('time', { datetime: m.createdAt, text: formatDateTime(m.createdAt) }),
        m.inputMode === 'VOICE' && h('span', { class: 'msg-tag' }, icon('mic', { size: 14 }), t('mentor.viaVoice'))),
      h('p', { class: 'msg-text', lang: m.detectedLanguage || undefined }, mine ? unnote(m.content) : richText(m.content)),
      src && h('p', { class: `msg-src ${m.source === 'GEMINI' ? '' : 'src-local'}` }, icon(m.source === 'GEMINI' ? 'spark' : 'info', { size: 14 }), src),
      m.pending && h('p', { class: 'msg-src', text: t('mentor.sending') }));
  };
  function render(scroll = true) {
    if (!messages.length) mount(log, emptyState({ iconName: 'brain', title: t('mentor.emptyTitle'), text: t(general ? 'ai.empty' : 'mentor.emptyText') }));
    else mount(log, messages.map(bubble));
    const last = [...messages].reverse().find((m) => m.sender === 'MENTOR');
    mount(banner, last?.source === 'LOCAL_FALLBACK' ? notice('warn', t('mentor.fallbackNote')) : null);
    if (scroll) requestAnimationFrame(() => log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' }));
  }

  async function loadHistory(force) {
    if (loaded && !force) return;
    mount(log, skeleton(3, 'sk-chat'));
    try {
      const r = await api.chatHistory(pid);
      messages = (Array.isArray(r) ? r : r?.messages || []).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      if (general) messages = messages.filter((m, i, all) => !isGrowth(all)(m, i));
      loaded = true; render();
    } catch (e) { mount(log, errorState(e, () => loadHistory(true))); }
  }

  async function send(textOverride) {
    if (sending) return;
    const text = (textOverride ?? input.value).trim();
    if (!text) { status.set('error', t('mentor.empty')); input.focus(); return; }
    sending = true; sendBtn.disabled = true; input.disabled = true; status.set('idle');
    const mode = voiceUsed && textOverride === undefined ? 'VOICE' : 'TEXT';
    const pending = { sender: 'FOUNDER', content: text, inputMode: mode, createdAt: new Date().toISOString(), pending: true };
    messages.push(pending); render(); typing.hidden = false;
    try {
      const r = await api.chatSend(pid, { message: general ? text + NOTE : text, inputMode: mode, language: language() });
      pending.pending = false;
      messages.push({ sender: 'MENTOR', content: r.reply, detectedLanguage: r.detectedLanguage, source: r.source, createdAt: r.createdAt || new Date().toISOString(), id: r.messageId });
      if (textOverride === undefined) input.value = '';
      voiceUsed = false;
    } catch (e) {
      messages = messages.filter((m) => m !== pending);          // keep the typed text so it can be retried
      if (textOverride !== undefined) input.value = text;
      status.set('error', errorText(e), () => send(text));
    } finally {
      sending = false; sendBtn.disabled = false; input.disabled = false; typing.hidden = true; render(); input.focus();
    }
  }

  sendBtn.addEventListener('click', () => send());
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  input.addEventListener('input', () => { voiceUsed = voiceUsed && true; });

  micBtn.addEventListener('click', () => {
    if (listening) { rec?.stop(); return; }
    rec = createRecognizer({
      lang: langMeta(language()).bcp47, interim: true,
      onStart: () => { listening = true; micBtn.classList.add('listening'); micBtn.setAttribute('aria-pressed', 'true'); status.set('info', t('voice.listeningHint')); },
      onResult: (text) => { input.value = text; voiceUsed = true; },
      onError: (code) => status.set('error', micErrorText(code)),
      onEnd: () => { listening = false; micBtn.classList.remove('listening'); micBtn.setAttribute('aria-pressed', 'false'); if (input.value.trim()) status.set('info', t('mentor.voiceReady')); input.focus(); },
    });
    try { rec.start(); } catch { status.set('error', micErrorText('unknown')); }
  });

  mount(el, h('div', { class: 'row-between' }, h('h2', { text: general ? store.project.name : t('tab.mentor') }), reload), banner, log, typing,
    h('div', { class: 'quick' }, h('span', { class: 'sr-only', text: t('mentor.quickLabel') }), quick),
    fillBar(), h('div', { class: 'composer' }, input, h('div', { class: 'composer-btns' }, micBtn, sendBtn)), status.el);

  return {
    el,
    onShow() { sendBtn.disabled = sending; loadHistory(); requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; }); },
    // a voice command on another tab must not send a half-typed message from here
    onHide() { sendBtn.disabled = true; try { rec?.abort(); } catch { /* ignore */ } },
    destroy() { try { rec?.abort(); } catch { /* ignore */ } },
  };
}

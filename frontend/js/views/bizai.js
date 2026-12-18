// Biz AI: one assistant for any business question. Founders get saved chats; a guest's chat stays in this tab only.
import { h, icon, mount, richText, skeleton, errorText, statusLine, openModal, confirmDialog, field, toast, createRecognizer, recognitionSupported, micErrorText, formatDate, formatTime, formatDateTime } from '../ui.js';
import { t, getLang, langMeta } from '../i18n.js';
import { state, replaceHash } from '../state.js';
import { api } from '../api.js';
import { robotArt } from '../robot.js';

const MAX_FILE = 2 * 1024 * 1024;   // the server accepts about 2 MB
const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
const ASK = [['bulb', 'biz.q1'], ['rupee', 'biz.q2'], ['bank', 'biz.q3'], ['trend', 'biz.q4'], ['doc', 'biz.q5'], ['target', 'biz.q6']];

const toBase64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });
/** Photos are made smaller in the browser; a PDF is sent as it is. */
async function prepareFile(file) {
  if (file.type === 'application/pdf') {
    if (file.size > MAX_FILE) throw new Error('big');
    return { name: file.name.slice(0, 120), mimeType: file.type, base64: await toBase64(file) };
  }
  if (!IMAGES.includes(file.type)) throw new Error('type');
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob || blob.size > MAX_FILE) throw new Error('big');
  return { name: file.name.slice(0, 120), mimeType: 'image/jpeg', base64: await toBase64(blob) };
}
function when(v) {
  const d = new Date(v), day = new Date(); day.setHours(0, 0, 0, 0);
  if (d >= day) return t('biz.today', { time: formatTime(v) });
  day.setDate(day.getDate() - 1);
  return d >= day ? t('biz.yesterday', { time: formatTime(v) }) : formatDate(v);
}

export default function bizai(ctx) {
  const guest = !state.session;
  let chatId = null, messages = [], chats = [], chatLanguage = null, file = null, busy = false, dead = false, rec = null, listening = false, opened = 0;

  /* ---------------- chat card ---------------- */
  const log = h('div', { class: 'biz-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Biz AI', tabindex: '0' });
  const status = statusLine();
  const input = h('textarea', { id: 'biz-input', name: 'bizQuestion', rows: 1, maxlength: guest ? 1000 : 2000, placeholder: t('biz.ph'), 'aria-label': t('biz.ph') });
  const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 160)}px`; };
  input.addEventListener('input', grow);
  const sendBtn = h('button', { type: 'submit', class: 'biz-send', 'aria-label': t('mentor.send') }, icon('send', { size: 22, flip: true }));
  const micBtn = h('button', { type: 'button', class: 'biz-ib', 'aria-label': t('mentor.voice'), 'aria-pressed': 'false' }, icon('mic', { size: 22 }));
  if (!recognitionSupported()) { micBtn.disabled = true; micBtn.title = t('voice.unsupported'); }
  const picker = h('input', { type: 'file', accept: [...IMAGES, 'application/pdf'].join(','), hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
  const clipBtn = h('button', { type: 'button', class: 'biz-ib', 'aria-label': t('biz.attach'), title: t('biz.attach'), onclick: () => picker.click() }, icon('clip', { size: 22 }));
  const fileSlot = h('div', { class: 'biz-file', hidden: true });
  const form = h('form', { class: 'biz-composer', novalidate: true }, !guest && clipBtn, !guest && picker, input, micBtn, sendBtn);

  function setFile(f) {
    file = f; fileSlot.hidden = !f; picker.value = '';
    mount(fileSlot, f && [icon(f.mimeType === 'application/pdf' ? 'doc' : 'clip', { size: 18 }), h('span', { text: f.name }),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `${t('biz.removeFile')}: ${f.name}`, onclick: () => { setFile(null); input.focus(); } }, icon('x', { size: 18 }))]);
  }
  picker.addEventListener('change', async () => {
    const f = picker.files[0]; if (!f) return;
    status.set('saving', t('common.loading'));
    try { setFile(await prepareFile(f)); status.set('idle'); input.focus(); }
    catch (e) { setFile(null); status.set('error', t(e.message === 'big' ? 'err.TOO_LARGE' : 'err.BAD_FILE')); }
  });

  const bubble = (m) => h('div', { class: `biz-msg ${m.mine ? 'is-me' : 'is-ai'}` },
    !m.mine && h('span', { class: 'biz-face' }, robotArt({ small: true })),
    h('div', { class: 'biz-bubble' },
      m.fileName && h('p', { class: 'biz-att' }, icon('clip', { size: 16 }), h('span', { text: m.fileName })),
      h('div', { class: 'biz-text', lang: m.language || undefined, dir: 'auto' }, m.mine ? m.text : richText(m.text)),
      m.at && h('time', { datetime: m.at, text: formatDateTime(m.at) })));
  const start = () => h('div', { class: 'biz-start' },
    h('span', { class: 'biz-spark', 'aria-hidden': 'true' }, icon('spark', { size: 42 })),
    h('h2', { text: t('biz.hi') }), h('p', { text: t('biz.hisub') }),
    h('div', { class: 'biz-asks' }, ASK.map(([ic, k]) => h('button', { type: 'button', class: 'chip-btn biz-ask', onclick: () => send({ text: t(k) }) }, icon(ic, { size: 20 }), h('span', { text: t(k) })))));
  function render() {
    mount(log, messages.length ? messages.map(bubble) : start(),
      busy && h('div', { class: 'typing biz-typing', role: 'status' }, h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', { text: t('biz.thinking') })));
    if (!messages.length) return;
    requestAnimationFrame(() => {   // a new answer is read from its first line
      const all = log.querySelectorAll('.biz-msg'), last = all[all.length - 1];
      log.scrollTop = busy || !last ? log.scrollHeight : last.offsetTop - log.offsetTop - 12;
    });
  }

  async function send({ text, tool, onReply } = {}) {
    if (busy) { onReply?.(null, null, { code: 'BUSY' }); return; }
    const typed = text === undefined;
    const msg = (typed ? input.value : text).trim();
    if (!msg) { status.set('error', t('mentor.empty')); input.focus(); return; }
    const att = tool ? null : file, forChat = chatId, seq = opened;
    const mine = { mine: true, text: msg, fileName: att?.name };
    const history = messages.slice(-6).map((m) => ({ mine: m.mine, text: m.text.slice(0, 1500) }));
    busy = true; sendBtn.disabled = true; messages.push(mine);
    if (typed) { input.value = ''; grow(); }
    status.set('idle'); render();
    try {
      let reply;
      if (guest) {
        const r = await api.askAsGuest({ message: msg.slice(0, 1000), language: getLang(), chatLanguage, history });
        if (dead || seq !== opened) return;
        chatLanguage = r.chatLanguage; reply = { mine: false, text: r.reply, language: r.language };
      } else {
        const r = await api.askBizAi({ chatId: forChat, message: msg, language: getLang(), tool, attachment: att || undefined });
        chats = [r.chat, ...chats.filter((c) => c.id !== r.chat.id)];
        if (dead) return;
        if (seq !== opened) { renderHistory(); return; }   // another chat was opened meanwhile: this answer is saved in its own chat
        chatId = r.chat.id; replaceHash(`#/bizai?chat=${chatId}`); renderHistory();
        reply = fromServer(r.reply); mine.at = r.question.createdAt;
      }
      messages.push(reply); if (att) setFile(null);
      onReply?.(reply.text, reply.language);
    } catch (e) {
      onReply?.(null, null, e);
      if (dead || seq !== opened) return;
      messages = messages.filter((m) => m !== mine);        // nothing was saved: the words go back into the box
      if (!input.value.trim()) { input.value = msg; grow(); }
      status.set('error', errorText(e), () => { if (input.value.trim() === msg) { input.value = ''; grow(); } send({ text: msg, tool }); });
    } finally {
      if (seq === opened) {
        busy = false; sendBtn.disabled = false;
        if (!dead) { render(); if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true }); }
      }
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  micBtn.addEventListener('click', () => {
    if (listening) { rec?.stop(); return; }
    const base = input.value.trim();
    rec = createRecognizer({ lang: langMeta(chatLanguage || getLang()).bcp47,
      onStart: () => { listening = true; micBtn.classList.add('listening'); micBtn.setAttribute('aria-pressed', 'true'); status.set('info', t('voice.listeningHint')); },
      onResult: (text) => { input.value = `${base ? `${base} ` : ''}${text}`; grow(); },
      onError: (code) => status.set('error', micErrorText(code)),
      onEnd: () => { listening = false; micBtn.classList.remove('listening'); micBtn.setAttribute('aria-pressed', 'false'); if (input.value.trim() && status.el.classList.contains('status-info')) status.set('info', t('mentor.voiceReady')); input.focus(); } });
    try { rec.start(); } catch { status.set('error', micErrorText('unknown')); }
  });

  /* ---------------- chats ---------------- */
  const fromServer = (m) => ({ mine: m.sender === 'FOUNDER', text: m.content, language: m.language, fileName: m.fileName, at: m.createdAt });
  const histBox = h('div', { class: 'biz-hist-list' });
  const allBtn = h('button', { type: 'button', class: 'link-btn biz-all', hidden: true, 'data-voice': 'ok', onclick: openAll }, t('dash.all'), icon('arrow', { size: 18, flip: true }));

  function newChat({ focus = true } = {}) {
    opened++; busy = false; sendBtn.disabled = false; chatId = null; chatLanguage = null; messages = []; setFile(null); status.set('idle');
    replaceHash('#/bizai'); render(); renderHistory(); if (focus) input.focus({ preventScroll: true });
  }
  async function openChat(id) {
    const my = ++opened; busy = false; sendBtn.disabled = true; chatId = id; setFile(null); status.set('idle'); mount(log, skeleton(4)); renderHistory();
    try {
      const r = await api.getChat(id);
      if (dead || my !== opened) return;
      messages = r.messages.map(fromServer); chatLanguage = r.chat.language; replaceHash(`#/bizai?chat=${id}`); sendBtn.disabled = false; render();
    } catch (e) {
      if (dead || my !== opened) return;
      if (e.status === 404) { newChat({ focus: false }); return; }
      chatId = null; messages = []; sendBtn.disabled = false; render(); renderHistory(); status.set('error', errorText(e), () => openChat(id));
    }
  }
  function renameChat(c) {
    const f = h('form', { class: 'form', novalidate: true }, field({ label: t('biz.name'), name: 'title', value: c.title, required: true, attrs: { maxlength: 120, autocomplete: 'off' } }));
    const st = statusLine();
    const m = openModal({ title: t('biz.rename'), content: f });
    f.append(h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary', text: t('common.saveChanges') }), h('button', { type: 'button', class: 'btn btn-quiet', text: t('common.cancel'), onclick: () => m.close() }), st.el));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const title = f.elements.title.value.trim(); if (!title) { f.elements.title.focus(); return; }
      try { const r = await api.renameChat(c.id, title); chats = chats.map((x) => (x.id === r.id ? r : x)); m.close(); renderHistory(); } catch (ex) { st.set('error', errorText(ex)); }
    });
    f.elements.title.select();
  }
  async function deleteChat(c) {
    if (!await confirmDialog({ title: t('biz.delQ'), message: t('biz.delX', { title: c.title }), confirmText: t('common.delete'), danger: true })) return;
    try { await api.deleteChat(c.id); } catch (e) { if (e.status !== 404) { toast(errorText(e), { type: 'error' }); return; } }
    if (dead) return;
    chats = chats.filter((x) => x.id !== c.id); if (chatId === c.id) newChat({ focus: false }); else renderHistory();
  }
  function menu(label, items) {
    const d = h('details', { class: 'pc-menu biz-menu' }, h('summary', { 'aria-label': label }, icon('dots', { size: 22 })),
      h('ul', {}, items.map(([text, fn, danger]) => h('li', {}, h('button', { type: 'button', class: danger ? 'is-del' : '', 'data-voice': danger ? 'manual' : 'ok', text, onclick: () => { d.open = false; fn(); } })))));
    d.addEventListener('focusout', (e) => { if (!d.contains(e.relatedTarget)) setTimeout(() => { d.open = false; }, 150); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && d.open) { e.preventDefault(); e.stopPropagation(); d.open = false; d.querySelector('summary').focus(); } });
    return d;
  }
  const chatRow = (c, after = () => {}) => h('li', { class: 'biz-row' },
    h('button', { type: 'button', class: 'biz-open', 'data-voice': 'ok', 'aria-current': c.id === chatId ? 'true' : undefined, onclick: () => { after(); openChat(c.id); } },
      icon('chat', { size: 22 }), h('span', {}, h('strong', { text: c.title }), h('small', { text: when(c.updatedAt) }))),
    menu(t('proj.more', { name: c.title }), [[t('biz.rename'), () => { after(); renameChat(c); }], [t('common.delete'), () => { after(); deleteChat(c); }, true]]));
  function renderHistory() {
    if (guest) { mount(histBox, h('p', { class: 'hint', text: t('guest.chat') }), h('a', { class: 'btn btn-quiet btn-small', href: '#/welcome', text: t('nav.signin') })); return; }
    allBtn.hidden = chats.length < 4;
    mount(histBox, chats.length ? h('ul', { class: 'biz-rows' }, chats.slice(0, 3).map((c) => chatRow(c))) : h('p', { class: 'hint', text: t('biz.noChats') }));
  }
  function openAll() {
    const m = openModal({ title: t('biz.history'), content: chats.length ? h('ul', { class: 'biz-rows' }, chats.map((c) => chatRow(c, () => m.close()))) : h('p', { class: 'hint', text: t('biz.noChats') }) });
  }
  async function loadChats() {
    if (guest) { renderHistory(); return; }
    if (!chats.length) mount(histBox, skeleton(3));
    try { const r = await api.listChats(); if (!dead) { chats = r; renderHistory(); } }
    catch (e) { if (!dead) { const s = statusLine(); s.set('error', errorText(e), loadChats); mount(histBox, s.el); } }
  }

  /* ---------------- tools ---------------- */
  // the answers become one readable question, so the chat shows exactly what was asked
  function openTool(tool) {
    const ideas = tool === 'IDEAS', title = t(ideas ? 'biz.t1' : 'biz.t2');
    const p = state.cache.projects?.[0];
    const rows = [ideas ? field({ label: t('biz.likes'), name: 'likes', attrs: { maxlength: 200, autocomplete: 'off' } }) : field({ label: t('map.type'), name: 'kind', required: true, attrs: { maxlength: 120, autocomplete: 'off' } }),
      field({ label: t('projects.location'), name: 'location', value: p?.location || '', attrs: { maxlength: 120, autocomplete: 'off' } }),
      field({ label: t('projects.budget'), name: 'estimatedBudget', type: 'number', attrs: { min: 0, step: 1000, inputmode: 'numeric' }, hint: t('projects.budgetHint') })];
    const f = h('form', { class: 'form', novalidate: true }, h('p', { class: 'hint', text: t(ideas ? 'biz.t1x' : 'biz.t2x') }), rows);
    const m = openModal({ title, content: f });
    f.append(h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, icon('spark', { size: 20 }), t('biz.ask')), h('button', { type: 'button', class: 'btn btn-quiet', text: t('common.cancel'), onclick: () => m.close() })));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const kind = f.elements.kind; if (kind && !kind.value.trim()) { kind.setAttribute('aria-invalid', 'true'); kind.focus(); return; }
      const lines = [...f.querySelectorAll('input')].filter((i) => i.value.trim()).map((i) => `${f.querySelector(`label[for="${i.id}"]`).textContent.replace(/\s*\*$/, '')}: ${i.value.trim()}`);
      m.close(); if (messages.length || chatId) newChat({ focus: false });
      send({ text: [title, ...lines].join('\n'), tool });
      card.scrollIntoView({ block: 'nearest' });
    });
    f.querySelector('input').focus();
  }
  const toolRow = (ic, k, go) => {
    const inner = [h('span', { class: 'biz-tic', 'aria-hidden': 'true' }, icon(ic, { size: 26 })), h('span', { class: 'biz-tt' }, h('strong', { text: t(`biz.${k}`) }), h('small', { text: t(`biz.${k}x`) })), icon('right', { size: 20, flip: true })];
    return h('li', {}, typeof go === 'string' ? h('a', { class: 'biz-tool', href: go }, inner) : h('button', { type: 'button', class: 'biz-tool', 'data-voice': 'ok', onclick: go }, inner));
  };

  /* ---------------- page ---------------- */
  const dot = h('p', { class: 'biz-on' });
  const paintOnline = () => { const on = navigator.onLine && state.meta?.geminiConfigured !== false; dot.classList.toggle('is-off', !on); dot.textContent = t(on ? 'biz.online' : 'biz.offline'); };
  paintOnline(); window.addEventListener('online', paintOnline); window.addEventListener('offline', paintOnline);

  const card = h('section', { class: 'biz-card', 'aria-label': 'Biz AI' },
    h('div', { class: 'biz-top' }, h('span', { class: 'biz-face' }, robotArt({ small: true })), h('div', {}, h('strong', { text: 'Biz AI' }), dot),
      h('button', { type: 'button', class: 'btn biz-new', 'data-voice': 'ok', onclick: () => newChat() }, icon('plus', { size: 20 }), t('biz.new')),
      !guest && menu(t('biz.more'), [[t('biz.history'), openAll], [t('mentor.reload'), () => { loadChats(); if (chatId) openChat(chatId); }]])),
    log, fileSlot, form, status.el);
  const chipOf = (ic, k) => h('li', {}, icon(ic, { size: 24 }), h('span', { text: t(k) }));
  const el = h('div', { class: 'page page-biz' },
    h('div', { class: 'biz-hero' },
      h('div', { class: 'biz-hero-t' }, h('p', { class: 'biz-badge' }, icon('spark', { size: 22 }), 'Biz AI'), h('h1', { id: 'page-title', tabindex: '-1' }, richText(t('biz.h1'))), h('p', { class: 'lead', text: t('biz.sub') }),
        h('ul', { class: 'biz-chips' }, chipOf('bars', 'biz.c1'), chipOf('rupee', 'biz.c2'), chipOf('bank', 'biz.c3'))),
      h('div', { class: 'biz-bot' }, robotArt())),
    h('div', { class: 'biz-grid' }, card,
      h('aside', { class: 'biz-side' },
        h('section', { class: 'biz-box biz-tools' }, h('h2', {}, icon('spark', { size: 26 }), t('biz.tools')),
          h('ul', {}, toolRow('bulb', 't1', () => openTool('IDEAS')), toolRow('rupee', 't2', () => openTool('COST')), toolRow('bank', 't3', '#/tools/schemes'))),
        h('section', { class: 'biz-box' }, h('div', { class: 'biz-hh' }, h('h2', {}, icon('clock', { size: 26 }), t('biz.history')), allBtn), histBox))),
    h('p', { class: 'hint ai-care' }, icon('info', { size: 18 }), h('span', { text: t('ai.care') })));

  render(); loadChats();
  const wanted = ctx?.query?.get('chat');
  if (wanted && !guest) openChat(wanted);
  // the voice assistant hands a spoken question over here
  state.hooks.askBizAi = (text, onReply) => send({ text, onReply });
  if (state.pendingAsk) { const q = state.pendingAsk; state.pendingAsk = null; send(typeof q === 'string' ? { text: q } : { text: q.text, onReply: q.onReply }); }

  // on a phone the floating voice button would cover Send; this box has its own microphone
  const see = new IntersectionObserver(([e]) => document.body.classList.toggle('biz-typing-on', e.isIntersecting));
  see.observe(form);
  return { el, title: 'Biz AI', cleanup() {
    see.disconnect(); document.body.classList.remove('biz-typing-on');
    dead = true; state.hooks.askBizAi = null; try { rec?.abort(); } catch { /* ignore */ }
    window.removeEventListener('online', paintOnline); window.removeEventListener('offline', paintOnline);
  } };
}

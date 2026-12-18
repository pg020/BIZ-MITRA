// DOM helper, icons, toast, dialogs, formatting, voice helpers. Server strings are only ever
// rendered as text nodes (h() never uses innerHTML for content).
import { t, uiLang, getLang, langMeta } from './i18n.js';

/* ---------- DOM ---------- */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}
export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
export function mount(el, ...children) { clear(el); append(el, children); return el; }
let uid = 0;
export const nextId = (p = 'id') => `${p}-${++uid}`;

/* ---------- Icons (static, trusted markup) ---------- */
const ICONS = {
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  store: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/>',
  bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 21h18"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12h6M9 16h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/>',
  micOff: '<path d="M15 9.4V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5.1 2.1M5 11a7 7 0 0 0 11.5 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3M8.5 21h7M3 3l18 18"/>',
  send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11h14V8M10 12h4"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  alert: '<path d="M12 4L2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  rupee: '<path d="M7 5h11M7 9.5h11M7 5c6 0 7 4.5 0 4.5L15.5 19"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  flag: '<path d="M5 21V4M5 5h12l-2.5 4 2.5 4H5"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V4a3 3 0 0 0-3 0zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
  chart: '<path d="M4 20V5M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  home2: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M16 8l4 4-4 4M20 12H9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.2 5.2L7 7M17 17l1.8 1.8M5.2 18.8L7 17M17 7l1.8-1.8"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  tag: '<path d="M4 4h8l8.5 8.5a1.5 1.5 0 0 1 0 2.1l-5.900 5.900a1.5 1.5 0 0 1-2.100 0L4 12z"/><circle cx="8.300" cy="8.300" r="1.400"/>',
  briefcase: '<rect x="3" y="7.500" width="18" height="12" rx="2"/><path d="M9 7.500V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.500M3 12.500h18M12 11.500v2.500"/>',
  heart: '<path d="M12 20S3.500 14.800 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 5.800-8.500 11-8.500 11z"/><path d="M6.500 12H9l1.500-3 2.500 5 1.500-2h3"/>',
  bars: '<path d="M3.500 20.500h17M5.500 20.500v-4M10 20.500v-7M14.500 20.500V11M19 20.500V9"/><path d="M4 11.500l5.500-4 3.500 2L19 4M15.500 3.500H19.500V7.500"/>',
  calendar: '<rect x="4" y="5" width="16" height="15.500" rx="2"/><path d="M4 10h16M8.500 3v4M15.500 3v4M8 13.500h.01M12 13.500h.01M16 13.500h.01M8 17h.01M12 17h.01M16 17h.01"/>',
  coins: '<ellipse cx="9" cy="6.500" rx="5.500" ry="2.500"/><path d="M3.500 6.500v8c0 1.400 2.500 2.500 5.500 2.500M3.500 10.500c0 1.400 2.500 2.500 5.500 2.500M14.500 6.500v3"/><ellipse cx="15.500" cy="12.500" rx="5" ry="2.300"/><path d="M10.500 12.500v5.500c0 1.300 2.200 2.300 5 2.300s5-1 5-2.300v-5.500"/>',
  dots: '<path d="M12 5.500v.01M12 12v.01M12 18.500v.01" stroke-width="3.500"/>',
  percent: '<path d="M18.500 5.500l-13 13"/><circle cx="7" cy="7" r="2.500"/><circle cx="17" cy="17" r="2.500"/>',
  lock: '<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2"/>',
  database: '<ellipse cx="12" cy="5.500" rx="7.500" ry="2.800"/><path d="M4.500 5.500v13c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800v-13M4.500 10c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800M4.500 14.300c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800"/>',
  translate: '<path d="M3 5.500h10M8 3.500v2M5 9c1.500 3 4 5 7 6M11 5.500C10.500 10 7.500 13.500 3.500 15"/><path d="M12 20.500l4.500-10.500 4.500 10.500M13.500 17h6"/>',
  save: '<path d="M4 4h12l4 4v12H4z"/><path d="M8 4v5h7V4M7.500 20v-6.500h9V20"/>',
  mail: '<rect x="3" y="5.500" width="18" height="13" rx="2"/><path d="M3.500 7l8.500 6.500L20.500 7"/>',
  layers: '<path d="M12 3.500l9 4.500-9 4.500L3 8z"/><path d="M3 12l9 4.500 9-4.500M3 16l9 4.500 9-4.500"/>',
  chat: '<path d="M4 4h11a1.500 1.500 0 0 1 1.500 1.500v6A1.500 1.500 0 0 1 15 13H9l-4 3v-3H4a1.500 1.500 0 0 1-1.500-1.500v-6A1.500 1.500 0 0 1 4 4z"/><path d="M19 9h1a1.500 1.500 0 0 1 1.500 1.500V17a1.500 1.500 0 0 1-1.500 1.500h-.5v2.500l-3.500-2.500h-4A1.500 1.500 0 0 1 10.500 17v-1"/>',
  wallet: '<path d="M4 7h15a1.500 1.500 0 0 1 1.500 1.500v10A1.500 1.500 0 0 1 19 20H5a1.500 1.500 0 0 1-1.500-1.500V6A2 2 0 0 1 5.500 4H17v3"/><path d="M20.500 11.500H16a2 2 0 0 0 0 4h4.500"/>',
  box: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9M8 5.300l8 4.500"/>',
  doc: '<path d="M6 3h8l4.500 4.500V21H6z"/><path d="M14 3v4.500h4.500M9 12h6.500M9 16h6.500"/>',
  docshield: '<path d="M11 20.500H5V3h8l4.500 4.500V10"/><path d="M13 3v4.500h4.500M8 10h5M8 13.500h3"/><path d="M17.500 12.500l4 1.500v2.500c0 2.500-1.600 4.200-4 5-2.400-.8-4-2.500-4-5V14z"/><path d="M15.800 17l1.300 1.300 2.200-2.500"/>',
  scale: '<path d="M12 3.500v17M7.500 20.500h9M5 7h14M5 7l-2.500 6.500h5zM19 7l-2.500 6.500h5z"/><path d="M2.500 13.500a2.500 2.500 0 0 0 5 0M16.500 13.500a2.500 2.500 0 0 0 5 0"/>',
  arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
  up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  bulb: '<path d="M9.400 17.500h5.200M10 20.500h4"/><path d="M8.500 14A6.500 6.500 0 1 1 15.500 14c-.6.500-.9 1.200-.9 2v1.500H9.400V16c0-.8-.3-1.500-.9-2z"/>',
  clip: '<path d="M19.500 11.500l-7.800 7.800a4.500 4.500 0 0 1-6.400-6.400l8.300-8.300a3 3 0 0 1 4.300 4.300l-8.300 8.200a1.500 1.500 0 0 1-2.100-2.100l7.300-7.300"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6.500"/><circle cx="12" cy="12" r="1"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.500 9.500l5 5M21.500 9.500l-5 5"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>',
};
export function icon(name, { size = 24, cls = '', flip = false } = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', `icon${flip ? ' icon-flip' : ''} ${cls}`.trim());
  svg.innerHTML = ICONS[name] || ICONS.info; // static, trusted markup only
  return svg;
}

/* ---------- Toasts ---------- */
export function toast(message, { type = 'info', timeout = 4200 } = {}) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = h('div', { class: `toast toast-${type}` }, icon(type === 'error' ? 'alert' : type === 'success' ? 'check' : 'info', { size: 20 }), h('span', { text: message }));
  host.append(el);
  const kill = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 220); };
  if (timeout) setTimeout(kill, timeout);
  el.addEventListener('click', kill);
  while (host.children.length > 3) host.firstChild.remove();
}

/* ---------- Dialogs ---------- */
export function openModal({ title, content, wide = false, labelledBy, onClose }) {
  const dlg = document.createElement('dialog');
  dlg.className = `modal${wide ? ' modal-wide' : ''}`;
  const hid = nextId('dlg');
  const closeBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('common.close'), onclick: () => dlg.close() }, icon('x', { size: 22 }));
  append(dlg, [h('div', { class: 'modal-head' }, h('h2', { id: hid, text: title }), closeBtn), h('div', { class: 'modal-body' }, content)]);
  dlg.setAttribute('aria-labelledby', labelledBy || hid);
  dlg.addEventListener('close', () => { dlg.remove(); onClose?.(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  dlg.showModal();
  return { el: dlg, close: () => dlg.close() };
}

export function confirmDialog({ title, message, confirmText, danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const dlg = document.createElement('dialog');
    dlg.className = 'modal modal-confirm';
    const hid = nextId('dlg'), mid = nextId('dlgm');
    dlg.setAttribute('aria-labelledby', hid); dlg.setAttribute('aria-describedby', mid);
    const cancel = h('button', { type: 'button', class: 'btn btn-quiet', text: t('common.cancel'), onclick: () => dlg.close() });
    const ok = h('button', { type: 'button', class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, text: confirmText || t('common.confirm'), onclick: () => { result = true; dlg.close(); } });
    append(dlg, [h('div', { class: 'modal-body' }, h('h2', { id: hid, text: title }), h('p', { id: mid, text: message }), h('div', { class: 'actions' }, cancel, ok))]);
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    document.body.append(dlg);
    dlg.showModal();
    (danger ? cancel : ok).focus();
  });
}

/* ---------- Status line: Saving… / Saved / Error (aria-live) ---------- */
export function statusLine() {
  const el = h('p', { class: 'status status-idle', role: 'status', 'aria-live': 'polite' });
  return {
    el,
    set(kind, text, retry) {
      el.className = `status status-${kind}`;
      clear(el);
      if (kind === 'idle' || !text) return;
      const ic = kind === 'saving' ? h('span', { class: 'spinner', 'aria-hidden': 'true' }) : icon(kind === 'saved' ? 'check' : kind === 'error' ? 'alert' : 'info', { size: 18 });
      append(el, [ic, h('span', { text })]);
      if (kind === 'error' && retry) append(el, [h('button', { type: 'button', class: 'link-btn', text: t('common.retry'), onclick: retry })]);
    },
  };
}

/* ---------- States ---------- */
export function skeleton(lines = 3, cls = '') {
  const wrap = h('div', { class: `skeleton ${cls}`, 'aria-hidden': 'true' });
  for (let i = 0; i < lines; i++) wrap.append(h('div', { class: 'sk-line', style: `width:${i === lines - 1 ? 55 : 92 - (i % 3) * 8}%` }));
  return wrap;
}
export function emptyState({ iconName = 'info', art, title, text, action }) {
  return h('div', { class: `empty${art ? ' has-art' : ''}` }, art || icon(iconName, { size: 40 }), h('h2', { class: 'empty-title', text: title }), text && h('p', { text }), action);
}
export function errorState(err, retry) {
  return h('div', { class: 'notice notice-error', role: 'alert' }, icon('alert', { size: 22 }),
    h('div', {}, h('p', { class: 'notice-title', text: errorText(err) }), retry && h('button', { type: 'button', class: 'btn btn-small', text: t('common.retry'), onclick: retry })));
}
export function notice(kind, text, title) {
  return h('div', { class: `notice notice-${kind}` }, icon(kind === 'warn' ? 'alert' : 'info', { size: 22 }),
    h('div', {}, title && h('p', { class: 'notice-title', text: title }), h('p', { text })));
}
export function errorText(err) {
  if (!err) return t('err.generic');
  const mapped = err.code && t(`err.${err.code}`, {}, true);
  if (mapped) return mapped;
  if (err.status >= 500) return t('err.INTERNAL_ERROR');
  return err.message || t('err.generic');
}
export function applyFieldErrors(form, fieldErrors) {
  form.querySelectorAll('.field-error').forEach((n) => n.remove());
  form.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
  if (!fieldErrors) return;
  for (const [name, msg] of Object.entries(fieldErrors)) {
    const input = form.elements[name];
    if (!input) continue;
    input.setAttribute('aria-invalid', 'true');
    const id = nextId('fe');
    input.setAttribute('aria-describedby', id);
    input.closest('.field')?.append(h('p', { class: 'field-error', id, text: String(msg) }));
  }
}

/* ---------- Form field builder ---------- */
export function field({ label, name, type = 'text', value = '', required = false, hint, options, rows, attrs = {}, datalist }) {
  const id = nextId('f');
  let input;
  if (options) {
    input = h('select', { id, name, required, ...attrs }, options.map((o) => h('option', { value: o.value, selected: String(o.value) === String(value), text: o.label })));
  } else if (type === 'textarea') {
    input = h('textarea', { id, name, rows: rows || 3, required, ...attrs, text: value ?? '' });
  } else {
    input = h('input', { id, name, type, required, value: value ?? '', ...attrs });
    if (datalist) { const dl = h('datalist', { id: `${id}-dl` }, datalist.map((d) => h('option', { value: d }))); input.setAttribute('list', dl.id); input = [input, dl]; }
  }
  const hintEl = hint ? h('p', { class: 'hint', id: `${id}-h`, text: hint }) : null;
  const control = Array.isArray(input) ? input[0] : input;
  if (hintEl) control.setAttribute('aria-describedby', hintEl.id);
  return h('div', { class: 'field' }, h('label', { for: id }, label, required && h('span', { class: 'req', 'aria-hidden': 'true', text: ' *' })), input, hintEl);
}

/* ---------- Formatting ---------- */
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
export function formatINR(n, { paise = false } = {}) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return '—';
  return (paise ? inr2 : inr0).format(Number(n));
}
function toDate(v) {
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
const dloc = () => (uiLang() === 'hi' ? 'hi-IN' : 'en-GB');
export function formatDate(v) {
  const d = toDate(v); if (!d) return '—';
  return d.toLocaleDateString(dloc(), { day: 'numeric', month: 'short', year: 'numeric' });
}
export function formatTime(v) {
  const d = toDate(v); if (!d) return '';
  return d.toLocaleTimeString(dloc(), { hour: 'numeric', minute: '2-digit' });
}
export function formatDateTime(v) { const d = toDate(v); return d ? `${formatDate(v)}, ${formatTime(v)}` : '—'; }
export function isOverdue(dateStr) {
  const d = toDate(dateStr); if (!d) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return d < today;
}

/* ---------- Safe links (never let a server string become javascript:) ---------- */
export function safeUrl(url, allowed = ['https:', 'http:']) {
  try { const u = new URL(url, location.href); return allowed.includes(u.protocol) ? u.href : null; } catch { return null; }
}
export function extLink(url, label, { cls = 'link-ext', showIcon = true } = {}) {
  const href = safeUrl(url);
  if (!href) return null;
  return h('a', { href, target: '_blank', rel: 'noopener noreferrer', class: cls }, label, showIcon && icon('external', { size: 16 }), h('span', { class: 'sr-only', text: ` (${t('common.opensNewTab')})` }));
}

/* ---------- Voice helpers ---------- */
export const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const recognitionSupported = () => !!SR;
export const ttsSupported = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

/** Tells the rest of the app that a microphone opened or closed (guide.js stays quiet meanwhile). */
export function micOn(on) { if (on) stopSpeaking(); window.dispatchEvent(new CustomEvent('bm:mic', { detail: on })); }
export function createRecognizer({ lang, continuous = false, interim = true, onResult, onEnd, onError, onStart }) {
  if (!SR) return null;
  const rec = new SR();
  rec.lang = lang; rec.continuous = continuous; rec.interimResults = interim; rec.maxAlternatives = 1;
  // the app never talks while it listens, or it would hear itself
  rec.onstart = () => { micOn(true); onStart?.(); };
  rec.onresult = (e) => {
    let text = '', final = false;
    for (let i = e.resultIndex; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true; }
    onResult?.(text.trim(), final);
  };
  rec.onerror = (e) => onError?.(e.error || 'unknown');
  rec.onend = () => { micOn(false); onEnd?.(); };
  return rec;
}
export function micErrorText(code) {
  const known = ['not-allowed', 'service-not-allowed', 'no-speech', 'audio-capture', 'network', 'language-not-supported', 'aborted'];
  return t(`voice.err.${known.includes(code) ? code : 'unknown'}`);
}
export function voicesFor(langCode) {
  if (!ttsSupported()) return [];
  const base = langMeta(langCode).bcp47.toLowerCase();
  const short = base.split('-')[0];
  const all = speechSynthesis.getVoices();
  const exact = all.filter((v) => v.lang.toLowerCase().replace('_', '-') === base);
  return exact.length ? exact : all.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(short));
}
/* One voice per language for the whole visit, and the same one next time: the voice list loads in stages,
   so picking "the first one we see" gave a different voice from one answer to the next. */
const chosenVoice = {};
let voicesSettled = false;
const VOICE_KEY = (code) => `bm.voice.${code}`;
function rankVoices(list, base) {
  const score = (v) => (v.lang.toLowerCase().replace('_', '-') === base ? 0 : 2) + (v.localService ? 0 : 1);
  return [...list].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}
export function pickVoice(langCode) {
  if (!ttsSupported()) return null;
  const all = speechSynthesis.getVoices();
  const keep = chosenVoice[langCode];
  if (keep && all.some((v) => v.voiceURI === keep.voiceURI)) return keep;
  const list = voicesFor(langCode);
  if (!list.length) return null;
  let saved = null;
  try { saved = localStorage.getItem(VOICE_KEY(langCode)); } catch { /* ignore */ }
  const v = list.find((x) => x.voiceURI === saved) || rankVoices(list, langMeta(langCode).bcp47.toLowerCase())[0];
  if (voicesSettled) {   // only remember a choice made from the full list
    chosenVoice[langCode] = v;
    try { localStorage.setItem(VOICE_KEY(langCode), v.voiceURI); } catch { /* ignore */ }
  }
  return v;
}
/** The language to speak a text in: the one whose writing it is in, so one reply never switches voice halfway. */
const SCRIPT = { hi: /[\u0900-\u097F]/, mr: /[\u0900-\u097F]/, bn: /[\u0980-\u09FF]/, as: /[\u0980-\u09FF]/, pa: /[\u0A00-\u0A7F]/, gu: /[\u0A80-\u0AFF]/,
  or: /[\u0B00-\u0B7F]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/, ur: /[\u0600-\u06FF]/ };
function voiceLangFor(text, wanted) {
  const ui = uiLang();
  const fits = (code) => (code === 'en' ? !Object.values(SCRIPT).some((re) => re.test(text)) : SCRIPT[code]?.test(text));
  if (fits(wanted)) return wanted;
  if (fits(ui)) return ui;
  return Object.keys(SCRIPT).find((c) => SCRIPT[c].test(text) && (c === wanted || c === ui)) || Object.keys(SCRIPT).find((c) => SCRIPT[c].test(text)) || 'en';
}
export function whenVoicesReady() {
  return new Promise((resolve) => {
    if (!ttsSupported()) return resolve();
    if (voicesSettled) return resolve();
    const done = () => { speechSynthesis.removeEventListener('voiceschanged', done); voicesSettled = speechSynthesis.getVoices().length > 0; resolve(); };
    speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, speechSynthesis.getVoices().length ? 400 : 1200);
  });
}
/** Speak only if a matching voice exists. Returns { ok, voice } — ok=false means nothing was spoken. */
let speechRun = 0;
export function speak(text, langCode, { onEnd, onError } = {}) {
  if (!ttsSupported() || !text) return { ok: false, voice: null };
  const voice = pickVoice(voiceLangFor(String(text), langCode));
  if (!voice) return { ok: false, voice: null };
  speechSynthesis.cancel();
  const run = ++speechRun;
  // long answers are spoken sentence by sentence: Chrome stops a single long utterance after about 15 seconds
  const parts = String(text).match(/[^.!?।॥؟\n]+[.!?।॥؟]*\s*/g)?.reduce((a, s) => {
    if (a.length && (a[a.length - 1] + s).length < 180) a[a.length - 1] += s; else a.push(s);
    return a;
  }, []).map((s) => s.trim()).filter(Boolean) || [String(text)];
  let i = 0, finished = false;
  const finish = (err) => { if (finished || run !== speechRun) return; finished = true; if (err) onError?.(err); else onEnd?.(); };
  const next = () => {
    if (run !== speechRun) return;
    if (i >= parts.length) { finish(); return; }
    try {
      const u = new SpeechSynthesisUtterance(parts[i++]);
      u.voice = voice; u.lang = voice.lang; u.rate = 1;
      u.onend = next;
      u.onerror = (e) => { if (e.error === 'canceled' || e.error === 'interrupted') finish(); else finish(e.error); };
      speechSynthesis.speak(u);
    } catch (e) { finish(e?.message || 'speak-failed'); }
  };
  next();
  return { ok: true, voice };
}
export function stopSpeaking() { if (ttsSupported()) { speechRun++; speechSynthesis.cancel(); } }

/* ---------- misc ---------- */
export function debounce(fn, ms = 350) { let id; const d = (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; d.cancel = () => clearTimeout(id); return d; }
export function autoGrow(ta) { const f = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight + 2, 520)}px`; }; ta.addEventListener('input', f); requestAnimationFrame(f); return f; }
export function prefersReducedMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
export function enumLabel(type, value) { return value ? t(`enum.${type}.${value}`, {}, true) || String(value).replace(/_/g, ' ').toLowerCase() : ''; }
export function chip(text, cls = '') { return h('span', { class: `chip ${cls}`.trim(), text }); }
/** Render simple markdown (**bold**, *italic*, `code`, bullet lines) using safe DOM nodes only (no innerHTML). */
export function richText(text) {
  const frag = document.createDocumentFragment();
  const lines = String(text ?? '').split('\n');
  const re = /\*\*([^*\n]+?)\*\*|\*([^\s*\n](?:[^*\n]*?[^\s*\n])?)\*|`([^`\n]+?)`/g;
  lines.forEach((raw, idx) => {
    if (idx > 0) frag.append(document.createTextNode('\n'));
    const heading = raw.match(/^#{1,3}\s+(.+)$/);
    if (heading) { frag.append(h('strong', { text: heading[1] })); return; }
    const line = raw.replace(/^(\s*)[*-]\s+/, '$1• ');
    let last = 0;
    re.lastIndex = 0;
    for (let m; (m = re.exec(line)); ) {
      if (m.index > last) frag.append(document.createTextNode(line.slice(last, m.index)));
      if (m[1] !== undefined) frag.append(h('strong', { text: m[1] }));
      else if (m[2] !== undefined) frag.append(h('em', { text: m[2] }));
      else if (m[3] !== undefined) frag.append(h('code', { text: m[3] }));
      last = m.index + m[0].length;
    }
    if (last < line.length) frag.append(document.createTextNode(line.slice(last)));
  });
  return frag;
}
export function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export { getLang };

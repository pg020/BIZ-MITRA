// Ctrl + K search: the founder's projects, their saved growth reports, every page, and "search for this" shortcuts.
import { h, icon, mount, nextId } from './ui.js';
import { t } from './i18n.js';
import { state, navigate } from './state.js';
import { api } from './api.js';
import { loadGrowth } from './growth.js';

const enc = encodeURIComponent;

export function openSearch({ nav }) {
  if (document.querySelector('dialog[open]')) return;
  let projects = state.cache.projects || [], items = [], at = 0;
  const listId = nextId('sr');
  const input = h('input', { type: 'search', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': listId, 'aria-autocomplete': 'list', 'aria-label': t('common.search'), placeholder: t('hdr.search'), autocomplete: 'off' });
  const list = h('div', { class: 'pal-list', id: listId, role: 'listbox', 'aria-label': t('common.search') });
  const none = h('p', { class: 'pal-none', role: 'status' });
  const dlg = h('dialog', { class: 'modal palette', 'aria-label': t('common.search') },
    h('div', { class: 'pal-head' }, icon('search', { size: 20 }), input,
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('common.close'), onclick: () => dlg.close() }, icon('x', { size: 20 }))),
    list, none);

  const build = (raw) => {
    const q = raw.trim(), low = q.toLowerCase();
    const hit = (...parts) => !low || parts.filter(Boolean).join(' ').toLowerCase().includes(low);
    const found = projects.filter((p) => hit(p.name, p.description, p.location)).slice(0, 6);
    return [
      [t('nav.projects'), found.map((p) => ({ ic: 'store', label: p.name, sub: p.location, href: `#/projects/${enc(p.id)}` }))],
      [t('hdr.reports'), projects.filter((p) => loadGrowth(p.id) && hit(p.name, t('hdr.reports'), t('grow.forecast'))).slice(0, 4).map((p) => ({ ic: 'trend', label: p.name, sub: t('grow.forecast'), href: `#/dashboard?project=${enc(p.id)}` }))],
      [t('hdr.pages'), nav.filter((n) => hit(t(n[2]))).map((n) => ({ ic: n[1], label: t(n[2]), href: n[0] }))],
      [t('hdr.more'), [
        hit(t('projects.new')) && { ic: 'plus', label: t('projects.new'), href: '#/projects?new=1' },
        q && { ic: 'store', label: t('hdr.findPrices', { q }), href: `#/tools/suppliers?q=${enc(q)}` },
        q && { ic: 'bank', label: t('hdr.findLoans', { q }), href: `#/tools/schemes?query=${enc(q)}` },
      ].filter(Boolean)],
    ];
  };
  const paint = () => {
    items.forEach((it, i) => it.el.setAttribute('aria-selected', String(i === at)));
    const cur = items[at];
    if (cur) { input.setAttribute('aria-activedescendant', cur.el.id); cur.el.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  };
  const open = (it) => { dlg.close(); navigate(it.href); };
  const render = () => {
    items = []; at = 0;
    mount(list, build(input.value).filter(([, rows]) => rows.length).map(([title, rows]) => {
      const hid = nextId('sg');
      return h('div', { role: 'group', 'aria-labelledby': hid }, h('p', { class: 'pal-group', id: hid, text: title }), rows.map((it) => {
        const i = items.length;
        it.el = h('div', { class: 'pal-item', role: 'option', id: nextId('so'), onclick: () => open(it), onpointermove: () => { if (at !== i) { at = i; paint(); } } },
          icon(it.ic, { size: 20 }), h('span', { class: 'pal-label', text: it.label }), it.sub && h('small', { text: it.sub }));
        items.push(it);
        return it.el;
      }));
    }));
    none.textContent = items.length ? '' : t('hdr.none');
    paint();
  };
  input.addEventListener('input', render);
  dlg.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { at = (at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; paint(); } }
    else if (e.key === 'Enter' && e.target === input) { e.preventDefault(); if (items[at]) open(items[at]); }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal(); render(); input.focus();
  if (!state.cache.projects) api.listProjects(false).then((r) => { projects = Array.isArray(r) ? r : r?.content || []; if (dlg.open) render(); }).catch(() => { /* pages still work offline */ });
}

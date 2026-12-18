// Analysis: every project on one page. Tapping one opens its report right under it; only one is open at a time.
import { h, icon, mount, skeleton, emptyState, errorState, enumLabel, formatINR, prefersReducedMotion } from '../ui.js';
import { t } from '../i18n.js';
import { state, replaceHash } from '../state.js';
import { api } from '../api.js';
import { pageHead } from '../deco.js';
import { loadGrowth, perDay } from '../growth.js';
import { growthView } from '../growthview.js';

export default function analysis(ctx) {
  const host = h('div', { class: 'ana' });
  let dead = false, openId = null, cleanups = [];
  const rows = new Map();
  const drop = () => { cleanups.forEach((c) => c?.()); cleanups = []; };

  const body = (p) => {
    const g = loadGrowth(p.id), go = `#/dashboard?project=${encodeURIComponent(p.id)}`;
    if (!g) return emptyState({ iconName: 'bars', title: t('dash.k.none'), text: t('grow.empty.x'), action: h('a', { class: 'btn btn-primary', href: go }, icon('spark', { size: 20 }), t('ana.go')) });
    const { revenue, expenses } = g.inputs, left = revenue - expenses;
    const stat = (label, v, cls = '') => h('div', { class: `dat-stat ${cls}`.trim() }, h('span', { text: label }), h('strong', { text: formatINR(perDay(v)) }));
    return h('div', {},
      Number.isFinite(left) && h('div', { class: 'dat-stats' }, stat(t('grow.rev'), revenue), stat(t('grow.exp'), expenses), stat(t('ana.left'), left, left < 0 ? 'is-low' : '')),
      growthView(g, { projectId: p.id, cleanups }),
      h('p', {}, h('a', { class: 'btn btn-quiet', href: go }, icon('refresh', { size: 20 }), t('grow.rerun'))));
  };
  function toggle(id, { scroll = true, init = false } = {}) {
    const next = openId === id ? null : id;
    drop(); openId = next;
    for (const [k, r] of rows) {
      const on = k === next;
      r.btn.setAttribute('aria-expanded', String(on)); r.box.hidden = !on;
      mount(r.box, on ? body(r.p) : null);
    }
    if (!init) replaceHash(next ? `#/analysis?project=${encodeURIComponent(next)}` : '#/analysis');
    // closing the one above moves everything up: keep the tapped row in view
    if (next && scroll) rows.get(next).btn.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }
  const row = (p) => {
    const g = loadGrowth(p.id)?.result, id = `ana-${p.id}`;
    const box = h('div', { class: 'ana-body', id, hidden: true });
    const btn = h('button', { type: 'button', class: 'ana-btn', 'data-voice': 'ok', 'aria-expanded': 'false', 'aria-controls': id, onclick: () => toggle(p.id) },
      h('span', { class: 'round-ic is-green', 'aria-hidden': 'true' }, icon('store', { size: 26 })),
      h('span', { class: 'ana-t' }, h('strong', { text: p.name }), h('small', { text: [enumLabel('category', p.category), p.location].filter(Boolean).join(' · ') })),
      h('span', { class: `chip ${g ? 'chip-cat' : 'chip-stage'}`, text: g ? `${t('grow.health')}: ${g.healthScore}/100` : t('dash.k.none') }), icon('down', { size: 22 }));
    rows.set(p.id, { p, btn, box });
    return h('section', { class: 'panel ana-row' }, h('h2', {}, btn), box);
  };
  async function load() {
    mount(host, skeleton(4));
    try {
      const r = await api.listProjects(false);
      if (dead) return;
      const list = (Array.isArray(r) ? r : r?.content || []).slice().sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      state.cache.projects = list;
      if (!list.length) { mount(host, emptyState({ iconName: 'bars', title: t('projects.emptyTitle'), text: t('dash.noProjects'), action: h('a', { class: 'btn btn-primary', href: '#/projects?new=1' }, icon('plus', { size: 20 }), t('projects.firstProject')) })); return; }
      rows.clear(); mount(host, list.map(row));
      const want = ctx.query.get('project');
      const first = list.find((p) => p.id === want) || (want ? null : list.find((p) => loadGrowth(p.id)) || (list.length === 1 ? list[0] : null));
      if (first) toggle(first.id, { scroll: !!want, init: true });
    } catch (e) { if (!dead) mount(host, errorState(e, load)); }
  }
  load();
  const el = h('div', { class: 'page' },
    pageHead({ ic: 'bars', title: t('ana.nav'), sub: t('ana.sub'), action: h('a', { class: 'cta-pill', href: '#/radar' }, icon('radar', { size: 24 }), t('rad.t'), icon('arrow', { size: 18, flip: true })) }), host);
  return { el, title: t('ana.nav'), cleanup() { dead = true; drop(); } };
}

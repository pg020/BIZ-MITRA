// Main dashboard: KPIs, quick tools, and the Growth Studio (describe business → Gemini forecast graph).
import { h, icon, field, notice, errorText, formatINR, mount, skeleton, enumLabel, prefersReducedMotion } from '../ui.js';
import { t } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';
import { onVisible, inrCompact } from '../charts.js';
import { loadGrowth, runGrowth, liftPercent, lastProjectId, perDay, perMonth, COST_KEYS } from '../growth.js';
import { growthView } from '../growthview.js';
import { openProjectForm } from './projects.js';
import { getSavedIdea } from './welcome.js';
import { createMapPanel } from '../map.js';
import { dictateButton } from '../voice.js';
import { fillBar } from '../voice-fill.js';
import { waveArt, brandMark } from '../art.js';
import { dressMap } from '../mapcard.js';

export default function dashboard(ctx) {
  const cleanups = [];
  let projects = [], selected = null, busy = false, dead = false, loaded = false, dirty = false;
  const kpiHost = h('div', { class: 'kpi-grid' });
  const growHost = h('div', { class: 'grow' });
  const recentHost = h('section', { class: 'panel' });
  const first = (state.profile?.fullName || '').trim().split(/\s+/)[0];

  /* ---------------- KPIs ---------------- */
  const kpi = (label, value, sub, i) => {
    const el = h('div', { class: `kpi ${i % 2 ? 'kpi-gold' : 'kpi-green'}`, style: `--d:${i * 0.07}s` }, waveArt(i), h('span', { class: `round-ic ${i % 2 ? 'is-gold' : 'is-green'}`, 'aria-hidden': 'true' }, icon(['briefcase', 'heart', 'bars', 'calendar'][i], { size: 34 })), h('div', { class: 'kpi-t' }, h('p', { class: 'kpi-label', text: label }), h('p', { class: 'kpi-value', text: value }), sub && h('p', { class: 'kpi-sub' }, sub)));
    cleanups.push(onVisible(el));
    return el;
  };
  /** Growth in active projects since the start of this month; nothing when there is no earlier month to compare with. */
  function monthChange() {
    const from = new Date(); from.setDate(1); from.setHours(0, 0, 0, 0);
    const before = projects.filter((p) => p.createdAt && new Date(p.createdAt) < from).length;
    if (!before) return '';
    const n = Math.round(((projects.length - before) / before) * 100);
    return [n >= 0 && icon('up', { size: 14 }), t('dash.vsMonth', { n })];
  }
  function renderKpis() {
    const g = selected ? loadGrowth(selected.id) : null, r = g?.result;
    if (!loaded) return mount(kpiHost, [0, 1, 2, 3].map(() => h('div', { class: 'kpi', 'aria-hidden': 'true' }, skeleton(2))));
    mount(kpiHost,
      kpi(t('dash.k.projects'), String(projects.length), projects.length ? monthChange() : t('dash.noProjects'), 0),
      kpi(t('dash.k.health'), r ? `${r.healthScore}/100` : '—', r ? '' : t('dash.k.none'), 1),
      kpi(t('dash.k.uplift'), r ? `+${liftPercent(r)}%` : '—', r ? t('grow.lift', { n: liftPercent(r) }) : '', 2),
      kpi(t('dash.k.m6'), r ? inrCompact(r.improved[5]) : '—', r ? formatINR(r.improved[5]) : '', 3));
  }

  /* ---------------- Growth studio: form ---------------- */
  const NEW = '__new__';
  const select = h('select', { id: 'g-proj', name: 'project', required: true });
  const desc = h('textarea', { id: 'g-desc', name: 'description', rows: 5, maxlength: 1500, placeholder: t('grow.descHint') });
  const num = (id, label, ph, required = false) => field({ label: required ? label : `${label} (${t('grow.optional')})`, name: id, type: 'number', required, attrs: { min: 0, step: 'any', inputmode: 'numeric', placeholder: t('grow.eg', { v: ph }) } });
  const rev = num('revenue', t('grow.rev'), '1,700', true), exp = num('expenses', t('grow.exp'), '1,200', true), cust = num('customers', t('grow.cust'), '40'), team = num('team', t('grow.team'), '3');
  const detailField = (name, label, ph) => field({ label, name, type: 'number', attrs: { min: 0, step: 'any', inputmode: 'decimal', placeholder: t('grow.eg', { v: ph }) } });
  const DETAIL_PH = { raw: '700', wages: '300', rent: '150', transport: '50', other: '0' };
  const detailNote = h('p', { class: 'hint gf-dnote', 'aria-live': 'polite' });
  const details = h('details', { class: 'gf-details' },
    h('summary', {}, icon('rupee', { size: 18 }), h('span', { text: t('grow.details') })),
    h('p', { class: 'hint', text: t('grow.detailsHint') }),
    h('div', { class: 'gf-dgrid' },
      detailField('price', t('grow.price'), '15'), detailField('items', t('grow.items'), '100'),
      COST_KEYS.map((k) => detailField(`cost_${k}`, t(`grow.c.${k}`), DETAIL_PH[k]))),
    detailNote);
  const err = h('p', { class: 'field-error', id: 'g-err', role: 'alert' });
  const runBtn = h('button', { type: 'submit', class: 'btn btn-primary btn-lg btn-block btn-glow grow-run' }, icon('spark', { size: 22 }), h('span', { class: 'run-label', text: t('grow.run') }));
  desc.required = true;
  // shows how one day's figures become the month the forecast uses
  const math = h('div', { class: 'gf-math hint' });
  const paintMath = () => mount(math, h('p', { text: t('grow.dailyHint') }), ['revenue', 'expenses'].map((k) => { const d = val(k); return d > 0 && h('p', {}, h('b', { text: `${t(k === 'revenue' ? 'grow.rev' : 'grow.exp')}: ` }), t('grow.math', { day: formatINR(d, { paise: true }), month: formatINR(perMonth(d)) })); }));
  const count = h('p', { class: 'hint', id: 'g-count' });
  const updateCount = () => { count.textContent = `${desc.value.length} / 1500`; };
  desc.setAttribute('aria-describedby', 'g-count');
  const addBtn = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('plus', { size: 18 }), t('grow.add'));
  const retry = h('button', { type: 'button', class: 'btn btn-quiet', hidden: true, text: t('grow.retry') });
  const draftKey = () => `bm.draft2.${selected?.id || 'new'}`;   // drafts hold one day's figures; older monthly drafts are not read
  const clearInvalid = () => { err.textContent = ''; retry.hidden = true; form.querySelectorAll('[aria-invalid]').forEach((c) => { c.removeAttribute('aria-invalid'); c === desc ? c.setAttribute('aria-describedby', 'g-count') : c.removeAttribute('aria-describedby'); }); };
  const invalid = (c, msg) => { err.textContent = msg; c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', c === desc ? 'g-count g-err' : 'g-err'); c.focus(); };
  const form = h('form', { class: 'panel grow-form form', novalidate: true },
    h('div', { class: 'gf-intro' },
      h('p', { class: 'grow-k grad-text' }, icon('bars', { size: 22 }), t('grow.k')), h('h2', { text: t('grow.title') }), h('p', { class: 'hint', text: t('grow.sub') }),
      h('div', { class: 'field gf-pick' }, h('label', { for: 'g-proj', text: t('grow.project') + ' *' }), h('div', { class: 'gf-pick-row' }, select, addBtn)),
      fillBar()),
    h('div', { class: 'gf-desc field' }, h('label', { for: 'g-desc', text: t('grow.desc') + ' *' }), desc, h('div', { class: 'gf-desc-foot' }, count, dictateButton(desc))),
    h('div', { class: 'gf-act' }, h('p', { class: 'gf-span' }, icon('calendar', { size: 16 }), t('grow.forecast')), h('div', { class: 'gf-nums' }, rev, exp, cust, team), details, math, err, retry, runBtn));
  const val = (name) => { const v = form.elements[name]?.value; return v === '' || v === undefined ? null : Number(v); };
  const setVal = (name, v) => { if (form.elements[name]) form.elements[name].value = v ?? ''; };
  const DETAIL_NAMES = ['price', 'items', ...COST_KEYS.map((k) => `cost_${k}`)];
  /** The details as saved with a report, or null when none were given. */
  function readDetails() {
    const costs = {};
    COST_KEYS.forEach((k) => { const v = val(`cost_${k}`); if (v > 0) costs[k] = v; });
    const price = val('price'), items = val('items');
    if (!Object.keys(costs).length && !(price > 0) && !(items > 0)) return null;
    return { costs, price: price > 0 ? price : null, items: items > 0 ? items : null };
  }
  function writeDetails(d) {
    setVal('price', d?.price); setVal('items', d?.items);
    COST_KEYS.forEach((k) => setVal(`cost_${k}`, d?.costs?.[k]));
    if (d) details.open = true;
  }
  /** Details add up into the day's costs, and price x items into the day's sales. */
  function applyDetails() {
    const d = readDetails(), lines = [];
    const sum = d ? Object.values(d.costs).reduce((a, x) => a + x, 0) : 0;
    if (sum > 0) { setVal('expenses', Math.round(sum * 100) / 100); lines.push(t('grow.summed', { amount: formatINR(sum, { paise: true }) })); }
    if (d?.price && d?.items) { const s = Math.round(d.price * d.items * 100) / 100; setVal('revenue', s); lines.push(t('grow.salesCalc', { price: formatINR(d.price, { paise: true }), n: d.items, amount: formatINR(s, { paise: true }) })); }
    detailNote.textContent = lines.join(' ');
  }

  function fillSelect() {
    mount(select, h('option', { value: '', text: t('grow.pickProject'), selected: !selected }),
      projects.map((p) => h('option', { value: p.id, text: p.name, selected: selected?.id === p.id })));
  }
  function prefill() {
    const saved = selected ? loadGrowth(selected.id) : null;
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(draftKey())); } catch { /* storage blocked */ }
    const s = saved?.inputs;
    const g = draft ? { inputs: draft } : s && { inputs: { ...s, revenue: perDay(s.revenue, 2), expenses: perDay(s.expenses, 2), customers: perDay(s.customers, 1) } };
    dirty = !!draft; clearInvalid();
    desc.value = g?.inputs?.description ?? selected?.description ?? '';
    setVal('revenue', g?.inputs?.revenue); setVal('expenses', g?.inputs?.expenses); setVal('customers', g?.inputs?.customers); setVal('team', g?.inputs?.team);
    details.open = false; writeDetails(g?.inputs?.details || null); detailNote.textContent = '';
    runBtn.querySelector('.run-label').textContent = saved ? t('grow.rerun') : t('grow.run');
    updateCount(); paintMath();
  }
  // dictation must also fire "input" for its text to be drafted
  form.addEventListener('input', (e) => {
    if (e.target === select) return;
    if (DETAIL_NAMES.includes(e.target.name)) applyDetails();
    dirty = true; clearInvalid(); updateCount(); paintMath();
    try { localStorage.setItem(draftKey(), JSON.stringify({ description: desc.value, revenue: form.elements.revenue.value, expenses: form.elements.expenses.value, customers: form.elements.customers.value, team: form.elements.team.value, details: readDetails() })); } catch { /* storage blocked */ }
  });
  const warn = (e) => { if (dirty && desc.value.trim()) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', warn);
  cleanups.push(() => window.removeEventListener('beforeunload', warn));
  addBtn.addEventListener('click', () => openProjectForm({ defaults: { description: getSavedIdea() }, onSaved: (saved) => { projects = [saved, ...projects]; selected = saved; fillSelect(); prefill(); renderKpis(); showResult(); refreshMap(); } }));
  select.addEventListener('change', () => {
    selected = projects.find((p) => p.id === select.value) || null;
    prefill(); renderKpis(); showResult(); refreshMap();
  });
  retry.addEventListener('click', () => form.requestSubmit());

  /* ---------------- Growth studio: result ---------------- */
  const resultHost = h('section', { class: 'grow-result', 'aria-live': 'polite', 'aria-label': t('grow.k') });
  const emptyResult = () => h('div', { class: 'grow-state grow-empty' },
    h('div', { class: 'ge-head' }, h('span', { class: 'round-ic is-green' }, icon('bars', { size: 28 })), h('div', {}, h('h3', { text: t('grow.empty.t') }), h('p', { text: t('grow.empty.x') }))),
    h('div', { class: 'ge-mid' }, icon('bars', { size: 46 }), h('p', { text: t('grow.runCta') })));
  const loadingResult = () => h('div', { class: 'grow-state', role: 'status' }, h('div', { class: 'orbit' }, brandMark(50)), h('h3', { text: t('grow.running') }), h('p', { text: t('grow.runHint') }));

  let resultCleanups = [];
  const dropResult = () => { resultCleanups.forEach((c) => c?.()); resultCleanups = []; };
  cleanups.push(() => dropResult());
  function showResult() {
    const g = selected ? loadGrowth(selected.id) : null;
    dropResult();
    mount(resultHost, g ? growthView(g, { projectId: selected.id, cleanups: resultCleanups }) : emptyResult());
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!busy) clearInvalid();
    if (busy) return;
    if (!selected) { invalid(select, t('grow.needProject')); return; }
    const description = desc.value.trim();
    if (description.length < 20) { invalid(desc, t('grow.needDesc')); return; }
    const revenue = val('revenue'), expenses = val('expenses');
    if (revenue === null || expenses === null || revenue < 0 || expenses < 0 || Number.isNaN(revenue) || Number.isNaN(expenses)) { invalid(form.elements[revenue === null || !(revenue >= 0) ? 'revenue' : 'expenses'], t('grow.needNums')); return; }
    busy = true; runBtn.setAttribute('aria-busy', 'true');
    mount(resultHost, loadingResult());
    resultHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      await runGrowth({ project: selected, description, revenue: perMonth(revenue), expenses: perMonth(expenses), customers: perMonth(val('customers')), team: val('team'), details: readDetails() });
      if (dead) return;
      try { localStorage.removeItem(draftKey()); } catch { /* ignore */ }
      renderKpis(); showResult(); prefill();
      // the heading sits inside the polite live region, so it is announced
      const head = resultHost.querySelector('h3'); if (head) { head.tabIndex = -1; head.focus(); }
    } catch (ex) {
      if (dead) return;
      err.textContent = errorText(ex); retry.hidden = false; showResult();
    } finally { busy = false; runBtn.removeAttribute('aria-busy'); }
  });

  /* ---------------- recent projects ---------------- */
  function renderRecent() {
    const top = [...projects].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 2);
    mount(recentHost, h('div', { class: 'sec-head' }, h('h2', { text: t('dash.recent') }), top.length > 0 && h('a', { href: '#/projects' }, t('dash.all'), icon('arrow', { size: 18, flip: true }))), top.length ? h('div', {},
      h('ul', { class: 'mini-list' }, top.map((p) => h('li', {}, h('a', { href: `#/projects/${encodeURIComponent(p.id)}` }, h('span', { class: 'mini-ic' }, icon('folder', { size: 22 })), h('span', { class: 'mini-t' }, h('strong', { text: p.name }), h('small', { text: [enumLabel('category', p.category), p.location].filter(Boolean).join(' · ') })), icon('right', { size: 18, flip: true })))))) : h('p', { class: 'hint', text: t('dash.noProjects') }));
  }

  /* ---------------- quick tools ---------------- */
  const tool = (href, ic, label) => h('a', { class: 'quick-tile', href }, h('span', { class: 'qi' }, icon(ic, { size: 22 })), h('span', { text: label }));
  const quick = h('section', { class: 'panel' }, h('div', { class: 'sec-head' }, h('h2', { text: t('dash.quick') })),
    h('div', { class: 'quick-grid' }, tool('#/analysis', 'bars', t('ana.nav')), tool('#/radar', 'radar', t('rad.t')), tool('#/tools/suppliers', 'tag', t('nav.prices')), tool('#/tools/schemes', 'bank', t('nav.loans')), tool('#/tools/legal', 'doc', t('nav.legal'))));

  const mapPanel = createMapPanel({ getIdea: () => [selected?.name, selected?.description, desc.value, getSavedIdea()].filter(Boolean).join(' '), getPlace: () => selected?.location || '', getProjectId: () => selected?.id });
  const mapCard = dressMap(mapPanel.el, (open) => growHost.classList.toggle('map-open', open));
  const refreshMap = () => { const done = mapPanel.refresh(); mapCard.paint(); return done; };
  cleanups.push(mapPanel.destroy, mapCard.destroy);
  const el = h('div', { class: 'page' },
    h('div', { class: 'dash-head page-head' }, h('div', {}, h('h1', { id: 'page-title', tabindex: '-1' }, first ? t('dash.hello', { name: first }) : t('dash.hello2'), h('span', { class: 'hi-hand', 'aria-hidden': 'true', text: ' \u{1F44B}' })), h('p', { class: 'lead', text: t('dash.sub') })),
      h('button', { type: 'button', class: 'cta-pill', onclick: () => { desc.focus({ preventScroll: true }); form.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } }, icon('bars', { size: 24 }), t('dash.together'), icon('arrow', { size: 18, flip: true }))),
    kpiHost, growHost, resultHost, h('div', { class: 'dash-foot' }, recentHost, quick));

  mount(growHost, form, mapPanel.el);
  mount(resultHost, skeleton(5));
  renderKpis();

  (async () => {
    try {
      const r = await api.listProjects(false);
      if (dead) return;
      projects = Array.isArray(r) ? r : r?.content || [];
      state.cache.projects = projects; projects.forEach((p) => state.cache.projectById.set(p.id, p)); loaded = true;
      const last = ctx.query.get('project') || lastProjectId();
      selected = projects.find((p) => p.id === last) || projects[0] || null;
      fillSelect(); prefill(); renderKpis(); renderRecent(); showResult(); refreshMap();
    } catch (e) {
      if (dead) return;
      fillSelect(); renderRecent(); mount(resultHost, notice('warn', errorText(e)));
    }
  })();

  return { el, title: t('nav.dashboard'), cleanup() { dead = true; cleanups.forEach((c) => c?.()); } };
}

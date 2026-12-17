// Main dashboard: KPIs, quick tools, and the Growth Studio (describe business → Gemini forecast graph).
import { h, icon, field, notice, errorText, formatDate, formatINR, mount, skeleton, richText, enumLabel, prefersReducedMotion } from '../ui.js';
import { t } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';
import { lineChart, gauge, areaBars, onVisible, inrCompact } from '../charts.js';
import { loadGrowth, runGrowth, liftPercent, lastProjectId } from '../growth.js';
import { openProjectForm } from './projects.js';
import { getSavedIdea } from './welcome.js';
import { createMapPanel } from '../map.js';
import { dictateButton } from '../voice.js';
import { fillBar } from '../voice-fill.js';
import { waveArt, brandMark } from '../art.js';
import { dressMap } from '../mapcard.js';

const AREAS = ['marketing', 'operations', 'finance', 'customers', 'product'];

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
  const rev = num('revenue', t('grow.rev'), '50,000', true), exp = num('expenses', t('grow.exp'), '35,000', true), cust = num('customers', t('grow.cust'), '120'), team = num('team', t('grow.team'), '3');
  const err = h('p', { class: 'field-error', id: 'g-err', role: 'alert' });
  const runBtn = h('button', { type: 'submit', class: 'btn btn-primary btn-lg btn-block btn-glow grow-run' }, icon('spark', { size: 22 }), h('span', { class: 'run-label', text: t('grow.run') }));
  desc.required = true;
  const count = h('p', { class: 'hint', id: 'g-count' });
  const updateCount = () => { count.textContent = `${desc.value.length} / 1500`; };
  desc.setAttribute('aria-describedby', 'g-count');
  const addBtn = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('plus', { size: 18 }), t('grow.add'));
  const retry = h('button', { type: 'button', class: 'btn btn-quiet', hidden: true, text: t('grow.retry') });
  const draftKey = () => `bm.draft.${selected?.id || 'new'}`;
  const clearInvalid = () => { err.textContent = ''; retry.hidden = true; form.querySelectorAll('[aria-invalid]').forEach((c) => { c.removeAttribute('aria-invalid'); c === desc ? c.setAttribute('aria-describedby', 'g-count') : c.removeAttribute('aria-describedby'); }); };
  const invalid = (c, msg) => { err.textContent = msg; c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', c === desc ? 'g-count g-err' : 'g-err'); c.focus(); };
  const form = h('form', { class: 'panel grow-form form', novalidate: true },
    h('div', { class: 'gf-intro' },
      h('p', { class: 'grow-k grad-text' }, icon('bars', { size: 22 }), t('grow.k')), h('h2', { text: t('grow.title') }), h('p', { class: 'hint', text: t('grow.sub') }),
      h('div', { class: 'field gf-pick' }, h('label', { for: 'g-proj', text: t('grow.project') + ' *' }), h('div', { class: 'gf-pick-row' }, select, addBtn)),
      fillBar()),
    h('div', { class: 'gf-desc field' }, h('label', { for: 'g-desc', text: t('grow.desc') + ' *' }), desc, h('div', { class: 'gf-desc-foot' }, count, dictateButton(desc))),
    h('div', { class: 'gf-act' }, h('p', { class: 'gf-span' }, icon('calendar', { size: 16 }), t('grow.forecast')), h('div', { class: 'gf-nums' }, rev, exp, cust, team), err, retry, runBtn));
  const val = (name) => { const v = form.elements[name]?.value; return v === '' || v === undefined ? null : Number(v); };
  const setVal = (name, v) => { if (form.elements[name]) form.elements[name].value = v ?? ''; };

  function fillSelect() {
    mount(select, h('option', { value: '', text: t('grow.pickProject'), selected: !selected }),
      projects.map((p) => h('option', { value: p.id, text: p.name, selected: selected?.id === p.id })));
  }
  function prefill() {
    const saved = selected ? loadGrowth(selected.id) : null;
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(draftKey())); } catch { /* storage blocked */ }
    const g = draft ? { inputs: draft } : saved;
    dirty = !!draft; clearInvalid();
    desc.value = g?.inputs?.description ?? selected?.description ?? '';
    setVal('revenue', g?.inputs?.revenue); setVal('expenses', g?.inputs?.expenses); setVal('customers', g?.inputs?.customers); setVal('team', g?.inputs?.team);
    runBtn.querySelector('.run-label').textContent = saved ? t('grow.rerun') : t('grow.run');
    updateCount();
  }
  // dictation must also fire "input" for its text to be drafted
  form.addEventListener('input', (e) => {
    if (e.target === select) return;
    dirty = true; clearInvalid(); updateCount();
    try { localStorage.setItem(draftKey(), JSON.stringify({ description: desc.value, revenue: form.elements.revenue.value, expenses: form.elements.expenses.value, customers: form.elements.customers.value, team: form.elements.team.value })); } catch { /* storage blocked */ }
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

  function renderResult(data) {
    const r = data.result, local = data.source !== 'GEMINI';
    const labels = [t('grow.now'), ...r.baseline.map((_, i) => t('grow.m', { n: i + 1 }))];
    const tipLabels = [t('grow.now'), ...r.baseline.map((_, i) => t('grow.month', { n: i + 1 }))];
    const start = data.inputs.revenue ?? r.baseline[0];
    const chart = lineChart({ labels, tipLabels, base: [start, ...r.baseline], better: [start, ...r.improved], baseName: t('grow.base'), betterName: t('grow.better'), ariaLabel: t('grow.chartLabel'), caption: t('grow.tableCaption'), width: 960, height: 580 });
    cleanups.push(chart.destroy);
    const g = gauge(r.healthScore, { label: t('grow.health'), outOf: t('grow.of100') });
    cleanups.push(g.destroy);
    const areaItems = AREAS.filter((k) => r.areas[k] !== undefined).map((k) => ({ label: t(`grow.area.${k}`), value: r.areas[k] }));
    const bars = areaItems.length ? areaBars(areaItems) : null;
    if (bars) cleanups.push(bars.destroy);
    const extraM6 = Math.max(0, Math.round(r.improved[5] - r.baseline[5]));
    return h('div', { class: 'res' },
      local && notice('warn', t('grow.localNote')),
      h('div', { class: 'res-grid' },
        h('section', { class: 'res-card res-chart', 'aria-label': t('grow.forecast') },
          h('div', { class: 'row-between' }, h('h3', { text: t('grow.forecast') }), h('span', { class: 'chip', text: t('grow.estimate') }), h('span', { class: 'lift-badge' }, icon('trend', { size: 16 }), t('grow.lift', { n: liftPercent(r) }))),
          h('div', { class: 'chart-summary' },
            h('div', { class: 'chart-stat' }, h('span', { text: t('grow.today') }), h('strong', { text: formatINR(start) })),
            h('div', { class: 'chart-stat' }, h('span', { text: t('grow.month6Base') }), h('strong', { text: formatINR(r.baseline[5]) })),
            h('div', { class: 'chart-stat is-up' }, h('span', { text: t('grow.month6Better') }), h('strong', { text: formatINR(r.improved[5]) }), extraM6 > 0 && h('span', { text: t('grow.extraMonthly', { amount: formatINR(extraM6) }) }))),
          chart,
          h('div', { class: 'legend-row' }, h('span', {}, h('i', { class: 'lg-up' }), t('grow.better')), h('span', {}, h('i', { class: 'lg-base' }), t('grow.base')))),
        h('section', { class: 'res-card res-side', 'aria-label': t('grow.health') },
          h('span', { class: `src-badge ${local ? '' : 'ai'}` }, icon(local ? 'info' : 'spark', { size: 14 }), local ? t('grow.byLocal') : t('grow.byGemini'), ` · ${t('grow.updated', { date: formatDate(data.at) })}`),
          g, h('h3', { class: 'res-h', text: t('grow.health') }),
          r.summary && h('p', { class: 'summary-text' }, richText(r.summary)),
          bars && h('div', { class: 'res-bars' }, h('h3', { text: t('grow.areas') }), bars),
          h('div', { class: 'res-sug' }, h('h3', {}, icon('spark', { size: 18 }), t('grow.sug')),
            h('ul', {}, r.actions.slice(0, 3).map((a) => h('li', {}, h('span', {}, h('b', { text: a.title }), a.detail && h('small', {}, richText(a.detail))), h('span', { class: `chip imp-${a.impact}`, text: t(`grow.impact.${a.impact}`) }))),
              ['grow.sug.tip1', 'grow.sug.tip2'].slice(0, Math.max(0, 3 - r.actions.length)).map((k) => h('li', { class: 'is-tip' }, h('span', { text: t(k) })))))),
        h('section', { class: 'res-card res-actions', 'aria-label': t('grow.actions') }, h('h3', { text: t('grow.actions') }),
          h('ol', { class: 'action-list' }, r.actions.map((a) => h('li', { class: 'action' },
            h('h4', { text: a.title }), a.detail && h('p', {}, richText(a.detail)),
            h('div', { class: 'chips' }, h('span', { class: `chip imp-${a.impact}`, text: t(`grow.impact.${a.impact}`) }), h('span', { class: 'chip chip-stage', text: t('grow.effort', { e: enumLabel('effort', a.effort) || a.effort.toLowerCase() }) })))))),
        r.risks.length > 0 && h('section', { class: 'res-card res-risks', 'aria-label': t('grow.risks') }, h('h3', { text: t('grow.risks') }), h('ul', { class: 'risk-list' }, r.risks.map((x) => h('li', { text: x }))))),
      h('div', { class: 'result-foot' },
        selected && h('a', { class: 'btn btn-quiet', href: `#/projects/${encodeURIComponent(selected.id)}?tab=mentor` }, icon('brain', { size: 20 }), t('grow.askMentor')),
        h('p', { class: 'hint', style: 'margin:0', text: t('grow.saveNote') })));
  }
  function showResult() {
    const g = selected ? loadGrowth(selected.id) : null;
    mount(resultHost, g ? renderResult(g) : emptyResult());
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
      await runGrowth({ project: selected, description, revenue, expenses, customers: val('customers'), team: val('team') });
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
    h('div', { class: 'quick-grid' }, tool('#/projects', 'folder', t('nav.projects')), tool('#/tools/suppliers', 'tag', t('nav.prices')), tool('#/tools/schemes', 'bank', t('nav.loans')), tool('#/tools/legal', 'doc', t('nav.legal'))));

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

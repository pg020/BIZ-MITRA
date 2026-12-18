// AI blueprint of one project: steps, tools and estimated costs. All text comes from the server's own JSON, shown as text only.
import { h, icon, mount, skeleton, emptyState, errorState, errorText, notice, statusLine, confirmDialog, toast, formatINR, formatDateTime } from '../../ui.js';
import { t } from '../../i18n.js';
import { api } from '../../api.js';
import { iconTitle } from '../../deco.js';

const range = (a, b) => (a === b ? formatINR(a) : `${formatINR(a)} – ${formatINR(b)}`);

export function createBlueprintPanel(store, { auto = false } = {}) {
  const pid = store.project.id;
  const el = h('section', { class: 'bp' });
  const host = h('div', { 'aria-live': 'polite' });
  el.append(host);
  let data = null, loaded = false, busy = false, dead = false;

  const makeBtn = (label, ic) => h('button', { type: 'button', class: 'btn btn-primary', 'data-voice': 'ok', onclick: () => make() }, icon(ic, { size: 20 }), label);
  const empty = () => emptyState({ iconName: 'layers', title: t('bp.empty'), text: t('bp.sub'), action: makeBtn(t('bp.make'), 'spark') });
  const working = () => h('div', { class: 'bp-wait', role: 'status' }, h('span', { class: 'spinner big', 'aria-hidden': 'true' }), h('h2', { text: t('bp.making') }), h('p', { class: 'hint', text: t('grow.runHint') }), skeleton(4));

  async function make({ ask = true } = {}) {
    if (busy) return;
    if (data && ask && !await confirmDialog({ title: t('bp.againQ'), message: t('bp.againX'), confirmText: t('bp.again') })) return;
    busy = true; mount(host, working());
    try { data = await api.makeBlueprint(pid); if (!dead) render(); }
    catch (e) {
      if (dead) return;
      if (data) { render(); toast(errorText(e), { type: 'error' }); } else mount(host, errorState(e, () => make()));
    } finally { busy = false; }
  }
  async function load() {
    mount(host, skeleton(5));
    try { data = await api.getBlueprint(pid); loaded = true; if (!dead) render(); }
    catch (e) {
      if (dead) return;
      if (e.status === 404) { loaded = true; if (auto) { auto = false; make({ ask: false }); } else mount(host, empty()); }
      else mount(host, errorState(e, load));
    }
  }

  const block = (ic, title, body, cls = '') => (body ? h('section', { class: `panel bp-box ${cls}`.trim() }, iconTitle('h3', ic, title), body) : null);
  const list = (a) => (a?.length ? h('ul', { class: 'bp-list' }, a.map((x) => h('li', { text: x }))) : null);
  const items = (a) => (a?.length ? h('ul', { class: 'bp-items' }, a.map((x) => h('li', {}, h('strong', { text: x.name }), x.detail && h('span', { text: x.detail })))) : null);

  function costs(c) {
    const part = (kind, title, min, max) => {
      const rows = c.costs.filter((x) => x.kind === kind);
      return rows.length ? h('div', { class: 'bp-cost' }, h('h4', { text: title }),
        h('ul', {}, rows.map((x) => h('li', {}, h('span', {}, h('b', { text: x.name }), x.note && h('small', { text: x.note })), h('span', { class: 'bp-amt', text: range(x.min, x.max) })))),
        h('p', { class: 'bp-sum' }, h('span', { text: t('bp.total') }), h('strong', { text: range(min, max) }))) : null;
    };
    return h('div', {}, h('div', { class: 'bp-costs' }, part('ONE_TIME', t('bp.once'), c.totals.setupMin, c.totals.setupMax), part('DAILY', t('bp.daily'), c.totals.dailyMin, c.totals.dailyMax)),
      h('p', { class: 'hint bp-note' }, icon('info', { size: 18 }), h('span', { text: t('bp.note') })));
  }
  function taskButton(c) {
    const st = statusLine();
    let left = c.roadmap.flatMap((p) => p.steps.map((s) => ({ title: s.slice(0, 200), description: [p.name, p.when].filter(Boolean).join(' · ') })));
    const total = left.length;
    const b = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('clipboard', { size: 20 }), t('bp.toTasks'));
    b.addEventListener('click', async () => {
      b.disabled = true; st.set('saving', t('common.saving'));
      try {
        const have = new Set((await store.loadTasks(true)).map((x) => x.title));   // pressing twice adds nothing twice
        while (left.length) { if (!have.has(left[0].title)) await api.createTask(pid, left[0]); left = left.slice(1); }
        st.set('saved', t('bp.added', { n: total }));
      } catch (e) { b.disabled = false; st.set('error', `${t('bp.some', { n: total - left.length, total })} ${errorText(e)}`); }
      store.loadTasks(true).catch(() => { /* the Tasks tab loads them again itself */ });
    });
    return h('div', { class: 'actions' }, b, st.el);
  }
  function render() {
    const c = data.content, p = store.project;
    const old = p.updatedAt && new Date(p.updatedAt) - new Date(data.updatedAt) > 5000;
    mount(host,
      h('div', { class: 'row-between bp-head' }, h('div', {}, h('h2', { text: t('tab.blueprint') }), h('p', { class: 'hint', text: t('grow.updated', { date: formatDateTime(data.updatedAt) }) })),
        h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => make() }, icon('refresh', { size: 20 }), t('bp.again'))),
      old && notice('info', t('bp.old')),
      h('div', { class: 'bp-grid', lang: data.language },
        h('section', { class: 'panel bp-box bp-over' }, h('p', { text: c.overview })),
        block('target', t('bp.goals'), list(c.objectives)),
        block('tag', t('bp.offer'), items(c.features)),
        block('map', t('bp.steps'), h('div', {}, h('ol', { class: 'bp-road' }, c.roadmap.map((x) => h('li', {}, h('h4', { text: x.name }), x.when && h('small', { text: x.when }), list(x.steps)))), taskButton(c)), 'bp-wide'),
        block('rupee', t('bp.costs'), costs(c), 'bp-wide'),
        block('box', t('bp.tools'), items(c.tools)),
        block('users', t('bp.people'), items(c.resources)),
        block('bulb', t('bp.better'), list(c.improvements)),
        block('trend', t('bp.later'), list(c.future))));
  }
  return {
    el,
    onShow() { if (!loaded && !busy) load(); },
    destroy() { dead = true; },
  };
}

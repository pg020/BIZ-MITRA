// Profile → Your data: progress per project, then a plain list of what is kept and where.
import { h, icon, mount, skeleton, errorState, errorText, notice, enumLabel, emptyState } from '../ui.js';
import { t } from '../i18n.js';
import { api } from '../api.js';
import { loadGrowth, liftPercent } from '../growth.js';
import { iconTitle } from '../deco.js';

const arr = (r, k) => (Array.isArray(r) ? r : r?.content || r?.[k] || []);
async function details(p) {
  const [plan, tasks, chat] = await Promise.all([
    api.getPlan(p.id).then(() => true, (e) => { if (e.status === 404 || e.code === 'PLAN_NOT_FOUND') return false; throw e; }),
    api.listTasks(p.id).then((r) => arr(r, 'tasks')),
    api.chatHistory(p.id).then((r) => arr(r, 'messages')),
  ]);
  return { plan, total: tasks.length, done: tasks.filter((x) => x.status === 'DONE').length, chats: chat.length };
}

export function createDataPanel() {
  const box = h('div', {});
  let started = false;

  const row = (p, d) => {
    const g = loadGrowth(p.id)?.result, pct = d?.total ? Math.round((d.done / d.total) * 100) : 0;
    const fact = (ic, text) => h('li', {}, icon(ic, { size: 18 }), h('span', { text }));
    return h('li', { class: 'dat-row' },
      h('div', { class: 'dat-top' }, h('a', { href: `#/projects/${encodeURIComponent(p.id)}`, text: p.name }), h('span', { class: 'chip', text: p.archived ? t('projects.archivedBadge') : enumLabel('stage', p.stage).split(' (')[0] })),
      d && h('div', { class: 'dat-prog' }, h('span', { text: `${t('dat.tasksDone')}: ${t('dat.of', { done: d.done, total: d.total })}` }),
        h('div', { class: 'dat-bar', role: 'img', 'aria-label': `${pct}%` }, h('i', { style: `width:${pct}%` }))),
      h('ul', { class: 'dat-facts' },
        d && fact('doc', t(d.plan ? 'dat.planYes' : 'dat.planNo')),
        d && fact('chat', `${t('dat.chats')}: ${d.chats}`),
        fact('target', `${t('grow.health')}: ${g ? `${g.healthScore}/100` : t('dash.k.none')}`),
        g && fact('trend', t('grow.lift', { n: liftPercent(g) }))));
  };

  async function load() {
    mount(box, skeleton(4));
    let list;
    try { list = arr(await api.listProjects()); } catch (e) { mount(box, errorState(e, load)); return; }
    if (!list.length) { mount(box, emptyState({ iconName: 'folder', title: t('projects.emptyTitle'), action: h('a', { class: 'btn btn-primary', href: '#/projects?new=1', text: t('projects.firstProject') }) })); return; }
    const info = []; let failed = null;
    // a few projects at a time, so a long list does not flood the server
    for (let i = 0; i < list.length; i += 4) info.push(...await Promise.all(list.slice(i, i + 4).map((p) => details(p).catch((e) => { failed = e; return null; }))));
    const sum = (k) => (failed ? '—' : info.reduce((n, d) => n + Number(d[k]), 0));
    const stat = (n, label) => h('div', { class: 'dat-stat' }, h('strong', { text: String(n) }), h('span', { text: label }));
    mount(box,
      failed && notice('warn', errorText(failed)),
      h('div', { class: 'dat-stats' }, stat(list.length, t('nav.projects')), stat(sum('plan'), t('dat.plans')), stat(failed ? '—' : t('dat.of', { done: sum('done'), total: sum('total') }), t('dat.tasksDone')), stat(sum('chats'), t('dat.chats'))),
      h('ul', { class: 'dat-list' }, list.map((p, i) => row(p, info[i]))),
      h('p', { class: 'hint', text: t('dat.local') }));
  }

  const kept = (title, ic, keys) => h('div', { class: 'dat-kept' }, h('h3', {}, icon(ic, { size: 20 }), title), h('ul', { class: 'plain-list' }, keys.map((k) => h('li', { text: t(k) }))));
  const el = h('div', { class: 'pf-panel' },
    h('section', { class: 'panel' }, iconTitle('h2', 'trend', t('dat.progress')), box),
    h('section', { class: 'panel' }, iconTitle('h2', 'database', t('dat.saved')),
      h('div', { class: 'dat-cols' }, kept(t('dat.inAccount'), 'user', ['dat.s1', 'dat.s2', 'dat.s3']), kept(t('dat.onDevice'), 'phone', ['dat.d1', 'dat.d2']), kept(t('dat.never'), 'lock', ['profile.data2', 'profile.data3']))));
  return { el, onShow() { if (!started) { started = true; load(); } } };
}

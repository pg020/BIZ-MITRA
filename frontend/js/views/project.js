// Project detail shell: header + tabs (Mentor, Plan, Tasks, Slides). Panels are built lazily and
// stay mounted, so unsaved plan edits survive a tab switch. Tab lives in the URL (?tab=plan).
import { h, icon, chip, enumLabel, formatINR, errorState, emptyState, skeleton, mount } from '../ui.js';
import { t, langMeta } from '../i18n.js';
import { state, replaceHash } from '../state.js';
import { api } from '../api.js';
import { projectMeta, openProjectForm } from './projects.js';
import { createMentorPanel } from './project/mentor.js';
import { createBlueprintPanel } from './project/blueprint.js';
import { createPlanPanel } from './project/plan.js';
import { createTasksPanel } from './project/tasks.js';
import { createSlidesPanel } from './project/slides.js';

const TABS = ['mentor', 'blueprint', 'plan', 'tasks', 'slides'];

/** Shared per-project data so Tasks and Slides always agree. */
function createStore(project) {
  const listeners = new Set();
  const store = {
    project,
    plan: undefined, tasks: undefined, // undefined = not loaded; plan null = none exists
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit(what) { listeners.forEach((fn) => fn(what)); },
    async loadPlan(force) {
      if (store.plan !== undefined && !force) return store.plan;
      try { store.plan = await api.getPlan(project.id); }
      catch (e) { if (e.status === 404 || e.code === 'PLAN_NOT_FOUND') store.plan = null; else throw e; }
      store.emit('plan'); return store.plan;
    },
    setPlan(plan) { store.plan = plan; store.emit('plan'); },
    async loadTasks(force) {
      if (store.tasks !== undefined && !force) return store.tasks;
      const r = await api.listTasks(project.id);
      store.tasks = Array.isArray(r) ? r : (r?.content || r?.tasks || []);
      store.emit('tasks'); return store.tasks;
    },
    setTasks(tasks) { store.tasks = tasks; store.emit('tasks'); },
  };
  return store;
}

export default function projectView(ctx) {
  const id = ctx.params.id;
  let tab = TABS.includes(ctx.query.get('tab')) ? ctx.query.get('tab') : 'mentor';
  const root = h('div', { class: 'page page-project' });
  const isNew = ctx.query.get('new') === '1';   // just created: make the first blueprint without asking
  const panels = {};
  let store = null;
  let dead = false;

  const title = h('h1', { id: 'page-title', tabindex: '-1', text: state.cache.projectById.get(id)?.name || t('common.loading') });
  const head = h('div', { class: 'project-head' });
  const body = h('div', { class: 'project-body' });
  mount(root, h('a', { class: 'back-link', href: '#/projects' }, icon('left', { size: 20, flip: true }), t('project.back')), head, body);

  function renderHead(p) {
    title.textContent = p.name;
    document.title = `${p.name} · BIZ MITRA`;
    mount(head,
      h('div', { class: 'page-head' }, title,
        h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => openProjectForm({ project: store.project, onSaved: (saved) => { store.project = saved; Object.assign(p, saved); renderHead(saved); store.emit('project'); } }) }, icon('edit', { size: 20 }), t('common.edit'))),
      projectMeta(p),
      h('p', { class: 'hint', text: `${t('project.language')}: ${langMeta(p.projectLanguage).name}${p.location ? ` · ${p.location}` : ''}` }),
      p.archived && chip(t('projects.archivedBadge'), 'chip-warn'));
  }

  function buildTabs() {
    const tablist = h('div', { class: 'tabs tabs-4 tabs-5', role: 'tablist', 'aria-label': t('project.sections') });
    const els = {};
    const show = (name, { focus = false, init = false } = {}) => {
      const prev = tab;
      tab = name;
      TABS.forEach((n) => {
        els[n].setAttribute('aria-selected', String(n === name)); els[n].tabIndex = n === name ? 0 : -1;
        if (panels[n]?.el) panels[n].el.hidden = n !== name;
      });
      if (!panels[name]) panels[name] = makePanel(name);
      // visible panel first: the voice assistant acts on the first form or Send button it finds
      if (panelHost.firstChild !== panels[name].el) panelHost.prepend(panels[name].el);
      panels[name].el.hidden = false;
      if (prev !== name) panels[prev]?.onHide?.();
      panels[name].onShow?.();
      if (!init) replaceHash(`#/projects/${encodeURIComponent(id)}?tab=${name}`);
      if (focus) els[name].focus();
      if (!init && prev !== name) window.dispatchEvent(new CustomEvent('bm:tab', { detail: name }));
    };
    TABS.forEach((n) => {
      els[n] = h('button', { type: 'button', role: 'tab', class: 'tab', id: `ptab-${n}`, 'aria-controls': `ppnl-${n}`, text: t(`tab.${n}`), onclick: () => show(n) });
      els[n].addEventListener('keydown', (e) => {
        const i = TABS.indexOf(n); const rtl = document.documentElement.dir === 'rtl';
        let next = null;
        if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) next = TABS[(i + 1) % TABS.length];
        else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) next = TABS[(i + TABS.length - 1) % TABS.length];
        else if (e.key === 'Home') next = TABS[0]; else if (e.key === 'End') next = TABS[TABS.length - 1];
        if (next) { e.preventDefault(); show(next, { focus: true }); }
      });
      tablist.append(els[n]);
    });
    const panelHost = h('div', { class: 'panels' });
    mount(body, tablist, panelHost);
    show(tab, { init: true });
    if (isNew) replaceHash(`#/projects/${encodeURIComponent(id)}?tab=${tab}`);   // a reload must not make it again
  }

  function makePanel(name) {
    const p = { mentor: createMentorPanel, blueprint: (s) => createBlueprintPanel(s, { auto: isNew }), plan: createPlanPanel, tasks: createTasksPanel, slides: createSlidesPanel }[name](store);
    p.el.id = `ppnl-${name}`; p.el.setAttribute('role', 'tabpanel'); p.el.setAttribute('aria-labelledby', `ptab-${name}`); p.el.classList.add('tabpanel');
    return p;
  }

  async function load() {
    const cached = state.cache.projectById.get(id);
    if (cached) { store = createStore(cached); renderHead(cached); buildTabs(); }
    else mount(body, skeleton(4));
    try {
      const fresh = await api.getProject(id);
      if (dead) return;
      state.cache.projectById.set(id, fresh);
      if (!store) { store = createStore(fresh); renderHead(fresh); buildTabs(); }
      else { Object.assign(store.project, fresh); renderHead(store.project); store.emit('project'); }
    } catch (e) {
      if (dead) return;
      if (e.status === 404) { title.textContent = t('project.notFound'); mount(head, h('div', { class: 'page-head' }, title)); mount(body, emptyState({ iconName: 'folder', title: t('project.notFound'), text: t('project.notFoundText'), action: h('a', { class: 'btn btn-primary', href: '#/projects', text: t('project.back') }) })); }
      else if (!store) { mount(body, errorState(e, load)); }
    }
  }
  load();

  return {
    el: root, title: t('tab.mentor'),
    cleanup() { dead = true; Object.values(panels).forEach((p) => { p.onHide?.(); p.destroy?.(); }); },
  };
}

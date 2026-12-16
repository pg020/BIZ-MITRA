import { h, icon, field, chip, enumLabel, formatINR, formatDate, skeleton, emptyState, errorState, errorText, toast, confirmDialog, openModal, applyFieldErrors, statusLine, append, mount } from '../ui.js';
import { t, LANGS, getLang } from '../i18n.js';
import { state, navigate } from '../state.js';
import { api } from '../api.js';
import { getSavedIdea, clearSavedIdea } from './welcome.js';
import { languageOptions } from './profileform.js';

/** Create/edit dialog. PUT needs the full request, so we always send the full object. */
export function openProjectForm({ project, defaults = {}, onSaved }) {
  const editing = !!project;
  const p = project || {};
  const meta = state.meta || {};
  const form = h('form', { class: 'form', novalidate: true });
  const status = statusLine();
  const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: editing ? t('common.saveChanges') : t('projects.create') });
  append(form, [
    field({ label: t('projects.name'), name: 'name', value: p.name || '', required: true, attrs: { maxlength: 120, autocomplete: 'off' } }),
    field({ label: t('projects.category'), name: 'category', value: p.category || 'OTHER', options: (meta.businessCategories || ['OTHER']).map((c) => ({ value: c, label: enumLabel('category', c) })) }),
    field({ label: t('projects.description'), name: 'description', type: 'textarea', rows: 4, value: p.description ?? defaults.description ?? '', hint: t('projects.descriptionHint') }),
    field({ label: t('projects.location'), name: 'location', value: p.location || '', attrs: { autocomplete: 'off' } }),
    field({ label: t('projects.budget'), name: 'estimatedBudget', type: 'number', value: p.estimatedBudget ?? '', attrs: { min: 0, step: 1000, inputmode: 'numeric' }, hint: t('projects.budgetHint') }),
    field({ label: t('projects.language'), name: 'projectLanguage', value: p.projectLanguage || state.profile?.preferredLanguage || getLang(), options: languageOptions() }),
    field({ label: t('projects.stage'), name: 'stage', value: p.stage || 'IDEA', options: (meta.projectStages || ['IDEA']).map((s) => ({ value: s, label: enumLabel('stage', s) })) }),
    h('div', { class: 'actions' }, submit, h('button', { type: 'button', class: 'btn btn-quiet', text: t('common.cancel'), onclick: () => modal.close() }), status.el),
  ]);
  const modal = openModal({ title: editing ? t('projects.edit') : t('projects.new'), content: form });
  const save = async () => {
    applyFieldErrors(form, null);
    const f = form.elements;
    const name = f.name.value.trim();
    if (!name) { applyFieldErrors(form, { name: t('projects.nameRequired') }); f.name.focus(); return; }
    const budget = f.estimatedBudget.value === '' ? null : Number(f.estimatedBudget.value);
    if (budget !== null && (Number.isNaN(budget) || budget < 0)) { applyFieldErrors(form, { estimatedBudget: t('projects.budgetInvalid') }); f.estimatedBudget.focus(); return; }
    const body = { name, category: f.category.value, description: f.description.value.trim() || null, location: f.location.value.trim() || null, estimatedBudget: budget, projectLanguage: f.projectLanguage.value, stage: f.stage.value };
    submit.disabled = true; status.set('saving', t('common.saving'));
    try {
      const saved = editing ? await api.updateProject(p.id, body) : await api.createProject(body);
      state.cache.projectById.set(saved.id, saved);
      state.cache.projects = null;
      modal.close();
      toast(editing ? t('projects.saved') : t('projects.created'), { type: 'success' });
      onSaved?.(saved);
    } catch (e) {
      if (e.fieldErrors) applyFieldErrors(form, e.fieldErrors);
      status.set('error', errorText(e), save);
      submit.disabled = false;
    }
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); save(); });
  setTimeout(() => form.elements.name.focus(), 30);
}

export function projectMeta(p) {
  return h('div', { class: 'meta-row' }, chip(enumLabel('category', p.category), 'chip-cat'), chip(enumLabel('stage', p.stage), 'chip-stage'),
    h('span', { class: 'meta-budget', text: p.estimatedBudget != null ? formatINR(p.estimatedBudget) : t('projects.noBudget') }));
}

export default function projects(ctx) {
  let showArchived = false;
  let list = [];
  const cleanups = [];
  const listEl = h('div', { class: 'card-grid', 'aria-live': 'polite' });
  const toggleId = 'arch-toggle';
  const toggle = h('label', { class: 'switch', for: toggleId }, h('input', { type: 'checkbox', id: toggleId, onchange: (e) => { showArchived = e.target.checked; load(); } }), h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: t('projects.showArchived') }));
  const newBtn = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => openCreate() }, icon('plus', { size: 20 }), t('projects.new'));

  function openCreate() {
    const idea = getSavedIdea();
    openProjectForm({ defaults: { description: idea }, onSaved: (saved) => { if (idea) clearSavedIdea(); navigate(`#/projects/${saved.id}`); } });
  }

  const card = (p) => {
    const updated = h('p', { class: 'hint', text: t('projects.updated', { date: formatDate(p.updatedAt) }) });
    const link = h('a', { href: `#/projects/${encodeURIComponent(p.id)}`, class: 'card-link', text: p.name });
    const actions = h('div', { class: 'card-actions' },
      h('button', { type: 'button', class: 'btn btn-small btn-quiet', onclick: () => openProjectForm({ project: p, onSaved: () => load(true) }) }, icon('edit', { size: 18 }), t('common.edit')),
      h('button', { type: 'button', class: 'btn btn-small btn-quiet', onclick: async (e) => {
        e.currentTarget.disabled = true;
        try { p.archived ? await api.reopenProject(p.id) : await api.archiveProject(p.id); toast(p.archived ? t('projects.reopened') : t('projects.archived'), { type: 'success' }); state.cache.projects = null; state.cache.projectById.delete(p.id); load(true); }
        catch (err) { toast(errorText(err), { type: 'error' }); e.currentTarget.disabled = false; }
      } }, icon('archive', { size: 18 }), p.archived ? t('projects.reopen') : t('projects.archive')),
      h('button', { type: 'button', class: 'btn btn-small btn-danger-quiet', onclick: async (e) => {
        const ok = await confirmDialog({ title: t('projects.deleteTitle', { name: p.name }), message: t('projects.deleteText'), confirmText: t('common.delete'), danger: true });
        if (!ok) return;
        try { await api.deleteProject(p.id); state.cache.projects = null; state.cache.projectById.delete(p.id); toast(t('projects.deleted'), { type: 'success' }); list = list.filter((x) => x.id !== p.id); render(); }
        catch (err) { toast(errorText(err), { type: 'error' }); }
      } }, icon('trash', { size: 18 }), t('common.delete')));
    return h('article', { class: `card project-card${p.archived ? ' is-archived' : ''}` }, h('h2', {}, link), p.archived && chip(t('projects.archivedBadge'), 'chip-warn'), projectMeta(p), p.description && h('p', { class: 'clamp', text: p.description }), updated, actions);
  };

  function render() {
    if (!list.length) {
      mount(listEl, emptyState({ iconName: 'folder', title: showArchived ? t('projects.emptyArchivedTitle') : t('projects.emptyTitle'), text: showArchived ? t('projects.emptyArchivedText') : t('projects.emptyText'), action: showArchived ? null : h('button', { type: 'button', class: 'btn btn-primary', onclick: openCreate }, icon('plus', { size: 20 }), t('projects.firstProject')) }));
      return;
    }
    const sorted = [...list].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    mount(listEl, sorted.map(card));
  }
  async function load(silent) {
    if (!silent && !(state.cache.projects && !showArchived)) mount(listEl, skeleton(3, 'sk-card'), skeleton(3, 'sk-card'), skeleton(3, 'sk-card'));
    else if (state.cache.projects && !showArchived && !silent) { list = state.cache.projects; render(); }
    try {
      list = await api.listProjects(showArchived ? undefined : false);
      if (!Array.isArray(list)) list = list?.content || [];
      if (!showArchived) state.cache.projects = list;
      list.forEach((p) => state.cache.projectById.set(p.id, p));
      render();
    } catch (e) { mount(listEl, errorState(e, () => load())); }
  }

  const el = h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1', text: t('projects.title') }), newBtn),
    h('div', { class: 'toolbar' }, toggle),
    listEl);
  load();
  if (ctx.query.get('new') === '1') setTimeout(() => { history.replaceState(null, '', '#/projects'); openCreate(); }, 50);
  return { el, title: t('projects.title'), cleanup: () => cleanups.forEach((c) => c()) };
}

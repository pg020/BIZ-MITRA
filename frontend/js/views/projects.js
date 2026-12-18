import { h, icon, field, chip, enumLabel, formatINR, formatDate, skeleton, emptyState, errorState, errorText, toast, confirmDialog, openModal, applyFieldErrors, statusLine, append, mount } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { state, navigate } from '../state.js';
import { api } from '../api.js';
import { getSavedIdea, clearSavedIdea } from './welcome.js';
import { fillBar } from '../voice-fill.js';
import { shopArt, shopPhoto, folderArt } from '../art.js';
import { pageHead } from '../deco.js';

/* Everyday business types. The server stores any text up to 80 characters; voice filling reads the first 20 options. */
const CATEGORIES = ['TEA_CHAI_STALL', 'KIRANA_GROCERY', 'BAKERY_SWEETS', 'RESTAURANT_TIFFIN', 'CLOTHING_TAILORING', 'SALON_BEAUTY', 'MOBILE_ELECTRONICS', 'MEDICAL_PHARMACY', 'DAIRY_MILK', 'HARDWARE_PAINTS', 'STATIONERY_PRINTING', 'COACHING_TUITION', 'AUTO_GARAGE', 'VEGETABLES_FRUITS', 'HOME_ONLINE', 'MANUFACTURING', 'SERVICE', 'RETAIL', 'OTHER'];
/** Stage without its explanation in brackets, for cards and chips. */
const stageShort = (s) => enumLabel('stage', s).split(' (')[0];

/** Create/edit dialog. PUT needs the full request, so we always send the full object. */
export function openProjectForm({ project, defaults = {}, onSaved }) {
  const editing = !!project;
  const p = project || {};
  const meta = state.meta || {};
  // a project saved with an older or custom type keeps it
  const types = p.category && !CATEGORIES.includes(p.category) ? [p.category, ...CATEGORIES] : CATEGORIES;
  const form = h('form', { class: 'form', novalidate: true });
  const status = statusLine();
  const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: editing ? t('common.saveChanges') : t('projects.create') });
  append(form, [
    fillBar(),
    field({ label: t('projects.name'), name: 'name', value: p.name || '', required: true, attrs: { maxlength: 120, autocomplete: 'off' } }),
    field({ label: t('projects.category'), name: 'category', value: p.category || 'OTHER', options: types.map((c) => ({ value: c, label: enumLabel('category', c) })) }),
    field({ label: t('projects.description'), name: 'description', type: 'textarea', rows: 4, value: p.description ?? defaults.description ?? '', hint: t('projects.descriptionHint') }),
    field({ label: t('projects.location'), name: 'location', value: p.location || '', attrs: { autocomplete: 'off' } }),
    field({ label: t('projects.budget'), name: 'estimatedBudget', type: 'number', value: p.estimatedBudget ?? '', attrs: { min: 0, step: 1000, inputmode: 'numeric' }, hint: t('projects.budgetHint') }),
    field({ label: t('projects.stage'), name: 'stage', value: p.stage || 'IDEA', options: (meta.projectStages || ['IDEA', 'PLANNING', 'LAUNCHED', 'RUNNING', 'PAUSED']).map((s) => ({ value: s, label: enumLabel('stage', s) })) }),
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
    const body = { name, category: f.category.value, description: f.description.value.trim() || null, location: f.location.value.trim() || null, estimatedBudget: budget, projectLanguage: p.projectLanguage || state.profile?.preferredLanguage || getLang(), stage: f.stage.value };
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
  return h('div', { class: 'meta-row' }, chip(enumLabel('category', p.category), 'chip-cat'), chip(stageShort(p.stage), 'chip-stage'),
    h('span', { class: 'meta-budget', text: p.estimatedBudget != null ? formatINR(p.estimatedBudget) : t('projects.noBudget') }));
}

export default function projects(ctx) {
  let list = [];
  const cleanups = [];
  const listEl = h('div', { class: 'card-grid proj-grid', 'aria-live': 'polite' });
  const newBtn = h('button', { type: 'button', class: 'btn btn-primary', 'data-voice': 'ok', onclick: () => openCreate() }, icon('plus', { size: 20 }), t('projects.new'));

  function openCreate() {
    const idea = getSavedIdea();
    openProjectForm({ defaults: { description: idea }, onSaved: (saved) => { if (idea) clearSavedIdea(); navigate(`#/projects/${encodeURIComponent(saved.id)}?tab=blueprint&new=1`); } });
  }

  const card = (p) => {
    const updated = h('p', { class: 'pc-updated' }, icon('calendar', { size: 20 }), t('projects.updated', { date: formatDate(p.updatedAt) }));
    const edit = () => openProjectForm({ project: p, onSaved: () => load(true) });
    const link = h('a', { href: `#/projects/${encodeURIComponent(p.id)}`, class: 'card-link', text: p.name });
    const actions = h('div', { class: 'card-actions' },
      h('button', { type: 'button', class: 'btn btn-small btn-quiet', onclick: edit }, icon('edit', { size: 18 }), t('common.edit')),
      h('button', { type: 'button', class: 'btn btn-small btn-quiet', onclick: async (e) => {
        e.currentTarget.disabled = true;
        try { await api.archiveProject(p.id); toast(t('projects.archived'), { type: 'success' }); state.cache.projects = null; state.cache.projectById.delete(p.id); load(true); }
        catch (err) { toast(errorText(err), { type: 'error' }); e.currentTarget.disabled = false; }
      } }, icon('archive', { size: 18 }), t('projects.archive')),
      h('button', { type: 'button', class: 'btn btn-small btn-danger-quiet pc-del', onclick: async (e) => {
        const ok = await confirmDialog({ title: t('projects.deleteTitle', { name: p.name }), message: t('projects.deleteText'), confirmText: t('common.delete'), danger: true });
        if (!ok) return;
        try { await api.deleteProject(p.id); state.cache.projects = null; state.cache.projectById.delete(p.id); toast(t('projects.deleted'), { type: 'success' }); list = list.filter((x) => x.id !== p.id); render(); }
        catch (err) { toast(errorText(err), { type: 'error' }); }
      } }, icon('trash', { size: 18 }), t('common.delete')));
    const base = `#/projects/${encodeURIComponent(p.id)}`;
    // lightValue: the light design names the business on the Plan tile, the dark one shows the stage (CSS shows one)
    const tile = (href, ic, tone, label, value, lightValue) => h('a', { class: 'pc-tile', href }, h('span', { class: `round-ic ${tone}` }, icon(ic, { size: 24 })), h('span', { class: 'pc-tile-t' }, h('small', { text: label }), h('strong', { class: lightValue ? 'in-dark' : '', text: value }), lightValue && h('strong', { class: 'in-light', text: lightValue })), h('span', { class: 'sr-only', text: p.name }));
    const menu = h('details', { class: 'pc-menu' }, h('summary', { 'aria-label': t('proj.more', { name: p.name }) }, icon('dots', { size: 22 })),
      h('ul', {}, ['mentor', 'blueprint', 'plan', 'tasks', 'slides'].map((k) => h('li', {}, h('a', { href: `${base}?tab=${k}`, text: t(`tab.${k}`) })))));
    menu.addEventListener('focusout', (e) => { if (!menu.contains(e.relatedTarget)) setTimeout(() => { menu.open = false; }, 150); });
    menu.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
    return h('article', { class: 'card project-card' },
      h('div', { class: 'pc-art' }, shopArt(p.category), shopPhoto(p.category), h('span', { class: 'pc-state', text: t('proj.active') })), menu,
      h('div', { class: 'pc-body' },
        h('div', { class: 'pc-name' }, h('h2', {}, link), h('button', { type: 'button', class: 'pc-pen', 'aria-label': `${t('common.edit')}: ${p.name}`, onclick: edit }, icon('edit', { size: 18 }))),
        h('p', { class: 'pc-meta' }, h('span', { text: enumLabel('category', p.category) }), p.location && h('span', {}, icon('pin', { size: 16 }), p.location)),
        h('div', { class: 'pc-tiles' },
          tile(`#/tools/schemes${p.estimatedBudget > 0 ? `?amount=${encodeURIComponent(p.estimatedBudget)}` : ''}`, 'coins', 'is-gold', t('proj.fund'), p.estimatedBudget != null ? formatINR(p.estimatedBudget) : t('projects.noBudget')),
          tile(`${base}?tab=plan`, 'bars', 'is-green', t('tab.plan'), stageShort(p.stage), enumLabel('category', p.category))),
        updated, actions));
  };

  function render() {
    listEl.dataset.n = list.length;   // one or two projects get wide cards (see .proj-grid in app.css)
    if (!list.length) {
      mount(listEl, emptyState({ art: shopArt('RETAIL'), title: t('projects.emptyTitle'), text: t('projects.emptyText'), action: h('button', { type: 'button', class: 'btn btn-primary', onclick: openCreate }, icon('plus', { size: 20 }), t('projects.firstProject')) }));
      return;
    }
    const sorted = [...list].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    mount(listEl, sorted.map(card));
  }
  async function load(silent) {
    if (!silent && !state.cache.projects) mount(listEl, skeleton(3, 'sk-card'), skeleton(3, 'sk-card'), skeleton(3, 'sk-card'));
    else if (!silent) { list = state.cache.projects; render(); }
    try {
      list = await api.listProjects(false);
      if (!Array.isArray(list)) list = list?.content || [];
      state.cache.projects = list;
      list.forEach((p) => state.cache.projectById.set(p.id, p));
      render();
    } catch (e) { mount(listEl, errorState(e, () => load())); }
  }

  const el = h('div', { class: 'page' },
    pageHead({ ic: 'folder', title: t('projects.title'), sub: t('proj.sub'), action: newBtn }),
    listEl);
  el.querySelector('.ph').classList.add('ph-projects'); el.querySelector('.ph-ic').append(folderArt());
  load();
  if (ctx.query.get('new') === '1') setTimeout(() => { history.replaceState(null, '', '#/projects'); openCreate(); }, 50);
  return { el, title: t('projects.title'), cleanup: () => cleanups.forEach((c) => c()) };
}

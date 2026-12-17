import { h, icon, field, skeleton, emptyState, errorState, errorText, toast, confirmDialog, statusLine, applyFieldErrors, formatDate, isOverdue, enumLabel, nextId, mount } from '../../ui.js';
import { t } from '../../i18n.js';
import { api } from '../../api.js';
import { fillBar } from '../../voice-fill.js';

const STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'];

/** Shared by the Tasks tab and Slides: change a task's status through the store, revert on failure. */
export async function setTaskStatus(store, task, status) {
  const prev = task.status;
  if (prev === status) return task;
  task.status = status; store.emit('tasks');           // optimistic…
  try {
    const saved = await api.patchTask(store.project.id, task.id, { status });
    Object.assign(task, saved && saved.id ? saved : { status });
    store.emit('tasks');
    return task;
  } catch (e) {
    task.status = prev; store.emit('tasks');           // …reverted on failure
    throw e;
  }
}

export function createTasksPanel(store) {
  const pid = store.project.id;
  const el = h('section', { class: 'tasks' });
  const listHost = h('div', { class: 'task-board', 'aria-live': 'polite' });
  const busyIds = new Set();

  /* create form */
  const form = h('form', { class: 'form task-form', novalidate: true });
  const status = statusLine();
  const add = h('button', { type: 'submit', class: 'btn btn-primary' }, icon('plus', { size: 20 }), t('tasks.add'));
  form.append(
    fillBar(),
    field({ label: t('tasks.title'), name: 'title', required: true, attrs: { maxlength: 200, autocomplete: 'off' } }),
    field({ label: t('tasks.description'), name: 'description', type: 'textarea', rows: 2 }),
    field({ label: t('tasks.due'), name: 'dueDate', type: 'date' }),
    h('div', { class: 'actions' }, add, status.el));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); applyFieldErrors(form, null);
    const f = form.elements; const title = f.title.value.trim();
    if (!title) { applyFieldErrors(form, { title: t('tasks.titleRequired') }); f.title.focus(); return; }
    const body = { title }; if (f.description.value.trim()) body.description = f.description.value.trim(); if (f.dueDate.value) body.dueDate = f.dueDate.value;
    add.disabled = true; status.set('saving', t('common.saving'));
    try {
      const created = await api.createTask(pid, body);
      store.setTasks([...(store.tasks || []), created]);
      form.reset(); status.set('saved', t('tasks.added')); f.title.focus();
    } catch (err) { if (err.fieldErrors) applyFieldErrors(form, err.fieldErrors); status.set('error', errorText(err)); }
    finally { add.disabled = false; }
  });

  const taskRow = (task) => {
    const done = task.status === 'DONE';
    const cid = nextId('tk');
    const check = h('input', { type: 'checkbox', id: cid, class: 'big-check', checked: done, disabled: busyIds.has(task.id),
      onchange: (e) => change(task, e.target.checked ? 'DONE' : 'TODO', e.target) });
    const sel = h('select', { class: 'status-select', 'aria-label': t('tasks.statusFor', { title: task.title }), disabled: busyIds.has(task.id), onchange: (e) => change(task, e.target.value, e.target) },
      STATUSES.map((s) => h('option', { value: s, selected: s === task.status, text: enumLabel('taskStatus', s) })));
    return h('li', { class: `task${done ? ' is-done' : ''}${busyIds.has(task.id) ? ' is-busy' : ''}` },
      h('div', { class: 'task-main' }, check, h('label', { for: cid, class: 'task-title' }, h('span', { text: task.title }),
        task.description && h('small', { class: 'task-desc', text: task.description }),
        task.dueDate && h('small', { class: `task-due${!done && isOverdue(task.dueDate) ? ' overdue' : ''}` }, icon('clock', { size: 14 }), `${t('tasks.dueOn', { date: formatDate(task.dueDate) })}${!done && isOverdue(task.dueDate) ? ` · ${t('tasks.overdue')}` : ''}`))),
      h('div', { class: 'task-actions' }, sel,
        done && h('button', { type: 'button', class: 'btn btn-small btn-quiet', text: t('tasks.reopen'), disabled: busyIds.has(task.id), onclick: (e) => change(task, 'TODO', e.currentTarget) }),
        h('button', { type: 'button', class: 'icon-btn danger', 'aria-label': t('tasks.deleteFor', { title: task.title }), disabled: busyIds.has(task.id), onclick: () => remove(task) }, icon('trash', { size: 20 }))));
  };

  async function change(task, to, control) {
    busyIds.add(task.id);
    try { await setTaskStatus(store, task, to); }
    catch (e) { toast(errorText(e), { type: 'error' }); }
    finally { busyIds.delete(task.id); render(); }
  }
  async function remove(task) {
    const ok = await confirmDialog({ title: t('tasks.deleteTitle'), message: t('tasks.deleteText', { title: task.title }), confirmText: t('common.delete'), danger: true });
    if (!ok) return;
    busyIds.add(task.id); render();
    try { await api.deleteTask(pid, task.id); store.setTasks(store.tasks.filter((x) => x.id !== task.id)); toast(t('tasks.deleted'), { type: 'success' }); }
    catch (e) { toast(errorText(e), { type: 'error' }); }
    finally { busyIds.delete(task.id); render(); }
  }

  function render() {
    const tasks = store.tasks;
    if (!tasks) return;
    if (!tasks.length) { mount(listHost, emptyState({ iconName: 'check', title: t('tasks.emptyTitle'), text: t('tasks.emptyText') })); return; }
    mount(listHost, STATUSES.map((s) => {
      const items = tasks.filter((x) => x.status === s);
      const hid = nextId('tg');
      return h('section', { class: `task-group group-${s}`, 'aria-labelledby': hid },
        h('h3', { id: hid }, enumLabel('taskStatus', s), h('span', { class: 'count', text: String(items.length), 'aria-label': t('tasks.count', { n: items.length }) })),
        items.length ? h('ul', { class: 'task-list' }, items.map(taskRow)) : h('p', { class: 'hint', text: t('tasks.groupEmpty') }));
    }));
  }

  async function load(force) {
    mount(listHost, skeleton(4));
    try { await store.loadTasks(force); render(); } catch (e) { mount(listHost, errorState(e, () => load(true))); }
  }
  const off = store.on((what) => { if (what === 'tasks' && el.isConnected && store.tasks) render(); });

  mount(el, h('h2', { text: t('tab.tasks') }), h('details', { class: 'panel add-task', open: true }, h('summary', { text: t('tasks.newTask') }), form), listHost);
  return { el, onShow() { if (store.tasks === undefined) load(); else render(); }, destroy: off };
}

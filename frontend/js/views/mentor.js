// The AI mentor on its own page. Chats live inside a project on the server, so one project is always picked.
import { h, icon, mount, errorState, emptyState, skeleton } from '../ui.js';
import { t } from '../i18n.js';
import { state, navigate } from '../state.js';
import { api } from '../api.js';
import { pageHead } from '../deco.js';
import { openProjectForm } from './projects.js';
import { createMentorPanel } from './project/mentor.js';

const KEY = 'bm.mentor';
const lastPick = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export default function mentorPage() {
  const body = h('div', { class: 'ai-body' }, skeleton(4));
  let panel = null, dead = false;
  const drop = () => { panel?.onHide(); panel?.destroy(); panel = null; };

  function open(project, slot) {
    drop();
    try { localStorage.setItem(KEY, project.id); } catch { /* ignore */ }
    panel = createMentorPanel({ project }, { general: true });
    mount(slot, panel.el); panel.onShow();
  }
  async function load() {
    try {
      const r = await api.listProjects(false);
      if (dead) return;
      const list = (Array.isArray(r) ? r : r?.content || []).slice().sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      if (!list.length) {
        mount(body, emptyState({ iconName: 'brain', title: t('projects.emptyTitle'), text: t('ai.needProject'), action: h('button', { type: 'button', class: 'btn btn-primary',
          onclick: () => openProjectForm({ onSaved: () => { state.cache.projects = null; navigate('#/mentor'); load(); } }) }, icon('plus', { size: 20 }), t('projects.firstProject')) }));
        return;
      }
      const first = list.find((p) => p.id === lastPick()) || list[0];
      const slot = h('div', {});
      const pick = h('select', { id: 'ai-project', name: 'aiProject', onchange: () => open(list.find((p) => p.id === pick.value), slot) }, list.map((p) => h('option', { value: p.id, selected: p.id === first.id, text: p.name })));
      mount(body, h('div', { class: 'ai-pick' }, h('label', { for: 'ai-project', text: t('ai.about') }), pick), slot, h('p', { class: 'hint ai-care' }, icon('info', { size: 18 }), h('span', { text: t('ai.care') })));
      open(first, slot);
    } catch (e) { if (!dead) mount(body, errorState(e, load)); }
  }
  load();
  const el = h('div', { class: 'page page-ai' },
    h('a', { class: 'back-link', href: '#/profile' }, icon('left', { size: 20, flip: true }), t('nav.profile')),
    pageHead({ ic: 'spark', title: t('land.f1.t'), sub: t('ai.sub') }), body);
  return { el, title: t('land.f1.t'), cleanup() { dead = true; drop(); } };
}

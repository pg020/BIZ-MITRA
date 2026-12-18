// Profile → Account & security: how you sign in, the security policy, sign out, delete account.
import { h, icon, mount, openModal, notice, toast, statusLine, errorText, formatDateTime, nextId } from '../ui.js';
import { t } from '../i18n.js';
import { state, navigate } from '../state.js';
import { iconTitle } from '../deco.js';
import { deleteAccount, deleteAllProjects, clearDeviceData } from '../account.js';

/** Asks for the email before deleting. If the server cannot delete accounts yet, says so and offers to delete the projects. */
function openDeleteAccount(email) {
  const id = nextId('del');
  const status = statusLine();
  const body = h('div', { class: 'form' });
  const input = h('input', { id, type: 'email', 'data-no-voice': true, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: email });
  const go = h('button', { type: 'button', class: 'btn btn-danger', disabled: true }, icon('trash', { size: 20 }), t('sec.delBtn'));
  const cancel = () => h('button', { type: 'button', class: 'btn btn-quiet', text: t('common.cancel'), onclick: () => modal.close() });
  input.addEventListener('input', () => { go.disabled = !email || input.value.trim().toLowerCase() !== email.toLowerCase(); });

  const run = async (btn, work) => {
    btn.disabled = true; input.disabled = true; status.set('saving', t('sec.deleting'));
    try { await work(); } catch (e) { status.set('error', errorText(e)); btn.disabled = false; input.disabled = false; }
  };
  go.addEventListener('click', () => run(go, async () => {
    const done = await deleteAccount();
    if (done) {
      clearDeviceData(); modal.close();
      await state.hooks.signOut();
      toast(t(done === 'DATA' ? 'sec.dataOnly' : 'sec.deleted'), { type: 'success', timeout: done === 'DATA' ? 0 : 4200 });
      return;
    }
    status.set('idle');
    const all = h('button', { type: 'button', class: 'btn btn-danger' }, icon('trash', { size: 20 }), t('sec.delProj'));
    all.addEventListener('click', () => run(all, async () => {
      try { await deleteAllProjects(); } finally { state.cache.projects = null; state.cache.projectById.clear(); }
      modal.close(); toast(t('sec.projGone'), { type: 'success' }); navigate('#/projects');
    }));
    mount(body, notice('warn', t('sec.off')), h('p', { text: t('sec.offText') }), h('div', { class: 'actions' }, cancel(), all), status.el);
  }));
  mount(body, h('p', { text: t('sec.delText') }), h('div', { class: 'field' }, h('label', { for: id, text: t('sec.type') }), input), h('div', { class: 'actions' }, cancel(), go), status.el);
  const modal = openModal({ title: t('sec.del'), content: body });
  input.focus();
}

export function createSecurityPanel({ email, signOut }) {
  const user = state.session?.user || {};
  const provider = user.app_metadata?.provider;
  const method = provider === 'google' ? 'Google' : provider === 'email' ? t('sec.code') : `Google / ${t('sec.code')}`;
  const el = h('div', { class: 'pf-panel' },
    h('section', { class: 'panel' }, iconTitle('h2', 'user', t('sec.how')),
      h('div', { class: 'sec-how' }, h('div', {}, h('strong', { text: method }), h('p', { text: email }), user.last_sign_in_at && h('p', { class: 'hint', text: t('sec.last', { date: formatDateTime(user.last_sign_in_at) }) })), signOut)),
    h('section', { class: 'panel' }, iconTitle('h2', 'lock', t('sec.policy')),
      h('ul', { class: 'sec-list' }, [['lock', 'p1'], ['mail', 'p2'], ['user', 'p3'], ['alert', 'p4'], ['logout', 'p5']].map(([ic, k]) => h('li', {}, icon(ic, { size: 22 }), h('span', { text: t(`sec.${k}`) }))))),
    h('section', { class: 'panel sec-danger' }, iconTitle('h2', 'trash', t('sec.del')), h('p', { text: t('sec.delText') }),
      h('button', { type: 'button', class: 'btn btn-danger-outline', onclick: () => openDeleteAccount(email) }, icon('trash', { size: 20 }), t('sec.del'))));
  return { el };
}

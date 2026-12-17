import { h, icon, skeleton, emptyState, errorState, errorText, notice, statusLine, confirmDialog, autoGrow, formatDate, nextId, mount } from '../../ui.js';
import { t } from '../../i18n.js';
import { state } from '../../state.js';
import { api } from '../../api.js';
import { fillBar } from '../../voice-fill.js';

export const PLAN_KEYS = ['executiveSummary', 'targetCustomers', 'revenueModel', 'capitalRecommended', 'capitalOverInvestment', 'capitalUnderInvestment', 'risks', 'nonRisks'];
const CAPITAL = ['capitalRecommended', 'capitalOverInvestment', 'capitalUnderInvestment'];
const LABEL_CLASS = { FOUNDER_PROVIDED: 'badge-founder', AI_SUGGESTION: 'badge-ai', ASSUMPTION: 'badge-assume' };

export function createPlanPanel(store) {
  const pid = store.project.id;
  const el = h('section', { class: 'plan' });
  const host = h('div');
  let baseline = {};      // last saved/loaded content per section
  let areas = {};         // key -> textarea
  let busy = false;
  let justSaved = null;
  const guard = () => Object.keys(areas).some((k) => areas[k].value !== baseline[k]);
  state.dirtyGuards.add(guard);
  const beforeUnload = (e) => { if (guard()) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', beforeUnload);

  async function load(force) {
    mount(host, skeleton(5));
    try { await store.loadPlan(force); render(); } catch (e) { mount(host, errorState(e, () => load(true))); }
  }

  function renderEmpty() {
    const extra = h('textarea', { id: 'plan-extra', rows: 3, maxlength: 1000, placeholder: t('plan.extraPlaceholder') });
    const status = statusLine();
    const btn = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => generate(extra.value.trim(), btn, status) }, icon('spark', { size: 20 }), t('plan.generate'));
    mount(host, emptyState({ iconName: 'chart', title: t('plan.emptyTitle'), text: t('plan.emptyText') }),
      h('div', { class: 'panel' }, fillBar(), h('div', { class: 'field' }, h('label', { for: 'plan-extra', text: t('plan.extraLabel') }), extra, h('p', { class: 'hint', text: t('plan.extraHint') })), h('div', { class: 'actions' }, btn, status.el)));
  }

  async function generate(extra, btn, status) {
    if (busy) return; busy = true; if (btn) btn.disabled = true;
    status.set('saving', t('plan.generating'));
    try {
      const plan = await api.generatePlan(pid, extra);
      store.setPlan(plan); render(); toastDone(t('plan.generated'));
    } catch (e) { status.set('error', errorText(e), () => generate(extra, btn, status)); if (btn) btn.disabled = false; }
    finally { busy = false; }
  }
  const toastDone = (m) => import('../../ui.js').then((u) => u.toast(m, { type: 'success' }));

  function render() {
    const plan = store.plan;
    if (!plan) { areas = {}; baseline = {}; return renderEmpty(); }
    areas = {}; baseline = {};
    const status = statusLine();
    const saveBtn = h('button', { type: 'button', class: 'btn btn-primary', disabled: true }, icon('check', { size: 20 }), t('plan.save'));
    const regenBtn = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('refresh', { size: 20 }), t('plan.regenerate'));
    const dirtyNote = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' });
    const sections = plan.sections || {};
    const hasAssumption = PLAN_KEYS.some((k) => sections[k]?.label === 'ASSUMPTION');

    const refreshDirty = () => {
      const n = PLAN_KEYS.filter((k) => areas[k] && areas[k].value !== baseline[k]).length;
      saveBtn.disabled = busy || n === 0;
      dirtyNote.textContent = n ? t('plan.unsaved', { n }) : '';
      PLAN_KEYS.forEach((k) => areas[k]?.closest('.plan-section')?.classList.toggle('is-edited', areas[k].value !== baseline[k]));
    };

    const sectionEl = (k) => {
      const s = sections[k] || { content: '', label: 'AI_SUGGESTION' };
      baseline[k] = s.content || '';
      const id = nextId('ps');
      const ta = h('textarea', { id, rows: 4, name: k, text: s.content || '' });
      areas[k] = ta; autoGrow(ta);
      ta.addEventListener('input', refreshDirty);
      return h('div', { class: 'plan-section' },
        h('div', { class: 'row-between' }, h('label', { for: id, class: 'plan-label', text: t(`plan.s.${k}`) }),
          h('span', { class: `badge ${LABEL_CLASS[s.label] || 'badge-ai'}`, text: t(`plan.label.${s.label}`, {}, true) || s.label })),
        ta, h('p', { class: 'edited-flag', text: t('plan.edited') }));
    };

    saveBtn.addEventListener('click', async function doSave() {
      if (busy) return;
      const edited = {};
      PLAN_KEYS.forEach((k) => { if (areas[k].value !== baseline[k]) edited[k] = areas[k].value; });
      if (!Object.keys(edited).length) return;
      busy = true; saveBtn.disabled = true; regenBtn.disabled = true; status.set('saving', t('common.saving'));
      try {
        const plan2 = await api.savePlan(pid, edited);
        store.setPlan(plan2);
        busy = false; justSaved = t('common.savedAt', { time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }); render();
      } catch (e) {
        busy = false; regenBtn.disabled = false; refreshDirty();
        status.set('error', errorText(e), doSave);
      }
    });
    regenBtn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: t('plan.regenTitle'), message: guard() ? t('plan.regenWarnUnsaved') : t('plan.regenWarn'), confirmText: t('plan.regenerate'), danger: true });
      if (ok) generate('', regenBtn, status);
    });
    if (justSaved) { status.set('saved', justSaved); justSaved = null; }

    mount(host,
      h('div', { class: 'row-between plan-head' },
        h('div', {}, h('h2', { text: t('plan.title') }), h('p', { class: 'hint', text: `${t('plan.version', { n: plan.versionNumber })} · ${t('plan.updated', { date: formatDate(plan.updatedAt) })}` })),
        h('div', { class: 'actions actions-wrap' }, regenBtn, saveBtn)),
      fillBar(), status.el, dirtyNote,
      hasAssumption ? notice('warn', t('plan.assumptionNote')) : null,
      h('details', { class: 'legend' }, h('summary', { text: t('plan.legendTitle') }),
        h('ul', { class: 'plain-list' }, ['FOUNDER_PROVIDED', 'AI_SUGGESTION', 'ASSUMPTION'].map((l) => h('li', {}, h('span', { class: `badge ${LABEL_CLASS[l]}`, text: t(`plan.label.${l}`) }), ' ', t(`plan.legend.${l}`))))),
      ...PLAN_KEYS.filter((k) => !CAPITAL.includes(k) || k === 'capitalRecommended').flatMap((k) => k === 'capitalRecommended'
        ? [h('fieldset', { class: 'capital-group' }, h('legend', { text: t('plan.capitalGroup') }), h('p', { class: 'hint', text: t('plan.capitalHint') }), ...CAPITAL.map(sectionEl))]
        : [sectionEl(k)]));
    // keep section order from the spec: summary, customers, revenue, capital trio, risks, non-risks
    refreshDirty();
  }

  store.on((what) => { if (what === 'plan' && !busy && el.isConnected && !guard()) { /* external update */ } });

  mount(el, host);
  return {
    el,
    onShow() { if (store.plan === undefined) load(); else if (!host.firstChild) render(); },
    destroy() { state.dirtyGuards.delete(guard); window.removeEventListener('beforeunload', beforeUnload); },
  };
}

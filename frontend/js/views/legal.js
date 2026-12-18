import { h, icon, field, chip, richText, enumLabel, extLink, skeleton, emptyState, errorState, errorText, notice, downloadText, formatDate, mount, append } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';
import { fillBar } from '../voice-fill.js';
import { growthArt } from '../art.js';
import { pageHead, inIcon, iconTitle } from '../deco.js';

const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Puducherry', 'Chandigarh'];
let last = null; // remember the last query + result for this browser session

function normalize(r) {
  const items = Array.isArray(r) ? r : (r?.items || r?.requirements || r?.checklist || r?.results || []);
  return {
    items,
    disclaimer: (!Array.isArray(r) && r?.disclaimer) || '',
    note: (!Array.isArray(r) && (r?.stateNote || r?.note || r?.notes || r?.limitation || r?.limitations)) || '',
  };
}
const itemId = (i) => i.id ?? i.requirementId;

function txt(q, res) {
  const lines = [t('legal.txtTitle'), '='.repeat(40), `${t('legal.structure')}: ${enumLabel('structure', q.structure)}`, `${t('legal.category')}: ${q.category ? enumLabel('category', q.category) : '—'}`, `${t('legal.state')}: ${q.state || '—'}`, `${t('legal.generated')}: ${formatDate(new Date().toISOString())}`, '', t('legal.centralOnly'), ''];
  res.items.forEach((i, n) => {
    lines.push(`${n + 1}. ${i.licenseName}`, `   ${t('legal.authority')}: ${i.authority || '—'}`, `   ${t('legal.applies')}: ${i.applicabilityRule || '—'}`, `   ${t('legal.renewal')}: ${i.renewalPeriod || '—'}`);
    if (i.notes) lines.push(`   ${t('legal.notes')}: ${i.notes}`);
    if (i.officialUrl) lines.push(`   ${t('legal.official')}: ${i.officialUrl}`);
    lines.push('');
  });
  lines.push(res.disclaimer || t('legal.disclaimer'));
  return lines.join('\n');
}

export default function legal() {
  const meta = state.meta || {};
  const resultHost = h('div', { 'aria-live': 'polite' });
  const form = h('form', { class: 'filters filters-legal', novalidate: true });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, icon('search', { size: 20 }), t('legal.show'));
  append(form, [
    fillBar(),
    inIcon(field({ label: t('legal.structure'), name: 'structure', required: true, value: last?.q.structure || '', options: [{ value: '', label: t('legal.choose') }, ...(meta.businessStructures || []).map((s) => ({ value: s, label: enumLabel('structure', s) }))] }), 'briefcase'),
    inIcon(field({ label: t('legal.category'), name: 'category', value: last?.q.category || '', options: [{ value: '', label: t('legal.anyCategory') }, ...(meta.businessCategories || []).map((c) => ({ value: c, label: enumLabel('category', c) }))] }), 'store'),
    inIcon(field({ label: t('legal.state'), name: 'state', value: last?.q.state || '', datalist: STATES, attrs: { autocomplete: 'off', 'aria-describedby': 'state-note' } }), 'pin'),
    h('div', { class: 'actions' }, submit),
    h('p', { class: 'hint filters-note', id: 'state-note', text: t('legal.stateHint') })]);

  function renderResult(q, res) {
    const rows = res.items.map((i) => {
      const host = h('div', { 'aria-live': 'polite' });
      const btn = h('button', { type: 'button', class: 'btn btn-small btn-quiet', hidden: !state.session }, icon('spark', { size: 18 }), t('legal.explain'));
      btn.addEventListener('click', async () => {
        btn.disabled = true; mount(host, skeleton(2));
        try {
          const r = await api.explainLegal(itemId(i), state.profile?.preferredLanguage || getLang());
          mount(host, h('div', { class: 'explain' }, h('p', { class: 'explain-text' }, richText(r.explanation)),
            h('p', { class: 'meta-line' }, h('span', { class: `badge ${r.source === 'GEMINI' ? 'badge-ai' : 'badge-assume'}`, text: r.source === 'GEMINI' ? t('src.ai') : t('src.local') })),
            r.disclaimer && h('p', { class: 'disclaimer', text: r.disclaimer })));
        } catch (e) { mount(host, errorState(e, () => btn.click())); }
        finally { btn.disabled = false; }
      });
      return h('li', { class: 'card legal-item' }, iconTitle('h3', 'bank', i.licenseName),
        h('dl', { class: 'kv-list' },
          kv(t('legal.authority'), i.authority), kv(t('legal.applies'), i.applicabilityRule), kv(t('legal.renewal'), i.renewalPeriod), kv(t('legal.notes'), i.notes)),
        h('div', { class: 'card-actions no-print' }, btn, extLink(i.officialUrl, t('legal.official'), { cls: 'btn btn-small btn-quiet' })),
        i.officialUrl && h('p', { class: 'print-only url', text: i.officialUrl }), host);
    });
    mount(resultHost,
      h('div', { class: 'row-between no-print result-head' }, iconTitle('h2', 'scale', t('legal.resultTitle', { n: res.items.length })),
        h('div', { class: 'actions actions-wrap' },
          h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => window.print() }, icon('print', { size: 20 }), t('legal.print')),
          h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => downloadText('biz-mitra-licence-checklist.txt', txt(q, res)) }, icon('download', { size: 20 }), t('legal.download')))),
      h('p', { class: 'print-only', text: `${enumLabel('structure', q.structure)}${q.category ? ` · ${enumLabel('category', q.category)}` : ''}${q.state ? ` · ${q.state}` : ''}` }),
      notice('info', t('legal.centralOnly')),
      q.state ? notice('warn', t('legal.stateNotSeeded', { state: q.state })) : null,
      res.note ? notice('info', res.note) : null,
      res.items.length ? h('ul', { class: 'legal-list' }, rows) : emptyState({ iconName: 'clipboard', title: t('legal.emptyTitle'), text: t('legal.emptyText') }),
      h('p', { class: 'disclaimer', text: res.disclaimer || t('legal.disclaimer') }));
  }

  async function run() {
    const f = form.elements; const q = { structure: f.structure.value, category: f.category.value, state: f.state.value.trim() };
    if (!q.structure) { f.structure.setAttribute('aria-invalid', 'true'); mount(resultHost, notice('warn', t('legal.pickStructure'))); f.structure.focus(); return; }
    f.structure.removeAttribute('aria-invalid');
    submit.disabled = true; mount(resultHost, skeleton(5));
    try { const res = normalize(await api.legalChecklist(q)); last = { q, res }; renderResult(q, res); }
    catch (e) { mount(resultHost, errorState(e, run)); }
    finally { submit.disabled = false; }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });

  const el = h('div', { class: 'page' },
    pageHead({ ic: 'docshield', title: t('legal.title'), sub: t('legal.sub'), action: growthArt(), cls: 'ph-legal' }),
    notice('warn', t('legal.disclaimer'), t('legal.disclaimerTitle')), form, resultHost);
  if (last) renderResult(last.q, last.res);
  return { el, title: t('legal.title') };
}
const kv = (label, value) => (value ? h('div', { class: 'kv' }, h('dt', { text: label }), h('dd', { text: String(value) })) : null);

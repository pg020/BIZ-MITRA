import { h, icon, field, chip, richText, enumLabel, formatINR, formatDate, extLink, skeleton, emptyState, errorState, errorText, notice, debounce, mount, append } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';

const asText = (v) => (Array.isArray(v) ? v.join(', ') : v ?? '');
const dlRow = (label, value) => (value === undefined || value === null || value === '' ? null : h('div', { class: 'kv' }, h('dt', { text: label }), h('dd', { text: String(value) })));
function amountRange(s) {
  if (s.amountMin == null && s.amountMax == null) return null;
  if (s.amountMin != null && s.amountMax != null) return `${formatINR(s.amountMin)} – ${formatINR(s.amountMax)}`;
  return s.amountMax != null ? t('sch.upTo', { amount: formatINR(s.amountMax) }) : t('sch.from', { amount: formatINR(s.amountMin) });
}

function schemeCard(s) {
  const explainHost = h('div', { 'aria-live': 'polite' });
  const btn = h('button', { type: 'button', class: 'btn btn-small btn-primary' }, icon('spark', { size: 18 }), t('sch.explain'));
  btn.addEventListener('click', async () => {
    btn.disabled = true; mount(explainHost, skeleton(3));
    try {
      const r = await api.explainScheme(s.id, state.profile?.preferredLanguage || getLang());
      mount(explainHost, h('div', { class: 'explain' },
        h('h3', { text: t('sch.explainTitle') }),
        h('p', { class: 'explain-text' }, richText(r.explanation)),
        h('p', { class: 'meta-line' }, h('span', { class: `badge ${r.source === 'GEMINI' ? 'badge-ai' : 'badge-assume'}`, text: r.source === 'GEMINI' ? t('src.ai') : t('src.local') }), ' ', t('sch.verified', { date: formatDate(r.lastVerifiedDate || s.lastVerifiedDate) })),
        r.disclaimer && h('p', { class: 'disclaimer', text: r.disclaimer }),
        extLink(r.applyUrl || s.applyUrl, t('sch.apply'), { cls: 'btn btn-small btn-quiet' })));
    } catch (e) { mount(explainHost, errorState(e, () => btn.click())); }
    finally { btn.disabled = false; }
  });
  const apply = extLink(s.applyUrl, t('sch.apply'), { cls: 'btn btn-small btn-quiet' });
  const rate = [s.interestRateRange, s.rateType ? `(${enumLabel('rateType', s.rateType) || s.rateType})` : ''].filter(Boolean).join(' ');
const tags = (Array.isArray(s.demographicTags) ? s.demographicTags : String(s.demographicTags || '').split(',')).map((d) => d.trim()).filter(Boolean);
  return h('article', { class: 'card scheme-card' },
    h('div', { class: 'row-between' }, h('p', { class: 'provider', text: s.provider }), chip(enumLabel('providerType', s.providerType) || s.providerType || '', 'chip-cat')),
    h('h2', { text: s.name }),
    s.schemeTier && h('p', { class: 'hint', text: s.schemeTier }),
    tags.length ? h('p', { class: 'chips' }, tags.map((d) => chip(enumLabel('demographic', d) || d, 'chip-stage'))) : null,
    h('dl', { class: 'kv-list' }, dlRow(t('sch.amount'), amountRange(s)), dlRow(t('sch.interest'), rate), dlRow(t('sch.tenure'), s.tenure), dlRow(t('sch.fees'), s.fees), dlRow(t('sch.collateral'), s.collateral), dlRow(t('sch.eligibility'), asText(s.eligibility)), dlRow(t('sch.documents'), asText(s.documents))),
    h('p', { class: 'source-line' }, icon('info', { size: 16 }), `${t('sch.source')}: ${s.source || '—'} · ${t('sch.verified', { date: formatDate(s.lastVerifiedDate) })}`),
    h('div', { class: 'card-actions' }, btn, apply),
    explainHost);
}

function aiSchemeCard(s) {
  const apply = extLink(s.applyUrl, t('sch.apply'), { cls: 'btn btn-small btn-quiet' });
  return h('article', { class: 'card scheme-card' },
    h('div', { class: 'row-between' }, h('p', { class: 'provider', text: s.provider }), chip(enumLabel('providerType', s.providerType) || s.providerType || '', 'chip-cat')),
    h('h3', { text: s.name }),
    s.schemeTier && h('p', { class: 'hint', text: s.schemeTier }),
    s.whyItFits && h('p', { class: 'explain-text' }, richText(s.whyItFits)),
    h('dl', { class: 'kv-list' }, dlRow(t('sch.amount'), s.amountRange), dlRow(t('sch.interest'), s.interestRateRange), dlRow(t('sch.tenure'), s.tenure), dlRow(t('sch.collateral'), s.collateral), dlRow(t('sch.eligibility'), s.eligibility), dlRow(t('sch.documents'), s.documents)),
    h('p', { class: 'source-line' }, icon('spark', { size: 16 }), `Gemini AI · ${t('sch.verified', { date: formatDate(s.lastVerifiedDate) })}`),
    apply && h('div', { class: 'card-actions' }, apply));
}

export default function schemes() {
  const aiHost = h('div', { 'aria-live': 'polite' });
  const host = h('div', { class: 'card-grid card-grid-wide', 'aria-live': 'polite' });
  const form = h('form', { class: 'filters', novalidate: true, role: 'search', 'aria-label': t('sch.filters') });
  const profileId = 'for-profile';
  const p = state.profile || {};
  const profileHint = h('small', { text: t('sch.matchHint', { gender: p.gender ? enumLabel('gender', p.gender) : t('sch.notSet'), age: p.age ?? t('sch.notSet') }) });
  append(form, [
    field({ label: t('sch.aiQuery'), name: 'query', attrs: { placeholder: t('sch.aiQueryEx'), autocomplete: 'off' } }),
    field({ label: t('sch.type'), name: 'category', options: [{ value: '', label: t('sch.typeAll') }, { value: 'BANK', label: t('sch.typeBank') }, { value: 'GOVT', label: t('sch.typeGovt') }] }),
    field({ label: t('sch.who'), name: 'demographic', options: [{ value: '', label: t('sch.whoAll') }, { value: 'WOMEN', label: t('sch.whoWomen') }, { value: 'SENIOR', label: t('sch.whoSenior') }] }),
    field({ label: t('sch.needed'), name: 'amount', type: 'number', attrs: { min: 0, step: 10000, inputmode: 'numeric', placeholder: t('sch.neededEx') } }),
    h('label', { class: 'choice', for: profileId }, h('input', { type: 'checkbox', id: profileId, name: 'forProfile' }), h('span', {}, h('strong', { text: t('sch.match') }), profileHint)),
    h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, icon('spark', { size: 18 }), t('sch.aiAsk'))),
  ]);
  let seq = 0;
  async function load() {
    const my = ++seq; const f = form.elements;
    const q = { category: f.category.value, demographic: f.demographic.value, amount: f.amount.value, forProfile: f.forProfile.checked ? 'true' : '' };
    const aiBody = { query: f.query.value.trim(), category: f.category.value || null, demographic: f.demographic.value || null, amount: f.amount.value ? Number(f.amount.value) : null, forProfile: f.forProfile.checked, language: state.profile?.preferredLanguage || getLang() };
    mount(aiHost, h('div', { class: 'ai-panel' }, h('p', { class: 'hint', text: t('sch.aiLoading') }), skeleton(3)));
    mount(host, skeleton(4, 'sk-card'), skeleton(4, 'sk-card'));
    const [aiRes, dirRes] = await Promise.allSettled([api.aiSchemes(aiBody), api.listSchemes(q)]);
    if (my !== seq) return;

    if (aiRes.status === 'fulfilled' && aiRes.value) {
      const a = aiRes.value;
      mount(aiHost, h('section', { class: 'ai-panel' },
        h('div', { class: 'ai-panel-head' },
          h('h2', { text: t('sch.aiTitle') }),
          h('span', { class: `badge ${a.source === 'GEMINI' ? 'badge-ai' : 'badge-assume'}`, text: a.source === 'GEMINI' ? 'Gemini AI' : t('src.local') })),
        a.summary && h('p', { class: 'explain-text' }, richText(a.summary)),
        (a.schemes || []).length ? h('div', { class: 'card-grid card-grid-wide' }, a.schemes.map(aiSchemeCard)) : null,
        a.disclaimer && h('p', { class: 'disclaimer', text: a.disclaimer })));
    } else {
      mount(aiHost, null);
    }

    if (dirRes.status === 'fulfilled') {
      let r = dirRes.value;
      if (!Array.isArray(r)) r = r?.content || r?.schemes || [];
      mount(host, r.length ? [h('h2', { text: t('sch.directoryTitle'), style: 'grid-column:1/-1;margin:0' }), ...r.map(schemeCard)] : emptyState({ iconName: 'bank', title: t('sch.emptyTitle'), text: t('sch.emptyText') }));
    } else {
      mount(host, errorState(dirRes.reason, load));
    }
  }
  const soon = debounce(load, 450);
  form.addEventListener('change', (e) => (e.target.name === 'amount' || e.target.name === 'query' ? soon() : load()));
  form.addEventListener('input', (e) => { if (e.target.name === 'amount') soon(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); soon.cancel(); load(); });
  const el = h('div', { class: 'page' },
    h('h1', { id: 'page-title', tabindex: '-1', text: t('sch.title') }),
    h('p', { class: 'lead', text: t('sch.sub') }),
    notice('warn', t('sch.disclaimer'), t('sch.disclaimerTitle')), form, aiHost, host);
  load();
  return { el, title: t('sch.title'), cleanup: () => soon.cancel() };
}

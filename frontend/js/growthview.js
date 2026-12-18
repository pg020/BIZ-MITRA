// One growth report: graph, health score, areas, next steps and risks. Used by the dashboard and the Analysis page.
// The founder can look at 1 month (day by day), 3, 6 or 12 months (month by month).
import { h, icon, notice, formatDate, formatINR, richText, enumLabel, mount } from './ui.js';
import { t } from './i18n.js';
import { lineChart, gauge, areaBars } from './charts.js';
import { liftPercent, perDay, periodView, COST_KEYS, DAYS } from './growth.js';

const AREAS = ['marketing', 'operations', 'finance', 'customers', 'product'];
const PERIODS = [1, 3, 6, 12];
const PKEY = 'bm.period';
const savedPeriod = () => { try { const n = Number(localStorage.getItem(PKEY)); return PERIODS.includes(n) ? n : 6; } catch { return 6; } };

/** Where one day's money goes, from the optional cost details. */
function costSplit(details) {
  const costs = details?.costs || {};
  const items = COST_KEYS.map((k) => ({ k, v: Number(costs[k]) || 0 })).filter((x) => x.v > 0);
  if (!items.length) return null;
  const total = items.reduce((a, x) => a + x.v, 0);
  const price = Number(details.price) || 0, sold = Number(details.items) || 0;
  return h('section', { class: 'res-card res-split', 'aria-label': t('grow.split') },
    h('h3', { text: t('grow.split') }),
    h('ul', { class: 'split-list' }, items.map((x) => h('li', {},
      h('span', { class: 'split-t' }, h('span', { text: t(`grow.c.${x.k}`) }), h('b', { text: `${formatINR(x.v)} · ${Math.round((x.v / total) * 100)}%` })),
      h('span', { class: 'split-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.max(3, Math.round((x.v / total) * 100))}%` }))))),
    h('p', { class: 'split-total' }, h('span', { text: t('grow.splitTotal') }), h('b', { text: formatINR(total) })),
    price > 0 && sold > 0 && h('p', { class: 'hint', text: t('grow.perItem', { cost: formatINR(total / sold, { paise: true }), price: formatINR(price, { paise: true }) }) }));
}

/** cleanups: the page's list of functions to run when it goes away. */
export function growthView(data, { projectId, cleanups }) {
  const r = data.result, local = data.source !== 'GEMINI';
  const start = data.inputs.revenue ?? r.baseline[0];
  const costs = Number(data.inputs.expenses) || 0;
  const have = r.baseline.length;                     // 6 for older reports, 12 for new ones
  let period = Math.min(savedPeriod(), have);
  let chartCleanup = null;

  const g = gauge(r.healthScore, { label: t('grow.health'), outOf: t('grow.of100') });
  cleanups.push(g.destroy);
  const areaItems = AREAS.filter((k) => r.areas[k] !== undefined).map((k) => ({ label: t(`grow.area.${k}`), value: r.areas[k] }));
  const bars = areaItems.length ? areaBars(areaItems) : null;
  if (bars) cleanups.push(bars.destroy);
  cleanups.push(() => chartCleanup?.());

  const day = (monthly) => h('span', { text: t('grow.perDay', { amount: formatINR(perDay(monthly)) }) });
  const head = h('h3', { text: t('grow.forecastN') });
  const lift = h('span', { class: 'lift-badge' });
  const stats = h('div', { class: 'chart-summary' });
  const chartBox = h('div', { class: 'chart-box' });
  const totals = h('div', { class: 'period-totals' });
  const note = h('p', { class: 'hint res-unit' });
  const tabs = h('div', { class: 'period-tabs', role: 'group', 'aria-label': t('grow.period') },
    PERIODS.map((n) => h('button', { type: 'button', class: 'period-btn', 'data-voice': 'ok', 'data-n': String(n), 'aria-pressed': 'false', onclick: () => choose(n), text: n === 1 ? t('grow.p1') : t('grow.pN', { n }) })));
  const need12 = h('p', { class: 'hint period-need', hidden: true, text: t('grow.need12') });

  function choose(n) {
    if (n > have) { need12.hidden = false; return; }
    need12.hidden = true; period = n;
    try { localStorage.setItem(PKEY, String(n)); } catch { /* ignore */ }
    paint();
  }
  function paint() {
    const v = periodView(r, start, costs, period);
    tabs.querySelectorAll('.period-btn').forEach((b) => { const n = Number(b.dataset.n); b.setAttribute('aria-pressed', String(n === period)); b.classList.toggle('is-locked', n > have); });
    head.textContent = period === 1 ? t('grow.forecast1') : t('grow.forecastN', { n: period });
    const up = Math.round((v.endBetter / Math.max(v.endBase, 1) - 1) * 100);
    mount(lift, icon('trend', { size: 16 }), period === 1 ? t('grow.lift1', { n: up }) : t('grow.liftN', { n: up, m: period }));

    let labels, tips;
    if (v.daily) {
      labels = v.base.map((_, i) => (i === 0 ? t('grow.now') : i % 5 === 0 ? String(i) : ''));
      tips = v.base.map((_, i) => (i === 0 ? t('grow.now') : t('grow.day', { n: i })));
    } else {
      labels = v.base.map((_, i) => (i === 0 ? t('grow.now') : period === 12 && i % 2 ? '' : t('grow.m', { n: i })));
      tips = v.base.map((_, i) => (i === 0 ? t('grow.now') : t('grow.month', { n: i })));
    }
    chartCleanup?.();
    const chart = lineChart({ labels, tipLabels: tips, base: v.base, better: v.better, baseName: t('grow.base'), betterName: t('grow.better'), ariaLabel: t('grow.chartLabel'), caption: t('grow.tableCaption'), width: 960, height: 580 });
    chartCleanup = chart.destroy;
    mount(chartBox, chart);

    const extra = Math.max(0, Math.round(v.endBetter - v.endBase));
    if (v.daily) {
      mount(stats,
        h('div', { class: 'chart-stat' }, h('span', { text: t('grow.today') }), h('strong', { text: formatINR(v.base[0]) }), h('span', { text: t('grow.aDay') })),
        h('div', { class: 'chart-stat' }, h('span', { text: t('grow.dayNBase', { n: DAYS }) }), h('strong', { text: formatINR(v.endBase) }), h('span', { text: t('grow.aDay') })),
        h('div', { class: 'chart-stat is-up' }, h('span', { text: t('grow.dayNBetter', { n: DAYS }) }), h('strong', { text: formatINR(v.endBetter) }), extra > 0 ? h('span', { text: t('grow.extraDaily', { amount: formatINR(extra) }) }) : h('span', { text: t('grow.aDay') })));
    } else {
      mount(stats,
        h('div', { class: 'chart-stat' }, h('span', { text: t('grow.today') }), h('strong', { text: formatINR(start) }), day(start)),
        h('div', { class: 'chart-stat' }, h('span', { text: t('grow.monthNBase', { n: period }) }), h('strong', { text: formatINR(v.endBase) }), day(v.endBase)),
        h('div', { class: 'chart-stat is-up' }, h('span', { text: t('grow.monthNBetter', { n: period }) }), h('strong', { text: formatINR(v.endBetter) }), extra > 0 ? h('span', { text: t('grow.extraMonthly', { amount: formatINR(extra) }) }) : day(v.endBetter)));
    }
    const profitBase = v.salesBase - v.costs, profitBetter = v.salesBetter - v.costs;
    const cell = (label, value, cls = '') => h('div', { class: `pt-cell ${cls}`.trim() }, h('span', { text: label }), h('strong', { text: formatINR(value) }));
    mount(totals,
      h('h4', { text: period === 1 ? t('grow.totals1') : t('grow.totalsN', { n: period }) }),
      h('div', { class: 'pt-grid' },
        cell(t('grow.tSales'), v.salesBetter, 'is-up'), cell(t('grow.tCosts'), v.costs),
        cell(t('grow.tProfit'), profitBetter, profitBetter < 0 ? 'is-low' : 'is-up'), cell(t('grow.tProfitBase'), profitBase, profitBase < 0 ? 'is-low' : '')));
    note.textContent = v.daily ? `${t('grow.dailyNote')} ${t('grow.costsNote')}` : `${t('grow.unit')} ${t('grow.costsNote')}`;
  }
  paint();

  return h('div', { class: 'res' },
    local && notice('warn', t('grow.localNote')),
    h('div', { class: 'res-grid' },
      h('section', { class: 'res-card res-chart', 'aria-label': t('grow.forecast') },
        h('div', { class: 'row-between' }, head, h('span', { class: 'chip', text: t('grow.estimate') }), lift),
        tabs, need12, stats, chartBox,
        h('div', { class: 'legend-row' }, h('span', {}, h('i', { class: 'lg-up' }), t('grow.better')), h('span', {}, h('i', { class: 'lg-base' }), t('grow.base'))),
        totals, note),
      h('section', { class: 'res-card res-side', 'aria-label': t('grow.health') },
        h('span', { class: `src-badge ${local ? '' : 'ai'}` }, icon(local ? 'info' : 'spark', { size: 14 }), local ? t('grow.byLocal') : t('grow.byGemini'), ` · ${t('grow.updated', { date: formatDate(data.at) })}`),
        g, h('h3', { class: 'res-h', text: t('grow.health') }),
        r.summary && h('p', { class: 'summary-text' }, richText(r.summary)),
        bars && h('div', { class: 'res-bars' }, h('h3', { text: t('grow.areas') }), bars),
        h('div', { class: 'res-sug' }, h('h3', {}, icon('spark', { size: 18 }), t('grow.sug')),
          h('ul', {}, r.actions.slice(0, 3).map((a) => h('li', {}, h('span', {}, h('b', { text: a.title }), a.detail && h('small', {}, richText(a.detail))), h('span', { class: `chip imp-${a.impact}`, text: t(`grow.impact.${a.impact}`) }))),
            ['grow.sug.tip1', 'grow.sug.tip2'].slice(0, Math.max(0, 3 - r.actions.length)).map((k) => h('li', { class: 'is-tip' }, h('span', { text: t(k) })))))),
      costSplit(data.inputs.details),
      h('section', { class: 'res-card res-actions', 'aria-label': t('grow.actions') }, h('h3', { text: t('grow.actions') }),
        h('ol', { class: 'action-list' }, r.actions.map((a) => h('li', { class: 'action' },
          h('h4', { text: a.title }), a.detail && h('p', {}, richText(a.detail)),
          h('div', { class: 'chips' }, h('span', { class: `chip imp-${a.impact}`, text: t(`grow.impact.${a.impact}`) }), h('span', { class: 'chip chip-stage', text: t('grow.effort', { e: enumLabel('effort', a.effort) || a.effort.toLowerCase() }) })))))),
      r.risks.length > 0 && h('section', { class: 'res-card res-risks', 'aria-label': t('grow.risks') }, h('h3', { text: t('grow.risks') }), h('ul', { class: 'risk-list' }, r.risks.map((x) => h('li', { text: x }))))),
    h('div', { class: 'result-foot' },
      projectId && h('a', { class: 'btn btn-quiet', href: `#/projects/${encodeURIComponent(projectId)}?tab=mentor` }, icon('brain', { size: 20 }), t('grow.askMentor')),
      h('p', { class: 'hint', style: 'margin:0', text: t('grow.saveNote') })));
}

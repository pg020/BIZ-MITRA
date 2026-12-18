// One growth report: graph, health score, areas, next steps and risks. Used by the dashboard and the Analysis page.
import { h, icon, notice, formatDate, formatINR, richText, enumLabel } from './ui.js';
import { t } from './i18n.js';
import { lineChart, gauge, areaBars } from './charts.js';
import { liftPercent, perDay } from './growth.js';

const AREAS = ['marketing', 'operations', 'finance', 'customers', 'product'];

/** cleanups: the page's list of functions to run when it goes away. */
export function growthView(data, { projectId, cleanups }) {
  const r = data.result, local = data.source !== 'GEMINI';
  const labels = [t('grow.now'), ...r.baseline.map((_, i) => t('grow.m', { n: i + 1 }))];
  const tipLabels = [t('grow.now'), ...r.baseline.map((_, i) => t('grow.month', { n: i + 1 }))];
  const start = data.inputs.revenue ?? r.baseline[0];
  const chart = lineChart({ labels, tipLabels, base: [start, ...r.baseline], better: [start, ...r.improved], baseName: t('grow.base'), betterName: t('grow.better'), ariaLabel: t('grow.chartLabel'), caption: t('grow.tableCaption'), width: 960, height: 580 });
  cleanups.push(chart.destroy);
  const g = gauge(r.healthScore, { label: t('grow.health'), outOf: t('grow.of100') });
  cleanups.push(g.destroy);
  const areaItems = AREAS.filter((k) => r.areas[k] !== undefined).map((k) => ({ label: t(`grow.area.${k}`), value: r.areas[k] }));
  const bars = areaItems.length ? areaBars(areaItems) : null;
  if (bars) cleanups.push(bars.destroy);
  const extraM6 = Math.max(0, Math.round(r.improved[5] - r.baseline[5]));
  const day = (monthly) => h('span', { text: t('grow.perDay', { amount: formatINR(perDay(monthly)) }) });
  return h('div', { class: 'res' },
    local && notice('warn', t('grow.localNote')),
    h('div', { class: 'res-grid' },
      h('section', { class: 'res-card res-chart', 'aria-label': t('grow.forecast') },
        h('div', { class: 'row-between' }, h('h3', { text: t('grow.forecast') }), h('span', { class: 'chip', text: t('grow.estimate') }), h('span', { class: 'lift-badge' }, icon('trend', { size: 16 }), t('grow.lift', { n: liftPercent(r) }))),
        h('div', { class: 'chart-summary' },
          h('div', { class: 'chart-stat' }, h('span', { text: t('grow.today') }), h('strong', { text: formatINR(start) }), day(start)),
          h('div', { class: 'chart-stat' }, h('span', { text: t('grow.month6Base') }), h('strong', { text: formatINR(r.baseline[5]) }), day(r.baseline[5])),
          h('div', { class: 'chart-stat is-up' }, h('span', { text: t('grow.month6Better') }), h('strong', { text: formatINR(r.improved[5]) }), extraM6 > 0 ? h('span', { text: t('grow.extraMonthly', { amount: formatINR(extraM6) }) }) : day(r.improved[5]))),
        chart,
        h('div', { class: 'legend-row' }, h('span', {}, h('i', { class: 'lg-up' }), t('grow.better')), h('span', {}, h('i', { class: 'lg-base' }), t('grow.base'))),
        h('p', { class: 'hint res-unit', text: t('grow.unit') })),
      h('section', { class: 'res-card res-side', 'aria-label': t('grow.health') },
        h('span', { class: `src-badge ${local ? '' : 'ai'}` }, icon(local ? 'info' : 'spark', { size: 14 }), local ? t('grow.byLocal') : t('grow.byGemini'), ` · ${t('grow.updated', { date: formatDate(data.at) })}`),
        g, h('h3', { class: 'res-h', text: t('grow.health') }),
        r.summary && h('p', { class: 'summary-text' }, richText(r.summary)),
        bars && h('div', { class: 'res-bars' }, h('h3', { text: t('grow.areas') }), bars),
        h('div', { class: 'res-sug' }, h('h3', {}, icon('spark', { size: 18 }), t('grow.sug')),
          h('ul', {}, r.actions.slice(0, 3).map((a) => h('li', {}, h('span', {}, h('b', { text: a.title }), a.detail && h('small', {}, richText(a.detail))), h('span', { class: `chip imp-${a.impact}`, text: t(`grow.impact.${a.impact}`) }))),
            ['grow.sug.tip1', 'grow.sug.tip2'].slice(0, Math.max(0, 3 - r.actions.length)).map((k) => h('li', { class: 'is-tip' }, h('span', { text: t(k) })))))),
      h('section', { class: 'res-card res-actions', 'aria-label': t('grow.actions') }, h('h3', { text: t('grow.actions') }),
        h('ol', { class: 'action-list' }, r.actions.map((a) => h('li', { class: 'action' },
          h('h4', { text: a.title }), a.detail && h('p', {}, richText(a.detail)),
          h('div', { class: 'chips' }, h('span', { class: `chip imp-${a.impact}`, text: t(`grow.impact.${a.impact}`) }), h('span', { class: 'chip chip-stage', text: t('grow.effort', { e: enumLabel('effort', a.effort) || a.effort.toLowerCase() }) })))))),
      r.risks.length > 0 && h('section', { class: 'res-card res-risks', 'aria-label': t('grow.risks') }, h('h3', { text: t('grow.risks') }), h('ul', { class: 'risk-list' }, r.risks.map((x) => h('li', { text: x }))))),
    h('div', { class: 'result-foot' },
      projectId && h('a', { class: 'btn btn-quiet', href: `#/projects/${encodeURIComponent(projectId)}?tab=mentor` }, icon('brain', { size: 20 }), t('grow.askMentor')),
      h('p', { class: 'hint', style: 'margin:0', text: t('grow.saveNote') })));
}

// Dependency-free SVG charts (theme-aware through CSS variables). All text goes through textContent.
import { h, nextId, prefersReducedMotion } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  kids.flat().forEach((c) => c && el.append(c));
  return el;
};
const compact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const inrCompact = (n) => compact.format(n);
export const inrFull = (n) => full.format(n);

/** Add `.in` when the element scrolls into view (immediately under reduced motion). */
export function onVisible(el, cb = () => el.classList.add('in')) {
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) { requestAnimationFrame(() => cb()); return () => {}; }
  const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { cb(); io.disconnect(); } }, { threshold: 0.25 });
  io.observe(el);
  return () => io.disconnect();
}

function niceTicks(min, max, count = 4) {
  const span = Math.max(max - min, 1);
  const raw = span / count, pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((x) => x >= raw);
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out = []; for (let v = lo; v <= hi + step / 2; v += step) out.push(v);
  return out;
}
// Smooth monotone-ish curve through points (Catmull-Rom → cubic Bézier).
function smooth(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** Two-series line chart: dashed "baseline" vs gradient "better". labels/base/better have equal length. */
export function lineChart({ labels, tipLabels, base, better, baseName, betterName, ariaLabel, caption, height = 380, width = 760 }) {
  const W = width, H = height, L = 68, R = 28, T = 28, B = 36;
  const all = [...base, ...better];
  const ticks = niceTicks(Math.min(...all) * 0.9, Math.max(...all) * 1.06);
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const x = (i) => L + (i * (W - L - R)) / (labels.length - 1);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const pb = base.map((v, i) => [x(i), y(v)]), pu = better.map((v, i) => [x(i), y(v)]);
  const id = nextId('ch');
  const defs = s('defs', {},
    s('linearGradient', { id: `${id}-l`, x1: 0, x2: 1, y1: 0, y2: 0 }, s('stop', { offset: '0%', style: 'stop-color:var(--g1)' }), s('stop', { offset: '55%', style: 'stop-color:var(--g2)' }), s('stop', { offset: '100%', style: 'stop-color:var(--g3)' })),
    s('linearGradient', { id: `${id}-a`, x1: 0, x2: 0, y1: 0, y2: 1 }, s('stop', { offset: '0%', style: 'stop-color:var(--g2);stop-opacity:.9' }), s('stop', { offset: '100%', style: 'stop-color:var(--g2);stop-opacity:0' })));
  const grid = ticks.map((v) => s('g', {}, s('line', { class: 'chart-grid', x1: L, x2: W - R, y1: y(v), y2: y(v) }), s('text', { class: 'chart-axis', x: L - 8, y: y(v) + 5, 'text-anchor': 'end' })));
  grid.forEach((g, i) => { g.lastChild.textContent = compact.format(ticks[i]); });
  const xl = labels.map((lb, i) => { const t = s('text', { class: 'chart-axis', x: x(i), y: H - 10, 'text-anchor': 'middle' }); t.textContent = lb; return t; });
  const upD = smooth(pu), baseD = smooth(pb);
  const area = s('path', { class: 'chart-area', d: `${upD} L${pu[pu.length - 1][0]},${H - B} L${pu[0][0]},${H - B} Z`, style: `fill:url(#${id}-a)` });
  const baseLine = s('path', { class: 'chart-base', d: baseD });
  const upLine = s('path', { class: 'chart-up', d: upD, pathLength: 1, style: `stroke:url(#${id}-l)` });
  const ptsBase = pb.map(([px, py]) => s('circle', { cx: px, cy: py, r: 3.5, fill: 'var(--muted)', opacity: '0.75' }));
  const ptsUp = pu.map(([px, py]) => s('circle', { cx: px, cy: py, r: 4.5, fill: 'var(--bg)', stroke: 'var(--g2)', 'stroke-width': 2.5 }));
  const endBetter = s('text', { class: 'chart-pt-label', x: pu[pu.length - 1][0] - 4, y: Math.max(16, pu[pu.length - 1][1] - 12), 'text-anchor': 'end' });
  endBetter.textContent = compact.format(better[better.length - 1]);
  const endBase = s('text', { class: 'chart-axis', x: pb[pb.length - 1][0] - 4, y: Math.min(H - B - 6, pb[pb.length - 1][1] + 18), 'text-anchor': 'end' });
  endBase.textContent = compact.format(base[base.length - 1]);
  const cursor = s('line', { class: 'chart-cursor', y1: T, y2: H - B });
  const dotB = s('circle', { class: 'chart-dot', r: 5, style: 'stroke:var(--muted)' }), dotU = s('circle', { class: 'chart-dot', r: 6 });
  const hit = s('rect', { class: 'chart-hit', x: L, y: T, width: W - L - R, height: H - T - B });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': ariaLabel, focusable: 'false' }, defs, grid, xl, area, baseLine, upLine, ptsBase, ptsUp, endBetter, endBase, cursor, dotB, dotU, hit);

  const tip = h('div', { class: 'chart-tip', 'aria-hidden': 'true' });
  const table = h('table', { class: 'sr-only' }, h('caption', { text: caption }),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: '' }), h('th', { scope: 'col', text: baseName }), h('th', { scope: 'col', text: betterName }))),
    h('tbody', {}, labels.map((lb, i) => h('tr', {}, h('th', { scope: 'row', text: tipLabels?.[i] || lb }), h('td', { text: inrFull(base[i]) }), h('td', { text: inrFull(better[i]) })))));
  const wrap = h('div', { class: 'chart', tabindex: '0' }, svg, tip, table);
  let active = -1;
  const show = (i) => {
    active = Math.max(0, Math.min(labels.length - 1, i));
    cursor.setAttribute('x1', x(active)); cursor.setAttribute('x2', x(active));
    dotB.setAttribute('cx', x(active)); dotB.setAttribute('cy', y(base[active]));
    dotU.setAttribute('cx', x(active)); dotU.setAttribute('cy', y(better[active]));
    [cursor, dotB, dotU].forEach((n) => n.classList.add('show'));
    tip.replaceChildren(h('b', { text: tipLabels?.[active] || labels[active] }),
      h('span', {}, h('em', { text: betterName }), h('strong', { text: inrFull(better[active]) })),
      h('span', {}, h('em', { text: baseName }), h('strong', { text: inrFull(base[active]) })));
    tip.style.left = `${Math.min(86, Math.max(14, (x(active) / W) * 100))}%`;
    tip.style.top = `${(Math.min(y(better[active]), y(base[active])) / H) * 100}%`;
    tip.style.transform = 'translate(-50%, calc(-100% - 12px))';
    tip.classList.add('show');
  };
  const hide = () => { [cursor, dotB, dotU].forEach((n) => n.classList.remove('show')); tip.classList.remove('show'); };
  hit.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    show(Math.round(((px - L) / (W - L - R)) * (labels.length - 1)));
  });
  hit.addEventListener('pointerleave', hide);
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show((active < 0 ? 0 : active) + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === 'Escape') hide();
  });
  wrap.addEventListener('blur', hide);
  const stop = onVisible(wrap);
  wrap.destroy = stop;
  return wrap;
}

/** Ring gauge 0–100. */
export function gauge(score, { label, outOf }) {
  const id = nextId('g');
  const v = Math.max(0, Math.min(100, Math.round(score)));
  const svg = s('svg', { viewBox: '0 0 140 140', 'aria-hidden': 'true' },
    s('defs', {}, s('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, s('stop', { offset: '0%', style: 'stop-color:var(--g1)' }), s('stop', { offset: '50%', style: 'stop-color:var(--g2)' }), s('stop', { offset: '100%', style: 'stop-color:var(--g3)' }))),
    s('circle', { class: 'gauge-track', cx: 70, cy: 70, r: 58 }),
    s('circle', { class: 'gauge-fill', cx: 70, cy: 70, r: 58, pathLength: 1, style: `stroke:url(#${id})` }));
  const el = h('div', { class: 'gauge', role: 'img', 'aria-label': `${label}: ${v} ${outOf}`, style: `--off:${(1 - v / 100).toFixed(3)}` }, svg,
    h('div', { class: 'gauge-num', 'aria-hidden': 'true' }, h('b', { text: String(v) }), h('span', { text: outOf })));
  el.destroy = onVisible(el);
  return el;
}

/** Labelled horizontal bars, 0–100. items: [{label, value}] */
export function areaBars(items) {
  const ul = h('ul', { class: 'area-bars' }, items.map((it, i) => h('li', {},
    h('span', { text: it.label }),
    h('div', { class: 'bar', role: 'img', 'aria-label': `${it.label}: ${it.value}/100`, style: `--w:${Math.max(0, Math.min(100, it.value))}%;--d:${(i * 0.08).toFixed(2)}s` }, h('span')),
    h('b', { text: String(Math.round(it.value)) }))));
  ul.destroy = onVisible(ul);
  return ul;
}

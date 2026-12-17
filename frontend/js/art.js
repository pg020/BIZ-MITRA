// Decorative SVG illustrations (logo, shop fronts, map, soft waves). Built node by node, no innerHTML.
// Colours come from the --art-* tokens in css/app.css, so both themes work. Always aria-hidden.
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'fill' || k === 'stroke') el.style.setProperty(k, v);
    else el.setAttribute(k, String(v));
  }
  kids.flat(Infinity).forEach((c) => c && el.append(c));
  return el;
}
const v = (name) => `var(--art-${name})`;
const rect = (x, y, width, height, fill, rx = 0) => s('rect', { x, y, width, height, rx, fill });
const circle = (cx, cy, r, fill) => s('circle', { cx, cy, r, fill });
const path = (d, fill) => s('path', { d, fill });
const line = (d, stroke, w = 3) => s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

/* what stands in the shop window, by business category */
const GOODS = {
  FOOD: () => [0, 1, 2].map((i) => [path(`M${116 + i * 19} 96 h13 l-2 13 h-9z`, v('gold')), line(`M${122 + i * 19} 91 q-3 -4 0 -7`, v('line'), 2)]),
  RETAIL: () => [rect(115, 98, 15, 12, v('gold'), 1), rect(133, 92, 15, 18, v('leaf'), 1), rect(151, 100, 15, 10, v('pot'), 1), rect(118, 88, 10, 9, v('trim'), 1)],
  MANUFACTURING: () => [circle(132, 98, 10, v('line')), circle(132, 98, 4, v('glass')), circle(152, 101, 8, v('gold')), circle(152, 101, 3, v('glass'))],
  SERVICE: () => [line('M128 108 v-12 l8 -8 M128 96 l-7 -6', v('line')), circle(153, 98, 9, v('gold')), line('M153 93 v5 l4 2', v('line'), 2)],
  OTHER: () => [path('M140 84 l4.5 9 10 1.4 -7.2 7 1.7 9.8 -9 -4.6 -9 4.6 1.7 -9.8 -7.2 -7 10 -1.4z', v('gold'))],
};
const KIND = { TEA_CHAI_STALL: 'FOOD', BAKERY_SWEETS: 'FOOD', RESTAURANT_TIFFIN: 'FOOD', DAIRY_MILK: 'FOOD', VEGETABLES_FRUITS: 'FOOD', KIRANA_GROCERY: 'RETAIL', CLOTHING_TAILORING: 'RETAIL', MEDICAL_PHARMACY: 'RETAIL', HARDWARE_PAINTS: 'RETAIL', STATIONERY_PRINTING: 'RETAIL', SALON_BEAUTY: 'SERVICE', COACHING_TUITION: 'SERVICE', MOBILE_ELECTRONICS: 'SERVICE', AUTO_GARAGE: 'MANUFACTURING' };
const AWNING = { FOOD: 'orange', RETAIL: 'leaf', MANUFACTURING: 'line', SERVICE: 'gold', OTHER: 'leaf' };

/* a street corner: skyline, trees, a corner shop with a striped awning, and a map pin */
const tower = (x, y, w, hgt) => [rect(x, y, w, hgt, v('city'), 2), Array.from({ length: Math.floor(hgt / 12) }, (_, r) => Array.from({ length: Math.floor(w / 9) }, (__, c) => rect(x + 4 + c * 9, y + 6 + r * 12, 4, 6, v('win'), 1)))];
const tree = (x, y, r) => [rect(x - 2, y, 4, 26, v('trunk'), 1), circle(x, y - r * 0.5, r, v('leaf')), circle(x - r * 0.75, y + 2, r * 0.75, v('leaf2')), circle(x + r * 0.75, y + 2, r * 0.75, v('leaf'))];
const PIN = 'M0 0 C-5 -10 -16 -18 -16 -30 A16 16 0 0 1 16 -30 C16 -18 5 -10 0 0Z';
const pin = (x, y, k = 1) => s('g', { transform: `translate(${x} ${y}) scale(${k})` }, s('ellipse', { cx: 0, cy: 1, rx: 12, ry: 4, fill: v('hill2') }), path(PIN, v('pin')), circle(0, -30, 6.5, v('wall')));

/** Painted shop scene for the light theme's project cards (the picture is set in css/app.css, so dark never downloads it). */
export function shopPhoto(category = 'OTHER') {
  const el = document.createElement('div');
  el.className = `pc-photo is-${(GOODS[category] ? category : KIND[category] || 'OTHER').toLowerCase()}`;
  return el;
}
/** Open folder, solid: the light theme's Projects heading. */
export const folderArt = () => s('svg', { viewBox: '0 0 48 40', width: 48, height: 40, class: 'folder-art', 'aria-hidden': 'true', focusable: 'false' },
  path('M6 1 H17 C19 1 20 1.600 21.200 3 L24 6.500 H37 C40 6.500 42 8.500 42 11 V13 H13 C9.500 13 7.500 15 7 18 L5.500 27 V36 C2.500 35.500 1 33.500 1 31 V6 C1 3 3 1 6 1Z', 'currentColor'),
  path('M14 16 H44 C46.500 16 47.600 18 47 20 L42.500 35 C41.600 38 40 39 37 39 H9 C7.500 39 6.800 38 7 36.500 L10 19.500 C10.400 17 11.500 16 14 16Z', 'currentColor'));
/** Theme button: a solid sun and a crescent moon. */
export const sunArt = () => s('svg', { viewBox: '0 0 24 24', width: 26, height: 26, class: 'i-sun', 'aria-hidden': 'true', focusable: 'false' },
  circle(12, 12, 5, 'currentColor'), line('M12 2.200 V4 M12 20 V21.800 M2.200 12 H4 M20 12 H21.800 M5.100 5.100 L6.300 6.300 M17.700 17.700 L18.900 18.900 M5.100 18.900 L6.300 17.700 M17.700 6.300 L18.900 5.100', 'currentColor', 1.9));
export const moonArt = () => s('svg', { viewBox: '0 0 24 24', width: 24, height: 24, class: 'i-moon', 'aria-hidden': 'true', focusable: 'false' },
  path('M20.600 14.600 A9 9 0 1 1 9.400 3.400 A7.300 7.300 0 0 0 20.600 14.600Z', 'currentColor'), path('M17 3.200 l.9 2.100 2.100 .9 -2.100 .9 -.9 2.100 -.9 -2.100 -2.100 -.9 2.100 -.9Z', 'currentColor'));

/** The corner shop; awning colour and goods change with the business category. */
export function shopArt(category = 'OTHER', cls = '') {
  const kind = GOODS[category] ? category : KIND[category] || 'OTHER';
  const awn = v(AWNING[kind]);
  const stripes = Array.from({ length: 9 }, (_, i) => {
    const x0 = 104 + i * 11.6, x1 = 94 + i * 14;
    return path(`M${x0} 58 H${x0 + 11.6} L${x1 + 14} 82 a7 5 0 0 1 -14 0Z`, i % 2 ? v('wall') : awn);
  });
  return s('svg', { viewBox: '0 0 320 140', class: `art art-shop ${cls}`.trim(), preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true', focusable: 'false' },
    rect(0, 0, 320, 140, v('sky')),
    path('M18 40 q8 -10 18 -4 q10 -8 18 4Z', v('cloud')), path('M120 22 q8 -9 18 -3 q10 -7 17 3Z', v('cloud')), path('M262 30 q8 -9 18 -3 q10 -7 17 3Z', v('cloud')),
    tower(30, 58, 24, 70), tower(58, 70, 18, 58), tower(196, 30, 30, 98), tower(230, 62, 22, 66), tower(276, 44, 24, 84), tower(300, 70, 20, 58),
    path('M0 112 C40 98 80 114 130 106 S240 96 320 108 V140 H0Z', v('hill2')),
    tree(16, 92, 15), tree(300, 96, 14), tree(246, 104, 10),
    rect(0, 124, 320, 16, v('ground')), path('M60 140 L96 124 H236 L276 140Z', v('path')),
    path('M74 66 L102 58 V126 L74 120Z', v('wall2')), rect(102, 56, 108, 70, v('wall'), 2), path('M70 62 L102 50 H214 V59 H102 L70 69Z', v('trim')),
    rect(120, 34, 66, 18, v('trim'), 4), line('M130 43 h46', v('wall'), 3), rect(80, 80, 14, 26, v('glass'), 1), line('M74 78 L100 72', awn, 6),
    rect(112, 86, 58, 26, v('glass'), 2), GOODS[kind](), rect(109, 112, 64, 10, v('trim'), 2), line('M114 117 h54', v('leaf2'), 2),
    rect(178, 84, 26, 42, v('door'), 2), rect(182, 89, 18, 18, v('glass'), 1), circle(200, 112, 1.6, v('gold')),
    stripes,
    [[96, 124], [218, 124]].map(([x, y]) => [rect(x - 5, y - 8, 10, 9, v('pot'), 2), circle(x, y - 13, 7, v('leaf')), circle(x - 4, y - 9, 4, v('leaf2'))]),
    pin(252, 112, 1.05));
}

/** Storefront with boxes and a pin: the "search first" / "nothing found" picture on Prices. */
export function storeArt() {
  const boxes = (x, y, k = 1) => s('g', { transform: `translate(${x} ${y}) scale(${k})` }, [[0, -14], [20, -14], [9, -28]].map(([a, b]) => [rect(a, b, 19, 14, v('box'), 1), rect(a + 7, b, 5, 14, v('box2')), line(`M${a} ${b} h19`, v('box2'), 1)]));
  const stripes = Array.from({ length: 8 }, (_, i) => path(`M${118 + i * 11} 62 h11 l-3 20 a5.5 4 0 0 1 -11 0Z`, i % 2 ? v('wall') : v('leaf')));
  return s('svg', { viewBox: '0 0 400 190', class: 'art-store', 'aria-hidden': 'true', focusable: 'false' },
    [[92, 92, 34], [140, 62, 34], [270, 60, 38], [318, 96, 30], [204, 50, 34]].map(([x, y, r]) => circle(x, y, r, v('mist'))), rect(70, 96, 270, 70, v('mist'), 30),
    s('ellipse', { cx: 204, cy: 167, rx: 170, ry: 7, fill: v('hill') }), line('M30 165 H376', v('hill2'), 2),
    rect(84, 112, 28, 52, v('hill'), 3), tree(62, 130, 13), tree(332, 136, 11),
    line('M96 78 l6 4 6 -4 M290 46 l6 4 6 -4 M318 70 l5 3 5 -3', v('hill2'), 2),
    path('M236 48 L300 66 V158 L236 166Z', v('wall2')), path('M108 58 L236 48 V166 L108 158Z', v('wall')),
    path('M104 46 L236 34 L304 56 V66 L236 47 L104 58Z', v('leaf')), path('M104 46 L236 34 V47 L104 58Z', v('leaf2')),
    path('M124 92 L166 90 V161 L124 158Z', v('trim')), path('M174 94 L222 93 V126 L174 126Z', v('trim')), line('M146 91 V160 M190 94 V126 M206 94 V126', v('wall'), 1.5), rect(170, 126, 56, 5, v('trim'), 1),
    path('M250 92 L276 96 V158 L250 163Z', v('trim')), path('M280 98 L294 100 V128 L280 127Z', v('trim')), line('M263 94 V160', v('wall'), 1.5),
    stripes, boxes(96, 168, 1.15), boxes(52, 166, 0.75), boxes(302, 166, 0.8), pin(204, 34, 0.7));
}

/** Growing bars with an arrow: the corner decoration on Licences. */
export const growthArt = () => s('svg', { viewBox: '0 0 180 100', class: 'art-growth', 'aria-hidden': 'true', focusable: 'false' },
  [[4, 60], [24, 74], [44, 62], [64, 68], [86, 56], [110, 40], [134, 50], [156, 24]].map(([x, y], i) => rect(x, y, 15, 96 - y, v(i % 3 === 1 ? 'mist2' : 'bar'), 2)),
  line('M2 97 H176', v('bar'), 3), line('M70 42 C100 42 122 30 138 12', v('bar'), 5), path('M128 8 L148 2 L144 22Z', v('bar')));

/** BIZ MITRA mark: rising bars and an arrow (colours come from .brand-art in CSS). */
export function brandMark(size = 40) {
  return s('svg', { viewBox: '0 0 48 48', width: size, height: size, class: 'brand-art', 'aria-hidden': 'true', focusable: 'false' },
    [[4, 32, 11], [14, 27, 16], [24, 22, 21], [34, 16, 27]].map(([x, y, hh], i) => rect(x, y, 7, hh, `var(--bm-${i % 2 ? 'b' : 'a'})`, 1.5)),
    line('M3 25 L14 17 L23 18 L37 7', 'var(--bm-arrow)', 4), path('M30 3 L45 1 L42 16Z', 'var(--bm-arrow)'), rect(2, 44.5, 41, 2.5, 'var(--bm-a)', 1));
}

/** Stand-in for the live map until the founder searches: a drawing, not real places. */
export function mapArt() {
  const road = (d, w = 5) => line(d, v('road'), w);
  const dot = (x, y) => s('g', { transform: `translate(${x} ${y}) scale(.5)` }, path(PIN, v('pin2')), circle(0, -30, 6, v('wall')));
  return s('svg', { viewBox: '0 0 360 200', class: 'art-map', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', focusable: 'false' },
    rect(0, 0, 360, 200, v('land')), path('M0 200 L0 120 L120 0 H175 L40 160 L30 200Z', v('river')), path('M220 0 H300 L260 60 L200 40Z', v('park')), path('M270 130 L360 100 V180 L300 200Z', v('park')), path('M90 130 L150 110 L170 160 L110 180Z', v('park')),
    road('M0 60 L360 150'), road('M60 200 L230 0'), road('M180 200 L330 0'), road('M0 170 L360 40'), road('M120 0 L360 90', 3), road('M0 100 L240 200', 3), road('M90 60 L200 200', 3), road('M260 0 L300 200', 3),
    s('ellipse', { cx: 182, cy: 122, rx: 46, ry: 22, fill: v('ring') }), s('ellipse', { cx: 182, cy: 120, rx: 28, ry: 13, fill: v('ring') }),
    dot(104, 78), dot(318, 46), dot(74, 150), dot(258, 132),
    s('g', { transform: 'translate(182 120) scale(1.7)' }, path(PIN, v('pin')),
      line('M-7 -33 l1.5 -4 h11 l1.5 4 M-7 -33 a2.3 2.3 0 0 0 4.6 0 a2.3 2.3 0 0 0 4.7 0 a2.3 2.3 0 0 0 4.7 0 M-5.5 -30 v6.5 h11 v-6.5', v('wall'), 1.5)));
}

/* Soft rising area behind the KPI cards: decoration only, it does not plot data. */
const WAVES = ['M0 56 C22 54 30 34 52 33 S78 36 92 22 S128 2 160 8', 'M0 56 C20 52 34 44 50 28 S74 30 92 16 S126 -2 160 14'];
export function waveArt(i = 0) {
  const d = WAVES[i % 2];
  return s('svg', { viewBox: '0 0 160 60', class: 'wave-art', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' },
    path(`${d} V60 H0Z`, v('wave')), line(d, v('waveline'), 1.8));
}

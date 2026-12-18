// The Biz AI robot. Static, trusted markup only. The big one waves; the small one is the picture next to each answer.
let n = 0;
const head = (g) => `
  <path d="M92 92a68 62 0 0 1 136 0" fill="none" stroke="url(#${g}d)" stroke-width="13" stroke-linecap="round"/>
  <rect x="84" y="52" width="152" height="118" rx="52" fill="url(#${g}w)"/>
  <path d="M104 78c10-17 28-22 46-22" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>
  <rect x="101" y="76" width="118" height="76" rx="33" fill="#072B21"/><rect x="101" y="76" width="118" height="38" rx="30" fill="#fff" opacity=".06"/>
  <g fill="none" stroke="#5CF2B4" stroke-width="7" stroke-linecap="round"><path d="M125 110q9-13 18 0"/><path d="M177 110q9-13 18 0"/><path d="M147 127q13 12 26 0"/></g>
  <rect x="66" y="86" width="27" height="50" rx="13" fill="url(#${g}d)"/><rect x="227" y="86" width="27" height="50" rx="13" fill="url(#${g}d)"/>
  <path d="M80 134c0 25 22 34 44 34" fill="none" stroke="url(#${g}d)" stroke-width="6" stroke-linecap="round"/><rect x="118" y="161" width="24" height="13" rx="6.500" fill="#0B6B4E"/>`;
const defs = (g) => `<defs>
  <linearGradient id="${g}w" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".62" stop-color="#EDF3EF"/><stop offset="1" stop-color="#C4D6CC"/></linearGradient>
  <linearGradient id="${g}d" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#1FA97B"/><stop offset="1" stop-color="#065F46"/></linearGradient>
  <linearGradient id="${g}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7D27E"/><stop offset="1" stop-color="#DB9E2E"/></linearGradient></defs>`;
const body = (g) => `
  <ellipse cx="160" cy="288" rx="92" ry="10" fill="#064E3B" opacity=".14"/>
  <path d="M100 214c-28 8-36 30-27 52" fill="none" stroke="#DDE8E1" stroke-width="25" stroke-linecap="round"/><circle cx="76" cy="268" r="15" fill="url(#${g}d)"/>
  <g class="rb-arm"><path d="M220 216c26-2 42-20 46-48" fill="none" stroke="#E6EEE9" stroke-width="25" stroke-linecap="round"/>
    <path d="M254 156c-9-12-3-20 5-17l-3-18c-1-9 10-10 12-2l3 14 1-19c1-9 12-8 12 1l-1 19 7-14c4-8 14-3 11 5l-9 25c-4 14-28 20-38 6z" fill="url(#${g}d)"/></g>
  <path d="M104 206c0-20 18-30 56-30s56 10 56 30v34c0 30-22 46-56 46s-56-16-56-46z" fill="url(#${g}w)"/>
  <path d="M122 214c0-10 12-15 38-15s38 5 38 15v14c0 12-14 19-38 19s-38-7-38-19z" fill="url(#${g}d)"/>
  <path d="M160 206l4.600 12.400L177 223l-12.400 4.600L160 240l-4.600-12.400L143 223l12.400-4.600z" fill="#EFFFF7"/>`;
const stars = (g) => `<g fill="url(#${g}s)"><path d="M42 64l6 17 17 6-17 6-6 17-6-17-17-6 17-6z"/><path d="M318 60l4.500 13 13 4.500-13 4.500-4.500 13-4.500-13-13-4.500 13-4.500z"/><path d="M322 214l5 14 14 5-14 5-5 14-5-14-14-5 14-5z"/></g>`;

export function robotArt({ small = false } = {}) {
  const g = `rb${++n}`;   // own gradient names, so a hidden robot cannot take the colours of a visible one
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', small ? '52 22 216 168' : '0 0 360 300');
  svg.setAttribute('class', small ? 'robot-s' : 'robot');
  svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  svg.innerHTML = small ? defs(g) + head(g) : defs(g) + body(g) + head(g) + stars(g);
  return svg;
}

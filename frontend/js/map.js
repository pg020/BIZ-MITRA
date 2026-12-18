// "Market map": shows businesses like the one the founder wants to open, near the place they name.
// Data: OpenStreetMap (Overpass + Nominatim). Map: Leaflet, vendored in /vendor/leaflet (no CDN).
// Everything from the network goes through textContent / DOM nodes, never innerHTML.
import { h, icon, notice, mount, errorText } from './ui.js';
import { t, uiLang } from './i18n.js';
import { norm } from './voice-intents.js';
import { api } from './api.js';
import { extractJson } from './growth.js';

const T = (id, en, hi, tags, kw) => ({ id, label: { en, hi }, tags, kw });
export const TYPES = [
  T('sweets', 'Sweet shop', 'मिठाई की दुकान', [['shop', 'confectionery'], ['shop', 'pastry']], ['sweet', 'mithai', 'halwai', 'मिठाई', 'हलवाई', 'মিষ্টি', 'స్వీట్', 'இனிப்பு', 'મીઠાઈ', 'ಸಿಹಿ', 'മധുര', 'ਮਿਠਿਆਈ', 'ମିଠା', 'مٹھائی']),
  T('tea', 'Tea / chai stall', 'चाय की दुकान', [['amenity', 'cafe'], ['shop', 'tea']], ['tea', 'chai', 'चाय', 'চা', 'టీ', 'டீ', 'ચા', 'ಚಹಾ', 'ചായ', 'ਚਾਹ', 'ଚା', 'چائے']),
  T('restaurant', 'Restaurant / dhaba', 'रेस्टोरेंट / ढाबा', [['amenity', 'restaurant'], ['amenity', 'fast_food']], ['restaurant', 'dhaba', 'hotel', 'food', 'tiffin', 'रेस्टोरेंट', 'ढाबा', 'खाना', 'होटल', 'রেস্তোরাঁ', 'రెస్టారెంట్', 'உணவகம்', 'રેસ્ટોરન્ટ', 'ರೆಸ್ಟೋರೆಂಟ್', 'റെസ്റ്റോറന്റ്', 'ਰੈਸਟੋਰੈਂਟ', 'ରେଷ୍ଟୁରାଣ୍ଟ', 'ریستوراں', 'ہوٹل']),
  T('grocery', 'Grocery / kirana', 'किराना दुकान', [['shop', 'convenience'], ['shop', 'supermarket'], ['shop', 'general']], ['grocery', 'kirana', 'provision', 'किराना', 'राशन', 'মুদি', 'కిరాణా', 'மளிகை', 'કરિયાણા', 'ದಿನಸಿ', 'പലചരക്ക്', 'ਕਰਿਆਨਾ', 'ମୁଦି', 'کرانہ']),
  T('bakery', 'Bakery', 'बेकरी', [['shop', 'bakery']], ['bakery', 'cake', 'बेकरी', 'केक', 'বেকারি', 'బేకరీ', 'பேக்கரி', 'બેકરી', 'ಬೇಕರಿ', 'ബേക്കറി', 'ਬੇਕਰੀ', 'ବେକେରୀ', 'بیکری']),
  T('tailor', 'Tailor / boutique', 'दर्जी / बुटीक', [['shop', 'tailor'], ['shop', 'boutique']], ['tailor', 'stitching', 'boutique', 'दर्जी', 'सिलाई', 'বুটিক', 'టైలర్', 'தையல்', 'દરજી', 'ಟೈಲರ್', 'തയ്യൽ', 'ਦਰਜ਼ੀ', 'ଦର୍ଜି', 'درزی']),
  T('clothes', 'Clothes shop', 'कपड़े की दुकान', [['shop', 'clothes'], ['shop', 'fabric']], ['clothes', 'garment', 'cloth', 'कपड़े', 'कपड़ा', 'জামা', 'బట్టలు', 'துணி', 'કપડાં', 'ಬಟ್ಟೆ', 'വസ്ത്ര', 'ਕੱਪੜੇ', 'ଲୁଗା', 'کپڑے']),
  T('salon', 'Salon / parlour', 'सैलून / पार्लर', [['shop', 'hairdresser'], ['shop', 'beauty']], ['salon', 'parlour', 'parlor', 'beauty', 'barber', 'सैलून', 'पार्लर', 'नाई', 'সেলুন', 'సెలూన్', 'சலூன்', 'સલૂન', 'ಸಲೂನ್', 'സലൂൺ', 'ਸੈਲੂਨ', 'ସେଲୁନ', 'سیلون']),
  T('pharmacy', 'Medical store', 'मेडिकल स्टोर', [['amenity', 'pharmacy']], ['pharmacy', 'medical', 'medicine', 'chemist', 'मेडिकल', 'दवा', 'ফার্মেসি', 'ఫార్మసీ', 'மருந்தகம்', 'ફાર્મસી', 'ಔಷಧ', 'ഫാർമസി', 'ਦਵਾਈ', 'ଔଷଧ', 'دوا']),
  T('mobile', 'Mobile / electronics', 'मोबाइल / इलेक्ट्रॉनिक्स', [['shop', 'mobile_phone'], ['shop', 'electronics']], ['mobile', 'phone', 'electronics', 'मोबाइल', 'फोन', 'মোবাইল', 'మొబైల్', 'மொபைல்', 'મોબાઇલ', 'ಮೊಬೈಲ್', 'മൊബൈൽ', 'ਮੋਬਾਈਲ', 'ମୋବାଇଲ', 'موبائل']),
  T('vegetables', 'Vegetables & fruit', 'सब्ज़ी / फल', [['shop', 'greengrocer'], ['amenity', 'marketplace']], ['vegetable', 'fruit', 'sabzi', 'सब्ज़ी', 'सब्जी', 'फल', 'সবজি', 'కూరగాయ', 'காய்கறி', 'શાકભાજી', 'ತರಕಾರಿ', 'പച്ചക്കറി', 'ਸਬਜ਼ੀ', 'ପନିପରିବା', 'سبزی']),
  T('dairy', 'Dairy / milk', 'डेयरी / दूध', [['shop', 'dairy'], ['shop', 'farm']], ['dairy', 'milk', 'डेयरी', 'दूध', 'দুধ', 'పాలు', 'பால்', 'દૂધ', 'ಹಾಲು', 'പാൽ', 'ਦੁੱਧ', 'କ୍ଷୀର', 'دودھ']),
  T('hardware', 'Hardware / paint', 'हार्डवेयर', [['shop', 'hardware'], ['shop', 'doityourself'], ['shop', 'paint']], ['hardware', 'tools', 'paint', 'हार्डवेयर', 'औज़ार']),
  T('stationery', 'Stationery / books', 'स्टेशनरी / किताबें', [['shop', 'stationery'], ['shop', 'books'], ['shop', 'copyshop']], ['stationery', 'book', 'photocopy', 'स्टेशनरी', 'किताब']),
  T('garage', 'Garage / repair', 'गैराज / मरम्मत', [['shop', 'car_repair'], ['shop', 'motorcycle_repair'], ['shop', 'motorcycle']], ['garage', 'repair', 'mechanic', 'bike', 'गैराज', 'मैकेनिक', 'मरम्मत', 'গ্যারেজ', 'గ్యారేజ్', 'கேரேஜ்', 'ગેરેજ', 'ಗ್ಯಾರೇಜ್', 'ഗാരേജ്', 'ਗੈਰਾਜ', 'ଗ୍ୟାରେଜ', 'گیراج']),
  T('gym', 'Gym / fitness', 'जिम', [['leisure', 'fitness_centre']], ['gym', 'fitness', 'जिम', 'জিম', 'జిమ్', 'ஜிம்', 'જિમ', 'ಜಿಮ್', 'ജിം', 'ਜਿਮ', 'ଜିମ', 'جم']),
  T('tuition', 'Tuition / coaching', 'ट्यूशन / कोचिंग', [['amenity', 'school'], ['amenity', 'college'], ['office', 'educational_institution']], ['tuition', 'coaching', 'school', 'ट्यूशन', 'कोचिंग', 'টিউশন', 'ట్యూషన్', 'டியூஷன்', 'ટ્યુશન', 'ಟ್ಯೂಷನ್', 'ട്യൂഷൻ', 'ਟਿਊਸ਼ਨ', 'ଟ୍ୟୁସନ', 'ٹیوشن']),
  T('jewellery', 'Jewellery', 'ज्वेलरी', [['shop', 'jewelry']], ['jewel', 'gold', 'ज्वेलरी', 'गहने', 'सोना']),
  T('laundry', 'Laundry / iron', 'लॉन्ड्री / प्रेस', [['shop', 'laundry'], ['shop', 'dry_cleaning']], ['laundry', 'dry clean', 'लॉन्ड्री', 'धोबी']),
  T('flowers', 'Flower shop', 'फूल की दुकान', [['shop', 'florist']], ['flower', 'florist', 'फूल', 'ফুল', 'పూలు', 'பூ', 'ફૂલ', 'ಹೂವು', 'പൂ', 'ਫੁੱਲ', 'ଫୁଲ', 'پھول']),
  T('cafe', 'Café', 'कैफ़े', [['amenity', 'cafe']], ['cafe', 'coffee', 'कैफे', 'कॉफी']),
];
export const typeLabel = (ty) => ty.label[uiLang()] || ty.label.en;
const asciiHit = (text, k) => new RegExp(`(^| )${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text);
export function detectType(text) {
  const n = norm(text);
  if (!n) return null;
  let best = null, score = 0;
  for (const ty of TYPES) {
    const s = ty.kw.reduce((a, k) => { const nk = norm(k); return a + ((/^[a-z0-9 ]+$/.test(nk) ? asciiHit(n, nk) : n.includes(nk)) ? 1 : 0); }, 0);
    if (s > score) { best = ty; score = s; }
  }
  return best;
}

/* ---------- Leaflet (local copy) ---------- */
let leafletReady = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletReady) leafletReady = new Promise((resolve, reject) => {
    const css = h('link', { rel: 'stylesheet', href: 'vendor/leaflet/leaflet.css' });
    const js = h('script', { src: 'vendor/leaflet/leaflet.js' });
    js.onload = () => resolve(window.L); js.onerror = () => { leafletReady = null; reject(new Error('leaflet')); };
    document.head.append(css, js);
  });
  return leafletReady;
}

/* ---------- data ---------- */
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
export async function geocode(q) {
  const u = new URL('https://nominatim.openstreetmap.org/search');
  u.search = new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'in', q }).toString();
  const r = await fetch(u, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('geocode');
  const a = await r.json();
  const lat = num(a?.[0]?.lat), lon = num(a?.[0]?.lon);
  return lat === null || lon === null ? null : { lat, lon, name: String(a[0].display_name || q) };
}
async function nearby(ty, lat, lon, radius) {
  const body = `[out:json][timeout:20];(${ty.tags.map(([k, v]) => `nwr["${k}"="${v}"](around:${radius},${lat},${lon});`).join('')});out center 60;`;
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `data=${encodeURIComponent(body)}` });
  if (!r.ok) throw new Error('overpass');
  const j = await r.json();
  const seen = new Set();
  return (j.elements || []).map((e) => {
    const la = num(e.lat ?? e.center?.lat), lo = num(e.lon ?? e.center?.lon), tg = e.tags || {};
    if (la === null || lo === null) return null;
    return { id: `${e.type}${e.id}`, name: String(tg.name || tg['name:en'] || typeLabel(ty)).slice(0, 100), addr: [tg['addr:housename'], tg['addr:street'], tg['addr:suburb'], tg['addr:city']].filter(Boolean).join(', ').slice(0, 140), lat: la, lon: lo };
  }).filter((p) => p && !seen.has(p.id) && seen.add(p.id));
}
const rad = (d) => (d * Math.PI) / 180;
export function distanceKm(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
export const competition = (n) => (n <= 3 ? 'low' : n <= 10 ? 'mid' : 'high');
const fmtDist = (km) => (km < 1 ? `${Math.round(km * 10) * 100} m` : `${km.toFixed(1)} km`);

/** Ask Gemini (via mentor chat) which type fits, when the local word list finds nothing. */
async function aiType(text, projectId) {
  if (!projectId || !text) return null;
  try {
    const r = await api.chatSend(projectId, { message: `[BUSINESS_TYPE] Which kind of shop is this? "${text.slice(0, 300)}"\nChoose one id: ${TYPES.map((x) => x.id).join(', ')}. Reply ONLY JSON like {"type":"bakery"} or {"type":"none"}.`, inputMode: 'TEXT' });
    const id = extractJson(r?.reply)?.type;
    return TYPES.find((x) => x.id === id) || null;
  } catch { return null; }
}

/**
 * createMapPanel({ getIdea, getPlace, getProjectId })
 *  getIdea(): text the founder said/typed about their business   getPlace(): suggested place text
 */
export function createMapPanel({ getIdea = () => '', getPlace = () => '', getProjectId = () => null } = {}) {
  const RADIUS = 3000;
  let chosen = null, auto = true, map = null, layer = null, me = null, busy = false, dead = false;
  // one search bar: any kind of business in words, and a place
  const biz = h('input', { type: 'search', name: 'business', class: 'ms-input', autocomplete: 'off', enterkeyhint: 'search', placeholder: t('map.type'), 'aria-label': t('map.type') });
  const place = h('input', { type: 'text', name: 'place', class: 'ms-input', autocomplete: 'off', enterkeyhint: 'search', placeholder: t('map.where'), 'aria-label': t('map.where') });
  const status = h('div', { 'aria-live': 'polite' });
  const mapBox = h('div', { class: 'map-box' }, h('div', { class: 'map-empty' }, icon('pin', { size: 40 }), h('p', { text: t('map.sub') })));
  const results = h('div');
  const goBtn = h('button', { type: 'submit', class: 'btn btn-primary ms-go' }, icon('search', { size: 20 }), t('common.search'));
  const meBtn = h('button', { type: 'button', class: 'ms-me', title: t('map.useMe'), 'aria-label': t('map.useMe') }, icon('target', { size: 20 }));
  const note = h('p', { class: 'hint ms-note', text: '' });
  biz.addEventListener('input', () => { auto = false; note.textContent = ''; });

  /** Fills the business box from what the founder already told us, until they type their own. */
  async function pickFromIdea() {
    if (!auto && biz.value.trim()) return;
    const text = getIdea();
    let ty = detectType(text);
    if (!ty) ty = await aiType(text, getProjectId());
    if (dead || !ty || (!auto && biz.value.trim())) return;
    chosen = ty; biz.value = typeLabel(ty); note.textContent = t('map.detected');
  }
  const setStatus = (el) => mount(status, el);

  async function search(coords) {
    if (busy) return;
    const typed = biz.value.trim(), ideaText = typed || getIdea().trim();
    chosen = detectType(typed) || (typed && chosen && typed === typeLabel(chosen) ? chosen : null) || (!typed ? detectType(ideaText) : null);
    if (!chosen && !ideaText) { setStatus(notice('warn', t('map.pickType'))); biz.focus(); return; }
    const where = place.value.trim();
    if (!coords && !where) { setStatus(notice('warn', t('map.needPlace'))); place.focus(); return; }
    busy = true; goBtn.disabled = meBtn.disabled = true;
    setStatus(h('p', { class: 'status status-saving', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), t('map.searching')));
    try {
      const bizLabel = chosen ? chosen.label.en : ideaText.split(/\s+/).slice(0, 6).join(' ');
      const placeQuery = coords ? `${coords.lat.toFixed(5)},${coords.lon.toFixed(5)}` : where;
      const gmapSearch = `${bizLabel} near ${placeQuery}`;
      const gmapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(gmapSearch)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
      const gmapExtUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gmapSearch)}`;

      try { map?.remove(); } catch { /* ignore */ }
      map = null;
      mount(mapBox, h('iframe', {
        class: 'gmap-frame',
        src: gmapEmbedUrl,
        title: gmapSearch,
        loading: 'lazy',
        referrerpolicy: 'no-referrer-when-downgrade',
        allowfullscreen: true,
      }));

      // Best-effort nearby list + competition badge from OpenStreetMap Overpass below Google Maps
      let places = [];
      let osmOk = false;
      if (chosen) {
        try {
          const here = coords || await geocode(where);
          if (here) {
            places = (await nearby(chosen, here.lat, here.lon, RADIUS)).map((p) => ({ ...p, km: distanceKm(here, p) })).sort((a, b) => a.km - b.km);
            osmOk = true;
          }
        } catch { /* Google Map embed still shows live nearby businesses */ }
      }
      if (dead) return;
      const lvl = competition(places.length), km = RADIUS / 1000;
      mount(results,
        h('div', { class: 'map-sum' },
          h('strong', { text: osmOk ? (places.length ? t('map.found', { n: places.length, km }) : t('map.none', { km })) : gmapSearch }),
          osmOk && h('span', { class: `comp-badge comp-${lvl}` }, t(`map.${lvl}`)),
          h('a', { class: 'btn btn-small btn-quiet', href: gmapExtUrl, target: '_blank', rel: 'noopener noreferrer' }, icon('map', { size: 16 }), t('sup.maps'))),
        places.length ? h('ul', { class: 'place-list' }, places.slice(0, 30).map((p) => h('li', {},
          h('button', {
            type: 'button',
            onclick: () => {
              const pinUrl = `https://maps.google.com/maps?q=${p.lat},${p.lon}&z=17&output=embed`;
              const fr = mapBox.querySelector('iframe.gmap-frame');
              if (fr) fr.src = pinUrl;
              mapBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            },
          }, h('span', {}, h('strong', { text: p.name }), p.addr && h('small', { text: p.addr })), h('span', { class: 'place-dist', text: fmtDist(p.km) }))))) : null);
      setStatus(null);
    } catch (e) {
      setStatus(notice('error', e?.message === 'geocode' || e instanceof TypeError ? t('map.err') : errorText(e)));
    } finally { busy = false; goBtn.disabled = meBtn.disabled = false; }
  }
  const bar = h('form', { class: 'map-search', role: 'search', onsubmit: (e) => { e.preventDefault(); search(); } },
    h('div', { class: 'ms-field' }, icon('search', { size: 20 }), biz),
    h('div', { class: 'ms-field' }, icon('pin', { size: 20 }), place, meBtn),
    goBtn);
  meBtn.addEventListener('click', () => {
    if (!navigator.geolocation) { setStatus(notice('warn', t('map.geoDenied'))); return; }
    navigator.geolocation.getCurrentPosition((pos) => search({ lat: pos.coords.latitude, lon: pos.coords.longitude }), () => setStatus(notice('warn', t('map.geoDenied'))), { timeout: 12000 });
  });

  const el = h('section', { class: 'panel map-panel', id: 'map-panel', 'aria-labelledby': 'map-h' },
    h('p', { class: 'grow-k grad-text', text: t('map.k') }), h('h2', { id: 'map-h', text: t('map.title') }), h('p', { class: 'hint', text: t('map.sub') }),
    h('div', { class: 'map-controls' }, bar, note),
    status, mapBox, results);
  const sug = getPlace(); if (sug) place.value = sug;
  return {
    el,
    /** call when the idea text or project changes */
    refresh() { if (!place.value && getPlace()) place.value = getPlace(); return pickFromIdea(); },
    destroy() { dead = true; try { map?.remove(); } catch { /* ignore */ } map = null; },
  };
}

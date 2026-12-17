// Inline "Speak to fill" entry point. It only opens the existing voice assistant: voice.js reads the fields on
// screen (or in the open popup), sends them to /api/voice/interpret and writes the answers back.
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { openVoice } from './voice.js';

export function speakToFill(cls = '') {
  return h('button', { type: 'button', class: `speak-btn ${cls}`.trim(), title: t('voice.fillHint'), onclick: () => openVoice() },
    h('span', { class: 'speak-ic' }, icon('mic', { size: 18 })), h('span', { text: t('voice.fill') }));
}
/** A one-line strip for the top of a form: what the mic does + the mic. */
export function fillBar(cls = '') {
  return h('div', { class: `fill-bar no-print ${cls}`.trim() }, h('p', { text: t('voice.fillHint') }), speakToFill());
}

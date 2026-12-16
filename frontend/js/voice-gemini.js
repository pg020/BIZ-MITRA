// Dedicated Gemini-powered voice command & form-filling bridge.
// Sends spoken transcript (or recorded audio) + current screen/form schema to POST /api/voice/interpret.
import { api } from './api.js';

export const GEMINI_VOICE_ENABLED = true;

export function collectScreenContext() {
  const modal = document.querySelector('dialog[open]:not(.voice-panel)');
  const scope = modal || document.getElementById('main') || document.body;
  const visibleFields = [];
  const seen = new Set();
  for (const el of scope.querySelectorAll('input, select, textarea')) {
    if (el.disabled || el.readOnly || el.type === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    const key = el.name || el.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);

    let label = el.getAttribute('aria-label') || '';
    if (!label && el.id) {
      const lbl = scope.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lbl) label = lbl.textContent.trim();
    }
    if (!label) {
      const wrap = el.closest('.field, .choice');
      const lbl = wrap?.querySelector('label, strong');
      if (lbl) label = lbl.textContent.trim();
    }
    if (!label) label = el.placeholder || key;

    const options = el.tagName === 'SELECT'
      ? [...el.options].filter((o) => o.value !== '').slice(0, 20).map((o) => ({ value: o.value, label: o.textContent.trim() }))
      : [];
    visibleFields.push({
      name: key,
      label: label.replace(/\s+/g, ' ').slice(0, 80),
      type: el.tagName === 'SELECT' ? 'select' : (el.type || el.tagName.toLowerCase()),
      options,
    });
  }
  return {
    route: location.hash || '#/',
    activeModal: modal ? (modal.querySelector('h2')?.textContent?.trim() || 'dialog') : null,
    visibleFields: visibleFields.slice(0, 20),
  };
}

export async function interpretWithGemini({ transcript, audioBase64, audioMimeType, language, signedIn }) {
  if (!GEMINI_VOICE_ENABLED) return null;
  const ctx = collectScreenContext();
  try {
    return await api.voiceInterpret({
      transcript: transcript || null,
      audioBase64: audioBase64 || null,
      audioMimeType: audioMimeType || null,
      language,
      signedIn,
      route: ctx.route,
      activeModal: ctx.activeModal,
      visibleFields: ctx.visibleFields,
    });
  } catch {
    return null;
  }
}

# BIZ MITRA frontend redesign: notes

Untouched: config.js, auth.js, auth-callback.js, api.js, state.js, i18n.js, backend wiring (API :8081, Supabase PKCE, CORS :5173).
Small safe additions: auth-callback.html (logo + theme), tests/static.mjs (image MIME types), ui.js (4 icons).

## New files
- css/app.css          Emerald & Ivory design system (light default, deep-emerald dark variant)
- js/theme.js          light/dark toggle (saved in localStorage `bm.theme`)
- js/i18n-extra.js     all new strings (English + Hindi; other languages fall back to English)
- js/views/landing.js  public home: what we do, how it works, sample graph, languages, idea box, map
- js/views/welcome.js  clean sign-in (no decorative background)
- js/views/dashboard.js KPIs + Growth Studio (Gemini forecast graph) + market map
- js/growth.js         Gemini growth analysis through the existing mentor-chat endpoint, validated, with honest local fallback
- js/charts.js         dependency-free SVG line chart / gauge / bars
- js/map.js            market map (OpenStreetMap data, Leaflet in vendor/leaflet)
- js/drawer.js         three-line menu
- js/voice.js, voice-intents.js, voice-gemini.js   voice assistant (see below)

## Voice
Floating mic on every screen. Tap with nothing focused = command mode; tap while a text box is focused = dictation.
Speech recognition = browser Web Speech API in the selected language (Chrome / Edge / Android Chrome).
Commands: local word lists for all 13 languages first (voice-intents.js), then Gemini (voice-gemini.js).
**Gemini integration point:** replace the body of `interpretWithGemini()` in js/voice-gemini.js.

## Known limits
- Growth analysis and voice-command fallback use the mentor chat endpoint, so those prompts also appear in that project's mentor chat history. A dedicated backend endpoint would remove that.
- Map uses free public OpenStreetMap services (Nominatim, Overpass): fine for normal use, rate-limited at scale. Listings can be incomplete.
- Only English and Hindi UI text is translated for the new screens; other languages show English labels.

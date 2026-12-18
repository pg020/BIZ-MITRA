# BIZ MITRA v10: what changed

Built on v9 plus your three fixes (security headers in vercel.json, the "AI Estimate" badge, CORS for 127.0.0.1:5173). All three are kept.

## Deploying

- **Frontend only.** The backend is byte-for-byte the same as your v9 copy, so there is no backend redeploy, no new SQL and no new environment variables.
- Redeploy the `frontend` folder on Vercel as before. There is no service worker, so a normal reload picks up the new files.

## 1. One "Signing you in" screen

`auth-callback.html` is now invisible while it works. The app's own sign-in overlay is the only one you see. The callback page shows itself only if something goes wrong, with the reason and a "Back to sign-in" link.

## 2. Mic: a simple on/off switch, no panel

- The "Talk to BIZ MITRA" panel and its "Type a command" box are gone.
- The round mic button is the switch. Off shows the crossed-out mic, and on shows the normal mic with a soft pulse. A short caption beside it says what is happening (listening, what it heard, the answer).
- While the mic is on, it keeps listening after each answer. Tap it again to turn it off.
- Answers are read aloud, including Biz AI answers and project mentor chat answers.
- After two turns with no speech, it turns itself off and says so.
- Safety rules are unchanged. Delete, sign out, final submit, passwords, OTP, payments and permissions are only pointed at, never pressed.

### Why voices were changing, and the fix

- The browser loads its voice list in stages, and the app took whichever voice was there first.
- The AI sometimes labelled a Hindi answer as English, so it switched to an English voice.
- Now one voice is chosen per language, the best one once the list has fully loaded. It is remembered on the device (`localStorage bm.voice.<lang>`).
- The language is decided by the script of the answer text, not the AI's label.
- Long answers are spoken sentence by sentence, because Chrome stops long speech after about 15 seconds.

### Delay and listening fixes

- Speech is recognised on the device where the browser can, instead of always uploading audio for the AI to transcribe. It falls back to recording if the device can't handle the language.
- When recording, the end of speech is detected after 0.9 s of quiet (it was 1.6 s). The noise level of the room is measured first, so noisy rooms work better.
- Silence is never sent to the AI.
- Fixed during testing: after a silent turn, the mic could stay marked as "listening" without listening.
- The mic can no longer get stuck on "speaking" if the browser's speech engine fails or never reports that it finished.

## 3. Market map: one search

The chips and the extra search are replaced by one search bar:

- what kind of business
- where, with a "use my location" button
- a Search button

Any text works with Google Maps. The nearby-shops list still appears for the business types the app knows.

## 4. Analysis: 1, 3, 6 or 12 months, and cost details

- The forecast now asks the AI for 12 months. Reports saved before v10 have 6 months: they open normally, and the 12-month button asks you to run the analysis again.
- Period buttons: **1 month** shows the next 30 days day by day, and **3, 6 and 12 months** show month by month. The choice is remembered.
- Each period shows totals: sales with the AI plan, costs, profit with the plan, and profit if nothing changes.
- New optional **Cost details** in the sales planner (all per day): selling price of one item, items sold, raw material, staff wages, rent and electricity, transport and delivery, and other costs.
  - The details add up into the day's costs.
  - Price × items fills in the day's sales.
  - The details go to the AI and are saved with the report.
  - The report shows "where your money goes in a day" and the cost and selling price of one item.
- Honest labels:
  - The 1-month view is worked out evenly from today to the first forecast month, and the page says real days go up and down.
  - Costs are counted as they are today.
  - Everything is marked as an estimate.
- If the AI can't be reached, the local estimate also gives 12 months.

## 5. "Projects" tab is now "Category"

Only the tab label changed, in all 13 languages. The address `#/projects` and all stored values are the same. Voice also understands "category".

## Text

All 41 new texts are in all 13 languages, in `js/i18n-v10.js`.

## Checked

- Backend: all 74 unit tests pass.
- In a browser, with a throwaway database and stand-in AI and Maps:
  - all 13 languages on a phone (375 px, light) and a desktop (1280 px, dark), with no overflow, no missing text and no script errors
  - analysis with cost details in every period
  - old 6-month reports
  - the AI-down fallback
  - map search
  - the callback error screen
  - the voice loop with a pretend microphone: navigate by voice, a Biz AI answer read aloud, the same voice every time, auto-off after silence, and tap to turn off

## Not checked here

- A real microphone and real speech. The test browser blocks the mic. Which languages the device can recognise depends on the browser and phone, and others fall back to recording.
- Real Google sign-in through Supabase, including the callback's success path.
- Real Gemini and Google Maps answers.

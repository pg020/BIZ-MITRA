# BIZ MITRA – version 9 upgrade notes

## 1. Before you deploy (must do)

Production runs with `FLYWAY_ENABLED=false`, so the new database tables are **not** created by themselves.

1. Open Supabase → SQL editor.
2. Paste all of `backend/src/main/resources/db/migration/V6__biz_ai_blueprint_security.sql` and run it.
   It is safe to run twice. It creates `ai_chats`, `ai_chat_messages`, `project_blueprints`
   and turns on row level security for every table (see section 5).
3. Add these server environment variables (Vercel → Project → Settings → Environment Variables), both optional:

| Variable | What it does without it |
|---|---|
| `GOOGLE_MAPS_API_KEY` | AI Radar shows "Google Maps is not connected yet". Needs "Places API (New)" enabled. |
| `SUPABASE_SERVICE_ROLE_KEY` | "Delete account" deletes all data but cannot remove the sign-in itself, and says so. |

Never put either key in the frontend or in Git. If you deploy before running the SQL, the new pages answer
"This part is not set up on the server yet" (`FEATURE_NOT_READY`) instead of crashing.

## 2. What changed

| Area | Change |
|---|---|
| Biz AI tab | New page built from your picture: hero with robot, chat card, 6 suggestions, attach photo/PDF, mic, AI Tools (idea generator, cost estimator, loan finder), chat history with rename/delete. Chats are saved per account. The language a person asks for ("reply in Bengali") stays for that chat. |
| Blueprint | New project tab. Made by AI right after a project is created: goals, offer, steps, one-time and **daily** costs with totals computed by the server, tools, people/papers, improvements. Steps can be added to Tasks (pressing twice adds nothing twice). Shows a note when the project changed after the blueprint was made. |
| Analysis | New page: every project in a list; tapping one opens its report directly under it, one at a time. |
| AI Radar | New page. Uses Google Places (official API, no scraping) through the server. Every finding says how many reviews and places it came from. Nothing is shown when Maps is not connected. |
| Get Started | Landing page: short text left, Get Started card (4 steps + features) right; on phones it comes right after the title. |
| Daily numbers | The sales planner asks for **one day's** sales, costs and customers and shows "₹1,500 × 30 days = ₹45,000 a month". The forecast itself stays monthly (× 30). Old saved reports still work. |
| Guest mode | "Continue as guest": Biz AI (nothing saved), prices, loans, licences, roadmap. Other pages show "This page needs an account". |
| Voice | See section 4. |
| Voice help | Says once what each page is for and explains a form field when it is opened (spoken where the device has a voice for the language, otherwise text only). Can be turned off in the bubble or the menu. |
| Category names | Labels only, stored values unchanged: see section 6. |
| Account | `DELETE /api/profile` deletes everything; profile shows what is saved where. |
| Text | Every new text exists in all 13 languages (135 new texts). |

## 3. Limits (free tier protection)

Kept in server memory, per server instance, reset on restart. Not a billing control.

| Who | Per minute | Per day |
|---|---|---|
| Signed-in user, all AI calls together | 20 | 250 |
| Guest, per address | 6 | 30 |
| All guests together | – | 400 |

Requests bigger than about 3 MB are refused. The Gemini free tier has its own daily limit, which may be lower.

## 4. Voice: what it may and may not do (enforced in code, `frontend/js/voice-controls.js`)

- It may press only links, tabs, chips and buttons marked safe. Everything else is **only highlighted** and the person taps it.
- Delete, sign out, save, submit, permissions: never pressed. "Sign me out" opens Account & security and highlights the button.
- Passwords, codes/OTP, card and bank numbers, and fields marked `data-no-voice` (e.g. the delete-account email) are never filled and are not even sent to the AI.
- After filling, the app reads back what the fields **really** contain.
- If unsure, the AI asks one question; the next answer is understood together with that question.
- The mic reopens only after the app has finished speaking, and only if the person was speaking (not typing).
- Only search forms (prices, loans) may run by voice.

**Record-and-send vs live streaming.** The app records a short clip, sends it once and gets one answer. Live streaming
(Gemini Live) would feel faster but needs a websocket server, costs more of the free quota, and is harder to keep safe.
Record-and-send was kept.

**Not measured:** speech accuracy with real voices in the 13 languages was not tested (the test browser had no microphone).
Please test at least: Hindi, Bengali, Tamil, Telugu, Urdu (right-to-left) and one mixed Hindi-English sentence, on one Android phone.

## 5. Security findings (from the audit)

| Finding | Status |
|---|---|
| No row level security on any table while the anon key is public | Fixed in V6 (all tables, no policies for `anon`/`authenticated`; the backend connects as the owner) |
| Public voice endpoint had no limits | Fixed (section 3) |
| Gemini key in the URL | Moved to a header |
| Database connection held open during AI calls | Fixed in mentor chat |
| Growth prompts were stored in mentor chats | Fixed (not stored, hidden from old chats) |
| Loan advisor invented a "verified on" date | Fixed (facts only from the catalog) |
| Vercel security headers (CSP etc.) | **Not added** – needs testing with Supabase and Google sign-in first |
| Supplier lookup: AI-written phone numbers and prices cannot be checked | **Your decision** – see the final message |
| Google Maps terms on sending reviews to an AI | **Please check** Google's Maps Platform terms before turning Radar on |

## 6. Category labels (stored values unchanged)

| Stored value | New English label |
|---|---|
| `TEA_CHAI_STALL` | Tea or snack stall |
| `MOBILE_ELECTRONICS` | Mobile shop or repair |
| `RETAIL` | Other shop (selling goods) |
| `SERVICE` | Other service (working for customers) |
| `MANUFACTURING` | Making or producing goods |
| `OTHER` | Something else |

## 7. Tests run

- Backend: 74 unit tests and 12 database tests (real PostgreSQL, migration run twice) pass.
- Browser, against the real backend with a stand-in for Gemini, Google sign-in and Google Maps: Biz AI chat, history,
  rename, delete, attachments, sticky language; guest mode; blueprint and tasks; analysis; radar with and without Maps;
  daily numbers; delete account; voice safety (delete, sign out, submit, password and code fields); every main page in
  all 13 languages at phone (375 px) and desktop width, light and dark: no overflow, no missing text, no script errors.
- **Not tested:** real Gemini answers, real Google sign-in, real Supabase, real Google Maps, real microphone and speech.

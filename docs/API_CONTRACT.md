# BIZ MITRA — Backend API Contract

This document is the contract for the frontend app. The backend is a Spring Boot 3 (Java 21) service.
The frontend lives in a separate app and calls this API over HTTP.

- Local base URL: `http://localhost:8080`
- Interactive docs: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- All API paths start with `/api`
- JSON only. Dates are ISO-8601 (`2026-12-10T10:15:30Z`). UUIDs are strings.

## 1. Authentication

Supabase Auth is the **only** login path: Google sign-in or an email 6-digit code. The backend never
issues tokens and never stores passwords or OTP codes — it validates the Supabase access token on every
request. There is no demo login.

### Sign-in flow

1. Frontend signs in with the Supabase JS client (`signInWithOtp`, `verifyOtp`, `signInWithOAuth`).
2. Supabase returns a session `access_token` (JWT).
3. Send `Authorization: Bearer <access_token>` on every `/api` request.
4. On first successful sign-in, call `POST /api/auth/session` once. It creates the founder profile and returns it.
   Call it again on later sign-ins — it is idempotent (`newUser: false`).

```http
POST /api/auth/session
Authorization: Bearer <supabase_access_token>
```

```json
{
  "profile": {
    "id": "0f1c...",
    "fullName": "Asha Devi",
    "email": "asha@example.com",
    "preferredLanguage": "hi",
    "autoDetectLanguage": true,
    "age": null,
    "gender": null,
    "assistanceMode": "MANUAL",
    "createdAt": "2026-12-10T10:15:30Z",
    "updatedAt": "2026-12-10T10:15:30Z"
  },
  "newUser": true
}
```

### Auth notes

- `POST /api/auth/callback` is an alias of `/api/auth/session` (kept for compatibility).
- Modern Supabase projects sign tokens with ES256/RS256; the backend validates them against
  `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`. Legacy projects can set `SUPABASE_JWT_SECRET` for HS256.
- If a valid Supabase token arrives before `/api/auth/session` was called, protected endpoints return
  `401` with `code: "PROFILE_NOT_READY"`.
- Tokens are stateless. Never send tokens to any service except this API (Gemini is server-side only).

## 2. Error format

Every error uses the same JSON shape:

```json
{
  "timestamp": "2026-12-10T10:15:30Z",
  "status": 400,
  "code": "VALIDATION_ERROR",
  "message": "Some fields are invalid",
  "path": "/api/projects",
  "fieldErrors": { "name": "name is required" }
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid body/params (`VALIDATION_ERROR`, `MALFORMED_JSON`, unknown enum) |
| 401 | Missing/invalid token (`UNAUTHENTICATED`, `PROFILE_NOT_READY`) |
| 403 | Not allowed (`FORBIDDEN`) |
| 404 | Not found or not owned by this user (`PROJECT_NOT_FOUND`, `PLAN_NOT_FOUND`, ...) |
| 409 | Data conflict (`DATA_CONFLICT`) |
| 500 | Unexpected (`INTERNAL_ERROR`) — safe to show "Please retry" |

Ownership: resources belonging to another user always return `404`, never `403`.

Show "Saved" only after a `200`/`201` response. Show "Saving" while the request is in flight and
"Error/Retry" on failure — the API never reports success before the DB commit.

## 3. Endpoints

### Meta (public)

| Method | Path | Description |
|---|---|---|
| GET | `/api/meta` | Languages, stages, task statuses, structures, categories, enums, public Supabase auth config |

```json
{
  "languages": [{ "code": "hi", "name": "Hindi" }],
  "projectStages": ["IDEA", "PLANNING", "LAUNCHED", "RUNNING", "PAUSED"],
  "taskStatuses": ["TODO", "IN_PROGRESS", "DONE"],
  "assistanceModes": ["MANUAL", "AUTOMATIC"],
  "businessStructures": ["SOLE_PROPRIETORSHIP", "PARTNERSHIP", "LLP", "PRIVATE_LIMITED"],
  "businessCategories": ["FOOD", "RETAIL", "MANUFACTURING", "SERVICE", "OTHER"],
  "supplierTypes": ["SHOP", "WHOLESALER", "GODOWN", "WAREHOUSE", "MANUFACTURER"],
  "priceSourceTypes": ["VERIFIED_QUOTE", "COMMUNITY_SUBMITTED", "AI_ESTIMATE"],
  "genders": ["FEMALE", "MALE", "OTHER", "PREFER_NOT_TO_SAY"],
  "supabaseUrl": "https://<project-ref>.supabase.co",
  "supabaseAnonKey": "eyJ...",
  "authConfigured": true,
  "geminiConfigured": false
}
```

Use these lists to populate pickers instead of hard-coding. `supabaseAnonKey` is the public anon key and is
the only key the browser ever sees. `authConfigured` is false when `SUPABASE_URL` or `SUPABASE_ANON_KEY`
is missing; the login screen must state that instead of failing silently.

### Profile

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/api/profile` | – | Current founder profile |
| PUT | `/api/profile` | `UpdateProfileRequest` | Partial update; send only fields you change |

```json
{
  "fullName": "Asha Devi",
  "preferredLanguage": "hi",
  "autoDetectLanguage": true,
  "age": 34,
  "gender": "FEMALE",
  "assistanceMode": "AUTOMATIC"
}
```

- `preferredLanguage`: `hi bn te ta mr gu kn ml pa or as ur en`
- `assistanceMode`: `MANUAL` or `AUTOMATIC`
- `gender`: up to 24 chars; must be one of `FEMALE`, `MALE`, `OTHER`, `PREFER_NOT_TO_SAY`
  (invalid values return `400 INVALID_GENDER`).
  `FEMALE` and age `>= 60` drive scheme recommendations.

### Projects

| Method | Path | Description |
|---|---|---|
| GET | `/api/projects?archived=false` | List (newest updated first). `archived` optional |
| POST | `/api/projects` | Create → `201` |
| GET | `/api/projects/{id}` | Detail |
| PUT | `/api/projects/{id}` | Update (full request) |
| POST | `/api/projects/{id}/archive` | Set archived=true |
| POST | `/api/projects/{id}/reopen` | Set archived=false |
| DELETE | `/api/projects/{id}` | Delete project + children → `204` |

`ProjectRequest`:

```json
{
  "name": "Chai Corner",
  "category": "FOOD",
  "description": "Small tea and snack stall near a college",
  "location": "Pune",
  "estimatedBudget": 100000,
  "projectLanguage": "hi",
  "stage": "IDEA"
}
```

- `name` required, max 120.
- `projectLanguage`: same 13 codes.
- `stage`: `IDEA PLANNING LAUNCHED RUNNING PAUSED`.

`ProjectResponse` adds `id`, `archived`, `createdAt`, `updatedAt`.

### Mentor chat

| Method | Path | Description |
|---|---|---|
| GET | `/api/projects/{projectId}/mentor/chat` | Last 50 messages, oldest → newest |
| POST | `/api/projects/{projectId}/mentor/chat` | Send one message |

```json
// POST body
{ "message": "मेरी दुकान के लिए कितना पैसा चाहिए?", "inputMode": "TEXT", "language": "hi" }
```

```json
// response
{
  "projectId": "…",
  "reply": "…",
  "detectedLanguage": "hi",
  "source": "GEMINI",
  "messageId": "…",
  "createdAt": "2026-12-10T10:15:30Z"
}
```

- `inputMode`: `TEXT`, `VOICE`, `SLIDES` (optional, default `TEXT`)
- `language`: optional hint; server detects from script and falls back to the profile language.
- `source`: `GEMINI` or `LOCAL_FALLBACK`. When `LOCAL_FALLBACK`, show a warm note:
  "AI is resting (free quota) — simplified answers for now. Retry in a minute."
- `reply` always ends with one clarifying question. Never show a stack trace.

`GET` history items: `{ id, sender: FOUNDER|MENTOR, content, detectedLanguage, inputMode, source, createdAt }`.

### Business plan

| Method | Path | Description |
|---|---|---|
| GET | `/api/projects/{projectId}/plan` | Current plan; `404 PLAN_NOT_FOUND` if none |
| POST | `/api/projects/{projectId}/plan/generate` | Generate/regenerate (AI or local fallback) |
| PUT | `/api/projects/{projectId}/plan` | Save edited sections |

Generate body (optional): `{ "extraContext": "I already have a shop on rent" }`

```json
// plan response
{
  "id": "…",
  "projectId": "…",
  "sections": {
    "executiveSummary":      { "content": "…", "label": "AI_SUGGESTION" },
    "targetCustomers":       { "content": "…", "label": "AI_SUGGESTION" },
    "revenueModel":          { "content": "…", "label": "AI_SUGGESTION" },
    "capitalRecommended":    { "content": "…", "label": "AI_SUGGESTION" },
    "capitalOverInvestment": { "content": "…", "label": "AI_SUGGESTION" },
    "capitalUnderInvestment":{ "content": "…", "label": "AI_SUGGESTION" },
    "risks":                 { "content": "…", "label": "AI_SUGGESTION" },
    "nonRisks":              { "content": "…", "label": "AI_SUGGESTION" }
  },
  "versionNumber": 1,
  "createdAt": "…",
  "updatedAt": "…"
}
```

- `label`: `FOUNDER_PROVIDED`, `AI_SUGGESTION`, or `ASSUMPTION` (local fallback when AI is resting).
- Save edits:

```json
{ "sections": { "executiveSummary": "My edited text", "risks": "…" } }
```

Edited sections become `FOUNDER_PROVIDED`; `versionNumber` increments on every save/generate.

### Tasks

| Method | Path | Description |
|---|---|---|
| GET | `/api/projects/{projectId}/tasks` | List |
| POST | `/api/projects/{projectId}/tasks` | Create → `201` |
| PATCH | `/api/projects/{projectId}/tasks/{taskId}` | Update fields/status |
| DELETE | `/api/projects/{projectId}/tasks/{taskId}` | Delete → `204` |

Create body: `{ "title": "Buy a used freezer", "description": "…", "dueDate": "2026-12-20" }`
Patch body (all optional): `{ "status": "DONE" }`, `status: TODO|IN_PROGRESS|DONE`.
Reopening a task = patch status back to `TODO`/`IN_PROGRESS`; it persists.

### Suppliers / godown prices

| Method | Path | Description |
|---|---|---|
| GET | `/api/suppliers?material=&location=&q=` | Directory search (all params optional) |
| GET | `/api/suppliers/{id}` | Detail with all prices |
| POST | `/api/suppliers/{id}/prices` | Submit a price → `201` |

```json
// supplier row
{
  "id": "…",
  "name": "Shree Balaji Wholesale Market (Demo)",
  "type": "WHOLESALER",
  "materials": ["Rice", "Wheat Flour"],
  "location": "Delhi",
  "lat": 28.65,
  "lng": 77.24,
  "phone": "+91 90000 00001",
  "callUrl": "tel:+919000000001",
  "mapsUrl": "https://www.google.com/maps/search/?api=1&query=28.6562,77.241",
  "prices": [
    {
      "id": "…",
      "material": "Rice",
      "unit": "per quintal",
      "price": 3200.00,
      "sourceType": "COMMUNITY_SUBMITTED",
      "note": "Synthetic demo data — not a real quote",
      "lastVerifiedAt": "2026-12-08T09:00:00Z"
    }
  ],
  "createdAt": "…"
}
```

Price submit body:

```json
{ "material": "Rice", "unit": "per quintal", "price": 3150, "note": "Checked at the shop today" }
```

- Every price row must show `sourceType` and `lastVerifiedAt` in the UI:
  `VERIFIED_QUOTE` / `COMMUNITY_SUBMITTED` / `AI_ESTIMATE`.
- New submissions are always `COMMUNITY_SUBMITTED`.
- Seed rows are synthetic demo data and say so in `note`. Do not present them as live shop prices.
- `callUrl`/`mapsUrl` are plain links (no paid Maps API).

### Schemes (bank + government)

| Method | Path | Description |
|---|---|---|
| GET | `/api/schemes?category=&demographic=&amount=&forProfile=true` | Filter list |
| GET | `/api/schemes/{id}` | Detail |
| POST | `/api/schemes/{id}/explain?language=hi` | Simple-language explanation (AI or local fallback) |

- `category`: `BANK` (public + private banks), `GOVT` (government schemes), or omit for all.
- `demographic`: `WOMEN` or `SENIOR`.
- `amount`: requested loan amount in INR (filters schemes whose range covers it).
- `forProfile=true`: requires auth, auto-includes `WOMEN` (gender `FEMALE`) and `SENIOR` (age >= 60)
  tags on top of the explicit filter. Without it, the endpoint is not profile-aware.

Response rows include `provider`, `providerType` (`PUBLIC_BANK`/`PRIVATE_BANK`/`GOVT_SCHEME`), `name`,
`schemeTier`, `amountMin`, `amountMax`, `interestRateRange`, `rateType`, `tenure`, `fees`, `collateral`,
`eligibility`, `documents`, `applyUrl`, `source`, `lastVerifiedDate`, `demographicTags`.

`POST /{id}/explain` returns:

```json
{
  "schemeId": "…",
  "explanation": "…at most ~110 words…",
  "source": "GEMINI",
  "disclaimer": "This is general information, not a loan offer…",
  "applyUrl": "https://…",
  "lastVerifiedDate": "2026-12-10"
}
```

`source` is `GEMINI` or `LOCAL_FALLBACK`. If the AI is unavailable, the local explanation is used and must be
labelled. Always display `source` + `lastVerifiedDate`, link out to `applyUrl`, and never promise approval.

### Legal checklist

| Method | Path | Description |
|---|---|---|
| GET | `/api/legal/checklist?structure=PRIVATE_LIMITED&category=FOOD&state=Maharashtra` | Checklist |
| POST | `/api/legal/explain/{requirementId}?language=hi` | Simple-language explanation (AI or local fallback) |

- `structure` required: `SOLE_PROPRIETORSHIP`, `PARTNERSHIP`, `LLP`, `PRIVATE_LIMITED`
  (aliases like `proprietorship` and `pvt_ltd` are accepted).
- `category` optional: `FOOD`, `RETAIL`, `MANUFACTURING`, `SERVICE`, `OTHER`.
- `state` optional; state-specific rows are not seeded yet, so the response notes the limitation.
- The downloadable checklist is generated on the frontend from the JSON; every item includes
  `licenseName`, `authority`, `applicabilityRule`, `renewalPeriod`, `officialUrl`, `notes`.
- Always show the `disclaimer` from the response. This is information, not legal advice.
- `POST /explain/{id}` returns `{ requirementId, explanation, source: GEMINI|LOCAL_FALLBACK, disclaimer }`.

## 4. CORS

Set the frontend dev origin(s) on the backend:

```
APP_CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

Allowed methods: `GET, POST, PUT, PATCH, DELETE, OPTIONS`. Allowed headers: `Authorization`, `Content-Type`,
`Accept`, `X-Requested-With`. Credentials are allowed for explicit origins (no wildcard).

For production, set this to the deployed frontend origin (comma-separated).

## 5. Quick frontend checklist

- Attach `Authorization: Bearer <token>` to every request except `/api/meta`.
- Call `POST /api/auth/session` right after Supabase sign-in.
- Use `/api/meta` for language/stage/category pickers.
- Show honest states: Loading / Saving / Saved / Error + Retry.
- Show `source` labels on mentor replies, plan sections, supplier prices, schemes and legal items.
- Never call Gemini or hold any API key in the browser.

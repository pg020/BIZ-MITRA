# BIZ MITRA

A personal business assistant for first-time founders, built as two separate apps:

```
BIZ MITRA/
├── backend/    Spring Boot 3 / Java 21 API  → see backend/README.md
├── docs/       API contract for the frontend  → docs/API_CONTRACT.md
└── plan/       Product/build plan (source of truth)
```

The frontend is built separately by another agent. It talks to this backend over HTTP using the
contract in [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md). The prompt for that frontend agent is in
[`docs/FRONTEND_PROMPT.md`](docs/FRONTEND_PROMPT.md).

## Run the backend

```powershell
cd backend
Copy-Item .env.example .env   # then fill Supabase + Gemini values
.\mvnw.cmd spring-boot:run
```

- API: `http://localhost:8080/api`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Health: `http://localhost:8080/actuator/health`

## Status

- **Backend (`M0–M5`, `M7`):** Implemented and verified with 38 unit tests, 4 `DatabaseBootIT` tests (embedded PostgreSQL), and live Supabase PostgreSQL + Supabase Auth (ES256 JWKS, Google OAuth, Resend SMTP 6-digit email OTP) + live Gemini AI (`gemini-3.5-flash-lite`) with `LOCAL_FALLBACK`.
- **Frontend (`M6`):** Implemented in [`frontend/`](frontend/README.md) and verified end-to-end in a live browser against the running backend (`0` console errors, `0` failed requests).
- **Remaining for production (`M8`):** Rotating the dev DB password and deploying backend + frontend with production URLs/CORS.

## Version 9

Biz AI tab, project blueprints, Analysis, AI Radar, guest mode, daily sales numbers, safer voice control and voice help.
**Before deploying, run the V6 SQL in Supabase** - see [`docs/UPGRADE_NOTES.md`](docs/UPGRADE_NOTES.md).

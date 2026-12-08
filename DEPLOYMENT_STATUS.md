# DEPLOYMENT_STATUS.md — CareerSetu AI 2.0

Last Updated: 2026-12-09

## Deployment & External Integration Matrix
| Component / Integration | Status | Evidence & Blocker Details |
|---|---|---|
| Vercel Frontend Config (`frontend/vercel.json`) | `IMPLEMENTED` | Static Vite production build verified (`dist/`, chunks < 390 kB); SPA + `/api/*` proxy configured (update destination URL on deploy) |
| Vercel Backend Config (`backend/vercel.json`) | `IMPLEMENTED` | Serverless `@vercel/node` entry (`src/app.js`), `skills/**` bundled, daily cron (`30 2 * * *` -> `/api/cron/daily`) |
| Docker & Docker Compose | `IMPLEMENTED` | Hardened multi-stage non-root `Dockerfile`, `.dockerignore`, `docker-compose.yml` (`docker` CLI not installed locally) |
| GitHub Actions CI/CD | `IMPLEMENTED` | `ci.yml`, `security.yml`, `e2e.yml`, `docker-build.yml`, `scheduled-worker.yml`, `dependabot.yml` |
| Preview & Production Cloud Deployment | `BLOCKED` / `CONFIGURATION_REQUIRED` | `vercel` and `gh` CLIs and cloud account tokens are not available locally; no preview/production URLs exist yet |
| MongoDB Atlas | `CONFIGURATION_REQUIRED` | Mongoose pooling & indexes verified on `mongodb-memory-server`; live Atlas cluster URI (`MONGODB_URI`) needed |
| Google Gemini API | `CONFIGURATION_REQUIRED` | `@google/genai` client & budget guards implemented; `GEMINI_API_KEY` not configured (deterministic fallback active) |
| Google Sign-In & Gmail OAuth / Send | `TESTED_WITH_MOCKS` / `CONFIGURATION_REQUIRED` | MIME builder, `draftHash` approval binding, & token encryption verified via mocks; `GOOGLE_CLIENT_ID`/`SECRET` & `GMAIL_ENABLED=true` needed |
| Telegram Bot API | `TESTED_WITH_MOCKS` / `CONFIGURATION_REQUIRED` | Linking & webhook commands verified; `TELEGRAM_BOT_TOKEN` needed for live delivery |
| IT Job Source (Remotive Public API) | `LIVE_VERIFIED` | Live HTTPS fetch returned 15 active jobs (`RemotiveAdapter.fetchListings`) |
| Gujarat Govt Portals (OJAS / GPSC) | `TESTED_WITH_MOCKS` / `PARTIALLY_IMPLEMENTED` | Fixture parsing verified; live `ojas.gujarat.gov.in` & `gpsc.gujarat.gov.in` returned `0` parsed rows (DOM/JS rendering differs from static table fixture) |

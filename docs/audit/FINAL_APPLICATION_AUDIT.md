# FINAL APPLICATION AUDIT — CareerSetu AI 2.0

Date: 2026-12-09
Scope: Full monorepo (`packages/shared`, `backend`, `frontend`, `.github`, Docker, Vercel configs)

## 1. Executive Summary
Core application functionality across Phases 1–6 is implemented and passing unit, integration, scraper, and frontend component tests. This audit identifies remaining security, reliability, testing, dependency, and deployment-readiness gaps prior to Phase 7 hardening and Phase 8 release verification.

## 2. Findings Matrix

### CRITICAL
- **C1 — Missing Live Cloud Credentials & External Account Access**:
  - **Evidence**: `backend/.env` is not populated; `MONGODB_URI`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TELEGRAM_BOT_TOKEN`, `gh` CLI, and `vercel` CLI are unavailable in the local workspace.
  - **Impact**: Live production deployment, MongoDB Atlas TLS connection, live Gemini generation, and live Gmail OAuth sending cannot execute until credentials and deployment authorization are supplied.
  - **Remediation**: Document as `CONFIGURATION_REQUIRED` / `BLOCKED` for live verification while completing all code, security, Docker, CI/CD, and smoke-test tooling.

### HIGH
- **H1 — NoSQL Operator Injection & Prototype Pollution Defense**:
  - **Evidence**: `backend/src/app.js` parses JSON bodies without stripping `$`-prefixed MongoDB operator keys or `__proto__` keys before route handlers (`jobs.routes.js`, `profile.routes.js`, `career.routes.js`).
  - **Impact**: Unexpected object shapes in query/body parameters could trigger cast errors or operator injection if passed unvalidated.
  - **Remediation**: Add recursive `sanitizeNoSqlInput` middleware in `backend/src/middleware/security.middleware.js` and enforce explicit field allowlists on `PATCH /career-plans/:id` and other updates.
- **H2 — Password Reset Endpoints & Brute-Force Auth Rate Limiting Missing**:
  - **Evidence**: `backend/src/routes/auth.routes.js` lacks `POST /auth/forgot-password` and `POST /auth/reset-password`, and shares general API rate limits instead of strict brute-force limits on `/auth/login` & `/auth/register`.
  - **Impact**: Password reset flow cannot complete even when SMTP is configured, and login lacks stricter per-IP throttling.
  - **Remediation**: Implement strict `authRateLimiter` plus enumeration-safe `forgot-password` & `reset-password` routes using one-time SHA-256 tokens with 30-minute expiry.
- **H3 — Dependency Vulnerabilities (`npm audit`)**:
  - **Evidence**: `npm audit` reports 8 vulnerabilities (`nodemailer <=10.1.3`, `zod <4.6.6` via `@google/genai`, `uuid <11.1.1`, `tinypool`/`@vitest/mocker` in devDeps).
  - **Impact**: Known security advisories in `nodemailer` and `uuid`.
  - **Remediation**: Upgrade `nodemailer`, `@google/genai`, and `uuid` to patched compatible versions and re-verify tests; document any remaining dev-only advisories.

### MEDIUM
- **M1 — Health Liveness/Readiness Subpaths Missing**:
  - **Evidence**: `backend/src/app.js` exposes `/health` and `/ready` but not `/health/live` and `/health/ready`.
  - **Remediation**: Add `/health/live` and `/health/ready` aliases returning minimal non-sensitive status payloads.
- **M2 — Missing AI Evaluation Dataset, Security Suite & E2E Playwright Suite**:
  - **Evidence**: Backend lacks `backend/evaluations/datasets/*.json` and dedicated `backend/tests/security/` suite; frontend lacks Playwright E2E suite (`frontend/tests/e2e/`).
  - **Remediation**: Implement dedicated AI evaluation runner (`npm run evaluate:ai`), dedicated security tests, and Playwright E2E test suite (`npm run test:e2e`).
- **M3 — Docker Non-Root Hardening & Missing `.dockerignore` / CI Security Workflows**:
  - **Evidence**: Root `Dockerfile` runs as root without `.dockerignore` or multi-stage runtime isolation; `.github/workflows/` currently only has `scheduled-worker.yml`.
  - **Remediation**: Add `.dockerignore`, multi-stage non-root `Dockerfile`, `ci.yml`, `security.yml`, `docker-build.yml`, and `dependabot.yml`.

### LOW / INFORMATIONAL
- **L1 — Missing `PROJECT_SPEC.md` and `AGENT_SPEC.md` Files**:
  - **Evidence**: Specifications were delivered inline in prompts; equivalent docs exist in `FRONTEND_SPEC.md`, `PROJECT_STATUS.md`, `AGENT_STATUS.md`, `FRONTEND_STATUS.md`, and `docs/`.
- **L2 — Vite Frontend `vercel.json` API Rewrite Target**:
  - **Evidence**: `frontend/vercel.json` contains a placeholder destination (`https://careersetu-api.vercel.app/api/$1`) which must be updated to the actual deployed backend URL upon production release.

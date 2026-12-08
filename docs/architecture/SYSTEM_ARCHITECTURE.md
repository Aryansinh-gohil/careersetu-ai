# System Architecture — CareerSetu AI 2.0

## High-Level Topology
- **Frontend (`frontend/`)**: React 19 + Vite SPA hosted on Vercel static edge with same-origin `/api/*` rewrite proxy (`frontend/vercel.json`) to avoid cross-site cookie friction.
- **Backend (`backend/`)**: Node.js 22 ESM + Express 4 modular monolith deployed as a Vercel Serverless Function (`backend/vercel.json`, bundling `skills/**` alongside `src/app.js`).
- **Database**: MongoDB Atlas M0 free tier (or local MongoDB 7 for dev/Docker), accessed via Mongoose with connection reuse (`backend/src/config/database.js`), unique/compound/TTL indexes, and atomic task claiming.
- **Agentic AI Layer (`backend/src/ai/`)**:
  - 26 runtime skills (`backend/skills/*/SKILL.md`) loaded progressively (`skillLoader.js`) and gated by authoritative backend manifest (`skillRegistry.js`).
  - `intentRouter` -> `skillSelector` -> `planner` -> `workflowExecutor` -> `resultVerifier` -> `responseComposer`.
  - Official `@google/genai` SDK with configurable models (`GEMINI_MODEL`, `GEMINI_FAST_MODEL`), daily AI budget (`GEMINI_MAX_DAILY_REQUESTS`), `AiCache`, and deterministic database-first fallback when unconfigured or quota-exhausted.
- **Automation**: Vercel Cron (`/api/cron/daily`) + optional GitHub Actions worker (`/api/v1/worker/run`) claiming tasks atomically from `ScheduledTask` collection.

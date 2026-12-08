# TESTING_STATUS.md — CareerSetu AI 2.0

Last Updated: 2026-12-09

## Automated Test & Evaluation Summary
| Suite | Command | Result | Scope & Conditions |
|---|---|---|---|
| ESLint (Backend + Frontend) | `npm run lint` | Passed (0 errors) | Full `backend/` and `frontend/` sources & tests |
| Backend Unit, Scraper, Integration, Security, Regression | `npm --workspace=backend run test:coverage` | **7 files, 33 tests passed** (0 failed, 0 skipped) | Uses `mongodb-memory-server`, mocked Gmail transport, HTML/JSON fixtures |
| Backend v8 Code Coverage | `npm run test:coverage` | **69.53% overall statements/lines** | `app.js` 93.61%, `memoryManager.js` 96.72%, `intentRouter.js` 91.11%, `skillSelector.js` 100%, `taskQueue.service.js` 100%, `briefing.service.js` 97.46%, `skillGap.service.js` 100%, `gpsc.adapter.js` 95.79%, `remotive.adapter.js` 100% |
| Deterministic AI Evaluation | `npm run evaluate:ai` | **15/15 passed (100%)** | Offline deterministic intent, skill selection, eligibility, & prompt-injection evaluation |
| Frontend Unit & Component Tests | `npm --workspace=frontend run test` | **2 files, 9 tests passed** (0 failed, 0 skipped) | Vitest + React Testing Library + User Event |
| Local Server Smoke Test | `backend/scripts/smokeTest.js` | **4/4 checks passed** | Ephemeral Express + `MongoMemoryServer` (`/health/live`, `/health/ready`, `/openapi.json`, `401`) |
| Playwright Browser E2E | `npm run test:e2e` | `CONFIGURATION_REQUIRED` | Spec & config created (`frontend/tests/e2e/`); Chromium browser binary not installed locally |

## Coverage Note
Overall backend statement coverage is `69.53%` (below an aspirational 75% overall target) primarily because live OAuth callback branches (`integrations.routes.js` 22.09%), live network-only routes (`jobs.routes.js` 22.49%), and unconfigured Gemini SDK live call branches (`gemini.client.js` 39.62%) require live external credentials or additional route-level Supertest mocks.

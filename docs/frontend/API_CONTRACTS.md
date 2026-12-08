# Frontend-to-Backend API Contract Matrix

Verified against `backend/src/routes/` (Phases 1–5).

| Feature | Method & Endpoint | Auth | Backend Status | Notes |
|---|---|---|---|---|
| Auth Register | `POST /api/v1/auth/register` | Public | Available | Returns `{ user, accessToken, refreshToken }` + HttpOnly cookies |
| Auth Login | `POST /api/v1/auth/login` | Public | Available | Returns `{ user, accessToken, refreshToken }` + HttpOnly cookies |
| Auth Refresh | `POST /api/v1/auth/refresh` | Cookie/Body | Available | Rotates refresh token; revokes family on reuse |
| Auth Logout | `POST /api/v1/auth/logout` | Cookie/Body | Available | Revokes session & clears cookies |
| Auth Me | `GET /api/v1/auth/me` | Bearer/Cookie | Available | Returns `{ user, profile, preferences, capabilities }` |
| Google Sign-In | `GET /api/v1/auth/google` | Public | Config-gated | Disabled cleanly when `GOOGLE_CLIENT_ID/SECRET` missing |
| Forgot/Reset Password | `POST /api/v1/auth/forgot-password` | Public | Unavailable (No SMTP) | UI shows honest configuration-required notice |
| Profile & Preferences | `GET/PATCH /api/v1/profile`, `/profile/preferences` | Auth | Available | Updates profileVersion & invalidates JobMatch cache |
| Account Deletion | `DELETE /api/v1/account` | Auth | Available | Deletes user & all owned collections |
| Chat & Conversations | `GET/POST /api/v1/chat/conversations`, `GET/PATCH/DELETE /:id`, `POST /:id/messages`, `POST /:id/stop` | Auth | Available | Supports JSON & SSE (`stream: true`) + `structuredCards` + `citations` |
| Skills & Workflows | `GET /api/v1/skills`, `GET /api/v1/workflows/:id`, `POST /api/v1/workflows/:id/cancel` | Auth | Available | Safe Level-1 skill metadata & real workflow steps |
| AI Memory | `GET/POST/DELETE /api/v1/memory`, `PATCH/DELETE /memory/:id`, `POST /:id/approve`, `POST /:id/reject`, `GET/PATCH /memory/preferences` | Auth | Available | User-controlled memory & opt-out |
| Custom AI Agents | `GET/POST /api/v1/agents`, `GET/PATCH/DELETE /:id`, `POST /:id/{pause,resume,duplicate,run}`, `GET /:id/{runs,results}` | Auth | Available | Enforces `sendEmailsAutomatically: false` |
| IT Jobs | `GET /api/v1/jobs/it`, `/recommended`, `/:id`, `/:id/match`, `POST/DELETE /:id/save`, `POST /discover` | Auth | Available | Deterministic match breakdown |
| Government Jobs | `GET /api/v1/jobs/government`, `/upcoming`, `/closing-soon`, `/:id`, `/:id/eligibility`, `POST/DELETE /:id/{save,follow}`, `GET /:id/{events,revisions}`, `POST /discover` | Auth | Available | Deterministic eligibility + lifecycle stages |
| Companies | `GET /api/v1/companies`, `/:id`, `POST /suggest`, `POST/DELETE /:id/follow` | Auth | Available | Company Hiring Radar |
| Applications & Approvals | `GET /api/v1/applications`, `POST /draft`, `GET/PATCH/DELETE /:id`, `POST /:id/{approve,send}`, `PATCH /:id/status`, `GET /approvals`, `POST /approvals/:id/{approve,reject}` | Auth | Available | Exact `draftHash` approval binding |
| Resumes | `POST/GET /api/v1/resumes`, `GET/DELETE /:id`, `POST /:id/{analyze,match,set-default}` | Auth | Available | Multipart PDF upload (`resume` field, max 5MB) |
| Saved Jobs | `GET /api/v1/saved-jobs`, `PATCH/DELETE /:id` | Auth | Available | Collections & notes |
| Career Calendar | `GET/POST /api/v1/calendar/events`, `GET/PATCH/DELETE /:id`, `GET /:id/ics` | Auth | Available | `.ics` download supported |
| Skill Insights & Plans | `GET /api/v1/skills/insights`, `POST /skills/analyze`, `GET/POST/PATCH /career-plans` | Auth | Available | Real job sample analysis |
| Dashboard & Briefing | `GET /api/v1/dashboard/{summary,briefing,activity,analytics}` | Auth | Available | Database-backed counts & aggregations |
| Notifications & Telegram | `GET /api/v1/notifications`, `PATCH /:id/read`, `PATCH /read-all`, `GET/PATCH /preferences`, `POST /integrations/telegram/link`, `DELETE /disconnect` | Auth | Available | Telegram requires `TELEGRAM_BOT_TOKEN` for live delivery |
| Gmail OAuth | `GET /api/v1/integrations`, `/gmail/connect`, `/gmail/status`, `DELETE /gmail/disconnect` | Auth | Config-gated | Requires `GMAIL_ENABLED=true` & Google OAuth creds |

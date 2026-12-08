# Troubleshooting Guide

- **`401 Unauthorized` on `/api/cron/daily`**: Ensure `x-cron-secret` or `Authorization: Bearer <CRON_SECRET>` matches `CRON_SECRET`.
- **Gmail `NEEDS_REAUTHORIZATION`**: Google OAuth apps in "Testing" mode expire refresh tokens after 7 days. Reconnect Gmail in Settings → Integrations, or publish OAuth consent screen through Google verification for public users.
- **`GEMINI_NOT_CONFIGURED` / `AI_BUDGET_EXCEEDED`**: Verify `GEMINI_API_KEY` and `GEMINI_MAX_DAILY_REQUESTS`. Deterministic job/government search and eligibility remain functional.
- **Cross-origin cookie issues in production**: Use `frontend/vercel.json` `/api/*` rewrite with `VITE_API_BASE_URL=/api/v1` so cookies remain same-origin.
- **`SEND_STATUS_UNKNOWN` on application send**: Network ambiguity occurred during Gmail API call. Verify your Gmail Sent folder manually before creating a new send attempt.

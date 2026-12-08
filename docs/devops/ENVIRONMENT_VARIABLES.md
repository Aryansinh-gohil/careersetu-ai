# Environment Variables Reference

| Variable | Side | Required | Secret | Description & Missing Behavior |
|---|---|---|---|---|
| `NODE_ENV` | Backend | Yes | No | `development`, `test`, or `production` |
| `PORT` | Backend | Local | No | Express port (default `5000`) |
| `MONGODB_URI` | Backend | Yes | Yes | MongoDB Atlas / local URI; server fails startup if unreachable |
| `CLIENT_URL` | Backend | Yes | No | Exact frontend origin for CORS allowlist & redirects |
| `SERVER_URL` | Backend | Yes | No | Deployed backend base URL |
| `JWT_ACCESS_SECRET` | Backend | Yes | Yes | 64+ char secret; `validateProductionSecrets()` rejects dev default in prod |
| `JWT_REFRESH_SECRET` | Backend | Yes | Yes | 64+ char secret; rejected if dev default in prod |
| `TOKEN_ENCRYPTION_KEY` | Backend | Yes | Yes | 64 hex chars (32-byte AES-256-GCM key) for OAuth token encryption |
| `CRON_SECRET` | Backend | Yes (Prod) | Yes | Protects `/api/cron/daily` |
| `WORKER_SECRET` | Backend | Optional | Yes | Protects `/api/v1/worker/run` for GitHub Actions worker |
| `GEMINI_API_KEY` | Backend | Optional | Yes | Google AI Studio key; falls back to deterministic orchestrator if unset |
| `GEMINI_MODEL` | Backend | Optional | No | Default `gemini-2.5-flash` |
| `GEMINI_FAST_MODEL` | Backend | Optional | No | Default `gemini-2.5-flash-lite` |
| `GEMINI_MAX_DAILY_REQUESTS` | Backend | Optional | No | Daily request cap (default `100`) |
| `GOOGLE_CLIENT_ID` / `SECRET` | Backend | Optional | Yes | Google OAuth web credentials; disables Google Sign-In/Gmail if unset |
| `GMAIL_ENABLED` | Backend | Optional | No | Must be `true` to enable Gmail OAuth & sending |
| `TELEGRAM_ENABLED` / `BOT_TOKEN` | Backend | Optional | Yes | Enables Telegram alert delivery; optional in-app notifications continue |
| `SMTP_HOST` / `USER` / `PASS` | Backend | Optional | Yes | Enables password reset emails; reset route stays enumeration-safe if unset |
| `ENABLE_LIVE_RESEARCH` | Backend | Optional | No | Default `false`; gates live external source fetches in chat |
| `VITE_API_BASE_URL` | Frontend | Yes | No | Public build-time API prefix (use `/api/v1` with Vercel same-origin proxy) |
| `VITE_APP_NAME` | Frontend | Optional | No | Display title (`CareerSetu AI`) |

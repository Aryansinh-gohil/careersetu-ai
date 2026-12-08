# Deployment Guide (Vercel + MongoDB Atlas + Docker)

## 1. MongoDB Atlas (₹0 M0 Free Tier)
1. Create a free-tier M0 cluster in MongoDB Atlas (e.g., Mumbai `ap-south-1`).
2. Create a dedicated database user with `readWrite` privileges limited to the `careersetu_ai` database (never grant cluster admin).
3. Configure Network Access. Note: Vercel serverless uses dynamic outbound IPs, so if static egress IPs are unavailable on free plans, restrict access via strong credentials + TLS (`mongodb+srv://...`) and document the `0.0.0.0/0` trade-off.
4. Mongoose automatically creates critical unique/compound/TTL indexes (`autoIndex: true`); for large production collections, inspect index builds via Atlas UI before altering unique constraints.

## 2. Vercel Backend Deployment
1. Import repository in Vercel with Root Directory set to `backend` (or configure monorepo workspace build).
2. `backend/vercel.json` routes all paths to `src/app.js`, includes `skills/**` in the serverless bundle, and registers the daily cron at `30 2 * * *` (08:00 IST).
3. Set all production secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`, `CLIENT_URL`, `SERVER_URL`, optional `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`/`SECRET`).

## 3. Vercel Frontend Deployment
1. Import repository in Vercel with Root Directory set to `frontend` (Build Command: `npm run build`, Output Directory: `dist`).
2. Update `frontend/vercel.json` `/api/(.*)` rewrite destination from placeholder `https://careersetu-api.vercel.app/api/$1` to your actual deployed backend URL.
3. Set `VITE_API_BASE_URL=/api/v1` so cookies (`HttpOnly`, `SameSite=Lax`) operate over same-origin proxy.

## 4. Docker Local Development
```bash
docker compose up --build
```
Starts MongoDB 7, Express backend (`5000`), and Vite frontend (`5173`).

## 5. Free-Tier Operational Constraints
- Vercel Hobby plan limits serverless function execution duration (typically 10s–60s depending on plan) and limits Cron jobs to once daily (`30 2 * * *`).
- MongoDB Atlas M0 provides 512 MB storage and does not include automated cloud snapshots; use encrypted `mongodump` exports for backups.
- Gemini free-tier quotas vary by model and Google Cloud billing status; daily request caps (`GEMINI_MAX_DAILY_REQUESTS`) and deterministic fallbacks prevent runaway usage.

# Security Architecture & Data Privacy

## 1. Authentication & Sessions
- Passwords hashed with `bcryptjs` (cost 10).
- Short-lived JWT access tokens (`15m`) + rotating refresh tokens (`7d`, unique `jti`, SHA-256 hashed in `Session` with TTL auto-expiry and family-wide revocation on token reuse).
- Strict brute-force rate limiting (`authRateLimiter`) on `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`.
- Enumeration-safe password reset (`POST /auth/forgot-password`) with 30-minute one-time token and automatic revocation of all active sessions upon reset.

## 2. OAuth & Gmail Execution Safety
- Google Sign-In (`openid email profile`) and Gmail (`https://www.googleapis.com/auth/gmail.send`) use independent OAuth consent flows with signed JWT CSRF `state` parameters (`10m` expiry).
- Refresh tokens are encrypted at rest with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) using unique 12-byte random IVs and authentication tags; decrypted tokens are never sent to the frontend or logged.
- Gmail sending requires an `APPROVED` `ApprovalRequest` matching the exact `draftHash` (`recipientEmail`, `subject`, `body`, `resumeId`). Editing any field invalidates prior approval.
- Daily send cap (`MAX_APPLICATION_EMAILS_PER_DAY`, default 5), 24-hour per-recipient duplicate check, atomic `APPROVED -> SENDING` lock, and conservative `SEND_STATUS_UNKNOWN` handling on ambiguous network errors.

## 3. API, SSRF, AI & Privacy Controls
- `sanitizeNoSqlInput` recursively strips `$`-prefixed MongoDB operator keys and `__proto__`/`constructor`/`prototype` from `req.body` and `req.query`.
- SSRF guard (`ssrfGuard.js`) blocks `localhost`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`, non-HTTP/HTTPS protocols, and unsafe redirects.
- AI Guardrails: `permissionGuard` strips model-supplied `userId` and blocks `EXTERNAL_WRITE` inside `CHAT_LOOP`; `promptInjectionGuard` isolates untrusted documents; `privacyGuard` excludes sensitive government eligibility fields (`dateOfBirth`, `category`, physical metrics) from general AI prompts; `resume.service.js` redacts emails/phones/IDs before AI analysis.
- Technical safeguards are implemented; formal legal/GDPR/DPDP compliance certification is not claimed without independent legal review.

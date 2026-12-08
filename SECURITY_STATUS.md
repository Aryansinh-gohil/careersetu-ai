# SECURITY_STATUS.md — CareerSetu AI 2.0

Last Updated: 2026-12-09

## Security Controls Status
| Control | Status | Verification Evidence |
|---|---|---|
| Password Hashing & Brute-Force Rate Limiting | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `bcryptjs` (cost 10) + `authRateLimiter` (20/15m) |
| JWT + Refresh Token Rotation & Reuse Revocation | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `workflowsAndSecurity.test.js` verifies rotation & reuse 401 |
| Enumeration-Safe Password Reset + Session Revocation | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `securityHardening.test.js` verifies generic response & token invalidation |
| NoSQL Injection & Prototype Pollution Sanitizer | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `sanitizeNoSqlInput` strips `$`-keys & `__proto__` |
| AES-256-GCM OAuth Token Encryption | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `matchingAndEligibility.test.js` roundtrip verified |
| Approval-Bound Gmail Execution (`draftHash`) | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | Tampered draft invalidation & 24h duplicate block verified |
| SSRF Protection (`localhost`, private IPs, metadata) | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `matchingAndEligibility.test.js` & `securityHardening.test.js` |
| AI Permission, Skill Allowlist & Prompt Injection Guards | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `skillsAndGuardrails.test.js` & `runEvaluations.js` (15/15) |
| Frontend XSS Markdown & URL Sanitization | `IMPLEMENTED` / `TESTED_WITH_MOCKS` | `coreComponents.test.jsx` & `securityAndFormatters.test.js` |
| Dependency Audit (`npm audit`) | `PARTIALLY_IMPLEMENTED` | Upgraded `nodemailer@latest` & `@google/genai@latest` (resolved 4 advisories). 4 remain: `vitest`/`tinypool`/`@vitest/mocker` (dev-only) and `zod <4.6.6` (v3 retained for `@hookform/resolvers` compatibility, mitigated via 2MB payload cap & array `.max()` bounds). |
| GitHub Security Scanning (`CodeQL`, `Dependabot`) | `IMPLEMENTED` | Configured in `.github/workflows/security.yml` & `.github/dependabot.yml` (runs on GitHub push) |

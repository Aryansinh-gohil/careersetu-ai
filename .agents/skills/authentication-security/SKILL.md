---
name: authentication-security
description: Enforce secure password hashing, brute-force limits, JWT verification, refresh token rotation with reuse revocation, and enumeration-safe password reset.
---
# Authentication Security
## Activation Conditions
Use when modifying `auth.routes.js`, `auth.middleware.js`, or session models.
## Workflow & Verification
Verify Bcrypt hashing, `jti` uniqueness, refresh reuse revocation, HttpOnly cookies, and rate limiting.

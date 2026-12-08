---
name: oauth-security
description: Secure Google Sign-In and Gmail OAuth2 flows with signed CSRF state, least-privilege scopes, AES-256-GCM encrypted refresh tokens, and clean disconnection.
---
# OAuth Security
## Activation Conditions
Use when modifying `googleOAuth.service.js`, `integrations.routes.js`, or Gmail token handling.
## Workflow & Verification
Separate login vs `gmail.send` consent, encrypt refresh tokens with unique nonces, never expose tokens to client or logs.

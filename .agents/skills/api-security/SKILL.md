---
name: api-security
description: Harden Express REST APIs against NoSQL injection, mass assignment, BOLA, prototype pollution, oversized payloads, and unvalidated queries.
---
# API Security
## Activation Conditions
Use when auditing Express middleware and route handlers.
## Workflow & Verification
Apply `sanitizeNoSqlInput`, Zod validation, explicit writable field allowlists, Helmet, CORS allowlist, and audit logging.

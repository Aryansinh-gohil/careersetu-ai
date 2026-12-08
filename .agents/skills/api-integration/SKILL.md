---
name: api-integration
description: Connect every UI action to verified Express REST endpoints through a centralized Axios client with safe token refresh, timeout, and normalized errors.
---

# API Integration

## Activation Conditions
Use when writing API service modules, Axios interceptors, or error handling hooks.

## Principles
- Use `VITE_API_BASE_URL` (default `/api/v1` for same-origin proxy compatibility).
- Send `withCredentials: true` plus Bearer token when present.
- Prevent infinite refresh-token retry loops using a single-flight refresh promise and `_retry` guard.
- Never fabricate responses for unimplemented endpoints.

## Acceptance Criteria & Testing
Matches `docs/frontend/API_CONTRACTS.md` 1:1; session expiry refreshes cleanly or redirects to `/login`.

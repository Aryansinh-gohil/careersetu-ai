---
name: frontend-security
description: Enforce XSS protection, safe Markdown sanitization, URL protocol allowlisting, protected route guards, and zero secret exposure in client bundles.
---

# Frontend Security

## Activation Conditions
Use when rendering user/AI content, external links, file uploads, and authentication flows.

## Principles
- Sanitize Markdown via `rehype-sanitize`; never use `dangerouslySetInnerHTML` on untrusted strings.
- Validate external URLs strictly for `http:` or `https:` and attach `rel="noopener noreferrer"`.
- Never place backend secrets or OAuth tokens in `VITE_*` env vars or `localStorage` beyond short-lived client access token if needed alongside HttpOnly cookies.

## Acceptance Criteria & Testing
XSS/javascript-URI payloads are blocked by `safeHref` and Markdown tests.

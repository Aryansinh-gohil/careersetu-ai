---
name: generative-ui
description: Render structured, schema-validated interactive AI response blocks through an allowlisted component registry with safe Markdown sanitization.
---

# Generative UI

## Activation Conditions
Use when rendering `structuredCards`, `citations`, or typed UI blocks returned by the AI orchestrator.

## Principles
- Allowlist component types (`IT_JOB`, `GOVT_JOB`, `COMPANY`, `APPLICATION_DRAFT`, `AGENT_CONFIG`, etc.).
- Sanitize all Markdown using `react-markdown` + `remark-gfm` + `rehype-sanitize`.
- Validate external URLs (`http:` / `https:` only) before rendering clickable links.

## Workflow
1. Map backend `structuredCards` cleanly in `RichResponseRenderer`.
2. Wire card action buttons directly to real mutations (save job, view details, prepare draft, open approval center).
3. Render unknown block types gracefully as safe fallback summaries.

## Acceptance Criteria & Testing
XSS payloads in Markdown or external links are neutralized; interactive cards trigger real API actions.

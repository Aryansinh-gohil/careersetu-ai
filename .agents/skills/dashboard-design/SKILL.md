---
name: dashboard-design
description: Design compact, decision-oriented overview dashboards powered exclusively by real database metrics and daily briefings.
---

# Dashboard Design

## Activation Conditions
Use when building `/app/overview` and analytics visualizations.

## Principles
- Overview complements (never replaces) the AI Assistant home screen.
- Every metric comes from `/api/v1/dashboard/summary`, `/briefing`, `/activity`, and `/analytics`.
- Provide clean empty states when counts are zero rather than inventing sample numbers.

## Acceptance Criteria & Testing
Renders real backend counts, daily briefing items, and responsive activity summaries without fabricated stats.

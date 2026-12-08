---
name: ai-product-design
description: Design CareerSetu AI as a goal-oriented personal AI career agent rather than a passive job board or generic dashboard.
---

# AI Product Design

## Activation Conditions
Use when designing user journeys spanning discovery, matching, drafting, approval, and tracking.

## Principles
- Make the AI Assistant the default authenticated workspace (`/app`).
- Keep key actions (save job, inspect match, prepare draft) inline inside conversations, with dedicated pages for deep management.
- Never claim capabilities the backend lacks; surface disabled/unconfigured states transparently.

## Workflow
1. Ground every AI claim in backend-verified entities and official citations.
2. Require explicit human confirmation before any external email transmission.

## Acceptance Criteria & Testing
End-to-end workflows complete naturally from chat or dedicated workspaces without fabricated states.

---
name: frontend-testing
description: Verify frontend reliability with Vitest, React Testing Library, User Event, and real component/workflow tests using mocked API boundaries.
---

# Frontend Testing

## Activation Conditions
Use when writing unit, component, and workflow tests in `frontend/tests/`.

## Principles
- Test utilities (URL validation, error normalization, date formatting), core components (ChatComposer, ITJobCard, EligibilityResult, ApprovalDialog), and multi-step user flows.
- Never send real Gmail emails or call live Gemini APIs in tests.

## Acceptance Criteria & Testing
`npm --workspace=frontend run test` passes 100% with deterministic assertions.

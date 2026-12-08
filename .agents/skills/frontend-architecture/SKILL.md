---
name: frontend-architecture
description: Build a scalable, modular React feature-based architecture with separated business logic, centralized API clients, route-level code splitting, and error boundaries.
---

# Frontend Architecture

## Activation Conditions
Use when structuring directories, creating feature modules, configuring routing, or splitting components.

## Principles
- Feature-based folder isolation (`src/features/<domain>/`).
- Keep presentational UI components free of direct HTTP/business logic.
- Lazy-load feature pages via `React.lazy` and `Suspense`.

## Workflow
1. Audit backend endpoints before creating feature API hooks.
2. Place reusable primitives in `src/components/ui/` and layout shells in `src/components/layout/`.
3. Wrap routes in ErrorBoundaries and auth/onboarding guards.

## Common Mistakes
- Putting all logic into `App.jsx` or mixing Axios calls inside UI cards.

## Acceptance Criteria & Testing
Clean modular imports, zero circular dependencies, successful Vite production chunk splitting.

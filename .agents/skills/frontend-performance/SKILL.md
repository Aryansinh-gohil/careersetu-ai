---
name: frontend-performance
description: Optimize bundle size and runtime responsiveness using route-level lazy loading, debounced search, TanStack Query caching, and lightweight icons.
---

# Frontend Performance

## Activation Conditions
Use when configuring Vite chunks, router lazy imports, and list/search inputs.

## Principles
- Lazy-load every feature page via `React.lazy`.
- Debounce search inputs (300ms) instead of firing requests on every keystroke.
- Manual vendor chunking for React/Router/Recharts where helpful.

## Acceptance Criteria & Testing
Vite production build completes with split route chunks and zero bundle errors.

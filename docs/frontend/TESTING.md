# Accessibility, Performance & Testing (`docs/frontend/`)

- **Accessibility**: Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), explicit `<label>`/`aria-label` bindings on forms & icon buttons, `Escape` dialog dismissal, `prefers-reduced-motion` support, and text+icon pairing on all status/eligibility badges (never color-only).
- **Performance**: Route-level `React.lazy` code splitting across all pages, 300ms debounced search on IT Jobs, TanStack Query caching (`staleTime: 30s`), and static Vite production build.
- **Testing**: Vitest + React Testing Library + `@testing-library/user-event` in `frontend/tests/`. Automated browser Playwright E2E visual review is pending Playwright browser installation/runtime in local environment (documented honestly in `FRONTEND_STATUS.md`).

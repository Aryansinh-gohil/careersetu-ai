# Frontend Architecture (`docs/frontend/ARCHITECTURE.md`)

- **Framework**: React 19 + Vite 6 + JavaScript ES Modules + Tailwind CSS.
- **Routing**: `frontend/src/app/router.jsx` with `React.lazy` route splitting, `ErrorBoundary`, and `ProtectedRoute` guards.
- **State**:
  - **TanStack Query**: Owns all server state (conversations, jobs, government notices, companies, agents, applications, approvals, resumes, memory, calendar, notifications, dashboard). Cleared on logout via `queryClient.clear()`.
  - **Zustand**: Owns client UI state (`uiStore.js`: theme, sidebar collapse, context panel, command palette, composer drafts; `authStore.js`: user metadata & session hydration).
  - **URL Search Params**: Syncs filters & pagination on IT Jobs and Government Jobs pages.
- **API Client**: `frontend/src/services/apiClient.js` with `withCredentials: true`, Bearer token injection, single-flight refresh rotation, and error normalization (`normalizeApiError`).

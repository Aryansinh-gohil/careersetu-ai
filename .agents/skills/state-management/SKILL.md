---
name: state-management
description: Separate server state (TanStack Query), client UI state (Zustand), and shareable filter state (URL search params), clearing user caches on logout.
---

# State Management

## Activation Conditions
Use when managing API queries, mutations, theme/sidebar stores, or filter URLs.

## Principles
- TanStack Query owns all backend data (`jobs`, `government`, `agents`, `applications`, `memory`, `calendar`, `notifications`).
- Zustand owns UI state (`sidebarCollapsed`, `contextPanelOpen`, `theme`, `composerDrafts`, `authSession` non-sensitive metadata).
- `queryClient.clear()` executes on logout or account deletion to prevent cross-user cache leakage.

## Acceptance Criteria & Testing
Logout clears all query caches and Zustand session state; filter state syncs to URL query params.

# FRONTEND_SPEC.md — CareerSetu AI 2.0 Frontend Specification

## 1. Product Identity & Visual Language
- **Name**: CareerSetu AI — *Your Career. Your AI Agent. Your Future.*
- **Design Direction**: Minimal, AI-first 3-panel workspace inspired by ChatGPT, Linear, Perplexity, and Vercel. Neutral dark-first surface palette (`#0D0F12` / `#15181D` / `#1B1F26`) with restrained indigo accent (`#818CF8` dark, `#4F46E5` light) and full light/system theme parity.
- **Typography**: `Inter` sans-serif + monospace for IDs/advertisement numbers.

## 2. Routing Architecture
- Public: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`
- Onboarding Guarded: `/onboarding`
- Authenticated App Shell (`/app`):
  - Default `/app` & `/app/chat/:conversationId?` (AI Assistant)
  - `/app/overview` (Dashboard + Daily Briefing + Analytics)
  - `/app/agents`, `/app/agents/new`, `/app/agents/:agentId`
  - `/app/jobs`, `/app/jobs/:jobId`
  - `/app/government`, `/app/government/:jobId`
  - `/app/companies`, `/app/companies/:companyId`
  - `/app/saved`, `/app/applications`, `/app/applications/:applicationId`, `/app/approvals`
  - `/app/resumes`, `/app/resumes/:resumeId`
  - `/app/calendar`, `/app/skills`, `/app/memory`, `/app/notifications`
  - `/app/settings/*` (profile, preferences, integrations, security, ai)

## 3. State Boundaries
- **TanStack Query**: All server state (jobs, government notices, companies, agents, applications, approvals, resumes, memories, notifications, calendar, dashboard). Cleared via `queryClient.clear()` on logout.
- **Zustand**: UI state (`theme`, `sidebarCollapsed`, `contextPanelOpen`, `contextPanelPayload`, `composerDrafts`, `authSession` user metadata & token).
- **URL Search Params**: Filter/search/pagination state on IT Jobs, Government Jobs, and Companies.

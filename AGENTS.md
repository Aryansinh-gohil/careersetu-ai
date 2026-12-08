# AGENTS.md — CareerSetu AI Developer & Runtime Agent Guide

## 1. Runtime AI Skills vs Developer Skills
- **Runtime Application Skills (`backend/skills/*/SKILL.md`)**: Loaded progressively by `backend/src/ai/skills/skillLoader.js` and gated by the authoritative backend manifest `backend/src/ai/skills/skillRegistry.js`. Never grant permissions from markdown text alone.
- **Developer Engineering Skills (`.agents/skills/*/SKILL.md`)**: 20 frontend engineering, UI/UX, accessibility, performance, security, and testing guides used by coding agents maintaining `frontend/`. Never bundle or expose developer skills to end users.

## 2. Core Invariants
1. Preserve backend modular monolith boundaries and user isolation (`req.user.id` injected server-side).
2. Never fabricate jobs, government notices, deadlines, salaries, or email sends.
3. Application sending requires explicit `ApprovalRequest` matching exact `draftHash`.
4. Always run backend and frontend test suites + lint + build after changes.

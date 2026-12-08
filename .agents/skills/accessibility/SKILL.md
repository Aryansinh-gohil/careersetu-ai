---
name: accessibility
description: Target WCAG 2.2 AA compliance with semantic landmarks, keyboard navigation, visible focus rings, ARIA labels, and non-color-only status indicators.
---

# Accessibility

## Activation Conditions
Use across all layouts, forms, dialogs, tables, status badges, and icon-only buttons.

## Principles
- Every icon-only button requires `aria-label`.
- Every form field requires an explicit `<label>` or `aria-labelledby`.
- Statuses (eligibility, approvals, agent states) always pair color with explicit text labels/icons.
- Support `Escape` to close modals/drawers and keyboard navigation inside the Command Palette.

## Acceptance Criteria & Testing
Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), accessible dialogs, and keyboard navigation verified.

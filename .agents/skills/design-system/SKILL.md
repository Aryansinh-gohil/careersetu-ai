---
name: design-system
description: Implement centralized CSS custom properties, Inter/Geist typography scale, neutral monochromatic palette with indigo accent, and flash-free dark/light/system themes.
---

# Design System

## Activation Conditions
Use when configuring Tailwind tokens, CSS variables, theme switching, typography, and component radii.

## Principles
- Use centralized CSS tokens (`--background`, `--surface`, `--surface-elevated`, `--border`, `--text-primary`, `--accent`).
- Base spacing on 4px increments and restrained radii (6–12px for controls/cards, 16–20px for chat composer).
- Prevent theme flash on initial load via synchronous head/boot script.

## Workflow
1. Define dark and light tokens in `src/styles/tokens.css`.
2. Map tokens into `tailwind.config.js`.
3. Persist theme preference (`dark`, `light`, `system`) in Zustand and sync with backend preferences.

## Common Mistakes
- Hardcoding hex colors inside components instead of semantic tokens.

## Acceptance Criteria & Testing
Seamless theme toggle across all pages with WCAG AA contrast compliance.

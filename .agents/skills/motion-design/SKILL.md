---
name: motion-design
description: Apply subtle, purposeful opacity and transform transitions (100–300ms) while respecting prefers-reduced-motion.
---

# Motion Design

## Activation Conditions
Use for sidebar drawers, dialogs, dropdowns, expandable timelines, and subtle message entrance transitions.

## Principles
- Use Framer Motion `MotionConfig reducedMotion="user"` globally.
- Keep micro-interactions 100–150ms and layout drawers 200–300ms.
- Avoid continuous decorative animations or particle effects.

## Acceptance Criteria & Testing
Smooth transitions with `prefers-reduced-motion` honored globally.

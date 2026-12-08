# Design System (`docs/frontend/DESIGN_SYSTEM.md`)

- **Typography**: `Inter` sans-serif + system monospace for advertisement numbers and code blocks.
- **Theme Tokens (`frontend/src/styles/tokens.css`)**:
  - **Dark Theme**: `#0D0F12` background, `#15181D` surface, `#1B1F26` elevated surface, `#292E37` border, `#F4F5F7` primary text, `#A1A8B3` secondary text, `#818CF8` indigo accent.
  - **Light Theme**: `#FAFAFB` background, `#FFFFFF` surface, `#F3F4F6` elevated surface, `#E4E7EC` border, `#17191D` primary text, `#525866` secondary text, `#4F46E5` indigo accent.
- **Theme Persistence**: `useUiStore` persists `theme` (`dark`, `light`, `system`) and a synchronous boot script in `index.html` prevents initial theme flashing.
- **Reduced Motion**: `MotionConfig reducedMotion="user"` and CSS `@media (prefers-reduced-motion: reduce)` rule.

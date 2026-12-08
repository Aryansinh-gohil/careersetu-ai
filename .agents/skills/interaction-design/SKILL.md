---
name: interaction-design
description: Ensure predictable hover, focus, active, loading, confirmation, and keyboard interactions across every control.
---

# Interaction Design

## Activation Conditions
Use when implementing buttons, dialogs, dropdowns, command palettes, and destructive actions.

## Principles
- Every interactive control must show clear feedback and call a real handler.
- Require explicit confirmation for destructive deletions and email approvals; never optimistically mark an email as sent.
- Provide `Ctrl+K` / `Cmd+K` Command Palette for rapid keyboard navigation.

## Acceptance Criteria & Testing
No dead buttons; confirmation dialogs guard destructive actions and approval execution.

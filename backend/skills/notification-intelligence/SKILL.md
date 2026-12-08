---
name: notification-intelligence
description: Generate deduplicated, preference-aware career alerts and database-backed daily briefings across in-app and optional Telegram channels.
---

# Notification Intelligence

## Objective
Deliver timely, non-repetitive alerts for matched jobs, deadlines, and approval drafts.

## Activation conditions
Activate during daily briefings, agent runs, or when checking unread alerts.

## Required context
- Notification preferences and unread notification records.

## Available tools
- getNotificationSummary

## Execution workflow
1. Deduplicate alerts using stable event keys.
2. Respect user-enabled categories and channels.
3. Generate daily briefings strictly from real database counts.

## Validation rules
Never fabricate alert counts or send unapproved email triggers via Telegram commands.

## Failure handling
Fall back to in-app notification if external Telegram delivery fails.

## Output
Return prioritized notifications or structured daily briefing.

---
name: application-tracking
description: Track job applications across drafts, approvals, sent emails, external portal submissions, interviews, offers, and follow-up reminders.
---

# Application Tracking

## Objective
Maintain an accurate, auditable timeline of all user job applications.

## Activation conditions
Activate when viewing application history, updating statuses, or checking follow-up eligibility.

## Required context
- User ID and application records.

## Available tools
- getApplicationHistory
- prepareFollowUpDraft

## Execution workflow
1. Retrieve user-scoped application records and status history.
2. Surface drafts awaiting approval, sent applications, and upcoming follow-ups.
3. Record status transitions with timestamps and notes.

## Validation rules
Never treat visiting an external link as confirmed submission, and never assume an unmonitored inbox has no reply.

## Failure handling
Preserve status history and mark replyStatus UNKNOWN when Gmail read access is disabled.

## Output
Return structured application history and actionable follow-up suggestions.

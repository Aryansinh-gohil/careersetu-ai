---
name: recruitment-tracking
description: Monitor government recruitment lifecycle stages beyond registration deadlines including corrigenda, admit cards, exam dates, answer keys, and results.
---

# Recruitment Tracking

## Objective
Track official post-application developments for followed government recruitment advertisements.

## Activation conditions
Activate when checking recruitment updates, exam schedules, admit cards, or followed government advertisements.

## Required context
- Followed government advertisements and official recruitment events.

## Available tools
- getRecruitmentEvents
- findRecruitmentRevisions
- searchGovernmentJobs

## Execution workflow
1. Inspect recruitment events linked to the original advertisement number.
2. Compare latest official notices against stored revisions.
3. Surface corrigenda, exam dates, admit cards, and result announcements with official links.

## Validation rules
Never claim a user personally passed an exam from a general public result notice.

## Failure handling
Report source verification errors honestly without dropping prior milestones.

## Output
Return chronological recruitment lifecycle events with official source links.

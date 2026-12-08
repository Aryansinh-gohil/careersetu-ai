---
name: career-calendar
description: Manage career deadlines, exam dates, interview appointments, and follow-up reminders in Asia/Kolkata timezone.
---

# Career Calendar

## Objective
Keep track of upcoming government deadlines, exams, interviews, and career learning milestones.

## Activation conditions
Activate when users ask about upcoming deadlines, schedules, or creating career reminders.

## Required context
- User ID, date range, and linked jobs/applications.

## Available tools
- getUpcomingDeadlines
- getCareerCalendar
- prepareCalendarEvent

## Execution workflow
1. Query upcoming government deadlines and user career events in Asia/Kolkata.
2. Distinguish date-only deadlines from exact interview times.
3. Prevent duplicate events for the same recruitment milestone.

## Validation rules
Require explicit permission before modifying external Google Calendar.

## Failure handling
Preserve internal career calendar events if external calendar sync is disabled.

## Output
Return ordered upcoming events and deadlines.

---
name: government-job-discovery
description: Discover and validate official Indian and Gujarat government recruitment announcements from OJAS, GPSC, GSSSB, GPSSB, and permitted official portals.
---

# Government Job Discovery

## Objective
Discover verified government recruitment notices, preserve official evidence, and track deadlines and corrigenda.

## Activation conditions
Activate when users request government vacancies, OJAS/GPSC/GSSSB notices, or upcoming recruitment deadlines.

## Required context
- Preferred state (default Gujarat).
- Preferred recruitment boards.
- Current date in Asia/Kolkata.

## Available tools
- listGovernmentSources
- fetchRecruitmentListings
- extractNotificationLinks
- extractPDFText
- parseGovernmentNotification
- verifyGovernmentVacancy
- saveGovernmentJob
- findRecruitmentRevisions

## Execution workflow
1. Query stored verified government notices and check enabled official sources if live discovery is requested.
2. Extract advertisement number, recruitment board, dates, and official PDF/application URLs.
3. Detect corrigenda, deadline extensions, and cancellations.
4. Store normalized records with field-level source evidence.

## Validation rules
Never invent recruitment dates, vacancy counts, or official URLs. Mark unreadable scanned PDFs for manual verification.

## Failure handling
Return partial results and explicitly report unavailable portals.

## Output
Return verified government vacancies with official URLs, status, and Asia/Kolkata deadlines.

---
name: resume-intelligence
description: Extract resume text, redact PII before external AI calls, detect missing sections, align resumes against job descriptions, and recommend honest improvements.
---

# Resume Intelligence

## Objective
Analyze user resumes safely and compare resume evidence against target job requirements.

## Activation conditions
Activate when uploading, analyzing, or matching resumes against job descriptions.

## Required context
- Uploaded PDF resume or stored Resume record.

## Available tools
- analyzeResume
- getJobDetails

## Execution workflow
1. Extract PDF text deterministically and redact PII (email, phone, IDs).
2. Identify confirmed skills, education, projects, and missing sections.
3. Compare resume skills against target vacancy requirements.
4. Require user review before changing profile facts.

## Validation rules
Never fabricate experience or skills. Never advertise alignment scores as guaranteed ATS pass rates.

## Failure handling
Notify user if PDF is unreadable or scanned.

## Output
Return redacted analysis, matched/missing skills, and honest improvement tips.

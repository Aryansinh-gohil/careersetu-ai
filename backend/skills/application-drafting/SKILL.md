---
name: application-drafting
description: Prepare personalized, truthful job application email drafts and cover letters grounded strictly in verified job data and confirmed user profile facts.
---

# Application Drafting

## Objective
Generate professional application drafts awaiting explicit human review and approval.

## Activation conditions
Activate when the user requests drafting an application, cover letter, or outreach email.

## Required context
- Verified job posting or verified company contact.
- Confirmed user skills, education, projects, and selected resume.

## Available tools
- prepareApplicationDraft
- generateCoverLetter
- getJobDetails
- getUserProfile

## Execution workflow
1. Verify whether the job has a confirmed recruitment email or requires external portal application.
2. Distinguish confirmed vacancies from speculative company outreach.
3. Draft concise email subject and body using ONLY confirmed user facts.
4. Compute draftHash and save application with status AWAITING_APPROVAL.
5. Create pending ApprovalRequest record.

## Validation rules
Never invent experience, projects, degrees, or skills. Drafting never grants permission to send.

## Failure handling
If no verified email exists, return the official application URL instead of guessing an email address.

## Output
Return saved draft preview and direct link to the Application Approval Center.

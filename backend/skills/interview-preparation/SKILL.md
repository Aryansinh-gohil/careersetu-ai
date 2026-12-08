---
name: interview-preparation
description: Generate role-specific technical, coding, project, and HR practice interview questions tailored to a job posting and user resume.
---

# Interview Preparation

## Objective
Prepare candidates for interviews using actual job requirements and confirmed candidate projects.

## Activation conditions
Activate when users request interview prep or mock interview practice (subject to feature enablement).

## Required context
- Target role or job posting, user skills, and confirmed projects.

## Available tools
- getJobDetails
- getUserProfile

## Execution workflow
1. Inspect target job skills and user project stack.
2. Generate tailored technical, project-deep-dive, and behavioral practice questions.
3. Label generated questions clearly as practice preparation.

## Validation rules
Never claim generated questions were officially leaked or previously asked by a specific company without evidence.

## Failure handling
Provide deterministic topic checklist if Gemini quota is unavailable.

## Output
Return categorized practice questions and study focus areas.

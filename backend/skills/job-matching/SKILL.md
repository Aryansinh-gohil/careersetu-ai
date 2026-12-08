---
name: job-matching
description: Score and rank private IT vacancies against candidate skills, experience, education, projects, location, and preferences with transparent, reproducible weights.
---

# Job Matching

## Objective
Rank verified IT vacancies and explain why each opportunity fits or misses candidate requirements.

## Activation conditions
Activate when ranking IT jobs, analyzing fit, or shortlisting jobs for drafts.

## Required context
- Candidate profile, confirmed skills, projects, experience years, and preferences.

## Available tools
- getJobMatch
- searchStoredITJobs
- getRecommendedJobs

## Execution workflow
1. Normalize skill synonyms (e.g., JS -> JavaScript, Postgres -> PostgreSQL).
2. Evaluate mandatory requirements separately from preferred skills.
3. Compute weighted breakdown (skills 40%, experience 15%, education 10%, projects 10%, location 10%, role 10%, type 5%).
4. Never equate distinct technologies (e.g., React != Angular).

## Validation rules
Never present match score as employer hiring probability.

## Failure handling
Lower confidence score when job skills or user profile fields are sparse.

## Output
Return reproducible score, matched/missing skills, mandatory failures, and explanation.

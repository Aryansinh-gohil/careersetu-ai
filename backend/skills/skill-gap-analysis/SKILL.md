---
name: skill-gap-analysis
description: Analyze skill frequency across verified job postings for a target role and compare against confirmed user skills.
---

# Skill Gap Analysis

## Objective
Identify high-priority missing technical skills grounded in verified job postings.

## Activation conditions
Activate when users ask what skills they are missing for a target role.

## Required context
- Target role, verified IT job postings in database, confirmed user skills.

## Available tools
- getSkillInsights

## Execution workflow
1. Sample verified IT postings matching the target role.
2. Normalize skill synonyms and compute occurrence counts and percentages.
3. Compare against user profile skills and rank priorities.

## Validation rules
Always disclose sample size and source coverage. Never fabricate market percentages.

## Failure handling
State clearly when database sample size is small or empty.

## Output
Return skill demand breakdown, missing skills, and sample coverage notice.

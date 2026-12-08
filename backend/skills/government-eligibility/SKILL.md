---
name: government-eligibility
description: Deterministically evaluate user eligibility against official Indian and Gujarat government recruitment criteria including education, age cutoff, relaxation, and physical norms.
---

# Government Eligibility

## Objective
Provide accurate, deterministic government recruitment eligibility evaluations without AI overrides.

## Activation conditions
Activate when users ask if they are eligible for a government recruitment or search eligible government jobs.

## Required context
- Confirmed user education, completion status, date of birth, category, domicile, and physical details when required.
- Structured government recruitment criteria.

## Available tools
- checkGovernmentEligibility
- getGovernmentJobDetails
- getUserProfile

## Execution workflow
1. Retrieve structured recruitment rules and authorized user profile fields locally.
2. Run deterministic eligibility rules (never override with Gemini).
3. Flag pursuing students separately from completed graduates.
4. Compute exact age on cutoff date with inclusive boundaries and category relaxations.
5. Identify missing profile information clearly.

## Validation rules
Never assume a pursuing student has completed graduation. Keep sensitive attributes local when deterministic logic suffices.

## Failure handling
Return INSUFFICIENT_INFORMATION or MANUAL_VERIFICATION_REQUIRED when data is missing.

## Output
Return ELIGIBLE, POTENTIALLY_ELIGIBLE, NOT_ELIGIBLE, INSUFFICIENT_INFORMATION, or MANUAL_VERIFICATION_REQUIRED with criteria breakdown and disclaimer.

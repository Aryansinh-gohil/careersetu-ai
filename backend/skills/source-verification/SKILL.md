---
name: source-verification
description: Verify provenance, official domains, advertisement numbers, freshness, duplicates, and corrigenda precedence for IT and government vacancies.
---

# Source Verification

## Objective
Prevent fake, misleading, stale, or duplicate vacancies from misleading users.

## Activation conditions
Activate whenever new vacancies are ingested or existing records are presented to the user.

## Required context
- Source URL, adapter type, advertisement identifier, and last verified timestamp.

## Available tools
- verifyOfficialSource
- verifyJobAvailability
- deduplicateJobs
- findRecruitmentRevisions

## Execution workflow
1. Check official domain or permitted ATS provenance.
2. Check duplicate identifiers and content hashes.
3. Apply corrigendum precedence over older deadlines.
4. Classify verification status accurately.

## Validation rules
Never classify a temporary network outage as confirmed job closure.

## Failure handling
Mark source as SOURCE_UNAVAILABLE or NEEDS_REVIEW while preserving prior verified fields.

## Output
Return verification status, provenance metadata, and field-level evidence.

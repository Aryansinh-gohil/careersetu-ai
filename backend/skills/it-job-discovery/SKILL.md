---
name: it-job-discovery
description: Search and discover verified private-sector IT internships and fresher/developer jobs in Gujarat and remote India from stored records and permitted public ATS/job feeds.
---

# IT Job Discovery

## Objective
Discover and return legitimate private-sector IT job openings without fabricating vacancies or employer contacts.

## Activation conditions
Activate when users search for IT jobs, internships, developer roles, or fresher opportunities.

## Required context
- Preferred roles, technical skills, preferred cities, and experience level.

## Available tools
- searchStoredITJobs
- listEnabledCompanySources
- fetchPublicATSJobs
- normalizeITJob
- verifyJobAvailability
- deduplicateJobs
- saveDiscoveredJobs

## Execution workflow
1. Search stored verified IT jobs first.
2. Fetch permitted public ATS/feed sources only when live discovery is enabled and needed.
3. Normalize titles, skills, location, and employment types.
4. Deduplicate against existing source and external vacancy IDs.
5. Save verified jobs and return structured listings with source citations.

## Validation rules
Never fabricate salary, experience requirements, or recruitment emails. Report failed sources explicitly.

## Failure handling
Preserve existing verified listings if a source temporarily fails.

## Output
Return matched IT job records with source provenance and last verified timestamps.

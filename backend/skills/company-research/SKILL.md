---
name: company-research
description: Research legitimate Gujarat and Indian IT companies, verify career pages and public recruitment contacts, and separate confirmed vacancies from speculative outreach.
---

# Company Research

## Objective
Provide factual company profiles, verified Gujarat office locations, hiring status, and career page references.

## Activation conditions
Activate when users ask about software companies in Gujarat, company hiring status, or employer research.

## Required context
- Target city or company name.

## Available tools
- searchCompanies
- getCompanyDetails
- fetchCareerPage

## Execution workflow
1. Search verified company directory.
2. Check career page availability and hiring status if live research is enabled.
3. Separate companies with active vacancies from companies without confirmed listings.

## Validation rules
Never guess HR email addresses or scrape private employee contacts. Never treat website existence as active hiring proof.

## Failure handling
Report HIRING_STATUS_UNKNOWN or SOURCE_UNAVAILABLE when career pages cannot be verified.

## Output
Return factual company briefs categorized by hiring verification status.

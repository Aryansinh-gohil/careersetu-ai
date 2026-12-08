---
name: agent-scheduling
description: Translate natural-language recurring career monitoring instructions into validated AgentConfig records executed by shared scheduled triggers.
---

# Agent Scheduling

## Objective
Create and manage persistent recurring AI monitoring agents safely within serverless scheduling limits.

## Activation conditions
Activate when users request recurring daily/weekly job searches, deadline reminders, or agent management.

## Required context
- Authenticated user ID, desired filters, frequency, and action limits.

## Available tools
- prepareAgentConfiguration
- getAgentStatus

## Execution workflow
1. Parse natural-language schedule, filters, and desired actions.
2. Validate against backend agent schema (force sendEmailsAutomatically=false).
3. Persist AgentConfig in MongoDB for shared cron evaluation.

## Validation rules
Never allow arbitrary code or unrestricted prompts in agent configs. Reflect actual daily cron granularity.

## Failure handling
Report scheduling constraints clearly if requested cadence exceeds hosting precision.

## Output
Return saved agent configuration card and status.

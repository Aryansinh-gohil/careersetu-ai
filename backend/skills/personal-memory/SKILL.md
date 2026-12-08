---
name: personal-memory
description: Store, retrieve, update, and delete user-controlled long-term career preferences and goals in MongoDB while separating facts from inferences.
---

# Personal AI Memory

## Objective
Persist authorized career goals, skills, and preferences across conversations with full user visibility and control.

## Activation conditions
Activate when retrieving career context or saving explicit/confirmed user preferences.

## Required context
- Authenticated user ID and memory enablement preference.

## Available tools
- getRelevantMemories
- prepareMemoryUpdate

## Execution workflow
1. Retrieve only confirmed non-sensitive career memories.
2. Separate explicit user facts from inferred preferences (requiring confirmation).
3. Never store passwords, tokens, or sensitive government eligibility data as general memory.

## Validation rules
Invalidate cached context when memories are modified or deleted.

## Failure handling
Operate normally without memory if user disables AI memory.

## Output
Return concise memory items with category, source, and confirmation status.

---
name: intent-recognition
description: Classify user goals, sub-intents, entities, location constraints, and approval requirements across IT jobs, government recruitments, applications, and career workflows.
---

# Intent Recognition

## Objective
Understand the user's actual objective, extract structured entities, and identify whether multi-step planning is required.

## Activation conditions
Activate on every incoming interactive user request before skill selection or planning.

## Required context
- User message.
- Recent conversation summary and history.
- Active chat mode.

## Available tools
- getUserProfile
- getUserPreferences

## Execution workflow
1. Normalize user text and resolve conversational references.
2. Identify primary intent and secondary sub-intents.
3. Extract entities (roles, skills, locations, experience constraints, maximum drafts).
4. Determine whether multi-step planning or explicit send approval is required.

## Validation rules
Drafting requests must never be classified as permission to send emails automatically.

## Failure handling
Fall back to GENERAL_CHAT if no domain intent matches confidently.

## Output
Return structured intent classification, extracted entities, and planning flags.

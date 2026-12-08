---
name: task-planning
description: Convert complex multi-step user career objectives into dependency-ordered, backend-validated execution plans with approval checkpoints and failure strategies.
---

# Task Planning

## Objective
Break complex user requests into bounded, ordered, verifiable execution steps.

## Activation conditions
Activate when the request involves multiple sub-intents, Agent Mode, or multi-step workflows.

## Required context
- Recognized intent and extracted entities.
- Activated skill instructions.
- User permissions and execution limits.

## Available tools
- Backend tool registry catalog.

## Execution workflow
1. Identify required skills and tool dependencies.
2. Order steps respecting data dependencies and mark parallelizable steps.
3. Insert approval checkpoints before any external communication.
4. Define retry and partial-completion fallback strategy.

## Validation rules
Plans must respect maximum step limits and never authorize unrestricted external side effects.

## Failure handling
If a plan exceeds resource limits or requires ungranted permissions, reduce scope and notify the user.

## Output
Return a validated execution plan with workflow ID, ordered steps, and completion criteria.

---
name: agent-visualization
description: Communicate multi-step agent planning, tool execution, verification verdicts, and human approval checkpoints transparently using real backend workflow events.
---

# Agent Visualization

## Activation Conditions
Use when rendering agent execution timelines, workflow step progress, or agent run histories.

## Principles
- Display only real `progressEvents`, `activatedSkills`, `toolsUsed`, and `WorkflowRun`/`WorkflowStep` records from the backend.
- Never expose hidden model reasoning, private prompts, or sensitive credentials.
- Use indeterminate indicators when total steps are unknown, and real step statuses otherwise.

## Workflow
1. Render collapsible `AgentExecutionTimeline` inside assistant messages and agent detail pages.
2. Surface `WAITING_FOR_APPROVAL`, `PARTIAL_SUCCESS`, `FAILED`, and `CANCELLED` verdicts clearly with actionable next buttons.

## Acceptance Criteria & Testing
Component tests verify step status icons, collapsible details, and honest failure rendering.

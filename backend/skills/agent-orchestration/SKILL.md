---
name: agent-orchestration
description: Coordinate skills, backend tools, workflow state transitions, checkpoints, replanning, and bounded execution loops for interactive and scheduled requests.
---

# Agent Orchestration

## Objective
Coordinate skill activation, planning, tool execution, observation, verification, and response composition within strict runtime bounds.

## Activation conditions
Activate for all orchestrated multi-step workflows and agent executions.

## Required context
- Authenticated user execution context.
- Recognized intent and execution budget.

## Available tools
- All tools explicitly allowed by activated skills and user permissions.

## Execution workflow
1. Load authorized user context.
2. Select minimum required skills.
3. Generate and validate execution plan.
4. Execute steps atomically with checkpointing.
5. Observe results and replan within limits if a transient step fails.
6. Verify outputs before composing final response.

## Validation rules
Enforce maximum workflow steps (15), tool calls (25), and replanning attempts (2). Prevent circular invocations.

## Failure handling
Save checkpoint state and report partial results honestly without hiding failures.

## Output
Return verified workflow status, structured cards, citations, and concise execution summary.

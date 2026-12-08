---
name: result-verification
description: Verify that workflow steps executed cleanly, outputs are backed by real source evidence, and partial or failed steps are honestly surfaced.
---

# Result Verification

## Objective
Audit workflow execution results before responding to the user so no failures or missing data are hidden.

## Activation conditions
Activate at the end of every orchestrated workflow before composing the final response.

## Required context
- Workflow run state, executed steps, tool outputs, and errors.

## Available tools
- None (internal runtime verification step).

## Execution workflow
1. Check whether all planned steps succeeded or if any failed/timed out.
2. Verify that returned jobs/notices include valid source URLs or database IDs.
3. Check for WAITING_FOR_APPROVAL or WAITING_FOR_INFORMATION states.
4. Classify overall outcome (SUCCESS, PARTIAL_SUCCESS, FAILED, WAITING_FOR_APPROVAL, WAITING_FOR_INFORMATION, BUDGET_EXCEEDED, SOURCE_UNAVAILABLE).

## Validation rules
Never hide tool failures or fabricate completion status.

## Failure handling
Surface failed steps and concrete next actions transparently.

## Output
Return structured verification verdict and evidence checklist.

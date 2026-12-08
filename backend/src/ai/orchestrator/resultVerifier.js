export function verifyWorkflowOutcome({
  executionContext,
  completedSteps,
  failedSteps,
  pendingApprovalIds,
  intentResult,
}) {
  if (executionContext.status === 'CANCELLED') {
    return {
      verdict: 'FAILED',
      workflowStatus: 'CANCELLED',
      missingInformation: [],
      warnings: ['Workflow was cancelled before completion.'],
    };
  }

  if (executionContext.status === 'BUDGET_EXCEEDED') {
    return {
      verdict: 'BUDGET_EXCEEDED',
      workflowStatus: 'PARTIALLY_COMPLETED',
      missingInformation: [],
      warnings: ['Execution budget limit reached; returning partial verified results.'],
    };
  }

  const missingInformation = [];
  const warnings = [];

  for (const step of completedSteps) {
    if (Array.isArray(step.data)) {
      for (const item of step.data) {
        if (item?.eligibilityStatus === 'INSUFFICIENT_INFORMATION' && Array.isArray(item.missingInformation)) {
          missingInformation.push(...item.missingInformation);
        }
      }
    }
  }

  for (const fail of failedSteps) {
    warnings.push(`${fail.toolName || fail.stepId}: ${fail.error}`);
  }

  if (pendingApprovalIds.length > 0 || intentResult.requiresSendApproval) {
    return {
      verdict: 'WAITING_FOR_APPROVAL',
      workflowStatus: 'WAITING_FOR_APPROVAL',
      missingInformation: Array.from(new Set(missingInformation)),
      warnings,
    };
  }

  if (failedSteps.length > 0 && completedSteps.length === 0) {
    return {
      verdict: 'FAILED',
      workflowStatus: 'FAILED',
      missingInformation: Array.from(new Set(missingInformation)),
      warnings,
    };
  }

  if (failedSteps.length > 0) {
    return {
      verdict: 'PARTIAL_SUCCESS',
      workflowStatus: 'PARTIALLY_COMPLETED',
      missingInformation: Array.from(new Set(missingInformation)),
      warnings,
    };
  }

  if (missingInformation.length > 0) {
    return {
      verdict: 'WAITING_FOR_INFORMATION',
      workflowStatus: 'COMPLETED',
      missingInformation: Array.from(new Set(missingInformation)),
      warnings,
    };
  }

  return {
    verdict: 'SUCCESS',
    workflowStatus: 'COMPLETED',
    missingInformation: [],
    warnings,
  };
}

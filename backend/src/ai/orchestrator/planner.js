import { getToolDefinition } from '../tools/toolRegistry.js';

export function buildValidatedPlan({ goal, intentResult, allowedTools, maximumSteps = 15 }) {
  const { intent, subIntents = [], entities = {} } = intentResult;
  const steps = [];
  const allIntents = new Set([intent, ...subIntents]);

  const addStep = (stepId, skillName, toolName, args = {}, dependsOn = []) => {
    if (steps.length >= maximumSteps) return;
    const tool = getToolDefinition(toolName);
    if (!tool) return;
    // Enforce skill-level tool allowlist if present
    if (allowedTools.length > 0 && !allowedTools.includes(toolName)) return;
    // Never schedule EXTERNAL_WRITE in automated plan steps
    if (tool.riskLevel === 'EXTERNAL_WRITE') return;

    steps.push({
      stepId,
      skillName,
      toolName,
      args,
      dependsOn,
      riskLevel: tool.riskLevel,
      parallelizable: dependsOn.length === 0,
    });
  };

  // Always ground personalized workflows with user profile when searching/matching/checking eligibility
  if (
    allIntents.has('IT_JOB_SEARCH') ||
    allIntents.has('JOB_MATCH_ANALYSIS') ||
    allIntents.has('GOVERNMENT_ELIGIBILITY_CHECK') ||
    allIntents.has('APPLICATION_DRAFT')
  ) {
    addStep('load_profile', 'intent-recognition', 'getUserProfile', {});
  }

  if (allIntents.has('LIVE_RESEARCH')) {
    if (allIntents.has('GOVERNMENT_JOB_SEARCH')) {
      addStep('discover_govt', 'government-job-discovery', 'discoverGovernmentJobs', {});
    } else {
      addStep('discover_it', 'it-job-discovery', 'discoverITJobs', {});
    }
  }

  if (allIntents.has('IT_JOB_SEARCH') || allIntents.has('JOB_MATCH_ANALYSIS')) {
    const query = entities.technologies?.[0] || entities.roles?.[0] || undefined;
    const city = entities.locations?.[0] && entities.locations[0] !== 'Gujarat' ? entities.locations[0] : undefined;
    addStep(
      'search_it_jobs',
      'it-job-discovery',
      'searchITJobs',
      {
        query,
        city,
        employmentType: entities.employmentType || undefined,
        limit: 5,
      },
      steps.some((s) => s.stepId === 'discover_it') ? ['discover_it'] : []
    );
  }

  if (allIntents.has('GOVERNMENT_JOB_SEARCH') || allIntents.has('GOVERNMENT_ELIGIBILITY_CHECK')) {
    addStep(
      'search_govt_jobs',
      'government-job-discovery',
      'searchGovernmentJobs',
      {
        query: entities.board || undefined,
        board: entities.board || undefined,
        limit: 5,
      },
      steps.some((s) => s.stepId === 'discover_govt') ? ['discover_govt'] : []
    );
  }

  if (allIntents.has('COMPANY_RESEARCH') || allIntents.has('COMPANY_DISCOVERY')) {
    const city = entities.locations?.[0] && entities.locations[0] !== 'Gujarat' ? entities.locations[0] : undefined;
    addStep('search_companies', 'company-research', 'searchCompanies', { city });
  }

  if (allIntents.has('RESUME_ANALYSIS')) {
    addStep('analyze_resume', 'resume-intelligence', 'analyzeResume', {});
  }

  if (allIntents.has('APPLICATION_TRACKING')) {
    addStep('get_applications', 'application-tracking', 'getApplicationHistory', {});
  }

  if (allIntents.has('RECRUITMENT_TRACKING')) {
    addStep('get_recruitment_events', 'recruitment-tracking', 'getRecruitmentEvents', {});
  }

  if (allIntents.has('CALENDAR_MANAGEMENT')) {
    addStep('get_deadlines', 'government-job-discovery', 'getUpcomingDeadlines', {});
  }

  if (allIntents.has('CREATE_MONITORING_AGENT')) {
    const isGovt = allIntents.has('GOVERNMENT_JOB_SEARCH') || entities.board;
    addStep('create_agent', 'agent-scheduling', 'prepareAgentConfiguration', {
      name: entities.technologies?.length
        ? `${entities.technologies.slice(0, 2).join(' & ')} Career Monitor`
        : isGovt
          ? 'Gujarat Government Vacancy Monitor'
          : 'Daily IT Career Monitor',
      type: isGovt ? 'GOVERNMENT_VACANCY_MONITOR' : 'IT_JOB_MONITOR',
      roles: entities.roles || [],
      locations: entities.locations || [],
      prepareApplicationDrafts: allIntents.has('APPLICATION_DRAFT'),
    });
  }

  if (allIntents.has('UPDATE_MONITORING_AGENT') || allIntents.has('PAUSE_MONITORING_AGENT')) {
    addStep('list_agents', 'agent-scheduling', 'getAgentStatus', {});
  }

  if (allIntents.has('DAILY_BRIEFING')) {
    addStep('get_notifications', 'notification-intelligence', 'getNotificationSummary', {});
  }

  // Note: APPLICATION_DRAFT uses discovered IT jobs dynamically during workflow execution if jobId isn't known upfront
  const approvalCheckpoints = [];
  if (allIntents.has('APPLICATION_DRAFT') || allIntents.has('APPLICATION_SEND')) {
    approvalCheckpoints.push('EXPLICIT_USER_APPROVAL_REQUIRED_BEFORE_GMAIL_SEND');
  }

  return {
    goal,
    intent,
    subIntents,
    steps,
    approvalCheckpoints,
    completionCriteria: 'All non-blocked steps executed and results verified with source evidence.',
    failureStrategy: 'Retry transient failures up to 2 times; return partial verified results if a step fails.',
  };
}

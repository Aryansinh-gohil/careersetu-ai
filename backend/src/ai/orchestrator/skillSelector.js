import { activateSkills, SKILL_MANIFEST } from '../skills/skillRegistry.js';

const INTENT_TO_SKILLS = {
  GENERAL_CHAT: ['intent-recognition'],
  IT_JOB_SEARCH: ['it-job-discovery', 'job-matching', 'source-verification'],
  GOVERNMENT_JOB_SEARCH: ['government-job-discovery', 'government-eligibility', 'source-verification'],
  GOVERNMENT_ELIGIBILITY_CHECK: ['government-eligibility', 'source-verification'],
  JOB_MATCH_ANALYSIS: ['job-matching', 'it-job-discovery'],
  COMPANY_DISCOVERY: ['company-research', 'source-verification'],
  COMPANY_RESEARCH: ['company-research', 'source-verification'],
  RESUME_ANALYSIS: ['document-intelligence', 'resume-intelligence'],
  APPLICATION_DRAFT: ['it-job-discovery', 'job-matching', 'application-drafting'],
  APPLICATION_SEND: ['security-permissions', 'gmail-execution', 'application-tracking'],
  APPLICATION_TRACKING: ['application-tracking'],
  RECRUITMENT_TRACKING: ['recruitment-tracking', 'government-job-discovery'],
  LIVE_RESEARCH: ['web-research', 'it-job-discovery', 'government-job-discovery', 'source-verification'],
  CALENDAR_MANAGEMENT: ['government-job-discovery'],
  MEMORY_UPDATE: ['personal-memory'],
  CREATE_MONITORING_AGENT: ['agent-scheduling', 'it-job-discovery', 'government-job-discovery'],
  UPDATE_MONITORING_AGENT: ['agent-scheduling'],
  PAUSE_MONITORING_AGENT: ['agent-scheduling'],
  DAILY_BRIEFING: ['notification-intelligence'],
  MULTI_STEP_WORKFLOW: ['task-planning', 'agent-orchestration', 'result-verification'],
};

export async function selectAndActivateSkills({ intent, subIntents = [] }) {
  const skillSet = new Set(['intent-recognition', 'result-verification']);

  const addFor = (key) => {
    const mapped = INTENT_TO_SKILLS[key] || [];
    mapped.forEach((s) => {
      if (SKILL_MANIFEST[s]?.enabled) {
        skillSet.add(s);
      }
    });
  };

  addFor(intent);
  subIntents.forEach(addFor);

  const skillNames = Array.from(skillSet);
  const activated = await activateSkills(skillNames);

  const allowedTools = new Set();
  for (const skill of activated) {
    for (const toolName of skill.allowedTools || []) {
      allowedTools.add(toolName);
    }
  }

  return {
    skillNames,
    activatedSkills: activated,
    allowedTools: Array.from(allowedTools),
  };
}

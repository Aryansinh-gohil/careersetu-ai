import { discoverSkillCatalog, loadSkillInstructions } from './skillLoader.js';

/**
 * Backend-controlled skill manifest.
 * Instructions inside SKILL.md NEVER grant permissions or tools; this manifest is authoritative.
 */
export const SKILL_MANIFEST = Object.freeze({
  'intent-recognition': {
    phase: 1,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['getUserProfile', 'getUserPreferences'],
    requiredPermissions: ['profile:read'],
  },
  'task-planning': {
    phase: 3,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: [],
    requiredPermissions: [],
  },
  'agent-orchestration': {
    phase: 3,
    enabled: true,
    riskLevel: 'INTERNAL_WRITE',
    allowedTools: [],
    requiredPermissions: [],
  },
  'security-permissions': {
    phase: 1,
    enabled: true,
    riskLevel: 'SENSITIVE',
    allowedTools: [],
    requiredPermissions: [],
  },
  'it-job-discovery': {
    phase: 2,
    enabled: true,
    riskLevel: 'EXTERNAL_READ',
    allowedTools: ['searchITJobs', 'getJobDetails', 'getRecommendedJobs', 'discoverITJobs', 'saveJob'],
    requiredPermissions: ['jobs:read'],
  },
  'government-job-discovery': {
    phase: 2,
    enabled: true,
    riskLevel: 'EXTERNAL_READ',
    allowedTools: [
      'searchGovernmentJobs',
      'getGovernmentJobDetails',
      'discoverGovernmentJobs',
      'findRecruitmentRevisions',
      'saveJob',
    ],
    requiredPermissions: ['jobs:read'],
  },
  'company-research': {
    phase: 2,
    enabled: true,
    riskLevel: 'EXTERNAL_READ',
    allowedTools: ['searchCompanies', 'getCompanyDetails', 'fetchCareerPage'],
    requiredPermissions: ['companies:read'],
  },
  'web-research': {
    phase: 2,
    enabled: true,
    riskLevel: 'EXTERNAL_READ',
    allowedTools: ['fetchApprovedSource', 'discoverITJobs', 'discoverGovernmentJobs'],
    requiredPermissions: ['research:read'],
  },
  'document-intelligence': {
    phase: 2,
    enabled: true,
    riskLevel: 'EXTERNAL_READ',
    allowedTools: ['extractPDFText', 'analyzeResume'],
    requiredPermissions: ['documents:read'],
  },
  'source-verification': {
    phase: 2,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['verifyJobAvailability', 'verifyOfficialSource', 'findRecruitmentRevisions'],
    requiredPermissions: ['jobs:read'],
  },
  'government-eligibility': {
    phase: 2,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['checkGovernmentEligibility', 'getGovernmentJobDetails', 'getUserProfile'],
    requiredPermissions: ['jobs:read', 'profile:read'],
  },
  'job-matching': {
    phase: 2,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['getJobMatch', 'searchITJobs', 'getRecommendedJobs', 'getUserProfile'],
    requiredPermissions: ['jobs:read', 'profile:read'],
  },
  'result-verification': {
    phase: 3,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: [],
    requiredPermissions: [],
  },
  'application-drafting': {
    phase: 4,
    enabled: true,
    riskLevel: 'INTERNAL_WRITE',
    allowedTools: ['prepareApplicationDraft', 'generateCoverLetter', 'getJobDetails', 'getUserProfile'],
    requiredPermissions: ['applications:write', 'profile:read'],
  },
  'gmail-execution': {
    phase: 4,
    enabled: true,
    riskLevel: 'EXTERNAL_WRITE',
    // Send execution stays in dedicated approval-bound REST/service path, not open chat tools
    allowedTools: ['getGmailConnectionStatus'],
    requiredPermissions: ['applications:send'],
  },
  'application-tracking': {
    phase: 4,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['getApplicationHistory'],
    requiredPermissions: ['applications:read'],
  },
  // Phase 5-7 skills remain defined in SKILL.md and gated by enabled flag / phase until active
  'personal-memory': {
    phase: 5,
    enabled: true,
    riskLevel: 'INTERNAL_WRITE',
    allowedTools: ['getRelevantMemories', 'prepareMemoryUpdate'],
    requiredPermissions: ['memory:read', 'memory:write'],
  },
  'agent-scheduling': {
    phase: 5,
    enabled: true,
    riskLevel: 'INTERNAL_WRITE',
    allowedTools: ['prepareAgentConfiguration', 'getAgentStatus'],
    requiredPermissions: ['agents:read'],
  },
  'notification-intelligence': {
    phase: 5,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['getNotificationSummary'],
    requiredPermissions: ['notifications:read'],
  },
  'recruitment-tracking': {
    phase: 6,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['getRecruitmentEvents', 'searchGovernmentJobs'],
    requiredPermissions: ['jobs:read'],
  },
  'resume-intelligence': {
    phase: 6,
    enabled: true,
    riskLevel: 'READ_ONLY',
    allowedTools: ['analyzeResume', 'getJobDetails'],
    requiredPermissions: ['resumes:read'],
  },
  'career-calendar': {
    phase: 6,
    enabled: false,
    riskLevel: 'READ_ONLY',
    allowedTools: ['getUpcomingDeadlines'],
    requiredPermissions: ['calendar:read'],
  },
  'skill-gap-analysis': {
    phase: 6,
    enabled: false,
    riskLevel: 'READ_ONLY',
    allowedTools: [],
    requiredPermissions: [],
  },
  'interview-preparation': {
    phase: 6,
    enabled: false,
    riskLevel: 'READ_ONLY',
    allowedTools: [],
    requiredPermissions: [],
  },
  'career-planning': {
    phase: 6,
    enabled: false,
    riskLevel: 'READ_ONLY',
    allowedTools: [],
    requiredPermissions: [],
  },
  'gmail-reply-intelligence': {
    phase: 7,
    enabled: false,
    riskLevel: 'EXTERNAL_READ',
    allowedTools: [],
    requiredPermissions: [],
  },
});

export async function getSkillCatalogForFrontend() {
  const discovered = await discoverSkillCatalog();
  return discovered.map((item) => {
    const manifest = SKILL_MANIFEST[item.name] || {
      phase: 99,
      enabled: false,
      riskLevel: 'READ_ONLY',
      allowedTools: [],
    };
    return {
      name: item.name,
      description: item.description,
      phase: manifest.phase,
      enabled: manifest.enabled,
      riskLevel: manifest.riskLevel,
      allowedTools: manifest.allowedTools,
    };
  });
}

export async function activateSkills(skillNames = []) {
  const activated = [];
  for (const name of skillNames) {
    const manifest = SKILL_MANIFEST[name];
    if (!manifest || !manifest.enabled) continue;
    const loaded = await loadSkillInstructions(name);
    activated.push({
      ...loaded,
      riskLevel: manifest.riskLevel,
      allowedTools: manifest.allowedTools,
      requiredPermissions: manifest.requiredPermissions,
    });
  }
  return activated;
}

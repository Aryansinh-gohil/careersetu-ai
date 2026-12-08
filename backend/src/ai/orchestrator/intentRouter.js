import { CHAT_MODES, GUJARAT_CITIES } from '@careersetu/shared';

const TECH_KEYWORDS = [
  'Java',
  'Spring Boot',
  'React',
  'Node.js',
  'DevOps',
  'Python',
  'Docker',
  'Kubernetes',
  'AWS',
  'Backend',
  'Frontend',
  'Full Stack',
];

export function recognizeIntent(text = '', mode = CHAT_MODES.AUTO) {
  const lower = String(text || '').toLowerCase();

  if (mode === CHAT_MODES.GENERAL_CHAT) {
    return {
      intent: 'GENERAL_CHAT',
      subIntents: [],
      entities: extractEntities(text),
      requiresPlanning: false,
      requiresSendApproval: false,
    };
  }

  const subIntents = [];

  const wantsItSearch =
    /\b(job|jobs|internship|internships|developer|engineer|devops|java|spring|react|node|fresher|opening|vacancy|vacancies)\b/i.test(lower) &&
    !/\b(ojas|gpsc|gsssb|gpssb|govt|government|police|constable|sarkari)\b/i.test(lower);
  const wantsGovtSearch = /\b(ojas|gpsc|gsssb|gpssb|govt|government|police|constable|sarkari|recruitment)\b/i.test(lower);
  const wantsEligibility = /\b(eligib|am\s+i\s+qualified|age\s+limit|cutoff|qualification\s+match)/i.test(lower);
  const wantsMatch = /\b(match|compare\s+with\s+my\s+(resume|profile)|best\s+\w+|shortlist)\b/i.test(lower);
  const wantsDraft = /\b(prepare\s+.*application|draft\s+.*email|cover\s+letter|prepare\s+applications|apply\s+for)\b/i.test(lower);
  const wantsSend = /\b(send\s+(this|the|my)?\s*(reviewed\s+)?application|send\s+email)\b/i.test(lower);
  const wantsAgentCreate = /\b(every\s+morning|daily\s+agent|create\s+(a\s+)?.*agent|monitor.*jobs|notify\s+me\s+every)\b/i.test(lower);
  const wantsAgentUpdate = /\b(update\s+.*agent|edit\s+.*agent)\b/i.test(lower);
  const wantsAgentPause = /\b(pause\s+.*agent|stop\s+.*agent)\b/i.test(lower);
  const wantsCompanyResearch = /\b(research\s+company|companies\s+in|company\s+hiring|hiring\s+radar)\b/i.test(lower);
  const wantsCompanyDiscovery = /\b(discover\s+companies|find\s+companies)\b/i.test(lower);
  const wantsResume = /\b(analyze\s+my\s+resume|resume\s+analysis|review\s+my\s+resume|cv)\b/i.test(lower);
  const wantsAppTracking = /\b(application\s+status|my\s+applications|application\s+history|track\s+applications)\b/i.test(lower);
  const wantsRecruitmentTrack = /\b(admit\s+card|corrigend|exam\s+date|recruitment\s+update|track\s+.*recruitment)\b/i.test(lower);
  const wantsBriefing = /\b(daily\s+briefing|career\s+update|today'?s\s+summary)\b/i.test(lower);
  const wantsSkillGap = /\b(skill\s+gap|missing\s+skills)\b/i.test(lower);
  const wantsCareerPlan = /\b(career\s+plan|learning\s+roadmap|study\s+plan)\b/i.test(lower);
  const wantsInterview = /\b(interview\s+prep|mock\s+interview|prepare\s+me\s+for\s+.*interview)\b/i.test(lower);
  const wantsMemory = /\b(remember\s+that|my\s+memory|forget\s+that)\b/i.test(lower);
  const wantsCalendar = /\b(calendar|deadline|closing\s+this\s+week|closing\s+soon)\b/i.test(lower);
  const wantsLiveResearch = mode === CHAT_MODES.LIVE_RESEARCH || /\b(live\s+research|fetch\s+latest|discover\s+new)\b/i.test(lower);

  if (wantsItSearch) subIntents.push('IT_JOB_SEARCH');
  if (wantsGovtSearch) subIntents.push('GOVERNMENT_JOB_SEARCH');
  if (wantsEligibility) subIntents.push('GOVERNMENT_ELIGIBILITY_CHECK');
  if (wantsMatch) subIntents.push('JOB_MATCH_ANALYSIS');
  if (wantsDraft) subIntents.push('APPLICATION_DRAFT');
  if (wantsSend) subIntents.push('APPLICATION_SEND');
  if (wantsCompanyResearch) subIntents.push('COMPANY_RESEARCH');
  if (wantsCompanyDiscovery) subIntents.push('COMPANY_DISCOVERY');
  if (wantsResume) subIntents.push('RESUME_ANALYSIS');
  if (wantsAppTracking) subIntents.push('APPLICATION_TRACKING');
  if (wantsRecruitmentTrack) subIntents.push('RECRUITMENT_TRACKING');
  if (wantsAgentCreate) subIntents.push('CREATE_MONITORING_AGENT');
  if (wantsAgentUpdate) subIntents.push('UPDATE_MONITORING_AGENT');
  if (wantsAgentPause) subIntents.push('PAUSE_MONITORING_AGENT');
  if (wantsBriefing) subIntents.push('DAILY_BRIEFING');
  if (wantsSkillGap) subIntents.push('SKILL_GAP_ANALYSIS');
  if (wantsCareerPlan) subIntents.push('CAREER_PLANNING');
  if (wantsInterview) subIntents.push('INTERVIEW_PREPARATION');
  if (wantsMemory) subIntents.push('MEMORY_UPDATE');
  if (wantsCalendar) subIntents.push('CALENDAR_MANAGEMENT');
  if (wantsLiveResearch && !subIntents.includes('LIVE_RESEARCH')) subIntents.push('LIVE_RESEARCH');

  let primaryIntent = 'GENERAL_CHAT';
  if (
    subIntents.length > 1 &&
    (wantsDraft ||
      wantsMatch ||
      wantsEligibility ||
      wantsAgentCreate ||
      wantsCalendar ||
      mode === CHAT_MODES.AGENT_MODE)
  ) {
    primaryIntent = 'MULTI_STEP_WORKFLOW';
  } else if (subIntents.length >= 1) {
    primaryIntent = subIntents[0];
  }

  return {
    intent: primaryIntent,
    subIntents,
    entities: extractEntities(text),
    requiresPlanning: primaryIntent === 'MULTI_STEP_WORKFLOW' || mode === CHAT_MODES.AGENT_MODE || subIntents.length > 1,
    requiresSendApproval: wantsSend, // Drafting alone NEVER sets requiresSendApproval=true
  };
}

export function extractEntities(text = '') {
  const lower = String(text || '').toLowerCase();

  const locations = [];
  for (const city of GUJARAT_CITIES) {
    if (lower.includes(city.toLowerCase())) locations.push(city);
  }
  if (lower.includes('gujarat') && locations.length === 0) {
    locations.push('Gujarat');
  }

  const technologies = TECH_KEYWORDS.filter((k) => lower.includes(k.toLowerCase()));
  const roles = [];
  if (lower.includes('java')) roles.push('Java Developer');
  if (lower.includes('spring boot')) roles.push('Spring Boot Developer');
  if (lower.includes('react')) roles.push('React Developer');
  if (lower.includes('devops')) roles.push('DevOps Engineer');
  if (lower.includes('backend')) roles.push('Backend Developer');
  if (lower.includes('frontend')) roles.push('Frontend Developer');

  const employmentType = lower.includes('internship') || lower.includes('intern') ? 'INTERNSHIP' : null;
  const experienceLevel = lower.includes('fresher') || lower.includes('intern') ? 'Fresher' : null;

  let maximumDrafts = 3;
  const countMatch = lower.match(/\b(top|best|first)\s+(one|two|three|four|five|\d+)\b/i);
  if (countMatch) {
    const wordMap = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    const n = wordMap[countMatch[2].toLowerCase()] || Number.parseInt(countMatch[2], 10);
    if (n >= 1 && n <= 5) maximumDrafts = n;
  }

  let board = null;
  if (lower.includes('gpsc')) board = 'GPSC';
  else if (lower.includes('ojas')) board = 'OJAS';
  else if (lower.includes('gsssb')) board = 'GSSSB';
  else if (lower.includes('gpssb')) board = 'GPSSB';
  else if (lower.includes('police')) board = 'Gujarat Police';

  return {
    roles,
    technologies,
    locations,
    employmentType,
    experienceLevel,
    maximumDrafts,
    board,
  };
}

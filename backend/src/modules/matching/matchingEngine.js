import { DEFAULT_MATCH_WEIGHTS, normalizeSkill, normalizeSkillList } from '@careersetu/shared';

export const MATCHING_ALGORITHM_VERSION = '1.0.0';

function collectUserSkills(profile = {}) {
  const tech = profile.technical || {};
  const raw = [
    ...(tech.languages || []),
    ...(tech.frameworks || []),
    ...(tech.databases || []),
    ...(tech.cloud || []),
    ...(tech.devops || []),
    ...(tech.tools || []),
  ];
  return normalizeSkillList(raw);
}

export function evaluateItJobMatch(job, profile = {}, preferences = {}, weights = DEFAULT_MATCH_WEIGHTS) {
  const userSkills = collectUserSkills(profile);
  const userSkillMap = new Map(userSkills.map((s) => [s.toLowerCase(), s]));

  const reqSkills = normalizeSkillList(job.requiredSkills || []);
  const prefSkills = normalizeSkillList(job.preferredSkills || []);

  const matchedSkills = [];
  const missingSkills = [];

  for (const req of reqSkills) {
    const key = req.toLowerCase();
    if (userSkillMap.has(key)) {
      matchedSkills.push(req);
    } else {
      missingSkills.push(req);
    }
  }

  const matchedPreferred = prefSkills.filter((s) => userSkillMap.has(s.toLowerCase()));

  // 1. Technical skills (default 40%)
  let skillsRatio = 0.5;
  if (reqSkills.length > 0) {
    const reqScore = matchedSkills.length / reqSkills.length;
    const bonus = prefSkills.length > 0 ? (matchedPreferred.length / prefSkills.length) * 0.15 : 0;
    skillsRatio = Math.min(1, reqScore + bonus);
  } else if (userSkills.length > 0) {
    const descLower = `${job.title || ''} ${job.description || ''}`.toLowerCase();
    const hits = userSkills.filter((s) => descLower.includes(s.toLowerCase()));
    skillsRatio = Math.min(1, hits.length / 4);
    hits.forEach((h) => {
      if (!matchedSkills.includes(h)) matchedSkills.push(h);
    });
  }
  const skillsPoints = Number((skillsRatio * weights.skills).toFixed(2));

  // 2. Experience (default 15%)
  const userExp = profile.technical?.experienceYears ?? 0;
  const minExp = job.experienceMinYears;
  const maxExp = job.experienceMaxYears;
  const mandatoryFailures = [];
  let expRatio = 1;
  if (typeof minExp === 'number') {
    if (userExp < minExp) {
      expRatio = Math.max(0, 1 - (minExp - userExp) * 0.4);
      if (minExp - userExp >= 1.5) {
        mandatoryFailures.push(
          `Requires at least ${minExp} years experience (profile has ${userExp} years).`
        );
      }
    } else if (typeof maxExp === 'number' && userExp > maxExp + 2) {
      expRatio = 0.7;
    }
  }
  const experiencePoints = Number((expRatio * weights.experience).toFixed(2));

  // 3. Education (default 10%)
  const eduReqs = (job.educationRequirements || []).map((e) => e.toLowerCase());
  const userEduText = [
    profile.education?.highestCompletedQualification,
    profile.education?.currentlyPursuingQualification,
    profile.education?.degree,
    profile.education?.branch,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  let eduRatio = 0.8;
  if (eduReqs.length > 0) {
    if (!userEduText) {
      eduRatio = 0.4;
    } else {
      const eduHit = eduReqs.some((r) => userEduText.includes(r) || r.includes('b.e') || r.includes('b.tech') || r.includes('computer') || r.includes('it'));
      eduRatio = eduHit ? 1 : 0.5;
    }
  }
  const educationPoints = Number((eduRatio * weights.education).toFixed(2));

  // 4. Projects & Certifications (default 10%)
  const projects = profile.technical?.projects || [];
  const certs = profile.technical?.certifications || [];
  const relevantProjects = [];
  for (const p of projects) {
    const pSkills = (p.technologies || []).map((t) => normalizeSkill(t).toLowerCase());
    const overlap = reqSkills.some((r) => pSkills.includes(r.toLowerCase()));
    if (overlap) {
      relevantProjects.push(p.title);
    }
  }
  let projectRatio = 0;
  if (projects.length > 0 || certs.length > 0) {
    projectRatio = Math.min(1, relevantProjects.length * 0.4 + Math.min(certs.length, 2) * 0.15 + 0.2);
  }
  const projectsPoints = Number((projectRatio * weights.projectsAndCertifications).toFixed(2));

  // 5. Location (default 10%)
  const preferredCities = (preferences.preferredCities || []).map((c) => c.toLowerCase());
  const jobCity = (job.location?.city || '').toLowerCase();
  const isRemote = job.workplaceType === 'REMOTE' || jobCity === 'remote';
  const acceptsRemote = (preferences.workModes || ['REMOTE', 'ONSITE', 'HYBRID']).includes('REMOTE');
  let locationRatio = 0.6;
  if (isRemote && acceptsRemote) {
    locationRatio = 1;
  } else if (jobCity && preferredCities.some((c) => jobCity.includes(c) || c.includes(jobCity))) {
    locationRatio = 1;
  } else if (preferences.willingToRelocate) {
    locationRatio = 0.7;
  } else if (preferredCities.length > 0 && jobCity) {
    locationRatio = 0.25;
  }
  const locationPoints = Number((locationRatio * weights.location).toFixed(2));

  // 6. Preferred Role (default 10%)
  const prefRoles = (preferences.preferredRoles || []).map((r) => r.toLowerCase());
  const titleLower = (job.title || '').toLowerCase();
  let roleRatio = 0.6;
  if (prefRoles.length > 0) {
    const roleMatch = prefRoles.some((r) =>
      r
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .some((w) => titleLower.includes(w))
    );
    roleRatio = roleMatch ? 1 : 0.35;
  }
  const rolePoints = Number((roleRatio * weights.preferredRole).toFixed(2));

  // 7. Employment preferences (default 5%)
  const prefTypes = preferences.jobTypes || [];
  let empRatio = 0.8;
  if (prefTypes.length > 0 && job.employmentType && job.employmentType !== 'UNKNOWN') {
    empRatio = prefTypes.includes(job.employmentType) ? 1 : 0.3;
  }
  const employmentPoints = Number((empRatio * weights.employmentPreferences).toFixed(2));

  const rawTotal =
    skillsPoints +
    experiencePoints +
    educationPoints +
    projectsPoints +
    locationPoints +
    rolePoints +
    employmentPoints;

  const score = Math.max(0, Math.min(100, Math.round(rawTotal)));

  let confidence = 0.9;
  if (reqSkills.length === 0) confidence -= 0.2;
  if (userSkills.length === 0) confidence -= 0.25;
  if (typeof minExp !== 'number') confidence -= 0.05;
  confidence = Number(Math.max(0.3, confidence).toFixed(2));

  const recommendedActions = [];
  if (missingSkills.length > 0) {
    recommendedActions.push(`Review missing skills before applying: ${missingSkills.slice(0, 4).join(', ')}`);
  }
  if (relevantProjects.length > 0) {
    recommendedActions.push(`Highlight relevant project(s): ${relevantProjects.slice(0, 2).join(', ')}`);
  } else if (projects.length === 0) {
    recommendedActions.push('Add relevant projects to your profile to strengthen application fit.');
  }

  const explanationParts = [
    `Matched ${matchedSkills.length}/${reqSkills.length || 'detected'} required skills`,
    `experience fit (${userExp} yrs vs ${minExp ?? 'unspecified'} min)`,
    isRemote ? 'remote-friendly' : `location (${job.location?.city || 'unspecified'})`,
  ];

  return {
    algorithmVersion: MATCHING_ALGORITHM_VERSION,
    score,
    confidence,
    matchedSkills,
    missingSkills,
    mandatoryFailures,
    breakdown: {
      skills: { earned: skillsPoints, max: weights.skills },
      experience: { earned: experiencePoints, max: weights.experience },
      education: { earned: educationPoints, max: weights.education },
      projectsAndCertifications: { earned: projectsPoints, max: weights.projectsAndCertifications },
      location: { earned: locationPoints, max: weights.location },
      preferredRole: { earned: rolePoints, max: weights.preferredRole },
      employmentPreferences: { earned: employmentPoints, max: weights.employmentPreferences },
    },
    explanation: `${score}% fit: ${explanationParts.join(', ')}.`,
    relevantProjects,
    recommendedActions,
  };
}

export function redactSensitiveText(text = '') {
  return String(text || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/(\+91[\s-]?)?[6-9]\d{9}/g, '[REDACTED_PHONE]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/AIza[0-9A-Za-z_-]{35}/g, '[REDACTED_API_KEY]')
    .replace(/ya29\.[0-9A-Za-z_-]+/g, '[REDACTED_OAUTH_TOKEN]');
}

/**
 * Minimize personal profile sent to external Gemini API.
 * Sensitive government eligibility attributes (DOB, category, physical specs) are NEVER sent to general AI context.
 */
export function buildMinimizedProfileContext(profile = {}, preferences = {}) {
  return {
    fullName: profile?.fullName || null,
    city: profile?.city || null,
    state: profile?.state || null,
    preferredLanguage: profile?.preferredLanguage || 'en',
    education: profile?.education
      ? {
          degree: profile.education.degree,
          branch: profile.education.branch,
          graduationYear: profile.education.graduationYear,
          completionStatus: profile.education.completionStatus,
          highestCompletedQualification: profile.education.highestCompletedQualification,
        }
      : null,
    skills: [
      ...(profile?.technical?.languages || []),
      ...(profile?.technical?.frameworks || []),
      ...(profile?.technical?.databases || []),
      ...(profile?.technical?.cloud || []),
      ...(profile?.technical?.devops || []),
      ...(profile?.technical?.tools || []),
    ].slice(0, 25),
    experienceYears: profile?.technical?.experienceYears ?? 0,
    experienceLevel: profile?.technical?.experienceLevel || 'FRESHER',
    projects: (profile?.technical?.projects || []).slice(0, 5).map((p) => ({
      title: p.title,
      technologies: p.technologies,
    })),
    preferredRoles: preferences?.preferredRoles || [],
    preferredCities: preferences?.preferredCities || [],
    jobTypes: preferences?.jobTypes || [],
  };
}

import { describe, it, expect } from 'vitest';
import {
  redactPiiFromResumeText,
  parseResumeSectionsDeterministically,
  compareResumeToJob,
} from '../../src/services/resume.service.js';
import { verifyApplicationApproval } from '../../src/ai/guardrails/approvalGuard.js';

describe('Phase 7 Regression: Resume Intelligence & Approval Guard', () => {
  it('redacts emails, Indian phone numbers, and 12-digit IDs from resume text before AI transmission', () => {
    const raw =
      'Aryan Gohil\nEmail: aryan@example.com\nPhone: +91 9876543210\nID: 1234 5678 9012\nSkills: Java, Spring Boot, React, Docker, PostgreSQL\nEducation: B.E. Computer Engineering\nProjects: CareerSetu AI\nGitHub: github.com/aryan';
    const redacted = redactPiiFromResumeText(raw);
    expect(redacted).not.toContain('aryan@example.com');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).toContain('[REDACTED_EMAIL]');
    expect(redacted).toContain('[REDACTED_PHONE]');

    const parsed = parseResumeSectionsDeterministically(redacted);
    expect(parsed.skills).toContain('Java');
    expect(parsed.skills).toContain('Spring Boot');
    expect(parsed.missingSections).toEqual([]);
  });

  it('compares resume skills against job requirements honestly', () => {
    const comp = compareResumeToJob(
      { parsedData: { skills: ['Java', 'Spring Boot', 'Docker'] } },
      { requiredSkills: ['Java', 'Spring Boot', 'Kubernetes'] }
    );
    expect(comp.alignmentScore).toBe(67);
    expect(comp.relevantSkills).toEqual(['Java', 'Spring Boot']);
    expect(comp.missingSkills).toEqual(['Kubernetes']);
  });

  it('rejects application approval verification on ownership mismatch or non-APPROVED status', async () => {
    const mismatch = await verifyApplicationApproval({
      userId: 'user-1',
      application: { userId: 'user-2', status: 'APPROVED' },
    });
    expect(mismatch.valid).toBe(false);

    const unapproved = await verifyApplicationApproval({
      userId: 'user-1',
      application: { userId: 'user-1', status: 'AWAITING_APPROVAL' },
    });
    expect(unapproved.valid).toBe(false);
  });
});

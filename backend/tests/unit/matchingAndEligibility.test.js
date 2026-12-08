import { describe, it, expect } from 'vitest';
import { normalizeSkill, normalizeSkillList } from '@careersetu/shared';
import { evaluateItJobMatch } from '../../src/modules/matching/matchingEngine.js';
import { evaluateGovernmentEligibility } from '../../src/modules/eligibility/eligibilityEngine.js';
import {
  computeAgeOnCutoff,
  deriveGovernmentApplicationStatus,
  parseNormalizedDate,
} from '../../src/utils/dateEngine.js';
import { encryptSecret, decryptSecret } from '../../src/utils/crypto.js';
import { validateExternalUrl } from '../../src/utils/ssrfGuard.js';

describe('Phase 2: Deterministic Matching, Eligibility, Dates, Crypto, SSRF', () => {
  it('normalizes skill synonyms without equating distinct frameworks', () => {
    expect(normalizeSkill('js')).toBe('JavaScript');
    expect(normalizeSkill('Postgres')).toBe('PostgreSQL');
    expect(normalizeSkillList(['React', 'reactjs', 'Angular'])).toEqual(['React', 'Angular']);

    const match = evaluateItJobMatch(
      {
        title: 'Angular Developer',
        requiredSkills: ['Angular', 'TypeScript'],
        location: { city: 'Ahmedabad' },
        employmentType: 'FULL_TIME',
        experienceMinYears: 0,
      },
      {
        technical: { languages: ['JavaScript'], frameworks: ['React'], experienceYears: 0 },
      },
      { preferredCities: ['Ahmedabad'] }
    );
    expect(match.missingSkills).toContain('Angular');
    expect(match.matchedSkills).not.toContain('Angular');
  });

  it('prevents pursuing graduate students from passing completed-graduate government rules', () => {
    const govJob = {
      title: 'GPSC Class 2 Technical Officer',
      educationCriteria: {
        minimumQualification: 'Graduate',
        qualificationTier: 16,
        requiredDegrees: ['B.E.', 'B.Tech'],
        requiresCompletedQualification: true,
      },
      ageCriteria: {
        minimumAge: 21,
        maximumAge: 35,
        cutoffDate: '2026-12-31',
        relaxationRules: [{ category: 'OBC', years: 3 }],
      },
      importantDates: { applicationEndDate: '2026-12-31' },
    };

    const pursuingResult = evaluateGovernmentEligibility(govJob, {
      education: {
        highestCompletedQualification: '12th HSC',
        degree: 'B.E.',
        branch: 'Computer Engineering',
        completionStatus: 'PURSUING',
      },
      governmentEligibility: { dateOfBirth: '2004-01-15', category: 'GENERAL' },
    });
    expect(pursuingResult.status).toBe('NOT_ELIGIBLE');
    expect(pursuingResult.criteria.find((c) => c.name === 'Education')?.result).toBe('FAIL');

    const missingDobResult = evaluateGovernmentEligibility(govJob, {
      education: {
        highestCompletedQualification: 'B.E. Computer Engineering',
        degree: 'B.E.',
        branch: 'Computer Engineering',
        completionStatus: 'COMPLETED',
      },
      governmentEligibility: {},
    });
    expect(missingDobResult.status).toBe('INSUFFICIENT_INFORMATION');
    expect(missingDobResult.missingInformation).toContain('Date of birth');

    const relaxedEligible = evaluateGovernmentEligibility(govJob, {
      education: {
        highestCompletedQualification: 'B.E. Computer Engineering',
        degree: 'B.E.',
        branch: 'Computer Engineering',
        completionStatus: 'COMPLETED',
      },
      governmentEligibility: { dateOfBirth: '1989-12-31', category: 'OBC' }, // 37 yrs on 2026-12-31 <= 35+3
    });
    expect(relaxedEligible.status).toBe('ELIGIBLE');
  });

  it('flags scanned PDFs for manual verification', () => {
    const res = evaluateGovernmentEligibility({ manualVerificationRequired: true }, {});
    expect(res.status).toBe('MANUAL_VERIFICATION_REQUIRED');
  });

  it('parses Gujarati numerals and calculates inclusive age and deadline status', () => {
    expect(parseNormalizedDate('૧૫-૦૩-૨૦૨૬')).toBe('2026-03-15');
    const age = computeAgeOnCutoff('2000-06-15', '2026-06-15');
    expect(age.years).toBe(26);
    expect(age.months).toBe(0);
    expect(age.days).toBe(0);

    expect(
      deriveGovernmentApplicationStatus(
        { applicationStartDate: '2026-12-01', applicationEndDate: '2026-12-10' },
        'APPLICATION_OPEN',
        new Date('2026-12-08T10:00:00Z')
      )
    ).toBe('CLOSING_SOON');
    expect(
      deriveGovernmentApplicationStatus(
        { applicationStartDate: '2026-12-01', applicationEndDate: '2026-12-10' },
        'RECRUITMENT_CANCELLED'
      )
    ).toBe('CANCELLED');
  });

  it('encrypts and decrypts OAuth tokens using AES-256-GCM', () => {
    const cipher = encryptSecret('ya29.secret-refresh-token');
    expect(cipher).not.toContain('secret-refresh-token');
    expect(decryptSecret(cipher)).toBe('ya29.secret-refresh-token');
  });

  it('blocks SSRF targets including localhost, private ranges, and cloud metadata', async () => {
    await expect(validateExternalUrl('http://localhost:5000/secret', { skipDnsLookup: true })).rejects.toThrow();
    await expect(validateExternalUrl('http://127.0.0.1:8080', { skipDnsLookup: true })).rejects.toThrow();
    await expect(validateExternalUrl('http://169.254.169.254/latest/meta-data', { skipDnsLookup: true })).rejects.toThrow();
    await expect(validateExternalUrl('http://10.0.0.5/internal', { skipDnsLookup: true })).rejects.toThrow();
    await expect(validateExternalUrl('file:///etc/passwd', { skipDnsLookup: true })).rejects.toThrow();
    const ok = await validateExternalUrl('https://ojas.gujarat.gov.in/', { skipDnsLookup: true });
    expect(ok.hostname).toBe('ojas.gujarat.gov.in');
  });
});

import { ELIGIBILITY_STATUSES } from '@careersetu/shared';
import { computeAgeOnCutoff } from '../../utils/dateEngine.js';

const QUALIFICATION_TIERS = {
  '10th': 10,
  ssc: 10,
  matric: 10,
  '12th': 12,
  hsc: 12,
  diploma: 14,
  iti: 13,
  graduate: 16,
  bachelor: 16,
  'b.e': 16,
  be: 16,
  'b.tech': 16,
  btech: 16,
  bca: 16,
  bsc: 16,
  'b.sc': 16,
  bcom: 16,
  ba: 16,
  'post graduate': 18,
  postgraduate: 18,
  master: 18,
  'm.tech': 18,
  mtech: 18,
  'm.e': 18,
  mca: 18,
  msc: 18,
  mba: 18,
};

function inferQualificationTier(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase();
  let best = null;
  for (const [token, tier] of Object.entries(QUALIFICATION_TIERS)) {
    if (lower.includes(token)) {
      if (best === null || tier > best) best = tier;
    }
  }
  return best;
}

function matchesDegreeOrBranch(userEdu = {}, requiredDegrees = [], requiredBranches = []) {
  const userCompletedText = [
    userEdu.highestCompletedQualification,
    userEdu.completionStatus === 'COMPLETED' ? userEdu.degree : null,
    userEdu.completionStatus === 'COMPLETED' ? userEdu.branch : null,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (!userCompletedText) return { status: 'UNKNOWN', reason: 'Completed degree/branch not specified.' };

  if (requiredDegrees.length > 0) {
    const degreeOk = requiredDegrees.some((deg) => {
      const d = deg.toLowerCase();
      if (d.includes('any graduate') && inferQualificationTier(userCompletedText) >= 16) return true;
      return userCompletedText.includes(d) || d.includes(userCompletedText);
    });
    if (!degreeOk) {
      return {
        status: 'FAIL',
        reason: `Completed qualification (${userCompletedText}) does not match required degrees (${requiredDegrees.join(', ')}).`,
      };
    }
  }

  if (requiredBranches.length > 0) {
    const branchText = (userEdu.branch || userCompletedText).toLowerCase();
    const branchOk = requiredBranches.some((b) => branchText.includes(b.toLowerCase()));
    if (!branchOk) {
      return {
        status: 'FAIL',
        reason: `Branch (${userEdu.branch || 'unspecified'}) does not match required branches (${requiredBranches.join(', ')}).`,
      };
    }
  }

  return { status: 'PASS', reason: 'Completed education matches required qualification.' };
}

function evaluateSingleEducationOption(userEdu, option) {
  const reqTier = option.qualificationTier ?? inferQualificationTier(option.minimumQualification);
  const completedTier = inferQualificationTier(
    [
      userEdu.highestCompletedQualification,
      userEdu.completionStatus === 'COMPLETED' ? userEdu.degree : null,
    ]
      .filter(Boolean)
      .join(' ')
  );

  // Rule: pursuing graduation does NOT count as completed graduate unless explicitly allowed
  if (
    option.requiresCompletedQualification !== false &&
    userEdu.completionStatus === 'PURSUING' &&
    !userEdu.highestCompletedQualification
  ) {
    if (reqTier && reqTier >= 16) {
      return {
        status: 'FAIL',
        reason:
          'You are currently pursuing graduation and have not recorded a completed graduate qualification.',
      };
    }
  }

  if (reqTier !== null && completedTier !== null) {
    if (completedTier < reqTier) {
      return {
        status: 'FAIL',
        reason: `Requires qualification tier ${option.minimumQualification || reqTier}, completed qualification is lower.`,
      };
    }
  } else if (reqTier !== null && completedTier === null) {
    return { status: 'UNKNOWN', reason: 'Highest completed educational qualification is missing.' };
  }

  return matchesDegreeOrBranch(userEdu, option.requiredDegrees || [], option.requiredBranches || []);
}

export function evaluateGovernmentEligibility(govJob, profile = {}) {
  const criteria = [];
  const missingInformation = [];
  let hasFail = false;
  let hasUnknown = false;

  if (govJob.manualVerificationRequired) {
    return {
      status: ELIGIBILITY_STATUSES.MANUAL_VERIFICATION_REQUIRED,
      criteria: [
        {
          name: 'Official Document Verification',
          result: 'UNKNOWN',
          reason:
            'This notification requires manual verification (e.g., scanned PDF or incomplete automated extraction).',
        },
      ],
      missingInformation: ['Manual check of official PDF notification'],
      disclaimer:
        'The recruitment authority determines final eligibility. Always verify against the official advertisement PDF.',
    };
  }

  const userEdu = profile.education || {};
  const govPriv = profile.governmentEligibility || {};
  const eduCriteria = govJob.educationCriteria || {};

  // 1. Education evaluation (supports AND/OR alternative qualifications)
  const eduOptions = [
    {
      minimumQualification: eduCriteria.minimumQualification,
      qualificationTier: eduCriteria.qualificationTier,
      requiredDegrees: eduCriteria.requiredDegrees || [],
      requiredBranches: eduCriteria.requiredBranches || [],
      requiresCompletedQualification: eduCriteria.requiresCompletedQualification !== false,
    },
    ...(eduCriteria.alternativeQualifications || []),
  ].filter(
    (opt) =>
      opt.minimumQualification ||
      opt.qualificationTier ||
      (opt.requiredDegrees && opt.requiredDegrees.length > 0)
  );

  if (eduOptions.length === 0) {
    criteria.push({
      name: 'Education',
      result: 'UNKNOWN',
      reason: 'Education criteria were not structured in this notice; check official notification.',
    });
    hasUnknown = true;
    missingInformation.push('Structured education requirement from official notice');
  } else {
    const optionResults = eduOptions.map((opt) => evaluateSingleEducationOption(userEdu, opt));
    const passing = optionResults.find((r) => r.status === 'PASS');
    const unknown = optionResults.find((r) => r.status === 'UNKNOWN');

    if (passing) {
      criteria.push({ name: 'Education', result: 'PASS', reason: passing.reason });
    } else if (unknown) {
      criteria.push({ name: 'Education', result: 'UNKNOWN', reason: unknown.reason });
      hasUnknown = true;
      missingInformation.push('Completed educational qualification details');
    } else {
      criteria.push({
        name: 'Education',
        result: 'FAIL',
        reason: optionResults[0].reason,
      });
      hasFail = true;
    }
  }

  // Required certificates (e.g., CCC in Gujarat)
  const reqCerts = eduCriteria.requiredCertificates || [];
  if (reqCerts.length > 0) {
    const needsCcc = reqCerts.some((c) => c.toLowerCase().includes('ccc'));
    if (needsCcc) {
      if (govPriv.cccCertified === true) {
        criteria.push({ name: 'Certificates (CCC)', result: 'PASS', reason: 'CCC certification confirmed.' });
      } else if (govPriv.cccCertified === false) {
        criteria.push({
          name: 'Certificates (CCC)',
          result: 'FAIL',
          reason: 'CCC computer certification is required by this notification.',
        });
        hasFail = true;
      } else {
        criteria.push({
          name: 'Certificates (CCC)',
          result: 'UNKNOWN',
          reason: 'CCC certification status is not provided in your profile.',
        });
        hasUnknown = true;
        missingInformation.push('CCC certification status');
      }
    }
  }

  // 2. Age evaluation (inclusive bounds + relaxation)
  const ageCriteria = govJob.ageCriteria || {};
  if (ageCriteria.minimumAge != null || ageCriteria.maximumAge != null) {
    const cutoff = ageCriteria.cutoffDate || govJob.importantDates?.applicationEndDate;
    if (!govPriv.dateOfBirth) {
      criteria.push({
        name: 'Age',
        result: 'UNKNOWN',
        reason: 'Required date of birth information is missing.',
      });
      hasUnknown = true;
      missingInformation.push('Date of birth');
    } else if (!cutoff) {
      criteria.push({
        name: 'Age',
        result: 'UNKNOWN',
        reason: 'Official age cutoff date is not specified in extracted record.',
      });
      hasUnknown = true;
      missingInformation.push('Official age cutoff date');
    } else {
      const age = computeAgeOnCutoff(govPriv.dateOfBirth, cutoff);
      if (!age || age.years < 0) {
        criteria.push({ name: 'Age', result: 'FAIL', reason: 'Date of birth is invalid or after cutoff date.' });
        hasFail = true;
      } else {
        let relaxationYears = 0;
        const userCat = govPriv.category;
        const userGender = govPriv.gender;
        for (const rule of ageCriteria.relaxationRules || []) {
          const catMatch = !rule.category || rule.category === userCat;
          const genderMatch = !rule.gender || rule.gender === userGender;
          const pwdMatch = !rule.pwd || govPriv.pwd === true;
          const exMatch = !rule.exServiceman || govPriv.exServiceman === true;
          if (catMatch && genderMatch && pwdMatch && exMatch && typeof rule.years === 'number') {
            relaxationYears = Math.max(relaxationYears, rule.years);
          }
        }

        const effectiveMax =
          ageCriteria.maximumAge != null ? ageCriteria.maximumAge + relaxationYears : null;
        const minOk = ageCriteria.minimumAge == null || age.years >= ageCriteria.minimumAge;
        // Inclusive upper age bound: e.g., maximumAge 35 means 35 years 0 months 0 days is allowed;
        // if years > effectiveMax or (years === effectiveMax && (months > 0 || days > 0)), exceed.
        // Note: many Gujarat notifications also allow "not exceeding X years" cleanly via exact comparison:
        const maxOk =
          effectiveMax == null ||
          age.years < effectiveMax ||
          (age.years === effectiveMax && age.months === 0 && age.days === 0);

        if (minOk && maxOk) {
          criteria.push({
            name: 'Age',
            result: 'PASS',
            reason: `Age on ${cutoff} is ${age.years}y ${age.months}m ${age.days}d (allowed: ${ageCriteria.minimumAge ?? 18}–${effectiveMax ?? 'N/A'} yrs${relaxationYears ? `, includes ${relaxationYears} yrs relaxation` : ''}).`,
          });
        } else {
          criteria.push({
            name: 'Age',
            result: 'FAIL',
            reason: `Age on ${cutoff} is ${age.years}y ${age.months}m ${age.days}d, outside allowed range (${ageCriteria.minimumAge ?? 18}–${effectiveMax ?? 'N/A'} yrs).`,
          });
          hasFail = true;
        }
      }
    }
  }

  // 3. Experience criteria
  const expCriteria = govJob.experienceCriteria || {};
  if (typeof expCriteria.minimumYears === 'number' && expCriteria.minimumYears > 0) {
    const userExp = profile.technical?.experienceYears;
    if (userExp == null) {
      criteria.push({
        name: 'Experience',
        result: 'UNKNOWN',
        reason: 'Work experience years not specified.',
      });
      hasUnknown = true;
      missingInformation.push('Work experience years');
    } else if (userExp >= expCriteria.minimumYears) {
      criteria.push({
        name: 'Experience',
        result: 'PASS',
        reason: `Has ${userExp} years (requires ${expCriteria.minimumYears} years).`,
      });
    } else {
      criteria.push({
        name: 'Experience',
        result: 'FAIL',
        reason: `Requires ${expCriteria.minimumYears} years experience (profile has ${userExp} years).`,
      });
      hasFail = true;
    }
  }

  // 4. Domicile
  if (govJob.domicileRequiredState) {
    if (!govPriv.domicileState) {
      criteria.push({
        name: 'Domicile',
        result: 'UNKNOWN',
        reason: `Requires ${govJob.domicileRequiredState} domicile; domicile state not specified.`,
      });
      hasUnknown = true;
      missingInformation.push('Domicile state');
    } else if (govPriv.domicileState.toLowerCase() === govJob.domicileRequiredState.toLowerCase()) {
      criteria.push({
        name: 'Domicile',
        result: 'PASS',
        reason: `Domicile matches ${govJob.domicileRequiredState}.`,
      });
    } else {
      criteria.push({
        name: 'Domicile',
        result: 'FAIL',
        reason: `Requires ${govJob.domicileRequiredState} domicile (profile has ${govPriv.domicileState}).`,
      });
      hasFail = true;
    }
  }

  // 5. Physical standards
  if (govJob.physicalCriteria?.required) {
    if (govPriv.heightCm == null) {
      criteria.push({
        name: 'Physical Standards',
        result: 'UNKNOWN',
        reason: 'Required physical qualification details (height/chest) are missing.',
      });
      hasUnknown = true;
      missingInformation.push('Physical qualification details');
    } else {
      const minHeightRule = (govJob.physicalCriteria.rules || []).find((r) => r.minHeightCm);
      if (minHeightRule && govPriv.heightCm < minHeightRule.minHeightCm) {
        criteria.push({
          name: 'Physical Standards',
          result: 'FAIL',
          reason: `Height ${govPriv.heightCm} cm is below minimum ${minHeightRule.minHeightCm} cm.`,
        });
        hasFail = true;
      } else {
        criteria.push({
          name: 'Physical Standards',
          result: 'PASS',
          reason: 'Recorded physical measurements meet basic height requirement; verify full PET/PST norms.',
        });
      }
    }
  }

  let status = ELIGIBILITY_STATUSES.ELIGIBLE;
  if (hasFail) {
    status = ELIGIBILITY_STATUSES.NOT_ELIGIBLE;
  } else if (hasUnknown) {
    status = ELIGIBILITY_STATUSES.INSUFFICIENT_INFORMATION;
  } else if (criteria.some((c) => c.name === 'Physical Standards')) {
    status = ELIGIBILITY_STATUSES.POTENTIALLY_ELIGIBLE;
  }

  return {
    status,
    criteria,
    missingInformation,
    disclaimer:
      'The recruitment authority determines final eligibility. This deterministic check reflects your currently confirmed profile facts.',
  };
}

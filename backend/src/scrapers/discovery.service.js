import { JobSource } from '../models/JobSource.js';
import { ItJob } from '../models/ItJob.js';
import { GovernmentJob } from '../models/GovernmentJob.js';
import { GovernmentJobRevision } from '../models/GovernmentJobRevision.js';
import { RecruitmentEvent } from '../models/RecruitmentEvent.js';
import { Company } from '../models/Company.js';
import { DiscoveryRun } from '../models/ScheduledTask.js';
import { GreenhouseAdapter } from './ats/greenhouse.adapter.js';
import { LeverAdapter } from './ats/lever.adapter.js';
import { RemotiveAdapter } from './ats/remotive.adapter.js';
import { OjasGujaratAdapter } from './government/ojas.adapter.js';
import { GpscGujaratAdapter } from './government/gpsc.adapter.js';
import { checkCompanyCareerPage } from './companies/careerPage.adapter.js';
import { slugify } from '@careersetu/shared';
import { logger } from '../config/logger.js';

export function createSourceAdapter(sourceConfig) {
  switch (sourceConfig.adapterType) {
    case 'GREENHOUSE':
      return new GreenhouseAdapter(sourceConfig);
    case 'LEVER':
      return new LeverAdapter(sourceConfig);
    case 'REMOTIVE':
      return new RemotiveAdapter(sourceConfig);
    case 'OJAS_GUJARAT':
      return new OjasGujaratAdapter(sourceConfig);
    case 'GPSC_GUJARAT':
      return new GpscGujaratAdapter(sourceConfig);
    default:
      throw new Error(`Unsupported adapter type: ${sourceConfig.adapterType}`);
  }
}

export async function ensureDefaultSources() {
  const defaults = [
    {
      sourceId: 'remotive-software-dev',
      name: 'Remotive Software Development Feed',
      category: 'IT',
      adapterType: 'REMOTIVE',
      baseUrl: 'https://remotive.com/api/remote-jobs',
      config: { category: 'software-dev', limit: 20 },
      officialStatus: 'PUBLIC_AGGREGATOR',
      enabled: true,
    },
    {
      sourceId: 'ojas-gujarat-official',
      name: 'OJAS Gujarat Official Portal',
      category: 'GOVERNMENT',
      adapterType: 'OJAS_GUJARAT',
      baseUrl: 'https://ojas.gujarat.gov.in',
      config: {},
      officialStatus: 'OFFICIAL_GOVT',
      enabled: true,
    },
    {
      sourceId: 'gpsc-gujarat-official',
      name: 'GPSC Gujarat Official Portal',
      category: 'GOVERNMENT',
      adapterType: 'GPSC_GUJARAT',
      baseUrl: 'https://gpsc.gujarat.gov.in',
      config: {},
      officialStatus: 'OFFICIAL_GOVT',
      enabled: true,
    },
  ];

  for (const src of defaults) {
    await JobSource.updateOne(
      { sourceId: src.sourceId },
      { $setOnInsert: src },
      { upsert: true }
    );
  }
}

export async function upsertNormalizedItJob(normalized) {
  const companySlug = slugify(normalized.companyName);
  let company = await Company.findOne({ slug: companySlug });
  if (!company && normalized.companyName) {
    company = await Company.create({
      name: normalized.companyName,
      slug: companySlug,
      gujaratLocations: normalized.location?.state === 'Gujarat' && normalized.location?.city ? [normalized.location.city] : [],
      technologies: normalized.requiredSkills.slice(0, 10),
      verificationStatus: normalized.verificationStatus,
      hiringStatus: 'VERIFIED_HIRING',
      lastCheckedAt: new Date(),
      isDemo: false,
    });
  }

  const existing = await ItJob.findOne({
    sourceId: normalized.sourceId,
    externalVacancyId: normalized.externalVacancyId,
  });

  if (!existing) {
    const created = await ItJob.create({
      ...normalized,
      companyId: company?._id || null,
    });
    return { action: 'created', job: created };
  }

  if (existing.contentHash === normalized.contentHash) {
    existing.lastVerifiedAt = new Date();
    existing.availabilityStatus = 'ACTIVE';
    await existing.save();
    return { action: 'unchanged', job: existing };
  }

  existing.set({
    ...normalized,
    companyId: company?._id || existing.companyId,
    revisionHistory: [
      ...(existing.revisionHistory || []),
      { changedAt: new Date(), previousHash: existing.contentHash },
    ],
  });
  await existing.save();
  return { action: 'updated', job: existing };
}

export async function upsertNormalizedGovernmentJob(normalized) {
  const existing = await GovernmentJob.findOne({
    recruitmentBoard: normalized.recruitmentBoard,
    advertisementNumber: normalized.advertisementNumber,
    postIdentifier: normalized.postIdentifier,
  });

  if (!existing) {
    const created = await GovernmentJob.create(normalized);
    await GovernmentJobRevision.create({
      governmentJobId: created._id,
      revisionNumber: 1,
      changeType: 'CREATED',
      changedFields: ['initial'],
      newValues: {
        applicationEndDate: created.importantDates?.applicationEndDate,
        recruitmentStage: created.recruitmentStage,
      },
      sourceUrl: created.officialSourceUrl,
    });
    await RecruitmentEvent.create({
      governmentJobId: created._id,
      advertisementNumber: created.advertisementNumber,
      eventType: 'NOTIFICATION_PUBLISHED',
      eventTitle: `Notification Published: ${created.title}`,
      publicationDate: created.importantDates?.notificationDate,
      officialSourceUrl: created.officialSourceUrl,
      officialDocumentUrl: created.officialNotificationUrl,
    });
    return { action: 'created', job: created, revision: null };
  }

  if (existing.contentHash === normalized.contentHash) {
    existing.lastVerifiedAt = new Date();
    await existing.save();
    return { action: 'unchanged', job: existing, revision: null };
  }

  const changedFields = [];
  const prevEnd = existing.importantDates?.applicationEndDate;
  const nextEnd = normalized.importantDates?.applicationEndDate;
  if (prevEnd !== nextEnd) changedFields.push('importantDates.applicationEndDate');
  if (existing.recruitmentStage !== normalized.recruitmentStage) changedFields.push('recruitmentStage');
  if (existing.title !== normalized.title) changedFields.push('title');

  let changeType = 'METADATA_UPDATED';
  if (normalized.recruitmentStage === 'RECRUITMENT_CANCELLED') {
    changeType = 'CANCELLED';
  } else if (prevEnd && nextEnd && nextEnd > prevEnd) {
    changeType = 'DEADLINE_EXTENDED';
  } else if (existing.recruitmentStage !== normalized.recruitmentStage) {
    changeType = 'STAGE_UPDATED';
  }

  const revCount = await GovernmentJobRevision.countDocuments({ governmentJobId: existing._id });
  const revision = await GovernmentJobRevision.create({
    governmentJobId: existing._id,
    revisionNumber: revCount + 1,
    changeType,
    changedFields,
    previousValues: {
      applicationEndDate: prevEnd,
      recruitmentStage: existing.recruitmentStage,
    },
    newValues: {
      applicationEndDate: nextEnd,
      recruitmentStage: normalized.recruitmentStage,
    },
    sourceUrl: normalized.officialSourceUrl,
  });

  if (changeType === 'DEADLINE_EXTENDED' || changeType === 'CANCELLED') {
    await RecruitmentEvent.create({
      governmentJobId: existing._id,
      advertisementNumber: existing.advertisementNumber,
      eventType: changeType === 'CANCELLED' ? 'RECRUITMENT_CANCELLED' : 'DEADLINE_EXTENDED',
      eventTitle:
        changeType === 'CANCELLED'
          ? `Recruitment Cancelled: ${existing.title}`
          : `Deadline Extended to ${nextEnd}: ${existing.title}`,
      eventDate: nextEnd,
      officialSourceUrl: normalized.officialSourceUrl,
      officialDocumentUrl: normalized.officialNotificationUrl,
    });
  }

  existing.set(normalized);
  await existing.save();
  return { action: 'updated', job: existing, revision };
}

export async function runDiscoveryForCategory(category = 'ALL', trigger = 'MANUAL') {
  await ensureDefaultSources();
  const run = await DiscoveryRun.create({ trigger, category, status: 'RUNNING' });

  const query = { enabled: true };
  if (category !== 'ALL') query.category = category;
  const sources = await JobSource.find(query);

  const stats = {
    sourcesChecked: 0,
    newRecords: 0,
    updatedRecords: 0,
    duplicatesPrevented: 0,
    failures: 0,
  };
  const errors = [];

  for (const src of sources) {
    stats.sourcesChecked += 1;
    try {
      const adapter = createSourceAdapter(src);
      const listings = await adapter.fetchListings({});
      for (const item of listings) {
        const detailed = await adapter.extractDetails(item, {});
        const normalized = await adapter.normalize(detailed);
        const result =
          src.category === 'GOVERNMENT'
            ? await upsertNormalizedGovernmentJob(normalized)
            : await upsertNormalizedItJob(normalized);

        if (result.action === 'created') stats.newRecords += 1;
        else if (result.action === 'updated') stats.updatedRecords += 1;
        else stats.duplicatesPrevented += 1;
      }

      src.healthStatus = 'HEALTHY';
      src.lastCheckedAt = new Date();
      src.lastSuccessAt = new Date();
      src.consecutiveFailures = 0;
      src.lastError = null;
      src.totalRuns += 1;
      src.totalSuccesses += 1;
      src.lastDiscoveredCount = listings.length;
      await src.save();
    } catch (err) {
      logger.warn({ sourceId: src.sourceId, err: err.message }, 'Discovery source failed');
      stats.failures += 1;
      errors.push({ sourceId: src.sourceId, message: err.message });
      src.consecutiveFailures += 1;
      src.lastCheckedAt = new Date();
      src.lastFailureAt = new Date();
      src.lastError = err.message;
      src.totalRuns += 1;
      src.healthStatus =
        err.response?.status === 429
          ? 'RATE_LIMITED'
          : err.response?.status === 403
            ? 'BLOCKED'
            : src.consecutiveFailures >= 3
              ? 'FAILED'
              : 'DEGRADED';
      await src.save();
    }
  }

  if (category === 'ALL' || category === 'COMPANY') {
    const companies = await Company.find({
      careerPageUrl: { $ne: null },
      isDemo: false,
    }).limit(10);
    for (const company of companies) {
      const res = await checkCompanyCareerPage(company);
      company.lastCheckedAt = res.lastCheckedAt || new Date();
      company.hiringStatus = res.hiringStatus;
      if (res.contentHash) company.careerPageContentHash = res.contentHash;
      if (res.etag) company.careerPageEtag = res.etag;
      if (res.lastModified) company.careerPageLastModified = res.lastModified;
      await company.save();
    }
  }

  run.stats = stats;
  run.errors = errors;
  run.completedAt = new Date();
  run.status =
    stats.failures === 0
      ? 'COMPLETED'
      : stats.failures < stats.sourcesChecked
        ? 'PARTIAL'
        : 'FAILED';
  await run.save();

  return run;
}

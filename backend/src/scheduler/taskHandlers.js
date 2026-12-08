import { AgentConfig } from '../models/AgentConfig.js';
import { Company } from '../models/Company.js';
import { GovernmentJob } from '../models/GovernmentJob.js';
import { CompanyWatchlist, RecruitmentWatchlist } from '../models/Watchlist.js';
import { CareerEvent } from '../models/CareerEvent.js';
import { User } from '../models/User.js';
import { AiCache } from '../models/AiTelemetry.js';
import { ScheduledTask } from '../models/ScheduledTask.js';
import { runDiscoveryForCategory } from '../scrapers/discovery.service.js';
import { checkCompanyCareerPage } from '../scrapers/companies/careerPage.adapter.js';
import { executeAgentRun } from '../agents/agentRunner.service.js';
import { createNotification } from '../services/notification.service.js';
import { generateDailyBriefing } from '../services/briefing.service.js';
import { computeDaysRemaining, getIstDateKey } from '../utils/dateEngine.js';

export const TASK_HANDLERS = {
  async DISCOVER_IT_JOBS() {
    const run = await runDiscoveryForCategory('IT', 'CRON');
    return { runId: String(run._id), stats: run.stats };
  },

  async DISCOVER_GOVERNMENT_JOBS() {
    const run = await runDiscoveryForCategory('GOVERNMENT', 'CRON');
    return { runId: String(run._id), stats: run.stats };
  },

  async VERIFY_EXISTING_JOBS() {
    // Re-evaluate government deadline status deterministically
    const openJobs = await GovernmentJob.find({
      isDemo: false,
      applicationStatus: { $in: ['UPCOMING', 'OPEN', 'CLOSING_SOON', 'EXTENDED'] },
    }).limit(50);

    let updated = 0;
    const todayIst = getIstDateKey();
    for (const job of openJobs) {
      const end = job.importantDates?.applicationEndDate;
      if (end && todayIst > end && job.applicationStatus !== 'CLOSED') {
        job.applicationStatus = 'CLOSED';
        job.recruitmentStage = 'APPLICATION_CLOSED';
        await job.save();
        updated += 1;
      }
    }
    return { checked: openJobs.length, closedTransitions: updated };
  },

  async MONITOR_COMPANIES() {
    const watched = await CompanyWatchlist.find({ alertsEnabled: true }).lean();
    const companyIds = Array.from(new Set(watched.map((w) => String(w.companyId))));
    const companies = await Company.find({
      _id: { $in: companyIds },
      careerPageUrl: { $ne: null },
      isDemo: false,
    }).limit(20);

    let changedCount = 0;
    let notificationsCreated = 0;
    const todayKey = getIstDateKey();

    for (const company of companies) {
      const prevStatus = company.hiringStatus;
      const check = await checkCompanyCareerPage(company);
      company.lastCheckedAt = check.lastCheckedAt || new Date();
      company.hiringStatus = check.hiringStatus;
      if (check.contentHash) company.careerPageContentHash = check.contentHash;
      if (check.etag) company.careerPageEtag = check.etag;
      if (check.lastModified) company.careerPageLastModified = check.lastModified;
      await company.save();

      if (check.changed || (prevStatus !== 'VERIFIED_HIRING' && check.hiringStatus === 'VERIFIED_HIRING')) {
        changedCount += 1;
        const followers = watched.filter((w) => String(w.companyId) === String(company._id));
        for (const f of followers) {
          const n = await createNotification({
            userId: f.userId,
            category: 'COMPANY_HIRING_UPDATE',
            title: `Hiring update detected at ${company.name}`,
            message: `Career page update detected (status: ${check.hiringStatus}). Review verified openings on Company Radar.`,
            link: `/companies/${company._id}`,
            dedupeKey: `company-radar-${company._id}-${todayKey}`,
          });
          if (n) notificationsCreated += 1;
        }
      }
    }

    return { companiesChecked: companies.length, changedCount, notificationsCreated };
  },

  async TRACK_RECRUITMENT_EVENTS() {
    const watches = await RecruitmentWatchlist.find({ alertsEnabled: true }).populate('governmentJobId');
    let notificationsCreated = 0;

    for (const watch of watches) {
      const gov = watch.governmentJobId;
      if (!gov) continue;
      if (watch.lastNotifiedStage && watch.lastNotifiedStage === gov.recruitmentStage) {
        continue;
      }

      const stageToCategory = {
        APPLICATION_EXTENDED: 'DEADLINE_EXTENDED',
        ADMIT_CARD_RELEASED: 'ADMIT_CARD_RELEASED',
        EXAM_SCHEDULED: 'EXAM_SCHEDULED',
        RESULT_PUBLISHED: 'RESULT_PUBLISHED',
      };
      const category = stageToCategory[gov.recruitmentStage] || 'RECRUITMENT_UPDATE';

      if (watch.lastNotifiedStage !== null) {
        const n = await createNotification({
          userId: watch.userId,
          category,
          title: `${gov.recruitmentBoard}: ${gov.title}`,
          message: `Recruitment stage updated to ${gov.recruitmentStage}. Check official notice ${gov.advertisementNumber}.`,
          link: `/government/${gov._id}`,
          dedupeKey: `gov-stage-${gov._id}-${gov.recruitmentStage}`,
        });
        if (n) notificationsCreated += 1;
      }

      watch.lastNotifiedStage = gov.recruitmentStage;
      await watch.save();
    }

    return { watchesChecked: watches.length, notificationsCreated };
  },

  async CHECK_DEADLINES() {
    const now = new Date();
    const in5Days = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const closingJobs = await GovernmentJob.find({
      isDemo: false,
      applicationStatus: { $in: ['OPEN', 'CLOSING_SOON', 'EXTENDED'] },
      'importantDates.applicationEndTimestamp': { $gte: now, $lte: in5Days },
    }).lean();

    let remindersCreated = 0;
    const todayKey = getIstDateKey();

    for (const job of closingJobs) {
      const daysLeft = computeDaysRemaining(job.importantDates?.applicationEndDate, now);
      const watchers = await RecruitmentWatchlist.find({ governmentJobId: job._id, alertsEnabled: true }).lean();

      for (const w of watchers) {
        const notif = await createNotification({
          userId: w.userId,
          category: 'DEADLINE_APPROACHING',
          title: `Deadline approaching (${daysLeft}d left): ${job.title}`,
          message: `${job.recruitmentBoard} Advt ${job.advertisementNumber} closes on ${job.importantDates?.applicationEndDate}.`,
          link: `/government/${job._id}`,
          dedupeKey: `gov-deadline-${job._id}-${todayKey}`,
        });
        if (notif) remindersCreated += 1;

        // Idempotently ensure calendar deadline event exists
        const existingEvent = await CareerEvent.findOne({
          userId: w.userId,
          linkedGovernmentJobId: job._id,
          category: 'GOVT_DEADLINE',
        });
        if (!existingEvent && job.importantDates?.applicationEndTimestamp) {
          await CareerEvent.create({
            userId: w.userId,
            title: `Deadline: ${job.title}`,
            description: `${job.recruitmentBoard} (${job.advertisementNumber})`,
            category: 'GOVT_DEADLINE',
            startAt: job.importantDates.applicationEndTimestamp,
            allDay: true,
            linkedGovernmentJobId: job._id,
          });
        }
      }
    }

    return { closingJobsCount: closingJobs.length, remindersCreated };
  },

  async EVALUATE_AGENT(payload) {
    const agent = await AgentConfig.findById(payload.agentId);
    if (!agent || !agent.enabled || agent.status === 'PAUSED') {
      return { skipped: true, reason: 'Agent missing or paused' };
    }
    const run = await executeAgentRun(agent);
    return { runId: String(run._id), stats: run.statistics };
  },

  async GENERATE_DAILY_BRIEFING() {
    const users = await User.find({}).select('_id').limit(100).lean();
    const todayKey = getIstDateKey();
    let sent = 0;

    for (const u of users) {
      const b = await generateDailyBriefing(u._id);
      const hasContent =
        b.itOpportunities.newMatchingCount > 0 ||
        b.governmentRecruitment.newNoticesCount > 0 ||
        b.governmentRecruitment.closingSoon.length > 0 ||
        b.careerManagement.draftsAwaitingApproval > 0;
      if (!hasContent) continue;

      const notif = await createNotification({
        userId: u._id,
        category: 'DAILY_BRIEFING',
        title: `Daily Career Briefing (${todayKey})`,
        message: `IT Jobs: ${b.itOpportunities.newMatchingCount} new | Govt Notices: ${b.governmentRecruitment.newNoticesCount} new | Closing Soon: ${b.governmentRecruitment.closingSoon.length} | Drafts Awaiting Approval: ${b.careerManagement.draftsAwaitingApproval}`,
        link: '/',
        dedupeKey: `daily-briefing-${todayKey}`,
      });
      if (notif) sent += 1;
    }

    return { usersEvaluated: users.length, briefingsCreated: sent };
  },

  async CLEAN_TEMPORARY_DATA() {
    const cutoff30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [cacheRes, taskRes] = await Promise.all([
      AiCache.deleteMany({ expiresAt: { $lte: new Date() } }),
      ScheduledTask.deleteMany({ status: 'COMPLETED', completedAt: { $lte: cutoff30d } }),
    ]);
    return {
      expiredCachesRemoved: cacheRes.deletedCount || 0,
      oldTasksCleaned: taskRes.deletedCount || 0,
    };
  },
};

import { AgentConfig, AgentRun } from '../models/AgentConfig.js';
import { ItJob } from '../models/ItJob.js';
import { GovernmentJob } from '../models/GovernmentJob.js';
import { UserProfile } from '../models/UserProfile.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { SavedJob } from '../models/SavedJob.js';
import { evaluateItJobMatch } from '../modules/matching/matchingEngine.js';
import { evaluateGovernmentEligibility } from '../modules/eligibility/eligibilityEngine.js';
import { createApplicationDraftForJob } from '../services/applicationDraft.service.js';
import { createNotification } from '../services/notification.service.js';
import { computeNextRunAt } from '../scheduler/scheduleUtils.js';
import { env } from '../config/environment.js';

export async function executeAgentRun(agent) {
  const run = await AgentRun.create({
    agentId: agent._id,
    userId: agent.userId,
    status: 'RUNNING',
    startedAt: new Date(),
  });

  const stats = {
    sourcesChecked: 1,
    jobsDiscovered: 0,
    jobsMatched: 0,
    draftsPrepared: 0,
    notificationsCreated: 0,
  };
  const resultReferences = [];
  const errors = [];

  try {
    const [profile, prefs] = await Promise.all([
      UserProfile.findOne({ userId: agent.userId }).lean(),
      UserPreferences.findOne({ userId: agent.userId }).lean(),
    ]);

    if (agent.type === 'GOVERNMENT_VACANCY_MONITOR' || agent.type === 'DEADLINE_REMINDER') {
      const govFilter = { isDemo: false };
      if (agent.filters?.boards?.length > 0) {
        govFilter.recruitmentBoard = { $in: agent.filters.boards };
      }
      const govJobs = await GovernmentJob.find(govFilter)
        .sort({ updatedAt: -1 })
        .limit(agent.limits?.maximumResults || 20)
        .lean();

      stats.jobsDiscovered = govJobs.length;

      for (const job of govJobs) {
        const elig = evaluateGovernmentEligibility(job, profile || {});
        if (elig.status === 'ELIGIBLE' || elig.status === 'POTENTIALLY_ELIGIBLE' || elig.status === 'INSUFFICIENT_INFORMATION') {
          stats.jobsMatched += 1;
          resultReferences.push({
            kind: 'GOVERNMENT',
            id: job._id,
            title: job.title,
            eligibility: elig.status,
          });
          if (agent.actions?.saveMatchingJobs) {
            await SavedJob.updateOne(
              { userId: agent.userId, jobKind: 'GOVERNMENT', jobId: job._id },
              {
                $setOnInsert: {
                  userId: agent.userId,
                  jobKind: 'GOVERNMENT',
                  jobId: job._id,
                  collectionName: agent.name,
                },
              },
              { upsert: true }
            );
          }
        }
      }
    } else {
      const itFilter = { availabilityStatus: 'ACTIVE', isDemo: false };
      if (agent.filters?.locations?.length > 0) {
        const cityRegexes = agent.filters.locations.map((l) => new RegExp(l, 'i'));
        const orClauses = [{ 'location.city': { $in: cityRegexes } }];
        if (agent.filters.includeRemote) {
          orClauses.push({ workplaceType: 'REMOTE' });
        }
        itFilter.$or = orClauses;
      }
      if (agent.filters?.jobTypes?.length > 0) {
        itFilter.employmentType = { $in: agent.filters.jobTypes };
      }
      if (typeof agent.filters?.maximumExperienceYears === 'number') {
        itFilter.$and = [
          {
            $or: [
              { experienceMinYears: null },
              { experienceMinYears: { $lte: agent.filters.maximumExperienceYears } },
            ],
          },
        ];
      }

      const jobs = await ItJob.find(itFilter)
        .sort({ discoveredAt: -1 })
        .limit(agent.limits?.maximumResults || 20)
        .lean();

      stats.jobsDiscovered = jobs.length;

      const minScore = agent.filters?.minimumMatchScore ?? 65;
      const matched = [];
      for (const job of jobs) {
        const match = evaluateItJobMatch(job, profile || {}, prefs || {});
        if (match.score >= minScore && match.mandatoryFailures.length === 0) {
          matched.push({ job, match });
        }
      }

      matched.sort((a, b) => b.match.score - a.match.score);
      stats.jobsMatched = matched.length;

      const maxDrafts = Math.min(
        agent.actions?.maximumDraftsPerRun || 3,
        env.MAX_DRAFTS_PER_AGENT_RUN
      );

      for (const { job, match } of matched) {
        resultReferences.push({
          kind: 'IT',
          id: job._id,
          title: job.title,
          companyName: job.companyName,
          score: match.score,
        });

        if (agent.actions?.saveMatchingJobs) {
          await SavedJob.updateOne(
            { userId: agent.userId, jobKind: 'IT', jobId: job._id },
            {
              $setOnInsert: {
                userId: agent.userId,
                jobKind: 'IT',
                jobId: job._id,
                collectionName: agent.name,
              },
            },
            { upsert: true }
          );
        }

        // Never send emails automatically; only prepare drafts awaiting approval if verified email exists
        if (
          agent.actions?.prepareApplicationDrafts &&
          stats.draftsPrepared < maxDrafts &&
          job.verifiedRecruitmentEmail
        ) {
          try {
            const draft = await createApplicationDraftForJob({
              userId: agent.userId,
              job,
              profile,
              generatedByAgentId: agent._id,
            });
            if (draft) stats.draftsPrepared += 1;
          } catch (draftErr) {
            errors.push(`Draft failed for ${job.title}: ${draftErr.message}`);
          }
        }
      }
    }

    if (agent.actions?.sendNotifications && stats.jobsMatched > 0) {
      await createNotification({
        userId: agent.userId,
        category: 'AGENT_RUN_COMPLETED',
        title: `${agent.name} found ${stats.jobsMatched} match(es)`,
        message: `Checked ${stats.jobsDiscovered} opportunities, matched ${stats.jobsMatched}, prepared ${stats.draftsPrepared} draft(s) awaiting your approval.`,
        link: `/agents/${agent._id}`,
        dedupeKey: `agent-run-${agent._id}-${new Date().toISOString().slice(0, 13)}`,
      });
      stats.notificationsCreated += 1;
    }

    run.status = 'COMPLETED';
    run.completedAt = new Date();
    run.statistics = stats;
    run.resultReferences = resultReferences.slice(0, 20);
    run.errors = errors;
    await run.save();

    await AgentConfig.findByIdAndUpdate(agent._id, {
      $set: {
        status: 'ACTIVE',
        lastError: null,
        'schedule.lastRunAt': new Date(),
        'schedule.nextRunAt': computeNextRunAt(agent.schedule?.frequency || 'DAILY'),
      },
    });

    return run;
  } catch (err) {
    run.status = 'FAILED';
    run.completedAt = new Date();
    run.errors = [...errors, err.message];
    await run.save();

    await AgentConfig.findByIdAndUpdate(agent._id, {
      $set: {
        status: 'FAILED',
        lastError: err.message,
      },
    });

    throw err;
  }
}

import { ItJob } from '../models/ItJob.js';
import { GovernmentJob } from '../models/GovernmentJob.js';
import { Application } from '../models/Application.js';
import { CareerEvent } from '../models/CareerEvent.js';
import { AgentConfig } from '../models/AgentConfig.js';
import { RecruitmentEvent } from '../models/RecruitmentEvent.js';
import { OAuthConnection } from '../models/OAuthConnection.js';
import { env } from '../config/environment.js';

export async function generateDailyBriefing(userId) {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const now = new Date();
  const next7Days = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const [
    newItJobsCount,
    newGovJobsCount,
    closingSoonGovJobs,
    awaitingApprovalCount,
    pendingFollowUpsCount,
    upcomingInterviewsCount,
    recentRecruitmentEvents,
    failedAgents,
    gmailConn,
  ] = await Promise.all([
    ItJob.countDocuments({ isDemo: false, availabilityStatus: 'ACTIVE', discoveredAt: { $gte: since24h } }),
    GovernmentJob.countDocuments({ isDemo: false, createdAt: { $gte: since24h } }),
    GovernmentJob.find({
      isDemo: false,
      'importantDates.applicationEndTimestamp': { $gte: now, $lte: next7Days },
    })
      .sort({ 'importantDates.applicationEndTimestamp': 1 })
      .limit(5)
      .select('title recruitmentBoard advertisementNumber importantDates')
      .lean(),
    Application.countDocuments({ userId, status: 'AWAITING_APPROVAL' }),
    Application.countDocuments({
      userId,
      status: 'SENT',
      followUpDate: { $lte: now },
      replyStatus: { $ne: 'REPLIED' },
    }),
    CareerEvent.countDocuments({
      userId,
      category: 'INTERVIEW',
      startAt: { $gte: now, $lte: next7Days },
      completed: false,
    }),
    RecruitmentEvent.find({ isDemo: false, createdAt: { $gte: since24h } })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    AgentConfig.find({ userId, status: 'FAILED' }).select('name lastError').lean(),
    OAuthConnection.findOne({ userId, provider: 'gmail' }).lean(),
  ]);

  const integrationIssues = [];
  if (gmailConn && gmailConn.status === 'NEEDS_REAUTHORIZATION') {
    integrationIssues.push('Gmail authorization requires reconnection.');
  }
  if (!env.capabilities.geminiConfigured) {
    integrationIssues.push('Gemini API key not configured; running in deterministic database mode.');
  }

  return {
    generatedAt: new Date(),
    itOpportunities: {
      newMatchingCount: newItJobsCount,
    },
    governmentRecruitment: {
      newNoticesCount: newGovJobsCount,
      closingSoon: closingSoonGovJobs,
      recentEvents: recentRecruitmentEvents,
    },
    careerManagement: {
      draftsAwaitingApproval: awaitingApprovalCount,
      pendingFollowUps: pendingFollowUpsCount,
      upcomingInterviews: upcomingInterviewsCount,
    },
    agentAlerts: failedAgents,
    integrationIssues,
  };
}

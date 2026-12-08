import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { ItJob } from '../models/ItJob.js';
import { GovernmentJob } from '../models/GovernmentJob.js';
import { SavedJob } from '../models/SavedJob.js';
import { Application } from '../models/Application.js';
import { AgentConfig, AgentRun } from '../models/AgentConfig.js';
import { CareerEvent } from '../models/CareerEvent.js';
import { CompanyWatchlist } from '../models/Watchlist.js';
import { Notification } from '../models/Notification.js';
import { generateDailyBriefing } from '../services/briefing.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = express.Router();
router.use('/dashboard', requireAuth);

router.get('/dashboard/summary', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const now = new Date();
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [
      activeItJobs,
      governmentVacancies,
      savedJobs,
      applicationsSent,
      draftsAwaitingApproval,
      activeAgents,
      upcomingDeadlines,
      upcomingInterviews,
      followedCompanies,
      unreadNotifications,
    ] = await Promise.all([
      ItJob.countDocuments({ isDemo: false, availabilityStatus: 'ACTIVE' }),
      GovernmentJob.countDocuments({ isDemo: false, applicationStatus: { $in: ['OPEN', 'CLOSING_SOON', 'EXTENDED', 'UPCOMING'] } }),
      SavedJob.countDocuments({ userId, hidden: false }),
      Application.countDocuments({ userId, status: { $in: ['SENT', 'APPLIED_EXTERNALLY', 'RESPONSE_RECEIVED', 'INTERVIEW_SCHEDULED', 'OFFER_RECEIVED'] } }),
      Application.countDocuments({ userId, status: 'AWAITING_APPROVAL' }),
      AgentConfig.countDocuments({ userId, enabled: true, status: 'ACTIVE' }),
      GovernmentJob.countDocuments({ isDemo: false, 'importantDates.applicationEndTimestamp': { $gte: now, $lte: nextWeek } }),
      CareerEvent.countDocuments({ userId, category: 'INTERVIEW', startAt: { $gte: now }, completed: false }),
      CompanyWatchlist.countDocuments({ userId }),
      Notification.countDocuments({ userId, readAt: null }),
    ]);

    return sendSuccess(res, {
      activeItJobs,
      governmentVacancies,
      savedJobs,
      applicationsSent,
      draftsAwaitingApproval,
      activeAgents,
      upcomingDeadlines,
      upcomingInterviews,
      followedCompanies,
      unreadNotifications,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/dashboard/briefing', async (req, res, next) => {
  try {
    const briefing = await generateDailyBriefing(req.user.id);
    return sendSuccess(res, { briefing });
  } catch (err) {
    return next(err);
  }
});

router.get('/dashboard/activity', async (req, res, next) => {
  try {
    const [recentAgentRuns, recentApplications, recentNotifications] = await Promise.all([
      AgentRun.find({ userId: req.user.id }).sort({ startedAt: -1 }).limit(10).lean(),
      Application.find({ userId: req.user.id }).sort({ updatedAt: -1 }).limit(10).select('companyName jobTitle status updatedAt').lean(),
      Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(10).lean(),
    ]);
    return sendSuccess(res, { recentAgentRuns, recentApplications, recentNotifications });
  } catch (err) {
    return next(err);
  }
});

router.get('/dashboard/analytics', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [applications, itJobsLocationDist] = await Promise.all([
      Application.find({ userId }).lean(),
      ItJob.aggregate([
        { $match: { isDemo: false, availabilityStatus: 'ACTIVE' } },
        { $group: { _id: { $ifNull: ['$location.city', 'Unspecified'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const byStatus = {};
    const byCompany = {};
    for (const app of applications) {
      byStatus[app.status] = (byStatus[app.status] || 0) + 1;
      const comp = app.companyName || 'Unspecified';
      byCompany[comp] = (byCompany[comp] || 0) + 1;
    }

    return sendSuccess(res, {
      totalApplications: applications.length,
      applicationsByStatus: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      applicationsByCompany: Object.entries(byCompany).map(([company, count]) => ({ company, count })),
      jobLocationDistribution: itJobsLocationDist.map((d) => ({ city: d._id, count: d.count })),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

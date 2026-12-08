import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { ItJob } from '../models/ItJob.js';
import { GovernmentJob } from '../models/GovernmentJob.js';
import { GovernmentJobRevision } from '../models/GovernmentJobRevision.js';
import { RecruitmentEvent } from '../models/RecruitmentEvent.js';
import { Company } from '../models/Company.js';
import { SavedJob } from '../models/SavedJob.js';
import { CompanyWatchlist, RecruitmentWatchlist } from '../models/Watchlist.js';
import { UserProfile } from '../models/UserProfile.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { evaluateItJobMatch } from '../modules/matching/matchingEngine.js';
import { evaluateGovernmentEligibility } from '../modules/eligibility/eligibilityEngine.js';
import { runDiscoveryForCategory } from '../scrapers/discovery.service.js';
import { sendPaginated, sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';
import { slugify } from '@careersetu/shared';
import { validateExternalUrl } from '../utils/ssrfGuard.js';

const router = express.Router();
router.use(['/jobs', '/companies'], requireAuth);

// --- IT JOBS ---

router.get('/jobs/it', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { isDemo: req.query.demo === 'true' };

    if (req.query.city) {
      if (String(req.query.city).toLowerCase() === 'remote') {
        filter.$or = [{ workplaceType: 'REMOTE' }, { 'location.city': /remote/i }];
      } else {
        filter['location.city'] = new RegExp(String(req.query.city), 'i');
      }
    }
    if (req.query.employmentType) filter.employmentType = String(req.query.employmentType).toUpperCase();
    if (req.query.workplaceType) filter.workplaceType = String(req.query.workplaceType).toUpperCase();
    if (req.query.skill) filter.requiredSkills = new RegExp(String(req.query.skill), 'i');
    if (req.query.q) {
      const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$and = [{ $or: [{ title: rx }, { companyName: rx }, { description: rx }] }];
    }

    const [total, jobs, profile, prefs] = await Promise.all([
      ItJob.countDocuments(filter),
      ItJob.find(filter)
        .sort({ discoveredAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserProfile.findOne({ userId: req.user.id }).lean(),
      UserPreferences.findOne({ userId: req.user.id }).lean(),
    ]);

    const enriched = jobs.map((j) => ({
      ...j,
      match: evaluateItJobMatch(j, profile || {}, prefs || {}),
    }));

    return sendPaginated(res, enriched, { page, limit, total });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/it/recommended', async (req, res, next) => {
  try {
    const [jobs, profile, prefs] = await Promise.all([
      ItJob.find({ isDemo: false, availabilityStatus: 'ACTIVE' }).sort({ discoveredAt: -1 }).limit(40).lean(),
      UserProfile.findOne({ userId: req.user.id }).lean(),
      UserPreferences.findOne({ userId: req.user.id }).lean(),
    ]);
    const ranked = jobs
      .map((j) => ({ ...j, match: evaluateItJobMatch(j, profile || {}, prefs || {}) }))
      .sort((a, b) => b.match.score - a.match.score)
      .slice(0, 20);
    return sendSuccess(res, { jobs: ranked });
  } catch (err) {
    return next(err);
  }
});

router.post('/jobs/it/discover', async (_req, res, next) => {
  try {
    const run = await runDiscoveryForCategory('IT', 'MANUAL');
    return sendSuccess(res, { run });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/it/:id', async (req, res, next) => {
  try {
    const job = await ItJob.findById(req.params.id).lean();
    if (!job) throw new NotFoundError('IT job not found');
    const [profile, prefs] = await Promise.all([
      UserProfile.findOne({ userId: req.user.id }).lean(),
      UserPreferences.findOne({ userId: req.user.id }).lean(),
    ]);
    return sendSuccess(res, { job, match: evaluateItJobMatch(job, profile || {}, prefs || {}) });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/it/:id/match', async (req, res, next) => {
  try {
    const [job, profile, prefs] = await Promise.all([
      ItJob.findById(req.params.id).lean(),
      UserProfile.findOne({ userId: req.user.id }).lean(),
      UserPreferences.findOne({ userId: req.user.id }).lean(),
    ]);
    if (!job) throw new NotFoundError('IT job not found');
    return sendSuccess(res, { match: evaluateItJobMatch(job, profile || {}, prefs || {}) });
  } catch (err) {
    return next(err);
  }
});

router.post('/jobs/it/:id/save', async (req, res, next) => {
  try {
    const job = await ItJob.findById(req.params.id).lean();
    if (!job) throw new NotFoundError('IT job not found');
    const saved = await SavedJob.findOneAndUpdate(
      { userId: req.user.id, jobKind: 'IT', jobId: job._id },
      { userId: req.user.id, jobKind: 'IT', jobId: job._id, collectionName: req.body?.collectionName || 'Saved Opportunities' },
      { upsert: true, new: true }
    );
    return sendSuccess(res, { saved }, 'Job saved');
  } catch (err) {
    return next(err);
  }
});

router.delete('/jobs/it/:id/save', async (req, res, next) => {
  try {
    await SavedJob.deleteOne({ userId: req.user.id, jobKind: 'IT', jobId: req.params.id });
    return sendSuccess(res, {}, 'Job removed from saved');
  } catch (err) {
    return next(err);
  }
});

// --- GOVERNMENT JOBS ---

router.get('/jobs/government', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { isDemo: req.query.demo === 'true' };

    if (req.query.board) filter.recruitmentBoard = new RegExp(String(req.query.board), 'i');
    if (req.query.status) filter.applicationStatus = String(req.query.status).toUpperCase();
    if (req.query.stage) filter.recruitmentStage = String(req.query.stage).toUpperCase();
    if (req.query.q) {
      const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { department: rx }, { advertisementNumber: rx }];
    }

    const [total, jobs, profile] = await Promise.all([
      GovernmentJob.countDocuments(filter),
      GovernmentJob.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserProfile.findOne({ userId: req.user.id }).lean(),
    ]);

    const enriched = jobs.map((j) => ({
      ...j,
      eligibility: evaluateGovernmentEligibility(j, profile || {}),
    }));

    return sendPaginated(res, enriched, { page, limit, total });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/government/upcoming', async (_req, res, next) => {
  try {
    const jobs = await GovernmentJob.find({
      isDemo: false,
      applicationStatus: 'UPCOMING',
    })
      .sort({ 'importantDates.applicationStartDate': 1 })
      .limit(20)
      .lean();
    return sendSuccess(res, { jobs });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/government/closing-soon', async (_req, res, next) => {
  try {
    const now = new Date();
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const jobs = await GovernmentJob.find({
      isDemo: false,
      'importantDates.applicationEndTimestamp': { $gte: now, $lte: nextWeek },
    })
      .sort({ 'importantDates.applicationEndTimestamp': 1 })
      .limit(20)
      .lean();
    return sendSuccess(res, { jobs });
  } catch (err) {
    return next(err);
  }
});

router.post('/jobs/government/discover', async (_req, res, next) => {
  try {
    const run = await runDiscoveryForCategory('GOVERNMENT', 'MANUAL');
    return sendSuccess(res, { run });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/government/:id', async (req, res, next) => {
  try {
    const job = await GovernmentJob.findById(req.params.id).lean();
    if (!job) throw new NotFoundError('Government recruitment not found');
    const [profile, events, revisions] = await Promise.all([
      UserProfile.findOne({ userId: req.user.id }).lean(),
      RecruitmentEvent.find({ governmentJobId: job._id }).sort({ createdAt: -1 }).lean(),
      GovernmentJobRevision.find({ governmentJobId: job._id }).sort({ revisionNumber: -1 }).lean(),
    ]);
    return sendSuccess(res, {
      job,
      eligibility: evaluateGovernmentEligibility(job, profile || {}),
      events,
      revisions,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/government/:id/eligibility', async (req, res, next) => {
  try {
    const [job, profile] = await Promise.all([
      GovernmentJob.findById(req.params.id).lean(),
      UserProfile.findOne({ userId: req.user.id }).lean(),
    ]);
    if (!job) throw new NotFoundError('Government recruitment not found');
    return sendSuccess(res, { eligibility: evaluateGovernmentEligibility(job, profile || {}) });
  } catch (err) {
    return next(err);
  }
});

router.post('/jobs/government/:id/save', async (req, res, next) => {
  try {
    const job = await GovernmentJob.findById(req.params.id).lean();
    if (!job) throw new NotFoundError('Government recruitment not found');
    const saved = await SavedJob.findOneAndUpdate(
      { userId: req.user.id, jobKind: 'GOVERNMENT', jobId: job._id },
      { userId: req.user.id, jobKind: 'GOVERNMENT', jobId: job._id },
      { upsert: true, new: true }
    );
    return sendSuccess(res, { saved });
  } catch (err) {
    return next(err);
  }
});

router.delete('/jobs/government/:id/save', async (req, res, next) => {
  try {
    await SavedJob.deleteOne({ userId: req.user.id, jobKind: 'GOVERNMENT', jobId: req.params.id });
    return sendSuccess(res, {});
  } catch (err) {
    return next(err);
  }
});

router.post('/jobs/government/:id/follow', async (req, res, next) => {
  try {
    const job = await GovernmentJob.findById(req.params.id).lean();
    if (!job) throw new NotFoundError('Government recruitment not found');
    const watch = await RecruitmentWatchlist.findOneAndUpdate(
      { userId: req.user.id, governmentJobId: job._id },
      { userId: req.user.id, governmentJobId: job._id, alertsEnabled: true },
      { upsert: true, new: true }
    );
    return sendSuccess(res, { watchlist: watch }, 'Following recruitment updates');
  } catch (err) {
    return next(err);
  }
});

router.delete('/jobs/government/:id/follow', async (req, res, next) => {
  try {
    await RecruitmentWatchlist.deleteOne({ userId: req.user.id, governmentJobId: req.params.id });
    return sendSuccess(res, {}, 'Unfollowed recruitment');
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/government/:id/events', async (req, res, next) => {
  try {
    const events = await RecruitmentEvent.find({ governmentJobId: req.params.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, { events });
  } catch (err) {
    return next(err);
  }
});

router.get('/jobs/government/:id/revisions', async (req, res, next) => {
  try {
    const revisions = await GovernmentJobRevision.find({ governmentJobId: req.params.id })
      .sort({ revisionNumber: -1 })
      .lean();
    return sendSuccess(res, { revisions });
  } catch (err) {
    return next(err);
  }
});

// --- COMPANIES ---

router.get('/companies', async (req, res, next) => {
  try {
    const filter = { isDemo: req.query.demo === 'true' };
    if (req.query.city) filter.gujaratLocations = new RegExp(String(req.query.city), 'i');
    if (req.query.q) filter.name = new RegExp(String(req.query.q), 'i');
    const companies = await Company.find(filter).sort({ name: 1 }).limit(50).lean();
    return sendSuccess(res, { companies });
  } catch (err) {
    return next(err);
  }
});

router.post('/companies/suggest', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      officialWebsite: z.string().url(),
      careerPageUrl: z.string().url().optional(),
      gujaratLocations: z.array(z.string().trim()).optional().default([]),
    });
    const parsed = schema.parse(req.body);
    await validateExternalUrl(parsed.officialWebsite, { skipDnsLookup: true });
    if (parsed.careerPageUrl) {
      await validateExternalUrl(parsed.careerPageUrl, { skipDnsLookup: true });
    }
    const domain = new URL(parsed.officialWebsite).hostname.replace(/^www\./, '').toLowerCase();
    const company = await Company.create({
      name: parsed.name,
      slug: slugify(parsed.name),
      canonicalDomain: domain,
      officialWebsite: parsed.officialWebsite,
      careerPageUrl: parsed.careerPageUrl || null,
      gujaratLocations: parsed.gujaratLocations,
      verificationStatus: 'UNVERIFIED',
      hiringStatus: 'HIRING_STATUS_UNKNOWN',
      submittedByUserId: req.user.id,
    });
    return sendSuccess(res, { company }, 'Company submitted for verification', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/companies/:id', async (req, res, next) => {
  try {
    const company = await Company.findById(req.params.id).lean();
    if (!company) throw new NotFoundError('Company not found');
    const jobs = await ItJob.find({ companyId: company._id }).lean();
    return sendSuccess(res, { company, jobs });
  } catch (err) {
    return next(err);
  }
});

router.post('/companies/:id/follow', async (req, res, next) => {
  try {
    const company = await Company.findById(req.params.id).lean();
    if (!company) throw new NotFoundError('Company not found');
    const watch = await CompanyWatchlist.findOneAndUpdate(
      { userId: req.user.id, companyId: company._id },
      { userId: req.user.id, companyId: company._id, alertsEnabled: true },
      { upsert: true, new: true }
    );
    return sendSuccess(res, { watchlist: watch });
  } catch (err) {
    return next(err);
  }
});

router.delete('/companies/:id/follow', async (req, res, next) => {
  try {
    await CompanyWatchlist.deleteOne({ userId: req.user.id, companyId: req.params.id });
    return sendSuccess(res, {});
  } catch (err) {
    return next(err);
  }
});

export default router;

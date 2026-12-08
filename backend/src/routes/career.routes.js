import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { SavedJob } from '../models/SavedJob.js';
import { CareerEvent } from '../models/CareerEvent.js';
import { CareerPlan, SkillInsight } from '../models/CareerPlan.js';
import { ItJob } from '../models/ItJob.js';
import { GovernmentJob } from '../models/GovernmentJob.js';
import { analyzeSkillGapsForRole, generateCareerPlanForUser } from '../services/skillGap.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';

const router = express.Router();
router.use(['/saved-jobs', '/calendar', '/skills', '/career-plans'], requireAuth);

// --- SAVED JOBS ---

router.get('/saved-jobs', async (req, res, next) => {
  try {
    const saved = await SavedJob.find({ userId: req.user.id, hidden: false })
      .sort({ createdAt: -1 })
      .lean();
    const itIds = saved.filter((s) => s.jobKind === 'IT').map((s) => s.jobId);
    const govIds = saved.filter((s) => s.jobKind === 'GOVERNMENT').map((s) => s.jobId);
    const [itJobs, govJobs] = await Promise.all([
      ItJob.find({ _id: { $in: itIds } }).lean(),
      GovernmentJob.find({ _id: { $in: govIds } }).lean(),
    ]);
    const itMap = new Map(itJobs.map((j) => [String(j._id), j]));
    const govMap = new Map(govJobs.map((j) => [String(j._id), j]));

    const enriched = saved.map((s) => ({
      ...s,
      job: s.jobKind === 'IT' ? itMap.get(String(s.jobId)) || null : govMap.get(String(s.jobId)) || null,
    }));

    return sendSuccess(res, { savedJobs: enriched });
  } catch (err) {
    return next(err);
  }
});

router.patch('/saved-jobs/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      collectionName: z.string().trim().max(80).optional(),
      notes: z.string().max(1000).optional(),
      hidden: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);
    const saved = await SavedJob.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: parsed },
      { new: true }
    );
    if (!saved) throw new NotFoundError('Saved job not found');
    return sendSuccess(res, { saved });
  } catch (err) {
    return next(err);
  }
});

router.delete('/saved-jobs/:id', async (req, res, next) => {
  try {
    const deleted = await SavedJob.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) throw new NotFoundError('Saved job not found');
    return sendSuccess(res, {}, 'Removed saved job');
  } catch (err) {
    return next(err);
  }
});

// --- CAREER CALENDAR ---

const eventSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().max(1000).optional().default(''),
  category: z
    .enum([
      'GOVT_DEADLINE',
      'EXAM_DATE',
      'PHYSICAL_TEST',
      'ADMIT_CARD',
      'INTERVIEW',
      'ASSIGNMENT',
      'FOLLOW_UP',
      'LEARNING_TASK',
      'AGENT_REVIEW',
      'OTHER',
    ])
    .optional()
    .default('OTHER'),
  startAt: z.string().datetime(),
  endAt: z.string().datetime().optional().nullable(),
  allDay: z.boolean().optional().default(false),
  completed: z.boolean().optional().default(false),
  reminderMinutesBefore: z.number().int().min(0).max(10080).optional().default(60),
});

router.get('/calendar/events', async (req, res, next) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.from || req.query.to) {
      filter.startAt = {};
      if (req.query.from) filter.startAt.$gte = new Date(String(req.query.from));
      if (req.query.to) filter.startAt.$lte = new Date(String(req.query.to));
    }
    const events = await CareerEvent.find(filter).sort({ startAt: 1 }).lean();
    return sendSuccess(res, { events });
  } catch (err) {
    return next(err);
  }
});

router.post('/calendar/events', async (req, res, next) => {
  try {
    const parsed = eventSchema.parse(req.body);
    const event = await CareerEvent.create({
      userId: req.user.id,
      ...parsed,
      startAt: new Date(parsed.startAt),
      endAt: parsed.endAt ? new Date(parsed.endAt) : null,
    });
    return sendSuccess(res, { event }, 'Career event created', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/calendar/events/:id', async (req, res, next) => {
  try {
    const event = await CareerEvent.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!event) throw new NotFoundError('Career event not found');
    return sendSuccess(res, { event });
  } catch (err) {
    return next(err);
  }
});

router.get('/calendar/events/:id/ics', async (req, res, next) => {
  try {
    const event = await CareerEvent.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!event) throw new NotFoundError('Career event not found');
    const formatIcs = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const dtStart = formatIcs(event.startAt);
    const dtEnd = formatIcs(event.endAt || new Date(new Date(event.startAt).getTime() + 60 * 60 * 1000));
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CareerSetu AI//Career Calendar//EN',
      'BEGIN:VEVENT',
      `UID:${event._id}@careersetu.ai`,
      `DTSTAMP:${formatIcs(new Date())}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${event.title.replace(/\n/g, ' ')}`,
      `DESCRIPTION:${(event.description || '').replace(/\n/g, '\\n')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="event-${event._id}.ics"`);
    return res.send(ics);
  } catch (err) {
    return next(err);
  }
});

router.patch('/calendar/events/:id', async (req, res, next) => {
  try {
    const parsed = eventSchema.partial().parse(req.body);
    const update = { ...parsed };
    if (parsed.startAt) update.startAt = new Date(parsed.startAt);
    if (parsed.endAt) update.endAt = new Date(parsed.endAt);
    const event = await CareerEvent.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: update },
      { new: true }
    );
    if (!event) throw new NotFoundError('Career event not found');
    return sendSuccess(res, { event });
  } catch (err) {
    return next(err);
  }
});

router.delete('/calendar/events/:id', async (req, res, next) => {
  try {
    const deleted = await CareerEvent.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) throw new NotFoundError('Career event not found');
    return sendSuccess(res, {}, 'Career event deleted');
  } catch (err) {
    return next(err);
  }
});

// --- SKILL INSIGHTS & CAREER PLANS ---

router.get('/skills/insights', async (req, res, next) => {
  try {
    const insights = await SkillInsight.find({ userId: req.user.id })
      .sort({ analyzedAt: -1 })
      .limit(10)
      .lean();
    return sendSuccess(res, { insights });
  } catch (err) {
    return next(err);
  }
});

router.post('/skills/analyze', async (req, res, next) => {
  try {
    const schema = z.object({ targetRole: z.string().trim().min(2).max(100) });
    const parsed = schema.parse(req.body);
    const insight = await analyzeSkillGapsForRole({
      userId: req.user.id,
      targetRole: parsed.targetRole,
    });
    return sendSuccess(res, { insight }, 'Skill gap analysis completed', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/career-plans', async (req, res, next) => {
  try {
    const plans = await CareerPlan.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, { plans });
  } catch (err) {
    return next(err);
  }
});

router.post('/career-plans', async (req, res, next) => {
  try {
    const schema = z.object({
      targetRole: z.string().trim().min(2).max(100),
      weeklyHours: z.number().int().min(1).max(60).optional().default(10),
    });
    const parsed = schema.parse(req.body);
    const plan = await generateCareerPlanForUser({
      userId: req.user.id,
      targetRole: parsed.targetRole,
      weeklyHours: parsed.weeklyHours,
    });
    return sendSuccess(res, { plan }, 'Career plan created', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/career-plans/:id', async (req, res, next) => {
  try {
    const plan = await CareerPlan.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!plan) throw new NotFoundError('Career plan not found');
    return sendSuccess(res, { plan });
  } catch (err) {
    return next(err);
  }
});

router.patch('/career-plans/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      weeks: z.array(
        z.object({
          weekNumber: z.number().int().min(1),
          title: z.string().trim().min(1).max(200),
          topics: z.array(z.string().trim().max(300)),
          completed: z.boolean(),
        })
      ),
    });
    const parsed = schema.parse(req.body);
    const plan = await CareerPlan.findOne({ _id: req.params.id, userId: req.user.id });
    if (!plan) throw new NotFoundError('Career plan not found');
    plan.weeks = parsed.weeks;
    await plan.save();
    return sendSuccess(res, { plan });
  } catch (err) {
    return next(err);
  }
});

export default router;

import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { AiMemory } from '../models/AiMemory.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { invalidateUserAiCache, upsertUserMemory } from '../ai/memory/memoryManager.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';

const router = express.Router();
router.use('/memory', requireAuth);

const createMemorySchema = z.object({
  category: z.enum([
    'PERSONAL_PROFILE',
    'CAREER_GOALS',
    'TECHNICAL_SKILLS',
    'EMPLOYMENT_PREFERENCES',
    'COMPANY_PREFERENCES',
    'GOVERNMENT_INTERESTS',
    'COMMUNICATION_PREFERENCES',
    'USER_INSTRUCTIONS',
    'CAREER_DECISIONS',
    'LEARNING_GOALS',
    'PROJECT_EXPERIENCE',
    'APPLICATION_PREFERENCES',
  ]),
  key: z.string().trim().min(1).max(100),
  value: z.any(),
  source: z
    .enum(['EXPLICIT_USER', 'RESUME_CONFIRMED', 'INFERRED', 'CONVERSATION_SUMMARY'])
    .optional()
    .default('EXPLICIT_USER'),
  reason: z.string().trim().max(300).optional().default('Added by user'),
});

router.get('/memory', async (req, res, next) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.category) filter.category = String(req.query.category).toUpperCase();
    if (req.query.status) filter.confirmationStatus = String(req.query.status).toUpperCase();
    const memories = await AiMemory.find(filter).sort({ updatedAt: -1 }).lean();
    return sendSuccess(res, { memories });
  } catch (err) {
    return next(err);
  }
});

router.post('/memory', async (req, res, next) => {
  try {
    const parsed = createMemorySchema.parse(req.body);
    const memory = await upsertUserMemory({
      userId: req.user.id,
      ...parsed,
      confirmationStatus: parsed.source === 'INFERRED' ? 'PENDING_REVIEW' : 'CONFIRMED',
    });
    return sendSuccess(res, { memory }, 'Memory saved', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/memory/preferences', async (req, res, next) => {
  try {
    const prefs = await UserPreferences.findOne({ userId: req.user.id }).lean();
    return sendSuccess(res, { aiMemoryEnabled: prefs?.aiMemoryEnabled ?? true });
  } catch (err) {
    return next(err);
  }
});

router.patch('/memory/preferences', async (req, res, next) => {
  try {
    const schema = z.object({ aiMemoryEnabled: z.boolean() });
    const parsed = schema.parse(req.body);
    const prefs = await UserPreferences.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { aiMemoryEnabled: parsed.aiMemoryEnabled } },
      { upsert: true, new: true }
    );
    await invalidateUserAiCache(req.user.id);
    return sendSuccess(res, { aiMemoryEnabled: prefs.aiMemoryEnabled }, 'Memory preference updated');
  } catch (err) {
    return next(err);
  }
});

router.patch('/memory/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      value: z.any().optional(),
      confirmationStatus: z.enum(['CONFIRMED', 'PENDING_REVIEW', 'REJECTED']).optional(),
      reason: z.string().trim().max(300).optional(),
    });
    const parsed = schema.parse(req.body);
    const memory = await AiMemory.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: parsed },
      { new: true }
    );
    if (!memory) throw new NotFoundError('Memory entry not found');
    await invalidateUserAiCache(req.user.id);
    return sendSuccess(res, { memory }, 'Memory updated');
  } catch (err) {
    return next(err);
  }
});

router.post('/memory/:id/approve', async (req, res, next) => {
  try {
    const memory = await AiMemory.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: { confirmationStatus: 'CONFIRMED' } },
      { new: true }
    );
    if (!memory) throw new NotFoundError('Memory entry not found');
    await invalidateUserAiCache(req.user.id);
    return sendSuccess(res, { memory }, 'Memory confirmed');
  } catch (err) {
    return next(err);
  }
});

router.post('/memory/:id/reject', async (req, res, next) => {
  try {
    const memory = await AiMemory.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: { confirmationStatus: 'REJECTED' } },
      { new: true }
    );
    if (!memory) throw new NotFoundError('Memory entry not found');
    await invalidateUserAiCache(req.user.id);
    return sendSuccess(res, { memory }, 'Memory rejected');
  } catch (err) {
    return next(err);
  }
});

router.delete('/memory/:id', async (req, res, next) => {
  try {
    const deleted = await AiMemory.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) throw new NotFoundError('Memory entry not found');
    await invalidateUserAiCache(req.user.id);
    return sendSuccess(res, {}, 'Memory deleted');
  } catch (err) {
    return next(err);
  }
});

router.delete('/memory', async (req, res, next) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.category) filter.category = String(req.query.category).toUpperCase();
    await AiMemory.deleteMany(filter);
    await invalidateUserAiCache(req.user.id);
    return sendSuccess(res, {}, 'AI memory cleared');
  } catch (err) {
    return next(err);
  }
});

export default router;

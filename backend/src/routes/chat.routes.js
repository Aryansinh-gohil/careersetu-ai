import express from 'express';
import { z } from 'zod';
import { chatMessageSchema } from '@careersetu/shared';
import { requireAuth } from '../middleware/auth.middleware.js';
import { Conversation, Message } from '../models/Conversation.js';
import { WorkflowRun, WorkflowStep } from '../models/WorkflowRun.js';
import { orchestrateUserRequest } from '../ai/orchestrator/orchestrator.js';
import { getSkillCatalogForFrontend } from '../ai/skills/skillRegistry.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';

const router = express.Router();
router.use(['/skills', '/workflows', '/chat'], requireAuth);

// --- SKILL METADATA (SAFE LEVEL 1 EXPOSURE) ---

router.get('/skills', async (_req, res, next) => {
  try {
    const skills = await getSkillCatalogForFrontend();
    return sendSuccess(res, { skills });
  } catch (err) {
    return next(err);
  }
});

// --- WORKFLOW STATE & CANCELLATION ---

router.get('/workflows/:id', async (req, res, next) => {
  try {
    const workflow = await WorkflowRun.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!workflow) throw new NotFoundError('Workflow not found');
    const steps = await WorkflowStep.find({ workflowRunId: workflow._id }).sort({ order: 1 }).lean();
    return sendSuccess(res, { workflow, steps });
  } catch (err) {
    return next(err);
  }
});

router.post('/workflows/:id/cancel', async (req, res, next) => {
  try {
    const workflow = await WorkflowRun.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: { cancelRequested: true, status: 'CANCELLED', completedAt: new Date() } },
      { new: true }
    );
    if (!workflow) throw new NotFoundError('Workflow not found');
    return sendSuccess(res, { workflow }, 'Workflow cancellation requested');
  } catch (err) {
    return next(err);
  }
});

// --- CHAT CONVERSATIONS & ORCHESTRATED MESSAGES ---

router.get('/chat/conversations', async (req, res, next) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.archived !== 'true') filter.archived = false;
    const conversations = await Conversation.find(filter)
      .sort({ pinned: -1, lastMessageAt: -1 })
      .limit(50)
      .lean();
    return sendSuccess(res, { conversations });
  } catch (err) {
    return next(err);
  }
});

router.post('/chat/conversations', async (req, res, next) => {
  try {
    const title = req.body?.title ? String(req.body.title).trim().slice(0, 120) : 'New Career Chat';
    const conversation = await Conversation.create({
      userId: req.user.id,
      title,
    });
    return sendSuccess(res, { conversation }, 'Conversation created', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/chat/conversations/:id', async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!conversation) throw new NotFoundError('Conversation not found');
    const messages = await Message.find({ conversationId: conversation._id, userId: req.user.id })
      .sort({ createdAt: 1 })
      .lean();
    return sendSuccess(res, { conversation, messages });
  } catch (err) {
    return next(err);
  }
});

router.patch('/chat/conversations/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(1).max(120).optional(),
      pinned: z.boolean().optional(),
      archived: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: parsed },
      { new: true }
    );
    if (!conversation) throw new NotFoundError('Conversation not found');
    return sendSuccess(res, { conversation });
  } catch (err) {
    return next(err);
  }
});

router.delete('/chat/conversations/:id', async (req, res, next) => {
  try {
    const conversation = await Conversation.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!conversation) throw new NotFoundError('Conversation not found');
    await Message.deleteMany({ conversationId: conversation._id, userId: req.user.id });
    return sendSuccess(res, {}, 'Conversation deleted');
  } catch (err) {
    return next(err);
  }
});

router.get('/chat/conversations/:id/messages', async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!conversation) throw new NotFoundError('Conversation not found');
    const messages = await Message.find({ conversationId: conversation._id, userId: req.user.id })
      .sort({ createdAt: 1 })
      .lean();
    return sendSuccess(res, { messages });
  } catch (err) {
    return next(err);
  }
});

router.post('/chat/conversations/:id/messages', async (req, res, next) => {
  try {
    const parsed = chatMessageSchema.parse(req.body);
    const conversation = await Conversation.findOne({ _id: req.params.id, userId: req.user.id });
    if (!conversation) throw new NotFoundError('Conversation not found');

    const recentHistory = await Message.find({ conversationId: conversation._id, userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    recentHistory.reverse();

    const userMsg = await Message.create({
      conversationId: conversation._id,
      userId: req.user.id,
      role: 'user',
      content: parsed.content,
      mode: parsed.mode,
    });

    const result = await orchestrateUserRequest({
      userId: req.user.id,
      userRole: req.user.role,
      conversationId: conversation._id,
      userMessage: parsed.content,
      history: recentHistory,
      mode: parsed.mode,
      model: parsed.model,
    });

    const assistantMsg = await Message.create({
      conversationId: conversation._id,
      userId: req.user.id,
      role: 'assistant',
      content: result.content,
      mode: parsed.mode,
      intent: result.intent,
      structuredCards: result.structuredCards,
      citations: result.citations,
      followUpSuggestions: result.followUpSuggestions,
      toolsUsed: result.toolsUsed,
      modelUsed: result.modelUsed,
    });

    if (conversation.title === 'New Career Chat') {
      conversation.title = parsed.content.slice(0, 60);
    }
    conversation.lastMessageAt = new Date();
    await conversation.save();

    if (parsed.stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.write(`event: progress\ndata: ${JSON.stringify({ progressEvents: result.progressEvents })}\n\n`);
      res.write(
        `event: message\ndata: ${JSON.stringify({
          userMessage: userMsg,
          assistantMessage: assistantMsg,
          workflowId: result.workflowId,
          verdict: result.verdict,
          activatedSkills: result.activatedSkills,
        })}\n\n`
      );
      return res.end();
    }

    return sendSuccess(res, {
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      workflowId: result.workflowId,
      verdict: result.verdict,
      activatedSkills: result.activatedSkills,
      progressEvents: result.progressEvents,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/chat/conversations/:id/stop', async (req, res, next) => {
  try {
    await WorkflowRun.updateMany(
      { conversationId: req.params.id, userId: req.user.id, status: { $in: ['PLANNING', 'RUNNING'] } },
      { $set: { cancelRequested: true, status: 'CANCELLED', completedAt: new Date() } }
    );
    return sendSuccess(res, {}, 'Stop signal recorded');
  } catch (err) {
    return next(err);
  }
});

export default router;

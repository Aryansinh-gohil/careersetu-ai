import express from 'express';
import { applicationDraftSchema, applicationStatusUpdateSchema } from '@careersetu/shared';
import { requireAuth } from '../middleware/auth.middleware.js';
import { Application, ApprovalRequest } from '../models/Application.js';
import { ItJob } from '../models/ItJob.js';
import { UserProfile } from '../models/UserProfile.js';
import { createApplicationDraftForJob } from '../services/applicationDraft.service.js';
import { computeDraftHash, sendApprovedApplication } from '../integrations/gmail/gmailSender.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';

const router = express.Router();
router.use(['/applications', '/approvals'], requireAuth);

// --- APPLICATIONS ---

router.get('/applications', async (req, res, next) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.status) filter.status = String(req.query.status).toUpperCase();
    const applications = await Application.find(filter).sort({ updatedAt: -1 }).lean();
    return sendSuccess(res, { applications });
  } catch (err) {
    return next(err);
  }
});

router.post('/applications/draft', async (req, res, next) => {
  try {
    // Mode A: Auto-generate draft for a verified IT job
    if (req.body?.jobId && !req.body?.body) {
      const [job, profile] = await Promise.all([
        ItJob.findById(req.body.jobId).lean(),
        UserProfile.findOne({ userId: req.user.id }).lean(),
      ]);
      if (!job) throw new NotFoundError('IT job not found');
      const draft = await createApplicationDraftForJob({
        userId: req.user.id,
        job: {
          ...job,
          verifiedRecruitmentEmail: req.body.recipientEmail || job.verifiedRecruitmentEmail,
        },
        profile: profile || {},
        resumeId: req.body.resumeId || null,
      });
      if (!draft) {
        throw new ValidationError(
          'This job does not list a verified recruitment email. Apply via its official application URL or provide a recipient email explicitly.'
        );
      }
      return sendSuccess(res, { application: draft }, 'Application draft prepared for approval', 201);
    }

    // Mode B: Explicit draft creation (verified vacancy or company outreach)
    const parsed = applicationDraftSchema.parse(req.body);
    const draftHash = computeDraftHash({
      recipientEmail: parsed.recipientEmail,
      subject: parsed.subject,
      body: parsed.body,
      resumeId: parsed.resumeId || null,
    });

    const application = await Application.create({
      userId: req.user.id,
      jobId: parsed.jobId || null,
      companyId: parsed.companyId || null,
      companyName: req.body?.companyName || '',
      jobTitle: req.body?.jobTitle || '',
      applicationType: parsed.applicationType,
      recipientEmail: parsed.recipientEmail,
      recipientSource: parsed.recipientSource,
      subject: parsed.subject,
      body: parsed.body,
      draftHash,
      draftVersion: 1,
      resumeId: parsed.resumeId || null,
      notes: parsed.notes,
      status: 'AWAITING_APPROVAL',
      statusHistory: [{ status: 'AWAITING_APPROVAL', note: 'Draft created for approval' }],
    });

    await ApprovalRequest.create({
      userId: req.user.id,
      applicationId: application._id,
      approvedDraftHash: draftHash,
      approvedRecipient: parsed.recipientEmail,
      approvedSubject: parsed.subject,
      approvedResumeId: parsed.resumeId || null,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return sendSuccess(res, { application }, 'Application draft created', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/applications/:id', async (req, res, next) => {
  try {
    const application = await Application.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!application) throw new NotFoundError('Application not found');
    return sendSuccess(res, { application });
  } catch (err) {
    return next(err);
  }
});

router.patch('/applications/:id', async (req, res, next) => {
  try {
    const app = await Application.findOne({ _id: req.params.id, userId: req.user.id });
    if (!app) throw new NotFoundError('Application not found');
    if (app.status === 'SENT' || app.status === 'SENDING') {
      throw new ForbiddenError('Cannot modify an application that is already sent or sending');
    }

    const prevHash = app.draftHash;
    if (req.body.recipientEmail !== undefined) {
      app.recipientEmail = String(req.body.recipientEmail).toLowerCase().trim();
      if (req.body.recipientSource) app.recipientSource = req.body.recipientSource;
    }
    if (req.body.subject !== undefined) app.subject = String(req.body.subject).trim();
    if (req.body.body !== undefined) app.body = String(req.body.body).trim();
    if (req.body.resumeId !== undefined) app.resumeId = req.body.resumeId || null;
    if (req.body.notes !== undefined) app.notes = String(req.body.notes);

    const nextHash = computeDraftHash({
      recipientEmail: app.recipientEmail,
      subject: app.subject,
      body: app.body,
      resumeId: app.resumeId,
    });

    // Security invariant: changing draft invalidates any previous approval
    if (nextHash !== prevHash) {
      app.draftHash = nextHash;
      app.draftVersion = (app.draftVersion || 1) + 1;
      app.status = 'AWAITING_APPROVAL';
      app.statusHistory.push({
        status: 'AWAITING_APPROVAL',
        note: 'Draft modified; previous approval invalidated. Re-approval required.',
      });

      await ApprovalRequest.updateMany(
        { applicationId: app._id, userId: req.user.id, status: { $in: ['PENDING', 'APPROVED'] } },
        { $set: { status: 'INVALIDATED' } }
      );

      await ApprovalRequest.create({
        userId: req.user.id,
        applicationId: app._id,
        approvedDraftHash: nextHash,
        approvedRecipient: app.recipientEmail,
        approvedSubject: app.subject,
        approvedResumeId: app.resumeId || null,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
    }

    await app.save();
    return sendSuccess(res, { application: app }, 'Application updated');
  } catch (err) {
    return next(err);
  }
});

router.post('/applications/:id/approve', async (req, res, next) => {
  try {
    const app = await Application.findOne({ _id: req.params.id, userId: req.user.id });
    if (!app) throw new NotFoundError('Application not found');

    const currentHash = computeDraftHash({
      recipientEmail: app.recipientEmail,
      subject: app.subject,
      body: app.body,
      resumeId: app.resumeId,
    });

    await ApprovalRequest.updateMany(
      { applicationId: app._id, userId: req.user.id, status: 'PENDING' },
      { $set: { status: 'INVALIDATED' } }
    );

    const approval = await ApprovalRequest.create({
      userId: req.user.id,
      applicationId: app._id,
      approvedDraftHash: currentHash,
      approvedRecipient: app.recipientEmail,
      approvedSubject: app.subject,
      approvedResumeId: app.resumeId || null,
      status: 'APPROVED',
      reviewedAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    app.draftHash = currentHash;
    app.status = 'APPROVED';
    app.statusHistory.push({ status: 'APPROVED', note: 'Approved by user for sending' });
    await app.save();

    return sendSuccess(res, { application: app, approval }, 'Application approved');
  } catch (err) {
    return next(err);
  }
});

router.post('/applications/:id/send', async (req, res, next) => {
  try {
    const sent = await sendApprovedApplication({
      userId: req.user.id,
      applicationId: req.params.id,
    });
    return sendSuccess(res, { application: sent }, 'Application email sent via Gmail');
  } catch (err) {
    return next(err);
  }
});

router.patch('/applications/:id/status', async (req, res, next) => {
  try {
    const parsed = applicationStatusUpdateSchema.parse(req.body);
    const app = await Application.findOne({ _id: req.params.id, userId: req.user.id });
    if (!app) throw new NotFoundError('Application not found');

    app.status = parsed.status;
    if (parsed.followUpDate !== undefined) app.followUpDate = parsed.followUpDate ? new Date(parsed.followUpDate) : null;
    if (parsed.interviewDate !== undefined) app.interviewDate = parsed.interviewDate ? new Date(parsed.interviewDate) : null;
    app.statusHistory.push({ status: parsed.status, note: parsed.note || 'Updated by user' });
    await app.save();

    return sendSuccess(res, { application: app }, 'Application status updated');
  } catch (err) {
    return next(err);
  }
});

router.delete('/applications/:id', async (req, res, next) => {
  try {
    const app = await Application.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!app) throw new NotFoundError('Application not found');
    await ApprovalRequest.deleteMany({ applicationId: app._id, userId: req.user.id });
    return sendSuccess(res, {}, 'Application deleted');
  } catch (err) {
    return next(err);
  }
});

// --- APPROVALS ---

router.get('/approvals', async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status).toUpperCase() : 'PENDING';
    const approvals = await ApprovalRequest.find({ userId: req.user.id, status })
      .populate('applicationId')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, { approvals });
  } catch (err) {
    return next(err);
  }
});

router.get('/approvals/:id', async (req, res, next) => {
  try {
    const approval = await ApprovalRequest.findOne({ _id: req.params.id, userId: req.user.id })
      .populate('applicationId')
      .lean();
    if (!approval) throw new NotFoundError('Approval request not found');
    return sendSuccess(res, { approval });
  } catch (err) {
    return next(err);
  }
});

router.post('/approvals/:id/approve', async (req, res, next) => {
  try {
    const approval = await ApprovalRequest.findOne({ _id: req.params.id, userId: req.user.id });
    if (!approval) throw new NotFoundError('Approval request not found');
    if (approval.status !== 'PENDING') {
      throw new ValidationError(`Approval request is already ${approval.status}`);
    }

    const app = await Application.findOne({ _id: approval.applicationId, userId: req.user.id });
    if (!app) throw new NotFoundError('Associated application not found');

    const currentHash = computeDraftHash({
      recipientEmail: app.recipientEmail,
      subject: app.subject,
      body: app.body,
      resumeId: app.resumeId,
    });

    if (currentHash !== approval.approvedDraftHash) {
      approval.status = 'INVALIDATED';
      await approval.save();
      throw new ValidationError('Draft changed since approval request was created.');
    }

    approval.status = 'APPROVED';
    approval.reviewedAt = new Date();
    approval.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await approval.save();

    app.status = 'APPROVED';
    app.statusHistory.push({ status: 'APPROVED', note: 'Approved via Approval Center' });
    await app.save();

    return sendSuccess(res, { approval, application: app }, 'Application approved');
  } catch (err) {
    return next(err);
  }
});

router.post('/approvals/:id/reject', async (req, res, next) => {
  try {
    const approval = await ApprovalRequest.findOne({ _id: req.params.id, userId: req.user.id });
    if (!approval) throw new NotFoundError('Approval request not found');

    approval.status = 'REJECTED';
    approval.reviewedAt = new Date();
    await approval.save();

    await Application.findOneAndUpdate(
      { _id: approval.applicationId, userId: req.user.id },
      {
        $set: { status: 'WITHDRAWN' },
        $push: { statusHistory: { status: 'WITHDRAWN', note: 'Rejected in Approval Center' } },
      }
    );

    return sendSuccess(res, { approval }, 'Application draft rejected');
  } catch (err) {
    return next(err);
  }
});

export default router;

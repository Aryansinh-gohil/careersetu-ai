import axios from 'axios';
import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import { Application, ApprovalRequest } from '../../models/Application.js';
import { Resume } from '../../models/Resume.js';
import { AuditLog } from '../../models/AuditLog.js';
import { getValidGmailAccessToken } from '../google/googleOAuth.service.js';
import { env } from '../../config/environment.js';
import { sha256 } from '../../utils/crypto.js';
import { getIstDateKey } from '../../utils/dateEngine.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../utils/errors.js';

export function computeDraftHash({ recipientEmail, subject, body, resumeId }) {
  return sha256(
    JSON.stringify({
      recipientEmail: String(recipientEmail || '').toLowerCase().trim(),
      subject: String(subject || '').trim(),
      body: String(body || '').trim(),
      resumeId: resumeId ? String(resumeId) : null,
    })
  );
}

export async function buildRawMimeMessage({ from, to, subject, text, attachments = [] }) {
  const mail = new MailComposer({
    from,
    to,
    subject,
    text,
    attachments,
  });
  const messageBuffer = await mail.compile().build();
  return messageBuffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function sendApprovedApplication({
  userId,
  applicationId,
  gmailTransport = null,
}) {
  if (!env.GMAIL_ENABLED && !gmailTransport) {
    throw new ValidationError('Gmail sending is currently disabled (GMAIL_ENABLED=false).');
  }

  const app = await Application.findOne({ _id: applicationId, userId });
  if (!app) {
    throw new ValidationError('Application not found');
  }

  if (app.status !== 'APPROVED') {
    throw new ForbiddenError(
      'Application must be explicitly approved in its current version before sending.'
    );
  }

  const currentHash = computeDraftHash({
    recipientEmail: app.recipientEmail,
    subject: app.subject,
    body: app.body,
    resumeId: app.resumeId,
  });

  const approval = await ApprovalRequest.findOne({
    userId,
    applicationId: app._id,
    status: 'APPROVED',
    approvedDraftHash: currentHash,
    expiresAt: { $gt: new Date() },
  }).sort({ reviewedAt: -1 });

  if (!approval) {
    throw new ForbiddenError(
      'No valid unexpired approval matches the current recipient, subject, body, and resume. Please re-approve.'
    );
  }

  // Enforce daily sending limit per user
  const todayKey = getIstDateKey();
  const startOfIstDay = new Date(`${todayKey}T00:00:00.000+05:30`);
  const sentToday = await Application.countDocuments({
    userId,
    status: 'SENT',
    sentAt: { $gte: startOfIstDay },
  });
  if (sentToday >= env.MAX_APPLICATION_EMAILS_PER_DAY) {
    throw new ForbiddenError(
      `Daily sending limit of ${env.MAX_APPLICATION_EMAILS_PER_DAY} application emails reached.`
    );
  }

  // Per-recipient duplicate prevention (24h window for non-followup)
  if (app.applicationType !== 'FOLLOW_UP') {
    const recentSameRecipient = await Application.findOne({
      userId,
      recipientEmail: app.recipientEmail,
      _id: { $ne: app._id },
      status: 'SENT',
      sentAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });
    if (recentSameRecipient) {
      throw new ConflictError(
        `You already sent an application email to ${app.recipientEmail} in the last 24 hours.`
      );
    }
  }

  // Atomic idempotent lock: transition APPROVED -> SENDING
  const idempotencyKey = `send-${app._id}-${currentHash.slice(0, 16)}`;
  const lockedApp = await Application.findOneAndUpdate(
    { _id: app._id, userId, status: 'APPROVED' },
    {
      $set: { status: 'SENDING', idempotencyKey },
      $push: { statusHistory: { status: 'SENDING', note: 'Claimed idempotent send operation' } },
    },
    { new: true }
  );

  if (!lockedApp) {
    throw new ConflictError('Application send operation is already in progress or completed.');
  }

  try {
    let accessToken = null;
    let senderEmail = 'me';
    if (!gmailTransport) {
      const authResult = await getValidGmailAccessToken(userId);
      accessToken = authResult.accessToken;
      senderEmail = authResult.connection.email || 'me';
    }

    const attachments = [];
    if (lockedApp.resumeId) {
      const resume = await Resume.findOne({ _id: lockedApp.resumeId, userId })
        .select('+fileBufferBase64')
        .lean();
      if (resume?.fileBufferBase64) {
        attachments.push({
          filename: resume.fileName || 'resume.pdf',
          content: Buffer.from(resume.fileBufferBase64, 'base64'),
          contentType: resume.mimeType || 'application/pdf',
        });
      }
    }

    const raw = await buildRawMimeMessage({
      from: senderEmail,
      to: lockedApp.recipientEmail,
      subject: lockedApp.subject,
      text: lockedApp.body,
      attachments,
    });

    let providerResponse;
    if (gmailTransport) {
      providerResponse = await gmailTransport({ raw, to: lockedApp.recipientEmail, subject: lockedApp.subject });
    } else {
      const res = await axios.post(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        { raw },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        }
      );
      providerResponse = res.data;
    }

    lockedApp.status = 'SENT';
    lockedApp.gmailMessageId = providerResponse.id || null;
    lockedApp.gmailThreadId = providerResponse.threadId || null;
    lockedApp.sentAt = new Date();
    lockedApp.followUpDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    lockedApp.statusHistory.push({
      status: 'SENT',
      note: `Sent via Gmail API (Message ID: ${providerResponse.id || 'recorded'})`,
    });
    await lockedApp.save();

    approval.status = 'EXECUTED';
    await approval.save();

    await AuditLog.create({
      userId,
      action: 'APPLICATION_EMAIL_SENT',
      resourceType: 'Application',
      resourceId: String(lockedApp._id),
      outcome: 'SUCCESS',
      metadata: {
        recipientEmail: lockedApp.recipientEmail,
        gmailMessageId: lockedApp.gmailMessageId,
      },
    });

    return lockedApp;
  } catch (err) {
    // Handle ambiguous network/timeout failures conservatively
    const isAmbiguous = err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT' || !err.response;
    const nextStatus = isAmbiguous ? 'SEND_STATUS_UNKNOWN' : 'SEND_FAILED';
    lockedApp.status = nextStatus;
    lockedApp.lastSendError = err.message;
    lockedApp.statusHistory.push({
      status: nextStatus,
      note: `Send error: ${err.message}`,
    });
    await lockedApp.save();

    await AuditLog.create({
      userId,
      action: 'APPLICATION_EMAIL_SEND_FAILED',
      resourceType: 'Application',
      resourceId: String(lockedApp._id),
      outcome: 'FAILED',
      metadata: { error: err.message, status: nextStatus },
    });

    throw err;
  }
}

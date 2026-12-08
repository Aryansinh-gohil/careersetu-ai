import { ApprovalRequest } from '../../models/Application.js';
import { computeDraftHash } from '../../integrations/gmail/gmailSender.service.js';

export async function verifyApplicationApproval({ userId, application }) {
  if (!application || String(application.userId) !== String(userId)) {
    return { valid: false, reason: 'Application ownership mismatch' };
  }
  if (application.status !== 'APPROVED') {
    return { valid: false, reason: 'Application is not in APPROVED status' };
  }

  const currentHash = computeDraftHash({
    recipientEmail: application.recipientEmail,
    subject: application.subject,
    body: application.body,
    resumeId: application.resumeId,
  });

  const approval = await ApprovalRequest.findOne({
    userId,
    applicationId: application._id,
    status: 'APPROVED',
    approvedDraftHash: currentHash,
    expiresAt: { $gt: new Date() },
  }).sort({ reviewedAt: -1 });

  if (!approval) {
    return {
      valid: false,
      reason:
        'Approval does not match the current recipient, subject, body, or attachment, or has expired.',
    };
  }

  return { valid: true, approval, currentHash };
}

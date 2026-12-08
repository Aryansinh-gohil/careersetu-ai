import { z } from 'zod';
import { ItJob } from '../../models/ItJob.js';
import { Application, ApprovalRequest } from '../../models/Application.js';
import { OAuthConnection } from '../../models/OAuthConnection.js';
import { UserProfile } from '../../models/UserProfile.js';
import { createApplicationDraftForJob } from '../../services/applicationDraft.service.js';
import { computeDraftHash } from '../../integrations/gmail/gmailSender.service.js';

export const gmailTools = [
  {
    name: 'prepareApplicationDraft',
    description: 'Prepare an application email draft saved in AWAITING_APPROVAL status (never sends email).',
    riskLevel: 'INTERNAL_WRITE',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['applications:write'],
    timeoutMs: 10000,
    parameters: {
      type: 'OBJECT',
      properties: {
        jobId: { type: 'STRING' },
        recipientEmail: { type: 'STRING' },
        subject: { type: 'STRING' },
        body: { type: 'STRING' },
      },
      required: ['jobId'],
    },
    inputSchema: z.object({
      jobId: z.string().min(12),
      recipientEmail: z.string().email().optional(),
      subject: z.string().min(3).optional(),
      body: z.string().min(20).optional(),
    }),
    handler: async (ctx, args) => {
      const [job, profile] = await Promise.all([
        ItJob.findById(args.jobId).lean(),
        UserProfile.findOne({ userId: ctx.userId }).lean(),
      ]);
      if (!job) return { error: 'IT job not found' };

      if (!args.subject || !args.body) {
        const draft = await createApplicationDraftForJob({
          userId: ctx.userId,
          job: {
            ...job,
            verifiedRecruitmentEmail: args.recipientEmail || job.verifiedRecruitmentEmail,
          },
          profile: profile || {},
        });
        if (!draft) {
          return {
            error: 'No verified recruitment email on this job; apply via official portal URL.',
            officialApplicationUrl: job.officialApplicationUrl,
          };
        }
        return {
          _id: String(draft._id),
          cardType: 'APPLICATION_DRAFT',
          companyName: draft.companyName,
          jobTitle: draft.jobTitle,
          recipientEmail: draft.recipientEmail,
          subject: draft.subject,
          status: draft.status,
          requiresUserApproval: true,
        };
      }

      const recipient = args.recipientEmail || job.verifiedRecruitmentEmail;
      if (!recipient) {
        return {
          error: 'No verified recruitment email on this job; apply via official portal URL.',
          officialApplicationUrl: job.officialApplicationUrl,
        };
      }

      const draftHash = computeDraftHash({
        recipientEmail: recipient,
        subject: args.subject,
        body: args.body,
        resumeId: null,
      });

      const app = await Application.create({
        userId: ctx.userId,
        jobId: job._id,
        companyId: job.companyId || null,
        companyName: job.companyName,
        jobTitle: job.title,
        applicationType: 'VERIFIED_VACANCY',
        recipientEmail: recipient,
        recipientSource: job.verifiedRecruitmentEmail ? 'VERIFIED_JOB_POSTING' : 'USER_PROVIDED',
        subject: args.subject,
        body: args.body,
        draftHash,
        status: 'AWAITING_APPROVAL',
        statusHistory: [{ status: 'AWAITING_APPROVAL', note: 'Prepared via AI agent for user approval' }],
      });

      await ApprovalRequest.create({
        userId: ctx.userId,
        applicationId: app._id,
        approvedDraftHash: draftHash,
        approvedRecipient: recipient,
        approvedSubject: args.subject,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      return {
        _id: String(app._id),
        cardType: 'APPLICATION_DRAFT',
        companyName: app.companyName,
        jobTitle: app.jobTitle,
        recipientEmail: app.recipientEmail,
        subject: app.subject,
        status: app.status,
        requiresUserApproval: true,
      };
    },
  },
  {
    name: 'generateCoverLetter',
    description: 'Draft a concise cover letter grounded only in confirmed profile facts and job description.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['profile:read', 'jobs:read'],
    timeoutMs: 8000,
    parameters: {
      type: 'OBJECT',
      properties: { jobId: { type: 'STRING' } },
      required: ['jobId'],
    },
    inputSchema: z.object({ jobId: z.string().min(12) }),
    handler: async (ctx, args) => {
      const [job, profile] = await Promise.all([
        ItJob.findById(args.jobId).lean(),
        UserProfile.findOne({ userId: ctx.userId }).lean(),
      ]);
      if (!job) return { error: 'Job not found' };
      const name = profile?.fullName || 'Candidate';
      const skills = [
        ...(profile?.technical?.languages || []),
        ...(profile?.technical?.frameworks || []),
      ].slice(0, 6);
      return {
        jobTitle: job.title,
        companyName: job.companyName,
        coverLetter: `Dear Hiring Team at ${job.companyName},\n\nI am writing to apply for the ${job.title} role. With confirmed skills in ${skills.join(', ') || 'software development'} and ${profile?.technical?.experienceYears ?? 0} years of experience, I am eager to contribute to your engineering team.\n\nSincerely,\n${name}`,
      };
    },
  },
  {
    name: 'getApplicationHistory',
    description: 'Get the authenticated user application drafts, pending approvals, and sent applications.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['applications:read'],
    timeoutMs: 4000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      const apps = await Application.find({ userId: ctx.userId }).sort({ updatedAt: -1 }).limit(10).lean();
      return apps.map((a) => ({
        _id: String(a._id),
        companyName: a.companyName,
        jobTitle: a.jobTitle,
        status: a.status,
        recipientEmail: a.recipientEmail,
        sentAt: a.sentAt,
      }));
    },
  },
  {
    name: 'getGmailConnectionStatus',
    description: 'Check whether the user has connected Gmail OAuth for sending approved drafts.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['applications:read'],
    timeoutMs: 3000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      const conn = await OAuthConnection.findOne({ userId: ctx.userId, provider: 'gmail' }).lean();
      return {
        connected: Boolean(conn && conn.status === 'CONNECTED'),
        status: conn?.status || 'DISCONNECTED',
        email: conn?.email || null,
      };
    },
  },
];

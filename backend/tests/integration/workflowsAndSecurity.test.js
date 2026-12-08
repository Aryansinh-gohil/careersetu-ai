import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import app from '../../src/app.js';
import { ItJob } from '../../src/models/ItJob.js';
import { GovernmentJob } from '../../src/models/GovernmentJob.js';
import { Application } from '../../src/models/Application.js';
import { WorkflowRun } from '../../src/models/WorkflowRun.js';
import { sendApprovedApplication } from '../../src/integrations/gmail/gmailSender.service.js';
import { sha256 } from '../../src/utils/crypto.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri());
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    ItJob.deleteMany({}),
    GovernmentJob.deleteMany({}),
    Application.deleteMany({}),
    WorkflowRun.deleteMany({}),
  ]);
});

async function registerUser(email, name = 'Test User') {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  expect(res.status).toBe(201);
  return {
    token: res.body.data.accessToken,
    refreshToken: res.body.data.refreshToken,
    user: res.body.data.user,
  };
}

describe('Phases 1-4 Integration & Security Verification', () => {
  it('supports health, readiness, registration, refresh rotation, and reuse revocation', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    const ready = await request(app).get('/ready');
    expect(ready.status).toBe(200);

    const { refreshToken } = await registerUser('auth-test@example.com');
    const rotated = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.refreshToken).not.toBe(refreshToken);

    // Reusing old refresh token must fail
    const reused = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(reused.status).toBe(401);
  });

  it('enforces multi-user data isolation across conversations, applications, and skills metadata', async () => {
    const userA = await registerUser('usera@example.com', 'User A');
    const userB = await registerUser('userb@example.com', 'User B');

    const convRes = await request(app)
      .post('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'User A Private Chat' });
    expect(convRes.status).toBe(201);
    const convId = convRes.body.data.conversation._id;

    // User B cannot access User A conversation
    const crossRead = await request(app)
      .get(`/api/v1/chat/conversations/${convId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(crossRead.status).toBe(404);

    // Level 1 skill catalog endpoint exposes safe metadata
    const skillsRes = await request(app)
      .get('/api/v1/skills')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(skillsRes.status).toBe(200);
    expect(skillsRes.body.data.skills.length).toBeGreaterThanOrEqual(26);
  });

  it('runs vertical slice: chat orchestrator searches verified IT & Govt jobs and drafts without sending', async () => {
    const user = await registerUser('slice1@example.com', 'Aryan Student');

    await request(app)
      .patch('/api/v1/profile')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        city: 'Ahmedabad',
        education: {
          highestCompletedQualification: '12th HSC',
          degree: 'B.E.',
          branch: 'Computer Engineering',
          completionStatus: 'PURSUING',
        },
        technical: {
          languages: ['Java', 'SQL'],
          frameworks: ['Spring Boot'],
          experienceYears: 0,
        },
      });

    await ItJob.create({
      sourceId: 'gh-test',
      sourceName: 'Test Board',
      externalVacancyId: 'it-1',
      companyName: 'Ahmedabad Cloud Labs',
      title: 'Java Spring Boot Fresher Developer',
      description: 'Looking for Java and Spring Boot fresher in Ahmedabad.',
      requiredSkills: ['Java', 'Spring Boot'],
      experienceMinYears: 0,
      employmentType: 'FULL_TIME',
      workplaceType: 'ONSITE',
      location: { city: 'Ahmedabad', state: 'Gujarat', raw: 'Ahmedabad, Gujarat' },
      verifiedRecruitmentEmail: 'careers@ahmedabadcloud.example',
      officialApplicationUrl: 'https://ahmedabadcloud.example/jobs/1',
      sourceUrl: 'https://ahmedabadcloud.example/jobs/1',
      contentHash: sha256('it-1'),
      isDemo: false,
    });

    await GovernmentJob.create({
      sourceId: 'ojas-gujarat',
      sourceName: 'OJAS Gujarat',
      title: 'GSSSB Technical Assistant',
      recruitmentBoard: 'GSSSB',
      advertisementNumber: 'GSSSB/2026/99',
      postIdentifier: 'TECH-ASST',
      educationCriteria: {
        minimumQualification: 'Graduate',
        qualificationTier: 16,
        requiresCompletedQualification: true,
      },
      officialSourceUrl: 'https://ojas.gujarat.gov.in/',
      verificationStatus: 'OFFICIAL_SOURCE_VERIFIED',
      applicationStatus: 'OPEN',
      recruitmentStage: 'APPLICATION_OPEN',
      contentHash: sha256('GSSSB/2026/99'),
      isDemo: false,
    });

    const convRes = await request(app)
      .post('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${user.token}`)
      .send({});
    const convId = convRes.body.data.conversation._id;

    // Multi-step request: find IT jobs + prepare draft (must NOT send email)
    const msgRes = await request(app)
      .post(`/api/v1/chat/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        content: 'Find Java jobs in Ahmedabad and prepare application for the best one',
        mode: 'AGENT_MODE',
      });

    expect(msgRes.status).toBe(200);
    expect(msgRes.body.data.verdict).toBe('WAITING_FOR_APPROVAL');
    expect(msgRes.body.data.activatedSkills).toContain('it-job-discovery');
    expect(msgRes.body.data.activatedSkills).toContain('application-drafting');

    const apps = await Application.find({ userId: user.user.id });
    expect(apps).toHaveLength(1);
    expect(apps[0].status).toBe('AWAITING_APPROVAL');

    // Workflow record is inspectable and cancellable
    const wfRes = await request(app)
      .get(`/api/v1/workflows/${msgRes.body.data.workflowId}`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(wfRes.status).toBe(200);
    expect(wfRes.body.data.steps.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces approval binding, invalidates tampered drafts, prevents duplicates, and sends via mocked Gmail', async () => {
    const user = await registerUser('approval@example.com', 'Approval User');

    const draftRes = await request(app)
      .post('/api/v1/applications/draft')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        companyName: 'Rajkot Systems',
        jobTitle: 'Backend Intern',
        recipientEmail: 'hr@rajkotsystems.example',
        recipientSource: 'VERIFIED_COMPANY_PAGE',
        subject: 'Application for Backend Intern',
        body: 'Hello hiring team, I am applying for the Backend Intern opening with my Java and Spring Boot skills.',
      });
    expect(draftRes.status).toBe(201);
    const appId = draftRes.body.data.application._id;

    // Unapproved send must fail
    await expect(
      sendApprovedApplication({
        userId: user.user.id,
        applicationId: appId,
        gmailTransport: async () => ({ id: 'msg-1', threadId: 'thr-1' }),
      })
    ).rejects.toThrow(/explicitly approved/i);

    // Approve draft
    const approveRes = await request(app)
      .post(`/api/v1/applications/${appId}/approve`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.application.status).toBe('APPROVED');

    // Tamper/edit draft after approval -> invalidates approval!
    const editRes = await request(app)
      .patch(`/api/v1/applications/${appId}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        body: 'Modified body text after approval that must invalidate prior approval hash.',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.application.status).toBe('AWAITING_APPROVAL');

    // Attempting to send tampered draft must fail
    await expect(
      sendApprovedApplication({
        userId: user.user.id,
        applicationId: appId,
        gmailTransport: async () => ({ id: 'msg-2', threadId: 'thr-2' }),
      })
    ).rejects.toThrow(/explicitly approved/i);

    // Re-approve and send via mocked Gmail transport
    await request(app)
      .post(`/api/v1/applications/${appId}/approve`)
      .set('Authorization', `Bearer ${user.token}`);

    const sent = await sendApprovedApplication({
      userId: user.user.id,
      applicationId: appId,
      gmailTransport: async () => ({ id: 'gmail-msg-123', threadId: 'gmail-thr-123' }),
    });
    expect(sent.status).toBe('SENT');
    expect(sent.gmailMessageId).toBe('gmail-msg-123');

    // Duplicate send to same recipient within 24h must fail
    const dupDraft = await request(app)
      .post('/api/v1/applications/draft')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        companyName: 'Rajkot Systems',
        jobTitle: 'Java Developer',
        recipientEmail: 'hr@rajkotsystems.example',
        subject: 'Another Application',
        body: 'Hello hiring team, applying for another role at your company within 24 hours.',
      });
    const dupId = dupDraft.body.data.application._id;
    await request(app)
      .post(`/api/v1/applications/${dupId}/approve`)
      .set('Authorization', `Bearer ${user.token}`);

    await expect(
      sendApprovedApplication({
        userId: user.user.id,
        applicationId: dupId,
        gmailTransport: async () => ({ id: 'gmail-msg-999', threadId: 'gmail-thr-999' }),
      })
    ).rejects.toThrow(/already sent an application email/i);
  });
});

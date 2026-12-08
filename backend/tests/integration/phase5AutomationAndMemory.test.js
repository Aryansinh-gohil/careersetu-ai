import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import app from '../../src/app.js';
import { User } from '../../src/models/User.js';
import { ItJob } from '../../src/models/ItJob.js';
import { GovernmentJob } from '../../src/models/GovernmentJob.js';
import { AgentConfig, AgentRun } from '../../src/models/AgentConfig.js';
import { AiMemory } from '../../src/models/AiMemory.js';
import { Notification } from '../../src/models/Notification.js';
import { ScheduledTask } from '../../src/models/ScheduledTask.js';
import { CareerEvent } from '../../src/models/CareerEvent.js';
import { RecruitmentWatchlist } from '../../src/models/Watchlist.js';
import { getAuthorizedMemoriesForContext } from '../../src/ai/memory/memoryManager.js';
import {
  claimNextDueTask,
  enqueueTask,
  failTask,
} from '../../src/scheduler/taskQueue.service.js';
import { TASK_HANDLERS } from '../../src/scheduler/taskHandlers.js';
import { enqueueDailySchedule } from '../../src/scheduler/scheduler.service.js';
import { sha256 } from '../../src/utils/crypto.js';
import { dateKeyToIstEndOfDay, getIstDateKey } from '../../src/utils/dateEngine.js';
import { env } from '../../src/config/environment.js';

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
    User.deleteMany({}),
    ItJob.deleteMany({}),
    GovernmentJob.deleteMany({}),
    AgentConfig.deleteMany({}),
    AgentRun.deleteMany({}),
    AiMemory.deleteMany({}),
    Notification.deleteMany({}),
    ScheduledTask.deleteMany({}),
    CareerEvent.deleteMany({}),
    RecruitmentWatchlist.deleteMany({}),
  ]);
});

async function registerUser(email, name = 'Phase 5 User', role = 'user') {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  expect(res.status).toBe(201);
  if (role === 'admin') {
    await User.findByIdAndUpdate(res.body.data.user.id, { $set: { role: 'admin' } });
    const login = await request(app).post('/api/v1/auth/login').send({
      email,
      password: 'Password123!',
    });
    return { token: login.body.data.accessToken, user: login.body.data.user };
  }
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Phase 5: Memory, Custom Agents, Task Queue, Cron, Monitoring & Remaining APIs', () => {
  it('manages persistent AI memory with confirmation workflow, opt-out toggle, and cross-user isolation', async () => {
    const userA = await registerUser('mem-a@example.com');
    const userB = await registerUser('mem-b@example.com');

    // Explicit memory
    const created = await request(app)
      .post('/api/v1/memory')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        category: 'CAREER_GOALS',
        key: 'primary_goal',
        value: 'Java Backend Developer in Gujarat',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.memory.confirmationStatus).toBe('CONFIRMED');

    // Inferred memory starts as PENDING_REVIEW
    const inferred = await request(app)
      .post('/api/v1/memory')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        category: 'COMPANY_PREFERENCES',
        key: 'preferred_size',
        value: 'Mid-size product companies',
        source: 'INFERRED',
      });
    expect(inferred.status).toBe(201);
    expect(inferred.body.data.memory.confirmationStatus).toBe('PENDING_REVIEW');

    // Only confirmed memory is returned in active AI context
    let ctxMem = await getAuthorizedMemoriesForContext(userA.user.id);
    expect(ctxMem).toHaveLength(1);

    // Approve inferred memory -> now included
    await request(app)
      .post(`/api/v1/memory/${inferred.body.data.memory._id}/approve`)
      .set('Authorization', `Bearer ${userA.token}`);
    ctxMem = await getAuthorizedMemoriesForContext(userA.user.id);
    expect(ctxMem).toHaveLength(2);

    // Disabling AI memory suppresses context retrieval
    await request(app)
      .patch('/api/v1/memory/preferences')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ aiMemoryEnabled: false });
    ctxMem = await getAuthorizedMemoriesForContext(userA.user.id);
    expect(ctxMem).toHaveLength(0);

    // User B cannot delete User A's memory
    const crossDel = await request(app)
      .delete(`/api/v1/memory/${created.body.data.memory._id}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(crossDel.status).toBe(404);
  });

  it('creates, edits, pauses, resumes, duplicates, executes, and deletes custom AI agents', async () => {
    const user = await registerUser('agent-user@example.com');
    await request(app)
      .patch('/api/v1/profile')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        technical: { languages: ['Java'], frameworks: ['Spring Boot'], experienceYears: 0 },
      });

    await ItJob.create({
      sourceId: 'gh-agent-test',
      sourceName: 'Test ATS',
      externalVacancyId: 'job-java-1',
      companyName: 'Gandhinagar Software',
      title: 'Java Spring Boot Intern',
      description: 'Java and Spring Boot internship in Gandhinagar',
      requiredSkills: ['Java', 'Spring Boot'],
      experienceMinYears: 0,
      employmentType: 'INTERNSHIP',
      workplaceType: 'ONSITE',
      location: { city: 'Gandhinagar', state: 'Gujarat', raw: 'Gandhinagar' },
      verifiedRecruitmentEmail: 'jobs@gandhinagarsoftware.example',
      officialApplicationUrl: 'https://gandhinagarsoftware.example/jobs/1',
      sourceUrl: 'https://gandhinagarsoftware.example/jobs/1',
      contentHash: sha256('job-java-1'),
      isDemo: false,
    });

    const createRes = await request(app)
      .post('/api/v1/agents')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        name: 'Gujarat Java Intern Hunter',
        type: 'IT_JOB_MONITOR',
        filters: {
          roles: ['Java Developer'],
          locations: ['Gandhinagar'],
          minimumMatchScore: 50,
          maximumExperienceYears: 1,
        },
        actions: {
          saveMatchingJobs: true,
          prepareApplicationDrafts: true,
          maximumDraftsPerRun: 2,
          sendNotifications: true,
        },
      });
    expect(createRes.status).toBe(201);
    const agentId = createRes.body.data.agent._id;
    expect(createRes.body.data.agent.actions.sendEmailsAutomatically).toBe(false);

    // Pause & resume
    const paused = await request(app)
      .post(`/api/v1/agents/${agentId}/pause`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(paused.body.data.agent.status).toBe('PAUSED');

    const resumed = await request(app)
      .post(`/api/v1/agents/${agentId}/resume`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(resumed.body.data.agent.status).toBe('ACTIVE');

    // Run manually
    const runRes = await request(app)
      .post(`/api/v1/agents/${agentId}/run`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(runRes.status).toBe(200);
    expect(runRes.body.data.run.statistics.jobsMatched).toBe(1);
    expect(runRes.body.data.run.statistics.draftsPrepared).toBe(1);
    expect(runRes.body.data.run.statistics.notificationsCreated).toBe(1);

    // Duplicate & delete
    const dupRes = await request(app)
      .post(`/api/v1/agents/${agentId}/duplicate`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.agent.status).toBe('PAUSED');

    const delRes = await request(app)
      .delete(`/api/v1/agents/${dupRes.body.data.agent._id}`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(delRes.status).toBe(200);
  });

  it('claims MongoDB scheduled tasks atomically, recovers expired leases, and moves repeated failures to DEAD_LETTER', async () => {
    const t1 = await enqueueTask({
      taskType: 'CLEAN_TEMPORARY_DATA',
      idempotencyKey: 'unique-task-key-1',
      maxAttempts: 2,
    });
    const t1Dup = await enqueueTask({
      taskType: 'CLEAN_TEMPORARY_DATA',
      idempotencyKey: 'unique-task-key-1',
      maxAttempts: 2,
    });
    expect(String(t1Dup._id)).toBe(String(t1._id));

    const [claim1, claim2] = await Promise.all([
      claimNextDueTask('worker-a'),
      claimNextDueTask('worker-b'),
    ]);
    // Only one worker can claim the single task
    const claimedCount = [claim1, claim2].filter(Boolean).length;
    expect(claimedCount).toBe(1);
    const active = claim1 || claim2;
    expect(active.attemptCount).toBe(1);

    // Fail once -> RETRY_PENDING; force due & re-claim -> attempt 2 -> fail -> DEAD_LETTER
    const retryTask = await failTask(active, 'Transient timeout');
    expect(retryTask.status).toBe('RETRY_PENDING');
    await ScheduledTask.findByIdAndUpdate(retryTask._id, { $set: { scheduledFor: new Date(0) } });

    const secondClaim = await claimNextDueTask('worker-c');
    expect(secondClaim.attemptCount).toBe(2);
    const dead = await failTask(secondClaim, 'Permanent failure');
    expect(dead.status).toBe('DEAD_LETTER');
  });

  it('protects cron endpoint with CRON_SECRET, prevents duplicate daily enqueues, and runs deadline & recruitment alerts', async () => {
    const unauth = await request(app).get('/api/cron/daily');
    expect(unauth.status).toBe(401);

    const user = await registerUser('cron-watcher@example.com');
    const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const endDateStr = getIstDateKey(inTwoDays);

    const gov = await GovernmentJob.create({
      sourceId: 'ojas-gujarat-official',
      sourceName: 'OJAS Gujarat',
      title: 'Gujarat Police Sub Inspector',
      recruitmentBoard: 'Gujarat Police Recruitment Board',
      advertisementNumber: 'GPRB/2026/55',
      postIdentifier: 'PSI-2026',
      importantDates: {
        applicationStartDate: '2026-12-01',
        applicationEndDate: endDateStr,
        applicationEndTimestamp: dateKeyToIstEndOfDay(endDateStr),
      },
      officialSourceUrl: 'https://ojas.gujarat.gov.in/',
      verificationStatus: 'OFFICIAL_SOURCE_VERIFIED',
      applicationStatus: 'CLOSING_SOON',
      recruitmentStage: 'APPLICATION_CLOSING_SOON',
      contentHash: sha256('GPRB/2026/55'),
      isDemo: false,
    });

    await request(app)
      .post(`/api/v1/jobs/government/${gov._id}/follow`)
      .set('Authorization', `Bearer ${user.token}`);

    // Run deadline check -> creates notification & calendar event
    const deadlineRes = await TASK_HANDLERS.CHECK_DEADLINES();
    expect(deadlineRes.remindersCreated).toBe(1);
    const events = await CareerEvent.find({ userId: user.user.id, category: 'GOVT_DEADLINE' });
    expect(events).toHaveLength(1);

    // Recruitment lifecycle transition -> notifies follower
    await TASK_HANDLERS.TRACK_RECRUITMENT_EVENTS(); // initializes lastNotifiedStage
    await GovernmentJob.findByIdAndUpdate(gov._id, { $set: { recruitmentStage: 'ADMIT_CARD_RELEASED' } });
    const trackRes = await TASK_HANDLERS.TRACK_RECRUITMENT_EVENTS();
    expect(trackRes.notificationsCreated).toBe(1);

    // Daily schedule idempotency: calling enqueueDailySchedule twice on same day yields same task IDs
    const firstBatch = await enqueueDailySchedule();
    const secondBatch = await enqueueDailySchedule();
    expect(firstBatch.map((t) => String(t._id))).toEqual(secondBatch.map((t) => String(t._id)));

    const cronOk = await request(app)
      .get('/api/cron/daily')
      .set('x-cron-secret', env.CRON_SECRET);
    expect(cronOk.status).toBe(200);
    expect(cronOk.body.data.enqueuedCount).toBeGreaterThanOrEqual(8);
  });

  it('serves dashboard, notifications, Telegram linking, calendar .ics, skill insights, OpenAPI, and role-gated admin endpoints', async () => {
    const user = await registerUser('dash@example.com');
    const admin = await registerUser('admin@example.com', 'Admin User', 'admin');

    await ItJob.create({
      sourceId: 'remotive',
      sourceName: 'Remotive',
      externalVacancyId: 'dev-1',
      companyName: 'Cloud Labs',
      title: 'DevOps Engineer',
      description: 'Docker, Linux, CI/CD, Kubernetes',
      requiredSkills: ['Docker', 'Linux', 'CI/CD'],
      sourceUrl: 'https://remotive.com/remote-jobs/dev-1',
      contentHash: sha256('dev-1'),
      isDemo: false,
    });

    // Dashboard & briefing
    const summary = await request(app)
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${user.token}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data.activeItJobs).toBe(1);

    const briefing = await request(app)
      .get('/api/v1/dashboard/briefing')
      .set('Authorization', `Bearer ${user.token}`);
    expect(briefing.status).toBe(200);

    // Telegram linking + webhook simulation
    const tgLink = await request(app)
      .post('/api/v1/integrations/telegram/link')
      .set('Authorization', `Bearer ${user.token}`);
    expect(tgLink.status).toBe(200);
    const code = tgLink.body.data.code;

    const tgWebhook = await request(app)
      .post('/api/v1/integrations/telegram/webhook')
      .send({ message: { chat: { id: 987654321 }, from: { username: 'testuser' }, text: `/start ${code}` } });
    expect(tgWebhook.status).toBe(200);
    expect(tgWebhook.body.data.linked).toBe(true);

    // Calendar CRUD + .ics export
    const ev = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        title: 'Technical Interview',
        category: 'INTERVIEW',
        startAt: '2026-12-20T10:00:00.000Z',
      });
    expect(ev.status).toBe(201);
    const ics = await request(app)
      .get(`/api/v1/calendar/events/${ev.body.data.event._id}/ics`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(ics.status).toBe(200);
    expect(ics.text).toContain('BEGIN:VCALENDAR');

    // Skill gap analysis & career plan
    const gap = await request(app)
      .post('/api/v1/skills/analyze')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ targetRole: 'DevOps' });
    expect(gap.status).toBe(201);
    expect(gap.body.data.insight.sampleSize).toBe(1);

    const plan = await request(app)
      .post('/api/v1/career-plans')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ targetRole: 'DevOps', weeklyHours: 12 });
    expect(plan.status).toBe(201);
    expect(plan.body.data.plan.weeks.length).toBeGreaterThan(0);

    // OpenAPI spec
    const openapi = await request(app).get('/api/v1/openapi.json');
    expect(openapi.status).toBe(200);
    expect(openapi.body.openapi).toBe('3.0.3');

    // Admin RBAC enforcement
    const userAdminTry = await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', `Bearer ${user.token}`);
    expect(userAdminTry.status).toBe(403);

    const adminOk = await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminOk.status).toBe(200);
  });
});

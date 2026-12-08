import { z } from 'zod';
import { GovernmentJob } from '../../models/GovernmentJob.js';
import { CareerEvent } from '../../models/CareerEvent.js';

export const calendarTools = [
  {
    name: 'getUpcomingDeadlines',
    description: 'Retrieve upcoming government recruitment deadlines and user calendar events.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 4000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      const now = new Date();
      const [govJobs, calendarEvents] = await Promise.all([
        GovernmentJob.find({
          isDemo: false,
          'importantDates.applicationEndTimestamp': { $gte: now },
        })
          .sort({ 'importantDates.applicationEndTimestamp': 1 })
          .limit(5)
          .lean(),
        CareerEvent.find({ userId: ctx.userId, startAt: { $gte: now }, completed: false })
          .sort({ startAt: 1 })
          .limit(5)
          .lean(),
      ]);
      return { govJobs, calendarEvents };
    },
  },
];

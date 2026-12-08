import { z } from 'zod';
import { Notification } from '../../models/Notification.js';

export const notificationTools = [
  {
    name: 'getNotificationSummary',
    description: 'Get recent unread notifications for the authenticated user.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['notifications:read'],
    timeoutMs: 3000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      return Notification.find({ userId: ctx.userId, readAt: null })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();
    },
  },
];

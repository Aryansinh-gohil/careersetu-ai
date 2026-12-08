import { z } from 'zod';
import { getAuthorizedMemoriesForContext, upsertUserMemory } from '../memory/memoryManager.js';

export const memoryTools = [
  {
    name: 'getRelevantMemories',
    description: 'Retrieve confirmed non-sensitive personal career memories for the user.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['memory:read'],
    timeoutMs: 3000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      return getAuthorizedMemoriesForContext(ctx.userId, 15);
    },
  },
  {
    name: 'prepareMemoryUpdate',
    description: 'Propose an inferred career preference memory for user review (PENDING_REVIEW).',
    riskLevel: 'INTERNAL_WRITE',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['memory:write'],
    timeoutMs: 3000,
    parameters: {
      type: 'OBJECT',
      properties: {
        category: { type: 'STRING' },
        key: { type: 'STRING' },
        value: { type: 'STRING' },
        reason: { type: 'STRING' },
      },
      required: ['category', 'key', 'value'],
    },
    inputSchema: z.object({
      category: z.enum([
        'CAREER_GOALS',
        'TECHNICAL_SKILLS',
        'EMPLOYMENT_PREFERENCES',
        'COMPANY_PREFERENCES',
        'GOVERNMENT_INTERESTS',
        'COMMUNICATION_PREFERENCES',
        'LEARNING_GOALS',
      ]),
      key: z.string().trim().min(1).max(100),
      value: z.string().trim().min(1).max(400),
      reason: z.string().trim().max(250).optional().default('Suggested from conversation'),
    }),
    handler: async (ctx, args) => {
      return upsertUserMemory({
        userId: ctx.userId,
        category: args.category,
        key: args.key,
        value: args.value,
        source: 'INFERRED',
        confirmationStatus: 'PENDING_REVIEW',
        reason: args.reason,
      });
    },
  },
];

import { z } from 'zod';
import { AgentConfig } from '../../models/AgentConfig.js';
import { computeNextRunAt } from '../../scheduler/scheduleUtils.js';

export const agentTools = [
  {
    name: 'prepareAgentConfiguration',
    description: 'Create a recurring personal AI monitoring agent configuration (never sends emails automatically).',
    riskLevel: 'INTERNAL_WRITE',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['agents:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        type: { type: 'STRING' },
        roles: { type: 'ARRAY', items: { type: 'STRING' } },
        locations: { type: 'ARRAY', items: { type: 'STRING' } },
        minimumMatchScore: { type: 'INTEGER' },
        maximumExperienceYears: { type: 'NUMBER' },
        prepareApplicationDrafts: { type: 'BOOLEAN' },
      },
      required: ['name', 'type'],
    },
    inputSchema: z.object({
      name: z.string().trim().min(2).max(100),
      type: z
        .enum([
          'IT_JOB_MONITOR',
          'GOVERNMENT_VACANCY_MONITOR',
          'COMPANY_HIRING_RADAR',
          'RECRUITMENT_LIFECYCLE_TRACKER',
          'DEADLINE_REMINDER',
          'DAILY_CAREER_BRIEFING',
        ])
        .default('IT_JOB_MONITOR'),
      roles: z.array(z.string()).optional().default([]),
      locations: z.array(z.string()).optional().default([]),
      minimumMatchScore: z.number().min(0).max(100).optional().default(70),
      maximumExperienceYears: z.number().min(0).max(30).optional().nullable(),
      prepareApplicationDrafts: z.boolean().optional().default(false),
    }),
    handler: async (ctx, args) => {
      const agent = await AgentConfig.create({
        userId: ctx.userId,
        name: args.name,
        type: args.type,
        status: 'ACTIVE',
        enabled: true,
        schedule: {
          frequency: 'DAILY',
          preferredTime: '08:00',
          timezone: 'Asia/Kolkata',
          nextRunAt: computeNextRunAt('DAILY'),
        },
        filters: {
          roles: args.roles,
          locations: args.locations,
          minimumMatchScore: args.minimumMatchScore,
          maximumExperienceYears: args.maximumExperienceYears ?? null,
        },
        actions: {
          saveMatchingJobs: true,
          prepareApplicationDrafts: args.prepareApplicationDrafts,
          maximumDraftsPerRun: 3,
          sendNotifications: true,
          sendEmailsAutomatically: false,
        },
      });
      return {
        _id: String(agent._id),
        cardType: 'AGENT_CONFIG',
        name: agent.name,
        type: agent.type,
        status: agent.status,
        filters: agent.filters,
        schedule: agent.schedule,
      };
    },
  },
  {
    name: 'getAgentStatus',
    description: 'List configured recurring personal AI agents for the authenticated user.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['agents:read'],
    timeoutMs: 3000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      const agents = await AgentConfig.find({ userId: ctx.userId }).sort({ createdAt: -1 }).lean();
      return agents.map((a) => ({
        _id: String(a._id),
        cardType: 'AGENT_CONFIG',
        name: a.name,
        type: a.type,
        status: a.status,
        schedule: a.schedule,
        filters: a.filters,
      }));
    },
  },
];

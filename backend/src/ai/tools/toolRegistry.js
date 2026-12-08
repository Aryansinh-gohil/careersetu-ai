import { jobTools } from './job.tools.js';
import { governmentTools } from './government.tools.js';
import { companyTools } from './company.tools.js';
import { profileTools } from './profile.tools.js';
import { gmailTools } from './gmail.tools.js';
import { memoryTools } from './memory.tools.js';
import { researchTools } from './research.tools.js';
import { calendarTools } from './calendar.tools.js';
import { notificationTools } from './notification.tools.js';
import { agentTools } from './agent.tools.js';

export const ALL_TOOLS = [
  ...jobTools,
  ...governmentTools,
  ...companyTools,
  ...profileTools,
  ...gmailTools,
  ...memoryTools,
  ...researchTools,
  ...calendarTools,
  ...notificationTools,
  ...agentTools,
];

export const TOOL_REGISTRY = new Map(ALL_TOOLS.map((t) => [t.name, t]));

export function getToolDefinition(toolName) {
  return TOOL_REGISTRY.get(toolName) || null;
}

export function getGeminiToolDeclarations(allowedToolNames = null) {
  const tools = allowedToolNames
    ? ALL_TOOLS.filter((t) => allowedToolNames.includes(t.name))
    : ALL_TOOLS.filter((t) => t.riskLevel !== 'EXTERNAL_WRITE');

  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: t.parameters,
  }));
}

export function getPublicToolCatalog() {
  return ALL_TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    riskLevel: t.riskLevel,
    requiresApproval: t.requiresApproval,
    requiredPermissions: t.requiredPermissions,
  }));
}

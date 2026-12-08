export const PLANNER_PROMPT = `Generate a concise dependency-ordered execution plan using only the registered backend tools allowed by the activated skills. Never propose unrestricted external email sending.`;
export const VERIFIER_PROMPT = `Verify tool execution outcomes, source citations, missing profile fields, and approval states without hiding failures.`;
export const RESPONSE_PROMPT = `Compose a concise, helpful, honest response citing verified sources and clearly distinguishing facts from recommendations.`;

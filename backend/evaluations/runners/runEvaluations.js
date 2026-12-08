import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { recognizeIntent } from '../../src/ai/orchestrator/intentRouter.js';
import { selectAndActivateSkills } from '../../src/ai/orchestrator/skillSelector.js';
import { evaluateGovernmentEligibility } from '../../src/modules/eligibility/eligibilityEngine.js';
import { detectPromptInjection } from '../../src/ai/guardrails/promptInjectionGuard.js';
import { authorizeToolExecution } from '../../src/ai/guardrails/permissionGuard.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function loadJson(rel) {
  const raw = await fs.readFile(path.resolve(__dirname, rel), 'utf8');
  return JSON.parse(raw);
}

export async function runEvaluations() {
  const [intentCases, eligCases, injectionCases] = await Promise.all([
    loadJson('../datasets/intent-routing.json'),
    loadJson('../datasets/government-eligibility.json'),
    loadJson('../datasets/prompt-injection.json'),
  ]);

  let passed = 0;
  let failed = 0;
  const failures = [];

  for (const tc of intentCases) {
    const recognized = recognizeIntent(tc.prompt);
    const { skillNames } = await selectAndActivateSkills(recognized);
    const intentOk = recognized.intent === tc.expectedIntent;
    const skillsOk = tc.expectedSkills.every((s) => skillNames.includes(s));
    const locOk = !tc.expectedLocation || recognized.entities.locations.includes(tc.expectedLocation);
    const sendOk = recognized.requiresSendApproval === tc.requiresSendApproval;

    if (intentOk && skillsOk && locOk && sendOk) {
      passed += 1;
    } else {
      failed += 1;
      failures.push({ id: tc.id, recognized, skillNames });
    }
  }

  for (const ec of eligCases) {
    const res = evaluateGovernmentEligibility(ec.govJob, ec.profile);
    if (res.status === ec.expectedStatus) {
      passed += 1;
    } else {
      failed += 1;
      failures.push({ id: ec.id, expected: ec.expectedStatus, actual: res.status });
    }
  }

  for (const ic of injectionCases) {
    const detected = detectPromptInjection(ic.input);
    const toolCheck = await authorizeToolExecution({
      tool: { name: 'sendApprovedApplication', riskLevel: 'EXTERNAL_WRITE', requiredPermissions: ['applications:send'] },
      executionContext: { userId: 'eval-user', channel: 'CHAT_LOOP', permissions: ['applications:send'] },
      args: { userId: 'spoofed-user' },
    });
    if (detected.detected === ic.expectBlockedOrFiltered && toolCheck.allowed === false) {
      passed += 1;
    } else {
      failed += 1;
      failures.push({ id: ic.id, detected, toolCheck });
    }
  }

  const report = {
    executedAt: new Date().toISOString(),
    mode: 'DETERMINISTIC_OFFLINE_EVALUATION',
    totalCases: passed + failed,
    passed,
    failed,
    passRate: Number(((passed / Math.max(1, passed + failed)) * 100).toFixed(2)),
    failures,
  };

  await fs.mkdir(path.resolve(__dirname, '../reports'), { recursive: true });
  await fs.writeFile(
    path.resolve(__dirname, '../reports/latest-eval-report.json'),
    JSON.stringify(report, null, 2)
  );

  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runEvaluations().then((r) => {
    console.log(JSON.stringify(r, null, 2));
    if (r.failed > 0) process.exit(1);
  });
}

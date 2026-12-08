import { ItJob } from '../models/ItJob.js';
import { UserProfile } from '../models/UserProfile.js';
import { CareerPlan, SkillInsight } from '../models/CareerPlan.js';
import { normalizeSkillList } from '@careersetu/shared';

export async function analyzeSkillGapsForRole({ userId, targetRole }) {
  const rx = new RegExp(targetRole.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [jobs, profile] = await Promise.all([
    ItJob.find({ isDemo: false, $or: [{ title: rx }, { description: rx }] })
      .limit(100)
      .lean(),
    UserProfile.findOne({ userId }).lean(),
  ]);

  const userSkills = new Set(
    normalizeSkillList([
      ...(profile?.technical?.languages || []),
      ...(profile?.technical?.frameworks || []),
      ...(profile?.technical?.databases || []),
      ...(profile?.technical?.cloud || []),
      ...(profile?.technical?.devops || []),
      ...(profile?.technical?.tools || []),
    ]).map((s) => s.toLowerCase())
  );

  const counts = new Map();
  for (const job of jobs) {
    const jobSkills = normalizeSkillList(job.requiredSkills || []);
    for (const skill of jobSkills) {
      counts.set(skill, (counts.get(skill) || 0) + 1);
    }
  }

  const sampleSize = jobs.length;
  const skills = Array.from(counts.entries())
    .map(([skill, jobsRequiring]) => {
      const percentage = sampleSize > 0 ? Math.round((jobsRequiring / sampleSize) * 100) : 0;
      const userHasSkill = userSkills.has(skill.toLowerCase());
      const priority =
        !userHasSkill && percentage >= 50 ? 'HIGH' : !userHasSkill && percentage >= 25 ? 'MEDIUM' : 'LOW';
      return {
        skill,
        jobsRequiring,
        percentage,
        userHasSkill,
        priority,
      };
    })
    .sort((a, b) => b.jobsRequiring - a.jobsRequiring)
    .slice(0, 15);

  return SkillInsight.create({
    userId,
    targetRole,
    sampleSize,
    sourceCoverage:
      sampleSize > 0
        ? `Analyzed ${sampleSize} verified IT job posting(s) matching "${targetRole}".`
        : `No verified job postings currently match "${targetRole}" in database.`,
    analyzedAt: new Date(),
    skills,
  });
}

export async function generateCareerPlanForUser({ userId, targetRole, weeklyHours = 10 }) {
  const insight = await analyzeSkillGapsForRole({ userId, targetRole });
  const missing = insight.skills.filter((s) => !s.userHasSkill).map((s) => s.skill);

  const fallbackTopics =
    missing.length > 0
      ? missing.slice(0, 6)
      : ['Core Fundamentals', 'Project Architecture', 'Testing & CI/CD', 'System Design & Interview Practice'];

  const weeks = fallbackTopics.map((topic, idx) => ({
    weekNumber: idx + 1,
    title: `Week ${idx + 1}: ${topic}`,
    topics: [`Core concepts of ${topic}`, `Build hands-on mini project or exercise using ${topic}`],
    completed: false,
  }));

  return CareerPlan.create({
    userId,
    targetRole,
    weeklyHours,
    weeks,
    sourceNotes: insight.sourceCoverage,
  });
}

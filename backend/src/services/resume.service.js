import { Resume } from '../models/Resume.js';
import { extractPdfTextFromBuffer, extractSkillsFromText } from '../scrapers/base.adapter.js';
import { generateWithGemini } from '../ai/gemini.client.js';
import { wrapUntrustedContent } from '../ai/prompts/systemInstruction.js';
import { sha256 } from '../utils/crypto.js';
import { env } from '../config/environment.js';
import { normalizeSkillList } from '@careersetu/shared';

export function redactPiiFromResumeText(text = '') {
  return String(text)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/(\+91[\s-]?)?[6-9]\d{9}/g, '[REDACTED_PHONE]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[REDACTED_ID]');
}

export function parseResumeSectionsDeterministically(text = '') {
  const lower = text.toLowerCase();
  const skills = extractSkillsFromText(text);

  const missingSections = [];
  if (!lower.includes('education') && !lower.includes('b.e') && !lower.includes('b.tech') && !lower.includes('university')) {
    missingSections.push('Education');
  }
  if (!lower.includes('project')) {
    missingSections.push('Projects');
  }
  if (!lower.includes('skill')) {
    missingSections.push('Technical Skills');
  }
  if (!lower.includes('github') && !lower.includes('portfolio')) {
    missingSections.push('GitHub / Portfolio Link');
  }

  return {
    skills,
    education: lower.includes('b.e') || lower.includes('b.tech') ? ['Engineering Degree detected'] : [],
    projects: lower.includes('project') ? ['Project section detected'] : [],
    experience: lower.includes('intern') || lower.includes('experience') ? ['Experience/Internship mentioned'] : [],
    certifications: lower.includes('certif') ? ['Certifications mentioned'] : [],
    missingSections,
  };
}

export async function createResumeFromUpload({ userId, file, title, category }) {
  const extracted = await extractPdfTextFromBuffer(file.buffer);
  const redactedText = redactPiiFromResumeText(extracted.text);
  const parsedData = parseResumeSectionsDeterministically(redactedText);
  const contentHash = sha256(file.buffer);

  const existingCount = await Resume.countDocuments({ userId });

  return Resume.create({
    userId,
    title: title || file.originalname.replace(/\.pdf$/i, ''),
    category: category || 'General Software Engineer Resume',
    fileName: file.originalname,
    mimeType: file.mimetype,
    fileSizeBytes: file.size,
    fileBufferBase64: file.size <= 2 * 1024 * 1024 ? file.buffer.toString('base64') : null,
    storageProvider: 'mongodb_bounded',
    extractedText: extracted.text.slice(0, 20000),
    redactedText: redactedText.slice(0, 20000),
    parsedData,
    contentHash,
    isDefault: existingCount === 0,
  });
}

export async function analyzeResumeRecord(resume, userId) {
  const suggestions = [];
  if (resume.parsedData?.missingSections?.length > 0) {
    suggestions.push(`Consider adding missing sections: ${resume.parsedData.missingSections.join(', ')}`);
  }
  if ((resume.parsedData?.skills || []).length < 5) {
    suggestions.push('List concrete technical skills (languages, frameworks, databases, DevOps tools) clearly.');
  }

  let summary = `Detected ${resume.parsedData?.skills?.length || 0} technical skill(s).`;

  if (env.capabilities.geminiConfigured && resume.redactedText) {
    const ai = await generateWithGemini({
      userId,
      taskType: 'RESUME_ANALYSIS',
      model: env.GEMINI_FAST_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Analyze this redacted resume and provide 3 concise, honest improvement suggestions (do NOT fabricate experience or skills):\n${wrapUntrustedContent('redacted_resume', resume.redactedText.slice(0, 4000))}`,
            },
          ],
        },
      ],
      cacheTtlSeconds: 3600,
    });
    if (ai.available && ai.text) {
      summary = ai.text.trim();
    }
  }

  resume.analysis = {
    summary,
    suggestions,
    analyzedAt: new Date(),
  };
  await resume.save();
  return resume;
}

export function compareResumeToJob(resume, job) {
  const resumeSkills = normalizeSkillList(resume.parsedData?.skills || []);
  const resumeLower = new Set(resumeSkills.map((s) => s.toLowerCase()));
  const reqSkills = normalizeSkillList(job.requiredSkills || []);

  const relevantSkills = reqSkills.filter((s) => resumeLower.has(s.toLowerCase()));
  const missingSkills = reqSkills.filter((s) => !resumeLower.has(s.toLowerCase()));
  const alignmentRatio = reqSkills.length > 0 ? Math.round((relevantSkills.length / reqSkills.length) * 100) : 50;

  return {
    alignmentScore: alignmentRatio,
    relevantSkills,
    missingSkills,
    suggestedKeywords: missingSkills.slice(0, 5),
    missingEvidence:
      missingSkills.length > 0
        ? [`No project or skill evidence found in resume for: ${missingSkills.join(', ')}`]
        : [],
    note: 'Alignment score compares explicitly detected resume skills against job requirements and is not a guaranteed ATS outcome.',
  };
}

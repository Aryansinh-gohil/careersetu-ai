import * as cheerio from 'cheerio';
import { BaseSourceAdapter, extractSkillsFromText, safeHttpGet } from '../base.adapter.js';
import { sha256 } from '../../utils/crypto.js';

export class RemotiveAdapter extends BaseSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.parserVersion = 'remotive-1.0.0';
  }

  async fetchListings() {
    const category = this.sourceConfig?.config?.category || 'software-dev';
    const limit = this.sourceConfig?.config?.limit || 25;
    const url = `https://remotive.com/api/remote-jobs?category=${encodeURIComponent(category)}&limit=${limit}`;
    const res = await safeHttpGet(url, { responseType: 'json' });
    return res.data?.jobs || [];
  }

  async normalize(rawJob) {
    const $ = cheerio.load(rawJob.description || '');
    const plainDescription = $.text().replace(/\s+/g, ' ').trim();
    const skills = extractSkillsFromText(
      `${rawJob.title} ${(rawJob.tags || []).join(' ')} ${plainDescription}`
    );

    const jobTypeRaw = String(rawJob.job_type || '').toLowerCase();
    const employmentType = jobTypeRaw.includes('intern')
      ? 'INTERNSHIP'
      : jobTypeRaw.includes('contract')
        ? 'CONTRACT'
        : jobTypeRaw.includes('part')
          ? 'PART_TIME'
          : 'FULL_TIME';

    const normalized = {
      sourceId: this.sourceConfig.sourceId,
      sourceName: 'Remotive',
      sourceType: 'PUBLIC_FEED',
      externalVacancyId: String(rawJob.id),
      companyName: rawJob.company_name || 'Unknown Company',
      title: rawJob.title,
      description: plainDescription.slice(0, 8000),
      requiredSkills: skills,
      preferredSkills: [],
      experienceMinYears: null,
      experienceMaxYears: null,
      educationRequirements: [],
      employmentType,
      workplaceType: 'REMOTE',
      location: {
        city: 'Remote',
        state: null,
        country: rawJob.candidate_required_location || 'Worldwide',
        raw: rawJob.candidate_required_location || 'Remote',
      },
      salary: {
        min: null,
        max: null,
        currency: 'USD',
        period: null,
        raw: rawJob.salary || null,
      },
      postedAt: rawJob.publication_date ? new Date(rawJob.publication_date) : null,
      officialApplicationUrl: rawJob.url,
      sourceUrl: rawJob.url,
      verificationStatus: 'THIRD_PARTY_SOURCE',
      availabilityStatus: 'ACTIVE',
      lastVerifiedAt: new Date(),
      sourceEvidence: [
        {
          sourceUrl: rawJob.url,
          attribution: 'Source: Remotive Public Jobs API',
          adapter: this.parserVersion,
          fetchedAt: new Date(),
        },
      ],
    };

    normalized.contentHash = sha256(
      JSON.stringify({
        title: normalized.title,
        companyName: normalized.companyName,
        description: normalized.description.slice(0, 1000),
      })
    );

    return normalized;
  }
}

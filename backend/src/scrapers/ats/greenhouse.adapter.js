import { BaseSourceAdapter, extractLocationInfo, extractSkillsFromText, safeHttpGet } from '../base.adapter.js';
import { sha256 } from '../../utils/crypto.js';
import * as cheerio from 'cheerio';

export class GreenhouseAdapter extends BaseSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.parserVersion = 'greenhouse-1.0.0';
  }

  async fetchListings() {
    const boardToken = this.sourceConfig?.config?.boardToken;
    if (!boardToken) {
      throw new Error('Greenhouse source missing config.boardToken');
    }
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardToken)}/jobs?content=true`;
    const res = await safeHttpGet(url, { responseType: 'json' });
    const jobs = res.data?.jobs || [];
    return jobs.slice(0, 50);
  }

  async normalize(rawJob) {
    const $ = cheerio.load(rawJob.content || '');
    const plainDescription = $.text().replace(/\s+/g, ' ').trim();
    const loc = extractLocationInfo(rawJob.location?.name || '');
    const skills = extractSkillsFromText(`${rawJob.title} ${plainDescription}`);
    const titleLower = (rawJob.title || '').toLowerCase();

    const employmentType = titleLower.includes('intern')
      ? 'INTERNSHIP'
      : titleLower.includes('contract')
        ? 'CONTRACT'
        : 'FULL_TIME';

    const normalized = {
      sourceId: this.sourceConfig.sourceId,
      sourceName: this.sourceConfig.name,
      sourceType: 'PUBLIC_ATS',
      externalVacancyId: String(rawJob.id),
      companyName: this.sourceConfig.config?.companyName || this.sourceConfig.name,
      title: rawJob.title,
      description: plainDescription.slice(0, 8000),
      requiredSkills: skills,
      preferredSkills: [],
      experienceMinYears: titleLower.includes('intern') || titleLower.includes('fresher') ? 0 : null,
      experienceMaxYears: null,
      educationRequirements: [],
      employmentType,
      workplaceType: loc.workplaceType,
      location: {
        city: loc.city,
        state: loc.state,
        country: loc.country,
        raw: loc.raw,
      },
      postedAt: rawJob.updated_at ? new Date(rawJob.updated_at) : null,
      officialApplicationUrl: rawJob.absolute_url,
      sourceUrl: rawJob.absolute_url,
      verificationStatus: 'EMPLOYER_SOURCE_VERIFIED',
      availabilityStatus: 'ACTIVE',
      lastVerifiedAt: new Date(),
      sourceEvidence: [
        {
          sourceUrl: rawJob.absolute_url,
          adapter: this.parserVersion,
          fetchedAt: new Date(),
        },
      ],
    };

    normalized.contentHash = sha256(
      JSON.stringify({
        title: normalized.title,
        description: normalized.description.slice(0, 1000),
        location: normalized.location.raw,
      })
    );

    return normalized;
  }
}

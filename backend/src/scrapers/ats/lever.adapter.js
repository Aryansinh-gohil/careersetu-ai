import { BaseSourceAdapter, extractLocationInfo, extractSkillsFromText, safeHttpGet } from '../base.adapter.js';
import { sha256 } from '../../utils/crypto.js';

export class LeverAdapter extends BaseSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.parserVersion = 'lever-1.0.0';
  }

  async fetchListings() {
    const site = this.sourceConfig?.config?.site;
    if (!site) {
      throw new Error('Lever source missing config.site');
    }
    const url = `https://api.lever.co/v0/postings/${encodeURIComponent(site)}?mode=json`;
    const res = await safeHttpGet(url, { responseType: 'json' });
    const jobs = Array.isArray(res.data) ? res.data : [];
    return jobs.slice(0, 50);
  }

  async normalize(rawJob) {
    const description = [rawJob.descriptionPlain, rawJob.additionalPlain]
      .filter(Boolean)
      .join('\n')
      .trim();
    const loc = extractLocationInfo(rawJob.categories?.location || rawJob.workplaceType || '');
    const skills = extractSkillsFromText(`${rawJob.text} ${description}`);
    const commitment = (rawJob.categories?.commitment || rawJob.text || '').toLowerCase();

    const employmentType = commitment.includes('intern')
      ? 'INTERNSHIP'
      : commitment.includes('contract')
        ? 'CONTRACT'
        : 'FULL_TIME';

    const workplaceType =
      rawJob.workplaceType === 'remote'
        ? 'REMOTE'
        : rawJob.workplaceType === 'hybrid'
          ? 'HYBRID'
          : loc.workplaceType;

    const normalized = {
      sourceId: this.sourceConfig.sourceId,
      sourceName: this.sourceConfig.name,
      sourceType: 'PUBLIC_ATS',
      externalVacancyId: String(rawJob.id),
      companyName: this.sourceConfig.config?.companyName || this.sourceConfig.name,
      title: rawJob.text,
      description: description.slice(0, 8000),
      requiredSkills: skills,
      preferredSkills: [],
      experienceMinYears: commitment.includes('intern') ? 0 : null,
      experienceMaxYears: null,
      educationRequirements: [],
      employmentType,
      workplaceType,
      location: {
        city: loc.city,
        state: loc.state,
        country: loc.country,
        raw: loc.raw,
      },
      postedAt: rawJob.createdAt ? new Date(rawJob.createdAt) : null,
      officialApplicationUrl: rawJob.hostedUrl,
      sourceUrl: rawJob.hostedUrl,
      verificationStatus: 'EMPLOYER_SOURCE_VERIFIED',
      availabilityStatus: 'ACTIVE',
      lastVerifiedAt: new Date(),
      sourceEvidence: [
        {
          sourceUrl: rawJob.hostedUrl,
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

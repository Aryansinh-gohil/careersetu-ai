import * as cheerio from 'cheerio';
import { BaseSourceAdapter, safeHttpGet } from '../base.adapter.js';
import {
  dateKeyToIstEndOfDay,
  deriveGovernmentApplicationStatus,
  normalizeNumerals,
  parseNormalizedDate,
} from '../../utils/dateEngine.js';
import { sha256 } from '../../utils/crypto.js';

export class GpscGujaratAdapter extends BaseSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.parserVersion = 'gpsc-gujarat-1.0.0';
    this.baseUrl = sourceConfig?.baseUrl || 'https://gpsc.gujarat.gov.in';
  }

  async fetchListings() {
    const url = `${this.baseUrl.replace(/\/$/, '')}/Advertisements`;
    const res = await safeHttpGet(url, { responseType: 'text', headers: { Accept: 'text/html' } });
    return this.parseHtmlListings(res.data, this.baseUrl);
  }

  parseHtmlListings(html, baseUrl = this.baseUrl) {
    if (!html || typeof html !== 'string') return [];
    const $ = cheerio.load(html);
    const items = [];

    $('table tr, .advt-item, .advertisement-row').each((_, el) => {
      const text = normalizeNumerals($(el).text()).replace(/\s+/g, ' ').trim();
      if (!text || text.length < 10) return;
      const cells = $(el).find('td');
      const title =
        cells.length >= 2
          ? $(cells[1]).text().replace(/\s+/g, ' ').trim()
          : $(el).find('h3, h4, a').first().text().replace(/\s+/g, ' ').trim();
      if (!title || title.toLowerCase().includes('advertisement')) return;

      const advtMatch = text.match(/\b(\d{1,3}\/\d{4}-\d{2,4})\b/);
      const advtNo = advtMatch
        ? advtMatch[1]
        : cells.length >= 1
          ? normalizeNumerals($(cells[0]).text()).trim()
          : `GPSC-${sha256(title).slice(0, 8)}`;

      const dates = text.match(/\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}-\d{1,2}-\d{1,2}/g) || [];
      const startDate = dates[0] ? parseNormalizedDate(dates[0]) : null;
      const endDate = dates[1] ? parseNormalizedDate(dates[1]) : parseNormalizedDate(dates[0]);

      const firstPdf = $(el).find('a[href*=".pdf"]').first().attr('href');
      const firstLink = $(el).find('a').first().attr('href');

      items.push({
        advertisementNumber: advtNo,
        postIdentifier: advtNo,
        title,
        recruitmentBoard: 'GPSC',
        department: 'Gujarat Public Service Commission',
        startDate,
        endDate,
        officialNotificationUrl: firstPdf ? new URL(firstPdf, baseUrl).toString() : null,
        officialApplicationUrl: 'https://gpsc-ojas.gujarat.gov.in/',
        officialSourceUrl: firstLink && !firstLink.startsWith('javascript:') ? new URL(firstLink, baseUrl).toString() : baseUrl,
        rawText: text.slice(0, 400),
      });
    });

    return items;
  }

  async normalize(raw) {
    const lower = `${raw.title} ${raw.rawText || ''}`.toLowerCase();
    const isCancelled = lower.includes('cancel') || lower.includes('રદ');
    const isExtended = lower.includes('extend') || lower.includes('મુદત');

    let stage = 'NOTIFICATION_PUBLISHED';
    if (isCancelled) stage = 'RECRUITMENT_CANCELLED';
    else if (isExtended) stage = 'APPLICATION_EXTENDED';

    const importantDates = {
      notificationDate: raw.startDate || null,
      applicationStartDate: raw.startDate || null,
      applicationEndDate: raw.endDate || null,
      applicationEndTimestamp: raw.endDate ? dateKeyToIstEndOfDay(raw.endDate) : null,
      feePaymentDeadline: null,
      correctionWindowEnd: null,
      examDate: null,
    };

    const applicationStatus = deriveGovernmentApplicationStatus(importantDates, stage);
    if (stage === 'NOTIFICATION_PUBLISHED') {
      if (applicationStatus === 'OPEN') stage = 'APPLICATION_OPEN';
      else if (applicationStatus === 'CLOSING_SOON') stage = 'APPLICATION_CLOSING_SOON';
      else if (applicationStatus === 'CLOSED') stage = 'APPLICATION_CLOSED';
    }

    const normalized = {
      sourceId: this.sourceConfig.sourceId,
      sourceName: this.sourceConfig.name || 'GPSC Gujarat',
      title: raw.title,
      department: raw.department || 'Gujarat Public Service Commission',
      recruitmentBoard: 'GPSC',
      advertisementNumber: raw.advertisementNumber,
      postIdentifier: raw.postIdentifier,
      category: 'GPSC Recruitment',
      location: { state: 'Gujarat', districts: [] },
      importantDates,
      officialNotificationUrl: raw.officialNotificationUrl || null,
      officialApplicationUrl: raw.officialApplicationUrl || 'https://gpsc-ojas.gujarat.gov.in/',
      officialSourceUrl: raw.officialSourceUrl || this.baseUrl,
      language: /[\u0A80-\u0AFF]/.test(raw.title) ? 'bilingual' : 'en',
      verificationStatus: 'OFFICIAL_SOURCE_VERIFIED',
      applicationStatus,
      recruitmentStage: stage,
      manualVerificationRequired: false,
      lastVerifiedAt: new Date(),
      sourceEvidence: [
        {
          field: 'listing',
          sourceUrl: raw.officialSourceUrl || this.baseUrl,
          excerpt: (raw.rawText || raw.title).slice(0, 300),
          extractionMethod: this.parserVersion,
          confidence: 0.85,
          verifiedAt: new Date(),
        },
      ],
    };

    normalized.contentHash = sha256(
      JSON.stringify({
        title: normalized.title,
        advt: normalized.advertisementNumber,
        endDate: importantDates.applicationEndDate,
        stage: normalized.recruitmentStage,
      })
    );

    return normalized;
  }
}

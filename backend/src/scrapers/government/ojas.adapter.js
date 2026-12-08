import * as cheerio from 'cheerio';
import { BaseSourceAdapter, extractPdfTextFromUrl, safeHttpGet } from '../base.adapter.js';
import {
  dateKeyToIstEndOfDay,
  deriveGovernmentApplicationStatus,
  normalizeNumerals,
  parseNormalizedDate,
} from '../../utils/dateEngine.js';
import { sha256 } from '../../utils/crypto.js';

export class OjasGujaratAdapter extends BaseSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.parserVersion = 'ojas-gujarat-1.0.0';
    this.baseUrl = sourceConfig?.baseUrl || 'https://ojas.gujarat.gov.in';
  }

  async fetchListings() {
    const url = `${this.baseUrl.replace(/\/$/, '')}/AdvtList.aspx?type=lCx6x%2b3fQ%2bA%3d`;
    const res = await safeHttpGet(url, { responseType: 'text', headers: { Accept: 'text/html' } });
    return this.parseHtmlListings(res.data, this.baseUrl);
  }

  parseHtmlListings(html, baseUrl = this.baseUrl) {
    if (!html || typeof html !== 'string') return [];
    const $ = cheerio.load(html);
    const items = [];

    // Support both table-based OJAS listing layout and card/list layouts
    const rows = $('table tr');
    rows.each((_, row) => {
      const cells = $(row).find('td');
      if (cells.length < 3) return;

      const advtNo = normalizeNumerals($(cells[0]).text()).trim();
      const titleText = $(cells[1]).text().replace(/\s+/g, ' ').trim();
      const deptText = cells.length >= 4 ? $(cells[2]).text().replace(/\s+/g, ' ').trim() : '';
      const dateRaw = $(cells[cells.length - 1]).text().replace(/\s+/g, ' ').trim();

      if (!titleText || titleText.toLowerCase().includes('advertisement name')) return;

      const links = $(row).find('a');
      let pdfUrl = null;
      let applyUrl = null;
      links.each((__, a) => {
        const href = $(a).attr('href');
        const linkText = $(a).text().toLowerCase();
        if (!href || href.startsWith('javascript:')) return;
        const absUrl = new URL(href, baseUrl).toString();
        if (href.toLowerCase().includes('.pdf') || linkText.includes('detail') || linkText.includes('notification')) {
          pdfUrl = absUrl;
        } else if (linkText.includes('apply')) {
          applyUrl = absUrl;
        }
      });

      const dateMatches = normalizeNumerals(dateRaw).match(/\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}-\d{1,2}-\d{1,2}/g) || [];
      const startDate = dateMatches[0] ? parseNormalizedDate(dateMatches[0]) : null;
      const endDate = dateMatches[1] ? parseNormalizedDate(dateMatches[1]) : parseNormalizedDate(dateMatches[0]);

      items.push({
        advertisementNumber: advtNo || `OJAS-${sha256(titleText).slice(0, 8)}`,
        postIdentifier: advtNo || titleText.slice(0, 40),
        title: titleText,
        department: deptText || null,
        recruitmentBoard: this.detectBoard(advtNo, deptText, titleText),
        startDate,
        endDate,
        officialNotificationUrl: pdfUrl,
        officialApplicationUrl: applyUrl || baseUrl,
        officialSourceUrl: baseUrl,
        rawText: $(row).text().replace(/\s+/g, ' ').trim(),
      });
    });

    return items;
  }

  detectBoard(advtNo = '', dept = '', title = '') {
    const combined = `${advtNo} ${dept} ${title}`.toUpperCase();
    if (combined.includes('GSSSB')) return 'GSSSB';
    if (combined.includes('GPSSB')) return 'GPSSB';
    if (combined.includes('GPRB') || combined.includes('POLICE') || combined.includes('LRD')) {
      return 'Gujarat Police Recruitment Board';
    }
    if (combined.includes('GPSC')) return 'GPSC';
    return 'OJAS Gujarat';
  }

  async extractDetails(listing) {
    let pdfSummary = null;
    let manualVerificationRequired = false;

    if (listing.officialNotificationUrl) {
      try {
        const pdfResult = await extractPdfTextFromUrl(listing.officialNotificationUrl);
        if (pdfResult.isScannedOrEmpty) {
          manualVerificationRequired = true;
        } else {
          pdfSummary = pdfResult.text.slice(0, 4000);
        }
      } catch {
        manualVerificationRequired = true;
      }
    }

    return {
      ...listing,
      pdfSummary,
      manualVerificationRequired,
    };
  }

  async normalize(raw) {
    const textLower = `${raw.title} ${raw.rawText || ''} ${raw.pdfSummary || ''}`.toLowerCase();
    const isCancelled = textLower.includes('cancelled') || textLower.includes('રદ');
    const isExtended = textLower.includes('extended') || textLower.includes('મુદત વધારો');
    const isCorrigendum = textLower.includes('corrigendum') || textLower.includes('સુધારા');

    let stage = 'NOTIFICATION_PUBLISHED';
    if (isCancelled) stage = 'RECRUITMENT_CANCELLED';
    else if (isExtended) stage = 'APPLICATION_EXTENDED';
    else if (raw.endDate) {
      const appStatus = deriveGovernmentApplicationStatus(
        { applicationStartDate: raw.startDate, applicationEndDate: raw.endDate },
        stage
      );
      if (appStatus === 'OPEN') stage = 'APPLICATION_OPEN';
      else if (appStatus === 'CLOSING_SOON') stage = 'APPLICATION_CLOSING_SOON';
      else if (appStatus === 'CLOSED') stage = 'APPLICATION_CLOSED';
      else if (appStatus === 'UPCOMING') stage = 'APPLICATION_UPCOMING';
    }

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
    const hasGujarati = /[\u0A80-\u0AFF]/.test(`${raw.title} ${raw.rawText || ''}`);

    const normalized = {
      sourceId: this.sourceConfig.sourceId,
      sourceName: this.sourceConfig.name || 'OJAS Gujarat',
      title: raw.title,
      department: raw.department || null,
      recruitmentBoard: raw.recruitmentBoard || 'OJAS Gujarat',
      advertisementNumber: raw.advertisementNumber,
      postIdentifier: raw.postIdentifier,
      category: isCorrigendum ? 'Corrigendum' : 'State Government Recruitment',
      location: { state: 'Gujarat', districts: [] },
      importantDates,
      officialNotificationUrl: raw.officialNotificationUrl || null,
      officialApplicationUrl: raw.officialApplicationUrl || this.baseUrl,
      officialSourceUrl: raw.officialSourceUrl || this.baseUrl,
      language: hasGujarati ? 'bilingual' : 'en',
      verificationStatus: 'OFFICIAL_SOURCE_VERIFIED',
      applicationStatus,
      recruitmentStage: stage,
      manualVerificationRequired: Boolean(raw.manualVerificationRequired),
      lastVerifiedAt: new Date(),
      sourceEvidence: [
        {
          field: 'listing',
          sourceUrl: raw.officialSourceUrl || this.baseUrl,
          excerpt: (raw.rawText || raw.title).slice(0, 300),
          extractionMethod: this.parserVersion,
          confidence: raw.manualVerificationRequired ? 0.5 : 0.9,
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

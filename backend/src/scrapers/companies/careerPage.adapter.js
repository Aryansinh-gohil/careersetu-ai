import * as cheerio from 'cheerio';
import { safeHttpGet } from '../base.adapter.js';
import { sha256 } from '../../utils/crypto.js';

export async function checkCompanyCareerPage(company) {
  if (!company.careerPageUrl) {
    return {
      changed: false,
      hiringStatus: 'HIRING_STATUS_UNKNOWN',
      reason: 'No career page URL configured',
    };
  }

  const headers = {};
  if (company.careerPageEtag) headers['If-None-Match'] = company.careerPageEtag;
  if (company.careerPageLastModified) headers['If-Modified-Since'] = company.careerPageLastModified;

  try {
    const res = await safeHttpGet(company.careerPageUrl, {
      responseType: 'text',
      headers,
    });

    if (res.status === 304) {
      return {
        changed: false,
        hiringStatus: company.hiringStatus || 'NO_ACTIVE_LISTINGS_FOUND',
        lastCheckedAt: new Date(),
      };
    }

    const $ = cheerio.load(res.data || '');
    const mainText = $('body').text().replace(/\s+/g, ' ').trim();
    const contentHash = sha256(mainText.slice(0, 15000));
    const changed = Boolean(company.careerPageContentHash && company.careerPageContentHash !== contentHash);

    const lower = mainText.toLowerCase();
    const hasOpeningsSignal =
      lower.includes('open positions') ||
      lower.includes('apply now') ||
      lower.includes('current openings') ||
      lower.includes('job openings');

    return {
      changed,
      contentHash,
      etag: res.headers.etag || null,
      lastModified: res.headers['last-modified'] || null,
      hiringStatus: hasOpeningsSignal ? 'VERIFIED_HIRING' : 'NO_ACTIVE_LISTINGS_FOUND',
      lastCheckedAt: new Date(),
    };
  } catch (err) {
    return {
      changed: false,
      hiringStatus: 'SOURCE_UNAVAILABLE',
      error: err.message,
      lastCheckedAt: new Date(),
    };
  }
}

import axios from 'axios';
import { createRequire } from 'module';
import { env } from '../config/environment.js';
import { validateExternalUrl } from '../utils/ssrfGuard.js';
import { normalizeSkillList } from '@careersetu/shared';

const require = createRequire(import.meta.url);
// Import internal parser module directly to avoid pdf-parse index.js debug-test side effect
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

const KNOWN_SKILLS = [
  'Java',
  'Spring Boot',
  'Spring',
  'React',
  'Node.js',
  'Express.js',
  'JavaScript',
  'TypeScript',
  'Python',
  'Django',
  'FastAPI',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'Linux',
  'Git',
  'CI/CD',
  'GitHub Actions',
  'Jenkins',
  'Terraform',
  'PostgreSQL',
  'MongoDB',
  'MySQL',
  'Redis',
  'REST API',
  'GraphQL',
  'Tailwind CSS',
  'Next.js',
  'HTML',
  'CSS',
  'SQL',
  'Microservices',
];

export function extractSkillsFromText(text = '') {
  if (!text) return [];
  const lower = String(text).toLowerCase();
  const found = [];
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      found.push(skill);
    }
  }
  return normalizeSkillList(found);
}

export function extractLocationInfo(rawLocation = '') {
  const raw = String(rawLocation || '').trim();
  const lower = raw.toLowerCase();
  const gujaratCities = [
    'Ahmedabad',
    'Gandhinagar',
    'GIFT City',
    'Rajkot',
    'Surat',
    'Vadodara',
    'Bhavnagar',
    'Junagadh',
    'Jamnagar',
    'Anand',
    'Porbandar',
  ];

  let city = null;
  for (const c of gujaratCities) {
    if (lower.includes(c.toLowerCase())) {
      city = c;
      break;
    }
  }
  if (!city && lower.includes('remote')) {
    city = 'Remote';
  } else if (!city && raw) {
    city = raw.split(',')[0].trim();
  }

  let state = null;
  if (
    gujaratCities.some((c) => lower.includes(c.toLowerCase())) ||
    lower.includes('gujarat')
  ) {
    state = 'Gujarat';
  }

  let workplaceType = 'UNKNOWN';
  if (lower.includes('remote')) workplaceType = 'REMOTE';
  else if (lower.includes('hybrid')) workplaceType = 'HYBRID';
  else if (raw) workplaceType = 'ONSITE';

  return {
    city,
    state,
    country: lower.includes('india') || state === 'Gujarat' ? 'India' : 'Global',
    raw,
    workplaceType,
  };
}

export async function safeHttpGet(url, options = {}) {
  const {
    headers = {},
    timeoutMs = env.SCRAPER_TIMEOUT_MS,
    maxBytes = env.MAX_SOURCE_DOWNLOAD_BYTES,
    responseType = 'json',
    skipDnsLookup = false,
  } = options;

  await validateExternalUrl(url, { skipDnsLookup });

  const response = await axios.get(url, {
    timeout: timeoutMs,
    maxContentLength: maxBytes,
    maxBodyLength: maxBytes,
    maxRedirects: 3,
    responseType,
    headers: {
      'User-Agent': 'CareerSetuAI/2.0 (+https://careersetu.ai; polite-career-discovery)',
      ...headers,
    },
    beforeRedirect: (opts) => {
      const protocol = opts.protocol || '';
      const host = opts.hostname || '';
      if (!['http:', 'https:'].includes(protocol) || host === 'localhost' || host === '127.0.0.1') {
        throw new Error('Blocked unsafe redirect target');
      }
    },
  });

  return response;
}

export async function extractPdfTextFromUrl(pdfUrl, options = {}) {
  const response = await safeHttpGet(pdfUrl, {
    ...options,
    responseType: 'arraybuffer',
    headers: { Accept: 'application/pdf' },
  });

  const contentType = String(response.headers['content-type'] || '').toLowerCase();
  const buffer = Buffer.from(response.data);
  if (buffer.length > env.MAX_SOURCE_DOWNLOAD_BYTES) {
    throw new Error('PDF exceeds maximum allowed download size');
  }
  if (!contentType.includes('pdf') && buffer.slice(0, 4).toString() !== '%PDF') {
    throw new Error('Downloaded file is not a valid PDF document');
  }

  const parsed = await pdfParse(buffer);
  const text = (parsed.text || '').trim();
  const isScannedOrEmpty = text.length < 40;
  return {
    text,
    numPages: parsed.numpages || 1,
    isScannedOrEmpty,
  };
}

export async function extractPdfTextFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Invalid PDF buffer');
  }
  if (buffer.slice(0, 4).toString() !== '%PDF') {
    throw new Error('Uploaded file does not have a valid PDF signature');
  }
  const parsed = await pdfParse(buffer);
  return {
    text: (parsed.text || '').trim(),
    numPages: parsed.numpages || 1,
    isScannedOrEmpty: (parsed.text || '').trim().length < 40,
  };
}

export class BaseSourceAdapter {
  constructor(sourceConfig = {}) {
    this.sourceConfig = sourceConfig;
    this.parserVersion = '1.0.0';
  }

  async fetchListings(_context) {
    throw new Error('Not implemented');
  }

  async extractDetails(listing, _context) {
    return listing;
  }

  async normalize(_record) {
    throw new Error('Not implemented');
  }

  async verifyAvailability(_record) {
    return 'ACTIVE';
  }
}

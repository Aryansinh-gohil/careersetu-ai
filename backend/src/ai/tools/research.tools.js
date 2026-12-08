import { z } from 'zod';
import { extractPdfTextFromUrl, safeHttpGet } from '../../scrapers/base.adapter.js';
import { sanitizeExternalDocument } from '../guardrails/promptInjectionGuard.js';
import { env } from '../../config/environment.js';

export const researchTools = [
  {
    name: 'fetchApprovedSource',
    description: 'Safely fetch an external HTTPS career/recruitment page with SSRF validation.',
    riskLevel: 'EXTERNAL_READ',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['research:read'],
    timeoutMs: 12000,
    parameters: {
      type: 'OBJECT',
      properties: { url: { type: 'STRING' } },
      required: ['url'],
    },
    inputSchema: z.object({ url: z.string().url() }),
    handler: async (_ctx, args) => {
      if (!env.ENABLE_LIVE_RESEARCH) {
        return { fetched: false, reason: 'Live external research is disabled (ENABLE_LIVE_RESEARCH=false).' };
      }
      const res = await safeHttpGet(args.url, { responseType: 'text' });
      return {
        url: args.url,
        status: res.status,
        content: sanitizeExternalDocument(String(res.data || '').slice(0, 6000), 'web_page'),
      };
    },
  },
  {
    name: 'extractPDFText',
    description: 'Extract text safely from an official recruitment PDF URL with size and PDF validation.',
    riskLevel: 'EXTERNAL_READ',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['documents:read'],
    timeoutMs: 15000,
    parameters: {
      type: 'OBJECT',
      properties: { pdfUrl: { type: 'STRING' } },
      required: ['pdfUrl'],
    },
    inputSchema: z.object({ pdfUrl: z.string().url() }),
    handler: async (_ctx, args) => {
      if (!env.ENABLE_LIVE_RESEARCH) {
        return { extracted: false, reason: 'Live external PDF fetching disabled (ENABLE_LIVE_RESEARCH=false).' };
      }
      const pdf = await extractPdfTextFromUrl(args.pdfUrl);
      return {
        pdfUrl: args.pdfUrl,
        numPages: pdf.numPages,
        isScannedOrEmpty: pdf.isScannedOrEmpty,
        manualVerificationRequired: pdf.isScannedOrEmpty,
        text: sanitizeExternalDocument(pdf.text.slice(0, 6000), 'official_pdf'),
      };
    },
  },
];

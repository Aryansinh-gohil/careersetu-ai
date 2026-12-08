import { z } from 'zod';
import { Company } from '../../models/Company.js';
import { checkCompanyCareerPage } from '../../scrapers/companies/careerPage.adapter.js';
import { env } from '../../config/environment.js';

export const companyTools = [
  {
    name: 'searchCompanies',
    description: 'Search Gujarat and Indian IT companies in the directory.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['companies:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: {
        city: { type: 'STRING' },
        query: { type: 'STRING' },
      },
    },
    inputSchema: z.object({
      city: z.string().optional(),
      query: z.string().optional(),
    }),
    handler: async (_ctx, args) => {
      const filter = { isDemo: false };
      if (args.city) {
        filter.gujaratLocations = new RegExp(args.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      }
      if (args.query) {
        filter.name = new RegExp(args.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      }
      const companies = await Company.find(filter).limit(8).lean();
      return companies.map((c) => ({
        _id: String(c._id),
        cardType: 'COMPANY',
        name: c.name,
        gujaratLocations: c.gujaratLocations,
        hiringStatus: c.hiringStatus,
        verificationStatus: c.verificationStatus,
        technologies: c.technologies,
        officialWebsite: c.officialWebsite,
        careerPageUrl: c.careerPageUrl,
        publicRecruitmentEmail: c.publicRecruitmentEmail,
      }));
    },
  },
  {
    name: 'getCompanyDetails',
    description: 'Retrieve full stored details for a company.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['companies:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: { companyId: { type: 'STRING' } },
      required: ['companyId'],
    },
    inputSchema: z.object({ companyId: z.string().min(12) }),
    handler: async (_ctx, args) => {
      const c = await Company.findById(args.companyId).lean();
      if (!c) return { error: 'Company not found' };
      return { ...c, _id: String(c._id), cardType: 'COMPANY' };
    },
  },
  {
    name: 'fetchCareerPage',
    description: 'Check a company career page for hiring updates when ENABLE_LIVE_RESEARCH is enabled.',
    riskLevel: 'EXTERNAL_READ',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['companies:read', 'research:read'],
    timeoutMs: 10000,
    parameters: {
      type: 'OBJECT',
      properties: { companyId: { type: 'STRING' } },
      required: ['companyId'],
    },
    inputSchema: z.object({ companyId: z.string().min(12) }),
    handler: async (_ctx, args) => {
      if (!env.ENABLE_LIVE_RESEARCH) {
        return { checked: false, reason: 'Live research disabled (ENABLE_LIVE_RESEARCH=false).' };
      }
      const company = await Company.findById(args.companyId);
      if (!company) return { error: 'Company not found' };
      const res = await checkCompanyCareerPage(company);
      company.lastCheckedAt = res.lastCheckedAt || new Date();
      company.hiringStatus = res.hiringStatus;
      if (res.contentHash) company.careerPageContentHash = res.contentHash;
      await company.save();
      return res;
    },
  },
];

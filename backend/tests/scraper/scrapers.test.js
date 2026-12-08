import { describe, it, expect } from 'vitest';
import { OjasGujaratAdapter } from '../../src/scrapers/government/ojas.adapter.js';
import { GpscGujaratAdapter } from '../../src/scrapers/government/gpsc.adapter.js';
import { GreenhouseAdapter } from '../../src/scrapers/ats/greenhouse.adapter.js';
import { LeverAdapter } from '../../src/scrapers/ats/lever.adapter.js';
import { RemotiveAdapter } from '../../src/scrapers/ats/remotive.adapter.js';
import { extractPdfTextFromBuffer } from '../../src/scrapers/base.adapter.js';

describe('Phase 2: Government & IT Source Adapter Fixtures', () => {
  it('parses OJAS HTML fixture with Gujarati dates and official PDF link', async () => {
    const adapter = new OjasGujaratAdapter({
      sourceId: 'ojas-gujarat',
      name: 'OJAS Gujarat',
      baseUrl: 'https://ojas.gujarat.gov.in',
    });

    const html = `
      <table>
        <tr><th>Advt No</th><th>Advertisement Name</th><th>Department</th><th>Dates</th></tr>
        <tr>
          <td>GSSSB/202627/01</td>
          <td>Junior Clerk & Computer Assistant</td>
          <td>GSSSB</td>
          <td>૦૧/૧૨/૨૦૨૬ to ૩૧/૧૨/૨૦૨૬ <a href="/AdvtDetail.pdf">Notification</a> <a href="/Apply.aspx">Apply</a></td>
        </tr>
      </table>
    `;

    const listings = adapter.parseHtmlListings(html);
    expect(listings).toHaveLength(1);
    expect(listings[0].advertisementNumber).toBe('GSSSB/202627/01');
    expect(listings[0].startDate).toBe('2026-12-01');
    expect(listings[0].endDate).toBe('2026-12-31');
    expect(listings[0].officialNotificationUrl).toBe('https://ojas.gujarat.gov.in/AdvtDetail.pdf');

    const normalized = await adapter.normalize(listings[0]);
    expect(normalized.recruitmentBoard).toBe('GSSSB');
    expect(normalized.verificationStatus).toBe('OFFICIAL_SOURCE_VERIFIED');
  });

  it('detects GPSC cancellation and broken HTML gracefully', async () => {
    const adapter = new GpscGujaratAdapter({
      sourceId: 'gpsc-gujarat',
      name: 'GPSC Gujarat',
      baseUrl: 'https://gpsc.gujarat.gov.in',
    });

    expect(adapter.parseHtmlListings('<div>broken html without rows</div>')).toEqual([]);

    const cancelledHtml = `
      <table>
        <tr><td>12/2026-27</td><td>Assistant Engineer (Civil) - Recruitment Cancelled (રદ) 15-12-2026 <a href="/notice.pdf">PDF</a></td></tr>
      </table>
    `;
    const rows = adapter.parseHtmlListings(cancelledHtml);
    expect(rows).toHaveLength(1);
    const normalized = await adapter.normalize(rows[0]);
    expect(normalized.recruitmentStage).toBe('RECRUITMENT_CANCELLED');
    expect(normalized.applicationStatus).toBe('CANCELLED');
  });

  it('rejects invalid non-PDF buffers cleanly', async () => {
    await expect(extractPdfTextFromBuffer(Buffer.from('not a pdf file'))).rejects.toThrow(
      /valid PDF signature/i
    );
  });

  it('normalizes Greenhouse, Lever, and Remotive JSON fixtures', async () => {
    const gh = new GreenhouseAdapter({
      sourceId: 'gh-demo',
      name: 'Acme Tech',
      config: { boardToken: 'acme', companyName: 'Acme Tech' },
    });
    const ghJob = await gh.normalize({
      id: 101,
      title: 'Java Backend Intern',
      content: '<p>Build REST APIs using Java, Spring Boot, Docker, and PostgreSQL.</p>',
      location: { name: 'Ahmedabad, Gujarat' },
      absolute_url: 'https://boards.greenhouse.io/acme/jobs/101',
      updated_at: '2026-12-01T10:00:00Z',
    });
    expect(ghJob.employmentType).toBe('INTERNSHIP');
    expect(ghJob.location.city).toBe('Ahmedabad');
    expect(ghJob.requiredSkills).toContain('Spring Boot');

    const lever = new LeverAdapter({
      sourceId: 'lever-demo',
      name: 'Lever Corp',
      config: { site: 'levercorp', companyName: 'Lever Corp' },
    });
    const leverJob = await lever.normalize({
      id: 'lv-202',
      text: 'React Frontend Engineer',
      descriptionPlain: 'Build UIs with React and TypeScript.',
      categories: { location: 'Remote', commitment: 'Full-time' },
      workplaceType: 'remote',
      hostedUrl: 'https://jobs.lever.co/levercorp/lv-202',
    });
    expect(leverJob.workplaceType).toBe('REMOTE');
    expect(leverJob.requiredSkills).toContain('React');

    const remotive = new RemotiveAdapter({ sourceId: 'remotive-software-dev', name: 'Remotive' });
    const remJob = await remotive.normalize({
      id: 999,
      title: 'DevOps Engineer',
      company_name: 'CloudCo',
      description: '<p>Kubernetes, Docker, Linux, CI/CD</p>',
      tags: ['Docker', 'Kubernetes'],
      job_type: 'full_time',
      candidate_required_location: 'Worldwide',
      url: 'https://remotive.com/remote-jobs/999',
    });
    expect(remJob.sourceName).toBe('Remotive');
    expect(remJob.verificationStatus).toBe('THIRD_PARTY_SOURCE');
  });
});

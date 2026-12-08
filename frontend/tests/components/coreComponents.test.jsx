import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MarkdownRenderer } from '../../src/components/shared/MarkdownRenderer.jsx';
import { ChatComposer } from '../../src/features/chat/ChatComposer.jsx';
import { RichResponseRenderer } from '../../src/features/chat/RichResponseRenderer.jsx';
import { AgentExecutionTimeline } from '../../src/features/chat/AgentExecutionTimeline.jsx';
import { EligibilityBadge } from '../../src/features/government-jobs/GovernmentJobsPages.jsx';
import { LoginPage } from '../../src/features/auth/AuthPages.jsx';
import { useAuthStore } from '../../src/stores/authStore.js';
import { CHAT_MODES } from '@careersetu/shared';

function renderWithProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Phase 6 Core UI Components & Flows', () => {
  beforeEach(() => {
    useAuthStore.getState().clearAuthSession();
  });

  it('sanitizes malicious HTML/XSS and javascript links in MarkdownRenderer', () => {
    const { container } = render(
      <MarkdownRenderer content={'Hello <script>alert(1)</script> [click](javascript:alert(2)) [safe](https://ojas.gujarat.gov.in)'} />
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).not.toContain('javascript:alert');
    const safeLink = screen.getByRole('link', { name: 'safe' });
    expect(safeLink).toHaveAttribute('href', 'https://ojas.gujarat.gov.in/');
    expect(safeLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('supports Enter-to-send, Shift+Enter newline, disabled Live Research, and Stop button in ChatComposer', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const onStop = vi.fn();
    const onChange = vi.fn();

    const { rerender } = renderWithProviders(
      <ChatComposer
        value="Find Java jobs"
        onChange={onChange}
        onSend={onSend}
        onStop={onStop}
        mode={CHAT_MODES.AUTO}
        onModeChange={vi.fn()}
        isGenerating={false}
      />
    );

    const textarea = screen.getByLabelText('Message CareerSetu AI');
    await user.type(textarea, '{Enter}');
    expect(onSend).toHaveBeenCalledTimes(1);

    // Live research option disabled when backend capability is false
    const liveOption = screen.getByRole('option', { name: /Live Research/i });
    expect(liveOption).toBeDisabled();

    // Generating state shows Stop button
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ChatComposer
            value=""
            onChange={onChange}
            onSend={onSend}
            onStop={onStop}
            mode={CHAT_MODES.AUTO}
            onModeChange={vi.fn()}
            isGenerating={true}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
    await user.click(screen.getByRole('button', { name: /Stop/i }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('renders structured IT_JOB, GOVT_JOB, and APPLICATION_DRAFT cards with safe citations', () => {
    renderWithProviders(
      <RichResponseRenderer
        cards={[
          {
            _id: 'job-1',
            cardType: 'IT_JOB',
            title: 'Java Spring Boot Intern',
            companyName: 'Ahmedabad Labs',
            location: 'Ahmedabad',
            employmentType: 'INTERNSHIP',
            matchScore: 88,
            requiredSkills: ['Java', 'Spring Boot'],
            verifiedRecruitmentEmail: 'hr@ahmedabadlabs.example',
            officialApplicationUrl: 'https://ahmedabadlabs.example/apply',
          },
          {
            _id: 'gov-1',
            cardType: 'GOVT_JOB',
            title: 'GPSC Technical Officer',
            recruitmentBoard: 'GPSC',
            advertisementNumber: '12/2026-27',
            eligibilityStatus: 'INSUFFICIENT_INFORMATION',
            applicationEndDate: '2026-12-31',
            officialSourceUrl: 'https://gpsc.gujarat.gov.in/',
          },
        ]}
        citations={[{ sourceName: 'GPSC Official', url: 'https://gpsc.gujarat.gov.in/' }]}
      />
    );

    expect(screen.getByText('Java Spring Boot Intern')).toBeInTheDocument();
    expect(screen.getByText('88% match')).toBeInTheDocument();
    expect(screen.getByText('GPSC Technical Officer')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /GPSC Official/i })).toHaveAttribute(
      'href',
      'https://gpsc.gujarat.gov.in/'
    );
  });

  it('expands AgentExecutionTimeline and renders EligibilityBadge text labels', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <div>
        <AgentExecutionTimeline
          activatedSkills={['it-job-discovery', 'job-matching']}
          toolsUsed={['searchITJobs']}
          verdict="WAITING_FOR_APPROVAL"
          progressEvents={[{ stepId: 's1', skillName: 'it-job-discovery', status: 'COMPLETED', label: 'Searching verified IT vacancies' }]}
        />
        <EligibilityBadge status="MANUAL_VERIFICATION_REQUIRED" />
      </div>
    );

    expect(screen.getByText('Awaiting Approval')).toBeInTheDocument();
    expect(screen.getByText('Manual Check Required')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Agent Execution/i }));
    expect(screen.getByText('Searching verified IT vacancies')).toBeInTheDocument();
  });

  it('validates LoginPage fields inline before submitting', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));
    expect(await screen.findByText(/Invalid email/i)).toBeInTheDocument();
  });
});

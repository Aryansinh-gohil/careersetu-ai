import { useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Landmark,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { safeHref } from '../../utils/security.js';
import { formatIstDateTime } from '../../utils/formatters.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { PageHeader, VerificationBadge } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export function EligibilityBadge({ status }) {
  const map = {
    ELIGIBLE: { label: 'Eligible', variant: 'success' },
    POTENTIALLY_ELIGIBLE: { label: 'Potentially Eligible', variant: 'accent' },
    NOT_ELIGIBLE: { label: 'Not Eligible', variant: 'danger' },
    INSUFFICIENT_INFORMATION: { label: 'Missing Info', variant: 'warning' },
    MANUAL_VERIFICATION_REQUIRED: { label: 'Manual Check Required', variant: 'warning' },
  };
  const cfg = map[status] || { label: status || 'Unknown', variant: 'neutral' };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function GovernmentJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [qInput, setQInput] = useState(searchParams.get('q') || '');
  const [discovering, setDiscovering] = useState(false);

  const q = searchParams.get('q') || '';
  const board = searchParams.get('board') || '';
  const status = searchParams.get('status') || '';

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['govt-jobs', { q, board, status }],
    queryFn: async () => {
      const res = await apiClient.get('/jobs/government', {
        params: {
          q: q || undefined,
          board: board || undefined,
          status: status || undefined,
          limit: 20,
        },
      });
      return res.data;
    },
  });

  const handleFollow = async (id) => {
    try {
      await apiClient.post(`/jobs/government/${id}/follow`);
      toast.success('Following recruitment lifecycle & deadline alerts');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleDiscover = async () => {
    setDiscovering(true);
    try {
      const res = await apiClient.post('/jobs/government/discover');
      const stats = res.data.data?.run?.stats;
      toast.success(`Govt sync complete: ${stats?.newRecords ?? 0} new, ${stats?.failures ?? 0} failed`);
      await queryClient.invalidateQueries({ queryKey: ['govt-jobs'] });
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setDiscovering(false);
    }
  };

  const jobs = data?.data || [];

  const updateFilter = (key, val) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    setSearchParams(next);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="Government Recruitment Intelligence"
        description="Official Gujarat & Indian recruitment notices with deterministic eligibility rules and lifecycle tracking."
        actions={
          <Button variant="secondary" size="sm" onClick={handleDiscover} loading={discovering}>
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Official Portals
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-6">
        <div className="relative sm:col-span-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && updateFilter('q', qInput.trim())}
              placeholder="Search post, department, or advertisement no..."
              aria-label="Search government jobs"
              className="w-full h-9 rounded-lg border border-border bg-surface pl-9 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <Button variant="secondary" onClick={() => updateFilter('q', qInput.trim())}>
            Search
          </Button>
        </div>

        <select
          value={board}
          onChange={(e) => updateFilter('board', e.target.value)}
          aria-label="Filter by recruitment board"
          className="h-9 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
        >
          <option value="">All Boards</option>
          <option value="OJAS">OJAS Gujarat</option>
          <option value="GPSC">GPSC</option>
          <option value="GSSSB">GSSSB</option>
          <option value="GPSSB">GPSSB</option>
          <option value="Gujarat Police">Gujarat Police</option>
        </select>

        <select
          value={status}
          onChange={(e) => updateFilter('status', e.target.value)}
          aria-label="Filter by application status"
          className="h-9 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="CLOSING_SOON">Closing Soon</option>
          <option value="UPCOMING">Upcoming</option>
          <option value="EXTENDED">Extended</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}

      {!isLoading && !error && jobs.length === 0 && (
        <EmptyState
          icon={Landmark}
          title="No government recruitment notices stored"
          description="Sync official portals (OJAS/GPSC) or broaden your filters."
          action={
            <Button variant="primary" size="sm" onClick={handleDiscover} loading={discovering}>
              Sync Official Portals
            </Button>
          }
        />
      )}

      {!isLoading && !error && jobs.length > 0 && (
        <div className="space-y-3">
          {jobs.map((job) => {
            const officialUrl = safeHref(job.officialNotificationUrl || job.officialSourceUrl);
            return (
              <Card key={job._id}>
                <CardContent className="pt-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                        <span className="font-semibold text-ink">{job.recruitmentBoard}</span>
                        <span>·</span>
                        <span className="font-mono">{job.advertisementNumber}</span>
                        <VerificationBadge status={job.verificationStatus} />
                      </div>
                      <Link
                        to={`/app/government/${job._id}`}
                        className="text-base font-semibold text-ink hover:text-accent block mt-1"
                      >
                        {job.title}
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <Badge variant="neutral">App: {job.applicationStatus}</Badge>
                      <Badge variant="neutral">Stage: {job.recruitmentStage?.replace(/_/g, ' ')}</Badge>
                      {job.eligibility && <EligibilityBadge status={job.eligibility.status} />}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-ink-secondary">
                    <span>
                      Deadline (IST):{' '}
                      <strong className="text-ink">
                        {job.importantDates?.applicationEndDate || 'Check notice'}
                      </strong>
                    </span>
                    <span>
                      Qualification:{' '}
                      {job.educationCriteria?.minimumQualification || 'See official PDF'}
                    </span>
                    <span>Last verified: {formatIstDateTime(job.lastVerifiedAt)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border-subtle">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/app/government/${job._id}`)}
                    >
                      Check Eligibility &amp; Timeline
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleFollow(job._id)}>
                      <Bell className="h-3.5 w-3.5" />
                      Follow Updates
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        await apiClient.post(`/jobs/government/${job._id}/save`);
                        toast.success('Saved');
                      }}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Save
                    </Button>
                    {officialUrl && (
                      <a
                        href={officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                      >
                        Official Source <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function GovernmentJobDetailPage() {
  const { jobId } = useParams();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['govt-job', jobId],
    queryFn: async () => {
      const res = await apiClient.get(`/jobs/government/${jobId}`);
      return res.data.data;
    },
  });

  if (isLoading) return <div className="max-w-4xl mx-auto p-6"><LoadingSkeleton rows={4} /></div>;
  if (error) return <div className="max-w-4xl mx-auto p-6"><ErrorState message={normalizeApiError(error).message} onRetry={refetch} /></div>;

  const { job, eligibility, events = [], revisions = [] } = data || {};
  if (!job) return null;

  const pdfHref = safeHref(job.officialNotificationUrl);
  const applyHref = safeHref(job.officialApplicationUrl || job.officialSourceUrl);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <Link to="/app/government" className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Government Jobs
      </Link>

      <div className="border-b border-border pb-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
          <span className="font-semibold text-ink">{job.recruitmentBoard}</span>
          <span className="font-mono">{job.advertisementNumber}</span>
          <VerificationBadge status={job.verificationStatus} />
        </div>
        <h1 className="text-2xl font-semibold text-ink">{job.title}</h1>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="neutral">Application: {job.applicationStatus}</Badge>
          <Badge variant="accent">Stage: {job.recruitmentStage?.replace(/_/g, ' ')}</Badge>
          {eligibility && <EligibilityBadge status={eligibility.status} />}
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          {applyHref && (
            <a
              href={applyHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-foreground hover:bg-accent-hover"
            >
              Official Portal <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {pdfHref && (
            <a
              href={pdfHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-4 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
            >
              Official Notification PDF <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Deterministic Eligibility Breakdown */}
      {eligibility && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Deterministic Eligibility Evaluation</h2>
              <EligibilityBadge status={eligibility.status} />
            </div>
            <div className="space-y-2">
              {eligibility.criteria?.map((c) => {
                const Icon =
                  c.result === 'PASS'
                    ? CheckCircle2
                    : c.result === 'FAIL'
                      ? XCircle
                      : HelpCircle;
                const color =
                  c.result === 'PASS'
                    ? 'text-status-success'
                    : c.result === 'FAIL'
                      ? 'text-status-danger'
                      : 'text-status-warning';
                return (
                  <div
                    key={c.name}
                    className="flex items-start gap-2.5 rounded-lg border border-border bg-background p-3 text-xs"
                  >
                    <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${color}`} aria-hidden="true" />
                    <div>
                      <p className="font-medium text-ink">
                        {c.name} — <span className={color}>{c.result}</span>
                      </p>
                      <p className="text-ink-secondary mt-0.5">{c.reason}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            {eligibility.missingInformation?.length > 0 && (
              <p className="text-xs text-status-warning">
                Missing profile fields: {eligibility.missingInformation.join(', ')}. Update in Settings → Profile.
              </p>
            )}
            <p className="text-[11px] text-ink-muted">{eligibility.disclaimer}</p>
          </CardContent>
        </Card>
      )}

      {/* Important Dates */}
      <Card>
        <CardContent className="pt-4 space-y-2 text-xs">
          <h2 className="text-sm font-semibold text-ink">Important Dates (Asia/Kolkata)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div>
              <p className="text-ink-muted">Application Start</p>
              <p className="font-medium text-ink">{job.importantDates?.applicationStartDate || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-ink-muted">Application End</p>
              <p className="font-medium text-ink">{job.importantDates?.applicationEndDate || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-ink-muted">Exam Date</p>
              <p className="font-medium text-ink">{job.importantDates?.examDate || 'Not announced'}</p>
            </div>
            <div>
              <p className="text-ink-muted">Age Cutoff</p>
              <p className="font-medium text-ink">{job.ageCriteria?.cutoffDate || 'See notice'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lifecycle Timeline & Revisions */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Recruitment Lifecycle Events &amp; Revisions</h2>
          {events.length === 0 && revisions.length === 0 ? (
            <p className="text-xs text-ink-muted">No subsequent lifecycle updates recorded yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {events.map((ev) => (
                <li key={ev._id} className="rounded-lg border border-border bg-background p-2.5 flex justify-between gap-2">
                  <span className="font-medium text-ink">{ev.eventTitle}</span>
                  <Badge variant="neutral">{ev.eventType}</Badge>
                </li>
              ))}
              {revisions.map((rev) => (
                <li key={rev._id} className="rounded-lg border border-border bg-background p-2.5 text-ink-secondary">
                  Revision #{rev.revisionNumber}: {rev.changeType} ({rev.changedFields?.join(', ')})
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

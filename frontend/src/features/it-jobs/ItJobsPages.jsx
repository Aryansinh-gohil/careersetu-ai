import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  ExternalLink,
  Mail,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { GUJARAT_CITIES } from '@careersetu/shared';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { safeHref } from '../../utils/security.js';
import { formatIstDateTime, formatSalaryDisplay } from '../../utils/formatters.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { PageHeader, VerificationBadge } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export function ItJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [discovering, setDiscovering] = useState(false);
  const queryClient = useQueryClient();

  const q = searchParams.get('q') || '';
  const city = searchParams.get('city') || '';
  const employmentType = searchParams.get('employmentType') || '';
  const page = Number.parseInt(searchParams.get('page') || '1', 10);

  useEffect(() => {
    const id = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) next.set('q', searchInput.trim());
      else next.delete('q');
      next.set('page', '1');
      if (next.toString() !== searchParams.toString()) {
        setSearchParams(next, { replace: true });
      }
    }, 300);
    return () => clearTimeout(id);
  }, [searchInput, searchParams, setSearchParams]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['it-jobs', { q, city, employmentType, page }],
    queryFn: async () => {
      const res = await apiClient.get('/jobs/it', {
        params: {
          q: q || undefined,
          city: city || undefined,
          employmentType: employmentType || undefined,
          page,
          limit: 12,
        },
      });
      return res.data;
    },
  });

  const handleSave = async (jobId) => {
    try {
      await apiClient.post(`/jobs/it/${jobId}/save`);
      toast.success('Job saved');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleDiscover = async () => {
    setDiscovering(true);
    try {
      const res = await apiClient.post('/jobs/it/discover');
      const stats = res.data.data?.run?.stats;
      toast.success(
        `Discovery complete: ${stats?.newRecords ?? 0} new, ${stats?.updatedRecords ?? 0} updated`
      );
      await queryClient.invalidateQueries({ queryKey: ['it-jobs'] });
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setDiscovering(false);
    }
  };

  const jobs = data?.data || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1 };

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="IT Jobs & Internships"
        description="Verified private-sector vacancies matched deterministically against your confirmed skills."
        actions={
          <Button variant="secondary" size="sm" onClick={handleDiscover} loading={discovering}>
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Permitted Sources
          </Button>
        }
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-6">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search role, skill, or company..."
            aria-label="Search IT jobs"
            className="w-full h-9 rounded-lg border border-border bg-surface pl-9 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
          />
        </div>
        <select
          value={city}
          onChange={(e) => updateFilter('city', e.target.value)}
          aria-label="Filter by city"
          className="h-9 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
        >
          <option value="">All Locations</option>
          {GUJARAT_CITIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={employmentType}
          onChange={(e) => updateFilter('employmentType', e.target.value)}
          aria-label="Filter by employment type"
          className="h-9 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
        >
          <option value="">All Job Types</option>
          <option value="INTERNSHIP">Internship</option>
          <option value="FULL_TIME">Full-Time</option>
          <option value="CONTRACT">Contract</option>
        </select>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}

      {!isLoading && !error && jobs.length === 0 && (
        <EmptyState
          icon={Briefcase}
          title="No matching IT jobs found"
          description="Try adjusting your location or role filters, or run permitted source discovery."
          action={
            <Button variant="primary" size="sm" onClick={handleDiscover} loading={discovering}>
              Sync Permitted Sources
            </Button>
          }
        />
      )}

      {!isLoading && !error && jobs.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jobs.map((job) => {
              const applyUrl = safeHref(job.officialApplicationUrl || job.sourceUrl);
              return (
                <Card key={job._id} className="flex flex-col justify-between">
                  <CardContent className="pt-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-ink-secondary">{job.companyName}</p>
                        <Link
                          to={`/app/jobs/${job._id}`}
                          className="text-base font-semibold text-ink hover:text-accent block truncate mt-0.5"
                        >
                          {job.title}
                        </Link>
                      </div>
                      {job.match && (
                        <Badge variant="accent" className="shrink-0">
                          {job.match.score}% Fit
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {job.location?.city || job.location?.raw || 'Unspecified'}
                      </span>
                      <Badge variant="neutral">{job.employmentType}</Badge>
                      <VerificationBadge status={job.verificationStatus} />
                    </div>

                    {job.requiredSkills?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {job.requiredSkills.slice(0, 6).map((s) => (
                          <span
                            key={s}
                            className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] text-ink-secondary"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-ink-muted pt-1 border-t border-border-subtle">
                      <span>Salary: {formatSalaryDisplay(job.salary)}</span>
                      <span>Source: {job.sourceName}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/app/jobs/${job._id}`)}
                      >
                        View Details
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleSave(job._id)}>
                        <Bookmark className="h-3.5 w-3.5" />
                        Save
                      </Button>
                      {applyUrl && (
                        <a
                          href={applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          Apply Link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => updateFilter('page', String(page - 1))}
              >
                Previous
              </Button>
              <span className="text-xs text-ink-secondary">
                Page {page} of {pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => updateFilter('page', String(page + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ItJobDetailPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const [drafting, setDrafting] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['it-job', jobId],
    queryFn: async () => {
      const res = await apiClient.get(`/jobs/it/${jobId}`);
      return res.data.data;
    },
  });

  if (isLoading) return <div className="max-w-4xl mx-auto p-6"><LoadingSkeleton rows={4} /></div>;
  if (error) return <div className="max-w-4xl mx-auto p-6"><ErrorState message={normalizeApiError(error).message} onRetry={refetch} /></div>;

  const job = data?.job;
  const match = data?.match;
  if (!job) return null;

  const applyUrl = safeHref(job.officialApplicationUrl || job.sourceUrl);

  const handlePrepareDraft = async () => {
    setDrafting(true);
    try {
      await apiClient.post('/applications/draft', { jobId: job._id });
      toast.success('Application draft created for your approval');
      navigate('/app/approvals');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <Link to="/app/jobs" className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to IT Jobs
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-sm text-ink-secondary">{job.companyName}</p>
          <h1 className="text-2xl font-semibold text-ink mt-1">{job.title}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Badge variant="neutral">{job.location?.raw || job.location?.city || 'Unspecified'}</Badge>
            <Badge variant="neutral">{job.employmentType}</Badge>
            <Badge variant="neutral">{job.workplaceType}</Badge>
            <VerificationBadge status={job.verificationStatus} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {job.verifiedRecruitmentEmail && (
            <Button onClick={handlePrepareDraft} loading={drafting}>
              <Mail className="h-4 w-4" />
              Prepare Application Draft
            </Button>
          )}
          {applyUrl && (
            <a
              href={applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-4 py-2 text-sm font-medium text-ink hover:bg-surface-hover"
            >
              Official Application Link <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>

      {match && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Profile Match Explanation</h2>
              <Badge variant="accent">{match.score}% Profile Fit</Badge>
            </div>
            <p className="text-xs text-ink-secondary">{match.explanation}</p>
            <p className="text-[11px] text-ink-muted">
              Note: Profile fit reflects technical/location alignment and does not predict hiring probability.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <p className="text-xs font-medium text-ink-secondary mb-1">Matched Skills</p>
                <div className="flex flex-wrap gap-1">
                  {match.matchedSkills?.length ? match.matchedSkills.map((s) => (
                    <Badge key={s} variant="success">{s}</Badge>
                  )) : <span className="text-xs text-ink-muted">None detected</span>}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-ink-secondary mb-1">Missing Skills</p>
                <div className="flex flex-wrap gap-1">
                  {match.missingSkills?.length ? match.missingSkills.map((s) => (
                    <Badge key={s} variant="warning">{s}</Badge>
                  )) : <span className="text-xs text-ink-muted">None</span>}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-4 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Job Description &amp; Provenance</h2>
          <p className="text-sm text-ink-secondary whitespace-pre-wrap leading-relaxed">
            {job.description || 'No description provided by source.'}
          </p>
          <div className="pt-3 border-t border-border text-xs text-ink-muted flex flex-wrap gap-4">
            <span>Salary: {formatSalaryDisplay(job.salary)}</span>
            <span>Source: {job.sourceName}</span>
            <span>Last verified: {formatIstDateTime(job.lastVerifiedAt)}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

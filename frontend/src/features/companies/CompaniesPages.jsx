import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bell, Building2, ExternalLink, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { safeHref } from '../../utils/security.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { PageHeader, VerificationBadge } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export function CompaniesPage() {
  const queryClient = useQueryClient();
  const [city, setCity] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', officialWebsite: '', careerPageUrl: '', city: 'Ahmedabad' });

  const { data: companies = [], isLoading, error, refetch } = useQuery({
    queryKey: ['companies', city],
    queryFn: async () => {
      const res = await apiClient.get('/companies', { params: { city: city || undefined } });
      return res.data.data?.companies || [];
    },
  });

  const handleFollow = async (id) => {
    try {
      await apiClient.post(`/companies/${id}/follow`);
      toast.success('Following company hiring radar');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleSuggest = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/companies/suggest', {
        name: form.name,
        officialWebsite: form.officialWebsite,
        careerPageUrl: form.careerPageUrl || undefined,
        gujaratLocations: form.city ? [form.city] : [],
      });
      toast.success('Company submitted for verification');
      setModalOpen(false);
      setForm({ name: '', officialWebsite: '', careerPageUrl: '', city: 'Ahmedabad' });
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="Company Hiring Radar"
        description="Monitor Gujarat & Indian software companies, career pages, and verified hiring status."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Suggest Company
          </Button>
        }
      />

      <div className="mb-6 max-w-xs">
        <Input
          label="Filter by Gujarat city"
          placeholder="e.g., Ahmedabad, Rajkot, Surat"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
      </div>

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && companies.length === 0 && (
        <EmptyState
          icon={Building2}
          title="No companies in directory yet"
          description="Submit an official Gujarat IT company website or run IT job discovery."
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {companies.map((c) => {
          const site = safeHref(c.officialWebsite);
          return (
            <Card key={c._id}>
              <CardContent className="pt-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/app/companies/${c._id}`} className="text-sm font-semibold text-ink hover:text-accent">
                    {c.name}
                  </Link>
                  <VerificationBadge status={c.verificationStatus} />
                </div>
                <p className="text-xs text-ink-secondary">
                  {(c.gujaratLocations || []).join(', ') || 'Location unspecified'}
                </p>
                <Badge
                  variant={
                    c.hiringStatus === 'VERIFIED_HIRING'
                      ? 'success'
                      : c.hiringStatus === 'SOURCE_UNAVAILABLE'
                        ? 'danger'
                        : 'neutral'
                  }
                >
                  {c.hiringStatus?.replace(/_/g, ' ')}
                </Badge>
                <div className="flex items-center gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={() => handleFollow(c._id)}>
                    <Bell className="h-3.5 w-3.5" />
                    Follow
                  </Button>
                  {site && (
                    <a
                      href={site}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-xs text-accent hover:underline"
                    >
                      Website <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title="Suggest Gujarat IT Company">
        <form onSubmit={handleSuggest} className="space-y-3">
          <Input
            label="Company Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="Official Website URL"
            type="url"
            required
            placeholder="https://company.com"
            value={form.officialWebsite}
            onChange={(e) => setForm({ ...form, officialWebsite: e.target.value })}
          />
          <Input
            label="Career Page URL (Optional)"
            type="url"
            placeholder="https://company.com/careers"
            value={form.careerPageUrl}
            onChange={(e) => setForm({ ...form, careerPageUrl: e.target.value })}
          />
          <Input
            label="Gujarat City"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Submit</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function CompanyDetailPage() {
  const { companyId } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['company', companyId],
    queryFn: async () => {
      const res = await apiClient.get(`/companies/${companyId}`);
      return res.data.data;
    },
  });

  if (isLoading) return <div className="max-w-4xl mx-auto p-6"><LoadingSkeleton rows={3} /></div>;
  if (error) return <div className="max-w-4xl mx-auto p-6"><ErrorState message={normalizeApiError(error).message} onRetry={refetch} /></div>;

  const { company, jobs = [] } = data || {};
  if (!company) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <Link to="/app/companies" className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Company Radar
      </Link>
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl font-semibold text-ink">{company.name}</h1>
        <div className="flex flex-wrap gap-2">
          <VerificationBadge status={company.verificationStatus} />
          <Badge variant="neutral">{company.hiringStatus?.replace(/_/g, ' ')}</Badge>
        </div>
      </div>
      <Card>
        <CardContent className="pt-4 space-y-2 text-sm">
          <h2 className="font-semibold text-ink">Active Verified Vacancies ({jobs.length})</h2>
          {jobs.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No active listings currently verified on file.
            </p>
          ) : (
            <ul className="space-y-2">
              {jobs.map((j) => (
                <li key={j._id}>
                  <Link to={`/app/jobs/${j._id}`} className="text-accent hover:underline text-sm">
                    {j.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

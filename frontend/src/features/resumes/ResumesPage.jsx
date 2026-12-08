import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, FileUp, Sparkles, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../components/ui/Dialog.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export default function ResumesPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [compareJobId, setCompareJobId] = useState('');
  const [comparison, setComparison] = useState(null);

  const { data: resumes = [], isLoading, error, refetch } = useQuery({
    queryKey: ['resumes'],
    queryFn: async () => {
      const res = await apiClient.get('/resumes');
      return res.data.data?.resumes || [];
    },
  });

  const { data: itJobs = [] } = useQuery({
    queryKey: ['it-jobs-select'],
    queryFn: async () => {
      const res = await apiClient.get('/jobs/it', { params: { limit: 20 } });
      return res.data.data || [];
    },
  });

  const selected = resumes.find((r) => r._id === selectedId) || resumes[0] || null;

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Only PDF resumes are permitted');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('resume', file);
      fd.append('title', file.name.replace(/\.pdf$/i, ''));
      const res = await apiClient.post('/resumes', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await queryClient.invalidateQueries({ queryKey: ['resumes'] });
      setSelectedId(res.data.data?.resume?._id);
      toast.success('Resume uploaded & PII-redacted text extracted');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async (id) => {
    setAnalyzing(true);
    try {
      await apiClient.post(`/resumes/${id}/analyze`);
      await queryClient.invalidateQueries({ queryKey: ['resumes'] });
      toast.success('Resume analysis updated');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCompare = async () => {
    if (!selected || !compareJobId) return;
    try {
      const res = await apiClient.post(`/resumes/${selected._id}/match`, { jobId: compareJobId });
      setComparison(res.data.data?.comparison || null);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await apiClient.post(`/resumes/${id}/set-default`);
      await queryClient.invalidateQueries({ queryKey: ['resumes'] });
      toast.success('Default resume updated');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await apiClient.delete(`/resumes/${deleteId}`);
      await queryClient.invalidateQueries({ queryKey: ['resumes'] });
      setDeleteId(null);
      toast.success('Resume deleted');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="Resume Studio"
        description="Upload PDF resumes, inspect redacted extraction, analyze gaps, and compare against verified jobs."
        actions={
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-accent-foreground hover:bg-accent-hover">
            <FileUp className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload PDF Resume'}
            <input type="file" accept="application/pdf" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        }
      />

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && resumes.length === 0 && (
        <EmptyState
          icon={FileText}
          title="No resumes uploaded"
          description="Upload a PDF resume to extract skills, check missing sections, and attach to approved job applications."
        />
      )}

      {!isLoading && !error && resumes.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Resume list & Redacted Text */}
          <div className="space-y-4">
            <div className="space-y-2">
              {resumes.map((r) => (
                <button
                  key={r._id}
                  type="button"
                  onClick={() => {
                    setSelectedId(r._id);
                    setComparison(null);
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    selected?._id === r._id
                      ? 'border-accent bg-accent/10'
                      : 'border-border bg-surface hover:bg-surface-hover'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink truncate">{r.title}</span>
                    {r.isDefault && <Badge variant="success">Default</Badge>}
                  </div>
                  <p className="text-[11px] text-ink-muted truncate mt-0.5">{r.fileName}</p>
                </button>
              ))}
            </div>

            {selected && (
              <Card>
                <CardContent className="pt-4 space-y-2">
                  <p className="text-xs font-semibold text-ink">Redacted Text Preview</p>
                  <p className="text-[11px] text-ink-muted">
                    Personal contact identifiers are redacted before external AI analysis.
                  </p>
                  <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-2.5 text-[11px] text-ink-secondary font-mono">
                    {selected.redactedText || 'No extractable text found (possibly scanned PDF).'}
                  </pre>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right: Analysis & Job Comparison */}
          {selected && (
            <div className="lg:col-span-2 space-y-4">
              <Card>
                <CardContent className="pt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-ink">{selected.title}</h2>
                      <p className="text-xs text-ink-secondary">{selected.category}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="primary" size="sm" loading={analyzing} onClick={() => handleAnalyze(selected._id)}>
                        <Sparkles className="h-3.5 w-3.5" />
                        Analyze Resume
                      </Button>
                      {!selected.isDefault && (
                        <Button variant="secondary" size="sm" onClick={() => handleSetDefault(selected._id)}>
                          <Star className="h-3.5 w-3.5" />
                          Set Default
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(selected._id)} aria-label="Delete resume">
                        <Trash2 className="h-4 w-4 text-status-danger" />
                      </Button>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-ink-secondary mb-1.5">Detected Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.parsedData?.skills?.length ? (
                        selected.parsedData.skills.map((s) => <Badge key={s} variant="accent">{s}</Badge>)
                      ) : (
                        <span className="text-xs text-ink-muted">No skills detected yet</span>
                      )}
                    </div>
                  </div>

                  {selected.parsedData?.missingSections?.length > 0 && (
                    <div className="rounded-lg border border-status-warning/30 bg-status-warning/10 p-3 text-xs text-ink">
                      Missing sections detected: {selected.parsedData.missingSections.join(', ')}
                    </div>
                  )}

                  {selected.analysis?.summary && (
                    <div className="rounded-lg border border-border bg-background p-3 space-y-1.5 text-xs">
                      <p className="font-semibold text-ink">Analysis Summary</p>
                      <p className="text-ink-secondary whitespace-pre-wrap">{selected.analysis.summary}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4 space-y-3">
                  <h3 className="text-sm font-semibold text-ink">Compare Resume Against Verified IT Job</h3>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={compareJobId}
                      onChange={(e) => setCompareJobId(e.target.value)}
                      aria-label="Select job to compare"
                      className="flex-1 h-9 rounded-lg border border-border bg-background px-3 text-sm text-ink"
                    >
                      <option value="">Select an IT job...</option>
                      {itJobs.map((j) => (
                        <option key={j._id} value={j._id}>{j.title} — {j.companyName}</option>
                      ))}
                    </select>
                    <Button variant="secondary" disabled={!compareJobId} onClick={handleCompare}>
                      Compare Fit
                    </Button>
                  </div>

                  {comparison && (
                    <div className="rounded-lg border border-border bg-background p-3 space-y-2 text-xs">
                      <p className="font-semibold text-ink">Estimated Skill Alignment: {comparison.alignmentScore}%</p>
                      <p className="text-ink-muted">{comparison.note}</p>
                      <div className="flex flex-wrap gap-1">
                        {comparison.relevantSkills?.map((s) => <Badge key={s} variant="success">{s}</Badge>)}
                        {comparison.missingSkills?.map((s) => <Badge key={s} variant="warning">Missing: {s}</Badge>)}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Resume"
        message="Are you sure you want to delete this resume?"
        confirmLabel="Delete"
      />
    </div>
  );
}

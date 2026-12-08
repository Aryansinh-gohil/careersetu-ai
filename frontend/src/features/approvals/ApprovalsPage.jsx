import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CheckSquare, Edit3, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Input, Select, Textarea } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export default function ApprovalsPage() {
  const queryClient = useQueryClient();
  const [editingApp, setEditingApp] = useState(null);
  const [editForm, setEditForm] = useState({ recipientEmail: '', subject: '', body: '', resumeId: '' });
  const [busyId, setBusyId] = useState(null);

  const { data: applications = [], isLoading, error, refetch } = useQuery({
    queryKey: ['approval-applications'],
    queryFn: async () => {
      const res = await apiClient.get('/applications');
      return (res.data.data?.applications || []).filter((a) =>
        ['DRAFT', 'AWAITING_APPROVAL', 'APPROVED', 'SEND_FAILED', 'SEND_STATUS_UNKNOWN'].includes(a.status)
      );
    },
  });

  const { data: gmailStatus } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: async () => {
      const res = await apiClient.get('/integrations/gmail/status');
      return res.data.data;
    },
  });

  const { data: resumes = [] } = useQuery({
    queryKey: ['resumes'],
    queryFn: async () => {
      const res = await apiClient.get('/resumes');
      return res.data.data?.resumes || [];
    },
  });

  const openEditor = (app) => {
    setEditingApp(app);
    setEditForm({
      recipientEmail: app.recipientEmail || '',
      subject: app.subject || '',
      body: app.body || '',
      resumeId: app.resumeId || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingApp) return;
    setBusyId(editingApp._id);
    try {
      await apiClient.patch(`/applications/${editingApp._id}`, editForm);
      await queryClient.invalidateQueries({ queryKey: ['approval-applications'] });
      toast.success('Draft updated (previous approval invalidated if content changed)');
      setEditingApp(null);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = async (id) => {
    setBusyId(id);
    try {
      await apiClient.post(`/applications/${id}/approve`);
      await queryClient.invalidateQueries({ queryKey: ['approval-applications'] });
      toast.success('Exact draft version approved for sending');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSend = async (id) => {
    setBusyId(id);
    try {
      const res = await apiClient.post(`/applications/${id}/send`);
      toast.success(`Email sent via Gmail (ID: ${res.data.data?.application?.gmailMessageId || 'recorded'})`);
      await queryClient.invalidateQueries({ queryKey: ['approval-applications'] });
      await queryClient.invalidateQueries({ queryKey: ['applications'] });
    } catch (err) {
      toast.error(normalizeApiError(err).message);
      await queryClient.invalidateQueries({ queryKey: ['approval-applications'] });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id) => {
    setBusyId(id);
    try {
      await apiClient.patch(`/applications/${id}/status`, {
        status: 'WITHDRAWN',
        note: 'Rejected in Approval Center',
      });
      await queryClient.invalidateQueries({ queryKey: ['approval-applications'] });
      toast.info('Draft withdrawn');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <PageHeader
        title="Application Approval Center"
        description="Review exact recipients, subjects, bodies, and resume attachments before approving Gmail delivery."
      />

      {!gmailStatus?.connected && (
        <div className="rounded-xl border border-status-warning/40 bg-status-warning/10 p-3.5 flex items-start gap-2.5 text-xs text-ink">
          <AlertTriangle className="h-4 w-4 text-status-warning shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">
              {gmailStatus?.enabled
                ? 'Gmail is not connected.'
                : 'Gmail sending is disabled on backend (GMAIL_ENABLED=false or missing Google OAuth credentials).'}
            </p>
            <p className="text-ink-secondary mt-0.5">
              You can review, edit, and approve drafts now; sending requires an active Gmail OAuth connection in Settings → Integrations.
            </p>
          </div>
        </div>
      )}

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && applications.length === 0 && (
        <EmptyState
          icon={CheckSquare}
          title="No drafts awaiting approval"
          description="Prepared drafts from IT Jobs or the AI Assistant will appear here for your review."
        />
      )}

      <div className="space-y-4">
        {applications.map((app) => (
          <Card key={app._id}>
            <CardContent className="pt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    {app.jobTitle || app.subject} — {app.companyName || 'Outreach'}
                  </h3>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    To: <span className="font-mono text-ink">{app.recipientEmail}</span> · Source:{' '}
                    {app.recipientSource} · Version v{app.draftVersion || 1}
                  </p>
                </div>
                <Badge
                  variant={
                    app.status === 'APPROVED'
                      ? 'success'
                      : app.status === 'SEND_STATUS_UNKNOWN' || app.status === 'SEND_FAILED'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {app.status}
                </Badge>
              </div>

              <div className="rounded-lg border border-border bg-background p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-ink">Subject: {app.subject}</p>
                <p className="text-ink-secondary whitespace-pre-wrap leading-relaxed">{app.body}</p>
              </div>

              {app.status === 'SEND_STATUS_UNKNOWN' && (
                <p className="text-xs text-status-danger">
                  Last Gmail response was ambiguous ({app.lastSendError}). Check your Gmail Sent folder before manually creating a new attempt—blind retries are blocked.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button variant="secondary" size="sm" onClick={() => openEditor(app)}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Draft
                </Button>

                {app.status !== 'APPROVED' && app.status !== 'SEND_STATUS_UNKNOWN' && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={busyId === app._id}
                    onClick={() => handleApprove(app._id)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve Exact Draft
                  </Button>
                )}

                {app.status === 'APPROVED' && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!gmailStatus?.connected || !gmailStatus?.enabled}
                    loading={busyId === app._id}
                    onClick={() => handleSend(app._id)}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send via Gmail
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  loading={busyId === app._id}
                  onClick={() => handleReject(app._id)}
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={Boolean(editingApp)}
        onClose={() => setEditingApp(null)}
        title="Edit Application Draft"
        description="Modifying recipient, subject, body, or resume invalidates any prior approval."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            label="Recipient Email"
            type="email"
            required
            value={editForm.recipientEmail}
            onChange={(e) => setEditForm({ ...editForm, recipientEmail: e.target.value })}
          />
          <Input
            label="Subject"
            required
            value={editForm.subject}
            onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
          />
          <Select
            label="Resume Attachment"
            value={editForm.resumeId}
            onChange={(e) => setEditForm({ ...editForm, resumeId: e.target.value })}
          >
            <option value="">No resume attached</option>
            {resumes.map((r) => (
              <option key={r._id} value={r._id}>{r.title} ({r.fileName})</option>
            ))}
          </Select>
          <Textarea
            label="Email Body"
            rows={8}
            required
            value={editForm.body}
            onChange={(e) => setEditForm({ ...editForm, body: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingApp(null)}>Cancel</Button>
            <Button type="submit" loading={busyId === editingApp?._id}>Save Changes</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

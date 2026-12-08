import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Kanban, List, Send } from 'lucide-react';
import { toast } from 'sonner';
import { APPLICATION_STATUSES } from '@careersetu/shared';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { formatIstDateTime } from '../../utils/formatters.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

const KANBAN_COLUMNS = [
  { key: 'DRAFT', label: 'Draft', statuses: ['DRAFT'] },
  { key: 'AWAITING_APPROVAL', label: 'Awaiting Approval', statuses: ['AWAITING_APPROVAL', 'APPROVED'] },
  { key: 'APPLIED', label: 'Applied', statuses: ['SENDING', 'SENT', 'APPLIED_EXTERNALLY'] },
  { key: 'INTERVIEW', label: 'Interview / Response', statuses: ['RESPONSE_RECEIVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED'] },
  { key: 'OUTCOME', label: 'Offer / Closed', statuses: ['OFFER_RECEIVED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'SEND_FAILED', 'SEND_STATUS_UNKNOWN'] },
];

export default function ApplicationsPage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState('table');

  const { data: applications = [], isLoading, error, refetch } = useQuery({
    queryKey: ['applications'],
    queryFn: async () => {
      const res = await apiClient.get('/applications');
      return res.data.data?.applications || [];
    },
  });

  const handleStatusChange = async (id, status) => {
    try {
      await apiClient.patch(`/applications/${id}/status`, { status });
      await queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success(`Status updated to ${status}`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="Application Tracker"
        description="Track drafts, approvals, Gmail sends, and external portal submissions."
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/app/approvals"
              className="rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-hover"
            >
              Open Approval Center
            </Link>
            <Button
              variant={view === 'table' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setView('table')}
            >
              <List className="h-3.5 w-3.5" /> Table
            </Button>
            <Button
              variant={view === 'kanban' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setView('kanban')}
            >
              <Kanban className="h-3.5 w-3.5" /> Kanban
            </Button>
          </div>
        }
      />

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && applications.length === 0 && (
        <EmptyState
          icon={Send}
          title="No applications tracked yet"
          description="Prepare an application draft from IT Jobs or via the AI Assistant."
        />
      )}

      {!isLoading && !error && applications.length > 0 && view === 'table' && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-elevated text-ink-secondary">
              <tr>
                <th className="px-4 py-3 font-medium">Role &amp; Company</th>
                <th className="px-4 py-3 font-medium">Recipient</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 font-medium">Update Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {applications.map((app) => (
                <tr key={app._id} className="hover:bg-surface-hover/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{app.jobTitle || app.subject}</p>
                    <p className="text-ink-secondary">{app.companyName || 'Direct Outreach'}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{app.recipientEmail || 'External Portal'}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        app.status === 'SENT' || app.status === 'OFFER_RECEIVED'
                          ? 'success'
                          : app.status === 'SEND_FAILED' || app.status === 'SEND_STATUS_UNKNOWN'
                            ? 'danger'
                            : 'neutral'
                      }
                    >
                      {app.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{formatIstDateTime(app.updatedAt)}</td>
                  <td className="px-4 py-3">
                    <select
                      value={app.status}
                      onChange={(e) => handleStatusChange(app._id, e.target.value)}
                      aria-label={`Change status for ${app.jobTitle}`}
                      className="h-7 rounded border border-border bg-background px-2 text-xs text-ink"
                    >
                      {APPLICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isLoading && !error && applications.length > 0 && view === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {KANBAN_COLUMNS.map((col) => {
            const items = applications.filter((a) => col.statuses.includes(a.status));
            return (
              <div key={col.key} className="rounded-xl border border-border bg-surface p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink">
                  <span>{col.label}</span>
                  <Badge variant="neutral">{items.length}</Badge>
                </div>
                <div className="space-y-2">
                  {items.map((item) => (
                    <Card key={item._id} className="bg-background">
                      <CardContent className="p-3 space-y-1">
                        <p className="text-xs font-semibold text-ink truncate">
                          {item.jobTitle || item.subject}
                        </p>
                        <p className="text-[11px] text-ink-secondary truncate">{item.companyName}</p>
                        <Badge variant="neutral">{item.status}</Badge>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { formatIstDateTime } from '../../utils/formatters.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['notifications', unreadOnly],
    queryFn: async () => {
      const res = await apiClient.get('/notifications', { params: { unreadOnly } });
      return res.data.data;
    },
  });

  const handleMarkRead = async (id) => {
    try {
      await apiClient.patch(`/notifications/${id}/read`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }),
      ]);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleMarkAll = async () => {
    try {
      await apiClient.patch('/notifications/read-all');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }),
      ]);
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const notifications = data?.notifications || [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="Notifications"
        description="Job alerts, government deadline reminders, agent runs, and draft updates."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant={unreadOnly ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setUnreadOnly((u) => !u)}
            >
              {unreadOnly ? 'Showing Unread' : 'All Notifications'}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleMarkAll}>
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </Button>
          </div>
        }
      />

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && notifications.length === 0 && (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="Alerts from your AI monitoring agents and followed government deadlines will appear here."
        />
      )}

      <div className="space-y-2.5">
        {notifications.map((n) => (
          <Card key={n._id} className={!n.readAt ? 'border-accent/40' : ''}>
            <CardContent className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={!n.readAt ? 'accent' : 'neutral'}>{n.category.replace(/_/g, ' ')}</Badge>
                  <span className="text-[11px] text-ink-muted">{formatIstDateTime(n.createdAt)}</span>
                </div>
                <p className="text-sm font-semibold text-ink">{n.title}</p>
                <p className="text-xs text-ink-secondary">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.link && (
                  <Link
                    to={n.link.startsWith('/app') ? n.link : `/app${n.link === '/' ? '/chat' : n.link}`}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Open
                  </Link>
                )}
                {!n.readAt && (
                  <Button variant="secondary" size="sm" onClick={() => handleMarkRead(n._id)}>
                    Mark Read
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

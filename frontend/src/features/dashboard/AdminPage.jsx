import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [triggering, setTriggering] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/metrics');
      return res.data.data;
    },
  });

  const handleTrigger = async () => {
    setTriggering(true);
    try {
      await apiClient.post('/admin/discovery/trigger', { category: 'ALL' });
      await queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
      toast.success('Admin discovery run finished');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setTriggering(false);
    }
  };

  if (isLoading) return <div className="max-w-5xl mx-auto p-6"><LoadingSkeleton rows={3} /></div>;
  if (error) return <div className="max-w-5xl mx-auto p-6"><ErrorState message={normalizeApiError(error).message} onRetry={refetch} /></div>;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <PageHeader
        title="Admin Source Health & Operations"
        description="Inspect discovery source health, dead-letter tasks, and trigger manual syncs."
        actions={
          <Button size="sm" onClick={handleTrigger} loading={triggering}>
            <RefreshCw className="h-3.5 w-3.5" /> Trigger All Discovery
          </Button>
        }
      />

      <Card>
        <CardContent className="pt-4 space-y-2">
          <h2 className="text-sm font-semibold text-ink">
            Source Registry ({data?.sources?.length || 0}) · Dead-letter Tasks: {data?.deadLetterTasks ?? 0}
          </h2>
          <div className="space-y-2">
            {(data?.sources || []).map((src) => (
              <div key={src.sourceId} className="rounded-lg border border-border bg-background p-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-medium text-ink">{src.name} ({src.category})</p>
                  {src.lastError && <p className="text-status-danger mt-0.5">{src.lastError}</p>}
                </div>
                <Badge variant={src.healthStatus === 'HEALTHY' ? 'success' : 'danger'}>
                  {src.healthStatus}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

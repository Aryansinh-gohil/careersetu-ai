import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export default function SavedJobsPage() {
  const queryClient = useQueryClient();
  const { data: savedJobs = [], isLoading, error, refetch } = useQuery({
    queryKey: ['saved-jobs'],
    queryFn: async () => {
      const res = await apiClient.get('/saved-jobs');
      return res.data.data?.savedJobs || [];
    },
  });

  const handleRemove = async (id) => {
    try {
      await apiClient.delete(`/saved-jobs/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['saved-jobs'] });
      toast.success('Removed from saved');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader title="Saved Opportunities" description="Bookmarked IT jobs and government recruitments." />

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && savedJobs.length === 0 && (
        <EmptyState
          icon={Bookmark}
          title="No saved jobs yet"
          description="Save interesting IT jobs or government recruitments to revisit them here."
        />
      )}

      <div className="space-y-3">
        {savedJobs.map((item) => {
          const detailPath =
            item.jobKind === 'GOVERNMENT'
              ? `/app/government/${item.jobId}`
              : `/app/jobs/${item.jobId}`;
          return (
            <Card key={item._id}>
              <CardContent className="pt-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">{item.jobKind}</Badge>
                    <span className="text-xs text-ink-muted">{item.collectionName}</span>
                  </div>
                  <Link to={detailPath} className="text-sm font-semibold text-ink hover:text-accent block mt-1 truncate">
                    {item.job?.title || `Opportunity ${item.jobId}`}
                  </Link>
                  <p className="text-xs text-ink-secondary">
                    {item.job?.companyName || item.job?.recruitmentBoard || ''}
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleRemove(item._id)} aria-label="Remove saved job">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

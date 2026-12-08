import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bot, Briefcase, Calendar, CheckSquare, Landmark, Send } from 'lucide-react';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export default function OverviewPage() {
  const { data: summary, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await apiClient.get('/dashboard/summary');
      return res.data.data;
    },
  });

  const { data: analytics } = useQuery({
    queryKey: ['dashboard-analytics'],
    queryFn: async () => {
      const res = await apiClient.get('/dashboard/analytics');
      return res.data.data;
    },
  });

  if (isLoading) return <div className="max-w-6xl mx-auto p-6"><LoadingSkeleton rows={4} /></div>;
  if (error) return <div className="max-w-6xl mx-auto p-6"><ErrorState message={normalizeApiError(error).message} onRetry={refetch} /></div>;

  const metrics = [
    { label: 'Active IT Jobs', value: summary?.activeItJobs ?? 0, icon: Briefcase, to: '/app/jobs' },
    { label: 'Govt Vacancies', value: summary?.governmentVacancies ?? 0, icon: Landmark, to: '/app/government' },
    { label: 'Awaiting Approval', value: summary?.draftsAwaitingApproval ?? 0, icon: CheckSquare, to: '/app/approvals' },
    { label: 'Applications Sent', value: summary?.applicationsSent ?? 0, icon: Send, to: '/app/applications' },
    { label: 'Active AI Agents', value: summary?.activeAgents ?? 0, icon: Bot, to: '/app/agents' },
    { label: 'Upcoming Deadlines', value: summary?.upcomingDeadlines ?? 0, icon: Calendar, to: '/app/calendar' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <PageHeader
        title="Career Overview"
        description="Real-time metrics across verified jobs, government deadlines, agents, and applications."
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.label} to={m.to} className="block">
              <Card className="hover:bg-surface-hover transition-colors h-full">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span className="text-[11px] font-medium">{m.label}</span>
                    <Icon className="h-3.5 w-3.5 text-accent" />
                  </div>
                  <p className="text-2xl font-semibold text-ink">{m.value}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-4 space-y-3">
            <h2 className="text-sm font-semibold text-ink">IT Job Distribution by City</h2>
            {analytics?.jobLocationDistribution?.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.jobLocationDistribution}>
                    <XAxis dataKey="city" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="var(--accent)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-ink-muted py-8 text-center">
                No verified IT jobs stored yet to plot city distribution.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 space-y-3">
            <h2 className="text-sm font-semibold text-ink">Application Status Breakdown</h2>
            {analytics?.applicationsByStatus?.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.applicationsByStatus}>
                    <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="var(--success)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-ink-muted py-8 text-center">
                No applications tracked yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

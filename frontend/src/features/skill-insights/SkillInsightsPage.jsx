import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export default function SkillInsightsPage() {
  const queryClient = useQueryClient();
  const [targetRole, setTargetRole] = useState('Java Backend Developer');
  const [analyzing, setAnalyzing] = useState(false);

  const { data: insights = [], isLoading } = useQuery({
    queryKey: ['skill-insights'],
    queryFn: async () => {
      const res = await apiClient.get('/skills/insights');
      return res.data.data?.insights || [];
    },
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['career-plans'],
    queryFn: async () => {
      const res = await apiClient.get('/career-plans');
      return res.data.data?.plans || [];
    },
  });

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!targetRole.trim()) return;
    setAnalyzing(true);
    try {
      await apiClient.post('/skills/analyze', { targetRole: targetRole.trim() });
      await apiClient.post('/career-plans', { targetRole: targetRole.trim(), weeklyHours: 10 });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['skill-insights'] }),
        queryClient.invalidateQueries({ queryKey: ['career-plans'] }),
      ]);
      toast.success('Skill gap analysis & learning roadmap generated');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const latest = insights[0] || null;
  const latestPlan = plans[0] || null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <PageHeader
        title="Skill Gap Intelligence"
        description="Analyze skill demand across verified job postings stored in your database and generate realistic learning plans."
      />

      <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row gap-3 max-w-xl items-end">
        <Input
          label="Target Career Role"
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value)}
          placeholder="e.g., DevOps Engineer, Java Developer"
        />
        <Button type="submit" loading={analyzing}>
          Analyze Role
        </Button>
      </form>

      {isLoading && <LoadingSkeleton rows={3} />}

      {!isLoading && !latest && (
        <EmptyState
          icon={TrendingUp}
          title="No skill gap analysis run yet"
          description="Enter a target role above to calculate demand percentages strictly from verified IT job postings."
        />
      )}

      {latest && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">
                  Demand Analysis: {latest.targetRole}
                </h2>
                <Badge variant="neutral">Sample Size: {latest.sampleSize} verified job(s)</Badge>
              </div>
              <p className="text-xs text-ink-secondary">{latest.sourceCoverage}</p>

              {latest.skills?.length > 0 ? (
                <div className="h-64 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={latest.skills.slice(0, 10)}>
                      <XAxis dataKey="skill" tick={{ fontSize: 11 }} />
                      <YAxis unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="percentage" fill="var(--accent)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">
                  Insufficient job postings matching &ldquo;{latest.targetRole}&rdquo; in database to compute demand percentages.
                </p>
              )}

              <div className="flex flex-wrap gap-1.5 pt-2">
                {latest.skills?.map((s) => (
                  <Badge key={s.skill} variant={s.userHasSkill ? 'success' : 'warning'}>
                    {s.skill} ({s.percentage}%) {s.userHasSkill ? '· Confirmed' : '· Missing'}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {latestPlan && (
            <Card>
              <CardContent className="pt-4 space-y-3">
                <h3 className="text-sm font-semibold text-ink">
                  Weekly Learning Roadmap: {latestPlan.targetRole} ({latestPlan.weeklyHours} hrs/week)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {latestPlan.weeks?.map((w) => (
                    <div key={w.weekNumber} className="rounded-lg border border-border bg-background p-3 text-xs space-y-1">
                      <p className="font-semibold text-ink">{w.title}</p>
                      <ul className="list-disc pl-4 text-ink-secondary space-y-0.5">
                        {w.topics?.map((t) => <li key={t}>{t}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

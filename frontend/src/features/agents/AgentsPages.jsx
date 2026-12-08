import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { agentConfigSchema, AGENT_TYPES } from '@careersetu/shared';
import { ArrowLeft, Bot, Copy, Pause, Play, Plus, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { formatIstDateTime } from '../../utils/formatters.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Input, Select, Textarea } from '../../components/ui/Input.jsx';
import { ConfirmDialog } from '../../components/ui/Dialog.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

export function AgentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteId, setDeleteId] = useState(null);
  const [runningId, setRunningId] = useState(null);

  const { data: agents = [], isLoading, error, refetch } = useQuery({
    queryKey: ['agents'],
    queryFn: async () => {
      const res = await apiClient.get('/agents');
      return res.data.data?.agents || [];
    },
  });

  const handleToggle = async (agent) => {
    try {
      const action = agent.status === 'PAUSED' ? 'resume' : 'pause';
      await apiClient.post(`/agents/${agent._id}/${action}`);
      await queryClient.invalidateQueries({ queryKey: ['agents'] });
      toast.success(`Agent ${action}d`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleRunNow = async (agentId) => {
    setRunningId(agentId);
    try {
      const res = await apiClient.post(`/agents/${agentId}/run`);
      const stats = res.data.data?.run?.statistics;
      toast.success(
        `Agent run completed: ${stats?.jobsMatched ?? 0} matched, ${stats?.draftsPrepared ?? 0} draft(s)`
      );
      await queryClient.invalidateQueries({ queryKey: ['agents'] });
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setRunningId(null);
    }
  };

  const handleDuplicate = async (agentId) => {
    try {
      await apiClient.post(`/agents/${agentId}/duplicate`);
      await queryClient.invalidateQueries({ queryKey: ['agents'] });
      toast.success('Agent duplicated');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await apiClient.delete(`/agents/${deleteId}`);
      await queryClient.invalidateQueries({ queryKey: ['agents'] });
      toast.success('Agent deleted');
      setDeleteId(null);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="My AI Agents"
        description="Recurring career monitoring agents evaluated via shared daily schedules (emails always require your approval)."
        actions={
          <Button size="sm" onClick={() => navigate('/app/agents/new')}>
            <Plus className="h-4 w-4" />
            Create Agent
          </Button>
        }
      />

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && agents.length === 0 && (
        <EmptyState
          icon={Bot}
          title="No AI monitoring agents yet"
          description="Create a recurring agent to monitor Gujarat IT jobs, government vacancies, or deadlines."
          action={
            <Button size="sm" onClick={() => navigate('/app/agents/new')}>
              Create Your First Agent
            </Button>
          }
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {agents.map((agent) => (
          <Card key={agent._id}>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    to={`/app/agents/${agent._id}`}
                    className="text-base font-semibold text-ink hover:text-accent block truncate"
                  >
                    {agent.name}
                  </Link>
                  <p className="text-xs text-ink-secondary">{agent.type?.replace(/_/g, ' ')}</p>
                </div>
                <Badge variant={agent.status === 'ACTIVE' ? 'success' : agent.status === 'FAILED' ? 'danger' : 'warning'}>
                  {agent.status}
                </Badge>
              </div>

              {agent.description && <p className="text-xs text-ink-secondary">{agent.description}</p>}

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <Badge variant="neutral">Schedule: {agent.schedule?.frequency || 'DAILY'} (IST)</Badge>
                {agent.filters?.locations?.length > 0 && (
                  <Badge variant="neutral">Cities: {agent.filters.locations.join(', ')}</Badge>
                )}
                <Badge variant="neutral">Min Match: {agent.filters?.minimumMatchScore ?? 65}%</Badge>
              </div>

              <div className="text-[11px] text-ink-muted flex justify-between pt-1 border-t border-border-subtle">
                <span>Last run: {formatIstDateTime(agent.schedule?.lastRunAt)}</span>
                <span>Next eligible: {formatIstDateTime(agent.schedule?.nextRunAt)}</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  loading={runningId === agent._id}
                  onClick={() => handleRunNow(agent._id)}
                >
                  <Play className="h-3.5 w-3.5" />
                  Run Now
                </Button>
                <Button variant="secondary" size="sm" onClick={() => handleToggle(agent)}>
                  {agent.status === 'PAUSED' ? (
                    <>
                      <Play className="h-3.5 w-3.5" /> Resume
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </>
                  )}
                </Button>
                <Button variant="ghost" size="icon" onClick={() => handleDuplicate(agent._id)} aria-label="Duplicate agent">
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setDeleteId(agent._id)} aria-label="Delete agent">
                  <Trash2 className="h-3.5 w-3.5 text-status-danger" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete AI Agent"
        message="This will remove the agent configuration and its execution history. Existing saved jobs and drafts remain untouched."
        confirmLabel="Delete Agent"
      />
    </div>
  );
}

export function CreateAgentPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [nlPrompt, setNlPrompt] = useState('');
  const [rolesInput, setRolesInput] = useState('Java Developer, Spring Boot Developer');
  const [locationsInput, setLocationsInput] = useState('Ahmedabad, Gandhinagar, Remote');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(agentConfigSchema),
    defaultValues: {
      name: 'Gujarat Backend Career Monitor',
      description: '',
      type: 'IT_JOB_MONITOR',
      enabled: true,
      schedule: { frequency: 'DAILY', preferredTime: '08:00', timezone: 'Asia/Kolkata' },
      filters: { minimumMatchScore: 70, maximumExperienceYears: 1, includeRemote: true },
      actions: {
        saveMatchingJobs: true,
        prepareApplicationDrafts: false,
        maximumDraftsPerRun: 3,
        sendNotifications: true,
        sendEmailsAutomatically: false,
      },
    },
  });

  const applyNaturalLanguage = () => {
    const lower = nlPrompt.toLowerCase();
    if (!lower.trim()) return;
    if (/gov|ojas|gpsc|gsssb/.test(lower)) setValue('type', 'GOVERNMENT_VACANCY_MONITOR');
    else setValue('type', 'IT_JOB_MONITOR');
    if (lower.includes('draft')) setValue('actions.prepareApplicationDrafts', true);
    if (lower.includes('weekly')) setValue('schedule.frequency', 'WEEKLY');
    setValue('name', nlPrompt.trim().slice(0, 50));
    toast.info('Populated configuration preview from your prompt—review fields below before creating.');
  };

  const onSubmit = async (values) => {
    try {
      const payload = {
        ...values,
        filters: {
          ...values.filters,
          roles: rolesInput.split(',').map((s) => s.trim()).filter(Boolean),
          locations: locationsInput.split(',').map((s) => s.trim()).filter(Boolean),
        },
        actions: {
          ...values.actions,
          sendEmailsAutomatically: false,
        },
      };
      const res = await apiClient.post('/agents', payload);
      await queryClient.invalidateQueries({ queryKey: ['agents'] });
      toast.success('AI Agent created');
      navigate(`/app/agents/${res.data.data?.agent?._id}`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <Link to="/app/agents" className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to My Agents
      </Link>

      <PageHeader
        title="Create Personal AI Agent"
        description="Describe what you want monitored or configure filters directly. Scheduled agents run via daily Vercel Cron batching (~08:00 IST)."
      />

      <Card>
        <CardContent className="pt-4 space-y-3">
          <p className="text-xs font-medium text-ink flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Natural Language Quick Fill
          </p>
          <Textarea
            rows={2}
            value={nlPrompt}
            onChange={(e) => setNlPrompt(e.target.value)}
            placeholder="e.g., Every morning find Java and Spring Boot fresher jobs in Ahmedabad and prepare 3 drafts..."
          />
          <Button variant="secondary" size="sm" onClick={applyNaturalLanguage}>
            Generate Configuration Preview
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-5">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Agent Name" required error={errors.name?.message} {...register('name')} />
              <Select label="Agent Type" {...register('type')}>
                {AGENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                ))}
              </Select>
            </div>

            <Input label="Target Roles (comma separated)" value={rolesInput} onChange={(e) => setRolesInput(e.target.value)} />
            <Input label="Target Locations (comma separated)" value={locationsInput} onChange={(e) => setLocationsInput(e.target.value)} />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select label="Schedule Frequency" {...register('schedule.frequency')}>
                <option value="DAILY">Daily (Shared Cron)</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MANUAL">Manual Only</option>
              </Select>
              <Input
                label="Minimum Match Score (%)"
                type="number"
                {...register('filters.minimumMatchScore', { valueAsNumber: true })}
              />
              <Input
                label="Max Experience (Years)"
                type="number"
                {...register('filters.maximumExperienceYears', { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-2 pt-2 text-xs">
              <label className="flex items-center gap-2 text-ink">
                <input type="checkbox" {...register('actions.saveMatchingJobs')} />
                Automatically save matching jobs
              </label>
              <label className="flex items-center gap-2 text-ink">
                <input type="checkbox" {...register('actions.prepareApplicationDrafts')} />
                Prepare application drafts in Approval Center (never auto-sends)
              </label>
              <label className="flex items-center gap-2 text-ink">
                <input type="checkbox" {...register('actions.sendNotifications')} />
                Send in-app / Telegram notifications
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button variant="secondary" onClick={() => navigate('/app/agents')}>Cancel</Button>
              <Button type="submit" loading={isSubmitting}>Create Agent</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function AgentDetailPage() {
  const { agentId } = useParams();
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['agent', agentId],
    queryFn: async () => {
      const res = await apiClient.get(`/agents/${agentId}`);
      return res.data.data;
    },
  });

  if (isLoading) return <div className="max-w-4xl mx-auto p-6"><LoadingSkeleton rows={3} /></div>;
  if (error) return <div className="max-w-4xl mx-auto p-6"><ErrorState message={normalizeApiError(error).message} onRetry={refetch} /></div>;

  const { agent, recentRuns = [] } = data || {};
  if (!agent) return null;

  const handleRun = async () => {
    setRunning(true);
    try {
      await apiClient.post(`/agents/${agentId}/run`);
      await queryClient.invalidateQueries({ queryKey: ['agent', agentId] });
      toast.success('Agent run completed');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <Link to="/app/agents" className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to My Agents
      </Link>

      <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{agent.name}</h1>
          <p className="text-xs text-ink-secondary mt-1">{agent.type} · {agent.status}</p>
        </div>
        <Button onClick={handleRun} loading={running}>
          <Play className="h-4 w-4" /> Run Now
        </Button>
      </div>

      <Card>
        <CardContent className="pt-4 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Execution History ({recentRuns.length})</h2>
          {recentRuns.length === 0 ? (
            <p className="text-xs text-ink-muted">No runs executed yet.</p>
          ) : (
            <div className="space-y-2">
              {recentRuns.map((run) => (
                <div key={run._id} className="rounded-lg border border-border bg-background p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-ink">{formatIstDateTime(run.startedAt)}</span>
                    <p className="text-ink-secondary mt-0.5">
                      Discovered: {run.statistics?.jobsDiscovered ?? 0} · Matched: {run.statistics?.jobsMatched ?? 0} · Drafts: {run.statistics?.draftsPrepared ?? 0}
                    </p>
                  </div>
                  <Badge variant={run.status === 'COMPLETED' ? 'success' : 'danger'}>{run.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

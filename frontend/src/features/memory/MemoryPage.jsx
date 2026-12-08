import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Brain, Check, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { formatIstDateTime } from '../../utils/formatters.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Dialog, ConfirmDialog } from '../../components/ui/Dialog.jsx';
import { Input, Select } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

const MEMORY_CATEGORIES = [
  'CAREER_GOALS',
  'TECHNICAL_SKILLS',
  'EMPLOYMENT_PREFERENCES',
  'COMPANY_PREFERENCES',
  'GOVERNMENT_INTERESTS',
  'COMMUNICATION_PREFERENCES',
  'LEARNING_GOALS',
];

export default function MemoryPage() {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [form, setForm] = useState({ category: 'CAREER_GOALS', key: '', value: '', reason: '' });

  const { data: memories = [], isLoading, error, refetch } = useQuery({
    queryKey: ['ai-memory'],
    queryFn: async () => {
      const res = await apiClient.get('/memory');
      return res.data.data?.memories || [];
    },
  });

  const { data: memPrefs } = useQuery({
    queryKey: ['ai-memory-prefs'],
    queryFn: async () => {
      const res = await apiClient.get('/memory/preferences');
      return res.data.data;
    },
  });

  const handleToggleMemory = async () => {
    try {
      const next = !(memPrefs?.aiMemoryEnabled ?? true);
      await apiClient.patch('/memory/preferences', { aiMemoryEnabled: next });
      await queryClient.invalidateQueries({ queryKey: ['ai-memory-prefs'] });
      toast.success(`Personal AI memory ${next ? 'enabled' : 'disabled'}`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/memory', form);
      await queryClient.invalidateQueries({ queryKey: ['ai-memory'] });
      setAddOpen(false);
      setForm({ category: 'CAREER_GOALS', key: '', value: '', reason: '' });
      toast.success('Memory saved');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleAction = async (id, action) => {
    try {
      if (action === 'delete') await apiClient.delete(`/memory/${id}`);
      else await apiClient.post(`/memory/${id}/${action}`);
      await queryClient.invalidateQueries({ queryKey: ['ai-memory'] });
      toast.success(`Memory ${action}d`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleClearAll = async () => {
    try {
      await apiClient.delete('/memory');
      await queryClient.invalidateQueries({ queryKey: ['ai-memory'] });
      setClearConfirm(false);
      toast.success('All AI memories cleared');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <PageHeader
        title="Personal AI Memory"
        description="Inspect, approve, edit, or delete facts remembered across conversations. Sensitive eligibility fields are never stored here."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleToggleMemory}>
              Memory: {memPrefs?.aiMemoryEnabled ?? true ? 'Enabled' : 'Disabled'}
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" /> Add Memory
            </Button>
            {memories.length > 0 && (
              <Button variant="danger" size="sm" onClick={() => setClearConfirm(true)}>
                Clear All
              </Button>
            )}
          </div>
        }
      />

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && memories.length === 0 && (
        <EmptyState
          icon={Brain}
          title="No AI memories stored"
          description="Add explicit career preferences or approve suggested memories from conversations."
        />
      )}

      <div className="space-y-3">
        {memories.map((mem) => (
          <Card key={mem._id}>
            <CardContent className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">{mem.category.replace(/_/g, ' ')}</Badge>
                  <Badge
                    variant={
                      mem.confirmationStatus === 'CONFIRMED'
                        ? 'success'
                        : mem.confirmationStatus === 'PENDING_REVIEW'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {mem.confirmationStatus}
                  </Badge>
                  <span className="text-[11px] text-ink-muted">Source: {mem.source}</span>
                </div>
                <p className="text-sm font-medium text-ink">
                  {mem.key}: <span className="font-normal text-ink-secondary">{String(mem.value)}</span>
                </p>
                {mem.reason && <p className="text-[11px] text-ink-muted">Why saved: {mem.reason} · {formatIstDateTime(mem.updatedAt)}</p>}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {mem.confirmationStatus === 'PENDING_REVIEW' && (
                  <>
                    <Button variant="primary" size="sm" onClick={() => handleAction(mem._id, 'approve')}>
                      <Check className="h-3.5 w-3.5" /> Confirm
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handleAction(mem._id, 'reject')}>
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </>
                )}
                <Button variant="ghost" size="icon" onClick={() => handleAction(mem._id, 'delete')} aria-label="Delete memory">
                  <Trash2 className="h-4 w-4 text-status-danger" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add AI Memory">
        <form onSubmit={handleAdd} className="space-y-3">
          <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {MEMORY_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </Select>
          <Input label="Key" required placeholder="e.g., preferred_city" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} />
          <Input label="Value" required placeholder="e.g., Ahmedabad or Remote" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          <Input label="Reason (Optional)" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit">Save Memory</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={clearConfirm}
        onClose={() => setClearConfirm(false)}
        onConfirm={handleClearAll}
        title="Clear All AI Memory"
        message="This will permanently delete all stored AI memory entries and invalidate cached AI context."
        confirmLabel="Clear All"
      />
    </div>
  );
}

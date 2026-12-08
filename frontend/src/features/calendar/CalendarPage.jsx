import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar as CalendarIcon, CheckCircle2, Download, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, API_BASE_URL, normalizeApiError } from '../../services/apiClient.js';
import { formatEventTimeLabel } from '../../utils/formatters.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Input, Select, Textarea } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';

const EVENT_CATEGORIES = [
  'GOVT_DEADLINE',
  'EXAM_DATE',
  'PHYSICAL_TEST',
  'ADMIT_CARD',
  'INTERVIEW',
  'ASSIGNMENT',
  'FOLLOW_UP',
  'LEARNING_TASK',
  'OTHER',
];

export default function CalendarPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'INTERVIEW',
    startAt: '',
    description: '',
    allDay: false,
  });

  const { data: events = [], isLoading, error, refetch } = useQuery({
    queryKey: ['calendar-events'],
    queryFn: async () => {
      const res = await apiClient.get('/calendar/events');
      return res.data.data?.events || [];
    },
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/calendar/events', {
        ...form,
        startAt: new Date(form.startAt).toISOString(),
      });
      await queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      setModalOpen(false);
      setForm({ title: '', category: 'INTERVIEW', startAt: '', description: '', allDay: false });
      toast.success('Calendar event added');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleToggleComplete = async (ev) => {
    try {
      await apiClient.patch(`/calendar/events/${ev._id}`, { completed: !ev.completed });
      await queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.delete(`/calendar/events/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      toast.success('Event removed');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const visible = categoryFilter ? events.filter((e) => e.category === categoryFilter) : events;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <PageHeader
        title="Career Calendar"
        description="Track government recruitment deadlines, exams, interviews, and follow-ups (Asia/Kolkata)."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Event
          </Button>
        }
      />

      <div className="max-w-xs">
        <Select label="Filter by Category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">All Categories</option>
          {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
        </Select>
      </div>

      {isLoading && <LoadingSkeleton rows={3} />}
      {error && <ErrorState message={normalizeApiError(error).message} onRetry={refetch} />}
      {!isLoading && !error && visible.length === 0 && (
        <EmptyState
          icon={CalendarIcon}
          title="No upcoming career events"
          description="Follow government deadlines or add interview reminders manually."
        />
      )}

      <div className="space-y-3">
        {visible.map((ev) => (
          <Card key={ev._id} className={ev.completed ? 'opacity-60' : ''}>
            <CardContent className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={ev.category === 'GOVT_DEADLINE' ? 'warning' : 'accent'}>
                    {ev.category.replace(/_/g, ' ')}
                  </Badge>
                  <span className="text-xs text-ink-secondary">{formatEventTimeLabel(ev)}</span>
                </div>
                <p className={`text-sm font-semibold text-ink ${ev.completed ? 'line-through' : ''}`}>
                  {ev.title}
                </p>
                {ev.description && <p className="text-xs text-ink-secondary">{ev.description}</p>}
              </div>

              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => handleToggleComplete(ev)}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {ev.completed ? 'Reopen' : 'Complete'}
                </Button>
                <a
                  href={`${API_BASE_URL}/calendar/events/${ev._id}/ics`}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs text-ink-secondary hover:text-ink"
                >
                  <Download className="h-3.5 w-3.5" /> .ics
                </a>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(ev._id)} aria-label="Delete event">
                  <Trash2 className="h-4 w-4 text-status-danger" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title="Add Career Event">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input label="Event Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </Select>
          <Input
            label="Date & Time"
            type="datetime-local"
            required
            value={form.startAt}
            onChange={(e) => setForm({ ...form, startAt: e.target.value })}
          />
          <Textarea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Event</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

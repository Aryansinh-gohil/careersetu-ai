import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  FileText,
  Landmark,
  MessageSquare,
  Plus,
  Search,
  Settings,
  SunMoon,
} from 'lucide-react';
import { Dialog } from '../ui/Dialog.jsx';
import { useUiStore } from '../../stores/uiStore.js';
import { apiClient } from '../../services/apiClient.js';

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, theme, setTheme } = useUiStore();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(id);
  }, [query]);

  const { data: itResults } = useQuery({
    queryKey: ['cmd-it-jobs', debounced],
    queryFn: async () => {
      const res = await apiClient.get('/jobs/it', { params: { q: debounced, limit: 4 } });
      return res.data.data || [];
    },
    enabled: commandPaletteOpen && debounced.length >= 2,
  });

  const { data: govResults } = useQuery({
    queryKey: ['cmd-gov-jobs', debounced],
    queryFn: async () => {
      const res = await apiClient.get('/jobs/government', { params: { q: debounced, limit: 4 } });
      return res.data.data || [];
    },
    enabled: commandPaletteOpen && debounced.length >= 2,
  });

  const go = (path) => {
    setCommandPaletteOpen(false);
    setQuery('');
    navigate(path);
  };

  const quickCommands = [
    { label: 'New AI Chat', icon: Plus, action: () => go('/app/chat') },
    { label: 'Find IT Jobs', icon: Briefcase, action: () => go('/app/jobs') },
    { label: 'Search Government Jobs', icon: Landmark, action: () => go('/app/government') },
    { label: 'Company Radar', icon: Building2, action: () => go('/app/companies') },
    { label: 'Create AI Agent', icon: Bot, action: () => go('/app/agents/new') },
    { label: 'Application Approval Center', icon: CheckSquare, action: () => go('/app/approvals') },
    { label: 'Resume Studio', icon: FileText, action: () => go('/app/resumes') },
    { label: 'Open Career Calendar', icon: Calendar, action: () => go('/app/calendar') },
    { label: 'Connect Gmail & Settings', icon: Settings, action: () => go('/app/settings/integrations') },
    {
      label: `Toggle Theme (Current: ${theme})`,
      icon: SunMoon,
      action: () => {
        setTheme(theme === 'dark' ? 'light' : 'dark');
        setCommandPaletteOpen(false);
      },
    },
  ].filter((c) => !query || c.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <Dialog
      open={commandPaletteOpen}
      onClose={() => setCommandPaletteOpen(false)}
      title="Command Palette"
      description="Quickly jump to pages, actions, or search verified jobs."
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search jobs (min 2 chars)..."
            aria-label="Command search"
            className="w-full h-9 rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        {debounced.length >= 2 && (itResults?.length > 0 || govResults?.length > 0) && (
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Matching Opportunities
            </p>
            <div className="space-y-1">
              {(itResults || []).map((job) => (
                <button
                  key={job._id}
                  onClick={() => go(`/app/jobs/${job._id}`)}
                  className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-hover"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Briefcase className="h-4 w-4 text-accent shrink-0" />
                    <span className="truncate font-medium text-ink">{job.title}</span>
                  </span>
                  <span className="text-xs text-ink-secondary ml-2 shrink-0">{job.companyName}</span>
                </button>
              ))}
              {(govResults || []).map((job) => (
                <button
                  key={job._id}
                  onClick={() => go(`/app/government/${job._id}`)}
                  className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-hover"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Landmark className="h-4 w-4 text-status-success shrink-0" />
                    <span className="truncate font-medium text-ink">{job.title}</span>
                  </span>
                  <span className="text-xs text-ink-secondary ml-2 shrink-0">{job.recruitmentBoard}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Navigation & Quick Actions
          </p>
          {quickCommands.map((cmd) => {
            const Icon = cmd.icon || MessageSquare;
            return (
              <button
                key={cmd.label}
                onClick={cmd.action}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-hover"
              >
                <Icon className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <span>{cmd.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}

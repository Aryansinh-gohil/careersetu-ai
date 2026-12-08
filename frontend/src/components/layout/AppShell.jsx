import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Bookmark,
  Bot,
  Brain,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../stores/authStore.js';
import { useUiStore } from '../../stores/uiStore.js';
import { apiClient } from '../../services/apiClient.js';
import { groupConversationsByDate } from '../../utils/formatters.js';
import { Button } from '../ui/Button.jsx';
import { ThemeToggle } from '../shared/StatusHelpers.jsx';
import { ContextPanel } from './ContextPanel.jsx';
import { CommandPalette } from './CommandPalette.jsx';
import { cn } from '../../utils/security.js';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/app/chat', label: 'AI Assistant', icon: MessageSquare },
      { to: '/app/overview', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/agents', label: 'My Agents', icon: Bot },
    ],
  },
  {
    label: 'Opportunities',
    items: [
      { to: '/app/jobs', label: 'IT Jobs', icon: Briefcase },
      { to: '/app/government', label: 'Govt Jobs', icon: Landmark },
      { to: '/app/companies', label: 'Company Radar', icon: Building2 },
      { to: '/app/saved', label: 'Saved Jobs', icon: Bookmark },
    ],
  },
  {
    label: 'Career',
    items: [
      { to: '/app/applications', label: 'Applications', icon: Send },
      { to: '/app/approvals', label: 'Approval Center', icon: CheckSquare },
      { to: '/app/resumes', label: 'Resume Studio', icon: FileText },
      { to: '/app/calendar', label: 'Career Calendar', icon: Calendar },
      { to: '/app/skills', label: 'Skill Intelligence', icon: TrendingUp },
    ],
  },
  {
    label: 'Personal',
    items: [
      { to: '/app/memory', label: 'AI Memory', icon: Brain },
      { to: '/app/notifications', label: 'Notifications', icon: Bell },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, capabilities, clearAuthSession } = useAuthStore();
  const {
    sidebarCollapsed,
    toggleSidebar,
    mobileNavOpen,
    setMobileNavOpen,
    setCommandPaletteOpen,
  } = useUiStore();

  const [historyFilter, setHistoryFilter] = useState('');

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await apiClient.get('/chat/conversations');
      return res.data.data?.conversations || [];
    },
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: async () => {
      const res = await apiClient.get('/notifications', { params: { unreadOnly: true } });
      return res.data.data || { unreadCount: 0 };
    },
    refetchInterval: 60000,
  });

  const handleNewChat = async () => {
    try {
      const res = await apiClient.post('/chat/conversations', { title: 'New Career Chat' });
      const conv = res.data.data?.conversation;
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setMobileNavOpen(false);
      navigate(conv?._id ? `/app/chat/${conv._id}` : '/app/chat');
    } catch {
      navigate('/app/chat');
    }
  };

  const handleDeleteConversation = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await apiClient.delete(`/chat/conversations/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Conversation deleted');
    } catch {
      toast.error('Failed to delete conversation');
    }
  };

  const handleLogout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // ignore network failure on logout
    } finally {
      queryClient.clear();
      clearAuthSession();
      navigate('/login');
    }
  };

  const filteredConversations = historyFilter
    ? conversations.filter((c) => c.title?.toLowerCase().includes(historyFilter.toLowerCase()))
    : conversations;

  const grouped = groupConversationsByDate(filteredConversations);

  const renderSidebarContent = (collapsed = false) => (
    <div className="flex h-full flex-col bg-surface border-r border-border select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-border">
        <Link to="/app/chat" className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <p className="text-sm font-semibold tracking-tight text-ink leading-none">
                CareerSetu AI
              </p>
              <p className="text-[11px] text-ink-muted mt-0.5">Personal AI Agent</p>
            </div>
          )}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className="hidden lg:inline-flex h-7 w-7"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden h-7 w-7"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* New Chat & Search */}
      <div className="p-2.5 space-y-2">
        <Button
          variant="primary"
          size="sm"
          onClick={handleNewChat}
          className={cn('w-full', collapsed && 'px-0 justify-center')}
          aria-label="New Chat"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed && <span>New Chat</span>}
        </Button>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="w-full flex items-center justify-between rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink hover:border-ink-muted transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              Search or command
            </span>
            <kbd className="rounded border border-border px-1.5 py-0.5 text-[10px] font-mono">
              Ctrl+K
            </kbd>
          </button>
        )}
      </div>

      {/* Navigation & History */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2 py-1 space-y-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileNavOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                      isActive
                        ? 'bg-surface-elevated text-ink border border-border'
                        : 'text-ink-secondary hover:text-ink hover:bg-surface-hover border border-transparent',
                      collapsed && 'justify-center px-0'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}

        {user?.role === 'admin' && (
          <div className="space-y-0.5">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Administration
              </p>
            )}
            <NavLink
              to="/app/admin"
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium',
                  isActive
                    ? 'bg-surface-elevated text-ink border border-border'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-hover',
                  collapsed && 'justify-center px-0'
                )
              }
            >
              <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Admin & Sources</span>}
            </NavLink>
          </div>
        )}

        {/* Grouped Conversation History */}
        {!collapsed && (
          <div className="pt-2 border-t border-border-subtle space-y-2">
            <div className="px-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Conversations
              </span>
              <input
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
                placeholder="Filter..."
                aria-label="Filter conversations"
                className="w-24 bg-transparent text-[11px] text-ink placeholder:text-ink-muted focus:outline-none text-right"
              />
            </div>

            {[
              ['Today', grouped.today],
              ['Yesterday', grouped.yesterday],
              ['Previous 7 Days', grouped.previous7Days],
              ['Older', grouped.older],
            ].map(
              ([sectionLabel, list]) =>
                list.length > 0 && (
                  <div key={sectionLabel} className="space-y-0.5">
                    <p className="px-2.5 text-[10px] text-ink-muted">{sectionLabel}</p>
                    {list.slice(0, 6).map((c) => (
                      <NavLink
                        key={c._id}
                        to={`/app/chat/${c._id}`}
                        onClick={() => setMobileNavOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors',
                            isActive
                              ? 'bg-surface-elevated text-ink'
                              : 'text-ink-secondary hover:bg-surface-hover hover:text-ink'
                          )
                        }
                      >
                        <span className="truncate pr-1">{c.title}</span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteConversation(e, c._id)}
                          aria-label={`Delete conversation ${c.title}`}
                          className="opacity-0 group-hover:opacity-100 text-ink-muted hover:text-status-danger p-0.5"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </NavLink>
                    ))}
                  </div>
                )
            )}
          </div>
        )}
      </nav>

      {/* Bottom Footer */}
      <div className="border-t border-border p-2.5 space-y-2">
        {!collapsed && (
          <div className="flex items-center justify-between rounded-lg bg-surface-elevated px-2.5 py-1.5 text-[11px]">
            <span className="flex items-center gap-1.5 text-ink-secondary">
              <Sparkles className="h-3 w-3 text-accent" aria-hidden="true" />
              {capabilities?.geminiConfigured ? 'Gemini Ready' : 'Deterministic Mode'}
            </span>
            <Link to="/app/settings/integrations" className="text-accent hover:underline">
              Integrations
            </Link>
          </div>
        )}
        <div className={cn('flex items-center justify-between gap-2', collapsed && 'flex-col')}>
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-xs font-semibold text-accent">
              {(user?.name || 'U').slice(0, 2).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-ink">{user?.name || 'User'}</p>
                <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              aria-label="Logout"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-ink">
      {/* Desktop Left Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 h-full',
          sidebarCollapsed ? 'w-16' : 'w-64'
        )}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 h-full">{renderSidebarContent(false)}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Center Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-12 shrink-0 border-b border-border bg-surface px-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="lg:hidden flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-ink-muted"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/app/approvals"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink"
            >
              <CheckSquare className="h-3.5 w-3.5 text-accent" />
              Approval Center
            </Link>
            <Link
              to="/app/notifications"
              aria-label="Notifications"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-hover text-ink-secondary hover:text-ink"
            >
              <Bell className="h-4 w-4" />
              {(notifData?.unreadCount || 0) > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-foreground">
                  {notifData.unreadCount > 9 ? '9+' : notifData.unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Right Context Panel */}
      <ContextPanel />
      <CommandPalette />
    </div>
  );
}

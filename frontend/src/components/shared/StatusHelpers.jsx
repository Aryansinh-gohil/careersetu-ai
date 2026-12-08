import { Monitor, Moon, Sun, CheckCircle2, AlertCircle, Clock, ShieldAlert } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { useUiStore } from '../../stores/uiStore.js';

export function ThemeToggle() {
  const { theme, setTheme } = useUiStore();
  const cycle = () => {
    const next = theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark';
    setTheme(next);
  };
  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={cycle}
      aria-label={`Theme: ${theme}. Click to switch`}
      title={`Theme: ${theme}`}
    >
      <Icon className="h-4 w-4" />
    </Button>
  );
}

export function VerificationBadge({ status }) {
  const map = {
    OFFICIAL_SOURCE_VERIFIED: { label: 'Official Verified', variant: 'success', icon: CheckCircle2 },
    EMPLOYER_SOURCE_VERIFIED: { label: 'Employer Verified', variant: 'success', icon: CheckCircle2 },
    THIRD_PARTY_SOURCE: { label: 'Public Feed', variant: 'accent', icon: Clock },
    UNVERIFIED: { label: 'Unverified', variant: 'warning', icon: AlertCircle },
    STALE: { label: 'Stale', variant: 'warning', icon: Clock },
    NEEDS_REVIEW: { label: 'Needs Review', variant: 'warning', icon: ShieldAlert },
    SOURCE_UNAVAILABLE: { label: 'Source Unavailable', variant: 'danger', icon: ShieldAlert },
  };
  const cfg = map[status] || { label: status || 'Unknown', variant: 'neutral', icon: AlertCircle };
  const Icon = cfg.icon;
  return (
    <Badge variant={cfg.variant}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {cfg.label}
    </Badge>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4 mb-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-xs sm:text-sm text-ink-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

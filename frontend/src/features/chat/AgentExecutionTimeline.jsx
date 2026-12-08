import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '../../components/ui/Badge.jsx';

export function AgentExecutionTimeline({
  progressEvents = [],
  activatedSkills = [],
  toolsUsed = [],
  verdict = null,
}) {
  const [expanded, setExpanded] = useState(false);

  if (!progressEvents.length && !activatedSkills.length && !toolsUsed.length) {
    return null;
  }

  const verdictBadge = (() => {
    switch (verdict) {
      case 'SUCCESS':
        return <Badge variant="success">Verified Complete</Badge>;
      case 'WAITING_FOR_APPROVAL':
        return <Badge variant="warning">Awaiting Approval</Badge>;
      case 'WAITING_FOR_INFORMATION':
        return <Badge variant="warning">Needs Profile Info</Badge>;
      case 'PARTIAL_SUCCESS':
      case 'BUDGET_EXCEEDED':
        return <Badge variant="warning">Partial Result</Badge>;
      case 'FAILED':
      case 'SOURCE_UNAVAILABLE':
        return <Badge variant="danger">Failed / Unavailable</Badge>;
      default:
        return null;
    }
  })();

  return (
    <div className="rounded-xl border border-border bg-surface-elevated/60 px-3 py-2 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 font-medium text-ink-secondary">
          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          <Cpu className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>
            Agent Execution ({activatedSkills.length || 1} skill{activatedSkills.length === 1 ? '' : 's'}
            {toolsUsed.length > 0 ? ` · ${toolsUsed.length} tool call${toolsUsed.length === 1 ? '' : 's'}` : ''})
          </span>
        </span>
        {verdictBadge}
      </button>

      {expanded && (
        <div className="mt-2.5 pt-2.5 border-t border-border space-y-2.5">
          {activatedSkills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {activatedSkills.map((skill) => (
                <Badge key={skill} variant="accent">
                  {skill}
                </Badge>
              ))}
            </div>
          )}

          {progressEvents.length > 0 && (
            <ul className="space-y-1.5" aria-label="Workflow execution steps">
              {progressEvents.map((ev, i) => {
                const statusIcon =
                  ev.status === 'RUNNING' ? (
                    <Loader2 className="h-3.5 w-3.5 text-accent animate-spin shrink-0" />
                  ) : ev.status === 'CANCELLED' ? (
                    <ShieldAlert className="h-3.5 w-3.5 text-status-danger shrink-0" />
                  ) : ev.status === 'REPLANNED' ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-status-warning shrink-0" />
                  ) : ev.status === 'PENDING' ? (
                    <Clock className="h-3.5 w-3.5 text-ink-muted shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-status-success shrink-0" />
                  );
                return (
                  <li key={`${ev.stepId}-${i}`} className="flex items-center gap-2 text-ink-secondary">
                    {statusIcon}
                    <span className="text-ink">{ev.label}</span>
                    {ev.skillName && (
                      <span className="text-[11px] text-ink-muted ml-auto">{ev.skillName}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

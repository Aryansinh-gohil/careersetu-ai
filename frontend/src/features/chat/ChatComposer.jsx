import { useRef } from 'react';
import { Paperclip, Send, Square } from 'lucide-react';
import { CHAT_MODES } from '@careersetu/shared';
import { useAuthStore } from '../../stores/authStore.js';
import { Button } from '../../components/ui/Button.jsx';

const MODE_LABELS = [
  { value: CHAT_MODES.AUTO, label: 'Auto', desc: 'Automatically selects skills & tools' },
  { value: CHAT_MODES.GENERAL_CHAT, label: 'General Chat', desc: 'Career advice & Q&A' },
  { value: CHAT_MODES.JOB_SEARCH, label: 'Job Search', desc: 'Database-first job & govt search' },
  { value: CHAT_MODES.LIVE_RESEARCH, label: 'Live Research', desc: 'Permitted external portals' },
  { value: CHAT_MODES.AGENT_MODE, label: 'Agent Mode', desc: 'Multi-step planning & drafts' },
];

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  mode,
  onModeChange,
  resumes = [],
  selectedResumeId,
  onResumeChange,
  isGenerating = false,
  onAttachClick,
}) {
  const { capabilities } = useAuthStore();
  const textareaRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.nativeEvent?.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && value.trim()) {
        onSend();
      }
    }
  };

  const handleInput = (e) => {
    onChange(e.target.value);
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-surface p-3 shadow-sm">
      <textarea
        ref={textareaRef}
        rows={2}
        value={value}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder="Ask CareerSetu AI to find Gujarat IT jobs, check government eligibility, or prepare application drafts..."
        aria-label="Message CareerSetu AI"
        className="w-full resize-none bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none max-h-44 leading-relaxed"
      />

      <div className="mt-2 pt-2 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mode}
            onChange={(e) => onModeChange(e.target.value)}
            aria-label="Chat execution mode"
            className="h-7 rounded-md border border-border bg-surface-elevated px-2 text-xs text-ink focus:outline-none focus:border-accent"
          >
            {MODE_LABELS.map((m) => {
              const disabled = m.value === CHAT_MODES.LIVE_RESEARCH && !capabilities?.liveResearchEnabled;
              return (
                <option key={m.value} value={m.value} disabled={disabled}>
                  {m.label}
                  {disabled ? ' (Disabled)' : ''}
                </option>
              );
            })}
          </select>

          {resumes.length > 0 && (
            <select
              value={selectedResumeId || ''}
              onChange={(e) => onResumeChange(e.target.value)}
              aria-label="Select resume context"
              className="h-7 max-w-[160px] rounded-md border border-border bg-surface-elevated px-2 text-xs text-ink-secondary focus:outline-none focus:border-accent"
            >
              <option value="">Default Resume</option>
              {resumes.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.title}
                </option>
              ))}
            </select>
          )}

          {onAttachClick && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={onAttachClick}
              aria-label="Upload resume PDF"
            >
              <Paperclip className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Resume</span>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline text-[11px] text-ink-muted">
            Enter to send · Shift+Enter newline
          </span>
          {isGenerating ? (
            <Button variant="danger" size="sm" onClick={onStop} aria-label="Stop generation">
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={onSend}
              disabled={!value.trim()}
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

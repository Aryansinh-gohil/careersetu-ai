import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  Copy,
  Landmark,
  MailCheck,
  Sparkles,
} from 'lucide-react';
import { CHAT_MODES } from '@careersetu/shared';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { useAuthStore } from '../../stores/authStore.js';
import { useUiStore } from '../../stores/uiStore.js';
import { getTimeGreeting } from '../../utils/formatters.js';
import { MarkdownRenderer } from '../../components/shared/MarkdownRenderer.jsx';
import { RichResponseRenderer } from './RichResponseRenderer.jsx';
import { AgentExecutionTimeline } from './AgentExecutionTimeline.jsx';
import { ChatComposer } from './ChatComposer.jsx';
import { LoadingSkeleton } from '../../components/feedback/FeedbackStates.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

const QUICK_ACTIONS = [
  'Find Java and Spring Boot jobs in Gujarat',
  'Discover DevOps internships',
  'Check government eligibility for OJAS and GPSC',
  'Prepare applications for the best Java jobs',
  'Analyze my resume',
  'Find opportunities closing this week',
  'Research software companies in Ahmedabad',
  'Create a daily job monitoring agent',
];

export default function ChatWorkspacePage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, profile } = useAuthStore();
  const { composerDrafts, setComposerDraft, clearComposerDraft } = useUiStore();

  const draftKey = conversationId || 'new';
  const input = composerDrafts[draftKey] || '';
  const [mode, setMode] = useState(CHAT_MODES.AUTO);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [pendingUserMessage, setPendingUserMessage] = useState(null);
  const [lastWorkflowMeta, setLastWorkflowMeta] = useState(null);

  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  const { data: convData, isLoading: loadingConv } = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: async () => {
      const res = await apiClient.get(`/chat/conversations/${conversationId}`);
      return res.data.data;
    },
    enabled: Boolean(conversationId),
  });

  const { data: briefingData } = useQuery({
    queryKey: ['daily-briefing'],
    queryFn: async () => {
      const res = await apiClient.get('/dashboard/briefing');
      return res.data.data?.briefing;
    },
    enabled: !conversationId,
  });

  const { data: resumes = [] } = useQuery({
    queryKey: ['resumes'],
    queryFn: async () => {
      const res = await apiClient.get('/resumes');
      return res.data.data?.resumes || [];
    },
  });

  const messages = convData?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, pendingUserMessage]);

  const handleSend = async (overrideText = null) => {
    const text = (overrideText ?? input).trim();
    if (!text || isSending) return;

    setIsSending(true);
    setPendingUserMessage(text);
    if (!overrideText) clearComposerDraft(draftKey);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let targetConvId = conversationId;
      if (!targetConvId) {
        const created = await apiClient.post('/chat/conversations', {
          title: text.slice(0, 60),
        });
        targetConvId = created.data.data?.conversation?._id;
      }

      const res = await apiClient.post(
        `/chat/conversations/${targetConvId}/messages`,
        {
          content: text,
          mode,
          resumeId: selectedResumeId || null,
          stream: false,
        },
        { signal: controller.signal }
      );

      const data = res.data.data;
      setLastWorkflowMeta({
        messageId: data?.assistantMessage?._id,
        verdict: data?.verdict,
        activatedSkills: data?.activatedSkills || [],
        progressEvents: data?.progressEvents || [],
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['conversation', targetConvId] }),
      ]);

      if (!conversationId && targetConvId) {
        navigate(`/app/chat/${targetConvId}`, { replace: true });
      }
    } catch (err) {
      if (err?.name !== 'CanceledError' && err?.code !== 'ERR_CANCELED') {
        toast.error(normalizeApiError(err).message);
      }
    } finally {
      setIsSending(false);
      setPendingUserMessage(null);
      abortRef.current = null;
    }
  };

  const handleStop = async () => {
    abortRef.current?.abort();
    if (conversationId) {
      try {
        await apiClient.post(`/chat/conversations/${conversationId}/stop`);
      } catch {
        // best effort stop
      }
    }
    setIsSending(false);
    setPendingUserMessage(null);
    toast.info('Generation stopped');
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Clipboard permission unavailable');
    }
  };

  const displayName = profile?.fullName || user?.name || 'there';

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto px-3 sm:px-6">
      <div className="flex-1 overflow-y-auto py-6 space-y-6">
        {!conversationId && !pendingUserMessage && (
          <div className="space-y-6 pt-4">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                {getTimeGreeting()}, {displayName}.
              </h1>
              <p className="text-sm text-ink-secondary">
                What would you like to accomplish in your career today?
              </p>
            </div>

            {/* Real Database Daily Briefing */}
            {briefingData && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/app/jobs')}
                  className="rounded-xl border border-border bg-surface p-3.5 text-left hover:bg-surface-hover transition-colors"
                >
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>New IT Jobs (24h)</span>
                    <Briefcase className="h-3.5 w-3.5 text-accent" />
                  </div>
                  <p className="mt-1.5 text-xl font-semibold text-ink">
                    {briefingData.itOpportunities?.newMatchingCount ?? 0}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/app/government')}
                  className="rounded-xl border border-border bg-surface p-3.5 text-left hover:bg-surface-hover transition-colors"
                >
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>Govt Notices / Closing</span>
                    <Landmark className="h-3.5 w-3.5 text-status-success" />
                  </div>
                  <p className="mt-1.5 text-xl font-semibold text-ink">
                    {briefingData.governmentRecruitment?.newNoticesCount ?? 0}{' '}
                    <span className="text-xs font-normal text-ink-muted">
                      ({briefingData.governmentRecruitment?.closingSoon?.length ?? 0} closing soon)
                    </span>
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/app/approvals')}
                  className="rounded-xl border border-border bg-surface p-3.5 text-left hover:bg-surface-hover transition-colors"
                >
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>Drafts Awaiting Approval</span>
                    <MailCheck className="h-3.5 w-3.5 text-status-warning" />
                  </div>
                  <p className="mt-1.5 text-xl font-semibold text-ink">
                    {briefingData.careerManagement?.draftsAwaitingApproval ?? 0}
                  </p>
                </button>
              </div>
            )}

            {briefingData?.integrationIssues?.length > 0 && (
              <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 flex items-start gap-2 text-xs text-ink-secondary">
                <AlertCircle className="h-4 w-4 text-status-warning shrink-0 mt-0.5" />
                <span>{briefingData.integrationIssues.join(' ')}</span>
              </div>
            )}

            {/* Quick Action Suggestions */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-muted">Suggested Actions</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {QUICK_ACTIONS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5 text-left text-xs font-medium text-ink hover:bg-surface-hover transition-colors"
                  >
                    <span className="truncate pr-2">{prompt}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-ink-muted shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {conversationId && loadingConv && <LoadingSkeleton rows={3} />}

        {/* Message List */}
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const workflowMeta =
            lastWorkflowMeta?.messageId === msg._id ? lastWorkflowMeta : null;

          return (
            <div
              key={msg._id}
              className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}
            >
              {isUser ? (
                <div className="max-w-[85%] rounded-2xl bg-surface-elevated border border-border px-4 py-2.5 text-sm text-ink">
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              ) : (
                <div className="w-full space-y-3">
                  <div className="flex items-center gap-2 text-xs text-ink-secondary">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-accent">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <span className="font-medium text-ink">CareerSetu AI</span>
                    {msg.intent && <Badge variant="neutral">{msg.intent}</Badge>}
                    {msg.modelUsed && (
                      <span className="text-[11px] text-ink-muted">{msg.modelUsed}</span>
                    )}
                  </div>

                  {(workflowMeta || msg.toolsUsed?.length > 0) && (
                    <AgentExecutionTimeline
                      progressEvents={workflowMeta?.progressEvents || []}
                      activatedSkills={workflowMeta?.activatedSkills || []}
                      toolsUsed={msg.toolsUsed || []}
                      verdict={workflowMeta?.verdict || null}
                    />
                  )}

                  <div className="pl-8 space-y-3">
                    <MarkdownRenderer content={msg.content} />

                    <RichResponseRenderer
                      cards={msg.structuredCards || []}
                      citations={msg.citations || []}
                    />

                    {msg.followUpSuggestions?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.followUpSuggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => handleSend(s)}
                            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-ink-secondary hover:text-ink hover:bg-surface-hover"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg._id, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-ink"
                      >
                        {copiedId === msg._id ? (
                          <>
                            <Check className="h-3 w-3 text-status-success" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {pendingUserMessage && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl bg-surface-elevated border border-border px-4 py-2.5 text-sm text-ink">
                {pendingUserMessage}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-ink-secondary">
              <Bot className="h-4 w-4 text-accent animate-pulse" />
              <span>Selecting skills, querying verified sources, and verifying results...</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Composer */}
      <div className="sticky bottom-0 pb-4 pt-2 bg-background">
        <ChatComposer
          value={input}
          onChange={(val) => setComposerDraft(draftKey, val)}
          onSend={() => handleSend()}
          onStop={handleStop}
          mode={mode}
          onModeChange={setMode}
          resumes={resumes}
          selectedResumeId={selectedResumeId}
          onResumeChange={setSelectedResumeId}
          isGenerating={isSending}
          onAttachClick={() => navigate('/app/resumes')}
        />
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Bot,
  Briefcase,
  Building2,
  CheckSquare,
  ExternalLink,
  Landmark,
  Mail,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { useUiStore } from '../../stores/uiStore.js';
import { safeHref } from '../../utils/security.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { VerificationBadge } from '../../components/shared/StatusHelpers.jsx';

const ALLOWED_CARD_TYPES = new Set([
  'IT_JOB',
  'GOVT_JOB',
  'COMPANY',
  'APPLICATION_DRAFT',
  'AGENT_CONFIG',
]);

export function RichResponseRenderer({ cards = [], citations = [] }) {
  const navigate = useNavigate();
  const { openContextPanel } = useUiStore();
  const [savingId, setSavingId] = useState(null);
  const [draftingId, setDraftingId] = useState(null);

  const handleSave = async (jobId, jobKind) => {
    setSavingId(jobId);
    try {
      const endpoint = jobKind === 'GOVERNMENT' ? `/jobs/government/${jobId}/save` : `/jobs/it/${jobId}/save`;
      await apiClient.post(endpoint);
      toast.success('Saved to your opportunities');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setSavingId(null);
    }
  };

  const handlePrepareDraft = async (jobId) => {
    setDraftingId(jobId);
    try {
      await apiClient.post('/applications/draft', { jobId });
      toast.success('Application draft created in Approval Center');
      navigate('/app/approvals');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setDraftingId(null);
    }
  };

  const validCards = (cards || []).filter((c) => c && ALLOWED_CARD_TYPES.has(c.cardType));

  return (
    <div className="space-y-3">
      {validCards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {validCards.map((card, idx) => {
            if (card.cardType === 'IT_JOB') {
              const applyHref = safeHref(card.officialApplicationUrl || card.sourceUrl);
              return (
                <div
                  key={`it-${card._id}-${idx}`}
                  className="rounded-xl border border-border bg-surface p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-secondary flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-accent shrink-0" />
                        <span className="truncate">{card.companyName}</span>
                      </p>
                      <h4 className="text-sm font-semibold text-ink truncate mt-0.5">{card.title}</h4>
                    </div>
                    {typeof card.matchScore === 'number' && (
                      <Badge variant="accent">{card.matchScore}% match</Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] text-ink-secondary">
                    <Badge variant="neutral">{card.location || 'Unspecified'}</Badge>
                    <Badge variant="neutral">{card.employmentType || 'FULL_TIME'}</Badge>
                    {card.verificationStatus && <VerificationBadge status={card.verificationStatus} />}
                  </div>

                  {card.requiredSkills?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {card.requiredSkills.slice(0, 5).map((s) => (
                        <span
                          key={s}
                          className="rounded bg-surface-elevated px-1.5 py-0.5 text-[11px] text-ink-secondary"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openContextPanel('IT_JOB', card)}
                    >
                      Details
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={savingId === card._id}
                      onClick={() => handleSave(card._id, 'IT')}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Save
                    </Button>
                    {card.verifiedRecruitmentEmail && (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={draftingId === card._id}
                        onClick={() => handlePrepareDraft(card._id)}
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Draft
                      </Button>
                    )}
                    {applyHref && (
                      <a
                        href={applyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-accent hover:underline ml-auto"
                      >
                        Apply <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            }

            if (card.cardType === 'GOVT_JOB') {
              const srcHref = safeHref(card.officialNotificationUrl || card.officialSourceUrl);
              return (
                <div
                  key={`gov-${card._id}-${idx}`}
                  className="rounded-xl border border-border bg-surface p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-secondary flex items-center gap-1.5">
                        <Landmark className="h-3.5 w-3.5 text-status-success shrink-0" />
                        <span className="truncate">{card.recruitmentBoard}</span>
                      </p>
                      <h4 className="text-sm font-semibold text-ink line-clamp-2 mt-0.5">{card.title}</h4>
                    </div>
                    <Badge variant="neutral">{card.advertisementNumber}</Badge>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {card.eligibilityStatus && (
                      <Badge
                        variant={
                          card.eligibilityStatus === 'ELIGIBLE'
                            ? 'success'
                            : card.eligibilityStatus === 'NOT_ELIGIBLE'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {card.eligibilityStatus.replace(/_/g, ' ')}
                      </Badge>
                    )}
                    {card.applicationEndDate && (
                      <Badge variant="neutral">Deadline: {card.applicationEndDate}</Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openContextPanel('GOVT_JOB', card)}
                    >
                      Inspect Eligibility
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={savingId === card._id}
                      onClick={() => handleSave(card._id, 'GOVERNMENT')}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Save
                    </Button>
                    {srcHref && (
                      <a
                        href={srcHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-accent hover:underline ml-auto"
                      >
                        Official Notice <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            }

            if (card.cardType === 'COMPANY') {
              return (
                <div
                  key={`comp-${card._id}-${idx}`}
                  className="rounded-xl border border-border bg-surface p-3.5 space-y-2"
                >
                  <p className="text-sm font-semibold text-ink flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-accent" />
                    {card.name}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {(card.gujaratLocations || []).join(', ') || 'Location unspecified'} ·{' '}
                    {card.hiringStatus?.replace(/_/g, ' ')}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/app/companies/${card._id}`)}
                  >
                    View Company
                  </Button>
                </div>
              );
            }

            if (card.cardType === 'APPLICATION_DRAFT') {
              return (
                <div
                  key={`draft-${card._id}-${idx}`}
                  className="rounded-xl border border-status-warning/40 bg-status-warning/5 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5 text-status-warning" />
                      Draft Awaiting Approval
                    </p>
                    <Badge variant="warning">{card.status}</Badge>
                  </div>
                  <p className="text-sm font-medium text-ink">{card.jobTitle} — {card.companyName}</p>
                  <p className="text-xs text-ink-secondary truncate">To: {card.recipientEmail}</p>
                  <Button variant="primary" size="sm" onClick={() => navigate('/app/approvals')}>
                    Review &amp; Approve
                  </Button>
                </div>
              );
            }

            if (card.cardType === 'AGENT_CONFIG') {
              return (
                <div
                  key={`agent-${card._id}-${idx}`}
                  className="rounded-xl border border-accent/30 bg-accent/5 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-ink flex items-center gap-1.5">
                      <Bot className="h-4 w-4 text-accent" />
                      {card.name}
                    </p>
                    <Badge variant="success">{card.status}</Badge>
                  </div>
                  <p className="text-xs text-ink-secondary">{card.type?.replace(/_/g, ' ')}</p>
                  <Button variant="secondary" size="sm" onClick={() => navigate(`/app/agents/${card._id}`)}>
                    Manage Agent
                  </Button>
                </div>
              );
            }

            return null;
          })}
        </div>
      )}

      {citations?.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-ink-muted mr-1">Verified sources:</span>
          {citations.map((c, idx) => {
            const href = safeHref(c.url);
            if (!href) return null;
            return (
              <a
                key={`${href}-${idx}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] text-ink-secondary hover:text-ink"
              >
                <span>{c.sourceName || c.title}</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

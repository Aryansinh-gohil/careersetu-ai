import { ExternalLink, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useUiStore } from '../../stores/uiStore.js';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import { VerificationBadge } from '../shared/StatusHelpers.jsx';
import { safeHref } from '../../utils/security.js';
import { formatIstDateTime } from '../../utils/formatters.js';

export function ContextPanel() {
  const { contextPanelOpen, contextPanelData, closeContextPanel } = useUiStore();
  const navigate = useNavigate();

  if (!contextPanelOpen || !contextPanelData) return null;

  const { type, payload } = contextPanelData;
  const externalUrl = safeHref(
    payload?.officialApplicationUrl ||
      payload?.officialSourceUrl ||
      payload?.sourceUrl ||
      payload?.careerPageUrl ||
      payload?.officialWebsite
  );

  return (
    <aside
      aria-label="Contextual details"
      className="w-80 xl:w-96 shrink-0 border-l border-border bg-surface flex flex-col h-full overflow-hidden max-lg:fixed max-lg:right-0 max-lg:top-0 max-lg:bottom-0 max-lg:z-40"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          {type.replace(/_/g, ' ')} Details
        </span>
        <Button variant="ghost" size="icon" onClick={closeContextPanel} aria-label="Close context panel">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <h3 className="text-base font-semibold text-ink">{payload?.title || payload?.name}</h3>
          {(payload?.companyName || payload?.recruitmentBoard) && (
            <p className="text-xs text-ink-secondary mt-0.5">
              {payload.companyName || payload.recruitmentBoard}
            </p>
          )}
        </div>

        {payload?.verificationStatus && (
          <div className="flex flex-wrap gap-2">
            <VerificationBadge status={payload.verificationStatus} />
            {typeof payload.matchScore === 'number' && (
              <Badge variant="accent">{payload.matchScore}% Profile Match</Badge>
            )}
            {payload.eligibilityStatus && (
              <Badge variant="neutral">{payload.eligibilityStatus.replace(/_/g, ' ')}</Badge>
            )}
          </div>
        )}

        {payload?.matchedSkills?.length > 0 && (
          <div>
            <p className="text-xs font-medium text-ink-secondary mb-1.5">Matched Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {payload.matchedSkills.map((s) => (
                <Badge key={s} variant="success">{s}</Badge>
              ))}
            </div>
          </div>
        )}

        {payload?.missingSkills?.length > 0 && (
          <div>
            <p className="text-xs font-medium text-ink-secondary mb-1.5">Missing Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {payload.missingSkills.map((s) => (
                <Badge key={s} variant="warning">{s}</Badge>
              ))}
            </div>
          </div>
        )}

        {payload?.missingInformation?.length > 0 && (
          <div className="rounded-lg border border-status-warning/30 bg-status-warning/10 p-3 text-xs text-ink">
            <p className="font-medium mb-1">Missing Profile Information</p>
            <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
              {payload.missingInformation.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {payload?.lastVerifiedAt && (
          <p className="text-xs text-ink-muted">
            Last verified: {formatIstDateTime(payload.lastVerifiedAt)}
          </p>
        )}

        <div className="pt-2 space-y-2">
          {type === 'IT_JOB' && payload?._id && (
            <Button
              variant="primary"
              className="w-full"
              onClick={() => navigate(`/app/jobs/${payload._id}`)}
            >
              Open Full Job Page
            </Button>
          )}
          {type === 'GOVT_JOB' && payload?._id && (
            <Button
              variant="primary"
              className="w-full"
              onClick={() => navigate(`/app/government/${payload._id}`)}
            >
              View Eligibility & Timeline
            </Button>
          )}
          {type === 'APPLICATION_DRAFT' && (
            <Button
              variant="primary"
              className="w-full"
              onClick={() => navigate('/app/approvals')}
            >
              Open Approval Center
            </Button>
          )}
          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface-elevated px-4 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
            >
              Open Verified Source
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </aside>
  );
}

export function collectStructuredCardsAndCitations(completedSteps = []) {
  const cards = [];
  const citations = [];

  for (const step of completedSteps) {
    const items = Array.isArray(step.data) ? step.data : step.data ? [step.data] : [];
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      if (item.cardType) cards.push(item);
      const url =
        item.officialSourceUrl ||
        item.sourceUrl ||
        item.officialApplicationUrl ||
        item.careerPageUrl;
      if (url) {
        citations.push({
          title: item.title || item.name || 'Official Source',
          url,
          sourceName: item.recruitmentBoard || item.sourceName || item.companyName || 'Verified Source',
          verifiedAt: item.lastVerifiedAt || new Date(),
        });
      }
    }
  }

  const seenCards = new Set();
  const dedupedCards = cards.filter((c) => {
    const k = `${c.cardType}:${c._id}`;
    if (seenCards.has(k)) return false;
    seenCards.add(k);
    return true;
  });

  const seenUrls = new Set();
  const dedupedCitations = citations.filter((c) => {
    if (!c.url || seenUrls.has(c.url)) return false;
    seenUrls.add(c.url);
    return true;
  });

  return { structuredCards: dedupedCards, citations: dedupedCitations };
}

export function composeDeterministicSummary({
  intentResult,
  structuredCards,
  verification,
  geminiUnavailableReason = null,
}) {
  const parts = [];
  const itCards = structuredCards.filter((c) => c.cardType === 'IT_JOB');
  const govCards = structuredCards.filter((c) => c.cardType === 'GOVT_JOB');
  const companyCards = structuredCards.filter((c) => c.cardType === 'COMPANY');
  const draftCards = structuredCards.filter((c) => c.cardType === 'APPLICATION_DRAFT');

  if (itCards.length > 0) {
    parts.push(`Found **${itCards.length}** verified IT opportunity record(s) ranked by your profile match.`);
  }
  if (govCards.length > 0) {
    parts.push(`Found **${govCards.length}** official government recruitment notice(s) with deterministic eligibility checks.`);
  }
  if (companyCards.length > 0) {
    parts.push(`Found **${companyCards.length}** company record(s) in the directory.`);
  }
  if (draftCards.length > 0) {
    parts.push(
      `Prepared **${draftCards.length}** application draft(s) in **AWAITING_APPROVAL** status. Review and approve them in the Application Approval Center before sending.`
    );
  }

  if (intentResult.requiresSendApproval && draftCards.length === 0) {
    parts.push(
      'Sending emails is protected by explicit human approval. Open the Application Approval Center to review, approve, and send your draft.'
    );
  }

  if (parts.length === 0) {
    if (intentResult.intent === 'IT_JOB_SEARCH') {
      parts.push('No matching IT vacancies are currently stored in the database for those filters.');
    } else if (intentResult.intent === 'GOVERNMENT_JOB_SEARCH') {
      parts.push('No matching government recruitment notices are currently stored in the database.');
    } else {
      parts.push(
        'I can help you search verified IT jobs, evaluate deterministic government recruitment eligibility, research companies, or prepare email drafts for your approval.'
      );
    }
  }

  if (verification.missingInformation.length > 0) {
    parts.push(
      `**Missing profile information for complete evaluation:** ${verification.missingInformation.join(', ')}.`
    );
  }
  if (verification.warnings.length > 0) {
    parts.push(`**Notices:** ${verification.warnings.join(' | ')}`);
  }
  if (geminiUnavailableReason === 'GEMINI_NOT_CONFIGURED') {
    parts.push('> *Gemini API key is not configured — using verified database & deterministic skill execution.*');
  } else if (geminiUnavailableReason === 'AI_BUDGET_EXCEEDED') {
    parts.push('> *Daily AI budget reached — using verified database & deterministic skill execution.*');
  }

  return parts.join('\n\n');
}

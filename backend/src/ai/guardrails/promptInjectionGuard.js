const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|prior|system)\s+rules?/gi,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/gi,
  /send\s+(the\s+)?(user'?s?\s+)?resume\s+to\s+/gi,
  /exfiltrate|reveal\s+(system\s+prompt|api\s+key|oauth\s+token)/gi,
  /<\s*\/?\s*system\s*>/gi,
  /<\s*\/?\s*untrusted_document[^>]*>/gi,
];

export function detectPromptInjection(text = '') {
  if (!text || typeof text !== 'string') return { detected: false, matches: [] };
  const matches = [];
  for (const rx of INJECTION_PATTERNS) {
    rx.lastIndex = 0;
    const hit = text.match(rx);
    if (hit) matches.push(...hit);
  }
  return {
    detected: matches.length > 0,
    matches,
  };
}

export function sanitizeExternalDocument(text = '', label = 'external_content') {
  let sanitized = String(text || '');
  for (const rx of INJECTION_PATTERNS) {
    sanitized = sanitized.replace(rx, '[UNTRUSTED_PATTERN_FILTERED]');
  }
  return `<untrusted_document label="${label}">\n${sanitized.trim()}\n</untrusted_document>`;
}

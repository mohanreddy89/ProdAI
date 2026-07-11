export type SectionKey = 'build-first' | 'then-build' | 'next-sprint' | 'later';

export type FollowUpCommand =
  | { type: 'move';           fragment: string; section: SectionKey }
  | { type: 'delay';          fragment: string }
  | { type: 'push-all' }
  | { type: 'generate-prd';   fragment: string }
  | { type: 'show-all' }
  | { type: 'explain';        fragment: string }
  | { type: 'slash-prd' }
  | { type: 'slash-stories' }
  | { type: 'slash-jira' }
  | { type: 'needs-classify'; text: string };

const SECTION_MAP: Record<string, SectionKey> = {
  'later':       'later',
  'next sprint': 'next-sprint',
  'next':        'next-sprint',
  'now':         'build-first',
  'first':       'build-first',
  'build first': 'build-first',
  'then build':  'then-build',
};

export function parseFollowUp(text: string): FollowUpCommand {
  const lower = text.trim().toLowerCase();

  // ── Slash commands — always deterministic, bypass classifier ─────────────
  if (lower === '/prd'     || lower.startsWith('/prd '))     return { type: 'slash-prd' };
  if (lower === '/stories' || lower.startsWith('/stories ')) return { type: 'slash-stories' };
  if (lower === '/jira'    || lower.startsWith('/jira '))    return { type: 'slash-jira' };

  // ── Move ─────────────────────────────────────────────────────────────────
  const moveMatch = lower.match(
    /^move\s+(.+?)\s+to\s+(later|next sprint|next|now|first|build first|then build)/,
  );
  if (moveMatch) {
    return {
      type: 'move',
      fragment: moveMatch[1].trim(),
      section: SECTION_MAP[moveMatch[2]] || 'later',
    };
  }

  // ── Delay ────────────────────────────────────────────────────────────────
  const delayMatch = lower.match(/^(?:delay|push back|deprioritize|defer)\s+(.+)/);
  if (delayMatch) return { type: 'delay', fragment: delayMatch[1].trim() };

  // ── Push all ─────────────────────────────────────────────────────────────
  if (/^(?:push all|push everything|send all to jira|push all to jira)/.test(lower)) {
    return { type: 'push-all' };
  }

  // ── Generate PRD — lenient: "generate PRD", "generate the PRD",
  //    "create a PRD for X", "write the product requirements" ───────────────
  const prdDirectMatch = lower.match(
    /^(?:generate|create|write|draft)\s+(?:the\s+|a\s+)?(?:prd|product\s+requirements?|product\s+spec|spec)\s*(?:for\s+)?(.+)?/,
  );
  if (prdDirectMatch) {
    return { type: 'generate-prd', fragment: (prdDirectMatch[1] || '').trim() };
  }

  // Also catch "Generate the PRD" at the END of a longer structured write-up
  const prdEndMatch = lower.match(
    /(?:generate|create|write|draft)\s+(?:the\s+|a\s+)?(?:prd|product\s+requirements?|product\s+spec)\s*[.!]?\s*$/,
  );
  if (prdEndMatch) return { type: 'generate-prd', fragment: '' };

  // ── Show all ─────────────────────────────────────────────────────────────
  if (/^show (?:all|more|everything)|^expand later|^see all/.test(lower)) {
    return { type: 'show-all' };
  }

  // ── Explain ──────────────────────────────────────────────────────────────
  const explainMatch = lower.match(/^(?:why|explain|tell me about|what is)\s+(.+)/);
  if (explainMatch) return { type: 'explain', fragment: explainMatch[1].trim() };

  // ── Everything else → LLM classifier in CanvasView ───────────────────────
  return { type: 'needs-classify', text: text.trim() };
}

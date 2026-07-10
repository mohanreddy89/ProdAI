export type SectionKey = 'build-first' | 'then-build' | 'next-sprint' | 'later';

export type FollowUpCommand =
  | { type: 'move';         fragment: string; section: SectionKey }
  | { type: 'delay';        fragment: string }
  | { type: 'push-all' }
  | { type: 'generate-prd'; fragment: string }
  | { type: 'show-all' }
  | { type: 'explain';      fragment: string }
  | { type: 'ai';           text: string };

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

  const moveMatch = lower.match(
    /^move\s+(.+?)\s+to\s+(later|next sprint|next|now|first|build first|then build)/
  );
  if (moveMatch) {
    return {
      type: 'move',
      fragment: moveMatch[1].trim(),
      section: SECTION_MAP[moveMatch[2]] || 'later',
    };
  }

  const delayMatch = lower.match(/^(?:delay|push back|deprioritize|defer)\s+(.+)/);
  if (delayMatch) return { type: 'delay', fragment: delayMatch[1].trim() };

  if (/^(?:push all|push everything|send all to jira|push all to jira)/.test(lower)) {
    return { type: 'push-all' };
  }

  const prdMatch = lower.match(/^generate\s+(?:prd|spec)\s+(?:for\s+)?(.+)/);
  if (prdMatch) return { type: 'generate-prd', fragment: prdMatch[1].trim() };

  if (/^show (?:all|more|everything)|^expand later|^see all/.test(lower)) {
    return { type: 'show-all' };
  }

  const explainMatch = lower.match(/^(?:why|explain|tell me about|what is)\s+(.+)/);
  if (explainMatch) return { type: 'explain', fragment: explainMatch[1].trim() };

  return { type: 'ai', text: text.trim() };
}

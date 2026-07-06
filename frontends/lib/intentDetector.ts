export type IntentType = 'feedback_input' | 'question' | 'mixed' | 'command';

export interface IntentResult {
  type: IntentType;
  feedbackItems: string[];
  question: string | null;
  command: string | null;
}

// Only matches explicit imperative generate/create commands — NOT bare words like "export" or "share"
// that commonly appear inside feedback text.
const COMMAND_PATTERNS =
  /\b(generate|create|write|draft|make)\s+(a\s+)?(prd|roadmap|product spec|dev tickets?|user stor(ies|y)?)|push\s+(to\s+)?jira\b/i;

const QUESTION_PATTERNS =
  /what should (we|i) build|which feature|help me priorit|what('s| is) the (best|top|main)|should we (build|add|focus)|how do (we|i)|recommend.{0,30}feature|suggest.{0,30}build|what are the (top|main|best)|what('s| is) (our|my) (biggest|main|top)/i;

export function detectIntent(input: string): IntentResult {
  const lines = input.trim().split('\n').map(l => l.trim()).filter(Boolean);

  const hasCommand  = COMMAND_PATTERNS.test(input);
  const hasQuestion = QUESTION_PATTERNS.test(input);

  // Feedback lines: non-empty, longer than 20 chars, not themselves a question/command
  const feedbackLines = lines.filter(line =>
    line.length > 20 &&
    !QUESTION_PATTERNS.test(line) &&
    !COMMAND_PATTERNS.test(line)
  );
  const hasFeedback = feedbackLines.length > 0;

  // Feedback always wins over command detection — multi-line feedback pasted alongside
  // incidental command-like words (e.g. "export crashes the app") still runs the pipeline.
  if (hasFeedback && hasCommand) {
    return { type: 'feedback_input', feedbackItems: feedbackLines, question: null, command: null };
  }

  if (hasCommand) {
    return { type: 'command', feedbackItems: [], question: null, command: input };
  }

  if (hasFeedback && hasQuestion) {
    return { type: 'mixed', feedbackItems: feedbackLines, question: input, command: null };
  }

  if (hasFeedback) {
    return { type: 'feedback_input', feedbackItems: feedbackLines, question: null, command: null };
  }

  return { type: 'question', feedbackItems: [], question: input, command: null };
}

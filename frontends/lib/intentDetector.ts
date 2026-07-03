export type IntentType = 'feedback_input' | 'question' | 'mixed' | 'command';

export interface IntentResult {
  type: IntentType;
  feedbackItems: string[];
  question: string | null;
  command: string | null;
}

const QUESTION_PATTERNS = /what should (we|i) build|which feature|help me priorit|what('s| is) the|should we|how do (we|i)|recommend|suggest|analys[ei]|what are the/i;

const COMMAND_PATTERNS = /generate (prd|roadmap|spec|tickets?)|create (roadmap|prd|spec)|push to jira|export|share/i;

export function detectIntent(input: string): IntentResult {
  const lines = input.trim().split('\n').map(l => l.trim()).filter(Boolean);

  const hasQuestion = QUESTION_PATTERNS.test(input);
  const hasCommand  = COMMAND_PATTERNS.test(input);

  const feedbackLines = lines.filter(line =>
    line.length > 20 &&
    !QUESTION_PATTERNS.test(line) &&
    !COMMAND_PATTERNS.test(line)
  );

  const hasFeedback = feedbackLines.length > 0;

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

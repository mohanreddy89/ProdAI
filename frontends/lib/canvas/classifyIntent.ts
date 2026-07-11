import { aiApi } from '@/lib/api';

export type IntentLabel =
  | 'generate_prd'
  | 'generate_user_stories'
  | 'push_to_jira'
  | 'refine_priority'
  | 'general_question';

export interface ClassifyResult {
  intent: IntentLabel;
  confidence: 'high' | 'medium' | 'low';
  fragment?: string; // specific feature name if mentioned
}

const VALID_INTENTS: IntentLabel[] = [
  'generate_prd', 'generate_user_stories', 'push_to_jira', 'refine_priority', 'general_question',
];

const CLASSIFY_SYSTEM = `You are an intent classifier for ProdAI, a product management tool.

Classify the user's input into exactly one intent label plus a confidence level.

INTENT LABELS:
- generate_prd: User wants to generate a Product Requirements Document.
  HIGH signals: explicit "generate/create/write/draft PRD", structured requirement write-up containing
  any combination of (problem statement, proposed solution, success metrics, team size, timeline),
  "spec this out", "document this", "write this up as a PRD", "turn this into a PRD".
  MEDIUM signals: mentions a feature with some context but doesn't explicitly ask for a document.
  NOTE: A long structured input ending with "Generate the PRD" or "Create a PRD" is HIGH confidence.

- generate_user_stories: User wants user stories. Signals: "user stories", "write stories for", "as a user".

- push_to_jira: User wants tickets pushed to Jira. Signals: "push to jira", "create jira tickets", "send to jira".

- refine_priority: User wants to change ordering/priority of something. Signals: "make this higher priority",
  "lower the effort", "swap these", "change the score".

- general_question: Conversational question or discussion. This is the DEFAULT when nothing else fits clearly.

CONFIDENCE:
- high: Clear, unambiguous intent. Act immediately without asking.
- medium: Plausible but could also be general_question. Show a confirmation chip before acting.
- low: Very unclear. Answer conversationally, do not generate any document.

FRAGMENT: If the input references a specific feature by name, extract it (e.g. "Bulk Export", "Dark Mode").
Return null if no specific feature is named.

Respond ONLY with valid JSON — no markdown fences, no explanation:
{"intent": "...", "confidence": "high|medium|low", "fragment": "feature name or null"}`;

export async function classifyIntent(text: string): Promise<ClassifyResult> {
  try {
    const { content } = await aiApi.chat(
      [
        { role: 'system', content: CLASSIFY_SYSTEM },
        { role: 'user',   content: text.slice(0, 2500) },
      ],
      0.0,
    );

    const raw    = content.replace(/```(?:json)?\n?|\n?```/g, '').trim();
    const parsed = JSON.parse(raw);

    const intent: IntentLabel = VALID_INTENTS.includes(parsed.intent)
      ? parsed.intent
      : 'general_question';

    const confidence: 'high' | 'medium' | 'low' = ['high', 'medium', 'low'].includes(parsed.confidence)
      ? parsed.confidence
      : 'low';

    const fragment: string | undefined =
      parsed.fragment && parsed.fragment !== 'null' && parsed.fragment !== null
        ? String(parsed.fragment)
        : undefined;

    return { intent, confidence, fragment };
  } catch {
    return { intent: 'general_question', confidence: 'low' };
  }
}

import { supabase } from '../../supabase';
import { callCerebras, CerebrasMessage } from '../../cerebrasCaller';

// ── Stage ordering ─────────────────────────────────────────────────────────────

export const STRATEGIC_STAGES = [
  'analysis',
  'recommendations',
  'roadmap',
  'spec',
  'prd',
  'handoff',
  'jira',
  'outcomes',
] as const;

export const QUICK_STAGES = ['prd', 'jira'] as const;

export type StrategicStage = typeof STRATEGIC_STAGES[number];
export type QuickStage = typeof QUICK_STAGES[number];
export type StageName = StrategicStage | QuickStage;

// ── Public types ───────────────────────────────────────────────────────────────

export interface StageResult {
  stageId: string;
  stageName: string;
  output: Record<string, unknown>;
  aiSummary: string;
}

export interface WorkflowContextEntry {
  id: string;
  sessionId: string;
  stageName: string;
  inputData: Record<string, unknown> | null;
  outputData: Record<string, unknown> | null;
  aiSummary: string | null;
  createdAt: string;
}

// ── Prompt builder ─────────────────────────────────────────────────────────────

function buildPriorSummary(priorContexts: WorkflowContextEntry[]): string {
  if (priorContexts.length === 0) return 'No prior stages completed.';
  return priorContexts
    .map((ctx) => `[${ctx.stageName}]: ${ctx.aiSummary ?? '(no summary)'}`)
    .join('\n');
}

function buildStageMessages(
  stageName: string,
  userInput: Record<string, unknown>,
  priorContexts: WorkflowContextEntry[]
): CerebrasMessage[] {
  const prior = buildPriorSummary(priorContexts);
  const inputStr = Object.keys(userInput).length > 0
    ? JSON.stringify(userInput, null, 2)
    : 'Use the prior context above to proceed.';

  const systemPrompts: Record<string, string> = {
    analysis: `You are a senior product analyst. Analyze the customer feedback provided and extract structured insights.
Output ONLY valid JSON with these fields:
- summary (string): 2-3 sentence executive summary
- key_themes (string[]): top recurring themes
- top_pain_points (string[]): most impactful pain points
- top_feature_requests (string[]): most requested features
- sentiment_breakdown (object): { positive: number, negative: number, neutral: number } (percentages 0–100)
- critical_issues (string[]): issues needing immediate attention`,

    recommendations: `You are a senior product manager. Prior analysis context:
${prior}

Generate RICE-scored feature recommendations.
Output ONLY valid JSON: an array of objects, each with:
- rank (number)
- feature (string)
- description (string)
- category (string): Stability | Performance | UX | Enhancement | Cosmetic
- priority (string): Critical | High | Medium | Low
- rice_score (number)
- reach (number 1–10)
- impact (number 1–10)
- confidence (number 1–10)
- effort (number 1–10)
- reasoning (string)
- estimated_time (string)
- success_metrics (string[])`,

    roadmap: `You are a product roadmap strategist. Prior context:
${prior}

Organise features into a Now / Next / Later roadmap.
Output ONLY valid JSON with:
- now (array): features to ship immediately — each { title, feature_ref, priority, rice_score, rationale }
- next (array): next quarter features — same shape
- later (array): future features — same shape`,

    spec: `You are a senior product manager writing a product specification. Prior context:
${prior}

Write a detailed spec.
Output ONLY valid JSON with:
- title (string)
- overview (string)
- user_stories (array): each { role, action, benefit }
- acceptance_criteria (string[])
- technical_requirements (string[])
- out_of_scope (string[])`,

    prd: `You are a product manager writing a Product Requirements Document. Prior context:
${prior}

Write a comprehensive PRD.
Output ONLY valid JSON with:
- title (string)
- executive_summary (string)
- problem_statement (string)
- target_users (string)
- success_metrics (string[])
- features (array): each { name, description, priority, user_stories (string[]) }
- timeline (string)
- risks (string[])`,

    handoff: `You are a technical PM writing a developer handoff document. Prior context:
${prior}

Create a developer handoff.
Output ONLY valid JSON with:
- title (string)
- technical_overview (string)
- api_contracts (array): each { endpoint, method, request_shape, response_shape }
- implementation_notes (string[])
- edge_cases (string[])
- testing_requirements (string[])`,

    jira: `You are a PM generating Jira-ready tickets. Prior context:
${prior}

Generate dev-ready Jira tickets.
Output ONLY valid JSON: an array of ticket objects, each with:
- title (string)
- description (string)
- issue_type (string): Story | Bug | Task | Epic
- priority (string): Highest | High | Medium | Low | Lowest
- story_points (number 1–13)
- labels (string[])
- acceptance_criteria (string[])`,

    outcomes: `You are a product analyst defining success metrics. Prior context:
${prior}

Define outcome tracking for this feature set.
Output ONLY valid JSON with:
- success_metrics (array): each { metric, baseline, target, measurement_method }
- review_cadence (string): e.g. "Weekly for first 30 days, then monthly"
- leading_indicators (string[])
- lagging_indicators (string[])`,
  };

  const systemContent = systemPrompts[stageName]
    ?? `Process the input for stage "${stageName}" and output structured JSON.`;

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: inputStr },
  ];
}

// ── Summary extractor ──────────────────────────────────────────────────────────

function extractSummary(output: Record<string, unknown>, raw: string): string {
  if (typeof output.summary === 'string') return output.summary.slice(0, 400);
  if (typeof output.executive_summary === 'string') return output.executive_summary.slice(0, 400);
  if (typeof output.technical_overview === 'string') return output.technical_overview.slice(0, 400);
  if (typeof output.title === 'string') return output.title;
  if (Array.isArray(output) && output.length > 0) {
    const first = output[0] as Record<string, unknown>;
    if (typeof first.feature === 'string') return `${output.length} recommendations generated`;
    if (typeof first.title === 'string') return `${output.length} items generated`;
  }
  return raw.slice(0, 400);
}

// ── JSON parser that tolerates markdown code fences ───────────────────────────

function parseJsonOutput(raw: string): Record<string, unknown> {
  const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    const parsed = JSON.parse(stripped);
    if (Array.isArray(parsed)) return { items: parsed };
    return parsed as Record<string, unknown>;
  } catch {
    return { raw };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// ── WorkflowEngine ─────────────────────────────────────────────────────────────

export class WorkflowEngine {
  async executeStage(
    sessionId: string,
    stageName: string,
    userInput: Record<string, unknown>
  ): Promise<StageResult> {
    // 1. Verify session exists
    const { data: session, error: sessionError } = await supabase
      .from('workflow_sessions')
      .select('id, mode, status')
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    if (session.status === 'failed') {
      throw new Error(`Session ${sessionId} has already failed`);
    }

    // 2. Load prior stage context for prompt injection
    const priorContexts = await this.getSessionContext(sessionId);

    // 3. Build prompt
    const messages = buildStageMessages(stageName, userInput, priorContexts);

    // 4. Call Cerebras — max 2 attempts before marking session failed
    let aiContent: string | null = null;
    let lastError: Error = new Error('Unknown error');

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        aiContent = await callCerebras(messages, { temperature: 0.2 });
        break;
      } catch (err: unknown) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt < 2) await sleep(1500);
      }
    }

    if (aiContent === null) {
      await supabase
        .from('workflow_sessions')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', sessionId);
      throw new Error(`Stage "${stageName}" failed after 2 attempts: ${lastError.message}`);
    }

    // 5. Parse AI output
    const outputData = parseJsonOutput(aiContent);
    const aiSummary = extractSummary(outputData, aiContent);

    // 6. Persist to workflow_context
    const { data: ctxRow, error: ctxError } = await supabase
      .from('workflow_context')
      .insert({
        session_id: sessionId,
        stage_name: stageName,
        input_data: userInput,
        output_data: outputData,
        ai_summary: aiSummary,
      })
      .select('id')
      .single();

    if (ctxError || !ctxRow) {
      throw new Error(`Failed to persist context for stage "${stageName}": ${ctxError?.message}`);
    }

    // 7. Advance current_stage on the session
    await supabase
      .from('workflow_sessions')
      .update({ current_stage: stageName, updated_at: new Date().toISOString() })
      .eq('id', sessionId);

    return {
      stageId: ctxRow.id,
      stageName,
      output: outputData,
      aiSummary,
    };
  }

  async getSessionContext(sessionId: string): Promise<WorkflowContextEntry[]> {
    const { data, error } = await supabase
      .from('workflow_context')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(`Failed to load session context: ${error.message}`);

    return (data ?? []).map((row) => ({
      id: row.id as string,
      sessionId: row.session_id as string,
      stageName: row.stage_name as string,
      inputData: row.input_data as Record<string, unknown> | null,
      outputData: row.output_data as Record<string, unknown> | null,
      aiSummary: row.ai_summary as string | null,
      createdAt: row.created_at as string,
    }));
  }
}

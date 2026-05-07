import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../../middleware';
import { supabase } from '../../supabase';
import { WorkflowEngine, STRATEGIC_STAGES, QUICK_STAGES } from '../services/WorkflowEngine';

const router = Router();
const engine = new WorkflowEngine();

// ── Helpers ────────────────────────────────────────────────────────────────────

function firstStageFor(mode: 'strategic' | 'quick'): string {
  return mode === 'strategic' ? STRATEGIC_STAGES[0] : QUICK_STAGES[0];
}

function isValidMode(value: unknown): value is 'strategic' | 'quick' {
  return value === 'strategic' || value === 'quick';
}

/** Verify the session exists AND belongs to the requesting user. */
async function resolveSession(
  sessionId: string,
  userId: string
): Promise<{ id: string; mode: string; current_stage: string; status: string } | null> {
  const { data, error } = await supabase
    .from('workflow_sessions')
    .select('id, mode, current_stage, status, created_at, updated_at')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .single();

  if (error || !data) return null;
  return data as { id: string; mode: string; current_stage: string; status: string };
}

// ── POST /api/workflow/start ───────────────────────────────────────────────────
// Creates a new workflow session and returns the session_id.
router.post('/start', authenticateToken, async (req: AuthRequest, res: Response) => {
  const { mode } = req.body as { mode: unknown };

  if (!isValidMode(mode)) {
    return res.status(400).json({ error: 'mode must be "strategic" or "quick"' });
  }

  const currentStage = firstStageFor(mode);

  const { data, error } = await supabase
    .from('workflow_sessions')
    .insert({
      user_id: req.userId,
      mode,
      current_stage: currentStage,
      status: 'active',
    })
    .select('id, mode, current_stage, status, created_at')
    .single();

  if (error || !data) {
    return res.status(500).json({ error: error?.message ?? 'Failed to create session' });
  }

  return res.status(201).json({
    sessionId: data.id,
    mode: data.mode,
    currentStage: data.current_stage,
    status: data.status,
    createdAt: data.created_at,
  });
});

// ── POST /api/workflow/:sessionId/stage/:stageName ────────────────────────────
// Executes a stage: calls Cerebras, persists context, advances current_stage.
router.post(
  '/:sessionId/stage/:stageName',
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    const { sessionId, stageName } = req.params;

    const session = await resolveSession(sessionId, req.userId!);
    if (!session) {
      return res.status(404).json({ error: 'Session not found or access denied' });
    }

    const userInput = (req.body.input ?? {}) as Record<string, unknown>;

    try {
      const result = await engine.executeStage(sessionId, stageName, userInput);
      return res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Stage execution failed';
      return res.status(500).json({ error: message });
    }
  }
);

// ── GET /api/workflow/:sessionId ──────────────────────────────────────────────
// Returns the full session with all completed stage contexts.
router.get('/:sessionId', authenticateToken, async (req: AuthRequest, res: Response) => {
  const { sessionId } = req.params;

  const session = await resolveSession(sessionId, req.userId!);
  if (!session) {
    return res.status(404).json({ error: 'Session not found or access denied' });
  }

  try {
    const stages = await engine.getSessionContext(sessionId);
    return res.json({
      session: {
        id: session.id,
        mode: session.mode,
        currentStage: session.current_stage,
        status: session.status,
      },
      stages,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load session';
    return res.status(500).json({ error: message });
  }
});

// ── GET /api/workflow/:sessionId/stage/:stageName ─────────────────────────────
// Returns the output for a single named stage (most recent execution).
router.get(
  '/:sessionId/stage/:stageName',
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    const { sessionId, stageName } = req.params;

    // Ownership check — only check session exists for this user
    const session = await resolveSession(sessionId, req.userId!);
    if (!session) {
      return res.status(404).json({ error: 'Session not found or access denied' });
    }

    const { data, error } = await supabase
      .from('workflow_context')
      .select('*')
      .eq('session_id', sessionId)
      .eq('stage_name', stageName)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: `No output found for stage "${stageName}"` });
    }

    return res.json({
      id: data.id,
      sessionId: data.session_id,
      stageName: data.stage_name,
      inputData: data.input_data,
      outputData: data.output_data,
      aiSummary: data.ai_summary,
      createdAt: data.created_at,
    });
  }
);

export default router;

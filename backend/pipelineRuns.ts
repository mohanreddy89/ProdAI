import { Router, Response } from 'express';
import { supabase } from './supabase';
import { AuthRequest, authenticateToken } from './middleware';

const router = Router();

// POST /api/pipeline-runs
router.post('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { name, feedback, analysisResult, recommendations, roadmap, specs, handoff, workspaceId } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });

    const { data, error } = await supabase
      .from('pipeline_runs')
      .insert({
        user_id:         req.userId!,
        workspace_id:    workspaceId ?? null,
        name,
        feedback:        feedback        ? (typeof feedback        === 'string' ? JSON.parse(feedback)        : feedback)        : null,
        analysis_result: analysisResult  ? (typeof analysisResult  === 'string' ? JSON.parse(analysisResult)  : analysisResult)  : null,
        recommendations: recommendations ? (typeof recommendations === 'string' ? JSON.parse(recommendations) : recommendations) : null,
        roadmap:         roadmap         ? (typeof roadmap         === 'string' ? JSON.parse(roadmap)         : roadmap)         : null,
        specs:           specs           ? (typeof specs           === 'string' ? JSON.parse(specs)           : specs)           : null,
        handoff:         handoff         ? (typeof handoff         === 'string' ? JSON.parse(handoff)         : handoff)         : null,
      })
      .select('id')
      .single();

    if (error || !data) {
      console.error('Save pipeline run error:', error);
      return res.status(500).json({ error: 'Failed to save pipeline run' });
    }

    return res.status(201).json({ id: data.id });
  } catch (err) {
    console.error('Save pipeline run error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/pipeline-runs
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { data: runs, error } = await supabase
      .from('pipeline_runs')
      .select('id, name, created_at, analysis_result')
      .eq('user_id', req.userId!)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    const mapped = (runs || []).map((r: Record<string, any>) => ({
      id:           r.id,
      name:         r.name,
      createdAt:    r.created_at,
      analysisType: r.analysis_result?.analysis_type ?? 'comprehensive',
    }));

    return res.json({ runs: mapped });
  } catch (err) {
    console.error('Fetch pipeline runs error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/pipeline-runs/:id
router.get('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { data: run, error } = await supabase
      .from('pipeline_runs')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.userId!)
      .single();

    if (error || !run) return res.status(404).json({ error: 'Pipeline run not found' });
    return res.json({ run });
  } catch (err) {
    console.error('Fetch pipeline run error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

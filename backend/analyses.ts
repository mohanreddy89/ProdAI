import { Router, Response } from 'express';
import { supabase } from './supabase';
import { AuthRequest, authenticateToken } from './middleware';
import { log } from './logger';

const FREE_SAVE_LIMIT = 1;

async function getUserPlan(userId: string): Promise<string> {
  const { data } = await supabase.from('users').select('plan').eq('id', userId).single();
  return data?.plan ?? 'free';
}

async function getTotalSaves(userId: string): Promise<number> {
  const { count } = await supabase
    .from('analyses').select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  return count ?? 0;
}

const router = Router();

// GET /api/analyses
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { data: analyses, error } = await supabase
      .from('analyses')
      .select('id, name, analysis_type, created_at, updated_at, feedback, tickets, result, recommendations, roadmap')
      .eq('user_id', req.userId!)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Map snake_case → camelCase for frontend
    const mapped = (analyses || []).map((a: Record<string, any>) => ({
      id: a.id,
      name: a.name,
      analysisType: a.analysis_type,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
      feedback: a.feedback,
      tickets: a.tickets,
      result: a.result,
      recommendations: a.recommendations,
      roadmap: a.roadmap,
    }));

    return res.json({ analyses: mapped });
  } catch (error) {
    console.error('List analyses error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/analyses
router.post('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { name, feedback, tickets, analysisType, result, recommendations, roadmap } = req.body;

    if (!name || !feedback || !analysisType || !result) {
      return res.status(400).json({ error: 'Missing required fields: name, feedback, analysisType, result' });
    }

    const plan = await getUserPlan(req.userId!);
    if (plan !== 'pro') {
      const used = await getTotalSaves(req.userId!);
      if (used >= FREE_SAVE_LIMIT) {
        return res.status(402).json({
          error: 'Free plan limit reached',
          message: `Free plan allows ${FREE_SAVE_LIMIT} saved analysis. Upgrade to Pro for unlimited saves.`,
          used,
          limit: FREE_SAVE_LIMIT,
          upgrade: true,
        });
      }
    }

    const { data: analysis, error } = await supabase
      .from('analyses')
      .insert({
        user_id: req.userId!,
        name,
        feedback: typeof feedback === 'string' ? feedback : JSON.stringify(feedback),
        tickets: typeof tickets === 'string' ? tickets : JSON.stringify(tickets || []),
        analysis_type: analysisType,
        result: typeof result === 'string' ? result : JSON.stringify(result),
        recommendations: typeof recommendations === 'string' ? recommendations : JSON.stringify(recommendations || []),
        roadmap: typeof roadmap === 'string' ? roadmap : JSON.stringify(roadmap || []),
      })
      .select()
      .single();

    if (error || !analysis) {
      console.error('Save analysis error:', error);
      return res.status(500).json({ error: 'Failed to save analysis' });
    }

    log('INFO', 'analysis_created', { userId: req.userId!, analysisType, analysisId: analysis.id });
    return res.status(201).json({ message: 'Analysis saved', analysis });
  } catch (error) {
    console.error('Save analysis error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/analyses/:id
router.get('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { data: analysis, error } = await supabase
      .from('analyses')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.userId!)
      .single();

    if (error || !analysis) {
      return res.status(404).json({ error: 'Analysis not found' });
    }

    return res.json({ analysis });
  } catch (error) {
    console.error('Get analysis error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/analyses/:id
router.delete('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { error } = await supabase
      .from('analyses')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.userId!);

    if (error) {
      return res.status(404).json({ error: 'Analysis not found or already deleted' });
    }

    return res.json({ message: 'Analysis deleted' });
  } catch (error) {
    console.error('Delete analysis error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

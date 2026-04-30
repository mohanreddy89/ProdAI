import { Router, Response } from 'express';
import { supabase } from './supabase';
import { AuthRequest, authenticateToken } from './middleware';

const router = Router();

// POST /api/outcomes
router.post('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { featureName, issueDescription, deployedAt, predictedImpact, actualMetrics, workspaceId } = req.body;
    if (!featureName) return res.status(400).json({ error: 'featureName is required' });

    const { data, error } = await supabase
      .from('outcomes')
      .insert({
        user_id:           req.userId!,
        workspace_id:      workspaceId ?? null,
        feature_name:      featureName,
        issue_description: issueDescription ?? null,
        deployed_at:       deployedAt       ?? new Date().toISOString(),
        predicted_impact:  predictedImpact  ?? null,
        actual_metrics:    actualMetrics    ?? null,
      })
      .select('id')
      .single();

    if (error || !data) {
      console.error('Save outcome error:', error);
      return res.status(500).json({ error: 'Failed to save outcome' });
    }

    return res.status(201).json({ id: data.id });
  } catch (err) {
    console.error('Save outcome error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/outcomes
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { data: outcomes, error } = await supabase
      .from('outcomes')
      .select('*')
      .eq('user_id', req.userId!)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    const mapped = (outcomes || []).map((o: Record<string, any>) => ({
      id:               o.id,
      featureName:      o.feature_name,
      issueDescription: o.issue_description,
      deployedAt:       o.deployed_at,
      predictedImpact:  o.predicted_impact,
      actualMetrics:    o.actual_metrics,
      createdAt:        o.created_at,
    }));

    return res.json({ outcomes: mapped });
  } catch (err) {
    console.error('Fetch outcomes error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

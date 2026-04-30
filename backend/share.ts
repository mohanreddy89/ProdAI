import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from './supabase';
import { AuthRequest, authenticateToken } from './middleware';

const router = Router();

// POST /api/share — create a share link
router.post('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { analysisId } = req.body;
    if (!analysisId) return res.status(400).json({ error: 'analysisId is required' });

    // Verify analysis belongs to user
    const { data: analysis } = await supabase
      .from('analyses')
      .select('id')
      .eq('id', analysisId)
      .eq('user_id', req.userId!)
      .single();

    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const token = uuidv4().replace(/-/g, '');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const { data: shareLink, error } = await supabase
      .from('share_links')
      .insert({
        token,
        user_id: req.userId!,
        analysis_id: analysisId,
        expires_at: expiresAt.toISOString(),
        view_count: 0,
      })
      .select('id, token, expires_at, view_count')
      .single();

    if (error || !shareLink) {
      console.error('Create share link error:', error);
      return res.status(500).json({ error: 'Failed to create share link' });
    }

    return res.status(201).json({
      message: 'Share link created',
      shareLink: {
        id: shareLink.id,
        token: shareLink.token,
        expiresAt: shareLink.expires_at,
        viewCount: shareLink.view_count,
      },
    });
  } catch (error) {
    console.error('Create share link error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/share — list user's share links
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { data: shareLinks, error } = await supabase
      .from('share_links')
      .select(`
        id, token, expires_at, view_count, created_at,
        analyses:analysis_id (id, name, analysis_type, created_at)
      `)
      .eq('user_id', req.userId!)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const mapped = (shareLinks || []).map((l: Record<string, any>) => ({
      id: l.id,
      token: l.token,
      expiresAt: l.expires_at,
      viewCount: l.view_count,
      createdAt: l.created_at,
      analysis: l.analyses
        ? {
            id: l.analyses.id,
            name: l.analyses.name,
            analysisType: l.analyses.analysis_type,
            createdAt: l.analyses.created_at,
          }
        : null,
    }));

    return res.json({ shareLinks: mapped });
  } catch (error) {
    console.error('List share links error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/share/:id
router.delete('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { error } = await supabase
      .from('share_links')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.userId!);

    if (error) return res.status(404).json({ error: 'Share link not found' });

    return res.json({ message: 'Share link deleted' });
  } catch (error) {
    console.error('Delete share link error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/share/view/:token — public, no auth
router.get('/view/:token', async (req: Request, res: Response) => {
  try {
    const { data: shareLink, error } = await supabase
      .from('share_links')
      .select(`
        id, token, expires_at, view_count,
        analyses:analysis_id (id, name, analysis_type, result, recommendations, roadmap, created_at)
      `)
      .eq('token', req.params.token)
      .single();

    if (error || !shareLink) return res.status(404).json({ error: 'Share link not found' });

    if (new Date() > new Date(shareLink.expires_at)) {
      return res.status(410).json({ error: 'Share link has expired' });
    }

    // Increment view count
    await supabase
      .from('share_links')
      .update({ view_count: shareLink.view_count + 1 })
      .eq('id', shareLink.id);

    const a = shareLink.analyses as Record<string, any>;

    return res.json({
      analysis: {
        id: a.id,
        name: a.name,
        analysisType: a.analysis_type,
        result: typeof a.result === 'string' ? JSON.parse(a.result) : a.result,
        recommendations: typeof a.recommendations === 'string' ? JSON.parse(a.recommendations) : a.recommendations,
        roadmap: typeof a.roadmap === 'string' ? JSON.parse(a.roadmap) : a.roadmap,
        createdAt: a.created_at,
      },
      viewCount: shareLink.view_count + 1,
      expiresAt: shareLink.expires_at,
    });
  } catch (error) {
    console.error('View share link error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

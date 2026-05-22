import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { supabase } from './supabase';
import { AuthRequest, authenticateToken } from './middleware';
import { sendPasswordResetEmail, sendWelcomeEmail } from './email';
import { log } from './logger';

const router = Router();

// ── In-memory password reset tokens: token → { email, expiresAt } ──
const resetTokens = new Map<string, { email: string; expiresAt: number }>();

// POST /auth/signup
router.post('/signup', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Check if user exists
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .single();

    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const { data: user, error } = await supabase
      .from('users')
      .insert({ email, password: hashedPassword })
      .select('id, email')
      .single();

    if (error || !user) {
      console.error('Signup DB error:', error);
      return res.status(500).json({ error: error?.message || 'Failed to create account. Please try again.' });
    }

    const { accessToken, refreshToken } = issueTokens(user.id);

    log('INFO', 'user_signup', { userId: user.id });
    sendWelcomeEmail(user.email).catch((err) => console.error('[EMAIL] Welcome email failed:', err?.message));
    return res.status(201).json({
      message: 'Account created successfully',
      token: accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, plan: 'free' },
    });
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const { data: user } = await supabase
      .from('users')
      .select('id, email, password')
      .eq('email', email)
      .single();

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const { accessToken, refreshToken } = issueTokens(user.id);

    return res.status(200).json({
      message: 'Login successful',
      token: accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, plan: 'free' },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /auth/forgot-password
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const { data: user } = await supabase
      .from('users')
      .select('id, email')
      .eq('email', email)
      .single();

    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({ message: 'If an account with that email exists, a reset link has been sent.' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    resetTokens.set(token, { email: user.email, expiresAt: Date.now() + 60 * 60 * 1000 }); // 1h

    await sendPasswordResetEmail(user.email, token);

    return res.json({ message: 'If an account with that email exists, a reset link has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /auth/reset-password
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ error: 'Token and password are required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const entry = resetTokens.get(token);
    if (!entry) return res.status(400).json({ error: 'Invalid or expired reset token' });
    if (Date.now() > entry.expiresAt) {
      resetTokens.delete(token);
      return res.status(400).json({ error: 'Reset token has expired. Please request a new one.' });
    }

    const hashed = await bcrypt.hash(password, 12);
    const { error } = await supabase
      .from('users')
      .update({ password: hashed })
      .eq('email', entry.email);

    if (error) return res.status(500).json({ error: 'Failed to update password' });

    resetTokens.delete(token);
    return res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /auth/me — get current user profile
router.get('/me', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, plan, created_at, pro_expires_at')
      .eq('id', req.userId!)
      .single();

    if (error || !user) {
      return res.status(404).json({ error: 'User not found' });
    }

    let plan = user.plan ?? 'free';
    // Auto-downgrade if one-time Pro access has expired
    if (plan === 'pro' && user.pro_expires_at && new Date(user.pro_expires_at) < new Date()) {
      plan = 'free';
      await supabase.from('users').update({ plan: 'free' }).eq('id', user.id);
    }

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        plan,
        createdAt: user.created_at,
        proExpiresAt: plan === 'pro' ? user.pro_expires_at : null,
      },
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /auth/me/password — change password
router.put('/me/password', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    const { data: user } = await supabase
      .from('users')
      .select('id, password')
      .eq('id', req.userId!)
      .single();

    if (!user) return res.status(404).json({ error: 'User not found' });

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) return res.status(400).json({ error: 'Current password is incorrect' });

    const hashed = await bcrypt.hash(newPassword, 12);
    const { error } = await supabase
      .from('users')
      .update({ password: hashed })
      .eq('id', req.userId!);

    if (error) return res.status(500).json({ error: 'Failed to update password' });

    return res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /auth/me — delete account (cascades analyses + share links via FK)
router.delete('/me', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { error } = await supabase
      .from('users')
      .delete()
      .eq('id', req.userId!);

    if (error) {
      console.error('Delete account error:', error);
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    return res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ── Token helpers ─────────────────────────────────────────────────────────────

function issueTokens(userId: string): { accessToken: string; refreshToken: string } {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET not configured');
  const accessToken  = jwt.sign({ userId },               secret, { expiresIn: '30m' });
  const refreshToken = jwt.sign({ userId, type: 'refresh' }, secret, { expiresIn: '90d' });
  return { accessToken, refreshToken };
}

// POST /auth/refresh — silent token renewal; no user interaction needed
router.post('/refresh', async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });
  const secret = process.env.JWT_SECRET;
  if (!secret) return res.status(500).json({ error: 'JWT_SECRET not configured' });
  try {
    const payload = jwt.verify(refreshToken, secret) as any;
    if (payload?.type !== 'refresh') return res.status(401).json({ error: 'Invalid token type' });
    const { accessToken, refreshToken: newRefresh } = issueTokens(payload.userId);
    return res.json({ token: accessToken, refreshToken: newRefresh });
  } catch {
    return res.status(401).json({ error: 'Refresh token expired. Please sign in again.' });
  }
});

async function findOrCreateOAuthUser(email: string): Promise<{ id: string; email: string; plan: string; isNew: boolean }> {
  const { data: existing } = await supabase
    .from('users')
    .select('id, email')
    .eq('email', email)
    .single();

  if (existing) return { ...existing, plan: 'free', isNew: false };

  const randomPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
  const { data: created, error } = await supabase
    .from('users')
    .insert({ email, password: randomPassword })
    .select('id, email')
    .single();

  if (error || !created) throw new Error('Failed to create OAuth user');
  return { ...created, plan: 'free', isNew: true };
}

// ── Google OAuth ─────────────────────────────────────────────────────────────

// GET /auth/google — redirect to Google's consent screen
router.get('/google', (req: Request, res: Response) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';

  if (!clientId) {
    return res.status(501).json({ error: 'Google OAuth is not configured on this server.' });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${backendUrl}/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

// GET /auth/google/callback — exchange code → get user info → issue JWT → redirect to frontend
router.get('/google/callback', async (req: Request, res: Response) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';

  try {
    const { code } = req.query;
    if (!code || typeof code !== 'string') {
      return res.redirect(`${frontendUrl}/login?error=oauth_failed`);
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.redirect(`${frontendUrl}/login?error=oauth_not_configured`);
    }

    // Exchange code for access token
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${backendUrl}/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenRes.json() as any;
    if (!tokenData.access_token) {
      console.error('Google token exchange failed:', JSON.stringify(tokenData));
      return res.redirect(`${frontendUrl}/login?error=oauth_failed`);
    }

    // Get user info
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const userInfo = await userRes.json() as any;
    if (!userInfo.email) {
      return res.redirect(`${frontendUrl}/login?error=no_email`);
    }

    const user = await findOrCreateOAuthUser(userInfo.email);
    if (user.isNew) sendWelcomeEmail(user.email).catch(() => {});
    const { accessToken, refreshToken } = issueTokens(user.id);

    return res.redirect(`${frontendUrl}/auth/callback?token=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&email=${encodeURIComponent(user.email)}&id=${encodeURIComponent(user.id)}&plan=${encodeURIComponent(user.plan)}`);
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return res.redirect(`${frontendUrl}/login?error=oauth_failed`);
  }
});

// ── Slack OAuth (Sign in with Slack) ─────────────────────────────────────────

// GET /auth/slack — redirect to Slack's consent screen
router.get('/slack', (req: Request, res: Response) => {
  const clientId = process.env.SLACK_CLIENT_ID;
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';

  if (!clientId) {
    return res.status(501).json({ error: 'Slack OAuth is not configured on this server.' });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${backendUrl}/auth/slack/callback`,
    user_scope: 'identity.basic,identity.email',
  });

  return res.redirect(`https://slack.com/oauth/v2/authorize?${params}`);
});

// GET /auth/slack/callback — exchange code → get user email → issue JWT → redirect to frontend
router.get('/slack/callback', async (req: Request, res: Response) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';

  try {
    const { code } = req.query;
    if (!code || typeof code !== 'string') {
      return res.redirect(`${frontendUrl}/login?error=oauth_failed`);
    }

    const clientId = process.env.SLACK_CLIENT_ID;
    const clientSecret = process.env.SLACK_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.redirect(`${frontendUrl}/login?error=oauth_not_configured`);
    }

    // Exchange code for access token
    const tokenRes = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${backendUrl}/auth/slack/callback`,
      }),
    });
    const tokenData = await tokenRes.json() as any;
    if (!tokenData.ok || !tokenData.authed_user?.access_token) {
      return res.redirect(`${frontendUrl}/login?error=oauth_failed`);
    }

    // Get user identity using the user-scoped token
    const identityRes = await fetch('https://slack.com/api/users.identity', {
      headers: { Authorization: `Bearer ${tokenData.authed_user.access_token}` },
    });
    const identity = await identityRes.json() as any;
    const email = identity?.user?.email;

    if (!email) {
      return res.redirect(`${frontendUrl}/login?error=no_email`);
    }

    const user = await findOrCreateOAuthUser(email);
    if (user.isNew) sendWelcomeEmail(user.email).catch(() => {});
    const { accessToken, refreshToken } = issueTokens(user.id);

    return res.redirect(`${frontendUrl}/auth/callback?token=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&email=${encodeURIComponent(user.email)}&id=${encodeURIComponent(user.id)}&plan=${encodeURIComponent(user.plan)}`);
  } catch (err) {
    console.error('Slack OAuth callback error:', err);
    return res.redirect(`${frontendUrl}/login?error=oauth_failed`);
  }
});

export default router;

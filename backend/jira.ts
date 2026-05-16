// Jira OAuth 2.0 (Atlassian 3LO) integration
//
// Required Supabase table (run once in Supabase SQL editor):
//
//   create table jira_connections (
//     id                   uuid primary key default gen_random_uuid(),
//     user_id              uuid not null unique,
//     access_token         text not null,
//     refresh_token        text,
//     cloud_id             text not null,
//     base_url             text not null,
//     preferred_project_key text,
//     created_at           timestamptz default now(),
//     updated_at           timestamptz default now()
//   );
//   create index on jira_connections(user_id);

import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { supabase } from './supabase';
import { AuthRequest, authenticateToken } from './middleware';
import { log } from './logger';

const router = Router();

const CLIENT_ID     = () => process.env.ATLASSIAN_CLIENT_ID     ?? '';
const CLIENT_SECRET = () => process.env.ATLASSIAN_CLIENT_SECRET ?? '';
const REDIRECT_URI  = () => process.env.ATLASSIAN_REDIRECT_URI  ?? '';
const FRONTEND_URL  = () => process.env.FRONTEND_URL            ?? 'http://localhost:3000';

// ── CSRF state helpers ────────────────────────────────────────────────────────

function createState(userId: string): string {
  const data = Buffer.from(JSON.stringify({ userId, ts: Date.now() })).toString('base64url');
  const sig  = crypto.createHmac('sha256', process.env.JWT_SECRET!).update(data).digest('hex');
  return `${data}.${sig}`;
}

function verifyState(state: string): string | null {
  const dot  = state.lastIndexOf('.');
  if (dot < 0) return null;
  const data = state.slice(0, dot);
  const sig  = state.slice(dot + 1);
  const expected = crypto.createHmac('sha256', process.env.JWT_SECRET!).update(data).digest('hex');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'))) return null;
  } catch { return null; }
  const payload = JSON.parse(Buffer.from(data, 'base64url').toString());
  if (Date.now() - payload.ts > 10 * 60 * 1000) return null; // 10-min TTL
  return payload.userId as string;
}

// ── DB helpers ────────────────────────────────────────────────────────────────

async function upsertConnection(userId: string, fields: {
  accessToken: string;
  refreshToken?: string;
  cloudId: string;
  baseUrl: string;
}) {
  const { error } = await supabase.from('jira_connections').upsert({
    user_id:       userId,
    access_token:  fields.accessToken,
    refresh_token: fields.refreshToken ?? null,
    cloud_id:      fields.cloudId,
    base_url:      fields.baseUrl,
    updated_at:    new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
}

async function getConnection(userId: string) {
  const { data } = await supabase
    .from('jira_connections')
    .select('*')
    .eq('user_id', userId)
    .single();
  return data ?? null;
}

async function refreshToken(userId: string, oldRefresh: string): Promise<string> {
  const res = await fetch('https://auth.atlassian.com/oauth/token', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({
      grant_type:    'refresh_token',
      client_id:     CLIENT_ID(),
      client_secret: CLIENT_SECRET(),
      refresh_token: oldRefresh,
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`);
  const data = await res.json() as any;
  await supabase.from('jira_connections').update({
    access_token:  data.access_token,
    refresh_token: data.refresh_token ?? oldRefresh,
    updated_at:    new Date().toISOString(),
  }).eq('user_id', userId);
  return data.access_token as string;
}

// ── ADF builder ───────────────────────────────────────────────────────────────

function toADF(text: string, acceptanceCriteria?: string[]): object {
  const content: object[] = [
    { type: 'paragraph', content: [{ type: 'text', text: text || ' ' }] },
  ];
  if (acceptanceCriteria?.length) {
    content.push({ type: 'paragraph', content: [{ type: 'text', text: 'Acceptance Criteria', marks: [{ type: 'strong' }] }] });
    content.push({
      type: 'bulletList',
      content: acceptanceCriteria.map(c => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: c }] }],
      })),
    });
  }
  return { type: 'doc', version: 1, content };
}

const PRIORITY_MAP: Record<string, string> = {
  Critical: 'Highest', High: 'High', Medium: 'Medium', Low: 'Low',
};

// Preferred Jira issue type names per ProdAI ticket type, in order of preference
const TYPE_PREFERENCE: Record<string, string[]> = {
  Epic:  ['Epic', 'Story', 'Task', 'Bug'],
  Story: ['Story', 'Task', 'Bug'],
  Task:  ['Task', 'Story', 'Bug'],
  Spike: ['Task', 'Story', 'Bug'],
};

async function resolveIssueType(cloudId: string, projectKey: string, token: string, ticketType: string): Promise<string> {
  try {
    const r = await fetch(
      `https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3/project/${projectKey}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }
    );
    if (!r.ok) return 'Story';
    const data = await r.json() as any;
    const available: string[] = (data.issueTypes ?? []).map((t: any) => t.name as string);
    const prefs = TYPE_PREFERENCE[ticketType] ?? ['Story', 'Task'];
    return prefs.find(p => available.includes(p)) ?? available[0] ?? 'Story';
  } catch {
    return 'Story';
  }
}

// ── Plan helpers ─────────────────────────────────────────────────────────────

async function getUserPlan(userId: string): Promise<string> {
  const { data } = await supabase.from('users').select('plan').eq('id', userId).single();
  return data?.plan ?? 'free';
}

function requirePro(plan: string, res: Response): boolean {
  if (plan !== 'pro') {
    res.status(402).json({ error: 'Pro plan required', upgrade: true });
    return true;
  }
  return false;
}

// ── Routes ────────────────────────────────────────────────────────────────────

// POST /api/jira/oauth/start
// Returns Atlassian auth URL so frontend can redirect — JWT required
router.post('/oauth/start', authenticateToken, async (req: AuthRequest, res: Response) => {
  const plan = await getUserPlan(req.userId!);
  if (requirePro(plan, res)) return;
  if (!CLIENT_ID() || !REDIRECT_URI()) {
    return res.status(503).json({ error: 'Jira OAuth not configured. Set ATLASSIAN_CLIENT_ID and ATLASSIAN_REDIRECT_URI in backend .env.local' });
  }
  const url = new URL('https://auth.atlassian.com/authorize');
  url.searchParams.set('audience',      'api.atlassian.com');
  url.searchParams.set('client_id',     CLIENT_ID());
  url.searchParams.set('scope',         'read:jira-user read:jira-work write:jira-work offline_access');
  url.searchParams.set('redirect_uri',  REDIRECT_URI());
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('prompt',        'consent');
  url.searchParams.set('state',         createState(req.userId!));
  return res.json({ authUrl: url.toString() });
});

// GET /api/jira/oauth/callback — Atlassian redirects here
router.get('/oauth/callback', async (req: Request, res: Response) => {
  const { code, state, error: oauthErr } = req.query as Record<string, string>;
  const frontendBase = FRONTEND_URL();

  if (oauthErr || !code || !state) {
    const reason = encodeURIComponent(oauthErr || 'missing_code');
    return res.redirect(`${frontendBase}/dashboard?jira=error&reason=${reason}`);
  }

  const userId = verifyState(state);
  if (!userId) {
    return res.redirect(`${frontendBase}/dashboard?jira=error&reason=invalid_state`);
  }

  try {
    // Exchange code → tokens
    const tokRes = await fetch('https://auth.atlassian.com/oauth/token', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        grant_type:    'authorization_code',
        client_id:     CLIENT_ID(),
        client_secret: CLIENT_SECRET(),
        code,
        redirect_uri:  REDIRECT_URI(),
      }),
    });
    if (!tokRes.ok) {
      const errBody = await tokRes.text();
      console.error('[Jira OAuth] token exchange failed — HTTP', tokRes.status);
      console.error('[Jira OAuth] Atlassian error:', errBody);
      console.error('[Jira OAuth] redirect_uri used:', REDIRECT_URI());
      let atlassianReason = 'token_exchange_failed';
      try {
        const parsed = JSON.parse(errBody);
        // Atlassian returns { error, error_description }
        if (parsed.error) atlassianReason = parsed.error;
      } catch {}
      return res.redirect(`${frontendBase}/dashboard?jira=error&reason=${encodeURIComponent(atlassianReason)}`);
    }
    const { access_token, refresh_token } = await tokRes.json() as any;

    // Fetch accessible resources → cloudId + baseUrl
    const resRes = await fetch('https://api.atlassian.com/oauth/token/accessible-resources', {
      headers: { Authorization: `Bearer ${access_token}`, Accept: 'application/json' },
    });
    if (!resRes.ok) {
      return res.redirect(`${frontendBase}/dashboard?jira=error&reason=resources_failed`);
    }
    const resources = await resRes.json() as any;
    if (!resources.length) {
      return res.redirect(`${frontendBase}/dashboard?jira=error&reason=no_jira_sites`);
    }
    const { id: cloudId, url: baseUrl } = resources[0];

    await upsertConnection(userId, { accessToken: access_token, refreshToken: refresh_token, cloudId, baseUrl });

    return res.redirect(`${frontendBase}/dashboard?jira=connected&jiraUrl=${encodeURIComponent(baseUrl)}`);
  } catch (err) {
    console.error('[Jira OAuth] callback error:', err);
    return res.redirect(`${frontendBase}/dashboard?jira=error&reason=server_error`);
  }
});

// GET /api/jira/status
router.get('/status', authenticateToken, async (req: AuthRequest, res: Response) => {
  const conn = await getConnection(req.userId!);
  if (!conn) return res.json({ connected: false });
  return res.json({
    connected:           true,
    baseUrl:             conn.base_url,
    preferredProjectKey: conn.preferred_project_key ?? null,
  });
});

// DELETE /api/jira/disconnect
router.delete('/disconnect', authenticateToken, async (req: AuthRequest, res: Response) => {
  await supabase.from('jira_connections').delete().eq('user_id', req.userId!);
  return res.json({ message: 'Jira disconnected' });
});

// GET /api/jira/projects
router.get('/projects', authenticateToken, async (req: AuthRequest, res: Response) => {
  const conn = await getConnection(req.userId!);
  if (!conn) return res.status(401).json({ error: 'Jira not connected' });

  async function doFetch(token: string) {
    return fetch(
      `https://api.atlassian.com/ex/jira/${conn.cloud_id}/rest/api/3/project/search?maxResults=50&orderBy=name`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }
    );
  }

  let r = await doFetch(conn.access_token);
  if (r.status === 401) {
    try {
      const newTok = await refreshToken(req.userId!, conn.refresh_token);
      r = await doFetch(newTok);
    } catch { return res.status(401).json({ error: 'Jira session expired. Please reconnect.' }); }
  }
  if (!r.ok) return res.status(r.status).json({ error: 'Failed to fetch Jira projects' });

  const data = await r.json() as any;
  return res.json({
    projects: (data.values ?? []).map((p: Record<string, string>) => ({
      id: p.id, key: p.key, name: p.name,
    })),
  });
});

// PUT /api/jira/settings — save preferred project key
router.put('/settings', authenticateToken, async (req: AuthRequest, res: Response) => {
  const { preferredProjectKey } = req.body;
  if (!preferredProjectKey) return res.status(400).json({ error: 'preferredProjectKey required' });
  const { error } = await supabase
    .from('jira_connections')
    .update({ preferred_project_key: preferredProjectKey, updated_at: new Date().toISOString() })
    .eq('user_id', req.userId!);
  if (error) return res.status(500).json({ error: 'Failed to save settings' });
  return res.json({ message: 'Settings saved', preferredProjectKey });
});

// POST /api/jira/create
router.post('/create', authenticateToken, async (req: AuthRequest, res: Response) => {
  const plan = await getUserPlan(req.userId!);
  if (requirePro(plan, res)) return;
  const { title, description, priority, acceptanceCriteria, projectKey, ticketType } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });

  const conn = await getConnection(req.userId!);
  if (!conn) return res.status(401).json({ error: 'Jira not connected. Connect at /api/jira/oauth/start' });

  const key = projectKey || conn.preferred_project_key;
  if (!key) return res.status(400).json({ error: 'projectKey required — save a preferred key first via PUT /api/jira/settings' });

  const issueTypeName = await resolveIssueType(conn.cloud_id, key, conn.access_token, ticketType ?? 'Task');

  const payload = {
    fields: {
      project:     { key },
      summary:     title,
      description: toADF(description ?? '', acceptanceCriteria),
      issuetype:   { name: issueTypeName },
      priority:    { name: PRIORITY_MAP[priority] ?? 'Medium' },
    },
  };

  async function doCreate(token: string) {
    return fetch(`https://api.atlassian.com/ex/jira/${conn.cloud_id}/rest/api/3/issue`, {
      method:  'POST',
      headers: {
        Authorization:  `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept:         'application/json',
      },
      body: JSON.stringify(payload),
    });
  }

  let jiraRes = await doCreate(conn.access_token);

  if (jiraRes.status === 401) {
    try {
      const newTok = await refreshToken(req.userId!, conn.refresh_token);
      jiraRes = await doCreate(newTok);
    } catch {
      return res.status(401).json({ error: 'Jira session expired. Please reconnect.' });
    }
  }

  if (!jiraRes.ok) {
    const detail = await jiraRes.text();
    console.error('[Jira] create issue failed:', detail);
    let msg = `Jira API ${jiraRes.status}`;
    try {
      const parsed = JSON.parse(detail);
      if (parsed.errorMessages?.length) msg = parsed.errorMessages[0];
      else if (parsed.errors) msg = Object.values(parsed.errors).join('; ');
    } catch {}
    return res.status(jiraRes.status).json({ error: msg, detail });
  }

  const created = await jiraRes.json() as any;
  log('INFO', 'jira_ticket_created', { userId: req.userId!, issueKey: created.key, projectKey: key });
  return res.status(201).json({
    issueKey: created.key,
    issueUrl: `${conn.base_url}/browse/${created.key}`,
    id:       created.id,
  });
});

export default router;

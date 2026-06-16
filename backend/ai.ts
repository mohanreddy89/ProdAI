import { Router, Response } from 'express';
import https from 'https';
import crypto from 'crypto';
import { authenticateToken, AuthRequest } from './middleware';
import { supabase } from './supabase';

const router = Router();

// ── Plan helper ──
async function getUserPlan(userId: string): Promise<string> {
  const { data } = await supabase.from('users').select('plan').eq('id', userId).single();
  return data?.plan ?? 'free';
}

// ── Free plan daily AI limit: 10 queries per day ──
const FREE_DAILY_AI_LIMIT = 10;
const freeDailyMap = new Map<string, { count: number; resetAt: number }>();

function checkFreeDailyLimit(userId: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const midnight = new Date(); midnight.setHours(24, 0, 0, 0);
  const resetAt = midnight.getTime();
  const entry = freeDailyMap.get(userId);
  if (!entry || now >= entry.resetAt) {
    freeDailyMap.set(userId, { count: 1, resetAt });
    return { allowed: true, remaining: FREE_DAILY_AI_LIMIT - 1 };
  }
  if (entry.count >= FREE_DAILY_AI_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return { allowed: true, remaining: FREE_DAILY_AI_LIMIT - entry.count };
}

// ── In-memory rate limiter: 20 AI requests per user per hour ──
const AI_LIMIT = 20;
const AI_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + AI_WINDOW_MS });
    return { allowed: true, remaining: AI_LIMIT - 1, resetAt: now + AI_WINDOW_MS };
  }
  if (entry.count >= AI_LIMIT) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: AI_LIMIT - entry.count, resetAt: entry.resetAt };
}

// ── Response cache: hash(messages+model) → content, TTL 30 min ──
const CACHE_TTL_MS = 30 * 60 * 1000;
const responseCache = new Map<string, { content: string; expiresAt: number }>();

function cacheKey(messages: any[], model: string, temperature: number): string {
  const payload = JSON.stringify({ messages, model, temperature });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function getCached(key: string): string | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.content;
}

function setCache(key: string, content: string): void {
  // Evict old entries if cache grows large (> 200 entries)
  if (responseCache.size >= 200) {
    const now = Date.now();
    for (const [k, v] of responseCache) {
      if (now > v.expiresAt) responseCache.delete(k);
    }
    // If still too large, remove oldest
    if (responseCache.size >= 200) {
      const firstKey = responseCache.keys().next().value;
      if (firstKey) responseCache.delete(firstKey);
    }
  }
  responseCache.set(key, { content, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ── Structured logger ──
function log(level: 'INFO' | 'WARN' | 'ERROR', event: string, data?: Record<string, unknown>): void {
  const entry = { ts: new Date().toISOString(), level, event, ...data };
  if (level === 'ERROR') {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

// ── HTTPS POST with timeout ──
function httpsPost(url: string, body: string, headers: Record<string, string>): Promise<{ data: string; durationMs: number }> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname,
      method: 'POST',
      headers: { ...headers, 'Content-Length': Buffer.byteLength(body) },
      timeout: 90_000,
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ data, durationMs: Date.now() - start }));
      res.on('error', reject);
    });
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request to Cerebras API timed out after 90s'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ── Retry with exponential backoff ──
const MAX_RETRIES = 3;
const RETRY_BASE_MS = 1000;

async function httpsPostWithRetry(
  url: string,
  body: string,
  headers: Record<string, string>
): Promise<{ data: string; durationMs: number; attempts: number }> {
  let lastError: Error = new Error('Unknown error');
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await httpsPost(url, body, headers);
      return { ...result, attempts: attempt };
    } catch (err: any) {
      lastError = err;
      const isTimeout = err.message?.includes('timed out');
      const isTransient = isTimeout || err.code === 'ECONNRESET' || err.code === 'ECONNREFUSED';
      if (!isTransient || attempt === MAX_RETRIES) break;
      const delay = RETRY_BASE_MS * Math.pow(2, attempt - 1); // 1s, 2s, 4s
      log('WARN', 'cerebras_retry', { attempt, delay_ms: delay, error: err.message });
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}

// POST /api/ai/chat  (auth required + rate limited)
router.post('/chat', authenticateToken, async (req: AuthRequest, res: Response) => {
  const reqStart = Date.now();
  try {
    const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY;
    if (!CEREBRAS_API_KEY) {
      return res.status(500).json({ error: 'CEREBRAS_API_KEY not configured on server' });
    }

    // Plan-aware daily limit for free users
    const plan = await getUserPlan(req.userId!);
    if (plan !== 'pro') {
      const { allowed: dailyAllowed, remaining: dailyRemaining } = checkFreeDailyLimit(req.userId!);
      res.setHeader('X-Free-Daily-Limit', FREE_DAILY_AI_LIMIT);
      res.setHeader('X-Free-Daily-Remaining', dailyRemaining);
      if (!dailyAllowed) {
        return res.status(429).json({
          error: `Free plan allows ${FREE_DAILY_AI_LIMIT} AI queries per day. Upgrade to Pro for unlimited access.`,
          upgrade: true,
        });
      }
    }

    // Rate limit check
    const { allowed, remaining, resetAt } = checkRateLimit(req.userId!);
    res.setHeader('X-RateLimit-Limit', AI_LIMIT);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', Math.ceil(resetAt / 1000));
    if (!allowed) {
      const resetMins = Math.ceil((resetAt - Date.now()) / 60000);
      return res.status(429).json({
        error: `AI rate limit reached. You can make ${AI_LIMIT} AI requests per hour. Resets in ${resetMins} minute${resetMins !== 1 ? 's' : ''}.`,
      });
    }

    const { messages, temperature = 0.0, max_tokens = 8000 } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    const model = 'gpt-oss-120b';

    // Cache lookup — only cache deterministic (temp=0) requests
    const key = temperature === 0 ? cacheKey(messages, model, temperature) : null;
    if (key) {
      const cached = getCached(key);
      if (cached) {
        log('INFO', 'cerebras_cache_hit', { userId: req.userId, latency_ms: Date.now() - reqStart });
        res.setHeader('X-Cache', 'HIT');
        return res.json({ content: cached });
      }
    }

    const body = JSON.stringify({ model, messages, temperature, max_tokens });

    let raw: string;
    let durationMs: number;
    let attempts: number;

    try {
      const result = await httpsPostWithRetry(
        'https://api.cerebras.ai/v1/chat/completions',
        body,
        {
          'Authorization': `Bearer ${CEREBRAS_API_KEY}`,
          'Content-Type': 'application/json',
        }
      );
      raw = result.data;
      durationMs = result.durationMs;
      attempts = result.attempts;
    } catch (err: any) {
      log('ERROR', 'cerebras_request_failed', { userId: req.userId, error: err.message });
      return res.status(500).json({ error: `AI request failed after ${MAX_RETRIES} attempts: ${err.message}` });
    }

    let data: any;
    try {
      data = JSON.parse(raw);
    } catch {
      log('ERROR', 'cerebras_parse_failed', { userId: req.userId, preview: raw.slice(0, 200) });
      return res.status(500).json({ error: 'Invalid response from Cerebras API' });
    }

    if (data.error) {
      log('ERROR', 'cerebras_api_error', { userId: req.userId, error: JSON.stringify(data.error) });
      return res.status(400).json({ error: data.error.message || 'Cerebras API error' });
    }

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      log('ERROR', 'cerebras_empty_response', { userId: req.userId });
      return res.status(500).json({ error: 'Empty response from Cerebras' });
    }

    // Store in cache
    if (key) {
      setCache(key, content);
      res.setHeader('X-Cache', 'MISS');
    }

    log('INFO', 'cerebras_success', {
      userId: req.userId,
      model,
      attempts,
      cerebras_ms: durationMs,
      total_ms: Date.now() - reqStart,
      tokens: data.usage?.total_tokens,
    });

    return res.json({ content });
  } catch (error: any) {
    log('ERROR', 'ai_proxy_error', { userId: req.userId, error: error.message, total_ms: Date.now() - reqStart });
    return res.status(500).json({ error: `AI proxy failed: ${error.message}` });
  }
});

// GET /api/ai/stats — cache & rate limit stats (auth required)
router.get('/stats', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const rl = rateLimitMap.get(userId);
  const now = Date.now();
  res.json({
    rate_limit: {
      limit: AI_LIMIT,
      used: rl ? rl.count : 0,
      remaining: rl ? Math.max(0, AI_LIMIT - rl.count) : AI_LIMIT,
      resets_in_ms: rl ? Math.max(0, rl.resetAt - now) : AI_WINDOW_MS,
    },
    cache: {
      size: responseCache.size,
      ttl_ms: CACHE_TTL_MS,
    },
  });
});

export default router;

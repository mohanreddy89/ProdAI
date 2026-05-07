import https from 'https';

export interface CerebrasMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CerebrasOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

const CEREBRAS_URL = 'https://api.cerebras.ai/v1/chat/completions';
const DEFAULT_MODEL = 'llama3.1-8b';
const DEFAULT_TIMEOUT_MS = 90_000;

function httpsPost(
  body: string,
  apiKey: string,
  timeoutMs: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.cerebras.ai',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
      timeout: timeoutMs,
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve(data));
      res.on('error', reject);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Cerebras request timed out after ${timeoutMs}ms`));
    });
    req.on('error', reject);

    req.write(body);
    req.end();
  });
}

export async function callCerebras(
  messages: CerebrasMessage[],
  options: CerebrasOptions = {}
): Promise<string> {
  const apiKey = process.env.CEREBRAS_API_KEY;
  if (!apiKey) throw new Error('CEREBRAS_API_KEY not configured');

  const {
    model = DEFAULT_MODEL,
    temperature = 0.0,
    maxTokens = 8192,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const body = JSON.stringify({ model, messages, temperature, max_tokens: maxTokens });

  let raw: string;
  try {
    raw = await httpsPost(body, apiKey, timeoutMs);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Cerebras HTTP error: ${msg}`);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error(`Cerebras returned non-JSON: ${raw.slice(0, 200)}`);
  }

  const apiErr = parsed.error as Record<string, unknown> | undefined;
  if (apiErr) {
    throw new Error(`Cerebras API error: ${apiErr.message ?? JSON.stringify(apiErr)}`);
  }

  const choices = parsed.choices as Array<{ message: { content: string } }> | undefined;
  const content = choices?.[0]?.message?.content;
  if (!content) throw new Error('Cerebras returned empty content');

  return content;
}

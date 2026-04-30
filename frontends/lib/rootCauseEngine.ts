export interface RootCauseInput {
  errorType?: string;
  latency?: number;
  apiPattern?: string;
  platform?: string;
  logs?: string;
  fileSize?: number;
  hasRetry?: boolean;
}

export interface RootCauseOutput {
  cause: string;
  confidence: number;
  suggestedFix: string;
  patternMatched?: boolean;
  occurrenceCount?: number;
}

interface Rule {
  match:        (i: RootCauseInput) => boolean;
  cause:        string;
  confidence:   number;
  suggestedFix: string;
  key:          string;
}

interface PatternEntry {
  key:        string;
  cause:      string;
  fix:        string;
  count:      number;
  lastSeen:   number;
}

const PATTERN_STORE_KEY = 'prodai_root_cause_patterns';
const MAX_PATTERNS = 100;

function loadPatterns(): Map<string, PatternEntry> {
  if (typeof window === 'undefined') return new Map();
  try {
    const raw = localStorage.getItem(PATTERN_STORE_KEY);
    const arr: PatternEntry[] = raw ? JSON.parse(raw) : [];
    return new Map(arr.map(p => [p.key, p]));
  } catch {
    return new Map();
  }
}

function savePatterns(patterns: Map<string, PatternEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(patterns.values())
      .sort((a, b) => b.lastSeen - a.lastSeen)
      .slice(0, MAX_PATTERNS);
    localStorage.setItem(PATTERN_STORE_KEY, JSON.stringify(arr));
  } catch { /* quota exceeded */ }
}

function recordPattern(key: string, cause: string, fix: string): PatternEntry {
  const patterns = loadPatterns();
  const existing = patterns.get(key);
  const entry: PatternEntry = existing
    ? { ...existing, count: existing.count + 1, lastSeen: Date.now() }
    : { key, cause, fix, count: 1, lastSeen: Date.now() };
  patterns.set(key, entry);
  savePatterns(patterns);
  return entry;
}

function findSimilarPattern(input: RootCauseInput): PatternEntry | null {
  const patterns = loadPatterns();
  if (!patterns.size) return null;

  // Build a loose fingerprint for similarity matching
  const fingerprint = [
    input.errorType ?? '',
    input.apiPattern ?? '',
    (input.latency ?? 0) > 5000 ? 'high_latency' : '',
    (input.fileSize ?? 0) > 1_000_000 ? 'large_file' : '',
    input.hasRetry === false ? 'no_retry' : '',
  ].filter(Boolean).join(':');

  for (const [key, entry] of patterns) {
    if (entry.count >= 2 && key.includes(fingerprint.split(':')[0] ?? '')) {
      return entry;
    }
  }
  return null;
}

const RULES: Rule[] = [
  {
    key:          'sequential_api',
    match:        (i) => (i.latency ?? 0) > 10_000 && i.apiPattern === 'sequential',
    cause:        'Sequential API bottleneck — requests are chained synchronously, causing cumulative latency',
    confidence:   85,
    suggestedFix: 'Parallelise independent API calls using Promise.all(). Introduce request batching where the API supports it.',
  },
  {
    key:          'memory_overflow',
    match:        (i) => (i.errorType === 'crash' || i.errorType === 'oom') && (i.fileSize ?? 0) > 5_000_000,
    cause:        'Memory overflow / file handling issue — large file loaded entirely into memory',
    confidence:   80,
    suggestedFix: 'Stream the file instead of buffering it. Enforce server-side file size limits and use chunked uploads.',
  },
  {
    key:          'missing_retry',
    match:        (i) => i.errorType === 'timeout' && i.hasRetry === false,
    cause:        'Missing retry logic — transient failures are not retried, causing hard failures on the first timeout',
    confidence:   78,
    suggestedFix: 'Implement exponential back-off with jitter (max 3 retries). Add a circuit-breaker for persistent failures.',
  },
  {
    key:          'n_plus_one',
    match:        (i) => (i.latency ?? 0) > 5_000 && (i.apiPattern ?? '').includes('n+1'),
    cause:        'N+1 query — each list item triggers a separate DB fetch with no batching',
    confidence:   82,
    suggestedFix: 'Replace individual queries with a batch/IN query or use a DataLoader pattern.',
  },
  {
    key:          'auth_rate_limit',
    match:        (i) => i.errorType === 'auth_failure' && (i.logs ?? '').includes('429'),
    cause:        'Auth service rate-limit (HTTP 429) — too many authentication requests in a short window',
    confidence:   88,
    suggestedFix: 'Cache valid tokens client-side. Add request debouncing on the auth endpoint. Review rate-limit thresholds.',
  },
];

export function inferRootCause(input: RootCauseInput): RootCauseOutput {
  for (const rule of RULES) {
    if (rule.match(input)) {
      const entry = recordPattern(rule.key, rule.cause, rule.suggestedFix);
      // Boost confidence if we've seen this pattern before
      const confidenceBoost = entry.count > 1 ? Math.min((entry.count - 1) * 3, 10) : 0;
      return {
        cause:           rule.cause,
        confidence:      Math.min(rule.confidence + confidenceBoost, 98),
        suggestedFix:    rule.suggestedFix,
        patternMatched:  entry.count > 1,
        occurrenceCount: entry.count,
      };
    }
  }

  // Similarity match against stored patterns when no rule fires
  const similar = findSimilarPattern(input);
  if (similar) {
    return {
      cause:           `Likely similar to past issue: ${similar.cause}`,
      confidence:      55,
      suggestedFix:    similar.fix,
      patternMatched:  true,
      occurrenceCount: similar.count,
    };
  }

  return {
    cause:        'Unknown — no matching heuristic rule. Manual log investigation required.',
    confidence:   20,
    suggestedFix: 'Collect structured error logs, request traces, and reproduction steps before diagnosing further.',
  };
}

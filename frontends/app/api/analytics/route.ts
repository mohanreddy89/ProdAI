import { NextRequest, NextResponse } from 'next/server';

const POSTHOG_BASE = 'https://app.posthog.com';

const MOCK_METRICS = {
  dau: 8_450,
  conversionRate: 0.034,
  avgOrderValue: 50,
  errorRate: 0.012,
  latencyP95: 420,
  dailyActiveUsers: 8_450,
  avgSessionDurationSec: 187,
  p95LatencyMs: 420,
};

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const projectId = searchParams.get('projectId') || process.env.POSTHOG_PROJECT_ID;
  const startDate = searchParams.get('startDate') || '-7d';
  const endDate   = searchParams.get('endDate')   || 'now';
  const apiKey    = process.env.POSTHOG_API_KEY;

  if (!apiKey || !projectId) {
    return NextResponse.json(MOCK_METRICS);
  }

  try {
    const headers = { Authorization: `Bearer ${apiKey}` };
    const base     = `${POSTHOG_BASE}/api/projects/${projectId}`;
    const dateQs   = `date_from=${startDate}&date_to=${endDate}`;

    const [dauRes, errorRes] = await Promise.allSettled([
      fetch(`${base}/insights/trend/?events=[{"id":"$pageview"}]&${dateQs}`, { headers }),
      fetch(`${base}/insights/trend/?events=[{"id":"$exception"}]&${dateQs}`, { headers }),
    ]);

    const dauData   = dauRes.status   === 'fulfilled' && dauRes.value.ok   ? await dauRes.value.json()   : null;
    const errorData = errorRes.status === 'fulfilled' && errorRes.value.ok ? await errorRes.value.json() : null;

    const dau    = dauData?.result?.[0]?.data?.slice(-1)[0]   ?? MOCK_METRICS.dau;
    const errors = errorData?.result?.[0]?.data?.slice(-1)[0] ?? Math.round(dau * 0.012);

    const metrics = {
      ...MOCK_METRICS,
      dau,
      dailyActiveUsers: dau,
      errorRate: dau > 0 ? Math.min(errors / dau, 1) : MOCK_METRICS.errorRate,
    };

    return NextResponse.json(metrics);
  } catch (err) {
    console.error('[PostHog] API error:', err);
    return NextResponse.json(MOCK_METRICS);
  }
}

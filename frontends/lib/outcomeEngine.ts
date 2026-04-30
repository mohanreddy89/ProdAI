export interface OutcomeMetrics {
  complaints?: number;
  conversionRate?: number; // 0–1
  latencyMs?: number;
}

export interface OutcomeInput {
  beforeMetrics: OutcomeMetrics;
  afterMetrics: OutcomeMetrics;
}

export interface OutcomeResult {
  improvementPercent: number;
  summary: string;
  breakdown: Array<{ metric: string; before: number; after: number; changePercent: number }>;
}

function pctChange(before: number, after: number): number {
  if (before === 0) return after > 0 ? 100 : 0;
  return Math.round(((after - before) / before) * 100);
}

function directionLabel(metric: string, change: number): string {
  // For complaints and latency, lower is better
  const lowerIsBetter = metric === 'complaints' || metric === 'latencyMs';
  const improved = lowerIsBetter ? change < 0 : change > 0;
  const abs = Math.abs(change);
  const label = lowerIsBetter
    ? metric === 'complaints' ? 'complaints' : 'latency'
    : metric === 'conversionRate' ? 'conversion rate' : metric;

  if (improved) return `${label} improved by ${abs}%`;
  if (change === 0) return `${label} unchanged`;
  return `${label} worsened by ${abs}%`;
}

export function calculateOutcome(input: OutcomeInput): OutcomeResult {
  const { beforeMetrics: b, afterMetrics: a } = input;
  const breakdown: OutcomeResult['breakdown'] = [];

  const keys: (keyof OutcomeMetrics)[] = ['complaints', 'conversionRate', 'latencyMs'];
  for (const key of keys) {
    if (b[key] !== undefined && a[key] !== undefined) {
      breakdown.push({
        metric: key,
        before: b[key] as number,
        after:  a[key] as number,
        changePercent: pctChange(b[key] as number, a[key] as number),
      });
    }
  }

  // Aggregate improvement: average of "positive" changes (inverted for lower-is-better metrics)
  const scores = breakdown.map((d) => {
    const lowerIsBetter = d.metric === 'complaints' || d.metric === 'latencyMs';
    return lowerIsBetter ? -d.changePercent : d.changePercent;
  });
  const overall = scores.length
    ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length)
    : 0;

  const descriptions = breakdown.map((d) => directionLabel(d.metric, d.changePercent));
  const summary =
    descriptions.length
      ? descriptions.join('; ') + '.'
      : 'No comparable metrics available.';

  return { improvementPercent: overall, summary, breakdown };
}

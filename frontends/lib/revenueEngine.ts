import type { AnalyticsMetrics } from './integrations/analytics';

export interface RevenueInput {
  traffic?: number;
  conversionRate?: number;
  avgOrderValue?: number;
  severity: 'critical' | 'high' | 'medium' | 'low';
  frequency: number;
  realMetrics?: AnalyticsMetrics;
}

export interface RevenueOutput {
  range: string;
  confidence: 'Low' | 'Medium' | 'High';
  assumptions: string[];
  formula: string;
  dataSource: 'real' | 'assumed';
  confidenceBoost: number;
  dataSourceExplanation: string;
}

function getDropRateRange(severity: RevenueInput['severity']): [number, number] {
  switch (severity) {
    case 'critical': return [0.05, 0.15];
    case 'high':     return [0.03, 0.08];
    case 'medium':   return [0.01, 0.03];
    case 'low':      return [0.005, 0.01];
  }
}

export function estimateConfidence(frequency: number, sources: number): 'Low' | 'Medium' | 'High' {
  if (frequency >= 5 && sources >= 3) return 'High';
  if (frequency >= 2 && sources >= 2) return 'Medium';
  return 'Low';
}

function boostConfidence(base: 'Low' | 'Medium' | 'High', boost: number): 'Low' | 'Medium' | 'High' {
  if (boost <= 0) return base;
  const tiers: Array<'Low' | 'Medium' | 'High'> = ['Low', 'Medium', 'High'];
  const idx = tiers.indexOf(base);
  return tiers[Math.min(idx + Math.floor(boost / 15), 2)];
}

export function estimateRevenueImpact(input: RevenueInput): RevenueOutput {
  const hasReal       = !!input.realMetrics;
  const confidenceBoost = hasReal ? 20 : 0;
  const dataSource: 'real' | 'assumed' = hasReal ? 'real' : 'assumed';
  const assumptions: string[] = [];

  const traffic = hasReal
    ? input.realMetrics!.dau * 30
    : (input.traffic ?? 10_000);
  const conversionRate = hasReal
    ? input.realMetrics!.conversionRate
    : (input.conversionRate ?? 0.05);
  const avgOrderValue = hasReal
    ? input.realMetrics!.avgOrderValue
    : (input.avgOrderValue ?? 50);

  if (!hasReal) {
    if (input.traffic        === undefined) assumptions.push('Traffic defaulted to 10,000 users/month — connect PostHog for real data');
    if (input.conversionRate === undefined) assumptions.push('Conversion rate defaulted to 5% — connect analytics for real data');
    if (input.avgOrderValue  === undefined) assumptions.push('AOV defaulted to $50 — connect revenue tracking for real data');
  }

  const [lowDrop, highDrop] = getDropRateRange(input.severity);
  const baseLost = traffic * conversionRate;
  const low  = Math.round(baseLost * lowDrop  * avgOrderValue);
  const high = Math.round(baseLost * highDrop * avgOrderValue);

  const baseSources   = hasReal ? 3 : (input.traffic !== undefined ? 2 : 1);
  const baseConf      = estimateConfidence(input.frequency, baseSources);
  const confidence    = boostConfidence(baseConf, confidenceBoost);

  const dataSourceExplanation = hasReal
    ? `Real PostHog data: ${traffic.toLocaleString()} monthly users (DAU×30), ${(conversionRate * 100).toFixed(1)}% CVR, $${avgOrderValue} AOV. Confidence boosted +${confidenceBoost} for verified metrics.`
    : `Assumed values — no analytics connected. ${assumptions.join(' ')} Connect PostHog to raise confidence.`;

  return {
    range: `$${low.toLocaleString()}–$${high.toLocaleString()}/month`,
    confidence,
    assumptions,
    formula: `${traffic.toLocaleString()} users × ${(conversionRate * 100).toFixed(1)}% CVR × ${(lowDrop * 100).toFixed(1)}–${(highDrop * 100).toFixed(1)}% drop × $${avgOrderValue} AOV`,
    dataSource,
    confidenceBoost,
    dataSourceExplanation,
  };
}

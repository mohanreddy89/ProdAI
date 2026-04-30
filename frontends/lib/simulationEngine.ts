import type { AnalyticsMetrics } from './integrations/analytics';

export interface SimulationInput {
  issue: string;
  metrics: AnalyticsMetrics;
  estimatedImpactPct: number;  // fraction of conversion affected, 0–1
  severity: 'critical' | 'high' | 'medium' | 'low';
  monthlyRevenue?: number;
}

export interface FixScenario {
  revenueGain: number;
  revenueGainFormatted: string;
  conversionIncrease: number;
  errorRateAfter: number;
  timeToImpact: string;
  probability: number;
  note: string;
}

export interface IgnoreScenario {
  revenueLoss: number;
  revenueLossFormatted: string;
  churnRisk: number;
  note: string;
}

export interface SimulationOutput {
  fixScenario: FixScenario;
  ignoreScenario: IgnoreScenario;
  recommendation: string;
  roi: string;
}

const SEVERITY_MULTIPLIER: Record<string, number> = {
  critical: 1.5, high: 1.2, medium: 1.0, low: 0.7,
};

const TIME_TO_IMPACT: Record<string, string> = {
  critical: '2–3 weeks', high: '3–5 weeks', medium: '5–8 weeks', low: '8–12 weeks',
};

const FIX_PROBABILITY: Record<string, number> = {
  critical: 0.85, high: 0.78, medium: 0.70, low: 0.60,
};

export function simulate(input: SimulationInput): SimulationOutput {
  const { metrics, estimatedImpactPct, severity, monthlyRevenue } = input;
  const mult         = SEVERITY_MULTIPLIER[severity] ?? 1.0;
  const monthlyUsers = metrics.dau * 30;
  const baseRevenue  = monthlyRevenue ?? (monthlyUsers * metrics.conversionRate * metrics.avgOrderValue);

  const conversionIncrease = Math.min(estimatedImpactPct * mult, 0.5);
  const revenueGain        = Math.round(baseRevenue * conversionIncrease);
  const errorRateAfter     = Math.max(0, metrics.errorRate - estimatedImpactPct * mult * 0.3);

  // Ignore scenario compounds over time (1.2× multiplier = 20% worse than point-in-time estimate)
  const ignoreRevenueLoss = Math.round(baseRevenue * estimatedImpactPct * mult * 1.2);
  const churnRisk         = Math.min(estimatedImpactPct * mult * 0.6, 0.4);

  const engCostEstimate = revenueGain * 0.25; // rough 25% of gain as engineering cost
  const roiPct          = engCostEstimate > 0
    ? Math.round((revenueGain - engCostEstimate) / engCostEstimate * 100)
    : 0;

  return {
    fixScenario: {
      revenueGain,
      revenueGainFormatted: `$${revenueGain.toLocaleString()}/mo`,
      conversionIncrease,
      errorRateAfter,
      timeToImpact: TIME_TO_IMPACT[severity] ?? '4–8 weeks',
      probability: FIX_PROBABILITY[severity] ?? 0.70,
      note: `Fixing this recovers ${(conversionIncrease * 100).toFixed(1)}% conversion and adds $${revenueGain.toLocaleString()}/mo.`,
    },
    ignoreScenario: {
      revenueLoss: ignoreRevenueLoss,
      revenueLossFormatted: `$${ignoreRevenueLoss.toLocaleString()}/mo`,
      churnRisk,
      note: `Ignoring risks $${ignoreRevenueLoss.toLocaleString()}/mo lost revenue and ${(churnRisk * 100).toFixed(0)}% churn increase over 90 days.`,
    },
    recommendation: revenueGain > 1000
      ? `Fix immediately — ROI positive within ${TIME_TO_IMPACT[severity]}`
      : 'Queue for next sprint based on priority ranking',
    roi: `${roiPct}% projected ROI on engineering investment`,
  };
}

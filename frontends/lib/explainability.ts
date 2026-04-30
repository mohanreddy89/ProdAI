import type { Recommendation } from './types';

export interface ExplainabilityOutput {
  decision: string;
  reasoning: string[];
  confidenceExplanation: string;
  dataPoints: string[];
  limitations: string[];
}

export function explainRecommendation(rec: Recommendation): ExplainabilityOutput {
  const reasoning:  string[] = [];
  const dataPoints: string[] = [];
  const limitations: string[] = [];

  if (rec.evidence_breakdown) {
    const eb = rec.evidence_breakdown;
    if (eb.user_reports > 0)
      reasoning.push(`${eb.user_reports} user report${eb.user_reports > 1 ? 's' : ''} directly mentioning this issue`);
    if (eb.jira_tickets > 0)
      reasoning.push(`${eb.jira_tickets} Jira ticket${eb.jira_tickets > 1 ? 's' : ''} linked to this problem`);
    if (eb.spike_signals > 0)
      reasoning.push(`${eb.spike_signals} metric spike signal${eb.spike_signals > 1 ? 's' : ''} detected`);
    if (eb.source_diversity > 1)
      reasoning.push(`${eb.source_diversity} distinct sources corroborating this issue`);
    dataPoints.push(`Total evidence: ${eb.total_reports} reports across ${eb.source_diversity} source${eb.source_diversity > 1 ? 's' : ''}`);
    dataPoints.push(`Evidence confidence: ${eb.confidence_pct}%`);
  } else {
    reasoning.push(`Severity: ${rec.severity} — prioritised by business impact assessment`);
    reasoning.push(`RICE score: ${rec.rice_score.toFixed(0)} — ranked among top issues`);
  }

  if (rec.revenue_impact) {
    const ri = rec.revenue_impact;
    reasoning.push(`Revenue impact: ${ri.revenue_if_fixed} projected if fixed`);
    if (ri.roi_statement) dataPoints.push(`ROI: ${ri.roi_statement}`);
  }

  dataPoints.push(`Reach: ${rec.reach}/10 — estimated user exposure`);
  dataPoints.push(`Impact: ${rec.impact}/10 — business outcome severity`);
  dataPoints.push(`Confidence: ${rec.confidence}% — evidence quality score`);
  dataPoints.push(`Effort: ${rec.effort} week${rec.effort !== 1 ? 's' : ''} — estimated implementation cost`);

  const confidenceExplanation = rec.confidence_explanation
    ?? (rec.evidence_breakdown
      ? `${rec.evidence_breakdown.confidence_pct}% confidence — ${rec.evidence_breakdown.explanation}`
      : `${rec.confidence}% confidence based on RICE scoring and available evidence`);

  if (rec.rice_data_source?.is_assumption)
    limitations.push('Some RICE inputs are estimates — connect analytics for higher precision');
  if (!rec.evidence_breakdown || rec.evidence_breakdown.total_reports < 3)
    limitations.push('Low evidence volume — confidence will increase with more feedback data');
  if (rec.is_negative_recommendation)
    limitations.push('This is a negative recommendation — consider trade-offs carefully');

  return { decision: rec.feature, reasoning, confidenceExplanation, dataPoints, limitations };
}

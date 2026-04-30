export interface ConfidenceInput {
  reports: number;
  distinctSources: number;
  hasJira: boolean;
  consistencyScore: number; // 0–1
}

export interface ConfidenceOutput {
  confidence: number;
  label: 'Low' | 'Medium' | 'High';
  explanation: string;
  evidenceBreakdown: {
    reports: number;
    sources: number;
    jira: boolean;
    consistency: number;
  };
}

function toLabel(score: number): 'Low' | 'Medium' | 'High' {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

export function calculateConfidence(input: ConfidenceInput): ConfidenceOutput {
  let base = input.reports * 10;
  if (input.distinctSources >= 2) base += 20;
  if (input.hasJira) base += 20;

  const raw   = base * Math.max(0, Math.min(1, input.consistencyScore));
  const score = Math.min(100, Math.max(0, Math.round(raw)));
  const label = toLabel(score);

  const parts: string[] = [`${input.reports} report(s)`];
  if (input.distinctSources >= 2) parts.push(`${input.distinctSources} distinct sources`);
  if (input.hasJira) parts.push('Jira ticket present');
  parts.push(`${Math.round(input.consistencyScore * 100)}% consistency`);

  return {
    confidence: score,
    label,
    explanation: `Confidence ${score}% — ${parts.join(', ')}.`,
    evidenceBreakdown: {
      reports: input.reports,
      sources: input.distinctSources,
      jira: input.hasJira,
      consistency: input.consistencyScore,
    },
  };
}

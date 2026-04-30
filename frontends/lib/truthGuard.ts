export interface TruthGuardInput {
  reports: number;
  confidence: number;
  dataAvailable: boolean;
}

export type TruthGuardStatus = 'valid' | 'low_confidence' | 'insufficient_data';

export interface TruthGuardOutput {
  status: TruthGuardStatus;
  message?: string;
  allowDisplay: true;  // always true — UI shows badge instead of hiding result
}

export function validateInsight(input: TruthGuardInput): TruthGuardOutput {
  if (!input.dataAvailable || input.reports < 2) {
    return {
      status: 'insufficient_data',
      message: 'Insufficient evidence — at least 2 reports required. Treat this insight as preliminary.',
      allowDisplay: true,
    };
  }
  if (input.confidence < 40) {
    return {
      status: 'low_confidence',
      message: `Confidence is ${input.confidence}% (below 40% threshold). More evidence will improve accuracy.`,
      allowDisplay: true,
    };
  }
  return { status: 'valid', allowDisplay: true };
}

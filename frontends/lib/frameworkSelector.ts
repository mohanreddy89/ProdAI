import type { FeedbackItem, JiraTicket } from './types';

export type Framework =
  | 'RICE'
  | 'ICE'
  | 'MoSCoW'
  | 'Kano'
  | 'WeightedScoring'
  | 'Matrix2x2';

export interface FrameworkSelection {
  framework: Framework;
  reason: string;
  confidence: 'high' | 'medium' | 'low';
}

export function selectFramework(
  feedbackItems: FeedbackItem[],
  jiraTickets: JiraTicket[],
  teamSize: number,
  _recommendationCount: number
): FrameworkSelection {
  const totalItems = feedbackItems.length + jiraTickets.length;

  const allText = [
    ...feedbackItems.map(f => f.text),
    ...jiraTickets.map(t => `${t.title || ''} ${t.description || ''}`),
  ].join(' ').toLowerCase();

  // Signal detection — single-line regexes
  const hasLargeBacklog = totalItems > 10;

  const hasQuantitativeData = /\d+%|\d+ users?|\d+ customers?|revenue|conversion|retention|churn|metric|kpi|baseline|target/.test(allText);

  const hasStakeholderLanguage = /stakeholder|leadership|executive|approval|sign.?off|prioriti|roadmap|quarter|planning|release|scope/.test(allText);

  const hasGrowthLanguage = /experiment|a\/b test|hypothesis|growth|activation|funnel|onboard|acqui|viral|referral|conversion/.test(allText);

  const hasDelightLanguage = /delight|amazing|wow|surprise|exceed expectation|would love|nice to have|feature request|love the/.test(allText);

  const hasMultipleStakeholders = /disagree|conflict|competing|different teams?|cross.?functional|department|stakeholders? want/.test(allText);

  const isSmallTeam = teamSize <= 2;

  const isVisualContext = /workshop|whiteboard|visual|diagram|together|session|map it/.test(allText);

  // Framework selection — ordered by signal strength
  if (hasLargeBacklog && hasQuantitativeData) {
    return {
      framework: 'RICE',
      reason: 'Your input contains quantitative data across a large backlog — RICE gives you a defensible numeric score for each item.',
      confidence: 'high',
    };
  }

  if (hasGrowthLanguage && !hasLargeBacklog) {
    return {
      framework: 'ICE',
      reason: 'Your input signals growth experiments — ICE scores quickly so you can run tests without over-engineering the prioritisation.',
      confidence: 'high',
    };
  }

  if (hasStakeholderLanguage && !hasQuantitativeData) {
    return {
      framework: 'MoSCoW',
      reason: 'Your input involves stakeholder decisions and release scoping — MoSCoW gives everyone a shared language for what ships and what waits.',
      confidence: 'high',
    };
  }

  if (hasDelightLanguage) {
    return {
      framework: 'Kano',
      reason: 'Your input includes feature requests and delight signals — Kano separates must-haves from delighters so you invest in the right places.',
      confidence: 'medium',
    };
  }

  if (hasMultipleStakeholders) {
    return {
      framework: 'WeightedScoring',
      reason: 'Your input shows competing stakeholder priorities — Weighted Scoring lets you assign importance weights so the decision reflects the whole team.',
      confidence: 'medium',
    };
  }

  if (isSmallTeam && isVisualContext) {
    return {
      framework: 'Matrix2x2',
      reason: 'Small team with workshop context — a 2×2 matrix gives visual clarity fast without complex scoring.',
      confidence: 'medium',
    };
  }

  return {
    framework: 'RICE',
    reason: 'Using RICE as default — add more specific feedback context to get a tailored framework recommendation.',
    confidence: 'low',
  };
}

export const FRAMEWORK_LABELS: Record<Framework, string> = {
  RICE: 'RICE',
  ICE: 'ICE',
  MoSCoW: 'MoSCoW',
  Kano: 'Kano',
  WeightedScoring: 'Weighted Scoring',
  Matrix2x2: '2×2 Matrix',
};

export const FRAMEWORK_DESCRIPTIONS: Record<Framework, string> = {
  RICE: 'Reach × Impact × Confidence ÷ Effort — best for large backlogs with data',
  ICE: 'Impact × Confidence × Ease — best for growth experiments, fast scoring',
  MoSCoW: "Must / Should / Could / Won't — best for release scoping with stakeholders",
  Kano: 'Basic / Performance / Delight — best for feature strategy and user satisfaction',
  WeightedScoring: 'Weighted criteria sum — best for multi-stakeholder complex decisions',
  Matrix2x2: 'Value vs Effort plot — best for visual team workshops',
};

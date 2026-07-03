import { aiApi } from '@/lib/api';
import { feedbackContextStr, buildAnalysisPrompt, extractJson } from '@/lib/prompts';
import type { FeedbackItem, JiraTicket, AnalysisResult } from '@/lib/types';

function toArr(v: unknown, splitComma = false): unknown[] {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') return splitComma ? v.split(',').map(s => s.trim()).filter(Boolean) : (v ? [v] : []);
  return [];
}

export async function runAnalysis(
  feedbackItems: FeedbackItem[],
  jiraTickets: JiraTicket[],
  analysisType: 'feature_requests' | 'pain_points' | 'comprehensive' = 'comprehensive'
): Promise<AnalysisResult> {
  const ctx = feedbackContextStr(feedbackItems, jiraTickets);
  const { system, user } = buildAnalysisPrompt(ctx, analysisType);
  const { content } = await aiApi.chat(
    [{ role: 'system', content: system }, { role: 'user', content: user }],
    0.0
  );
  const raw = extractJson(content);
  return {
    ...raw,
    key_themes:           toArr(raw.key_themes, true),
    critical_issues:      toArr(raw.critical_issues),
    top_pain_points:      toArr(raw.top_pain_points),
    top_feature_requests: toArr(raw.top_feature_requests),
    strategic_insights:   toArr(raw.strategic_insights),
    urgent_items:         toArr(raw.urgent_items),
  } as AnalysisResult;
}

import {
  feedbackContextStr,
  buildAnalysisPrompt,
  buildRecommendationsPrompt,
  buildRoadmapPrompt,
  buildSpecPrompt,
  buildHandoffPrompt,
  extractJson,
} from '@/lib/prompts';
import type {
  FeedbackItem,
  JiraTicket,
  AnalysisResult,
  Recommendation,
  RoadmapItem,
  ProductSpec,
  HandoffPrompt,
} from '@/lib/types';

export type AICallFn = (
  messages: Array<{ role: string; content: string }>
) => Promise<{ content: string }>;

export interface PipelineInput {
  feedbackItems: FeedbackItem[];
  jiraTickets: JiraTicket[];
  analysisType?: 'feature_requests' | 'pain_points' | 'comprehensive';
}

export interface PipelineOutput {
  analysis: AnalysisResult;
  recommendations: Recommendation[];
  roadmap: RoadmapItem[];
  specs: ProductSpec | null;
  handoff: HandoffPrompt | null;
}

function toMessages(prompt: { system: string; user: string }): Array<{ role: string; content: string }> {
  return [
    { role: 'system', content: prompt.system },
    { role: 'user',   content: prompt.user },
  ];
}

async function runAnalysis(callAI: AICallFn, input: PipelineInput): Promise<AnalysisResult> {
  const ctx    = feedbackContextStr(input.feedbackItems, input.jiraTickets);
  const prompt = buildAnalysisPrompt(ctx, input.analysisType ?? 'comprehensive');
  const res    = await callAI(toMessages(prompt));
  return extractJson(res.content) as AnalysisResult;
}

async function runRecommendations(
  callAI: AICallFn,
  analysis: AnalysisResult
): Promise<Recommendation[]> {
  const prompt = buildRecommendationsPrompt(analysis, 5, 'small');
  const res    = await callAI(toMessages(prompt));
  return extractJson(res.content) as Recommendation[];
}

async function runRoadmap(
  callAI: AICallFn,
  recommendations: Recommendation[]
): Promise<RoadmapItem[]> {
  const prompt = buildRoadmapPrompt(recommendations, 2, 4, 4);
  const res    = await callAI(toMessages(prompt));
  return extractJson(res.content) as RoadmapItem[];
}

async function runSpecs(
  callAI: AICallFn,
  input: PipelineInput,
  recommendations: Recommendation[]
): Promise<ProductSpec | null> {
  if (!recommendations.length) return null;
  const ctx    = feedbackContextStr(input.feedbackItems, input.jiraTickets);
  const prompt = buildSpecPrompt(recommendations[0], ctx);
  const res    = await callAI(toMessages(prompt));
  return extractJson(res.content) as ProductSpec;
}

async function runHandoff(
  callAI: AICallFn,
  input: PipelineInput,
  spec: ProductSpec | null
): Promise<HandoffPrompt | null> {
  if (!spec) return null;
  const ctx    = feedbackContextStr(input.feedbackItems, input.jiraTickets);
  const prompt = buildHandoffPrompt(spec, ctx);
  const res    = await callAI(toMessages(prompt));
  return extractJson(res.content) as HandoffPrompt;
}

export async function runPipeline(
  callAI: AICallFn,
  input: PipelineInput
): Promise<PipelineOutput> {
  const analysis        = await runAnalysis(callAI, input);
  const recommendations = await runRecommendations(callAI, analysis);
  const roadmap         = await runRoadmap(callAI, recommendations);
  const specs           = await runSpecs(callAI, input, recommendations);
  const handoff         = await runHandoff(callAI, input, specs);

  return { analysis, recommendations, roadmap, specs, handoff };
}

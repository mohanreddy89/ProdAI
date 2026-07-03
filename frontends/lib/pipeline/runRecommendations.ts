import { aiApi } from '@/lib/api';
import { buildRecommendationsPrompt, extractJson } from '@/lib/prompts';
import type { AnalysisResult, Recommendation } from '@/lib/types';
import type { Framework } from '@/lib/frameworkSelector';

export async function runRecommendations(
  analysis: AnalysisResult,
  numRecs: number = 5,
  teamSize: string = 'Small (2-5)',
  framework: Framework = 'RICE'
): Promise<Recommendation[]> {
  const { system, user } = buildRecommendationsPrompt(analysis, numRecs, teamSize, framework);
  const { content } = await aiApi.chat(
    [{ role: 'system', content: system }, { role: 'user', content: user }],
    0.0
  );
  const recs = extractJson(content);
  if (!Array.isArray(recs)) throw new Error('Expected an array of recommendations');
  return recs as Recommendation[];
}

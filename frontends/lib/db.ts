// Frontend DB client — all persistence calls go through the Express backend.
// New Supabase tables required: pipeline_runs, outcomes, metrics_history.
// SQL to run in Supabase dashboard:
//
//   create table pipeline_runs (
//     id uuid primary key default gen_random_uuid(),
//     user_id uuid not null references auth.users(id),
//     workspace_id uuid,
//     name text not null,
//     feedback jsonb,
//     analysis_result jsonb,
//     recommendations jsonb,
//     roadmap jsonb,
//     specs jsonb,
//     handoff jsonb,
//     created_at timestamptz default now()
//   );
//
//   create table outcomes (
//     id uuid primary key default gen_random_uuid(),
//     user_id uuid not null references auth.users(id),
//     workspace_id uuid,
//     feature_name text not null,
//     issue_description text,
//     deployed_at timestamptz,
//     predicted_impact jsonb,
//     actual_metrics jsonb,
//     created_at timestamptz default now()
//   );
//
//   create table metrics_history (
//     id uuid primary key default gen_random_uuid(),
//     user_id uuid not null references auth.users(id),
//     workspace_id uuid,
//     project_id text,
//     metrics jsonb not null,
//     fetched_at timestamptz default now()
//   );

export interface PipelineRunData {
  name: string;
  feedback:        unknown;
  analysisResult:  unknown;
  recommendations: unknown;
  roadmap:         unknown;
  specs:           unknown | null;
  handoff:         unknown | null;
  workspaceId?:    string;
}

export interface OutcomeData {
  featureName:       string;
  issueDescription:  string;
  deployedAt:        string;
  predictedImpact:   unknown;
  actualMetrics?:    unknown;
  workspaceId?:      string;
}

export interface PastRun {
  id:           string;
  name:         string;
  createdAt:    string;
  analysisType: string;
}

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL ?? '/api/backend';

function authHeaders(token: string): HeadersInit {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

export async function savePipelineRun(data: PipelineRunData, token: string): Promise<{ id: string }> {
  const res = await fetch(`${BACKEND}/api/pipeline-runs`, {
    method:  'POST',
    headers: authHeaders(token),
    body:    JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`savePipelineRun failed: ${res.status}`);
  return res.json();
}

export async function fetchPastRuns(token: string): Promise<PastRun[]> {
  const res = await fetch(`${BACKEND}/api/pipeline-runs`, {
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error(`fetchPastRuns failed: ${res.status}`);
  const { runs } = await res.json();
  return runs as PastRun[];
}

export async function saveOutcome(data: OutcomeData, token: string): Promise<{ id: string }> {
  const res = await fetch(`${BACKEND}/api/outcomes`, {
    method:  'POST',
    headers: authHeaders(token),
    body:    JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`saveOutcome failed: ${res.status}`);
  return res.json();
}

export async function fetchOutcomes(token: string): Promise<OutcomeData[]> {
  const res = await fetch(`${BACKEND}/api/outcomes`, {
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error(`fetchOutcomes failed: ${res.status}`);
  const { outcomes } = await res.json();
  return outcomes as OutcomeData[];
}

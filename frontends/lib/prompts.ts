import type { FeedbackItem, JiraTicket, AnalysisResult, Recommendation, ProductSpec, PRDDocument } from './types';
import type { Framework } from './frameworkSelector';

export function feedbackContextStr(feedbackItems: FeedbackItem[], jiraTickets: JiraTicket[]): string {
  const lines: string[] = [];
  feedbackItems.forEach((fb, i) => {
    const customer = fb.customer ? ` [${fb.customer}]` : '';
    lines.push(`${i + 1}. [${fb.source}]${customer}: ${fb.text}`);
  });
  if (jiraTickets.length > 0) {
    lines.push('\nJIRA TICKETS:');
    jiraTickets.forEach((t) => {
      lines.push(`- ${t.id}: ${t.title} (Priority: ${t.priority}) — ${t.description || ''}`);
    });
  }
  return lines.length > 0 ? lines.join('\n') : 'No customer feedback provided.';
}

// ── Analysis ──────────────────────────────────────────────────────────────────

export function buildAnalysisPrompt(
  feedbackCtx: string,
  analysisType: 'feature_requests' | 'pain_points' | 'comprehensive'
): { system: string; user: string } {
  const typeInstruction = {
    feature_requests:
      'Focus on feature requests ONLY — things users explicitly ask to be built that do not yet exist. Do NOT classify positive feedback ("X works great") as feature requests.',
    pain_points:
      'Focus on pain points and problems users experience. Prioritise by business impact: revenue-blocking > crashes > performance > UX > cosmetic.',
    comprehensive:
      'Comprehensive analysis: pain points, feature requests, sentiment, strategic insights. Prioritise by business impact, not frequency.',
  }[analysisType];

  const itemCount = feedbackCtx.split('\n').filter(l => l.match(/^\d+\./)).length;
  const ctx = feedbackCtx.length > 3500 ? feedbackCtx.slice(0, 3500) + '\n[...truncated]' : feedbackCtx;

  return {
    system: 'You are a senior product analysis AI. Respond with valid JSON only. No markdown fences.',
    user: `You are a principal product manager analysing customer feedback with executive judgement. ${typeInstruction}

STRICT RULES:
1. Use ONLY the ${itemCount} feedback item(s) below — never invent issues not present in the data.
2. Rank by BUSINESS IMPACT: revenue-blocking > crashes > performance > UX > cosmetic.
3. Positive feedback ("X works great") is NOT a pain point — route it to satisfaction_signals only.
4. If fewer than 3 items: set not_enough_data: true and data_confidence below 40.
5. ROOT CAUSE: For critical/high issues identify the mechanical cause, not just the category. Bad: "API issue". Good: "Sequential API calls with no parallelism cause timeout under load."
6. SPIKE DETECTION: Multiple users hitting the same issue suddenly = likely release regression. Flag it.
7. SILENT CRITICAL: 1 user reporting a crash or data loss is still P0 — flag it, never downplay it.
8. DUPLICATES: Merge feedback items describing the same root issue into one canonical entry.
9. CO-LOCATION: Group issues by screen/surface — 2+ issues on the same surface = combined fix candidate.
10. CONFLICTING FEEDBACK: If users disagree on a feature, flag the conflict — do not make a recommendation without noting it.

CUSTOMER FEEDBACK:
${ctx}

Respond with ONLY valid JSON:
{
  "summary": "2-3 sentence executive summary: #1 revenue risk, #1 quick win, overall health",
  "not_enough_data": false,
  "data_confidence": 75,
  "data_confidence_reason": "Based on N items from X distinct sources",
  "key_themes": ["theme1", "theme2", "theme3"],
  "sentiment_breakdown": {"positive": 0, "negative": 0, "neutral": 0, "mixed": 0},
  "critical_issues": ["Revenue-blocking or crash issue with evidence"],
  "impact_tiers": {
    "tier1_critical": ["Revenue-blocking or crash issues"],
    "tier2_high": ["Core feature broken or severe performance degradation"],
    "tier3_medium": ["UX issues, moderate performance problems"],
    "tier4_low": ["Cosmetic, nice-to-have enhancements"]
  },
  "top_pain_points": [
    {"issue": "Precise pain point from feedback", "severity": "Critical|High|Medium|Low", "business_impact": "Revenue/retention consequence", "surface": "Screen or feature area affected"}
  ],
  "top_feature_requests": ["Explicit user request for a new feature — only if user asked for it"],
  "root_cause_analysis": [
    {
      "issue": "Issue title matching a critical_issue or top_pain_point",
      "likely_cause": "API/Backend|Infrastructure/DevOps|Frontend/UI|Data/Database|Third-party Integration|Unknown",
      "mechanical_reason": "Specific technical reason — e.g. 'Sequential API calls with no parallelism cause timeout'",
      "evidence": "Direct reference or quote from the feedback",
      "recommended_investigation": "Specific file, query, or system to check"
    }
  ],
  "spike_detection": [
    {"pattern": "Spike pattern observed", "suspected_trigger": "Likely cause", "affected_issues": ["issue"], "confidence": "High|Medium|Low"}
  ],
  "silent_critical_issues": [
    {"issue": "Issue from feedback only", "why_silent": "Only 1 report but high severity", "recommended_action": "Specific action"}
  ],
  "conflicting_feedback": [
    {"feature_or_area": "Feature", "pro_signal": "What some users like", "con_signal": "What others dislike", "recommendation": "Segment before acting"}
  ],
  "duplicate_issues": [
    {"canonical_issue": "Root issue description", "duplicates": ["Alternative wording"], "merged_count": 2, "evidence_sources": "N users · M Jira tickets"}
  ],
  "co_location_clusters": [
    {"surface": "Screen or feature area from feedback", "issues": ["Issue A", "Issue B"], "combined_investigation_candidate": true, "severity": "Critical|High|Medium|Low"}
  ],
  "satisfaction_signals": [
    {"feedback": "Positive quote from user", "confidence_contribution": "Signal that X is working well"}
  ],
  "strategic_insights": ["Non-obvious insight with business consequence if ignored"],
  "urgent_items": ["Action needed before next release"],
  "analysis_type": "${analysisType}"
}`,
  };
}

// ── Recommendations — multi-framework ────────────────────────────────────────

const FRAMEWORK_INSTRUCTIONS: Record<Framework, string> = {
  RICE: `Score each recommendation using RICE:
- Reach: estimated users affected per quarter (number)
- Impact: effect on goal if it works (0.25 / 0.5 / 1 / 2 / 3)
- Confidence: how sure are you (percentage as decimal 0.1–1.0)
- Effort: person-months to implement (number)
- rice_score = (reach × impact × confidence * 100) / effort
Include fields: rank, rice_score, reach, impact, confidence, effort.
ORDER: Revenue-blocking > Crashes > Performance > UX > Cosmetic.`,

  ICE: `Score each recommendation using ICE:
- Impact: potential effect if successful (1–10)
- Confidence: certainty this will work (1–10)
- Ease: how easy to implement (1–10, higher = easier)
- ice_score = impact × confidence × ease
Include fields: rank, ice_score, ice_impact, ice_confidence, ice_ease.
ORDER: highest ice_score first.`,

  MoSCoW: `Categorise each recommendation using MoSCoW:
- "must": critical for launch, non-negotiable
- "should": important but not critical
- "could": nice to have if time permits
- "wont": explicitly out of scope this cycle
Include fields: rank, moscow_category ("must"|"should"|"could"|"wont"), moscow_rationale.
ORDER: must → should → could → wont.`,

  Kano: `Categorise each recommendation using the Kano model:
- "basic": expected feature, causes dissatisfaction if absent
- "performance": more = better satisfaction (linear)
- "delight": unexpected, causes delight when present
- "indifferent": users don't care either way
Include fields: rank, kano_category ("basic"|"performance"|"delight"|"indifferent"), kano_satisfaction_impact.
ORDER: basic → delight → performance → indifferent.`,

  WeightedScoring: `Score each recommendation using Weighted Scoring.
Criteria and weights:
- user_value: 35% (score 1–10)
- business_impact: 30% (score 1–10)
- feasibility: 20% (score 1–10)
- strategic_alignment: 15% (score 1–10)
weighted_score = (user_value×3.5 + business_impact×3 + feasibility×2 + strategic_alignment×1.5)
Include fields: rank, weighted_score, ws_user_value, ws_business_impact, ws_feasibility, ws_strategic_alignment.
ORDER: highest weighted_score first.`,

  Matrix2x2: `Plot each recommendation on a Value vs Effort 2×2 matrix.
Quadrants:
- "quick_win": High Value + Low Effort → do first
- "major_project": High Value + High Effort → plan carefully
- "fill_in": Low Value + Low Effort → do if time
- "time_sink": Low Value + High Effort → avoid
Include fields: rank, matrix_quadrant ("quick_win"|"major_project"|"fill_in"|"time_sink"), matrix_value ("low"|"high"), matrix_effort ("low"|"high").
ORDER: quick_win → major_project → fill_in → time_sink.`,
};

export function buildRecommendationsPrompt(
  analysis: AnalysisResult,
  numRecs: number,
  teamSize: string,
  framework: Framework = 'RICE'
): { system: string; user: string } {
  const criticalIssues = (analysis as any).critical_issues?.join(', ') || '';
  const impactTiers = (analysis as any).impact_tiers
    ? `Critical: ${((analysis as any).impact_tiers.tier1_critical || []).join(', ')}\nHigh: ${((analysis as any).impact_tiers.tier2_high || []).join(', ')}`
    : '';

  const painPoints = Array.isArray(analysis.top_pain_points)
    ? analysis.top_pain_points.slice(0, 8).map((p: any) => typeof p === 'string' ? p : p.issue || '').join(', ')
    : '';
  const featureReqs = Array.isArray(analysis.top_feature_requests)
    ? analysis.top_feature_requests.slice(0, 5).map((f: any) => typeof f === 'string' ? f : f.feature || '').join(', ')
    : '';
  const insights = Array.isArray(analysis.strategic_insights)
    ? analysis.strategic_insights.slice(0, 3).map((s: any) => typeof s === 'string' ? s : String(s)).join(', ')
    : '';

  return {
    system: 'You are a product prioritisation AI. Respond with valid JSON array only. No markdown fences.',
    user: `Generate exactly ${numRecs} prioritised feature recommendations using the ${framework} framework.

FRAMEWORK INSTRUCTIONS:
${FRAMEWORK_INSTRUCTIONS[framework]}

ANALYSIS CONTEXT:
Summary: ${analysis.summary}
Key Themes: ${analysis.key_themes.slice(0, 5).join(', ')}
${criticalIssues ? `Critical Issues: ${criticalIssues}` : ''}
${impactTiers ? `Impact Tiers:\n${impactTiers}` : ''}
Pain Points: ${painPoints}
Feature Requests: ${featureReqs}
Insights: ${insights}
Team Size: ${teamSize}

Each item in the JSON array MUST include:
- rank (number, 1-based)
- feature (string)
- category (string)
- priority ("Critical"|"High"|"Medium"|"Low")
- description (string, 2-3 sentences)
- business_impact (string)
- estimated_time (string)
- team_needed (string[])
- success_metrics (string[])
- framework ("${framework}")
- [all framework-specific fields listed above]

Return ONLY valid JSON array. No markdown. No explanation.`,
  };
}

// ── Roadmap ───────────────────────────────────────────────────────────────────

export function buildRoadmapPrompt(
  recommendations: Recommendation[],
  sprintWeeks: number,
  teamMembers: number,
  _quarters: number,   // kept for API compat; always 3 horizons now
  capacityDays?: number
): { system: string; user: string } {
  const total = recommendations.length;
  const third = Math.ceil(total / 3);
  const nowCap  = capacityDays ?? sprintWeeks * teamMembers * 5;
  const nextCap = nowCap * 3;

  // Capacity-aware pre-assignment: sort by RICE score, fill Now first
  const sorted = [...recommendations].sort((a, b) => (b.rice_score ?? 0) - (a.rice_score ?? 0));
  let nowUsed = 0, nextUsed = 0;

  const capacityAssigned = sorted.map(r => {
    const days = r.effort * 20;
    let horizon: 'Now' | 'Next' | 'Later';
    if (nowUsed + days <= nowCap)   { horizon = 'Now';  nowUsed  += days; }
    else if (nextUsed + days <= nextCap) { horizon = 'Next'; nextUsed += days; }
    else                            { horizon = 'Later'; }
    return { r, horizon, days };
  });

  // Pre-assign horizon so AI cannot change it
  const assigned = recommendations.map((r, i) => {
    // Find the capacity-aware assignment for this rec
    const ca = capacityAssigned.find(x => x.r === r);
    const horizon: 'Now' | 'Next' | 'Later' = ca ? ca.horizon
      : (i < third ? 'Now' : i < third * 2 ? 'Next' : 'Later');

    // Map legacy priority → P-tier
    const pMap: Record<string, string> = { Critical: 'P0', High: 'P1', Medium: 'P2', Low: 'P3' };
    const pTier = pMap[r.priority] ?? 'P2';

    // Map effort weeks → size
    const weeks = r.effort ?? 2;
    const size = weeks <= 0.5 ? 'S' : weeks <= 2 ? 'M' : weeks <= 4 ? 'L' : 'XL';

    return { rec: r, horizon, pTier, size };
  });

  const recLines = assigned.map(({ rec, horizon, pTier, size }, i) =>
    `${i + 1}. [${horizon}] ${rec.feature} | ${pTier} | Effort ${size} | ${rec.description?.slice(0, 120) ?? ''}`
  ).join('\n');

  return {
    system: 'You are a product roadmap AI. Respond with valid JSON array only. No markdown fences.',
    user: `Build a Now / Next / Later product roadmap from these pre-assigned items.
Team: ${teamMembers} people · ${sprintWeeks}-week sprints · ${nowCap} person-days capacity for Now · ${nextCap} person-days capacity for Next.

ITEMS (horizon is fixed — do not change it):
${recLines}

CAPACITY: Now = ${nowCap} person-days, Next = ${nextCap} person-days. Each person-month effort = 20 person-days.
EFFORT GUIDE:  S = 1–3 days  |  M = 1–2 weeks  |  L = 2–4 weeks  |  XL = 1+ month
PRIORITY GUIDE: P0 = ship now or revenue at risk | P1 = this quarter | P2 = can move | P3 = nice to have

OUTPUT RULES:
- NOW items:   include problem, user_effect, solution, pillar, done_when, success_metric
- NEXT items:  same as NOW, plus validation_gate (what must be true before this ships)
- LATER items: include objective, key_output, dependency, strategic_bet, pillar

Derive 3–4 strategic pillars from the feature categories (e.g. "Stability", "Growth", "UX", "Performance").

Respond with ONLY a valid JSON array — one object per item:
[{
  "quarter": "Now",
  "phase_theme": "In Progress",
  "month": "0–3 months",
  "feature": "Feature name",
  "category": "Stability|Performance|UX|Enhancement",
  "severity": "Critical|High|Medium|Low",
  "priority": "P0|P1|P2|P3",
  "effort_size": "S|M|L|XL",
  "effort_weeks": 2,
  "description": "One-sentence summary of what will be built",
  "problem": "What is broken or missing today",
  "user_effect": "How this hurts or blocks users",
  "solution": "What we will build to fix it",
  "pillar": "Stability",
  "done_when": "Measurable definition of done",
  "success_metric": "Single measurable metric",
  "validation_gate": "For Next only — what must be validated before shipping",
  "objective": "For Later only — high-level objective",
  "key_output": "For Later only — tangible output",
  "dependency": "For Later only — what this depends on",
  "strategic_bet": "For Later only — the hypothesis being tested",
  "team": ["Backend", "Frontend"],
  "deliverables": ["Deliverable 1", "Deliverable 2"],
  "success_metrics": ["Metric 1"],
  "status": "planned"
}]`,
  };
}

// ── Product Spec ──────────────────────────────────────────────────────────────

export function buildSpecPrompt(
  rec: Recommendation,
  feedbackCtx: string
): { system: string; user: string } {
  const ctx = feedbackCtx.length > 800 ? feedbackCtx.slice(0, 800) + '\n[...truncated]' : feedbackCtx;

  return {
    system: 'You are a product spec writer. Respond with valid JSON only. No markdown fences.',
    user: `Write a concise product spec for this feature.

FEATURE: ${rec.feature}
Priority: ${rec.priority}
Description: ${rec.description}
Business Impact: ${(rec as any).business_impact || ''}
Team: ${(rec.team_needed || []).join(', ')}
RICE Score: ${rec.rice_score}

CUSTOMER FEEDBACK:
${ctx}

Respond with ONLY valid JSON:
{
  "feature_name": "string",
  "one_liner": "one sentence description",
  "problem_statement": "2-3 sentences citing specific feedback",
  "acceptance_criteria": [
    {"id": "AC-1", "criterion": "Given X, when Y, then Z (measurable)", "how_to_test": "test steps"}
  ],
  "data_model_changes": {
    "new_tables": [{"table": "table_name", "fields": ["field: type"], "reason": "why needed"}],
    "modified_tables": [{"table": "existing_table", "changes": "what changes"}]
  },
  "workflow_changes": {
    "before": ["Old step 1", "Old step 2"],
    "after": ["New step 1", "New step 2"],
    "delta_summary": "What fundamentally changes"
  },
  "ui_changes": {
    "screens_affected": ["screen name"],
    "new_components": ["ComponentName — what it does"],
    "modified_components": ["ComponentName — what changes"],
    "ux_notes": "Key UX guidance"
  },
  "out_of_scope": ["item not included"],
  "open_questions": ["question for eng or design"],
  "customer_evidence": ["relevant quote from feedback"]
}`,
  };
}

// ── Engineering Handoff ───────────────────────────────────────────────────────

export function buildHandoffPrompt(
  spec: ProductSpec,
  feedbackCtx: string
): { system: string; user: string } {
  const acs = spec.acceptance_criteria?.map((ac, i) => `${i + 1}. ${ac.criterion}`).join('\n') || 'N/A';
  const ctx = feedbackCtx.length > 400 ? feedbackCtx.slice(0, 400) + '\n[truncated]' : feedbackCtx;

  return {
    system: 'You are an engineering task planner. Respond with valid JSON only. No markdown fences.',
    user: `Break this feature into 10 atomic coding tasks for a developer.

FEATURE: ${spec.feature_name}
PROBLEM: ${spec.problem_statement}
ACCEPTANCE CRITERIA:
${acs}
FEEDBACK: ${ctx}

Generate exactly 10 tasks in this order:
T-01: Database — schema/migration changes
T-02: Backend — core business logic/service
T-03: Backend — REST API endpoints
T-04: Frontend — UI components
T-05: Frontend — API integration + state
T-06: Observability — logging and metrics
T-07: Infra — caching/queue/rate limiting (if needed)
T-08: Test — unit + integration tests
T-09: Rollout — feature flag setup
T-10: EdgeCase — edge case validation tests

Respond with ONLY valid JSON:
{
  "feature_name": "string",
  "agent_context": "2-3 sentences of context for the developer",
  "tasks": [
    {
      "task_id": "T-01",
      "title": "Verb-first specific title",
      "category": "Database|Backend|Frontend|Observability|Infra|Test|Rollout|EdgeCase",
      "file_or_component": "realistic/path/to/file.ts",
      "context": "One sentence why this task exists",
      "what_to_build": "Concise description of what to implement",
      "customer_justification": "Why this matters to users",
      "acceptance_criteria": ["Given X when Y then Z"],
      "depends_on": [],
      "priority": "P0|P1|P2"
    }
  ]
}`,
  };
}

// ── PRD Generator ─────────────────────────────────────────────────────────────

export function buildPRDPrompt(
  requirement: string,
  options: {
    audience?: string;
    businessGoals?: string;
    constraints?: string;
    timeline?: string;
  } = {}
): { system: string; user: string } {
  const optionsBlock = [
    options.audience      ? `Audience: ${options.audience}` : null,
    options.businessGoals ? `Goals: ${options.businessGoals}` : null,
    options.constraints   ? `Constraints: ${options.constraints}` : null,
    options.timeline      ? `Timeline: ${options.timeline}` : null,
  ].filter(Boolean).join('\n');

  // Truncate only if truly enormous; 3000 chars keeps full context for most requirements
  const req = requirement.length > 3000 ? requirement.slice(0, 3000) + '...' : requirement;

  return {
    system: 'You are a JSON API that outputs product requirements documents. You MUST output ONLY raw valid JSON — no markdown fences, no backticks, no explanation text before or after, no comments inside JSON. Start your response with { and end with }.',
    user: `Write a Product Requirements Document for this requirement:

${req}
${optionsBlock ? `\nCONTEXT:\n${optionsBlock}` : ''}

Rules:
- Cover EVERY feature, integration, and constraint explicitly mentioned in the requirement — do not omit any.
- Acceptance criteria: use "Given/When/Then" with measurable thresholds.
- Functional requirements: use "The system SHALL [action]" format.
- Keep descriptions concise (1-2 sentences each).
- Array fields (user_stories, functional_requirements, etc.): include as many items as needed to fully represent all stated requirements. Simple requirements get 2-3 items; complex or multi-feature requirements must produce enough items to cover every mentioned capability.

KPI Rules (important):
- Scan the requirement text for any metrics or KPIs the user explicitly mentioned. Preserve every one of them exactly, tagged source="user_defined".
- Then infer 3-5 ADDITIONAL metrics the user did NOT mention, covering the categories they missed from: adoption, engagement, retention, operational performance, business/revenue impact. Tag these source="inferred" and include a one-sentence rationale explaining why this metric matters for this specific feature.
- Never duplicate a user_defined metric as an inferred one.
- Total success_metrics should be 4-8 entries combining both sources.

Respond with ONLY this JSON:
{
  "title": "Feature name",
  "version": "1.0",
  "executive_summary": "2-3 sentences: what is built, problem solved, business outcome",
  "problem_statement": "Who is affected, what fails today, why it matters",
  "goals": ["Measurable goal with metric"],
  "non_goals": ["Out-of-scope item"],
  "target_users": [
    {"persona": "Name", "description": "Who they are", "needs": ["specific need"]}
  ],
  "user_stories": [
    {"id": "US-1", "as_a": "persona", "i_want": "capability", "so_that": "benefit", "priority": "Must Have"}
  ],
  "functional_requirements": [
    {"id": "FR-1", "category": "Core", "requirement": "The system SHALL do X when Y", "priority": "Must Have"}
  ],
  "acceptance_criteria": [
    {"id": "AC-1", "linked_fr": "FR-1", "criterion": "Measurable condition", "test_scenario": "Given X, when Y, then Z"}
  ],
  "non_functional_requirements": [
    {"category": "Performance", "requirement": "Response within 2s p95", "target": "<2s p95"}
  ],
  "edge_cases": [
    {"scenario": "Edge case description", "expected_behaviour": "System response", "priority": "Must Have"}
  ],
  "success_metrics": [
    {"metric": "User-provided metric name", "baseline": "current value or N/A", "target": "Goal value", "measurement": "How to measure", "source": "user_defined"},
    {"metric": "Inferred metric name", "baseline": "N/A", "target": "Goal value", "measurement": "How to measure", "source": "inferred", "rationale": "One sentence explaining why this metric matters for this feature"}
  ],
  "timeline": [
    {"phase": "Phase 1: Foundation", "duration": "4 weeks", "deliverables": ["Deliverable"]}
  ],
  "rollout_strategy": {
    "feature_flag_name": "feature_snake_case",
    "rollout_plan": [
      {"stage": "Internal", "percentage": "5%", "criteria": "No P0 bugs in 48h"},
      {"stage": "Beta", "percentage": "20%", "criteria": "Error rate <0.1% over 7 days"},
      {"stage": "GA", "percentage": "100%", "criteria": "Metrics trending to target"}
    ],
    "rollback_criteria": "Rollback if error rate >1% or any P0 in production"
  },
  "risks": [
    {"risk": "Risk description", "likelihood": "Medium", "impact": "High", "mitigation": "Mitigation action"}
  ],
  "open_questions": ["Blocking question before launch"],
  "assumptions": ["Assumption this PRD relies on"],
  "dependencies": ["External or team dependency"]
}`,
  };
}

// ── Dev Tickets Generator ─────────────────────────────────────────────────────

export function buildDevTicketsPrompt(
  source: string,
  sourceType: 'prd' | 'requirement'
): { system: string; user: string } {
  const truncated = source.length > 2000 ? source.slice(0, 2000) + '\n[...truncated]' : source;

  return {
    system: 'You are a principal engineer. Respond with a valid JSON array only. No markdown fences.',
    user: `Convert this ${sourceType === 'prd' ? 'PRD' : 'requirement'} into development tickets.

${sourceType === 'prd' ? 'PRD:' : 'REQUIREMENT:'}
${truncated}

RULES:
1. Generate 8-12 tickets total as Epics, Stories, and Tasks.
2. Order: Epics first, then Stories, then Tasks.
3. Every ticket MUST include: id, type, title, description, acceptance_criteria (3+ items in Given/When/Then format), priority, story_points, labels, dependencies, team.
4. Story points: 1=trivial, 2=small, 3=medium, 5=large, 8=very large.
5. Include tickets for: DB schema, API, UI, error handling, and tests.
6. Add epic_id to Stories and Tasks. Add story_id to Tasks.
7. Sequence correctly: DB before backend, API before frontend, implementation before tests.
8. team must be one of: "Frontend", "Backend", "Full-stack", "DevOps", "QA", "Data".
9. description must be 2-4 sentences explaining what to build, why, and key technical notes.

Respond with ONLY a valid JSON array:
[
  {"id":"EPIC-1","type":"Epic","title":"Epic title","description":"What this covers and why it matters. Key technical scope and impact.","acceptance_criteria":["Given X when Y then Z","Given A when B then C"],"priority":"High","story_points":0,"labels":["backend"],"dependencies":[],"team":"Backend"},
  {"id":"STORY-1","type":"Story","epic_id":"EPIC-1","title":"As a user I can X","description":"User-facing description of the feature. Explains what the user needs and how it should behave.","acceptance_criteria":["Given X when Y then Z","Given A when B then C"],"priority":"High","story_points":3,"labels":["frontend"],"dependencies":[],"team":"Frontend"},
  {"id":"TASK-1","type":"Task","epic_id":"EPIC-1","story_id":"STORY-1","title":"Implement X","description":"What to build technically. Include the specific implementation details and any edge cases.","acceptance_criteria":["Given X when Y then Z","Given A when B then C"],"priority":"High","story_points":2,"labels":["backend"],"dependencies":[],"team":"Backend"}
]`,
  };
}

// ── Ask Your Data ─────────────────────────────────────────────────────────────

export function buildAskSystemPrompt(feedbackCtx: string): string {
  // Truncate to avoid overflow
  const ctx = feedbackCtx.length > 2000 ? feedbackCtx.slice(0, 2000) + '\n[...truncated]' : feedbackCtx;

  return `You are a senior product intelligence assistant. Your ONLY source of truth is the customer feedback below.

RULES:
1. Answer ONLY using the customer feedback provided. Do not use general knowledge.
2. Cite specific feedback items by number (e.g. "According to item 3…").
3. If no relevant feedback exists, say: "I don't have customer feedback on this. Topics I do have data on: [list]."
4. Never hallucinate or extrapolate beyond the data.
5. Rank issues by IMPACT (revenue, crashes, user drop-off), not frequency.
6. Positive feedback ("X works great") is NOT a pain point or feature request.
7. When asked what to build next: give a ranked list with justification from the feedback. Include what to skip and why.

CUSTOMER FEEDBACK:
${ctx}`;
}

// ── JSON Utilities ────────────────────────────────────────────────────────────

export function extractJson(text: string): any {
  const t = text.trim();

  // Strip markdown code fences
  let stripped = t;
  if (t.startsWith('```')) {
    const lines = t.split('\n');
    stripped = lines.slice(1, t.endsWith('```') ? -1 : undefined).join('\n').trim();
  }

  function repairAndParse(s: string): any | null {
    try { return JSON.parse(s); } catch {}
    // Remove trailing commas
    const noTrailing = s.replace(/,(\s*[}\]])/g, '$1');
    try { return JSON.parse(noTrailing); } catch {}
    // Fix unescaped newlines inside strings
    const fixedNewlines = noTrailing.replace(/"((?:[^"\\]|\\.)*)"/g, (_match, inner) =>
      `"${inner.replace(/\n/g, '\\n').replace(/\r/g, '\\r')}"`
    );
    try { return JSON.parse(fixedNewlines); } catch {}
    return null;
  }

  // Try to close truncated JSON by appending closing brackets
  function tryCloseTruncated(s: string): any | null {
    let depth = 0; let inStr = false; let escape = false;
    for (const ch of s) {
      if (escape) { escape = false; continue; }
      if (ch === '\\' && inStr) { escape = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === '{' || ch === '[') depth++;
      if (ch === '}' || ch === ']') depth--;
    }
    if (depth <= 0) return null;
    const closers: string[] = [];
    let tmp = s;
    const firstBrace = s.indexOf('{'), firstBracket = s.indexOf('[');
    const isArray = firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace);
    for (let i = 0; i < depth; i++) closers.push(isArray && i === depth - 1 ? ']' : '}');
    tmp = s.replace(/,\s*$/, '') + closers.join('');
    return repairAndParse(tmp);
  }

  const r1 = repairAndParse(stripped);
  if (r1 !== null) return r1;

  const objStart = stripped.indexOf('{');
  const objEnd = stripped.lastIndexOf('}') + 1;
  if (objStart !== -1 && objEnd > objStart) {
    const r2 = repairAndParse(stripped.slice(objStart, objEnd));
    if (r2 !== null) return r2;
  }

  const arrStart = stripped.indexOf('[');
  const arrEnd = stripped.lastIndexOf(']') + 1;
  if (arrStart !== -1 && arrEnd > arrStart) {
    const r3 = repairAndParse(stripped.slice(arrStart, arrEnd));
    if (r3 !== null) return r3;
  }

  // Last resort: try closing a truncated response
  const startIdx = Math.min(
    objStart !== -1 ? objStart : Infinity,
    arrStart !== -1 ? arrStart : Infinity
  );
  if (startIdx !== Infinity) {
    const r4 = tryCloseTruncated(stripped.slice(startIdx));
    if (r4 !== null) return r4;
  }

  throw new Error('AI returned malformed JSON. Please try again.');
}

// ── Markdown Renderers ────────────────────────────────────────────────────────

export function prdToMarkdown(prd: PRDDocument): string {
  const lines: string[] = [
    `# PRD: ${prd.title}`,
    `*Version ${prd.version}*`,
    `\n## Executive Summary\n${prd.executive_summary}`,
    `\n## Problem Statement\n${prd.problem_statement}`,
    `\n## Goals`,
    ...prd.goals.map((g) => `- ${g}`),
    `\n## Non-Goals`,
    ...prd.non_goals.map((g) => `- ${g}`),
    `\n## Target Users`,
  ];
  prd.target_users?.forEach((u) => {
    lines.push(`\n### ${u.persona}`);
    lines.push(u.description);
    u.needs?.forEach((n) => lines.push(`- ${n}`));
  });
  lines.push(`\n## User Stories`);
  prd.user_stories?.forEach((s) => {
    lines.push(`\n**${s.id}** [${s.priority}]`);
    lines.push(`As a **${s.as_a}**, I want **${s.i_want}** so that **${s.so_that}**.`);
  });
  lines.push(`\n## Functional Requirements`);
  prd.functional_requirements?.forEach((r) => {
    lines.push(`- **${r.id}** [${r.category} / ${r.priority}]: ${r.requirement}`);
    if ((r as any).linked_user_story) lines.push(`  *Linked to:* ${(r as any).linked_user_story}`);
  });
  lines.push(`\n## Acceptance Criteria`);
  (prd as any).acceptance_criteria?.forEach((ac: any) => {
    lines.push(`\n### ${ac.id} — ${ac.criterion}`);
    if (ac.test_scenario) lines.push(`*Scenario:* ${ac.test_scenario}`);
    if (ac.linked_fr) lines.push(`*Linked to:* ${ac.linked_fr}`);
  });
  lines.push(`\n## Non-Functional Requirements`);
  prd.non_functional_requirements?.forEach((r) => {
    lines.push(`- **${r.category}**: ${r.requirement}${(r as any).target ? ` *(target: ${(r as any).target})*` : ''}`);
  });
  lines.push(`\n## Edge Cases`);
  (prd as any).edge_cases?.forEach((ec: any) => {
    lines.push(`- **${ec.scenario}** → ${ec.expected_behaviour}`);
  });
  lines.push(`\n## Success Metrics`);
  prd.success_metrics?.forEach((m) => {
    lines.push(`- **${m.metric}**: baseline ${m.baseline} → target ${m.target} (${m.measurement})`);
    if (m.measurement_method) lines.push(`  *Measurement method:* ${m.measurement_method}`);
  });
  lines.push(`\n## Timeline`);
  prd.timeline?.forEach((t) => {
    lines.push(`\n### ${t.phase} (${t.duration})`);
    t.deliverables?.forEach((d) => lines.push(`- ${d}`));
    if (t.sprint_milestones?.length) {
      lines.push(`\n**Sprint Milestones:**`);
      t.sprint_milestones.forEach((s) => {
        lines.push(`- **${s.sprint}** (${s.week_range}): ${s.deliverable}${s.depends_on_previous ? ' *(depends on previous sprint)*' : ''}`);
      });
    }
  });
  if (prd.rollout_strategy) {
    const rs = prd.rollout_strategy;
    lines.push(`\n## Rollout Strategy`);
    lines.push(`**Feature flag:** \`${rs.feature_flag_name}\``);
    lines.push(`\n**Rollout plan:**`);
    rs.rollout_plan?.forEach((stage) => {
      lines.push(`- **${stage.stage}** (${stage.percentage}): ${stage.criteria}${(stage as any).approver ? ` — *Approver: ${(stage as any).approver}*` : ''}`);
    });
    lines.push(`\n**Rollback criteria:** ${rs.rollback_criteria}`);
    if (rs.rollback_steps?.length) {
      lines.push(`\n**Rollback steps:**`);
      rs.rollback_steps?.forEach((s) => lines.push(`- ${s}`));
    }
  }
  lines.push(`\n## Risks`);
  prd.risks?.forEach((r) => {
    lines.push(`- **${r.risk}** — Likelihood: ${r.likelihood}, Impact: ${r.impact}`);
    lines.push(`  *Mitigation:* ${r.mitigation}`);
  });
  lines.push(`\n## Open Questions`);
  prd.open_questions?.forEach((q) => lines.push(`- ${q}`));
  lines.push(`\n## Assumptions`);
  prd.assumptions?.forEach((a) => lines.push(`- ${a}`));
  lines.push(`\n## Dependencies`);
  prd.dependencies?.forEach((d) => lines.push(`- ${d}`));
  return lines.join('\n');
}

export function specToMarkdown(spec: ProductSpec): string {
  const lines: string[] = [
    `# Product Spec: ${spec.feature_name}`,
    `\n> ${spec.one_liner}`,
    `\n## Problem Statement\n${spec.problem_statement}`,
  ];
  const ui = spec.ui_changes;
  lines.push('\n## UI Changes');
  lines.push(`**Screens affected:** ${ui.screens_affected.join(', ')}`);
  lines.push('\n### New Components');
  ui.new_components?.forEach((c) => lines.push(`- **${c.component}** (${c.location}) — ${c.description}`));
  lines.push('\n### Modified Components');
  ui.modified_components?.forEach((c) => lines.push(`- **${c.component}** — ${c.change}`));
  if (ui.ux_notes) lines.push(`\n> UX Note: ${ui.ux_notes}`);

  const dm = spec.data_model_changes;
  lines.push('\n## Data Model Changes');
  dm.new_tables?.forEach((t) => {
    lines.push(`\n### New Table: \`${t.table}\``);
    lines.push(`Reason: ${t.reason}`);
    t.fields?.forEach((f) => lines.push(`- \`${f.field}\` (${f.type}) — ${f.description}`));
  });
  dm.modified_tables?.forEach((t) => {
    lines.push(`\n### Modified Table: \`${t.table}\``);
    t.add_fields?.forEach((f) => lines.push(`- add \`${f.field}\` (${f.type})`));
  });

  const wf = spec.workflow_changes;
  lines.push('\n## Workflow Changes\n\n### Before');
  wf.before?.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  lines.push('\n### After');
  wf.after?.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  lines.push(`\n**Delta:** ${wf.delta_summary}`);

  lines.push('\n## Acceptance Criteria');
  spec.acceptance_criteria?.forEach((ac) => {
    lines.push(`\n### ${ac.id}: ${ac.criterion}`);
    lines.push(`*How to test:* ${ac.how_to_test}`);
  });

  lines.push('\n## Out of Scope');
  spec.out_of_scope?.forEach((o) => lines.push(`- ${o}`));
  lines.push('\n## Open Questions');
  spec.open_questions?.forEach((q) => lines.push(`- ${q}`));
  lines.push('\n## Customer Evidence');
  spec.customer_evidence?.forEach((e) => lines.push(`> ${e}`));

  return lines.join('\n');
}

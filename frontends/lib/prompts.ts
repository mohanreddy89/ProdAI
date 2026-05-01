import type { FeedbackItem, JiraTicket, AnalysisResult, Recommendation, ProductSpec, PRDDocument } from './types';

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
      'Focus on pain points and problems users experience. Prioritise by business impact: revenue-blocking issues > crashes > performance > UX > cosmetic.',
    comprehensive:
      'Comprehensive analysis: pain points, feature requests, sentiment, strategic insights. Prioritise by business impact, not frequency.',
  }[analysisType];

  const itemCount = feedbackCtx.split('\n').filter(l => l.match(/^\d+\./)).length;

  return {
    system: 'You are a senior product analysis AI. Respond with valid JSON only. No markdown fences.',
    user: `You are a principal product manager analysing customer feedback with the judgement of a seasoned executive.

${typeInstruction}

ANTI-HALLUCINATION RULES (non-negotiable — read before anything else):
- You have been given EXACTLY ${itemCount} feedback item(s) above. Do NOT invent, assume, or extrapolate issues not present in this data.
- The JSON schema below contains EXAMPLE VALUES for illustration only (marked with example text). You MUST replace EVERY field with values derived ONLY from the actual customer feedback above.
- The words "checkout", "payment", "cart" appear in the JSON schema as examples. Do NOT use these words unless they appear in the actual customer feedback above.
- Do NOT claim more feedback items than ${itemCount}. If a count field cannot be derived from the data, write "1 user" or the actual count — never a made-up number.
- Issue titles MUST match the actual feedback. Never rename or reframe an issue to sound more severe than the feedback describes.
- If feedback says "cannot navigate back", the issue title must reflect navigation — not "crash", not "checkout crash".
- "Crash" means the app stops working completely. "Cannot navigate back" is a navigation bug — these are different and must not be conflated.

AI SAFETY RULES (non-negotiable):
- If fewer than 3 feedback items are provided, set "not_enough_data": true and "data_confidence": 20. Still analyse what is present but flag low confidence prominently.
- NEVER fabricate metrics, percentages, or frequencies not derivable from the actual feedback text.
- If you cannot determine the root cause from the data, say "Insufficient data to determine root cause" rather than guessing.
- confidence_score (0-100): derive from: number of items (>10=+30, 5-10=+20, 3-5=+10, <3=0), diversity of sources (+20 if 3+ distinct sources), presence of critical issues (+10), recency signals (+10). Cap at 95.

CRITICAL PRIORITISATION RULES (follow strictly):
1. Rank issues by BUSINESS IMPACT, not by how often they appear:
   - CRITICAL: Revenue-blocking (payment failures, checkout crashes, cannot complete purchase)
   - HIGH: App crashes, data loss, core feature broken, onboarding drop-off
   - MEDIUM: Performance issues, slow load times, mobile lag
   - LOW: UI/UX improvements, navigation confusion
   - COSMETIC: Dark mode, theme changes, colour preferences (lowest priority)
2. Crashes and payment failures ALWAYS outrank cosmetic/enhancement requests regardless of mention frequency.
3. For sentiment: classify as positive / negative / neutral / mixed. Mixed = feedback that contains both praise and criticism.
4. Positive statements like "X works fine / great / perfectly" are NOT feature requests — they are SATISFACTION SIGNALS. Route them to satisfaction_signals, NOT to top_feature_requests or top_pain_points.
5. Group related issues into themes (e.g. "Login + OTP delays" → theme: "Authentication"). Do not list them separately.
6. CO-LOCATION CLUSTERING: Group issues by the screen/surface they affect. If 2+ issues share the same surface, flag them as candidates for a combined engineering investigation.
7. EVIDENCE VALIDATION: Only attach customer quotes to issues where the quote is semantically relevant to that issue. Never attach a checkout quote to a photo upload issue.
8. ROOT CAUSE ANALYSIS: For each critical or high-severity issue, go beyond category labels — provide the MECHANICAL root cause. Bad: "API/Backend — check logs." Good: "Timeout likely due to sequential API calls with no parallelism — requests to payment service are chained synchronously." Good: "Authentication errors likely caused by rate limiting on the auth service — check for 429 responses in gateway logs." Good: "Slow load likely due to N+1 query — user list fetches each profile separately with no batch query." Only state "Unknown" if genuinely not determinable.
9. SPIKE DETECTION: Look for temporal or volume patterns suggesting a recent release or change triggered a wave of issues (e.g. multiple users reporting the same crash suddenly). Flag these as release-triggered spikes.
10. SILENT CRITICAL ISSUES: Flag issues mentioned by only 1 user but with Critical/High severity. Low feedback volume does not mean low impact — a single checkout crash is still P0.
11. CONFLICTING FEEDBACK: If two or more users disagree on the same feature (one loves it, one hates it), flag it as conflicting and do NOT make a recommendation without flagging the conflict.
12. DUPLICATE DETECTION: If multiple feedback items describe the same underlying issue with different wording, merge them into one canonical issue. Report how many items were merged.
13. EVIDENCE TRACEABILITY: For each pain point or critical issue, count and cite the number of distinct evidence sources: user reports, Jira tickets, spike signals, logs mentions. Format: "N users · M Jira tickets · spike signal" or "1 user — silent critical".

CUSTOMER FEEDBACK & TICKETS:
${feedbackCtx}

Respond with ONLY valid JSON — no markdown fences:
{
  "summary": "2-3 sentence executive summary that highlights the highest-impact issues first",
  "not_enough_data": false,
  "data_confidence": 75,
  "data_confidence_reason": "Based on N feedback items from X distinct sources",
  "key_themes": ["theme1 (e.g. Authentication Issues)", "theme2", "theme3"],
  "sentiment_breakdown": {"positive": 0, "negative": 0, "neutral": 0, "mixed": 0},
  "critical_issues": ["Issue that is revenue-blocking or causes crashes — listed first"],
  "top_pain_points": [
    {"issue": "Pain point description", "severity": "Critical|High|Medium|Low", "business_impact": "Why this matters to revenue/retention", "frequency": 0, "surface": "screen or feature area this affects"}
  ],
  "top_feature_requests": ["Explicit user request for a new feature — only if user asked for it, not positive feedback"],
  "impact_tiers": {
    "tier1_critical": ["Revenue-blocking or crash issues"],
    "tier2_high": ["Core feature broken or performance severely degraded"],
    "tier3_medium": ["UX improvements, moderate performance issues"],
    "tier4_low": ["Cosmetic, nice-to-have enhancements"]
  },
  "spike_detection": [
    {
      "pattern": "Short description of the spike pattern observed",
      "suspected_trigger": "Release, config change, or event that may have caused this",
      "affected_issues": ["issue title 1", "issue title 2"],
      "confidence": "High|Medium|Low — how confident are you this is a spike vs normal distribution"
    }
  ],
  "silent_critical_issues": [
    {
      "issue": "Issue title — derived ONLY from the actual feedback above",
      "why_silent": "Only 1 user reported it but the described failure (e.g. data loss, app crash, core feature broken) is a P0 regardless of mention frequency",
      "recommended_action": "Investigate immediately — do not wait for more reports"
    }
  ],
  "conflicting_feedback": [
    {
      "feature_or_area": "Feature name",
      "pro_signal": "What some users love about it",
      "con_signal": "What other users dislike about it",
      "recommendation": "Do not change without segmenting user base — understand who each group is first"
    }
  ],
  "duplicate_issues": [
    {
      "canonical_issue": "The clearest description of the underlying issue",
      "duplicates": ["Alternative wording from other feedback items"],
      "merged_count": 2,
      "evidence_sources": "2 users · 1 Jira ticket"
    }
  ],
  "root_cause_analysis": [
    {
      "issue": "Issue title matching a critical_issue or top_pain_point",
      "likely_cause": "API/Backend | Infrastructure/DevOps | Frontend/UI | Data/Database | Third-party Integration | Unknown",
      "mechanical_reason": "SPECIFIC technical reason — e.g. 'Sequential API calls with no parallelism cause timeout under load' NOT just 'API issue'",
      "evidence": "Specific quotes or signals from the feedback that point to this cause",
      "evidence_traceability": "N users · M Jira tickets · spike signal",
      "recommended_investigation": "Specific action: e.g. 'Check if requests to payment service are chained — look for sequential awaits in checkout.service.ts'"
    }
  ],
  "co_location_clusters": [
    {
      "surface": "Screen or feature area derived from actual feedback (e.g. 'Settings screen', 'Navigation bar', 'Login flow')",
      "issues": ["Issue A present on this surface — from actual feedback", "Issue B present on this surface — from actual feedback"],
      "combined_investigation_candidate": true,
      "severity": "Critical|High|Medium|Low"
    }
  ],
  "satisfaction_signals": [
    {
      "feedback": "Direct positive quote from user",
      "confidence_contribution": "This signal increases confidence that [feature area] is working well and should be maintained"
    }
  ],
  "strategic_insights": ["Insight 1 with business consequence", "Insight 2"],
  "urgent_items": ["Item that needs immediate action"],
  "analysis_type": "${analysisType}"
}`,
  };
}

// ── Recommendations / RICE ────────────────────────────────────────────────────

export function buildRecommendationsPrompt(
  analysis: AnalysisResult,
  numRecs: number,
  teamSize: string
): { system: string; user: string } {
  const criticalIssues = (analysis as any).critical_issues?.join(', ') || '';
  const impactTiers = (analysis as any).impact_tiers
    ? `Critical: ${((analysis as any).impact_tiers.tier1_critical || []).join(', ')}
High: ${((analysis as any).impact_tiers.tier2_high || []).join(', ')}
Medium: ${((analysis as any).impact_tiers.tier3_medium || []).join(', ')}
Low: ${((analysis as any).impact_tiers.tier4_low || []).join(', ')}`
    : '';

  const feedbackCount = (analysis as any).top_pain_points?.length || 0;
  const satisfactionCount = (analysis as any).satisfaction_signals?.length || 0;

  return {
    system: 'You are a product prioritisation AI. Respond with valid JSON array only. No markdown fences.',
    user: `You are a principal product manager generating impact-weighted feature recommendations.

ANTI-HALLUCINATION RULES (non-negotiable — read before anything else):
- Base EVERY recommendation ONLY on the analysis context provided above. Do NOT invent issues not present in the analysis.
- The JSON schema below contains EXAMPLE VALUES for illustration only. Replace ALL fields with values derived from the actual analysis above.
- The words "checkout", "payment", "cart" appear in the JSON schema as examples. Do NOT use these words unless they appear in the actual analysis context above.
- reach_source, impact_source, revenue_if_fixed, roi_vs_alternatives — ALL must reference actual issues from the analysis. Never copy schema example text verbatim.
- Do NOT fabricate issue names, feature names, or revenue figures not grounded in the analysis context.

ANALYSIS CONTEXT:
Summary: ${analysis.summary}
Key Themes: ${analysis.key_themes.join(', ')}
${criticalIssues ? `Critical Issues (MUST be ranked first): ${criticalIssues}` : ''}
Pain Points: ${analysis.top_pain_points.join(', ')}
Feature Requests: ${analysis.top_feature_requests.join(', ')}
Strategic Insights: ${analysis.strategic_insights.join(', ')}
${impactTiers ? `Impact Tiers:\n${impactTiers}` : ''}
Team Size: ${teamSize}
Feedback items analysed: ${feedbackCount} pain points, ${satisfactionCount} satisfaction signals

RICE FORMULA (Enhanced):
RICE Score = (Reach × Impact × Confidence × SeverityWeight) / Effort

SeverityWeight multipliers (apply based on issue category):
- Revenue-blocking / Checkout crash / Payment failure → SeverityWeight = 3.0
- App crash / Core feature broken / Onboarding drop-off → SeverityWeight = 2.0
- Performance degradation / Mobile lag → SeverityWeight = 1.5
- UX improvement / Navigation → SeverityWeight = 1.0
- Cosmetic / Dark mode / Themes → SeverityWeight = 0.3

RICE DATA SOURCING RULES (critical for trust):
- Reach: Derive from the number of feedback items mentioning this issue. If not derivable, use 500 and mark as assumption.
- Impact: Score 1-3 based on severity (Critical=3, High=2, Medium=1.5, Low=1).
- Confidence: Derive from number of distinct evidence pieces (3+ pieces=90%, 2 pieces=70%, 1 piece=50%). Do NOT fabricate.
- Effort: Estimate in months based on team size and complexity.
- For every value not derived from data, set rice_data_source.is_assumption = true and note the assumption.

REVENUE IMPACT RULES (required for every recommendation):
- Use the FUNNEL MODEL to estimate revenue loss range:
  Revenue Loss = Monthly Traffic × Conversion Drop % × Average Order Value
  - Monthly Traffic: use actual number from feedback if mentioned, else use 10,000 MAU as default [Estimated]
  - Conversion Drop: Critical = 15–25%, High = 5–15%, Medium = 1–5%, Low = 0.5–1%
  - Average Order Value: use actual if mentioned, else $50 default [Estimated]
  - Output a LOW-END (pessimistic) and HIGH-END (optimistic) range, not a single number
- revenue_if_fixed: "Estimated recovery of $X–$Y/month based on funnel model: [traffic] × [conversion drop%] × [AOV]"
- revenue_if_ignored: "Ongoing loss estimated at $X–$Y/month; risk of [N]% churn in [user segment]"
- monthly_loss_low: Low-end estimate string, e.g. "$5,000/month"
- monthly_loss_high: High-end estimate string, e.g. "$15,000/month"
- roi_statement: One crisp sentence: "Fix → recover $X–$Y/month. Ignore → lose $X–$Y/month ongoing."
- funnel_inputs: show the three inputs used (monthly_traffic, conversion_drop_pct, average_order_value)
- Do NOT invent revenue figures without basis — always show the formula inputs and mark as [Estimated].

EVIDENCE BREAKDOWN RULES (required for every recommendation):
- evidence_breakdown: Count and break down ALL evidence for this recommendation:
  - total_reports: total number of feedback items + jira tickets mentioning this issue
  - user_reports: count of user feedback items (non-Jira)
  - jira_tickets: count of Jira tickets
  - spike_signals: 1 if a spike pattern was detected for this issue, 0 otherwise
  - source_diversity: number of distinct sources (channels/reporters)
  - confidence_pct: your final confidence 0–100
  - explanation: "X% confidence because [N] user reports + [M] Jira tickets, [consistent/inconsistent] description"

CONFIDENCE EXPLANATION RULES (required for every recommendation):
- confidence_explanation: Do NOT just output "80% confidence." Explain WHY: "80% confidence — 3 distinct user reports confirm this issue, plus 1 Jira ticket. Confidence is not 90% because we lack server-side error logs. It is not below 70% because the failure mode is described consistently across independent sources."
- Use this format: "[N]% confidence — [what evidence supports it]. [Why it's not higher: missing X]. [Why it's not lower: Y is consistent]."

ROI COMPARISON RULES (required for every recommendation):
- roi_vs_alternatives: Compare this fix against the next best alternative. Format: "Fix [this] → 3x more revenue impact than [alternative] at similar effort, because [reason]." Or: "Build [A] before [B] — A unblocks B and addresses 80% of the same user pain." If alternatives are unknown, say so explicitly.

NEGATIVE RECOMMENDATION RULES:
- For cosmetic features, conflicted signals, or features with very low RICE scores: generate a "Do NOT build now" recommendation.
- Set is_negative_recommendation: true and change the feature name to "Do NOT build: [feature name]"
- Explain clearly WHY it should not be built now and what should be done instead.
- Include at least 1 negative recommendation if there is any cosmetic or low-impact feature in the analysis.

MANDATORY ORDERING RULES:
1. Revenue-blocking issues (crashes at checkout, payment failures) ALWAYS rank #1-2 regardless of RICE score.
2. Stability issues (crashes, core feature broken) ALWAYS rank above enhancements.
3. Cosmetic features (dark mode, themes) ALWAYS rank last.
4. Never rank a cosmetic feature above a stability or performance fix.
5. Items with RICE score < 50 should be noted as backlog candidates with no full engineering handoff warranted.

Generate exactly ${numRecs} recommendations, ordered by adjusted RICE score with the above mandatory rules applied. Include negative recommendations within the ranked list where appropriate.

Respond ONLY with valid JSON array — no markdown fences:
[{
  "rank": 1,
  "feature": "Feature name",
  "category": "Stability|Performance|UX|Enhancement|Cosmetic",
  "severity": "Critical|High|Medium|Low",
  "description": "What and why",
  "business_impact": "Specific revenue/retention consequence of NOT fixing this",
  "reasoning": "Why this ranks here based on impact, not frequency",
  "priority": "Critical|High|Medium|Low",
  "reach": 0,
  "impact": 3,
  "confidence": 0,
  "effort": 3,
  "severity_weight": 1.0,
  "rice_score": 0,
  "rice_data_source": {
    "reach_source": "Derived from [N] feedback items mentioning [actual issue from analysis] [Assumption — if not sourced from data]",
    "impact_source": "Score [1-3] — [Critical|High|Medium|Low] severity ([reason from analysis])",
    "confidence_source": "[N]% — based on [N] distinct evidence pieces from the analysis",
    "effort_source": "[N] months — estimated for [team size] team size",
    "is_assumption": false
  },
  "revenue_impact": {
    "revenue_if_fixed": "[Estimated] Recovery of $X–$Y/month based on funnel: 10,000 MAU × [conversion drop %] × $50 AOV",
    "revenue_if_ignored": "[Estimated] Ongoing loss of $X–$Y/month; [N]% churn risk in [user segment]",
    "roi_statement": "Fix → recover $X–$Y/month. Ignore → lose $X–$Y/month ongoing.",
    "monthly_loss_low": "$X/month",
    "monthly_loss_high": "$Y/month",
    "funnel_inputs": {
      "monthly_traffic": "10,000 MAU [Estimated]",
      "conversion_drop_pct": "[N]% [Estimated — based on severity benchmark]",
      "average_order_value": "$50 [Estimated]"
    },
    "confidence": "Low|Medium|High — based on severity category benchmarks and feedback data"
  },
  "evidence_breakdown": {
    "total_reports": 0,
    "user_reports": 0,
    "jira_tickets": 0,
    "spike_signals": 0,
    "source_diversity": 0,
    "confidence_pct": 0,
    "explanation": "[N]% confidence because [N] user reports + [N] Jira tickets, [consistent/inconsistent] description of same failure mode"
  },
  "confidence_explanation": "[N]% confidence — [N] distinct user reports confirm this issue. Not higher because [missing evidence]. Not lower because [consistent signals].",
  "roi_vs_alternatives": "Fix [actual issue from analysis] → [N]x more revenue impact than [lower-priority alternative from analysis] at [similar/less] effort. [Specific reason grounded in analysis data].",
  "is_negative_recommendation": false,
  "is_backlog_candidate": false,
  "backlog_reason": null,
  "estimated_time": "2-3 weeks",
  "team_needed": ["Backend", "Mobile"],
  "success_metrics": ["Measurable metric tied to the actual issue (e.g. error rate drops by X%, feature adoption reaches Y%)"],
  "dependencies": []
}]`,
  };
}

// ── Roadmap ───────────────────────────────────────────────────────────────────

export function buildRoadmapPrompt(
  recommendations: Recommendation[],
  sprintWeeks: number,
  teamMembers: number,
  quarters: number
): { system: string; user: string } {
  const phaseThemes: Record<number, string> = {
    1: 'Foundation', 2: 'Stability', 3: 'Performance', 4: 'Growth',
  };
  const monthRanges: Record<number, string> = {
    1: 'Month 1-3', 2: 'Month 4-6', 3: 'Month 7-9', 4: 'Month 10-12',
  };

  // Pre-assign each recommendation to a quarter by index — AI just formats JSON
  const assigned = recommendations.map((r, i) => {
    const qIndex = i % quarters; // round-robin across quarters
    const qNum = qIndex + 1;
    return {
      rec: r,
      quarter: `Q${qNum}`,
      phase_theme: phaseThemes[qNum] || `Phase ${qNum}`,
      month: monthRanges[qNum] || `Month ${(qNum - 1) * 3 + 1}-${qNum * 3}`,
    };
  });

  const assignedSummary = assigned
    .map(
      ({ rec, quarter, phase_theme, month }, i) =>
        `${i + 1}. ASSIGN TO ${quarter} (${phase_theme}, ${month}) — [${(rec as any).category || 'Unknown'}/${(rec as any).severity || rec.priority}] ${rec.feature} | RICE: ${rec.rice_score} | Effort: ${rec.effort}wks`
    )
    .join('\n');

  const quarterSummary = Array.from({ length: quarters }, (_, i) => {
    const qNum = i + 1;
    const items = assigned.filter(a => a.quarter === `Q${qNum}`);
    return `Q${qNum} (${phaseThemes[qNum] || `Phase ${qNum}`}, ${monthRanges[qNum]}): ${items.map(a => a.rec.feature).join(', ')}`;
  }).join('\n');

  return {
    system: 'You are a product roadmap AI. Respond with valid JSON array only. No markdown fences.',
    user: `You are a principal product manager creating an impact-driven quarterly roadmap.

QUARTER ASSIGNMENTS — ALREADY DECIDED, do not change them:
${assignedSummary}

SUMMARY BY QUARTER (for your reference):
${quarterSummary}

TEAM: ${teamMembers} members, ${sprintWeeks}-week sprints.

INSTRUCTIONS:
- Output exactly ${recommendations.length} JSON items, one per recommendation above.
- Use the EXACT quarter, phase_theme, and month shown in the assignment for each item.
- Do NOT move items between quarters. Every quarter that has assignments MUST appear in your output.
- Fill in description, deliverables, success_metrics, team, effort_weeks based on the feature.
- EFFORT SPLIT: Split effort_weeks into backend_effort_weeks and frontend_effort_weeks. If a task is backend-only, set frontend_effort_weeks to 0 (and vice versa).
- PARALLEL EXECUTION: If a feature's backend and frontend work can be developed in parallel after the schema is done, set can_parallel to true and parallel_with to the co-running feature or team.
- DELAY IMPACT: For each feature, estimate what happens if it is delayed by 1 sprint (${sprintWeeks} weeks). Be specific: "Delayed 2 weeks → checkout errors persist, est. 3-5% additional drop in conversion. No path dependency broken but user pain continues."
- WEEK-WISE SCHEDULING:
  - Assign week_start and week_end for each item (week numbers 1-13 per quarter).
  - Revenue-blocking (Critical) items ALWAYS start in week_start = 1.
  - High-severity items start week 3-5.
  - Medium items start after high-severity items complete.
  - Low/cosmetic items fill remaining weeks.
  - Group related items in the same sprint window where possible.
- DEPENDENCIES: For each item, list explicit dependencies on other features in the roadmap.
  - Format: {depends_on: "Feature Name", reason: "Payment fix must stabilise before checkout analytics are reliable"}
  - If no dependencies, use empty array [].
- STRATEGY LAYER: For each item add a strategy_context sentence explaining WHY it belongs in this quarter.
  - Examples: "Q1 revenue recovery — checkout must work before growth features make sense"
  - "Q2 retention — once revenue is stable, reduce churn with better onboarding"

Respond ONLY with a valid JSON array — no markdown fences, no extra text:
[{
  "quarter": "Q1",
  "phase_theme": "Foundation",
  "month": "Month 1-3",
  "feature": "Feature name",
  "category": "Stability|Performance|UX|Enhancement",
  "severity": "Critical|High|Medium|Low",
  "description": "What will be built and why it belongs in this quarter",
  "priority": "Critical|High|Medium|Low",
  "effort_weeks": 4,
  "backend_effort_weeks": 3,
  "frontend_effort_weeks": 1,
  "can_parallel": true,
  "parallel_with": "Feature B backend — frontend can start once API contract is defined (day 3)",
  "delay_impact": "Delayed ${sprintWeeks} weeks → payment failures persist, est. 3-5% continued checkout drop. No downstream dependency broken but revenue loss compounds.",
  "week_start": 1,
  "week_end": 4,
  "dependencies": [{"depends_on": "Feature X", "reason": "X must be stable before Y can be measured"}],
  "strategy_context": "Q1 revenue recovery — fix before users churn; every week costs estimated $5k-$15k",
  "team": ["Backend", "Mobile"],
  "deliverables": ["Specific deliverable"],
  "success_metrics": ["Measurable metric"],
  "status": "planned"
}]`,
  };
}

// ── Product Spec (Handoff) ────────────────────────────────────────────────────

export function buildSpecPrompt(
  rec: Recommendation,
  feedbackCtx: string
): { system: string; user: string } {
  const recSummary = `Feature: ${rec.feature}
Priority: ${rec.priority}
Description: ${rec.description}
Business Impact: ${(rec as any).business_impact || ''}
Estimated Time: ${rec.estimated_time}
Team Needed: ${(rec.team_needed || []).join(', ')}
RICE Score: ${rec.rice_score}`;

  const ctx = feedbackCtx.length > 1500 ? feedbackCtx.slice(0, 1500) + '\n[...truncated]' : feedbackCtx;

  return {
    system: 'You are a product spec writer. Respond with valid JSON only. No markdown fences, no explanation.',
    user: `Write a product spec for the feature below. Be concise but complete.

FEATURE:
${recSummary}

CUSTOMER FEEDBACK (source of truth — cite item numbers):
${ctx}

EVIDENCE VALIDATION RULE: Before attaching any customer quote to this feature, verify it is semantically relevant to this specific feature. Do not attach checkout quotes to photo upload issues or vice versa. Only include quotes that directly describe the problem this feature solves.

RULES:
- data_model_changes: ALWAYS populate. If no new tables, list the existing tables that need column changes or indexes in modified_tables. Never return empty arrays for both new_tables and modified_tables.
- workflow_changes: ALWAYS populate before[] and after[] with at least 2 steps each showing how the user flow changes.
- acceptance_criteria: ALWAYS include at least 3 measurable criteria with Given/When/Then format.
- customer_evidence: ONLY include quotes that are directly relevant to this specific feature. Flag any quote with [UNMATCHED] if it doesn't clearly relate to this feature.
- edge_cases: ALWAYS include at least 3 edge cases covering: empty/null inputs, concurrent requests, network failure, unexpected user behaviour, data at scale.
- failure_scenarios: ALWAYS list what can go wrong and the expected system response (graceful degradation, retry, rollback).
- performance_constraints: State latency targets (p95 response time), throughput (requests/sec), and data volume limits.
- api_expectations: List each new or modified API endpoint with method, path, request shape, response shape, and error codes.
- system_design_notes: Architecture hints — caching layer needed? Queue? Rate limit? Background job?

Respond with ONLY this JSON — no markdown fences. Output fields IN THIS EXACT ORDER:
{
  "feature_name": "string",
  "one_liner": "one sentence",
  "problem_statement": "2-3 sentences citing specific feedback",
  "data_model_changes": {
    "new_tables": [{"table": "table_name", "fields": [{"field": "col_name", "type": "varchar", "description": "purpose"}], "reason": "why needed"}],
    "modified_tables": [{"table": "existing_table_name", "add_fields": [{"field": "col_name", "type": "boolean", "description": "purpose"}], "reason": "why this column is added or index is needed"}],
    "relationships": ["table_a.id -> table_b.foreign_key"]
  },
  "workflow_changes": {
    "before": ["User opens checkout", "System processes coupon (crashes)"],
    "after": ["User opens checkout", "System validates coupon safely (no crash)"],
    "delta_summary": "one sentence on what fundamentally changes"
  },
  "acceptance_criteria": [
    {"id": "AC-1", "criterion": "Given [context], when [action], then [measurable outcome]", "how_to_test": "exact test steps"}
  ],
  "edge_cases": [
    {"scenario": "User submits empty/null input", "expected_behaviour": "Return 400 with validation message, no crash", "severity": "Must Handle"},
    {"scenario": "Concurrent requests for same resource", "expected_behaviour": "Idempotent — second request returns same result or 409 Conflict", "severity": "Must Handle"},
    {"scenario": "Network timeout during operation", "expected_behaviour": "Client retries; server is idempotent", "severity": "Must Handle"}
  ],
  "failure_scenarios": [
    {"failure": "Third-party payment API returns 503", "system_response": "Retry up to 3 times with exponential backoff, then surface user-friendly error, log alert", "recovery": "Auto-retry; manual refund process if needed"},
    {"failure": "Database write fails mid-transaction", "system_response": "Rollback transaction, return 500 with correlation ID for debugging", "recovery": "No partial data written; safe to retry"}
  ],
  "performance_constraints": {
    "latency_target": "p95 < 500ms under normal load; p99 < 2s",
    "throughput": "Must handle up to 100 concurrent requests without degradation",
    "data_volume": "Must handle up to 10k items in a single query efficiently",
    "caching_strategy": "Cache read-heavy endpoints with 5-minute TTL; invalidate on write"
  },
  "api_expectations": [
    {
      "method": "POST",
      "path": "/api/resource",
      "request": {"field": "type — required/optional description"},
      "response": {"id": "uuid", "status": "created"},
      "error_codes": ["400 — validation failure", "409 — conflict", "500 — server error"]
    }
  ],
  "system_design_notes": {
    "caching": "Redis cache on [endpoint] with TTL — yes/no + reason",
    "queue": "Background job queue needed for [operation] — yes/no + reason",
    "rate_limiting": "Rate limit [endpoint] to N requests/min per user — yes/no + reason",
    "scalability_notes": "Stateless design — horizontally scalable; DB index required on [column]"
  },
  "ui_changes": {
    "screens_affected": ["screen name"],
    "new_components": [{"component": "name", "description": "what it does", "location": "where in UI"}],
    "modified_components": [{"component": "name", "change": "what changes"}],
    "ux_notes": "key UX guidance"
  },
  "out_of_scope": ["item not included"],
  "open_questions": ["question for eng or design"],
  "customer_evidence": ["direct quote from feedback item — only if semantically relevant to this feature"]
}`,
  };
}

// ── Engineering Handoff ───────────────────────────────────────────────────────

export function buildHandoffPrompt(
  spec: ProductSpec,
  feedbackCtx: string
): { system: string; user: string } {
  const newTables = spec.data_model_changes?.new_tables?.map((t) => t.table).join(', ') || 'none';
  const modTables = spec.data_model_changes?.modified_tables?.map((t) => t.table).join(', ') || 'none';
  const newComponents = spec.ui_changes?.new_components?.map((c) => c.component).join(', ') || 'none';
  const modComponents = spec.ui_changes?.modified_components?.map((c) => c.component).join(', ') || 'none';
  const afterSteps = spec.workflow_changes?.after?.join(' → ') || 'N/A';
  const acs = spec.acceptance_criteria?.map((ac, i) => `${i + 1}. ${ac.criterion}`).join('\n') || 'N/A';

  const ctx = feedbackCtx.length > 600 ? feedbackCtx.slice(0, 600) + '\n[truncated]' : feedbackCtx;

  return {
    system: 'You are an engineering task planner. Respond with valid JSON only. No markdown fences.',
    user: `Break this feature into exactly 10 atomic coding tasks for a Cursor/Claude Code agent.

FEATURE: ${spec.feature_name}
PROBLEM: ${spec.problem_statement}
NEW TABLES: ${newTables}
MODIFIED TABLES: ${modTables}
NEW UI COMPONENTS: ${newComponents}
MODIFIED UI COMPONENTS: ${modComponents}
WORKFLOW AFTER: ${afterSteps}
ACCEPTANCE CRITERIA:
${acs}

CUSTOMER FEEDBACK (cite in justifications — only quote feedback that is directly about this feature):
${ctx}

TASK PRIORITY LEVELS (assign to each task):
- P0: Must complete in current sprint — blocks everything else or is revenue-critical
- P1: Must complete this release — high impact but does not block P0 work
- P2: Must complete this quarter — medium impact, can be parallelised with P0/P1

IMPACT CONTEXT (required on every task):
- impact_context: One sentence on what this task restores or enables. Format: "Fixes [issue] affecting ~[N]% of users, estimated $X–$Y/month at stake" or "Enables [capability] that unblocks [downstream feature]"

REQUIRED TASK ORDER — generate exactly one task per slot in this order:
T-01: Database (P0) — schema migration / Prisma model change. If the feature involves payments or state changes, add an idempotency_keys table: { id, key (unique), created_at, result_payload }. This prevents duplicate charges on retry.
T-02: Backend (P0) — core business logic / service layer. IDEMPOTENCY PATTERN (REQUIRED for any payment, order, or state-mutation operation): The service MUST check the idempotency_keys table before processing. If key exists, return the cached result. Generate key from: SHA-256(userId + operationName + requestPayload). Retry logic: 3 attempts with exponential backoff (1s → 2s → 4s) on transient errors (5xx, timeout). Hard-fail on 4xx — do not retry client errors.
T-03: Backend (P0) — REST API endpoint(s) with rate limiting and request validation. Enforce p95 < 500ms SLA. Add X-Request-ID header for tracing. Reject requests without valid idempotency key header for mutation endpoints.
T-04: Frontend (P1) — UI component(s) with loading states, error states, retry buttons. Loading skeleton (not spinner) for content >200ms. Retry button on all error states. Never show raw error codes — show user-friendly messages.
T-05: Frontend (P1) — integrate API + state management + optimistic updates. Optimistic update on mutation; rollback on error. Persist idempotency key in localStorage per operation to survive page refresh retries.
T-06: Observability (P1) — structured logging, metrics instrumentation, dashboard reference, alert thresholds. Log every request: { ts, level, event, userId, requestId, duration_ms, outcome, idempotency_key? }. Metrics: success_rate, p95_latency, error_rate by error_type. ALERT THRESHOLDS: error_rate > 1% over 5-min window → page on-call. p95_latency > 2s → warning alert. Idempotency key collision rate > 0.1% → investigate replay attack.
T-07: Infra (P1) — queue, caching, rate limiting. QUEUE: If operation is async, use a job queue with retry policy: max 3 attempts, delays [1s, 5s, 30s], dead-letter queue (DLQ) after final failure. DLQ alerts on any message. CACHE: Read-heavy endpoints: Redis with TTL 300s, invalidate on write. RATE LIMIT: 60 requests/min per user on mutation endpoints, 300/min on read endpoints.
T-08: Test (P1) — unit + integration + load tests + failure simulation. Load test: 100 concurrent users, p95 < 500ms, run with k6 or Artillery for 60 seconds. Failure simulation: test DB timeout (mock 503), network timeout (mock delayed response), duplicate request (send same idempotency key twice — expect idempotent response, not error). All edge cases from spec must have a test.
T-09: Rollout (P2) — feature flag setup, gradual rollout configuration, A/B test wiring, monitoring dashboard for rollout health. Steps: (1) Create feature flag in config (e.g. LaunchDarkly or env var), (2) Wire flag to gating logic — 0% → 5% → 20% → 100% rollout stages, (3) Add rollout metric dashboard: track error_rate, conversion_rate, p95_latency per cohort (flag=on vs flag=off), (4) Define success gate: move to next stage only if error_rate < 0.5% AND p95 < 500ms for 24h. Rollback gate: if error_rate > 1% at any stage, auto-disable flag and page on-call.
T-10: EdgeCase (P2) — validate all edge cases from spec explicitly. For each edge case in the spec: write an isolated test that triggers it and asserts the expected system response. Include: (a) empty/null input → 400 validation, no crash; (b) concurrent duplicate requests → idempotent; (c) network timeout mid-operation → safe rollback; (d) data at max scale → no N+1 query; (e) partial failure → no orphaned state. Each edge case must be tagged in the test file with a comment linking back to the spec edge case ID.

Rules:
- Keep "what_to_build" under 2 sentences
- "acceptance_criteria": exactly 1 item per task, Given/When/Then format with a measurable threshold
- "file_or_component": realistic path for Next.js + Express + Prisma stack — never use placeholder like "path/to/file.ts"
- "depends_on": list earlier task_ids this depends on
- "customer_justification": only use quotes that are semantically relevant to this specific task
- "traceability": link each task to its functional requirement, user story, and customer evidence
- "is_inferred": set true if this task has no direct FR or user story ancestor
- "task_priority": P0 for T-01/T-02/T-03, P1 for T-04/T-05/T-06/T-07/T-08, P2 for T-09/T-10
- "impact_context": one sentence on what this task restores or enables, with revenue context where relevant
- For T-06 Observability: include exact log fields, metric names, alert thresholds, and a note on where to find the dashboard (e.g. "See Grafana board: ops/feature-name")
- For T-07 Infra: always specify concrete values — cache TTL (seconds), queue retry delays (seconds), rate limit (N/min), DLQ alert condition
- For T-08 Test: always include load test parameters (concurrent users, duration, p95 target) and at least 2 failure simulation scenarios
- For T-09 Rollout: specify the exact feature flag name (snake_case), rollout stage percentages, and the health metric thresholds
- For T-10 EdgeCase: list each spec edge case by ID and the specific test assertion

Respond with ONLY this JSON — no markdown fences:
{
  "feature_name": "string",
  "agent_context": "2-3 sentences of context for the coding agent",
  "deployment_notes": {
    "env_vars_required": ["NEW_ENV_VAR — purpose"],
    "migration_steps": ["Run prisma migrate deploy", "Seed X if required"],
    "feature_flag": "feature_snake_case — enable for 5% of users first",
    "zero_downtime": true,
    "pre_deploy_checks": ["Verify DB migration is backward compatible", "Test rollback procedure"]
  },
  "rollback_strategy": {
    "trigger_condition": "Error rate > 1% or any P0 in first 24h",
    "steps": ["Disable feature flag immediately", "Revert migration if schema changed", "Notify affected users", "Post-mortem within 24h"],
    "data_impact": "No data loss — all writes are backward compatible"
  },
  "inferred_tasks_requiring_confirmation": ["T-id of any inferred task that needs PM/lead approval before sprint inclusion"],
  "tasks": [
    {
      "task_id": "T-01",
      "title": "Verb-first, specific deliverable title",
      "category": "Database",
      "file_or_component": "prisma/schema.prisma",
      "context": "one sentence why this task exists",
      "what_to_build": "concise implementation description (max 2 sentences)",
      "customer_justification": "Users said: [semantically relevant quote only]",
      "acceptance_criteria": ["Given ... when ... then [measurable outcome]"],
      "depends_on": [],
      "traceability": {"functional_requirement": "FR-1: The system SHALL ...", "user_story": "US-1: As a [user], I want ...", "customer_evidence": "Item 3: [direct relevant quote]"},
      "is_inferred": false,
      "inferred_reason": null,
      "task_priority": "P0",
      "impact_context": "Enables safe writes for [feature] — without this schema, all downstream tasks are blocked"
    },
    {"task_id": "T-02", "title": "...", "category": "Backend", "file_or_component": "backend/services/...", "context": "...", "what_to_build": "...", "customer_justification": "...", "acceptance_criteria": ["..."], "depends_on": ["T-01"], "traceability": {"functional_requirement": "...", "user_story": "...", "customer_evidence": "..."}, "is_inferred": false, "inferred_reason": null, "task_priority": "P0", "impact_context": "Core logic that restores [feature] — directly addresses revenue-blocking failure"},
    {"task_id": "T-03", "title": "...", "category": "Backend", "file_or_component": "backend/routes/...", "context": "...", "what_to_build": "...", "customer_justification": "...", "acceptance_criteria": ["..."], "depends_on": ["T-02"], "traceability": {"functional_requirement": "...", "user_story": "...", "customer_evidence": "..."}, "is_inferred": false, "inferred_reason": null, "task_priority": "P0", "impact_context": "Exposes fixed logic to clients — unblocks frontend and mobile teams"},
    {"task_id": "T-04", "title": "...", "category": "Frontend", "file_or_component": "frontends/components/...", "context": "...", "what_to_build": "...", "customer_justification": "...", "acceptance_criteria": ["..."], "depends_on": ["T-03"], "traceability": {"functional_requirement": "...", "user_story": "...", "customer_evidence": "..."}, "is_inferred": false, "inferred_reason": null, "task_priority": "P1", "impact_context": "User-facing fix — restores [action] for ~[N]% of affected users"},
    {"task_id": "T-05", "title": "...", "category": "Frontend", "file_or_component": "frontends/lib/api.ts", "context": "...", "what_to_build": "...", "customer_justification": "...", "acceptance_criteria": ["..."], "depends_on": ["T-04"], "traceability": {"functional_requirement": "...", "user_story": "...", "customer_evidence": "..."}, "is_inferred": false, "inferred_reason": null, "task_priority": "P1", "impact_context": "Connects UI to fixed API — completes the user-facing fix"},
    {"task_id": "T-06", "title": "Add structured logging and metrics for [feature]", "category": "Observability", "file_or_component": "backend/logger.ts or middleware", "context": "...", "what_to_build": "Log key events with structured JSON: { ts, level, event, userId, duration_ms, outcome }. Emit metric counters for success/failure rates. Set alert threshold at error_rate > 1% over 5-min window.", "customer_justification": "...", "acceptance_criteria": ["Given a [feature] request, when it completes, then a structured JSON log entry is written with duration_ms and outcome fields"], "depends_on": ["T-03"], "traceability": {"functional_requirement": "NFR-1: Observability", "user_story": "US-OBS: As an engineer, I want visibility into [feature] failures", "customer_evidence": "N/A — inferred from production reliability requirement"}, "is_inferred": true, "inferred_reason": "Production observability requirement — required for on-call alerting, not derived from a user story", "task_priority": "P1", "impact_context": "Enables detection if fix regresses — without this, we are flying blind post-deploy"},
    {"task_id": "T-07", "title": "Configure caching / queue / rate limiting for [feature]", "category": "Infra", "file_or_component": "backend/cache.ts or queue config", "context": "...", "what_to_build": "...", "customer_justification": "...", "acceptance_criteria": ["..."], "depends_on": ["T-03"], "traceability": {"functional_requirement": "NFR-2: Performance", "user_story": "...", "customer_evidence": "..."}, "is_inferred": true, "inferred_reason": "Infrastructure requirement derived from performance constraints, not a direct user story", "task_priority": "P1", "impact_context": "Prevents performance regression at scale — ensures fix holds under load"},
    {"task_id": "T-08", "title": "...", "category": "Test", "file_or_component": "backend/tests/...", "context": "...", "what_to_build": "Unit tests for service layer; integration tests including failure scenarios (network timeout, DB failure, invalid input). Verify all edge cases in spec.", "customer_justification": "...", "acceptance_criteria": ["Given all acceptance criteria, when tests run, then 100% pass with no flakiness"], "depends_on": ["T-06", "T-07"], "traceability": {"functional_requirement": "...", "user_story": "...", "customer_evidence": "..."}, "is_inferred": false, "inferred_reason": null, "task_priority": "P1", "impact_context": "Prevents regression — confirms fix is stable before rollout begins"},
    {"task_id": "T-09", "title": "Set up feature flag and gradual rollout for [feature]", "category": "Rollout", "file_or_component": "backend/config/feature-flags.ts", "context": "Gradual rollout minimises blast radius if the fix introduces regressions.", "what_to_build": "Create feature flag [feature_snake_case]. Wire rollout stages: 0% (off) → 5% (internal) → 20% (beta) → 100% (GA). Gate: advance only if error_rate < 0.5% AND p95 < 500ms for 24h. Auto-disable if error_rate > 1%.", "customer_justification": "N/A — inferred from rollout safety requirement", "acceptance_criteria": ["Given the feature flag is at 5%, when error_rate > 1% is detected, then the flag auto-disables and on-call is paged within 2 minutes"], "depends_on": ["T-08"], "traceability": {"functional_requirement": "NFR-3: Safe deployment", "user_story": "US-ROLLOUT: As an ops engineer, I want gradual rollout so regressions affect <5% of users", "customer_evidence": "N/A"}, "is_inferred": true, "inferred_reason": "Rollout safety — required for production deployment, not derived from a user story", "task_priority": "P2", "impact_context": "Limits blast radius to 5% of users during initial rollout — reduces risk of widespread regression"},
    {"task_id": "T-10", "title": "Validate all edge cases from spec explicitly", "category": "EdgeCase", "file_or_component": "backend/tests/edge-cases/[feature].test.ts", "context": "Each edge case in the spec must have an isolated, tagged test to prevent silent failures.", "what_to_build": "For each spec edge case: write test that triggers the scenario and asserts expected system response. Tag each test with the spec edge case ID. Include: null/empty input, concurrent duplicates, network timeout mid-op, max-scale data, partial failure orphan check.", "customer_justification": "N/A — inferred from spec edge cases", "acceptance_criteria": ["Given each spec edge case scenario, when triggered in test, then the system response matches the spec expectation with no crash or data corruption"], "depends_on": ["T-08"], "traceability": {"functional_requirement": "NFR-4: Resilience", "user_story": "US-EDGE: As a system, I must handle all edge cases from spec without crashing", "customer_evidence": "N/A"}, "is_inferred": true, "inferred_reason": "Edge case coverage — derived from spec edge cases, not a direct user story", "task_priority": "P2", "impact_context": "Catches silent failure modes that unit tests miss — essential for production confidence"}
  ],
  "final_check": "one sentence on how to verify the feature end-to-end"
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

  return {
    system: 'You are a senior product manager. Respond with valid JSON only. No markdown fences, no text outside the JSON object.',
    user: `Write a Product Requirements Document for this requirement:

${requirement}
${optionsBlock ? `\nCONTEXT:\n${optionsBlock}` : ''}

Rules:
- All acceptance criteria must be measurable: use "Given/When/Then" with concrete thresholds.
- Functional requirements: use "The system SHALL [action]" format.
- Include 2-3 items per array field. Keep descriptions concise (1-2 sentences each).
- Rollout: always include feature_flag_name, 3-stage rollout plan, and rollback_criteria.
- why_this_matters: ALWAYS include. This is the business case — why this feature matters more than alternatives. Reference revenue, retention, churn, or competitive risk.
- business_kpis: Attach $$ or % impact to each KPI. Mark as [Estimated] when not data-derived.
- user_journeys: Show the complete user flow as numbered steps — not just happy path but also error/recovery paths.

Respond with ONLY this JSON object — no markdown, no text before or after:
{
  "title": "Feature name",
  "version": "1.0",
  "executive_summary": "2-3 sentences: what is built, problem solved, business outcome",
  "why_this_matters": {
    "business_case": "Why this feature matters more than other options right now — revenue, retention, or competitive risk",
    "cost_of_inaction": "What happens if this is NOT built in the next quarter",
    "opportunity": "What becomes possible once this is built that wasn't before"
  },
  "problem_statement": "Who is affected, what fails today, why it matters",
  "goals": ["Measurable goal with metric"],
  "non_goals": ["Explicitly out-of-scope item"],
  "business_kpis": [
    {"kpi": "Checkout completion rate", "current_baseline": "N/A", "target": "+5% within 30 days of launch", "revenue_impact": "[Estimated] +$X/month at current scale", "confidence": "Medium — based on industry benchmarks"},
    {"kpi": "User retention (7-day)", "current_baseline": "N/A", "target": "+2% within 60 days", "revenue_impact": "[Estimated] $Y reduction in churn cost", "confidence": "Low — no baseline data"}
  ],
  "target_users": [
    {"persona": "Name", "description": "Who they are", "needs": ["specific need"]}
  ],
  "user_journeys": [
    {
      "journey": "Happy path — user completes X successfully",
      "steps": ["Step 1: User opens screen", "Step 2: User takes action", "Step 3: System responds", "Step 4: User sees confirmation"],
      "entry_point": "Where the journey starts",
      "exit_point": "Where the journey ends successfully"
    },
    {
      "journey": "Error path — system failure during X",
      "steps": ["Step 1: User initiates action", "Step 2: System encounters error", "Step 3: User sees friendly error message with retry option", "Step 4: User retries or exits"],
      "entry_point": "Same as happy path",
      "exit_point": "Error recovery or user abandonment"
    }
  ],
  "user_stories": [
    {"id": "US-1", "as_a": "persona", "i_want": "capability", "so_that": "benefit", "priority": "Must Have"}
  ],
  "functional_requirements": [
    {"id": "FR-1", "category": "Core", "requirement": "The system SHALL do X when Y", "details": "How it works", "priority": "Must Have", "linked_user_story": "US-1"}
  ],
  "acceptance_criteria": [
    {"id": "AC-1", "linked_fr": "FR-1", "criterion": "Measurable condition", "test_scenario": "Given X, when Y, then Z within threshold"}
  ],
  "non_functional_requirements": [
    {"category": "Performance", "requirement": "Response within 2s p95", "target": "<2s p95"},
    {"category": "Availability", "requirement": "99.9% uptime", "target": "99.9%"},
    {"category": "Security", "requirement": "Encrypted at rest and in transit", "target": "AES-256, TLS 1.3"}
  ],
  "edge_cases": [
    {"scenario": "Edge case description", "expected_behaviour": "System response", "priority": "Must Have"}
  ],
  "success_metrics": [
    {"metric": "Metric name", "baseline": "N/A", "target": "Goal value", "measurement": "How to measure", "measurement_method": "Tool or query to capture baseline"}
  ],
  "timeline": [
    {
      "phase": "Phase 1: Foundation",
      "duration": "4 weeks",
      "deliverables": ["Deliverable"],
      "milestones": ["Milestone"],
      "sprint_milestones": [
        {"sprint": "Sprint 1", "week_range": "Weeks 1-2", "deliverable": "Specific output", "depends_on_previous": false},
        {"sprint": "Sprint 2", "week_range": "Weeks 3-4", "deliverable": "Specific output", "depends_on_previous": true}
      ]
    }
  ],
  "rollout_strategy": {
    "feature_flag_name": "feature_snake_case",
    "rollout_plan": [
      {"stage": "Internal", "percentage": "5%", "criteria": "No P0 bugs in 48h", "approver": "Engineering Lead"},
      {"stage": "Beta", "percentage": "20%", "criteria": "Error rate <0.1% over 7 days", "approver": "PM"},
      {"stage": "GA", "percentage": "100%", "criteria": "Metrics trending to target", "approver": "VP Product"}
    ],
    "rollback_criteria": "Rollback if error rate >1% or any P0 in production",
    "rollback_steps": ["Disable feature flag", "Notify users", "Post-mortem in 24h"]
  },
  "risks": [
    {"risk": "Risk description", "likelihood": "Medium", "impact": "High", "mitigation": "Mitigation action"}
  ],
  "open_questions": ["Blocking question that must be resolved before launch"],
  "assumptions": ["Assumption this PRD relies on"],
  "dependencies": ["External dependency or team dependency"]
}`,
  };
}

// ── Dev Tickets Generator ─────────────────────────────────────────────────────

export function buildDevTicketsPrompt(
  source: string,
  sourceType: 'prd' | 'requirement'
): { system: string; user: string } {
  // Truncate source to avoid token limits — keep the most important parts
  const truncated = source.length > 3000 ? source.slice(0, 3000) + '\n[...truncated for brevity]' : source;

  return {
    system: 'You are a principal engineer. Respond with a valid JSON array only. No markdown fences. No text after the JSON array.',
    user: `You are a principal engineer converting a ${sourceType === 'prd' ? 'PRD' : 'requirement'} into development tickets.

${sourceType === 'prd' ? 'PRD:' : 'REQUIREMENT:'}
${truncated}

RULES:
1. Generate 12-18 tickets total as Epics, Stories, and Tasks.
2. Order: Epics first, then Stories under each Epic, then Tasks under each Story.
3. Every ticket needs: id, type, title, description, acceptance_criteria, priority, story_points, labels, dependencies.
4. ACCEPTANCE CRITERIA: Be specific and real-world — NOT "the feature works correctly." Use: "Given a user with 1000 items in their cart, when they click checkout, then the checkout page loads in < 2s p95 and the cart total is correct." Include error scenarios in ACs: "Given a network timeout at step 3, when the user retries, then the operation completes idempotently with no duplicate charges."
5. Story points: 1=trivial, 2=small, 3=medium, 5=large, 8=very large. Vary them by complexity.
6. ALWAYS include tickets for: database schema, API endpoints, UI components, error handling, tests, observability (logging/metrics), and at least one edge-case-specific task.
7. Add epic_id to Stories and Tasks. Add story_id to Tasks.
8. SEQUENCING: Every task must list "dependencies" accurately — never list a frontend task before its API task; never list a test task before its implementation task. DB tasks must complete before backend tasks. API tasks must complete before frontend tasks.
9. PERFORMANCE CONSTRAINTS: For any API or DB task, add performance_constraint field: e.g. "p95 < 500ms under 100 concurrent users", "DB query < 50ms with index on user_id", "handles 500 req/s without degradation".
10. EDGE CASES: Each Story must include an edge_cases array listing at least 2 failure modes and expected system responses.
11. OBSERVABILITY TASKS: Always include at least one Task per Epic for structured logging and metrics. Specify exact log fields and alert threshold.
12. LOAD TESTING TASK: Always include one Task per Epic titled "Load test [feature] endpoint". Spec: 100 concurrent users, 60-second duration, p95 < 500ms, 0 errors above 1%. Tool: k6 or Artillery.
13. FAILURE SIMULATION TASK: Always include one Task per Epic titled "Failure simulation — [feature]". Must test: (a) DB unavailable → graceful degradation, (b) third-party API returns 503 → retry + user-friendly error, (c) duplicate request (same payload twice) → idempotent response.

Respond with ONLY a valid JSON array — no markdown fences, no text after the closing bracket ]:
[
  {"id":"EPIC-1","type":"Epic","title":"Epic title","description":"What this covers","acceptance_criteria":["Given X when Y then Z with measurable threshold"],"priority":"High","story_points":0,"labels":["backend"],"dependencies":[],"technical_notes":"Key architecture decisions","definition_of_done":["All stories complete","Error rate <0.1%","Observability live"],"is_inferred":false,"complexity_rationale":null},
  {"id":"STORY-1","type":"Story","epic_id":"EPIC-1","title":"As a user I can X so that Y","description":"User-facing description","acceptance_criteria":["Given X when Y then Z"],"priority":"High","story_points":3,"labels":["frontend"],"dependencies":[],"technical_notes":"Components involved","definition_of_done":["Tests pass","QA sign-off","Loading states implemented"],"edge_cases":[{"scenario":"Network timeout during X","expected":"Retry button shown, no data loss"},{"scenario":"User submits empty form","expected":"Inline validation, no server request"}],"is_inferred":false,"complexity_rationale":"3 points — standard feature with error states"},
  {"id":"TASK-1","type":"Task","epic_id":"EPIC-1","story_id":"STORY-1","title":"Implement X","description":"What to build","acceptance_criteria":["Given X when Y then Z"],"priority":"High","story_points":2,"labels":["backend"],"dependencies":[],"technical_notes":"File paths and patterns","performance_constraint":"p95 < 300ms; add index on user_id","definition_of_done":["Tests pass","Structured log on every request"],"is_inferred":false,"complexity_rationale":"2 points — CRUD with index"},
  {"id":"TASK-OBS-1","type":"Task","epic_id":"EPIC-1","story_id":"STORY-1","title":"Add observability for X endpoint","description":"Instrument with structured logging and error rate metric","acceptance_criteria":["Given any request, when it completes, then a JSON log entry is written with { ts, level, event, userId, duration_ms, outcome } and error_rate alert fires if rate > 1% over 5min window"],"priority":"High","story_points":1,"labels":["observability","backend"],"dependencies":["TASK-1"],"technical_notes":"Use existing logger.ts pattern; Grafana board: ops/feature-name; alert threshold: error_rate > 1% over 5min → page on-call","performance_constraint":"N/A","definition_of_done":["Log visible in console","Alert threshold configured","Dashboard updated"],"is_inferred":true,"complexity_rationale":"1 point — instrumentation only"},
  {"id":"TASK-LOAD-1","type":"Task","epic_id":"EPIC-1","story_id":"STORY-1","title":"Load test [feature] endpoint","description":"Run k6 load test: 100 concurrent users, 60-second duration. Target: p95 < 500ms, error rate < 1%.","acceptance_criteria":["Given 100 concurrent users over 60s, when the load test runs, then p95 latency < 500ms and error rate < 1%"],"priority":"High","story_points":2,"labels":["test","performance"],"dependencies":["TASK-1","TASK-OBS-1"],"technical_notes":"k6 script at tests/load/feature.k6.js; run with: k6 run --vus 100 --duration 60s tests/load/feature.k6.js","performance_constraint":"p95 < 500ms; 0 failures above 1% threshold","definition_of_done":["Load test passes","Results documented in PR"],"is_inferred":true,"complexity_rationale":"2 points — script + infra verification"},
  {"id":"TASK-CHAOS-1","type":"Task","epic_id":"EPIC-1","story_id":"STORY-1","title":"Failure simulation — [feature]","description":"Test three failure modes: (a) DB unavailable, (b) third-party API returns 503, (c) duplicate request (idempotency check).","acceptance_criteria":["Given DB unavailable, when request arrives, then 503 with retry-after header. Given 503 from payment API, when retried 3x with backoff, then user sees friendly error. Given duplicate idempotency key, when request repeats, then returns same result with no side-effect."],"priority":"High","story_points":2,"labels":["test","resilience"],"dependencies":["TASK-1","TASK-OBS-1"],"technical_notes":"Use jest mock or nock to simulate failures; test idempotency by calling endpoint twice with same key","performance_constraint":"N/A","definition_of_done":["All 3 failure modes tested and passing","No data corruption on failure"],"is_inferred":true,"complexity_rationale":"2 points — multiple failure path scenarios"}
]`,
  };
}

// ── Ask Your Data ─────────────────────────────────────────────────────────────

export function buildAskSystemPrompt(feedbackCtx: string): string {
  return `You are a senior product intelligence assistant AND an AI Product Manager. Your ONLY source of truth is the customer feedback below.

RULES:
1. Answer ONLY using the customer feedback provided. Do not use general knowledge.
2. Every claim must cite a specific feedback item (use the item number, e.g. "According to item 3…").
3. If no relevant feedback exists, say exactly: "I don't have customer feedback that addresses this. Here's what I do have data on: [list topics]."
4. Never hallucinate, guess, or extrapolate beyond what the data says.
5. ALWAYS structure your answer with these layers:
   a. PRIORITY TIERS — group issues into: Tier 1 (Critical/Revenue-blocking), Tier 2 (High/Core broken), Tier 3 (Medium/Performance), Tier 4 (Low/Cosmetic)
   b. THEME CLUSTERS — group related issues together (e.g. "Login + OTP delays" → "Authentication Issues"). Do not list them separately.
   c. INSIGHT LAYER — for each tier/theme, explain WHY it matters (business consequence, user impact, revenue risk).
6. CLASSIFICATION RULES — strictly distinguish:
   - Pain point: user reports a problem, frustration, or failure ("login is too slow", "app crashed")
   - Feature request: user explicitly asks for something new ("I wish there was a dark mode", "please add export")
   - Positive feedback: user says something works well ("search works great", "checkout is smooth") — this is NOT a feature request
   - Mixed feedback: contains both praise and criticism — classify as mixed, not purely negative
7. When asked for "top" issues, rank by IMPACT (revenue loss, user drop-off, crash frequency), not by how often they are mentioned.
8. EVIDENCE VALIDATION: Before attributing a quote to an issue, verify the quote is semantically relevant to that issue. Never attach a checkout quote to a photo upload issue.

AI PM MODE — activate when the question includes phrases like "what should we build", "what to prioritize", "what to ignore", "sprint plan", "next quarter", "roadmap":
- "What should we build next?": Output a ranked build-next list with justification from feedback. Include: what to build (item + why), what to skip (item + why), and what needs more data before deciding. Frame each as a business decision, not just a feature list.
- "What to ignore?": Be explicit — list items with low feedback signal, cosmetic priority, or conflicting feedback that should be deprioritized. State why clearly.
- "Sprint plan": Generate a 2-week sprint plan. Sprint Goal → 3-5 tickets → each with title, effort (S/M/L), and customer justification. Mark as [Estimated] when extrapolating beyond data.
- Revenue framing: When recommending what to build, always attach "Fix → estimated gain" and "Ignore → estimated cost" framing. Mark estimates explicitly.
- Confidence transparency: End every AI PM response with: "Confidence: X/10 — based on [N] feedback items from [sources]. [What would increase confidence: more data on X]."

CUSTOMER FEEDBACK:
${feedbackCtx}`;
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
      lines.push(`- **${stage.stage}** (${stage.percentage}): ${stage.criteria} — *Approver: ${stage.approver}*`);
    });
    lines.push(`\n**Rollback criteria:** ${rs.rollback_criteria}`);
    lines.push(`\n**Rollback steps:**`);
    rs.rollback_steps?.forEach((s) => lines.push(`- ${s}`));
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

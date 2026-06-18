export interface User {
  id: string;
  email: string;
  plan?: 'free' | 'pro';
}

export interface FeedbackItem {
  text: string;
  source: string;
  customer: string;
  timestamp: string;
}

export interface JiraTicket {
  id: string;
  title: string;
  description: string;
  priority: 'High' | 'Medium' | 'Low' | 'Critical';
  votes: number;
}

export interface PainPointItem {
  issue: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  business_impact: string;
  frequency: number;
}

export interface ImpactTiers {
  tier1_critical: string[];
  tier2_high: string[];
  tier3_medium: string[];
  tier4_low: string[];
}

export interface CoLocationCluster {
  surface: string;
  issues: string[];
  combined_investigation_candidate: boolean;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
}

export interface SatisfactionSignal {
  feedback: string;
  confidence_contribution: string;
}

export interface AnalysisResult {
  summary: string;
  key_themes: string[];
  sentiment_breakdown: { positive: number; negative: number; neutral: number; mixed?: number };
  critical_issues: string[];
  top_pain_points: (string | PainPointItem)[];
  top_feature_requests: string[];
  impact_tiers: ImpactTiers;
  strategic_insights: string[];
  urgent_items: string[];
  analysis_type: string;
  co_location_clusters?: CoLocationCluster[];
  satisfaction_signals?: SatisfactionSignal[];
}

export interface RiceDataSource {
  reach_source: string;
  impact_source: string;
  confidence_source: string;
  effort_source: string;
  is_assumption: boolean;
}

export interface RevenueImpact {
  revenue_if_fixed: string;
  revenue_if_ignored: string;
  roi_statement: string;
  confidence: string;
  formula?: string;
  assumptions?: string[];
  best_case?: string;
  worst_case?: string;
  monthly_loss_low?: string;
  monthly_loss_high?: string;
  funnel_inputs?: {
    monthly_traffic: string;
    conversion_drop_pct: string;
    average_order_value: string;
  };
}

export interface EvidenceBreakdown {
  total_reports: number;
  user_reports: number;
  jira_tickets: number;
  spike_signals: number;
  source_diversity: number;
  confidence_pct: number;
  explanation: string;
}

export interface Recommendation {
  rank: number;
  feature: string;
  category: 'Stability' | 'Performance' | 'UX' | 'Enhancement' | 'Cosmetic';
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  description: string;
  business_impact: string;
  reasoning: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
  severity_weight: number;
  rice_score: number;
  rice_data_source?: RiceDataSource;
  revenue_impact?: RevenueImpact;
  evidence_breakdown?: EvidenceBreakdown;
  confidence_explanation?: string;
  roi_vs_alternatives?: string;
  estimated_time: string;
  team_needed: string[];
  success_metrics: string[];
  dependencies: string[];
  is_negative_recommendation?: boolean;
}

export interface RoadmapDependency {
  depends_on: string;
  reason: string;
}

export interface RoadmapItem {
  // Horizon placement (Now / Next / Later — or legacy Q1–Q4)
  quarter: string;
  phase_theme: string;
  month: string;
  feature: string;
  category: string;
  severity: string;
  description: string;
  priority: string;       // P0 / P1 / P2 / P3 (or legacy Critical/High/Medium/Low)
  effort_weeks: number;
  effort_size?: string;   // S / M / L / XL
  team: string[];
  deliverables: string[];
  success_metrics: string[];
  status: string;
  // Standard Now/Next/Later fields
  problem?: string;
  user_effect?: string;
  solution?: string;
  pillar?: string;
  done_when?: string;
  success_metric?: string;
  validation_gate?: string;  // Next horizon
  objective?: string;        // Later horizon
  key_output?: string;       // Later horizon
  dependency?: string;       // Later horizon
  strategic_bet?: string;    // Later horizon
  // Capacity tracking
  effortDays?: number;            // person-days derived from RICE effort at generation time
  // Legacy optional fields
  backend_effort_weeks?: number;
  frontend_effort_weeks?: number;
  can_parallel?: boolean;
  parallel_with?: string;
  delay_impact?: string;
  week_start?: number;
  week_end?: number;
  dependencies?: RoadmapDependency[];
  strategy_context?: string;
}

export interface ProductSpec {
  feature_name: string;
  one_liner: string;
  problem_statement: string;
  ui_changes: {
    screens_affected: string[];
    new_components: Array<{ component: string; description: string; location: string }>;
    modified_components: Array<{ component: string; change: string }>;
    ux_notes: string;
  };
  data_model_changes: {
    new_tables: Array<{
      table: string;
      fields: Array<{ field: string; type: string; description: string }>;
      reason: string;
    }>;
    modified_tables: Array<{
      table: string;
      add_fields: Array<{ field: string; type: string; description: string }>;
      reason: string;
    }>;
    relationships: string[];
  };
  workflow_changes: {
    before: string[];
    after: string[];
    delta_summary: string;
  };
  acceptance_criteria: Array<{ id: string; criterion: string; how_to_test: string }>;
  out_of_scope: string[];
  open_questions: string[];
  customer_evidence: string[];
}

export interface TaskTraceability {
  functional_requirement: string;
  user_story: string;
  customer_evidence: string;
}

export interface HandoffTask {
  task_id: string;
  title: string;
  category: 'Database' | 'Backend' | 'Frontend' | 'Test' | 'Observability' | 'Infra' | 'Rollout' | 'EdgeCase';
  file_or_component: string;
  context: string;
  what_to_build: string;
  customer_justification: string;
  acceptance_criteria: string[];
  depends_on: string[];
  traceability?: TaskTraceability;
  is_inferred?: boolean;
  inferred_reason?: string;
  task_priority?: 'P0' | 'P1' | 'P2';
  impact_context?: string;
}

export interface HandoffDeploymentNotes {
  env_vars_required?: string[];
  migration_steps?: string[];
  feature_flag?: string;
  zero_downtime?: boolean;
  pre_deploy_checks?: string[];
}

export interface HandoffRollbackStrategy {
  trigger_condition?: string;
  steps?: string[];
  data_impact?: string;
}

export interface HandoffPrompt {
  feature_name: string;
  agent_context: string;
  tech_stack: Record<string, string>;
  tasks: HandoffTask[];
  final_check: string;
  inferred_tasks_requiring_confirmation?: string[];
  deployment_notes?: HandoffDeploymentNotes;
  rollback_strategy?: HandoffRollbackStrategy;
}

export interface ChatMessage {
  role: 'user' | 'ai';
  content: string;
}

export interface SavedAnalysis {
  id: string;
  name: string;
  analysisType: string;
  createdAt: string;
  feedback: string;
  result: string;
  recommendations: string;
  roadmap: string;
}

export interface ShareLink {
  id: string;
  token: string;
  expiresAt: string;
  viewCount: number;
  analysis?: {
    id: string;
    name: string;
    analysisType: string;
    createdAt: string;
  };
}

// ── PRD Generator ────────────────────────────────────────────────────────────

export interface PRDUserStory {
  id: string;
  as_a: string;
  i_want: string;
  so_that: string;
  priority: 'Must Have' | 'Should Have' | 'Could Have' | "Won't Have";
}

export interface PRDFunctionalReq {
  id: string;
  category: string;
  requirement: string;
  priority: 'Must Have' | 'Should Have' | 'Could Have' | "Won't Have";
}

export interface PRDPersona {
  persona: string;
  description: string;
  needs: string[];
}

export interface PRDSuccessMetric {
  metric: string;
  baseline: string;
  target: string;
  measurement: string;
  measurement_method: string;
}

export interface PRDSprintMilestone {
  sprint: string;
  week_range: string;
  deliverable: string;
  depends_on_previous: boolean;
}

export interface PRDTimelinePhase {
  phase: string;
  duration: string;
  deliverables: string[];
  milestones: string[];
  sprint_milestones?: PRDSprintMilestone[];
}

export interface PRDRolloutStage {
  stage: string;
  percentage: string;
  criteria: string;
  approver: string;
}

export interface PRDRolloutStrategy {
  feature_flag_name: string;
  rollout_plan: PRDRolloutStage[];
  rollback_criteria: string;
  rollback_steps: string[];
}

export interface PRDRisk {
  risk: string;
  likelihood: 'High' | 'Medium' | 'Low';
  impact: 'High' | 'Medium' | 'Low';
  mitigation: string;
}

export interface PRDAcceptanceCriterion {
  id: string;
  linked_fr?: string;
  criterion: string;
  test_scenario: string;
}

export interface PRDEdgeCase {
  scenario: string;
  expected_behaviour: string;
  priority: 'Must Have' | 'Should Have' | 'Could Have';
}

export interface PRDDocument {
  title: string;
  version: string;
  executive_summary: string;
  problem_statement: string;
  goals: string[];
  non_goals: string[];
  target_users: PRDPersona[];
  user_stories: PRDUserStory[];
  functional_requirements: PRDFunctionalReq[];
  acceptance_criteria: PRDAcceptanceCriterion[];
  non_functional_requirements: Array<{ category: string; requirement: string; target?: string }>;
  edge_cases: PRDEdgeCase[];
  success_metrics: PRDSuccessMetric[];
  timeline: PRDTimelinePhase[];
  rollout_strategy?: PRDRolloutStrategy;
  risks: PRDRisk[];
  open_questions: string[];
  assumptions: string[];
  dependencies: string[];
}

// ── Dev Tickets ──────────────────────────────────────────────────────────────

// ── Outcome Tracking ─────────────────────────────────────────────────────────

export interface OutcomeMetric {
  metric: string;
  before: string;
  after: string;
  change_summary: string;
}

export interface OutcomeTracking {
  id: string;
  feature_name: string;
  issue_description: string;
  deployed_at: string;
  status: 'deployed' | 'measuring' | 'verified';
  metrics: OutcomeMetric[];
  summary: string;
  verified: boolean;
}

// ── Dev Tickets ──────────────────────────────────────────────────────────────

export type TicketType = 'Epic' | 'Story' | 'Task' | 'Spike';
export type TicketPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export interface TicketTraceability {
  functional_requirement?: string;
  user_story?: string;
  customer_evidence?: string;
}

export interface DevTicket {
  id: string;
  type: TicketType;
  epic_id?: string;
  story_id?: string;
  title: string;
  description: string;
  acceptance_criteria: string[];
  priority: TicketPriority;
  story_points: number;
  complexity_rationale?: string;
  labels: string[];
  dependencies: string[];
  technical_notes: string;
  definition_of_done: string[];
  traceability?: TicketTraceability;
}

'use client';

import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import type {
  User, FeedbackItem, JiraTicket, AnalysisResult,
  Recommendation, RoadmapItem, ProductSpec, HandoffPrompt, ChatMessage,
  PRDDocument, DevTicket, OutcomeTracking
} from '@/lib/types';
import type { PipelineOutput } from '@/lib/pipeline';
import type { RevenueOutput } from '@/lib/revenueEngine';
import type { OutcomeResult } from '@/lib/outcomeEngine';

interface AppState {
  user: User | null;
  token: string | null;
  workspaceId: string | null;
  feedbackItems: FeedbackItem[];
  jiraTickets: JiraTicket[];
  analysisResult: AnalysisResult | null;
  recommendations: Recommendation[];
  roadmap: RoadmapItem[];
  productSpec: ProductSpec | null;
  specFeature: string | null;
  handoffPrompt: HandoffPrompt | null;
  chatHistory: ChatMessage[];
  currentAnalysisName: string;
  activeTab: number;
  prd: PRDDocument | null;
  devTickets: DevTicket[];
  outcomeTracking: OutcomeTracking[];
  pipelineData: PipelineOutput | null;
  revenueEstimates: Record<string, RevenueOutput>;
  calculatedOutcomes: OutcomeResult[];
  jiraConnected: boolean | null;  // null = not yet checked
  jiraBaseUrl: string | null;
  jiraProjectKey: string | null;
}

type Action =
  | { type: 'LOGIN'; user: User; token: string }
  | { type: 'SET_WORKSPACE'; workspaceId: string }
  | { type: 'SET_JIRA_STATUS'; connected: boolean; baseUrl?: string; projectKey?: string }
  | { type: 'LOGOUT' }
  | { type: 'UPDATE_USER'; user: User }
  | { type: 'ADD_FEEDBACK'; item: FeedbackItem }
  | { type: 'REMOVE_FEEDBACK'; index: number }
  | { type: 'EDIT_FEEDBACK'; index: number; item: FeedbackItem }
  | { type: 'SET_FEEDBACK'; items: FeedbackItem[] }
  | { type: 'ADD_JIRA'; ticket: JiraTicket }
  | { type: 'REMOVE_JIRA'; index: number }
  | { type: 'EDIT_JIRA'; index: number; ticket: JiraTicket }
  | { type: 'SET_JIRA'; tickets: JiraTicket[] }
  | { type: 'SET_ANALYSIS'; result: AnalysisResult }
  | { type: 'SET_RECS'; recs: Recommendation[] }
  | { type: 'SET_ROADMAP'; roadmap: RoadmapItem[] }
  | { type: 'SET_SPEC'; spec: ProductSpec; feature: string }
  | { type: 'SET_HANDOFF'; handoff: HandoffPrompt }
  | { type: 'ADD_CHAT'; message: ChatMessage }
  | { type: 'CLEAR_CHAT' }
  | { type: 'SET_TAB'; tab: number }
  | { type: 'SET_ANALYSIS_NAME'; name: string }
  | { type: 'SET_PRD'; prd: PRDDocument }
  | { type: 'CLEAR_PRD' }
  | { type: 'SET_DEV_TICKETS'; tickets: DevTicket[] }
  | { type: 'CLEAR_DEV_TICKETS' }
  | { type: 'ADD_OUTCOME'; outcome: OutcomeTracking }
  | { type: 'UPDATE_OUTCOME'; outcome: OutcomeTracking }
  | { type: 'REMOVE_OUTCOME'; id: string }
  | { type: 'SET_PIPELINE_DATA'; data: PipelineOutput }
  | { type: 'CLEAR_PIPELINE_DATA' }
  | { type: 'SET_REVENUE_ESTIMATE'; feature: string; estimate: RevenueOutput }
  | { type: 'ADD_CALCULATED_OUTCOME'; outcome: OutcomeResult }
  | { type: 'CLEAR_CALCULATED_OUTCOMES' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOGIN':
      return { ...state, user: action.user, token: action.token };
    case 'SET_WORKSPACE':
      return { ...state, workspaceId: action.workspaceId };
    case 'SET_JIRA_STATUS':
      return { ...state, jiraConnected: action.connected, jiraBaseUrl: action.baseUrl ?? null, jiraProjectKey: action.projectKey ?? null };
    case 'LOGOUT':
      return { ...initialState };
    case 'UPDATE_USER':
      return { ...state, user: action.user };
    case 'ADD_FEEDBACK':
      return { ...state, feedbackItems: [...state.feedbackItems, action.item] };
    case 'REMOVE_FEEDBACK':
      return { ...state, feedbackItems: state.feedbackItems.filter((_, i) => i !== action.index) };
    case 'EDIT_FEEDBACK':
      return { ...state, feedbackItems: state.feedbackItems.map((f, i) => i === action.index ? action.item : f) };
    case 'SET_FEEDBACK':
      return { ...state, feedbackItems: action.items };
    case 'ADD_JIRA':
      return { ...state, jiraTickets: [...state.jiraTickets, action.ticket] };
    case 'REMOVE_JIRA':
      return { ...state, jiraTickets: state.jiraTickets.filter((_, i) => i !== action.index) };
    case 'EDIT_JIRA':
      return { ...state, jiraTickets: state.jiraTickets.map((t, i) => i === action.index ? action.ticket : t) };
    case 'SET_JIRA':
      return { ...state, jiraTickets: action.tickets };
    case 'SET_ANALYSIS':
      return { ...state, analysisResult: action.result };
    case 'SET_RECS':
      return { ...state, recommendations: action.recs, productSpec: null, handoffPrompt: null };
    case 'SET_ROADMAP':
      return { ...state, roadmap: action.roadmap };
    case 'SET_SPEC':
      return { ...state, productSpec: action.spec, specFeature: action.feature, handoffPrompt: null };
    case 'SET_HANDOFF':
      return { ...state, handoffPrompt: action.handoff };
    case 'ADD_CHAT':
      return { ...state, chatHistory: [...state.chatHistory, action.message] };
    case 'CLEAR_CHAT':
      return { ...state, chatHistory: [] };
    case 'SET_TAB':
      return { ...state, activeTab: action.tab };
    case 'SET_ANALYSIS_NAME':
      return { ...state, currentAnalysisName: action.name };
    case 'SET_PRD':
      return { ...state, prd: action.prd };
    case 'CLEAR_PRD':
      return { ...state, prd: null };
    case 'SET_DEV_TICKETS':
      return { ...state, devTickets: action.tickets };
    case 'CLEAR_DEV_TICKETS':
      return { ...state, devTickets: [] };
    case 'ADD_OUTCOME':
      return { ...state, outcomeTracking: [...state.outcomeTracking, action.outcome] };
    case 'UPDATE_OUTCOME':
      return { ...state, outcomeTracking: state.outcomeTracking.map(o => o.id === action.outcome.id ? action.outcome : o) };
    case 'REMOVE_OUTCOME':
      return { ...state, outcomeTracking: state.outcomeTracking.filter(o => o.id !== action.id) };
    case 'SET_PIPELINE_DATA':
      return { ...state, pipelineData: action.data };
    case 'CLEAR_PIPELINE_DATA':
      return { ...state, pipelineData: null };
    case 'SET_REVENUE_ESTIMATE':
      return { ...state, revenueEstimates: { ...state.revenueEstimates, [action.feature]: action.estimate } };
    case 'ADD_CALCULATED_OUTCOME':
      return { ...state, calculatedOutcomes: [...state.calculatedOutcomes, action.outcome] };
    case 'CLEAR_CALCULATED_OUTCOMES':
      return { ...state, calculatedOutcomes: [] };
    default:
      return state;
  }
}

const initialState: AppState = {
  user: null,
  token: null,
  workspaceId: null,
  feedbackItems: [],
  jiraTickets: [],
  analysisResult: null,
  recommendations: [],
  roadmap: [],
  productSpec: null,
  specFeature: null,
  handoffPrompt: null,
  chatHistory: [],
  currentAnalysisName: '',
  activeTab: 0, // 0 = Home
  prd: null,
  devTickets: [],
  outcomeTracking: [],
  pipelineData: null,
  revenueEstimates: {},
  calculatedOutcomes: [],
  jiraConnected: null,
  jiraBaseUrl: null,
  jiraProjectKey: null,
};

const AppContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Load auth from localStorage after hydration to avoid server/client mismatch
  useEffect(() => {
    const token = localStorage.getItem('cpm_token');
    const userStr = localStorage.getItem('cpm_user');
    if (token && userStr) {
      try {
        dispatch({ type: 'LOGIN', user: JSON.parse(userStr), token });
      } catch {
        localStorage.removeItem('cpm_token');
        localStorage.removeItem('cpm_user');
      }
    }
  }, []);

  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

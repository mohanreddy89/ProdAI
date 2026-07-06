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
import type { Framework } from '@/lib/frameworkSelector';

const SESSION_KEY = 'prodai_session';

export type PipelineStep = 'input' | 'analysis' | 'recommendations' | 'roadmap';
export type PipelineStage = 'idle' | 'parsing' | 'analysing' | 'scoring' | 'complete' | 'error';

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  type: 'text' | 'summary' | 'result';
}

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
  jiraConnected: boolean | null;
  jiraBaseUrl: string | null;
  jiraProjectKey: string | null;
  selectedFramework: Framework | null;
  frameworkReason: string | null;
  frameworkConfidence: 'high' | 'medium' | 'low' | null;
  pipelineRunning: boolean;
  pipelineStage: PipelineStage;
  pipelineCompletedSteps: Set<PipelineStep>;
  conversationMessages: ConversationMessage[];
  pendingQuestion: string | null;
  currentSessionId: string | null;
  focusTarget: 'feedback' | 'jira' | null;
}

// Fields written to / restored from localStorage on every change
type PersistedSession = Pick<AppState,
  | 'feedbackItems' | 'jiraTickets' | 'analysisResult' | 'recommendations'
  | 'roadmap' | 'chatHistory' | 'currentAnalysisName' | 'activeTab'
  | 'prd' | 'devTickets' | 'outcomeTracking'
>;

type Action =
  | { type: 'LOGIN'; user: User; token: string }
  | { type: 'RESTORE_SESSION'; session: Partial<PersistedSession> }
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
  | { type: 'CLEAR_CALCULATED_OUTCOMES' }
  | { type: 'SET_FRAMEWORK'; framework: Framework; reason: string; confidence: 'high' | 'medium' | 'low' }
  | { type: 'SET_PIPELINE_RUNNING'; payload: boolean }
  | { type: 'SET_PIPELINE_STAGE'; payload: PipelineStage }
  | { type: 'ADD_PIPELINE_STEP'; payload: PipelineStep }
  | { type: 'ADD_CONVERSATION_MESSAGE'; payload: ConversationMessage }
  | { type: 'SET_PENDING_QUESTION'; payload: string | null }
  | { type: 'RESET_PIPELINE' }
  | { type: 'LOAD_SESSION'; id: string; name: string; feedbackItems: FeedbackItem[]; jiraTickets: JiraTicket[]; analysisResult: AnalysisResult | null; recommendations: Recommendation[]; roadmap: RoadmapItem[] }
  | { type: 'RESET_ALL' }
  | { type: 'SET_CURRENT_SESSION'; id: string | null }
  | { type: 'SET_FOCUS_TARGET'; target: 'feedback' | 'jira' | null };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOGIN':
      return { ...state, user: action.user, token: action.token };
    case 'RESTORE_SESSION':
      return { ...state, ...action.session };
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
    case 'SET_FRAMEWORK':
      return { ...state, selectedFramework: action.framework, frameworkReason: action.reason, frameworkConfidence: action.confidence };
    case 'SET_PIPELINE_RUNNING':
      return { ...state, pipelineRunning: action.payload };
    case 'SET_PIPELINE_STAGE':
      return { ...state, pipelineStage: action.payload };
    case 'ADD_PIPELINE_STEP':
      return { ...state, pipelineCompletedSteps: new Set([...Array.from(state.pipelineCompletedSteps), action.payload]) };
    case 'ADD_CONVERSATION_MESSAGE':
      return { ...state, conversationMessages: [...state.conversationMessages, action.payload] };
    case 'SET_PENDING_QUESTION':
      return { ...state, pendingQuestion: action.payload };
    case 'RESET_PIPELINE':
      return { ...state, pipelineRunning: false, pipelineStage: 'idle', pipelineCompletedSteps: new Set<PipelineStep>() };
    case 'LOAD_SESSION':
      return {
        ...state,
        feedbackItems: action.feedbackItems,
        jiraTickets: action.jiraTickets,
        analysisResult: action.analysisResult,
        recommendations: action.recommendations,
        roadmap: action.roadmap,
        currentAnalysisName: action.name,
        currentSessionId: action.id,
        productSpec: null, handoffPrompt: null, prd: null, devTickets: [],
        pipelineRunning: false, pipelineStage: 'idle',
        pipelineCompletedSteps: new Set<PipelineStep>(),
      };
    case 'RESET_ALL':
      return { ...initialState, user: state.user, token: state.token, workspaceId: state.workspaceId };
    case 'SET_CURRENT_SESSION':
      return { ...state, currentSessionId: action.id };
    case 'SET_FOCUS_TARGET':
      return { ...state, focusTarget: action.target };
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
  activeTab: 0,
  prd: null,
  devTickets: [],
  outcomeTracking: [],
  pipelineData: null,
  revenueEstimates: {},
  calculatedOutcomes: [],
  jiraConnected: null,
  jiraBaseUrl: null,
  jiraProjectKey: null,
  selectedFramework: null,
  frameworkReason: null,
  frameworkConfidence: null,
  pipelineRunning: false,
  pipelineStage: 'idle',
  pipelineCompletedSteps: new Set<PipelineStep>(),
  conversationMessages: [],
  pendingQuestion: null,
  currentSessionId: null,
  focusTarget: null,
};

const AppContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // On mount: restore auth + work-in-progress session from localStorage
  useEffect(() => {
    // Auth — check refresh token expiry (access token is short-lived, refresh token is the source of truth)
    const token        = localStorage.getItem('cpm_token');
    const refreshToken = localStorage.getItem('cpm_refresh_token');
    const userStr      = localStorage.getItem('cpm_user');

    if (userStr && (refreshToken || token)) {
      let refreshExpired = true;
      if (refreshToken) {
        try {
          const payload = JSON.parse(atob(refreshToken.split('.')[1]));
          refreshExpired = typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
        } catch { /* malformed — treat as expired */ }
      } else if (token) {
        // Legacy: only access token present, check its expiry
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          refreshExpired = typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
        } catch { /* malformed */ }
      }

      if (refreshExpired) {
        localStorage.removeItem('cpm_token');
        localStorage.removeItem('cpm_refresh_token');
        localStorage.removeItem('cpm_user');
      } else {
        try {
          dispatch({ type: 'LOGIN', user: JSON.parse(userStr), token: token || '' });
        } catch {
          localStorage.removeItem('cpm_token');
          localStorage.removeItem('cpm_refresh_token');
          localStorage.removeItem('cpm_user');
        }
      }
    }

    // Work-in-progress session
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const session: Partial<PersistedSession> = JSON.parse(raw);
        if (Object.keys(session).length > 0) {
          dispatch({ type: 'RESTORE_SESSION', session });
        }
      }
    } catch {
      localStorage.removeItem(SESSION_KEY);
    }
  }, []);

  // Persist work-in-progress session on every relevant state change.
  // Clear it on logout (user becomes null).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!state.user) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    try {
      const session: PersistedSession = {
        feedbackItems:       state.feedbackItems,
        jiraTickets:         state.jiraTickets,
        analysisResult:      state.analysisResult,
        recommendations:     state.recommendations,
        roadmap:             state.roadmap,
        chatHistory:         state.chatHistory,
        currentAnalysisName: state.currentAnalysisName,
        activeTab:           state.activeTab,
        prd:                 state.prd,
        devTickets:          state.devTickets,
        outcomeTracking:     state.outcomeTracking,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // localStorage quota exceeded — silently ignore
    }
  }, [
    state.user,
    state.feedbackItems,
    state.jiraTickets,
    state.analysisResult,
    state.recommendations,
    state.roadmap,
    state.chatHistory,
    state.currentAnalysisName,
    state.activeTab,
    state.prd,
    state.devTickets,
    state.outcomeTracking,
  ]);

  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

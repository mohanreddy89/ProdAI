'use client';

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import {
  workflowApi,
  WorkflowContextEntry,
  StageResult,
} from '@/lib/api';

// ── Types ──────────────────────────────────────────────────────────────────────

export type WorkflowMode = 'strategic' | 'quick';
export type WorkflowStatus = 'idle' | 'active' | 'completed' | 'failed';

export type StageName =
  | 'analysis'
  | 'recommendations'
  | 'roadmap'
  | 'spec'
  | 'prd'
  | 'handoff'
  | 'jira'
  | 'outcomes';

interface WorkflowState {
  sessionId: string | null;
  mode: WorkflowMode | null;
  currentStage: StageName | null;
  /** Keyed by stageName — stores the most recent output for each stage. */
  stageOutputs: Record<string, StageResult>;
  status: WorkflowStatus;
  isLoading: boolean;
  error: string | null;
}

// ── Actions ────────────────────────────────────────────────────────────────────

type Action =
  | { type: 'START'; sessionId: string; mode: WorkflowMode; currentStage: StageName }
  | { type: 'STAGE_COMPLETE'; stageName: string; result: StageResult }
  | { type: 'RESTORE'; state: Omit<WorkflowState, 'isLoading' | 'error'> }
  | { type: 'SET_LOADING'; loading: boolean }
  | { type: 'SET_ERROR'; error: string }
  | { type: 'CLEAR_ERROR' }
  | { type: 'RESET' };

// ── localStorage keys ──────────────────────────────────────────────────────────

const LS_SESSION_ID = 'wf_session_id';
const LS_MODE = 'wf_mode';
const LS_STAGE = 'wf_current_stage';
const LS_STATUS = 'wf_status';

function persistToStorage(state: WorkflowState): void {
  if (typeof window === 'undefined') return;
  if (state.sessionId) localStorage.setItem(LS_SESSION_ID, state.sessionId);
  if (state.mode) localStorage.setItem(LS_MODE, state.mode);
  if (state.currentStage) localStorage.setItem(LS_STAGE, state.currentStage);
  localStorage.setItem(LS_STATUS, state.status);
}

function clearStorage(): void {
  if (typeof window === 'undefined') return;
  [LS_SESSION_ID, LS_MODE, LS_STAGE, LS_STATUS].forEach((k) => localStorage.removeItem(k));
}

// ── Reducer ────────────────────────────────────────────────────────────────────

const initialState: WorkflowState = {
  sessionId: null,
  mode: null,
  currentStage: null,
  stageOutputs: {},
  status: 'idle',
  isLoading: false,
  error: null,
};

function reducer(state: WorkflowState, action: Action): WorkflowState {
  switch (action.type) {
    case 'START':
      return {
        ...state,
        sessionId: action.sessionId,
        mode: action.mode,
        currentStage: action.currentStage,
        stageOutputs: {},
        status: 'active',
        error: null,
      };

    case 'STAGE_COMPLETE':
      return {
        ...state,
        currentStage: action.stageName as StageName,
        stageOutputs: { ...state.stageOutputs, [action.stageName]: action.result },
        status: 'active',
      };

    case 'RESTORE':
      return { ...state, ...action.state };

    case 'SET_LOADING':
      return { ...state, isLoading: action.loading };

    case 'SET_ERROR':
      return { ...state, error: action.error, isLoading: false };

    case 'CLEAR_ERROR':
      return { ...state, error: null };

    case 'RESET':
      clearStorage();
      return { ...initialState };

    default:
      return state;
  }
}

// ── Context shape ──────────────────────────────────────────────────────────────

interface WorkflowContextValue {
  sessionId: string | null;
  mode: WorkflowMode | null;
  currentStage: StageName | null;
  stageOutputs: Record<string, StageResult>;
  status: WorkflowStatus;
  isLoading: boolean;
  error: string | null;
  startWorkflow: (mode: WorkflowMode) => Promise<void>;
  executeStage: (stageName: string, input: Record<string, unknown>) => Promise<StageResult | null>;
  resumeSession: (sessionId: string) => Promise<void>;
  resetWorkflow: () => void;
}

const WorkflowContext = createContext<WorkflowContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────────

export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // On mount: check localStorage for an incomplete session and restore it.
  useEffect(() => {
    const savedId = localStorage.getItem(LS_SESSION_ID);
    const savedMode = localStorage.getItem(LS_MODE) as WorkflowMode | null;
    const savedStage = localStorage.getItem(LS_STAGE) as StageName | null;
    const savedStatus = localStorage.getItem(LS_STATUS) as WorkflowStatus | null;

    if (!savedId || !savedMode || savedStatus === 'completed' || savedStatus === 'failed') return;

    // Attempt to restore full session from API
    workflowApi
      .getSession(savedId)
      .then(({ session, stages }) => {
        const stageOutputs: Record<string, StageResult> = {};
        stages.forEach((ctx: WorkflowContextEntry) => {
          stageOutputs[ctx.stageName] = {
            stageId: ctx.id,
            stageName: ctx.stageName,
            output: ctx.outputData ?? {},
            aiSummary: ctx.aiSummary ?? '',
          };
        });

        dispatch({
          type: 'RESTORE',
          state: {
            sessionId: session.sessionId,
            mode: session.mode as WorkflowMode,
            currentStage: (session.currentStage as StageName) ?? savedStage,
            stageOutputs,
            status: (session.status as WorkflowStatus) ?? 'active',
          },
        });
      })
      .catch(() => {
        // Session is stale or unreachable — restore from localStorage only
        if (savedId && savedMode && savedStage) {
          dispatch({
            type: 'RESTORE',
            state: {
              sessionId: savedId,
              mode: savedMode,
              currentStage: savedStage,
              stageOutputs: {},
              status: savedStatus ?? 'active',
            },
          });
        }
      });
  }, []);

  // Persist sessionId + currentStage to localStorage after every state change.
  useEffect(() => {
    if (state.status !== 'idle') persistToStorage(state);
  }, [state.sessionId, state.mode, state.currentStage, state.status]);

  // ── Actions ──────────────────────────────────────────────────────────────────

  const startWorkflow = useCallback(async (mode: WorkflowMode): Promise<void> => {
    dispatch({ type: 'SET_LOADING', loading: true });
    try {
      const session = await workflowApi.start(mode);
      dispatch({
        type: 'START',
        sessionId: session.sessionId,
        mode,
        currentStage: session.currentStage as StageName,
      });
    } catch (err: unknown) {
      dispatch({
        type: 'SET_ERROR',
        error: err instanceof Error ? err.message : 'Failed to start workflow',
      });
    } finally {
      dispatch({ type: 'SET_LOADING', loading: false });
    }
  }, []);

  const executeStage = useCallback(
    async (stageName: string, input: Record<string, unknown>): Promise<StageResult | null> => {
      if (!state.sessionId) {
        dispatch({ type: 'SET_ERROR', error: 'No active workflow session' });
        return null;
      }

      dispatch({ type: 'SET_LOADING', loading: true });
      dispatch({ type: 'CLEAR_ERROR' });

      try {
        const result = await workflowApi.executeStage(state.sessionId, stageName, input);
        dispatch({ type: 'STAGE_COMPLETE', stageName, result });
        return result;
      } catch (err: unknown) {
        dispatch({
          type: 'SET_ERROR',
          error: err instanceof Error ? err.message : `Stage "${stageName}" failed`,
        });
        return null;
      } finally {
        dispatch({ type: 'SET_LOADING', loading: false });
      }
    },
    [state.sessionId]
  );

  const resumeSession = useCallback(async (sessionId: string): Promise<void> => {
    dispatch({ type: 'SET_LOADING', loading: true });
    try {
      const { session, stages } = await workflowApi.getSession(sessionId);
      const stageOutputs: Record<string, StageResult> = {};
      stages.forEach((ctx: WorkflowContextEntry) => {
        stageOutputs[ctx.stageName] = {
          stageId: ctx.id,
          stageName: ctx.stageName,
          output: ctx.outputData ?? {},
          aiSummary: ctx.aiSummary ?? '',
        };
      });
      dispatch({
        type: 'RESTORE',
        state: {
          sessionId: session.sessionId,
          mode: session.mode as WorkflowMode,
          currentStage: session.currentStage as StageName,
          stageOutputs,
          status: session.status as WorkflowStatus,
        },
      });
    } catch (err: unknown) {
      dispatch({
        type: 'SET_ERROR',
        error: err instanceof Error ? err.message : 'Failed to resume session',
      });
    } finally {
      dispatch({ type: 'SET_LOADING', loading: false });
    }
  }, []);

  const resetWorkflow = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  return (
    <WorkflowContext.Provider
      value={{
        sessionId: state.sessionId,
        mode: state.mode,
        currentStage: state.currentStage,
        stageOutputs: state.stageOutputs,
        status: state.status,
        isLoading: state.isLoading,
        error: state.error,
        startWorkflow,
        executeStage,
        resumeSession,
        resetWorkflow,
      }}
    >
      {children}
    </WorkflowContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────────────────────────────────

export function useWorkflow(): WorkflowContextValue {
  const ctx = useContext(WorkflowContext);
  if (!ctx) throw new Error('useWorkflow must be used within WorkflowProvider');
  return ctx;
}

'use client';

import { useState, useEffect, ReactNode } from 'react';
import { useWorkflow } from '@/contexts/WorkflowContext';
import { useApp } from '@/contexts/AppContext';

// ── Strategic stage definitions — tab mapping ─────────────────────────────────
// PRD lives only in Section 2 (Generate › PRD Generator, tab 10).
// Strategic workflow: Analysis → Recommendations → Roadmap → Spec → Handoff → Dev Tickets

interface StageDefinition {
  key: string;
  label: string;
  tab: number;
}

const STRATEGIC_STAGES: StageDefinition[] = [
  { key: 'analysis',        label: 'Analysis',        tab: 2  },
  { key: 'recommendations', label: 'Recommendations', tab: 3  },
  { key: 'roadmap',         label: 'Roadmap',         tab: 4  },
  { key: 'spec',            label: 'Spec',            tab: 5  },
  { key: 'handoff',         label: 'Handoff',         tab: 6  },
  { key: 'devtickets',      label: 'Dev Tickets',     tab: 14 },
];

// ── Completion derived from AppContext data ───────────────────────────────────

function isStageCompleted(
  key: string,
  appState: ReturnType<typeof useApp>['state']
): boolean {
  switch (key) {
    case 'analysis':        return !!appState.analysisResult;
    case 'recommendations': return appState.recommendations.length > 0;
    case 'roadmap':         return appState.roadmap.length > 0;
    case 'spec':            return !!appState.productSpec;
    case 'handoff':         return !!appState.handoffPrompt;
    case 'devtickets':      return !!(appState.handoffPrompt?.tasks?.length);
    default:                return false;
  }
}

// ── Stage dot ─────────────────────────────────────────────────────────────────

type DotState = 'completed' | 'current' | 'locked';

function StageDot({
  label,
  dotState,
  isLast,
  onClick,
}: {
  label: string;
  dotState: DotState;
  isLast: boolean;
  onClick: () => void;
}) {
  const dotCls =
    dotState === 'completed'
      ? 'bg-emerald-500 ring-2 ring-emerald-200 cursor-pointer'
      : dotState === 'current'
        ? 'bg-violet-600 ring-4 ring-violet-100'
        : 'bg-gray-200 cursor-pointer hover:bg-gray-300';

  const labelCls =
    dotState === 'completed'
      ? 'text-emerald-600 font-medium'
      : dotState === 'current'
        ? 'text-violet-700 font-semibold'
        : 'text-gray-400';

  const lineCls =
    dotState === 'completed' ? 'bg-emerald-300' : 'bg-gray-200';

  return (
    <div className="flex items-center flex-shrink-0">
      <div
        className="flex flex-col items-center gap-1.5"
        onClick={onClick}
        style={{ cursor: 'pointer' }}
        title={`Go to ${label}`}
      >
        <div className={`w-3 h-3 rounded-full transition-all duration-300 ${dotCls}`} />
        <span className={`text-xs whitespace-nowrap transition-colors ${labelCls}`}>{label}</span>
      </div>
      {!isLast && (
        <div
          className={`h-px flex-shrink-0 mx-1 mb-4 transition-colors duration-300 ${lineCls}`}
          style={{ width: 44 }}
        />
      )}
    </div>
  );
}

// ── Resume banner ─────────────────────────────────────────────────────────────

function ResumeBanner({ onResume }: { onResume: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-violet-100 bg-violet-50 px-4 py-3 mb-5">
      <div className="flex items-center gap-2 text-sm text-violet-700">
        <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        You have an incomplete workflow session.
      </div>
      <button
        onClick={onResume}
        className="ml-4 flex-shrink-0 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
      >
        Resume
      </button>
    </div>
  );
}

// ── WorkflowShell ─────────────────────────────────────────────────────────────

export function WorkflowShell({ children }: { children: ReactNode }) {
  const { sessionId, resumeSession } = useWorkflow();
  const { state: appState, dispatch } = useApp();
  const [savedSessionId, setSavedSessionId] = useState<string | null>(null);

  const activeTab = appState.activeTab;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem('wf_session_id');
    const status  = localStorage.getItem('wf_status');
    setSavedSessionId(stored && !sessionId && status === 'active' ? stored : null);
  }, [sessionId]);

  // Which stage index corresponds to the active tab
  const currentStageIdx = STRATEGIC_STAGES.findIndex((s) => s.tab === activeTab);
  const isOnWorkflowTab = currentStageIdx !== -1;

  function getDotState(idx: number): DotState {
    if (isStageCompleted(STRATEGIC_STAGES[idx].key, appState)) return 'completed';
    if (idx === currentStageIdx) return 'current';
    return 'locked';
  }

  function goToTab(tab: number) {
    dispatch({ type: 'SET_TAB', tab });
  }

  const isLastStage = currentStageIdx === STRATEGIC_STAGES.length - 1;
  const prevStage   = currentStageIdx > 0 ? STRATEGIC_STAGES[currentStageIdx - 1] : null;
  const nextStage   = isLastStage ? null : STRATEGIC_STAGES[currentStageIdx + 1];
  const allDone     = isLastStage && isStageCompleted('devtickets', appState);

  // Not on a strategic tab — render children transparently
  if (!isOnWorkflowTab) {
    return (
      <>
        {savedSessionId && (
          <ResumeBanner onResume={() => resumeSession(savedSessionId)} />
        )}
        {children}
      </>
    );
  }

  return (
    <div className="flex flex-col">

      {savedSessionId && (
        <ResumeBanner onResume={() => resumeSession(savedSessionId)} />
      )}

      {/* ── Progress bar ──────────────────────────────────────────────────── */}
      <div className="bg-white border border-gray-100 rounded-xl shadow-sm px-5 pt-4 pb-3 mb-6">
        <div className="flex items-center justify-between mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 border border-violet-100 px-3 py-1 text-xs font-medium text-violet-700">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            Strategic Workflow
          </span>
          <span className="text-xs text-gray-400">
            Step {currentStageIdx + 1} of {STRATEGIC_STAGES.length}
            {' · '}{STRATEGIC_STAGES[currentStageIdx].label}
          </span>
        </div>

        <div className="flex items-start overflow-x-auto pb-1">
          {STRATEGIC_STAGES.map((stage, idx) => (
            <StageDot
              key={stage.key}
              label={stage.label}
              dotState={getDotState(idx)}
              isLast={idx === STRATEGIC_STAGES.length - 1}
              onClick={() => goToTab(stage.tab)}
            />
          ))}
        </div>
      </div>

      {/* ── Stage content ─────────────────────────────────────────────────── */}
      {children}

      {/* ── Back / Continue CTA ───────────────────────────────────────────── */}
      {(prevStage || (nextStage && !allDone)) && (
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
          {/* Back */}
          {prevStage ? (
            <button
              onClick={() => goToTab(prevStage.tab)}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 hover:border-violet-300 hover:text-violet-700 transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              {prevStage.label}
            </button>
          ) : (
            <div />
          )}

          {/* Continue */}
          {nextStage && !allDone && (
            <button
              onClick={() => goToTab(nextStage.tab)}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-violet-700 active:bg-violet-800 transition-all"
            >
              Continue to {nextStage.label}
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* ── All done ──────────────────────────────────────────────────────── */}
      {allDone && (
        <div className="flex items-center justify-center gap-2 mt-6 px-4 py-3 rounded-xl border border-emerald-100 bg-emerald-50 text-sm font-medium text-emerald-700">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          Strategic workflow complete — ready to push to Jira!
        </div>
      )}

    </div>
  );
}

// ── WorkflowStarter ───────────────────────────────────────────────────────────

export function WorkflowStarter() {
  const { startWorkflow, isLoading } = useWorkflow();
  const { dispatch } = useApp();

  function startStrategic() {
    void startWorkflow('strategic');
    dispatch({ type: 'SET_TAB', tab: 2 });
  }

  function startQuick() {
    dispatch({ type: 'SET_TAB', tab: 10 });
  }

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-6 mb-6 shadow-sm">
      <h2 className="text-base font-semibold text-gray-800 mb-1">Start a workflow</h2>
      <p className="text-sm text-gray-500 mb-4">Choose how you want to work today.</p>

      <div className="flex flex-col sm:flex-row gap-3">
        {/* Strategic */}
        <button
          onClick={startStrategic}
          disabled={isLoading}
          className="flex-1 flex items-start gap-3 rounded-xl border-2 border-violet-200 bg-violet-50 px-4 py-4 text-left hover:border-violet-400 hover:bg-violet-100 transition-all disabled:opacity-50"
        >
          <span className="text-2xl mt-0.5">🔭</span>
          <div>
            <div className="text-sm font-semibold text-violet-800 mb-0.5">Strategic</div>
            <div className="text-xs text-violet-600 leading-relaxed">
              Analysis → RICE → Roadmap → Spec → Handoff → Dev Tickets → Jira
            </div>
          </div>
        </button>

        {/* Quick PRD */}
        <button
          onClick={startQuick}
          disabled={isLoading}
          className="flex-1 flex items-start gap-3 rounded-xl border-2 border-gray-200 bg-gray-50 px-4 py-4 text-left hover:border-gray-400 hover:bg-gray-100 transition-all disabled:opacity-50"
        >
          <span className="text-2xl mt-0.5">⚡</span>
          <div>
            <div className="text-sm font-semibold text-gray-800 mb-0.5">Quick PRD</div>
            <div className="text-xs text-gray-500 leading-relaxed">
              Enter requirement → Generate PRD → Push Dev Tickets
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}

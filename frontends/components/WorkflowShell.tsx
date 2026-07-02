'use client';

import { useState, useEffect, ReactNode, Fragment } from 'react';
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

// ── Stage stepper ─────────────────────────────────────────────────────────────

type DotState = 'completed' | 'current' | 'locked';

function WorkflowStepper({
  stages,
  getDotState,
  goToTab,
}: {
  stages: StageDefinition[];
  getDotState: (idx: number) => DotState;
  goToTab: (tab: number) => void;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', width: '100%' }}>
      {stages.map((stage, idx) => {
        const state = getDotState(idx);
        const prevCompleted = idx > 0 && getDotState(idx - 1) === 'completed';

        const nodeStyle: React.CSSProperties =
          state === 'completed'
            ? { background: 'var(--green)', color: '#fff', boxShadow: '0 0 0 3px rgba(5,150,105,0.15)' }
            : state === 'current'
              ? { background: 'var(--accent)', color: '#fff', boxShadow: '0 0 0 4px rgba(91,76,245,0.15)' }
              : { background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1.5px solid var(--border-default)' };

        const labelColor =
          state === 'current' ? 'var(--accent)' :
          state === 'completed' ? 'var(--green)' :
          'var(--text-muted)';

        return (
          <Fragment key={stage.key}>
            {/* Connector before this node (except first) */}
            {idx > 0 && (
              <div style={{
                flex: 1,
                height: 2,
                alignSelf: 'flex-start',
                marginTop: 13,
                background: prevCompleted ? 'var(--green)' : 'var(--border-default)',
                transition: 'background 0.35s ease',
                borderRadius: 1,
              }} />
            )}

            {/* Stage node */}
            <div
              onClick={() => goToTab(stage.tab)}
              title={`Go to ${stage.label}`}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                gap: 7, cursor: 'pointer', flexShrink: 0,
              }}
            >
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 11, fontWeight: 700,
                transition: 'all 0.25s',
                ...nodeStyle,
              }}>
                {state === 'completed' ? (
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                ) : (
                  <span>{idx + 1}</span>
                )}
              </div>
              <span style={{
                fontSize: 10.5,
                fontWeight: state === 'current' ? 700 : state === 'completed' ? 600 : 400,
                color: labelColor,
                whiteSpace: 'nowrap',
                transition: 'color 0.2s',
                letterSpacing: state === 'current' ? '-0.01em' : '0',
              }}>
                {stage.label}
              </span>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

// ── Resume banner ─────────────────────────────────────────────────────────────

function ResumeBanner({ onResume }: { onResume: () => void }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
      borderRadius: 'var(--radius-lg)', padding: '10px 16px', marginBottom: 20,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--accent)', fontWeight: 500 }}>
        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        You have an incomplete workflow session.
      </div>
      <button
        onClick={onResume}
        className="btn-primary"
        style={{ marginLeft: 16, flexShrink: 0, padding: '5px 14px', fontSize: 12 }}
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
    <div style={{ display: 'flex', flexDirection: 'column' }}>

      {savedSessionId && (
        <ResumeBanner onResume={() => resumeSession(savedSessionId)} />
      )}

      {/* ── Workflow tracker ──────────────────────────────────────────────── */}
      <div style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-xl)',
        padding: '16px 20px 20px',
        marginBottom: 28,
        boxShadow: 'var(--shadow-sm)',
      }}>
        <div style={{
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', marginBottom: 18,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 6, height: 6, borderRadius: '50%',
              background: 'var(--accent)',
              boxShadow: '0 0 0 3px var(--accent-dim)',
              animation: 'pulseAccent 2.4s ease-in-out infinite',
            }} />
            <span style={{
              fontSize: 11, fontWeight: 700, letterSpacing: '0.07em',
              textTransform: 'uppercase', color: 'var(--accent)',
            }}>
              Strategic Workflow
            </span>
          </div>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
            Step {currentStageIdx + 1} / {STRATEGIC_STAGES.length}
            <span style={{ margin: '0 6px', opacity: 0.4 }}>·</span>
            {STRATEGIC_STAGES[currentStageIdx].label}
          </span>
        </div>

        <WorkflowStepper
          stages={STRATEGIC_STAGES}
          getDotState={getDotState}
          goToTab={goToTab}
        />
      </div>

      {/* ── Stage content ─────────────────────────────────────────────────── */}
      {children}

      {/* ── Back / Continue CTA ───────────────────────────────────────────── */}
      {(prevStage || (nextStage && !allDone)) && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginTop: 24, paddingTop: 20,
          borderTop: '1px solid var(--border-subtle)',
        }}>
          {prevStage ? (
            <button className="btn-secondary" onClick={() => goToTab(prevStage.tab)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 19l-7-7 7-7" />
              </svg>
              {prevStage.label}
            </button>
          ) : (
            <div />
          )}

          {nextStage && !allDone && (
            <button className="btn-primary" onClick={() => goToTab(nextStage.tab)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              Continue to {nextStage.label}
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* ── All done ──────────────────────────────────────────────────────── */}
      {allDone && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          marginTop: 24, padding: '14px 20px',
          borderRadius: 'var(--radius-lg)',
          background: 'var(--green-dim)',
          border: '1px solid rgba(5,150,105,0.22)',
          fontSize: 13.5, fontWeight: 600, color: 'var(--green)',
        }}>
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 13l4 4L19 7" />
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
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-default)',
      borderRadius: 'var(--radius-xl)',
      padding: '20px 24px',
      marginBottom: 24,
      boxShadow: 'var(--shadow-sm)',
    }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4, letterSpacing: '-0.02em', fontFamily: 'var(--font-display)' }}>
        Start a workflow
      </h2>
      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 16 }}>
        Choose how you want to work today.
      </p>

      <div style={{ display: 'flex', gap: 12 }}>
        {/* Strategic */}
        <button
          onClick={startStrategic}
          disabled={isLoading}
          style={{
            flex: 1, display: 'flex', alignItems: 'flex-start', gap: 12,
            background: 'var(--accent-dim)', border: '1.5px solid var(--accent-border)',
            borderRadius: 'var(--radius-lg)', padding: '14px 16px',
            cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)',
            transition: 'all 0.15s', opacity: isLoading ? 0.5 : 1,
          }}
        >
          <span style={{ fontSize: 22, marginTop: 1, flexShrink: 0 }}>🔭</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', marginBottom: 3 }}>Strategic</div>
            <div style={{ fontSize: 12, color: 'var(--accent)', opacity: 0.7, lineHeight: 1.55 }}>
              Analysis → RICE → Roadmap → Spec → Handoff → Dev Tickets → Jira
            </div>
          </div>
        </button>

        {/* Quick PRD */}
        <button
          onClick={startQuick}
          disabled={isLoading}
          style={{
            flex: 1, display: 'flex', alignItems: 'flex-start', gap: 12,
            background: 'var(--bg-raised)', border: '1.5px solid var(--border-default)',
            borderRadius: 'var(--radius-lg)', padding: '14px 16px',
            cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)',
            transition: 'all 0.15s', opacity: isLoading ? 0.5 : 1,
          }}
        >
          <span style={{ fontSize: 22, marginTop: 1, flexShrink: 0 }}>⚡</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>Quick PRD</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Enter requirement → Generate PRD → Push Dev Tickets
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}

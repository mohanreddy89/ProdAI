'use client';

import { useApp } from '@/contexts/AppContext';

export default function WorkflowStepper() {
  const { state, dispatch } = useApp();

  const hasInput    = state.feedbackItems.length > 0 || state.jiraTickets.length > 0;
  const hasAnalysis = !!state.analysisResult;
  const hasRecs     = state.recommendations.length > 0;

  if (!hasInput && !hasAnalysis) return null;

  const STEPS = [
    { label: 'Input',           tab: 0, enabled: true,        done: hasInput    },
    { label: 'Analysis',        tab: 2, enabled: hasAnalysis,  done: hasAnalysis },
    { label: 'Recommendations', tab: 3, enabled: hasRecs,      done: hasRecs     },
  ];

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 2,
      marginBottom: 24, userSelect: 'none',
    }}>
      {STEPS.map((step, i) => {
        const isActive = state.activeTab === step.tab;

        return (
          <div key={step.label} style={{ display: 'flex', alignItems: 'center' }}>
            <button
              disabled={!step.enabled}
              onClick={() => step.enabled && dispatch({ type: 'SET_TAB', tab: step.tab })}
              title={!step.enabled ? 'Complete the previous step first' : undefined}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: '5px 14px', borderRadius: 20,
                border: isActive ? 'none' : `1px solid ${step.done ? 'var(--accent-border)' : 'var(--border-default)'}`,
                background: isActive ? 'var(--accent)' : step.done ? 'var(--accent-dim)' : 'transparent',
                color: isActive ? '#fff' : step.done ? 'var(--accent)' : 'var(--text-muted)',
                fontSize: 12.5, fontWeight: isActive ? 700 : 500,
                cursor: step.enabled ? 'pointer' : 'not-allowed',
                opacity: step.enabled ? 1 : 0.38,
                fontFamily: 'var(--font-body)',
                transition: 'all 0.13s',
              }}
            >
              {step.done && !isActive && (
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              )}
              {isActive && (
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'rgba(255,255,255,0.9)', display: 'inline-block' }} />
              )}
              {step.label}
            </button>

            {i < STEPS.length - 1 && (
              <div style={{
                width: 28, height: 1.5, margin: '0 3px',
                background: step.done ? 'var(--accent-border)' : 'var(--border-subtle)',
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

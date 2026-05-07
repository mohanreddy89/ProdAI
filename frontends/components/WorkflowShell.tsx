'use client';

import React, { useState, useEffect, ReactNode } from 'react';
import { useWorkflow, WorkflowMode, StageName } from '@/contexts/WorkflowContext';
import { useApp } from '@/contexts/AppContext';
import { UpgradeModal } from './UpgradeModal';

// ── Stage definitions ──────────────────────────────────────────────────────────

interface StageDefinition {
  key: StageName;
  label: string;
}

const STRATEGIC_STAGE_DEFS: StageDefinition[] = [
  { key: 'analysis',        label: 'Analysis' },
  { key: 'recommendations', label: 'Recommendations' },
  { key: 'roadmap',         label: 'Roadmap' },
  { key: 'spec',            label: 'Spec' },
  { key: 'prd',             label: 'PRD' },
  { key: 'handoff',         label: 'Handoff' },
  { key: 'jira',            label: 'Jira' },
  { key: 'outcomes',        label: 'Outcomes' },
];

const QUICK_STAGE_DEFS: StageDefinition[] = [
  { key: 'prd',  label: 'Requirements' },
  { key: 'jira', label: 'PRD' },
  // Note: the third quick step (Jira push) reuses the same key as strategic
];

// ── Upgrade gate config ────────────────────────────────────────────────────────

/** Returns the Pro-gated stage key for a given mode. Advancing TO this key requires Pro. */
function gatedStageFor(mode: WorkflowMode): StageName {
  return mode === 'strategic' ? 'roadmap' : 'prd';
}

function gateFeatureName(mode: WorkflowMode): string {
  return mode === 'strategic' ? 'Roadmap generation' : 'PRD generation';
}

// ── Stage progress bar ─────────────────────────────────────────────────────────

type StageState = 'completed' | 'current' | 'locked';

function StageIndicator({
  label,
  state,
  isLast,
}: {
  label: string;
  state: StageState;
  isLast: boolean;
}) {
  const dotClass =
    state === 'completed'
      ? 'bg-emerald-500 ring-2 ring-emerald-200'
      : state === 'current'
        ? 'bg-violet-600 ring-4 ring-violet-100'
        : 'bg-gray-200';

  const labelClass =
    state === 'completed'
      ? 'text-emerald-600 font-medium'
      : state === 'current'
        ? 'text-violet-700 font-semibold'
        : 'text-gray-400';

  return (
    <div className="flex items-center">
      <div className="flex flex-col items-center gap-1.5">
        <div className={`w-3 h-3 rounded-full transition-all duration-300 ${dotClass}`} />
        <span className={`text-xs whitespace-nowrap ${labelClass}`}>{label}</span>
      </div>
      {!isLast && (
        <div
          className={`h-px w-8 sm:w-12 lg:w-16 mx-1 mb-4 transition-colors duration-300 ${
            state === 'completed' ? 'bg-emerald-400' : 'bg-gray-200'
          }`}
        />
      )}
    </div>
  );
}

// ── Resume banner ──────────────────────────────────────────────────────────────

function ResumeBanner({ onResume }: { onResume: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-violet-100 bg-violet-50 px-4 py-3 mb-4">
      <div className="flex items-center gap-2 text-sm text-violet-700">
        <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>You have an incomplete workflow session.</span>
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

// ── WorkflowShell ──────────────────────────────────────────────────────────────

interface WorkflowShellProps {
  children: ReactNode;
}

export function WorkflowShell({ children }: WorkflowShellProps) {
  const {
    sessionId,
    mode,
    currentStage,
    status,
    isLoading,
    startWorkflow,
    resumeSession,
  } = useWorkflow();

  const { state: appState } = useApp();

  const [showUpgrade, setShowUpgrade] = useState(false);
  const [savedSessionId, setSavedSessionId] = useState<string | null>(null);

  // Check localStorage for a stale session to show the resume banner.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem('wf_session_id');
    if (stored && !sessionId) setSavedSessionId(stored);
    else setSavedSessionId(null);
  }, [sessionId]);

  // If no active session, render children directly (non-workflow mode).
  if (!sessionId || !mode) {
    return (
      <div className="flex flex-col h-full">
        {savedSessionId && (
          <ResumeBanner onResume={() => resumeSession(savedSessionId)} />
        )}
        {children}
      </div>
    );
  }

  const stageDefs =
    mode === 'strategic' ? STRATEGIC_STAGE_DEFS : QUICK_STAGE_DEFS;

  const currentIdx = stageDefs.findIndex((s) => s.key === currentStage);

  function getStageState(idx: number): StageState {
    if (idx < currentIdx) return 'completed';
    if (idx === currentIdx) return 'current';
    return 'locked';
  }

  const isLastStage = currentIdx === stageDefs.length - 1;
  const nextStageDef = isLastStage ? null : stageDefs[currentIdx + 1];

  function handleContinue() {
    if (!nextStageDef) return;

    const isPro = appState.user?.plan === 'pro';
    const gated = gatedStageFor(mode!);

    // Block gate stage for free users
    if (!isPro && nextStageDef.key === gated) {
      setShowUpgrade(true);
      return;
    }

    // For quick mode the gate is on PRD itself (current = 'prd' input stage)
    if (!isPro && mode === 'quick' && currentStage === 'prd') {
      setShowUpgrade(true);
      return;
    }

    // Navigation only — the actual AI call is triggered by the user inside the stage component.
    // WorkflowContext.executeStage() is called from the stage form's submit handler.
    // Here we just scroll to the top so the user sees the next stage indicator.
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="flex flex-col h-full">
      {/* ── Progress bar ───────────────────────────────────────────────────── */}
      <div className="flex flex-col border-b border-gray-100 bg-white px-4 pt-4 pb-3 mb-4 rounded-xl shadow-sm">
        {/* Mode badge */}
        <div className="flex items-center justify-between mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 border border-violet-100">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            {mode === 'strategic' ? 'Strategic Workflow' : 'Quick Execution Workflow'}
          </span>

          {status === 'active' && (
            <span className="text-xs text-gray-400">
              Step {Math.max(currentIdx + 1, 1)} of {stageDefs.length}
            </span>
          )}
        </div>

        {/* Stage dots */}
        <div className="flex items-start overflow-x-auto pb-1 scrollbar-hide">
          {stageDefs.map((stage, idx) => (
            <StageIndicator
              key={stage.key}
              label={stage.label}
              state={getStageState(idx)}
              isLast={idx === stageDefs.length - 1}
            />
          ))}
        </div>
      </div>

      {/* ── Stage content (existing components) ───────────────────────────── */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {children}
      </div>

      {/* ── Continue CTA ───────────────────────────────────────────────────── */}
      {status === 'active' && !isLastStage && (
        <div className="flex justify-end px-4 py-3 border-t border-gray-100 bg-white">
          <button
            onClick={handleContinue}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Processing…
              </>
            ) : (
              <>
                Continue to {nextStageDef?.label}
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </>
            )}
          </button>
        </div>
      )}

      {/* ── Completed state ────────────────────────────────────────────────── */}
      {status === 'completed' && (
        <div className="flex items-center justify-center gap-2 px-4 py-3 border-t border-emerald-100 bg-emerald-50 text-sm text-emerald-700 font-medium">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          Workflow complete
        </div>
      )}

      {/* ── Upgrade modal ──────────────────────────────────────────────────── */}
      <UpgradeModal
        isOpen={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        featureName={nextStageDef ? gateFeatureName(mode) : undefined}
      />
    </div>
  );
}

// ── Workflow mode selector ─────────────────────────────────────────────────────
// Drop this component anywhere to let the user choose and start a workflow.

export function WorkflowStarter() {
  const { startWorkflow, isLoading } = useWorkflow();

  function start(mode: WorkflowMode) {
    startWorkflow(mode);
  }

  return (
    <div className="flex flex-col items-center gap-4 py-8 px-4">
      <h2 className="text-lg font-semibold text-gray-800">Start a new workflow</h2>
      <p className="text-sm text-gray-500 text-center max-w-sm">
        Choose how you want to work today.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
        <button
          onClick={() => start('strategic')}
          disabled={isLoading}
          className="flex-1 flex flex-col items-center gap-1.5 rounded-xl border-2 border-violet-200 bg-violet-50 px-4 py-5 text-left hover:border-violet-400 hover:bg-violet-100 transition-all disabled:opacity-50"
        >
          <span className="text-2xl">🔭</span>
          <span className="text-sm font-semibold text-violet-800">Strategic</span>
          <span className="text-xs text-violet-600 text-center">Feedback → Roadmap → Jira</span>
        </button>
        <button
          onClick={() => start('quick')}
          disabled={isLoading}
          className="flex-1 flex flex-col items-center gap-1.5 rounded-xl border-2 border-gray-200 bg-gray-50 px-4 py-5 text-left hover:border-gray-400 hover:bg-gray-100 transition-all disabled:opacity-50"
        >
          <span className="text-2xl">⚡</span>
          <span className="text-sm font-semibold text-gray-800">Quick</span>
          <span className="text-xs text-gray-500 text-center">Requirements → PRD → Jira</span>
        </button>
      </div>
    </div>
  );
}

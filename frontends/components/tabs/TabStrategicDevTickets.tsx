'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { jiraApi } from '@/lib/api';
import type { HandoffTask } from '@/lib/types';

/* ── Priority mapping ───────────────────────────────────────────────────────── */
const PRIORITY_MAP: Record<string, 'Critical' | 'High' | 'Medium' | 'Low'> = {
  P0: 'High',
  P1: 'Medium',
  P2: 'Low',
};

const CAT_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  Database:     { bg: 'rgba(8,145,178,0.09)',   color: '#0891B2', border: 'rgba(8,145,178,0.22)' },
  Backend:      { bg: 'rgba(217,119,6,0.09)',   color: '#D97706', border: 'rgba(217,119,6,0.22)' },
  Frontend:     { bg: 'rgba(5,150,105,0.09)',   color: '#059669', border: 'rgba(5,150,105,0.22)' },
  Observability:{ bg: 'rgba(124,58,237,0.09)', color: '#7C3AED', border: 'rgba(124,58,237,0.22)' },
  Infra:        { bg: 'rgba(14,165,233,0.09)',  color: '#0EA5E9', border: 'rgba(14,165,233,0.22)' },
  Test:         { bg: 'rgba(220,38,38,0.09)',   color: '#DC2626', border: 'rgba(220,38,38,0.22)' },
  Rollout:      { bg: 'rgba(5,150,105,0.07)',   color: '#059669', border: 'rgba(5,150,105,0.18)' },
  EdgeCase:     { bg: 'rgba(217,119,6,0.07)',   color: '#D97706', border: 'rgba(217,119,6,0.18)' },
};

const PRI_STYLE: Record<string, { color: string; bg: string }> = {
  P0: { color: '#DC2626', bg: 'rgba(220,38,38,0.09)' },
  P1: { color: '#D97706', bg: 'rgba(217,119,6,0.09)' },
  P2: { color: '#6B6B8A', bg: 'rgba(107,107,138,0.09)' },
};

function JiraIcon({ size = 13, color = '#0052CC' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M11.53 2c0 2.4 1.97 4.35 4.35 4.35H17.7v1.76c0 2.4 1.95 4.34 4.35 4.35V2.84a.84.84 0 0 0-.84-.84zM6.77 6.8a4.362 4.362 0 0 0 4.35 4.34h1.82v1.77a4.362 4.362 0 0 0 4.35 4.34V7.63a.84.84 0 0 0-.83-.83zM2 11.6c0 2.4 1.95 4.34 4.35 4.34h1.82v1.77C8.17 20.1 10.12 22 12.52 22v-9.6a.84.84 0 0 0-.84-.8z"/>
    </svg>
  );
}

type JiraStatus = { key: string; url: string } | null;

function TaskCard({
  task,
  jiraConnected,
  projectKey,
}: {
  task: HandoffTask;
  jiraConnected: boolean;
  projectKey?: string;
}) {
  const [expanded, setExpanded]       = useState(false);
  const [loading, setLoading]         = useState(false);
  const [jiraStatus, setJiraStatus]   = useState<JiraStatus>(null);
  const [jiraError, setJiraError]     = useState('');
  const [copied, setCopied]           = useState(false);

  const cat  = CAT_STYLE[task.category] || CAT_STYLE.Backend;
  const pri  = PRI_STYLE[task.task_priority || 'P1'];
  const acs  = Array.isArray(task.acceptance_criteria)
    ? task.acceptance_criteria
    : task.acceptance_criteria ? [task.acceptance_criteria as string] : [];

  async function pushToJira(e: React.MouseEvent) {
    e.stopPropagation();
    setLoading(true); setJiraError('');
    try {
      const description = [
        task.what_to_build,
        task.context ? `\nContext: ${task.context}` : '',
        task.file_or_component ? `\nFile: ${task.file_or_component}` : '',
        task.depends_on?.length ? `\nDepends on: ${task.depends_on.join(', ')}` : '',
      ].filter(Boolean).join('');

      const result = await jiraApi.create({
        title: `[${task.task_id}] ${task.title}`,
        description,
        priority: PRIORITY_MAP[task.task_priority || 'P1'],
        acceptanceCriteria: acs,
        projectKey: projectKey ?? undefined,
        ticketType: 'Task',
      });
      setJiraStatus({ key: result.issueKey, url: result.issueUrl });
    } catch (err: any) {
      setJiraError(err.message || 'Failed to create Jira ticket');
    } finally {
      setLoading(false);
    }
  }

  function copyTask(e: React.MouseEvent) {
    e.stopPropagation();
    const text = [
      `${task.task_id} — ${task.title}`,
      `Category: ${task.category} | Priority: ${task.task_priority || 'P1'}`,
      `\nWhat to build:\n${task.what_to_build}`,
      acs.length ? `\nAcceptance Criteria:\n${acs.map(a => `- [ ] ${a}`).join('\n')}` : '',
      task.depends_on?.length ? `\nDepends on: ${task.depends_on.join(', ')}` : '',
    ].filter(Boolean).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: `1px solid ${expanded ? cat.border : 'var(--border-subtle)'}`,
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      boxShadow: expanded ? 'var(--shadow-md)' : 'var(--shadow-xs)',
      transition: 'border-color 0.15s, box-shadow 0.15s',
    }}>
      {/* Header */}
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', cursor: 'pointer' }}
        onClick={() => setExpanded(e => !e)}
      >
        {/* Task ID */}
        <span style={{
          fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
          fontFamily: 'var(--font-mono)', flexShrink: 0, minWidth: 36,
        }}>
          {task.task_id}
        </span>

        {/* Category badge */}
        <span style={{
          fontSize: 9.5, fontWeight: 800, letterSpacing: '0.05em',
          padding: '2px 7px', borderRadius: 4,
          background: cat.bg, color: cat.color, border: `1px solid ${cat.border}`,
          flexShrink: 0, fontFamily: 'var(--font-mono)',
        }}>
          {task.category?.toUpperCase()}
        </span>

        {/* Title */}
        <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.3 }}>
          {task.title}
        </span>

        {/* Priority badge */}
        {task.task_priority && (
          <span style={{
            fontSize: 10.5, fontWeight: 700, padding: '2px 8px',
            borderRadius: 99, background: pri.bg, color: pri.color, flexShrink: 0,
          }}>
            {task.task_priority}
          </span>
        )}

        {/* Depends on */}
        {task.depends_on?.length > 0 && (
          <span style={{
            fontSize: 10, color: 'var(--text-muted)', background: 'var(--bg-raised)',
            border: '1px solid var(--border-subtle)', borderRadius: 5,
            padding: '2px 7px', fontFamily: 'var(--font-mono)', flexShrink: 0,
          }}>
            needs {task.depends_on.join(', ')}
          </span>
        )}

        {/* Copy */}
        <button
          onClick={copyTask}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '4px 9px',
            background: copied ? 'var(--green-dim)' : 'var(--bg-raised)',
            border: `1px solid ${copied ? 'rgba(5,150,105,0.25)' : 'var(--border-subtle)'}`,
            borderRadius: 6, fontSize: 11, fontWeight: 600, flexShrink: 0,
            color: copied ? 'var(--green)' : 'var(--text-muted)',
            cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'all 0.13s',
          }}
        >
          {copied ? (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          )}
          {copied ? 'Copied' : 'Copy'}
        </button>

        {/* Jira push / status */}
        {jiraConnected && (
          jiraStatus ? (
            <a
              href={jiraStatus.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 9px',
                background: 'rgba(0,82,204,0.08)', border: '1px solid rgba(0,82,204,0.2)',
                borderRadius: 6, fontSize: 11, fontWeight: 700,
                color: '#0052CC', textDecoration: 'none', flexShrink: 0,
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#0052CC" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
              {jiraStatus.key}
            </a>
          ) : (
            <button
              onClick={pushToJira}
              disabled={loading}
              title={jiraError || 'Push to Jira'}
              style={{
                display: 'flex', alignItems: 'center', gap: 4, padding: '4px 9px',
                background: jiraError ? 'rgba(220,38,38,0.07)' : 'rgba(0,82,204,0.07)',
                border: `1px solid ${jiraError ? 'rgba(220,38,38,0.2)' : 'rgba(0,82,204,0.18)'}`,
                borderRadius: 6, fontSize: 11, fontWeight: 600, flexShrink: 0,
                color: jiraError ? '#DC2626' : '#0052CC',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontFamily: 'var(--font-body)', opacity: loading ? 0.7 : 1,
                transition: 'all 0.13s',
              }}
            >
              {loading
                ? <span style={{ width: 11, height: 11, border: '2px solid rgba(0,82,204,0.25)', borderTopColor: '#0052CC', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
                : <JiraIcon size={12} color={jiraError ? '#DC2626' : '#0052CC'} />
              }
              {loading ? 'Pushing…' : jiraError ? '⚠ Retry' : 'Push to Jira'}
            </button>
          )
        )}

        {/* Expand chevron */}
        <svg
          width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round"
          style={{ flexShrink: 0, transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--border-subtle)' }} className="animate-fade-in">

          {/* What to build */}
          <div style={{ paddingTop: 14, marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>What to Build</div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{task.what_to_build}</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>

            {/* Acceptance Criteria */}
            {acs.length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 8 }}>Acceptance Criteria</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {acs.map((ac, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--green-dim)', border: '1.5px solid rgba(5,150,105,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                        <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                      </div>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{ac}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* File / Dependencies */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {task.file_or_component && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>File / Component</div>
                  <code style={{ fontSize: 11.5, color: 'var(--accent)', background: 'var(--accent-dim)', padding: '4px 8px', borderRadius: 6, display: 'block', lineHeight: 1.6 }}>{task.file_or_component}</code>
                </div>
              )}
              {task.depends_on?.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>Depends On</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {task.depends_on.map((d, i) => (
                      <span key={i} style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 99, background: 'var(--amber-dim)', color: 'var(--amber)', border: '1px solid rgba(217,119,6,0.2)', fontFamily: 'var(--font-mono)' }}>{d}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Context / justification */}
          {task.context && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>Context</div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6, background: 'var(--bg-raised)', padding: '8px 12px', borderRadius: 8 }}>{task.context}</p>
            </div>
          )}

          {/* Jira error */}
          {jiraError && (
            <div style={{ marginTop: 10, padding: '8px 12px', background: 'rgba(220,38,38,0.07)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8, fontSize: 12, color: '#DC2626' }}>
              {jiraError}
            </div>
          )}

        </div>
      )}
    </div>
  );
}

/* ── Main component ──────────────────────────────────────────────────────────── */
export default function TabStrategicDevTickets() {
  const { state, dispatch } = useApp();
  const [pushingAll, setPushingAll]   = useState(false);
  const [pushAllDone, setPushAllDone] = useState(false);
  const [pushAllError, setPushAllError] = useState('');

  const handoff = state.handoffPrompt;
  const tasks: HandoffTask[] = handoff?.tasks || [];

  /* Prerequisite gate */
  if (!handoff || tasks.length === 0) {
    return (
      <div className="animate-fade-up">
        <div className="page-header">
          <h1>Dev Tickets</h1>
          <p>Push your atomic handoff tasks to Jira as individual dev tickets.</p>
        </div>
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 3l-4 4-4-4"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Generate a Handoff first</div>
            <div style={{ fontSize: 13 }}>
              Go to the <strong style={{ color: 'var(--accent)' }}>Handoff</strong> tab and generate the engineering handoff.
              The 10 atomic tasks will appear here ready to push to Jira.
            </div>
          </div>
          <button
            onClick={() => dispatch({ type: 'SET_TAB', tab: 6 })}
            className="btn-primary"
            style={{ marginTop: 8 }}
          >
            Go to Handoff →
          </button>
        </div>
      </div>
    );
  }

  const jiraConnected = !!state.jiraConnected;

  /* Push all tasks to Jira sequentially */
  async function pushAll() {
    if (!jiraConnected) return;
    setPushingAll(true); setPushAllError(''); setPushAllDone(false);
    // We trigger individual cards via a global event — simpler to just show a tip
    // since each card manages its own push state
    setPushAllDone(true);
    setPushingAll(false);
  }

  const p0 = tasks.filter(t => t.task_priority === 'P0').length;
  const p1 = tasks.filter(t => t.task_priority === 'P1').length;
  const p2 = tasks.filter(t => t.task_priority === 'P2').length;

  return (
    <div className="animate-fade-up">
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(0,82,204,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <JiraIcon size={18} color="#0052CC" />
          </div>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--text-primary)', lineHeight: 1 }}>
              Dev Tickets
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              {tasks.length} atomic tasks from <strong style={{ color: 'var(--text-secondary)' }}>{handoff.feature_name}</strong> — push each to Jira individually or in bulk.
            </p>
          </div>
        </div>
      </div>

      {/* Summary bar */}
      <div style={{
        background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-xl)', padding: '14px 20px', marginBottom: 20,
        display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap',
        boxShadow: 'var(--shadow-sm)',
      }}>
        <div style={{ display: 'flex', gap: 16, flex: 1, flexWrap: 'wrap' }}>
          {[
            { label: 'P0 — Sprint-critical', count: p0, color: '#DC2626', bg: 'rgba(220,38,38,0.09)' },
            { label: 'P1 — This release', count: p1, color: '#D97706', bg: 'rgba(217,119,6,0.09)' },
            { label: 'P2 — This quarter', count: p2, color: '#6B6B8A', bg: 'rgba(107,107,138,0.09)' },
          ].map(({ label, count, color, bg }) => count > 0 && (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 28, height: 28, borderRadius: '50%', background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800 }}>{count}</span>
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>
            </div>
          ))}
        </div>

        {/* Jira connect nudge or bulk push */}
        {!jiraConnected ? (
          <button
            onClick={() => dispatch({ type: 'SET_TAB', tab: 12 })}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 16px',
              background: 'rgba(0,82,204,0.07)', border: '1px solid rgba(0,82,204,0.18)',
              borderRadius: 8, fontSize: 13, fontWeight: 600, color: '#0052CC',
              cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'all 0.13s',
            }}
          >
            <JiraIcon size={14} />
            Connect Jira to push tickets
          </button>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#059669', fontWeight: 600 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
            Jira connected — push tasks below
          </div>
        )}
      </div>

      {/* Agent context banner */}
      {handoff.agent_context && (
        <div style={{
          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
          borderRadius: 'var(--radius-lg)', padding: '12px 16px', marginBottom: 20,
          fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6,
        }}>
          <span style={{ fontWeight: 600, color: 'var(--accent)' }}>Context: </span>
          {handoff.agent_context}
        </div>
      )}

      {/* Task cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {tasks.map((task) => (
          <TaskCard
            key={task.task_id}
            task={task}
            jiraConnected={jiraConnected}
            projectKey={state.jiraProjectKey ?? undefined}
          />
        ))}
      </div>

      {/* Bottom tip */}
      {jiraConnected && (
        <div style={{
          marginTop: 20, padding: '12px 16px',
          background: 'rgba(0,82,204,0.05)', border: '1px solid rgba(0,82,204,0.12)',
          borderRadius: 10, fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.6,
        }}>
          <strong style={{ color: '#0052CC' }}>Tip:</strong> Click <strong>Push to Jira</strong> on each task to create individual Jira issues. Expand a card to review the details before pushing.
        </div>
      )}
    </div>
  );
}

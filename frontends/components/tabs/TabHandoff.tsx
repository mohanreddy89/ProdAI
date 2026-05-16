'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { aiApi } from '@/lib/api';
import PlanGate from '@/components/PlanGate';
import { feedbackContextStr, buildHandoffPrompt, extractJson } from '@/lib/prompts';
import type { HandoffTask, HandoffDeploymentNotes, HandoffRollbackStrategy } from '@/lib/types';

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function handoffToMarkdown(handoff: any): string {
  const lines: string[] = [
    `# Coding Agent Handoff: ${handoff.feature_name}`,
    `\n## Context\n${handoff.agent_context}`,
    `\n## Tasks (${handoff.tasks?.length || 0} atomic changes)\n`,
  ];
  (handoff.tasks || []).forEach((task: HandoffTask) => {
    lines.push(
      `---`,
      `### ${task.task_id} — ${task.title}`,
      `**Category:** ${task.category}  `,
      `**File/Component:** \`${task.file_or_component}\``,
      `\n**Context:** ${task.context}`,
      `\n**What to build:**\n${task.what_to_build}`,
      `\n**Customer justification:**\n> ${task.customer_justification}`,
    );
    if (task.acceptance_criteria?.length) {
      lines.push('\n**Acceptance Criteria:**');
      task.acceptance_criteria.forEach((ac) => lines.push(`- [ ] ${ac}`));
    }
    if (task.depends_on?.length) lines.push(`\n**Depends on:** ${task.depends_on.join(', ')}`);
    lines.push('');
  });
  lines.push(`\n---\n## Final End-to-End Check\n${handoff.final_check || ''}`);
  return lines.join('\n');
}

const CAT_COLORS: Record<string, { bg: string; color: string }> = {
  Database:     { bg: 'rgba(0,212,255,0.1)', color: 'var(--accent)' },
  Backend:      { bg: 'rgba(245,166,35,0.1)', color: 'var(--amber)' },
  Frontend:     { bg: 'rgba(0,229,160,0.1)', color: 'var(--green)' },
  Test:         { bg: 'rgba(255,71,87,0.1)', color: 'var(--red)' },
  Observability:{ bg: 'rgba(124,58,237,0.1)', color: '#7C3AED' },
  Infra:        { bg: 'rgba(8,145,178,0.1)', color: 'var(--cyan)' },
  Rollout:      { bg: 'rgba(0,229,160,0.08)', color: 'var(--green)' },
  EdgeCase:     { bg: 'rgba(245,166,35,0.08)', color: 'var(--amber)' },
};

const PRIORITY_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  P0: { label: 'P0', color: '#fff', bg: 'var(--red)' },
  P1: { label: 'P1', color: 'var(--amber)', bg: 'rgba(245,166,35,0.15)' },
  P2: { label: 'P2', color: 'var(--text-muted)', bg: 'var(--bg-elevated)' },
};

export default function TabHandoff() {
  const { state, dispatch } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!state.productSpec) {
    return (
      <div className="animate-fade-up">
        <div className="page-header"><h1>Coding Agent Handoff</h1></div>
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Generate a spec first</div>
            <div style={{ fontSize: 13 }}>Go to the <strong style={{ color: 'var(--accent)' }}>Spec</strong> tab and generate a product spec.</div>
          </div>
        </div>
      </div>
    );
  }

  async function generateHandoff() {
    setError(''); setLoading(true);
    try {
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const { system, user } = buildHandoffPrompt(state.productSpec!, ctx);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }],
        0.0
      );
      const handoff = extractJson(content);
      dispatch({ type: 'SET_HANDOFF', handoff });
    } catch (e: any) {
      const msg = e.message || 'Handoff generation failed';
      setError(msg.includes('fetch') ? 'Cannot reach the backend server. Make sure it is running on port 3001.' : msg);
    } finally {
      setLoading(false);
    }
  }

  async function copyToClipboard(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const handoff = state.handoffPrompt;

  return (
    <PlanGate feature="Handoff Documents">
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>Coding Agent Handoff</h1>
        <p>Convert your spec into atomic tasks ready to paste into Cursor or Claude Code.</p>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 12,
          background: 'var(--bg-raised)', borderRadius: 10, padding: '12px 14px', marginBottom: 16,
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.8" style={{ flexShrink: 0, marginTop: 2 }}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>{state.productSpec.feature_name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', marginTop: 2 }}>{state.productSpec.one_liner}</div>
          </div>
        </div>
        {error && (
          <div style={{
            background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.3)', color: 'var(--red)',
            fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 14,
          }}>{error}</div>
        )}
        <button className="btn-primary" onClick={generateHandoff} disabled={loading}
          style={{ width: '100%', justifyContent: 'center', flexDirection: 'column', gap: 2, padding: loading ? '10px 16px' : undefined }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {loading && <span className="spinner" />}
            {loading ? 'Generating atomic engineering tasks…' : 'Generate Handoff Prompt'}
          </span>
          {loading && <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~20 seconds</span>}
        </button>
      </div>

      {handoff && (
        <div className="animate-fade-up">
          <div className="summary-card" style={{ marginBottom: 20 }}>{handoff.agent_context}</div>

          {/* Deployment notes */}
          {handoff.deployment_notes && (
            <div className="card" style={{ marginBottom: 20, borderLeft: '3px solid var(--green)' }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{ color: 'var(--green)' }}>🚀</span> Deployment Notes
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {handoff.deployment_notes.feature_flag && (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', width: 100, flexShrink: 0 }}>Feature flag</span>
                    <code style={{ fontSize: 12, color: 'var(--accent)', background: 'var(--accent-dim)', padding: '2px 8px', borderRadius: 5, border: '1px solid var(--accent-border)' }}>
                      {handoff.deployment_notes.feature_flag}
                    </code>
                  </div>
                )}
                {handoff.deployment_notes.zero_downtime !== undefined && (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', width: 100, flexShrink: 0 }}>Zero downtime</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: handoff.deployment_notes.zero_downtime ? 'var(--green)' : 'var(--amber)' }}>
                      {handoff.deployment_notes.zero_downtime ? '✓ Yes' : '⚠ Requires maintenance window'}
                    </span>
                  </div>
                )}
                {(handoff.deployment_notes.migration_steps ?? []).length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>Migration steps</div>
                    <ol style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {(handoff.deployment_notes.migration_steps ?? []).map((step: string, i: number) => (
                        <li key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}
                {(handoff.deployment_notes.pre_deploy_checks ?? []).length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>Pre-deploy checks</div>
                    <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {(handoff.deployment_notes.pre_deploy_checks ?? []).map((check: string, i: number) => (
                        <li key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{check}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Rollback strategy */}
          {handoff.rollback_strategy && (
            <div className="card" style={{ marginBottom: 20, borderLeft: '3px solid var(--red)' }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{ color: 'var(--red)' }}>⏪</span> Rollback Strategy
              </div>
              {handoff.rollback_strategy.trigger_condition && (
                <div style={{ fontSize: 12.5, color: 'var(--red)', background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.25)', borderRadius: 7, padding: '8px 12px', marginBottom: 10 }}>
                  <strong>Trigger:</strong> {handoff.rollback_strategy.trigger_condition}
                </div>
              )}
              {(handoff.rollback_strategy.steps ?? []).length > 0 && (
                <ol style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {(handoff.rollback_strategy.steps ?? []).map((step: string, i: number) => (
                    <li key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{step}</li>
                  ))}
                </ol>
              )}
              {handoff.rollback_strategy.data_impact && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8, fontStyle: 'italic' }}>
                  Data impact: {handoff.rollback_strategy.data_impact}
                </div>
              )}
            </div>
          )}


          {/* Inferred tasks warning — tasks with no FR/US ancestor need human confirmation */}
          {(handoff.inferred_tasks_requiring_confirmation ?? []).length > 0 && (
            <div style={{
              background: 'rgba(245,166,35,0.08)',
              border: '1px solid rgba(245,166,35,0.35)',
              borderRadius: 10,
              padding: '12px 16px',
              marginBottom: 16,
              fontSize: 12.5,
              color: 'var(--amber)',
            }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>⚠ Inferred tasks require human confirmation before sprint inclusion</div>
              <div style={{ color: 'var(--text-muted)', marginBottom: 6, fontSize: 12 }}>
                The following tasks were added by the AI but have no direct FR or user story ancestor in the PRD. A PM or tech lead must approve them before they enter the sprint.
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(handoff.inferred_tasks_requiring_confirmation ?? []).map((tid: string) => (
                  <code key={tid} style={{
                    fontFamily: 'var(--font-mono)', fontSize: 11,
                    background: 'rgba(245,166,35,0.15)', padding: '2px 8px', borderRadius: 5,
                    color: 'var(--amber)', border: '1px solid rgba(245,166,35,0.3)',
                  }}>{tid}</code>
                ))}
              </div>
            </div>
          )}

          {/* Tasks */}
          <div className="section-title">{handoff.tasks?.length || 0} Atomic Tasks</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
            {(handoff.tasks || []).map((task: HandoffTask) => {
              const catStyle = CAT_COLORS[task.category] || { bg: 'var(--bg-raised)', color: 'var(--text-muted)' };
              return (
                <div key={task.task_id} style={{
                  background: 'var(--bg-raised)',
                  border: expanded === task.task_id ? '1px solid var(--border-accent)' : '1px solid var(--border-subtle)',
                  borderRadius: 10, overflow: 'hidden',
                  transition: 'border-color 0.15s ease',
                }}>
                  <button
                    style={{
                      width: '100%', textAlign: 'left', padding: '12px 16px',
                      display: 'flex', alignItems: 'center', gap: 10,
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                    }}
                    onClick={() => setExpanded(expanded === task.task_id ? null : task.task_id)}
                  >
                    <span style={{
                      fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 600,
                      background: 'var(--amber-dim)', color: 'var(--amber)',
                      border: '1px solid rgba(245,166,35,0.2)',
                      padding: '2px 8px', borderRadius: 5, flexShrink: 0,
                    }}>{task.task_id}</span>
                    {/* P0/P1/P2 priority badge */}
                    {(task as any).task_priority && (() => {
                      const ps = PRIORITY_STYLE[(task as any).task_priority] || PRIORITY_STYLE.P2;
                      return (
                        <span style={{
                          fontSize: 9.5, fontWeight: 800, padding: '2px 7px', borderRadius: 4,
                          background: ps.bg, color: ps.color, flexShrink: 0,
                          border: (task as any).task_priority === 'P0' ? 'none' : '1px solid rgba(0,0,0,0.1)',
                        }}>{ps.label}</span>
                      );
                    })()}
                    {(task as any).is_inferred && (
                      <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: 'rgba(245,166,35,0.15)', color: 'var(--amber)', border: '1px solid rgba(245,166,35,0.3)', flexShrink: 0 }}>
                        INFERRED
                      </span>
                    )}
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 5,
                      background: catStyle.bg, color: catStyle.color, flexShrink: 0,
                    }}>{task.category}</span>
                    <span style={{
                      fontFamily: 'var(--font-mono)', fontSize: 10.5,
                      background: 'var(--accent-dim)', color: 'var(--accent)',
                      border: '1px solid rgba(0,212,255,0.15)',
                      padding: '2px 8px', borderRadius: 5, flexShrink: 0,
                      maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{task.file_or_component}</span>
                    <span style={{ fontSize: 13, color: 'var(--text-primary)', flex: 1, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {task.title}
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>
                      {expanded === task.task_id ? '▲' : '▼'}
                    </span>
                  </button>

                  {expanded === task.task_id && (
                    <div style={{
                      padding: '14px 16px',
                      borderTop: '1px solid var(--border-subtle)',
                      display: 'flex', flexDirection: 'column', gap: 12,
                    }}>
                      {/* Impact context — revenue/user impact this task addresses */}
                      {(task as any).impact_context && (
                        <div style={{
                          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
                          borderRadius: 7, padding: '7px 12px', fontSize: 12,
                          color: 'var(--accent)', fontWeight: 600,
                        }}>
                          Impact: {(task as any).impact_context}
                        </div>
                      )}
                      <div>
                        <div className="section-title">Context</div>
                        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{task.context}</p>
                      </div>
                      <div>
                        <div className="section-title">What to build</div>
                        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{task.what_to_build}</p>
                      </div>
                      <div style={{
                        borderLeft: '3px solid var(--amber)',
                        background: 'var(--amber-dim)',
                        padding: '10px 14px',
                        borderRadius: '0 8px 8px 0',
                      }}>
                        <div className="section-title" style={{ marginBottom: 4, color: 'var(--amber)' }}>Customer justification</div>
                        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.6 }}>{task.customer_justification}</p>
                      </div>
                      {task.acceptance_criteria?.length > 0 && (
                        <div>
                          <div className="section-title">Acceptance Criteria</div>
                          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {task.acceptance_criteria.map((ac, i) => (
                              <li key={i} style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                                <span style={{ color: 'var(--green)', flexShrink: 0 }}>✓</span>{ac}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {/* Traceability — Task → FR → User Story → Evidence */}
                      {(task as any).traceability && (
                        <div style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 8, padding: '10px 14px',
                        }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Traceability</div>
                          {[
                            { label: 'FR', val: (task as any).traceability.functional_requirement },
                            { label: 'US', val: (task as any).traceability.user_story },
                            { label: 'Evidence', val: (task as any).traceability.customer_evidence },
                          ].map(({ label, val }) => val ? (
                            <div key={label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 4 }}>
                              <code style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-dim)', padding: '1px 6px', borderRadius: 4, flexShrink: 0 }}>{label}</code>
                              <span style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{val}</span>
                            </div>
                          ) : null)}
                        </div>
                      )}
                      {/* Inferred task note */}
                      {(task as any).is_inferred && (task as any).inferred_reason && (
                        <div style={{ background: 'rgba(245,166,35,0.08)', border: '1px solid rgba(245,166,35,0.25)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: 'var(--amber)' }}>
                          <strong>Inferred task — requires PM/lead confirmation:</strong> {(task as any).inferred_reason}
                        </div>
                      )}
                      {task.depends_on?.length > 0 && (
                        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Depends on:{' '}
                          {task.depends_on.map((d) => (
                            <code key={d} style={{
                              fontFamily: 'var(--font-mono)', fontSize: 11,
                              background: 'var(--bg-elevated)', padding: '1px 6px', borderRadius: 4,
                              marginRight: 4, color: 'var(--text-secondary)',
                            }}>{d}</code>
                          ))}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {handoff.final_check && (
            <div style={{
              background: 'var(--green-dim)', border: '1px solid rgba(0,229,160,0.25)',
              borderRadius: 10, padding: '12px 16px', fontSize: 13, color: 'var(--green)', marginBottom: 20,
            }}>
              <strong>Final check:</strong> {handoff.final_check}
            </div>
          )}

          <div className="card">
            <div className="section-title">Copy & Export</div>
            <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
              <button className="btn-primary" onClick={() => copyToClipboard(handoffToMarkdown(handoff))}>
                {copied ? '✓ Copied!' : 'Copy to clipboard'}
              </button>
              <button className="btn-secondary"
                onClick={() => downloadFile(handoffToMarkdown(handoff), `handoff_${handoff.feature_name?.replace(/\s+/g, '_').toLowerCase() || 'feature'}.md`, 'text/markdown')}>
                Download .md
              </button>
            </div>
            <textarea
              readOnly
              rows={8}
              className="input"
              style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, resize: 'none' }}
              value={handoffToMarkdown(handoff)}
            />
          </div>
        </div>
      )}
    </div>
    </PlanGate>
  );
}

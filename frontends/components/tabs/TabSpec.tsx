'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { aiApi } from '@/lib/api';
import { feedbackContextStr, buildSpecPrompt, extractJson, specToMarkdown } from '@/lib/prompts';
import type { ProductSpec } from '@/lib/types';

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const SECTION_ICONS: Record<string, string> = {
  'UI Changes':          '🎨',
  'Data Model Changes':  '🗄️',
  'Workflow Changes':    '🔄',
  'Acceptance Criteria': '✅',
};

function Section({ title, expanded, onToggle, children, badge }: {
  title: string; expanded: boolean; onToggle: () => void; children: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className={`spec-section${expanded ? ' open' : ''}`}>
      <button className="spec-section-header" onClick={onToggle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <span style={{ fontSize: 15 }}>{SECTION_ICONS[title] || '📌'}</span>
          <span style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--text-primary)' }}>{title}</span>
          {badge}
        </div>
        <div className="spec-chevron">▾</div>
      </button>
      {expanded && (
        <div className="spec-section-body">
          {children}
        </div>
      )}
    </div>
  );
}

export default function TabSpec() {
  const { state, dispatch } = useApp();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sections, setSections] = useState({ ui: true, data: false, workflow: false, ac: true });
  const [fullExpanded, setFullExpanded] = useState(false);

  if (!state.recommendations.length) {
    return (
      <div className="animate-fade-up">
        <div className="page-header"><h1>Product Spec Generator</h1></div>
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Generate recommendations first</div>
            <div style={{ fontSize: 13 }}>The Spec tab activates after you have RICE-scored recommendations.</div>
          </div>
        </div>
      </div>
    );
  }

  const selectedRec = state.recommendations[selectedIdx];

  async function generateSpec() {
    if (!selectedRec) return;
    setError(''); setLoading(true);
    try {
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const { system, user } = buildSpecPrompt(selectedRec, ctx);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }],
        0.0
      );
      const spec = extractJson(content);
      dispatch({ type: 'SET_SPEC', spec, feature: selectedRec.feature });
      setSections({ ui: true, data: false, workflow: false, ac: true });
      setFullExpanded(false);
    } catch (e: any) {
      setError(e.message || 'Spec generation failed');
    } finally {
      setLoading(false);
    }
  }

  const spec: ProductSpec | null = state.productSpec;

  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>Product Spec Generator</h1>
        <p>Select a feature and generate a full spec grounded in your customer feedback.</p>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ marginBottom: 14 }}>
          <label className="label">Select feature to spec out</label>
          <select className="select" value={selectedIdx} onChange={(e) => setSelectedIdx(Number(e.target.value))}>
            {state.recommendations.map((r, i) => (
              <option key={i} value={i}>#{r.rank || i + 1} {r.feature} — RICE {r.rice_score}</option>
            ))}
          </select>
        </div>

        {selectedRec && (
          <div style={{
            background: 'var(--accent-dim)',
            border: '1px solid var(--border-accent)',
            borderRadius: 10, padding: '12px 14px', marginBottom: 14,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-primary)' }}>{selectedRec.feature}</span>
              <span className={`badge-${(selectedRec.priority || 'medium').toLowerCase()}`}>{selectedRec.priority}</span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{selectedRec.description}</p>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>RICE: {selectedRec.rice_score} · {selectedRec.estimated_time}</p>
          </div>
        )}

        {error && (
          <div style={{
            background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.3)', color: 'var(--red)',
            fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 14,
          }}>{error}</div>
        )}
        <button className="btn-primary" onClick={generateSpec} disabled={loading}
          style={{ width: '100%', justifyContent: 'center', flexDirection: 'column', gap: 2, padding: loading ? '10px 16px' : undefined }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {loading && <span className="spinner" />}
            {loading ? `Writing spec for "${selectedRec?.feature}"…` : 'Generate Product Spec'}
          </span>
          {loading && <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~25 seconds</span>}
        </button>
      </div>

      {spec && (
        <div className="animate-fade-up">

          {/* Status banner */}
          <div className="ai-status-bar">
            <span style={{
              width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
              background: 'var(--green)', display: 'inline-block',
            }} className="pulse-green" />
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>Spec generated</strong>
              {' '}— {spec.acceptance_criteria?.length || 0} acceptance criteria · ready for dev handoff
            </span>
            <span style={{
              marginLeft: 'auto', fontSize: 10.5, fontWeight: 700,
              padding: '3px 10px', borderRadius: 99,
              background: 'rgba(91,76,245,0.12)', color: 'var(--accent)',
              border: '1px solid var(--accent-border)', flexShrink: 0,
            }}>Draft v1.0</span>
          </div>

          {/* Title row */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
            <div>
              <h2 style={{
                fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 700,
                color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: '0 0 4px',
              }}>{spec.feature_name}</h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', fontStyle: 'italic' }}>{spec.one_liner}</p>
            </div>
            <button className="btn-secondary" style={{ fontSize: 12, flexShrink: 0 }}
              onClick={() => downloadFile(specToMarkdown(spec), `spec_${spec.feature_name.replace(/\s+/g, '_').toLowerCase()}.md`, 'text/markdown')}>
              Export .md
            </button>
          </div>

          <div className="summary-card" style={{ marginBottom: 16 }}>{spec.problem_statement}</div>

          {/* Expand full spec toggle */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
            <button
              onClick={() => {
                const next = !fullExpanded;
                setFullExpanded(next);
                setSections({ ui: true, data: next, workflow: next, ac: true });
              }}
              style={{
                fontSize: 11.5, fontWeight: 600, color: 'var(--accent)',
                background: 'none', border: 'none', cursor: 'pointer',
                fontFamily: 'var(--font-body)', padding: 0,
              }}
            >
              {fullExpanded ? 'Collapse spec ↑' : 'Expand full spec ↓'}
            </button>
          </div>

          <Section
            title="UI Changes"
            expanded={sections.ui}
            onToggle={() => setSections((s) => ({ ...s, ui: !s.ui }))}
            badge={spec.ui_changes?.new_components?.length ? (
              <span style={{
                fontSize: 10.5, fontWeight: 600, padding: '2px 7px',
                borderRadius: 99, background: 'var(--accent-dim)', color: 'var(--accent)',
                border: '1px solid var(--accent-border)',
              }}>
                {spec.ui_changes.new_components.length} components
              </span>
            ) : undefined}
          >
            {(() => {
              const ui = spec.ui_changes;
              const screens = Array.isArray(ui?.screens_affected) ? ui!.screens_affected : [];
              const newComps = Array.isArray(ui?.new_components) ? ui!.new_components : [];
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
                  {screens.length > 0 && (
                    <p style={{ color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--text-primary)' }}>Screens:</strong> {screens.join(', ')}
                    </p>
                  )}
                  {newComps.map((c, i) => (
                    <div key={i} style={{ background: 'var(--bg-raised)', borderRadius: 8, padding: '10px 12px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.component}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 11.5, marginLeft: 8 }}>({c.location})</span>
                      <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 4 }}>{c.description}</p>
                    </div>
                  ))}
                  {ui?.ux_notes && (
                    <div style={{
                      borderLeft: '3px solid var(--accent)', background: 'var(--accent-dim)',
                      padding: '8px 12px', fontSize: 12, color: 'var(--accent)', borderRadius: '0 6px 6px 0',
                    }}>
                      {ui.ux_notes}
                    </div>
                  )}
                  {screens.length === 0 && newComps.length === 0 && !ui?.ux_notes && (
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>No UI changes required for this feature.</p>
                  )}
                </div>
              );
            })()}
          </Section>

          <Section
            title="Data Model Changes"
            expanded={sections.data}
            onToggle={() => setSections((s) => ({ ...s, data: !s.data }))}
            badge={spec.data_model_changes?.new_tables?.length ? (
              <span style={{
                fontSize: 10.5, fontWeight: 600, padding: '2px 7px',
                borderRadius: 99, background: 'var(--cyan-dim)', color: 'var(--cyan)',
                border: '1px solid rgba(8,145,178,0.2)',
              }}>
                {spec.data_model_changes.new_tables.length} table{spec.data_model_changes.new_tables.length !== 1 ? 's' : ''}
              </span>
            ) : undefined}
          >
            {(() => {
              const dm = spec.data_model_changes;
              const newTables = Array.isArray(dm?.new_tables) ? dm!.new_tables : [];
              const modTables = Array.isArray(dm?.modified_tables) ? dm!.modified_tables : [];
              const rels = Array.isArray(dm?.relationships) ? dm!.relationships : [];
              if (newTables.length === 0 && modTables.length === 0) {
                return (
                  <div style={{
                    background: 'var(--bg-raised)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 8,
                    padding: '12px 14px',
                  }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--amber)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      No Schema Changes
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      This feature requires <strong style={{ color: 'var(--text-primary)' }}>code-only changes</strong> — no new tables or column additions needed. The fix is in application logic (e.g. null checks, error handling, validation).
                    </p>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                      Regenerate the spec if you expected schema changes — the AI may have truncated the response.
                    </p>
                  </div>
                );
              }
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {newTables.length > 0 && (
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8 }}>New Tables</div>
                      {newTables.map((t, i) => (
                        <div key={i} style={{ background: 'var(--bg-raised)', borderRadius: 8, padding: '10px 12px', marginBottom: 6 }}>
                          <div style={{ marginBottom: 8 }}>
                            <span style={{
                              fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600,
                              background: 'var(--accent-dim)', color: 'var(--accent)',
                              border: '1px solid var(--accent-border)',
                              padding: '2px 8px', borderRadius: 5,
                            }}>{t.table}</span>
                            <span style={{ color: 'var(--text-muted)', fontSize: 12, marginLeft: 8 }}>— {t.reason}</span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {t.fields?.map((f, fi) => (
                              <p key={fi} style={{ fontSize: 12, color: 'var(--text-secondary)', paddingLeft: 8 }}>
                                <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{f.field}</span>
                                <span style={{ color: 'var(--text-muted)' }}> ({f.type})</span> — {f.description}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {modTables.length > 0 && (
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--amber)', marginBottom: 8 }}>Modified Tables</div>
                      {modTables.map((t, i) => (
                        <div key={i} style={{ background: 'var(--bg-raised)', borderRadius: 8, padding: '10px 12px', marginBottom: 6 }}>
                          <div style={{ marginBottom: 6 }}>
                            <span style={{
                              fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600,
                              background: 'var(--amber-dim)', color: 'var(--amber)',
                              border: '1px solid rgba(245,166,35,0.2)',
                              padding: '2px 8px', borderRadius: 5,
                            }}>{t.table}</span>
                            <span style={{ color: 'var(--text-muted)', fontSize: 12, marginLeft: 8 }}>— {(t as any).reason || 'modified'}</span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {t.add_fields?.map((f, fi) => (
                              <p key={fi} style={{ fontSize: 12, color: 'var(--text-secondary)', paddingLeft: 8 }}>
                                <span style={{ color: 'var(--green)', fontSize: 11, marginRight: 4 }}>+</span>
                                <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--amber)' }}>{f.field}</span>
                                <span style={{ color: 'var(--text-muted)' }}> ({f.type})</span> — {f.description}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {rels.length > 0 && (
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 6 }}>Relationships</div>
                      {rels.map((r, i) => (
                        <p key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', paddingLeft: 8, marginBottom: 3 }}>— {r}</p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </Section>

          <Section
            title="Workflow Changes"
            expanded={sections.workflow}
            onToggle={() => setSections((s) => ({ ...s, workflow: !s.workflow }))}
          >
            {(() => {
              const wf = spec.workflow_changes;
              const before = Array.isArray(wf?.before) ? wf!.before : [];
              const after = Array.isArray(wf?.after) ? wf!.after : [];
              return (
                <div>
                  {(!before.length && !after.length) ? (
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>No workflow changes required for this feature.</p>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 14 }}>
                      <div>
                        <div className="section-title">Before</div>
                        <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {before.map((s, i) => (
                            <li key={i} style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                              <span style={{ color: 'var(--text-muted)' }}>{i + 1}.</span>{s}
                            </li>
                          ))}
                        </ol>
                      </div>
                      <div>
                        <div className="section-title">After</div>
                        <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {after.map((s, i) => (
                            <li key={i} style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                              <span style={{ color: 'var(--green)' }}>{i + 1}.</span>{s}
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  )}
                  {wf?.delta_summary && (
                    <div style={{
                      background: 'var(--green-dim)', border: '1px solid rgba(5,150,105,0.2)',
                      borderRadius: 8, padding: '10px 14px', fontSize: 13, color: 'var(--green)',
                    }}>
                      {wf.delta_summary}
                    </div>
                  )}
                </div>
              );
            })()}
          </Section>

          <Section
            title="Acceptance Criteria"
            expanded={sections.ac}
            onToggle={() => setSections((s) => ({ ...s, ac: !s.ac }))}
            badge={spec.acceptance_criteria?.length ? (
              <span style={{
                fontSize: 10.5, fontWeight: 600, padding: '2px 7px',
                borderRadius: 99, background: 'var(--green-dim)', color: 'var(--green)',
                border: '1px solid rgba(5,150,105,0.2)',
              }}>
                {spec.acceptance_criteria.length} criteria
              </span>
            ) : undefined}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {!spec.acceptance_criteria?.length && (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>No acceptance criteria generated. Try regenerating the spec.</p>
              )}
              {spec.acceptance_criteria?.map((ac, i) => (
                <div key={i} style={{
                  background: 'var(--bg-raised)', border: '1px solid var(--border-subtle)',
                  borderRadius: 8, padding: '10px 12px',
                  transition: 'border-color 0.15s',
                }}
                  onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(5,150,105,0.25)'}
                  onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-subtle)'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{
                      fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 600,
                      background: 'var(--green-dim)', color: 'var(--green)',
                      border: '1px solid rgba(5,150,105,0.2)',
                      padding: '2px 7px', borderRadius: 5,
                    }}>{ac.id}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{ac.criterion}</span>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{ac.how_to_test}</p>
                </div>
              ))}
            </div>
          </Section>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
            {spec.out_of_scope?.length > 0 && (
              <div className="card">
                <div className="section-title">Out of Scope</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {spec.out_of_scope.map((o, i) => (
                    <li key={i} style={{ fontSize: 13, color: 'var(--text-secondary)' }}>— {o}</li>
                  ))}
                </ul>
              </div>
            )}
            {spec.open_questions?.length > 0 && (
              <div className="card">
                <div className="section-title">Open Questions</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {spec.open_questions.map((q, i) => (
                    <li key={i} style={{ fontSize: 13, color: 'var(--text-secondary)' }}>— {q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {spec.customer_evidence?.length > 0 && (
            <div className="card" style={{ marginTop: 12 }}>
              <div className="section-title">Customer Evidence</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {spec.customer_evidence.map((e, i) => (
                  <div key={i} style={{
                    borderLeft: '3px solid var(--accent)',
                    background: 'var(--accent-dim)',
                    padding: '8px 12px',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    fontStyle: 'italic',
                    borderRadius: '0 6px 6px 0',
                  }}>
                    {e}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

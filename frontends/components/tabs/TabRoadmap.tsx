'use client';

import React, { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { aiApi } from '@/lib/api';
import { buildRoadmapPrompt, extractJson } from '@/lib/prompts';
import type { RoadmapItem, RoadmapDependency } from '@/lib/types';
import PlanGate from '@/components/PlanGate';

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── P0/P1/P2/P3 styling (also handles legacy Critical/High/Medium/Low) ────────
const PRIORITY_COLOR: Record<string, string> = {
  P0: '#DC2626', P1: '#D97706', P2: '#5B4CF5', P3: '#059669',
  Critical: '#DC2626', High: '#D97706', Medium: '#5B4CF5', Low: '#059669',
};
const PRIORITY_BG: Record<string, string> = {
  P0: 'rgba(220,38,38,0.09)',  P1: 'rgba(217,119,6,0.09)',
  P2: 'rgba(91,76,245,0.09)', P3: 'rgba(5,150,105,0.09)',
  Critical: 'rgba(220,38,38,0.09)', High: 'rgba(217,119,6,0.09)',
  Medium: 'rgba(91,76,245,0.09)', Low: 'rgba(5,150,105,0.09)',
};
const EFFORT_COLOR: Record<string, string> = {
  S: '#059669', M: '#5B4CF5', L: '#D97706', XL: '#DC2626',
};

// ── Field row for the table-style card layout ─────────────────────────────────
function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex', gap: 0,
      borderBottom: '1px solid var(--border-subtle)',
      minHeight: 30,
    }}>
      <div style={{
        fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)',
        textTransform: 'uppercase', letterSpacing: '0.07em',
        minWidth: 130, flexShrink: 0,
        padding: '7px 10px 7px 0',
        display: 'flex', alignItems: 'flex-start',
      }}>
        {label}
      </div>
      <div style={{
        fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5,
        padding: '7px 0',
        flex: 1,
      }}>
        {children}
      </div>
    </div>
  );
}

// ── Now / Next / Later config ─────────────────────────────────────────────────
const HORIZONS = ['Now', 'Next', 'Later'] as const;
type Horizon = typeof HORIZONS[number];

const HORIZON_META: Record<Horizon, { color: string; bg: string; border: string; timeLabel: string; theme: string }> = {
  Now:   { color: '#059669', bg: 'rgba(5,150,105,0.07)',   border: 'rgba(5,150,105,0.22)',   timeLabel: '0–3 months',  theme: 'In Progress'       },
  Next:  { color: '#5B4CF5', bg: 'rgba(91,76,245,0.07)',  border: 'rgba(91,76,245,0.22)',   timeLabel: '3–6 months',  theme: 'Coming Up'         },
  Later: { color: '#6B7280', bg: 'rgba(107,114,128,0.07)', border: 'rgba(107,114,128,0.18)', timeLabel: '6+ months',   theme: 'On the Horizon'    },
};

// Normalise legacy Q1/Q2/Q3/Q4 values coming from localStorage to horizons
function toHorizon(q: string): Horizon {
  if (q === 'Now'  || q === 'Q1') return 'Now';
  if (q === 'Next' || q === 'Q2') return 'Next';
  return 'Later';
}

// Map sequential index (0-based) to a horizon, cycling Now→Next→Later
function indexToHorizon(i: number, total: number): Horizon {
  const third = Math.ceil(total / 3);
  if (i < third)         return 'Now';
  if (i < third * 2)     return 'Next';
  return 'Later';
}

export default function TabRoadmap() {
  const { state, dispatch } = useApp();
  const [sprintWeeks,  setSprintWeeks]  = useState(2);
  const [teamMembers,  setTeamMembers]  = useState(4);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  if (!state.recommendations.length) {
    return (
      <div className="animate-fade-up">
        <div className="page-header"><h1>Product Roadmap</h1></div>
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Generate recommendations first</div>
            <div style={{ fontSize: 13 }}>Go to the <strong style={{ color: 'var(--accent)' }}>Recommendations</strong> tab and run the AI.</div>
          </div>
        </div>
      </div>
    );
  }

  async function generateRoadmap() {
    setError(''); setLoading(true);
    try {
      const { system, user } = buildRoadmapPrompt(state.recommendations, sprintWeeks, teamMembers, 3);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }],
        0.0
      );
      let roadmap = extractJson(content);
      if (!Array.isArray(roadmap)) throw new Error('Expected an array of roadmap items');

      // Map items to Now / Next / Later
      roadmap = roadmap.map((item: any, i: number) => {
        const horizon = indexToHorizon(i, roadmap.length);
        return {
          ...item,
          quarter:     horizon,
          phase_theme: HORIZON_META[horizon].theme,
          month:       HORIZON_META[horizon].timeLabel,
        };
      });

      dispatch({ type: 'SET_ROADMAP', roadmap });
    } catch (e: any) {
      setError(e.message || 'Roadmap generation failed');
    } finally {
      setLoading(false);
    }
  }

  const roadmap: RoadmapItem[] = state.roadmap;

  // Build horizon buckets (normalise legacy Q values)
  const horizonMap: Record<Horizon, RoadmapItem[]> = { Now: [], Next: [], Later: [] };
  roadmap.forEach(item => {
    horizonMap[toHorizon(item.quarter)].push(item);
  });

  // ── Exports ───────────────────────────────────────────────────────────────
  function exportCSV() {
    const rows = ['Horizon,Timeline,Feature,Priority,Effort (weeks),Status'];
    roadmap.forEach(i => {
      const h = toHorizon(i.quarter);
      rows.push(`${h},${HORIZON_META[h].timeLabel},${i.feature},${i.priority},${i.effort_weeks},${i.status}`);
    });
    downloadFile(rows.join('\n'), 'roadmap.csv', 'text/csv');
  }
  function exportJSON() {
    const out = roadmap.map(i => ({ ...i, horizon: toHorizon(i.quarter) }));
    downloadFile(JSON.stringify(out, null, 2), 'roadmap.json', 'application/json');
  }
  function exportMarkdown() {
    const lines = ['# Product Roadmap\n'];
    HORIZONS.forEach(h => {
      const items = horizonMap[h];
      if (!items.length) return;
      lines.push(`## ${h} — ${HORIZON_META[h].timeLabel}\n`);
      items.forEach(item => {
        lines.push(`### ${item.feature}`);
        lines.push(`- **Priority:** ${item.priority}`);
        lines.push(`- **Effort:** ${item.effort_weeks} weeks`);
        lines.push(`- ${item.description}\n`);
      });
    });
    downloadFile(lines.join('\n'), 'roadmap.md', 'text/markdown');
  }

  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>Product Roadmap</h1>
        <p>Now · Next · Later — prioritised from your RICE-scored recommendations.</p>
      </div>

      {/* Config */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 16, marginBottom: 16 }}>
          <div>
            <label className="label">Sprint length (weeks)</label>
            <input type="number" className="input" min={1} max={4} value={sprintWeeks}
              onChange={e => setSprintWeeks(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Team members</label>
            <input type="number" className="input" min={1} max={20} value={teamMembers}
              onChange={e => setTeamMembers(Number(e.target.value))} />
          </div>
        </div>
        {error && (
          <div style={{
            background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.25)', color: 'var(--red)',
            fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 14,
          }}>{error}</div>
        )}
        <button className="btn-primary" onClick={generateRoadmap} disabled={loading}
          style={{ width: '100%', justifyContent: 'center', flexDirection: 'column', gap: 2, padding: loading ? '10px 16px' : undefined }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {loading && <span className="spinner" />}
            {loading ? 'Building roadmap…' : 'Generate Roadmap'}
          </span>
          {loading && <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~15 seconds</span>}
        </button>
      </div>

      {roadmap.length > 0 && (
        <div className="stagger animate-fade-up">

          {/* AI status */}
          <div className="ai-status-bar">
            <span style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: 'var(--green)', display: 'inline-block' }} className="pulse-green" />
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>Roadmap ready</strong>
              {' '}— {roadmap.length} features across Now, Next & Later
            </span>
          </div>

          {/* ── Now / Next / Later summary cards ──────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 20 }}>
            {HORIZONS.map(h => {
              const items = horizonMap[h];
              const meta  = HORIZON_META[h];
              const totalWeeks = items.reduce((s, i) => s + (i.effort_weeks || 0), 0);
              return (
                <div key={h} style={{
                  background: meta.bg, border: `1px solid ${meta.border}`,
                  borderRadius: 14, padding: '16px 18px',
                }}>
                  {/* Horizon label */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
                    <span style={{
                      width: 9, height: 9, borderRadius: '50%',
                      background: meta.color, display: 'inline-block', flexShrink: 0,
                    }} />
                    <span style={{ fontSize: 13, fontWeight: 800, color: meta.color, letterSpacing: '-0.01em' }}>{h}</span>
                  </div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1, marginBottom: 4 }}>
                    {items.length}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 2 }}>
                    feature{items.length !== 1 ? 's' : ''}
                  </div>
                  <div style={{ fontSize: 11, color: meta.color, fontWeight: 600, marginTop: 6 }}>
                    {totalWeeks}w · {meta.timeLabel}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Horizon sections ───────────────────────────────────────────── */}
          {HORIZONS.map(h => {
            const items = horizonMap[h];
            const meta  = HORIZON_META[h];
            if (!items.length) return null;

            const criticalCount = items.filter(it => it.priority === 'Critical').length;
            const strategySample = items.map(it => (it as any).strategy_context).filter(Boolean)[0];

            return (
              <div key={h} style={{ marginBottom: 28 }}>
                {/* Section header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  {/* Horizon badge */}
                  <span style={{
                    fontSize: 12, fontWeight: 800, padding: '4px 14px', borderRadius: 99,
                    background: meta.bg, color: meta.color,
                    border: `1.5px solid ${meta.border}`,
                    letterSpacing: '0.03em',
                  }}>
                    {h}
                  </span>
                  {/* Theme pill */}
                  <span style={{
                    fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 99,
                    background: 'var(--bg-elevated)', color: 'var(--text-muted)',
                    border: '1px solid var(--border-subtle)',
                  }}>
                    {meta.theme}
                  </span>
                  {/* Time label */}
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                    {meta.timeLabel}
                  </span>
                  {criticalCount > 0 && (
                    <span style={{
                      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                      background: 'var(--red-dim)', color: 'var(--red)',
                      border: '1px solid rgba(255,71,87,0.25)',
                    }}>
                      {criticalCount} critical
                    </span>
                  )}
                  <div style={{ flex: 1, height: 1, background: meta.border }} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, flexShrink: 0 }}>
                    {items.length} item{items.length !== 1 ? 's' : ''}
                    {' · '}
                    {items.reduce((s, i) => s + (i.effort_weeks || 0), 0)}w total
                  </span>
                </div>

                {/* Strategy objective */}
                {strategySample && (
                  <div style={{
                    fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5,
                    background: 'var(--bg-raised)', borderRadius: 7,
                    padding: '7px 12px', marginBottom: 10,
                    borderLeft: `3px solid ${meta.color}`,
                  }}>
                    <span style={{ fontWeight: 700, color: meta.color }}>Objective: </span>
                    {strategySample}
                  </div>
                )}

                {/* Feature cards */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {items.map((item, i) => {
                    const pColor = PRIORITY_COLOR[item.priority] || 'var(--text-muted)';
                    const pBg    = PRIORITY_BG[item.priority]    || 'var(--bg-elevated)';
                    const eColor = EFFORT_COLOR[item.effort_size ?? ''] || meta.color;
                    const isLater = h === 'Later';

                    return (
                      <div key={i} style={{
                        background: 'var(--bg-surface)',
                        border: `1px solid var(--border-subtle)`,
                        borderLeft: `3px solid ${meta.color}`,
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        transition: 'box-shadow 0.15s, transform 0.15s',
                      }}
                        onMouseEnter={e => {
                          (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-sm)';
                          (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-1px)';
                        }}
                        onMouseLeave={e => {
                          (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
                          (e.currentTarget as HTMLDivElement).style.transform = 'none';
                        }}
                      >
                        {/* Card header */}
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          flexWrap: 'wrap',
                          padding: '12px 16px 10px',
                          borderBottom: '1px solid var(--border-subtle)',
                          background: meta.bg,
                        }}>
                          <span style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--text-primary)', flex: 1, minWidth: 0 }}>
                            {item.feature}
                          </span>
                          {/* Priority badge */}
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 99,
                            background: pBg, color: pColor,
                            border: `1px solid ${pColor}33`,
                            whiteSpace: 'nowrap',
                          }}>
                            {item.priority}
                          </span>
                          {/* Effort badge */}
                          {item.effort_size && (
                            <span style={{
                              fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 99,
                              background: `${eColor}15`, color: eColor,
                              border: `1px solid ${eColor}33`,
                              whiteSpace: 'nowrap',
                            }}>
                              {item.effort_size}
                            </span>
                          )}
                          {/* Pillar */}
                          {item.pillar && (
                            <span style={{
                              fontSize: 10.5, fontWeight: 600, padding: '2px 9px', borderRadius: 99,
                              background: 'rgba(124,58,237,0.08)', color: '#7C3AED',
                              border: '1px solid rgba(124,58,237,0.2)',
                              whiteSpace: 'nowrap',
                            }}>
                              {item.pillar}
                            </span>
                          )}
                          {/* Team */}
                          {item.team?.length > 0 && (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                              {item.team.join(' · ')}
                            </span>
                          )}
                        </div>

                        {/* Field table */}
                        <div style={{ padding: '4px 16px 12px' }}>
                          {isLater ? (
                            // ── Later: objective-focused fields ──────────────
                            <>
                              {item.objective    && <FieldRow label="Objective"     >{item.objective}</FieldRow>}
                              {item.key_output   && <FieldRow label="Key Output"    >{item.key_output}</FieldRow>}
                              {item.dependency   && <FieldRow label="Dependency"    >{item.dependency}</FieldRow>}
                              {item.strategic_bet && <FieldRow label="Strategic Bet">{item.strategic_bet}</FieldRow>}
                              {/* Fallback to description for legacy data */}
                              {!item.objective && item.description && (
                                <FieldRow label="Description">{item.description}</FieldRow>
                              )}
                            </>
                          ) : (
                            // ── Now / Next: problem-solution fields ──────────
                            <>
                              {item.problem      && <FieldRow label="Problem"      >{item.problem}</FieldRow>}
                              {item.user_effect  && <FieldRow label="User Effect"  >{item.user_effect}</FieldRow>}
                              {item.solution     && <FieldRow label="Solution"     >{item.solution}</FieldRow>}
                              {item.done_when    && <FieldRow label="Done When"    >{item.done_when}</FieldRow>}
                              {item.success_metric && <FieldRow label="Success Metric">{item.success_metric}</FieldRow>}
                              {/* Next-only: validation gate */}
                              {h === 'Next' && item.validation_gate && (
                                <FieldRow label="Validation Gate">
                                  <span style={{ color: meta.color, fontWeight: 600 }}>{item.validation_gate}</span>
                                </FieldRow>
                              )}
                              {/* Fallback to description for legacy data */}
                              {!item.problem && item.description && (
                                <FieldRow label="Description">{item.description}</FieldRow>
                              )}
                            </>
                          )}

                          {/* Deliverables */}
                          {item.deliverables?.length > 0 && (
                            <FieldRow label="Deliverables">
                              <ul style={{ margin: 0, paddingLeft: 14 }}>
                                {item.deliverables.map((d, di) => <li key={di}>{d}</li>)}
                              </ul>
                            </FieldRow>
                          )}

                          {/* Dependencies (object array) */}
                          {(item as any).dependencies?.length > 0 && (
                            <FieldRow label="Depends On">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {((item as any).dependencies as RoadmapDependency[]).map((dep, di) => (
                                  <span key={di} style={{
                                    fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 99,
                                    background: 'rgba(124,58,237,0.08)', color: '#7C3AED',
                                    border: '1px solid rgba(124,58,237,0.2)',
                                  }} title={dep.reason}>
                                    ↳ {dep.depends_on}
                                  </span>
                                ))}
                              </div>
                            </FieldRow>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Export */}
          <PlanGate feature="Roadmap Export">
            <div className="card" style={{ marginTop: 4 }}>
              <div className="section-title">Export Roadmap</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn-secondary" style={{ fontSize: 12 }} onClick={exportJSON}>JSON</button>
                <button className="btn-secondary" style={{ fontSize: 12 }} onClick={exportCSV}>CSV</button>
                <button className="btn-secondary" style={{ fontSize: 12 }} onClick={exportMarkdown}>Markdown</button>
              </div>
            </div>
          </PlanGate>
        </div>
      )}
    </div>
  );
}

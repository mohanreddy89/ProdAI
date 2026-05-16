'use client';

import { useState } from 'react';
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

const priorityColor: Record<string, string> = {
  High: 'var(--amber)', Medium: 'var(--green)', Low: 'var(--accent)', Critical: 'var(--red)',
};

const priorityBg: Record<string, string> = {
  High: 'var(--amber-dim)', Medium: 'var(--green-dim)', Low: 'var(--accent-dim)', Critical: 'var(--red-dim)',
};

/* Map effort weeks to a rough percentage bar width (max 12 weeks = 100%) */
function effortWidth(weeks: number) {
  return Math.min(Math.round((weeks / 12) * 100), 100);
}

export default function TabRoadmap() {
  const { state, dispatch } = useApp();
  const [sprintWeeks, setSprintWeeks] = useState(2);
  const [teamMembers, setTeamMembers] = useState(4);
  const [quarters, setQuarters] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
      const { system, user } = buildRoadmapPrompt(state.recommendations, sprintWeeks, teamMembers, quarters);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }],
        0.0
      );
      let roadmap = extractJson(content);
      if (!Array.isArray(roadmap)) throw new Error('Expected an array of roadmap items');

      // Force quarter distribution in code — never trust the AI for this
      const phaseThemes: Record<number, string> = { 1: 'Foundation', 2: 'Stability', 3: 'Performance', 4: 'Growth' };
      const monthRanges: Record<number, string> = { 1: 'Month 1-3', 2: 'Month 4-6', 3: 'Month 7-9', 4: 'Month 10-12' };
      roadmap = roadmap.map((item: any, i: number) => {
        const qNum = (i % quarters) + 1;
        return {
          ...item,
          quarter: `Q${qNum}`,
          phase_theme: phaseThemes[qNum] || `Phase ${qNum}`,
          month: monthRanges[qNum] || `Month ${(qNum - 1) * 3 + 1}-${qNum * 3}`,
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
  const quarterMap: Record<string, RoadmapItem[]> = {};
  roadmap.forEach((item) => {
    quarterMap[item.quarter] = [...(quarterMap[item.quarter] || []), item];
  });

  function exportCSV() {
    const rows = ['Quarter,Month,Feature,Priority,Effort (weeks),Status'];
    roadmap.forEach((i) => rows.push(`${i.quarter},${i.month},${i.feature},${i.priority},${i.effort_weeks},${i.status}`));
    downloadFile(rows.join('\n'), 'roadmap.csv', 'text/csv');
  }
  function exportJSON() {
    downloadFile(JSON.stringify(roadmap, null, 2), 'roadmap.json', 'application/json');
  }
  function exportMarkdown() {
    const lines = ['# Product Roadmap\n'];
    Object.entries(quarterMap).sort().forEach(([q, items]) => {
      lines.push(`## ${q}\n`);
      items.forEach((item) => {
        lines.push(`### ${item.feature}`);
        lines.push(`- **Priority:** ${item.priority}`);
        lines.push(`- **Timeline:** ${item.month}`);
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
        <p>Quarterly planning based on your RICE-scored recommendations.</p>
      </div>

      {/* Config */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 16 }}>
          <div>
            <label className="label">Sprint length (weeks)</label>
            <input type="number" className="input" min={1} max={4} value={sprintWeeks}
              onChange={(e) => setSprintWeeks(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Team members</label>
            <input type="number" className="input" min={1} max={20} value={teamMembers}
              onChange={(e) => setTeamMembers(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Quarters horizon</label>
            <input type="number" className="input" min={1} max={4} value={quarters}
              onChange={(e) => setQuarters(Number(e.target.value))} />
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

          {/* AI status banner */}
          <div className="ai-status-bar">
            <span style={{
              width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
              background: 'var(--green)', display: 'inline-block',
            }} className="pulse-green" />
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>Roadmap ready</strong>
              {' '}— {roadmap.length} features across {Object.keys(quarterMap).length} quarter{Object.keys(quarterMap).length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Visual timeline — sprint view */}
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: '16px 20px',
            marginBottom: 16,
            boxShadow: 'var(--shadow-xs)',
          }}>
            <div style={{
              fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 14,
            }}>
              Sprint Timeline
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {roadmap.slice(0, 6).map((item, i) => (
                <div key={i} className="sprint-row">
                  <span style={{
                    fontSize: 11.5, fontWeight: 600,
                    color: 'var(--text-secondary)',
                    minWidth: 140, whiteSpace: 'nowrap',
                    overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {item.feature}
                  </span>
                  <div className="sprint-bar-track">
                    <div
                      className="sprint-bar-fill"
                      style={{
                        width: `${effortWidth(item.effort_weeks)}%`,
                        background: priorityColor[item.priority] || 'var(--accent)',
                        animationDelay: `${i * 80}ms`,
                      }}
                    />
                  </div>
                  <span style={{
                    fontSize: 11, fontWeight: 600,
                    color: priorityColor[item.priority] || 'var(--text-muted)',
                    minWidth: 28, textAlign: 'right',
                  }}>
                    {item.effort_weeks}w
                  </span>
                  <span style={{
                    fontSize: 10.5, fontWeight: 600,
                    padding: '2px 8px', borderRadius: 99,
                    background: priorityBg[item.priority] || 'var(--bg-elevated)',
                    color: priorityColor[item.priority] || 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                  }}>
                    {item.priority}
                  </span>
                </div>
              ))}
              {roadmap.length > 6 && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', paddingTop: 4 }}>
                  +{roadmap.length - 6} more features below
                </div>
              )}
            </div>
          </div>

          {/* Quarter sections */}
          {Object.entries(quarterMap).sort().map(([quarter, items]) => {
            const strategySamples = items
              .map(it => (it as any).strategy_context)
              .filter(Boolean)
              .slice(0, 1);
            const criticalCount = items.filter(it => it.priority === 'Critical').length;
            return (
            <div key={quarter} style={{ marginBottom: 24 }}>
              {/* Quarter header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <span className="quarter-badge">{quarter}</span>
                {items[0]?.phase_theme && (
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 10px', borderRadius: 99, background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-border)' }}>
                    {items[0].phase_theme}
                  </span>
                )}
                {criticalCount > 0 && (
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'var(--red-dim)', color: 'var(--red)', border: '1px solid rgba(255,71,87,0.25)' }}>
                    {criticalCount} critical
                  </span>
                )}
                <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
                  {items.length} item{items.length !== 1 ? 's' : ''}
                  {' · '}
                  {items.reduce((s, i) => s + (i.effort_weeks || 0), 0)}w total
                </span>
              </div>
              {/* Strategy layer banner */}
              {strategySamples.length > 0 && (
                <div style={{
                  fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5,
                  background: 'var(--bg-raised)', borderRadius: 7,
                  padding: '7px 12px', marginBottom: 10,
                  borderLeft: '3px solid var(--accent)',
                }}>
                  <span style={{ fontWeight: 700, color: 'var(--accent)' }}>Quarter objective: </span>
                  {strategySamples[0]}
                </div>
              )}

              {/* Feature cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {items.map((item, i) => (
                  <div key={i} style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    padding: '14px 16px',
                    transition: 'border-color 0.15s, box-shadow 0.15s, transform 0.15s',
                    cursor: 'default',
                  }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-default)';
                      (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-sm)';
                      (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-1px)';
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-subtle)';
                      (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
                      (e.currentTarget as HTMLDivElement).style.transform = 'none';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      {/* Priority dot */}
                      <div style={{
                        width: 8, height: 8, borderRadius: '50%', flexShrink: 0, marginTop: 6,
                        background: priorityColor[item.priority] || 'var(--text-muted)',
                        boxShadow: `0 0 8px ${priorityColor[item.priority] || 'transparent'}`,
                      }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {/* Feature name + month + badges */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
                          <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-primary)' }}>
                            {item.feature}
                          </span>
                          {(item as any).week_start && (item as any).week_end ? (
                            <span style={{ fontSize: 10.5, color: 'var(--accent)', fontWeight: 700, background: 'var(--accent-dim)', border: '1px solid var(--accent-border)', padding: '1px 7px', borderRadius: 99 }}>
                              Wk {(item as any).week_start}–{(item as any).week_end}
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                              {item.month}
                            </span>
                          )}
                          <span style={{
                            fontSize: 10.5, fontWeight: 600,
                            padding: '2px 8px', borderRadius: 99,
                            background: priorityBg[item.priority] || 'var(--bg-elevated)',
                            color: priorityColor[item.priority] || 'var(--text-muted)',
                          }}>
                            {item.priority}
                          </span>
                          {(item as any).can_parallel && (
                            <span style={{
                              fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 99,
                              background: 'rgba(0,229,160,0.1)', color: 'var(--green)',
                              border: '1px solid rgba(0,229,160,0.3)',
                            }} title={(item as any).parallel_with || 'Can run in parallel'}>
                              ⟳ Parallel
                            </span>
                          )}
                        </div>
                        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55, marginBottom: 6 }}>
                          {item.description}
                        </p>
                        {/* Strategy context — WHY this belongs here */}
                        {(item as any).strategy_context && (
                          <div style={{
                            fontSize: 11, color: 'var(--accent)', lineHeight: 1.45,
                            background: 'var(--accent-dim)', borderRadius: 5,
                            padding: '4px 8px', marginBottom: 5,
                            border: '1px solid var(--accent-border)',
                          }}>
                            <span style={{ fontWeight: 700 }}>Strategy: </span>{(item as any).strategy_context}
                          </div>
                        )}
                        {/* Effort bar */}
                        <div className="rice-track" style={{ height: 4, marginBottom: 6 }}>
                          <div className="rice-fill" style={{
                            width: `${effortWidth(item.effort_weeks)}%`,
                            background: priorityColor[item.priority] || 'var(--accent)',
                            animationDelay: `${i * 60}ms`,
                          }} />
                        </div>
                        {/* Backend / Frontend effort split */}
                        {((item as any).backend_effort_weeks !== undefined || (item as any).frontend_effort_weeks !== undefined) && (
                          <div style={{ display: 'flex', gap: 10, marginBottom: 5 }}>
                            {(item as any).backend_effort_weeks > 0 && (
                              <span style={{ fontSize: 10.5, color: 'var(--accent)', fontWeight: 600 }}>
                                BE {(item as any).backend_effort_weeks}w
                              </span>
                            )}
                            {(item as any).frontend_effort_weeks > 0 && (
                              <span style={{ fontSize: 10.5, color: 'var(--amber)', fontWeight: 600 }}>
                                FE {(item as any).frontend_effort_weeks}w
                              </span>
                            )}
                          </div>
                        )}
                        {item.team?.length > 0 && (
                          <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                            {item.team.join(' · ')}
                          </p>
                        )}
                        {/* Delay impact */}
                        {(item as any).delay_impact && (
                          <div style={{
                            fontSize: 11, color: 'var(--amber)', lineHeight: 1.45,
                            background: 'var(--amber-dim)', borderRadius: 5,
                            padding: '4px 8px', marginTop: 2, marginBottom: 4,
                          }}>
                            <span style={{ fontWeight: 700 }}>If delayed: </span>{(item as any).delay_impact}
                          </div>
                        )}
                        {/* Dependencies */}
                        {(item as any).dependencies?.length > 0 && (
                          <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {((item as any).dependencies as RoadmapDependency[]).map((dep, di) => (
                              <span key={di} style={{
                                fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 99,
                                background: 'rgba(124,58,237,0.08)', color: '#7C3AED',
                                border: '1px solid rgba(124,58,237,0.2)',
                              }} title={dep.reason}>
                                ↳ {dep.depends_on}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div style={{
                        fontSize: 11.5, color: 'var(--text-muted)',
                        flexShrink: 0, whiteSpace: 'nowrap',
                        fontWeight: 600,
                      }}>
                        {item.effort_weeks}w
                      </div>
                    </div>
                  </div>
                ))}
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

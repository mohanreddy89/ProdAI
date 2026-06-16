'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { aiApi } from '@/lib/api';
import { buildRecommendationsPrompt, extractJson } from '@/lib/prompts';
import type { Recommendation } from '@/lib/types';

const TEAM_SIZES = ['Solo (1)', 'Small (2-5)', 'Medium (6-15)', 'Large (16+)'];

/* Rank badge class by position */
function rankClass(rank: number) {
  if (rank === 1) return 'rank-1';
  if (rank === 2) return 'rank-2';
  if (rank === 3) return 'rank-3';
  return 'rank-n';
}

/* RICE bar colour by rank */
function barColor(rank: number) {
  if (rank === 1) return 'var(--accent)';
  if (rank === 2) return 'var(--green)';
  if (rank === 3) return 'var(--amber)';
  return 'var(--text-muted)';
}

/* Normalise RICE score to a 0-100% width */
function riceWidth(score: number, max: number) {
  return max > 0 ? Math.min(Math.round((score / max) * 100), 100) : 0;
}

function priorityBadge(priority: string) {
  const map: Record<string, string> = {
    High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low', Critical: 'badge-critical',
  };
  return map[priority] || 'badge-medium';
}

export default function TabRecommendations() {
  const { state, dispatch } = useApp();
  const [numRecs, setNumRecs] = useState(5);
  const [teamSize, setTeamSize] = useState(TEAM_SIZES[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  if (!state.analysisResult) {
    return (
      <div className="animate-fade-up">
        <div className="page-header"><h1>Recommendations</h1></div>
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Run an analysis first</div>
            <div style={{ fontSize: 13 }}>Go to the <strong style={{ color: 'var(--accent)' }}>Analysis</strong> tab and click Run Analysis.</div>
          </div>
        </div>
      </div>
    );
  }

  async function generateRecs() {
    setError(''); setLoading(true);
    try {
      const { system, user } = buildRecommendationsPrompt(state.analysisResult!, numRecs, teamSize);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }],
        0.0
      );
      const recs = extractJson(content);
      if (!Array.isArray(recs)) throw new Error('Expected an array of recommendations');
      dispatch({ type: 'SET_RECS', recs });
      setExpanded(null);
    } catch (e: any) {
      setError(e.message || 'Generation failed');
    } finally {
      setLoading(false);
    }
  }

  const recs: Recommendation[] = state.recommendations;
  const maxScore = recs.length > 0 ? Math.max(...recs.map(r => r.rice_score || 0)) : 100;

  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>AI Recommendations</h1>
        <p>RICE-scored feature prioritisation grounded in your customer data.</p>
      </div>

      {/* Config card */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 16, marginBottom: 16 }}>
          <div>
            <label className="label">Number of recommendations</label>
            <input type="number" className="input" min={3} max={10} value={numRecs}
              onChange={(e) => setNumRecs(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Team size</label>
            <select className="select" value={teamSize} onChange={(e) => setTeamSize(e.target.value)}>
              {TEAM_SIZES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        {error && (
          <div style={{
            background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.25)', color: 'var(--red)',
            fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 14,
          }}>{error}</div>
        )}
        <button className="btn-primary" onClick={generateRecs} disabled={loading}
          style={{ width: '100%', justifyContent: 'center', flexDirection: 'column', gap: 2, padding: loading ? '10px 16px' : undefined }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {loading && <span className="spinner" />}
            {loading ? 'Generating RICE-scored recommendations…' : 'Generate Recommendations'}
          </span>
          {loading && <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~20 seconds</span>}
        </button>
      </div>

      {recs.length > 0 && (
        <div className="stagger animate-fade-up">

          {/* AI status banner */}
          <div className="ai-status-bar">
            <span style={{
              width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
              background: 'var(--green)', display: 'inline-block',
            }} className="pulse-green" />
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>AI analysis complete</strong>
              {' '}— {recs.length} features ranked · Top score: <strong style={{ color: 'var(--accent)' }}>{maxScore} RICE</strong>
              {recs.some(r => (r as any).rice_data_source?.is_assumption) && (
                <span style={{ marginLeft: 10, fontSize: 10.5, color: 'var(--amber)', fontWeight: 600 }}>
                  ⚠ Some RICE values are assumptions — see details below
                </span>
              )}
            </span>
          </div>

          {/* RICE data quality notice — shown when any input is an assumption */}
          {recs.some(r => (r as any).rice_data_source?.is_assumption) && (
            <div style={{
              background: 'rgba(245,166,35,0.08)',
              border: '1px solid rgba(245,166,35,0.3)',
              borderRadius: 10,
              padding: '10px 14px',
              marginBottom: 12,
              fontSize: 12.5,
              color: 'var(--amber)',
            }}>
              <strong>RICE data quality notice:</strong> One or more recommendations include RICE inputs that could not be derived from your feedback data. These are marked <code style={{ background: 'rgba(245,166,35,0.15)', padding: '1px 5px', borderRadius: 4 }}>[Assumption]</code> in the expanded view. Supply real reach/confidence figures to improve score accuracy.
            </div>
          )}

          {/* RICE leaderboard summary */}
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
              textTransform: 'uppercase', color: 'var(--accent)',
              marginBottom: 14,
            }}>
              RICE Leaderboard
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recs.map((rec, i) => {
                const rank = rec.rank || i + 1;
                const width = riceWidth(rec.rice_score || 0, maxScore);
                return (
                  <div key={i}>
                    <div style={{
                      display: 'flex', justifyContent: 'space-between',
                      alignItems: 'center', marginBottom: 4,
                    }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {rec.feature}
                      </span>
                      <span style={{
                        fontSize: 12, fontWeight: 700,
                        color: barColor(rank),
                      }}>
                        {rec.rice_score}
                      </span>
                    </div>
                    <div className="rice-track">
                      <div
                        className={`rice-fill delay-${Math.min(i, 5)}`}
                        style={{ width: `${width}%`, background: barColor(rank) }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full recommendation cards */}
          <div style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--text-muted)',
            marginBottom: 10,
          }}>
            Top {recs.length} Recommendations
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recs.map((rec, i) => {
              const rank = rec.rank || i + 1;
              const isOpen = expanded === i;
              const width = riceWidth(rec.rice_score || 0, maxScore);

              return (
                <div key={i} className={`rec-card${isOpen ? ' expanded' : ''}${(rec as any).is_negative_recommendation ? ' negative-rec' : ''}`}
                  style={(rec as any).is_negative_recommendation ? { opacity: 0.85, borderLeft: '3px solid var(--red)' } : undefined}
                >
                  <button
                    style={{
                      width: '100%', textAlign: 'left', padding: '16px 20px',
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                    }}
                    onClick={() => setExpanded(isOpen ? null : i)}
                  >
                    {/* Top row */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 28, height: 28, borderRadius: 8,
                          fontSize: 12, fontWeight: 800,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0,
                        }} className={rankClass(rank)}>
                          {rank}
                        </div>
                        <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                          {rec.feature}
                        </span>
                        <span className={priorityBadge(rec.priority)}>{rec.priority}</span>
                        {rec.category && (
                          <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 100, background: 'var(--bg-surface)', color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}>
                            {rec.category}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                        <span style={{
                          fontSize: 11, fontWeight: 700,
                          background: 'var(--accent-dim)', color: 'var(--accent)',
                          border: '1px solid var(--accent-border)',
                          padding: '3px 10px', borderRadius: 100,
                        }}>
                          {rec.rice_score} RICE
                        </span>
                        <span style={{
                          fontSize: 9, color: 'var(--text-muted)',
                          transition: 'transform 0.22s',
                          display: 'inline-block',
                          transform: isOpen ? 'rotate(180deg)' : 'none',
                        }}>▼</span>
                      </div>
                    </div>

                    {/* Description */}
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.55 }}>
                      {rec.description}
                    </p>
                    <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                      {rec.estimated_time} · {rec.reasoning}
                    </p>

                    {/* RICE progress bar */}
                    <div className="rice-track" style={{ marginTop: 10 }}>
                      <div
                        className={`rice-fill delay-${Math.min(i, 5)}`}
                        style={{ width: `${width}%`, background: barColor(rank) }}
                      />
                    </div>
                  </button>

                  {/* Expanded detail */}
                  {isOpen && (
                    <div className="section-body-enter" style={{
                      borderTop: '1px solid var(--border-subtle)',
                      padding: '16px 20px',
                      background: 'var(--bg-raised)',
                    }}>
                      {/* Negative recommendation — Do NOT build */}
                      {(rec as any).is_negative_recommendation && (
                        <div style={{
                          background: 'rgba(255,71,87,0.06)',
                          border: '1px solid rgba(255,71,87,0.35)',
                          borderRadius: 8,
                          padding: '10px 14px',
                          marginBottom: 12,
                        }}>
                          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--red)', marginBottom: 4 }}>
                            ✗ Do NOT Build Now
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                            {rec.reasoning}
                          </div>
                        </div>
                      )}

                      {/* Backlog candidate notice — shown for low-RICE items */}
                      {!((rec as any).is_negative_recommendation) && ((rec as any).is_backlog_candidate || rec.rice_score < 50) && (
                        <div style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 8,
                          padding: '8px 12px',
                          marginBottom: 12,
                          fontSize: 12,
                          color: 'var(--text-muted)',
                        }}>
                          <strong style={{ color: 'var(--text-secondary)' }}>Backlog candidate</strong> — RICE score below 50. No full engineering handoff warranted until higher-priority items are resolved.
                          {(rec as any).backlog_reason && <span> {(rec as any).backlog_reason}</span>}
                        </div>
                      )}

                      {/* RICE metric boxes with assumption labels */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 12 }}>
                        {[
                          { label: 'Reach', val: rec.reach, source: (rec as any).rice_data_source?.reach_source },
                          { label: 'Impact', val: rec.impact, source: (rec as any).rice_data_source?.impact_source },
                          { label: 'Confidence', val: `${Math.round(rec.confidence * 100)}%`, source: (rec as any).rice_data_source?.confidence_source },
                          { label: 'Effort (mo)', val: rec.effort, source: (rec as any).rice_data_source?.effort_source },
                        ].map((m) => (
                          <div key={m.label} className="rice-stat-box" title={m.source || ''}>
                            <div className="rice-stat-val">{m.val}</div>
                            <div className="rice-stat-label">{m.label}</div>
                            {m.source && (
                              <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.3, textAlign: 'center' }}>
                                {m.source.toLowerCase().includes('assumption') ? (
                                  <span style={{ color: 'var(--amber)' }}>⚠ Assumption</span>
                                ) : (
                                  <span style={{ color: 'var(--green)' }}>✓ Data-derived</span>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* RICE source details — expanded on click */}
                      {(rec as any).rice_data_source && (
                        <div style={{
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 7,
                          padding: '8px 10px',
                          marginBottom: 10,
                        }}>
                          <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>RICE Data Sources</div>
                          {(['reach_source', 'impact_source', 'confidence_source', 'effort_source'] as const).map((key) => {
                            const val = (rec as any).rice_data_source?.[key];
                            if (!val) return null;
                            const isAssumption = val.toLowerCase().includes('assumption');
                            return (
                              <div key={key} style={{ display: 'flex', gap: 6, marginBottom: 2 }}>
                                <span style={{ color: isAssumption ? 'var(--amber)' : 'var(--green)', fontWeight: 700, flexShrink: 0 }}>
                                  {isAssumption ? '⚠' : '✓'}
                                </span>
                                <span>{val}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {rec.business_impact && (
                        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 8, background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.2)', borderRadius: 6, padding: '6px 10px' }}>
                          <strong style={{ color: 'var(--red)' }}>Business impact:</strong>{' '}
                          {rec.business_impact}
                        </p>
                      )}

                      {/* Revenue impact — fix vs ignore */}
                      {(rec as any).revenue_impact && (
                        <div style={{
                          marginBottom: 10,
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 8,
                          overflow: 'hidden',
                        }}>
                          <div style={{
                            fontSize: 10, fontWeight: 700, letterSpacing: '0.07em',
                            textTransform: 'uppercase', padding: '6px 12px',
                            background: 'var(--bg-elevated)', color: 'var(--text-muted)',
                            borderBottom: '1px solid var(--border-subtle)',
                          }}>
                            Revenue Impact Analysis
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
                            <div style={{ padding: '10px 12px', borderRight: '1px solid var(--border-subtle)', background: 'rgba(0,229,160,0.05)' }}>
                              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--green)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                ✓ If Fixed
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                                {(rec as any).revenue_impact.revenue_if_fixed}
                              </div>
                            </div>
                            <div style={{ padding: '10px 12px', background: 'rgba(255,71,87,0.04)' }}>
                              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--red)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                ✗ If Ignored
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                                {(rec as any).revenue_impact.revenue_if_ignored}
                              </div>
                            </div>
                          </div>
                          {(rec as any).revenue_impact.roi_statement && (
                            <div style={{
                              padding: '8px 12px', fontSize: 12, fontWeight: 600,
                              color: 'var(--accent)', background: 'var(--accent-dim)',
                              borderTop: '1px solid var(--border-subtle)',
                            }}>
                              → {(rec as any).revenue_impact.roi_statement}
                            </div>
                          )}
                          {(rec as any).revenue_impact.confidence && (
                            <div style={{ padding: '4px 12px 6px', fontSize: 10.5, color: 'var(--text-muted)' }}>
                              Estimate confidence: {(rec as any).revenue_impact.confidence}
                            </div>
                          )}
                        </div>
                      )}
                      {/* Confidence explanation — WHY this confidence score */}
                      {(rec as any).confidence_explanation && (
                        <div style={{
                          marginBottom: 10,
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 7,
                          padding: '8px 12px',
                        }}>
                          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)', marginBottom: 4 }}>
                            Why {Math.round(rec.confidence * 100)}% Confidence
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                            {(rec as any).confidence_explanation}
                          </div>
                        </div>
                      )}

                      {/* ROI vs alternatives comparison */}
                      {(rec as any).roi_vs_alternatives && (
                        <div style={{
                          marginBottom: 10,
                          background: 'var(--accent-dim)',
                          border: '1px solid var(--accent-border)',
                          borderRadius: 7,
                          padding: '8px 12px',
                        }}>
                          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)', marginBottom: 4 }}>
                            ROI vs Alternatives
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                            {(rec as any).roi_vs_alternatives}
                          </div>
                        </div>
                      )}

                      {rec.success_metrics?.length > 0 && (
                        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
                          <strong style={{ color: 'var(--text-primary)' }}>Success metrics:</strong>{' '}
                          {rec.success_metrics.join(' · ')}
                        </p>
                      )}
                      {rec.team_needed?.length > 0 && (
                        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          <strong style={{ color: 'var(--text-primary)' }}>Team needed:</strong>{' '}
                          {rec.team_needed.join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

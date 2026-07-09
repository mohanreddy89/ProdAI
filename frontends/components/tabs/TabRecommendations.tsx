'use client';

import { useState, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { runRecommendations } from '@/lib/pipeline/runRecommendations';
import { selectFramework, FRAMEWORK_LABELS, FRAMEWORK_DESCRIPTIONS } from '@/lib/frameworkSelector';
import type { Framework } from '@/lib/frameworkSelector';
import type { Recommendation } from '@/lib/types';
import { aiApi } from '@/lib/api';
import { feedbackContextStr, buildSpecPrompt, extractJson, specToMarkdown, buildDevTicketsPrompt } from '@/lib/prompts';

/* ── Quick push button: spec + tickets in one click ── */
function QuickPushButton({ rec }: { rec: any }) {
  const { state, dispatch } = useApp();
  const [status, setStatus] = useState<'idle' | 'spec' | 'tickets' | 'ready' | 'error'>('idle');
  const [ticketCount, setTicketCount] = useState(0);

  async function run(e: React.MouseEvent) {
    e.stopPropagation();
    if (status !== 'idle') return;
    setStatus('spec');
    try {
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const { system: ss, user: su } = buildSpecPrompt(rec, ctx);
      const { content: sc } = await aiApi.chat(
        [{ role: 'system', content: ss }, { role: 'user', content: su }], 0.0
      );
      const spec = extractJson(sc);
      dispatch({ type: 'SET_SPEC', spec, feature: rec.feature });

      setStatus('tickets');
      const specMd = specToMarkdown(spec);
      const { system: ts, user: tu } = buildDevTicketsPrompt(specMd, 'requirement');
      const { content: tc } = await aiApi.chat(
        [{ role: 'system', content: ts }, { role: 'user', content: tu }], 0.0
      );
      const raw = extractJson(tc);
      const tickets = Array.isArray(raw) ? raw : (raw?.tickets ?? []);
      dispatch({ type: 'SET_DEV_TICKETS', tickets });
      setTicketCount(tickets.length);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }

  const base: React.CSSProperties = {
    fontSize: 11.5, fontWeight: 600, borderRadius: 7, padding: '4px 11px',
    cursor: 'pointer', fontFamily: 'var(--font-body)', border: 'none',
    display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0,
    transition: 'all 0.12s',
  };

  if (status === 'idle') return (
    <button onClick={run} style={{ ...base, background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-border)' }}
      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(91,76,245,0.2)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent-dim)'; }}
    >
      Quick push →
    </button>
  );

  if (status === 'spec') return (
    <span style={{ ...base, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-subtle)', cursor: 'default' }}>
      <span className="spinner" style={{ width: 10, height: 10 }} /> Generating spec…
    </span>
  );

  if (status === 'tickets') return (
    <span style={{ ...base, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-subtle)', cursor: 'default' }}>
      <span className="spinner" style={{ width: 10, height: 10 }} /> Creating tickets…
    </span>
  );

  if (status === 'ready') return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 11.5, color: 'var(--green)', fontWeight: 600 }}>✓ {ticketCount} tickets ready</span>
      <button onClick={e => { e.stopPropagation(); dispatch({ type: 'SET_TAB', tab: 11 }); }}
        style={{ ...base, background: 'var(--green-dim)', color: 'var(--green)', border: '1px solid rgba(5,150,105,0.25)' }}>
        Review →
      </button>
    </span>
  );

  return (
    <button onClick={e => { e.stopPropagation(); setStatus('idle'); }}
      style={{ ...base, background: 'var(--red-dim)', color: 'var(--red)', border: '1px solid rgba(220,38,38,0.25)' }}>
      ✗ Failed — retry
    </button>
  );
}

const TEAM_SIZES = ['Solo (1)', 'Small (2-5)', 'Medium (6-15)', 'Large (16+)'];

const ALL_FRAMEWORKS: Framework[] = ['RICE', 'ICE', 'MoSCoW', 'Kano', 'WeightedScoring', 'Matrix2x2'];

function parseTeamSize(s: string): number {
  if (s.startsWith('Solo')) return 1;
  if (s.startsWith('Small')) return 3;
  if (s.startsWith('Medium')) return 10;
  return 20;
}

function rankClass(rank: number) {
  if (rank === 1) return 'rank-1';
  if (rank === 2) return 'rank-2';
  if (rank === 3) return 'rank-3';
  return 'rank-n';
}

function barColor(rank: number) {
  if (rank === 1) return 'var(--accent)';
  if (rank === 2) return 'var(--green)';
  if (rank === 3) return 'var(--amber)';
  return 'var(--text-muted)';
}

function barWidth(score: number, max: number) {
  return max > 0 ? Math.min(Math.round((score / max) * 100), 100) : 0;
}

function priorityBadge(priority: string) {
  const map: Record<string, string> = {
    High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low', Critical: 'badge-critical',
  };
  return map[priority] || 'badge-medium';
}

function primaryScore(rec: any, fw: Framework): number {
  switch (fw) {
    case 'RICE': return rec.rice_score ?? 0;
    case 'ICE': return rec.ice_score ?? 0;
    case 'MoSCoW': {
      const cat = (rec.moscow_category ?? '').toLowerCase();
      if (cat.startsWith('must')) return 100;
      if (cat.startsWith('should')) return 70;
      if (cat.startsWith('could')) return 40;
      return 10;
    }
    case 'Kano': {
      const cat = (rec.kano_category ?? '').toLowerCase();
      if (cat.startsWith('delight')) return 100;
      if (cat.startsWith('performance')) return 70;
      if (cat.startsWith('basic')) return 40;
      return 20;
    }
    case 'WeightedScoring': return rec.weighted_total ?? 0;
    case 'Matrix2x2': return rec.value_score ?? 0;
  }
}

function scoreBadgeLabel(rec: any, fw: Framework): string {
  switch (fw) {
    case 'RICE': return `${rec.rice_score ?? '—'} RICE`;
    case 'ICE': return `${rec.ice_score ?? '—'} ICE`;
    case 'MoSCoW': return rec.moscow_category ?? 'MoSCoW';
    case 'Kano': return rec.kano_category ?? 'Kano';
    case 'WeightedScoring': return `${rec.weighted_total ?? '—'} pts`;
    case 'Matrix2x2': return rec.quadrant ? rec.quadrant.replace(/_/g, ' ') : '2×2';
  }
}

type CatStyle = { bg: string; color: string; border: string };

const MOSCOW_STYLES: Record<string, CatStyle> = {
  must:   { bg: 'rgba(220,38,38,0.1)',  color: 'var(--red)',      border: 'rgba(220,38,38,0.25)' },
  should: { bg: 'rgba(217,119,6,0.1)', color: 'var(--amber)',    border: 'rgba(217,119,6,0.25)' },
  could:  { bg: 'rgba(8,145,178,0.1)', color: 'var(--cyan)',     border: 'rgba(8,145,178,0.25)' },
  wont:   { bg: 'var(--bg-elevated)',  color: 'var(--text-muted)', border: 'var(--border-default)' },
};

const KANO_STYLES: Record<string, CatStyle> = {
  basic:       { bg: 'rgba(220,38,38,0.1)',  color: 'var(--red)',    border: 'rgba(220,38,38,0.25)' },
  performance: { bg: 'rgba(124,58,237,0.1)', color: 'var(--purple)', border: 'rgba(124,58,237,0.25)' },
  delight:     { bg: 'rgba(13,148,136,0.1)', color: 'var(--cyan)',   border: 'rgba(13,148,136,0.25)' },
  indifferent: { bg: 'var(--bg-elevated)',   color: 'var(--text-muted)', border: 'var(--border-default)' },
};

const MATRIX_STYLES: Record<string, CatStyle> = {
  quick_win:     { bg: 'rgba(5,150,105,0.1)',  color: 'var(--green)',  border: 'rgba(5,150,105,0.25)' },
  major_project: { bg: 'rgba(124,58,237,0.1)', color: 'var(--purple)', border: 'rgba(124,58,237,0.25)' },
  fill_in:       { bg: 'rgba(8,145,178,0.1)',  color: 'var(--cyan)',   border: 'rgba(8,145,178,0.25)' },
  time_sink:     { bg: 'rgba(220,38,38,0.1)',  color: 'var(--red)',    border: 'rgba(220,38,38,0.25)' },
};

function moscowStyle(cat: string): CatStyle {
  const key = Object.keys(MOSCOW_STYLES).find(k => (cat ?? '').toLowerCase().startsWith(k)) ?? 'wont';
  return MOSCOW_STYLES[key];
}

function kanoStyle(cat: string): CatStyle {
  const key = Object.keys(KANO_STYLES).find(k => (cat ?? '').toLowerCase().startsWith(k)) ?? 'indifferent';
  return KANO_STYLES[key];
}

function matrixStyle(quadrant: string): CatStyle {
  return MATRIX_STYLES[quadrant] ?? MATRIX_STYLES['fill_in'];
}

function confidenceColor(c: 'high' | 'medium' | 'low') {
  if (c === 'high') return 'var(--green)';
  if (c === 'medium') return 'var(--amber)';
  return 'var(--border-default)';
}

/* Detect which framework was used to generate existing recs (heuristic on fields present) */
function detectRecsFramework(recs: any[]): Framework | null {
  if (recs.length === 0) return null;
  const r = recs[0];
  if (r.ice_score !== undefined) return 'ICE';
  if (r.moscow_category !== undefined) return 'MoSCoW';
  if (r.kano_category !== undefined) return 'Kano';
  if (r.weighted_total !== undefined) return 'WeightedScoring';
  if (r.quadrant !== undefined) return 'Matrix2x2';
  if (r.rice_score !== undefined) return 'RICE';
  return null;
}

/* ────────────────────────────────────────────────────── */

export default function TabRecommendations() {
  const { state, dispatch } = useApp();
  const [numRecs, setNumRecs] = useState(5);
  const [teamSize, setTeamSize] = useState(TEAM_SIZES[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  const [localFramework, setLocalFramework] = useState<Framework>('RICE');
  const [frameworkReason, setFrameworkReason] = useState('');
  const [frameworkConfidence, setFrameworkConfidence] = useState<'high' | 'medium' | 'low'>('low');
  const [userOverrode, setUserOverrode] = useState(false);
  const [autoFramework, setAutoFramework] = useState<Framework>('RICE');

  useEffect(() => {
    const sel = selectFramework(state.feedbackItems, state.jiraTickets, parseTeamSize(teamSize), numRecs);
    setAutoFramework(sel.framework);
    setFrameworkReason(sel.reason);
    setFrameworkConfidence(sel.confidence);
    if (!userOverrode) {
      setLocalFramework(sel.framework);
      dispatch({ type: 'SET_FRAMEWORK', framework: sel.framework, reason: sel.reason, confidence: sel.confidence });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.feedbackItems, state.jiraTickets, teamSize, numRecs]);

  if (!state.analysisResult) {
    return (
      <div className="animate-fade-up">
        <div className="page-header"><h1>Recommendations</h1></div>
        <div className="empty-state">
          <div className="empty-state-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
            </svg>
          </div>
          <div>
            <div className="empty-state-title">Run an analysis first</div>
            <div className="empty-state-desc">Go to the Analysis tab and click Run Analysis to generate the insights needed here.</div>
          </div>
          <button className="btn-primary" onClick={() => dispatch({ type: 'SET_TAB', tab: 2 })}>
            Go to Analysis
          </button>
        </div>
      </div>
    );
  }

  async function generateRecs() {
    setError(''); setLoading(true);
    try {
      const recs = await runRecommendations(state.analysisResult!, numRecs, teamSize, localFramework);
      dispatch({ type: 'SET_RECS', recs });
      setExpanded(null);
    } catch (e: any) {
      setError(e.message || 'Generation failed');
    } finally {
      setLoading(false);
    }
  }

  const recs: Recommendation[] = state.recommendations;
  const displayFramework = detectRecsFramework(recs) ?? localFramework;
  const maxScore = recs.length > 0 ? Math.max(...recs.map(r => primaryScore(r, displayFramework))) : 100;
  const showBars = ['RICE', 'ICE', 'WeightedScoring', 'Matrix2x2'].includes(displayFramework);

  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>AI Recommendations</h1>
        <p>{FRAMEWORK_LABELS[localFramework]}-scored feature prioritisation grounded in your customer data.</p>
      </div>

      {/* ── Framework banner ───────────────────────────────────────── */}
      <div style={{
        background: 'var(--bg-surface)',
        border: `1.5px solid ${userOverrode ? 'var(--border-default)' : confidenceColor(frameworkConfidence)}`,
        borderRadius: 'var(--radius-lg)',
        padding: '12px 16px',
        marginBottom: 16,
        transition: 'border-color 0.25s',
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{
                fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase',
                color: userOverrode ? 'var(--text-muted)' : confidenceColor(frameworkConfidence),
              }}>
                {userOverrode ? 'Manually selected' : `Auto-selected · ${frameworkConfidence} confidence`}
              </span>
              {userOverrode && (
                <button
                  onClick={() => {
                    setUserOverrode(false);
                    setLocalFramework(autoFramework);
                    dispatch({ type: 'SET_FRAMEWORK', framework: autoFramework, reason: frameworkReason, confidence: frameworkConfidence });
                  }}
                  style={{
                    fontSize: 10, fontWeight: 600, color: 'var(--accent)', background: 'none',
                    border: 'none', cursor: 'pointer', padding: '0 4px', textDecoration: 'underline',
                  }}
                >
                  Reset to recommended
                </button>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <span style={{
                fontSize: 13, fontWeight: 700, color: 'var(--text-primary)',
                fontFamily: 'var(--font-display)', letterSpacing: '-0.02em', flexShrink: 0,
              }}>
                {FRAMEWORK_LABELS[localFramework]}
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                {userOverrode ? FRAMEWORK_DESCRIPTIONS[localFramework] : frameworkReason}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>
              Override:
            </label>
            <select
              className="select"
              value={localFramework}
              onChange={(e) => {
                const fw = e.target.value as Framework;
                setLocalFramework(fw);
                const isOverride = fw !== autoFramework;
                setUserOverrode(isOverride);
                dispatch({
                  type: 'SET_FRAMEWORK',
                  framework: fw,
                  reason: isOverride ? FRAMEWORK_DESCRIPTIONS[fw] : frameworkReason,
                  confidence: isOverride ? 'low' : frameworkConfidence,
                });
              }}
              style={{ fontSize: 12, padding: '4px 8px', minWidth: 148 }}
            >
              {ALL_FRAMEWORKS.map(fw => (
                <option key={fw} value={fw}>
                  {FRAMEWORK_LABELS[fw]}{fw === autoFramework ? ' ✓' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── Config card ────────────────────────────────────────────── */}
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
            {loading
              ? `Generating ${FRAMEWORK_LABELS[localFramework]}-scored recommendations…`
              : `Generate ${FRAMEWORK_LABELS[localFramework]} Recommendations`}
          </span>
          {loading && <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~20 seconds</span>}
        </button>
      </div>

      {/* ── Results ────────────────────────────────────────────────── */}
      {recs.length > 0 && (
        <div className="stagger animate-fade-up">

          {/* One-line summary bar */}
          {recs[0] && (
            <div style={{
              padding: '11px 16px', marginBottom: 12,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5,
            }}>
              <strong style={{ color: 'var(--text-primary)' }}>Top priority: {(recs[0] as any).feature}</strong>
              {(recs[0] as any).description && (
                <span> — {((recs[0] as any).description as string).slice(0, 100)}{((recs[0] as any).description as string).length > 100 ? '…' : ''}</span>
              )}
              {(recs[0] as any).rice_score && (
                <span style={{ marginLeft: 8, fontWeight: 700, color: 'var(--accent)' }}>
                  RICE {(recs[0] as any).rice_score}
                </span>
              )}
            </div>
          )}

          {/* Status bar */}
          <div className="ai-status-bar">
            <span style={{
              width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
              background: 'var(--green)', display: 'inline-block',
            }} className="pulse-green" />
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>AI analysis complete</strong>
              {' '}— {recs.length} features ranked
              {' · Framework: '}
              <strong style={{ color: 'var(--accent)' }}>{FRAMEWORK_LABELS[displayFramework]}</strong>
              {(displayFramework === 'RICE' || displayFramework === 'ICE' || displayFramework === 'WeightedScoring') && (
                <> · Top score: <strong style={{ color: 'var(--accent)' }}>{maxScore}</strong></>
              )}
              {(recs as any[]).some(r => r.rice_data_source?.is_assumption) && (
                <span style={{ marginLeft: 10, fontSize: 10.5, color: 'var(--amber)', fontWeight: 600 }}>
                  ⚠ Some values are assumptions
                </span>
              )}
            </span>
          </div>

          {/* RICE assumption notice */}
          {displayFramework === 'RICE' && (recs as any[]).some(r => r.rice_data_source?.is_assumption) && (
            <div style={{
              background: 'rgba(245,166,35,0.08)', border: '1px solid rgba(245,166,35,0.3)',
              borderRadius: 10, padding: '10px 14px', marginBottom: 12, fontSize: 12.5, color: 'var(--amber)',
            }}>
              <strong>RICE data quality notice:</strong> Some inputs could not be derived from your feedback data.
              These are marked <code style={{ background: 'rgba(245,166,35,0.15)', padding: '1px 5px', borderRadius: 4 }}>[Assumption]</code> in the expanded view.
            </div>
          )}

          {/* Leaderboard */}
          <div style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)', padding: '16px 20px', marginBottom: 16,
            boxShadow: 'var(--shadow-xs)',
          }}>
            <div style={{
              fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 14,
            }}>
              {FRAMEWORK_LABELS[displayFramework]} Leaderboard
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(recs as any[]).map((rec, i) => {
                const rank = rec.rank || i + 1;
                const score = primaryScore(rec, displayFramework);
                const width = barWidth(score, maxScore);
                return (
                  <div key={i}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {rec.feature}
                      </span>
                      {displayFramework === 'MoSCoW' ? (
                        <span style={{
                          fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                          ...moscowStyle(rec.moscow_category ?? ''),
                        }}>
                          {rec.moscow_category ?? '—'}
                        </span>
                      ) : displayFramework === 'Kano' ? (
                        <span style={{
                          fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                          ...kanoStyle(rec.kano_category ?? ''),
                        }}>
                          {rec.kano_category ?? '—'}
                        </span>
                      ) : displayFramework === 'Matrix2x2' ? (
                        <span style={{
                          fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                          ...matrixStyle(rec.quadrant ?? ''),
                        }}>
                          {(rec.quadrant ?? '—').replace(/_/g, ' ')}
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, fontWeight: 700, color: barColor(rank) }}>{score}</span>
                      )}
                    </div>
                    {showBars && (
                      <div className="rice-track">
                        <div
                          className={`rice-fill delay-${Math.min(i, 5)}`}
                          style={{ width: `${width}%`, background: barColor(rank) }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cards heading */}
          <div style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 10,
          }}>
            Top {recs.length} Recommendations
          </div>

          {/* Recommendation cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(recs as any[]).map((rec, i) => {
              const rank = rec.rank || i + 1;
              const isOpen = expanded === i;
              const score = primaryScore(rec, displayFramework);
              const width = barWidth(score, maxScore);
              const badgeLabel = scoreBadgeLabel(rec, displayFramework);

              const catStyle: CatStyle | null =
                displayFramework === 'MoSCoW' ? moscowStyle(rec.moscow_category ?? '') :
                displayFramework === 'Kano' ? kanoStyle(rec.kano_category ?? '') :
                displayFramework === 'Matrix2x2' ? matrixStyle(rec.quadrant ?? '') :
                null;

              return (
                <div key={i}
                  className={`rec-card${isOpen ? ' expanded' : ''}${rec.is_negative_recommendation ? ' negative-rec' : ''}`}
                  style={rec.is_negative_recommendation ? { opacity: 0.85, borderLeft: '3px solid var(--red)' } : undefined}
                >
                  <button
                    style={{
                      width: '100%', textAlign: 'left', padding: '16px 20px',
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                    }}
                    onClick={() => setExpanded(isOpen ? null : i)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 28, height: 28, borderRadius: 8, fontSize: 12, fontWeight: 800,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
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
                        <QuickPushButton rec={rec} />
                        {catStyle ? (
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 6, ...catStyle }}>
                            {badgeLabel}
                          </span>
                        ) : (
                          <span style={{
                            fontSize: 11, fontWeight: 700,
                            background: 'var(--accent-dim)', color: 'var(--accent)',
                            border: '1px solid var(--accent-border)',
                            padding: '3px 10px', borderRadius: 100,
                          }}>
                            {badgeLabel}
                          </span>
                        )}
                        <span style={{
                          fontSize: 9, color: 'var(--text-muted)', transition: 'transform 0.22s',
                          display: 'inline-block', transform: isOpen ? 'rotate(180deg)' : 'none',
                        }}>▼</span>
                      </div>
                    </div>

                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.55 }}>
                      {rec.description}
                    </p>
                    <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                      {rec.estimated_time}{rec.estimated_time && rec.reasoning ? ' · ' : ''}{rec.reasoning}
                    </p>

                    {showBars && (
                      <div className="rice-track" style={{ marginTop: 10 }}>
                        <div
                          className={`rice-fill delay-${Math.min(i, 5)}`}
                          style={{ width: `${width}%`, background: barColor(rank) }}
                        />
                      </div>
                    )}
                  </button>

                  {isOpen && (
                    <div className="section-body-enter" style={{
                      borderTop: '1px solid var(--border-subtle)',
                      padding: '16px 20px',
                      background: 'var(--bg-raised)',
                    }}>
                      {rec.is_negative_recommendation && (
                        <div style={{
                          background: 'rgba(255,71,87,0.06)', border: '1px solid rgba(255,71,87,0.35)',
                          borderRadius: 8, padding: '10px 14px', marginBottom: 12,
                        }}>
                          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--red)', marginBottom: 4 }}>
                            ✗ Do NOT Build Now
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                            {rec.reasoning}
                          </div>
                        </div>
                      )}

                      {!rec.is_negative_recommendation && displayFramework === 'RICE' && (rec.is_backlog_candidate || rec.rice_score < 50) && (
                        <div style={{
                          background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
                          borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: 'var(--text-muted)',
                        }}>
                          <strong style={{ color: 'var(--text-secondary)' }}>Backlog candidate</strong> — RICE score below 50.
                          {rec.backlog_reason && <span> {rec.backlog_reason}</span>}
                        </div>
                      )}

                      {/* Framework-specific metric boxes */}
                      {displayFramework === 'RICE' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 12 }}>
                          {[
                            { label: 'Reach', val: rec.reach, source: rec.rice_data_source?.reach_source },
                            { label: 'Impact', val: rec.impact, source: rec.rice_data_source?.impact_source },
                            { label: 'Confidence', val: `${Math.round((rec.confidence ?? 0) * 100)}%`, source: rec.rice_data_source?.confidence_source },
                            { label: 'Effort (mo)', val: rec.effort, source: rec.rice_data_source?.effort_source },
                          ].map((m) => (
                            <div key={m.label} className="rice-stat-box" title={m.source || ''}>
                              <div className="rice-stat-val">{m.val ?? '—'}</div>
                              <div className="rice-stat-label">{m.label}</div>
                              {m.source && (
                                <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.3, textAlign: 'center' }}>
                                  {m.source.toLowerCase().includes('assumption')
                                    ? <span style={{ color: 'var(--amber)' }}>⚠ Assumption</span>
                                    : <span style={{ color: 'var(--green)' }}>✓ Data-derived</span>}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {displayFramework === 'ICE' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 12 }}>
                          {[
                            { label: 'Impact', val: rec.impact_score ?? rec.impact },
                            { label: 'Confidence', val: rec.confidence_score ?? Math.round((rec.confidence ?? 0) * 10) },
                            { label: 'Ease', val: rec.ease },
                            { label: 'ICE Score', val: rec.ice_score },
                          ].map((m) => (
                            <div key={m.label} className="rice-stat-box">
                              <div className="rice-stat-val">{m.val ?? '—'}</div>
                              <div className="rice-stat-label">{m.label}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {displayFramework === 'MoSCoW' && (
                        <div style={{ marginBottom: 12 }}>
                          <div style={{
                            display: 'inline-flex', alignItems: 'center',
                            padding: '7px 14px', borderRadius: 8, marginBottom: 10,
                            ...moscowStyle(rec.moscow_category ?? ''),
                          }}>
                            <span style={{ fontSize: 15, fontWeight: 800, fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
                              {rec.moscow_category ?? '—'}
                            </span>
                          </div>
                          {rec.priority_rationale && (
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                              {rec.priority_rationale}
                            </div>
                          )}
                        </div>
                      )}

                      {displayFramework === 'Kano' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 12 }}>
                          {[
                            { label: 'Category', val: rec.kano_category },
                            { label: 'Satisfaction Δ', val: rec.user_satisfaction_delta },
                            { label: 'Impl. Cost', val: rec.implementation_cost },
                          ].map((m) => (
                            <div key={m.label} className="rice-stat-box">
                              <div className="rice-stat-val" style={{ fontSize: m.label === 'Category' ? 13 : undefined }}>{m.val ?? '—'}</div>
                              <div className="rice-stat-label">{m.label}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {displayFramework === 'WeightedScoring' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 12 }}>
                          {[
                            { label: 'Value', val: rec.value_score },
                            { label: 'Risk', val: rec.risk_score },
                            { label: 'Strategic Fit', val: rec.strategic_fit },
                            { label: 'Total', val: rec.weighted_total },
                          ].map((m) => (
                            <div key={m.label} className="rice-stat-box">
                              <div className="rice-stat-val">{m.val ?? '—'}</div>
                              <div className="rice-stat-label">{m.label}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {displayFramework === 'Matrix2x2' && (
                        <div style={{ marginBottom: 12 }}>
                          {rec.quadrant && (
                            <div style={{
                              display: 'inline-flex', alignItems: 'center',
                              padding: '6px 12px', borderRadius: 8, marginBottom: 10,
                              ...matrixStyle(rec.quadrant),
                            }}>
                              <span style={{ fontSize: 13, fontWeight: 700, textTransform: 'capitalize' }}>
                                {rec.quadrant.replace(/_/g, ' ')}
                              </span>
                            </div>
                          )}
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                            {[
                              { label: 'Value Score', val: rec.value_score },
                              { label: 'Effort Score', val: rec.effort_score },
                            ].map((m) => (
                              <div key={m.label} className="rice-stat-box">
                                <div className="rice-stat-val">{m.val ?? '—'}</div>
                                <div className="rice-stat-label">{m.label}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* RICE data sources */}
                      {displayFramework === 'RICE' && rec.rice_data_source && (
                        <div style={{
                          fontSize: 11, color: 'var(--text-muted)', background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)', borderRadius: 7,
                          padding: '8px 10px', marginBottom: 10,
                        }}>
                          <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>
                            RICE Data Sources
                          </div>
                          {(['reach_source', 'impact_source', 'confidence_source', 'effort_source'] as const).map((key) => {
                            const val = rec.rice_data_source?.[key];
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
                          <strong style={{ color: 'var(--red)' }}>Business impact:</strong>{' '}{rec.business_impact}
                        </p>
                      )}

                      {rec.revenue_impact && (
                        <div style={{ marginBottom: 10, border: '1px solid var(--border-subtle)', borderRadius: 8, overflow: 'hidden' }}>
                          <div style={{
                            fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase',
                            padding: '6px 12px', background: 'var(--bg-elevated)', color: 'var(--text-muted)',
                            borderBottom: '1px solid var(--border-subtle)',
                          }}>Revenue Impact Analysis</div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                            <div style={{ padding: '10px 12px', borderRight: '1px solid var(--border-subtle)', background: 'rgba(0,229,160,0.05)' }}>
                              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--green)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>✓ If Fixed</div>
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{rec.revenue_impact.revenue_if_fixed}</div>
                            </div>
                            <div style={{ padding: '10px 12px', background: 'rgba(255,71,87,0.04)' }}>
                              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--red)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>✗ If Ignored</div>
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{rec.revenue_impact.revenue_if_ignored}</div>
                            </div>
                          </div>
                          {rec.revenue_impact.roi_statement && (
                            <div style={{ padding: '8px 12px', fontSize: 12, fontWeight: 600, color: 'var(--accent)', background: 'var(--accent-dim)', borderTop: '1px solid var(--border-subtle)' }}>
                              → {rec.revenue_impact.roi_statement}
                            </div>
                          )}
                          {rec.revenue_impact.confidence && (
                            <div style={{ padding: '4px 12px 6px', fontSize: 10.5, color: 'var(--text-muted)' }}>
                              Estimate confidence: {rec.revenue_impact.confidence}
                            </div>
                          )}
                        </div>
                      )}

                      {rec.confidence_explanation && (
                        <div style={{ marginBottom: 10, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 7, padding: '8px 12px' }}>
                          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)', marginBottom: 4 }}>
                            Why {Math.round((rec.confidence ?? 0) * 100)}% Confidence
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{rec.confidence_explanation}</div>
                        </div>
                      )}

                      {rec.roi_vs_alternatives && (
                        <div style={{ marginBottom: 10, background: 'var(--accent-dim)', border: '1px solid var(--accent-border)', borderRadius: 7, padding: '8px 12px' }}>
                          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)', marginBottom: 4 }}>
                            ROI vs Alternatives
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{rec.roi_vs_alternatives}</div>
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

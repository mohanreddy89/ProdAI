'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { runAnalysis } from '@/lib/pipeline/runAnalysis';

/* ── Quote card for signal-first view ── */
function SignalCard({ text, source, severity, count }: {
  text: string; source?: string; severity?: string; count?: number;
}) {
  const severityColor: Record<string, string> = {
    Critical: 'var(--red)', High: 'var(--amber)', Medium: 'var(--accent)', Low: 'var(--text-muted)',
  };
  const borderColor = severity ? (severityColor[severity] || 'var(--border-subtle)') : 'var(--border-subtle)';
  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-subtle)',
      borderLeft: `3px solid ${borderColor}`,
      borderRadius: 8, padding: '12px 14px',
    }}>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, fontStyle: 'italic', marginBottom: 6 }}>
        "{text}"
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {source && (
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>— {source}</span>
        )}
        {severity && (
          <span style={{
            fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 99,
            background: `${severityColor[severity] || 'var(--text-muted)'}18`,
            color: severityColor[severity] || 'var(--text-muted)',
          }}>
            {severity}
          </span>
        )}
        {count && count > 1 && (
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{count}× mentioned</span>
        )}
      </div>
    </div>
  );
}

/* ── Signal-first results view ── */
function SignalFirstView({ r, arr, dispatch }: { r: any; arr: (v: unknown) => unknown[]; dispatch: any }) {
  const [fullBreakdown, setFullBreakdown] = useState(false);

  const painPoints  = arr(r.top_pain_points).slice(0, 3);
  const featureReqs = arr(r.top_feature_requests).slice(0, 3);

  const severityColor: Record<string, string> = {
    Critical: 'var(--red)', High: 'var(--amber)', Medium: 'var(--accent)', Low: 'var(--text-muted)',
  };

  return (
    <div className="animate-fade-up">

      {/* Low data warning */}
      {(r as any).not_enough_data && (
        <div style={{ marginBottom: 16, background: 'var(--amber-dim)', border: '1px solid rgba(245,166,35,0.4)', borderRadius: 10, padding: '12px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--amber)', marginBottom: 4 }}>
            ⚠ Low data volume
          </div>
          <div style={{ fontSize: 13, color: 'var(--amber)' }}>
            Fewer than 3 feedback items — add more for higher confidence.
          </div>
        </div>
      )}

      {/* Page intent */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', fontFamily: 'var(--font-display)', marginBottom: 4 }}>
          Here's what your customers are telling you
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
          {(r as any).data_confidence !== undefined && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 10,
              fontSize: 11.5, fontWeight: 700,
              color: (r as any).data_confidence >= 70 ? 'var(--green)' : (r as any).data_confidence >= 40 ? 'var(--amber)' : 'var(--red)',
            }}>
              {(r as any).data_confidence}% confidence ·
            </span>
          )}
          {(r as any).data_confidence_reason || 'Analysis complete'}
        </div>
      </div>

      {/* SECTION A — NEEDS ATTENTION */}
      {painPoints.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--red)' }}>
              NEEDS ATTENTION
            </span>
            <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>top pain points</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {painPoints.map((p: any, i: number) => {
              const text     = typeof p === 'string' ? p : (p.quote || p.evidence || p.issue || String(p));
              const source   = typeof p === 'object' ? (p.source || p.customer || undefined) : undefined;
              const severity = typeof p === 'object' ? p.severity : undefined;
              const count    = typeof p === 'object' ? p.mention_count : undefined;
              return <SignalCard key={i} text={text} source={source} severity={severity} count={count} />;
            })}
          </div>
        </div>
      )}

      {/* SECTION B — FEATURE SIGNALS */}
      {featureReqs.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--green)' }}>
              FEATURE SIGNALS
            </span>
            <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>what they want</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {featureReqs.map((f: any, i: number) => {
              const text   = typeof f === 'string' ? f : (f.quote || f.request || f.feature || String(f));
              const source = typeof f === 'object' ? (f.source || undefined) : undefined;
              const count  = typeof f === 'object' ? f.mention_count : undefined;
              return <SignalCard key={i} text={text} source={source} count={count} />;
            })}
          </div>
        </div>
      )}

      {/* SECTION C — FULL BREAKDOWN (collapsed) */}
      <div style={{
        border: '1px solid var(--border-subtle)', borderRadius: 10, overflow: 'hidden',
      }}>
        <button
          onClick={() => setFullBreakdown(v => !v)}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 16px', background: 'var(--bg-elevated)',
            border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-raised)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-elevated)'; }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
              FULL BREAKDOWN
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              {arr(r.key_themes).length} themes · {arr(r.top_pain_points).length} pain points · sentiment
            </span>
          </div>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', transition: 'transform 0.2s', display: 'inline-block', transform: fullBreakdown ? 'rotate(180deg)' : 'none' }}>▼</span>
        </button>

        {fullBreakdown && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Key themes */}
            {arr(r.key_themes).length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8 }}>Key Themes</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {arr(r.key_themes).map((t: any, i: number) => <Bullet key={i} color="var(--accent)" text={typeof t === 'string' ? t : String(t)} />)}
                </ul>
              </div>
            )}

            {/* All pain points */}
            {arr(r.top_pain_points).length > 3 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--red)', marginBottom: 8 }}>All Pain Points</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {arr(r.top_pain_points).slice(3).map((p: any, i: number) => {
                    const text = typeof p === 'string' ? p : (p.issue || String(p));
                    const sev = typeof p === 'object' ? p.severity : null;
                    return (
                      <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                        <span style={{ color: 'var(--red)', marginTop: 1, flexShrink: 0 }}>▸</span>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{text}</span>
                        {sev && (
                          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 100, flexShrink: 0, background: `${severityColor[sev] || 'var(--text-muted)'}22`, color: severityColor[sev] || 'var(--text-muted)' }}>{sev}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Critical issues */}
            {arr((r as any).critical_issues).length > 0 && (
              <div style={{ background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.25)', borderRadius: 8, padding: '10px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--red)', marginBottom: 6 }}>Critical Issues</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {arr((r as any).critical_issues).map((item: any, i: number) => (
                    <Bullet key={i} color="var(--red)" text={typeof item === 'string' ? item : String(item)} />
                  ))}
                </ul>
              </div>
            )}

            {/* Sentiment */}
            {r.sentiment_breakdown && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>Sentiment</div>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {Object.entries(r.sentiment_breakdown).map(([k, v]) => {
                    const colorMap: Record<string, string> = { positive: 'var(--green)', negative: 'var(--red)', mixed: 'var(--amber)', neutral: 'var(--text-muted)' };
                    return (
                      <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: colorMap[k] || 'var(--text-muted)' }} />
                        <span style={{ fontSize: 13, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{k}:</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{v as number}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Urgent items */}
            {arr(r.urgent_items).length > 0 && (
              <div style={{ background: 'var(--amber-dim)', border: '1px solid rgba(245,166,35,0.3)', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: 'var(--amber)' }}>
                <strong>Urgent:</strong> {arr(r.urgent_items).join(' · ')}
              </div>
            )}

            {/* View in full Analysis tab */}
            <button
              onClick={() => dispatch({ type: 'SET_TAB', tab: 2 })}
              style={{
                alignSelf: 'flex-start', fontSize: 12, fontWeight: 600, color: 'var(--accent)',
                background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
                borderRadius: 7, padding: '6px 12px', cursor: 'pointer', fontFamily: 'var(--font-body)',
              }}
            >
              Deep analysis →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const ANALYSIS_TYPES = [
  { value: 'feature_requests', label: 'Feature Requests' },
  { value: 'pain_points', label: 'Pain Points' },
  { value: 'comprehensive', label: 'Comprehensive' },
] as const;

function Bullet({ color, text }: { color: string; text: string }) {
  return (
    <li style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
      <span style={{ color, marginTop: 1, flexShrink: 0 }}>▸</span>
      {text}
    </li>
  );
}

export default function TabAnalysis() {
  const { state, dispatch } = useApp();
  const [analysisType, setAnalysisType] = useState<'feature_requests' | 'pain_points' | 'comprehensive'>('comprehensive');
  const [analysisName, setAnalysisName] = useState(`Analysis ${new Date().toLocaleDateString()}`);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const total = state.feedbackItems.length + state.jiraTickets.length;

  const arr = (v: unknown): unknown[] => Array.isArray(v) ? v : (typeof v === 'string' && v ? [v] : []);

  async function handleRunAnalysis() {
    setError(''); setLoading(true);
    try {
      const result = await runAnalysis(state.feedbackItems, state.jiraTickets, analysisType);
      dispatch({ type: 'SET_ANALYSIS', result });
      dispatch({ type: 'SET_ANALYSIS_NAME', name: analysisName });
    } catch (e: any) {
      setError(e.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  }

  if (total === 0) {
    return (
      <div className="animate-fade-up">
        <div className="page-header">
          <h1>AI Analysis</h1>
          <p>Surface themes, pain points, and priorities from your customer data</p>
        </div>
        <div className="empty-state">
          <div className="empty-state-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
              <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
            </svg>
          </div>
          <div>
            <div className="empty-state-title">No data to analyse yet</div>
            <div className="empty-state-desc">
              Add customer feedback or Jira tickets in Input Data, then run AI analysis to surface themes, pain points, and strategic priorities.
            </div>
          </div>
          <button className="btn-primary" onClick={() => dispatch({ type: 'SET_TAB', tab: 1 })}>
            Go to Input Data
          </button>
        </div>
      </div>
    );
  }

  const r = state.analysisResult;

  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>AI Analysis</h1>
        <p>AI-powered analysis of your product feedback</p>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Feedback Items', val: state.feedbackItems.length, color: 'var(--accent)' },
          { label: 'Jira Tickets', val: state.jiraTickets.length, color: 'var(--amber)' },
          { label: 'Total Items', val: total, color: 'var(--green)' },
        ].map((k) => (
          <div key={k.label} className="card" style={{ textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: k.color, opacity: 0.7 }} />
            <div style={{
              fontFamily: 'var(--font-display)',
              fontSize: 32, fontWeight: 800,
              color: k.color,
              letterSpacing: '-0.03em',
              lineHeight: 1,
            }}>{k.val}</div>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginTop: 6 }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* Config & run */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          <div>
            <label className="label">Analysis Type</label>
            <select className="select" value={analysisType}
              onChange={(e) => setAnalysisType(e.target.value as typeof analysisType)}>
              {ANALYSIS_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Name (for saving)</label>
            <input className="input" value={analysisName} onChange={(e) => setAnalysisName(e.target.value)} />
          </div>
        </div>

        {error && (
          <div style={{
            background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.3)', color: 'var(--red)',
            fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
          }}>
            <span>{error}</span>
            <button
              onClick={handleRunAnalysis}
              style={{ flexShrink: 0, fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 6, border: '1px solid rgba(255,71,87,0.4)', background: 'transparent', color: 'var(--red)', cursor: 'pointer' }}
            >
              Retry
            </button>
          </div>
        )}

        <button className="btn-primary" onClick={handleRunAnalysis} disabled={loading}
          style={{ width: '100%', justifyContent: 'center', flexDirection: 'column', gap: 2, padding: loading ? '10px 16px' : undefined }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {loading && <span className="spinner" />}
            {loading ? 'Analysing…' : 'Run Analysis'}
          </span>
          {loading && (
            <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~15 seconds · up to 3 retries on failure</span>
          )}
        </button>
      </div>

      {/* ── Signal-first results ── */}
      {r && (
        <SignalFirstView r={r} arr={arr} dispatch={dispatch} />
      )}
    </div>
  );
}

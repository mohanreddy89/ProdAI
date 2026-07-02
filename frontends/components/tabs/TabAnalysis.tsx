'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { aiApi } from '@/lib/api';
import { feedbackContextStr, buildAnalysisPrompt, extractJson } from '@/lib/prompts';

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

  // Safe array helper — Cerebras sometimes returns a string instead of an array
  const arr = (v: unknown): unknown[] => Array.isArray(v) ? v : (typeof v === 'string' && v ? [v] : []);

  async function runAnalysis() {
    setError(''); setLoading(true);
    try {
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const { system, user } = buildAnalysisPrompt(ctx, analysisType);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }],
        0.0
      );
      const raw = extractJson(content);
      // Normalize all array fields — Cerebras sometimes returns a string instead of an
      // array, which causes .map() to throw and crashes the whole page (no error boundary).
      const toArr = (v: unknown, splitComma = false): unknown[] => {
        if (Array.isArray(v)) return v;
        if (typeof v === 'string') return splitComma ? v.split(',').map(s => s.trim()).filter(Boolean) : (v ? [v] : []);
        return [];
      };
      const result = {
        ...raw,
        key_themes: toArr(raw.key_themes, true),
        critical_issues: toArr(raw.critical_issues),
        top_pain_points: toArr(raw.top_pain_points),
        top_feature_requests: toArr(raw.top_feature_requests),
        strategic_insights: toArr(raw.strategic_insights),
        urgent_items: toArr(raw.urgent_items),
      };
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

  // Confidence badge colour
  function confidenceColor(score: number): string {
    if (score >= 70) return 'var(--green)';
    if (score >= 40) return 'var(--amber)';
    return 'var(--red)';
  }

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
              onClick={runAnalysis}
              style={{ flexShrink: 0, fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 6, border: '1px solid rgba(255,71,87,0.4)', background: 'transparent', color: 'var(--red)', cursor: 'pointer' }}
            >
              Retry
            </button>
          </div>
        )}

        <button className="btn-primary" onClick={runAnalysis} disabled={loading}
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

      {/* Results */}
      {r && (
        <div className="animate-fade-up">
          {/* Not enough data warning */}
          {(r as any).not_enough_data && (
            <div style={{
              marginBottom: 16, background: 'var(--amber-dim)', border: '1px solid rgba(245,166,35,0.4)',
              borderRadius: 10, padding: '12px 16px',
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--amber)', marginBottom: 4 }}>
                ⚠ Low Data Volume
              </div>
              <div style={{ fontSize: 13, color: 'var(--amber)' }}>
                Fewer than 3 feedback items — insights may be unreliable. Add more feedback for higher confidence analysis.
              </div>
            </div>
          )}

          {/* Confidence badge */}
          {(r as any).data_confidence !== undefined && (
            <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 10,
                padding: '8px 14px 8px 10px', borderRadius: 10,
                background: `${confidenceColor((r as any).data_confidence)}0d`,
                border: `1px solid ${confidenceColor((r as any).data_confidence)}30`,
              }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 8, flexShrink: 0,
                  background: `${confidenceColor((r as any).data_confidence)}18`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <span style={{
                    fontSize: 15, fontWeight: 800,
                    color: confidenceColor((r as any).data_confidence),
                    fontFamily: 'var(--font-display)',
                    letterSpacing: '-0.04em',
                  }}>
                    {(r as any).data_confidence}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <span style={{
                    fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: confidenceColor((r as any).data_confidence), opacity: 0.65,
                  }}>
                    Data
                  </span>
                  <span style={{
                    fontSize: 12, fontWeight: 700, letterSpacing: '-0.01em',
                    color: confidenceColor((r as any).data_confidence),
                  }}>
                    Confidence
                  </span>
                </div>
              </div>
              {(r as any).data_confidence_reason && (
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5, maxWidth: 340 }}>
                  {(r as any).data_confidence_reason}
                </span>
              )}
            </div>
          )}

          <div className="summary-card">{r.summary}</div>

          {/* Critical Issues banner */}
          {arr((r as any).critical_issues).length > 0 && (
            <div style={{
              marginBottom: 16,
              background: 'var(--red-dim)',
              border: '1px solid rgba(255,71,87,0.35)',
              borderRadius: 10,
              padding: '12px 16px',
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--red)', marginBottom: 8 }}>
                🚨 Critical Issues — Fix First
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                {arr((r as any).critical_issues).map((item: any, i: number) => (
                  <Bullet key={i} color="var(--red)" text={typeof item === 'string' ? item : String(item)} />
                ))}
              </ul>
            </div>
          )}

          {/* Impact Tiers */}
          {(r as any).impact_tiers && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="section-title">Impact Tiers</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { key: 'tier1_critical', label: 'Tier 1 — Critical (Revenue/Crash)', color: 'var(--red)' },
                  { key: 'tier2_high', label: 'Tier 2 — High (Core Broken)', color: 'var(--amber)' },
                  { key: 'tier3_medium', label: 'Tier 3 — Medium (Performance/UX)', color: 'var(--accent)' },
                  { key: 'tier4_low', label: 'Tier 4 — Low (Cosmetic/Nice-to-have)', color: 'var(--text-muted)' },
                ].map(({ key, label, color }) => {
                  const items: string[] = (r as any).impact_tiers[key] || [];
                  if (items.length === 0) return null;
                  return (
                    <div key={key}>
                      <div style={{ fontSize: 11, fontWeight: 700, color, marginBottom: 4, letterSpacing: '0.04em' }}>{label}</div>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                        {items.map((item, i) => <Bullet key={i} color={color} text={item} />)}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card">
                <div className="section-title">Key Themes</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {arr(r.key_themes).map((t: any, i: number) => <Bullet key={i} color="var(--accent)" text={typeof t === 'string' ? t : String(t)} />)}
                </ul>
              </div>
              <div className="card">
                <div className="section-title">Top Pain Points</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {arr(r.top_pain_points).map((p: any, i: number) => {
                    const text = typeof p === 'string' ? p : p.issue;
                    const severity = typeof p === 'object' ? p.severity : null;
                    const impact = typeof p === 'object' ? p.business_impact : null;
                    const severityColor: Record<string, string> = { Critical: 'var(--red)', High: 'var(--amber)', Medium: 'var(--accent)', Low: 'var(--text-muted)' };
                    return (
                      <li key={i} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                          <span style={{ color: 'var(--red)', marginTop: 1, flexShrink: 0 }}>▸</span>
                          <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{text}</span>
                          {severity && (
                            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 100, flexShrink: 0, background: `${severityColor[severity]}22`, color: severityColor[severity] || 'var(--text-muted)' }}>
                              {severity}
                            </span>
                          )}
                        </div>
                        {impact && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 20 }}>{impact}</div>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card">
                <div className="section-title">Feature Requests</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {arr(r.top_feature_requests).map((f: any, i: number) => <Bullet key={i} color="var(--green)" text={typeof f === 'string' ? f : String(f)} />)}
                </ul>
              </div>
              <div className="card">
                <div className="section-title">Strategic Insights</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {arr(r.strategic_insights).map((s: any, i: number) => <Bullet key={i} color="var(--amber)" text={typeof s === 'string' ? s : String(s)} />)}
                </ul>
              </div>
            </div>
          </div>

          {/* Co-location clusters — surfaces with multiple issues = engineering investigation candidates */}
          {(r as any).co_location_clusters?.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--amber)' }}>⬡</span> Co-location Clusters
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                  — surfaces with 2+ issues are candidates for a single combined fix
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(r as any).co_location_clusters.map((cluster: any, i: number) => {
                  const severityColor: Record<string, string> = { Critical: 'var(--red)', High: 'var(--amber)', Medium: 'var(--accent)', Low: 'var(--text-muted)' };
                  const clr = severityColor[cluster.severity] || 'var(--text-muted)';
                  return (
                    <div key={i} style={{ borderLeft: `3px solid ${clr}`, paddingLeft: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: clr }}>{cluster.surface}</span>
                        {cluster.combined_investigation_candidate && (
                          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 100, background: 'rgba(245,166,35,0.12)', color: 'var(--amber)', border: '1px solid rgba(245,166,35,0.3)' }}>
                            Combined investigation
                          </span>
                        )}
                        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)' }}>{cluster.issues?.length || 0} issues</span>
                      </div>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                        {(cluster.issues || []).map((issue: string, j: number) => (
                          <Bullet key={j} color={clr} text={issue} />
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Spike detection */}
          {(r as any).spike_detection?.length > 0 && (
            <div className="card" style={{ marginBottom: 16, borderLeft: '3px solid #7C3AED' }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#7C3AED' }}>📈</span> Spike Detection
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                  — issue clusters that may have been triggered by a recent release or change
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(r as any).spike_detection.map((spike: any, i: number) => (
                  <div key={i} style={{ background: 'rgba(124,58,237,0.06)', borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: '#7C3AED' }}>{spike.pattern}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 100, background: 'rgba(124,58,237,0.12)', color: '#7C3AED', border: '1px solid rgba(124,58,237,0.25)' }}>
                        {spike.confidence} confidence
                      </span>
                    </div>
                    {spike.suspected_trigger && (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, color: '#7C3AED' }}>Suspected trigger: </span>{spike.suspected_trigger}
                      </div>
                    )}
                    {spike.affected_issues?.length > 0 && (
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        Affected: {spike.affected_issues.join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Silent critical issues */}
          {(r as any).silent_critical_issues?.length > 0 && (
            <div className="card" style={{ marginBottom: 16, borderLeft: '3px solid var(--red)' }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--red)' }}>🔇</span> Silent Critical Issues
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                  — low feedback volume but high severity; do NOT wait for more reports
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(r as any).silent_critical_issues.map((sci: any, i: number) => (
                  <div key={i} style={{ background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.25)', borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--red)', marginBottom: 3 }}>{sci.issue}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>{sci.why_silent}</div>
                    {sci.recommended_action && (
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--red)' }}>→ {sci.recommended_action}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Conflicting feedback */}
          {(r as any).conflicting_feedback?.length > 0 && (
            <div className="card" style={{ marginBottom: 16, borderLeft: '3px solid var(--amber)' }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--amber)' }}>⚖</span> Conflicting Feedback
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                  — users disagree; segment before acting
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(r as any).conflicting_feedback.map((cf: any, i: number) => (
                  <div key={i} style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ padding: '8px 12px', background: 'var(--amber-dim)', fontSize: 12.5, fontWeight: 700, color: 'var(--amber)' }}>
                      {cf.feature_or_area}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
                      <div style={{ padding: '8px 12px', borderRight: '1px solid var(--border-subtle)' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--green)', marginBottom: 3 }}>SOME USERS LOVE IT</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{cf.pro_signal}</div>
                      </div>
                      <div style={{ padding: '8px 12px' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--red)', marginBottom: 3 }}>OTHERS DISLIKE IT</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{cf.con_signal}</div>
                      </div>
                    </div>
                    {cf.recommendation && (
                      <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border-subtle)', fontSize: 12, color: 'var(--amber)', fontWeight: 600 }}>
                        → {cf.recommendation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Duplicate issues — merged feedback items */}
          {(r as any).duplicate_issues?.length > 0 && (
            <div className="card" style={{ marginBottom: 16, borderLeft: '3px solid var(--accent)' }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--accent)' }}>⊕</span> Merged Duplicate Issues
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                  — different wordings pointing to the same root issue
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(r as any).duplicate_issues.map((dup: any, i: number) => (
                  <div key={i} style={{ background: 'var(--bg-raised)', borderRadius: 8, padding: '10px 12px', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{dup.canonical_issue}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 100, background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-border)' }}>
                        {dup.merged_count} reports merged
                      </span>
                    </div>
                    {dup.duplicates?.length > 0 && (
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 3 }}>
                        Also reported as: {dup.duplicates.join(' · ')}
                      </div>
                    )}
                    {dup.evidence_sources && (
                      <div style={{ fontSize: 11, color: 'var(--green)', fontWeight: 600 }}>
                        Evidence: {dup.evidence_sources}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Root cause analysis */}
          {(r as any).root_cause_analysis?.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--accent)' }}>⚙</span> Root Cause Analysis
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                  — mechanical root cause, not just category labels
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(r as any).root_cause_analysis.map((rca: any, i: number) => {
                  const causeColorMap: Record<string, string> = {
                    'API/Backend': 'var(--accent)',
                    'Infrastructure/DevOps': 'var(--red)',
                    'Frontend/UI': 'var(--amber)',
                    'Data/Database': 'var(--green)',
                    'Third-party Integration': '#7C3AED',
                    'Unknown': 'var(--text-muted)',
                  };
                  const clr = causeColorMap[rca.likely_cause] || 'var(--accent)';
                  return (
                    <div key={i} style={{ borderLeft: `3px solid ${clr}`, paddingLeft: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{rca.issue}</span>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 100, background: `${clr}18`, color: clr, border: `1px solid ${clr}33` }}>
                          {rca.likely_cause}
                        </span>
                        {rca.evidence_traceability && (
                          <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 100, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}>
                            {rca.evidence_traceability}
                          </span>
                        )}
                      </div>
                      {rca.mechanical_reason && (
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 500 }}>
                          <span style={{ fontWeight: 700, color: clr }}>Cause: </span>{rca.mechanical_reason}
                        </div>
                      )}
                      {rca.evidence && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 3, fontStyle: 'italic' }}>"{rca.evidence}"</div>
                      )}
                      {rca.recommended_investigation && (
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          <span style={{ fontWeight: 700, color: clr }}>→ </span>{rca.recommended_investigation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Satisfaction signals — positive feedback routed separately, used only for confidence calibration */}
          {(r as any).satisfaction_signals?.length > 0 && (
            <div className="card" style={{ marginBottom: 16, borderColor: 'rgba(52, 199, 89, 0.3)' }}>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--green)' }}>✓</span> Satisfaction Signals
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                  — positive feedback isolated from bug signals; used for confidence calibration only
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(r as any).satisfaction_signals.map((sig: any, i: number) => (
                  <div key={i} style={{ background: 'rgba(52,199,89,0.06)', borderRadius: 8, padding: '8px 12px' }}>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontStyle: 'italic', marginBottom: 3 }}>"{sig.feedback}"</div>
                    {sig.confidence_contribution && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        <span style={{ color: 'var(--green)', fontWeight: 700 }}>→ </span>{sig.confidence_contribution}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {arr(r.urgent_items).length > 0 && (
            <div style={{
              marginTop: 16,
              background: 'var(--amber-dim)',
              border: '1px solid rgba(245,166,35,0.3)',
              borderRadius: 10,
              padding: '12px 16px',
              fontSize: 13,
              color: 'var(--amber)',
            }}>
              <strong>Urgent:</strong> {arr(r.urgent_items).join(' · ')}
            </div>
          )}

          {r.sentiment_breakdown && (
            <div className="card" style={{ marginTop: 16 }}>
              <div className="section-title">Sentiment Breakdown</div>
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                {Object.entries(r.sentiment_breakdown).map(([k, v]) => {
                  const colorMap: Record<string, string> = {
                    positive: 'var(--green)',
                    negative: 'var(--red)',
                    mixed: 'var(--amber)',
                    neutral: 'var(--text-muted)',
                  };
                  return (
                    <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: colorMap[k] || 'var(--text-muted)' }} />
                      <span style={{ fontSize: 13, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{k}:</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{v as number}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

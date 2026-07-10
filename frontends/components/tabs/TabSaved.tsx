'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import { analysesApi, shareApi } from '@/lib/api';

const typeStyle: Record<string, { bg: string; color: string }> = {
  feature_requests: { bg: 'var(--accent-dim)', color: 'var(--accent)' },
  pain_points:      { bg: 'var(--red-dim)', color: 'var(--red)' },
  comprehensive:    { bg: 'var(--green-dim)', color: 'var(--green)' },
};

export default function TabSaved() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const { isPro } = usePlan();
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const [sharedLinks, setSharedLinks] = useState<Record<string, string>>({});
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [saveName, setSaveName] = useState(state.currentAnalysisName || `Analysis ${new Date().toLocaleDateString()}`);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { fetchAnalyses(); }, []);

  async function fetchAnalyses() {
    setLoading(true);
    try {
      const data = await analysesApi.list();
      setAnalyses(data.analyses || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveAnalysis() {
    if (!state.analysisResult) return;
    if (!isPro && analyses.length >= 1) { setShowUpgrade(true); return; }
    setSaving(true); setError(''); setSuccess('');
    try {
      await analysesApi.save({
        name: saveName || `Analysis ${new Date().toLocaleDateString()}`,
        feedback: state.feedbackItems,
        tickets: state.jiraTickets,
        analysisType: state.analysisResult.analysis_type || 'comprehensive',
        result: state.analysisResult,
        recommendations: state.recommendations,
        roadmap: state.roadmap,
      });
      setSuccess(`Saved: "${saveName}"`);
      fetchAnalyses();
    } catch (e: any) {
      if (e.message?.toLowerCase().includes('limit') || e.message?.toLowerCase().includes('upgrade')) {
        setShowUpgrade(true);
      } else {
        setError(e.message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function loadAnalysis(a: any) {
    try {
      const result = typeof a.result === 'string' ? JSON.parse(a.result) : a.result;
      const recs = typeof a.recommendations === 'string' ? JSON.parse(a.recommendations) : a.recommendations;
      const roadmap = typeof a.roadmap === 'string' ? JSON.parse(a.roadmap) : a.roadmap;
      const feedback = typeof a.feedback === 'string' ? JSON.parse(a.feedback) : a.feedback;
      const tickets = typeof a.tickets === 'string' ? JSON.parse(a.tickets) : (a.tickets ?? []);
      dispatch({ type: 'SET_ANALYSIS', result });
      dispatch({ type: 'SET_RECS', recs: recs || [] });
      dispatch({ type: 'SET_ROADMAP', roadmap: roadmap || [] });
      dispatch({ type: 'SET_FEEDBACK', items: feedback || [] });
      dispatch({ type: 'SET_JIRA', tickets: tickets || [] });
      dispatch({ type: 'SET_ANALYSIS_NAME', name: a.name });
      dispatch({ type: 'SET_CURRENT_SESSION', id: a.id });
      // Go to canvas if recs exist, else Home entry point
      if ((recs || []).length > 0) {
        router.push('/dashboard/canvas');
      } else {
        dispatch({ type: 'SET_TAB', tab: 0 });
      }
    } catch (e: any) {
      setError('Failed to load analysis: ' + e.message);
    }
  }

  async function shareAnalysis(id: string) {
    setSharing(id);
    try {
      const data = await shareApi.create(id);
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const url = `${origin}/share/${data.shareLink.token}`;
      setSharedLinks((prev) => ({ ...prev, [id]: url }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSharing(null);
    }
  }

  async function copySharedLink(id: string) {
    const url = sharedLinks[id];
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopiedLink(id);
    setTimeout(() => setCopiedLink(null), 2000);
  }

  async function deleteAnalysis(id: string) {
    setDeleting(id);
    try {
      await analysesApi.delete(id);
      setAnalyses((prev) => prev.filter((a) => a.id !== id));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="animate-fade-up">
      {showUpgrade && <UpgradeModal feature="Unlimited Saved Analyses" onClose={() => setShowUpgrade(false)} />}

      <div className="page-header">
        <h1>Saved Analyses</h1>
        <p>Save and reload your work at any time.</p>
      </div>

      {/* Save current */}
      {state.analysisResult && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="section-title">Save Current Analysis</div>
          {!isPro && analyses.length >= 1 && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
              padding: '10px 14px', marginBottom: 12,
              background: 'rgba(255,71,87,0.06)', border: '1px solid rgba(255,71,87,0.25)', borderRadius: 8,
            }}>
              <span style={{ fontSize: 13, color: 'var(--red)', fontWeight: 600 }}>
                🔒 Free plan allows 1 saved analysis — upgrade to save more
              </span>
              <button className="btn-primary" style={{ fontSize: 12, padding: '6px 14px', whiteSpace: 'nowrap' }}
                onClick={() => setShowUpgrade(true)}>
                Upgrade to Pro →
              </button>
            </div>
          )}
          {error && (
            <div style={{
              background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.3)', color: 'var(--red)',
              fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 12,
            }}>{error}</div>
          )}
          {success && (
            <div style={{
              background: 'var(--green-dim)', border: '1px solid rgba(0,229,160,0.3)', color: 'var(--green)',
              fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 12,
            }}>{success}</div>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <input className="input" style={{ flex: 1 }} placeholder="Analysis name" value={saveName}
              onChange={(e) => setSaveName(e.target.value)} />
            <button className="btn-primary" onClick={saveAnalysis} disabled={saving}
              style={{ whiteSpace: 'nowrap' }}>
              {saving && <span className="spinner" style={{ width: 13, height: 13 }} />}
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Saved list */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
          <span className="spinner" style={{ width: 24, height: 24, borderColor: 'var(--border-default)', borderTopColor: 'var(--accent)' }} />
        </div>
      ) : analyses.length === 0 ? (
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>No saved analyses yet</div>
            <div style={{ fontSize: 13 }}>Run an analysis and save it here to reload later.</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="stagger animate-fade-up">
          {analyses.map((a) => {
            const ts = typeStyle[a.analysisType] || { bg: 'var(--bg-raised)', color: 'var(--text-muted)' };
            return (
              <div key={a.id} style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                borderRadius: 12,
                transition: 'border-color 0.12s ease',
                overflow: 'hidden',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {a.name}
                      </span>
                      <span style={{
                        fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
                        background: ts.bg, color: ts.color,
                        border: `1px solid ${ts.color}30`,
                        padding: '2px 8px', borderRadius: 100, flexShrink: 0,
                      }}>
                        {a.analysisType?.replace('_', ' ')}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {new Date(a.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    <button className="btn-secondary" style={{ fontSize: 12, padding: '6px 14px' }} onClick={() => loadAnalysis(a)}>Load</button>
                    <button
                      className="btn-secondary"
                      style={{ fontSize: 12, padding: '6px 14px', color: 'var(--accent)', borderColor: 'var(--accent-border)' }}
                      onClick={() => shareAnalysis(a.id)}
                      disabled={sharing === a.id}
                    >
                      {sharing === a.id ? <span className="spinner" style={{ width: 12, height: 12, borderTopColor: 'var(--accent)' }} /> : (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
                          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
                        </svg>
                      )}
                      {sharing === a.id ? 'Sharing…' : 'Share'}
                    </button>
                    <button className="btn-danger" style={{ fontSize: 12, padding: '6px 14px' }} onClick={() => deleteAnalysis(a.id)} disabled={deleting === a.id}>
                      {deleting === a.id ? <span className="spinner" style={{ width: 12, height: 12, borderTopColor: 'var(--red)' }} /> : null}
                      Delete
                    </button>
                  </div>
                </div>
                {/* Shared link row */}
                {sharedLinks[a.id] && (
                  <div style={{
                    borderTop: '1px solid var(--border-subtle)',
                    padding: '10px 18px',
                    display: 'flex', alignItems: 'center', gap: 10,
                    background: 'var(--accent-dim)',
                  }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                    </svg>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {sharedLinks[a.id]}
                    </span>
                    <button
                      className="btn-secondary"
                      style={{ fontSize: 11, padding: '4px 12px', flexShrink: 0 }}
                      onClick={() => copySharedLink(a.id)}
                    >
                      {copiedLink === a.id ? '✓ Copied!' : 'Copy link'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

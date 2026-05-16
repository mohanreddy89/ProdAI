'use client';

import { useState, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { shareApi, analysesApi } from '@/lib/api';
import PlanGate from '@/components/PlanGate';

function getShareUrl(token: string): string {
  if (typeof window === 'undefined') return `/share/${token}`;
  return `${window.location.origin}/share/${token}`;
}

export default function TabShare() {
  useApp();
  const [shareLinks, setShareLinks] = useState<any[]>([]);
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchLinks(), fetchAnalyses()]);
  }, []);

  async function fetchLinks() {
    try {
      const data = await shareApi.list();
      setShareLinks(data.shareLinks || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchAnalyses() {
    try {
      const data = await analysesApi.list();
      setAnalyses(data.analyses || []);
    } catch {}
  }

  async function createLink() {
    if (!selectedAnalysis) return;
    setCreating(true); setError('');
    try {
      await shareApi.create(selectedAnalysis);
      fetchLinks();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  }

  async function deleteLink(id: string) {
    setDeleting(id);
    try {
      await shareApi.delete(id);
      setShareLinks((prev) => prev.filter((l) => l.id !== id));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeleting(null);
    }
  }

  async function copyLink(token: string) {
    const url = getShareUrl(token);
    await navigator.clipboard.writeText(url);
    setCopied(token);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <PlanGate feature="Share Links">
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>Share Links</h1>
        <p>Create public links to share your analyses — expires after 30 days.</p>
      </div>

      {/* Create new link */}
      {analyses.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="section-title">Create New Share Link</div>
          {error && (
            <div style={{
              background: 'var(--red-dim)', border: '1px solid rgba(255,71,87,0.3)', color: 'var(--red)',
              fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 12,
            }}>{error}</div>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <select className="select" style={{ flex: 1 }} value={selectedAnalysis} onChange={(e) => setSelectedAnalysis(e.target.value)}>
              <option value="">Select an analysis…</option>
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            <button className="btn-primary" onClick={createLink} disabled={creating || !selectedAnalysis}
              style={{ whiteSpace: 'nowrap' }}>
              {creating && <span className="spinner" style={{ width: 13, height: 13 }} />}
              {creating ? 'Creating…' : 'Create Link'}
            </button>
          </div>
        </div>
      )}

      {/* Links list */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
          <span className="spinner" style={{ width: 24, height: 24, borderColor: 'var(--border-default)', borderTopColor: 'var(--accent)' }} />
        </div>
      ) : shareLinks.length === 0 ? (
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>No share links yet</div>
            <div style={{ fontSize: 13 }}>Save an analysis first, then create a share link above.</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="stagger animate-fade-up">
          {shareLinks.map((link) => {
            const shareUrl = getShareUrl(link.token);
            const expired = new Date() > new Date(link.expiresAt);
            return (
              <div key={link.id} style={{
                background: 'var(--bg-surface)',
                border: expired ? '1px solid rgba(255,71,87,0.2)' : '1px solid var(--border-default)',
                borderRadius: 12,
                padding: '14px 18px',
                opacity: expired ? 0.6 : 1,
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 5 }}>
                      <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {link.analysis?.name || 'Unknown analysis'}
                      </span>
                      {expired && <span className="badge-critical" style={{ flexShrink: 0 }}>Expired</span>}
                    </div>
                    <div style={{
                      fontFamily: 'var(--font-mono)', fontSize: 11.5,
                      color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      marginBottom: 4,
                    }}>{shareUrl}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {link.viewCount} views · Expires {new Date(link.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    {!expired && (
                      <button className="btn-secondary" style={{ fontSize: 12, padding: '6px 14px' }} onClick={() => copyLink(link.token)}>
                        {copied === link.token ? '✓ Copied!' : 'Copy'}
                      </button>
                    )}
                    <button className="btn-danger" style={{ fontSize: 12, padding: '6px 14px' }} onClick={() => deleteLink(link.id)} disabled={deleting === link.id}>
                      {deleting === link.id ? <span className="spinner" style={{ width: 12, height: 12, borderTopColor: 'var(--red)' }} /> : null}
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
    </PlanGate>
  );
}

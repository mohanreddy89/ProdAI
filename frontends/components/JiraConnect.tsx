'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { jiraApi } from '@/lib/api';

interface JiraConnectProps {
  /** compact = small inline badge, full = card with project selector */
  variant?: 'compact' | 'full';
}

export function JiraConnect({ variant = 'full' }: JiraConnectProps) {
  const { state, dispatch } = useApp();
  const [loading, setLoading]         = useState(false);
  const [projects, setProjects]       = useState<Array<{ id: string; key: string; name: string }>>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [selectedKey, setSelectedKey] = useState(state.jiraProjectKey ?? '');
  const [savingKey, setSavingKey]     = useState(false);
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // Check connection status on mount if not yet checked
  useEffect(() => {
    if (state.jiraConnected !== null) return;
    jiraApi.status()
      .then(data => {
        dispatch({ type: 'SET_JIRA_STATUS', connected: data.connected, baseUrl: data.baseUrl, projectKey: data.preferredProjectKey ?? undefined });
        if (data.preferredProjectKey) setSelectedKey(data.preferredProjectKey);
      })
      .catch(() => dispatch({ type: 'SET_JIRA_STATUS', connected: false }));
  }, []);

  // Load projects once connected
  useEffect(() => {
    if (!state.jiraConnected) return;
    setLoadingProjects(true);
    jiraApi.projects()
      .then(d => setProjects(d.projects))
      .catch(e => showToast(e.message || 'Failed to load Jira projects', 'error'))
      .finally(() => setLoadingProjects(false));
  }, [state.jiraConnected]);

  function showToast(msg: string, type: 'success' | 'error') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function handleConnect() {
    setLoading(true);
    try {
      const { authUrl } = await jiraApi.getAuthUrl();
      window.location.href = authUrl;
    } catch (e: any) {
      showToast(e.message || 'Failed to start Jira connection', 'error');
      setLoading(false);
    }
  }

  async function handleDisconnect() {
    setLoading(true);
    try {
      await jiraApi.disconnect();
      dispatch({ type: 'SET_JIRA_STATUS', connected: false });
      setProjects([]);
      setSelectedKey('');
      showToast('Jira disconnected', 'success');
    } catch (e: any) {
      showToast(e.message || 'Disconnect failed', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProject() {
    if (!selectedKey) return;
    setSavingKey(true);
    try {
      await jiraApi.saveSettings(selectedKey);
      dispatch({ type: 'SET_JIRA_STATUS', connected: true, baseUrl: state.jiraBaseUrl ?? undefined, projectKey: selectedKey });
      showToast(`Default project set to ${selectedKey}`, 'success');
    } catch (e: any) {
      showToast(e.message || 'Failed to save project', 'error');
    } finally {
      setSavingKey(false);
    }
  }

  // ── Compact variant ───────────────────────────────────────────────────────
  if (variant === 'compact') {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {state.jiraConnected ? (
          <>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              fontSize: 11.5, fontWeight: 600, color: '#0052CC',
              background: 'rgba(0,82,204,0.08)', border: '1px solid rgba(0,82,204,0.2)',
              padding: '3px 10px', borderRadius: 100,
            }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#0052CC' }} />
              Jira Connected
            </span>
            <button
              onClick={handleDisconnect}
              disabled={loading}
              style={{
                fontSize: 11, color: 'var(--text-muted)', background: 'none',
                border: 'none', cursor: 'pointer', padding: '2px 4px', textDecoration: 'underline',
              }}
            >
              Disconnect
            </button>
          </>
        ) : (
          <button
            onClick={handleConnect}
            disabled={loading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              fontSize: 12, fontWeight: 600, color: '#0052CC',
              background: 'rgba(0,82,204,0.07)', border: '1px solid rgba(0,82,204,0.2)',
              padding: '5px 12px', borderRadius: 7, cursor: 'pointer',
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? (
              <span style={{ width: 12, height: 12, border: '2px solid rgba(0,82,204,0.3)', borderTopColor: '#0052CC', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
            ) : (
              <JiraIcon size={13} />
            )}
            {loading ? 'Connecting…' : 'Connect Jira'}
          </button>
        )}
      </div>
    );
  }

  // ── Full card variant ─────────────────────────────────────────────────────
  return (
    <div style={{
      background: 'var(--bg-surface, #fff)',
      border: '1px solid var(--border-subtle, rgba(30,30,80,0.09))',
      borderRadius: 14,
      padding: '20px 24px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
    }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>

      {/* Toast */}
      {toast && (
        <div style={{
          marginBottom: 14, padding: '9px 14px', borderRadius: 8, fontSize: 13,
          background: toast.type === 'success' ? 'rgba(5,150,105,0.09)' : 'rgba(220,38,38,0.09)',
          border: `1px solid ${toast.type === 'success' ? 'rgba(5,150,105,0.25)' : 'rgba(220,38,38,0.25)'}`,
          color: toast.type === 'success' ? '#065F46' : '#991B1B',
        }}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 9,
            background: 'rgba(0,82,204,0.08)', border: '1px solid rgba(0,82,204,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <JiraIcon size={18} />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary, #1C1C3C)' }}>Jira Integration</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted, #9898B8)', marginTop: 1 }}>
              {state.jiraConnected ? `Connected · ${state.jiraBaseUrl ?? ''}` : 'Not connected'}
            </div>
          </div>
        </div>

        {/* Status badge */}
        <span style={{
          fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 100,
          background: state.jiraConnected ? 'rgba(5,150,105,0.1)' : 'rgba(156,163,175,0.12)',
          color: state.jiraConnected ? '#065F46' : '#6B7280',
          border: `1px solid ${state.jiraConnected ? 'rgba(5,150,105,0.25)' : 'rgba(156,163,175,0.3)'}`,
        }}>
          {state.jiraConnected ? '● Connected' : '○ Disconnected'}
        </span>
      </div>

      {!state.jiraConnected ? (
        // Not connected
        <div>
          <p style={{ fontSize: 13, color: 'var(--text-muted, #9898B8)', marginBottom: 16, lineHeight: 1.6 }}>
            Connect your Jira workspace to send dev tickets directly from ProdAI. Uses secure OAuth — no passwords stored.
          </p>
          <button
            onClick={handleConnect}
            disabled={loading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '10px 20px', borderRadius: 9, fontSize: 13.5, fontWeight: 600,
              background: '#0052CC', color: '#fff', border: 'none', cursor: 'pointer',
              opacity: loading ? 0.7 : 1, transition: 'opacity 0.15s',
            }}
          >
            {loading
              ? <span style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
              : <JiraIcon size={15} color="#fff" />}
            {loading ? 'Redirecting to Atlassian…' : 'Connect Jira via OAuth'}
          </button>
          <p style={{ fontSize: 11.5, color: 'var(--text-muted, #9898B8)', marginTop: 10 }}>
            You'll be redirected to Atlassian to authorise access. No password is shared with ProdAI.
          </p>
        </div>
      ) : (
        // Connected — show project selector
        <div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted, #9898B8)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 7 }}>
              Default Project
            </label>
            {loadingProjects ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted, #9898B8)' }}>Loading projects…</div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <select
                  value={selectedKey}
                  onChange={e => setSelectedKey(e.target.value)}
                  style={{
                    flex: 1, padding: '8px 12px', borderRadius: 8, fontSize: 13,
                    background: 'var(--bg-raised, #F4F5F9)', border: '1px solid var(--border-default, rgba(30,30,80,0.12))',
                    color: 'var(--text-primary, #1C1C3C)', outline: 'none', cursor: 'pointer',
                  }}
                >
                  <option value="">Select a project…</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.key}>{p.name} ({p.key})</option>
                  ))}
                </select>
                <button
                  onClick={handleSaveProject}
                  disabled={!selectedKey || savingKey || selectedKey === state.jiraProjectKey}
                  style={{
                    padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                    background: 'var(--accent, #5B4CF5)', color: '#fff', border: 'none', cursor: 'pointer',
                    opacity: (!selectedKey || savingKey || selectedKey === state.jiraProjectKey) ? 0.5 : 1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {savingKey ? 'Saving…' : 'Save Default'}
                </button>
              </div>
            )}
            {state.jiraProjectKey && (
              <div style={{ fontSize: 12, color: '#065F46', marginTop: 6 }}>
                ✓ Default: <strong>{state.jiraProjectKey}</strong> — tickets created without specifying a project will use this.
              </div>
            )}
          </div>

          <button
            onClick={handleDisconnect}
            disabled={loading}
            style={{
              fontSize: 12.5, fontWeight: 600, padding: '7px 14px', borderRadius: 7,
              background: 'rgba(220,38,38,0.07)', color: '#DC2626',
              border: '1px solid rgba(220,38,38,0.2)', cursor: 'pointer',
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? 'Disconnecting…' : 'Disconnect Jira'}
          </button>
        </div>
      )}
    </div>
  );
}

function JiraIcon({ size = 16, color = '#0052CC' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M11.53 2c0 2.4 1.97 4.35 4.35 4.35H17.7v1.76c0 2.4 1.95 4.34 4.35 4.35V2.84a.84.84 0 0 0-.84-.84zM6.77 6.8a4.362 4.362 0 0 0 4.35 4.34h1.82v1.77a4.362 4.362 0 0 0 4.35 4.34V7.63a.84.84 0 0 0-.83-.83zM2 11.6c0 2.4 1.95 4.34 4.35 4.34h1.82v1.77C8.17 20.1 10.12 22 12.52 22v-9.6a.84.84 0 0 0-.84-.8z"/>
    </svg>
  );
}

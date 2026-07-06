'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { analysesApi } from '@/lib/api';
import type { FeedbackItem, JiraTicket, AnalysisResult, Recommendation, RoadmapItem } from '@/lib/types';

/* ── Session data shape for sidebar display ── */
interface SessionSummary {
  id: string;
  name: string;
  date: string;
  inputCount: number;
  topRec: string | null;
  riceScore: number | null;
}

function parseSessionSummary(a: any): SessionSummary {
  let inputCount = 0;
  let topRec: string | null = null;
  let riceScore: number | null = null;

  try {
    const fb = typeof a.feedback === 'string' ? JSON.parse(a.feedback) : (a.feedback ?? []);
    const tk = typeof a.tickets === 'string' ? JSON.parse(a.tickets) : (a.tickets ?? []);
    inputCount = (Array.isArray(fb) ? fb.length : 0) + (Array.isArray(tk) ? tk.length : 0);
  } catch {}

  try {
    const recs = typeof a.recommendations === 'string' ? JSON.parse(a.recommendations) : (a.recommendations ?? []);
    if (Array.isArray(recs) && recs.length > 0) {
      const first = recs[0];
      topRec = first.feature || first.title || null;
      riceScore = first.rice_score ?? null;
    }
  } catch {}

  const rawDate = a.createdAt || a.created_at;
  const date = rawDate
    ? new Date(rawDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : '';

  return { id: a.id, name: a.name || 'Untitled', date, inputCount, topRec, riceScore };
}

/* ── SessionRow ── */
function SessionRow({
  session, isActive, onLoad, S,
}: {
  session: SessionSummary; isActive: boolean; onLoad: () => void;
  S: Record<string, string>;
}) {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(session.name);

  const topRecDisplay = session.topRec
    ? (session.topRec.length > 32 ? session.topRec.slice(0, 32) + '…' : session.topRec)
    : null;

  if (editing) {
    return (
      <div style={{ padding: '5px 8px 5px 10px' }}>
        <input
          autoFocus
          value={editName}
          onChange={e => setEditName(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') setEditing(false);
            if (e.key === 'Escape') { setEditName(session.name); setEditing(false); }
          }}
          onBlur={() => setEditing(false)}
          style={{
            width: '100%', boxSizing: 'border-box',
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(91,76,245,0.5)',
            borderRadius: 5, padding: '3px 8px',
            fontSize: 11.5, color: '#fff', outline: 'none',
            fontFamily: 'var(--font-body)',
          }}
        />
      </div>
    );
  }

  return (
    <button
      onClick={onLoad}
      onDoubleClick={() => setEditing(true)}
      title="Click to load · Double-click to rename"
      style={{
        width: '100%', textAlign: 'left',
        padding: '5px 8px 5px 10px',
        background: isActive ? 'rgba(91,76,245,0.18)' : 'transparent',
        border: 'none',
        borderLeft: isActive ? '2px solid #7C70F7' : '2px solid transparent',
        cursor: 'pointer', transition: 'background 0.12s',
        fontFamily: 'var(--font-body)',
      }}
      onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)'; }}
      onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
    >
      <div style={{
        fontSize: 12, fontWeight: 500, color: S.textNormal,
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 1,
      }}>
        {editName}
      </div>
      <div style={{ fontSize: 10, color: S.labelColor }}>
        {session.date}{session.inputCount > 0 ? ` · ${session.inputCount} items` : ''}
      </div>
      {topRecDisplay && (
        <div style={{
          fontSize: 10, color: S.labelColor,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1,
        }}>
          Top: {topRecDisplay}{session.riceScore ? ` (${session.riceScore})` : ''}
        </div>
      )}
    </button>
  );
}

/* ── icons ── */
const Icon = {
  Home: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  ),
  PRD: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>
    </svg>
  ),
  DevTicket: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 11 12 14 22 4"/>
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
    </svg>
  ),
  Ask: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  ),
  Outcome: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
      <polyline points="17 6 23 6 23 12"/>
    </svg>
  ),
  Profile: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  ),
  Logout: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  ),
  ChevDown: () => (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg>
  ),
  ChevRight: () => (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
  ),
};

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [{ id: 0,  Icon: Icon.Home,      label: 'Home' }],
  },
  {
    label: 'Generate',
    items: [
      { id: 10, Icon: Icon.PRD,       label: 'PRD Generator' },
      { id: 11, Icon: Icon.DevTicket, label: 'Dev Tickets' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { id: 7,  Icon: Icon.Ask,     label: 'Ask AI' },
      { id: 13, Icon: Icon.Outcome, label: 'Outcomes' },
    ],
  },
  {
    label: 'Account',
    items: [{ id: 12, Icon: Icon.Profile, label: 'Profile & Settings' }],
  },
];

export default function Sidebar({ highlightTab }: { highlightTab?: number | null }) {
  const { state, dispatch } = useApp();
  const router = useRouter();

  const [sessions, setSessions]               = useState<SessionSummary[]>([]);
  const [sessionsCollapsed, setSessionsCollapsed] = useState(false);
  const [switchPrompt, setSwitchPrompt]       = useState<SessionSummary | null>(null);
  const [loadingId, setLoadingId]             = useState<string | null>(null);

  /* Fetch 3 most-recent saved analyses whenever user is logged in */
  useEffect(() => {
    if (!state.token) return;
    analysesApi.list()
      .then(data => {
        const parsed = (data.analyses || [])
          .map(parseSessionSummary)
          .slice(0, 3);
        setSessions(parsed);
      })
      .catch(() => {});
  }, [state.token, state.currentSessionId]); // refetch after saving a new session

  function logout() {
    localStorage.removeItem('cpm_token');
    localStorage.removeItem('cpm_refresh_token');
    localStorage.removeItem('cpm_user');
    dispatch({ type: 'LOGOUT' });
    router.replace('/login');
  }

  const hasUnsavedData = state.feedbackItems.length > 0 || !!state.analysisResult;

  function handleSessionClick(session: SessionSummary) {
    if (session.id === state.currentSessionId) return; // already active
    if (hasUnsavedData) {
      setSwitchPrompt(session);
    } else {
      void doLoadSession(session);
    }
  }

  async function doLoadSession(session: SessionSummary) {
    setSwitchPrompt(null);
    setLoadingId(session.id);
    try {
      const data = await analysesApi.get(session.id);
      const a = data.analysis;
      const result: AnalysisResult | null = a.result
        ? (typeof a.result === 'string' ? JSON.parse(a.result) : a.result)
        : null;
      const recs: Recommendation[] = a.recommendations
        ? (typeof a.recommendations === 'string' ? JSON.parse(a.recommendations) : a.recommendations) ?? []
        : [];
      const roadmap: RoadmapItem[] = a.roadmap
        ? (typeof a.roadmap === 'string' ? JSON.parse(a.roadmap) : a.roadmap) ?? []
        : [];
      const feedbackItems: FeedbackItem[] = a.feedback
        ? (typeof a.feedback === 'string' ? JSON.parse(a.feedback) : a.feedback) ?? []
        : [];
      const jiraTickets: JiraTicket[] = a.tickets
        ? (typeof a.tickets === 'string' ? JSON.parse(a.tickets) : a.tickets) ?? []
        : [];

      dispatch({
        type: 'LOAD_SESSION',
        id: session.id,
        name: a.name,
        feedbackItems,
        jiraTickets,
        analysisResult: result,
        recommendations: recs,
        roadmap,
      });
      dispatch({ type: 'SET_TAB', tab: 0 });
    } catch {}
    setLoadingId(null);
  }

  function newSession() {
    dispatch({ type: 'RESET_ALL' });
    dispatch({ type: 'SET_TAB', tab: 0 });
  }

  const email    = state.user?.email || '';
  const initials = email.slice(0, 2).toUpperCase() || 'PM';

  const currentSessionName =
    state.currentAnalysisName ||
    (state.feedbackItems.length > 0 ? 'Unsaved session' : 'New session');

  /* ── dark-sidebar colour tokens ── */
  const S: Record<string, string> = {
    bg:        'linear-gradient(160deg, #1a1240 0%, #0f0b2e 55%, #0a1628 100%)',
    border:    'rgba(255,255,255,0.08)',
    labelColor:'rgba(255,255,255,0.32)',
    textNormal:'rgba(255,255,255,0.62)',
    textActive:'#ffffff',
    activeBg:  'rgba(91,76,245,0.22)',
    activeBdr: 'rgba(91,76,245,0.45)',
    hoverBg:   'rgba(255,255,255,0.06)',
    userBg:    'rgba(255,255,255,0.06)',
    logoutBdr: 'rgba(255,255,255,0.12)',
    logoutText:'rgba(255,255,255,0.45)',
  };

  return (
    <aside style={{
      width: '212px', flexShrink: 0,
      height: '100vh', position: 'sticky', top: 0,
      display: 'flex', flexDirection: 'column',
      background: S.bg,
      borderRight: `1px solid ${S.border}`,
      overflowY: 'auto', overflowX: 'hidden',
    }}>

      {/* Radial glow */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0,
        background: `
          radial-gradient(ellipse 80% 40% at 20% 10%, rgba(91,76,245,0.18) 0%, transparent 65%),
          radial-gradient(ellipse 50% 30% at 85% 85%, rgba(0,229,160,0.07) 0%, transparent 60%)
        `,
      }} />

      {/* ── Brand ── */}
      <div style={{ padding: '16px 16px 12px', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9,
            background: 'linear-gradient(135deg, #7C70F7 0%, #5B4CF5 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, boxShadow: '0 4px 14px rgba(91,76,245,0.45)',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
              <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75"/>
              <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5"/>
            </svg>
          </div>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
              ProdAI
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 500, marginTop: 1 }}>
              AI Product Workspace
            </div>
          </div>
        </div>
      </div>

      <div style={{ height: 1, background: S.border, margin: '0 12px', position: 'relative', zIndex: 1 }} />

      {/* ── Sessions section ── */}
      <div style={{ padding: '6px 6px 2px', position: 'relative', zIndex: 1 }}>

        {/* Section header (collapsible) */}
        <button
          onClick={() => setSessionsCollapsed(c => !c)}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '4px 8px 3px', background: 'transparent', border: 'none', cursor: 'pointer',
            fontFamily: 'var(--font-body)',
          }}
        >
          <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: S.labelColor }}>
            Sessions
          </span>
          <span style={{ color: S.labelColor, display: 'flex' }}>
            {sessionsCollapsed ? <Icon.ChevRight /> : <Icon.ChevDown />}
          </span>
        </button>

        {!sessionsCollapsed && (
          <>
            {/* Unsaved-changes prompt */}
            {switchPrompt && (
              <div style={{
                margin: '4px 4px', padding: '8px 10px',
                background: 'rgba(91,76,245,0.14)',
                border: '1px solid rgba(91,76,245,0.28)',
                borderRadius: 7,
              }}>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.7)', marginBottom: 7, lineHeight: 1.4 }}>
                  Save current session before switching?
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    onClick={() => void doLoadSession(switchPrompt)}
                    style={{
                      flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer',
                      background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
                      borderRadius: 5, color: 'rgba(255,255,255,0.75)', fontFamily: 'var(--font-body)',
                    }}
                  >
                    Don't save
                  </button>
                  <button
                    onClick={() => setSwitchPrompt(null)}
                    style={{
                      flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer',
                      background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 5, color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-body)',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Current session indicator */}
            <div style={{
              padding: '5px 8px 5px 10px',
              borderLeft: '2px solid #7C70F7',
              margin: '3px 0 2px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#7C70F7', flexShrink: 0 }} />
                <span style={{
                  fontSize: 12, fontWeight: 600, color: S.textNormal,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {currentSessionName}
                </span>
              </div>
              <div style={{ fontSize: 10, color: S.labelColor, marginTop: 1, paddingLeft: 10 }}>
                {state.feedbackItems.length > 0
                  ? `${state.feedbackItems.length} items${state.analysisResult ? ' · analysis ready' : ''}`
                  : 'No data yet'}
              </div>
            </div>

            {/* Saved sessions list */}
            {sessions.map(s => (
              <div key={s.id} style={{ position: 'relative' }}>
                {loadingId === s.id && (
                  <div style={{
                    position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'rgba(10,8,40,0.65)', borderRadius: 4, zIndex: 2,
                  }}>
                    <span className="spinner" style={{ width: 10, height: 10, borderTopColor: '#7C70F7' }} />
                  </div>
                )}
                <SessionRow
                  session={s}
                  isActive={s.id === state.currentSessionId}
                  onLoad={() => handleSessionClick(s)}
                  S={S}
                />
              </div>
            ))}

            {/* Footer actions */}
            <div style={{ display: 'flex', gap: 4, padding: '5px 6px 3px' }}>
              <button
                onClick={newSession}
                style={{
                  flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer',
                  background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 5, color: S.labelColor, fontFamily: 'var(--font-body)',
                  transition: 'all 0.12s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(91,76,245,0.4)'; (e.currentTarget as HTMLButtonElement).style.color = '#fff'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.12)'; (e.currentTarget as HTMLButtonElement).style.color = S.labelColor; }}
              >
                + New
              </button>
              <button
                onClick={() => dispatch({ type: 'SET_TAB', tab: 8 })}
                style={{
                  flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer',
                  background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 5, color: S.labelColor, fontFamily: 'var(--font-body)',
                  transition: 'all 0.12s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(91,76,245,0.4)'; (e.currentTarget as HTMLButtonElement).style.color = '#fff'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.12)'; (e.currentTarget as HTMLButtonElement).style.color = S.labelColor; }}
              >
                View all →
              </button>
            </div>
          </>
        )}
      </div>

      <div style={{ height: 1, background: S.border, margin: '0 12px', position: 'relative', zIndex: 1 }} />

      {/* ── Navigation ── */}
      <nav style={{ padding: '8px 6px', flex: 1, position: 'relative', zIndex: 1 }}>
        {NAV_GROUPS.map((group, gi) => (
          <div key={gi} style={{ marginBottom: gi < NAV_GROUPS.length - 1 ? 6 : 0 }}>
            <div style={{
              fontSize: 9.5, fontWeight: 700, letterSpacing: '0.09em',
              textTransform: 'uppercase', color: S.labelColor,
              padding: '9px 8px 3px',
            }}>
              {group.label}
            </div>

            {group.items.map((tab) => {
              const active    = state.activeTab === tab.id;
              const tourActive = highlightTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => dispatch({ type: 'SET_TAB', tab: tab.id })}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 8,
                    padding: '6px 8px', borderRadius: 6,
                    fontSize: 12.5,
                    fontWeight: active || tourActive ? 600 : 400,
                    fontFamily: 'var(--font-body)',
                    color: active || tourActive ? S.textActive : S.textNormal,
                    background: tourActive ? 'rgba(91,76,245,0.3)' : active ? S.activeBg : 'transparent',
                    border: `1px solid ${tourActive ? 'rgba(91,76,245,0.7)' : active ? S.activeBdr : 'transparent'}`,
                    cursor: 'pointer', transition: 'all 0.15s', marginBottom: 1,
                    textAlign: 'left', position: 'relative',
                    boxShadow: tourActive
                      ? 'inset 3px 0 0 #7C70F7, 0 0 0 2px rgba(91,76,245,0.35), 0 0 12px rgba(91,76,245,0.25)'
                      : active ? 'inset 3px 0 0 #7C70F7' : 'none',
                    animation: tourActive ? 'tourPulse 1.8s ease-in-out infinite' : 'none',
                    zIndex: tourActive ? 950 : 'auto',
                  }}
                  onMouseEnter={e => {
                    if (!active) {
                      (e.currentTarget as HTMLButtonElement).style.color = '#fff';
                      (e.currentTarget as HTMLButtonElement).style.background = S.hoverBg;
                    }
                  }}
                  onMouseLeave={e => {
                    if (!active) {
                      (e.currentTarget as HTMLButtonElement).style.color = S.textNormal;
                      (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                    }
                  }}
                >
                  <span style={{ opacity: active ? 1 : 0.6, flexShrink: 0, display: 'flex' }}>
                    <tab.Icon />
                  </span>
                  <span style={{ flex: 1 }}>{tab.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div style={{ height: 1, background: S.border, margin: '0 12px', position: 'relative', zIndex: 1 }} />

      {/* ── User profile ── */}
      <div style={{ padding: '12px 12px 14px', position: 'relative', zIndex: 1 }}>
        <button
          onClick={() => dispatch({ type: 'SET_TAB', tab: 12 })}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10,
            background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px 6px',
            borderRadius: 8, textAlign: 'left', transition: 'background 0.14s',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = S.userBg)}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'linear-gradient(135deg, #7C70F7 0%, #5B4CF5 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 11, fontWeight: 700, color: '#fff', flexShrink: 0,
            boxShadow: '0 2px 8px rgba(91,76,245,0.4)',
          }}>
            {initials}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.85)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {email}
            </div>
            <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.35)', marginTop: 1 }}>
              View profile
            </div>
          </div>
        </button>

        <button
          onClick={logout}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 7,
            padding: '7px 10px', fontSize: 12, fontWeight: 500,
            color: S.logoutText, background: 'transparent',
            border: `1px solid ${S.logoutBdr}`, borderRadius: 7,
            cursor: 'pointer', transition: 'all 0.13s', fontFamily: 'var(--font-body)',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,100,100,0.9)';
            (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(220,38,38,0.35)';
            (e.currentTarget as HTMLButtonElement).style.background = 'rgba(220,38,38,0.10)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.color = S.logoutText;
            (e.currentTarget as HTMLButtonElement).style.borderColor = S.logoutBdr;
            (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
          }}
        >
          <Icon.Logout />
          Sign out
        </button>
      </div>
    </aside>
  );
}

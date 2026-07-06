'use client';

import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { analysesApi } from '@/lib/api';

/* ── Session data ── */
interface SessionSummary {
  id: string;
  name: string;
  date: string;
  inputCount: number;
  topRec: string | null;
  riceScore: number | null;
}

function parseSessionSummary(a: any): SessionSummary {
  let inputCount = 0, topRec: string | null = null, riceScore: number | null = null;
  try {
    const fb = typeof a.feedback === 'string' ? JSON.parse(a.feedback) : (a.feedback ?? []);
    const tk = typeof a.tickets  === 'string' ? JSON.parse(a.tickets)  : (a.tickets ?? []);
    inputCount = (Array.isArray(fb) ? fb.length : 0) + (Array.isArray(tk) ? tk.length : 0);
  } catch {}
  try {
    const recs = typeof a.recommendations === 'string' ? JSON.parse(a.recommendations) : (a.recommendations ?? []);
    if (Array.isArray(recs) && recs.length > 0) {
      topRec    = recs[0].feature || recs[0].title || null;
      riceScore = recs[0].rice_score ?? null;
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
  session, isActive, onLoad, loading,
}: {
  session: SessionSummary; isActive: boolean; onLoad: () => void; loading: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(session.name);
  const display = session.topRec
    ? (session.topRec.length > 28 ? session.topRec.slice(0, 28) + '…' : session.topRec)
    : null;

  if (editing) {
    return (
      <div style={{ padding: '4px 10px' }}>
        <input
          autoFocus value={editName}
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
      disabled={loading}
      style={{
        width: '100%', textAlign: 'left',
        padding: '6px 10px 6px 12px',
        background: isActive ? 'rgba(91,76,245,0.18)' : 'transparent',
        border: 'none',
        borderLeft: isActive ? '2px solid #7C70F7' : '2px solid transparent',
        cursor: loading ? 'wait' : 'pointer',
        transition: 'background 0.12s',
        fontFamily: 'var(--font-body)',
        opacity: loading ? 0.6 : 1,
      }}
      onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)'; }}
      onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
    >
      <div style={{ fontSize: 11.5, fontWeight: 500, color: 'rgba(255,255,255,0.75)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 1 }}>
        {editName}
      </div>
      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.32)' }}>
        {session.date}{session.inputCount > 0 ? ` · ${session.inputCount} items` : ''}
      </div>
      {display && (
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.28)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 }}>
          Top: {display}{session.riceScore ? ` (${session.riceScore})` : ''}
        </div>
      )}
    </button>
  );
}

/* ── Icons (16px) ── */
const Icon = {
  Home: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  ),
  PRD: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>
    </svg>
  ),
  DevTicket: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
    </svg>
  ),
  Ask: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  ),
  Outcome: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
    </svg>
  ),
  Profile: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
    </svg>
  ),
  Logout: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  ),
  History: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  ),
  Plus: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  ),
  Layers: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
      <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75"/>
      <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5"/>
    </svg>
  ),
};

/* ── Nav items ── */
const NAV_ITEMS = [
  { id: 0,  Icon: Icon.Home,      label: 'Home'               },
  { id: 10, Icon: Icon.PRD,       label: 'PRD Generator'      },
  { id: 11, Icon: Icon.DevTicket, label: 'Dev Tickets'        },
  { id: 7,  Icon: Icon.Ask,       label: 'Ask AI'             },
  { id: 13, Icon: Icon.Outcome,   label: 'Outcomes'           },
];

/* ── Tooltip wrapper (CSS-based) ── */
function NavBtn({
  icon, label, active, tourActive, onClick,
}: {
  icon: ReactNode; label: string; active: boolean; tourActive?: boolean; onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
      <button
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        title={label}
        style={{
          width: 38, height: 38, borderRadius: 9, border: 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: tourActive
            ? 'rgba(91,76,245,0.35)'
            : active ? 'rgba(91,76,245,0.22)' : hovered ? 'rgba(255,255,255,0.07)' : 'transparent',
          boxShadow: active ? 'inset 0 0 0 1px rgba(91,76,245,0.45)' : 'none',
          color: active ? '#fff' : hovered ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.45)',
          cursor: 'pointer',
          transition: 'all 0.13s',
          animation: tourActive ? 'tourPulse 1.8s ease-in-out infinite' : 'none',
        }}
      >
        {icon}
      </button>
      {/* Tooltip */}
      {hovered && (
        <div style={{
          position: 'absolute', left: 46, top: '50%', transform: 'translateY(-50%)',
          background: 'rgba(15,11,46,0.97)',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 7, padding: '5px 10px',
          fontSize: 12, fontWeight: 500, color: 'rgba(255,255,255,0.9)',
          whiteSpace: 'nowrap', zIndex: 200, pointerEvents: 'none',
          boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
          fontFamily: 'var(--font-body)',
        }}>
          {label}
        </div>
      )}
    </div>
  );
}

/* ── Main component ── */
export default function Sidebar({ highlightTab }: { highlightTab?: number | null }) {
  const { state, dispatch } = useApp();
  const router = useRouter();

  const [sessions,         setSessions]         = useState<SessionSummary[]>([]);
  const [sessionsOpen,     setSessionsOpen]     = useState(false);
  const [switchPrompt,     setSwitchPrompt]     = useState<SessionSummary | null>(null);
  const [loadingId,        setLoadingId]        = useState<string | null>(null);
  const [panelAnchorBottom, setPanelAnchorBottom] = useState(80);

  const sessionsBtnRef = useRef<HTMLButtonElement>(null);
  const panelRef       = useRef<HTMLDivElement>(null);

  /* Fetch sessions */
  useEffect(() => {
    if (!state.token) return;
    analysesApi.list()
      .then(data => setSessions((data.analyses || []).map(parseSessionSummary).slice(0, 5)))
      .catch(() => {});
  }, [state.token, state.currentSessionId]);

  /* Close sessions panel on outside click */
  useEffect(() => {
    if (!sessionsOpen) return;
    function handler(e: MouseEvent) {
      const clickedBtn   = sessionsBtnRef.current?.contains(e.target as Node);
      const clickedPanel = panelRef.current?.contains(e.target as Node);
      if (!clickedBtn && !clickedPanel) setSessionsOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [sessionsOpen]);

  function toggleSessions() {
    if (!sessionsOpen && sessionsBtnRef.current) {
      const rect = sessionsBtnRef.current.getBoundingClientRect();
      // Anchor panel bottom to button's vertical centre so it grows upward
      setPanelAnchorBottom(window.innerHeight - (rect.top + rect.height / 2));
    }
    setSessionsOpen(o => !o);
  }

  function logout() {
    localStorage.removeItem('cpm_token');
    localStorage.removeItem('cpm_refresh_token');
    localStorage.removeItem('cpm_user');
    dispatch({ type: 'LOGOUT' });
    router.replace('/login');
  }

  const hasUnsavedData = state.feedbackItems.length > 0 || !!state.analysisResult;

  function handleSessionClick(session: SessionSummary) {
    if (session.id === state.currentSessionId) return;
    if (hasUnsavedData) { setSwitchPrompt(session); } else { void doLoadSession(session); }
  }

  async function doLoadSession(session: SessionSummary) {
    setSwitchPrompt(null);
    setLoadingId(session.id);
    try {
      const data = await analysesApi.get(session.id);
      const a = data.analysis;
      const parse = (v: any, fallback: any) =>
        v ? (typeof v === 'string' ? JSON.parse(v) : v) ?? fallback : fallback;
      dispatch({
        type: 'LOAD_SESSION',
        id: session.id,
        name: a.name,
        feedbackItems:    parse(a.feedback,        []),
        jiraTickets:      parse(a.tickets,         []),
        analysisResult:   parse(a.result,          null),
        recommendations:  parse(a.recommendations, []),
        roadmap:          parse(a.roadmap,         []),
      });
      dispatch({ type: 'SET_TAB', tab: 0 });
      setSessionsOpen(false);
    } catch {}
    setLoadingId(null);
  }

  function newSession() {
    dispatch({ type: 'RESET_ALL' });
    dispatch({ type: 'SET_TAB', tab: 0 });
    setSessionsOpen(false);
  }

  const email    = state.user?.email || '';
  const initials = email.slice(0, 2).toUpperCase() || 'PM';
  const currentSessionName =
    state.currentAnalysisName ||
    (state.feedbackItems.length > 0 ? 'Unsaved session' : 'New session');

  return (
    <aside style={{
      width: 56, flexShrink: 0,
      height: '100vh', position: 'sticky', top: 0,
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      background: 'linear-gradient(160deg, #1a1240 0%, #0f0b2e 55%, #0a1628 100%)',
      borderRight: '1px solid rgba(255,255,255,0.07)',
      overflow: 'visible',
      zIndex: 50,
    }}>

      {/* Glow */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0,
        background: `
          radial-gradient(ellipse 120% 40% at 50% 5%, rgba(91,76,245,0.2) 0%, transparent 65%),
          radial-gradient(ellipse 80% 25% at 50% 90%, rgba(0,229,160,0.07) 0%, transparent 60%)
        `,
      }} />

      {/* ── Brand ── */}
      <div style={{ padding: '14px 0 10px', position: 'relative', zIndex: 1 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 9,
          background: 'linear-gradient(135deg, #7C70F7 0%, #5B4CF5 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 4px 14px rgba(91,76,245,0.45)',
        }}>
          <Icon.Layers />
        </div>
      </div>

      {/* Divider */}
      <div style={{ width: 28, height: 1, background: 'rgba(255,255,255,0.08)', marginBottom: 8, position: 'relative', zIndex: 1 }} />

      {/* ── Main nav ── */}
      <nav style={{
        flex: 1, width: '100%',
        padding: '4px 0',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
        position: 'relative', zIndex: 1,
      }}>
        {NAV_ITEMS.map(item => (
          <NavBtn
            key={item.id}
            icon={<item.Icon />}
            label={item.label}
            active={state.activeTab === item.id}
            tourActive={highlightTab === item.id}
            onClick={() => dispatch({ type: 'SET_TAB', tab: item.id })}
          />
        ))}
      </nav>

      {/* ── Sessions (bottom of nav, above profile) ── */}
      <div style={{ position: 'relative', zIndex: 100, marginBottom: 4 }}>

        {/* Divider */}
        <div style={{ width: 28, height: 1, background: 'rgba(255,255,255,0.08)', margin: '4px auto 8px' }} />

        {/* Sessions icon button */}
        <div style={{ display: 'flex', justifyContent: 'center', position: 'relative' }}>
          <button
            ref={sessionsBtnRef}
            onClick={toggleSessions}
            title="Session history"
            style={{
              width: 38, height: 38, borderRadius: 9, border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: sessionsOpen ? 'rgba(91,76,245,0.22)' : 'transparent',
              boxShadow: sessionsOpen ? 'inset 0 0 0 1px rgba(91,76,245,0.45)' : 'none',
              color: sessionsOpen ? '#fff' : 'rgba(255,255,255,0.45)',
              cursor: 'pointer', transition: 'all 0.13s', position: 'relative',
            }}
            onMouseEnter={e => {
              if (!sessionsOpen) {
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.07)';
                (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.85)';
              }
            }}
            onMouseLeave={e => {
              if (!sessionsOpen) {
                (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.45)';
              }
            }}
          >
            <Icon.History />
            {/* Dot badge when sessions exist */}
            {sessions.length > 0 && (
              <span style={{
                position: 'absolute', top: 7, right: 7,
                width: 6, height: 6, borderRadius: '50%',
                background: state.currentSessionId ? '#5B4CF5' : '#7C70F7',
                boxShadow: '0 0 0 1.5px rgba(15,11,46,0.9)',
              }} />
            )}
          </button>
        </div>

        {/* Sessions panel — fixed so it escapes aside overflow clipping */}
        {sessionsOpen && (
          <div
            ref={panelRef}
            style={{
              position: 'fixed', left: 62, bottom: panelAnchorBottom,
              width: 230, maxHeight: '80vh', overflowY: 'auto',
              background: 'linear-gradient(160deg, #1a1240 0%, #0f0b2e 100%)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 12, overflow: 'hidden',
              boxShadow: '0 12px 40px rgba(0,0,0,0.55), 0 0 0 1px rgba(91,76,245,0.12)',
              zIndex: 9999,
            }}>
            {/* Panel header */}
            <div style={{
              padding: '10px 12px 8px',
              borderBottom: '1px solid rgba(255,255,255,0.07)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.32)' }}>
                Sessions
              </span>
              <button
                onClick={newSession}
                title="New session"
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  fontSize: 10.5, fontWeight: 600, color: 'rgba(255,255,255,0.55)',
                  background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 5, padding: '3px 8px', cursor: 'pointer',
                  fontFamily: 'var(--font-body)',
                  transition: 'all 0.12s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#fff'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(91,76,245,0.4)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.55)'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.12)'; }}
              >
                <Icon.Plus /> New
              </button>
            </div>

            {/* Unsaved-changes prompt */}
            {switchPrompt && (
              <div style={{ margin: '6px 8px', padding: '8px 10px', background: 'rgba(91,76,245,0.14)', border: '1px solid rgba(91,76,245,0.28)', borderRadius: 7 }}>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.7)', marginBottom: 7, lineHeight: 1.4 }}>
                  Save current session before switching?
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    onClick={() => void doLoadSession(switchPrompt)}
                    style={{ flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 5, color: 'rgba(255,255,255,0.75)', fontFamily: 'var(--font-body)' }}
                  >Don't save</button>
                  <button
                    onClick={() => setSwitchPrompt(null)}
                    style={{ flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer', background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 5, color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-body)' }}
                  >Cancel</button>
                </div>
              </div>
            )}

            {/* Current session */}
            <div style={{ padding: '8px 12px 6px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#7C70F7', flexShrink: 0 }} />
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'rgba(255,255,255,0.8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                  {currentSessionName}
                </span>
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.32)', paddingLeft: 10 }}>
                {state.feedbackItems.length > 0
                  ? `${state.feedbackItems.length} items${state.analysisResult ? ' · analysis ready' : ''}`
                  : 'No data yet'}
              </div>
            </div>

            {/* Saved sessions */}
            {sessions.length === 0 && (
              <div style={{ padding: '10px 12px', fontSize: 11, color: 'rgba(255,255,255,0.25)', fontStyle: 'italic' }}>
                No saved sessions yet
              </div>
            )}
            {sessions.map(s => (
              <div key={s.id} style={{ position: 'relative' }}>
                {loadingId === s.id && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(10,8,40,0.65)', zIndex: 2 }}>
                    <span className="spinner" style={{ width: 10, height: 10, borderTopColor: '#7C70F7' }} />
                  </div>
                )}
                <SessionRow
                  session={s}
                  isActive={s.id === state.currentSessionId}
                  onLoad={() => handleSessionClick(s)}
                  loading={loadingId === s.id}
                />
              </div>
            ))}

            {/* View all footer */}
            <div style={{ padding: '6px 8px 8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              <button
                onClick={() => { dispatch({ type: 'SET_TAB', tab: 8 }); setSessionsOpen(false); }}
                style={{
                  width: '100%', fontSize: 10.5, padding: '5px 0', cursor: 'pointer',
                  background: 'transparent', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 6, color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-body)',
                  transition: 'all 0.12s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#fff'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(91,76,245,0.4)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.4)'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.1)'; }}
              >
                View all sessions →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Profile & Sign out ── */}
      <div style={{
        width: '100%', padding: '4px 0 14px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
        position: 'relative', zIndex: 1,
      }}>
        {/* Divider */}
        <div style={{ width: 28, height: 1, background: 'rgba(255,255,255,0.08)', marginBottom: 4 }} />

        {/* Profile avatar */}
        <NavBtn
          icon={
            <div style={{
              width: 26, height: 26, borderRadius: 7,
              background: 'linear-gradient(135deg, #7C70F7 0%, #5B4CF5 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 10, fontWeight: 700, color: '#fff',
              boxShadow: '0 2px 8px rgba(91,76,245,0.4)',
            }}>
              {initials}
            </div>
          }
          label={email || 'Profile & Settings'}
          active={state.activeTab === 12}
          onClick={() => dispatch({ type: 'SET_TAB', tab: 12 })}
        />

        {/* Sign out */}
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
          <button
            onClick={logout}
            title="Sign out"
            style={{
              width: 38, height: 38, borderRadius: 9, border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'transparent',
              color: 'rgba(255,255,255,0.3)',
              cursor: 'pointer', transition: 'all 0.13s',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(220,38,38,0.12)';
              (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,100,100,0.9)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
              (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.3)';
            }}
          >
            <Icon.Logout />
          </button>
        </div>
      </div>
    </aside>
  );
}

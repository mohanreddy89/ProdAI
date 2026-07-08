'use client';

import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { analysesApi } from '@/lib/api';

/* ── Types ── */
interface SessionSummary {
  id: string;
  name: string;
  date: string;
  rawDate: string;
  inputCount: number;
  topRec: string | null;
  riceScore: number | null;
}

function parseSessionSummary(a: any): SessionSummary {
  let inputCount = 0, topRec: string | null = null, riceScore: number | null = null;
  try {
    const fb = typeof a.feedback === 'string' ? JSON.parse(a.feedback) : (a.feedback ?? []);
    const tk = typeof a.tickets  === 'string' ? JSON.parse(a.tickets)  : (a.tickets  ?? []);
    inputCount = (Array.isArray(fb) ? fb.length : 0) + (Array.isArray(tk) ? tk.length : 0);
  } catch {}
  try {
    const recs = typeof a.recommendations === 'string' ? JSON.parse(a.recommendations) : (a.recommendations ?? []);
    if (Array.isArray(recs) && recs.length > 0) {
      topRec    = recs[0].feature || recs[0].title || null;
      riceScore = recs[0].rice_score ?? null;
    }
  } catch {}
  const rawDate = a.createdAt || a.created_at || '';
  const date = rawDate
    ? new Date(rawDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : '';
  return { id: a.id, name: a.name || 'Untitled', date, rawDate, inputCount, topRec, riceScore };
}

/* ── Recency grouping (Claude-style) ── */
function groupByRecency(sessions: SessionSummary[]) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const DAY = 86400000;

  const buckets: { label: string; items: SessionSummary[] }[] = [
    { label: 'Today',           items: [] },
    { label: 'Yesterday',       items: [] },
    { label: 'Previous 7 days', items: [] },
    { label: 'Older',           items: [] },
  ];

  for (const s of sessions) {
    const d = new Date(s.rawDate);
    if (isNaN(d.getTime())) { buckets[3].items.push(s); continue; }
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const msAgo = todayStart.getTime() - dayStart;
    if (msAgo <= 0)          buckets[0].items.push(s);
    else if (msAgo <= DAY)   buckets[1].items.push(s);
    else if (msAgo < 7*DAY)  buckets[2].items.push(s);
    else                     buckets[3].items.push(s);
  }

  return buckets.filter(b => b.items.length > 0);
}

/* ── Icons ── */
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
  Pencil: () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  ),
  Trash: () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
    </svg>
  ),
  Dots: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5"  cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>
    </svg>
  ),
  Logout: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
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
  { id: 0,  Icon: Icon.Home,      label: 'Home'          },
  { id: 10, Icon: Icon.PRD,       label: 'PRD Generator' },
  { id: 11, Icon: Icon.DevTicket, label: 'Dev Tickets'   },
  { id: 7,  Icon: Icon.Ask,       label: 'Ask AI'        },
  { id: 13, Icon: Icon.Outcome,   label: 'Outcomes'      },
];

/* ── NavBtn with tooltip ── */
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
          cursor: 'pointer', transition: 'all 0.13s',
          animation: tourActive ? 'tourPulse 1.8s ease-in-out infinite' : 'none',
        }}
      >
        {icon}
      </button>
      {hovered && (
        <div style={{
          position: 'absolute', left: 46, top: '50%', transform: 'translateY(-50%)',
          background: 'rgba(15,11,46,0.97)', border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 7, padding: '5px 10px',
          fontSize: 12, fontWeight: 500, color: 'rgba(255,255,255,0.9)',
          whiteSpace: 'nowrap', zIndex: 200, pointerEvents: 'none',
          boxShadow: '0 4px 16px rgba(0,0,0,0.5)', fontFamily: 'var(--font-body)',
        }}>
          {label}
        </div>
      )}
    </div>
  );
}

/* ── SessionRow — hover reveals kebab menu (Rename / Delete) ── */
function SessionRow({
  session, isActive, localName, onLoad, onRename, onDelete, loading,
}: {
  session: SessionSummary;
  isActive: boolean;
  localName: string;
  onLoad: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  loading: boolean;
}) {
  const [hovered,  setHovered]  = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos,  setMenuPos]  = useState<{ top: number; left: number } | null>(null);
  const [editing,  setEditing]  = useState(false);
  const [draft,    setDraft]    = useState(localName);
  const menuRef    = useRef<HTMLDivElement>(null);
  const kebabRef   = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function h(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [menuOpen]);

  function openMenu() {
    if (kebabRef.current) {
      const rect = kebabRef.current.getBoundingClientRect();
      setMenuPos({ top: rect.bottom + 4, left: rect.left - 100 });
    }
    setMenuOpen(true);
  }

  if (editing) {
    return (
      <div style={{
        padding: '5px 10px',
        borderLeft: isActive ? '2px solid #7C70F7' : '2px solid transparent',
        background: isActive ? 'rgba(91,76,245,0.12)' : 'transparent',
      }}>
        <input
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') { onRename(draft || localName); setEditing(false); }
            if (e.key === 'Escape') { setDraft(localName); setEditing(false); }
          }}
          onBlur={() => { onRename(draft || localName); setEditing(false); }}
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
    <div
      style={{ position: 'relative' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); }}
    >
      <button
        onClick={onLoad}
        disabled={loading}
        style={{
          width: '100%', textAlign: 'left',
          padding: '6px 32px 6px 12px',
          background: isActive ? 'rgba(91,76,245,0.22)' : 'transparent',
          border: 'none',
          borderLeft: isActive ? '2px solid #7C70F7' : '2px solid transparent',
          cursor: loading ? 'wait' : 'pointer',
          transition: 'background 0.12s', fontFamily: 'var(--font-body)',
          opacity: loading ? 0.6 : 1,
        }}
        onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.1)'; }}
        onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
      >
        <div style={{ fontSize: 11.5, fontWeight: isActive ? 600 : 500, color: isActive ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.72)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {localName}
        </div>
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.32)', marginTop: 1 }}>
          {session.date}{session.inputCount > 0 ? ` · ${session.inputCount} items` : ''}
        </div>
      </button>

      {/* Kebab — visible on hover or when menu is open */}
      {(hovered || menuOpen) && !loading && (
        <div style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }}>
          <button
            ref={kebabRef}
            onClick={e => { e.stopPropagation(); menuOpen ? setMenuOpen(false) : openMenu(); }}
            style={{
              width: 22, height: 22, borderRadius: 5, border: 'none',
              background: menuOpen ? 'rgba(91,76,245,0.3)' : 'rgba(255,255,255,0.1)',
              color: 'rgba(255,255,255,0.7)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'background 0.1s',
            }}
          >
            <Icon.Dots />
          </button>
        </div>
      )}

      {/* Dropdown — position:fixed so it escapes panel overflow clipping */}
      {menuOpen && menuPos && (
        <div
          ref={menuRef}
          style={{
            position: 'fixed', top: menuPos.top, left: menuPos.left,
            width: 128, zIndex: 99999,
            background: 'linear-gradient(160deg, #1e1650 0%, #0f0b2e 100%)',
            border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8,
            boxShadow: '0 8px 24px rgba(0,0,0,0.55)', overflow: 'hidden',
          }}
        >
          <button
            onClick={() => { setEditing(true); setDraft(localName); setMenuOpen(false); }}
            style={{
              width: '100%', textAlign: 'left', padding: '7px 11px',
              display: 'flex', alignItems: 'center', gap: 7,
              background: 'transparent', border: 'none',
              fontSize: 12, color: 'rgba(255,255,255,0.72)',
              cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'background 0.1s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.08)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
          >
            <Icon.Pencil /> Rename
          </button>
          <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />
          <button
            onClick={() => { onDelete(); setMenuOpen(false); }}
            style={{
              width: '100%', textAlign: 'left', padding: '7px 11px',
              display: 'flex', alignItems: 'center', gap: 7,
              background: 'transparent', border: 'none',
              fontSize: 12, color: 'rgba(220,80,80,0.85)',
              cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'background 0.1s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(220,38,38,0.1)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
          >
            <Icon.Trash /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Main sidebar ── */
export default function Sidebar({ highlightTab }: { highlightTab?: number | null }) {
  const { state, dispatch } = useApp();
  const router = useRouter();

  const [sessions,          setSessions]          = useState<SessionSummary[]>([]);
  const [sessionsOpen,      setSessionsOpen]      = useState(false);
  const [switchPrompt,      setSwitchPrompt]      = useState<SessionSummary | null>(null);
  const [loadingId,         setLoadingId]         = useState<string | null>(null);
  const [localNames,        setLocalNames]        = useState<Record<string, string>>({});
  const [panelAnchorBottom, setPanelAnchorBottom] = useState(80);

  const sessionsBtnRef = useRef<HTMLButtonElement>(null);
  const panelRef       = useRef<HTMLDivElement>(null);

  /* Fetch sessions list */
  useEffect(() => {
    if (!state.token) return;
    analysesApi.list()
      .then(data => {
        const parsed = (data.analyses || []).map(parseSessionSummary).slice(0, 20);
        setSessions(parsed);
        // Seed localNames from fetched names
        setLocalNames(prev => {
          const next = { ...prev };
          for (const s of parsed) { if (!next[s.id]) next[s.id] = s.name; }
          return next;
        });
      })
      .catch(() => {});
  }, [state.token, state.currentSessionId]);

  /* Close panel on outside click */
  useEffect(() => {
    if (!sessionsOpen) return;
    function h(e: MouseEvent) {
      const inBtn   = sessionsBtnRef.current?.contains(e.target as Node);
      const inPanel = panelRef.current?.contains(e.target as Node);
      if (!inBtn && !inPanel) setSessionsOpen(false);
    }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [sessionsOpen]);

  function toggleSessions() {
    if (!sessionsOpen && sessionsBtnRef.current) {
      const rect = sessionsBtnRef.current.getBoundingClientRect();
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
    if (hasUnsavedData && !state.currentSessionId) {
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
      const parse = (v: any, fallback: any) =>
        v ? (typeof v === 'string' ? JSON.parse(v) : v) ?? fallback : fallback;

      const analysisResult  = parse(a.result,          null);
      const recommendations = parse(a.recommendations, []);

      dispatch({
        type: 'LOAD_SESSION',
        id: session.id,
        name: localNames[session.id] || a.name,
        feedbackItems:   parse(a.feedback, []),
        jiraTickets:     parse(a.tickets,  []),
        analysisResult,
        recommendations,
        roadmap:         parse(a.roadmap,  []),
      });

      // Always land on Home so the results card is immediately visible
      dispatch({ type: 'SET_TAB', tab: 0 });

      setSessionsOpen(false);
    } catch {}
    setLoadingId(null);
  }

  async function deleteSession(session: SessionSummary) {
    // Optimistic remove
    setSessions(prev => prev.filter(s => s.id !== session.id));
    if (session.id === state.currentSessionId) {
      dispatch({ type: 'RESET_ALL' });
      dispatch({ type: 'SET_TAB', tab: 0 });
    }
    try {
      await analysesApi.delete(session.id);
    } catch {
      // Rollback
      setSessions(prev =>
        [...prev, session].sort((a, b) =>
          new Date(b.rawDate).getTime() - new Date(a.rawDate).getTime()
        )
      );
    }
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

  const grouped = groupByRecency(sessions);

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

      {/* Brand */}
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

      <div style={{ width: 28, height: 1, background: 'rgba(255,255,255,0.08)', marginBottom: 8, position: 'relative', zIndex: 1 }} />

      {/* Main nav */}
      <nav style={{
        flex: 1, width: '100%', padding: '4px 0',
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

      {/* Sessions icon + flyout panel */}
      <div style={{ position: 'relative', zIndex: 100, marginBottom: 4 }}>
        <div style={{ width: 28, height: 1, background: 'rgba(255,255,255,0.08)', margin: '4px auto 8px' }} />

        <div style={{ display: 'flex', justifyContent: 'center' }}>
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

        {/* Sessions flyout — position:fixed escapes aside overflow */}
        {sessionsOpen && (
          <div
            ref={panelRef}
            style={{
              position: 'fixed', left: 62, bottom: panelAnchorBottom,
              width: 248, maxHeight: '78vh', overflowY: 'auto',
              background: 'linear-gradient(160deg, #1a1240 0%, #0f0b2e 100%)',
              border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12,
              boxShadow: '0 12px 40px rgba(0,0,0,0.55), 0 0 0 1px rgba(91,76,245,0.12)',
              zIndex: 9999,
            }}
          >
            {/* Header */}
            <div style={{
              padding: '10px 12px 8px', position: 'sticky', top: 0,
              background: 'linear-gradient(160deg, #1a1240 0%, #0f0b2e 100%)',
              borderBottom: '1px solid rgba(255,255,255,0.07)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
              zIndex: 1,
            }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.32)' }}>
                Sessions
              </span>
              <button
                onClick={newSession}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  fontSize: 11, fontWeight: 600, color: '#fff',
                  background: 'rgba(91,76,245,0.35)', border: '1px solid rgba(91,76,245,0.5)',
                  borderRadius: 6, padding: '4px 10px', cursor: 'pointer',
                  fontFamily: 'var(--font-body)', transition: 'all 0.12s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(91,76,245,0.55)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(91,76,245,0.35)'; }}
              >
                <Icon.Plus /> New session
              </button>
            </div>

            {/* Unsaved-changes prompt */}
            {switchPrompt && (
              <div style={{ margin: '6px 8px', padding: '8px 10px', background: 'rgba(91,76,245,0.14)', border: '1px solid rgba(91,76,245,0.28)', borderRadius: 7 }}>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.7)', marginBottom: 7, lineHeight: 1.4 }}>
                  You have unsaved data. Switch anyway?
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    onClick={() => void doLoadSession(switchPrompt)}
                    style={{ flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 5, color: 'rgba(255,255,255,0.75)', fontFamily: 'var(--font-body)' }}
                  >
                    Switch
                  </button>
                  <button
                    onClick={() => setSwitchPrompt(null)}
                    style={{ flex: 1, fontSize: 10.5, padding: '4px 0', cursor: 'pointer', background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 5, color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-body)' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Current session indicator */}
            <div style={{ padding: '8px 12px 6px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#7C70F7', flexShrink: 0 }} />
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'rgba(255,255,255,0.8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                  {currentSessionName}
                </span>
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.32)', paddingLeft: 10, marginTop: 1 }}>
                {state.feedbackItems.length > 0
                  ? `${state.feedbackItems.length} items${state.analysisResult ? ' · analysis ready' : ''}`
                  : 'No data yet'}
              </div>
            </div>

            {/* Session list, grouped by recency */}
            {sessions.length === 0 ? (
              <div style={{ padding: '12px 14px', fontSize: 11, color: 'rgba(255,255,255,0.25)', fontStyle: 'italic' }}>
                No saved sessions yet
              </div>
            ) : (
              grouped.map(group => (
                <div key={group.label}>
                  <div style={{
                    padding: '7px 12px 3px',
                    fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em',
                    textTransform: 'uppercase', color: 'rgba(255,255,255,0.22)',
                  }}>
                    {group.label}
                  </div>
                  {group.items.map(s => (
                    <div key={s.id} style={{ position: 'relative' }}>
                      {loadingId === s.id && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(10,8,40,0.65)', zIndex: 2 }}>
                          <span className="spinner" style={{ width: 10, height: 10, borderTopColor: '#7C70F7' }} />
                        </div>
                      )}
                      <SessionRow
                        session={s}
                        isActive={s.id === state.currentSessionId}
                        localName={localNames[s.id] ?? s.name}
                        onLoad={() => handleSessionClick(s)}
                        onRename={name => setLocalNames(prev => ({ ...prev, [s.id]: name }))}
                        onDelete={() => void deleteSession(s)}
                        loading={loadingId === s.id}
                      />
                    </div>
                  ))}
                </div>
              ))
            )}

            {/* Footer */}
            <div style={{ padding: '6px 8px 8px', borderTop: '1px solid rgba(255,255,255,0.05)', position: 'sticky', bottom: 0, background: 'linear-gradient(160deg, #1a1240 0%, #0f0b2e 100%)' }}>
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

      {/* Profile & sign out */}
      <div style={{
        width: '100%', padding: '4px 0 14px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
        position: 'relative', zIndex: 1,
      }}>
        <div style={{ width: 28, height: 1, background: 'rgba(255,255,255,0.08)', marginBottom: 4 }} />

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

        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
          <button
            onClick={logout}
            title="Sign out"
            style={{
              width: 38, height: 38, borderRadius: 9, border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'transparent', color: 'rgba(255,255,255,0.3)',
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

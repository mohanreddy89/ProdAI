'use client';

import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import type { PipelineStep } from '@/contexts/AppContext';

/* Maps tab ID → pipeline step key, for completion indicators */
const STEP_FOR_TAB: Partial<Record<number, PipelineStep>> = {
  1: 'input',
  2: 'analysis',
  3: 'recommendations',
  4: 'roadmap',
};

/* Maps pipeline stage → tab ID that is currently active/processing */
const TAB_FOR_STAGE: Record<string, number> = {
  parsing:   1,
  analysing: 2,
  scoring:   3,
};

/* ── icons ── */
const Icon = {
  Home: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  ),
  Input: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  ),
  Analysis: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
    </svg>
  ),
  Recommendations: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
    </svg>
  ),
  Roadmap: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/>
      <line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>
    </svg>
  ),
  Spec: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  ),
  Handoff: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>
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
  Saved: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
    </svg>
  ),
  Share: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
    </svg>
  ),
  Logout: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  ),
  Settings: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  ),
  Profile: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  ),
};

/* ── Navigation — tab index = position in TABS array in dashboard/page.tsx ── */
const NAV_GROUPS = [
  {
    label: null,  // no label for top group
    items: [
      { id: 0, Icon: Icon.Home, label: 'Home' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 1, Icon: Icon.Input,           label: 'Input Data' },
      { id: 2, Icon: Icon.Analysis,        label: 'Analysis' },
      { id: 3, Icon: Icon.Recommendations, label: 'Recommendations' },
      { id: 4, Icon: Icon.Roadmap,         label: 'Roadmap' },
    ],
  },
  {
    label: 'Outputs',
    items: [
      { id: 5,  Icon: Icon.Spec,      label: 'Spec' },
      { id: 6,  Icon: Icon.Handoff,   label: 'Agent Handoff' },
    ],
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
      { id: 8,  Icon: Icon.Saved,   label: 'Saved' },
      { id: 9,  Icon: Icon.Share,   label: 'Share Links' },
      { id: 13, Icon: Icon.Outcome, label: 'Outcomes' },
    ],
  },
  {
    label: 'Account',
    items: [
      { id: 12, Icon: Icon.Profile, label: 'Profile & Settings' },
    ],
  },
];

export default function Sidebar({ highlightTab }: { highlightTab?: number | null }) {
  const { state, dispatch } = useApp();
  const router = useRouter();

  function logout() {
    localStorage.removeItem('cpm_token');
    localStorage.removeItem('cpm_refresh_token');
    localStorage.removeItem('cpm_user');
    dispatch({ type: 'LOGOUT' });
    router.replace('/login');
  }

  const email = state.user?.email || '';
  const initials = email.slice(0, 2).toUpperCase() || 'PM';

  const hasAnalysis = !!state.analysisResult;
  const STEPS = [
    { label: 'Feedback',   done: state.feedbackItems.length > 0 },
    { label: 'Tickets',    done: state.jiraTickets.length > 0 },
    { label: 'Analysis',   done: hasAnalysis },
    { label: 'Spec',       done: !!state.productSpec },
    { label: 'PRD',        done: !!state.prd },
    { label: 'Dev Tickets',done: state.devTickets.length > 0 },
  ];
  const completedSteps = STEPS.filter(s => s.done).length;
  const totalSteps = STEPS.length;

  /* ── dark-sidebar colour tokens ── */
  const S = {
    bg:          'linear-gradient(160deg, #1a1240 0%, #0f0b2e 55%, #0a1628 100%)',
    border:      'rgba(255,255,255,0.08)',
    labelColor:  'rgba(255,255,255,0.32)',
    textNormal:  'rgba(255,255,255,0.62)',
    textActive:  '#ffffff',
    activeBg:    'rgba(91,76,245,0.22)',
    activeBdr:   'rgba(91,76,245,0.45)',
    hoverBg:     'rgba(255,255,255,0.06)',
    progressFg:  '#7C70F7',
    progressBg:  'rgba(255,255,255,0.10)',
    stepDone:    'rgba(0,229,160,0.18)',
    stepDoneBdr: 'rgba(0,229,160,0.35)',
    stepIdle:    'rgba(255,255,255,0.08)',
    stepIdleBdr: 'rgba(255,255,255,0.15)',
    userBg:      'rgba(255,255,255,0.06)',
    logoutBdr:   'rgba(255,255,255,0.12)',
    logoutText:  'rgba(255,255,255,0.45)',
  };

  return (
    <aside style={{
      width: '212px',
      flexShrink: 0,
      height: '100vh',
      position: 'sticky',
      top: 0,
      display: 'flex',
      flexDirection: 'column',
      background: S.bg,
      borderRight: `1px solid ${S.border}`,
      overflowY: 'auto',
      overflowX: 'hidden',
    }}>

      {/* ── Radial glow decoration (mirrors landing page) ── */}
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
            <div style={{
              fontSize: 13.5, fontWeight: 700, color: '#ffffff',
              letterSpacing: '-0.02em', lineHeight: 1.2,
            }}>
              ProdAI
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 500, marginTop: 1 }}>
              AI Product Workspace
            </div>
          </div>
        </div>
      </div>

      <div style={{ height: 1, background: S.border, margin: '0 12px', position: 'relative', zIndex: 1 }} />

      {/* ── Navigation ── */}
      <nav style={{ padding: '8px 6px', flex: 1, position: 'relative', zIndex: 1 }}>
        {NAV_GROUPS.map((group, gi) => (
          <div key={gi} style={{ marginBottom: gi < NAV_GROUPS.length - 1 ? 6 : 0 }}>
            {group.label && (
              <div style={{
                fontSize: 9.5, fontWeight: 700, letterSpacing: '0.09em',
                textTransform: 'uppercase', color: S.labelColor,
                padding: '9px 8px 3px',
              }}>
                {group.label}
              </div>
            )}

            {group.items.map((tab) => {
              const active = state.activeTab === tab.id;
              const tourActive = highlightTab === tab.id;

              /* Pipeline indicators */
              const stepKey = STEP_FOR_TAB[tab.id];
              const isPipelineDone = stepKey ? state.pipelineCompletedSteps.has(stepKey) : false;
              const isPipelineActive = state.pipelineRunning && TAB_FOR_STAGE[state.pipelineStage] === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => dispatch({ type: 'SET_TAB', tab: tab.id })}
                  style={{
                    width: '100%',
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '6px 8px',
                    borderRadius: 6,
                    fontSize: 12.5,
                    fontWeight: active || tourActive ? 600 : 400,
                    fontFamily: 'var(--font-body)',
                    color: active || tourActive ? S.textActive : S.textNormal,
                    background: tourActive ? 'rgba(91,76,245,0.3)' : active ? S.activeBg : 'transparent',
                    border: `1px solid ${tourActive ? 'rgba(91,76,245,0.7)' : active ? S.activeBdr : 'transparent'}`,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    marginBottom: 1,
                    textAlign: 'left',
                    position: 'relative',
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
                  {isPipelineActive && (
                    <span style={{
                      width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                      background: 'rgba(245,166,35,0.9)',
                      boxShadow: '0 0 0 2px rgba(245,166,35,0.25)',
                      animation: 'pulseAccent 1.4s ease-in-out infinite',
                    }} />
                  )}
                  {!isPipelineActive && isPipelineDone && (
                    <span style={{
                      width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                      background: 'rgba(0,229,160,0.85)',
                    }} />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div style={{ height: 1, background: S.border, margin: '0 12px', position: 'relative', zIndex: 1 }} />

      {/* ── Progress ── */}
      <div style={{ padding: '12px 14px', position: 'relative', zIndex: 1 }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6,
        }}>
          <span style={{ fontSize: 10.5, fontWeight: 600, color: S.labelColor, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            Setup
          </span>
          <span style={{
            fontSize: 10.5, fontWeight: 700,
            color: completedSteps === totalSteps ? 'rgba(0,229,160,0.9)' : '#7C70F7',
            background: completedSteps === totalSteps ? 'rgba(0,229,160,0.12)' : 'rgba(91,76,245,0.2)',
            border: `1px solid ${completedSteps === totalSteps ? 'rgba(0,229,160,0.3)' : 'rgba(91,76,245,0.4)'}`,
            padding: '1px 7px', borderRadius: 99,
          }}>
            {completedSteps}/{totalSteps}
          </span>
        </div>
        {/* Segmented progress bar */}
        <div style={{ display: 'flex', gap: 2, marginBottom: 10 }}>
          {STEPS.map((_, i) => (
            <div key={i} style={{
              flex: 1, height: 4, borderRadius: 99,
              background: i < completedSteps
                ? (completedSteps === totalSteps ? 'rgba(0,229,160,0.8)' : S.progressFg)
                : S.progressBg,
              transition: 'background 0.4s ease',
            }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {STEPS.map(s => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{
                width: 14, height: 14, borderRadius: '50%', flexShrink: 0,
                background: s.done ? S.stepDone : S.stepIdle,
                border: `1.5px solid ${s.done ? S.stepDoneBdr : S.stepIdleBdr}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'all 0.22s',
              }}>
                {s.done && (
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="rgba(0,229,160,0.9)" strokeWidth="3" strokeLinecap="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                )}
              </div>
              <span style={{
                fontSize: 11.5,
                color: s.done ? 'rgba(255,255,255,0.7)' : S.textNormal,
                fontWeight: s.done ? 600 : 400,
                transition: 'color 0.2s, font-weight 0.2s',
              }}>
                {s.label}
              </span>
              {s.done && (
                <span style={{
                  marginLeft: 'auto', fontSize: 9, fontWeight: 700,
                  color: 'rgba(0,229,160,0.8)', letterSpacing: '0.04em',
                }}>✓</span>
              )}
            </div>
          ))}
        </div>
      </div>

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

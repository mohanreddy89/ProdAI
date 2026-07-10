'use client';

import { useState } from 'react';

type SectionKey = 'build-first' | 'then-build' | 'next-sprint' | 'later';

const PRIORITY_COLORS: Record<string, string> = {
  'build-first': '#DC2626',
  'then-build':  '#EA580C',
  'next-sprint': '#CA8A04',
  'later':       '#6B7280',
};

const SECTION_LABELS: Record<SectionKey, string> = {
  'build-first': 'BUILD FIRST',
  'then-build':  'THEN BUILD',
  'next-sprint': 'NEXT SPRINT',
  'later':       'LATER',
};

interface SignalRow {
  text: string;
  source?: string;
}

interface NavItem {
  recIdx: number;
  feature: string;
  section: SectionKey;
  displayScore: number | null;
}

interface Props {
  feedbackCount: number;
  ticketCount: number;
  analysisResult: any;
  navItems: NavItem[];
  activeRecIdx: number | null;
  onNavClick: (recIdx: number) => void;
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) + '…' : text;
}

export default function LeftPanel({
  feedbackCount, ticketCount, analysisResult, navItems, activeRecIdx, onNavClick,
}: Props) {
  const [signalsExpanded, setSignalsExpanded] = useState(false);
  const [laterCollapsed, setLaterCollapsed] = useState(true);

  /* Extract pain points and feature requests from analysis */
  const painPoints: SignalRow[] = [];
  const featureSignals: SignalRow[] = [];

  if (analysisResult) {
    const pp = analysisResult.pain_points || analysisResult.painPoints || [];
    const fr = analysisResult.feature_requests || analysisResult.featureRequests || [];
    (Array.isArray(pp) ? pp : []).slice(0, signalsExpanded ? 10 : 3).forEach((p: any) => {
      const text = typeof p === 'string' ? p : (p.description || p.title || p.name || '');
      if (text) painPoints.push({ text, source: p.source });
    });
    (Array.isArray(fr) ? fr : []).slice(0, signalsExpanded ? 10 : 3).forEach((f: any) => {
      const text = typeof f === 'string' ? f : (f.feature || f.title || f.name || '');
      if (text) featureSignals.push({ text, source: f.source });
    });
  }

  /* Group nav items by section */
  const sectionGroups: Record<SectionKey, NavItem[]> = {
    'build-first': [], 'then-build': [], 'next-sprint': [], 'later': [],
  };
  navItems.forEach(item => { sectionGroups[item.section].push(item); });
  const laterItems = sectionGroups['later'];
  const laterVisible = !laterCollapsed ? laterItems : laterItems.slice(0, 0);

  const totalSignals = (analysisResult?.pain_points?.length || 0) + (analysisResult?.feature_requests?.length || 0);

  return (
    <div style={{
      width: 280, flexShrink: 0,
      height: '100vh', position: 'fixed', left: 0, top: 0,
      background: '#0B0E1A',
      borderRight: '0.5px solid rgba(255,255,255,0.06)',
      display: 'flex', flexDirection: 'column',
      overflowY: 'auto',
      zIndex: 50,
    }}>

      {/* ── SESSION HEADER ── */}
      <div style={{ padding: '20px 20px 0', flexShrink: 0 }}>
        {/* Logo */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16,
        }}>
          <div style={{
            width: 20, height: 20, borderRadius: 5,
            background: 'linear-gradient(135deg,#7C70F7,#5B4CF5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
              <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
              <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="2.5" fill="none" opacity="0.8"/>
            </svg>
          </div>
          <span style={{
            fontSize: 14, fontWeight: 500, color: '#fff',
            fontFamily: 'var(--font-display)',
          }}>
            ProdAI
          </span>
        </div>

        {/* Session context pill */}
        <div style={{
          background: 'rgba(255,255,255,0.06)',
          borderRadius: 8, padding: 12, marginBottom: 20,
        }}>
          {feedbackCount > 0 && (
            <div style={{ fontSize: 12, color: '#00D4AA', fontFamily: 'monospace', marginBottom: 3 }}>
              {feedbackCount} feedback items
            </div>
          )}
          {ticketCount > 0 && (
            <div style={{ fontSize: 12, color: '#00D4AA', fontFamily: 'monospace', marginBottom: 3 }}>
              {ticketCount} Jira tickets
            </div>
          )}
          <div style={{ fontSize: 11, color: '#8C92B3' }}>
            Analysed just now
          </div>
        </div>
      </div>

      {/* ── SIGNAL SUMMARY ── */}
      <div style={{ padding: '0 20px', flexShrink: 0 }}>
        {painPoints.length > 0 && (
          <>
            <div style={{
              fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase',
              color: '#8C92B3', marginBottom: 8,
            }}>
              What your customers said
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, marginBottom: 16 }}>
              {painPoints.map((p, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 8,
                  padding: '6px 8px', borderRadius: 6, cursor: 'default',
                  transition: 'background 0.1s',
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.04)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                >
                  <span style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: '#EF4444', flexShrink: 0, marginTop: 4,
                  }} />
                  <span style={{ fontSize: 12, color: '#F5F4EF', lineHeight: 1.45, flex: 1 }}>
                    {truncate(p.text, 60)}
                  </span>
                  {p.source && (
                    <span style={{ fontSize: 10, color: '#8C92B3', flexShrink: 0, fontFamily: 'monospace' }}>
                      {p.source}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {featureSignals.length > 0 && (
          <>
            <div style={{ height: '0.5px', background: 'rgba(255,255,255,0.08)', marginBottom: 16 }} />
            <div style={{
              fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase',
              color: '#8C92B3', marginBottom: 8,
            }}>
              Feature signals
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, marginBottom: 12 }}>
              {featureSignals.map((f, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 8,
                  padding: '6px 8px', borderRadius: 6, cursor: 'default',
                  transition: 'background 0.1s',
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.04)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                >
                  <span style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: '#00D4AA', flexShrink: 0, marginTop: 4,
                  }} />
                  <span style={{ fontSize: 12, color: '#F5F4EF', lineHeight: 1.45, flex: 1 }}>
                    {truncate(f.text, 60)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {totalSignals > 6 && (
          <button
            onClick={() => setSignalsExpanded(v => !v)}
            style={{
              fontSize: 12, color: '#6C63FF', background: 'none', border: 'none',
              cursor: 'pointer', fontFamily: 'var(--font-body)', padding: '0 0 16px 0',
              textDecoration: 'none', display: 'block',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.textDecoration = 'underline'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.textDecoration = 'none'; }}
          >
            {signalsExpanded ? '↑ Show less' : `See all ${totalSignals} signals →`}
          </button>
        )}
      </div>

      {/* Divider */}
      <div style={{ height: '0.5px', background: 'rgba(255,255,255,0.08)', margin: '0 20px 16px' }} />

      {/* ── PRIORITY NAV ── */}
      <div style={{ padding: '0 20px', flex: 1 }}>
        <div style={{
          fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase',
          color: '#8C92B3', marginBottom: 10,
        }}>
          Priorities
        </div>

        {(['build-first', 'then-build', 'next-sprint'] as SectionKey[]).map(section => {
          const items = sectionGroups[section];
          if (items.length === 0) return null;
          return (
            <div key={section} style={{ marginBottom: 8 }}>
              <div style={{
                fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
                color: PRIORITY_COLORS[section], marginBottom: 4, paddingLeft: 8,
              }}>
                {SECTION_LABELS[section]}
              </div>
              {items.map(item => (
                <NavRow
                  key={item.recIdx}
                  item={item}
                  isActive={item.recIdx === activeRecIdx}
                  onClick={() => onNavClick(item.recIdx)}
                />
              ))}
            </div>
          );
        })}

        {/* Later section */}
        {laterItems.length > 0 && (
          <div style={{ marginBottom: 8 }}>
            <button
              onClick={() => setLaterCollapsed(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                width: '100%', background: 'none', border: 'none', cursor: 'pointer',
                padding: '0 8px 4px', fontFamily: 'var(--font-body)',
              }}
            >
              <span style={{
                fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
                color: PRIORITY_COLORS['later'],
              }}>
                {SECTION_LABELS['later']}
              </span>
              <span style={{ fontSize: 10, color: '#8C92B3' }}>
                {laterItems.length} {laterCollapsed ? '↓' : '↑'}
              </span>
            </button>
            {!laterCollapsed && laterItems.map(item => (
              <NavRow
                key={item.recIdx}
                item={item}
                isActive={item.recIdx === activeRecIdx}
                onClick={() => onNavClick(item.recIdx)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function NavRow({
  item, isActive, onClick,
}: {
  item: { recIdx: number; feature: string; section: SectionKey; displayScore: number | null };
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%', textAlign: 'left',
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '6px 8px',
        background: isActive ? 'rgba(108,99,255,0.15)' : 'transparent',
        borderLeft: isActive ? '2px solid #6C63FF' : '2px solid transparent',
        borderTop: 'none', borderRight: 'none', borderBottom: 'none',
        borderRadius: '0 5px 5px 0',
        cursor: 'pointer', fontFamily: 'var(--font-body)',
        transition: 'background 0.12s',
        marginLeft: -2,
      }}
      onMouseEnter={e => {
        if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.04)';
      }}
      onMouseLeave={e => {
        if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
      }}
    >
      <span style={{
        width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
        background: PRIORITY_COLORS[item.section],
      }} />
      <span style={{
        flex: 1, fontSize: 12, fontWeight: isActive ? 600 : 400,
        color: isActive ? '#fff' : 'rgba(255,255,255,0.65)',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}>
        {item.feature.length > 32 ? item.feature.slice(0, 32) + '…' : item.feature}
      </span>
      {item.displayScore !== null && (
        <span style={{ fontSize: 11, color: '#8C92B3', flexShrink: 0, fontFamily: 'monospace' }}>
          {item.displayScore}
        </span>
      )}
    </button>
  );
}

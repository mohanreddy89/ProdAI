'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { aiApi } from '@/lib/api';
import { buildRoadmapPrompt, extractJson } from '@/lib/prompts';
import type { RoadmapItem, RoadmapDependency } from '@/lib/types';
import PlanGate from '@/components/PlanGate';

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── P0/P1/P2/P3 styling (also handles legacy Critical/High/Medium/Low) ────────
const PRIORITY_COLOR: Record<string, string> = {
  P0: '#DC2626', P1: '#D97706', P2: '#5B4CF5', P3: '#059669',
  Critical: '#DC2626', High: '#D97706', Medium: '#5B4CF5', Low: '#059669',
};
const PRIORITY_BG: Record<string, string> = {
  P0: 'rgba(220,38,38,0.09)',  P1: 'rgba(217,119,6,0.09)',
  P2: 'rgba(91,76,245,0.09)', P3: 'rgba(5,150,105,0.09)',
  Critical: 'rgba(220,38,38,0.09)', High: 'rgba(217,119,6,0.09)',
  Medium: 'rgba(91,76,245,0.09)', Low: 'rgba(5,150,105,0.09)',
};
const EFFORT_COLOR: Record<string, string> = {
  S: '#059669', M: '#5B4CF5', L: '#D97706', XL: '#DC2626',
};

// ── Field row for the table-style card layout ─────────────────────────────────
function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex', gap: 0,
      borderBottom: '1px solid var(--border-subtle)',
      minHeight: 30,
    }}>
      <div style={{
        fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)',
        textTransform: 'uppercase', letterSpacing: '0.07em',
        minWidth: 130, flexShrink: 0,
        padding: '7px 10px 7px 0',
        display: 'flex', alignItems: 'flex-start',
      }}>
        {label}
      </div>
      <div style={{
        fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5,
        padding: '7px 0',
        flex: 1,
      }}>
        {children}
      </div>
    </div>
  );
}

// ── Capacity helpers ──────────────────────────────────────────────────────────
function effortDaysFromSize(size?: string): number {
  if (size === 'S') return 5;
  if (size === 'L') return 60;
  if (size === 'XL') return 100;
  return 20; // M default
}

function priorityWeight(p: string): number {
  if (p === 'P0' || p === 'Critical') return 4;
  if (p === 'P1' || p === 'High')     return 3;
  if (p === 'P2' || p === 'Medium')   return 2;
  return 1;
}

type LocalItem = RoadmapItem & { _forceHorizon?: 'Now' | 'Next' | 'Later' };

function distribute(
  items: LocalItem[],
  nowCapacity: number
): {
  horizonMap: Record<'Now' | 'Next' | 'Later', LocalItem[]>;
  nowUsed: number;
  nextUsed: number;
  autoMoved: Set<string>;
} {
  const nextCapacity = nowCapacity * 3;
  const forced  = items.filter(i => i._forceHorizon);
  const free    = items.filter(i => !i._forceHorizon)
    .sort((a, b) => priorityWeight(b.priority) - priorityWeight(a.priority));

  const now: LocalItem[] = [], next: LocalItem[] = [], later: LocalItem[] = [];
  let nowUsed = 0, nextUsed = 0;
  const autoMoved = new Set<string>();

  // Forced items go exactly where user placed them
  for (const item of forced) {
    const days = item.effortDays ?? effortDaysFromSize(item.effort_size);
    if (item._forceHorizon === 'Now')        { now.push(item);   nowUsed  += days; }
    else if (item._forceHorizon === 'Next')  { next.push(item);  nextUsed += days; }
    else                                      { later.push(item); }
  }

  // Auto-distribute free items by capacity
  for (const item of free) {
    const days = item.effortDays ?? effortDaysFromSize(item.effort_size);
    if (nowUsed + days <= nowCapacity) {
      now.push(item); nowUsed += days;
    } else if (nextUsed + days <= nextCapacity) {
      next.push(item); nextUsed += days;
    } else {
      later.push(item);
    }
  }

  // Flag the top-priority item that couldn't fit in Now (effort > full capacity)
  const topItem = free[0];
  if (topItem) {
    const topDays = topItem.effortDays ?? effortDaysFromSize(topItem.effort_size);
    if (topDays > nowCapacity && !now.some(i => i.feature === topItem.feature)) {
      autoMoved.add(topItem.feature);
    }
  }
  // Also flag if forced items pushed Now over capacity — find lowest-priority non-forced
  if (nowUsed > nowCapacity) {
    const moveable = now.filter(i => !i._forceHorizon)
      .sort((a, b) => priorityWeight(a.priority) - priorityWeight(b.priority));
    if (moveable.length) autoMoved.add(moveable[0].feature);
  }

  return { horizonMap: { Now: now, Next: next, Later: later }, nowUsed, nextUsed, autoMoved };
}

// ── Capacity bar ──────────────────────────────────────────────────────────────
function CapacityBar({ used, total, isLater }: { used: number; total: number; isLater?: boolean }) {
  if (isLater) return null; // Later has no fixed capacity limit

  const ratio  = total > 0 ? used / total : 0;
  const over   = used > total;
  const near   = ratio >= 0.75 && !over;
  const color  = over ? '#DC2626' : near ? '#D97706' : '#059669';
  const barBg  = over ? 'rgba(220,38,38,0.12)' : near ? 'rgba(217,119,6,0.1)' : 'rgba(5,150,105,0.1)';
  const status = over ? '✗ Over capacity' : near ? '⚠ Near capacity' : '✓ Feasible';
  const fillPct = Math.min(ratio * 100, 100);

  return (
    <div style={{
      background: barBg, border: `1px solid ${color}33`,
      borderRadius: 8, padding: '8px 12px', marginBottom: 10,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
          {used} / {total} person-days
        </span>
        <span style={{ fontSize: 11, fontWeight: 700, color }}>{status}</span>
      </div>
      <div style={{ height: 5, borderRadius: 3, background: 'var(--border-default)', overflow: 'hidden' }}>
        <div style={{
          height: '100%', borderRadius: 3, background: color,
          width: `${fillPct}%`, transition: 'width 0.35s ease',
        }} />
      </div>
    </div>
  );
}

// ── Now / Next / Later config ─────────────────────────────────────────────────
const HORIZONS = ['Now', 'Next', 'Later'] as const;
type Horizon = typeof HORIZONS[number];

const HORIZON_META: Record<Horizon, { color: string; bg: string; border: string; timeLabel: string; theme: string }> = {
  Now:   { color: '#059669', bg: 'rgba(5,150,105,0.07)',   border: 'rgba(5,150,105,0.22)',   timeLabel: '0–3 months',  theme: 'In Progress'       },
  Next:  { color: '#5B4CF5', bg: 'rgba(91,76,245,0.07)',  border: 'rgba(91,76,245,0.22)',   timeLabel: '3–6 months',  theme: 'Coming Up'         },
  Later: { color: '#6B7280', bg: 'rgba(107,114,128,0.07)', border: 'rgba(107,114,128,0.18)', timeLabel: '6+ months',   theme: 'On the Horizon'    },
};

// Normalise legacy Q1/Q2/Q3/Q4 values coming from localStorage to horizons
function toHorizon(q: string): Horizon {
  if (q === 'Now'  || q === 'Q1') return 'Now';
  if (q === 'Next' || q === 'Q2') return 'Next';
  return 'Later';
}


export default function TabRoadmap() {
  const { state, dispatch } = useApp();
  const [sprintWeeks,  setSprintWeeks]  = useState(2);
  const [teamMembers,  setTeamMembers]  = useState(4);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  /* ── local roadmap items (flat list, mutable for manual moves) ── */
  const [localItems, setLocalItems] = useState<LocalItem[]>([]);
  const [dismissed, setDismissed]   = useState<Set<string>>(new Set());

  /* ── sync from global state whenever a new roadmap is generated ── */
  useEffect(() => {
    if (!state.roadmap.length) return;
    setLocalItems(state.roadmap.map(item => ({ ...item })));
    setDismissed(new Set());
  }, [state.roadmap]);

  /* ── derived capacity values (recomputed every render — no state needed) ── */
  const capacityDays = sprintWeeks * teamMembers * 5;
  const { horizonMap, nowUsed, nextUsed, autoMoved } = useMemo(
    () => distribute(localItems, capacityDays),
    [localItems, capacityDays]
  );

  /* ── manual move helper ── */
  function moveItem(feature: string, to: Horizon | null) {
    setLocalItems(prev => prev.map(item =>
      item.feature === feature ? { ...item, _forceHorizon: to ?? undefined } : item
    ));
  }

  if (!state.recommendations.length) {
    return (
      <div className="animate-fade-up">
        <div className="page-header"><h1>Product Roadmap</h1></div>
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Generate recommendations first</div>
            <div style={{ fontSize: 13 }}>Go to the <strong style={{ color: 'var(--accent)' }}>Recommendations</strong> tab and run the AI.</div>
          </div>
        </div>
      </div>
    );
  }

  async function generateRoadmap() {
    setError(''); setLoading(true);
    const capDays = sprintWeeks * teamMembers * 5;
    try {
      const { system, user } = buildRoadmapPrompt(state.recommendations, sprintWeeks, teamMembers, 3, capDays);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }],
        0.0
      );
      let roadmap: RoadmapItem[] = extractJson(content);
      if (!Array.isArray(roadmap)) throw new Error('Expected an array of roadmap items');

      // Annotate each item with effortDays from the matching recommendation
      const sortedRecs = [...state.recommendations].sort((a, b) => (b.rice_score ?? 0) - (a.rice_score ?? 0));
      const annotated: LocalItem[] = roadmap.map(item => {
        const rec = sortedRecs.find(r => r.feature === item.feature);
        const effortDays = rec ? rec.effort * 20 : effortDaysFromSize(item.effort_size);
        return { ...item, effortDays };
      });

      // Capacity-aware distribution (post-process AI result)
      const { horizonMap: hm } = distribute(annotated, capDays);
      const redistributed: LocalItem[] = [
        ...hm.Now.map(i   => ({ ...i, quarter: 'Now',   phase_theme: HORIZON_META['Now'].theme,   month: HORIZON_META['Now'].timeLabel })),
        ...hm.Next.map(i  => ({ ...i, quarter: 'Next',  phase_theme: HORIZON_META['Next'].theme,  month: HORIZON_META['Next'].timeLabel })),
        ...hm.Later.map(i => ({ ...i, quarter: 'Later', phase_theme: HORIZON_META['Later'].theme, month: HORIZON_META['Later'].timeLabel })),
      ];

      dispatch({ type: 'SET_ROADMAP', roadmap: redistributed });
      // localItems + dismissed will be reset via the useEffect above
    } catch (e: any) {
      setError(e.message || 'Roadmap generation failed');
    } finally {
      setLoading(false);
    }
  }

  const roadmap = localItems.length ? localItems : state.roadmap;

  // ── Exports ───────────────────────────────────────────────────────────────
  function exportCSV() {
    const rows = ['Horizon,Timeline,Feature,Priority,Effort,Status'];
    roadmap.forEach(i => {
      const h = toHorizon(i.quarter);
      rows.push(`${h},${HORIZON_META[h].timeLabel},${i.feature},${i.priority},${i.effort_size || ''},${i.status}`);
    });
    downloadFile(rows.join('\n'), 'roadmap.csv', 'text/csv');
  }
  function exportJSON() {
    const out = roadmap.map(i => ({ ...i, horizon: toHorizon(i.quarter) }));
    downloadFile(JSON.stringify(out, null, 2), 'roadmap.json', 'application/json');
  }
  function exportMarkdown() {
    const lines = ['# Product Roadmap\n'];
    HORIZONS.forEach(h => {
      const items = horizonMap[h];
      if (!items.length) return;
      lines.push(`## ${h} — ${HORIZON_META[h].timeLabel}\n`);
      items.forEach(item => {
        lines.push(`### ${item.feature}`);
        lines.push(`- **Priority:** ${item.priority}`);
        lines.push(`- **Effort:** ${item.effort_size || ''}`);
        lines.push(`- ${item.description}\n`);
      });
    });
    downloadFile(lines.join('\n'), 'roadmap.md', 'text/markdown');
  }

  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1>Product Roadmap</h1>
        <p>Now · Next · Later — prioritised from your RICE-scored recommendations.</p>
      </div>

      {/* Config */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 16, marginBottom: 12 }}>
          <div>
            <label className="label">Sprint length (weeks)</label>
            <input type="number" className="input" min={1} max={12} value={sprintWeeks}
              onChange={e => setSprintWeeks(Math.max(1, Number(e.target.value)))} />
          </div>
          <div>
            <label className="label">Team members</label>
            <input type="number" className="input" min={1} max={50} value={teamMembers}
              onChange={e => setTeamMembers(Math.max(1, Number(e.target.value)))} />
          </div>
        </div>
        {/* Capacity summary row */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
          padding: '8px 12px', marginBottom: 14,
          background: 'var(--bg-raised)', borderRadius: 8,
          border: '1px solid var(--border-subtle)',
          fontSize: 12,
        }}>
          <span style={{ color: 'var(--text-muted)' }}>
            {sprintWeeks}w × {teamMembers} engineers × 5 days =
          </span>
          <span style={{ fontWeight: 700, color: 'var(--accent)', fontSize: 13 }}>
            {capacityDays} person-days
          </span>
          <span style={{ color: 'var(--border-default)' }}>|</span>
          <span style={{ color: 'var(--text-muted)' }}>Now cap:</span>
          <span style={{ fontWeight: 600, color: '#059669' }}>{capacityDays} pd</span>
          <span style={{ color: 'var(--text-muted)' }}>Next cap:</span>
          <span style={{ fontWeight: 600, color: '#5B4CF5' }}>{capacityDays * 3} pd</span>
          {localItems.length > 0 && (
            <span style={{
              marginLeft: 'auto', fontSize: 11, fontWeight: 600,
              background: 'var(--accent-dim)', padding: '2px 8px', borderRadius: 99,
              color: 'var(--accent)',
            }}>
              ↺ Updating in real time
            </span>
          )}
        </div>
        {error && (
          <div style={{
            background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.25)', color: 'var(--red)',
            fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 14,
          }}>{error}</div>
        )}
        <button className="btn-primary" onClick={generateRoadmap} disabled={loading}
          style={{ width: '100%', justifyContent: 'center', flexDirection: 'column', gap: 2, padding: loading ? '10px 16px' : undefined }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {loading && <span className="spinner" />}
            {loading ? 'Building roadmap…' : 'Generate Roadmap'}
          </span>
          {loading && <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~15 seconds</span>}
        </button>
      </div>

      {roadmap.length > 0 && (
        <div className="stagger animate-fade-up">

          {/* AI status */}
          <div className="ai-status-bar">
            <span style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: 'var(--green)', display: 'inline-block' }} className="pulse-green" />
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>Roadmap ready</strong>
              {' '}— {roadmap.length} features across Now, Next & Later
            </span>
          </div>

          {/* ── Now / Next / Later summary cards ──────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 20 }}>
            {HORIZONS.map(h => {
              const items      = horizonMap[h];
              const meta       = HORIZON_META[h];
              const usedDays   = h === 'Now' ? nowUsed : h === 'Next' ? nextUsed : 0;
              const totalCapDays = h === 'Now' ? capacityDays : h === 'Next' ? capacityDays * 3 : 0;
              const overCap    = totalCapDays > 0 && usedDays > totalCapDays;
              return (
                <div key={h} style={{
                  background: meta.bg, border: `1px solid ${meta.border}`,
                  borderRadius: 14, padding: '16px 18px',
                }}>
                  {/* Horizon label */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
                    <span style={{
                      width: 9, height: 9, borderRadius: '50%',
                      background: meta.color, display: 'inline-block', flexShrink: 0,
                    }} />
                    <span style={{ fontSize: 13, fontWeight: 800, color: meta.color, letterSpacing: '-0.01em' }}>{h}</span>
                  </div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1, marginBottom: 4 }}>
                    {items.length}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 2 }}>
                    feature{items.length !== 1 ? 's' : ''}
                  </div>
                  {/* Capacity line for Now / Next */}
                  {h !== 'Later' && (
                    <div style={{
                      fontSize: 11, fontWeight: 700, marginTop: 6,
                      color: overCap ? 'var(--red)' : usedDays > totalCapDays * 0.85 ? '#d97706' : '#059669',
                    }}>
                      {usedDays} / {totalCapDays} pd
                      {overCap && <span style={{ marginLeft: 4 }}>⚠ over</span>}
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: meta.color, fontWeight: 600, marginTop: h === 'Later' ? 6 : 2 }}>
                    {meta.timeLabel}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Horizon sections ───────────────────────────────────────────── */}
          {HORIZONS.map(h => {
            const items = horizonMap[h];
            const meta  = HORIZON_META[h];
            if (!items.length) return null;

            const criticalCount = items.filter(it => it.priority === 'Critical').length;
            const strategySample = items.map(it => (it as any).strategy_context).filter(Boolean)[0];

            return (
              <div key={h} style={{ marginBottom: 28 }}>
                {/* Section header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  {/* Horizon badge */}
                  <span style={{
                    fontSize: 12, fontWeight: 800, padding: '4px 14px', borderRadius: 99,
                    background: meta.bg, color: meta.color,
                    border: `1.5px solid ${meta.border}`,
                    letterSpacing: '0.03em',
                  }}>
                    {h}
                  </span>
                  {/* Theme pill */}
                  <span style={{
                    fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 99,
                    background: 'var(--bg-elevated)', color: 'var(--text-muted)',
                    border: '1px solid var(--border-subtle)',
                  }}>
                    {meta.theme}
                  </span>
                  {/* Time label */}
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                    {meta.timeLabel}
                  </span>
                  {criticalCount > 0 && (
                    <span style={{
                      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                      background: 'var(--red-dim)', color: 'var(--red)',
                      border: '1px solid rgba(255,71,87,0.25)',
                    }}>
                      {criticalCount} critical
                    </span>
                  )}
                  <div style={{ flex: 1, height: 1, background: meta.border }} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, flexShrink: 0 }}>
                    {items.length} item{items.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {/* Capacity bar (Now / Next only) */}
                {h !== 'Later' && (
                  <CapacityBar
                    used={h === 'Now' ? nowUsed : nextUsed}
                    total={h === 'Now' ? capacityDays : capacityDays * 3}
                  />
                )}

                {/* Strategy objective */}
                {strategySample && (
                  <div style={{
                    fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5,
                    background: 'var(--bg-raised)', borderRadius: 7,
                    padding: '7px 12px', marginBottom: 10,
                    borderLeft: `3px solid ${meta.color}`,
                  }}>
                    <span style={{ fontWeight: 700, color: meta.color }}>Objective: </span>
                    {strategySample}
                  </div>
                )}

                {/* Feature cards */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {items.map((item, i) => {
                    const pColor      = PRIORITY_COLOR[item.priority] || 'var(--text-muted)';
                    const pBg         = PRIORITY_BG[item.priority]    || 'var(--bg-elevated)';
                    const eColor      = EFFORT_COLOR[item.effort_size ?? ''] || meta.color;
                    const isLater     = h === 'Later';
                    const wasAutoMoved = autoMoved.has(item.feature) && !dismissed.has(item.feature);

                    return (
                      <div key={i} style={{
                        background: 'var(--bg-surface)',
                        border: `1px solid var(--border-subtle)`,
                        borderLeft: `3px solid ${meta.color}`,
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        transition: 'box-shadow 0.15s, transform 0.15s',
                      }}
                        onMouseEnter={e => {
                          (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-sm)';
                          (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-1px)';
                        }}
                        onMouseLeave={e => {
                          (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
                          (e.currentTarget as HTMLDivElement).style.transform = 'none';
                        }}
                      >
                        {/* Auto-move notice */}
                        {wasAutoMoved && (
                          <div style={{
                            display: 'flex', alignItems: 'center', gap: 8,
                            padding: '6px 12px',
                            background: 'rgba(217,119,6,0.08)',
                            borderBottom: '1px solid rgba(217,119,6,0.2)',
                            fontSize: 11, color: '#d97706',
                          }}>
                            <span style={{ flex: 1 }}>
                              ⚡ Auto-moved here — capacity exceeded in the previous horizon
                            </span>
                            <button
                              onClick={() => setDismissed(prev => new Set([...prev, item.feature]))}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer',
                                color: '#d97706', fontSize: 13, lineHeight: 1, padding: '0 2px',
                              }}
                              title="Dismiss notice"
                            >
                              ×
                            </button>
                          </div>
                        )}

                        {/* Card header */}
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 8,
                          flexWrap: 'wrap',
                          padding: '12px 16px 10px',
                          borderBottom: '1px solid var(--border-subtle)',
                          background: meta.bg,
                        }}>
                          <span style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--text-primary)', flex: 1, minWidth: 0 }}>
                            {item.feature}
                          </span>
                          {/* Manual override indicator */}
                          {item._forceHorizon && (
                            <span style={{
                              fontSize: 9.5, fontWeight: 700, padding: '1px 6px', borderRadius: 99,
                              background: 'rgba(124,58,237,0.1)', color: '#7C3AED',
                              border: '1px solid rgba(124,58,237,0.25)', whiteSpace: 'nowrap',
                            }}>
                              manual
                            </span>
                          )}
                          {/* Move buttons */}
                          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                            {(['Now', 'Next', 'Later'] as const).filter(t => t !== h).map(target => (
                              <button key={target}
                                onClick={() => moveItem(item.feature, target)}
                                style={{
                                  fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6,
                                  background: 'transparent', color: 'var(--text-muted)',
                                  border: '1px solid var(--border-subtle)', cursor: 'pointer',
                                  lineHeight: 1.4,
                                }}
                              >
                                → {target}
                              </button>
                            ))}
                            {item._forceHorizon && (
                              <button
                                onClick={() => moveItem(item.feature, null)}
                                title="Reset to auto position"
                                style={{
                                  fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6,
                                  background: 'rgba(255,71,87,0.08)', color: 'var(--red)',
                                  border: '1px solid rgba(255,71,87,0.25)', cursor: 'pointer',
                                  lineHeight: 1.4,
                                }}
                              >
                                ↺
                              </button>
                            )}
                          </div>
                          {/* Priority badge */}
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 99,
                            background: pBg, color: pColor,
                            border: `1px solid ${pColor}33`,
                            whiteSpace: 'nowrap',
                          }}>
                            {item.priority}
                          </span>
                          {/* Effort badge */}
                          {item.effort_size && (
                            <span style={{
                              fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 99,
                              background: `${eColor}15`, color: eColor,
                              border: `1px solid ${eColor}33`,
                              whiteSpace: 'nowrap',
                            }}>
                              {item.effort_size}
                            </span>
                          )}
                          {/* Pillar */}
                          {item.pillar && (
                            <span style={{
                              fontSize: 10.5, fontWeight: 600, padding: '2px 9px', borderRadius: 99,
                              background: 'rgba(124,58,237,0.08)', color: '#7C3AED',
                              border: '1px solid rgba(124,58,237,0.2)',
                              whiteSpace: 'nowrap',
                            }}>
                              {item.pillar}
                            </span>
                          )}
                          {/* Team */}
                          {item.team?.length > 0 && (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                              {item.team.join(' · ')}
                            </span>
                          )}
                        </div>

                        {/* Field table */}
                        <div style={{ padding: '4px 16px 12px' }}>
                          {isLater ? (
                            // ── Later: objective-focused fields ──────────────
                            <>
                              {item.objective    && <FieldRow label="Objective"     >{item.objective}</FieldRow>}
                              {item.key_output   && <FieldRow label="Key Output"    >{item.key_output}</FieldRow>}
                              {item.dependency   && <FieldRow label="Dependency"    >{item.dependency}</FieldRow>}
                              {item.strategic_bet && <FieldRow label="Strategic Bet">{item.strategic_bet}</FieldRow>}
                              {/* Fallback to description for legacy data */}
                              {!item.objective && item.description && (
                                <FieldRow label="Description">{item.description}</FieldRow>
                              )}
                            </>
                          ) : (
                            // ── Now / Next: problem-solution fields ──────────
                            <>
                              {item.problem      && <FieldRow label="Problem"      >{item.problem}</FieldRow>}
                              {item.user_effect  && <FieldRow label="User Effect"  >{item.user_effect}</FieldRow>}
                              {item.solution     && <FieldRow label="Solution"     >{item.solution}</FieldRow>}
                              {item.done_when    && <FieldRow label="Done When"    >{item.done_when}</FieldRow>}
                              {item.success_metric && <FieldRow label="Success Metric">{item.success_metric}</FieldRow>}
                              {/* Next-only: validation gate */}
                              {h === 'Next' && item.validation_gate && (
                                <FieldRow label="Validation Gate">
                                  <span style={{ color: meta.color, fontWeight: 600 }}>{item.validation_gate}</span>
                                </FieldRow>
                              )}
                              {/* Fallback to description for legacy data */}
                              {!item.problem && item.description && (
                                <FieldRow label="Description">{item.description}</FieldRow>
                              )}
                            </>
                          )}

                          {/* Deliverables */}
                          {item.deliverables?.length > 0 && (
                            <FieldRow label="Deliverables">
                              <ul style={{ margin: 0, paddingLeft: 14 }}>
                                {item.deliverables.map((d, di) => <li key={di}>{d}</li>)}
                              </ul>
                            </FieldRow>
                          )}

                          {/* Dependencies (object array) */}
                          {(item as any).dependencies?.length > 0 && (
                            <FieldRow label="Depends On">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {((item as any).dependencies as RoadmapDependency[]).map((dep, di) => (
                                  <span key={di} style={{
                                    fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 99,
                                    background: 'rgba(124,58,237,0.08)', color: '#7C3AED',
                                    border: '1px solid rgba(124,58,237,0.2)',
                                  }} title={dep.reason}>
                                    ↳ {dep.depends_on}
                                  </span>
                                ))}
                              </div>
                            </FieldRow>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Export */}
          <PlanGate feature="Roadmap Export">
            <div className="card" style={{ marginTop: 4 }}>
              <div className="section-title">Export Roadmap</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn-secondary" style={{ fontSize: 12 }} onClick={exportJSON}>JSON</button>
                <button className="btn-secondary" style={{ fontSize: 12 }} onClick={exportCSV}>CSV</button>
                <button className="btn-secondary" style={{ fontSize: 12 }} onClick={exportMarkdown}>Markdown</button>
              </div>
            </div>
          </PlanGate>
        </div>
      )}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';

/* ── Priority badge ── */
const PRIORITY_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  Critical: { bg: 'rgba(220,38,38,0.1)',   color: 'var(--red)',     border: 'rgba(220,38,38,0.25)' },
  High:     { bg: 'rgba(217,119,6,0.1)',   color: 'var(--amber)',   border: 'rgba(217,119,6,0.25)' },
  Medium:   { bg: 'rgba(91,76,245,0.1)',   color: 'var(--accent)',  border: 'rgba(91,76,245,0.25)' },
  Low:      { bg: 'var(--bg-elevated)',    color: 'var(--text-muted)', border: 'var(--border-default)' },
};

function PriorityBadge({ priority }: { priority: string }) {
  const s = PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.Medium;
  return (
    <span style={{
      fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase',
      padding: '3px 9px', borderRadius: 99,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
    }}>
      {priority}
    </span>
  );
}

/* ── Quote card ── */
function QuoteCard({ text, source }: { text: string; source?: string }) {
  return (
    <div style={{
      background: 'var(--bg-raised)',
      border: '1px solid var(--border-subtle)',
      borderLeft: '3px solid var(--accent-border)',
      borderRadius: 8, padding: '10px 14px',
    }}>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, fontStyle: 'italic' }}>
        "{text}"
      </div>
      {source && (
        <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 5, fontWeight: 500 }}>
          — {source}
        </div>
      )}
    </div>
  );
}

/* ── Collapsed next-up item ── */
function NextUpItem({ rec, expanded, onExpand }: { rec: any; expanded: boolean; onExpand: () => void }) {
  const score = rec.rice_score ?? rec.ice_score ?? rec.weighted_total ?? null;
  const preview = rec.description
    ? rec.description.slice(0, 90) + (rec.description.length > 90 ? '…' : '')
    : '';

  return (
    <div style={{ borderTop: '1px solid var(--border-subtle)' }}>
      <button
        onClick={onExpand}
        style={{
          width: '100%', textAlign: 'left', background: 'none', border: 'none',
          cursor: 'pointer', fontFamily: 'var(--font-body)',
          display: 'flex', alignItems: 'flex-start', gap: 10,
          padding: '11px 20px',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-raised)'; }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: expanded ? 6 : 2, flexWrap: 'wrap' }}>
            <PriorityBadge priority={rec.priority || 'Medium'} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{rec.feature}</span>
            {score && (
              <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700, flexShrink: 0 }}>
                {score} RICE
              </span>
            )}
          </div>
          {!expanded && preview && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>{preview}</div>
          )}
          {expanded && (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {rec.description}
              {rec.reasoning && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 5 }}>{rec.reasoning}</div>
              )}
            </div>
          )}
        </div>
        <span style={{
          fontSize: 10, color: 'var(--text-muted)', flexShrink: 0, marginTop: 2,
          transition: 'transform 0.2s', display: 'inline-block',
          transform: expanded ? 'rotate(180deg)' : 'none',
        }}>▼</span>
      </button>
    </div>
  );
}

/* ── Main component ── */
export default function PrimaryAnswerCard({ onGoToTab }: { onGoToTab: (tab: number) => void }) {
  const { state } = useApp();
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  const recs = state.recommendations as any[];
  const top = recs[0];
  if (!top) return null;

  const spec = state.productSpec as any;

  /* Customer quotes — prefer supportingFeedback on rec, fall back to raw feedback items */
  const quotes: Array<{ text: string; source?: string }> = [];
  if (Array.isArray((top as any).supportingFeedback)) {
    (top as any).supportingFeedback.slice(0, 2).forEach((q: any) => {
      const text = typeof q === 'string' ? q : (q.feedback || q.text || String(q));
      if (text) quotes.push({ text: text.slice(0, 140), source: q.source });
    });
  }
  if (quotes.length < 2) {
    state.feedbackItems.slice(0, 2 - quotes.length).forEach(f => {
      if (f.text && !quotes.find(q => q.text === f.text.slice(0, 140))) {
        quotes.push({
          text: f.text.slice(0, 140) + (f.text.length > 140 ? '…' : ''),
          source: f.source || 'Customer feedback',
        });
      }
    });
  }

  /* Ticket reference */
  const linkedTicket: string | null =
    (top as any).linkedTickets?.[0] ||
    (state.jiraTickets.length > 0 ? (state.jiraTickets[0] as any).id || state.jiraTickets[0].title : null);

  /* What changes — one line from each category (spec must exist) */
  const uiFirst =
    spec?.ui_changes?.screens_affected?.[0] ||
    spec?.ui_changes?.new_components?.[0]?.description ||
    spec?.ui_changes?.new_components?.[0]?.component ||
    null;

  const apiFirst =
    spec?.api_changes?.new_endpoints?.[0]?.path ||
    (Array.isArray(spec?.api_changes) ? spec.api_changes[0] : null) ||
    null;

  const dataFirst =
    spec?.data_model_changes?.new_tables?.[0]?.table_name ||
    spec?.data_model_changes?.new_fields?.[0] ||
    (Array.isArray(spec?.data_model_changes) ? spec.data_model_changes[0] : null) ||
    null;

  const hasSpec = !!spec;
  const hasChanges = hasSpec && (uiFirst || apiFirst || dataFirst);

  const score = top.rice_score ?? top.ice_score ?? top.weighted_total ?? null;
  const nextRecs = recs.slice(1, 3);

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-default)',
      borderRadius: 'var(--radius-xl)',
      overflow: 'hidden',
      marginBottom: 20,
      boxShadow: 'var(--shadow-sm)',
    }} className="animate-fade-in">

      {/* ── Card header ── */}
      <div style={{
        padding: '14px 20px 12px',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-elevated)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
      }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 3 }}>
            WHAT TO BUILD NEXT
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            Based on{' '}
            {state.feedbackItems.length > 0 && (
              <span><strong style={{ color: 'var(--text-secondary)' }}>{state.feedbackItems.length}</strong> feedback items</span>
            )}
            {state.feedbackItems.length > 0 && state.jiraTickets.length > 0 && ' · '}
            {state.jiraTickets.length > 0 && (
              <span><strong style={{ color: 'var(--text-secondary)' }}>{state.jiraTickets.length}</strong> Jira tickets</span>
            )}
          </div>
        </div>
        {state.currentSessionId && (
          <span style={{
            fontSize: 10.5, fontWeight: 600, color: 'var(--green)',
            background: 'var(--green-dim)', border: '1px solid rgba(5,150,105,0.25)',
            borderRadius: 6, padding: '2px 8px', flexShrink: 0,
          }}>
            Saved ✓
          </span>
        )}
      </div>

      {/* ── Top recommendation ── */}
      <div style={{ padding: '16px 20px 18px' }}>

        {/* Priority + score row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <PriorityBadge priority={top.priority || 'High'} />
          {score && (
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              {score} RICE
            </span>
          )}
        </div>

        {/* Feature title */}
        <div style={{
          fontSize: 18, fontWeight: 700, color: 'var(--text-primary)',
          letterSpacing: '-0.02em', fontFamily: 'var(--font-display)',
          lineHeight: 1.25, marginBottom: 16,
        }}>
          {top.feature}
        </div>

        {/* WHY THIS */}
        {quotes.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>
              WHY THIS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {quotes.map((q, i) => (
                <QuoteCard key={i} text={q.text} source={q.source} />
              ))}
              {linkedTicket && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 2 }}>
                  <span style={{
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
                    borderRadius: 5, padding: '2px 7px', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)',
                  }}>
                    {linkedTicket}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>linked ticket</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* WHAT CHANGES */}
        {hasChanges ? (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>
              WHAT CHANGES
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {uiFirst && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8, lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--accent)', fontWeight: 700, flexShrink: 0 }}>→</span>
                  <span>{typeof uiFirst === 'string' ? uiFirst : JSON.stringify(uiFirst)}</span>
                </div>
              )}
              {apiFirst && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8, lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--accent)', fontWeight: 700, flexShrink: 0 }}>→</span>
                  <span>{typeof apiFirst === 'string' ? apiFirst : JSON.stringify(apiFirst)}</span>
                </div>
              )}
              {dataFirst && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8, lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--accent)', fontWeight: 700, flexShrink: 0 }}>→</span>
                  <span>{typeof dataFirst === 'string' ? dataFirst : JSON.stringify(dataFirst)}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => onGoToTab(5)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                fontSize: 12, fontWeight: 600, color: 'var(--accent)',
                background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
                borderRadius: 7, padding: '6px 12px', cursor: 'pointer',
                fontFamily: 'var(--font-body)', transition: 'all 0.12s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(91,76,245,0.18)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent-dim)'; }}
            >
              Generate spec →
            </button>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>see what this changes</span>
          </div>
        )}

        {/* CTAs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <button
            onClick={() => onGoToTab(3)}
            style={{
              fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)',
              background: 'none', border: 'none', cursor: 'pointer',
              padding: 0, fontFamily: 'var(--font-body)',
              textDecoration: 'underline', textUnderlineOffset: 2,
              textDecorationColor: 'var(--border-active)',
            }}
          >
            Full recommendations →
          </button>
          {hasSpec && (
            <button
              onClick={() => onGoToTab(5)}
              style={{
                fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)',
                background: 'none', border: 'none', cursor: 'pointer',
                padding: 0, fontFamily: 'var(--font-body)',
                textDecoration: 'underline', textUnderlineOffset: 2,
                textDecorationColor: 'var(--border-active)',
              }}
            >
              Review full spec →
            </button>
          )}
        </div>
      </div>

      {/* ── NEXT UP ── */}
      {nextRecs.length > 0 && (
        <div style={{ borderTop: '2px solid var(--bg-raised)' }}>
          <div style={{
            padding: '10px 20px 4px',
            fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--text-muted)',
          }}>
            NEXT UP
          </div>
          {nextRecs.map((rec, i) => (
            <NextUpItem
              key={i}
              rec={rec}
              expanded={expandedIdx === i}
              onExpand={() => setExpandedIdx(expandedIdx === i ? null : i)}
            />
          ))}
          {recs.length > 3 && (
            <div style={{ padding: '8px 20px 12px' }}>
              <button
                onClick={() => onGoToTab(3)}
                style={{
                  fontSize: 12, color: 'var(--text-muted)', background: 'none', border: 'none',
                  cursor: 'pointer', fontFamily: 'var(--font-body)', padding: 0,
                }}
              >
                See all {recs.length} recommendations →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

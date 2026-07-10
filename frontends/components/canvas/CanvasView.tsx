'use client';

import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { analysesApi, aiApi } from '@/lib/api';
import { feedbackContextStr, buildAskSystemPrompt } from '@/lib/prompts';
import RecommendationCard, { type CardHandle } from './RecommendationCard';

type SectionKey = 'build-first' | 'then-build' | 'next-sprint' | 'later';

const SECTION_CONFIG: Array<{ key: SectionKey; label: string; description: string }> = [
  { key: 'build-first', label: 'BUILD FIRST',  description: 'Highest priority — ship this sprint' },
  { key: 'then-build',  label: 'THEN BUILD',   description: 'High impact — next sprint' },
  { key: 'next-sprint', label: 'NEXT SPRINT',  description: 'Valuable — plan for next cycle' },
  { key: 'later',       label: 'LATER',        description: 'Backlog — revisit quarterly' },
];

function defaultHorizon(idx: number): SectionKey {
  if (idx === 0) return 'build-first';
  if (idx <= 2)  return 'then-build';
  if (idx <= 4)  return 'next-sprint';
  return 'later';
}

function computeMaxScore(recs: any[]): number {
  const vals = recs.map(r => r.rice_score ?? r.ice_score ?? r.weighted_total ?? 0);
  return Math.max(...vals, 1);
}

/* ── Later section (collapsed summary row by default) ── */
function LaterSection({
  items,
  maxScore,
  cardRefs,
  onTicketsChange,
  onMoveToSection,
}: {
  items: Array<{ recIdx: number; rec: any }>;
  maxScore: number;
  cardRefs: React.MutableRefObject<(CardHandle | null)[]>;
  onTicketsChange: (recIdx: number, tickets: any[]) => void;
  onMoveToSection: (recIdx: number, section: SectionKey) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        style={{
          width: '100%', textAlign: 'left',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '12px 18px',
          cursor: 'pointer', fontFamily: 'var(--font-body)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          transition: 'border-color 0.12s',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-active)'; }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-subtle)'; }}
      >
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          <strong style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{items.length}</strong>{' '}
          more —{' '}
          <span style={{ fontSize: 12.5 }}>
            {items.slice(0, 3).map(({ rec }) => rec.feature).join(' · ')}
            {items.length > 3 ? ` · +${items.length - 3} more` : ''}
          </span>
        </span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, marginLeft: 12 }}>Expand ↓</span>
      </button>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {items.map(({ recIdx, rec }) => (
          <RecommendationCard
            key={recIdx}
            rec={rec}
            recIdx={recIdx}
            maxScore={maxScore}
            defaultExpanded={false}
            ref={(el) => { cardRefs.current[recIdx] = el; }}
            onTicketsChange={(tickets) => onTicketsChange(recIdx, tickets)}
            onMoveToSection={(section) => onMoveToSection(recIdx, section)}
          />
        ))}
      </div>
      <button
        onClick={() => setExpanded(false)}
        style={{
          marginTop: 10, fontSize: 12, color: 'var(--text-muted)',
          background: 'none', border: 'none', cursor: 'pointer',
          fontFamily: 'var(--font-body)', padding: '4px 0',
        }}
      >
        Collapse ↑
      </button>
    </div>
  );
}

/* ── Main canvas ── */
export default function CanvasView() {
  const { state, dispatch } = useApp();
  const router = useRouter();

  const recs = state.recommendations as any[];
  const maxScore = computeMaxScore(recs);

  /* Card refs for programmatic control */
  const cardRefs = useRef<(CardHandle | null)[]>([]);

  /* Per-card horizon overrides (for "move X to later" etc) */
  const [horizonOverrides, setHorizonOverrides] = useState<Record<number, SectionKey>>({});

  /* Per-card ticket collections (for "push all") */
  const [cardTickets, setCardTickets] = useState<Record<number, any[]>>({});

  /* Follow-up bar state */
  const [followUp, setFollowUp] = useState('');
  const [aiResponse, setAiResponse] = useState<{ text: string; type: 'info' | 'ai' } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  /* Save state */
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  function getHorizon(idx: number): SectionKey {
    return horizonOverrides[idx] ?? defaultHorizon(idx);
  }

  /* Group recs by section */
  const sectionItems: Record<SectionKey, Array<{ recIdx: number; rec: any }>> = {
    'build-first': [], 'then-build': [], 'next-sprint': [], 'later': [],
  };
  recs.forEach((rec, idx) => {
    sectionItems[getHorizon(idx)].push({ recIdx: idx, rec });
  });

  /* Follow-up handler */
  const handleFollowUp = useCallback(async () => {
    const text = followUp.trim();
    if (!text || aiLoading) return;
    setFollowUp('');

    const lower = text.toLowerCase();

    /* "move X to Y" */
    const moveMatch = lower.match(/^move\s+(.+?)\s+to\s+(later|next sprint|now|build first|then build)/);
    if (moveMatch) {
      const fragment = moveMatch[1].trim();
      const dest = moveMatch[2].trim();
      const sectionMap: Record<string, SectionKey> = {
        'later': 'later', 'next sprint': 'next-sprint', 'now': 'build-first',
        'build first': 'build-first', 'then build': 'then-build',
      };
      const idx = recs.findIndex(r => r.feature?.toLowerCase().includes(fragment));
      if (idx !== -1) {
        setHorizonOverrides(prev => ({ ...prev, [idx]: sectionMap[dest] || 'later' }));
        setAiResponse({ text: `Moved "${recs[idx].feature}" to ${dest}.`, type: 'info' });
      } else {
        setAiResponse({ text: `No recommendation matched "${fragment}".`, type: 'info' });
      }
      return;
    }

    /* "what if we delay X" */
    const delayMatch = lower.match(/delay\s+(.+)/);
    if (delayMatch) {
      const fragment = delayMatch[1].trim();
      const idx = recs.findIndex(r => r.feature?.toLowerCase().includes(fragment));
      if (idx !== -1) {
        setHorizonOverrides(prev => ({ ...prev, [idx]: 'later' }));
        setAiResponse({ text: `Moved "${recs[idx].feature}" to Later.`, type: 'info' });
      } else {
        setAiResponse({ text: `No recommendation matched "${fragment}".`, type: 'info' });
      }
      return;
    }

    /* "push all to jira" */
    if (/push all|push everything/.test(lower)) {
      const all = Object.values(cardTickets).flat();
      if (all.length === 0) {
        setAiResponse({ text: 'No tickets generated yet. Expand a card and click "Generate tickets" first.', type: 'info' });
      } else {
        setAiResponse({ text: `${all.length} tickets ready. Use "Push to Jira" on each expanded card.`, type: 'info' });
      }
      return;
    }

    /* "generate spec for X" */
    const genMatch = lower.match(/^generate\s+(?:spec|prd)\s+(?:for\s+)?(.+)/);
    if (genMatch) {
      const fragment = genMatch[1].trim();
      const idx = recs.findIndex(r => r.feature?.toLowerCase().includes(fragment));
      if (idx !== -1) {
        cardRefs.current[idx]?.triggerSpecGeneration();
        setAiResponse({ text: `Generating spec for "${recs[idx].feature}"…`, type: 'info' });
      } else {
        setAiResponse({ text: `No recommendation matched "${fragment}".`, type: 'info' });
      }
      return;
    }

    /* Default → Ask AI */
    setAiLoading(true);
    try {
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const systemPrompt = buildAskSystemPrompt(ctx);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: systemPrompt }, { role: 'user', content: text }],
        0.3
      );
      setAiResponse({ text: content, type: 'ai' });
    } catch {
      setAiResponse({ text: 'Could not get a response. Please try again.', type: 'info' });
    } finally {
      setAiLoading(false);
    }
  }, [followUp, aiLoading, recs, cardTickets, state.feedbackItems, state.jiraTickets]);

  /* Save handler */
  async function handleSave() {
    if (saveStatus === 'saving') return;
    setSaveStatus('saving');
    try {
      const saved = await analysesApi.save({
        name: state.currentAnalysisName || `Analysis ${new Date().toLocaleDateString()}`,
        feedback: state.feedbackItems,
        tickets: state.jiraTickets,
        analysisType: (state.analysisResult as any)?.analysis_type || 'comprehensive',
        result: state.analysisResult!,
        recommendations: state.recommendations,
        roadmap: [],
      });
      if (saved?.analysis?.id) {
        dispatch({ type: 'SET_CURRENT_SESSION', id: saved.analysis.id });
      }
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    }
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100vh', background: 'var(--bg-base)',
      overflow: 'hidden',
    }}>

      {/* ── TOP BAR ── */}
      <div style={{
        height: 48, flexShrink: 0,
        padding: '0 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-subtle)',
        zIndex: 100,
      }}>
        {/* Left */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13.5, letterSpacing: '-0.03em', fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
            <div style={{
              width: 22, height: 22, borderRadius: 5,
              background: 'linear-gradient(135deg,#7C70F7,#5B4CF5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
                <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="2" fill="none" opacity="0.8"/>
              </svg>
            </div>
            ProdAI
          </div>
          <span style={{ width: 1, height: 14, background: 'var(--border-subtle)', display: 'inline-block' }} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {state.feedbackItems.length > 0 && (
              <><strong style={{ color: 'var(--text-secondary)' }}>{state.feedbackItems.length}</strong> feedback</>
            )}
            {state.feedbackItems.length > 0 && state.jiraTickets.length > 0 && ' · '}
            {state.jiraTickets.length > 0 && (
              <><strong style={{ color: 'var(--text-secondary)' }}>{state.jiraTickets.length}</strong> tickets</>
            )}
            {recs.length > 0 && (
              <span style={{ marginLeft: 8, color: 'var(--accent)', fontWeight: 600 }}>· {recs.length} recommendations</span>
            )}
          </span>
        </div>

        {/* Right */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
            style={{
              fontSize: 12, fontWeight: 600, padding: '5px 12px',
              borderRadius: 7, border: '1px solid var(--border-default)',
              background: saveStatus === 'saved' ? 'var(--green-dim)' : 'var(--bg-elevated)',
              color: saveStatus === 'saved' ? 'var(--green)' : saveStatus === 'error' ? 'var(--red)' : 'var(--text-secondary)',
              cursor: saveStatus === 'saving' ? 'default' : 'pointer',
              fontFamily: 'var(--font-body)', transition: 'all 0.15s',
              display: 'flex', alignItems: 'center', gap: 5,
            }}
          >
            {saveStatus === 'saving'
              ? <><span className="spinner" style={{ width: 10, height: 10 }} /> Saving…</>
              : saveStatus === 'saved' ? '✓ Saved'
              : saveStatus === 'error' ? '✗ Error'
              : 'Save'}
          </button>

          <button
            onClick={() => { dispatch({ type: 'SET_TAB', tab: 3 }); router.push('/dashboard'); }}
            style={{
              fontSize: 12, fontWeight: 600, padding: '5px 12px',
              borderRadius: 7, border: '1px solid var(--border-default)',
              background: 'var(--bg-elevated)', color: 'var(--text-secondary)',
              cursor: 'pointer', fontFamily: 'var(--font-body)',
            }}
          >
            Advanced view →
          </button>

          <button
            onClick={() => { dispatch({ type: 'RESET_ALL' }); router.push('/dashboard'); }}
            style={{
              fontSize: 12, fontWeight: 600, padding: '5px 12px',
              borderRadius: 7, border: 'none',
              background: 'var(--accent)', color: '#fff',
              cursor: 'pointer', fontFamily: 'var(--font-body)',
            }}
          >
            + New session
          </button>
        </div>
      </div>

      {/* ── MAIN CANVAS (scrollable) ── */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 40px 140px' }}>

          {SECTION_CONFIG.map(({ key, label, description }) => {
            const items = sectionItems[key];
            if (items.length === 0) return null;

            return (
              <div key={key} style={{ marginBottom: 36 }}>
                {/* Section divider */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16,
                }}>
                  <div style={{ flex: 1, height: '0.5px', background: 'var(--border-subtle)' }} />
                  <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{
                      fontSize: 10, fontWeight: 800, letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: key === 'build-first' ? 'var(--accent)' : 'var(--text-muted)',
                    }}>
                      {label}
                    </span>
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      — {description}
                    </span>
                  </div>
                  <div style={{ flex: 1, height: '0.5px', background: 'var(--border-subtle)' }} />
                </div>

                {/* Cards */}
                {key === 'later' ? (
                  <LaterSection
                    items={items}
                    maxScore={maxScore}
                    cardRefs={cardRefs}
                    onTicketsChange={(recIdx, tickets) =>
                      setCardTickets(prev => ({ ...prev, [recIdx]: tickets }))
                    }
                    onMoveToSection={(recIdx, section) =>
                      setHorizonOverrides(prev => ({ ...prev, [recIdx]: section }))
                    }
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {items.map(({ recIdx, rec }) => (
                      <RecommendationCard
                        key={recIdx}
                        rec={rec}
                        recIdx={recIdx}
                        maxScore={maxScore}
                        defaultExpanded={key === 'build-first'}
                        ref={(el) => { cardRefs.current[recIdx] = el; }}
                        onTicketsChange={(tickets) =>
                          setCardTickets(prev => ({ ...prev, [recIdx]: tickets }))
                        }
                        onMoveToSection={(section) =>
                          setHorizonOverrides(prev => ({ ...prev, [recIdx]: section }))
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* AI response card */}
          {(aiResponse || aiLoading) && (
            <div
              className="animate-fade-in"
              style={{
                marginTop: 12,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-xl)',
                padding: '16px 20px',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{
                fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8,
              }}>
                ProdAI
              </div>
              {aiLoading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 13 }}>
                  <span className="spinner" style={{ width: 12, height: 12 }} />
                  Thinking…
                </div>
              ) : (
                <div style={{
                  fontSize: 13.5, color: 'var(--text-secondary)',
                  lineHeight: 1.65, whiteSpace: 'pre-wrap',
                }}>
                  {aiResponse?.text}
                </div>
              )}
              {!aiLoading && (
                <button
                  onClick={() => setAiResponse(null)}
                  style={{
                    marginTop: 10, fontSize: 11, color: 'var(--text-muted)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontFamily: 'var(--font-body)', padding: 0,
                  }}
                >
                  Dismiss
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── BOTTOM BAR (fixed) ── */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        height: 64, flexShrink: 0,
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center',
        padding: '0 40px',
        zIndex: 100,
        backdropFilter: 'blur(12px)',
      }}>
        <div style={{ maxWidth: 760, margin: '0 auto', width: '100%', display: 'flex', gap: 10 }}>
          <input
            type="text"
            className="input"
            placeholder='Ask a follow-up — "move auth redesign to later" · "generate spec for X" · "push all to Jira"'
            value={followUp}
            onChange={e => setFollowUp(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleFollowUp(); }
            }}
            style={{ flex: 1, fontSize: 13 }}
          />
          <button
            className="btn-primary"
            onClick={() => void handleFollowUp()}
            disabled={!followUp.trim() || aiLoading}
            style={{ gap: 6, padding: '8px 20px', flexShrink: 0 }}
          >
            {aiLoading && <span className="spinner" style={{ width: 11, height: 11 }} />}
            Send →
          </button>
        </div>
      </div>
    </div>
  );
}

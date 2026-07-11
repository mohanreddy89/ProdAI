'use client';

import { useState } from 'react';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import { prdToMarkdown } from '@/lib/prompts';

type SectionKey = 'build-first' | 'then-build' | 'next-sprint' | 'later';

/* ── Priority badge config ── */
const PRIORITY_BADGE: Record<string, { bg: string; color: string; border: string }> = {
  Critical:    { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA' },
  High:        { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA' },
  'Then Build':{ bg: '#FFF7ED', color: '#EA580C', border: '#FED7AA' },
  Medium:      { bg: '#FFF7ED', color: '#EA580C', border: '#FED7AA' },
  'Next Sprint':{ bg: '#FEFCE8', color: '#CA8A04', border: '#FEF08A' },
  Low:         { bg: '#F9FAFB', color: '#6B7280', border: '#E5E7EB' },
};

const SECTION_BADGE: Record<SectionKey, { bg: string; color: string; border: string; label: string }> = {
  'build-first': { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA',  label: 'BUILD FIRST' },
  'then-build':  { bg: '#FFF7ED', color: '#EA580C', border: '#FED7AA',  label: 'THEN BUILD'  },
  'next-sprint': { bg: '#FEFCE8', color: '#CA8A04', border: '#FEF08A',  label: 'NEXT SPRINT' },
  'later':       { bg: '#F9FAFB', color: '#6B7280', border: '#E5E7EB',  label: 'LATER'       },
};

const TICKET_TYPE: Record<string, { bg: string; color: string; border: string; label: string }> = {
  Epic:  { bg: 'rgba(108,99,255,0.08)', color: '#6C63FF',  border: 'rgba(108,99,255,0.25)', label: 'EPIC'  },
  Story: { bg: 'rgba(139,92,246,0.08)', color: '#8B5CF6',  border: 'rgba(139,92,246,0.22)', label: 'STORY' },
  Task:  { bg: 'rgba(5,150,105,0.08)',  color: '#059669',  border: 'rgba(5,150,105,0.22)',  label: 'TASK'  },
};

/* ── Props ── */
export interface RecommendationCardProps {
  rec: any;
  recIdx: number;
  maxScore: number;
  section: SectionKey;
  /* state (lifted to CanvasView) */
  spec: any;
  specLoading: boolean;
  specError: string;
  tickets: any[];
  ticketsLoading: boolean;
  ticketsError: string;
  prd: any;
  prdLoading: boolean;
  jiraStatus: 'idle' | 'pushing' | 'done' | 'error';
  jiraPushed: number;
  isExpanded: boolean;
  isPrdExpanded: boolean;
  isActivePanel: boolean;
  isManuallyMoved: boolean;
  /* callbacks */
  onToggleExpand: () => void;
  onOpenPanel: () => void;
  onGenerateSpec: () => void;
  onRetrySpec: () => void;
  onGenerateTickets: () => void;
  onGeneratePrd: () => void;
  onTogglePrd: () => void;
  onPushToJira: () => void;
  onCopyForCursor: () => void;
  onCopyForClaude: () => void;
  onMoveToSection: (section: SectionKey) => void;
  onResetSection: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onOpenPanelPrd: () => void;
}

/* ── RICE Evidence breakdown ── */
function EvidencePill({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1,
      background: '#F9FAFB', border: '0.5px solid #E5E7EB',
      borderRadius: 6, padding: '4px 10px', minWidth: 52,
    }}>
      <span style={{ fontSize: 13, fontWeight: 700, color, fontFamily: 'monospace', lineHeight: 1 }}>
        {value}
      </span>
      <span style={{ fontSize: 9.5, letterSpacing: '0.04em', color: '#9CA3AF', textTransform: 'uppercase' }}>
        {label}
      </span>
    </div>
  );
}

function RiceEvidence({ rec }: { rec: any }) {
  if (rec.rice_score != null && (rec.reach != null || rec.impact != null)) {
    return (
      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', color: '#9CA3AF', textTransform: 'uppercase', marginRight: 2 }}>
            RICE breakdown
          </span>
          {rec.reach      != null && <EvidencePill label="Reach"     value={rec.reach}               color="#6C63FF" />}
          {rec.impact     != null && <EvidencePill label="Impact"    value={rec.impact}              color="#00D4AA" />}
          {rec.confidence != null && <EvidencePill label="Conf %"    value={`${rec.confidence}%`}    color="#F59E0B" />}
          {rec.effort     != null && <EvidencePill label="Effort wk" value={rec.effort}              color="#6B7280" />}
        </div>
        {rec.business_impact && typeof rec.business_impact === 'string' && (
          <div style={{ fontSize: 12, color: '#6B7280', lineHeight: 1.45, paddingLeft: 2 }}>
            {rec.business_impact}
          </div>
        )}
      </div>
    );
  }
  if (rec.ice_score != null && (rec.ice_impact != null || rec.ice_confidence != null)) {
    return (
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', color: '#9CA3AF', textTransform: 'uppercase', marginRight: 2 }}>
          ICE breakdown
        </span>
        {rec.ice_impact     != null && <EvidencePill label="Impact"     value={rec.ice_impact}     color="#6C63FF" />}
        {rec.ice_confidence != null && <EvidencePill label="Confidence" value={rec.ice_confidence} color="#00D4AA" />}
        {rec.ice_ease       != null && <EvidencePill label="Ease"       value={rec.ice_ease}       color="#F59E0B" />}
      </div>
    );
  }
  if (rec.weighted_score != null && rec.ws_user_value != null) {
    return (
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', color: '#9CA3AF', textTransform: 'uppercase', marginRight: 2 }}>
          Score
        </span>
        {rec.ws_user_value          != null && <EvidencePill label="User Val"  value={rec.ws_user_value}          color="#6C63FF" />}
        {rec.ws_business_impact     != null && <EvidencePill label="Biz"       value={rec.ws_business_impact}     color="#00D4AA" />}
        {rec.ws_feasibility         != null && <EvidencePill label="Feasib."   value={rec.ws_feasibility}         color="#F59E0B" />}
        {rec.ws_strategic_alignment != null && <EvidencePill label="Strategy"  value={rec.ws_strategic_alignment} color="#6B7280" />}
      </div>
    );
  }
  if (rec.business_impact && typeof rec.business_impact === 'string') {
    return (
      <div style={{ marginTop: 6, fontSize: 12, color: '#6B7280', lineHeight: 1.45, paddingLeft: 2 }}>
        {rec.business_impact}
      </div>
    );
  }
  return null;
}

export default function RecommendationCard({
  rec, maxScore, section,
  spec, specLoading, specError,
  tickets, ticketsLoading, ticketsError,
  prd, prdLoading,
  jiraStatus, jiraPushed,
  isExpanded, isPrdExpanded, isActivePanel, isManuallyMoved,
  onToggleExpand, onOpenPanel,
  onGenerateSpec, onRetrySpec,
  onGenerateTickets, onGeneratePrd, onTogglePrd,
  onPushToJira, onCopyForCursor, onCopyForClaude,
  onMoveToSection, onResetSection,
  onDragStart, onOpenPanelPrd,
}: RecommendationCardProps) {
  const { isPro } = usePlan();
  const [showUpgrade, setShowUpgrade]   = useState(false);
  const [menuOpen,    setMenuOpen]      = useState(false);
  const [hovered,     setHovered]       = useState(false);
  const [copiedCursor, setCopiedCursor] = useState(false);
  const [copiedClaude, setCopiedClaude] = useState(false);

  const rawScore   = rec.rice_score ?? rec.ice_score ?? rec.weighted_total ?? null;
  const displayScore = rawScore != null && maxScore > 0 ? Math.round((rawScore / maxScore) * 1000) : null;
  const badge = SECTION_BADGE[section];

  const quotes: string[] = [];
  (rec.supportingFeedback || []).slice(0, 2).forEach((f: any) => {
    const text = typeof f === 'string' ? f : (f.feedback || f.text || '');
    if (text) quotes.push(text.slice(0, 180) + (text.length > 180 ? '…' : ''));
  });

  /* Linked Jira ticket IDs */
  const linkedIds: string[] = (rec.jira_tickets || rec.linkedTickets || [])
    .slice(0, 3)
    .map((t: any) => typeof t === 'string' ? t : (t.key || t.id || ''));

  function handleJiraPush() {
    if (!isPro) { setShowUpgrade(true); return; }
    onPushToJira();
  }
  function handleCopyCursor() {
    setCopiedCursor(true); setTimeout(() => setCopiedCursor(false), 2000);
    onCopyForCursor();
  }
  function handleCopyClaude() {
    setCopiedClaude(true); setTimeout(() => setCopiedClaude(false), 2000);
    onCopyForClaude();
  }
  async function handleExportPrd() {
    if (!prd) return;
    const md = prdToMarkdown(prd);
    await navigator.clipboard.writeText(md).catch(() => {});
  }

  return (
    <>
      {showUpgrade && <UpgradeModal feature="Push to Jira" onClose={() => setShowUpgrade(false)} />}

      <div
        style={{
          position: 'relative',
          background: '#fff',
          border: `0.5px solid ${isActivePanel ? '#6C63FF' : hovered ? '#D1D5DB' : '#E5E7EB'}`,
          borderRadius: 12,
          padding: '20px 24px',
          boxShadow: hovered
            ? '0 4px 12px rgba(0,0,0,0.08)'
            : '0 1px 3px rgba(0,0,0,0.06)',
          transform: hovered ? 'translateY(-1px)' : 'none',
          transition: 'all 0.2s ease',
          cursor: 'default',
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        draggable
        onDragStart={onDragStart}
      >
        {/* Drag handle */}
        {hovered && (
          <div
            style={{
              position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)',
              color: '#D1D5DB', fontSize: 14, cursor: 'grab', userSelect: 'none',
              lineHeight: 1, letterSpacing: -1,
            }}
            onMouseDown={e => e.stopPropagation()}
          >
            ⋮⋮
          </div>
        )}

        {/* Manually moved badge */}
        {isManuallyMoved && (
          <div
            style={{
              position: 'absolute', top: 10, right: 44,
              fontSize: 11, background: '#FEF3C7', color: '#92400E',
              borderRadius: 4, padding: '2px 8px', display: 'flex', alignItems: 'center', gap: 4,
            }}
          >
            Manually moved ·{' '}
            <button
              onClick={onResetSection}
              style={{
                background: 'none', border: 'none', color: '#92400E', cursor: 'pointer',
                fontSize: 11, fontFamily: 'var(--font-body)', padding: 0,
                textDecoration: 'underline',
              }}
            >
              ↺
            </button>
          </div>
        )}

        {/* Move kebab */}
        <div style={{ position: 'absolute', top: 14, right: 16 }}>
          <button
            onClick={e => { e.stopPropagation(); setMenuOpen(v => !v); }}
            style={{
              width: 24, height: 24, borderRadius: 5, border: 'none',
              background: menuOpen ? '#F3F4F6' : 'transparent',
              color: '#9CA3AF', cursor: 'pointer', fontSize: 14,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: 'var(--font-body)', transition: 'background 0.1s',
            }}
          >
            ⋮
          </button>
          {menuOpen && (
            <div
              style={{
                position: 'absolute', right: 0, top: '100%', marginTop: 4,
                background: '#fff', border: '0.5px solid #E5E7EB',
                borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                zIndex: 100, minWidth: 160, overflow: 'hidden',
              }}
              onMouseLeave={() => setMenuOpen(false)}
            >
              {([
                ['build-first', 'Build First'],
                ['then-build',  'Then Build'],
                ['next-sprint', 'Next Sprint'],
                ['later',       'Later'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => { onMoveToSection(key); setMenuOpen(false); }}
                  style={{
                    width: '100%', textAlign: 'left', background: 'none', border: 'none',
                    padding: '8px 14px', fontSize: 12.5, color: '#374151',
                    cursor: 'pointer', fontFamily: 'var(--font-body)',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#F9FAFB'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
                >
                  Move to {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── ROW 1: badge + title + score ── */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, paddingRight: 32 }}>
          <span style={{
            fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
            background: badge.bg, color: badge.color, border: `0.5px solid ${badge.border}`,
            borderRadius: 4, padding: '3px 8px', flexShrink: 0, marginTop: 1,
          }}>
            {badge.label}
          </span>
          <span style={{
            fontSize: 16, fontWeight: 600, color: '#111827', flex: 1,
            letterSpacing: '-0.02em', lineHeight: 1.3,
            fontFamily: 'var(--font-display)',
          }}>
            {rec.feature}
          </span>
          {displayScore !== null && (
            <span style={{ fontSize: 12, color: '#9CA3AF', fontFamily: 'monospace', flexShrink: 0, marginTop: 3 }}>
              RICE {displayScore}
            </span>
          )}
        </div>

        {/* ── ROW 1b: RICE evidence ── */}
        <RiceEvidence rec={rec} />

        {/* ── ROW 2: customer quote ── */}
        {quotes[0] && (
          <div style={{
            marginTop: 12, fontSize: 14, color: '#6B7280',
            fontStyle: 'italic', lineHeight: 1.5,
            overflow: 'hidden', display: '-webkit-box',
            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          }}>
            "{quotes[0]}"
          </div>
        )}

        {/* ── ROW 3: linked Jira tags ── */}
        {linkedIds.filter(Boolean).length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {linkedIds.filter(Boolean).map((id, i) => (
              <span key={i} style={{
                fontSize: 11, fontFamily: 'monospace', color: '#6B7280',
                background: '#F3F4F6', borderRadius: 4, padding: '2px 7px',
              }}>
                {id}
              </span>
            ))}
          </div>
        )}

        {/* ── ROW 4: spec change pills + actions ── */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 16,
        }}>
          {spec && (
            <>
              {spec.ui_changes && (
                <span style={{ fontSize: 12, color: '#6B7280' }}>→ UI</span>
              )}
              {spec.workflow_changes?.delta_summary && (
                <span style={{ fontSize: 12, color: '#6B7280' }}>→ Backend</span>
              )}
              {spec.data_model_changes?.new_tables?.length > 0 && (
                <span style={{ fontSize: 12, color: '#6B7280' }}>→ Data</span>
              )}
            </>
          )}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
            <button
              onClick={() => { onOpenPanel(); if (!spec && !specLoading) onGenerateSpec(); }}
              style={{
                fontSize: 12, fontWeight: 500, color: '#6C63FF',
                background: 'none', border: 'none', cursor: 'pointer',
                fontFamily: 'var(--font-body)', padding: 0,
              }}
            >
              See detail →
            </button>
            <button
              onClick={onOpenPanelPrd}
              style={{
                fontSize: 12, fontWeight: 500,
                color: prd ? '#00D4AA' : '#6C63FF',
                background: 'none', border: 'none', cursor: 'pointer',
                fontFamily: 'var(--font-body)', padding: 0,
                display: 'flex', alignItems: 'center', gap: 4,
              }}
              title="Generate PRD for this feature"
            >
              {prdLoading
                ? <><span className="spinner" style={{ width: 9, height: 9 }} /> PRD…</>
                : prd ? '✓ PRD →' : 'PRD →'}
            </button>
            <button
              onClick={() => { onToggleExpand(); if (!isExpanded && !spec && !specLoading) onGenerateSpec(); }}
              style={{
                fontSize: 12, color: '#9CA3AF',
                background: 'none', border: 'none', cursor: 'pointer',
                fontFamily: 'var(--font-body)', padding: 0,
              }}
            >
              {isExpanded ? 'Collapse ↑' : 'Expand ↓'}
            </button>
          </div>
        </div>

        {/* ── EXPANDED INLINE CONTENT ── */}
        {isExpanded && (
          <div style={{ marginTop: 20, borderTop: '0.5px solid #E5E7EB', paddingTop: 20 }}>

            {/* Spec loading */}
            {specLoading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#9CA3AF', fontSize: 13, marginBottom: 16 }}>
                <span className="spinner" style={{ width: 12, height: 12 }} />
                Generating spec…
              </div>
            )}

            {/* Spec error */}
            {specError && !specLoading && (
              <div style={{
                fontSize: 13, color: '#DC2626', background: '#FEF2F2',
                borderRadius: 7, padding: '8px 12px', marginBottom: 16,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                {specError}
                <button
                  onClick={onRetrySpec}
                  style={{ fontSize: 11, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  Retry
                </button>
              </div>
            )}

            {spec && !specLoading && (
              <>
                {/* WHAT CHANGES */}
                <InlineSection label="WHAT CHANGES">
                  {spec.ui_changes && (
                    <InlineChangeRow prefix="UI" text={[
                      ...(spec.ui_changes.screens_affected?.slice(0, 1) || []),
                      ...(spec.ui_changes.new_components?.slice(0, 1).map((c: any) =>
                        typeof c === 'string' ? c : `${c.component}`) || []),
                    ].join(', ')} />
                  )}
                  {spec.workflow_changes?.delta_summary && (
                    <InlineChangeRow prefix="Code" text={spec.workflow_changes.delta_summary} />
                  )}
                  {spec.data_model_changes?.new_tables?.[0] && (
                    <InlineChangeRow
                      prefix="Data"
                      text={`${spec.data_model_changes.new_tables[0].table || spec.data_model_changes.new_tables[0].table_name}`}
                    />
                  )}
                </InlineSection>

                {/* WHY THIS */}
                {quotes.length > 0 && (
                  <InlineSection label="WHY THIS">
                    {quotes.map((q, i) => (
                      <div key={i} style={{
                        background: '#F9FAFB', borderRadius: 7, padding: '10px 14px',
                        fontSize: 13, color: '#6B7280', fontStyle: 'italic', lineHeight: 1.6,
                        marginBottom: 8, borderLeft: '2px solid #E5E7EB',
                      }}>
                        "{q}"
                      </div>
                    ))}
                  </InlineSection>
                )}

                {/* DONE WHEN */}
                {spec.acceptance_criteria?.length > 0 && (
                  <InlineSection label="DONE WHEN">
                    {(spec.acceptance_criteria as any[]).map((ac: any, i: number) => (
                      <div key={i} style={{
                        display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 6,
                      }}>
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, flexShrink: 0, marginTop: 1,
                          border: '1.5px solid #D1D5DB', background: '#fff',
                        }} />
                        <span style={{ fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
                          {ac.criterion || ac}
                        </span>
                      </div>
                    ))}
                  </InlineSection>
                )}

                {/* DEV TICKETS */}
                <InlineSection label="DEV TICKETS">
                  {tickets.length === 0 && !ticketsLoading && (
                    <button
                      onClick={onGenerateTickets}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        fontSize: 12.5, fontWeight: 600, color: '#374151',
                        background: '#F9FAFB', border: '0.5px solid #E5E7EB',
                        borderRadius: 8, padding: '8px 16px', cursor: 'pointer',
                        fontFamily: 'var(--font-body)', transition: 'border-color 0.12s',
                      }}
                      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = '#6C63FF'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = '#E5E7EB'; }}
                    >
                      Generate tickets →
                    </button>
                  )}
                  {ticketsLoading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#9CA3AF', fontSize: 13 }}>
                      <span className="spinner" style={{ width: 11, height: 11 }} />
                      Generating tickets…
                    </div>
                  )}
                  {ticketsError && !ticketsLoading && (
                    <div style={{
                      fontSize: 12.5, color: '#DC2626', background: '#FEF2F2',
                      borderRadius: 7, padding: '6px 10px',
                    }}>
                      {ticketsError}{' '}
                      <button onClick={onGenerateTickets} style={{ color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', fontSize: 11 }}>Retry</button>
                    </div>
                  )}
                  {tickets.length > 0 && <TicketTree tickets={tickets} />}
                </InlineSection>

                {/* ACTION ROW */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
                  paddingTop: 16, borderTop: '0.5px solid #E5E7EB', marginTop: 16,
                }}>
                  <ActionBtn
                    label={
                      jiraStatus === 'pushing' ? `Pushing ${jiraPushed}/${tickets.length}…`
                        : jiraStatus === 'done'    ? `✓ ${jiraPushed} pushed`
                        : jiraStatus === 'error'   ? '✗ Failed — retry'
                        : `Push to Jira →`
                    }
                    primary
                    disabled={tickets.length === 0 || jiraStatus === 'pushing'}
                    onClick={handleJiraPush}
                  />
                  <ActionBtn
                    label={copiedCursor ? '✓ Copied' : 'Copy for Cursor'}
                    disabled={!spec}
                    onClick={handleCopyCursor}
                  />
                  <ActionBtn
                    label={copiedClaude ? '✓ Copied' : 'Copy for Claude Code'}
                    disabled={!spec}
                    onClick={handleCopyClaude}
                  />
                  <ActionBtn
                    label={isPrdExpanded ? 'Close PRD ↑' : 'Generate PRD ↓'}
                    onClick={() => { if (!prd && !prdLoading) onGeneratePrd(); onTogglePrd(); }}
                  />
                  <button
                    onClick={onToggleExpand}
                    style={{
                      marginLeft: 'auto', fontSize: 12, color: '#9CA3AF',
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    Collapse ↑
                  </button>
                </div>

                {/* INLINE PRD */}
                {isPrdExpanded && (
                  <div style={{
                    marginTop: 16,
                    background: '#F9FAFB',
                    borderTop: '0.5px solid #E5E7EB',
                    borderRadius: '0 0 12px 12px',
                    padding: 20,
                    marginLeft: -24, marginRight: -24, marginBottom: -20,
                  }}>
                    {prdLoading ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#9CA3AF', fontSize: 13 }}>
                        <span className="spinner" style={{ width: 12, height: 12 }} />
                        Generating PRD…
                      </div>
                    ) : prd ? (
                      <>
                        {prd.executive_summary && (
                          <PrdSection label="Executive Summary">
                            <p style={{ fontSize: 13, color: '#374151', lineHeight: 1.65, margin: 0 }}>{prd.executive_summary}</p>
                          </PrdSection>
                        )}
                        {prd.problem_statement && (
                          <PrdSection label="Problem Statement">
                            <p style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.65, margin: 0 }}>{prd.problem_statement}</p>
                          </PrdSection>
                        )}
                        {prd.goals?.length > 0 && (
                          <PrdSection label="Success Metrics">
                            {(prd.goals as string[]).slice(0, 3).map((g, i) => (
                              <div key={i} style={{ fontSize: 13, color: '#374151', marginBottom: 4, display: 'flex', gap: 6 }}>
                                <span style={{ color: '#6C63FF', flexShrink: 0 }}>→</span>{g}
                              </div>
                            ))}
                          </PrdSection>
                        )}
                        {prd.user_stories?.length > 0 && (
                          <PrdSection label="Top User Stories">
                            {(prd.user_stories as any[]).slice(0, 3).map((s: any, i: number) => (
                              <div key={i} style={{ fontSize: 13, color: '#374151', marginBottom: 6, lineHeight: 1.5 }}>
                                <strong>{i + 1}.</strong> As a {s.as_a}, I want {s.i_want}.
                              </div>
                            ))}
                          </PrdSection>
                        )}
                        {prd.acceptance_criteria?.length > 0 && (
                          <PrdSection label="Key Acceptance Criteria">
                            {(prd.acceptance_criteria as any[]).slice(0, 4).map((ac: any, i: number) => (
                              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 5 }}>
                                <span style={{ color: '#9CA3AF', flexShrink: 0 }}>☐</span>
                                <span style={{ fontSize: 13, color: '#374151' }}>{ac.criterion || ac}</span>
                              </div>
                            ))}
                          </PrdSection>
                        )}
                        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                          <button onClick={handleExportPrd} style={inlineBtnStyle}>Export as Markdown</button>
                          <button onClick={onTogglePrd} style={inlineBtnStyle}>Collapse PRD ↑</button>
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: 13, color: '#9CA3AF' }}>PRD generation failed. Try again.</div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/* ── Inline helper components ── */
function InlineSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{
        fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase',
        color: '#9CA3AF', marginBottom: 10,
      }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function InlineChangeRow({ prefix, text }: { prefix: string; text: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 5, alignItems: 'flex-start' }}>
      <span style={{ fontSize: 12, color: '#6B7280', flexShrink: 0, minWidth: 60 }}>→ {prefix}</span>
      <span style={{ fontSize: 13, color: '#374151', lineHeight: 1.55 }}>{text}</span>
    </div>
  );
}

function PrdSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{
        fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
        color: '#9CA3AF', marginBottom: 8,
      }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function ActionBtn({ label, primary, disabled, onClick }: {
  label: string; primary?: boolean; disabled?: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        fontSize: 12, fontWeight: 600,
        color: primary ? '#fff' : '#374151',
        background: primary ? '#6C63FF' : '#fff',
        border: primary ? 'none' : '0.5px solid #E5E7EB',
        borderRadius: 6, padding: '7px 14px', cursor: disabled ? 'default' : 'pointer',
        fontFamily: 'var(--font-body)', opacity: disabled ? 0.45 : 1,
        transition: 'opacity 0.15s',
      }}
    >
      {label}
    </button>
  );
}

/* ── Ticket tree (inline) ── */
function TicketTree({ tickets }: { tickets: any[] }) {
  const epics   = tickets.filter(t => t.type === 'Epic');
  const stories = tickets.filter(t => t.type === 'Story');
  const tasks   = tickets.filter(t => t.type === 'Task');

  const totalSP = tickets.reduce((s, t) => s + (t.story_points || 0), 0);

  return (
    <div>
      {/* Summary */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '5px 10px', marginBottom: 8,
        background: '#F9FAFB', border: '0.5px solid #E5E7EB', borderRadius: 6,
        fontSize: 11.5,
      }}>
        <span style={{ color: '#374151', fontWeight: 600 }}>{tickets.length} tickets</span>
        {totalSP > 0 && (
          <span style={{
            marginLeft: 'auto', fontWeight: 700, color: '#6C63FF',
            background: 'rgba(108,99,255,0.08)', border: '0.5px solid rgba(108,99,255,0.2)',
            borderRadius: 99, padding: '1px 7px', fontSize: 10.5,
          }}>
            {totalSP} sp
          </span>
        )}
        <span style={{ fontSize: 10, color: '#9CA3AF', marginLeft: totalSP ? 0 : 'auto' }}>
          {tickets.filter(t => t.type === 'Epic').length} epic · {tickets.filter(t => t.type === 'Story').length} stories · {tickets.filter(t => t.type === 'Task').length} tasks
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {epics.length > 0 ? (
          epics.map(epic => (
            <div key={epic.id}>
              <TicketItem ticket={epic} indent={0} />
              {stories.filter(s => s.epic_id === epic.id).map(story => (
                <div key={story.id}>
                  <TicketItem ticket={story} indent={16} />
                  {tasks.filter(t => t.story_id === story.id).map(task => (
                    <TicketItem key={task.id} ticket={task} indent={32} />
                  ))}
                </div>
              ))}
            </div>
          ))
        ) : (
          tickets.map(t => <TicketItem key={t.id} ticket={t} indent={0} />)
        )}
      </div>
    </div>
  );
}

function TicketItem({ ticket, indent }: { ticket: any; indent: number }) {
  const cfg = TICKET_TYPE[ticket.type] ?? TICKET_TYPE.Task;
  const acs: string[] = Array.isArray(ticket.acceptance_criteria) ? ticket.acceptance_criteria : [];
  const labels: string[] = Array.isArray(ticket.labels) ? ticket.labels.slice(0, 3) : [];

  return (
    <div style={{ marginLeft: indent, marginBottom: 6 }}>
      <div style={{
        background: '#fff',
        border: '0.5px solid #E5E7EB',
        borderLeft: `3px solid ${cfg.color}`,
        borderRadius: 8,
        padding: '10px 14px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      }}>
        {/* ── Row 1: type badge + title + sp ── */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
          <span style={{
            fontSize: 9, fontWeight: 800, letterSpacing: '0.07em',
            background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`,
            borderRadius: 4, padding: '2px 6px', flexShrink: 0, marginTop: 1,
          }}>
            {cfg.label}
          </span>
          <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: '#111827', lineHeight: 1.35 }}>
            {ticket.title}
          </span>
          {ticket.story_points ? (
            <span style={{
              fontSize: 10.5, fontWeight: 700, color: '#6C63FF',
              background: 'rgba(108,99,255,0.08)', border: '0.5px solid rgba(108,99,255,0.2)',
              borderRadius: 99, padding: '2px 8px', flexShrink: 0, whiteSpace: 'nowrap',
            }}>
              {ticket.story_points} sp
            </span>
          ) : null}
        </div>

        {/* ── Row 2: description ── */}
        {ticket.description && (
          <p style={{
            fontSize: 12.5, color: '#6B7280', lineHeight: 1.55,
            margin: '0 0 10px', paddingLeft: 0,
          }}>
            {ticket.description}
          </p>
        )}

        {/* ── Row 3: acceptance criteria ── */}
        {acs.length > 0 && (
          <div style={{ borderTop: '0.5px solid #F3F4F6', paddingTop: 8 }}>
            <div style={{
              fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase',
              color: '#9CA3AF', marginBottom: 6,
            }}>
              Acceptance Criteria
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {acs.map((ac, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <span style={{
                    width: 14, height: 14, borderRadius: 3, flexShrink: 0, marginTop: 1,
                    border: `1.5px solid ${cfg.border}`, background: '#fff', display: 'inline-block',
                  }} />
                  <span style={{ fontSize: 12, color: '#374151', lineHeight: 1.5 }}>{ac}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Row 4: labels ── */}
        {labels.length > 0 && (
          <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
            {labels.map(lbl => (
              <span key={lbl} style={{
                fontSize: 10, color: '#6B7280', background: '#F3F4F6',
                borderRadius: 4, padding: '1px 7px',
              }}>
                {lbl}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const inlineBtnStyle: React.CSSProperties = {
  fontSize: 12, color: '#6B7280', background: '#fff',
  border: '0.5px solid #E5E7EB', borderRadius: 6, padding: '6px 12px',
  cursor: 'pointer', fontFamily: 'var(--font-body)',
};


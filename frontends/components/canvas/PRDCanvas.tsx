'use client';

import { useState } from 'react';
import type { PRDDocument } from '@/lib/types';
import { prdToMarkdown } from '@/lib/prompts';

interface Props {
  prd: PRDDocument;
  recFeature: string;
  onBack: () => void;
  onExportMarkdown?: () => void;
}

/* ── Collapsible section card — mirrors Analysis canvas card style ── */
function SectionCard({
  label,
  defaultOpen = true,
  children,
}: {
  label: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{
      background: '#fff',
      border: '0.5px solid #E5E7EB',
      borderRadius: 12,
      padding: '20px 24px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
      marginBottom: 12,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: open ? 16 : 0,
      }}>
        <span style={{
          fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
          textTransform: 'uppercase', color: '#9CA3AF',
        }}>
          {label}
        </span>
        <button
          onClick={() => setOpen(v => !v)}
          style={{
            fontSize: 12, color: '#9CA3AF',
            background: 'none', border: 'none', cursor: 'pointer',
            fontFamily: 'var(--font-body)', padding: 0,
          }}
        >
          {open ? 'Collapse ↑' : 'See detail →'}
        </button>
      </div>
      {open && children}
    </div>
  );
}

/* ── Chip — mirrors RICE evidence pills ── */
function Chip({ label, value, color = '#6C63FF' }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 1,
      background: '#F9FAFB', border: '0.5px solid #E5E7EB',
      borderRadius: 6, padding: '4px 10px',
    }}>
      <span style={{ fontSize: 12.5, fontWeight: 700, color, fontFamily: 'monospace', lineHeight: 1 }}>
        {value}
      </span>
      <span style={{ fontSize: 9.5, letterSpacing: '0.04em', color: '#9CA3AF', textTransform: 'uppercase' }}>
        {label}
      </span>
    </div>
  );
}

/* ── Change row — mirrors "→ UI / → Code / → Data" in Spec tab ── */
function ChangeRow({ prefix, text }: { prefix: string; text: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 8, alignItems: 'flex-start' }}>
      <span style={{
        fontSize: 11, fontWeight: 700, color: '#6C63FF',
        flexShrink: 0, marginTop: 2, minWidth: 56,
      }}>
        → {prefix}
      </span>
      <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.55 }}>{text}</span>
    </div>
  );
}

/* ── Checkbox row — mirrors "DONE WHEN" in Analysis card ── */
function CheckRow({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 7 }}>
      <div style={{
        width: 16, height: 16, borderRadius: 4, flexShrink: 0, marginTop: 2,
        border: '1.5px solid #D1D5DB', background: '#fff',
      }} />
      <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>{text}</span>
    </div>
  );
}

/* ── Priority badge — like RICE section badge ── */
const PRIORITY_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  'Must Have':    { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA' },
  'Should Have':  { bg: '#FFF7ED', color: '#EA580C', border: '#FED7AA' },
  'Could Have':   { bg: '#FEFCE8', color: '#CA8A04', border: '#FEF08A' },
  "Won't Have":   { bg: '#F9FAFB', color: '#6B7280', border: '#E5E7EB' },
};
function PriorityBadge({ p }: { p: string }) {
  const s = PRIORITY_STYLE[p] || PRIORITY_STYLE['Could Have'];
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
      background: s.bg, color: s.color, border: `0.5px solid ${s.border}`,
      borderRadius: 4, padding: '2px 7px', flexShrink: 0,
    }}>
      {p}
    </span>
  );
}

/* ── Risk badge ── */
const RISK_COLOR: Record<string, string> = {
  High: '#DC2626', Medium: '#EA580C', Low: '#6B7280',
};

export default function PRDCanvas({ prd, recFeature, onBack, onExportMarkdown }: Props) {
  async function handleExport() {
    if (onExportMarkdown) { onExportMarkdown(); return; }
    const md = prdToMarkdown(prd);
    await navigator.clipboard.writeText(md).catch(() => {});
  }

  /* Derive a human-readable timeline summary from the first timeline phase */
  const timelineSummary = prd.timeline?.[0]?.duration
    ? `Timeline: ${prd.timeline.map(p => p.phase).join(' → ')}`
    : '';
  const teamSummary = prd.target_users?.length
    ? `${prd.target_users.length} persona${prd.target_users.length > 1 ? 's' : ''} identified`
    : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

      {/* ── TOP BAR — same pattern as CanvasView's top bar ── */}
      <div style={{
        height: 48, flexShrink: 0,
        background: '#fff',
        borderBottom: '0.5px solid #E5E7EB',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', zIndex: 100,
      }}>
        {/* Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9CA3AF' }}>
          <button
            onClick={onBack}
            style={{
              fontSize: 12, color: '#9CA3AF', background: 'none', border: 'none',
              cursor: 'pointer', fontFamily: 'var(--font-body)', padding: 0,
              transition: 'color 0.12s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#374151'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#9CA3AF'; }}
          >
            ← Priorities
          </button>
          <span>/</span>
          <span>PRD</span>
        </div>

        {/* Center: title */}
        <div style={{
          fontSize: 13, fontWeight: 500, color: '#374151',
          textAlign: 'center', flex: 1, padding: '0 24px',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {recFeature} · PRD
        </div>

        {/* Right: actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <TopBarBtn label="Export Markdown →" onClick={handleExport} />
        </div>
      </div>

      {/* ── SCROLLABLE CANVAS ── */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        <div style={{ padding: '40px 48px 100px' }}>

          {/* Canvas header — mirrors "WHAT TO BUILD NEXT" header */}
          <div style={{ marginBottom: 32 }}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8,
            }}>
              PRODUCT REQUIREMENTS DOCUMENT
            </div>
            <h1 style={{
              fontSize: 22, fontWeight: 700, color: '#111827',
              letterSpacing: '-0.03em', margin: '0 0 8px',
              fontFamily: 'var(--font-display)',
            }}>
              {prd.title}
            </h1>
            <p style={{ fontSize: 14, color: '#6B7280', margin: 0, lineHeight: 1.55 }}>
              {prd.executive_summary}
            </p>
            {(timelineSummary || teamSummary) && (
              <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {timelineSummary && (
                  <span style={{
                    fontSize: 12, color: '#6B7280',
                    background: '#F3F4F6', borderRadius: 5, padding: '3px 9px',
                  }}>
                    {timelineSummary}
                  </span>
                )}
                {teamSummary && (
                  <span style={{
                    fontSize: 12, color: '#6B7280',
                    background: '#F3F4F6', borderRadius: 5, padding: '3px 9px',
                  }}>
                    {teamSummary}
                  </span>
                )}
                <span style={{
                  fontSize: 12, color: '#6B7280',
                  background: '#F3F4F6', borderRadius: 5, padding: '3px 9px',
                }}>
                  v{prd.version}
                </span>
              </div>
            )}
          </div>

          {/* ── PROBLEM ── */}
          {prd.problem_statement && (
            <SectionCard label="PROBLEM">
              <p style={{ fontSize: 14, color: '#374151', lineHeight: 1.65, margin: 0 }}>
                {prd.problem_statement}
              </p>
            </SectionCard>
          )}

          {/* ── GOALS & SUCCESS METRICS ── */}
          {(prd.goals?.length > 0 || prd.success_metrics?.length > 0) && (
            <SectionCard label="GOALS & SUCCESS METRICS">
              {prd.goals?.length > 0 && (
                <div style={{ marginBottom: prd.success_metrics?.length > 0 ? 16 : 0 }}>
                  {prd.goals.map((g, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'flex-start' }}>
                      <span style={{ color: '#00D4AA', flexShrink: 0, marginTop: 2 }}>→</span>
                      <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>{g}</span>
                    </div>
                  ))}
                </div>
              )}
              {prd.success_metrics?.length > 0 && (
                <>
                  <div style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 10,
                  }}>
                    Success Metrics
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {prd.success_metrics.map((m, i) => (
                      <div key={i} style={{
                        background: '#F9FAFB', borderRadius: 8, padding: '10px 14px',
                        borderLeft: '2px solid #E5E7EB',
                      }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginBottom: 4 }}>
                          {m.metric}
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {m.baseline && <Chip label="Baseline" value={m.baseline} color="#6B7280" />}
                          {m.target   && <Chip label="Target"   value={m.target}   color="#00D4AA" />}
                          {m.measurement_method && (
                            <span style={{ fontSize: 12, color: '#9CA3AF', alignSelf: 'center' }}>
                              via {m.measurement_method}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </SectionCard>
          )}

          {/* ── PROPOSED SOLUTION (functional requirements) ── */}
          {prd.functional_requirements?.length > 0 && (
            <SectionCard label="PROPOSED SOLUTION">
              {/* Group by category and render as → Category: requirement rows */}
              {Object.entries(
                prd.functional_requirements.reduce<Record<string, typeof prd.functional_requirements>>((acc, fr) => {
                  const cat = fr.category || 'General';
                  if (!acc[cat]) acc[cat] = [];
                  acc[cat].push(fr);
                  return acc;
                }, {}),
              ).map(([cat, frs]) => (
                <div key={cat} style={{ marginBottom: 12 }}>
                  <ChangeRow prefix={cat} text={frs.map(f => f.requirement).join(' · ')} />
                </div>
              ))}
            </SectionCard>
          )}

          {/* ── USER STORIES ── */}
          {prd.user_stories?.length > 0 && (
            <SectionCard label="USER STORIES" defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {prd.user_stories.map((s, i) => (
                  <div key={i} style={{
                    background: '#F9FAFB', borderRadius: 8, padding: '12px 16px',
                    borderLeft: '2px solid #E5E7EB',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <PriorityBadge p={s.priority} />
                      <span style={{ fontSize: 10, color: '#9CA3AF', fontFamily: 'monospace' }}>{s.id}</span>
                    </div>
                    <div style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.55 }}>
                      As a <strong>{s.as_a}</strong>, I want {s.i_want}{' '}
                      <span style={{ color: '#6B7280' }}>so that {s.so_that}.</span>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {/* ── SCOPE, TEAM & TIMELINE ── */}
          {(prd.target_users?.length > 0 || prd.timeline?.length > 0 || prd.non_goals?.length > 0) && (
            <SectionCard label="SCOPE, TEAM & TIMELINE">
              {prd.target_users?.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8,
                  }}>
                    Target Users
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {prd.target_users.map((u, i) => (
                      <span key={i} style={{
                        fontSize: 12.5, color: '#374151', fontWeight: 600,
                        background: '#F3F4F6', border: '0.5px solid #E5E7EB',
                        borderRadius: 6, padding: '4px 10px',
                      }}>
                        {u.persona}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {prd.timeline?.length > 0 && (
                <div style={{ marginBottom: prd.non_goals?.length > 0 ? 16 : 0 }}>
                  <div style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8,
                  }}>
                    Timeline
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {prd.timeline.map((phase, i) => (
                      <Chip
                        key={i}
                        label={phase.phase}
                        value={phase.duration}
                        color="#6C63FF"
                      />
                    ))}
                  </div>
                </div>
              )}
              {prd.non_goals?.length > 0 && (
                <div>
                  <div style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8,
                  }}>
                    Out of scope
                  </div>
                  {prd.non_goals.map((ng, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 5, alignItems: 'flex-start' }}>
                      <span style={{ color: '#DC2626', flexShrink: 0 }}>✗</span>
                      <span style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.5 }}>{ng}</span>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {/* ── ACCEPTANCE CRITERIA — Given/When/Then checkboxes ── */}
          {prd.acceptance_criteria?.length > 0 && (
            <SectionCard label="ACCEPTANCE CRITERIA">
              {prd.acceptance_criteria.map((ac, i) => (
                <div key={i} style={{ marginBottom: 10 }}>
                  <CheckRow text={ac.criterion} />
                  {ac.test_scenario && (
                    <div style={{
                      fontSize: 12, color: '#9CA3AF', marginLeft: 26, marginTop: -3,
                      fontStyle: 'italic',
                    }}>
                      {ac.test_scenario}
                    </div>
                  )}
                </div>
              ))}
            </SectionCard>
          )}

          {/* ── RISKS ── */}
          {prd.risks?.length > 0 && (
            <SectionCard label="RISKS" defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {prd.risks.map((r, i) => (
                  <div key={i} style={{
                    background: '#F9FAFB', borderRadius: 8, padding: '10px 14px',
                    borderLeft: `2px solid ${RISK_COLOR[r.likelihood] || '#E5E7EB'}`,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{
                        fontSize: 10, fontWeight: 700, color: RISK_COLOR[r.likelihood] || '#6B7280',
                        textTransform: 'uppercase', letterSpacing: '0.06em',
                      }}>
                        {r.likelihood} likelihood
                      </span>
                      <span style={{ fontSize: 10, color: '#9CA3AF' }}>·</span>
                      <span style={{ fontSize: 10, color: '#9CA3AF' }}>{r.impact} impact</span>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#111827', marginBottom: 4 }}>
                      {r.risk}
                    </div>
                    {r.mitigation && (
                      <div style={{ fontSize: 12.5, color: '#6B7280' }}>
                        Mitigation: {r.mitigation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {/* ── OPEN QUESTIONS ── */}
          {prd.open_questions?.length > 0 && (
            <SectionCard label="OPEN QUESTIONS" defaultOpen={false}>
              {prd.open_questions.map((q, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 7, alignItems: 'flex-start' }}>
                  <span style={{ color: '#F59E0B', flexShrink: 0 }}>?</span>
                  <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>{q}</span>
                </div>
              ))}
            </SectionCard>
          )}

        </div>
      </div>
    </div>
  );
}

function TopBarBtn({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        fontSize: 12, fontWeight: 500,
        color: '#374151', background: '#fff',
        border: '0.5px solid #E5E7EB', borderRadius: 6,
        padding: '6px 12px', cursor: disabled ? 'default' : 'pointer',
        fontFamily: 'var(--font-body)', opacity: disabled ? 0.5 : 1,
        transition: 'border-color 0.12s',
      }}
      onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLButtonElement).style.borderColor = '#D1D5DB'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = '#E5E7EB'; }}
    >
      {label}
    </button>
  );
}

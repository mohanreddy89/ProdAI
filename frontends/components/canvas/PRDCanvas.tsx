'use client';

import { useState, useEffect } from 'react';
import type { PRDDocument } from '@/lib/types';
import { prdToMarkdown, buildDevTicketsPrompt, extractJson } from '@/lib/prompts';
import { aiApi, jiraApi } from '@/lib/api';

interface Props {
  prd: PRDDocument;
  recFeature: string;
  onBack: () => void;
  onExportMarkdown?: () => void;
  isPro?: boolean;
  onShowUpgrade?: () => void;
  onUpdate?: (prd: PRDDocument) => void;
}

/* ── Collapsible section card ── */
function SectionCard({
  label, defaultOpen = true, children,
}: {
  label: string; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{
      background: '#fff', border: '0.5px solid #E5E7EB', borderRadius: 12,
      padding: '20px 24px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', marginBottom: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: open ? 16 : 0 }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9CA3AF' }}>
          {label}
        </span>
        <button
          onClick={() => setOpen(v => !v)}
          style={{ fontSize: 12, color: '#9CA3AF', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', padding: 0 }}
        >
          {open ? 'Collapse ↑' : 'See detail →'}
        </button>
      </div>
      {open && children}
    </div>
  );
}

/* ── Chip ── */
function Chip({ label, value, color = '#6C63FF' }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 1,
      background: '#F9FAFB', border: '0.5px solid #E5E7EB', borderRadius: 6, padding: '4px 10px',
    }}>
      <span style={{ fontSize: 12.5, fontWeight: 700, color, fontFamily: 'monospace', lineHeight: 1 }}>{value}</span>
      <span style={{ fontSize: 9.5, letterSpacing: '0.04em', color: '#9CA3AF', textTransform: 'uppercase' }}>{label}</span>
    </div>
  );
}

/* ── Change row ── */
function ChangeRow({ prefix, text }: { prefix: string; text: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 8, alignItems: 'flex-start' }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#6C63FF', flexShrink: 0, marginTop: 2, minWidth: 56 }}>→ {prefix}</span>
      <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.55 }}>{text}</span>
    </div>
  );
}

/* ── Checkbox row ── */
function CheckRow({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 7 }}>
      <div style={{ width: 16, height: 16, borderRadius: 4, flexShrink: 0, marginTop: 2, border: '1.5px solid #D1D5DB', background: '#fff' }} />
      <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>{text}</span>
    </div>
  );
}

/* ── Priority badge ── */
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

const RISK_COLOR: Record<string, string> = { High: '#DC2626', Medium: '#EA580C', Low: '#6B7280' };

/* ── Ticket type badge for dev tickets ── */
const TICKET_TYPE_STYLE: Record<string, { bg: string; color: string }> = {
  Epic:  { bg: '#EDE9FE', color: '#7C3AED' },
  Story: { bg: '#DBEAFE', color: '#1D4ED8' },
  Task:  { bg: '#D1FAE5', color: '#065F46' },
  Bug:   { bg: '#FEE2E2', color: '#991B1B' },
};

/* ── Editable field — textarea for edit mode ── */
function EditableText({
  value, onChange, multiline = false, placeholder = '',
  style = {},
}: {
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  placeholder?: string;
  style?: React.CSSProperties;
}) {
  const base: React.CSSProperties = {
    width: '100%', background: '#F9FAFB', border: '1px solid #6C63FF',
    borderRadius: 6, padding: '6px 10px', fontFamily: 'var(--font-body)',
    fontSize: 14, color: '#374151', outline: 'none', resize: 'vertical',
    boxShadow: '0 0 0 3px rgba(108,99,255,0.08)',
    ...style,
  };
  if (multiline) {
    return (
      <textarea
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        rows={3}
        style={base}
      />
    );
  }
  return (
    <input
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      style={{ ...base, resize: 'none' }}
    />
  );
}

export default function PRDCanvas({ prd, recFeature, onBack, onExportMarkdown, isPro, onShowUpgrade, onUpdate }: Props) {
  const [editMode,          setEditMode]          = useState(false);
  const [editedPrd,         setEditedPrd]         = useState<PRDDocument>(() => ({ ...prd }));
  const [devTickets,        setDevTickets]        = useState<any[]>([]);
  const [devTicketsLoading, setDevTicketsLoading] = useState(false);
  const [devTicketsError,   setDevTicketsError]   = useState('');
  const [jiraLoading,       setJiraLoading]       = useState(false);
  const [jiraPushed,        setJiraPushed]        = useState(0);
  const [jiraDone,          setJiraDone]          = useState(false);
  const [jiraError,         setJiraError]         = useState('');
  const [toast,             setToast]             = useState<string | null>(null);

  useEffect(() => { setEditedPrd({ ...prd }); }, [prd]);

  const displayPrd = editMode ? editedPrd : prd;

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  function toggleEdit() {
    if (editMode) {
      onUpdate?.(editedPrd);
      showToast('PRD saved ✓');
    }
    setEditMode(v => !v);
  }

  function patchPrd(patch: Partial<PRDDocument>) {
    setEditedPrd(prev => ({ ...prev, ...patch }));
  }

  async function generateDevTickets() {
    if (devTicketsLoading) return;
    setDevTicketsLoading(true);
    setDevTicketsError('');
    try {
      const md = prdToMarkdown(displayPrd);
      const { system, user } = buildDevTicketsPrompt(md, 'prd');
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }], 0.0,
      );
      const raw = extractJson(content);
      const tickets: any[] = Array.isArray(raw) ? raw : (raw?.tickets ?? []);
      setDevTickets(tickets);
      setJiraDone(false);
      setJiraPushed(0);
      showToast(`✓ ${tickets.length} dev tickets generated`);
    } catch (e: any) {
      setDevTicketsError(e.message || 'Failed to generate tickets.');
    } finally {
      setDevTicketsLoading(false);
    }
  }

  async function pushToJira() {
    if (!isPro) { onShowUpgrade?.(); return; }
    if (jiraLoading || jiraDone || devTickets.length === 0) return;
    setJiraLoading(true);
    setJiraError('');
    setJiraPushed(0);
    try {
      let pushed = 0;
      for (const ticket of devTickets) {
        await jiraApi.create({
          title: ticket.title,
          description: [
            ticket.description || '',
            ticket.team ? `\nTeam: ${ticket.team}` : '',
            ticket.story_points ? `Story Points: ${ticket.story_points}` : '',
          ].filter(Boolean).join('\n'),
          priority: ticket.priority,
          acceptanceCriteria: ticket.acceptance_criteria,
          ticketType: ticket.type,
        });
        pushed++;
        setJiraPushed(pushed);
      }
      setJiraDone(true);
      showToast(`✓ ${pushed} tickets pushed to Jira`);
    } catch (e: any) {
      setJiraError(e.message || 'Jira push failed.');
    } finally {
      setJiraLoading(false);
    }
  }

  async function handleExport() {
    if (onExportMarkdown) { onExportMarkdown(); return; }
    const md = prdToMarkdown(displayPrd);
    await navigator.clipboard.writeText(md).catch(() => {});
    showToast('PRD markdown copied ✓');
  }

  async function copyTickets() {
    const text = devTickets.map(t => `[${t.type}] ${t.title}\n${t.description || ''}\nAC: ${(t.acceptance_criteria || []).join('; ')}`).join('\n\n');
    await navigator.clipboard.writeText(text).catch(() => {});
    showToast('Tickets copied ✓');
  }

  const timelineSummary = displayPrd.timeline?.[0]?.duration
    ? `Timeline: ${displayPrd.timeline.map(p => p.phase).join(' → ')}` : '';
  const teamSummary = displayPrd.target_users?.length
    ? `${displayPrd.target_users.length} persona${displayPrd.target_users.length > 1 ? 's' : ''} identified` : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 80, left: '50%', transform: 'translateX(-50%)',
          background: '#111827', color: '#fff', borderRadius: 6, padding: '8px 16px',
          fontSize: 12, fontWeight: 600, zIndex: 9999, whiteSpace: 'nowrap',
          pointerEvents: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        }}>
          {toast}
        </div>
      )}

      {/* ── TOP BAR ── */}
      <div style={{
        height: 48, flexShrink: 0, background: '#fff',
        borderBottom: '0.5px solid #E5E7EB',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', zIndex: 100,
      }}>
        {/* Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9CA3AF' }}>
          <button
            onClick={onBack}
            style={{ fontSize: 12, color: '#9CA3AF', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', padding: 0, transition: 'color 0.12s' }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#374151'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#9CA3AF'; }}
          >
            ← Priorities
          </button>
          <span>/</span>
          <span>PRD</span>
        </div>

        {/* Center title */}
        <div style={{ fontSize: 13, fontWeight: 500, color: '#374151', textAlign: 'center', flex: 1, padding: '0 24px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {recFeature} · PRD
        </div>

        {/* Right actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <TopBarBtn
            label={editMode ? '✓ Save edits' : 'Edit PRD'}
            onClick={toggleEdit}
            active={editMode}
          />
          <TopBarBtn label="Export Markdown →" onClick={handleExport} />
          {/* Generate Dev Tickets — FREE */}
          <button
            onClick={generateDevTickets}
            disabled={devTicketsLoading}
            style={{
              fontSize: 12, fontWeight: 600,
              background: devTickets.length > 0 ? '#F0FDF4' : '#F5F3FF',
              color: devTickets.length > 0 ? '#15803D' : '#6C63FF',
              border: `0.5px solid ${devTickets.length > 0 ? '#86EFAC' : 'rgba(108,99,255,0.35)'}`,
              borderRadius: 6, padding: '6px 14px',
              cursor: devTicketsLoading ? 'default' : 'pointer',
              fontFamily: 'var(--font-body)', display: 'flex', alignItems: 'center', gap: 6,
              opacity: devTicketsLoading ? 0.7 : 1, transition: 'all 0.15s',
            }}
          >
            {devTicketsLoading && <span className="spinner" style={{ width: 11, height: 11 }} />}
            {devTickets.length > 0 ? `✓ ${devTickets.length} tickets` : 'Generate Dev Tickets →'}
          </button>
          {/* Push to Jira — PRO */}
          {devTickets.length > 0 && (
            <button
              onClick={pushToJira}
              disabled={jiraLoading || jiraDone}
              style={{
                fontSize: 12, fontWeight: 700,
                background: jiraDone ? '#F0FDF4' : '#6C63FF',
                color: jiraDone ? '#15803D' : '#fff',
                border: jiraDone ? '0.5px solid #86EFAC' : 'none',
                borderRadius: 6, padding: '6px 14px',
                cursor: (jiraLoading || jiraDone) ? 'default' : 'pointer',
                fontFamily: 'var(--font-body)', display: 'flex', alignItems: 'center', gap: 6,
                opacity: jiraLoading ? 0.7 : 1, transition: 'all 0.15s',
              }}
            >
              {jiraLoading
                ? <><span className="spinner" style={{ width: 11, height: 11, borderTopColor: '#fff' }} /> Pushing {jiraPushed}/{devTickets.length}…</>
                : jiraDone
                  ? `✓ Pushed to Jira`
                  : <>Push to Jira →{!isPro && <span style={{ fontSize: 10, background: 'rgba(255,255,255,0.2)', borderRadius: 3, padding: '1px 5px' }}>Pro</span>}</>
              }
            </button>
          )}
        </div>
      </div>

      {/* ── SCROLLABLE CANVAS ── */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        <div style={{ padding: '40px 48px 120px' }}>

          {/* Edit mode notice */}
          {editMode && (
            <div style={{
              marginBottom: 16, padding: '10px 16px',
              background: 'rgba(108,99,255,0.06)', border: '1px solid rgba(108,99,255,0.25)',
              borderRadius: 8, fontSize: 12.5, color: '#6C63FF', fontWeight: 600,
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span>✏️</span> Edit mode — click any field to modify, then click "Save edits" when done.
            </div>
          )}

          {/* Canvas header */}
          <div style={{ marginBottom: 32 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8 }}>
              PRODUCT REQUIREMENTS DOCUMENT
            </div>
            {editMode ? (
              <div style={{ marginBottom: 12 }}>
                <EditableText
                  value={editedPrd.title}
                  onChange={v => patchPrd({ title: v })}
                  placeholder="PRD Title"
                  style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 8 }}
                />
              </div>
            ) : (
              <h1 style={{ fontSize: 22, fontWeight: 700, color: '#111827', letterSpacing: '-0.03em', margin: '0 0 8px', fontFamily: 'var(--font-display)' }}>
                {displayPrd.title}
              </h1>
            )}
            {editMode ? (
              <EditableText
                value={editedPrd.executive_summary || ''}
                onChange={v => patchPrd({ executive_summary: v })}
                multiline
                placeholder="Executive summary…"
                style={{ fontSize: 14 }}
              />
            ) : (
              <p style={{ fontSize: 14, color: '#6B7280', margin: 0, lineHeight: 1.55 }}>
                {displayPrd.executive_summary}
              </p>
            )}
            {(timelineSummary || teamSummary) && (
              <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {timelineSummary && <span style={{ fontSize: 12, color: '#6B7280', background: '#F3F4F6', borderRadius: 5, padding: '3px 9px' }}>{timelineSummary}</span>}
                {teamSummary    && <span style={{ fontSize: 12, color: '#6B7280', background: '#F3F4F6', borderRadius: 5, padding: '3px 9px' }}>{teamSummary}</span>}
                <span style={{ fontSize: 12, color: '#6B7280', background: '#F3F4F6', borderRadius: 5, padding: '3px 9px' }}>v{displayPrd.version}</span>
              </div>
            )}
          </div>

          {/* PROBLEM */}
          {(displayPrd.problem_statement || editMode) && (
            <SectionCard label="PROBLEM">
              {editMode ? (
                <EditableText
                  value={editedPrd.problem_statement || ''}
                  onChange={v => patchPrd({ problem_statement: v })}
                  multiline
                  placeholder="Describe the problem…"
                />
              ) : (
                <p style={{ fontSize: 14, color: '#374151', lineHeight: 1.65, margin: 0 }}>
                  {displayPrd.problem_statement}
                </p>
              )}
            </SectionCard>
          )}

          {/* GOALS & SUCCESS METRICS */}
          {(displayPrd.goals?.length > 0 || displayPrd.success_metrics?.length > 0) && (
            <SectionCard label="GOALS & SUCCESS METRICS">
              {displayPrd.goals?.length > 0 && (
                <div style={{ marginBottom: displayPrd.success_metrics?.length > 0 ? 16 : 0 }}>
                  {editMode ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {editedPrd.goals.map((g, i) => (
                        <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                          <span style={{ color: '#00D4AA', flexShrink: 0, marginTop: 10 }}>→</span>
                          <input
                            value={g}
                            onChange={e => {
                              const updated = [...editedPrd.goals];
                              updated[i] = e.target.value;
                              patchPrd({ goals: updated });
                            }}
                            style={{ flex: 1, background: '#F9FAFB', border: '1px solid #6C63FF', borderRadius: 6, padding: '5px 8px', fontSize: 13.5, color: '#374151', fontFamily: 'var(--font-body)', outline: 'none' }}
                          />
                          <button
                            onClick={() => { const updated = editedPrd.goals.filter((_, j) => j !== i); patchPrd({ goals: updated }); }}
                            style={{ fontSize: 11, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, marginTop: 6 }}
                          >✕</button>
                        </div>
                      ))}
                      <button
                        onClick={() => patchPrd({ goals: [...editedPrd.goals, ''] })}
                        style={{ fontSize: 12, color: '#6C63FF', background: 'none', border: '0.5px dashed #6C63FF', borderRadius: 6, padding: '5px 12px', cursor: 'pointer', fontFamily: 'var(--font-body)', alignSelf: 'flex-start', marginTop: 4 }}
                      >+ Add goal</button>
                    </div>
                  ) : (
                    displayPrd.goals.map((g, i) => (
                      <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'flex-start' }}>
                        <span style={{ color: '#00D4AA', flexShrink: 0, marginTop: 2 }}>→</span>
                        <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>{g}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
              {displayPrd.success_metrics?.length > 0 && (
                <>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 10 }}>
                    Success Metrics
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {displayPrd.success_metrics.map((m, i) => (
                      <div key={i} style={{ background: '#F9FAFB', borderRadius: 8, padding: '10px 14px', borderLeft: '2px solid #E5E7EB' }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginBottom: 4 }}>{m.metric}</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {m.baseline && <Chip label="Baseline" value={m.baseline} color="#6B7280" />}
                          {m.target   && <Chip label="Target"   value={m.target}   color="#00D4AA" />}
                          {m.measurement_method && <span style={{ fontSize: 12, color: '#9CA3AF', alignSelf: 'center' }}>via {m.measurement_method}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </SectionCard>
          )}

          {/* PROPOSED SOLUTION */}
          {displayPrd.functional_requirements?.length > 0 && (
            <SectionCard label="PROPOSED SOLUTION">
              {Object.entries(
                displayPrd.functional_requirements.reduce<Record<string, typeof displayPrd.functional_requirements>>((acc, fr) => {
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

          {/* USER STORIES */}
          {displayPrd.user_stories?.length > 0 && (
            <SectionCard label="USER STORIES" defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {displayPrd.user_stories.map((s, i) => (
                  <div key={i} style={{ background: '#F9FAFB', borderRadius: 8, padding: '12px 16px', borderLeft: '2px solid #E5E7EB' }}>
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

          {/* SCOPE, TEAM & TIMELINE */}
          {(displayPrd.target_users?.length > 0 || displayPrd.timeline?.length > 0 || displayPrd.non_goals?.length > 0) && (
            <SectionCard label="SCOPE, TEAM & TIMELINE">
              {displayPrd.target_users?.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8 }}>Target Users</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {displayPrd.target_users.map((u, i) => (
                      <span key={i} style={{ fontSize: 12.5, color: '#374151', fontWeight: 600, background: '#F3F4F6', border: '0.5px solid #E5E7EB', borderRadius: 6, padding: '4px 10px' }}>
                        {u.persona}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {displayPrd.timeline?.length > 0 && (
                <div style={{ marginBottom: displayPrd.non_goals?.length > 0 ? 16 : 0 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8 }}>Timeline</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {displayPrd.timeline.map((phase, i) => (
                      <Chip key={i} label={phase.phase} value={phase.duration} color="#6C63FF" />
                    ))}
                  </div>
                </div>
              )}
              {displayPrd.non_goals?.length > 0 && (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8 }}>Out of scope</div>
                  {displayPrd.non_goals.map((ng, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 5, alignItems: 'flex-start' }}>
                      <span style={{ color: '#DC2626', flexShrink: 0 }}>✗</span>
                      <span style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.5 }}>{ng}</span>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {/* ACCEPTANCE CRITERIA */}
          {displayPrd.acceptance_criteria?.length > 0 && (
            <SectionCard label="ACCEPTANCE CRITERIA">
              {displayPrd.acceptance_criteria.map((ac, i) => (
                <div key={i} style={{ marginBottom: 10 }}>
                  <CheckRow text={ac.criterion} />
                  {ac.test_scenario && (
                    <div style={{ fontSize: 12, color: '#9CA3AF', marginLeft: 26, marginTop: -3, fontStyle: 'italic' }}>
                      {ac.test_scenario}
                    </div>
                  )}
                </div>
              ))}
            </SectionCard>
          )}

          {/* RISKS */}
          {displayPrd.risks?.length > 0 && (
            <SectionCard label="RISKS" defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {displayPrd.risks.map((r, i) => (
                  <div key={i} style={{ background: '#F9FAFB', borderRadius: 8, padding: '10px 14px', borderLeft: `2px solid ${RISK_COLOR[r.likelihood] || '#E5E7EB'}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: RISK_COLOR[r.likelihood] || '#6B7280', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        {r.likelihood} likelihood
                      </span>
                      <span style={{ fontSize: 10, color: '#9CA3AF' }}>· {r.impact} impact</span>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#111827', marginBottom: 4 }}>{r.risk}</div>
                    {r.mitigation && <div style={{ fontSize: 12.5, color: '#6B7280' }}>Mitigation: {r.mitigation}</div>}
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {/* OPEN QUESTIONS */}
          {displayPrd.open_questions?.length > 0 && (
            <SectionCard label="OPEN QUESTIONS" defaultOpen={false}>
              {displayPrd.open_questions.map((q, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 7, alignItems: 'flex-start' }}>
                  <span style={{ color: '#F59E0B', flexShrink: 0 }}>?</span>
                  <span style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>{q}</span>
                </div>
              ))}
            </SectionCard>
          )}

          {/* ── DEV TICKETS SECTION ── */}
          {(devTickets.length > 0 || devTicketsLoading || devTicketsError) && (
            <div style={{ marginTop: 8 }}>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginBottom: 12, paddingTop: 8, borderTop: '0.5px solid #E5E7EB',
              }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#6C63FF' }}>
                  DEV TICKETS ({devTickets.length})
                </div>
                {devTickets.length > 0 && (
                  <button
                    onClick={copyTickets}
                    style={{ fontSize: 12, color: '#6C63FF', background: 'none', border: '0.5px solid rgba(108,99,255,0.35)', borderRadius: 6, padding: '4px 12px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}
                  >
                    Copy all ↗
                  </button>
                )}
              </div>

              {devTicketsLoading && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#9CA3AF', fontSize: 13, padding: '12px 0' }}>
                  <span className="spinner" style={{ width: 12, height: 12 }} /> Generating dev tickets…
                </div>
              )}

              {devTicketsError && (
                <div style={{ fontSize: 13, color: '#DC2626', background: '#FEF2F2', border: '0.5px solid #FECACA', borderRadius: 8, padding: '10px 14px', marginBottom: 8 }}>
                  {devTicketsError}
                </div>
              )}

              {jiraError && (
                <div style={{ fontSize: 13, color: '#DC2626', background: '#FEF2F2', border: '0.5px solid #FECACA', borderRadius: 8, padding: '10px 14px', marginBottom: 8 }}>
                  Jira push failed: {jiraError}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {devTickets.map((ticket, i) => {
                  const ts = TICKET_TYPE_STYLE[ticket.type] || TICKET_TYPE_STYLE.Task;
                  return (
                    <div key={i} style={{ background: '#fff', border: '0.5px solid #E5E7EB', borderRadius: 10, padding: '16px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      {/* Row 1: type + priority + team + points */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', background: ts.bg, color: ts.color, borderRadius: 4, padding: '2px 7px', flexShrink: 0 }}>
                          {ticket.type || 'Task'}
                        </span>
                        {ticket.id && (
                          <span style={{ fontSize: 10, color: '#9CA3AF', fontFamily: 'monospace', flexShrink: 0 }}>{ticket.id}</span>
                        )}
                        {ticket.priority && (
                          <span style={{
                            fontSize: 10, fontWeight: 600, padding: '1px 7px', borderRadius: 4,
                            background: ticket.priority === 'High' ? '#FEF2F2' : ticket.priority === 'Medium' ? '#FFF7ED' : '#F9FAFB',
                            color: ticket.priority === 'High' ? '#DC2626' : ticket.priority === 'Medium' ? '#EA580C' : '#6B7280',
                            border: `0.5px solid ${ticket.priority === 'High' ? '#FECACA' : ticket.priority === 'Medium' ? '#FED7AA' : '#E5E7EB'}`,
                            flexShrink: 0,
                          }}>
                            {ticket.priority}
                          </span>
                        )}
                        {ticket.team && (
                          <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 8px', borderRadius: 4, background: '#EFF6FF', color: '#1D4ED8', border: '0.5px solid #BFDBFE', flexShrink: 0 }}>
                            👤 {ticket.team}
                          </span>
                        )}
                        {ticket.story_points != null && ticket.story_points > 0 && (
                          <span style={{ fontSize: 10, color: '#6C63FF', fontFamily: 'monospace', marginLeft: 'auto', flexShrink: 0, background: '#F5F3FF', borderRadius: 4, padding: '2px 7px' }}>
                            {ticket.story_points} pts
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#111827', marginBottom: 6, lineHeight: 1.4 }}>
                        {ticket.title}
                      </div>

                      {/* Description */}
                      {ticket.description && (
                        <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.6, marginBottom: 10, paddingLeft: 0 }}>
                          {ticket.description}
                        </div>
                      )}

                      {/* Acceptance Criteria */}
                      {ticket.acceptance_criteria?.length > 0 && (
                        <div style={{ background: '#F9FAFB', borderRadius: 6, padding: '10px 12px' }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>
                            Acceptance Criteria
                          </div>
                          {ticket.acceptance_criteria.map((ac: string, j: number) => (
                            <div key={j} style={{ display: 'flex', gap: 8, marginBottom: 4, alignItems: 'flex-start' }}>
                              <span style={{ color: '#00D4AA', fontSize: 11, flexShrink: 0, marginTop: 2, fontWeight: 700 }}>✓</span>
                              <span style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{ac}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── NO TICKETS YET CTA ── */}
          {devTickets.length === 0 && !devTicketsLoading && (
            <div style={{
              marginTop: 20, padding: '20px 24px',
              background: 'linear-gradient(135deg, rgba(108,99,255,0.05) 0%, rgba(0,212,170,0.04) 100%)',
              border: '0.5px solid rgba(108,99,255,0.2)', borderRadius: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap',
            }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#374151', marginBottom: 3 }}>Ready to build?</div>
                <div style={{ fontSize: 13, color: '#6B7280' }}>
                  Generate dev tickets from this PRD — free. Push to Jira requires Pro.
                </div>
              </div>
              <button
                onClick={generateDevTickets}
                style={{
                  fontSize: 13.5, fontWeight: 700, background: '#6C63FF', color: '#fff', border: 'none',
                  borderRadius: 8, padding: '10px 20px', cursor: 'pointer',
                  fontFamily: 'var(--font-body)', boxShadow: '0 4px 12px rgba(108,99,255,0.3)',
                  display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', flexShrink: 0,
                }}
              >
                Generate Dev Tickets →
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

function TopBarBtn({ label, onClick, disabled, active }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        fontSize: 12, fontWeight: 500,
        color: active ? '#6C63FF' : '#374151',
        background: active ? 'rgba(108,99,255,0.08)' : '#fff',
        border: active ? '0.5px solid rgba(108,99,255,0.4)' : '0.5px solid #E5E7EB',
        borderRadius: 6, padding: '6px 12px',
        cursor: disabled ? 'default' : 'pointer',
        fontFamily: 'var(--font-body)', opacity: disabled ? 0.5 : 1,
        transition: 'border-color 0.12s',
      }}
      onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLButtonElement).style.borderColor = '#D1D5DB'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = active ? 'rgba(108,99,255,0.4)' : '#E5E7EB'; }}
    >
      {label}
    </button>
  );
}

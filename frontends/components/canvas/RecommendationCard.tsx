'use client';

import { useState, forwardRef, useImperativeHandle } from 'react';
import { useApp } from '@/contexts/AppContext';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import { aiApi, jiraApi } from '@/lib/api';
import {
  feedbackContextStr, buildSpecPrompt, extractJson,
  specToMarkdown, buildDevTicketsPrompt,
} from '@/lib/prompts';

/* ── Public handle exposed via ref ── */
export interface CardHandle {
  triggerSpecGeneration: () => void;
}

/* ── Priority badge colours ── */
const PRIORITY_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  Critical: { bg: 'rgba(220,38,38,0.1)',  color: 'var(--red)',    border: 'rgba(220,38,38,0.25)' },
  High:     { bg: 'rgba(217,119,6,0.1)', color: 'var(--amber)',  border: 'rgba(217,119,6,0.25)' },
  Medium:   { bg: 'rgba(91,76,245,0.1)', color: 'var(--accent)', border: 'rgba(91,76,245,0.25)' },
  Low:      { bg: 'var(--bg-elevated)',  color: 'var(--text-muted)', border: 'var(--border-default)' },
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

/* ── Ticket type badge config ── */
const TICKET_TYPE: Record<string, { bg: string; color: string; border: string; label: string }> = {
  Epic:  { bg: 'rgba(91,76,245,0.12)',  color: 'var(--accent)',  border: 'rgba(91,76,245,0.3)',  label: 'EPIC'  },
  Story: { bg: 'rgba(124,58,237,0.1)',  color: '#8B5CF6',        border: 'rgba(124,58,237,0.25)', label: 'STORY' },
  Task:  { bg: 'rgba(5,150,105,0.1)',   color: 'var(--green)',   border: 'rgba(5,150,105,0.25)', label: 'TASK'  },
};

const PRIORITY_DOT: Record<string, string> = {
  High: 'var(--red)', Medium: 'var(--amber)', Low: 'var(--text-muted)', Critical: '#ff2d55',
};

/* ── Single expandable ticket row ── */
function TicketItem({
  ticket, indent = 0,
}: {
  ticket: any;
  indent?: number;
}) {
  const [open, setOpen] = useState(false);
  const cfg = TICKET_TYPE[ticket.type] ?? TICKET_TYPE.Task;
  const acs: string[] = Array.isArray(ticket.acceptance_criteria)
    ? ticket.acceptance_criteria
    : [];
  const hasDetails = ticket.description || acs.length > 0;

  return (
    <div style={{ marginLeft: indent }}>
      <button
        onClick={() => hasDetails && setOpen(v => !v)}
        style={{
          width: '100%', textAlign: 'left', background: 'none', border: 'none',
          cursor: hasDetails ? 'pointer' : 'default',
          fontFamily: 'var(--font-body)', padding: 0,
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 8,
          padding: '7px 10px',
          borderRadius: 7,
          background: open ? 'var(--bg-raised)' : 'transparent',
          transition: 'background 0.12s',
        }}
          onMouseEnter={e => {
            if (hasDetails) (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-raised)';
          }}
          onMouseLeave={e => {
            if (!open) (e.currentTarget as HTMLDivElement).style.background = 'transparent';
          }}
        >
          {/* Type badge */}
          <span style={{
            fontSize: 9, fontWeight: 800, letterSpacing: '0.07em',
            background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`,
            borderRadius: 4, padding: '2px 6px', flexShrink: 0, marginTop: 1,
            whiteSpace: 'nowrap',
          }}>
            {cfg.label}
          </span>

          {/* Priority dot */}
          {ticket.priority && (
            <span style={{
              width: 6, height: 6, borderRadius: '50%', flexShrink: 0, marginTop: 5,
              background: PRIORITY_DOT[ticket.priority] ?? 'var(--text-muted)',
            }} title={ticket.priority} />
          )}

          {/* Title */}
          <span style={{
            flex: 1, fontSize: 12.5, fontWeight: 600,
            color: 'var(--text-primary)', lineHeight: 1.45,
          }}>
            {ticket.title}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, marginTop: 1 }}>
            {/* Story points */}
            {ticket.story_points ? (
              <span style={{
                fontSize: 10, fontWeight: 700,
                background: 'var(--bg-elevated)', color: 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 99, padding: '1px 7px', whiteSpace: 'nowrap',
              }}>
                {ticket.story_points}sp
              </span>
            ) : null}
            {/* Chevron */}
            {hasDetails && (
              <span style={{
                fontSize: 9, color: 'var(--text-muted)',
                display: 'inline-block',
                transform: open ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.18s',
              }}>▼</span>
            )}
          </div>
        </div>
      </button>

      {/* Expanded details */}
      {open && hasDetails && (
        <div style={{
          marginLeft: 10 + indent,
          marginTop: 2, marginBottom: 6,
          padding: '10px 14px',
          background: 'var(--bg-raised)',
          border: '1px solid var(--border-subtle)',
          borderLeft: `3px solid ${cfg.border}`,
          borderRadius: '0 8px 8px 8px',
        }}>
          {ticket.description && (
            <p style={{
              fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6,
              margin: 0, marginBottom: acs.length > 0 ? 10 : 0,
            }}>
              {ticket.description}
            </p>
          )}
          {acs.length > 0 && (
            <div>
              <div style={{
                fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em',
                textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 6,
              }}>
                Acceptance Criteria
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {acs.map((ac, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 7,
                    fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5,
                  }}>
                    <span style={{
                      width: 14, height: 14, borderRadius: 3, flexShrink: 0, marginTop: 1,
                      border: '1.5px solid var(--border-active)', background: 'var(--bg-surface)',
                      display: 'inline-block',
                    }} />
                    {ac}
                  </div>
                ))}
              </div>
            </div>
          )}
          {ticket.labels?.length > 0 && (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
              {ticket.labels.map((l: string) => (
                <span key={l} style={{
                  fontSize: 10, fontWeight: 600, color: 'var(--text-muted)',
                  background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
                  borderRadius: 99, padding: '1px 7px',
                }}>
                  {l}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Ticket tree — epics → stories → tasks, all expandable ── */
function TicketTree({ tickets }: { tickets: any[] }) {
  const epics   = tickets.filter(t => t.type === 'Epic');
  const stories = tickets.filter(t => t.type === 'Story');
  const tasks   = tickets.filter(t => t.type === 'Task');
  const orphans = tickets.filter(t => !['Epic', 'Story', 'Task'].includes(t.type));

  const total = tickets.length;
  const totalSP = tickets.reduce((s, t) => s + (t.story_points || 0), 0);

  return (
    <div>
      {/* Summary row */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '6px 10px', marginBottom: 8,
        background: 'var(--bg-raised)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 7, fontSize: 11.5,
      }}>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
          {total} ticket{total !== 1 ? 's' : ''}
        </span>
        {epics.length > 0 && (
          <span style={{ color: 'var(--text-muted)' }}>
            {epics.length} epic{epics.length !== 1 ? 's' : ''}
          </span>
        )}
        {stories.length > 0 && (
          <span style={{ color: 'var(--text-muted)' }}>
            {stories.length} stor{stories.length !== 1 ? 'ies' : 'y'}
          </span>
        )}
        {tasks.length > 0 && (
          <span style={{ color: 'var(--text-muted)' }}>
            {tasks.length} task{tasks.length !== 1 ? 's' : ''}
          </span>
        )}
        {totalSP > 0 && (
          <span style={{
            marginLeft: 'auto', fontWeight: 700, color: 'var(--accent)',
            background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
            borderRadius: 99, padding: '1px 8px', fontSize: 10.5,
          }}>
            {totalSP} sp total
          </span>
        )}
        <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: epics.length ? 0 : 'auto' }}>
          Click any ticket to expand
        </span>
      </div>

      {/* Tree */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {epics.length > 0 ? (
          epics.map(epic => (
            <div key={epic.id}>
              <TicketItem ticket={epic} indent={0} />
              {stories.filter(s => s.epic_id === epic.id).map(story => (
                <div key={story.id}>
                  <TicketItem ticket={story} indent={16} />
                  {tasks.filter(t => t.story_id === story.id || t.epic_id === epic.id).map(task => (
                    <TicketItem key={task.id} ticket={task} indent={32} />
                  ))}
                </div>
              ))}
            </div>
          ))
        ) : (
          tickets.map(t => <TicketItem key={t.id} ticket={t} indent={0} />)
        )}
        {orphans.map(t => <TicketItem key={t.id} ticket={t} indent={0} />)}
      </div>
    </div>
  );
}

/* ── Props ── */
interface Props {
  rec: any;
  recIdx: number;
  maxScore: number;
  defaultExpanded?: boolean;
  onTicketsChange: (tickets: any[]) => void;
  onMoveToSection: (section: 'build-first' | 'then-build' | 'next-sprint' | 'later') => void;
}

const RecommendationCard = forwardRef<CardHandle, Props>(function RecommendationCard(
  { rec, maxScore, defaultExpanded = false, onTicketsChange, onMoveToSection },
  ref
) {
  const { state } = useApp();
  const { isPro } = usePlan();

  const [expanded,          setExpanded]          = useState(defaultExpanded);
  const [spec,              setSpec]              = useState<any>(null);
  const [specLoading,       setSpecLoading]       = useState(false);
  const [specError,         setSpecError]         = useState('');
  const [tickets,           setTickets]           = useState<any[]>([]);
  const [ticketsLoading,    setTicketsLoading]    = useState(false);
  const [ticketsError,      setTicketsError]      = useState('');
  const [jiraStatus,        setJiraStatus]        = useState<'idle' | 'pushing' | 'done' | 'error'>('idle');
  const [jiraPushed,        setJiraPushed]        = useState(0);
  const [menuOpen,          setMenuOpen]          = useState(false);
  const [copied,            setCopied]            = useState(false);
  const [showUpgradeModal,  setShowUpgradeModal]  = useState(false);

  /* Normalize RICE score to 0-1000 */
  const rawScore = rec.rice_score ?? rec.ice_score ?? rec.weighted_total ?? null;
  const displayScore = rawScore != null && maxScore > 0
    ? Math.round((rawScore / maxScore) * 1000)
    : null;

  /* Customer quotes */
  const quotes: string[] = [];
  if (Array.isArray(rec.supportingFeedback)) {
    rec.supportingFeedback.slice(0, 2).forEach((q: any) => {
      const text = typeof q === 'string' ? q : (q.feedback || q.text || '');
      if (text) quotes.push(text.slice(0, 160));
    });
  }
  if (quotes.length < 2) {
    state.feedbackItems.slice(0, 2 - quotes.length).forEach(f => {
      if (f.text && !quotes.includes(f.text.slice(0, 160))) {
        quotes.push(f.text.slice(0, 160) + (f.text.length > 160 ? '…' : ''));
      }
    });
  }

  /* Spec generation */
  async function generateSpec() {
    if (spec || specLoading) return;
    setSpecLoading(true);
    setSpecError('');
    try {
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const { system, user } = buildSpecPrompt(rec, ctx);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }], 0.0
      );
      setSpec(extractJson(content));
    } catch (e: any) {
      setSpecError(e.message || 'Failed to generate spec. Try again.');
    } finally {
      setSpecLoading(false);
    }
  }

  async function handleExpand() {
    const next = !expanded;
    setExpanded(next);
    if (next && !spec && !specLoading) {
      await generateSpec();
    }
  }

  /* Expose ref handle */
  useImperativeHandle(ref, () => ({
    triggerSpecGeneration: async () => {
      setExpanded(true);
      await generateSpec();
    },
  }));

  /* Ticket generation */
  async function generateTickets() {
    if (!spec || ticketsLoading) return;
    setTicketsLoading(true);
    setTicketsError('');
    try {
      const md = specToMarkdown(spec);
      const { system, user } = buildDevTicketsPrompt(md, 'requirement');
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }], 0.0
      );
      const raw = extractJson(content);
      const parsed: any[] = Array.isArray(raw) ? raw : (raw?.tickets ?? []);
      setTickets(parsed);
      onTicketsChange(parsed);
    } catch (e: any) {
      setTicketsError(e.message || 'Failed to generate tickets. Try again.');
    } finally {
      setTicketsLoading(false);
    }
  }

  /* Jira push */
  async function pushToJira() {
    if (!tickets.length || jiraStatus === 'pushing') return;
    setJiraStatus('pushing');
    let pushed = 0;
    try {
      for (const ticket of tickets) {
        await jiraApi.create({
          title: ticket.title,
          description: ticket.description,
          priority: ticket.priority,
          acceptanceCriteria: ticket.acceptance_criteria,
          ticketType: ticket.type,
        });
        pushed++;
        setJiraPushed(pushed);
      }
      setJiraStatus('done');
    } catch {
      setJiraStatus('error');
    }
  }

  function handleJiraPush() {
    if (!isPro) { setShowUpgradeModal(true); return; }
    pushToJira();
  }

  /* Copy spec to clipboard */
  async function copySpec() {
    if (!spec) return;
    try {
      const md = specToMarkdown(spec);
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: `1px solid ${expanded ? 'var(--accent-border)' : 'var(--border-default)'}`,
      borderRadius: 'var(--radius-xl)',
      overflow: 'hidden',
      boxShadow: expanded ? 'var(--shadow-md)' : 'var(--shadow-sm)',
      transition: 'border-color 0.15s, box-shadow 0.15s',
      position: 'relative',
    }}>
      {showUpgradeModal && (
        <UpgradeModal feature="Push to Jira" onClose={() => setShowUpgradeModal(false)} />
      )}

      {/* ── COLLAPSED HEADER ── */}
      <div style={{ padding: '16px 20px' }}>
        {/* Row 1: badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <PriorityBadge priority={rec.priority || 'Medium'} />
          {displayScore != null && (
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
              {displayScore} pts
            </span>
          )}
          {rec.category && (
            <span style={{
              fontSize: 10, fontWeight: 600, color: 'var(--text-muted)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
              borderRadius: 99, padding: '2px 7px',
            }}>
              {rec.category}
            </span>
          )}
          {/* Move menu */}
          <div style={{ marginLeft: 'auto', position: 'relative' }}>
            <button
              onClick={() => setMenuOpen(v => !v)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--text-muted)', padding: '2px 6px', borderRadius: 5,
                fontSize: 14, fontFamily: 'var(--font-body)',
              }}
              title="Move to section"
            >
              ⋮
            </button>
            {menuOpen && (
              <div style={{
                position: 'absolute', right: 0, top: '100%', marginTop: 4,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-default)',
                borderRadius: 8, overflow: 'hidden',
                boxShadow: 'var(--shadow-lg)',
                zIndex: 50, minWidth: 160,
              }}>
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
                      padding: '8px 14px', fontSize: 12.5, color: 'var(--text-secondary)',
                      cursor: 'pointer', fontFamily: 'var(--font-body)',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-raised)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
                  >
                    Move to {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Row 2: title */}
        <div style={{
          fontSize: 16, fontWeight: 700, color: 'var(--text-primary)',
          letterSpacing: '-0.02em', lineHeight: 1.3,
          fontFamily: 'var(--font-display)', marginBottom: 10,
        }}>
          {rec.feature}
        </div>

        {/* Row 3: first quote (always visible) */}
        {quotes[0] && (
          <div style={{
            fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.55,
            fontStyle: 'italic', marginBottom: 12,
            borderLeft: '2px solid var(--accent-border)', paddingLeft: 10,
          }}>
            "{quotes[0]}"
          </div>
        )}

        {/* Row 4: quick spec preview (if spec exists and not expanded) */}
        {!expanded && spec && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
            {spec.ui_changes?.screens_affected?.[0] && (
              <div style={{ display: 'flex', gap: 6, marginBottom: 3 }}>
                <span style={{ color: 'var(--accent)', fontWeight: 700 }}>→</span>
                <span>{spec.ui_changes.screens_affected[0]}</span>
              </div>
            )}
            {spec.ui_changes?.new_components?.[0] && (
              <div style={{ display: 'flex', gap: 6 }}>
                <span style={{ color: 'var(--accent)', fontWeight: 700 }}>→</span>
                <span>
                  {typeof spec.ui_changes.new_components[0] === 'string'
                    ? spec.ui_changes.new_components[0]
                    : spec.ui_changes.new_components[0]?.description || spec.ui_changes.new_components[0]?.component}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Row 5: footer CTAs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            onClick={handleExpand}
            style={{
              fontSize: 12, fontWeight: 600, color: 'var(--accent)',
              background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
              borderRadius: 7, padding: '5px 12px', cursor: 'pointer',
              fontFamily: 'var(--font-body)',
              display: 'flex', alignItems: 'center', gap: 5,
              transition: 'all 0.12s',
            }}
          >
            {specLoading
              ? <><span className="spinner" style={{ width: 10, height: 10 }} /> Loading spec…</>
              : expanded
                ? 'Collapse ↑'
                : spec
                  ? 'See full spec ↓'
                  : 'See full spec ↓'
            }
          </button>

          {tickets.length > 0 && (
            <button
              onClick={handleJiraPush}
              disabled={jiraStatus === 'pushing'}
              style={{
                fontSize: 12, fontWeight: 600,
                color: jiraStatus === 'done' ? 'var(--green)' : 'var(--text-secondary)',
                background: jiraStatus === 'done' ? 'var(--green-dim)' : 'var(--bg-elevated)',
                border: `1px solid ${jiraStatus === 'done' ? 'rgba(5,150,105,0.25)' : 'var(--border-default)'}`,
                borderRadius: 7, padding: '5px 12px', cursor: 'pointer',
                fontFamily: 'var(--font-body)',
                display: 'flex', alignItems: 'center', gap: 5,
              }}
            >
              {jiraStatus === 'pushing'
                ? <><span className="spinner" style={{ width: 10, height: 10 }} /> Pushing {jiraPushed}/{tickets.length}…</>
                : jiraStatus === 'done'
                  ? `✓ ${jiraPushed} pushed`
                  : `Push ${tickets.length} to Jira →`}
            </button>
          )}
        </div>
      </div>

      {/* ── EXPANDED CONTENT ── */}
      {expanded && (
        <div style={{ borderTop: '1px solid var(--border-subtle)' }}>

          {/* Spec loading / error */}
          {specLoading && (
            <div style={{
              padding: '20px 20px',
              display: 'flex', alignItems: 'center', gap: 10,
              color: 'var(--text-muted)', fontSize: 13,
            }}>
              <span className="spinner" style={{ width: 14, height: 14 }} />
              Generating spec for {rec.feature}…
            </div>
          )}

          {specError && (
            <div style={{ padding: '16px 20px' }}>
              <div style={{
                fontSize: 13, color: 'var(--red)',
                background: 'var(--red-dim)', borderRadius: 8, padding: '10px 14px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                {specError}
                <button
                  onClick={() => { setSpecError(''); generateSpec(); }}
                  style={{ fontSize: 11, fontWeight: 600, color: 'var(--red)', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {spec && !specLoading && (
            <div style={{ padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>

              {/* WHY THIS */}
              <div>
                <div style={{
                  fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                  textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 10,
                }}>
                  WHY THIS
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {quotes.map((q, i) => (
                    <div key={i} style={{
                      background: 'var(--bg-raised)',
                      border: '1px solid var(--border-subtle)',
                      borderLeft: '3px solid var(--accent-border)',
                      borderRadius: 8, padding: '10px 14px',
                      fontSize: 13, color: 'var(--text-secondary)',
                      lineHeight: 1.6, fontStyle: 'italic',
                    }}>
                      "{q}"
                    </div>
                  ))}
                </div>
                {spec.customer_evidence?.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    {(spec.customer_evidence as string[]).slice(0, 2).map((e, i) => (
                      <div key={i} style={{
                        fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic',
                        paddingLeft: 12, borderLeft: '2px solid var(--border-subtle)',
                        marginTop: 5,
                      }}>
                        "{e}"
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* PROBLEM */}
              {spec.problem_statement && (
                <div>
                  <div style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8,
                  }}>
                    PROBLEM
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                    {spec.problem_statement}
                  </div>
                </div>
              )}

              {/* WHAT CHANGES */}
              <div>
                <div style={{
                  fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                  textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 10,
                }}>
                  WHAT CHANGES
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {/* UI changes */}
                  {spec.ui_changes && (
                    <div style={{
                      background: 'var(--bg-raised)', borderRadius: 8,
                      border: '1px solid var(--border-subtle)', padding: '12px 14px',
                    }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' }}>UI</div>
                      {spec.ui_changes.screens_affected?.length > 0 && (
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 4 }}>
                          <strong>Screens:</strong> {spec.ui_changes.screens_affected.join(', ')}
                        </div>
                      )}
                      {(spec.ui_changes.new_components || []).slice(0, 3).map((c: any, i: number) => (
                        <div key={i} style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 6, marginTop: 3 }}>
                          <span style={{ color: 'var(--accent)', fontWeight: 700, flexShrink: 0 }}>+</span>
                          <span>{typeof c === 'string' ? c : `${c.component} — ${c.description}`}</span>
                        </div>
                      ))}
                      {spec.ui_changes.ux_notes && (
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6, fontStyle: 'italic' }}>
                          {spec.ui_changes.ux_notes}
                        </div>
                      )}
                    </div>
                  )}
                  {/* Data model */}
                  {spec.data_model_changes?.new_tables?.length > 0 && (
                    <div style={{
                      background: 'var(--bg-raised)', borderRadius: 8,
                      border: '1px solid var(--border-subtle)', padding: '12px 14px',
                    }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--purple)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' }}>DATA</div>
                      {spec.data_model_changes.new_tables.slice(0, 2).map((t: any, i: number) => (
                        <div key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 3 }}>
                          <strong>+ Table:</strong> <code style={{ fontSize: 11, background: 'var(--bg-elevated)', padding: '1px 5px', borderRadius: 3 }}>{t.table || t.table_name}</code>
                          {t.reason && <span style={{ color: 'var(--text-muted)' }}> — {t.reason}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Workflow */}
                  {spec.workflow_changes?.delta_summary && (
                    <div style={{
                      background: 'var(--bg-raised)', borderRadius: 8,
                      border: '1px solid var(--border-subtle)', padding: '12px 14px',
                    }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--green)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' }}>WORKFLOW</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{spec.workflow_changes.delta_summary}</div>
                    </div>
                  )}
                </div>
              </div>

              {/* ACCEPTANCE CRITERIA */}
              {spec.acceptance_criteria?.length > 0 && (
                <div>
                  <div style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 10,
                  }}>
                    ACCEPTANCE CRITERIA
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(spec.acceptance_criteria as any[]).map((ac: any, i: number) => (
                      <div key={i} style={{
                        display: 'flex', gap: 10, alignItems: 'flex-start',
                        padding: '8px 12px',
                        background: 'var(--bg-raised)',
                        borderRadius: 7,
                        border: '1px solid var(--border-subtle)',
                      }}>
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, flexShrink: 0, marginTop: 1,
                          border: '1.5px solid var(--border-active)',
                          background: 'var(--bg-surface)',
                        }} />
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 2 }}>
                            {ac.id || `AC-${i + 1}`}
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                            {ac.criterion}
                          </div>
                          {ac.how_to_test && (
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3, fontStyle: 'italic' }}>
                              Test: {ac.how_to_test}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* DEV TICKETS */}
              <div>
                <div style={{
                  fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                  textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 10,
                }}>
                  DEV TICKETS
                </div>

                {tickets.length === 0 && !ticketsLoading && (
                  <button
                    onClick={generateTickets}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)',
                      background: 'var(--bg-elevated)', border: '1px solid var(--border-default)',
                      borderRadius: 8, padding: '8px 16px', cursor: 'pointer',
                      fontFamily: 'var(--font-body)', transition: 'all 0.12s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--accent-border)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)'; }}
                  >
                    Generate tickets →
                  </button>
                )}

                {ticketsLoading && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 13 }}>
                    <span className="spinner" style={{ width: 12, height: 12 }} />
                    Generating tickets…
                  </div>
                )}

                {ticketsError && (
                  <div style={{
                    fontSize: 12.5, color: 'var(--red)',
                    background: 'var(--red-dim)', borderRadius: 7, padding: '8px 12px',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}>
                    {ticketsError}
                    <button onClick={() => { setTicketsError(''); generateTickets(); }}
                      style={{ fontSize: 11, color: 'var(--red)', background: 'none', border: 'none', cursor: 'pointer' }}>
                      Retry
                    </button>
                  </div>
                )}

                {tickets.length > 0 && <TicketTree tickets={tickets} />}
              </div>

              {/* FOOTER ACTIONS */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                flexWrap: 'wrap',
                paddingTop: 16, borderTop: '1px solid var(--border-subtle)',
              }}>
                {tickets.length > 0 && (
                  <button
                    onClick={handleJiraPush}
                    disabled={jiraStatus === 'pushing'}
                    style={{
                      fontSize: 12.5, fontWeight: 600,
                      color: jiraStatus === 'done' ? 'var(--green)' : '#fff',
                      background: jiraStatus === 'done' ? 'var(--green-dim)' : 'var(--accent)',
                      border: `1px solid ${jiraStatus === 'done' ? 'rgba(5,150,105,0.25)' : 'transparent'}`,
                      borderRadius: 8, padding: '7px 16px', cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}
                  >
                    {jiraStatus === 'pushing'
                      ? <><span className="spinner" style={{ width: 11, height: 11 }} /> Pushing {jiraPushed}/{tickets.length}…</>
                      : jiraStatus === 'done'
                        ? `✓ ${jiraPushed} tickets pushed`
                        : jiraStatus === 'error'
                          ? '✗ Push failed — retry'
                          : `Push ${tickets.length} tickets to Jira →`}
                  </button>
                )}

                <button
                  onClick={copySpec}
                  style={{
                    fontSize: 12.5, fontWeight: 600,
                    color: copied ? 'var(--green)' : 'var(--text-secondary)',
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-default)',
                    borderRadius: 8, padding: '7px 14px', cursor: 'pointer',
                    fontFamily: 'var(--font-body)',
                  }}
                >
                  {copied ? '✓ Copied' : 'Copy spec'}
                </button>

                <button
                  onClick={() => setExpanded(false)}
                  style={{
                    marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontFamily: 'var(--font-body)',
                  }}
                >
                  Collapse ↑
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default RecommendationCard;

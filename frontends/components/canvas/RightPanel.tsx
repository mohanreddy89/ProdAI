'use client';

import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import { useState } from 'react';
import { prdToMarkdown } from '@/lib/prompts';

type Tab = 'spec' | 'dev-tasks' | 'prd';

interface Props {
  open: boolean;
  rec: any | null;
  recIdx: number | null;
  displayScore: number | null;
  activeTab: Tab;
  spec: any;
  specLoading: boolean;
  specError: string;
  tickets: any[];
  ticketsLoading: boolean;
  prd: any;
  prdLoading: boolean;
  jiraStatus: 'idle' | 'pushing' | 'done' | 'error';
  jiraPushed: number;
  onTabChange: (tab: Tab) => void;
  onClose: () => void;
  onGenerateSpec: () => void;
  onGenerateTickets: () => void;
  onGeneratePrd: () => void;
  onPushToJira: () => void;
  onCopyForCursor: () => void;
  onCopyForClaude: () => void;
}

const SECTION_COLORS: Record<string, string> = {
  Critical: '#ff2d55', High: '#DC2626', Medium: '#EA580C', Low: '#6B7280',
};

export default function RightPanel({
  open, rec, recIdx, displayScore, activeTab,
  spec, specLoading, specError, tickets, ticketsLoading, prd, prdLoading,
  jiraStatus, jiraPushed,
  onTabChange, onClose, onGenerateSpec, onGenerateTickets, onGeneratePrd,
  onPushToJira, onCopyForCursor, onCopyForClaude,
}: Props) {
  const { isPro } = usePlan();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [copiedCursor, setCopiedCursor] = useState(false);
  const [copiedClaude, setCopiedClaude] = useState(false);

  function handleCopyCursor() { setCopiedCursor(true); setTimeout(() => setCopiedCursor(false), 2000); onCopyForCursor(); }
  function handleCopyClaude() { setCopiedClaude(true); setTimeout(() => setCopiedClaude(false), 2000); onCopyForClaude(); }
  function handleJiraPush() {
    if (!isPro) { setShowUpgrade(true); return; }
    onPushToJira();
  }

  async function exportMarkdown() {
    if (!prd) return;
    const md = prdToMarkdown(prd);
    await navigator.clipboard.writeText(md).catch(() => {});
  }

  return (
    <>
      {showUpgrade && <UpgradeModal feature="Push to Jira" onClose={() => setShowUpgrade(false)} />}

      <div style={{
        position: 'fixed', right: 0, top: 0, bottom: 0,
        width: 320,
        background: '#0B0E1A',
        borderLeft: '0.5px solid rgba(255,255,255,0.06)',
        transform: open ? 'translateX(0)' : 'translateX(320px)',
        transition: 'transform 0.25s cubic-bezier(0.4,0,0.2,1)',
        display: 'flex', flexDirection: 'column',
        zIndex: 150,
        overflowY: 'auto',
      }}>

        {!rec ? null : (
          <>
            {/* Header */}
            <div style={{ padding: '20px 20px 0', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  {rec.priority && (
                    <span style={{
                      fontSize: 10, fontWeight: 800, letterSpacing: '0.08em',
                      textTransform: 'uppercase', color: SECTION_COLORS[rec.priority] || '#6B7280',
                      marginBottom: 6, display: 'block',
                    }}>
                      {rec.priority}
                    </span>
                  )}
                  <div style={{
                    fontSize: 14, fontWeight: 700, color: '#F5F4EF',
                    lineHeight: 1.35, letterSpacing: '-0.01em',
                    fontFamily: 'var(--font-display)',
                  }}>
                    {rec.feature}
                  </div>
                  {displayScore !== null && (
                    <div style={{ fontSize: 12, color: '#00D4AA', fontFamily: 'monospace', marginTop: 5 }}>
                      RICE {displayScore}
                    </div>
                  )}
                </div>
                <button
                  onClick={onClose}
                  style={{
                    width: 28, height: 28, borderRadius: 7,
                    background: 'rgba(255,255,255,0.07)', border: 'none',
                    color: '#8C92B3', cursor: 'pointer', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 16, fontFamily: 'var(--font-body)',
                    transition: 'background 0.12s',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.12)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.07)'; }}
                >
                  ×
                </button>
              </div>

              {/* Tabs */}
              <div style={{
                display: 'flex', gap: 0, marginTop: 16,
                borderBottom: '0.5px solid rgba(255,255,255,0.08)',
              }}>
                {(['spec', 'dev-tasks', 'prd'] as Tab[]).map(tab => (
                  <button
                    key={tab}
                    onClick={() => {
                      onTabChange(tab);
                      if (tab === 'dev-tasks' && !tickets.length && !ticketsLoading && spec) onGenerateTickets();
                      if (tab === 'prd' && !prd && !prdLoading && spec) onGeneratePrd();
                    }}
                    style={{
                      padding: '10px 14px', fontSize: 13, fontWeight: 500,
                      color: activeTab === tab ? '#fff' : '#8C92B3',
                      background: 'none', border: 'none',
                      borderBottom: `2px solid ${activeTab === tab ? '#6C63FF' : 'transparent'}`,
                      cursor: 'pointer', fontFamily: 'var(--font-body)',
                      textTransform: 'capitalize',
                      transition: 'color 0.12s, border-color 0.12s',
                      marginBottom: -1,
                    }}
                  >
                    {tab === 'dev-tasks' ? 'Dev Tasks' : tab === 'prd' ? 'PRD' : 'Spec'}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <div style={{ flex: 1, padding: '20px', overflowY: 'auto' }}>

              {/* ── SPEC TAB ── */}
              {activeTab === 'spec' && (
                <SpecTab
                  spec={spec}
                  specLoading={specLoading}
                  specError={specError}
                  rec={rec}
                  jiraStatus={jiraStatus}
                  jiraPushed={jiraPushed}
                  ticketsCount={tickets.length}
                  copiedCursor={copiedCursor}
                  copiedClaude={copiedClaude}
                  hasSpec={!!spec}
                  onGenerateSpec={onGenerateSpec}
                  onJiraPush={handleJiraPush}
                  onCopyCursor={handleCopyCursor}
                  onCopyClaude={handleCopyClaude}
                />
              )}

              {/* ── DEV TASKS TAB ── */}
              {activeTab === 'dev-tasks' && (
                <DevTasksTab
                  tickets={tickets}
                  ticketsLoading={ticketsLoading}
                  spec={spec}
                  copiedCursor={copiedCursor}
                  copiedClaude={copiedClaude}
                  onGenerateTickets={onGenerateTickets}
                  onCopyCursor={handleCopyCursor}
                  onCopyClaude={handleCopyClaude}
                />
              )}

              {/* ── PRD TAB ── */}
              {activeTab === 'prd' && (
                <PrdTab
                  prd={prd}
                  prdLoading={prdLoading}
                  spec={spec}
                  onGeneratePrd={onGeneratePrd}
                  onExportMarkdown={exportMarkdown}
                />
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}

/* ── Spec tab ── */
function SpecTab({
  spec, specLoading, specError, rec, jiraStatus, jiraPushed, ticketsCount,
  copiedCursor, copiedClaude, hasSpec,
  onGenerateSpec, onJiraPush, onCopyCursor, onCopyClaude,
}: any) {
  if (specLoading) return <LoadingDots text="Generating spec…" />;
  if (specError) return (
    <div style={{ fontSize: 13, color: '#ff6b6b', marginBottom: 12 }}>
      {specError}
      <button onClick={onGenerateSpec} style={{ marginLeft: 8, color: '#6C63FF', background: 'none', border: 'none', cursor: 'pointer', fontSize: 12 }}>Retry</button>
    </div>
  );
  if (!spec) return (
    <button onClick={onGenerateSpec} style={darkBtnStyle}>Generate spec →</button>
  );

  const quotes: string[] = [];
  const fb: any[] = rec.supportingFeedback || [];
  fb.slice(0, 2).forEach((f: any) => {
    const t = typeof f === 'string' ? f : (f.feedback || f.text || '');
    if (t) quotes.push(t);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Why this */}
      {quotes.length > 0 && (
        <Section label="WHY THIS">
          {quotes.map((q, i) => (
            <div key={i} style={{
              background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: 12,
              fontSize: 13, color: '#F5F4EF', fontStyle: 'italic', lineHeight: 1.6,
              marginBottom: 8,
            }}>
              "{q}"
            </div>
          ))}
        </Section>
      )}

      {/* What changes */}
      <Section label="WHAT CHANGES">
        {spec.ui_changes && (
          <ChangeRow prefix="UI" text={[
            ...(spec.ui_changes.screens_affected?.slice(0, 1) || []),
            ...(spec.ui_changes.new_components?.slice(0, 1).map((c: any) => typeof c === 'string' ? c : `${c.component}`) || []),
          ].join(', ')} />
        )}
        {spec.workflow_changes?.delta_summary && (
          <ChangeRow prefix="Code" text={spec.workflow_changes.delta_summary} />
        )}
        {spec.data_model_changes?.new_tables?.[0] && (
          <ChangeRow
            prefix="Data"
            text={`${spec.data_model_changes.new_tables[0].table || spec.data_model_changes.new_tables[0].table_name}`}
          />
        )}
      </Section>

      {/* Done when */}
      {spec.acceptance_criteria?.length > 0 && (
        <Section label="DONE WHEN">
          {(spec.acceptance_criteria as any[]).map((ac: any, i: number) => (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
              <span style={{
                width: 14, height: 14, borderRadius: 3, flexShrink: 0, marginTop: 2,
                border: '1.5px solid rgba(108,99,255,0.4)',
                background: 'rgba(108,99,255,0.06)',
                display: 'inline-block',
              }} />
              <span style={{ fontSize: 13, color: '#F5F4EF', lineHeight: 1.5 }}>
                {ac.criterion || ac}
              </span>
            </div>
          ))}
        </Section>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          onClick={onJiraPush}
          disabled={ticketsCount === 0}
          style={{
            ...darkBtnStyle,
            background: jiraStatus === 'done' ? 'rgba(0,212,170,0.15)' : '#6C63FF',
            color: jiraStatus === 'done' ? '#00D4AA' : '#fff',
            opacity: ticketsCount === 0 ? 0.4 : 1,
            cursor: ticketsCount === 0 ? 'default' : 'pointer',
          }}
        >
          {jiraStatus === 'pushing'
            ? `Pushing ${jiraPushed}/${ticketsCount}…`
            : jiraStatus === 'done'
              ? `✓ ${jiraPushed} tickets pushed`
              : jiraStatus === 'error'
                ? '✗ Push failed — retry'
                : ticketsCount > 0
                  ? `Push ${ticketsCount} tickets to Jira →`
                  : 'Push to Jira (generate tickets first)'}
        </button>
        <button
          onClick={onCopyCursor}
          disabled={!hasSpec}
          style={{ ...outlineBtnStyle, opacity: hasSpec ? 1 : 0.4 }}
        >
          {copiedCursor ? '✓ Copied' : 'Copy for Cursor'}
        </button>
        <button
          onClick={onCopyClaude}
          disabled={!hasSpec}
          style={{ ...outlineBtnStyle, opacity: hasSpec ? 1 : 0.4 }}
        >
          {copiedClaude ? '✓ Copied' : 'Copy for Claude Code'}
        </button>
      </div>
    </div>
  );
}

/* ── Dev Tasks tab ── */
function DevTasksTab({
  tickets, ticketsLoading, spec,
  copiedCursor, copiedClaude,
  onGenerateTickets, onCopyCursor, onCopyClaude,
}: any) {
  if (ticketsLoading) return <LoadingDots text="Creating tickets…" />;
  if (!spec) return <p style={{ fontSize: 13, color: '#8C92B3' }}>Generate spec first.</p>;
  if (tickets.length === 0) return (
    <button onClick={onGenerateTickets} style={darkBtnStyle}>Generate dev tasks →</button>
  );

  const epics   = tickets.filter((t: any) => t.type === 'Epic');
  const stories = tickets.filter((t: any) => t.type === 'Story');
  const tasks   = tickets.filter((t: any) => t.type === 'Task');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {epics.map((epic: any) => (
        <div key={epic.id} style={{ borderLeft: '2px solid rgba(108,99,255,0.4)', paddingLeft: 12 }}>
          <TicketRow ticket={epic} color="#6C63FF" label="EPIC" />
          {stories.filter((s: any) => s.epic_id === epic.id).map((story: any) => (
            <div key={story.id} style={{ borderLeft: '2px solid rgba(139,92,246,0.3)', paddingLeft: 12, marginTop: 8 }}>
              <TicketRow ticket={story} color="#8B5CF6" label="STORY" />
              {tasks.filter((t: any) => t.story_id === story.id).map((task: any) => (
                <div key={task.id} style={{ paddingLeft: 12, marginTop: 6 }}>
                  <TicketRow ticket={task} color="#00D4AA" label="TASK" />
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}

      {/* Flat list if no epics */}
      {epics.length === 0 && tickets.map((t: any) => (
        <TicketRow key={t.id} ticket={t} color="#00D4AA" label={t.type || 'TASK'} />
      ))}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        <button onClick={onCopyCursor} style={outlineBtnStyle}>
          {copiedCursor ? '✓ Copied' : 'Copy for Cursor'}
        </button>
        <button onClick={onCopyClaude} style={outlineBtnStyle}>
          {copiedClaude ? '✓ Copied' : 'Copy for Claude Code'}
        </button>
      </div>
    </div>
  );
}

function TicketRow({ ticket, color, label }: any) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginBottom: 6 }}>
      <button
        onClick={() => setOpen(v => !v)}
        style={{
          width: '100%', textAlign: 'left', background: 'none', border: 'none',
          cursor: 'pointer', fontFamily: 'var(--font-body)', padding: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
          <span style={{
            fontSize: 9, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase',
            color, background: `${color}18`, border: `1px solid ${color}44`,
            borderRadius: 4, padding: '2px 5px', flexShrink: 0, marginTop: 1,
          }}>
            {label}
          </span>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: '#F5F4EF', lineHeight: 1.4, flex: 1 }}>
            {ticket.title}
          </span>
          {ticket.story_points && (
            <span style={{ fontSize: 10, color: '#8C92B3', flexShrink: 0, fontFamily: 'monospace' }}>
              {ticket.story_points}sp
            </span>
          )}
        </div>
      </button>
      {open && (
        <div style={{ marginTop: 6, paddingLeft: 8, borderLeft: `2px solid ${color}44` }}>
          {ticket.description && (
            <p style={{ fontSize: 12, color: '#8C92B3', lineHeight: 1.55, margin: '0 0 6px' }}>
              {ticket.description}
            </p>
          )}
          {ticket.file_or_component && (
            <div style={{ fontSize: 11, color: '#00D4AA', fontFamily: 'monospace', marginBottom: 4 }}>
              {ticket.file_or_component}
            </div>
          )}
          {(ticket.acceptance_criteria || []).slice(0, 2).map((ac: string, i: number) => (
            <div key={i} style={{ fontSize: 11.5, color: '#8C92B3', marginBottom: 3, display: 'flex', gap: 6 }}>
              <span style={{ color, flexShrink: 0 }}>☐</span>
              {ac}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── PRD tab ── */
function PrdTab({ prd, prdLoading, spec, onGeneratePrd, onExportMarkdown }: any) {
  if (prdLoading) return <LoadingDots text="Generating PRD…" />;
  if (!spec) return <p style={{ fontSize: 13, color: '#8C92B3' }}>Generate spec first.</p>;
  if (!prd) return <button onClick={onGeneratePrd} style={darkBtnStyle}>Generate PRD →</button>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {prd.executive_summary && (
        <Section label="EXECUTIVE SUMMARY">
          <p style={{ fontSize: 13, color: '#F5F4EF', lineHeight: 1.65, margin: 0 }}>{prd.executive_summary}</p>
        </Section>
      )}
      {prd.problem_statement && (
        <Section label="PROBLEM">
          <p style={{ fontSize: 13, color: '#8C92B3', lineHeight: 1.65, margin: 0 }}>{prd.problem_statement}</p>
        </Section>
      )}
      {prd.goals?.length > 0 && (
        <Section label="GOALS">
          {(prd.goals as string[]).map((g, i) => (
            <div key={i} style={{ fontSize: 13, color: '#F5F4EF', marginBottom: 4, display: 'flex', gap: 6 }}>
              <span style={{ color: '#00D4AA', flexShrink: 0 }}>→</span>
              {g}
            </div>
          ))}
        </Section>
      )}
      {prd.user_stories?.length > 0 && (
        <Section label="USER STORIES">
          {(prd.user_stories as any[]).slice(0, 3).map((s: any, i: number) => (
            <div key={i} style={{ fontSize: 12.5, color: '#F5F4EF', marginBottom: 8, lineHeight: 1.5 }}>
              As a <strong>{s.as_a}</strong>, I want {s.i_want} so that {s.so_that}.
            </div>
          ))}
        </Section>
      )}
      {prd.acceptance_criteria?.length > 0 && (
        <Section label="ACCEPTANCE CRITERIA">
          {(prd.acceptance_criteria as any[]).slice(0, 3).map((ac: any, i: number) => (
            <div key={i} style={{ fontSize: 12.5, color: '#F5F4EF', marginBottom: 6, display: 'flex', gap: 6 }}>
              <span style={{ color: '#6C63FF', flexShrink: 0 }}>☐</span>
              {ac.criterion || ac}
            </div>
          ))}
        </Section>
      )}
      <button onClick={onExportMarkdown} style={darkBtnStyle}>Export Markdown →</button>
    </div>
  );
}

/* ── Shared helpers ── */
function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{
        fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
        color: '#8C92B3', marginBottom: 10,
      }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function ChangeRow({ prefix, text }: { prefix: string; text: string }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'flex-start' }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#6C63FF', flexShrink: 0, marginTop: 1, minWidth: 40 }}>
        → {prefix}
      </span>
      <span style={{ fontSize: 13, color: '#F5F4EF', lineHeight: 1.55 }}>{text}</span>
    </div>
  );
}

function LoadingDots({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#8C92B3', fontSize: 13 }}>
      <span className="spinner" style={{ width: 12, height: 12, borderTopColor: '#00D4AA' }} />
      {text}
    </div>
  );
}

const darkBtnStyle: React.CSSProperties = {
  width: '100%', padding: '10px', background: '#6C63FF', color: '#fff',
  border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500,
  cursor: 'pointer', fontFamily: 'var(--font-body)', textAlign: 'center',
  transition: 'opacity 0.15s',
};

const outlineBtnStyle: React.CSSProperties = {
  width: '100%', padding: '10px',
  background: 'transparent', color: '#fff',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 8, fontSize: 13, fontWeight: 400,
  cursor: 'pointer', fontFamily: 'var(--font-body)', textAlign: 'center',
  transition: 'border-color 0.15s',
};

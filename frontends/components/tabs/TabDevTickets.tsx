'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import { aiApi, jiraApi } from '@/lib/api';
import { buildDevTicketsPrompt, prdToMarkdown, extractJson } from '@/lib/prompts';
import type { DevTicket, TicketType, TicketPriority } from '@/lib/types';

/* ── Icons ── */
const Icons = {
  Ticket: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 3l-4 4-4-4"/>
    </svg>
  ),
  Sparkle: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.88 5.76a1 1 0 0 0 .95.69H21l-4.94 3.59a1 1 0 0 0-.36 1.12L17.56 20 12 16.5 6.44 20l1.86-5.84a1 1 0 0 0-.36-1.12L3 9.45h6.17a1 1 0 0 0 .95-.69L12 3z"/>
    </svg>
  ),
  Copy: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
    </svg>
  ),
  Download: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  ),
  Refresh: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
    </svg>
  ),
  Check: () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  ),
  ChevronDown: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  ),
  Filter: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
    </svg>
  ),
  FileText: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
    </svg>
  ),
  Lightning: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
    </svg>
  ),
};

const TYPE_CONFIG: Record<TicketType, { color: string; bg: string; border: string; label: string }> = {
  Epic:  { color: '#7C3AED', bg: 'rgba(124,58,237,0.09)',  border: 'rgba(124,58,237,0.22)', label: 'EPIC' },
  Story: { color: '#0891B2', bg: 'rgba(8,145,178,0.09)',   border: 'rgba(8,145,178,0.22)',  label: 'STORY' },
  Task:  { color: '#059669', bg: 'rgba(5,150,105,0.09)',   border: 'rgba(5,150,105,0.22)',  label: 'TASK' },
  Spike: { color: '#D97706', bg: 'rgba(217,119,6,0.09)',   border: 'rgba(217,119,6,0.22)',  label: 'SPIKE' },
};

const PRIORITY_CONFIG: Record<TicketPriority, { color: string; bg: string }> = {
  Critical: { color: '#DC2626', bg: 'rgba(220,38,38,0.09)' },
  High:     { color: '#EA580C', bg: 'rgba(234,88,12,0.09)' },
  Medium:   { color: '#D97706', bg: 'rgba(217,119,6,0.09)' },
  Low:      { color: '#6B6B8A', bg: 'rgba(107,107,138,0.09)' },
};

const SP_COLOR = (sp: number) => sp <= 2 ? '#059669' : sp <= 5 ? '#D97706' : '#DC2626';

function JiraIcon({ size = 13, color = '#0052CC' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M11.53 2c0 2.4 1.97 4.35 4.35 4.35H17.7v1.76c0 2.4 1.95 4.34 4.35 4.35V2.84a.84.84 0 0 0-.84-.84zM6.77 6.8a4.362 4.362 0 0 0 4.35 4.34h1.82v1.77a4.362 4.362 0 0 0 4.35 4.34V7.63a.84.84 0 0 0-.83-.83zM2 11.6c0 2.4 1.95 4.34 4.35 4.34h1.82v1.77C8.17 20.1 10.12 22 12.52 22v-9.6a.84.84 0 0 0-.84-.8z"/>
    </svg>
  );
}

/* ── Single ticket card ── */
function TicketCard({ ticket, onCopy, copied }: { ticket: DevTicket; onCopy: () => void; copied: boolean }) {
  const { state } = useApp();
  const { isPro } = usePlan();
  const [expanded, setExpanded] = useState(false);
  const [jiraLoading, setJiraLoading] = useState(false);
  const [jiraResult, setJiraResult] = useState<{ issueKey: string; issueUrl: string } | null>(null);
  const [jiraError, setJiraError] = useState('');
  const [showUpgrade, setShowUpgrade] = useState(false);
  const tc = TYPE_CONFIG[ticket.type] || TYPE_CONFIG.Task;
  const pc = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.Medium;

  async function sendToJira(e: React.MouseEvent) {
    e.stopPropagation();
    setJiraLoading(true);
    setJiraError('');
    try {
      const result = await jiraApi.create({
        title: ticket.title,
        description: ticket.description,
        priority: ticket.priority,
        acceptanceCriteria: ticket.acceptance_criteria,
        projectKey: state.jiraProjectKey ?? undefined,
        ticketType: ticket.type,
      });
      setJiraResult({ issueKey: result.issueKey, issueUrl: result.issueUrl });
    } catch (err: any) {
      setJiraError(err.message || 'Failed to create Jira issue');
    } finally {
      setJiraLoading(false);
    }
  }

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: `1px solid ${expanded ? tc.border : 'var(--border-subtle)'}`,
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      boxShadow: expanded ? 'var(--shadow-md)' : 'var(--shadow-xs)',
      transition: 'border-color 0.15s, box-shadow 0.15s',
      marginLeft: ticket.type === 'Story' ? 20 : ticket.type === 'Task' ? 40 : ticket.type === 'Spike' ? 40 : 0,
    }}>
      {/* Header row */}
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', cursor: 'pointer' }}
        onClick={() => setExpanded(e => !e)}
      >
        {/* Type badge */}
        <span style={{
          fontSize: 9.5, fontWeight: 800, letterSpacing: '0.06em', padding: '2px 7px',
          borderRadius: 4, background: tc.bg, color: tc.color, border: `1px solid ${tc.border}`,
          flexShrink: 0, fontFamily: 'var(--font-mono)',
        }}>
          {tc.label}
        </span>

        {/* ID */}
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
          {ticket.id}
        </span>

        {/* Title */}
        <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.3 }}>
          {ticket.title}
        </span>

        {/* Priority */}
        <span style={{
          fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 99,
          background: pc.bg, color: pc.color, flexShrink: 0,
        }}>
          {ticket.priority}
        </span>

        {/* Story points */}
        {ticket.story_points > 0 && (
          <span style={{
            width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
            background: `${SP_COLOR(ticket.story_points)}18`,
            color: SP_COLOR(ticket.story_points),
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 11, fontWeight: 800,
          }}>
            {ticket.story_points}
          </span>
        )}

        {/* Copy */}
        <button
          onClick={e => { e.stopPropagation(); onCopy(); }}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '4px 9px',
            background: copied ? 'var(--green-dim)' : 'var(--bg-raised)',
            border: `1px solid ${copied ? 'rgba(5,150,105,0.2)' : 'var(--border-subtle)'}`,
            borderRadius: 6, fontSize: 11, fontWeight: 600,
            color: copied ? 'var(--green)' : 'var(--text-muted)',
            cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0,
            transition: 'all 0.13s',
          }}
        >
          {copied ? <Icons.Check /> : <Icons.Copy />}
          {copied ? 'Copied' : 'Copy'}
        </button>

        {/* Send to Jira — Pro only */}
        {showUpgrade && <UpgradeModal feature="Jira integration" onClose={() => setShowUpgrade(false)} />}
        {!isPro ? (
          <button
            onClick={e => { e.stopPropagation(); setShowUpgrade(true); }}
            style={{
              display: 'flex', alignItems: 'center', gap: 4, padding: '4px 9px',
              background: 'rgba(91,76,245,0.08)', border: '1px solid rgba(91,76,245,0.25)',
              borderRadius: 6, fontSize: 11, fontWeight: 600, color: '#7C70F7',
              cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0,
            }}
          >
            🔒 Jira
          </button>
        ) : state.jiraConnected && (
          jiraResult ? (
            <a
              href={jiraResult.issueUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 9px',
                background: 'rgba(0,82,204,0.08)', border: '1px solid rgba(0,82,204,0.2)',
                borderRadius: 6, fontSize: 11, fontWeight: 700,
                color: '#0052CC', textDecoration: 'none', flexShrink: 0,
              }}
            >
              <Icons.Check /> {jiraResult.issueKey}
            </a>
          ) : (
            <button
              onClick={sendToJira}
              disabled={jiraLoading}
              title={jiraError || 'Send to Jira'}
              style={{
                display: 'flex', alignItems: 'center', gap: 4, padding: '4px 9px',
                background: jiraError ? 'rgba(220,38,38,0.07)' : 'rgba(0,82,204,0.07)',
                border: `1px solid ${jiraError ? 'rgba(220,38,38,0.2)' : 'rgba(0,82,204,0.18)'}`,
                borderRadius: 6, fontSize: 11, fontWeight: 600,
                color: jiraError ? '#DC2626' : '#0052CC',
                cursor: jiraLoading ? 'not-allowed' : 'pointer',
                fontFamily: 'var(--font-body)', flexShrink: 0,
                opacity: jiraLoading ? 0.7 : 1, transition: 'all 0.13s',
              }}
            >
              {jiraLoading
                ? <span style={{ width: 11, height: 11, border: '2px solid rgba(0,82,204,0.25)', borderTopColor: '#0052CC', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
                : <JiraIcon size={12} color={jiraError ? '#DC2626' : '#0052CC'} />}
              {jiraLoading ? 'Sending…' : jiraError ? '⚠ Retry' : 'Jira'}
            </button>
          )
        )}

        {/* Expand */}
        <span style={{ color: 'var(--text-muted)', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', display: 'flex', flexShrink: 0 }}>
          <Icons.ChevronDown />
        </span>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--border-subtle)' }} className="animate-fade-in">

          {/* Description */}
          <div style={{ paddingTop: 14, marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>Description</div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>{ticket.description}</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>

            {/* Acceptance Criteria */}
            {ticket.acceptance_criteria?.length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 8 }}>Acceptance Criteria</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {ticket.acceptance_criteria.map((ac, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--green-dim)', border: '1.5px solid rgba(5,150,105,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                        <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                      </div>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{ac}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Definition of Done */}
            {ticket.definition_of_done?.length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 8 }}>Definition of Done</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {ticket.definition_of_done.map((d, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <div style={{ width: 18, height: 18, borderRadius: 4, background: 'var(--accent-dim)', border: '1.5px solid var(--accent-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                        <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                      </div>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{d}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* Technical Notes */}
          {ticket.technical_notes && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>Technical Notes</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, background: 'var(--bg-raised)', padding: '10px 12px', borderRadius: 8, fontFamily: 'var(--font-mono)' }}>
                {ticket.technical_notes}
              </div>
            </div>
          )}

          {/* Complexity rationale */}
          {(ticket as any).complexity_rationale && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 5 }}>Complexity Rationale</div>
              <div style={{ fontSize: 12, color: 'var(--accent)', background: 'var(--accent-dim)', borderRadius: 7, padding: '7px 10px', border: '1px solid var(--accent-border)', lineHeight: 1.5 }}>
                {(ticket as any).complexity_rationale}
              </div>
            </div>
          )}

          {/* Traceability — Task → FR → User Story → Evidence */}
          {(ticket as any).traceability && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 5 }}>Traceability</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, background: 'var(--bg-raised)', borderRadius: 8, padding: '8px 12px', border: '1px solid var(--border-subtle)' }}>
                {[
                  { label: 'FR', val: (ticket as any).traceability.functional_requirement },
                  { label: 'US', val: (ticket as any).traceability.user_story },
                  { label: 'Evidence', val: (ticket as any).traceability.customer_evidence },
                ].map(({ label, val }) => val ? (
                  <div key={label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <code style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-dim)', padding: '1px 6px', borderRadius: 4, flexShrink: 0 }}>{label}</code>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{val}</span>
                  </div>
                ) : null)}
              </div>
            </div>
          )}

          {/* Inferred task warning */}
          {(ticket as any).is_inferred && (
            <div style={{ marginTop: 10, background: 'rgba(245,166,35,0.08)', border: '1px solid rgba(245,166,35,0.25)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: 'var(--amber)' }}>
              <strong>Inferred task</strong> — No direct FR or user story ancestor in the PRD.
              {(ticket as any).inferred_reason && <span> {(ticket as any).inferred_reason}</span>}
              <span style={{ display: 'block', marginTop: 4, fontWeight: 600 }}>Requires PM or tech lead confirmation before sprint inclusion.</span>
            </div>
          )}

          {/* Labels + Dependencies row */}
          <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
            {ticket.labels?.length > 0 && (
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginRight: 2 }}>Labels:</span>
                {ticket.labels.map((l, i) => (
                  <span key={i} style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 99, background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border-default)' }}>{l}</span>
                ))}
              </div>
            )}
            {ticket.dependencies?.length > 0 && (
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginRight: 2 }}>Deps:</span>
                {ticket.dependencies.map((d, i) => (
                  <span key={i} style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 99, background: 'var(--amber-dim)', color: 'var(--amber)', border: '1px solid rgba(217,119,6,0.2)', fontFamily: 'var(--font-mono)' }}>{d}</span>
                ))}
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}

/* ── Main component ── */
export default function TabDevTickets() {
  const { state, dispatch } = useApp();
  const { isPro } = usePlan();

  const [showUpgrade, setShowUpgrade] = useState(false);
  const [sourceType, setSourceType] = useState<'prd' | 'requirement'>('requirement');
  const [requirement, setRequirement] = useState('');
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [filterType, setFilterType]   = useState<TicketType | 'All'>('All');
  const [filterPriority, setFilterPriority] = useState<TicketPriority | 'All'>('All');
  const [copiedId, setCopiedId]       = useState<string | null>(null);
  const [allCopied, setAllCopied]     = useState(false);

  const tickets = state.devTickets;
  const prd     = state.prd;

  async function generate() {
    const source = sourceType === 'prd' && prd ? prdToMarkdown(prd) : requirement.trim();
    if (!source) return;
    setLoading(true);
    setError('');
    try {
      const prompt = buildDevTicketsPrompt(source, sourceType === 'prd' && prd ? 'prd' : 'requirement');
      const { content } = await aiApi.chat(
        [{ role: 'system', content: prompt.system }, { role: 'user', content: prompt.user }],
        0.0
      );
      const parsed: DevTicket[] = extractJson(content);
      dispatch({ type: 'SET_DEV_TICKETS', tickets: parsed });
    } catch (e: any) {
      setError(e.message || 'Generation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function copyTicket(ticket: DevTicket) {
    const md = [
      `## [${ticket.type}] ${ticket.id}: ${ticket.title}`,
      `**Priority:** ${ticket.priority} | **Story Points:** ${ticket.story_points}`,
      ticket.epic_id ? `**Epic:** ${ticket.epic_id}` : '',
      `\n### Description\n${ticket.description}`,
      ticket.acceptance_criteria?.length ? `\n### Acceptance Criteria\n${ticket.acceptance_criteria.map(ac => `- [ ] ${ac}`).join('\n')}` : '',
      ticket.definition_of_done?.length  ? `\n### Definition of Done\n${ticket.definition_of_done.map(d => `- [ ] ${d}`).join('\n')}` : '',
      ticket.technical_notes             ? `\n### Technical Notes\n${ticket.technical_notes}` : '',
      ticket.labels?.length              ? `\n**Labels:** ${ticket.labels.join(', ')}` : '',
      ticket.dependencies?.length        ? `**Dependencies:** ${ticket.dependencies.join(', ')}` : '',
    ].filter(Boolean).join('\n');
    navigator.clipboard.writeText(md);
    setCopiedId(ticket.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function copyAllTickets() {
    const md = tickets.map(t => [
      `## [${t.type}] ${t.id}: ${t.title}`,
      `**Priority:** ${t.priority} | **Story Points:** ${t.story_points}`,
      t.description,
      t.acceptance_criteria?.length ? `\nAC:\n${t.acceptance_criteria.map(ac => `- [ ] ${ac}`).join('\n')}` : '',
      t.definition_of_done?.length  ? `\nDoD:\n${t.definition_of_done.map(d => `- [ ] ${d}`).join('\n')}` : '',
    ].filter(Boolean).join('\n')).join('\n\n---\n\n');
    navigator.clipboard.writeText(md);
    setAllCopied(true);
    setTimeout(() => setAllCopied(false), 2000);
  }

  function downloadCSV() {
    const header = ['ID', 'Type', 'Epic', 'Title', 'Priority', 'Story Points', 'Labels', 'Dependencies', 'Description'];
    const rows = tickets.map(t => [
      t.id, t.type, t.epic_id || '', t.title.replace(/,/g, ' '),
      t.priority, t.story_points, t.labels?.join('; ') || '',
      t.dependencies?.join('; ') || '', t.description.replace(/\n/g, ' ').replace(/,/g, ' ').slice(0, 200),
    ]);
    const csv = [header, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'dev-tickets.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const FREE_TICKET_LIMIT = 5;
  const visibleTickets = isPro ? tickets : tickets.slice(0, FREE_TICKET_LIMIT);
  const filtered = visibleTickets.filter(t =>
    (filterType === 'All'     || t.type     === filterType) &&
    (filterPriority === 'All' || t.priority === filterPriority)
  );

  const counts = {
    Epic:  tickets.filter(t => t.type === 'Epic').length,
    Story: tickets.filter(t => t.type === 'Story').length,
    Task:  tickets.filter(t => t.type === 'Task').length,
    Spike: tickets.filter(t => t.type === 'Spike').length,
  };

  const totalPoints = tickets.reduce((s, t) => s + (t.story_points || 0), 0);

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 12px',
    background: 'var(--bg-raised)', border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-md)', fontSize: 13.5, color: 'var(--text-primary)',
    fontFamily: 'var(--font-body)', outline: 'none',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  };

  const toggleBtnStyle = (active: boolean): React.CSSProperties => ({
    padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
    background: active ? 'var(--accent)' : 'transparent',
    color: active ? '#fff' : 'var(--text-muted)',
    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-default)'}`,
    cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'all 0.15s',
  });

  return (
    <>
    <div className="animate-fade-up">

      {/* ── Header ── */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(5,150,105,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--green)' }}>
            <Icons.Ticket />
          </div>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--text-primary)', lineHeight: 1 }}>Dev Ticket Generator</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              Convert requirements or a PRD into structured, actionable development tickets.
            </p>
          </div>
        </div>
      </div>

      {/* ── Input form ── */}
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xl)', padding: 24, marginBottom: 28, boxShadow: 'var(--shadow-sm)' }}>

        {/* Source toggle */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10, letterSpacing: '0.02em' }}>GENERATE FROM</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={toggleBtnStyle(sourceType === 'requirement')} onClick={() => setSourceType('requirement')}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icons.FileText /> Requirement text</span>
            </button>
            <button
              style={{ ...toggleBtnStyle(sourceType === 'prd'), opacity: !prd ? 0.5 : 1 }}
              onClick={() => prd && setSourceType('prd')}
              disabled={!prd}
              title={!prd ? 'Generate a PRD first in the PRD Generator tab' : ''}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icons.Lightning /> Current PRD {prd ? `(${prd.title.slice(0, 20)}…)` : '(no PRD yet)'}</span>
            </button>
          </div>
        </div>

        {sourceType === 'requirement' && (
          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, letterSpacing: '0.02em' }}>
              REQUIREMENT / USER STORY *
            </label>
            <textarea
              value={requirement}
              onChange={e => setRequirement(e.target.value)}
              placeholder="Describe the feature or requirement. e.g. 'Build a user authentication system with email/password login, OAuth (Google, GitHub), password reset flow, and session management…'"
              rows={5}
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--green)'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(5,150,105,0.1)'; }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.boxShadow = 'none'; }}
            />
          </div>
        )}

        {sourceType === 'prd' && prd && (
          <div style={{ padding: '12px 16px', background: 'var(--green-dim)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(5,150,105,0.2)', display: 'flex', gap: 10, alignItems: 'center' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--green)' }}>Using PRD: {prd.title}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {prd.user_stories?.length} user stories · {prd.functional_requirements?.length} functional requirements
              </div>
            </div>
          </div>
        )}

        {error && (
          <div style={{ marginTop: 14, padding: '10px 14px', background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--red)' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18 }}>
          <button
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 22px',
              fontSize: 14, fontWeight: 600, borderRadius: 9, cursor: 'pointer',
              background: 'var(--green)', color: '#fff', border: 'none',
              fontFamily: 'var(--font-body)', transition: 'all 0.15s',
              opacity: loading || (sourceType === 'requirement' && !requirement.trim()) || (sourceType === 'prd' && !prd) ? 0.6 : 1,
              boxShadow: '0 2px 8px rgba(5,150,105,0.25)',
            }}
            onClick={generate}
            disabled={loading || (sourceType === 'requirement' && !requirement.trim()) || (sourceType === 'prd' && !prd)}
          >
            {loading ? (
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="spinner" style={{ width: 15, height: 15, borderWidth: 2, borderTopColor: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} />
                  Generating tickets…
                </span>
                <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~20 seconds</span>
              </span>
            ) : (
              <><Icons.Sparkle />{tickets.length > 0 ? 'Regenerate' : 'Generate'} Dev Tickets</>
            )}
          </button>
          {tickets.length > 0 && (
            <button onClick={() => dispatch({ type: 'CLEAR_DEV_TICKETS' })} className="btn-secondary" style={{ padding: '10px 16px', fontSize: 13, gap: 6 }}>
              <Icons.Refresh /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Tickets output ── */}
      {tickets.length > 0 && (
        <div className="animate-fade-in">
          <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>

          {/* Summary bar */}
          <div style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-xl)', padding: '16px 20px', marginBottom: 20,
            display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
            boxShadow: 'var(--shadow-sm)',
          }}>
            <div style={{ display: 'flex', gap: 12, flex: 1, flexWrap: 'wrap' }}>
              {(Object.entries(counts) as [TicketType, number][]).map(([type, cnt]) => cnt > 0 && (
                <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 4, background: TYPE_CONFIG[type].bg, color: TYPE_CONFIG[type].color, border: `1px solid ${TYPE_CONFIG[type].border}`, fontFamily: 'var(--font-mono)' }}>{TYPE_CONFIG[type].label}</span>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{cnt}</span>
                </div>
              ))}
              <div style={{ marginLeft: 8, fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--accent-dim)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800 }}>{totalPoints}</span>
                total story points
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={copyAllTickets} className="btn-secondary" style={{ padding: '7px 14px', fontSize: 12.5, gap: 6 }}>
                {allCopied ? <><Icons.Check /> Copied!</> : <><Icons.Copy /> Copy All</>}
              </button>
              <button onClick={downloadCSV} className="btn-secondary" style={{ padding: '7px 14px', fontSize: 12.5, gap: 6 }}>
                <Icons.Download /> CSV
              </button>
            </div>
          </div>

          {/* Filters */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)' }}><Icons.Filter /> Filter:</span>
            {(['All', 'Epic', 'Story', 'Task', 'Spike'] as const).map(t => (
              <button key={t}
                onClick={() => setFilterType(t)}
                style={{
                  padding: '4px 12px', borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  background: filterType === t ? (t === 'All' ? 'var(--accent)' : TYPE_CONFIG[t as TicketType]?.bg || 'var(--accent-dim)') : 'var(--bg-surface)',
                  color: filterType === t ? (t === 'All' ? '#fff' : TYPE_CONFIG[t as TicketType]?.color || 'var(--accent)') : 'var(--text-muted)',
                  border: `1px solid ${filterType === t ? (t === 'All' ? 'var(--accent)' : TYPE_CONFIG[t as TicketType]?.border || 'var(--accent-border)') : 'var(--border-default)'}`,
                  fontFamily: 'var(--font-body)', transition: 'all 0.13s',
                }}
              >
                {t}
              </button>
            ))}
            <div style={{ width: 1, height: 20, background: 'var(--border-default)', margin: '0 4px' }} />
            {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map(p => (
              <button key={p}
                onClick={() => setFilterPriority(p)}
                style={{
                  padding: '4px 12px', borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  background: filterPriority === p ? (p === 'All' ? 'var(--text-primary)' : PRIORITY_CONFIG[p as TicketPriority]?.bg || 'var(--bg-elevated)') : 'var(--bg-surface)',
                  color: filterPriority === p ? (p === 'All' ? '#fff' : PRIORITY_CONFIG[p as TicketPriority]?.color || 'var(--text-secondary)') : 'var(--text-muted)',
                  border: `1px solid ${filterPriority === p ? (p === 'All' ? 'var(--text-primary)' : PRIORITY_CONFIG[p as TicketPriority]?.color + '44' || 'var(--border-default)') : 'var(--border-default)'}`,
                  fontFamily: 'var(--font-body)', transition: 'all 0.13s',
                }}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Ticket list — hierarchical */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* Epics first with their children */}
            {filtered.filter(t => t.type === 'Epic').map(epic => (
              <div key={epic.id}>
                <TicketCard ticket={epic} onCopy={() => copyTicket(epic)} copied={copiedId === epic.id} />
                {/* Stories under this epic */}
                {filtered.filter(t => t.type === 'Story' && t.epic_id === epic.id).map(story => (
                  <div key={story.id} style={{ marginTop: 6 }}>
                    <TicketCard ticket={story} onCopy={() => copyTicket(story)} copied={copiedId === story.id} />
                    {/* Tasks under this story */}
                    {filtered.filter(t => (t.type === 'Task' || t.type === 'Spike') && t.epic_id === story.id).map(task => (
                      <div key={task.id} style={{ marginTop: 4 }}>
                        <TicketCard ticket={task} onCopy={() => copyTicket(task)} copied={copiedId === task.id} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}

            {/* Orphan stories/tasks (no epic) */}
            {filtered.filter(t => t.type === 'Story' && !filtered.find(e => e.type === 'Epic' && e.id === t.epic_id)).map(t => (
              <div key={t.id} style={{ marginTop: 4 }}>
                <TicketCard ticket={t} onCopy={() => copyTicket(t)} copied={copiedId === t.id} />
              </div>
            ))}
            {filtered.filter(t => (t.type === 'Task' || t.type === 'Spike') && !filtered.find(e => e.id === t.epic_id)).map(t => (
              <div key={t.id} style={{ marginTop: 4 }}>
                <TicketCard ticket={t} onCopy={() => copyTicket(t)} copied={copiedId === t.id} />
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)', fontSize: 13.5 }}>
              No tickets match the current filters.
            </div>
          )}

          {!isPro && tickets.length > FREE_TICKET_LIMIT && (
            <div style={{
              marginTop: 8,
              padding: '16px 20px',
              background: 'linear-gradient(135deg, rgba(91,76,245,0.08) 0%, rgba(124,58,237,0.08) 100%)',
              border: '1px solid rgba(91,76,245,0.25)',
              borderRadius: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap',
            }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>
                  🔒 {tickets.length - FREE_TICKET_LIMIT} more tickets hidden
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Upgrade to Pro to see all {tickets.length} generated tickets.
                </div>
              </div>
              <button
                className="btn-primary"
                style={{ fontSize: 12.5, padding: '8px 18px', whiteSpace: 'nowrap' }}
                onClick={() => setShowUpgrade(true)}
              >
                Upgrade to Pro →
              </button>
            </div>
          )}

        </div>
      )}

      {/* ── Empty state ── */}
      {tickets.length === 0 && !loading && (
        <div style={{
          textAlign: 'center', padding: '60px 24px',
          background: 'var(--bg-surface)', border: '1px dashed var(--border-default)',
          borderRadius: 'var(--radius-xl)', color: 'var(--text-muted)',
        }}>
          <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.4 }}>🎫</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>No tickets generated yet</div>
          <div style={{ fontSize: 13.5, lineHeight: 1.6, maxWidth: 380, margin: '0 auto' }}>
            Enter a requirement above — or generate a PRD first and use it as the source — then click <strong>Generate Dev Tickets</strong>.
          </div>
        </div>
      )}

    </div>

    {showUpgrade && <UpgradeModal feature="full dev ticket access" onClose={() => setShowUpgrade(false)} />}
    </>
  );
}

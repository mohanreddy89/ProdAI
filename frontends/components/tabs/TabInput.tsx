'use client';

import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import type { JiraTicket, FeedbackItem } from '@/lib/types';

/* ── constants ── */
const SOURCES   = ['Customer Interview', 'Survey', 'Support Ticket', 'App Store Review', 'Email', 'Slack', 'Other'];
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;

const PRIORITY_DOT: Record<string, string> = {
  Critical: 'critical', High: 'high', Medium: 'medium', Low: 'low',
};
const PRIORITY_BADGE: Record<string, string> = {
  Critical: 'badge badge-critical', High: 'badge badge-high',
  Medium: 'badge badge-medium',     Low: 'badge badge-low',
};

/* ── small icon helpers ── */
const EditIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
);
const TrashIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
    <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
  </svg>
);
const CheckIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);
const XIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);
const ImportIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
);
const PlusIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);
const ChevronDown = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9"/>
  </svg>
);
const InfoIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
  </svg>
);

/* ─────────────────────────────────────────────────────────
   Full RFC-4180 CSV parser — handles multiline quoted fields.
   Jira's Description column spans multiple lines inside quotes;
   splitting by \n first would break those rows entirely.
───────────────────────────────────────────────────────── */
function parseAllCSVRows(raw: string): string[][] {
  const rows: string[][] = [];
  let fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch   = raw[i];
    const next = raw[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current); current = '';
    } else if ((ch === '\r' || ch === '\n') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      fields.push(current); current = '';
      if (fields.some(f => f.trim())) rows.push(fields);
      fields = [];
    } else {
      current += ch;
    }
  }
  if (current || fields.length) {
    fields.push(current);
    if (fields.some(f => f.trim())) rows.push(fields);
  }
  return rows;
}

/* ─────────────────────────────────────────────────────────
   Jira CSV parser
   — Jira export CSV (header row with Summary / Issue key / Priority / Description)
     → extracts only those four columns, in order: Issue key, Summary, Description, Priority
   — Fallback pipe/comma format (one ticket per line):
       Title only          →  "Fix login bug"
       Title | Priority    →  "Fix login bug | High"
       ID | Title | Pri    →  "PM-101 | Fix login bug | Critical"
       ID | Title | Desc | Pri  →  "PM-101 | Fix login bug | Some description | Medium"
───────────────────────────────────────────────────────── */
function parseJiraCSV(raw: string, nextIndex: number): JiraTicket[] {
  const validPriorities = new Set(['critical', 'high', 'medium', 'low']);
  const normPri = (s: string): typeof PRIORITIES[number] | null => {
    const lower = s.toLowerCase().trim();
    if (validPriorities.has(lower)) return (lower.charAt(0).toUpperCase() + lower.slice(1)) as typeof PRIORITIES[number];
    return null;
  };

  const allRows = parseAllCSVRows(raw);
  if (allRows.length === 0) return [];

  // Detect Jira CSV export by checking header row
  const headerCols = allRows[0].map(h => h.toLowerCase().replace(/[^a-z ]/g, '').trim());
  const summaryIdx     = headerCols.findIndex(h => h === 'summary');
  const issueKeyIdx    = headerCols.findIndex(h => h === 'issue key');

  if (summaryIdx !== -1 && issueKeyIdx !== -1) {
    const priorityIdx    = headerCols.findIndex(h => h === 'priority');
    const descriptionIdx = headerCols.findIndex(h => h === 'description');
    let autoIdx = nextIndex;
    const tickets: JiraTicket[] = [];
    for (let i = 1; i < allRows.length; i++) {
      const cols        = allRows[i];
      const issueKey    = (cols[issueKeyIdx]    || `PM-${autoIdx++}`).trim();
      const summary     = (cols[summaryIdx]     || '').trim();
      const description = descriptionIdx !== -1 ? (cols[descriptionIdx] || '').trim() : '';
      const rawPri      = priorityIdx    !== -1 ? (cols[priorityIdx]    || '').trim() : '';
      const priority    = normPri(rawPri) ?? 'Medium';
      if (summary) tickets.push({ id: issueKey, title: summary, description, priority, votes: 0 });
    }
    return tickets;
  }

  // Fallback: pipe- or comma-separated one-ticket-per-line
  const tickets: JiraTicket[] = [];
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    const sep   = line.includes('|') ? '|' : ',';
    const parts = line.split(sep).map(p => p.trim());
    let id = `PM-${nextIndex + i + 1}`, title = '', description = '';
    let priority: typeof PRIORITIES[number] = 'Medium';
    if (parts.length === 1) {
      title = parts[0];
    } else if (parts.length === 2) {
      const p1 = normPri(parts[1]);
      if (p1) { title = parts[0]; priority = p1; } else { id = parts[0]; title = parts[1]; }
    } else if (parts.length === 3) {
      const p2 = normPri(parts[2]);
      id = parts[0]; title = parts[1];
      if (p2) { priority = p2; } else { description = parts[2]; }
    } else if (parts.length >= 4) {
      id = parts[0]; title = parts[1]; description = parts[2];
      const p3 = normPri(parts[3]);
      if (p3) priority = p3;
    }
    if (title) tickets.push({ id, title, description, priority, votes: 0 });
  });
  return tickets;
}

/* ─────────────────────────────────────────────────────────
   Inline edit row for a Jira ticket
───────────────────────────────────────────────────────── */
function JiraEditRow({
  ticket,
  onSave,
  onCancel,
}: {
  ticket: JiraTicket;
  onSave: (t: JiraTicket) => void;
  onCancel: () => void;
}) {
  const [id, setId]           = useState(ticket.id);
  const [title, setTitle]     = useState(ticket.title);
  const [desc, setDesc]       = useState(ticket.description);
  const [pri, setPri]         = useState<typeof PRIORITIES[number]>(ticket.priority);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  return (
    <div ref={rowRef} className="list-item editing animate-scale-in"
      style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, width: '100%', boxSizing: 'border-box' }}>

      <div>
        <label className="label">Title</label>
        <input className="input" style={{ fontSize: 12.5, padding: '7px 10px', width: '100%', boxSizing: 'border-box' }}
          value={title} onChange={e => setTitle(e.target.value)} autoFocus />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div>
          <label className="label">ID</label>
          <input className="input" style={{ fontSize: 12.5, padding: '7px 10px', width: '100%', boxSizing: 'border-box' }}
            value={id} onChange={e => setId(e.target.value)} />
        </div>
        <div>
          <label className="label">Priority</label>
          <select className="select" style={{ fontSize: 12.5, padding: '7px 10px', width: '100%', boxSizing: 'border-box' }}
            value={pri} onChange={e => setPri(e.target.value as typeof PRIORITIES[number])}>
            {PRIORITIES.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="label">Description</label>
        <textarea className="input"
          style={{ fontSize: 12.5, padding: '7px 10px', height: 72, maxHeight: 72, overflowY: 'auto', resize: 'none', width: '100%', boxSizing: 'border-box' }}
          value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 2 }}>
        <button className="btn-ghost" style={{ fontSize: 12, padding: '5px 12px', gap: 5 }} onClick={onCancel}>
          <XIcon /> Cancel
        </button>
        <button className="btn-primary" style={{ fontSize: 12, padding: '5px 14px', gap: 5 }}
          onClick={() => onSave({ id, title, description: desc, priority: pri, votes: 0 })}
          disabled={!title.trim()}>
          <CheckIcon /> Save
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Inline edit row for a Feedback item
───────────────────────────────────────────────────────── */
function FeedbackEditRow({
  item,
  onSave,
  onCancel,
}: {
  item: FeedbackItem;
  onSave: (f: FeedbackItem) => void;
  onCancel: () => void;
}) {
  const [text, setText]         = useState(item.text);
  const [source, setSource]     = useState(item.source);
  const [customer, setCustomer] = useState(item.customer);

  return (
    <div className="list-item editing animate-scale-in" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
      <div>
        <label className="label">Feedback</label>
        <textarea className="input" style={{ fontSize: 12.5, padding: '7px 10px', minHeight: 64 }}
          value={text} onChange={e => setText(e.target.value)} autoFocus rows={2} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div>
          <label className="label">Source</label>
          <select className="select" style={{ fontSize: 12.5, padding: '7px 10px' }}
            value={source} onChange={e => setSource(e.target.value)}>
            {SOURCES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Customer</label>
          <input className="input" style={{ fontSize: 12.5, padding: '7px 10px' }}
            value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Optional" />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn-ghost" style={{ fontSize: 12, padding: '5px 12px', gap: 5 }} onClick={onCancel}>
          <XIcon /> Cancel
        </button>
        <button className="btn-primary" style={{ fontSize: 12, padding: '5px 14px', gap: 5 }}
          onClick={() => onSave({ text, source, customer, timestamp: item.timestamp })}
          disabled={!text.trim()}>
          <CheckIcon /> Save
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Main component
───────────────────────────────────────────────────────── */
const FREE_FEEDBACK_LIMIT = 10;

export default function TabInput() {
  const { state, dispatch } = useApp();
  const { isPro } = usePlan();
  const [showUpgrade, setShowUpgrade] = useState(false);

  /* ── feedback form ── */
  const [fbText, setFbText]         = useState('');
  const [fbSource, setFbSource]     = useState(SOURCES[0]);
  const [fbCustomer, setFbCustomer] = useState('');
  const [fbAdvanced, setFbAdvanced] = useState(false);
  const [fbEditIdx, setFbEditIdx]   = useState<number | null>(null);

  /* ── bulk feedback ── */
  const [bulkText, setBulkText] = useState('');
  const [bulkSrc, setBulkSrc]   = useState('Survey');
  const [bulkOpen, setBulkOpen] = useState(false);

  /* ── jira manual-add ── */
  const [jiraTitle, setJiraTitle]     = useState('');
  const [jiraId, setJiraId]           = useState('');
  const [jiraDesc, setJiraDesc]       = useState('');
  const [jiraPriority, setJiraPriority] = useState<typeof PRIORITIES[number]>('Medium');
  const [jiraEditIdx, setJiraEditIdx] = useState<number | null>(null);

  /* ── jira csv import ── */
  const [csvOpen, setCsvOpen]       = useState(false);
  const [csvText, setCsvText]       = useState('');
  const [csvPreview, setCsvPreview] = useState<JiraTicket[]>([]);
  const [csvParsed, setCsvParsed]   = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const text = ev.target?.result as string;
      const tickets = parseJiraCSV(text, state.jiraTickets.length);
      setCsvText(text);
      setCsvFileName(file.name);
      setCsvPreview(tickets);
      setCsvParsed(true);
      setCsvOpen(true);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  /* ── actions ── */
  function addFeedback() {
    if (!fbText.trim()) return;
    if (!isPro && state.feedbackItems.length >= FREE_FEEDBACK_LIMIT) {
      setShowUpgrade(true); return;
    }
    dispatch({
      type: 'ADD_FEEDBACK',
      item: { text: fbText.trim(), source: fbSource, customer: fbCustomer.trim(), timestamp: new Date().toISOString() },
    });
    setFbText(''); setFbCustomer('');
  }

  function importBulkFeedback() {
    const lines = bulkText.split('\n').map(l => l.trim()).filter(Boolean);
    if (!isPro) {
      const remaining = FREE_FEEDBACK_LIMIT - state.feedbackItems.length;
      if (remaining <= 0) { setShowUpgrade(true); setBulkOpen(false); return; }
      lines.slice(0, remaining).forEach(line =>
        dispatch({ type: 'ADD_FEEDBACK', item: { text: line, source: bulkSrc, customer: '', timestamp: new Date().toISOString() } })
      );
      if (lines.length > remaining) setShowUpgrade(true);
    } else {
      lines.forEach(line =>
        dispatch({ type: 'ADD_FEEDBACK', item: { text: line, source: bulkSrc, customer: '', timestamp: new Date().toISOString() } })
      );
    }
    setBulkText(''); setBulkOpen(false);
  }

  function addJira() {
    if (!jiraTitle.trim()) return;
    const ticket: JiraTicket = {
      id: jiraId.trim() || `PM-${state.jiraTickets.length + 1}`,
      title: jiraTitle.trim(),
      description: jiraDesc.trim(),
      priority: jiraPriority,
      votes: 0,
    };
    dispatch({ type: 'ADD_JIRA', ticket });
    setJiraTitle(''); setJiraId(''); setJiraDesc(''); setJiraPriority('Medium');
  }

  function parseCSV() {
    const tickets = parseJiraCSV(csvText, state.jiraTickets.length);
    setCsvPreview(tickets);
    setCsvParsed(true);
  }

  function importCSV() {
    csvPreview.forEach(ticket => dispatch({ type: 'ADD_JIRA', ticket }));
    setCsvText(''); setCsvPreview([]); setCsvParsed(false); setCsvOpen(false);
  }

  const totalItems = state.feedbackItems.length + state.jiraTickets.length;

  return (
    <div className="animate-fade-up">
      {showUpgrade && <UpgradeModal feature="Unlimited Feedback" onClose={() => setShowUpgrade(false)} />}

      {/* ── Page header ── */}
      <div className="page-header">
        <h1>Input Data</h1>
        <p>Add customer feedback and Jira tickets. The AI analyses only the data you provide here.</p>
      </div>

      {/* ── Free plan feedback limit warning ── */}
      {!isPro && state.feedbackItems.length >= FREE_FEEDBACK_LIMIT && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
          padding: '12px 16px', marginBottom: 16,
          background: 'rgba(255,71,87,0.06)',
          border: '1px solid rgba(255,71,87,0.25)',
          borderRadius: 10,
        }}>
          <span style={{ fontSize: 13, color: 'var(--red)', fontWeight: 600 }}>
            🔒 10-item limit reached — upgrade to add unlimited feedback
          </span>
          <button className="btn-primary" style={{ fontSize: 12, padding: '6px 14px', whiteSpace: 'nowrap' }}
            onClick={() => setShowUpgrade(true)}>
            Upgrade to Pro →
          </button>
        </div>
      )}

      {/* ── Summary strip ── */}
      {totalItems > 0 && (
        <div style={{
          display: 'flex', gap: 12, marginBottom: 28,
          padding: '12px 16px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
        }} className="animate-fade-in">
          <SumStat label="Feedback items"    value={state.feedbackItems.length} color="var(--accent-bright)" />
          <div style={{ width: 1, background: 'var(--border-subtle)' }} />
          <SumStat label="Jira tickets"      value={state.jiraTickets.length}  color="var(--cyan)" />
          <div style={{ width: 1, background: 'var(--border-subtle)' }} />
          <SumStat label="Total data points" value={totalItems}                color="var(--green)" />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>

        {/* ══════════════════════════════════════════════
            LEFT — CUSTOMER FEEDBACK
        ══════════════════════════════════════════════ */}
        <div>
          <SectionHeader label="Customer Feedback" count={state.feedbackItems.length} color="var(--accent-bright)" />

          {/* Add feedback card */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div>
                <label className="label">What did the customer say?</label>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="e.g. The export button is really hard to find…"
                  value={fbText}
                  onChange={e => setFbText(e.target.value)}
                />
              </div>

              {fbAdvanced && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label className="label">Source</label>
                    <select className="select" value={fbSource} onChange={e => setFbSource(e.target.value)}>
                      {SOURCES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Customer / Company</label>
                    <input className="input" placeholder="Acme Corp (optional)"
                      value={fbCustomer} onChange={e => setFbCustomer(e.target.value)} />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', gap: 6 }}
                  onClick={addFeedback} disabled={!fbText.trim()}>
                  <PlusIcon /> Add Feedback
                </button>
                <button
                  onClick={() => setFbAdvanced(!fbAdvanced)}
                  style={{
                    padding: '9px 12px', borderRadius: 'var(--radius-md)',
                    fontSize: 11.5, fontWeight: 500, cursor: 'pointer',
                    background: fbAdvanced ? 'var(--accent-dim)' : 'transparent',
                    color: fbAdvanced ? 'var(--accent-bright)' : 'var(--text-muted)',
                    border: `1px solid ${fbAdvanced ? 'rgba(99,102,241,0.25)' : 'var(--border-default)'}`,
                    fontFamily: 'var(--font-body)', transition: 'all 0.13s ease',
                    display: 'flex', alignItems: 'center', gap: 4,
                  }}
                  title={fbAdvanced ? 'Hide source & customer' : 'Add source & customer'}
                >
                  {fbAdvanced ? 'Less' : 'More'}
                  <span style={{ transform: fbAdvanced ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', display: 'flex' }}>
                    <ChevronDown />
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Bulk paste */}
          <div className={`import-panel ${bulkOpen ? 'open' : ''}`} style={{ marginBottom: 12 }}>
            <button
              onClick={() => setBulkOpen(!bulkOpen)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)',
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                fontFamily: 'var(--font-body)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <ImportIcon />
                Bulk paste — one per line
              </span>
              <span style={{ transform: bulkOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', display: 'flex', opacity: 0.5 }}>
                <ChevronDown />
              </span>
            </button>

            {bulkOpen && (
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }} className="animate-slide-down">
                <textarea className="input" rows={4}
                  placeholder={"Line 1 feedback\nLine 2 feedback\n..."}
                  value={bulkText} onChange={e => setBulkText(e.target.value)} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <select className="select" style={{ flex: 1 }} value={bulkSrc} onChange={e => setBulkSrc(e.target.value)}>
                    {SOURCES.map(s => <option key={s}>{s}</option>)}
                  </select>
                  <button className="btn-primary" onClick={importBulkFeedback} disabled={!bulkText.trim()}>
                    Import
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Feedback list */}
          {state.feedbackItems.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }} className="stagger">
              {state.feedbackItems.map((fb, i) => (
                fbEditIdx === i ? (
                  <FeedbackEditRow
                    key={i}
                    item={fb}
                    onSave={item => { dispatch({ type: 'EDIT_FEEDBACK', index: i, item }); setFbEditIdx(null); }}
                    onCancel={() => setFbEditIdx(null)}
                  />
                ) : (
                  <div key={i} className="list-item">
                    <span style={{
                      fontSize: 9.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
                      background: 'var(--accent-dim)', color: 'var(--accent-bright)',
                      border: '1px solid rgba(99,102,241,0.2)',
                      padding: '2px 8px', borderRadius: 100, flexShrink: 0, whiteSpace: 'nowrap',
                    }}>
                      {fb.source}
                    </span>
                    <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', flex: 1, lineHeight: 1.5 }}>
                      {fb.text}
                      {fb.customer && (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 6 }}>
                          — {fb.customer}
                        </span>
                      )}
                    </span>
                    <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                      <button className="btn-icon accent" title="Edit" onClick={() => setFbEditIdx(i)}>
                        <EditIcon />
                      </button>
                      <button className="btn-icon danger" title="Remove"
                        onClick={() => dispatch({ type: 'REMOVE_FEEDBACK', index: i })}>
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                )
              ))}
              <button className="btn-ghost" style={{ fontSize: 11.5, marginTop: 2, color: 'var(--red)', gap: 5 }}
                onClick={() => dispatch({ type: 'SET_FEEDBACK', items: [] })}>
                <TrashIcon /> Clear all feedback
              </button>
            </div>
          )}

          {state.feedbackItems.length === 0 && (
            <div className="empty-state" style={{ padding: '32px 0' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              <span style={{ fontSize: 12 }}>No feedback yet — add your first entry above</span>
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════
            RIGHT — JIRA TICKETS
        ══════════════════════════════════════════════ */}
        <div style={{ minWidth: 0, overflow: 'hidden' }}>
          <SectionHeader label="Jira Tickets" count={state.jiraTickets.length} color="var(--cyan)" />

          {/* Hidden file input — always mounted */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />

          {/* Manual-add card */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label className="label">Title</label>
                <input
                  className="input"
                  style={{ fontSize: 12.5, padding: '7px 10px' }}
                  placeholder="Add dark mode support"
                  value={jiraTitle}
                  onChange={e => setJiraTitle(e.target.value)}
                  autoFocus
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label className="label">ID <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span></label>
                  <input
                    className="input"
                    style={{ fontSize: 12.5, padding: '7px 10px' }}
                    placeholder="PM-123"
                    value={jiraId}
                    onChange={e => setJiraId(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Priority</label>
                  <select
                    className="select"
                    style={{ fontSize: 12.5, padding: '7px 10px' }}
                    value={jiraPriority}
                    onChange={e => setJiraPriority(e.target.value as typeof PRIORITIES[number])}
                  >
                    {PRIORITIES.map(p => <option key={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Description <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span></label>
                <textarea
                  className="input"
                  rows={2}
                  style={{ fontSize: 12.5, padding: '7px 10px' }}
                  placeholder="Context about the ticket…"
                  value={jiraDesc}
                  onChange={e => setJiraDesc(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', gap: 6 }}
                onClick={addJira} disabled={!jiraTitle.trim()}>
                <PlusIcon /> Add Ticket
              </button>
              <button
                className="btn-secondary"
                style={{ flex: 1, justifyContent: 'center', gap: 6 }}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImportIcon /> Import CSV
              </button>
            </div>
          </div>

          {/* CSV Import panel */}
          <div className={`import-panel ${csvOpen ? 'open' : ''}`} style={{ marginBottom: 12 }}>
            <button
              onClick={() => { setCsvOpen(!csvOpen); setCsvParsed(false); setCsvPreview([]); setCsvFileName(''); setCsvText(''); }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)',
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                fontFamily: 'var(--font-body)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <ImportIcon />
                Bulk / CSV import
              </span>
              <span style={{ transform: csvOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', display: 'flex', opacity: 0.5 }}>
                <ChevronDown />
              </span>
            </button>

            {csvOpen && (
              <div style={{ marginTop: 12 }} className="animate-slide-down">

                {csvFileName ? (
                  /* ── File loaded indicator ── */
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    background: 'var(--bg-raised)', border: '1px solid var(--border-subtle)',
                    borderRadius: 8, padding: '9px 12px', marginBottom: 10,
                    fontSize: 11.5, color: 'var(--text-secondary)',
                  }}>
                    <span style={{ color: 'var(--cyan)', display: 'flex', flexShrink: 0 }}><ImportIcon /></span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <strong>{csvFileName}</strong> — {csvPreview.length} ticket{csvPreview.length !== 1 ? 's' : ''} detected
                    </span>
                    <button className="btn-ghost" style={{ fontSize: 11, padding: '2px 8px', flexShrink: 0 }}
                      onClick={() => { setCsvFileName(''); setCsvText(''); setCsvParsed(false); setCsvPreview([]); }}>
                      ✕ Clear
                    </button>
                  </div>
                ) : (
                  /* ── Manual paste: format hint + textarea ── */
                  <>
                    <div style={{
                      display: 'flex', gap: 7, alignItems: 'flex-start',
                      background: 'var(--bg-raised)', border: '1px solid var(--border-subtle)',
                      borderRadius: 8, padding: '10px 12px', marginBottom: 10,
                      fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.6,
                    }}>
                      <span style={{ flexShrink: 0, marginTop: 1, color: 'var(--cyan)', opacity: 0.7 }}><InfoIcon /></span>
                      <div>
                        <strong style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Paste format (one ticket per line):</strong>
                        <code style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>
                          Fix login bug<br/>
                          Fix login bug | High<br/>
                          PM-101 | Fix login bug | Critical<br/>
                          PM-101 | Fix login bug | Description here | Medium
                        </code>
                      </div>
                    </div>
                    <textarea className="input" rows={5}
                      style={{ maxHeight: 120, overflowY: 'auto', resize: 'vertical' }}
                      placeholder={"PM-101 | Fix login bug | Critical\nPM-102 | Add dark mode | Medium\nPM-103 | Export to CSV | Low"}
                      value={csvText} onChange={e => { setCsvText(e.target.value); setCsvParsed(false); setCsvPreview([]); }} />
                  </>
                )}

                {/* Buttons stacked — never overflow horizontally */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                  {!csvParsed ? (
                    <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }}
                      onClick={parseCSV} disabled={!csvText.trim()}>
                      Preview import
                    </button>
                  ) : (
                    <>
                      <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', gap: 6 }}
                        onClick={importCSV} disabled={csvPreview.length === 0}>
                        <ImportIcon /> Import {csvPreview.length} ticket{csvPreview.length !== 1 ? 's' : ''}
                      </button>
                      <button className="btn-ghost" style={{ width: '100%', justifyContent: 'center', fontSize: 12 }}
                        onClick={() => { setCsvParsed(false); setCsvPreview([]); setCsvFileName(''); setCsvText(''); }}>
                        Re-parse
                      </button>
                    </>
                  )}
                </div>

                {csvParsed && csvPreview.length === 0 && (
                  <div style={{ marginTop: 8, fontSize: 12, color: 'var(--red)', textAlign: 'center' }} className="animate-fade-in">
                    No valid tickets found — check your format above.
                  </div>
                )}

                {/* Preview list — below buttons, scrollable */}
                {csvParsed && csvPreview.length > 0 && (
                  <div style={{ marginTop: 10 }} className="animate-fade-in">
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                      Preview — {csvPreview.length} ticket{csvPreview.length !== 1 ? 's' : ''} detected
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 260, overflowY: 'auto' }}>
                      {csvPreview.map((t, i) => (
                        <div key={i} className="list-item" style={{ alignItems: 'flex-start' }}>
                          <div className={`priority-dot ${PRIORITY_DOT[t.priority]}`} style={{ marginTop: 4, flexShrink: 0 }} />
                          <span style={{
                            fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 600,
                            background: 'var(--amber-dim)', color: 'var(--amber)',
                            border: '1px solid rgba(245,158,11,0.2)',
                            padding: '1px 7px', borderRadius: 5, flexShrink: 0, whiteSpace: 'nowrap', marginTop: 1,
                          }}>
                            {t.id}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {t.title}
                            </div>
                            {t.description && (
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {t.description}
                              </div>
                            )}
                            <span className={PRIORITY_BADGE[t.priority]} style={{ marginTop: 4, display: 'inline-block' }}>{t.priority}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Ticket list */}
          {state.jiraTickets.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }} className="stagger">
              {state.jiraTickets.map((t, i) => (
                jiraEditIdx === i ? (
                  <JiraEditRow
                    key={i}
                    ticket={t}
                    onSave={ticket => { dispatch({ type: 'EDIT_JIRA', index: i, ticket }); setJiraEditIdx(null); }}
                    onCancel={() => setJiraEditIdx(null)}
                  />
                ) : (
                  <div key={i} className="list-item">
                    <div className={`priority-dot ${PRIORITY_DOT[t.priority]}`} />
                    <span style={{
                      fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 600,
                      background: 'var(--amber-dim)', color: 'var(--amber)',
                      border: '1px solid rgba(245,158,11,0.2)',
                      padding: '1px 7px', borderRadius: 5, flexShrink: 0, whiteSpace: 'nowrap',
                    }}>
                      {t.id}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.title}
                      </div>
                      {t.description && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.description}
                        </div>
                      )}
                    </div>
                    <span className={PRIORITY_BADGE[t.priority]}>{t.priority}</span>
                    <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                      <button className="btn-icon accent" title="Edit" onClick={() => setJiraEditIdx(i)}>
                        <EditIcon />
                      </button>
                      <button className="btn-icon danger" title="Remove"
                        onClick={() => dispatch({ type: 'REMOVE_JIRA', index: i })}>
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                )
              ))}
              <button className="btn-ghost" style={{ fontSize: 11.5, marginTop: 2, color: 'var(--red)', gap: 5 }}
                onClick={() => dispatch({ type: 'SET_JIRA', tickets: [] })}>
                <TrashIcon /> Clear all tickets
              </button>
            </div>
          )}

          {state.jiraTickets.length === 0 && (
            <div className="empty-state" style={{ padding: '32px 0' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <span style={{ fontSize: 12 }}>No tickets yet — type a title and press Enter</span>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

/* ── small helper components ── */
function SectionHeader({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <span style={{
        fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em',
        textTransform: 'uppercase', color: 'var(--text-muted)',
      }}>
        {label}
      </span>
      {count > 0 && (
        <span style={{
          fontSize: 10.5, fontWeight: 700,
          padding: '1px 9px', borderRadius: 100,
          background: 'var(--bg-raised)',
          color,
          border: '1px solid var(--border-subtle)',
        }}>
          {count}
        </span>
      )}
    </div>
  );
}

function SumStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, alignItems: 'center' }}>
      <span style={{ fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-display)', color, lineHeight: 1 }}>
        {value}
      </span>
      <span style={{ fontSize: 10.5, color: 'var(--text-muted)', textAlign: 'center' }}>{label}</span>
    </div>
  );
}

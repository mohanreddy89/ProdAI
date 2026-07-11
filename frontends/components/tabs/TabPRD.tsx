'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { aiApi } from '@/lib/api';
import { buildPRDPrompt, prdToMarkdown, extractJson } from '@/lib/prompts';
import type { PRDDocument, PRDUserStory, PRDFunctionalReq, PRDAcceptanceCriterion, PRDEdgeCase } from '@/lib/types';
import PlanGate from '@/components/PlanGate';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';

/* ── Icons ── */
const Icons = {
  FileText: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  ),
  Sparkle: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.88 5.76a1 1 0 0 0 .95.69H21l-4.94 3.59a1 1 0 0 0-.36 1.12L17.56 20 12 16.5 6.44 20l1.86-5.84a1 1 0 0 0-.36-1.12L3 9.45h6.17a1 1 0 0 0 .95-.69L12 3z"/>
    </svg>
  ),
  Copy: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  ),
  ChevronDown: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  ),
  Users: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  ),
  Target: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
    </svg>
  ),
  Shield: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  ),
  AlertTriangle: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
      <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  ),
  Clock: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  ),
  BarChart: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
    </svg>
  ),
};

const MOSCOW_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  'Must Have':    { bg: 'rgba(220,38,38,0.08)',   color: '#DC2626', border: 'rgba(220,38,38,0.2)' },
  'Should Have':  { bg: 'rgba(217,119,6,0.08)',   color: '#D97706', border: 'rgba(217,119,6,0.2)' },
  'Could Have':   { bg: 'rgba(5,150,105,0.08)',   color: '#059669', border: 'rgba(5,150,105,0.2)' },
  "Won't Have":   { bg: 'rgba(152,152,184,0.08)', color: '#6B6B8A', border: 'rgba(152,152,184,0.2)' },
};

const RISK_COLORS: Record<string, string> = {
  High:   '#DC2626',
  Medium: '#D97706',
  Low:    '#059669',
};

/* ── collapsible section ── */
function Section({ title, icon, count, defaultOpen = true, children }: {
  title: string; icon: React.ReactNode; count?: number; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      boxShadow: 'var(--shadow-xs)',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
          padding: '14px 18px', background: 'transparent', border: 'none',
          cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)',
          borderBottom: open ? '1px solid var(--border-subtle)' : 'none',
          transition: 'background 0.12s',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-raised)'; }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
      >
        <span style={{ color: 'var(--accent)', display: 'flex', flexShrink: 0 }}>{icon}</span>
        <span style={{ flex: 1, fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
          {title}
        </span>
        {count !== undefined && (
          <span style={{
            fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
            background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-border)',
          }}>
            {count}
          </span>
        )}
        <span style={{ color: 'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', display: 'flex' }}>
          <Icons.ChevronDown />
        </span>
      </button>
      {open && <div style={{ padding: '16px 18px' }}>{children}</div>}
    </div>
  );
}

/* ── MoSCoW badge ── */
function MoSCoWBadge({ priority }: { priority: string }) {
  const c = MOSCOW_COLORS[priority] || MOSCOW_COLORS['Could Have'];
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 99,
      background: c.bg, color: c.color, border: `1px solid ${c.border}`,
      whiteSpace: 'nowrap', flexShrink: 0,
    }}>
      {priority}
    </span>
  );
}

/* ── Input quality gate ── */
function scoreInput(text: string): { failCount: number } {
  const lower = text.toLowerCase();
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  // Check 1: Specificity — user type, problem, workflow, product name, or context
  const check1 = /\b(users?|customers?|clients?|admins?|teams?|managers?|owners?|buyers?|sellers?|students?|developers?|merchants?|patients?|employees?|subscribers?|viewers?|players?|visitors?)\b|\b(problems?|issues?|challenges?|pain|frustrat\w*|workflows?|processes?|flows?|journeys?)\b|\b(apps?|platforms?|systems?|portals?|dashboards?|features?|products?|services?|tools?|software)\b/.test(lower);
  // Check 2: Length — more than 20 words
  const check2 = wordCount > 20;
  // Check 3: Product signal — technical system or business goal
  const check3 = /\b(apps?|platforms?|features?|api|apis?|backend|frontend|software|systems?|mobile|web|services?|saas|databases?|auth\w*|payments?|checkouts?|dashboards?|portals?|workflows?|onboard\w*|notif\w*|reports?|analytics?|integrat\w*|automat\w*)\b|\b(revenues?|conversions?|retentions?|churn|metrics?|kpis?|growth|engagements?|activations?|monetiz\w*|subscript\w*)\b/.test(lower);

  const failCount = [check1, check2, check3].filter(c => !c).length;
  return { failCount };
}

/* ── Confidence badge shown at top of PRD output ── */
function ConfidenceBadge({ level }: { level: 'high' | 'medium' | 'low' | null }) {
  if (!level) return null;
  const cfg = {
    high:   { color: '#059669', bg: 'rgba(5,150,105,0.09)',  border: 'rgba(5,150,105,0.22)', label: 'HIGH Confidence',   desc: 'Input was specific — all sections grounded in your requirement.' },
    medium: { color: '#D97706', bg: 'rgba(217,119,6,0.08)',  border: 'rgba(217,119,6,0.22)', label: 'MEDIUM Confidence', desc: 'Some sections are based on AI assumptions. Review flagged sections below.' },
    low:    { color: '#DC2626', bg: 'rgba(220,38,38,0.08)',  border: 'rgba(220,38,38,0.22)', label: 'LOW Confidence',    desc: 'Most sections are AI-generated assumptions — validate with your team before use.' },
  }[level];
  return (
    <div style={{ padding: '12px 18px', background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: 10, height: 10, borderRadius: '50%', background: cfg.color, flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: cfg.color, letterSpacing: '0.05em' }}>{cfg.label}</span>
        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginLeft: 10 }}>{cfg.desc}</span>
      </div>
    </div>
  );
}

/* ── Inline assumption flag for vague sections ── */
function AssumptionFlag() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', marginBottom: 12, background: 'rgba(217,119,6,0.07)', border: '1px solid rgba(217,119,6,0.2)', borderRadius: 8 }}>
      <span style={{ fontSize: 13 }}>⚠️</span>
      <span style={{ fontSize: 12, color: '#B45309', fontWeight: 600 }}>AI Assumption — validate with your team before use</span>
    </div>
  );
}

export default function TabPRD() {
  const { state, dispatch } = useApp();
  const { isPro } = usePlan();

  function goToJiraTickets() {
    dispatch({ type: 'SET_TAB', tab: 11 });
  }

  /* ── form state ── */
  const [requirement, setRequirement] = useState('');
  const [audience, setAudience]       = useState('');
  const [bizGoals, setBizGoals]       = useState('');
  const [constraints, setConstraints] = useState('');
  const [timeline, setTimeline]       = useState('');
  const [showOptions, setShowOptions] = useState(false);

  /* ── generation state ── */
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [copied, setCopied]     = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);

  /* ── quality gate state ── */
  const [gateStatus, setGateStatus]               = useState<'idle' | 'soft-warn' | 'blocked'>('idle');
  const [showClarification, setShowClarification] = useState(false);
  const [clarPrimaryUser, setClarPrimaryUser]     = useState('');
  const [clarProblem, setClarProblem]             = useState('');
  const [clarSuccess, setClarSuccess]             = useState('');
  const [confidenceLevel, setConfidenceLevel]     = useState<'high' | 'medium' | 'low' | null>(null);

  const prd = state.prd;

  async function runGeneration(requirementText: string, confidence: 'high' | 'medium' | 'low') {
    setLoading(true);
    setError('');
    try {
      const prompt = buildPRDPrompt(requirementText, {
        audience:      audience.trim() || undefined,
        businessGoals: bizGoals.trim() || undefined,
        constraints:   constraints.trim() || undefined,
        timeline:      timeline.trim() || undefined,
      });
      const { content } = await aiApi.chat(
        [{ role: 'system', content: prompt.system }, { role: 'user', content: prompt.user }],
        0.0
      );
      const parsed: PRDDocument = extractJson(content);
      dispatch({ type: 'SET_PRD', prd: parsed });
      setConfidenceLevel(confidence);
      setShowClarification(false);
      setGateStatus('idle');
    } catch (e: any) {
      setError(e.message || 'Generation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function generate() {
    if (!isPro) { setShowUpgrade(true); return; }
    const trimmed = requirement.trim();
    if (!trimmed) return;

    // Gibberish guards
    const words = trimmed.split(/\s+/).filter(Boolean);
    if (words.length < 3 || trimmed.length < 15) {
      setError('Please enter a meaningful requirement — at least 3 words describing what you want to build.');
      return;
    }
    if (words.some(w => w.length > 35)) {
      setError('Input looks like gibberish. Please describe the feature in plain language.');
      return;
    }
    const vowels    = /[aeiouAEIOUyY]/; // y counts as vowel (sync, rhythm, crypt, etc.)
    const hasLetter = /[a-zA-Z]/;
    const isAllCaps = (w: string) => /^[^a-z]+$/.test(w); // acronyms/numbers like HTML, 100,000
    if (words.filter(w => w.length >= 4 && hasLetter.test(w) && !isAllCaps(w) && !vowels.test(w)).length > 0) {
      setError('Input looks like gibberish. Please describe your requirement in plain English.');
      return;
    }
    const totalLetters = trimmed.replace(/[^a-zA-Z]/g, '').length;
    const totalVowels  = trimmed.replace(/[^aeiouAEIOUyY]/gi, '').length;
    if (totalLetters > 10 && totalVowels / totalLetters < 0.15) {
      setError('Input looks like gibberish. Please describe your requirement in plain English.');
      return;
    }

    setError('');

    // Quality gate
    const { failCount } = scoreInput(trimmed);
    if (failCount >= 2) {
      setShowClarification(true);
      setGateStatus('blocked');
      return;
    }
    if (failCount === 1) {
      setGateStatus('soft-warn');
    } else {
      setGateStatus('idle');
    }

    await runGeneration(trimmed, failCount === 0 ? 'high' : 'medium');
  }

  async function generateWithClarification() {
    const trimmed = requirement.trim();
    if (!trimmed) return;
    const enriched = [
      trimmed,
      clarPrimaryUser.trim() ? `Primary User: ${clarPrimaryUser.trim()}` : '',
      clarProblem.trim()     ? `Problem Being Solved: ${clarProblem.trim()}` : '',
      clarSuccess.trim()     ? `Success Criteria: ${clarSuccess.trim()}` : '',
    ].filter(Boolean).join('\n\n');
    await runGeneration(enriched, 'medium');
  }

  function copyMarkdown() {
    if (!prd) return;
    navigator.clipboard.writeText(prdToMarkdown(prd));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadMarkdown() {
    if (!prd) return;
    const blob = new Blob([prdToMarkdown(prd)], { type: 'text/markdown' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `PRD-${prd.title.replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 12px',
    background: 'var(--bg-raised)', border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-md)', fontSize: 13.5, color: 'var(--text-primary)',
    fontFamily: 'var(--font-body)', outline: 'none',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  };

  return (
    <div className="animate-fade-up">
      {showUpgrade && <UpgradeModal feature="PRD Generator" onClose={() => setShowUpgrade(false)} />}

      {/* ── Header ── */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'rgba(91,76,245,0.1)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', color: 'var(--accent)',
          }}>
            <Icons.FileText />
          </div>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--text-primary)', lineHeight: 1 }}>
              PRD Generator
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              Turn a client requirement into a detailed Product Requirements Document.
            </p>
          </div>
        </div>
      </div>

      {/* ── Input form ── */}
      <div style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-xl)',
        padding: '24px',
        marginBottom: 28,
        boxShadow: 'var(--shadow-sm)',
      }}>
        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, letterSpacing: '0.02em' }}>
          CLIENT REQUIREMENT *
        </label>
        <textarea
          value={requirement}
          onChange={e => { setRequirement(e.target.value); setGateStatus('idle'); setShowClarification(false); setConfidenceLevel(null); }}
          placeholder="Describe what the client wants. e.g. 'Build a mobile app for restaurant reservations that allows users to book tables, view menus, get waitlist notifications, and receive digital receipts...'"
          rows={5}
          style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
          onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.boxShadow = '0 0 0 3px var(--accent-dim)'; }}
          onBlur={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.boxShadow = 'none'; }}
        />

        {/* Optional fields toggle */}
        <button
          onClick={() => setShowOptions(o => !o)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, marginTop: 12,
            background: 'transparent', border: 'none', cursor: 'pointer',
            fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)',
            fontFamily: 'var(--font-body)', padding: '4px 0',
            transition: 'color 0.13s',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--accent)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
        >
          <span style={{ transform: showOptions ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', display: 'flex' }}>
            <Icons.ChevronDown />
          </span>
          {showOptions ? 'Hide' : 'Add'} optional context (audience, goals, constraints, timeline)
        </button>

        {showOptions && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 14 }} className="animate-fade-in">
            {[
              { label: 'TARGET AUDIENCE', val: audience, set: setAudience, placeholder: 'e.g. Restaurant owners, diners aged 25-45' },
              { label: 'BUSINESS GOALS', val: bizGoals, set: setBizGoals, placeholder: 'e.g. Increase reservations by 30%, reduce no-shows' },
              { label: 'CONSTRAINTS', val: constraints, set: setConstraints, placeholder: 'e.g. Must integrate with existing POS system, GDPR compliant' },
              { label: 'TIMELINE', val: timeline, set: setTimeline, placeholder: 'e.g. MVP in 3 months, full launch in 6 months' },
            ].map(({ label, val, set, placeholder }) => (
              <div key={label}>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.05em' }}>
                  {label}
                </label>
                <input
                  value={val}
                  onChange={e => set(e.target.value)}
                  placeholder={placeholder}
                  style={inputStyle}
                  onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.boxShadow = '0 0 0 3px var(--accent-dim)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.boxShadow = 'none'; }}
                />
              </div>
            ))}
          </div>
        )}

        {error && (
          <div style={{
            marginTop: 14, padding: '10px 14px', background: 'var(--red-dim)',
            border: '1px solid rgba(220,38,38,0.2)', borderRadius: 'var(--radius-md)',
            fontSize: 13, color: 'var(--red)',
          }}>
            {error}
          </div>
        )}

        {gateStatus === 'soft-warn' && (
          <div style={{
            marginTop: 14, padding: '10px 14px', background: 'rgba(217,119,6,0.07)',
            border: '1px solid rgba(217,119,6,0.22)', borderRadius: 'var(--radius-md)',
            display: 'flex', gap: 10, alignItems: 'flex-start',
          }}>
            <span style={{ fontSize: 14, flexShrink: 0, lineHeight: 1.4 }}>⚠️</span>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#D97706', marginBottom: 2 }}>Low-specificity input detected</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Your requirement is brief or missing product context. The PRD will be generated with a MEDIUM confidence rating and vague sections will be flagged as AI assumptions.
              </div>
            </div>
          </div>
        )}

        {!showClarification ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18 }}>
            <button
              className="btn-primary"
              onClick={generate}
              disabled={loading || !requirement.trim()}
              style={{ gap: 8, padding: '10px 22px', fontSize: 14, opacity: (loading || !requirement.trim()) ? 0.6 : 1 }}
            >
              {loading ? (
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="spinner" style={{ width: 15, height: 15, borderWidth: 2 }} />
                    Generating PRD…
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~25 seconds</span>
                </span>
              ) : (
                <>
                  <Icons.Sparkle />
                  {prd ? 'Regenerate PRD' : 'Generate PRD'}
                </>
              )}
            </button>
            {prd && (
              <button
                onClick={() => dispatch({ type: 'CLEAR_PRD' })}
                className="btn-secondary"
                style={{ padding: '10px 16px', fontSize: 13, gap: 6 }}
              >
                <Icons.Refresh />
                Clear
              </button>
            )}
          </div>
        ) : (
          <div style={{ marginTop: 18 }}>
            <button
              onClick={() => { setShowClarification(false); setGateStatus('idle'); }}
              className="btn-secondary"
              style={{ padding: '9px 16px', fontSize: 13 }}
            >
              ← Edit requirement
            </button>
          </div>
        )}
      </div>

      {/* ── Clarification card (shown when gate blocks) ── */}
      {showClarification && (
        <div className="animate-fade-in" style={{
          background: 'var(--bg-surface)', border: '1px solid rgba(217,119,6,0.3)',
          borderRadius: 'var(--radius-xl)', padding: '24px', marginBottom: 28,
          boxShadow: 'var(--shadow-sm)',
        }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 20 }}>
            <span style={{ fontSize: 22, lineHeight: 1 }}>⚠️</span>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                Your requirement needs a bit more context
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                To generate a useful PRD, please answer the three questions below. Your answers will be merged with your original requirement.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {([
              { label: '1. Who is the primary user?', val: clarPrimaryUser, set: setClarPrimaryUser, placeholder: 'e.g. Restaurant owners, mobile shoppers aged 25–45' },
              { label: '2. What problem are they trying to solve?', val: clarProblem, set: setClarProblem, placeholder: 'e.g. They struggle to track inventory manually and lose revenue from stockouts' },
              { label: '3. What does success look like for this feature?', val: clarSuccess, set: setClarSuccess, placeholder: 'e.g. 30% reduction in support tickets, checkout completion rate above 80%' },
            ] as const).map(({ label, val, set, placeholder }) => (
              <div key={label}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {label}
                </label>
                <input
                  value={val}
                  onChange={e => set(e.target.value)}
                  placeholder={placeholder}
                  style={{
                    width: '100%', padding: '10px 12px',
                    background: 'var(--bg-raised)', border: '1px solid var(--border-default)',
                    borderRadius: 'var(--radius-md)', fontSize: 13.5, color: 'var(--text-primary)',
                    fontFamily: 'var(--font-body)', outline: 'none',
                    transition: 'border-color 0.15s, box-shadow 0.15s',
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.boxShadow = '0 0 0 3px var(--accent-dim)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.boxShadow = 'none'; }}
                />
              </div>
            ))}
          </div>

          <div style={{ marginTop: 20 }}>
            <button
              className="btn-primary"
              onClick={generateWithClarification}
              disabled={loading || (!clarPrimaryUser.trim() && !clarProblem.trim() && !clarSuccess.trim())}
              style={{
                gap: 8, padding: '10px 22px', fontSize: 14,
                opacity: (loading || (!clarPrimaryUser.trim() && !clarProblem.trim() && !clarSuccess.trim())) ? 0.6 : 1,
              }}
            >
              {loading ? (
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="spinner" style={{ width: 15, height: 15, borderWidth: 2 }} />
                    Generating PRD…
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.75 }}>~25 seconds</span>
                </span>
              ) : (
                <>
                  <Icons.Sparkle />
                  Generate PRD with this context
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── PRD Output ── */}
      {prd && (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Title bar */}
          <div style={{
            background: 'linear-gradient(135deg, var(--accent) 0%, #7C3AED 100%)',
            borderRadius: 'var(--radius-xl)',
            padding: '20px 24px',
            color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexWrap: 'wrap', gap: 12,
            boxShadow: 'var(--shadow-accent)',
          }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.7, letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 4 }}>
                Product Requirements Document · v{prd.version}
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>{prd.title}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={copyMarkdown}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '8px 14px', borderRadius: 8, fontSize: 12.5, fontWeight: 600,
                  background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)',
                  color: '#fff', cursor: 'pointer', transition: 'background 0.13s', fontFamily: 'var(--font-body)',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
              >
                {copied ? <><Icons.Check /> Copied!</> : <><Icons.Copy /> Copy MD</>}
              </button>
              <button
                onClick={downloadMarkdown}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '8px 14px', borderRadius: 8, fontSize: 12.5, fontWeight: 600,
                  background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)',
                  color: '#fff', cursor: 'pointer', transition: 'background 0.13s', fontFamily: 'var(--font-body)',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
              >
                <Icons.Download /> Export .md
              </button>
            </div>
          </div>

          {/* Confidence badge */}
          <ConfidenceBadge level={confidenceLevel} />

          {/* Executive Summary */}
          <div style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-xs)',
          }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 10 }}>
              Executive Summary
            </div>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 }}>{prd.executive_summary}</p>
          </div>

          {/* Why This Matters */}
          {(prd as any).why_this_matters && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(91,76,245,0.06) 0%, rgba(124,58,237,0.06) 100%)',
              border: '1px solid rgba(91,76,245,0.2)',
              borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-xs)',
            }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>
                Why This Matters
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { label: 'Business case', value: (prd as any).why_this_matters.business_case, color: 'var(--accent)' },
                  { label: 'Cost of inaction', value: (prd as any).why_this_matters.cost_of_inaction, color: 'var(--red)' },
                  { label: 'Opportunity', value: (prd as any).why_this_matters.opportunity, color: 'var(--green)' },
                ].map(({ label, value, color }) => value ? (
                  <div key={label} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: color, marginTop: 5, flexShrink: 0 }} />
                    <div>
                      <span style={{ fontSize: 11, fontWeight: 700, color, marginRight: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}:</span>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{value}</span>
                    </div>
                  </div>
                ) : null)}
              </div>
            </div>
          )}

          {/* Business KPIs */}
          {(prd as any).business_kpis?.length > 0 && (
            <div style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-xs)',
            }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>
                Business KPIs & Revenue Impact
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(prd as any).business_kpis.map((kpi: any, i: number) => (
                  <div key={i} style={{
                    padding: '12px 14px', background: 'var(--bg-raised)',
                    borderRadius: 8, border: '1px solid var(--border-subtle)',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', flex: 1 }}>{kpi.kpi}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'var(--green-dim)', color: 'var(--green)', border: '1px solid rgba(5,150,105,0.2)', whiteSpace: 'nowrap' }}>
                        Target: {kpi.target}
                      </span>
                    </div>
                    {kpi.revenue_impact && (
                      <div style={{ fontSize: 12, color: 'var(--green)', fontWeight: 600, marginBottom: 3 }}>
                        💰 {kpi.revenue_impact}
                      </div>
                    )}
                    {kpi.confidence && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        Confidence: {kpi.confidence}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Problem Statement */}
          <div style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-xs)',
          }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 10 }}>
              Problem Statement
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.7 }}>{prd.problem_statement}</p>
          </div>

          {/* Goals + Non-Goals side by side */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-xs)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
                <Icons.Target />
                <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>Goals</span>
                <span style={{ marginLeft: 'auto', fontSize: 10.5, fontWeight: 700, color: 'var(--green)', background: 'var(--green-dim)', padding: '1px 6px', borderRadius: 99 }}>{prd.goals?.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {prd.goals?.map((g, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <div style={{ width: 20, height: 20, borderRadius: '50%', background: 'var(--green-dim)', border: '1.5px solid rgba(5,150,105,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{g}</span>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)', padding: '18px 20px', boxShadow: 'var(--shadow-xs)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
                <Icons.Shield />
                <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>Non-Goals</span>
                <span style={{ marginLeft: 'auto', fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', background: 'var(--bg-elevated)', padding: '1px 6px', borderRadius: 99 }}>{prd.non_goals?.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {prd.non_goals?.map((g, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <div style={{ width: 20, height: 20, borderRadius: '50%', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>{g}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* User Journeys */}
          {(prd as any).user_journeys?.length > 0 && (
            <Section title="User Journeys & Flows" icon={<Icons.Users />} count={(prd as any).user_journeys.length} defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {(prd as any).user_journeys.map((journey: any, i: number) => (
                  <div key={i} style={{
                    background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)', overflow: 'hidden',
                  }}>
                    <div style={{
                      padding: '10px 14px', background: i === 0 ? 'rgba(5,150,105,0.07)' : 'rgba(220,38,38,0.06)',
                      borderBottom: '1px solid var(--border-subtle)',
                      fontSize: 12.5, fontWeight: 700, color: i === 0 ? 'var(--green)' : 'var(--red)',
                      display: 'flex', alignItems: 'center', gap: 7,
                    }}>
                      <span>{i === 0 ? '✓' : '✗'}</span> {journey.journey}
                    </div>
                    <div style={{ padding: '12px 14px' }}>
                      <ol style={{ margin: 0, padding: '0 0 0 20px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {journey.steps?.map((step: string, j: number) => (
                          <li key={j} style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{step}</li>
                        ))}
                      </ol>
                      <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap' }}>
                        {journey.entry_point && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            <span style={{ fontWeight: 700, color: 'var(--accent)' }}>Entry:</span> {journey.entry_point}
                          </div>
                        )}
                        {journey.exit_point && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            <span style={{ fontWeight: 700, color: 'var(--accent)' }}>Exit:</span> {journey.exit_point}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Target Users */}
          {prd.target_users?.length > 0 && (
            <Section title="Target Users & Personas" icon={<Icons.Users />} count={prd.target_users.length}>
              {(confidenceLevel === 'medium' || confidenceLevel === 'low') && <AssumptionFlag />}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
                {prd.target_users.map((u, i) => (
                  <div key={i} style={{
                    background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                    padding: '14px 16px', border: '1px solid var(--border-subtle)',
                  }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{u.persona}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10, lineHeight: 1.5 }}>{u.description}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {u.needs?.map((n, j) => (
                        <div key={j} style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                          <span style={{ color: 'var(--accent)', fontSize: 12, marginTop: 2, flexShrink: 0 }}>•</span>
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{n}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* User Stories */}
          {prd.user_stories?.length > 0 && (
            <Section title="User Stories" icon={<Icons.FileText />} count={prd.user_stories.length}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(['Must Have', 'Should Have', 'Could Have', "Won't Have"] as const).map(priority => {
                  const stories = prd.user_stories.filter((s: PRDUserStory) => s.priority === priority);
                  if (!stories.length) return null;
                  return (
                    <div key={priority}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, marginTop: 4 }}>
                        <MoSCoWBadge priority={priority} />
                        <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {stories.map((s: PRDUserStory) => (
                          <div key={s.id} style={{
                            background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                            padding: '12px 14px', border: '1px solid var(--border-subtle)',
                            display: 'flex', gap: 12, alignItems: 'flex-start',
                          }}>
                            <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', background: 'var(--bg-elevated)', padding: '2px 7px', borderRadius: 4, flexShrink: 0, marginTop: 2, fontFamily: 'var(--font-mono)' }}>{s.id}</span>
                            <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                              As a <strong style={{ color: 'var(--text-primary)' }}>{s.as_a}</strong>, I want <strong style={{ color: 'var(--text-primary)' }}>{s.i_want}</strong> so that <em>{s.so_that}</em>.
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          {/* Functional Requirements */}
          {prd.functional_requirements?.length > 0 && (
            <Section title="Functional Requirements" icon={<Icons.FileText />} count={prd.functional_requirements.length} defaultOpen={false}>
              {(confidenceLevel === 'medium' || confidenceLevel === 'low') && <AssumptionFlag />}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {prd.functional_requirements.map((r: PRDFunctionalReq) => (
                  <div key={r.id} style={{
                    display: 'flex', gap: 12, alignItems: 'flex-start',
                    padding: '10px 14px', background: 'var(--bg-raised)',
                    borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)',
                  }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', background: 'var(--bg-elevated)', padding: '2px 7px', borderRadius: 4, flexShrink: 0, marginTop: 2, fontFamily: 'var(--font-mono)' }}>{r.id}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)', background: 'var(--accent-dim)', padding: '1px 7px', borderRadius: 99 }}>{r.category}</span>
                        <MoSCoWBadge priority={r.priority} />
                      </div>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{r.requirement}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Acceptance Criteria */}
          {(prd as any).acceptance_criteria?.length > 0 && (
            <Section title="Acceptance Criteria" icon={<Icons.Check />} count={(prd as any).acceptance_criteria.length}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(prd as any).acceptance_criteria.map((ac: PRDAcceptanceCriterion, i: number) => (
                  <div key={i} style={{
                    background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                    padding: '12px 14px', border: '1px solid var(--border-subtle)',
                    display: 'flex', gap: 12,
                  }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--green)', background: 'var(--green-dim)', padding: '2px 7px', borderRadius: 4, flexShrink: 0, marginTop: 2, fontFamily: 'var(--font-mono)' }}>{ac.id}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>{ac.criterion}</div>
                      {ac.test_scenario && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.5 }}>
                          <strong style={{ color: 'var(--text-secondary)', fontStyle: 'normal' }}>Test: </strong>{ac.test_scenario}
                        </div>
                      )}
                      {ac.linked_fr && (
                        <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 4 }}>→ {ac.linked_fr}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Non-Functional Requirements */}
          {prd.non_functional_requirements?.length > 0 && (
            <Section title="Non-Functional Requirements" icon={<Icons.Shield />} count={prd.non_functional_requirements.length} defaultOpen={false}>
              {(confidenceLevel === 'medium' || confidenceLevel === 'low') && <AssumptionFlag />}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 10 }}>
                {prd.non_functional_requirements.map((r, i) => (
                  <div key={i} style={{
                    background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                    padding: '12px 14px', border: '1px solid var(--border-subtle)',
                  }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--cyan)', background: 'var(--cyan-dim)', padding: '2px 8px', borderRadius: 99, display: 'inline-block', marginBottom: 6 }}>{r.category}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{r.requirement}</div>
                    {(r as any).target && (
                      <div style={{ fontSize: 11.5, color: 'var(--green)', fontWeight: 700, marginTop: 6 }}>Target: {(r as any).target}</div>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Edge Cases */}
          {(prd as any).edge_cases?.length > 0 && (
            <Section title="Edge Cases & Error Scenarios" icon={<Icons.AlertTriangle />} count={(prd as any).edge_cases.length} defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(prd as any).edge_cases.map((ec: PRDEdgeCase, i: number) => (
                  <div key={i} style={{
                    background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                    padding: '12px 14px', border: '1px solid var(--border-subtle)',
                    display: 'flex', gap: 12, alignItems: 'flex-start',
                  }}>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, flexShrink: 0, marginTop: 2, background: 'var(--amber-dim)', color: 'var(--amber)', border: '1px solid rgba(245,166,35,0.3)' }}>
                      {ec.priority || 'Should Have'}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--amber)', marginBottom: 4 }}>{ec.scenario}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{ec.expected_behaviour}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Success Metrics */}
          {prd.success_metrics?.length > 0 && (() => {
            const userDefined = prd.success_metrics.filter((m: any) => m.source === 'user_defined' || !m.source);
            const inferred    = prd.success_metrics.filter((m: any) => m.source === 'inferred');
            const renderMetric = (m: any, i: number) => (
              <div key={i} style={{
                padding: '12px 14px', background: 'var(--bg-raised)',
                borderRadius: 'var(--radius-md)',
                border: `1px solid ${m.source === 'inferred' ? 'rgba(99,102,241,0.25)' : 'var(--border-subtle)'}`,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', flex: 1 }}>{m.metric}</span>
                  {m.source === 'user_defined' ? (
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', background: 'var(--cyan-dim, rgba(6,182,212,0.12))', color: 'var(--cyan)', border: '1px solid rgba(6,182,212,0.25)', padding: '2px 7px', borderRadius: 100, whiteSpace: 'nowrap' }}>
                      YOU DEFINED
                    </span>
                  ) : (
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', background: 'var(--accent-dim)', color: 'var(--accent-bright)', border: '1px solid rgba(99,102,241,0.25)', padding: '2px 7px', borderRadius: 100, whiteSpace: 'nowrap' }}>
                      AI INFERRED
                    </span>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center', marginBottom: (m.measurement_method || m.measurement || m.rationale) ? 8 : 0 }}>
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>BASELINE</div>
                    <div style={{ fontSize: 13, color: m.baseline === 'N/A' ? 'var(--text-muted)' : 'var(--text-secondary)', fontStyle: m.baseline === 'N/A' ? 'italic' : 'normal' }}>{m.baseline}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>TARGET</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--green)' }}>{m.target}</div>
                  </div>
                </div>
                {(m.measurement_method || m.measurement) && (
                  <div style={{ fontSize: 11.5, color: 'var(--accent)', background: 'var(--accent-dim)', borderRadius: 6, padding: '5px 9px', display: 'flex', gap: 6, alignItems: 'flex-start', marginBottom: m.rationale ? 6 : 0 }}>
                    <span style={{ fontWeight: 700, flexShrink: 0 }}>Measurement:</span>
                    <span style={{ lineHeight: 1.5 }}>{m.measurement_method || m.measurement}</span>
                  </div>
                )}
                {m.rationale && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', background: 'var(--bg-elevated)', borderRadius: 6, padding: '5px 9px', display: 'flex', gap: 6, alignItems: 'flex-start', fontStyle: 'italic' }}>
                    <span style={{ fontWeight: 700, flexShrink: 0, fontStyle: 'normal', color: 'var(--accent-bright)' }}>Why:</span>
                    <span style={{ lineHeight: 1.5 }}>{m.rationale}</span>
                  </div>
                )}
              </div>
            );
            return (
              <Section title="Success Metrics & KPIs" icon={<Icons.BarChart />} count={prd.success_metrics.length}>
                {(confidenceLevel === 'medium' || confidenceLevel === 'low') && <AssumptionFlag />}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {userDefined.length > 0 && (
                    <div>
                      <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.07em', color: 'var(--cyan)', marginBottom: 6, textTransform: 'uppercase' }}>
                        Your KPIs — preserved as defined
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {userDefined.map(renderMetric)}
                      </div>
                    </div>
                  )}
                  {inferred.length > 0 && (
                    <PlanGate feature="AI-Inferred KPIs">
                    <div>
                      <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.07em', color: 'var(--accent-bright)', marginBottom: 6, textTransform: 'uppercase' }}>
                        AI-inferred KPIs — recommended based on feature context
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {inferred.map(renderMetric)}
                      </div>
                    </div>
                    </PlanGate>
                  )}
                  {userDefined.length === 0 && inferred.length === 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {prd.success_metrics.map(renderMetric)}
                    </div>
                  )}
                </div>
              </Section>
            );
          })()}

          {/* Timeline */}
          {prd.timeline?.length > 0 && (
            <Section title="Timeline & Sprint Milestones" icon={<Icons.Clock />} count={prd.timeline.length}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {prd.timeline.map((t, i) => (
                  <div key={i} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                      <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>{i + 1}</div>
                      {i < prd.timeline.length - 1 && <div style={{ width: 2, flex: 1, minHeight: 16, background: 'var(--border-default)', marginTop: 4 }} />}
                    </div>
                    <div style={{ flex: 1, paddingBottom: i < prd.timeline.length - 1 ? 10 : 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{t.phase}</span>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)', background: 'var(--accent-dim)', padding: '1px 8px', borderRadius: 99 }}>{t.duration}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: (t as any).sprint_milestones?.length ? 10 : 0 }}>
                        {t.deliverables?.map((d, j) => (
                          <div key={j} style={{ display: 'flex', gap: 7, alignItems: 'flex-start' }}>
                            <span style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: 3 }}>›</span>
                            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{d}</span>
                          </div>
                        ))}
                      </div>
                      {/* Sprint milestones — 2-week breakdown */}
                      {(t as any).sprint_milestones?.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>Sprint Milestones</div>
                          {(t as any).sprint_milestones.map((sm: any, j: number) => (
                            <div key={j} style={{
                              display: 'flex', gap: 10, alignItems: 'flex-start',
                              background: 'var(--bg-raised)', borderRadius: 7,
                              padding: '8px 12px', border: '1px solid var(--border-subtle)',
                            }}>
                              <div style={{ flexShrink: 0 }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', marginBottom: 1 }}>{sm.sprint}</div>
                                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{sm.week_range}</div>
                              </div>
                              <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{sm.deliverable}</div>
                                {sm.depends_on_previous && (
                                  <div style={{ fontSize: 10, color: 'var(--amber)', marginTop: 2 }}>↳ Depends on previous sprint completion</div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Rollout Strategy */}
          {(prd as any).rollout_strategy && (
            <Section title="Rollout Strategy & Feature Flags" icon={<Icons.Shield />} defaultOpen={false}>
              {(() => {
                const rs = (prd as any).rollout_strategy;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>Feature flag:</span>
                      <code style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', background: 'var(--accent-dim)', padding: '2px 10px', borderRadius: 6, border: '1px solid var(--accent-border)' }}>
                        {rs.feature_flag_name}
                      </code>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Rollout Plan</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {rs.rollout_plan?.map((stage: any, j: number) => (
                          <div key={j} style={{
                            display: 'grid', gridTemplateColumns: 'auto 60px 1fr auto', gap: 12, alignItems: 'center',
                            background: 'var(--bg-raised)', borderRadius: 8, padding: '10px 14px',
                            border: '1px solid var(--border-subtle)',
                          }}>
                            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>{stage.stage}</span>
                            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--green)', textAlign: 'center' }}>{stage.percentage}</span>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>{stage.criteria}</span>
                            <span style={{ fontSize: 10.5, color: 'var(--accent)', fontWeight: 600, whiteSpace: 'nowrap' }}>→ {stage.approver}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={{ background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--red)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Rollback Criteria</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{rs.rollback_criteria}</div>
                      {rs.rollback_steps?.length > 0 && (
                        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 3 }}>
                          {rs.rollback_steps.map((step: string, k: number) => (
                            <div key={k} style={{ display: 'flex', gap: 7, alignItems: 'flex-start' }}>
                              <span style={{ color: 'var(--red)', fontWeight: 700, flexShrink: 0 }}>{k + 1}.</span>
                              <span style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{step}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </Section>
          )}

          {/* Risks */}
          {prd.risks?.length > 0 && (
            <Section title="Risks & Mitigations" icon={<Icons.AlertTriangle />} count={prd.risks.length} defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {prd.risks.map((r, i) => (
                  <div key={i} style={{
                    background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                    padding: '14px 16px', border: '1px solid var(--border-subtle)',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', flex: 1 }}>{r.risk}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 99, background: `${RISK_COLORS[r.likelihood]}18`, color: RISK_COLORS[r.likelihood], border: `1px solid ${RISK_COLORS[r.likelihood]}33` }}>L: {r.likelihood}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 99, background: `${RISK_COLORS[r.impact]}18`, color: RISK_COLORS[r.impact], border: `1px solid ${RISK_COLORS[r.impact]}33` }}>I: {r.impact}</span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', gap: 6 }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-secondary)', flexShrink: 0 }}>Mitigation:</span>
                      <span style={{ lineHeight: 1.5 }}>{r.mitigation}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Open Questions, Assumptions, Dependencies */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
            {[
              { title: 'Open Questions', items: prd.open_questions, color: 'var(--amber)', dim: 'var(--amber-dim)' },
              { title: 'Assumptions',    items: prd.assumptions,    color: 'var(--cyan)',  dim: 'var(--cyan-dim)' },
              { title: 'Dependencies',   items: prd.dependencies,   color: 'var(--purple)',dim: 'var(--purple-dim)' },
            ].map(({ title, items, color, dim }) => (
              <div key={title} style={{
                background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)', padding: '16px 18px', boxShadow: 'var(--shadow-xs)',
              }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                  {title}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {items?.map((item, i) => (
                    <div key={i} style={{
                      fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5,
                      padding: '8px 10px', background: dim, borderRadius: 'var(--radius-sm)',
                    }}>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* ── Generate Jira Tickets CTA ── */}
          <div style={{
            marginTop: 8,
            padding: '20px 24px',
            background: 'linear-gradient(135deg, rgba(91,76,245,0.06) 0%, rgba(124,58,237,0.06) 100%)',
            border: '1px solid rgba(91,76,245,0.18)',
            borderRadius: 'var(--radius-xl)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: 16, flexWrap: 'wrap',
          }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>
                Ready to build?
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Turn this PRD into dev-ready Jira tickets with one click.
              </div>
            </div>
            <button
              onClick={goToJiraTickets}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 20px', borderRadius: 'var(--radius-lg)',
                background: 'var(--accent)', color: '#fff',
                fontSize: 13.5, fontWeight: 700,
                border: 'none', cursor: 'pointer',
                fontFamily: 'var(--font-body)',
                boxShadow: 'var(--shadow-accent)',
                transition: 'opacity 0.15s',
                whiteSpace: 'nowrap', flexShrink: 0,
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '0.88'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '1'; }}
            >
              Generate Jira Tickets
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
              </svg>
            </button>
          </div>

        </div>
      )}

      {/* ── Empty state ── */}
      {!prd && !loading && (
        <div style={{
          textAlign: 'center', padding: '60px 24px',
          background: 'var(--bg-surface)', border: '1px dashed var(--border-default)',
          borderRadius: 'var(--radius-xl)', color: 'var(--text-muted)',
        }}>
          <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.4 }}>📄</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>No PRD generated yet</div>
          <div style={{ fontSize: 13.5, lineHeight: 1.6, maxWidth: 360, margin: '0 auto' }}>
            Enter your client's requirement above and click <strong>Generate PRD</strong> to get a fully structured Product Requirements Document.
          </div>
        </div>
      )}

    </div>
  );
}

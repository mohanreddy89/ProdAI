'use client';

import { useState, useRef, useCallback } from 'react';
import { useApp } from '@/contexts/AppContext';
import { WorkflowStarter } from '@/components/WorkflowShell';
import { detectIntent } from '@/lib/intentDetector';
import { runAnalysis } from '@/lib/pipeline/runAnalysis';
import { runRecommendations } from '@/lib/pipeline/runRecommendations';
import type { FeedbackItem } from '@/lib/types';

/* ── icons ── */
const Icons = {
  Upload: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  ),
  Pulse: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  ),
  Star: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  ),
  Calendar: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  ),
  Doc: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  ),
  Chat: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  ),
  ArrowRight: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
    </svg>
  ),
  Check: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  ),
  Sparkle: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.88 5.76a1 1 0 0 0 .95.69H21l-4.94 3.59a1 1 0 0 0-.36 1.12L17.56 20 12 16.5 6.44 20l1.86-5.84a1 1 0 0 0-.36-1.12L3 9.45h6.17a1 1 0 0 0 .95-.69L12 3z"/>
    </svg>
  ),
  Ticket: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 3l-4 4-4-4"/>
      <line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/>
    </svg>
  ),
  Paperclip: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
    </svg>
  ),
  Send: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
    </svg>
  ),
  Refresh: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
    </svg>
  ),
};

/* ── step config ── */
const WORKFLOW_STEPS = [
  {
    num: 1, title: 'Add customer feedback',
    desc: 'Paste feedback from interviews, surveys, support tickets, and app reviews.',
    tab: 1, icon: Icons.Upload, color: '#5B4CF5', colorDim: 'rgba(91,76,245,0.08)', colorBorder: 'rgba(91,76,245,0.18)', checkKey: 'feedback' as const,
  },
  {
    num: 2, title: 'Import Jira tickets',
    desc: 'Add your backlog tickets — paste one-by-one or bulk import via CSV.',
    tab: 1, icon: Icons.Ticket, color: '#0891B2', colorDim: 'rgba(8,145,178,0.08)', colorBorder: 'rgba(8,145,178,0.18)', checkKey: 'jira' as const,
  },
  {
    num: 3, title: 'Run AI analysis',
    desc: 'Our AI identifies themes, pain points, and strategic priorities across your data.',
    tab: 2, icon: Icons.Pulse, color: '#7C3AED', colorDim: 'rgba(124,58,237,0.08)', colorBorder: 'rgba(124,58,237,0.18)', checkKey: 'analysis' as const,
  },
  {
    num: 4, title: 'Get outputs',
    desc: 'Roadmap, product spec, and engineering handoff — generated and ready to share.',
    tab: 5, icon: Icons.Doc, color: '#059669', colorDim: 'rgba(5,150,105,0.08)', colorBorder: 'rgba(5,150,105,0.18)', checkKey: 'spec' as const,
  },
];

const QUICK_FEATURES = [
  { icon: Icons.Star,     title: 'Recommendations', desc: 'AI-ranked feature priorities based on your data.',                     tab: 3,  color: '#D97706', colorDim: 'rgba(217,119,6,0.08)' },
  { icon: Icons.Calendar, title: 'Roadmap',          desc: 'Auto-generated quarterly roadmap from your top priorities.',           tab: 4,  color: '#7C3AED', colorDim: 'rgba(124,58,237,0.08)' },
  { icon: Icons.Doc,      title: 'PRD Generator',    desc: 'Paste any client requirement and get a full PRD.',                     tab: 10, color: '#5B4CF5', colorDim: 'rgba(91,76,245,0.08)',  badge: 'New' },
  { icon: Icons.Ticket,   title: 'Dev Tickets',      desc: 'Auto-generate Epics, Stories, and Tasks from a requirement or PRD.',  tab: 11, color: '#059669', colorDim: 'rgba(5,150,105,0.08)', badge: 'New' },
  { icon: Icons.Chat,     title: 'Ask AI',            desc: 'Chat with your data — ask any product question.',                     tab: 7,  color: '#0891B2', colorDim: 'rgba(8,145,178,0.08)' },
];

/* ── pipeline display steps ── */
const PIPELINE_STEPS = [
  { stage: 'parsing',   label: 'Parsing feedback items'     },
  { stage: 'analysing', label: 'Extracting themes'          },
  { stage: 'scoring',   label: 'Scoring recommendations'    },
];

const STAGE_ORDER = ['parsing', 'analysing', 'scoring', 'complete'];

function stageIndex(s: string) { return STAGE_ORDER.indexOf(s); }

/* Strip WEBVTT timestamps / cue metadata, return plain text */
function parseVTT(raw: string): string {
  return raw
    .split('\n')
    .filter(line => {
      const t = line.trim();
      if (!t || t === 'WEBVTT') return false;
      if (/^\d+$/.test(t)) return false;
      if (/\d{2}:\d{2}:\d{2}/.test(t)) return false;
      if (/^NOTE\b/.test(t)) return false;
      return true;
    })
    .map(line => line.replace(/<[^>]+>/g, '').replace(/^[A-Z][^:]{0,30}:\s+/, ''))
    .join('\n');
}

/* ── main component ── */
export default function TabHome() {
  const { state, dispatch } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef  = useRef<HTMLTextAreaElement>(null);

  const [input, setInput]             = useState('');
  const [pipelineError, setPipelineError] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');

  const email      = state.user?.email || '';
  const firstName  = email.split('@')[0] || 'there';
  const hour       = new Date().getHours();
  const greeting   = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const hasFeedback = state.feedbackItems.length > 0;
  const hasJira     = state.jiraTickets.length > 0;
  const hasAnalysis = !!state.analysisResult;
  const hasSpec     = !!state.productSpec;
  const hasRecs     = state.recommendations.length > 0;
  const hasRoadmap  = state.roadmap.length > 0;
  const hasAnyData  = hasFeedback || hasJira;

  const { pipelineRunning, pipelineStage } = state;
  const showProgress  = pipelineRunning || (pipelineStage !== 'idle' && pipelineStage !== 'error');
  const showResults   = pipelineStage === 'complete';
  const showError     = pipelineStage === 'error';

  const completedSteps = [hasFeedback, hasJira, hasAnalysis, hasSpec].filter(Boolean).length;
  const progressPct    = (completedSteps / 4) * 100;

  const checkMap = { feedback: hasFeedback, jira: hasJira, analysis: hasAnalysis, spec: hasSpec };

  function go(tab: number) { dispatch({ type: 'SET_TAB', tab }); }

  /* Auto-resize textarea */
  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }

  /* File upload: .txt or .vtt */
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      let content = (ev.target?.result as string) || '';
      if (file.name.endsWith('.vtt')) content = parseVTT(content);
      setInput(prev => prev ? `${prev}\n\n${content}` : content);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 320)}px`;
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  /* Main submit */
  const handleConversationalSubmit = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || pipelineRunning) return;

    setPipelineError('');
    const intent = detectIntent(trimmed);

    /* Command routing */
    if (intent.type === 'command') {
      if (/roadmap/i.test(trimmed))       go(4);
      else if (/prd/i.test(trimmed))      go(10);
      else if (/spec/i.test(trimmed))     go(5);
      else if (/ticket/i.test(trimmed))   go(11);
      return;
    }

    /* Pure question — send to Ask AI */
    if (intent.type === 'question') {
      dispatch({ type: 'SET_PENDING_QUESTION', payload: trimmed });
      go(7);
      return;
    }

    /* feedback_input or mixed — run pipeline */
    const parsedItems: FeedbackItem[] = intent.feedbackItems.map((feedbackText) => ({
      text: feedbackText,
      source: 'Customer Feedback',
      customer: '',
      timestamp: new Date().toISOString(),
    }));

    dispatch({ type: 'RESET_PIPELINE' });
    dispatch({ type: 'SET_PIPELINE_RUNNING', payload: true });
    dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'parsing' });
    dispatch({ type: 'SET_FEEDBACK', items: parsedItems });
    dispatch({ type: 'ADD_PIPELINE_STEP', payload: 'input' });
    dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'analysing' });

    try {
      const analysisResult = await runAnalysis(parsedItems, state.jiraTickets, 'comprehensive');
      dispatch({ type: 'SET_ANALYSIS', result: analysisResult });
      dispatch({ type: 'SET_ANALYSIS_NAME', name: `Analysis ${new Date().toLocaleDateString()}` });
      dispatch({ type: 'ADD_PIPELINE_STEP', payload: 'analysis' });
      dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'scoring' });

      const recs = await runRecommendations(analysisResult, 5, 'Small (2-5)', 'RICE');
      dispatch({ type: 'SET_RECS', recs });
      dispatch({ type: 'ADD_PIPELINE_STEP', payload: 'recommendations' });
      dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'complete' });
      dispatch({ type: 'SET_PIPELINE_RUNNING', payload: false });
    } catch (err: any) {
      setPipelineError(err.message || 'Pipeline failed — please try again.');
      dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'error' });
      dispatch({ type: 'SET_PIPELINE_RUNNING', payload: false });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipelineRunning, state.jiraTickets]);

  /* Follow-up: pre-load question into Ask AI and navigate */
  function handleFollowUp() {
    const q = followUpInput.trim();
    if (!q) return;
    dispatch({ type: 'SET_PENDING_QUESTION', payload: q });
    go(7);
  }

  return (
    <div className="animate-fade-up">

      {/* ── Conversational entry point ──────────────────────────── */}
      <div style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-xl)',
        padding: '20px 22px 18px',
        marginBottom: 28,
        boxShadow: 'var(--shadow-sm)',
      }}>
        <div style={{ marginBottom: 12 }}>
          <div style={{
            fontSize: 15, fontWeight: 700, color: 'var(--text-primary)',
            letterSpacing: '-0.02em', fontFamily: 'var(--font-display)', marginBottom: 3,
          }}>
            What are you working on?
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Paste customer feedback, describe your situation, or ask "what should we build next?" — ProdAI will handle the rest.
          </div>
        </div>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleInputChange}
          placeholder={
            hasAnalysis
              ? 'Add more feedback, ask a follow-up, or type a command like "generate roadmap"…'
              : 'Paste feedback items here, one per line — e.g. "Users complain the checkout flow crashes on mobile"'
          }
          rows={3}
          style={{
            width: '100%', boxSizing: 'border-box',
            resize: 'none', overflow: 'hidden',
            background: 'var(--bg-raised)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-lg)',
            padding: '10px 14px',
            fontSize: 13.5, lineHeight: 1.6,
            color: 'var(--text-primary)',
            fontFamily: 'var(--font-body)',
            outline: 'none',
            transition: 'border-color 0.15s',
            minHeight: 80,
          }}
          onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent-border)'; }}
          onBlur={e  => { e.currentTarget.style.borderColor = 'var(--border-default)'; }}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void handleConversationalSubmit(input);
            }
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              fontSize: 12, color: 'var(--text-muted)', background: 'none',
              border: '1px solid var(--border-default)', borderRadius: 8,
              padding: '5px 12px', cursor: 'pointer',
              transition: 'all 0.13s',
              fontFamily: 'var(--font-body)',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-secondary)';
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-active)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)';
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)';
            }}
          >
            <Icons.Paperclip />
            Upload .txt / .vtt
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.vtt"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <button
            className="btn-primary"
            disabled={!input.trim() || pipelineRunning}
            onClick={() => void handleConversationalSubmit(input)}
            style={{ gap: 7, padding: '8px 18px' }}
          >
            {pipelineRunning ? <span className="spinner" /> : <Icons.Sparkle />}
            {pipelineRunning ? 'Running…' : 'Analyse'}
            {!pipelineRunning && <Icons.ArrowRight />}
          </button>
        </div>

        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, opacity: 0.7 }}>
          Tip: ⌘ Enter to submit · Supports plain text, VTT transcripts, or natural language questions
        </div>
      </div>

      {/* ── Pipeline progress ──────────────────────────────────── */}
      {showProgress && (
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-default)',
          borderRadius: 'var(--radius-xl)',
          padding: '16px 20px',
          marginBottom: 20,
          boxShadow: 'var(--shadow-sm)',
        }} className="animate-fade-in">
          <div style={{
            fontSize: 11, fontWeight: 700, letterSpacing: '0.07em',
            textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 14,
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            {showResults ? (
              <>
                <span style={{ color: 'var(--green)' }}>✓</span>
                Pipeline complete
              </>
            ) : (
              <>
                <span className="spinner" style={{ width: 10, height: 10 }} />
                Running your analysis…
              </>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {PIPELINE_STEPS.map((step) => {
              const stepIdx    = stageIndex(step.stage);
              const currentIdx = stageIndex(pipelineStage);
              const isDone     = stepIdx < currentIdx || pipelineStage === 'complete';
              const isRunning  = step.stage === pipelineStage && pipelineRunning;
              const isPending  = !isDone && !isRunning;

              return (
                <div key={step.stage} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {/* Icon */}
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isDone ? 'var(--green-dim)' : isRunning ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    border: `1.5px solid ${isDone ? 'rgba(5,150,105,0.35)' : isRunning ? 'var(--accent-border)' : 'var(--border-default)'}`,
                  }}>
                    {isDone ? (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                    ) : isRunning ? (
                      <div style={{
                        width: 7, height: 7, borderRadius: '50%',
                        background: 'var(--accent)',
                        animation: 'pulseAccent 1.2s ease-in-out infinite',
                      }} />
                    ) : (
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--border-active)' }} />
                    )}
                  </div>

                  {/* Label */}
                  <span style={{
                    fontSize: 13, fontWeight: isRunning ? 600 : 400,
                    color: isDone ? 'var(--text-secondary)' : isRunning ? 'var(--text-primary)' : 'var(--text-muted)',
                    flex: 1,
                  }}>
                    {step.label}
                  </span>

                  {/* Status tag */}
                  <span style={{
                    fontSize: 10.5, fontWeight: 600,
                    color: isDone ? 'var(--green)' : isRunning ? 'var(--accent)' : 'var(--text-muted)',
                    opacity: isPending ? 0.5 : 1,
                  }}>
                    {isDone ? '✓ done' : isRunning ? '◌ running…' : '○ pending'}
                  </span>
                </div>
              );
            })}
          </div>

          {/* CTAs that appear as stages complete */}
          {stageIndex(pipelineStage) > stageIndex('analysing') || pipelineStage === 'complete' ? (
            <button
              className="btn-secondary"
              onClick={() => go(2)}
              style={{ marginTop: 14, gap: 6, fontSize: 12, padding: '6px 14px' }}
            >
              View Analysis <Icons.ArrowRight />
            </button>
          ) : null}

          {pipelineStage === 'complete' && (
            <button
              className="btn-secondary"
              onClick={() => go(3)}
              style={{ marginTop: 8, gap: 6, fontSize: 12, padding: '6px 14px' }}
            >
              View Recommendations <Icons.ArrowRight />
            </button>
          )}
        </div>
      )}

      {/* ── Error banner ──────────────────────────────────────── */}
      {showError && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.25)',
          borderRadius: 'var(--radius-lg)', padding: '12px 16px', marginBottom: 20,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        }}>
          <span style={{ fontSize: 13, color: 'var(--red)', fontWeight: 500 }}>
            {pipelineError || 'Something went wrong. Please try again.'}
          </span>
          <button
            onClick={() => {
              dispatch({ type: 'RESET_PIPELINE' });
              setPipelineError('');
            }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              fontSize: 12, fontWeight: 600, color: 'var(--red)',
              background: 'none', border: '1px solid rgba(220,38,38,0.3)',
              borderRadius: 7, padding: '4px 10px', cursor: 'pointer',
              fontFamily: 'var(--font-body)',
            }}
          >
            <Icons.Refresh /> Retry
          </button>
        </div>
      )}

      {/* ── Results summary ───────────────────────────────────── */}
      {showResults && state.analysisResult && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(5,150,105,0.05) 0%, rgba(91,76,245,0.04) 100%)',
          border: '1px solid rgba(5,150,105,0.2)',
          borderRadius: 'var(--radius-xl)',
          padding: '18px 20px',
          marginBottom: 24,
        }} className="animate-fade-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{
              width: 22, height: 22, borderRadius: '50%',
              background: 'var(--green-dim)', border: '1.5px solid rgba(5,150,105,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Icons.Check />
            </div>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--green)', fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
              Analysis complete
            </span>
          </div>

          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 12 }}>
            {state.analysisResult.summary
              ? state.analysisResult.summary.slice(0, 200) + (state.analysisResult.summary.length > 200 ? '…' : '')
              : `Found ${(state.analysisResult as any).key_themes?.length ?? 0} themes across ${state.feedbackItems.length} feedback items.`}
          </div>

          {hasRecs && state.recommendations[0] && (
            <div style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)', padding: '10px 14px', marginBottom: 14,
              fontSize: 12.5,
            }}>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Top recommendation: </span>
              <span style={{ color: 'var(--text-secondary)' }}>{(state.recommendations[0] as any).feature}</span>
              {(state.recommendations[0] as any).rice_score && (
                <span style={{
                  marginLeft: 8, fontSize: 11, fontWeight: 700,
                  background: 'var(--accent-dim)', color: 'var(--accent)',
                  border: '1px solid var(--accent-border)',
                  padding: '1px 7px', borderRadius: 100,
                }}>
                  {(state.recommendations[0] as any).rice_score} RICE
                </span>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn-primary" onClick={() => go(2)} style={{ gap: 6, fontSize: 12, padding: '7px 14px' }}>
              See full analysis <Icons.ArrowRight />
            </button>
            {hasRecs && (
              <button className="btn-secondary" onClick={() => go(3)} style={{ gap: 6, fontSize: 12, padding: '7px 14px' }}>
                View recommendations <Icons.ArrowRight />
              </button>
            )}
            <button className="btn-secondary" onClick={() => go(4)} style={{ gap: 6, fontSize: 12, padding: '7px 14px' }}>
              Generate roadmap <Icons.ArrowRight />
            </button>
          </div>
        </div>
      )}

      {/* ── Follow-up input (after pipeline completes) ────────── */}
      {showResults && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          marginBottom: 28,
        }} className="animate-fade-in">
          <input
            type="text"
            className="input"
            placeholder="Ask a follow-up or give more context…"
            value={followUpInput}
            onChange={e => setFollowUpInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleFollowUp(); }}
            style={{ flex: 1, fontSize: 13 }}
          />
          <button
            className="btn-secondary"
            onClick={handleFollowUp}
            disabled={!followUpInput.trim()}
            style={{ gap: 5, padding: '8px 14px', flexShrink: 0 }}
          >
            <Icons.Send />
            Send
          </button>
        </div>
      )}

      {/* ── Workflow starter ──────────────────────────────────── */}
      <WorkflowStarter />

      {/* ── Hero header ───────────────────────────────────────── */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--text-primary)', marginBottom: 6 }}>
              {greeting}, {firstName} 👋
            </h1>
            <p style={{ fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {hasAnyData
                ? `You have ${state.feedbackItems.length} feedback items and ${state.jiraTickets.length} Jira tickets loaded.`
                : 'Start by adding customer feedback above, or use the tabs below to explore ProdAI.'}
            </p>
          </div>

          {hasAnyData && !hasAnalysis && !pipelineRunning && (
            <button className="btn-primary" onClick={() => go(2)} style={{ gap: 8, padding: '10px 20px', fontSize: 14 }}>
              <Icons.Sparkle /> Run Analysis <Icons.ArrowRight />
            </button>
          )}
          {hasAnalysis && (
            <button className="btn-secondary" onClick={() => go(3)} style={{ gap: 8, padding: '10px 20px', fontSize: 14 }}>
              View Recommendations <Icons.ArrowRight />
            </button>
          )}
        </div>

        {hasAnyData && (
          <div style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Workflow progress
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
                {completedSteps} / 4 steps
              </span>
            </div>
            <div style={{ height: 5, background: 'var(--bg-elevated)', borderRadius: 100, overflow: 'hidden' }}>
              <div style={{
                height: '100%', width: `${progressPct}%`,
                background: 'linear-gradient(90deg, var(--accent) 0%, #8B5CF6 100%)',
                borderRadius: 100, transition: 'width 0.5s ease',
              }} />
            </div>
          </div>
        )}
      </div>

      {/* ── Workflow steps ─────────────────────────────────────── */}
      <div style={{ marginBottom: 36 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 14 }}>
          How it works
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {WORKFLOW_STEPS.map((step, i) => {
            const done   = checkMap[step.checkKey];
            const isNext = !done && WORKFLOW_STEPS.slice(0, i).every(s => checkMap[s.checkKey]);
            return (
              <button
                key={step.num}
                onClick={() => go(step.tab)}
                style={{
                  display: 'flex', flexDirection: 'column', gap: 14,
                  padding: '18px 16px',
                  background: done ? 'rgba(5,150,105,0.04)' : 'var(--bg-surface)',
                  border: `1px solid ${done ? 'rgba(5,150,105,0.2)' : isNext ? step.colorBorder : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-xl)', cursor: 'pointer', textAlign: 'left',
                  transition: 'all 0.18s ease', position: 'relative', overflow: 'hidden',
                  boxShadow: isNext ? `0 4px 16px ${step.colorDim}` : 'var(--shadow-sm)',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow = 'var(--shadow-md)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.transform = '';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow = isNext ? `0 4px 16px ${step.colorDim}` : 'var(--shadow-sm)';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 10,
                    background: done ? 'rgba(5,150,105,0.1)' : step.colorDim,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: done ? 'var(--green)' : step.color,
                  }}>
                    <step.icon />
                  </div>
                  {done ? (
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                      <Icons.Check />
                    </div>
                  ) : (
                    <div style={{
                      width: 22, height: 22, borderRadius: '50%',
                      background: isNext ? step.color : 'var(--bg-elevated)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: isNext ? '#fff' : 'var(--text-muted)', fontSize: 11, fontWeight: 700,
                    }}>
                      {step.num}
                    </div>
                  )}
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4, lineHeight: 1.3 }}>
                    {step.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{step.desc}</div>
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: done ? 'var(--green)' : step.color, display: 'flex', alignItems: 'center', gap: 4 }}>
                  {done ? 'Done ✓' : isNext ? 'Start →' : 'Go →'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Stats strip ───────────────────────────────────────── */}
      {hasAnyData && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 36 }} className="animate-fade-in">
          <StatCard label="Feedback items"  value={state.feedbackItems.length}   color="#5B4CF5" sub="customer insights" />
          <StatCard label="Jira tickets"    value={state.jiraTickets.length}     color="#0891B2" sub="backlog items" />
          <StatCard label="Recommendations" value={state.recommendations.length} color="#7C3AED" sub={hasRecs ? 'AI-prioritised' : 'run analysis first'} />
          <StatCard label="Roadmap items"   value={state.roadmap.length}         color="#059669" sub={hasRoadmap ? 'quarters planned' : 'not generated yet'} />
        </div>
      )}

      {/* ── Output status ─────────────────────────────────────── */}
      {hasAnalysis && (
        <div style={{ marginBottom: 36 }} className="animate-fade-in">
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 14 }}>
            Your outputs
          </div>
          <div style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-xl)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)',
          }}>
            {[
              { label: 'Analysis summary',    done: hasAnalysis,             tab: 2,  desc: 'Key themes, pain points, sentiment' },
              { label: 'Recommendations',     done: hasRecs,                 tab: 3,  desc: 'Ranked features with AI reasoning' },
              { label: 'Roadmap',             done: hasRoadmap,              tab: 4,  desc: 'Quarterly plan from priorities' },
              { label: 'Product Spec',        done: hasSpec,                 tab: 5,  desc: 'Full PRD ready to share' },
              { label: 'Engineering Handoff', done: !!state.handoffPrompt,   tab: 6,  desc: 'Technical spec for dev team' },
            ].map((item, i, arr) => (
              <button
                key={item.label}
                onClick={() => go(item.tab)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, width: '100%',
                  padding: '14px 20px', background: 'transparent', border: 'none',
                  borderBottom: i < arr.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  cursor: 'pointer', transition: 'background 0.13s', textAlign: 'left',
                  fontFamily: 'var(--font-body)',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-raised)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
              >
                <div style={{
                  width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                  background: item.done ? 'var(--green-dim)' : 'var(--bg-elevated)',
                  border: `1.5px solid ${item.done ? 'rgba(5,150,105,0.3)' : 'var(--border-default)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: item.done ? 'var(--green)' : 'var(--text-muted)',
                }}>
                  {item.done && <Icons.Check />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 1 }}>{item.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.desc}</div>
                </div>
                <span style={{ color: 'var(--text-muted)', display: 'flex' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6"/>
                  </svg>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Feature discovery ──────────────────────────────────── */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 14 }}>
          Explore features
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {QUICK_FEATURES.map(f => (
            <button
              key={f.title}
              onClick={() => go(f.tab)}
              className="feature-card"
              style={{ textAlign: 'left', fontFamily: 'var(--font-body)', cursor: 'pointer', border: 'none' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 9,
                  background: f.colorDim, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: f.color, flexShrink: 0,
                }}>
                  <f.icon />
                </div>
                {'badge' in f && f.badge && (
                  <span style={{
                    fontSize: 9.5, fontWeight: 800, padding: '2px 7px', borderRadius: 99,
                    background: f.colorDim, color: f.color,
                    border: `1px solid ${f.color}33`, letterSpacing: '0.06em',
                    textTransform: 'uppercase' as const,
                  }}>
                    {f.badge}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>{f.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>{f.desc}</div>
              <div style={{ marginTop: 12, fontSize: 12, fontWeight: 600, color: f.color, display: 'flex', alignItems: 'center', gap: 4 }}>
                Open <Icons.ArrowRight />
              </div>
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}

function StatCard({ label, value, color, sub }: { label: string; value: number; color: string; sub: string }) {
  return (
    <div style={{
      background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-lg)', padding: '16px 18px', boxShadow: 'var(--shadow-xs)',
    }}>
      <div style={{ fontSize: 28, fontWeight: 700, color, letterSpacing: '-0.04em', lineHeight: 1, marginBottom: 4, fontFamily: 'var(--font-display)' }}>
        {value}
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{sub}</div>
    </div>
  );
}

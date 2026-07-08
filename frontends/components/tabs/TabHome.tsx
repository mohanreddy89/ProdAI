'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { detectIntent } from '@/lib/intentDetector';
import { runAnalysis } from '@/lib/pipeline/runAnalysis';
import { runRecommendations } from '@/lib/pipeline/runRecommendations';
import { analysesApi } from '@/lib/api';
import type { FeedbackItem, JiraTicket } from '@/lib/types';

/* ── icons ── */
const Icons = {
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
  ArrowRight: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
    </svg>
  ),
  Check: () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  ),
  Sparkle: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.88 5.76a1 1 0 0 0 .95.69H21l-4.94 3.59a1 1 0 0 0-.36 1.12L17.56 20 12 16.5 6.44 20l1.86-5.84a1 1 0 0 0-.36-1.12L3 9.45h6.17a1 1 0 0 0 .95-.69L12 3z"/>
    </svg>
  ),
  ChevRight: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <polyline points="9 18 15 12 9 6"/>
    </svg>
  ),
  Lightning: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
    </svg>
  ),
};

/* ── Capability strip icons (14px, muted) ── */
const CapIcons = {
  Chart: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
    </svg>
  ),
  Star: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  ),
  Map: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/>
      <line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>
    </svg>
  ),
  File: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
    </svg>
  ),
  Code: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
    </svg>
  ),
  Ticket: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 11 12 14 22 4"/>
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
    </svg>
  ),
};

const CAPABILITY_PILLS = [
  { icon: CapIcons.Chart,  label: 'AI analysis'    },
  { icon: CapIcons.Star,   label: 'Smart priorities' },
  { icon: CapIcons.Map,    label: 'Roadmap'         },
  { icon: CapIcons.File,   label: 'Product spec'    },
  { icon: CapIcons.Code,   label: 'Dev handoff'     },
  { icon: CapIcons.Ticket, label: 'Jira tickets'    },
];

/* ── Pipeline display steps ── */
const PIPELINE_STEPS = [
  { stage: 'parsing',   label: 'Parsing feedback items'  },
  { stage: 'analysing', label: 'Extracting themes'       },
  { stage: 'scoring',   label: 'Scoring recommendations' },
];
const STAGE_ORDER = ['parsing', 'analysing', 'scoring', 'complete'];
function stageIndex(s: string) { return STAGE_ORDER.indexOf(s); }

/* Output nav links shown after pipeline completes */
const OUTPUT_LINKS = [
  { label: 'Analysis summary',    descKey: 'analysis' as const,   tab: 2,  desc: 'Key themes, pain points, sentiment'  },
  { label: 'Recommendations',     descKey: 'recs'    as const,    tab: 3,  desc: 'Ranked features with AI reasoning'   },
  { label: 'Roadmap',             descKey: 'roadmap' as const,    tab: 4,  desc: 'Quarterly plan from priorities'      },
  { label: 'Product Spec',        descKey: 'spec'    as const,    tab: 5,  desc: 'Full PRD ready to share'             },
  { label: 'Dev Handoff',         descKey: 'handoff' as const,    tab: 6,  desc: 'Technical spec for dev team'         },
];

/* Strip WEBVTT timestamps / cue metadata */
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

/* Parse pasted jira text: one ticket per non-empty line */
function parseJiraText(text: string): JiraTicket[] {
  return text.split('\n')
    .map(l => l.trim()).filter(Boolean)
    .map((line, i) => ({
      id: `HOME-${Date.now()}-${i}`,
      title: line,
      description: '',
      priority: 'Medium' as const,
      votes: 0,
    }));
}

/* ── CapabilityStrip ── */
function CapabilityStrip() {
  return (
    <div style={{ paddingTop: 12, paddingBottom: 4 }}>
      <div style={{ height: '0.5px', background: 'var(--border-subtle)', marginBottom: 12 }} />
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.04em', marginBottom: 8 }}>
        Submit and ProdAI will generate:
      </div>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
        {CAPABILITY_PILLS.map((pill, i) => (
          <span key={pill.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              fontSize: 11.5, color: 'var(--text-muted)',
              background: 'var(--bg-raised)',
              borderRadius: 20, padding: '3px 9px',
            }}>
              <pill.icon />
              {pill.label}
            </span>
            {i < CAPABILITY_PILLS.length - 1 && (
              <span style={{ color: 'var(--border-active)', fontSize: 11, lineHeight: 1, userSelect: 'none' }}>·</span>
            )}
          </span>
        ))}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, opacity: 0.65 }}>
        All outputs generated in ~60 seconds.
      </div>
    </div>
  );
}

/* ── Main component ── */
export default function TabHome() {
  const { state, dispatch } = useApp();
  const fileInputRef    = useRef<HTMLInputElement>(null);
  const textareaRef     = useRef<HTMLTextAreaElement>(null);
  const jiraTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [input,         setInput]         = useState('');
  const [jiraInput,     setJiraInput]     = useState('');

  /* Focus correct textarea when a top-bar chip is clicked */
  useEffect(() => {
    if (!state.focusTarget) return;
    const el = state.focusTarget === 'jira' ? jiraTextareaRef.current : textareaRef.current;
    if (el) {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    dispatch({ type: 'SET_FOCUS_TARGET', target: null });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.focusTarget]);
  const [pipelineError, setPipelineError] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');

  const hasFeedback = state.feedbackItems.length > 0;
  const hasJira     = state.jiraTickets.length > 0;
  const hasAnalysis = !!state.analysisResult;
  const hasSpec     = !!state.productSpec;
  const hasRecs     = state.recommendations.length > 0;
  const hasRoadmap  = state.roadmap.length > 0;
  const hasHandoff  = !!state.handoffPrompt;
  const hasAnyData  = hasFeedback || hasJira || hasAnalysis;

  const { pipelineRunning, pipelineStage } = state;
  const isIdle       = pipelineStage === 'idle' && !pipelineRunning;
  const showProgress = pipelineRunning || (pipelineStage !== 'idle' && pipelineStage !== 'error');
  // Show results card whenever there's analysis data — not only right after pipeline runs
  // so that loaded sessions from history also display the results card immediately
  const showResults  = pipelineStage === 'complete' || (hasAnalysis && !pipelineRunning && pipelineStage !== 'error');
  const showError    = pipelineStage === 'error';

  const doneMap = {
    analysis: hasAnalysis,
    recs:     hasRecs,
    roadmap:  hasRoadmap,
    spec:     hasSpec,
    handoff:  hasHandoff,
  };

  function go(tab: number) { dispatch({ type: 'SET_TAB', tab }); }

  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 280)}px`;
  }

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
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 280)}px`;
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const handleConversationalSubmit = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || pipelineRunning) return;

    setPipelineError('');
    const intent = detectIntent(trimmed);

    /* Explicit command routing — only when no feedback items were detected */
    if (intent.type === 'command') {
      if (/roadmap/i.test(trimmed))        { go(4);  return; }
      if (/\bprd\b/i.test(trimmed))        { go(10); return; }
      if (/\bspec\b/i.test(trimmed))       { go(5);  return; }
      if (/ticket/i.test(trimmed))         { go(11); return; }
      /* No keyword matched — fall through and run the pipeline anyway */
    }

    /* Pure question with no feedback → Ask AI */
    if (intent.type === 'question') {
      dispatch({ type: 'SET_PENDING_QUESTION', payload: trimmed });
      go(7);
      return;
    }

    /* feedback_input | mixed | unmatched command → run full pipeline.
       Use intent.feedbackItems when available; otherwise treat every
       non-empty line as a feedback item so the pipeline always fires. */
    const allLines = trimmed.split('\n').map(l => l.trim()).filter(l => l.length > 10);
    const feedbackTexts = intent.feedbackItems.length > 0 ? intent.feedbackItems : allLines;

    const parsedFeedback: FeedbackItem[] = feedbackTexts.map(t => ({
      text: t, source: 'Customer Feedback', customer: '', timestamp: new Date().toISOString(),
    }));

    /* Also parse any jira tickets typed in the second box */
    const parsedJira: JiraTicket[] = jiraInput.trim() ? parseJiraText(jiraInput) : [];

    dispatch({ type: 'RESET_PIPELINE' });
    dispatch({ type: 'SET_PIPELINE_RUNNING', payload: true });
    dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'parsing' });
    dispatch({ type: 'SET_FEEDBACK', items: parsedFeedback });
    if (parsedJira.length > 0) dispatch({ type: 'SET_JIRA', tickets: parsedJira });
    dispatch({ type: 'ADD_PIPELINE_STEP', payload: 'input' });
    dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'analysing' });

    try {
      const jiraForPipeline = parsedJira.length > 0 ? parsedJira : state.jiraTickets;
      const analysisResult = await runAnalysis(parsedFeedback, jiraForPipeline, 'comprehensive');
      dispatch({ type: 'SET_ANALYSIS', result: analysisResult });
      dispatch({ type: 'SET_ANALYSIS_NAME', name: `Analysis ${new Date().toLocaleDateString()}` });
      dispatch({ type: 'ADD_PIPELINE_STEP', payload: 'analysis' });
      dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'scoring' });

      const recs = await runRecommendations(analysisResult, 5, 'Small (2-5)', 'RICE');
      dispatch({ type: 'SET_RECS', recs });
      dispatch({ type: 'ADD_PIPELINE_STEP', payload: 'recommendations' });
      dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'complete' });
      dispatch({ type: 'SET_PIPELINE_RUNNING', payload: false });

      // Auto-save to Supabase so the session appears in sidebar history immediately
      try {
        const themes = (analysisResult as any).key_themes;
        let themeName: string | null = null;
        if (Array.isArray(themes) && themes.length > 0) {
          const first = themes[0];
          const raw = typeof first === 'string' ? first : (first?.name || first?.theme || null);
          if (typeof raw === 'string' && raw.length > 5) themeName = raw;
        }
        const sessionName = themeName || `Analysis ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        const saved = await analysesApi.save({
          name: sessionName,
          feedback: parsedFeedback,
          tickets: jiraForPipeline,
          analysisType: (analysisResult as any).analysis_type || 'comprehensive',
          result: analysisResult,
          recommendations: recs,
          roadmap: [],
        });
        dispatch({ type: 'SET_ANALYSIS_NAME', name: sessionName });
        if (saved?.analysis?.id) {
          dispatch({ type: 'SET_CURRENT_SESSION', id: saved.analysis.id });
        }
      } catch {
        // silent — auto-save is best-effort, never blocks the user
      }
    } catch (err: any) {
      setPipelineError(err.message || 'Pipeline failed — please try again.');
      dispatch({ type: 'SET_PIPELINE_STAGE', payload: 'error' });
      dispatch({ type: 'SET_PIPELINE_RUNNING', payload: false });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipelineRunning, jiraInput, state.jiraTickets]);

  function handleFollowUp() {
    const q = followUpInput.trim();
    if (!q) return;
    dispatch({ type: 'SET_PENDING_QUESTION', payload: q });
    go(7);
  }

  /* Best "resume" destination based on what exists in state */
  const resumeTab = hasAnalysis ? (hasRecs ? 3 : 2) : 2;

  return (
    <div className="animate-fade-up" style={{ maxWidth: 700 }}>

      {/* ── Incomplete session banner — only for unsaved new sessions, not when a saved session is loaded ── */}
      {hasAnyData && isIdle && !state.currentSessionId && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
          background: 'rgba(91,76,245,0.06)',
          border: '1px solid rgba(91,76,245,0.18)',
          borderRadius: 'var(--radius-lg)',
          padding: '10px 16px',
          marginBottom: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.Lightning />
            <div>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                You have an incomplete workflow session
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>
                {[
                  hasFeedback && `${state.feedbackItems.length} feedback items`,
                  hasJira     && `${state.jiraTickets.length} tickets`,
                  hasAnalysis && 'analysis ready',
                ].filter(Boolean).join(' · ')}
              </span>
            </div>
          </div>
          <button
            className="btn-secondary"
            onClick={() => go(resumeTab)}
            style={{ gap: 5, fontSize: 12, padding: '5px 12px', flexShrink: 0 }}
          >
            Resume <Icons.ArrowRight />
          </button>
        </div>
      )}

      {/* ── Input card ── */}
      <div style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-xl)',
        padding: '20px 22px 18px',
        marginBottom: 20,
        boxShadow: 'var(--shadow-sm)',
      }}>
        {/* Heading */}
        <div style={{ marginBottom: 14 }}>
          <div style={{
            fontSize: 15, fontWeight: 700, color: 'var(--text-primary)',
            letterSpacing: '-0.02em', fontFamily: 'var(--font-display)', marginBottom: 3,
          }}>
            What are you working on?
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Paste customer feedback, describe your situation, or ask "what should we build next?" — ProdAI handles the rest.
          </div>
        </div>

        {/* Feedback textarea */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleInputChange}
          placeholder='Paste feedback items here, one per line — e.g. "Checkout crashes on mobile"'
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
            marginBottom: 10,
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

        {/* Jira tickets textarea */}
        <textarea
          ref={jiraTextareaRef}
          value={jiraInput}
          onChange={e => setJiraInput(e.target.value)}
          placeholder="Paste Jira tickets here — one per line (optional)"
          rows={2}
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
            minHeight: 58,
          }}
          onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent-border)'; }}
          onBlur={e  => { e.currentTarget.style.borderColor = 'var(--border-default)'; }}
        />

        {/* Capability strip — hidden while running or when results are already available */}
        {isIdle && !showResults && <CapabilityStrip />}

        {/* Upload + Analyse row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              fontSize: 12, color: 'var(--text-muted)', background: 'none',
              border: '1px solid var(--border-default)', borderRadius: 8,
              padding: '5px 12px', cursor: 'pointer',
              transition: 'all 0.13s', fontFamily: 'var(--font-body)',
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
          <input ref={fileInputRef} type="file" accept=".txt,.vtt" style={{ display: 'none' }} onChange={handleFileChange} />

          <button
            className="btn-primary"
            disabled={!input.trim() || pipelineRunning}
            onClick={() => void handleConversationalSubmit(input)}
            style={{ gap: 7, padding: '8px 20px' }}
          >
            {pipelineRunning ? <span className="spinner" /> : <Icons.Sparkle />}
            {pipelineRunning ? 'Running…' : 'Analyse'}
            {!pipelineRunning && <Icons.ArrowRight />}
          </button>
        </div>

        {/* Tip */}
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, opacity: 0.65 }}>
          Tip: ⌘ Enter to submit · Supports plain text, VTT transcripts, or natural language questions
        </div>
      </div>

      {/* ── Pipeline progress ── */}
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
              <><span style={{ color: 'var(--green)' }}>✓</span> Pipeline complete</>
            ) : (
              <><span className="spinner" style={{ width: 10, height: 10 }} /> Running your analysis…</>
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
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isDone ? 'var(--green-dim)' : isRunning ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    border: `1.5px solid ${isDone ? 'rgba(5,150,105,0.35)' : isRunning ? 'var(--accent-border)' : 'var(--border-default)'}`,
                  }}>
                    {isDone ? (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                    ) : isRunning ? (
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', animation: 'pulseAccent 1.2s ease-in-out infinite' }} />
                    ) : (
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--border-active)' }} />
                    )}
                  </div>
                  <span style={{
                    fontSize: 13, fontWeight: isRunning ? 600 : 400, flex: 1,
                    color: isDone ? 'var(--text-secondary)' : isRunning ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}>
                    {step.label}
                  </span>
                  <span style={{
                    fontSize: 10.5, fontWeight: 600, opacity: isPending ? 0.5 : 1,
                    color: isDone ? 'var(--green)' : isRunning ? 'var(--accent)' : 'var(--text-muted)',
                  }}>
                    {isDone ? '✓ done' : isRunning ? '◌ running…' : '○ pending'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Error banner ── */}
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
            onClick={() => { dispatch({ type: 'RESET_PIPELINE' }); setPipelineError(''); }}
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

      {/* ── Results card ── */}
      {showResults && state.analysisResult && (
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid rgba(5,150,105,0.22)',
          borderRadius: 'var(--radius-xl)',
          overflow: 'hidden',
          marginBottom: 20,
          boxShadow: 'var(--shadow-sm)',
        }} className="animate-fade-in">
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'rgba(5,150,105,0.04)',
          }}>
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
            {state.currentSessionId && (
              <span style={{
                fontSize: 11, fontWeight: 600, color: 'var(--green)',
                background: 'var(--green-dim)', border: '1px solid rgba(5,150,105,0.25)',
                borderRadius: 6, padding: '2px 8px', letterSpacing: '0.02em',
              }}>
                Saved ✓
              </span>
            )}
            {hasRecs && state.recommendations[0] && (
              <span style={{
                marginLeft: 'auto', fontSize: 11.5, color: 'var(--text-muted)',
                background: 'var(--bg-raised)', border: '1px solid var(--border-subtle)',
                borderRadius: 8, padding: '2px 10px',
              }}>
                Top: <strong style={{ color: 'var(--text-primary)' }}>{(state.recommendations[0] as any).feature}</strong>
                {(state.recommendations[0] as any).rice_score &&
                  <span style={{ marginLeft: 6, color: 'var(--accent)', fontWeight: 700 }}>{(state.recommendations[0] as any).rice_score} RICE</span>
                }
              </span>
            )}
          </div>

          {/* Output navigation links */}
          {OUTPUT_LINKS.map((link, i) => {
            const done = doneMap[link.descKey];
            return (
              <button
                key={link.label}
                onClick={() => go(link.tab)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, width: '100%',
                  padding: '13px 20px', background: 'transparent', border: 'none',
                  borderBottom: i < OUTPUT_LINKS.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  cursor: 'pointer', transition: 'background 0.12s', textAlign: 'left',
                  fontFamily: 'var(--font-body)',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-raised)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
              >
                <div style={{
                  width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                  background: done ? 'var(--green-dim)' : 'var(--bg-elevated)',
                  border: `1.5px solid ${done ? 'rgba(5,150,105,0.3)' : 'var(--border-default)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: done ? 'var(--green)' : 'var(--text-muted)',
                }}>
                  {done && <Icons.Check />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 1 }}>
                    {link.label}
                    {link.descKey === 'recs' && hasRecs && (
                      <span style={{ marginLeft: 6, fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 400 }}>
                        ({state.recommendations.length})
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{link.desc}</div>
                </div>
                <span style={{ color: done ? 'var(--accent)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 600 }}>
                  {done ? 'Open' : 'Generate'}
                  <Icons.ChevRight />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Follow-up input ── */}
      {showResults && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }} className="animate-fade-in">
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

    </div>
  );
}

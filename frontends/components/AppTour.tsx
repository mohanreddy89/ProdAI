'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';

const TOUR_STEPS = [
  {
    icon: '👋',
    title: 'Welcome to ProdAI',
    body: "Let's take a 60-second tour so you know exactly where everything lives and how to get the most out of your workspace.",
    tab: null as number | null,
    sidebarHint: null as string | null,
  },
  {
    icon: '📥',
    title: 'Input Data',
    body: 'Start here. Paste customer feedback, add feature requests, or import a Jira CSV export. Everything you add becomes the foundation for your AI analysis.',
    tab: 1,
    sidebarHint: 'Workspace',
  },
  {
    icon: '🔍',
    title: 'Run Analysis',
    body: 'Click "Run Analysis" and ProdAI scores every theme using RICE (Reach · Impact · Confidence · Effort) — so you instantly know what to build first.',
    tab: 2,
    sidebarHint: 'Workspace',
  },
  {
    icon: '⭐',
    title: 'Recommendations & Roadmap',
    body: 'Get a prioritised feature list backed by your real customer data, plus a Now / Next / Later roadmap generated automatically from your analysis.',
    tab: 3,
    sidebarHint: 'Workspace',
  },
  {
    icon: '📄',
    title: 'PRD Generator',
    body: 'One-click PRD generation complete with user stories, acceptance criteria, and AI-inferred KPIs that go beyond what you explicitly defined.',
    tab: 10,
    sidebarHint: 'Generate',
  },
  {
    icon: '🎫',
    title: 'Dev Tickets',
    body: 'Turn your spec into Jira-ready development tickets. Connect your Jira account to push them straight into your backlog without leaving ProdAI.',
    tab: 11,
    sidebarHint: 'Generate',
  },
  {
    icon: '🚀',
    title: "You're all set!",
    body: 'Save your analysis anytime using the Saved tab to reload it later or share a link with stakeholders. Now go add your first feedback and hit Run Analysis!',
    tab: 8,
    sidebarHint: 'Tools',
  },
];

interface Props {
  onDone: () => void;
  onHighlightTab: (tab: number | null) => void;
}

export default function AppTour({ onDone, onHighlightTab }: Props) {
  const { dispatch } = useApp();
  const [step, setStep] = useState(0);

  function goTo(newStep: number) {
    setStep(newStep);
    const tab = TOUR_STEPS[newStep].tab;
    onHighlightTab(tab);
    if (tab !== null) dispatch({ type: 'SET_TAB', tab });
  }

  function finish() {
    localStorage.setItem('prodai_tour_done', '1');
    onHighlightTab(null);
    onDone();
  }

  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;
  const isFirst = step === 0;
  const total = TOUR_STEPS.length - 1; // exclude welcome step

  return (
    <>
      {/* Overlay — covers the main content area only, sidebar stays fully visible */}
      <div
        style={{
          position: 'fixed', top: 0, left: 212, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.52)',
          backdropFilter: 'blur(2px)',
          zIndex: 900,
        }}
        onClick={finish}
      />

      {/* Tour card — centered in the content area */}
      <div style={{
        position: 'fixed',
        left: 'calc(212px + 50%)',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 910,
        width: 400,
        maxWidth: 'calc(100vw - 212px - 32px)',
        background: 'linear-gradient(150deg, #1e1755 0%, #12103a 100%)',
        border: '1px solid rgba(91,76,245,0.5)',
        borderRadius: 20,
        boxShadow: '0 32px 80px rgba(0,0,0,0.65), 0 0 0 1px rgba(91,76,245,0.15)',
        padding: '28px 28px 24px',
        fontFamily: 'var(--font-body)',
      }}>

        {/* Header row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <div style={{
            fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
            color: '#7C70F7', textTransform: 'uppercase',
            background: 'rgba(91,76,245,0.15)',
            border: '1px solid rgba(91,76,245,0.3)',
            padding: '3px 10px', borderRadius: 99,
          }}>
            {isFirst ? 'Quick Tour' : `Step ${step} of ${total}`}
          </div>
          <button
            onClick={finish}
            style={{
              background: 'none', border: 'none',
              color: 'rgba(255,255,255,0.35)', fontSize: 22,
              cursor: 'pointer', lineHeight: 1, padding: '0 2px',
              transition: 'color 0.15s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.7)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.35)'; }}
          >
            ×
          </button>
        </div>

        {/* Icon */}
        <div style={{ fontSize: 38, marginBottom: 14, lineHeight: 1 }}>{current.icon}</div>

        {/* Title */}
        <h2 style={{
          color: '#fff', fontSize: 21, fontWeight: 800,
          letterSpacing: '-0.3px', marginBottom: 10, lineHeight: 1.25,
        }}>
          {current.title}
        </h2>

        {/* Body */}
        <p style={{
          color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 1.7,
          marginBottom: current.sidebarHint ? 20 : 28,
        }}>
          {current.body}
        </p>

        {/* Sidebar hint */}
        {current.sidebarHint && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 10, padding: '9px 13px',
            marginBottom: 24,
            fontSize: 12.5, color: 'rgba(255,255,255,0.5)',
          }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#7C70F7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
            Find it in the{' '}
            <strong style={{ color: 'rgba(255,255,255,0.85)', fontWeight: 700 }}>
              {current.sidebarHint}
            </strong>{' '}
            section on the left
          </div>
        )}

        {/* Progress dots */}
        <div style={{ display: 'flex', gap: 5, marginBottom: 20, justifyContent: 'center' }}>
          {TOUR_STEPS.map((_, i) => (
            <div
              key={i}
              onClick={() => goTo(i)}
              style={{
                width: i === step ? 20 : 6, height: 6, borderRadius: 99,
                background: i === step
                  ? '#7C70F7'
                  : i < step
                  ? 'rgba(124,112,247,0.45)'
                  : 'rgba(255,255,255,0.15)',
                transition: 'all 0.25s',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: 10 }}>
          {!isFirst && (
            <button
              onClick={() => goTo(step - 1)}
              style={{
                flex: 1, padding: '11px 16px', borderRadius: 10,
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'inherit', transition: 'background 0.15s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.12)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.07)'; }}
            >
              ← Back
            </button>
          )}
          {isLast ? (
            <button
              onClick={finish}
              style={{
                flex: 1, padding: '11px 16px', borderRadius: 10,
                background: 'linear-gradient(135deg, #00E5A0, #00C98A)',
                border: 'none',
                color: '#0a2e1f', fontSize: 13, fontWeight: 700,
                cursor: 'pointer', fontFamily: 'inherit',
                boxShadow: '0 4px 14px rgba(0,229,160,0.35)',
              }}
            >
              Get started!
            </button>
          ) : (
            <button
              onClick={() => goTo(step + 1)}
              style={{
                flex: 1, padding: '11px 16px', borderRadius: 10,
                background: 'linear-gradient(135deg, #5B4CF5, #7C70F7)',
                border: 'none',
                color: '#fff', fontSize: 13, fontWeight: 700,
                cursor: 'pointer', fontFamily: 'inherit',
                boxShadow: '0 4px 14px rgba(91,76,245,0.4)',
              }}
            >
              Next →
            </button>
          )}
        </div>

        {isFirst && (
          <button
            onClick={finish}
            style={{
              display: 'block', width: '100%', marginTop: 10,
              background: 'none', border: 'none',
              color: 'rgba(255,255,255,0.28)', fontSize: 12,
              cursor: 'pointer', fontFamily: 'inherit',
              transition: 'color 0.15s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.55)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.28)'; }}
          >
            Skip tour
          </button>
        )}
      </div>
    </>
  );
}

'use client';

import { useApp } from '@/contexts/AppContext';
import { WorkflowStarter } from '@/components/WorkflowShell';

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
};

/* ── step config: maps to tab indices (shifted by 1 since Home is 0) ── */
const WORKFLOW_STEPS = [
  {
    num: 1,
    title: 'Add customer feedback',
    desc: 'Paste feedback from interviews, surveys, support tickets, and app reviews.',
    tab: 1,  // Input Data
    icon: Icons.Upload,
    color: '#5B4CF5',
    colorDim: 'rgba(91,76,245,0.08)',
    colorBorder: 'rgba(91,76,245,0.18)',
    checkKey: 'feedback' as const,
  },
  {
    num: 2,
    title: 'Import Jira tickets',
    desc: 'Add your backlog tickets — paste one-by-one or bulk import via CSV.',
    tab: 1,  // Input Data (Jira section)
    icon: Icons.Ticket,
    color: '#0891B2',
    colorDim: 'rgba(8,145,178,0.08)',
    colorBorder: 'rgba(8,145,178,0.18)',
    checkKey: 'jira' as const,
  },
  {
    num: 3,
    title: 'Run AI analysis',
    desc: 'Our AI identifies themes, pain points, and strategic priorities across your data.',
    tab: 2,  // Analysis
    icon: Icons.Pulse,
    color: '#7C3AED',
    colorDim: 'rgba(124,58,237,0.08)',
    colorBorder: 'rgba(124,58,237,0.18)',
    checkKey: 'analysis' as const,
  },
  {
    num: 4,
    title: 'Get outputs',
    desc: 'Roadmap, product spec, and engineering handoff — generated and ready to share.',
    tab: 5,  // Spec
    icon: Icons.Doc,
    color: '#059669',
    colorDim: 'rgba(5,150,105,0.08)',
    colorBorder: 'rgba(5,150,105,0.18)',
    checkKey: 'spec' as const,
  },
];

const QUICK_FEATURES = [
  {
    icon: Icons.Star,
    title: 'Recommendations',
    desc: 'AI-ranked feature priorities based on your data.',
    tab: 3,
    color: '#D97706',
    colorDim: 'rgba(217,119,6,0.08)',
  },
  {
    icon: Icons.Calendar,
    title: 'Roadmap',
    desc: 'Auto-generated quarterly roadmap from your top priorities.',
    tab: 4,
    color: '#7C3AED',
    colorDim: 'rgba(124,58,237,0.08)',
  },
  {
    icon: Icons.Doc,
    title: 'PRD Generator',
    desc: 'Paste any client requirement and get a full Product Requirements Document.',
    tab: 10,
    color: '#5B4CF5',
    colorDim: 'rgba(91,76,245,0.08)',
    badge: 'New',
  },
  {
    icon: Icons.Ticket,
    title: 'Dev Tickets',
    desc: 'Auto-generate Epics, Stories, and Tasks from a requirement or PRD.',
    tab: 11,
    color: '#059669',
    colorDim: 'rgba(5,150,105,0.08)',
    badge: 'New',
  },
  {
    icon: Icons.Chat,
    title: 'Ask AI',
    desc: 'Chat with your data — ask any product question.',
    tab: 7,
    color: '#0891B2',
    colorDim: 'rgba(8,145,178,0.08)',
  },
];

export default function TabHome() {
  const { state, dispatch } = useApp();

  const email = state.user?.email || '';
  const firstName = email.split('@')[0] || 'there';

  const hasFeedback  = state.feedbackItems.length > 0;
  const hasJira      = state.jiraTickets.length > 0;
  const hasAnalysis  = !!state.analysisResult;
  const hasSpec      = !!state.productSpec;
  const hasRecs      = state.recommendations.length > 0;
  const hasRoadmap   = state.roadmap.length > 0;
  const hasAnyData   = hasFeedback || hasJira;

  const completedSteps = [hasFeedback, hasJira, hasAnalysis, hasSpec].filter(Boolean).length;
  const progressPct = (completedSteps / 4) * 100;

  const checkMap = {
    feedback: hasFeedback,
    jira: hasJira,
    analysis: hasAnalysis,
    spec: hasSpec,
  };

  function go(tab: number) {
    dispatch({ type: 'SET_TAB', tab });
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="animate-fade-up">

      {/* ── Workflow starter ── */}
      <WorkflowStarter />

      {/* ── Hero header ── */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{
              fontSize: 26, fontWeight: 700, letterSpacing: '-0.03em',
              color: 'var(--text-primary)', marginBottom: 6,
            }}>
              {greeting}, {firstName} 👋
            </h1>
            <p style={{ fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {hasAnyData
                ? `You have ${state.feedbackItems.length} feedback items and ${state.jiraTickets.length} Jira tickets loaded.`
                : 'Start by adding customer feedback and Jira tickets, then let AI do the heavy lifting.'}
            </p>
          </div>

          {hasAnyData && !hasAnalysis && (
            <button
              className="btn-primary"
              onClick={() => go(2)}
              style={{ gap: 8, padding: '10px 20px', fontSize: 14 }}
            >
              <Icons.Sparkle />
              Run Analysis
              <Icons.ArrowRight />
            </button>
          )}
          {hasAnalysis && (
            <button
              className="btn-secondary"
              onClick={() => go(3)}
              style={{ gap: 8, padding: '10px 20px', fontSize: 14 }}
            >
              View Recommendations
              <Icons.ArrowRight />
            </button>
          )}
        </div>

        {/* Progress bar — only when in progress */}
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
            <div style={{
              height: 5, background: 'var(--bg-elevated)',
              borderRadius: 100, overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: `${progressPct}%`,
                background: 'linear-gradient(90deg, var(--accent) 0%, #8B5CF6 100%)',
                borderRadius: 100,
                transition: 'width 0.5s ease',
              }} />
            </div>
          </div>
        )}
      </div>

      {/* ── Workflow steps ── */}
      <div style={{ marginBottom: 36 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 14 }}>
          How it works
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {WORKFLOW_STEPS.map((step, i) => {
            const done = checkMap[step.checkKey];
            const isNext = !done && WORKFLOW_STEPS.slice(0, i).every(s => checkMap[s.checkKey]);

            return (
              <button
                key={step.num}
                onClick={() => go(step.tab)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  padding: '18px 16px',
                  background: done
                    ? 'rgba(5,150,105,0.04)'
                    : isNext
                    ? 'var(--bg-surface)'
                    : 'var(--bg-surface)',
                  border: `1px solid ${done
                    ? 'rgba(5,150,105,0.2)'
                    : isNext
                    ? step.colorBorder
                    : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-xl)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.18s ease',
                  boxShadow: isNext ? `0 4px 16px ${step.colorDim}` : 'var(--shadow-sm)',
                  position: 'relative',
                  overflow: 'hidden',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow = `var(--shadow-md)`;
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.transform = '';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow = isNext ? `0 4px 16px ${step.colorDim}` : 'var(--shadow-sm)';
                }}
              >
                {/* Top row: icon + check */}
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
                    <div style={{
                      width: 22, height: 22, borderRadius: '50%',
                      background: 'var(--green)', display: 'flex',
                      alignItems: 'center', justifyContent: 'center',
                      color: '#fff',
                    }}>
                      <Icons.Check />
                    </div>
                  ) : (
                    <div style={{
                      width: 22, height: 22, borderRadius: '50%',
                      background: isNext ? step.color : 'var(--bg-elevated)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: isNext ? '#fff' : 'var(--text-muted)',
                      fontSize: 11, fontWeight: 700,
                    }}>
                      {step.num}
                    </div>
                  )}
                </div>

                {/* Text */}
                <div>
                  <div style={{
                    fontSize: 13, fontWeight: 600, color: 'var(--text-primary)',
                    marginBottom: 4, lineHeight: 1.3,
                  }}>
                    {step.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    {step.desc}
                  </div>
                </div>

                {/* CTA arrow */}
                <div style={{
                  fontSize: 11.5, fontWeight: 600,
                  color: done ? 'var(--green)' : step.color,
                  display: 'flex', alignItems: 'center', gap: 4,
                }}>
                  {done ? 'Done ✓' : isNext ? 'Start →' : 'Go →'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Stats strip (if data exists) ── */}
      {hasAnyData && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12,
          marginBottom: 36,
        }} className="animate-fade-in">
          <StatCard label="Feedback items"    value={state.feedbackItems.length}   color="#5B4CF5" sub="customer insights" />
          <StatCard label="Jira tickets"      value={state.jiraTickets.length}     color="#0891B2" sub="backlog items" />
          <StatCard label="Recommendations"   value={state.recommendations.length} color="#7C3AED" sub={hasRecs ? 'AI-prioritised' : 'run analysis first'} />
          <StatCard label="Roadmap items"     value={state.roadmap.length}         color="#059669" sub={hasRoadmap ? 'quarters planned' : 'not generated yet'} />
        </div>
      )}

      {/* ── Output status (if analysis done) ── */}
      {hasAnalysis && (
        <div style={{ marginBottom: 36 }} className="animate-fade-in">
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 14 }}>
            Your outputs
          </div>
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-xl)',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-sm)',
          }}>
            {[
              { label: 'Analysis summary',    done: hasAnalysis,  tab: 2,  desc: 'Key themes, pain points, sentiment' },
              { label: 'Recommendations',     done: hasRecs,      tab: 3,  desc: 'Ranked features with AI reasoning' },
              { label: 'Roadmap',             done: hasRoadmap,   tab: 4,  desc: 'Quarterly plan from priorities' },
              { label: 'Product Spec',        done: hasSpec,      tab: 5,  desc: 'Full PRD ready to share' },
              { label: 'Engineering Handoff', done: !!state.handoffPrompt, tab: 6, desc: 'Technical spec for dev team' },
            ].map((item, i, arr) => (
              <button
                key={item.label}
                onClick={() => go(item.tab)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, width: '100%',
                  padding: '14px 20px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: i < arr.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  cursor: 'pointer',
                  transition: 'background 0.13s',
                  textAlign: 'left',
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
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 1 }}>
                    {item.label}
                  </div>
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

      {/* ── Feature discovery ── */}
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
                  background: f.colorDim, display: 'flex',
                  alignItems: 'center', justifyContent: 'center',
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
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                {f.title}
              </div>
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

/* ── Stat card ── */
function StatCard({ label, value, color, sub }: { label: string; value: number; color: string; sub: string }) {
  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-lg)',
      padding: '16px 18px',
      boxShadow: 'var(--shadow-xs)',
    }}>
      <div style={{
        fontSize: 28, fontWeight: 700, color,
        letterSpacing: '-0.04em', lineHeight: 1, marginBottom: 4,
        fontFamily: 'var(--font-display)',
      }}>
        {value}
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{sub}</div>
    </div>
  );
}

'use client';

import { useEffect, useState, Suspense, Component, ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { jiraApi } from '@/lib/api';
import { WorkflowShell } from '@/components/WorkflowShell';
import Sidebar from '@/components/Sidebar';
import TabHome from '@/components/tabs/TabHome';
import TabInput from '@/components/tabs/TabInput';
import TabAnalysis from '@/components/tabs/TabAnalysis';
import TabRecommendations from '@/components/tabs/TabRecommendations';
import TabRoadmap from '@/components/tabs/TabRoadmap';
import TabSpec from '@/components/tabs/TabSpec';
import TabHandoff from '@/components/tabs/TabHandoff';
import TabAsk from '@/components/tabs/TabAsk';
import TabSaved from '@/components/tabs/TabSaved';
import TabShare from '@/components/tabs/TabShare';
import TabPRD from '@/components/tabs/TabPRD';
import TabDevTickets from '@/components/tabs/TabDevTickets';
import TabProfile from '@/components/tabs/TabProfile';
import TabOutcome from '@/components/tabs/TabOutcome';
import TabStrategicDevTickets from '@/components/tabs/TabStrategicDevTickets';
import AppTour from '@/components/AppTour';
import WorkflowStepper from '@/components/WorkflowStepper';

/* index 0 = Home, 1 = Input, 2 = Analysis … 10 = PRD, 11 = Dev Tickets (Generate), 14 = Strategic Dev Tickets */
const TABS = [
  TabHome,                  // 0
  TabInput,                 // 1
  TabAnalysis,              // 2
  TabRecommendations,       // 3
  TabRoadmap,               // 4
  TabSpec,                  // 5
  TabHandoff,               // 6
  TabAsk,                   // 7
  TabSaved,                 // 8
  TabShare,                 // 9
  TabPRD,                   // 10
  TabDevTickets,            // 11
  TabProfile,               // 12
  TabOutcome,               // 13
  TabStrategicDevTickets,   // 14
];

const TAB_META = [
  { label: 'Home',            section: null },
  { label: 'Input Data',      section: 'Workspace' },
  { label: 'Analysis',        section: 'Workspace' },
  { label: 'Recommendations', section: 'Workspace' },
  { label: 'Roadmap',         section: 'Workspace' },
  { label: 'Spec',            section: 'Outputs' },
  { label: 'Handoff',         section: 'Outputs' },
  { label: 'Ask AI',          section: 'Tools' },
  { label: 'Saved',           section: 'Tools' },
  { label: 'Share Links',     section: 'Tools' },
  { label: 'PRD Generator',   section: 'Generate' },
  { label: 'Dev Tickets',     section: 'Generate' },
  { label: 'Account',         section: null },
  { label: 'Outcomes',        section: 'Tools' },
  { label: 'Dev Tickets',     section: 'Outputs' },
];

const SECTION_FIRST_TAB: Record<string, number> = {
  'Workspace': 1,
  'Outputs':   5,
  'Tools':     7,
  'Generate':  10,
};

// Catches render errors inside any tab so a single broken tab can't
// crash the whole page. key=activeTab resets the boundary on tab switch.
class TabErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '48px 24px', textAlign: 'center',
          background: 'var(--bg-surface)', borderRadius: 12,
          border: '1px solid rgba(220,38,38,0.2)',
        }}>
          <div style={{ fontSize: 32, marginBottom: 14 }}>⚠</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
            This tab ran into a problem
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20, maxWidth: 380, margin: '0 auto 20px' }}>
            {this.state.error || 'An unexpected error occurred. Try refreshing the page.'}
          </div>
          <button
            onClick={() => this.setState({ hasError: false, error: '' })}
            style={{
              padding: '8px 20px', borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: 'var(--accent)', color: '#fff', border: 'none', cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Chip({ label, color, bg, border, onClick }: {
  label: string; color: string; bg: string; border: string;
  onClick?: () => void;
}) {
  return (
    <span
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '3px 10px 3px 8px', borderRadius: 6,
        fontSize: 11.5, fontWeight: 600,
        color, background: bg, border: `1px solid ${border}`,
        letterSpacing: '-0.01em',
        cursor: onClick ? 'pointer' : 'default',
        transition: onClick ? 'opacity 0.12s' : 'none',
        userSelect: 'none',
      }}
      onMouseEnter={e => { if (onClick) (e.currentTarget as HTMLSpanElement).style.opacity = '0.8'; }}
      onMouseLeave={e => { if (onClick) (e.currentTarget as HTMLSpanElement).style.opacity = '1'; }}
    >
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: color, flexShrink: 0 }} />
      {label}
    </span>
  );
}

function DashboardInner() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [tourHighlightTab, setTourHighlightTab] = useState<number | null>(null);

  useEffect(() => { setMounted(true); }, []);

  // Show tour for first-time users who haven't seen it yet
  useEffect(() => {
    if (mounted && state.token && !localStorage.getItem('prodai_tour_done')) {
      setShowTour(true);
    }
  }, [mounted, state.token]);

  useEffect(() => {
    if (mounted && !state.token) router.replace('/login');
  }, [state.token, router, mounted]);

  // Fetch Jira status on every load so the Jira push buttons show correctly
  // even after a page refresh (jiraConnected lives in memory, not localStorage).
  useEffect(() => {
    if (!state.token) return;
    jiraApi.status()
      .then(data => {
        dispatch({ type: 'SET_JIRA_STATUS', connected: data.connected, baseUrl: data.baseUrl, projectKey: data.preferredProjectKey ?? undefined });
      })
      .catch(() => {}); // silently ignore — Jira not configured is normal
  }, [state.token]);

  useEffect(() => {
    if (searchParams.get('onboarding') !== '1') return;
    const raw = localStorage.getItem('prodai_onboarding_feedback');
    if (raw) {
      try {
        const texts: string[] = JSON.parse(raw);
        const items = texts.map(text => ({ text, source: 'Sample', customer: '', timestamp: new Date().toISOString() }));
        dispatch({ type: 'SET_FEEDBACK', items });
        dispatch({ type: 'SET_TAB', tab: 0 });
        localStorage.removeItem('prodai_onboarding_feedback');
      } catch {}
    }
    setToast({ msg: '👋 Sample feedback loaded — hit Run Analysis to see ProdAI in action!', type: 'success' });
    router.replace('/dashboard');
  }, []);

  useEffect(() => {
    const jiraParam = searchParams.get('jira');
    if (!jiraParam) return;

    if (jiraParam === 'connected') {
      jiraApi.status()
        .then(data => {
          dispatch({ type: 'SET_JIRA_STATUS', connected: data.connected, baseUrl: data.baseUrl, projectKey: data.preferredProjectKey ?? undefined });
          setToast({ msg: `Jira connected${data.baseUrl ? ` · ${data.baseUrl}` : ''}`, type: 'success' });
        })
        .catch(() => setToast({ msg: 'Jira connected but failed to load status', type: 'success' }));
    } else if (jiraParam === 'error') {
      const reason = searchParams.get('reason') || 'unknown';
      const JIRA_ERRORS: Record<string, string> = {
        token_exchange_failed:  'Token exchange failed — verify Callback URL in Atlassian developer console matches your backend URL.',
        invalid_grant:          'Authorization code expired or already used — try connecting again.',
        invalid_client:         'Invalid Atlassian Client ID or Secret — check your ATLASSIAN_CLIENT_ID / ATLASSIAN_CLIENT_SECRET.',
        redirect_uri_mismatch:  'Redirect URI mismatch — the Callback URL in your Atlassian app must exactly match ATLASSIAN_REDIRECT_URI.',
        access_denied:          'Access denied — you cancelled the Jira authorization.',
        invalid_state:          'Session expired — please try connecting again.',
        missing_code:           'No auth code received from Atlassian — try again.',
        no_jira_sites:          'No Jira sites found on your Atlassian account.',
        resources_failed:       'Could not fetch your Jira sites — check Atlassian API access.',
        server_error:           'Server error during Jira connection — check backend logs.',
      };
      const msg = JIRA_ERRORS[reason] ?? `Jira connection failed: ${reason}`;
      setToast({ msg, type: 'error' });
    }

    router.replace('/dashboard');
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.type === 'error' ? 9000 : 4500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!mounted || !state.token) return null;

  const ActiveTab = TABS[state.activeTab] ?? TabHome;
  const meta = TAB_META[state.activeTab] ?? TAB_META[0];

  function goToSection() {
    if (!meta.section) return;
    dispatch({ type: 'SET_TAB', tab: SECTION_FIRST_TAB[meta.section] ?? 0 });
  }

  return (
    <>
      {/* Jira OAuth toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 16, right: 16, zIndex: 9999,
          padding: '11px 18px', borderRadius: 10, fontSize: 13, fontWeight: 600,
          background: toast.type === 'success' ? 'rgba(5,150,105,0.95)' : 'rgba(220,38,38,0.95)',
          color: '#fff', boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
          display: 'flex', alignItems: 'center', gap: 8,
          backdropFilter: 'blur(8px)',
        }}>
          {toast.type === 'success' ? '✓' : '⚠'} {toast.msg}
        </div>
      )}

      {/* Mobile — app is desktop-only */}
      <div className="mobile-banner">
        <div className="mobile-banner-inner">
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: 'linear-gradient(135deg,#7C70F7,#5B4CF5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 4px 16px rgba(91,76,245,0.35)',
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
              <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75"/>
              <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5"/>
            </svg>
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, letterSpacing: '-0.025em' }}>
            ProdAI is desktop-only
          </h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Open ProdAI on a desktop or laptop browser for the full experience.
          </p>
        </div>
      </div>

      {showTour && (
        <AppTour
          onDone={() => setShowTour(false)}
          onHighlightTab={(tab) => setTourHighlightTab(tab)}
        />
      )}

      <div className="desktop-only" style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-base)' }}>
        <Sidebar highlightTab={tourHighlightTab} />

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          {/* ── TopBar ── */}
          <div style={{
            height: 44,
            padding: '0 24px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            flexShrink: 0,
            backdropFilter: 'blur(8px)',
          }}>
            {/* Breadcrumb */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {meta.section ? (
                <>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={goToSection}
                    onKeyDown={e => e.key === 'Enter' && goToSection()}
                    style={{
                      fontSize: 13, color: 'var(--text-muted)', fontWeight: 400,
                      cursor: 'pointer', userSelect: 'none',
                      transition: 'color 0.12s, text-decoration 0.12s',
                    }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLElement).style.color = 'var(--accent)';
                      (e.currentTarget as HTMLElement).style.textDecoration = 'underline';
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                      (e.currentTarget as HTMLElement).style.textDecoration = 'none';
                    }}
                  >
                    {meta.section}
                  </span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2.5" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6"/>
                  </svg>
                </>
              ) : null}
              <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
                {meta.label}
              </span>
            </div>

            {/* Right: status chips */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {state.feedbackItems.length > 0 && (
                <Chip
                  label={`${state.feedbackItems.length} feedback`}
                  color="var(--accent)" bg="var(--accent-dim)" border="var(--accent-border)"
                  onClick={() => {
                    dispatch({ type: 'SET_TAB', tab: 0 });
                    dispatch({ type: 'SET_FOCUS_TARGET', target: 'feedback' });
                  }}
                />
              )}
              {state.jiraTickets.length > 0 && (
                <Chip
                  label={`${state.jiraTickets.length} tickets`}
                  color="var(--cyan)" bg="var(--cyan-dim)" border="rgba(8,145,178,0.2)"
                  onClick={() => {
                    dispatch({ type: 'SET_TAB', tab: 0 });
                    dispatch({ type: 'SET_FOCUS_TARGET', target: 'jira' });
                  }}
                />
              )}
              {!!state.analysisResult && (
                <Chip
                  label="Analysis ready"
                  color="var(--green)" bg="var(--green-dim)" border="rgba(5,150,105,0.2)"
                  onClick={() => dispatch({ type: 'SET_TAB', tab: 2 })}
                />
              )}
              {!!state.prd && (
                <Chip label="PRD ready" color="var(--purple)" bg="var(--purple-dim)" border="rgba(124,58,237,0.2)" />
              )}
              {state.devTickets.length > 0 && (
                <Chip label={`${state.devTickets.length} dev tickets`} color="var(--amber)" bg="var(--amber-dim)" border="rgba(217,119,6,0.2)" />
              )}
            </div>
          </div>

          <main style={{ flex: 1, overflowY: 'auto', background: 'var(--bg-base)' }}>
            <div style={{ maxWidth: 960, margin: '0 auto', padding: '36px 40px' }}>
              {/* Stepper: visible on Home/Analysis/Recommendations when session has data */}
              {[0, 2, 3].includes(state.activeTab) && (
                <WorkflowStepper />
              )}
              <WorkflowShell>
                <TabErrorBoundary key={state.activeTab}>
                  <div className="tab-content-enter">
                    <ActiveTab />
                  </div>
                </TabErrorBoundary>
              </WorkflowShell>
            </div>
          </main>
        </div>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense>
      <DashboardInner />
    </Suspense>
  );
}

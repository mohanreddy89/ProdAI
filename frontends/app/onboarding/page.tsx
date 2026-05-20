'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';

const SAMPLE_FEEDBACK = [
  "The mobile app crashes every time I try to export data. This has been broken for weeks and I can't get my reports out.",
  "Would love a Slack integration so I get notified without having to check the app constantly.",
  "The onboarding was really confusing — took me over an hour to figure out the basics. Needs a guided tour.",
  "CSV export doesn't work with our BI tool. We need more format options like Excel or JSON.",
  "Dashboard is great but I can't find where to manage team permissions. Navigation needs work.",
  "Please add dark mode. Staring at a white screen all day is exhausting.",
  "The AI suggestions are really accurate — saved me hours this week on roadmap planning.",
  "Search is too slow when we have large datasets. Filtering also needs improvement.",
];

const STEPS = [
  {
    icon: '👋',
    title: 'Welcome to ProdAI',
    subtitle: 'Your AI product workspace is ready. Here\'s what you can do.',
    cta: 'Show me how →',
  },
  {
    icon: '📋',
    title: 'Paste in customer feedback',
    subtitle: 'We\'ve loaded sample feedback below. Hit "Run Analysis" to see ProdAI in action.',
    cta: 'Run my first analysis →',
  },
];

export default function OnboardingPage() {
  const { state } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => { setHydrated(true); }, []);

  useEffect(() => {
    if (!hydrated) return; // wait for AppContext to restore token from localStorage
    if (!state.token) {
      router.replace('/login');
    }
  }, [hydrated, state.token, router]);

  function loadSampleAndGo() {
    localStorage.setItem('prodai_onboarding_feedback', JSON.stringify(SAMPLE_FEEDBACK));
    localStorage.setItem('prodai_onboarding_done', '1');
    router.replace('/dashboard?onboarding=1');
  }

  function skip() {
    localStorage.setItem('prodai_onboarding_done', '1');
    router.replace('/dashboard');
  }

  const features = [
    { icon: '🔍', title: 'AI Analysis', desc: 'Paste feedback → get RICE-scored recommendations in seconds' },
    { icon: '🗺️', title: 'Smart Roadmap', desc: 'Turn insights into a Now / Next / Later plan automatically' },
    { icon: '📄', title: 'Write PRDs', desc: 'One-click spec generation from your analysis results' },
    { icon: '🎫', title: 'Jira Tickets', desc: 'Push dev-ready tickets straight from your analysis' },
  ];

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0f0c29 0%, #1a1040 50%, #0d1b2a 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 16px',
      fontFamily: 'var(--font-body)',
    }}>
      <div style={{ width: '100%', maxWidth: 680 }}>

        {/* Skip */}
        <div style={{ textAlign: 'right', marginBottom: 16 }}>
          <button onClick={skip} style={{
            background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)',
            fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
          }}>
            Skip for now →
          </button>
        </div>

        {/* Card */}
        <div style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 24,
          padding: '48px 40px',
          backdropFilter: 'blur(20px)',
        }}>

          {step === 0 && (
            <div style={{ animation: 'fadeUp 0.4s ease' }}>
              {/* Logo */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 12,
                  background: 'linear-gradient(135deg,#5B4CF5,#818CF8)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
                    <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75"/>
                    <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5"/>
                  </svg>
                </div>
                <span style={{ color: '#fff', fontWeight: 800, fontSize: 18, letterSpacing: '-0.3px' }}>ProdAI</span>
              </div>

              <div style={{ marginBottom: 36 }}>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: 'rgba(91,76,245,0.2)', border: '1px solid rgba(91,76,245,0.4)',
                  borderRadius: 999, padding: '4px 14px', marginBottom: 16,
                  fontSize: 12, fontWeight: 700, color: '#818CF8', letterSpacing: '0.06em', textTransform: 'uppercase',
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#818CF8', display: 'inline-block' }}/>
                  Workspace ready
                </div>
                <h1 style={{ color: '#fff', fontSize: 32, fontWeight: 800, letterSpacing: '-0.5px', marginBottom: 10, lineHeight: 1.2 }}>
                  You&apos;re in. Let&apos;s build something great.
                </h1>
                <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 15, lineHeight: 1.6 }}>
                  ProdAI turns messy customer feedback into prioritised roadmaps, polished PRDs, and dev-ready Jira tickets — in minutes.
                </p>
              </div>

              {/* Feature grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 36 }}>
                {features.map(f => (
                  <div key={f.title} style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: 14, padding: '16px 18px',
                  }}>
                    <div style={{ fontSize: 22, marginBottom: 8 }}>{f.icon}</div>
                    <div style={{ color: '#fff', fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>{f.title}</div>
                    <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, lineHeight: 1.5 }}>{f.desc}</div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => setStep(1)}
                style={{
                  width: '100%', padding: '15px 28px',
                  background: 'linear-gradient(135deg,#5B4CF5,#7C70F7)',
                  color: '#fff', border: 'none', borderRadius: 12,
                  fontSize: 15, fontWeight: 700, cursor: 'pointer',
                  fontFamily: 'inherit', letterSpacing: '-0.2px',
                  boxShadow: '0 4px 20px rgba(91,76,245,0.4)',
                  transition: 'transform 0.15s, box-shadow 0.15s',
                }}
                onMouseEnter={e => { (e.target as HTMLButtonElement).style.transform = 'translateY(-1px)'; }}
                onMouseLeave={e => { (e.target as HTMLButtonElement).style.transform = 'translateY(0)'; }}
              >
                Show me how it works →
              </button>
            </div>
          )}

          {step === 1 && (
            <div style={{ animation: 'fadeUp 0.4s ease' }}>
              <button onClick={() => setStep(0)} style={{
                background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)',
                fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', marginBottom: 24, padding: 0,
              }}>
                ← Back
              </button>

              <h2 style={{ color: '#fff', fontSize: 24, fontWeight: 800, letterSpacing: '-0.4px', marginBottom: 8 }}>
                Run your first analysis
              </h2>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
                We&apos;ve loaded 8 real customer feedback examples. Click below to open your workspace with this data pre-loaded — then hit <strong style={{ color: 'rgba(255,255,255,0.8)' }}>Run Analysis</strong>.
              </p>

              {/* Sample feedback preview */}
              <div style={{
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 12, padding: 16, marginBottom: 24,
                maxHeight: 220, overflowY: 'auto',
              }}>
                {SAMPLE_FEEDBACK.map((f, i) => (
                  <div key={i} style={{
                    display: 'flex', gap: 10, padding: '8px 0',
                    borderBottom: i < SAMPLE_FEEDBACK.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                  }}>
                    <span style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11, minWidth: 18, paddingTop: 2 }}>{i + 1}.</span>
                    <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12.5, lineHeight: 1.5 }}>{f}</span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(SAMPLE_FEEDBACK.join('\n'));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  style={{
                    padding: '13px 18px',
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: copied ? '#6EE7B7' : 'rgba(255,255,255,0.7)',
                    borderRadius: 10, fontSize: 13, fontWeight: 600,
                    cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
                    transition: 'all 0.15s',
                  }}
                >
                  {copied ? '✓ Copied' : '📋 Copy feedback'}
                </button>
                <button
                  onClick={loadSampleAndGo}
                  style={{
                    flex: 1, padding: '13px 24px',
                    background: 'linear-gradient(135deg,#5B4CF5,#7C70F7)',
                    color: '#fff', border: 'none', borderRadius: 10,
                    fontSize: 14, fontWeight: 700, cursor: 'pointer',
                    fontFamily: 'inherit', letterSpacing: '-0.2px',
                    boxShadow: '0 4px 16px rgba(91,76,245,0.35)',
                  }}
                >
                  Open workspace with sample data →
                </button>
              </div>

              <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 12, textAlign: 'center', marginTop: 14 }}>
                You can delete or replace this data anytime
              </p>
            </div>
          )}
        </div>

        {/* Progress dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
          {[0, 1].map(i => (
            <div key={i} style={{
              width: i === step ? 20 : 6, height: 6, borderRadius: 999,
              background: i === step ? '#5B4CF5' : 'rgba(255,255,255,0.2)',
              transition: 'all 0.3s ease',
            }} />
          ))}
        </div>
      </div>

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

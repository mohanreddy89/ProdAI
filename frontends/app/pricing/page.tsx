'use client';

import Link from 'next/link';

const FREE_FEATURES = [
  '10 feedback items per analysis',
  '5 AI queries per day',
  '1 saved analysis',
  'RICE-scored recommendations',
  'Basic roadmap (Now/Next/Later)',
  'PRD generation',
  '5 dev tickets preview',
];

const PRO_FEATURES = [
  'Unlimited feedback items',
  'Unlimited AI analyses',
  'Unlimited saved analyses',
  'Unlimited Ask AI (500/mo soft cap)',
  'Push tickets directly to Jira',
  'Full AI-inferred KPIs in PRD',
  'Roadmap export & sharing',
  'Dev handoff documents',
  'Outcome & KPI tracking',
  'Shareable analysis links',
  'Priority support',
];

function Check({ color = '#059669' }: { color?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function Cross() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0, marginTop: 1 }}>
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export default function PricingPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#0d0b1f', fontFamily: 'system-ui, -apple-system, sans-serif', color: '#fff' }}>

      {/* Nav */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '18px 40px', borderBottom: '1px solid rgba(255,255,255,0.07)',
        position: 'sticky', top: 0, background: 'rgba(13,11,31,0.92)', backdropFilter: 'blur(12px)', zIndex: 50,
      }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9, background: 'linear-gradient(135deg,#5B4CF5,#7C70F7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <polygon points="12 2 22 7 12 12 2 7" fill="white" />
              <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75" />
              <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5" />
            </svg>
          </div>
          <span style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>ProdAI</span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <Link href="/privacy" style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', textDecoration: 'none' }}>Privacy</Link>
          <Link href="/terms"   style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', textDecoration: 'none' }}>Terms</Link>
          <Link href="/dashboard" style={{
            fontSize: 13, fontWeight: 600, color: '#fff', textDecoration: 'none',
            background: '#5B4CF5', padding: '8px 18px', borderRadius: 8,
          }}>
            Get started →
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <div style={{ textAlign: 'center', padding: '72px 24px 56px' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: 'rgba(91,76,245,0.15)', border: '1px solid rgba(91,76,245,0.3)',
          borderRadius: 99, padding: '4px 14px', marginBottom: 20,
          fontSize: 11, fontWeight: 700, color: '#818CF8', letterSpacing: '0.1em', textTransform: 'uppercase',
        }}>
          Simple, transparent pricing
        </div>
        <h1 style={{ fontSize: 'clamp(32px,5vw,52px)', fontWeight: 800, letterSpacing: '-1px', lineHeight: 1.1, marginBottom: 16 }}>
          Start free. Upgrade when<br />you're ready.
        </h1>
        <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.5)', maxWidth: 480, margin: '0 auto', lineHeight: 1.7 }}>
          ProdAI is free to use. Upgrade to Pro for unlimited analyses, Jira integration, roadmap sharing, and more.
        </p>
      </div>

      {/* Plans */}
      <div style={{
        display: 'flex', gap: 20, justifyContent: 'center', flexWrap: 'wrap',
        padding: '0 24px 80px', maxWidth: 860, margin: '0 auto',
      }}>

        {/* Free */}
        <div style={{
          flex: '1 1 340px', maxWidth: 400,
          background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 20, padding: '32px 28px',
        }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.5)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Starter</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 8 }}>
              <span style={{ fontSize: 40, fontWeight: 800, color: '#fff', letterSpacing: '-1px' }}>Free</span>
            </div>
            <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
              Perfect for trying ProdAI. No credit card required.
            </p>
          </div>

          <Link href="/signup" style={{
            display: 'block', textAlign: 'center', padding: '13px 24px', borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.15)', color: '#fff', textDecoration: 'none',
            fontSize: 14, fontWeight: 600, marginBottom: 28,
            background: 'rgba(255,255,255,0.06)',
          }}>
            Get started free
          </Link>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {FREE_FEATURES.map(f => (
              <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13.5, color: 'rgba(255,255,255,0.65)' }}>
                <Check color="#9ca3af" />
                {f}
              </div>
            ))}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13.5, color: 'rgba(255,255,255,0.3)' }}>
              <Cross />No Jira push
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13.5, color: 'rgba(255,255,255,0.3)' }}>
              <Cross />No share links
            </div>
          </div>
        </div>

        {/* Pro */}
        <div style={{
          flex: '1 1 340px', maxWidth: 400,
          background: 'linear-gradient(150deg, #1e1755 0%, #12103a 100%)',
          border: '1px solid rgba(91,76,245,0.45)',
          borderRadius: 20, padding: '32px 28px',
          boxShadow: '0 24px 64px rgba(91,76,245,0.2)',
          position: 'relative', overflow: 'hidden',
        }}>
          {/* Top accent bar */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: 'linear-gradient(90deg,#5B4CF5,#7C70F7,#818CF8)' }} />

          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#818CF8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Pro</span>
              <span style={{
                fontSize: 10, fontWeight: 700, background: 'rgba(91,76,245,0.3)', color: '#818CF8',
                border: '1px solid rgba(91,76,245,0.4)', borderRadius: 99, padding: '2px 8px',
                textTransform: 'uppercase', letterSpacing: '0.06em',
              }}>Most popular</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 8 }}>
              <span style={{ fontSize: 40, fontWeight: 800, color: '#fff', letterSpacing: '-1px' }}>₹1,799</span>
              <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)' }}>/month</span>
            </div>
            <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
              For product teams who ship. Cancel anytime.
            </p>
          </div>

          <Link href="/dashboard" style={{
            display: 'block', textAlign: 'center', padding: '13px 24px', borderRadius: 10,
            background: 'linear-gradient(135deg,#5B4CF5,#7C70F7)', color: '#fff', textDecoration: 'none',
            fontSize: 14, fontWeight: 700, marginBottom: 28,
            boxShadow: '0 4px 16px rgba(91,76,245,0.4)',
          }}>
            Upgrade to Pro →
          </Link>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {PRO_FEATURES.map(f => (
              <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13.5, color: 'rgba(255,255,255,0.75)' }}>
                <Check color="#34d399" />
                {f}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* FAQ row */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '56px 24px', textAlign: 'center' }}>
        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8, letterSpacing: '-0.3px' }}>Questions?</h2>
        <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.45)', marginBottom: 20 }}>
          We're happy to help. Reach out and we'll get back to you quickly.
        </p>
        <a href="mailto:support@tryprodai.com" style={{ fontSize: 14, color: '#818CF8', textDecoration: 'none', fontWeight: 600 }}>
          support@tryprodai.com
        </a>
      </div>

      {/* Footer */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '24px 40px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>
        <span>© {new Date().getFullYear()} ProdAI. All rights reserved.</span>
        <div style={{ display: 'flex', gap: 20 }}>
          <Link href="/privacy" style={{ color: 'rgba(255,255,255,0.25)', textDecoration: 'none' }}>Privacy Policy</Link>
          <Link href="/terms"   style={{ color: 'rgba(255,255,255,0.25)', textDecoration: 'none' }}>Terms of Service</Link>
          <a href="mailto:support@tryprodai.com" style={{ color: 'rgba(255,255,255,0.25)', textDecoration: 'none' }}>Contact</a>
        </div>
      </div>
    </div>
  );
}

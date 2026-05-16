'use client';

const PRO_FEATURES = [
  { icon: '∞', label: 'Unlimited feedback & ticket input' },
  { icon: '🔍', label: 'Unlimited AI analyses per day' },
  { icon: '📊', label: 'Full AI-inferred KPIs in PRD' },
  { icon: '🎫', label: 'Push tickets directly to Jira' },
  { icon: '🗺️', label: 'Roadmap editing & sharing' },
  { icon: '🤝', label: 'Dev handoff documents' },
  { icon: '📈', label: 'Outcome & KPI tracking' },
  { icon: '🔗', label: 'Shareable analysis links' },
  { icon: '💬', label: 'Unlimited Ask AI (soft cap 500/mo)' },
  { icon: '💾', label: 'Unlimited saved analyses' },
];

interface Props {
  feature: string;
  onClose: () => void;
}

export default function UpgradeModal({ feature, onClose }: Props) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.62)',
        backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 24,
        fontFamily: 'var(--font-body)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%', maxWidth: 460,
          background: 'linear-gradient(150deg, #1e1755 0%, #12103a 100%)',
          border: '1px solid rgba(91,76,245,0.5)',
          borderRadius: 20,
          boxShadow: '0 32px 80px rgba(0,0,0,0.65)',
          overflow: 'hidden',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Purple gradient top bar */}
        <div style={{ height: 4, background: 'linear-gradient(90deg, #5B4CF5, #7C70F7, #818CF8)' }} />

        <div style={{ padding: '24px 28px 28px' }}>
          {/* Header row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
            <div>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: 'rgba(91,76,245,0.2)', border: '1px solid rgba(91,76,245,0.4)',
                borderRadius: 99, padding: '3px 12px', marginBottom: 10,
                fontSize: 11, fontWeight: 700, color: '#818CF8',
                letterSpacing: '0.07em', textTransform: 'uppercase',
              }}>
                Pro Plan
              </div>
              <h2 style={{ color: '#fff', fontSize: 19, fontWeight: 800, letterSpacing: '-0.3px', marginBottom: 6 }}>
                Unlock {feature}
              </h2>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13.5, lineHeight: 1.6 }}>
                Upgrade to Pro for unlimited access to every ProdAI feature.
              </p>
            </div>
            <button
              onClick={onClose}
              style={{
                background: 'none', border: 'none', color: 'rgba(255,255,255,0.35)',
                fontSize: 22, cursor: 'pointer', padding: '0 2px', lineHeight: 1, flexShrink: 0,
                transition: 'color 0.15s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.7)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.35)'; }}
            >×</button>
          </div>

          {/* Price */}
          <div style={{
            background: 'rgba(91,76,245,0.12)',
            border: '1px solid rgba(91,76,245,0.25)',
            borderRadius: 12, padding: '14px 18px', marginBottom: 20,
            display: 'flex', alignItems: 'baseline', gap: 8,
          }}>
            <span style={{ fontSize: 32, fontWeight: 800, color: '#fff', letterSpacing: '-1px', lineHeight: 1 }}>$29</span>
            <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.45)', fontWeight: 500 }}>/month · cancel anytime</span>
          </div>

          {/* Feature grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginBottom: 24 }}>
            {PRO_FEATURES.map(f => (
              <div key={f.label} style={{
                display: 'flex', alignItems: 'flex-start', gap: 7,
                fontSize: 12, color: 'rgba(255,255,255,0.62)', lineHeight: 1.4,
              }}>
                <span style={{ fontSize: 13, flexShrink: 0, marginTop: 1 }}>{f.icon}</span>
                {f.label}
              </div>
            ))}
          </div>

          {/* CTAs */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <a
              href="mailto:amukantisaimohan@gmail.com?subject=ProdAI%20Pro%20-%20Upgrade%20Request&body=Hi%2C%20I%27d%20like%20to%20upgrade%20to%20ProdAI%20Pro%20(%2429%2Fmonth).%0A%0AMy%20account%20email%3A%20"
              style={{
                display: 'block', textAlign: 'center',
                padding: '13px 24px', borderRadius: 12,
                background: 'linear-gradient(135deg, #5B4CF5, #7C70F7)',
                color: '#fff', fontSize: 14, fontWeight: 700,
                textDecoration: 'none', letterSpacing: '-0.1px',
                boxShadow: '0 4px 16px rgba(91,76,245,0.4)',
              }}
            >
              Upgrade to Pro — $29/month
            </a>
            <button
              onClick={onClose}
              style={{
                background: 'none', border: 'none',
                color: 'rgba(255,255,255,0.32)', fontSize: 12.5,
                cursor: 'pointer', fontFamily: 'inherit', padding: '4px 0',
              }}
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

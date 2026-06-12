'use client';

import { useState } from 'react';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';

interface Props {
  feature: string;
  children: React.ReactNode;
}

export default function PlanGate({ feature, children }: Props) {
  const { isPro } = usePlan();
  const [showModal, setShowModal] = useState(false);

  if (isPro) return <>{children}</>;

  return (
    <>
      {showModal && <UpgradeModal feature={feature} onClose={() => setShowModal(false)} />}

      <button
        onClick={() => setShowModal(true)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '11px 16px',
          background: 'var(--accent-dim)',
          border: '1px solid var(--accent-border)',
          borderRadius: 'var(--radius-md)',
          cursor: 'pointer',
          fontFamily: 'var(--font-body)',
          textAlign: 'left',
          transition: 'background 0.13s, border-color 0.13s',
        }}
        onMouseEnter={e => {
          (e.currentTarget as HTMLButtonElement).style.background = 'rgba(91,76,245,0.12)';
          (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--accent)';
        }}
        onMouseLeave={e => {
          (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent-dim)';
          (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--accent-border)';
        }}
      >
        {/* Lock icon */}
        <div style={{
          width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
          background: 'rgba(91,76,245,0.15)',
          border: '1px solid rgba(91,76,245,0.35)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>

        {/* Text */}
        <div style={{ flex: 1 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>
            {feature}
          </span>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginLeft: 8 }}>
            — available on Pro
          </span>
        </div>

        {/* CTA */}
        <span style={{
          fontSize: 12, fontWeight: 700, color: 'var(--accent)',
          background: 'rgba(91,76,245,0.12)',
          border: '1px solid rgba(91,76,245,0.3)',
          borderRadius: 99, padding: '3px 12px',
          whiteSpace: 'nowrap', flexShrink: 0,
        }}>
          Upgrade →
        </span>
      </button>
    </>
  );
}

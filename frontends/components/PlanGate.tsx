'use client';

import { useState } from 'react';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';

interface Props {
  feature: string;          // human-readable name shown in upgrade modal
  children: React.ReactNode;
}

/** Wraps any content. Free-plan users see a lock overlay; clicking it opens UpgradeModal. */
export default function PlanGate({ feature, children }: Props) {
  const { isPro } = usePlan();
  const [showModal, setShowModal] = useState(false);

  if (isPro) return <>{children}</>;

  return (
    <>
      {showModal && <UpgradeModal feature={feature} onClose={() => setShowModal(false)} />}

      <div style={{ position: 'relative', userSelect: 'none' }}>
        {/* Blurred content underneath */}
        <div style={{ filter: 'blur(3px)', pointerEvents: 'none', opacity: 0.45 }}>
          {children}
        </div>

        {/* Lock overlay */}
        <div
          onClick={() => setShowModal(true)}
          style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: 12, cursor: 'pointer',
            borderRadius: 12,
            background: 'rgba(10,8,30,0.55)',
            backdropFilter: 'blur(1px)',
            border: '1px solid rgba(91,76,245,0.25)',
            transition: 'background 0.15s',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(10,8,30,0.68)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(10,8,30,0.55)'; }}
        >
          <div style={{
            width: 44, height: 44, borderRadius: '50%',
            background: 'rgba(91,76,245,0.2)',
            border: '1px solid rgba(91,76,245,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C70F7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#fff', marginBottom: 4 }}>
              Pro feature
            </div>
            <div style={{
              fontSize: 12, color: 'rgba(255,255,255,0.55)',
              background: 'rgba(91,76,245,0.2)',
              border: '1px solid rgba(91,76,245,0.35)',
              borderRadius: 99, padding: '3px 12px',
              fontWeight: 600,
            }}>
              Upgrade to unlock →
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';

export default function UpgradeSuccessPage() {
  const router = useRouter();
  const { dispatch } = useApp();

  // Refresh the user object from localStorage so the plan badge updates immediately.
  // The webhook already updated the DB; on next login the fresh plan comes from /auth/me.
  // For the current session we optimistically set plan = 'pro'.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('cpm_user');
      if (raw) {
        const user = JSON.parse(raw);
        const updated = { ...user, plan: 'pro' };
        localStorage.setItem('cpm_user', JSON.stringify(updated));
        dispatch({ type: 'UPDATE_USER', user: updated });
      }
    } catch {}

    const timer = setTimeout(() => router.push('/dashboard'), 4000);
    return () => clearTimeout(timer);
  }, [dispatch, router]);

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)', fontFamily: 'var(--font-body)', padding: 24,
    }}>
      <div style={{
        width: '100%', maxWidth: 440, textAlign: 'center',
        background: 'linear-gradient(150deg, #1e1755 0%, #12103a 100%)',
        border: '1px solid rgba(91,76,245,0.4)',
        borderRadius: 20, padding: '48px 36px',
        boxShadow: '0 32px 80px rgba(0,0,0,0.5)',
      }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'rgba(5,150,105,0.15)', border: '1.5px solid rgba(5,150,105,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 20px',
        }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#00e5a0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>

        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: 'rgba(91,76,245,0.2)', border: '1px solid rgba(91,76,245,0.4)',
          borderRadius: 99, padding: '3px 14px', marginBottom: 16,
          fontSize: 11, fontWeight: 700, color: '#818CF8', letterSpacing: '0.07em', textTransform: 'uppercase',
        }}>
          Pro Plan Active
        </div>

        <h1 style={{ color: '#fff', fontSize: 24, fontWeight: 800, letterSpacing: '-0.5px', marginBottom: 10 }}>
          Welcome to Pro!
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, lineHeight: 1.7, marginBottom: 28 }}>
          Your payment was successful. All Pro features are now unlocked — unlimited analyses, Jira integration, share links, and more.
        </p>

        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)', marginBottom: 20 }}>
          Redirecting you to the dashboard in a moment…
        </div>

        <button
          onClick={() => router.push('/dashboard')}
          style={{
            width: '100%', padding: '12px 24px', borderRadius: 12, border: 'none',
            background: 'linear-gradient(135deg, #5B4CF5, #7C70F7)',
            color: '#fff', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'var(--font-body)',
            boxShadow: '0 4px 16px rgba(91,76,245,0.4)',
          }}
        >
          Go to Dashboard →
        </button>
      </div>
    </div>
  );
}

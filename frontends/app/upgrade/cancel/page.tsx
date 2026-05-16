'use client';

import { useRouter } from 'next/navigation';

export default function UpgradeCancelPage() {
  const router = useRouter();

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)', fontFamily: 'var(--font-body)', padding: 24,
    }}>
      <div style={{
        width: '100%', maxWidth: 420, textAlign: 'center',
        background: 'var(--bg-surface)', border: '1px solid var(--border-default)',
        borderRadius: 20, padding: '48px 36px',
      }}>
        <div style={{ fontSize: 40, marginBottom: 16 }}>👋</div>
        <h1 style={{ color: 'var(--text-primary)', fontSize: 22, fontWeight: 700, marginBottom: 10 }}>
          No worries
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.7, marginBottom: 28 }}>
          You can upgrade any time from inside the app. Your free account stays active with no changes.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          style={{
            width: '100%', padding: '12px 24px', borderRadius: 12, border: 'none',
            background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'var(--font-body)',
          }}
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}

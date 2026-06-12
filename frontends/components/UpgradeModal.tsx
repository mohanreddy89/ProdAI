'use client';

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { paymentsApi } from '@/lib/api';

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

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') { resolve(false); return; }
    if ((window as any).Razorpay)     { resolve(true);  return; }
    const script  = document.createElement('script');
    script.src    = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface Props {
  feature: string;
  onClose: () => void;
}

export default function UpgradeModal({ feature, onClose }: Props) {
  const { state, dispatch } = useApp();
  const [loading,  setLoading]  = useState(false);
  const [status,   setStatus]   = useState('');      // 'preparing' | 'verifying' | 'success' | ''
  const [error,    setError]    = useState('');

  async function handleUpgrade() {
    setLoading(true);
    setError('');
    setStatus('preparing');

    try {
      const { orderId, keyId } = await paymentsApi.createOrder();

      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error('Failed to load payment SDK. Check your internet connection and try again.');

      setLoading(false);

      const rzp = new (window as any).Razorpay({
        key:      keyId,
        order_id: orderId,
        amount:   179900,
        currency: 'INR',
        name:            'ProdAI',
        description:     'Pro Plan · ₹1,799/month',
        prefill:         { email: state.user?.email ?? '' },
        theme:           { color: '#5B4CF5' },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setStatus('');
          },
        },
        handler: function(response: {
          razorpay_payment_id: string;
          razorpay_order_id:   string;
          razorpay_signature:  string;
        }) {
          setLoading(true);
          setStatus('verifying');
          setError('');

          paymentsApi.verifyOrder(response)
            .then(() => {
              // Unlock gates immediately for this session
              try {
                const raw = localStorage.getItem('cpm_user');
                if (raw) {
                  const user    = JSON.parse(raw);
                  const updated = { ...user, plan: 'pro' };
                  localStorage.setItem('cpm_user', JSON.stringify(updated));
                  dispatch({ type: 'UPDATE_USER', user: updated });
                }
              } catch {}

              // Show inline success state, then close modal — user stays on current page
              setLoading(false);
              setStatus('success');
              setTimeout(() => onClose(), 2500);
            })
            .catch((e: any) => {
              setError(e.message || 'Payment received but verification failed. Please contact support@tryprodai.com');
              setLoading(false);
              setStatus('');
            });
        },
      });

      rzp.on('payment.failed', (response: any) => {
        setError(`Payment failed: ${response?.error?.description || 'Please try a different card.'}`);
        setLoading(false);
        setStatus('');
      });

      rzp.open();
    } catch (e: any) {
      setError(e.message || 'Failed to open checkout. Please try again.');
      setLoading(false);
      setStatus('');
    }
  }

  const btnLabel = status === 'verifying'
    ? 'Verifying payment…'
    : status === 'preparing'
    ? 'Opening checkout…'
    : 'Upgrade to Pro — ₹1,799/month';

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 24, fontFamily: 'var(--font-body)',
      }}
      onClick={status === 'success' ? undefined : onClose}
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
        <div style={{ height: 4, background: 'linear-gradient(90deg, #5B4CF5, #7C70F7, #818CF8)' }} />

        <div style={{ padding: '24px 28px 28px' }}>

          {/* ── Success state ── */}
          {status === 'success' ? (
            <div style={{ textAlign: 'center', padding: '16px 0 8px' }}>
              <div style={{
                width: 60, height: 60, borderRadius: '50%',
                background: 'rgba(5,150,105,0.15)', border: '1.5px solid rgba(5,150,105,0.4)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 18px',
              }}>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#00e5a0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: 'rgba(91,76,245,0.2)', border: '1px solid rgba(91,76,245,0.4)',
                borderRadius: 99, padding: '3px 14px', marginBottom: 14,
                fontSize: 11, fontWeight: 700, color: '#818CF8', letterSpacing: '0.07em', textTransform: 'uppercase',
              }}>
                Pro Plan Active
              </div>
              <h2 style={{ color: '#fff', fontSize: 20, fontWeight: 800, letterSpacing: '-0.3px', marginBottom: 8 }}>
                Welcome to Pro!
              </h2>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13.5, lineHeight: 1.7 }}>
                All Pro features are now unlocked. Returning you to where you left off…
              </p>
            </div>
          ) : (
            <>
              {/* Header */}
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
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.7)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.35)'; }}
                >×</button>
              </div>

              {/* Price */}
              <div style={{
                background: 'rgba(91,76,245,0.12)', border: '1px solid rgba(91,76,245,0.25)',
                borderRadius: 12, padding: '14px 18px', marginBottom: 20,
                display: 'flex', alignItems: 'baseline', gap: 8,
              }}>
                <span style={{ fontSize: 32, fontWeight: 800, color: '#fff', letterSpacing: '-1px', lineHeight: 1 }}>₹1,799</span>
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

              {error && (
                <div style={{
                  marginBottom: 12, padding: '9px 13px', borderRadius: 8,
                  background: 'rgba(255,71,87,0.1)', border: '1px solid rgba(255,71,87,0.3)',
                  fontSize: 12.5, color: '#ff6b7a',
                }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  onClick={handleUpgrade}
                  disabled={loading}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    padding: '13px 24px', borderRadius: 12, border: 'none',
                    background: loading ? 'rgba(91,76,245,0.5)' : 'linear-gradient(135deg, #5B4CF5, #7C70F7)',
                    color: '#fff', fontSize: 14, fontWeight: 700,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    boxShadow: loading ? 'none' : '0 4px 16px rgba(91,76,245,0.4)',
                    fontFamily: 'var(--font-body)', transition: 'opacity 0.15s',
                  }}
                >
                  {loading ? (
                    <>
                      <span style={{
                        width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)',
                        borderTopColor: '#fff', borderRadius: '50%',
                        animation: 'spin 0.7s linear infinite', display: 'inline-block',
                      }} />
                      {btnLabel}
                    </>
                  ) : btnLabel}
                </button>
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
            </>
          )}

        </div>
      </div>
    </div>
  );
}

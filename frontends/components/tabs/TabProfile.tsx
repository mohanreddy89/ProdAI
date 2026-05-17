'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { userApi, paymentsApi } from '@/lib/api';
import { usePlan } from '@/hooks/usePlan';
import { JiraConnect } from '@/components/JiraConnect';

/* ── small reusable section card ── */
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 12,
      padding: '24px 28px',
      marginBottom: 20,
    }}>
      <h2 style={{
        fontSize: 14, fontWeight: 700, color: 'var(--text-primary)',
        marginBottom: 20, letterSpacing: '-0.01em',
      }}>{title}</h2>
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{
        fontSize: 13.5, color: 'var(--text-primary)',
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 8, padding: '9px 12px',
      }}>
        {value}
      </div>
    </div>
  );
}

function Input({
  label, type = 'text', value, onChange, placeholder, disabled,
}: {
  label: string; type?: string; value: string;
  onChange: (v: string) => void; placeholder?: string; disabled?: boolean;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        style={{
          width: '100%', boxSizing: 'border-box',
          fontSize: 13.5, color: 'var(--text-primary)',
          background: disabled ? 'var(--bg-base)' : 'var(--bg-elevated)',
          border: '1px solid var(--border-default)',
          borderRadius: 8, padding: '9px 12px',
          outline: 'none', fontFamily: 'var(--font-body)',
          opacity: disabled ? 0.55 : 1,
        }}
        onFocus={e => { if (!disabled) (e.target as HTMLInputElement).style.borderColor = 'var(--accent)'; }}
        onBlur={e => { (e.target as HTMLInputElement).style.borderColor = 'var(--border-default)'; }}
      />
    </div>
  );
}

/* ── Delete confirmation modal ── */
function DeleteModal({
  email,
  onConfirm,
  onCancel,
  loading,
}: {
  email: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
        borderRadius: 14, padding: '28px 32px', width: 420, maxWidth: '90vw',
        boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
      }}>
        {/* warning icon */}
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
        }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--red)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>

        <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
          Delete your account?
        </h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 20 }}>
          This is permanent. All your analyses, roadmaps, PRDs, and share links will be deleted immediately and cannot be recovered.
        </p>

        <div style={{ marginBottom: 20 }}>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            Type <strong style={{ color: 'var(--text-primary)' }}>{email}</strong> to confirm
          </label>
          <input
            ref={inputRef}
            type="text"
            value={typed}
            onChange={e => setTyped(e.target.value)}
            placeholder={email}
            style={{
              width: '100%', boxSizing: 'border-box',
              fontSize: 13.5, color: 'var(--text-primary)',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-default)',
              borderRadius: 8, padding: '9px 12px',
              outline: 'none', fontFamily: 'var(--font-body)',
            }}
            onFocus={e => (e.target.style.borderColor = 'var(--red)')}
            onBlur={e => (e.target.style.borderColor = 'var(--border-default)')}
          />
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onCancel}
            disabled={loading}
            style={{
              flex: 1, padding: '9px 0', borderRadius: 8,
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
              background: 'transparent', color: 'var(--text-secondary)',
              border: '1px solid var(--border-default)',
              fontFamily: 'var(--font-body)',
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={typed !== email || loading}
            style={{
              flex: 1, padding: '9px 0', borderRadius: 8,
              fontSize: 13, fontWeight: 600, cursor: typed === email && !loading ? 'pointer' : 'not-allowed',
              background: typed === email ? 'var(--red)' : 'var(--bg-elevated)',
              color: typed === email ? '#fff' : 'var(--text-muted)',
              border: '1px solid transparent',
              opacity: loading ? 0.6 : 1,
              transition: 'all 0.15s',
              fontFamily: 'var(--font-body)',
            }}
          >
            {loading ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main component ── */
export default function TabProfile() {
  const { state, dispatch } = useApp();
  const { isPro } = usePlan();
  const router = useRouter();
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelDone,    setCancelDone]    = useState(false);

  async function handleCancelSubscription() {
    if (!window.confirm('Are you sure you want to cancel? Your Pro access continues until the end of the current billing period.')) return;
    setCancelLoading(true);
    try {
      const { message } = await paymentsApi.cancelSubscription();
      setCancelDone(true);
      alert(message);
    } catch (e: any) {
      alert(e.message || 'Could not cancel subscription. Please try again or email support@tryprodai.com');
    } finally {
      setCancelLoading(false);
    }
  }

  const email = state.user?.email || '';
  const initials = email.slice(0, 2).toUpperCase() || 'PM';

  // Profile data (createdAt comes from backend)
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  useEffect(() => {
    userApi.getProfile()
      .then(res => setCreatedAt(res.user.createdAt))
      .catch(() => {});
  }, []);

  const memberSince = createdAt
    ? new Date(createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '—';

  // Change password
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);

  async function handleChangePassword() {
    setPwdError('');
    setPwdSuccess('');
    if (!currentPwd || !newPwd || !confirmPwd) {
      return setPwdError('All fields are required.');
    }
    if (newPwd.length < 6) {
      return setPwdError('New password must be at least 6 characters.');
    }
    if (newPwd !== confirmPwd) {
      return setPwdError('New passwords do not match.');
    }
    setPwdLoading(true);
    try {
      await userApi.changePassword(currentPwd, newPwd);
      setPwdSuccess('Password updated successfully.');
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    } catch (err: any) {
      setPwdError(err.message || 'Failed to update password.');
    } finally {
      setPwdLoading(false);
    }
  }

  // Delete account
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  async function handleDeleteAccount() {
    setDeleteLoading(true);
    try {
      await userApi.deleteAccount();
      localStorage.removeItem('cpm_token');
      localStorage.removeItem('cpm_user');
      dispatch({ type: 'LOGOUT' });
      router.replace('/login');
    } catch (err: any) {
      setDeleteLoading(false);
      setShowDeleteModal(false);
      alert(err.message || 'Failed to delete account. Please try again.');
    }
  }

  return (
    <div style={{ maxWidth: 600 }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: 4 }}>
          Account
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
          Manage your profile, security, and account settings.
        </p>
      </div>

      {/* Profile Info */}
      <Card title="Profile">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 14,
            background: 'var(--accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 20, fontWeight: 800, color: '#fff', flexShrink: 0,
            boxShadow: '0 4px 12px rgba(91,76,245,0.35)',
          }}>
            {initials}
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              {email}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
              Member since {memberSince}
            </div>
          </div>
        </div>

        <Field label="Email address" value={email} />
        <Field label="Account ID" value={state.user?.id || '—'} />
      </Card>

      {/* Billing (Pro only) */}
      {isPro && (
        <Card title="Billing">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{
                  fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
                  background: 'rgba(91,76,245,0.15)', color: 'var(--accent)',
                  border: '1px solid rgba(91,76,245,0.3)', borderRadius: 99, padding: '2px 10px',
                }}>
                  Pro Plan
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>₹1,799 / month</span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {cancelDone ? 'Cancellation scheduled — access continues until end of billing period.' : 'Your Pro access is active. Cancel anytime below.'}
              </div>
            </div>
            {!cancelDone && (
              <button
                onClick={handleCancelSubscription}
                disabled={cancelLoading}
                style={{
                  padding: '9px 20px', borderRadius: 8, border: '1px solid rgba(220,38,38,0.3)',
                  fontSize: 13, fontWeight: 600, cursor: cancelLoading ? 'not-allowed' : 'pointer',
                  background: 'transparent', color: 'var(--red, #dc2626)',
                  opacity: cancelLoading ? 0.7 : 1, fontFamily: 'var(--font-body)',
                  whiteSpace: 'nowrap', flexShrink: 0,
                }}
              >
                {cancelLoading ? 'Cancelling…' : 'Cancel Subscription'}
              </button>
            )}
          </div>
        </Card>
      )}

      {/* Integrations */}
      <Card title="Integrations">
        <JiraConnect variant="full" />
      </Card>

      {/* Security */}
      <Card title="Security">
        <Input label="Current password" type="password" value={currentPwd} onChange={setCurrentPwd} placeholder="Enter current password" disabled={pwdLoading} />
        <Input label="New password" type="password" value={newPwd} onChange={setNewPwd} placeholder="At least 6 characters" disabled={pwdLoading} />
        <Input label="Confirm new password" type="password" value={confirmPwd} onChange={setConfirmPwd} placeholder="Repeat new password" disabled={pwdLoading} />

        {pwdError && (
          <div style={{ fontSize: 12.5, color: 'var(--red)', background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 7, padding: '8px 12px', marginBottom: 14 }}>
            {pwdError}
          </div>
        )}
        {pwdSuccess && (
          <div style={{ fontSize: 12.5, color: 'var(--green)', background: 'var(--green-dim)', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 7, padding: '8px 12px', marginBottom: 14 }}>
            {pwdSuccess}
          </div>
        )}

        <button
          onClick={handleChangePassword}
          disabled={pwdLoading}
          style={{
            padding: '9px 20px', borderRadius: 8,
            fontSize: 13, fontWeight: 600, cursor: pwdLoading ? 'not-allowed' : 'pointer',
            background: 'var(--accent)', color: '#fff',
            border: 'none', opacity: pwdLoading ? 0.7 : 1,
            transition: 'opacity 0.15s', fontFamily: 'var(--font-body)',
          }}
        >
          {pwdLoading ? 'Updating…' : 'Update password'}
        </button>
      </Card>

      {/* Danger Zone */}
      <div style={{
        background: 'var(--bg-surface)',
        border: '1px solid rgba(220,38,38,0.25)',
        borderRadius: 12,
        padding: '24px 28px',
      }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--red)', marginBottom: 8 }}>
          Danger zone
        </h2>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 20 }}>
          Permanently delete your account and all associated data — analyses, roadmaps, PRDs, and share links. This action cannot be undone.
        </p>
        <button
          onClick={() => setShowDeleteModal(true)}
          style={{
            padding: '9px 20px', borderRadius: 8,
            fontSize: 13, fontWeight: 600, cursor: 'pointer',
            background: 'var(--red-dim)', color: 'var(--red)',
            border: '1px solid rgba(220,38,38,0.25)',
            transition: 'all 0.15s', fontFamily: 'var(--font-body)',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.background = 'var(--red)';
            (e.currentTarget as HTMLButtonElement).style.color = '#fff';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.background = 'var(--red-dim)';
            (e.currentTarget as HTMLButtonElement).style.color = 'var(--red)';
          }}
        >
          Delete my account
        </button>
      </div>

      {showDeleteModal && (
        <DeleteModal
          email={email}
          onConfirm={handleDeleteAccount}
          onCancel={() => setShowDeleteModal(false)}
          loading={deleteLoading}
        />
      )}
    </div>
  );
}

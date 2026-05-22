'use client';

import { useState, FormEvent, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

function ForgotPasswordModal({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24,
    }} onClick={onClose}>
      <div style={{
        background: 'var(--bg-surface)', borderRadius: 16, padding: '32px 28px',
        width: '100%', maxWidth: 400, boxShadow: 'var(--shadow-lg)',
        border: '1px solid var(--border-subtle)',
      }} onClick={(e) => e.stopPropagation()}>
        {sent ? (
          <>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{
                width: 48, height: 48, borderRadius: '50%', background: 'var(--green-dim)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
              }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Check your email</h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                If <strong>{email}</strong> is registered, you&apos;ll receive a password reset link shortly.
              </p>
            </div>
            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={onClose}>
              Back to sign in
            </button>
          </>
        ) : (
          <>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>Reset your password</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>
              Enter your email and we&apos;ll send you a reset link.
            </p>
            {error && (
              <div style={{
                background: 'var(--red-dim)', border: '1px solid rgba(220,38,38,0.3)',
                color: 'var(--red)', fontSize: 13, borderRadius: 8, padding: '10px 14px', marginBottom: 14,
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/><path d="M8 5v3.5M8 10.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="label">Email address</label>
                <input
                  className="input"
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
                {loading && <span className="spinner" style={{ width: 14, height: 14 }} />}
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
              <button type="button" className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={onClose}>
                Cancel
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}


const FEATURES = [
  { icon: '⚡', label: 'Instant AI analysis', desc: 'Feedback → insights in seconds' },
  { icon: '🗺️', label: 'Smart roadmaps', desc: 'Prioritised by impact & effort' },
  { icon: '📄', label: 'Spec generator', desc: 'PRDs written in one click' },
  { icon: '🤝', label: 'Dev handoff', desc: 'Ready-to-ship Jira tickets' },
];

function LoginPageInner() {
  const { dispatch } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  useEffect(() => {
    const oauthError = searchParams.get('oauth_error');
    const errorParam = searchParams.get('error');
    const reason     = searchParams.get('reason');

    if (oauthError) setError(decodeURIComponent(oauthError));
    else if (errorParam === 'oauth_failed')        setError('Google sign-in failed. Please try again or use email/password.');
    else if (errorParam === 'oauth_not_configured') setError('Google sign-in is not configured. Please use email/password.');
    else if (errorParam === 'no_email')             setError('Google did not return an email address. Try a different account.');
    else if (errorParam)                            setError(decodeURIComponent(errorParam));
    if (reason === 'session_expired') setError('Your session has expired. Please sign in again.');
    // Clean URL so refreshing the page doesn't re-show the error
    if (oauthError || errorParam || reason) window.history.replaceState({}, '', '/login');
  }, [searchParams]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await authApi.login(email, password);
      localStorage.setItem('cpm_token', data.token);
      if (data.refreshToken) localStorage.setItem('cpm_refresh_token', data.refreshToken);
      localStorage.setItem('cpm_user', JSON.stringify(data.user));
      dispatch({ type: 'LOGIN', user: data.user, token: data.token });
      router.replace('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      {showForgot && <ForgotPasswordModal onClose={() => setShowForgot(false)} />}
      {/* ── Left panel — value proposition ── */}
      <div className="auth-left">
        {/* Brand */}
        <div className="auth-brand">
          <div className="auth-logo-mark">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
              <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75"/>
              <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5"/>
            </svg>
          </div>
          <span className="auth-brand-name">ProdAI</span>
        </div>

        {/* Hero copy */}
        <div className="auth-left-hero">
          <h2 className="auth-left-headline">
            Your AI product<br />workspace is waiting.
          </h2>
          <p className="auth-left-sub">
            Turn messy customer feedback into prioritised roadmaps, polished specs, and dev-ready tickets — in minutes, not weeks.
          </p>
        </div>

        {/* Feature pills */}
        <div className="auth-features">
          {FEATURES.map((f) => (
            <div key={f.label} className="auth-feature-row">
              <span className="auth-feature-icon">{f.icon}</span>
              <div>
                <div className="auth-feature-label">{f.label}</div>
                <div className="auth-feature-desc">{f.desc}</div>
              </div>
            </div>
          ))}
        </div>

      </div>

      {/* ── Right panel — login form ── */}
      <div className="auth-right">
        <div className="auth-form-wrapper animate-fade-up">

          {/* Top nav */}
          <div className="auth-form-topnav">
            <span style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>No account?</span>
            <Link href="/signup" className="auth-nav-link">Create one free →</Link>
          </div>

          {/* Heading */}
          <div style={{ marginBottom: 28 }}>
            <h1 className="auth-form-title">Welcome back</h1>
            <p className="auth-form-subtitle">Sign in to your workspace</p>
          </div>

          {/* Social login buttons */}
          <div className="auth-social-row">
            <a href={`${BACKEND}/auth/google`} className="auth-social-btn">
              <GoogleIcon />
              Google
            </a>
            <a href={`${BACKEND}/auth/slack`} className="auth-social-btn">
              <SlackIcon />
              Slack
            </a>
          </div>

          {/* Divider */}
          <div className="auth-or-divider">
            <span>or continue with email</span>
          </div>

          {/* Error — always rendered to prevent layout shift */}
          <div style={{ minHeight: 44, marginBottom: error ? 0 : -8 }}>
            {error && (
              <div className="auth-error">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
                  <path d="M8 5v3.5M8 10.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
                {error}
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="label">Email address</label>
              <input
                className="input"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                <label className="label" style={{ margin: 0 }}>Password</label>
                <button type="button" className="auth-forgot-link" onClick={() => setShowForgot(true)}>Forgot password?</button>
              </div>
              <div className="auth-password-wrap">
                <input
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  style={{ paddingRight: 40 }}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary auth-submit-btn"
              disabled={loading}
            >
              {loading && <span className="spinner" style={{ width: 14, height: 14 }} />}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="auth-terms">
            By signing in you agree to our{' '}
            <span style={{ color: 'var(--accent)', cursor: 'pointer' }}>Terms</span> and{' '}
            <span style={{ color: 'var(--accent)', cursor: 'pointer' }}>Privacy Policy</span>.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}

/* ── Inline SVG icons ── */
function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}
function EyeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}
function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}
function SlackIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24">
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52z" fill="#E01E5A"/>
      <path d="M6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z" fill="#E01E5A"/>
      <path d="M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834z" fill="#36C5F0"/>
      <path d="M8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z" fill="#36C5F0"/>
      <path d="M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834z" fill="#2EB67D"/>
      <path d="M17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z" fill="#2EB67D"/>
      <path d="M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52z" fill="#ECB22E"/>
      <path d="M15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" fill="#ECB22E"/>
    </svg>
  );
}

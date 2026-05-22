'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { authApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

/* ── Step metadata ── */
const STEPS = ['Account', 'Your role', 'Your goals'] as const;

/* ── Role options ── */
const ROLES = [
  { id: 'pm',       icon: '🎯', label: 'Product Manager',     desc: 'I own features & roadmaps' },
  { id: 'cpo',      icon: '🚀', label: 'CPO / Head of Product', desc: 'I lead a product org' },
  { id: 'founder',  icon: '💡', label: 'Founder',              desc: 'I wear every hat' },
  { id: 'uxr',      icon: '🔬', label: 'UX Researcher',        desc: 'I study customer behaviour' },
  { id: 'eng',      icon: '⚙️', label: 'Engineering Lead',     desc: 'I build what PM specs' },
  { id: 'other',    icon: '👤', label: 'Other',                desc: 'Something else entirely' },
];

/* ── Goal options ── */
const GOALS = [
  { id: 'feedback',  icon: '💬', label: 'Analyse customer feedback' },
  { id: 'roadmap',   icon: '🗺️', label: 'Build a prioritised roadmap' },
  { id: 'specs',     icon: '📄', label: 'Write product specs faster' },
  { id: 'handoff',   icon: '🤝', label: 'Improve dev handoff quality' },
  { id: 'discovery', icon: '🔍', label: 'Speed up discovery & research' },
  { id: 'collab',    icon: '🤲', label: 'Better stakeholder alignment' },
];

export default function SignupPage() {
  const { dispatch } = useApp();
  const router = useRouter();

  /* Step state */
  const [step, setStep] = useState(0);

  /* Step 1 — account */
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  /* Step 2 — role */
  const [role, setRole] = useState('');

  /* Step 3 — goals */
  const [goals, setGoals] = useState<string[]>([]);

  /* Shared */
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  /* ── Password strength ── */
  function evalStrength(pw: string) {
    let score = 0;
    if (pw.length >= 8)            score++;
    if (pw.length >= 12)           score++;
    if (/[A-Z]/.test(pw))         score++;
    if (/[0-9]/.test(pw))         score++;
    if (/[^A-Za-z0-9]/.test(pw))  score++;
    return score;
  }

  function handlePasswordChange(val: string) {
    setPassword(val);
    setPasswordStrength(evalStrength(val));
  }

  function strengthLabel(s: number) {
    if (s <= 1) return { label: 'Weak',   color: 'var(--red)' };
    if (s <= 3) return { label: 'Fair',   color: 'var(--amber)' };
    return           { label: 'Strong', color: 'var(--green)' };
  }

  /* ── Step validation ── */
  function validateStep0() {
    if (!email) return 'Please enter your email.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (password !== confirm) return "Passwords don't match.";
    return '';
  }

  function handleStep0(e: FormEvent) {
    e.preventDefault();
    const err = validateStep0();
    if (err) { setError(err); return; }
    setError('');
    setStep(1);
  }

  function handleStep1(e: FormEvent) {
    e.preventDefault();
    if (!role) { setError('Please select your role.'); return; }
    setError('');
    setStep(2);
  }

  async function handleStep2(e: FormEvent) {
    e.preventDefault();
    if (goals.length === 0) { setError('Pick at least one goal.'); return; }
    setError('');
    setLoading(true);
    try {
      const data = await authApi.signup(email, password);
      localStorage.setItem('cpm_token', data.token);
      if (data.refreshToken) localStorage.setItem('cpm_refresh_token', data.refreshToken);
      localStorage.setItem('cpm_user', JSON.stringify(data.user));
      localStorage.removeItem('prodai_onboarding_done');
      localStorage.removeItem('prodai_tour_done'); // always show tour for new signups
      dispatch({ type: 'LOGIN', user: data.user, token: data.token });
      router.replace('/onboarding');
    } catch (err: any) {
      setError(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  }

  function toggleGoal(id: string) {
    setGoals((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  }

  const strength = strengthLabel(passwordStrength);

  return (
    <div className="auth-shell">
      {/* ── Left panel ── */}
      <div className="auth-left">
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

        <div className="auth-left-hero">
          <h2 className="auth-left-headline">
            Ship better products,<br />impossibly fast.
          </h2>
          <p className="auth-left-sub">
            Join product teams that use AI to analyse feedback, build roadmaps, and write specs — in a fraction of the time.
          </p>
        </div>

        {/* Step-progress preview */}
        <div className="auth-steps-preview">
          {STEPS.map((s, i) => (
            <div key={s} className={`auth-step-preview-item ${i === step ? 'active' : i < step ? 'done' : ''}`}>
              <div className="auth-step-preview-dot">
                {i < step
                  ? <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  : <span>{i + 1}</span>
                }
              </div>
              <span className="auth-step-preview-label">{s}</span>
            </div>
          ))}
        </div>

        {/* Stat strip */}
        <div className="auth-stat-strip">
          {[['2 min', 'to set up'], ['10×', 'faster specs'], ['Free', 'to start']].map(([val, lbl]) => (
            <div key={val} className="auth-stat">
              <div className="auth-stat-val">{val}</div>
              <div className="auth-stat-lbl">{lbl}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="auth-right">
        <div className="auth-form-wrapper animate-fade-up">

          {/* Top nav */}
          <div className="auth-form-topnav">
            <span style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>Already have an account?</span>
            <Link href="/login" className="auth-nav-link">Sign in →</Link>
          </div>

          {/* Progress bar */}
          <div className="auth-progress-bar-wrap">
            <div className="auth-progress-bar-track">
              <div
                className="auth-progress-bar-fill"
                style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              />
            </div>
            <span className="auth-progress-label">Step {step + 1} of {STEPS.length}</span>
          </div>

          {/* ─ STEP 0: Account creation ─ */}
          {step === 0 && (
            <form onSubmit={handleStep0} style={{ display: 'flex', flexDirection: 'column', gap: 0 }} className="animate-fade-up">
              <div style={{ marginBottom: 24 }}>
                <h1 className="auth-form-title">Create your account</h1>
                <p className="auth-form-subtitle">Free to start · No credit card required</p>
              </div>

              <div style={{ minHeight: 44 }}>{error && <div className="auth-error"><ErrorIcon />{error}</div>}</div>

              {/* Social sign-up buttons */}
              <div className="auth-social-row" style={{ marginBottom: 16 }}>
                <a href={`${BACKEND}/auth/google`} className="auth-social-btn">
                  <GoogleIcon />
                  Google
                </a>
                <a href={`${BACKEND}/auth/slack`} className="auth-social-btn">
                  <SlackIcon />
                  Slack
                </a>
              </div>
              <div className="auth-or-divider" style={{ marginBottom: 16 }}>
                <span>or sign up with email</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label className="label">Work email</label>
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
                  <label className="label">Password</label>
                  <div className="auth-password-wrap">
                    <input
                      className="input"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Min. 6 characters"
                      value={password}
                      onChange={(e) => handlePasswordChange(e.target.value)}
                      autoComplete="new-password"
                      style={{ paddingRight: 40 }}
                      required
                    />
                    <button type="button" className="auth-eye-btn" onClick={() => setShowPassword(!showPassword)} tabIndex={-1}>
                      {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                  {password && (
                    <div className="auth-strength-row">
                      <div className="auth-strength-bars">
                        {[1,2,3,4,5].map((n) => (
                          <div
                            key={n}
                            className="auth-strength-bar"
                            style={{ background: n <= passwordStrength ? strength.color : 'var(--bg-elevated)' }}
                          />
                        ))}
                      </div>
                      <span style={{ fontSize: 11, color: strength.color, fontWeight: 600 }}>{strength.label}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="label">Confirm password</label>
                  <input
                    className="input"
                    type="password"
                    placeholder="••••••••"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                  {confirm && confirm !== password && (
                    <p style={{ fontSize: 11.5, color: 'var(--red)', marginTop: 4 }}>Passwords don&apos;t match</p>
                  )}
                </div>
              </div>

              <button type="submit" className="btn-primary auth-submit-btn" style={{ marginTop: 20 }}>
                Continue →
              </button>

              <p className="auth-terms" style={{ marginTop: 14 }}>
                By continuing you agree to our{' '}
                <span style={{ color: 'var(--accent)', cursor: 'pointer' }}>Terms</span> &amp;{' '}
                <span style={{ color: 'var(--accent)', cursor: 'pointer' }}>Privacy Policy</span>.
              </p>
            </form>
          )}

          {/* ─ STEP 1: Role selection ─ */}
          {step === 1 && (
            <form onSubmit={handleStep1} className="animate-fade-up" style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ marginBottom: 20 }}>
                <h1 className="auth-form-title">What&apos;s your role?</h1>
                <p className="auth-form-subtitle">We&apos;ll personalise your experience based on how you work.</p>
              </div>

              <div style={{ minHeight: 44 }}>{error && <div className="auth-error"><ErrorIcon />{error}</div>}</div>

              <div className="auth-role-grid">
                {ROLES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`auth-role-card ${role === r.id ? 'selected' : ''}`}
                    onClick={() => setRole(r.id)}
                  >
                    <span className="auth-role-icon">{r.icon}</span>
                    <span className="auth-role-label">{r.label}</span>
                    <span className="auth-role-desc">{r.desc}</span>
                    {role === r.id && (
                      <span className="auth-role-check">
                        <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button type="button" className="btn-secondary" style={{ flex: '0 0 auto', padding: '11px 18px' }} onClick={() => setStep(0)}>
                  ← Back
                </button>
                <button type="submit" className="btn-primary auth-submit-btn" style={{ flex: 1, margin: 0 }}>
                  Continue →
                </button>
              </div>
            </form>
          )}

          {/* ─ STEP 2: Goals ─ */}
          {step === 2 && (
            <form onSubmit={handleStep2} className="animate-fade-up" style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ marginBottom: 20 }}>
                <h1 className="auth-form-title">What do you want to do?</h1>
                <p className="auth-form-subtitle">Pick all that apply — we&apos;ll set up your workspace accordingly.</p>
              </div>

              <div style={{ minHeight: 44 }}>{error && <div className="auth-error"><ErrorIcon />{error}</div>}</div>

              <div className="auth-goals-grid">
                {GOALS.map((g) => {
                  const selected = goals.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`auth-goal-chip ${selected ? 'selected' : ''}`}
                      onClick={() => toggleGoal(g.id)}
                    >
                      <span>{g.icon}</span>
                      <span>{g.label}</span>
                      {selected && (
                        <span className="auth-goal-check">
                          <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
                            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button type="button" className="btn-secondary" style={{ flex: '0 0 auto', padding: '11px 18px' }} onClick={() => setStep(1)}>
                  ← Back
                </button>
                <button type="submit" className="btn-primary auth-submit-btn" style={{ flex: 1, margin: 0 }} disabled={loading}>
                  {loading && <span className="spinner" style={{ width: 14, height: 14 }} />}
                  {loading ? 'Creating workspace…' : 'Launch my workspace 🚀'}
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}

/* ── Icons ── */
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
function ErrorIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M8 5v3.5M8 10.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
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

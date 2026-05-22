'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';

function OAuthCallbackHandler() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { dispatch } = useApp();

  useEffect(() => {
    const token        = searchParams.get('token');
    const refreshToken = searchParams.get('refreshToken');
    const email        = searchParams.get('email');
    const id           = searchParams.get('id');
    const error        = searchParams.get('error');

    if (error || !token || !email || !id) {
      const msg = error === 'oauth_not_configured'
        ? 'OAuth is not configured on this server.'
        : error === 'no_email'
        ? 'Could not retrieve your email from the provider. Make sure your email is verified.'
        : 'Sign-in failed. Please try again.';
      router.replace(`/login?oauth_error=${encodeURIComponent(msg)}`);
      return;
    }

    localStorage.setItem('cpm_token', token);
    if (refreshToken) localStorage.setItem('cpm_refresh_token', refreshToken);
    const user = { id, email };
    localStorage.setItem('cpm_user', JSON.stringify(user));
    dispatch({ type: 'LOGIN', user, token });
    router.replace('/dashboard');
  }, [searchParams, router, dispatch]);

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', background: 'var(--bg-base)', gap: 16,
    }}>
      <span className="spinner" style={{ width: 28, height: 28 }} />
      <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Completing sign-in…</p>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--bg-base)',
      }}>
        <span className="spinner" style={{ width: 28, height: 28 }} />
      </div>
    }>
      <OAuthCallbackHandler />
    </Suspense>
  );
}

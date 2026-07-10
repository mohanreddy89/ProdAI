'use client';

import { useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import CanvasView from '@/components/canvas/CanvasView';

function CanvasInner() {
  const { state } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (!state.token) {
      router.replace('/login');
    } else if (state.recommendations.length === 0) {
      router.replace('/dashboard');
    }
  }, [state.token, state.recommendations.length, router]);

  if (!state.token || state.recommendations.length === 0) return null;

  return <CanvasView />;
}

export default function CanvasPage() {
  return (
    <Suspense>
      <CanvasInner />
    </Suspense>
  );
}

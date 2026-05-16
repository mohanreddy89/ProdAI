'use client';

import { useApp } from '@/contexts/AppContext';

export type Plan = 'free' | 'pro';

export function usePlan(): { plan: Plan; isPro: boolean; isFree: boolean } {
  const { state } = useApp();
  const plan = (state.user?.plan ?? 'free') as Plan;
  return { plan, isPro: plan === 'pro', isFree: plan !== 'pro' };
}

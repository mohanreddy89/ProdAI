'use client';

import React from 'react';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional override for the feature name shown in the modal copy. */
  featureName?: string;
}

export function UpgradeModal({ isOpen, onClose, featureName }: UpgradeModalProps) {
  if (!isOpen) return null;

  const feature = featureName ?? 'this feature';

  function handleBackdropClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={handleBackdropClick}
      aria-modal="true"
      role="dialog"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="relative w-full max-w-md mx-4 rounded-2xl bg-white shadow-2xl overflow-hidden">
        {/* Gradient header bar */}
        <div className="h-2 bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-500" />

        <div className="px-8 py-7">
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Lock icon */}
          <div className="flex justify-center mb-5">
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-violet-50">
              <svg className="w-7 h-7 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
          </div>

          {/* Copy */}
          <h2 id="upgrade-modal-title" className="text-xl font-semibold text-gray-900 text-center mb-2">
            Upgrade to ProdAI Pro
          </h2>
          <p className="text-sm text-gray-500 text-center mb-6 leading-relaxed">
            <span className="capitalize">{feature}</span> is part of ProdAI Pro.
            Unlock the full AI workflow — roadmaps, specs, PRDs, Jira sync, and outcomes — for{' '}
            <span className="font-medium text-gray-700">$29/month</span>.
          </p>

          {/* Pro feature list */}
          <ul className="space-y-2 mb-7">
            {[
              'Unlimited analyses',
              'Now / Next / Later roadmap generation',
              'One-click PRD & spec writing',
              'Jira ticket push',
              'Outcomes tracking',
              'Unlimited share links',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm text-gray-600">
                <svg className="w-4 h-4 text-violet-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                {item}
              </li>
            ))}
          </ul>

          {/* CTAs */}
          <div className="flex flex-col gap-3">
            <a
              href="/pricing"
              className="block w-full text-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md hover:from-violet-700 hover:to-indigo-700 transition-all"
            >
              Upgrade to Pro — $29/month
            </a>
            <button
              onClick={onClose}
              className="w-full text-center rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Maybe later
            </button>
          </div>

          <p className="mt-4 text-center text-xs text-gray-400">
            Cancel anytime · No contracts
          </p>
        </div>
      </div>
    </div>
  );
}

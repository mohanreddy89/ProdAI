'use client';
import React from 'react';
import type { Recommendation } from '@/lib/types';

interface MagicInsightProps {
  topRecommendation: Recommendation;
  totalRevenue: string;
  roi: string;
  className?: string;
}

function StatChip({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-center">
      <p className="text-xs text-indigo-300 mb-0.5">{label}</p>
      <p className={`text-sm font-bold ${color}`}>{value}</p>
    </div>
  );
}

const SEVERITY_BADGE: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  Critical: { bg: 'bg-red-500/20',    text: 'text-red-300',    border: 'border-red-500/30',    dot: 'bg-red-400'    },
  High:     { bg: 'bg-orange-500/20', text: 'text-orange-300', border: 'border-orange-500/30', dot: 'bg-orange-400' },
  Medium:   { bg: 'bg-yellow-500/20', text: 'text-yellow-300', border: 'border-yellow-500/30', dot: 'bg-yellow-400' },
  Low:      { bg: 'bg-blue-500/20',   text: 'text-blue-300',   border: 'border-blue-500/30',   dot: 'bg-blue-400'   },
};

export function MagicInsight({ topRecommendation: rec, totalRevenue, roi, className = '' }: MagicInsightProps) {
  const badge = SEVERITY_BADGE[rec.severity] ?? SEVERITY_BADGE.Medium;

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-950 via-purple-900 to-indigo-900 border border-indigo-700/50 shadow-2xl ${className}`}>
      {/* ambient glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 pointer-events-none" />

      <div className="relative p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-2">
          <span className="text-yellow-400 text-xl">✨</span>
          <span className="text-xs font-semibold tracking-widest text-indigo-300 uppercase">Magic Insight</span>
        </div>

        {/* Top decision */}
        <div>
          <p className="text-2xl font-bold text-white leading-tight">{rec.feature}</p>
          <p className="mt-1 text-sm text-indigo-200 line-clamp-2">{rec.description}</p>
        </div>

        {/* Revenue impact banner */}
        <div className="rounded-xl bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 px-4 py-3">
          <p className="text-xs text-emerald-300 font-medium uppercase tracking-wide">Projected Revenue Recovery</p>
          <p className="text-3xl font-black text-emerald-400 mt-0.5">{totalRevenue}</p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          <StatChip label="ROI"        value={roi}                          color="text-yellow-300" />
          <StatChip label="RICE Score" value={rec.rice_score.toFixed(0)}    color="text-purple-300" />
          <StatChip label="Confidence" value={`${rec.confidence}%`}         color="text-blue-300"   />
        </div>

        {/* Footer row */}
        <div className="flex items-center justify-between">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${badge.bg} ${badge.text} border ${badge.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot} animate-pulse`} />
            {rec.severity} Priority
          </span>
          <span className="text-xs text-indigo-400">{rec.estimated_time}</span>
        </div>
      </div>
    </div>
  );
}

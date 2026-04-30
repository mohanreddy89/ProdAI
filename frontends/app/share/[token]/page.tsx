'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || '/api/backend';

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(d: string) {
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function fmtShort(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const SEVERITY_COLOR: Record<string, string> = {
  Critical: '#E53E3E', High: '#DD6B20', Medium: '#3182CE', Low: '#38A169',
};

const PRIORITY_BG: Record<string, string> = {
  Critical: 'rgba(229,62,62,0.1)', High: 'rgba(221,107,32,0.1)',
  Medium: 'rgba(49,130,206,0.1)', Low: 'rgba(56,161,105,0.1)',
};

// ── Sub-components ────────────────────────────────────────────────────────────

function Section({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <span style={{ fontSize: 16 }}>{icon}</span>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#1C1C3C' }}>{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: '#fff', border: '1px solid rgba(30,30,80,0.09)',
      borderRadius: 12, padding: '16px 20px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
      ...style,
    }}>
      {children}
    </div>
  );
}

function Pill({ text, color, bg }: { text: string; color: string; bg: string }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '4px 11px', borderRadius: 100, fontSize: 12, fontWeight: 600,
      background: bg, color, border: `1px solid ${color}30`,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: color, display: 'inline-block' }} />
      {text}
    </span>
  );
}

function SentimentBar({ positive, negative, neutral, mixed }: { positive: number; negative: number; neutral: number; mixed?: number }) {
  const total = positive + negative + neutral + (mixed ?? 0) || 1;
  const pct = (n: number) => `${Math.round(n / total * 100)}%`;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', height: 10, borderRadius: 100, overflow: 'hidden', gap: 1 }}>
        <div style={{ width: pct(positive),  background: '#38A169', transition: 'width 0.8s' }} />
        <div style={{ width: pct(neutral),   background: '#718096', transition: 'width 0.8s' }} />
        {mixed   ? <div style={{ width: pct(mixed),    background: '#ECC94B', transition: 'width 0.8s' }} /> : null}
        <div style={{ width: pct(negative),  background: '#E53E3E', transition: 'width 0.8s' }} />
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {[
          { label: 'Positive', val: positive,   color: '#38A169' },
          { label: 'Neutral',  val: neutral,    color: '#718096' },
          ...(mixed ? [{ label: 'Mixed', val: mixed, color: '#ECC94B' }] : []),
          { label: 'Negative', val: negative,   color: '#E53E3E' },
        ].map(({ label, val, color }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
            <span style={{ fontSize: 12, color: '#525270' }}>{label}: </span>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#1C1C3C' }}>{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RiceBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={{
      background: '#F4F5F9', borderRadius: 8, padding: '10px 12px', textAlign: 'center',
      border: '1px solid rgba(30,30,80,0.07)',
    }}>
      <div style={{ fontSize: 18, fontWeight: 800, color: '#5B4CF5', letterSpacing: '-0.03em' }}>{value}</div>
      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#9898B8', marginTop: 3 }}>{label}</div>
    </div>
  );
}

function RecommendationCard({ rec, rank }: { rec: any; rank: number }) {
  const [open, setOpen] = useState(rank === 1);
  const sev = rec.severity || rec.priority || 'Medium';
  const color = SEVERITY_COLOR[sev] ?? '#3182CE';
  const bg    = PRIORITY_BG[sev]    ?? 'rgba(49,130,206,0.1)';
  const score = rec.rice_score ?? 0;

  return (
    <div style={{
      background: '#fff', border: `1px solid rgba(30,30,80,0.09)`,
      borderRadius: 12, overflow: 'hidden',
      boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
      borderLeft: `3px solid ${color}`,
    }}>
      <div
        style={{ padding: '14px 18px', cursor: 'pointer', userSelect: 'none' }}
        onClick={() => setOpen(o => !o)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8, flexShrink: 0,
            background: rank <= 3 ? color : '#E2E8F0',
            color: rank <= 3 ? '#fff' : '#718096',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 800,
          }}>
            {rank}
          </div>
          <span style={{ fontWeight: 700, fontSize: 14, color: '#1C1C3C', flex: 1 }}>{rec.feature || rec.title}</span>
          <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexShrink: 0 }}>
            <span style={{
              fontSize: 11, fontWeight: 700, background: 'rgba(91,76,245,0.1)', color: '#5B4CF5',
              border: '1px solid rgba(91,76,245,0.2)', padding: '2px 9px', borderRadius: 100,
            }}>{score} RICE</span>
            <Pill text={sev} color={color} bg={bg} />
            <span style={{ fontSize: 11, color: '#9898B8' }}>{open ? '▲' : '▼'}</span>
          </div>
        </div>
        {rec.description && (
          <p style={{ margin: 0, fontSize: 13, color: '#525270', lineHeight: 1.6, paddingLeft: 38 }}>{rec.description}</p>
        )}
        {/* RICE bar */}
        <div style={{ marginTop: 10, paddingLeft: 38 }}>
          <div style={{ height: 4, background: '#EDF2F7', borderRadius: 100, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.min(score / 200 * 100, 100)}%`, background: color, borderRadius: 100 }} />
          </div>
        </div>
      </div>

      {open && (
        <div style={{ borderTop: '1px solid rgba(30,30,80,0.07)', padding: '14px 18px', background: '#F9FAFB' }}>
          {/* RICE breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 }}>
            <RiceBox label="Reach"      value={rec.reach      ?? '—'} />
            <RiceBox label="Impact"     value={rec.impact     ?? '—'} />
            <RiceBox label="Confidence" value={rec.confidence != null ? `${rec.confidence}%` : '—'} />
            <RiceBox label="Effort"     value={rec.effort     ?? '—'} />
          </div>

          {/* Revenue impact */}
          {rec.revenue_impact && (
            <div style={{
              background: 'rgba(56,161,105,0.08)', border: '1px solid rgba(56,161,105,0.2)',
              borderRadius: 8, padding: '10px 14px', marginBottom: 10,
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#38A169', marginBottom: 4 }}>Revenue Impact</div>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, color: '#2D7A56' }}>
                <span><strong>If fixed:</strong> {rec.revenue_impact.revenue_if_fixed}</span>
                {rec.revenue_impact.revenue_if_ignored && <span><strong>If ignored:</strong> {rec.revenue_impact.revenue_if_ignored}</span>}
                {rec.revenue_impact.roi_statement && <span><strong>ROI:</strong> {rec.revenue_impact.roi_statement}</span>}
              </div>
              {rec.revenue_impact.formula && (
                <div style={{ fontSize: 11, color: '#38A169', marginTop: 5, fontFamily: 'monospace', opacity: 0.8 }}>{rec.revenue_impact.formula}</div>
              )}
            </div>
          )}

          {/* Evidence breakdown */}
          {rec.evidence_breakdown && (
            <div style={{
              background: 'rgba(91,76,245,0.06)', border: '1px solid rgba(91,76,245,0.15)',
              borderRadius: 8, padding: '10px 14px', marginBottom: 10,
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#5B4CF5', marginBottom: 6 }}>Evidence</div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: '#4A3CE5' }}>
                <span>{rec.evidence_breakdown.total_reports} total reports</span>
                <span>{rec.evidence_breakdown.source_diversity} sources</span>
                <span>{rec.evidence_breakdown.confidence_pct}% confidence</span>
              </div>
              {rec.evidence_breakdown.explanation && (
                <div style={{ fontSize: 11.5, color: '#6B5CF7', marginTop: 5, lineHeight: 1.5 }}>{rec.evidence_breakdown.explanation}</div>
              )}
            </div>
          )}

          {/* Detail rows */}
          {rec.business_impact && (
            <div style={{ fontSize: 12.5, color: '#525270', marginBottom: 6, lineHeight: 1.6 }}>
              <strong style={{ color: '#1C1C3C' }}>Business impact: </strong>{rec.business_impact}
            </div>
          )}
          {rec.reasoning && (
            <div style={{ fontSize: 12.5, color: '#525270', marginBottom: 6, lineHeight: 1.6 }}>
              <strong style={{ color: '#1C1C3C' }}>Reasoning: </strong>{rec.reasoning}
            </div>
          )}
          {rec.success_metrics?.length > 0 && (
            <div style={{ fontSize: 12.5, color: '#525270', marginBottom: 6 }}>
              <strong style={{ color: '#1C1C3C' }}>Success metrics: </strong>{rec.success_metrics.join(' · ')}
            </div>
          )}
          {rec.team_needed?.length > 0 && (
            <div style={{ fontSize: 12.5, color: '#525270', marginBottom: 6 }}>
              <strong style={{ color: '#1C1C3C' }}>Team needed: </strong>{rec.team_needed.join(', ')}
            </div>
          )}
          {rec.estimated_time && (
            <div style={{ fontSize: 12.5, color: '#525270' }}>
              <strong style={{ color: '#1C1C3C' }}>Estimated time: </strong>{rec.estimated_time}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RoadmapRow({ item }: { item: any }) {
  const color = SEVERITY_COLOR[item.severity] ?? '#3182CE';
  return (
    <div style={{
      background: '#fff', border: '1px solid rgba(30,30,80,0.09)', borderRadius: 10,
      padding: '12px 16px', borderLeft: `3px solid ${color}`,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#1C1C3C' }}>{item.feature}</span>
            <span style={{ fontSize: 10, fontWeight: 600, color: '#5B4CF5', background: 'rgba(91,76,245,0.08)', padding: '2px 8px', borderRadius: 100 }}>
              {item.quarter || item.month}
            </span>
            {item.category && (
              <span style={{ fontSize: 10, color: '#9898B8', background: '#F4F5F9', padding: '2px 8px', borderRadius: 100 }}>{item.category}</span>
            )}
          </div>
          {item.description && <div style={{ fontSize: 12, color: '#525270', lineHeight: 1.55 }}>{item.description}</div>}
          <div style={{ display: 'flex', gap: 14, marginTop: 6, flexWrap: 'wrap', fontSize: 11.5, color: '#9898B8' }}>
            {item.effort_weeks && <span>{item.effort_weeks}w effort</span>}
            {item.team?.length   && <span>Team: {item.team.join(', ')}</span>}
            {item.status         && <span>Status: {item.status}</span>}
          </div>
        </div>
        <Pill text={item.severity || item.priority || 'Medium'} color={color} bg={PRIORITY_BG[item.severity || item.priority] ?? 'rgba(49,130,206,0.1)'} />
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ShareViewPage() {
  const params = useParams();
  const token  = params?.token as string;

  const [data, setData]       = useState<any>(null);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied]   = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`${BACKEND}/api/share/view/${token}`)
      .then(async res => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load');
        setData(json);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [token]);

  function copyLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F4F5F9' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 36, height: 36, border: '3px solid #E2E8F0', borderTopColor: '#5B4CF5', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
          <div style={{ fontSize: 13, color: '#9898B8' }}>Loading analysis…</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F4F5F9', padding: 32 }}>
        <div style={{
          textAlign: 'center', maxWidth: 420,
          background: '#fff', border: '1px solid rgba(30,30,80,0.09)', borderRadius: 18,
          padding: '48px 40px', boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#1C1C3C', marginBottom: 8 }}>Link unavailable</div>
          <div style={{ fontSize: 14, color: '#525270', lineHeight: 1.6 }}>{error}</div>
          <div style={{ marginTop: 24, fontSize: 12, color: '#9898B8', fontWeight: 600 }}>Powered by <span style={{ color: '#5B4CF5' }}>ProdAI</span></div>
        </div>
      </div>
    );
  }

  const { analysis, viewCount, expiresAt } = data;
  const r    = analysis?.result ?? {};
  const recs: any[] = analysis?.recommendations ?? [];
  const roadmap: any[] = Array.isArray(analysis?.roadmap) ? analysis.roadmap : [];
  const maxScore = recs.length ? Math.max(...recs.map((r: any) => r.rice_score ?? 0)) : 0;

  return (
    <div style={{ minHeight: '100vh', background: '#F4F5F9', fontFamily: "'Inter', system-ui, sans-serif", WebkitFontSmoothing: 'antialiased' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:translateY(0) } }
        .fade-up { animation: fadeUp 0.4s ease forwards }
      `}</style>

      {/* Nav */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(30,30,80,0.09)',
        padding: '0 32px', height: 54,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(135deg,#5B4CF5,#7C70F7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <span style={{ fontWeight: 700, fontSize: 14, color: '#1C1C3C' }}>ProdAI</span>
          <span style={{ color: '#CBD5E0', fontSize: 15 }}>·</span>
          <span style={{ fontSize: 13, color: '#9898B8' }}>Shared Analysis</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', gap: 10, fontSize: 12, color: '#9898B8' }}>
            <span>{viewCount} view{viewCount !== 1 ? 's' : ''}</span>
            <span>·</span>
            <span>Expires {fmtShort(expiresAt)}</span>
          </div>
          <button
            onClick={copyLink}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '7px 16px', borderRadius: 8, fontSize: 12, fontWeight: 600,
              background: copied ? '#38A169' : '#5B4CF5', color: '#fff',
              border: 'none', cursor: 'pointer', transition: 'background 0.2s',
            }}
          >
            {copied ? '✓ Copied!' : 'Copy link'}
          </button>
        </div>
      </div>

      {/* Hero */}
      <div style={{
        background: 'linear-gradient(135deg,#1C1C3C 0%,#2D2B6E 50%,#3D2B8F 100%)',
        padding: '56px 32px 44px', textAlign: 'center',
      }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 7,
          background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: 100, padding: '4px 14px', marginBottom: 18,
          fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)',
        }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#7C70F7', display: 'inline-block' }} />
          Product Analysis Report
        </div>
        <h1 style={{ fontSize: 'clamp(22px,4vw,36px)', fontWeight: 800, color: '#fff', margin: '0 0 10px', letterSpacing: '-0.03em' }}>
          {analysis.name}
        </h1>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', marginBottom: 28 }}>
          {analysis.analysisType?.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())} · Analysed {fmt(analysis.createdAt)}
        </div>
        {/* Stats row */}
        <div style={{ display: 'inline-flex', gap: 32, flexWrap: 'wrap', justifyContent: 'center' }}>
          {[
            { label: 'Recommendations', value: recs.length },
            { label: 'Top RICE Score', value: maxScore || '—' },
            { label: 'Views', value: viewCount },
            ...(r.sentiment_breakdown ? [{ label: 'Feedback Points', value: Object.values(r.sentiment_breakdown as Record<string, number>).reduce((a, b) => a + b, 0) }] : []),
          ].map(({ label, value }) => (
            <div key={label} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#fff', letterSpacing: '-0.04em', lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 4, fontWeight: 600, letterSpacing: '0.04em' }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Body */}
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 32px 80px' }} className="fade-up">

        {/* Summary */}
        {r.summary && (
          <Section title="Analysis Summary" icon="📋">
            <div style={{
              background: '#fff', border: '1px solid rgba(30,30,80,0.09)', borderRadius: 12,
              padding: '20px 24px', lineHeight: 1.75, fontSize: 14, color: '#525270',
              borderLeft: '4px solid #5B4CF5',
              boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
            }}>
              {r.summary}
            </div>
          </Section>
        )}

        {/* Sentiment */}
        {r.sentiment_breakdown && (
          <Section title="Sentiment Breakdown" icon="📊">
            <Card>
              <SentimentBar {...r.sentiment_breakdown} />
            </Card>
          </Section>
        )}

        {/* Urgent items */}
        {r.urgent_items?.length > 0 && (
          <Section title="Urgent Items" icon="🚨">
            <div style={{
              background: 'rgba(229,62,62,0.07)', border: '1px solid rgba(229,62,62,0.2)',
              borderRadius: 10, padding: '14px 18px',
            }}>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {r.urgent_items.map((item: string, i: number) => (
                  <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#C53030' }}>
                    <span style={{ flexShrink: 0 }}>▸</span>{item}
                  </li>
                ))}
              </ul>
            </div>
          </Section>
        )}

        {/* Key themes + pain points + features + insights — 2-col grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 32 }}>
          {r.key_themes?.length > 0 && (
            <Card>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#5B4CF5', marginBottom: 10 }}>Key Themes</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {r.key_themes.map((t: string, i: number) => (
                  <span key={i} style={{ fontSize: 12, fontWeight: 600, background: 'rgba(91,76,245,0.08)', color: '#5B4CF5', border: '1px solid rgba(91,76,245,0.15)', padding: '4px 10px', borderRadius: 100 }}>{t}</span>
                ))}
              </div>
            </Card>
          )}
          {r.top_pain_points?.length > 0 && (
            <Card>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#E53E3E', marginBottom: 10 }}>Top Pain Points</div>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {r.top_pain_points.map((p: any, i: number) => (
                  <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#525270', lineHeight: 1.5 }}>
                    <span style={{ color: '#E53E3E', flexShrink: 0 }}>▸</span>
                    {typeof p === 'string' ? p : (p.issue || p.title || JSON.stringify(p))}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {r.top_feature_requests?.length > 0 && (
            <Card>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#38A169', marginBottom: 10 }}>Feature Requests</div>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {r.top_feature_requests.map((f: string, i: number) => (
                  <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#525270' }}>
                    <span style={{ color: '#38A169', flexShrink: 0 }}>▸</span>{f}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {r.strategic_insights?.length > 0 && (
            <Card>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#D97706', marginBottom: 10 }}>Strategic Insights</div>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {r.strategic_insights.map((s: string, i: number) => (
                  <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#525270' }}>
                    <span style={{ color: '#D97706', flexShrink: 0 }}>▸</span>{s}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        {/* Impact tiers */}
        {r.impact_tiers && (
          <Section title="Impact Tiers" icon="🎯">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              {[
                { key: 'tier1_critical', label: 'Tier 1 — Critical', color: '#E53E3E', bg: 'rgba(229,62,62,0.07)' },
                { key: 'tier2_high',     label: 'Tier 2 — High',     color: '#DD6B20', bg: 'rgba(221,107,32,0.07)' },
                { key: 'tier3_medium',   label: 'Tier 3 — Medium',   color: '#3182CE', bg: 'rgba(49,130,206,0.07)' },
                { key: 'tier4_low',      label: 'Tier 4 — Low',      color: '#38A169', bg: 'rgba(56,161,105,0.07)' },
              ].map(({ key, label, color, bg }) => {
                const items: string[] = r.impact_tiers[key] ?? [];
                if (!items.length) return null;
                return (
                  <div key={key} style={{ background: bg, border: `1px solid ${color}25`, borderRadius: 10, padding: '12px 14px' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color, marginBottom: 8 }}>{label}</div>
                    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {items.map((item, i) => (
                        <li key={i} style={{ fontSize: 12, color: '#525270', display: 'flex', gap: 6 }}>
                          <span style={{ color, flexShrink: 0 }}>•</span>{item}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </Section>
        )}

        {/* Recommendations */}
        {recs.length > 0 && (
          <Section title={`Recommendations (${recs.length} RICE-scored)`} icon="🏆">
            {/* Leaderboard */}
            <Card style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#5B4CF5', marginBottom: 12 }}>RICE Leaderboard</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recs.map((rec: any, i: number) => {
                  const score = rec.rice_score ?? 0;
                  const w = maxScore > 0 ? Math.min(score / maxScore * 100, 100) : 0;
                  const color = SEVERITY_COLOR[rec.severity || rec.priority] ?? '#3182CE';
                  return (
                    <div key={i}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 12 }}>
                        <span style={{ fontWeight: 600, color: '#525270' }}>{rec.feature || rec.title}</span>
                        <span style={{ fontWeight: 700, color }}>{score}</span>
                      </div>
                      <div style={{ height: 6, background: '#EDF2F7', borderRadius: 100, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${w}%`, background: color, borderRadius: 100, transition: 'width 1s' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
            {/* Full cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recs.map((rec: any, i: number) => (
                <RecommendationCard key={i} rec={rec} rank={(rec.rank ?? i + 1)} />
              ))}
            </div>
          </Section>
        )}

        {/* Roadmap */}
        {roadmap.length > 0 && (
          <Section title={`Product Roadmap (${roadmap.length} items)`} icon="🗺️">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {roadmap.map((item: any, i: number) => (
                <RoadmapRow key={i} item={item} />
              ))}
            </div>
          </Section>
        )}

        {/* Critical issues */}
        {r.critical_issues?.length > 0 && (
          <Section title="Critical Issues" icon="⚠️">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {r.critical_issues.map((issue: string, i: number) => (
                <div key={i} style={{
                  background: 'rgba(229,62,62,0.06)', border: '1px solid rgba(229,62,62,0.18)',
                  borderRadius: 10, padding: '10px 14px', fontSize: 13, color: '#C53030',
                  display: 'flex', gap: 8,
                }}>
                  <span style={{ flexShrink: 0 }}>⚡</span>{issue}
                </div>
              ))}
            </div>
          </Section>
        )}
      </div>

      {/* Footer */}
      <div style={{
        borderTop: '1px solid rgba(30,30,80,0.09)', background: '#fff',
        padding: '24px 32px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8,
      }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#9898B8' }}>
          Powered by <span style={{ color: '#5B4CF5' }}>ProdAI</span>
        </div>
        <div style={{ fontSize: 12, color: '#9898B8' }}>
          Report generated {fmt(analysis.createdAt)} · {viewCount} view{viewCount !== 1 ? 's' : ''}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import type { OutcomeTracking, OutcomeMetric } from '@/lib/types';
import PlanGate from '@/components/PlanGate';

const STATUS_CONFIG: Record<OutcomeTracking['status'], { label: string; color: string; bg: string }> = {
  deployed:   { label: 'Deployed',   color: 'var(--amber)', bg: 'var(--amber-dim)' },
  measuring:  { label: 'Measuring',  color: 'var(--accent)', bg: 'var(--accent-dim)' },
  verified:   { label: 'Verified',   color: 'var(--green)', bg: 'var(--green-dim)' },
};

function emptyMetric(): OutcomeMetric {
  return { metric: '', before: '', after: '', change_summary: '' };
}

function newOutcome(): OutcomeTracking {
  return {
    id: crypto.randomUUID(),
    feature_name: '',
    issue_description: '',
    deployed_at: new Date().toISOString().split('T')[0],
    status: 'deployed',
    metrics: [emptyMetric()],
    summary: '',
    verified: false,
  };
}

export default function TabOutcome() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<OutcomeTracking | null>(null);
  const [form, setForm] = useState<OutcomeTracking>(newOutcome());
  const [expanded, setExpanded] = useState<string | null>(null);

  const outcomes = state.outcomeTracking;

  function openAdd() {
    setForm(newOutcome());
    setEditTarget(null);
    setShowForm(true);
  }

  function openEdit(o: OutcomeTracking) {
    setForm({ ...o, metrics: o.metrics.length ? o.metrics : [emptyMetric()] });
    setEditTarget(o);
    setShowForm(true);
  }

  function save() {
    if (!form.feature_name.trim()) return;
    if (editTarget) {
      dispatch({ type: 'UPDATE_OUTCOME', outcome: form });
    } else {
      dispatch({ type: 'ADD_OUTCOME', outcome: { ...form, id: crypto.randomUUID() } });
    }
    setShowForm(false);
  }

  function updateMetric(i: number, field: keyof OutcomeMetric, val: string) {
    const metrics = form.metrics.map((m, idx) => idx === i ? { ...m, [field]: val } : m);
    setForm(f => ({ ...f, metrics }));
  }

  function addMetricRow() {
    setForm(f => ({ ...f, metrics: [...f.metrics, emptyMetric()] }));
  }

  function removeMetricRow(i: number) {
    setForm(f => ({ ...f, metrics: f.metrics.filter((_, idx) => idx !== i) }));
  }

  const verified = outcomes.filter(o => o.status === 'verified').length;
  const measuring = outcomes.filter(o => o.status === 'measuring').length;
  const deployed = outcomes.filter(o => o.status === 'deployed').length;

  return (
    <PlanGate feature="Outcome Tracking">
    <div className="animate-fade-up">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
          {state.recommendations.length > 0 && (
            <button
              onClick={() => router.push('/dashboard/canvas')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                fontSize: 12, color: 'var(--text-muted)', background: 'none',
                border: '1px solid var(--border-default)', borderRadius: 7,
                padding: '4px 11px', cursor: 'pointer', fontFamily: 'var(--font-body)',
                transition: 'all 0.13s',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLButtonElement).style.color = 'var(--accent)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--accent-border)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)';
              }}
            >
              ← Back to canvas
            </button>
          )}
          <h1 style={{ margin: 0 }}>Outcome Tracking</h1>
        </div>
        <p>Close the loop — track issue → fix → measured result. Your biggest future moat.</p>
      </div>

      {/* KPI row */}
      {outcomes.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 24 }}>
          {[
            { label: 'Verified Fixes', val: verified, color: 'var(--green)' },
            { label: 'Measuring',      val: measuring, color: 'var(--accent)' },
            { label: 'Just Deployed',  val: deployed,  color: 'var(--amber)' },
          ].map(k => (
            <div key={k.label} className="card" style={{ textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: k.color, opacity: 0.7 }} />
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 800, color: k.color, letterSpacing: '-0.03em', lineHeight: 1 }}>{k.val}</div>
              <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginTop: 6 }}>{k.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Add button */}
      <div style={{ marginBottom: 20 }}>
        <button className="btn-primary" onClick={openAdd}>
          + Log Outcome
        </button>
      </div>

      {/* Empty state */}
      {outcomes.length === 0 && !showForm && (
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>No outcomes tracked yet</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              After deploying a fix, log the before/after metrics here to close the loop and measure real impact.
            </div>
          </div>
        </div>
      )}

      {/* Log / Edit form */}
      {showForm && (
        <div className="card" style={{ marginBottom: 24, borderLeft: '3px solid var(--accent)' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', marginBottom: 16, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {editTarget ? 'Edit Outcome' : 'Log New Outcome'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <div>
              <label className="label">Feature / Fix Name *</label>
              <input className="input" placeholder="e.g. Checkout Timeout Fix" value={form.feature_name}
                onChange={e => setForm(f => ({ ...f, feature_name: e.target.value }))} />
            </div>
            <div>
              <label className="label">Deployed Date</label>
              <input className="input" type="date" value={form.deployed_at}
                onChange={e => setForm(f => ({ ...f, deployed_at: e.target.value }))} />
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label className="label">Issue Description</label>
            <input className="input" placeholder="What was broken before this fix?" value={form.issue_description}
              onChange={e => setForm(f => ({ ...f, issue_description: e.target.value }))} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <div>
              <label className="label">Status</label>
              <select className="select" value={form.status}
                onChange={e => setForm(f => ({ ...f, status: e.target.value as OutcomeTracking['status'] }))}>
                <option value="deployed">Deployed</option>
                <option value="measuring">Measuring</option>
                <option value="verified">Verified</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 2 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={form.verified}
                  onChange={e => setForm(f => ({ ...f, verified: e.target.checked }))}
                  style={{ width: 15, height: 15, accentColor: 'var(--green)' }} />
                Mark as verified by metrics
              </label>
            </div>
          </div>

          {/* Metrics table */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: 8 }}>
              Before / After Metrics
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 2fr auto', gap: 6, marginBottom: 6 }}>
              {['Metric', 'Before', 'After', 'Change Summary', ''].map(h => (
                <div key={h} style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</div>
              ))}
            </div>
            {form.metrics.map((m, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 2fr auto', gap: 6, marginBottom: 6 }}>
                <input className="input" style={{ padding: '6px 10px' }} placeholder="Checkout completion rate" value={m.metric}
                  onChange={e => updateMetric(i, 'metric', e.target.value)} />
                <input className="input" style={{ padding: '6px 10px' }} placeholder="68%" value={m.before}
                  onChange={e => updateMetric(i, 'before', e.target.value)} />
                <input className="input" style={{ padding: '6px 10px' }} placeholder="81%" value={m.after}
                  onChange={e => updateMetric(i, 'after', e.target.value)} />
                <input className="input" style={{ padding: '6px 10px' }} placeholder="+13pp improvement" value={m.change_summary}
                  onChange={e => updateMetric(i, 'change_summary', e.target.value)} />
                <button onClick={() => removeMetricRow(i)} style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--red)', fontSize: 16, padding: '0 4px',
                }}>×</button>
              </div>
            ))}
            <button onClick={addMetricRow} className="btn-secondary" style={{ fontSize: 12, marginTop: 4 }}>
              + Add metric row
            </button>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label className="label">Outcome Summary</label>
            <textarea className="input" rows={2} placeholder="e.g. Fix reduced checkout failures by 70%, recovered ~$12k/month in lost revenue."
              value={form.summary} onChange={e => setForm(f => ({ ...f, summary: e.target.value }))}
              style={{ resize: 'vertical' }} />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-primary" onClick={save} disabled={!form.feature_name.trim()}>
              {editTarget ? 'Update Outcome' : 'Save Outcome'}
            </button>
            <button className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Outcome cards */}
      {outcomes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {outcomes.map(o => {
            const sc = STATUS_CONFIG[o.status];
            const isOpen = expanded === o.id;
            return (
              <div key={o.id} style={{
                background: 'var(--bg-surface)',
                border: `1px solid ${isOpen ? 'var(--border-default)' : 'var(--border-subtle)'}`,
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                transition: 'border-color 0.15s',
              }}>
                {/* Header row */}
                <button style={{
                  width: '100%', textAlign: 'left', padding: '14px 18px',
                  display: 'flex', alignItems: 'center', gap: 12,
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontFamily: 'var(--font-body)',
                }} onClick={() => setExpanded(isOpen ? null : o.id)}>
                  {/* Verified tick */}
                  {o.verified && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round">
                      <circle cx="12" cy="12" r="10"/>
                      <polyline points="9 12 11 14 15 10"/>
                    </svg>
                  )}
                  <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', flex: 1 }}>{o.feature_name}</span>
                  <span style={{
                    fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 100,
                    background: sc.bg, color: sc.color,
                  }}>{sc.label}</span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', flexShrink: 0 }}>{o.deployed_at}</span>
                  <span style={{ fontSize: 9, color: 'var(--text-muted)', transition: 'transform 0.2s', display: 'inline-block', transform: isOpen ? 'rotate(180deg)' : 'none' }}>▼</span>
                </button>

                {/* Body */}
                {isOpen && (
                  <div style={{ padding: '0 18px 16px', borderTop: '1px solid var(--border-subtle)' }}>
                    {o.issue_description && (
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 12, marginBottom: 12, lineHeight: 1.55 }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Issue: </span>{o.issue_description}
                      </p>
                    )}

                    {/* Metrics table */}
                    {o.metrics.filter(m => m.metric).length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: 8 }}>
                          Before / After Metrics
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 2fr', gap: 0, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                          {['Metric', 'Before', 'After', 'Change'].map(h => (
                            <div key={h} style={{ padding: '6px 10px', background: 'var(--bg-elevated)', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border-subtle)' }}>{h}</div>
                          ))}
                          {o.metrics.filter(m => m.metric).map((m, i) => (
                            <>
                              <div key={`m-${i}`} style={{ padding: '8px 10px', fontSize: 12.5, color: 'var(--text-primary)', fontWeight: 600, borderBottom: i < o.metrics.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>{m.metric}</div>
                              <div key={`b-${i}`} style={{ padding: '8px 10px', fontSize: 12.5, color: 'var(--red)', borderBottom: i < o.metrics.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>{m.before}</div>
                              <div key={`a-${i}`} style={{ padding: '8px 10px', fontSize: 12.5, color: 'var(--green)', fontWeight: 700, borderBottom: i < o.metrics.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>{m.after}</div>
                              <div key={`c-${i}`} style={{ padding: '8px 10px', fontSize: 12, color: 'var(--text-secondary)', borderBottom: i < o.metrics.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>{m.change_summary}</div>
                            </>
                          ))}
                        </div>
                      </div>
                    )}

                    {o.summary && (
                      <div style={{
                        background: o.verified ? 'rgba(0,229,160,0.07)' : 'var(--bg-raised)',
                        border: `1px solid ${o.verified ? 'rgba(0,229,160,0.25)' : 'var(--border-subtle)'}`,
                        borderRadius: 8, padding: '10px 14px', marginBottom: 12,
                        fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55,
                      }}>
                        {o.verified && <span style={{ fontWeight: 700, color: 'var(--green)' }}>✓ Verified: </span>}
                        {o.summary}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn-secondary" style={{ fontSize: 12 }} onClick={() => openEdit(o)}>Edit</button>
                      <button
                        style={{ fontSize: 12, padding: '5px 14px', borderRadius: 8, border: '1px solid rgba(255,71,87,0.3)', background: 'transparent', color: 'var(--red)', cursor: 'pointer', fontFamily: 'var(--font-body)' }}
                        onClick={() => dispatch({ type: 'REMOVE_OUTCOME', id: o.id })}
                      >
                        Delete
                      </button>
                      {o.status !== 'verified' && (
                        <button className="btn-secondary" style={{ fontSize: 12, marginLeft: 'auto' }}
                          onClick={() => dispatch({ type: 'UPDATE_OUTCOME', outcome: { ...o, status: o.status === 'deployed' ? 'measuring' : 'verified', verified: o.status === 'measuring' } })}>
                          {o.status === 'deployed' ? 'Mark Measuring' : 'Mark Verified'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
    </PlanGate>
  );
}

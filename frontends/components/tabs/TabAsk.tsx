'use client';

import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import { aiApi } from '@/lib/api';
import { feedbackContextStr, buildAskSystemPrompt } from '@/lib/prompts';

const FREE_DAILY_LIMIT = 5;

function getTodayKey() {
  return `prodai_ai_count_${new Date().toDateString()}`;
}
function getDailyCount(): number {
  return parseInt(localStorage.getItem(getTodayKey()) || '0', 10);
}
function incrementDailyCount() {
  const key = getTodayKey();
  localStorage.setItem(key, String(getDailyCount() + 1));
}

const QUICK_QUESTIONS = [
  'What should we build next?',
  "What are users' biggest pain points?",
  'What do users say about performance?',
  'Which feedback is most urgent?',
];

export default function TabAsk() {
  const { state, dispatch } = useApp();
  const { isPro } = usePlan();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [dailyCount, setDailyCount] = useState(0);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const hasData = state.feedbackItems.length > 0 || state.jiraTickets.length > 0;
  const limitReached = !isPro && dailyCount >= FREE_DAILY_LIMIT;

  useEffect(() => {
    setDailyCount(getDailyCount());
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.chatHistory]);

  async function sendMessage(question: string) {
    if (!question.trim() || loading) return;
    if (limitReached) { setShowUpgrade(true); return; }

    setInput('');
    dispatch({ type: 'ADD_CHAT', message: { role: 'user', content: question } });

    const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
    const system = buildAskSystemPrompt(ctx);

    const messages = [
      { role: 'system', content: system },
      ...state.chatHistory.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content })),
      { role: 'user', content: question },
    ];

    setLoading(true);
    try {
      const { content } = await aiApi.chat(messages, 0.3);
      dispatch({ type: 'ADD_CHAT', message: { role: 'ai', content } });
      if (!isPro) { incrementDailyCount(); setDailyCount(getDailyCount()); }
    } catch (e: any) {
      const msg = e.message || '';
      if (!isPro && (msg.toLowerCase().includes('limit') || msg.toLowerCase().includes('upgrade'))) {
        setShowUpgrade(true);
      } else {
        dispatch({ type: 'ADD_CHAT', message: { role: 'ai', content: `Error: ${msg}` } });
      }
    } finally {
      setLoading(false);
    }
  }

  function downloadChat() {
    const text = state.chatHistory.map((m) => `**${m.role === 'user' ? 'You' : 'AI'}:** ${m.content}`).join('\n\n');
    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'discovery_chat.md'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="animate-fade-up" style={{ display: 'flex', flexDirection: 'column' }}>
      {showUpgrade && <UpgradeModal feature="Unlimited Ask AI" onClose={() => setShowUpgrade(false)} />}
      <div className="page-header">
        <h1>Ask Your Data</h1>
        <p>Every answer is grounded in your customer feedback — no hallucinations.</p>
      </div>

      {!isPro && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
          padding: '9px 14px', marginBottom: 12,
          background: limitReached ? 'rgba(255,71,87,0.06)' : 'var(--bg-surface)',
          border: `1px solid ${limitReached ? 'rgba(255,71,87,0.25)' : 'var(--border-subtle)'}`,
          borderRadius: 8,
        }}>
          <span style={{ fontSize: 12.5, color: limitReached ? 'var(--red)' : 'var(--text-muted)', fontWeight: 600 }}>
            {limitReached ? '🔒 Daily limit reached' : `${dailyCount} / ${FREE_DAILY_LIMIT} AI queries used today`}
          </span>
          {limitReached && (
            <button className="btn-primary" style={{ fontSize: 12, padding: '5px 12px', whiteSpace: 'nowrap' }}
              onClick={() => setShowUpgrade(true)}>
              Upgrade to Pro →
            </button>
          )}
        </div>
      )}

      {!hasData ? (
        <div className="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>No data loaded</div>
            <div style={{ fontSize: 13 }}>Add customer feedback in the <strong style={{ color: 'var(--accent)' }}>Input Data</strong> tab first.</div>
          </div>
        </div>
      ) : (
        <>
          {/* Chat messages */}
          <div style={{
            minHeight: 300, maxHeight: 480, overflowY: 'auto',
            display: 'flex', flexDirection: 'column', gap: 14,
            marginBottom: 16, paddingRight: 4,
          }}>
            {state.chatHistory.length === 0 ? (
              <div className="empty-state" style={{ padding: '48px 24px' }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Ask anything about your customers</div>
                  <div style={{ fontSize: 12 }}>Every answer is grounded in your uploaded feedback.</div>
                </div>
              </div>
            ) : (
              state.chatHistory.map((msg, i) => (
                <div key={i} style={{
                  display: 'flex',
                  justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  alignItems: 'flex-start',
                  gap: 10,
                }}>
                  {msg.role === 'ai' && (
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: 'var(--accent-dim)',
                      border: '1px solid var(--border-accent)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0, marginTop: 2,
                    }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                      </svg>
                    </div>
                  )}
                  <div style={{
                    maxWidth: '75%',
                    padding: '11px 15px',
                    borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    fontSize: 13.5,
                    lineHeight: 1.6,
                    whiteSpace: 'pre-wrap',
                    background: msg.role === 'user' ? 'var(--accent)' : 'var(--bg-raised)',
                    color: msg.role === 'user' ? 'var(--bg-base)' : 'var(--text-primary)',
                    border: msg.role === 'user' ? 'none' : '1px solid var(--border-subtle)',
                  }}>
                    {msg.content}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%',
                  background: 'var(--accent-dim)', border: '1px solid var(--border-accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                </div>
                <div style={{
                  background: 'var(--bg-raised)', border: '1px solid var(--border-subtle)',
                  borderRadius: '14px 14px 14px 4px', padding: '13px 16px',
                  display: 'flex', gap: 5, alignItems: 'center',
                }}>
                  {[0, 150, 300].map((delay) => (
                    <div key={delay} style={{
                      width: 6, height: 6, borderRadius: '50%',
                      background: 'var(--text-muted)',
                      animation: 'bounce 1s infinite',
                      animationDelay: `${delay}ms`,
                    }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick questions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 12 }}>
            {QUICK_QUESTIONS.map((q) => (
              <button key={q} onClick={() => sendMessage(q)}
                style={{
                  fontSize: 12, color: 'var(--text-secondary)',
                  background: 'var(--bg-raised)', border: '1px solid var(--border-default)',
                  borderRadius: 100, padding: '5px 12px', cursor: 'pointer',
                  transition: 'all 0.12s ease', fontFamily: 'var(--font-body)',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--accent)';
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-accent)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-secondary)';
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)';
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder={limitReached ? 'Upgrade to Pro to ask more questions' : 'e.g. What do users say about the onboarding flow?'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }}
              disabled={loading || limitReached}
            />
            <button className="btn-primary" onClick={() => sendMessage(input)} disabled={loading || !input.trim() || limitReached}
              style={{ paddingLeft: 20, paddingRight: 20 }}>
              Send
            </button>
            {state.chatHistory.length > 0 && (
              <button className="btn-secondary" onClick={() => dispatch({ type: 'CLEAR_CHAT' })}>Clear</button>
            )}
          </div>

          {state.chatHistory.length > 0 && (
            <button className="btn-ghost" style={{ fontSize: 12, marginTop: 8, alignSelf: 'flex-start' }} onClick={downloadChat}>
              Export chat as .md
            </button>
          )}
        </>
      )}
    </div>
  );
}

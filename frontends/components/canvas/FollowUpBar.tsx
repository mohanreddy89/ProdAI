'use client';

import { useState, useRef, useEffect } from 'react';

const SLASH_COMMANDS = [
  { cmd: '/prd',     label: 'Generate PRD',         desc: 'Create a full Product Requirements Document' },
  { cmd: '/stories', label: 'Generate user stories', desc: 'Write user stories for the top priority'     },
  { cmd: '/jira',    label: 'Push to Jira',          desc: 'Push all generated tickets to Jira'           },
] as const;

interface Props {
  leftOffset: number;
  rightOffset: number;
  loading: boolean;
  onSubmit: (text: string) => void;
  /** Optional confirmation chip to show above the bar */
  confirmation?: {
    label: string;
    onConfirm: () => void;
    onDismiss: () => void;
  } | null;
}

export default function FollowUpBar({ leftOffset, rightOffset, loading, onSubmit, confirmation }: Props) {
  const [value,    setValue]    = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [menuIdx,  setMenuIdx]  = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Show slash menu when value starts with "/" and no space yet
  useEffect(() => {
    const show = value.startsWith('/') && !value.includes(' ') && value.length <= 9;
    setShowMenu(show);
    if (show) setMenuIdx(0);
  }, [value]);

  const filtered = SLASH_COMMANDS.filter(s =>
    s.cmd.startsWith(value.toLowerCase()),
  );

  function submit(text?: string) {
    const trimmed = (text ?? value).trim();
    if (!trimmed || loading) return;
    setValue('');
    setShowMenu(false);
    onSubmit(trimmed);
  }

  function selectCmd(cmd: string) {
    setValue('');
    setShowMenu(false);
    onSubmit(cmd);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (showMenu && filtered.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMenuIdx(i => (i + 1) % filtered.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMenuIdx(i => (i - 1 + filtered.length) % filtered.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && showMenu)) {
        e.preventDefault();
        selectCmd(filtered[menuIdx]?.cmd ?? value);
        return;
      }
      if (e.key === 'Escape') {
        setShowMenu(false);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
  }

  return (
    <div style={{
      position: 'fixed', bottom: 0,
      left: leftOffset, right: rightOffset,
      zIndex: 200,
      transition: 'left 0.25s cubic-bezier(0.4,0,0.2,1), right 0.25s cubic-bezier(0.4,0,0.2,1)',
    }}>

      {/* ── Confirmation chip ─────────────────────────────────────────────── */}
      {confirmation && (
        <div style={{
          background: '#fff',
          borderTop: '0.5px solid #E5E7EB',
          padding: '10px 48px',
          display: 'flex', alignItems: 'center', gap: 12,
          fontSize: 13,
        }}>
          <span style={{ color: '#374151', fontWeight: 500 }}>{confirmation.label}</span>
          <button
            onClick={confirmation.onConfirm}
            style={{
              background: '#6C63FF', color: '#fff', border: 'none',
              borderRadius: 6, padding: '5px 14px',
              fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'var(--font-body)',
            }}
          >
            Yes →
          </button>
          <button
            onClick={confirmation.onDismiss}
            style={{
              background: 'none', color: '#6B7280', border: '0.5px solid #E5E7EB',
              borderRadius: 6, padding: '5px 14px',
              fontSize: 12.5, cursor: 'pointer',
              fontFamily: 'var(--font-body)',
            }}
          >
            Just answer instead
          </button>
        </div>
      )}

      {/* ── Input row ─────────────────────────────────────────────────────── */}
      <div style={{
        height: 64,
        background: '#fff',
        borderTop: '0.5px solid #E5E7EB',
        display: 'flex', alignItems: 'center',
        padding: '0 48px',
        gap: 12,
        position: 'relative',
      }}>

        {/* Slash autocomplete dropdown */}
        {showMenu && filtered.length > 0 && (
          <div style={{
            position: 'absolute', bottom: '100%', left: 48, marginBottom: 4,
            background: '#fff', border: '0.5px solid #E5E7EB',
            borderRadius: 10, boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
            minWidth: 320, overflow: 'hidden', zIndex: 300,
          }}>
            <div style={{
              padding: '7px 14px 4px',
              fontSize: 10, fontWeight: 700, color: '#9CA3AF',
              letterSpacing: '0.07em', textTransform: 'uppercase',
            }}>
              Commands
            </div>
            {filtered.map((s, i) => (
              <button
                key={s.cmd}
                onClick={() => selectCmd(s.cmd)}
                onMouseEnter={() => setMenuIdx(i)}
                style={{
                  width: '100%', textAlign: 'left',
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '9px 14px',
                  background: i === menuIdx ? '#F5F3FF' : 'transparent',
                  border: 'none', cursor: 'pointer',
                  fontFamily: 'var(--font-body)',
                  transition: 'background 0.1s',
                }}
              >
                <span style={{
                  fontSize: 13, fontWeight: 700, color: '#6C63FF',
                  fontFamily: 'monospace', minWidth: 72, flexShrink: 0,
                }}>
                  {s.cmd}
                </span>
                <span style={{ fontSize: 12.5, color: '#374151', fontWeight: 500, flex: 1 }}>
                  {s.label}
                </span>
                <span style={{ fontSize: 11.5, color: '#9CA3AF', flexShrink: 0 }}>
                  {s.desc}
                </span>
              </button>
            ))}
            <div style={{ padding: '5px 14px 8px', fontSize: 11, color: '#9CA3AF' }}>
              ↑↓ navigate · Tab or ↵ select · Esc dismiss
            </div>
          </div>
        )}

        <input
          ref={inputRef}
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a follow-up, move items, or type / for commands…"
          style={{
            flex: 1,
            border: '0.5px solid #E5E7EB',
            borderRadius: 8,
            padding: '10px 14px',
            fontSize: 14,
            background: '#F9FAFB',
            color: '#374151',
            outline: 'none',
            fontFamily: 'var(--font-body)',
            transition: 'border-color 0.15s, background 0.15s, box-shadow 0.15s',
          }}
          onFocus={e => {
            e.currentTarget.style.borderColor = '#6C63FF';
            e.currentTarget.style.background = '#fff';
            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(108,99,255,0.1)';
          }}
          onBlur={e => {
            e.currentTarget.style.borderColor = '#E5E7EB';
            e.currentTarget.style.background = '#F9FAFB';
            e.currentTarget.style.boxShadow = 'none';
          }}
        />
        <button
          onClick={() => submit()}
          disabled={!value.trim() || loading}
          style={{
            background: (!value.trim() || loading) ? '#C4C2F0' : '#6C63FF',
            color: '#fff',
            border: 'none',
            borderRadius: 8,
            padding: '10px 16px',
            fontSize: 13,
            fontWeight: 700,
            cursor: (!value.trim() || loading) ? 'default' : 'pointer',
            fontFamily: 'var(--font-body)',
            display: 'flex', alignItems: 'center', gap: 6,
            transition: 'background 0.15s',
            flexShrink: 0,
          }}
        >
          {loading && <span className="spinner" style={{ width: 11, height: 11, borderTopColor: '#fff' }} />}
          Send →
        </button>
      </div>
    </div>
  );
}

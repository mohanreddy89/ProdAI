'use client';

import { useState } from 'react';

interface Props {
  leftOffset: number;
  rightOffset: number;
  loading: boolean;
  onSubmit: (text: string) => void;
}

export default function FollowUpBar({ leftOffset, rightOffset, loading, onSubmit }: Props) {
  const [value, setValue] = useState('');

  function submit() {
    const trimmed = value.trim();
    if (!trimmed || loading) return;
    setValue('');
    onSubmit(trimmed);
  }

  return (
    <div style={{
      position: 'fixed', bottom: 0,
      left: leftOffset, right: rightOffset,
      height: 64,
      background: '#fff',
      borderTop: '0.5px solid #E5E7EB',
      display: 'flex', alignItems: 'center',
      padding: '0 48px',
      gap: 12,
      zIndex: 200,
      transition: 'left 0.25s cubic-bezier(0.4,0,0.2,1), right 0.25s cubic-bezier(0.4,0,0.2,1)',
    }}>
      <input
        value={value}
        onChange={e => setValue(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
        }}
        placeholder='Ask a follow-up, move items, or type a command…'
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
        onClick={submit}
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
  );
}

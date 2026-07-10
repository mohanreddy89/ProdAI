'use client';

type SectionKey = 'build-first' | 'then-build' | 'next-sprint' | 'later';

const SECTION_COLORS: Record<SectionKey, string> = {
  'build-first': '#DC2626',
  'then-build':  '#EA580C',
  'next-sprint': '#CA8A04',
  'later':       '#6B7280',
};

interface Props {
  sectionKey: SectionKey;
  label: string;
  isDropTarget?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

export default function SectionDivider({
  sectionKey, label, isDropTarget, onDragOver, onDrop,
}: Props) {
  const color = SECTION_COLORS[sectionKey];

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        margin: '24px 0 16px',
        padding: isDropTarget ? '6px 0' : '0',
        borderRadius: isDropTarget ? 6 : 0,
        background: isDropTarget ? 'rgba(108,99,255,0.04)' : 'transparent',
        transition: 'background 0.15s',
      }}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div style={{ flex: 1, height: '0.5px', background: '#E5E7EB' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <span style={{
          width: 6, height: 6, borderRadius: '50%',
          background: color, flexShrink: 0,
        }} />
        <span style={{
          fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: '#9CA3AF',
        }}>
          {label}
        </span>
      </div>
      <div style={{ flex: 1, height: '0.5px', background: '#E5E7EB' }} />
    </div>
  );
}

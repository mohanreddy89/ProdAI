/* Canvas route gets its own layout with no sidebar — the left panel handles navigation */
export default function CanvasLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

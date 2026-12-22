export default function Loading() {
  return (
    <div className="fixed inset-0 flex flex-col" style={{ background: "var(--bg-canvas)" }}>
      <div className="glass-strong h-11 shrink-0 animate-pulse rounded-none" />
      <div className="flex-1" />
    </div>
  );
}

"use client";

import type { LucideIcon } from "lucide-react";

export interface Stat {
  label: string;
  value: string;
  sub: string;
  icon: LucideIcon;
}

export default function StatCards({ stats }: { stats: Stat[] }) {
  return (
    <div className="fade-up mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" style={{ animationDelay: "40ms" }}>
      {stats.map(({ label, value, sub, icon: Icon }) => (
        <div key={label} className="glass-panel rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl text-accent" style={{ background: "var(--accent-soft)" }}>
              <Icon size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-ink">{value}</div>
          <div className="mt-2 truncate text-xs text-ink-2" suppressHydrationWarning>{sub}</div>
        </div>
      ))}
    </div>
  );
}

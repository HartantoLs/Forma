"use client";

import Link from "next/link";
import { Lock, LockOpen, Pencil, Pin, PlayCircle } from "lucide-react";
import type { ToolMetadata } from "@/types/tool";
import { formatBytes, getAccent, getIcon, timeAgo } from "@/lib/ui";

interface Props {
  tool: ToolMetadata;
  view: "grid" | "list";
  isAdmin: boolean;
  onTogglePin: (tool: ToolMetadata) => void;
  onToggleLock: (tool: ToolMetadata) => void;
}

function IconBadge({ tool, size }: { tool: ToolMetadata; size: number }) {
  const Icon = getIcon(tool.icon);
  const a = getAccent(tool.accent);
  return (
    <span
      className="squircle-icon relative flex shrink-0 items-center justify-center rounded-2xl text-white"
      style={{ width: size, height: size, background: a.gradient, ["--glow" as string]: a.glow }}
    >
      <Icon size={size * 0.46} strokeWidth={2} />
      {tool.is_locked && (
        <span className="absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full text-ink" style={{ background: "var(--bg-glass-strong)", border: "1px solid var(--border-outline)" }}>
          <Lock size={10} />
        </span>
      )}
    </span>
  );
}

function Actions({ tool, isAdmin, onTogglePin, onToggleLock }: Omit<Props, "view">) {
  if (!isAdmin) {
    return tool.is_pinned ? <Pin size={15} className="fill-current text-accent" aria-label="Pinned" /> : null;
  }
  const hover = "opacity-0 focus:opacity-100 group-hover:opacity-100";
  return (
    <div className="relative z-10 flex items-center gap-0.5">
      <Link href={`/tools/${tool.id}/edit`} className={`icon-btn h-8 w-8 ${hover}`} aria-label="Edit"><Pencil size={15} /></Link>
      <button
        type="button" onClick={() => onToggleLock(tool)}
        className={`icon-btn h-8 w-8 ${tool.is_locked ? "text-accent" : hover}`}
        aria-label={tool.is_locked ? "Unlock" : "Lock"} title={tool.is_locked ? "Locked: admins only. Click to unlock" : "Lock (admins only)"}
      >
        {tool.is_locked ? <Lock size={15} /> : <LockOpen size={15} />}
      </button>
      <button
        type="button" onClick={() => onTogglePin(tool)}
        className={`icon-btn h-8 w-8 ${tool.is_pinned ? "text-accent" : hover}`}
        aria-label={tool.is_pinned ? "Unpin" : "Pin"}
      >
        <Pin size={15} className={tool.is_pinned ? "fill-current" : ""} />
      </button>
    </div>
  );
}

export default function ToolCard({ tool, view, isAdmin, onTogglePin, onToggleLock }: Props) {
  const link = <Link href={`/tools/${tool.id}`} className="absolute inset-0 z-0 rounded-3xl" aria-label={`Open ${tool.title}`} />;
  const actions = <Actions tool={tool} isAdmin={isAdmin} onTogglePin={onTogglePin} onToggleLock={onToggleLock} />;

  if (view === "list") {
    return (
      <div className="glass-card group relative flex items-center gap-4 rounded-2xl p-3.5 pr-4">
        {link}
        <IconBadge tool={tool} size={44} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-bold text-ink">{tool.title}</div>
          <div className="truncate text-[13px] text-ink-2">{tool.description || "No description"}</div>
        </div>
        <span className="hidden rounded-full px-2.5 py-1 text-xs font-semibold text-ink-2 sm:inline" style={{ background: "var(--bg-subtle)" }}>{tool.category}</span>
        <span className="hidden w-20 text-right font-mono text-xs text-ink-muted md:inline">{formatBytes(tool.file_size_bytes)}</span>
        <span className="hidden w-20 text-right text-xs text-ink-muted md:inline" suppressHydrationWarning>{timeAgo(tool.last_opened_at)}</span>
        {actions}
      </div>
    );
  }

  return (
    <div className="glass-card group relative flex min-h-[188px] flex-col rounded-3xl p-5">
      {link}
      <div className="flex items-start justify-between">
        <IconBadge tool={tool} size={48} />
        {actions}
      </div>
      <h3 className="mt-4 truncate text-base font-bold text-ink">{tool.title}</h3>
      <p className="line-clamp-2 mt-1 min-h-[2.5rem] text-[13px] leading-relaxed text-ink-2">{tool.description || "No description"}</p>
      <div className="mt-auto flex items-center justify-between pt-4 text-xs text-ink-muted">
        <span className="rounded-full px-2.5 py-1 font-semibold text-ink-2" style={{ background: "var(--bg-subtle)" }}>{tool.category}</span>
        <span className="flex items-center gap-3 font-mono">
          <span className="flex items-center gap-1"><PlayCircle size={12} />{tool.open_count}</span>
          <span>{formatBytes(tool.file_size_bytes)}</span>
        </span>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search, type LucideIcon } from "lucide-react";
import type { ToolMetadata } from "@/types/tool";
import { getAccent, getIcon } from "@/lib/ui";

export interface PaletteAction {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
}

interface Item {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  gradient?: string;
  run: () => void;
}

interface Props {
  open: boolean;
  onClose: () => void;
  tools: ToolMetadata[];
  actions: PaletteAction[];
}

export default function CommandPalette({ open, onClose, tools, actions }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const toolItems: Item[] = tools
      .filter((t) => !q || `${t.title} ${t.category} ${t.description ?? ""} ${t.tags.join(" ")}`.toLowerCase().includes(q))
      .slice(0, 8)
      .map((t) => ({
        id: t.id,
        label: t.title,
        hint: t.category,
        icon: getIcon(t.icon),
        gradient: getAccent(t.accent).gradient,
        run: () => router.push(`/tools/${t.id}`),
      }));
    const actionItems: Item[] = actions
      .filter((a) => !q || a.label.toLowerCase().includes(q))
      .map((a) => ({ id: a.id, label: a.label, hint: "Action", icon: a.icon, run: a.run }));
    return [...toolItems, ...actionItems];
  }, [query, tools, actions, router]);

  useEffect(() => setIndex(0), [query]);

  if (!open) return null;

  const choose = (item?: Item) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); choose(items[index]); }
    else if (e.key === "Escape") onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/50 px-4 pt-[14vh] backdrop-blur-sm" onClick={onClose}>
      <div className="glass-strong pop w-full max-w-xl overflow-hidden rounded-3xl" onClick={(e) => e.stopPropagation()} onKeyDown={onKey}>
        <div className="flex items-center gap-3 border-b px-5 py-4" style={{ borderColor: "var(--border-hairline)" }}>
          <Search size={18} className="text-ink-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools or run a command…"
            className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-muted"
          />
          <kbd className="rounded-md px-1.5 py-0.5 font-mono text-[11px] text-ink-muted" style={{ background: "var(--bg-subtle)" }}>ESC</kbd>
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {items.length === 0 && <div className="px-4 py-10 text-center text-sm text-ink-muted">No results</div>}
          {items.map((item, i) => {
            const Icon = item.icon;
            const active = i === index;
            return (
              <button
                key={item.id}
                onMouseEnter={() => setIndex(i)}
                onClick={() => choose(item)}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition"
                style={{ background: active ? "var(--accent-soft)" : "transparent" }}
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
                  style={{ background: item.gradient ?? "var(--bg-subtle)", color: item.gradient ? "#fff" : "var(--ink-secondary)" }}
                >
                  <Icon size={16} />
                </span>
                <span className="flex-1 truncate text-sm font-semibold text-ink">{item.label}</span>
                <span className="text-xs text-ink-muted">{item.hint}</span>
                {active && <CornerDownLeft size={14} className="text-ink-muted" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

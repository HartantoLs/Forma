import {
  BarChart3, Calculator, Calendar, Clock, Code2, Database, FileText, FolderOpen, Gamepad2,
  Globe, Image as ImageIcon, Lightbulb, ListChecks, Lock, Music, NotebookPen, Palette, Rocket,
  Sparkles, Terminal, Timer, Wallet, Wrench, Zap, type LucideIcon,
} from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles, calculator: Calculator, calendar: Calendar, clock: Clock, code: Code2,
  "file-text": FileText, wrench: Wrench, chart: BarChart3, palette: Palette, globe: Globe,
  lock: Lock, database: Database, terminal: Terminal, notebook: NotebookPen, wallet: Wallet,
  gamepad: Gamepad2, music: Music, image: ImageIcon, zap: Zap, rocket: Rocket,
  lightbulb: Lightbulb, timer: Timer, checklist: ListChecks, folder: FolderOpen,
};

export function getIcon(name: string): LucideIcon {
  return ICONS[name] ?? Sparkles;
}

export const ACCENTS: Record<string, { label: string; gradient: string; glow: string }> = {
  blue: { label: "Blue", gradient: "linear-gradient(135deg,#3B82F6,#2563EB)", glow: "rgba(37,99,235,.45)" },
  indigo: { label: "Indigo", gradient: "linear-gradient(135deg,#6366F1,#4F46E5)", glow: "rgba(79,70,229,.45)" },
  violet: { label: "Violet", gradient: "linear-gradient(135deg,#A78BFA,#7C3AED)", glow: "rgba(124,58,237,.45)" },
  cyan: { label: "Cyan", gradient: "linear-gradient(135deg,#22D3EE,#0EA5E9)", glow: "rgba(14,165,233,.45)" },
};

export function getAccent(name: string) {
  return ACCENTS[name] ?? ACCENTS.indigo;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "Never";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US");
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "tool";
}

export function titleFromFilename(name: string): string {
  return name.replace(/\.html?$/i, "").replace(/[-_]+/g, " ").trim() || "Untitled tool";
}

export const SANDBOX =
  "allow-scripts allow-forms allow-downloads allow-modals allow-popups allow-same-origin";

/** Hand-off of an uploaded file to /tools/new without a server round-trip. */
export const DRAFT_KEY = "forma-draft";

export function stashDraft(title: string, html: string): boolean {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ title, html }));
    return true;
  } catch {
    return false;
  }
}

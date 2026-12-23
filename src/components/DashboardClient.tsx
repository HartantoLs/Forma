"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownUp, Command, Download, FileUp, HardDriveDownload, LayoutGrid, List, LogOut, Moon,
  Plus, Search, UploadCloud, Loader2, Archive, Users, Lock, Layers, FolderTree, Activity, HardDrive,
} from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { ToolMetadata } from "@/types/tool";
import { createClient } from "@/lib/supabase/client";
import { exportBackup, importBackup, setLocked, setPinned } from "@/services/tools";
import { ACCENTS, formatBytes, stashDraft, timeAgo, titleFromFilename } from "@/lib/ui";
import StatCards, { type Stat } from "./StatCards";
import { toggleTheme } from "@/lib/theme";
import Aurora from "./Aurora";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import ToolCard from "./ToolCard";
import CommandPalette, { type PaletteAction } from "./CommandPalette";

type Sort = "updated" | "opened" | "popular" | "name";

// Loaded on demand: the 3D ring code is only fetched when someone picks that view.
const RingView = dynamic(() => import("./RingView"), {
  ssr: false,
  loading: () => <div className="glass-panel h-[420px] animate-pulse rounded-[2rem]" />,
});

const isHtml = (f: File) => /\.html?$/i.test(f.name);

interface Props {
  initialTools: ToolMetadata[];
  isAdmin: boolean;
  email: string;
}

export default function DashboardClient({ initialTools, isAdmin, email }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [tools, setTools] = useState(initialTools);
  const [category, setCategory] = useState("All");
  const [view, setView] = useState<"grid" | "list" | "ring">("grid");
  const last2d = useRef<"grid" | "list">("grid");
  const [sort, setSort] = useState<Sort>("updated");
  const [accent, setAccent] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const htmlInput = useRef<HTMLInputElement>(null);
  const jsonInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  useEffect(() => setTools(initialTools), [initialTools]);
  useEffect(() => {
    const saved = localStorage.getItem("forma-view");
    if (saved === "list" || saved === "grid") { setView(saved); last2d.current = saved; }
    else if (saved === "ring") setView("ring");
  }, []);

  const flash = useCallback((kind: "ok" | "err", text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 3500);
  }, []);

  /* ---------- upload → editor ---------- */
  const handleHtmlFile = useCallback(
    async (file: File) => {
      if (!isHtml(file)) return flash("err", "Only .html files are supported.");
      const html = await file.text();
      if (!stashDraft(titleFromFilename(file.name), html)) {
        return flash("err", "File is too large to hand off. Use New Tool and paste it instead.");
      }
      router.push("/tools/new?draft=1");
    },
    [router, flash],
  );

  /* ---------- global drag & drop ---------- */
  useEffect(() => {
    if (!isAdmin) return;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => { if (hasFiles(e)) { dragDepth.current++; setDragging(true); } };
    const leave = (e: DragEvent) => { if (hasFiles(e) && --dragDepth.current <= 0) { dragDepth.current = 0; setDragging(false); } };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const file = Array.from(e.dataTransfer?.files ?? []).find(isHtml);
      if (file) handleHtmlFile(file);
      else flash("err", "Drop an .html file.");
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [handleHtmlFile, flash, isAdmin]);

  /* ---------- Cmd/Ctrl+K ---------- */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  /* ---------- actions ---------- */
  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [supabase, router]);

  const togglePin = async (tool: ToolMetadata) => {
    const next = !tool.is_pinned;
    setTools((ts) => ts.map((t) => (t.id === tool.id ? { ...t, is_pinned: next } : t)));
    try {
      await setPinned(supabase, tool.id, next);
    } catch (e) {
      setTools((ts) => ts.map((t) => (t.id === tool.id ? { ...t, is_pinned: !next } : t)));
      flash("err", (e as Error).message);
    }
  };

  const toggleLock = async (tool: ToolMetadata) => {
    const next = !tool.is_locked;
    setTools((ts) => ts.map((t) => (t.id === tool.id ? { ...t, is_locked: next } : t)));
    try {
      await setLocked(supabase, tool.id, next);
      flash("ok", next ? `“${tool.title}” is now admin-only.` : `“${tool.title}” is visible to everyone.`);
    } catch (e) {
      setTools((ts) => ts.map((t) => (t.id === tool.id ? { ...t, is_locked: !next } : t)));
      flash("err", (e as Error).message);
    }
  };

  const doExport = async () => {
    setBackupOpen(false);
    setBusy(true);
    try {
      const backup = await exportBackup(supabase);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `forma-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      flash("ok", `Exported ${backup.tools.length} tools.`);
    } catch (e) {
      flash("err", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (file: File) => {
    setBusy(true);
    try {
      const n = await importBackup(supabase, JSON.parse(await file.text()));
      flash("ok", `Imported ${n} tools.`);
      router.refresh();
    } catch (e) {
      flash("err", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const paletteActions = useMemo<PaletteAction[]>(
    () => [
      ...(isAdmin
        ? [
            { id: "a-new", label: "New tool", icon: Plus, run: () => router.push("/tools/new") },
            { id: "a-upload", label: "Upload .html file", icon: FileUp, run: () => htmlInput.current?.click() },
            { id: "a-export", label: "Export JSON backup", icon: Download, run: doExport },
            { id: "a-users", label: "Manage users", icon: Users, run: () => router.push("/admin") },
          ]
        : []),
      { id: "a-theme", label: "Toggle theme", icon: Moon, run: toggleTheme },
      { id: "a-out", label: "Sign out", icon: LogOut, run: signOut },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [router, signOut, isAdmin],
  );

  /* ---------- derived ---------- */
  const categories = useMemo(() => Array.from(new Set(tools.map((t) => t.category))).sort(), [tools]);
  const hasPinned = tools.some((t) => t.is_pinned);
  const hasLocked = isAdmin && tools.some((t) => t.is_locked);

  const stats = useMemo<Stat[]>(() => {
    const locked = tools.filter((t) => t.is_locked).length;
    const pinned = tools.filter((t) => t.is_pinned).length;
    const opens = tools.reduce((n, t) => n + t.open_count, 0);
    const top = tools.reduce<ToolMetadata | null>((a, t) => (!a || t.open_count > a.open_count ? t : a), null);
    const counts = new Map<string, number>();
    tools.forEach((t) => counts.set(t.category, (counts.get(t.category) ?? 0) + 1));
    const topCat = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const latest = tools.reduce<string | null>((a, t) => (!a || t.updated_at > a ? t.updated_at : a), null);
    return [
      { label: "Projects", value: String(tools.length), sub: isAdmin ? `${locked} locked · ${pinned} pinned` : `${pinned} pinned`, icon: Layers },
      { label: "Categories", value: String(counts.size), sub: topCat ? `Most: ${topCat[0]} (${topCat[1]})` : "None yet", icon: FolderTree },
      { label: "Total opens", value: opens.toLocaleString("en-US"), sub: top && top.open_count > 0 ? `Top: ${top.title}` : "No opens yet", icon: Activity },
      { label: "Storage", value: formatBytes(tools.reduce((n, t) => n + t.file_size_bytes, 0)), sub: latest ? `Updated ${timeAgo(latest)}` : "Empty", icon: HardDrive },
    ];
  }, [tools, isAdmin]);

  const visible = useMemo(() => {
    let list = tools;
    if (category === "Pinned") list = list.filter((t) => t.is_pinned);
    else if (category === "Locked") list = list.filter((t) => t.is_locked);
    else if (category !== "All") list = list.filter((t) => t.category === category);
    if (accent) list = list.filter((t) => t.accent === accent);
    const cmp: Record<Sort, (a: ToolMetadata, b: ToolMetadata) => number> = {
      updated: (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at),
      opened: (a, b) => +new Date(b.last_opened_at ?? 0) - +new Date(a.last_opened_at ?? 0),
      popular: (a, b) => b.open_count - a.open_count,
      name: (a, b) => a.title.localeCompare(b.title),
    };
    return [...list].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || cmp[sort](a, b));
  }, [tools, category, sort, accent]);

  // Colors actually in use (with counts) — drives the swatch filter.
  const accentCounts = useMemo(() => {
    const m = new Map<string, number>();
    tools.forEach((t) => m.set(t.accent, (m.get(t.accent) ?? 0) + 1));
    return m;
  }, [tools]);
  useEffect(() => {
    if (accent && !accentCounts.has(accent)) setAccent(null);
  }, [accent, accentCounts]);

  useEffect(() => {
    if (category !== "All" && category !== "Pinned" && category !== "Locked" && !categories.includes(category)) setCategory("All");
    if (category === "Pinned" && !hasPinned) setCategory("All");
    if (category === "Locked" && !hasLocked) setCategory("All");
  }, [categories, category, hasPinned, hasLocked]);

  return (
    <>
      <Aurora />
      <input ref={htmlInput} type="file" accept=".html,.htm,text/html" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handleHtmlFile(f); e.target.value = ""; }} />
      <input ref={jsonInput} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ""; }} />

      {/* Floating top bar */}
      <header className="sticky top-4 z-40 mx-auto mt-4 w-[min(1180px,calc(100%-2rem))]">
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-3 py-2.5 sm:px-4">
          <Logo href="/dashboard" size={30} />
          <button
            onClick={() => setPaletteOpen(true)}
            className="mx-2 hidden flex-1 items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-sm text-ink-muted transition hover:text-ink-2 md:flex"
            style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }}
          >
            <Search size={15} /> <span className="flex-1">Search tools…</span>
            <kbd className="flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: "var(--bg-glass)" }}>
              <Command size={10} />K
            </kbd>
          </button>
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <button className="icon-btn md:hidden" onClick={() => setPaletteOpen(true)} aria-label="Search"><Search size={18} /></button>
            {isAdmin && (<>
            <button className="btn-ghost hidden lg:inline-flex" onClick={() => htmlInput.current?.click()}><UploadCloud size={16} /> Upload</button>
            <button className="icon-btn lg:hidden" onClick={() => htmlInput.current?.click()} aria-label="Upload .html"><UploadCloud size={18} /></button>
            <div className="relative">
              <button className="icon-btn" onClick={() => setBackupOpen((o) => !o)} aria-label="Backup" title="Backup">
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Archive size={18} />}
              </button>
              {backupOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setBackupOpen(false)} />
                  <div className="glass-strong pop absolute right-0 z-20 mt-2 w-52 rounded-2xl p-1.5">
                    <button className="btn-ghost w-full justify-start" onClick={doExport}><HardDriveDownload size={16} /> Export JSON</button>
                    <button className="btn-ghost w-full justify-start" onClick={() => { setBackupOpen(false); jsonInput.current?.click(); }}><FileUp size={16} /> Import JSON</button>
                  </div>
                </>
              )}
            </div>
            <Link href="/admin" className="icon-btn" aria-label="Manage users" title="Users"><Users size={18} /></Link>
            </>)}
            <ThemeToggle />
            <button className="icon-btn" onClick={signOut} aria-label="Sign out" title={`Sign out (${email})`}><LogOut size={18} /></button>
            {isAdmin && <button className="btn-primary ml-1" onClick={() => router.push("/tools/new")}><Plus size={16} /> <span className="hidden sm:inline">New Tool</span></button>}
          </div>
        </div>
      </header>

      <main className="mx-auto w-[min(1180px,calc(100%-2rem))] pb-24 pt-10">
        <div className="fade-up mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-ink">
              {isAdmin ? "Your vault" : "Projects"}
              {isAdmin && <span className="rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent" style={{ background: "var(--accent-soft)" }}>Admin</span>}
            </h1>
            <p className="mt-1 text-sm text-ink-2">{isAdmin ? "Drop an .html file anywhere to add it" : "Open any project below"}</p>
          </div>
          {tools.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="relative">
                <ArrowDownUp size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="glass-input appearance-none py-2 pl-8 pr-4 font-semibold">
                  <option value="updated">Recently updated</option>
                  <option value="opened">Recently opened</option>
                  <option value="popular">Most opened</option>
                  <option value="name">Name</option>
                </select>
              </label>
              {view !== "ring" && (
                <div className="flex rounded-xl p-1" style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }}>
                  {(["grid", "list"] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => { setView(v); last2d.current = v; localStorage.setItem("forma-view", v); }}
                      aria-label={`${v} view`} title={v === "grid" ? "Grid" : "List"}
                      className="flex h-8 w-8 items-center justify-center rounded-lg transition"
                      style={view === v ? { background: "var(--bg-glass-strong)", color: "var(--accent)", boxShadow: "var(--shadow-glass)" } : { color: "var(--ink-muted)" }}
                    >
                      {v === "grid" ? <LayoutGrid size={16} /> : <List size={16} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {tools.length > 0 && <StatCards stats={stats} />}

        {tools.length > 0 && (
          <div className="mb-7 flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
            <button className="pill" data-active={category === "All"} onClick={() => setCategory("All")}>All</button>
            {hasPinned && <button className="pill" data-active={category === "Pinned"} onClick={() => setCategory("Pinned")}>Pinned</button>}
            {hasLocked && <button className="pill" data-active={category === "Locked"} onClick={() => setCategory("Locked")}><Lock size={12} /> Locked</button>}
            {categories.map((c) => (
              <button key={c} className="pill" data-active={category === c} onClick={() => setCategory(c)}>{c}</button>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {accentCounts.size > 1 && (
              <div className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5" style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }} role="group" aria-label="Filter by color">
                {Object.entries(ACCENTS).filter(([k]) => accentCounts.has(k)).map(([k, a]) => {
                  const on = accent === k;
                  return (
                    <button
                      key={k} type="button" onClick={() => setAccent(on ? null : k)} aria-pressed={on}
                      aria-label={`${a.label} (${accentCounts.get(k)})`} title={`${a.label} · ${accentCounts.get(k)}`}
                      className="h-5 w-5 rounded-full transition-transform duration-150 hover:scale-110 active:scale-95"
                      style={{ background: a.gradient, transform: on ? "scale(1.15)" : undefined, boxShadow: on ? `0 0 0 2px var(--bg-canvas), 0 0 0 3.5px ${a.glow}` : "none", opacity: accent && !on ? 0.45 : 1 }}
                    />
                  );
                })}
              </div>
            )}
            <div className="flex items-center rounded-full p-1" style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }} role="group" aria-label="Display mode">
              {([["2d", "2D"], ["3d", "3D"]] as const).map(([m, label]) => {
                const on = m === "3d" ? view === "ring" : view !== "ring";
                return (
                  <button
                    key={m} type="button" aria-pressed={on}
                    onClick={() => {
                      const next = m === "3d" ? "ring" : last2d.current;
                      setView(next);
                      localStorage.setItem("forma-view", next);
                    }}
                    className="rounded-full px-3 py-1 text-xs font-bold tracking-wide transition"
                    style={on ? { background: "var(--accent-grad)", color: "#fff", boxShadow: "0 4px 12px -4px rgba(79,70,229,.6)" } : { color: "var(--ink-secondary)" }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          </div>
        )}

        {tools.length === 0 && !isAdmin ? (
          <div className="glass-panel fade-up flex w-full flex-col items-center rounded-[2rem] px-6 py-24 text-center">
            <span className="squircle-icon mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white" style={{ background: "var(--accent-grad)", ["--glow" as string]: "rgba(79,70,229,.5)" }}><Layers size={28} /></span>
            <span className="text-xl font-bold text-ink">No projects yet</span>
            <span className="mt-2 max-w-sm text-sm text-ink-2">Projects shared by an admin will show up here.</span>
          </div>
        ) : tools.length === 0 ? (
          <button
            onClick={() => htmlInput.current?.click()}
            className="glass-panel fade-up flex w-full flex-col items-center rounded-[2rem] border-2 border-dashed px-6 py-24 text-center transition hover:border-[var(--accent)]"
            style={{ borderColor: "var(--border-outline)" }}
          >
            <span className="squircle-icon mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white" style={{ background: "var(--accent-grad)", ["--glow" as string]: "rgba(79,70,229,.5)" }}>
              <UploadCloud size={28} />
            </span>
            <span className="text-xl font-bold text-ink">Your vault is empty</span>
            <span className="mt-2 max-w-sm text-sm text-ink-2">Drop an .html file here, or click to choose one. You can also create a tool from scratch with “New Tool”.</span>
          </button>
        ) : (
          <>
          {view === "ring" && visible.length > 0 && (
            <RingView tools={visible} isAdmin={isAdmin} onTogglePin={togglePin} onToggleLock={toggleLock} />
          )}
          <div className={view === "list" ? "flex flex-col gap-2.5" : view === "grid" ? "grid gap-5 sm:grid-cols-2 lg:grid-cols-3" : "grid"}>
            {view !== "ring" && visible.map((t) => <ToolCard key={t.id} tool={t} view={view === "list" ? "list" : "grid"} isAdmin={isAdmin} onTogglePin={togglePin} onToggleLock={toggleLock} />)}
            {visible.length === 0 && <p className="col-span-full py-16 text-center text-sm text-ink-muted">Nothing here yet.</p>}
          </div>
          </>
        )}
      </main>

      {isAdmin && dragging && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-[var(--bg-canvas)]/70 backdrop-blur-md">
          <div className="glass-strong pop flex flex-col items-center rounded-[2rem] border-2 border-dashed px-14 py-12" style={{ borderColor: "var(--accent)" }}>
            <UploadCloud size={40} className="text-accent" />
            <div className="mt-3 text-lg font-bold text-ink">Drop to create a tool</div>
            <div className="text-sm text-ink-2">.html files only</div>
          </div>
        </div>
      )}

      {notice && (
        <div className={`glass-strong pop fixed bottom-6 left-1/2 z-[95] -translate-x-1/2 rounded-2xl px-5 py-3 text-sm font-semibold ${notice.kind === "err" ? "text-rose-400" : "text-ink"}`}>
          {notice.text}
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} tools={tools} actions={paletteActions} />
    </>
  );
}

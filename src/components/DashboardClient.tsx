"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownUp, Command, Download, FileUp, HardDriveDownload, LayoutGrid, List, LogOut, Moon,
  Plus, Search, UploadCloud, Loader2, Archive,
} from "lucide-react";
import type { ToolMetadata } from "@/types/tool";
import { createClient } from "@/lib/supabase/client";
import { exportBackup, importBackup, setPinned } from "@/services/tools";
import { stashDraft, titleFromFilename } from "@/lib/ui";
import { toggleTheme } from "@/lib/theme";
import Aurora from "./Aurora";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import ToolCard from "./ToolCard";
import CommandPalette, { type PaletteAction } from "./CommandPalette";

type Sort = "updated" | "opened" | "popular" | "name";

const isHtml = (f: File) => /\.html?$/i.test(f.name);

export default function DashboardClient({ initialTools }: { initialTools: ToolMetadata[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [tools, setTools] = useState(initialTools);
  const [category, setCategory] = useState("All");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState<Sort>("updated");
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
    if (saved === "list" || saved === "grid") setView(saved);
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
  }, [handleHtmlFile, flash]);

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
      { id: "a-new", label: "New tool", icon: Plus, run: () => router.push("/tools/new") },
      { id: "a-upload", label: "Upload .html file", icon: FileUp, run: () => htmlInput.current?.click() },
      { id: "a-export", label: "Export JSON backup", icon: Download, run: doExport },
      { id: "a-theme", label: "Toggle theme", icon: Moon, run: toggleTheme },
      { id: "a-out", label: "Sign out", icon: LogOut, run: signOut },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [router, signOut],
  );

  /* ---------- derived ---------- */
  const categories = useMemo(() => Array.from(new Set(tools.map((t) => t.category))).sort(), [tools]);
  const hasPinned = tools.some((t) => t.is_pinned);

  const visible = useMemo(() => {
    let list = tools;
    if (category === "Pinned") list = list.filter((t) => t.is_pinned);
    else if (category !== "All") list = list.filter((t) => t.category === category);
    const cmp: Record<Sort, (a: ToolMetadata, b: ToolMetadata) => number> = {
      updated: (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at),
      opened: (a, b) => +new Date(b.last_opened_at ?? 0) - +new Date(a.last_opened_at ?? 0),
      popular: (a, b) => b.open_count - a.open_count,
      name: (a, b) => a.title.localeCompare(b.title),
    };
    return [...list].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || cmp[sort](a, b));
  }, [tools, category, sort]);

  useEffect(() => {
    if (category !== "All" && category !== "Pinned" && !categories.includes(category)) setCategory("All");
    if (category === "Pinned" && !hasPinned) setCategory("All");
  }, [categories, category, hasPinned]);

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
            <ThemeToggle />
            <button className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={18} /></button>
            <button className="btn-primary ml-1" onClick={() => router.push("/tools/new")}><Plus size={16} /> <span className="hidden sm:inline">New Tool</span></button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-[min(1180px,calc(100%-2rem))] pb-24 pt-10">
        <div className="fade-up mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-ink">Your vault</h1>
            <p className="mt-1 text-sm text-ink-2">{tools.length} {tools.length === 1 ? "tool" : "tools"} · drop an .html file anywhere to add it</p>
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
              <div className="flex rounded-xl p-1" style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }}>
                {(["grid", "list"] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => { setView(v); localStorage.setItem("forma-view", v); }}
                    aria-label={`${v} view`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg transition"
                    style={view === v ? { background: "var(--bg-glass-strong)", color: "var(--accent)", boxShadow: "var(--shadow-glass)" } : { color: "var(--ink-muted)" }}
                  >
                    {v === "grid" ? <LayoutGrid size={16} /> : <List size={16} />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {tools.length > 0 && (
          <div className="mb-7 flex gap-2 overflow-x-auto pb-1">
            <button className="pill" data-active={category === "All"} onClick={() => setCategory("All")}>All</button>
            {hasPinned && <button className="pill" data-active={category === "Pinned"} onClick={() => setCategory("Pinned")}>Pinned</button>}
            {categories.map((c) => (
              <button key={c} className="pill" data-active={category === c} onClick={() => setCategory(c)}>{c}</button>
            ))}
          </div>
        )}

        {tools.length === 0 ? (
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
          <div className={view === "grid" ? "grid gap-5 sm:grid-cols-2 lg:grid-cols-3" : "flex flex-col gap-2.5"}>
            {visible.map((t) => <ToolCard key={t.id} tool={t} view={view} onTogglePin={togglePin} />)}
            {visible.length === 0 && <p className="col-span-full py-16 text-center text-sm text-ink-muted">Nothing here yet.</p>}
          </div>
        )}
      </main>

      {dragging && (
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

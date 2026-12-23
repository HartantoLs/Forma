"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Eye, FileCode2, Loader2, Lock, Pin, Save, Trash2, Upload, X } from "lucide-react";
import type { ToolFull, ToolInput } from "@/types/tool";
import { createClient } from "@/lib/supabase/client";
import { createTool, deleteTool, duplicateTool, updateTool, byteSize } from "@/services/tools";
import { ACCENTS, DRAFT_KEY, ICONS, SANDBOX, formatBytes, titleFromFilename } from "@/lib/ui";
import Aurora from "./Aurora";
import ThemeToggle from "./ThemeToggle";
import ConfirmModal from "./ConfirmModal";

interface Props {
  tool?: ToolFull;
  categories: string[];
}

export default function ToolEditor({ tool, categories }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const isEdit = !!tool;

  const [title, setTitle] = useState(tool?.title ?? "");
  const [category, setCategory] = useState(tool?.category ?? "General");
  const [description, setDescription] = useState(tool?.description ?? "");
  const [tags, setTags] = useState<string[]>(tool?.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [icon, setIcon] = useState(tool?.icon ?? "sparkles");
  const [accent, setAccent] = useState(tool?.accent ?? "indigo");
  const [pinned, setPinned] = useState(tool?.is_pinned ?? false);
  const [locked, setLocked] = useState(tool?.is_locked ?? false);
  const [html, setHtml] = useState(tool?.html_content ?? "");
  const [tab, setTab] = useState<"code" | "preview">("code");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Pre-fill from an uploaded / dropped file (hand-off via sessionStorage).
  useEffect(() => {
    if (isEdit || !params.get("draft")) return;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as { title: string; html: string };
        setTitle(d.title);
        setHtml(d.html);
        sessionStorage.removeItem(DRAFT_KEY);
      }
    } catch {}
  }, [isEdit, params]);

  const lines = html ? html.split("\n").length : 0;
  const size = useMemo(() => byteSize(html), [html]);

  const input = (): ToolInput => ({ title, description, category, tags, icon, accent, html_content: html, is_pinned: pinned, is_locked: locked });
  const flash = (kind: "ok" | "err", text: string) => {
    setMsg({ kind, text });
    if (kind === "ok") setTimeout(() => setMsg(null), 2500);
  };

  const addTag = (raw: string) => {
    const t = raw.trim().replace(/,$/, "").trim();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput("");
  };

  const loadFile = async (f: File) => {
    setHtml(await f.text());
    if (!title.trim()) setTitle(titleFromFilename(f.name));
  };

  const save = async () => {
    if (!title.trim()) return flash("err", "Give your tool a title.");
    if (!html.trim()) return flash("err", "Add some HTML code first.");
    setSaving(true);
    setMsg(null);
    try {
      if (tool) {
        await updateTool(supabase, tool.id, input());
        flash("ok", "Saved");
        router.refresh();
      } else {
        const id = await createTool(supabase, input());
        router.replace(`/tools/${id}`);
        router.refresh();
      }
    } catch (e) {
      flash("err", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const duplicate = async () => {
    setSaving(true);
    try {
      const id = await duplicateTool(supabase, input());
      router.push(`/tools/${id}/edit`);
      router.refresh();
    } catch (e) {
      flash("err", (e as Error).message);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!tool) return;
    setSaving(true);
    try {
      await deleteTool(supabase, tool.id);
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      flash("err", (e as Error).message);
      setSaving(false);
      setConfirmDelete(false);
    }
  };

  return (
    <>
      <Aurora />
      <input ref={fileInput} type="file" accept=".html,.htm,text/html" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); e.target.value = ""; }} />

      <header className="sticky top-4 z-40 mx-auto mt-4 w-[min(1280px,calc(100%-2rem))]">
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-3 py-2.5 sm:px-4">
          <Link href={isEdit ? `/tools/${tool!.id}` : "/dashboard"} className="icon-btn" aria-label="Back"><ArrowLeft size={18} /></Link>
          <h1 className="truncate text-[15px] font-bold text-ink">{isEdit ? "Edit tool" : "New tool"}</h1>
          <div className="ml-auto flex items-center gap-1.5">
            {msg && <span className={`mr-2 hidden text-sm font-semibold sm:inline ${msg.kind === "err" ? "text-rose-400" : "text-emerald-400"}`}>{msg.text}</span>}
            {isEdit && (
              <>
                <button className="btn-ghost" onClick={duplicate} disabled={saving}><Copy size={16} /><span className="hidden sm:inline">Duplicate</span></button>
                <button className="btn-ghost text-rose-400 hover:text-rose-300" onClick={() => setConfirmDelete(true)} disabled={saving}><Trash2 size={16} /><span className="hidden sm:inline">Delete</span></button>
              </>
            )}
            <ThemeToggle />
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
            </button>
          </div>
        </div>
        {msg && <div className={`mt-2 text-center text-sm font-semibold sm:hidden ${msg.kind === "err" ? "text-rose-400" : "text-emerald-400"}`}>{msg.text}</div>}
      </header>

      <main className="mx-auto grid w-[min(1280px,calc(100%-2rem))] gap-6 pb-20 pt-8 lg:grid-cols-[380px_1fr]">
        {/* Metadata */}
        <section className="glass-panel fade-up space-y-5 self-start rounded-3xl p-6">
          <div>
            <label className="label" htmlFor="title">Title</label>
            <input id="title" className="glass-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Loan calculator" />
          </div>
          <div>
            <label className="label" htmlFor="category">Category</label>
            <input id="category" className="glass-input" list="cats" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="General" />
            <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div>
            <label className="label" htmlFor="desc">Description</label>
            <textarea id="desc" rows={3} className="glass-input resize-none" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this tool do?" />
          </div>
          <div>
            <label className="label" htmlFor="tags">Tags</label>
            <div className="glass-input flex flex-wrap items-center gap-1.5 !py-2">
              {tags.map((t) => (
                <span key={t} className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-accent" style={{ background: "var(--accent-soft)" }}>
                  {t}<button onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X size={12} /></button>
                </span>
              ))}
              <input
                id="tags" value={tagInput} placeholder={tags.length ? "" : "Add tag, press Enter"}
                onChange={(e) => (e.target.value.endsWith(",") ? addTag(e.target.value) : setTagInput(e.target.value))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(tagInput); } else if (e.key === "Backspace" && !tagInput) setTags(tags.slice(0, -1)); }}
                onBlur={() => tagInput && addTag(tagInput)}
                className="min-w-[90px] flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
              />
            </div>
          </div>
          <div>
            <span className="label">Icon</span>
            <div className="grid grid-cols-6 gap-1.5">
              {Object.entries(ICONS).map(([key, Icon]) => (
                <button
                  key={key} type="button" onClick={() => setIcon(key)} aria-label={key} aria-pressed={icon === key}
                  className="flex h-10 items-center justify-center rounded-xl transition"
                  style={icon === key ? { background: "var(--accent-grad)", color: "#fff" } : { background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
                ><Icon size={18} /></button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Accent</span>
            <div className="flex gap-3">
              {Object.entries(ACCENTS).map(([key, a]) => (
                <button
                  key={key} type="button" onClick={() => setAccent(key)} aria-label={a.label} aria-pressed={accent === key} title={a.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:scale-110"
                  style={{ background: a.gradient, boxShadow: accent === key ? `0 0 0 2px var(--bg-canvas), 0 0 0 4px ${a.glow}` : "none" }}
                >{accent === key && <Check size={16} />}</button>
              ))}
            </div>
          </div>
          <button
            type="button" onClick={() => setPinned(!pinned)} aria-pressed={pinned}
            className="flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold text-ink"
            style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }}
          >
            <span className="flex items-center gap-2"><Pin size={15} className={pinned ? "fill-current text-accent" : "text-ink-muted"} /> Pin to top</span>
            <span className="relative h-5 w-9 rounded-full transition" style={{ background: pinned ? "var(--accent-grad)" : "var(--border-outline)" }}>
              <span className="absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all" style={{ left: pinned ? 18 : 2 }} />
            </span>
          </button>
          <button
            type="button" onClick={() => setLocked(!locked)} aria-pressed={locked}
            className="flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold text-ink"
            style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }}
          >
            <span className="flex flex-col items-start">
              <span className="flex items-center gap-2"><Lock size={15} className={locked ? "text-accent" : "text-ink-muted"} /> Lock (admins only)</span>
              <span className="mt-0.5 pl-[23px] text-xs font-normal text-ink-muted">Hidden from regular users</span>
            </span>
            <span className="relative h-5 w-9 shrink-0 rounded-full transition" style={{ background: locked ? "var(--accent-grad)" : "var(--border-outline)" }}>
              <span className="absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all" style={{ left: locked ? 18 : 2 }} />
            </span>
          </button>
        </section>

        {/* HTML Studio */}
        <section className="glass-panel fade-up flex min-h-[620px] flex-col rounded-3xl p-3" style={{ animationDelay: "60ms" }}>
          <div className="flex flex-wrap items-center gap-2 p-2">
            <div className="flex rounded-xl p-1" style={{ background: "var(--bg-subtle)" }}>
              {([["code", "Code", FileCode2], ["preview", "Live preview", Eye]] as const).map(([k, label, Icon]) => (
                <button
                  key={k} onClick={() => setTab(k)}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition"
                  style={tab === k ? { background: "var(--bg-glass-strong)", color: "var(--accent)", boxShadow: "var(--shadow-glass)" } : { color: "var(--ink-secondary)" }}
                ><Icon size={14} />{label}</button>
              ))}
            </div>
            <span className="ml-1 font-mono text-xs text-ink-muted">{lines.toLocaleString("en-US")} lines · {formatBytes(size)}</span>
            <button className="btn-glass ml-auto" onClick={() => fileInput.current?.click()}><Upload size={15} /> Upload .html</button>
          </div>
          <div className="relative flex-1 p-2 pt-0">
            {tab === "code" ? (
              <textarea
                value={html} onChange={(e) => setHtml(e.target.value)} spellCheck={false}
                placeholder="Paste your standalone HTML here, or upload a file…"
                className="glass-input h-full min-h-[540px] resize-none font-mono text-[13px] leading-relaxed"
                style={{ tabSize: 2, whiteSpace: "pre" }} wrap="off"
              />
            ) : html.trim() ? (
              <iframe title="Preview" srcDoc={html} sandbox={SANDBOX} className="h-full min-h-[540px] w-full rounded-2xl border-0 bg-white" />
            ) : (
              <div className="flex h-full min-h-[540px] items-center justify-center rounded-2xl text-sm text-ink-muted" style={{ background: "var(--bg-subtle)" }}>Nothing to preview yet</div>
            )}
          </div>
        </section>
      </main>

      <ConfirmModal
        open={confirmDelete} busy={saving} title="Delete this tool?"
        message={`“${tool?.title ?? ""}” will be permanently removed from your vault. This can’t be undone.`}
        onConfirm={remove} onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

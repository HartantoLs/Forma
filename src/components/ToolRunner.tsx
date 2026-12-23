"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Download, ExternalLink, Pencil, RotateCw } from "lucide-react";
import type { ToolFull } from "@/types/tool";
import { createClient } from "@/lib/supabase/client";
import { recordOpen } from "@/services/tools";
import { SANDBOX, getAccent, getIcon, slugify } from "@/lib/ui";

export default function ToolRunner({ tool, canEdit }: { tool: ToolFull; canEdit: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [barVisible, setBarVisible] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const tracked = useRef(false);
  const Icon = getIcon(tool.icon);
  const accent = getAccent(tool.accent);

  // Fire-and-forget usage tracking (once per mount, even under StrictMode).
  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    recordOpen(supabase, tool.id).catch(() => {});
  }, [supabase, tool.id]);

  const blobUrl = () => URL.createObjectURL(new Blob([tool.html_content], { type: "text/html" }));

  const openInTab = () => {
    const url = blobUrl();
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const download = () => {
    const url = blobUrl();
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugify(tool.title)}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 flex flex-col" style={{ background: "var(--bg-canvas)" }}>
      {barVisible ? (
        <div className="glass-strong z-10 flex h-11 shrink-0 items-center gap-1 rounded-none border-x-0 border-t-0 px-2">
          <Link href="/dashboard" className="icon-btn h-8 w-8" aria-label="Back to dashboard" title="Back"><ArrowLeft size={17} /></Link>
          <span className="squircle-icon ml-1 flex h-6 w-6 items-center justify-center rounded-lg text-white" style={{ background: accent.gradient, ["--glow" as string]: accent.glow }}>
            <Icon size={13} />
          </span>
          <h1 className="ml-1.5 min-w-0 flex-1 truncate text-sm font-bold text-ink">{tool.title}</h1>
          <button className="icon-btn h-8 w-8" onClick={() => setReloadKey((k) => k + 1)} aria-label="Reload" title="Reload"><RotateCw size={16} /></button>
          <button className="icon-btn h-8 w-8" onClick={openInTab} aria-label="Open in new tab" title="Open in new tab"><ExternalLink size={16} /></button>
          {canEdit && <Link href={`/tools/${tool.id}/edit`} className="icon-btn h-8 w-8" aria-label="Edit" title="Edit"><Pencil size={16} /></Link>}
          <button className="icon-btn h-8 w-8" onClick={download} aria-label="Download .html" title="Download .html"><Download size={16} /></button>
          <button className="icon-btn h-8 w-8" onClick={() => setBarVisible(false)} aria-label="Hide bar" title="Hide bar"><ChevronDown size={17} className="rotate-180" /></button>
        </div>
      ) : (
        <button
          onClick={() => setBarVisible(true)}
          className="glass-strong absolute left-1/2 top-0 z-10 flex h-6 w-14 -translate-x-1/2 items-center justify-center rounded-b-xl text-ink-2 hover:text-ink"
          aria-label="Show bar" title="Show bar"
        ><ChevronDown size={16} /></button>
      )}
      <iframe
        key={reloadKey}
        title={tool.title}
        srcDoc={tool.html_content}
        sandbox={SANDBOX}
        className="w-full flex-1 border-0 bg-white"
      />
    </div>
  );
}

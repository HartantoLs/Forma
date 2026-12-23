"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Lock, LockOpen, Pencil, Pin, PlayCircle } from "lucide-react";
import type { ToolMetadata } from "@/types/tool";
import { formatBytes, getAccent, getIcon, timeAgo } from "@/lib/ui";

/**
 * 3D ring carousel. Performance notes:
 *  - Only transforms/opacity are animated (GPU compositing); no backdrop-filter on cards.
 *  - Rotation lives in refs and is painted straight to the DOM in one rAF loop,
 *    so React re-renders only when the active card changes.
 *  - Cards on the far side are hidden (backface + visibility), so the ring stays legible.
 */

interface Props {
  tools: ToolMetadata[];
  isAdmin: boolean;
  onTogglePin: (t: ToolMetadata) => void;
  onToggleLock: (t: ToolMetadata) => void;
}

const DEG_PER_PX = 0.22;
const MIN_WRAP = 7; // fewer cards than this => an arc (no wrap-around) instead of a full ring
const norm = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
const mod = (a: number, n: number) => ((a % n) + n) % n;

interface CardsProps {
  tools: ToolMetadata[];
  step: number;
  R: number;
  size: number;
  cardRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  innerRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
}

const Cards = memo(function Cards({ tools, step, R, size, cardRefs, innerRefs }: CardsProps) {
  return (
    <>
      {tools.map((t, i) => {
        const Icon = getIcon(t.icon);
        const a = getAccent(t.accent);
        return (
          <div
            key={t.id}
            ref={(el) => { cardRefs.current[i] = el; }}
            data-i={i}
            className="absolute left-1/2 top-1/2"
            style={{
              width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2,
              transform: `rotateY(${i * step}deg) translateZ(${R}px)`,
              backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden",
            }}
          >
            <div ref={(el) => { innerRefs.current[i] = el; }} className="h-full w-full" style={{ willChange: "transform" }}>
              <div
                className="ring-face flex h-full w-full flex-col rounded-3xl p-5 sm:p-6"
                style={{
                  animationDelay: `${-(i % 5) * 0.9}s`,
                  background: "linear-gradient(160deg, var(--bg-glass-strong), var(--bg-glass))",
                  border: "1px solid var(--border-hairline)",
                  boxShadow: "var(--shadow-float)",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="squircle-icon flex shrink-0 items-center justify-center rounded-2xl text-white"
                    style={{ width: Math.round(size * 0.2), height: Math.round(size * 0.2), background: a.gradient, ["--glow" as string]: a.glow }}
                  >
                    <Icon size={Math.round(size * 0.095)} />
                  </span>
                  {t.is_locked ? (
                    <Lock size={14} className="text-ink-muted" />
                  ) : t.is_pinned ? (
                    <Pin size={14} className="fill-current text-accent" />
                  ) : null}
                </div>
                <h3 className="mt-4 truncate text-base font-bold text-ink">{t.title}</h3>
                <p className="line-clamp-2 mt-1.5 text-[13px] leading-relaxed text-ink-2">
                  {t.description || "No description"}
                </p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-ink-muted">
                  <span className="truncate rounded-full px-2.5 py-1 font-semibold text-ink-2" style={{ background: "var(--bg-subtle)" }}>{t.category}</span>
                  <span className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
                    <span className="flex items-center gap-1"><PlayCircle size={12} />{t.open_count}</span>
                    <span>{formatBytes(t.file_size_bytes)}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
});

export default function RingView({ tools, isAdmin, onTogglePin, onToggleLock }: Props) {
  const router = useRouter();
  const n = tools.length;
  const wrap = n >= MIN_WRAP;
  const N = wrap ? n : MIN_WRAP;
  const step = 360 / N;

  const [size, setSize] = useState(272);
  useEffect(() => {
    const f = () => setSize(window.innerWidth < 640 ? 212 : window.innerWidth < 1024 ? 244 : 272);
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  const R = Math.max(size * 1.55, (N * (size + 44)) / (2 * Math.PI));

  const [active, setActive] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cfg = useRef({ n, wrap, step, R, tools });
  cfg.current = { n, wrap, step, R, tools };
  const st = useRef({ angle: 0, vel: 0, target: null as number | null, dragging: false, raf: 0, last: 0, active: -1 });
  const down = useRef({ x: 0, lastX: 0, lastT: 0, moved: 0, idx: -1, id: -1 });

  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const paint = useCallback(() => {
    const { n, wrap, step, R } = cfg.current;
    const s = st.current;
    if (ringRef.current) ringRef.current.style.transform = `translateZ(${-R}px) rotateY(${s.angle}deg)`;
    for (let i = 0; i < n; i++) {
      const card = cardRefs.current[i];
      const inner = innerRefs.current[i];
      if (!card || !inner) continue;
      const a = Math.abs(norm(s.angle + i * step));
      if (a > 88) {
        card.style.visibility = "hidden";
        continue;
      }
      card.style.visibility = "visible";
      card.style.opacity = a < 18 ? "1" : String(Math.max(0.18, 1 - Math.pow((a - 18) / 70, 1.4) * 0.82));
      inner.style.transform = `scale(${1 - 0.13 * Math.min(1, a / 70)})`;
    }
    const k = Math.round(-s.angle / step);
    const idx = wrap ? mod(k, n) : Math.min(Math.max(k, 0), n - 1);
    if (idx !== s.active) {
      s.active = idx;
      setActive(idx);
    }
  }, []);

  const snap = useCallback((angle: number) => {
    const { n, wrap, step } = cfg.current;
    let k = Math.round(-angle / step);
    if (!wrap) k = Math.min(Math.max(k, 0), n - 1);
    return -k * step;
  }, []);

  const start = useCallback(() => {
    const s = st.current;
    if (s.raf) return;
    s.last = performance.now();
    const tick = (t: number) => {
      const { n, wrap, step } = cfg.current;
      const dt = Math.min(0.05, (t - s.last) / 1000 || 0.016);
      s.last = t;
      if (s.dragging) { s.raf = 0; return; }
      if (s.target !== null) {
        const d = s.target - s.angle;
        s.angle += d * (1 - Math.exp(-dt * 10));
        if (Math.abs(d) < 0.04) {
          s.angle = s.target;
          s.target = null;
          paint();
          s.raf = 0;
          return;
        }
      } else {
        s.angle += s.vel * dt;
        s.vel *= Math.exp(-dt * 3.5);
        if (!wrap) {
          const min = -(n - 1) * step;
          if (s.angle > 0 || s.angle < min) { s.target = s.angle > 0 ? 0 : min; s.vel = 0; }
        }
        if (s.target === null && Math.abs(s.vel) < 25) { s.target = snap(s.angle); s.vel = 0; }
      }
      paint();
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  }, [paint, snap]);

  const goTo = useCallback((idx: number) => {
    const { n, wrap, step } = cfg.current;
    const s = st.current;
    if (!wrap) idx = Math.min(Math.max(idx, 0), n - 1);
    else idx = mod(idx, n);
    let base = -idx * step;
    if (wrap) base += 360 * Math.round((s.angle - base) / 360);
    s.vel = 0;
    if (reduced()) { s.angle = base; s.target = null; paint(); return; }
    s.target = base;
    start();
  }, [paint, start]);

  // Re-layout when the tool list changes (filters, pin/lock): keep the same tool in front if it still exists.
  const sig = tools.map((t) => t.id).join("|");
  const activeId = useRef<string | null>(null);
  useLayoutEffect(() => {
    const keep = activeId.current ? tools.findIndex((t) => t.id === activeId.current) : -1;
    const idx = keep >= 0 ? keep : 0;
    const s = st.current;
    s.angle = -idx * step;
    s.target = null;
    s.vel = 0;
    s.active = -1;
    cardRefs.current.length = n;
    innerRefs.current.length = n;
    paint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, step, R, paint]);

  useEffect(() => {
    activeId.current = tools[active]?.id ?? null;
    const t = tools[active];
    if (t) router.prefetch(`/tools/${t.id}`);
  }, [active, tools, router]);

  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);

  // Horizontal wheel / trackpad swipe (non-passive so we can stop browser back-navigation gestures).
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const { n, wrap, step } = cfg.current;
      const s = st.current;
      s.angle -= e.deltaX * 0.12;
      if (!wrap) s.angle = Math.min(0, Math.max(-(n - 1) * step, s.angle));
      s.vel = 0;
      s.target = null;
      paint();
      clearTimeout(timer);
      timer = setTimeout(() => { s.target = snap(s.angle); start(); }, 140);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { el.removeEventListener("wheel", onWheel); clearTimeout(timer); };
  }, [paint, snap, start]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const card = (e.target as HTMLElement).closest("[data-i]") as HTMLElement | null;
    const s = st.current;
    s.dragging = true;
    s.vel = 0;
    s.target = null;
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    down.current = { x: e.clientX, lastX: e.clientX, lastT: performance.now(), moved: 0, idx: card ? Number(card.dataset.i) : -1, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const s = st.current;
    const d = down.current;
    if (!s.dragging || e.pointerId !== d.id) return;
    const now = performance.now();
    const dx = e.clientX - d.lastX;
    d.moved += Math.abs(dx);
    let delta = dx * DEG_PER_PX;
    const { n, wrap, step } = cfg.current;
    if (!wrap) {
      const min = -(n - 1) * step;
      if ((s.angle > 0 && delta > 0) || (s.angle < min && delta < 0)) delta *= 0.3; // rubber band
    }
    s.angle += delta;
    const dt = Math.max(1, now - d.lastT) / 1000;
    s.vel = s.vel * 0.6 + (delta / dt) * 0.4;
    d.lastX = e.clientX;
    d.lastT = now;
    paint();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const s = st.current;
    const d = down.current;
    if (!s.dragging || e.pointerId !== d.id) return;
    s.dragging = false;
    if (d.moved < 6 && d.idx >= 0) {
      s.vel = 0;
      if (d.idx === s.active) router.push(`/tools/${cfg.current.tools[d.idx].id}`);
      else goTo(d.idx);
      return;
    }
    if (performance.now() - d.lastT > 90) s.vel = 0; // finger paused before release
    s.vel = Math.max(-600, Math.min(600, s.vel));
    start();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(st.current.active + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(st.current.active - 1); }
    else if (e.key === "Enter") { const t = tools[st.current.active]; if (t) router.push(`/tools/${t.id}`); }
  };

  const cur = tools[active] ?? tools[0];
  const stageH = size + 160;

  return (
    <div className="fade-up">
      <div
        ref={stageRef}
        tabIndex={0}
        role="listbox"
        aria-label="Projects ring. Use arrow keys, drag, or swipe."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="relative left-1/2 w-[min(1440px,calc(100vw-2rem))] -translate-x-1/2 cursor-grab select-none overflow-hidden rounded-[2rem] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] active:cursor-grabbing"
        style={{ height: stageH, perspective: 1800, perspectiveOrigin: "50% 44%", touchAction: "pan-y" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-6 left-1/2 h-14 w-[62%] -translate-x-1/2 rounded-full"
          style={{ background: "radial-gradient(ellipse at center, var(--accent-soft), transparent 70%)" }}
        />
        <div ref={ringRef} className="absolute inset-0" style={{ transformStyle: "preserve-3d", willChange: "transform" }}>
          <Cards tools={tools} step={step} R={R} size={size} cardRefs={cardRefs} innerRefs={innerRefs} />
        </div>
      </div>

      {cur && (
        <div className="mx-auto mt-2 flex max-w-xl flex-col items-center text-center">
          <span className="rounded-full px-2.5 py-1 text-xs font-semibold text-ink-2" style={{ background: "var(--bg-subtle)" }}>{cur.category}</span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">{cur.title}</h2>
          <p className="line-clamp-2 mt-1.5 min-h-[2.5rem] text-sm text-ink-2">{cur.description || "No description"}</p>
          <div className="mt-2 flex items-center gap-4 font-mono text-xs text-ink-muted" suppressHydrationWarning>
            <span className="flex items-center gap-1"><PlayCircle size={12} />{cur.open_count}</span>
            <span>{formatBytes(cur.file_size_bytes)}</span>
            <span>{timeAgo(cur.updated_at)}</span>
          </div>

          <div className="mt-5 flex items-center gap-2">
            <button className="icon-btn" onClick={() => goTo(active - 1)} aria-label="Previous"><ChevronLeft size={18} /></button>
            <Link href={`/tools/${cur.id}`} className="btn-primary !px-6">Open</Link>
            <button className="icon-btn" onClick={() => goTo(active + 1)} aria-label="Next"><ChevronRight size={18} /></button>
            {isAdmin && (
              <div className="ml-2 flex items-center border-l pl-2" style={{ borderColor: "var(--border-hairline)" }}>
                <Link href={`/tools/${cur.id}/edit`} className="icon-btn" aria-label="Edit"><Pencil size={16} /></Link>
                <button className={`icon-btn ${cur.is_locked ? "text-accent" : ""}`} onClick={() => onToggleLock(cur)} aria-label={cur.is_locked ? "Unlock" : "Lock"}>
                  {cur.is_locked ? <Lock size={16} /> : <LockOpen size={16} />}
                </button>
                <button className={`icon-btn ${cur.is_pinned ? "text-accent" : ""}`} onClick={() => onTogglePin(cur)} aria-label={cur.is_pinned ? "Unpin" : "Pin"}>
                  <Pin size={16} className={cur.is_pinned ? "fill-current" : ""} />
                </button>
              </div>
            )}
          </div>
          <p className="mt-4 text-xs text-ink-muted">{active + 1} / {n} · drag, scroll sideways or use ← →</p>
        </div>
      )}
    </div>
  );
}

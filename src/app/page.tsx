import Link from "next/link";
import { ArrowRight, Calculator, Clock, Lock, Palette, ShieldCheck, Sparkles, Zap } from "lucide-react";
import Aurora from "@/components/Aurora";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

const PREVIEW = [
  { icon: Calculator, g: "linear-gradient(135deg,#3B82F6,#2563EB)", w: "w-24" },
  { icon: Clock, g: "linear-gradient(135deg,#6366F1,#4F46E5)", w: "w-32" },
  { icon: Palette, g: "linear-gradient(135deg,#A78BFA,#7C3AED)", w: "w-20" },
  { icon: Zap, g: "linear-gradient(135deg,#22D3EE,#0EA5E9)", w: "w-28" },
  { icon: Sparkles, g: "linear-gradient(135deg,#6366F1,#4F46E5)", w: "w-24" },
  { icon: Lock, g: "linear-gradient(135deg,#3B82F6,#2563EB)", w: "w-32" },
];

export default function Landing() {
  return (
    <>
      <Aurora />
      <header className="mx-auto flex w-[min(1100px,calc(100%-2rem))] items-center justify-between py-6">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className="btn-glass">Sign In</Link>
        </div>
      </header>

      <main className="mx-auto w-[min(1100px,calc(100%-2rem))] pb-24 pt-14 sm:pt-20">
        <section className="fade-up mx-auto max-w-3xl text-center">
          <span className="pill mx-auto mb-7"><ShieldCheck size={14} className="text-accent" /> Private by design</span>
          <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-6xl">
            Your private vault for{" "}
            <span className="bg-clip-text text-transparent" style={{ backgroundImage: "var(--accent-grad)" }}>HTML micro-tools</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-ink-2 sm:text-lg">
            Keep every single-file calculator, dashboard and utility in one calm, secure place. Open any tool full-screen in a click.
          </p>
          <div className="mt-9 flex justify-center">
            <Link href="/login" className="btn-primary !px-7 !py-3.5 !text-base">Sign In <ArrowRight size={18} /></Link>
          </div>
        </section>

        {/* Abstract preview — no real data */}
        <section className="fade-up mx-auto mt-20 max-w-4xl" style={{ animationDelay: "120ms" }} aria-hidden>
          <div className="glass-strong rounded-[2rem] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-300/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-300/80" />
              <span className="ml-3 h-7 flex-1 rounded-lg" style={{ background: "var(--bg-subtle)" }} />
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {PREVIEW.map(({ icon: Icon, g, w }, i) => (
                <div key={i} className="glass-panel rounded-2xl p-4">
                  <span className="squircle-icon flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: g }}><Icon size={18} /></span>
                  <div className={`mt-4 h-2.5 rounded-full ${w}`} style={{ background: "var(--ink-muted)", opacity: 0.55 }} />
                  <div className="mt-2.5 h-2 w-full rounded-full" style={{ background: "var(--border-outline)" }} />
                  <div className="mt-1.5 h-2 w-2/3 rounded-full" style={{ background: "var(--border-outline)" }} />
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

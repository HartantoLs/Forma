"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Aurora from "@/components/Aurora";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  };

  return (
    <>
      <Aurora />
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="fade-up w-full max-w-[400px]">
          <div className="glass-strong rounded-[2rem] p-8 sm:p-10">
            <Logo size={38} />
            <h1 className="mt-8 text-2xl font-extrabold tracking-tight text-ink">Welcome back</h1>
            <p className="mt-1.5 text-sm text-ink-2">Sign in to open your vault.</p>

            <form onSubmit={submit} className="mt-7 space-y-4">
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" type="email" required autoComplete="email" autoFocus className="glass-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <div>
                <label className="label" htmlFor="password">Password</label>
                <input id="password" type="password" required autoComplete="current-password" className="glass-input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
              {error && (
                <div role="alert" className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-400" style={{ background: "rgba(244,63,94,.12)", border: "1px solid rgba(244,63,94,.28)" }}>
                  {error}
                </div>
              )}
              <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
                {loading && <Loader2 size={16} className="animate-spin" />} {loading ? "Signing in…" : "Sign In"}
              </button>
            </form>
          </div>
          <Link href="/" className="mt-6 flex items-center justify-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
            <ArrowLeft size={15} /> Back to home
          </Link>
        </div>
      </main>
    </>
  );
}

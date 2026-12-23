"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, ShieldCheck, Trash2, UserPlus, User as UserIcon } from "lucide-react";
import type { ManagedUser, Role } from "@/types/user";
import { createAccount, deleteAccount, setAccountRole } from "@/app/admin/actions";
import { timeAgo } from "@/lib/ui";
import Aurora from "./Aurora";
import ThemeToggle from "./ThemeToggle";
import ConfirmModal from "./ConfirmModal";

interface Props {
  users: ManagedUser[];
  meId: string;
  loadError: string | null;
}

export default function UsersManager({ users, meId, loadError }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [toDelete, setToDelete] = useState<ManagedUser | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await createAccount(email, password, role);
    setBusy(false);
    setMsg({ ok: r.ok, text: r.message ?? (r.ok ? "Done" : "Failed") });
    if (r.ok) {
      setEmail("");
      setPassword("");
      setRole("user");
      router.refresh();
    }
  };

  const changeRole = async (u: ManagedUser, next: Role) => {
    setRowBusy(u.id);
    const r = await setAccountRole(u.id, next);
    setRowBusy(null);
    if (!r.ok) setMsg({ ok: false, text: r.message });
    else router.refresh();
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setRowBusy(toDelete.id);
    const r = await deleteAccount(toDelete.id);
    setRowBusy(null);
    setToDelete(null);
    if (!r.ok) setMsg({ ok: false, text: r.message });
    else router.refresh();
  };

  const admins = users.filter((u) => u.role === "admin").length;

  return (
    <>
      <Aurora />
      <header className="sticky top-4 z-40 mx-auto mt-4 w-[min(1000px,calc(100%-2rem))]">
        <div className="glass-panel flex items-center gap-2 rounded-2xl px-3 py-2.5 sm:px-4">
          <Link href="/dashboard" className="icon-btn" aria-label="Back"><ArrowLeft size={18} /></Link>
          <h1 className="text-[15px] font-bold text-ink">Users</h1>
          <span className="ml-1 text-xs text-ink-muted">{users.length} accounts · {admins} admin{admins === 1 ? "" : "s"}</span>
          <div className="ml-auto"><ThemeToggle /></div>
        </div>
      </header>

      <main className="mx-auto grid w-[min(1000px,calc(100%-2rem))] gap-6 pb-20 pt-8 md:grid-cols-[320px_1fr]">
        <section className="glass-panel fade-up self-start rounded-3xl p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink"><UserPlus size={17} className="text-accent" /> Add account</h2>
          <p className="mt-1 text-[13px] text-ink-2">Accounts are created instantly, no email confirmation.</p>
          <form onSubmit={create} className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="u-email">Email</label>
              <input id="u-email" type="email" required className="glass-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="u-pass">Password</label>
              <input id="u-pass" type="password" required minLength={8} className="glass-input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 8 characters" autoComplete="new-password" />
            </div>
            <div>
              <span className="label">Role</span>
              <div className="flex rounded-xl p-1" style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-hairline)" }}>
                {(["user", "admin"] as const).map((r) => (
                  <button
                    key={r} type="button" onClick={() => setRole(r)}
                    className="flex-1 rounded-lg py-1.5 text-[13px] font-semibold capitalize transition"
                    style={role === r ? { background: "var(--bg-glass-strong)", color: "var(--accent)", boxShadow: "var(--shadow-glass)" } : { color: "var(--ink-secondary)" }}
                  >{r}</button>
                ))}
              </div>
            </div>
            {msg && <p role="alert" className={`text-[13px] font-medium ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />} Create account
            </button>
          </form>
        </section>

        <section className="fade-up" style={{ animationDelay: "60ms" }}>
          {loadError ? (
            <div className="glass-panel rounded-3xl p-6 text-sm text-ink-2">
              <p className="font-bold text-ink">Couldn’t load accounts</p>
              <p className="mt-1">{loadError}</p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {users.map((u) => {
                const isMe = u.id === meId;
                return (
                  <li key={u.id} className="glass-panel flex items-center gap-3.5 rounded-2xl p-3.5 pr-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase text-white" style={{ background: "var(--accent-grad)" }}>
                      {u.email.slice(0, 1) || "?"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-ink">{u.email}</span>
                        {isMe && <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-ink-2" style={{ background: "var(--bg-subtle)" }}>You</span>}
                      </div>
                      <div className="text-xs text-ink-muted" suppressHydrationWarning>Last sign-in {timeAgo(u.last_sign_in_at)}</div>
                    </div>
                    <span
                      className="hidden items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex"
                      style={u.role === "admin" ? { background: "var(--accent-soft)", color: "var(--accent)" } : { background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
                    >
                      {u.role === "admin" ? <ShieldCheck size={12} /> : <UserIcon size={12} />} {u.role}
                    </span>
                    {!isMe && (
                      <>
                        <button className="btn-ghost !px-2.5 !py-1.5 text-xs" disabled={rowBusy === u.id} onClick={() => changeRole(u, u.role === "admin" ? "user" : "admin")}>
                          {rowBusy === u.id ? <Loader2 size={13} className="animate-spin" /> : u.role === "admin" ? "Make user" : "Make admin"}
                        </button>
                        <button className="icon-btn h-8 w-8 text-rose-400 hover:text-rose-300" onClick={() => setToDelete(u)} aria-label="Delete account"><Trash2 size={15} /></button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      <ConfirmModal
        open={!!toDelete} busy={!!rowBusy} title="Delete this account?"
        message={`${toDelete?.email ?? ""} will lose access immediately. Tools they created stay in the vault.`}
        onConfirm={confirmDelete} onCancel={() => setToDelete(null)}
      />
    </>
  );
}

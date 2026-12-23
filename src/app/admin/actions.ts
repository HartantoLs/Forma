"use server";

import { getProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/types/user";

type Result = { ok: true; message?: string } | { ok: false; message: string };

async function requireAdmin() {
  const me = await getProfile();
  if (!me || me.role !== "admin") throw new Error("Forbidden");
  return me;
}

const fail = (e: unknown): Result => ({ ok: false, message: e instanceof Error ? e.message : "Something went wrong" });

export async function createAccount(email: string, password: string, role: Role): Promise<Result> {
  try {
    await requireAdmin();
    email = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
    if (password.length < 8) return { ok: false, message: "Password must be at least 8 characters." };
    if (role !== "admin" && role !== "user") return { ok: false, message: "Invalid role." };

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) return { ok: false, message: error?.message ?? "Could not create the account." };

    const { error: pErr } = await admin.from("profiles").upsert({ id: data.user.id, email, role });
    if (pErr) return { ok: false, message: pErr.message };
    return { ok: true, message: `Account created for ${email}.` };
  } catch (e) {
    return fail(e);
  }
}

export async function setAccountRole(id: string, role: Role): Promise<Result> {
  try {
    const me = await requireAdmin();
    if (role !== "admin" && role !== "user") return { ok: false, message: "Invalid role." };
    if (id === me.id) return { ok: false, message: "You can’t change your own role." };
    const admin = createAdminClient();
    const { error } = await admin.from("profiles").update({ role }).eq("id", id);
    if (error) return { ok: false, message: error.message };
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteAccount(id: string): Promise<Result> {
  try {
    const me = await requireAdmin();
    if (id === me.id) return { ok: false, message: "You can’t delete your own account." };
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return { ok: false, message: error.message };
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

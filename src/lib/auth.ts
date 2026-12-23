import { cache } from "react";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/user";

/**
 * Current user's profile (role), cached per request. Returns null when signed out.
 * Identity comes from headers set by middleware (which already verified the session),
 * so only a single tiny query is needed here.
 */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const h = await headers();
  const id = h.get("x-forma-uid");
  if (!id) return null;
  const email = decodeURIComponent(h.get("x-forma-email") ?? "");

  const supabase = await createClient();
  const { data: row } = await supabase.from("profiles").select("role").eq("id", id).maybeSingle();

  // Profile row missing (schema not upgraded yet): fail closed to a regular user.
  return { id, email, role: row?.role === "admin" ? "admin" : "user" };
});

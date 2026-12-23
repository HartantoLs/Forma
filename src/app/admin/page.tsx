import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ManagedUser, Role } from "@/types/user";
import UsersManager from "@/components/UsersManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users" };

export default async function AdminPage() {
  const me = await getProfile();
  if (!me) redirect("/login");
  if (me.role !== "admin") redirect("/dashboard");

  let users: ManagedUser[] = [];
  let error: string | null = null;
  try {
    const admin = createAdminClient();
    const [list, profiles] = await Promise.all([
      admin.auth.admin.listUsers({ perPage: 200 }),
      admin.from("profiles").select("id,role"),
    ]);
    if (list.error) throw new Error(list.error.message);
    const roles = new Map((profiles.data ?? []).map((p) => [p.id as string, p.role as Role]));
    users = list.data.users
      .map((u) => ({
        id: u.id,
        email: u.email ?? "",
        role: roles.get(u.id) ?? "user",
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at ?? null,
      }))
      .sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
  } catch (e) {
    error = (e as Error).message;
  }

  return <UsersManager users={users} meId={me.id} loadError={error} />;
}

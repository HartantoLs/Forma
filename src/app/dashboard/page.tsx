import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { listTools } from "@/services/tools";
import DashboardClient from "@/components/DashboardClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const supabase = await createClient(); // auth is enforced in middleware + RLS
  try {
    const [profile, tools] = await Promise.all([getProfile(), listTools(supabase)]); // metadata only
    if (!profile) redirect("/login");
    return <DashboardClient initialTools={tools} isAdmin={profile.role === "admin"} email={profile.email} />;
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="glass-strong max-w-md rounded-3xl p-8 text-center">
          <h1 className="text-lg font-bold text-ink">Couldn’t load your vault</h1>
          <p className="mt-2 text-sm text-ink-2">{(e as Error).message}. Did you run <code className="font-mono">supabase/schema.sql</code>?</p>
        </div>
      </main>
    );
  }
}

import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { getTool } from "@/services/tools";
import ToolRunner from "@/components/ToolRunner";

export const dynamic = "force-dynamic";

export default async function ToolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient(); // auth is enforced in middleware + RLS

  const [profile, tool] = await Promise.all([
    getProfile(),
    getTool(supabase, id).catch(() => null), // lazy: html_content only here. Locked tools are invisible to users via RLS.
  ]);
  if (!tool) notFound();
  return <ToolRunner tool={tool} canEdit={profile?.role === "admin"} />;
}

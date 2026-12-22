import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTool } from "@/services/tools";
import ToolRunner from "@/components/ToolRunner";

export const dynamic = "force-dynamic";

export default async function ToolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient(); // auth is enforced in middleware + RLS

  const tool = await getTool(supabase, id).catch(() => null); // lazy: html_content only here
  if (!tool) notFound();
  return <ToolRunner tool={tool} />;
}

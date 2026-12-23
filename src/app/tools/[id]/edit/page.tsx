import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { getTool, listCategories } from "@/services/tools";
import ToolEditor from "@/components/ToolEditor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit tool" };

export default async function EditToolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [profile, tool, categories] = await Promise.all([
    getProfile(),
    getTool(supabase, id).catch(() => null), // lazy: html_content only here
    listCategories(supabase).catch(() => []),
  ]);
  if (profile?.role !== "admin") redirect(`/tools/${id}`);
  if (!tool) notFound();

  return (
    <Suspense>
      <ToolEditor key={tool.updated_at} tool={tool} categories={categories} />
    </Suspense>
  );
}

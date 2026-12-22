import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getTool, listCategories } from "@/services/tools";
import ToolEditor from "@/components/ToolEditor";

export const dynamic = "force-dynamic";

export default async function EditToolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient(); // auth is enforced in middleware + RLS

  const [tool, categories] = await Promise.all([
    getTool(supabase, id).catch(() => null), // lazy: html_content only here
    listCategories(supabase).catch(() => []),
  ]);
  if (!tool) notFound();

  return (
    <Suspense>
      <ToolEditor key={tool.updated_at} tool={tool} categories={categories} />
    </Suspense>
  );
}

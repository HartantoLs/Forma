import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { listCategories } from "@/services/tools";
import ToolEditor from "@/components/ToolEditor";

export const dynamic = "force-dynamic";

export default async function NewToolPage() {
  const supabase = await createClient(); // auth is enforced in middleware + RLS
  const categories = await listCategories(supabase).catch(() => []);
  return (
    <Suspense>
      <ToolEditor categories={categories} />
    </Suspense>
  );
}

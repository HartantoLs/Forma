import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { listCategories } from "@/services/tools";
import ToolEditor from "@/components/ToolEditor";

export const dynamic = "force-dynamic";
export const metadata = { title: "New tool" };

export default async function NewToolPage() {
  const supabase = await createClient();
  const [profile, categories] = await Promise.all([getProfile(), listCategories(supabase).catch(() => [])]);
  if (profile?.role !== "admin") redirect("/dashboard");
  return (
    <Suspense>
      <ToolEditor categories={categories} />
    </Suspense>
  );
}

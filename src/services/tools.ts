import type { SupabaseClient } from "@supabase/supabase-js";
import type { ToolFull, ToolInput, ToolMetadata } from "@/types/tool";

/** Metadata columns only — html_content is NEVER fetched for lists. */
export const METADATA_COLUMNS =
  "id,title,description,category,tags,icon,accent,file_size_bytes,is_pinned,is_locked,open_count,last_opened_at,created_at,updated_at";

export function byteSize(text: string): number {
  return new TextEncoder().encode(text).length;
}

export async function listTools(sb: SupabaseClient): Promise<ToolMetadata[]> {
  const { data, error } = await sb
    .from("tools")
    .select(METADATA_COLUMNS)
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ToolMetadata[];
}

export async function listCategories(sb: SupabaseClient): Promise<string[]> {
  const { data, error } = await sb.from("tools").select("category");
  if (error) throw new Error(error.message);
  return Array.from(new Set((data ?? []).map((r) => r.category as string))).sort();
}

/** Lazy: fetches html_content. Only for the runner and editor. */
export async function getTool(sb: SupabaseClient, id: string): Promise<ToolFull | null> {
  const { data, error } = await sb
    .from("tools")
    .select(`${METADATA_COLUMNS},html_content`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as ToolFull) ?? null;
}

function toRow(input: ToolInput) {
  return {
    title: input.title.trim() || "Untitled tool",
    description: input.description.trim(),
    category: input.category.trim() || "General",
    tags: input.tags,
    icon: input.icon,
    accent: input.accent,
    html_content: input.html_content,
    file_size_bytes: byteSize(input.html_content),
    is_pinned: input.is_pinned,
    is_locked: input.is_locked,
  };
}

export async function createTool(sb: SupabaseClient, input: ToolInput): Promise<string> {
  const { data, error } = await sb.from("tools").insert(toRow(input)).select("id").single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function updateTool(sb: SupabaseClient, id: string, input: ToolInput): Promise<void> {
  const { error } = await sb.from("tools").update(toRow(input)).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteTool(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from("tools").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function setPinned(sb: SupabaseClient, id: string, pinned: boolean): Promise<void> {
  const { error } = await sb.from("tools").update({ is_pinned: pinned }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function setLocked(sb: SupabaseClient, id: string, locked: boolean): Promise<void> {
  const { error } = await sb.from("tools").update({ is_locked: locked }).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Fire-and-forget usage tracking via RPC (works for non-admin users too). */
export async function recordOpen(sb: SupabaseClient, id: string): Promise<void> {
  await sb.rpc("record_tool_open", { p_id: id });
}

export async function duplicateTool(sb: SupabaseClient, source: ToolInput): Promise<string> {
  return createTool(sb, { ...source, title: `${source.title} (copy)`, is_pinned: false });
}

/* ---------- JSON backup ---------- */

export interface BackupFile {
  app: "forma";
  version: 1;
  exported_at: string;
  tools: ToolInput[];
}

export async function exportBackup(sb: SupabaseClient): Promise<BackupFile> {
  const { data, error } = await sb
    .from("tools")
    .select("title,description,category,tags,icon,accent,html_content,is_pinned,is_locked")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return {
    app: "forma",
    version: 1,
    exported_at: new Date().toISOString(),
    tools: (data ?? []).map((t) => ({ ...t, description: t.description ?? "" })) as ToolInput[],
  };
}

export async function importBackup(sb: SupabaseClient, raw: unknown): Promise<number> {
  const file = raw as Partial<BackupFile>;
  if (!file || file.app !== "forma" || !Array.isArray(file.tools)) {
    throw new Error("Not a valid Forma backup file.");
  }
  const rows = file.tools
    .filter((t) => t && typeof t.html_content === "string" && typeof t.title === "string")
    .map((t) =>
      toRow({
        title: t.title,
        description: t.description ?? "",
        category: t.category ?? "General",
        tags: Array.isArray(t.tags) ? t.tags.map(String) : [],
        icon: t.icon ?? "sparkles",
        accent: t.accent ?? "indigo",
        html_content: t.html_content,
        is_pinned: !!t.is_pinned,
        is_locked: !!t.is_locked,
      }),
    );
  if (rows.length === 0) return 0;
  // Insert in small batches to keep request sizes sane with large HTML files.
  for (let i = 0; i < rows.length; i += 5) {
    const { error } = await sb.from("tools").insert(rows.slice(i, i + 5));
    if (error) throw new Error(error.message);
  }
  return rows.length;
}

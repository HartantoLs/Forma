export type AccentKey = "blue" | "indigo" | "violet" | "cyan";

/** Everything except html_content — safe for list views. */
export interface ToolMetadata {
  id: string;
  title: string;
  description: string | null;
  category: string;
  tags: string[];
  icon: string;
  accent: string;
  file_size_bytes: number;
  is_pinned: boolean;
  is_locked: boolean;
  open_count: number;
  last_opened_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ToolFull extends ToolMetadata {
  html_content: string;
}

export interface ToolInput {
  title: string;
  description: string;
  category: string;
  tags: string[];
  icon: string;
  accent: string;
  html_content: string;
  is_pinned: boolean;
  is_locked: boolean;
}

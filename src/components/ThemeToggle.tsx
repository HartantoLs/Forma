"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { getTheme, toggleTheme, type Theme } from "@/lib/theme";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(getTheme());
    const on = (e: Event) => setTheme((e as CustomEvent<Theme>).detail);
    window.addEventListener("forma-theme", on);
    return () => window.removeEventListener("forma-theme", on);
  }, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="icon-btn"
      aria-label="Toggle theme"
      title={theme === "light" ? "Switch to Midnight" : "Switch to Frost"}
    >
      {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
}

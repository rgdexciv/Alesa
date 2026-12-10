"use client";

import { Moon, Sun } from "lucide-react";
import { setTheme, useTheme } from "@/lib/theme";

export function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      className="flex size-14 shrink-0 items-center justify-center rounded-md border-2 border-line transition-transform duration-100 active:scale-95 active:bg-surface"
    >
      <Icon aria-hidden="true" className="size-6" />
    </button>
  );
}

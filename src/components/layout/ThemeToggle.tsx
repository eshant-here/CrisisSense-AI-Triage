"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { useLocale } from "./LocaleProvider";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLocale();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3 text-sm font-medium transition-colors"
      style={{
        backgroundColor: "var(--color-surface-subtle)",
        borderColor: "var(--color-border)",
        color: "var(--color-text)",
      }}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{t.common.light}</span>
        </>
      ) : (
        <>
          <Moon className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{t.common.dark}</span>
        </>
      )}
    </button>
  );
}

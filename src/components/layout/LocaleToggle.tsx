"use client";

import { useLocale } from "./LocaleProvider";
import { LocaleCode } from "@/lib/i18n/dictionaries";

const LOCALES: Array<{ code: LocaleCode; label: string }> = [
  { code: "en", label: "EN" },
  { code: "hi", label: "HI" },
  { code: "bn", label: "BN" },
];

export function LocaleToggle() {
  const { locale, setLocale } = useLocale();

  return (
    <div
      role="group"
      aria-label="Interface language"
      className="inline-flex items-center rounded-[var(--radius-md)] border p-0.5"
      style={{
        backgroundColor: "var(--color-surface-subtle)",
        borderColor: "var(--color-border)",
      }}
    >
      {LOCALES.map((item) => {
        const active = locale === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLocale(item.code)}
            aria-pressed={active}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-sm)] px-2 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: active ? "var(--color-surface)" : "transparent",
              color: active ? "var(--color-primary)" : "var(--color-text-muted)",
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

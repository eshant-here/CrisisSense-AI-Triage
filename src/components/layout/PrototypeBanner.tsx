"use client";

import { AlertTriangle } from "lucide-react";
import { useLocale } from "./LocaleProvider";

export function PrototypeBanner() {
  const { t } = useLocale();

  return (
    <div
      role="region"
      aria-label="Decision-support prototype disclaimer"
      className="sticky top-0 z-50 w-full border-b px-4 py-1.5 text-center text-xs font-semibold"
      style={{
        backgroundColor: "var(--color-warning-bg)",
        borderColor: "var(--color-warning)",
        color: "var(--color-warning)",
      }}
    >
      <div className="mx-auto flex max-w-[1360px] items-center justify-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.banner.notice}</span>
      </div>
    </div>
  );
}

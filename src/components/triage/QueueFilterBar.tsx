"use client";

import React from "react";
import { Search } from "lucide-react";

interface QueueFilterBarProps {
  search: string;
  urgencyFilter: string;
  reviewFilter: string;
  searchPlaceholder: string;
  onSearchChange: (value: string) => void;
  onUrgencyChange: (value: string) => void;
  onReviewChange: (value: string) => void;
}

const URGENCY_OPTIONS = [
  { value: "", label: "All", dot: "var(--color-text-muted)" },
  { value: "Critical", label: "Critical", dot: "var(--color-error)" },
  { value: "High", label: "High", dot: "var(--color-warning)" },
  { value: "Medium", label: "Medium", dot: "var(--color-primary)" },
  { value: "Low", label: "Low", dot: "var(--color-success)" },
] as const;

/**
 * Search, urgency segmented pill switcher, and verification state filter bar.
 */
export function QueueFilterBar({
  search,
  urgencyFilter,
  reviewFilter,
  searchPlaceholder,
  onSearchChange,
  onUrgencyChange,
  onReviewChange,
}: QueueFilterBarProps) {
  return (
    <div
      className="flex flex-col gap-2.5 rounded-[var(--radius-lg)] border p-2.5 lg:flex-row lg:items-center lg:justify-between"
      style={{
        backgroundColor: "var(--color-surface)",
        borderColor: "var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="relative flex-1 min-w-[220px]">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
          style={{ color: "var(--color-text-muted)" }}
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search incidents"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-10 w-full rounded-[var(--radius-md)] border pl-9 pr-3 text-sm"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Filter by urgency"
          className="flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] border p-1"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
          }}
        >
          {URGENCY_OPTIONS.map((opt) => {
            const active = urgencyFilter === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                aria-pressed={active}
                onClick={() => onUrgencyChange(opt.value)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-all"
                style={{
                  backgroundColor: active ? "var(--color-surface)" : "transparent",
                  color: active ? "var(--color-text)" : "var(--color-text-muted)",
                  boxShadow: active ? "var(--shadow-sm)" : "none",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: opt.dot }}
                  aria-hidden="true"
                />
                {opt.label}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filter by verification status"
          value={reviewFilter}
          onChange={(e) => onReviewChange(e.target.value)}
          className="h-10 rounded-[var(--radius-md)] border px-3 text-xs font-semibold"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          <option value="">All Verification States</option>
          <option value="true">Needs Human Verification</option>
          <option value="false">Verified / Clear</option>
        </select>
      </div>
    </div>
  );
}

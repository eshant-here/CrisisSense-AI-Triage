"use client";

import React from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui";

interface BulkUploadFormProps {
  bulkText: string;
  isSubmitting: boolean;
  bulkSummary: { total: number; succeeded: number; failed: number } | null;
  submitLabel: string;
  onTextChange: (value: string) => void;
  onFileError: (msg: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Multi-message batch uploader supporting .txt, .csv, and JSON array paste/file upload.
 */
export function BulkUploadForm({
  bulkText,
  isSubmitting,
  bulkSummary,
  submitLabel,
  onTextChange,
  onFileError,
  onSubmit,
}: BulkUploadFormProps) {
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      onFileError("Uploaded file exceeds the 1 MB safety limit.");
      return;
    }
    const text = await file.text();
    if (file.name.endsWith(".json")) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          const lines = parsed
            .map((item) => (typeof item === "string" ? item : item?.text ?? ""))
            .filter(Boolean);
          onTextChange(lines.slice(0, 50).join("\n"));
          return;
        }
      } catch {
        onFileError("Invalid JSON file format.");
        return;
      }
    }
    onTextChange(text);
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="bulk-file" className="text-sm font-medium" style={{ color: "var(--color-text)" }}>
          Upload `.txt`, `.csv`, or `.json` (optional)
        </label>
        <label
          htmlFor="bulk-file"
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border px-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Choose File
        </label>
        <input
          id="bulk-file"
          type="file"
          accept=".txt,.csv,.json"
          onChange={handleFileUpload}
          className="sr-only"
        />
      </div>

      <textarea
        aria-label="Bulk messages (one per line)"
        rows={7}
        value={bulkText}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder={
          "One message per line (max 50)...\nSector 5 Salt Lake pani bhar gaya 4 log trapped\nHowrah station er kache electric pole pore geche"
        }
        className="w-full rounded-[var(--radius-md)] border p-3 text-sm"
        style={{
          backgroundColor: "var(--color-surface-subtle)",
          borderColor: "var(--color-border)",
          color: "var(--color-text)",
        }}
      />

      <div className="flex items-center justify-between gap-2">
        {bulkSummary ? (
          <span className="text-xs font-semibold" style={{ color: "var(--color-success)" }}>
            Succeeded: {bulkSummary.succeeded} / {bulkSummary.total}
          </span>
        ) : (
          <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            Location-gated deduplication merges matching reports automatically.
          </span>
        )}
        <Button type="submit" variant="primary" isLoading={isSubmitting} loadingLabel="Processing...">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

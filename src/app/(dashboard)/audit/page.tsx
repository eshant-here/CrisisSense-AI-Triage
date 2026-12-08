"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { useLocale } from "@/components/layout/LocaleProvider";
import { apiFetch } from "@/lib/csrf";

interface AuditLogItem {
  id: string;
  actionType: "CONFIRM" | "EDIT" | "REJECT";
  operatorNote: string | null;
  createdAt: string;
  actor: { fullName: string; role: string; email: string };
  incident: { id: string; shortCode: string; urgency: string };
}

export default function AuditLogPage() {
  const { t } = useLocale();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setForbidden(false);
    try {
      const qs = actionFilter ? `?action_type=${actionFilter}` : "";
      const res = await apiFetch(`/api/v1/audit-logs${qs}`);
      if (res.status === 403) {
        setForbidden(true);
        setLoading(false);
        return;
      }
      const json = await res.json();
      setLogs(json.data ?? []);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.audit.title}</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
            {t.audit.subtitle}
          </p>
        </div>

        <select
          aria-label="Filter by verification action"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="h-10 rounded-[var(--radius-md)] border px-3 text-sm"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          <option value="">All Actions</option>
          <option value="CONFIRM">CONFIRM</option>
          <option value="EDIT">EDIT</option>
          <option value="REJECT">REJECT</option>
        </select>
      </div>

      {forbidden ? (
        <Card>
          <p className="text-sm font-medium" style={{ color: "var(--color-warning)" }}>
            Access Restricted (403): Audit log governance requires a SUPERVISOR, AUDITOR, or ADMIN role.
            Sign in as <span className="font-mono-code">arjun.supervisor@crisissense.local</span> or{" "}
            <span className="font-mono-code">meera.auditor@crisissense.local</span> to inspect full logs.
          </p>
        </Card>
      ) : (
        <Card accent="Medium">
          {loading ? (
            <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading audit trail">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="grid grid-cols-4 gap-3">
                  <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
                  <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
                  <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
                  <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
                </div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
              No verification actions recorded yet. Confirm, Edit, or Reject an incident in the Queue.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr style={{ backgroundColor: "var(--color-surface-subtle)" }}>
                    <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                      Timestamp
                    </th>
                    <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                      Incident
                    </th>
                    <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                      Action
                    </th>
                    <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                      Actor
                    </th>
                    <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                      Note
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((row) => (
                    <tr key={row.id} className="hover:bg-[var(--color-surface-subtle)]">
                      <td className="font-mono-code border-b px-3 py-2.5 text-xs" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
                        {new Date(row.createdAt).toLocaleString()}
                      </td>
                      <td className="border-b px-3 py-2.5" style={{ borderColor: "var(--color-border)" }}>
                        <Link
                          href={`/incidents/${row.incident.id}`}
                          className="font-mono-code font-semibold"
                          style={{ color: "var(--color-primary)" }}
                        >
                          {row.incident.shortCode}
                        </Link>
                      </td>
                      <td className="border-b px-3 py-2.5" style={{ borderColor: "var(--color-border)" }}>
                        <Badge
                          tone={
                            row.actionType === "CONFIRM"
                              ? "success"
                              : row.actionType === "EDIT"
                                ? "medium"
                                : "error"
                          }
                        >
                          {row.actionType}
                        </Badge>
                      </td>
                      <td className="border-b px-3 py-2.5 text-xs" style={{ borderColor: "var(--color-border)" }}>
                        {row.actor.fullName} ({row.actor.role})
                      </td>
                      <td className="border-b px-3 py-2.5 text-xs" style={{ borderColor: "var(--color-border)" }}>
                        {row.operatorNote ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, PhoneCall, X } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { apiFetch } from "@/lib/csrf";

export interface EditableIncident {
  id: string;
  short_code: string;
  urgency: string;
  location_raw: string | null;
  location_verified: string | null;
  people_count: number | null;
  injuries_summary: string | null;
  resources_needed?: string[];
  reason: string;
}

const STANDARD_RESOURCE_TAGS = [
  "rescue_boat",
  "medical_unit",
  "ambulance",
  "power_crew",
  "fire_unit",
  "road_clearance",
  "police_cordon",
  "food_water",
] as const;

interface EditIncidentModalProps {
  incident: EditableIncident | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function EditIncidentModal({ incident, onClose, onSaved }: EditIncidentModalProps) {
  const [urgency, setUrgency] = useState("High");
  const [locationVerified, setLocationVerified] = useState("");
  const [peopleCount, setPeopleCount] = useState("");
  const [injuriesSummary, setInjuriesSummary] = useState("");
  const [resourcesNeeded, setResourcesNeeded] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [operatorNote, setOperatorNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scriptLang, setScriptLang] = useState<"en" | "hi" | "bn">("hi");
  const [copiedScript, setCopiedScript] = useState(false);

  const callbackScripts: Record<"en" | "hi" | "bn", string> = {
    en: `Crisis Control Room callback for ${incident?.short_code ?? ""}: Please confirm your exact street/landmark, number of people stranded, and any urgent medical injuries.`,
    hi: `क्राइसिस कंट्रोल रूम से कॉल (${incident?.short_code ?? ""}): कृपया अपना सटीक स्थान/लैंडमार्क, फंसे लोगों की संख्या और किसी चोट या मेडिकल इमरजेंसी की पुष्टि करें।`,
    bn: `ক্রাইসিস কন্ট্রোল রুম থেকে কল (${incident?.short_code ?? ""}): অনুগ্রহ করে আপনার সঠিক অবস্থান/ল্যান্ডমার্ক, আটকে পড়া মানুষের সংখ্যা এবং জরুরি আঘাতের তথ্য নিশ্চিত করুন।`,
  };

  useEffect(() => {
    if (!incident) return;
    setUrgency(incident.urgency);
    setLocationVerified(incident.location_verified ?? incident.location_raw ?? "");
    setPeopleCount(incident.people_count !== null ? String(incident.people_count) : "");
    setInjuriesSummary(incident.injuries_summary ?? "");
    setResourcesNeeded(Array.isArray(incident.resources_needed) ? incident.resources_needed : []);
    setReason(incident.reason);
    setOperatorNote("");
    setError(null);
  }, [incident]);

  useEffect(() => {
    if (!incident) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [incident, isSaving, onClose]);

  if (!incident) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);

    try {
      const parsedPeople =
        peopleCount.trim() === "" ? null : Math.max(0, Number.parseInt(peopleCount, 10));

      const res = await apiFetch(`/api/v1/incidents/${incident.id}/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action_type: "EDIT",
          edits: {
            urgency,
            location_verified: locationVerified.trim() || null,
            people_count: Number.isNaN(parsedPeople) ? null : parsedPeople,
            injuries_summary: injuriesSummary.trim() || null,
            resources_needed: resourcesNeeded,
            reason: reason.trim(),
          },
          operator_note: operatorNote.trim() || "Verified and edited by control-room operator.",
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Failed to save incident edits.");
        setIsSaving(false);
        return;
      }

      setIsSaving(false);
      onSaved(`Incident ${incident.short_code} edited and verified.`);
    } catch {
      setError("Network error while saving edits.");
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: "rgba(11, 17, 32, 0.72)" }}
    >
      <div
        className="cs-modal-in w-full max-w-[640px] rounded-[var(--radius-lg)] border p-5 sm:p-6"
        style={{
          backgroundColor: "var(--color-surface)",
          borderColor: "var(--color-border)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="edit-modal-title" className="text-lg font-semibold" style={{ color: "var(--color-text)" }}>
            Edit &amp; Verify {incident.short_code}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-[var(--radius-md)] border px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-error-bg)",
              borderColor: "var(--color-error)",
              color: "var(--color-error)",
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-urgency" className="text-sm font-medium" style={{ color: "var(--color-text)" }}>
                Urgency Tier
              </label>
              <select
                id="edit-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                disabled={isSaving}
                className="h-10 rounded-[var(--radius-md)] border px-3 text-base"
                style={{
                  backgroundColor: "var(--color-surface-subtle)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-text)",
                }}
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <Input
              label="People Count (optional)"
              type="number"
              min={0}
              value={peopleCount}
              onChange={(e) => setPeopleCount(e.target.value)}
              placeholder="Unknown if blank"
              disabled={isSaving}
            />
          </div>

          <Input
            label="Verified Location"
            type="text"
            value={locationVerified}
            onChange={(e) => setLocationVerified(e.target.value)}
            placeholder="e.g., Ward 14, Dum Dum Park, Kolkata"
            helperText="Leave empty if location remains unconfirmed; only verified locations appear on /map."
            disabled={isSaving}
          />

          <Input
            label="Injuries / Medical Summary"
            type="text"
            value={injuriesSummary}
            onChange={(e) => setInjuriesSummary(e.target.value)}
            placeholder="None or describe injuries"
            disabled={isSaving}
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium" style={{ color: "var(--color-text)" }}>
              Advisory Resources Needed
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Resources needed">
              {Array.from(new Set([...STANDARD_RESOURCE_TAGS, ...resourcesNeeded])).map((tag) => {
                const selected = resourcesNeeded.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    disabled={isSaving}
                    aria-pressed={selected}
                    onClick={() =>
                      setResourcesNeeded((prev) =>
                        prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
                      )
                    }
                    className="rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: selected
                        ? "var(--color-primary)"
                        : "var(--color-surface-subtle)",
                      borderColor: selected ? "var(--color-primary)" : "var(--color-border)",
                      color: selected ? "#F8FAFC" : "var(--color-text-muted)",
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Triage Reason"
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isSaving}
          />

          <Input
            label="Operator Audit Note"
            type="text"
            value={operatorNote}
            onChange={(e) => setOperatorNote(e.target.value)}
            placeholder="e.g., Caller confirmed landmark via callback"
            disabled={isSaving}
          />

          {/* Multilingual Callback Verification Script */}
          <div
            className="rounded-[var(--radius-md)] border p-3 text-xs"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
            }}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: "var(--color-text)" }}>
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                Callback Verification Script
              </span>
              <div className="flex items-center gap-1">
                {(["en", "hi", "bn"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setScriptLang(lang)}
                    className="rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-semibold uppercase"
                    style={{
                      backgroundColor: scriptLang === lang ? "var(--color-primary)" : "var(--color-surface)",
                      borderColor: "var(--color-border)",
                      color: scriptLang === lang ? "#F8FAFC" : "var(--color-text-muted)",
                    }}
                  >
                    {lang}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(callbackScripts[scriptLang]);
                      setCopiedScript(true);
                      setTimeout(() => setCopiedScript(false), 1500);
                    } catch {
                      setError("Clipboard access unavailable in this browser context.");
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--color-surface)",
                    borderColor: "var(--color-border)",
                    color: "var(--color-text)",
                  }}
                >
                  {copiedScript ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedScript ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <p style={{ color: "var(--color-text-muted)" }}>{callbackScripts[scriptLang]}</p>
          </div>

          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSaving} loadingLabel="Saving...">
              Save &amp; Verify
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

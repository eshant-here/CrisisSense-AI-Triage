import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { PrototypeBanner } from "@/components/layout/PrototypeBanner";
import { LocaleProvider } from "@/components/layout/LocaleProvider";
import { LocaleToggle } from "@/components/layout/LocaleToggle";
import { Badge, Button, Card, Input } from "@/components/ui";
import { EditIncidentModal } from "@/components/incident/EditIncidentModal";
import { EarlyWarningStrip } from "@/components/triage/EarlyWarningStrip";
import { QueueIncidentCard } from "@/components/triage/QueueIncidentCard";
import { ExtractionPreviewPanel } from "@/components/ingest/ExtractionPreviewPanel";
import { QueueMetricsStrip } from "@/components/triage/QueueMetricsStrip";
import { QueueFilterBar } from "@/components/triage/QueueFilterBar";
import { ReplayControls } from "@/components/ingest/ReplayControls";
import { SuggestionsPanel } from "@/components/incident/SuggestionsPanel";
import { AgentTraceTimeline } from "@/components/incident/AgentTraceTimeline";
import { VerifiedIncidentMap } from "@/components/map/VerifiedIncidentMap";
import GlobalLoading from "@/app/loading";

describe("Phase 1 Safety Shell & DESIGN.md UI Primitives", () => {
  it("renders the mandatory decision-support prototype disclaimer", () => {
    render(<PrototypeBanner />);
    expect(screen.getByText(/Decision-support simulation only/i)).toBeInTheDocument();
    expect(screen.getByText(/Never auto-dispatches responders/i)).toBeInTheDocument();
  });

  it("renders Button loading and disabled states cleanly", () => {
    render(
      <Button isLoading loadingLabel="Triaging...">
        Submit
      </Button>
    );
    const btn = screen.getByRole("button");
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toHaveTextContent("Triaging...");
  });

  it("renders Input error state with aria-invalid and error message", () => {
    render(<Input label="Operator Email" error="Email is required" />);
    const input = screen.getByLabelText("Operator Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Email is required")).toBeInTheDocument();
  });

  it("renders Card and Urgency Badge labels", () => {
    render(
      <Card accent="Critical">
        <Badge tone="critical">CRITICAL</Badge>
      </Card>
    );
    expect(screen.getByText("CRITICAL")).toBeInTheDocument();
  });

  it("renders interactive 3D card styling and pulsing badge beacon", () => {
    const { container } = render(
      <Card accent="Critical" interactive>
        <Badge tone="critical" pulse>
          URGENT
        </Badge>
      </Card>
    );
    expect(container.querySelector(".cs-card-3d")).not.toBeNull();
    expect(container.querySelector(".cs-beacon-ring")).not.toBeNull();
    expect(screen.getByText("URGENT")).toBeInTheDocument();
  });

  it("renders EarlyWarningStrip surge alert with 3D card and beacon, and GlobalLoading 3D orbit", () => {
    const { container: ewContainer } = render(
      <EarlyWarningStrip
        zones={[
          {
            zone: "Salt Lake Sector 5",
            incident_count: 3,
            total_reports: 5,
            total_people_reported: 18,
            top_resources: [{ resource: "rescue_boat", count: 3 }],
            surge_level: "SURGE_ALERT",
            forecast_rain_48h_mm: 95,
            forecast_wind_48h_kmh: 55,
            incoming_storm_risk: "SEVERE",
          },
        ]}
      />
    );
    expect(ewContainer.querySelector(".cs-card-3d")).not.toBeNull();
    expect(ewContainer.querySelector(".cs-beacon-ring")).not.toBeNull();
    expect(screen.getByText("SURGE")).toBeInTheDocument();

    const { container: loadContainer } = render(<GlobalLoading />);
    expect(loadContainer.querySelector('[role="status"]')).not.toBeNull();
    expect(loadContainer.querySelector(".cs-shimmer")).not.toBeNull();
    expect(screen.getByText("Loading Workspace...")).toBeInTheDocument();
  });

  it("uses NASA GIBS default latest pass URL and falls back to VIIRS on tile error", () => {
    const origResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;

    try {
      const incident = {
        id: "550e8400-e29b-41d4-a716-446655440000",
        short_code: "CS-1001",
        urgency: "Critical" as const,
        location_verified: "Salt Lake Sector V, Kolkata",
        latitude: 22.5735,
        longitude: 88.4331,
        people_count: 4,
        reason: "Flooding reported.",
        duplicate_count: 1,
      };

      const { container } = render(
        <VerifiedIncidentMap incidents={[incident]} selected={incident} onSelect={() => {}} />
      );

      fireEvent.click(screen.getByRole("button", { name: "NASA Daily" }));
      const imgs = container.querySelectorAll("img");
      expect(imgs.length).toBeGreaterThan(0);
      expect(imgs[0].getAttribute("src")).toContain(
        "MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/"
      );

      fireEvent.error(imgs[0]);
      expect(imgs[0].getAttribute("src")).toContain(
        "VIIRS_SNPP_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/"
      );
      expect(screen.getByRole("button", { name: "Zoom in" }).className).toContain("h-10");
    } finally {
      globalThis.ResizeObserver = origResizeObserver;
    }
  });

  it("renders QueueIncidentCard and triggers confirm action", () => {
    let confirmedCode = "";
    render(
      <QueueIncidentCard
        incident={{
          id: "550e8400-e29b-41d4-a716-446655440000",
          short_code: "CS-2042",
          urgency: "Critical",
          severity_score: 92,
          status: "OPEN",
          verification_status: "PENDING",
          needs_human_verification: true,
          detected_language: "hi-en-mixed",
          location_raw: "Salt Lake Sector V",
          location_verified: null,
          is_location_verified: false,
          people_count: 6,
          injuries_summary: "Head injury",
          resources_needed: ["rescue_boat"],
          confidence: 0.88,
          reason: "Six people stranded with injury.",
          duplicate_count: 1,
          is_fallback_generated: false,
          latest_masked_text: "Sector V roof stranded [PHONE_MASKED_1122]",
          injection_flagged: false,
          created_at: "2026-12-09T10:00:00.000Z",
        }}
        rank={1}
        isFocused
        isMutating={false}
        labels={{
          inspectTrace: "Inspect Trace",
          confirm: "Confirm",
          edit: "Edit",
          reject: "Reject",
        }}
        onSelect={() => {}}
        onQuickAction={(inc, action) => {
          if (action === "CONFIRM") confirmedCode = inc.short_code;
        }}
        onEdit={() => {}}
      />
    );

    expect(screen.getByText("#1 \u00b7 CS-2042")).toBeInTheDocument();
    expect(screen.getByText(/Six people stranded with injury/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(confirmedCode).toBe("CS-2042");
  });

  it("renders ExtractionPreviewPanel standby pipeline and 40px LocaleToggle hit targets", () => {
    render(
      <>
        <ExtractionPreviewPanel title="Live Extraction Preview" isSubmitting={false} preview={null} />
        <LocaleProvider>
          <LocaleToggle />
        </LocaleProvider>
      </>
    );

    expect(screen.getByText("Standby")).toBeInTheDocument();
    expect(screen.getByText("Extractor")).toBeInTheDocument();
    expect(screen.getByText("Auditor")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "EN" }).className).toContain("min-h-[40px]");
  });

  it("renders QueueMetricsStrip and triggers QueueFilterBar urgency callback with aria-pressed", () => {
    let selectedUrgency = "";
    render(
      <>
        <QueueMetricsStrip
          summary={{
            critical_open: 3,
            needs_verification: 2,
            verified_locations: 1,
            total_open: 5,
          }}
          labels={{
            criticalOpen: "Critical Open",
            needsVerification: "Needs Verification",
            verifiedLocations: "Verified Locations",
            totalOpen: "Open Queue",
          }}
        />
        <QueueFilterBar
          search=""
          urgencyFilter=""
          reviewFilter=""
          searchPlaceholder="Search..."
          onSearchChange={() => {}}
          onUrgencyChange={(v) => {
            selectedUrgency = v;
          }}
          onReviewChange={() => {}}
        />
      </>
    );

    expect(screen.getByText("Critical Open")).toBeInTheDocument();
    const critBtn = screen.getByRole("button", { name: "Critical" });
    expect(critBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(critBtn);
    expect(selectedUrgency).toBe("Critical");
  });

  it("renders ReplayControls speed selectors and start button", () => {
    let speedSelected: 1 | 2 | 5 = 2;
    render(
      <ReplayControls
        replaySpeed={2}
        replaySession={null}
        isSubmitting={false}
        autoRunning={false}
        onSpeedChange={(s) => {
          speedSelected = s;
        }}
        onStartReplay={() => {}}
        onToggleAutoRun={() => {}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "5x" }));
    expect(speedSelected).toBe(5);
    expect(screen.getByRole("button", { name: "Start Simulate Night" })).toBeInTheDocument();
  });

  it("renders SuggestionsPanel advisory banner and AgentTraceTimeline stages", () => {
    render(
      <>
        <SuggestionsPanel
          suggestions={[
            {
              id: "sug-1",
              priorityRank: 1,
              teamType: "Swift Water Rescue",
              resourceItems: ["rescue_boat"],
              rationale: "Flooded terrace evacuation required.",
              advisoryOnly: true,
            },
          ]}
        />
        <AgentTraceTimeline
          modelUsed="gemini-3.5-flash-lite"
          traces={[
            {
              id: "tr-1",
              agentName: "Extractor",
              stageOrder: 1,
              promptVersion: "v1",
              latencyMs: 142,
              status: "SUCCESS",
              outputPayload: { urgency: "Critical" },
            },
          ]}
        />
      </>
    );

    expect(screen.getByText(/Never Auto-Dispatched/i)).toBeInTheDocument();
    expect(screen.getByText("#1 Swift Water Rescue")).toBeInTheDocument();
    expect(screen.getByText("1. Extractor (v1)")).toBeInTheDocument();
    expect(screen.getByText("142ms")).toBeInTheDocument();
  });

  it("renders and toggles advisory resources_needed chips in EditIncidentModal", () => {
    render(
      <EditIncidentModal
        incident={{
          id: "550e8400-e29b-41d4-a716-446655440000",
          short_code: "CS-1001",
          urgency: "Critical",
          location_raw: "Salt Lake Sector 5",
          location_verified: null,
          people_count: 4,
          injuries_summary: null,
          resources_needed: ["rescue_boat"],
          reason: "Flooding reported.",
        }}
        onClose={() => {}}
        onSaved={() => {}}
      />
    );

    const boatBtn = screen.getByRole("button", { name: "rescue_boat" });
    const medBtn = screen.getByRole("button", { name: "medical_unit" });
    expect(boatBtn).toHaveAttribute("aria-pressed", "true");
    expect(medBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(medBtn);
    expect(medBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("switches UI text to Hindi and Bengali via LocaleToggle", () => {
    render(
      <LocaleProvider>
        <LocaleToggle />
        <PrototypeBanner />
      </LocaleProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "HI" }));
    expect(screen.getByText(/प्रोटोटाइप सूचना/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "BN" }));
    expect(screen.getByText(/প্রোটোটাইপ বিজ্ঞপ্তি/i)).toBeInTheDocument();
  });
});

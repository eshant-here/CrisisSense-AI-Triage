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
    expect(loadContainer.querySelector(".cs-orbit-3d")).not.toBeNull();
    expect(loadContainer.querySelector(".cs-shimmer")).not.toBeNull();
    expect(screen.getByText("Loading Tactical Workspace...")).toBeInTheDocument();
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

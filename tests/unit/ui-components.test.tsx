import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { PrototypeBanner } from "@/components/layout/PrototypeBanner";
import { LocaleProvider } from "@/components/layout/LocaleProvider";
import { LocaleToggle } from "@/components/layout/LocaleToggle";
import { Badge, Button, Card, Input } from "@/components/ui";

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

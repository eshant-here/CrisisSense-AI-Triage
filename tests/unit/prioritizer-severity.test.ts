// @vitest-environment node
import { describe, expect, it } from "vitest";
import { computeLifeSafetySeverityScore } from "@/server/agents/prioritizer";

describe("De-Biased Life-Safety Severity Tie-Breaker", () => {
  it("ranks severe rural Assam report above lower-severity urban incident regardless of message volume", () => {
    const assamSevereScore = computeLifeSafetySeverityScore({
      urgency: "Critical",
      injuries: "Elderly person unconscious",
      peopleCount: 8,
      text: "Heavy flood in Assam village, roof submerged, 8 people trapped, elder unconscious",
    });

    const denseCityScore = computeLifeSafetySeverityScore({
      urgency: "Critical",
      injuries: null,
      peopleCount: 2,
      text: "Waterlogging on ground floor, 2 people stranded",
    });

    expect(assamSevereScore).toBeGreaterThan(denseCityScore);
    expect(assamSevereScore).toBeGreaterThanOrEqual(90);
  });

  it("maintains strict monotonic tier separation (Critical > High > Medium > Low)", () => {
    const crit = computeLifeSafetySeverityScore({ urgency: "Critical", text: "Help" });
    const high = computeLifeSafetySeverityScore({ urgency: "High", text: "Help" });
    const med = computeLifeSafetySeverityScore({ urgency: "Medium", text: "Help" });
    const low = computeLifeSafetySeverityScore({ urgency: "Low", text: "Help" });

    expect(crit).toBeGreaterThan(high);
    expect(high).toBeGreaterThan(med);
    expect(med).toBeGreaterThan(low);
  });
});

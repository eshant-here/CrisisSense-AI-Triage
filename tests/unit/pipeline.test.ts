// @vitest-environment node
import { describe, expect, it } from "vitest";
import { runTriagePipeline } from "@/server/agents/pipeline";
import { runAuditorAgent } from "@/server/agents/auditor";
import { runPlannerAgent } from "@/server/agents/planner";
import { guardUntrustedMessage } from "@/server/security/prompt-guard";

describe("Multi-Agent Pipeline, Zero-Hallucination Auditor & Advisory Planner", () => {
  it("produces 5 ordered stage traces and advisory-only suggestions", async () => {
    const text = "Sector 5 Salt Lake pani bhar gaya hai 4 log trapped baby has fever";
    const guarded = guardUntrustedMessage(text);

    const out = await runTriagePipeline({
      wrappedPayload: guarded.wrappedPayload,
      maskedText: text,
      injectionFlagged: guarded.injectionFlagged,
      skipDedup: true,
    });

    expect(out.traces.map((t) => t.agentName)).toEqual([
      "EXTRACTOR",
      "PRIORITIZER",
      "DEDUPER",
      "PLANNER",
      "AUDITOR",
    ]);
    expect(out.urgency).toBe("Critical");
    expect(out.suggestions.length).toBeGreaterThan(0);
    expect(out.suggestions.every((s) => s.advisoryOnly === true)).toBe(true);
  });

  it("clears ungrounded hallucinated locations in Auditor", () => {
    const audited = runAuditorAgent({
      extraction: {
        language: "hi-en-mixed",
        location: "Fake Hallucinated Flyover",
        people_count: 2,
        injuries: null,
        resources_needed: ["rescue_boat"],
        urgency: "High",
        confidence: 0.9,
        reason: "Flooding reported.",
      },
      maskedText: "Please help pani ghar ke andar aa gaya hai",
      isFallback: false,
      injectionFlagged: false,
    });

    expect(audited.sanitizedExtraction.location).toBeNull();
    expect(audited.needsHumanVerification).toBe(true);
    expect(audited.flags).toContain("UNGROUNDED_LOCATION_CLEARED");
    expect(audited.flags).toContain("MISSING_LOCATION");
  });

  it("never generates suggestions with advisoryOnly false", () => {
    const suggestions = runPlannerAgent(["rescue_boat", "medical_unit", "power_crew"], "Critical");
    expect(suggestions.length).toBe(3);
    for (const s of suggestions) {
      expect(s.advisoryOnly).toBe(true);
    }
  });
});

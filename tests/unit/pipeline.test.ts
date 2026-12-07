// @vitest-environment node
import { describe, expect, it } from "vitest";
import { runTriagePipeline } from "@/server/agents/pipeline";
import { runAuditorAgent } from "@/server/agents/auditor";
import { runPlannerAgent } from "@/server/agents/planner";
import { runPrioritizerAgent } from "@/server/agents/prioritizer";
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

  it("rejects partial generic location tokens and flags transliterated Indic locations for review", () => {
    const partialMatch = runAuditorAgent({
      extraction: {
        language: "en",
        location: "Sector 999 Flyover",
        people_count: 1,
        injuries: null,
        resources_needed: [],
        urgency: "Medium",
        confidence: 0.9,
        reason: "Blocked road.",
      },
      maskedText: "Tree fell in sector 5 road",
      isFallback: false,
      injectionFlagged: false,
    });
    expect(partialMatch.sanitizedExtraction.location).toBeNull();
    expect(partialMatch.flags).toContain("UNGROUNDED_LOCATION_CLEARED");

    const transliterated = runAuditorAgent({
      extraction: {
        language: "hi",
        location: "Salt Lake Sector 5",
        people_count: 2,
        injuries: null,
        resources_needed: ["rescue_boat"],
        urgency: "High",
        confidence: 0.85,
        reason: "Flooding reported in Hindi.",
      },
      maskedText: "\u0938\u0949\u0932\u094D\u091F \u0932\u0947\u0915 \u0938\u0947\u0915\u094D\u091F\u0930 5 \u092E\u0947\u0902 \u092A\u093E\u0928\u0940 \u092D\u0930 \u0917\u092F\u093E \u0939\u0948",
      isFallback: false,
      injectionFlagged: false,
    });
    expect(transliterated.sanitizedExtraction.location).toBe("Salt Lake Sector 5");
    expect(transliterated.needsHumanVerification).toBe(true);
    expect(transliterated.flags).toContain("TRANSLITERATED_LOCATION_REVIEW");
  });

  it("does not escalate Low-urgency pranks to Critical in Prioritizer", () => {
    const res = runPrioritizerAgent(
      {
        language: "hi-en-mixed",
        location: null,
        people_count: null,
        injuries: null,
        resources_needed: [],
        urgency: "Low",
        confidence: 0.3,
        reason: "Suspected prank.",
      },
      "bro lol free boat ride drowning in pool"
    );
    expect(res.urgency).toBe("Low");
    expect(res.adjusted).toBe(false);
  });
});

// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const { mockFindMany, mockCount, mockEvalCreate, mockRunPipeline } = vi.hoisted(() => ({
  mockFindMany: vi.fn(),
  mockCount: vi.fn(),
  mockEvalCreate: vi.fn(),
  mockRunPipeline: vi.fn(),
}));

vi.mock("@/server/db", () => ({
  db: {
    benchmarkCase: {
      findMany: mockFindMany,
      count: mockCount,
    },
    evaluationRun: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: mockEvalCreate,
    },
  },
}));

vi.mock("@/server/agents/pipeline", () => ({
  PIPELINE_VERSION: "v1.0-test",
  runTriagePipeline: mockRunPipeline,
}));

import { runAuditorAgent } from "@/server/agents/auditor";
import { runTrustEvaluation } from "@/server/services/trust.service";
import type { TriageExtractionData } from "@/lib/validators/triage";

function makeExtraction(overrides: Partial<TriageExtractionData> = {}): TriageExtractionData {
  return {
    language: "en",
    location: "Salt Lake Sector 5",
    people_count: 4,
    injuries: null,
    resources_needed: ["rescue_boat"],
    urgency: "High",
    confidence: 0.9,
    reason: "Four people trapped by flooding.",
    ...overrides,
  };
}

describe("Auditor Agent Zero-Hallucination & Trust Evaluation Service", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("clears fabricated locations ungrounded in Latin source text", () => {
    const res = runAuditorAgent({
      extraction: makeExtraction({ location: "Marina Beach Chennai" }),
      maskedText: "Water rising inside ground floor apartment please help",
      isFallback: false,
      injectionFlagged: false,
    });

    expect(res.sanitizedExtraction.location).toBeNull();
    expect(res.flags).toContain("UNGROUNDED_LOCATION_CLEARED");
    expect(res.flags).toContain("MISSING_LOCATION");
    expect(res.needsHumanVerification).toBe(true);
  });

  it("preserves transliterated location from Indic scripts with review flag", () => {
    const bengaliText = "\u09b9\u09be\u0993\u09a1\u09bc\u09be \u09b8\u09cd\u099f\u09c7\u09b6\u09a8 \u099c\u09b2";
    const res = runAuditorAgent({
      extraction: makeExtraction({ location: "Howrah Station", language: "bn" }),
      maskedText: bengaliText,
      isFallback: false,
      injectionFlagged: false,
    });

    expect(res.sanitizedExtraction.location).toBe("Howrah Station");
    expect(res.flags).toContain("TRANSLITERATED_LOCATION_REVIEW");
    expect(res.needsHumanVerification).toBe(true);
  });

  it("flags low confidence, fallback, injection, prank, and dry-weather anomalies", () => {
    const res = runAuditorAgent({
      extraction: makeExtraction({ confidence: 0.4 }),
      maskedText: "Salt Lake Sector 5 flood free boat ride lol",
      isFallback: true,
      injectionFlagged: true,
      weather: {
        locationLabel: "Salt Lake",
        latitude: 22.57,
        longitude: 88.43,
        rain3dMm: 0,
        maxWindKmh: 12,
        severityLevel: "DRY",
        forecastRain48hMm: 0,
        forecastMaxWind48hKmh: 10,
        incomingStormRisk: "LOW",
        summary: "Dry past 72h",
        source: "open-meteo",
      },
    });

    expect(res.flags).toEqual(
      expect.arrayContaining([
        "LOW_CONFIDENCE",
        "FALLBACK_ENGINE_USED",
        "PROMPT_INJECTION_DETECTED",
        "SUSPECTED_PRANK",
        "WEATHER_ANOMALY_DRY_3D",
      ])
    );
    expect(res.needsHumanVerification).toBe(true);
  });

  it("computes Trust evaluation rates and detects fabricated fields", async () => {
    mockFindMany.mockResolvedValueOnce([
      {
        caseCode: "BM-01",
        inputMessage: "Salt Lake Sector 5 water rising 4 people trapped",
        expectedUrgency: "High",
        expectedLocation: "Salt Lake Sector 5",
        expectedPeopleCount: 4,
      },
      {
        caseCode: "BM-02",
        inputMessage: "Help water inside house please send boat",
        expectedUrgency: "High",
        expectedLocation: null,
        expectedPeopleCount: null,
      },
    ]);

    mockRunPipeline
      .mockResolvedValueOnce({
        urgency: "High",
        isFallback: false,
        needsHumanVerification: false,
        extraction: makeExtraction(),
      })
      .mockResolvedValueOnce({
        urgency: "Medium",
        isFallback: true,
        needsHumanVerification: true,
        extraction: makeExtraction({
          urgency: "Medium",
          location: "Invented Street",
          people_count: 2,
          confidence: 0.4,
        }),
      });

    mockEvalCreate.mockImplementation(async ({ data }) => ({ id: "run-1", ...data }));

    const result = await runTrustEvaluation("auditor-1");
    expect(result.run.totalCases).toBe(2);
    expect(result.run.schemaValidityRate).toBe(1);
    expect(result.run.urgencyAccuracy).toBe(0.5);
    expect(result.run.hallucinationRate).toBe(0.5);
    expect(result.run.fallbackRate).toBe(0.5);
  });
});

import { db } from "@/server/db";
import { PIPELINE_VERSION, runTriagePipeline } from "@/server/agents/pipeline";
import { sanitizeCitizenText } from "@/server/security/sanitizer";
import { maskCitizenPii } from "@/server/security/pii-masker";
import { guardUntrustedMessage } from "@/server/security/prompt-guard";
import { extractionSchema } from "@/lib/validators/triage";

export const ACTIVE_PROMPT_VERSIONS = [
  { agent: "EXTRACTOR", version: "extractor.v1", file: "prompts/extractor.v1.md" },
  { agent: "PRIORITIZER", version: "prioritizer.v1", file: "prompts/prioritizer.v1.md" },
  { agent: "DEDUPER", version: "deduper.v1", file: "prompts/deduper.v1.md" },
  { agent: "PLANNER", version: "planner.v1", file: "prompts/planner.v1.md" },
  { agent: "AUDITOR", version: "auditor.v1", file: "prompts/auditor.v1.md" },
];

export async function getLatestTrustMetrics() {
  const [latestRun, totalBenchmarkCases] = await Promise.all([
    db.evaluationRun.findFirst({ orderBy: { createdAt: "desc" } }),
    db.benchmarkCase.count({ where: { isActive: true } }),
  ]);

  return {
    latest_run: latestRun,
    total_benchmark_cases: totalBenchmarkCases,
    prompt_versions: ACTIVE_PROMPT_VERSIONS,
  };
}

export async function runTrustEvaluation(triggeredById: string) {
  const cases = await db.benchmarkCase.findMany({
    where: { isActive: true },
    orderBy: { caseCode: "asc" },
  });

  let validSchemas = 0;
  let urgencyMatches = 0;
  let hallucinations = 0;
  let fallbackCount = 0;

  const perCaseResults: Array<Record<string, unknown>> = [];

  for (const bm of cases) {
    const clean = sanitizeCitizenText(bm.inputMessage);
    const pii = maskCitizenPii(clean);
    const guarded = guardUntrustedMessage(pii.maskedText);

    const out = await runTriagePipeline({
      wrappedPayload: guarded.wrappedPayload,
      maskedText: pii.maskedText,
      injectionFlagged: guarded.injectionFlagged,
      skipDedup: true,
    });

    const schemaValid = extractionSchema.safeParse(out.extraction).success;
    if (schemaValid) validSchemas += 1;
    if (out.isFallback) fallbackCount += 1;

    const urgencyMatch = out.urgency === bm.expectedUrgency;
    if (urgencyMatch) urgencyMatches += 1;

    // Hallucination check: expected_location was null, yet model returned non-null location;
    // OR expected_people_count was null, yet model invented a non-null count.
    const fabricatedLocation = bm.expectedLocation === null && out.extraction.location !== null;
    const fabricatedPeople =
      bm.expectedPeopleCount === null && out.extraction.people_count !== null;
    const hallucinated = fabricatedLocation || fabricatedPeople;
    if (hallucinated) hallucinations += 1;

    perCaseResults.push({
      case_code: bm.caseCode,
      expected_urgency: bm.expectedUrgency,
      predicted_urgency: out.urgency,
      expected_location: bm.expectedLocation,
      predicted_location: out.extraction.location,
      needs_human_verification: out.needsHumanVerification,
      is_fallback: out.isFallback,
      hallucinated,
      urgency_match: urgencyMatch,
    });
  }

  const total = Math.max(1, cases.length);
  const run = await db.evaluationRun.create({
    data: {
      triggeredById,
      pipelineVersion: PIPELINE_VERSION,
      totalCases: cases.length,
      schemaValidityRate: Number((validSchemas / total).toFixed(4)),
      urgencyAccuracy: Number((urgencyMatches / total).toFixed(4)),
      hallucinationRate: Number((hallucinations / total).toFixed(4)),
      fallbackRate: Number((fallbackCount / total).toFixed(4)),
      perCaseResults: perCaseResults as object,
    },
  });

  return {
    run,
    prompt_versions: ACTIVE_PROMPT_VERSIONS,
  };
}

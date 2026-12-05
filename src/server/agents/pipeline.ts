import { TriageExtractionData, UrgencyLevel } from "@/lib/validators/triage";
import { runExtractorAgent } from "./extractor";
import { runPrioritizerAgent } from "./prioritizer";
import { runDeduperAgent } from "./deduper";
import { PlannedSuggestion, runPlannerAgent } from "./planner";
import { runAuditorAgent } from "./auditor";

export const PIPELINE_VERSION = "v1.0.0";

export interface StageTraceRecord {
  agentName: "EXTRACTOR" | "PRIORITIZER" | "DEDUPER" | "PLANNER" | "AUDITOR";
  stageOrder: number;
  promptVersion: string;
  status: "SUCCESS" | "FALLBACK" | "SKIPPED" | "FAILED";
  inputSummary: Record<string, unknown>;
  outputPayload: Record<string, unknown>;
  latencyMs: number;
  errorMessage: string | null;
}

export interface PipelineOutput {
  pipelineVersion: string;
  modelUsed: string;
  isFallback: boolean;
  extraction: TriageExtractionData;
  urgency: UrgencyLevel;
  urgencyRank: number;
  reason: string;
  needsHumanVerification: boolean;
  auditFlags: string[];
  matchedIncidentId: string | null;
  matchedShortCode: string | null;
  suggestions: PlannedSuggestion[];
  traces: StageTraceRecord[];
  totalLatencyMs: number;
}

/**
 * Runs the 5-stage CrisisSense multi-agent triage pipeline:
 * Extractor -> Prioritizer -> Deduper (location-gated) -> Planner (advisory-only) -> Auditor.
 */
export async function runTriagePipeline(params: {
  wrappedPayload: string;
  maskedText: string;
  injectionFlagged: boolean;
  skipDedup?: boolean;
}): Promise<PipelineOutput> {
  const pipelineStart = Date.now();
  const traces: StageTraceRecord[] = [];

  // 1. Extractor
  const extRes = await runExtractorAgent(
    params.wrappedPayload,
    params.maskedText,
    params.injectionFlagged
  );
  traces.push({
    agentName: "EXTRACTOR",
    stageOrder: 1,
    promptVersion: "extractor.v1",
    status: extRes.isFallback ? "FALLBACK" : "SUCCESS",
    inputSummary: { maskedLength: params.maskedText.length, injectionFlagged: params.injectionFlagged },
    outputPayload: extRes.extraction as unknown as Record<string, unknown>,
    latencyMs: extRes.latencyMs,
    errorMessage: extRes.errorMessage,
  });

  // 2. Prioritizer
  const prioStart = Date.now();
  const prioRes = runPrioritizerAgent(extRes.extraction, params.maskedText);
  traces.push({
    agentName: "PRIORITIZER",
    stageOrder: 2,
    promptVersion: "prioritizer.v1",
    status: "SUCCESS",
    inputSummary: { initialUrgency: extRes.extraction.urgency },
    outputPayload: { ...prioRes },
    latencyMs: Date.now() - prioStart,
    errorMessage: null,
  });

  // 3. Auditor (run location grounding BEFORE Deduper so ungrounded locations never merge)
  const audStart = Date.now();
  const audRes = runAuditorAgent({
    extraction: {
      ...extRes.extraction,
      urgency: prioRes.urgency,
      reason: prioRes.reason,
    },
    maskedText: params.maskedText,
    isFallback: extRes.isFallback,
    injectionFlagged: params.injectionFlagged,
  });

  // 4. Deduper (location-gated)
  const dedupStart = Date.now();
  const dedupRes = params.skipDedup
    ? {
        matchedIncidentId: null,
        matchedShortCode: null,
        reason: "Skipped deduplication in evaluation mode.",
      }
    : await runDeduperAgent(audRes.sanitizedExtraction.location);

  traces.push({
    agentName: "DEDUPER",
    stageOrder: 3,
    promptVersion: "deduper.v1",
    status: params.skipDedup ? "SKIPPED" : "SUCCESS",
    inputSummary: { location: audRes.sanitizedExtraction.location },
    outputPayload: { ...dedupRes },
    latencyMs: Date.now() - dedupStart,
    errorMessage: null,
  });

  // 5. Planner (advisory-only)
  const planStart = Date.now();
  const suggestions = runPlannerAgent(
    audRes.sanitizedExtraction.resources_needed,
    prioRes.urgency
  );
  traces.push({
    agentName: "PLANNER",
    stageOrder: 4,
    promptVersion: "planner.v1",
    status: "SUCCESS",
    inputSummary: { resourcesNeeded: audRes.sanitizedExtraction.resources_needed },
    outputPayload: { suggestions },
    latencyMs: Date.now() - planStart,
    errorMessage: null,
  });

  traces.push({
    agentName: "AUDITOR",
    stageOrder: 5,
    promptVersion: "auditor.v1",
    status: "SUCCESS",
    inputSummary: { confidence: audRes.sanitizedExtraction.confidence, isFallback: extRes.isFallback },
    outputPayload: {
      needsHumanVerification: audRes.needsHumanVerification,
      flags: audRes.flags,
    },
    latencyMs: Date.now() - audStart,
    errorMessage: null,
  });

  return {
    pipelineVersion: PIPELINE_VERSION,
    modelUsed: extRes.modelUsed,
    isFallback: extRes.isFallback,
    extraction: audRes.sanitizedExtraction,
    urgency: prioRes.urgency,
    urgencyRank: prioRes.urgencyRank,
    reason: audRes.sanitizedExtraction.reason,
    needsHumanVerification: audRes.needsHumanVerification,
    auditFlags: audRes.flags,
    matchedIncidentId: dedupRes.matchedIncidentId,
    matchedShortCode: dedupRes.matchedShortCode,
    suggestions,
    traces,
    totalLatencyMs: Date.now() - pipelineStart,
  };
}

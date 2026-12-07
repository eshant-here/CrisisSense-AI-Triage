import crypto from "crypto";
import { db } from "@/server/db";
import { AppError } from "@/server/security/errors";
import { sanitizeCitizenText } from "@/server/security/sanitizer";
import { encryptRawText, maskCitizenPii } from "@/server/security/pii-masker";
import { guardUntrustedMessage } from "@/server/security/prompt-guard";
import { runTriagePipeline } from "@/server/agents/pipeline";
import { TriageExtractionData, URGENCY_RANK, UrgencyLevel } from "@/lib/validators/triage";

export interface TriageIngestOutput {
  raw_message_id: string;
  incident_id: string;
  short_code: string;
  merged_into_existing: boolean;
  masked_text: string;
  extraction: TriageExtractionData;
  needs_human_verification: boolean;
  is_fallback: boolean;
  audit_flags: string[];
}

function generateShortCode(): string {
  const num = crypto.randomInt(2000, 99999);
  return `CS-${num}`;
}

export async function ingestSingleMessage(params: {
  rawText: string;
  sourceChannel: "MANUAL" | "BULK" | "VOICE" | "REPLAY";
  userId?: string | null;
  batchId?: string | null;
}): Promise<TriageIngestOutput> {
  const sanitized = sanitizeCitizenText(params.rawText);
  const pii = maskCitizenPii(sanitized);
  const guarded = guardUntrustedMessage(pii.maskedText);

  const pipeline = await runTriagePipeline({
    wrappedPayload: guarded.wrappedPayload,
    maskedText: pii.maskedText,
    injectionFlagged: guarded.injectionFlagged,
  });

  const result = await db.$transaction(async (tx) => {
    let incidentId = pipeline.matchedIncidentId;
    let shortCode = pipeline.matchedShortCode ?? "";
    let mergedIntoExisting = false;

    if (incidentId) {
      const existing = await tx.incident.findUnique({ where: { id: incidentId } });
      if (existing) {
        mergedIntoExisting = true;
        shortCode = existing.shortCode;
        const higherUrgency =
          pipeline.urgencyRank < existing.urgencyRank
            ? pipeline.urgency
            : (existing.urgency as UrgencyLevel);
        const higherRank = Math.min(pipeline.urgencyRank, existing.urgencyRank);
        const mergedResources = Array.from(
          new Set([
            ...(Array.isArray(existing.resourcesNeeded)
              ? existing.resourcesNeeded.map(String)
              : []),
            ...pipeline.extraction.resources_needed,
          ])
        );

        await tx.incident.update({
          where: { id: existing.id },
          data: {
            urgency: higherUrgency,
            urgencyRank: higherRank,
            duplicateCount: { increment: 1 },
            resourcesNeeded: mergedResources,
            needsHumanVerification:
              existing.needsHumanVerification || pipeline.needsHumanVerification,
          },
        });
      } else {
        incidentId = null;
      }
    }

    if (!incidentId) {
      let createdIncident: { id: string; shortCode: string } | null = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidateCode = generateShortCode();
        try {
          createdIncident = await tx.incident.create({
            data: {
              shortCode: candidateCode,
              urgency: pipeline.urgency,
              urgencyRank: URGENCY_RANK[pipeline.urgency],
              status: "OPEN",
              verificationStatus: "PENDING_REVIEW",
              needsHumanVerification: pipeline.needsHumanVerification,
              detectedLanguage: pipeline.extraction.language,
              locationRaw: pipeline.extraction.location,
              locationVerified: null,
              isLocationVerified: false,
              peopleCount: pipeline.extraction.people_count,
              injuriesSummary: pipeline.extraction.injuries,
              resourcesNeeded: pipeline.extraction.resources_needed,
              confidence: pipeline.extraction.confidence,
              reason: pipeline.reason,
              duplicateCount: 1,
              isFallbackGenerated: pipeline.isFallback,
            },
            select: { id: true, shortCode: true },
          });
          break;
        } catch (err) {
          const isUniqueCollision =
            typeof err === "object" &&
            err !== null &&
            "code" in err &&
            (err as { code?: string }).code === "P2002";
          if (!isUniqueCollision || attempt === 4) {
            throw err;
          }
        }
      }

      if (!createdIncident) {
        throw new AppError(500, "INCIDENT_CREATE_FAILED", "Could not allocate incident short code.");
      }

      shortCode = createdIncident.shortCode;
      incidentId = createdIncident.id;

      if (pipeline.suggestions.length > 0) {
        await tx.resourceSuggestion.createMany({
          data: pipeline.suggestions.map((s) => ({
            incidentId: createdIncident.id,
            priorityRank: s.priorityRank,
            teamType: s.teamType,
            resourceItems: s.resourceItems,
            rationale: s.rationale,
            advisoryOnly: true,
          })),
        });
      }
    }

    const rawMessage = await tx.rawMessage.create({
      data: {
        incidentId,
        ingestedById: params.userId ?? null,
        sourceChannel: params.sourceChannel,
        batchId: params.batchId ?? null,
        rawTextEncrypted: encryptRawText(sanitized),
        maskedText: pii.maskedText,
        contentHash: pii.contentHash,
        detectedLanguage: pipeline.extraction.language,
        piiDetected: pii.piiDetected,
        injectionFlagged: guarded.injectionFlagged,
        ingestionStatus: "PROCESSED",
      },
    });

    const extractionRecord = await tx.triageExtraction.create({
      data: {
        rawMessageId: rawMessage.id,
        incidentId,
        pipelineVersion: pipeline.pipelineVersion,
        modelUsed: pipeline.modelUsed,
        isFallback: pipeline.isFallback,
        language: pipeline.extraction.language,
        location: pipeline.extraction.location,
        peopleCount: pipeline.extraction.people_count,
        injuries: pipeline.extraction.injuries,
        resourcesNeeded: pipeline.extraction.resources_needed,
        urgency: pipeline.urgency,
        confidence: pipeline.extraction.confidence,
        reason: pipeline.reason,
        rawSchemaJson: pipeline.extraction as unknown as object,
        latencyMs: pipeline.totalLatencyMs,
      },
    });

    await tx.agentTrace.createMany({
      data: pipeline.traces.map((t) => ({
        extractionId: extractionRecord.id,
        agentName: t.agentName,
        stageOrder: t.stageOrder,
        promptVersion: t.promptVersion,
        status: t.status,
        inputSummary: t.inputSummary as object,
        outputPayload: t.outputPayload as object,
        latencyMs: t.latencyMs,
        errorMessage: t.errorMessage,
      })),
    });

    return {
      raw_message_id: rawMessage.id,
      incident_id: incidentId,
      short_code: shortCode,
      merged_into_existing: mergedIntoExisting,
    };
  });

  return {
    ...result,
    masked_text: pii.maskedText,
    extraction: pipeline.extraction,
    needs_human_verification: pipeline.needsHumanVerification,
    is_fallback: pipeline.isFallback,
    audit_flags: pipeline.auditFlags,
  };
}

export async function ingestBulkMessages(params: {
  messages: Array<{ text: string }>;
  sourceChannel: "MANUAL" | "BULK" | "VOICE" | "REPLAY";
  userId?: string | null;
}) {
  const batchId = crypto.randomUUID();
  const results: Array<{ index: number; ok: boolean; data?: TriageIngestOutput; error?: string }> = [];

  // Process sequentially or in bounded chunks so location-gated Deduper sees earlier items in batch
  for (let i = 0; i < params.messages.length; i += 1) {
    try {
      const res = await ingestSingleMessage({
        rawText: params.messages[i]!.text,
        sourceChannel: params.sourceChannel,
        userId: params.userId,
        batchId,
      });
      results.push({ index: i, ok: true, data: res });
    } catch (err) {
      results.push({
        index: i,
        ok: false,
        error: err instanceof AppError ? err.message : "Failed to ingest message",
      });
    }
  }

  return {
    batch_id: batchId,
    total: params.messages.length,
    succeeded: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
}

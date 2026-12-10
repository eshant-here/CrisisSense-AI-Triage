import { db } from "@/server/db";
import { AppError } from "@/server/security/errors";
import { sanitizeCitizenText } from "@/server/security/sanitizer";
import { resolveVerifiedCoordinates } from "@/server/integrations/geocoder";
import { computeLifeSafetySeverityScore } from "@/server/agents/prioritizer";
import { URGENCY_RANK, UrgencyLevel, verifyIncidentSchema } from "@/lib/validators/triage";
import { z } from "zod";

/**
 * Captures the immutable audit snapshot of an incident's verification fields.
 */
export function buildVerificationSnapshot(inc: {
  urgency: string;
  status: string;
  verificationStatus: string;
  needsHumanVerification: boolean;
  locationVerified: string | null;
  latitude: number | null;
  longitude: number | null;
  isLocationVerified: boolean;
  peopleCount: number | null;
  injuriesSummary: string | null;
  reason: string;
}) {
  return {
    urgency: inc.urgency,
    status: inc.status,
    verification_status: inc.verificationStatus,
    needs_human_verification: inc.needsHumanVerification,
    location_verified: inc.locationVerified,
    latitude: inc.latitude,
    longitude: inc.longitude,
    is_location_verified: inc.isLocationVerified,
    people_count: inc.peopleCount,
    injuries_summary: inc.injuriesSummary,
    reason: inc.reason,
  };
}

/**
 * Builds the Prisma `where` clause for filtered queued incidents.
 */
export function buildQueuedWhereClause(params: {
  urgency?: string;
  verificationStatus?: string;
  needsHumanVerification?: string;
  status?: string;
  search?: string;
}) {
  const urgencyList = params.urgency
    ? params.urgency
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  return {
    deletedAt: null,
    ...(urgencyList && urgencyList.length > 0 ? { urgency: { in: urgencyList } } : {}),
    ...(params.verificationStatus ? { verificationStatus: params.verificationStatus } : {}),
    ...(params.needsHumanVerification === "true"
      ? { needsHumanVerification: true }
      : params.needsHumanVerification === "false"
        ? { needsHumanVerification: false }
        : {}),
    ...(params.status
      ? { status: params.status }
      : { status: { in: ["OPEN", "IN_REVIEW"] } }),
    ...(params.search
      ? {
          OR: [
            { shortCode: { contains: params.search, mode: "insensitive" as const } },
            { reason: { contains: params.search, mode: "insensitive" as const } },
            { locationRaw: { contains: params.search, mode: "insensitive" as const } },
            { locationVerified: { contains: params.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
}

/**
 * Lists queued incidents ranked by urgency tier, severity score, review state, and recency.
 */
export async function listQueuedIncidents(params: {
  urgency?: string;
  verificationStatus?: string;
  needsHumanVerification?: string;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const skip = (page - 1) * pageSize;
  const where = buildQueuedWhereClause(params);

  const [totalItems, items, criticalCount, needsReviewCount, verifiedLocationsCount] =
    await Promise.all([
      db.incident.count({ where }),
      db.incident.findMany({
        where,
        orderBy: [
          { urgencyRank: "asc" },
          { needsHumanVerification: "desc" },
          { createdAt: "desc" },
        ],
        take: 500,
        include: {
          rawMessages: {
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { maskedText: true, injectionFlagged: true, piiDetected: true },
          },
        },
      }),
      db.incident.count({
        where: { deletedAt: null, status: { in: ["OPEN", "IN_REVIEW"] }, urgency: "Critical" },
      }),
      db.incident.count({
        where: { deletedAt: null, status: { in: ["OPEN", "IN_REVIEW"] }, needsHumanVerification: true },
      }),
      db.incident.count({
        where: { deletedAt: null, status: { in: ["OPEN", "IN_REVIEW"] }, isLocationVerified: true },
      }),
    ]);

  const enriched = items.map((inc) => {
    const latestMaskedText = inc.rawMessages[0]?.maskedText ?? "";
    const severityScore = computeLifeSafetySeverityScore({
      urgency: inc.urgency as UrgencyLevel,
      injuries: inc.injuriesSummary,
      peopleCount: inc.peopleCount,
      text: `${latestMaskedText} ${inc.reason}`,
    });
    return {
      inc,
      latestMaskedText,
      severityScore,
    };
  });

  // Sort by Urgency tier first, then Life-Safety Severity Score (never duplicateCount), then verification & recency
  enriched.sort((a, b) => {
    if (a.inc.urgencyRank !== b.inc.urgencyRank) {
      return a.inc.urgencyRank - b.inc.urgencyRank;
    }
    if (a.severityScore !== b.severityScore) {
      return b.severityScore - a.severityScore;
    }
    if (a.inc.needsHumanVerification !== b.inc.needsHumanVerification) {
      return a.inc.needsHumanVerification ? -1 : 1;
    }
    return b.inc.createdAt.getTime() - a.inc.createdAt.getTime();
  });

  const paged = enriched.slice(skip, skip + pageSize);

  return {
    data: paged.map(({ inc, latestMaskedText, severityScore }) => ({
      id: inc.id,
      short_code: inc.shortCode,
      urgency: inc.urgency,
      severity_score: severityScore,
      status: inc.status,
      verification_status: inc.verificationStatus,
      needs_human_verification: inc.needsHumanVerification,
      detected_language: inc.detectedLanguage,
      location_raw: inc.locationRaw,
      location_verified: inc.locationVerified,
      latitude: inc.latitude,
      longitude: inc.longitude,
      is_location_verified: inc.isLocationVerified,
      people_count: inc.peopleCount,
      injuries_summary: inc.injuriesSummary,
      resources_needed: Array.isArray(inc.resourcesNeeded) ? inc.resourcesNeeded : [],
      confidence: inc.confidence,
      reason: inc.reason,
      duplicate_count: inc.duplicateCount,
      is_fallback_generated: inc.isFallbackGenerated,
      latest_masked_text: latestMaskedText,
      injection_flagged: inc.rawMessages[0]?.injectionFlagged ?? false,
      created_at: inc.createdAt.toISOString(),
    })),
    summary: {
      critical_open: criticalCount,
      needs_verification: needsReviewCount,
      verified_locations: verifiedLocationsCount,
      total_open: totalItems,
    },
    meta: {
      page,
      page_size: pageSize,
      total_items: totalItems,
      total_pages: Math.max(1, Math.ceil(totalItems / pageSize)),
    },
  };
}

export async function getIncidentDetail(id: string) {
  const inc = await db.incident.findFirst({
    where: { id, deletedAt: null },
    include: {
      rawMessages: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          sourceChannel: true,
          maskedText: true,
          detectedLanguage: true,
          piiDetected: true,
          injectionFlagged: true,
          createdAt: true,
        },
      },
      resourceSuggestions: {
        where: { deletedAt: null },
        orderBy: { priorityRank: "asc" },
      },
      verificationActions: {
        orderBy: { createdAt: "desc" },
        include: {
          actor: { select: { id: true, fullName: true, role: true } },
        },
      },
      extractions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          agentTraces: { orderBy: { stageOrder: "asc" } },
        },
      },
    },
  });

  if (!inc) {
    throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found.");
  }

  return inc;
}

/**
 * Computes sanitized incident field updates for CONFIRM, EDIT, or REJECT actions.
 */
export async function resolveVerificationUpdates(params: {
  existing: {
    urgency: string;
    locationRaw: string | null;
    locationVerified: string | null;
    latitude: number | null;
    longitude: number | null;
    peopleCount: number | null;
    injuriesSummary: string | null;
    resourcesNeeded: unknown;
    reason: string;
  };
  input: z.infer<typeof verifyIncidentSchema>;
}) {
  const { existing, input } = params;
  const isReject = input.action_type === "REJECT";
  const edits = !isReject ? input.edits : undefined;

  const nextUrgency = (edits?.urgency ?? existing.urgency) as UrgencyLevel;
  const rawEditedLocation =
    edits?.location_verified !== undefined
      ? edits.location_verified
      : existing.locationVerified ?? existing.locationRaw;

  const nextLocationVerified = isReject
    ? existing.locationVerified
    : rawEditedLocation !== null && rawEditedLocation !== undefined
      ? sanitizeCitizenText(rawEditedLocation, 255) || null
      : null;

  let nextLat = isReject
    ? existing.latitude
    : edits?.latitude !== undefined
      ? edits.latitude
      : nextLocationVerified === null
        ? null
        : existing.latitude;

  let nextLon = isReject
    ? existing.longitude
    : edits?.longitude !== undefined
      ? edits.longitude
      : nextLocationVerified === null
        ? null
        : existing.longitude;

  // Geocode ONLY on CONFIRM or EDIT when a concrete verified location name exists and coords aren't set yet
  if (!isReject && nextLocationVerified && (nextLat === null || nextLon === null)) {
    const coords = await resolveVerifiedCoordinates(nextLocationVerified);
    if (coords) {
      nextLat = coords.latitude;
      nextLon = coords.longitude;
    }
  }

  const isLocationVerified =
    !isReject && Boolean(nextLocationVerified && nextLocationVerified.trim().length > 0);

  return {
    urgency: nextUrgency,
    urgencyRank: URGENCY_RANK[nextUrgency],
    status: isReject ? "REJECTED" : "OPEN",
    verificationStatus:
      input.action_type === "CONFIRM"
        ? "CONFIRMED"
        : input.action_type === "EDIT"
          ? "EDITED"
          : "REJECTED",
    needsHumanVerification: false,
    locationVerified: nextLocationVerified,
    latitude: nextLat,
    longitude: nextLon,
    isLocationVerified,
    peopleCount: edits?.people_count !== undefined ? edits.people_count : existing.peopleCount,
    injuriesSummary:
      edits?.injuries_summary !== undefined
        ? edits.injuries_summary
          ? sanitizeCitizenText(edits.injuries_summary, 500) || null
          : null
        : existing.injuriesSummary,
    resourcesNeeded:
      edits?.resources_needed !== undefined
        ? edits.resources_needed.map((r) => sanitizeCitizenText(r, 64)).filter(Boolean)
        : (existing.resourcesNeeded as object),
    reason: edits?.reason
      ? sanitizeCitizenText(edits.reason, 600) || existing.reason
      : existing.reason,
    operatorNote: input.operator_note
      ? sanitizeCitizenText(input.operator_note, 1000) || null
      : null,
  };
}

/**
 * Verifies, edits, or rejects an incident inside an atomic transaction and records an audit entry.
 */
export async function verifyIncidentAction(params: {
  incidentId: string;
  actorId: string;
  input: z.infer<typeof verifyIncidentSchema>;
}) {
  const existing = await db.incident.findFirst({
    where: { id: params.incidentId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found.");
  }

  if (existing.status === "REJECTED") {
    throw new AppError(409, "ALREADY_REJECTED", "This incident has already been rejected.");
  }

  const previousState = buildVerificationSnapshot(existing);
  const { operatorNote, ...incidentUpdates } = await resolveVerificationUpdates({
    existing,
    input: params.input,
  });

  return db.$transaction(async (tx) => {
    const inc = await tx.incident.update({
      where: { id: existing.id },
      data: incidentUpdates,
    });

    const newState = buildVerificationSnapshot(inc);
    const action = await tx.verificationAction.create({
      data: {
        incidentId: existing.id,
        actorId: params.actorId,
        actionType: params.input.action_type,
        previousState,
        newState,
        operatorNote,
      },
    });

    return { incident: inc, verification_action_id: action.id };
  });
}

export async function listVerifiedMapIncidents() {
  const [plotted, excludedCount] = await Promise.all([
    db.incident.findMany({
      where: {
        deletedAt: null,
        status: { in: ["OPEN", "IN_REVIEW"] },
        isLocationVerified: true,
        latitude: { not: null },
        longitude: { not: null },
      },
      orderBy: [{ urgencyRank: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        shortCode: true,
        urgency: true,
        locationVerified: true,
        latitude: true,
        longitude: true,
        peopleCount: true,
        reason: true,
        duplicateCount: true,
        createdAt: true,
      },
    }),
    db.incident.count({
      where: {
        deletedAt: null,
        status: { in: ["OPEN", "IN_REVIEW"] },
        OR: [{ isLocationVerified: false }, { latitude: null }, { longitude: null }],
      },
    }),
  ]);

  return {
    plotted_incidents: plotted.map((inc) => ({
      id: inc.id,
      short_code: inc.shortCode,
      urgency: inc.urgency,
      location_verified: inc.locationVerified,
      latitude: inc.latitude!,
      longitude: inc.longitude!,
      people_count: inc.peopleCount,
      reason: inc.reason,
      duplicate_count: inc.duplicateCount,
      created_at: inc.createdAt.toISOString(),
    })),
    excluded_unverified_count: excludedCount,
  };
}

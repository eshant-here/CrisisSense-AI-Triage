import { db } from "@/server/db";

export interface DedupCandidate {
  id: string;
  shortCode: string;
  locationRaw: string | null;
  locationVerified: string | null;
  resourcesNeeded: string[];
  status: string;
}

export interface DeduperResult {
  matchedIncidentId: string | null;
  matchedShortCode: string | null;
  reason: string;
}

function normalizeLocation(loc: string | null | undefined): string {
  if (!loc) return "";
  return loc
    .toLowerCase()
    .replace(/\bsector\s*v\b/g, "sector 5")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function locationsMatch(normA: string, normB: string): boolean {
  if (normA === normB) return true;
  if (normA.length >= 6 && normB.includes(normA)) return true;
  if (normB.length >= 6 && normA.includes(normB)) return true;

  const tokensA = new Set(normA.split(" ").filter((t) => t.length >= 3));
  const tokensB = new Set(normB.split(" ").filter((t) => t.length >= 3));
  if (tokensA.size < 2 || tokensB.size < 2) return false;

  let overlap = 0;
  for (const tok of tokensA) {
    if (tokensB.has(tok)) overlap += 1;
  }
  return overlap >= 2;
}

/**
 * Pure location-gated deduplication predicate.
 * HARD INVARIANT: Never merge duplicate reports when location evidence is null or missing.
 */
export function canMergeIncidents(
  incomingLocation: string | null | undefined,
  candidate: DedupCandidate
): boolean {
  const normIncoming = normalizeLocation(incomingLocation);
  if (!normIncoming || normIncoming === "unknown" || normIncoming === "null") {
    return false;
  }

  if (candidate.status === "REJECTED" || candidate.status === "RESOLVED") {
    return false;
  }

  const candidateLocations = [candidate.locationVerified, candidate.locationRaw]
    .map((loc) => normalizeLocation(loc))
    .filter((loc) => Boolean(loc) && loc !== "unknown" && loc !== "null");

  if (candidateLocations.length === 0) {
    return false;
  }

  return candidateLocations.some((candLoc) => locationsMatch(normIncoming, candLoc));
}

export async function runDeduperAgent(
  incomingLocation: string | null
): Promise<DeduperResult> {
  // Hard gate: skip DB dedup entirely if incoming report has no location evidence
  if (!incomingLocation || incomingLocation.trim().length === 0) {
    return {
      matchedIncidentId: null,
      matchedShortCode: null,
      reason: "Skipped merge: incoming report has no location evidence (null).",
    };
  }

  const openCandidates = await db.incident.findMany({
    where: {
      deletedAt: null,
      status: { in: ["OPEN", "IN_REVIEW"] },
      OR: [{ locationRaw: { not: null } }, { locationVerified: { not: null } }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      shortCode: true,
      locationRaw: true,
      locationVerified: true,
      resourcesNeeded: true,
      status: true,
    },
  });

  for (const cand of openCandidates) {
    const resources = Array.isArray(cand.resourcesNeeded)
      ? cand.resourcesNeeded.map(String)
      : [];
    if (canMergeIncidents(incomingLocation, { ...cand, resourcesNeeded: resources })) {
      return {
        matchedIncidentId: cand.id,
        matchedShortCode: cand.shortCode,
        reason: `Merged into existing incident ${cand.shortCode} matching location "${incomingLocation}".`,
      };
    }
  }

  return {
    matchedIncidentId: null,
    matchedShortCode: null,
    reason: `No open duplicate incident matched location "${incomingLocation}".`,
  };
}

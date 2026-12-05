import { TriageExtractionData, URGENCY_RANK, UrgencyLevel } from "@/lib/validators/triage";

export interface PrioritizerStageResult {
  urgency: UrgencyLevel;
  urgencyRank: number;
  severityScore: number;
  reason: string;
  adjusted: boolean;
}

const BASE_SCORE: Record<UrgencyLevel, number> = {
  Critical: 50,
  High: 30,
  Medium: 15,
  Low: 0,
};

/**
 * Computes a deterministic 0-100 Life-Safety Severity Score from physical hazard,
 * injuries, and people at risk.
 *
 * DE-BIASING INVARIANT: Intentionally gives ZERO weight to duplicateCount / message volume
 * so high-population urban chatter never outranks a severe low-volume disaster (e.g. rural Assam).
 */
export function computeLifeSafetySeverityScore(params: {
  urgency: UrgencyLevel;
  injuries?: string | null;
  peopleCount?: number | null;
  text: string;
}): number {
  const lower = params.text.toLowerCase();
  let score = BASE_SCORE[params.urgency];

  const hasMedicalOrVulnerable =
    Boolean(params.injuries && params.injuries.trim().length > 0) ||
    /\b(saans|breathing|unconscious|bleeding|rokto|matha|head injury|baby|infant|pregnant|elderly|dadi|dada|fever|bukhar)\b/i.test(
      lower
    );

  if (hasMedicalOrVulnerable) {
    score += 20;
  }

  const hasSeverePhysicalHazard =
    /\b(roof|terrace|chest level|submerged|heavy flood|collapse|drowning|live wire|current|trapped|stranded|phanse|atke)\b/i.test(
      lower
    );

  if (hasSeverePhysicalHazard) {
    score += 15;
  }

  const count = params.peopleCount ?? 0;
  if (count >= 10) score += 15;
  else if (count >= 5) score += 10;
  else if (count >= 2) score += 6;
  else if (count >= 1) score += 3;

  return Math.min(100, Math.max(0, score));
}

/**
 * Ensures life-safety signals (breathing distress, infants/elderly trapped, live current in water)
 * are never under-ranked, and ensures every card carries a clear operator reason.
 */
export function runPrioritizerAgent(
  extraction: TriageExtractionData,
  maskedText: string
): PrioritizerStageResult {
  const lower = maskedText.toLowerCase();
  let urgency: UrgencyLevel = extraction.urgency;
  let adjusted = false;
  let reason = extraction.reason.trim();

  const acuteLifeRisk =
    /\b(saans|breathing|unconscious|drowning|trapped|stranded|baby|infant|live wire|current)\b/i.test(
      lower
    );

  if (acuteLifeRisk && URGENCY_RANK[urgency] > URGENCY_RANK.High) {
    urgency = "Critical";
    adjusted = true;
    reason = `${reason} Escalated to Critical due to acute life-safety keywords.`;
  }

  const severityScore = computeLifeSafetySeverityScore({
    urgency,
    injuries: extraction.injuries,
    peopleCount: extraction.people_count,
    text: `${maskedText} ${reason}`,
  });

  return {
    urgency,
    urgencyRank: URGENCY_RANK[urgency],
    severityScore,
    reason,
    adjusted,
  };
}

import { TriageExtractionData, URGENCY_RANK, UrgencyLevel } from "@/lib/validators/triage";

export interface PrioritizerStageResult {
  urgency: UrgencyLevel;
  urgencyRank: number;
  reason: string;
  adjusted: boolean;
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

  return {
    urgency,
    urgencyRank: URGENCY_RANK[urgency],
    reason,
    adjusted,
  };
}

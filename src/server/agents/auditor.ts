import { TriageExtractionData } from "@/lib/validators/triage";
import { WeatherContext3d } from "@/server/integrations/weather";

export interface AuditorResult {
  needsHumanVerification: boolean;
  flags: string[];
  sanitizedExtraction: TriageExtractionData;
}

const GENERIC_LOCATION_TOKENS = new Set([
  "near",
  "road",
  "street",
  "lane",
  "sector",
  "ward",
  "block",
  "park",
  "station",
  "bridge",
  "flyover",
  "area",
  "nagar",
  "city",
  "point",
  "house",
  "building",
  "floor",
]);

/**
 * Final zero-hallucination and safety gate.
 * Verifies location grounding against source text and enforces human verification
 * whenever location is absent, confidence < threshold, fallback ran, or injection/prank suspected.
 */
export function runAuditorAgent(params: {
  extraction: TriageExtractionData;
  maskedText: string;
  isFallback: boolean;
  injectionFlagged: boolean;
  weather?: WeatherContext3d | null;
}): AuditorResult {
  const threshold = Number(process.env.CONFIDENCE_THRESHOLD ?? "0.70");
  const flags: string[] = [];
  const lowerText = params.maskedText.toLowerCase();
  const hasNonLatinIndicScript = /[\u0900-\u097F\u0980-\u09FF]/.test(params.maskedText);

  // Zero-hallucination check: verify extracted location tokens appear in source text
  let groundedLocation = params.extraction.location;
  if (groundedLocation) {
    const rawTokens = groundedLocation
      .toLowerCase()
      .split(/[\s,.-]+/)
      .filter((t) => t.length >= 3);
    const meaningfulTokens = rawTokens.filter((t) => !GENERIC_LOCATION_TOKENS.has(t));
    const checkTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
    const anyTokenPresent = checkTokens.some((token) => lowerText.includes(token));

    if (checkTokens.length > 0 && !anyTokenPresent) {
      if (hasNonLatinIndicScript) {
        // Non-Latin Devanagari/Bengali text may be transliterated to Latin place names; keep for human verification
        flags.push("TRANSLITERATED_LOCATION_REVIEW");
      } else {
        groundedLocation = null;
        flags.push("UNGROUNDED_LOCATION_CLEARED");
      }
    }
  }

  if (!groundedLocation) {
    flags.push("MISSING_LOCATION");
  }
  if (params.extraction.confidence < threshold) {
    flags.push("LOW_CONFIDENCE");
  }
  if (params.isFallback) {
    flags.push("FALLBACK_ENGINE_USED");
  }
  if (params.injectionFlagged) {
    flags.push("PROMPT_INJECTION_DETECTED");
  }
  if (/\b(lol|rofl|jk|prank|meme|free boat ride)\b/i.test(lowerText)) {
    flags.push("SUSPECTED_PRANK");
  }

  const claimsStormOrFlood = /\b(flood|pani|jol|cyclone|storm|submerged|baadh|rain)\b/i.test(
    lowerText
  );
  if (claimsStormOrFlood && params.weather?.severityLevel === "DRY") {
    flags.push("WEATHER_ANOMALY_DRY_3D");
  }

  return {
    needsHumanVerification: flags.length > 0,
    flags,
    sanitizedExtraction: {
      ...params.extraction,
      location: groundedLocation,
    },
  };
}

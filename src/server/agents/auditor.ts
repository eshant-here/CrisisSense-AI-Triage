import { TriageExtractionData } from "@/lib/validators/triage";
import { WeatherContext3d } from "@/server/integrations/weather";

export interface AuditorResult {
  needsHumanVerification: boolean;
  flags: string[];
  sanitizedExtraction: TriageExtractionData;
}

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

  // Zero-hallucination check: if extracted location does not appear in source text tokens, clear it
  let groundedLocation = params.extraction.location;
  if (groundedLocation) {
    const tokens = groundedLocation
      .toLowerCase()
      .split(/[\s,.-]+/)
      .filter((t) => t.length >= 3);
    const anyTokenPresent = tokens.some((token) => lowerText.includes(token));
    if (tokens.length > 0 && !anyTokenPresent) {
      groundedLocation = null;
      flags.push("UNGROUNDED_LOCATION_CLEARED");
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

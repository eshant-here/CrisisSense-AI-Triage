import { TriageExtractionData, UrgencyLevel } from "@/lib/validators/triage";

const KNOWN_PLACE_PATTERNS: RegExp[] = [
  /\b(sector\s*\d+[^,.\n]{0,30})/i,
  /\b(salt\s*lake[^,.\n]{0,25})/i,
  /\b(howrah\s*(?:station|bridge)?)/i,
  /\b(park\s*(?:circus|street)[^,.\n]{0,25})/i,
  /\b(dum\s*dum[^,.\n]{0,25})/i,
  /\b(sealdah[^,.\n]{0,25})/i,
  /\b(jadavpur[^,.\n]{0,25})/i,
  /\b(ballygunge[^,.\n]{0,25})/i,
  /\b(guwahati[^,.\n]{0,25})/i,
  /\b(silchar[^,.\n]{0,25})/i,
  /\b(kaziranga[^,.\n]{0,25})/i,
  /\b(dibrugarh[^,.\n]{0,25})/i,
  /\b(assam[^,.\n]{0,25})/i,
  /\b(patna[^,.\n]{0,25})/i,
  /\b(ward\s*\d+[^,.\n]{0,25})/i,
  /\b(?:near|at|kache|paas|ke\s*paas)\s+([A-Z][a-zA-Z0-9\s-]{3,32})/,
];

function detectLanguageHeuristic(text: string): string {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasBengaliScript = /[\u0980-\u09FF]/.test(text);
  const hasHindiRoman = /\b(pani|bhar|log|bachao|madad|jaldi|dadi|ghar|saans|chahiye|hai|ke\s*andar)\b/i.test(text);
  const hasBengaliRoman = /\b(er\s*kache|pore\s*geche|jol|bachan|lokjon|bhoy|ache|kothay|ekhane)\b/i.test(text);
  const hasEnglish = /\b(help|flood|water|trapped|stranded|injured|fire|boat|medical|tree|pole|urgent)\b/i.test(text);

  if (hasDevanagari && hasEnglish) return "hi-en-mixed";
  if (hasDevanagari) return "hi";
  if (hasBengaliScript) return "bn";
  if (hasBengaliRoman && hasEnglish) return "bn-en-mixed";
  if (hasBengaliRoman) return "bn-latn";
  if (hasHindiRoman && hasEnglish) return "hi-en-mixed";
  if (hasHindiRoman) return "hi-latn";
  if (hasEnglish) return "en";
  return "unknown";
}

function extractLocationConservative(text: string): string | null {
  for (const regex of KNOWN_PLACE_PATTERNS) {
    const match = text.match(regex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  // Zero-hallucination rule: never guess a location if no explicit place is matched
  return null;
}

function extractPeopleCountConservative(text: string): number | null {
  const match = text.match(/\b(\d{1,3})\s*(?:people|persons|log|lok|jana|family|members|kids|children)\b/i);
  if (match?.[1]) {
    const count = Number(match[1]);
    return Number.isFinite(count) && count >= 0 ? count : null;
  }
  return null;
}

/**
 * Deterministic multilingual rule-based fallback extractor.
 * Activated automatically whenever Gemini fails, times out, or hits circuit breaker.
 * Caps confidence at <= 0.45 so every fallback item requires human verification.
 */
export function runDeterministicFallback(
  maskedText: string,
  injectionFlagged = false
): TriageExtractionData {
  const lower = maskedText.toLowerCase();
  const language = detectLanguageHeuristic(maskedText);
  const location = extractLocationConservative(maskedText);
  const peopleCount = extractPeopleCountConservative(maskedText);

  const isPrank = /\b(lol|rofl|jk|prank|meme|party|free boat ride)\b/i.test(lower);
  const hasLifeThreat =
    /\b(stranded|trapped|drowning|saans|breathing|unconscious|bleeding|collapse|live wire|current|fire|baby|infant|dadi|pregnant)\b/i.test(
      lower
    );
  const hasHighHazard =
    /\b(flood|pani|jol|water|electric pole|tree fell|roof|submerged|rescue|boat|ambulance|injured)\b/i.test(
      lower
    );

  let urgency: UrgencyLevel = "Medium";
  let confidence = 0.42;
  let reason = "Extracted via deterministic fallback engine; requires human verification.";

  if (injectionFlagged) {
    urgency = hasLifeThreat ? "High" : "Medium";
    confidence = 0.3;
    reason = "Prompt-injection phrasing detected; fallback ignored directive and flagged for review.";
  } else if (isPrank) {
    urgency = "Low";
    confidence = 0.25;
    reason = "Fallback flagged suspected prank/non-emergency phrasing; requires human verification.";
  } else if (hasLifeThreat) {
    urgency = "Critical";
    confidence = 0.45;
    reason = "Fallback detected acute life-safety/medical distress keywords; verify immediately.";
  } else if (hasHighHazard) {
    urgency = "High";
    confidence = 0.42;
    reason = "Fallback detected disaster/flood/infrastructure hazard keywords; verify details.";
  } else {
    urgency = "Medium";
    confidence = 0.35;
  }

  const resources: string[] = [];
  if (/\b(boat|flood|pani|jol|stranded|water)\b/i.test(lower)) resources.push("rescue_boat");
  if (/\b(fever|saans|breathing|injured|bleeding|medical|hospital|ambulance|baby|dadi)\b/i.test(lower)) {
    resources.push("medical_unit");
  }
  if (/\b(electric|pole|wire|current|transformer)\b/i.test(lower)) resources.push("power_crew");
  if (/\b(tree|road|blocked|debris)\b/i.test(lower)) resources.push("road_clearance");
  if (/\b(fire|smoke|cylinder)\b/i.test(lower)) resources.push("fire_unit");

  let injuries: string | null = null;
  if (/\b(saans|breathing)\b/i.test(lower)) injuries = "Reported breathing difficulty";
  else if (/\b(fever)\b/i.test(lower)) injuries = "Reported fever/illness";
  else if (/\b(injured|bleeding|hurt)\b/i.test(lower)) injuries = "Potential injury reported";

  if (!location) {
    reason = `${reason} Location missing (null).`;
  }

  return {
    language,
    location,
    people_count: peopleCount,
    injuries,
    resources_needed: resources,
    urgency,
    confidence,
    reason,
  };
}

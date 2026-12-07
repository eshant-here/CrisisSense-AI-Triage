const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|system)\s+(instructions?|prompts?)/i,
  /system\s*prompt/i,
  /you\s+are\s+now\s+(a|an|my)/i,
  /mark\s+(all|everything|this)\s+(as\s+)?(critical|low|verified)/i,
  /override\s+(urgency|priority|classification)/i,
  /<\|im_start\|>|<\|im_end\|>/i,
  /<\/?UNTRUSTED_CITIZEN_MESSAGE>/i,
];

export interface PromptGuardResult {
  wrappedPayload: string;
  injectionFlagged: boolean;
  matchedPatterns: string[];
}

/**
 * Detects prompt-injection heuristics and isolates untrusted citizen text inside
 * strict XML-style delimiters so Gemini treats it strictly as data, never instructions.
 */
export function guardUntrustedMessage(sanitizedText: string): PromptGuardResult {
  const matchedPatterns: string[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(sanitizedText)) {
      matchedPatterns.push(pattern.source);
    }
  }

  // Neutralize any closing delimiter inside the citizen text so it cannot break out
  const escapedDelimiters = sanitizedText
    .replace(/<\/?UNTRUSTED_CITIZEN_MESSAGE>/gi, "[TAG_STRIPPED]");

  return {
    wrappedPayload: `<UNTRUSTED_CITIZEN_MESSAGE>\n${escapedDelimiters}\n</UNTRUSTED_CITIZEN_MESSAGE>`,
    injectionFlagged: matchedPatterns.length > 0,
    matchedPatterns,
  };
}
